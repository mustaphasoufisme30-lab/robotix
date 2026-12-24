import type { Atelier, Result, ScratchProject, Student } from '../types';
import { getRobotixLevel, type RobotixLevelInfo } from './robotixLogic';
import { buildStudentUsername } from './studentApi';

export interface DuplicateStudentEntry {
  student: Student;
  username: string;
  xp: number;
  levelInfo: RobotixLevelInfo;
  resultsCount: number;
  submissionsCount: number;
  registeredAt: string;
  isTopXp: boolean;
  isActiveAccount: boolean;
  canDelete: boolean;
}

export interface DuplicateStudentGroup {
  key: string;
  displayName: string;
  classe: string;
  maxXp: number;
  entries: DuplicateStudentEntry[];
  deletableCount: number;
}

export interface DuplicateStudentsAnalysis {
  groups: DuplicateStudentGroup[];
  totalDuplicateGroups: number;
  totalDeletableZeroXpCount: number;
}

export function normalizeDuplicateText(raw: unknown): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function buildDuplicateStudentKey(
  student: Pick<Student, 'nom' | 'prenom' | 'classe'>
): string {
  return `${normalizeDuplicateText(student.nom)}|${normalizeDuplicateText(student.prenom)}|${normalizeDuplicateText(student.classe)}`;
}

export function findDuplicateStudentGroups(
  students: Student[],
  results: Result[] = [],
  ateliers: Atelier[] = [],
  scratchProjects: ScratchProject[] = []
): DuplicateStudentsAnalysis {
  const resultsByStudent = new Map<string, Result[]>();
  for (const r of results) {
    const list = resultsByStudent.get(r.studentId);
    if (list) list.push(r);
    else resultsByStudent.set(r.studentId, [r]);
  }

  const submissionsCountByStudent = new Map<string, number>();
  for (const a of ateliers) {
    if (!a.studentId) continue;
    submissionsCountByStudent.set(
      a.studentId,
      (submissionsCountByStudent.get(a.studentId) ?? 0) + 1
    );
  }
  for (const p of scratchProjects) {
    if (!p.eleveId) continue;
    submissionsCountByStudent.set(
      p.eleveId,
      (submissionsCountByStudent.get(p.eleveId) ?? 0) + 1
    );
  }

  const buckets = new Map<string, Student[]>();
  for (const student of students) {
    const key = buildDuplicateStudentKey(student);
    const list = buckets.get(key);
    if (list) list.push(student);
    else buckets.set(key, [student]);
  }

  const groups: DuplicateStudentGroup[] = [];
  let totalDeletableZeroXpCount = 0;

  for (const [key, list] of buckets.entries()) {
    if (list.length < 2) continue;

    const rawEntries = list.map((student) => {
      const studentResults = resultsByStudent.get(student.id) ?? [];
      const resultsCount = studentResults.length;
      const submissionsCount = submissionsCountByStudent.get(student.id) ?? 0;

      const resultsSum = studentResults.reduce((sum, r) => {
        const s = Number.isFinite(r.score) ? Math.max(0, r.score) : 0;
        return sum + s;
      }, 0);
      const computedXp = Math.round(resultsSum * 10) / 10;
      const storedRaw = Number(student.points ?? 0);
      const storedXp = Number.isFinite(storedRaw) && storedRaw > 0 ? Math.round(storedRaw * 10) / 10 : 0;
      // Protection: if either stored XP or computed results XP is positive, treat as non-zero XP.
      const xp = Math.max(computedXp, storedXp);

      const levelInfo = getRobotixLevel(xp);
      const username = student.username?.trim() || buildStudentUsername(student.nom, student.prenom);
      const registeredAt = student.createdAt || student.derniereActivite || '';

      return {
        student,
        username,
        xp,
        levelInfo,
        resultsCount,
        submissionsCount,
        registeredAt,
      };
    });

    rawEntries.sort((a, b) => {
      if (b.xp !== a.xp) return b.xp - a.xp;
      if (b.resultsCount !== a.resultsCount) return b.resultsCount - a.resultsCount;
      if (b.submissionsCount !== a.submissionsCount) return b.submissionsCount - a.submissionsCount;
      if (a.registeredAt !== b.registeredAt) {
        return a.registeredAt.localeCompare(b.registeredAt);
      }
      return a.student.id.localeCompare(b.student.id);
    });

    const maxXp = rawEntries[0]?.xp ?? 0;
    let deletableCount = 0;

    const entries: DuplicateStudentEntry[] = rawEntries.map((item) => {
      const isTopXp = maxXp > 0 && item.xp === maxXp;
      const isActiveAccount =
        item.xp > 0 || item.resultsCount > 0 || item.submissionsCount > 0;
      const canDelete = !isActiveAccount && !isTopXp;
      if (canDelete) deletableCount += 1;
      return {
        ...item,
        isTopXp,
        isActiveAccount,
        canDelete,
      };
    });

    totalDeletableZeroXpCount += deletableCount;
    const sample = rawEntries[0].student;
    const displayName = `${sample.nom.trim()} ${sample.prenom.trim()}`.trim();

    groups.push({
      key,
      displayName,
      classe: sample.classe,
      maxXp,
      entries,
      deletableCount,
    });
  }

  groups.sort((a, b) => {
    if (b.deletableCount !== a.deletableCount) return b.deletableCount - a.deletableCount;
    if (b.entries.length !== a.entries.length) return b.entries.length - a.entries.length;
    return a.displayName.localeCompare(b.displayName, 'fr', { sensitivity: 'base' });
  });

  return {
    groups,
    totalDuplicateGroups: groups.length,
    totalDeletableZeroXpCount,
  };
}

export function formatDuplicatesSummaryLabel(
  totalGroups: number,
  totalDeletable: number
): string {
  const groupLabel = `${totalGroups} ${totalGroups > 1 ? 'groupes' : 'groupe'} en doublon`;
  const accountLabel = `${totalDeletable} ${totalDeletable > 1 ? 'comptes' : 'compte'} à 0 XP à supprimer`;
  return `${groupLabel} - ${accountLabel}`;
}
