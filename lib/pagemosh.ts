import { STEP_MS } from "./mosh";
import { createTrail, readPalette } from "./trail";

// Datamosh page transition: SVG screen-tear filter plus a sweeping block overlay.
export type Direction = 1 | -1; // 1 = forward (next page), -1 = back

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const DISPLACE = 220; // peak horizontal tear, px
const SPLIT = 24; // peak red / blue channel split, px
const FILTER_STEP_MS = 66; // ms between tear re-rolls

/** Screen filter needs SVG filters inside backdrop-filter (Chromium only). */
export function canFilterScreen() {
  return (
    typeof CSS !== "undefined" &&
    CSS.supports("backdrop-filter", "url(#mosh-screen)") &&
    /Chrome\//.test(navigator.userAgent)
  );
}

interface FilterParts {
  map: HTMLElement | null;
  disp: HTMLElement | null;
  r: HTMLElement | null;
  b: HTMLElement | null;
}

const filterParts = (id: string): FilterParts => ({
  map: document.getElementById(`${id}-map`),
  disp: document.getElementById(`${id}-disp`),
  r: document.getElementById(`${id}-r`),
  b: document.getElementById(`${id}-b`),
});

function applyFilter(
  parts: FilterParts,
  strength: number,
  dir: Direction,
  seed: number | null,
) {
  parts.disp?.setAttribute("scale", String(Math.round(strength * DISPLACE)));
  const split = Math.round(strength * SPLIT * dir);
  parts.r?.setAttribute("dx", String(split));
  parts.b?.setAttribute("dx", String(-split));
  if (seed !== null) parts.map?.setAttribute("seed", String(seed));
}

/** Switch the screen filter on; ramp() eases its strength (0..1), stop() switches it off. */
export function createScreenMosh(dir: Direction) {
  const parts = filterParts("mosh-screen");
  const screen = document.querySelector<HTMLElement>(".mosh-screen");
  let level = 0;
  let stopped = false;
  let raf = 0;
  const t0 = performance.now();
  let lastStep = -1;

  const loop = (now: number) => {
    if (stopped) return;
    const step = Math.floor((now - t0) / FILTER_STEP_MS);
    if (step !== lastStep) {
      lastStep = step;
      applyFilter(parts, level, dir, ((step * 7) % 1000) + 1);
    }
    raf = requestAnimationFrame(loop);
  };
  applyFilter(parts, 0, dir, 1);
  screen?.setAttribute("data-active", "");
  raf = requestAnimationFrame(loop);

  return {
    set(value: number) {
      level = clamp01(value);
    },
    ramp(to: number, ms: number) {
      return new Promise<void>((resolve) => {
        const from = level;
        const start = performance.now();
        const tick = (now: number) => {
          if (stopped) return resolve();
          const p = clamp01((now - start) / ms);
          level = from + (to - from) * smoothstep(0, 1, p);
          if (p < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      applyFilter(parts, 0, dir, null);
      screen?.removeAttribute("data-active");
    },
  };
}

/** Block overlay: virtual cursors sweep in the travel direction, smearing accent blocks. */
export function playOverlay(
  canvas: HTMLCanvasElement,
  dir: Direction,
  ms: number,
): Promise<void> {
  const trail = createTrail(canvas, 170);
  if (!trail) return Promise.resolve();
  const colors = readPalette();
  const count = Math.max(4, Math.ceil(window.innerWidth / 240));

  return new Promise((resolve) => {
    const start = performance.now();
    let last = 0;
    const tick = (now: number) => {
      const p = (now - start) / ms;
      if (p >= 1) {
        trail.clear();
        resolve();
        return;
      }
      requestAnimationFrame(tick);
      if (now - last < STEP_MS) return;
      last = now;

      if (p < 0.85) {
        // Forward travel moves content up, so the front sweeps bottom to top.
        const front = clamp01(dir > 0 ? 1 - p / 0.85 : p / 0.85);
        const py = front * trail.height;
        for (let i = 0; i < count; i++) {
          const px =
            ((i + 0.5 + 0.35 * Math.sin(i * 1.7 + p * 9)) * trail.width) /
            count;
          trail.decode(px, py, 0, -dir * 10, 1, now);
          trail.stamp(px, py, 1, colors, 2);
        }
      }
      trail.fade();
      if (p >= 0.85) trail.fade();
    };
    requestAnimationFrame(tick);
  });
}
