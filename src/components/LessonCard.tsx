import { useState } from 'react';
import {
  Blocks,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Eye,
  EyeOff,
  Keyboard,
  Monitor,
  Mouse,
  Pencil,
  Puzzle,
  Search,
  Trash2,
} from 'lucide-react';
import type { Lesson } from '../types';
import { formatAnneePrimaire } from '../utils/robotixLogic';
import {
  formatLessonNumber,
  getLessonIllustrationPath,
  getLessonShortDescription,
  getLessonTopicKind,
  type LessonProgressSnapshot,
  type RubricId,
} from '../utils/lessonProgress';
import {
  formatLevelForLang,
  formatTargetGroupForLang,
  getTranslatedLessonResume,
  getTranslatedLessonTitle,
  type AppLang,
  type UiTranslations,
} from '../utils/i18n';

interface LessonCardProps {
  lesson: Lesson;
  lessonIndex: number;
  progress: LessonProgressSnapshot;
  lang: AppLang;
  t: UiTranslations;
  isProfMode: boolean;
  togglingVisibilityId: string | null;
  onOpenRubric: (lesson: Lesson, tab: RubricId) => void;
  onToggleVisibility: (lesson: Lesson, nextMasquee: boolean) => void;
  onOpenEdit: (lesson: Lesson) => void;
  onRequestDelete: (lesson: Lesson) => void;
  onOpenRechercheModal: (lesson: Lesson) => void;
}

function TopicFallbackIcon({ titre }: { titre: string }) {
  const kind = getLessonTopicKind(titre);
  const common = 'w-9 h-9 text-[#155EEF]';
  switch (kind) {
    case 'mouse':
      return <Mouse className={common} aria-hidden="true" />;
    case 'keyboard':
      return <Keyboard className={common} aria-hidden="true" />;
    case 'screen':
      return <Monitor className={common} aria-hidden="true" />;
    case 'scratch':
      return <Blocks className={common} aria-hidden="true" />;
    case 'robotics':
      return <Cpu className={common} aria-hidden="true" />;
    default:
      return <BookOpen className={common} aria-hidden="true" />;
  }
}

