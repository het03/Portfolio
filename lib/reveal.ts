// delay(s): start delay for the .rv / .rv-wipe reveal animations (see globals.css).
import type { CSSProperties } from "react";

export const delay = (seconds: number) =>
  ({ "--d": `${seconds}s` }) as CSSProperties;
