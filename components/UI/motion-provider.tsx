"use client";
import React from "react";
import { MotionConfig } from "framer-motion";

// Honour the OS "reduce motion" setting for every framer-motion animation:
// transform/layout animations (sliding, floating, scaling) are turned off.
export default function MotionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
