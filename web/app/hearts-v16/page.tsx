"use client";

import { useEffect, useRef } from "react";
import { startHeartsV16 } from "./engine";
import { MARKUP } from "./markup";

export default function HeartsV16Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
      return startHeartsV16(el);
    } catch {
      // This device cannot make the page (no WebGL 2, or a shader it will not compile): say so rather than show nothing.
      el.classList.add("plain");
    }
  }, []);

  return (
    <div
      ref={root}
      className="hv16"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
