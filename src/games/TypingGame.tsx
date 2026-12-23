import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Sparkles } from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playCorrect,
  playGentleHint,
  playKeyTick,
  playPop,
} from './engine/audio';

const TARGETS_BY_LEVEL: Record<DifficultyLevel, string[]> = {
  debutant: ['A', 'S', 'D', 'F', 'E', 'R', 'T', 'L', 'M', 'O', 'P', 'C'],
  explorateur: ['CLIC', 'CODE', 'ROBOT', 'ECRAN', 'JEUX', 'SOURIS', 'WIFI', 'PILE'],
  champion: ['CLAVIER', 'LOGIQUE', 'SCRATCH', 'CAPTEUR', 'BOUCLE', 'RESEAU', 'FICHIER', 'ALGO'],
};

const BALLOON_COLORS = [
  { body: '#0EA5E9', shade: '#0284C7', light: '#7DD3FC' },
  { body: '#14B8A6', shade: '#0F766E', light: '#99F6E4' },
  { body: '#F97316', shade: '#C2410C', light: '#FDBA74' },
  { body: '#8B5CF6', shade: '#6D28D9', light: '#DDD6FE' },
  { body: '#EC4899', shade: '#BE185D', light: '#FBCFE8' },
  { body: '#10B981', shade: '#047857', light: '#A7F3D0' },
];

const AZERTY_ROWS = [
  ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
  ['W', 'X', 'C', 'V', 'B', 'N'],
];

