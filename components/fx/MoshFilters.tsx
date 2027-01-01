// SVG displacement + channel-split filter behind the page-transition tear (animated by lib/pagemosh.ts).
import React from "react";

function MoshFilter({ id }: { id: string }) {
  return (
    <filter
      id={id}
      x="0"
      y="0"
      width="100%"
      height="100%"
      colorInterpolationFilters="sRGB"
    >
      <feTurbulence
        id={`${id}-map`}
        type="fractalNoise"
        baseFrequency="0.0006 0.03"
        numOctaves={1}
        seed={1}
        result="noise"
      />
      <feColorMatrix
        in="noise"
        type="matrix"
        values="1 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 0 1"
        result="rg"
      />
      <feComponentTransfer in="rg" result="map">
        <feFuncR type="discrete" tableValues="0 0.2 0.35 0.5 0.65 0.8 1" />
        <feFuncG type="linear" slope="0.2" intercept="0.4" />
      </feComponentTransfer>
      <feDisplacementMap
        id={`${id}-disp`}
        in="SourceGraphic"
        in2="map"
        scale="0"
        xChannelSelector="R"
        yChannelSelector="G"
        result="warp"
      />
      <feColorMatrix
        in="warp"
        type="matrix"
        values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
        result="red"
      />
      <feOffset id={`${id}-r`} in="red" dx="0" dy="0" result="redShift" />
      <feColorMatrix
        in="warp"
        type="matrix"
        values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
        result="green"
      />
      <feColorMatrix
        in="warp"
        type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
        result="blue"
      />
      <feOffset id={`${id}-b`} in="blue" dx="0" dy="0" result="blueShift" />
      <feBlend in="redShift" in2="green" mode="screen" result="redGreen" />
      <feBlend in="redGreen" in2="blueShift" mode="screen" result="fringed" />
      <feColorMatrix in="fringed" type="saturate" values="0" />
    </filter>
  );
}

export default function MoshFilters() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: "absolute" }}
    >
      <defs>
        <MoshFilter id="mosh-screen" />
      </defs>
    </svg>
  );
}
