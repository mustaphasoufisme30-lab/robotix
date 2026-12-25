import type {
  Atelier,
  AvatarKey,
  Exercise,
  ExerciseQuestion,
  GroupeClasse,
  Lesson,
  NiveauClasse,
  Result,
  School,
  ScratchExercise,
  ScratchProject,
  Student,
  StudentRequest,
  TargetGroupe,
} from '../types';

export const CLASSES: NiveauClasse[] = ['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6ème'];
export const GROUPES: GroupeClasse[] = ['Groupe A', 'Groupe B'];
export const TARGET_GROUPES: TargetGroupe[] = ['Tous', 'A', 'B'];

export interface AvatarOption {
  key: AvatarKey;
  emoji: string;
  label: string;
  bgClass: string;
}

export const AVATARS: AvatarOption[] = [
  { key: 'fille', emoji: '👧', label: 'Fille', bgClass: 'bg-rose-50 border-rose-200' },
  { key: 'garcon', emoji: '👦', label: 'Garçon', bgClass: 'bg-blue-50 border-blue-200' },
];

export function getAvatarEmoji(key: string): string {
  return AVATARS.find((a) => a.key === key)?.emoji ?? '👦';
}

export function getAvatarOption(key: string): AvatarOption {
  return AVATARS.find((a) => a.key === key) ?? AVATARS[0];
}

export interface RobotixLevelInfo {
  nom: 'Apprenti' | 'Roboticien' | 'Super Roboticien' | 'Maître Roboticien';
  emoji: string;
  minPoints: number;
  nextThreshold: number | null;
  progressPercent: number;
  pointsToNext: number;
}

export function getRobotixLevel(points: number): RobotixLevelInfo {
  const safePts = Math.max(
    0,
    Number.isFinite(points) ? Math.round(points * 10) / 10 : 0
  );

  if (safePts <= 50) {
    return {
      nom: 'Apprenti',
      emoji: '🌱',
      minPoints: 0,
      nextThreshold: 51,
      progressPercent: Math.min(100, Math.round((safePts / 51) * 100)),
      pointsToNext: Math.max(0, Math.round((51 - safePts) * 10) / 10),
    };
  }
  if (safePts <= 150) {
    const span = 151 - 51;
    return {
      nom: 'Roboticien',
      emoji: '⚡',
      minPoints: 51,
      nextThreshold: 151,
      progressPercent: Math.min(100, Math.round(((safePts - 51) / span) * 100)),
      pointsToNext: Math.max(0, Math.round((151 - safePts) * 10) / 10),
    };
  }
  if (safePts <= 300) {
    const span = 301 - 151;
    return {
      nom: 'Super Roboticien',
      emoji: '🚀',
      minPoints: 151,
      nextThreshold: 301,
      progressPercent: Math.min(100, Math.round(((safePts - 151) / span) * 100)),
      pointsToNext: Math.max(0, Math.round((301 - safePts) * 10) / 10),
    };
  }
  return {
    nom: 'Maître Roboticien',
    emoji: '👑',
    minPoints: 301,
    nextThreshold: null,
    progressPercent: 100,
    pointsToNext: 0,
  };
}

export interface BadgeDefinition {
  id: string;
  nom: string;
  emoji: string;
  description: string;
  condition: string;
  colorClass: string;
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'premier_pas',
    nom: 'Premier Pas',
    emoji: '🚀',
    description: 'Terminer son tout premier exercice ou évaluation sur ROBOTIX',
    condition: '1 exercice ou évaluation réalisé',
    colorClass: 'bg-blue-50 border-blue-300 text-blue-900',
  },
  {
    id: 'badge_or',
    nom: "Médaille d'Or",
    emoji: '🥇',
    description: 'Obtenir 16/20 ou plus à un exercice ou une évaluation',
    condition: 'Note >= 16/20',
    colorClass: 'bg-amber-50 border-amber-300 text-amber-900',
  },
  {
    id: 'badge_argent',
    nom: "Médaille d'Argent",
    emoji: '🥈',
    description: 'Obtenir entre 12/20 et 15,9/20 à un exercice ou une évaluation',
    condition: 'Note entre 12 et 15,9/20',
    colorClass: 'bg-slate-100 border-slate-300 text-slate-900',
  },
  {
    id: 'badge_bronze',
    nom: 'Médaille de Bronze',
    emoji: '🥉',
    description: 'Obtenir entre 8/20 et 11,9/20 à un exercice ou une évaluation',
    condition: 'Note entre 8 et 11,9/20',
    colorClass: 'bg-orange-50 border-orange-300 text-orange-900',
  },
  {
    id: 'score_parfait',
    nom: 'Génie 20/20',
    emoji: '🌟',
    description: 'Réussir un sans-faute de 20/20 !',
    condition: 'Obtenir 20/20',
    colorClass: 'bg-yellow-50 border-yellow-300 text-yellow-900',
  },
  {
    id: 'constructeur',
    nom: "Constructeur d'Atelier",
    emoji: '🔧',
    description: 'Publier un projet dans la galerie Ateliers',
    condition: 'Atelier publié par le Prof',
    colorClass: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  },
  {
    id: 'etoile_semaine',
    nom: 'Projet de la Semaine',
    emoji: '⭐',
    description: 'Avoir un atelier élu Projet de la semaine par le Prof',
    condition: 'Atelier élu Projet de la semaine',
    colorClass: 'bg-rose-50 border-rose-300 text-rose-900',
  },
  {
    id: 'projet_scratch',
    nom: 'Projet Scratch',
    emoji: '🐱',
    description: 'Réaliser un projet Scratch validé par le Professeur',
    condition: 'Projet Scratch validé par le Prof',
    colorClass: 'bg-violet-50 border-violet-300 text-violet-900',
  },
  {
    id: 'niveau_roboticien',
    nom: 'Rang Roboticien',
    emoji: '⚡',
    description: 'Dépasser 50 points cumulés',
    condition: 'Plus de 50 points (> 50 pts)',
    colorClass: 'bg-cyan-50 border-cyan-300 text-cyan-900',
  },
  {
    id: 'niveau_super',
    nom: 'Super Roboticien',
    emoji: '🛸',
    description: 'Dépasser 150 points cumulés',
    condition: 'Plus de 150 points (> 150 pts)',
    colorClass: 'bg-indigo-50 border-indigo-300 text-indigo-900',
  },
  {
    id: 'niveau_maitre',
    nom: 'Maître Roboticien',
    emoji: '👑',
    description: 'Dépasser 300 points cumulés',
    condition: 'Plus de 300 points (> 300 pts)',
    colorClass: 'bg-amber-100 border-amber-400 text-amber-950',
  },
];

export interface DynamicBadgeStatus extends BadgeDefinition {
  unlocked: boolean;
  unlockedAt: string | null;
  lockedReason: string;
}

export interface StudentComputedSummary {
  totalPoints: number;
  gradesCount: number;
  averageSur20: number;
  formattedAverage: string;
  levelInfo: RobotixLevelInfo;
  unlockedBadgeIds: string[];
  unlockedBadges: DynamicBadgeStatus[];
  lockedBadges: DynamicBadgeStatus[];
  badgeStatuses: DynamicBadgeStatus[];
  badgeDates: Record<string, string>;
  sortedResults: Result[];
}

export function formatFrenchNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
  return String(safe).replace('.', ',');
}

