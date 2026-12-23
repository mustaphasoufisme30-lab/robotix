import { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, Keyboard, Sparkles } from 'lucide-react';
import type { DifficultyLevel, GamePlayProps } from './engine/types';
import {
  playCorrect,
  playGentleHint,
  playKeyTick,
  playPop,
} from './engine/audio';

type TypingMode = 'balloons' | 'race';

// Progression : Rangée de base (AZERTY) -> Mots info français -> Courtes phrases joyeuses
const TARGETS_BY_LEVEL: Record<DifficultyLevel, string[]> = {
  debutant: ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
  explorateur: ['CLAVIER', 'SOURIS', 'ECRAN', 'ROBOT', 'CODE', 'WIFI'],
  champion: ['LE ROBOT AVANCE', 'VIVE LE CODE', 'BRAVO CHAMPION'],
};

const AZERTY_ROWS = [
  ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
  ['W', 'X', 'C', 'V', 'B', 'N'],
];

// Zones de doigts colorées (AZERTY)
const FINGER_ZONE: Record<string, { bg: string; border: string; text: string; finger: string }> = {
  A: { bg: 'bg-pink-100', border: 'border-pink-300', text: 'text-pink-950', finger: 'Auriculaire gauche' },
  Q: { bg: 'bg-pink-100', border: 'border-pink-300', text: 'text-pink-950', finger: 'Auriculaire gauche' },
  W: { bg: 'bg-pink-100', border: 'border-pink-300', text: 'text-pink-950', finger: 'Auriculaire gauche' },
  Z: { bg: 'bg-orange-100', border: 'border-orange-300', text: 'text-orange-950', finger: 'Annulaire gauche' },
  S: { bg: 'bg-orange-100', border: 'border-orange-300', text: 'text-orange-950', finger: 'Annulaire gauche' },
  X: { bg: 'bg-orange-100', border: 'border-orange-300', text: 'text-orange-950', finger: 'Annulaire gauche' },
  E: { bg: 'bg-emerald-100', border: 'border-emerald-300', text: 'text-emerald-950', finger: 'Majeur gauche' },
  D: { bg: 'bg-emerald-100', border: 'border-emerald-300', text: 'text-emerald-950', finger: 'Majeur gauche' },
  C: { bg: 'bg-emerald-100', border: 'border-emerald-300', text: 'text-emerald-950', finger: 'Majeur gauche' },
  R: { bg: 'bg-sky-100', border: 'border-sky-300', text: 'text-sky-950', finger: 'Index gauche' },
  T: { bg: 'bg-sky-100', border: 'border-sky-300', text: 'text-sky-950', finger: 'Index gauche' },
  F: { bg: 'bg-sky-100', border: 'border-sky-300', text: 'text-sky-950', finger: 'Index gauche' },
  G: { bg: 'bg-sky-100', border: 'border-sky-300', text: 'text-sky-950', finger: 'Index gauche' },
  V: { bg: 'bg-sky-100', border: 'border-sky-300', text: 'text-sky-950', finger: 'Index gauche' },
  B: { bg: 'bg-sky-100', border: 'border-sky-300', text: 'text-sky-950', finger: 'Index gauche' },
  Y: { bg: 'bg-indigo-100', border: 'border-indigo-300', text: 'text-indigo-950', finger: 'Index droit' },
  U: { bg: 'bg-indigo-100', border: 'border-indigo-300', text: 'text-indigo-950', finger: 'Index droit' },
  H: { bg: 'bg-indigo-100', border: 'border-indigo-300', text: 'text-indigo-950', finger: 'Index droit' },
  J: { bg: 'bg-indigo-100', border: 'border-indigo-300', text: 'text-indigo-950', finger: 'Index droit' },
  N: { bg: 'bg-indigo-100', border: 'border-indigo-300', text: 'text-indigo-950', finger: 'Index droit' },
  I: { bg: 'bg-purple-100', border: 'border-purple-300', text: 'text-purple-950', finger: 'Majeur droit' },
  K: { bg: 'bg-purple-100', border: 'border-purple-300', text: 'text-purple-950', finger: 'Majeur droit' },
  O: { bg: 'bg-teal-100', border: 'border-teal-300', text: 'text-teal-950', finger: 'Annulaire droit' },
  L: { bg: 'bg-teal-100', border: 'border-teal-300', text: 'text-teal-950', finger: 'Annulaire droit' },
  P: { bg: 'bg-rose-100', border: 'border-rose-300', text: 'text-rose-950', finger: 'Auriculaire droit' },
  M: { bg: 'bg-rose-100', border: 'border-rose-300', text: 'text-rose-950', finger: 'Auriculaire droit' },
};

