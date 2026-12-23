import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Trash2 } from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playBounce,
  playClick,
  playCorrect,
  playGentleHint,
  playPop,
  playSnap,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

type BlockId = 'right' | 'left' | 'up' | 'down' | 'jump' | 'say' | 'repeat2';

interface BlockDef {
  id: BlockId;
  label: string;
  emoji: string;
  colorClass: string;
}

const BLOCK_DEFS: Record<BlockId, BlockDef> = {
  right: { id: 'right', label: 'Droite →', emoji: '➡️', colorClass: 'bg-blue-500 border-blue-700 text-white' },
  left: { id: 'left', label: 'Gauche ←', emoji: '⬅️', colorClass: 'bg-blue-500 border-blue-700 text-white' },
  up: { id: 'up', label: 'Haut ↑', emoji: '⬆️', colorClass: 'bg-sky-500 border-sky-700 text-white' },
  down: { id: 'down', label: 'Bas ↓', emoji: '⬇️', colorClass: 'bg-sky-500 border-sky-700 text-white' },
  jump: { id: 'jump', label: 'Sauter !', emoji: '🦘', colorClass: 'bg-amber-400 border-amber-600 text-slate-950' },
  say: { id: 'say', label: 'Dire Bravo !', emoji: '💬', colorClass: 'bg-purple-500 border-purple-700 text-white' },
  repeat2: { id: 'repeat2', label: 'Répéter ×2 (suivant)', emoji: '🔁', colorClass: 'bg-orange-500 border-orange-700 text-white' },
};

interface ScratchPuzzle {
  cols: number;
  rows: number;
  start: [number, number];
  goal: [number, number];
  stars: [number, number][];
  blocks: [number, number][];
  palette: BlockId[];
  hintSeq: BlockId[];
  requireSay?: boolean;
  mission: string;
}

const PUZZLES: Record<DifficultyLevel, ScratchPuzzle> = {
  debutant: {
    cols: 5,
    rows: 4,
    start: [0, 2],
    goal: [3, 2],
    stars: [[2, 2]],
    blocks: [[1, 0], [3, 0]],
    palette: ['right', 'left', 'up', 'down', 'jump'],
    hintSeq: ['right', 'right', 'right'],
    mission: 'Assemble les blocs pour guider le chat vers le drapeau doré !',
  },
  explorateur: {
    cols: 5,
    rows: 4,
    start: [0, 3],
    goal: [3, 1],
    stars: [[2, 3], [3, 2]],
    blocks: [[1, 1], [2, 1]],
    palette: ['right', 'left', 'up', 'down', 'say'],
    hintSeq: ['right', 'right', 'right', 'up', 'up', 'say'],
    requireSay: true,
    mission: 'Atteins le drapeau en évitant les briques puis dis « Bravo ! ».',
  },
  champion: {
    cols: 6,
    rows: 4,
    start: [0, 3],
    goal: [4, 1],
    stars: [[2, 3], [4, 3], [4, 2]],
    blocks: [[1, 1], [2, 1], [3, 1]],
    palette: ['repeat2', 'right', 'up', 'left', 'down', 'say'],
    hintSeq: ['repeat2', 'right', 'repeat2', 'right', 'repeat2', 'up', 'say'],
    requireSay: true,
    mission: 'Utilise la boucle « Répéter ×2 » pour atteindre le drapeau et dire « Bravo ! ».',
  },
};

function expandScript(script: BlockId[]): BlockId[] {
  const out: BlockId[] = [];
  for (let i = 0; i < script.length; i++) {
    const b = script[i];
    if (b === 'repeat2') {
      const next = script[i + 1];
      if (next && next !== 'repeat2') {
        out.push(next, next);
        i++;
      }
    } else {
      out.push(b);
    }
  }
  return out;
}

