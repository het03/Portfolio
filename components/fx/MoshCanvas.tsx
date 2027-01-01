"use client";
// Cursor trail: a canvas that smears blocks around the cursor, then fades (engine: lib/trail.ts).
import React, { useEffect, useRef } from "react";
import { useFx } from "@/lib/fx";
import { ENERGY_DECAY, MOTION_MIN, STEP_MS, motionStrength } from "@/lib/mosh";
import { TRAIL_SCALE, createTrail, readPalette } from "@/lib/trail";

export default function MoshCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const fx = useFx();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !fx) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const trail = createTrail(canvas);
    if (!trail) return;

    let colors: string[] = [];
    let colorsAt = -Infinity;

    let px = trail.width / 2;
    let py = trail.height / 2;
    let lastPx = px;
    let lastPy = py;
    let velX = 0;
    let velY = 0;
    let energy = 0;
    const onMove = (event: PointerEvent) => {
      const nx = event.clientX * TRAIL_SCALE;
      const ny = event.clientY * TRAIL_SCALE;
      energy = Math.min(1, energy + Math.hypot(nx - px, ny - py) / 60);
      px = nx;
      py = ny;
    };

    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || now - last < STEP_MS) return;
      last = now;
      if (now - colorsAt > 1000) {
        colorsAt = now;
        colors = readPalette();
      }

      velX = velX * 0.5 + (px - lastPx) * 0.5;
      velY = velY * 0.5 + (py - lastPy) * 0.5;
      lastPx = px;
      lastPy = py;

      const strength = motionStrength(energy);
      if (strength > 0) trail.decode(px, py, velX, velY, strength, now);

      if (energy >= MOTION_MIN) trail.stamp(px, py, energy, colors);

      trail.fade();

      energy *= ENERGY_DECAY;
    };
    raf = requestAnimationFrame(tick);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", trail.resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", trail.resize);
      trail.clear();
    };
  }, [fx]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="mosh-canvas pointer-events-none fixed inset-0 z-0 h-full w-full opacity-70"
    />
  );
}
