import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface VercelNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: unknown;
  _body?: boolean;
  ip?: string;
  path?: string;
}

export interface AssistantQuotaStatus {
  used: number;
  remaining: number;
  limit: number;
  dateKey: string;
  lastUsedAt: string | null;
  isExhausted: boolean;
  hasCustomLimit?: boolean;
}

export interface AssistantVerifyTokenOptions {
  projectId?: string;
  nowSec?: number;
  certsOverride?: Record<string, string>;
  authorizedEmails?: string[];
}

export interface FirestoreDocRecord {
  exists: boolean;
  data: Record<string, unknown>;
  updateTime?: string;
}

export interface FirestoreAdapter {
  getDoc: (
    collectionPath: string,
    docId: string,
    authBearerToken?: string
  ) => Promise<FirestoreDocRecord>;
  commitWrite: (params: {
    collectionPath: string;
    docId: string;
    data: Record<string, unknown>;
    precondition?: { exists?: boolean; updateTime?: string };
    authBearerToken?: string;
  }) => Promise<{ ok: true; updateTime?: string } | { ok: false; conflict: boolean; status: number; message: string }>;
}

export interface AssistantHandlerOptions {
  verifyTokenOptions?: AssistantVerifyTokenOptions;
  firestoreAdapterOverride?: FirestoreAdapter;
  nowDate?: () => Date;
  skipAuthInDevIfNoToken?: boolean;
}

const FIREBASE_PROJECT_ID = 'robotix-68abe';
const BOOTSTRAP_ADMIN_EMAIL = 'mustaphasoufisme@gmail.com';
const DEFAULT_DAILY_QUOTA = 5;
const MIN_DAILY_QUOTA = 1;
const MAX_DAILY_QUOTA = 100;
const QUOTA_TIMEZONE = 'Africa/Casablanca';
const GOOGLE_SECURE_TOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const MAX_JSON_BODY_BYTES = 1_500 * 1024;
const REQUEST_TIMEOUT_MS = 25_000;
const PRIMARY_MODEL_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent';
const FALLBACK_MODEL_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

const casablancaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: QUOTA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function getCasablancaDateKey(date: Date = new Date()): string {
  const parts = casablancaDateFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function redactSensitiveTokens(text: string): string {
  return String(text ?? '')
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_API_KEY]')
    .replace(/(key=)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/=]+/gi, '$1[REDACTED_TOKEN]');
}

