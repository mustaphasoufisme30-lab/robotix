import { useEffect, useState, useMemo } from 'react';
import { CheckCircle2, XCircle, Download, Trophy, FileText, Image as ImageIcon } from 'lucide-react';
import type { Exercise, Lesson, Result, School, Student } from '../types';
import { evaluateQuiz, formatShortDate, isAnswerCorrect } from '../utils/robotixLogic';
import { downloadEvaluationPdf, downloadExercisePdf } from '../utils/mediaAndPdf';
import { useLanguage } from '../context/LanguageContext';
import { getTranslatedLessonTitle, getTranslatedQuestion } from '../utils/i18n';
import { sanitizeSafeUrl } from '../utils/security';

interface QuizPlayerProps {
  lesson: Lesson;
  exercise?: Exercise;
  type: 'exercice' | 'evaluation';
  student: Student | null;
  school: School | null;
  existingResult?: Result | null;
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

export function QuizPlayer({
  lesson,
  exercise,
  type,
  student,
  school,
  existingResult,
  onRecordResult,
}: QuizPlayerProps) {
  const { lang, t } = useLanguage();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);
  const [savingResult, setSavingResult] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);

  useEffect(() => {
    setAnswers({});
    setCheckedIds({});
    setFinished(false);
    setSavedOnce(false);
  }, [lesson.id, type]);

  const hasQuestions = Boolean(
    exercise && exercise.statut === 'publie' && exercise.questions.length > 0
  );
  const hasAttachedFile = Boolean(
    exercise && exercise.statut === 'publie' && exercise.fichier_URL
  );
  const isPublished = hasQuestions || hasAttachedFile;

  const questions = exercise?.questions ?? [];
  const translatedLessonTitle = getTranslatedLessonTitle(lesson, lang);

  // Score en direct /20 basé sur les questions déjà validées
  const liveScoreSur20 = useMemo(() => {
    if (questions.length === 0) return 0;
    const totalPossible = questions.reduce((sum, q) => sum + (q.points || 1), 0);
    let earned = 0;
    for (const q of questions) {
      if (checkedIds[q.id] && isAnswerCorrect(q, answers[q.id] ?? '')) {
        earned += q.points || 1;
      }
    }
    return totalPossible > 0 ? Math.round((earned / totalPossible) * 20 * 10) / 10 : 0;
  }, [questions, checkedIds, answers]);

  const outcome = useMemo(() => evaluateQuiz(questions, answers), [questions, answers]);

  if (!isPublished) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
        <div className="text-5xl mb-3">🛠️🤖</div>
        <h3 className="font-display text-xl font-extrabold text-slate-900">
          {type === 'evaluation' ? t.quizNotReadyEval : t.quizNotReadyEx}
        </h3>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">{t.quizNotReadySub}</p>
      </div>
    );
  }

  const safeAttachedFileUrl = sanitizeSafeUrl(exercise?.fichier_URL, {
    allowSafeDataUrl: true,
  });
  const attachedFileCard =
    hasAttachedFile && safeAttachedFileUrl ? (
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-slate-900">
            {exercise?.fichier_type === 'image' ||
            safeAttachedFileUrl.startsWith('data:image/') ? (
              <ImageIcon className="w-5 h-5 text-blue-600" aria-hidden="true" />
            ) : (
              <FileText className="w-5 h-5 text-rose-600" aria-hidden="true" />
            )}
            <span>{exercise?.fichier_nom || translatedLessonTitle}</span>
          </div>
          <a
            href={safeAttachedFileUrl}
            download={exercise?.fichier_nom || 'exercice_robotix'}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.resumeOpenFileBtn}</span>
          </a>
        </div>

        {exercise?.fichier_type === 'image' ||
        safeAttachedFileUrl.startsWith('data:image/') ? (
          <img
            src={safeAttachedFileUrl}
            alt={translatedLessonTitle}
            referrerPolicy="no-referrer"
            className="w-full max-h-[540px] object-contain rounded-2xl border border-slate-100 bg-slate-50"
          />
        ) : safeAttachedFileUrl.startsWith('data:application/pdf') ? (
          <iframe
            src={safeAttachedFileUrl}
            title={`PDF ${translatedLessonTitle}`}
            className="w-full h-[500px] rounded-2xl border border-slate-200"
          />
        ) : null}
      </section>
    ) : null;

  // Exercice uniquement basé sur une image / un PDF (sans questions interactives)
  if (!hasQuestions) {
    return <div className="space-y-6">{attachedFileCard}</div>;
  }

  // Si l'élève a déjà fait cet exercice/évaluation précédemment, afficher directement sa note sans pouvoir recommencer
  if (student && existingResult && !finished) {
    const savedMedalEmoji =
      existingResult.score >= 16
        ? '🥇'
        : existingResult.score >= 12
          ? '🥈'
          : existingResult.score >= 8
            ? '🥉'
            : '💪';

    return (
      <div className="space-y-6">
        {attachedFileCard}
        <section className="bg-white rounded-3xl border-2 border-blue-200 p-6 sm:p-8 text-center space-y-5">
          <div className="text-6xl">{savedMedalEmoji}</div>
          <div>
            <p className="text-sm font-bold text-blue-600">
              {existingResult.badgeGagne ||
                (type === 'evaluation' ? t.quizAlreadyDoneEval : t.quizAlreadyDoneEx)}
            </p>
            <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {t.quizYourGrade(existingResult.score)}
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              {t.quizDoneOn(formatShortDate(existingResult.date))}
            </p>
          </div>

          {type === 'evaluation' && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() =>
                  downloadEvaluationPdf({
                    schoolName: school?.nomEcole ?? 'École Primaire ROBOTIX',
                    student,
                    lessonTitle: lesson.titre,
                    niveau: lesson.niveau,
                    questions,
                    studentAnswers: existingResult.answers ?? {},
                    scoreSur20: existingResult.score,
                    date: formatShortDate(existingResult.date),
                  })
                }
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{t.quizDownloadEvalPdf}</span>
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  const checkedCount = Object.keys(checkedIds).length;
  const allChecked = checkedCount === questions.length;

  const handleValidateQuestion = (qId: string) => {
    if (!answers[qId]?.trim()) return;
    setCheckedIds((prev) => ({ ...prev, [qId]: true }));
  };

  const handleFinishQuiz = async () => {
    // Valide toutes les questions restantes
    const allIds: Record<string, boolean> = {};
    for (const q of questions) {
      allIds[q.id] = true;
    }
    setCheckedIds(allIds);
    setFinished(true);

    if (student && !savedOnce) {
      setSavingResult(true);
      try {
        await onRecordResult({
          student,
          lessonId: lesson.id,
          type,
          scoreSur20: outcome.scoreSur20,
          earnedXp: outcome.earnedXp,
          unlockedBadgeIds: outcome.unlockedBadgeIds,
          medalLabel: outcome.medalLabel,
          answers,
        });
        setSavedOnce(true);
      } finally {
        setSavingResult(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      {attachedFileCard}

      {/* Barre de score en direct /20 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500">
            {type === 'evaluation' ? t.quizEvalHeader : t.quizExHeader} ·{' '}
            {t.quizVerifiedCount(checkedCount, questions.length)}
          </p>
          <p dir="auto" className="font-display text-lg font-extrabold text-slate-900 mt-0.5">
            {translatedLessonTitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {type === 'exercice' && (
            <button
              type="button"
              onClick={() =>
                downloadExercisePdf({
                  schoolName: school?.nomEcole ?? 'École Primaire ROBOTIX',
                  lessonTitle: lesson.titre,
                  niveau: lesson.niveau,
                  questions,
                })
              }
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              <span>{t.quizDownloadPdf}</span>
            </button>
          )}
          <div className="text-end">
            <p className="text-xs font-medium text-slate-500">{t.quizLiveScore}</p>
            <p className="font-mono text-2xl font-extrabold text-blue-600 tabular-nums">
              {liveScoreSur20} / 20
            </p>
          </div>
        </div>
      </div>

      {/* Liste des questions */}
      <div className="space-y-4">
        {questions.map((q, idx) => {
          const isChecked = Boolean(checkedIds[q.id]);
          const studentAns = answers[q.id] ?? '';
          const correct = isChecked && isAnswerCorrect(q, studentAns);
          const translated = getTranslatedQuestion(q, lang);

          return (
            <div
              key={q.id}
              className={`bg-white rounded-3xl border p-5 sm:p-6 transition-colors ${
                isChecked
                  ? correct
                    ? 'border-emerald-300 bg-emerald-50/20'
                    : 'border-rose-300 bg-rose-50/20'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <h4 dir="auto" className="font-display text-base sm:text-lg font-bold text-slate-900">
                  <span className="text-blue-600 me-1.5">Q{idx + 1}.</span>
                  {translated.question}
                </h4>
                <span className="font-mono text-xs font-bold text-slate-600 whitespace-nowrap shrink-0">
                  {t.quizPointsScale(q.points)}
                </span>
              </div>

              {/* Zone de réponse selon le type */}
              {q.type === 'Compléter' ? (
                <div className="max-w-md">
                  <input
                    type="text"
                    disabled={isChecked}
                    value={studentAns}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder={t.quizAnswerPlaceholder}
                    aria-label={`Q${idx + 1}`}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold text-slate-900 disabled:opacity-75"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {translated.choix.map((choiceObj, cIdx) => {
                    const selected = studentAns === choiceObj.raw;
                    const isRightChoice = isChecked && isAnswerCorrect(q, choiceObj.raw);
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        dir="auto"
                        disabled={isChecked}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: choiceObj.raw }))
                        }
                        className={`text-start px-4 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${
                          isChecked
                            ? isRightChoice
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                              : selected
                                ? 'border-rose-400 bg-rose-50 text-rose-900'
                                : 'border-slate-200 bg-white text-slate-500'
                            : selected
                              ? 'border-blue-600 bg-blue-50 text-blue-900'
                              : 'border-slate-200 bg-white hover:border-blue-300 text-slate-800'
                        }`}
                      >
                        {choiceObj.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Bouton valider cette question */}
              {!isChecked ? (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled={!studentAns.trim()}
                    onClick={() => handleValidateQuestion(q.id)}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold transition-colors"
                  >
                    {t.quizCheckAnswer}
                  </button>
                </div>
              ) : (
                <div
                  className={`mt-4 rounded-2xl p-3.5 text-sm flex items-start gap-2.5 ${
                    correct
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      : 'bg-rose-50 text-rose-900 border border-rose-200'
                  }`}
                >
                  {correct ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div>
                    <p className="font-bold">
                      {correct
                        ? t.quizCorrectMsg(q.points)
                        : t.quizWrongMsg(translated.bonneReponseLabel)}
                    </p>
                    {translated.explication && (
                      <p dir="auto" className="text-xs mt-1 opacity-90">
                        {translated.explication}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bouton terminer & résultat final */}
      {!finished ? (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={handleFinishQuiz}
            className="px-8 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base transition-colors shadow-sm flex items-center gap-2"
          >
            <Trophy className="w-5 h-5" aria-hidden="true" />
            <span>{allChecked ? t.quizFinishSeeResult : t.quizFinishCalculate}</span>
          </button>
        </div>
      ) : (
        <section className="bg-white rounded-3xl border-2 border-blue-200 p-6 sm:p-8 text-center space-y-5">
          <div className="text-6xl">{outcome.medalEmoji}</div>
          <div>
            <p className="text-sm font-bold text-blue-600">{outcome.medalLabel}</p>
            <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {t.quizYourGrade(outcome.scoreSur20)}
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              {t.quizSummaryLine(outcome.correctCount, outcome.totalQuestions, outcome.earnedXp)}{' '}
              {savingResult ? '…' : savedOnce ? t.quizAddedToProfile : ''}
            </p>
          </div>

          {type === 'evaluation' && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  downloadEvaluationPdf({
                    schoolName: school?.nomEcole ?? 'École Primaire ROBOTIX',
                    student,
                    lessonTitle: lesson.titre,
                    niveau: lesson.niveau,
                    questions,
                    studentAnswers: answers,
                    scoreSur20: outcome.scoreSur20,
                    date: new Date().toLocaleDateString('fr-FR'),
                  })
                }
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{t.quizDownloadEvalPdf}</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