export function computeStudentStatsAndBadges(
  student: Student,
  results: Result[],
  ateliers: Atelier[],
  scratchProjects: ScratchProject[],
  nowIso: string = new Date().toISOString()
): StudentComputedSummary {
  const studentResults = results
    .filter((r) => r.studentId === student.id)
    .slice()
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

  const rawSum = studentResults.reduce((acc, r) => {
    const score = Number.isFinite(r.score) ? Math.max(0, r.score) : 0;
    return acc + score;
  }, 0);

  const totalPoints = Math.round(rawSum * 10) / 10;
  const gradesCount = studentResults.length;
  const averageSur20 =
    gradesCount > 0 ? Math.round((rawSum / gradesCount) * 10) / 10 : 0;
  const formattedAverage =
    gradesCount > 0 ? `${formatFrenchNumber(averageSur20)}/20` : '0/20';

  const levelInfo = getRobotixLevel(totalPoints);

  const studentPublishedAteliers = ateliers.filter(
    (a) => a.studentId === student.id && a.statut === 'publie'
  );
  const studentFeaturedAteliers = studentPublishedAteliers.filter((a) =>
    Boolean(a.projetSemaine)
  );
  const studentScratchProjects = scratchProjects.filter(
    (p) => p.eleveId === student.id
  );
  const validatedScratchProjects = studentScratchProjects.filter(
    (p) => p.statutEvaluation === 'bravo'
  );
  const pendingScratchProjects = studentScratchProjects.filter(
    (p) => !p.statutEvaluation
  );

  const earliestDateFromResults = (predicate: (r: Result) => boolean): string | null => {
    const matches = studentResults
      .filter(predicate)
      .map((r) => r.date)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    return matches[0] ?? null;
  };

  const existingDates = student.badgeDates ?? {};

  const evaluateBadge = (
    def: BadgeDefinition
  ): { unlocked: boolean; dateCandidate: string | null; lockedReason: string } => {
    switch (def.id) {
      case 'premier_pas': {
        const unlocked = gradesCount > 0;
        return {
          unlocked,
          dateCandidate: unlocked
            ? existingDates[def.id] ||
              earliestDateFromResults(() => true) ||
              nowIso
            : null,
          lockedReason: 'Termine un premier exercice ou une évaluation',
        };
      }
      case 'badge_or': {
        const unlocked = studentResults.some((r) => (Number(r.score) || 0) >= 16);
        return {
          unlocked,
          dateCandidate: unlocked
            ? existingDates[def.id] ||
              earliestDateFromResults((r) => (Number(r.score) || 0) >= 16) ||
              nowIso
            : null,
          lockedReason: 'Obtiens au moins 16/20 à une activité',
        };
      }
      case 'badge_argent': {
        const unlocked = studentResults.some((r) => {
          const s = Number(r.score) || 0;
          return s >= 12 && s < 16;
        });
        return {
          unlocked,
          dateCandidate: unlocked
            ? existingDates[def.id] ||
              earliestDateFromResults((r) => {
                const s = Number(r.score) || 0;
                return s >= 12 && s < 16;
              }) ||
              nowIso
            : null,
          lockedReason: 'Obtiens une note entre 12 et 15,9/20',
        };
      }
      case 'badge_bronze': {
        const unlocked = studentResults.some((r) => {
          const s = Number(r.score) || 0;
          return s >= 8 && s < 12;
        });
        return {
          unlocked,
          dateCandidate: unlocked
            ? existingDates[def.id] ||
              earliestDateFromResults((r) => {
                const s = Number(r.score) || 0;
                return s >= 8 && s < 12;
              }) ||
              nowIso
            : null,
          lockedReason: 'Obtiens une note entre 8 et 11,9/20',
        };
      }
      case 'score_parfait': {
        const unlocked = studentResults.some((r) => (Number(r.score) || 0) >= 20);
        return {
          unlocked,
          dateCandidate: unlocked
            ? existingDates[def.id] ||
              earliestDateFromResults((r) => (Number(r.score) || 0) >= 20) ||
              nowIso
            : null,
          lockedReason: 'Obtiens un 20/20 parfait',
        };
      }
      case 'constructeur': {
        const unlocked = studentPublishedAteliers.length > 0;
        const earliestAtelier = studentPublishedAteliers
          .map((a) => a.createdAt ?? '')
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b))[0];
        return {
          unlocked,
          dateCandidate: unlocked
            ? existingDates[def.id] || earliestAtelier || nowIso
            : null,
          lockedReason: 'Publie un atelier validé par le Prof',
        };
      }
      case 'etoile_semaine': {
        const unlocked = studentFeaturedAteliers.length > 0;
        const earliestFeatured = studentFeaturedAteliers
          .map((a) => a.createdAt ?? '')
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b))[0];
        return {
          unlocked,
          dateCandidate: unlocked
            ? existingDates[def.id] || earliestFeatured || nowIso
            : null,
          lockedReason: 'Atelier élu Projet de la semaine requis',
        };
      }
      case 'projet_scratch': {
        if (validatedScratchProjects.length > 0) {
          const earliestScratch = validatedScratchProjects
            .map((p) => p.dateCreation ?? '')
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b))[0];
          return {
            unlocked: true,
            dateCandidate: existingDates[def.id] || earliestScratch || nowIso,
            lockedReason: '',
          };
        }
        if (studentScratchProjects.length === 0) {
          return {
            unlocked: false,
            dateCandidate: null,
            lockedReason: 'Projet non réalisé',
          };
        }
        if (pendingScratchProjects.length > 0) {
          return {
            unlocked: false,
            dateCandidate: null,
            lockedReason: 'En attente de validation du professeur',
          };
        }
        return {
          unlocked: false,
          dateCandidate: null,
          lockedReason: 'Projet refusé : à refaire pour débloquer',
        };
      }
      case 'niveau_roboticien': {
        const unlocked = totalPoints > 50;
        return {
          unlocked,
          dateCandidate: unlocked ? existingDates[def.id] || nowIso : null,
          lockedReason: 'Atteindre plus de 50 points cumulés',
        };
      }
      case 'niveau_super': {
        const unlocked = totalPoints > 150;
        return {
          unlocked,
          dateCandidate: unlocked ? existingDates[def.id] || nowIso : null,
          lockedReason: 'Atteindre plus de 150 points cumulés',
        };
      }
      case 'niveau_maitre': {
        const unlocked = totalPoints > 300;
        return {
          unlocked,
          dateCandidate: unlocked ? existingDates[def.id] || nowIso : null,
          lockedReason: 'Atteindre plus de 300 points cumulés',
        };
      }
      default:
        return {
          unlocked: false,
          dateCandidate: null,
          lockedReason: def.condition,
        };
    }
  };

  const badgeStatuses: DynamicBadgeStatus[] = [];
  const badgeDates: Record<string, string> = {};
  const unlockedBadgeIds: string[] = [];

  for (const def of BADGE_CATALOG) {
    const res = evaluateBadge(def);
    if (res.unlocked && res.dateCandidate) {
      unlockedBadgeIds.push(def.id);
      badgeDates[def.id] = res.dateCandidate;
    }
    badgeStatuses.push({
      ...def,
      unlocked: res.unlocked,
      unlockedAt: res.unlocked ? res.dateCandidate : null,
      lockedReason: res.lockedReason,
    });
  }

  const unlockedBadges = badgeStatuses.filter((b) => b.unlocked);
  const lockedBadges = badgeStatuses.filter((b) => !b.unlocked);

  return {
    totalPoints,
    gradesCount,
    averageSur20,
    formattedAverage,
    levelInfo,
    unlockedBadgeIds,
    unlockedBadges,
    lockedBadges,
    badgeStatuses,
    badgeDates,
    sortedResults: studentResults,
  };
}

export function normalizeAnswerText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function isAnswerCorrect(question: ExerciseQuestion, studentAnswer: string): boolean {
  if (!studentAnswer || !studentAnswer.trim()) return false;
  return normalizeAnswerText(studentAnswer) === normalizeAnswerText(question.bonneReponse);
}

export interface QuizOutcome {
  rawPoints: number;
  maxPoints: number;
  scoreSur20: number;
  correctCount: number;
  totalQuestions: number;
  medalBadgeId: 'badge_or' | 'badge_argent' | 'badge_bronze' | null;
  medalLabel: string;
  medalEmoji: string;
  earnedXp: number;
  unlockedBadgeIds: string[];
}

