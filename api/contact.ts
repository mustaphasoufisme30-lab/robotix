import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface VercelNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: unknown;
  _body?: boolean;
  ip?: string;
  path?: string;
}

const MAX_JSON_BODY_BYTES = 1_500 * 1024;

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

export function createContactRateLimiter() {
  const buckets = new Map<string, number[]>();
  const windowMs = 5 * 60_000;
  const maxRequests = Number(process.env.RATE_LIMIT_CONTACT_MAX) || 5;

  return function checkRateLimit(req: VercelNodeRequest) {
    const now = Date.now();
    const windowStart = now - windowMs;
    const key = `contact:${extractClientIp(req)}`;
    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0] ?? now;
      return {
        allowed: false as const,
        retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
        message: 'Trop de messages envoyés depuis cette adresse. Réessaie plus tard.',
      };
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    return { allowed: true as const };
  };
}

const defaultContactLimiter = createContactRateLimiter();

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    try {
      const k = decodeURIComponent(part.slice(0, eq).trim());
      const v = decodeURIComponent(part.slice(eq + 1).trim());
      if (k) result[k] = v;
    } catch {
      // Ignore malformed cookie
    }
  }
  return result;
}

function verifyTimingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

function clampString(input: string | null | undefined, maxLength: number): string {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, Math.max(0, maxLength));
}

async function readJsonBody(req: VercelNodeRequest): Promise<
  | { ok: true; body: unknown }
  | { ok: false; status: 400 | 413; error: string }
> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      const trimmed = req.body.trim();
      if (!trimmed) return { ok: true, body: {} };
      if (Buffer.byteLength(trimmed, 'utf8') > MAX_JSON_BODY_BYTES) {
        return { ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' };
      }
      try {
        return { ok: true, body: JSON.parse(trimmed) };
      } catch {
        return { ok: false, status: 400, error: 'Requête JSON invalide.' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > MAX_JSON_BODY_BYTES) {
        return { ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' };
      }
      const text = req.body.toString('utf8').trim();
      if (!text) return { ok: true, body: {} };
      try {
        return { ok: true, body: JSON.parse(text) };
      } catch {
        return { ok: false, status: 400, error: 'Requête JSON invalide.' };
      }
    }
    if (typeof req.body === 'object') {
      return { ok: true, body: req.body ?? {} };
    }
    return { ok: false, status: 400, error: 'Corps de requête JSON invalide.' };
  }
  if (req.readableEnded) return { ok: true, body: {} };

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;
    const onData = (c: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
      totalBytes += buf.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        settled = true;
        resolve({ ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' });
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({ ok: true, body: {} });
      try {
        resolve({ ok: true, body: JSON.parse(raw) });
      } catch {
        resolve({ ok: false, status: 400, error: 'Requête JSON invalide.' });
      }
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, status: 400, error: 'Erreur de lecture de la requête.' });
    };
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

export async function handleContact(
  req: VercelNodeRequest,
  res: ServerResponse,
  checkLimit = defaultContactLimiter
): Promise<void> {
  try {
    applyApiSecurityHeaders(res);

    const method = String(req.method ?? 'GET').toUpperCase();
    if (method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { ok: false, error: `Méthode ${method} non autorisée.` });
      return;
    }

    const limit = checkLimit(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      sendJson(res, 429, { ok: false, error: limit.message });
      return;
    }

    const cookies = parseCookieHeader(req.headers?.cookie);
    const csrfCookie = cookies.robotix_csrf;
    const csrfHeader = String(req.headers?.['x-csrf-token'] ?? '');
    if (csrfCookie && !verifyTimingSafeEqual(csrfCookie, csrfHeader)) {
      sendJson(res, 403, { error: 'Jeton CSRF invalide ou expiré.' });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) {
      sendJson(res, parsedBody.status, { error: parsedBody.error });
      return;
    }

    const body = parsedBody.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      sendJson(res, 400, { error: 'Requête invalide.' });
      return;
    }
    const record = body as Record<string, unknown>;

    if (String(typeof record.website === 'string' ? record.website : '').trim().length > 0) {
      sendJson(res, 400, { error: 'Soumission automatisée bloquée par la protection anti-bot.' });
      return;
    }

    const formLoadedAtMs = typeof record.formLoadedAtMs === 'number' ? record.formLoadedAtMs : undefined;
    if (
      typeof formLoadedAtMs === 'number' &&
      Number.isFinite(formLoadedAtMs) &&
      Date.now() - formLoadedAtMs < 1200
    ) {
      sendJson(res, 400, { error: 'Envoi trop rapide détecté. Patiente une seconde et réessaie.' });
      return;
    }

    const nom = escapeHtml(clampString(typeof record.nom === 'string' ? record.nom : '', 100));
    const email = String(typeof record.email === 'string' ? record.email : '').trim().toLowerCase();
    const sujet = escapeHtml(clampString(typeof record.sujet === 'string' ? record.sujet : '', 150));
    const message = escapeHtml(clampString(typeof record.message === 'string' ? record.message : '', 2000));

    if (!nom || nom.length < 2) {
      sendJson(res, 400, { error: 'Entre un nom valide (2 à 100 caractères).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 180) {
      sendJson(res, 400, { error: 'Entre une adresse e-mail valide.' });
      return;
    }
    if (!sujet || sujet.length < 3) {
      sendJson(res, 400, { error: 'Entre un sujet valide (3 caractères min).' });
      return;
    }
    if (!message || message.length < 10) {
      sendJson(res, 400, { error: 'Ton message doit contenir au moins 10 caractères.' });
      return;
    }

    const turnstileSecret = String(process.env.TURNSTILE_SECRET_KEY ?? '').trim();
    if (turnstileSecret) {
      const token = String(record.turnstileToken ?? '').trim();
      if (!token) {
        sendJson(res, 400, { error: 'Validation anti-bot requise.' });
        return;
      }
      try {
        const verifyRes = await fetch(
          'https://challenges.cloudflare.com/turnstile/v0/siteverify',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ secret: turnstileSecret, response: token }),
          }
        );
        const verifyJson = (await verifyRes.json()) as { success?: boolean };
        if (!verifyJson.success) {
          sendJson(res, 403, { error: 'Vérification anti-bot refusée.' });
          return;
        }
      } catch {
        sendJson(res, 502, { error: 'Service anti-bot temporairement indisponible.' });
        return;
      }
    }

    sendJson(res, 200, {
      ok: true,
      message: 'Message reçu et validé en toute sécurité.',
    });
  } catch (err) {
    console.error('[ROBOTIX API][/api/contact]', err instanceof Error ? err.message : String(err));
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error: 'Erreur interne lors du traitement du message.',
    });
  }
}

export default async function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handleContact(req, res);
}
