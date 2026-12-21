import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type {
  AvatarKey,
  GroupeClasse,
  InformatiqueGradeField,
  InformatiqueNoteHistoryEntry,
  InformatiqueSemesterNote,
  NiveauClasse,
  ProfInformatiqueStudentRecord,
  StudentAuthProfile,
  StudentInformatiqueNoteRow,
  StudentSecuritySummary,
} from '../types';

export const MAX_FAILED_LOGIN_ATTEMPTS = 3;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
export const STUDENT_SESSION_TTL_SEC = 8 * 60 * 60;
export const INITIAL_SETUP_TTL_SEC = 10 * 60;
const BCRYPT_SALT_ROUNDS = 10;
const FIREBASE_PROJECT_ID = 'robotix-68abe';

export interface StoredStudentAuthRecord {
  id: string;
  username: string;
  nom: string;
  prenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  avatar: AvatarKey;
  code_secret_hash: string | null;
  must_change_code_secret: boolean;
  failed_attempts: number;
  locked_until: number | null;
  updated_at: string;
}

export interface StoredInformatiqueNote {
  eleve_id: string;
  semestre: 1 | 2;
  controle1: number | null;
  controle2: number | null;
  updatedAt: string | null;
  updatedBy: string | null;
  historique: InformatiqueNoteHistoryEntry[];
}

export interface RobotixSecureStoreData {
  version: 1;
  students: Record<string, StoredStudentAuthRecord>;
  notes_informatique: Record<string, StoredInformatiqueNote>;
}

export interface StudentDirectoryInput {
  id: string;
  nom: string;
  prenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  avatar?: AvatarKey;
}

export interface StudentTokenPayload {
  typ: 'student_session' | 'initial_code_setup';
  sub: string;
  username: string;
  mustChangeCodeSecret?: boolean;
  iat: number;
  exp: number;
}

export interface StudentAuthStoreOptions {
  storePath?: string;
  sessionSecret?: string;
  nowMs?: () => number;
  disableRemoteLookup?: boolean;
  lookupStudentByUsername?: (normalizedUsername: string) => Promise<StudentDirectoryInput | null>;
}

const VALID_CLASSES = new Set<NiveauClasse>(['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6ème']);
const VALID_GROUPES = new Set<GroupeClasse>(['Groupe A', 'Groupe B']);

function getFallbackSessionSecret(): string {
  const g = globalThis as { __robotixSessionSecret?: string };
  if (!g.__robotixSessionSecret) {
    g.__robotixSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return g.__robotixSessionSecret;
}

function resolveSessionSecret(override?: string): string {
  if (override && override.length >= 16) return override;
  const envSecret = String(process.env.SESSION_SECRET ?? '').trim();
  if (envSecret.length >= 16) return envSecret;
  return getFallbackSessionSecret();
}

function stripDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeStudentUsername(nom: string, prenom: string): string {
  const cleanPart = (raw: string) =>
    stripDiacritics(String(raw ?? ''))
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '');

  const n = cleanPart(nom);
  const p = cleanPart(prenom);
  if (n && p) return `${n}.${p}`;
  return n || p || 'eleve';
}

export function normalizeUsernameInput(raw: string): string {
  return stripDiacritics(String(raw ?? ''))
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '.')
    .replace(/[^a-z0-9.]+/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

export function isValidSecretCode(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\d{4,8}$/.test(raw);
}

export async function hashSecretCode(code: string): Promise<string> {
  return bcrypt.hash(code, BCRYPT_SALT_ROUNDS);
}

export async function verifySecretCode(code: string, hash: string): Promise<boolean> {
  if (!code || !hash) return false;
  return bcrypt.compare(code, hash);
}

export function generateTemporarySecretCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function parseGradeInput(
  raw: unknown
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim().replace(',', '.');
    if (trimmed === '') {
      return { ok: true, value: null };
    }
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return { ok: false, error: 'La note doit être un nombre valide entre 0 et 20.' };
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0 || num > 20) {
      return { ok: false, error: 'La note doit être comprise entre 0 et 20.' };
    }
    return { ok: true, value: Math.round(num * 100) / 100 };
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > 20) {
      return { ok: false, error: 'La note doit être comprise entre 0 et 20.' };
    }
    return { ok: true, value: Math.round(raw * 100) / 100 };
  }
  return { ok: false, error: 'Format de note invalide.' };
}

