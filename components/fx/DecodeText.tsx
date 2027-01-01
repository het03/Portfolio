"use client";
// Text that scrambles through random glyphs and settles on its final string.
import React, { useEffect, useState } from "react";
import { useFx } from "@/lib/fx";

const GLYPHS = "!<>-_\\/[]{}=+*^?#01";
const FRAMES = 18;

interface DecodeTextProps {
  text: string;
  trigger?: unknown;
  className?: string;
}

export default function DecodeText({
  text,
  trigger = true,
  className = "",
}: DecodeTextProps) {
  const fx = useFx();
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (!fx || !trigger) return;
    let frame = 0;
    let raf = 0;
    const step = () => {
      frame += 1;
      const settled = (frame / FRAMES) * text.length;
      setDisplay(
        text
          .split("")
          .map((char, index) =>
            char === " " || index < settled
              ? char
              : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
          )
          .join(""),
      );
      if (frame < FRAMES) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      setDisplay(text);
    };
  }, [text, trigger, fx]);

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{display}</span>
    </span>
  );
}
