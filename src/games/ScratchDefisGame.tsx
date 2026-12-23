import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Play, RotateCcw, Trash2 } from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playBounce,
  playClick,
  playCorrect,
  playGentleHint,
  playPop,
  playSnap,
  playStarChime,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

type BlockId =
  | 'right'
  | 'left'
  | 'up'
  | 'down'
  | 'jump'
  | 'say'
  | 'sound'
  | 'repeat2'
  | 'repeat3';

interface BlockDef {
  id: BlockId;
  label: string;
  emoji: string;
  colorClass: string;
}

const BLOCK_DEFS: Record<BlockId, BlockDef> = {
  right: { id: 'right', label: 'Avancer', emoji: '➡️', colorClass: 'bg-blue-500 border-blue-700 text-white' },
  left: { id: 'left', label: 'Reculer', emoji: '⬅️', colorClass: 'bg-blue-500 border-blue-700 text-white' },
  up: { id: 'up', label: 'Haut', emoji: '⬆️', colorClass: 'bg-sky-500 border-sky-700 text-white' },
  down: { id: 'down', label: 'Bas', emoji: '⬇️', colorClass: 'bg-sky-500 border-sky-700 text-white' },
  jump: { id: 'jump', label: 'Sauter !', emoji: '🦘', colorClass: 'bg-amber-400 border-amber-600 text-slate-950' },
  say: { id: 'say', label: 'Dire bonjour', emoji: '💬', colorClass: 'bg-purple-500 border-purple-700 text-white' },
  sound: { id: 'sound', label: 'Son !', emoji: '🎵', colorClass: 'bg-pink-500 border-pink-700 text-white' },
  repeat2: { id: 'repeat2', label: 'Répéter ×2', emoji: '🔁', colorClass: 'bg-orange-500 border-orange-700 text-white' },
  repeat3: { id: 'repeat3', label: 'Répéter ×3', emoji: '🔂', colorClass: 'bg-orange-600 border-orange-800 text-white' },
};

interface ScratchLevel {
  num: number;
  title: string;
  cols: number;
  rows: number;
  start: [number, number];
  goal: [number, number];
  goalEmoji: string;
  items: { x: number; y: number; emoji: string }[];
  blocks: [number, number][];
  colorTrigger?: [number, number];
  palette: BlockId[];
  hintSeq: BlockId[];
  requireSay?: boolean;
  requireSound?: boolean;
  mission: string;
}

