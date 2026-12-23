import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  HardDrive,
  Sparkles,
  Volume2,
  Wrench,
} from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playBounce,
  playClick,
  playCorrect,
  playGentleHint,
  playPop,
  playSnap,
  speakFrench,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

type BuilderMode = 'assemble' | 'sort';
type SortKind = 'Entrée' | 'Sortie' | 'Stockage';

interface ComputerPart {
  id: string;
  label: string;
  emoji: string;
  fact: string;
  kind: 'Entrée' | 'Sortie' | 'Cerveau' | 'Mémoire' | 'Stockage';
  slotX: number;
  slotY: number;
  tier: 1 | 2 | 3;
}

const ALL_PARTS: readonly ComputerPart[] = [
  // Niveau 1 (1 étoile) : souris, clavier, écran
  {
    id: 'ecran',
    label: 'Écran',
    emoji: '🖥️',
    fact: "L'écran affiche les images, les jeux et les textes.",
    kind: 'Sortie',
    slotX: 50,
    slotY: 28,
    tier: 1,
  },
  {
    id: 'clavier',
    label: 'Clavier',
    emoji: '⌨️',
    fact: 'Le clavier sert à écrire des lettres et des chiffres.',
    kind: 'Entrée',
    slotX: 42,
    slotY: 74,
    tier: 1,
  },
  {
    id: 'souris',
    label: 'Souris',
    emoji: '🖱️',
    fact: 'La souris déplace la flèche et clique sur les icônes.',
    kind: 'Entrée',
    slotX: 69,
    slotY: 75,
    tier: 1,
  },
  // Niveau 2 (2 étoiles) : CPU, RAM, imprimante, haut-parleurs
  {
    id: 'cpu',
    label: 'CPU (Processeur)',
    emoji: '🧠',
    fact: "Le CPU est le cerveau de l'ordinateur !",
    kind: 'Cerveau',
    slotX: 83,
    slotY: 28,
    tier: 2,
  },
  {
    id: 'ram',
    label: 'Mémoire RAM',
    emoji: '🟩',
    fact: "La RAM est la mémoire rapide qui aide l'ordinateur à réfléchir vite !",
    kind: 'Mémoire',
    slotX: 83,
    slotY: 60,
    tier: 2,
  },
  {
    id: 'imprimante',
    label: 'Imprimante',
    emoji: '🖨️',
    fact: "L'imprimante sort tes dessins et tes devoirs sur papier.",
    kind: 'Sortie',
    slotX: 16,
    slotY: 72,
    tier: 2,
  },
  {
    id: 'hautparleurs',
    label: 'Haut-parleurs',
    emoji: '🔊',
    fact: 'Les haut-parleurs font sortir la musique et les sons.',
    kind: 'Sortie',
    slotX: 18,
    slotY: 32,
    tier: 2,
  },
  // Niveau 3 (3 étoiles) : stockage & webcam
  {
    id: 'usb',
    label: 'Clé USB',
    emoji: '💾',
    fact: 'La clé USB sauvegarde et transporte tes fichiers partout !',
    kind: 'Stockage',
    slotX: 83,
    slotY: 84,
    tier: 3,
  },
  {
    id: 'webcam',
    label: 'Webcam',
    emoji: '📷',
    fact: 'La webcam envoie ton image dans l’ordinateur.',
    kind: 'Entrée',
    slotX: 50,
    slotY: 9,
    tier: 3,
  },
];

interface SortItem {
  id: string;
  label: string;
  emoji: string;
  category: SortKind;
  tip: string;
  minLevel: DifficultyLevel;
}

