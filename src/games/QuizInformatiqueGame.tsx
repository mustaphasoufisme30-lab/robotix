import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Sparkles, Volume2 } from 'lucide-react';
import type { GamePlayProps } from './engine/types';
import { QUIZ_QUESTIONS } from './data/quizQuestions';
import {
  playBounce,
  playClick,
  playCorrect,
  playGentleHint,
  speakFrench,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

const OPTION_COLORS = [
  'bg-sky-500 hover:bg-sky-600 border-sky-700 text-white',
  'bg-emerald-500 hover:bg-emerald-600 border-emerald-700 text-white',
  'bg-amber-400 hover:bg-amber-500 border-amber-600 text-slate-950',
  'bg-purple-500 hover:bg-purple-600 border-purple-700 text-white',
];

export function QuizInformatiqueGame({
  difficulty,
  onComplete,
  onScoreChange,
  registerHint,
  runKey,
}: GamePlayProps) {
  const questions = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => q.level === difficulty),
    [difficulty]
  );

  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [answeredCorrect, setAnsweredCorrect] = useState(false);
  const [firstTryCurrent, setFirstTryCurrent] = useState(true);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [mascotMessage, setMascotMessage] = useState<string>(
    'Choisis la bonne réponse !'
  );
  const [mascotMood, setMascotMood] = useState<'happy' | 'think' | 'cheer'>('happy');
  const [burst, setBurst] = useState(0);

  const current = questions[index];

  useEffect(() => {
    setIndex(0);
    setScore(0);
    setStreak(0);
    setAnsweredCorrect(false);
    setFirstTryCurrent(true);
    setEliminated([]);
    setWrongIdx(null);
    setMascotMood('happy');
    setMascotMessage('Lis bien la question et choisis ta réponse !');
    onScoreChange?.(0, 'Points');
  }, [runKey, difficulty, onScoreChange]);

  const handleHint = useCallback(() => {
    if (!current || answeredCorrect) return;
    playGentleHint();
    const wrongChoices = [0, 1, 2, 3].filter(
      (i) => i !== current.correctIndex && !eliminated.includes(i)
    );
    if (wrongChoices.length > 0) {
      setEliminated((prev) => [...prev, wrongChoices[0]]);
    }
    setMascotMood('think');
    setMascotMessage(`Indice : ${current.hint}`);
    speakFrench(current.hint);
  }, [current, answeredCorrect, eliminated]);

  useEffect(() => {
    registerHint?.(handleHint);
    return () => registerHint?.(null);
  }, [registerHint, handleHint]);

  const handleChoose = (choiceIdx: number) => {
    if (!current || answeredCorrect || eliminated.includes(choiceIdx)) return;
    if (choiceIdx === current.correctIndex) {
      const gained = firstTryCurrent ? 10 : 5;
      const nextScore = score + gained;
      setScore(nextScore);
      setStreak((s) => s + 1);
      setAnsweredCorrect(true);
      setWrongIdx(null);
      setMascotMood('cheer');
      setMascotMessage(`Super ! ${current.funFact}`);
      setBurst((b) => b + 1);
      playCorrect();
      onScoreChange?.(nextScore, 'Points');
    } else {
      setFirstTryCurrent(false);
      setStreak(0);
      setWrongIdx(choiceIdx);
      setEliminated((prev) => [...prev, choiceIdx]);
      setMascotMood('think');
      setMascotMessage(`Pas grave, réessaie ! Indice : ${current.hint}`);
      playBounce();
      window.setTimeout(() => setWrongIdx(null), 450);
    }
  };

  const handleNext = () => {
    playClick();
    if (index + 1 >= questions.length) {
      const maxScore = questions.length * 10;
      const ratio = score / Math.max(1, maxScore);
      const stars: 1 | 2 | 3 = ratio >= 0.8 ? 3 : ratio >= 0.55 ? 2 : 1;
      onComplete({
        stars,
        score,
        maxScore,
        summaryText: `Tu as répondu aux ${questions.length} questions du quiz informatique !`,
      });
      return;
    }
    setIndex((i) => i + 1);
    setAnsweredCorrect(false);
    setFirstTryCurrent(true);
    setEliminated([]);
    setWrongIdx(null);
    setMascotMood('happy');
    setMascotMessage('Question suivante, tu peux y arriver !');
  };

  if (!current) return null;

  const progressPct = Math.round(((index + (answeredCorrect ? 1 : 0)) / questions.length) * 100);

  return (
    <div className="flex-1 flex flex-col gap-4 sm:gap-5 max-w-4xl w-full mx-auto">
      <ConfettiBurst trigger={burst} intensity="small" />

      {/* Barre de progression et série */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-4 rounded-full bg-emerald-100 border border-emerald-200 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-green-400 rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="text-sm font-extrabold text-emerald-950 tabular-nums whitespace-nowrap">
          {index + 1} / {questions.length}
        </span>
        {streak >= 2 && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold tabular-nums">
            <Flame className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
            {streak}x
          </span>
        )}
      </div>

      {/* Carte question */}
      <div className="rounded-[30px] bg-white border-2 border-emerald-300 shadow-[0_14px_34px_rgba(16,185,129,0.12)] p-5 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <span className="text-4xl sm:text-5xl block" aria-hidden="true">
              {current.emoji}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-emerald-950 leading-snug">
              {current.question}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Écouter la question"
            onClick={() => speakFrench(current.question)}
            className="w-12 h-12 rounded-2xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 flex items-center justify-center shrink-0"
          >
            <Volume2 className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>

        {/* 4 gros boutons réponses */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {current.options.map((opt, i) => {
            const isElim = eliminated.includes(i);
            const isCorrect = answeredCorrect && i === current.correctIndex;
            const isWrong = wrongIdx === i;

            return (
              <button
                key={i}
                type="button"
                disabled={isElim || (answeredCorrect && !isCorrect)}
                data-testid={`quiz-option-${i}`}
                onClick={() => handleChoose(i)}
                className={`min-h-[68px] px-5 py-3.5 rounded-2xl border-b-4 text-start text-base sm:text-lg font-extrabold flex items-center justify-between gap-3 transition-all ${
                  isCorrect
                    ? 'bg-emerald-600 border-emerald-800 text-white scale-[1.02] ring-4 ring-emerald-200'
                    : isWrong
                      ? 'bg-rose-400 border-rose-600 text-white scale-95'
                      : isElim
                        ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed opacity-60'
                        : `${OPTION_COLORS[i]} active:translate-y-0.5 cursor-pointer`
                }`}
              >
                <span>{opt}</span>
                {isCorrect && <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {/* Réaction mascotte & bouton Suivant */}
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl shrink-0" aria-hidden="true">
              {mascotMood === 'cheer' ? '🥳' : mascotMood === 'think' ? '🤔' : '😊'}
            </span>
            <p className="text-sm sm:text-base font-bold text-emerald-950 leading-snug">
              {mascotMessage}
            </p>
          </div>
          {answeredCorrect && (
            <button
              type="button"
              data-testid="quiz-next-btn"
              onClick={handleNext}
              className="min-h-[48px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-sm"
            >
              <span>{index + 1 >= questions.length ? 'Voir ma récompense' : 'Suivant'}</span>
              {index + 1 >= questions.length ? (
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
