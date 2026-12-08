import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';

/**
 * Light dust that streams toward the viewer as you scroll, faster the faster
 * you move: the feeling of travelling through the site rather than past it.
 * A 2D canvas behind the content; idles gently when you stop.
 */
export function WarpField({ tint = '160 240 230' }: { tint?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || prefersReducedMotion()) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const small = window.matchMedia('(max-width: 767px)').matches;
    const COUNT = small ? 160 : 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Stars live in a box in front of the camera; z shrinks as we fly forward.
    const stars = Array.from({ length: COUNT }, () => ({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random(), pz: 0 }));
    stars.forEach((s) => (s.pz = s.z));

    let lastY = window.scrollY;
    let speed = 0;
    let raf = 0;
    let visible = true;
    const onVis = () => {
      visible = document.visibilityState === 'visible';
      if (visible) raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVis);

    function frame() {
      if (!visible || !ctx) return;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      // Scrolling either way flies forward; ease back to a slow drift.
      const target = Math.min(0.06, Math.abs(dy) * 0.00045) + 0.0012;
      speed += (target - speed) * 0.12;

      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const f = Math.max(w, h) * 0.5;
      ctx.lineCap = 'round';
      for (const s of stars) {
        s.pz = s.z;
        s.z -= speed;
        if (s.z <= 0.02) {
          s.x = (Math.random() - 0.5) * 2;
          s.y = (Math.random() - 0.5) * 2;
          s.z = 1;
          s.pz = 1;
          continue;
        }
        const sx = cx + (s.x / s.z) * f;
        const sy = cy + (s.y / s.z) * f;
        const px = cx + (s.x / s.pz) * f;
        const py = cy + (s.y / s.pz) * f;
        if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) continue;
        const near = 1 - s.z;
        const a = Math.min(0.75, near * near * 0.9);
        ctx.strokeStyle = `rgb(${tint} / ${a})`;
        ctx.lineWidth = 0.6 + near * 1.8;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      visible = false;
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [tint]);

  return <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-[1] size-full mix-blend-screen" aria-hidden />;
}