interface PopParticle {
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

const POOL_SIZE = 48;

export function TypingGame({
  difficulty,
  onComplete,
  onScoreChange,
  registerHint,
  runKey,
}: GamePlayProps) {
  const words = TARGETS_BY_LEVEL[difficulty];
  const [targetIdx, setTargetIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [pulseHint, setPulseHint] = useState(false);
  const [message, setMessage] = useState('Tape la lettre sur le clavier ou touche les bulles !');
  const [showKeyboard, setShowKeyboard] = useState(true);
  const startedAtRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const animRef = useRef<{
    text: string;
    typed: number;
    colorIdx: number;
    bobPhase: number;
    balloonY: number; // normalized 0..1 (0.5 center)
    popScale: number;
    gentleShake: number;
    particles: PopParticle[];
  }>({
    text: words[0],
    typed: 0,
    colorIdx: 0,
    bobPhase: 0,
    balloonY: 0.62,
    popScale: 1,
    gentleShake: 0,
    particles: Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 6,
      color: '#2DD4BF',
    })),
  });

  const currentWord = words[Math.min(targetIdx, words.length - 1)];
  const nextChar = currentWord[typedLen] ?? '';

  const triggerPopBurst = useCallback((normX: number, normY: number, color: string) => {
    const pool = animRef.current.particles;
    let count = 0;
    for (let i = 0; i < pool.length && count < 18; i++) {
      if (!pool[i].active) {
        const ang = (Math.PI * 2 * count) / 18 + Math.random() * 0.2;
        const speed = 120 + Math.random() * 140;
        pool[i].active = true;
        pool[i].x = normX;
        pool[i].y = normY;
        pool[i].vx = Math.cos(ang) * speed;
        pool[i].vy = Math.sin(ang) * speed - 40;
        pool[i].life = 0;
        pool[i].maxLife = 0.55 + Math.random() * 0.25;
        pool[i].size = 5 + Math.random() * 5;
        pool[i].color = count % 3 === 0 ? '#FDE047' : color;
        count++;
      }
    }
  }, []);

  // Reset on run change
  useEffect(() => {
    const first = TARGETS_BY_LEVEL[difficulty][0];
    setTargetIdx(0);
    setTypedLen(0);
    setScore(0);
    setStreak(0);
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    setPulseHint(false);
    setMessage('Tape la lettre qui brille sur le ballon !');
    startedAtRef.current = Date.now();
    finishedRef.current = false;
    animRef.current.text = first;
    animRef.current.typed = 0;
    animRef.current.colorIdx = 0;
    animRef.current.balloonY = 0.6;
    animRef.current.popScale = 1;
    animRef.current.gentleShake = 0;
    onScoreChange?.(0, 'Ballons');
  }, [difficulty, runKey, onScoreChange]);

  useEffect(() => {
    animRef.current.text = currentWord;
    animRef.current.typed = typedLen;
  }, [currentWord, typedLen]);

  // Register GameShell hint button
  useEffect(() => {
    if (!registerHint) return;
    registerHint(() => {
      playGentleHint();
      setPulseHint(true);
      setShowKeyboard(true);
      setMessage(`Indice : cherche la touche « ${nextChar} » qui clignote !`);
    });
    return () => registerHint(null);
  }, [registerHint, nextChar]);

  const handleLetter = useCallback(
    (rawLetter: string) => {
      if (finishedRef.current) return;
      const letter = rawLetter.toUpperCase();
      if (!/^[A-Z]$/.test(letter)) return;

      const word = words[Math.min(targetIdx, words.length - 1)];
      const expected = word[typedLen];
      setTotalKeystrokes((t) => t + 1);

      if (letter === expected) {
        const nextTyped = typedLen + 1;
        const nextStreak = streak + 1;
        setCorrectKeystrokes((c) => c + 1);
        setStreak(nextStreak);
        setPulseHint(false);
        playKeyTick(nextStreak);
        animRef.current.popScale = 1.16;

        if (nextTyped >= word.length) {
          // Pop balloon!
          const col = BALLOON_COLORS[targetIdx % BALLOON_COLORS.length].body;
          triggerPopBurst(0.5, animRef.current.balloonY, col);
          playPop(Math.min(nextStreak, 6));
          const nextScore = score + 10 + Math.min(nextStreak, 5) * 2;
          const nextIdx = targetIdx + 1;
          setScore(nextScore);
          onScoreChange?.(nextScore, 'Score');

          if (nextIdx >= words.length) {
            finishedRef.current = true;
            playCorrect();
            const elapsedMin = Math.max(0.15, (Date.now() - startedAtRef.current) / 60000);
            const totalChars = words.reduce((acc, w) => acc + w.length, 0);
            const wpm = Math.round(totalChars / 5 / elapsedMin);
            const acc = Math.round(
              ((correctKeystrokes + 1) / Math.max(1, totalKeystrokes + 1)) * 100
            );
            const stars: 1 | 2 | 3 = acc >= 88 ? 3 : acc >= 70 ? 2 : 1;
            window.setTimeout(() => {
              onComplete({
                stars,
                score: nextScore,
                accuracy: acc,
                label: 'Score',
                summaryText: `Super rythme ! Précision : ${acc}% · Vitesse : ~${wpm} mots/min.`,
              });
            }, 380);
          } else {
            setTargetIdx(nextIdx);
            setTypedLen(0);
            animRef.current.colorIdx = nextIdx % BALLOON_COLORS.length;
            animRef.current.balloonY = 0.72;
            animRef.current.text = words[nextIdx];
            animRef.current.typed = 0;
            setMessage(`Bravo ! Ballon éclaté ! Nouveau défi : ${words[nextIdx]}`);
          }
        } else {
          setTypedLen(nextTyped);
          setMessage(`Super ! Continue avec la lettre « ${word[nextTyped]} »`);
        }
      } else {
        setStreak(0);
        animRef.current.gentleShake = 1;
        playGentleHint();
        setMessage(`Presque ! Essaie plutôt la touche « ${expected} » !`);
      }
    },
    [
      words,
      targetIdx,
      typedLen,
      streak,
      score,
      correctKeystrokes,
      totalKeystrokes,
      onComplete,
      onScoreChange,
      triggerPopBurst,
    ]
  );

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleLetter(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLetter]);

  // Canvas floating balloon animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(240, Math.floor(rect.width * dpr));
      canvas.height = Math.max(180, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = animRef.current;
      s.bobPhase += dt * 1.9;
      s.popScale += (1 - s.popScale) * (1 - Math.exp(-10 * dt));
      s.gentleShake = Math.max(0, s.gentleShake - dt * 3.8);

      // Gentle upward drift that softly bounces back instead of punishing game-over
      const targetFloatY = 0.43 + Math.sin(s.bobPhase * 0.9) * 0.04;
      s.balloonY += (targetFloatY - s.balloonY) * (1 - Math.exp(-2.2 * dt));

      const cw = container.getBoundingClientRect().width;
      const ch = container.getBoundingClientRect().height;
      ctx.clearRect(0, 0, cw, ch);

      // Bright cheerful sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, ch);
      sky.addColorStop(0, '#CCFBF1');
      sky.addColorStop(0.55, '#E0F2FE');
      sky.addColorStop(1, '#F0FDFA');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, cw, ch);

      // Soft clouds drifting gently
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      const drawCloud = (cx: number, cy: number, scale: number) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 22 * scale, 0, Math.PI * 2);
        ctx.arc(cx + 22 * scale, cy - 8 * scale, 26 * scale, 0, Math.PI * 2);
        ctx.arc(cx + 46 * scale, cy, 20 * scale, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCloud(((s.bobPhase * 12) % (cw + 120)) - 60, 44, 1);
      drawCloud(((s.bobPhase * 8 + 260) % (cw + 140)) - 70, 92, 0.75);

      // Main big balloon
      const shakeX = Math.sin(s.gentleShake * 28) * s.gentleShake * 10;
      const bx = cw * 0.5 + shakeX;
      const by = ch * s.balloonY + Math.sin(s.bobPhase * 1.4) * 5;
      const word = s.text;
      const radX = Math.max(66, Math.min(cw * 0.42, 34 + word.length * 16));
      const radY = Math.max(60, Math.min(ch * 0.34, 74));
      const pal = BALLOON_COLORS[s.colorIdx % BALLOON_COLORS.length];

      // String
      ctx.save();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx, by + radY * s.popScale);
      ctx.quadraticCurveTo(bx + Math.sin(s.bobPhase) * 14, by + radY + 26, bx, by + radY + 54);
      ctx.stroke();

      // Balloon body
      ctx.translate(bx, by);
      ctx.scale(s.popScale, s.popScale);

      const bGrad = ctx.createRadialGradient(-radX * 0.3, -radY * 0.35, 8, 0, 0, Math.max(radX, radY));
      bGrad.addColorStop(0, pal.light);
      bGrad.addColorStop(0.45, pal.body);
      bGrad.addColorStop(1, pal.shade);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, radX, radY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Glossy reflection highlight
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.ellipse(-radX * 0.42, -radY * 0.36, radX * 0.16, radY * 0.24, -0.45, 0, Math.PI * 2);
      ctx.fill();

      // Balloon knot
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.moveTo(-9, radY - 2);
      ctx.lineTo(9, radY - 2);
      ctx.lineTo(0, radY + 12);
      ctx.closePath();
      ctx.fill();

      // Big bold word letters inside balloon (completed letters glow golden!)
      const fontSize = Math.max(24, Math.min(54, word.length <= 1 ? 58 : Math.floor((radX * 1.55) / Math.max(1, word.length * 0.65))));
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      const totalW = ctx.measureText(word).width + Math.max(0, word.length - 1) * 4;
      let cursorX = -totalW / 2;
      for (let i = 0; i < word.length; i++) {
        const chText = word[i];
        const chW = ctx.measureText(chText).width;
        const centerX = cursorX + chW / 2;
        if (i < s.typed) {
          ctx.fillStyle = '#FDE047';
        } else if (i === s.typed) {
          ctx.fillStyle = '#FFFFFF';
          // Subtle underline on active character
          ctx.fillRect(cursorX - 2, fontSize * 0.46, chW + 4, 4);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
        }
        ctx.fillText(chText, centerX, 2);
        cursorX += chW + 4;
      }

      ctx.restore();

      // Particles
      for (let i = 0; i < s.particles.length; i++) {
        const p = s.particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.vy += 260 * dt;
        const px = p.x * cw + p.vx * p.life;
        const py = p.y * ch + p.vy * p.life;
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const progressPct = Math.round((targetIdx / words.length) * 100);

  return (
    <div className="flex-1 flex flex-col gap-3 sm:gap-4 max-w-4xl mx-auto w-full">
      {/* Barre progression & série */}
      <div className="bg-white rounded-3xl border-2 border-teal-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-[180px]">
          <span className="text-xs sm:text-sm font-extrabold text-teal-900 whitespace-nowrap">
            Ballon {Math.min(targetIdx + 1, words.length)} / {words.length}
          </span>
          <div className="flex-1 h-3 rounded-full bg-teal-100 overflow-hidden max-w-[200px]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-cyan-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs sm:text-sm font-extrabold text-amber-900">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Série : {streak}
          </span>
          <button
            type="button"
            aria-label={showKeyboard ? 'Masquer le clavier tactile' : 'Afficher le clavier tactile'}
            onClick={() => setShowKeyboard((k) => !k)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-xs font-extrabold text-teal-900"
          >
            <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{showKeyboard ? 'Masquer clavier' : 'Clavier tactile'}</span>
          </button>
        </div>
      </div>

      {/* Scène des ballons */}
      <div
        ref={containerRef}
        className="w-full h-[220px] sm:h-[260px] rounded-[28px] overflow-hidden border-4 border-teal-300 shadow-[0_14px_34px_rgba(13,148,136,0.16)] bg-cyan-50"
      >
        <canvas
          ref={canvasRef}
          data-testid="typing-canvas"
          className="w-full h-full block"
          aria-label={`Ballon à taper : ${currentWord}`}
        />
      </div>

      {/* Consigne douce & mot guidé */}
      <div className="bg-white rounded-2xl border-2 border-teal-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <p className="text-sm font-extrabold text-teal-950">{message}</p>
        <div className="flex items-center gap-1" aria-label={`Lettre suivante : ${nextChar}`}>
          {currentWord.split('').map((ch, idx) => (
            <span
              key={`${currentWord}-${idx}`}
              className={`w-8 h-9 rounded-xl font-display text-base font-extrabold flex items-center justify-center border-2 transition-all ${
                idx < typedLen
                  ? 'bg-emerald-500 border-emerald-600 text-white'
                  : idx === typedLen
                    ? 'bg-amber-300 border-amber-500 text-slate-950 scale-110'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              {ch}
            </span>
          ))}
        </div>
      </div>

      {/* Clavier tactile AZERTY adapté enfants */}
      {showKeyboard && (
        <div
          data-testid="typing-virtual-keyboard"
          className="bg-white rounded-[26px] border-2 border-teal-200 p-2.5 sm:p-4 shadow-sm space-y-2"
        >
          {AZERTY_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex justify-center gap-1 sm:gap-1.5">
              {row.map((key) => {
                const isNext = key === nextChar && (difficulty !== 'champion' || pulseHint);
                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`typing-key-${key}`}
                    onClick={() => handleLetter(key)}
                    className={`min-w-[29px] sm:min-w-[44px] min-h-[46px] sm:min-h-[50px] px-1 sm:px-2 rounded-xl border-b-4 font-display text-sm sm:text-lg font-extrabold transition-all active:translate-y-0.5 ${
                      isNext
                        ? 'bg-amber-400 border-amber-600 text-slate-950 ring-2 ring-amber-300 animate-pulse'
                        : 'bg-teal-50 hover:bg-teal-100 border-teal-200 text-teal-950'
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
