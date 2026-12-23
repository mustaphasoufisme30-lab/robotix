// Auto-generated self-contained Vercel serverless handler from src/utils/studentApiHandlers.ts
// Do not edit directly — run: node scripts/bundle-student-api.mjs
// @ts-nocheck


// src/utils/serverSecurity.ts
import crypto from "node:crypto";

// src/utils/robotixLogic.ts
var MAX_SB3_FILE_BYTES = 680 * 1024;

// src/utils/serverSecurity.ts
function buildContentSecurityPolicy() {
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
    "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com"
  ].join("; ");
}
function applySecurityHeaders(req, res) {
  if (typeof res.removeHeader === "function") {
    res.removeHeader("X-Powered-By");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()"
  );
  res.setHeader(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains; preload"
  );
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("Content-Security-Policy", buildContentSecurityPolicy());
  const reqPath = typeof req.path === "string" && req.path ? req.path : String(req.url ?? "").split("?")[0];
  if (reqPath.startsWith("/api/")) {
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
  }
}
function extractClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}
function createSlidingWindowRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  return function checkRateLimit(req) {
    const now = Date.now();
    const windowStart = now - options.windowMs;
    const ip = extractClientIp(req);
    const key = `${options.keyPrefix}:${ip}`;
    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);
    if (timestamps.length >= options.maxRequests) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1e3));
      return {
        allowed: false,
        retryAfterSec,
        message: options.message || "Trop de requ\xEAtes d\xE9tect\xE9es. Patiente quelques instants avant de r\xE9essayer."
      };
    }
    timestamps.push(now);
    buckets.set(key, timestamps);
    if (buckets.size > 5e3) {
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

// src/utils/firestoreServerClient.ts
import crypto2 from "node:crypto";
import fs from "node:fs";
var DEFAULT_FIREBASE_PROJECT_ID = "robotix-68abe";
var DEFAULT_FIRESTORE_DATABASE_ID = "(default)";
var GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
var DATASTORE_SCOPE = "https://www.googleapis.com/auth/datastore";
var DEFAULT_REQUEST_TIMEOUT_MS = 1e4;
var MAX_LIST_PAGES = 10;
var LIST_PAGE_SIZE = 300;
var FirestoreRequestError = class extends Error {
  constructor(message, status = 500, code = "FIRESTORE_ERROR") {
    super(message);
    this.name = "FirestoreRequestError";
    this.status = status;
    this.code = code;
  }
};
var cachedServiceToken = null;
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function encodeFirestoreValue(value) {
  if (value === null || value === void 0) {
    return { nullValue: null };
  }
  if (typeof value === "boolean") {
    return { booleanValue: value };
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return { nullValue: null };
    }
    if (Number.isInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (typeof value === "string") {
    return { stringValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => encodeFirestoreValue(item))
      }
    };
  }
  if (isPlainObject(value)) {
    return {
      mapValue: {
        fields: toFirestoreFields(value)
      }
    };
  }
  return { stringValue: String(value) };
}
function toFirestoreFields(obj) {
  const fields = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === void 0) continue;
    fields[key] = encodeFirestoreValue(value);
  }
  return fields;
}
function decodeFirestoreValue(value) {
  if (!value || typeof value !== "object") return null;
  if ("nullValue" in value) return null;
  if ("booleanValue" in value) return Boolean(value.booleanValue);
  if ("integerValue" in value) {
    const parsed = Number(value.integerValue);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if ("doubleValue" in value) {
    const parsed = Number(value.doubleValue);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if ("stringValue" in value) return String(value.stringValue ?? "");
  if ("timestampValue" in value) return String(value.timestampValue ?? "");
  if ("arrayValue" in value) {
    const items = Array.isArray(value.arrayValue?.values) ? value.arrayValue.values : [];
    return items.map((item) => decodeFirestoreValue(item));
  }
  if ("mapValue" in value) {
    return fromFirestoreFields(value.mapValue?.fields);
  }
  return null;
}
function fromFirestoreFields(fields) {
  const out = {};
  if (!fields || typeof fields !== "object") return out;
  for (const [key, value] of Object.entries(fields)) {
    out[key] = decodeFirestoreValue(value);
  }
  return out;
}
function parseServiceAccountJson(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!trimmed.startsWith("{")) {
    try {
      const decoded = Buffer.from(trimmed, "base64").toString("utf8").trim();
      if (decoded.startsWith("{")) {
        candidate = decoded;
      }
    } catch {
      return null;
    }
  }
  try {
    const parsed = JSON.parse(candidate);
    if (typeof parsed.client_email === "string" && parsed.client_email.includes("@") && typeof parsed.private_key === "string" && parsed.private_key.includes("PRIVATE KEY")) {
      return {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, "\n"),
        project_id: typeof parsed.project_id === "string" ? parsed.project_id : void 0,
        token_uri: typeof parsed.token_uri === "string" ? parsed.token_uri : void 0
      };
    }
    return null;
  } catch {
    return null;
  }
}
function loadServiceAccountCredentials() {
  const envJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "").trim();
  if (envJson) {
    return parseServiceAccountJson(envJson);
  }
  const credPath = String(process.env.GOOGLE_APPLICATION_CREDENTIALS ?? "").trim();
  if (credPath) {
    try {
      if (fs.existsSync(credPath)) {
        const content = fs.readFileSync(credPath, "utf8");
        return parseServiceAccountJson(content);
      }
    } catch {
      return null;
    }
  }
  return null;
}
function createServiceAccountJwt(creds, nowSec) {
  const b64url = (obj) => Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  const tokenUri = creds.token_uri || GOOGLE_OAUTH_TOKEN_URL;
  const header = b64url({ alg: "RS256", typ: "JWT" });
  const claim = b64url({
    iss: creds.client_email,
    scope: DATASTORE_SCOPE,
    aud: tokenUri,
    iat: nowSec,
    exp: nowSec + 3600
  });
  const unsigned = `${header}.${claim}`;
  const signer = crypto2.createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(creds.private_key).toString("base64url");
  return `${unsigned}.${signature}`;
}
async function getServiceAccountAccessToken() {
  const creds = loadServiceAccountCredentials();
  if (!creds) {
    throw new FirestoreRequestError(
      "La variable serveur FIREBASE_SERVICE_ACCOUNT_JSON doit \xEAtre configur\xE9e pour acc\xE9der \xE0 Firestore c\xF4t\xE9 serveur.",
      503,
      "CONFIGURATION_REQUIRED"
    );
  }
  const cacheKey = creds.client_email;
  const nowMs = Date.now();
  if (cachedServiceToken && cachedServiceToken.cacheKey === cacheKey && cachedServiceToken.expiresAtMs - 6e4 > nowMs) {
    return cachedServiceToken.accessToken;
  }
  const tokenUri = creds.token_uri || GOOGLE_OAUTH_TOKEN_URL;
  const assertion = createServiceAccountJwt(creds, Math.floor(nowMs / 1e3));
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion
  });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(tokenUri, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: controller.signal
    });
    if (!response.ok) {
      throw new FirestoreRequestError(
        `\xC9chec d\u2019authentification serveur aupr\xE8s de Firebase (${response.status}).`,
        503,
        "SERVICE_ACCOUNT_AUTH_FAILED"
      );
    }
    const json = await response.json();
    const accessToken = String(json.access_token ?? "").trim();
    if (!accessToken) {
      throw new FirestoreRequestError(
        "Jeton d\u2019acc\xE8s Firebase serveur manquant dans la r\xE9ponse OAuth.",
        503,
        "SERVICE_ACCOUNT_AUTH_FAILED"
      );
    }
    const expiresInSec = Number(json.expires_in) > 60 ? Number(json.expires_in) : 3600;
    cachedServiceToken = {
      cacheKey,
      accessToken,
      expiresAtMs: nowMs + expiresInSec * 1e3
    };
    return accessToken;
  } catch (err) {
    if (err instanceof FirestoreRequestError) throw err;
    throw new FirestoreRequestError(
      "Impossible de contacter le service d\u2019authentification Firebase.",
      503,
      "SERVICE_ACCOUNT_AUTH_FAILED"
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
function resolveFirebaseProjectId(override) {
  if (override && override.trim()) return override.trim();
  const envId = String(process.env.FIREBASE_PROJECT_ID ?? "").trim();
  if (envId) return envId;
  const creds = loadServiceAccountCredentials();
  if (creds?.project_id) return creds.project_id;
  return DEFAULT_FIREBASE_PROJECT_ID;
}
function assertSafePathSegment(segment, label) {
  const clean = String(segment ?? "").trim();
  if (!clean || !/^[A-Za-z0-9_-]+$/.test(clean) || clean.length > 128) {
    throw new FirestoreRequestError(`${label} Firestore invalide.`, 400, "INVALID_PATH");
  }
  return clean;
}
function extractDocIdFromName(name) {
  const raw = String(name ?? "");
  const idx = raw.lastIndexOf("/");
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}
function mapFirestoreHttpError(status, rawBody, context) {
  const lower = rawBody.toLowerCase();
  if (status === 401 || status === 403 || lower.includes("permission_denied")) {
    return new FirestoreRequestError(
      `Acc\xE8s Firestore refus\xE9 (${context}). V\xE9rifie que les r\xE8gles firestore.rules sont d\xE9ploy\xE9es sur robotix-68abe.`,
      status === 401 ? 401 : 403,
      "FIRESTORE_PERMISSION_DENIED"
    );
  }
  if (status === 429) {
    return new FirestoreRequestError(
      "Quota Firestore temporairement satur\xE9. R\xE9essaie dans quelques instants.",
      429,
      "FIRESTORE_QUOTA_EXCEEDED"
    );
  }
  return new FirestoreRequestError(
    `Erreur Firestore (${status}) lors de ${context}.`,
    502,
    "FIRESTORE_UPSTREAM_ERROR"
  );
}
function createFirestoreRestAdapter(options = {}) {
  const databaseId = options.databaseId || DEFAULT_FIRESTORE_DATABASE_ID;
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const baseUrl = () => {
    const projectId = resolveFirebaseProjectId(options.projectId);
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
  };
  const resolveBearerHeader = async (auth) => {
    if (auth.kind === "bearer") {
      const tok = String(auth.token ?? "").trim();
      if (!tok) {
        throw new FirestoreRequestError("Jeton Bearer Firebase manquant.", 401, "UNAUTHORIZED");
      }
      return `Bearer ${tok}`;
    }
    const token = await getServiceAccountAccessToken();
    return `Bearer ${token}`;
  };
  const fetchWithTimeout = async (url, init) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch {
      throw new FirestoreRequestError(
        "Impossible de joindre Firebase Firestore pour le moment.",
        503,
        "FIRESTORE_NETWORK_ERROR"
      );
    } finally {
      clearTimeout(timeoutId);
    }
  };
  return {
    async getDoc(collection, docId, auth) {
      const col = assertSafePathSegment(collection, "Collection");
      const id = assertSafePathSegment(docId, "Identifiant");
      const authorization = await resolveBearerHeader(auth);
      const url = `${baseUrl()}/${encodeURIComponent(col)}/${encodeURIComponent(id)}`;
      const res = await fetchWithTimeout(url, {
        method: "GET",
        headers: { Authorization: authorization }
      });
      if (res.status === 404) return null;
      const text = await res.text();
      if (!res.ok) {
        throw mapFirestoreHttpError(res.status, text, `la lecture de ${col}/${id}`);
      }
      const doc = JSON.parse(text);
      return fromFirestoreFields(doc.fields);
    },
    async listDocs(collection, auth) {
      const col = assertSafePathSegment(collection, "Collection");
      const authorization = await resolveBearerHeader(auth);
      const entries = [];
      let pageToken = "";
      for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
        const params = new URLSearchParams({ pageSize: String(LIST_PAGE_SIZE) });
        if (pageToken) params.set("pageToken", pageToken);
        const url = `${baseUrl()}/${encodeURIComponent(col)}?${params.toString()}`;
        const res = await fetchWithTimeout(url, {
          method: "GET",
          headers: { Authorization: authorization }
        });
        const text = await res.text();
        if (!res.ok) {
          throw mapFirestoreHttpError(res.status, text, `la liste de ${col}`);
        }
        const json = JSON.parse(text);
        const docs = Array.isArray(json.documents) ? json.documents : [];
        for (const doc of docs) {
          const id = extractDocIdFromName(doc.name);
          if (!id) continue;
          entries.push({ id, data: fromFirestoreFields(doc.fields) });
        }
        pageToken = typeof json.nextPageToken === "string" ? json.nextPageToken : "";
        if (!pageToken) break;
      }
      return entries;
    },
    async setDoc(collection, docId, data, auth) {
      const col = assertSafePathSegment(collection, "Collection");
      const id = assertSafePathSegment(docId, "Identifiant");
      const authorization = await resolveBearerHeader(auth);
      const url = `${baseUrl()}/${encodeURIComponent(col)}/${encodeURIComponent(id)}`;
      const res = await fetchWithTimeout(url, {
        method: "PATCH",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ fields: toFirestoreFields(data) })
      });
      if (!res.ok) {
        const text = await res.text();
        throw mapFirestoreHttpError(res.status, text, `l\u2019enregistrement dans ${col}/${id}`);
      }
    },
    async deleteDoc(collection, docId, auth) {
      const col = assertSafePathSegment(collection, "Collection");
      const id = assertSafePathSegment(docId, "Identifiant");
      const authorization = await resolveBearerHeader(auth);
      const url = `${baseUrl()}/${encodeURIComponent(col)}/${encodeURIComponent(id)}`;
      const res = await fetchWithTimeout(url, {
        method: "DELETE",
        headers: { Authorization: authorization }
      });
      if (!res.ok && res.status !== 404) {
        const text = await res.text();
        throw mapFirestoreHttpError(res.status, text, `la suppression de ${col}/${id}`);
      }
    }
  };
}
var defaultFirestoreAdapter = createFirestoreRestAdapter();

