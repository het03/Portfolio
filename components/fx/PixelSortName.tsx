"use client";
// Cover name with a pixel-sort look: the cursor stretches letter columns into streaks that pull back.
import React, { useEffect, useRef } from "react";
import { useFx } from "@/lib/fx";

const STRIP = 3; // css px per column
const STRETCH = 2.2; // the longest streak, as a multiple of the letter height
const DECAY = 0.93; // how fast a streak pulls back up (per frame)
const INTRO_MS = 1700; // the name melts in over this long
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export default function PixelSortName({ text }: { text: string }) {
  const fx = useFx();
  const root = useRef<HTMLHeadingElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const h1 = root.current;
    const span = label.current;
    const canvas = canvasRef.current;
    if (!h1 || !span || !canvas || !fx) return;
    const ctx = canvas.getContext("2d");
    const src = document.createElement("canvas");
    const sctx = src.getContext("2d");
    if (!ctx || !sctx) return;

    let dpr = 1;
    let cw = 0;
    let ch = 0;
    let gy0 = 0; // top and bottom of the letters, in canvas px
    let gy1 = 0;
    let sw = 1; // column width, canvas px
    let strips = 0;
    let energy = new Float32Array(0);
    let noise = new Float32Array(0);
    let raf = 0;
    let ready = false;
    let introStart = 0;
    let cx = -9999;
    let cy = -9999;
    let drive = 0; // how much the cursor has been moving, 0..1
    let reg = 0; // -1..1 from the cursor's horizontal position
    let regDrawn = 0;
    let boxH = 0;
    let pad = 0;

    const renderSource = () => {
      const cs = getComputedStyle(span);
      const rootStyle = getComputedStyle(document.documentElement);
      const color = (name: string) =>
        `hsl(${rootStyle.getPropertyValue(name).trim()})`;
      const fontPx = parseFloat(cs.fontSize) * dpr;

      sctx.clearRect(0, 0, cw, ch);
      sctx.font = `${cs.fontWeight} ${fontPx}px ${cs.fontFamily}`;
      sctx.textAlign = "center";
      sctx.textBaseline = "alphabetic";
      if ("letterSpacing" in sctx) {
        (
          sctx as CanvasRenderingContext2D & { letterSpacing: string }
        ).letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * dpr}px`;
      }
      const m = sctx.measureText(text);
      const asc = m.actualBoundingBoxAscent;
      const desc = m.actualBoundingBoxDescent;
      const baseline = (pad + boxH / 2) * dpr + (asc - desc) / 2;
      gy0 = baseline - asc;
      gy1 = baseline + desc;

      const x = cw / 2;
      const offset =
        (0.012 + Math.abs(reg) * 0.03) * fontPx * Math.sign(reg || 1);
      sctx.globalAlpha = 0.85;
      sctx.fillStyle = color("--neon-cyan");
      sctx.fillText(text, x - Math.abs(offset), baseline);
      sctx.fillStyle = color("--neon-warm");
      sctx.fillText(text, x + Math.abs(offset), baseline);
      sctx.globalAlpha = 1;
      sctx.fillStyle = color("--foreground");
      sctx.fillText(text, x, baseline);
      regDrawn = reg;
    };

    const build = () => {
      const box = h1.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      boxH = box.height;
      pad = boxH * 0.12;
      const tail = boxH * 1.4;
      const cssW = box.width + pad * 2;
      const cssH = boxH + pad + tail;
      canvas.style.left = `${-pad}px`;
      canvas.style.top = `${-pad}px`;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      cw = Math.round(cssW * dpr);
      ch = Math.round(cssH * dpr);
      canvas.width = cw;
      canvas.height = ch;
      src.width = cw;
      src.height = ch;
      sw = Math.max(2, Math.round(STRIP * dpr));
      strips = Math.ceil(cw / sw);
      energy = new Float32Array(strips);
      noise = Float32Array.from(
        { length: strips },
        () => 0.35 + Math.random() * 0.65,
      );
      renderSource();
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = false; // crisp, blocky streaks
      const gh = gy1 - gy0;
      let run = -1; // start of a run of untouched columns
      const flush = (end: number) => {
        if (run < 0) return;
        ctx.drawImage(
          src,
          run * sw,
          0,
          (end - run) * sw,
          ch,
          run * sw,
          0,
          (end - run) * sw,
          ch,
        );
        run = -1;
      };
      for (let i = 0; i < strips; i++) {
        if (energy[i] <= 0.015) {
          if (run < 0) run = i;
          continue;
        }
        flush(i);
        const k =
          energy[i] *
          noise[i] *
          (1 + 0.18 * Math.sin(t * 0.005 + i * 0.7)) *
          STRETCH;
        ctx.drawImage(src, i * sw, gy0, sw, gh, i * sw, gy0, sw, gh * (1 + k));
      }
      flush(strips);
      ctx.globalCompositeOperation = "destination-out";
      const fade = ctx.createLinearGradient(
        0,
        gy1,
        0,
        gy1 + gh * (STRETCH + 0.2),
      );
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(1, "rgba(0,0,0,0.95)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, gy1, cw, ch - gy1);
      ctx.globalCompositeOperation = "source-over";
    };

    const frame = (t: number) => {
      raf = 0;
      if (!ready) return;

      let intro = 0;
      if (introStart) {
        const p = clamp((t - introStart) / INTRO_MS, 0, 1);
        intro = Math.pow(1 - p, 2);
        canvas.style.opacity = String(clamp(p / 0.35, 0, 1));
        if (p >= 1) introStart = 0;
      }

      if (Math.abs(reg - regDrawn) > 0.05) renderSource();

      drive *= DECAY;
      const rect = canvas.getBoundingClientRect();
      const reach = Math.max(160, ((gy1 - gy0) / dpr) * 0.9);
      const midY = rect.top + (gy0 + gy1) / 2 / dpr;
      const halfH = (gy1 - gy0) / dpr / 2;
      const dy = Math.max(0, Math.abs(midY - cy) - halfH);
      let any = intro > 0 || drive > 0.02;
      for (let i = 0; i < strips; i++) {
        const x = rect.left + ((i + 0.5) * sw) / dpr;
        const s = Math.max(0, 1 - Math.hypot(x - cx, dy) / reach);
        const e = Math.max(energy[i] * DECAY, s * drive, intro * noise[i]);
        energy[i] = e < 0.015 ? 0 : e;
        if (energy[i] > 0) any = true;
      }
      draw(t);
      if (any) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (ready && !raf) raf = requestAnimationFrame(frame);
    };

    let lastX = 0;
    let lastY = 0;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      drive = Math.min(
        1,
        drive + Math.hypot(event.clientX - lastX, event.clientY - lastY) / 140,
      );
      lastX = cx = event.clientX;
      lastY = cy = event.clientY;
      reg = (event.clientX / window.innerWidth - 0.5) * 2;
      kick();
    };
    const onLeave = () => {
      cx = cy = -9999;
      kick();
    };
    const onResize = () => {
      if (!ready) return;
      build();
      draw(performance.now());
    };

    let cancelled = false;
    const begin = () => {
      if (cancelled || ready) return;
      build();
      ready = true;
      h1.dataset.ready = "";
      introStart = performance.now();
      kick();
    };
    void document.fonts.ready.then(begin);
    const fallback = window.setTimeout(begin, 1500);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
      delete h1.dataset.ready;
    };
  }, [fx, text]);

  return (
    <h1 ref={root} className="sortname relative inline-block font-black">
      <span ref={label} className="sortname__text">
        {text}
      </span>
      <canvas ref={canvasRef} aria-hidden="true" className="sortname__canvas" />
    </h1>
  );
}
