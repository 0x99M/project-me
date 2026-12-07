"use client";

import { useEffect, useRef, useState } from "react";

export type OrbName = "ox99m" | "shadowkit" | "dotpane" | "clipmer" | "shadowwidget";

type Mode = "still" | "webm" | "stack";

/**
 * One product orb, playing its real 8-second loop on a transparent background.
 *
 * - Chrome, Firefox, Edge, Android: a VP9 WebM with an alpha channel.
 * - Safari and every iOS browser (WebKit can't play WebM alpha): an H.264 MP4 with the
 *   premultiplied colour on top and the alpha below, put back together in WebGL.
 * - Reduced motion, no WebGL, or before hydration: the first frame as a still.
 * Each orb only plays while it is on screen.
 */
export function OrbVideo({
  name,
  size,
  className,
  eager = false,
}: {
  name: OrbName;
  /** Rendered width in CSS px, for the still's width/height attributes. */
  size: number;
  className?: string;
  eager?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>("still");
  const [playing, setPlaying] = useState(false);

  // Pick how to play once we are in the browser.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pick = () => {
      if (reduce.matches) return setMode("still");
      const ua = navigator.userAgent;
      const webkitOnly =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
        (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua));
      setMode(webkitOnly ? "stack" : "webm");
    };
    pick();
    reduce.addEventListener("change", pick);
    return () => reduce.removeEventListener("change", pick);
  }, []);

  // Play only while visible.
  useEffect(() => {
    const v = video.current;
    const el = box.current;
    if (mode === "still" || !v || !el) return;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { rootMargin: "120px" },
    );
    io.observe(el);
    const onPlaying = () => setPlaying(true);
    v.addEventListener("playing", onPlaying);
    return () => {
      io.disconnect();
      v.removeEventListener("playing", onPlaying);
      v.pause();
    };
  }, [mode]);

  // Safari: draw colour × alpha from the stacked MP4.
  useEffect(() => {
    if (mode !== "stack") return;
    const v = video.current;
    const c = canvas.current;
    const gl = c?.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!v || !c || !gl) {
      setMode("still");
      return;
    }
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(
      prog,
      sh(
        gl.VERTEX_SHADER,
        "attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}",
      ),
    );
    gl.attachShader(
      prog,
      sh(
        gl.FRAGMENT_SHADER,
        "precision mediump float;varying vec2 uv;uniform sampler2D t;void main(){vec3 c=texture2D(t,vec2(uv.x,uv.y*.5)).rgb;float a=texture2D(t,vec2(uv.x,.5+uv.y*.5)).r;gl_FragColor=vec4(min(c,vec3(a)),a);}",
      ),
    );
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    let raf = 0;
    let stopped = false;
    const draw = () => {
      if (stopped) return;
      if (v.readyState >= 2 && !v.paused) {
        if (c.width !== v.videoWidth) {
          c.width = v.videoWidth;
          c.height = v.videoHeight / 2;
          gl.viewport(0, 0, c.width, c.height);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [mode]);

  const base = `/portfolio/orbs/${name}`;
  return (
    <div ref={box} className={`pf-orb${className ? ` ${className}` : ""}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="pf-orb-still"
        src={`${base}.webp`}
        alt=""
        width={size}
        height={size}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        style={{ opacity: playing ? 0 : 1 }}
      />
      {mode === "webm" && (
        <video
          ref={video}
          className="pf-orb-media"
          src={`${base}.webm`}
          muted
          loop
          playsInline
          preload="auto"
          style={{ opacity: playing ? 1 : 0 }}
        />
      )}
      {mode === "stack" && (
        <>
          <video
            ref={video}
            className="pf-orb-source"
            src={`${base}-stack.mp4`}
            muted
            loop
            playsInline
            preload="auto"
          />
          <canvas ref={canvas} className="pf-orb-media" style={{ opacity: playing ? 1 : 0 }} />
        </>
      )}
    </div>
  );
}
