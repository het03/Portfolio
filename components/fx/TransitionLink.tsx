"use client";
// next/link that runs the datamosh page transition on plain left clicks of internal links.
import Link from "next/link";
import React from "react";
import { usePageNavigation } from "@/lib/pagenav";

export default function TransitionLink({
  href,
  onClick,
  ...rest
}: React.ComponentProps<typeof Link>) {
  const nav = usePageNavigation();

  return (
    <Link
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !nav) return;
        if (event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        if (rest.target && rest.target !== "_self") return;
        if (typeof href !== "string" || !href.startsWith("/")) return;
        event.preventDefault();
        nav.navigate(href);
      }}
    />
  );
}
