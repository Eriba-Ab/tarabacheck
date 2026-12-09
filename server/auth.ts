import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { logger } from './logger.ts';

export const SESSION_COOKIE_NAME = 'taraba_desk_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface AuthConfig {
  authRequired: boolean;
  misconfigured: boolean;
  users: Map<string, string>;
  sessionSecret: string;
}

export interface AuthenticatedRequest extends Request {
  deskUser?: string;
  requestId?: string;
}

function sha256Buffer(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function safeEqualString(a: string, b: string): boolean {
  return timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

export function loadAuthConfig(isProduction: boolean): AuthConfig {
  const users = new Map<string, string>();
  const deskUsersRaw = process.env.DESK_USERS?.trim();
  const singlePassword = process.env.DESK_ACCESS_PASSWORD?.trim();

  if (deskUsersRaw) {
    for (const pair of deskUsersRaw.split(',')) {
      const idx = pair.indexOf(':');
      if (idx <= 0) continue;
      const username = pair.slice(0, idx).trim();
      const password = pair.slice(idx + 1).trim();
      if (username && password) {
        users.set(username, password);
      }
    }
  }

  if (singlePassword && !users.has('desk')) {
    users.set('desk', singlePassword);
  }

  const hasConfiguredUsers = users.size > 0;
  const authRequired = isProduction || hasConfiguredUsers;
  const misconfigured = isProduction && !hasConfiguredUsers;

  let sessionSecret = process.env.SESSION_SECRET?.trim() || '';
  if (!sessionSecret) {
    if (hasConfiguredUsers) {
      const seed = Array.from(users.entries())
        .map(([u, p]) => `${u}:${p}`)
        .join('|');
      sessionSecret = createHash('sha256').update(`taraba-desk-session:${seed}`).digest('hex');
      if (isProduction) {
        logger.warn('SESSION_SECRET is not set; deriving ephemeral fallback from credentials.');
      }
    } else {
      sessionSecret = 'dev-insecure-session-secret';
    }
  }

  return {
    authRequired,
    misconfigured,
    users,
    sessionSecret,
  };
}

export function createSessionToken(username: string, secret: string, now = Date.now()): string {
  const payload = JSON.stringify({
    u: username,
    exp: now + SESSION_TTL_MS,
  });
  const encodedPayload = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): { valid: boolean; username?: string } {
  if (!token || typeof token !== 'string') return { valid: false };
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return { valid: false };

  const encodedPayload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encodedPayload || !sig) return { valid: false };

  const expectedSig = createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  if (!safeEqualString(sig, expectedSig)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      u?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.u !== 'string' || typeof parsed.exp !== 'number') {
      return { valid: false };
    }
    if (now > parsed.exp) {
      return { valid: false };
    }
    return { valid: true, username: parsed.u };
  } catch {
    return { valid: false };
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(value);
    }
  }
  return result;
}

export function getSessionFromRequest(req: Request, config: AuthConfig): {
  authenticated: boolean;
  username?: string;
} {
  if (!config.authRequired) {
    return { authenticated: true, username: 'local-dev' };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  const verified = verifySessionToken(token, config.sessionSecret);
  if (!verified.valid || !verified.username || !config.users.has(verified.username)) {
    return { authenticated: false };
  }
  return { authenticated: true, username: verified.username };
}

export function createRequireAuthMiddleware(config: AuthConfig) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (config.misconfigured) {
      res.status(503).json({
        error: 'Server authentication is not configured for production. Set DESK_ACCESS_PASSWORD or DESK_USERS.',
      });
      return;
    }

    const session = getSessionFromRequest(req, config);
    if (!session.authenticated) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    req.deskUser = session.username;
    next();
  };
}

export function createVerifyOriginMiddleware() {
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }

    const origin = req.headers.origin;
    if (!origin) {
      // Non-browser clients / same-origin requests without Origin header
      next();
      return;
    }

    const host = req.get('host');
    try {
      const originUrl = new URL(origin);
      const isAllowedList = allowedOrigins.includes(originUrl.origin);
      const matchesHost = Boolean(host && originUrl.host === host);
      if (isAllowedList || matchesHost) {
        next();
        return;
      }
    } catch {
      // Invalid Origin header
    }

    res.status(403).json({ error: 'Cross-origin request rejected.' });
  };
}

export function shouldUseSecureCookie(isProduction: boolean): boolean {
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (override === 'false') return false;
  if (override === 'true') return true;
  return isProduction;
}

export function setSessionCookie(res: Response, token: string, isProduction: boolean): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(isProduction),
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response, isProduction: boolean): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(isProduction),
    path: '/',
  });
}