const ALL_SCRATCH_LEVELS: Record<DifficultyLevel, ScratchLevel[]> = {
  // Niveaux 1–4 : Séquences simples
  debutant: [
    {
      num: 1,
      title: 'Niveau 1 : Premiers pas',
      cols: 5,
      rows: 3,
      start: [0, 1],
      goal: [3, 1],
      goalEmoji: '⭐',
      items: [{ x: 2, y: 1, emoji: '🐟' }],
      blocks: [],
      palette: ['right', 'left', 'up', 'down'],
      hintSeq: ['right', 'right', 'right'],
      mission: 'Fais avancer le chat jusqu’à l’étoile en passant par le poisson !',
    },
    {
      num: 2,
      title: 'Niveau 2 : Le petit virage',
      cols: 5,
      rows: 4,
      start: [0, 2],
      goal: [2, 0],
      goalEmoji: '🔑',
      items: [{ x: 2, y: 2, emoji: '⭐' }],
      blocks: [[0, 0], [1, 0]],
      palette: ['right', 'left', 'up', 'down'],
      hintSeq: ['right', 'right', 'up', 'up'],
      mission: 'Attrape la clé dorée en montant vers le haut !',
    },
    {
      num: 3,
      title: 'Niveau 3 : Contourner le mur',
      cols: 5,
      rows: 4,
      start: [0, 1],
      goal: [3, 1],
      goalEmoji: '🍪',
      items: [{ x: 2, y: 2, emoji: '⭐' }],
      blocks: [[2, 1]],
      palette: ['right', 'left', 'up', 'down'],
      hintSeq: ['right', 'down', 'right', 'right', 'up'],
      mission: 'Passe sous la brique pour attraper le biscuit !',
    },
    {
      num: 4,
      title: 'Niveau 4 : Bonjour le monde !',
      cols: 5,
      rows: 3,
      start: [0, 1],
      goal: [3, 1],
      goalEmoji: '🏁',
      items: [{ x: 1, y: 1, emoji: '⭐' }, { x: 2, y: 1, emoji: '🔑' }],
      blocks: [],
      palette: ['right', 'up', 'down', 'say'],
      hintSeq: ['right', 'right', 'right', 'say'],
      requireSay: true,
      mission: 'Rejoins le drapeau puis fais dire « Bonjour ! » au chat !',
    },
  ],
  // Niveaux 5–8 : Boucles Répéter ×2 / ×3
  explorateur: [
    {
      num: 5,
      title: 'Niveau 5 : Ma première boucle',
      cols: 5,
      rows: 3,
      start: [0, 1],
      goal: [3, 1],
      goalEmoji: '⭐',
      items: [{ x: 1, y: 1, emoji: '🐟' }, { x: 2, y: 1, emoji: '🐟' }],
      blocks: [],
      palette: ['repeat3', 'repeat2', 'right', 'up', 'down'],
      hintSeq: ['repeat3', 'right'],
      mission: 'Utilise « Répéter ×3 » suivi de « Avancer → » pour aller vite !',
    },
    {
      num: 6,
      title: 'Niveau 6 : Grand couloir',
      cols: 6,
      rows: 3,
      start: [0, 1],
      goal: [4, 1],
      goalEmoji: '🔑',
      items: [{ x: 2, y: 1, emoji: '⭐' }, { x: 3, y: 1, emoji: '🐟' }],
      blocks: [[2, 0], [4, 0]],
      palette: ['repeat2', 'right', 'up', 'down'],
      hintSeq: ['repeat2', 'right', 'repeat2', 'right'],
      mission: 'Assemble deux boucles « Répéter ×2 » pour atteindre la clé !',
    },
    {
      num: 7,
      title: 'Niveau 7 : L’escalier en boucle',
      cols: 5,
      rows: 4,
      start: [0, 3],
      goal: [3, 1],
      goalEmoji: '🍪',
      items: [{ x: 2, y: 3, emoji: '⭐' }, { x: 3, y: 2, emoji: '⭐' }],
      blocks: [[1, 1], [2, 1]],
      palette: ['repeat3', 'repeat2', 'right', 'up', 'left', 'down'],
      hintSeq: ['repeat3', 'right', 'repeat2', 'up'],
      mission: 'Combine une boucle vers la droite puis vers le haut !',
    },
    {
      num: 8,
      title: 'Niveau 8 : La fête du chat',
      cols: 6,
      rows: 4,
      start: [0, 3],
      goal: [4, 1],
      goalEmoji: '🏁',
      items: [{ x: 2, y: 3, emoji: '⭐' }, { x: 4, y: 2, emoji: '🔑' }],
      blocks: [[1, 1], [2, 1], [3, 1]],
      palette: ['repeat2', 'right', 'up', 'say'],
      hintSeq: ['repeat2', 'right', 'repeat2', 'right', 'repeat2', 'up', 'say'],
      requireSay: true,
      mission: 'Traverse avec les boucles et termine par « Dire bonjour » !',
    },
  ],
  // Niveaux 9–12 : Sauts, sons et déclencheurs de couleur
  champion: [
    {
      num: 9,
      title: 'Niveau 9 : Saut musical',
      cols: 5,
      rows: 3,
      start: [0, 1],
      goal: [3, 1],
      goalEmoji: '⭐',
      items: [{ x: 2, y: 1, emoji: '🐟' }],
      blocks: [],
      colorTrigger: [2, 1],
      palette: ['repeat3', 'right', 'jump', 'sound'],
      hintSeq: ['right', 'right', 'jump', 'sound', 'right'],
      requireSound: true,
      mission: 'Marche sur la case magique rose, saute et joue un « Son ! » !',
    },
    {
      num: 10,
      title: 'Niveau 10 : Concert du codeur',
      cols: 5,
      rows: 4,
      start: [0, 2],
      goal: [3, 0],
      goalEmoji: '🔑',
      items: [{ x: 3, y: 2, emoji: '⭐' }],
      blocks: [[1, 0], [2, 0]],
      colorTrigger: [3, 2],
      palette: ['repeat3', 'repeat2', 'right', 'up', 'jump', 'sound', 'say'],
      hintSeq: ['repeat3', 'right', 'sound', 'repeat2', 'up', 'say'],
      requireSay: true,
      requireSound: true,
      mission: 'Déclenche le son sur la case rose, monte et dis bonjour !',
    },
    {
      num: 11,
      title: 'Niveau 11 : Saut au trésor',
      cols: 6,
      rows: 4,
      start: [0, 3],
      goal: [4, 2],
      goalEmoji: '🍪',
      items: [{ x: 2, y: 3, emoji: '⭐' }, { x: 4, y: 3, emoji: '🔑' }],
      blocks: [[1, 1], [2, 1]],
      colorTrigger: [4, 3],
      palette: ['repeat2', 'right', 'up', 'jump', 'sound', 'say'],
      hintSeq: ['repeat2', 'right', 'repeat2', 'right', 'sound', 'jump', 'up'],
      requireSound: true,
      mission: 'Attrape l’étoile et la clé, active la case magique et saute !',
    },
    {
      num: 12,
      title: 'Niveau 12 : Grand Final Scratch',
      cols: 6,
      rows: 4,
      start: [0, 3],
      goal: [5, 0],
      goalEmoji: '🏆',
      items: [{ x: 2, y: 3, emoji: '⭐' }, { x: 5, y: 3, emoji: '🔑' }, { x: 5, y: 1, emoji: '🐟' }],
      blocks: [[1, 1], [2, 1], [3, 1]],
      colorTrigger: [5, 3],
      palette: ['repeat3', 'repeat2', 'right', 'up', 'jump', 'sound', 'say'],
      hintSeq: ['repeat3', 'right', 'repeat2', 'right', 'sound', 'repeat3', 'up', 'say'],
      requireSay: true,
      requireSound: true,
      mission: 'Combine boucles, son magique et bonjour pour gagner le trophée !',
    },
  ],
};

