import {
  Blocks,
  BookOpen,
  CheckCircle2,
  ChevronRight,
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

function TopicIcon({ titre }: { titre: string }) {
  const kind = getLessonTopicKind(titre);
  const common = 'w-5 h-5 text-[#0755C9]';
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

function getCategoryLabel(titre: string, t: UiTranslations): string {
  const kind = getLessonTopicKind(titre);
  if (kind === 'scratch') return t.lmsCatScratch;
  if (kind === 'robotics') return t.lmsCatRobotics;
  return t.lmsCatComputing;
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
  const isHidden = lesson.masquee === true;
  const isPublished = lesson.statut === 'publie';
  const translatedTitle = getTranslatedLessonTitle(lesson, lang);
  const translatedResume = getTranslatedLessonResume(lesson, lang);
  const shortDesc = getLessonShortDescription({
    resume: translatedResume,
    contenu: lesson.contenu,
  });
  const lessonNum = formatLessonNumber(lessonIndex);
  const { availability } = progress;

  const ctaLabel =
    progress.ctaMode === 'review'
      ? t.lmsReviewLesson
      : progress.ctaMode === 'continue'
        ? t.lmsContinueLesson
        : t.lmsStartLesson;

  const delayClass =
    lessonIndex % 4 === 1
      ? 'animate-card-delay-1'
      : lessonIndex % 4 === 2
        ? 'animate-card-delay-2'
        : lessonIndex % 4 === 3
          ? 'animate-card-delay-3'
          : '';

  const levelBadgeLabel =
    lang === 'fr'
      ? `${lesson.classe} - ${formatAnneePrimaire(lesson.classe)}`
      : formatLevelForLang(lesson.classe, lang);

  // Statuts des 4 sous-rubriques (réels)
  const resumeStatusLabel = progress.resumeDone
    ? t.lmsStatusConsulted
    : availability.hasResume
      ? t.lmsReadAction
      : t.lmsStatusUnavailable;

  const exerciceCountLabel = availability.hasExercice
    ? availability.exerciceQuestionCount > 0
      ? t.lmsExosCount(availability.exerciceQuestionCount)
      : t.lmsFileReady
    : t.lmsStatusUnavailable;

  const exerciceStatusText = progress.exerciceDone
    ? progress.exerciceResult
      ? t.lmsScoreResult(progress.exerciceResult.score)
      : t.lmsStatusDone
    : exerciceCountLabel;

  const evalCountLabel = availability.hasEvaluation
    ? availability.evaluationQuestionCount > 0
      ? t.lmsQuestionsCount(availability.evaluationQuestionCount)
      : t.lmsFileReady
    : t.lmsStatusUnavailable;

  const evaluationStatusText = progress.evaluationDone
    ? progress.evaluationResult
      ? t.lmsScoreResult(progress.evaluationResult.score)
      : t.lmsStatusDone
    : evalCountLabel;

  const rechercheStatusLabel = progress.rechercheDone
    ? t.lmsStatusConsulted
    : availability.hasRecherche
      ? t.lmsViewAction
      : t.lmsStatusUnavailable;

  return (
    <article
      data-testid={`lms-lesson-card-${lesson.id}`}
      className={`animate-card-enter ${delayClass} card-interactive min-w-0 rounded-[20px] border p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)] hover:shadow-[0_12px_30px_rgba(7,85,201,0.1)] ${
        isProfMode && isHidden
          ? 'bg-amber-50/40 border-amber-300'
          : 'bg-white border-slate-200/90 hover:border-blue-300'
      }`}
    >
      <div className="space-y-4">
        {/* A. INFORMATIONS PRINCIPALES : Niveau/Année, Groupe, Statut, Numéro */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold tracking-tight ${
                isPublished
                  ? 'bg-[#0755C9] text-white'
                  : 'bg-amber-500 text-white'
              }`}
            >
              {levelBadgeLabel}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700">
              {formatTargetGroupForLang(lesson.groupe, lang)}
            </span>
            {isProfMode && isHidden && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-[11px] font-extrabold text-amber-900">
                {t.lessonsHiddenBadge}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                isPublished
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              <span>{isPublished ? t.lmsPublishedPill : t.lmsDraftPill}</span>
              {isPublished && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
            </span>
          </div>
        </div>

        {/* B. TITRE DE LA LEÇON + ICÔNE + MATIÈRE + NUMÉRO + DESCRIPTION */}
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF4FF] border border-blue-100 flex items-center justify-center shrink-0">
            <TopicIcon titre={lesson.titre} />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-slate-500">
              <span className="text-[#0755C9] font-extrabold">
                {t.lessonsNumberLabel(Number(lessonNum))}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getCategoryLabel(lesson.titre, t)}</span>
            </div>
            <h3
              dir="auto"
              className="font-display text-lg sm:text-[21px] font-extrabold text-slate-900 leading-snug"
            >
              {translatedTitle}
            </h3>
            {shortDesc && (
              <p dir="auto" className="text-xs sm:text-[13px] text-slate-500 line-clamp-2 leading-relaxed">
                {shortDesc}
              </p>
            )}
          </div>
        </div>

        {/* C. PROGRESSION RÉELLE DE L'ÉLÈVE */}
        <div className="rounded-2xl bg-slate-50/85 border border-slate-100 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="text-slate-700 tabular-nums">
              {t.lmsProgressLabel(progress.completedCount, progress.totalRubrics)}
            </span>
            <span
              className={`tabular-nums font-extrabold ${
                progress.isLessonCompleted ? 'text-emerald-600' : 'text-[#0755C9]'
              }`}
            >
              {progress.percent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progress.completedCount}
            aria-valuemin={0}
            aria-valuemax={progress.totalRubrics}
            aria-label={t.lmsProgressLabel(progress.completedCount, progress.totalRubrics)}
            className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                progress.isLessonCompleted
                  ? 'bg-emerald-500'
                  : 'bg-gradient-to-r from-[#0755C9] to-[#2B7FFF]'
              }`}
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>

        {/* 5. LES QUATRE SOUS-RUBRIQUES OBLIGATOIRES (Grille 2 colonnes) */}
        <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2.5 sm:gap-3">
          {/* 1. RÉSUMÉ (Bleu) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'resume')}
            className={`group text-start rounded-2xl border p-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0755C9] ${
              availability.hasResume
                ? 'bg-[#EEF4FF]/90 hover:bg-[#E1ECFF] border-blue-200/80 hover:border-blue-300'
                : 'bg-slate-50/80 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white border border-blue-100 text-[#0755C9] flex items-center justify-center shrink-0 shadow-2xs">
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-extrabold text-slate-900 truncate">
                    {t.lessonsTabResume}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 truncate">
                    {t.lmsDescResume}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <span
                className={`text-[11px] font-extrabold ${
                  progress.resumeDone
                    ? 'text-emerald-700'
                    : availability.hasResume
                      ? 'text-[#0755C9]'
                      : 'text-slate-400'
                }`}
              >
                {resumeStatusLabel}
              </span>
              {progress.resumeDone && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {/* 2. EXERCICES (Orange) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'exercice')}
            className={`group text-start rounded-2xl border p-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
              availability.hasExercice
                ? 'bg-orange-50/90 hover:bg-orange-100/80 border-orange-200/90 hover:border-orange-300'
                : 'bg-slate-50/80 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white border border-orange-100 text-orange-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <Puzzle className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-extrabold text-slate-900 truncate">
                    {t.lessonsTabExercise}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 truncate">
                    {t.lmsDescExercises}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <span
                className={`text-[11px] font-extrabold tabular-nums ${
                  progress.exerciceDone
                    ? 'text-emerald-700'
                    : availability.hasExercice
                      ? 'text-orange-700'
                      : 'text-slate-400'
                }`}
              >
                {exerciceStatusText}
              </span>
              {progress.exerciceDone && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {/* 3. ÉVALUATION (Vert) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'evaluation')}
            className={`group text-start rounded-2xl border p-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              availability.hasEvaluation
                ? 'bg-emerald-50/85 hover:bg-emerald-100/80 border-emerald-200/90 hover:border-emerald-300'
                : 'bg-slate-50/80 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-extrabold text-slate-900 truncate">
                    {t.lessonsTabEvaluation}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 truncate">
                    {t.lmsDescEvaluation}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <span
                className={`text-[11px] font-extrabold tabular-nums ${
                  progress.evaluationDone
                    ? 'text-emerald-700'
                    : availability.hasEvaluation
                      ? 'text-emerald-700'
                      : 'text-slate-400'
                }`}
              >
                {evaluationStatusText}
              </span>
              {progress.evaluationDone && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {/* 4. RECHERCHE (Violet) */}
          <button
            type="button"
            onClick={() => onOpenRubric(lesson, 'recherche')}
            className={`group text-start rounded-2xl border p-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
              availability.hasRecherche
                ? 'bg-violet-50/85 hover:bg-violet-100/80 border-violet-200/90 hover:border-violet-300'
                : 'bg-slate-50/80 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white border border-violet-100 text-violet-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <Search className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-extrabold text-slate-900 truncate">
                    {t.lessonsTabRecherche}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 truncate">
                    {t.lmsDescRecherche}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <span
                className={`text-[11px] font-extrabold ${
                  progress.rechercheDone
                    ? 'text-emerald-700'
                    : availability.hasRecherche
                      ? 'text-violet-700'
                      : 'text-slate-400'
                }`}
              >
                {rechercheStatusLabel}
              </span>
              {progress.rechercheDone && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>
        </div>
      </div>

      {/* 6. BOUTON D'ACTION PRINCIPAL + OUTILS PROF */}
      <div className="space-y-3 pt-1">
        <button
          type="button"
          onClick={() => onOpenRubric(lesson, progress.nextTab)}
          className="w-full py-3 px-4 rounded-2xl bg-[#0755C9] hover:bg-[#0647AD] text-white text-sm font-extrabold shadow-[0_6px_16px_rgba(7,85,201,0.22)] transition-colors flex items-center justify-center gap-2"
        >
          <span>{ctaLabel}</span>
          <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
        </button>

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
      </div>
    </article>
  );
}