function isConfiguredGeminiKey(rawKey: string | undefined): string | null {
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

function sanitizePromptInput(input: unknown, maxLength = 2000): string {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, Math.max(0, maxLength))
    .replace(/<\|im_start\|>|<\|im_end\|>|```system/gi, '')
    .trim();
}

function normalizeEmail(email: string | null | undefined): string {
  return String(email ?? '').trim().toLowerCase();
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

function sendJson(res: ServerResponse, statusCode: number, payload: Record<string, unknown>): void {
  if (res.writableEnded) return;
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  res.end(JSON.stringify(payload));
}

function extractClientIp(req: VercelNodeRequest): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createAssistantRateLimiter() {
  const buckets = new Map<string, number[]>();
  const windowMs = 60_000;
  const maxRequests = Number(process.env.RATE_LIMIT_ASSISTANT_MAX) || 20;

  return function checkRateLimit(req: VercelNodeRequest) {
    const now = Date.now();
    const windowStart = now - windowMs;
    const key = `assistant:${extractClientIp(req)}`;
    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0] ?? now;
      return {
        allowed: false as const,
        retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
        message: 'Trop de questions envoyées rapidement. Patiente une minute.',
      };
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    return { allowed: true as const };
  };
}

const defaultAssistantLimiter = createAssistantRateLimiter();

// --- Firebase ID Token Verification (RS256, zero external dependencies) ---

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

export interface VerifiedAssistantUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAnonymous: boolean;
  isProfOrAdmin: boolean;
  rawToken: string;
}

async function verifyAssistantFirebaseToken(
  authorizationHeader: string | undefined,
  options: AssistantVerifyTokenOptions = {}
): Promise<
  | { ok: true; user: VerifiedAssistantUser }
  | { ok: false; status: 401; error: string }
> {
  const header = String(authorizationHeader ?? '').trim();
  if (!header.toLowerCase().startsWith('bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Authentification Firebase requise pour utiliser l’assistant IA.',
    };
  }

  const token = header.slice(7).trim();
  const segments = token.split('.');
  if (segments.length !== 3) {
    return {
      ok: false,
      status: 401,
      error: 'Jeton Firebase invalide.',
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
      error: 'Jeton Firebase malformé.',
    };
  }

  if (jwtHeader.alg !== 'RS256' || !jwtHeader.kid) {
    return {
      ok: false,
      status: 401,
      error: 'Algorithme ou clé de jeton Firebase non autorisé.',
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
      error: 'Clé de signature du jeton Firebase inconnue ou expirée.',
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
      error: 'Échec de vérification cryptographique du jeton Firebase.',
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
      error: 'Session Firebase expirée ou invalide. Recharge la page.',
    };
  }

  const firebaseMeta =
    payload.firebase && typeof payload.firebase === 'object'
      ? (payload.firebase as { sign_in_provider?: unknown })
      : null;
  const isAnonymous =
    firebaseMeta?.sign_in_provider === 'anonymous' || (!email && !emailVerified);

  const authorizedEmails = (options.authorizedEmails ?? getConfiguredAuthorizedProfEmails()).map(
    normalizeEmail
  );
  const claimRole = typeof payload.role === 'string' ? payload.role.toLowerCase() : '';
  const isProfOrAdmin =
    emailVerified &&
    Boolean(email) &&
    (authorizedEmails.includes(email) ||
      claimRole === 'admin' ||
      claimRole === 'prof' ||
      payload.admin === true ||
      payload.prof === true);

  return {
    ok: true,
    user: {
      uid: sub,
      email,
      emailVerified,
      isAnonymous,
      isProfOrAdmin,
      rawToken: token,
    },
  };
}

// --- Optional Google Service Account OAuth2 (zero deps) ---

interface ServiceAccountCreds {
  clientEmail: string;
  privateKey: string;
}

let cachedServiceToken: { token: string; expiresAtMs: number } | null = null;

function readServiceAccountFromEnv(): ServiceAccountCreds | null {
  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        client_email?: string;
        private_key?: string;
      };
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    } catch {
      // Ignore malformed JSON
    }
  }
  const email = String(process.env.FIREBASE_CLIENT_EMAIL ?? '').trim();
  const key = String(process.env.FIREBASE_PRIVATE_KEY ?? '').trim();
  if (email && key) {
    return {
      clientEmail: email,
      privateKey: key.replace(/\\n/g, '\n'),
    };
  }
  return null;
}

function encodeBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getServiceAccountAccessToken(): Promise<string | null> {
  const creds = readServiceAccountFromEnv();
  if (!creds) return null;

  const now = Date.now();
  if (cachedServiceToken && cachedServiceToken.expiresAtMs > now + 60_000) {
    return cachedServiceToken.token;
  }

  const nowSec = Math.floor(now / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = encodeBase64Url(
    JSON.stringify({
      iss: creds.clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: GOOGLE_OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = encodeBase64Url(signer.sign(creds.privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!tokenRes.ok) {
    throw new Error(`Service account OAuth2 failed (${tokenRes.status}).`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenData.access_token) {
    throw new Error('Service account access_token missing.');
  }
  const ttlMs = (Number(tokenData.expires_in) || 3500) * 1000;
  cachedServiceToken = {
    token: tokenData.access_token,
    expiresAtMs: now + ttlMs,
  };
  return tokenData.access_token;
}

// --- Firestore REST Value Encoding & Adapter ---

function fromFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('stringValue' in v) return String(v.stringValue ?? '');
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return String(v.timestampValue ?? '');
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] })?.values ?? [];
    return arr.map(fromFirestoreValue);
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> })?.fields ?? {};
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(fv);
    }
    return out;
  }
  return undefined;
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function parseFirestoreDocument(json: Record<string, unknown>): FirestoreDocRecord {
  const fields = (json.fields as Record<string, unknown> | undefined) ?? {};
  const data: Record<string, unknown> = {};
  for (const [k, fv] of Object.entries(fields)) {
    data[k] = fromFirestoreValue(fv);
  }
  return {
    exists: true,
    data,
    updateTime: typeof json.updateTime === 'string' ? json.updateTime : undefined,
  };
}

function createRestFirestoreAdapter(): FirestoreAdapter {
  const resolveBearer = async (callerToken?: string): Promise<string | undefined> => {
    try {
      const saToken = await getServiceAccountAccessToken();
      if (saToken) return saToken;
    } catch (err) {
      console.error(
        '[ROBOTIX API][/api/assistant/chat][SERVICE_ACCOUNT_ERROR]',
        err instanceof Error ? redactSensitiveTokens(err.message) : String(err)
      );
    }
    return callerToken;
  };

  return {
    async getDoc(collectionPath: string, docId: string, authBearerToken?: string) {
      const token = await resolveBearer(authBearerToken);
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const url = `${FIRESTORE_BASE_URL}/${encodeURIComponent(collectionPath)}/${encodeURIComponent(docId)}`;
      const res = await fetch(url, { method: 'GET', headers });
      if (res.status === 404) {
        return { exists: false, data: {} };
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Firestore GET ${collectionPath}/${docId} failed (${res.status}): ${text.slice(0, 140)}`);
      }
      const json = (await res.json()) as Record<string, unknown>;
      return parseFirestoreDocument(json);
    },

    async commitWrite({ collectionPath, docId, data, precondition, authBearerToken }) {
      const token = await resolveBearer(authBearerToken);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const docName = `projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/${collectionPath}/${docId}`;
      const fields: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(data)) {
        if (v !== undefined) {
          fields[k] = toFirestoreValue(v);
        }
      }

      const writeOp: Record<string, unknown> = {
        update: {
          name: docName,
          fields,
        },
      };
      if (precondition?.updateTime) {
        writeOp.currentDocument = { updateTime: precondition.updateTime };
      } else if (typeof precondition?.exists === 'boolean') {
        writeOp.currentDocument = { exists: precondition.exists };
      }

      const res = await fetch(
        `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents:commit`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ writes: [writeOp] }),
        }
      );

      if (res.status === 409 || res.status === 400 || res.status === 412) {
        const text = await res.text().catch(() => '');
        const isPrecondition =
          res.status === 409 ||
          res.status === 412 ||
          text.includes('FAILED_PRECONDITION') ||
          text.includes('ALREADY_EXISTS');
        if (isPrecondition) {
          return { ok: false, conflict: true, status: res.status, message: text };
        }
      }

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return {
          ok: false,
          conflict: false,
          status: res.status,
          message: redactSensitiveTokens(text).slice(0, 200),
        };
      }

      const commitJson = (await res.json().catch(() => ({}))) as {
        writeResults?: Array<{ updateTime?: string }>;
      };
      return {
        ok: true,
        updateTime: commitJson.writeResults?.[0]?.updateTime,
      };
    },
  };
}

