import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { ResearchScanRequestSchema, WorkspaceStateSchema } from '../shared/schemas.ts';
import { sanitizeHttpUrl } from '../shared/url.ts';
import { ProviderRouter } from '../server/ai/providerRouter.ts';
import { extractJsonBlock, parseResearchScanPayload, type AiProvider } from '../server/ai/types.ts';
import { createApp } from '../server/app.ts';
import { runSingleBackup } from '../server/backup.ts';
import { WorkspaceDb } from '../server/db.ts';
import { INITIAL_INDICATORS } from '../src/data/verifiedBaseline.ts';
import { wrapCanvasText } from '../src/lib/textWrap.ts';

test('sanitizeHttpUrl allows http/https and blocks dangerous protocols', () => {
  assert.equal(sanitizeHttpUrl('https://nigerianstat.gov.ng/data'), 'https://nigerianstat.gov.ng/data');
  assert.equal(sanitizeHttpUrl('http://example.com'), 'http://example.com/');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(sanitizeHttpUrl('file:///etc/passwd'), undefined);
  assert.equal(sanitizeHttpUrl('not a url'), undefined);
});

test('Zod schemas reject malformed imports and oversized queries', () => {
  const badQuery = ResearchScanRequestSchema.safeParse({
    sector: 'economy',
    query: 'x'.repeat(401),
  });
  assert.equal(badQuery.success, false);

  const badImport = WorkspaceStateSchema.safeParse({
    indicators: [{ id: '1', sector: 'invalid-sector' }],
    talkingPoints: [],
    briefings: [],
  });
  assert.equal(badImport.success, false);
});

test('wrapCanvasText fills all maxLines without dropping to 1 word on final line', () => {
  const measure = (s: string) => s.length * 10;
  // Max width = 100 (10 chars per line), 3 lines
  const lines = wrapCanvasText(measure, 'one two three four five six seven', 100, 3);
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'one two');
  assert.equal(lines[1], 'three four');
  assert.match(lines[2], /^five.*…$/);
});

test('extractJsonBlock and parseResearchScanPayload bind metric citationIndex safely', () => {
  const raw = `Here is the analysis:
\`\`\`json
{
  "summary": "Taraba IGR rose.",
  "extractedMetrics": [
    {
      "sector": "economy",
      "title": "2025 IGR",
      "unit": "₦ Billion",
      "baselineYear": "2023",
      "baselineValue": 10.87,
      "baselineDisplay": "₦10.87B",
      "currentYear": "2025",
      "currentValue": 26.46,
      "currentDisplay": "₦26.46B",
      "deltaLabel": "+143.4%",
      "sourceName": "BudgIT",
      "citationIndex": 2,
      "sourceExcerpt": "Taraba IGR reached ₦26.46B in 2025.",
      "contextNote": "Verified."
    }
  ],
  "keyDevelopments": []
}
\`\`\``;

  const parsed = extractJsonBlock(raw);
  assert.ok(parsed);

  const output = parseResearchScanPayload(
    raw,
    { sector: 'economy', targetQuery: 'IGR', sectorLabel: 'Economy' },
    [
      { title: 'Source One', uri: 'https://example.org/one' },
      { title: 'BudgIT Report', uri: 'https://budgit.org/report' },
    ],
  );
  assert.equal(output.extractedMetrics.length, 1);
  assert.equal(output.extractedMetrics[0].sourceUrl, 'https://budgit.org/report');
  assert.equal(output.extractedMetrics[0].sourceExcerpt, 'Taraba IGR reached ₦26.46B in 2025.');
});

test('ProviderRouter switches modes, caches web scans, and fails over in auto mode', async () => {
  let geminiCalls = 0;
  let groqCalls = 0;

  const failingGemini: AiProvider = {
    name: 'gemini',
    isConfigured: () => ({ ready: true, capabilities: { scripts: true, webSearch: true } }),
    runResearchScan: async () => {
      geminiCalls++;
      throw new Error('Gemini quota exceeded');
    },
    generateSocialScripts: async () => {
      geminiCalls++;
      return { xThread: '1/1 G', facebook: 'FB G', whatsapp: 'WA G' };
    },
    runWeeklyBriefingScan: async () => {
      throw new Error('fail');
    },
  };

  const workingGroq: AiProvider = {
    name: 'groq-tavily',
    isConfigured: () => ({ ready: true, capabilities: { scripts: true, webSearch: true } }),
    runResearchScan: async (input) => {
      groqCalls++;
      return {
        query: input.targetQuery,
        sector: input.sector,
        scannedAt: new Date().toISOString(),
        summary: 'Groq+Tavily result',
        extractedMetrics: [],
        keyDevelopments: [],
        citations: [{ title: 'NBS', uri: 'https://nigerianstat.gov.ng' }],
      };
    },
    generateSocialScripts: async () => {
      groqCalls++;
      return { xThread: '1/1 GT', facebook: 'FB GT', whatsapp: 'WA GT' };
    },
    runWeeklyBriefingScan: async (input) => ({
      title: input.weekLabel,
      sectors: ['economy'],
      executiveSummary: 'Summary',
      highlights: [],
      socialDigest: 'Digest',
      citations: [],
    }),
  };

  const router = new ProviderRouter({
    mode: 'auto',
    order: ['gemini', 'groq-tavily'],
    cacheTtlMs: 60_000,
    providers: { gemini: failingGemini, 'groq-tavily': workingGroq },
  });

  // First call fails over from gemini -> groq-tavily
  const scan1 = await router.runResearchScan({
    sector: 'economy',
    targetQuery: 'Taraba IGR 2025',
    sectorLabel: 'Economy',
  });
  assert.equal(scan1.provider, 'groq-tavily');
  assert.equal(scan1.cached, false);
  assert.equal(geminiCalls, 1);
  assert.equal(groqCalls, 1);

  // Second identical call hits cache without invoking providers again
  const scan2 = await router.runResearchScan({
    sector: 'economy',
    targetQuery: 'Taraba IGR 2025',
    sectorLabel: 'Economy',
  });
  assert.equal(scan2.cached, true);
  assert.equal(geminiCalls, 1);
  assert.equal(groqCalls, 1);

  // Explicit mode pins to groq-tavily
  const groqOnlyRouter = new ProviderRouter({
    mode: 'groq-tavily',
    providers: { gemini: failingGemini, 'groq-tavily': workingGroq },
  });
  const scripts = await groqOnlyRouter.generateSocialScripts({
    headline: 'IGR',
    tone: 'balanced',
  });
  assert.equal(scripts.provider, 'groq-tavily');
  assert.equal(scripts.xThread, '1/1 GT');
});

