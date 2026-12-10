import type { Exercise, Lesson, NiveauClasse, Result, TargetGroupe } from '../types';
import { formatAnneePrimaire, normalizeAnswerText, normaliserGroupe } from './robotixLogic';

export type RubricId = 'resume' | 'exercice' | 'evaluation' | 'recherche';

export const RUBRIC_ORDER: RubricId[] = ['resume', 'exercice', 'evaluation', 'recherche'];

export const LESSON_CONSULTED_STORAGE_KEY = 'robotix_lesson_consulted_v1';

export interface LessonConsultedState {
  resume?: boolean;
  recherche?: boolean;
}

export type ConsultedByLessonMap = Record<string, LessonConsultedState>;

export interface LessonAvailability {
  hasResume: boolean;
  hasExercice: boolean;
  hasEvaluation: boolean;
  hasRecherche: boolean;
  exerciceQuestionCount: number;
  exerciceHasFile: boolean;
  evaluationQuestionCount: number;
  evaluationHasFile: boolean;
  availableCount: number;
}

export interface LessonProgressSnapshot {
  availability: LessonAvailability;
  resumeDone: boolean;
  exerciceDone: boolean;
  evaluationDone: boolean;
  rechercheDone: boolean;
  exerciceResult: Result | null;
  evaluationResult: Result | null;
  completedCount: number;
  totalRubrics: number;
  percent: number;
  remainingAvailableCount: number;
  isLessonCompleted: boolean;
  nextTab: RubricId;
  ctaMode: 'start' | 'continue' | 'review';
}

export interface LessonsDashboardStats {
  totalLessons: number;
  publishedLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  remainingLessons: number;
  overallPercent: number;
  availableEvaluationsCount: number;
}

export type LmsStatusFilter = 'toutes' | 'publie' | 'brouillon';
export type LmsAvailabilityFilter =
  | 'toutes'
  | 'avec_resume'
  | 'avec_exercice'
  | 'avec_evaluation'
  | 'avec_recherche';

export function getLessonIllustrationPath(titre: string): string {
  const kind = getLessonTopicKind(titre);
  switch (kind) {
    case 'mouse':
      return '/src/assets/images/lms_lesson_mouse_1796907861611.jpg';
    case 'keyboard':
      return '/src/assets/images/lms_lesson_keyboard_1796907863312.jpg';
    case 'scratch':
      return '/src/assets/images/lms_lesson_scratch_1796907862554.jpg';
    case 'robotics':
    case 'screen':
    default:
      return '/src/assets/images/lms_lesson_robotics_1796907862827.jpg';
  }
}

export function formatLessonNumber(indexZeroBased: number): string {
  const num = Math.max(1, Math.floor(indexZeroBased) + 1);
  return num < 10 ? `0${num}` : String(num);
}

export function getLessonTopicKind(titre: string): 'scratch' | 'robotics' | 'mouse' | 'keyboard' | 'screen' | 'general' {
  const norm = normalizeAnswerText(titre);
  if (norm.includes('scratch') || norm.includes('lutin') || norm.includes('boucle') || norm.includes('bloc')) {
    return 'scratch';
  }
  if (norm.includes('robot') || norm.includes('capteur') || norm.includes('moteur') || norm.includes('arduino')) {
    return 'robotics';
  }
  if (norm.includes('souris') || norm.includes('mouse')) {
    return 'mouse';
  }
  if (norm.includes('clavier') || norm.includes('keyboard')) {
    return 'keyboard';
  }
  if (norm.includes('ecran') || norm.includes('screen') || norm.includes('unite')) {
    return 'screen';
  }
  return 'general';
}

