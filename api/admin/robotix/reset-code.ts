// Auto-generated self-contained Vercel serverless handler from src/utils/studentApiHandlers.ts
// Do not edit directly — run: node scripts/bundle-student-api.mjs
// @ts-nocheck


// src/utils/serverSecurity.ts
import crypto from "node:crypto";

// src/utils/robotixLogic.ts
var MAX_SB3_FILE_BYTES = 680 * 1024;

// src/utils/security.ts
var BOOTSTRAP_ADMIN_EMAIL = "mustaphasoufisme@gmail.com";
function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

// src/utils/serverSecurity.ts
var FIREBASE_PROJECT_ID = "robotix-68abe";
var GOOGLE_SECURE_TOKEN_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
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
var cachedCerts = null;
function parseMaxAgeSeconds(cacheControl) {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  const val = match ? Number(match[1]) : 3600;
  return Number.isFinite(val) && val > 60 ? val : 3600;
}
async function fetchGooglePublicCerts() {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > now) {
    return cachedCerts.certs;
  }
  const response = await fetch(GOOGLE_SECURE_TOKEN_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Impossible de r\xE9cup\xE9rer les certificats Firebase (${response.status}).`);
  }
  const certs = await response.json();
  const maxAgeSec = parseMaxAgeSeconds(response.headers.get("cache-control"));
  cachedCerts = {
    certs,
    expiresAtMs: now + maxAgeSec * 1e3
  };
  return certs;
}
function decodeBase64UrlJson(segment) {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const json = Buffer.from(padded, "base64").toString("utf8");
  return JSON.parse(json);
}
function getConfiguredAuthorizedProfEmails() {
  const raw = String(process.env.AUTHORIZED_PROF_EMAILS ?? "");
  const list = raw.split(",").map((e) => normalizeEmail(e)).filter(Boolean);
  if (!list.includes(BOOTSTRAP_ADMIN_EMAIL)) {
    list.push(BOOTSTRAP_ADMIN_EMAIL);
  }
  return list;
}
async function verifyFirebaseIdToken(authorizationHeader, options = {}) {
  const header = String(authorizationHeader ?? "").trim();
  if (!header.toLowerCase().startsWith("bearer ")) {
    return {
      ok: false,
      status: 401,
      error: "Authentification requise (jeton Bearer manquant)."
    };
  }
  const token = header.slice(7).trim();
  const segments = token.split(".");
  if (segments.length !== 3) {
    return {
      ok: false,
      status: 401,
      error: "Jeton d\u2019authentification invalide."
    };
  }
  const [encodedHeader, encodedPayload, encodedSig] = segments;
  let jwtHeader;
  let payload;
  try {
    jwtHeader = decodeBase64UrlJson(encodedHeader);
    payload = decodeBase64UrlJson(encodedPayload);
  } catch {
    return {
      ok: false,
      status: 401,
      error: "Jeton d\u2019authentification malform\xE9."
    };
  }
  if (jwtHeader.alg !== "RS256" || !jwtHeader.kid) {
    return {
      ok: false,
      status: 401,
      error: "Algorithme ou identifiant de cl\xE9 JWT non autoris\xE9."
    };
  }
  let certs;
  try {
    certs = options.certsOverride ?? await fetchGooglePublicCerts();
  } catch {
    return {
      ok: false,
      status: 401,
      error: "Impossible de valider la signature du jeton Firebase."
    };
  }
  const certPem = certs[jwtHeader.kid];
  if (!certPem) {
    return {
      ok: false,
      status: 401,
      error: "Cl\xE9 de signature du jeton inconnue ou expir\xE9e."
    };
  }
  try {
    const sigNorm = encodedSig.replace(/-/g, "+").replace(/_/g, "/");
    const sigBuf = Buffer.from(
      sigNorm + "=".repeat((4 - sigNorm.length % 4) % 4),
      "base64"
    );
    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${encodedHeader}.${encodedPayload}`);
    verifier.end();
    if (!verifier.verify(certPem, sigBuf)) {
      return {
        ok: false,
        status: 401,
        error: "Signature du jeton Firebase invalide."
      };
    }
  } catch {
    return {
      ok: false,
      status: 401,
      error: "\xC9chec de v\xE9rification cryptographique du jeton."
    };
  }
  const projectId = options.projectId ?? FIREBASE_PROJECT_ID;
  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1e3);
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  const aud = typeof payload.aud === "string" ? payload.aud : "";
  const iss = typeof payload.iss === "string" ? payload.iss : "";
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  const email = normalizeEmail(typeof payload.email === "string" ? payload.email : "");
  const emailVerified = payload.email_verified === true;
  if (aud !== projectId || iss !== `https://securetoken.google.com/${projectId}` || !sub || exp <= nowSec || iat > nowSec + 300) {
    return {
      ok: false,
      status: 401,
      error: "Jeton Firebase expir\xE9 ou \xE9metteur invalide."
    };
  }
  if (!email || !emailVerified) {
    return {
      ok: false,
      status: 403,
      error: "Adresse e-mail Google non v\xE9rifi\xE9e."
    };
  }
  const allowedEmails = options.authorizedEmails ?? getConfiguredAuthorizedProfEmails();
  const claimRole = typeof payload.role === "string" ? payload.role.toLowerCase() : "";
  const isAdmin = email === BOOTSTRAP_ADMIN_EMAIL || claimRole === "admin" || payload.admin === true;
  const isProf = isAdmin || claimRole === "prof" || payload.prof === true || allowedEmails.includes(email);
  if (!isProf) {
    return {
      ok: false,
      status: 403,
      error: "Acc\xE8s refus\xE9 : r\xF4le Professeur ou Administrateur requis."
    };
  }
  return {
    ok: true,
    user: {
      uid: sub,
      email,
      role: isAdmin ? "admin" : "prof",
      claims: payload
    }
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
var CODE_RESET_LOGS_COLLECTION = "student_code_reset_logs";
var LOCKOUT_DURATION_MS = 15 * 60 * 1e3;
var STUDENT_SESSION_TTL_SEC = 8 * 60 * 60;
var INITIAL_SETUP_TTL_SEC = 10 * 60;
var BCRYPT_SALT_ROUNDS = 10;
var VALID_CLASSES = /* @__PURE__ */ new Set(["CP", "CE1", "CE2", "CM1", "CM2", "6\xE8me"]);
var VALID_GROUPES = /* @__PURE__ */ new Set(["Groupe A", "Groupe B"]);
function getAdapter(options) {
  return options.firestoreAdapter ?? defaultFirestoreAdapter;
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
async function hashSecretCode(code) {
  return bcrypt.hash(code, BCRYPT_SALT_ROUNDS);
}
async function verifySecretCode(code, hash) {
  if (!code || !hash) return false;
  return bcrypt.compare(code, hash);
}
function generateTemporarySecretCode() {
  return String(crypto3.randomInt(1e3, 1e4));
}
async function generateUniqueTemporarySecretCode(auth, options = {}, excludeStudentId) {
  const existingMap = await listStudentAuthRecords(auth, options);
  const activeTempHashes = [];
  for (const rec of existingMap.values()) {
    if (rec.id !== excludeStudentId && rec.temp_code && rec.code_secret_hash) {
      activeTempHashes.push(rec.code_secret_hash);
    }
  }
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = generateTemporarySecretCode();
    let collided = false;
    for (const hash of activeTempHashes) {
      if (await verifySecretCode(candidate, hash)) {
        collided = true;
        break;
      }
    }
    if (!collided) {
      return candidate;
    }
  }
  return generateTemporarySecretCode();
}
async function recordCodeResetLog(entry, auth, options = {}) {
  const repo = getAdapter(options);
  const logId = `reset_${crypto3.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  await repo.setDoc(
    CODE_RESET_LOGS_COLLECTION,
    logId,
    {
      eleveId: entry.eleveId.slice(0, 120),
      username: entry.username.slice(0, 120),
      resetBy: entry.resetBy.slice(0, 180),
      resetByUid: entry.resetByUid ? entry.resetByUid.slice(0, 128) : null,
      resetAt: entry.resetAt.slice(0, 40)
    },
    auth
  );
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
function sanitizeDirectoryEntry(input) {
  const id = String(input.id ?? "").trim().slice(0, 120);
  const nom = String(input.nom ?? "").trim().slice(0, 80);
  const prenom = String(input.prenom ?? "").trim().slice(0, 80);
  if (!id || !nom && !prenom || !/^[A-Za-z0-9_-]+$/.test(id)) {
    return null;
  }
  return {
    id,
    nom,
    prenom,
    classe: sanitizeClasse(input.classe),
    groupe: sanitizeGroupe(input.groupe),
    avatar: sanitizeAvatar(input.avatar)
  };
}
function toNullableString(val, maxLen) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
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
function studentAuthToFirestoreDoc(record) {
  return {
    eleveId: record.id.slice(0, 120),
    username: record.username.slice(0, 120),
    nom: record.nom.slice(0, 80),
    prenom: record.prenom.slice(0, 80),
    classe: sanitizeClasse(record.classe),
    groupe: sanitizeGroupe(record.groupe),
    avatar: sanitizeAvatar(record.avatar),
    code_secret_hash: record.code_secret_hash ? record.code_secret_hash.slice(0, 200) : null,
    must_change_code_secret: Boolean(record.must_change_code_secret || record.temp_code || !record.code_secret_hash),
    temp_code: Boolean(record.temp_code),
    failed_attempts: Math.min(10, Math.max(0, Math.trunc(record.failed_attempts || 0))),
    locked_until: typeof record.locked_until === "number" && Number.isFinite(record.locked_until) ? Math.trunc(record.locked_until) : null,
    last_reset_by: record.last_reset_by ? record.last_reset_by.slice(0, 180) : null,
    last_reset_at: record.last_reset_at ? record.last_reset_at.slice(0, 40) : null,
    updatedAt: String(record.updated_at || (/* @__PURE__ */ new Date()).toISOString()).slice(0, 40)
  };
}
function ensureUniqueUsername(studentsMap, studentId, baseUsername) {
  const takenByOther = (candidate) => {
    for (const s of studentsMap.values()) {
      if (s.id !== studentId && s.username === candidate) return true;
    }
    return false;
  };
  if (!takenByOther(baseUsername)) return baseUsername;
  let suffix = 2;
  while (takenByOther(`${baseUsername}${suffix}`)) {
    suffix += 1;
  }
  return `${baseUsername}${suffix}`.slice(0, 120);
}
async function getStudentAuthRecord(eleveId, auth, options = {}) {
  const repo = getAdapter(options);
  const data = await repo.getDoc(STUDENT_AUTH_COLLECTION, eleveId, auth);
  if (!data) return null;
  return studentAuthFromFirestoreDoc(eleveId, data);
}
async function saveStudentAuthRecord(record, auth, options = {}) {
  const repo = getAdapter(options);
  await repo.setDoc(
    STUDENT_AUTH_COLLECTION,
    record.id,
    studentAuthToFirestoreDoc(record),
    auth
  );
}
async function listStudentAuthRecords(auth, options = {}) {
  const repo = getAdapter(options);
  const entries = await repo.listDocs(STUDENT_AUTH_COLLECTION, auth);
  const map = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const rec = studentAuthFromFirestoreDoc(entry.id, entry.data);
    map.set(rec.id, rec);
  }
  return map;
}
async function upsertStudentDirectoryInFirestore(entries, auth, nowIso, options = {}, existingMapOverride) {
  const studentsMap = existingMapOverride ?? await listStudentAuthRecords(auth, options);
  const toSave = [];
  for (const rawEntry of entries) {
    const clean = sanitizeDirectoryEntry(rawEntry);
    if (!clean) continue;
    const existing = studentsMap.get(clean.id);
    if (existing) {
      const nextAvatar = clean.avatar ?? existing.avatar;
      const nextUsername = existing.username ? existing.username : ensureUniqueUsername(studentsMap, clean.id, normalizeStudentUsername(clean.nom, clean.prenom));
      const changed = existing.nom !== clean.nom || existing.prenom !== clean.prenom || existing.classe !== clean.classe || existing.groupe !== clean.groupe || existing.avatar !== nextAvatar || existing.username !== nextUsername;
      if (changed) {
        existing.nom = clean.nom;
        existing.prenom = clean.prenom;
        existing.classe = clean.classe;
        existing.groupe = clean.groupe;
        existing.avatar = nextAvatar;
        existing.username = nextUsername;
        existing.updated_at = nowIso;
        toSave.push(existing);
      }
    } else {
      const baseUsername = normalizeStudentUsername(clean.nom, clean.prenom);
      const created = {
        id: clean.id,
        username: ensureUniqueUsername(studentsMap, clean.id, baseUsername),
        nom: clean.nom,
        prenom: clean.prenom,
        classe: clean.classe,
        groupe: clean.groupe,
        avatar: clean.avatar ?? "garcon",
        code_secret_hash: null,
        must_change_code_secret: true,
        temp_code: false,
        failed_attempts: 0,
        locked_until: null,
        last_reset_by: null,
        last_reset_at: null,
        updated_at: nowIso
      };
      studentsMap.set(created.id, created);
      toSave.push(created);
    }
  }
  for (const record of toSave) {
    await saveStudentAuthRecord(record, auth, options);
  }
  return studentsMap;
}

// src/utils/studentApiHandlers.ts
var MAX_BODY_BYTES = 512 * 1024;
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
async function readJsonBody(req) {
  if (req.body !== void 0) {
    if (typeof req.body === "string") {
      const trimmed = req.body.trim();
      if (!trimmed) return { ok: true, body: {} };
      if (Buffer.byteLength(trimmed, "utf8") > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: "Contenu envoy\xE9 trop volumineux." };
      }
      try {
        const parsed = JSON.parse(trimmed);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ok: true, body: parsed } : { ok: false, status: 400, error: "Corps JSON invalide." };
      } catch {
        return { ok: false, status: 400, error: "Requ\xEAte JSON invalide." };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: "Contenu envoy\xE9 trop volumineux." };
      }
      try {
        const parsed = JSON.parse(req.body.toString("utf8") || "{}");
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ok: true, body: parsed } : { ok: false, status: 400, error: "Corps JSON invalide." };
      } catch {
        return { ok: false, status: 400, error: "Requ\xEAte JSON invalide." };
      }
    }
    if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
      return { ok: true, body: req.body };
    }
    return { ok: false, status: 400, error: "Corps JSON invalide." };
  }
  if (req.readableEnded) {
    return { ok: true, body: {} };
  }
  return new Promise((resolve) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    const cleanup = () => {
      req.removeListener("data", onData);
      req.removeListener("end", onEnd);
      req.removeListener("error", onError);
    };
    const onData = (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        cleanup();
        resolve({ ok: false, status: 413, error: "Contenu envoy\xE9 trop volumineux." });
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({ ok: true, body: {} });
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        resolve(
          parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ok: true, body: parsed } : { ok: false, status: 400, error: "Corps JSON invalide." }
        );
      } catch {
        resolve({ ok: false, status: 400, error: "Requ\xEAte JSON invalide." });
      }
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ok: false, status: 400, error: "Erreur de lecture du corps de requ\xEAte." });
    };
    req.on("data", onData);
    req.on("end", onEnd);
    req.on("error", onError);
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
function sanitizeStudentListFromBody(raw) {
  if (!Array.isArray(raw)) return [];
  const list = [];
  for (const item of raw.slice(0, 500)) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    if (!rec.id) continue;
    list.push({
      id: String(rec.id),
      nom: String(rec.nom ?? ""),
      prenom: String(rec.prenom ?? ""),
      classe: String(rec.classe ?? "CP"),
      groupe: String(rec.groupe ?? "Groupe A"),
      avatar: rec.avatar === "fille" ? "fille" : "garcon"
    });
  }
  return list;
}
async function executeStudentCodeReset(req, res, options, requireStrictAdmin) {
  try {
    applySecurityHeaders(req, res);
    if (String(req.method ?? "GET").toUpperCase() !== "POST") {
      res.setHeader("Allow", "POST");
      sendJson(res, 405, { ok: false, error: "M\xE9thode HTTP non autoris\xE9e (POST requis)." });
      return;
    }
    const authResult = await verifyFirebaseIdToken(
      req.headers?.authorization,
      options.verifyTokenOptions
    );
    if (!authResult.ok) {
      sendJson(res, authResult.status, {
        ok: false,
        errorCode: "AUTH_ERROR",
        error: authResult.error
      });
      return;
    }
    if (requireStrictAdmin && authResult.user.role !== "admin") {
      sendJson(res, 403, {
        ok: false,
        errorCode: "ADMIN_REQUIRED",
        error: "Acc\xE8s refus\xE9 : seul l\u2019administrateur peut r\xE9initialiser le code d\u2019un \xE9l\xE8ve."
      });
      return;
    }
    const bearerToken = extractBearerToken(req.headers?.authorization);
    if (!bearerToken) {
      sendJson(res, 401, {
        ok: false,
        errorCode: "AUTH_ERROR",
        error: "Jeton Bearer administrateur manquant."
      });
      return;
    }
    const firestoreAuth = { kind: "bearer", token: bearerToken };
    const parsed = await readJsonBody(req);
    if (!parsed.ok) {
      sendJson(res, parsed.status, { ok: false, error: parsed.error });
      return;
    }
    const eleveId = String(parsed.body.eleveId ?? "").trim();
    if (!eleveId || eleveId.length > 120 || !/^[A-Za-z0-9_-]+$/.test(eleveId)) {
      sendJson(res, 400, { ok: false, error: "Identifiant \xE9l\xE8ve invalide." });
      return;
    }
    const nowMs = (options.nowMs ?? Date.now)();
    const nowIso = new Date(nowMs).toISOString();
    if (parsed.body.student && typeof parsed.body.student === "object") {
      const list = sanitizeStudentListFromBody([parsed.body.student]);
      if (list.length > 0) {
        await upsertStudentDirectoryInFirestore(list, firestoreAuth, nowIso, options);
      }
    }
    const record = await getStudentAuthRecord(eleveId, firestoreAuth, options);
    if (!record) {
      sendJson(res, 404, { ok: false, error: "\xC9l\xE8ve introuvable." });
      return;
    }
    const temporaryCode = await generateUniqueTemporarySecretCode(
      firestoreAuth,
      options,
      record.id
    );
    record.code_secret_hash = await hashSecretCode(temporaryCode);
    record.must_change_code_secret = true;
    record.temp_code = true;
    record.failed_attempts = 0;
    record.locked_until = null;
    record.last_reset_by = authResult.user.email;
    record.last_reset_at = nowIso;
    record.updated_at = nowIso;
    await saveStudentAuthRecord(record, firestoreAuth, options);
    await recordCodeResetLog(
      {
        eleveId: record.id,
        username: record.username,
        resetBy: authResult.user.email,
        resetByUid: authResult.user.uid,
        resetAt: nowIso
      },
      firestoreAuth,
      options
    );
    console.info("[ROBOTIX CODE RESET]", {
      resetBy: authResult.user.email,
      username: record.username,
      eleveId: record.id,
      resetAt: nowIso
    });
    sendJson(res, 200, {
      ok: true,
      eleveId: record.id,
      username: record.username,
      temporaryCode,
      mustChangeCode: true,
      mustChangeCodeSecret: true,
      tempCode: true,
      resetBy: authResult.user.email,
      resetAt: nowIso,
      message: `Nouveau code temporaire pour ${record.username} : ${temporaryCode} - Donne-le \xE0 l'\xE9l\xE8ve, il devra le changer.`
    });
  } catch (err) {
    sendFirestoreError(res, err, "Impossible de r\xE9initialiser le code secret dans Firestore.");
  }
}
async function handleAdminRobotixResetCode(req, res, options = {}) {
  await executeStudentCodeReset(req, res, options, true);
}

// api/admin/robotix/reset-code.ts.entry.ts
async function handler(req, res) {
  try {
    return await handleAdminRobotixResetCode(req, res);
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
  handleAdminRobotixResetCode
};
