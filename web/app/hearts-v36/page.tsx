"use client";

import { useEffect, useRef } from "react";
import { startHeartsV36 } from "./engine";
import { MARKUP } from "./markup";
import nebula from "./assets/nebula.webp";
import sunmoon from "./assets/sunmoon.webp";
import corona from "./assets/corona.webp";
import planets from "./assets/planets.webp";
import dusk from "./assets/dusk.webp";
import sea from "./assets/sea.webp";
import light from "./assets/light.webp";
import wood from "./assets/wood.webp";
import room from "./assets/room.webp";
import dress from "./assets/dress.webp";
import oasis from "./assets/oasis.webp";
import snow from "./assets/snow.webp";

// The twelve pictures are all for the other beads on the giant heart: one sheet for the seahorses bead and the lake bead, one for the bloom, ink, hot chocolate and snow beads, one for the oasis and kites beads, and the nine the dress, cloth, lake and sky beads show. Our own bead has no picture, and neither have the trains, the balloons, the fireworks, the magnets, the clockwork, the dominoes and the cranes beads beside it: the umbrellas, the trains, the balloons, the fireworks, the magnets, the clockwork, the dominoes and the cranes are scenes in three dimensions that three.js draws live on a second canvas over the first.
const ASSETS = {
  nebula: nebula.src,
  sunmoon: sunmoon.src,
  corona: corona.src,
  planets: planets.src,
  dusk: dusk.src,
  sea: sea.src,
  light: light.src,
  wood: wood.src,
  room: room.src,
  dress: dress.src,
  oasis: oasis.src,
  snow: snow.src,
};

export default function HeartsV36Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
      return startHeartsV36(el, ASSETS);
    } catch {
      // This device cannot make the page (no WebGL 2, or a shader it will not compile): say so rather than show nothing.
      el.classList.add("plain");
    }
  }, []);

  return (
    <div
      ref={root}
      className="hv36"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
