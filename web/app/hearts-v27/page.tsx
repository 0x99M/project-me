"use client";

import { useEffect, useRef } from "react";
import { startHeartsV27 } from "./engine";
import { MARKUP } from "./markup";
import nebula from "./assets/nebula.webp";
import sunmoon from "./assets/sunmoon.webp";
import corona from "./assets/corona.webp";
import planets from "./assets/planets.webp";
import dusk from "./assets/dusk.webp";
import lantern from "./assets/lantern.webp";
import light from "./assets/light.webp";
import wood from "./assets/wood.webp";
import room from "./assets/room.webp";
import dress from "./assets/dress.webp";
import oasis from "./assets/oasis.webp";
import snow from "./assets/snow.webp";
import bottle from "./assets/bottle.webp";
import shelf from "./assets/shelf.webp";
import shop from "./assets/shop.webp";
import city from "./assets/city.webp";
import earth from "./assets/earth.webp";

// The twelve pictures: one sheet for our bead, the ink bead, the hot chocolate bead and the snow bead (the dry earth, the meadow, the stone heart, the rose, the leaf and the galaxy above; under them the ink's desk, paper, inkwell and quill, the hot chocolate's room, tray, mugs and jug, and the snow's pieces), one for the oasis and kites beads, and the ten the dress, cloth, lake and sky beads above them are painted with (the sky's sun and moon share one). The engine loads them as textures. After them, the five of the world outside the heart: a glass bottle, the wood of the shelves, a shop front, a city's lights from above, and the Earth.
const ASSETS = {
  nebula: nebula.src,
  sunmoon: sunmoon.src,
  corona: corona.src,
  planets: planets.src,
  dusk: dusk.src,
  lantern: lantern.src,
  light: light.src,
  wood: wood.src,
  room: room.src,
  dress: dress.src,
  oasis: oasis.src,
  snow: snow.src,
  bottle: bottle.src,
  shelf: shelf.src,
  shop: shop.src,
  city: city.src,
  earth: earth.src,
};

export default function HeartsV27Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
      return startHeartsV27(el, ASSETS);
    } catch {
      // This device cannot make the page (no WebGL 2, or a shader it will not compile): say so rather than show nothing.
      el.classList.add("plain");
    }
  }, []);

  return (
    <div
      ref={root}
      className="hv27"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
