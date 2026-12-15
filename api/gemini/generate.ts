import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface VercelNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: unknown;
  _body?: boolean;
  ip?: string;
  path?: string;
}

export interface VerifyTokenOptions {
  projectId?: string;
  nowSec?: number;
  certsOverride?: Record<string, string>;
  authorizedEmails?: string[];
}

export interface GeminiHandlerOptions {
  verifyTokenOptions?: VerifyTokenOptions;
}

export type ServerGeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export type GeminiErrorCategory =
  | 'AUTH_ERROR'
  | 'GEMINI_CONFIG_ERROR'
  | 'GEMINI_QUOTA_EXCEEDED'
  | 'GEMINI_BAD_REQUEST'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_UPSTREAM_ERROR'
  | 'SERVER_INTERNAL_ERROR';

export interface ClassifiedUpstreamError {
  httpStatus: number;
  errorCode: GeminiErrorCategory;
  publicMessage: string;
  sanitizedLog: string;
}

const FIREBASE_PROJECT_ID = 'robotix-68abe';
const BOOTSTRAP_ADMIN_EMAIL = 'mustaphasoufisme@gmail.com';
const GOOGLE_SECURE_TOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const GEMINI_PRIMARY_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
const GEMINI_FALLBACK_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent';
const MAX_JSON_BODY_BYTES = 1_500 * 1024;
const GEMINI_REQUEST_TIMEOUT_MS = 25_000;

const ALLOWED_INLINE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
]);

export function redactSensitiveTokens(text: string): string {
  return String(text ?? '')
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_API_KEY]')
    .replace(/(key=)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/=]+/gi, '$1[REDACTED_TOKEN]');
}

export function isConfiguredGeminiKey(rawKey: string | undefined): string | null {
  const trimmed = String(rawKey ?? '').trim();
  if (
    !trimmed ||
    trimmed === 'MY_GEMINI_API_KEY' ||
    trimmed === 'YOUR_API_KEY' ||
    trimmed.length < 15
  ) {
    return null;
  }
  return trimmed;
}

function normalizeEmail(email: string | null | undefined): string {
  return String(email ?? '').trim().toLowerCase();
}

