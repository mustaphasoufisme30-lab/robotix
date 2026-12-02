import { useState } from 'react';
import { ArrowLeft, Plus, Trash2, BookOpen, Puzzle, ClipboardCheck } from 'lucide-react';
import type {
  Exercise,
  ExerciseQuestion,
  Lesson,
  NiveauClasse,
  Result,
  School,
  Student,
} from '../types';
import { CLASSES } from '../utils/robotixLogic';
import { LessonResumeTab } from './LessonResumeTab';
import { ExerciseProfBuilder } from './ExerciseProfBuilder';
import { QuizPlayer } from './QuizPlayer';

interface LessonsViewProps {
  lessons: Lesson[];
  exercises: Exercise[];
  results: Result[];
  student: Student | null;
  school: School | null;
  isProfMode: boolean;
  initialLessonId?: string | null;
  onClearInitialLesson?: () => void;
  onCreateLesson: (titre: string, niveau: NiveauClasse) => Promise<string>;
  onUpdateLesson: (lessonId: string, patch: Partial<Lesson>) => Promise<void>;
  onDeleteLesson: (lessonId: string) => Promise<void>;
  onSaveExercise: (
    lessonId: string,
    type: 'exercice' | 'evaluation',
    questions: ExerciseQuestion[],
    statut: 'brouillon' | 'publie'
  ) => Promise<void>;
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
  onRecordResult,
}: LessonsViewProps) {
  const [selectedLevel, setSelectedLevel] = useState<NiveauClasse>(
    student?.classe ?? 'CE2'
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(
    initialLessonId ?? null
  );
  const [subTab, setSubTab] = useState<'resume' | 'exercice' | 'evaluation'>('resume');

  // Création d'une leçon (Mode Prof)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const activeLesson =
    lessons.find((l) => l.id === (selectedLessonId ?? initialLessonId)) ?? null;

  const levelLessons = lessons.filter((l) => l.niveau === selectedLevel);

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newLessonTitle.trim()) {
      setCreateError('Entre un titre de leçon (ex : Scratch 1 : Le lutin).');
      return;
    }
    setCreating(true);
    try {
      const id = await onCreateLesson(newLessonTitle.trim(), selectedLevel);
      setNewLessonTitle('');
      setShowCreateForm(false);
      setSelectedLessonId(id);
      setSubTab('resume');
    } catch {
      setCreateError('Impossible de créer la leçon dans Firestore.');
    } finally {
      setCreating(false);
    }
  };

  // --- VUE DÉTAIL D'UNE LEÇON (3 SOUS-ONGLETS : RÉSUMÉ / EXERCICE / ÉVALUATION) ---
  if (activeLesson) {
    const lessonExercice = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'exercice'
    );
    const lessonEvaluation = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'evaluation'
    );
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
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Retour aux leçons ({activeLesson.niveau})</span>
          </button>

          {isProfMode && (
            <button
              type="button"
              onClick={async () => {
                await onDeleteLesson(activeLesson.id);
                setSelectedLessonId(null);
                onClearInitialLesson?.();
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Supprimer cette leçon</span>
            </button>
          )}
        </div>

        {/* En-tête de la leçon + 3 sous-onglets */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6">
          <p className="text-xs font-semibold text-blue-600 mb-1">
            {LEVEL_EMOJIS[activeLesson.niveau]} Niveau {activeLesson.niveau}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-5">
            {activeLesson.titre}
          </h1>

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
              <span>Résumé</span>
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
              <span>Exercice</span>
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
              <span>Évaluation</span>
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
                type="exercice"
                existingExercise={lessonExercice}
                onSaveExercise={onSaveExercise}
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
                type="evaluation"
                existingExercise={lessonEvaluation}
                onSaveExercise={onSaveExercise}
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
      </div>
    );
  }

  // --- VUE SÉLECTION DU NIVEAU + LISTE DES LEÇONS ---
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">
            📚 Leçons de Robotique & Scratch
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Choisis ton niveau scolaire (CP à 6ème) pour ouvrir tes leçons synchronisées en temps réel.
          </p>
        </div>

        {isProfMode && (
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Créer une leçon</span>
          </button>
        )}
      </div>

      {/* Sélecteur de niveau CP à 6ème */}
      <div
        role="tablist"
        aria-label="Choisir le niveau scolaire"
        className="grid grid-cols-3 sm:grid-cols-6 gap-2.5"
      >
        {CLASSES.map((level) => {
          const active = selectedLevel === level;
          const count = lessons.filter((l) => l.niveau === level).length;
          return (
            <button
              key={level}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedLevel(level)}
              className={`p-3.5 rounded-2xl border-2 text-center transition-all ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-blue-300'
              }`}
            >
              <div className="text-2xl mb-1" aria-hidden="true">
                {LEVEL_EMOJIS[level]}
              </div>
              <div className="font-display text-base font-extrabold">{level}</div>
              <div
                className={`text-xs mt-0.5 tabular-nums ${
                  active ? 'text-blue-100' : 'text-slate-500'
                }`}
              >
                {count} {count > 1 ? 'leçons' : 'leçon'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Formulaire Prof : Créer une leçon */}
      {isProfMode && showCreateForm && (
        <form
          onSubmit={handleCreateLesson}
          className="bg-white rounded-3xl border-2 border-blue-200 p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            ➕ Nouvelle leçon pour le niveau {selectedLevel}
          </h2>
          {createError && (
            <p role="alert" className="text-sm font-semibold text-rose-600">
              ⚠️ {createError}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newLessonTitle}
              onChange={(e) => setNewLessonTitle(e.target.value)}
              placeholder="Ex : Scratch 1 : Le lutin"
              aria-label="Titre de la leçon"
              className="flex-1 px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium"
            />
            <button
              type="submit"
              disabled={creating}
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold whitespace-nowrap"
            >
              {creating ? 'Création…' : 'Enregistrer la leçon'}
            </button>
          </div>
        </form>
      )}

      {/* Liste des leçons du niveau */}
      {levelLessons.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
          <div className="text-5xl mb-3">{LEVEL_EMOJIS[selectedLevel]}</div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            Aucune leçon pour le niveau {selectedLevel}
          </h2>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
            {isProfMode
              ? `Clique sur « Créer une leçon » pour ajouter ta première leçon de ${selectedLevel} dans Firestore.`
              : 'Ton Professeur ajoutera bientôt de nouvelles leçons pour cette classe !'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {levelLessons.map((lesson, idx) => {
            const hasPublishedEx = exercises.some(
              (ex) => ex.lessonId === lesson.id && ex.type === 'exercice' && ex.statut === 'publie'
            );
            const hasPublishedEval = exercises.some(
              (ex) => ex.lessonId === lesson.id && ex.type === 'evaluation' && ex.statut === 'publie'
            );

            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => {
                  setSelectedLessonId(lesson.id);
                  setSubTab('resume');
                }}
                className="text-left bg-white hover:border-blue-400 rounded-3xl border border-slate-200 p-6 transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">
                    Leçon {idx + 1} · {lesson.niveau} ·{' '}
                    {lesson.statut === 'publie' ? 'Résumé publié ✅' : 'Résumé en préparation'}
                  </p>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    {lesson.titre}
                  </h3>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
                  <span>📖 Résumé</span>
                  <span aria-hidden="true">·</span>
                  <span>{hasPublishedEx ? '🧩 Exercice prêt' : '🧩 Exercice'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{hasPublishedEval ? '🎯 Évaluation prête' : '🎯 Évaluation'}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
