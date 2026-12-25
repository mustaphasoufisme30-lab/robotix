import type { Student } from '../types';
import { getRobotixLevel } from './robotixLogic';

export const BACKUP_CSV_HEADERS = [
  'studentId',
  'nom',
  'prenom',
  'classe',
  'totalXP',
  'badges',
  'niveau',
  'dateSauvegarde',
] as const;

export const BACKUP_RESTORE_CONFIRM_WORD = 'RESTAURER';
export const MAX_BACKUP_PAYLOAD_BYTES = 900_000;

export interface BackupStudentSnapshot {
  studentId: string;
  nom: string;
  prenom: string;
  classe: string;
  groupe: string;
  codeEleve: string;
  codeEcole: string;
  totalXP: number;
  badges: string[];
  badgeDates: Record<string, string>;
  niveau: string;
  avatar: string;
  derniereActivite: string;
}

export interface BackupDocument {
  id: string;
  dateSauvegarde: string;
  createdAt: string;
  source: 'auto' | 'manual';
  studentCount: number;
  totalXPSum: number;
  createdByUid?: string;
  students: BackupStudentSnapshot[];
}

export interface XpLogEntry {
  id: string;
  type: 'restore';
  message: string;
  sourceDate: string;
  restoredCount: number;
  missingCount: number;
  missingStudents: string[];
  actorUid: string;
  actorEmail: string;
  createdAt: string;
}

export interface BackupCsvRow {
  studentId: string;
  nom: string;
  prenom: string;
  classe: string;
  totalXP: number;
  badges: string[];
  niveau: string;
  dateSauvegarde: string;
}

export type ParseBackupCsvResult =
  | {
      ok: true;
      rows: BackupCsvRow[];
      sourceDate: string;
      sampleSummary: string;
      delimiter: ',' | ';';
    }
  | {
      ok: false;
      error: string;
    };

export interface RestoreUpdateItem {
  studentId: string;
  nom: string;
  prenom: string;
  classe: string;
  previousXP: number;
  restoredXP: number;
  previousBadges: string[];
  restoredBadges: string[];
  changed: boolean;
}

export interface RestoreMissingItem {
  studentId: string;
  nom: string;
  prenom: string;
  classe: string;
  restoredXP: number;
  displayLabel: string;
}

export interface RestorePlan {
  toUpdate: RestoreUpdateItem[];
  missing: RestoreMissingItem[];
  untouchedCount: number;
  changedCount: number;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function formatBackupDateOnly(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatBackupCsvFilename(date: Date = new Date()): string {
  return `sauvegarde_XP_${formatBackupDateOnly(date)}_${pad2(date.getHours())}-${pad2(date.getMinutes())}.csv`;
}

export function formatDailyBackupDocId(date: Date = new Date()): string {
  return `backup_${formatBackupDateOnly(date)}`;
}

export function formatManualBackupDocId(date: Date = new Date()): string {
  return `backup_${formatBackupDateOnly(date)}_${pad2(date.getHours())}-${pad2(date.getMinutes())}-${pad2(date.getSeconds())}`;
}

export function normalizeSafeXp(raw: unknown): number {
  const value = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim().replace(',', '.'));
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 10) / 10;
}

export function getLevelLabelForBackup(points: number): string {
  const info = getRobotixLevel(normalizeSafeXp(points));
  if (info.minPoints >= 301) return 'Niveau 4';
  if (info.minPoints >= 151) return 'Niveau 3';
  if (info.minPoints >= 51) return 'Niveau 2';
  return 'Niveau 1';
}

function sanitizeBadgeList(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(';')
      : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of arr) {
    const clean = String(item ?? '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

function sanitizeBadgeDates(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey) continue;
    const cleanVal = String(val ?? '').trim();
    if (cleanVal) out[cleanKey] = cleanVal.slice(0, 40);
  }
  return out;
}