const BALLOON_COLORS = [
  { body: '#0EA5E9', shade: '#0284C7', light: '#7DD3FC' },
  { body: '#14B8A6', shade: '#0F766E', light: '#99F6E4' },
  { body: '#F97316', shade: '#C2410C', light: '#FDBA74' },
  { body: '#8B5CF6', shade: '#6D28D9', light: '#DDD6FE' },
  { body: '#EC4899', shade: '#BE185D', light: '#FBCFE8' },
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
  const targets = TARGETS_BY_LEVEL[difficulty];
  const [mode, setMode] = useState<TypingMode>('balloons');
  const [targetIdx, setTargetIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [pulseHint, setPulseHint] = useState(false);
  const [message, setMessage] = useState('Tape la lettre colorée sur ton clavier !');
  const [showKeyboard, setShowKeyboard] = useState(true);
  const startedAtRef = useRef(Date.now());
  const finishedRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const totalCharsAll = targets.reduce((acc, w) => acc + w.length, 0);
  const typedCharsAll =
    targets.slice(0, targetIdx).reduce((acc, w) => acc + w.length, 0) + typedLen;
  const raceProgress = Math.min(1, typedCharsAll / Math.max(1, totalCharsAll));

  const animRef = useRef({
    mode: 'balloons' as TypingMode,
    text: targets[0],
    typed: 0,
    colorIdx: 0,
    bobPhase: 0,
    balloonY: 0.43,
    popScale: 1,
    gentleShake: 0,
    racerProgress: 0,
    displayRacerProgress: 0,
    boostPulse: 0,
    particles: Array.from({ length: POOL_SIZE }, (): PopParticle => ({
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

  const currentText = targets[Math.min(targetIdx, targets.length - 1)];
  const nextChar = currentText[typedLen] ?? '';
  const fingerInfo = nextChar === ' ' ? { finger: 'Pouces (Espace)' } : FINGER_ZONE[nextChar];

  const triggerBurst = useCallback((normX: number, normY: number, color: string) => {
    const pool = animRef.current.particles;
    let count = 0;
    for (let i = 0; i < pool.length && count < 18; i++) {
      if (!pool[i].active) {
        const ang = (Math.PI * 2 * count) / 18 + Math.random() * 0.2;
        const speed = 110 + Math.random() * 140;
        pool[i].active = true;
        pool[i].x = normX;
        pool[i].y = normY;
        pool[i].vx = Math.cos(ang) * speed;
        pool[i].vy = Math.sin(ang) * speed - 40;
        pool[i].life = 0;
        pool[i].maxLife = 0.5 + Math.random() * 0.25;
        pool[i].size = 5 + Math.random() * 5;
        pool[i].color = count % 3 === 0 ? '#FDE047' : color;
        count++;
      }
    }
  }, []);

  useEffect(() => {
    const first = TARGETS_BY_LEVEL[difficulty][0];
    setTargetIdx(0);
    setTypedLen(0);
    setScore(0);
    setStreak(0);
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    setPulseHint(false);
    setMessage('Appuie sur la touche qui brille (sans chrono stressant) !');
    startedAtRef.current = Date.now();
    finishedRef.current = false;
    animRef.current.text = first;
    animRef.current.typed = 0;
    animRef.current.colorIdx = 0;
    animRef.current.balloonY = 0.43;
    animRef.current.racerProgress = 0;
    animRef.current.displayRacerProgress = 0;
    onScoreChange?.(0, 'Score');
  }, [difficulty, runKey, onScoreChange]);

  useEffect(() => {
    animRef.current.mode = mode;
    animRef.current.text = currentText;
    animRef.current.typed = typedLen;
    animRef.current.racerProgress = raceProgress;
  }, [mode, currentText, typedLen, raceProgress]);

  useEffect(() => {
    if (!registerHint) return;
    registerHint(() => {
      playGentleHint();
      setPulseHint(true);
      setShowKeyboard(true);
      setMessage(
        `Indice : appuie sur « ${nextChar === ' ' ? 'Espace' : nextChar} » avec le doigt : ${
          fingerInfo?.finger ?? 'ton doigt'
        }`
      );
    });
    return () => registerHint(null);
  }, [registerHint, nextChar, fingerInfo]);

  const handleChar = useCallback(
    (rawKey: string) => {
      if (finishedRef.current) return;
      const char = rawKey === ' ' ? ' ' : rawKey.toUpperCase();
      if (char !== ' ' && !/^[A-Z]$/.test(char)) return;

      const word = targets[Math.min(targetIdx, targets.length - 1)];
      const expected = word[typedLen];
      setTotalKeystrokes((t) => t + 1);

      if (char === expected) {
        const nextTyped = typedLen + 1;
        const nextStreak = streak + 1;
        setCorrectKeystrokes((c) => c + 1);
        setStreak(nextStreak);
        setPulseHint(false);
        playKeyTick(nextStreak);
        animRef.current.popScale = 1.15;
        animRef.current.boostPulse = 1;

        if (mode === 'race') {
          triggerBurst(0.12 + raceProgress * 0.72, 0.62, '#38BDF8');
        }

        if (nextTyped >= word.length) {
          const col = BALLOON_COLORS[targetIdx % BALLOON_COLORS.length].body;
          if (mode === 'balloons') {
            triggerBurst(0.5, animRef.current.balloonY, col);
          }
          playPop(Math.min(nextStreak, 6));
          const nextScore = score + 10 + Math.min(nextStreak, 5) * 2;
          const nextIdx = targetIdx + 1;
          setScore(nextScore);
          onScoreChange?.(nextScore, 'Score');

          if (nextIdx >= targets.length) {
            finishedRef.current = true;
            playCorrect();
            const elapsedMin = Math.max(0.15, (Date.now() - startedAtRef.current) / 60000);
            const wpm = Math.round(totalCharsAll / 5 / elapsedMin);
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
                summaryText:
                  difficulty === 'champion'
                    ? `Vitesse : ~${wpm} mots/min · Précision : ${acc}% !`
                    : `Super travail ! Précision : ${acc}% !`,
              });
            }, 420);
          } else {
            setTargetIdx(nextIdx);
            setTypedLen(0);
            animRef.current.colorIdx = nextIdx % BALLOON_COLORS.length;
            setMessage(
              mode === 'race'
                ? `Turbo ! En avant pour « ${targets[nextIdx]} » !`
                : `Bravo ! Ballon éclaté ! Nouveau : ${targets[nextIdx]}`
            );
          }
        } else {
          setTypedLen(nextTyped);
          const nextExp = word[nextTyped];
          setMessage(
            nextExp === ' '
              ? 'Super ! Appuie sur la grande barre Espace !'
              : `Continue avec « ${nextExp} » !`
          );
        }
      } else {
        setStreak(0);
        animRef.current.gentleShake = 1;
        playGentleHint();
        setMessage(
          `Presque ! Essaie « ${expected === ' ' ? 'Espace' : expected} » !`
        );
      }
    },
    [
      targets,
      targetIdx,
      typedLen,
      streak,
      score,
      mode,
      raceProgress,
      totalCharsAll,
      correctKeystrokes,
      totalKeystrokes,
      difficulty,
      onComplete,
      onScoreChange,
      triggerBurst,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' || (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key))) {
        e.preventDefault();
        handleChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChar]);

  // Canvas loop handling both "Bulles de Lettres" and "Course du Robot"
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
      s.boostPulse = Math.max(0, s.boostPulse - dt * 2.5);
      s.displayRacerProgress += (s.racerProgress - s.displayRacerProgress) * (1 - Math.exp(-6 * dt));

      const cw = container.getBoundingClientRect().width;
      const ch = container.getBoundingClientRect().height;
      ctx.clearRect(0, 0, cw, ch);

      const sky = ctx.createLinearGradient(0, 0, 0, ch);
      sky.addColorStop(0, '#CCFBF1');
      sky.addColorStop(0.6, '#E0F2FE');
      sky.addColorStop(1, '#F0FDFA');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, cw, ch);

      // Soft drifting clouds
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      const drawCloud = (cx: number, cy: number, sc: number) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 20 * sc, 0, Math.PI * 2);
        ctx.arc(cx + 20 * sc, cy - 7 * sc, 24 * sc, 0, Math.PI * 2);
        ctx.arc(cx + 42 * sc, cy, 18 * sc, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCloud(((s.bobPhase * 12) % (cw + 120)) - 60, 42, 0.95);
      drawCloud(((s.bobPhase * 8 + 260) % (cw + 140)) - 70, 86, 0.7);

      if (s.mode === 'balloons') {
        const targetFloatY = 0.43 + Math.sin(s.bobPhase * 0.9) * 0.04;
        s.balloonY += (targetFloatY - s.balloonY) * (1 - Math.exp(-2.4 * dt));
        const shakeX = Math.sin(s.gentleShake * 28) * s.gentleShake * 10;
        const bx = cw * 0.5 + shakeX;
        const by = ch * s.balloonY;
        const word = s.text;
        const radX = Math.max(66, Math.min(cw * 0.44, 34 + word.length * 14));
        const radY = Math.max(54, Math.min(ch * 0.34, 70));
        const pal = BALLOON_COLORS[s.colorIdx % BALLOON_COLORS.length];

        ctx.save();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx, by + radY * s.popScale);
        ctx.quadraticCurveTo(bx + Math.sin(s.bobPhase) * 12, by + radY + 22, bx, by + radY + 46);
        ctx.stroke();

        ctx.translate(bx, by);
        ctx.scale(s.popScale, s.popScale);
        const bg = ctx.createRadialGradient(-radX * 0.3, -radY * 0.35, 8, 0, 0, Math.max(radX, radY));
        bg.addColorStop(0, pal.light);
        bg.addColorStop(0.45, pal.body);
        bg.addColorStop(1, pal.shade);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(0, 0, radX, radY, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.ellipse(-radX * 0.42, -radY * 0.36, radX * 0.16, radY * 0.24, -0.45, 0, Math.PI * 2);
        ctx.fill();

        const fontSize = Math.max(
          18,
          Math.min(52, word.length <= 1 ? 54 : Math.floor((radX * 1.5) / Math.max(1, word.length * 0.65)))
        );
        ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        const totalW = ctx.measureText(word).width + Math.max(0, word.length - 1) * 3;
        let cxCursor = -totalW / 2;
        for (let i = 0; i < word.length; i++) {
          const ch = word[i];
          const w = ctx.measureText(ch).width;
          if (i < s.typed) ctx.fillStyle = '#FDE047';
          else if (i === s.typed) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(cxCursor - 1, fontSize * 0.45, Math.max(8, w + 2), 4);
          } else ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.fillText(ch, cxCursor + w / 2, 2);
          cxCursor += w + 3;
        }
        ctx.restore();
      } else {
        // Mini-game 2 : "Course du Robot"
        const trackY = ch * 0.66;
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, trackY, cw, ch - trackY);
        ctx.fillStyle = '#FACC15';
        for (let dx = -((s.bobPhase * 40) % 60); dx < cw + 60; dx += 60) {
          ctx.fillRect(dx, trackY + 26, 32, 6);
        }

        // Finish flag on the right
        ctx.font = '44px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🏁', cw - 42, trackY - 6);

        // Big target text above the race track
        ctx.font = `900 ${Math.min(34, Math.max(20, cw * 0.04))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0F766E';
        ctx.fillText(s.text, cw / 2, ch * 0.25);

        // Racer robot
        const rx = 56 + s.displayRacerProgress * Math.max(100, cw - 130);
        const ry = trackY - 22 + Math.sin(s.bobPhase * 5) * 2;
        if (s.boostPulse > 0.05) {
          ctx.fillStyle = `rgba(251, 191, 36, ${s.boostPulse * 0.7})`;
          ctx.beginPath();
          ctx.ellipse(rx - 30, ry + 6, 22 * s.boostPulse, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = '48px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🤖', rx, ry + 8);
      }

      // Pooled particles
      for (let i = 0; i < s.particles.length; i++) {
        const p = s.particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.vy += 240 * dt;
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

  return (
    <div className="flex-1 flex flex-col gap-3 max-w-4xl mx-auto w-full">
      {/* Sélecteur des 2 mini-jeux + série */}
      <div className="bg-white rounded-3xl border-2 border-teal-200 px-3 sm:px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="typing-mode-balloons"
            onClick={() => setMode('balloons')}
            className={`min-h-[42px] px-4 rounded-2xl text-xs sm:text-sm font-extrabold transition-colors ${
              mode === 'balloons'
                ? 'bg-teal-600 text-white'
                : 'bg-teal-50 text-teal-900 hover:bg-teal-100'
            }`}
          >
            🎈 Bulles de Lettres
          </button>
          <button
            type="button"
            data-testid="typing-mode-race"
            onClick={() => setMode('race')}
            className={`min-h-[42px] px-4 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors ${
              mode === 'race'
                ? 'bg-sky-600 text-white'
                : 'bg-sky-50 text-sky-900 hover:bg-sky-100'
            }`}
          >
            <Flag className="w-4 h-4" aria-hidden="true" />
            <span>Course du Robot</span>
          </button>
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
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-xs font-extrabold text-teal-900"
          >
            <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Canvas des ballons ou course du robot */}
      <div
        ref={containerRef}
        className="w-full h-[215px] sm:h-[245px] rounded-[28px] overflow-hidden border-4 border-teal-300 shadow-[0_14px_34px_rgba(13,148,136,0.16)] bg-cyan-50"
      >
        <canvas
          ref={canvasRef}
          data-testid="typing-canvas"
          className="w-full h-full block"
          aria-label={`Dactylographie : ${currentText}`}
        />
      </div>

      {/* Consigne + guide doigt coloré */}
      <div className="bg-white rounded-2xl border-2 border-teal-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold text-teal-950">{message}</p>
          {fingerInfo && (
            <p className="text-xs font-bold text-teal-700">
              Doigt conseillé : <strong>{fingerInfo.finger}</strong>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {currentText.split('').map((ch, idx) => (
            <span
              key={`${currentText}-${idx}`}
              className={`min-w-[26px] h-8 px-1.5 rounded-lg font-display text-sm font-extrabold flex items-center justify-center border-2 transition-all ${
                idx < typedLen
                  ? 'bg-emerald-500 border-emerald-600 text-white'
                  : idx === typedLen
                    ? 'bg-amber-300 border-amber-500 text-slate-950 scale-110'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              {ch === ' ' ? '␣' : ch}
            </span>
          ))}
        </div>
      </div>

      {/* Clavier AZERTY coloré par zone de doigts */}
      {showKeyboard && (
        <div
          data-testid="typing-virtual-keyboard"
          className="bg-white rounded-[26px] border-2 border-teal-200 p-2.5 sm:p-4 shadow-sm space-y-2"
        >
          {AZERTY_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex justify-center gap-1 sm:gap-1.5">
              {row.map((key) => {
                const zone = FINGER_ZONE[key] ?? {
                  bg: 'bg-teal-50',
                  border: 'border-teal-200',
                  text: 'text-teal-950',
                  finger: '',
                };
                const isNext = key === nextChar && (difficulty !== 'champion' || pulseHint);
                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`typing-key-${key}`}
                    onClick={() => handleChar(key)}
                    className={`min-w-[29px] sm:min-w-[44px] min-h-[45px] sm:min-h-[48px] px-1 sm:px-2 rounded-xl border-b-4 font-display text-sm sm:text-lg font-extrabold transition-all active:translate-y-0.5 ${
                      isNext
                        ? 'bg-amber-400 border-amber-600 text-slate-950 ring-2 ring-amber-300 animate-pulse scale-105'
                        : `${zone.bg} ${zone.border} ${zone.text}`
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          ))}
          {currentText.includes(' ') && (
            <div className="flex justify-center pt-0.5">
              <button
                type="button"
                onClick={() => handleChar(' ')}
                className={`w-56 min-h-[44px] rounded-xl border-b-4 font-display text-sm font-extrabold transition-all ${
                  nextChar === ' '
                    ? 'bg-amber-400 border-amber-600 text-slate-950 ring-2 ring-amber-300 animate-pulse'
                    : 'bg-slate-100 border-slate-300 text-slate-700'
                }`}
              >
                ESPACE
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
