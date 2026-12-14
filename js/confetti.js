// confetti.js – kleine Konfetti-Animation (Canvas) + Glückwunsch-Dialog für neue Bestleistungen

import { confirmDialog } from './ui.js';
import { recordText } from './stats.js';

const COLORS = ['#ff9500', '#0a84ff', '#30c75a', '#af52de', '#26c0d3', '#ff375f', '#ffd60a'];

export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dpr = window.devicePixelRatio || 1;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:600';
  const W = cv.width = Math.round(innerWidth * dpr), H = cv.height = Math.round(innerHeight * dpr);
  document.body.append(cv);
  const ctx = cv.getContext('2d');
  const parts = Array.from({ length: 150 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.25, y: H * 0.6,
    vx: (Math.random() - 0.5) * 20 * dpr, vy: -(9 + Math.random() * 16) * dpr,
    w: (6 + Math.random() * 7) * dpr, h: (4 + Math.random() * 5) * dpr,
    rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }));
  const t0 = performance.now(), DURATION = 2800;
  (function frame(now) {
    const t = now - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, Math.min(1, (DURATION - t) / 700));
    for (const p of parts) {
      p.vy += 0.5 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (t < DURATION) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}

/** Konfetti + Dialog mit den neuen Bestleistungen */
export async function celebrate(records) {
  if (!records.length) return;
  confetti();
  await confirmDialog({
    title: records.length > 1 ? '🎉 Neue Bestleistungen!' : '🎉 Neue Bestleistung!',
    message: records.map(recordText).join('\n'), confirmText: 'Super!', single: true,
  });
}