// --- Quota Computation & Atomic Reserve / Refund ---

function clampLimit(raw: unknown, fallback = DEFAULT_DAILY_QUOTA): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  const n = Math.trunc(num);
  if (n < MIN_DAILY_QUOTA || n > MAX_DAILY_QUOTA) return fallback;
  return n;
}

function buildExhaustedMessage(limit: number, lang: string): string {
  if (lang === 'en') {
    return `You have used all ${limit} of your questions for today. Come back tomorrow to keep learning with your Robotix assistant!`;
  }
  if (lang === 'ar') {
    return `لقد استعملت أسئلتك الـ ${limit} لهذا اليوم. عُد غداً لمواصلة التعلّم مع مساعد روبوتيكس!`;
  }
  return `Tu as utilisé tes ${limit} questions du jour. Reviens demain pour continuer à apprendre avec ton assistant Robotix !`;
}

function computeStatusFromDocs(
  quotaData: Record<string, unknown> | null,
  settingsData: Record<string, unknown> | null,
  now: Date
): AssistantQuotaStatus {
  const todayKey = getCasablancaDateKey(now);
  const globalLimit = clampLimit(settingsData?.defaultDailyLimit, DEFAULT_DAILY_QUOTA);
  const customRaw = quotaData?.customLimit;
  const hasCustomLimit =
    customRaw !== null &&
    customRaw !== undefined &&
    Number.isFinite(Number(customRaw)) &&
    Math.trunc(Number(customRaw)) >= MIN_DAILY_QUOTA &&
    Math.trunc(Number(customRaw)) <= MAX_DAILY_QUOTA;
  const limit = hasCustomLimit ? Math.trunc(Number(customRaw)) : globalLimit;

  const storedDateKey = typeof quotaData?.dateKey === 'string' ? quotaData.dateKey : '';
  const rawUsed = storedDateKey === todayKey ? Number(quotaData?.used ?? 0) : 0;
  const used = Number.isFinite(rawUsed) && rawUsed > 0 ? Math.trunc(rawUsed) : 0;
  const remaining = Math.max(0, limit - used);
  const lastUsedAt =
    typeof quotaData?.lastUsedAt === 'string' && quotaData.lastUsedAt.trim()
      ? quotaData.lastUsedAt.trim()
      : null;

  return {
    used,
    remaining,
    limit,
    dateKey: todayKey,
    lastUsedAt,
    isExhausted: remaining <= 0,
    hasCustomLimit,
  };
}