function sanitizePromptInput(input: string | null | undefined, maxLength = 16000): string {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, Math.max(0, maxLength))
    .replace(/<\|im_start\|>|<\|im_end\|>|```system/gi, '')
    .trim();
}

function applyApiSecurityHeaders(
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

  const reqPath =
    typeof req.path === 'string' && req.path
      ? req.path
      : String(req.url ?? '').split('?')[0];
  if (!reqPath || reqPath.startsWith('/api/')) {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }
}

function extractClientIp(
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

export function createGeminiRateLimiter() {
  const buckets = new Map<string, number[]>();
  const windowMs = 60_000;
  const maxRequests = Number(process.env.RATE_LIMIT_GEMINI_MAX) || 15;

  return function checkRateLimit(
    req: Pick<IncomingMessage, 'headers' | 'socket'> & { ip?: string }
  ): { allowed: true } | { allowed: false; retryAfterSec: number; message: string } {
    const now = Date.now();
    const windowStart = now - windowMs;
    const key = `gemini_prof:${extractClientIp(req)}`;
    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      return {
        allowed: false,
        retryAfterSec,
        message: 'Limite de générations Gemini atteinte. Patiente une minute.',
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

const defaultRateLimiter = createGeminiRateLimiter();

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

function getConfiguredAuthorizedProfEmails(): string[] {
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

async function verifyFirebaseIdToken(
  authorizationHeader: string | undefined,
  options: VerifyTokenOptions = {}
): Promise<
  | { ok: true; email: string; uid: string }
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

  if (!email || !emailVerified) {
    return {
      ok: false,
      status: 403,
      error: 'Adresse e-mail Google non vérifiée.',
    };
  }

  const allowedEmails = options.authorizedEmails ?? getConfiguredAuthorizedProfEmails();
  const claimRole = typeof payload.role === 'string' ? payload.role.toLowerCase() : '';
  const isAdmin =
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

  return { ok: true, email, uid: sub };
}

function validateGeminiGeneratePayload(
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

export function classifyGeminiUpstreamError(
  upstreamStatus: number,
  rawBody: string
): ClassifiedUpstreamError {
  const safeSnippet = redactSensitiveTokens(rawBody).replace(/\s+/g, ' ').slice(0, 260);
  const lower = safeSnippet.toLowerCase();

  if (
    upstreamStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      httpStatus: 429,
      errorCode: 'GEMINI_QUOTA_EXCEEDED',
      publicMessage:
        'Quota Gemini dépassé ou limite de requêtes atteinte (Code Google : 429). Patiente un moment ou vérifie le quota de la clé GEMINI_API_KEY.',
      sanitizedLog: `status=${upstreamStatus} category=QUOTA detail=${safeSnippet}`,
    };
  }

  if (
    upstreamStatus === 401 ||
    upstreamStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_service_blocked')
  ) {
    return {
      httpStatus: 502,
      errorCode: 'GEMINI_CONFIG_ERROR',
      publicMessage:
        `Configuration Gemini refusée par Google (Code Google : ${upstreamStatus}). Vérifie que GEMINI_API_KEY sur Vercel est valide et que l'API Generative Language est activée.`,
      sanitizedLog: `status=${upstreamStatus} category=GEMINI_CONFIG detail=${safeSnippet}`,
    };
  }

  if (upstreamStatus === 404 || lower.includes('not_found')) {
    return {
      httpStatus: 502,
      errorCode: 'GEMINI_CONFIG_ERROR',
      publicMessage:
        `Modèle Gemini introuvable côté Google (Code Google : ${upstreamStatus}). Vérifie la configuration du modèle sur le serveur.`,
      sanitizedLog: `status=${upstreamStatus} category=MODEL_NOT_FOUND detail=${safeSnippet}`,
    };
  }

  if (upstreamStatus === 400) {
    return {
      httpStatus: 400,
      errorCode: 'GEMINI_BAD_REQUEST',
      publicMessage:
        'La requête envoyée à Gemini est invalide ou trop volumineuse. Réduis le texte ou vérifie les pièces jointes.',
      sanitizedLog: `status=${upstreamStatus} category=BAD_REQUEST detail=${safeSnippet}`,
    };
  }

  if (upstreamStatus === 504 || upstreamStatus === 408) {
    return {
      httpStatus: 504,
      errorCode: 'GEMINI_TIMEOUT',
      publicMessage:
        'Le service Gemini a mis trop de temps à répondre. Réessaie dans quelques secondes.',
      sanitizedLog: `status=${upstreamStatus} category=TIMEOUT detail=${safeSnippet}`,
    };
  }

  return {
    httpStatus: 502,
    errorCode: 'GEMINI_UPSTREAM_ERROR',
    publicMessage: `Erreur du service Google Gemini (Code Google : ${upstreamStatus}). Réessaie dans quelques instants.`,
    sanitizedLog: `status=${upstreamStatus} category=UPSTREAM detail=${safeSnippet}`,
  };
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>
): void {
  if (res.writableEnded) return;
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  res.end(JSON.stringify(payload));
}

async function readJsonBody(
  req: VercelNodeRequest
): Promise<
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

  if (req.readableEnded) {
    return { ok: true, body: {} };
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const cleanup = () => {
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('error', onError);
    };

    const onData = (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        settled = true;
        cleanup();
        resolve({ ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' });
        return;
      }
      chunks.push(buf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({ ok: true, body: {} });
        return;
      }
      try {
        resolve({ ok: true, body: JSON.parse(raw) });
      } catch {
        resolve({ ok: false, status: 400, error: 'Requête JSON invalide.' });
      }
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ok: false, status: 400, error: 'Erreur de lecture du corps de la requête.' });
    };

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

function logServerError(category: string, detail: unknown): void {
  const msg = detail instanceof Error ? `${detail.name}: ${detail.message}` : String(detail ?? '');
  console.error(`[ROBOTIX API][/api/gemini/generate][${category}] ${redactSensitiveTokens(msg).slice(0, 400)}`);
}