export function evaluateQuiz(
  questions: ExerciseQuestion[],
  answers: Record<string, string>
): QuizOutcome {
  const totalQuestions = questions.length;
  if (totalQuestions === 0) {
    return {
      rawPoints: 0,
      maxPoints: 20,
      scoreSur20: 0,
      correctCount: 0,
      totalQuestions: 0,
      medalBadgeId: null,
      medalLabel: 'Continue tes efforts !',
      medalEmoji: '💪',
      earnedXp: 0,
      unlockedBadgeIds: [],
    };
  }

  let rawPoints = 0;
  let maxPoints = 0;
  let correctCount = 0;

  for (const q of questions) {
    const pts = Number.isFinite(q.points) && q.points > 0 ? q.points : 1;
    maxPoints += pts;
    const ans = answers[q.id] ?? '';
    if (isAnswerCorrect(q, ans)) {
      rawPoints += pts;
      correctCount += 1;
    }
  }

  const scoreSur20 = maxPoints > 0 ? Math.round((rawPoints / maxPoints) * 20 * 10) / 10 : 0;

  let medalBadgeId: 'badge_or' | 'badge_argent' | 'badge_bronze' | null = null;
  let medalLabel = 'Continue comme ça !';
  let medalEmoji = '💪';

  if (scoreSur20 >= 16) {
    medalBadgeId = 'badge_or';
    medalLabel = "Badge Or — Bravo Champion !";
    medalEmoji = '🥇';
  } else if (scoreSur20 >= 12) {
    medalBadgeId = 'badge_argent';
    medalLabel = "Badge Argent — Très bon travail !";
    medalEmoji = '🥈';
  } else if (scoreSur20 >= 8) {
    medalBadgeId = 'badge_bronze';
    medalLabel = "Badge Bronze — Bien joué !";
    medalEmoji = '🥉';
  }

  const earnedXp = scoreSur20;
  const unlockedBadgeIds: string[] = ['premier_pas'];
  if (medalBadgeId) unlockedBadgeIds.push(medalBadgeId);
  if (scoreSur20 >= 20) unlockedBadgeIds.push('score_parfait');

  return {
    rawPoints: Math.round(rawPoints * 10) / 10,
    maxPoints: Math.round(maxPoints * 10) / 10,
    scoreSur20,
    correctCount,
    totalQuestions,
    medalBadgeId,
    medalLabel,
    medalEmoji,
    earnedXp,
    unlockedBadgeIds,
  };
}

export function mergeStudentBadges(
  existingBadges: string[],
  newBadges: string[],
  newTotalPoints: number
): string[] {
  const set = new Set<string>(existingBadges);
  for (const b of newBadges) {
    if (b) set.add(b);
  }
  if (newTotalPoints > 50) set.add('niveau_roboticien');
  if (newTotalPoints > 150) set.add('niveau_super');
  if (newTotalPoints > 300) set.add('niveau_maitre');
  return Array.from(set);
}

export function normalizeQuestionPointsTo20(questions: ExerciseQuestion[]): ExerciseQuestion[] {
  if (questions.length === 0) return [];
  const base = Math.floor((20 / questions.length) * 10) / 10;
  let sum = 0;
  return questions.map((q, idx) => {
    if (idx === questions.length - 1) {
      const remainder = Math.round((20 - sum) * 10) / 10;
      return { ...q, points: Math.max(0.5, remainder) };
    }
    const pts = Math.max(0.5, base);
    sum = Math.round((sum + pts) * 10) / 10;
    return { ...q, points: pts };
  });
}

export function verifySchoolCode(inputCode: string, schools: School[]): School | null {
  const normalized = inputCode.trim().toUpperCase();
  if (!normalized) return null;
  return schools.find((s) => s.codeEcole.trim().toUpperCase() === normalized) ?? null;
}

export function findStudentByNomPrenom(
  nom: string,
  prenom: string,
  students: Student[]
): Student | null {
  const targetNom = normalizeAnswerText(nom);
  const targetPrenom = normalizeAnswerText(prenom);
  if (!targetNom || !targetPrenom) return null;

  const inputNormal = normalizeAnswerText(`${targetNom} ${targetPrenom}`);
  const inputReversed = normalizeAnswerText(`${targetPrenom} ${targetNom}`);

  return (
    students.find((s) => {
      const sNom = normalizeAnswerText(s.nom);
      const sPrenom = normalizeAnswerText(s.prenom);
      if (!sNom && !sPrenom) return false;

      // Correspondance directe (Nom + Prénom) ou inversée (Prénom + Nom)
      if (
        (sNom === targetNom && sPrenom === targetPrenom) ||
        (sNom === targetPrenom && sPrenom === targetNom)
      ) {
        return true;
      }

      // Correspondance sur le nom complet (ex: noms composés saisis différemment)
      const fullNormal = normalizeAnswerText(`${sNom} ${sPrenom}`);
      const fullReversed = normalizeAnswerText(`${sPrenom} ${sNom}`);
      return (
        fullNormal === inputNormal ||
        fullNormal === inputReversed ||
        fullReversed === inputNormal ||
        fullReversed === inputReversed
      );
    }) ?? null
  );
}