async function resolveAndVerifyTargetQuotaId(params: {
  requestedStudentId: string | null;
  user: VerifiedAssistantUser;
  adapter: FirestoreAdapter;
}): Promise<
  | { ok: true; quotaId: string; studentName: string }
  | { ok: false; status: 400 | 403 | 404; errorCode: string; error: string }
> {
  const { requestedStudentId, user, adapter } = params;

  if (!requestedStudentId) {
    return {
      ok: true,
      quotaId: `uid_${user.uid}`,
      studentName: user.email || 'Visiteur',
    };
  }

  if (!VALID_DOC_ID_RE.test(requestedStudentId)) {
    return {
      ok: false,
      status: 400,
      errorCode: 'INVALID_STUDENT_ID',
      error: 'Identifiant élève invalide.',
    };
  }

  // Anti-usurpation 1 : Un utilisateur Prof/Admin peut consulter/utiliser sans blocage étudiant
  if (!user.isProfOrAdmin) {
    const uidBinding = await adapter.getDoc('ai_quota_uids', user.uid, user.rawToken);
    if (uidBinding.exists) {
      const boundStudentId =
        typeof uidBinding.data.studentId === 'string' ? uidBinding.data.studentId : '';
      if (boundStudentId && boundStudentId !== requestedStudentId) {
        return {
          ok: false,
          status: 403,
          errorCode: 'QUOTA_IDENTITY_MISMATCH',
          error: 'Tu ne peux pas utiliser le quota d’un autre élève.',
        };
      }
    }
  }

  // Vérifier que l'élève existe réellement dans Firestore
  const studentDoc = await adapter.getDoc('students', requestedStudentId, user.rawToken);
  if (!studentDoc.exists) {
    return {
      ok: false,
      status: 404,
      errorCode: 'STUDENT_NOT_FOUND',
      error: 'Profil élève introuvable.',
    };
  }

  // Anti-usurpation 2 : Vérifier si le quota de cet élève est déjà lié à un autre UID Firebase
  if (!user.isProfOrAdmin) {
    const existingQuota = await adapter.getDoc('ai_quotas', requestedStudentId, user.rawToken);
    if (existingQuota.exists) {
      const boundUid =
        typeof existingQuota.data.firebaseUid === 'string'
          ? existingQuota.data.firebaseUid.trim()
          : '';
      if (boundUid && boundUid !== user.uid) {
        return {
          ok: false,
          status: 403,
          errorCode: 'QUOTA_IDENTITY_MISMATCH',
          error: 'Tu ne peux pas utiliser le quota d’un autre élève.',
        };
      }
    }
  }

  const prenom = String(studentDoc.data.prenom ?? '').trim();
  const nom = String(studentDoc.data.nom ?? '').trim();
  const studentName = `${prenom} ${nom}`.trim() || requestedStudentId;

  return {
    ok: true,
    quotaId: requestedStudentId,
    studentName,
  };
}

async function ensureUidBindingDoc(params: {
  uid: string;
  studentId: string;
  nowIso: string;
  adapter: FirestoreAdapter;
  rawToken: string;
}): Promise<void> {
  const { uid, studentId, nowIso, adapter, rawToken } = params;
  const existing = await adapter.getDoc('ai_quota_uids', uid, rawToken);
  if (existing.exists) return;
  await adapter.commitWrite({
    collectionPath: 'ai_quota_uids',
    docId: uid,
    data: {
      uid,
      studentId,
      updatedAt: nowIso,
    },
    precondition: { exists: false },
    authBearerToken: rawToken,
  });
}