export async function handleGeminiGenerate(
  req: VercelNodeRequest,
  res: ServerResponse,
  options: GeminiHandlerOptions = {},
  checkLimit = defaultRateLimiter
): Promise<void> {
  try {
    applyApiSecurityHeaders(req, res);

    const method = String(req.method ?? 'GET').toUpperCase();
    if (method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, {
        ok: false,
        errorCode: 'METHOD_NOT_ALLOWED',
        error: `Méthode HTTP ${method} non autorisée (POST requis).`,
      });
      return;
    }

    const limitResult = checkLimit(req);
    if (!limitResult.allowed) {
      res.setHeader('Retry-After', String(limitResult.retryAfterSec));
      sendJson(res, 429, {
        ok: false,
        errorCode: 'GEMINI_QUOTA_EXCEEDED',
        error: limitResult.message,
      });
      return;
    }

    const authResult = await verifyFirebaseIdToken(
      req.headers?.authorization,
      options.verifyTokenOptions
    );
    if (!authResult.ok) {
      logServerError('AUTH_ERROR', `${authResult.status}: ${authResult.error}`);
      sendJson(res, authResult.status, {
        ok: false,
        errorCode: 'AUTH_ERROR',
        error: authResult.error,
      });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) {
      sendJson(res, parsedBody.status, {
        ok: false,
        errorCode: 'GEMINI_BAD_REQUEST',
        error: parsedBody.error,
      });
      return;
    }

    const payloadCheck = validateGeminiGeneratePayload(parsedBody.body);
    if (!payloadCheck.ok) {
      sendJson(res, 400, {
        ok: false,
        errorCode: 'GEMINI_BAD_REQUEST',
        error: payloadCheck.error,
      });
      return;
    }

    const apiKey = isConfiguredGeminiKey(process.env.GEMINI_API_KEY);
    if (!apiKey) {
      logServerError('GEMINI_CONFIG_ERROR', 'GEMINI_API_KEY manquante ou placeholder.');
      sendJson(res, 503, {
        ok: false,
        errorCode: 'GEMINI_CONFIG_ERROR',
        error:
          "Configuration Gemini manquante sur le serveur : vérifie que la variable d'environnement GEMINI_API_KEY est définie dans Vercel (sans préfixe VITE_) puis redéploie.",
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_REQUEST_TIMEOUT_MS);

    try {
      const requestBody = JSON.stringify({
        contents: [{ parts: payloadCheck.parts }],
      });

      let upstreamResponse = await fetch(GEMINI_PRIMARY_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: requestBody,
        signal: controller.signal,
      });

      let rawText = await upstreamResponse.text();

      if (upstreamResponse.status === 503 || upstreamResponse.status === 404) {
        const fallbackResponse = await fetch(GEMINI_FALLBACK_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: requestBody,
          signal: controller.signal,
        });
        if (fallbackResponse.ok) {
          upstreamResponse = fallbackResponse;
          rawText = await fallbackResponse.text();
        }
      }

      if (!upstreamResponse.ok) {
        const classified = classifyGeminiUpstreamError(upstreamResponse.status, rawText);
        logServerError(classified.errorCode, classified.sanitizedLog);
        sendJson(res, classified.httpStatus, {
          ok: false,
          errorCode: classified.errorCode,
          upstreamStatus: upstreamResponse.status,
          error: classified.publicMessage,
        });
        return;
      }

      sendJson(res, 200, {
        rawText,
        upstreamStatus: upstreamResponse.status,
        upstreamOk: true,
      });
    } catch (upstreamErr) {
      const isTimeout =
        upstreamErr instanceof Error &&
        (upstreamErr.name === 'AbortError' || upstreamErr.message.toLowerCase().includes('abort'));
      if (isTimeout) {
        logServerError('GEMINI_TIMEOUT', upstreamErr);
        sendJson(res, 504, {
          ok: false,
          errorCode: 'GEMINI_TIMEOUT',
          error:
            'La génération Gemini a dépassé le délai serveur (25s). Réessaie avec 5 questions.',
        });
        return;
      }

      logServerError('GEMINI_UPSTREAM_ERROR', upstreamErr);
      sendJson(res, 502, {
        ok: false,
        errorCode: 'GEMINI_UPSTREAM_ERROR',
        error: 'Impossible de contacter le service Google Gemini depuis le serveur.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (fatalErr) {
    logServerError('SERVER_INTERNAL_ERROR', fatalErr);
    const safeReason =
      fatalErr instanceof Error
        ? redactSensitiveTokens(fatalErr.message).slice(0, 120)
        : 'Erreur inattendue';
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error: `Erreur serveur sécurisé (500) : ${safeReason}`,
    });
  }
}

export default async function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handleGeminiGenerate(req, res);
}
