import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  clampString,
  escapeHtml,
  isPinnedBootstrapAdmin,
  normalizeEmail,
  sanitizePromptInput,
  validateHumanSubmission,
} from './security';

export const FIREBASE_PROJECT_ID = 'robotix-68abe';
const GOOGLE_SECURE_TOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const ALLOWED_INLINE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
]);

// --- 1. HTTP SECURITY HEADERS & CSP ---

export function buildContentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com https://www.google.com https://www.recaptcha.net https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebaseappcheck.googleapis.com https://www.google.com https://www.recaptcha.net https://challenges.cloudflare.com wss://*.firebaseio.com",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://sheeptester.github.io https://turbowarp.org https://www.youtube.com https://www.youtube-nocookie.com https://drive.google.com https://player.vimeo.com https://geo.dailymotion.com https://www.google.com https://www.recaptcha.net https://challenges.cloudflare.com data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com https://*.firebaseapp.com",
    "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com",
  ].join('; ');
}

export function applySecurityHeaders(
  req: Pick<IncomingMessage, 'url'> & { path?: string },
  res: Pick<ServerResponse, 'setHeader' | 'removeHeader'>
): void {
  if (typeof res.removeHeader === 'function') {
    res.removeHeader('X-Powered-By');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader(
    'Permissions-Policy',
    'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()'
  );
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains; preload'
  );
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Content-Security-Policy', buildContentSecurityPolicy());

  const reqPath =
    typeof req.path === 'string' && req.path
      ? req.path
      : String(req.url ?? '').split('?')[0];
  if (reqPath.startsWith('/api/')) {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }
}

export function securityHeadersMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  applySecurityHeaders(req, res);
  next();
}

// --- 2. SLIDING-WINDOW RATE LIMITER ---

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}

export function extractClientIp(
  req: Pick<IncomingMessage, 'headers' | 'socket'> & { ip?: string }
): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createSlidingWindowRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, number[]>();

  return function checkRateLimit(
    req: Pick<IncomingMessage, 'headers' | 'socket'> & { ip?: string }
  ): { allowed: true } | { allowed: false; retryAfterSec: number; message: string } {
    const now = Date.now();
    const windowStart = now - options.windowMs;
    const ip = extractClientIp(req);
    const key = `${options.keyPrefix}:${ip}`;

    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);

    if (timestamps.length >= options.maxRequests) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      return {
        allowed: false,
        retryAfterSec,
        message:
          options.message ||
          'Trop de requêtes détectées. Patiente quelques instants avant de réessayer.',
      };
    }

    timestamps.push(now);
    buckets.set(key, timestamps);

    if (buckets.size > 5000) {
      for (const [entryKey, list] of buckets.entries()) {
        const recent = list.filter((ts) => ts > windowStart);
        if (recent.length === 0) {
          buckets.delete(entryKey);
        } else {
          buckets.set(entryKey, recent);
        }
      }
    }

    return { allowed: true };
  };
}

export function createRateLimiter(options: RateLimiterOptions) {
  const checkRateLimit = createSlidingWindowRateLimiter(options);

  return function rateLimiterMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    const result = checkRateLimit(req);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      res.status(429).json({
        errorCode: 'RATE_LIMITED',
        error: result.message,
      });
      return;
    }
    next();
  };
}