async function reserveQuotaInFirestore(params: {
  quotaId: string;
  studentName: string;
  user: VerifiedAssistantUser;
  adapter: FirestoreAdapter;
  now: Date;
  lang: string;
}): Promise<
  | {
      ok: true;
      status: AssistantQuotaStatus;
      previousUsed: number;
      previousDateKey: string;
      previousLastUsedAt: string | null;
      existingData: Record<string, unknown>;
    }
  | {
      ok: false;
      httpStatus: 429 | 503;
      errorCode: string;
      error: string;
      status?: AssistantQuotaStatus;
    }
> {
  const { quotaId, studentName, user, adapter, now, lang } = params;
  const nowIso = now.toISOString();
  const settingsDoc = await adapter.getDoc('ai_settings', 'assistant_quota', user.rawToken);

  for (let attempt = 0; attempt < 3; attempt++) {
    const quotaDoc = await adapter.getDoc('ai_quotas', quotaId, user.rawToken);
    const currentStatus = computeStatusFromDocs(
      quotaDoc.exists ? quotaDoc.data : null,
      settingsDoc.exists ? settingsDoc.data : null,
      now
    );

    if (currentStatus.remaining <= 0) {
      return {
        ok: false,
        httpStatus: 429,
        errorCode: 'DAILY_QUOTA_EXCEEDED',
        error: buildExhaustedMessage(currentStatus.limit, lang),
        status: currentStatus,
      };
    }

    const nextUsed = currentStatus.used + 1;
    const nextRemaining = Math.max(0, currentStatus.limit - nextUsed);
    const nextPayload: Record<string, unknown> = {
      studentId: quotaId,
      firebaseUid: user.uid,
      studentName,
      dateKey: currentStatus.dateKey,
      used: nextUsed,
      lastUsedAt: nowIso,
      updatedAt: nowIso,
    };
    if (
      quotaDoc.exists &&
      quotaDoc.data.customLimit !== undefined &&
      quotaDoc.data.customLimit !== null
    ) {
      nextPayload.customLimit = clampLimit(quotaDoc.data.customLimit, currentStatus.limit);
    }

    const writeRes = await adapter.commitWrite({
      collectionPath: 'ai_quotas',
      docId: quotaId,
      data: nextPayload,
      precondition: quotaDoc.exists
        ? { updateTime: quotaDoc.updateTime }
        : { exists: false },
      authBearerToken: user.rawToken,
    });

    if (writeRes.ok) {
      if (quotaId !== `uid_${user.uid}` && !user.isProfOrAdmin) {
        await ensureUidBindingDoc({
          uid: user.uid,
          studentId: quotaId,
          nowIso,
          adapter,
          rawToken: user.rawToken,
        }).catch(() => {});
      }

      return {
        ok: true,
        previousUsed: currentStatus.used,
        previousDateKey: currentStatus.dateKey,
        previousLastUsedAt: currentStatus.lastUsedAt,
        existingData: nextPayload,
        status: {
          used: nextUsed,
          remaining: nextRemaining,
          limit: currentStatus.limit,
          dateKey: currentStatus.dateKey,
          lastUsedAt: nowIso,
          isExhausted: nextRemaining <= 0,
          hasCustomLimit: currentStatus.hasCustomLimit,
        },
      };
    }

    if (writeRes.conflict) {
      continue;
    }

    return {
      ok: false,
      httpStatus: 503,
      errorCode: 'QUOTA_BACKEND_ERROR',
      error: "Impossible de vérifier ton quota pour le moment. Réessaie dans un instant.",
    };
  }

  return {
    ok: false,
    httpStatus: 503,
    errorCode: 'QUOTA_CONCURRENCY_ERROR',
    error: 'Plusieurs questions ont été envoyées en même temps. Réessaie dans un instant.',
  };
}

