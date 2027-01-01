import { projects } from "@/lib/projects";
import PageShell from "@/components/PageShell";
import PageLabel from "@/components/PageLabel";
import TesseractWall from "@/components/TesseractWall";
import { delay } from "@/lib/reveal";
import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Work",
  description:
    "Selected projects by Het Gajera: PDF chat, e-commerce admin and storefront, plant identification and more.",
  alternates: { canonical: "/work" },
};

export default function Page() {
  return (
    <PageShell fit>
      <h1 className="sr-only">Work</h1>
      <div className="relative flex min-h-0 w-full flex-grow flex-col">
        <PageLabel>Work</PageLabel>
        <div className="rv mt-4 flex min-h-0 flex-grow" style={delay(0.3)}>
          <TesseractWall projects={projects} />
        </div>
      </div>
    </PageShell>
  );
}
