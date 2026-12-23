import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BatteryCharging,
  CornerUpLeft,
  CornerUpRight,
  Footprints,
  Lightbulb,
  Play,
  Repeat,
  RotateCcw,
  Trash2,
  Undo2,
  Zap,
} from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playBounce,
  playClick,
  playCorrect,
  playGentleHint,
  playPop,
  playSnap,
  playStarChime,
  speakFrench,
} from './engine/audio';
import { ConfettiBurst } from './engine/confetti';

type RobotCmd = 'forward' | 'left' | 'right' | 'action' | 'repeat2';
type Direction = 0 | 1 | 2 | 3; // 0=East, 1=South, 2=West, 3=North

interface GridCoord {
  x: number;
  y: number;
}

interface Mission {
  id: string;
  title: string;
  hintText: string;
  cols: number;
  rows: number;
  start: GridCoord;
  startDir: Direction;
  goal: GridCoord;
  puddles: GridCoord[];
  cats: GridCoord[];
  bridges: GridCoord[];
  batteries: GridCoord[];
  stars: GridCoord[];
  maxBlocks: number;
  solutionPreview: RobotCmd[];
}

const MISSIONS_BY_LEVEL: Record<DifficultyLevel, Mission[]> = {
  debutant: [
    {
      id: 'rob-d1',
      title: 'Mission 1 : Ligne droite vers la borne !',
      hintText: 'Ajoute 3 blocs ↑ Avancer puis appuie sur Lancer !',
      cols: 5,
      rows: 4,
      start: { x: 0, y: 2 },
      startDir: 0,
      goal: { x: 3, y: 2 },
      puddles: [{ x: 1, y: 0 }],
      cats: [{ x: 3, y: 0 }],
      bridges: [{ x: 2, y: 2 }],
      batteries: [{ x: 1, y: 2 }],
      stars: [{ x: 2, y: 2 }],
      maxBlocks: 8,
      solutionPreview: ['forward', 'forward', 'forward'],
    },
    {
      id: 'rob-d2',
      title: 'Mission 2 : Le chemin en L',
      hintText: 'Avance 2 fois, tourne à droite, puis avance 2 fois.',
      cols: 5,
      rows: 5,
      start: { x: 1, y: 1 },
      startDir: 0,
      goal: { x: 3, y: 3 },
      puddles: [{ x: 1, y: 3 }],
      cats: [{ x: 2, y: 3 }],
      bridges: [],
      batteries: [{ x: 3, y: 1 }],
      stars: [{ x: 2, y: 1 }, { x: 3, y: 2 }],
      maxBlocks: 10,
      solutionPreview: ['forward', 'forward', 'right', 'forward', 'forward'],
    },
  ],
  explorateur: [
    {
      id: 'rob-e1',
      title: 'Mission 1 : Chut ! Évite le chat endormi',
      hintText: 'Passe sur le pont en haut pour attraper les 3 étoiles !',
      cols: 6,
      rows: 5,
      start: { x: 0, y: 2 },
      startDir: 0,
      goal: { x: 4, y: 2 },
      puddles: [{ x: 2, y: 3 }, { x: 3, y: 3 }],
      cats: [{ x: 2, y: 2 }],
      bridges: [{ x: 2, y: 1 }],
      batteries: [{ x: 1, y: 1 }],
      stars: [{ x: 1, y: 2 }, { x: 2, y: 1 }, { x: 3, y: 1 }],
      maxBlocks: 14,
      solutionPreview: [
        'forward',
        'left',
        'forward',
        'right',
        'forward',
        'forward',
        'right',
        'forward',
        'left',
        'forward',
      ],
    },
    {
      id: 'rob-e2',
      title: 'Mission 2 : Évite les flaques d’eau',
      hintText: 'Monte à gauche des flaques et récupère toute l’énergie.',
      cols: 6,
      rows: 5,
      start: { x: 0, y: 4 },
      startDir: 3,
      goal: { x: 4, y: 1 },
      puddles: [{ x: 1, y: 4 }, { x: 2, y: 2 }],
      cats: [{ x: 3, y: 3 }],
      bridges: [{ x: 2, y: 1 }],
      batteries: [{ x: 0, y: 2 }],
      stars: [{ x: 0, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }],
      maxBlocks: 14,
      solutionPreview: [
        'forward',
        'forward',
        'forward',
        'right',
        'forward',
        'forward',
        'forward',
        'forward',
      ],
    },
  ],
  champion: [
    {
      id: 'rob-c1',
      title: 'Mission 1 : Chemin court avec Répéter ×2',
      hintText: 'Utilise le bloc « 🔁 ×2 » suivi de « ↑ Avancer » pour gagner de la place !',
      cols: 7,
      rows: 5,
      start: { x: 0, y: 2 },
      startDir: 0,
      goal: { x: 6, y: 2 },
      puddles: [{ x: 2, y: 3 }, { x: 4, y: 3 }],
      cats: [{ x: 1, y: 1 }, { x: 5, y: 1 }],
      bridges: [{ x: 3, y: 2 }],
      batteries: [{ x: 2, y: 2 }, { x: 4, y: 2 }],
      stars: [{ x: 1, y: 2 }, { x: 3, y: 2 }, { x: 5, y: 2 }],
      maxBlocks: 10,
      solutionPreview: ['repeat2', 'forward', 'repeat2', 'forward', 'repeat2', 'forward'],
    },
    {
      id: 'rob-c2',
      title: 'Mission 2 : Défi de l’ingénieur optimiseur',
      hintText: 'Traverse le pont, ramasse les étoiles et fais briller ⚡ Action à la fin !',
      cols: 7,
      rows: 5,
      start: { x: 0, y: 4 },
      startDir: 0,
      goal: { x: 6, y: 0 },
      puddles: [{ x: 2, y: 4 }, { x: 4, y: 1 }],
      cats: [{ x: 2, y: 2 }, { x: 5, y: 3 }],
      bridges: [{ x: 3, y: 2 }],
      batteries: [{ x: 2, y: 0 }, { x: 5, y: 0 }],
      stars: [{ x: 0, y: 2 }, { x: 2, y: 0 }, { x: 4, y: 0 }],
      maxBlocks: 14,
      solutionPreview: [
        'left',
        'repeat2',
        'forward',
        'repeat2',
        'forward',
        'right',
        'repeat2',
        'forward',
        'repeat2',
        'forward',
        'repeat2',
        'forward',
        'action',
      ],
    },
  ],
};