export function normaliserClasse(texte?: string | null): string {
  const cleaned = (texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim();

  if (!cleaned) return '';

  const aliases: Record<string, string> = {
    '6E': '6EME',
    '6EME': '6EME',
    '6': '6EME',
    SIXIEME: '6EME',
    '5E': '5EME',
    '5EME': '5EME',
    CINQUIEME: '5EME',
    '4E': '4EME',
    '4EME': '4EME',
    QUATRIEME: '4EME',
    '3E': '3EME',
    '3EME': '3EME',
    TROISIEME: '3EME',
    CP: 'CP',
    CE1: 'CE1',
    CE2: 'CE2',
    CM1: 'CM1',
    CM2: 'CM2',
  };

  return aliases[cleaned] ?? cleaned;
}

export function normaliserCodeEcole(texte?: string | null): string {
  return (texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
}

export function normaliserGroupe(texte?: string | null): string {
  const cleaned = (texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();

  if (!cleaned) return '';
  if (cleaned === 'TOUS' || cleaned === 'TOUS LES GROUPES' || cleaned === 'ALL') {
    return 'TOUS';
  }
  if (cleaned === 'A' || cleaned === 'GROUPE A' || cleaned === 'GROUPEA') return 'A';
  if (cleaned === 'B' || cleaned === 'GROUPE B' || cleaned === 'GROUPEB') return 'B';
  return cleaned.replace(/^GROUPE\s*/, '');
}

export function normalizeTargetGroup(raw?: string | null): TargetGroupe {
  const clean = normaliserGroupe(raw);
  if (clean === 'A') return 'A';
  if (clean === 'B') return 'B';
  return 'Tous';
}

export function formatTargetGroupLabel(groupe: TargetGroupe): string {
  if (groupe === 'A') return 'Groupe A';
  if (groupe === 'B') return 'Groupe B';
  return 'Tous les groupes';
}

function codesEcoleMatch(
  itemCode?: string | null,
  studentCode?: string | null,
  fallbackSchoolCode?: string | null
): boolean {
  const effectiveItem = normaliserCodeEcole(itemCode || fallbackSchoolCode);
  const effectiveStudent = normaliserCodeEcole(studentCode || fallbackSchoolCode);
  if (!effectiveStudent || !effectiveItem) return false;
  return effectiveItem === effectiveStudent;
}

function groupesMatch(itemGroupe?: string | null, studentGroupe?: string | null): boolean {
  const normItem = normaliserGroupe(itemGroupe);
  const normStudent = normaliserGroupe(studentGroupe);
  return (
    normItem === 'TOUS' ||
    normItem === '' ||
    normStudent === '' ||
    normItem === normStudent
  );
}

export function isLessonHiddenFromStudents(lesson: Pick<Lesson, 'masquee'>): boolean {
  return lesson.masquee === true;
}

export function filterVisibleLessonsForStudent(lessons: Lesson[]): Lesson[] {
  return lessons.filter((l) => !isLessonHiddenFromStudents(l));
}

export function isLessonVisibleForStudent(
  lesson: Lesson,
  student: Student,
  fallbackSchoolCode?: string | null
): boolean {
  if (isLessonHiddenFromStudents(lesson)) {
    return false;
  }

  if (!codesEcoleMatch(lesson.codeEcole, student.codeEcole, fallbackSchoolCode)) {
    return false;
  }

  const lessonClasse = normaliserClasse(lesson.classe || lesson.niveau);
  const studentClasse = normaliserClasse(student.classe);
  if (!lessonClasse || !studentClasse || lessonClasse !== studentClasse) {
    return false;
  }

  return groupesMatch(lesson.groupe, student.groupe);
}

export function filterLessonsForStudent(
  lessons: Lesson[],
  student: Student,
  fallbackSchoolCode?: string | null,
  searchQuery?: string
): Lesson[] {
  const authorized = lessons.filter((l) =>
    isLessonVisibleForStudent(l, student, fallbackSchoolCode)
  );
  const normalizedQuery = normalizeAnswerText(searchQuery ?? '');
  if (!normalizedQuery) return authorized;
  return authorized.filter((l) => {
    const haystack = normalizeAnswerText(`${l.titre} ${l.resume} ${l.contenu}`);
    return haystack.includes(normalizedQuery);
  });
}

export function isExerciseVisibleForStudent(
  exercise: Exercise | undefined,
  parentLesson: Lesson,
  student: Student,
  fallbackSchoolCode?: string | null
): boolean {
  if (!exercise) return false;
  if (!isLessonVisibleForStudent(parentLesson, student, fallbackSchoolCode)) {
    return false;
  }

  const effectiveCode = exercise.codeEcole || parentLesson.codeEcole;
  if (!codesEcoleMatch(effectiveCode, student.codeEcole, fallbackSchoolCode)) {
    return false;
  }

  const effectiveClasse = normaliserClasse(
    exercise.classe || parentLesson.classe || parentLesson.niveau
  );
  const studentClasse = normaliserClasse(student.classe);
  if (!effectiveClasse || !studentClasse || effectiveClasse !== studentClasse) {
    return false;
  }

  return groupesMatch(exercise.groupe || parentLesson.groupe, student.groupe);
}

export function filterResultsForProf(
  results: Result[],
  students: Student[],
  filterClasse: 'Toutes' | NiveauClasse,
  filterGroupe: 'Tous' | GroupeClasse,
  filterType: 'tous' | 'evaluation' | 'exercice' = 'tous'
): Result[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  return results.filter((r) => {
    const st = studentMap.get(r.studentId);
    const classe = r.classe ?? st?.classe;
    const groupe = r.groupe ?? st?.groupe;

    if (filterClasse !== 'Toutes' && classe !== filterClasse) return false;
    if (filterGroupe !== 'Tous' && groupe !== filterGroupe) return false;
    if (filterType !== 'tous' && (r.type ?? 'exercice') !== filterType) return false;
    return true;
  });
}

export interface DashboardStats {
  totalEleves: number;
  totalAteliersPublies: number;
  totalAteliersEnAttente: number;
  moyenneScores: number;
  completedByStudent: Record<string, number>;
  avgByStudent: Record<string, number>;
}

export function computeDashboardStats(
  students: Student[],
  ateliers: Atelier[],
  results: Result[]
): DashboardStats {
  const totalEleves = students.length;
  const totalAteliersPublies = ateliers.filter((a) => a.statut === 'publie').length;
  const totalAteliersEnAttente = ateliers.filter((a) => a.statut === 'en_attente').length;

  const completedByStudent: Record<string, number> = {};
  const sumByStudent: Record<string, number> = {};

  let totalScoreSum = 0;
  for (const r of results) {
    const score = Number.isFinite(r.score) ? r.score : 0;
    totalScoreSum += score;
    completedByStudent[r.studentId] = (completedByStudent[r.studentId] ?? 0) + 1;
    sumByStudent[r.studentId] = (sumByStudent[r.studentId] ?? 0) + score;
  }

  const avgByStudent: Record<string, number> = {};
  for (const [sid, count] of Object.entries(completedByStudent)) {
    avgByStudent[sid] = Math.round((sumByStudent[sid] / count) * 10) / 10;
  }

  const moyenneScores =
    results.length > 0 ? Math.round((totalScoreSum / results.length) * 10) / 10 : 0;

  return {
    totalEleves,
    totalAteliersPublies,
    totalAteliersEnAttente,
    moyenneScores,
    completedByStudent,
    avgByStudent,
  };
}

export function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function validateProjectFileSize(
  sizeBytes: number,
  hasBase64Photo: boolean
): { ok: boolean; sizeKb: number; maxKb: number; error?: string } {
  const sizeKb = Math.max(1, Math.round(sizeBytes / 1024));
  const maxKb = hasBase64Photo ? 480 : 650;
  if (sizeBytes > maxKb * 1024) {
    return {
      ok: false,
      sizeKb,
      maxKb,
      error: `Ce fichier pèse ${sizeKb} Ko (limite Firestore gratuite : ${maxKb} Ko). Choisis un fichier plus léger !`,
    };
  }
  return { ok: true, sizeKb, maxKb };
}

export function generateUid(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const SCRATCH_EDITOR_EMBED_URL = 'https://sheeptester.github.io/scratch-gui/';

export const MAX_SB3_FILE_BYTES = 680 * 1024;

/**
 * Valide qu'un fichier envoyé par l'élève est bien un fichier .sb3 TurboWarp
 * et qu'il respecte la taille maximale Firestore.
 */
export function validateSb3File(
  fileName: string,
  fileSizeBytes: number
): { ok: true; fileName: string; sizeKb: number } | { ok: false; error: string } {
  const cleanName = String(fileName ?? '').trim();
  if (!cleanName || !cleanName.toLowerCase().endsWith('.sb3')) {
    return { ok: false, error: 'Choisis un fichier .sb3 de TurboWarp' };
  }
  if (!Number.isFinite(fileSizeBytes) || fileSizeBytes <= 0) {
    return { ok: false, error: 'Le fichier .sb3 sélectionné est vide.' };
  }
  const sizeKb = Math.max(1, Math.round(fileSizeBytes / 1024));
  if (fileSizeBytes > MAX_SB3_FILE_BYTES) {
    return {
      ok: false,
      error: `Ce fichier .sb3 pèse ${sizeKb} Ko (limite : 680 Ko). Essaie de réduire les images ou sons dans TurboWarp.`,
    };
  }
  return { ok: true, fileName: cleanName, sizeKb };
}

/**
 * Déduit un titre lisible depuis un nom de fichier .sb3 (ex : "mon-projet.sb3" -> "mon-projet").
 */
export function deriveProjectTitleFromSb3Filename(fileName: string): string {
  const clean = String(fileName ?? '').trim().replace(/\.sb3$/i, '').trim();
  return clean || 'Mon projet TurboWarp';
}

export function isScratchExerciseVisibleForStudent(
  exercise: ScratchExercise,
  student: Student,
  fallbackSchoolCode?: string | null
): boolean {
  if (!codesEcoleMatch(exercise.codeEcole, student.codeEcole, fallbackSchoolCode)) {
    return false;
  }
  const exClasse = normaliserClasse(exercise.classe);
  const stClasse = normaliserClasse(student.classe);
  if (!exClasse || !stClasse || exClasse !== stClasse) {
    return false;
  }
  return groupesMatch(exercise.groupe, student.groupe);
}

export function filterScratchExercisesForStudent(
  exercises: ScratchExercise[],
  student: Student,
  fallbackSchoolCode?: string | null
): ScratchExercise[] {
  return exercises.filter((ex) =>
    isScratchExerciseVisibleForStudent(ex, student, fallbackSchoolCode)
  );
}

export function filterScratchProjectsForProf(
  projects: ScratchProject[],
  schoolCode: string | null | undefined,
  filterClasse: 'Toutes' | NiveauClasse
): ScratchProject[] {
  const normalizedSchool = normaliserCodeEcole(schoolCode);
  return projects.filter((proj) => {
    const projSchool = normaliserCodeEcole(proj.codeEcole);
    if (normalizedSchool && projSchool && projSchool !== normalizedSchool) {
      return false;
    }
    if (
      filterClasse !== 'Toutes' &&
      normaliserClasse(proj.classe) !== normaliserClasse(filterClasse)
    ) {
      return false;
    }
    return true;
  });
}

export interface FirebaseConfigShape {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
}

export function validateFirebaseConfig(
  config: FirebaseConfigShape
): { ok: true } | { ok: false; reason: string } {
  const apiKey = String(config.apiKey ?? '').trim();
  const authDomain = String(config.authDomain ?? '').trim();
  const projectId = String(config.projectId ?? '').trim();
  const appId = String(config.appId ?? '').trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return {
      ok: false,
      reason:
        'Configuration Firebase incomplète (apiKey, authDomain, projectId ou appId manquant).',
    };
  }
  if (!apiKey.startsWith('AIza') || apiKey.length < 25) {
    return {
      ok: false,
      reason: 'Clé API Firebase invalide (vérifie apiKey dans la configuration du projet).',
    };
  }
  if (/^https?:\/\//i.test(authDomain) || authDomain.includes('/')) {
    return {
      ok: false,
      reason:
        `authDomain Firebase invalide (« ${authDomain} ») : il doit contenir uniquement le nom de domaine sans https:// ni barre oblique.`,
    };
  }
  const expectedFirebaseDomains = [
    `${projectId}.firebaseapp.com`,
    `${projectId}.web.app`,
  ];
  const isFirebaseHostingDomain =
    authDomain.endsWith('.firebaseapp.com') || authDomain.endsWith('.web.app');
  if (isFirebaseHostingDomain && !expectedFirebaseDomains.includes(authDomain)) {
    return {
      ok: false,
      reason:
        `Incohérence Firebase : authDomain (${authDomain}) ne correspond pas au projectId (${projectId}).`,
    };
  }
  return { ok: true };
}

export function isMobileOrInAppBrowser(userAgent?: string | null): boolean {
  const ua = String(userAgent ?? '').toLowerCase();
  if (!ua) return false;
  return /android|iphone|ipad|ipod|mobile|wv\b|fban|fbav|instagram|whatsapp|line\//i.test(ua);
}

export function isPopupBlockedAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { code?: unknown; message?: unknown };
  const code = typeof errObj.code === 'string' ? errObj.code.toLowerCase() : '';
  const message = typeof errObj.message === 'string' ? errObj.message.toLowerCase() : '';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  ) {
    return false;
  }

  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return true;
  }

  return (
    message.includes('popup-blocked') ||
    message.includes('popup blocked') ||
    message.includes('blocked a frame') ||
    message.includes('unable to establish a connection with the popup')
  );
}