export function getLessonShortDescription(lesson: Pick<Lesson, 'resume' | 'contenu'>): string {
  const raw = (lesson.resume || lesson.contenu || '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 96) return cleaned;
  return `${cleaned.slice(0, 93).trimEnd()}…`;
}

export function computeLessonAvailability(
  lesson: Lesson,
  exercice?: Exercise,
  evaluation?: Exercise,
  includeDraftExercises = false
): LessonAvailability {
  const hasResume = Boolean(lesson.resume?.trim() || lesson.resumePDF_URL?.trim());

  const exVisible = Boolean(
    exercice && (includeDraftExercises || exercice.statut === 'publie')
  );
  const exerciceQuestionCount = exVisible && exercice ? exercice.questions.length : 0;
  const exerciceHasFile = Boolean(exVisible && exercice?.fichier_URL?.trim());
  const hasExercice = exerciceQuestionCount > 0 || exerciceHasFile;

  const evVisible = Boolean(
    evaluation && (includeDraftExercises || evaluation.statut === 'publie')
  );
  const evaluationQuestionCount = evVisible && evaluation ? evaluation.questions.length : 0;
  const evaluationHasFile = Boolean(evVisible && evaluation?.fichier_URL?.trim());
  const hasEvaluation = evaluationQuestionCount > 0 || evaluationHasFile;

  const hasRecherche = Boolean(lesson.recherche_URL?.trim());

  const availableCount = [hasResume, hasExercice, hasEvaluation, hasRecherche].filter(Boolean).length;

  return {
    hasResume,
    hasExercice,
    hasEvaluation,
    hasRecherche,
    exerciceQuestionCount,
    exerciceHasFile,
    evaluationQuestionCount,
    evaluationHasFile,
    availableCount,
  };
}

export function computeLessonProgress(params: {
  lesson: Lesson;
  exercice?: Exercise;
  evaluation?: Exercise;
  results: Result[];
  studentId?: string | null;
  consulted?: LessonConsultedState | null;
  includeDraftExercises?: boolean;
}): LessonProgressSnapshot {
  const {
    lesson,
    exercice,
    evaluation,
    results,
    studentId,
    consulted,
    includeDraftExercises = false,
  } = params;

  const availability = computeLessonAvailability(
    lesson,
    exercice,
    evaluation,
    includeDraftExercises
  );

  const exerciceResult = studentId
    ? results.find(
        (r) =>
          r.studentId === studentId &&
          r.lessonId === lesson.id &&
          (r.type ?? 'exercice') === 'exercice'
      ) ?? null
    : null;

  const evaluationResult = studentId
    ? results.find(
        (r) =>
          r.studentId === studentId &&
          r.lessonId === lesson.id &&
          r.type === 'evaluation'
      ) ?? null
    : null;

  const resumeDone = availability.hasResume && Boolean(consulted?.resume);
  const exerciceDone = availability.hasExercice && Boolean(exerciceResult);
  const evaluationDone = availability.hasEvaluation && Boolean(evaluationResult);
  const rechercheDone = availability.hasRecherche && Boolean(consulted?.recherche);

  const doneMap: Record<RubricId, boolean> = {
    resume: resumeDone,
    exercice: exerciceDone,
    evaluation: evaluationDone,
    recherche: rechercheDone,
  };

  const availMap: Record<RubricId, boolean> = {
    resume: availability.hasResume,
    exercice: availability.hasExercice,
    evaluation: availability.hasEvaluation,
    recherche: availability.hasRecherche,
  };

  const completedCount = RUBRIC_ORDER.filter((id) => doneMap[id]).length;
  const totalRubrics = 4;
  const percent = Math.round((completedCount / totalRubrics) * 100);

  const incompleteAvailable = RUBRIC_ORDER.filter((id) => availMap[id] && !doneMap[id]);
  const remainingAvailableCount = incompleteAvailable.length;
  const isLessonCompleted =
    availability.availableCount > 0 && remainingAvailableCount === 0 && completedCount > 0;

  let nextTab: RubricId = 'resume';
  let ctaMode: 'start' | 'continue' | 'review' = 'start';

  if (incompleteAvailable.length > 0) {
    nextTab = incompleteAvailable[0];
    ctaMode = completedCount === 0 ? 'start' : 'continue';
  } else if (isLessonCompleted) {
    nextTab = RUBRIC_ORDER.find((id) => availMap[id]) ?? 'resume';
    ctaMode = 'review';
  } else {
    nextTab = 'resume';
    ctaMode = 'start';
  }

  return {
    availability,
    resumeDone,
    exerciceDone,
    evaluationDone,
    rechercheDone,
    exerciceResult,
    evaluationResult,
    completedCount,
    totalRubrics,
    percent,
    remainingAvailableCount,
    isLessonCompleted,
    nextTab,
    ctaMode,
  };
}

export function computeLessonsDashboardStats(params: {
  lessons: Lesson[];
  exercises: Exercise[];
  results: Result[];
  studentId?: string | null;
  consultedByLesson?: ConsultedByLessonMap;
  includeDraftExercises?: boolean;
}): LessonsDashboardStats {
  const {
    lessons,
    exercises,
    results,
    studentId,
    consultedByLesson = {},
    includeDraftExercises = false,
  } = params;

  const totalLessons = lessons.length;
  const publishedLessons = lessons.filter((l) => l.statut === 'publie').length;

  let completedLessons = 0;
  let inProgressLessons = 0;
  let totalPercentSum = 0;
  let availableEvaluationsCount = 0;

  for (const lesson of lessons) {
    const ex = exercises.find((e) => e.lessonId === lesson.id && e.type === 'exercice');
    const ev = exercises.find((e) => e.lessonId === lesson.id && e.type === 'evaluation');
    const snap = computeLessonProgress({
      lesson,
      exercice: ex,
      evaluation: ev,
      results,
      studentId,
      consulted: consultedByLesson[lesson.id],
      includeDraftExercises,
    });
    if (snap.isLessonCompleted) {
      completedLessons += 1;
    } else if (snap.completedCount > 0) {
      inProgressLessons += 1;
    }
    if (snap.availability.hasEvaluation) {
      availableEvaluationsCount += 1;
    }
    totalPercentSum += snap.percent;
  }

  const remainingLessons = Math.max(0, totalLessons - completedLessons);
  const overallPercent = totalLessons > 0 ? Math.round(totalPercentSum / totalLessons) : 0;

  return {
    totalLessons,
    publishedLessons,
    completedLessons,
    inProgressLessons,
    remainingLessons,
    overallPercent,
    availableEvaluationsCount,
  };
}

export function filterLessonsForLms(params: {
  lessons: Lesson[];
  exercises?: Exercise[];
  isProfMode: boolean;
  levelFilter: 'Toutes' | NiveauClasse;
  yearFilter: 'Toutes' | string;
  groupFilter: 'Tous' | TargetGroupe;
  statusFilter: LmsStatusFilter;
  availabilityFilter?: LmsAvailabilityFilter;
  searchQuery: string;
}): Lesson[] {
  const {
    lessons,
    exercises = [],
    isProfMode,
    levelFilter,
    yearFilter,
    groupFilter,
    statusFilter,
    availabilityFilter = 'toutes',
    searchQuery,
  } = params;

  const q = normalizeAnswerText(searchQuery);

  return lessons.filter((lesson) => {
    const lessonLevel = lesson.classe || lesson.niveau;
    const lessonYear = formatAnneePrimaire(lessonLevel);

    if (isProfMode) {
      if (levelFilter !== 'Toutes' && lessonLevel !== levelFilter) {
        return false;
      }
      if (yearFilter !== 'Toutes' && lessonYear !== yearFilter) {
        return false;
      }
      if (groupFilter !== 'Tous') {
        const normLessonGroup = normaliserGroupe(lesson.groupe);
        const normTargetGroup = normaliserGroupe(groupFilter);
        if (normLessonGroup !== normTargetGroup) {
          return false;
        }
      }
      if (statusFilter === 'publie' && lesson.statut !== 'publie') {
        return false;
      }
      if (statusFilter === 'brouillon' && lesson.statut !== 'brouillon') {
        return false;
      }
    } else {
      // Les élèves ne voient jamais les brouillons (réservés aux administrateurs autorisés)
      if (lesson.statut !== 'publie') {
        return false;
      }
    }

    if (availabilityFilter !== 'toutes') {
      const ex = exercises.find((e) => e.lessonId === lesson.id && e.type === 'exercice');
      const ev = exercises.find((e) => e.lessonId === lesson.id && e.type === 'evaluation');
      const avail = computeLessonAvailability(lesson, ex, ev, isProfMode);
      if (availabilityFilter === 'avec_resume' && !avail.hasResume) return false;
      if (availabilityFilter === 'avec_exercice' && !avail.hasExercice) return false;
      if (availabilityFilter === 'avec_evaluation' && !avail.hasEvaluation) return false;
      if (availabilityFilter === 'avec_recherche' && !avail.hasRecherche) return false;
    }

    if (q) {
      const hay = normalizeAnswerText(`${lesson.titre} ${lesson.resume} ${lesson.contenu} ${lessonLevel}`);
      if (!hay.includes(q)) {
        return false;
      }
    }

    return true;
  });
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function readAllConsultedStore(storage?: StorageLike | null): Record<string, ConsultedByLessonMap> {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(LESSON_CONSULTED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ConsultedByLessonMap>) : {};
  } catch {
    return {};
  }
}

export function loadConsultedByStudent(
  studentId?: string | null,
  storage?: StorageLike | null
): ConsultedByLessonMap {
  if (!studentId) return {};
  const all = readAllConsultedStore(storage);
  return all[studentId] ?? {};
}

export function markRubricConsulted(
  studentId: string | null | undefined,
  lessonId: string,
  rubric: 'resume' | 'recherche',
  storage?: StorageLike | null
): ConsultedByLessonMap {
  if (!studentId || !lessonId) return {};
  const all = readAllConsultedStore(storage);
  const currentForStudent = all[studentId] ?? {};
  const currentLesson = currentForStudent[lessonId] ?? {};
  if (currentLesson[rubric] === true) {
    return currentForStudent;
  }
  const updatedForStudent: ConsultedByLessonMap = {
    ...currentForStudent,
    [lessonId]: {
      ...currentLesson,
      [rubric]: true,
    },
  };
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(
      LESSON_CONSULTED_STORAGE_KEY,
      JSON.stringify({
        ...all,
        [studentId]: updatedForStudent,
      })
    );
  } catch {
    // Ignore storage restriction errors
  }
  return updatedForStudent;
}