function sanitizeCsvTextCell(raw: unknown): string {
  const str = String(raw ?? '').replace(/\r\n|\r|\n/g, ' ').trim();
  // Neutralise les formules Excel/Sheets potentielles (=, +, -, @) sur les cellules texte
  if (/^[=+\-@\t]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(raw: string): string {
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * Construit une entrée de sauvegarde interne STRICTEMENT SANS email.
 */
export function buildSanitizedStudentSnapshot(
  student: Student,
  dateSauvegarde: string
): BackupStudentSnapshot {
  void dateSauvegarde;
  const totalXP = normalizeSafeXp(student.points);
  return {
    studentId: String(student.id ?? '').trim(),
    nom: String(student.nom ?? '').trim(),
    prenom: String(student.prenom ?? '').trim(),
    classe: String(student.classe ?? '').trim(),
    groupe: String(student.groupe ?? '').trim(),
    codeEleve: String(student.codeEleve ?? '').trim(),
    codeEcole: String(student.codeEcole ?? '').trim(),
    totalXP,
    badges: sanitizeBadgeList(student.badges),
    badgeDates: sanitizeBadgeDates(student.badgeDates),
    niveau: getLevelLabelForBackup(totalXP),
    avatar: String(student.avatar ?? '').trim(),
    derniereActivite: String(student.derniereActivite ?? '').trim(),
  };
}

export function buildBackupDocumentPayload(
  students: Student[],
  options: {
    date?: Date;
    source: 'auto' | 'manual';
    createdByUid?: string;
  }
): Omit<BackupDocument, 'id'> {
  const now = options.date ?? new Date();
  const dateSauvegarde = formatBackupDateOnly(now);
  const snapshots = [...students]
    .filter((s) => Boolean(s && String(s.id ?? '').trim()))
    .sort((a, b) => {
      const nomCmp = String(a.nom ?? '').localeCompare(String(b.nom ?? ''), 'fr');
      if (nomCmp !== 0) return nomCmp;
      return String(a.prenom ?? '').localeCompare(String(b.prenom ?? ''), 'fr');
    })
    .map((s) => buildSanitizedStudentSnapshot(s, dateSauvegarde));

  const totalXPSum = Math.round(
    snapshots.reduce((acc, s) => acc + normalizeSafeXp(s.totalXP), 0) * 10
  ) / 10;

  return {
    dateSauvegarde,
    createdAt: now.toISOString(),
    source: options.source,
    studentCount: snapshots.length,
    totalXPSum,
    ...(options.createdByUid ? { createdByUid: String(options.createdByUid).slice(0, 128) } : {}),
    students: snapshots,
  };
}

export function buildBackupCsvFromSnapshots(
  snapshots: Array<Pick<BackupStudentSnapshot, 'studentId' | 'nom' | 'prenom' | 'classe' | 'totalXP' | 'badges' | 'niveau'>>,
  dateSauvegarde: string
): string {
  const headerLine = BACKUP_CSV_HEADERS.join(',');
  const lines = [headerLine];
  const sorted = [...snapshots].sort((a, b) => {
    const nomCmp = String(a.nom ?? '').localeCompare(String(b.nom ?? ''), 'fr');
    if (nomCmp !== 0) return nomCmp;
    return String(a.prenom ?? '').localeCompare(String(b.prenom ?? ''), 'fr');
  });

  for (const item of sorted) {
    const studentId = String(item.studentId ?? '').trim();
    if (!studentId) continue;
    const totalXP = normalizeSafeXp(item.totalXP);
    const badges = sanitizeBadgeList(item.badges).join(';');
    const niveau = String(item.niveau || getLevelLabelForBackup(totalXP)).trim();

    const rowCells = [
      escapeCsvCell(sanitizeCsvTextCell(studentId)),
      escapeCsvCell(sanitizeCsvTextCell(item.nom)),
      escapeCsvCell(sanitizeCsvTextCell(item.prenom)),
      escapeCsvCell(sanitizeCsvTextCell(item.classe)),
      String(totalXP),
      escapeCsvCell(sanitizeCsvTextCell(badges)),
      escapeCsvCell(sanitizeCsvTextCell(niveau)),
      escapeCsvCell(sanitizeCsvTextCell(dateSauvegarde)),
    ];
    lines.push(rowCells.join(','));
  }

  return lines.join('\r\n');
}

export function buildBackupCsvFromStudents(
  students: Student[],
  date: Date = new Date()
): string {
  const dateSauvegarde = formatBackupDateOnly(date);
  const snapshots = students
    .filter((s) => Boolean(s && String(s.id ?? '').trim()))
    .map((s) => buildSanitizedStudentSnapshot(s, dateSauvegarde));
  return buildBackupCsvFromSnapshots(snapshots, dateSauvegarde);
}

function splitCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

function stripCsvFormulaEscape(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2 && trimmed[0] === "'" && /^[=+\-@\t]/.test(trimmed[1])) {
    return trimmed.slice(1);
  }
  return trimmed;
}

export function formatBackupSampleSummary(rows: BackupCsvRow[]): string {
  const examples = rows.slice(0, 3).map((r) => {
    const fullName = [r.prenom, r.nom].filter(Boolean).join(' ').trim() || r.studentId;
    return `${fullName} - ${r.totalXP} XP`;
  });
  return examples.join(', ');
}

export function parseBackupCsv(rawText: string): ParseBackupCsvResult {
  const cleaned = String(rawText ?? '').replace(/^\uFEFF/, '');
  const rawLines = cleaned
    .split(/\r\n|\r|\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (rawLines.length < 2) {
    return {
      ok: false,
      error: 'Le fichier CSV est vide ou ne contient aucune ligne d’élève.',
    };
  }

  const headerRaw = rawLines[0];
  const commaCount = (headerRaw.match(/,/g) ?? []).length;
  const semiCount = (headerRaw.match(/;/g) ?? []).length;
  const delimiter: ',' | ';' = semiCount > commaCount ? ';' : ',';

  const headers = splitCsvLine(headerRaw, delimiter).map((h) => h.trim().toLowerCase());

  if (headers.some((h) => h === 'email' || h === 'e-mail' || h === 'mail' || h.includes('email'))) {
    return {
      ok: false,
      error:
        'Import refusé : ce fichier contient une colonne email, ce qui est interdit pour les sauvegardes.',
    };
  }

  const missingHeaders = BACKUP_CSV_HEADERS.filter(
    (col) => !headers.includes(col.toLowerCase())
  );
  if (missingHeaders.length > 0) {
    return {
      ok: false,
      error: `Colonnes obligatoires manquantes dans le CSV : ${missingHeaders.join(', ')}.`,
    };
  }

  const idx = {
    studentId: headers.indexOf('studentid'),
    nom: headers.indexOf('nom'),
    prenom: headers.indexOf('prenom'),
    classe: headers.indexOf('classe'),
    totalXP: headers.indexOf('totalxp'),
    badges: headers.indexOf('badges'),
    niveau: headers.indexOf('niveau'),
    dateSauvegarde: headers.indexOf('datesauvegarde'),
  };

  const rows: BackupCsvRow[] = [];
  const seenIds = new Set<string>();

  for (let lineIndex = 1; lineIndex < rawLines.length; lineIndex += 1) {
    const cells = splitCsvLine(rawLines[lineIndex], delimiter);
    const studentId = stripCsvFormulaEscape(cells[idx.studentId] ?? '');
    if (!studentId) {
      return {
        ok: false,
        error: `Ligne ${lineIndex + 1} invalide : studentId manquant.`,
      };
    }
    if (seenIds.has(studentId)) {
      return {
        ok: false,
        error: `Ligne ${lineIndex + 1} invalide : studentId en doublon (${studentId}).`,
      };
    }
    seenIds.add(studentId);

    const rawXp = (cells[idx.totalXP] ?? '').trim().replace(',', '.');
    const parsedXp = Number(rawXp);
    if (rawXp === '' || !Number.isFinite(parsedXp) || parsedXp < 0) {
      return {
        ok: false,
        error: `Ligne ${lineIndex + 1} invalide : valeur totalXP incorrecte ("${cells[idx.totalXP] ?? ''}").`,
      };
    }

    rows.push({
      studentId,
      nom: stripCsvFormulaEscape(cells[idx.nom] ?? ''),
      prenom: stripCsvFormulaEscape(cells[idx.prenom] ?? ''),
      classe: stripCsvFormulaEscape(cells[idx.classe] ?? ''),
      totalXP: Math.round(parsedXp * 10) / 10,
      badges: sanitizeBadgeList(stripCsvFormulaEscape(cells[idx.badges] ?? '')),
      niveau: stripCsvFormulaEscape(cells[idx.niveau] ?? '') || getLevelLabelForBackup(parsedXp),
      dateSauvegarde: stripCsvFormulaEscape(cells[idx.dateSauvegarde] ?? ''),
    });
  }

  if (rows.length === 0) {
    return {
      ok: false,
      error: 'Aucun élève valide trouvé dans le fichier CSV.',
    };
  }

  const sourceDate = rows.find((r) => r.dateSauvegarde)?.dateSauvegarde || formatBackupDateOnly();
  return {
    ok: true,
    rows,
    sourceDate,
    sampleSummary: formatBackupSampleSummary(rows),
    delimiter,
  };
}

export function computeRestorePlan(
  rows: BackupCsvRow[],
  existingStudents: Student[]
): RestorePlan {
  const byId = new Map<string, Student>();
  for (const student of existingStudents) {
    byId.set(student.id, student);
  }

  const matchedIds = new Set<string>();
  const toUpdate: RestoreUpdateItem[] = [];
  const missing: RestoreMissingItem[] = [];

  for (const row of rows) {
    const existing = byId.get(row.studentId);
    if (!existing) {
      const displayName = [row.prenom, row.nom].filter(Boolean).join(' ').trim() || row.studentId;
      missing.push({
        studentId: row.studentId,
        nom: row.nom,
        prenom: row.prenom,
        classe: row.classe,
        restoredXP: row.totalXP,
        displayLabel: displayName,
      });
      continue;
    }

    matchedIds.add(existing.id);
    const previousXP = normalizeSafeXp(existing.points);
    const previousBadges = sanitizeBadgeList(existing.badges);
    const xpChanged = Math.abs(previousXP - row.totalXP) > 0.001;
    const badgesChanged =
      [...previousBadges].sort().join(';') !== [...row.badges].sort().join(';');

    toUpdate.push({
      studentId: existing.id,
      nom: existing.nom,
      prenom: existing.prenom,
      classe: existing.classe,
      previousXP,
      restoredXP: row.totalXP,
      previousBadges,
      restoredBadges: row.badges,
      changed: xpChanged || badgesChanged,
    });
  }

  const untouchedCount = existingStudents.filter((s) => !matchedIds.has(s.id)).length;
  const changedCount = toUpdate.filter((u) => u.changed).length;

  return {
    toUpdate,
    missing,
    untouchedCount,
    changedCount,
  };
}

export function buildBackupRestoreLogMessage(sourceDate: string): string {
  const cleanDate = String(sourceDate ?? '').trim() || formatBackupDateOnly();
  return `Restauration depuis sauvegarde du ${cleanDate} par le prof`;
}
