import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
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
  speakFrench,
} from './engine/audio';

type RobotCmd = 'forward' | 'left' | 'right' | 'turbo' | 'led';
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
  walls: GridCoord[];
  batteries: GridCoord[];
  maxBlocks: number;
  solutionPreview: RobotCmd[];
}

const MISSIONS_BY_LEVEL: Record<DifficultyLevel, Mission[]> = {
  debutant: [
    {
      id: 'rob-d1',
      title: 'Mission 1 : Tout droit vers la borne !',
      hintText: 'Ajoute 3 blocs Avancer puis appuie sur Lancer.',
      cols: 5,
      rows: 4,
      start: { x: 0, y: 2 },
      startDir: 0,
      goal: { x: 3, y: 2 },
      walls: [
        { x: 1, y: 0 },
        { x: 3, y: 0 },
      ],
      batteries: [{ x: 2, y: 2 }],
      maxBlocks: 8,
      solutionPreview: ['forward', 'forward', 'forward'],
    },
    {
      id: 'rob-d2',
      title: 'Mission 2 : Le petit virage',
      hintText: 'Avance 2 fois, tourne à droite, puis avance 2 fois.',
      cols: 5,
      rows: 5,
      start: { x: 1, y: 1 },
      startDir: 0,
      goal: { x: 3, y: 3 },
      walls: [
        { x: 1, y: 3 },
        { x: 2, y: 3 },
      ],
      batteries: [{ x: 3, y: 1 }, { x: 3, y: 2 }],
      maxBlocks: 10,
      solutionPreview: ['forward', 'forward', 'right', 'forward', 'forward'],
    },
  ],
  explorateur: [
    {
      id: 'rob-e1',
      title: 'Mission 1 : Contourner les plots',
      hintText: 'Passe par le haut pour attraper les 2 batteries !',
      cols: 6,
      rows: 5,
      start: { x: 0, y: 2 },
      startDir: 0,
      goal: { x: 4, y: 2 },
      walls: [
        { x: 2, y: 2 },
        { x: 2, y: 3 },
      ],
      batteries: [
        { x: 1, y: 1 },
        { x: 3, y: 1 },
      ],
      maxBlocks: 14,
      solutionPreview: [
        'forward',
        'left',
        'forward',
        'right',
        'turbo',
        'right',
        'forward',
        'left',
        'forward',
      ],
    },
    {
      id: 'rob-e2',
      title: 'Mission 2 : Escalier de lumière',
      hintText: 'Alterne Avancer et virages pour ramasser chaque énergie.',
      cols: 6,
      rows: 5,
      start: { x: 0, y: 4 },
      startDir: 3,
      goal: { x: 4, y: 1 },
      walls: [
        { x: 1, y: 4 },
        { x: 2, y: 2 },
        { x: 3, y: 3 },
      ],
      batteries: [
        { x: 0, y: 2 },
        { x: 2, y: 1 },
      ],
      maxBlocks: 14,
      solutionPreview: ['turbo', 'forward', 'right', 'turbo', 'forward', 'forward', 'left', 'forward', 'right', 'forward'],
    },
  ],
  champion: [
    {
      id: 'rob-c1',
      title: 'Mission 1 : Labyrinthe Turbo',
      hintText: 'Utilise le bloc Turbo ×2 dans les couloirs droits !',
      cols: 7,
      rows: 5,
      start: { x: 0, y: 0 },
      startDir: 0,
      goal: { x: 6, y: 4 },
      walls: [
        { x: 3, y: 0 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
        { x: 4, y: 2 },
        { x: 4, y: 3 },
      ],
      batteries: [
        { x: 2, y: 0 },
        { x: 3, y: 2 },
        { x: 5, y: 4 },
      ],
      maxBlocks: 16,
      solutionPreview: [
        'turbo',
        'right',
        'forward',
        'left',
        'forward',
        'right',
        'turbo',
        'forward',
        'left',
        'turbo',
        'forward',
      ],
    },
    {
      id: 'rob-c2',
      title: 'Mission 2 : Défi de l’ingénieur',
      hintText: 'Visite le centre pour capter toutes les batteries avant la borne.',
      cols: 7,
      rows: 5,
      start: { x: 0, y: 4 },
      startDir: 0,
      goal: { x: 6, y: 0 },
      walls: [
        { x: 2, y: 4 },
        { x: 2, y: 3 },
        { x: 4, y: 1 },
        { x: 4, y: 2 },
      ],
      batteries: [
        { x: 1, y: 1 },
        { x: 3, y: 2 },
        { x: 5, y: 3 },
      ],
      maxBlocks: 18,
      solutionPreview: [
        'forward',
        'left',
        'turbo',
        'forward',
        'right',
        'turbo',
        'right',
        'forward',
        'left',
        'turbo',
        'forward',
        'left',
        'forward',
        'right',
        'forward',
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

const CMD_META: Record<RobotCmd, { label: string; shortLabel: string; colorClass: string; icon: typeof ArrowUp }> = {
  forward: {
    label: 'Avancer',
    shortLabel: 'Avancer',
    colorClass: 'bg-blue-600 hover:bg-blue-500 border-blue-700 text-white',
    icon: ArrowUp,
  },
  left: {
    label: 'Gauche',
    shortLabel: 'Gauche',
    colorClass: 'bg-purple-600 hover:bg-purple-500 border-purple-700 text-white',
    icon: CornerUpLeft,
  },
  right: {
    label: 'Droite',
    shortLabel: 'Droite',
    colorClass: 'bg-indigo-600 hover:bg-indigo-500 border-indigo-700 text-white',
    icon: CornerUpRight,
  },
  turbo: {
    label: 'Turbo ×2',
    shortLabel: 'Turbo ×2',
    colorClass: 'bg-amber-500 hover:bg-amber-400 border-amber-600 text-slate-950',
    icon: Zap,
  },
  led: {
    label: 'Flash LED',
    shortLabel: 'LED',
    colorClass: 'bg-teal-500 hover:bg-teal-400 border-teal-600 text-slate-950',
    icon: Sparkles,
  },
};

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

const PARTICLE_POOL_SIZE = 48;

function sameCoord(a: GridCoord, b: GridCoord): boolean {
  return a.x === b.x && a.y === b.y;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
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
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);
  const [collectedCount, setCollectedCount] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [showHintPath, setShowHintPath] = useState(false);
  const [feedback, setFeedback] = useState<string>('Programme le robot puis appuie sur Lancer !');
  const [feedbackTone, setFeedbackTone] = useState<'info' | 'good' | 'gentle'>('info');
  const [fastMode, setFastMode] = useState(false);

  const mission = missions[missionIdx];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Refs for zero-GC canvas loop (no 60Hz setState!)
  const animRef = useRef<{
    rx: number;
    ry: number;
    targetX: number;
    targetY: number;
    angle: number;
    targetAngle: number;
    bumpOffsetX: number;
    bumpOffsetY: number;
    ledPulse: number;
    squash: number;
    collectedKeys: Set<string>;
    showHint: boolean;
    mission: Mission;
    particles: SparkParticle[];
  }>({
    rx: mission.start.x,
    ry: mission.start.y,
    targetX: mission.start.x,
    targetY: mission.start.y,
    angle: mission.startDir * (Math.PI / 2),
    targetAngle: mission.startDir * (Math.PI / 2),
    bumpOffsetX: 0,
    bumpOffsetY: 0,
    ledPulse: 0,
    squash: 1,
    collectedKeys: new Set<string>(),
    showHint: false,
    mission,
    particles: Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 4,
      color: '#FACC15',
    })),
  });

  const timerIdsRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timerIdsRef.current.forEach((id) => window.clearTimeout(id));
    timerIdsRef.current = [];
  }, []);

  const spawnBurst = useCallback((gridX: number, gridY: number, color: string, count = 14) => {
    const pool = animRef.current.particles;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < count; i++) {
      if (!pool[i].active) {
        const ang = (Math.PI * 2 * spawned) / count + Math.random() * 0.35;
        const speed = 0.8 + Math.random() * 1.4;
        pool[i].active = true;
        pool[i].x = gridX + 0.5;
        pool[i].y = gridY + 0.5;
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

  const resetRobotToStart = useCallback(
    (m: Mission) => {
      clearTimers();
      setRunning(false);
      setActiveStepIdx(null);
      setCollectedCount(0);
      animRef.current.mission = m;
      animRef.current.rx = m.start.x;
      animRef.current.ry = m.start.y;
      animRef.current.targetX = m.start.x;
      animRef.current.targetY = m.start.y;
      animRef.current.angle = m.startDir * (Math.PI / 2);
      animRef.current.targetAngle = m.startDir * (Math.PI / 2);
      animRef.current.bumpOffsetX = 0;
      animRef.current.bumpOffsetY = 0;
      animRef.current.ledPulse = 0;
      animRef.current.squash = 1;
      animRef.current.collectedKeys = new Set<string>();
    },
    [clearTimers]
  );

  // Full reset on new run
  useEffect(() => {
    const first = MISSIONS_BY_LEVEL[difficulty][0];
    setMissionIdx(0);
    setQueue([]);
    setTotalScore(0);
    setAttempts(0);
    setShowHintPath(false);
    animRef.current.showHint = false;
    setFeedback('Programme le robot puis appuie sur Lancer !');
    setFeedbackTone('info');
    resetRobotToStart(first);
    onScoreChange?.(0, 'Énergie');
    return clearTimers;
  }, [difficulty, runKey, resetRobotToStart, clearTimers, onScoreChange]);

  // Sync mission ref when advancing
  useEffect(() => {
    animRef.current.mission = mission;
    animRef.current.showHint = showHintPath;
  }, [mission, showHintPath]);

  // Register GameShell hint button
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

  // Canvas animation loop with DPR scaling and ResizeObserver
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

      const state = animRef.current;
      const m = state.mission;

      // Smooth interpolation
      const lerp = 1 - Math.exp(-10 * dt);
      state.rx += (state.targetX - state.rx) * lerp;
      state.ry += (state.targetY - state.ry) * lerp;
      state.angle += (state.targetAngle - state.angle) * lerp;
      state.bumpOffsetX *= Math.exp(-12 * dt);
      state.bumpOffsetY *= Math.exp(-12 * dt);
      state.ledPulse = Math.max(0, state.ledPulse - dt * 1.4);
      state.squash += (1 - state.squash) * lerp;

      const cw = container.getBoundingClientRect().width;
      const ch = container.getBoundingClientRect().height;
      ctx.clearRect(0, 0, cw, ch);

      // Soft lab backdrop gradient
      const bgGrad = ctx.createLinearGradient(0, 0, cw, ch);
      bgGrad.addColorStop(0, '#F5F0FF');
      bgGrad.addColorStop(1, '#E0E7FF');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      const pad = 18;
      const cellSize = Math.floor(Math.min((cw - pad * 2) / m.cols, (ch - pad * 2) / m.rows));
      const boardW = cellSize * m.cols;
      const boardH = cellSize * m.rows;
      const offsetX = Math.floor((cw - boardW) / 2);
      const offsetY = Math.floor((ch - boardH) / 2);

      // Board shadow
      ctx.fillStyle = 'rgba(76, 29, 149, 0.14)';
      drawRoundedRect(ctx, offsetX - 4, offsetY + 6, boardW + 8, boardH + 8, 22);
      ctx.fill();

      // Grid frame
      ctx.fillStyle = '#DDD6FE';
      drawRoundedRect(ctx, offsetX - 6, offsetY - 6, boardW + 12, boardH + 12, 20);
      ctx.fill();

      // Draw tiles
      for (let y = 0; y < m.rows; y++) {
        for (let x = 0; x < m.cols; x++) {
          const tx = offsetX + x * cellSize;
          const ty = offsetY + y * cellSize;
          const alt = (x + y) % 2 === 0;
          ctx.fillStyle = alt ? '#FFFFFF' : '#F3F0FF';
          drawRoundedRect(ctx, tx + 2, ty + 2, cellSize - 4, cellSize - 4, 12);
          ctx.fill();
          ctx.strokeStyle = '#E5E7EB';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Draw optional hint dashed route
      if (state.showHint) {
        let hx = m.start.x;
        let hy = m.start.y;
        let hdir: Direction = m.startDir;
        ctx.save();
        ctx.strokeStyle = 'rgba(124, 58, 237, 0.65)';
        ctx.lineWidth = 5;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -elapsed * 28;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(offsetX + (hx + 0.5) * cellSize, offsetY + (hy + 0.5) * cellSize);
        for (const cmd of m.solutionPreview) {
          if (cmd === 'left') hdir = ((hdir + 3) % 4) as Direction;
          else if (cmd === 'right') hdir = ((hdir + 1) % 4) as Direction;
          else if (cmd === 'forward' || cmd === 'turbo') {
            const steps = cmd === 'turbo' ? 2 : 1;
            for (let s = 0; s < steps; s++) {
              const nx = hx + DIR_DELTAS[hdir].x;
              const ny = hy + DIR_DELTAS[hdir].y;
              if (nx >= 0 && nx < m.cols && ny >= 0 && ny < m.rows && !m.walls.some((w) => w.x === nx && w.y === ny)) {
                hx = nx;
                hy = ny;
                ctx.lineTo(offsetX + (hx + 0.5) * cellSize, offsetY + (hy + 0.5) * cellSize);
              }
            }
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw soft foam bumpers (walls)
      for (const w of m.walls) {
        const wx = offsetX + w.x * cellSize + 5;
        const wy = offsetY + w.y * cellSize + 5;
        const ws = cellSize - 10;
        const wGrad = ctx.createLinearGradient(wx, wy, wx, wy + ws);
        wGrad.addColorStop(0, '#94A3B8');
        wGrad.addColorStop(1, '#64748B');
        ctx.fillStyle = wGrad;
        drawRoundedRect(ctx, wx, wy, ws, ws, 14);
        ctx.fill();
        // Diagonal warning stripes
        ctx.save();
        drawRoundedRect(ctx, wx, wy, ws, ws, 14);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 6;
        for (let i = -ws; i < ws * 2; i += 18) {
          ctx.beginPath();
          ctx.moveTo(wx + i, wy);
          ctx.lineTo(wx + i + ws * 0.5, wy + ws);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw charging dock (goal)
      const gx = offsetX + (m.goal.x + 0.5) * cellSize;
      const gy = offsetY + (m.goal.y + 0.5) * cellSize;
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
      ctx.beginPath();
      ctx.arc(gx, gy, cellSize * 0.42 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(gx, gy, cellSize * 0.31, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${Math.max(16, Math.round(cellSize * 0.32))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏁', gx, gy + 1);
      ctx.restore();

      // Draw collectible energy batteries
      for (const b of m.batteries) {
        const key = `${b.x},${b.y}`;
        if (state.collectedKeys.has(key)) continue;
        const bx = offsetX + (b.x + 0.5) * cellSize;
        const by = offsetY + (b.y + 0.5) * cellSize + Math.sin(elapsed * 3.8 + b.x) * 3.5;
        ctx.save();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(bx, by, cellSize * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `bold ${Math.max(18, Math.round(cellSize * 0.42))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', bx, by + 1);
        ctx.restore();
      }

      // Draw cute robot
      const rxPx = offsetX + (state.rx + 0.5) * cellSize + state.bumpOffsetX * cellSize;
      const ryPx = offsetY + (state.ry + 0.5) * cellSize + state.bumpOffsetY * cellSize;
      const rRad = cellSize * 0.32;

      ctx.save();
      ctx.translate(rxPx, ryPx);
      ctx.rotate(state.angle);
      ctx.scale(state.squash, 2 - state.squash);

      // LED sensor cone
      const coneAlpha = state.ledPulse > 0 ? 0.45 * state.ledPulse + 0.16 : 0.16;
      ctx.fillStyle = `rgba(34, 211, 238, ${coneAlpha})`;
      ctx.beginPath();
      ctx.moveTo(rRad * 0.5, 0);
      ctx.lineTo(cellSize * 0.78, -rRad * 0.9);
      ctx.lineTo(cellSize * 0.78, rRad * 0.9);
      ctx.closePath();
      ctx.fill();

      // Wheels
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, -rRad * 0.65, -rRad * 1.15, rRad * 1.3, rRad * 0.35, 5);
      ctx.fill();
      drawRoundedRect(ctx, -rRad * 0.65, rRad * 0.8, rRad * 1.3, rRad * 0.35, 5);
      ctx.fill();

      // Robot body
      const bodyGrad = ctx.createLinearGradient(-rRad, -rRad, rRad, rRad);
      bodyGrad.addColorStop(0, '#8B5CF6');
      bodyGrad.addColorStop(1, '#5B21B6');
      ctx.fillStyle = bodyGrad;
      drawRoundedRect(ctx, -rRad * 0.92, -rRad * 0.88, rRad * 1.84, rRad * 1.76, rRad * 0.5);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Visor screen on front (+X side)
      ctx.fillStyle = '#0F172A';
      drawRoundedRect(ctx, rRad * 0.08, -rRad * 0.55, rRad * 0.62, rRad * 1.1, 8);
      ctx.fill();

      // Happy cyan eyes
      ctx.fillStyle = state.ledPulse > 0.1 ? '#FDE047' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(rRad * 0.42, -rRad * 0.24, rRad * 0.14, 0, Math.PI * 2);
      ctx.arc(rRad * 0.42, rRad * 0.24, rRad * 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Antenna tip
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-rRad * 0.35, 0, rRad * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Update & draw pooled spark particles
      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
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
        ctx.arc(offsetX + p.x * cellSize, offsetY + p.y * cellSize, p.size * alpha, 0, Math.PI * 2);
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

  const addCmd = (cmd: RobotCmd) => {
    if (running) return;
    if (queue.length >= mission.maxBlocks) {
      playGentleHint();
      setFeedback(`Programme complet (${mission.maxBlocks} blocs max). Retire un bloc pour changer !`);
      setFeedbackTone('gentle');
      return;
    }
    playSnap();
    setQueue((prev) => [...prev, cmd]);
  };

  const runProgram = () => {
    if (running) return;
    if (queue.length === 0) {
      playGentleHint();
      setFeedback('Ajoute d’abord au moins un bloc d’action !');
      setFeedbackTone('gentle');
      return;
    }

    resetRobotToStart(mission);
    setAttempts((a) => a + 1);
    setRunning(true);
    setFeedback('C’est parti ! Le robot exécute ton programme...');
    setFeedbackTone('info');

    const stepMs = fastMode ? 280 : 480;
    let cx = mission.start.x;
    let cy = mission.start.y;
    let cdir: Direction = mission.startDir;
    const picked = new Set<string>();

    const checkBattery = (x: number, y: number) => {
      const key = `${x},${y}`;
      if (mission.batteries.some((b) => b.x === x && b.y === y) && !picked.has(key)) {
        picked.add(key);
        animRef.current.collectedKeys.add(key);
        setCollectedCount(picked.size);
        spawnBurst(x, y, '#FACC15', 16);
        playPop(picked.size);
      }
    };

    const scheduleStep = (i: number) => {
      const timerId = window.setTimeout(() => {
        if (i >= queue.length) {
          setActiveStepIdx(null);
          setRunning(false);
          if (sameCoord({ x: cx, y: cy }, mission.goal)) {
            const bonus = picked.size * 50;
            const missionPoints = 100 + bonus;
            const nextTotal = totalScore + missionPoints;
            setTotalScore(nextTotal);
            onScoreChange?.(nextTotal, 'Énergie');
            spawnBurst(cx, cy, '#10B981', 26);
            playCorrect();

            if (missionIdx < missions.length - 1) {
              setFeedback('Bravo ! Borne atteinte ! Mission suivante...');
              setFeedbackTone('good');
              const nextTimer = window.setTimeout(() => {
                const nextIdx = missionIdx + 1;
                const nextMission = missions[nextIdx];
                setMissionIdx(nextIdx);
                setQueue([]);
                setShowHintPath(false);
                resetRobotToStart(nextMission);
                setFeedback('Nouvelle mission ! Observe le parcours et programme ton robot.');
                setFeedbackTone('info');
              }, 1100);
              timerIdsRef.current.push(nextTimer);
            } else {
              const stars: 1 | 2 | 3 = attempts <= 3 && !showHintPath ? 3 : attempts <= 6 ? 2 : 1;
              onComplete({
                stars,
                score: nextTotal,
                label: 'Points',
                summaryText: `Tu as réussi toutes les missions robotiques (${missions.length}/${missions.length}) !`,
              });
            }
          } else {
            playGentleHint();
            setFeedback('Presque ! Le robot n’est pas encore sur la borne verte. Ajuste tes blocs et réessaie !');
            setFeedbackTone('gentle');
          }
          return;
        }

        const cmd = queue[i];
        setActiveStepIdx(i);

        if (cmd === 'left') {
          cdir = ((cdir + 3) % 4) as Direction;
          animRef.current.targetAngle -= Math.PI / 2;
          animRef.current.squash = 0.88;
          playClick();
          scheduleStep(i + 1);
        } else if (cmd === 'right') {
          cdir = ((cdir + 1) % 4) as Direction;
          animRef.current.targetAngle += Math.PI / 2;
          animRef.current.squash = 0.88;
          playClick();
          scheduleStep(i + 1);
        } else if (cmd === 'led') {
          animRef.current.ledPulse = 1;
          animRef.current.squash = 1.15;
          spawnBurst(cx, cy, '#22D3EE', 14);
          playPop(2);
          scheduleStep(i + 1);
        } else {
          const moves = cmd === 'turbo' ? 2 : 1;
          let bumped = false;
          for (let s = 0; s < moves; s++) {
            const dx = DIR_DELTAS[cdir].x;
            const dy = DIR_DELTAS[cdir].y;
            const nx = cx + dx;
            const ny = cy + dy;
            const blocked =
              nx < 0 ||
              nx >= mission.cols ||
              ny < 0 ||
              ny >= mission.rows ||
              mission.walls.some((w) => w.x === nx && w.y === ny);
            if (blocked) {
              animRef.current.bumpOffsetX = dx * 0.22;
              animRef.current.bumpOffsetY = dy * 0.22;
              animRef.current.squash = 0.82;
              playBounce();
              bumped = true;
              break;
            }
            cx = nx;
            cy = ny;
            animRef.current.targetX = cx;
            animRef.current.targetY = cy;
            animRef.current.squash = 1.1;
            checkBattery(cx, cy);
          }
          if (!bumped) playClick();
          if (bumped) {
            setFeedback('Oups, petit rebond contre un plot en mousse ! On continue...');
            setFeedbackTone('gentle');
          }
          scheduleStep(i + 1);
        }
      }, i === 0 ? 120 : stepMs);
      timerIdsRef.current.push(timerId);
    };

    scheduleStep(0);
  };

  return (
    <div className="flex-1 flex flex-col gap-3 sm:gap-4">
      {/* Bandeau mission + progression */}
      <div className="bg-white rounded-3xl border-2 border-purple-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-900 text-xs font-extrabold whitespace-nowrap">
            Mission {missionIdx + 1} / {missions.length}
          </span>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-purple-950 truncate">
            {mission.title}
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs sm:text-sm font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900">
            ⚡ {collectedCount} / {mission.batteries.length}
          </span>
          <button
            type="button"
            onClick={() => setFastMode((f) => !f)}
            className={`px-3 py-1 min-h-[36px] rounded-full border text-xs font-extrabold transition-colors ${
              fastMode
                ? 'bg-purple-600 text-white border-purple-700'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {fastMode ? 'Vitesse : Rapide' : 'Vitesse : Normale'}
          </button>
        </div>
      </div>

      {/* Zone centrale : Arène Canvas + Pupitre de commande */}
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
              aria-label="Terrain de robotique interactif"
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
            <span aria-hidden="true" className="text-lg shrink-0">
              {feedbackTone === 'good' ? '🎉' : feedbackTone === 'gentle' ? '🤗' : '🤖'}
            </span>
            <span>{feedback}</span>
          </div>
        </div>

        {/* Pupitre visuel de blocs */}
        <div className="lg:col-span-5 bg-white rounded-[28px] border-2 border-purple-200 p-4 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-purple-950">
              Blocs de commande
            </h3>
            <span className="text-xs font-bold text-slate-500">
              {queue.length} / {mission.maxBlocks} blocs
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
            {(['forward', 'left', 'right', 'turbo', 'led'] as RobotCmd[]).map((cmd) => {
              const meta = CMD_META[cmd];
              const Icon = meta.icon;
              return (
                <button
                  key={cmd}
                  type="button"
                  disabled={running}
                  data-testid={`robot-cmd-${cmd}`}
                  onClick={() => addCmd(cmd)}
                  className={`min-h-[48px] px-3 py-2 rounded-2xl border-b-4 font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:translate-y-0.5 disabled:opacity-50 ${meta.colorClass}`}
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
                setFeedbackTone('info');
              }}
              className="min-h-[48px] px-3 py-2 rounded-2xl border-b-4 border-amber-300 bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-sm flex items-center justify-center gap-2"
            >
              <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Indice</span>
            </button>
          </div>

          {/* File d'instructions */}
          <div className="flex-1 min-h-[110px] rounded-2xl bg-purple-50/70 border-2 border-dashed border-purple-200 p-2.5 overflow-y-auto">
            {queue.length === 0 ? (
              <p className="h-full flex items-center justify-center text-xs font-bold text-purple-600/80 text-center px-2">
                Clique sur les blocs ci-dessus pour créer le chemin du robot !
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
                      aria-label={`Retirer le bloc ${idx + 1} : ${meta.label}`}
                      onClick={() => {
                        playClick();
                        setQueue((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 transition-transform ${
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

          {/* Boutons d'exécution */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={running || queue.length === 0}
              onClick={() => {
                playClick();
                setQueue((prev) => prev.slice(0, -1));
              }}
              className="min-h-[46px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40"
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
                resetRobotToStart(mission);
                setFeedback('Tableau effacé ! Construis un nouveau parcours.');
                setFeedbackTone('info');
              }}
              className="min-h-[46px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Effacer</span>
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={running}
              data-testid="robot-run-btn"
              onClick={runProgram}
              className="flex-1 min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 text-white text-base font-extrabold flex items-center justify-center gap-2 shadow-md transition-transform active:translate-y-0.5 disabled:opacity-60"
            >
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
              <span>{running ? 'En route...' : 'Lancer !'}</span>
            </button>
            <button
              type="button"
              aria-label="Replacer le robot au départ"
              onClick={() => {
                playClick();
                resetRobotToStart(mission);
                setFeedback('Robot replacé au départ.');
                setFeedbackTone('info');
              }}
              className="w-14 min-h-[54px] rounded-2xl bg-purple-100 hover:bg-purple-200 text-purple-900 flex items-center justify-center"
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