// --- 3. FIREBASE ID TOKEN RS256 VERIFICATION ---

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let cachedCerts: CertCache | null = null;

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  const val = match ? Number(match[1]) : 3600;
  return Number.isFinite(val) && val > 60 ? val : 3600;
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > now) {
    return cachedCerts.certs;
  }

  const response = await fetch(GOOGLE_SECURE_TOKEN_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Impossible de récupérer les certificats Firebase (${response.status}).`);
  }
  const certs = (await response.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(response.headers.get('cache-control'));
  cachedCerts = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const json = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(json) as T;
}

export interface VerifiedFirebaseProf {
  uid: string;
  email: string;
  role: 'admin' | 'prof';
  claims: Record<string, unknown>;
}

export interface VerifyTokenOptions {
  projectId?: string;
  nowSec?: number;
  certsOverride?: Record<string, string>;
  authorizedEmails?: string[];
}

export function getConfiguredAuthorizedProfEmails(): string[] {
  const raw = String(process.env.AUTHORIZED_PROF_EMAILS ?? '');
  const list = raw
    .split(',')
    .map((e) => normalizeEmail(e))
    .filter(Boolean);
  if (!list.includes(BOOTSTRAP_ADMIN_EMAIL)) {
    list.push(BOOTSTRAP_ADMIN_EMAIL);
  }
  return list;
}

export async function verifyFirebaseIdToken(
  authorizationHeader: string | undefined,
  options: VerifyTokenOptions = {}
): Promise<
  | { ok: true; user: VerifiedFirebaseProf }
  | { ok: false; status: 401 | 403; error: string }
> {
  const header = String(authorizationHeader ?? '').trim();
  if (!header.toLowerCase().startsWith('bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Authentification requise (jeton Bearer manquant).',
    };
  }

  const token = header.slice(7).trim();
  const segments = token.split('.');
  if (segments.length !== 3) {
    return {
      ok: false,
      status: 401,
      error: 'Jeton d’authentification invalide.',
    };
  }

  const [encodedHeader, encodedPayload, encodedSig] = segments;
  let jwtHeader: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    jwtHeader = decodeBase64UrlJson<{ alg?: string; kid?: string }>(encodedHeader);
    payload = decodeBase64UrlJson<Record<string, unknown>>(encodedPayload);
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Jeton d’authentification malformé.',
    };
  }

  if (jwtHeader.alg !== 'RS256' || !jwtHeader.kid) {
    return {
      ok: false,
      status: 401,
      error: 'Algorithme ou identifiant de clé JWT non autorisé.',
    };
  }

  let certs: Record<string, string>;
  try {
    certs = options.certsOverride ?? (await fetchGooglePublicCerts());
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Impossible de valider la signature du jeton Firebase.',
    };
  }

  const certPem = certs[jwtHeader.kid];
  if (!certPem) {
    return {
      ok: false,
      status: 401,
      error: 'Clé de signature du jeton inconnue ou expirée.',
    };
  }

  try {
    const sigNorm = encodedSig.replace(/-/g, '+').replace(/_/g, '/');
    const sigBuf = Buffer.from(
      sigNorm + '='.repeat((4 - (sigNorm.length % 4)) % 4),
      'base64'
    );
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${encodedHeader}.${encodedPayload}`);
    verifier.end();
    if (!verifier.verify(certPem, sigBuf)) {
      return {
        ok: false,
        status: 401,
        error: 'Signature du jeton Firebase invalide.',
      };
    }
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Échec de vérification cryptographique du jeton.',
    };
  }

  const projectId = options.projectId ?? FIREBASE_PROJECT_ID;
  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  const aud = typeof payload.aud === 'string' ? payload.aud : '';
  const iss = typeof payload.iss === 'string' ? payload.iss : '';
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const email = normalizeEmail(typeof payload.email === 'string' ? payload.email : '');
  const emailVerified = payload.email_verified === true;

  if (
    aud !== projectId ||
    iss !== `https://securetoken.google.com/${projectId}` ||
    !sub ||
    exp <= nowSec ||
    iat > nowSec + 300
  ) {
    return {
      ok: false,
      status: 401,
      error: 'Jeton Firebase expiré ou émetteur invalide.',
    };
  }

  const isPinnedAdmin = isPinnedBootstrapAdmin(sub, email);
  if (!isPinnedAdmin && (!email || !emailVerified)) {
    return {
      ok: false,
      status: 403,
      error: 'Adresse e-mail non vérifiée.',
    };
  }

  const allowedEmails = options.authorizedEmails ?? getConfiguredAuthorizedProfEmails();
  const claimRole = typeof payload.role === 'string' ? payload.role.toLowerCase() : '';
  const isAdmin =
    isPinnedAdmin ||
    email === BOOTSTRAP_ADMIN_EMAIL ||
    claimRole === 'admin' ||
    payload.admin === true;
  const isProf =
    isAdmin ||
    claimRole === 'prof' ||
    payload.prof === true ||
    allowedEmails.includes(email);

  if (!isProf) {
    return {
      ok: false,
      status: 403,
      error: 'Accès refusé : rôle Professeur ou Administrateur requis.',
    };
  }

  return {
    ok: true,
    user: {
      uid: sub,
      email,
      role: isAdmin ? 'admin' : 'prof',
      claims: payload,
    },
  };
}

// --- 4. STRICT INPUT SCHEMA VALIDATION ---

