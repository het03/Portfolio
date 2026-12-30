"use client";
import BackButton from "@/components/UI/back-button";
import React, { useEffect, useRef, useState } from "react";
import "react-pdf/dist/esm/Page/AnnotationLayer.css";
import "react-pdf/dist/esm/Page/TextLayer.css";
import { pdfjs, Document, Page } from "react-pdf";

// Served from our own bundle (not a CDN). pdfjs-dist is pinned to the exact
// version react-pdf expects, so the worker and the library always match.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

const RESUME_URL = "/pdfs/Myres.pdf";
const MAX_WIDTH = 1000;

function Status({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="py-24 text-center text-xs md:text-base font-normal text-mixed"
    >
      {children}
    </div>
  );
}

export default function PdfPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>();
  const [numPages, setNumPages] = useState(0);

  // Fit the PDF to the available width instead of using a fixed scale.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.min(Math.floor(entry.contentRect.width), MAX_WIDTH));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div>
      <BackButton />
      <h1 className="sr-only">Resume</h1>
      <div ref={containerRef} className="w-full px-2 pb-8 md:px-6">
        <Document
          file={RESUME_URL}
          onLoadSuccess={({ numPages }) => setNumPages(numPages)}
          onLoadError={console.error}
          loading={<Status>Loading resume…</Status>}
          error={
            <Status>
              Couldn&apos;t load the resume.{" "}
              <a href={RESUME_URL} className="underline">
                Open the PDF directly
              </a>
            </Status>
          }
          className="flex flex-col items-center gap-4"
        >
          {width &&
            Array.from({ length: numPages }, (_, index) => (
              <Page key={index} pageNumber={index + 1} width={width} />
            ))}
        </Document>
      </div>
    </div>
  );
}
