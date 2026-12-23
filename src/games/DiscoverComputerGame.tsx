import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playBounce,
  playClick,
  playCorrect,
  playGentleHint,
  playSnap,
  speakFrench,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

interface ComputerPart {
  id: string;
  label: string;
  emoji: string;
  role: string;
  kind: 'Entrée' | 'Sortie' | 'Cerveau' | 'Stockage';
  slotX: number; // % in blueprint
  slotY: number; // % in blueprint
  minLevel: DifficultyLevel;
}

const ALL_PARTS: readonly ComputerPart[] = [
  {
    id: 'ecran',
    label: 'Écran',
    emoji: '🖥️',
    role: 'Il affiche les images, les textes et les vidéos.',
    kind: 'Sortie',
    slotX: 50,
    slotY: 28,
    minLevel: 'debutant',
  },
  {
    id: 'unite',
    label: 'Unité centrale',
    emoji: '🗄️',
    role: 'Le cerveau et la mémoire de l’ordinateur.',
    kind: 'Cerveau',
    slotX: 83,
    slotY: 42,
    minLevel: 'debutant',
  },
  {
    id: 'clavier',
    label: 'Clavier',
    emoji: '⌨️',
    role: 'Il sert à écrire des lettres et des chiffres.',
    kind: 'Entrée',
    slotX: 43,
    slotY: 72,
    minLevel: 'debutant',
  },
  {
    id: 'souris',
    label: 'Souris',
    emoji: '🖱️',
    role: 'Elle déplace la flèche et clique sur les icônes.',
    kind: 'Entrée',
    slotX: 67,
    slotY: 74,
    minLevel: 'debutant',
  },
  {
    id: 'casque',
    label: 'Casque audio',
    emoji: '🎧',
    role: 'Il permet d’écouter les sons sans déranger.',
    kind: 'Sortie',
    slotX: 16,
    slotY: 36,
    minLevel: 'explorateur',
  },
  {
    id: 'imprimante',
    label: 'Imprimante',
    emoji: '🖨️',
    role: 'Elle sort tes dessins et devoirs sur papier.',
    kind: 'Sortie',
    slotX: 16,
    slotY: 74,
    minLevel: 'explorateur',
  },
  {
    id: 'webcam',
    label: 'Webcam',
    emoji: '📷',
    role: 'Elle filme ton visage pour la visioconférence.',
    kind: 'Entrée',
    slotX: 50,
    slotY: 8,
    minLevel: 'champion',
  },
  {
    id: 'usb',
    label: 'Clé USB',
    emoji: '💾',
    role: 'Elle transporte et sauvegarde tes fichiers.',
    kind: 'Stockage',
    slotX: 83,
    slotY: 79,
    minLevel: 'champion',
  },
];

function getPartsForLevel(difficulty: DifficultyLevel): ComputerPart[] {
  if (difficulty === 'debutant') return ALL_PARTS.filter((p) => p.minLevel === 'debutant');
  if (difficulty === 'explorateur') {
    return ALL_PARTS.filter((p) => p.minLevel === 'debutant' || p.minLevel === 'explorateur');
  }
  return [...ALL_PARTS];
}

