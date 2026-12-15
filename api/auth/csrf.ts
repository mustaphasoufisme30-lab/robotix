import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface VercelNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: unknown;
  _body?: boolean;
  ip?: string;
  path?: string;
}

function sendJson(res: ServerResponse, statusCode: number, payload: Record<string, unknown>): void {
  if (res.writableEnded) return;
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  res.end(JSON.stringify(payload));
}

function applyApiSecurityHeaders(res: ServerResponse): void {
  if (typeof res.removeHeader === 'function') {
    res.removeHeader('X-Powered-By');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
}

function extractClientIp(req: VercelNodeRequest): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createCsrfRateLimiter() {
  const buckets = new Map<string, number[]>();
  return function checkRateLimit(req: VercelNodeRequest) {
    const now = Date.now();
    const windowStart = now - 60_000;
    const key = `csrf:${extractClientIp(req)}`;
    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);
    if (timestamps.length >= 30) {
      const oldest = timestamps[0] ?? now;
      return {
        allowed: false as const,
        retryAfterSec: Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000)),
        message: 'Trop de requêtes détectées. Patiente quelques instants.',
      };
    }
    timestamps.push(now);
    buckets.set(key, timestamps);
    return { allowed: true as const };
  };
}

const defaultCsrfLimiter = createCsrfRateLimiter();

export async function handleAuthCsrf(
  req: VercelNodeRequest,
  res: ServerResponse,
  checkLimit = defaultCsrfLimiter
): Promise<void> {
  try {
    applyApiSecurityHeaders(res);

    const method = String(req.method ?? 'GET').toUpperCase();
    if (method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendJson(res, 405, { ok: false, error: `Méthode ${method} non autorisée.` });
      return;
    }

    const limit = checkLimit(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      sendJson(res, 429, { ok: false, error: limit.message });
      return;
    }

    const csrfToken = crypto.randomBytes(24).toString('hex');
    const isSecure =
      req.headers?.['x-forwarded-proto'] === 'https' ||
      Boolean((req.socket as { encrypted?: boolean } | undefined)?.encrypted);
    const parts = [
      `robotix_csrf=${encodeURIComponent(csrfToken)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Strict',
      'Max-Age=3600',
    ];
    if (isSecure) {
      parts.push('Secure');
    }
    res.setHeader('Set-Cookie', parts.join('; '));
    sendJson(res, 200, { csrfToken });
  } catch (err) {
    console.error('[ROBOTIX API][/api/auth/csrf]', err instanceof Error ? err.message : String(err));
    sendJson(res, 500, { ok: false, error: 'Erreur interne lors de la génération du jeton CSRF.' });
  }
}

export default async function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handleAuthCsrf(req, res);
}