// src/utils/studentAuthAndGradesStore.ts
import crypto3 from "node:crypto";
import bcrypt from "bcryptjs";
var STUDENT_AUTH_COLLECTION = "student_auth";
var NOTES_INFORMATIQUE_COLLECTION = "notes_informatique";
var LOCKOUT_DURATION_MS = 15 * 60 * 1e3;
var STUDENT_SESSION_TTL_SEC = 8 * 60 * 60;
var INITIAL_SETUP_TTL_SEC = 10 * 60;
var MAX_HISTORY_ENTRIES = 100;
var VALID_CLASSES = /* @__PURE__ */ new Set(["CP", "CE1", "CE2", "CM1", "CM2", "6\xE8me"]);
var VALID_GROUPES = /* @__PURE__ */ new Set(["Groupe A", "Groupe B"]);
function getAdapter(options) {
  return options.firestoreAdapter ?? defaultFirestoreAdapter;
}
function getFallbackSessionSecret() {
  const g = globalThis;
  if (!g.__robotixSessionSecret) {
    g.__robotixSessionSecret = crypto3.randomBytes(32).toString("hex");
  }
  return g.__robotixSessionSecret;
}
function resolveSessionSecret(override) {
  if (override && override.length >= 16) return override;
  const envSecret = String(process.env.SESSION_SECRET ?? "").trim();
  if (envSecret.length >= 16) return envSecret;
  return getFallbackSessionSecret();
}
function stripDiacritics(input) {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function normalizeStudentUsername(nom, prenom) {
  const cleanPart = (raw) => stripDiacritics(String(raw ?? "")).trim().toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "");
  const n = cleanPart(nom);
  const p = cleanPart(prenom);
  if (n && p) return `${n}.${p}`.slice(0, 120);
  return (n || p || "eleve").slice(0, 120);
}
function normalizeUsernameInput(raw) {
  return stripDiacritics(String(raw ?? "")).trim().toLowerCase().replace(/[\s_]+/g, ".").replace(/[^a-z0-9.]+/g, "").replace(/\.{2,}/g, ".").replace(/^\.+|\.+$/g, "").slice(0, 120);
}
function computeSemesterAverage(controle1, controle2) {
  if (typeof controle1 !== "number" || typeof controle2 !== "number") {
    return null;
  }
  if (!Number.isFinite(controle1) || !Number.isFinite(controle2)) {
    return null;
  }
  return Math.round((controle1 + controle2) / 2 * 100) / 100;
}
function informatiqueNoteDocId(eleveId, semestre) {
  return `${eleveId}_S${semestre}`;
}
function verifySignedStudentToken(token, expectedType, options = {}) {
  const trimmed = String(token ?? "").trim();
  const dotIdx = trimmed.indexOf(".");
  if (!trimmed || dotIdx === -1 || trimmed.indexOf(".", dotIdx + 1) !== -1) {
    return { ok: false, error: "Jeton \xE9l\xE8ve invalide." };
  }
  const body = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  const secret = resolveSessionSecret(options.secret);
  const expectedSig = crypto3.createHmac("sha256", secret).update(body).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length === 0 || sigBuf.length !== expectedBuf.length) {
    return { ok: false, error: "Signature du jeton \xE9l\xE8ve invalide." };
  }
  if (!crypto3.timingSafeEqual(sigBuf, expectedBuf)) {
    return { ok: false, error: "Signature du jeton \xE9l\xE8ve invalide." };
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { ok: false, error: "Jeton \xE9l\xE8ve malform\xE9." };
  }
  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1e3);
  if (payload.typ !== expectedType || !payload.sub || !payload.username || payload.exp <= nowSec) {
    return { ok: false, error: "Session \xE9l\xE8ve expir\xE9e. Reconnecte-toi." };
  }
  return { ok: true, payload };
}
function extractBearerToken(authorizationHeader) {
  const header = String(authorizationHeader ?? "").trim();
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}
function sanitizeClasse(raw) {
  const val = String(raw ?? "CP");
  return VALID_CLASSES.has(val) ? val : "CP";
}
function sanitizeGroupe(raw) {
  const val = String(raw ?? "Groupe A");
  return VALID_GROUPES.has(val) ? val : "Groupe A";
}
function sanitizeAvatar(raw) {
  return raw === "fille" ? "fille" : "garcon";
}
function toNullableNumber(val) {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  return null;
}
function toNullableString(val, maxLen) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}
function sanitizeHistoryEntry(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const item = raw;
  const field = item.field === "controle2" ? "controle2" : item.field === "controle1" ? "controle1" : null;
  if (!field) return null;
  return {
    id: String(item.id ?? crypto3.randomUUID()).slice(0, 80),
    field,
    oldValue: toNullableNumber(item.oldValue),
    newValue: toNullableNumber(item.newValue),
    modifiedBy: String(item.modifiedBy ?? "").slice(0, 180),
    modifiedAt: String(item.modifiedAt ?? "").slice(0, 40)
  };
}
function studentAuthFromFirestoreDoc(docId, data) {
  const nom = String(data.nom ?? "").trim().slice(0, 80);
  const prenom = String(data.prenom ?? "").trim().slice(0, 80);
  const rawUsername = String(data.username ?? "").trim();
  const username = rawUsername ? normalizeUsernameInput(rawUsername) : normalizeStudentUsername(nom, prenom);
  const rawAttempts = typeof data.failed_attempts === "number" ? Math.trunc(data.failed_attempts) : 0;
  const failedAttempts = Math.min(10, Math.max(0, rawAttempts));
  const lockedUntil = typeof data.locked_until === "number" && Number.isFinite(data.locked_until) ? Math.trunc(data.locked_until) : null;
  const hash = toNullableString(data.code_secret_hash, 200);
  return {
    id: String(data.eleveId ?? docId).trim() || docId,
    username,
    nom,
    prenom,
    classe: sanitizeClasse(data.classe),
    groupe: sanitizeGroupe(data.groupe),
    avatar: sanitizeAvatar(data.avatar),
    code_secret_hash: hash,
    must_change_code_secret: Boolean(data.must_change_code_secret ?? !hash),
    temp_code: Boolean(data.temp_code),
    failed_attempts: failedAttempts,
    locked_until: lockedUntil,
    last_reset_by: toNullableString(data.last_reset_by, 180),
    last_reset_at: toNullableString(data.last_reset_at, 40),
    updated_at: String(data.updatedAt ?? data.updated_at ?? (/* @__PURE__ */ new Date()).toISOString()).slice(0, 40)
  };
}
function noteFromFirestoreDoc(eleveId, semestre, data) {
  if (!data) {
    return {
      eleve_id: eleveId,
      semestre,
      controle1: null,
      controle2: null,
      updatedAt: null,
      updatedBy: null,
      historique: []
    };
  }
  const rawHistory = Array.isArray(data.historique) ? data.historique : [];
  const historique = rawHistory.map((entry) => sanitizeHistoryEntry(entry)).filter((entry) => entry !== null).slice(0, MAX_HISTORY_ENTRIES);
  return {
    eleve_id: eleveId,
    semestre,
    controle1: toNullableNumber(data.controle1),
    controle2: toNullableNumber(data.controle2),
    updatedAt: toNullableString(data.updatedAt, 40),
    updatedBy: toNullableString(data.updatedBy, 180),
    historique
  };
}
function toInformatiqueSemesterNote(stored) {
  const controle1 = stored.controle1 ?? null;
  const controle2 = stored.controle2 ?? null;
  return {
    eleveId: stored.eleve_id,
    semestre: stored.semestre,
    controle1,
    controle2,
    moyenne: computeSemesterAverage(controle1, controle2),
    updatedAt: stored.updatedAt ?? null,
    updatedBy: stored.updatedBy ?? null,
    historique: Array.isArray(stored.historique) ? stored.historique : []
  };
}
async function getStudentAuthRecord(eleveId, auth, options = {}) {
  const repo = getAdapter(options);
  const data = await repo.getDoc(STUDENT_AUTH_COLLECTION, eleveId, auth);
  if (!data) return null;
  return studentAuthFromFirestoreDoc(eleveId, data);
}
async function getSemesterNoteFromFirestore(eleveId, semestre, auth, options = {}) {
  const repo = getAdapter(options);
  const data = await repo.getDoc(
    NOTES_INFORMATIQUE_COLLECTION,
    informatiqueNoteDocId(eleveId, semestre),
    auth
  );
  return noteFromFirestoreDoc(eleveId, semestre, data);
}
async function getStudentReadOnlyNotes(eleveId, auth, options = {}) {
  const [s1Raw, s2Raw] = await Promise.all([
    getSemesterNoteFromFirestore(eleveId, 1, auth, options),
    getSemesterNoteFromFirestore(eleveId, 2, auth, options)
  ]);
  const s1 = toInformatiqueSemesterNote(s1Raw);
  const s2 = toInformatiqueSemesterNote(s2Raw);
  return [
    {
      semestre: 1,
      controle1: s1.controle1,
      controle2: s1.controle2,
      moyenne: s1.moyenne
    },
    {
      semestre: 2,
      controle1: s2.controle1,
      controle2: s2.controle2,
      moyenne: s2.moyenne
    }
  ];
}