export function computeSemesterAverage(
  controle1: number | null,
  controle2: number | null
): number | null {
  if (typeof controle1 !== 'number' || typeof controle2 !== 'number') {
    return null;
  }
  if (!Number.isFinite(controle1) || !Number.isFinite(controle2)) {
    return null;
  }
  return Math.round(((controle1 + controle2) / 2) * 100) / 100;
}

export function formatGradeDisplay(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '-';
  }
  return value.toFixed(2);
}

function createEmptyStore(): RobotixSecureStoreData {
  return {
    version: 1,
    students: {},
    notes_informatique: {},
  };
}

function noteKey(eleveId: string, semestre: 1 | 2): string {
  return `${eleveId}_S${semestre}`;
}

export function resolveStoreFilePath(override?: string): string {
  if (override) return path.resolve(override);
  const envPath = String(process.env.ROBOTIX_SECURE_STORE_PATH ?? '').trim();
  if (envPath) return path.resolve(envPath);
  return path.resolve(process.cwd(), 'data', 'robotix-secure-store.json');
}

export function readSecureStore(storePath?: string): RobotixSecureStoreData {
  const filePath = resolveStoreFilePath(storePath);
  try {
    if (!fs.existsSync(filePath)) {
      return createEmptyStore();
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return createEmptyStore();
    const parsed = JSON.parse(raw) as Partial<RobotixSecureStoreData>;
    return {
      version: 1,
      students: parsed.students && typeof parsed.students === 'object' ? parsed.students : {},
      notes_informatique:
        parsed.notes_informatique && typeof parsed.notes_informatique === 'object'
          ? parsed.notes_informatique
          : {},
    };
  } catch {
    return createEmptyStore();
  }
}

export function writeSecureStore(data: RobotixSecureStoreData, storePath?: string): void {
  const filePath = resolveStoreFilePath(storePath);
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function signTokenPayload(payload: StudentTokenPayload, secretOverride?: string): string {
  const secret = resolveSessionSecret(secretOverride);
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function signStudentSessionToken(
  student: Pick<StoredStudentAuthRecord, 'id' | 'username' | 'must_change_code_secret'>,
  options: { secret?: string; nowMs?: number; ttlSec?: number } = {}
): string {
  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);
  const ttlSec = options.ttlSec ?? STUDENT_SESSION_TTL_SEC;
  return signTokenPayload(
    {
      typ: 'student_session',
      sub: student.id,
      username: student.username,
      mustChangeCodeSecret: Boolean(student.must_change_code_secret),
      iat: nowSec,
      exp: nowSec + ttlSec,
    },
    options.secret
  );
}

export function signInitialSetupToken(
  student: Pick<StoredStudentAuthRecord, 'id' | 'username'>,
  options: { secret?: string; nowMs?: number } = {}
): string {
  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);
  return signTokenPayload(
    {
      typ: 'initial_code_setup',
      sub: student.id,
      username: student.username,
      iat: nowSec,
      exp: nowSec + INITIAL_SETUP_TTL_SEC,
    },
    options.secret
  );
}

export function verifySignedStudentToken(
  token: string | undefined | null,
  expectedType: 'student_session' | 'initial_code_setup',
  options: { secret?: string; nowMs?: number } = {}
): { ok: true; payload: StudentTokenPayload } | { ok: false; error: string } {
  const trimmed = String(token ?? '').trim();
  const dotIdx = trimmed.indexOf('.');
  if (!trimmed || dotIdx === -1 || trimmed.indexOf('.', dotIdx + 1) !== -1) {
    return { ok: false, error: 'Jeton élève invalide.' };
  }
  const body = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  const secret = resolveSessionSecret(options.secret);
  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length === 0 || sigBuf.length !== expectedBuf.length) {
    return { ok: false, error: 'Signature du jeton élève invalide.' };
  }
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { ok: false, error: 'Signature du jeton élève invalide.' };
  }
  let payload: StudentTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as StudentTokenPayload;
  } catch {
    return { ok: false, error: 'Jeton élève malformé.' };
  }
  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);
  if (payload.typ !== expectedType || !payload.sub || !payload.username || payload.exp <= nowSec) {
    return { ok: false, error: 'Session élève expirée. Reconnecte-toi.' };
  }
  return { ok: true, payload };
}

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  const header = String(authorizationHeader ?? '').trim();
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function sanitizeClasse(raw: unknown): NiveauClasse {
  const val = String(raw ?? 'CP') as NiveauClasse;
  return VALID_CLASSES.has(val) ? val : 'CP';
}

