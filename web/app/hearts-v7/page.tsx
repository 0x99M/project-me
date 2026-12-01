"use client";

import { useEffect, useRef } from "react";
import { startHeartsV7 } from "./engine";
import { MARKUP } from "./markup";

export default function HeartsV7Page() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!root.current) return;
    return startHeartsV7(root.current);
  }, []);

  return (
    <div
      ref={root}
      className="hv7"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
