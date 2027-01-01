"use client";
// useFx(): true unless the OS asks for reduced motion (FxSync mirrors it to <html data-fx>).
import { useSyncExternalStore } from "react";

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)");

function subscribe(callback: () => void) {
  const media = reducedMotion();
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

const read = () => !reducedMotion().matches;

// server and first render assume "on"; the client then reads the real preference
export function useFx(): boolean {
  return useSyncExternalStore(subscribe, read, () => true);
}
