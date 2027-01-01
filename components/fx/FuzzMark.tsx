"use client";
// Logo image the cursor can datamosh: registers with the field, which draws it while it smears.
import React, { useEffect, useRef } from "react";
import Image from "next/image";
import { useFx } from "@/lib/fx";
import { registerFuzz } from "@/lib/fuzz";

type ImageProps = Omit<React.ComponentProps<typeof Image>, "ref">;

export default function FuzzMark({ className = "", ...props }: ImageProps) {
  const fx = useFx();
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !fx) return;
    return registerFuzz({ el });
  }, [fx]);

  // eslint-disable-next-line jsx-a11y/alt-text -- alt comes in through props
  return <Image ref={ref} className={`fuzz-image ${className}`} {...props} />;
}
