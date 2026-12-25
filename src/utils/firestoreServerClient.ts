import crypto from 'node:crypto';
import fs from 'node:fs';

export const DEFAULT_FIREBASE_PROJECT_ID = 'robotix-68abe';
export const DEFAULT_FIRESTORE_DATABASE_ID = '(default)';

const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DATASTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const MAX_LIST_PAGES = 10;
const LIST_PAGE_SIZE = 300;

export type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export type FirestoreAuthMode =
  | { kind: 'service_account' }
  | { kind: 'bearer'; token: string };

export interface FirestoreDocumentEntry {
  id: string;
  data: Record<string, unknown>;
}

export interface FirestoreDocumentRepository {
  getDoc(
    collection: string,
    docId: string,
    auth: FirestoreAuthMode
  ): Promise<Record<string, unknown> | null>;
  listDocs(
    collection: string,
    auth: FirestoreAuthMode
  ): Promise<FirestoreDocumentEntry[]>;
  setDoc(
    collection: string,
    docId: string,
    data: Record<string, unknown>,
    auth: FirestoreAuthMode
  ): Promise<void>;
  deleteDoc?(
    collection: string,
    docId: string,
    auth: FirestoreAuthMode
  ): Promise<void>;
}

export class FirestoreRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 500, code = 'FIRESTORE_ERROR') {
    super(message);
    this.name = 'FirestoreRequestError';
    this.status = status;
    this.code = code;
  }
}

export interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  project_id?: string;
  token_uri?: string;
}

interface CachedAccessToken {
  cacheKey: string;
  accessToken: string;
  expiresAtMs: number;
}

let cachedServiceToken: CachedAccessToken | null = null;

export function clearCachedServiceAccountToken(): void {
  cachedServiceToken = null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function encodeFirestoreValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { nullValue: null };
    }
    if (Number.isInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => encodeFirestoreValue(item)),
      },
    };
  }
  if (isPlainObject(value)) {
    return {
      mapValue: {
        fields: toFirestoreFields(value),
      },
    };
  }
  return { stringValue: String(value) };
}

export function toFirestoreFields(
  obj: Record<string, unknown>
): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    fields[key] = encodeFirestoreValue(value);
  }
  return fields;
}

