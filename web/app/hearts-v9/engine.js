// /hearts-v9, "The Spring": a heart-shaped pool of clear water in white stone, under the moon. Salsabeel is the name of
// a spring, and this is that spring: a place, and what happens there. A broken heart falls into it, is made whole and
// gold by the water and by the lights that float on it, and rises to stand in front of the moon, mirrored in the pool;
// clouds gather round it and a gentle rain falls, gold in its light; and under that rain a garden grows round the pool,
// with butterflies that open out of small hearts, and at the end of the road between its trees a small house lights
// its windows. The water is real in the sense
// that matters to the eye: a touch makes rings that travel, meet the walls and come back; the surface bends the view of
// the floor and mirrors the sky; and the light that falls through it is gathered into the moving net seen on the floor
// of any pool. Everything is drawn for one eye standing at the point of the heart, so the pool's outline on the screen
// is exactly the heart of the earlier versions, whatever the screen's shape.
export function startHeartsV9(root) {
  "use strict";
  const glc = root.querySelector("#hv9-gl");
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, q) => a + (b - a) * q;
  const smooth = (a, b, v) => { const q = clamp((v - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
  let seed = 20270313;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const RM = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = getComputedStyle(root);
  const SCRIPT = (css.getPropertyValue("--font-hv9-script") || css.getPropertyValue("--hv9-script") || "").trim() || '"Great Vibes"';

  // ---------- the heart of the earlier versions. Here in its own units ("H"): x to the right, y up, the point at
  // (0,-1) and the tops of the lobes at y = 1, so it is 2 tall and a little over 2 wide.
  const SEG = [[[0, 0], [-4, -4], [-44, -28], [-44, -56]], [[-44, -56], [-44, -72], [-32, -82], [-19, -82]], [[-19, -82], [-10, -82], [-3, -77], [0, -69]]];
  const HALF = (function () { // the right half of the outline, from the point up over the lobe to the cleft
    const pts = [];
    for (const s of SEG) for (let k = 0; k < 40; k++) {
      const q = k / 40, u = 1 - q;
      const x = u * u * u * s[0][0] + 3 * u * u * q * s[1][0] + 3 * u * q * q * s[2][0] + q * q * q * s[3][0];
      const y = u * u * u * s[0][1] + 3 * u * u * q * s[1][1] + 3 * u * q * q * s[2][1] + q * q * q * s[3][1];
      pts.push([-x / 41, (-y - 41) / 41]);
    }
    pts.push([0, (69 - 41) / 41]);
    return pts;
  })();
  const RING = HALF.concat(HALF.slice(1, -1).reverse().map(p => [-p[0], p[1]])); // the whole outline
  function inHeart(hx, hy) {
    let c = false;
    for (let i = 0, j = RING.length - 1; i < RING.length; j = i++) {
      const a = RING[i], b = RING[j];
      if ((a[1] > hy) !== (b[1] > hy) && hx < ((b[0] - a[0]) * (hy - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function edgeDist(hx, hy) { // how far a point is from the outline, in H units; negative inside
    hx = Math.abs(hx); let d = 1e9;
    for (let i = 1; i < HALF.length; i++) {
      const a = HALF[i - 1], b = HALF[i], ex = b[0] - a[0], ey = b[1] - a[1], wx = hx - a[0], wy = hy - a[1];
      const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), qx = wx - ex * h, qy = wy - ey * h;
      d = Math.min(d, qx * qx + qy * qy);
    }
    return Math.sqrt(d) * (inHeart(hx, hy) ? -1 : 1);
  }

  // ---------- drawing with the graphics chip
  const gl = glc.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no webgl2");
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets");
  const ANISO = gl.getExtension("EXT_texture_filter_anisotropic");
  const MAX_ANISO = ANISO ? Math.min(4, gl.getParameter(ANISO.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
  function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function program(vs, fs, attribs) {
    const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a); gl.attachShader(p, b);
    attribs.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("shader: " + (gl.getShaderInfoLog(a) || "") + " | " + (gl.getShaderInfoLog(b) || "") + " | " + (gl.getProgramInfoLog(p) || ""));
    const loc = {};
    return { p: p, u: n => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
  }
  function tex(unit, w, h, internal, format, type, data, o) {
    o = o || {};
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premul);
    if (o.source) gl.texImage2D(gl.TEXTURE_2D, 0, internal, format, type, o.source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data || null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.nearest ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.nearest ? gl.NEAREST : o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (o.mips) { gl.generateMipmap(gl.TEXTURE_2D); if (ANISO && o.aniso) gl.texParameterf(gl.TEXTURE_2D, ANISO.TEXTURE_MAX_ANISOTROPY_EXT, MAX_ANISO); }
    return t;
  }
  function target(t) { // a texture to draw into
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return f;
  }
  function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
  // the texture units, one each for the life of the page
  const U_SDF = 0, U_SIM = 1, U_LIGHT = 2, U_FLOOR = 3, U_RIP = 4, U_MARBLE = 5, U_REFL = 6, U_MOON = 7, U_ATLAS = 8, U_MASK = 9, U_PTS = 10, U_TMP = 11, U_RIPH = 12;

  const triBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, triBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const triVao = gl.createVertexArray(); gl.bindVertexArray(triVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const VS_FULL = `#version 300 es
in vec2 aP; out vec2 vUv; out vec2 vNdc;
void main(){ vUv = aP * .5 + .5; vNdc = aP; gl_Position = vec4(aP, 0., 1.); }`;
  function full() { gl.bindVertexArray(triVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // ---------- what every shader that needs the pool's shape shares. The heart is kept as a picture of distances in its
  // own units; a place in the world is inside the pool if, seen from the resting eye, it falls inside that heart.
  // restH answers the opposite question for the floor: where on the screen-heart a point of the floor is seen, through
  // still water. The light on the floor and what is inlaid in it are both kept in that space, so they are as sharp as
  // the screen everywhere, near and far.
  const G_EYE = `
uniform vec3 uCam0, uCF0, uCR0, uCU0; uniform vec2 uTan; uniform vec4 uHB; uniform sampler2D uSdf;
const float RIM = 0.03, DEPTH = 0.32, IOR = 1.333, SDR = 1.5, LMR = 1.3;
vec2 ndc0(vec3 p){ vec3 v = p - uCam0; return vec2(dot(v, uCR0), dot(v, uCU0)) / (max(dot(v, uCF0), 1e-3) * uTan); }
vec2 toH(vec2 n){ return (n - uHB.xy) / uHB.zw; }
float sdH(vec2 h){ return textureLod(uSdf, h / SDR * .5 + .5, 0.).r; }
float heartSD(vec2 xz){ return sdH(toH(ndc0(vec3(xz.x, 0., xz.y)))); }
vec2 restH(vec3 D){
  vec2 Lv = D.xz - uCam0.xz; float L = max(length(Lv), 1e-4), hw = uCam0.y + RIM, s = L;
  for (int i = 0; i < 3; i++) {
    float q = inversesqrt(s * s + hw * hw), st = s * q / IOR, c2 = 1. - st * st, c = sqrt(c2);
    float g = s + DEPTH * st / c - L, dg = 1. + DEPTH * (hw * hw * q * q * q / IOR) / (c2 * c);
    s -= g / dg;
  }
  vec2 b = uCam0.xz + Lv * (s / L);
  return toH(ndc0(vec3(b.x, -RIM, b.y)));
}
`;

  // the heart's distances, once: for every point, how far the outline is (the right half is enough, the heart is even)
  const FS_SDF = `#version 300 es
precision highp float;
uniform sampler2D uPts; uniform int uN;
in vec2 vUv; out vec4 o;
void main(){
  vec2 p = (vUv * 2. - 1.) * 1.5; p.x = abs(p.x);
  float d = 1e9; bool inside = false;
  vec2 a = texelFetch(uPts, ivec2(0, 0), 0).xy;
  for (int i = 1; i < 160; i++) {
    if (i >= uN) break;
    vec2 b = texelFetch(uPts, ivec2(i, 0), 0).xy, e = b - a, w = p - a;
    vec2 q = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(q, q));
    if ((a.y > p.y) != (b.y > p.y) && a.x + (p.y - a.y) * e.x / e.y > p.x) inside = !inside;
    a = b;
  }
  o = vec4(sqrt(d) * (inside ? -1. : 1.), 0., 0., 1.);
}`;

  // which of a cell's four neighbours are water too: a wave meeting a wall is turned back
  const FS_MASK = `#version 300 es
precision highp float;
${G_EYE}
uniform vec4 uPoolW; uniform vec2 uTexel;
in vec2 vUv; out vec4 o;
float ins(vec2 uv){ return step(heartSD(uPoolW.xy + uv * uPoolW.zw), 0.); }
void main(){
  o = vec4(ins(vUv - vec2(uTexel.x, 0.)), ins(vUv + vec2(uTexel.x, 0.)), ins(vUv - vec2(0., uTexel.y)), ins(vUv + vec2(0., uTexel.y))) * ins(vUv);
}`;

  // the water: height and speed of every cell; each step a cell is pulled toward the mean of its neighbours. Kept
  // beside them, the slopes, for whoever draws the surface.
  const FS_SIM = `#version 300 es
precision highp float;
uniform sampler2D uSim, uMask; uniform vec2 uTexel, uSize; uniform float uK, uDamp, uVisc;
uniform vec4 uDrop[8]; uniform int uDrops;
in vec2 vUv; out vec4 o;
void main(){
  vec4 c = textureLod(uSim, vUv, 0.), m = texture(uMask, vUv);
  float self = step(.5, max(max(m.r, m.g), max(m.b, m.a)));
  float h = c.r, v = c.g;
  float hl = mix(h, textureLod(uSim, vUv - vec2(uTexel.x, 0.), 0.).r, m.r);
  float hr = mix(h, textureLod(uSim, vUv + vec2(uTexel.x, 0.), 0.).r, m.g);
  float hd = mix(h, textureLod(uSim, vUv - vec2(0., uTexel.y), 0.).r, m.b);
  float hu = mix(h, textureLod(uSim, vUv + vec2(0., uTexel.y), 0.).r, m.a);
  float avg = (hl + hr + hd + hu) * .25;
  v = (v + (avg - h) * uK) * uDamp;
  h += v + (avg - h) * uVisc;
  for (int i = 0; i < 8; i++) {
    if (i >= uDrops) break;
    vec2 q = (vUv - uDrop[i].xy) * uSize / uDrop[i].z; float r2 = dot(q, q);
    if (r2 < 12.) h += uDrop[i].w * (1. - r2) * exp(-r2);
  }
  o = vec4(h, v, (hr - hl) * .5, (hu - hd) * .5) * self;
}`;

  // the light on the floor. Moonlight is bent where it enters the water, so where the surface curves like a lens the
  // light is gathered and where it curves the other way it is thinned: the bright moving lines on the floor of a pool.
  // For every point of the floor: find where its light came in, and from how the surface curves there, how much the
  // light was squeezed.
  const RIPPLES = `
const float RS1 = 0.625, RS2 = 2.38, FAR_A = 0.10, FAR_M = 0.22; const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8), ROT2 = mat2(0.6, 0.8, -0.8, 0.6);
const vec2 V1 = vec2(0.012, 0.019), V2 = vec2(-0.016, 0.009);
float calm(float z){ return smoothstep(2.4, 4.8, z); }   // far from the eye the water is left stiller: there it is a mirror
`;
  const FS_LIGHT = `#version 300 es
precision highp float;
${G_EYE}
${RIPPLES}
uniform sampler2D uSim, uRip, uRipH; uniform vec4 uPool; uniform float uSlopeK, uAmb, uTime, uCell, uHK;
uniform mat2 uG; uniform vec2 uOff0;
in vec2 vNdc; out vec4 o;
void main(){
  vec2 nd = vNdc * LMR * uHB.zw + uHB.xy;
  vec3 d = uCF0 + nd.x * uTan.x * uCR0 + nd.y * uTan.y * uCU0; d.y = min(d.y, -0.02); d = normalize(d);
  vec3 B = uCam0 + d * ((uCam0.y + RIM) / -d.y);
  vec3 tr = refract(d, vec3(0., 1., 0.), 1. / IOR);
  vec2 xf = B.xz + tr.xz * (DEPTH / -tr.y);                 // the point of the floor seen here through still water
  float fp = max(length(dFdx(xf)), length(dFdy(xf)));       // how much floor this point of the picture covers
  if (heartSD(xf) > 0.3) { o = vec4(0.); return; }
  vec2 xs = xf - uOff0;                                      // where its light came through the surface, were the water still
  float amb = uAmb * mix(1., FAR_A, calm(xs.y));
  float ls = log2(max(fp / uCell, 1.)), lr = log2(max(fp * RS1 * 256., 1.)), e = max(uCell, 0.6 * fp), k = uSlopeK / e;
  vec2 u0 = (xs - uPool.xy) * uPool.zw;
  vec2 s0 = textureLod(uSim, u0, ls).ba;
  vec2 s = s0 * uSlopeK + ((textureLod(uRip, xs * RS1 + uTime * V1, lr).rg - .5) + (textureLod(uRip, ROT * xs * (RS1 * 1.17) + uTime * V2, lr).rg - .5) * ROT) * amb;
  xs -= uG * s;                                              // and where it really came in, the surface being tilted
  u0 = (xs - uPool.xy) * uPool.zw;
  vec2 a = textureLod(uSim, u0 + vec2(e * uPool.z, 0.), ls).ba - s0, c = textureLod(uSim, u0 + vec2(0., e * uPool.w), ls).ba - s0;
  mat2 Hm = mat2(a.x * k, 0.5 * (a.y + c.x) * k, 0.5 * (a.y + c.x) * k, c.y * k);      // how the surface curves there
  vec3 h1 = textureLod(uRipH, xs * RS1 + uTime * V1, lr).rgb - .5, h2 = textureLod(uRipH, ROT * xs * (RS1 * 1.17) + uTime * V2, lr).rgb - .5;
  Hm += mat2(h1.x, h1.y, h1.y, h1.z) * (amb * RS1 * uHK) + transpose(ROT) * mat2(h2.x, h2.y, h2.y, h2.z) * ROT * (amb * RS1 * 1.17 * uHK);
  mat2 J = mat2(1., 0., 0., 1.) + uG * Hm;
  float open = 1. - smoothstep(-0.012, 0., heartSD(xs));     // light comes in only through the heart
  o = vec4(open * (0.34 + 0.58 / max(abs(J[0][0] * J[1][1] - J[0][1] * J[1][0]), 0.075)), 0., 0., 1.);
}`;

  // what else falls on the floor: the warm light of the floating lights, and their shadows
  const VS_LM = `#version 300 es
precision highp float;
in vec2 aQ; in vec4 iA; in vec4 iB;
out vec2 vQ; out vec2 vS;
void main(){ vQ = aQ; vS = iB.zw; gl_Position = vec4((iA.xy + aQ.x * iA.zw + aQ.y * iB.xy) / 1.3, 0., 1.); }`;
  const FS_LM = `#version 300 es
precision highp float;
in vec2 vQ; in vec2 vS; out vec4 o;
void main(){
  float r2 = dot(vQ, vQ); if (r2 > 1.) discard;
  if (vS.y < .5) o = vec4(0., vS.x * max(1. / pow(1. + r2 * 9., 1.5) - 0.0316, 0.), 0., 0.);
  else o = vec4(1. - vS.x * (1. - smoothstep(0.3, 1., sqrt(r2))), 1., 1., 1.);
}`;

  // small pictures set in the scene: the lights, their flames and glows, drops, and the garden with its butterflies
  const VS_SPR = `#version 300 es
precision highp float;
in vec2 aQ; in vec4 iP; in vec4 iUV; in vec4 iC; in vec4 iR;
uniform float uAsp;
out vec2 vT; out vec4 vC; out float vAdd; out float vFog;
void main(){
  float c = cos(iR.x), s = sin(iR.x);
  vec2 p = vec2(aQ.x * iP.z * uAsp, aQ.y * iP.w); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  gl_Position = vec4(iP.xy + vec2(p.x / uAsp, p.y), 0., 1.);
  vT = mix(iUV.xy, iUV.zw, aQ * .5 + .5); vC = iC; vAdd = iR.y; vFog = iR.z;
}`;
  const FS_SPR = `#version 300 es
precision highp float;
uniform sampler2D uAtlas; uniform vec3 uFogC;
in vec2 vT; in vec4 vC; in float vAdd; in float vFog; out vec4 o;
void main(){ vec4 t = texture(uAtlas, vT) * vec4(vC.rgb, 1.) * vC.a; t.rgb = mix(t.rgb, uFogC * t.a, vFog); o = vec4(t.rgb, t.a * (1. - vAdd)); }   // what is far off is taken by the haze`;

  // ---------- gold. The healed heart is drawn in two places, in the scene itself once it is out of the water and in a
  // small picture of its own while it lies in it, and has to be the same gold in both. Its colours are chosen as they
  // should arrive on the screen; 'untone' turns such a colour into the amount of light that the scene's last step (which
  // presses bright light into what a screen can show) will bring back to it.
  const G_GOLD = `
vec3 untone(vec3 y){ y = clamp(y, 0., 0.985); vec3 a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03; return (b + sqrt(b * b + 0.56 * y * a)) / (2. * a); }
// Round as a cushion: upright at its edge, level in the middle. 'g' is the way out of the heart, measured broadly, so
// that along the heart's middle lines, where the nearest edge changes sides, it fades out and leaves no crease.
vec3 puff(vec2 g, float sd){ float w = 1. - clamp(-sd / 0.52, 0., 1.); g *= min(1., 1. / max(length(g), 1e-4)); return normalize(vec3(g * w * 1.25, sqrt(max(1. - w * w, 0.)) + 0.10)); }
vec3 goldLook(vec3 n, vec2 q, float glow, float back, float tm){
  vec3 r = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.), L = normalize(vec3(-0.40, 0.62, 0.68));
  float top = smoothstep(-0.40, 0.95, r.y + 0.30 * q.y);
  float sheen = 0.5 + 0.5 * sin(dot(q, vec2(1.7, 2.3)) - tm * 0.5 + 2.2 * n.x);          // something bright passing slowly over it, as over still water
  float e = 0.14 + 0.84 * top * (0.80 + 0.20 * sheen) + 0.34 * smoothstep(0.30, 1., -r.y) * (1. - n.z) + 0.30 * glow * n.z;
  e -= 0.10 * exp(-pow((r.y + 0.10) / 0.12, 2.)) * (1. - n.z * n.z);                      // the dark line where, in metal, sky meets ground
  vec3 c = mix(vec3(0.155, 0.042, 0.004), vec3(0.807, 0.402, 0.034), smoothstep(0., 0.62, e));
  c = mix(c, vec3(1.0, 0.730, 0.223), smoothstep(0.50, 1.0, e));
  float sp = max(dot(r, L), 0.);
  c += vec3(1.0, 0.94, 0.72) * (0.85 * pow(sp, 44.) + 0.16 * pow(sp, 6.));
  c += back * vec3(0.80, 0.88, 1.0) * pow(1. - n.z, 2.6) * (0.50 + 0.50 * n.y) * 0.8;     // the moon's light coming round its edge
  return c;
}
`;

  // ---------- the picture itself, worked out for every pixel from the ray of sight through it: sky above the far edge,
  // and below it the stone, or the pool. In the pool the ray meets the water, where part of the light is the sky
  // mirrored (more of it the flatter the ray lies), and the rest comes up from the floor, bent on its way out.
  const FS_SCENE = `#version 300 es
precision highp float;
precision highp sampler2D;
${G_EYE}
${RIPPLES}
${G_GOLD}
in vec2 vNdc; out vec4 o;
uniform float uTime, uPxH, uAngPx, uExpo, uSlopeK, uAmb, uMicro, uMoonR, uMoonLit, uSkyFade;
uniform vec3 uCam, uCF, uCR, uCU;
uniform vec4 uPool, uReveal;
uniform sampler2D uSim, uLight, uFloor, uRip, uMarble, uRefl, uMoonTex;
uniform vec3 uMoonDir, uMoonX, uMoonY, uSunL;
uniform vec3 uZen, uHor, uMoonCol, uMoonFace, uGlowCol, uAmbCol, uWarm, uLr0, uGlint, uCorona;
uniform vec3 uGhP, uRing; uniform vec4 uGh, uSunkB; uniform vec2 uInlay, uGhT; uniform float uGhR, uMoonRefl; uniform sampler2D uSunk;     // the healed heart: where it is; its size, how much it is there, its own light, the moon behind it. And the heart in the water.
uniform vec4 uCloud, uCloudT; uniform float uWet, uFogD;     // the clouds: how much of them, how lit, where they have drifted to. And how wet the stone is, how thick the air.
const float MIST = 0.62;
const vec3 GOLD = vec3(1.0, 0.74, 0.32);

float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }

// ----- the sky
vec3 skyBase(vec3 d){
  vec3 c = mix(uZen, uHor, pow(1. - clamp(d.y, 0., 1.), 6.));
  float ma = acos(clamp(dot(d, uMoonDir), -1., 1.));
  c += uGlowCol * (0.20 * exp(-ma * ma * 70.) + 0.022 * exp(-ma * 4.2));
  float rg = (ma - uRing.x) * uRing.y;                                              // a ring of light going out from the heart
  return c + vec3(0.50, 0.58, 0.86) * uRing.z * exp(-rg * rg);
}
vec3 hills(vec3 c, vec3 d, float ap){
  float az = atan(d.x, d.z);
  float h1 = 0.034 + 0.013 * sin(az * 4.1 + 1.3) + 0.007 * sin(az * 9.7 + 0.4) + 0.003 * sin(az * 21.3 + 2.1);
  float h2 = 0.015 + 0.008 * sin(az * 6.3 + 4.0) + 0.004 * sin(az * 15.1 + 1.0);
  c = mix(c, uHor * 0.50, (1. - smoothstep(h1 - ap, h1 + ap, d.y)) * 0.85);
  c = mix(c, uHor * 0.30, 1. - smoothstep(h2 - ap, h2 + ap, d.y));
  return mix(c, uHor * MIST, exp(-max(d.y, 0.) * 55.));
}
// the moon's face at a direction: sharp, or spread out by 'blur' (radians) when it is seen in rough water
vec3 moonAt(vec3 d, float blur, float ap, float gain, out float cover){
  cover = 0.;
  if (dot(d, uMoonDir) < 0.5) return vec3(0.);
  vec2 q = vec2(dot(d, uMoonX), dot(d, uMoonY)) / uMoonR; float r = length(q);
  float sharp = 1. - smoothstep(0.12, 0.7, blur / uMoonR);
  vec3 c = vec3(0.);
  if (sharp > 0. && r < 1.06) {
    float z = sqrt(max(1. - r * r, 0.));
    float lit = smoothstep(-0.02, 0.10, dot(vec3(q, z), uSunL));
    float alb = textureLod(uMoonTex, q * .5 + .5, 0.).r;
    float aa = 1.5 * ap / uMoonR, edge = 1. - smoothstep(1. - aa, 1. + aa, r);
    c = uMoonFace * gain * edge * sharp * (lit * (0.34 + 0.66 * alb) * (0.78 + 0.22 * z) + 0.004);
    cover = edge * sharp;
  }
  if (sharp < 1.) {
    float s2 = uMoonR * uMoonR * 0.5 + blur * blur * 2.;
    c += uMoonFace * gain * (0.62 * uMoonLit) * (1. - sharp) * (uMoonR * uMoonR * 0.5 / s2) * exp(-r * r * uMoonR * uMoonR / (2. * s2));
  }
  return c;
}
float stars(vec3 d, float ap){
  float el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, d.z);
  vec2 p = vec2(az * cos(el * 0.9), el) * 46.;
  vec2 g = floor(p), f = p - g, h = hash22(g);
  float pres = step(hash12(g + 31.7), 0.40), mag = pow(hash12(g + 5.3), 6.);
  float dist = length(f - (0.2 + 0.6 * h)) / 46., rad = ap * (0.70 + 0.85 * mag);
  float tw = 0.78 + 0.22 * sin(uTime * (1.2 + 3.0 * h.x) + 40. * h.y);
  return pres * (0.16 + 3.0 * mag) * tw * exp(-dist * dist / (rad * rad));
}
// ----- clouds: a layer high over the garden, seen from below and from far off, so that it lies in long shapes that
// close up toward the far edge. It keeps a little clear of the heart, and what is near the heart takes its light:
// most where the cloud is thin and nothing lies between, so that every cloud there has a bright edge.
float cloudN(vec2 p, float lod){
  return 0.58 * textureLod(uMarble, p * 0.9 + uCloudT.xy, lod).r + 0.42 * textureLod(uMarble, vec2(p.y, -p.x) * 1.47 + uCloudT.zw, lod + 0.7).a;
}
vec4 clouds(vec3 d, float blur, float ap){
  if (uCloud.x <= 0.002 || d.y <= 0.) return vec4(0.);
  float el = d.y + 0.32; vec2 p = d.xz / el;
  float lod = log2(max((ap + blur) * 276. / (el * el), 1.));
  float ma = acos(clamp(dot(d, uMoonDir), -1., 1.));
  float n = cloudN(p, lod) * 0.86, th = 0.86 - 0.50 * uCloud.x;
  bool own = blur <= 0. && uCloud.w < .5;                                    // seen itself, not in water (and the device not short of time)
  n += own ? 0.14 * textureLod(uMarble, p * 3.3 + uCloudT.xy * 2.6, lod + 1.9).r : 0.07;
  n -= 0.17 * exp(-ma * ma * 20.);
  float dens = smoothstep(th, th + 0.25, n);
  if (dens <= 0.) return vec4(0.);
  float occ = dens * 0.55, lit = 0.85 * exp(-ma * ma * 5.5) + 0.15 * exp(-ma * 2.0);
  if (own && lit > 0.03) {                                                   // how much cloud lies on the way to the heart (not asked where its light hardly reaches)
    vec2 to = uMoonDir.xz / (uMoonDir.y + 0.32) - p; float L = length(to);
    occ = smoothstep(th - 0.03, th + 0.3, cloudN(p + to / max(L, 1e-3) * min(L, 0.12), lod + 1.) * 0.86 + 0.07);
  }
  float got = lit * exp(-occ * 3.0) * (0.25 + 0.75 * exp(-dens * 1.7));     // how much of the heart's light reaches this part of it
  vec3 hl = mix(vec3(0.56, 0.68, 1.0), vec3(1.0, 0.80, 0.47), smoothstep(0.06, 0.42, got) * (1. - smoothstep(0.3, 1.0, ma)));       // gold where it is bright and near, the moon's own cold light where it is dim
  return vec4(vec3(0.018, 0.024, 0.050) * (1.25 - 0.6 * dens) * uCloud.z + hl * got * (uCloud.y * (own ? 1.15 : 1.9)), dens * 0.96);
}
vec3 sky(vec3 d, float blur, float starK, float ap, float gain){
  vec3 c = skyBase(d); float cover;
  vec3 m = moonAt(d, blur, ap, gain, cover);
  if (starK <= 0.) return hills(c + m, d, ap + blur);                        // (the stone shows the sky too dimly for its clouds to be worth finding)
  vec4 cl = clouds(d, blur, ap);
  if (cl.a < 0.985) c += vec3(0.80, 0.86, 1.0) * stars(d, ap) * starK * (1. - cover) * (1. - cl.a) * smoothstep(0.0, 0.07, d.y);
  return hills(mix(c + m, cl.rgb, cl.a), d, ap + blur);
}

// ----- the healed heart, out of the water: a flat thing standing square to the eye, as far off as it has risen. 'soft'
// is how wide its edge is drawn, in its own units: a pixel, or more where it is seen in rough water.
vec4 heartPic(vec2 q, float soft){
  float far = max(abs(q.x), abs(q.y));
  if (far > 2.7) return vec4(0.);
  vec2 qc = clamp(q, -1.45, 1.45);
  float sd = sdH(qc) + length(q - qc), a = clamp(0.5 - sd / soft, 0., 1.);
  vec3 c = vec3(0.);
  if (a > 0.) {
    vec2 e = vec2(max(soft, 0.13), 0.);
    vec2 g = vec2(sdH(qc + e.xy) - sdH(qc - e.xy), sdH(qc + e.yx) - sdH(qc - e.yx)) / (2. * e.x);
    c = untone(goldLook(puff(g, sd), q, uGh.z, uGh.w, uTime));
  }
  // round it: the light of the moon it stands before, in a ring and in faint slow rays, and a little of its own
  float d = max(sd, 0.) + soft * 0.5, an = atan(q.y - 0.06, q.x);
  float rays = 0.7 + 0.3 * sin(an * 7. + 1.7 * sin(an * 3. + uTime * 0.21) + uTime * 0.13);
  vec3 cor = uCorona * uGh.w * (0.95 * exp(-d * 15.) + 0.42 * exp(-d * 4.) * rays + 0.07 * exp(-d * 1.9)) + vec3(1.0, 0.62, 0.20) * uGh.z * 0.26 * exp(-d * 5.);
  cor = untone(cor) * (1. - smoothstep(1.5, 2.65, length(q - vec2(0., 0.06))));
  return vec4(c * a + cor * (1. - a), a) * uGh.y;
}
vec4 heartSeen(vec3 rd, float ap){
  float tt = dot(uGhP - uCam, uCF) / max(dot(rd, uCF), 1e-4);
  vec3 X = uCam + rd * tt - uGhP; vec2 q = vec2(dot(X, uCR), dot(X, uCU)) / uGh.x;
  vec4 c = heartPic(vec2(uGhT.x * q.x + uGhT.y * q.y, uGhT.x * q.y - uGhT.y * q.x), max(tt * ap * 1.3 / uGh.x, 1e-4));       // leaning as it leans
  return c * clamp((uCam.y + rd.y * tt + RIM) / (tt * ap) + .5, 0., 1.);       // none of what is still under the water
}
// and as the water mirrors it: the same heart, turned over, as far below the water as it is above
vec4 heartMirror(vec3 B, vec3 r, float blur, float ap){
  vec3 rm = vec3(r.x, -r.y, r.z), Pm = vec3(uGhP.x, -2. * RIM - uGhP.y, uGhP.z);
  float dn = dot(rm, uCF); if (dn < 1e-3) return vec4(0.);
  float tt = dot(Pm - B, uCF) / dn; if (tt <= 0.) return vec4(0.);
  vec3 X = B + rm * tt - Pm; vec2 q = vec2(dot(X, uCR), -dot(X, uCU)) / uGh.x;
  return heartPic(vec2(uGhT.x * q.x + uGhT.y * q.y, uGhT.x * q.y - uGhT.y * q.x), (length(B - uCam) + tt) * (ap + blur) * 1.3 / uGh.x);
}

// ----- stone
vec3 marble(vec2 p, float fp, out float gold){
  vec4 a = textureLod(uMarble, p * 0.31, log2(max(fp * 0.31 * 256., 1.)));
  vec4 b = textureLod(uMarble, p * 1.9 + a.rg * 0.2, log2(max(fp * 1.9 * 256., 1.)));
  float vein = clamp(pow(a.g, 5.) * 1.1 + pow(b.g, 8.) * 0.45, 0., 1.);
  gold = smoothstep(0.62, 0.92, a.a) * smoothstep(0.30, 0.75, pow(a.g, 3.));
  return vec3(0.80, 0.80, 0.79) * (0.78 + 0.22 * a.r + 0.06 * (b.b - .5)) * (1. - 0.26 * vein);
}
vec2 wallOut(vec2 xz){   // the level way out of the pool, at a point on its wall
  const vec2 e = vec2(0.03, 0.);
  vec2 g = vec2(heartSD(xz + e.xy) - heartSD(xz - e.xy), heartSD(xz + e.yx) - heartSD(xz - e.yx));
  return g / max(length(g), 1e-5);
}
vec3 wallStone(vec3 P, float fp){ float g; return marble(vec2(P.x + P.z * 0.7, P.y * 2.5 + P.z * 0.3), fp, g); }

vec3 deckCol(vec3 A, vec3 rd, float tA, float sdA, float sdW, vec2 gw, vec2 hA, float ap){
  float fp = tA * ap / max(-rd.y, 0.04);
  float gold; vec3 alb = marble(A.xz, fp, gold);
  vec2 jf = (0.5 - abs(fract(A.xz / 1.25 + vec2(0.5, 0.21)) - 0.5)) * 1.25;       // the joints between the slabs
  float jw = 0.0035 + fp * 0.8;
  alb *= 1. - 0.55 * (1. - smoothstep(0., jw, min(jf.x, jf.y))) * (0.0035 / jw);
  float bev = 1. - smoothstep(0., 0.010, sdW);                                     // the rounded lip of the pool
  vec3 n = normalize(vec3(-gw.x * bev * 0.6, 1., -gw.y * bev * 0.6));
  gold = clamp(0.5 + (sdA - 0.050) / uPxH, 0., 1.) * clamp(0.5 + (0.063 - sdA) / uPxH, 0., 1.);   // a line of gold round it
  vec3 lit = uAmbCol + uMoonCol * 0.30 * max(dot(n, uMoonDir), 0.) / 0.23;
  lit += uWarm * 0.5 * textureLod(uLight, hA / LMR * .5 + .5, 0.).g * (1. - smoothstep(1.02, 1.27, max(abs(hA.x), abs(hA.y))));
  vec3 c = alb * lit * (1. - 0.22 * uWet);                                         // wet stone is darker, and shows more of the sky
  vec3 r = reflect(rd, n); r.y = abs(r.y) + 1e-3; r = normalize(r);
  float fr = 0.045 + 0.955 * pow(1. - max(dot(-rd, n), 0.), 5.);
  vec3 env = sky(r, 0.03 + fp * 0.4, 0., ap * 4., 2.5);
  c = mix(c, env, min(fr * (0.8 + 0.5 * uWet), 0.97));
  if (uWet > 0.) {                                                                 // and the heart, as a wet road shows a low light: a long way of gold toward the eye
    float ca = dot(normalize(r.xz), normalize(uMoonDir.xz));
    c += GOLD * (uWet * uGh.w * 0.34 * (0.25 + 0.75 * fr) * pow(max(ca, 0.), 420.) * exp(-abs(r.y - uMoonDir.y) * 2.2) * (0.55 + 0.9 * alb.r));
  }
  c = mix(c, GOLD * (env * 2.6 + lit * 0.5), gold);
  return c * (1. - 0.4 * (1. - smoothstep(0., 0.005, sdW)));
}

vec3 poolCol(vec3 rd, vec3 A, float sdA, vec3 B, float sdB, vec2 dBx, vec2 dBy, float ap){
  float fpB = length(B - uCam) * ap / max(-rd.y, 0.04);
  float wall = clamp(0.5 + sdB / uPxH, 0., 1.);        // 1: the ray meets the far wall above the water
  vec3 cw = vec3(0.), cs = vec3(0.);
  if (wall > 0.) {
    vec3 P = mix(A, B, clamp(sdA / (sdA - sdB), 0., 1.)); vec2 go = wallOut(P.xz);
    vec4 L = textureLod(uLight, toH(ndc0(vec3(P.x, 0., P.z))) / LMR * .5 + .5, 0.);
    vec3 lit = uAmbCol * 0.9 + uMoonCol * 0.8 * max(dot(vec3(-go.x, 0., -go.y), uMoonDir), 0.) + uWarm * 0.6 * L.g + uMoonCol * 0.10 * L.r;
    cw = wallStone(P, fpB) * lit * (0.62 + 0.38 * smoothstep(0., 0.6, (P.y + RIM) / RIM));
  }
  if (wall < 1.) {
    // the surface: the rings that travel, and the small ripples that never stop
    vec4 sm = textureGrad(uSim, (B.xz - uPool.xy) * uPool.zw, dBx * uPool.zw, dBy * uPool.zw);
    vec2 sl = sm.ba * uSlopeK;
    float zf = calm(B.z), amb = uAmb * mix(1., FAR_A, zf), mic = uMicro * mix(1., FAR_M, zf);
    vec2 s1 = textureGrad(uRip, B.xz * RS1 + uTime * V1, dBx * RS1, dBy * RS1).rg - .5;
    vec2 s2 = textureGrad(uRip, ROT * B.xz * (RS1 * 1.17) + uTime * V2, ROT * dBx * (RS1 * 1.17), ROT * dBy * (RS1 * 1.17)).rg - .5;
    float Lmaj = max(length(dBx), length(dBy)), lm = log2(max(Lmaj * RS2 * 256., 1.)) - 0.7;      // the smallest ripples: where a pixel no longer shows them they only roughen the mirror
    vec2 m1 = textureLod(uRip, B.xz * RS2 + uTime * vec2(-0.021, 0.030), lm).rg - .5;
    vec2 m2 = textureLod(uRip, ROT2 * B.xz * (RS2 * 1.31) + uTime * vec2(0.026, 0.011), lm).rg - .5;
    sl += (s1 + s2 * ROT) * amb + (m1 + m2 * ROT2) * mic;
    float k1 = Lmaj * RS1 * 256. / 9., k2 = Lmaj * RS2 * 256. / 9.;
    float rough = sqrt(0.031 * (amb * amb * (1. - exp(-2. * k1 * k1)) + mic * mic * (1. - exp(-2. * k2 * k2))));   // ripples too small to see roughen the mirror
    vec3 n = normalize(vec3(-sl.x, 1., -sl.y));
    float F = 0.02 + 0.98 * pow(1. - max(dot(-rd, n), 0.), 4.);

    // mirrored: the wall just above the water, or the sky, and the lights that float
    vec3 r = reflect(rd, n); if (r.y < 0.03) { r.y = 0.03; r = normalize(r); }
    vec3 Cw = B + r * (RIM / r.y);
    float wr = clamp(0.5 + heartSD(Cw.xz) / (uPxH * 2.), 0., 1.);
    vec3 refl = vec3(0.); float hma = 0.;
    if (wr < 1.) {
      refl = sky(r, rough * 2., 1., ap + rough * 2., 4. * uMoonRefl);
      if (uGh.y > 0.) { vec4 hm = heartMirror(B, r, rough * 2., ap); refl = refl * (1. - hm.a) + hm.rgb * uGhR; hma = hm.a; }
      vec3 Q = B + vec3(r.x, -r.y, r.z) * 0.3 - uCam;
      vec4 rb = textureLod(uRefl, vec2(dot(Q, uCR), dot(Q, uCU)) / (max(dot(Q, uCF), 1e-3) * uTan) * .5 + .5, 0.);
      refl = refl * (1. - rb.a) + rb.rgb * rb.rgb * 5.0;
    }
    if (wr > 0.) refl = mix(refl, wallStone(vec3(Cw.x, -RIM * .5, Cw.z), fpB) * (uAmbCol * 0.9 + uMoonCol * 0.05), wr);

    // seen through the water: the floor, or the wall below the surface
    vec3 t = refract(rd, n, 1. / IOR);
    float tl = DEPTH / max(-t.y, 0.05); vec3 D = B + t * tl; float sdD = heartSD(D.xz);
    float wu = clamp(0.5 + sdD / (uPxH * 2.), 0., 1.), path = tl;
    vec3 under = vec3(0.); vec4 sk = vec4(0.);
    if (wu < 1.) {
      vec2 rh = restH(D), hD = rh / LMR * .5 + .5;
      vec4 L = textureLod(uLight, hD, 0.), art = textureLod(uFloor, hD, 0.);
      float gd; vec3 alb = marble(D.xz * 1.3 + 7.1, fpB, gd) * 1.06;
      vec2 dl = (0.5 - abs(fract(vec2(D.x + D.z, D.x - D.z) / 0.30) - 0.5)) * 0.30;      // tiles set on the diagonal
      float jw = 0.003 + fpB * 0.8;
      alb *= 1. - 0.42 * (1. - smoothstep(0., jw, min(dl.x, dl.y))) * (0.003 / jw);
      float cab = 1. - smoothstep(0.016, 0.018 + fpB, dl.x + dl.y);                       // a small gold stone where four meet
      vec3 lit = uAmbCol * 1.5 + uMoonCol * L.r + uWarm * L.g;
      float ao = 0.55 + 0.45 * smoothstep(0., 0.09, -sdD * 0.24 * D.z);
      alb *= 1. - 0.5 * clamp(art.r - art.g, 0., 1.);                                    // the bed the gold is set in
      vec3 gold = vec3(1.42, 0.64, 0.13) * (lit * 0.80 + vec3(0.06, 0.04, 0.01));
      under = mix(alb * lit, gold, cab * 0.9);
      under = mix(under, gold * uInlay.x + vec3(1.25, 0.60, 0.13) * uInlay.y, art.g) * ao;      // the letters take light from the heart
      if (uSunkB.w > 0.) {                                                                   // the heart, lying in the water
        vec2 su = (rh - uSunkB.xy) * uSunkB.z;
        if (max(abs(su.x), abs(su.y)) < 1.) sk = textureLod(uSunk, su * .5 + .5, 0.) * uSunkB.w * (1. - wu) * vec4(vec3(0.66 + 0.36 * min(L.r, 2.2)), 1.);
      }
    }
    if (wu > 0.) {
      float k = clamp(sdB / (sdB - sdD), 0., 1.); vec3 P = B + t * tl * k; vec2 go = wallOut(P.xz);
      float hgt = (P.y + RIM + DEPTH) / DEPTH;
      vec4 L = textureLod(uLight, restH(P + uLr0 * ((P.y + RIM + DEPTH) / -uLr0.y)) / LMR * .5 + .5, 0.);
      vec3 lit = uAmbCol * 1.3 + uMoonCol * L.r * (0.35 + 0.65 * max(dot(vec3(-go.x, 0., -go.y), -uLr0), 0.)) + uWarm * L.g * 0.8;
      under = mix(under, wallStone(P, fpB) * lit * (0.5 + 0.5 * smoothstep(0., 0.4, hgt)), wu);
      path = mix(tl, tl * k, wu);
    }
    vec3 T = exp(-vec3(0.60, 0.13, 0.07) * (path + 0.3));     // water keeps the red: the deeper the look, the bluer
    under = (under * T + vec3(0.004, 0.016, 0.026) * (1. - T.r) * (uMoonCol.b + 0.2)) * mix(1., 0.40, zf);   // the far water is left darker, so that it shows the sky
    under = under * (1. - sk.a) + sk.rgb;
    under *= 1. - 0.85 * hma;                                  // where the heart is mirrored, its light is what the eye takes
    cs = mix(under, refl, F);
    cs += uGlint * 0.42 * pow(max(dot(r, uMoonDir), 0.), 90.) * (1. - wr);            // moonlight caught on the near side of every ripple
    cs += uMoonCol * 0.04 * (1. - smoothstep(0., uPxH * 3., -sdB));
  }
  return mix(cs, cw, wall);
}

void main(){
  vec2 tn = vNdc * uTan;
  vec3 rd = normalize(uCF + tn.x * uCR + tn.y * uCU);
  float ap = uAngPx / (1. + dot(tn, tn));
  vec3 rg = rd; rg.y = min(rg.y, -1.5e-3);
  float tA = uCam.y / -rg.y;
  vec3 A = uCam + rg * tA, B = uCam + rg * ((uCam.y + RIM) / -rg.y);
  vec2 hA = toH(ndc0(A)); float sdA = sdH(hA), sdB = heartSD(B.xz);
  vec2 gA = vec2(dFdx(sdA), dFdy(sdA)), ax = dFdx(A.xz), ay = dFdy(A.xz), dBx = dFdx(B.xz), dBy = dFdy(B.xz);
  vec3 col;
  if (rd.y >= 0.) col = sky(rd, 0., 1., ap, 1.) * uSkyFade;
  else {
    float cov = clamp(0.5 - sdA / uPxH, 0., 1.);
    vec3 cd = vec3(0.), cp = vec3(0.);
    if (cov < 1.) {
      vec2 gn = gA / max(length(gA), 1e-9) * uPxH;
      float det = ax.x * ay.y - ax.y * ay.x; det = abs(det) > 1e-14 ? det : 1e-14;
      vec2 gw = vec2(gn.x * ay.y - gn.y * ax.y, ax.x * gn.y - ay.x * gn.x) / det;
      float G = max(length(gw), 1e-6);
      cd = deckCol(A, rd, tA, sdA, sdA / G, gw / G, hA, ap);
    }
    if (cov > 0.) cp = poolCol(rd, A, sdA, B, sdB, dBx, dBy, ap);
    col = mix(cd, cp, cov);
    col = mix(col, uHor * MIST, 1. - exp(-pow(max(tA - 2.5, 0.) / uFogD, 1.4)));
    float rw = uReveal.w * max(1., tA * tA * 0.11);                                // the light spreading from where the heart went in: further off, its edge is wider on the ground, so that it is as soft to the eye
    col *= mix(uSkyFade, 1., 1. - smoothstep(uReveal.z - rw, uReveal.z, distance(A.xz, uReveal.xy)));
  }
  if (uGh.y > 0.) { vec4 hc = heartSeen(rd, ap); col = col * (1. - hc.a) + hc.rgb; }
  col *= uExpo;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
  col += (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 255.;
  o = vec4(col, 1.);
}`;

  // ---------- where the eye stands, and what it looks at. The world is measured in eye-heights: the stone is the plane
  // y = 0, the eye is 1 above it, the water lies a little below the stone and the floor below that.
  const TY = 0.62, RIM = 0.03, DEPTH = 0.32, IOR = 1.333, LMR = 1.3;
  const SPOT = [0, 0.27], HEART_K = 0.17;                    // where on the screen-heart the heart goes into the water, and the healed heart's size beside the pool's
  let TX = 0.3, W = 0, H = 0, DPR = 1, dprCap = Math.min(window.devicePixelRatio || 1, 2), hpx = 100, heartPx = 50;
  const cam0 = { p: [0, 1, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] }, cam = { p: [0, 1, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] };
  const HB = [0, 0, 1, 1];                                   // where the heart sits on the screen: its middle and the size of one of its units
  const pool = { x0: 0, z0: 0, wx: 1, wz: 1, nx: 2, nz: 2, cell: 0.0075 };
  const moon = { dir: [0, 0.2, 1], x: [1, 0, 0], y: [0, 1, 0], r: 0.03, sun: [0, 0, 1], lit: 0.5, ldir: [0, -1, 0], lr0: [0, -1, 0], ndc: [0, 0], off0: [0, 0], G: [0, 0, 0, 0] };

  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function rayDir(c, nx, ny) { return norm([c.f[0] + nx * TX * c.r[0] + ny * TY * c.u[0], c.f[1] + nx * TX * c.r[1] + ny * TY * c.u[1], c.f[2] + nx * TX * c.r[2] + ny * TY * c.u[2]]); }
  function onPlane(c, nx, ny, y) { const d = rayDir(c, nx, ny); if (d[1] > -1e-4) return null; const t = (c.p[1] - y) / -d[1]; return [c.p[0] + d[0] * t, c.p[2] + d[2] * t]; }
  function project(c, x, y, z) {
    const vx = x - c.p[0], vy = y - c.p[1], vz = z - c.p[2], zc = vx * c.f[0] + vy * c.f[1] + vz * c.f[2];
    return [(vx * c.r[0] + vy * c.r[1] + vz * c.r[2]) / (zc * TX), (vx * c.u[0] + vy * c.u[1] + vz * c.u[2]) / (zc * TY), zc];
  }
  const hToNdc = (hx, hy) => [HB[0] + hx * HB[2], HB[1] + hy * HB[3]];
  function hToWater(hx, hy) { const n = hToNdc(hx, hy); return onPlane(cam0, n[0], n[1], -RIM); }      // the place on the water seen at a point of the screen-heart
  function worldToH(x, z) { const p = project(cam0, x, 0, z); return [(p[0] - HB[0]) / HB[2], (p[1] - HB[1]) / HB[3]]; }
  function restH(x, z) { // where a point of the floor is seen on the screen-heart, through still water
    const lx = x - cam0.p[0], lz = z - cam0.p[2], L = Math.max(Math.hypot(lx, lz), 1e-4), hw = cam0.p[1] + RIM; let s = L;
    for (let i = 0; i < 4; i++) { const q = 1 / Math.sqrt(s * s + hw * hw), st = (s * q) / IOR, c2 = 1 - st * st, c = Math.sqrt(c2); s -= (s + (DEPTH * st) / c - L) / (1 + (DEPTH * ((hw * hw * q * q * q) / IOR)) / (c2 * c)); }
    const p = project(cam0, cam0.p[0] + (lx * s) / L, -RIM, cam0.p[2] + (lz * s) / L);
    return [(p[0] - HB[0]) / HB[2], (p[1] - HB[1]) / HB[3]];
  }

  function hToFloor(hx, hy) { // the place on the floor seen at a point of the screen-heart, through still water
    const n = hToNdc(hx, hy), d = rayDir(cam0, n[0], n[1]), tt = (cam0.p[1] + RIM) / -d[1], eta = 1 / IOR, k = Math.sqrt(1 - eta * eta * (1 - d[1] * d[1]));
    return [cam0.p[0] + d[0] * tt + (eta * d[0] * DEPTH) / k, cam0.p[2] + d[2] * tt + (eta * d[2] * DEPTH) / k];
  }

  // The eye is set so that three things hold on any screen: the pool's outline is the heart, as large as fits; the moon
  // is in the sky near the top, with room round it for the heart that will cover it; and the moon's image in still
  // water falls on the pool's middle line, above the letters, at the place where the heart goes in.
  function compose() {
    TX = (TY * W) / H;
    let hp = Math.min((0.9 * W) / 1.073, 0.5 * H), fc = 0.6, th = 0.24, rm = 20, fm = 0.085;
    for (let tries = 0; tries < 10; tries++) {
      const half = hp / (2 * H), hs = HEART_K * hp; let ok = false;
      rm = Math.min(Math.max(20, 0.031 * H), 0.5 * hs); fm = Math.max(0.085, (hs + 12) / H);
      for (fc = 0.55; fc + half <= 0.905; fc += 0.004) {
        const fr = fc - SPOT[1] * half;
        th = (Math.atan((1 - 2 * fm) * TY) + Math.atan((1 - 2 * fr) * TY)) / 2;
        if (th - Math.atan((1 - 2 * (fc - half)) * TY) >= 7.6 * RAD) { ok = true; break; }
      }
      if (ok) break;
      hp *= 0.94;
    }
    hpx = hp; heartPx = HEART_K * hp;
    cam0.p = [0, 1, 0]; cam0.f = [0, -Math.sin(th), Math.cos(th)]; cam0.u = [0, Math.cos(th), Math.sin(th)]; cam0.r = [1, 0, 0];
    HB[0] = 0; HB[1] = 1 - 2 * fc; HB[2] = hp / W; HB[3] = hp / H;
    const tn = hToNdc(SPOT[0], SPOT[1]), d = rayDir(cam0, tn[0], tn[1]);
    moon.dir = [d[0], -d[1], d[2]];
    moon.x = norm([moon.dir[2], 0, -moon.dir[0]]); moon.y = cross(moon.dir, moon.x);
    const mp = project(cam0, moon.dir[0] * 100, 1 + moon.dir[1] * 100, moon.dir[2] * 100);
    moon.ndc = [mp[0], mp[1]];
    moon.r = (rm * 2 * TY) / H / (1 + (mp[0] * TX) ** 2 + (mp[1] * TY) ** 2);
    // the light that falls into the water comes from the moon's side but from higher up: it draws a better net
    const ls = norm([moon.dir[0], 1.6, moon.dir[2]]), eta = 1 / IOR;
    moon.ldir = [-ls[0], -ls[1], -ls[2]];
    moon.lr0 = [eta * moon.ldir[0], -Math.sqrt(1 - eta * eta * (1 - ls[1] * ls[1])), eta * moon.ldir[2]];
    // where that light lands on the floor, for each unit of depth, and how that moves when the surface tilts
    const land = function (sx, sz) {
      const nl = Math.hypot(sx, 1, sz), n = [-sx / nl, 1 / nl, -sz / nl], L = moon.ldir, c = n[0] * L[0] + n[1] * L[1] + n[2] * L[2], f = eta * c + Math.sqrt(1 - eta * eta * (1 - c * c));
      const r = [eta * L[0] - f * n[0], eta * L[1] - f * n[1], eta * L[2] - f * n[2]];
      return [r[0] / -r[1], r[2] / -r[1]];
    };
    const g0 = land(0, 0), e = 1e-3, ga = land(e, 0), gb = land(-e, 0), gc = land(0, e), gd = land(0, -e);
    moon.off0 = [DEPTH * g0[0], DEPTH * g0[1]];
    moon.G = [(DEPTH * (ga[0] - gb[0])) / (2 * e), (DEPTH * (ga[1] - gb[1])) / (2 * e), (DEPTH * (gc[0] - gd[0])) / (2 * e), (DEPTH * (gc[1] - gd[1])) / (2 * e)];
    // the pool in the world: the heart on the screen, laid back onto the stone
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of RING) { const n = hToNdc(p[0], p[1]), w = onPlane(cam0, n[0], n[1], 0); x0 = Math.min(x0, w[0]); x1 = Math.max(x1, w[0]); z0 = Math.min(z0, w[1]); z1 = Math.max(z1, w[1]); }
    const cell = Math.max(0.006, Math.sqrt(((x1 - x0) * (z1 - z0)) / 250000));
    pool.cell = cell; pool.nx = Math.ceil((x1 - x0) / cell) + 8; pool.nz = Math.ceil((z1 - z0) / cell) + 8;
    pool.x0 = x0 - 4 * cell; pool.z0 = z0 - 4 * cell; pool.wx = pool.nx * cell; pool.wz = pool.nz * cell;
    for (const k of ["p", "f", "r", "u"]) cam[k] = cam0[k].slice();
  }

  // ---------- the day it is. The moon shows the part of its face that is really lit tonight, and the pool carries one
  // floating light for every night since the evening the two families met, the last of them on the wedding night.
  let dateNow = null;
  const today = () => dateNow || new Date();
  function moonPhase(d) {
    const T = (d.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
    const D = (297.8501921 + 445267.1114034 * T) * RAD, M = (357.5291092 + 35999.0502909 * T) * RAD, Mp = (134.9633964 + 477198.8675055 * T) * RAD;
    const i = 180 - D / RAD - 6.289 * Math.sin(Mp) + 2.1 * Math.sin(M) - 1.274 * Math.sin(2 * D - Mp) - 0.658 * Math.sin(2 * D) - 0.214 * Math.sin(2 * Mp) - 0.11 * Math.sin(D);
    return { lit: (1 + Math.cos(i * RAD)) / 2, waxing: ((((D / RAD) % 360) + 360) % 360) < 180 };
  }
  function setMoonPhase() {
    const ph = moonPhase(today()), lit = clamp(ph.lit, 0.045, 1), phi = Math.acos(2 * lit - 1), psi = (ph.waxing ? -22 : 202) * RAD;
    moon.lit = lit; moon.sun = [Math.sin(phi) * Math.cos(psi), Math.sin(phi) * Math.sin(psi), Math.cos(phi)];
  }
  const FIRST = new Date(2026, 10, 6, 12), NIGHTS = 128;
  const nights = () => clamp(Math.floor((today().getTime() - FIRST.getTime()) / 86400000) + 1, 1, NIGHTS);

  // ---------- pictures worked out once on the processor: stone, small ripples, the moon's face
  function lattice(n, s) { let q = s >>> 0; const v = new Float32Array(n * n); for (let i = 0; i < n * n; i++) { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; v[i] = q / 4294967296; } return v; }
  function vnoise(v, n, x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const xa = ((xi % n) + n) % n, xb = (xa + 1) % n, ya = ((yi % n) + n) % n, yb = (ya + 1) % n;
    return lerp(lerp(v[ya * n + xa], v[ya * n + xb], ux), lerp(v[yb * n + xa], v[yb * n + xb], ux), uy);
  }
  function fbmMaker(base, oct, s) { // cloud-like noise over the unit square, repeating at its edges
    const L = []; for (let o = 0; o < oct; o++) L.push(lattice(base << o, s + o * 977));
    return (x, y) => { let a = 0, w = 0.5, tot = 0; for (let o = 0; o < oct; o++) { const n = base << o; a += w * vnoise(L[o], n, x * n, y * n); tot += w; w *= 0.5; } return a / tot; };
  }
  function marblePixels(N) {
    const f1 = fbmMaker(4, 5, 11), f2 = fbmMaker(3, 5, 23), f3 = fbmMaker(5, 4, 37), f4 = fbmMaker(2, 4, 51), fine = lattice(N, 71), px = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, w = f3(u, v) - 0.5, o = (y * N + x) * 4;
      px[o] = 255 * clamp(0.5 + (f1(u, v) - 0.5) * 2.2, 0, 1);
      px[o + 1] = 255 * (1 - Math.abs(2 * f2(u + w * 0.25, v + w * 0.25) - 1));
      px[o + 2] = 255 * fine[y * N + x];
      px[o + 3] = 255 * clamp(0.5 + (f4(u, v) - 0.5) * 2.4, 0, 1);
    }
    return px;
  }
  function rippleMaps(N) { // a surface made of many small waves crossing, repeating at its edges: its slopes, and how it curves
    const J = 30, kx = [], ky = [], am = [], ph = [];
    for (let j = 0; j < J; j++) { const k = 14 + 20 * Math.pow(rnd(), 0.8), a = rnd() * TAU; kx.push(Math.round(k * Math.cos(a))); ky.push(Math.round(k * Math.sin(a))); am.push(Math.pow(Math.hypot(kx[j], ky[j]) || 1, -1.3)); ph.push(rnd() * TAU); }
    const sx = new Float32Array(N * N), sy = new Float32Array(N * N), hxx = new Float32Array(N * N), hxy = new Float32Array(N * N), hyy = new Float32Array(N * N); let s2 = 0, h2 = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let a = 0, b = 0, c = 0, d = 0, e = 0;
      for (let j = 0; j < J; j++) { const th = (TAU * (kx[j] * x + ky[j] * y)) / N + ph[j], sn = am[j] * Math.sin(th), cs = am[j] * Math.cos(th) * TAU; a -= sn * kx[j]; b -= sn * ky[j]; c -= cs * kx[j] * kx[j]; d -= cs * kx[j] * ky[j]; e -= cs * ky[j] * ky[j]; }
      const i = y * N + x; sx[i] = a; sy[i] = b; hxx[i] = c; hxy[i] = d; hyy[i] = e; s2 += a * a + b * b; h2 += c * c + e * e;
    }
    const sd = Math.sqrt(s2 / (2 * N * N)), hd = Math.sqrt(h2 / (2 * N * N)), slope = new Uint8Array(N * N * 4), hess = new Uint8Array(N * N * 4), enc = (v, q) => 255 * clamp(0.5 + v / (8 * q), 0, 1);
    for (let i = 0; i < N * N; i++) { slope[i * 4] = enc(sx[i], sd); slope[i * 4 + 1] = enc(sy[i], sd); slope[i * 4 + 3] = 255; hess[i * 4] = enc(hxx[i], hd); hess[i * 4 + 1] = enc(hxy[i], hd); hess[i * 4 + 2] = enc(hyy[i], hd); hess[i * 4 + 3] = 255; }
    return { slope: slope, hess: hess, hk: hd / sd };
  }
  function moonPixels(N) {
    const f = fbmMaker(3, 5, 91), g = fbmMaker(9, 3, 97), px = new Uint8Array(N * N * 4), rays = [[0.30, 0.22, 0.05], [0.62, 0.70, 0.035], [0.72, 0.36, 0.03]];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N; let a = 0.58 + 0.42 * smooth(0.40, 0.60, f(u, v)) + (g(u, v) - 0.5) * 0.14;
      for (const r of rays) { const d = Math.hypot(u - r[0], v - r[1]); a += 0.28 * Math.exp((-d * d) / (r[2] * r[2])); }
      const o = (y * N + x) * 4; px[o] = px[o + 1] = px[o + 2] = 255 * clamp(a, 0, 1); px[o + 3] = 255;
    }
    return px;
  }

  // ---------- the small pictures: a glow, a flame, a falling drop, a glint, the floating light (a lotus of paper), a
  // small heart; and for the garden an orange tree and a strawberry plant, each twice over and each in two layers, leaves
  // and fruit, so that the fruit can come after the leaves; and a butterfly's wings and body.
  const ATW = 2048, ATH = 1024, OX = 1640, OY = 716, TW = 448, TH = 512, CW = 384, CH = 288;
  const rect = (x, y, w, h) => [x / ATW, 1 - (y + h) / ATH, (x + w) / ATW, 1 - y / ATH];
  const R_GLOW = rect(OX, OY, 128, 128), R_GLOWD = rect(OX, OY + 64, 128, 64), R_FLAME = rect(OX + 132, OY, 48, 96), R_SPARK = rect(OX + 220, OY, 64, 64), R_LOTUS = rect(OX, OY + 132, 192, 160), R_HEART = rect(OX + 292, OY + 2, 100, 100);
  const R_TREE = [[rect(16, 16, TW, TH), rect(480, 16, TW, TH)], [rect(944, 16, TW, TH), rect(1408, 16, TW, TH)]];
  const R_CLUMP = [[rect(16, 544, CW, CH), rect(416, 544, CW, CH)], [rect(816, 544, CW, CH), rect(1216, 544, CW, CH)]];
  const R_WING = [rect(16, 848, 128, 160), rect(160, 848, 128, 160)], R_BODY = rect(304, 848, 32, 112), R_PETAL = rect(360, 848, 40, 56);
  // the house at the end of the road: its front, and its lights each in a picture of its own, so that they can come on one by one
  const HOME_W = 224, HOME_H = 160, HOME_G = 150;            // the size of its picture, and the line of the ground in it
  const R_HOME = rect(656, 848, HOME_W, HOME_H), R_WIN = rect(432, 848, 56, 56), R_DOOR = rect(504, 848, 64, 84);

  // The garden is painted for the night it grows in: dark leaves, lit from above and from the side the heart is on
  // (the right; pictures used on the other side of the scene are turned over), and fruit that holds the light.
  const prng = function (s) { let q = s >>> 0; return () => (q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296; };
  const ramp = function (stops, v) { // the colour at v along a list of [at, red, green, blue]
    let i = 1; while (i < stops.length - 1 && v > stops[i][0]) i++;
    const a = stops[i - 1], b = stops[i], q = clamp((v - a[0]) / (b[0] - a[0]), 0, 1);
    return "rgb(" + Math.round(lerp(a[1], b[1], q)) + "," + Math.round(lerp(a[2], b[2], q)) + "," + Math.round(lerp(a[3], b[3], q)) + ")";
  };
  const LEAF = [[0, 7, 28, 25], [0.35, 14, 54, 38], [0.62, 30, 92, 50], [0.84, 84, 142, 62], [1, 170, 194, 98]];
  function treeArt(sv) { // where an orange tree's leaves and fruit are
    const R = prng(sv), cx = 224, cy = 200, rx = 176 + 14 * R(), ry = 160 + 12 * R(), lumps = [[cx, cy + 6, 0.62 * rx]];
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + R() * 0.5, d = 0.5 + 0.14 * R(); lumps.push([cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry * 0.92, (0.36 + 0.14 * R()) * rx]); }
    const inside = (x, y, m) => lumps.some(l => Math.hypot(x - l[0], y - l[1]) < l[2] - m), leaves = [], fruit = [], flowers = [];
    for (let k = 0; k < 6000 && leaves.length < 780; k++) {
      const x = cx + (R() * 2 - 1) * (rx + 20), y = cy + (R() * 2 - 1) * (ry + 20);
      if (!inside(x, y, 6)) continue;
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      leaves.push({ x: x, y: y, a: Math.atan2(y - cy, x - cx) + (R() - 0.5) * 2.6, len: 18 + 12 * R(), lit: clamp(0.44 + 0.42 * (0.45 * dx - 0.9 * dy) + (R() - 0.5) * 0.34, 0, 1) });
    }
    leaves.sort((p, q) => p.lit - q.lit);
    for (let k = 0; k < 900 && fruit.length < 15; k++) {
      const x = cx + (R() * 2 - 1) * rx, y = cy + (R() * 2 - 1) * ry;
      if (!inside(x, y, 26) || fruit.some(f => Math.hypot(x - f[0], y - f[1]) < 56)) continue;
      fruit.push([x, y, 15 + 4.5 * R(), R() * TAU]);
    }
    for (let k = 0; k < 400 && flowers.length < 12; k++) {
      const x = cx + (R() * 2 - 1) * rx, y = cy + (R() * 2 - 1) * ry;
      if (!inside(x, y, 14) || fruit.some(f => Math.hypot(x - f[0], y - f[1]) < 30)) continue;
      flowers.push([x, y, R() * TAU]);
    }
    return { lumps: lumps, leaves: leaves, fruit: fruit, flowers: flowers };
  }
  function clumpArt(sv) { // and a strawberry plant's
    const R = prng(sv), leaves = [], fruit = [], flowers = [];
    for (let k = 0; k < 17; k++) {
      const a = (-82 + (164 * (k + 0.5)) / 17 + (R() - 0.5) * 9) * RAD, back = k % 2;
      leaves.push({ a: a, L: (back ? 140 + 66 * R() : 72 + 52 * R()) * (1 - (0.28 * Math.abs(a)) / 1.4), back: back, s: (back ? 46 : 54) + 12 * R(), lit: 1 - Math.abs(a) / 1.5 });
    }
    leaves.sort((p, q) => q.back - p.back || q.L - p.L);
    for (let k = 0; k < 4; k++) flowers.push([(-56 + 37 * k + (R() - 0.5) * 16) * RAD, 186 + 50 * R(), R() * TAU]);
    for (let k = 0; k < 8; k++) { const side = k % 2 ? 1 : -1; fruit.push([192 + side * (44 + 35 * (k >> 1) + 12 * R()), 278 - (26 + 60 * R()), 31 + 9 * R(), side * (0.2 + 0.35 * R())]); }
    return { leaves: leaves, fruit: fruit, flowers: flowers };
  }
  const TREES = [treeArt(11), treeArt(29)], CLUMPS = [clumpArt(5), clumpArt(17)];

  function leafShape(g, x, y, ang, len, wid, col, rib) { // a pointed leaf, lying along 'ang'
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = col; g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, -wid, len / 2, 0); g.quadraticCurveTo(0, wid, -len / 2, 0); g.fill();
    if (rib) { g.strokeStyle = rib; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke(); }
    g.restore();
  }
  function blossom(g, x, y, r, turn) { // five white petals round a yellow middle
    g.fillStyle = "rgba(250,248,238,.96)";
    for (let k = 0; k < 5; k++) { const a = turn + (k / 5) * TAU; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.95, 0, TAU); g.fill(); }
    g.fillStyle = "rgb(250,204,70)"; g.beginPath(); g.arc(x, y, r * 0.62, 0, TAU); g.fill();
  }
  function paintTree(g, T, fruitLayer) {
    if (fruitLayer) {
      for (const f of T.fruit) {
        const r = f[2], gr = g.createRadialGradient(f[0] + r * 0.32, f[1] - r * 0.36, r * 0.08, f[0], f[1], r);
        gr.addColorStop(0, "rgb(255,228,146)"); gr.addColorStop(0.28, "rgb(255,172,50)"); gr.addColorStop(0.72, "rgb(240,122,16)"); gr.addColorStop(1, "rgb(170,68,8)");
        g.fillStyle = gr; g.beginPath(); g.arc(f[0], f[1], r, 0, TAU); g.fill();
        g.fillStyle = "rgba(120,60,10,.5)"; g.beginPath(); g.arc(f[0] - r * 0.08, f[1] - r * 0.64, r * 0.09, 0, TAU); g.fill();
        leafShape(g, f[0] - r * 0.5, f[1] - r * 0.92, -0.5 + Math.sin(f[3]) * 0.4, r * 1.5, r * 0.34, "rgb(40,104,52)", "rgba(210,230,150,.25)");
        leafShape(g, f[0] + r * 0.62, f[1] - r * 0.78, 0.7 + Math.cos(f[3]) * 0.4, r * 1.3, r * 0.3, "rgb(22,74,44)", null);
      }
      return;
    }
    const tg = g.createLinearGradient(196, 0, 254, 0); tg.addColorStop(0, "rgb(24,16,13)"); tg.addColorStop(0.55, "rgb(56,37,26)"); tg.addColorStop(1, "rgb(108,75,48)");
    g.fillStyle = tg; g.strokeStyle = tg; g.lineCap = "round";
    g.beginPath(); g.moveTo(196, 505); g.bezierCurveTo(212, 450, 205, 390, 211, 310); g.lineTo(239, 310); g.bezierCurveTo(242, 390, 237, 450, 254, 505); g.closePath(); g.fill();
    for (const b of [[224, 318, 150, 236, 13], [224, 310, 228, 190, 14], [226, 322, 300, 240, 12], [222, 330, 180, 282, 8], [228, 334, 276, 290, 8]]) { g.lineWidth = b[4]; g.beginPath(); g.moveTo(b[0], b[1]); g.quadraticCurveTo((b[0] + b[2]) / 2 + (b[2] - b[0]) * 0.1, b[1] - 10, b[2], b[3]); g.stroke(); }
    g.fillStyle = "rgb(6,24,22)"; for (const l of T.lumps) { g.beginPath(); g.arc(l[0], l[1], l[2] - 10, 0, TAU); g.fill(); }    // the crown's dark inside, then every leaf, the lit ones last
    for (const l of T.leaves) leafShape(g, l.x, l.y, l.a, l.len, l.len * 0.37, ramp(LEAF, l.lit), l.lit > 0.5 ? "rgba(214,232,156,.22)" : null);
    for (const f of T.flowers) blossom(g, f[0], f[1], 3.4, f[2]);
  }
  function leaflet(g, x, y, ang, s, c0, c1) { // a round, toothed leaflet growing from (x, y); 'ang' 0 is straight up
    g.save(); g.translate(x, y); g.rotate(ang);
    const gr = g.createLinearGradient(0, 0, 0, -s); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.fillStyle = gr; g.beginPath();
    for (let i = 0; i <= 36; i++) { const q = (i / 36) * TAU, tooth = 1 + 0.07 * Math.cos(q * 12), px = Math.sin(q) * s * 0.4 * tooth, py = -(0.5 - 0.5 * Math.cos(q)) * s * tooth; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.fill();
    g.strokeStyle = "rgba(196,228,156,.3)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.92);
    for (let k = 1; k <= 4; k++) { const f = 0.14 + 0.17 * k, w = s * 0.31 * Math.sin(Math.PI * f); g.moveTo(0, -s * (f - 0.08)); g.lineTo(w, -s * (f + 0.03)); g.moveTo(0, -s * (f - 0.08)); g.lineTo(-w, -s * (f + 0.03)); }
    g.stroke(); g.restore();
  }
  function berry(g, x, y, s, turn) { // a strawberry hanging from (x, y), s long
    g.save(); g.translate(x, y + s * 0.5); g.rotate(turn);
    const gr = g.createRadialGradient(-s * 0.14, -s * 0.2, s * 0.04, 0, 0, s * 0.72);
    gr.addColorStop(0, "rgb(255,112,96)"); gr.addColorStop(0.45, "rgb(232,30,46)"); gr.addColorStop(1, "rgb(128,6,26)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -0.42 * s);
    g.bezierCurveTo(0.3 * s, -0.56 * s, 0.52 * s, -0.36 * s, 0.46 * s, -0.08 * s); g.bezierCurveTo(0.4 * s, 0.24 * s, 0.16 * s, 0.5 * s, 0, 0.56 * s);
    g.bezierCurveTo(-0.16 * s, 0.5 * s, -0.4 * s, 0.24 * s, -0.46 * s, -0.08 * s); g.bezierCurveTo(-0.52 * s, -0.36 * s, -0.3 * s, -0.56 * s, 0, -0.42 * s); g.fill();
    g.fillStyle = "rgba(255,232,150,.92)";                                    // its seeds
    for (let r = 0; r < 5; r++) { const yy = (-0.24 + 0.16 * r) * s, hw = (0.36 - 0.075 * r) * s, n = 4 - (r > 2 ? 1 : 0) - (r > 3 ? 1 : 0); for (let k = 0; k < n; k++) { const xx = n > 1 ? -hw + (2 * hw * (k + (r % 2 ? 0.5 : 0.2))) / n : 0; g.beginPath(); g.ellipse(xx, yy, s * 0.022, s * 0.034, 0, 0, TAU); g.fill(); } }
    g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.ellipse(-s * 0.17, -s * 0.2, s * 0.09, s * 0.16, -0.5, 0, TAU); g.fill();
    for (let k = 0; k < 6; k++) leafShape(g, Math.cos((k / 6) * TAU) * s * 0.14, -0.45 * s + Math.sin((k / 6) * TAU) * s * 0.06, (k / 6) * TAU, s * 0.34, s * 0.09, k % 2 ? "rgb(46,118,56)" : "rgb(78,150,66)", null);
    g.restore();
  }
  function paintClump(g, C, fruitLayer) {
    const bx = 192, by = 278;
    g.lineCap = "round";
    if (fruitLayer) {
      for (const f of C.fruit) {
        g.strokeStyle = "rgb(72,126,62)"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(bx + (f[0] - bx) * 0.15, by - 8); g.quadraticCurveTo(bx + (f[0] - bx) * 0.7, f[1] - 46, f[0], f[1]); g.stroke();
        berry(g, f[0], f[1], f[2], f[3]);
      }
      return;
    }
    for (const l of C.leaves) {
      const tx = bx + Math.sin(l.a) * l.L, ty = by - Math.cos(l.a) * l.L * 0.95;
      g.strokeStyle = l.back ? "rgb(24,62,40)" : "rgb(52,104,58)"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.sin(l.a) * l.L * 0.35, by - Math.cos(l.a) * l.L * 0.75, tx, ty); g.stroke();
      const c0 = l.back ? "rgb(8,36,28)" : "rgb(15,58,36)", c1 = l.back ? ramp(LEAF, 0.36 + 0.22 * l.lit) : ramp(LEAF, 0.6 + 0.3 * l.lit);
      for (const d of [-1.08, 1.08, 0]) leaflet(g, tx, ty, l.a * 0.8 + d, l.s * (d ? 0.86 : 1), c0, c1);
    }
    for (const f of C.flowers) {
      const fx = bx + Math.sin(f[0]) * f[1], fy = by - Math.cos(f[0]) * f[1];
      g.strokeStyle = "rgb(66,120,60)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.sin(f[0]) * f[1] * 0.2, by - f[1] * 0.8, fx, fy); g.stroke();
      blossom(g, fx, fy, 6.2, f[2]);
    }
  }
  const bez = function (p, q) { const u = 1 - q; return [u * u * u * p[0] + 3 * u * u * q * p[2] + 3 * u * q * q * p[4] + q * q * q * p[6], u * u * u * p[1] + 3 * u * u * q * p[3] + 3 * u * q * q * p[5] + q * q * q * p[7]]; };
  function paintWing(g, v) { // the two wings of one side, white so that each butterfly can be given its own colour; they join the body at (8, 84)
    const F = [[8, 84, 24, 40, 70, 6, 118, 14], [118, 14, 126, 40, 104, 78, 70, 88], [70, 88, 46, 92, 22, 88, 8, 84]], B = [[8, 84, 36, 88, 86, 92, 100, 112], [100, 112, 108, 136, 84, 156, 56, 150], [56, 150, 32, 144, 14, 116, 8, 84]];
    for (const S of [B, F]) {
      g.save(); g.beginPath(); g.moveTo(S[0][0], S[0][1]); for (const s of S) g.bezierCurveTo(s[2], s[3], s[4], s[5], s[6], s[7]); g.closePath(); g.clip();
      const gr = g.createRadialGradient(8, 84, 4, 8, 84, 124); gr.addColorStop(0, "#fff"); gr.addColorStop(0.5, v ? "#f6f6f6" : "#eeeeee"); gr.addColorStop(1, v ? "#dedede" : "#d0d0d0");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 160);
      g.strokeStyle = "rgba(30,20,14," + (v ? 0.32 : 0.58) + ")"; g.lineWidth = v ? 0.9 : 1.3;
      for (let k = 1; k <= 6; k++) { const e = bez(S[1], k / 7); g.beginPath(); g.moveTo(8, 84); g.quadraticCurveTo((8 + e[0]) / 2 + 4, (84 + e[1]) / 2, e[0], e[1]); g.stroke(); }
      g.strokeStyle = "rgba(24,15,10,.94)"; g.lineWidth = v ? 11 : 20; g.beginPath(); g.moveTo(S[1][0], S[1][1]); g.bezierCurveTo(S[1][2], S[1][3], S[1][4], S[1][5], S[1][6], S[1][7]); g.stroke();
      g.lineWidth = v ? 4 : 7; g.beginPath(); g.moveTo(S[0][0], S[0][1]); g.bezierCurveTo(S[0][2], S[0][3], S[0][4], S[0][5], S[0][6], S[0][7]); g.stroke();
      g.fillStyle = "#fff";
      for (let k = 1; k <= 6; k++) { const e = bez(S[1], k / 7), d = Math.hypot(8 - e[0], 84 - e[1]), o = v ? 3 : 5.2; g.beginPath(); g.arc(e[0] + ((8 - e[0]) / d) * o, e[1] + ((84 - e[1]) / d) * o, v ? 1.3 : 1.9, 0, TAU); g.fill(); }
      if (v && S === B) { const e = bez(S[1], 0.45), d = Math.hypot(8 - e[0], 84 - e[1]), ex = e[0] + ((8 - e[0]) / d) * 24, ey = e[1] + ((84 - e[1]) / d) * 24; g.fillStyle = "rgba(24,15,10,.9)"; g.beginPath(); g.arc(ex, ey, 7.5, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(ex, ey, 3.4, 0, TAU); g.fill(); }
      g.restore();
    }
  }
  function paintBody(g) {
    g.strokeStyle = "rgb(30,22,18)"; g.lineWidth = 1.2; g.lineCap = "round";
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(16, 20); g.quadraticCurveTo(16 + s * 4, 8, 16 + s * 9, 3); g.stroke(); g.beginPath(); g.arc(16 + s * 9, 3, 1.4, 0, TAU); g.fillStyle = "rgb(30,22,18)"; g.fill(); }
    const gr = g.createLinearGradient(9, 0, 23, 0); gr.addColorStop(0, "rgb(20,14,12)"); gr.addColorStop(0.5, "rgb(70,52,40)"); gr.addColorStop(1, "rgb(24,17,14)");
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(16, 68, 4.2, 32, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(16, 37, 6, 11, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(16, 23, 4.8, 0, TAU); g.fill();
  }
  function paintPetal(g) { // one petal of orange blossom: white, a little warm where it was joined
    const gr = g.createLinearGradient(0, 53, 0, 4); gr.addColorStop(0, "rgb(255,232,206)"); gr.addColorStop(0.35, "rgb(255,250,243)"); gr.addColorStop(1, "rgb(243,246,255)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(20, 53); g.bezierCurveTo(3, 40, 2, 15, 14, 5); g.quadraticCurveTo(20, 10, 26, 5); g.bezierCurveTo(38, 15, 37, 40, 20, 53); g.fill();
    g.strokeStyle = "rgba(196,170,150,.45)"; g.lineWidth = 1; g.beginPath(); g.moveTo(20, 50); g.quadraticCurveTo(19, 30, 20, 13); g.stroke();
  }
  // The house, seen square on, as the night leaves it: low and wide, pale walls under a broad roof whose ridge has the
  // heart's light on it, a door between two windows. All three dark here: their light is added to it.
  function paintHome(g) {
    const FRAME = "rgb(74,62,84)", DARK = "rgb(26,20,36)", G = HOME_G;
    const roof = function (grow) { g.beginPath(); g.moveTo(16 - grow, 91); g.quadraticCurveTo(42.5 - grow, 62, 62 - grow, 30 - grow); g.lineTo(162 + grow, 30 - grow); g.quadraticCurveTo(181.5 + grow, 62, 208 + grow, 91); g.closePath(); };
    let gr = g.createLinearGradient(136, 0, 153, 0); gr.addColorStop(0, "rgb(92,72,84)"); gr.addColorStop(1, "rgb(150,122,120)");
    g.fillStyle = gr; g.fillRect(137, 13, 16, 30);                               // the chimney: the roof will cover its foot
    g.fillStyle = "rgb(176,150,146)"; g.fillRect(134, 9, 22, 5.5);
    gr = g.createLinearGradient(0, 88, 0, G); gr.addColorStop(0, "rgb(112,106,150)"); gr.addColorStop(0.22, "rgb(168,160,192)"); gr.addColorStop(1, "rgb(132,126,166)");
    g.fillStyle = gr; g.fillRect(38, 86, 148, G - 86);                           // the wall, darker where the roof hangs over it
    g.fillStyle = "rgba(52,46,84,.45)"; g.fillRect(38, G - 9, 148, 9);           // and the course of stone it stands on
    gr = g.createLinearGradient(0, 28, 0, 92); gr.addColorStop(0, "rgb(178,104,84)"); gr.addColorStop(0.5, "rgb(134,72,70)"); gr.addColorStop(1, "rgb(92,50,62)");
    g.fillStyle = "rgb(255,222,160)"; roof(1.6); g.fill();                       // the roof: first the light on its edge, then the roof itself just inside it
    g.fillStyle = gr; g.save(); g.translate(0, 1.8); roof(0); g.fill(); g.clip();
    g.strokeStyle = "rgba(48,22,40,.3)"; g.lineWidth = 1.4;                      // its rows
    for (let k = 1; k < 4; k++) { const y = 30 + k * 15; g.beginPath(); g.moveTo(0, y + 3); g.quadraticCurveTo(112, y - 2, 224, y + 3); g.stroke(); }
    g.fillStyle = "rgba(40,20,40,.42)"; g.fillRect(0, 84, 224, 8);               // and the thickness of its lower edge
    g.restore();
    for (const x of [56, 144]) {
      g.fillStyle = FRAME; g.fillRect(x - 2.5, 103.5, 29, 29); g.fillStyle = DARK; g.fillRect(x, 106, 24, 24);
      g.fillStyle = FRAME; g.fillRect(x + 10.8, 106, 2.4, 24); g.fillRect(x, 116.8, 24, 2.4);
      g.fillStyle = "rgb(190,182,208)"; g.fillRect(x - 4.5, 132.5, 33, 3);       // the sill
    }
    g.fillStyle = FRAME; g.beginPath(); g.moveTo(99, G); g.lineTo(99, 116); g.arc(112, 116, 13, Math.PI, 0); g.lineTo(125, G); g.closePath(); g.fill();
    g.fillStyle = DARK; g.beginPath(); g.moveTo(102, G); g.lineTo(102, 116); g.arc(112, 116, 10, Math.PI, 0); g.lineTo(122, G); g.closePath(); g.fill();
    g.fillStyle = "rgb(190,182,208)"; g.fillRect(94, G - 2.5, 36, 4.5);          // the step
  }
  const wash = function (g, x, y, r, w, h) { // what a light throws on the wall round it
    const gr = g.createRadialGradient(x, y, r * 0.12, x, y, r); gr.addColorStop(0, "rgba(255,178,92,.55)"); gr.addColorStop(0.5, "rgba(255,160,80,.22)"); gr.addColorStop(1, "rgba(255,150,70,0)");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  };
  function paintWin(g) { // a window, lit: its four panes
    wash(g, 28, 28, 27, 56, 56);
    const gr = g.createRadialGradient(28, 30, 2, 28, 28, 22); gr.addColorStop(0, "rgb(255,246,204)"); gr.addColorStop(1, "rgb(255,190,96)");
    g.fillStyle = gr; for (const a of [[16, 16], [29.2, 16], [16, 29.2], [29.2, 29.2]]) g.fillRect(a[0], a[1], 10.8, 10.8);
  }
  function paintDoor(g) { // the door, standing open on the light inside
    wash(g, 32, 46, 31, 64, 84);
    const gr = g.createLinearGradient(0, 64, 0, 20); gr.addColorStop(0, "rgb(255,248,210)"); gr.addColorStop(1, "rgb(255,186,92)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(22, 64); g.lineTo(22, 30); g.arc(32, 30, 10, Math.PI, 0); g.lineTo(42, 64); g.closePath(); g.fill();
  }
  function drawAtlas() {
    const c = document.createElement("canvas"); c.width = ATW; c.height = ATH; const g = c.getContext("2d");
    const into = function (x, y, w, h, f) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(); g.restore(); };
    TREES.forEach(function (T, i) { into(16 + 928 * i, 16, TW, TH, () => paintTree(g, T, false)); into(480 + 928 * i, 16, TW, TH, () => paintTree(g, T, true)); });
    CLUMPS.forEach(function (C, i) { into(16 + 800 * i, 544, CW, CH, () => paintClump(g, C, false)); into(416 + 800 * i, 544, CW, CH, () => paintClump(g, C, true)); });
    into(16, 848, 128, 160, () => paintWing(g, 0)); into(160, 848, 128, 160, () => paintWing(g, 1)); into(304, 848, 32, 112, () => paintBody(g)); into(360, 848, 40, 56, () => paintPetal(g));
    into(656, 848, HOME_W, HOME_H, () => paintHome(g)); into(432, 848, 56, 56, () => paintWin(g)); into(504, 848, 64, 84, () => paintDoor(g));
    g.translate(OX, OY);
    let gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.12, 0.68], [0.3, 0.3], [0.55, 0.1], [0.8, 0.025], [1, 0]].forEach(s => gr.addColorStop(s[0], "rgba(255,255,255," + s[1] + ")"));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    // flame
    g.save(); g.translate(156, 0);
    gr = g.createRadialGradient(0, 68, 2, 0, 60, 34);
    gr.addColorStop(0, "rgba(255,253,240,1)"); gr.addColorStop(0.35, "rgba(255,232,160,.96)"); gr.addColorStop(0.75, "rgba(255,170,70,.55)"); gr.addColorStop(1, "rgba(255,120,40,0)");
    g.fillStyle = gr; g.shadowColor = "rgba(255,170,70,.7)"; g.shadowBlur = 5;
    g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(3, 28, 15, 46, 15, 66); g.bezierCurveTo(15, 79, 8, 87, 0, 87); g.bezierCurveTo(-8, 87, -15, 79, -15, 66); g.bezierCurveTo(-15, 46, -3, 28, 0, 8); g.fill();
    g.restore();
    // a falling drop, its tail above it
    g.save(); g.translate(200, 0);
    gr = g.createLinearGradient(0, 0, 0, 92); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.7, "rgba(220,235,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,1)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 2); g.bezierCurveTo(1.5, 40, 7, 66, 7, 80); g.bezierCurveTo(7, 88, 3, 92, 0, 92); g.bezierCurveTo(-3, 92, -7, 88, -7, 80); g.bezierCurveTo(-7, 66, -1.5, 40, 0, 2); g.fill();
    g.restore();
    // a glint: four thin rays and a core
    g.save(); g.translate(252, 32); g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 2); gr = g.createLinearGradient(-30, 0, 30, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(0, -3.2, 30, 0); g.quadraticCurveTo(0, 3.2, -30, 0); g.fill(); }
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 9); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(-9, -9, 18, 18);
    g.restore();
    // a small heart, soft at its edge
    g.save(); g.translate(342, 88); g.scale(0.84, 0.84);
    gr = g.createRadialGradient(-8, -54, 2, 0, -44, 54); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,.6)");
    g.fillStyle = gr; g.shadowColor = "rgba(255,255,255,.9)"; g.shadowBlur = 9;
    g.beginPath(); g.moveTo(0, 0);
    for (const s of SEG) g.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]);
    for (let i = SEG.length - 1; i >= 0; i--) { const s = SEG[i]; g.bezierCurveTo(-s[2][0], s[2][1], -s[1][0], s[1][1], -s[0][0], s[0][1]); }
    g.closePath(); g.fill(); g.restore();
    // the lotus: petals behind, a glow in its cup, petals in front. Seen a little from above.
    g.save(); g.translate(96, 232);
    const petal = function (ang, len, wid, a0, a1) {
      g.save(); g.rotate(ang * RAD);
      const pg = g.createLinearGradient(0, 0, 0, -len); pg.addColorStop(0, "rgba(255,240,214," + a0 + ")"); pg.addColorStop(0.5, "rgba(255,214,208," + a0 + ")"); pg.addColorStop(1, "rgba(250,156,176," + a1 + ")");
      g.fillStyle = pg; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(wid, -len * 0.25, wid * 0.9, -len * 0.72, 0, -len); g.bezierCurveTo(-wid * 0.9, -len * 0.72, -wid, -len * 0.25, 0, 0); g.fill();
      g.strokeStyle = "rgba(196,92,124,.34)"; g.lineWidth = 1.2; g.stroke();
      g.restore();
    };
    [[-38, 66, 24], [38, 66, 24], [-13, 72, 25], [13, 72, 25]].forEach(p => petal(p[0], p[1], p[2], 0.86, 0.8));
    [[-72, 58, 22], [72, 58, 22]].forEach(p => petal(p[0], p[1], p[2], 0.9, 0.84));
    g.globalCompositeOperation = "lighter";
    gr = g.createRadialGradient(0, -20, 0, 0, -20, 58); gr.addColorStop(0, "rgba(255,226,150,.6)"); gr.addColorStop(0.4, "rgba(255,190,110,.26)"); gr.addColorStop(1, "rgba(255,160,90,0)"); g.fillStyle = gr; g.fillRect(-70, -84, 140, 120);
    g.globalCompositeOperation = "source-over";
    [[-118, 44, 22], [118, 44, 22], [-152, 31, 22], [152, 31, 22], [180, 27, 24]].forEach(p => petal(p[0], p[1], p[2], 0.95, 0.9));
    g.restore();
    return c;
  }

  // what is inlaid in the floor, in gold: the two letters and the heart between them
  function drawFloor() {
    const N = 1024, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d");
    const S = N / (2 * LMR), X = hx => N / 2 + hx * S, Y = hy => N / 2 - hy * S, fs = 0.50 * S, by = Y(-0.49), k = (0.17 * S) / 82;
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
    g.font = "400 " + fs + "px " + SCRIPT + ", 'Snell Roundhand', cursive";
    const once = function (col, lw) { // the letters and the heart, with their strokes this much thicker
      g.fillStyle = g.strokeStyle = col; g.lineWidth = lw;
      for (const q of [["M", -0.29], ["S", 0.30]]) { g.strokeText(q[0], X(q[1]), by); g.fillText(q[0], X(q[1]), by); }
      g.save(); g.translate(X(0.005), by - 0.05 * S); g.scale(k, k); g.lineWidth = lw * 0.5 / k;
      g.beginPath(); g.moveTo(0, 0);
      for (const s of SEG) g.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]);
      for (let i = SEG.length - 1; i >= 0; i--) { const s = SEG[i]; g.bezierCurveTo(-s[2][0], s[2][1], -s[1][0], s[1][1], -s[0][0], s[0][1]); }
      g.closePath(); g.stroke(); g.fill(); g.restore();
    };
    once("#f00", fs * 0.07);      // red: the bed, a little wider than the gold
    once("#ff0", fs * 0.014);      // and green: the gold itself
    return c;
  }

  // ---------- the programs, and the pictures that never change
  const P_SDF = program(VS_FULL, FS_SDF, ["aP"]), P_MASK = program(VS_FULL, FS_MASK, ["aP"]), P_SIM = program(VS_FULL, FS_SIM, ["aP"]);
  const P_LIGHT = program(VS_FULL, FS_LIGHT, ["aP"]), P_LM = program(VS_LM, FS_LM, ["aQ", "iA", "iB"]), P_SPR = program(VS_SPR, FS_SPR, ["aQ", "iP", "iUV", "iC", "iR"]);
  const P_SCENE = program(VS_FULL, FS_SCENE, ["aP"]);
  const ptsData = new Float32Array(HALF.length * 4); HALF.forEach((p, i) => { ptsData[i * 4] = p[0]; ptsData[i * 4 + 1] = p[1]; });
  tex(U_PTS, HALF.length, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, ptsData, { nearest: true });
  const SDN = 768, sdfTex = tex(U_SDF, SDN, SDN, gl.R16F, gl.RED, gl.HALF_FLOAT, null, {});
  { const f = target(sdfTex); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, SDN, SDN); gl.disable(gl.BLEND); gl.useProgram(P_SDF.p); gl.uniform1i(P_SDF.u("uPts"), U_PTS); gl.uniform1i(P_SDF.u("uN"), HALF.length); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
  tex(U_MARBLE, 256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, marblePixels(256), { repeat: true, mips: true, aniso: true });
  const RIP = rippleMaps(256);
  tex(U_RIP, 256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, RIP.slope, { repeat: true, mips: true, aniso: true });
  tex(U_RIPH, 256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, RIP.hess, { repeat: true, mips: true, aniso: true });
  tex(U_MOON, 256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, moonPixels(256), {});
  tex(U_ATLAS, 0, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { source: drawAtlas(), flip: true, premul: true, mips: true });
  let floorTex = tex(U_FLOOR, 0, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { source: drawFloor(), flip: true, premul: true });
  if (document.fonts && document.fonts.load) document.fonts.load("400 64px " + SCRIPT).then(function () {
    if (dead) return;
    gl.deleteTexture(floorTex);
    floorTex = tex(U_FLOOR, 0, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { source: drawFloor(), flip: true, premul: true });
  }, function () {});

  function eyeUniforms(P) {
    gl.uniform3fv(P.u("uCam0"), cam0.p); gl.uniform3fv(P.u("uCF0"), cam0.f); gl.uniform3fv(P.u("uCR0"), cam0.r); gl.uniform3fv(P.u("uCU0"), cam0.u);
    gl.uniform2f(P.u("uTan"), TX, TY); gl.uniform4fv(P.u("uHB"), HB); gl.uniform1i(P.u("uSdf"), U_SDF);
  }

  // ---------- what depends on the screen: the water's cells, the light on the floor, and the mirror for small things
  // how the device is keeping up (see 'watch', where it is judged): the browser's last calls, what has been done about lateness
  const pace = { buf: new Float32Array(512), n: 0, t0: 0, wait: 3000, fN: 0, fSum: 0, per: 0, lim: 0, jank: 0, slow: 0, lean: false, soft: 0, base: 0, was: 0 };
  let seen = 0;
  let maskTex = null, lightTex = null, lightFb = null, LMN = 768, reflTex = null, reflFb = null, RW = 2, RH = 2, simI = 0, sunkTex = null, sunkFb = null, SKN = 512;
  const U_SUNK = 14;
  const simTex = [null, null], simFb = [null, null];
  function buildPool() {
    for (const t of [maskTex, simTex[0], simTex[1], lightTex, reflTex, sunkTex]) if (t) gl.deleteTexture(t);
    for (const f of [simFb[0], simFb[1], lightFb, reflFb, sunkFb]) if (f) gl.deleteFramebuffer(f);
    gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
    maskTex = tex(U_MASK, pool.nx, pool.nz, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { nearest: true });
    const mf = target(maskTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mf); gl.viewport(0, 0, pool.nx, pool.nz);
    gl.useProgram(P_MASK.p); eyeUniforms(P_MASK); gl.uniform4f(P_MASK.u("uPoolW"), pool.x0, pool.z0, pool.wx, pool.wz); gl.uniform2f(P_MASK.u("uTexel"), 1 / pool.nx, 1 / pool.nz);
    full(); gl.deleteFramebuffer(mf);
    for (let k = 0; k < 2; k++) {
      simTex[k] = tex(U_TMP, pool.nx, pool.nz, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, { mips: true, aniso: !pace.lean });
      simFb[k] = target(simTex[k]); gl.bindFramebuffer(gl.FRAMEBUFFER, simFb[k]); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    simI = 0;
    LMN = hpx * DPR > 900 ? 1024 : 768;
    lightTex = tex(U_LIGHT, LMN, LMN, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, {}); lightFb = target(lightTex);
    RW = Math.max(2, Math.round(glc.width / 2)); RH = Math.max(2, Math.round(glc.height / 2));
    reflTex = tex(U_REFL, RW, RH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, {}); reflFb = target(reflTex);
    SKN = clamp(64 * Math.ceil((heartPx * DPR * 2 * EXT * 1.1) / 64), 384, 1024);          // the heart while it lies in the water: a picture of its own, laid on the floor
    sunkTex = tex(U_SUNK, SKN, SKN, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, {}); sunkFb = target(sunkTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sunkFb); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---------- time, and what disturbs the water
  let t = 0, dead = false, raf = 0, last = 0, simAcc = 0;
  const SIM_HZ = 120, WAVE = 0.67 * SIM_HZ;        // steps a second; cells a ring runs in a second
  const drops = [], rings = [];                    // drops waiting to fall in: [x, z, size in cells, depth]; rings the lights will feel: [x, z, when, push]
  function drop(x, z, r, s, push) {
    drops.push([x, z, r, s]);
    if (push) { rings.push([x, z, t, push]); if (rings.length > 14) rings.shift(); }
  }

  // ---------- the floating lights: one for each night. Each has a place of its own on the screen-heart, chosen once so
  // that any number of them is spread evenly, clear of the letters and of the heart's image; it drifts about that place
  // and is nudged by every ring that passes.
  const homesH = (function () {
    const cand = [], s0 = seed; seed = 9091;
    for (let k = 0; k < 6000 && cand.length < 900; k++) {
      const hx = (rnd() * 2 - 1) * 1.05, hy = rnd() * 2 - 1;
      if (edgeDist(hx, hy) > -(0.09 + 0.07 * Math.max(hy, 0))) continue;
      if ((hx / 0.66) ** 2 + ((hy + 0.31) / 0.34) ** 2 < 1) continue;
      if (((hx - SPOT[0]) / 0.44) ** 2 + ((hy - SPOT[1]) / 0.41) ** 2 < 1) continue;
      cand.push([hx, hy]);
    }
    seed = s0;
    const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * (1 + 0.3 * (a[1] + b[1] + 2) / 2);   // further away the lights are smaller and may sit closer
    let first = 0, bd = 1e9;
    for (let i = 0; i < cand.length; i++) { const d = Math.hypot(cand[i][0] + 0.45, cand[i][1] - 0.2); if (d < bd) { bd = d; first = i; } }
    const out = [cand[first]], dmin = cand.map(c => far(c, cand[first]));
    while (out.length < NIGHTS) {
      let bi = 0, best = -1;
      for (let i = 0; i < cand.length; i++) if (dmin[i] > best) { best = dmin[i]; bi = i; }
      const c = cand[bi]; out.push(c);
      for (let i = 0; i < cand.length; i++) dmin[i] = Math.min(dmin[i], far(cand[i], c));
    }
    return out;
  })();
  const LX = new Float32Array(NIGHTS), LZ = new Float32Array(NIGHTS), LVX = new Float32Array(NIGHTS), LVZ = new Float32Array(NIGHTS), LHX = new Float32Array(NIGHTS), LHZ = new Float32Array(NIGHTS);
  const LPH = new Float32Array(NIGHTS), LON = new Float32Array(NIGHTS), LT = new Float32Array(NIGHTS), LBOB = new Float32Array(NIGHTS), LGIVE = new Float32Array(NIGHTS), LORD = [];
  let lightN = 0;                                  // how many are on the water
  function placeLights() {
    lightN = nights(); LORD.length = 0;
    for (let i = 0; i < NIGHTS; i++) {
      const w = hToWater(homesH[i][0], homesH[i][1]);
      LHX[i] = LX[i] = w[0]; LHZ[i] = LZ[i] = w[1]; LVX[i] = LVZ[i] = 0;
      if (!LPH[i]) { LPH[i] = 0.01 + rnd() * TAU; LT[i] = 3 + rnd() * 4; }
      if (i < lightN) LORD.push(i);
    }
    LORD.sort((a, b) => LHZ[b] - LHZ[a]);          // the far ones are drawn first
  }
  function moveLights(dt) {
    const c = WAVE * pool.cell;
    for (let i = 0; i < lightN; i++) {
      let ax = (LHX[i] - LX[i]) * 0.5 - LVX[i] * 1.1, az = (LHZ[i] - LZ[i]) * 0.5 - LVZ[i] * 1.1;
      for (const r of rings) {
        const dx = LX[i] - r[0], dz = LZ[i] - r[1], d = Math.hypot(dx, dz) || 1e-3, rr = c * (t - r[2]), k = 1 - Math.abs(d - rr) / 0.12;
        if (k > 0 && rr < 3.5) { const p = (r[3] * k * 0.5) / (1 + rr * 2.2); ax += (dx / d) * p; az += (dz / d) * p; LBOB[i] += p * dt * 1.4; }
      }
      LVX[i] += ax * dt; LVZ[i] += az * dt; LX[i] += LVX[i] * dt; LZ[i] += LVZ[i] * dt;
      const ox = LX[i] - LHX[i], oz = LZ[i] - LHZ[i], o = Math.hypot(ox, oz);
      if (o > 0.13) { LX[i] = LHX[i] + (ox / o) * 0.13; LZ[i] = LHZ[i] + (oz / o) * 0.13; }
      LBOB[i] *= Math.exp(-dt * 2.2);
      const lit = i === lightN - 1 ? (t > T_NEW ? 1 : 0) : Math.hypot(LX[i] - impact[0], LZ[i] - impact[1]) < revealR - 0.25 ? 1 : 0;
      LON[i] += (lit - LON[i]) * Math.min(1, dt * 3);
      if (t > LT[i] && LON[i] > 0.5 && !(i === lightN - 1 && newY > 0)) { drop(LX[i], LZ[i], 2.2, 0.0006 * (0.6 + rnd()), 0); LT[i] = t + 2.2 + rnd() * 2.6; }
    }
  }

  // ---------- small pictures set into the scene, and their images in the water
  const MAXS = 1600, SPF = 16, sprD = new Float32Array(MAXS * SPF), sprM = new Float32Array(MAXS * SPF);
  let nD = 0, nM = 0;
  function put(buf, n, cx, cy, hh, asp, rc, col, a, rot, add, flip, fog) { // a negative 'asp' turns the picture over, left to right
    const o = n * SPF;
    buf[o] = cx; buf[o + 1] = cy; buf[o + 2] = (hh * asp * H) / W; buf[o + 3] = hh;
    buf[o + 4] = rc[0]; buf[o + 5] = flip ? rc[3] : rc[1]; buf[o + 6] = rc[2]; buf[o + 7] = flip ? rc[1] : rc[3];
    buf[o + 8] = col[0]; buf[o + 9] = col[1]; buf[o + 10] = col[2]; buf[o + 11] = a; buf[o + 12] = rot; buf[o + 13] = add; buf[o + 14] = fog || 0; buf[o + 15] = 0;
  }
  // a picture standing at a place in the world: 'size' is its height there, 'up' how far above that place its middle
  // sits (in its own heights), 'mir' how strongly it shows in the water
  function thing(x, y, z, size, asp, rc, col, a, rot, add, up, mir) {
    const p = project(cam, x, y, z); if (p[2] < 0.05 || nD >= MAXS || nM >= MAXS) return;
    const hh = size / 2 / (p[2] * TY);
    put(sprD, nD++, p[0], p[1] + up * 2 * hh, hh, asp, rc, col, a, rot, add, false);
    if (mir > 0) { const m = project(cam, x, -2 * RIM - y, z); put(sprM, nM++, m[0], m[1] - up * 2 * hh, hh, asp, rc, col, a * mir, -rot, add, true); }
  }
  // a picture standing on the ground: 'size' is its height in the world, it is drawn from its foot at (x, y, z) and leans
  // by 'rot' about that foot; 'fog' is how much the haze has of it, 'mir' how strongly the water shows it
  function stand(x, y, z, size, asp, rc, col, a, rot, fog, mir) {
    const p = project(cam, x, y, z); if (p[2] < 0.05 || nD >= MAXS) return;
    const hh = size / 2 / (p[2] * TY), sx = (-Math.sin(rot) * hh * H) / W, sy = Math.cos(rot) * hh;
    put(sprD, nD++, p[0] + sx, p[1] + sy, hh, asp, rc, col, a, rot, 0, false, fog);
    if (mir > 0 && nM < MAXS) { const m = project(cam, x, -2 * RIM - y, z); put(sprM, nM++, m[0] + sx, m[1] - sy, hh, asp, rc, [col[0] * 0.42, col[1] * 0.42, col[2] * 0.42], a * mir, -rot, 0, true, fog); }
  }
  const WARM = [1, 0.72, 0.38], WHITE = [1, 1, 1], COOL = [0.82, 0.9, 1], GOLDEN = [1, 0.76, 0.36], ROSE = [1, 0.5, 0.56], EMBER = [1, 0.36, 0.4], MOTE = [1, 0.66, 0.2];
  const parts = [];                                // drops thrown up by a splash: x, y, z, their speeds, age, life, size
  function splash(x, z, n, power) {
    for (let k = 0; k < n; k++) { const a = rnd() * TAU, s = (0.25 + rnd() * 0.55) * power; parts.push([x, -RIM, z, Math.cos(a) * s * 0.45, (1.1 + rnd() * 1.3) * power, Math.sin(a) * s * 0.45, 0, 0.5 + rnd() * 0.4, 0.012 + rnd() * 0.014]); }
  }
  // what the lights do to the floor: [where on the screen-heart, two sides of the patch, strength, kind]
  const lmW = new Float32Array((NIGHTS + 2) * 8), lmS = new Float32Array((NIGHTS + 2) * 8); let nLM = 0, spotFloor = [0, 3];
  function patch(buf, n, x, z, R, s, kind) {
    const c = restH(x, z), a = restH(x + R, z), b = restH(x, z + R), o = n * 8;
    buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = a[0] - c[0]; buf[o + 3] = a[1] - c[1]; buf[o + 4] = b[0] - c[0]; buf[o + 5] = b[1] - c[1]; buf[o + 6] = s; buf[o + 7] = kind;
  }
  function gather() { // everything small, for this frame
    nD = nM = nLM = 0;
    if (shoot) {                                     // a star falling: a bright head, and the line it leaves, in the sky and in the water
      const s = (t - shoot.t0) / shoot.dur, e = 1 - (1 - s) * (1 - s), a = Math.pow(Math.sin(Math.PI * s), 0.6), ca = Math.cos(shoot.a), sa = Math.sin(shoot.a);
      const hx = shoot.x + (ca * shoot.len * e * H) / W, hy = shoot.y + sa * shoot.len * e, tail = 0.05 + 0.75 * shoot.len * (1 - s) * Math.min(1, s * 5), hh = 3.2 / H;
      const d = rayDir(cam, hx, hy), m = project(cam, cam.p[0] + d[0] * 100, -2 * RIM - (cam.p[1] + d[1] * 100), cam.p[2] + d[2] * 100);
      put(sprD, nD++, hx - (ca * tail * 0.5 * H) / W, hy - sa * tail * 0.5, hh, (tail * 0.5) / hh, R_GLOW, COOL, 0.75 * a, shoot.a, 1, false, 0);
      put(sprD, nD++, hx, hy, 9 / H, 1, R_GLOW, WHITE, 0.9 * a, 0, 1, false, 0);
      put(sprM, nM++, m[0] - (ca * tail * 0.5 * H) / W, m[1] + sa * tail * 0.5, hh, (tail * 0.5) / hh, R_GLOW, COOL, 0.6 * a, -shoot.a, 1, true, 0);
    }
    gardenDraw(false);                               // what grows behind the pool
    const sh = DEPTH / -moon.lr0[1], many = smooth(30, 128, lightN), lg = 1 / (1 + lightN / 60), sz = 1 - 0.24 * many;   // the more lights, the smaller and softer each
    for (const i of LORD) {
      const isNew = i === lightN - 1, na = isNew ? newA : 1, lift = isNew ? newY : 0;
      if (na <= 0) continue;
      const on = LON[i], x = LX[i], z = LZ[i], seen = na * smooth(-0.3, 0.4, revealR - Math.hypot(x - impact[0], z - impact[1]));
      if (seen <= 0) continue;
      const y = -RIM + lift + 0.004 * Math.sin(t * 1.3 + LPH[i]) + LBOB[i] * 0.02, tilt = 0.05 * Math.sin(t * 0.9 + LPH[i] * 1.7) + LBOB[i] * 0.25 * Math.sin(t * 7 + LPH[i]);
      const gu = t > T_GROW ? gustAt(x) : 0, give = LGIVE[i] ? Math.exp(-(((t - LGIVE[i]) / 0.24) ** 2)) : 0;      // its flame leans in a breath of wind, and leaps as it sends its gold
      const fl = (1 + 0.07 * Math.sin(t * 9.1 + LPH[i] * 3) + 0.05 * Math.sin(t * 15.7 + LPH[i] * 5)) * (1 + 0.7 * give + 0.12 * Math.abs(gu) * Math.sin(t * 23 + LPH[i]) + 0.1 * st.beat * homeK), dim = 0.34 + 0.66 * on;
      const mir = lift > 0.02 ? 0 : 1;
      thing(x, y + 0.045 * sz, z, 0.46, 1, R_GLOW, WARM, 0.19 * lg * on * fl * na, 0, 1, 0, mir * 0.45);
      thing(x, y, z, 0.108 * sz, 1.2, R_LOTUS, [dim, dim * (0.86 + 0.14 * on), dim * (0.8 + 0.2 * on)], seen, tilt, 0, 0.125, mir * 0.9);
      thing(x, y + 0.02 * sz, z, 0.05 * fl * sz, 0.5, R_FLAME, WHITE, on * na, tilt * 0.5 + 0.06 * Math.sin(t * 5.3 + LPH[i]) - 0.4 * gu, 1, 0.42, mir);
      thing(x, y + 0.045 * sz, z, 0.13 * sz, 1, R_GLOW, [1, 0.86, 0.6], 0.24 * on * fl * na * (1 - 0.4 * many), 0, 1, 0, mir * 1.5);
      if (lift < 0.3) {
        patch(lmW, nLM, x, z, 0.46, 1.8 * lg * on * fl * (1 - lift / 0.3), 0);
        patch(lmS, nLM, x + moon.lr0[0] * sh, z + moon.lr0[2] * sh, 0.08, 0.5 * (1 - lift / 0.3), 1);
        nLM++;
      }
    }
    gardenDraw(true); fliesDraw();                   // what grows beside the pool and before it, and what flies
    // the light the heart throws on the floor while it turns to gold there
    if (st.warm > 0.01) { patch(lmW, nLM, spotFloor[0], spotFloor[1], 0.95, st.warm, 0); patch(lmS, nLM, spotFloor[0], spotFloor[1], 0.01, 0, 1); nLM++; }
    // as it comes up through the surface, its light is all that is seen of it for a moment
    { const a = Math.exp(-(((t - T_RISE - 0.3) / 0.42) ** 2)); if (a > 0.01) { thing(impact[0], -RIM + 0.02, impact[1], 1.25, 1, R_GLOW, GOLDEN, 0.85 * a, 0, 1, 0, 0); thing(impact[0], -RIM + 0.02, impact[1], 0.5, 1, R_GLOW, WHITE, 0.6 * a, 0, 1, 0, 0); } }
    // the gold on its way from the lights to the heart: each spark leaves slowly, bends a little, and goes in where the heart lies
    for (const m of motes) {
      if (!m.go || m.done) continue;
      const s = (t - m.t0) / m.dur, a = smooth(0, 0.14, s) * (1 - smooth(0.9, 1, s)), dx = impact[0] - m.x0, dz = impact[1] - m.z0;
      for (let n = 4; n >= 0; n--) {
        const q = Math.max(s - n * 0.04, 0), e = q * q * (1.7 - 0.7 * q), b = m.bend * Math.sin(Math.PI * e), x = m.x0 + dx * e - dz * b, z = m.z0 + dz * e + dx * b, y = -RIM + 0.055 * (1 - e) + 0.11 * Math.sin(Math.PI * e);
        if (n === 0) { thing(x, y, z, 0.15, 1, R_GLOW, MOTE, 0.9 * a, 0, 0.3, 0, 0.7); thing(x, y, z, 0.05, 1, R_GLOW, [1, 0.93, 0.7], a, 0, 1, 0, 0.7); }
        else thing(x, y, z, 0.1 - 0.015 * n, 1, R_GLOW, MOTE, (0.55 - 0.11 * n) * a, 0, 0.3, 0, 0);
      }
    }
    // what is struck from the pieces when it breaks further, the gold the heart leaves on the air, and the small hearts that leave the water once it is whole
    for (const p of sparks) { if (p[6] < 0) continue; const a = 1 - p[6] / p[7]; thing(p[0], p[1], p[2], p[8] * (0.6 + 0.4 * a), 1, R_SPARK, p[10] ? GOLDEN : EMBER, a, p[9] + p[6] * 0.7, 1, 0, p[10] ? 0.6 : 0); }
    for (const p of hearts) {
      if (p[6] <= 0) continue;
      const k = p[6] / p[7], a = smooth(0, 0.12, k) * (1 - smooth(0.55, 1, k)), x = p[0] + 0.03 * Math.sin(t * 1.3 + p[9]), col = p[10] ? ROSE : GOLDEN;
      thing(x, p[1], p[2], p[8] * 2.6, 1, R_GLOW, col, 0.20 * a, 0, 1, 0, 0.5);
      thing(x, p[1], p[2], p[8] * (0.7 + 0.3 * smooth(0, 0.3, k)), 1, R_HEART, col, 0.95 * a, 0.22 * Math.sin(t * 1.1 + p[9]), 0, 0, 0.9);
    }
    for (const p of parts) { const a = 1 - p[6] / p[7]; thing(p[0], p[1], p[2], p[8] * 2.2, 1, R_GLOW, COOL, 0.9 * a, 0, 1, 0, 0.8); }
    if (hit && t - T_HIT < 0.5) thing(impact[0], -RIM + 0.02, impact[1], 0.5 * (0.4 + (t - T_HIT) * 2), 1, R_GLOW, COOL, 0.8 * (1 - (t - T_HIT) / 0.5), 0, 1, 0, 0);
  }

  // ---------- the heart's story. A heart that has been broken hangs in the dark, in pieces, and falls into the spring.
  // The water takes it. On the floor its pieces draw together, gold runs into the breaks and then through the whole of
  // it; and whole again, and gold, it rises out of the water, goes up to the moon, and stays in front of it, with the
  // moon's light round its edge. From then on it is mirrored in the pool just above the two letters, and its beat is
  // what moves the water.
  const T_SHOW = 0.45, T_CRACK = 1.85, T_FALL0 = 2.9, DOWN = 1.0, T_HIT = T_FALL0 + DOWN, HEAL = 6.3, T_RISE = T_HIT + HEAL;
  const OUT = 1.9, UP = 4.3, T_HOME = T_RISE + OUT + UP, T_NEW = T_HOME + 1.6, NEW_DUR = 3.4, BEAT = 2.3, EXT = 1.9;

  // the pieces: each is the part of the heart nearest one of these points
  const NS = 11;
  const SEEDS = [[-0.70, 0.58], [-0.26, 0.60], [0.36, 0.70], [0.84, 0.36], [-0.76, -0.02], [-0.22, 0.08], [0.22, 0.26], [0.50, -0.08], [0.06, -0.30], [-0.36, -0.52], [0.20, -0.72]];
  const SHR = (function () { // and how each one moves when they are apart: which way, how far, how it turns
    const s0 = seed; seed = 4177;
    const out = SEEDS.map(function (c) {
      const dx = c[0] - 0.04, dy = c[1] - 0.06, l = Math.hypot(dx, dy), a = rnd() * TAU;
      return { dx: l > 0.2 ? dx / l : Math.cos(a), dy: l > 0.2 ? dy / l : Math.sin(a), mag: (0.5 + 0.85 * l) * (0.85 + 0.3 * rnd()), rot: (rnd() - 0.5) * 1.3, w1: 0.7 + rnd() * 0.9, w2: 0.6 + rnd(), p1: rnd() * TAU, p2: rnd() * TAU, lag: rnd(), delay: rnd() * 0.5, shade: 0.75 + rnd() * 0.4 };
    });
    seed = s0; return out;
  })();

  const VS_SHARD = `#version 300 es
precision highp float;
in vec2 aQ; uniform vec4 uBox; uniform vec2 uExt;
out vec2 vQ;
void main(){ vQ = aQ * uExt; gl_Position = vec4(uBox.xy + aQ * uBox.zw, 0., 1.); }`;
  const FS_SHARD = `#version 300 es
precision highp float;
uniform sampler2D uSdf;
uniform vec4 uShA[${NS}], uShB[${NS}];
uniform float uTime, uPx, uGap, uBrk, uSeam, uGoldF, uGlow, uEmber, uOut, uA, uCut;
in vec2 vQ; out vec4 o;
const int NS = ${NS};
const vec2 SEED[${NS}] = vec2[${NS}](${SEEDS.map(s => "vec2(" + s[0].toFixed(3) + ", " + s[1].toFixed(3) + ")").join(", ")});
${G_GOLD}
float sdf(vec2 q){ vec2 c = clamp(q, -1.45, 1.45); return textureLod(uSdf, c / 1.5 * .5 + .5, 0.).r + length(q - c); }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float hair(vec2 p){   // the fine cracks inside each piece: how near the nearest one is
  p *= 3.1; vec2 g = floor(p), f = p - g; float d1 = 9., d2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)), r = c + h2(g + c) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return (sqrt(d2) - sqrt(d1)) / 3.1;
}
void main(){
  if (gl_FragCoord.y < uCut) discard;                    // what has gone under the water is not drawn here
  vec2 p = vQ; float sdW = sdf(p);
  // which piece is here: each has been moved and turned, so the point is taken back to where that piece belongs
  float bestA = 0., bb = 0., bsd = 0.; vec2 bq = p, ben = vec2(0.); vec4 bA = vec4(0., 0., 1., 0.), bB = vec4(0., 0., 1., 0.);
  for (int i = 0; i < NS; i++) {
    vec4 A = uShA[i]; vec2 c = SEED[i], d = p - c - A.xy;
    if (dot(d, d) > 0.9) continue;
    vec2 q = c + vec2(A.z * d.x + A.w * d.y, A.z * d.y - A.w * d.x);
    float d0 = dot(q - c, q - c), b = 9.; vec2 en = vec2(0.);
    for (int j = 0; j < NS; j++) {
      if (j == i) continue;
      vec2 e = SEED[j] - c, w = q - SEED[j]; float el = length(e), bj = (dot(w, w) - d0) / (2. * el);
      if (bj < b) { b = bj; en = e / el; }
    }
    b -= uGap;
    float sd = sdf(q), a = clamp(0.5 - sd / uPx, 0., 1.) * clamp(0.5 + b / uPx, 0., 1.);
    if (a > bestA) { bestA = a; bb = b; bsd = sd; bq = q; ben = en; bA = A; bB = uShB[i]; }
  }
  vec3 col = vec3(0.);
  if (bestA > 0.) {
    vec2 e = vec2(0.13, 0.);
    vec3 n = puff(vec2(sdf(bq + e.xy) - sdf(bq - e.xy), sdf(bq + e.yx) - sdf(bq - e.yx)) / (2. * e.x), bsd);
    float edge = (1. - smoothstep(0., 0.07, bb)) * uBrk;                                  // where it broke, the edge falls away
    n = normalize(vec3(n.xy + ben * edge * 1.2, n.z + 0.04));
    n.xy = vec2(bA.z * n.x - bA.w * n.y, bA.w * n.x + bA.z * n.y) + bB.xy * uBrk;      // turned as the piece is turned, and tipped as it tumbles
    n = normalize(n);
    vec3 L = normalize(vec3(-0.40, 0.62, 0.68)), r = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.);
    float df = max(dot(n, L), 0.), hl = (1. - smoothstep(0.004, 0.016, hair(bq))) * uBrk;
    // hurt: dark as garnet, the night's light on its edges, and a little left of its own warmth
    vec3 hurt = vec3(0.032, 0.0015, 0.004) + vec3(0.40, 0.011, 0.024) * pow(df, 1.6) * bB.z;
    hurt += vec3(0.30, 0.42, 0.80) * (0.10 * pow(1. - max(n.z, 0.), 2.2) * max(n.y + 0.5, 0.) + 0.55 * pow(max(dot(r, L), 0.), 40.));
    hurt += vec3(0.30, 0.007, 0.013) * uEmber * (0.25 + 0.75 * clamp(-bsd / 0.45, 0., 1.));
    hurt *= (1. - 0.6 * hl) * (0.55 + 0.45 * smoothstep(0., 0.06, bb + (1. - uBrk)));
    // gold comes in from the breaks
    float fb = bb + uGap, gf = 1. - smoothstep(uGoldF - 0.16, uGoldF, fb);
    col = mix(hurt, goldLook(n, bq, uGlow, 0., uTime), gf);
    col += vec3(1.0, 0.85, 0.45) * exp(-pow((fb - uGoldF) / 0.04, 2.)) * smoothstep(0., 0.06, uGoldF) * (1. - smoothstep(0.52, 0.66, uGoldF)) * 0.9;
    col += vec3(1.0, 0.72, 0.25) * uSeam * (0.9 * exp(-max(bb, 0.) / 0.028) + 0.35 * hl * (1. - gf));
  }
  // between the pieces, while they are being joined: light, where the whole heart will be
  float sa = clamp(0.5 - sdW / uPx, 0., 1.) * uSeam * uSeam * uSeam * (1. - bestA), al = bestA + sa, dd = max(sdW, 0.);
  vec3 body = (col * bestA + vec3(0.96, 0.74, 0.34) * sa) / max(al, 1e-4);
  vec3 halo = (vec3(1.0, 0.60, 0.18) * uGlow * (0.50 * exp(-dd * 5.) + 0.16 * exp(-dd * 1.7)) + vec3(0.42, 0.012, 0.02) * uEmber * 0.22 * exp(-dd * 5.5)) * (1. - smoothstep(1.1, 1.85, length(p)));
  if (uOut > .5) { body = pow(clamp(body, 0., 1.), vec3(1. / 2.2)); halo = pow(clamp(halo, 0., 1.), vec3(1. / 2.2)); }
  else { body = untone(body); halo = untone(halo); }
  o = vec4(body * al + halo * (1. - al), al) * uA;
}`;
  const P_SHARD = program(VS_SHARD, FS_SHARD, ["aQ"]);
  const shA = new Float32Array(NS * 4), shB = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) { shA[i * 4 + 2] = 1; shB[i * 4 + 2] = 1; }

  // what the story has come to, this frame
  const st = {
    quad: 0, cx: 0, cy: 0, cut: -1e9,                 // the broken heart in the air: how much it is there, where on the screen, and the water line it goes under
    lay: 0, layScale: 1, warm: 0,                     // the heart in the water: how much it is there, its size, the light it throws on the floor
    gap: 0.012, brk: 1, seam: 0, goldF: 0, glow: 0, ember: 1,
    pres: 0, P: [0, 0, 3], U: 0.3, back: 0, sglow: 0, // the healed heart, out of the water: there or not, its place and size in the world, the moon behind it
    rot: 0, flare: 0,                                 // how it leans, and the light that goes up round it as it comes home
    inlay: [1, 0], beat: 0
  };
  let moonK = 0, homeK = 0, beatN = -1, nextHeart = 0, nextDrip = 0, nextStir = 0, nextDust = 0, tapT = -9, ringT = -9, leftT = 0, cracked = false, tipIn = false, healB = 0, risen = false, left = false, arrived = false, home = false, gave = false;
  const hearts = [], sparks = [];                     // small hearts rising: x, y, z, speeds, age, life, size, turn, kind; and sparks: the same, and how fast each falls
  const motes = [];                                   // the gold the floating lights send to the heart while it lies in the water
  function storyReset() {
    moonK = homeK = 0; beatN = -1; nextHeart = nextDrip = nextStir = nextDust = 0; tapT = ringT = -9; cracked = tipIn = risen = left = arrived = home = gave = false; healB = 0;
    hearts.length = 0; sparks.length = 0; motes.length = 0; LGIVE.fill(0); st.quad = st.lay = st.pres = st.warm = st.rot = st.flare = 0; st.inlay = [1, 0];
    gardenReset();
  }
  const smoother = q => q * q * q * (q * (6 * q - 15) + 10);
  function skyRing() { ringT = t; }                   // a ring of light goes out through the sky from the heart, as a ring goes out through the water
  // Every light on the pool is a night; while the heart lies in the water each of them sends it a spark of its own gold,
  // the nearest first, and that is the gold the breaks are filled with.
  function sendMotes() {
    const step = Math.max(1, Math.ceil(lightN / 40));
    for (let i = 0; i < lightN - 1; i += step) {      // (the last light is tonight's, and is not on the water yet)
      const d = Math.hypot(LX[i] - impact[0], LZ[i] - impact[1]), t0 = T_HIT + 2.4 + 0.33 * d + rnd() * 0.3;
      motes.push({ i: i, t0: t0, dur: 1.0 + 0.12 * d + rnd() * 0.25, bend: (rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * 0.16), x0: 0, z0: 0, go: false, done: false });
      LGIVE[i] = t0;
    }
  }
  const sway = s => Math.sin(TAU * s) * Math.sin(Math.PI * s) ** 2 * (1 - 0.3 * s);      // a little to one side and back, on the way up
  function unproject(nx, ny, z) { const d = rayDir(cam, nx, ny), k = (z - cam.p[2]) / d[2]; return [cam.p[0] + d[0] * k, cam.p[1] + d[1] * k, z]; }
  function smallHeart(far) { // one small heart leaves the water, somewhere over the letters or round the image
    let hx = 0, hy = 0;
    for (let k = 0; k < 12; k++) { hx = (rnd() * 2 - 1) * 0.78; hy = -0.72 + rnd() * 1.45; if (edgeDist(hx, hy) < -0.12) break; }
    const w = hToWater(hx, hy);
    hearts.push([w[0], -RIM + 0.01, w[1], (rnd() - 0.5) * 0.05, 0.10 + rnd() * 0.12, (rnd() - 0.5) * 0.03, far ? -rnd() * 0.5 : 0, 4.6 + rnd() * 3.2, (0.034 + rnd() * 0.03) * (0.6 + 0.16 * w[1]), rnd() * TAU, rnd() < 0.45 ? 1 : 0]);
  }
  function heartTouched(nx, ny) { // is a finger on the healed heart?
    if (t < T_HOME) return false;
    const p = project(cam, st.P[0], st.P[1], st.P[2]);
    return Math.hypot(((nx - p[0]) * W) / 2, ((ny - p[1]) * H) / 2) < 1.15 * heartPx;
  }
  function heartTap() { tapT = t; skyRing(); fliesLift(); for (let k = 0; k < 7; k++) smallHeart(false); drop(src[0], src[1], 5, 0.008, 0.6); }

  function storyTick(dt) {
    const hsN = (2 * heartPx) / H, yW = project(cam, impact[0], -RIM, impact[1])[1], q = t - T_HIT;
    st.quad = 0; st.lay = 0; st.pres = 0; st.cut = -1e9; st.warm = 0;
    moonK = smooth(T_RISE + 1.0, T_RISE + 3.8, t); homeK = smooth(T_HOME - 1.2, T_HOME + 1.0, t);

    // ----- in pieces: in the air, then in the water
    if (t < T_RISE + 1.4) {
      const e = clamp((t - T_FALL0) / DOWN, 0, 1.2), ee = e * e, e1 = Math.min(ee, 1), crack = smooth(T_CRACK, T_CRACK + 0.16, t);
      let s1 = 0.08 + 0.11 * crack + 0.05 * Math.exp(-(((t - T_CRACK - 0.1) / 0.1) ** 2)) + 0.10 * e1;
      if (q > 0) s1 += 0.19 * smooth(0, 0.28, q) - 0.08 * smooth(0.3, 1.4, q);
      const twist = (0.35 + 0.65 * crack + 0.5 * e1) * (1 - smooth(1.3, 3.3, q)), tumble = (0.3 + 0.45 * crack + 0.5 * e1 - 0.6 * smooth(0, 1.3, q)) * (1 - smooth(1.5, 3.2, q)), lagK = 0.5 * e1 * (1 - smooth(0, 0.3, q));
      for (let i = 0; i < NS; i++) {
        const r = SHR[i], sp = s1 * (1 - smoother(clamp((q - 1.35 - r.delay) / 1.75, 0, 1))), an = r.rot * twist * (sp / Math.max(s1, 1e-3)) + 0.12 * tumble * Math.sin(t * r.w2 + r.p1);
        shA[i * 4] = r.dx * sp * r.mag + 0.035 * sp * Math.sin(t * r.w1 + r.p1);
        shA[i * 4 + 1] = r.dy * sp * r.mag + 0.035 * sp * Math.cos(t * r.w2 + r.p2) + r.lag * lagK;
        shA[i * 4 + 2] = Math.cos(an); shA[i * 4 + 3] = Math.sin(an);
        shB[i * 4] = 0.5 * tumble * Math.sin(t * r.w1 * 1.7 + r.p2); shB[i * 4 + 1] = 0.5 * tumble * Math.cos(t * r.w2 * 1.9 + r.p1); shB[i * 4 + 2] = r.shade;
      }
      st.seam = smooth(2.3, 3.6, q) * (1 - smooth(4.7, 5.3, q));
      st.goldF = 0.70 * smooth(3.3, 5.0, q);
      st.gap = 0.012 * (1 - smooth(4.4, 5.1, q)); st.brk = 1 - smooth(4.0, 5.1, q);
      const up = smooth(T_RISE - 0.9, T_RISE + 0.9, t), b = Math.exp(-(((q - 5.25) / 0.1) ** 2)) + Math.exp(-(((q - 5.85) / 0.1) ** 2)), gold = smooth(3.4, 5.1, q);
      st.glow = 0.12 * st.seam + 0.85 * gold + 0.5 * b + 0.25 * up + 1.3 * smooth(T_RISE - 0.5, T_RISE + 0.3, t);
      const wk = (t * 0.78) % 1;                                         // it still beats, weakly
      st.ember = (0.72 + 0.4 * (Math.exp(-(((wk - 0.1) / 0.06) ** 2)) + 0.5 * Math.exp(-(((wk - 0.3) / 0.07) ** 2)))) * (1 - 0.25 * crack) * (1 - 0.5 * smooth(0.3, 2.2, q));
      if (t < T_HIT + 0.12) {
        const y0 = 1 - (2 * (1.32 * heartPx + 16)) / H;
        st.quad = smooth(T_SHOW, T_SHOW + 0.9, t);
        st.cx = 0; st.cy = lerp(y0, yW, ee) + 0.05 * hsN * Math.sin(t * 1.6) * (1 - Math.min(e, 1));
        if (t > T_FALL0) st.cut = (yW * 0.5 + 0.5) * glc.height;
        if (!cracked && t >= T_CRACK) {
          cracked = true;
          for (let k = 0; k < 9; k++) { const a = rnd() * TAU, w = unproject(st.cx + (Math.cos(a) * 0.6 * hsN * H) / W, st.cy + Math.sin(a) * 0.6 * hsN, impact[1]); sparks.push([w[0], w[1], w[2], Math.cos(a) * 0.22, Math.sin(a) * 0.2 + 0.1, 0, 0, 0.7 + rnd() * 0.6, 0.035 + rnd() * 0.03, rnd() * TAU, 0, 0.5]); }
        }
        if (t > T_FALL0 + 0.15 && t > nextDust && st.cy - hsN > yW) {       // as it falls it leaves embers on the air
          const a = rnd() * TAU, r = 0.75 * Math.sqrt(rnd()), w = unproject(st.cx + (Math.cos(a) * r * hsN * H) / W, st.cy + Math.sin(a) * r * hsN, impact[1]);
          sparks.push([w[0], w[1], w[2], (rnd() - 0.5) * 0.1, 0.05 + rnd() * 0.2, 0, 0, 0.6 + rnd() * 0.6, 0.04 + rnd() * 0.04, rnd() * TAU, 0, 0.35]);
          nextDust = t + 0.06;
        }
        if (!tipIn && st.cy - hsN <= yW) { tipIn = true; drop(impact[0], impact[1], 4, 0.012, 0.6); splash(impact[0], impact[1], 5, 0.6); }
      }
      if (q > -0.08) {
        st.lay = smooth(-0.08, 0.08, q) * (1 - smooth(T_RISE + 0.05, T_RISE + 0.6, t));
        st.layScale = (1 - 0.12 * smooth(0, 1.5, q) + 0.14 * up) * (1 + 0.035 * b);
        st.warm = st.lay * (0.5 * st.seam + 2.6 * gold + 1.2 * b);
        if (healB === 0 && q > 5.2) { healB = 1; drop(src[0], src[1], 4.5, 0.007, 0.5); }
        if (healB === 1 && q > 5.8) { healB = 2; drop(src[0], src[1], 4.5, 0.008, 0.5); }
      }
      if (!gave && q > 2.2) { gave = true; sendMotes(); }
      for (const m of motes) {
        if (!m.go && t >= m.t0) { m.go = true; m.x0 = LX[m.i]; m.z0 = LZ[m.i]; }
        if (m.go && !m.done && t >= m.t0 + m.dur) { m.done = true; if (rnd() < 0.34) drop(src[0] + (rnd() - 0.5) * 0.12, src[1] + (rnd() - 0.5) * 0.05, 2.4, 0.0016, 0); }
      }
    }

    // ----- healed: out of the water and up to the moon
    if (t >= T_RISE) {
      const k = t - T_RISE, c = cam.p[1] + RIM, z0 = impact[1], em = Math.asin(moon.dir[1]), pitch = Math.asin(-cam.f[1]);
      const depth = (y, z) => (y - cam.p[1]) * cam.f[1] + z * cam.f[2];
      const U0 = hsN * TY * depth(-RIM, z0), hA = 1.14 * U0, h0 = -1.08 * U0;
      let y, z, x = 0, sB = 0, rot = 0;
      if (k < OUT) { const s = k / OUT; y = h0 + (hA - h0) * s * s * (3 - 2 * s) - RIM; z = z0; rot = 0.12 * Math.sin(k * 3.3) * smooth(0.1, 0.45, s) * Math.pow(1 - s, 0.8); }       // it rocks a little as the water lets it go
      else {
        sB = clamp((k - OUT) / UP, 0, 1);
        const E = smoother(sB), ta = Math.atan((hA - c) / z0), pa = Math.atan((hA + c) / z0);
        const te = em - 0.06 * hsN * TY * Math.cos(em + pitch) ** 2, pe = Math.atan(Math.tan(te) + (2 * c) / 600);   // the moon comes to sit behind its middle
        const th = lerp(ta, te, E), ph = lerp(pa, pe, E), dT = Math.tan(ph) - Math.tan(th);
        z = (2 * c) / dT; y = (c * (Math.tan(ph) + Math.tan(th))) / dT - RIM;
        // it does not go up like a thing on a string: it drifts a little to one side and back, leaning the way it goes
        x = z * Math.tan(0.034 * sway(sB)); rot = sB < 1 ? (-2.0 * 0.034 * (sway(sB + 0.002) - sway(sB - 0.002))) / 0.004 / UP : 0.028 * Math.sin((t - T_HOME) * 0.55);
      }
      // its beat, once it is home: two swells and a rest; a finger on it is one more
      let beat = 0;
      if (t >= T_HOME) {
        const bt = (t - T_HOME) / BEAT, bp = bt - Math.floor(bt);
        beat = Math.exp(-(((bp - 0.08) / 0.045) ** 2)) + 0.6 * Math.exp(-(((bp - 0.26) / 0.05) ** 2));
        if (Math.floor(bt) !== beatN) { beatN = Math.floor(bt); drop(src[0], src[1], 3.6, 0.0026, 0); }
      }
      const tp = t - tapT; if (tp < 1) beat += 1.3 * Math.exp(-(((tp - 0.07) / 0.07) ** 2));
      st.beat = beat;
      st.flare = Math.exp(-(((t - T_HOME - 0.15) / 0.6) ** 2));
      st.pres = 1; st.P = [x, y, z]; st.rot = rot; st.U = hsN * TY * depth(y, z) * (1 + 0.035 * beat + 0.03 * st.flare);
      st.sglow = lerp(1, 0.5, smooth(OUT, OUT + UP, k)) + 0.3 * beat + 0.5 * st.flare;
      st.back = moonK * smooth(0.45, 1, sB) * (1 + 0.7 * st.flare);
      if (!home && t >= T_HOME) { home = true; skyRing(); }
      // the water it leaves
      if (!risen) { risen = true; drop(src[0], src[1], 6.5, -0.014, 0); nextStir = t + 0.3; }
      if (k < OUT && t > nextStir) { drop(src[0] + (rnd() - 0.5) * 0.25, src[1] + (rnd() - 0.5) * 0.06, 4.5, 0.005, 0.25); nextStir = t + 0.13; }
      if (!left && y - st.U >= -RIM) { left = true; leftT = t; drop(src[0], src[1], 7, 0.028, 2.4); splash(src[0], src[1], 14, 1.15); nextDrip = t + 0.05; }
      if (left && z < 4.3 && t > nextDrip) {            // the water runs off it, at first from all along its lower edge, then in drops from its point
        const wet = 1 - smooth(0.1, 1.7, t - leftT), u = (rnd() * 2 - 1) * 0.86 * wet;
        parts.push([x + u * st.U, y + (-1 + 0.95 * Math.abs(u)) * st.U, z, 0, -0.2, 0, 0, 3, wet > 0.1 ? 0.013 + 0.008 * rnd() : 0.022]);
        nextDrip = t + lerp(0.16 + rnd() * 0.22, 0.04, wet);
      }
      if (left && sB < 0.985 && t > nextDust) {         // and it leaves a little of its gold on the air behind it
        const U = st.U, u = rnd() * 2 - 1;            // from its lower edge, and from under its point
        sparks.push([x + u * 0.95 * U, y + (-1.08 + 0.8 * Math.abs(u) - 0.3 * rnd()) * U, z, u * 0.1 * U, -(0.04 + 0.26 * rnd()) * U, 0, 0, 0.9 + rnd() * 1.0, (0.3 + rnd() * 0.34) * U, rnd() * TAU, 1, 0.3 * U]);
        nextDust = t + 0.05 + rnd() * 0.05;
      }
      if (!arrived && t >= T_HOME - 0.3) { arrived = true; for (let n = 0; n < 12; n++) smallHeart(true); nextHeart = t + 0.6; }
      if (arrived && t > nextHeart && hearts.length < 16) { smallHeart(false); nextHeart = t + 0.5 + rnd() * 0.5; }
    }

    // the two letters take the heart's light: while it turns to gold beside them, and with every beat after
    const lg = smooth(T_HIT + 3.4, T_HIT + 5.2, t) * (1 - 0.5 * smooth(T_RISE + 0.8, T_RISE + 3, t)) + 0.25 * st.beat * homeK;
    st.inlay = [1 + 0.9 * lg, 0.4 * lg];

    for (let i = hearts.length - 1; i >= 0; i--) {
      const p = hearts[i]; p[6] += dt;
      if (p[6] > 0) { p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; }
      if (p[6] > p[7]) hearts.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p[6] += dt; p[4] -= p[11] * dt; p[0] += p[3] * dt; p[1] += p[4] * dt;
      if (p[6] > p[7]) sparks.splice(i, 1);
    }
  }

  // the broken heart, drawn: into its own picture while it lies in the water, or straight onto the screen while it falls
  function shardDraw(cx, cy, hw, hh, ext, px, out, cut, a) {
    const P = P_SHARD; gl.useProgram(P.p);
    gl.uniform1i(P.u("uSdf"), U_SDF); gl.uniform4f(P.u("uBox"), cx, cy, hw, hh); gl.uniform2f(P.u("uExt"), ext, ext);
    gl.uniform4fv(P.u("uShA"), shA); gl.uniform4fv(P.u("uShB"), shB);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uPx"), px); gl.uniform1f(P.u("uGap"), st.gap); gl.uniform1f(P.u("uBrk"), st.brk); gl.uniform1f(P.u("uSeam"), st.seam);
    gl.uniform1f(P.u("uGoldF"), st.goldF); gl.uniform1f(P.u("uGlow"), st.glow); gl.uniform1f(P.u("uEmber"), st.ember); gl.uniform1f(P.u("uOut"), out); gl.uniform1f(P.u("uA"), a); gl.uniform1f(P.u("uCut"), cut);
    gl.bindVertexArray(blobVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---------- the heart of water. Once the healed heart is home, a finger held on the pool draws a drop up out of it;
  // as it rises it takes the shape of the heart and hangs in front of the sky, clear, so that what is behind it is seen
  // through it turned over, as through any thick drop. It beats, lets a drop fall now and then, and when the finger
  // lifts it goes back into the pool.
  const VS_BLOB = `#version 300 es
precision highp float;
in vec2 aQ; uniform vec4 uBox;
out vec2 vQ;
void main(){ vQ = aQ * 1.6; gl_Position = vec4(uBox.xy + aQ * uBox.zw, 0., 1.); }`;
  const FS_BLOB = `#version 300 es
precision highp float;
uniform sampler2D uSdf, uBack; uniform vec2 uRes, uMoonTo; uniform vec4 uClamp;
uniform float uTime, uMorph, uPx, uRpx, uTurn, uWob, uDrip;
uniform vec3 uHor, uZen, uMoonCol;
in vec2 vQ; out vec4 o;
float sdf(vec2 q){
  q.x /= uTurn;
  q += 0.035 * vec2(sin(q.y * 4.3 + uTime * 3.1), cos(q.x * 3.7 + uTime * 2.6)) * uWob;
  float s = mix(length(q - vec2(0., -0.08)) - 0.60, texture(uSdf, q / 1.5 * .5 + .5).r, uMorph);
  float dr = length(q - vec2(0., -1.0 - uDrip)) - 0.10 * (1. - uDrip * 1.5);     // a drop gathering at the point, and leaving it
  float k = 0.16, hh = clamp(0.5 + 0.5 * (dr - s) / k, 0., 1.);
  return mix(dr, s, hh) - k * hh * (1. - hh);
}
void main(){
  float s = sdf(vQ), a = clamp(0.5 - s / uPx, 0., 1.);
  if (a <= 0.) discard;
  vec2 e = vec2(max(uPx * 1.5, 0.045), 0.);
  vec2 g = vec2(sdf(vQ + e.xy) - sdf(vQ - e.xy), sdf(vQ + e.yx) - sdf(vQ - e.yx)); g /= max(length(g), 1e-5);
  float u = clamp(-s / 0.40, 0., 1.), w = 1. - u;
  vec3 n = normalize(vec3(g * (w / sqrt(max(1. - w * w, 1e-3))), 1.));            // round as a drop: steep at the edge, flat in the middle
  // through it: the picture behind, turned over as a thick lens does it, its colours a little apart toward the rim
  vec2 off = -n.xy * uRpx * 1.15 * (0.45 + 0.55 * u), p = gl_FragCoord.xy;
  vec3 col = vec3(texture(uBack, clamp((p + off) / uRes, uClamp.xy, uClamp.zw)).r, texture(uBack, clamp((p + off * 1.02) / uRes, uClamp.xy, uClamp.zw)).g, texture(uBack, clamp((p + off * 1.04) / uRes, uClamp.xy, uClamp.zw)).b);
  col = col * vec3(0.92, 0.97, 1.0) + vec3(0.030, 0.055, 0.085) * (0.45 + 0.55 * u);
  // on it: the sky at its edges, the moon's glint, and the pool's light from below
  vec3 env = mix(uHor * 1.6, uZen * 2.5, n.y * .5 + .5) + vec3(0.36, 0.52, 0.74) * max(-n.y, 0.) * 0.95;
  col = mix(col, env, (0.03 + 0.97 * pow(1. - n.z, 3.5)) * 0.75);
  float sp = max(dot(n, normalize(vec3(uMoonTo * 0.75, 0.66))), 0.);
  col += uMoonCol * (1.1 * pow(sp, 110.) + 0.16 * pow(sp, 10.)) + vec3(0.5, 0.7, 1.0) * (0.26 * pow(1. - n.z, 2.) * max(-n.y, 0.) + 0.20 * pow(1. - n.z, 7.));
  o = vec4(col * a, a);
}`;
  const P_BLOB = program(VS_BLOB, FS_BLOB, ["aQ"]);
  const blobVao = gl.createVertexArray();
  gl.bindVertexArray(blobVao); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  const U_BACK = 13;
  let backTex = null, stage = [0, 1, 2.6], blobS = 0.16;
  const blob = { on: false, ph: 0, t0: 0, x0: 0, z0: 0, auto: false, rel: false, x: 0, y: 0, z: 0, s: 0, morph: 0, wob: 1, drip: -1, nextDrip: 0, turn: 1 };
  let holdAt = null, holdT = 0;
  const RISE = 1.6, FALL = 0.6;
  function blobSetup() { // where it hangs: over the pool, in front of the far edge and the sky, clear of the moon
    if (backTex) gl.deleteTexture(backTex);
    backTex = tex(U_BACK, glc.width, glc.height, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, null, {});
    const w = hToWater(0, 0.15), z = w[1], ny = Math.tan(Math.asin(-cam0.f[1])) / TY + 0.07, c = cam0.u[1], sn = cam0.u[2];
    blobS = Math.min(0.36 * W, 0.2 * H) / H;
    stage = [0, 1 + (z * (ny * TY * c - sn)) / (c + ny * TY * sn), z];
    blob.on = false;
  }
  function liftStart(x, z, auto) {
    if (blob.on) return;
    blob.on = true; blob.ph = 0; blob.t0 = t; blob.x0 = x; blob.z0 = z; blob.auto = auto; blob.rel = false; blob.drip = -1; blob.nextDrip = t + RISE + 1.2;
    drop(x, z, 5, -0.016, 1.2);                       // the water it takes with it
  }
  function liftRelease() { if (blob.on && !blob.auto) blob.rel = true; }
  function liftTick(dt) {
    if (pDown && holdAt && !blob.on && t > T_HOME + 0.5 && t - holdT > 0.5) liftStart(holdAt[0], holdAt[1], false);
    if (!blob.on) return;
    const q = t - blob.t0;
    if (blob.ph === 0) {
      const e = smooth(0, 1, q / RISE);
      blob.x = lerp(blob.x0, stage[0], e); blob.z = lerp(blob.z0, stage[2], e); blob.y = lerp(-RIM, stage[1], e * e * (3 - 2 * e) * 0.5 + e * 0.5);
      blob.s = blobS * (0.22 + 0.78 * e); blob.morph = smooth(0.3, 0.95, q / RISE); blob.wob = 1.6 - 1.0 * e; blob.turn = 1;
      if (q >= RISE) { blob.ph = 1; blob.t0 = t; }
    } else if (blob.ph === 1) {
      const bp = (q * 0.95) % 1, beat = Math.exp(-((bp / 0.05) ** 2)) + 0.6 * Math.exp(-(((bp - 0.2) / 0.05) ** 2));   // two quick swells, then rest
      blob.x = stage[0]; blob.z = stage[2]; blob.y = stage[1] + 0.02 * Math.sin(q * 1.4);
      blob.s = blobS * (1 + 0.04 * beat); blob.morph = 1; blob.wob = 0.55 + 0.5 * beat; blob.turn = 1 - 0.1 * (0.5 - 0.5 * Math.cos(q * 0.8));
      if (blob.drip >= 0) { blob.drip += dt / 0.7; if (blob.drip >= 0.5) { blob.drip = -1; parts.push([blob.x, blob.y - (1.5 * blob.s * stage[2] * TY), blob.z, 0, -0.3, 0, 0, 3, 0.026]); } }
      else if (t > blob.nextDrip) { blob.drip = 0; blob.nextDrip = t + 1.6 + rnd() * 1.2; }
      if ((blob.auto && q > 4.6) || (!blob.auto && (blob.rel || q > 14)) ) { blob.ph = 2; blob.t0 = t; }
    } else {
      const e = Math.min(1, q / FALL), ee = e * e;
      blob.y = lerp(stage[1], -RIM, ee); blob.s = blobS * (1 - 0.35 * ee); blob.morph = 1 - 0.75 * ee; blob.wob = 0.6 + 1.2 * e; blob.turn = 1 - 0.25 * ee; blob.drip = -1;
      if (e >= 1) { blob.on = false; drop(blob.x, blob.z, 7, 0.03, 2.6); splash(blob.x, blob.z, 16, 1.35); }
    }
  }
  function liftDraw() {
    if (!blob.on) return;
    const p = project(cam, blob.x, blob.y, blob.z), hw = (1.6 * blob.s * H) / W, hh = 1.6 * blob.s, gw = glc.width, gh = glc.height;
    // the picture behind it and around it
    const x0 = clamp(Math.floor(((p[0] - hw * 2.3) * 0.5 + 0.5) * gw), 0, gw - 2), x1 = clamp(Math.ceil(((p[0] + hw * 2.3) * 0.5 + 0.5) * gw), x0 + 1, gw);
    const y0 = clamp(Math.floor(((p[1] - hh * 2.3) * 0.5 + 0.5) * gh), 0, gh - 2), y1 = clamp(Math.ceil(((p[1] + hh * 2.3) * 0.5 + 0.5) * gh), y0 + 1, gh);
    bind(U_BACK, backTex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x0, y0, x1 - x0, y1 - y0);
    const P = P_BLOB; gl.useProgram(P.p);
    gl.uniform1i(P.u("uSdf"), U_SDF); gl.uniform1i(P.u("uBack"), U_BACK); gl.uniform2f(P.u("uRes"), gw, gh);
    gl.uniform4f(P.u("uClamp"), (x0 + 1) / gw, (y0 + 1) / gh, (x1 - 1) / gw, (y1 - 1) / gh);
    gl.uniform4f(P.u("uBox"), p[0], p[1], hw, hh);
    const rpx = (blob.s * gh) / 2, mx = (moon.ndc[0] - p[0]) * W, my = (moon.ndc[1] - p[1]) * H, ml = Math.hypot(mx, my) || 1;
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uMorph"), blob.morph); gl.uniform1f(P.u("uPx"), 1 / rpx); gl.uniform1f(P.u("uRpx"), rpx);
    gl.uniform1f(P.u("uTurn"), blob.turn); gl.uniform1f(P.u("uWob"), blob.wob); gl.uniform1f(P.u("uDrip"), Math.max(blob.drip, 0));
    gl.uniform2f(P.u("uMoonTo"), mx / ml, my / ml);
    gl.uniform3f(P.u("uHor"), 0.050, 0.047, 0.090); gl.uniform3f(P.u("uZen"), 0.006, 0.009, 0.028); gl.uniform3f(P.u("uMoonCol"), 0.775, 0.90, 1.25);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(blobVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---------- the garden. Once the healed heart stands glowing in front of the moon, the stone round the pool comes to
  // life: strawberry plants come up along the rim and in the foreground, orange trees rise in rows that run away to the
  // horizon under the heart, their fruit follows the leaves. Where the road between them ends a small house comes up,
  // and its lights come on. Some of the small hearts that leave the water open into butterflies; the air moves, and the
  // trees let their blossom go on it.
  const T_GROW = T_HOME + 0.9, FLY_FROM = T_GROW + 2.6, HATCH = 0.9;
  const garden = [], perches = [], flies = [], petals = [], shed = [];
  let poolFar = 7, nextFly = 0, flyMax = 9, grewBeat = false, petalMax = 14, nextPetal = 0, house = null;
  const backOut = (q, c) => 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2);     // out a little too far, and back: how a shoot comes up
  const FLY_TINT = [[1, 0.6, 0.16], [1, 0.84, 0.36], [1, 0.58, 0.68], [0.62, 0.84, 1], [1, 0.97, 0.9]], BLACK = [0, 0, 0], NIGHT = [1, 1, 1], LEAFY = [0.84, 0.92, 0.94], PETAL = [0.96, 0.92, 0.88], FRUIT_O = [1, 0.62, 0.22], FRUIT_S = [1, 0.3, 0.26], HEARTH = [1, 0.74, 0.42];
  const HOME_AT = 3.9, HOME_SIZE = 2.3, HOME_ON = [0.15, 0.6, 1.15];                     // the house: how far up the road it stands, how tall its picture is there, and when each of its lights comes on
  const halfAt = z => (z * cam0.f[2] - cam0.f[1]) * TX;                                   // half of what the eye sees of the ground, that far away

  // ----- the air. It is never quite still, and now and then a breath of wind crosses the garden from one side: each
  // thing leans as it passes and comes back.
  const wind = { t0: -99, dir: 1, next: 0, x0: 9 };
  function gustAt(x) { // how hard the breath blows at a place just now, toward its own side: 0 when the air is still
    const s = (t - wind.t0) * 3.2 - wind.x0 - wind.dir * x;                              // how far its front has gone past
    return s <= 0 || s > 24 ? 0 : wind.dir * smooth(0, 1.1, s) * Math.exp(-s / 3.4) * (1 + 0.3 * Math.sin(s * 2.1));
  }

  function plantGarden() {
    garden.length = 0; perches.length = 0; shed.length = 0;
    const s0 = seed; seed = 60613;
    poolFar = 0; for (const p of RING) { const n = hToNdc(p[0], p[1]), w = onPlane(cam0, n[0], n[1], 0); poolFar = Math.max(poolFar, w[1]); }
    // orange trees: the two rows nearest the middle leave the heart's light a way between them, a road; and where the
    // road ends, the house
    const hz = (poolFar + 1.25) * HOME_AT;
    [1.8, 3.7, 5.9, 8.4, 11.2].forEach(function (row, ri) {
      for (let k = 0; k < 7; k++) for (const side of [-1, 1]) {
        const z = (poolFar + 1.25 + 0.5 * ri) * Math.pow(1.36, k) * (ri % 2 ? 1.15 : 1) + (rnd() - 0.5) * 0.4, x = side * (row + (rnd() - 0.5) * 0.3), size = 2.2 + 0.5 * rnd();
        if (Math.abs(x) - 0.44 * size > halfAt(z)) continue;                              // it would never be seen
        if (!ri && z > 0.8 * hz && z < 1.1 * hz) { rnd(); rnd(); continue; }              // nothing stands before its door
        garden.push({ kind: 0, x: x, z: z, size: size, flip: -side, art: (k + ri + (side > 0 ? 1 : 0)) % 2, t0: 0.9 + 0.1 * (z - poolFar) + 0.45 * ri + rnd() * 0.5, dur: 2.6, ph: rnd() * TAU, go: false, shake: -9 });
      }
    });
    // strawberries, placed on the screen-heart so that they frame the pool on any screen: [across, up, height in the world]
    const NEAR = [[-1.16, -0.48, 0.23], [1.16, -0.5, 0.23], [-1.08, -0.86, 0.23], [1.09, -0.84, 0.23], [-0.9, -1.14, 0.22], [0.91, -1.13, 0.22], [-1.17, -0.02, 0.2], [1.17, -0.04, 0.2], [-1.18, 0.42, 0.2], [1.18, 0.4, 0.2],
      [-0.62, -1.36, 0.2], [0.63, -1.35, 0.2], [-1.06, -1.5, 0.22], [1.05, -1.52, 0.22], [-0.3, -1.56, 0.17], [0.32, -1.55, 0.17], [-0.8, -1.66, 0.2], [0.82, -1.65, 0.2], [0, -1.44, 0.13],
      [0, 0.98, 0.24], [-0.6, 1.14, 0.3], [0.62, 1.15, 0.3], [-1.13, 0.84, 0.3], [1.13, 0.86, 0.3], [-0.18, 1.27, 0.32], [0.22, 1.3, 0.32], [-1, 1.34, 0.34], [1.02, 1.36, 0.34]];
    const LOW = [[-0.72, -0.98, 0.1], [0.73, -0.97, 0.1], [-0.42, -1.2, 0.09], [0.43, -1.19, 0.09], [-0.97, -0.68, 0.1], [0.98, -0.66, 0.1], [-0.16, -1.3, 0.08], [0.17, -1.29, 0.08], [-0.36, 1.07, 0.14], [0.38, 1.07, 0.14], [-0.88, 1.05, 0.14], [0.9, 1.06, 0.14], [0.5, -1.72, 0.1], [-0.48, -1.7, 0.1]];
    const set = function (q, kind, i) { // a plant here, made smaller until none of it hangs over the water, so that the pool keeps its outline
      const n = hToNdc(q[0], q[1]), w = onPlane(cam0, n[0], n[1], 0); if (!w || Math.abs(n[0]) > 1.3) return;
      let size = q[2];
      for (; size > 0.07; size *= 0.88) {
        const hH = size / ((w[1] * cam0.f[2] - cam0.f[1]) * TY) / HB[3], hw = (hH * CW) / CH / 2;
        if (![[0.85, 0.62], [-0.85, 0.62], [0.6, 0.9], [-0.6, 0.9], [0, 1], [0.95, 0.35], [-0.95, 0.35], [0.3, 0.1], [-0.3, 0.1]].some(o => edgeDist(q[0] + o[0] * hw, q[1] + o[1] * hH) < 0.035)) break;
      }
      if (size <= 0.07) return;
      garden.push({ kind: kind, x: w[0], z: w[1], size: size, flip: rnd() < 0.5 ? -1 : 1, art: i % 2, t0: 0.28 * Math.hypot(q[0], q[1] + 0.1) + rnd() * 0.6, dur: kind === 1 ? 1.9 : 1.3, ph: rnd() * TAU, go: false, shake: -9 });
    };
    NEAR.forEach((q, i) => set(q, 1, i)); LOW.forEach((q, i) => set(q, 2, i));
    // where the screen is wide there is more stone to either side: more of both there
    const wide = W / hpx - 0.1, taken = [];
    for (let k = 0, n = 0; wide > 1.5 && k < 600 && n < Math.round((wide - 1.3) * 13); k++) {
      const q = [(1.32 + rnd() * (wide - 1.32)) * (k % 2 ? 1 : -1), -1.7 + rnd() * 3.05];
      if (taken.some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 0.36)) continue;
      taken.push(q); n++; q[2] = 0.2 + 0.12 * rnd() + 0.05 * Math.max(q[1], 0);
      set(q, n % 4 === 3 ? 2 : 1, n);
    }
    house = { kind: 3, x: 0, z: hz, size: HOME_SIZE, t0: 0.9 + 0.1 * (hz - poolFar) + 0.5, dur: 2.2, go: false, shake: -9, lit: false, next: 0 };
    garden.push(house);
    for (const p of garden) p.front = p.z < poolFar + 0.05;
    garden.sort((a, b) => b.z - a.z);                 // the far ones are drawn first
    // where a butterfly may settle: on some of the fruit. And which trees stand near enough for their blossom to be seen falling.
    for (const p of garden) {
      if (p.kind === 0 && p.z < poolFar + 7 && Math.abs(p.x) < halfAt(p.z) + 0.6) shed.push(p);
      if (p.kind === 2 || p.z > 13) continue;
      const A = p.kind ? CLUMPS[p.art] : TREES[p.art], w = p.kind ? CW : TW, hgt = p.kind ? CH : TH, foot = p.kind ? 278 : 504;
      for (let k = 0; k < (p.kind ? 2 : 3); k++) { const f = A.fruit[(k * 3 + 1) % A.fruit.length]; perches.push([p.x + p.flip * ((f[0] - w / 2) / hgt) * p.size, ((foot - f[1]) / hgt) * p.size + 0.012, p.z - 0.03, T_GROW + p.t0 + p.dur]); }
    }
    flyMax = wide > 1.5 ? 14 : 9; petalMax = wide > 1.5 ? 26 : 18; wind.x0 = halfAt(poolFar + 7) + 1.5;
    seed = s0;
  }
  function gardenReset() { flies.length = 0; petals.length = 0; nextFly = FLY_FROM; nextPetal = T_GROW + 5; grewBeat = false; wind.t0 = -99; wind.next = T_GROW + 9; for (const p of garden) { p.go = false; p.shake = -9; } if (house) { house.lit = false; house.next = 0; } }

  // ----- butterflies. Each begins as one of the small hearts that leave the water: it rises a little way, and opens.
  // After that it flies to a place, settles there a while if it is a place to settle, and chooses another.
  function flyNew() {
    const i = flies.length; let hx = 0, hy = 0;
    for (let k = 0; k < 14; k++) { hx = (rnd() * 2 - 1) * 0.8; hy = -0.72 + rnd() * 1.4; if (edgeDist(hx, hy) < -0.14 && Math.hypot(hx - SPOT[0], hy - SPOT[1]) > 0.24) break; }
    const w = hToWater(hx, hy);
    flies.push({ p: [w[0], -RIM + 0.012, w[1]], v: [(rnd() - 0.5) * 0.05, 0.19 + rnd() * 0.07, (rnd() - 0.5) * 0.03], h: [0, 1], tg: [0, 1, 4], kind: 0, perch: false, until: 0, ph: rnd() * TAU,
      tint: FLY_TINT[i % FLY_TINT.length], from: i % 3 === 1 ? ROSE : GOLDEN, col: [1, 1, 1], size: 0.076 + rnd() * 0.028, sp: 0.5 + rnd() * 0.3, art: i % 2, born: t, egg: 1.5 + rnd() * 0.5, out: false, fly: false,
      fp: 0, fr: 30 + rnd() * 7, gl: 0, gk: 0, open: 0.06 });
    drop(w[0], w[1], 2.4, 0.0022, 0);
  }
  function flyAim(b, away) {
    const r = away ? 0.9 : rnd(), ready = perches.filter(p => t > p[3]);
    b.kind = 0;
    if (r < 0.46 && ready.length) { const p = ready[Math.floor(rnd() * ready.length)]; b.tg = [p[0], p[1], p[2]]; b.kind = 1; }
    else if (r < 0.66) { // to the water, to drink
      let hx = 0, hy = 0; for (let k = 0; k < 12; k++) { hx = (rnd() * 2 - 1) * 0.9; hy = -0.8 + rnd() * 1.6; if (edgeDist(hx, hy) < -0.1 && Math.hypot(hx - SPOT[0], hy - SPOT[1]) > 0.3) break; }
      const w = hToWater(hx, hy); b.tg = [w[0], -RIM + 0.03, w[1]]; b.kind = 2;
    } else if (r < 0.8) { // up to the heart
      const d = norm([st.P[0] - cam.p[0], st.P[1] - cam.p[1], st.P[2] - cam.p[2]]), s = 5 + rnd() * 2;
      b.tg = [cam.p[0] + d[0] * s + (rnd() - 0.5) * 1.1, cam.p[1] + d[1] * s + (rnd() - 0.5) * 0.6, cam.p[2] + d[2] * s];
    } else { const z = 2.2 + rnd() * 4.5; b.tg = [(rnd() * 2 - 1) * Math.min(halfAt(z) * 0.9, 2.4), 0.3 + rnd() * 1.1, z]; }       // or simply about
  }
  function takeOff(b, away, vy) { // it leaves where it sat, its wings going on from wherever they were
    b.perch = false; b.gl = 0; b.fp = Math.acos(clamp((b.open - 0.1) / 0.45 - 1, -1, 1)); flyAim(b, away); if (vy) b.v[1] = vy;
  }
  function flyTick(b, dt) {
    const age = t - b.born;
    if (age < b.egg + HATCH) {                          // still a heart, rising; then slowing as it opens
      const k = age < b.egg ? 1 : 0.35;
      b.p[0] += (b.v[0] + 0.03 * Math.sin(t * 1.3 + b.ph)) * dt * k; b.p[1] += b.v[1] * dt * k; b.p[2] += b.v[2] * dt * k;
      const u = clamp((age - b.egg) / HATCH, 0, 1), e = smoother(u), c = smooth(0.3, 1, u);
      b.open = lerp(0.06, 1, e); b.col = [lerp(b.from[0], b.tint[0], c), lerp(b.from[1], b.tint[1], c), lerp(b.from[2], b.tint[2], c)];
      if (!b.out && u > 0.3) { b.out = true; for (let n = 0; n < 4; n++) { const a = rnd() * TAU; sparks.push([b.p[0], b.p[1], b.p[2], Math.cos(a) * 0.09, Math.sin(a) * 0.09 + 0.05, 0, 0, 0.6 + rnd() * 0.4, b.size * (0.5 + rnd() * 0.4), rnd() * TAU, 1, 0.12]); } }
      return;
    }
    if (!b.fly) { b.fly = true; b.col = b.tint; b.v = [0, 0.12, 0]; flyAim(b, false); }
    if (b.perch) {
      b.open += (0.52 + 0.42 * Math.sin(t * 2.4 + b.ph) - b.open) * Math.min(1, dt * 6);      // settled: its wings open and close slowly
      if (t > b.until) takeOff(b, false, 0);
      return;
    }
    const dx = b.tg[0] - b.p[0], dy = b.tg[1] - b.p[1], dz = b.tg[2] - b.p[2], d = Math.hypot(dx, dy, dz) || 1e-3;
    const fl = Math.min(1, d / 0.35), sp = b.sp * clamp(d / 0.45, 0.14, 1), k = Math.min(1, dt * (2.4 + 5 * (1 - fl)));     // it slows as it comes to where it is going
    b.v[0] += ((dx / d) * sp - b.v[0]) * k; b.v[1] += ((dy / d) * sp - b.v[1]) * k; b.v[2] += ((dz / d) * sp - b.v[2]) * k;
    // its wings: a few beats, then they are held out a moment and it glides
    if (b.gl > 0) b.gl -= dt;
    else { const n0 = Math.floor(b.fp / TAU); b.fp += dt * b.fr; if (Math.floor(b.fp / TAU) !== n0 && d > 0.6 && rnd() < 0.16) b.gl = 0.2 + rnd() * 0.3; }
    b.gk += ((b.gl > 0 ? 1 : 0) - b.gk) * Math.min(1, dt * 12);
    b.open = lerp(0.1 + 0.9 * (0.5 + 0.5 * Math.cos(b.fp)), 0.88, b.gk);
    b.p[0] += (b.v[0] + 0.2 * fl * Math.cos(t * 2.3 + b.ph) + 0.5 * gustAt(b.p[0])) * dt;
    b.p[1] += (b.v[1] + fl * (0.26 * Math.sin(b.fp) * (1 - b.gk) - 0.07 * b.gk)) * dt;       // every beat lifts it; gliding, it sinks a little
    b.p[2] += b.v[2] * dt;
    // which way it heads, as the screen shows it
    const p = project(cam, b.p[0], b.p[1], b.p[2]), q = project(cam, b.p[0] + b.v[0] * 0.2, b.p[1] + b.v[1] * 0.2, b.p[2] + b.v[2] * 0.2), hx = ((q[0] - p[0]) * W) / H, hy = q[1] - p[1], l = Math.hypot(hx, hy) || 1, hk = 1 - Math.exp(-dt * 7);
    b.h[0] += (hx / l - b.h[0]) * hk; b.h[1] += (hy / l + 0.35 - b.h[1]) * hk;
    if (d < 0.015) {
      if (b.kind) { b.perch = true; b.until = t + 2.4 + rnd() * 4; b.p = b.tg.slice(); if (b.kind === 2) drop(b.tg[0], b.tg[2], 2.2, 0.0012, 0); }
      else flyAim(b, false);
    } else if (!b.kind && d < 0.3) flyAim(b, false);    // nowhere to settle there: it turns for somewhere else before it gets there
  }
  function fliesStartle(x, z) { // a touch on the water sends off whatever was near it
    for (const b of flies) if (b.fly && b.p[1] < 0.5 && Math.hypot(b.p[0] - x, b.p[2] - z) < 0.55) takeOff(b, true, 0.5);
  }
  function fliesLift() { // and a beat of the heart under a finger, most of those that had settled
    for (const b of flies) if (b.perch && rnd() < 0.7) takeOff(b, false, 0.3);
  }
  function fliesDraw() {
    for (const b of flies) {
      const p = project(cam, b.p[0], b.p[1], b.p[2]); if (p[2] < 0.3 || nD + 6 > MAXS) continue;
      const age = t - b.born, u = clamp((age - b.egg) / HATCH, 0, 1);
      if (u < 1) {                                    // the heart it comes from: it grows as it rises, and folds away as the wings come out of it
        const k = clamp(age / b.egg, 0, 1), ha = smooth(0, 0.15, k) * (1 - smooth(0.1, 0.62, u)), hs = b.size * (0.5 + 0.45 * k);
        if (ha > 0) {
          thing(b.p[0], b.p[1], b.p[2], hs * 2.8, 1, R_GLOW, b.from, 0.24 * ha, 0, 1, 0, 0.5);
          thing(b.p[0], b.p[1], b.p[2], hs * (1 + 0.25 * u), 1 - 0.55 * smooth(0, 0.6, u), R_HEART, b.from, 0.95 * ha, 0.16 * Math.sin(t * 1.1 + b.ph) * (1 - u), 0, 0, 0.9);
        }
        if (u <= 0) continue;
      }
      const hh = b.size / 2 / (p[2] * TY), a = smooth(0.02, 0.5, u);
      const rot = Math.atan2(-b.h[0], b.h[1]), c = Math.cos(rot), s = Math.sin(rot), w = b.open, hw = hh * 0.8 * w;
      const m = b.p[1] < 0.7 && b.p[2] < poolFar + 0.3 ? project(cam, b.p[0], -2 * RIM - b.p[1], b.p[2]) : null;       // low over the pool, the water shows it
      put(sprD, nD++, p[0], p[1], hh * 2.4, 1, R_GLOW, b.col, (0.1 + 0.3 * (1 - u)) * a, 0, 1, false, 0);
      for (let side = -1; side <= 1; side += 2) {
        const ox = side * 0.875 * hw, oy = 0.05 * hh;
        put(sprD, nD++, p[0] + ((c * ox - s * oy) * H) / W, p[1] + s * ox + c * oy, hh, side * 0.8 * w, R_WING[b.art], b.col, a, rot, 0, false, 0);
        if (m && nM < MAXS) put(sprM, nM++, m[0] + ((c * ox + s * oy) * H) / W, m[1] - s * ox - c * oy, hh, side * 0.8 * w, R_WING[b.art], b.col, 0.6 * a, -rot, 0, true, 0);
      }
      put(sprD, nD++, p[0] + ((s * 0.257 * hh) * H) / W, p[1] - c * 0.257 * hh, hh * 0.72, 32 / 112, R_BODY, NIGHT, a, rot, 0, false, 0);
    }
  }

  // ----- blossom. A petal leaves one of the nearer trees, rides the air toward the pool, turning over as it falls, and
  // comes down on the stone or on the water. On the water it makes the smallest of rings, and floats a while.
  function petalNew(p, more) {
    if (petals.length >= petalMax + (more ? 8 : 0)) return;
    const x = p.x + (rnd() - 0.5) * 0.7 * p.size, in_ = x > 0 ? -1 : 1;
    petals.push({ p: [x, p.size * (0.44 + 0.32 * rnd()), p.z - 0.06], v: [in_ * (0.04 + rnd() * 0.22) * Math.min(1, Math.abs(x) / 1.5), -(0.13 + rnd() * 0.09), -(0.4 + rnd() * 0.55)], age: 0, ph: rnd() * TAU, w1: 1.2 + rnd() * 1.3, w2: 2.6 + rnd() * 2.6, size: 0.038 + rnd() * 0.024, on: 0, life: 0, wet: false });
  }
  function petalsTick(dt) {
    if (t > nextPetal && shed.length) {
      const p = shed[Math.floor(rnd() * shed.length)];
      if (t > T_GROW + p.t0 + p.dur * 0.8) petalNew(p);
      nextPetal = t + 0.4 + rnd() * 0.7;
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const q = petals[i]; q.age += dt;
      if (q.on) {                                     // lying where it came down
        if (q.on === 1) { q.p[0] += (0.012 * Math.sin(t * 0.4 + q.ph) + 0.05 * gustAt(q.p[0])) * dt; q.p[2] += 0.008 * Math.cos(t * 0.33 + q.ph) * dt; }
        if (q.age > q.life) petals.splice(i, 1);
        continue;
      }
      const g = gustAt(q.p[0]);
      q.p[0] += (q.v[0] + 0.2 * Math.sin(t * q.w1 + q.ph) + 0.9 * g) * dt;
      q.p[1] += q.v[1] * (0.7 + 0.5 * Math.sin(t * q.w2 + q.ph * 1.3)) * (1 - 0.6 * Math.min(1, Math.abs(g))) * dt;
      q.p[2] += q.v[2] * dt;
      if (q.p[2] < 0.6 || q.age > 22 || Math.abs(q.p[0]) > halfAt(q.p[2]) + 0.8) { petals.splice(i, 1); continue; }
      if (!q.wet && q.p[1] <= 0.008) {                // at the level of the stone: is there stone here, or the pool?
        const hq = worldToH(q.p[0], q.p[2]);
        if (edgeDist(hq[0], hq[1]) < -0.03) q.wet = true;
        else { q.on = 2; q.p[1] = 0.006; q.age = 0; q.life = 3 + rnd() * 3; }
      } else if (q.wet && q.p[1] <= -RIM + 0.005) { q.on = 1; q.p[1] = -RIM + 0.004; q.age = 0; q.life = 7 + rnd() * 5; drop(q.p[0], q.p[2], 1.9, 0.0011, 0); }
    }
  }
  function petalsDraw(front) {
    for (const q of petals) {
      if ((q.p[2] < poolFar + 0.05) !== front) continue;
      const fog = 1 - 0.5 * haze(q.p[2]), col = [PETAL[0] * fog, PETAL[1] * fog, PETAL[2] * fog];
      if (q.on) {                                     // flat on the water or the stone, seen from the side
        const a = smooth(0, 0.3, q.age) * (1 - smooth(q.life - 1.6, q.life, q.age));
        thing(q.p[0], q.p[1], q.p[2], q.size * 0.36, 1.9, R_PETAL, col, 0.9 * a, 0.12 * Math.sin(q.ph * 3), 0, 0, q.on === 1 ? 0.6 : 0);
      } else {
        const turn = t * q.w2 + q.ph;                   // it turns over and over, so its width comes and goes
        thing(q.p[0], q.p[1], q.p[2], q.size, 0.7 * (0.28 + 0.72 * Math.abs(Math.sin(turn))), R_PETAL, col, 0.92 * smooth(0, 0.6, q.age), 0.9 * Math.sin(t * q.w1 + q.ph) + q.ph, 0, 0, q.p[1] < 0.5 && q.p[2] < poolFar + 0.3 ? 0.6 : 0);
      }
    }
  }

  // ----- the house at the end of the road. It comes up with the garden, the last of it, and when it stands its lights
  // come on one by one: a window, the other, and then the door, which stays open. The stone of the road is polished
  // and shows them, drawn out toward the eye as lights are on a wet street. After that a small heart leaves its chimney
  // now and then, where another house would let out smoke.
  function chimney(n) {
    const u = house.size / HOME_H;
    for (let k = 0; k < n; k++) hearts.push([house.x + 33 * u + (rnd() - 0.5) * 0.08, (HOME_G - 10) * u, house.z - 0.05, (rnd() - 0.5) * 0.16, 0.27 + rnd() * 0.15, 0, -k * 0.22, 4.4 + rnd() * 2, 0.25 + rnd() * 0.1, rnd() * TAU, rnd() < 0.5 ? 1 : 0]);
  }
  function homeTick() {
    const p = house, ts = t - T_GROW - p.t0 - p.dur;
    if (!p.lit && ts > HOME_ON[2] + 0.2) {            // the door opens: a little of the light inside comes out with it
      p.lit = true; p.next = t + 2.5;
      for (let k = 0; k < 6; k++) { const a = rnd() * Math.PI; sparks.push([p.x + (rnd() - 0.5) * 0.3, 0.2 + rnd() * 0.4, p.z - 0.06, Math.cos(a) * 0.5, 0.25 + Math.sin(a) * 0.5, 0, -rnd() * 0.3, 1 + rnd() * 0.8, 0.24 + rnd() * 0.16, rnd() * TAU, 1, 0.5]); }
    }
    if (p.lit && t > p.next) { chimney(1); p.next = t + 3.2 + rnd() * 3.4; }
  }
  function homeDraw(p) {
    const k = (t - T_GROW - p.t0) / p.dur; if (k <= 0) return;
    const q = project(cam, p.x, 0, p.z); if (q[2] < 0.3 || nD + 16 > MAXS) return;
    const g = k >= 1 ? 1 : Math.max(backOut(k, 0.45), 0.001), f = (p.size * g) / HOME_H / (q[2] * TY), ts = (k - 1) * p.dur;      // 'f': one dot of its picture, on the screen
    const at = function (cx, cy, w, h, rc, col, a, add, fog) { put(sprD, nD++, q[0] + ((cx - HOME_W / 2) * f * H) / W, q[1] + (HOME_G - cy) * f, (h / 2) * f, w / h, rc, col, a, 0, add, false, fog); };
    const knock = Math.exp(-(((t - p.shake - 0.12) / 0.3) ** 2));               // a finger on it: the fire inside leaps
    const live = (1 + 0.045 * Math.sin(t * 6.7) + 0.035 * Math.sin(t * 11.3 + 1.7)) * (1 + 0.14 * st.beat + 0.8 * knock);
    const on = HOME_ON.map(s => smooth(s, s + 0.5, ts)), fl = HOME_ON.map((s, i) => on[i] * live * (1 + 0.7 * Math.exp(-(((ts - s - 0.42) / 0.28) ** 2))));
    const all = ((fl[0] + fl[1] + 2 * fl[2]) / 4) * (1 + 0.07 * Math.sin(t * 0.9)), reach = 0.35 + 0.65 * smooth(HOME_ON[2], HOME_ON[2] + 1.8, ts);
    at(112, 100, 800, 800, R_GLOW, HEARTH, 0.42 * all, 1, 0);                    // the air round it is lit
    at(112, HOME_G + 1, 250, 13, R_GLOW, BLACK, 0.5 * g, 0, 0);
    at(112, HOME_G + 42, 230, 120, R_GLOW, HEARTH, 0.16 * all, 1, 0);                // its lights in the stone of the road: under each window,
    at(68, HOME_G + 46, 30, 120, R_GLOW, HEARTH, 0.36 * fl[0], 1, 0); at(156, HOME_G + 46, 30, 120, R_GLOW, HEARTH, 0.36 * fl[1], 1, 0);
    at(112, HOME_G + 2 + 135 * reach, 34, 270 * reach, R_GLOWD, HEARTH, 0.85 * fl[2], 1, 0);       // and from the open door a long way down the road, toward the pool (the lower half of a glow: brightest at the step)
    at(112, HOME_H / 2, HOME_W, HOME_H, R_HOME, NIGHT, 1, 0, 0.5);
    at(68, 118, 56, 56, R_WIN, NIGHT, on[0], 0.3, 0); at(156, 118, 56, 56, R_WIN, NIGHT, on[1], 0.3, 0); at(112, 128, 64, 84, R_DOOR, NIGHT, on[2], 0.3, 0);
    at(68, 118, 76, 76, R_GLOW, HEARTH, 0.22 * fl[0], 1, 0); at(156, 118, 76, 76, R_GLOW, HEARTH, 0.22 * fl[1], 1, 0); at(112, 130, 104, 104, R_GLOW, HEARTH, 0.3 * fl[2], 1, 0);
    at(112, 104, 360, 300, R_GLOW, HEARTH, 0.17 * all, 1, 0);                    // and the haze before it takes some of it: the whole house glows
  }

  // A finger on a tree shakes some blossom out of it; on a strawberry plant, a small heart; on the house, its lights
  // leap and it lets go a few hearts at once.
  function gardenTouch(nx, ny) {
    if (t < T_GROW + 1) return false;
    if (house.lit) {
      const q = project(cam, house.x, house.size * 0.36, house.z), r = Math.max((house.size * 0.62) / (q[2] * TY), 44 / H);
      if (q[2] > 0.3 && Math.hypot(((nx - q[0]) * W) / H, ny - q[1]) < r) { house.shake = t; chimney(3); return true; }
    }
    let best = null, bd = 1;
    for (const p of garden) {
      if (p.kind >= 2 || (t - T_GROW - p.t0) / p.dur < 0.7) continue;
      const q = project(cam, p.x, p.size * (p.kind ? 0.42 : 0.6), p.z); if (q[2] < 0.3) continue;
      const d = Math.hypot(((nx - q[0]) * W) / H, ny - q[1]) / ((p.size * (p.kind ? 0.55 : 0.42)) / (q[2] * TY));       // how far off, in its own size on the screen
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return false;
    best.shake = t;
    if (best.kind === 0) for (let n = 0; n < 5; n++) petalNew(best, true);
    else hearts.push([best.x, best.size * 0.45, best.z - 0.02, (rnd() - 0.5) * 0.05, 0.11 + rnd() * 0.07, 0, 0, 2.8 + rnd() * 1.4, 0.03 + best.size * 0.07, rnd() * TAU, 1]);
    for (const b of flies) if (b.perch && Math.hypot(b.p[0] - best.x, b.p[2] - best.z) < best.size * 0.7 + 0.1) takeOff(b, true, 0.4);
    return true;
  }

  function gardenTick(dt) {
    if (t < T_GROW) return;
    if (!grewBeat) { grewBeat = true; tapT = t; skyRing(); for (let k = 0; k < 5; k++) smallHeart(false); }       // the heart beats once, harder, and it begins
    for (const p of garden) {
      if (p.go || t < T_GROW + p.t0) continue;
      p.go = true;
      if (p.kind === 3) for (let k = 0; k < 7; k++) sparks.push([p.x + (rnd() - 0.5) * 2, 0.2 + rnd() * 1.6, p.z - 0.06, (rnd() - 0.5) * 0.3, 0.4 + rnd() * 0.5, 0, -rnd() * 1.2, 1.2 + rnd() * 0.8, 0.22 + rnd() * 0.16, rnd() * TAU, 1, 0.5]);
      if (p.z < 12 && p.kind < 2) for (let k = 0; k < 3; k++) { const a = rnd() * TAU, s = p.kind ? 0.12 : 0.7; sparks.push([p.x + Math.cos(a) * s * 0.5, (0.3 + rnd() * 0.5) * (p.kind ? 0.25 : 1.4), p.z - 0.02, Math.cos(a) * 0.06, 0.16 + rnd() * 0.2, 0, -rnd() * 0.6, 1.1 + rnd() * 0.8, (p.kind ? 0.03 : 0.1) * (0.7 + rnd() * 0.6), rnd() * TAU, 1, 0.5]); }
    }
    if (t > wind.next) { wind.t0 = t; wind.dir = rnd() < 0.5 ? -1 : 1; wind.next = t + 10 + rnd() * 8; }
    if (t > nextFly && flies.length < flyMax) { flyNew(); nextFly = t + 0.6 + rnd() * 0.8; }
    for (const b of flies) flyTick(b, dt);
    petalsTick(dt); homeTick();
  }

  function gardenDraw(front) {
    if (t < T_GROW) return;
    for (const p of garden) {
      if (p.front !== front) continue;
      if (p.kind === 3) { homeDraw(p); continue; }
      const k = (t - T_GROW - p.t0) / p.dur; if (k <= 0) continue;
      const g = k >= 1 ? 1 : Math.max(backOut(k, p.kind ? 1.5 : 0.8), 0.001), gu = gustAt(p.x);
      const sw = (p.kind ? 0.022 : 0.009) * Math.sin(t * 0.8 + p.ph) + (p.kind ? 0.009 : 0.004) * Math.sin(t * 1.9 + p.ph * 2.3) - (p.kind ? 0.09 : 0.05) * gu + (k < 1 ? 0.06 * Math.sin(k * 10) * (1 - k) : 0) + (p.kind ? 0.15 : 0.06) * Math.sin((t - p.shake) * 15) * Math.exp(-(t - p.shake) * 3.2);
      const fog = 0.9 * haze(p.z), mir = p.z > 2.2 ? 0.85 : 0, kf = clamp((k - 0.6) / 0.55, 0, 1), kq = kf * kf * (3 - 2 * kf);
      const ripe = [lerp(0.6, 1, kq), lerp(0.85, 1, kq), lerp(0.45, 1, kq)];             // the fruit comes pale and ripens
      if (p.kind === 0) {
        const asp = (TW / TH) * p.flip, s = p.size * g, y0 = -(8 / TH) * s;
        thing(p.x, 0.012, p.z, p.size * 0.1 * g, 7, R_GLOW, BLACK, 0.5 * g * (1 - fog), 0, 0, 0, 0);
        stand(p.x, y0, p.z, s, asp, R_TREE[p.art][0], NIGHT, 1, sw, fog, mir);
        if (kq > 0) { stand(p.x, y0, p.z, s, asp, R_TREE[p.art][1], ripe, kq, sw, fog, mir); if (!pace.lean) thing(p.x, p.size * 0.62, p.z, p.size, 1, R_GLOW, FRUIT_O, 0.085 * kq * (1 - fog) * (1 + 0.7 * st.beat), 0, 1, 0, 0); }       // (the faint glow of the fruit is left out on a device short of time: it is a great deal of drawing for very little light)
      } else if (p.kind === 1) {
        const asp = (CW / CH) * p.flip, s = p.size * g, y0 = -(10 / CH) * s;
        thing(p.x, 0.008, p.z, p.size * 0.22 * g, 5.5, R_GLOW, BLACK, 0.45 * g * (1 - fog), 0, 0, 0, 0);
        stand(p.x, y0, p.z, s, asp, R_CLUMP[p.art][0], LEAFY, 1, sw, fog, mir);
        if (kq > 0) { stand(p.x, y0, p.z, s, asp, R_CLUMP[p.art][1], ripe, kq, sw, fog, mir); if (!pace.lean) thing(p.x, p.size * 0.3, p.z, p.size * 1.5, 1, R_GLOW, FRUIT_S, 0.07 * kq * (1 - fog) * (1 + 0.7 * st.beat), 0, 1, 0, 0); }
      } else stand(p.x, -(10 / CH) * p.size * g, p.z, p.size * g, (CW / CH) * p.flip, R_CLUMP[p.art][0], LEAFY, 1, sw, fog, 0);       // a young plant: leaves and flowers, no fruit yet
    }
    petalsDraw(front);
  }

  // ---------- the weather. As the healed heart nears the moon, clouds gather round it and take its light on their
  // edges; when it is home the first rain falls, and it is under that rain that the garden grows. The shower passes,
  // the sky clears for a while, and another comes. The rain is the heart's own gold where the heart's light reaches
  // it, it leans with the same breath of wind that moves the trees, and every drop that meets the pool is a ring in it.
  const wx = { cloud: 0, rain: 0, wet: 0, acc: 0, force: null };
  const SHOWER = 44, SPELL = 74, RAIN_MAX = 1300, RINGS = 78;     // how long a shower lasts; from one shower's first drop to the next one's; the most drops ever in the air; how many a second are tried on the pool
  let rainN = 560;                                    // how many drops are in the air on this screen: more where it is wide
  function weatherAt(a) { // how much cloud and how much rain, 'a' seconds after the heart came home
    if (a < -5) return [0, 0];
    if (a < 0) return [0.94 * smooth(-5, 0, a), 0];
    const u = a % SPELL;
    return [lerp(0.30, 0.94, Math.max(1 - smooth(SHOWER + 1, SHOWER + 13, u), smooth(SPELL - 9, SPELL, u))), smooth(0.3, 6, u) * (1 - smooth(SHOWER - 10, SHOWER, u)) * (0.86 + 0.14 * Math.sin(a * 0.41 + 1))];
  }
  const fogD = () => 16 - 4 * wx.wet;                 // how far the eye sees into the air: less far, in rain
  const haze = z => 1 - Math.exp(-Math.pow(Math.max(z - 2.5, 0) / fogD(), 1.4));
  function weatherTick(dt) {
    const w = wx.force || weatherAt(t - T_HOME);
    wx.cloud = w[0]; wx.rain = w[1];
    wx.wet += ((w[1] > 0.04 ? 1 : 0) - wx.wet) * Math.min(1, dt * (w[1] > 0.04 ? 0.3 : 0.06));       // the stone is soon wet, and slow to dry
    wx.acc += w[1] * RINGS * dt;
    for (; wx.acc >= 1; wx.acc--) {                   // the drops that fall on the pool: each one a small ring
      const x = pool.x0 + rnd() * pool.wx, z = pool.z0 + rnd() * pool.wz, hq = worldToH(x, z);
      if (edgeDist(hq[0], hq[1]) < -0.015) drop(x, z, 1.6 + rnd() * 1.0, 0.0016 + rnd() * 0.002, 0);
    }
  }

  // The drops in the air are not kept one by one: each of them is a rule, worked out afresh every frame where it is
  // drawn. It falls from above the top of the picture to the ground at its own distance, again and again, each time
  // somewhere new across the view; so the whole of the rain costs one drawing and no arithmetic here.
  const G_RAIN = `
uniform vec3 uCam, uCF, uCR, uCU; uniform vec2 uPx, uWind; uniform float uTime, uRain, uTopK, uAsp, uCount;
in vec2 aQ; in vec4 iA;
vec2 hash21(float p){ vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 seen(vec3 w){ vec3 v = w - uCam; float zc = dot(v, uCF); return vec3(dot(v, uCR) / (zc * uTan.x), dot(v, uCU) / (zc * uTan.y), zc); }
float gust(float x){ float s = uWind.x - uWind.y * x; return s <= 0. || s > 24. ? 0. : uWind.y * smoothstep(0., 1.1, s) * exp(-s / 3.4) * (1. + 0.3 * sin(s * 2.1)); }
// one drop: where it will land this time, how far up it still is, how it leans and how fast it falls; and where the one before it landed, and how long ago
void fall(out vec3 land, out float y, out float lean, out float speed, out vec3 was, out float since, out float every){
  float zw = 1.6 + 44. * pow(iA.y, 1.9);
  speed = 5.0 + 1.6 * iA.w;
  float top = 1.3 + zw * uTopK; every = top / speed;
  float c = uTime / every + iA.z * 61., cyc = floor(c), s = c - cyc;
  float hw = (zw * uCF.z - uCF.y) * uTan.x * 1.14;
  land = vec3(uCam.x + (hash21(cyc * 0.731 + iA.x * 977.).x * 2. - 1.) * hw, 0., zw);
  was = vec3(uCam.x + (hash21((cyc - 1.) * 0.731 + iA.x * 977.).x * 2. - 1.) * hw, 0., zw);
  y = top * (1. - s); since = s * every;
  lean = 0.05 + 0.24 * gust(land.x);
}
float there(float z){ return smoothstep(0., 0.07, uRain - (float(gl_InstanceID) + .5) / uCount * 0.93) * (0.55 + 0.45 * iA.w); }   // more of them as the rain comes on
`;
  const VS_RAIN = `#version 300 es
precision highp float;
uniform vec2 uTan;
${G_RAIN}
out vec2 vQ; out float vA; out vec2 vN;
void main(){
  vec3 land, was; float y, lean, speed, since, every; fall(land, y, lean, speed, was, since, every);
  float len = speed * 0.036;                                   // it is seen as the line it draws in the twenty-eighth part of a second
  vec3 b = seen(vec3(land.x - lean * y, y, land.z)), e = seen(vec3(land.x - lean * (y + len), y + len, land.z));
  vec2 dv = (e.xy - b.xy) * vec2(uAsp, 1.), n = vec2(-dv.y, dv.x) / max(length(dv), 1e-6);
  float wide = 0.0030 / (b.z * uTan.y) / uPx.y, w = clamp(wide, 0.9, 2.4);          // half its width, in dots of the screen: never much less than one
  vec2 p = mix(b.xy, e.xy, aQ.y * .5 + .5) + vec2(n.x / uAsp, n.y) * aQ.x * w * uPx.y;
  vA = there(land.z) * min(1., 0.3 + wide * 1.3) * exp(-land.z / 34.) * smoothstep(0.8, 2.2, b.z) * mix(0.5, 1., smoothstep(1.5, 7., b.z));
  vQ = aQ; vN = p;
  gl_Position = b.z > 0.3 && vA > 0.002 ? vec4(p, 0., 1.) : vec4(2., 2., 0., 1.);
}`;
  const FS_RAIN = `#version 300 es
precision highp float;
uniform vec4 uHeartS, uHouseS; uniform float uAsp;      // the heart on the screen: its place, its size, how much it is there; and the house, the same
in vec2 vQ; in float vA; in vec2 vN; out vec4 o;
void main(){
  float along = vQ.y * .5 + .5;                                // 0 where it leads, 1 at its tail
  float a = (1. - abs(vQ.x)) * smoothstep(0., 0.07, along) * (1. - along);
  vec2 dh = (vN - uHeartS.xy) * vec2(uAsp, 1.) / uHeartS.z; float rh = dot(dh, dh);
  float gold = uHeartS.w * (0.85 * exp(-rh / 9.) + 0.15 * exp(-sqrt(rh) / 5.));      // near the heart the rain is the heart's colour
  vec2 dq = (vN - uHouseS.xy) * vec2(uAsp, 1.) / uHouseS.z; float warm = uHouseS.w * exp(-dot(dq, dq));
  vec3 col = mix(vec3(0.44, 0.52, 0.72), vec3(1.0, 0.80, 0.42), min(gold + warm, 1.)) * (0.42 + 1.05 * gold + 0.9 * warm);
  o = vec4(col * (a * vA * (0.22 + 0.78 * smoothstep(0.6, 1.6, rh))), 0.);           // and it is not drawn across the heart's own face
}`;
  // where a drop has just landed: on the stone a small ring that opens and goes, on the water only a point of light
  const VS_PLASH = `#version 300 es
precision highp float;
precision highp sampler2D;
${G_EYE}
${G_RAIN}
out vec2 vQ; out vec3 vK;
void main(){
  vec3 land, was; float y, lean, speed, since, every; fall(land, y, lean, speed, was, since, every);
  float life = min(0.36, every * 0.9), age = since / life;
  float wet = step(heartSD(was.xz), -0.012), r = wet > .5 ? 0.014 : 0.008 + 0.036 * sqrt(clamp(age, 0., 1.));
  float gy = wet > .5 ? -RIM : 0.;
  vec3 c = seen(vec3(was.x, gy, was.z)), f = seen(vec3(was.x, gy, was.z + r));
  float hx = r / (c.z * uTan.x), raw = abs(c.y - f.y), hy = max(raw, uPx.y * 0.8);
  vK = vec3(age, there(was.z) * exp(-was.z / 20.) * min(1., raw / (uPx.y * 0.8)) * 1.6, wet);
  vQ = aQ;
  gl_Position = age < 1. && c.z > 0.5 && vK.y > 0.004 ? vec4(c.xy + aQ * vec2(max(hx, uPx.x * 1.2), hy), 0., 1.) : vec4(2., 2., 0., 1.);
}`;
  const FS_PLASH = `#version 300 es
precision highp float;
in vec2 vQ; in vec3 vK; out vec4 o;
void main(){
  float d = length(vQ), g = (d - 0.74) / 0.16;
  float ring = exp(-g * g) * (1. - vK.x) * (1. - vK.z), mid = exp(-d * d * 9.) * (1. - smoothstep(0., 0.3, vK.x));
  o = vec4(vec3(0.60, 0.69, 0.90) * ((ring * 0.42 + mid * mix(0.45, 0.8, vK.z)) * vK.y), 0.);
}`;
  const P_RAIN = program(VS_RAIN, FS_RAIN, ["aQ", "iA"]), P_PLASH = program(VS_PLASH, FS_PLASH, ["aQ", "iA"]);
  const rainVao = gl.createVertexArray(), rainBuf = gl.createBuffer();
  {
    const R = prng(8121), d = new Float32Array(RAIN_MAX * 4); for (let i = 0; i < d.length; i++) d[i] = R();
    gl.bindVertexArray(rainVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, rainBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
  }
  function rainDraw(P, plash) { // the drops in the air, or (plash) the places they have just come down
    gl.useProgram(P.p);
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u);
    gl.uniform2f(P.u("uPx"), 2 / glc.width, 2 / glc.height); gl.uniform1f(P.u("uAsp"), W / H);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uRain"), wx.rain); gl.uniform1f(P.u("uCount"), rainN); gl.uniform1f(P.u("uTopK"), (cam0.f[1] + TY * cam0.u[1]) / (cam0.f[2] + TY * cam0.u[2]) + 0.04);
    gl.uniform2f(P.u("uWind"), (t - wind.t0) * 3.2 - wind.x0, wind.dir);
    if (plash) eyeUniforms(P);
    else {
      gl.uniform2f(P.u("uTan"), TX, TY);
      const hp = project(cam, st.P[0], st.P[1], st.P[2]), q = house ? project(cam, house.x, house.size * 0.4, house.z) : [0, 0, 1];
      gl.uniform4f(P.u("uHeartS"), hp[0], hp[1], Math.max(st.U / (Math.max(hp[2], 0.5) * TY), 1e-3), st.pres * moonK);
      gl.uniform4f(P.u("uHouseS"), q[0], q[1], (1.5 * (house ? house.size : 1)) / (q[2] * TY), house && house.lit ? 0.8 : 0);
    }
    gl.bindVertexArray(rainVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rainN);
  }

  // ---------- the opening: near darkness; the broken heart falls into the water, and light spreads with the first ring.
  // The lights wake as the ring passes them; when the heart is home, tonight's light is set down on the water last.
  let impact = [0, 3], src = [0, 3], revealR = 0, skyFade = 0, hit = false, newY = 0.9, newA = 0, newDown = false, shoot = null, nextShoot = 0;
  function reset() {
    t = 0; simAcc = 0; hit = false; revealR = 0; skyFade = 0; newY = 0.9; newA = 0; newDown = false; shoot = null; nextShoot = T_HOME + 7 + rnd() * 5;
    drops.length = 0; rings.length = 0; parts.length = 0; blob.on = false; holdAt = null; storyReset(); wx.cloud = wx.rain = wx.wet = wx.acc = 0; lightAt = -1;
    for (let i = 0; i < NIGHTS; i++) { LON[i] = 0; LBOB[i] = 0; }
    gl.clearColor(0, 0, 0, 0);
    for (let k = 0; k < 2; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, simFb[k]); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const dropU = new Float32Array(32);
  function stepSim(n) {
    gl.disable(gl.BLEND); gl.viewport(0, 0, pool.nx, pool.nz);
    gl.useProgram(P_SIM.p);
    gl.uniform1i(P_SIM.u("uSim"), U_SIM); gl.uniform1i(P_SIM.u("uMask"), U_MASK);
    gl.uniform2f(P_SIM.u("uTexel"), 1 / pool.nx, 1 / pool.nz); gl.uniform2f(P_SIM.u("uSize"), pool.nx, pool.nz);
    gl.uniform1f(P_SIM.u("uK"), 1.8); gl.uniform1f(P_SIM.u("uDamp"), 0.9987); gl.uniform1f(P_SIM.u("uVisc"), 0.012);
    for (let k = 0; k < n; k++) {
      const nd = Math.min(8, drops.length);
      for (let i = 0; i < nd; i++) { const d = drops.shift(); dropU[i * 4] = (d[0] - pool.x0) / pool.wx; dropU[i * 4 + 1] = (d[1] - pool.z0) / pool.wz; dropU[i * 4 + 2] = d[2]; dropU[i * 4 + 3] = d[3]; }
      if (nd) gl.uniform4fv(P_SIM.u("uDrop"), dropU);
      gl.uniform1i(P_SIM.u("uDrops"), nd);
      bind(U_SIM, simTex[simI]); gl.bindFramebuffer(gl.FRAMEBUFFER, simFb[1 - simI]); full(); simI = 1 - simI;
    }
    bind(U_SIM, simTex[simI]); if (!(SKIP & 8)) gl.generateMipmap(gl.TEXTURE_2D);
  }

  // The eye is not a thing on a stand: once the heart has left the water it follows it up a little, as eyes do, and
  // from then on it is never quite still. All of it is small; it is what makes near things pass in front of far ones.
  function eye() {
    const k = t - T_RISE, live = RM ? 0 : smooth(0, 4, k), up = RM ? 0 : 0.02 * Math.sin(Math.PI * clamp((k - 0.5) / (OUT + UP + 2), 0, 1)) ** 2;
    const a = Math.asin(-cam0.f[1]) - up - live * 0.0032 * Math.sin(t * 0.31 + 1), b = live * 0.0048 * Math.sin(t * 0.23);
    cam.f = [Math.sin(b) * Math.cos(a), -Math.sin(a), Math.cos(b) * Math.cos(a)]; cam.r = [Math.cos(b), 0, -Math.sin(b)]; cam.u = cross(cam.f, cam.r);
    cam.p = [live * 0.02 * Math.sin(t * 0.19 + 2), 1 + live * 0.006 * Math.sin(t * 0.27), 0];
  }
  function tick(dt) {
    t += dt; eye();
    if (t > nextShoot && wx.cloud > 0.5) nextShoot = t + 3;       // (none behind cloud)
    if (t > nextShoot) {                              // now and then a star falls, to one side of the heart
      const side = rnd() < 0.5 ? -1 : 1, hz = Math.tan(Math.asin(-cam0.f[1])) / TY, room = 1 - hz, x0 = Math.min(0.6, (3 * heartPx) / W);
      shoot = { t0: t, x: side * (x0 + rnd() * (0.9 - x0) * 0.7), y: hz + room * (0.62 + rnd() * 0.3), a: (side > 0 ? -0.5 : Math.PI + 0.5) + (rnd() - 0.5) * 0.5, len: room * (0.3 + rnd() * 0.2), dur: 0.55 + rnd() * 0.3 };
      nextShoot = t + 9 + rnd() * 12;
    }
    if (shoot && t > shoot.t0 + shoot.dur) shoot = null;
    if (!hit && t >= T_HIT) { hit = true; drop(impact[0], impact[1], 7.5, 0.032, 2.6); splash(impact[0], impact[1], 16, 1.25); }
    if (hit) { const q = t - T_HIT; revealR = 0.75 * q + 0.5 * q * q; }
    skyFade = Math.max(0.10 * smooth(0.2, 2.2, t), smooth(T_HIT + 0.6, T_HIT + 4.5, t));
    storyTick(dt); gardenTick(dt); weatherTick(dt);
    if (t > T_NEW) {
      const q = clamp((t - T_NEW) / NEW_DUR, 0, 1); newA = smooth(0, 0.2, q); newY = 0.9 * (1 - q * q * (3 - 2 * q));
      if (q >= 1 && !newDown) { newDown = true; drop(LX[lightN - 1], LZ[lightN - 1], 3.5, 0.006, 0.5); }
    }
    for (let k = parts.length - 1; k >= 0; k--) {
      const p = parts[k]; p[6] += dt; p[4] -= 4.6 * dt; p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt;
      if (p[6] > p[7] || p[1] < -RIM) { if (p[1] < -RIM) { if (p[8] > 0.02) drop(p[0], p[2], 3.2, 0.006, 0.3); else drop(p[0], p[2], 2, 0.002, 0); } parts.splice(k, 1); }
    }
    liftTick(dt);
    moveLights(dt);
    simAcc += dt * SIM_HZ; const n = Math.min(8, Math.floor(simAcc)); simAcc -= n; if (n && !(SKIP & 4)) stepSim(n);
  }

  // ---------- drawing a frame
  const sprBuf = gl.createBuffer(), sprVao = gl.createVertexArray(), lmBuf = gl.createBuffer(), lmVao = gl.createVertexArray();
  gl.bindVertexArray(sprVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, sprD.byteLength, gl.DYNAMIC_DRAW);
  [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 4, 48]].forEach(a => { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, SPF * 4, a[2]); gl.vertexAttribDivisor(a[0], 1); });
  gl.bindVertexArray(lmVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, lmBuf); gl.bufferData(gl.ARRAY_BUFFER, lmW.byteLength, gl.DYNAMIC_DRAW);
  [[1, 4, 0], [2, 4, 16]].forEach(a => { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 32, a[2]); gl.vertexAttribDivisor(a[0], 1); });
  gl.bindVertexArray(null);
  function sprites(buf, n, k) { // 'k': how much of the haze's colour to use (the water's mirror keeps its pictures darker)
    if (!n) return;
    gl.useProgram(P_SPR.p); gl.uniform1i(P_SPR.u("uAtlas"), U_ATLAS); gl.uniform1f(P_SPR.u("uAsp"), W / H); gl.uniform3f(P_SPR.u("uFogC"), 0.172 * k, 0.166 * k, 0.263 * k);
    gl.bindVertexArray(sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * SPF));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  let AMB = 0.11, AMBL = 0.2, MICRO = 0.04, EXPO = 1, SKIP = 0, lightAt = -1, CALM = 0.82, DIM = 0.78, RGAIN = 3.6;
  function render() {
    gather();
    // the light on the floor: it moves slowly, so thirty times a second is enough (twenty, on a device that is short of time)
    let P = P_LIGHT;
    if ((lightAt < 0 || t - lightAt >= (pace.lean ? 0.048 : 0.031)) && !(SKIP & 1)) {
      lightAt = t;
      gl.bindFramebuffer(gl.FRAMEBUFFER, lightFb); gl.viewport(0, 0, LMN, LMN); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
      { const a = v => Math.round((v / LMR * 0.5 + 0.5) * LMN); gl.scissor(a(-1.12), a(-1.06), a(1.12) - a(-1.12), a(1.05) - a(-1.06)); }
      gl.useProgram(P.p); eyeUniforms(P); bind(U_SIM, simTex[simI]);
      gl.uniform1i(P.u("uSim"), U_SIM); gl.uniform1i(P.u("uRip"), U_RIP); gl.uniform1i(P.u("uRipH"), U_RIPH);
      gl.uniform4f(P.u("uPool"), pool.x0, pool.z0, 1 / pool.wx, 1 / pool.wz); gl.uniform1f(P.u("uSlopeK"), 1 / pool.cell); gl.uniform1f(P.u("uCell"), pool.cell);
      gl.uniform1f(P.u("uAmb"), AMBL); gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uHK"), RIP.hk);
      gl.uniformMatrix2fv(P.u("uG"), false, moon.G); gl.uniform2fv(P.u("uOff0"), moon.off0);
      full();
      gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      if (nLM) {
        gl.useProgram(P_LM.p); gl.bindVertexArray(lmVao); gl.bindBuffer(gl.ARRAY_BUFFER, lmBuf);
        gl.colorMask(false, true, false, false); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lmW.subarray(0, nLM * 8)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLM);
        gl.colorMask(true, false, false, false); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lmS.subarray(0, nLM * 8)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLM);
        gl.colorMask(true, true, true, true);
      }
    }
    // the small things, as the water mirrors them
    gl.bindFramebuffer(gl.FRAMEBUFFER, reflFb); gl.viewport(0, 0, RW, RH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!(SKIP & 32)) sprites(sprM, nM, 0.42);
    // the heart, while it lies in the water
    if (st.lay > 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sunkFb); gl.viewport(0, 0, SKN, SKN); gl.disable(gl.BLEND);
      shardDraw(0, 0, 1, 1, EXT / st.layScale, (2 * EXT) / st.layScale / SKN, 0, -1e9, 1);
    }
    // the picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height); gl.disable(gl.BLEND);
    P = P_SCENE; gl.useProgram(P.p); eyeUniforms(P);
    gl.uniform1i(P.u("uSim"), U_SIM); gl.uniform1i(P.u("uLight"), U_LIGHT); gl.uniform1i(P.u("uFloor"), U_FLOOR); gl.uniform1i(P.u("uRip"), U_RIP);
    gl.uniform1i(P.u("uMarble"), U_MARBLE); gl.uniform1i(P.u("uRefl"), U_REFL); gl.uniform1i(P.u("uMoonTex"), U_MOON);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uPxH"), 2 / glc.height / HB[3]); gl.uniform1f(P.u("uAngPx"), (2 * TY) / glc.height); gl.uniform1f(P.u("uExpo"), EXPO);
    gl.uniform1f(P.u("uSlopeK"), 1 / pool.cell); gl.uniform1f(P.u("uAmb"), AMB * (1 - CALM * homeK)); gl.uniform1f(P.u("uMicro"), MICRO * (1 - 0.8 * CALM * homeK));   // and the water grows still
    gl.uniform1f(P.u("uMoonR"), moon.r); gl.uniform1f(P.u("uMoonLit"), moon.lit); gl.uniform1f(P.u("uSkyFade"), skyFade);
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u);
    gl.uniform4f(P.u("uPool"), pool.x0, pool.z0, 1 / pool.wx, 1 / pool.wz);
    gl.uniform4f(P.u("uReveal"), impact[0], impact[1], revealR, 0.35 + 0.25 * revealR);
    gl.uniform3fv(P.u("uMoonDir"), moon.dir); gl.uniform3fv(P.u("uMoonX"), moon.x); gl.uniform3fv(P.u("uMoonY"), moon.y); gl.uniform3fv(P.u("uSunL"), moon.sun);
    gl.uniform3f(P.u("uZen"), 0.006, 0.009, 0.028); gl.uniform3f(P.u("uHor"), 0.050, 0.047, 0.090);
    // the moon comes out as the heart rises to it; before that the pool has only its own light. Once the heart stands
    // in front of the moon less light reaches the water, and the pool goes dark enough to be a mirror for it.
    const lk = (0.5 + 0.4 * moonK) * (1 - DIM * homeK), wm = 0.45 * homeK;
    gl.uniform3f(P.u("uMoonCol"), 0.775 * lk, 0.90 * lk, 1.25 * lk);
    const hid = smooth(T_RISE + 0.8, T_RISE + 2.6, t), gk = moonK * (1 - 0.55 * hid) * (1 - 0.5 * homeK);    // the heart's image lies where the moon's would: the moon's own is all but hidden by it
    gl.uniform1f(P.u("uMoonRefl"), 1 - 0.85 * hid);
    const gm = moonK * (1 + 0.1 * st.beat * homeK + 1.5 * st.flare), rq = t - ringT;      // the sky's light round the heart swells as it comes home, and a little with every beat
    gl.uniform3f(P.u("uMoonFace"), 1.9 * moonK, 1.82 * moonK, 1.6 * moonK); gl.uniform3f(P.u("uGlowCol"), 0.45 * gm, 0.55 * gm, 0.85 * gm);
    gl.uniform4f(P.u("uCloud"), wx.cloud, moonK * (1 + 0.1 * st.beat * homeK + 1.3 * st.flare), 0.35 + 0.65 * moonK, pace.lean ? 1 : 0);       // the clouds: how much of them, the heart's light on them, the night's
    gl.uniform4f(P.u("uCloudT"), 0.31 + t * 0.0062, 0.77 + t * 0.0014, 0.13 - t * 0.0021, 0.52 + t * 0.0047);                // they drift, and the two layers of them not together, so that they change as they go
    gl.uniform1f(P.u("uWet"), wx.wet); gl.uniform1f(P.u("uFogD"), fogD());
    gl.uniform3f(P.u("uRing"), 0.07 + 0.7 * (1 - Math.exp(-0.7 * rq)), 1 / (0.025 + 0.07 * rq), rq > 0 && rq < 6 ? 0.045 * smooth(0, 0.15, rq) * Math.exp(-1.1 * rq) : 0);
    gl.uniform2f(P.u("uGhT"), Math.cos(st.rot), Math.sin(st.rot));
    gl.uniform3f(P.u("uGlint"), lerp(0.775, 1.3, 2 * wm) * gk, lerp(0.90, 0.80, 2 * wm) * gk, lerp(1.25, 0.34, 2 * wm) * gk); gl.uniform3f(P.u("uCorona"), 0.80, 0.88, 1.0);
    gl.uniform3f(P.u("uAmbCol"), 0.020, 0.028, 0.055); gl.uniform3f(P.u("uWarm"), 1.2, 0.74, 0.30); gl.uniform3fv(P.u("uLr0"), moon.lr0);
    gl.uniform3fv(P.u("uGhP"), st.P); gl.uniform4f(P.u("uGh"), st.U, st.pres, st.sglow, st.back); gl.uniform1f(P.u("uGhR"), RGAIN);
    gl.uniform1i(P.u("uSunk"), U_SUNK); gl.uniform4f(P.u("uSunkB"), SPOT[0], SPOT[1], hpx / (2 * heartPx * EXT), st.lay); gl.uniform2fv(P.u("uInlay"), st.inlay);
    if (!(SKIP & 2)) full();
    if (st.quad > 0) {
      const hsN = (2 * heartPx) / H;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      shardDraw(st.cx, st.cy, (EXT * hsN * H) / W, EXT * hsN, EXT, 1 / (heartPx * DPR), 1, st.cut, st.quad);
    }
    const wet = wx.rain > 0.003;
    if (wet && !(SKIP & 64)) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_PLASH, true); }       // where the rain lands, under what stands on the stone
    if (!(SKIP & 16)) sprites(sprD, nD, 1);
    if (wet && !(SKIP & 64)) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_RAIN, false); }       // and the rain itself, before everything
    liftDraw();
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  // ---------- the screen
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    if (!w || !h) return;
    const dpr = Math.min(dprCap, Math.max(0.7, Math.sqrt(4.2e6 / (w * h))));
    if (w === W && h === H && dpr === DPR) return;
    pace.wait = 1500;
    if (w === W && h === H) {                         // the same screen, drawn with more or fewer dots: only what is as large as the screen is made again, and the water and the garden go on as they were
      DPR = dpr; glc.width = Math.round(W * DPR); glc.height = Math.round(H * DPR);
      gl.deleteTexture(reflTex); gl.deleteFramebuffer(reflFb);
      RW = Math.max(2, Math.round(glc.width / 2)); RH = Math.max(2, Math.round(glc.height / 2));
      reflTex = tex(U_REFL, RW, RH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, {}); reflFb = target(reflTex);
      blobSetup(); lightAt = -1;
      return;
    }
    W = w; H = h; DPR = dpr;
    glc.width = Math.round(W * DPR); glc.height = Math.round(H * DPR);
    compose(); setMoonPhase(); buildPool(); placeLights(); blobSetup(); lightAt = -1;
    impact = hToWater(SPOT[0], SPOT[1]); src = impact; spotFloor = hToFloor(SPOT[0], SPOT[1]); plantGarden();
    rainN = Math.round(clamp(560 * Math.sqrt(W / H / 0.46), 560, RAIN_MAX) * (RM ? 0.35 : 1));       // (fewer, for someone who has asked for less movement)
    if (!warmed) { warmed = true; warm(); }
  }
  // Everything that draws is used once here, on a single point, before the story starts: a chip makes each kind of
  // drawing ready the first time it is asked for, and that must not happen in the middle of a fall or a rise.
  let warmed = false;
  function warm() {
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.viewport(0, 0, 1, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    shardDraw(0, 0, 1, 1, EXT, 1, 1, -1e9, 0);
    gl.useProgram(P_BLOB.p); gl.bindVertexArray(blobVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    sprD.fill(0, 0, SPF); sprites(sprD, 1, 1);
    gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_PLASH, true); rainDraw(P_RAIN, false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindFramebuffer(gl.FRAMEBUFFER, reflFb); sprites(sprD, 1, 0.42);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sunkFb); gl.disable(gl.BLEND); shardDraw(0, 0, 1, 1, EXT, 1, 0, -1e9, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lightFb); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P_LM.p); gl.bindVertexArray(lmVao);
    gl.colorMask(false, true, false, false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    gl.colorMask(true, false, false, false); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    gl.colorMask(true, true, true, true); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
  }

  // ---------- a finger, or the mouse
  let pLast = null, pDown = false, pT = 0, holdPx = [0, 0];
  function pick(e) {
    const b = glc.getBoundingClientRect(), w = onPlane(cam, ((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2, -RIM);
    if (!w) return null;
    const h = worldToH(w[0], w[1]);
    return edgeDist(h[0], h[1]) < -0.012 ? w : null;
  }
  function onDown(e) {
    const b = glc.getBoundingClientRect(), nx = ((e.clientX - b.left) / b.width) * 2 - 1, ny = 1 - ((e.clientY - b.top) / b.height) * 2;
    if (heartTouched(nx, ny)) { heartTap(); return; }
    const w = pick(e); pDown = true; pLast = w; pT = t; holdAt = w; holdT = t; holdPx = [e.clientX, e.clientY];
    if (w) { drop(w[0], w[1], 5.2, 0.017, 1); splash(w[0], w[1], 4, 0.55); fliesStartle(w[0], w[1]); try { glc.setPointerCapture(e.pointerId); } catch { /* not every pointer can be held */ } }
    else if (t > T_HOME && !gardenTouch(nx, ny)) {    // on the sky: a star falls from under the finger
      const hz = Math.tan(Math.asin(-cam.f[1])) / TY, room = 1 - hz;
      if (ny > hz + 0.3 * room && wx.cloud > 0.5) { wind.t0 = t; wind.dir = nx > 0 ? -1 : 1; wind.next = Math.max(wind.next, t + 9); }       // under cloud there is no star to fall: a breath of wind comes from that side
      else if (ny > hz + 0.3 * room) { shoot = { t0: t, x: nx, y: ny, a: (nx > 0 ? -0.5 : Math.PI + 0.5) + (rnd() - 0.5) * 0.5, len: room * (0.3 + rnd() * 0.2), dur: 0.55 + rnd() * 0.3 }; nextShoot = Math.max(nextShoot, t + 6); }
    }
  }
  function onMove(e) {
    const w = pick(e);
    if (pDown && Math.hypot(e.clientX - holdPx[0], e.clientY - holdPx[1]) > 14) { holdAt = w; holdT = t; holdPx = [e.clientX, e.clientY]; }   // a held finger may tremble, not travel
    if (w && pLast) {
      const d = Math.hypot(w[0] - pLast[0], w[1] - pLast[1]);
      if (d > pool.cell * 1.5) {
        const sp = d / Math.max(t - pT, 0.008), k = pDown ? 1 : 0.4;
        drop(w[0], w[1], 3.8, (0.005 + 0.006 * Math.min(1, sp / 1.6)) * k, pDown && t - pT > 0.1 ? 0.4 : 0);
        pLast = w; pT = t;
      }
    } else if (w) { pLast = w; pT = t; }
    else pLast = null;
  }
  function onUp() { pDown = false; holdAt = null; liftRelease(); }
  const listen = [[glc, "pointerdown", onDown], [glc, "pointermove", onMove], [glc, "pointerup", onUp], [glc, "pointercancel", onUp], [glc, "pointerleave", function () { pLast = null; }], [window, "resize", resize]];
  for (const l of listen) l[0].addEventListener(l[1], l[2], { passive: true });

  // ---------- looking ahead, and looking in. "#wedding" shows the wedding night; "#info" says how the device is doing.
  const hash = String(window.location.hash || "") + String(window.location.search || "");
  if (/wedding/.test(hash)) dateNow = new Date(2027, 2, 13, 20, 0);
  let infoEl = null, iN = 0, iSum = 0, iWorst = 0, iLate = 0, iAt = 0;
  if (/info/.test(hash)) {
    infoEl = document.createElement("pre");
    infoEl.style.cssText = "position:absolute;left:8px;top:calc(8px + env(safe-area-inset-top,0px));margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;color:#cfe;background:rgba(0,0,0,.55);border-radius:6px;pointer-events:none;white-space:pre";
    root.appendChild(infoEl);
  }
  function info(raw, now) {
    iN++; iSum += raw; iWorst = Math.max(iWorst, raw); if (raw > 0.022) iLate++;
    if (now - iAt < 1000) return;
    const ri = gl.getExtension("WEBGL_debug_renderer_info");
    infoEl.textContent = "screen " + W + "x" + H + " @" + +(window.devicePixelRatio || 1).toFixed(2) + "  drawn " + glc.width + "x" + glc.height + " (x" + DPR.toFixed(2) + ")\n"
      + (iN / Math.max(iSum, 1e-3)).toFixed(0) + " frames/s, late " + Math.round((100 * iLate) / iN) + "%, worst " + (iWorst * 1000).toFixed(0) + " ms" + (pace.per ? ", screen " + Math.round(1 / pace.per) + " Hz" : "") + "\n"
      + "pace " + (pace.lim ? "every " + Math.round(pace.lim * 1000) + " ms" : "every picture") + ", lighter " + (pace.lean ? "yes" : "no") + ", fewer dots " + ["no", "trying", "yes", "tried, undone"][pace.soft] + "\n"
      + "water " + pool.nx + "x" + pool.nz + ", floor light " + LMN + ", lights " + lightN + "\n" + String(ri ? gl.getParameter(ri.UNMASKED_RENDERER_WEBGL) : "?").replace(/^ANGLE \(|\)$/g, "").slice(0, 60);
    iN = 0; iSum = 0; iWorst = 0; iLate = 0; iAt = now;
  }

  // ---------- keeping it even. For a device that cannot draw this as fast as its screen asks, three things are done,
  // each only on good evidence, each once, and in this order. A screen that asks for more than eighty pictures a
  // second and gets some of them late shows the lateness as a stutter: there the page settles for every second
  // picture, evenly. A device still late after that draws the same picture with less work: plainer filtering of what
  // lies at a slant far off, plainer light on the clouds, the light on the pool's floor worked out less often. And only
  // if that was not enough does it draw somewhat fewer dots: once, by less than a fifth, and it takes them back if
  // that did not help. A picture gone soft is worse than one that now and then is late, so that comes last.
  function watch(call, raw, drew, now) { // 'call': seconds since the browser last asked for a picture; 'raw': since one was last drawn
    if (pace.wait) { pace.n = pace.fN = pace.fSum = 0; pace.t0 = now + pace.wait; pace.wait = 0; return; }
    if (!(call > 0) || call > 0.25) { pace.wait = 500; pace.jank = pace.slow = 0; return; }      // a pause (the page hidden, a hand on the browser's bars) is not slowness
    if (now < pace.t0) return;                        // nothing is judged while it is still settling
    if (pace.n < 512) pace.buf[pace.n++] = call;
    if (drew) { pace.fN++; pace.fSum += Math.min(raw, 0.1); }
    if (now - pace.t0 < 2000 || pace.fN < 12) return;
    let m = 1, long = 0;                              // what two seconds have shown: the screen's own step is the shortest of them
    for (let i = 0; i < pace.n; i++) m = Math.min(m, Math.max(pace.buf[i], 0.004));
    for (let i = 0; i < pace.n; i++) if (pace.buf[i] > 1.5 * m) long++;
    const mean = pace.fSum / pace.fN, late = long / pace.n;
    pace.per = m; pace.n = pace.fN = pace.fSum = 0; pace.t0 = now;
    if (!pace.lim && m < 0.0125) {                    // a fast screen, every picture asked for: are they coming evenly?
      if (late > 0.12) { if (++pace.jank >= 2) { pace.lim = 2 * m; pace.jank = 0; pace.wait = 800; } } else pace.jank = 0;
      return;
    }
    const leanAt = pace.lim ? Math.max(0.019, pace.lim * 1.14) : 0.019, softAt = pace.lim ? Math.max(0.0235, pace.lim * 1.3) : 0.0235;
    if (pace.soft === 1) {                            // fewer dots are being tried: did that help?
      pace.soft = mean > pace.was * 0.9 ? 3 : 2;
      if (pace.soft === 3) { dprCap = pace.base; resize(); }
    } else if (!pace.lean) {
      if (mean <= leanAt) pace.slow = 0;
      else if (++pace.slow >= 2) { pace.lean = true; pace.slow = 0; pace.wait = 1500; lighter(); }
    } else if (!pace.soft && DPR >= 1.25) {
      if (mean <= softAt) pace.slow = 0;
      else if (++pace.slow >= 3) { pace.soft = 1; pace.slow = 0; pace.base = dprCap; pace.was = mean; dprCap = DPR * 0.82; resize(); }
    }
  }
  function lighter() { // the same picture with less work: what lies at a slant is filtered plainly
    if (!ANISO) return;
    for (const u of [U_MARBLE, U_RIP, U_RIPH]) { gl.activeTexture(gl.TEXTURE0 + u); gl.texParameterf(gl.TEXTURE_2D, ANISO.TEXTURE_MAX_ANISOTROPY_EXT, 1); }
    for (const x of simTex) if (x) { bind(U_TMP, x); gl.texParameterf(gl.TEXTURE_2D, ANISO.TEXTURE_MAX_ANISOTROPY_EXT, 1); }
  }

  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!W) { resize(); if (!W) return; reset(); }
    const call = seen ? (now - seen) / 1000 : 0; seen = now;
    if (pace.lim && last && (now - last) / 1000 < pace.lim * 0.85) { watch(call, 0, false, now); return; }       // held to an even pace: not this time
    const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
    tick(Math.min(raw, 0.05));
    render();
    if (infoEl) info(raw, now);
    watch(call, raw, true, now);
  }
  resize(); if (W) reset();
  raf = requestAnimationFrame(frame);
  return function () {
    dead = true; cancelAnimationFrame(raf);
    for (const l of listen) l[0].removeEventListener(l[1], l[2]);
    if (infoEl) infoEl.remove();
    const lose = gl.getExtension("WEBGL_lose_context");
    setTimeout(function () { if (lose && !glc.isConnected) lose.loseContext(); }, 0);
  };
}