export type ServerGeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export function validateGeminiGeneratePayload(
  body: unknown
): { ok: true; parts: ServerGeminiPart[] } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Corps de requête JSON invalide.' };
  }
  const rawParts = (body as { parts?: unknown }).parts;
  if (!Array.isArray(rawParts) || rawParts.length === 0 || rawParts.length > 6) {
    return { ok: false, error: 'La requête Gemini doit contenir entre 1 et 6 éléments valides.' };
  }

  const sanitized: ServerGeminiPart[] = [];
  for (const part of rawParts) {
    if (!part || typeof part !== 'object' || Array.isArray(part)) {
      return { ok: false, error: 'Élément Gemini invalide.' };
    }
    const record = part as Record<string, unknown>;
    if (typeof record.text === 'string') {
      const cleanText = sanitizePromptInput(record.text, 16000);
      if (!cleanText) {
        return { ok: false, error: 'Le texte du prompt Gemini ne peut pas être vide.' };
      }
      sanitized.push({ text: cleanText });
      continue;
    }

    if (record.inlineData && typeof record.inlineData === 'object' && !Array.isArray(record.inlineData)) {
      const inline = record.inlineData as Record<string, unknown>;
      const mimeType = String(inline.mimeType ?? '').trim().toLowerCase();
      const data = String(inline.data ?? '').trim();
      if (!ALLOWED_INLINE_MIME_TYPES.has(mimeType)) {
        return { ok: false, error: 'Type de fichier non autorisé pour la génération Gemini.' };
      }
      if (!data || data.length > 2_000_000 || !/^[A-Za-z0-9+/=]+$/.test(data)) {
        return { ok: false, error: 'Données base64 invalides ou trop volumineuses.' };
      }
      sanitized.push({ inlineData: { mimeType, data } });
      continue;
    }

    return { ok: false, error: 'Format de contenu Gemini non autorisé.' };
  }

  return { ok: true, parts: sanitized };
}

export interface ValidatedContactPayload {
  nom: string;
  email: string;
  sujet: string;
  message: string;
}

export function validateContactPayload(
  body: unknown,
  nowMs = Date.now()
): { ok: true; data: ValidatedContactPayload } | { ok: false; status: number; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, status: 400, error: 'Requête invalide.' };
  }
  const record = body as Record<string, unknown>;

  // Anti-bot: champ honeypot + vérification de délai humain minimum
  const humanCheck = validateHumanSubmission({
    honeypotValue: typeof record.website === 'string' ? record.website : '',
    formLoadedAtMs: typeof record.formLoadedAtMs === 'number' ? record.formLoadedAtMs : undefined,
    nowMs,
    minDelayMs: 1200,
  });
  if (!humanCheck.ok) {
    return { ok: false, status: 400, error: humanCheck.error };
  }

  const nom = escapeHtml(clampString(typeof record.nom === 'string' ? record.nom : '', 100));
  const email = normalizeEmail(typeof record.email === 'string' ? record.email : '');
  const sujet = escapeHtml(clampString(typeof record.sujet === 'string' ? record.sujet : '', 150));
  const message = escapeHtml(clampString(typeof record.message === 'string' ? record.message : '', 2000));

  if (!nom || nom.length < 2) {
    return { ok: false, status: 400, error: 'Entre un nom valide (2 à 100 caractères).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 180) {
    return { ok: false, status: 400, error: 'Entre une adresse e-mail valide.' };
  }
  if (!sujet || sujet.length < 3) {
    return { ok: false, status: 400, error: 'Entre un sujet valide (3 caractères min).' };
  }
  if (!message || message.length < 10) {
    return { ok: false, status: 400, error: 'Ton message doit contenir au moins 10 caractères.' };
  }

  return { ok: true, data: { nom, email, sujet, message } };
}

// --- 5. CSRF DOUBLE-SUBMIT & SIGNED SESSION HELPERS ---

export function generateCsrfToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function verifyTimingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = decodeURIComponent(part.slice(0, eq).trim());
    const v = decodeURIComponent(part.slice(eq + 1).trim());
    if (k) result[k] = v;
  }
  return result;
}

export function formatPublicApiError(
  error: unknown,
  fallbackMessage: string,
  isProd = process.env.NODE_ENV === 'production'
): string {
  if (isProd) {
    return fallbackMessage;
  }
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return msg ? `${fallbackMessage} (${msg.slice(0, 140)})` : fallbackMessage;
}
