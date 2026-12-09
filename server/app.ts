import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LoginRequestSchema,
  MetricIndicatorSchema,
  ResearchScanRequestSchema,
  ScriptGenerateRequestSchema,
  TalkingPointSchema,
  WeeklyBriefingSchema,
  WeeklyScanRequestSchema,
  WorkspaceStateSchema,
} from '../shared/schemas.ts';
import { ProviderRouter } from './ai/providerRouter.ts';
import { AiProviderError } from './ai/types.ts';
import {
  clearSessionCookie,
  createRequireAuthMiddleware,
  createSessionToken,
  createVerifyOriginMiddleware,
  getSessionFromRequest,
  loadAuthConfig,
  safeEqualString,
  setSessionCookie,
  type AuthenticatedRequest,
} from './auth.ts';
import { WorkspaceDb } from './db.ts';
import { logger } from './logger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export interface AppDependencies {
  db?: WorkspaceDb;
  router?: ProviderRouter;
  isProduction?: boolean;
  skipFrontend?: boolean;
}

export async function createApp(deps: AppDependencies = {}) {
  const isProduction =
    deps.isProduction ??
    (process.env.NODE_ENV === 'production' || process.argv.includes('--production'));

  const db = deps.db ?? new WorkspaceDb();
  const router = deps.router ?? new ProviderRouter();
  const authConfig = loadAuthConfig(isProduction);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(compression());
  app.use(
    helmet({
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
              imgSrc: ["'self'", 'data:', 'blob:'],
              connectSrc: ["'self'"],
              frameAncestors: ["'none'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Request ID + structured logging
  app.use((req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const requestId = randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api')) {
        logger.info('HTTP request', {
          requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - start,
        });
      }
    });
    next();
  });

  // Strict origin check on mutating API calls
  app.use('/api', createVerifyOriginMiddleware());

  // Body parsers (larger limit only on backup import)
  app.use('/api/workspace/import', express.json({ limit: '512kb' }));
  app.use(express.json({ limit: '100kb' }));

  const generalApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again later.' },
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please wait 15 minutes.' },
  });

  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'AI scan rate limit reached. Please wait a few minutes.' },
  });

  app.use('/api', generalApiLimiter);

  const requireAuth = createRequireAuthMiddleware(authConfig);

  // ── Health & Auth Routes ─────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => {
    let dbOk = false;
    try {
      dbOk = db.ping();
    } catch {
      dbOk = false;
    }

    const aiStatus = router.getStatus();
    const healthy = dbOk && !authConfig.misconfigured;
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      service: 'taraba-progress-desk',
      db: dbOk ? 'ok' : 'error',
      authConfigured: !authConfig.misconfigured,
      ai: {
        mode: aiStatus.mode,
        order: aiStatus.order,
        availableProviders: aiStatus.availableProviders,
      },
    });
  });

  app.get('/api/auth/status', (req, res) => {
    const session = getSessionFromRequest(req, authConfig);
    const aiStatus = router.getStatus();
    res.json({
      authRequired: authConfig.authRequired,
      misconfigured: authConfig.misconfigured,
      authenticated: session.authenticated,
      username: session.username ?? null,
      aiMode: aiStatus.mode,
      availableProviders: aiStatus.availableProviders,
    });
  });

  app.post('/api/auth/login', loginLimiter, (req: AuthenticatedRequest, res) => {
    if (authConfig.misconfigured) {
      res.status(503).json({
        error: 'Server authentication is not configured for production.',
      });
      return;
    }

    if (!authConfig.authRequired) {
      res.json({ authenticated: true, username: 'local-dev' });
      return;
    }

    const parsed = LoginRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const expectedPassword = authConfig.users.get(parsed.data.username);
    if (!expectedPassword || !safeEqualString(parsed.data.password, expectedPassword)) {
      logger.warn('Failed login attempt', {
        requestId: req.requestId,
        username: parsed.data.username,
      });
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = createSessionToken(parsed.data.username, authConfig.sessionSecret);
    setSessionCookie(res, token, isProduction);
    db.logAudit(parsed.data.username, 'login', null);
    res.json({ authenticated: true, username: parsed.data.username });
  });

  app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
    const session = getSessionFromRequest(req, authConfig);
    clearSessionCookie(res, isProduction);
    if (session.username) {
      db.logAudit(session.username, 'logout', null);
    }
    res.json({ ok: true });
  });

  // ── Protected Workspace Persistence Routes ───────────────────────────────
  app.get('/api/workspace', requireAuth, (_req, res) => {
    res.json(db.getWorkspaceState());
  });

  app.put('/api/workspace/indicators/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = MetricIndicatorSchema.safeParse({
      ...req.body,
      id: req.params.id,
    });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid indicator payload.', details: parsed.error.flatten() });
      return;
    }
    db.upsertIndicator(parsed.data, req.deskUser ?? 'desk');
    res.json(parsed.data);
  });

  app.delete('/api/workspace/indicators/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || '').slice(0, 120);
    const deleted = db.deleteIndicator(id, req.deskUser ?? 'desk');
    res.json({ deleted });
  });

  app.put('/api/workspace/talking-points/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = TalkingPointSchema.safeParse({
      ...req.body,
      id: req.params.id,
    });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid talking point payload.', details: parsed.error.flatten() });
      return;
    }
    db.upsertTalkingPoint(parsed.data, req.deskUser ?? 'desk');
    res.json(parsed.data);
  });

  app.delete('/api/workspace/talking-points/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || '').slice(0, 120);
    const deleted = db.deleteTalkingPoint(id, req.deskUser ?? 'desk');
    res.json({ deleted });
  });

  app.put('/api/workspace/briefings/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = WeeklyBriefingSchema.safeParse({
      ...req.body,
      id: req.params.id,
    });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid briefing payload.', details: parsed.error.flatten() });
      return;
    }
    db.upsertBriefing(parsed.data, req.deskUser ?? 'desk');
    res.json(parsed.data);
  });

  app.delete('/api/workspace/briefings/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || '').slice(0, 120);
    const deleted = db.deleteBriefing(id, req.deskUser ?? 'desk');
    res.json({ deleted });
  });

  app.post('/api/workspace/import', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = WorkspaceStateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid workspace backup format.' });
      return;
    }
    db.replaceWorkspace(parsed.data, req.deskUser ?? 'desk');
    res.json({ ok: true, state: db.getWorkspaceState() });
  });

  app.post('/api/workspace/reset', requireAuth, (req: AuthenticatedRequest, res) => {
    const state = db.resetToBaseline(req.deskUser ?? 'desk');
    res.json({ ok: true, state });
  });

  // ── Protected AI Endpoints (Env-Switchable Provider Router) ──────────────
  function handleAiError(err: unknown, req: AuthenticatedRequest, res: Response, fallbackMsg: string) {
    const requestId = req.requestId;
    logger.error('AI route failed', {
      requestId,
      path: req.path,
      error: err instanceof Error ? err.message : String(err),
    });

    if (err instanceof AiProviderError) {
      res.status(err.statusCode).json({
        error: err.statusCode === 503 ? err.message : fallbackMsg,
        requestId,
      });
      return;
    }

    res.status(502).json({
      error: fallbackMsg,
      requestId,
    });
  }

  app.post('/api/research/scan', requireAuth, aiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = ResearchScanRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid research scan request.' });
      return;
    }

    const sectorLabelMap: Record<string, string> = {
      all: 'Security, Education, Agriculture, and Economy',
      security: 'Security',
      education: 'Education',
      agriculture: 'Agriculture',
      economy: 'Economy and Fiscal IGR/Budget',
    };

    const { sector, query } = parsed.data;
    const sectorLabel = sectorLabelMap[sector];
    const targetQuery =
      query ||
      `Latest verified statistics and news for Taraba State, Nigeria under Governor Dr. Agbu Kefas (2023–2026) compared to pre-2023 baselines in ${sectorLabel}.`;

    const controller = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    try {
      const result = await router.runResearchScan(
        { sector, targetQuery, sectorLabel },
        controller.signal,
      );
      const record = {
        id: `scan-${Date.now()}`,
        ...result,
      };
      db.addResearchResult(record, req.deskUser ?? 'desk');
      res.json(record);
    } catch (err) {
      handleAiError(
        err,
        req,
        res,
        'Unable to complete live web research scan right now. Please try again shortly.',
      );
    }
  });

  app.post('/api/scripts/generate', requireAuth, aiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = ScriptGenerateRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid script generation request.';
      res.status(400).json({ error: firstIssue });
      return;
    }

    const controller = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    try {
      const result = await router.generateSocialScripts(parsed.data, controller.signal);
      db.logAudit(req.deskUser ?? 'desk', 'generate_scripts', parsed.data.headline.slice(0, 80));
      res.json(result);
    } catch (err) {
      handleAiError(
        err,
        req,
        res,
        'Unable to generate social media scripts right now. Please try again shortly.',
      );
    }
  });

  app.post('/api/briefings/weekly-scan', requireAuth, aiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = WeeklyScanRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid weekly briefing scan request.' });
      return;
    }

    const controller = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    try {
      const result = await router.runWeeklyBriefingScan(parsed.data, controller.signal);
      db.logAudit(req.deskUser ?? 'desk', 'weekly_scan', parsed.data.weekLabel);
      res.json(result);
    } catch (err) {
      handleAiError(
        err,
        req,
        res,
        'Unable to scan web for weekly policy updates right now. Please try again shortly.',
      );
    }
  });

  // Explicit API 404 handler (never fall through to index.html for /api/*)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler for malformed JSON / body too large
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    if (req.path.startsWith('/api')) {
      res.status(status).json({
        error: status === 413 ? 'Payload too large.' : status === 400 ? 'Malformed JSON request body.' : 'Internal server error.',
      });
      return;
    }
    next(err);
  });

  if (!deps.skipFrontend) {
    if (isProduction) {
      const distDir = path.resolve(ROOT_DIR, 'dist');
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), {
          maxAge: '1y',
          immutable: true,
        }),
      );
      app.use(
        express.static(distDir, {
          setHeaders: (res) => {
            res.setHeader('Cache-Control', 'no-cache');
          },
        }),
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }
  }

  return { app, db, router, authConfig };
}
