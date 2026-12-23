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
function parseGradeInput(raw) {
  if (raw === null || raw === void 0) {
    return { ok: true, value: null };
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim().replace(",", ".");
    if (trimmed === "") {
      return { ok: true, value: null };
    }
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return { ok: false, error: "La note doit \xEAtre un nombre valide entre 0 et 20." };
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0 || num > 20) {
      return { ok: false, error: "La note doit \xEAtre comprise entre 0 et 20." };
    }
    return { ok: true, value: Math.round(num * 100) / 100 };
  }
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0 || raw > 20) {
      return { ok: false, error: "La note doit \xEAtre comprise entre 0 et 20." };
    }
    return { ok: true, value: Math.round(raw * 100) / 100 };
  }
  return { ok: false, error: "Format de note invalide." };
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
function noteToFirestoreDoc(note) {
  const controle1 = note.controle1 === null ? null : Math.round(note.controle1 * 100) / 100;
  const controle2 = note.controle2 === null ? null : Math.round(note.controle2 * 100) / 100;
  return {
    eleveId: note.eleve_id.slice(0, 120),
    semestre: note.semestre,
    controle1,
    controle2,
    moyenne: computeSemesterAverage(controle1, controle2),
    updatedAt: note.updatedAt ? note.updatedAt.slice(0, 40) : null,
    updatedBy: note.updatedBy ? note.updatedBy.slice(0, 180) : null,
    historique: (note.historique ?? []).slice(0, MAX_HISTORY_ENTRIES).map((h) => ({
      id: String(h.id).slice(0, 80),
      field: h.field,
      oldValue: toNullableNumber(h.oldValue),
      newValue: toNullableNumber(h.newValue),
      modifiedBy: String(h.modifiedBy).slice(0, 180),
      modifiedAt: String(h.modifiedAt).slice(0, 40)
    }))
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
function toStudentSecuritySummary(record, nowMs) {
  const isLocked = typeof record.locked_until === "number" && record.locked_until > nowMs;
  const mustChange = Boolean(record.must_change_code_secret || record.temp_code || !record.code_secret_hash);
  return {
    eleveId: record.id,
    username: record.username,
    nom: record.nom,
    prenom: record.prenom,
    classe: record.classe,
    groupe: record.groupe,
    hasCodeSecret: Boolean(record.code_secret_hash),
    mustChangeCodeSecret: mustChange,
    mustChangeCode: mustChange,
    tempCode: Boolean(record.temp_code),
    failedAttempts: isLocked ? record.failed_attempts : 0,
    isLocked,
    lockedUntil: isLocked && record.locked_until ? new Date(record.locked_until).toISOString() : null,
    lastResetBy: record.last_reset_by ?? null,
    lastResetAt: record.last_reset_at ?? null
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
async function getSemesterNoteFromFirestore(eleveId, semestre, auth, options = {}) {
  const repo = getAdapter(options);
  const data = await repo.getDoc(
    NOTES_INFORMATIQUE_COLLECTION,
    informatiqueNoteDocId(eleveId, semestre),
    auth
  );
  return noteFromFirestoreDoc(eleveId, semestre, data);
}
async function listAllInformatiqueNotes(auth, options = {}) {
  const repo = getAdapter(options);
  const entries = await repo.listDocs(NOTES_INFORMATIQUE_COLLECTION, auth);
  const map = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const match = entry.id.match(/^(.+)_S([12])$/);
    const eleveId = String(entry.data.eleveId ?? match?.[1] ?? "").trim();
    const semRaw = Number(entry.data.semestre ?? match?.[2] ?? 0);
    if (!eleveId || semRaw !== 1 && semRaw !== 2) continue;
    const sem = semRaw;
    map.set(informatiqueNoteDocId(eleveId, sem), noteFromFirestoreDoc(eleveId, sem, entry.data));
  }
  return map;
}
async function listProfInformatiqueRecords(auth, nowMs, options = {}, preloadedStudents) {
  const [studentsMap, notesMap] = await Promise.all([
    preloadedStudents ? Promise.resolve(preloadedStudents) : listStudentAuthRecords(auth, options),
    listAllInformatiqueNotes(auth, options)
  ]);
  const sortedStudents = Array.from(studentsMap.values()).sort((a, b) => {
    const cls = a.classe.localeCompare(b.classe, "fr");
    if (cls !== 0) return cls;
    return `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr");
  });
  return sortedStudents.map((st) => {
    const s1 = notesMap.get(informatiqueNoteDocId(st.id, 1)) ?? noteFromFirestoreDoc(st.id, 1, null);
    const s2 = notesMap.get(informatiqueNoteDocId(st.id, 2)) ?? noteFromFirestoreDoc(st.id, 2, null);
    return {
      student: toStudentSecuritySummary(st, nowMs),
      semesters: [toInformatiqueSemesterNote(s1), toInformatiqueSemesterNote(s2)]
    };
  });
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
async function saveInformatiqueNotesInFirestore(updates, modifiedBy, auth, nowIso, options = {}) {
  const repo = getAdapter(options);
  const prepared = [];
  for (const item of updates) {
    const eleveId = String(item.eleveId ?? "").trim();
    if (!eleveId || eleveId.length > 120 || !/^[A-Za-z0-9_-]+$/.test(eleveId)) {
      return { ok: false, error: "Identifiant \xE9l\xE8ve invalide." };
    }
    const semestre = item.semestre === 2 ? 2 : item.semestre === 1 ? 1 : null;
    if (!semestre) {
      return { ok: false, error: "Semestre invalide (1 ou 2 attendu)." };
    }
    const existing = await getSemesterNoteFromFirestore(eleveId, semestre, auth, options);
    const nextHistory = [...existing.historique ?? []];
    let changed = false;
    const applyField = (field, rawValue) => {
      if (rawValue === void 0) return { ok: true };
      const parsed = parseGradeInput(rawValue);
      if (!parsed.ok) return parsed;
      const oldVal = existing[field];
      if (oldVal !== parsed.value) {
        nextHistory.unshift({
          id: crypto3.randomUUID(),
          field,
          oldValue: oldVal,
          newValue: parsed.value,
          modifiedBy: modifiedBy.slice(0, 180),
          modifiedAt: nowIso.slice(0, 40)
        });
        existing[field] = parsed.value;
        changed = true;
      }
      return { ok: true };
    };
    const c1Res = applyField("controle1", item.controle1);
    if (!c1Res.ok) return c1Res;
    const c2Res = applyField("controle2", item.controle2);
    if (!c2Res.ok) return c2Res;
    if (changed) {
      existing.updatedAt = nowIso;
      existing.updatedBy = modifiedBy.slice(0, 180);
      existing.historique = nextHistory.slice(0, MAX_HISTORY_ENTRIES);
    }
    prepared.push({
      docId: informatiqueNoteDocId(eleveId, semestre),
      note: existing,
      changed
    });
  }
  let updatedCount = 0;
  const saved = [];
  for (const entry of prepared) {
    if (entry.changed) {
      await repo.setDoc(
        NOTES_INFORMATIQUE_COLLECTION,
        entry.docId,
        noteToFirestoreDoc(entry.note),
        auth
      );
      updatedCount += 1;
    }
    saved.push(toInformatiqueSemesterNote(entry.note));
  }
  return { ok: true, updatedCount, saved };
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
async function handleProfNotes(req, res, options = {}) {
  try {
    applySecurityHeaders(req, res);
    const method = String(req.method ?? "GET").toUpperCase();
    if (method !== "GET" && method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      sendJson(res, 405, { ok: false, error: "M\xE9thode HTTP non autoris\xE9e (GET ou POST requis)." });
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
    const profBearerToken = extractBearerToken(req.headers?.authorization);
    if (!profBearerToken) {
      sendJson(res, 401, {
        ok: false,
        errorCode: "AUTH_ERROR",
        error: "Jeton Bearer professeur manquant."
      });
      return;
    }
    const profAuth = { kind: "bearer", token: profBearerToken };
    const nowMs = (options.nowMs ?? Date.now)();
    const nowIso = new Date(nowMs).toISOString();
    if (method === "GET") {
      const records2 = await listProfInformatiqueRecords(profAuth, nowMs, options);
      sendJson(res, 200, {
        ok: true,
        records: records2
      });
      return;
    }
    const parsed = await readJsonBody(req);
    if (!parsed.ok) {
      sendJson(res, parsed.status, { ok: false, error: parsed.error });
      return;
    }
    const syncList = sanitizeStudentListFromBody(parsed.body.students);
    const studentsMap = syncList.length > 0 ? await upsertStudentDirectoryInFirestore(syncList, profAuth, nowIso, options) : void 0;
    const rawNotes = parsed.body.notes;
    const noteUpdates = Array.isArray(rawNotes) ? rawNotes : [];
    if (noteUpdates.length > 0) {
      const formattedUpdates = [];
      for (const rawItem of noteUpdates) {
        if (!rawItem || typeof rawItem !== "object") {
          sendJson(res, 400, { ok: false, error: "Format de note invalide." });
          return;
        }
        const item = rawItem;
        const sem = Number(item.semestre);
        if (sem !== 1 && sem !== 2) {
          sendJson(res, 400, { ok: false, error: "Le semestre doit \xEAtre 1 ou 2." });
          return;
        }
        formattedUpdates.push({
          eleveId: String(item.eleveId ?? ""),
          semestre: sem,
          controle1: item.controle1,
          controle2: item.controle2
        });
      }
      const saveRes = await saveInformatiqueNotesInFirestore(
        formattedUpdates,
        authResult.user.email,
        profAuth,
        nowIso,
        options
      );
      if (!saveRes.ok) {
        sendJson(res, 400, { ok: false, errorCode: "VALIDATION_ERROR", error: saveRes.error });
        return;
      }
      const records2 = await listProfInformatiqueRecords(profAuth, nowMs, options, studentsMap);
      sendJson(res, 200, {
        ok: true,
        message: "Notes enregistr\xE9es",
        updatedCount: saveRes.updatedCount,
        records: records2
      });
      return;
    }
    const records = await listProfInformatiqueRecords(profAuth, nowMs, options, studentsMap);
    sendJson(res, 200, {
      ok: true,
      message: "Liste synchronis\xE9e",
      updatedCount: 0,
      records
    });
  } catch (err) {
    sendFirestoreError(res, err, "Impossible d\u2019acc\xE9der aux notes dans Firestore.");
  }
}

// api/prof/notes.ts.entry.ts
async function handler(req, res) {
  try {
    return await handleProfNotes(req, res);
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
  handleProfNotes
};
