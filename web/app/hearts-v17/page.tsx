"use client";

import { useEffect, useRef } from "react";
import { startHeartsV17 } from "./engine";
import { MARKUP } from "./markup";
import nebula from "./assets/nebula.webp";
import sun from "./assets/sun.webp";
import moon from "./assets/moon.webp";
import corona from "./assets/corona.webp";
import planets from "./assets/planets.webp";

// The five pictures the scene is painted with; the engine loads them as textures.
const ASSETS = {
  nebula: nebula.src,
  sun: sun.src,
  moon: moon.src,
  corona: corona.src,
  planets: planets.src,
};

export default function HeartsV17Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
      return startHeartsV17(el, ASSETS);
    } catch {
      // This device cannot make the page (no WebGL 2, or a shader it will not compile): say so rather than show nothing.
      el.classList.add("plain");
    }
  }, []);

  return (
    <div
      ref={root}
      className="hv17"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
