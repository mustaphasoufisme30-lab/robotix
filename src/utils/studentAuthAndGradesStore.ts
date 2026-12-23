import crypto from 'node:crypto';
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
import {
  defaultFirestoreAdapter,
  type FirestoreAuthMode,
  type FirestoreDocumentRepository,
} from './firestoreServerClient';

export const STUDENT_AUTH_COLLECTION = 'student_auth';
export const NOTES_INFORMATIQUE_COLLECTION = 'notes_informatique';
export const STUDENTS_DIRECTORY_COLLECTION = 'students';
export const CODE_RESET_LOGS_COLLECTION = 'student_code_reset_logs';

export const MAX_FAILED_LOGIN_ATTEMPTS = 3;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
export const STUDENT_SESSION_TTL_SEC = 8 * 60 * 60;
export const INITIAL_SETUP_TTL_SEC = 10 * 60;
const BCRYPT_SALT_ROUNDS = 10;
const MAX_HISTORY_ENTRIES = 100;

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
  temp_code: boolean;
  failed_attempts: number;
  locked_until: number | null;
  last_reset_by: string | null;
  last_reset_at: string | null;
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
  firestoreAdapter?: FirestoreDocumentRepository;
  sessionSecret?: string;
  nowMs?: () => number;
  disableRemoteLookup?: boolean;
  lookupStudentByUsername?: (normalizedUsername: string) => Promise<StudentDirectoryInput | null>;
}

const VALID_CLASSES = new Set<NiveauClasse>(['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6ème']);
const VALID_GROUPES = new Set<GroupeClasse>(['Groupe A', 'Groupe B']);

function getAdapter(options: StudentAuthStoreOptions): FirestoreDocumentRepository {
  return options.firestoreAdapter ?? defaultFirestoreAdapter;
}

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
  if (n && p) return `${n}.${p}`.slice(0, 120);
  return (n || p || 'eleve').slice(0, 120);
}

export function normalizeUsernameInput(raw: string): string {
  return stripDiacritics(String(raw ?? ''))
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '.')
    .replace(/[^a-z0-9.]+/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 120);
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
  return String(crypto.randomInt(1000, 10000));
}

