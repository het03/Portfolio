import { RADIUS, blockVector } from "./mosh";

// Block-copy trail on a low-res canvas that is its own previous frame (cursor trail and page transition).
const PALETTE = ["--neon-cyan", "--neon-warm", "--hazard", "--primary"];
export const BLOCK = 24; // block size in CSS px
export const TRAIL_SCALE = 0.5; // canvas resolution relative to CSS px
const FADE = 0.14; // alpha removed every FADE_EVERY steps
const FADE_EVERY = 4; // steps between fades (8-bit alpha stalls on tiny fades)

export function readPalette(): string[] {
  const style = getComputedStyle(document.documentElement);
  return PALETTE.map((name) => style.getPropertyValue(name).trim());
}

export function createTrail(canvas: HTMLCanvasElement, radiusCss = RADIUS) {
  const ctx = canvas.getContext("2d");
  const snapCanvas = document.createElement("canvas");
  const snapCtx = snapCanvas.getContext("2d");
  if (!ctx || !snapCtx) return null;

  const B = Math.round(BLOCK * TRAIL_SCALE); // block size in canvas px
  const radius = radiusCss * TRAIL_SCALE;
  const snap = (value: number) => Math.round(value / B) * B;
  const vec = { x: 0, y: 0 };
  let w = 0;
  let h = 0;
  let count = 0;

  const resize = () => {
    w = Math.ceil(window.innerWidth * TRAIL_SCALE);
    h = Math.ceil(window.innerHeight * TRAIL_SCALE);
    canvas.width = w;
    canvas.height = h;
    snapCanvas.width = w;
    snapCanvas.height = h;
  };
  resize();

  /** Copy the blocks around (px, py) from the previous frame along their vectors. */
  const decode = (
    px: number,
    py: number,
    velX: number,
    velY: number,
    strength: number,
    now: number,
  ) => {
    const x0 = Math.max(0, Math.floor((px - radius) / B));
    const x1 = Math.min(Math.floor((w - 1) / B), Math.floor((px + radius) / B));
    const y0 = Math.max(0, Math.floor((py - radius) / B));
    const y1 = Math.min(Math.floor((h - 1) / B), Math.floor((py + radius) / B));
    if (x1 < x0 || y1 < y0) return;

    const bx = x0 * B;
    const by = y0 * B;
    const bw = Math.min(w - bx, (x1 - x0 + 1) * B);
    const bh = Math.min(h - by, (y1 - y0 + 1) * B);
    snapCtx.clearRect(bx, by, bw, bh);
    snapCtx.drawImage(canvas, bx, by, bw, bh, bx, by, bw, bh);
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const sx = gx * B;
        const sy = gy * B;
        if (sx + B > w || sy + B > h) continue;
        const dx = px - (sx + B / 2);
        const dy = py - (sy + B / 2);
        const distance = Math.hypot(dx, dy);
        if (distance > radius) continue;
        blockVector(
          vec,
          gx,
          gy,
          now,
          1 - distance / radius,
          distance ? dx / distance : 0,
          distance ? dy / distance : 0,
          velX,
          velY,
          B,
          strength,
        );
        if (vec.x === 0 && vec.y === 0) continue;
        const fromX = Math.max(0, Math.min(w - B, sx - vec.x));
        const fromY = Math.max(0, Math.min(h - B, sy - vec.y));
        ctx.clearRect(sx, sy, B, B);
        ctx.drawImage(snapCanvas, fromX, fromY, B, B, sx, sy, B, B);
      }
    }
  };

  const stamp = (
    px: number,
    py: number,
    energy: number,
    colors: string[],
    blocks = 2,
  ) => {
    if (!colors.length) return;
    for (let i = 0; i < blocks; i++) {
      const color = colors[Math.floor(Math.random() * colors.length)];
      ctx.fillStyle = `hsl(${color} / ${0.3 + energy * 0.35})`;
      ctx.fillRect(
        Math.max(
          0,
          Math.min(w - B, snap(px + (Math.random() * 2 - 1) * B * 2)),
        ),
        Math.max(
          0,
          Math.min(h - B, snap(py + (Math.random() * 2 - 1) * B * 2)),
        ),
        B,
        B,
      );
    }
  };

  /** Call once per step; removes a chunk of alpha every FADE_EVERY steps. */
  const fade = () => {
    count += 1;
    if (count % FADE_EVERY !== 0) return;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = `rgba(0,0,0,${FADE})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  };

  const clear = () => ctx.clearRect(0, 0, canvas.width, canvas.height);

  return {
    resize,
    decode,
    stamp,
    fade,
    clear,
    get width() {
      return w;
    },
    get height() {
      return h;
    },
    block: B,
  };
}
