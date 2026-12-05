import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
}

const COLORS = [
  "#fbbf24", // gold
  "#34d399", // emerald
  "#38bdf8", // sky
  "#f43f5e", // rose
  "#a78bfa", // violet
  "#ffffff", // white spark
];

export function FireworksOverlay({
  triggerKey,
  grandFinale = false,
}: {
  triggerKey: number;
  grandFinale?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (triggerKey === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const particles: Particle[] = [];

    const spawnBurst = (cx: number, cy: number, count: number) => {
      const baseColor = COLORS[Math.floor(Math.random() * COLORS.length)];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 2.2 + Math.random() * 5.8;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.014,
          color: Math.random() > 0.35 ? baseColor : COLORS[Math.floor(Math.random() * COLORS.length)],
          size: 2 + Math.random() * 2.5,
        });
      }
    };

    // Initial bursts
    const burstCount = grandFinale ? 6 : 3;
    const timers: number[] = [];
    for (let b = 0; b < burstCount; b++) {
      const t = window.setTimeout(() => {
        const x = window.innerWidth * (0.18 + Math.random() * 0.64);
        const y = window.innerHeight * (0.16 + Math.random() * 0.38);
        spawnBurst(x, y, grandFinale ? 75 : 55);
      }, b * (grandFinale ? 260 : 220));
      timers.push(t);
    }

    let rafId = 0;
    const startTime = Date.now();
    const maxDuration = grandFinale ? 4200 : 2800;

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.085; // gravity
        p.vx *= 0.985;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (particles.length > 0 || Date.now() - startTime < maxDuration) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [triggerKey, grandFinale]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-40"
      aria-hidden="true"
    />
  );
}
