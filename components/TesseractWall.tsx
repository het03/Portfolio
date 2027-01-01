"use client";
// Work page: project index on the left, a turning 4D tesseract with leader lines on the right.
import React, { useEffect, useRef } from "react";
import { useFx } from "@/lib/fx";
import { SPEEDS, edges, maxExtent, project } from "@/lib/tesseract";
import type { Project } from "@/lib/projects";

// vertex of the tesseract each project hangs on
const LABELED = [0, 15, 6, 9, 5];
const DEG = 180 / Math.PI;
const pad3 = (n: number) => String(Math.round(n)).padStart(3, "0");

export default function TesseractWall({ projects }: { projects: Project[] }) {
  const fx = useFx();
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readout = useRef<HTMLPreElement>(null);
  const tags = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const host = box.current;
    const area = stage.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!host || !area || !canvas || !ctx) return;
    const root = getComputedStyle(document.documentElement);
    const ink = root.getPropertyValue("--foreground").trim();
    const paper = root.getPropertyValue("--background").trim();
    const reach = maxExtent();

    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let frame = 0;
    let tx = 0;
    let ty = 0;
    let gx = 0;
    let gy = 0;
    const start = performance.now();
    // leader-line anchors and the tesseract centre, in px relative to the block
    let anchors: { x: number; y: number }[] = [];
    let centre = { x: 0, y: 0 };
    let size = 0;

    const measure = () => {
      const r = host.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      const s = area.getBoundingClientRect();
      centre = {
        x: s.left - r.left + s.width / 2,
        y: s.top - r.top + s.height / 2,
      };
      size = 0.46 * Math.min(s.width, s.height);
      anchors = tags.current.map((el) => {
        const t = el?.getBoundingClientRect();
        return t
          ? { x: t.right - r.left + 10, y: t.top - r.top + t.height / 2 }
          : { x: 0, y: 0 };
      });
    };

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      tx += (gx - tx) * 0.05;
      ty += (gy - ty) * 0.05;
      const p = project(t, tx, ty);
      const k = size / reach;
      const X = (i: number) => centre.x + p[i].x * k;
      const Y = (i: number) => centre.y + p[i].y * k;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      ctx.lineWidth = 1;
      LABELED.slice(0, projects.length).forEach((v, n) => {
        const a = anchors[n];
        if (!a) return;
        const bx = a.x + 18;
        ctx.strokeStyle = `hsl(${ink} / 0.55)`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(bx, a.y);
        ctx.lineTo(X(v), Y(v));
        ctx.stroke();
        ctx.fillStyle = `hsl(${ink})`;
        ctx.fillRect(a.x - 2, a.y - 2, 4, 4);
      });

      ctx.lineWidth = 1.3;
      for (const [a, b] of edges) {
        const near = (p[a].near + p[b].near) / 2;
        ctx.strokeStyle = `hsl(${ink} / ${0.25 + 0.65 * near})`;
        ctx.beginPath();
        ctx.moveTo(X(a), Y(a));
        ctx.lineTo(X(b), Y(b));
        ctx.stroke();
      }
      ctx.font = "10px ui-monospace, monospace";
      for (let i = 0; i < 16; i++) {
        const n = LABELED.indexOf(i);
        const marked = n !== -1 && n < projects.length;
        const s = marked ? 9 : 4;
        ctx.fillStyle = `hsl(${marked ? paper : ink})`;
        ctx.fillRect(X(i) - s / 2, Y(i) - s / 2, s, s);
        if (marked) {
          ctx.strokeStyle = `hsl(${ink})`;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(X(i) - s / 2, Y(i) - s / 2, s, s);
          ctx.lineWidth = 1.3;
          ctx.fillStyle = `hsl(${ink})`;
          ctx.fillText(String(n + 1).padStart(2, "0"), X(i) + 8, Y(i) - 7);
        }
      }

      if (readout.current && frame++ % 8 === 0) {
        const deg = (rate: number) =>
          pad3((((t * rate * DEG) % 360) + 360) % 360);
        const sign = (v: number) =>
          (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2);
        readout.current.textContent =
          `HEY! THEY ARE SOMETHING ATLEAST\nV 16   E 32\n` +
          `XW ${deg(SPEEDS.xw)}°  YW ${deg(SPEEDS.yw)}°  ZW ${deg(SPEEDS.zw)}°\n` +
          `TILT ${sign(tx)} ${sign(ty)}`;
      }
      host.dataset.ready = "";
    };

    const loop = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      gx = (event.clientX / window.innerWidth - 0.5) * 2;
      gy = (event.clientY / window.innerHeight - 0.5) * 2;
    };

    measure();
    void document.fonts.ready.then(() => {
      measure();
      if (!fx) draw(start);
    });
    const observer = new ResizeObserver(() => {
      measure();
      if (!fx) draw(start);
    });
    observer.observe(host);
    if (fx) {
      raf = requestAnimationFrame(loop);
      window.addEventListener("pointermove", onMove, { passive: true });
    } else {
      draw(start);
    }
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [fx, projects]);

  return (
    <div
      ref={box}
      className="tess relative flex min-h-0 w-full flex-grow flex-col-reverse md:flex-row"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      />
      <ol
        aria-label="Projects"
        className="relative z-10 flex flex-col justify-center gap-5 pt-4 md:w-[38%] md:gap-8 md:pr-10 md:pt-0"
      >
        {projects.map((project, i) => (
          <li key={project.link}>
            <a
              href={project.link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${project.title}, ${project.year} (opens on GitHub in a new tab)`}
              className="flex items-baseline gap-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground md:gap-4"
            >
              <span className="w-6 font-mono text-[0.65rem] tracking-widest text-mixed md:w-8 md:text-xs">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span
                ref={(el) => {
                  tags.current[i] = el;
                }}
                className="text-[clamp(1.05rem,2.3vw,2rem)] font-black leading-none tracking-[-0.02em]"
              >
                {project.title}
              </span>
              <span className="hidden font-mono text-[0.65rem] tracking-widest text-mixed md:inline md:text-xs">
                {project.year}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <div ref={stage} className="relative min-h-0 flex-1">
        <pre
          ref={readout}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 font-mono text-[0.6rem] leading-relaxed tracking-widest text-mixed md:text-[0.65rem]"
        />
      </div>
    </div>
  );
}
