// The cover: logo mark, pixel-sort name, byline and two links.
import React from "react";
import PixelSortName from "@/components/fx/PixelSortName";
import DecodeText from "@/components/fx/DecodeText";
import TransitionLink from "@/components/fx/TransitionLink";
import FuzzMark from "@/components/fx/FuzzMark";
import HudFrame from "@/components/fx/HudFrame";
import MoshCanvas from "@/components/fx/MoshCanvas";
import DatamoshField from "@/components/fx/DatamoshField";
import { delay } from "@/lib/reveal";

const lines = [
  { href: "/about", title: "ABOUT" },
  { href: "/work", title: "WORK" },
];

export default function HomeCover() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <MoshCanvas />
      <DatamoshField />
      <HudFrame />

      <div className="page-frame relative z-10 flex min-h-dvh flex-col">
        <header
          className="rv flex items-center justify-between font-mono text-[0.65rem] uppercase tracking-widest text-mixed md:text-xs"
          style={delay(0.1)}
        >
          <span suppressHydrationWarning>
            Vol. 01 — Issue {new Date().getFullYear()}
          </span>
          <FuzzMark
            src="/mark.svg"
            alt="HG mark"
            width={146}
            height={164}
            unoptimized
            priority
            className="h-8 w-auto md:h-10"
          />
        </header>

        <main className="flex flex-grow flex-col items-center justify-center text-center">
          <PixelSortName text="HET" />
          <p
            className="rv relative z-10 pt-4 font-mono text-[0.65rem] uppercase tracking-[0.25em] text-hazard md:pt-5 md:text-xs"
            style={delay(1.2)}
          >
            <DecodeText text="Designer & Developer" />
            <span className="caret" aria-hidden="true">
              _
            </span>
          </p>
        </main>

        <nav aria-label="Contents">
          <ul className="flex items-end justify-between">
            {lines.map((item, index) => (
              <li
                key={item.href}
                className="rv"
                style={delay(1.3 + index * 0.2)}
              >
                <TransitionLink
                  href={item.href}
                  className="flex font-mono text-xs uppercase tracking-widest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hazard md:text-sm"
                >
                  {item.title}
                </TransitionLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
