import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Filter,
  GraduationCap,
  Layers,
  Plus,
  Puzzle,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import type {
  Exercise,
  ExerciseQuestion,
  Lesson,
  NiveauClasse,
  Result,
  School,
  Student,
  TargetGroupe,
} from '../types';
import {
  CLASSES,
  TARGET_GROUPES,
  filterVisibleLessonsForStudent,
  formatAnneePrimaire,
} from '../utils/robotixLogic';
import { getContenuPourEleve } from '../utils/studentFilter';
import {
  RUBRIC_ORDER,
  computeLessonProgress,
  computeLessonsDashboardStats,
  filterLessonsForLms,
  formatLessonNumber,
  loadConsultedByStudent,
  markRubricConsulted,
  type ConsultedByLessonMap,
  type LmsStatusFilter,
  type RubricId,
} from '../utils/lessonProgress';
import { LessonCard } from './LessonCard';
import { LessonResumeTab } from './LessonResumeTab';
import { LessonRechercheTab } from './LessonRechercheTab';
import { ProfRechercheForm } from './ProfRechercheForm';
import { ExerciseProfBuilder } from './ExerciseProfBuilder';
import { QuizPlayer } from './QuizPlayer';
import { useLanguage } from '../context/LanguageContext';
import {
  formatLevelForLang,
  formatTargetGroupForLang,
  getTranslatedLessonTitle,
} from '../utils/i18n';

interface LessonsViewProps {
  lessons: Lesson[];
  exercises: Exercise[];
  results: Result[];
  student: Student | null;
  school: School | null;
  isProfMode: boolean;
  initialLessonId?: string | null;
  onBackToHome?: () => void;
  onClearInitialLesson?: () => void;
  onCreateLesson: (
    titre: string,
    classe: NiveauClasse,
    groupe: TargetGroupe,
    codeEcole: string
  ) => Promise<string>;
  onUpdateLesson: (lessonId: string, patch: Partial<Lesson>) => Promise<void>;
  onDeleteLesson: (lessonId: string) => Promise<void>;
  onSaveExercise: (
    lessonId: string,
    type: 'exercice' | 'evaluation',
    questions: ExerciseQuestion[],
    statut: 'brouillon' | 'publie',
    meta: {
      codeEcole: string;
      classe: NiveauClasse;
      groupe: TargetGroupe;
      titre: string;
      contenu?: string;
      fichier_URL?: string;
      fichier_nom?: string;
      fichier_type?: 'pdf' | 'image' | 'url' | '';
    }
  ) => Promise<void>;
  onDeleteExercise: (lessonId: string, type: 'exercice' | 'evaluation') => Promise<void>;
  onRecordResult: (params: {
    student: Student;
    lessonId: string;
    type: 'exercice' | 'evaluation';
    scoreSur20: number;
    earnedXp: number;
    unlockedBadgeIds: string[];
    medalLabel?: string;
    answers?: Record<string, string>;
  }) => Promise<void>;
}

const LEVEL_EMOJIS: Record<NiveauClasse, string> = {
  CP: '🐣',
  CE1: '🦊',
  CE2: '🤖',
  CM1: '🧩',
  CM2: '🚀',
  '6ème': '⚡',
};

const YEAR_OPTIONS: string[] = Array.from(
  new Set(CLASSES.map((c) => formatAnneePrimaire(c)))
);