export function shouldFallbackToRedirectAuth(
  error: unknown,
  options: {
    inIframe?: boolean;
    isMobile?: boolean;
    redirectAlreadyAttempted?: boolean;
  } = {}
): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { code?: unknown };
  const code = typeof errObj.code === 'string' ? errObj.code.toLowerCase() : '';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/unauthorized-domain' ||
    code === 'auth/operation-not-allowed'
  ) {
    return false;
  }

  if (options.redirectAlreadyAttempted) {
    return false;
  }

  if (isPopupBlockedAuthError(error)) {
    return true;
  }

  if (options.inIframe) {
    return true;
  }

  if (options.isMobile && code === 'auth/internal-error') {
    return true;
  }

  return false;
}

export function assertProfAuthForWrite(
  currentUser: { uid: string; email?: string | null; emailVerified?: boolean } | null | undefined,
  operation?: string
): { uid: string; email: string } {
  if (!currentUser || !currentUser.uid) {
    const label = operation ? ` (${operation})` : '';
    throw new Error(
      `Authentification Professeur requise${label} : connectez-vous avec Google avant d'enregistrer dans Firestore.`
    );
  }
  const isPinnedAdmin =
    currentUser.uid === '8mDHopSmlbbjy9hb6sWzVdhXWDb2' &&
    String(currentUser.email ?? '').trim().toLowerCase() === 'mustaphasoufisme@gmail.com';
  if (!isPinnedAdmin && currentUser.emailVerified === false) {
    const label = operation ? ` (${operation})` : '';
    throw new Error(
      `Authentification Professeur requise${label} : adresse e-mail Google non vérifiée.`
    );
  }
  return {
    uid: currentUser.uid,
    email: currentUser.email ?? '',
  };
}

export interface FirebaseAuthErrorContext {
  currentHostname?: string;
  authDomain?: string;
  projectId?: string;
  isRedirectContext?: boolean;
}

export function formatFirebaseAuthError(
  error: unknown,
  context: FirebaseAuthErrorContext = {}
): string {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    code?: unknown;
    message?: unknown;
  };
  const code = typeof errObj.code === 'string' ? errObj.code : '';
  const rawMessage =
    typeof errObj.message === 'string'
      ? errObj.message
      : error instanceof Error
        ? error.message
        : String(error ?? '');

  const host = String(context.currentHostname ?? '').trim();
  const domainHint = host ? ` (${host})` : '';
  const projectHint = String(context.projectId ?? '').trim();
  const authDomainHint = String(context.authDomain ?? '').trim();

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'La fenêtre de connexion Google a été fermée avant la fin.';
    case 'auth/cancelled-popup-request':
      return 'Une tentative de connexion Google est déjà en cours. Patiente un instant ou réessaie.';
    case 'auth/popup-blocked':
      return 'La fenêtre pop-up Google a été bloquée par le navigateur. Autorise les pop-ups ou utilise la connexion par redirection.';
    case 'auth/unauthorized-domain':
      return `Ce domaine${domainHint} n'est pas encore autorisé dans Firebase Authentication (Console Firebase → Authentication → Settings → Authorized domains).`;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou mot de passe incorrect.';
    case 'auth/invalid-email':
      return "L'adresse e-mail saisie n'est pas valide.";
    case 'auth/user-disabled':
      return 'Ce compte professeur est désactivé dans Firebase Authentication.';
    case 'auth/missing-password':
      return 'Veuillez saisir votre mot de passe.';
    case 'auth/operation-not-allowed':
      return "La méthode de connexion demandée (E-mail / Mot de passe ou Google) n'est pas activée dans Firebase Authentication (Sign-in method).";
    case 'auth/network-request-failed':
      return 'Erreur réseau lors de la connexion. Vérifie ta connexion Internet ou désactive un bloqueur de scripts.';
    case 'auth/web-storage-unsupported':
      return 'Les cookies ou le stockage local du navigateur sont désactivés (mode privé strict). Active les cookies pour te connecter.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives de connexion détectées. Patiente quelques minutes avant de réessayer.';
    case 'auth/app-not-authorized':
    case 'auth/invalid-api-key':
      return `Configuration OAuth/API Firebase refusée pour ce projet${projectHint ? ` (${projectHint})` : ''}. Vérifie la clé API et les restrictions HTTP dans Google Cloud.`;
    case 'auth/account-exists-with-different-credential':
      return 'Ce compte existe déjà avec une autre méthode de connexion. Utilise le compte Google associé.';
    case 'auth/redirect-cancelled-by-user':
      return 'La redirection de connexion Google a été annulée avant la fin.';
    case 'auth/missing-or-invalid-nonce':
      return 'La session OAuth a expiré ou été bloquée pendant la redirection. Relance la connexion Google.';
    case 'auth/internal-error': {
      const domainAdvice = host
        ? `Ajoute « ${host} » aux Domaines autorisés dans Firebase Authentication`
        : 'Vérifie les Domaines autorisés dans Firebase Authentication';
      const oauthAdvice = authDomainHint
        ? `et vérifie que l'URI https://${authDomainHint}/__/auth/handler est autorisée dans Google Cloud OAuth`
        : 'et vérifie le fournisseur Google / OAuth';
      const cspOrCookies = context.isRedirectContext
        ? 'Sur Chrome Android, autorise les cookies tiers ou utilise le bouton de connexion standard (pop-up).'
        : 'Vérifie également que les cookies/pop-ups ne sont pas bloqués et que la politique CSP Vercel autorise apis.google.com et firebaseapp.com.';
      return `Connexion Google bloquée par le navigateur ou la configuration OAuth (code : auth/internal-error). Diagnostic : ${domainAdvice}, ${oauthAdvice}. ${cspOrCookies}`;
    }
    default:
      return rawMessage
        ? `Erreur de connexion Google : ${rawMessage}`
        : 'Impossible de se connecter avec Google. Réessaie.';
  }
}