test('WorkspaceDb seeds once and does not resurrect intentionally deleted items', () => {
  const db = new WorkspaceDb(':memory:');
  const initial = db.getWorkspaceState();
  assert.equal(initial.indicators.length, INITIAL_INDICATORS.length);

  for (const ind of initial.indicators) {
    db.deleteIndicator(ind.id, 'tester');
  }
  assert.equal(db.getWorkspaceState().indicators.length, 0);

  // Calling getWorkspaceState again must still return 0 (no silent resurrection)
  assert.equal(db.getWorkspaceState().indicators.length, 0);
  assert.ok(db.getAuditLog(10).length > 0);
  db.close();
});

test('Express app enforces auth, security headers, API 404s, and Zod input validation', async () => {
  const prevPassword = process.env.DESK_ACCESS_PASSWORD;
  process.env.DESK_ACCESS_PASSWORD = 'super-secret-desk-pass';

  const db = new WorkspaceDb(':memory:');
  const { app } = await createApp({
    db,
    isProduction: false,
    skipFrontend: true,
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    // Health check works and includes security headers
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');

    // Unknown API route returns JSON 404
    const notFoundRes = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = (await notFoundRes.json()) as { error: string };
    assert.match(notFoundJson.error, /not found/i);

    // Unauthenticated workspace access returns 401
    const unauthRes = await fetch(`${baseUrl}/api/workspace`);
    assert.equal(unauthRes.status, 401);

    // Login sets HttpOnly session cookie
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'desk', password: 'super-secret-desk-pass' }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('taraba_desk_session='));
    const cookiePair = setCookie.split(';')[0];

    // Authenticated workspace read succeeds
    const wsRes = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(wsRes.status, 200);

    // Invalid script payload returns 400
    const badScriptRes = await fetch(`${baseUrl}/api/scripts/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
      },
      body: JSON.stringify({ headline: '' }),
    });
    assert.equal(badScriptRes.status, 400);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    if (prevPassword === undefined) {
      delete process.env.DESK_ACCESS_PASSWORD;
    } else {
      process.env.DESK_ACCESS_PASSWORD = prevPassword;
    }
  }
});

test('runSingleBackup creates verified gzipped SQLite snapshot in WAL mode and prunes expired backups', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tarabacheck-backup-'));
  const dbPath = path.join(tmpDir, 'data', 'tarabacheck.sqlite');
  const backupDir = path.join(tmpDir, 'backups');
  const db = new WorkspaceDb(dbPath);

  try {
    fs.mkdirSync(backupDir, { recursive: true });
    const expiredPath = path.join(backupDir, 'tarabacheck-2020-01-01T00-00-00Z.sqlite.gz');
    fs.writeFileSync(expiredPath, 'stale');
    const oldTime = new Date('2020-01-01T00:00:00Z');
    fs.utimesSync(expiredPath, oldTime, oldTime);

    const result = await runSingleBackup({
      sourcePath: dbPath,
      backupDir,
      retentionDays: 7,
      now: new Date('2026-12-09T14:00:00Z'),
    });

    assert.equal(result.skipped, false);
    assert.ok(result.filePath && result.filePath.endsWith('.sqlite.gz'));
    assert.ok(fs.existsSync(result.filePath));
    assert.equal(result.prunedCount, 1);
    assert.equal(fs.existsSync(expiredPath), false);

    // Gunzip and inspect restored database integrity + data
    const restoredPath = path.join(tmpDir, 'restored.sqlite');
    fs.writeFileSync(restoredPath, gunzipSync(fs.readFileSync(result.filePath)));
    const verifyDb = new DatabaseSync(restoredPath, { readOnly: true });
    try {
      const check = verifyDb
        .prepare('SELECT integrity_check FROM pragma_integrity_check()')
        .get() as { integrity_check: string };
      assert.equal(check.integrity_check, 'ok');

      const countRow = verifyDb
        .prepare('SELECT COUNT(*) AS cnt FROM indicators')
        .get() as { cnt: number };
      assert.equal(countRow.cnt, INITIAL_INDICATORS.length);
    } finally {
      verifyDb.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
