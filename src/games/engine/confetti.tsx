import { useEffect, useRef } from 'react';

interface ConfettiParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'rect' | 'star' | 'circle';
}

const COLORS = ['#FBBF24', '#38BDF8', '#34D399', '#FB923C', '#C084FC', '#F472B6', '#FDE047'];
const POOL_SIZE = 110;

interface ConfettiBurstProps {
  trigger: number;
  intensity?: 'small' | 'celebration';
}

/**
 * Explosion légère de confettis et d'étoiles sur Canvas avec ring buffer (zéro allocation GC dans la boucle).
 */
export function ConfettiBurst({ trigger, intensity = 'celebration' }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poolRef = useRef<ConfettiParticle[]>([]);
  const cursorRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    if (poolRef.current.length === 0) {
      poolRef.current = Array.from({ length: POOL_SIZE }, () => ({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 8,
        rot: 0,
        vrot: 0,
        color: COLORS[0],
        life: 0,
        maxLife: 1,
        shape: 'rect',
      }));
    }
  }, []);

  useEffect(() => {
    if (trigger <= 0) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const count = intensity === 'small' ? 22 : 68;
    const pool = poolRef.current;
    for (let i = 0; i < count; i++) {
      const p = pool[cursorRef.current];
      cursorRef.current = (cursorRef.current + 1) % POOL_SIZE;
      const originX = intensity === 'small' ? width * 0.5 : width * (0.2 + Math.random() * 0.6);
      const originY = intensity === 'small' ? height * 0.45 : height * 0.28;
      const angle = Math.random() * Math.PI * 2;
      const speed = 130 + Math.random() * (intensity === 'small' ? 190 : 320);
      p.active = true;
      p.x = originX;
      p.y = originY;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 180;
      p.size = 6 + Math.random() * 7;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * 10;
      p.color = COLORS[i % COLORS.length];
      p.life = 0;
      p.maxLife = 1.0 + Math.random() * 0.9;
      p.shape = i % 3 === 0 ? 'star' : i % 3 === 1 ? 'circle' : 'rect';
    }

    lastTimeRef.current = performance.now();

    const drawStar = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      let anyActive = false;
      for (let i = 0; i < POOL_SIZE; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife || p.y > height + 40) {
          p.active = false;
          continue;
        }
        anyActive = true;
        p.vy += 480 * dt;
        p.vx *= 0.99;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          drawStar(0, 0, p.size * 0.85);
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        }
        ctx.restore();
      }

      if (anyActive) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(tick);
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [trigger, intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 w-full h-full"
    />
  );
}