function sanitizeGroupe(raw: unknown): GroupeClasse {
  const val = String(raw ?? 'Groupe A') as GroupeClasse;
  return VALID_GROUPES.has(val) ? val : 'Groupe A';
}

function sanitizeAvatar(raw: unknown): AvatarKey {
  return raw === 'fille' ? 'fille' : 'garcon';
}

function sanitizeDirectoryEntry(input: StudentDirectoryInput): StudentDirectoryInput | null {
  const id = String(input.id ?? '').trim().slice(0, 120);
  const nom = String(input.nom ?? '').trim().slice(0, 80);
  const prenom = String(input.prenom ?? '').trim().slice(0, 80);
  if (!id || (!nom && !prenom) || !/^[A-Za-z0-9_-]+$/.test(id)) {
    return null;
  }
  return {
    id,
    nom,
    prenom,
    classe: sanitizeClasse(input.classe),
    groupe: sanitizeGroupe(input.groupe),
    avatar: sanitizeAvatar(input.avatar),
  };
}

function ensureUniqueUsername(
  store: RobotixSecureStoreData,
  studentId: string,
  baseUsername: string
): string {
  const takenByOther = (candidate: string) =>
    Object.values(store.students).some(
      (s) => s.id !== studentId && s.username === candidate
    );
  if (!takenByOther(baseUsername)) return baseUsername;
  let suffix = 2;
  while (takenByOther(`${baseUsername}${suffix}`)) {
    suffix += 1;
  }
  return `${baseUsername}${suffix}`;
}

export function upsertStudentDirectoryInStore(
  store: RobotixSecureStoreData,
  entries: StudentDirectoryInput[],
  nowIso: string
): void {
  for (const rawEntry of entries) {
    const clean = sanitizeDirectoryEntry(rawEntry);
    if (!clean) continue;
    const existing = store.students[clean.id];
    if (existing) {
      existing.nom = clean.nom;
      existing.prenom = clean.prenom;
      existing.classe = clean.classe;
      existing.groupe = clean.groupe;
      existing.avatar = clean.avatar ?? existing.avatar;
      if (!existing.username) {
        existing.username = ensureUniqueUsername(
          store,
          clean.id,
          normalizeStudentUsername(clean.nom, clean.prenom)
        );
      }
      existing.updated_at = nowIso;
    } else {
      const baseUsername = normalizeStudentUsername(clean.nom, clean.prenom);
      store.students[clean.id] = {
        id: clean.id,
        username: ensureUniqueUsername(store, clean.id, baseUsername),
        nom: clean.nom,
        prenom: clean.prenom,
        classe: clean.classe,
        groupe: clean.groupe,
        avatar: clean.avatar ?? 'garcon',
        code_secret_hash: null,
        must_change_code_secret: true,
        failed_attempts: 0,
        locked_until: null,
        updated_at: nowIso,
      };
    }
  }
}

export function toPublicStudentProfile(
  record: StoredStudentAuthRecord
): StudentAuthProfile {
  return {
    id: record.id,
    username: record.username,
    nom: record.nom,
    prenom: record.prenom,
    classe: record.classe,
    groupe: record.groupe,
    avatar: record.avatar,
    mustChangeCodeSecret: Boolean(record.must_change_code_secret || !record.code_secret_hash),
  };
}