export function LessonCard({
  lesson,
  lessonIndex,
  progress,
  lang,
  t,
  isProfMode,
  togglingVisibilityId,
  onOpenRubric,
  onToggleVisibility,
  onOpenEdit,
  onRequestDelete,
  onOpenRechercheModal,
}: LessonCardProps) {
  const [imgErr, setImgErr] = useState(false);

  const isHidden = lesson.masquee === true;
  const isPublished = lesson.statut === 'publie';
  const translatedTitle = getTranslatedLessonTitle(lesson, lang);
  const translatedResume = getTranslatedLessonResume(lesson, lang);
  const shortDesc = getLessonShortDescription({
    resume: translatedResume,
    contenu: lesson.contenu,
  });
  const lessonNum = formatLessonNumber(lessonIndex);
  const illustrationUrl = getLessonIllustrationPath(lesson.titre);
  const { availability } = progress;

  const delayClass =
    lessonIndex % 4 === 1
      ? 'animate-card-delay-1'
      : lessonIndex % 4 === 2
        ? 'animate-card-delay-2'
        : lessonIndex % 4 === 3
          ? 'animate-card-delay-3'
          : '';

  const yearLabel =
    lang === 'fr' ? formatAnneePrimaire(lesson.classe) : formatLevelForLang(lesson.classe, lang);

  // Statuts des 4 sous-rubriques (données réelles uniquement)
  const resumeSubLabel = progress.resumeDone
    ? t.lmsStatusConsulted
    : availability.hasResume
      ? t.lmsReadAction
      : t.lmsStatusUnavailable;

  const exerciceSubLabel = progress.exerciceDone
    ? progress.exerciceResult
      ? t.lmsScoreResult(progress.exerciceResult.score)
      : t.lmsStatusDone
    : availability.hasExercice
      ? availability.exerciceQuestionCount > 0
        ? t.lmsExosCount(availability.exerciceQuestionCount)
        : t.lmsFileReady
      : t.lmsStatusUnavailable;

  const evalSubLabel = progress.evaluationDone
    ? progress.evaluationResult
      ? t.lmsScoreResult(progress.evaluationResult.score)
      : t.lmsStatusDone
    : availability.hasEvaluation
      ? availability.evaluationQuestionCount > 0
        ? t.lmsQuestionsCount(availability.evaluationQuestionCount)
        : t.lmsFileReady
      : t.lmsStatusUnavailable;

  const rechercheSubLabel = progress.rechercheDone
    ? t.lmsStatusConsulted
    : availability.hasRecherche
      ? t.lmsViewAction
      : t.lmsStatusUnavailable;

  return (
    <article
      data-testid={`lms-lesson-card-${lesson.id}`}
      className={`animate-card-enter ${delayClass} card-interactive min-w-0 rounded-[20px] border p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)] hover:shadow-[0_12px_28px_rgba(21,94,239,0.1)] ${
        isProfMode && isHidden
          ? 'bg-amber-50/40 border-amber-300'
          : 'bg-white border-slate-200/90 hover:border-blue-300'
      }`}
    >
      <div className="space-y-4">
        {/* Ligne supérieure : Métadonnées propres (Niveau, Année, Groupe, Statut, Numéro de leçon) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-slate-600">
            <span className="text-[#155EEF] font-extrabold">{lesson.classe}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>{yearLabel}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-purple-700">{formatTargetGroupForLang(lesson.groupe, lang)}</span>
            {isProfMode && isHidden && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-amber-700 font-extrabold">{t.lessonsHiddenBadge}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-xs font-extrabold">
            <span
              className={`inline-flex items-center gap-1 ${
                isPublished ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {isPublished ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              ) : (
                <Pencil className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              )}
              <span>{isPublished ? t.lmsPublishedPill : t.lmsDraftPill}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-[#155EEF] tabular-nums">
              {t.lessonsNumberLabel(Number(lessonNum))}
            </span>
          </div>
        </div>

        {/* Zone principale : Illustration 3D + Titre, Description & Progression */}
        <div className="grid grid-cols-12 gap-3.5 items-center">
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, progress.nextTab)}
            aria-label={translatedTitle}
            className="col-span-4 aspect-square rounded-2xl bg-[#F4F8FF] border border-blue-100/80 overflow-hidden flex items-center justify-center p-1.5 hover:border-blue-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF]"
          >
            {!imgErr ? (
              <img
                src={illustrationUrl}
                alt={translatedTitle}
                referrerPolicy="no-referrer"
                onError={() => setImgErr(true)}
                className="w-full h-full object-cover rounded-xl"
              />
            ) : (
              <TopicFallbackIcon titre={lesson.titre} />
            )}
          </button>

          <div className="col-span-8 min-w-0 space-y-2">
            <button
              type="button"
              onClick={() => onOpenRubric(lesson, progress.nextTab)}
              className="text-start w-full group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] rounded-lg"
            >
              <h3
                dir="auto"
                className="font-display text-lg sm:text-[21px] font-extrabold text-[#102A63] group-hover:text-[#155EEF] transition-colors leading-snug"
              >
                {translatedTitle}
              </h3>
              {shortDesc && (
                <p
                  dir="auto"
                  className="text-xs sm:text-[13px] text-slate-600 line-clamp-2 leading-relaxed mt-1"
                >
                  {shortDesc}
                </p>
              )}
            </button>

            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="text-slate-600 tabular-nums">
                  {t.lmsProgressLabel(progress.completedCount, progress.totalRubrics)}
                </span>
                <span
                  className={`tabular-nums font-extrabold ${
                    progress.isLessonCompleted ? 'text-emerald-700' : 'text-[#102A63]'
                  }`}
                >
                  {progress.percent} %
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t.lmsProgressLabel(progress.completedCount, progress.totalRubrics)}
                className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    progress.isLessonCompleted
                      ? 'bg-emerald-500'
                      : 'bg-gradient-to-r from-[#155EEF] to-[#3B82F6]'
                  }`}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 6. QUATRE SOUS-RUBRIQUES INTERACTIVES (Grille 2 colonnes sur mobile & desktop) */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* A. RÉSUMÉ (Bleu) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'resume')}
            className={`rounded-2xl border p-2.5 sm:p-3 text-start transition-all flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
              availability.hasResume
                ? 'bg-[#EEF4FF]/90 hover:bg-[#E2ECFF] border-blue-200/80'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <span className="w-8 h-8 rounded-xl bg-white border border-blue-100 text-[#155EEF] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-[13px] font-extrabold text-[#102A63] truncate">
                {t.lessonsTabResume}
              </p>
              <p
                className={`text-[11px] font-bold truncate ${
                  progress.resumeDone
                    ? 'text-emerald-700'
                    : availability.hasResume
                      ? 'text-[#155EEF]'
                      : 'text-slate-400'
                }`}
              >
                {resumeSubLabel}
              </p>
            </div>
            {progress.resumeDone && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
          </button>

          {/* B. EXERCICES (Orange) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'exercice')}
            className={`rounded-2xl border p-2.5 sm:p-3 text-start transition-all flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
              availability.hasExercice
                ? 'bg-orange-50/90 hover:bg-orange-100/80 border-orange-200/80'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <span className="w-8 h-8 rounded-xl bg-white border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Puzzle className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-[13px] font-extrabold text-[#102A63] truncate">
                {t.lessonsTabExercise}
              </p>
              <p
                className={`text-[11px] font-bold truncate tabular-nums ${
                  progress.exerciceDone
                    ? 'text-emerald-700'
                    : availability.hasExercice
                      ? 'text-orange-700'
                      : 'text-slate-400'
                }`}
              >
                {exerciceSubLabel}
              </p>
            </div>
            {progress.exerciceDone && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
          </button>

          {/* C. ÉVALUATION (Vert) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'evaluation')}
            className={`rounded-2xl border p-2.5 sm:p-3 text-start transition-all flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              availability.hasEvaluation
                ? 'bg-emerald-50/85 hover:bg-emerald-100/80 border-emerald-200/80'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <span className="w-8 h-8 rounded-xl bg-white border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-[13px] font-extrabold text-[#102A63] truncate">
                {t.lessonsTabEvaluation}
              </p>
              <p
                className={`text-[11px] font-bold truncate tabular-nums ${
                  progress.evaluationDone
                    ? 'text-emerald-700'
                    : availability.hasEvaluation
                      ? 'text-emerald-700'
                      : 'text-slate-400'
                }`}
              >
                {evalSubLabel}
              </p>
            </div>
            {progress.evaluationDone && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
          </button>

          {/* D. RECHERCHE (Violet) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'recherche')}
            className={`rounded-2xl border p-2.5 sm:p-3 text-start transition-all flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
              availability.hasRecherche
                ? 'bg-violet-50/85 hover:bg-violet-100/80 border-violet-200/80'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <span className="w-8 h-8 rounded-xl bg-white border border-violet-100 text-violet-600 flex items-center justify-center shrink-0">
              <Search className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-[13px] font-extrabold text-[#102A63] truncate">
                {t.lessonsTabRecherche}
              </p>
              <p
                className={`text-[11px] font-bold truncate ${
                  progress.rechercheDone
                    ? 'text-emerald-700'
                    : availability.hasRecherche
                      ? 'text-violet-700'
                      : 'text-slate-400'
                }`}
              >
                {rechercheSubLabel}
              </p>
            </div>
            {progress.rechercheDone && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Outils administrateur conservés pour le Mode Prof */}
      {isProfMode && (
        <div className="pt-3 border-t border-slate-100 space-y-2">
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
                onClick={() => onToggleVisibility(lesson, false)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  !isHidden
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.lessonsShowBtn.replace(/^[^\p{L}\p{N}]+/u, '')}</span>
              </button>
              <button
                type="button"
                disabled={togglingVisibilityId === lesson.id}
                aria-pressed={isHidden}
                onClick={() => onToggleVisibility(lesson, true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  isHidden
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.lessonsHideBtn.replace(/^[^\p{L}\p{N}]+/u, '')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenEdit(lesson)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.lessonsEditBtn.replace(/^[^\p{L}\p{N}]+/u, '')}</span>
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(lesson)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.lessonsDeleteBtn.replace(/^[^\p{L}\p{N}]+/u, '')}</span>
              </button>
            </div>
          </div>

          {!availability.hasRecherche && (
            <button
              type="button"
              onClick={() => onOpenRechercheModal(lesson)}
              className="w-full py-1.5 px-3 rounded-xl bg-slate-50 hover:bg-violet-50 text-violet-700 border border-dashed border-violet-200 text-xs font-bold transition-colors"
            >
              {t.lessonsAddRecherche}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
