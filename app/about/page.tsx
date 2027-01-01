import type { Metadata } from "next";
import FuzzMark from "@/components/fx/FuzzMark";
import PageShell from "@/components/PageShell";
import PageLabel from "@/components/PageLabel";
import { delay } from "@/lib/reveal";
import { siteConfig } from "@/lib/site";
import React from "react";

export const metadata: Metadata = {
  title: "About",
  description:
    "Het Gajera is a software engineer with a passion for front-end web development, building intuitive and visually striking user interfaces.",
  alternates: { canonical: "/about" },
};

export default function Page() {
  return (
    <PageShell overMark>
      {/* decorative; behind the text so the email can blend with it */}
      <div
        className="pointer-events-none absolute -z-10 right-[var(--mark-right)] top-[var(--mark-top)] opacity-[0.1] md:opacity-100"
        aria-hidden="true"
      >
        <FuzzMark
          src="/mark.svg"
          alt=""
          width={146}
          height={164}
          unoptimized
          priority
          className="rv h-[var(--mark-h)] w-auto max-w-none"
          style={delay(0.2)}
        />
      </div>
      <article className="relative flex w-full flex-grow flex-col">
        <h1 className="sr-only">About</h1>
        <PageLabel>About</PageLabel>
        <div className="mt-auto max-w-md space-y-4 self-start font-sans text-sm leading-relaxed md:max-w-lg md:text-base md:leading-relaxed">
          <p className="rv-wipe" style={delay(1.3)}>
            Juggling between 9 to 5 and passion, I am an Analyst based in India.
          </p>
          <p className="rv-wipe" style={delay(1.5)}>
            Certainly am a designer and a developer, love making random
            impacting things and exploring new stuff.
          </p>
          <p className="rv-wipe" style={delay(1.7)}>
            Would love to connect to explore my domain and lear new stuff. Can
            reach me out on below links. <br />
            Peace.
          </p>
          <ul
            className="rv flex gap-6 pt-2 font-mono text-xs uppercase tracking-widest"
            style={delay(1.3)}
          >
            {[
              { title: "GitHub", href: siteConfig.github },
              { title: "LinkedIn", href: siteConfig.linkedin },
            ].map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${link.title} (opens in a new tab)`}
                  className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hazard"
                >
                  {link.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </article>
    </PageShell>
  );
}
