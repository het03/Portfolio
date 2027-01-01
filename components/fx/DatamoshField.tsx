"use client";
import React, { useEffect, useRef } from "react";
import { useFx } from "@/lib/fx";
import { fuzzTargets, type FuzzTarget } from "@/lib/fuzz";
import { BLOCK } from "@/lib/trail";
import {
  ENERGY_DECAY,
  RADIUS,
  RECOVER_MS,
  STEP_MS,
  createSprite,
  decode,
  engage,
  motionStrength,
  overlay,
  release,
  type Sprite,
} from "@/lib/mosh";

const makeSurface = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const cssColor = (variable: string) =>
  `hsl(${getComputedStyle(document.documentElement)
    .getPropertyValue(variable)
    .trim()})`;

function buildImageSprite(
  image: HTMLImageElement,
  rect: DOMRect,
  dpr: number,
): Sprite {
  const padCss = Math.round(Math.min(130, Math.max(100, rect.height * 0.5)));
  const pad = padCss * dpr;
  const w = rect.width * dpr;
  const h = rect.height * dpr;
  const cell = Math.round(BLOCK * dpr);
  const cols = Math.ceil((w + pad * 2) / cell);
  const rows = Math.ceil((h + pad * 2) / cell);
  const W = cols * cell;
  const H = rows * cell;

  const paint = (color: string | null) => {
    const canvas = makeSurface(W, H);
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    ctx.drawImage(image, pad, pad, w, h);
    if (color) {
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, W, H);
    }
    return canvas;
  };

  return createSprite(
    {
      cell,
      cols,
      rows,
      pad,
      base: paint(null),
      cyan: paint(cssColor("--neon-cyan")),
      warm: paint(cssColor("--neon-warm")),
    },
    makeSurface,
  );
}

export default function DatamoshField() {
  const ref = useRef<HTMLCanvasElement>(null);
  const fx = useFx();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !fx) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dpr = window.devicePixelRatio || 1;
    const resize = () => {
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.ceil(window.innerWidth * dpr);
      canvas.height = Math.ceil(window.innerHeight * dpr);
    };
    resize();

    const sprites = new WeakMap<FuzzTarget, Sprite>();
    let px = 0;
    let py = 0;
    let inside = false;
    let raf = 0;
    let lastStep = 0;
    let step = 0;
    let lastPx = 0;
    let lastPy = 0;
    let velX = 0; // cursor velocity, device px per decoder step (smoothed)
    let velY = 0;
    let energy = 0; // how much the cursor has been moving lately, 0..1

    const loop = (now: number) => {
      raf = 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const doStep = now - lastStep >= STEP_MS;
      if (doStep) {
        lastStep = now;
        step += 1;
        velX = velX * 0.5 + (px - lastPx) * dpr * 0.5;
        velY = velY * 0.5 + (py - lastPy) * dpr * 0.5;
        lastPx = px;
        lastPy = py;
        energy *= ENERGY_DECAY;
      }
      const strength = motionStrength(energy);

      const frames: { target: FuzzTarget; sprite: Sprite; rect: DOMRect }[] =
        [];
      const idle: FuzzTarget[] = [];
      fuzzTargets.forEach((target) => {
        const rect = target.el.getBoundingClientRect();
        const nearestX = Math.max(rect.left, Math.min(px, rect.right));
        const nearestY = Math.max(rect.top, Math.min(py, rect.bottom));
        const near = Math.hypot(px - nearestX, py - nearestY) < RADIUS * 0.9;
        const image = target.el;
        const imageReady = image.complete && image.naturalWidth > 0;
        let sprite = sprites.get(target);

        if (inside && near && imageReady && (sprite?.mode || strength > 0)) {
          const key = [
            image.currentSrc,
            dpr,
            Math.round(rect.width),
            Math.round(rect.height),
          ].join("|");
          if (!sprite || sprite.key !== key) {
            sprite = buildImageSprite(image, rect, dpr);
            sprite.key = key;
            sprites.set(target, sprite);
          }
          if (sprite.mode === 0) engage(sprite);
          sprite.mode = 1;
          sprite.cx = px;
          sprite.cy = py;
        } else if (sprite && sprite.mode === 1) {
          sprite.mode = 2;
          sprite.recoverStart = now;
        }

        if (sprite && sprite.mode !== 0) frames.push({ target, sprite, rect });
        else idle.push(target);
      });

      idle.forEach((target) => delete target.el.dataset.static);
      let alive = false;
      frames.forEach(({ target, sprite, rect }) => {
        const r =
          sprite.mode === 2
            ? Math.min(1, (now - sprite.recoverStart) / RECOVER_MS)
            : 0;

        const originX = Math.round(rect.left * dpr) - sprite.pad;
        const originY = Math.round(rect.top * dpr) - sprite.pad;
        if (doStep || sprite.dirty || r >= 1) {
          decode(
            sprite,
            originX,
            originY,
            dpr,
            now,
            step,
            r,
            velX,
            velY,
            strength,
          );
        }

        if (
          sprite.moshed === 0 &&
          (sprite.mode === 2 || (sprite.mode === 1 && strength === 0))
        ) {
          release(sprite);
          delete target.el.dataset.static;
          return;
        }
        alive = true;

        target.el.dataset.static = "on";
        overlay(ctx, sprite, originX, originY);
      });

      if (alive) raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (!inside) {
        lastPx = event.clientX;
        lastPy = event.clientY;
      }
      if (inside) {
        energy = Math.min(
          1,
          energy + Math.hypot(event.clientX - px, event.clientY - py) / 120,
        );
      }
      px = event.clientX;
      py = event.clientY;
      inside = true;
      start();
    };
    const onLeave = () => {
      inside = false;
      start();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("blur", onLeave);
    window.addEventListener("resize", resize);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("resize", resize);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      fuzzTargets.forEach((target) => delete target.el.dataset.static);
    };
  }, [fx]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="datamosh-field pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}
