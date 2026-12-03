// /hearts-v11, "The Sea": the second of three parts. It opens where /hearts-v10 stopped: the paper boat with its small
// gold light on wide dark water, rain falling, and far off another light answering its own. The river becomes the sea
// and the weather a storm: the waves grow until the boat climbs them and drops behind them, lightning shows the
// clouds, and a lighthouse turns its beam over the water. One great wave all but puts the boat's light out; the other
// light calls to it, and it comes back. As they near each other the far light is seen for what it is, a second paper
// boat carrying a light the colour of a rose, and butterflies go between the two. They meet; the two lights are one
// light; the clouds open, in the shape of a heart, on the moon; the sea begins to lie down, and the first of the
// morning shows ahead. To be continued.
// The sea is a net of triangles laid over the water before the eye and moved, point by point, by the same five waves
// that carry the boats; its colour is worked out for every pixel. Everything else is small pictures set into it.
export function startHeartsV11(root) {
  "use strict";
  const glc = root.querySelector("#hv11-gl");
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, q) => a + (b - a) * q;
  const smooth = (a, b, v) => { const q = clamp((v - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
  const mix3 = (a, b, q) => [lerp(a[0], b[0], q), lerp(a[1], b[1], q), lerp(a[2], b[2], q)];
  let seed = 20270313;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const prng = function (s) { let q = s >>> 0; return () => (q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296; };
  const RM = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- the heart of the earlier versions, in its own units: the point at (0,-1), the tops of the lobes at y = 1
  const SEG = [[[0, 0], [-4, -4], [-44, -28], [-44, -56]], [[-44, -56], [-44, -72], [-32, -82], [-19, -82]], [[-19, -82], [-10, -82], [-3, -77], [0, -69]]];
  const HALF = (function () {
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

  // ---------- drawing with the graphics chip
  const gl = glc.getContext("webgl2", { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: "high-performance" });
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
  const U_SDF = 0, U_RIP = 1, U_MARBLE = 2, U_ATLAS = 4, U_BOAT = 5, U_PTS = 6, U_BOAT2 = 7;      // the texture units, one each for the life of the page

  const triBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, triBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const triVao = gl.createVertexArray(); gl.bindVertexArray(triVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const VS_FULL = `#version 300 es
in vec2 aP; out vec2 vUv; out vec2 vNdc;
void main(){ vUv = aP * .5 + .5; vNdc = aP; gl_Position = vec4(aP, 0., 1.); }`;
  function full() { gl.bindVertexArray(triVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // ---------- the sea's waves: five of them, each a direction, a length, a height. A point of the water at rest is
  // moved by all five at once, up and down and (so that crests are sharp and troughs wide) a little along each wave's
  // way. The shaders are given the same waves in their own language, so the boats ride exactly the water that is drawn.
  const WD = [[0.25, -1, 17, 0.42, 0.3], [-0.45, -1, 10.5, 0.22, 1.9], [0.7, -0.8, 6.3, 0.12, 4.1], [-0.1, -1, 3.7, 0.06, 2.7], [0.5, -1, 2.3, 0.035, 5.3]].map(function (w, i) {
    const l = Math.hypot(w[0], w[1]), k = TAU / w[2];
    return { dx: w[0] / l, dz: w[1] / l, k: k, a: w[3], om: Math.sqrt(6.1 * k) * 0.6, ph: w[4], q: 0.14 / k, cw: [0.34, 0.26, 0.2, 0.12, 0.08][i] };
  });
  const fx = v => (Math.round(v * 1e5) / 1e5).toFixed(5);
  const G_WAVE = `
uniform float uTime, uSea;
void wave(vec2 p, float f, out vec3 dp, out vec2 sl, out float crest){
  dp = vec3(0.); sl = vec2(0.); crest = 0.; float ph, sn, cs;
${WD.map(w => `  ph = ${fx(w.k)} * dot(vec2(${fx(w.dx)}, ${fx(w.dz)}), p) - ${fx(w.om)} * uTime + ${fx(w.ph)}; sn = sin(ph); cs = cos(ph); dp += vec3(${fx(w.dx * w.q)} * cs, ${fx(w.a)} * sn, ${fx(w.dz * w.q)} * cs); sl += vec2(${fx(w.dx * w.k * w.a)}, ${fx(w.dz * w.k * w.a)}) * cs; crest += ${fx(w.cw)} * sn;`).join("\n")}
  float s = uSea * f; dp *= s; sl *= s;
}
float waveFade(float d){ return 1. - smoothstep(30., 90., d); }       // far from the eye the sea is drawn level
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

  // small pictures set in the scene: the lighthouse, the lights and their glows, hearts, butterflies. Each has a depth,
  // so that a wave standing before it hides it.
  const VS_SPR = `#version 300 es
precision highp float;
in vec2 aQ; in vec4 iP; in vec4 iUV; in vec4 iC; in vec4 iR;
uniform float uAsp;
out vec2 vT; out vec4 vC; out float vAdd; out float vFog;
void main(){
  float c = cos(iR.x), s = sin(iR.x);
  vec2 p = vec2(aQ.x * iP.z * uAsp, aQ.y * iP.w); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  gl_Position = vec4(iP.xy + vec2(p.x / uAsp, p.y), iR.w, 1.);
  vT = mix(iUV.xy, iUV.zw, aQ * .5 + .5); vC = iC; vAdd = iR.y; vFog = iR.z;
}`;
  const FS_SPR = `#version 300 es
precision highp float;
uniform sampler2D uAtlas; uniform vec3 uFogC;
in vec2 vT; in vec4 vC; in float vAdd; in float vFog; out vec4 o;
void main(){ vec4 t = texture(uAtlas, vT) * vec4(vC.rgb, 1.) * vC.a; t.rgb = mix(t.rgb, uFogC * t.a, vFog); o = vec4(t.rgb, t.a * (1. - vAdd)); }`;

  // a boat: its triangles, already placed and coloured, into a picture of its own; nothing of it below its waterline
  const VS_BOAT = `#version 300 es
precision highp float;
in vec4 aP; in vec3 aC; out vec3 vC; out float vY;
void main(){ vC = aC; vY = aP.w; gl_Position = vec4(aP.xyz, 1.); }`;
  const FS_BOAT = `#version 300 es
precision highp float;
in vec3 vC; in float vY; out vec4 o;
void main(){ if (vY < 0.) discard; o = vec4(vC, 1.); }`;

  // ---------- the sky, which both the sky's own drawing and the sea (which mirrors it) need: night, heavy cloud with
  // lightning inside it, and at the end a way through the cloud, heart-shaped, with the moon in it.
  const G_SKY = `
uniform float uAngPx, uNight;
uniform sampler2D uMarble, uSdf;
uniform vec3 uZen, uMid, uHor, uGlow, uSunDir, uMoonX, uMoonY, uMoonC;
uniform vec4 uCloud, uCloudT, uMoon;              // the clouds: how much, (a device short of time), lightning and where; where they have drifted to; the way through them: where, and how far open
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float sdH(vec2 h){ return textureLod(uSdf, h / 1.5 * .5 + .5, 0.).r; }
vec3 skyBase(vec3 d){
  float h = clamp(d.y, 0., 1.);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.26, h)); c = mix(c, uZen, smoothstep(0.12, 0.8, h));
  float g = max(dot(normalize(d.xz + 1e-5), uSunDir.xz), 0.);
  return c + uGlow * (pow(g, 4.) * exp(-h * 7.) + 0.25 * exp(-h * 14.)) + vec3(0.50, 0.56, 0.80) * (uCloud.z * 0.05);
}
float stars(vec3 d, float ap){
  float el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, d.z);
  vec2 p = vec2(az * cos(el * 0.9), el) * 46.;
  vec2 g = floor(p), f = p - g, h = hash22(g);
  float pres = step(hash12(g + 31.7), 0.40), mag = pow(hash12(g + 5.3), 6.);
  float dist = length(f - (0.2 + 0.6 * h)) / 46., rad = ap * (0.70 + 0.85 * mag);
  return pres * (0.16 + 3.0 * mag) * exp(-dist * dist / (rad * rad));
}
float cloudN(vec2 p, float lod){
  return 0.58 * textureLod(uMarble, p * 0.9 + uCloudT.xy, lod).r + 0.42 * textureLod(uMarble, vec2(p.y, -p.x) * 1.47 + uCloudT.zw, lod + 0.7).a;
}
vec4 clouds(vec3 d, float blur, float ap, out float gap){
  gap = 0.;
  if (uCloud.x <= 0.002 || d.y <= 0.) return vec4(0.);
  float el = d.y + 0.32; vec2 p = d.xz / el;
  float lod = log2(max((ap + blur) * 276. / (el * el), 1.));
  float n = cloudN(p, lod) * 0.86, th = 0.86 - 0.64 * uCloud.x, sdm = 9.;
  n += blur <= 0. && uCloud.y < .5 ? 0.14 * textureLod(uMarble, p * 3.3 + uCloudT.xy * 2.6, lod + 1.9).r : 0.07;
  if (uMoon.w > 0.004) {                                                    // the way through: a heart, its edge as ragged as cloud is
    vec2 q = vec2(dot(d, uMoonX), dot(d, uMoonY)) / (0.17 * (0.2 + 0.8 * uMoon.w)), qc = clamp(q, -1.45, 1.45);
    sdm = sdH(qc) + length(q - qc);
    gap = (1. - smoothstep(-0.10, 0.10, sdm + (n - 0.5) * 0.2)) * smoothstep(0., 0.2, uMoon.w);
    n += 0.5 * exp(-sdm * sdm / 0.3) * step(0., sdm) * smoothstep(0.1, 0.6, uMoon.w);       // and cloud standing close all round it, so that its shape is plain
  }
  float dens = smoothstep(th, th + 0.25, n) * (1. - gap);
  if (dens <= 0.) return vec4(0.);
  vec2 az = normalize(d.xz + 1e-5);
  float g = max(dot(az, uSunDir.xz), 0.), low = exp(-d.y * 4.2);
  vec3 lit = uGlow * (0.7 * low * (0.30 + 0.70 * g * g) * (1.2 - 0.85 * dens));
  lit += vec3(0.56, 0.68, 1.0) * (uMoon.w * 0.5 * exp(-max(sdm, 0.) * 2.4) * (1.25 - dens));       // the moon's light on the cloud round the heart
  float deepc = smoothstep(th + 0.2, th + 0.62, n);
  vec3 body = mix(uMid * 1.15, uZen * 1.6, deepc) + uHor * (0.10 * exp(-d.y * 5.));
  float fz = max(dot(az, vec2(sin(uCloud.w), cos(uCloud.w))), 0.);
  vec3 fl = vec3(0.62, 0.70, 1.0) * (uCloud.z * (0.16 + 2.1 * pow(fz, 8.) * exp(-d.y * 2.4)) * (0.25 + 0.75 * n) * (1.2 - 0.7 * deepc));
  return vec4(body + lit + fl, dens * 0.97);
}
vec3 sky(vec3 d, float blur, float ap, bool whole){
  vec3 c = skyBase(d); float gap; vec4 cl = clouds(d, blur, ap, gap);
  if (uMoon.w > 0.004) {
    float ma = acos(clamp(dot(d, uMoonC), -1., 1.)), e = ap + blur;
    c += vec3(0.95, 0.97, 1.0) * (uMoon.w * (1.5 * (1. - smoothstep(0.027 - e, 0.027 + e, ma)) + 0.22 * exp(-ma * ma * 110.) + 0.035 * exp(-ma * 7.))) + vec3(0.012, 0.02, 0.05) * gap;
  }
  if (whole && cl.a < 0.98) c += vec3(0.80, 0.86, 1.0) * (stars(d, ap) * uNight * (1. - cl.a) * smoothstep(0., 0.07, d.y));
  return mix(c, cl.rgb, cl.a);
}
vec3 show(vec3 c){ return c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); }      // light into what a screen can show
`;
  const FS_SKY = `#version 300 es
precision highp float;
precision highp sampler2D;
${G_SKY}
in vec2 vNdc; out vec4 o;
uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; uniform float uTime;
void main(){
  vec3 d = normalize(uCF + vNdc.x * uTan.x * uCR + vNdc.y * uTan.y * uCU);
  vec3 far = skyBase(normalize(vec3(d.x, 0.012, d.z)));                  // below the sky's edge, where the net of the sea does not reach: the sea far off, which is the colour of the haze
  vec3 c = d.y > -uAngPx ? mix(far, sky(normalize(vec3(d.x, max(d.y, 1e-4), d.z)), 0., uAngPx, true), smoothstep(-uAngPx, uAngPx, d.y)) : far;
  o = vec4(show(c) + (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 255., 1.);
}`;

  // ---------- the sea: a net of points laid on the water before the eye, close together near it and further apart
  // toward the horizon, each moved by the waves. Its colour is found for every pixel: the sky mirrored (more of it the
  // flatter the ray lies), the dark of deep water under that, light from the boats' two lights and the lighthouse
  // lying broken along the waves toward the eye, and white where a crest breaks.
  const VS_SEA = `#version 300 es
precision highp float;
${G_WAVE}
in vec2 aG;
uniform vec3 uCam, uCF, uCR, uCU; uniform vec2 uTan, uFF;
out vec3 vW; out vec2 vP0;
void main(){
  float d = 0.45 * pow(800., aG.y);
  vec2 p0 = uCam.xz + uFF * d + vec2(uFF.y, -uFF.x) * (aG.x * uTan.x * 1.3 * (d + 2.));
  vec3 dp; vec2 sl; float cr; wave(p0, waveFade(length(p0 - uCam.xz)), dp, sl, cr);
  vec3 w = vec3(p0.x + dp.x, dp.y, p0.y + dp.z), v = w - uCam; float zc = dot(v, uCF);
  vW = w; vP0 = p0;
  gl_Position = vec4(dot(v, uCR) / uTan.x, dot(v, uCU) / uTan.y, zc - 0.4, zc);
}`;
  const FS_SEA = `#version 300 es
precision highp float;
precision highp sampler2D;
${G_WAVE}
${G_SKY}
in vec3 vW; in vec2 vP0; out vec4 o;
uniform sampler2D uRip;
uniform vec3 uCam, uDeep, uAmbF; uniform float uFogD, uAmb, uRain, uBeam;
uniform vec4 uL[3], uLC[3], uLH, uRing[4], uChurn[2]; uniform int uRings;       // the lights: where and how bright, their colour and how fast they fall off; the lighthouse and where its beam points; rings; where the boats stir the water
const float RS1 = 0.5, RS2 = 1.7; const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8);
void main(){
  vec3 v = vW - uCam; float dist = length(v); vec3 d = v / dist;
  float f = waveFade(length(vP0 - uCam.xz));
  vec3 dp; vec2 sl; float cr; wave(vP0, f, dp, sl, cr);
  float fp = dist * uAngPx / max(-d.y, 0.06), l1 = log2(max(fp * RS1 * 256., 1.)), l2 = log2(max(fp * RS2 * 256., 1.));
  vec2 wp = vW.xz;
  vec2 s = (textureLod(uRip, wp * RS1 + vec2(0.02, 0.33) * uTime, l1).rg - .5) + (textureLod(uRip, ROT * (wp * RS2 + vec2(-0.12, 0.95) * uTime), l2).rg - .5) * ROT * 0.6;
  s *= uAmb * (0.55 + 0.9 * uSea) * mix(1., 0.5, smoothstep(3., 26., dist));
  s += (textureLod(uRip, wp * 6.1 + vec2(1.7, -2.3) * uTime, l2 + 1.7).rg - .5) * (0.5 * uRain * (1. - smoothstep(2., 14., dist)));     // the rain's small marks
  for (int i = 0; i < 4; i++) {
    if (i >= uRings) break;
    vec4 R = uRing[i]; vec2 dv = wp - R.xy; float r = length(dv), g = (r - 0.12 - 1.05 * R.z) / (0.10 + 0.06 * R.z);
    if (abs(g) < 3.) s += dv / max(r, 1e-3) * (R.w * exp(-g * g) * sin(g * 2.6) * exp(-R.z * 0.85));
  }
  vec3 n = normalize(vec3(-sl.x - s.x, 1. - 0.14 * uSea * f * cr * 2.2, -sl.y - s.y));
  vec3 r = reflect(d, n); r.y = abs(r.y) + 0.003; r = normalize(r);
  float F = clamp(0.03 + 1.0 * pow(1. - max(dot(-d, n), 0.), 5.), 0., 1.);
  vec3 rs = sky(r, 0.012, uAngPx, false);
  float hgt = dp.y / max(uSea * 0.55, 0.05);
  vec3 body = uDeep * (1. + 1.7 * smoothstep(0.1, 1.3, hgt)), warm = vec3(0.);     // a crest stands up thin, and lets a little light through
  vec3 c = mix(body, rs, F);
  for (int i = 0; i < 3; i++) {                                                    // each light lies on the water as a broken way of light toward the eye
    vec3 L = uL[i].xyz - vW; float dl = length(L), a = uL[i].w / (1. + dl * dl * uLC[i].w);
    c += uLC[i].rgb * (a * (5.5 * pow(max(dot(r, L / dl), 0.), 60.) + 0.045));
    warm += uLC[i].rgb * a;
  }
  c += vec3(0.80, 0.88, 1.0) * (uMoon.w * 1.5 * pow(max(dot(r, uMoonC), 0.), 420.));      // and the moon
  vec2 bv = wp - uLH.xz; float bd = length(bv), da = abs(mod(atan(bv.x, bv.y) - uLH.w + 1.5708, 3.14159) - 1.5708);
  float beam = uBeam * exp(-da * da / 0.004) / (1. + bd * 0.05);                  // the lighthouse's beam passing over
  c += vec3(0.80, 0.84, 0.70) * (beam * (0.03 + 0.22 * F));
  float fn = textureLod(uMarble, wp * 0.7 + vec2(0.01, 0.1) * uTime, log2(max(fp * 180., 1.))).r, fr = textureLod(uMarble, wp * 1.9 + vec2(0., 0.3) * uTime, log2(max(fp * 486., 1.))).g;
  float foam = smoothstep(0.36, 0.74, cr * f + (fn - .5) * 0.7) * smoothstep(0.25, 0.8, uSea) * (0.25 + 0.75 * fr * fr);
  for (int i = 0; i < 2; i++) { vec2 dv = wp - uChurn[i].xy; foam = max(foam, uChurn[i].z * exp(-dot(dv, dv) / uChurn[i].w) * (0.3 + 0.9 * fr)); }
  c = mix(c, (uAmbF + warm * 0.7 + vec3(0.8, 0.84, 0.7) * beam * 0.6 + vec3(0.5, 0.6, 0.8) * uMoon.w * 0.25) * (0.75 + 0.25 * fr), clamp(foam, 0., 1.) * 0.92);
  c = mix(c, skyBase(normalize(vec3(d.x, 0.012, d.z))), 1. - exp(-pow(dist / uFogD, 1.3)));
  o = vec4(show(c) + (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 255., 1.);
}`;

  // ---------- pictures worked out once on the processor: noise for ground and cloud, and small ripples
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

  // ---------- the small pictures, all on one sheet: a butterfly's wings and body, the lighthouse on its rock, and the
  // lights: a glow, a flame, a glint, a small heart.
  const ATW = 1024, ATH = 512, OX = 560, OY = 16, LHW = 176, LHH = 480, LAMP_Y = 70;
  const rect = (x, y, w, h) => [x / ATW, 1 - (y + h) / ATH, (x + w) / ATW, 1 - y / ATH];
  const R_GLOW = rect(OX, OY, 128, 128), R_SPARK = rect(OX + 220, OY, 64, 64), R_HEART = rect(OX + 292, OY + 2, 100, 100);
  const R_WING = [rect(16, 16, 128, 160), rect(160, 16, 128, 160)], R_BODY = rect(304, 16, 32, 112), R_LH = rect(352, 16, LHW, LHH);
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
  function paintLighthouse(g) { // a white tower with three red bands on a rock, as a night of storm leaves it: its lamp is added to it
    let gr = g.createLinearGradient(0, 400, 0, 480); gr.addColorStop(0, "rgb(52,54,72)"); gr.addColorStop(1, "rgb(14,15,26)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 480); g.lineTo(6, 452); g.quadraticCurveTo(24, 420, 48, 416); g.lineTo(62, 396); g.lineTo(118, 398); g.quadraticCurveTo(140, 424, 158, 430); g.lineTo(176, 480); g.closePath(); g.fill();
    g.fillStyle = "rgba(160,170,200,.16)"; g.beginPath(); g.moveTo(48, 416); g.lineTo(62, 396); g.lineTo(96, 397); g.lineTo(70, 424); g.closePath(); g.fill();
    const edge = y => 16 + ((y - 96) / (404 - 96)) * 13;                        // half the tower's width at a height
    g.save(); g.beginPath(); g.moveTo(88 - edge(96), 96); g.lineTo(88 + edge(96), 96); g.lineTo(88 + edge(404), 404); g.lineTo(88 - edge(404), 404); g.closePath(); g.clip();
    gr = g.createLinearGradient(58, 0, 118, 0); gr.addColorStop(0, "rgb(74,80,112)"); gr.addColorStop(0.55, "rgb(176,184,212)"); gr.addColorStop(1, "rgb(112,118,152)");
    g.fillStyle = gr; g.fillRect(40, 90, 100, 320);
    gr = g.createLinearGradient(58, 0, 118, 0); gr.addColorStop(0, "rgb(70,22,40)"); gr.addColorStop(0.55, "rgb(176,54,62)"); gr.addColorStop(1, "rgb(104,32,48)");
    g.fillStyle = gr; for (const y of [130, 228, 326]) g.fillRect(40, y, 100, 44);
    g.restore();
    g.fillStyle = "rgb(255,206,128)"; g.fillRect(84, 196, 8, 13); g.fillRect(84, 292, 8, 13);        // two small windows with someone awake behind them
    g.fillStyle = "rgb(30,26,40)"; g.beginPath(); g.moveTo(80, 404); g.lineTo(80, 384); g.arc(88, 384, 8, Math.PI, 0); g.lineTo(96, 404); g.closePath(); g.fill();
    g.fillStyle = "rgb(40,42,60)"; g.fillRect(62, 88, 52, 8);                    // the gallery, its rail,
    g.strokeStyle = "rgb(70,74,98)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(62, 78); g.lineTo(114, 78); for (let x = 64; x <= 112; x += 8) { g.moveTo(x, 78); g.lineTo(x, 88); } g.stroke();
    g.fillStyle = "rgb(24,26,40)"; g.fillRect(74, 52, 28, 36);                   // the room of the lamp,
    g.fillStyle = "rgb(120,112,96)"; g.fillRect(78, 56, 20, 28);
    g.strokeStyle = "rgb(24,26,40)"; g.lineWidth = 2; g.beginPath(); g.moveTo(88, 52); g.lineTo(88, 88); g.stroke();
    g.fillStyle = "rgb(96,30,44)"; g.beginPath(); g.moveTo(70, 52); g.lineTo(88, 26); g.lineTo(106, 52); g.closePath(); g.fill();   // and its roof
    g.fillStyle = "rgb(150,150,170)"; g.beginPath(); g.arc(88, 24, 3.4, 0, TAU); g.fill();
  }
  function drawAtlas() {
    const c = document.createElement("canvas"); c.width = ATW; c.height = ATH; const g = c.getContext("2d");
    const into = function (x, y, w, h, f) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(); g.restore(); };
    into(16, 16, 128, 160, () => paintWing(g, 0)); into(160, 16, 128, 160, () => paintWing(g, 1)); into(304, 16, 32, 112, () => paintBody(g)); into(352, 16, LHW, LHH, () => paintLighthouse(g));
    g.translate(OX, OY);
    let gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.12, 0.68], [0.3, 0.3], [0.55, 0.1], [0.8, 0.025], [1, 0]].forEach(s => gr.addColorStop(s[0], "rgba(255,255,255," + s[1] + ")"));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.save(); g.translate(252, 32); g.globalCompositeOperation = "lighter";   // a glint: four thin rays and a core
    for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 2); gr = g.createLinearGradient(-30, 0, 30, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(0, -3.2, 30, 0); g.quadraticCurveTo(0, 3.2, -30, 0); g.fill(); }
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 9); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(-9, -9, 18, 18);
    g.restore();
    g.save(); g.translate(342, 88); g.scale(0.84, 0.84);                       // a small heart, soft at its edge
    gr = g.createRadialGradient(-8, -54, 2, 0, -44, 54); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,.6)");
    g.fillStyle = gr; g.shadowColor = "rgba(255,255,255,.9)"; g.shadowBlur = 9;
    g.beginPath(); g.moveTo(0, 0);
    for (const s of SEG) g.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]);
    for (let i = SEG.length - 1; i >= 0; i--) { const s = SEG[i]; g.bezierCurveTo(-s[2][0], s[2][1], -s[1][0], s[1][1], -s[0][0], s[0][1]); }
    g.closePath(); g.fill(); g.restore();
    return c;
  }

  // ---------- the programs, and the pictures that never change
  const P_SDF = program(VS_FULL, FS_SDF, ["aP"]), P_SPR = program(VS_SPR, FS_SPR, ["aQ", "iP", "iUV", "iC", "iR"]), P_BOAT = program(VS_BOAT, FS_BOAT, ["aP", "aC"]), P_SKY = program(VS_FULL, FS_SKY, ["aP"]), P_SEA = program(VS_SEA, FS_SEA, ["aG"]);
  const ptsData = new Float32Array(HALF.length * 4); HALF.forEach((p, i) => { ptsData[i * 4] = p[0]; ptsData[i * 4 + 1] = p[1]; });
  tex(U_PTS, HALF.length, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, ptsData, { nearest: true });
  const SDN = 512, sdfTex = tex(U_SDF, SDN, SDN, gl.R16F, gl.RED, gl.HALF_FLOAT, null, {});
  { const f = target(sdfTex); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, SDN, SDN); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(P_SDF.p); gl.uniform1i(P_SDF.u("uPts"), U_PTS); gl.uniform1i(P_SDF.u("uN"), HALF.length); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
  tex(U_MARBLE, 256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, marblePixels(256), { repeat: true, mips: true, aniso: true });
  tex(U_RIP, 256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, rippleMaps(256).slope, { repeat: true, mips: true, aniso: true });
  tex(U_ATLAS, 0, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { source: drawAtlas(), flip: true, premul: true, mips: true });
  // each boat's own picture: drawn larger than it will be shown, so that its folds have clean edges
  const BN = 512;
  const boatTarget = function (unit) {
    const tx = tex(unit, BN, BN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { mips: true }), fb = target(tx), rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, BN, BN); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return fb;
  };
  // the net of the sea: rows from near the eye to the far edge, each row a strip across the view; the far rows are sent first
  const SEA_C = 72, SEA_R = 230, seaVao = gl.createVertexArray();
  let seaN = 0;
  {
    const v = new Float32Array((SEA_C + 1) * (SEA_R + 1) * 2), ix = new Uint32Array(SEA_C * SEA_R * 6); let o = 0;
    for (let r = 0; r <= SEA_R; r++) for (let c = 0; c <= SEA_C; c++) { v[o++] = (c / SEA_C) * 2 - 1; v[o++] = r / SEA_R; }
    o = 0;
    for (let r = SEA_R - 1; r >= 0; r--) for (let c = 0; c < SEA_C; c++) { const a = r * (SEA_C + 1) + c, b = a + SEA_C + 1; ix[o++] = a; ix[o++] = a + 1; ix[o++] = b; ix[o++] = a + 1; ix[o++] = b + 1; ix[o++] = b; }
    seaN = o;
    gl.bindVertexArray(seaVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  // ---------- where the eye is, and how the world falls on the screen. The world is measured in eye-heights; the sea
  // at rest is the plane y = 0.
  let TX = 0.3, TY = 0.72, W = 0, H = 0, DPR = 1, dprCap = Math.min(window.devicePixelRatio || 1, 2);
  const cam = { p: [0, 1, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] };
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function rayDir(nx, ny) { const c = cam; return norm([c.f[0] + nx * TX * c.r[0] + ny * TY * c.u[0], c.f[1] + nx * TX * c.r[1] + ny * TY * c.u[1], c.f[2] + nx * TX * c.r[2] + ny * TY * c.u[2]]); }
  function onGround(nx, ny) { const d = rayDir(nx, ny); if (d[1] > -1e-3) return null; const k = cam.p[1] / -d[1]; return [cam.p[0] + d[0] * k, cam.p[2] + d[2] * k]; }
  function project(x, y, z) {
    const c = cam, vx = x - c.p[0], vy = y - c.p[1], vz = z - c.p[2], zc = vx * c.f[0] + vy * c.f[1] + vz * c.f[2];
    return [(vx * c.r[0] + vy * c.r[1] + vz * c.r[2]) / (zc * TX), (vx * c.u[0] + vy * c.u[1] + vz * c.u[2]) / (zc * TY), zc];
  }

  const depthOf = zc => 1 - 0.4 / Math.max(zc, 0.21);      // the same depth the sea's net is given

  // ---------- small pictures set into the scene. Three lists, drawn in this order with a boat's own picture after
  // each of the first two: what is beyond the other boat; what is between the two boats; what is nearer than ours.
  const MAXS = 700, SPF = 16, LIST = [new Float32Array(MAXS * SPF), new Float32Array(MAXS * SPF), new Float32Array(MAXS * SPF)], cnt = [0, 0, 0], sprOne = new Float32Array(SPF);
  let cur = 0;
  function put(buf, n, cx, cy, hh, asp, rc, col, a, rot, add, fog, depth) { // a negative 'asp' turns the picture over, left to right
    const o = n * SPF;
    buf[o] = cx; buf[o + 1] = cy; buf[o + 2] = (hh * asp * H) / W; buf[o + 3] = hh;
    buf[o + 4] = rc[0]; buf[o + 5] = rc[1]; buf[o + 6] = rc[2]; buf[o + 7] = rc[3];
    buf[o + 8] = col[0]; buf[o + 9] = col[1]; buf[o + 10] = col[2]; buf[o + 11] = a; buf[o + 12] = rot; buf[o + 13] = add; buf[o + 14] = fog || 0; buf[o + 15] = depth;
  }
  const emit = function (cx, cy, hh, asp, rc, col, a, rot, add, fog, zc) { if (cnt[cur] < MAXS) put(LIST[cur], cnt[cur]++, cx, cy, hh, asp, rc, col, a, rot, add, fog, depthOf(zc - 0.25)); };
  // a picture floating at a place in the world: 'size' is its height there
  function thing(x, y, z, size, asp, rc, col, a, rot, add, fog) {
    const p = project(x, y, z); if (p[2] < 0.12) return;
    emit(p[0], p[1], Math.max(size / 2 / (p[2] * TY), add ? 1.6 / H : 0), asp, rc, col, a * smooth(0.3, 1.3, p[2]), rot, add, fog || 0, p[2]);
  }
  // a picture standing on the sea: it is drawn from its foot at (x, y, z)
  function stand(x, y, z, size, asp, rc, col, a, fog) {
    const p = project(x, y, z); if (p[2] < 0.12) return;
    const hh = size / 2 / (p[2] * TY);
    emit(p[0], p[1] + hh, hh, asp, rc, col, a, 0, 0, fog, p[2]);
  }
  const WHITE = [1, 1, 1], GOLDEN = [1, 0.76, 0.36], ROSE = [1, 0.5, 0.56], PALE = [0.86, 0.9, 0.78];

  // ---------- time, and the story. As in the first part it is told by how far the boat has come: a hand on the water
  // sends it on faster. 'key' reads a thing that changes along the way from a short list of [how far, how much].
  let t = 0, dead = false, raf = 0, last = 0, sea = 0.14, meetT = 0, gwT = 0, ended = false, flown = false, moonK = 0, dawnK = 0, lhFlash = 0, beamAng = 0;
  const S_MEET = 96, GW = 52, EYE = 1.45, BACK = 3.4, PITCH = 12.5 * RAD, LHP = [-7, -0.25, 128], LH_SIZE = 8, LAMP = [LHP[0], LHP[1] + (LH_SIZE * (LHH - LAMP_Y)) / LHH, LHP[2]];
  const key = function (s, pts) { if (s <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (s < pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], smooth(pts[i - 1][0], pts[i][0], s)); return pts[pts.length - 1][1]; };
  const K_SEA = [[0, 0.14], [10, 0.2], [32, 0.8], [44, 1.0], [49, 1.0], [53, 1.3], [58, 1.0], [68, 1.0], [84, 0.62], [96, 0.46]];     // how high the sea runs
  const K_GAP = [[0, 70], [6, 70], [40, 46], [62, 28], [82, 10], [92, 2.4], [96, 0.3]];          // how far ahead the other boat is,
  const K_LAT = [[0, 9], [40, 6.5], [70, 3.2], [88, 1.5], [96, 0.8]];                             // and how far to the right
  const K_RAIN = [[0, 0.6], [30, 1.0], [72, 1.0], [90, 0.7], [96, 0.5]];
  const rings = [], hearts = [], sparks = [];
  function ring(x, z, amp) { rings.push([x, z, t, amp]); if (rings.length > 4) rings.shift(); }
  const heartUp = function (x, y, z, size, kind, n) { for (let k = 0; k < (n || 1); k++) hearts.push([x + (rnd() - 0.5) * 0.12, y, z + (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.16, 0.22 + rnd() * 0.16, 0, -k * 0.12, 2.6 + rnd() * 1.4, size * (0.8 + 0.4 * rnd()), rnd() * TAU, kind]); };
  const spray = function (x, y, z, n, power, gold) { for (let k = 0; k < n; k++) { const a = rnd() * TAU, s = (0.2 + rnd() * 0.6) * power; sparks.push([x, y, z, Math.cos(a) * s * 0.5, (0.5 + rnd() * 0.9) * power, Math.sin(a) * s * 0.5, 0, 0.5 + rnd() * 0.6, gold ? 0.07 + rnd() * 0.06 : 0.025 + rnd() * 0.025, rnd() * TAU, gold ? 1 : 0, gold ? 0.6 : 4.2, y - 0.4]); } };

  // the water at a place: how the five waves move a point at rest; and, for a place in the world, how high the water
  // stands there and how it slopes
  function waveAt(x, z, s) {
    let dx = 0, dy = 0, dz = 0, sx = 0, sz = 0;
    for (const w of WD) { const ph = w.k * (w.dx * x + w.dz * z) - w.om * t + w.ph, sn = Math.sin(ph), cs = Math.cos(ph); dy += w.a * sn; dx += w.dx * w.q * cs; dz += w.dz * w.q * cs; sx += w.dx * w.k * w.a * cs; sz += w.dz * w.k * w.a * cs; }
    return [dx * s, dy * s, dz * s, sx * s, sz * s];
  }
  function surf(X, Z) {
    const s = sea * (1 - smooth(30, 90, Math.hypot(X - cam.p[0], Z - cam.p[2]))); let x = X, z = Z, w = null;
    for (let i = 0; i < 3; i++) { w = waveAt(x, z, s); x = X - w[0]; z = Z - w[2]; }
    w = waveAt(x, z, s); return [w[1], w[3], w[4]];
  }

  // ---------- the hour and the weather: night, cloud, rain; lightning while the storm lasts
  const tone = v => (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
  const env = { zen: [0.006, 0.008, 0.02], mid: [0.044, 0.052, 0.094], hor: [0.052, 0.06, 0.104], glow: [0.01, 0.012, 0.02], deep: [0.004, 0.017, 0.03], ambF: [0.2, 0.25, 0.4], fogS: [0, 0, 0], amb: [0.46, 0.52, 0.7], cloud: 0.95, fogD: 60, sun: norm([0.1, 0, 1]) };
  const MOON = norm([0.03, Math.tan(13.5 * RAD), 1]), MOON_X = norm(cross([0, 1, 0], MOON)), MOON_Y = cross(MOON, MOON_X), MOON_C = norm([MOON[0] + MOON_Y[0] * 0.045, MOON[1] + MOON_Y[1] * 0.045, MOON[2] + MOON_Y[2] * 0.045]);
  function envNow() {
    const m = moonK, d = dawnK;
    env.hor = [0.052 + 0.10 * d, 0.06 + 0.04 * d, 0.104 + 0.01 * d]; env.mid = [0.044 + 0.02 * d, 0.052 + 0.012 * d, 0.094 + 0.02 * d]; env.glow = [0.01 + 0.34 * d, 0.012 + 0.15 * d, 0.02 + 0.05 * d];
    env.amb = [0.46 + 0.16 * m + 0.1 * d, 0.52 + 0.16 * m + 0.05 * d, 0.7 + 0.16 * m]; env.ambF = [0.2 + 0.1 * m + 0.08 * d, 0.25 + 0.1 * m + 0.04 * d, 0.4 + 0.1 * m];
    env.cloud = 0.95 - 0.12 * m; env.fogS = mix3(env.hor, env.mid, 0.4).map(tone);
  }
  const haze = d => 1 - Math.exp(-Math.pow(d / env.fogD, 1.3));
  const wx = { rain: 0.6, flash: 0, amp: 0, az: 0.2, flashT: -9, next: 6, force: null };
  const pulse = a => Math.exp(-((a / 0.09) ** 2)) + Math.exp(-(((a - 0.3) / 0.09) ** 2));
  function strike(k, az) { wx.flashT = t; wx.amp = k; wx.az = az === undefined ? (rnd() - 0.5) * 1.2 : az; }
  function weatherTick() {
    if ((!meetT || t < meetT + 1.5) && t > wx.next) { strike(0.55 + 0.6 * rnd()); wx.next = t + (sea > 0.6 ? 3.2 + rnd() * 4.5 : 7 + rnd() * 7); }
    const a = t - wx.flashT;
    wx.flash = a < 0 || a > 1.4 ? 0 : wx.amp * (Math.exp(-a * 9) + 0.8 * Math.exp(-(((a - 0.22) / 0.05) ** 2)) + 0.5 * Math.exp(-(((a - 0.4) / 0.07) ** 2)));
    const r = key(Math.min(A.z, S_MEET), K_RAIN);
    wx.rain = wx.force !== null ? wx.force : meetT ? lerp(r, 0.1, smooth(meetT + 1.5, meetT + 11, t)) : r;
    moonK = meetT ? smooth(meetT + 1.2, meetT + 8, t) : 0; dawnK = meetT ? smooth(meetT + 6, meetT + 20, t) : 0;
    beamAng = t * 0.75;
    const ac = Math.atan2(cam.p[0] - LAMP[0], cam.p[2] - LAMP[2]) - beamAng, da = Math.abs(((((ac + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2);
    lhFlash = Math.exp(-(da * da) / 0.02);          // the beam, as it passes over the eye
    if (meetT && !ended && t > meetT + 11) { ended = true; root.classList.add("end"); }
  }

  // ---------- the two boats. Ours carries the gold light; the other, which for most of the way is only a light far
  // off, carries one the colour of a rose. Each rides the water under it: lifted by it, tipped to its slope.
  const mk = (col, tint, heart) => ({ x: 0, z: 0, y: 0, yaw: 0.8, roll: 0, pitch: 0, lit: 1, glow: 1, beat: -9, L: [0, 0.2, 0], rot: [1, 0, 1, 0, 1, 0], col: col, tint: tint, heart: heart, up: 0, next: 0, bq: { cx: 0, cy: 0, hw: 0.1, hh: 0.1, zc: 1, ok: false } });
  const A = mk([1, 0.8, 0.52], GOLDEN, [1, 0.87, 0.52]), B = mk([1, 0.6, 0.62], ROSE, [1, 0.62, 0.68]);
  Object.assign(A, { v: 0, boost: 0, off: 0, voff: 0, kick: 0, kickT: -9 });
  const BL = 0.86, BW = 0.36, SINK = 0.03, LIGHT_AT = [0, 0.215, -0.15], PAPER = [0.97, 0.94, 0.87];
  const BV = { Bt: [0, 0.215, BL / 2], St: [0, 0.215, -BL / 2], ML: [-BW / 2, 0.135, 0], MR: [BW / 2, 0.135, 0], Kf: [0, 0, 0.2], Ka: [0, 0, -0.2], A: [0, 0.43, 0], F: [0, 0.035, 0.21], Af: [0, 0.035, -0.21], PL: [-0.075, 0.02, 0], PR: [0.075, 0.02, 0] };
  const TRIS = [[BV.Kf, BV.Bt, BV.ML], [BV.Kf, BV.ML, BV.Ka], [BV.Ka, BV.ML, BV.St], [BV.Kf, BV.MR, BV.Bt], [BV.Kf, BV.Ka, BV.MR], [BV.Ka, BV.St, BV.MR], [BV.F, BV.A, BV.PL], [BV.PL, BV.A, BV.Af], [BV.F, BV.PR, BV.A], [BV.PR, BV.Af, BV.A]];
  const boatV = new Float32Array(TRIS.length * 21), boatBuf = gl.createBuffer(), boatVao = gl.createVertexArray();
  gl.bindVertexArray(boatVao); gl.bindBuffer(gl.ARRAY_BUFFER, boatBuf); gl.bufferData(gl.ARRAY_BUFFER, boatV.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); gl.bindVertexArray(null);
  A.fb = boatTarget(U_BOAT); A.unit = U_BOAT; B.fb = boatTarget(U_BOAT2); B.unit = U_BOAT2;
  function toWorld(b, v) {
    const r = b.rot, x1 = v[0] * r[0] - v[1] * r[1], y1 = v[0] * r[1] + v[1] * r[0], y2 = y1 * r[2] + v[2] * r[3], z2 = -y1 * r[3] + v[2] * r[2];
    return [b.x + x1 * r[4] + z2 * r[5], b.y - SINK + y2, b.z - x1 * r[5] + z2 * r[4]];
  }
  function boatPose(b, dt) { // set on the water where it is: its height, and tipped to the water's slope, a little late
    const s = surf(b.x, b.z), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), along = s[1] * sy + s[2] * cy, k = 1 - Math.exp(-dt * 7);
    if (b === A && b.up > 0.12 && along < 0.02 && sea > 0.5 && !meetT) { spray(b.x + sy * 0.3, s[0] + 0.05, b.z + cy * 0.3, 9, 0.9 + sea * 0.5, false); ring(b.x, b.z, 0.12); }      // over the top of a wave: its bow comes down in white water
    b.up = along; b.y += (s[0] - b.y) * (1 - Math.exp(-dt * 14));
    b.pitch += (Math.atan(along) * 0.85 + (b.kq || 0) * 0.09 * Math.sin((t - A.kickT) * 7) - b.pitch) * k;
    b.roll += (Math.atan(s[1] * cy - s[2] * sy) * 0.85 + 0.03 * Math.sin(t * 1.7 + b.yaw) + (b.kq || 0) * 0.15 * Math.sin((t - A.kickT) * 6) - b.roll) * k;
    b.rot = [Math.cos(b.roll), Math.sin(b.roll), Math.cos(b.pitch), Math.sin(b.pitch), cy, sy];
    b.L = toWorld(b, LIGHT_AT);
  }
  function sail(dt) {
    const go = smooth(0.5, 6, t);
    let v = lerp(0.3, 1.25, go) * (1 - 0.45 * smooth(S_MEET - 7, S_MEET, A.z));
    if (meetT) v = lerp(v, 0.42, smooth(meetT, meetT + 5, t));
    A.boost *= Math.exp(-dt * 0.8); if (!meetT) v += A.boost * (1 - smooth(S_MEET - 5, S_MEET - 1, A.z));
    A.v = v; A.z += v * dt;
    if (!gwT && A.z >= GW) gwT = t;
    if (!meetT && A.z >= S_MEET) meet();
    const wob = 0.2 * Math.sin(t * 0.13 + 1.3) + 0.08 * Math.sin(t * 0.47);
    A.voff += ((wob - A.off) * 1.6 - A.voff * 1.4) * dt; A.off = clamp(A.off + A.voff * dt, -1.2, 1.2); A.x = A.off;
    A.yaw = 0.78 + 0.26 * Math.sin(t * 0.23 + 0.3) + 0.1 * Math.sin(t * 0.51 + 2); A.kq = A.kick * Math.exp(-(t - A.kickT) * 1.5);
    const s = Math.min(A.z, S_MEET), gap = key(s, K_GAP), far = smooth(4, 30, gap);
    B.x = A.x + key(s, K_LAT) + far * 0.9 * Math.sin(t * 0.17 + 1); B.z = A.z + gap + far * 0.5 * Math.sin(t * 0.21);
    B.yaw = lerp(Math.PI + 0.55 + 0.25 * Math.sin(t * 0.2), 0.98 + 0.2 * Math.sin(t * 0.23 + 1.4), smooth(80, 95.5, s));       // bow on to us; and at the last it turns to go our way
    sea = key(s, K_SEA); if (meetT) sea = lerp(sea, 0.24, smooth(meetT + 1, meetT + 15, t));
    // the lights. A great wave all but puts ours out; the other calls to it, and it comes back. Otherwise each answers the other, turn about.
    const g = gwT ? t - gwT : -1, ph = (t + 2) % 5.6, joined = meetT ? 0.35 + 0.2 * pulse(((t - meetT) % 1.7) - 0.2) : 0;
    A.lit = g >= 0 ? 1 - 0.74 * smooth(0.5, 1.5, g) * (1 - smooth(5.2, 6.2, g)) : 1;
    A.glow = 1 + (meetT ? joined : 0.5 * pulse(ph - 1.7)); B.glow = 1 + (meetT ? joined : 0.7 * pulse(ph - 0.2) + (g > 2.4 && g < 5.4 ? 0.9 * pulse(((g - 2.4) % 1) - 0.1) : 0));
    if (g > 0.6 && !A.swamped) { A.swamped = true; spray(A.x, A.y + 0.1, A.z, 26, 1.7, false); A.kick = 1.4; A.kickT = t; ring(A.x, A.z, 0.25); }
    if (g > 2.4 && g < 5 && t > B.next) { B.next = t + 0.5; heartUp(B.L[0], B.L[1] + 0.2, B.L[2], 0.5, 1, 1); }       // (far off, so they are sent up large)
    if (g > 5.5 && !A.back) { A.back = true; A.beat = t; heartUp(A.L[0], A.L[1] + 0.1, A.L[2], 0.1, 0, 6); spray(A.L[0], A.L[1], A.L[2], 10, 0.5, true); }
    if (t > A.next && A.lit > 0.8) { A.next = t + 1.1 + rnd() * 0.9; heartUp(A.L[0], A.L[1] + 0.08, A.L[2], 0.07, rnd() < 0.3 ? 1 : 0, 1); }
    if (t > B.next && gap < 34 && !(g > 2.4 && g < 5)) { B.next = t + 1.2 + rnd(); heartUp(B.L[0], B.L[1] + 0.08, B.L[2], 0.07 + 0.012 * gap, rnd() < 0.3 ? 0 : 1, 1); }
  }
  function meet() { // side by side: the two lights are one light
    meetT = t; A.beat = B.beat = t; A.kick = 0.7; A.kickT = t;
    const mx = (A.L[0] + B.L[0]) / 2, my = (A.L[1] + B.L[1]) / 2, mz = (A.L[2] + B.L[2]) / 2;
    for (let k = 0; k < 18; k++) heartUp(mx + (rnd() - 0.5) * 0.9, my + rnd() * 0.3, mz + (rnd() - 0.5) * 0.4, 0.1 + rnd() * 0.06, k % 2, 1);
    spray(mx, my, mz, 16, 0.7, true); ring(mx, mz, 0.2);
  }
  function beat(b) { // a finger on a light: it beats once and lets a heart go, and the other answers
    b.beat = t; heartUp(b.L[0], b.L[1] + 0.1, b.L[2], b === B ? 0.07 + 0.012 * (B.z - A.z) : 0.11, b === B ? 1 : 0, 1);
    const o = b === A ? B : A; o.ans = t + 1.0;
  }

  function boatPicture(b) {
    const wv = TRIS.map(tr => tr.map(v => toWorld(b, v))), pr = wv.map(tr => tr.map(v => project(v[0], v[1], v[2]))), bq = b.bq;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; bq.ok = true;
    for (const tr of pr) for (const p of tr) { if (p[2] < 0.25) bq.ok = false; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    if (!bq.ok || x0 > 1.2 || x1 < -1.2) { bq.ok = false; return; }
    bq.cx = (x0 + x1) / 2; bq.cy = (y0 + y1) / 2; bq.hw = (x1 - x0) * 0.54 + 2 / W; bq.hh = (y1 - y0) * 0.54 + 2 / H; bq.zc = (z0 + z1) / 2;
    const C = toWorld(b, [0, 0.13, 0]), o2 = b === A ? B : A, lk = b.lit * b.glow * (1 + 0.5 * Math.exp(-(((t - b.beat - 0.08) / 0.16) ** 2)));
    const od = Math.hypot(o2.L[0] - C[0], o2.L[1] - C[1], o2.L[2] - C[2]), ok = (o2.lit * 0.3) / (1 + od * od * 0.8);       // the other boat's light, when it is near
    const day = Math.min(1 + 2.0 * wx.flash + 0.4 * lhFlash + 0.25 * moonK, 2.6);
    let o = 0;
    wv.forEach(function (tr, i) {
      const a = tr[0], c1 = tr[1], c2 = tr[2]; let n = norm(cross([c1[0] - a[0], c1[1] - a[1], c1[2] - a[2]], [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]]));
      const m = [(a[0] + c1[0] + c2[0]) / 3, (a[1] + c1[1] + c2[1]) / 3, (a[2] + c1[2] + c2[2]) / 3];
      if (n[0] * (m[0] - C[0]) + n[1] * (m[1] - C[1]) + n[2] * (m[2] - C[2]) < 0) n = [-n[0], -n[1], -n[2]];
      const inside = i < 6 && n[0] * (cam.p[0] - m[0]) + n[1] * (cam.p[1] - m[1]) + n[2] * (cam.p[2] - m[2]) < 0;
      if (inside) n = [-n[0], -n[1], -n[2]];
      const amb = ((inside ? 0.26 : 0.34) + 0.36 * (0.5 + 0.5 * n[1])) * day;
      tr.forEach(function (v, j) {
        const dx = b.L[0] - v[0], dy = b.L[1] - v[1], dz = b.L[2] - v[2], dl = Math.hypot(dx, dy, dz) || 1e-3;
        const warm = Math.min(lk, 1.25) * (inside ? 1.7 : 0.7) * (0.45 + 0.55 * Math.abs((dx * n[0] + dy * n[1] + dz * n[2]) / dl)) / (1 + (dl / 0.21) ** 2);
        const p = pr[i][j], lv = TRIS[i][j];
        boatV[o++] = (p[0] - bq.cx) / bq.hw; boatV[o++] = (p[1] - bq.cy) / bq.hh; boatV[o++] = ((p[2] - z0) / (z1 - z0 + 1e-6)) * 1.6 - 0.8; boatV[o++] = lv[1] - SINK * 0.8;
        for (let q = 0; q < 3; q++) boatV[o++] = Math.min(1, PAPER[q] * (env.amb[q] * amb + b.col[q] * warm + o2.col[q] * ok));
      });
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, BN, BN); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    gl.useProgram(P_BOAT.p); gl.bindVertexArray(boatVao); gl.bindBuffer(gl.ARRAY_BUFFER, boatBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, boatV);
    gl.drawArrays(gl.TRIANGLES, 0, TRIS.length * 3);
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0 + b.unit); gl.generateMipmap(gl.TEXTURE_2D);
  }

  // ---------- butterflies. Those that left our boat for the far light at the end of the first part come back from it
  // once the two are near enough: they go between the boats, to one and then the other, and when the boats are
  // together they keep to both. One of them at a time settles on the peak of ours.
  const FLY_TINT = [[1, 0.6, 0.16], [1, 0.84, 0.36], [1, 0.58, 0.68], [0.62, 0.84, 1], [1, 0.97, 0.9]], flies = [];
  let perchAt = 0, percher = null;
  function fliesTick(dt) {
    if (!flown && A.z > 58) { flown = true; perchAt = t + 14; for (let i = 0; i < 11; i++) flies.push({ p: [B.L[0] + (rnd() - 0.5), B.L[1] + 0.3 + rnd() * 0.8, B.L[2] + (rnd() - 0.5)], ph: rnd() * TAU, tint: FLY_TINT[i % 5], size: 0.1 + rnd() * 0.04, art: i % 2, fp: 0, fr: 27 + rnd() * 8, k: 0.9 + rnd() * 0.9, orb: [rnd() * TAU, 0.3 + rnd() * 0.6, 0.2 + rnd() * 0.75, (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.5)], turn: 4 + rnd() * 5, h: [0, 1], open: 0.5 }); }
    if (!flies.length) return;
    const apex = toWorld(A, BV.A);
    if (t > perchAt) { if (percher) { percher = null; perchAt = t + 4 + rnd() * 5; } else { percher = flies[Math.floor(rnd() * flies.length)]; perchAt = t + 5 + rnd() * 3; } }
    for (const b of flies) {
      const th = b.orb[0] + b.orb[3] * t, to = meetT ? null : Math.floor((t + b.ph * 3) / b.turn) % 2 ? A : B;
      const cx = to ? to.L[0] : (A.L[0] + B.L[0]) / 2, cy = to ? to.L[1] : (A.L[1] + B.L[1]) / 2, cz = to ? to.L[2] : (A.L[2] + B.L[2]) / 2, wide = meetT ? 1.5 : 1;
      let tg = [cx + Math.cos(th) * b.orb[1] * wide, cy + 0.15 + b.orb[2] + 0.14 * Math.sin(t * 0.9 + b.ph), cz + Math.sin(th) * b.orb[1] * 1.2], k = b.k, sit = false;
      if (b === percher) { tg = [apex[0], apex[1] + 0.05, apex[2]]; k = 3.2; sit = Math.hypot(b.p[0] - tg[0], b.p[1] - tg[1], b.p[2] - tg[2]) < 0.09; }
      const px = b.p[0], py = b.p[1], pz = b.p[2];
      if (sit) { b.p = tg; b.open += (0.55 + 0.42 * Math.sin(t * 2.4 + b.ph) - b.open) * Math.min(1, dt * 6); b.h[0] += (0 - b.h[0]) * Math.min(1, dt * 5); b.h[1] += (1 - b.h[1]) * Math.min(1, dt * 5); continue; }
      const dx = tg[0] - px, dy = tg[1] - py, dz = tg[2] - pz, d = Math.hypot(dx, dy, dz) || 1e-3, step = Math.min(d * (1 - Math.exp(-dt * k)), 5.5 * dt) / d;       // it has only its own wings to cross the water on
      b.fp += dt * b.fr; b.open = 0.1 + 0.9 * (0.5 + 0.5 * Math.cos(b.fp));
      b.p[0] += dx * step + 0.22 * Math.cos(t * 2.3 + b.ph) * dt; b.p[1] = Math.max(b.p[1] + dy * step + 0.3 * Math.sin(b.fp) * dt, surf(px, pz)[0] + 0.12); b.p[2] += dz * step;
      const a = project(px, py, pz), c = project(b.p[0], b.p[1], b.p[2]), hx = ((c[0] - a[0]) * W) / H, hy = c[1] - a[1], l = Math.hypot(hx, hy) || 1, hk = 1 - Math.exp(-dt * 6);
      b.h[0] += (hx / l - b.h[0]) * hk; b.h[1] += (hy / l + 0.5 - b.h[1]) * hk;
    }
  }

  // ---------- the eye. It follows our boat from a little behind and above, rising and falling with the water it is
  // over and leaning with it, and turns somewhat toward the other boat as that comes near.
  const cs = { x: 0, yaw: 0, h: 0, sx: 0, sz: 0 };
  function eye(dt) {
    const cz = A.z - BACK, gap = B.z - A.z, k = 1 - Math.exp(-dt * 2.2), k2 = 1 - Math.exp(-dt * 2.4), live = RM ? 0.35 : 1;
    cs.x += (A.x * 0.85 - cs.x) * k;
    cs.yaw += (Math.atan2(lerp(A.x, B.x, 0.08 + 0.34 * (1 - smooth(6, 40, gap))) - cs.x, A.z + 7 - cz) - cs.yaw) * (1 - Math.exp(-dt * 1.4));
    cam.p[0] = cs.x; cam.p[2] = cz;
    const sC = surf(cs.x, cz);
    cs.h += (0.55 * A.y + 0.45 * sC[0] - cs.h) * k2; cs.sx += (sC[1] - cs.sx) * k2; cs.sz += (sC[2] - cs.sz) * k2;
    const pitch = PITCH - 0.32 * cs.sz * live + live * 0.006 * Math.sin(t * 0.31 + 1), yaw = cs.yaw + live * 0.01 * Math.sin(t * 0.23), roll = 0.3 * cs.sx * live;
    cam.p = [cs.x, Math.max(EYE + 0.62 * cs.h * live, sC[0] + 0.62), cz];
    cam.f = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const r0 = [Math.cos(yaw), 0, -Math.sin(yaw)], u0 = cross(cam.f, r0), cr = Math.cos(roll), sr = Math.sin(roll);
    cam.r = [r0[0] * cr + u0[0] * sr, r0[1] * cr + u0[1] * sr, r0[2] * cr + u0[2] * sr]; cam.u = cross(cam.f, cam.r);
  }

  function reset() {
    t = 0; seed = 20270313; sea = 0.14; meetT = gwT = 0; ended = flown = false; moonK = dawnK = 0; percher = null;
    for (const b of [A, B]) Object.assign(b, { x: 0, z: 0, y: 0, roll: 0, pitch: 0, lit: 1, glow: 1, beat: -9, up: 0, next: 2, ans: 0, swamped: false, back: false });
    Object.assign(A, { v: 0, boost: 0, off: 0, voff: 0, kick: 0, kickT: -9, kq: 0 });
    rings.length = hearts.length = sparks.length = flies.length = 0; root.classList.remove("end");
    Object.assign(wx, { rain: 0.6, flash: 0, flashT: -9, next: 6, amp: 0 });
    cs.x = cs.yaw = cs.h = cs.sx = cs.sz = 0; cam.p = [0, EYE, -BACK]; envNow(); sail(0); eye(1); boatPose(A, 1); boatPose(B, 1);
  }
  function tick(dt) {
    t += dt;
    sail(dt); eye(dt); boatPose(A, dt); boatPose(B, dt); weatherTick(); envNow(); fliesTick(dt);
    for (const b of [A, B]) if (b.ans && t > b.ans) { b.ans = 0; b.beat = t; heartUp(b.L[0], b.L[1] + 0.1, b.L[2], b === B ? 0.07 + 0.012 * (B.z - A.z) : 0.1, b === B ? 1 : 0, 1); }
    for (let k = sparks.length - 1; k >= 0; k--) { const p = sparks[k]; p[6] += dt; p[4] -= p[11] * dt; p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; if (p[6] > p[7] || p[1] < p[12]) sparks.splice(k, 1); }
    for (let k = hearts.length - 1; k >= 0; k--) { const p = hearts[k]; p[6] += dt; if (p[6] > 0) { p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; } if (p[6] > p[7]) hearts.splice(k, 1); }
    for (let k = rings.length - 1; k >= 0; k--) if (t - rings[k][2] > 5) rings.splice(k, 1);
  }

  // ---------- rain. The drops are not kept one by one: each is a rule, worked out afresh every frame
  // where it is drawn. It falls from above the top of the picture to the water at its own distance before the eye,
  // again and again, each time somewhere new across the view; so all of the rain costs one drawing.
  const RAIN_MAX = 1300; let rainN = 560;
  const G_RAIN = `
uniform vec3 uCam, uCF, uCR, uCU; uniform vec2 uPx, uTan, uFF; uniform float uTime, uRain, uTopK, uAsp, uCount;
in vec2 aQ; in vec4 iA;
vec2 hash21(float p){ vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 seen(vec3 w){ vec3 v = w - uCam; float zc = dot(v, uCF); return vec3(dot(v, uCR) / (zc * uTan.x), dot(v, uCU) / (zc * uTan.y), zc); }
void fall(out vec3 land, out float y, out float speed, out vec3 was, out float since, out float every){
  float zw = 1.6 + 42. * pow(iA.y, 1.9);
  speed = 5.0 + 1.6 * iA.w;
  float top = 1.3 + zw * uTopK; every = top / speed;
  float c = uTime / every + iA.z * 61., cyc = floor(c), s = c - cyc, hw = (zw + 1.) * uTan.x * 1.2;
  vec2 fr = vec2(uFF.y, -uFF.x), base = uCam.xz + uFF * zw;
  float l1 = (hash21(cyc * 0.731 + iA.x * 977.).x * 2. - 1.) * hw, l0 = (hash21((cyc - 1.) * 0.731 + iA.x * 977.).x * 2. - 1.) * hw;
  land = vec3(base.x + fr.x * l1, 0., base.y + fr.y * l1); was = vec3(base.x + fr.x * l0, 0., base.y + fr.y * l0);
  y = top * (1. - s); since = s * every;
}
float there(){ return smoothstep(0., 0.07, uRain - (float(gl_InstanceID) + .5) / uCount * 0.93) * (0.55 + 0.45 * iA.w); }   // more of them as the rain comes on
`;
  const VS_RAIN = `#version 300 es
precision highp float;
${G_RAIN}
out vec2 vQ; out float vA; out vec2 vN;
void main(){
  vec3 land, was; float y, speed, since, every; fall(land, y, speed, was, since, every);
  float len = speed * 0.036; vec2 fr = vec2(uFF.y, -uFF.x) * 0.2;            // it is seen as the line it draws in the twenty-eighth part of a second, leaning a little
  vec3 b = seen(vec3(land.x - fr.x * y, y, land.z - fr.y * y)), e = seen(vec3(land.x - fr.x * (y + len), y + len, land.z - fr.y * (y + len)));
  vec2 dv = (e.xy - b.xy) * vec2(uAsp, 1.), n = vec2(-dv.y, dv.x) / max(length(dv), 1e-6);
  float wide = 0.0030 / (b.z * uTan.y) / uPx.y, w = clamp(wide, 0.9, 2.4);
  vec2 p = mix(b.xy, e.xy, aQ.y * .5 + .5) + vec2(n.x / uAsp, n.y) * aQ.x * w * uPx.y;
  vA = there() * min(1., 0.3 + wide * 1.3) * exp(-land.z / 34.) * smoothstep(0.8, 2.2, b.z) * mix(0.5, 1., smoothstep(1.5, 7., b.z));
  vQ = aQ; vN = p;
  gl_Position = b.z > 0.3 && vA > 0.002 ? vec4(p, 0., 1.) : vec4(2., 2., 0., 1.);
}`;
  const FS_RAIN = `#version 300 es
precision highp float;
uniform vec4 uLightS; uniform float uAsp; uniform vec3 uTint;      // the boat's light on the screen: its place, its size, how bright
in vec2 vQ; in float vA; in vec2 vN; out vec4 o;
void main(){
  float along = vQ.y * .5 + .5, a = (1. - abs(vQ.x)) * smoothstep(0., 0.07, along) * (1. - along);
  vec2 dh = (vN - uLightS.xy) * vec2(uAsp, 1.) / uLightS.z; float gold = uLightS.w * exp(-dot(dh, dh));     // near the light the rain is its colour
  o = vec4(mix(uTint, vec3(1.0, 0.80, 0.42), min(gold, 1.)) * ((0.42 + 1.2 * gold) * a * vA), 0.);
}`;
  const P_RAIN = program(VS_RAIN, FS_RAIN, ["aQ", "iA"]);
  const rainVao = gl.createVertexArray(), rainBuf = gl.createBuffer();
  {
    const R = prng(8121), d = new Float32Array(RAIN_MAX * 4); for (let i = 0; i < d.length; i++) d[i] = R();
    gl.bindVertexArray(rainVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, rainBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
  }
  function rainDraw(P) {
    const fl = Math.hypot(cam.f[0], cam.f[2]), ffx = cam.f[0] / fl, ffz = cam.f[2] / fl, lp = project(A.L[0], A.L[1], A.L[2]), k = 1 + 2.5 * wx.flash + 0.6 * lhFlash;
    gl.useProgram(P.p);
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u);
    gl.uniform2f(P.u("uPx"), 2 / glc.width, 2 / glc.height); gl.uniform2f(P.u("uTan"), TX, TY); gl.uniform2f(P.u("uFF"), ffx, ffz); gl.uniform1f(P.u("uAsp"), W / H);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uRain"), wx.rain); gl.uniform1f(P.u("uCount"), rainN);
    gl.uniform1f(P.u("uTopK"), (cam.f[1] + TY * cam.u[1]) / (fl + TY * (cam.u[0] * ffx + cam.u[2] * ffz)) + 0.04);
    gl.uniform3f(P.u("uTint"), 0.44 * k, 0.52 * k, 0.72 * k);
    gl.uniform4f(P.u("uLightS"), lp[0], lp[1], 1.1 / (Math.max(lp[2], 0.5) * TY), A.lit * A.glow * 0.9);
    gl.bindVertexArray(rainVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rainN);
  }

  // ---------- everything small, for this frame
  function lightSprites(b) { // the light a boat carries: a small heart, and the glow of it; far off, a star on the water
    const L = b.L, k = b.lit * b.glow, bb = Math.exp(-(((t - b.beat - 0.08) / 0.16) ** 2)), fl = 1 + 0.05 * Math.sin(t * 9.1 + b.yaw) + 0.04 * Math.sin(t * 15.7);
    const d = Math.hypot(L[0] - cam.p[0], L[2] - cam.p[2]), far = smooth(9, 30, d);
    thing(L[0], L[1], L[2], 1.5 * (1 + 0.3 * bb), 1, R_GLOW, b.tint, 0.2 * k * fl, 0, 1, 0);
    thing(L[0], L[1], L[2], 0.42 * (1 + 0.4 * bb), 1, R_GLOW, [1, 0.9, 0.72], 0.55 * k * fl, 0, 1, 0);
    thing(L[0], L[1] + 0.02, L[2], 0.19 * (1 + 0.25 * bb) * (0.7 + 0.3 * b.lit) * (0.85 + 0.15 * b.glow), 1, R_HEART, b.heart, Math.min(k, 1), 0.08 * Math.sin(t * 1.3 + b.yaw), 0, 0);
    thing(L[0], L[1] + 0.02, L[2], 0.3, 1, R_SPARK, WHITE, 0.4 * k * (0.7 + 0.3 * Math.sin(t * 3.1)), t * 0.25, 1, 0);
    if (far > 0) { thing(L[0], L[1], L[2], 0.14 * d, 1, R_GLOW, b.tint, 0.2 * far * k, 0, 1, 0); thing(L[0], L[1], L[2], 0.022 * d, 1, R_GLOW, [1, 0.92, 0.8], Math.min(1, 0.9 * far * k), 0, 1, 0); thing(L[0], L[1], L[2], 0.06 * d, 1, R_SPARK, [1, 0.9, 0.8], 0.5 * far * k, 0, 1, 0); }
  }
  const listFor = z => (z > B.z + 0.3 ? 0 : z > A.z + 0.2 ? 1 : 2);
  function gather() {
    cnt[0] = cnt[1] = cnt[2] = 0; cur = 0;
    const amb = env.amb, day = 1 + 2.0 * wx.flash + 0.3 * moonK, dL = Math.hypot(LHP[0] - cam.p[0], LHP[2] - cam.p[2]), fog = haze(dL);
    // the lighthouse, its lamp, and the two arms of its beam going round
    stand(LHP[0], LHP[1], LHP[2], LH_SIZE, LHW / LHH, R_LH, [amb[0] * day, amb[1] * day, amb[2] * day], 1, fog * 0.9);
    const p0 = project(LAMP[0], LAMP[1], LAMP[2]);
    if (p0[2] > 1) {
      for (const sg of [1, -1]) {
        const p1 = project(LAMP[0] + Math.sin(beamAng) * 34 * sg, LAMP[1], LAMP[2] + Math.cos(beamAng) * 34 * sg); if (p1[2] < 1) continue;
        const dx = ((p1[0] - p0[0]) * W) / H, dy = p1[1] - p0[1], len = Math.hypot(dx, dy), zm = (p0[2] + p1[2]) / 2, hh = 1.1 / (zm * TY);
        if (len > 0.004) emit((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, hh, len / 2 / hh, R_GLOW, PALE, 0.15 * (1 - 0.5 * fog) * (0.6 + 0.4 * wx.rain), Math.atan2(dy, dx), 1, 0, zm);
      }
      thing(LAMP[0], LAMP[1], LAMP[2], 3 + 0.06 * dL, 1, R_GLOW, PALE, 0.28 + 0.5 * lhFlash, 0, 1, 0);
      thing(LAMP[0], LAMP[1], LAMP[2], 1.2 + 0.012 * dL, 1, R_GLOW, [1, 0.98, 0.86], 0.95, 0, 1, 0);
      thing(LAMP[0], LAMP[1], LAMP[2], 0.05 * dL * (1 + 2.5 * lhFlash), 1, R_SPARK, WHITE, 0.45 + 0.5 * lhFlash, 0, 1, 0);
      if (lhFlash > 0.02) thing(LAMP[0], LAMP[1], LAMP[2], 0.5 * dL, 1, R_GLOW, PALE, 0.32 * lhFlash, 0, 1, 0);
    }
    cur = 1; lightSprites(B);
    cur = 2; lightSprites(A);
    if (meetT) { // the two lights, one light
      const mx = (A.L[0] + B.L[0]) / 2, my = (A.L[1] + B.L[1]) / 2 + 0.05, mz = (A.L[2] + B.L[2]) / 2, f = Math.exp(-(((t - meetT) / 0.55) ** 2)), j = smooth(meetT, meetT + 2.5, t) * (A.glow - 0.6);
      thing(mx, my, mz, 3.4, 1, R_GLOW, [1, 0.74, 0.5], 0.22 * j + 0.6 * f, 0, 1, 0);
      if (f > 0.01) thing(mx, my, mz, 1.3, 1, R_GLOW, WHITE, 0.7 * f, 0, 1, 0);
    }
    for (const p of sparks) { const a = 1 - p[6] / p[7]; cur = listFor(p[2]); if (p[10]) thing(p[0], p[1], p[2], p[8] * (0.6 + 0.4 * a), 1, R_SPARK, GOLDEN, a, p[9] + p[6] * 0.7, 1, 0); else thing(p[0], p[1], p[2], p[8] * 2.2, 1, R_GLOW, [amb[0] * day, amb[1] * day, amb[2] * 1.1 * day], 0.8 * a, 0, 1, 0); }
    for (const p of hearts) {
      if (p[6] <= 0) continue;
      const k = p[6] / p[7], a = smooth(0, 0.12, k) * (1 - smooth(0.55, 1, k)), x = p[0] + 0.03 * Math.sin(t * 1.3 + p[9]), col = p[10] ? ROSE : GOLDEN;
      cur = listFor(p[2]);
      thing(x, p[1], p[2], p[8] * 2.6, 1, R_GLOW, col, 0.2 * a, 0, 1, 0);
      thing(x, p[1], p[2], p[8] * (0.7 + 0.3 * smooth(0, 0.3, k)), 1, R_HEART, col, 0.95 * a, 0.22 * Math.sin(t * 1.1 + p[9]), 0, 0);
    }
    for (const b of flies) {
      const p = project(b.p[0], b.p[1], b.p[2]); if (p[2] < 0.3) continue;
      cur = listFor(b.p[2]);
      const hh = Math.max(b.size / 2 / (p[2] * TY), 2.5 / H), a = smooth(0.3, 1.3, p[2]), rot = Math.atan2(-b.h[0], b.h[1]), c = Math.cos(rot), s = Math.sin(rot), w = b.open, hw = hh * 0.8 * w, col = [b.tint[0] * 0.86, b.tint[1] * 0.86, b.tint[2] * 0.86];
      emit(p[0], p[1], hh * 2.4, 1, R_GLOW, b.tint, 0.16 * a, 0, 1, 0, p[2]);
      for (let side = -1; side <= 1; side += 2) { const ox = side * 0.875 * hw, oy = 0.05 * hh; emit(p[0] + ((c * ox - s * oy) * H) / W, p[1] + s * ox + c * oy, hh, side * 0.8 * w, R_WING[b.art], col, a, rot, 0, 0, p[2]); }
      emit(p[0] + (s * 0.257 * hh * H) / W, p[1] - c * 0.257 * hh, hh * 0.72, 32 / 112, R_BODY, WHITE, a, rot, 0, 0, p[2]);
    }
  }

  // ---------- drawing a frame
  const pace = { buf: new Float32Array(512), n: 0, t0: 0, wait: 3000, fN: 0, fSum: 0, per: 0, lim: 0, jank: 0, slow: 0, lean: false, soft: 0, base: 0, was: 0 };
  let seen = 0, AMB = 0.3, SKIP = 0;
  const sprBuf = gl.createBuffer(), sprVao = gl.createVertexArray();
  gl.bindVertexArray(sprVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, LIST[0].byteLength, gl.DYNAMIC_DRAW);
  [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 4, 48]].forEach(a => { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, SPF * 4, a[2]); gl.vertexAttribDivisor(a[0], 1); });
  gl.bindVertexArray(null);
  function sprites(buf, n, unit) {
    if (!n) return;
    gl.useProgram(P_SPR.p); gl.uniform1i(P_SPR.u("uAtlas"), unit); gl.uniform1f(P_SPR.u("uAsp"), W / H); gl.uniform3fv(P_SPR.u("uFogC"), env.fogS);
    gl.bindVertexArray(sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * SPF));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  const UNIT = [0, 0, 1, 1];
  function boatQuad(b) { // a boat's picture, set where the boat is, at the boat's own depth (a little nearer, so that the water it sits in does not cut it)
    const q = b.bq; if (!q.ok) return;
    put(sprOne, 0, q.cx, q.cy, q.hh, (q.hw * W) / (q.hh * H), UNIT, WHITE, 1, 0, 0, haze(q.zc) * 0.85, depthOf(q.zc - 0.55));
    sprites(sprOne, 1, b.unit);
  }
  function skyU(P) {
    gl.uniform1i(P.u("uMarble"), U_MARBLE); gl.uniform1i(P.u("uSdf"), U_SDF);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uAngPx"), (2 * TY) / glc.height); gl.uniform1f(P.u("uNight"), 0.25 + 0.75 * moonK);
    gl.uniform3fv(P.u("uZen"), env.zen); gl.uniform3fv(P.u("uMid"), env.mid); gl.uniform3fv(P.u("uHor"), env.hor); gl.uniform3fv(P.u("uGlow"), env.glow); gl.uniform3fv(P.u("uSunDir"), env.sun);
    gl.uniform3fv(P.u("uMoonX"), MOON_X); gl.uniform3fv(P.u("uMoonY"), MOON_Y); gl.uniform3fv(P.u("uMoonC"), MOON_C); gl.uniform4f(P.u("uMoon"), MOON[0], MOON[1], MOON[2], moonK);
    gl.uniform4f(P.u("uCloud"), env.cloud, pace.lean ? 1 : 0, wx.flash, wx.az);
    gl.uniform4f(P.u("uCloudT"), 0.31 + t * 0.011, 0.77 + t * 0.003, 0.13 - t * 0.004, 0.52 + t * 0.008);
    gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u); gl.uniform2f(P.u("uTan"), TX, TY);
  }
  const ringU = new Float32Array(16), lightU = new Float32Array(12), colU = new Float32Array([1, 0.74, 0.32, 0.5, 1, 0.5, 0.52, 0.03, 0.86, 0.9, 0.76, 0.0007]), churnU = new Float32Array(8);
  function render() {
    boatPicture(B); boatPicture(A); gather();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height); gl.disable(gl.BLEND);
    gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    let P = P_SKY; gl.useProgram(P.p); skyU(P);
    if (!(SKIP & 1)) full();
    // the sea
    P = P_SEA; gl.useProgram(P.p); skyU(P);
    const fl = Math.hypot(cam.f[0], cam.f[2]), fk = 1 + 2.2 * wx.flash, bb = Math.exp(-(((t - A.beat - 0.08) / 0.16) ** 2)), gapN = B.z - A.z;
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform2f(P.u("uFF"), cam.f[0] / fl, cam.f[2] / fl); gl.uniform1f(P.u("uSea"), sea); gl.uniform1i(P.u("uRip"), U_RIP);
    gl.uniform3fv(P.u("uDeep"), env.deep); gl.uniform3f(P.u("uAmbF"), env.ambF[0] * fk, env.ambF[1] * fk, env.ambF[2] * fk); gl.uniform1f(P.u("uFogD"), env.fogD);
    gl.uniform1f(P.u("uAmb"), AMB); gl.uniform1f(P.u("uRain"), wx.rain); gl.uniform1f(P.u("uBeam"), 1);
    lightU.set([A.L[0], A.L[1], A.L[2], A.lit * A.glow * (1 + 0.5 * bb), B.L[0], B.L[1], B.L[2], B.glow * (1 + 0.06 * Math.min(gapN, 40)), LAMP[0], LAMP[1], LAMP[2], 0.45 + 0.9 * lhFlash]);
    gl.uniform4fv(P.u("uL"), lightU); gl.uniform4fv(P.u("uLC"), colU); gl.uniform4f(P.u("uLH"), LAMP[0], LAMP[1], LAMP[2], beamAng);
    rings.forEach(function (r, i) { ringU[i * 4] = r[0]; ringU[i * 4 + 1] = r[1]; ringU[i * 4 + 2] = t - r[2]; ringU[i * 4 + 3] = r[3]; });
    gl.uniform4fv(P.u("uRing"), ringU); gl.uniform1i(P.u("uRings"), rings.length);
    churnU.set([A.x, A.z, 0.25 + 0.4 * sea, 0.14, B.x, B.z, 0.25 + 0.4 * sea, 0.14]); gl.uniform4fv(P.u("uChurn"), churnU);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    if (!(SKIP & 2)) { gl.bindVertexArray(seaVao); gl.drawElements(gl.TRIANGLES, seaN, gl.UNSIGNED_INT, 0); }
    gl.depthMask(false);
    if (!(SKIP & 16)) { sprites(LIST[0], cnt[0], U_ATLAS); boatQuad(B); sprites(LIST[1], cnt[1], U_ATLAS); boatQuad(A); sprites(LIST[2], cnt[2], U_ATLAS); }
    gl.disable(gl.DEPTH_TEST);
    if (wx.rain > 0.003) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_RAIN); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  // ---------- the screen
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    if (!w || !h) return;
    const dpr = Math.min(dprCap, Math.max(0.7, Math.sqrt(4.2e6 / (w * h))));
    if (w === W && h === H && dpr === DPR) return;
    pace.wait = 1500;
    W = w; H = h; DPR = dpr;
    glc.width = Math.round(W * DPR); glc.height = Math.round(H * DPR);
    if (W / H > 0.95 / 0.72) { TX = 0.95; TY = (0.95 * H) / W; } else { TY = 0.72; TX = (0.72 * W) / H; }
    rainN = Math.round(clamp(700 * Math.sqrt(W / H / 0.46), 700, RAIN_MAX) * (RM ? 0.35 : 1));
    if (!warmed) { warmed = true; warm(); }
  }
  // Everything that draws is used once here, on a single point, before the story starts.
  let warmed = false;
  function warm() {
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.viewport(0, 0, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST);
    LIST[0].fill(0, 0, SPF); sprites(LIST[0], 1, U_ATLAS); sprites(LIST[0], 1, U_BOAT);
    gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_RAIN);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  // ---------- a finger, or the mouse
  let pDown = false, pT = 0;
  function touch(nx, ny, first) {
    for (const b of [A, B]) {
      const lp = project(b.L[0], b.L[1], b.L[2]);
      if (first && lp[2] > 0.3 && Math.hypot(((nx - lp[0]) * W) / H, ny - lp[1]) < Math.max(0.3 / (lp[2] * TY), 44 / H)) { beat(b); return; }
    }
    const g = onGround(nx, ny);
    if (g && Math.hypot(g[0] - cam.p[0], g[1] - cam.p[2]) < 40) {       // on the water: a ring, and our boat is sent on
      ring(g[0], g[1], first ? 0.22 : 0.1); pT = t;
      if (!first) return;
      const d = Math.hypot(A.x - g[0], A.z - g[1]);
      spray(g[0], surf(g[0], g[1])[0] + 0.03, g[1], 6, 0.6, false);
      A.boost = Math.min(A.boost + 0.9 / (1 + d * 0.5), 1.7); A.voff += clamp((A.x - g[0]) * 0.6, -0.35, 0.35) / (1 + d * 0.6); A.kick = 0.8 / (1 + d * 0.4); A.kickT = t;
      return;
    }
    if (!first) return;
    if (moonK < 0.3) { const d = rayDir(nx, ny); strike(0.6 + 0.4 * rnd(), Math.atan2(d[0], d[2])); }       // on the sky: lightning while the storm lasts; after it, both lights beat
    else { beat(A); B.ans = t + 0.4; }
  }
  const at = function (e) { const b = glc.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2]; };
  function onDown(e) { const p = at(e); pDown = true; touch(p[0], p[1], true); try { glc.setPointerCapture(e.pointerId); } catch { /* not every pointer can be held */ } }
  function onMove(e) { if (!pDown || t - pT < 0.11) return; const p = at(e); touch(p[0], p[1], false); }
  function onUp() { pDown = false; }
  const listen = [[glc, "pointerdown", onDown], [glc, "pointermove", onMove], [glc, "pointerup", onUp], [glc, "pointercancel", onUp], [window, "resize", resize]];
  for (const l of listen) l[0].addEventListener(l[1], l[2], { passive: true });

  // ---------- looking in: "#info" says how the device is doing
  const hash = String(window.location.hash || "") + String(window.location.search || "");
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
      + "at " + A.z.toFixed(0) + " of " + S_MEET + ", sea " + sea.toFixed(2) + ", pictures " + (cnt[0] + cnt[1] + cnt[2]) + "\n" + String(ri ? gl.getParameter(ri.UNMASKED_RENDERER_WEBGL) : "?").replace(/^ANGLE \(|\)$/g, "").slice(0, 60);
    iN = 0; iSum = 0; iWorst = 0; iLate = 0; iAt = now;
  }

  // ---------- keeping it even. For a device that cannot draw this as fast as its screen asks, three things are done,
  // each only on good evidence, each once, and in this order. A screen that asks for more than eighty pictures a
  // second and gets some of them late shows the lateness as a stutter: there the page settles for every second
  // picture, evenly. A device still late after that draws the same picture with less work: plainer filtering of what
  // lies at a slant far off, and plainer clouds. And only if that was not enough does it draw
  // somewhat fewer dots: once, by less than a fifth, and it takes them back if that did not help. A picture gone soft
  // is worse than one that now and then is late, so that comes last.
  function watch(call, raw, drew, now) { // 'call': seconds since the browser last asked for a picture; 'raw': since one was last drawn
    if (pace.wait) { pace.n = pace.fN = pace.fSum = 0; pace.t0 = now + pace.wait; pace.wait = 0; return; }
    if (!(call > 0) || call > 0.25) { pace.wait = 500; pace.jank = pace.slow = 0; return; }      // a pause (the page hidden, a hand on the browser's bars) is not slowness
    if (now < pace.t0) return;
    if (pace.n < 512) pace.buf[pace.n++] = call;
    if (drew) { pace.fN++; pace.fSum += Math.min(raw, 0.1); }
    if (now - pace.t0 < 2000 || pace.fN < 12) return;
    let m = 1, long = 0;
    for (let i = 0; i < pace.n; i++) m = Math.min(m, Math.max(pace.buf[i], 0.004));
    for (let i = 0; i < pace.n; i++) if (pace.buf[i] > 1.5 * m) long++;
    const mean = pace.fSum / pace.fN, late = long / pace.n;
    pace.per = m; pace.n = pace.fN = pace.fSum = 0; pace.t0 = now;
    if (!pace.lim && m < 0.0125) {
      if (late > 0.12) { if (++pace.jank >= 2) { pace.lim = 2 * m; pace.jank = 0; pace.wait = 800; } } else pace.jank = 0;
      return;
    }
    const leanAt = pace.lim ? Math.max(0.019, pace.lim * 1.14) : 0.019, softAt = pace.lim ? Math.max(0.0235, pace.lim * 1.3) : 0.0235;
    if (pace.soft === 1) {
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
    for (const u of [U_MARBLE, U_RIP]) { gl.activeTexture(gl.TEXTURE0 + u); gl.texParameterf(gl.TEXTURE_2D, ANISO.TEXTURE_MAX_ANISOTROPY_EXT, 1); }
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
    if (!shown) { shown = true; root.classList.add("on"); }
    if (infoEl) info(raw, now);
    watch(call, raw, true, now);
  }
  let shown = false;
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
