"use client";

import { useEffect, useRef } from "react";
import { startHeartsV22 } from "./engine";
import { MARKUP } from "./markup";
import nebula from "./assets/nebula.webp";
import sun from "./assets/sun.webp";
import moon from "./assets/moon.webp";
import corona from "./assets/corona.webp";
import planets from "./assets/planets.webp";
import dusk from "./assets/dusk.webp";
import lantern from "./assets/lantern.webp";
import light from "./assets/light.webp";
import wood from "./assets/wood.webp";
import room from "./assets/room.webp";
import dress from "./assets/dress.webp";
import oasis from "./assets/oasis.webp";

// The twelve pictures: one sheet for our bead (the desert, the garden, the cloud, the plants, the glass heart and the butterfly, with the kites bead's own sheet laid small on it), and the eleven the dress, cloth, lake and sky beads above it are painted with. The engine loads them as textures.
const ASSETS = {
  nebula: nebula.src,
  sun: sun.src,
  moon: moon.src,
  corona: corona.src,
  planets: planets.src,
  dusk: dusk.src,
  lantern: lantern.src,
  light: light.src,
  wood: wood.src,
  room: room.src,
  dress: dress.src,
  oasis: oasis.src,
};

export default function HeartsV22Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
      return startHeartsV22(el, ASSETS);
    } catch {
      // This device cannot make the page (no WebGL 2, or a shader it will not compile): say so rather than show nothing.
      el.classList.add("plain");
    }
  }, []);

  return (
    <div
      ref={root}
      className="hv22"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