export function formatFirestoreMutationError(error: unknown, operation?: string): string {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    code?: unknown;
    message?: unknown;
  };
  const code = typeof errObj.code === 'string' ? errObj.code.toLowerCase() : '';
  const msg =
    error instanceof Error
      ? error.message
      : typeof errObj.message === 'string'
        ? errObj.message
        : String(error ?? '');

  if (msg.includes('Authentification Professeur requise')) {
    return msg;
  }

  const actionSuffix = operation ? ` (${operation})` : '';
  if (
    code.includes('permission-denied') ||
    msg.toLowerCase().includes('permission') ||
    msg.toLowerCase().includes('insufficient')
  ) {
    return `Permission Firestore refusée${actionSuffix}. Vérifie que tu es bien connecté avec Google et que les règles Firestore autorisent cette action.`;
  }
  if (code.includes('unauthenticated')) {
    return `Session expirée${actionSuffix}. Reconnecte-toi avec Google pour enregistrer.`;
  }
  if (code.includes('unavailable') || msg.toLowerCase().includes('offline')) {
    return `Connexion Firestore indisponible${actionSuffix}. Vérifie ta connexion Internet et réessaie.`;
  }
  return msg
    ? `Échec de l'opération Firestore${actionSuffix} : ${msg}`
    : `Échec de l'opération Firestore${actionSuffix}. Réessaie.`;
}

function sanitizeCodeToken(value: string, fallback: string): string {
  const cleaned = (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return cleaned || fallback;
}

/**
 * Génère un code élève au format PRENOM-CLASSE-XXXX (majuscules, sans espace, sans accent).
 * Exemple : YOUSSEF-6EME-4821, SALMA-CE2-9134
 */
export function generateStudentCode(
  prenom: string,
  classe: string,
  existingCodes: string[] = [],
  forcedFourDigitNumber?: number
): string {
  const cleanPrenom = sanitizeCodeToken(prenom, 'ELEVE');
  const cleanClasse = sanitizeCodeToken(classe, 'CP');
  const taken = new Set(existingCodes.map((c) => c.trim().toUpperCase()));

  if (typeof forcedFourDigitNumber === 'number' && Number.isFinite(forcedFourDigitNumber)) {
    const num = Math.max(1000, Math.min(9999, Math.floor(forcedFourDigitNumber)));
    return `${cleanPrenom}-${cleanClasse}-${num}`;
  }

  for (let attempt = 0; attempt < 30; attempt++) {
    const random4 = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${cleanPrenom}-${cleanClasse}-${random4}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }

  const fallback4 = Math.floor(1000 + Math.random() * 9000);
  return `${cleanPrenom}-${cleanClasse}-${fallback4}`;
}

export function buildParentShareMessage(prenom: string, codeEleve: string): string {
  const cleanPrenom = prenom.trim() || "votre enfant";
  const cleanCode = codeEleve.trim().toUpperCase();
  return `Bonjour, voici le code secret de ${cleanPrenom} : ${cleanCode}. Entrez-le dans l'Espace Parent.`;
}

export const PROF_WHATSAPP_NUMBER = '212635230749';

export function buildParentWhatsAppProfMessage(
  child: Pick<Student, 'prenom' | 'nom' | 'classe'>
): string {
  const fullName = `${child.prenom ?? ''} ${child.nom ?? ''}`.replace(/\s+/g, ' ').trim() || 'mon enfant';
  const cleanClasse = String(child.classe ?? '').trim();
  const childLabel = cleanClasse ? `${fullName} (${cleanClasse})` : fullName;
  return `Bonjour, je suis le parent de ${childLabel}. J'ai une question sur son suivi sur ROBOTIX.`;
}

export function buildParentWhatsAppProfUrl(
  child: Pick<Student, 'prenom' | 'nom' | 'classe'>
): string {
  const message = buildParentWhatsAppProfMessage(child);
  return `https://wa.me/${PROF_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function verifyParentChildLink(params: {
  codeEcoleInput: string;
  codeEleveInput: string;
  students: Student[];
  schools: School[];
}): { ok: boolean; student?: Student; codeEcole?: string; error?: string } {
  const inputSchool = params.codeEcoleInput.trim().toUpperCase();
  const inputStudentCode = params.codeEleveInput.trim().toUpperCase();

  if (!inputSchool || !inputStudentCode) {
    return { ok: false, error: 'Code incorrect, demande le code à ton Prof' };
  }

  const matchedSchool = verifySchoolCode(inputSchool, params.schools);
  const fallbackSchoolCode = params.schools[0]?.codeEcole?.trim().toUpperCase() ?? '';

  const matchedStudent = params.students.find(
    (s) => (s.codeEleve ?? '').trim().toUpperCase() === inputStudentCode
  );

  if (!matchedStudent) {
    return { ok: false, error: 'Code incorrect, demande le code à ton Prof' };
  }

  const studentSchoolCode =
    (matchedStudent.codeEcole ?? '').trim().toUpperCase() || fallbackSchoolCode;

  if (!studentSchoolCode || studentSchoolCode !== inputSchool) {
    return { ok: false, error: 'Code incorrect, demande le code à ton Prof' };
  }

  if (params.schools.length > 0 && !matchedSchool && studentSchoolCode !== inputSchool) {
    return { ok: false, error: 'Code incorrect, demande le code à ton Prof' };
  }

  return {
    ok: true,
    student: matchedStudent,
    codeEcole: matchedSchool?.codeEcole ?? studentSchoolCode,
  };
}

export function getParentScopedChildData(params: {
  eleveId: string;
  students: Student[];
  results: Result[];
  scratchProjects: ScratchProject[];
  ateliers: Atelier[];
}) {
  const child = params.students.find((s) => s.id === params.eleveId) ?? null;
  if (!child) {
    return {
      child: null,
      results: [] as Result[],
      scratchProjects: [] as ScratchProject[],
      ateliers: [] as Atelier[],
    };
  }
  return {
    child,
    results: params.results.filter((r) => r.studentId === child.id),
    scratchProjects: params.scratchProjects.filter((p) => p.eleveId === child.id),
    ateliers: params.ateliers.filter((a) => a.studentId === child.id),
  };
}

export type SafeGeminiParseResult =
  | { ok: true; data: Record<string, unknown> | unknown[] }
  | { ok: false; error: string };

/**
 * Construit le prompt JSON pour la génération d'exercices QCM ou d'évaluations avec Gemini.
 */
export function buildGeminiQuizPrompt(
  titre: string,
  niveau: string,
  nombre: number,
  type: 'exercice' | 'evaluation' = 'exercice',
  matiere = '',
  difficulte = ''
): string {
  const cleanTitre = (titre ?? '').trim() || 'Informatique';
  const cleanNiveau = (niveau ?? '').trim() || 'CE1';
  const cleanCount = Number.isFinite(nombre) && nombre > 0 ? Math.floor(nombre) : 5;
  const cleanMatiere = matiere.trim() ? `, Matière : ${matiere.trim()}` : '';
  const cleanDifficulte = difficulte.trim() ? `, Difficulté : ${difficulte.trim()}` : '';
  const kind = type === 'evaluation' ? "une évaluation" : 'un QCM';
  return `Tu es un prof d'informatique au Maroc. Crée ${kind} de ${cleanCount} questions. Réponds UNIQUEMENT en JSON valide, sans \`\`\`, sans texte avant. Format : {"questions": [{"question": "...", "options": ["A","B","C","D"], "bonneReponse": 0, "explication": "..."}]} Leçon : ${cleanTitre}, Niveau : ${cleanNiveau}${cleanMatiere}${cleanDifficulte}, Nombre : ${cleanCount}`;
}

/**
 * Extrait et parse de façon sécurisée la réponse HTTP de l'API REST Google Gemini
 * (candidates[0].content.parts[*].text -> JSON). Ne renvoie jamais de fausses questions.
 */
export function parseGoogleGeminiHttpResponse(
  status: number,
  ok: boolean,
  rawText: string
): SafeGeminiParseResult {
  const safeText = typeof rawText === 'string' ? rawText : '';
  if (!ok) {
    return {
      ok: false,
      error: `Erreur Google - Code : ${status} - ${safeText.slice(0, 300)}`,
    };
  }

  let envelope: unknown;
  try {
    envelope = JSON.parse(safeText);
  } catch {
    return {
      ok: false,
      error: `Erreur Google - Code : ${status} - Réponse non JSON : ${safeText.slice(0, 300)}`,
    };
  }

  if (envelope && typeof envelope === 'object' && !Array.isArray(envelope)) {
    const record = envelope as Record<string, unknown>;
    if (Array.isArray(record.candidates)) {
      const firstCandidate = record.candidates[0] as
        | { content?: { parts?: Array<{ text?: string }> } }
        | undefined;
      const parts = firstCandidate?.content?.parts;
      const joinedText = Array.isArray(parts)
        ? parts
            .map((p) => (typeof p?.text === 'string' ? p.text : ''))
            .join('')
            .trim()
        : '';

      if (!joinedText) {
        return {
          ok: false,
          error: `Erreur Google - Code : ${status} - Réponse vide de Gemini.`,
        };
      }

      const cleaned = joinedText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      try {
        const inner = JSON.parse(cleaned) as Record<string, unknown> | unknown[];
        return { ok: true, data: inner };
      } catch {
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          try {
            const sliced = JSON.parse(
              cleaned.slice(firstBrace, lastBrace + 1)
            ) as Record<string, unknown> | unknown[];
            return { ok: true, data: sliced };
          } catch {
            // handled below
          }
        }
        return {
          ok: false,
          error: `Erreur Google - Code : ${status} - JSON invalide renvoyé par Gemini : ${joinedText.slice(0, 300)}`,
        };
      }
    }
    return { ok: true, data: record };
  }

  if (Array.isArray(envelope)) {
    return { ok: true, data: envelope };
  }

  return {
    ok: false,
    error: `Erreur Google - Code : ${status} - Format de réponse inattendu.`,
  };
}