const SORT_ITEMS: readonly SortItem[] = [
  {
    id: 's-souris',
    label: 'Souris',
    emoji: '🖱️',
    category: 'Entrée',
    tip: "Elle envoie tes clics vers l'ordinateur.",
    minLevel: 'debutant',
  },
  {
    id: 's-ecran',
    label: 'Écran',
    emoji: '🖥️',
    category: 'Sortie',
    tip: 'Il fait sortir les images devant tes yeux.',
    minLevel: 'debutant',
  },
  {
    id: 's-clavier',
    label: 'Clavier',
    emoji: '⌨️',
    category: 'Entrée',
    tip: 'Il envoie les lettres que tu tapes.',
    minLevel: 'debutant',
  },
  {
    id: 's-hp',
    label: 'Haut-parleurs',
    emoji: '🔊',
    category: 'Sortie',
    tip: 'Ils font sortir la musique et les voix.',
    minLevel: 'debutant',
  },
  {
    id: 's-micro',
    label: 'Microphone',
    emoji: '🎤',
    category: 'Entrée',
    tip: "Il fait entrer ta voix dans l'ordinateur.",
    minLevel: 'explorateur',
  },
  {
    id: 's-imprimante',
    label: 'Imprimante',
    emoji: '🖨️',
    category: 'Sortie',
    tip: 'Elle sort tes images sur une feuille.',
    minLevel: 'explorateur',
  },
  {
    id: 's-webcam',
    label: 'Webcam',
    emoji: '📷',
    category: 'Entrée',
    tip: 'Elle filme et envoie la vidéo dedans.',
    minLevel: 'explorateur',
  },
  {
    id: 's-casque',
    label: 'Casque audio',
    emoji: '🎧',
    category: 'Sortie',
    tip: 'Il envoie le son vers tes oreilles.',
    minLevel: 'explorateur',
  },
  {
    id: 's-usb',
    label: 'Clé USB',
    emoji: '💾',
    category: 'Stockage',
    tip: 'Elle garde et sauvegarde tes fichiers.',
    minLevel: 'champion',
  },
  {
    id: 's-hdd',
    label: 'Disque dur',
    emoji: '🗄️',
    category: 'Stockage',
    tip: "Il stocke tous les jeux et photos de l'ordinateur.",
    minLevel: 'champion',
  },
  {
    id: 's-sd',
    label: 'Carte mémoire',
    emoji: '📇',
    category: 'Stockage',
    tip: 'Elle conserve les photos de la tablette.',
    minLevel: 'champion',
  },
];

function getAssembleParts(difficulty: DifficultyLevel): ComputerPart[] {
  if (difficulty === 'debutant') return ALL_PARTS.filter((p) => p.tier === 1);
  if (difficulty === 'explorateur') return ALL_PARTS.filter((p) => p.tier === 2);
  return [...ALL_PARTS];
}

function getSortQueue(difficulty: DifficultyLevel): SortItem[] {
  if (difficulty === 'debutant') return SORT_ITEMS.filter((i) => i.minLevel === 'debutant');
  if (difficulty === 'explorateur') {
    return SORT_ITEMS.filter((i) => i.minLevel === 'debutant' || i.minLevel === 'explorateur');
  }
  return [...SORT_ITEMS];
}

