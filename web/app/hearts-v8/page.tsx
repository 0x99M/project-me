"use client";

import { useEffect, useRef } from "react";
import { startHeartsV8 } from "./engine";
import { MARKUP } from "./markup";

export default function HeartsV8Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
      return startHeartsV8(el);
    } catch {
      // This device cannot make the page (a shader it will not compile, say): say so rather than show nothing.
      el.classList.add("plain");
    }
  }, []);

  return (
    <div
      ref={root}
      className="hv8"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