interface ExpandedAction {
  action: BlockId;
  sourceIdx: number;
}

function expandScriptWithIndices(script: BlockId[]): ExpandedAction[] {
  const out: ExpandedAction[] = [];
  for (let i = 0; i < script.length; i++) {
    const b = script[i];
    if (b === 'repeat2' || b === 'repeat3') {
      const times = b === 'repeat3' ? 3 : 2;
      const next = script[i + 1];
      if (next && next !== 'repeat2' && next !== 'repeat3') {
        for (let t = 0; t < times; t++) {
          out.push({ action: next, sourceIdx: i + 1 });
        }
        i++;
      }
    } else {
      out.push({ action: b, sourceIdx: i });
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
  const levels = ALL_SCRATCH_LEVELS[difficulty];
  const [levelIdx, setLevelIdx] = useState(0);
  const level = levels[Math.min(levelIdx, levels.length - 1)];

  const [script, setScript] = useState<BlockId[]>([]);
  const [activeBlockIdx, setActiveBlockIdx] = useState<number | null>(null);
  const [spritePos, setSpritePos] = useState<[number, number]>(level.start);
  const [collected, setCollected] = useState<string[]>([]);
  const [bubble, setBubble] = useState<string | null>(null);
  const [jumping, setJumping] = useState(false);
  const [triggerLit, setTriggerLit] = useState(false);
  const [running, setRunning] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const [message, setMessage] = useState<string>(level.mission);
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
    const first = ALL_SCRATCH_LEVELS[difficulty][0];
    setLevelIdx(0);
    setScript([]);
    setActiveBlockIdx(null);
    setSpritePos(first.start);
    setCollected([]);
    setBubble(null);
    setJumping(false);
    setTriggerLit(false);
    setRunning(false);
    setTotalScore(0);
    setMessage(first.mission);
    onScoreChange?.(0, 'Score');
    return clearTimer;
  }, [runKey, difficulty, onScoreChange]);

  const loadLevel = (idx: number) => {
    clearTimer();
    const next = levels[idx];
    setLevelIdx(idx);
    setScript([]);
    setActiveBlockIdx(null);
    setSpritePos(next.start);
    setCollected([]);
    setBubble(null);
    setJumping(false);
    setTriggerLit(false);
    setRunning(false);
    setMessage(next.mission);
  };

  const handleHint = useCallback(() => {
    if (running) return;
    playGentleHint();
    const suggested = level.hintSeq[script.length];
    if (suggested) {
      setMessage(`Indice : ajoute le bloc « ${BLOCK_DEFS[suggested].label} » !`);
    } else {
      setMessage('Indice : appuie sur « Jouer ! » pour tester ton script !');
    }
  }, [running, script.length, level.hintSeq]);

  useEffect(() => {
    registerHint?.(handleHint);
    return () => registerHint?.(null);
  }, [registerHint, handleHint]);

  const addBlock = (id: BlockId) => {
    if (running || script.length >= 12) return;
    playSnap();
    setScript((prev) => [...prev, id]);
  };

  const removeBlockAt = (idx: number) => {
    if (running) return;
    playClick();
    setScript((prev) => prev.filter((_, i) => i !== idx));
  };

  const isWall = useCallback(
    (x: number, y: number) => level.blocks.some(([bx, by]) => bx === x && by === y),
    [level.blocks]
  );

  const runScript = () => {
    if (running) return;
    if (script.length === 0) {
      playBounce();
      setMessage('Ajoute d’abord au moins un bloc coloré dans ton script !');
      return;
    }

    const actions = expandScriptWithIndices(script);
    setRunning(true);
    setActiveBlockIdx(null);
    setSpritePos(level.start);
    setCollected([]);
    setBubble(null);
    setTriggerLit(false);
    setMessage('Le chat suit tes blocs pas à pas…');

    let cx = level.start[0];
    let cy = level.start[1];
    let saidHello = false;
    let playedSound = false;
    const gotItems = new Set<string>();

    const step = (idx: number) => {
      if (idx >= actions.length) {
        setRunning(false);
        setActiveBlockIdx(null);
        const reached = cx === level.goal[0] && cy === level.goal[1];
        const okSay = !level.requireSay || saidHello;
        const okSound = !level.requireSound || playedSound;

        if (reached && okSay && okSound) {
          const gained = 100 + gotItems.size * 25;
          const nextTotal = totalScore + gained;
          setTotalScore(nextTotal);
          onScoreChange?.(nextTotal, 'Score');
          setBurst((b) => b + 1);
          playCorrect();

          if (levelIdx < levels.length - 1) {
            setMessage(`Bravo ! Niveau ${level.num} réussi ! On passe au suivant…`);
            timerRef.current = window.setTimeout(() => {
              loadLevel(levelIdx + 1);
            }, 950);
          } else {
            timerRef.current = window.setTimeout(() => {
              onComplete({
                stars: gotItems.size >= level.items.length ? 3 : 2,
                score: nextTotal,
                label: 'Score',
                summaryText: `Génial ! Tu as terminé les ${levels.length} niveaux Scratch (jusqu'au niveau ${level.num}) !`,
              });
            }, 600);
          }
        } else if (reached && !okSay) {
          playGentleHint();
          setMessage('Tu es arrivé ! Ajoute le bloc violet « Dire bonjour » !');
        } else if (reached && !okSound) {
          playGentleHint();
          setMessage('Presque ! Ajoute le bloc rose « Son ! » pour finir !');
        } else {
          playBounce();
          setMessage('Presque ! Regarde où le chat s’est arrêté et ajuste tes blocs.');
        }
        return;
      }

      const { action, sourceIdx } = actions[idx];
      setActiveBlockIdx(sourceIdx);

      if (action === 'say') {
        saidHello = true;
        setBubble('Bonjour !');
        playPop(2);
      } else if (action === 'sound') {
        playedSound = true;
        setBubble('♪ Miaou ! ♪');
        playStarChime(1);
      } else if (action === 'jump') {
        setJumping(true);
        playPop(1);
        window.setTimeout(() => setJumping(false), 300);
      } else {
        let nx = cx;
        let ny = cy;
        if (action === 'right') nx += 1;
        if (action === 'left') nx -= 1;
        if (action === 'up') ny -= 1;
        if (action === 'down') ny += 1;
        if (nx >= 0 && nx < level.cols && ny >= 0 && ny < level.rows && !isWall(nx, ny)) {
          cx = nx;
          cy = ny;
          setSpritePos([cx, cy]);
          playPop(0);
          if (level.colorTrigger && cx === level.colorTrigger[0] && cy === level.colorTrigger[1]) {
            setTriggerLit(true);
            playStarChime(0);
            setBubble('✨ Magie !');
          }
          const key = `${cx},${cy}`;
          if (level.items.some((it) => it.x === cx && it.y === cy)) {
            gotItems.add(key);
            setCollected(Array.from(gotItems));
            playPop(4);
          }
        } else {
          playBounce();
          setMessage('Oups, une brique ! Essaie une autre direction.');
        }
      }

      timerRef.current = window.setTimeout(() => step(idx + 1), 390);
    };

    timerRef.current = window.setTimeout(() => step(0), 200);
  };

  return (
    <div className="flex-1 flex flex-col gap-3.5 sm:gap-4">
      <ConfettiBurst trigger={burst} intensity="small" />

      {/* Barre de progression des niveaux */}
      <div className="bg-white rounded-3xl border-2 border-orange-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-900 text-xs font-extrabold whitespace-nowrap">
            {level.title}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {levels.map((lv, idx) => (
            <button
              key={lv.num}
              type="button"
              disabled={running}
              onClick={() => {
                playClick();
                loadLevel(idx);
              }}
              aria-label={`Aller au niveau ${lv.num}`}
              className={`w-9 h-9 rounded-xl font-display text-sm font-extrabold border-2 transition-all ${
                idx === levelIdx
                  ? 'bg-orange-500 border-orange-700 text-white scale-105'
                  : idx < levelIdx
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                    : 'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100'
              }`}
            >
              {lv.num}
            </button>
          ))}
        </div>
      </div>

      {/* Bulle mission */}
      <div className="rounded-3xl bg-white border-2 border-orange-200 px-5 py-3 flex items-center gap-3 shadow-xs">
        <span className="text-3xl shrink-0" aria-hidden="true">
          🐱
        </span>
        <p className="text-sm sm:text-base font-extrabold text-orange-950">{message}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
        {/* Scène ScratchJr animée */}
        <div className="lg:col-span-6 rounded-[28px] bg-gradient-to-br from-orange-100 via-amber-50 to-sky-100 border-2 border-orange-300 p-4 flex flex-col justify-between gap-3">
          <div
            className="grid gap-1.5 mx-auto w-full max-w-[440px]"
            style={{ gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: level.rows * level.cols }).map((_, idx) => {
              const x = idx % level.cols;
              const y = Math.floor(idx / level.cols);
              const isHere = spritePos[0] === x && spritePos[1] === y;
              const isGoal = level.goal[0] === x && level.goal[1] === y;
              const item = level.items.find(
                (it) => it.x === x && it.y === y && !collected.includes(`${x},${y}`)
              );
              const isTrigger =
                level.colorTrigger && level.colorTrigger[0] === x && level.colorTrigger[1] === y;
              const wall = isWall(x, y);

              return (
                <div
                  key={idx}
                  className={`aspect-square rounded-2xl border-2 flex items-center justify-center relative text-2xl sm:text-3xl transition-colors ${
                    wall
                      ? 'bg-amber-800/85 border-amber-950'
                      : isGoal
                        ? 'bg-emerald-100 border-emerald-400'
                        : isTrigger
                          ? triggerLit
                            ? 'bg-pink-400 border-pink-600'
                            : 'bg-pink-100 border-pink-400'
                          : 'bg-white/90 border-orange-200/80'
                  }`}
                >
                  {wall && <span aria-hidden="true">🧱</span>}
                  {!wall && isGoal && !isHere && <span aria-hidden="true">{level.goalEmoji}</span>}
                  {!wall && item && !isHere && (
                    <span className="animate-pulse" aria-hidden="true">
                      {item.emoji}
                    </span>
                  )}
                  {isHere && (
                    <div
                      className={`transition-transform duration-200 ${
                        jumping ? '-translate-y-4 scale-115' : ''
                      }`}
                    >
                      {bubble && (
                        <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-purple-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-sm z-10">
                          {bubble}
                        </span>
                      )}
                      <span role="img" aria-label="Chat programmeur orange">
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
              className="min-h-[52px] px-7 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 disabled:opacity-60 text-white text-base font-extrabold flex items-center gap-2 shadow-md transition-transform active:translate-y-0.5"
            >
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
              <span>Jouer !</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearTimer();
                setRunning(false);
                setActiveBlockIdx(null);
                setSpritePos(level.start);
                setCollected([]);
                setBubble(null);
                setTriggerLit(false);
                setMessage(level.mission);
                playClick();
              }}
              className="min-h-[52px] px-4 rounded-2xl bg-white border border-orange-200 hover:bg-orange-50 text-orange-900 text-sm font-extrabold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Replacer</span>
            </button>
          </div>
        </div>

        {/* Palette & Script horizontal style ScratchJr */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Blocs colorés (clique pour les emboîter)
            </p>
            <div className="flex flex-wrap gap-2">
              {level.palette.map((bId) => {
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
                  }}
                  className="text-xs font-extrabold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Effacer
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="px-3 py-2.5 rounded-xl bg-amber-300 border-b-4 border-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1">
                🚩 Départ
              </div>
              {script.length === 0 ? (
                <span className="text-sm font-semibold text-slate-400 px-2">
                  Ajoute tes blocs ici →
                </span>
              ) : (
                script.map((bId, idx) => {
                  const def = BLOCK_DEFS[bId];
                  const isActive = activeBlockIdx === idx;
                  return (
                    <div key={`${bId}-${idx}`} className="inline-flex items-center">
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
                      <button
                        type="button"
                        disabled={running}
                        title="Cliquer pour retirer"
                        onClick={() => removeBlockAt(idx)}
                        className={`min-h-[44px] px-3 rounded-xl border-b-4 text-xs sm:text-sm font-extrabold flex items-center gap-1 transition-all ${
                          def.colorClass
                        } ${
                          isActive
                            ? 'scale-110 ring-4 ring-yellow-300 !bg-yellow-300 !text-slate-950 !border-yellow-500 shadow-lg'
                            : ''
                        }`}
                      >
                        <span aria-hidden="true">{def.emoji}</span>
                        <span>{def.label}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
