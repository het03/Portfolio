// Small mono label at the top-left of a page ("About", "Work").
import React from "react";
import { delay } from "@/lib/reveal";

export default function PageLabel({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="rv self-start font-mono text-[0.65rem] uppercase tracking-[0.25em] text-mixed md:text-xs"
      style={delay(0.2)}
    >
      {children}
    </p>
  );
}
