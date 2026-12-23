import { useEffect, useState } from 'react';
import { CheckCircle2, Puzzle, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playClick,
  playCorrect,
  playGentleHint,
  playSnap,
  speakFrench,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

interface SequencePuzzle {
  type: 'suite';
  id: string;
  prompt: string;
  sequence: string[];
  choices: string[];
  answer: string;
  hint: string;
}

interface JigsawPuzzle {
  type: 'puzzle';
  id: string;
  prompt: string;
  diagramTitle: string;
  cells: { label: string; emoji: string; missing?: boolean }[];
  pieces: { label: string; emoji: string }[];
  answerLabel: string;
  hint: string;
}

interface RoutinePuzzle {
  type: 'chemin';
  id: string;
  prompt: string;
  steps: string[];
  correctOrder: string[];
  hint: string;
}

type LogicChallenge = SequencePuzzle | JigsawPuzzle | RoutinePuzzle;

const CHALLENGES_BY_LEVEL: Record<DifficultyLevel, LogicChallenge[]> = {
  debutant: [
    {
      type: 'suite',
      id: 'lg-d1',
      prompt: 'Trouve la suite de couleurs :',
      sequence: ['🔴', '🔵', '🔴', '🔵', '❓'],
      choices: ['🔴', '🟢', '⭐', '🟣'],
      answer: '🔴',
      hint: 'Rouge, bleu, rouge, bleu… puis rouge !',
    },
    {
      type: 'puzzle',
      id: 'lg-d2',
      prompt: 'Puzzle Express : répare le schéma du robot !',
      diagramTitle: 'Comment marche un robot ?',
      cells: [
        { label: 'Capteur (Yeux)', emoji: '👀' },
        { label: '?', emoji: '❓', missing: true },
        { label: 'Roues (Bouger)', emoji: '🛞' },
      ],
      pieces: [
        { label: 'Cerveau (CPU)', emoji: '🧠' },
        { label: 'Parapluie', emoji: '☂️' },
        { label: 'Oreiller', emoji: '🛏️' },
      ],
      answerLabel: 'Cerveau (CPU)',
      hint: 'Entre les yeux et les roues, le robot réfléchit grâce à son cerveau !',
    },
    {
      type: 'chemin',
      id: 'lg-d3',
      prompt: 'Le Chemin Logique : remets le matin dans le bon ordre !',
      steps: ['Aller à l’école 🎒', 'Se réveiller ⏰', 'Petit-déjeuner 🥣'],
      correctOrder: ['Se réveiller ⏰', 'Petit-déjeuner 🥣', 'Aller à l’école 🎒'],
      hint: 'Tout commence quand le réveil sonne !',
    },
  ],
  explorateur: [
    {
      type: 'suite',
      id: 'lg-e1',
      prompt: 'Complète la suite de nombres :',
      sequence: ['2', '4', '6', '8', '❓'],
      choices: ['9', '10', '12', '7'],
      answer: '10',
      hint: 'On avance de +2 à chaque case : 8 + 2 = 10 !',
    },
    {
      type: 'puzzle',
      id: 'lg-e2',
      prompt: 'Puzzle Express : complète l’organigramme SI / ALORS !',
      diagramTitle: 'Règle de pluie',
      cells: [
        { label: 'SI il pleut', emoji: '🌧️' },
        { label: 'ALORS', emoji: '➡️' },
        { label: '?', emoji: '❓', missing: true },
      ],
      pieces: [
        { label: 'Prendre un parapluie', emoji: '☂️' },
        { label: 'Mettre un maillot', emoji: '🩳' },
        { label: 'Manger une glace', emoji: '🍦' },
      ],
      answerLabel: 'Prendre un parapluie',
      hint: 'Pour rester au sec sous la pluie, on choisit le parapluie !',
    },
    {
      type: 'chemin',
      id: 'lg-e3',
      prompt: 'Le Chemin Logique : comment envoyer un dessin au prof ?',
      steps: ['Cliquer sur Envoyer 📨', 'Dessiner l’image 🎨', 'Enregistrer le fichier 💾'],
      correctOrder: ['Dessiner l’image 🎨', 'Enregistrer le fichier 💾', 'Cliquer sur Envoyer 📨'],
      hint: 'Il faut d’abord créer son dessin avant de l’enregistrer et l’envoyer !',
    },
    {
      type: 'suite',
      id: 'lg-e4',
      prompt: 'Trouve la suite d’icônes informatiques :',
      sequence: ['🤖', '⚡', '🔋', '🤖', '⚡', '❓'],
      choices: ['🔋', '🤖', '🚀', '💻'],
      answer: '🔋',
      hint: 'Le motif se répète par groupe de 3 !',
    },
  ],
  champion: [
    {
      type: 'suite',
      id: 'lg-c1',
      prompt: 'Défi nombres : trouve la case mystère !',
      sequence: ['1', '3', '6', '10', '❓'],
      choices: ['13', '14', '15', '16'],
      answer: '15',
      hint: 'Les sauts augmentent : +2, +3, +4… donc +5 !',
    },
    {
      type: 'puzzle',
      id: 'lg-c2',
      prompt: 'Puzzle Express : répare le programme Scratch !',
      diagramTitle: 'Boucle gagnante',
      cells: [
        { label: 'Drapeau vert', emoji: '🚩' },
        { label: '?', emoji: '❓', missing: true },
        { label: 'Dire Bravo !', emoji: '💬' },
      ],
      pieces: [
        { label: 'Répéter 3× Avancer', emoji: '🔁' },
        { label: 'Éteindre l’écran', emoji: '🔌' },
        { label: 'Effacer le jeu', emoji: '🗑️' },
      ],
      answerLabel: 'Répéter 3× Avancer',
      hint: 'Une boucle fait avancer le lutin avant qu’il dise Bravo !',
    },
    {
      type: 'chemin',
      id: 'lg-c3',
      prompt: 'Le Chemin Logique : programme ton robot en 4 étapes !',
      steps: [
        'Lancer le programme ▶️',
        'Observer le chemin 👀',
        'Placer les blocs 🧩',
        'Fêter la victoire 🎉',
      ],
      correctOrder: [
        'Observer le chemin 👀',
        'Placer les blocs 🧩',
        'Lancer le programme ▶️',
        'Fêter la victoire 🎉',
      ],
      hint: 'On observe toujours le chemin avant de placer ses blocs !',
    },
    {
      type: 'puzzle',
      id: 'lg-c4',
      prompt: 'Puzzle Express : sécurité sur Internet !',
      diagramTitle: 'Règle mot de passe',
      cells: [
        { label: 'Inconnu en ligne', emoji: '👤' },
        { label: 'Demande mon code', emoji: '🔑' },
        { label: '?', emoji: '❓', missing: true },
      ],
      pieces: [
        { label: 'Prévenir un adulte', emoji: '🛡️' },
        { label: 'Lui donner le code', emoji: '📢' },
        { label: 'L’écrire partout', emoji: '📝' },
      ],
      answerLabel: 'Prévenir un adulte',
      hint: 'Un mot de passe reste secret : on prévient toujours un adulte de confiance !',
    },
  ],
};

export function LogicAlgoGame({
  difficulty,
  onComplete,
  onScoreChange,
  registerHint,
  runKey,
}: GamePlayProps) {
  const challenges = CHALLENGES_BY_LEVEL[difficulty];
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [orderedPicks, setOrderedPicks] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<'good' | 'gentle'>('good');
  const [hintText, setHintText] = useState<string | null>(null);
  const [lockedNext, setLockedNext] = useState(false);
  const [burst, setBurst] = useState(0);

  const challenge = challenges[Math.min(idx, challenges.length - 1)];

  useEffect(() => {
    setIdx(0);
    setScore(0);
    setMistakes(0);
    setOrderedPicks([]);
    setFeedback(null);
    setHintText(null);
    setLockedNext(false);
    onScoreChange?.(0, 'Score');
  }, [difficulty, runKey, onScoreChange]);

  useEffect(() => {
    if (!registerHint) return;
    registerHint(() => {
      playGentleHint();
      setHintText(challenge.hint);
      speakFrench(challenge.hint);
    });
    return () => registerHint(null);
  }, [registerHint, challenge.hint]);

  const advance = (nextScore: number) => {
    setLockedNext(true);
    setBurst((b) => b + 1);
    playCorrect();
    setFeedback('Bravo ! Étincelle de génie !');
    setFeedbackTone('good');
    setScore(nextScore);
    onScoreChange?.(nextScore, 'Score');

    window.setTimeout(() => {
      if (idx + 1 >= challenges.length) {
        const stars: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
        onComplete({
          stars,
          score: nextScore,
          maxScore: challenges.length * 100,
          label: 'Score',
          summaryText: `Génial ! Tu as réussi les ${challenges.length} défis (Suites, Puzzle Express & Chemin Logique) !`,
        });
      } else {
        setIdx((i) => i + 1);
        setOrderedPicks([]);
        setFeedback(null);
        setHintText(null);
        setLockedNext(false);
      }
    }, 900);
  };

  const handleWrong = () => {
    playGentleHint();
    setMistakes((m) => m + 1);
    setFeedback('Presque ! Observe bien et essaie une autre carte.');
    setFeedbackTone('gentle');
  };

  const handlePickOrder = (step: string) => {
    if (lockedNext || challenge.type !== 'chemin') return;
    if (orderedPicks.includes(step)) {
      playClick();
      setOrderedPicks((prev) => prev.filter((s) => s !== step));
      return;
    }
    playSnap();
    const next = [...orderedPicks, step];
    setOrderedPicks(next);
    if (next.length === challenge.correctOrder.length) {
      const ok = next.every((val, i) => val === challenge.correctOrder[i]);
      if (ok) advance(score + 100);
      else handleWrong();
    }
  };

  const modeBadge =
    challenge.type === 'suite'
      ? { label: '1. Trouve la suite', emoji: '🔢', cls: 'bg-indigo-100 text-indigo-900' }
      : challenge.type === 'puzzle'
        ? { label: '2. Puzzle Express', emoji: '🧩', cls: 'bg-violet-100 text-violet-900' }
        : { label: '3. Le Chemin Logique', emoji: '🧭', cls: 'bg-fuchsia-100 text-fuchsia-900' };

  return (
    <div className="flex-1 flex flex-col gap-4 max-w-3xl mx-auto w-full">
      <ConfettiBurst trigger={burst} intensity="small" />

      {/* Barre de rotation des 3 mini-puzzles */}
      <div className="bg-white rounded-3xl border-2 border-indigo-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <span className={`px-3 py-1 rounded-full text-xs sm:text-sm font-extrabold ${modeBadge.cls}`}>
          {modeBadge.emoji} {modeBadge.label}
        </span>
        <div className="flex items-center gap-2 flex-1 max-w-[220px]">
          <div className="flex-1 h-3 rounded-full bg-indigo-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all duration-300"
              style={{ width: `${Math.round((idx / challenges.length) * 100)}%` }}
            />
          </div>
          <span className="text-xs font-extrabold text-indigo-900 tabular-nums">
            {idx + 1}/{challenges.length}
          </span>
        </div>
        <button
          type="button"
          aria-label="Écouter le défi"
          onClick={() => speakFrench(challenge.prompt)}
          className="w-10 h-10 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 flex items-center justify-center"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Carte du défi */}
      <div className="bg-white rounded-[32px] border-2 border-indigo-200 shadow-[0_16px_40px_rgba(67,56,202,0.14)] p-5 sm:p-8 space-y-6">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-indigo-950 leading-snug">
          {challenge.prompt}
        </h2>

        {/* MINI-PUZZLE 1 : TROUVE LA SUITE */}
        {challenge.type === 'suite' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-indigo-50/70 rounded-3xl p-4 sm:p-6 border-2 border-indigo-100">
              {challenge.sequence.map((item, i) => (
                <div
                  key={i}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-display text-2xl sm:text-3xl font-extrabold shadow-sm border-2 ${
                    item === '❓'
                      ? 'bg-amber-100 border-amber-400 border-dashed text-amber-800 animate-pulse'
                      : 'bg-white border-indigo-200 text-indigo-950'
                  }`}
                >
                  {item}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {challenge.choices.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={lockedNext}
                  onClick={() => (c === challenge.answer ? advance(score + 100) : handleWrong())}
                  className="min-h-[68px] rounded-2xl bg-white hover:bg-indigo-50 border-2 border-indigo-200 border-b-4 font-display text-3xl font-extrabold text-indigo-950 flex items-center justify-center active:translate-y-0.5"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MINI-PUZZLE 2 : PUZZLE EXPRESS (RÉPARER UN ORGANIGRAMME / SCHÉMA) */}
        {challenge.type === 'puzzle' && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-gradient-to-br from-violet-50 to-indigo-50 border-2 border-violet-200 p-4 sm:p-6 space-y-4">
              <p className="text-center text-xs font-extrabold uppercase tracking-wide text-violet-700 flex items-center justify-center gap-1.5">
                <Puzzle className="w-4 h-4" aria-hidden="true" />
                {challenge.diagramTitle}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                {challenge.cells.map((cell, i) => (
                  <div
                    key={i}
                    className={`rounded-2xl border-2 p-4 text-center flex flex-col items-center justify-center gap-1.5 min-h-[104px] ${
                      cell.missing
                        ? 'bg-amber-100 border-amber-400 border-dashed ring-2 ring-amber-300 animate-pulse'
                        : 'bg-white border-violet-200 shadow-sm'
                    }`}
                  >
                    <span className="text-3xl" aria-hidden="true">
                      {cell.emoji}
                    </span>
                    <span className="font-display text-sm font-extrabold text-indigo-950">
                      {cell.missing ? 'Pièce manquante' : cell.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {challenge.pieces.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled={lockedNext}
                  onClick={() =>
                    p.label === challenge.answerLabel ? advance(score + 100) : handleWrong()
                  }
                  className="min-h-[68px] px-4 py-3 rounded-2xl bg-violet-600 hover:bg-violet-500 border-b-4 border-violet-800 text-white font-display text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 active:translate-y-0.5"
                >
                  <span className="text-2xl" aria-hidden="true">
                    {p.emoji}
                  </span>
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MINI-PUZZLE 3 : LE CHEMIN LOGIQUE */}
        {challenge.type === 'chemin' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-indigo-700 uppercase tracking-wide">
                Ton chemin ({orderedPicks.length} / {challenge.correctOrder.length}) :
              </p>
              <div className="min-h-[72px] rounded-2xl bg-indigo-50 border-2 border-dashed border-indigo-200 p-3 space-y-2">
                {orderedPicks.length === 0 ? (
                  <p className="text-sm font-bold text-indigo-500 text-center py-2">
                    Touche les cartes dans le bon ordre (1, 2, 3…)
                  </p>
                ) : (
                  orderedPicks.map((step, i) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => handlePickOrder(step)}
                      className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-indigo-600 text-white font-extrabold text-sm sm:text-base flex items-center gap-3 text-left"
                    >
                      <span className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="flex-1">{step}</span>
                      <span className="text-xs opacity-80">Retirer</span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              {challenge.steps
                .filter((s) => !orderedPicks.includes(s))
                .map((step) => (
                  <button
                    key={step}
                    type="button"
                    disabled={lockedNext}
                    onClick={() => handlePickOrder(step)}
                    className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-white hover:bg-indigo-50 border-2 border-indigo-200 border-b-4 text-left font-display text-base font-extrabold text-indigo-950 flex items-center justify-between gap-2 active:translate-y-0.5"
                  >
                    <span>{step}</span>
                    <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
                  </button>
                ))}
            </div>

            {orderedPicks.length > 0 && !lockedNext && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setOrderedPicks([]);
                  setFeedback(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-extrabold"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Recommencer</span>
              </button>
            )}
          </div>
        )}

        {hintText && (
          <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-3 text-sm font-bold text-amber-950">
            💡 {hintText}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`rounded-2xl border-2 px-4 py-3 text-sm sm:text-base font-extrabold flex items-center gap-2 ${
              feedbackTone === 'good'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-900'
            }`}
          >
            {feedbackTone === 'good' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
            ) : (
              <span aria-hidden="true" className="text-lg">🤗</span>
            )}
            <span>{feedback}</span>
          </div>
        )}
      </div>
    </div>
  );
}
