import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Filter,
  GraduationCap,
  Hourglass,
  Play,
  Plus,
  Puzzle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Users,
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
  getLessonIllustrationPath,
  getLessonShortDescription,
  loadConsultedByStudent,
  markRubricConsulted,
  type ConsultedByLessonMap,
  type LmsAvailabilityFilter,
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
  getTranslatedLessonResume,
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

  // Filtres LMS modernes
  const [levelFilter, setLevelFilter] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [yearFilter, setYearFilter] = useState<'Toutes' | string>('Toutes');
  const [groupFilter, setGroupFilter] = useState<'Tous' | TargetGroupe>('Tous');
  const [statusFilter, setStatusFilter] = useState<LmsStatusFilter>('toutes');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<LmsAvailabilityFilter>('toutes');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [classDetailsOpen, setClassDetailsOpen] = useState(false);
  const [laptopErr, setLaptopErr] = useState(false);
  const [detailImgErr, setDetailImgErr] = useState(false);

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

  useEffect(() => {
    setDetailImgErr(false);
  }, [selectedLessonId]);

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
        exercises,
        isProfMode,
        levelFilter,
        yearFilter,
        groupFilter,
        statusFilter,
        availabilityFilter,
        searchQuery,
      }),
    [
      authorizedLessons,
      exercises,
      isProfMode,
      levelFilter,
      yearFilter,
      groupFilter,
      statusFilter,
      availabilityFilter,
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

  // Progression par leçon affichée + leçon suivante recommandée pour le bouton global
  const displayedProgressList = useMemo(
    () =>
      displayedLessons.map((lesson) => {
        const rawEx = exercises.find(
          (ex) => ex.lessonId === lesson.id && ex.type === 'exercice'
        );
        const rawEv = exercises.find(
          (ex) => ex.lessonId === lesson.id && ex.type === 'evaluation'
        );
        const visibleEx = isStudentOnly && student && rawEx
          ? getContenuPourEleve(
              student,
              [
                {
                  ...rawEx,
                  codeEcole: rawEx.codeEcole || lesson.codeEcole,
                  classe: rawEx.classe || lesson.classe || lesson.niveau,
                  groupe: rawEx.groupe || lesson.groupe,
                },
              ],
              school?.codeEcole
            )[0]
          : rawEx;
        const visibleEv = isStudentOnly && student && rawEv
          ? getContenuPourEleve(
              student,
              [
                {
                  ...rawEv,
                  codeEcole: rawEv.codeEcole || lesson.codeEcole,
                  classe: rawEv.classe || lesson.classe || lesson.niveau,
                  groupe: rawEv.groupe || lesson.groupe,
                },
              ],
              school?.codeEcole
            )[0]
          : rawEv;

        return {
          lesson,
          progress: computeLessonProgress({
            lesson,
            exercice: visibleEx,
            evaluation: visibleEv,
            results,
            studentId: student?.id ?? null,
            consulted: consultedByLesson[lesson.id],
            includeDraftExercises: isProfMode,
          }),
        };
      }),
    [
      displayedLessons,
      exercises,
      isStudentOnly,
      student,
      school?.codeEcole,
      results,
      consultedByLesson,
      isProfMode,
    ]
  );

  const recommendedContinue = useMemo(() => {
    if (displayedProgressList.length === 0) return null;
    const inProgress = displayedProgressList.find(
      (item) => item.progress.completedCount > 0 && !item.progress.isLessonCompleted
    );
    if (inProgress) return inProgress;
    const notStarted = displayedProgressList.find(
      (item) => !item.progress.isLessonCompleted
    );
    return notStarted ?? displayedProgressList[0];
  }, [displayedProgressList]);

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
    availabilityFilter !== 'toutes' ||
    (isProfMode &&
      (levelFilter !== 'Toutes' ||
        yearFilter !== 'Toutes' ||
        groupFilter !== 'Tous' ||
        statusFilter !== 'toutes'));

  const resetFilters = () => {
    setSearchQuery('');
    setAvailabilityFilter('toutes');
    setLevelFilter('Toutes');
    setYearFilter('Toutes');
    setGroupFilter('Tous');
    setStatusFilter('toutes');
  };

  // --- VUE INTÉRIEURE DES LEÇONS (Section 9) ---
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
    const translatedTitle = getTranslatedLessonTitle(activeLesson, lang);
    const translatedDesc = getLessonShortDescription({
      resume: getTranslatedLessonResume(activeLesson, lang),
      contenu: activeLesson.contenu,
    });
    const detailImg = getLessonIllustrationPath(activeLesson.titre);

    return (
      <div className="space-y-5">
        {/* En-tête de lecture LMS avec illustration, description, niveau/groupe et barre de progression */}
        <section className="bg-white rounded-[22px] border border-slate-200/90 shadow-[0_8px_28px_rgba(15,23,42,0.05)] p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedLessonId(null);
                onClearInitialLesson?.();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] hover:bg-[#EEF4FF] hover:border-blue-200 text-xs sm:text-sm font-bold text-[#102A63] hover:text-[#155EEF] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>{t.lessonsBackToLessons}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
              <span className="text-[#155EEF] tabular-nums">
                {t.lessonsNumberLabel(Number(activeLessonNum))}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className={isPublished ? 'text-emerald-700' : 'text-amber-700'}>
                {isPublished ? t.lmsPublishedPill : t.lmsDraftPill}
              </span>
              {isProfMode && activeLesson.masquee && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-amber-700">{t.lessonsHiddenBadge}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#F4F8FF] border border-blue-100 overflow-hidden flex items-center justify-center p-1.5 shrink-0">
              {!detailImgErr ? (
                <img
                  src={detailImg}
                  alt={translatedTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setDetailImgErr(true)}
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                <BookOpen className="w-9 h-9 text-[#155EEF]" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs sm:text-sm font-bold text-slate-500 flex flex-wrap items-center gap-2">
                <span className="text-[#155EEF]">
                  {LEVEL_EMOJIS[activeLesson.classe]}{' '}
                  {lang === 'fr'
                    ? `${activeLesson.classe} · ${formatAnneePrimaire(activeLesson.classe)}`
                    : formatLevelForLang(activeLesson.classe, lang)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-purple-700">
                  {formatTargetGroupForLang(activeLesson.groupe, lang)}
                </span>
              </p>
              <h1
                dir="auto"
                className="font-display text-2xl sm:text-3xl font-extrabold text-[#102A63] leading-tight"
              >
                {translatedTitle}
              </h1>
              {translatedDesc && (
                <p dir="auto" className="text-xs sm:text-sm text-slate-600 line-clamp-2">
                  {translatedDesc}
                </p>
              )}
            </div>

            {isProfMode && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  role="group"
                  aria-label="Visibilité de la leçon pour les élèves"
                  className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
                >
                  <button
                    type="button"
                    disabled={togglingVisibilityId === activeLesson.id}
                    aria-pressed={!activeLesson.masquee}
                    onClick={() => handleToggleLessonVisibility(activeLesson, false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      !activeLesson.masquee
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.lessonsShowBtn.replace(/^[^\p{L}\p{N}]+/u, '')}
                  </button>
                  <button
                    type="button"
                    disabled={togglingVisibilityId === activeLesson.id}
                    aria-pressed={Boolean(activeLesson.masquee)}
                    onClick={() => handleToggleLessonVisibility(activeLesson, true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      activeLesson.masquee
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.lessonsHideBtn.replace(/^[^\p{L}\p{N}]+/u, '')}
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
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-slate-800"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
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
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-slate-800"
                >
                  {TARGET_GROUPES.map((g) => (
                    <option key={g} value={g}>
                      {g === 'Tous' ? 'Groupe : Tous' : `Groupe ${g}`}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setLessonToDelete(activeLesson)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.lessonsDeleteThisLesson}</span>
                </button>
              </div>
            )}
          </div>

          {/* Barre de progression individuelle + État réel des 4 rubriques */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="text-slate-700">
                {t.lmsProgressOverview} ·{' '}
                <span className="text-[#155EEF] tabular-nums">
                  {t.lmsProgressLabel(activeProgress.completedCount, activeProgress.totalRubrics)}
                </span>
              </span>
              <span className="text-slate-500 tabular-nums">
                {activeProgress.percent} % · {t.lmsRemainingLabel(activeProgress.remainingAvailableCount)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={activeProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  activeProgress.isLessonCompleted
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-[#155EEF] to-[#3B82F6]'
                }`}
                style={{ width: `${activeProgress.percent}%` }}
              />
            </div>
          </div>

          {/* Barre des 4 onglets : Résumé | Exercices | Évaluation | Recherche */}
          <div
            role="tablist"
            aria-label="Sections de la leçon"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-[#F7F9FC] border border-slate-200/80 rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'resume'}
              onClick={() => setSubTab('resume')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                subTab === 'resume'
                  ? 'bg-[#155EEF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-[#102A63]'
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
                  ? 'bg-[#155EEF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-[#102A63]'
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
                  ? 'bg-[#155EEF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-[#102A63]'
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
                  ? 'bg-[#155EEF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-[#102A63]'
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
        </section>

        {/* Panneaux montés avec masquage CSS `hidden` pour préserver les réponses QuizPlayer */}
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-[#F7F9FC] hover:bg-slate-100 disabled:opacity-45 disabled:pointer-events-none text-xs sm:text-sm font-extrabold text-[#102A63] transition-colors"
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
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#155EEF] hover:bg-[#114ED2] disabled:opacity-45 disabled:pointer-events-none text-xs sm:text-sm font-extrabold text-white shadow-xs transition-colors"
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

  // --- PLATEFORME LMS PREMIUM : TABLEAU DE BORD + ESPACE DE CLASSE + MES APPRENTISSAGES ---
  const primaryCtaLabel =
    recommendedContinue && recommendedContinue.progress.completedCount === 0
      ? t.lmsStartLearningCta
      : recommendedContinue && recommendedContinue.progress.isLessonCompleted
        ? t.lmsReviewLearningCta
        : t.lmsContinueLearningCta;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 3. BANNIÈRE DE BIENVENUE LMS */}
      <section className="relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#155EEF] via-[#1D6BFF] to-[#2B7FFF] text-white p-4 sm:p-6 shadow-[0_12px_30px_rgba(21,94,239,0.22)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -end-10 w-56 h-56 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <GraduationCap className="w-7 h-7 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white leading-snug">
                {t.lmsWelcomeTitle}
              </h1>
              <p className="text-xs sm:text-sm text-blue-100 mt-0.5">{t.lmsWelcomeSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isProfMode ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setRechercheModalTarget({
                      lesson: null,
                      classe: levelFilter !== 'Toutes' ? levelFilter : null,
                    })
                  }
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.lessonsAddRecherche.replace(/^[^\p{L}\p{N}]+/u, '')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenCreateForm}
                  className="px-4 py-2 rounded-xl bg-white text-[#155EEF] hover:bg-blue-50 text-xs font-extrabold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.lessonsCreateLesson}</span>
                </button>
              </>
            ) : (
              onBackToHome && (
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  <span>{t.lmsBackHome}</span>
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* 3. CARTES STATISTIQUES RÉELLES (4 indicateurs centrés comme sur le modèle) */}
      <section
        aria-label="Statistiques des leçons"
        className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4"
      >
        <div className="bg-white rounded-[18px] border border-slate-200/85 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] text-center flex flex-col items-center justify-center gap-1">
          <div className="w-9 h-9 rounded-xl bg-[#EEF4FF] text-[#155EEF] flex items-center justify-center">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl sm:text-[26px] font-extrabold text-[#102A63] tabular-nums leading-tight mt-0.5">
            {dashboardStats.totalLessons}
          </p>
          <p className="text-xs font-bold text-slate-600">{t.lmsKpiLessons}</p>
        </div>

        <div className="bg-white rounded-[18px] border border-slate-200/85 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] text-center flex flex-col items-center justify-center gap-1">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl sm:text-[26px] font-extrabold text-[#102A63] tabular-nums leading-tight mt-0.5">
            {dashboardStats.completedLessons}
          </p>
          <p className="text-xs font-bold text-slate-600">{t.lmsKpiCompleted}</p>
        </div>

        <div className="bg-white rounded-[18px] border border-slate-200/85 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] text-center flex flex-col items-center justify-center gap-1">
          <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl sm:text-[26px] font-extrabold text-[#102A63] tabular-nums leading-tight mt-0.5">
            {dashboardStats.overallPercent}%
          </p>
          <p className="text-xs font-bold text-slate-600">{t.lmsKpiProgress}</p>
        </div>

        <div className="bg-white rounded-[18px] border border-slate-200/85 p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] text-center flex flex-col items-center justify-center gap-1">
          <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <Hourglass className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl sm:text-[26px] font-extrabold text-[#102A63] tabular-nums leading-tight mt-0.5">
            {dashboardStats.remainingLessons}
          </p>
          <p className="text-xs font-bold text-slate-600">{t.lmsKpiRemaining}</p>
        </div>
      </section>

      {/* 4. ESPACE DE CLASSE */}
      <section
        data-testid={isStudentOnly && student ? 'student-class-badge' : 'lms-class-space-card'}
        className="rounded-[20px] bg-gradient-to-r from-[#EEF4FF] via-[#F4F8FF] to-[#EEF4FF] border border-blue-200/80 p-4 sm:p-5 shadow-[0_4px_18px_rgba(21,94,239,0.06)] space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-20 h-16 sm:w-24 sm:h-[72px] rounded-2xl bg-white border border-blue-100 overflow-hidden flex items-center justify-center shrink-0 p-1">
              {!laptopErr ? (
                <img
                  src="/src/assets/images/lms_class_laptop_1796907861035.jpg"
                  alt="Espace de classe"
                  referrerPolicy="no-referrer"
                  onError={() => setLaptopErr(true)}
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                <GraduationCap className="w-8 h-8 text-[#155EEF]" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <p className="text-xs font-extrabold text-[#155EEF]">
                {isStudentOnly && student
                  ? `${student.classe} · ${student.groupe}`
                  : school?.nomEcole || t.lmsHeaderSubtitle}
              </p>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#102A63] leading-snug">
                {isStudentOnly && student
                  ? t.lmsStudentInClass(student.classe, student.groupe)
                  : t.lmsProfSpaceTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600">
                {isStudentOnly && student ? (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-[#155EEF]" aria-hidden="true" />
                      <span>
                        {lang === 'fr'
                          ? formatAnneePrimaire(student.classe)
                          : formatLevelForLang(student.classe, lang)}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#155EEF]" aria-hidden="true" />
                      <span>{student.groupe}</span>
                    </span>
                  </>
                ) : (
                  <span className="tabular-nums">
                    {t.lmsAvailableLessonsChip(dashboardStats.publishedLessons)} ·{' '}
                    {t.lmsAvailableEvalsChip(dashboardStats.availableEvaluationsCount)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setClassDetailsOpen((prev) => !prev)}
            className="self-start sm:self-center px-4 py-2 rounded-xl bg-white hover:bg-[#155EEF] text-[#155EEF] hover:text-white border border-blue-200/80 text-xs font-extrabold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs"
          >
            <span>{t.lmsSeeDetails}</span>
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>

        {/* Détails de classe dépliables + compteur strict côté élève */}
        {(classDetailsOpen || (isStudentOnly && student)) && (
          <div
            data-testid={
              isStudentOnly && student ? 'student-lessons-filter-counter' : 'lms-class-details-panel'
            }
            className="pt-2.5 border-t border-blue-200/60 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#102A63]"
          >
            {isStudentOnly && student ? (
              <span>
                Leçons trouvées : {authorizedLessons.length} pour ta classe {student.classe} -
                Leçons cachées des autres classes : {hiddenOtherClassesCount}
              </span>
            ) : (
              <span>
                {t.lmsAvailableLessonsChip(dashboardStats.totalLessons)} ·{' '}
                {t.lmsAvailableEvalsChip(dashboardStats.availableEvaluationsCount)} ·{' '}
                {dashboardStats.inProgressLessons} en cours · {dashboardStats.completedLessons}{' '}
                terminées
              </span>
            )}
            <span className="text-[#155EEF] font-extrabold tabular-nums">
              {t.lmsAvailableEvalsChip(dashboardStats.availableEvaluationsCount)}
            </span>
          </div>
        )}
      </section>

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

      {/* Formulaire Prof : Créer une leçon (Classe et Groupe obligatoires) */}
      {isProfMode && showCreateForm && (
        <form
          onSubmit={handleCreateLesson}
          className="bg-white rounded-[20px] border-2 border-blue-200 p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-display text-lg font-extrabold text-[#102A63]">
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
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#155EEF] outline-none text-sm font-medium"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#155EEF] outline-none text-sm font-semibold text-slate-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#155EEF] outline-none text-sm font-semibold text-slate-900"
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
              className="px-6 py-2.5 rounded-xl bg-[#155EEF] hover:bg-[#114ED2] disabled:opacity-60 text-white text-sm font-bold whitespace-nowrap"
            >
              {creating ? 'Création…' : 'Enregistrer la leçon'}
            </button>
          </div>
        </form>
      )}

      {/* 8. RECHERCHE ET FILTRES MODERNES */}
      <div className="space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={t.lmsSearchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isStudentOnly && student
                  ? t.lessonsSearchPlaceholderStudent(student.classe)
                  : t.lmsSearchPlaceholder
              }
              className="w-full ps-11 pe-4 py-3 rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)] focus:border-[#155EEF] focus:ring-2 focus:ring-blue-100 outline-none text-sm text-slate-900"
            />
          </div>

          <button
            type="button"
            aria-expanded={filtersExpanded}
            onClick={() => setFiltersExpanded((prev) => !prev)}
            className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm font-extrabold transition-colors inline-flex items-center gap-2 whitespace-nowrap shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
              filtersExpanded || hasActiveFilters
                ? 'bg-[#EEF4FF] border-blue-200 text-[#155EEF]'
                : 'bg-white border-slate-200/90 text-[#102A63] hover:border-blue-300'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.lmsFiltersBtn}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${filtersExpanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {filtersExpanded && (
          <div className="bg-white rounded-[18px] border border-slate-200/90 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#102A63]">
                <Filter className="w-3.5 h-3.5 text-[#155EEF]" aria-hidden="true" />
                <span>{t.lmsFiltersBtn}</span>
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.lmsFilterReset}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Filtre Disponibilité accessible à tous */}
              <select
                aria-label={t.lmsFilterAvailability}
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value as LmsAvailabilityFilter)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-slate-800 focus:border-[#155EEF] outline-none"
              >
                <option value="toutes">{t.lmsFilterAvailAll}</option>
                <option value="avec_resume">{t.lmsFilterAvailResume}</option>
                <option value="avec_exercice">{t.lmsFilterAvailExercice}</option>
                <option value="avec_evaluation">{t.lmsFilterAvailEval}</option>
                <option value="avec_recherche">{t.lmsFilterAvailRecherche}</option>
              </select>

              {/* Filtres Classe / Année / Groupe / Statut (Brouillons réservés au Professeur) */}
              {isProfMode && (
                <>
                  <select
                    aria-label={t.lmsFilterAllLevels}
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value as 'Toutes' | NiveauClasse)}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-slate-800 focus:border-[#155EEF] outline-none"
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
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-slate-800 focus:border-[#155EEF] outline-none"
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
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-slate-800 focus:border-[#155EEF] outline-none"
                  >
                    <option value="Tous">{t.lmsFilterAllGroups}</option>
                    <option value="A">{formatTargetGroupForLang('A', lang)}</option>
                    <option value="B">{formatTargetGroupForLang('B', lang)}</option>
                  </select>

                  <select
                    aria-label={t.lmsFilterAllStatuses}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as LmsStatusFilter)}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-slate-800 focus:border-[#155EEF] outline-none"
                  >
                    <option value="toutes">{t.lmsFilterAllStatuses}</option>
                    <option value="publie">{t.lmsFilterPublished}</option>
                    <option value="brouillon">{t.lmsFilterDrafts}</option>
                  </select>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 5. BIBLIOTHÈQUE DES LEÇONS : "Mes apprentissages" */}
      <section aria-label={t.lmsMyLearnings} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#EEF4FF] text-[#155EEF] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#102A63] leading-tight">
                {t.lmsMyLearnings}
              </h2>
              <div className="h-0.5 w-28 rounded-full bg-[#155EEF] mt-1" />
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 tabular-nums">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{t.lmsLessonsCountFound(displayedLessons.length)}</span>
          </span>
        </div>

        {displayedProgressList.length === 0 ? (
          <div className="bg-white rounded-[20px] border border-slate-200/90 p-10 text-center shadow-[0_6px_24px_rgba(15,23,42,0.04)]">
            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#EEF4FF] text-[#155EEF] flex items-center justify-center">
              <BookOpen className="w-7 h-7" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-extrabold text-[#102A63]">
              {hasActiveFilters ? t.lessonsEmptySearch : t.lessonsEmptyTitle}
            </h3>
            <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
              {isProfMode ? t.lessonsEmptySubProf : t.lessonsEmptySubStudent}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            {displayedProgressList.map(({ lesson, progress }, idx) => (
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
            ))}
          </div>
        )}
      </section>

      {/* CÔTÉ PROF : Liste dédiée des Recherches ajoutées */}
      {isProfMode &&
        displayedLessons.some((l) => Boolean(l.recherche_URL?.trim())) && (
          <section
            aria-label={t.lessonsRecherchesTitle}
            className="bg-white rounded-[20px] border border-violet-200/90 p-5 space-y-3 shadow-[0_4px_16px_rgba(15,23,42,0.03)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#102A63]">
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
                    className="rounded-2xl border border-slate-200 bg-[#F7F9FC] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <p className="text-sm font-bold text-[#102A63] min-w-0">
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

      {/* Bouton principal global d'apprentissage continu */}
      {recommendedContinue && (
        <div className="pt-1 flex justify-center">
          <button
            type="button"
            onClick={() =>
              handleOpenLessonRubric(
                recommendedContinue.lesson,
                recommendedContinue.progress.nextTab
              )
            }
            className="w-full sm:w-auto sm:min-w-[340px] px-7 py-3.5 rounded-full bg-gradient-to-r from-[#155EEF] to-[#1D6BFF] hover:from-[#114ED2] hover:to-[#155EEF] text-white text-sm sm:text-base font-extrabold shadow-[0_10px_24px_rgba(21,94,239,0.28)] transition-all flex items-center justify-center gap-3"
          >
            <Play className="w-4 h-4 fill-white shrink-0" aria-hidden="true" />
            <span>{primaryCtaLabel}</span>
            <ChevronRight className="w-5 h-5 rtl:rotate-180 shrink-0" aria-hidden="true" />
          </button>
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
              className="font-display text-lg font-extrabold text-[#102A63]"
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#155EEF] outline-none text-sm font-semibold"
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
                className="px-5 py-2 rounded-xl bg-[#155EEF] hover:bg-[#114ED2] disabled:opacity-60 text-white text-sm font-bold"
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
