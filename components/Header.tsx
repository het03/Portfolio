// Masthead shared by About and Work: the name and the email.
import React from "react";
import { siteConfig } from "@/lib/site";
import { delay } from "@/lib/reveal";

const mailto = `mailto:${siteConfig.email}`;

/** The About email: blended with whatever is behind it (.email-layer in globals.css). */
export function EmailLayers() {
  return (
    <div className="email-layer rv" style={delay(0.1)}>
      <a href={mailto} className="pointer-events-auto hidden sm:inline">
        {siteConfig.email}
      </a>
    </div>
  );
}

export default function Header({ overMark = false }: { overMark?: boolean }) {
  return (
    <header className="flex items-center justify-between">
      <span
        className="rv text-xl font-black leading-none tracking-[-0.02em] text-foreground md:text-3xl"
        style={delay(0.1)}
      >
        HET
      </span>
      {!overMark && (
        <a
          href={mailto}
          className="rv hidden font-mono text-[0.65rem] normal-case tracking-widest text-mixed sm:inline-block md:text-xs"
          style={delay(0.1)}
        >
          {siteConfig.email}
        </a>
      )}
    </header>
  );
}
