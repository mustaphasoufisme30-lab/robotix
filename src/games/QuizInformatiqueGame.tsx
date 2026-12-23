import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Lightbulb,
  Scissors,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import type { GamePlayProps } from './engine/types';
import { QUIZ_QUESTIONS } from './data/quizQuestions';
import {
  playBounce,
  playClick,
  playCorrect,
  playGentleHint,
  playStarChime,
  speakFrench,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

const OPTION_STYLES = [
  {
    bg: 'bg-sky-500 hover:bg-sky-400 border-sky-700 text-white',
    badge: 'bg-white/25 text-white',
    letter: 'A',
    icon: '🔷',
  },
  {
    bg: 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 text-white',
    badge: 'bg-white/25 text-white',
    letter: 'B',
    icon: '🟢',
  },
  {
    bg: 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950',
    badge: 'bg-slate-950/15 text-slate-950',
    letter: 'C',
    icon: '🟡',
  },
  {
    bg: 'bg-purple-500 hover:bg-purple-400 border-purple-700 text-white',
    badge: 'bg-white/25 text-white',
    letter: 'D',
    icon: '🟣',
  },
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
  const [superStarActive, setSuperStarActive] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [selectedWrongIdx, setSelectedWrongIdx] = useState<number | null>(null);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);
  const [showClue, setShowClue] = useState(false);
  const [mascotMessage, setMascotMessage] = useState<string>(
    'Bienvenue au grand Quiz ! Choisis la bonne carte !'
  );
  const [mascotMood, setMascotMood] = useState<'happy' | 'think' | 'cheer' | 'super'>('happy');
  const [burst, setBurst] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const current = questions[index];

  useEffect(() => {
    setIndex(0);
    setScore(0);
    setStreak(0);
    setSuperStarActive(false);
    setAnswered(false);
    setSelectedWrongIdx(null);
    setEliminated([]);
    setUsedFiftyFifty(false);
    setShowClue(false);
    setCorrectCount(0);
    setMascotMood('happy');
    setMascotMessage('Bienvenue au grand Quiz ! Prêt pour la première question ?');
    onScoreChange?.(0, 'Points');
  }, [runKey, difficulty, onScoreChange]);

  const handleFiftyFifty = useCallback(() => {
    if (!current || answered || usedFiftyFifty) return;
    playClick();
    const wrongs = [0, 1, 2, 3].filter(
      (i) => i !== current.correctIndex && !eliminated.includes(i)
    );
    const toHide = wrongs.slice(0, 2);
    setEliminated((prev) => Array.from(new Set([...prev, ...toHide])));
    setUsedFiftyFifty(true);
    setMascotMood('think');
    setMascotMessage('Joker 50/50 activé ! Deux mauvaises réponses disparaissent !');
  }, [current, answered, usedFiftyFifty, eliminated]);

  const handleShowClue = useCallback(() => {
    if (!current || answered) return;
    playGentleHint();
    setShowClue(true);
    setMascotMood('think');
    setMascotMessage(`Indice lumineux : ${current.hint}`);
    speakFrench(current.hint);
  }, [current, answered]);

  useEffect(() => {
    registerHint?.(handleShowClue);
    return () => registerHint?.(null);
  }, [registerHint, handleShowClue]);

  const handleChoose = (choiceIdx: number) => {
    if (!current || answered || eliminated.includes(choiceIdx)) return;

    if (choiceIdx === current.correctIndex) {
      const nextStreak = streak + 1;
      const triggeredSuper = nextStreak >= 3;
      const multiplier = triggeredSuper ? 2 : 1;
      const gained = 10 * multiplier;
      const nextScore = score + gained;
      setScore(nextScore);
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      setSuperStarActive(triggeredSuper);
      setAnswered(true);
      setSelectedWrongIdx(null);
      setBurst((b) => b + 1);
      onScoreChange?.(nextScore, 'Points');

      if (triggeredSuper) {
        playStarChime(2);
        playCorrect();
        setMascotMood('super');
        setMascotMessage(
          `SUPER ÉTOILE ×2 ! Série de ${nextStreak} ! +${gained} pts · ${current.funFact}`
        );
      } else {
        playCorrect();
        setMascotMood('cheer');
        setMascotMessage(`Bravo ! +${gained} pts · ${current.funFact}`);
      }
    } else {
      // Positive reinforcement: gentle wobble + reveal the right card with a cheerful tip (no harsh deduction!)
      setStreak(0);
      setSuperStarActive(false);
      setSelectedWrongIdx(choiceIdx);
      setAnswered(true);
      setShowClue(true);
      playBounce();
      setMascotMood('think');
      setMascotMessage(
        `Pas grave ! La bonne réponse brille en vert. Astuce : ${current.funFact}`
      );
    }
  };

  const handleNext = () => {
    playClick();
    if (index + 1 >= questions.length) {
      const ratio = correctCount / Math.max(1, questions.length);
      const stars: 1 | 2 | 3 = ratio >= 0.78 ? 3 : ratio >= 0.5 ? 2 : 1;
      onComplete({
        stars,
        score,
        label: 'Points',
        summaryText: `Super show ! Tu as réussi ${correctCount} question(s) sur ${questions.length} !`,
      });
      return;
    }
    setIndex((i) => i + 1);
    setAnswered(false);
    setSelectedWrongIdx(null);
    setEliminated([]);
    setUsedFiftyFifty(false);
    setShowClue(false);
    setMascotMood('happy');
    setMascotMessage(
      superStarActive
        ? 'Ta Super Étoile ×2 est prête pour la question suivante !'
        : 'Question suivante, choisis ta carte !'
    );
  };

  if (!current) return null;

  const progressPct = Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100);
  const comboSlots = Math.min(3, streak);

  return (
    <div className="flex-1 flex flex-col gap-4 max-w-4xl w-full mx-auto">
      <ConfettiBurst trigger={burst} intensity={superStarActive ? 'celebration' : 'small'} />

      {/* Barre de plateau TV : Progression + Jauge Combo Super Étoile */}
      <div className="bg-white rounded-3xl border-2 border-emerald-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-[160px]">
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs sm:text-sm font-extrabold tabular-nums whitespace-nowrap">
            Question {index + 1} / {questions.length}
          </span>
          <div className="flex-1 h-3.5 rounded-full bg-emerald-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div
          data-testid="quiz-combo-meter"
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border-2 font-extrabold text-xs sm:text-sm transition-all ${
            superStarActive
              ? 'bg-gradient-to-r from-amber-300 to-yellow-300 border-amber-500 text-slate-950 scale-105 shadow-sm'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <Flame
            className={`w-4 h-4 ${superStarActive ? 'text-orange-600' : 'text-emerald-600'}`}
            aria-hidden="true"
          />
          <div className="flex items-center gap-1" aria-hidden="true">
            {[1, 2, 3].map((slot) => (
              <Star
                key={slot}
                className={`w-4 h-4 transition-transform ${
                  slot <= comboSlots
                    ? 'text-amber-500 fill-amber-400 scale-110'
                    : 'text-slate-300'
                }`}
              />
            ))}
          </div>
          <span>{superStarActive ? 'Super Étoile ×2 !' : `Série ${streak}`}</span>
        </div>
      </div>

      {/* Scène principale du quiz */}
      <div className="rounded-[32px] bg-white border-2 border-emerald-300 shadow-[0_18px_42px_rgba(16,185,129,0.14)] overflow-hidden">
        {/* Bandeau question style jeu télé */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 text-white p-5 sm:p-7 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-white/20 border-2 border-white/30 flex items-center justify-center text-4xl sm:text-5xl shrink-0 shadow-inner">
                <span aria-hidden="true">{current.emoji}</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-snug">
                {current.question}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Écouter la question"
              onClick={() => speakFrench(current.question)}
              className="w-12 h-12 rounded-2xl bg-white/20 hover:bg-white/30 text-white flex items-center justify-center shrink-0"
            >
              <Volume2 className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>

          {/* Jokers 50/50 et Indice */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={answered || usedFiftyFifty}
              data-testid="quiz-lifeline-5050"
              onClick={handleFiftyFifty}
              className="min-h-[42px] px-4 rounded-full bg-white text-emerald-900 hover:bg-amber-100 disabled:opacity-45 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-transform active:scale-95"
            >
              <Scissors className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>50/50</span>
            </button>
            <button
              type="button"
              disabled={answered}
              data-testid="quiz-lifeline-hint"
              onClick={handleShowClue}
              className="min-h-[42px] px-4 rounded-full bg-amber-300 text-slate-950 hover:bg-amber-200 disabled:opacity-45 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-transform active:scale-95"
            >
              <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Indice</span>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          {showClue && (
            <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-2.5 text-sm font-extrabold text-amber-950 flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <span>{current.hint}</span>
            </div>
          )}

          {/* 4 grandes cartes réponses illustrées */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {current.options.map((opt, i) => {
              const st = OPTION_STYLES[i];
              const isElim = eliminated.includes(i);
              const isCorrectRevealed = answered && i === current.correctIndex;
              const isWrongPicked = answered && selectedWrongIdx === i;

              return (
                <button
                  key={i}
                  type="button"
                  disabled={isElim || answered}
                  data-testid={`quiz-option-${i}`}
                  onClick={() => handleChoose(i)}
                  className={`min-h-[78px] px-4 py-3.5 rounded-2xl border-b-4 text-start text-base sm:text-lg font-extrabold flex items-center gap-3.5 transition-all duration-200 ${
                    isCorrectRevealed
                      ? 'bg-emerald-600 border-emerald-800 text-white scale-[1.03] ring-4 ring-emerald-200 shadow-lg'
                      : isWrongPicked
                        ? 'bg-rose-400 border-rose-600 text-white animate-pulse'
                        : isElim
                          ? 'bg-slate-100 border-slate-200 text-slate-400 line-through opacity-40 cursor-not-allowed'
                          : answered
                            ? 'bg-slate-100 border-slate-200 text-slate-500 opacity-65'
                            : `${st.bg} active:translate-y-0.5 cursor-pointer shadow-sm`
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg font-display font-extrabold shrink-0 ${
                      isCorrectRevealed
                        ? 'bg-white/25 text-white'
                        : isElim || (answered && !isWrongPicked)
                          ? 'bg-slate-200 text-slate-500'
                          : st.badge
                    }`}
                  >
                    {isCorrectRevealed ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <span>{st.letter}</span>
                    )}
                  </span>
                  <span className="flex-1 leading-snug">{opt}</span>
                  {!isElim && !answered && (
                    <span aria-hidden="true" className="text-xl shrink-0">
                      {st.icon}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Réaction de la mascotte + Suivant */}
          <div
            className={`rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              mascotMood === 'super'
                ? 'bg-amber-50 border-amber-300'
                : mascotMood === 'cheer'
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`text-4xl shrink-0 ${mascotMood === 'super' ? 'animate-bounce' : ''}`}
                aria-hidden="true"
              >
                {mascotMood === 'super'
                  ? '🤩'
                  : mascotMood === 'cheer'
                    ? '🥳'
                    : mascotMood === 'think'
                      ? '💡'
                      : '😊'}
              </span>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                {mascotMessage}
              </p>
            </div>
            {answered && (
              <button
                type="button"
                data-testid="quiz-next-btn"
                onClick={handleNext}
                className="min-h-[48px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-md"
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
    </div>
  );
}