async function refundQuotaInFirestore(params: {
  quotaId: string;
  studentName: string;
  user: VerifiedAssistantUser;
  adapter: FirestoreAdapter;
  reservedDateKey: string;
  reservedLimit: number;
  hasCustomLimit?: boolean;
  previousLastUsedAt: string | null;
  now: Date;
}): Promise<AssistantQuotaStatus | null> {
  const {
    quotaId,
    studentName,
    user,
    adapter,
    reservedDateKey,
    reservedLimit,
    hasCustomLimit,
    previousLastUsedAt,
    now,
  } = params;

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const latestDoc = await adapter.getDoc('ai_quotas', quotaId, user.rawToken);
      if (!latestDoc.exists) return null;
      const latestDateKey =
        typeof latestDoc.data.dateKey === 'string' ? latestDoc.data.dateKey : '';
      if (latestDateKey !== reservedDateKey) {
        return null;
      }

      const currentUsed = Math.max(0, Math.trunc(Number(latestDoc.data.used ?? 0)));
      const refundedUsed = Math.max(0, currentUsed - 1);
      const nextPayload: Record<string, unknown> = {
        ...latestDoc.data,
        studentId: quotaId,
        firebaseUid:
          typeof latestDoc.data.firebaseUid === 'string'
            ? latestDoc.data.firebaseUid
            : user.uid,
        studentName:
          typeof latestDoc.data.studentName === 'string'
            ? latestDoc.data.studentName
            : studentName,
        dateKey: reservedDateKey,
        used: refundedUsed,
        lastUsedAt: previousLastUsedAt ?? '',
        updatedAt: now.toISOString(),
      };

      const writeRes = await adapter.commitWrite({
        collectionPath: 'ai_quotas',
        docId: quotaId,
        data: nextPayload,
        precondition: latestDoc.updateTime
          ? { updateTime: latestDoc.updateTime }
          : { exists: true },
        authBearerToken: user.rawToken,
      });

      if (writeRes.ok) {
        const remaining = Math.max(0, reservedLimit - refundedUsed);
        return {
          used: refundedUsed,
          remaining,
          limit: reservedLimit,
          dateKey: reservedDateKey,
          lastUsedAt: previousLastUsedAt,
          isExhausted: remaining <= 0,
          hasCustomLimit,
        };
      }

      if (!writeRes.conflict) break;
    }
  } catch (err) {
    console.error(
      '[ROBOTIX API][/api/assistant/chat][REFUND_ERROR]',
      err instanceof Error ? redactSensitiveTokens(err.message) : String(err)
    );
  }
  return null;
}

// --- Request Body & Input Sanitizers ---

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

function sanitizeMessages(raw: unknown): Array<{ role: 'user' | 'assistant'; content: string }> {
  if (!Array.isArray(raw)) return [];
  const cleaned: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const roleRaw = (item as { role?: unknown }).role;
    const contentRaw = (item as { content?: unknown }).content;
    if (roleRaw !== 'user' && roleRaw !== 'assistant') continue;
    if (typeof contentRaw !== 'string') continue;
    const trimmed = contentRaw.trim();
    if (!trimmed) continue;
    cleaned.push({ role: roleRaw, content: trimmed.slice(0, 4000) });
  }
  return cleaned.slice(-16);
}

function getQueryStudentId(req: VercelNodeRequest): string | null {
  if (req.query && typeof req.query === 'object') {
    const qVal = (req.query as Record<string, unknown>).studentId;
    if (typeof qVal === 'string' && qVal.trim()) return qVal.trim();
  }
  const urlStr = String(req.url ?? '');
  const qIndex = urlStr.indexOf('?');
  if (qIndex !== -1) {
    const sp = new URLSearchParams(urlStr.slice(qIndex));
    const val = sp.get('studentId');
    if (val && val.trim()) return val.trim();
  }
  return null;
}