/**
 * Convertit les questions renvoyées par Gemini (format {"question","options","bonneReponse":0,"explication"}
 * ou format avec "choix"/"type") en ExerciseQuestion[] normalisées sur 20 points.
 */
export function mapGeminiQuestionsToExerciseQuestions(
  rawQuestions: unknown[]
): ExerciseQuestion[] {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return [];
  }

  const mapped: ExerciseQuestion[] = [];

  for (const item of rawQuestions) {
    if (!item || typeof item !== 'object') continue;
    const q = item as Record<string, unknown>;
    const questionText = String(q.question ?? '').trim();
    if (!questionText) continue;

    const rawOptions = Array.isArray(q.options)
      ? q.options
      : Array.isArray(q.choix)
        ? q.choix
        : [];
    const choix = rawOptions
      .map((opt) => String(opt ?? '').trim())
      .filter((opt) => opt.length > 0);

    const rawType = q.type;
    const type: ExerciseQuestion['type'] =
      rawType === 'Vrai/Faux' || rawType === 'Compléter' ? rawType : 'QCM';

    let bonneReponse = '';
    if (typeof q.bonneReponse === 'number' && Number.isFinite(q.bonneReponse)) {
      const idx = Math.floor(q.bonneReponse);
      bonneReponse =
        idx >= 0 && idx < choix.length ? choix[idx] : (choix[0] ?? '');
    } else if (typeof q.bonneReponse === 'string') {
      const trimmedAnswer = q.bonneReponse.trim();
      const asIndex = Number(trimmedAnswer);
      if (
        trimmedAnswer !== '' &&
        Number.isInteger(asIndex) &&
        choix.length > 0 &&
        asIndex >= 0 &&
        asIndex < choix.length &&
        !choix.includes(trimmedAnswer)
      ) {
        bonneReponse = choix[asIndex];
      } else {
        bonneReponse = trimmedAnswer || (choix[0] ?? '');
      }
    } else {
      bonneReponse = choix[0] ?? '';
    }

    if (type === 'QCM' && choix.length > 0 && !choix.includes(bonneReponse)) {
      bonneReponse = choix[0];
    }

    const explication =
      String(q.explication ?? '').trim() ||
      `La bonne réponse est « ${bonneReponse} » !`;

    const rawPoints = Number(q.points);
    mapped.push({
      id: generateUid('q'),
      question: questionText,
      type,
      choix: type === 'Vrai/Faux' && choix.length === 0 ? ['Vrai', 'Faux'] : choix,
      bonneReponse,
      explication,
      points: Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : 4,
    });
  }

  return normalizeQuestionPointsTo20(mapped);
}

export const ANNEE_PRIMAIRE_LABELS: Record<NiveauClasse, string> = {
  CP: '1ère année',
  CE1: '2ème année',
  CE2: '3ème année',
  CM1: '4ème année',
  CM2: '5ème année',
  '6ème': '6ème année',
};

export function formatAnneePrimaire(classe: NiveauClasse): string {
  return ANNEE_PRIMAIRE_LABELS[classe] ?? classe;
}

export function formatNiveauOptionLabel(classe: NiveauClasse): string {
  return `${formatAnneePrimaire(classe)} (${classe})`;
}

export type RechercheLinkKind = 'drive' | 'youtube' | 'web';

export interface ResolvedRechercheLink {
  kind: RechercheLinkKind;
  originalUrl: string;
  embedUrl: string;
  providerLabel: string;
}

export const PROF_RECHERCHE_TIP =
  "Astuce : Pour Google Drive, mets ta vidéo en 'Toute personne ayant le lien peut voir' sinon les élèves verront 'Demande d'accès'. Pour YouTube, mets ta vidéo en 'Non répertoriée' ou 'Publique'.";

/**
 * Seule validation autorisée pour les liens de recherche :
 * le champ ne doit pas être vide et doit commencer par https://.
 * Tous les types de sites (Drive, YouTube, Wikipedia, articles, Vimeo, etc.) sont acceptés.
 */
export function validateRechercheUrl(
  rawUrl: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Colle le lien de la recherche avant d’enregistrer.' };
  }
  if (!/^https:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Le lien doit commencer par https://' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return { ok: false, error: 'Le lien doit commencer par https://' };
    }
  } catch {
    return { ok: false, error: 'Entre un lien valide commençant par https://' };
  }
  return { ok: true, url: trimmed };
}

