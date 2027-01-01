// Tesseract (4D hypercube): 16 vertices, 32 edges, rotated in 4D and projected to 2D.
export type Vec4 = [number, number, number, number];

export const vertices: Vec4[] = Array.from({ length: 16 }, (_, i) => [
  i & 1 ? 1 : -1,
  i & 2 ? 1 : -1,
  i & 4 ? 1 : -1,
  i & 8 ? 1 : -1,
]);

export const edges: [number, number][] = [];
for (let a = 0; a < 16; a++) {
  for (let bit = 1; bit < 16; bit <<= 1) {
    if (!(a & bit)) edges.push([a, a | bit]);
  }
}

/** Rotation speeds in radians per second, for the three planes that mix an axis with W. */
export const SPEEDS = { xw: 0.15, yw: 0.11, zw: 0.08 };

const DW = 4; // eye distance along W
const DZ = 3; // eye distance along Z

function rotate(v: Vec4, angle: number, i: number, j: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const a = v[i];
  const b = v[j];
  v[i] = c * a - s * b;
  v[j] = s * a + c * b;
}

export interface Projected {
  x: number; // about -1..1 before fitting
  y: number;
  /** 0 (far) .. 1 (near), for shading */
  near: number;
}

/** Projected vertices at time t (seconds); tiltX/tiltY in -1..1 lean the shape. */
export function project(t: number, tiltX = 0, tiltY = 0): Projected[] {
  return vertices.map((base) => {
    const v: Vec4 = [base[0], base[1], base[2], base[3]];
    rotate(v, t * SPEEDS.xw, 0, 3); // XW
    rotate(v, t * SPEEDS.yw, 1, 3); // YW
    rotate(v, t * SPEEDS.zw, 2, 3); // ZW
    rotate(v, 0.5 + t * 0.03 + tiltX * 0.4, 0, 1); // XY
    rotate(v, 0.35 + tiltY * 0.4, 0, 2); // XZ
    const k = 1 / (DW - v[3]);
    const x = v[0] * k;
    const y = v[1] * k;
    const z = v[2] * k;
    const s = 1 / (DZ - z);
    return {
      x: x * s * 3,
      y: y * s * 3,
      near: Math.min(1, Math.max(0, 0.5 + z * 0.9)),
    };
  });
}

/** Largest distance from the centre the shape ever reaches, for fitting it. */
export function maxExtent(): number {
  let m = 0;
  for (let t = 0; t < 90; t += 0.7) {
    for (const tx of [-1, 0, 1]) {
      for (const ty of [-1, 0, 1]) {
        for (const p of project(t, tx, ty)) {
          m = Math.max(m, Math.abs(p.x), Math.abs(p.y));
        }
      }
    }
  }
  return m;
}