export function decodeFirestoreValue(value: FirestoreValue | undefined): unknown {
  if (!value || typeof value !== 'object') return null;
  if ('nullValue' in value) return null;
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('integerValue' in value) {
    const parsed = Number(value.integerValue);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if ('doubleValue' in value) {
    const parsed = Number(value.doubleValue);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if ('stringValue' in value) return String(value.stringValue ?? '');
  if ('timestampValue' in value) return String(value.timestampValue ?? '');
  if ('arrayValue' in value) {
    const items = Array.isArray(value.arrayValue?.values)
      ? value.arrayValue.values
      : [];
    return items.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in value) {
    return fromFirestoreFields(value.mapValue?.fields);
  }
  return null;
}

export function fromFirestoreFields(
  fields: Record<string, FirestoreValue> | undefined
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [key, value] of Object.entries(fields)) {
    out[key] = decodeFirestoreValue(value);
  }
  return out;
}

function parseServiceAccountJson(raw: string): ServiceAccountCredentials | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!trimmed.startsWith('{')) {
    try {
      const decoded = Buffer.from(trimmed, 'base64').toString('utf8').trim();
      if (decoded.startsWith('{')) {
        candidate = decoded;
      }
    } catch {
      return null;
    }
  }
  try {
    const parsed = JSON.parse(candidate) as Partial<ServiceAccountCredentials>;
    if (
      typeof parsed.client_email === 'string' &&
      parsed.client_email.includes('@') &&
      typeof parsed.private_key === 'string' &&
      parsed.private_key.includes('PRIVATE KEY')
    ) {
      return {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
        project_id: typeof parsed.project_id === 'string' ? parsed.project_id : undefined,
        token_uri: typeof parsed.token_uri === 'string' ? parsed.token_uri : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function loadServiceAccountCredentials(): ServiceAccountCredentials | null {
  const envJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim();
  if (envJson) {
    return parseServiceAccountJson(envJson);
  }

  const credPath = String(process.env.GOOGLE_APPLICATION_CREDENTIALS ?? '').trim();
  if (credPath) {
    try {
      if (fs.existsSync(credPath)) {
        const content = fs.readFileSync(credPath, 'utf8');
        return parseServiceAccountJson(content);
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function hasServiceAccountConfig(): boolean {
  return loadServiceAccountCredentials() !== null;
}

function createServiceAccountJwt(creds: ServiceAccountCredentials, nowSec: number): string {
  const b64url = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  const tokenUri = creds.token_uri || GOOGLE_OAUTH_TOKEN_URL;
  const header = b64url({ alg: 'RS256', typ: 'JWT' });
  const claim = b64url({
    iss: creds.client_email,
    scope: DATASTORE_SCOPE,
    aud: tokenUri,
    iat: nowSec,
    exp: nowSec + 3600,
  });
  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(creds.private_key).toString('base64url');
  return `${unsigned}.${signature}`;
}

export async function getServiceAccountAccessToken(): Promise<string> {
  const creds = loadServiceAccountCredentials();
  if (!creds) {
    throw new FirestoreRequestError(
      'La variable serveur FIREBASE_SERVICE_ACCOUNT_JSON doit être configurée pour accéder à Firestore côté serveur.',
      503,
      'CONFIGURATION_REQUIRED'
    );
  }

  const cacheKey = creds.client_email;
  const nowMs = Date.now();
  if (
    cachedServiceToken &&
    cachedServiceToken.cacheKey === cacheKey &&
    cachedServiceToken.expiresAtMs - 60_000 > nowMs
  ) {
    return cachedServiceToken.accessToken;
  }

  const tokenUri = creds.token_uri || GOOGLE_OAUTH_TOKEN_URL;
  const assertion = createServiceAccountJwt(creds, Math.floor(nowMs / 1000));
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new FirestoreRequestError(
        `Échec d’authentification serveur auprès de Firebase (${response.status}).`,
        503,
        'SERVICE_ACCOUNT_AUTH_FAILED'
      );
    }
    const json = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    const accessToken = String(json.access_token ?? '').trim();
    if (!accessToken) {
      throw new FirestoreRequestError(
        'Jeton d’accès Firebase serveur manquant dans la réponse OAuth.',
        503,
        'SERVICE_ACCOUNT_AUTH_FAILED'
      );
    }
    const expiresInSec = Number(json.expires_in) > 60 ? Number(json.expires_in) : 3600;
    cachedServiceToken = {
      cacheKey,
      accessToken,
      expiresAtMs: nowMs + expiresInSec * 1000,
    };
    return accessToken;
  } catch (err) {
    if (err instanceof FirestoreRequestError) throw err;
    throw new FirestoreRequestError(
      'Impossible de contacter le service d’authentification Firebase.',
      503,
      'SERVICE_ACCOUNT_AUTH_FAILED'
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export function resolveFirebaseProjectId(override?: string): string {
  if (override && override.trim()) return override.trim();
  const envId = String(process.env.FIREBASE_PROJECT_ID ?? '').trim();
  if (envId) return envId;
  const creds = loadServiceAccountCredentials();
  if (creds?.project_id) return creds.project_id;
  return DEFAULT_FIREBASE_PROJECT_ID;
}

function assertSafePathSegment(segment: string, label: string): string {
  const clean = String(segment ?? '').trim();
  if (!clean || !/^[A-Za-z0-9_-]+$/.test(clean) || clean.length > 128) {
    throw new FirestoreRequestError(`${label} Firestore invalide.`, 400, 'INVALID_PATH');
  }
  return clean;
}

function extractDocIdFromName(name: string | undefined): string {
  const raw = String(name ?? '');
  const idx = raw.lastIndexOf('/');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

function mapFirestoreHttpError(status: number, rawBody: string, context: string): FirestoreRequestError {
  const lower = rawBody.toLowerCase();
  if (status === 401 || status === 403 || lower.includes('permission_denied')) {
    return new FirestoreRequestError(
      `Accès Firestore refusé (${context}). Vérifie que les règles firestore.rules sont déployées sur robotix-68abe.`,
      status === 401 ? 401 : 403,
      'FIRESTORE_PERMISSION_DENIED'
    );
  }
  if (status === 429) {
    return new FirestoreRequestError(
      'Quota Firestore temporairement saturé. Réessaie dans quelques instants.',
      429,
      'FIRESTORE_QUOTA_EXCEEDED'
    );
  }
  return new FirestoreRequestError(
    `Erreur Firestore (${status}) lors de ${context}.`,
    502,
    'FIRESTORE_UPSTREAM_ERROR'
  );
}

export interface FirestoreRestAdapterOptions {
  projectId?: string;
  databaseId?: string;
  timeoutMs?: number;
}

export function createFirestoreRestAdapter(
  options: FirestoreRestAdapterOptions = {}
): FirestoreDocumentRepository {
  const databaseId = options.databaseId || DEFAULT_FIRESTORE_DATABASE_ID;
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;

  const baseUrl = () => {
    const projectId = resolveFirebaseProjectId(options.projectId);
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
  };

  const resolveBearerHeader = async (auth: FirestoreAuthMode): Promise<string> => {
    if (auth.kind === 'bearer') {
      const tok = String(auth.token ?? '').trim();
      if (!tok) {
        throw new FirestoreRequestError('Jeton Bearer Firebase manquant.', 401, 'UNAUTHORIZED');
      }
      return `Bearer ${tok}`;
    }
    const token = await getServiceAccountAccessToken();
    return `Bearer ${token}`;
  };

  const fetchWithTimeout = async (url: string, init: RequestInit): Promise<Response> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch {
      throw new FirestoreRequestError(
        'Impossible de joindre Firebase Firestore pour le moment.',
        503,
        'FIRESTORE_NETWORK_ERROR'
      );
    } finally {
      clearTimeout(timeoutId);
    }
  };

  return {
    async getDoc(collection, docId, auth) {
      const col = assertSafePathSegment(collection, 'Collection');
      const id = assertSafePathSegment(docId, 'Identifiant');
      const authorization = await resolveBearerHeader(auth);
      const url = `${baseUrl()}/${encodeURIComponent(col)}/${encodeURIComponent(id)}`;
      const res = await fetchWithTimeout(url, {
        method: 'GET',
        headers: { Authorization: authorization },
      });
      if (res.status === 404) return null;
      const text = await res.text();
      if (!res.ok) {
        throw mapFirestoreHttpError(res.status, text, `la lecture de ${col}/${id}`);
      }
      const doc = JSON.parse(text) as FirestoreRestDocument;
      return fromFirestoreFields(doc.fields);
    },

    async listDocs(collection, auth) {
      const col = assertSafePathSegment(collection, 'Collection');
      const authorization = await resolveBearerHeader(auth);
      const entries: FirestoreDocumentEntry[] = [];
      let pageToken = '';

      for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
        const params = new URLSearchParams({ pageSize: String(LIST_PAGE_SIZE) });
        if (pageToken) params.set('pageToken', pageToken);
        const url = `${baseUrl()}/${encodeURIComponent(col)}?${params.toString()}`;
        const res = await fetchWithTimeout(url, {
          method: 'GET',
          headers: { Authorization: authorization },
        });
        const text = await res.text();
        if (!res.ok) {
          throw mapFirestoreHttpError(res.status, text, `la liste de ${col}`);
        }
        const json = JSON.parse(text) as {
          documents?: FirestoreRestDocument[];
          nextPageToken?: string;
        };
        const docs = Array.isArray(json.documents) ? json.documents : [];
        for (const doc of docs) {
          const id = extractDocIdFromName(doc.name);
          if (!id) continue;
          entries.push({ id, data: fromFirestoreFields(doc.fields) });
        }
        pageToken = typeof json.nextPageToken === 'string' ? json.nextPageToken : '';
        if (!pageToken) break;
      }

      return entries;
    },

    async setDoc(collection, docId, data, auth) {
      const col = assertSafePathSegment(collection, 'Collection');
      const id = assertSafePathSegment(docId, 'Identifiant');
      const authorization = await resolveBearerHeader(auth);
      const fieldKeys = Object.keys(data);
      const maskParams = fieldKeys
        .map((key) => `updateMask.fieldPaths=${encodeURIComponent(`\`${key.replace(/`/g, '\\`')}\``)}`)
        .join('&');
      const url = `${baseUrl()}/${encodeURIComponent(col)}/${encodeURIComponent(id)}${maskParams ? `?${maskParams}` : ''}`;
      const res = await fetchWithTimeout(url, {
        method: 'PATCH',
        headers: {
          Authorization: authorization,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields: toFirestoreFields(data) }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw mapFirestoreHttpError(res.status, text, `l’enregistrement dans ${col}/${id}`);
      }
    },

    async deleteDoc(collection, docId, auth) {
      const col = assertSafePathSegment(collection, 'Collection');
      const id = assertSafePathSegment(docId, 'Identifiant');
      const authorization = await resolveBearerHeader(auth);
      const url = `${baseUrl()}/${encodeURIComponent(col)}/${encodeURIComponent(id)}`;
      const res = await fetchWithTimeout(url, {
        method: 'DELETE',
        headers: { Authorization: authorization },
      });
      if (!res.ok && res.status !== 404) {
        const text = await res.text();
        throw mapFirestoreHttpError(res.status, text, `la suppression de ${col}/${id}`);
      }
    },
  };
}

export const defaultFirestoreAdapter = createFirestoreRestAdapter();
