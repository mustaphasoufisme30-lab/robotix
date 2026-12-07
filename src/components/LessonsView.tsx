import { useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  BookOpen,
  Puzzle,
  ClipboardCheck,
  Search,
  GraduationCap,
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
  formatTargetGroupLabel,
  normalizeAnswerText,
} from '../utils/robotixLogic';
import { getContenuPourEleve } from '../utils/studentFilter';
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

export function LessonsView({
  lessons,
  exercises,
  results,
  student,
  school,
  isProfMode,
  initialLessonId,
  onClearInitialLesson,
  onCreateLesson,
  onUpdateLesson,
  onDeleteLesson,
  onSaveExercise,
  onDeleteExercise,
  onRecordResult,
}: LessonsViewProps) {
  const { lang, t } = useLanguage();
  // Filtres Mode Prof uniquement ("Voir par Classe : Toutes / CP / CE1 / CE2 / CM1 / CM2 / 6ème")
  const [profClassFilter, setProfClassFilter] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [profGroupFilter, setProfGroupFilter] = useState<'Tous' | TargetGroupe>('Tous');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(
    initialLessonId ?? null
  );
  const [subTab, setSubTab] = useState<'resume' | 'exercice' | 'evaluation' | 'recherche'>('resume');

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

  // CÔTÉ ÉLÈVE : filtrage obligatoire via la fonction unique verrouillée getContenuPourEleve
  // + masquage des leçons mises sur "Masquer" par le Prof
  const authorizedLessons: Lesson[] =
    isStudentOnly && student
      ? filterVisibleLessonsForStudent(
          getContenuPourEleve(student, lessons, school?.codeEcole)
        )
      : lessons;

  const hiddenOtherClassesCount =
    isStudentOnly && student ? Math.max(0, lessons.length - authorizedLessons.length) : 0;

  const displayedLessons: Lesson[] =
    isStudentOnly && student
      ? (() => {
          const q = normalizeAnswerText(searchQuery);
          if (!q) return authorizedLessons;
          return authorizedLessons.filter((l) =>
            normalizeAnswerText(`${l.titre} ${l.resume} ${l.contenu}`).includes(q)
          );
        })()
      : lessons.filter((l) => {
          if (profClassFilter !== 'Toutes' && (l.classe || l.niveau) !== profClassFilter) {
            return false;
          }
          if (profGroupFilter !== 'Tous' && l.groupe !== profGroupFilter) {
            return false;
          }
          const q = normalizeAnswerText(searchQuery);
          if (q) {
            const hay = normalizeAnswerText(`${l.titre} ${l.resume} ${l.contenu} ${l.classe}`);
            if (!hay.includes(q)) return false;
          }
          return true;
        });

  // L'élève ne peut JAMAIS ouvrir une leçon qui n'est pas dans ses leçons autorisées
  const activeLesson =
    authorizedLessons.find((l) => l.id === (selectedLessonId ?? initialLessonId)) ?? null;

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

  const handleOpenCreateForm = () => {
    setCreateError(null);
    if (!showCreateForm) {
      setNewLessonClasse(profClassFilter !== 'Toutes' ? profClassFilter : '');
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

  // --- VUE DÉTAIL D'UNE LEÇON (3 SOUS-ONGLETS : RÉSUMÉ / EXERCICE / ÉVALUATION) ---
  if (activeLesson) {
    const rawExercice = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'exercice'
    );
    const rawEvaluation = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'evaluation'
    );

    // Filtrage strict côté élève pour Exercice et Évaluation via getContenuPourEleve
    const lessonExercice = filterExerciseForStudent(rawExercice, activeLesson);
    const lessonEvaluation = filterExerciseForStudent(rawEvaluation, activeLesson);

    const existingExerciceResult = student
      ? results.find(
          (r) =>
            r.studentId === student.id &&
            r.lessonId === activeLesson.id &&
            (r.type ?? 'exercice') === 'exercice'
        ) ?? null
      : null;
    const existingEvaluationResult = student
      ? results.find(
          (r) =>
            r.studentId === student.id &&
            r.lessonId === activeLesson.id &&
            r.type === 'evaluation'
        ) ?? null
      : null;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setSelectedLessonId(null);
              onClearInitialLesson?.();
            }}
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>{t.lessonsBackToLessons}</span>
          </button>

          {isProfMode && (
            <div className="flex flex-wrap items-center gap-2">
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
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    !activeLesson.masquee
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.lessonsShowBtn}
                </button>
                <button
                  type="button"
                  disabled={togglingVisibilityId === activeLesson.id}
                  aria-pressed={Boolean(activeLesson.masquee)}
                  onClick={() => handleToggleLessonVisibility(activeLesson, true)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    activeLesson.masquee
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.lessonsHideBtn}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setLessonToDelete(activeLesson)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.lessonsDeleteThisLesson}</span>
              </button>
            </div>
          )}
        </div>

        {/* En-tête de la leçon + 4 sous-onglets */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <p className="text-xs font-semibold text-blue-600">
                  {LEVEL_EMOJIS[activeLesson.classe]}{' '}
                  {lang === 'fr'
                    ? `Classe ${activeLesson.classe} (${formatAnneePrimaire(activeLesson.classe)})`
                    : formatLevelForLang(activeLesson.classe, lang)}{' '}
                  · {formatTargetGroupForLang(activeLesson.groupe, lang)}
                </p>
                {isProfMode && activeLesson.masquee && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-[11px] font-extrabold text-amber-900">
                    {t.lessonsHiddenBadge}
                  </span>
                )}
              </div>
              <h1 dir="auto" className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                {getTranslatedLessonTitle(activeLesson, lang)}
              </h1>
            </div>

            {isProfMode && (
              <div className="flex flex-wrap items-center gap-2">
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
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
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
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                >
                  {TARGET_GROUPES.map((g) => (
                    <option key={g} value={g}>
                      {g === 'Tous' ? 'Groupe : Tous' : `Groupe ${g}`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Sections de la leçon"
            className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'resume'}
              onClick={() => setSubTab('resume')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'resume'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabResume}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'exercice'}
              onClick={() => setSubTab('exercice')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'exercice'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Puzzle className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabExercise}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'evaluation'}
              onClick={() => setSubTab('evaluation')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'evaluation'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabEvaluation}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'recherche'}
              onClick={() => setSubTab('recherche')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'recherche'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabRecherche}</span>
              {Boolean(activeLesson.recherche_URL?.trim()) && (
                <span className="w-2 h-2 rounded-full bg-indigo-500" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Contenu du sous-onglet actif */}
        {subTab === 'resume' && (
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
        )}

        {subTab === 'exercice' && (
          <div className="space-y-6">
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
              existingResult={existingExerciceResult}
              onRecordResult={onRecordResult}
            />
          </div>
        )}

        {subTab === 'evaluation' && (
          <div className="space-y-6">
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
              existingResult={existingEvaluationResult}
              onRecordResult={onRecordResult}
            />
          </div>
        )}

        {subTab === 'recherche' && (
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

  // --- VUE LISTE DES LEÇONS ---
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">
            {t.lessonsPageTitle}
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            {isProfMode
              ? t.lessonsPageSubProf
              : student
                ? t.lessonsPageSubStudent(student.classe, student.groupe)
                : t.lessonsPageSubProf}
          </p>
        </div>

        {isProfMode && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                setRechercheModalTarget({
                  lesson: null,
                  classe: profClassFilter !== 'Toutes' ? profClassFilter : null,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm"
            >
              <span>{t.lessonsAddRecherche}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreateForm}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsCreateLesson}</span>
            </button>
          </div>
        )}
      </div>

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

      {/* CÔTÉ ÉLÈVE : Badge obligatoire + compteur prouvant le filtrage strict */}
      {isStudentOnly && student && (
        <div
          data-testid="student-class-badge"
          className="rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4 sm:p-5 space-y-3 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center text-2xl shrink-0">
                {LEVEL_EMOJIS[student.classe]}
              </div>
              <div>
                <p className="font-display text-lg sm:text-xl font-extrabold flex items-center gap-2">
                  <GraduationCap className="w-5 h-5" aria-hidden="true" />
                  <span>
                    Tu es en {student.classe} - {student.groupe}
                  </span>
                </p>
                <p className="text-xs text-blue-100 mt-0.5">
                  Seules les leçons et évaluations de ta classe ({student.classe}) et de ton groupe s&apos;affichent ici.
                </p>
              </div>
            </div>
          </div>
          <div
            data-testid="student-lessons-filter-counter"
            className="rounded-xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs sm:text-sm font-bold text-white"
          >
            Leçons trouvées : {authorizedLessons.length} pour ta classe {student.classe} - Leçons
            cachées des autres classes : {hiddenOtherClassesCount}
          </div>
        </div>
      )}

      {/* CÔTÉ PROF : Filtre en haut "Voir par Classe : Toutes / CP / CE1 / CE2 / CM1 / CM2 / 6ème" + Groupe */}
      {isProfMode && (
        <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-extrabold text-slate-800">{t.lessonsViewByClass}</span>
            <div className="flex items-center gap-2">
              <label htmlFor="prof-lesson-group-filter" className="text-xs font-bold text-slate-600">
                {t.lessonsGroupFilter}
              </label>
              <select
                id="prof-lesson-group-filter"
                value={profGroupFilter}
                onChange={(e) => setProfGroupFilter(e.target.value as 'Tous' | TargetGroupe)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="Tous">{t.lessonsAllGroups}</option>
                <option value="A">{formatTargetGroupForLang('A', lang)}</option>
                <option value="B">{formatTargetGroupForLang('B', lang)}</option>
              </select>
            </div>
          </div>

          <div
            role="tablist"
            aria-label={t.lessonsViewByClass}
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={profClassFilter === 'Toutes'}
              onClick={() => setProfClassFilter('Toutes')}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors whitespace-nowrap ${
                profClassFilter === 'Toutes'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
              }`}
            >
              {t.lessonsAllClasses} ({lessons.length})
            </button>
            {CLASSES.map((level) => {
              const active = profClassFilter === level;
              const count = lessons.filter((l) => (l.classe || l.niveau) === level).length;
              return (
                <button
                  key={level}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setProfClassFilter(level)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <span aria-hidden="true">{LEVEL_EMOJIS[level]}</span>
                  <span>{level}</span>
                  <span
                    className={`text-xs font-mono ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Formulaire Prof : Créer une leçon (Classe et Groupe obligatoires) */}
      {isProfMode && showCreateForm && (
        <form
          onSubmit={handleCreateLesson}
          className="bg-white rounded-3xl border-2 border-blue-200 p-6 space-y-4"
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
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold text-slate-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold text-slate-900"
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
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold whitespace-nowrap"
            >
              {creating ? 'Création…' : 'Enregistrer la leçon'}
            </button>
          </div>
        </form>
      )}

      {/* Barre de recherche (filtre strictement les leçons autorisées côté élève) */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-slate-400 absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none"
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
          className="w-full ps-11 pe-4 py-3 rounded-2xl border border-slate-200 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm text-slate-900"
        />
      </div>

      {/* CÔTÉ PROF : Liste dédiée des Recherches ajoutées */}
      {isProfMode &&
        displayedLessons.some((l) => Boolean(l.recherche_URL?.trim())) && (
          <section
            aria-label={t.lessonsRecherchesTitle}
            className="bg-white rounded-3xl border border-indigo-200 p-5 sm:p-6 space-y-3"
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
                    classe: profClassFilter !== 'Toutes' ? profClassFilter : null,
                  })
                }
                className="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-extrabold transition-colors"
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
                      <span className="text-indigo-700">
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
                        onClick={() => {
                          setSelectedLessonId(lesson.id);
                          setSubTab('recherche');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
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

      {/* Liste des leçons */}
      {displayedLessons.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
          <div className="text-5xl mb-3">
            {isStudentOnly && student
              ? LEVEL_EMOJIS[student.classe]
              : profClassFilter !== 'Toutes'
                ? LEVEL_EMOJIS[profClassFilter]
                : '📚'}
          </div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            {searchQuery.trim() ? t.lessonsEmptySearch : t.lessonsEmptyTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
            {isProfMode ? t.lessonsEmptySubProf : t.lessonsEmptySubStudent}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {displayedLessons.map((lesson, idx) => {
            const rawEx = exercises.find(
              (ex) => ex.lessonId === lesson.id && ex.type === 'exercice'
            );
            const rawEv = exercises.find(
              (ex) => ex.lessonId === lesson.id && ex.type === 'evaluation'
            );
            const visibleEx = filterExerciseForStudent(rawEx, lesson);
            const visibleEv = filterExerciseForStudent(rawEv, lesson);
            const hasPublishedEx =
              visibleEx?.statut === 'publie' &&
              (visibleEx.questions.length > 0 || Boolean(visibleEx.fichier_URL));
            const hasPublishedEval = visibleEv?.statut === 'publie';
            const hasRecherche = Boolean(lesson.recherche_URL?.trim());
            const isHidden = lesson.masquee === true;
            const translatedTitle = getTranslatedLessonTitle(lesson, lang);

            return (
              <article
                key={lesson.id}
                className={`min-w-0 rounded-3xl border p-5 sm:p-6 transition-all flex flex-col justify-between gap-4 ${
                  isProfMode && isHidden
                    ? 'bg-amber-50/35 border-amber-300 hover:border-amber-400'
                    : 'bg-white border-slate-200 hover:border-blue-400'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLessonId(lesson.id);
                    setSubTab('resume');
                  }}
                  className="text-start space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-extrabold text-blue-700">
                        {LEVEL_EMOJIS[lesson.classe]}{' '}
                        {lang === 'fr'
                          ? `${lesson.classe} · ${formatAnneePrimaire(lesson.classe)}`
                          : formatLevelForLang(lesson.classe, lang)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700">
                        {formatTargetGroupForLang(lesson.groupe, lang)}
                      </span>
                      {isProfMode && isHidden && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-xs font-extrabold text-amber-900">
                          {t.lessonsHiddenBadge}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-slate-500">
                        · {t.lessonsNumberLabel(idx + 1)} ·{' '}
                        {lesson.statut === 'publie' ? t.lessonsPublished : t.lessonsDraft}
                      </span>
                    </div>
                    <h3 dir="auto" className="font-display text-xl font-extrabold text-slate-900">
                      {translatedTitle}
                    </h3>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
                    <span>📖 {t.lessonsTabResume}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {hasPublishedEx ? t.lessonsReadyExercise : `🧩 ${t.lessonsTabExercise}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {hasPublishedEval ? t.lessonsReadyEval : `🎯 ${t.lessonsTabEvaluation}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={hasRecherche ? 'text-indigo-700 font-bold' : ''}>
                      {hasRecherche ? t.lessonsReadyRecherche : `🔍 ${t.lessonsTabRecherche}`}
                    </span>
                  </div>
                </button>

                {/* Barre d'actions Prof complète (Afficher/Masquer, Résumé, Recherche, Modifier, Supprimer) ou bouton Élève */}
                {isProfMode ? (
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        role="group"
                        aria-label={`Visibilité de ${lesson.titre}`}
                        className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
                      >
                        <button
                          type="button"
                          disabled={togglingVisibilityId === lesson.id}
                          aria-pressed={!isHidden}
                          onClick={() => handleToggleLessonVisibility(lesson, false)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            !isHidden
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t.lessonsShowBtn}
                        </button>
                        <button
                          type="button"
                          disabled={togglingVisibilityId === lesson.id}
                          aria-pressed={isHidden}
                          onClick={() => handleToggleLessonVisibility(lesson, true)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            isHidden
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t.lessonsHideBtn}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLessonId(lesson.id);
                            setSubTab('resume');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          📝 {t.lessonsTabResume}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (hasRecherche) {
                              setSelectedLessonId(lesson.id);
                              setSubTab('recherche');
                            } else {
                              setRechercheModalTarget({ lesson, classe: lesson.classe });
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                            hasRecherche
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          🔍 {t.lessonsTabRecherche}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditLesson(lesson)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          {t.lessonsEditBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLessonToDelete(lesson)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          {t.lessonsDeleteBtn}
                        </button>
                      </div>
                    </div>

                    {!hasRecherche && (
                      <button
                        type="button"
                        onClick={() =>
                          setRechercheModalTarget({ lesson, classe: lesson.classe })
                        }
                        className="w-full py-1.5 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-indigo-700 border border-dashed border-indigo-200 text-xs font-bold transition-colors"
                      >
                        {t.lessonsAddRecherche}
                      </button>
                    )}
                  </div>
                ) : hasRecherche ? (
                  <div className="pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLessonId(lesson.id);
                        setSubTab('recherche');
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold shadow-xs transition-colors flex items-center justify-center gap-2"
                    >
                      <span>{t.lessonsSeeRecherche}</span>
                    </button>
                  </div>
                ) : null}
              </article>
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold"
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
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold"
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
