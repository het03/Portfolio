// Canvas 2D datamosh engine for text: a feedback decoder that smears blocks along motion vectors.

export const RADIUS = 130; // CSS px, the cursor's radius of influence
export const STEP_MS = 15; // ms per decoder step
export const RECOVER_MS = 370; // fade back to clean after the cursor leaves
// Cursor motion energy (0..1): jumps on move, decays per step, text heals below MOTION_MIN.
export const MOTION_MIN = 0.05;
export const ENERGY_DECAY = 0.93;
export const motionStrength = (energy: number) =>
  energy < MOTION_MIN ? 0 : Math.min(1, energy / 0.4);
const TICK_MS = 90; // ms between random vector re-rolls
const HEAL = 0.05; // chance per step that a block behind the cursor turns clean
const DRAG = 1.5; // how strongly the cursor's velocity drags the text

type Surface = HTMLCanvasElement;
type Context = CanvasRenderingContext2D;

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Sprite {
  key: string;
  cell: number; // block size, device px
  cols: number;
  rows: number;
  pad: number; // padding around the text box, device px
  W: number;
  H: number;
  base: Surface;
  cyan: Surface;
  warm: Surface;
  buf: Surface;
  snap: Surface;
  bctx: Context;
  sctx: Context;
  inMask: Uint8Array;
  flags: Uint8Array;
  srcX: Int32Array;
  srcY: Int32Array;
  moshed: number;
  last: Box | null;
  draw: Box | null;
  mode: 0 | 1 | 2;
  recoverStart: number;
  cx: number; // latest cursor position, CSS px
  cy: number;
  dcx: number;
  dcy: number;
  dirty: boolean;
}

type MakeSurface = (width: number, height: number) => Surface;

export function createSprite(
  parts: {
    cell: number;
    cols: number;
    rows: number;
    pad: number;
    base: Surface;
    cyan: Surface;
    warm: Surface;
  },
  make: MakeSurface,
): Sprite {
  const { cell, cols, rows } = parts;
  const W = cols * cell;
  const H = rows * cell;
  const buf = make(W, H);
  const snap = make(W, H);
  const bctx = buf.getContext("2d") as Context;
  const sctx = snap.getContext("2d") as Context;
  const count = cols * rows;
  return {
    key: "",
    ...parts,
    W,
    H,
    buf,
    snap,
    bctx,
    sctx,
    inMask: new Uint8Array(count),
    flags: new Uint8Array(count),
    srcX: new Int32Array(count),
    srcY: new Int32Array(count),
    moshed: 0,
    last: null,
    draw: null,
    mode: 0,
    recoverStart: 0,
    cx: 0,
    cy: 0,
    dcx: 0,
    dcy: 0,
    dirty: false,
  };
}

