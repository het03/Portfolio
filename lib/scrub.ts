import { readPalette } from "./trail";

// Scroll-scrubbed tear: bands of a page screenshot slide sideways in proportion to progress p (0..1).
const MAX_SHIFT = 0.07; // widest band shift at p = 1, share of width

export interface Scrub {
  to: (p: number) => void;
  freeze: () => void;
  dispose: () => void;
}

export function createScrub(
  overlay: HTMLCanvasElement,
  shot: HTMLCanvasElement,
  onHidden: () => void,
): Scrub | null {
  const W = shot.width;
  const H = shot.height;
  const ctx = overlay.getContext("2d");
  if (!ctx) return null;

  const scale = W / document.documentElement.clientWidth;
  const cell = Math.max(8, Math.round(24 * scale));
  const colors = readPalette();
  const rand = (a: number, b: number) => a + Math.random() * (b - a);

  const bands: { y: number; h: number; s: number }[] = [];
  for (let y = 0; y < H;) {
    const h = cell * Math.ceil(rand(0.5, 3));
    bands.push({
      y,
      h: Math.min(h, H - y),
      s:
        Math.random() < 0.35
          ? 0
          : (Math.random() < 0.5 ? -1 : 1) * rand(0.35, 1),
    });
    y += h;
  }
  const blocks = Array.from({ length: 24 }, () => ({
    x: Math.floor(rand(0, W / cell)) * cell,
    y: Math.floor(rand(0, H / cell)) * cell,
    at: rand(0.1, 0.9),
    c: colors.length ? colors[Math.floor(rand(0, colors.length))] : "",
  }));

  let cur = 0;
  let target = 0;
  let raf = 0;
  let shown = false;
  let done = false;

  const render = (p: number) => {
    ctx.clearRect(0, 0, W, H);
    const k = Math.pow(p, 1.4);
    for (const b of bands) {
      const dx = Math.round(b.s * k * MAX_SHIFT * W);
      ctx.drawImage(shot, 0, b.y, W, b.h, dx, b.y, W, b.h);
    }
    for (const b of blocks) {
      if (!b.c || p < b.at) continue;
      ctx.fillStyle = `hsl(${b.c} / ${0.3 + 0.35 * p})`;
      ctx.fillRect(b.x, b.y, cell, cell);
    }
  };

  const hide = () => {
    shown = false;
    ctx.clearRect(0, 0, W, H);
    overlay.removeAttribute("data-active");
  };

  const loop = () => {
    raf = 0;
    if (done) return;
    // Tears up quickly, heals a little slower.
    cur += (target - cur) * (target > cur ? 0.4 : 0.12);
    if (Math.abs(target - cur) < 0.004) cur = target;
    render(cur);
    if (cur !== target) {
      raf = requestAnimationFrame(loop);
    } else if (cur === 0) {
      done = true;
      hide();
      onHidden();
    }
  };

  return {
    to(p) {
      if (done) return;
      target = Math.max(0, Math.min(1, p));
      if (!shown && target > 0) {
        if (overlay.width !== W) overlay.width = W;
        if (overlay.height !== H) overlay.height = H;
        overlay.setAttribute("data-active", "");
        shown = true;
      }
      if (!raf) raf = requestAnimationFrame(loop);
    },
    freeze() {
      done = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      cur = 1;
      render(1);
    },
    dispose() {
      done = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (shown) hide();
    },
  };
}
