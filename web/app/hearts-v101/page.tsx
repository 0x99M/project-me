"use client";

import { useEffect, useRef } from "react";
import { startHeartsV101 } from "./engine";
import { MARKUP } from "./markup";
import beads from "./assets/beads.webp";

// One picture: a sheet of the eighty-seven finished beads, each as its story ended (the nearest one back from ours largest). Only our own bead is alive, a scene in three dimensions that three.js draws on a second canvas over the first. Until /hearts-v39 every finished bead was kept alive in the page, and that had grown too heavy for a phone's browser.
const ASSETS = {
  beads: beads.src,
};

export default function HeartsV101Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let stop: (() => void) | undefined;
    let timer = 0;
    let tries = 0;
    let gone = false;
    // If it cannot start (the graphics were taken away at that moment, as can happen when much else is open), it tries twice more on fresh canvases.
    // After that this device cannot make the page (no WebGL 2, or a shader it will not compile): say so rather than show nothing.
    const go = () => {
      try {
        stop = startHeartsV101(el, ASSETS);
      } catch {
        if (++tries < 3 && !gone) {
          el.querySelectorAll("canvas").forEach((c) => c.replaceWith(c.cloneNode(false)));
          timer = window.setTimeout(go, 1500 * tries);
        } else el.classList.add("plain");
      }
    };
    go();
    return () => {
      gone = true;
      window.clearTimeout(timer);
      if (stop) stop();
    };
  }, []);

  return (
    <div
      ref={root}
      className="hv101"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