// src/utils/studentApiHandlers.ts
var MAX_BODY_BYTES = 512 * 1024;
var SERVICE_ACCOUNT_AUTH = { kind: "service_account" };
function sendJson(res, statusCode, payload) {
  if (res.writableEnded) return;
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
  }
  res.end(JSON.stringify(payload));
}
function sendFirestoreError(res, err, fallbackMessage) {
  if (err instanceof FirestoreRequestError) {
    sendJson(res, err.status, {
      ok: false,
      errorCode: err.code,
      error: err.message
    });
    return;
  }
  sendJson(res, 500, {
    ok: false,
    errorCode: "SERVER_INTERNAL_ERROR",
    error: fallbackMessage
  });
}
function createStudentAuthRateLimiter() {
  return createSlidingWindowRateLimiter({
    windowMs: 6e4,
    maxRequests: Number(process.env.RATE_LIMIT_STUDENT_AUTH_MAX) || 30,
    keyPrefix: "student_auth",
    message: "Trop de tentatives. Patiente une minute avant de r\xE9essayer."
  });
}
var defaultStudentAuthLimiter = createStudentAuthRateLimiter();
async function handleEleveMesNotes(req, res, options = {}) {
  try {
    applySecurityHeaders(req, res);
    if (String(req.method ?? "GET").toUpperCase() !== "GET") {
      res.setHeader("Allow", "GET");
      sendJson(res, 405, { ok: false, error: "M\xE9thode HTTP non autoris\xE9e (GET requis)." });
      return;
    }
    const nowMs = (options.nowMs ?? Date.now)();
    const bearerToken = extractBearerToken(req.headers?.authorization);
    const verified = verifySignedStudentToken(bearerToken, "student_session", {
      secret: options.sessionSecret,
      nowMs
    });
    if (!verified.ok) {
      sendJson(res, 401, {
        ok: false,
        errorCode: "UNAUTHORIZED",
        error: "Authentification \xE9l\xE8ve requise pour consulter tes notes."
      });
      return;
    }
    const record = await getStudentAuthRecord(
      verified.payload.sub,
      SERVICE_ACCOUNT_AUTH,
      options
    );
    if (!record) {
      sendJson(res, 404, { ok: false, error: "Compte \xE9l\xE8ve introuvable." });
      return;
    }
    if (record.must_change_code_secret || record.temp_code || !record.code_secret_hash) {
      sendJson(res, 403, {
        ok: false,
        errorCode: "CODE_CHANGE_REQUIRED",
        error: "Cr\xE9e ton nouveau code secret avant de consulter tes notes."
      });
      return;
    }
    const semesters = await getStudentReadOnlyNotes(record.id, SERVICE_ACCOUNT_AUTH, options);
    sendJson(res, 200, {
      ok: true,
      eleveId: record.id,
      username: record.username,
      nom: record.nom,
      prenom: record.prenom,
      classe: record.classe,
      groupe: record.groupe,
      readOnly: true,
      semesters
    });
  } catch (err) {
    sendFirestoreError(res, err, "Impossible de r\xE9cup\xE9rer tes notes pour le moment.");
  }
}

// api/eleve/mes-notes.ts.entry.ts
async function handler(req, res) {
  try {
    return await handleEleveMesNotes(req, res);
  } catch (err) {
    if (!res.writableEnded) {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
      }
      res.end(JSON.stringify({
        ok: false,
        errorCode: "SERVER_INTERNAL_ERROR",
        error: "Erreur interne du service authentification/notes."
      }));
    }
  }
}
export {
  handler as default,
  handleEleveMesNotes
};