export async function generateUniqueTemporarySecretCode(
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {},
  excludeStudentId?: string
): Promise<string> {
  const existingMap = await listStudentAuthRecords(auth, options);
  const activeTempHashes: string[] = [];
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

export async function recordCodeResetLog(
  entry: {
    eleveId: string;
    username: string;
    resetBy: string;
    resetByUid?: string | null;
    resetAt: string;
  },
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {}
): Promise<void> {
  const repo = getAdapter(options);
  const logId = `reset_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
  await repo.setDoc(
    CODE_RESET_LOGS_COLLECTION,
    logId,
    {
      eleveId: entry.eleveId.slice(0, 120),
      username: entry.username.slice(0, 120),
      resetBy: entry.resetBy.slice(0, 180),
      resetByUid: entry.resetByUid ? entry.resetByUid.slice(0, 128) : null,
      resetAt: entry.resetAt.slice(0, 40),
    },
    auth
  );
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

export function informatiqueNoteDocId(eleveId: string, semestre: 1 | 2): string {
  return `${eleveId}_S${semestre}`;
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

function toNullableNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return null;
}

function toNullableString(val: unknown, maxLen: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function sanitizeHistoryEntry(raw: unknown): InformatiqueNoteHistoryEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;
  const field = item.field === 'controle2' ? 'controle2' : item.field === 'controle1' ? 'controle1' : null;
  if (!field) return null;
  return {
    id: String(item.id ?? crypto.randomUUID()).slice(0, 80),
    field,
    oldValue: toNullableNumber(item.oldValue),
    newValue: toNullableNumber(item.newValue),
    modifiedBy: String(item.modifiedBy ?? '').slice(0, 180),
    modifiedAt: String(item.modifiedAt ?? '').slice(0, 40),
  };
}

export function studentAuthFromFirestoreDoc(
  docId: string,
  data: Record<string, unknown>
): StoredStudentAuthRecord {
  const nom = String(data.nom ?? '').trim().slice(0, 80);
  const prenom = String(data.prenom ?? '').trim().slice(0, 80);
  const rawUsername = String(data.username ?? '').trim();
  const username = rawUsername
    ? normalizeUsernameInput(rawUsername)
    : normalizeStudentUsername(nom, prenom);
  const rawAttempts = typeof data.failed_attempts === 'number' ? Math.trunc(data.failed_attempts) : 0;
  const failedAttempts = Math.min(10, Math.max(0, rawAttempts));
  const lockedUntil =
    typeof data.locked_until === 'number' && Number.isFinite(data.locked_until)
      ? Math.trunc(data.locked_until)
      : null;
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
    updated_at: String(data.updatedAt ?? data.updated_at ?? new Date().toISOString()).slice(0, 40),
  };
}

export function studentAuthToFirestoreDoc(
  record: StoredStudentAuthRecord
): Record<string, unknown> {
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
    locked_until:
      typeof record.locked_until === 'number' && Number.isFinite(record.locked_until)
        ? Math.trunc(record.locked_until)
        : null,
    last_reset_by: record.last_reset_by ? record.last_reset_by.slice(0, 180) : null,
    last_reset_at: record.last_reset_at ? record.last_reset_at.slice(0, 40) : null,
    updatedAt: String(record.updated_at || new Date().toISOString()).slice(0, 40),
  };
}

export function noteFromFirestoreDoc(
  eleveId: string,
  semestre: 1 | 2,
  data: Record<string, unknown> | null
): StoredInformatiqueNote {
  if (!data) {
    return {
      eleve_id: eleveId,
      semestre,
      controle1: null,
      controle2: null,
      updatedAt: null,
      updatedBy: null,
      historique: [],
    };
  }
  const rawHistory = Array.isArray(data.historique) ? data.historique : [];
  const historique = rawHistory
    .map((entry) => sanitizeHistoryEntry(entry))
    .filter((entry): entry is InformatiqueNoteHistoryEntry => entry !== null)
    .slice(0, MAX_HISTORY_ENTRIES);

  return {
    eleve_id: eleveId,
    semestre,
    controle1: toNullableNumber(data.controle1),
    controle2: toNullableNumber(data.controle2),
    updatedAt: toNullableString(data.updatedAt, 40),
    updatedBy: toNullableString(data.updatedBy, 180),
    historique,
  };
}

export function noteToFirestoreDoc(note: StoredInformatiqueNote): Record<string, unknown> {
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
      modifiedAt: String(h.modifiedAt).slice(0, 40),
    })),
  };
}

function ensureUniqueUsername(
  studentsMap: Map<string, StoredStudentAuthRecord>,
  studentId: string,
  baseUsername: string
): string {
  const takenByOther = (candidate: string) => {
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

export function toPublicStudentProfile(
  record: StoredStudentAuthRecord
): StudentAuthProfile {
  const mustChange = Boolean(record.must_change_code_secret || record.temp_code || !record.code_secret_hash);
  return {
    id: record.id,
    username: record.username,
    nom: record.nom,
    prenom: record.prenom,
    classe: record.classe,
    groupe: record.groupe,
    avatar: record.avatar,
    mustChangeCodeSecret: mustChange,
    mustChangeCode: mustChange,
    tempCode: Boolean(record.temp_code),
  };
}

export function toStudentSecuritySummary(
  record: StoredStudentAuthRecord,
  nowMs: number
): StudentSecuritySummary {
  const isLocked = typeof record.locked_until === 'number' && record.locked_until > nowMs;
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
    lastResetAt: record.last_reset_at ?? null,
  };
}

export function toInformatiqueSemesterNote(
  stored: StoredInformatiqueNote
): InformatiqueSemesterNote {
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
    historique: Array.isArray(stored.historique) ? stored.historique : [],
  };
}

export async function getStudentAuthRecord(
  eleveId: string,
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {}
): Promise<StoredStudentAuthRecord | null> {
  const repo = getAdapter(options);
  const data = await repo.getDoc(STUDENT_AUTH_COLLECTION, eleveId, auth);
  if (!data) return null;
  return studentAuthFromFirestoreDoc(eleveId, data);
}

export async function saveStudentAuthRecord(
  record: StoredStudentAuthRecord,
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {}
): Promise<void> {
  const repo = getAdapter(options);
  await repo.setDoc(
    STUDENT_AUTH_COLLECTION,
    record.id,
    studentAuthToFirestoreDoc(record),
    auth
  );
}

export async function listStudentAuthRecords(
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {}
): Promise<Map<string, StoredStudentAuthRecord>> {
  const repo = getAdapter(options);
  const entries = await repo.listDocs(STUDENT_AUTH_COLLECTION, auth);
  const map = new Map<string, StoredStudentAuthRecord>();
  for (const entry of entries) {
    const rec = studentAuthFromFirestoreDoc(entry.id, entry.data);
    map.set(rec.id, rec);
  }
  return map;
}

export async function getSemesterNoteFromFirestore(
  eleveId: string,
  semestre: 1 | 2,
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {}
): Promise<StoredInformatiqueNote> {
  const repo = getAdapter(options);
  const data = await repo.getDoc(
    NOTES_INFORMATIQUE_COLLECTION,
    informatiqueNoteDocId(eleveId, semestre),
    auth
  );
  return noteFromFirestoreDoc(eleveId, semestre, data);
}

export async function getStudentReadOnlyNotes(
  eleveId: string,
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {}
): Promise<[StudentInformatiqueNoteRow, StudentInformatiqueNoteRow]> {
  const [s1Raw, s2Raw] = await Promise.all([
    getSemesterNoteFromFirestore(eleveId, 1, auth, options),
    getSemesterNoteFromFirestore(eleveId, 2, auth, options),
  ]);
  const s1 = toInformatiqueSemesterNote(s1Raw);
  const s2 = toInformatiqueSemesterNote(s2Raw);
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

export async function listAllInformatiqueNotes(
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions = {}
): Promise<Map<string, StoredInformatiqueNote>> {
  const repo = getAdapter(options);
  const entries = await repo.listDocs(NOTES_INFORMATIQUE_COLLECTION, auth);
  const map = new Map<string, StoredInformatiqueNote>();
  for (const entry of entries) {
    const match = entry.id.match(/^(.+)_S([12])$/);
    const eleveId = String(entry.data.eleveId ?? match?.[1] ?? '').trim();
    const semRaw = Number(entry.data.semestre ?? match?.[2] ?? 0);
    if (!eleveId || (semRaw !== 1 && semRaw !== 2)) continue;
    const sem = semRaw as 1 | 2;
    map.set(informatiqueNoteDocId(eleveId, sem), noteFromFirestoreDoc(eleveId, sem, entry.data));
  }
  return map;
}

export async function listProfInformatiqueRecords(
  auth: FirestoreAuthMode,
  nowMs: number,
  options: StudentAuthStoreOptions = {},
  preloadedStudents?: Map<string, StoredStudentAuthRecord>
): Promise<ProfInformatiqueStudentRecord[]> {
  const [studentsMap, notesMap] = await Promise.all([
    preloadedStudents ? Promise.resolve(preloadedStudents) : listStudentAuthRecords(auth, options),
    listAllInformatiqueNotes(auth, options),
  ]);

  const sortedStudents = Array.from(studentsMap.values()).sort((a, b) => {
    const cls = a.classe.localeCompare(b.classe, 'fr');
    if (cls !== 0) return cls;
    return `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr');
  });

  return sortedStudents.map((st) => {
    const s1 = notesMap.get(informatiqueNoteDocId(st.id, 1)) ?? noteFromFirestoreDoc(st.id, 1, null);
    const s2 = notesMap.get(informatiqueNoteDocId(st.id, 2)) ?? noteFromFirestoreDoc(st.id, 2, null);
    return {
      student: toStudentSecuritySummary(st, nowMs),
      semesters: [toInformatiqueSemesterNote(s1), toInformatiqueSemesterNote(s2)],
    };
  });
}

