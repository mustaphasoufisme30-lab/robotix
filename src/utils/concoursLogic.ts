import type { NiveauClasse, Result, Student } from '../types';
import { CLASSES, formatFrenchNumber } from './robotixLogic';

export interface ConcoursRankedStudent {
  rank: number;
  student: Student;
  points: number;
  formattedPoints: string;
  hasScore: boolean;
}

export interface ConcoursClassLeaderboard {
  classe: NiveauClasse;
  top3: ConcoursRankedStudent[];
  allRanked: ConcoursRankedStudent[];
  scoredStudentsCount: number;
  totalStudents: number;
}

/**
 * Normalise n'importe quelle variante de nom de classe ("Cp", "cm2", "6éme", "6eme", etc.)
 * vers la liste canonique ['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6ème'].
 */
export function normalizeConcoursClassKey(rawClasse: unknown): NiveauClasse | null {
  const cleaned = String(rawClasse ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');

  switch (cleaned) {
    case 'cp':
      return 'CP';
    case 'ce1':
      return 'CE1';
    case 'ce2':
      return 'CE2';
    case 'cm1':
      return 'CM1';
    case 'cm2':
      return 'CM2';
    case '6eme':
    case '6e':
    case '6':
      return '6ème';
    default:
      return null;
  }
}

/**
 * Retourne les points existants de l'élève :
 * - Si des notes existent dans `results`, recalcule la somme exacte en temps réel
 *   (identique à `computeStudentStatsAndBadges` pour rester immédiatement à jour
 *   dès qu'une note est ajoutée/modifiée/supprimée).
 * - Sinon, utilise directement le champ `student.points` déjà stocké dans Firestore.
 */
export function resolveStudentConcoursPoints(
  student: Student,
  results: Result[] = []
): number {
  const studentResults = results.filter((r) => r.studentId === student.id);
  if (studentResults.length > 0) {
    const rawSum = studentResults.reduce((acc, r) => {
      const score = Number.isFinite(r.score) ? Math.max(0, r.score) : 0;
      return acc + score;
    }, 0);
    return Math.round(rawSum * 10) / 10;
  }

  const rawPoints = Number(student.points ?? 0);
  if (!Number.isFinite(rawPoints) || rawPoints <= 0) {
    return 0;
  }
  return Math.round(rawPoints * 10) / 10;
}

export function formatConcoursStudentFullName(student: Pick<Student, 'nom' | 'prenom'>): string {
  const nom = String(student.nom ?? '').trim();
  const prenom = String(student.prenom ?? '').trim();
  return [nom, prenom].filter(Boolean).join(' ') || 'Élève';
}

export function getPodiumMedalEmoji(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return '';
}

/**
 * Construit le classement complet et le podium Top 3 pour chacune des 6 classes
 * (CP, CE1, CE2, CM1, CM2, 6ème) :
 * - N'inclut sur le podium Top 3 QUE les élèves avec points > 0.
 * - Dans `allRanked`, place d'abord les élèves avec points > 0 (triés décroissant),
 *   puis ceux avec 0 pt en bas (`hasScore: false`).
 */
export function buildConcoursClassLeaderboards(
  students: Student[],
  results: Result[] = []
): ConcoursClassLeaderboard[] {
  const grouped = new Map<NiveauClasse, Array<{ student: Student; points: number }>>();
  for (const cls of CLASSES) {
    grouped.set(cls, []);
  }

  for (const student of students) {
    const cls = normalizeConcoursClassKey(student.classe);
    if (!cls) continue;
    const points = resolveStudentConcoursPoints(student, results);
    grouped.get(cls)?.push({ student, points });
  }

  return CLASSES.map((classe) => {
    const entries = grouped.get(classe) ?? [];

    const scoredEntries = entries
      .filter((entry) => entry.points > 0)
      .sort((a, b) => {
        if (b.points !== a.points) {
          return b.points - a.points;
        }
        const nameA = formatConcoursStudentFullName(a.student);
        const nameB = formatConcoursStudentFullName(b.student);
        return nameA.localeCompare(nameB, 'fr', { sensitivity: 'base' });
      });

    const unscoredEntries = entries
      .filter((entry) => entry.points <= 0)
      .sort((a, b) => {
        const nameA = formatConcoursStudentFullName(a.student);
        const nameB = formatConcoursStudentFullName(b.student);
        return nameA.localeCompare(nameB, 'fr', { sensitivity: 'base' });
      });

    const scoredRanked: ConcoursRankedStudent[] = scoredEntries.map((entry, idx) => ({
      rank: idx + 1,
      student: entry.student,
      points: entry.points,
      formattedPoints: formatFrenchNumber(entry.points),
      hasScore: true,
    }));

    const unscoredRanked: ConcoursRankedStudent[] = unscoredEntries.map((entry) => ({
      rank: 0,
      student: entry.student,
      points: 0,
      formattedPoints: '0',
      hasScore: false,
    }));

    const allRanked = [...scoredRanked, ...unscoredRanked];

    return {
      classe,
      top3: scoredRanked.slice(0, 3),
      allRanked,
      scoredStudentsCount: scoredRanked.length,
      totalStudents: allRanked.length,
    };
  });
}
