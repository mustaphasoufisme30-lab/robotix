import type { ServerResponse } from 'node:http';
import type { VercelNodeRequest } from '../auth/csrf';
import {
  defaultFirestoreAdapter,
  FirestoreRequestError,
  hasServiceAccountConfig,
  type FirestoreDocumentRepository,
} from '../../src/utils/firestoreServerClient';
import { CLASSES } from '../../src/utils/robotixLogic';

const CACHE_TTL_MS = 60_000;
const VALID_CLASSES = new Set<string>(CLASSES);

export interface PublicClassementOptions {
  adapter?: FirestoreDocumentRepository;
  skipServiceAccountCheck?: boolean;
  cacheTtlMs?: number;
}

interface CacheEntry {
  payload: {
    ok: true;
    students: Array<Record<string, unknown>>;
    results: Array<Record<string, unknown>>;
    updatedAt: string;
  };
  expiresAtMs: number;
}

let cachedClassement: CacheEntry | null = null;
let inFlightPromise: Promise<CacheEntry> | null = null;

export function clearPublicClassementCache(): void {
  cachedClassement = null;
  inFlightPromise = null;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>,
  cacheHeader?: string
): void {
  if (res.writableEnded) return;
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (cacheHeader) {
      res.setHeader('Cache-Control', cacheHeader);
    }
  }
  res.end(JSON.stringify(payload));
}

function applySecurityHeaders(res: ServerResponse): void {
  if (typeof res.removeHeader === 'function') {
    res.removeHeader('X-Powered-By');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Frame-Options', 'DENY');
}

function extractClientIp(req: VercelNodeRequest): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createPublicClassementRateLimiter() {
  const buckets = new Map<string, number[]>();
  return function checkRateLimit(req: VercelNodeRequest) {
    const now = Date.now();
    const windowStart = now - 60_000;
    const key = `classement:${extractClientIp(req)}`;
    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);
    if (timestamps.length >= 60) {
      const oldest = timestamps[0] ?? now;
      return {
        allowed: false as const,
        retryAfterSec: Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000)),
        message: 'Trop de requêtes. Réessaie dans quelques instants.',
      };
    }
    timestamps.push(now);
    buckets.set(key, timestamps);
    return { allowed: true as const };
  };
}

const defaultClassementLimiter = createPublicClassementRateLimiter();

function sanitizeStudentForPublicLeaderboard(
  id: string,
  data: Record<string, unknown>
): Record<string, unknown> | null {
  if (!id) return null;
  const nom = String(data.nom ?? '').trim().slice(0, 80);
  const prenom = String(data.prenom ?? '').trim().slice(0, 80);
  const classe = String(data.classe ?? '').trim();
  const rawGroupe = String(data.groupe ?? 'Groupe A').trim();
  const groupe = rawGroupe === 'Groupe B' ? 'Groupe B' : 'Groupe A';
  const avatar = data.avatar === 'fille' ? 'fille' : 'garcon';
  const rawPoints = Number(data.points ?? 0);
  const points = Number.isFinite(rawPoints) && rawPoints > 0 ? Math.round(rawPoints * 10) / 10 : 0;

  if (!nom && !prenom) return null;

  const entry: Record<string, unknown> = {
    id,
    nom,
    prenom,
    classe: VALID_CLASSES.has(classe) ? classe : classe.slice(0, 20),
    groupe,
    avatar,
    points,
    badges: [],
    derniereActivite: '',
  };

  if (typeof data.nomArabe === 'string' && data.nomArabe.trim()) {
    entry.nomArabe = data.nomArabe.trim().slice(0, 80);
  }
  if (typeof data.prenomArabe === 'string' && data.prenomArabe.trim()) {
    entry.prenomArabe = data.prenomArabe.trim().slice(0, 80);
  }

  return entry;
}

function sanitizeResultForPublicLeaderboard(
  id: string,
  data: Record<string, unknown>
): Record<string, unknown> | null {
  const studentId = String(data.studentId ?? '').trim();
  if (!id || !studentId) return null;
  const rawScore = Number(data.score ?? 0);
  const score = Number.isFinite(rawScore) && rawScore >= 0 ? Math.min(20, rawScore) : 0;
  const date = typeof data.date === 'string' ? data.date.slice(0, 40) : '';
  return {
    id,
    studentId,
    score,
    date,
  };
}