export function ScratchDefisGame({
  difficulty,
  onComplete,
  onScoreChange,
  registerHint,
  runKey,
}: GamePlayProps) {
  const puzzle = PUZZLES[difficulty];
  const [script, setScript] = useState<BlockId[]>([]);
  const [spritePos, setSpritePos] = useState<[number, number]>(puzzle.start);
  const [collected, setCollected] = useState<string[]>([]);
  const [bubble, setBubble] = useState<string | null>(null);
  const [jumping, setJumping] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string>(puzzle.mission);
  const [burst, setBurst] = useState(0);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    clearTimer();
    setScript([]);
    setSpritePos(puzzle.start);
    setCollected([]);
    setBubble(null);
    setJumping(false);
    setRunning(false);
    setMessage(puzzle.mission);
    onScoreChange?.(0, 'Blocs');
    return clearTimer;
  }, [runKey, difficulty, puzzle, onScoreChange]);

  const handleHint = useCallback(() => {
    if (running) return;
    playGentleHint();
    const nextIdx = script.length;
    const suggested = puzzle.hintSeq[nextIdx];
    if (suggested) {
      setMessage(`Indice : essaie d’ajouter le bloc « ${BLOCK_DEFS[suggested].label} » !`);
    } else {
      setMessage('Indice : clique sur Exécuter pour tester ton programme !');
    }
  }, [running, script.length, puzzle.hintSeq]);

  useEffect(() => {
    registerHint?.(handleHint);
    return () => registerHint?.(null);
  }, [registerHint, handleHint]);

  const addBlock = (id: BlockId) => {
    if (running || script.length >= 12) return;
    playSnap();
    setScript((prev) => {
      const next = [...prev, id];
      onScoreChange?.(next.length, 'Blocs');
      return next;
    });
  };

  const removeBlockAt = (idx: number) => {
    if (running) return;
    playClick();
    setScript((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      onScoreChange?.(next.length, 'Blocs');
      return next;
    });
  };

  const isWall = useCallback(
    (x: number, y: number) => puzzle.blocks.some(([bx, by]) => bx === x && by === y),
    [puzzle.blocks]
  );

  const runScript = () => {
    if (running) return;
    if (script.length === 0) {
      playBounce();
      setMessage('Ajoute d’abord au moins un bloc dans le script !');
      return;
    }

    const actions = expandScript(script);
    setRunning(true);
    setSpritePos(puzzle.start);
    setCollected([]);
    setBubble(null);
    setMessage('Exécution en cours…');

    let cx = puzzle.start[0];
    let cy = puzzle.start[1];
    let saidBravo = false;
    const gotStars = new Set<string>();

    const step = (idx: number) => {
      if (idx >= actions.length) {
        setRunning(false);
        const reached = cx === puzzle.goal[0] && cy === puzzle.goal[1];
        if (reached && (!puzzle.requireSay || saidBravo)) {
          setBurst((b) => b + 1);
          playCorrect();
          setMessage('Mission réussie ! Ton programme est génial !');
          const starsCount: 1 | 2 | 3 =
            gotStars.size === puzzle.stars.length && script.length <= puzzle.hintSeq.length + 1
              ? 3
              : gotStars.size >= 1
                ? 2
                : 1;
          timerRef.current = window.setTimeout(() => {
            onComplete({
              stars: starsCount,
              score: 100 + gotStars.size * 25,
              summaryText: `Programme réussi avec ${script.length} blocs et ${gotStars.size} étoiles ramassées !`,
            });
          }, 550);
        } else if (reached && puzzle.requireSay && !saidBravo) {
          playGentleHint();
          setMessage('Tu es au drapeau ! Ajoute le bloc « Dire Bravo ! » pour finir !');
        } else {
          playBounce();
          setMessage('Presque ! Regarde où le chat s’est arrêté et ajuste tes blocs.');
        }
        return;
      }

      const act = actions[idx];
      if (act === 'say') {
        saidBravo = true;
        setBubble('Bravo !');
        playPop(2);
      } else if (act === 'jump') {
        setJumping(true);
        playPop(1);
        window.setTimeout(() => setJumping(false), 320);
      } else {
        let nx = cx;
        let ny = cy;
        if (act === 'right') nx += 1;
        if (act === 'left') nx -= 1;
        if (act === 'up') ny -= 1;
        if (act === 'down') ny += 1;
        if (nx >= 0 && nx < puzzle.cols && ny >= 0 && ny < puzzle.rows && !isWall(nx, ny)) {
          cx = nx;
          cy = ny;
          setSpritePos([cx, cy]);
          playPop(0);
          const starKey = `${cx},${cy}`;
          if (puzzle.stars.some(([sx, sy]) => sx === cx && sy === cy)) {
            gotStars.add(starKey);
            setCollected(Array.from(gotStars));
            playPop(4);
          }
        } else {
          playBounce();
          setMessage('Aïe, un obstacle ! Essaie une autre direction.');
        }
      }

      timerRef.current = window.setTimeout(() => step(idx + 1), 390);
    };

    timerRef.current = window.setTimeout(() => step(0), 220);
  };

  return (
    <div className="flex-1 flex flex-col gap-4">
      <ConfettiBurst trigger={burst} intensity="small" />

      <div className="rounded-3xl bg-white border-2 border-orange-200 px-5 py-3.5 flex items-center gap-3 shadow-xs">
        <span className="text-3xl shrink-0" aria-hidden="true">
          🐱
        </span>
        <p className="text-sm sm:text-base font-extrabold text-orange-950">{message}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
        {/* Scène Scratch animée */}
        <div className="lg:col-span-6 rounded-[28px] bg-gradient-to-br from-orange-100 via-amber-50 to-sky-100 border-2 border-orange-300 p-4 flex flex-col justify-between gap-3">
          <div
            className="grid gap-1.5 mx-auto w-full max-w-[440px]"
            style={{
              gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: puzzle.rows * puzzle.cols }).map((_, idx) => {
              const x = idx % puzzle.cols;
              const y = Math.floor(idx / puzzle.cols);
              const isHere = spritePos[0] === x && spritePos[1] === y;
              const isGoal = puzzle.goal[0] === x && puzzle.goal[1] === y;
              const hasStar =
                puzzle.stars.some(([sx, sy]) => sx === x && sy === y) &&
                !collected.includes(`${x},${y}`);
              const wall = isWall(x, y);

              return (
                <div
                  key={idx}
                  className={`aspect-square rounded-2xl border-2 flex items-center justify-center relative text-2xl sm:text-3xl transition-colors ${
                    wall
                      ? 'bg-amber-800/80 border-amber-900'
                      : isGoal
                        ? 'bg-emerald-100 border-emerald-400'
                        : 'bg-white/90 border-orange-200/80'
                  }`}
                >
                  {wall && <span aria-hidden="true">🧱</span>}
                  {!wall && isGoal && !isHere && <span aria-hidden="true">🏁</span>}
                  {!wall && hasStar && !isHere && (
                    <span className="animate-pulse" aria-hidden="true">
                      ⭐
                    </span>
                  )}
                  {isHere && (
                    <div
                      className={`transition-transform duration-200 ${
                        jumping ? '-translate-y-3 scale-110' : ''
                      }`}
                    >
                      {bubble && (
                        <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-purple-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-sm">
                          {bubble}
                        </span>
                      )}
                      <span role="img" aria-label="Chat programmeur">
                        🐱
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={running}
              data-testid="scratch-run-btn"
              onClick={runScript}
              className="min-h-[50px] px-7 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white text-base font-extrabold flex items-center gap-2 shadow-md transition-transform active:scale-95"
            >
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
              <span>Exécuter</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearTimer();
                setRunning(false);
                setSpritePos(puzzle.start);
                setCollected([]);
                setBubble(null);
                setMessage(puzzle.mission);
                playClick();
              }}
              className="min-h-[50px] px-4 rounded-2xl bg-white border border-orange-200 hover:bg-orange-50 text-orange-900 text-sm font-extrabold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Replacer</span>
            </button>
          </div>
        </div>

        {/* Palette & Script */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Blocs disponibles (clique pour ajouter)
            </p>
            <div className="flex flex-wrap gap-2">
              {puzzle.palette.map((bId) => {
                const def = BLOCK_DEFS[bId];
                return (
                  <button
                    key={bId}
                    type="button"
                    disabled={running}
                    data-testid={`scratch-block-${bId}`}
                    onClick={() => addBlock(bId)}
                    className={`min-h-[48px] px-4 rounded-xl border-b-4 text-sm font-extrabold flex items-center gap-1.5 transition-transform active:translate-y-0.5 ${def.colorClass}`}
                  >
                    <span aria-hidden="true">{def.emoji}</span>
                    <span>{def.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 rounded-3xl bg-white border-2 border-orange-200 p-4 flex flex-col gap-3 min-h-[190px]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wide text-orange-800">
                Mon script ({script.length}/12)
              </p>
              {script.length > 0 && (
                <button
                  type="button"
                  disabled={running}
                  onClick={() => {
                    playClick();
                    setScript([]);
                    onScoreChange?.(0, 'Blocs');
                  }}
                  className="text-xs font-extrabold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Effacer tout
                </button>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="self-start px-3.5 py-2 rounded-xl bg-amber-300 border-b-4 border-amber-500 text-slate-950 text-xs font-extrabold">
                🚩 Quand le drapeau est cliqué
              </div>
              {script.length === 0 ? (
                <p className="text-sm font-semibold text-slate-400 py-4 text-center">
                  Ajoute tes premiers blocs ici !
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {script.map((bId, idx) => {
                    const def = BLOCK_DEFS[bId];
                    return (
                      <button
                        key={`${bId}-${idx}`}
                        type="button"
                        disabled={running}
                        title="Cliquer pour retirer"
                        onClick={() => removeBlockAt(idx)}
                        className={`min-h-[42px] px-3 rounded-xl border-b-4 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 ${def.colorClass}`}
                      >
                        <span className="opacity-80 tabular-nums">{idx + 1}.</span>
                        <span>{def.label}</span>
                        <span aria-hidden="true" className="ms-1 opacity-75">
                          ×
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