export function DiscoverComputerGame({
  difficulty,
  onComplete,
  onScoreChange,
  registerHint,
  runKey,
}: GamePlayProps) {
  const parts = useMemo(() => getPartsForLevel(difficulty), [difficulty]);
  const [placed, setPlaced] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [wrongSlotId, setWrongSlotId] = useState<string | null>(null);
  const [hintSlotId, setHintSlotId] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<string>('Touche ou glisse une pièce à sa place !');
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    setPlaced([]);
    setSelectedId(null);
    setDraggingId(null);
    setWrongSlotId(null);
    setHintSlotId(null);
    setMistakes(0);
    setFeedback('Touche ou glisse une pièce sur la bonne silhouette !');
    onScoreChange?.(0, 'Pièces');
  }, [runKey, difficulty, onScoreChange]);

  const unplacedParts = useMemo(
    () => parts.filter((p) => !placed.includes(p.id)),
    [parts, placed]
  );

  const handleHint = useCallback(() => {
    const next = parts.find((p) => !placed.includes(p.id));
    if (!next) return;
    playGentleHint();
    setSelectedId(next.id);
    setHintSlotId(next.id);
    const msg = `Indice : ${next.label} — ${next.role}`;
    setFeedback(msg);
    speakFrench(msg);
    window.setTimeout(() => setHintSlotId(null), 2600);
  }, [parts, placed]);

  useEffect(() => {
    registerHint?.(handleHint);
    return () => registerHint?.(null);
  }, [registerHint, handleHint]);

  const tryPlace = useCallback(
    (partId: string, targetSlotId: string) => {
      if (placed.includes(targetSlotId)) return;
      const part = parts.find((p) => p.id === partId);
      if (!part) return;

      if (partId === targetSlotId) {
        const nextPlaced = [...placed, partId];
        setPlaced(nextPlaced);
        setSelectedId(null);
        setDraggingId(null);
        setHintSlotId(null);
        setBurst((b) => b + 1);
        playSnap();
        setFeedback(`Bravo ! ${part.label} : ${part.role}`);
        onScoreChange?.(nextPlaced.length, 'Pièces');

        if (nextPlaced.length === parts.length) {
          window.setTimeout(() => {
            playCorrect();
            const stars: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
            onComplete({
              stars,
              score: nextPlaced.length,
              maxScore: parts.length,
              summaryText: `Tu as assemblé les ${parts.length} composants de l'ordinateur !`,
            });
          }, 550);
        }
      } else {
        setMistakes((m) => m + 1);
        setWrongSlotId(targetSlotId);
        playBounce();
        setFeedback(`Presque ! Essaie encore pour placer « ${part.label} ».`);
        window.setTimeout(() => setWrongSlotId(null), 500);
      }
    },
    [placed, parts, mistakes, onComplete, onScoreChange]
  );

  return (
    <div className="flex-1 flex flex-col gap-4 sm:gap-5">
      <ConfettiBurst trigger={burst} intensity="small" />

      {/* Bulle mascotte et consigne vocale */}
      <div className="rounded-3xl bg-white border-2 border-blue-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-3xl shrink-0" aria-hidden="true">
            🤖
          </span>
          <p className="text-sm sm:text-base font-extrabold text-blue-950 leading-snug">
            {feedback}
          </p>
        </div>
        <button
          type="button"
          aria-label="Écouter le message"
          onClick={() => speakFrench(feedback)}
          className="w-12 h-12 rounded-2xl bg-blue-100 hover:bg-blue-200 text-blue-700 flex items-center justify-center shrink-0"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Bureau interactif (zones de dépôt) */}
      <div className="relative rounded-[28px] bg-gradient-to-b from-sky-100 via-blue-50 to-indigo-100 border-2 border-blue-300 shadow-inner min-h-[340px] sm:min-h-[400px] overflow-hidden p-3">
        {/* Surface du bureau dessinée */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 bottom-0 h-[44%] rounded-t-[32px] bg-gradient-to-b from-amber-100/90 to-amber-200/80 border-t-4 border-amber-300/80"
        />
        {/* Progression en haut */}
        <div className="relative z-10 flex items-center justify-between px-2 pb-2">
          <span className="text-xs sm:text-sm font-extrabold text-blue-900">
            Progression :{' '}
            <span className="tabular-nums">
              {placed.length} / {parts.length}
            </span>
          </span>
          {selectedId && (
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-700 bg-white px-3 py-1 rounded-full border border-blue-200">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Clique sur l&apos;emplacement !
            </span>
          )}
        </div>

        <div className="relative w-full h-[300px] sm:h-[340px]">
          {parts.map((part) => {
            const isPlaced = placed.includes(part.id);
            const isWrong = wrongSlotId === part.id;
            const isHint = hintSlotId === part.id;
            return (
              <button
                key={part.id}
                type="button"
                data-testid={`pc-slot-${part.id}`}
                onClick={() => {
                  if (isPlaced) {
                    playClick();
                    setFeedback(`${part.label} (${part.kind}) : ${part.role}`);
                    return;
                  }
                  if (selectedId) {
                    tryPlace(selectedId, part.id);
                  } else {
                    playClick();
                    setFeedback(`Emplacement pour : ${part.role}`);
                  }
                }}
                onDragOver={(e) => {
                  if (!isPlaced) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
                  if (droppedId) tryPlace(droppedId, part.id);
                }}
                style={{
                  left: `${part.slotX}%`,
                  top: `${part.slotY}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute min-w-[92px] sm:min-w-[122px] min-h-[68px] sm:min-h-[82px] px-2.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all duration-150 ${
                  isPlaced
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-md scale-105'
                    : isWrong
                      ? 'bg-rose-100 border-rose-400 scale-95'
                      : isHint
                        ? 'bg-amber-100 border-amber-500 ring-4 ring-amber-300/70 scale-105'
                        : selectedId
                          ? 'bg-white/95 border-dashed border-blue-500 hover:bg-blue-50 hover:scale-105 cursor-pointer'
                          : 'bg-white/80 border-dashed border-blue-300 text-blue-900'
                }`}
              >
                {isPlaced ? (
                  <>
                    <span className="text-2xl sm:text-3xl leading-none" aria-hidden="true">
                      {part.emoji}
                    </span>
                    <span className="text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {part.label}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-xl sm:text-2xl opacity-35" aria-hidden="true">
                      ?
                    </span>
                    <span className="text-[11px] sm:text-xs font-extrabold text-blue-800 text-center leading-tight">
                      {difficulty === 'champion' ? part.kind : part.label}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bac des pièces à glisser / toucher */}
      <div className="rounded-3xl bg-white border-2 border-slate-200 p-4 shadow-sm">
        <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500 mb-3">
          Pièces à placer ({unplacedParts.length})
        </p>
        {unplacedParts.length === 0 ? (
          <p className="text-center font-display text-lg font-extrabold text-emerald-700 py-3">
            Toutes les pièces sont bien placées !
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            {unplacedParts.map((part) => {
              const isSelected = selectedId === part.id;
              return (
                <button
                  key={part.id}
                  type="button"
                  draggable
                  data-testid={`pc-piece-${part.id}`}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', part.id);
                    setDraggingId(part.id);
                    setSelectedId(part.id);
                    playClick();
                  }}
                  onDragEnd={() => setDraggingId(null)}
                  onClick={() => {
                    playClick();
                    setSelectedId((prev) => (prev === part.id ? null : part.id));
                    setFeedback(`Où va « ${part.label} » ? ${part.role}`);
                  }}
                  className={`min-h-[68px] px-3 py-2.5 rounded-2xl border-2 flex items-center gap-2.5 text-start transition-all cursor-grab active:cursor-grabbing ${
                    isSelected
                      ? 'bg-blue-600 border-blue-700 text-white shadow-md scale-[1.03]'
                      : 'bg-blue-50 border-blue-200 hover:border-blue-400 text-blue-950'
                  }`}
                >
                  <span className="text-2xl sm:text-3xl shrink-0" aria-hidden="true">
                    {part.emoji}
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs sm:text-sm font-extrabold leading-tight truncate">
                      {part.label}
                    </span>
                    <span
                      className={`block text-[11px] font-semibold ${
                        isSelected ? 'text-blue-100' : 'text-blue-700'
                      }`}
                    >
                      {part.kind}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
