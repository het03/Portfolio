// Page transition: screenshots the screen and datamoshes it away to reveal the next page.
import { readPalette } from "./trail";
import { estimateField, type MotionField } from "./motionfield";
import type { Direction } from "./pagemosh";

const CAPTURE_TIMEOUT = 2500; // ms before giving up on the screenshot
const SKIP = ".mosh-screen, .mosh-transition, nextjs-portal";
const TICK_MS = 25; // base step length, ~40 steps / s
const MIN_TEAR_MS = 400; // the screenshot tears at least this long before erosion
const ERODE_MS = 1600; // the smear travels from one end of the screen to the other
const RATE_FROM = 0.9; // playback speed at the start...
const RATE_TO = 1.4; // ...and after RATE_RAMP_MS
const RATE_RAMP_MS = 400;
const SLOW_STEPS = 6; // steps per phase of the slow bloom
const LOOP_STEPS = 3; // length of the replayed window, in steps
// Capture the new page for real motion vectors (off: the extra screenshot felt slow)
const MEASURE = false;
const SETTLE_MS = 100; // after the new page commits, let it animate in
const MEASURE_TIMEOUT = 800; // give up on the second screenshot after this
const VECTOR_STEP = 0.5; // fraction of a block's vector applied per step

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const clamp01 = (v: number) => clamp(v, 0, 1);

const isClear = (color: string) =>
  color === "rgba(0, 0, 0, 0)" || color === "transparent";