export function DiscoverComputerGame({
  difficulty,
  onComplete,
  onScoreChange,
  registerHint,
  muted,
  runKey,
}: GamePlayProps) {
  const [mode, setMode] = useState<BuilderMode>(
    difficulty === 'champion' ? 'sort' : 'assemble'
  );
  const parts = useMemo(() => getAssembleParts(difficulty), [difficulty]);
  const sortItems = useMemo(() => getSortQueue(difficulty), [difficulty]);

  // Mode A state
  const [placed, setPlaced] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [wrongSlotId, setWrongSlotId] = useState<string | null>(null);
  const [hintSlotId, setHintSlotId] = useState<string | null>(null);
  const [lastFact, setLastFact] = useState<string>('');
  const [snapReactId, setSnapReactId] = useState<string | null>(null);

  // Mode B (Conveyor belt) state
  const [sortQueue, setSortQueue] = useState<SortItem[]>(sortItems);
  const [beltPos, setBeltPos] = useState(0); // 0..100 %
  const [sortedCount, setSortedCount] = useState(0);
  const [sortScore, setSortScore] = useState(0);
  const [sortBinFlash, setSortBinFlash] = useState<{ kind: SortKind; ok: boolean } | null>(null);
  const [beltPaused, setBeltPaused] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<string>('Touche ou glisse une pièce à sa place !');
  const [burst, setBurst] = useState(0);
  const beltCompletedRef = useRef(false);

  const allowStorageBin = difficulty === 'champion';

  useEffect(() => {
    setMode(difficulty === 'champion' ? 'sort' : 'assemble');
    setPlaced([]);
    setSelectedId(null);
    setDraggingId(null);
    setWrongSlotId(null);
    setHintSlotId(null);
    setLastFact('');
    setSnapReactId(null);
    setSortQueue(getSortQueue(difficulty));
    setBeltPos(8);
    setSortedCount(0);
    setSortScore(0);
    setSortBinFlash(null);
    setBeltPaused(false);
    setMistakes(0);
    beltCompletedRef.current = false;
    setFeedback(
      difficulty === 'champion'
        ? 'Défi Tri Express : classe chaque objet dans Entrée, Sortie ou Stockage !'
        : 'Touche ou glisse chaque pièce sur sa silhouette lumineuse !'
    );
    onScoreChange?.(0, 'Pièces');
  }, [runKey, difficulty, onScoreChange]);

  const unplacedParts = useMemo(
    () => parts.filter((p) => !placed.includes(p.id)),
    [parts, placed]
  );

  // Conveyor belt gentle animation loop (Mode B)
  useEffect(() => {
    if (mode !== 'sort' || beltPaused || sortQueue.length === 0) return;
    const speedPerTick = difficulty === 'debutant' ? 0.55 : difficulty === 'explorateur' ? 0.9 : 1.1;
    const id = window.setInterval(() => {
      setBeltPos((prev) => {
        if (prev >= 90) {
          // Gentle loop-back instead of punishing game-over
          playGentleHint();
          setSortQueue((q) => (q.length > 1 ? [...q.slice(1), q[0]] : q));
          setFeedback('Oups, il est revenu au début du tapis ! Essaie de le trier.');
          return 8;
        }
        return prev + speedPerTick;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [mode, beltPaused, sortQueue.length, difficulty]);

  const handleSort = useCallback(
    (chosenKind: SortKind) => {
      if (beltCompletedRef.current || sortQueue.length === 0) return;
      const current = sortQueue[0];
      if (chosenKind === current.category) {
        const nextScore = sortScore + 15;
        const nextSorted = sortedCount + 1;
        const nextQueue = sortQueue.slice(1);
        setSortScore(nextScore);
        setSortedCount(nextSorted);
        setSortQueue(nextQueue);
        setBeltPos(8);
        setSortBinFlash({ kind: chosenKind, ok: true });
        setBurst((b) => b + 1);
        playSnap();
        setFeedback(`Bravo ! ${current.label} → ${current.category} ! ${current.tip}`);
        onScoreChange?.(nextScore, 'Score');
        window.setTimeout(() => setSortBinFlash(null), 420);

        if (nextQueue.length === 0) {
          beltCompletedRef.current = true;
          playCorrect();
          const stars: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
          window.setTimeout(() => {
            onComplete({
              stars,
              score: nextScore,
              maxScore: sortItems.length * 15,
              label: 'Score',
              summaryText: `Génial ! Tu as trié les ${sortItems.length} périphériques sur le tapis roulant !`,
            });
          }, 550);
        }
      } else {
        setMistakes((m) => m + 1);
        setSortBinFlash({ kind: chosenKind, ok: false });
        playBounce();
        setFeedback(`Pas tout à fait ! Indice : ${current.tip}`);
        window.setTimeout(() => setSortBinFlash(null), 450);
      }
    },
    [sortQueue, sortScore, sortedCount, mistakes, sortItems.length, onComplete, onScoreChange]
  );

  // Keyboard shortcuts for Mode B sorting
  useEffect(() => {
    if (mode !== 'sort') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSort('Entrée');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSort('Sortie');
      } else if (e.key === 'ArrowDown' && allowStorageBin) {
        e.preventDefault();
        handleSort('Stockage');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, allowStorageBin, handleSort]);

  const handleHint = useCallback(() => {
    if (mode === 'assemble') {
      const next = parts.find((p) => !placed.includes(p.id));
      if (!next) return;
      playGentleHint();
      setSelectedId(next.id);
      setHintSlotId(next.id);
      const msg = `Indice : ${next.label} — ${next.fact}`;
      setFeedback(msg);
      speakFrench(msg);
      window.setTimeout(() => setHintSlotId(null), 2800);
    } else if (sortQueue.length > 0) {
      playGentleHint();
      const cur = sortQueue[0];
      const msg = `Indice : ${cur.label} — ${cur.tip} (Bac ${cur.category})`;
      setFeedback(msg);
      speakFrench(msg);
    }
  }, [mode, parts, placed, sortQueue]);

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
        setSnapReactId(partId);
        setLastFact(part.fact);
        setBurst((b) => b + 1);
        playSnap();
        setFeedback(`Bravo ! ${part.label} : ${part.fact}`);
        if (!muted) speakFrench(part.fact);
        onScoreChange?.(nextPlaced.length, 'Pièces');
        window.setTimeout(() => setSnapReactId(null), 600);

        if (nextPlaced.length === parts.length) {
          window.setTimeout(() => {
            playCorrect();
            const stars: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
            onComplete({
              stars,
              score: nextPlaced.length,
              maxScore: parts.length,
              label: 'Pièces',
              summaryText: `Tu as assemblé les ${parts.length} composants de l'ordinateur !`,
            });
          }, 700);
        }
      } else {
        setMistakes((m) => m + 1);
        setWrongSlotId(targetSlotId);
        playBounce();
        setFeedback(`Presque ! Essaie encore pour placer « ${part.label} ».`);
        window.setTimeout(() => setWrongSlotId(null), 500);
      }
    },
    [placed, parts, mistakes, muted, onComplete, onScoreChange]
  );

  const currentSortItem = sortQueue[0] ?? null;

  return (
    <div className="flex-1 flex flex-col gap-3.5 sm:gap-4">
      <ConfettiBurst trigger={burst} intensity="small" />

      {/* Sélecteur des 2 modes */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white rounded-3xl border-2 border-blue-200 p-2 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="pc-mode-assemble"
            onClick={() => {
              playClick();
              setMode('assemble');
              setFeedback('Mode A : glisse ou touche chaque composant sur sa silhouette !');
            }}
            className={`min-h-[44px] px-4 rounded-2xl text-sm font-extrabold inline-flex items-center gap-2 transition-all ${
              mode === 'assemble'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-blue-50 text-blue-900 hover:bg-blue-100'
            }`}
          >
            <Wrench className="w-4 h-4" aria-hidden="true" />
            <span>Mode A : Assemble ton PC</span>
          </button>
          <button
            type="button"
            data-testid="pc-mode-sort"
            onClick={() => {
              playClick();
              setMode('sort');
              setBeltPos(8);
              setFeedback('Mode B : trie chaque objet avant la fin du tapis roulant !');
            }}
            className={`min-h-[44px] px-4 rounded-2xl text-sm font-extrabold inline-flex items-center gap-2 transition-all ${
              mode === 'sort'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
            }`}
          >
            <Cpu className="w-4 h-4" aria-hidden="true" />
            <span>
              Mode B : Entrée / Sortie{allowStorageBin ? ' / Stockage' : ' ?'}
            </span>
          </button>
        </div>

        {mode === 'sort' && (
          <button
            type="button"
            onClick={() => {
              playClick();
              setBeltPaused((p) => !p);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold"
          >
            {beltPaused ? '▶ Reprendre tapis' : '⏸ Pause tapis'}
          </button>
        )}
      </div>

      {/* Bulle mascotte et fait audio */}
      <div className="rounded-3xl bg-white border-2 border-blue-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-3xl shrink-0" aria-hidden="true">
            {snapReactId ? '🥳' : '🤖'}
          </span>
          <p className="text-sm sm:text-base font-extrabold text-blue-950 leading-snug">
            {feedback}
          </p>
        </div>
        <button
          type="button"
          aria-label="Écouter l’explication"
          onClick={() => speakFrench(lastFact || feedback)}
          className="w-11 h-11 rounded-2xl bg-blue-100 hover:bg-blue-200 text-blue-700 flex items-center justify-center shrink-0"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* MODE A : ASSEMBLE TON PC */}
      {mode === 'assemble' && (
        <>
          <div className="relative rounded-[28px] bg-gradient-to-b from-sky-100 via-blue-50 to-indigo-100 border-2 border-blue-300 shadow-inner min-h-[320px] sm:min-h-[370px] overflow-hidden p-3">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 bottom-0 h-[44%] rounded-t-[32px] bg-gradient-to-b from-amber-100/90 to-amber-200/80 border-t-4 border-amber-300/80"
            />
            <div className="relative z-10 flex items-center justify-between px-2 pb-2">
              <span className="text-xs sm:text-sm font-extrabold text-blue-900">
                Pièces posées :{' '}
                <span className="tabular-nums">
                  {placed.length} / {parts.length}
                </span>
              </span>
              {selectedId && (
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-700 bg-white px-3 py-1 rounded-full border border-blue-300 animate-pulse">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Pose sur la silhouette !
                </span>
              )}
            </div>

            <div className="relative w-full h-[290px] sm:h-[330px]">
              {parts.map((part) => {
                const isPlaced = placed.includes(part.id);
                const isWrong = wrongSlotId === part.id;
                const isHint = hintSlotId === part.id;
                const isSnapping = snapReactId === part.id;
                return (
                  <button
                    key={part.id}
                    type="button"
                    data-testid={`pc-slot-${part.id}`}
                    onClick={() => {
                      if (isPlaced) {
                        playPop(1);
                        setFeedback(`${part.label} : ${part.fact}`);
                        if (!muted) speakFrench(part.fact);
                        return;
                      }
                      if (selectedId) {
                        tryPlace(selectedId, part.id);
                      } else {
                        playClick();
                        setFeedback(`Emplacement pour : ${part.label} (${part.kind})`);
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
                    className={`absolute min-w-[92px] sm:min-w-[122px] min-h-[68px] sm:min-h-[82px] px-2.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all duration-200 ${
                      isPlaced
                        ? `bg-emerald-50 border-emerald-400 text-emerald-950 shadow-lg ${
                            isSnapping ? 'scale-125 ring-4 ring-yellow-300' : 'scale-105'
                          }`
                        : isWrong
                          ? 'bg-rose-100 border-rose-400 scale-95'
                          : isHint
                            ? 'bg-amber-100 border-amber-500 ring-4 ring-amber-300 scale-105'
                            : selectedId || draggingId
                              ? 'bg-white border-dashed border-blue-500 ring-2 ring-cyan-300/80 shadow-[0_0_20px_rgba(56,189,248,0.45)] hover:scale-105 cursor-pointer'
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
                          ✨
                        </span>
                        <span className="text-[11px] sm:text-xs font-extrabold text-blue-800 text-center leading-tight">
                          {part.label}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-white border-2 border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500 mb-3">
              Pièces à assembler ({unplacedParts.length})
            </p>
            {unplacedParts.length === 0 ? (
              <p className="text-center font-display text-lg font-extrabold text-emerald-700 py-3">
                Super travail ! Essaie aussi le Mode B « Entrée / Sortie ? » !
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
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
                        setFeedback(`Où va « ${part.label} » ? ${part.fact}`);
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
        </>
      )}

      {/* MODE B : TAPIS ROULANT ENTRÉE / SORTIE / STOCKAGE */}
      {mode === 'sort' && (
        <div
          data-testid="pc-conveyor-section"
          className="rounded-[28px] bg-white border-2 border-indigo-200 p-4 sm:p-6 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-900 text-xs sm:text-sm font-extrabold">
              Triés : {sortedCount} / {sortItems.length}
            </span>
            <span className="text-xs font-bold text-slate-500">
              Utilise les boutons ou les flèches ← / →{allowStorageBin ? ' / ↓' : ''}
            </span>
          </div>

          {/* Tapis roulant animé */}
          <div className="relative h-40 rounded-3xl bg-gradient-to-b from-sky-100 to-indigo-100 border-4 border-indigo-200 overflow-hidden flex items-center">
            {/* Rail du tapis */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-9 bg-slate-800 border-t-4 border-slate-600 flex items-center justify-around px-4"
            >
              {Array.from({ length: 10 }).map((_, i) => (
                <span key={i} className="w-6 h-2 rounded-full bg-amber-400/70" />
              ))}
            </div>

            {currentSortItem && (
              <div
                style={{ left: `${Math.min(82, Math.max(8, beltPos))}%` }}
                className="absolute bottom-9 -translate-x-1/2 transition-all duration-100"
              >
                <div
                  draggable
                  data-testid="pc-conveyor-item"
                  className="bg-white rounded-3xl border-4 border-blue-400 shadow-[0_12px_28px_rgba(37,99,235,0.22)] px-5 py-3 flex flex-col items-center gap-1 min-w-[120px] cursor-grab"
                >
                  <span className="text-4xl sm:text-5xl leading-none" aria-hidden="true">
                    {currentSortItem.emoji}
                  </span>
                  <span className="font-display text-sm sm:text-base font-extrabold text-slate-900 whitespace-nowrap">
                    {currentSortItem.label}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bacs de tri */}
          <div
            className={`grid gap-3 ${
              allowStorageBin ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            <button
              type="button"
              data-testid="pc-bin-entree"
              onClick={() => handleSort('Entrée')}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleSort('Entrée');
              }}
              className={`min-h-[84px] rounded-3xl border-b-4 p-4 font-display text-lg sm:text-xl font-extrabold flex items-center justify-center gap-3 transition-transform active:translate-y-0.5 ${
                sortBinFlash?.kind === 'Entrée'
                  ? sortBinFlash.ok
                    ? 'bg-emerald-500 border-emerald-700 text-white scale-105'
                    : 'bg-rose-400 border-rose-600 text-white scale-95'
                  : 'bg-blue-600 hover:bg-blue-500 border-blue-800 text-white'
              }`}
            >
              <ArrowLeft className="w-6 h-6 shrink-0" aria-hidden="true" />
              <div className="text-left">
                <span className="block leading-tight">Entrée</span>
                <span className="block text-xs font-bold text-blue-100">
                  Envoie vers le PC
                </span>
              </div>
            </button>

            <button
              type="button"
              data-testid="pc-bin-sortie"
              onClick={() => handleSort('Sortie')}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleSort('Sortie');
              }}
              className={`min-h-[84px] rounded-3xl border-b-4 p-4 font-display text-lg sm:text-xl font-extrabold flex items-center justify-center gap-3 transition-transform active:translate-y-0.5 ${
                sortBinFlash?.kind === 'Sortie'
                  ? sortBinFlash.ok
                    ? 'bg-emerald-500 border-emerald-700 text-white scale-105'
                    : 'bg-rose-400 border-rose-600 text-white scale-95'
                  : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-800 text-white'
              }`}
            >
              <div className="text-right">
                <span className="block leading-tight">Sortie</span>
                <span className="block text-xs font-bold text-emerald-100">
                  Affiche ou fait du son
                </span>
              </div>
              <ArrowRight className="w-6 h-6 shrink-0" aria-hidden="true" />
            </button>

            {allowStorageBin && (
              <button
                type="button"
                data-testid="pc-bin-stockage"
                onClick={() => handleSort('Stockage')}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleSort('Stockage');
                }}
                className={`min-h-[84px] rounded-3xl border-b-4 p-4 font-display text-lg sm:text-xl font-extrabold flex items-center justify-center gap-3 transition-transform active:translate-y-0.5 ${
                  sortBinFlash?.kind === 'Stockage'
                    ? sortBinFlash.ok
                      ? 'bg-emerald-500 border-emerald-700 text-white scale-105'
                      : 'bg-rose-400 border-rose-600 text-white scale-95'
                    : 'bg-purple-600 hover:bg-purple-500 border-purple-800 text-white'
                }`}
              >
                <HardDrive className="w-6 h-6 shrink-0" aria-hidden="true" />
                <div className="text-left">
                  <span className="block leading-tight">Stockage</span>
                  <span className="block text-xs font-bold text-purple-100">
                    Sauvegarde les fichiers
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