/**
 * Détection automatique du type de lien pour l'affichage intelligent dans ROBOTIX :
 * 1) Google Drive (/file/d/ID/...) -> https://drive.google.com/file/d/ID/preview
 * 2) YouTube (youtube.com/watch?v=... ou youtu.be/...) -> https://www.youtube.com/embed/ID
 * 3) Tout autre site web / plateforme vidéo -> iframe (avec embed Vimeo/Dailymotion si détecté) + bouton de secours
 */
export function resolveRechercheLink(rawUrl: string): ResolvedRechercheLink {
  const cleanUrl = String(rawUrl ?? '').trim();

  // 1. Google Drive : drive.google.com/file/d/ID/...
  const driveMatch = cleanUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (driveMatch && driveMatch[1]) {
    return {
      kind: 'drive',
      originalUrl: cleanUrl,
      embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
      providerLabel: 'Google Drive',
    };
  }

  // 2. YouTube : youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, youtube.com/embed/ID
  let youtubeId: string | null = null;
  try {
    const parsed = new URL(cleanUrl);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,}$/.test(vParam)) {
        youtubeId = vParam;
      } else {
        const pathMatch = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{6,})/i);
        if (pathMatch && pathMatch[1]) {
          youtubeId = pathMatch[1];
        }
      }
    } else if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const shortMatch = parsed.pathname.match(/^\/([a-zA-Z0-9_-]{6,})/);
      if (shortMatch && shortMatch[1]) {
        youtubeId = shortMatch[1];
      }
    }
  } catch {
    // Fallback regex below
  }

  if (!youtubeId) {
    const ytFallback = cleanUrl.match(
      /(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/i
    );
    if (ytFallback && ytFallback[1]) {
      youtubeId = ytFallback[1];
    }
  }

  if (youtubeId) {
    return {
      kind: 'youtube',
      originalUrl: cleanUrl,
      embedUrl: `https://www.youtube.com/embed/${youtubeId}`,
      providerLabel: 'YouTube',
    };
  }

  // 3. Autres liens : Vimeo, Dailymotion ou tout autre site web / article / Wikipedia
  const vimeoMatch = cleanUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      kind: 'web',
      originalUrl: cleanUrl,
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      providerLabel: 'Vimeo',
    };
  }

  const dmMatch = cleanUrl.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([a-zA-Z0-9]+)/i);
  if (dmMatch && dmMatch[1]) {
    return {
      kind: 'web',
      originalUrl: cleanUrl,
      embedUrl: `https://geo.dailymotion.com/player.html?video=${dmMatch[1]}`,
      providerLabel: 'Dailymotion',
    };
  }

  return {
    kind: 'web',
    originalUrl: cleanUrl,
    embedUrl: cleanUrl,
    providerLabel: 'Site web',
  };
}

/**
 * Convertit automatiquement un nom/prénom français en MAJUSCULES,
 * en n'autorisant que les lettres latines (accents normalisés) et l'espace.
 * Bloque les chiffres et les symboles, y compris au Copier-Coller.
 */
export function sanitizeFrenchNameInput(value: string): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z\s]/g, '')
    .replace(/\s{2,}/g, ' ')
    .toUpperCase();
}

/**
 * Retourne le nom complet en français en MAJUSCULES (ex : "AYA BENALI")
 * et le nom complet en arabe optionnel pour l'affichage côté Prof.
 */
export function formatProfStudentNames(student: {
  prenom: string;
  nom: string;
  prenomArabe?: string;
  nomArabe?: string;
}): { frenchFullName: string; arabicFullName: string } {
  const frenchFullName = `${student.prenom ?? ''} ${student.nom ?? ''}`
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
  const arabicFullName = `${student.prenomArabe ?? ''} ${student.nomArabe ?? ''}`
    .trim()
    .replace(/\s+/g, ' ');
  return { frenchFullName, arabicFullName };
}

/**
 * Filtre et trie en temps réel la liste des élèves validés côté Prof
 * (tri alphabétique et recherche prioritaire sur le Nom et Prénom en français en MAJUSCULES,
 * plus Classe / année primaire, Numéro ou Code Élève et nom arabe éventuel).
 */
export function filterValidatedStudentsForProf(
  students: Student[],
  filters: {
    searchQuery?: string;
    classe?: 'Toutes' | NiveauClasse;
    groupe?: 'Tous' | GroupeClasse;
  }
): Student[] {
  const classe = filters.classe ?? 'Toutes';
  const groupe = filters.groupe ?? 'Tous';
  const query = normalizeAnswerText(filters.searchQuery ?? '');

  const filtered = students.filter((s) => {
    if (classe !== 'Toutes' && s.classe !== classe) return false;
    if (groupe !== 'Tous' && s.groupe !== groupe) return false;
    if (!query) return true;

    const { frenchFullName, arabicFullName } = formatProfStudentNames(s);
    const reversedFrench = `${s.nom ?? ''} ${s.prenom ?? ''}`.trim().toUpperCase();
    const anneeFr = formatAnneePrimaire(s.classe);
    const haystack = normalizeAnswerText(
      [
        frenchFullName,
        reversedFrench,
        (s.nom ?? '').toUpperCase(),
        (s.prenom ?? '').toUpperCase(),
        arabicFullName,
        s.classe,
        anneeFr,
        s.codeEleve ?? '',
        s.id,
      ].join(' ')
    );
    return haystack.includes(query);
  });

  return filtered.sort((a, b) => {
    const nameA = formatProfStudentNames(a).frenchFullName;
    const nameB = formatProfStudentNames(b).frenchFullName;
    return nameA.localeCompare(nameB, 'fr', { sensitivity: 'base' });
  });
}

export const DEMANDE_ROBOTIX_STORAGE_KEY = 'demande_robotix';

export function normalizeRequestName(value: string): string {
  return String(value ?? '').trim().toLowerCase();
}

export function normalizeSchoolCodeInput(value: string): string {
  return String(value ?? '').trim().toUpperCase();
}

export function buildPendingRequestDedupKey(req: {
  nom: string;
  prenom: string;
  classe: string;
}): string {
  return `${normalizeRequestName(req.nom)}|${normalizeRequestName(req.prenom)}|${String(
    req.classe ?? ''
  ).trim()}`;
}

export function findMatchingPendingRequest(
  requests: StudentRequest[],
  candidate: { nom: string; prenom: string; classe: string }
): StudentRequest | null {
  const targetKey = buildPendingRequestDedupKey(candidate);
  if (targetKey.startsWith('|')) return null;

  return (
    requests.find((req) => {
      if (req.statut && req.statut !== 'en_attente') return false;
      return buildPendingRequestDedupKey(req) === targetKey;
    }) ?? null
  );
}

export function deduplicatePendingRequests(
  requests: StudentRequest[]
): Array<StudentRequest & { duplicateIds: string[]; duplicateCount: number }> {
  const groups = new Map<
    string,
    { representative: StudentRequest; duplicateIds: string[] }
  >();

  for (const req of requests) {
    if (req.statut && req.statut !== 'en_attente') continue;
    const key = buildPendingRequestDedupKey(req);
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        representative: req,
        duplicateIds: [req.id],
      });
    } else {
      existing.duplicateIds.push(req.id);
    }
  }

  return Array.from(groups.values()).map(({ representative, duplicateIds }) => ({
    ...representative,
    duplicateIds,
    duplicateCount: duplicateIds.length,
  }));
}

export function readDemandeRobotixStatus(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(DEMANDE_ROBOTIX_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function markDemandeRobotixPending(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMANDE_ROBOTIX_STORAGE_KEY, 'en_attente');
  } catch {
    // Ignore storage errors in restricted private browsing
  }
}

export function clearDemandeRobotixPending(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DEMANDE_ROBOTIX_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted private browsing
  }
}