// Deterministic hash -> [0, 1), so each block keeps a stable random value.
export function hash(x: number, y: number, z: number) {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const quantise = (v: number, q: number) => Math.round(v / q) * q;

export function engage(s: Sprite) {
  s.bctx.clearRect(0, 0, s.W, s.H);
  s.bctx.drawImage(s.base, 0, 0);
  s.inMask.fill(0);
  s.flags.fill(0);
  s.moshed = 0;
  s.last = null;
  s.draw = null;
  s.dirty = true;
}

export function release(s: Sprite) {
  s.mode = 0;
  s.inMask.fill(0);
  s.flags.fill(0);
  s.moshed = 0;
  s.last = null;
  s.draw = null;
  s.dirty = false;
}

/** Motion vector of one block (shared with the trail), snapped to a coarse pixel lattice. */
export function blockVector(
  out: { x: number; y: number },
  gx: number,
  gy: number,
  now: number,
  weight: number,
  ux: number,
  uy: number,
  velX: number,
  velY: number,
  cell: number,
  calm: number,
) {
  const tick = Math.floor(now / TICK_MS);
  const maxMv = cell * 1.2;
  // Snap to about quarter-block steps; small vectors round to zero and freeze the block.
  const q = Math.max(2, Math.round(cell / 4));
  const random = hash(gx >> 1, gy >> 1, tick * 7 + 3) * 2 - 1;
  const phase = hash(gx, gy, 5) * 6.283;
  const k = random * 0.9 + Math.sin(now / 230 + phase) * 0.6;
  const pull = k * cell * 0.3 * (0.3 + weight);
  const dragX = clamp(velX * DRAG * weight, -maxMv, maxMv);
  const dragY = clamp(velY * DRAG * weight, -maxMv, maxMv);
  out.x = quantise(
    (ux * pull + dragX + (hash(gx, gy, tick + 11) - 0.5) * cell * 0.3) * calm,
    q,
  );
  out.y = quantise(
    (uy * pull * 0.7 + dragY + (hash(gx, gy, tick + 13) - 0.5) * cell * 0.15) *
      calm,
    q,
  );
}

/** One decoder step: move blocks under the cursor along their vectors, heal the wake behind it. */
export function decode(
  s: Sprite,
  originX: number,
  originY: number,
  dpr: number,
  now: number,
  step: number,
  r: number,
  velX: number,
  velY: number,
  strength: number,
) {
  const { cell, cols, rows, W, H, base, cyan, warm, buf, snap, bctx, sctx } = s;
  const { inMask, flags, srcX, srcY } = s;
  const half = cell / 2;
  s.dcx = s.cx;
  s.dcy = s.cy;
  s.dirty = false;

  const cxD = s.dcx * dpr;
  const cyD = s.dcy * dpr;
  const radius = RADIUS * dpr;

  const circle: Box = {
    x0: clamp(Math.floor((cxD - radius - originX) / cell), 0, cols - 1),
    x1: clamp(Math.floor((cxD + radius - originX) / cell), 0, cols - 1),
    y0: clamp(Math.floor((cyD - radius - originY) / cell), 0, rows - 1),
    y1: clamp(Math.floor((cyD + radius - originY) / cell), 0, rows - 1),
  };
  const area: Box = s.last
    ? {
        x0: Math.min(circle.x0, s.last.x0),
        x1: Math.max(circle.x1, s.last.x1),
        y0: Math.min(circle.y0, s.last.y0),
        y1: Math.max(circle.y1, s.last.y1),
      }
    : circle;

  const bx = area.x0 * cell;
  const by = area.y0 * cell;
  const bw = (area.x1 - area.x0 + 1) * cell;
  const bh = (area.y1 - area.y0 + 1) * cell;
  sctx.clearRect(bx, by, bw, bh);
  sctx.drawImage(buf, bx, by, bw, bh, bx, by, bw, bh);

  const tick = Math.floor(now / TICK_MS);
  const calm = (1 - r) * strength;
  const heal = HEAL + (1 - HEAL) * Math.max(r, 0.5 * (1 - strength));
  const vec = { x: 0, y: 0 };
  let moshed = 0;
  let x0 = cols;
  let x1 = -1;
  let y0 = rows;
  let y1 = -1;

  for (let gy = area.y0; gy <= area.y1; gy++) {
    for (let gx = area.x0; gx <= area.x1; gx++) {
      const idx = gy * cols + gx;
      const sx = gx * cell;
      const sy = gy * cell;
      const dx = cxD - (originX + sx + half);
      const dy = cyD - (originY + sy + half);
      const distance = Math.hypot(dx, dy);

      if (distance > radius || r >= 1 || strength === 0) {
        if (!inMask[idx]) continue;
        if (hash(gx, gy, step * 3 + 1) < heal) {
          inMask[idx] = 0;
          flags[idx] = 0;
          bctx.clearRect(sx, sy, cell, cell);
          bctx.drawImage(base, sx, sy, cell, cell, sx, sy, cell, cell);
          continue;
        }
      } else {
        inMask[idx] = 1;

        const weight = 1 - distance / radius;

        const rim = (1 - weight) * (1 - weight);
        const fresh = 0.09 + 0.3 * rim;
        const refresh = fresh + (1 - fresh) * r;
        if (hash(gx, gy, step * 3 + 1) < refresh) {
          const pick = hash(gx, gy, step * 3 + 2);
          const tint = 0.28 * calm;
          const source =
            pick < 1 - tint ? base : pick < 1 - tint / 2 ? cyan : warm;
          bctx.clearRect(sx, sy, cell, cell);
          bctx.drawImage(source, sx, sy, cell, cell, sx, sy, cell, cell);
          flags[idx] = 0;
        } else {
          const ux = distance ? dx / distance : 0;
          const uy = distance ? dy / distance : 0;
          blockVector(vec, gx, gy, now, weight, ux, uy, velX, velY, cell, calm);
          if (vec.x === 0 && vec.y === 0) {
            flags[idx] = 0;
          } else {
            const fromX = clamp(sx - vec.x, 0, W - cell);
            const fromY = clamp(sy - vec.y, 0, H - cell);
            bctx.clearRect(sx, sy, cell, cell);
            bctx.drawImage(snap, fromX, fromY, cell, cell, sx, sy, cell, cell);
            srcX[idx] = fromX;
            srcY[idx] = fromY;
            flags[idx] =
              Math.abs(vec.x) + Math.abs(vec.y) >= cell * 0.2 &&
              hash(gx, gy, tick + 19) < 0.3
                ? 1
                : 0;
          }
        }
      }

      moshed++;
      if (gx < x0) x0 = gx;
      if (gx > x1) x1 = gx;
      if (gy < y0) y0 = gy;
      if (gy > y1) y1 = gy;
    }
  }

  s.moshed = moshed;
  s.last = moshed ? { x0, x1, y0, y1 } : null;
  s.draw = area;
}

/** Paint the whole decoded text, with chromatic ghosts under dragged blocks. */
export function overlay(
  ctx: Context,
  s: Sprite,
  originX: number,
  originY: number,
) {
  const d = s.draw;
  if (!d) return;
  const { cell, cols, buf, cyan, warm, inMask, flags, srcX, srcY } = s;
  const half = cell / 2;
  ctx.globalAlpha = 0.6;
  for (let gy = d.y0; gy <= d.y1; gy++) {
    for (let gx = d.x0; gx <= d.x1; gx++) {
      const idx = gy * cols + gx;
      if (!inMask[idx] || !flags[idx]) continue;
      const x = originX + gx * cell;
      const y = originY + gy * cell;
      ctx.drawImage(
        cyan,
        srcX[idx],
        srcY[idx],
        cell,
        cell,
        x - half,
        y,
        cell,
        cell,
      );
      ctx.drawImage(
        warm,
        srcX[idx],
        srcY[idx],
        cell,
        cell,
        x + half,
        y,
        cell,
        cell,
      );
    }
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(buf, originX, originY);
}
