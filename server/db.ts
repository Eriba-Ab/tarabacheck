import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  INITIAL_BRIEFINGS,
  INITIAL_INDICATORS,
  INITIAL_TALKING_POINTS,
} from '../src/data/verifiedBaseline.ts';
import type {
  MetricIndicator,
  TalkingPoint,
  WebResearchResult,
  WeeklyBriefing,
  WorkspaceState,
} from '../src/types/campaign.ts';

export class WorkspaceDb {
  private readonly db: DatabaseSync;

  constructor(databasePath: string = process.env.DATABASE_PATH?.trim() || './data/tarabacheck.sqlite') {
    if (databasePath !== ':memory:') {
      const resolved = path.resolve(databasePath);
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      this.db = new DatabaseSync(resolved);
      this.db.exec('PRAGMA busy_timeout = 5000;');
      this.db.exec('PRAGMA journal_mode = WAL;');
    } else {
      this.db = new DatabaseSync(':memory:');
      this.db.exec('PRAGMA busy_timeout = 5000;');
    }

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS indicators (
        id TEXT PRIMARY KEY,
        sort_order INTEGER NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS talking_points (
        id TEXT PRIMARY KEY,
        sort_order INTEGER NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS briefings (
        id TEXT PRIMARY KEY,
        sort_order INTEGER NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS research_history (
        id TEXT PRIMARY KEY,
        scanned_at TEXT NOT NULL,
        data TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target_id TEXT,
        created_at TEXT NOT NULL
      );
    `);

    this.seedOnce();
  }

  private seedOnce(): void {
    const seeded = this.db.prepare('SELECT value FROM meta WHERE key = ?').get('seeded') as
      | { value: string }
      | undefined;
    if (seeded) return;

    this.runInTransaction(() => {
      this.insertSeedData();
      this.db
        .prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)')
        .run('seeded', new Date().toISOString());
    });
  }

  private insertSeedData(): void {
    const now = new Date().toISOString();
    const insertInd = this.db.prepare(
      'INSERT INTO indicators (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)',
    );
    INITIAL_INDICATORS.forEach((ind, idx) => {
      insertInd.run(ind.id, idx, JSON.stringify(ind), now);
    });

    const insertTp = this.db.prepare(
      'INSERT INTO talking_points (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)',
    );
    INITIAL_TALKING_POINTS.forEach((tp, idx) => {
      insertTp.run(tp.id, idx, JSON.stringify(tp), now);
    });

    const insertBr = this.db.prepare(
      'INSERT INTO briefings (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)',
    );
    INITIAL_BRIEFINGS.forEach((br, idx) => {
      insertBr.run(br.id, idx, JSON.stringify(br), now);
    });
  }

  private runInTransaction(fn: () => void): void {
    this.db.exec('BEGIN');
    try {
      fn();
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  ping(): boolean {
    const row = this.db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
    return row?.ok === 1;
  }

  getWorkspaceState(): WorkspaceState {
    const indRows = this.db
      .prepare('SELECT data FROM indicators ORDER BY sort_order ASC, updated_at DESC')
      .all() as Array<{ data: string }>;
    const tpRows = this.db
      .prepare('SELECT data FROM talking_points ORDER BY sort_order ASC, updated_at DESC')
      .all() as Array<{ data: string }>;
    const brRows = this.db
      .prepare('SELECT data FROM briefings ORDER BY sort_order ASC, updated_at DESC')
      .all() as Array<{ data: string }>;
    const resRows = this.db
      .prepare('SELECT data FROM research_history ORDER BY scanned_at DESC LIMIT 25')
      .all() as Array<{ data: string }>;

    return {
      indicators: indRows.map((r) => JSON.parse(r.data) as MetricIndicator),
      talkingPoints: tpRows.map((r) => JSON.parse(r.data) as TalkingPoint),
      briefings: brRows.map((r) => JSON.parse(r.data) as WeeklyBriefing),
      researchHistory: resRows.map((r) => JSON.parse(r.data) as WebResearchResult),
    };
  }

  upsertIndicator(indicator: MetricIndicator, actor = 'system'): void {
    const now = new Date().toISOString();
    const existing = this.db
      .prepare('SELECT sort_order FROM indicators WHERE id = ?')
      .get(indicator.id) as { sort_order: number } | undefined;

    const minRow = this.db
      .prepare('SELECT COALESCE(MIN(sort_order), 0) AS min_order FROM indicators')
      .get() as { min_order: number };
    const sortOrder = existing ? existing.sort_order : minRow.min_order - 1;

    this.runInTransaction(() => {
      this.db
        .prepare('INSERT OR REPLACE INTO indicators (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)')
        .run(indicator.id, sortOrder, JSON.stringify(indicator), now);
      this.logAuditInternal(actor, existing ? 'update_indicator' : 'create_indicator', indicator.id);
    });
  }

  deleteIndicator(id: string, actor = 'system'): boolean {
    let deleted = false;
    this.runInTransaction(() => {
      const info = this.db.prepare('DELETE FROM indicators WHERE id = ?').run(id);
      deleted = info.changes > 0;
      if (deleted) {
        this.logAuditInternal(actor, 'delete_indicator', id);
      }
    });
    return deleted;
  }

  upsertTalkingPoint(point: TalkingPoint, actor = 'system'): void {
    const now = new Date().toISOString();
    const existing = this.db
      .prepare('SELECT sort_order FROM talking_points WHERE id = ?')
      .get(point.id) as { sort_order: number } | undefined;

    const minRow = this.db
      .prepare('SELECT COALESCE(MIN(sort_order), 0) AS min_order FROM talking_points')
      .get() as { min_order: number };
    const sortOrder = existing ? existing.sort_order : minRow.min_order - 1;

    this.runInTransaction(() => {
      this.db
        .prepare('INSERT OR REPLACE INTO talking_points (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)')
        .run(point.id, sortOrder, JSON.stringify(point), now);
      this.logAuditInternal(actor, existing ? 'update_talking_point' : 'create_talking_point', point.id);
    });
  }

  deleteTalkingPoint(id: string, actor = 'system'): boolean {
    let deleted = false;
    this.runInTransaction(() => {
      const info = this.db.prepare('DELETE FROM talking_points WHERE id = ?').run(id);
      deleted = info.changes > 0;
      if (deleted) {
        this.logAuditInternal(actor, 'delete_talking_point', id);
      }
    });
    return deleted;
  }

  upsertBriefing(briefing: WeeklyBriefing, actor = 'system'): void {
    const now = new Date().toISOString();
    const existing = this.db
      .prepare('SELECT sort_order FROM briefings WHERE id = ?')
      .get(briefing.id) as { sort_order: number } | undefined;

    const minRow = this.db
      .prepare('SELECT COALESCE(MIN(sort_order), 0) AS min_order FROM briefings')
      .get() as { min_order: number };
    const sortOrder = existing ? existing.sort_order : minRow.min_order - 1;

    this.runInTransaction(() => {
      this.db
        .prepare('INSERT OR REPLACE INTO briefings (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)')
        .run(briefing.id, sortOrder, JSON.stringify(briefing), now);
      this.logAuditInternal(actor, existing ? 'update_briefing' : 'create_briefing', briefing.id);
    });
  }

  deleteBriefing(id: string, actor = 'system'): boolean {
    let deleted = false;
    this.runInTransaction(() => {
      const info = this.db.prepare('DELETE FROM briefings WHERE id = ?').run(id);
      deleted = info.changes > 0;
      if (deleted) {
        this.logAuditInternal(actor, 'delete_briefing', id);
      }
    });
    return deleted;
  }

  addResearchResult(result: WebResearchResult, actor = 'system'): void {
    this.runInTransaction(() => {
      this.db
        .prepare('INSERT OR REPLACE INTO research_history (id, scanned_at, data) VALUES (?, ?, ?)')
        .run(result.id, result.scannedAt, JSON.stringify(result));
      this.db.exec(`
        DELETE FROM research_history
        WHERE id NOT IN (
          SELECT id FROM research_history ORDER BY scanned_at DESC LIMIT 25
        )
      `);
      this.logAuditInternal(actor, 'save_research_scan', result.id);
    });
  }

  replaceWorkspace(state: WorkspaceState, actor = 'system'): void {
    const now = new Date().toISOString();
    this.runInTransaction(() => {
      this.db.exec('DELETE FROM indicators; DELETE FROM talking_points; DELETE FROM briefings; DELETE FROM research_history;');

      const insertInd = this.db.prepare(
        'INSERT INTO indicators (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)',
      );
      state.indicators.forEach((ind, idx) => {
        insertInd.run(ind.id, idx, JSON.stringify(ind), now);
      });

      const insertTp = this.db.prepare(
        'INSERT INTO talking_points (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)',
      );
      state.talkingPoints.forEach((tp, idx) => {
        insertTp.run(tp.id, idx, JSON.stringify(tp), now);
      });

      const insertBr = this.db.prepare(
        'INSERT INTO briefings (id, sort_order, data, updated_at) VALUES (?, ?, ?, ?)',
      );
      state.briefings.forEach((br, idx) => {
        insertBr.run(br.id, idx, JSON.stringify(br), now);
      });

      const insertRes = this.db.prepare(
        'INSERT INTO research_history (id, scanned_at, data) VALUES (?, ?, ?)',
      );
      state.researchHistory.slice(0, 25).forEach((res) => {
        insertRes.run(res.id, res.scannedAt, JSON.stringify(res));
      });

      this.logAuditInternal(actor, 'import_workspace', null);
    });
  }

  resetToBaseline(actor = 'system'): WorkspaceState {
    this.runInTransaction(() => {
      this.db.exec('DELETE FROM indicators; DELETE FROM talking_points; DELETE FROM briefings; DELETE FROM research_history;');
      this.insertSeedData();
      this.logAuditInternal(actor, 'reset_baseline', null);
    });
    return this.getWorkspaceState();
  }

  getAuditLog(limit = 50): Array<{ id: number; actor: string; action: string; target_id: string | null; created_at: string }> {
    return this.db
      .prepare('SELECT id, actor, action, target_id, created_at FROM audit_log ORDER BY id DESC LIMIT ?')
      .all(limit) as Array<{ id: number; actor: string; action: string; target_id: string | null; created_at: string }>;
  }

  logAudit(actor: string, action: string, targetId: string | null = null): void {
    this.logAuditInternal(actor, action, targetId);
  }

  private logAuditInternal(actor: string, action: string, targetId: string | null): void {
    this.db
      .prepare('INSERT INTO audit_log (actor, action, target_id, created_at) VALUES (?, ?, ?, ?)')
      .run(actor, action, targetId, new Date().toISOString());
  }

  close(): void {
    this.db.close();
  }
}