// Rasterise the visible part of the page; null if that fails or is slow
export async function captureScreen(
  scale = Math.min(window.devicePixelRatio || 1, 1.5),
  final = false,
): Promise<HTMLCanvasElement | null> {
  const root0 = document.documentElement;
  if (final) root0.classList.add("capturing");
  try {
    const { domToCanvas } = await import("modern-screenshot");
    const root = document.documentElement;
    const width = root.clientWidth;
    const height = root.clientHeight;
    const body = getComputedStyle(document.body).backgroundColor;
    const html = getComputedStyle(root).backgroundColor;
    const backgroundColor = !isClear(body)
      ? body
      : !isClear(html)
        ? html
        : "#000";

    const shot = domToCanvas(document.body, {
      width,
      height,
      scale,
      backgroundColor,
      style: {
        // modern-screenshot drops the root margins, which would shift the picture 8px
        margin: "0",
        transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)`,
        transformOrigin: "0 0",
      },
      filter: (node) => !(node instanceof Element && node.matches(SKIP)),
      timeout: CAPTURE_TIMEOUT,
    });
    return await Promise.race([
      shot,
      new Promise<null>((resolve) =>
        window.setTimeout(() => resolve(null), CAPTURE_TIMEOUT),
      ),
    ]);
  } catch {
    return null;
  } finally {
    if (final) root0.classList.remove("capturing");
  }
}

type Vec = { dx: number; dy: number };
type Strip = { x: number; w: number; i: number };

function createDecoder(
  overlay: HTMLCanvasElement,
  shot: HTMLCanvasElement,
  dir: Direction,
  resume: boolean,
) {
  const W = shot.width;
  const H = shot.height;
  if (overlay.width !== W) overlay.width = W;
  if (overlay.height !== H) overlay.height = H;
  const ctx = overlay.getContext("2d");
  const snap = document.createElement("canvas");
  snap.width = W;
  snap.height = H;
  const sctx = snap.getContext("2d");
  if (!ctx || !sctx) return null;

  const scale = W / document.documentElement.clientWidth;
  const cell = Math.max(8, Math.round(24 * scale));
  const cols = Math.ceil(W / cell);
  const rows = Math.ceil(H / cell);
  const colors = readPalette();
  const gone = new Uint8Array(cols * rows); // blocks already removed
  const ri = (a: number, b: number) =>
    a + Math.floor(Math.random() * (b - a + 1));

  if (!resume) ctx.drawImage(shot, 0, 0);

  const tint = (x: number, y: number, w: number, h: number, alpha: number) => {
    if (!colors.length) return;
    ctx.fillStyle = `hsl(${colors[ri(0, colors.length - 1)]} / ${alpha})`;
    ctx.fillRect(x, y, w, h);
  };

  let cur: number[] = [];
  const history: number[][] = [];
  const copy = (
    src: CanvasImageSource,
    sx: number,
    sy: number,
    w: number,
    h: number,
    dx: number,
    dy: number,
  ) => {
    ctx.drawImage(src, sx, sy, w, h, dx, dy, w, h);
    cur.push(sx, sy, w, h, dx, dy);
  };

  let field: MotionField | null = null; // measured, once the new page is known
  const makeVec = (): Vec => {
    const vertical = Math.random() < 0.75; // mostly along the scroll direction
    const n = ri(1, 2) * cell * 0.5;
    return vertical
      ? { dx: 0, dy: Math.round(-dir * n) }
      : { dx: Math.round((Math.random() < 0.5 ? -1 : 1) * n), dy: 0 };
  };
  const bank: Vec[] = Array.from({ length: 6 }, makeVec);
  const strips: Strip[] = [];
  const newStrip = (): Strip => ({
    x: ri(0, cols - 1) * cell,
    w: ri(1, 3) * cell,
    i: ri(0, bank.length - 1),
  });
  let stepCount = 0;

  // Bloom: strips keep their vector, in phases, with some jumps
  const bloom = (k: number, lo: number, hi: number) => {
    const want = Math.round((field ? 1 : 2) + (field ? 3 : 6) * k);
    while (strips.length < want) strips.push(newStrip());
    const phase = Math.floor(stepCount / SLOW_STEPS);
    const y0 = lo * cell;
    const h = (hi - lo + 1) * cell;
    for (let n = 0; n < strips.length; n++) {
      if (Math.random() < 0.04) strips[n] = newStrip();
      const s = strips[n];
      const v = bank[(s.i + phase) % bank.length];
      if (v.dx) {
        const r = ri(lo, hi);
        copy(overlay, 0, r * cell, W, cell, v.dx, r * cell);
      } else {
        copy(overlay, s.x, y0, s.w, h, s.x, y0 + v.dy);
      }
    }
  };

  // Measured vectors: each block takes its content from where it matched
  const applyField = (k: number, lo: number, hi: number) => {
    const f = field;
    if (!f || f.count === 0) return;
    const list: number[] = [];
    for (let r = lo; r <= hi; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if ((f.vx[idx] || f.vy[idx]) && !gone[idx]) list.push(idx);
      }
    }
    if (!list.length) return;
    const cap = Math.round(80 + 260 * k);
    const stride = Math.max(1, Math.ceil(list.length / cap));
    const by = Math.max(0, (lo - 3) * cell);
    const bh = Math.min(H, (hi + 4) * cell) - by;
    sctx.clearRect(0, by, W, bh);
    sctx.drawImage(overlay, 0, by, W, bh, 0, by, W, bh);
    for (let n = ri(0, stride - 1); n < list.length; n += stride) {
      const idx = list[n];
      const x = (idx % cols) * cell;
      const y = Math.floor(idx / cols) * cell;
      const sx = clamp(x + Math.round(f.vx[idx] * VECTOR_STEP), 0, W - cell);
      const sy = clamp(y + Math.round(f.vy[idx] * VECTOR_STEP), 0, H - cell);
      copy(snap, sx, sy, cell, cell, x, y);
    }
  };

  // Fresh motion for one step: sideways slabs, bloom, measured vectors
  const synth = (k: number, lo: number, hi: number) => {
    const slabs = Math.round(1 + 5 * k);
    for (let i = 0; i < slabs; i++) {
      const r = ri(lo, hi);
      const h = Math.min(ri(1, 3), hi - r + 1);
      const dx = Math.round(
        (Math.random() < 0.5 ? -1 : 1) *
          ri(1, 1 + Math.round(7 * k)) *
          cell *
          0.5,
      );
      const x = ri(0, Math.floor(cols / 2)) * cell;
      const w = Math.min(W - x, ri(Math.floor(cols / 3), cols) * cell);
      copy(overlay, x, r * cell, w, h * cell, x + dx, r * cell);
    }
    bloom(k, lo, hi);
    applyField(k, lo, hi);
  };

  let mode: "play" | "loop" | "reverse" = "play";
  let modeLeft = ri(7, 11);
  let replayAt = 0;

  const replay = (ops: number[], backwards: boolean) => {
    const n = ops.length / 6;
    for (let i = 0; i < n; i++) {
      const o = (backwards ? n - 1 - i : i) * 6;
      ctx.drawImage(
        overlay,
        ops[o],
        ops[o + 1],
        ops[o + 2],
        ops[o + 3],
        ops[o + 4],
        ops[o + 5],
        ops[o + 2],
        ops[o + 3],
      );
    }
  };

  // One tearing step on rows lo..hi; k is the intensity, 0..1
  const step = (k: number, lo: number, hi: number) => {
    if (hi < lo) return;
    stepCount++;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, lo * cell, W, (hi - lo + 1) * cell);
    ctx.clip();
    if (mode === "play") {
      cur = [];
      synth(k, lo, hi);
      history.push(cur);
      if (history.length > LOOP_STEPS) history.shift();
      if (--modeLeft <= 0 && history.length === LOOP_STEPS) {
        mode = Math.random() < 0.6 ? "loop" : "reverse";
        modeLeft = LOOP_STEPS * 3;
        replayAt = 0;
      }
    } else {
      const ops = history[replayAt % history.length];
      replay(ops, mode === "reverse");
      replayAt++;
      if (--modeLeft <= 0) {
        mode = "play";
        modeLeft = ri(7, 11);
      }
    }
    ctx.restore();

    const blocks = Math.round(1 + 5 * k);
    for (let i = 0; i < blocks; i++) {
      tint(
        ri(0, cols - 1) * cell,
        ri(lo, hi) * cell,
        cell,
        cell,
        0.35 + Math.random() * 0.35,
      );
    }
  };

  // One erosion step; p is 0..1 over the whole sweep
  const erode = (p: number, k: number) => {
    const wake = Math.max(5, Math.round(rows * 0.16));
    const front = dir > 0 ? rows * (1 - p) : rows * p;

    if (dir > 0) {
      const from = Math.floor(front + wake);
      if (from < rows) ctx.clearRect(0, from * cell, W, H - from * cell);
    } else {
      const to = Math.ceil(front - wake);
      if (to > 0) ctx.clearRect(0, 0, W, to * cell);
    }

    const lo =
      dir > 0
        ? clamp(Math.floor(front), 0, rows - 1)
        : clamp(Math.floor(front - wake), 0, rows - 1);
    const hi =
      dir > 0
        ? clamp(Math.ceil(front + wake), 0, rows - 1)
        : clamp(Math.ceil(front), 0, rows - 1);
    if (hi >= lo) {
      const by = lo * cell;
      const bh = (hi - lo + 1) * cell;
      sctx.clearRect(0, by, W, bh);
      sctx.drawImage(overlay, 0, by, W, bh, 0, by, W, bh);
      for (let r = lo; r <= hi; r++) {
        const dist = dir > 0 ? r - front : front - r;
        if (dist <= 0) continue;
        const d = Math.min(1, dist / wake);
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (gone[idx]) continue;
          const x = c * cell;
          const y = r * cell;
          if (Math.random() < 0.08 + 0.5 * d) {
            ctx.clearRect(x, y, cell, cell);
            gone[idx] = 1;
            continue;
          }
          let dy: number;
          let dx: number;
          if (field && (field.vx[idx] || field.vy[idx])) {
            dx = -Math.round(field.vx[idx] * VECTOR_STEP);
            dy = -Math.round(field.vy[idx] * VECTOR_STEP);
          } else {
            dy = Math.round(
              -dir * cell * (0.5 + Math.random() * 1.5) * (1 - d * 0.5),
            );
            dx =
              Math.random() < 0.3
                ? Math.round((Math.random() - 0.5) * cell * 2)
                : 0;
          }
          ctx.clearRect(x, y, cell, cell);
          ctx.drawImage(
            snap,
            clamp(x - dx, 0, W - cell),
            clamp(y - dy, 0, H - cell),
            cell,
            cell,
            x,
            y,
            cell,
            cell,
          );
          if (Math.random() < 0.12) tint(x, y, cell, cell, 0.5);
        }
      }
    }

    if (dir > 0) step(k, 0, Math.floor(front) - 1);
    else step(k, Math.ceil(front), rows - 1);
  };

  return {
    tear: (k: number) => step(k, 0, rows - 1),
    erode,
    clear: () => ctx.clearRect(0, 0, W, H),
    measure: (next: HTMLCanvasElement) => {
      field = estimateField(shot, next, cols, rows, cell, W, H);
      return field ? field.count : 0;
    },
  };
}

// Show the screenshot over the page and datamosh it away once the next page is committed
export function playScreenMosh(
  overlay: HTMLCanvasElement,
  shot: HTMLCanvasElement,
  dir: Direction,
  committed: Promise<void>,
  hooks: {
    measure: () => Promise<HTMLCanvasElement | null>;
    onErode: (ms: number) => void;
    log?: (...args: unknown[]) => void;
    resume?: boolean;
    abort?: { current: (() => void) | null };
  },
): Promise<void> {
  const decoder = createDecoder(overlay, shot, dir, hooks.resume ?? false);
  if (!decoder) return committed;
  overlay.setAttribute("data-active", "");

  return new Promise((resolve) => {
    let ready = false;
    let readyAt = 0;
    let measuring = !MEASURE;
    let measured = !MEASURE;
    void committed.then(() => {
      ready = true;
      readyAt = performance.now();
    });
    const startMeasure = async () => {
      measuring = true;
      const t0 = performance.now();
      try {
        const next = await Promise.race([
          hooks.measure(),
          new Promise<null>((r) =>
            window.setTimeout(() => r(null), MEASURE_TIMEOUT),
          ),
        ]);
        if (next) {
          const blocks = decoder.measure(next);
          hooks.log?.(
            "motion vectors",
            blocks,
            "blocks,",
            Math.round(performance.now() - t0),
            "ms",
          );
        } else {
          hooks.log?.("no second screenshot, synthetic vectors");
        }
      } catch {
        hooks.log?.("measuring failed, synthetic vectors");
      } finally {
        measured = true;
      }
    };

    const start = performance.now();
    let last = 0;
    let eroding = 0;
    let aborted = false;
    if (hooks.abort) {
      hooks.abort.current = () => {
        aborted = true;
      };
    }

    const tick = (now: number) => {
      if (aborted) {
        resolve();
        return;
      }
      if (ready && !measuring && now - readyAt >= SETTLE_MS) {
        void startMeasure();
      }
      if (eroding === 0 && ready && measured && now - start >= MIN_TEAR_MS) {
        eroding = now;
        hooks.onErode(ERODE_MS);
      }
      if (eroding && now - eroding >= ERODE_MS) {
        decoder.clear();
        resolve();
        return;
      }
      requestAnimationFrame(tick);

      const rate = eroding
        ? 1
        : RATE_FROM +
          (RATE_TO - RATE_FROM) * clamp01((now - start) / RATE_RAMP_MS);
      if (now - last < TICK_MS / rate) return;
      last = now;

      if (eroding === 0) {
        decoder.tear(0.7 * clamp01((now - start) / 500));
      } else {
        const p = clamp01((now - eroding) / ERODE_MS);
        decoder.erode(p, 0.45 * (1 - p));
      }
    };
    requestAnimationFrame(tick);
  });
}