export async function handleAssistantChat(
  req: VercelNodeRequest,
  res: ServerResponse,
  checkLimit = defaultAssistantLimiter,
  options: AssistantHandlerOptions = {}
): Promise<void> {
  try {
    applyApiSecurityHeaders(res);
    const nowFn = options.nowDate ?? (() => new Date());
    const now = nowFn();
    const adapter = options.firestoreAdapterOverride ?? createRestFirestoreAdapter();

    const method = String(req.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      sendJson(res, 405, {
        ok: false,
        errorCode: 'METHOD_NOT_ALLOWED',
        error: `Méthode HTTP ${method} non autorisée.`,
      });
      return;
    }

    const authResult = await verifyAssistantFirebaseToken(
      typeof req.headers?.authorization === 'string'
        ? req.headers.authorization
        : undefined,
      options.verifyTokenOptions
    );
    if (!authResult.ok) {
      sendJson(res, authResult.status, {
        ok: false,
        errorCode: 'AUTH_ERROR',
        error: authResult.error,
      });
      return;
    }
    const verifiedUser = authResult.user;

    // --- GET : lecture fiable du quota journalier courant depuis Firestore ---
    if (method === 'GET') {
      const requestedStudentId = getQueryStudentId(req);
      const identity = await resolveAndVerifyTargetQuotaId({
        requestedStudentId,
        user: verifiedUser,
        adapter,
      });
      if (!identity.ok) {
        sendJson(res, identity.status, {
          ok: false,
          errorCode: identity.errorCode,
          error: identity.error,
        });
        return;
      }

      const [settingsDoc, quotaDoc] = await Promise.all([
        adapter.getDoc('ai_settings', 'assistant_quota', verifiedUser.rawToken),
        adapter.getDoc('ai_quotas', identity.quotaId, verifiedUser.rawToken),
      ]);

      const status = computeStatusFromDocs(
        quotaDoc.exists ? quotaDoc.data : null,
        settingsDoc.exists ? settingsDoc.data : null,
        now
      );

      sendJson(res, 200, {
        ok: true,
        quota: status,
      });
      return;
    }

    // --- POST : Rate limit burst IP -> validation -> quota check + réserve -> Gemini -> refund si échec ---
    const limit = checkLimit(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      sendJson(res, 429, {
        ok: false,
        errorCode: 'GEMINI_QUOTA_EXCEEDED',
        error: limit.message,
      });
      return;
    }

    const apiKey = isConfiguredGeminiKey(process.env.GEMINI_API_KEY);
    if (!apiKey) {
      console.error('[ROBOTIX API][/api/assistant/chat][GEMINI_CONFIG_ERROR] Clé serveur manquante.');
      sendJson(res, 503, {
        ok: false,
        errorCode: 'GEMINI_CONFIG_ERROR',
        error: "Le service de l'assistant IA est temporairement indisponible.",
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

    const bodyRecord =
      parsedBody.body && typeof parsedBody.body === 'object' && !Array.isArray(parsedBody.body)
        ? (parsedBody.body as Record<string, unknown>)
        : {};

    const messages = sanitizeMessages(bodyRecord.messages);
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      sendJson(res, 400, {
        ok: false,
        errorCode: 'GEMINI_BAD_REQUEST',
        error: 'Envoie une question valide pour démarrer la discussion.',
      });
      return;
    }

    const langRaw = typeof bodyRecord.lang === 'string' ? bodyRecord.lang : 'fr';
    const lang = langRaw === 'ar' || langRaw === 'en' ? langRaw : 'fr';

    const requestedStudentId =
      typeof bodyRecord.studentId === 'string' && bodyRecord.studentId.trim()
        ? bodyRecord.studentId.trim()
        : null;

    const identity = await resolveAndVerifyTargetQuotaId({
      requestedStudentId,
      user: verifiedUser,
      adapter,
    });
    if (!identity.ok) {
      sendJson(res, identity.status, {
        ok: false,
        errorCode: identity.errorCode,
        error: identity.error,
      });
      return;
    }

    // Réservation atomique dans Firestore AVANT d'appeler Gemini
    const reservation = await reserveQuotaInFirestore({
      quotaId: identity.quotaId,
      studentName: identity.studentName,
      user: verifiedUser,
      adapter,
      now,
      lang,
    });

    if (!reservation.ok) {
      sendJson(res, reservation.httpStatus, {
        ok: false,
        errorCode: reservation.errorCode,
        error: reservation.error,
        quota: reservation.status,
      });
      return;
    }

    const studentLevel =
      sanitizePromptInput(bodyRecord.studentLevel || 'Primaire (CP à 6ème)', 60) ||
      'Primaire (CP à 6ème)';

    const lessonsSummary = Array.isArray(bodyRecord.lessons)
      ? bodyRecord.lessons
          .slice(0, 24)
          .map((item, idx) => {
            const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            const titre = sanitizePromptInput(rec.titre, 160);
            const classe = sanitizePromptInput(rec.classe, 30);
            const resume = sanitizePromptInput(rec.resume, 180).replace(/\s+/g, ' ');
            if (!titre) return '';
            return resume
              ? `${idx + 1}. [${classe || 'Primaire'}] ${titre} — Résumé : ${resume}`
              : `${idx + 1}. [${classe || 'Primaire'}] ${titre}`;
          })
          .filter(Boolean)
          .join('\n')
      : '';

    const languageDirective =
      lang === 'ar'
        ? "L'élève utilise actuellement l'interface en arabe (réponds dans sa langue avec des phrases simples et claires)."
        : lang === 'en'
          ? 'The student is viewing the interface in English; reply in clear primary-level English if they write in English, or in simple French if they write in French.'
          : 'Réponds toujours en français simple, chaleureux et bienveillant.';

    const systemInstruction = [
      `Tu es l'Assistant IA éducatif de la plateforme « Informatique Primaire » (ROBOTIX).`,
      `Public cible : élèves du niveau primaire (${studentLevel}, du CP à la 6ème).`,
      languageDirective,
      `Règles pédagogiques : explique avec des mots simples, donne des exemples concrets, encourage l'élève à réfléchir et reste strictement dans un cadre scolaire éducatif.`,
      `Leçons disponibles :\n${lessonsSummary || 'Aucune leçon spécifique fournie.'}`,
    ].join('\n\n');

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: sanitizePromptInput(m.content, 4000) }],
    }));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const doRefund = async () =>
      refundQuotaInFirestore({
        quotaId: identity.quotaId,
        studentName: identity.studentName,
        user: verifiedUser,
        adapter,
        reservedDateKey: reservation.status.dateKey,
        reservedLimit: reservation.status.limit,
        hasCustomLimit: reservation.status.hasCustomLimit,
        previousLastUsedAt: reservation.previousLastUsedAt,
        now: nowFn(),
      });

    try {
      const payload = JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
      });

      let upstream: Response;
      try {
        upstream = await fetch(PRIMARY_MODEL_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: payload,
          signal: controller.signal,
        });

        if (upstream.status === 503 || upstream.status === 404) {
          const fallback = await fetch(FALLBACK_MODEL_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: payload,
            signal: controller.signal,
          });
          if (fallback.ok) upstream = fallback;
        }
      } catch (upstreamErr) {
        const refundedQuota = await doRefund();
        console.error(
          '[ROBOTIX API][/api/assistant/chat][UPSTREAM_NETWORK_ERROR]',
          upstreamErr instanceof Error ? redactSensitiveTokens(upstreamErr.message) : String(upstreamErr)
        );
        sendJson(res, 502, {
          ok: false,
          errorCode: 'GEMINI_UPSTREAM_ERROR',
          error: "Impossible d'obtenir une réponse de l'assistant IA pour le moment. Aucun crédit n'a été décompté.",
          quota: refundedQuota ?? undefined,
        });
        return;
      }

      const rawText = await upstream.text();
      if (!upstream.ok) {
        const refundedQuota = await doRefund();
        console.error(
          `[ROBOTIX API][/api/assistant/chat][UPSTREAM_${upstream.status}] ${redactSensitiveTokens(rawText).slice(0, 260)}`
        );
        sendJson(res, upstream.status === 429 ? 429 : 502, {
          ok: false,
          errorCode: upstream.status === 429 ? 'GEMINI_QUOTA_EXCEEDED' : 'GEMINI_UPSTREAM_ERROR',
          error:
            upstream.status === 429
              ? "Trop de demandes à l'assistant IA pour le moment. Patiente un instant."
              : "Impossible d'obtenir une réponse de l'assistant IA pour le moment.",
          quota: refundedQuota ?? undefined,
        });
        return;
      }

      let data: {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      try {
        data = JSON.parse(rawText) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
      } catch {
        const refundedQuota = await doRefund();
        sendJson(res, 502, {
          ok: false,
          errorCode: 'GEMINI_UPSTREAM_ERROR',
          error: "L'assistant a renvoyé une réponse illisible. Aucun crédit n'a été consommé.",
          quota: refundedQuota ?? undefined,
        });
        return;
      }

      const reply = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => (typeof p.text === 'string' ? p.text : ''))
        .join('')
        .trim();

      if (!reply) {
        const refundedQuota = await doRefund();
        sendJson(res, 502, {
          ok: false,
          errorCode: 'GEMINI_UPSTREAM_ERROR',
          error: "L'assistant n'a renvoyé aucune réponse. Réessaie ta question.",
          quota: refundedQuota ?? undefined,
        });
        return;
      }

      sendJson(res, 200, {
        ok: true,
        reply,
        quota: reservation.status,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err) {
    console.error(
      '[ROBOTIX API][/api/assistant/chat][SERVER_INTERNAL_ERROR]',
      err instanceof Error ? redactSensitiveTokens(err.message) : String(err)
    );
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error: "Impossible d'obtenir une réponse de l'assistant IA pour le moment.",
    });
  }
}

export default async function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handleAssistantChat(req, res);
}