const DIR_DELTAS: Record<Direction, GridCoord> = {
  0: { x: 1, y: 0 },
  1: { x: 0, y: 1 },
  2: { x: -1, y: 0 },
  3: { x: 0, y: -1 },
};

const CMD_META: Record<
  RobotCmd,
  { label: string; shortLabel: string; colorClass: string; icon: typeof ArrowUp }
> = {
  forward: {
    label: 'Avancer',
    shortLabel: 'Avancer',
    colorClass: 'bg-blue-600 hover:bg-blue-500 border-blue-800 text-white',
    icon: ArrowUp,
  },
  left: {
    label: 'Gauche',
    shortLabel: 'Gauche',
    colorClass: 'bg-sky-600 hover:bg-sky-500 border-sky-800 text-white',
    icon: CornerUpLeft,
  },
  right: {
    label: 'Droite',
    shortLabel: 'Droite',
    colorClass: 'bg-indigo-600 hover:bg-indigo-500 border-indigo-800 text-white',
    icon: CornerUpRight,
  },
  action: {
    label: 'Action',
    shortLabel: 'Action',
    colorClass: 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950',
    icon: Zap,
  },
  repeat2: {
    label: '×2 (suivant)',
    shortLabel: '×2',
    colorClass: 'bg-purple-600 hover:bg-purple-500 border-purple-800 text-white',
    icon: Repeat,
  },
};

