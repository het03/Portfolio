"use client";
// Mirrors reduced motion to <html data-fx="on|off"> so plain CSS can switch effects off.
import { useEffect } from "react";
import { useFx } from "@/lib/fx";

export default function FxSync() {
  const fx = useFx();
  useEffect(() => {
    document.documentElement.dataset.fx = fx ? "on" : "off";
  }, [fx]);
  return null;
}
