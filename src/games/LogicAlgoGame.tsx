import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playClick,
  playCorrect,
  playGentleHint,
  playSnap,
  speakFrench,
} from './engine/audio';

interface PatternPuzzle {
  type: 'pattern';
  id: string;
  prompt: string;
  sequence: string[];
  choices: string[];
  answer: string;
  hint: string;
}

interface OrderPuzzle {
  type: 'order';
  id: string;
  prompt: string;
  steps: string[]; // shuffled pool shown to child
  correctOrder: string[];
  hint: string;
}

interface ConditionPuzzle {
  type: 'condition';
  id: string;
  prompt: string;
  conditionText: string;
  choices: { label: string; emoji: string }[];
  answerLabel: string;
  hint: string;
}

type LogicPuzzle = PatternPuzzle | OrderPuzzle | ConditionPuzzle;

const PUZZLES_BY_LEVEL: Record<DifficultyLevel, LogicPuzzle[]> = {
  debutant: [
    {
      type: 'pattern',
      id: 'l-d1',
      prompt: 'Quelle image complète la suite ?',
      sequence: ['🔴', '🔵', '🔴', '🔵', '❓'],
      choices: ['🔴', '🟢', '⭐', '🟣'],
      answer: '🔴',
      hint: 'Regarde : rouge, bleu, rouge, bleu... ensuite vient le rouge !',
    },
    {
      type: 'condition',
      id: 'l-d2',
      prompt: 'Choisis la bonne action logique :',
      conditionText: 'SI il pleut dehors 🌧️ ALORS...',
      choices: [
        { label: 'Prendre un parapluie', emoji: '☂️' },
        { label: 'Mettre des lunettes de soleil', emoji: '🕶️' },
        { label: 'Arroser les fleurs', emoji: '🚿' },
      ],
      answerLabel: 'Prendre un parapluie',
      hint: 'Pour ne pas être mouillé quand il pleut, on prend un parapluie.',
    },
    {
      type: 'order',
      id: 'l-d3',
      prompt: 'Remets les étapes dans le bon ordre pour allumer l’ordinateur :',
      steps: ['Attendre le bureau', 'Appuyer sur Marche', 'Cliquer sur le jeu'],
      correctOrder: ['Appuyer sur Marche', 'Attendre le bureau', 'Cliquer sur le jeu'],
      hint: 'On commence toujours par appuyer sur le bouton Marche !',
    },
    {
      type: 'pattern',
      id: 'l-d4',
      prompt: 'Trouve le prochain symbole :',
      sequence: ['⭐', '⭐', '🌙', '⭐', '⭐', '❓'],
      choices: ['⭐', '🌙', '☀️', '❤️'],
      answer: '🌙',
      hint: 'Deux étoiles, une lune, deux étoiles, puis une...',
    },
  ],
  explorateur: [
    {
      type: 'pattern',
      id: 'l-e1',
      prompt: 'Observe bien le rythme des formes :',
      sequence: ['🤖', '⚡', '🔋', '🤖', '⚡', '❓'],
      choices: ['🤖', '⚡', '🔋', '🚀'],
      answer: '🔋',
      hint: 'Le motif se répète par groupe de 3 images.',
    },
    {
      type: 'order',
      id: 'l-e2',
      prompt: 'Ordonne l’algorithme pour envoyer un dessin au prof :',
      steps: ['Cliquer sur Envoyer', 'Dessiner ton image', 'Enregistrer le fichier'],
      correctOrder: ['Dessiner ton image', 'Enregistrer le fichier', 'Cliquer sur Envoyer'],
      hint: 'Avant d’envoyer ton travail, il faut le créer puis l’enregistrer !',
    },
    {
      type: 'condition',
      id: 'l-e3',
      prompt: 'Aide le robot à réfléchir :',
      conditionText: 'SI un mur est devant le robot 🧱 ALORS...',
      choices: [
        { label: 'Tourner pour éviter', emoji: '↩️' },
        { label: 'Fonce tout droit', emoji: '💥' },
        { label: 'S’endormir', emoji: '😴' },
      ],
      answerLabel: 'Tourner pour éviter',
      hint: 'Un robot malin détecte l’obstacle et change de direction !',
    },
    {
      type: 'pattern',
      id: 'l-e4',
      prompt: 'Complète la suite de nombres :',
      sequence: ['2', '4', '6', '8', '❓'],
      choices: ['9', '10', '12', '7'],
      answer: '10',
      hint: 'On ajoute 2 à chaque pas : 8 + 2 = ...',
    },
    {
      type: 'order',
      id: 'l-e5',
      prompt: 'Comment fabriquer un sandwich logique ?',
      steps: ['Refermer avec le pain', 'Poser le fromage', 'Prendre une tranche de pain'],
      correctOrder: ['Prendre une tranche de pain', 'Poser le fromage', 'Refermer avec le pain'],
      hint: 'Commence par la base du sandwich.',
    },
  ],
  champion: [
    {
      type: 'pattern',
      id: 'l-c1',
      prompt: 'Défi numérique : quel nombre vient ensuite ?',
      sequence: ['1', '3', '6', '10', '❓'],
      choices: ['13', '14', '15', '16'],
      answer: '15',
      hint: 'Regarde les sauts : +2, +3, +4... donc ensuite +5 !',
    },
    {
      type: 'condition',
      id: 'l-c2',
      prompt: 'Double condition logique :',
      conditionText: 'SI score ≥ 100 ET vies > 0 ALORS...',
      choices: [
        { label: 'Passer au niveau suivant', emoji: '🏆' },
        { label: 'Tout effacer', emoji: '🗑️' },
        { label: 'Éteindre la tablette', emoji: '🔌' },
      ],
      answerLabel: 'Passer au niveau suivant',
      hint: 'Les deux conditions sont vraies, le joueur gagne le niveau !',
    },
    {
      type: 'order',
      id: 'l-c3',
      prompt: 'Ordonne les 4 étapes d’un programme Scratch :',
      steps: [
        'Déplacer le lutin',
        'Drapeau vert cliqué',
        'Dire « Bravo ! »',
        'Répéter 3 fois',
      ],
      correctOrder: [
        'Drapeau vert cliqué',
        'Répéter 3 fois',
        'Déplacer le lutin',
        'Dire « Bravo ! »',
      ],
      hint: 'Un programme Scratch démarre presque toujours par « Drapeau vert cliqué ».',
    },
    {
      type: 'pattern',
      id: 'l-c4',
      prompt: 'Trouve le code secret manquant :',
      sequence: ['⬆️', '➡️', '⬇️', '⬅️', '⬆️', '❓'],
      choices: ['⬅️', '⬇️', '➡️', '⬆️'],
      answer: '➡️',
      hint: 'La flèche tourne dans le sens des aiguilles d’une montre !',
    },
    {
      type: 'condition',
      id: 'l-c5',
      prompt: 'Logique de sécurité informatique :',
      conditionText: 'SI un inconnu demande ton mot de passe 🔒 ALORS...',
      choices: [
        { label: 'Ne rien dire et prévenir un adulte', emoji: '🛡️' },
        { label: 'Le partager avec tout le monde', emoji: '📢' },
        { label: 'L’écrire sur le tableau', emoji: '📝' },
      ],
      answerLabel: 'Ne rien dire et prévenir un adulte',
      hint: 'Un mot de passe reste toujours secret !',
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
  const puzzles = PUZZLES_BY_LEVEL[difficulty];
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [orderedPicks, setOrderedPicks] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<'good' | 'gentle'>('good');
  const [hintText, setHintText] = useState<string | null>(null);
  const [lockedNext, setLockedNext] = useState(false);

  const puzzle = puzzles[Math.min(idx, puzzles.length - 1)];

  useEffect(() => {
    setIdx(0);
    setScore(0);
    setMistakes(0);
    setOrderedPicks([]);
    setFeedback(null);
    setHintText(null);
    setLockedNext(false);
    onScoreChange?.(0, 'Énigmes');
  }, [difficulty, runKey, onScoreChange]);

  useEffect(() => {
    if (!registerHint) return;
    registerHint(() => {
      playGentleHint();
      setHintText(puzzle.hint);
      speakFrench(puzzle.hint);
    });
    return () => registerHint(null);
  }, [registerHint, puzzle.hint]);

  const advancePuzzle = (nextScore: number) => {
    setLockedNext(true);
    playCorrect();
    setFeedback('Bravo, logique parfaite !');
    setFeedbackTone('good');
    setScore(nextScore);
    onScoreChange?.(nextScore, 'Score');

    window.setTimeout(() => {
      if (idx + 1 >= puzzles.length) {
        const stars: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
        onComplete({
          stars,
          score: nextScore,
          maxScore: puzzles.length * 100,
          label: 'Score',
          summaryText: `Tu as résolu les ${puzzles.length} défis de logique et d’algorithmes !`,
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
    setFeedback('Presque ! Réfléchis calmement et essaie encore.');
    setFeedbackTone('gentle');
  };

  const handlePickOrder = (step: string) => {
    if (lockedNext || puzzle.type !== 'order') return;
    if (orderedPicks.includes(step)) {
      playClick();
      setOrderedPicks((prev) => prev.filter((s) => s !== step));
      return;
    }
    playSnap();
    const next = [...orderedPicks, step];
    setOrderedPicks(next);
    if (next.length === puzzle.correctOrder.length) {
      const ok = next.every((val, i) => val === puzzle.correctOrder[i]);
      if (ok) {
        advancePuzzle(score + 100);
      } else {
        handleWrong();
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col gap-4 max-w-3xl mx-auto w-full">
      {/* Progression */}
      <div className="bg-white rounded-3xl border-2 border-indigo-200 px-4 py-3 shadow-sm flex items-center justify-between gap-3">
        <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-900 text-xs sm:text-sm font-extrabold whitespace-nowrap">
          Défi {idx + 1} / {puzzles.length}
        </span>
        <div className="flex-1 h-3 rounded-full bg-indigo-100 overflow-hidden max-w-[260px]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
            style={{ width: `${Math.round((idx / puzzles.length) * 100)}%` }}
          />
        </div>
        <button
          type="button"
          aria-label="Écouter l’énigme"
          onClick={() => {
            playClick();
            speakFrench(
              puzzle.type === 'condition'
                ? `${puzzle.prompt} ${puzzle.conditionText}`
                : puzzle.prompt
            );
          }}
          className="w-10 h-10 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 flex items-center justify-center"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Carte d'énigme */}
      <div className="bg-white rounded-[32px] border-2 border-indigo-200 shadow-[0_16px_40px_rgba(67,56,202,0.12)] p-5 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="w-12 h-12 rounded-2xl bg-indigo-100 text-2xl flex items-center justify-center shrink-0"
          >
            {puzzle.type === 'pattern' ? '🧩' : puzzle.type === 'order' ? '📋' : '🚦'}
          </span>
          <div className="space-y-1">
            <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
              {puzzle.type === 'pattern'
                ? 'Suite logique'
                : puzzle.type === 'order'
                  ? 'Algorithme à ordonner'
                  : 'Règle SI / ALORS'}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-indigo-950 leading-snug">
              {puzzle.prompt}
            </h2>
          </div>
        </div>

        {/* Type 1 : Suite logique */}
        {puzzle.type === 'pattern' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-indigo-50/70 rounded-3xl p-4 sm:p-6 border-2 border-indigo-100">
              {puzzle.sequence.map((item, i) => (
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
              {puzzle.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  disabled={lockedNext}
                  data-testid={`logic-choice-${choice}`}
                  onClick={() => {
                    if (choice === puzzle.answer) {
                      advancePuzzle(score + 100);
                    } else {
                      handleWrong();
                    }
                  }}
                  className="min-h-[68px] rounded-2xl bg-white hover:bg-indigo-50 border-2 border-indigo-200 border-b-4 hover:border-indigo-400 font-display text-3xl font-extrabold text-indigo-950 flex items-center justify-center transition-transform active:translate-y-0.5"
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Type 2 : Règle SI... ALORS... */}
        {puzzle.type === 'condition' && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white p-5 text-center shadow-md">
              <p className="font-display text-lg sm:text-2xl font-extrabold">
                {puzzle.conditionText}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {puzzle.choices.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  disabled={lockedNext}
                  onClick={() => {
                    if (c.label === puzzle.answerLabel) {
                      advancePuzzle(score + 100);
                    } else {
                      handleWrong();
                    }
                  }}
                  className="min-h-[62px] px-5 py-3 rounded-2xl bg-indigo-50/70 hover:bg-indigo-100 border-2 border-indigo-200 border-b-4 text-left flex items-center gap-3.5 transition-transform active:translate-y-0.5"
                >
                  <span aria-hidden="true" className="text-3xl shrink-0">
                    {c.emoji}
                  </span>
                  <span className="font-display text-base sm:text-lg font-extrabold text-indigo-950">
                    {c.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Type 3 : Ordonner un algorithme */}
        {puzzle.type === 'order' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-indigo-700 uppercase tracking-wide">
                Ton ordre ({orderedPicks.length} / {puzzle.correctOrder.length}) :
              </p>
              <div className="min-h-[72px] rounded-2xl bg-indigo-50 border-2 border-dashed border-indigo-200 p-3 space-y-2">
                {orderedPicks.length === 0 ? (
                  <p className="text-sm font-bold text-indigo-500 text-center py-2">
                    Touche les cartes dans l’ordre (1, 2, 3...)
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
              {puzzle.steps
                .filter((s) => !orderedPicks.includes(s))
                .map((step) => (
                  <button
                    key={step}
                    type="button"
                    disabled={lockedNext}
                    onClick={() => handlePickOrder(step)}
                    className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-white hover:bg-indigo-50 border-2 border-indigo-200 border-b-4 text-left font-display text-base font-extrabold text-indigo-950 flex items-center justify-between gap-2 transition-transform active:translate-y-0.5"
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
                <span>Recommencer l’ordre</span>
              </button>
            )}
          </div>
        )}

        {/* Indice doux */}
        {hintText && (
          <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 px-4 py-3 text-sm font-bold text-amber-950">
            💡 {hintText}
          </div>
        )}

        {/* Retour encourageant */}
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
