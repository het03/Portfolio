// Frame shared by About and Work: trail, datamosh, scanlines and masthead; the page goes in the middle.
import React from "react";
import Header, { EmailLayers } from "@/components/Header";
import HudFrame from "@/components/fx/HudFrame";
import MoshCanvas from "@/components/fx/MoshCanvas";
import DatamoshField from "@/components/fx/DatamoshField";

export default function PageShell({
  children,
  overMark = false,
  fit = false,
}: {
  children: React.ReactNode;
  /** A dark shape sits behind the email (About). */
  overMark?: boolean;
  /** Exactly one screen tall, no scroll (Work). */
  fit?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden ${fit ? "h-dvh" : "min-h-dvh"}`}>
      <MoshCanvas />
      <DatamoshField />
      <HudFrame />
      <div
        className={`page-frame relative z-10 flex flex-col ${
          fit ? "h-dvh" : "min-h-dvh"
        }`}
      >
        <Header overMark={overMark} />
        <main className="flex min-h-0 flex-grow flex-col items-center justify-center py-4">
          {children}
        </main>
      </div>
      {/* after the page in the DOM so keyboard users reach the name first */}
      {overMark && <EmailLayers />}
    </div>
  );
}
