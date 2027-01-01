// Block motion estimation between two screens (video-encoder style) for the page transition.
export interface MotionField {
  cols: number;
  rows: number;
  // per-block match offset, overlay px
  vx: Int16Array;
  vy: Int16Array;
  count: number;
}

const BLOCK = 4; // block size in the low-res copies, px
const RANGE = 8; // search range, low-res px
const MIN_DETAIL = 120; // blocks flatter than this keep a zero vector
const LAMBDA = 4; // cost per px of vector length, ties go to the shorter one

function luma(
  src: HTMLCanvasElement,
  cols: number,
  rows: number,
  gridW: number,
  gridH: number,
): Uint8Array | null {
  const w = cols * BLOCK;
  const h = rows * BLOCK;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, 0, 0, gridW, gridH);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    out[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  }
  return out;
}

/** Find each new-screen block's best match in the old screen; offsets are its motion vectors. */
export function estimateField(
  prev: HTMLCanvasElement,
  next: HTMLCanvasElement,
  cols: number,
  rows: number,
  cell: number,
  width: number,
  height: number,
): MotionField | null {
  try {
    const gridW = (width / cell) * BLOCK;
    const gridH = (height / cell) * BLOCK;
    const a = luma(prev, cols, rows, gridW, gridH);
    const b = luma(next, cols, rows, gridW, gridH);
    if (!a || !b) return null;

    const lw = cols * BLOCK;
    const lh = rows * BLOCK;
    const vx = new Int16Array(cols * rows);
    const vy = new Int16Array(cols * rows);
    let count = 0;

    const sad = (
      bx: number,
      by: number,
      ax: number,
      ay: number,
      limit: number,
    ) => {
      let sum = 0;
      for (let y = 0; y < BLOCK; y++) {
        const bi = (by + y) * lw + bx;
        const ai = (ay + y) * lw + ax;
        for (let x = 0; x < BLOCK; x++) {
          const d = b[bi + x] - a[ai + x];
          sum += d < 0 ? -d : d;
        }
        if (sum >= limit) return sum;
      }
      return sum;
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = c * BLOCK;
        const by = r * BLOCK;

        let total = 0;
        for (let y = 0; y < BLOCK; y++) {
          for (let x = 0; x < BLOCK; x++) total += b[(by + y) * lw + bx + x];
        }
        const mean = total / (BLOCK * BLOCK);
        let detail = 0;
        for (let y = 0; y < BLOCK; y++) {
          for (let x = 0; x < BLOCK; x++) {
            detail += Math.abs(b[(by + y) * lw + bx + x] - mean);
          }
        }
        if (detail < MIN_DETAIL) continue;

        let best = sad(bx, by, bx, by, Infinity);
        let bestX = 0;
        let bestY = 0;
        for (let dy = -RANGE; dy <= RANGE; dy++) {
          const ay = by + dy;
          if (ay < 0 || ay + BLOCK > lh) continue;
          for (let dx = -RANGE; dx <= RANGE; dx++) {
            if (dx === 0 && dy === 0) continue;
            const ax = bx + dx;
            if (ax < 0 || ax + BLOCK > lw) continue;
            const penalty = LAMBDA * (Math.abs(dx) + Math.abs(dy));
            if (penalty >= best) continue;
            const cost = sad(bx, by, ax, ay, best - penalty) + penalty;
            if (cost < best) {
              best = cost;
              bestX = dx;
              bestY = dy;
            }
          }
        }
        if (bestX !== 0 || bestY !== 0) {
          const idx = r * cols + c;
          vx[idx] = Math.round((bestX * cell) / BLOCK);
          vy[idx] = Math.round((bestY * cell) / BLOCK);
          count++;
        }
      }
    }
    return { cols, rows, vx, vy, count };
  } catch {
    return null;
  }
}