export function LessonsView({
  lessons,
  exercises,
  results,
  student,
  school,
  isProfMode,
  initialLessonId,
  onBackToHome,
  onClearInitialLesson,
  onCreateLesson,
  onUpdateLesson,
  onDeleteLesson,
  onSaveExercise,
  onDeleteExercise,
  onRecordResult,
}: LessonsViewProps) {
  const { lang, t } = useLanguage();

  // Filtres LMS (Statut Brouillons strictement réservé aux administrateurs autorisés)
  const [levelFilter, setLevelFilter] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [yearFilter, setYearFilter] = useState<'Toutes' | string>('Toutes');
  const [groupFilter, setGroupFilter] = useState<'Tous' | TargetGroupe>('Tous');
  const [statusFilter, setStatusFilter] = useState<LmsStatusFilter>('toutes');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(
    initialLessonId ?? null
  );
  const [subTab, setSubTab] = useState<RubricId>('resume');

  // Consultations réelles (Résumé / Recherche) persistées par élève dans localStorage
  const [consultedByLesson, setConsultedByLesson] = useState<ConsultedByLessonMap>(() =>
    loadConsultedByStudent(student?.id)
  );

  useEffect(() => {
    setConsultedByLesson(loadConsultedByStudent(student?.id));
  }, [student?.id]);

  useEffect(() => {
    if (initialLessonId) {
      setSelectedLessonId(initialLessonId);
      setSubTab('resume');
    }
  }, [initialLessonId]);

  // Formulaire Prof : Ajouter / Modifier une Recherche (tous liens https://)
  const [rechercheModalTarget, setRechercheModalTarget] = useState<{
    lesson?: Lesson | null;
    classe?: NiveauClasse | null;
  } | null>(null);
  const [rechercheNotice, setRechercheNotice] = useState<string | null>(null);

  // Création d'une leçon (Mode Prof — Classe et Groupe obligatoires)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonClasse, setNewLessonClasse] = useState<'' | NiveauClasse>('');
  const [newLessonGroupe, setNewLessonGroupe] = useState<TargetGroupe>('Tous');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Édition rapide & suppression confirmée d'une leçon + bascule Masquer/Afficher (Mode Prof)
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClasse, setEditClasse] = useState<NiveauClasse>('CP');
  const [editGroupe, setEditGroupe] = useState<TargetGroupe>('Tous');
  const [savingEditLesson, setSavingEditLesson] = useState(false);
  const [lessonToDelete, setLessonToDelete] = useState<Lesson | null>(null);
  const [deletingLesson, setDeletingLesson] = useState(false);
  const [togglingVisibilityId, setTogglingVisibilityId] = useState<string | null>(null);

  const isStudentOnly = !isProfMode && Boolean(student);

  // CÔTÉ ÉLÈVE : filtrage obligatoire via getContenuPourEleve + masquage + publication
  const authorizedLessons: Lesson[] = useMemo(() => {
    if (isStudentOnly && student) {
      return filterVisibleLessonsForStudent(
        getContenuPourEleve(student, lessons, school?.codeEcole)
      ).filter((l) => l.statut === 'publie');
    }
    return lessons;
  }, [isStudentOnly, student, lessons, school?.codeEcole]);

  const hiddenOtherClassesCount =
    isStudentOnly && student ? Math.max(0, lessons.length - authorizedLessons.length) : 0;

  const displayedLessons: Lesson[] = useMemo(
    () =>
      filterLessonsForLms({
        lessons: authorizedLessons,
        isProfMode,
        levelFilter,
        yearFilter,
        groupFilter,
        statusFilter,
        searchQuery,
      }),
    [
      authorizedLessons,
      isProfMode,
      levelFilter,
      yearFilter,
      groupFilter,
      statusFilter,
      searchQuery,
    ]
  );

  // Statistiques LMS calculées strictement sur les données réelles
  const dashboardStats = useMemo(
    () =>
      computeLessonsDashboardStats({
        lessons: authorizedLessons,
        exercises,
        results,
        studentId: student?.id ?? null,
        consultedByLesson,
        includeDraftExercises: isProfMode,
      }),
    [authorizedLessons, exercises, results, student?.id, consultedByLesson, isProfMode]
  );

  // L'élève ne peut JAMAIS ouvrir une leçon qui n'est pas dans ses leçons autorisées
  const activeLesson =
    authorizedLessons.find((l) => l.id === (selectedLessonId ?? initialLessonId)) ?? null;

  const activeLessonIndex = activeLesson
    ? Math.max(
        0,
        authorizedLessons.findIndex((l) => l.id === activeLesson.id)
      )
    : 0;

  const filterExerciseForStudent = (
    exercise: Exercise | undefined,
    parentLesson: Lesson
  ): Exercise | undefined => {
    if (!exercise) return undefined;
    if (!isStudentOnly || !student) return exercise;
    const resolved = {
      ...exercise,
      codeEcole: exercise.codeEcole || parentLesson.codeEcole,
      classe: exercise.classe || parentLesson.classe || parentLesson.niveau,
      groupe: exercise.groupe || parentLesson.groupe,
    };
    return getContenuPourEleve(student, [resolved], school?.codeEcole)[0];
  };

  // Enregistrement réel d'une consultation Résumé / Recherche lorsque l'élève ouvre la rubrique disponible
  useEffect(() => {
    if (!activeLesson || !student || isProfMode) return;
    if (subTab !== 'resume' && subTab !== 'recherche') return;

    const hasResume = Boolean(
      activeLesson.resume?.trim() || activeLesson.resumePDF_URL?.trim()
    );
    const hasRecherche = Boolean(activeLesson.recherche_URL?.trim());

    if (
      (subTab === 'resume' && hasResume) ||
      (subTab === 'recherche' && hasRecherche)
    ) {
      const updated = markRubricConsulted(student.id, activeLesson.id, subTab);
      setConsultedByLesson(updated);
    }
  }, [activeLesson, subTab, student, isProfMode]);

  const handleOpenLessonRubric = (lesson: Lesson, targetTab: RubricId) => {
    setSelectedLessonId(lesson.id);
    setSubTab(targetTab);
  };

  const handleOpenCreateForm = () => {
    setCreateError(null);
    if (!showCreateForm) {
      setNewLessonClasse(levelFilter !== 'Toutes' ? levelFilter : '');
      setNewLessonGroupe('Tous');
    }
    setShowCreateForm((prev) => !prev);
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newLessonTitle.trim()) {
      setCreateError('Entre un titre de leçon (ex : Scratch 1 : Le lutin).');
      return;
    }
    if (!newLessonClasse) {
      setCreateError('Choisis obligatoirement la Classe pour cette leçon.');
      return;
    }
    if (!newLessonGroupe) {
      setCreateError('Choisis obligatoirement le Groupe (A, B ou Tous).');
      return;
    }
    setCreating(true);
    try {
      const id = await onCreateLesson(
        newLessonTitle.trim(),
        newLessonClasse,
        newLessonGroupe,
        school?.codeEcole ?? ''
      );
      setNewLessonTitle('');
      setNewLessonClasse('');
      setNewLessonGroupe('Tous');
      setShowCreateForm(false);
      setSelectedLessonId(id);
      setSubTab('resume');
    } catch {
      setCreateError('Impossible de créer la leçon dans Firestore.');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRecherche = async (lessonId: string, rechercheUrl: string) => {
    try {
      await onUpdateLesson(lessonId, { recherche_URL: rechercheUrl });
      setRechercheNotice('✅ Recherche enregistrée avec succès !');
    } catch {
      // L'erreur Firestore est affichée via le bandeau mutationError
    }
  };

  const handleDeleteRecherche = async (lesson: Lesson) => {
    try {
      await onUpdateLesson(lesson.id, { recherche_URL: '' });
      setRechercheNotice(`🗑️ Recherche supprimée pour « ${lesson.titre} ».`);
    } catch {
      // L'erreur Firestore est affichée via le bandeau mutationError
    }
  };

  const handleToggleLessonVisibility = async (lesson: Lesson, nextMasquee: boolean) => {
    setTogglingVisibilityId(lesson.id);
    try {
      await onUpdateLesson(lesson.id, { masquee: nextMasquee });
      setRechercheNotice(
        nextMasquee
          ? `🙈 La leçon « ${lesson.titre} » est maintenant masquée pour les élèves.`
          : `👁️ La leçon « ${lesson.titre} » est maintenant visible pour les élèves.`
      );
    } catch {
      // L'erreur Firestore est affichée via le bandeau mutationError
    } finally {
      setTogglingVisibilityId(null);
    }
  };

  const handleOpenEditLesson = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setEditTitle(lesson.titre);
    setEditClasse(lesson.classe);
    setEditGroupe(lesson.groupe);
  };

  const handleSaveEditLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson || !editTitle.trim()) return;
    setSavingEditLesson(true);
    try {
      await onUpdateLesson(editingLesson.id, {
        titre: editTitle.trim(),
        classe: editClasse,
        niveau: editClasse,
        groupe: editGroupe,
      });
      setEditingLesson(null);
      setRechercheNotice('✅ Leçon mise à jour avec succès !');
    } catch {
      // L'erreur Firestore est affichée via le bandeau mutationError
    } finally {
      setSavingEditLesson(false);
    }
  };

  const handleConfirmDeleteLesson = async () => {
    if (!lessonToDelete) return;
    setDeletingLesson(true);
    try {
      const removedId = lessonToDelete.id;
      await onDeleteLesson(removedId);
      if (selectedLessonId === removedId) {
        setSelectedLessonId(null);
        onClearInitialLesson?.();
      }
      setLessonToDelete(null);
    } catch {
      // L'erreur Firestore est affichée via le bandeau mutationError
    } finally {
      setDeletingLesson(false);
    }
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    (isProfMode &&
      (levelFilter !== 'Toutes' ||
        yearFilter !== 'Toutes' ||
        groupFilter !== 'Tous' ||
        statusFilter !== 'toutes'));

  const resetFilters = () => {
    setSearchQuery('');
    setLevelFilter('Toutes');
    setYearFilter('Toutes');
    setGroupFilter('Tous');
    setStatusFilter('toutes');
  };

  // --- VUE DÉTAIL D'UNE LEÇON (LMS INTERACTIVE 4 RUBRIQUES : RÉSUMÉ / EXERCICES / ÉVALUATION / RECHERCHE) ---
  if (activeLesson) {
    const rawExercice = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'exercice'
    );
    const rawEvaluation = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'evaluation'
    );

    const lessonExercice = filterExerciseForStudent(rawExercice, activeLesson);
    const lessonEvaluation = filterExerciseForStudent(rawEvaluation, activeLesson);

    const activeProgress = computeLessonProgress({
      lesson: activeLesson,
      exercice: lessonExercice,
      evaluation: lessonEvaluation,
      results,
      studentId: student?.id ?? null,
      consulted: consultedByLesson[activeLesson.id],
      includeDraftExercises: isProfMode,
    });

    const currentRubricIndex = RUBRIC_ORDER.indexOf(subTab);
    const prevRubric = currentRubricIndex > 0 ? RUBRIC_ORDER[currentRubricIndex - 1] : null;
    const nextRubric =
      currentRubricIndex < RUBRIC_ORDER.length - 1
        ? RUBRIC_ORDER[currentRubricIndex + 1]
        : null;

    const rubricLabels: Record<RubricId, string> = {
      resume: t.lessonsTabResume,
      exercice: t.lessonsTabExercise,
      evaluation: t.lessonsTabEvaluation,
      recherche: t.lessonsTabRecherche,
    };

    const activeLessonNum = formatLessonNumber(activeLessonIndex);
    const isPublished = activeLesson.statut === 'publie';

    return (
      <div className="bg-[#F5F7FC] -mx-2 sm:-mx-3 px-2 sm:px-3 py-1 rounded-3xl space-y-5">
        {/* En-tête LMS bleu de la leçon */}
        <div className="rounded-[22px] bg-gradient-to-r from-[#0755C9] via-[#0A5FD9] to-[#0441A3] text-white p-5 sm:p-6 shadow-[0_12px_28px_rgba(7,85,201,0.2)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedLessonId(null);
                onClearInitialLesson?.();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs sm:text-sm font-bold text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>{t.lessonsBackToLessons}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-extrabold">
                {t.lessonsNumberLabel(Number(activeLessonNum))}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 ${
                  isPublished
                    ? 'bg-emerald-500 text-white'
                    : 'bg-amber-400 text-slate-900'
                }`}
              >
                <span>{isPublished ? t.lmsPublishedPill : t.lmsDraftPill}</span>
                {isPublished && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
              </span>
              {isProfMode && activeLesson.masquee && (
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                  {t.lessonsHiddenBadge}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs sm:text-sm font-bold text-blue-100 flex flex-wrap items-center gap-2">
                <span>
                  {LEVEL_EMOJIS[activeLesson.classe]}{' '}
                  {lang === 'fr'
                    ? `${activeLesson.classe} · ${formatAnneePrimaire(activeLesson.classe)}`
                    : formatLevelForLang(activeLesson.classe, lang)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatTargetGroupForLang(activeLesson.groupe, lang)}</span>
                <span aria-hidden="true">·</span>
                <span>{t.lmsHeaderSubtitle}</span>
              </p>
              <h1
                dir="auto"
                className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight"
              >
                {getTranslatedLessonTitle(activeLesson, lang)}
              </h1>
            </div>

            {isProfMode && (
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Visibilité de la leçon pour les élèves"
                  className="inline-flex rounded-xl border border-white/25 bg-white/10 p-0.5"
                >
                  <button
                    type="button"
                    disabled={togglingVisibilityId === activeLesson.id}
                    aria-pressed={!activeLesson.masquee}
                    onClick={() => handleToggleLessonVisibility(activeLesson, false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      !activeLesson.masquee
                        ? 'bg-emerald-500 text-white shadow-xs'
                        : 'text-blue-100 hover:text-white'
                    }`}
                  >
                    {t.lessonsShowBtn}
                  </button>
                  <button
                    type="button"
                    disabled={togglingVisibilityId === activeLesson.id}
                    aria-pressed={Boolean(activeLesson.masquee)}
                    onClick={() => handleToggleLessonVisibility(activeLesson, true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      activeLesson.masquee
                        ? 'bg-amber-400 text-slate-900 shadow-xs'
                        : 'text-blue-100 hover:text-white'
                    }`}
                  >
                    {t.lessonsHideBtn}
                  </button>
                </div>

                <select
                  aria-label="Changer la classe de la leçon"
                  value={activeLesson.classe}
                  onChange={(e) =>
                    onUpdateLesson(activeLesson.id, {
                      classe: e.target.value as NiveauClasse,
                      niveau: e.target.value as NiveauClasse,
                      codeEcole: activeLesson.codeEcole || school?.codeEcole || '',
                    }).catch(() => {})
                  }
                  className="px-3 py-1.5 rounded-xl border border-white/25 bg-white/15 text-xs font-bold text-white"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c} className="text-slate-900">
                      Classe : {c}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Changer le groupe de la leçon"
                  value={activeLesson.groupe}
                  onChange={(e) =>
                    onUpdateLesson(activeLesson.id, {
                      groupe: e.target.value as TargetGroupe,
                      codeEcole: activeLesson.codeEcole || school?.codeEcole || '',
                    }).catch(() => {})
                  }
                  className="px-3 py-1.5 rounded-xl border border-white/25 bg-white/15 text-xs font-bold text-white"
                >
                  {TARGET_GROUPES.map((g) => (
                    <option key={g} value={g} className="text-slate-900">
                      {g === 'Tous' ? 'Groupe : Tous' : `Groupe ${g}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setLessonToDelete(activeLesson)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/90 hover:bg-rose-600 text-white inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.lessonsDeleteThisLesson}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Suivi individuel réel de la leçon + 4 onglets de navigation */}
        <div className="bg-white rounded-[20px] border border-slate-200/90 shadow-[0_6px_24px_rgba(15,23,42,0.05)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 flex-1 min-w-[220px]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span className="text-slate-700">
                  {t.lmsProgressOverview} ·{' '}
                  <span className="text-[#0755C9] tabular-nums">
                    {t.lmsProgressLabel(activeProgress.completedCount, activeProgress.totalRubrics)}
                  </span>
                </span>
                <span className="text-slate-500 tabular-nums">
                  {t.lmsRemainingLabel(activeProgress.remainingAvailableCount)}
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={activeProgress.completedCount}
                aria-valuemin={0}
                aria-valuemax={activeProgress.totalRubrics}
                className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    activeProgress.isLessonCompleted
                      ? 'bg-emerald-500'
                      : 'bg-gradient-to-r from-[#0755C9] to-[#2B7FFF]'
                  }`}
                  style={{ width: `${activeProgress.percent}%` }}
                />
              </div>
            </div>

            {/* État réel des 4 rubriques */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span
                className={`px-2.5 py-1 rounded-xl border ${
                  activeProgress.resumeDone
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : activeProgress.availability.hasResume
                      ? 'bg-blue-50 border-blue-200 text-[#0755C9]'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {t.lessonsTabResume}:{' '}
                {activeProgress.resumeDone
                  ? t.lmsStatusConsulted
                  : activeProgress.availability.hasResume
                    ? t.lmsStatusPending
                    : t.lmsStatusUnavailable}
              </span>
              <span
                className={`px-2.5 py-1 rounded-xl border tabular-nums ${
                  activeProgress.exerciceDone
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : activeProgress.availability.hasExercice
                      ? 'bg-orange-50 border-orange-200 text-orange-700'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {t.lessonsTabExercise}:{' '}
                {activeProgress.exerciceDone && activeProgress.exerciceResult
                  ? t.lmsScoreResult(activeProgress.exerciceResult.score)
                  : activeProgress.availability.hasExercice
                    ? t.lmsStatusPending
                    : t.lmsStatusUnavailable}
              </span>
              <span
                className={`px-2.5 py-1 rounded-xl border tabular-nums ${
                  activeProgress.evaluationDone
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : activeProgress.availability.hasEvaluation
                      ? 'bg-emerald-50/50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {t.lessonsTabEvaluation}:{' '}
                {activeProgress.evaluationDone && activeProgress.evaluationResult
                  ? t.lmsScoreResult(activeProgress.evaluationResult.score)
                  : activeProgress.availability.hasEvaluation
                    ? t.lmsStatusPending
                    : t.lmsStatusUnavailable}
              </span>
              <span
                className={`px-2.5 py-1 rounded-xl border ${
                  activeProgress.rechercheDone
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : activeProgress.availability.hasRecherche
                      ? 'bg-violet-50 border-violet-200 text-violet-700'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {t.lessonsTabRecherche}:{' '}
                {activeProgress.rechercheDone
                  ? t.lmsStatusConsulted
                  : activeProgress.availability.hasRecherche
                    ? t.lmsStatusPending
                    : t.lmsStatusUnavailable}
              </span>
            </div>
          </div>

          {/* Barre d'onglets RÉSUMÉ | EXERCICES | ÉVALUATION | RECHERCHE */}
          <div
            role="tablist"
            aria-label="Sections de la leçon"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-[#F5F7FC] border border-slate-200/80 rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'resume'}
              onClick={() => setSubTab('resume')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                subTab === 'resume'
                  ? 'bg-[#0755C9] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.lessonsTabResume}</span>
              {activeProgress.resumeDone && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    subTab === 'resume' ? 'text-emerald-200' : 'text-emerald-600'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'exercice'}
              onClick={() => setSubTab('exercice')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                subTab === 'exercice'
                  ? 'bg-[#0755C9] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Puzzle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.lessonsTabExercise}</span>
              {activeProgress.exerciceDone && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    subTab === 'exercice' ? 'text-emerald-200' : 'text-emerald-600'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'evaluation'}
              onClick={() => setSubTab('evaluation')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                subTab === 'evaluation'
                  ? 'bg-[#0755C9] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.lessonsTabEvaluation}</span>
              {activeProgress.evaluationDone && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    subTab === 'evaluation' ? 'text-emerald-200' : 'text-emerald-600'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'recherche'}
              onClick={() => setSubTab('recherche')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                subTab === 'recherche'
                  ? 'bg-[#0755C9] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.lessonsTabRecherche}</span>
              {activeProgress.rechercheDone && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    subTab === 'recherche' ? 'text-emerald-200' : 'text-emerald-600'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
        </div>

        {/* Panneaux montés avec masquage CSS `hidden` afin de préserver les réponses et états de QuizPlayer lors des changements d'onglet */}
        <div
          role="tabpanel"
          aria-hidden={subTab !== 'resume'}
          className={subTab === 'resume' ? 'space-y-6' : 'hidden'}
        >
          <LessonResumeTab
            lesson={activeLesson}
            school={school}
            isProfMode={isProfMode}
            onUpdateLesson={onUpdateLesson}
            onSaveExercise={onSaveExercise}
            existingExercice={lessonExercice}
            existingEvaluation={lessonEvaluation}
            onSwitchSubTab={setSubTab}
          />
        </div>

        <div
          role="tabpanel"
          aria-hidden={subTab !== 'exercice'}
          className={subTab === 'exercice' ? 'space-y-6' : 'hidden'}
        >
          {isProfMode && (
            <ExerciseProfBuilder
              lesson={activeLesson}
              school={school}
              type="exercice"
              existingExercise={rawExercice}
              onSaveExercise={onSaveExercise}
              onDeleteExercise={onDeleteExercise}
            />
          )}
          <QuizPlayer
            lesson={activeLesson}
            exercise={lessonExercice}
            type="exercice"
            student={student}
            school={school}
            existingResult={activeProgress.exerciceResult}
            onRecordResult={onRecordResult}
          />
        </div>

        <div
          role="tabpanel"
          aria-hidden={subTab !== 'evaluation'}
          className={subTab === 'evaluation' ? 'space-y-6' : 'hidden'}
        >
          {isProfMode && (
            <ExerciseProfBuilder
              lesson={activeLesson}
              school={school}
              type="evaluation"
              existingExercise={rawEvaluation}
              onSaveExercise={onSaveExercise}
              onDeleteExercise={onDeleteExercise}
            />
          )}
          <QuizPlayer
            lesson={activeLesson}
            exercise={lessonEvaluation}
            type="evaluation"
            student={student}
            school={school}
            existingResult={activeProgress.evaluationResult}
            onRecordResult={onRecordResult}
          />
        </div>

        <div
          role="tabpanel"
          aria-hidden={subTab !== 'recherche'}
          className={subTab === 'recherche' ? 'space-y-6' : 'hidden'}
        >
          <LessonRechercheTab
            lesson={activeLesson}
            isProfMode={isProfMode}
            onBackToLessons={() => {
              setSelectedLessonId(null);
              onClearInitialLesson?.();
            }}
            onOpenEditRecherche={
              isProfMode
                ? (target) => setRechercheModalTarget({ lesson: target, classe: target.classe })
                : undefined
            }
            onDeleteRecherche={isProfMode ? handleDeleteRecherche : undefined}
          />
        </div>

        {/* Boutons Précédent / Suivant */}
        <div className="bg-white rounded-[20px] border border-slate-200/90 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
          <button
            type="button"
            disabled={!prevRubric}
            onClick={() => prevRubric && setSubTab(prevRubric)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 disabled:pointer-events-none text-xs sm:text-sm font-extrabold text-slate-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>
              {t.lmsPrevBtn}
              {prevRubric ? ` · ${rubricLabels[prevRubric]}` : ''}
            </span>
          </button>

          <button
            type="button"
            disabled={!nextRubric}
            onClick={() => nextRubric && setSubTab(nextRubric)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0755C9] hover:bg-[#0647AD] disabled:opacity-45 disabled:pointer-events-none text-xs sm:text-sm font-extrabold text-white shadow-xs transition-colors"
          >
            <span>
              {t.lmsNextBtn}
              {nextRubric ? ` · ${rubricLabels[nextRubric]}` : ''}
            </span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>

        {isProfMode && rechercheModalTarget && (
          <ProfRechercheForm
            lessons={lessons}
            initialLesson={rechercheModalTarget.lesson}
            initialClasse={rechercheModalTarget.classe}
            onSave={handleSaveRecherche}
            onClose={() => setRechercheModalTarget(null)}
          />
        )}

        {isProfMode && lessonToDelete && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-lesson-detail-title"
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
              <h3
                id="confirm-delete-lesson-detail-title"
                className="font-display text-lg font-extrabold text-slate-900"
              >
                Voulez-vous vraiment supprimer cette leçon ?
              </h3>
              <p className="text-sm text-slate-600">
                La leçon <strong>{lessonToDelete.titre}</strong> sera supprimée définitivement.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingLesson}
                  onClick={() => setLessonToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
                >
                  Non
                </button>
                <button
                  type="button"
                  disabled={deletingLesson}
                  onClick={handleConfirmDeleteLesson}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
                >
                  {deletingLesson ? 'Suppression…' : 'Oui'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- VUE LISTE DES LEÇONS (LMS MODERNE) ---
  return (
    <div className="bg-[#F5F7FC] -mx-2 sm:-mx-3 px-2 sm:px-3 py-1 rounded-3xl space-y-5">
      {/* 2. EN-TÊTE PROFESSIONNEL LMS */}
      <header className="rounded-[22px] bg-gradient-to-r from-[#0755C9] via-[#0A5FD9] to-[#0441A3] text-white p-5 sm:p-6 shadow-[0_12px_28px_rgba(7,85,201,0.22)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                aria-label={t.lmsBackHome}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0 transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-white rtl:rotate-180" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-none">
                  {t.lmsHeaderTitle}
                </h1>
                {school?.nomEcole && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-blue-50">
                    {school.nomEcole}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-semibold text-blue-100 mt-1">
                {t.lmsHeaderSubtitle}
                {isStudentOnly && student
                  ? ` · ${student.classe} - ${student.groupe}`
                  : isProfMode
                    ? ` · ${t.lessonsPageSubProf}`
                    : ''}
              </p>
            </div>
          </div>

          {/* Avatar de classe / CI toujours ancré en haut à droite/fin */}
          <div
            aria-hidden="true"
            className="w-11 h-11 rounded-full bg-white/20 border-2 border-white/35 flex items-center justify-center font-display text-sm font-extrabold text-white shadow-inner shrink-0"
          >
            {isStudentOnly && student ? LEVEL_EMOJIS[student.classe] : 'CI'}
          </div>
        </div>

        {isProfMode && (
          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                setRechercheModalTarget({
                  lesson: null,
                  classe: levelFilter !== 'Toutes' ? levelFilter : null,
                })
              }
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.lessonsAddRecherche.replace(/^[^\p{L}\p{N}]+/u, '')}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreateForm}
              className="px-4 py-2 rounded-xl bg-white text-[#0755C9] hover:bg-blue-50 text-xs sm:text-sm font-extrabold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.lessonsCreateLesson}</span>
            </button>
          </div>
        )}

        {/* CÔTÉ ÉLÈVE : Badge obligatoire + compteur prouvant le filtrage strict */}
        {isStudentOnly && student && (
          <div
            data-testid="student-class-badge"
            className="rounded-2xl bg-white/12 border border-white/20 p-3.5 sm:p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-sm sm:text-base font-extrabold flex items-center gap-2">
                <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Tu es en {student.classe} - {student.groupe}
                </span>
              </p>
              <span
                data-testid="student-lessons-filter-counter"
                className="text-xs font-bold text-blue-50 bg-white/15 px-3 py-1 rounded-full border border-white/20"
              >
                Leçons trouvées : {authorizedLessons.length} pour ta classe {student.classe} -
                Leçons cachées des autres classes : {hiddenOtherClassesCount}
              </span>
            </div>
            <p className="text-xs text-blue-100">
              Seules les leçons et évaluations publiées de ta classe ({student.classe}) et de ton
              groupe s&apos;affichent ici.
            </p>
          </div>
        )}
      </header>

      {isProfMode && rechercheNotice && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-800 flex items-center justify-between gap-3"
        >
          <span>{rechercheNotice}</span>
          <button
            type="button"
            onClick={() => setRechercheNotice(null)}
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            OK
          </button>
        </div>
      )}

      {/* 3. TABLEAU DE BORD DES LEÇONS (Statistiques réelles Firebase + progression élève) */}
      <section
        aria-label="Statistiques des leçons"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="bg-white rounded-[18px] border border-slate-200/90 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] text-[#0755C9] flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 leading-tight">
              {t.lmsStatsTotal}
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {dashboardStats.totalLessons}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[18px] border border-slate-200/90 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 leading-tight">
              {t.lmsStatsPublished}
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
              {dashboardStats.publishedLessons}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[18px] border border-slate-200/90 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0755C9] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 leading-tight">
              {t.lmsStatsCompleted}
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0755C9] tabular-nums mt-0.5">
              {dashboardStats.completedLessons}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[18px] border border-slate-200/90 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 leading-tight">
              {t.lmsStatsRemaining}
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {dashboardStats.remainingLessons}
            </p>
          </div>
        </div>
      </section>

      {/* Formulaire Prof : Créer une leçon (Classe et Groupe obligatoires) */}
      {isProfMode && showCreateForm && (
        <form
          onSubmit={handleCreateLesson}
          className="bg-white rounded-[20px] border-2 border-blue-200 p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            ➕ Créer une nouvelle leçon
          </h2>
          {createError && (
            <p role="alert" className="text-sm font-semibold text-rose-600">
              ⚠️ {createError}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-6">
              <label
                htmlFor="new-lesson-title"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                📝 Titre de la leçon (obligatoire)
              </label>
              <input
                id="new-lesson-title"
                type="text"
                required
                value={newLessonTitle}
                onChange={(e) => setNewLessonTitle(e.target.value)}
                placeholder="Ex : Scratch 1 : Le lutin"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0755C9] outline-none text-sm font-medium"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="new-lesson-classe"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                🎒 Classe (obligatoire)
              </label>
              <select
                id="new-lesson-classe"
                required
                value={newLessonClasse}
                onChange={(e) => setNewLessonClasse(e.target.value as '' | NiveauClasse)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0755C9] outline-none text-sm font-semibold text-slate-900"
              >
                <option value="">-- Choisir une classe --</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="new-lesson-groupe"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                👥 Groupe (obligatoire)
              </label>
              <select
                id="new-lesson-groupe"
                required
                value={newLessonGroupe}
                onChange={(e) => setNewLessonGroupe(e.target.value as TargetGroupe)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0755C9] outline-none text-sm font-semibold text-slate-900"
              >
                {TARGET_GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {g === 'Tous' ? 'Tous (Groupes A et B)' : `Groupe ${g}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Code École associé automatiquement :{' '}
              <span className="font-mono font-bold text-slate-700">
                {school?.codeEcole || 'Non configuré'}
              </span>
            </p>
            <button
              type="submit"
              disabled={creating}
              className="px-6 py-2.5 rounded-xl bg-[#0755C9] hover:bg-[#0647AD] disabled:opacity-60 text-white text-sm font-bold whitespace-nowrap"
            >
              {creating ? 'Création…' : 'Enregistrer la leçon'}
            </button>
          </div>
        </form>
      )}

      {/* BARRE DE RECHERCHE ET FILTRES LMS */}
      <div className="bg-white rounded-[20px] border border-slate-200/90 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.03)] space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={t.lessonsSearchPlaceholderProf}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isStudentOnly && student
                  ? t.lessonsSearchPlaceholderStudent(student.classe)
                  : t.lessonsSearchPlaceholderProf
              }
              className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 bg-[#F5F7FC] focus:bg-white focus:border-[#0755C9] focus:ring-2 focus:ring-blue-100 outline-none text-sm text-slate-900"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.lmsFilterReset}</span>
            </button>
          )}
        </div>

        {/* Filtres avancés réservés à l'administrateur autorisé (inclut Brouillons) */}
        {isProfMode && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-500 me-1">
              <Filter className="w-3.5 h-3.5 text-[#0755C9]" aria-hidden="true" />
              <span>{t.lessonsViewByClass}</span>
            </span>

            <select
              aria-label={t.lmsFilterAllLevels}
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'Toutes' | NiveauClasse)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F5F7FC] text-xs font-bold text-slate-800 focus:border-[#0755C9] outline-none"
            >
              <option value="Toutes">{t.lmsFilterAllLevels}</option>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {LEVEL_EMOJIS[c]} {formatLevelForLang(c, lang)}
                </option>
              ))}
            </select>

            <select
              aria-label={t.lmsFilterAllYears}
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F5F7FC] text-xs font-bold text-slate-800 focus:border-[#0755C9] outline-none"
            >
              <option value="Toutes">{t.lmsFilterAllYears}</option>
              {YEAR_OPTIONS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <select
              aria-label={t.lmsFilterAllGroups}
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as 'Tous' | TargetGroupe)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F5F7FC] text-xs font-bold text-slate-800 focus:border-[#0755C9] outline-none"
            >
              <option value="Tous">{t.lmsFilterAllGroups}</option>
              <option value="A">{formatTargetGroupForLang('A', lang)}</option>
              <option value="B">{formatTargetGroupForLang('B', lang)}</option>
            </select>

            <select
              aria-label={t.lmsFilterAllStatuses}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as LmsStatusFilter)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F5F7FC] text-xs font-bold text-slate-800 focus:border-[#0755C9] outline-none"
            >
              <option value="toutes">{t.lmsFilterAllStatuses}</option>
              <option value="publie">{t.lmsFilterPublished}</option>
              <option value="brouillon">{t.lmsFilterDrafts}</option>
            </select>
          </div>
        )}
      </div>

      {/* CÔTÉ PROF : Liste dédiée des Recherches ajoutées */}
      {isProfMode &&
        displayedLessons.some((l) => Boolean(l.recherche_URL?.trim())) && (
          <section
            aria-label={t.lessonsRecherchesTitle}
            className="bg-white rounded-[20px] border border-violet-200/90 p-5 sm:p-6 space-y-3 shadow-[0_4px_16px_rgba(15,23,42,0.03)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                {t.lessonsRecherchesTitle}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setRechercheModalTarget({
                    lesson: null,
                    classe: levelFilter !== 'Toutes' ? levelFilter : null,
                  })
                }
                className="px-3.5 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-xs font-extrabold transition-colors"
              >
                {t.lessonsAddRecherche}
              </button>
            </div>
            <div className="space-y-2">
              {displayedLessons
                .filter((l) => Boolean(l.recherche_URL?.trim()))
                .map((lesson) => (
                  <div
                    key={`recherche-row-${lesson.id}`}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <p className="text-sm font-bold text-slate-900 min-w-0">
                      <span dir="auto">{getTranslatedLessonTitle(lesson, lang)}</span>
                      <span className="text-slate-400 mx-1.5">-</span>
                      <span className="text-violet-700">
                        {lang === 'fr'
                          ? formatAnneePrimaire(lesson.classe)
                          : formatLevelForLang(lesson.classe, lang)}
                      </span>
                      {lang === 'fr' && (
                        <span className="text-xs font-semibold text-slate-500 ms-1.5">
                          ({lesson.classe})
                        </span>
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenLessonRubric(lesson, 'recherche')}
                        className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {t.lessonsViewBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRechercheModalTarget({ lesson, classe: lesson.classe })
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {t.lessonsEditBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecherche(lesson)}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {t.lessonsDeleteBtn}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}

      {/* 4. GRILLE DES CARTES DE LEÇONS LMS */}
      {displayedLessons.length === 0 ? (
        <div className="bg-white rounded-[20px] border border-slate-200/90 p-10 text-center shadow-[0_6px_24px_rgba(15,23,42,0.04)]">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#EEF4FF] text-[#0755C9] flex items-center justify-center">
            <BookOpen className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            {hasActiveFilters ? t.lessonsEmptySearch : t.lessonsEmptyTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
            {isProfMode ? t.lessonsEmptySubProf : t.lessonsEmptySubStudent}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayedLessons.map((lesson, idx) => {
            const rawEx = exercises.find(
              (ex) => ex.lessonId === lesson.id && ex.type === 'exercice'
            );
            const rawEv = exercises.find(
              (ex) => ex.lessonId === lesson.id && ex.type === 'evaluation'
            );
            const visibleEx = filterExerciseForStudent(rawEx, lesson);
            const visibleEv = filterExerciseForStudent(rawEv, lesson);
            const progress = computeLessonProgress({
              lesson,
              exercice: visibleEx,
              evaluation: visibleEv,
              results,
              studentId: student?.id ?? null,
              consulted: consultedByLesson[lesson.id],
              includeDraftExercises: isProfMode,
            });

            return (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                lessonIndex={idx}
                progress={progress}
                lang={lang}
                t={t}
                isProfMode={isProfMode}
                togglingVisibilityId={togglingVisibilityId}
                onOpenRubric={handleOpenLessonRubric}
                onToggleVisibility={handleToggleLessonVisibility}
                onOpenEdit={handleOpenEditLesson}
                onRequestDelete={setLessonToDelete}
                onOpenRechercheModal={(target) =>
                  setRechercheModalTarget({ lesson: target, classe: target.classe })
                }
              />
            );
          })}
        </div>
      )}

      {isProfMode && rechercheModalTarget && (
        <ProfRechercheForm
          lessons={lessons}
          initialLesson={rechercheModalTarget.lesson}
          initialClasse={rechercheModalTarget.classe}
          onSave={handleSaveRecherche}
          onClose={() => setRechercheModalTarget(null)}
        />
      )}

      {isProfMode && editingLesson && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-lesson-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEditLesson}
            className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <h3
              id="edit-lesson-modal-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              ✏️ Modifier la leçon
            </h3>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="edit-lesson-title"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Titre de la leçon
                </label>
                <input
                  id="edit-lesson-title"
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0755C9] outline-none text-sm font-semibold"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-lesson-classe"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Niveau / Classe
                  </label>
                  <select
                    id="edit-lesson-classe"
                    value={editClasse}
                    onChange={(e) => setEditClasse(e.target.value as NiveauClasse)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                  >
                    {CLASSES.map((c) => (
                      <option key={c} value={c}>
                        {formatAnneePrimaire(c)} ({c})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="edit-lesson-groupe"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Groupe
                  </label>
                  <select
                    id="edit-lesson-groupe"
                    value={editGroupe}
                    onChange={(e) => setEditGroupe(e.target.value as TargetGroupe)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                  >
                    {TARGET_GROUPES.map((g) => (
                      <option key={g} value={g}>
                        {g === 'Tous' ? 'Tous (Groupes A et B)' : `Groupe ${g}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingEditLesson}
                onClick={() => setEditingLesson(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingEditLesson || !editTitle.trim()}
                className="px-5 py-2 rounded-xl bg-[#0755C9] hover:bg-[#0647AD] disabled:opacity-60 text-white text-sm font-bold"
              >
                {savingEditLesson ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isProfMode && lessonToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-lesson-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-lesson-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Voulez-vous vraiment supprimer cette leçon ?
            </h3>
            <p className="text-sm text-slate-600">
              La leçon <strong>{lessonToDelete.titre}</strong> sera supprimée définitivement.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingLesson}
                onClick={() => setLessonToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingLesson}
                onClick={handleConfirmDeleteLesson}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {deletingLesson ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