export async function upsertStudentDirectoryInFirestore(
  entries: StudentDirectoryInput[],
  auth: FirestoreAuthMode,
  nowIso: string,
  options: StudentAuthStoreOptions = {},
  existingMapOverride?: Map<string, StoredStudentAuthRecord>
): Promise<Map<string, StoredStudentAuthRecord>> {
  const studentsMap = existingMapOverride ?? (await listStudentAuthRecords(auth, options));
  const toSave: StoredStudentAuthRecord[] = [];

  for (const rawEntry of entries) {
    const clean = sanitizeDirectoryEntry(rawEntry);
    if (!clean) continue;
    const existing = studentsMap.get(clean.id);
    if (existing) {
      const nextAvatar = clean.avatar ?? existing.avatar;
      const nextUsername = existing.username
        ? existing.username
        : ensureUniqueUsername(studentsMap, clean.id, normalizeStudentUsername(clean.nom, clean.prenom));

      const changed =
        existing.nom !== clean.nom ||
        existing.prenom !== clean.prenom ||
        existing.classe !== clean.classe ||
        existing.groupe !== clean.groupe ||
        existing.avatar !== nextAvatar ||
        existing.username !== nextUsername;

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
      const created: StoredStudentAuthRecord = {
        id: clean.id,
        username: ensureUniqueUsername(studentsMap, clean.id, baseUsername),
        nom: clean.nom,
        prenom: clean.prenom,
        classe: clean.classe,
        groupe: clean.groupe,
        avatar: clean.avatar ?? 'garcon',
        code_secret_hash: null,
        must_change_code_secret: true,
        temp_code: false,
        failed_attempts: 0,
        locked_until: null,
        last_reset_by: null,
        last_reset_at: null,
        updated_at: nowIso,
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

export async function saveInformatiqueNotesInFirestore(
  updates: Array<{
    eleveId: string;
    semestre: 1 | 2;
    controle1?: unknown;
    controle2?: unknown;
  }>,
  modifiedBy: string,
  auth: FirestoreAuthMode,
  nowIso: string,
  options: StudentAuthStoreOptions = {}
): Promise<
  | { ok: true; updatedCount: number; saved: InformatiqueSemesterNote[] }
  | { ok: false; error: string }
> {
  const repo = getAdapter(options);
  const prepared: Array<{ docId: string; note: StoredInformatiqueNote; changed: boolean }> = [];

  for (const item of updates) {
    const eleveId = String(item.eleveId ?? '').trim();
    if (!eleveId || eleveId.length > 120 || !/^[A-Za-z0-9_-]+$/.test(eleveId)) {
      return { ok: false, error: 'Identifiant élève invalide.' };
    }
    const semestre = item.semestre === 2 ? 2 : item.semestre === 1 ? 1 : null;
    if (!semestre) {
      return { ok: false, error: 'Semestre invalide (1 ou 2 attendu).' };
    }

    const existing = await getSemesterNoteFromFirestore(eleveId, semestre, auth, options);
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
          modifiedBy: modifiedBy.slice(0, 180),
          modifiedAt: nowIso.slice(0, 40),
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
      existing.updatedBy = modifiedBy.slice(0, 180);
      existing.historique = nextHistory.slice(0, MAX_HISTORY_ENTRIES);
    }

    prepared.push({
      docId: informatiqueNoteDocId(eleveId, semestre),
      note: existing,
      changed,
    });
  }

  let updatedCount = 0;
  const saved: InformatiqueSemesterNote[] = [];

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

function findStudentRecordByUsernameInMap(
  studentsMap: Map<string, StoredStudentAuthRecord>,
  rawUsername: string
): StoredStudentAuthRecord | null {
  const target = normalizeUsernameInput(rawUsername);
  if (!target) return null;

  for (const st of studentsMap.values()) {
    if (st.username === target) return st;
    const inverted = normalizeStudentUsername(st.prenom, st.nom);
    if (inverted === target) return st;
  }
  return null;
}

async function lookupStudentFromDirectoryCollection(
  normalizedUsername: string,
  auth: FirestoreAuthMode,
  options: StudentAuthStoreOptions
): Promise<StudentDirectoryInput | null> {
  const repo = getAdapter(options);
  const docs = await repo.listDocs(STUDENTS_DIRECTORY_COLLECTION, auth);
  for (const entry of docs) {
    const nom = String(entry.data.nom ?? '').trim();
    const prenom = String(entry.data.prenom ?? '').trim();
    const canonical = normalizeStudentUsername(nom, prenom);
    const inverted = normalizeStudentUsername(prenom, nom);
    if (entry.id && (canonical === normalizedUsername || inverted === normalizedUsername)) {
      return {
        id: entry.id,
        nom,
        prenom,
        classe: sanitizeClasse(entry.data.classe),
        groupe: sanitizeGroupe(entry.data.groupe),
        avatar: sanitizeAvatar(entry.data.avatar),
      };
    }
  }
  return null;
}

export async function resolveOrSeedStudentForLogin(
  rawUsername: string,
  options: StudentAuthStoreOptions = {}
): Promise<StoredStudentAuthRecord | null> {
  const normalized = normalizeUsernameInput(rawUsername);
  if (!normalized) return null;

  const serviceAuth: FirestoreAuthMode = { kind: 'service_account' };
  const studentsMap = await listStudentAuthRecords(serviceAuth, options);
  const existing = findStudentRecordByUsernameInMap(studentsMap, normalized);
  if (existing) return existing;

  let remoteStudent: StudentDirectoryInput | null = null;
  if (options.lookupStudentByUsername) {
    remoteStudent = await options.lookupStudentByUsername(normalized);
  } else if (!options.disableRemoteLookup) {
    remoteStudent = await lookupStudentFromDirectoryCollection(
      normalized,
      serviceAuth,
      options
    );
  }

  if (!remoteStudent) return null;

  const nowIso = new Date((options.nowMs ?? Date.now)()).toISOString();
  const updatedMap = await upsertStudentDirectoryInFirestore(
    [remoteStudent],
    serviceAuth,
    nowIso,
    options,
    studentsMap
  );
  return updatedMap.get(remoteStudent.id) ?? null;
}