export function toStudentSecuritySummary(
  record: StoredStudentAuthRecord,
  nowMs: number
): StudentSecuritySummary {
  const isLocked = typeof record.locked_until === 'number' && record.locked_until > nowMs;
  return {
    eleveId: record.id,
    username: record.username,
    nom: record.nom,
    prenom: record.prenom,
    classe: record.classe,
    groupe: record.groupe,
    hasCodeSecret: Boolean(record.code_secret_hash),
    mustChangeCodeSecret: Boolean(record.must_change_code_secret || !record.code_secret_hash),
    failedAttempts: isLocked ? record.failed_attempts : 0,
    isLocked,
    lockedUntil: isLocked && record.locked_until ? new Date(record.locked_until).toISOString() : null,
  };
}

export function getSemesterNoteFromStore(
  store: RobotixSecureStoreData,
  eleveId: string,
  semestre: 1 | 2
): InformatiqueSemesterNote {
  const stored = store.notes_informatique[noteKey(eleveId, semestre)];
  const controle1 = stored?.controle1 ?? null;
  const controle2 = stored?.controle2 ?? null;
  return {
    eleveId,
    semestre,
    controle1,
    controle2,
    moyenne: computeSemesterAverage(controle1, controle2),
    updatedAt: stored?.updatedAt ?? null,
    updatedBy: stored?.updatedBy ?? null,
    historique: Array.isArray(stored?.historique) ? stored.historique : [],
  };
}

export function getStudentReadOnlyNotes(
  store: RobotixSecureStoreData,
  eleveId: string
): [StudentInformatiqueNoteRow, StudentInformatiqueNoteRow] {
  const s1 = getSemesterNoteFromStore(store, eleveId, 1);
  const s2 = getSemesterNoteFromStore(store, eleveId, 2);
  return [
    {
      semestre: 1,
      controle1: s1.controle1,
      controle2: s1.controle2,
      moyenne: s1.moyenne,
    },
    {
      semestre: 2,
      controle1: s2.controle1,
      controle2: s2.controle2,
      moyenne: s2.moyenne,
    },
  ];
}

