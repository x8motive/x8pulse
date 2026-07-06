import { useEffect, useRef } from "react";

/**
 * Cyberpunk backdrop for the chat pane:
 *  - Flowing red aurora ribbons (SVG, animated)
 *  - Connected star constellation (canvas)
 *  - Soft radial glow, vignette, grain
 */
export function AuroraBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    interface Star { x: number; y: number; vx: number; vy: number; r: number; tw: number; }
    let stars: Star[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      w = parent.clientWidth;
      h = parent.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.floor((w * h) / 9000);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.05,
        vy: (Math.random() - 0.5) * 0.05,
        r: Math.random() * 1.2 + 0.3,
        tw: Math.random() * Math.PI * 2,
      }));
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const LINK_DIST = 130;
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);

      // Drift
      for (const s of stars) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.x < 0) s.x += w; else if (s.x > w) s.x -= w;
        if (s.y < 0) s.y += h; else if (s.y > h) s.y -= h;
      }

      // Network lines
      ctx.lineWidth = 0.6;
      for (let i = 0; i < stars.length; i++) {
        const a = stars[i]!;
        for (let j = i + 1; j < stars.length; j++) {
          const b = stars[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < LINK_DIST * LINK_DIST) {
            const alpha = (1 - Math.sqrt(d2) / LINK_DIST) * 0.12;
            ctx.strokeStyle = `rgba(255,40,60,${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Stars w/ twinkle
      for (const s of stars) {
        s.tw += 0.015;
        const pulse = 0.55 + Math.sin(s.tw) * 0.45;
        ctx.fillStyle = `rgba(255,235,238,${0.55 * pulse})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        // occasional red glow
        if (s.r > 1.1) {
          ctx.fillStyle = `rgba(255,23,68,${0.35 * pulse})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(draw);
      void t;
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Base black */}
      <div className="absolute inset-0 bg-[#050505]" />

      {/* Aurora ribbons */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.28]"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <defs>
          <linearGradient id="aurora1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FF1744" stopOpacity="0" />
            <stop offset="40%" stopColor="#FF1744" stopOpacity="0.9" />
            <stop offset="70%" stopColor="#B3002A" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FF1744" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="aurora2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FF3355" stopOpacity="0" />
            <stop offset="50%" stopColor="#FF3355" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#FF3355" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="aurora3" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7A0018" stopOpacity="0" />
            <stop offset="50%" stopColor="#FF1744" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#7A0018" stopOpacity="0" />
          </linearGradient>
          <filter id="softBlur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="40" />
          </filter>
        </defs>

        <g filter="url(#softBlur)">
          <path
            className="aurora-ribbon aurora-a"
            d="M -200 480 C 200 300, 500 600, 900 380 S 1500 500, 1900 340 L 1900 560 C 1500 720, 1100 460, 700 640 S 100 480, -200 700 Z"
            fill="url(#aurora1)"
          />
          <path
            className="aurora-ribbon aurora-b"
            d="M -200 360 C 300 520, 700 240, 1100 460 S 1600 320, 1900 500 L 1900 640 C 1500 480, 1100 720, 700 520 S 200 700, -200 540 Z"
            fill="url(#aurora2)"
          />
          <path
            className="aurora-ribbon aurora-c"
            d="M -200 620 C 300 480, 700 760, 1100 560 S 1600 700, 1900 520 L 1900 780 C 1500 900, 1100 640, 700 820 S 200 620, -200 820 Z"
            fill="url(#aurora3)"
          />
        </g>
      </svg>

      {/* Star network */}
      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* Center soft radial glow */}
      <div
        className="absolute left-1/2 top-1/2 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,23,68,0.16) 0%, rgba(255,23,68,0.05) 40%, transparent 70%)",
        }}
      />

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.75) 100%)",
        }}
      />

      {/* Film grain */}
      <div className="absolute inset-0 opacity-[0.06] mix-blend-overlay chat-grain" />
    </div>
  );
}