async function fetchAndCacheClassement(
  adapter: FirestoreDocumentRepository,
  ttlMs: number
): Promise<CacheEntry> {
  const [studentDocs, resultDocs] = await Promise.all([
    adapter.listDocs('students', { kind: 'service_account' }),
    adapter.listDocs('results', { kind: 'service_account' }).catch(() => []),
  ]);

  const students = studentDocs
    .map((entry) => sanitizeStudentForPublicLeaderboard(entry.id, entry.data))
    .filter((s): s is Record<string, unknown> => s !== null);

  const validStudentIds = new Set(students.map((s) => String(s.id)));
  const results = resultDocs
    .map((entry) => sanitizeResultForPublicLeaderboard(entry.id, entry.data))
    .filter(
      (r): r is Record<string, unknown> =>
        r !== null && validStudentIds.has(String(r.studentId))
    );

  const cacheEntry: CacheEntry = {
    payload: {
      ok: true,
      students,
      results,
      updatedAt: new Date().toISOString(),
    },
    expiresAtMs: Date.now() + ttlMs,
  };

  if (ttlMs > 0) {
    cachedClassement = cacheEntry;
  }

  return cacheEntry;
}

export async function handlePublicClassement(
  req: VercelNodeRequest,
  res: ServerResponse,
  options: PublicClassementOptions = {},
  checkLimit = defaultClassementLimiter
): Promise<void> {
  try {
    applySecurityHeaders(res);

    const method = String(req.method ?? 'GET').toUpperCase();
    if (method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendJson(res, 405, { ok: false, error: `Méthode ${method} non autorisée.` }, 'no-store');
      return;
    }

    const limitCheck = checkLimit(req);
    if (!limitCheck.allowed) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
      sendJson(res, 429, { ok: false, error: limitCheck.message }, 'no-store');
      return;
    }

    const ttlMs = options.cacheTtlMs ?? CACHE_TTL_MS;
    const now = Date.now();
    if (ttlMs > 0 && cachedClassement && cachedClassement.expiresAtMs > now) {
      sendJson(
        res,
        200,
        cachedClassement.payload,
        'public, max-age=60, s-maxage=60, stale-while-revalidate=120'
      );
      return;
    }

    const adapter = options.adapter ?? defaultFirestoreAdapter;
    if (!options.skipServiceAccountCheck && !options.adapter && !hasServiceAccountConfig()) {
      sendJson(
        res,
        503,
        {
          ok: false,
          errorCode: 'CONFIGURATION_REQUIRED',
          error: 'Source serveur non configurée pour le classement public.',
        },
        'no-store'
      );
      return;
    }

    if (ttlMs > 0 && inFlightPromise) {
      const shared = await inFlightPromise;
      sendJson(
        res,
        200,
        shared.payload,
        'public, max-age=60, s-maxage=60, stale-while-revalidate=120'
      );
      return;
    }

    const promise = fetchAndCacheClassement(adapter, ttlMs);
    if (ttlMs > 0) {
      inFlightPromise = promise;
    }
    try {
      const fresh = await promise;
      sendJson(
        res,
        200,
        fresh.payload,
        'public, max-age=60, s-maxage=60, stale-while-revalidate=120'
      );
    } finally {
      if (inFlightPromise === promise) {
        inFlightPromise = null;
      }
    }
  } catch (err) {
    const status = err instanceof FirestoreRequestError ? err.status : 500;
    const code = err instanceof FirestoreRequestError ? err.code : 'SERVER_INTERNAL_ERROR';
    const message =
      err instanceof FirestoreRequestError
        ? err.message
        : 'Impossible de charger le classement des élèves pour le moment.';
    console.error('[ROBOTIX API][/api/public/classement]', err instanceof Error ? err.message : String(err));
    sendJson(res, status, { ok: false, errorCode: code, error: message }, 'no-store');
  }
}

export default async function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handlePublicClassement(req, res);
}