export function listProfInformatiqueRecords(
  store: RobotixSecureStoreData,
  nowMs: number
): ProfInformatiqueStudentRecord[] {
  return Object.values(store.students)
    .sort((a, b) => {
      const cls = a.classe.localeCompare(b.classe, 'fr');
      if (cls !== 0) return cls;
      return `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr');
    })
    .map((st) => ({
      student: toStudentSecuritySummary(st, nowMs),
      semesters: [
        getSemesterNoteFromStore(store, st.id, 1),
        getSemesterNoteFromStore(store, st.id, 2),
      ],
    }));
}

export function saveInformatiqueNotesInStore(
  store: RobotixSecureStoreData,
  updates: Array<{
    eleveId: string;
    semestre: 1 | 2;
    controle1?: unknown;
    controle2?: unknown;
  }>,
  modifiedBy: string,
  nowIso: string
): { ok: true; updatedCount: number; saved: InformatiqueSemesterNote[] } | { ok: false; error: string } {
  const saved: InformatiqueSemesterNote[] = [];
  let updatedCount = 0;

  for (const item of updates) {
    const eleveId = String(item.eleveId ?? '').trim();
    if (!eleveId || !/^[A-Za-z0-9_-]+$/.test(eleveId)) {
      return { ok: false, error: 'Identifiant élève invalide.' };
    }
    const semestre = item.semestre === 2 ? 2 : item.semestre === 1 ? 1 : null;
    if (!semestre) {
      return { ok: false, error: 'Semestre invalide (1 ou 2 attendu).' };
    }

    const key = noteKey(eleveId, semestre);
    const existing: StoredInformatiqueNote = store.notes_informatique[key] ?? {
      eleve_id: eleveId,
      semestre,
      controle1: null,
      controle2: null,
      updatedAt: null,
      updatedBy: null,
      historique: [],
    };

    const nextHistory = [...(existing.historique ?? [])];
    let changed = false;

    const applyField = (field: InformatiqueGradeField, rawValue: unknown) => {
      if (rawValue === undefined) return { ok: true as const };
      const parsed = parseGradeInput(rawValue);
      if (!parsed.ok) return parsed;
      const oldVal = existing[field];
      if (oldVal !== parsed.value) {
        nextHistory.unshift({
          id: crypto.randomUUID(),
          field,
          oldValue: oldVal,
          newValue: parsed.value,
          modifiedBy,
          modifiedAt: nowIso,
        });
        existing[field] = parsed.value;
        changed = true;
      }
      return { ok: true as const };
    };

    const c1Res = applyField('controle1', item.controle1);
    if (!c1Res.ok) return c1Res;
    const c2Res = applyField('controle2', item.controle2);
    if (!c2Res.ok) return c2Res;

    if (changed) {
      existing.updatedAt = nowIso;
      existing.updatedBy = modifiedBy;
      existing.historique = nextHistory.slice(0, 100);
      store.notes_informatique[key] = existing;
      updatedCount += 1;
    }

    saved.push(getSemesterNoteFromStore(store, eleveId, semestre));
  }

  return { ok: true, updatedCount, saved };
}

export function findStudentRecordByUsername(
  store: RobotixSecureStoreData,
  rawUsername: string
): StoredStudentAuthRecord | null {
  const target = normalizeUsernameInput(rawUsername);
  if (!target) return null;

  for (const st of Object.values(store.students)) {
    if (st.username === target) return st;
    // Also support inverted order: prenom.nom
    const inverted = normalizeStudentUsername(st.prenom, st.nom);
    if (inverted === target) return st;
  }
  return null;
}

interface FirestoreFieldValue {
  stringValue?: string;
}

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreFieldValue | undefined>;
}

export async function lookupStudentFromFirestoreRest(
  normalizedUsername: string
): Promise<StudentDirectoryInput | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/students?pageSize=250`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as { documents?: FirestoreDocument[] };
    const docs = Array.isArray(json.documents) ? json.documents : [];
    for (const doc of docs) {
      const id = String(doc.name ?? '').split('/').pop() ?? '';
      const fields = doc.fields ?? {};
      const nom = String(fields.nom?.stringValue ?? '');
      const prenom = String(fields.prenom?.stringValue ?? '');
      const canonical = normalizeStudentUsername(nom, prenom);
      const inverted = normalizeStudentUsername(prenom, nom);
      if (id && (canonical === normalizedUsername || inverted === normalizedUsername)) {
        return {
          id,
          nom,
          prenom,
          classe: sanitizeClasse(fields.classe?.stringValue),
          groupe: sanitizeGroupe(fields.groupe?.stringValue),
          avatar: sanitizeAvatar(fields.avatar?.stringValue),
        };
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function resolveOrSeedStudentForLogin(
  rawUsername: string,
  options: StudentAuthStoreOptions = {}
): Promise<StoredStudentAuthRecord | null> {
  const normalized = normalizeUsernameInput(rawUsername);
  if (!normalized) return null;

  const store = readSecureStore(options.storePath);
  const existing = findStudentRecordByUsername(store, normalized);
  if (existing) return existing;

  let remoteStudent: StudentDirectoryInput | null = null;
  if (options.lookupStudentByUsername) {
    remoteStudent = await options.lookupStudentByUsername(normalized);
  } else if (!options.disableRemoteLookup) {
    remoteStudent = await lookupStudentFromFirestoreRest(normalized);
  }

  if (!remoteStudent) return null;

  const nowIso = new Date((options.nowMs ?? Date.now)()).toISOString();
  upsertStudentDirectoryInStore(store, [remoteStudent], nowIso);
  writeSecureStore(store, options.storePath);
  return store.students[remoteStudent.id] ?? null;
}