function expandCommands(queue: RobotCmd[]): { cmd: RobotCmd; srcIdx: number }[] {
  const out: { cmd: RobotCmd; srcIdx: number }[] = [];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    if (c === 'repeat2') {
      const next = queue[i + 1];
      if (next && next !== 'repeat2') {
        out.push({ cmd: next, srcIdx: i + 1 }, { cmd: next, srcIdx: i + 1 });
        i++;
      }
    } else {
      out.push({ cmd: c, srcIdx: i });
    }
  }
  return out;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const POOL_SIZE = 54;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function RoboticsDefisGame({
  difficulty,
  onComplete,
  onScoreChange,
  registerHint,
  runKey,
}: GamePlayProps) {
  const missions = MISSIONS_BY_LEVEL[difficulty];
  const [missionIdx, setMissionIdx] = useState(0);
  const [queue, setQueue] = useState<RobotCmd[]>([]);
  const [running, setRunning] = useState(false);
  const [stepByStepMode, setStepByStepMode] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);
  const [batteryPct, setBatteryPct] = useState(100);
  const [starsGot, setStarsGot] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [showHintPath, setShowHintPath] = useState(false);
  const [feedback, setFeedback] = useState('Programme le robot blanc et bleu puis appuie sur Lancer !');
  const [feedbackTone, setFeedbackTone] = useState<'info' | 'good' | 'gentle'>('info');
  const [burst, setBurst] = useState(0);

  const mission = missions[missionIdx];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const timerIdsRef = useRef<number[]>([]);

  // Mutable live pose for step-by-step testing too
  const poseRef = useRef<{ x: number; y: number; dir: Direction }>({
    x: mission.start.x,
    y: mission.start.y,
    dir: mission.startDir,
  });

  const animRef = useRef({
    rx: mission.start.x,
    ry: mission.start.y,
    targetX: mission.start.x,
    targetY: mission.start.y,
    angle: mission.startDir * (Math.PI / 2),
    targetAngle: mission.startDir * (Math.PI / 2),
    bumpX: 0,
    bumpY: 0,
    ledPulse: 0,
    squash: 1,
    dancing: 0,
    pickedStars: new Set<string>(),
    pickedBatteries: new Set<string>(),
    showHint: false,
    mission,
    particles: Array.from({ length: POOL_SIZE }, (): SparkParticle => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 4,
      color: '#38BDF8',
    })),
  });

  const clearTimers = useCallback(() => {
    timerIdsRef.current.forEach((id) => window.clearTimeout(id));
    timerIdsRef.current = [];
  }, []);

  const spawnBurst = useCallback((gx: number, gy: number, color: string, count = 16) => {
    const pool = animRef.current.particles;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < count; i++) {
      if (!pool[i].active) {
        const ang = (Math.PI * 2 * spawned) / count + Math.random() * 0.3;
        const speed = 0.8 + Math.random() * 1.4;
        pool[i].active = true;
        pool[i].x = gx + 0.5;
        pool[i].y = gy + 0.5;
        pool[i].vx = Math.cos(ang) * speed;
        pool[i].vy = Math.sin(ang) * speed;
        pool[i].life = 0;
        pool[i].maxLife = 0.45 + Math.random() * 0.3;
        pool[i].size = 4 + Math.random() * 4;
        pool[i].color = color;
        spawned++;
      }
    }
  }, []);

  const resetRobot = useCallback(
    (m: Mission) => {
      clearTimers();
      setRunning(false);
      setActiveStepIdx(null);
      setBatteryPct(100);
      setStarsGot(0);
      poseRef.current = { x: m.start.x, y: m.start.y, dir: m.startDir };
      animRef.current.mission = m;
      animRef.current.rx = m.start.x;
      animRef.current.ry = m.start.y;
      animRef.current.targetX = m.start.x;
      animRef.current.targetY = m.start.y;
      animRef.current.angle = m.startDir * (Math.PI / 2);
      animRef.current.targetAngle = m.startDir * (Math.PI / 2);
      animRef.current.bumpX = 0;
      animRef.current.bumpY = 0;
      animRef.current.ledPulse = 0;
      animRef.current.squash = 1;
      animRef.current.dancing = 0;
      animRef.current.pickedStars = new Set();
      animRef.current.pickedBatteries = new Set();
    },
    [clearTimers]
  );

  useEffect(() => {
    const first = MISSIONS_BY_LEVEL[difficulty][0];
    setMissionIdx(0);
    setQueue([]);
    setTotalScore(0);
    setAttempts(0);
    setShowHintPath(false);
    animRef.current.showHint = false;
    setFeedback('Programme le robot blanc et bleu vers la borne de recharge !');
    setFeedbackTone('info');
    resetRobot(first);
    onScoreChange?.(0, 'Étoiles');
    return clearTimers;
  }, [difficulty, runKey, resetRobot, clearTimers, onScoreChange]);

  useEffect(() => {
    animRef.current.mission = mission;
    animRef.current.showHint = showHintPath;
  }, [mission, showHintPath]);

  useEffect(() => {
    if (!registerHint) return;
    registerHint(() => {
      playGentleHint();
      setShowHintPath(true);
      animRef.current.showHint = true;
      setFeedback(mission.hintText);
      setFeedbackTone('info');
      speakFrench(mission.hintText);
    });
    return () => registerHint(null);
  }, [registerHint, mission.hintText]);

  // Canvas 2D renderer: bright tiles, bridges, puddles, sleeping cats, white-and-blue robot
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(240, Math.floor(rect.width * dpr));
      canvas.height = Math.max(200, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const s = animRef.current;
      const m = s.mission;
      const lerp = 1 - Math.exp(-10 * dt);
      s.rx += (s.targetX - s.rx) * lerp;
      s.ry += (s.targetY - s.ry) * lerp;
      s.angle += (s.targetAngle - s.angle) * lerp;
      s.bumpX *= Math.exp(-12 * dt);
      s.bumpY *= Math.exp(-12 * dt);
      s.ledPulse = Math.max(0, s.ledPulse - dt * 1.4);
      s.squash += (1 - s.squash) * lerp;
      if (s.dancing > 0) s.dancing = Math.max(0, s.dancing - dt);

      const cw = container.getBoundingClientRect().width;
      const ch = container.getBoundingClientRect().height;
      ctx.clearRect(0, 0, cw, ch);

      const bg = ctx.createLinearGradient(0, 0, cw, ch);
      bg.addColorStop(0, '#EFF6FF');
      bg.addColorStop(1, '#F3E8FF');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      const pad = 16;
      const cell = Math.floor(Math.min((cw - pad * 2) / m.cols, (ch - pad * 2) / m.rows));
      const bw = cell * m.cols;
      const bh = cell * m.rows;
      const ox = Math.floor((cw - bw) / 2);
      const oy = Math.floor((ch - bh) / 2);

      ctx.fillStyle = '#DBEAFE';
      drawRoundedRect(ctx, ox - 7, oy - 7, bw + 14, bh + 14, 22);
      ctx.fill();

      // Tiles
      for (let y = 0; y < m.rows; y++) {
        for (let x = 0; x < m.cols; x++) {
          const tx = ox + x * cell;
          const ty = oy + y * cell;
          ctx.fillStyle = (x + y) % 2 === 0 ? '#FFFFFF' : '#F0F9FF';
          drawRoundedRect(ctx, tx + 2, ty + 2, cell - 4, cell - 4, 12);
          ctx.fill();
          ctx.strokeStyle = '#E0E7FF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Hint dashed path
      if (s.showHint) {
        let hx = m.start.x;
        let hy = m.start.y;
        let hdir = m.startDir;
        ctx.save();
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
        ctx.lineWidth = 5;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -elapsed * 26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox + (hx + 0.5) * cell, oy + (hy + 0.5) * cell);
        for (const item of expandCommands(m.solutionPreview)) {
          if (item.cmd === 'left') hdir = ((hdir + 3) % 4) as Direction;
          else if (item.cmd === 'right') hdir = ((hdir + 1) % 4) as Direction;
          else if (item.cmd === 'forward') {
            const nx = hx + DIR_DELTAS[hdir].x;
            const ny = hy + DIR_DELTAS[hdir].y;
            if (nx >= 0 && nx < m.cols && ny >= 0 && ny < m.rows) {
              hx = nx;
              hy = ny;
              ctx.lineTo(ox + (hx + 0.5) * cell, oy + (hy + 0.5) * cell);
            }
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Bridges
      for (const br of m.bridges) {
        const bx = ox + br.x * cell + 4;
        const by = oy + br.y * cell + 4;
        ctx.fillStyle = '#FCD34D';
        drawRoundedRect(ctx, bx, by, cell - 8, cell - 8, 10);
        ctx.fill();
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let plank = 1; plank <= 2; plank++) {
          ctx.beginPath();
          ctx.moveTo(bx + 4, by + (cell - 8) * (plank / 3));
          ctx.lineTo(bx + cell - 12, by + (cell - 8) * (plank / 3));
          ctx.stroke();
        }
      }

      // Puddles (avoid!)
      for (const p of m.puddles) {
        const px = ox + (p.x + 0.5) * cell;
        const py = oy + (p.y + 0.5) * cell;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.ellipse(px, py, cell * 0.36, cell * 0.28, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#BAE6FD';
        ctx.beginPath();
        ctx.ellipse(px - cell * 0.1, py - cell * 0.08, cell * 0.12, cell * 0.07, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sleeping cats (shhh, avoid!)
      for (const cat of m.cats) {
        const cx = ox + (cat.x + 0.5) * cell;
        const cy = oy + (cat.y + 0.5) * cell;
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = `${Math.max(20, Math.round(cell * 0.44))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🐱', cx, cy + 1);
        ctx.font = `bold ${Math.max(11, Math.round(cell * 0.18))}px sans-serif`;
        ctx.fillStyle = '#7C3AED';
        ctx.fillText('zZ', cx + cell * 0.24, cy - cell * 0.26 + Math.sin(elapsed * 3) * 2);
      }

      // Charging pad (Goal)
      const gx = ox + (m.goal.x + 0.5) * cell;
      const gy = oy + (m.goal.y + 0.5) * cell;
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.08;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.beginPath();
      ctx.arc(gx, gy, cell * 0.42 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(gx, gy, cell * 0.31, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = `${Math.max(18, Math.round(cell * 0.34))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔋', gx, gy + 1);

      // Stars
      for (const st of m.stars) {
        if (s.pickedStars.has(`${st.x},${st.y}`)) continue;
        const sx = ox + (st.x + 0.5) * cell;
        const sy = oy + (st.y + 0.5) * cell + Math.sin(elapsed * 4 + st.x) * 3;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(sx, sy, cell * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `${Math.max(18, Math.round(cell * 0.36))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⭐', sx, sy + 1);
      }

      // Batteries
      for (const b of m.batteries) {
        if (s.pickedBatteries.has(`${b.x},${b.y}`)) continue;
        const bx = ox + (b.x + 0.5) * cell;
        const by = oy + (b.y + 0.5) * cell + Math.cos(elapsed * 3.5 + b.y) * 2.5;
        ctx.font = `${Math.max(17, Math.round(cell * 0.34))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', bx, by);
      }

      // Cute white-and-blue robot + celebratory dance wobble!
      const danceBounce = s.dancing > 0 ? Math.abs(Math.sin(elapsed * 14)) * -8 : 0;
      const danceSpin = s.dancing > 0 ? Math.sin(elapsed * 18) * 0.35 : 0;
      const rxPx = ox + (s.rx + 0.5) * cell + s.bumpX * cell;
      const ryPx = oy + (s.ry + 0.5) * cell + s.bumpY * cell + danceBounce;
      const rRad = cell * 0.32;

      ctx.save();
      ctx.translate(rxPx, ryPx);
      ctx.rotate(s.angle + danceSpin);
      ctx.scale(s.squash, 2 - s.squash);

      // Soft blue sensor beam
      const coneAlpha = s.ledPulse > 0 ? 0.5 * s.ledPulse + 0.16 : 0.16;
      ctx.fillStyle = `rgba(56, 189, 248, ${coneAlpha})`;
      ctx.beginPath();
      ctx.moveTo(rRad * 0.5, 0);
      ctx.lineTo(cell * 0.78, -rRad * 0.85);
      ctx.lineTo(cell * 0.78, rRad * 0.85);
      ctx.closePath();
      ctx.fill();

      // Blue wheels
      ctx.fillStyle = '#1D4ED8';
      drawRoundedRect(ctx, -rRad * 0.65, -rRad * 1.14, rRad * 1.3, rRad * 0.33, 5);
      ctx.fill();
      drawRoundedRect(ctx, -rRad * 0.65, rRad * 0.81, rRad * 1.3, rRad * 0.33, 5);
      ctx.fill();

      // Glossy pearl-white body with blue trim
      const bodyGrad = ctx.createLinearGradient(-rRad, -rRad, rRad, rRad);
      bodyGrad.addColorStop(0, '#FFFFFF');
      bodyGrad.addColorStop(1, '#DBEAFE');
      ctx.fillStyle = bodyGrad;
      drawRoundedRect(ctx, -rRad * 0.94, -rRad * 0.88, rRad * 1.88, rRad * 1.76, rRad * 0.5);
      ctx.fill();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Visor screen
      ctx.fillStyle = '#0F172A';
      drawRoundedRect(ctx, rRad * 0.08, -rRad * 0.55, rRad * 0.62, rRad * 1.1, 8);
      ctx.fill();

      // Glowing happy eyes
      ctx.fillStyle = s.dancing > 0 ? '#FDE047' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(rRad * 0.42, -rRad * 0.24, rRad * 0.14, 0, Math.PI * 2);
      ctx.arc(rRad * 0.42, rRad * 0.24, rRad * 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Blue antenna
      ctx.fillStyle = s.dancing > 0 ? '#34D399' : '#2563EB';
      ctx.beginPath();
      ctx.arc(-rRad * 0.36, 0, rRad * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Pooled sparks
      for (let i = 0; i < s.particles.length; i++) {
        const p = s.particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(ox + p.x * cell, oy + p.y * cell, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const executeSingleCommand = useCallback(
    (cmd: RobotCmd) => {
      const p = poseRef.current;
      const m = mission;

      if (cmd === 'left') {
        p.dir = ((p.dir + 3) % 4) as Direction;
        animRef.current.targetAngle -= Math.PI / 2;
        animRef.current.squash = 0.88;
        playClick();
      } else if (cmd === 'right') {
        p.dir = ((p.dir + 1) % 4) as Direction;
        animRef.current.targetAngle += Math.PI / 2;
        animRef.current.squash = 0.88;
        playClick();
      } else if (cmd === 'action') {
        animRef.current.ledPulse = 1;
        animRef.current.squash = 1.18;
        spawnBurst(p.x, p.y, '#FDE047', 16);
        playStarChime(1);
        setFeedback('⚡ Bip-bop ! Action lumineuse réussie !');
      } else if (cmd === 'forward') {
        const dx = DIR_DELTAS[p.dir].x;
        const dy = DIR_DELTAS[p.dir].y;
        const nx = p.x + dx;
        const ny = p.y + dy;
        const outOfBounds = nx < 0 || nx >= m.cols || ny < 0 || ny >= m.rows;
        const isPuddle = m.puddles.some((w) => w.x === nx && w.y === ny);
        const isCat = m.cats.some((c) => c.x === nx && c.y === ny);

        if (outOfBounds || isPuddle || isCat) {
          animRef.current.bumpX = dx * 0.22;
          animRef.current.bumpY = dy * 0.22;
          animRef.current.squash = 0.82;
          playBounce();
          setFeedback(
            isCat
              ? 'Chut ! Un chat dort ici 🐱💤, contourne-le !'
              : isPuddle
                ? 'Oups, une flaque d’eau ! Reste au sec !'
                : 'Bord du plateau ! Tourne pour continuer.'
          );
          setFeedbackTone('gentle');
        } else {
          p.x = nx;
          p.y = ny;
          animRef.current.targetX = nx;
          animRef.current.targetY = ny;
          animRef.current.squash = 1.1;
          setBatteryPct((b) => Math.max(20, b - 8));
          const key = `${nx},${ny}`;
          if (m.stars.some((st) => st.x === nx && st.y === ny) && !animRef.current.pickedStars.has(key)) {
            animRef.current.pickedStars.add(key);
            setStarsGot(animRef.current.pickedStars.size);
            spawnBurst(nx, ny, '#FACC15', 16);
            playPop(animRef.current.pickedStars.size);
          } else if (
            m.batteries.some((bt) => bt.x === nx && bt.y === ny) &&
            !animRef.current.pickedBatteries.has(key)
          ) {
            animRef.current.pickedBatteries.add(key);
            setBatteryPct(100);
            spawnBurst(nx, ny, '#34D399', 14);
            playPop(3);
          } else {
            playClick();
          }
        }
      }

      if (p.x === m.goal.x && p.y === m.goal.y) {
        animRef.current.dancing = 2.0;
        spawnBurst(p.x, p.y, '#10B981', 26);
        setBurst((b) => b + 1);
        playCorrect();
        setBatteryPct(100);
        const earned = 100 + animRef.current.pickedStars.size * 30;
        const nextTotal = totalScore + earned;
        setTotalScore(nextTotal);
        onScoreChange?.(nextTotal, 'Points');

        if (missionIdx < missions.length - 1) {
          setFeedback('Youpi ! Danse de la victoire ! Mission suivante…');
          setFeedbackTone('good');
          const t = window.setTimeout(() => {
            const nextIdx = missionIdx + 1;
            setMissionIdx(nextIdx);
            setQueue([]);
            setShowHintPath(false);
            resetRobot(missions[nextIdx]);
            setFeedback('Nouvelle mission ! Observe les obstacles et programme ton robot.');
            setFeedbackTone('info');
          }, 1350);
          timerIdsRef.current.push(t);
        } else {
          const finalStars: 1 | 2 | 3 = attempts <= 4 ? 3 : attempts <= 7 ? 2 : 1;
          const t = window.setTimeout(() => {
            onComplete({
              stars: finalStars,
              score: nextTotal,
              label: 'Points',
              summaryText: `Bravo ! Ton robot blanc et bleu a réussi les ${missions.length} missions !`,
            });
          }, 950);
          timerIdsRef.current.push(t);
        }
        return true;
      }
      return false;
    },
    [mission, missionIdx, missions, totalScore, attempts, onComplete, onScoreChange, resetRobot, spawnBurst]
  );

  const addCmd = (cmd: RobotCmd) => {
    if (running) return;
    if (stepByStepMode && cmd !== 'repeat2') {
      executeSingleCommand(cmd);
      return;
    }
    if (queue.length >= mission.maxBlocks) {
      playGentleHint();
      setFeedback(`Maximum ${mission.maxBlocks} blocs atteint !`);
      return;
    }
    playSnap();
    setQueue((prev) => [...prev, cmd]);
  };

  const runProgram = () => {
    if (running || queue.length === 0) {
      if (queue.length === 0) {
        playGentleHint();
        setFeedback('Ajoute au moins une carte de commande !');
      }
      return;
    }

    resetRobot(mission);
    setAttempts((a) => a + 1);
    setRunning(true);
    setFeedback('Le robot exécute ton chemin…');
    setFeedbackTone('info');

    const steps = expandCommands(queue);
    const runNext = (i: number) => {
      const id = window.setTimeout(() => {
        if (i >= steps.length) {
          setActiveStepIdx(null);
          setRunning(false);
          if (poseRef.current.x !== mission.goal.x || poseRef.current.y !== mission.goal.y) {
            playGentleHint();
            setFeedback('Presque ! Ajuste tes cartes pour atteindre la borne verte.');
            setFeedbackTone('gentle');
          }
          return;
        }
        setActiveStepIdx(steps[i].srcIdx);
        const won = executeSingleCommand(steps[i].cmd);
        if (won) {
          setActiveStepIdx(null);
          setRunning(false);
          return;
        }
        runNext(i + 1);
      }, i === 0 ? 120 : 420);
      timerIdsRef.current.push(id);
    };
    runNext(0);
  };

  const palette: RobotCmd[] =
    difficulty === 'champion'
      ? ['forward', 'left', 'right', 'action', 'repeat2']
      : ['forward', 'left', 'right', 'action'];

  return (
    <div className="flex-1 flex flex-col gap-3 sm:gap-4">
      <ConfettiBurst trigger={burst} intensity="small" />

      {/* Bandeau mission + Batterie + Mode Pas à Pas */}
      <div className="bg-white rounded-3xl border-2 border-purple-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-900 text-xs font-extrabold whitespace-nowrap">
            Mission {missionIdx + 1} / {missions.length}
          </span>
          <h2 className="font-display text-sm sm:text-lg font-extrabold text-purple-950 truncate">
            {mission.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Barre batterie live */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200">
            <BatteryCharging className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <div className="w-16 h-2.5 rounded-full bg-emerald-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${batteryPct}%` }}
              />
            </div>
            <span className="text-xs font-extrabold text-emerald-900 tabular-nums">
              {batteryPct}%
            </span>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-900">
            ⭐ {starsGot} / {mission.stars.length}
          </span>

          <button
            type="button"
            data-testid="robot-step-mode-btn"
            onClick={() => {
              playClick();
              setStepByStepMode((v) => !v);
              resetRobot(mission);
              setFeedback(
                !stepByStepMode
                  ? 'Mode Pas à Pas actif : chaque carte bouge le robot tout de suite !'
                  : 'Mode Programme : empile tes cartes puis appuie sur Lancer !'
              );
            }}
            className={`min-h-[38px] px-3 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
              stepByStepMode
                ? 'bg-blue-600 text-white border-blue-700'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pas à Pas</span>
          </button>
        </div>
      </div>

      {/* Terrain + Pupitre */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
        <div className="lg:col-span-7 flex flex-col gap-2">
          <div
            ref={containerRef}
            className="relative w-full h-[300px] sm:h-[380px] rounded-[28px] overflow-hidden border-4 border-purple-300 shadow-[0_14px_34px_rgba(91,33,182,0.16)] bg-indigo-50"
          >
            <canvas
              ref={canvasRef}
              data-testid="robotics-canvas"
              className="w-full h-full block"
              aria-label="Terrain de robotique avec robot blanc et bleu"
            />
          </div>

          <div
            role="status"
            className={`rounded-2xl border-2 px-4 py-2.5 text-sm font-extrabold flex items-center gap-2 ${
              feedbackTone === 'good'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : feedbackTone === 'gentle'
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-white border-purple-100 text-purple-950'
            }`}
          >
            <span aria-hidden="true" className="text-lg">
              {feedbackTone === 'good' ? '🎉' : feedbackTone === 'gentle' ? '🤗' : '🤖'}
            </span>
            <span>{feedback}</span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-[28px] border-2 border-purple-200 p-4 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-purple-950">
              {stepByStepMode ? 'Touche pour avancer !' : 'Cartes de commande'}
            </h3>
            {!stepByStepMode && (
              <span className="text-xs font-bold text-slate-500">
                {queue.length} / {mission.maxBlocks}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {palette.map((cmd) => {
              const meta = CMD_META[cmd];
              const Icon = meta.icon;
              return (
                <button
                  key={cmd}
                  type="button"
                  disabled={running}
                  data-testid={`robot-cmd-${cmd}`}
                  onClick={() => addCmd(cmd)}
                  className={`min-h-[50px] px-3 py-2 rounded-2xl border-b-4 font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:translate-y-0.5 disabled:opacity-50 ${meta.colorClass}`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              disabled={running}
              onClick={() => {
                playGentleHint();
                setShowHintPath((h) => !h);
                setFeedback(mission.hintText);
              }}
              className="min-h-[50px] px-3 py-2 rounded-2xl border-b-4 border-amber-300 bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-sm flex items-center justify-center gap-2"
            >
              <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Indice</span>
            </button>
          </div>

          {!stepByStepMode && (
            <>
              <div className="flex-1 min-h-[100px] rounded-2xl bg-purple-50/70 border-2 border-dashed border-purple-200 p-2.5 overflow-y-auto">
                {queue.length === 0 ? (
                  <p className="h-full flex items-center justify-center text-xs font-bold text-purple-600/80 text-center px-2">
                    Empile tes cartes ici pour guider le robot !
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {queue.map((cmd, idx) => {
                      const meta = CMD_META[cmd];
                      const Icon = meta.icon;
                      const active = activeStepIdx === idx;
                      return (
                        <button
                          key={`${cmd}-${idx}`}
                          type="button"
                          disabled={running}
                          onClick={() => {
                            playClick();
                            setQueue((prev) => prev.filter((_, i) => i !== idx));
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 ${
                            meta.colorClass
                          } ${active ? 'scale-110 ring-4 ring-yellow-300 border-white' : 'border-transparent'}`}
                        >
                          <span className="opacity-80">{idx + 1}.</span>
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{meta.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={running || queue.length === 0}
                  onClick={() => {
                    playClick();
                    setQueue((prev) => prev.slice(0, -1));
                  }}
                  className="min-h-[44px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Undo2 className="w-4 h-4" aria-hidden="true" />
                  <span>Annuler</span>
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => {
                    playClick();
                    setQueue([]);
                    resetRobot(mission);
                  }}
                  className="min-h-[44px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Effacer</span>
                </button>
              </div>
            </>
          )}

          <div className="flex gap-2 mt-auto">
            {!stepByStepMode && (
              <button
                type="button"
                disabled={running}
                data-testid="robot-run-btn"
                onClick={runProgram}
                className="flex-1 min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 text-white text-base font-extrabold flex items-center justify-center gap-2 shadow-md active:translate-y-0.5 disabled:opacity-60"
              >
                <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                <span>{running ? 'En route...' : 'Lancer !'}</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Replacer le robot au départ"
              onClick={() => {
                playClick();
                resetRobot(mission);
              }}
              className={`${stepByStepMode ? 'flex-1' : 'w-14'} min-h-[54px] rounded-2xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-extrabold text-sm flex items-center justify-center gap-2`}
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
              {stepByStepMode && <span>Recommencer au départ</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
