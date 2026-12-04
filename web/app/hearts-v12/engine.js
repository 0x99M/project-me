// /hearts-v12, "The Shore": the last of three parts. It opens where /hearts-v11 stopped: two paper boats side by side
// on a sea that is lying down after the storm, one carrying a light of gold and one a light the colour of a rose, the
// moon in a heart-shaped opening of the clouds, and the first of the morning ahead. They sail in to land together:
// the water grows shallow and clear over sand, a lane of floating lights leads them in, and they come to rest on a
// beach. The two lights leave the boats, go up the path from the shore turning about each other, the lanterns
// lighting as they pass, and where the path ends they become one: there a small house comes up out of the ground and
// its windows light, one gold and one rose. The sun rises into the heart in the clouds, over its roof. The end.
// As in /hearts-v10, the picture is worked out for every pixel from the ray of sight through it (sky, land, and the
// water with what it mirrors and what lies under it), and everything else is small pictures set into it.
export function startHeartsV12(root) {
  "use strict";
  const glc = root.querySelector("#hv12-gl");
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
  const U_SDF = 0, U_RIP = 1, U_MARBLE = 2, U_REFL = 3, U_ATLAS = 4, U_BOAT = 5, U_PTS = 6, U_BOAT2 = 7;      // the texture units, one each for the life of the page

  const triBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, triBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const triVao = gl.createVertexArray(); gl.bindVertexArray(triVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const VS_FULL = `#version 300 es
in vec2 aP; out vec2 vUv; out vec2 vNdc;
void main(){ vUv = aP * .5 + .5; vNdc = aP; gl_Position = vec4(aP, 0., 1.); }`;
  function full() { gl.bindVertexArray(triVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // ---------- the shore. The sea lies toward the eye and the land beyond it; these say where the water's edge runs, and
  // where the path goes up from it to the house. The shaders are given the same rules in their own language.
  const Z_SHORE = 44, HZ = Z_SHORE + 14.5;
  const zsS = x => Z_SHORE + 2.4 * (Math.sin(x * 0.19 + 0.4) - Math.sin(0.4)) + 0.9 * Math.sin(x * 0.47);
  const pathX = z => 0.55 * Math.sin((z - Z_SHORE) * 0.42) * smooth(0, 3, z - Z_SHORE) * (1 - smooth(HZ - 3.5, HZ - 0.5, z));
  const G_SHORE = `
const float Z_SHORE = ${Z_SHORE.toFixed(1)}, HZ = ${HZ.toFixed(1)};
float zsS(float x){ return Z_SHORE + 2.4 * (sin(x * 0.19 + 0.4) - ${Math.sin(0.4).toFixed(6)}) + 0.9 * sin(x * 0.47); }
float dzsS(float x){ return 0.456 * cos(x * 0.19 + 0.4) + 0.423 * cos(x * 0.47); }
float pathX(float z){ return 0.55 * sin((z - Z_SHORE) * 0.42) * smoothstep(0., 3., z - Z_SHORE) * (1. - smoothstep(HZ - 3.5, HZ - 0.5, z)); }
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

  // small pictures set in the scene: trees, lanterns, lights and their glows, fireflies, hearts
  const VS_SPR = `#version 300 es
precision highp float;
in vec2 aQ; in vec4 iP; in vec4 iUV; in vec4 iC; in vec4 iR;
uniform float uAsp;
out vec2 vT; out vec4 vC; out float vAdd; out float vFog; flat out float vK; out vec2 vQ;
void main(){
  float c = cos(iR.x), s = sin(iR.x);
  vec2 p = vec2(aQ.x * iP.z * uAsp, aQ.y * iP.w); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  gl_Position = vec4(iP.xy + vec2(p.x / uAsp, p.y), 0., 1.);
  vT = mix(iUV.xy, iUV.zw, aQ * .5 + .5); vC = iC; vAdd = iR.y; vFog = iR.z; vK = iR.w; vQ = aQ;
}`;
  const FS_SPR = `#version 300 es
precision highp float;
uniform sampler2D uAtlas; uniform vec3 uFogC;
in vec2 vT; in vec4 vC; in float vAdd; in float vFog; flat in float vK; in vec2 vQ; out vec4 o;
void main(){
  vec4 s = texture(uAtlas, vT);
  if (vK >= 1. && s.a > 0.02) {                // what has leaves carries its own season with it: how far its leaves have turned, how much snow it holds, and which colour it turns to
    float n = floor(vK), hue = fract(vK), fall = (mod(n, 32.) - 1.) / 30., snow = floor(n / 32.) / 30.;
    if (fall + snow > 0.003) {
      vec3 c = s.rgb / s.a; float gd = clamp((c.g - max(c.r, c.b)) * 5., 0., 1.), lum = dot(c, vec3(0.3, 0.5, 0.2));
      c = mix(c, mix(vec3(1.0, 0.66, 0.14), vec3(0.92, 0.28, 0.10), smoothstep(0.45, 0.9, hue)) * (0.30 + 1.9 * c.g), fall * gd * (0.6 + 0.4 * fract(hue * 5.3)));
      float line = mix(1.5, -0.75, snow);                                 // snow settles from the top of a thing downward, and goes the same way
      c = mix(c, vec3(0.84, 0.89, 1.0), step(0.004, snow) * smoothstep(line, line + 0.7, vQ.y + (lum - 0.22) * 3.2) * (0.25 + 0.75 * gd));
      s.rgb = c * s.a;
    }
  }
  vec4 t = s * vec4(vC.rgb, 1.) * vC.a; t.rgb = mix(t.rgb, uFogC * t.a, vFog); o = vec4(t.rgb, t.a * (1. - vAdd)); }   // what is far off is taken by the haze`;

  // the boat: its triangles, already placed and coloured, into a picture of its own; nothing of it below the water
  const VS_BOAT = `#version 300 es
precision highp float;
in vec4 aP; in vec3 aC; out vec3 vC; out float vY;
void main(){ vC = aC; vY = aP.w; gl_Position = vec4(aP.xyz, 1.); }`;
  const FS_BOAT = `#version 300 es
precision highp float;
in vec3 vC; in float vY; out vec4 o;
void main(){ if (vY < 0.) discard; o = vec4(vC, 1.); }`;


  // ---------- the picture itself, worked out for every pixel from the ray of sight through it: sky above the far edge
  // of the world, and below it either the sea or the land. The sea mirrors the sky and what stands on the shore; as
  // it grows shallow it grows clear, and shows the sand under it, with the light moving over the sand. The land is a
  // beach, wet where the water has just been, then grass, with a path going up through it.
  const FS_SCENE = `#version 300 es
precision highp float;
precision highp sampler2D;
${G_SHORE}
in vec2 vNdc; in vec2 vUv; out vec4 o;
uniform float uTime, uAngPx, uNight, uFogD, uAmb, uLean, uBoatV;
uniform vec3 uCam, uCF, uCR, uCU; uniform vec2 uTan;
uniform sampler2D uRip, uMarble, uRefl, uSdf;
uniform vec3 uZen, uMid, uHor, uGlow, uSunDir, uAmbG, uDeep, uHill, uFogC, uMoonX, uMoonY, uMoonC;
uniform vec4 uCloud, uCloudT, uMoon, uSun;        // the clouds; the heart-shaped way through them: where, and how far open; the sun: where, and how much of it there is
uniform vec4 uSeas; uniform vec3 uFlash, uSky2; uniform vec2 uFall;      // the season: snow lying, blossom, how far the snow has gone back from the house, the light at its edge; lightning: where from, how bright; rainbow, sunbeams; autumn: where its wind has got to, how much of it is left
uniform float uMoonK;                             // how much of the moon is left
uniform vec4 uRing[8]; uniform int uRings;
uniform vec4 uBoat, uBoatL, uBoatL2, uHome;       // our boat: where, and which way it heads; the two lights: where, how bright; the house: where, and how much light it gives
uniform vec4 uLamp[6]; uniform int uLamps;
uniform vec4 uFish[5]; uniform int uFishN;
const float RS1 = 0.55, RS2 = 1.9; const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8);
const vec3 GOLD = vec3(1.0, 0.74, 0.32), LAMP = vec3(1.0, 0.62, 0.28), ROSE = vec3(1.0, 0.52, 0.56), SUN = vec3(1.0, 0.86, 0.62);

float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float sdH(vec2 h){ return textureLod(uSdf, h / 1.5 * .5 + .5, 0.).r; }

// ----- the sky: night going to morning
vec3 skyBase(vec3 d){
  float h = clamp(d.y, 0., 1.);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.26, h)); c = mix(c, uZen, smoothstep(0.06, 0.55, h));
  float g = max(dot(normalize(d.xz + 1e-5), uSunDir.xz), 0.);
  return c + uGlow * (pow(g, 5.) * exp(-h * 6.5) + 0.22 * exp(-h * 13.));
}
vec3 hills(vec3 c, vec3 d, float ap){
  float az = atan(d.x, d.z);
  float h1 = 0.034 + 0.014 * sin(az * 4.1 + 1.3) + 0.008 * sin(az * 9.7 + 0.4) + 0.003 * sin(az * 21.3 + 2.1);
  float h2 = 0.014 + 0.006 * sin(az * 6.3 + 4.0) + 0.004 * sin(az * 15.1 + 1.0) + 0.002 * sin(az * 47. + 0.3);
  c = mix(c, mix(uHill, uFogC, 0.5), (1. - smoothstep(h1 - ap, h1 + ap, d.y)) * 0.9);
  c = mix(c, mix(uHill, uFogC, 0.2), 1. - smoothstep(h2 - ap, h2 + ap, d.y));
  return mix(c, uFogC, exp(-max(d.y, 0.) * 70.) * 0.45);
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
  if (d.y <= 0.) return vec4(0.);
  float el = d.y + 0.32; vec2 p = d.xz / el;
  float lod = log2(max((ap + blur) * 276. / (el * el), 1.));
  float n = cloudN(p, lod) * 0.86, th = 0.86 - 0.64 * uCloud.x, sdm = 9.;
  n += blur <= 0. && uCloud.y < .5 ? 0.14 * textureLod(uMarble, p * 3.3 + uCloudT.xy * 2.6, lod + 1.9).r : 0.07;
  if (uMoon.w > 0.004) {                                                    // the way through: a heart, with cloud standing close all round it, so that its shape is plain
    vec2 q = vec2(dot(d, uMoonX), dot(d, uMoonY)) / (0.17 * (0.2 + 0.8 * uMoon.w)), qc = clamp(q, -1.45, 1.45);
    sdm = sdH(qc) + length(q - qc);
    gap = (1. - smoothstep(-0.10, 0.10, sdm + (n - 0.5) * 0.2)) * smoothstep(0., 0.2, uMoon.w);
    n += 0.5 * exp(-sdm * sdm / 0.3) * step(0., sdm) * smoothstep(0.1, 0.6, uMoon.w);
  }
  float dens = smoothstep(th, th + 0.25, n) * (1. - gap);
  if (dens <= 0.) return vec4(0.);
  vec2 az = normalize(d.xz + 1e-5);
  float g = max(dot(az, uSunDir.xz), 0.), low = exp(-d.y * 3.4), deepc = smoothstep(th + 0.2, th + 0.62, n);
  vec3 lit = uGlow * (0.75 * low * (0.30 + 0.70 * g * g) * (1.25 - 0.8 * dens));                                   // the morning on their undersides
  lit += (vec3(0.56, 0.68, 1.0) * uMoonK * 0.5 + SUN * uSun.w * 0.9) * (exp(-max(sdm, 0.) * 2.4) * (1.25 - dens));     // and the light that comes through the heart, on the cloud round it
  lit += vec3(0.50, 0.62, 1.0) * (uFlash.z * (0.25 + 2.2 * pow(max(dot(az, uFlash.xy), 0.), 5.)) * (1.2 - 0.6 * dens));
  vec3 body = mix(uMid * 1.1, mix(uZen, uMid, 0.35) * 1.3, deepc) + uHor * (0.10 * exp(-d.y * 5.));
  return vec4(body + lit, dens * 0.97);
}
vec3 sky(vec3 d, float blur, float ap, bool whole){
  vec3 c = skyBase(d); float gap; vec4 cl = clouds(d, blur, ap, gap); float e = ap + blur;
  if (uMoonK > 0.004) { float ma = acos(clamp(dot(d, uMoonC), -1., 1.)); c += vec3(0.95, 0.97, 1.0) * (uMoonK * (1.5 * (1. - smoothstep(0.027 - e, 0.027 + e, ma)) + 0.22 * exp(-ma * ma * 110.) + 0.035 * exp(-ma * 7.))); }
  if (uSun.w > 0.004) { float sa = acos(clamp(dot(d, uSun.xyz), -1., 1.)); c += SUN * (uSun.w * (2.6 * (1. - smoothstep(0.040 - e, 0.040 + e, sa)) + 0.55 * exp(-sa * sa * 60.) + 0.14 * exp(-sa * 5.))); }
  if (whole && uNight > 0.01 && cl.a < 0.98) c += vec3(0.80, 0.86, 1.0) * (stars(d, ap) * uNight * (1. - cl.a) * smoothstep(0., 0.07, d.y));
  c = mix(c, cl.rgb, cl.a);
  if (uSky2.y * uSun.w > 0.004) {                                            // summer: the sun's beams, turning slowly
    vec3 rx = normalize(cross(vec3(0., 1., 0.), uSun.xyz)), ry = cross(uSun.xyz, rx);
    float an = atan(dot(d, ry), dot(d, rx)), sa = acos(clamp(dot(d, uSun.xyz), -1., 1.));
    float rr = 0.6 * pow(0.5 + 0.5 * sin(an * 7. + uTime * 0.11), 4.) + 0.4 * pow(0.5 + 0.5 * sin(an * 13. - uTime * 0.07 + 1.3), 6.);
    c += SUN * (uSky2.y * uSun.w * rr * 0.55 * exp(-sa * 3.0) * smoothstep(0.03, 0.10, sa));
  }
  if (uSky2.x > 0.004 && whole) {                                            // after the snow, a rainbow over the house
    float tt = (acos(clamp(dot(d, vec3(0., -0.06, 0.9982)), -1., 1.)) - 0.285) / 0.052;
    if (tt > 0. && tt < 1.) { float hh = 0.78 * (1. - tt); c += clamp(abs(mod(hh * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.) * (uSky2.x * 0.40 * smoothstep(0., 0.22, tt) * smoothstep(1., 0.78, tt) * smoothstep(0.0, 0.07, d.y)); }
  }
  return hills(c, d, ap + blur);
}

// ----- the ground
vec3 pebbles(vec2 p, float fp){
  vec4 a = textureLod(uMarble, p * 4.7, log2(max(fp * 1203., 1.)));
  vec4 b = textureLod(uMarble, p * 0.37 + 0.31, log2(max(fp * 95., 1.)));
  vec3 c = mix(vec3(0.22, 0.21, 0.20), vec3(0.46, 0.42, 0.37), b.r) * (0.80 + 0.40 * a.r);
  c = mix(c, vec3(0.44, 0.27, 0.18), smoothstep(0.60, 0.80, b.a) * 0.5);
  return c * (1. - 0.6 * smoothstep(0.80, 0.97, a.g));
}
vec3 sand(vec2 p, float e, float fp){ // pale, a little darker in drifts, marked in lines by the water that has gone back from it
  float n1 = textureLod(uMarble, p * 0.13, log2(max(fp * 33., 1.))).r; vec4 m = textureLod(uMarble, p * 1.9 + 0.2, log2(max(fp * 486., 1.)));
  return mix(vec3(0.50, 0.41, 0.30), vec3(0.70, 0.60, 0.45), n1) * (0.86 + 0.28 * m.b) * (0.95 + 0.05 * sin(e * 30. + m.a * 7.) * (1. - smoothstep(0.004, 0.03, fp)));
}
vec3 lamps(vec2 p){ // the warm light that falls at a place: the lanterns, the two lights, the house
  vec3 l = vec3(0.);
  for (int i = 0; i < 6; i++) { if (i >= uLamps) break; vec2 dv = p - uLamp[i].xy; l += LAMP * (uLamp[i].z * 2.3 / (1. + dot(dv, dv) * 1.1)); }
  vec2 db = p - uBoatL.xz, d2 = p - uBoatL2.xz, dh = p - uHome.xy;
  return l + GOLD * (uBoatL.w * 1.5 / (1. + dot(db, db) * 1.5)) + ROSE * (uBoatL2.w * 1.5 / (1. + dot(d2, d2) * 1.5)) + LAMP * (uHome.z * 2.6 / (1. + dot(dh, dh) * 0.22));
}
vec3 landCol(vec3 P, vec3 d, float e, float ew, float fp){
  float n1 = textureLod(uMarble, P.xz * 0.11, log2(max(fp * 28., 1.))).r;
  vec4 m2 = textureLod(uMarble, P.xz * 0.83 + 0.4, log2(max(fp * 212., 1.)));
  vec3 g = mix(vec3(0.016, 0.060, 0.030), vec3(0.060, 0.135, 0.045), n1) * (0.6 + 0.8 * m2.b) * (0.8 + 0.4 * m2.a);
  float dH = length(P.xz - vec2(0., HZ)) + (m2.r - .5) * 2.5, back = smoothstep(uSeas.z - 3., uSeas.z, dH);      // 'back': 1 where the snow still lies as the spring comes out from the house
  g = mix(g, vec3(0.17, 0.095, 0.026) * (0.6 + 0.8 * m2.b), smoothstep(0., 1., (uFall.x - P.x + (m2.a - .5) * 3.) / 4.) * uFall.y * (0.45 + 0.4 * m2.a));                        // in autumn the grass goes the colour of straw
  float gk = smoothstep(3.4 + 2.2 * n1, 5.0 + 2.6 * n1, e);                                                      // where the beach gives way to grass
  vec2 q = P.xz * 11., c = floor(q), h = hash22(c);
  float sp = step(h.x, 0.10 + 0.24 * uSeas.y * (1. - back)) * gk * (1. - smoothstep(0.13, 0.2, length(fract(q) - 0.25 - 0.5 * hash22(c + 7.3)))) * (1. - smoothstep(0.003, 0.010, fp));
  g = mix(g, mix(vec3(0.62, 0.60, 0.52), vec3(0.62, 0.30, 0.36), step(0.55, h.y)), sp);
  float pk = (1. - smoothstep(0.40, 0.62, abs(P.x - pathX(P.z)) + (n1 - .5) * 0.25)) * (1. - smoothstep(HZ - 0.5, HZ + 0.1, P.z));     // the path
  g = mix(g, mix(sand(P.xz, e, fp) * 1.08, pebbles(P.xz * 0.6, fp) * 1.5, 0.22), pk * gk);
  float wet = clamp(1. - smoothstep(0.0, 0.5, ew) + 0.6 * (1. - smoothstep(0.25, 0.75, e)), 0., 1.);
  vec3 s = sand(P.xz, e, fp) * mix(1., 0.52, wet);
  vec3 alb = mix(s, g, gk);
  float sn = smoothstep(m2.b * 0.6, m2.b * 0.6 + 0.4, uSeas.x * back) * smoothstep(0.9, 2.4, e) * (1. - 0.7 * pk * gk);         // snow: it comes and goes in patches, and never lies where the sea reaches
  alb = mix(alb, vec3(0.50, 0.55, 0.66) * (0.9 + 0.2 * m2.a), sn);
  float edge = (dH - uSeas.z) / 1.4;
  vec3 col = alb * (uAmbG + lamps(P.xz) + vec3(0.9, 1.0, 1.3) * uFlash.z + vec3(1.0, 0.78, 0.42) * (uSeas.w * 0.9 * exp(-edge * edge)));      // and a warm light runs along the edge of the thaw
  if (wet > 0.01) { vec3 r = reflect(d, vec3(0., 1., 0.)); col = mix(col, sky(normalize(r), 0.02, uAngPx, false), wet * 0.34 * (0.25 + 0.75 * pow(1. - max(-d.y, 0.), 4.))); }     // wet sand holds the sky
  return mix(col, (uAmbG * 1.5 + 0.03) * vec3(0.9, 0.95, 1.0), (1. - smoothstep(0., 0.09, ew)) * 0.7);      // and the white edge of the water as it comes up
}

// ----- the water
vec2 ringSlope(vec2 p){
  vec2 s = vec2(0.);
  for (int i = 0; i < 8; i++) {
    if (i >= uRings) break;
    vec4 R = uRing[i]; vec2 dv = p - R.xy; float r = length(dv), g = (r - 0.12 - 1.05 * R.z) / (0.10 + 0.06 * R.z);
    if (abs(g) < 3.) s += dv / max(r, 1e-3) * (R.w * exp(-g * g) * sin(g * 2.6) * exp(-R.z * 0.85));
  }
  return s;
}
vec2 wakeSlope(vec2 p, out float churn){
  vec2 dv = p - uBoat.xy, f = uBoat.zw, rt = vec2(f.y, -f.x);
  float s = -dot(dv, f), u = dot(dv, rt); churn = 0.;
  if (s < -0.5 || s > 7. || abs(u) > 3.6) return vec2(0.);
  float k = uBoatV * smoothstep(-0.45, 0.1, s) * exp(-s * 0.9) * 0.6;
  float a = abs(u) - 0.5 - 0.34 * (s + 0.3), w = 0.045 + 0.03 * s, arm = -(a / w) * exp(-a * a / (w * w));
  churn = k * exp(-u * u / 0.2) * exp(-s * 0.9) * 0.6;
  return (rt * sign(u) * 0.9 - f * 0.3) * (arm * k);
}
vec3 waterCol(vec3 P, vec3 d, float e, float fp, float dist, out vec4 mir){
  vec2 sp = P.xz; float off = smoothstep(2., 24., -e), far = smoothstep(3., 18., dist);
  float l1 = log2(max(fp * RS1 * 256., 1.)), l2 = log2(max(fp * RS2 * 256., 1.));
  vec2 s = (textureLod(uRip, sp * RS1 - vec2(0.02, 0.2) * uTime, l1).rg - .5) + (textureLod(uRip, ROT * (sp * RS2 - vec2(0., 0.7) * uTime), l2).rg - .5) * ROT * 0.55;
  s *= uAmb * mix(1., 0.5, far) * (0.7 + 0.5 * off);
  s.y += 0.04 * sin(P.z * 0.8 - uTime * 0.9 + 0.6 * sin(P.x * 0.23)) * (0.3 + 0.7 * off);       // the swell that is left of the storm, going in to land
  float churn; s += ringSlope(P.xz) + wakeSlope(P.xz, churn);
  vec3 n = normalize(vec3(-s.x, 1., -s.y));
  vec3 r = reflect(d, n); r.y = abs(r.y) + 0.003; r = normalize(r);
  float F = clamp(0.03 + 1.05 * pow(1. - max(dot(-d, n), 0.), 5.), 0., 1.);
  vec3 rs = sky(r, 0.004 + 0.02 * far, uAngPx, false);
  vec3 body = uDeep;
  if (far < 1. && uLean < .5) {                                                 // under it: sand, where the water is shallow enough to see to
    float dep = 0.03 + min(-e * 0.10, 1.5);
    vec3 tr = refract(d, n, 0.75); float path = dep / max(-tr.y, 0.25); vec2 bp = P.xz + tr.xz * path;
    float c1 = textureLod(uRip, bp * 0.62 - vec2(0., uTime * 0.24), l1 + 1.).r, c2 = textureLod(uRip, ROT * bp * 0.8 + vec2(uTime * 0.06, -uTime * 0.29), l1 + 1.).g;
    float caus = pow(max(1. - abs(c1 - c2) * 7., 0.), 2.);
    vec3 lw = lamps(bp), lit = uAmbG * 0.42 + 0.03 + (uAmbG * 0.42 + lw * 0.45) * (0.4 + 1.15 * caus);
    vec3 bed = sand(bp, e, fp); float gh = 0., gs = 0.;
    vec2 hq = bp * 1.45, hc = floor(hq), hh = hash22(hc + 3.1);
    if (hh.x < 0.36 && fp < 0.05) {                                             // hearts of gold lying in it
      float an = (hh.y - .5) * 1.6, hs = 0.075 + 0.05 * fract(hh.x * 7.3); vec2 hl = (fract(hq) - 0.3 - 0.4 * hash22(hc + 9.7)) / hs;
      hl = vec2(cos(an) * hl.x - sin(an) * hl.y, sin(an) * hl.x + cos(an) * hl.y);
      if (max(abs(hl.x), abs(hl.y)) < 1.4) { gs = sdH(hl); gh = (1. - smoothstep(-0.05, 0.05, gs)) * (1. - smoothstep(0.02, 0.05, fp)); }
    }
    vec3 under = bed * lit * vec3(0.60, 0.95, 1.0);
    under = mix(under, vec3(1.0, 0.72, 0.26) * ((0.16 + 0.5 * uAmbG.g + 0.5 * dot(lw, vec3(0.33))) * (0.55 + 0.6 * smoothstep(-0.7, -0.05, gs)) * (0.8 + 0.5 * caus)), gh);
    vec2 pf = P.xz + tr.xz * (path * 0.45);
    for (int i = 0; i < 5; i++) {                                               // and the fish, between the sand and the eye
      if (i >= uFishN) break;
      vec4 Fh = uFish[i]; vec2 dv = pf - Fh.xy; if (dot(dv, dv) > 0.09) continue;
      vec2 hd = vec2(sin(Fh.z), cos(Fh.z)); float u = dot(dv, hd), v = dot(dv, vec2(hd.y, -hd.x));
      v -= 0.028 * sin(uTime * 7. + Fh.w * 5. - u * 10.) * smoothstep(0.08, -0.24, u);
      float wb = 0.036 * sqrt(max(1. - u * u / 0.0196, 0.)) * (0.5 + 0.5 * smoothstep(-0.14, 0.06, u));
      float w = max(wb, 0.042 * smoothstep(-0.11, -0.235, u) * step(-0.24, u));
      float m = (1. - smoothstep(-0.004, 0.010, abs(v) - w)) * step(u, 0.14) * step(-0.24, u);
      vec3 fc = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.95, 0.88), smoothstep(0.42, 0.58, fract(Fh.w * 3.7) * 0.5 + 0.5 * sin(u * 15. + Fh.w * 9. + v * 30.) * 0.5 + 0.25));
      under = mix(under, fc * (uAmbG * 0.5 + 0.06 + lw * 0.6), m * 0.92);
    }
    body = mix(body, mix(uDeep, under, exp(-path * 0.62)), 1. - far);
  }
  vec3 c = mix(body, rs, F);
  vec3 L = uBoatL.xyz - P, L2 = uBoatL2.xyz - P; float dl = length(L), d2 = length(L2);
  c += GOLD * (uBoatL.w * (6. * pow(max(dot(r, L / dl), 0.), 60.) + 0.05) / (1. + dl * dl * 0.9)) + ROSE * (uBoatL2.w * (6. * pow(max(dot(r, L2 / d2), 0.), 60.) + 0.05) / (1. + d2 * d2 * 0.9));
  c += SUN * (uSun.w * 2.2 * pow(max(dot(r, uSun.xyz), 0.), 320.));             // the sun's way across the water
  float fn = textureLod(uMarble, sp * vec2(0.45, 1.3) + vec2(0., uTime * 0.12), l1).r;
  float lines = smoothstep(0.84, 1.0, sin(-e * 1.5 + uTime * 1.25 + fn * 5.)) * exp(e * 0.4) * (0.3 + 1.0 * fn);      // the low waves that break going in, line after line
  float fm = clamp(lines + churn * (0.4 + fn) + (1. - smoothstep(0., 0.14, -e)) * 0.8, 0., 1.);
  c = mix(c, (uAmbG * 1.5 + 0.03) * vec3(0.9, 0.95, 1.0), fm * 0.8);
  mir = vec4(vec2(s.x, s.y * 2.2) * (0.24 / (1. + 0.25 * dist)), clamp(F * 1.5 + 0.30, 0., 1.) * (1. - fm), 0.);
  return c;
}

void main(){
  vec3 d = normalize(uCF + vNdc.x * uTan.x * uCR + vNdc.y * uTan.y * uCU);
  float ap = uAngPx, sk = smoothstep(-ap, ap, d.y); vec3 col = vec3(0.); vec4 mir = vec4(0.);
  if (sk > 0.) col = sky(normalize(vec3(d.x, max(d.y, 1e-4), d.z)), 0., ap, true);
  if (sk < 1.) {
    vec3 g = d; g.y = min(g.y, -ap * 0.5);
    float t = min(uCam.y / -g.y, 600.); vec3 P = uCam + g * t;
    float fp = t * ap / max(-g.y, 0.03);
    float sl = dzsS(P.x), inv = inversesqrt(1. + sl * sl), e = (P.z - zsS(P.x)) * inv;
    float ew = e - (0.26 * (0.5 + 0.5 * sin(uTime * 0.8 + P.x * 0.22)) + 0.05 * sin(uTime * 1.7 + P.x * 0.9));      // the water's edge, as it comes up the sand and goes back
    vec2 v = normalize(g.xz), ge = vec2(-sl, 1.) * inv;
    float w = clamp(length(vec2(dot(ge, vec2(v.y, -v.x)) * t * ap, dot(ge, v) * fp)) * 0.8, 1e-4, 0.6), wk = smoothstep(-w, w, ew);
    vec3 gc = vec3(0.);
    if (wk < 1.) { vec4 m; gc = waterCol(P, g, min(ew, 0.), fp, t, m); mir = m * (1. - wk) * (1. - sk); }
    if (wk > 0.) gc = mix(gc, landCol(P, g, e, max(ew, 0.), fp), wk);
    gc = mix(gc, skyBase(normalize(vec3(g.x, 0.012, g.z))), 1. - exp(-pow(t / uFogD, 1.35)));
    col = mix(gc, col, sk);
  }
  col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14);
  if (mir.z > 0.) { vec4 m = texture(uRefl, vUv + mir.xy); col = col * (1. - m.a * mir.z) + m.rgb * mir.z; }
  col += (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 255.;
  o = vec4(col, 1.);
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

  // ---------- the small pictures, all on one sheet: the house, orange trees and strawberry plants (each twice over, and each in
  // two layers, leaves and fruit), a lantern on its post and the same lantern lit, reeds, stones, and the lights: a
  // glow, a flame, a glint, a small heart, a paper lotus.
  const ATW = 2048, ATH = 1024, OX = 1640, OY = 716, TW = 448, TH = 512, CW = 384, CH = 288;
  const rect = (x, y, w, h) => [x / ATW, 1 - (y + h) / ATH, (x + w) / ATW, 1 - y / ATH];
  const R_GLOW = rect(OX, OY, 128, 128), R_FLAME = rect(OX + 132, OY, 48, 96), R_SPARK = rect(OX + 220, OY, 64, 64), R_LOTUS = rect(OX, OY + 132, 192, 160), R_HEART = rect(OX + 292, OY + 2, 100, 100);
  const R_TREE = [[rect(16, 16, TW, TH), rect(480, 16, TW, TH)], [rect(944, 16, TW, TH), rect(1408, 16, TW, TH)]];
  const R_CLUMP = [[rect(16, 544, CW, CH), rect(416, 544, CW, CH)], [rect(816, 544, CW, CH), rect(1216, 544, CW, CH)]];
  const LW = 96, LH = 160, RW_ = 160, RH_ = 160;
  const R_WING = [rect(880, 848, 128, 160), rect(1024, 848, 128, 160)], R_BODY = rect(1168, 848, 32, 112);
  const R_HOME = rect(1216, 848, 224, 160), R_WIN = rect(1456, 848, 56, 56), R_DOOR = rect(1528, 848, 64, 84), R_GLOWD = rect(OX, OY + 64, 128, 64);
  const R_SNOW = rect(1608, 548, 224, 160), R_ORANGE = rect(1840, 548, 64, 64), R_BERRY = rect(1908, 548, 48, 64), R_SNOWMAN = rect(1960, 548, 80, 156), R_SCARF = rect(1840, 620, 64, 40);
  const R_LAMP = rect(16, 848, LW, LH), R_LAMPLIT = rect(128, 848, LW, LH), R_REED = [rect(240, 848, RW_, RH_), rect(416, 848, RW_, RH_)], R_ROCK = [rect(592, 868, 128, 96), rect(736, 868, 128, 96)];

  const barrel = function (g) { g.beginPath(); g.moveTo(22, 40); g.bezierCurveTo(11, 48, 11, 76, 22, 84); g.lineTo(46, 84); g.bezierCurveTo(57, 76, 57, 48, 46, 40); g.closePath(); };
  function paintLamp(g) { // a post with a bent arm, and a paper lantern hanging from it, dark
    g.lineCap = "round";
    let gr = g.createLinearGradient(64, 0, 76, 0); gr.addColorStop(0, "rgb(26,20,30)"); gr.addColorStop(1, "rgb(92,72,74)");
    g.strokeStyle = gr; g.lineWidth = 5; g.beginPath(); g.moveTo(70, 158); g.lineTo(70, 36); g.quadraticCurveTo(70, 12, 52, 12); g.quadraticCurveTo(36, 12, 34, 22); g.stroke();
    g.strokeStyle = "rgb(58,46,54)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(34, 20); g.lineTo(34, 38); g.moveTo(34, 88); g.lineTo(34, 102); g.stroke();
    gr = g.createLinearGradient(12, 0, 56, 0); gr.addColorStop(0, "rgb(44,34,52)"); gr.addColorStop(0.6, "rgb(92,70,80)"); gr.addColorStop(1, "rgb(60,46,60)");
    g.fillStyle = gr; barrel(g); g.fill();
    g.strokeStyle = "rgba(16,10,22,.45)"; g.lineWidth = 1; for (const y of [51, 62, 73]) { g.beginPath(); g.moveTo(14, y); g.quadraticCurveTo(34, y + 3, 54, y); g.stroke(); }
    g.fillStyle = "rgb(34,26,36)"; g.fillRect(24, 36, 20, 5); g.fillRect(25, 83, 18, 5);
    g.fillStyle = "rgb(150,60,70)"; g.beginPath(); g.arc(34, 104, 2.6, 0, TAU); g.fill();
  }
  function paintLampLit(g) { // the same lantern with a light in it: only the paper, and the heart cut in its side
    const gr = g.createRadialGradient(34, 64, 2, 34, 62, 26); gr.addColorStop(0, "rgb(255,246,214)"); gr.addColorStop(0.45, "rgb(255,200,110)"); gr.addColorStop(1, "rgb(232,112,48)");
    g.fillStyle = gr; barrel(g); g.fill();
    g.strokeStyle = "rgba(170,70,30,.32)"; g.lineWidth = 1; for (const y of [51, 62, 73]) { g.beginPath(); g.moveTo(14, y); g.quadraticCurveTo(34, y + 3, 54, y); g.stroke(); }
    g.save(); g.translate(34, 71); g.scale(0.19, 0.19); g.fillStyle = "rgba(255,255,244,.95)"; g.shadowColor = "rgba(255,255,230,.9)"; g.shadowBlur = 4;
    g.beginPath(); g.moveTo(0, 0);
    for (const s of SEG) g.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]);
    for (let i = SEG.length - 1; i >= 0; i--) { const s = SEG[i]; g.bezierCurveTo(-s[2][0], s[2][1], -s[1][0], s[1][1], -s[0][0], s[0][1]); }
    g.closePath(); g.fill(); g.restore();
  }
  function paintReed(g, sv) { // reeds at the water's edge, and a few cattails among them
    const R = prng(sv); g.lineCap = "round";
    for (let k = 0; k < 17; k++) {
      const a = (-0.5 + k / 16) * 1.25 + (R() - 0.5) * 0.2, L = 78 + 72 * R(), x0 = 80 + (R() - 0.5) * 30;
      g.strokeStyle = ramp(LEAF, 0.22 + 0.5 * R()); g.lineWidth = 1.8 + 2.2 * R();
      g.beginPath(); g.moveTo(x0, 159); g.quadraticCurveTo(x0 + Math.sin(a) * L * 0.25, 159 - L * 0.7, x0 + Math.sin(a) * L * 0.8, 159 - Math.cos(a) * L); g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const x = 80 + (k - 1) * 24 + (R() - 0.5) * 10, top = 16 + 34 * R(), lean = (R() - 0.5) * 12;
      g.strokeStyle = "rgb(70,104,58)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 159); g.quadraticCurveTo(x + lean * 0.3, 90, x + lean, top); g.stroke();
      const gr = g.createLinearGradient(x + lean - 5, 0, x + lean + 5, 0); gr.addColorStop(0, "rgb(50,30,22)"); gr.addColorStop(0.6, "rgb(120,78,48)"); gr.addColorStop(1, "rgb(70,44,30)");
      g.fillStyle = gr; g.beginPath(); g.ellipse(x + lean, top + 16, 4.6, 14, lean * 0.01, 0, TAU); g.fill();
    }
  }
  function paintRock(g, sv) { // a stone standing out of the water
    const R = prng(sv), pts = [];
    for (let k = 0; k <= 10; k++) { const a = Math.PI * (k / 10); pts.push([64 + Math.cos(a) * 56 * (0.82 + 0.2 * R()), 92 - Math.sin(a) * 70 * (0.72 + 0.28 * R())]); }
    const gr = g.createLinearGradient(30, 20, 90, 96); gr.addColorStop(0, "rgb(138,136,150)"); gr.addColorStop(0.5, "rgb(78,76,92)"); gr.addColorStop(1, "rgb(30,30,44)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(pts[0][0], 96); g.lineTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) { const m = [(pts[k - 1][0] + pts[k][0]) / 2, (pts[k - 1][1] + pts[k][1]) / 2]; g.quadraticCurveTo(pts[k - 1][0], pts[k - 1][1], m[0], m[1]); }
    g.lineTo(pts[10][0], 96); g.closePath(); g.fill();
    g.save(); g.clip();
    g.fillStyle = "rgba(210,214,236,.22)"; g.beginPath(); g.ellipse(50, 40, 30, 12, -0.5, 0, TAU); g.fill();
    g.fillStyle = "rgba(60,110,60,.35)"; g.beginPath(); g.ellipse(84, 84, 30, 10, 0.2, 0, TAU); g.fill();
    g.restore();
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
  const HOME_W = 224, HOME_H = 160, HOME_G = 150;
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
  function paintSnow(g) { // what a night of snow leaves on it: on the roof, the chimney, the sills and the step
    const G = HOME_G; let gr = g.createLinearGradient(0, 24, 0, 96); gr.addColorStop(0, "rgb(255,255,255)"); gr.addColorStop(0.6, "rgb(232,238,252)"); gr.addColorStop(1, "rgb(196,208,238)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(12, 93); g.quadraticCurveTo(40, 62, 59, 28); g.quadraticCurveTo(112, 21, 165, 28); g.quadraticCurveTo(184, 62, 212, 93);
    for (let k = 0; k < 10; k++) { const x1 = 212 - (k + 1) * 20, xm = 212 - (k + 0.5) * 20; g.quadraticCurveTo(xm, 94 + (k % 2 ? 4 : 7.5), x1, 92.5); }
    g.closePath(); g.fill(); g.save(); g.clip();
    g.strokeStyle = "rgba(128,150,206,.3)"; g.lineWidth = 1.2;
    for (let k = 1; k < 4; k++) { const y = 31 + k * 15; g.beginPath(); g.moveTo(0, y + 3); g.quadraticCurveTo(112, y - 2, 224, y + 3); g.stroke(); }
    g.restore();
    g.fillStyle = "rgb(250,252,255)"; g.beginPath(); g.ellipse(145, 8.5, 12.5, 3.8, 0, 0, TAU); g.fill();
    for (const x of [56, 144]) { g.beginPath(); g.ellipse(x + 12, 132, 17, 2.6, 0, 0, TAU); g.fill(); }
    g.beginPath(); g.ellipse(112, G - 2.6, 18.5, 2.6, 0, 0, TAU); g.fill();
  }
  function paintOrange(g) { // one orange by itself, as it hangs on the tree
    const r = 27, gr = g.createRadialGradient(32 + r * 0.32, 35 - r * 0.36, r * 0.08, 32, 35, r);
    gr.addColorStop(0, "rgb(255,228,146)"); gr.addColorStop(0.28, "rgb(255,172,50)"); gr.addColorStop(0.72, "rgb(240,122,16)"); gr.addColorStop(1, "rgb(170,68,8)");
    g.fillStyle = gr; g.beginPath(); g.arc(32, 35, r, 0, TAU); g.fill();
    g.fillStyle = "rgba(120,60,10,.5)"; g.beginPath(); g.arc(30, 17, 2.4, 0, TAU); g.fill();
    leafShape(g, 22, 9, -0.45, 26, 6.5, "rgb(40,104,52)", "rgba(210,230,150,.25)"); leafShape(g, 44, 11, 0.6, 22, 5.5, "rgb(22,74,44)", null);
  }
  function paintSnowman(g) { // someone made of snow: two of them stand by the path while the snow lasts
    const ball = function (x, y, r) { const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gr.addColorStop(0, "rgb(255,255,255)"); gr.addColorStop(0.6, "rgb(226,234,250)"); gr.addColorStop(1, "rgb(160,176,216)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    g.strokeStyle = "rgb(70,48,36)"; g.lineWidth = 2.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(22, 96); g.lineTo(4, 74); g.moveTo(9, 80); g.lineTo(3, 84); g.moveTo(58, 96); g.lineTo(76, 76); g.moveTo(71, 82); g.lineTo(77, 86); g.stroke();
    ball(40, 118, 34); ball(40, 60, 23);
    g.fillStyle = "rgb(30,26,40)"; for (const e of [[32, 54], [48, 54]]) { g.beginPath(); g.arc(e[0], e[1], 2.6, 0, TAU); g.fill(); }
    for (let k = 0; k < 5; k++) { const a = (-0.6 + 0.3 * k); g.beginPath(); g.arc(40 + Math.sin(a) * 11, 66 + Math.cos(a) * 6 - 1, 1.4, 0, TAU); g.fill(); }
    g.fillStyle = "rgb(255,138,40)"; g.beginPath(); g.moveTo(39, 58); g.lineTo(56, 62); g.lineTo(39, 64); g.closePath(); g.fill();
    g.fillStyle = "rgb(236,70,92)"; for (const y of [104, 122]) { g.save(); g.translate(40, y + 6); g.scale(0.085, 0.085); g.beginPath(); g.moveTo(0, 0); for (const s of SEG) g.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]); for (let i = SEG.length - 1; i >= 0; i--) { const s = SEG[i]; g.bezierCurveTo(-s[2][0], s[2][1], -s[1][0], s[1][1], -s[0][0], s[0][1]); } g.closePath(); g.fill(); g.restore(); }
  }
  function paintScarf(g) { // white, so that each can be given its own colour
    g.fillStyle = "rgb(255,255,255)"; g.beginPath(); g.roundRect(5, 4, 54, 12, 6); g.fill(); g.beginPath(); g.roundRect(40, 10, 12, 27, 4); g.fill();
    g.fillStyle = "rgba(0,0,0,.16)"; g.fillRect(40, 15, 12, 2.5); for (let k = 0; k < 3; k++) g.fillRect(42 + k * 3.6, 32, 1.4, 5);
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
    into(16, 848, LW, LH, () => paintLamp(g)); into(128, 848, LW, LH, () => paintLampLit(g));
    into(240, 848, RW_, RH_, () => paintReed(g, 71)); into(416, 848, RW_, RH_, () => paintReed(g, 93));
    into(880, 848, 128, 160, () => paintWing(g, 0)); into(1024, 848, 128, 160, () => paintWing(g, 1)); into(1168, 848, 32, 112, () => paintBody(g));
    into(1216, 848, 224, 160, () => paintHome(g)); into(1456, 848, 56, 56, () => paintWin(g)); into(1528, 848, 64, 84, () => paintDoor(g)); into(1608, 548, 224, 160, () => paintSnow(g));
    into(1840, 548, 64, 64, () => paintOrange(g)); into(1908, 548, 48, 64, () => berry(g, 24, 3, 53, 0)); into(1960, 548, 80, 156, () => paintSnowman(g)); into(1840, 620, 64, 40, () => paintScarf(g));
    into(592, 868, 128, 96, () => paintRock(g, 7)); into(736, 868, 128, 96, () => paintRock(g, 19));
    g.translate(OX, OY);
    let gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.12, 0.68], [0.3, 0.3], [0.55, 0.1], [0.8, 0.025], [1, 0]].forEach(s => gr.addColorStop(s[0], "rgba(255,255,255," + s[1] + ")"));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.save(); g.translate(156, 0);                                             // a flame
    gr = g.createRadialGradient(0, 68, 2, 0, 60, 34);
    gr.addColorStop(0, "rgba(255,253,240,1)"); gr.addColorStop(0.35, "rgba(255,232,160,.96)"); gr.addColorStop(0.75, "rgba(255,170,70,.55)"); gr.addColorStop(1, "rgba(255,120,40,0)");
    g.fillStyle = gr; g.shadowColor = "rgba(255,170,70,.7)"; g.shadowBlur = 5;
    g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(3, 28, 15, 46, 15, 66); g.bezierCurveTo(15, 79, 8, 87, 0, 87); g.bezierCurveTo(-8, 87, -15, 79, -15, 66); g.bezierCurveTo(-15, 46, -3, 28, 0, 8); g.fill();
    g.restore();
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
    g.save(); g.translate(96, 232);                                            // the lotus of paper that carried a light on the pool: petals behind, a glow in its cup, petals in front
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

  // ---------- the programs, and the pictures that never change
  const P_SDF = program(VS_FULL, FS_SDF, ["aP"]), P_SPR = program(VS_SPR, FS_SPR, ["aQ", "iP", "iUV", "iC", "iR"]), P_BOAT = program(VS_BOAT, FS_BOAT, ["aP", "aC"]), P_SCENE = program(VS_FULL, FS_SCENE, ["aP"]);
  const ptsData = new Float32Array(HALF.length * 4); HALF.forEach((p, i) => { ptsData[i * 4] = p[0]; ptsData[i * 4 + 1] = p[1]; });
  tex(U_PTS, HALF.length, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, ptsData, { nearest: true });
  const SDN = 512, sdfTex = tex(U_SDF, SDN, SDN, gl.R16F, gl.RED, gl.HALF_FLOAT, null, {});
  { const f = target(sdfTex); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, SDN, SDN); gl.disable(gl.BLEND); gl.useProgram(P_SDF.p); gl.uniform1i(P_SDF.u("uPts"), U_PTS); gl.uniform1i(P_SDF.u("uN"), HALF.length); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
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

  // ---------- where the eye is, and how the world falls on the screen. The world is measured in eye-heights: the
  // ground and the water are the plane y = 0, the eye about 1 above it.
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

  // ---------- small pictures set into the scene, and their images in the water. Three lists: what stands beyond the
  // boat, what is nearer than it (and every small light), and what the water mirrors.
  const MAXS = 1500, SPF = 16, sprA = new Float32Array(MAXS * SPF), sprB = new Float32Array(MAXS * SPF), sprM = new Float32Array(MAXS * SPF), sprOne = new Float32Array(SPF);
  let nA = 0, nB = 0, nM = 0, nearer = false, leafy = 0;       // 'leafy': set while what is being put down has leaves, which the season changes
  function put(buf, n, cx, cy, hh, asp, rc, col, a, rot, add, flip, fog) { // a negative 'asp' turns the picture over, left to right
    const o = n * SPF;
    buf[o] = cx; buf[o + 1] = cy; buf[o + 2] = (hh * asp * H) / W; buf[o + 3] = hh;
    buf[o + 4] = rc[0]; buf[o + 5] = flip ? rc[3] : rc[1]; buf[o + 6] = rc[2]; buf[o + 7] = flip ? rc[1] : rc[3];
    buf[o + 8] = col[0]; buf[o + 9] = col[1]; buf[o + 10] = col[2]; buf[o + 11] = a; buf[o + 12] = rot; buf[o + 13] = add; buf[o + 14] = fog || 0; buf[o + 15] = leafy;
  }
  const emit = function (cx, cy, hh, asp, rc, col, a, rot, add, fog) { if (nearer) { if (nB < MAXS) put(sprB, nB++, cx, cy, hh, asp, rc, col, a, rot, add, false, fog); } else if (nA < MAXS) put(sprA, nA++, cx, cy, hh, asp, rc, col, a, rot, add, false, fog); };
  // a picture floating at a place in the world: 'size' is its height there; 'mir' how strongly the water shows it
  function thing(x, y, z, size, asp, rc, col, a, rot, add, mir, fog) {
    const p = project(x, y, z); if (p[2] < 0.12) return;
    const hh = Math.max(size / 2 / (p[2] * TY), add ? 1.6 / H : 0);
    a *= smooth(0.3, 1.3, p[2]);                     // nothing is let swell up right in front of the eye
    emit(p[0], p[1], hh, asp, rc, col, a, rot, add, fog || 0);
    if (mir > 0 && nM < MAXS) { const m = project(x, -y, z); if (m[2] > 0.12) put(sprM, nM++, m[0], m[1], hh, asp, rc, col, a * mir, -rot, add, true, fog || 0); }
  }
  // a picture standing on the ground: it is drawn from its foot at (x, y, z) and leans by 'rot' about that foot
  function stand(x, y, z, size, asp, rc, col, a, rot, fog, mir) {
    const p = project(x, y, z); if (p[2] < 0.12) return;
    const hh = size / 2 / (p[2] * TY), sx = (-Math.sin(rot) * hh * H) / W, sy = Math.cos(rot) * hh;
    emit(p[0] + sx, p[1] + sy, hh, asp, rc, col, a, rot, 0, fog);
    if (mir > 0 && nM < MAXS) { const m = project(x, -y, z); put(sprM, nM++, m[0] + sx, m[1] - sy, hh, asp, rc, [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5], a * mir, -rot, 0, true, fog); }
  }
  const WARM = [1, 0.72, 0.38], WHITE = [1, 1, 1], GOLDEN = [1, 0.76, 0.36], ROSE = [1, 0.5, 0.56], BLACK = [0, 0, 0], HEARTH = [1, 0.70, 0.36];

  // ---------- time, and the story: the two boats come in to land; their lights go up the path; the house.
  let t = 0, dead = false, raf = 0, last = 0, landT = 0, homeT = 0, ended = false, dawn = 0.12, moonK = 1, sunK = 0, yearT = 0, yr = -1, ph = 0, writeT = 0;
  const Z_LAND = Z_SHORE - 0.3, HOME_SIZE = 2.5, EYE = 1.1, BACK = 3.2, VIEW = 62, T_LEAVE = 1.4, T_RISE = 1.7, T_WALK = 10.5, HOME_DUR = 2.6, HOME_ON = [0.3, 0.95, 1.6];
  const rings = [], hearts = [], sparks = [];
  function ring(x, z, amp) { rings.push([x, z, t, amp]); if (rings.length > 8) rings.shift(); }
  const heartUp = function (x, y, z, size, kind, n) { for (let k = 0; k < (n || 1); k++) hearts.push([x + (rnd() - 0.5) * 0.1, y, z, (rnd() - 0.5) * 0.12, 0.2 + rnd() * 0.14, 0, -k * 0.14, 2.6 + rnd() * 1.4, size * (0.8 + 0.4 * rnd()), rnd() * TAU, kind]); };
  const spray = function (x, y, z, n, power, gold) { for (let k = 0; k < n; k++) { const a = rnd() * TAU, s = (0.2 + rnd() * 0.6) * power; sparks.push([x, y, z, Math.cos(a) * s * 0.5, (0.5 + rnd() * 0.9) * power, Math.sin(a) * s * 0.5, 0, 0.5 + rnd() * 0.5, gold ? 0.07 + rnd() * 0.06 : 0.02 + rnd() * 0.02, rnd() * TAU, gold ? 1 : 0, gold ? 0.6 : 4.2]); } };
  const backOut = (q, c) => 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2);
  const isSea = (x, z) => z < zsS(x) + 0.1;

  // ---------- the land, laid out once: orange trees to either side of the path and behind the house, strawberry plants
  // along the path and round the door, lanterns up the path, reeds where the beach ends, stones at the water's edge;
  // and the house itself where the path ends.
  const things = [], lanterns = [], house = { k: 6, x: 0, z: HZ, s: HOME_SIZE, shake: -9, next: 0, lit: false };
  (function () {
    const R = prng(1213), trees = [];
    for (let k = 0; k < 420 && trees.length < 64; k++) {
      const z = Z_SHORE + 5.8 + R() * 30, x = (R() * 2 - 1) * (7 + (z - Z_SHORE) * 0.55), size = 2.3 + 0.8 * R(), ph = R() * TAU, art = R() < 0.5 ? 0 : 1;
      if (Math.abs(x - pathX(z)) < 1.75 && z < HZ + 1) continue;                       // not on the path,
      if (Math.abs(x) < 3.1 && z > HZ - 3.5 && z < HZ + 1.4) continue;                 // nor before the house,
      if (z < zsS(x) + 5.6) continue;                                                  // nor on the beach
      if (trees.some(o => Math.hypot(o.x - x, o.z - z) < 1.9)) continue;
      trees.push({ k: 0, x: x, z: z, s: size, f: x > 0 ? -1 : 1, a: art, ph: ph, fruit: true, dark: 1 });
    }
    for (const p of trees) things.push(p);
    for (let z = Z_SHORE + 4.6; z < HZ - 0.8; z += 0.72) for (const side of [-1, 1]) { const u = R(), o = R(), s = 0.3 + 0.16 * R(), ph = R() * TAU; if (u > 0.8) continue; things.push({ k: u < 0.14 ? 5 : 1, x: pathX(z) + side * (0.86 + 0.5 * o), z: z + (R() - 0.5) * 0.3, s: s, f: side, a: Math.round(u * 97) % 2, ph: ph, dark: 1 }); }
    for (const q of [[-1.9, -0.25], [1.9, -0.25], [-2.5, -0.05], [2.5, -0.05], [-1.35, -0.4], [1.35, -0.4], [-3.0, 0.3], [3.0, 0.3]]) things.push({ k: 1, x: q[0], z: HZ + q[1], s: 0.4 + 0.1 * R(), f: q[0] > 0 ? 1 : -1, a: R() < 0.5 ? 0 : 1, ph: R() * TAU, dark: 1 });
    for (let k = 0; k < 46; k++) { const z = Z_SHORE + 5 + R() * 16, x = (R() * 2 - 1) * 9, s = 0.3 + 0.2 * R(), ph = R() * TAU, u = R(); if (Math.abs(x - pathX(z)) < 0.8 || z < zsS(x) + 5 || (Math.abs(x) < 2.6 && Math.abs(z - HZ) < 1.2)) continue; things.push({ k: u < 0.3 ? 5 : 1, x: x, z: z, s: s, f: u < 0.5 ? 1 : -1, a: k % 2, ph: ph, dark: 1 }); }
    for (let k = 0; k < 40; k++) { const x = (R() * 2 - 1) * 12, o = R(), s = 0.45 + 0.35 * R(), ph = R() * TAU; if (Math.abs(x) < 1.1) continue; things.push({ k: 2, x: x, z: zsS(x) + 4.1 + 1.6 * o, s: s, f: k % 2 ? 1 : -1, a: k % 2, ph: ph, dark: 1 }); }
    for (const x of [-9.5, -6.2, -3.9, 3.6, 5.8, 8.8]) things.push({ k: 4, x: x, z: zsS(x) + 0.25 + 0.3 * R(), s: 0.3 + 0.28 * R(), f: x > 0 ? 1 : -1, a: R() < 0.5 ? 0 : 1, ph: 0, dark: 1 });
    for (let i = 0; i < 3; i++) { const z = Z_SHORE + 4.2 + i * 2.5, side = i % 2 ? 1 : -1, L = { k: 3, x: pathX(z) + side * 1.12, z: z, s: 1.18, f: side, on: 0, t0: 0, lit: false, flare: -9, next: 0, ph: R() * TAU, dark: 1 }; lanterns.push(L); things.push(L); }
    things.push(house);
    things.push({ k: 7, x: 0.44, z: HZ - 3.75, s: 0.64, f: 1, tint: GOLDEN, ph: 0.4, dark: 1 }, { k: 7, x: 0.13, z: HZ - 3.68, s: 0.53, f: -1, tint: ROSE, ph: 2.1, dark: 1 });
    things.sort((a, b) => b.z - a.z);
  })();
  // the paper lotuses with their candles, one row to each side: a way in to the landing, kept open on the water
  const lotus = []; for (let i = 0; i < 8; i++) for (const side of [-1, 1]) lotus.push({ x: side * (1.55 + 0.06 * i), z: Z_SHORE - 2.6 - i * 2.3, ph: i * 1.7 + side });
  lotus.sort((a, b) => b.z - a.z);

  // ---------- the hour: from the end of the night to full morning, as the boats come in and the house comes up
  const tone = v => (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
  const k3 = (a, b, c, d) => (d < 0.55 ? mix3(a, b, smooth(0, 0.55, d)) : mix3(b, c, smooth(0.55, 1, d)));
  const env = { zen: [0, 0, 0], mid: [0, 0, 0], hor: [0, 0, 0], glow: [0, 0, 0], ambG: [0, 0, 0], deep: [0, 0, 0], hill: [0, 0, 0], fog: [0, 0, 0], fogS: [0, 0, 0], amb: [1, 1, 1], night: 0, cloud: 0.8, fogD: 46, open: 1, sun: [0, 0, 1], sunD: [0, 0, 1], gap: [0, 0.2, 1], gx: [1, 0, 0], gy: [0, 1, 0] };
  const MOON_C = norm([0.03, Math.tan(14 * RAD), 1]);
  // ---------- and after the story. First the fruit of the garden says what the house is made of (see further down);
  // then the years begin. A whole year goes round the house, and a day and a night with it: spring in the morning,
  // summer at noon, autumn at dusk, a night of storm, a night of snow under the moon, and then spring's dawn again;
  // and so it goes on for as long as anyone watches. Each season comes in its own way: autumn on a wind that crosses
  // from the left, turning each tree as it reaches it; the storm out of the sky; the snow from above, on to the tops
  // of things first; and spring from the house itself, outward, the snow going back from its door in a widening ring.
  // The house does not change in any of it: its two windows stay lit, hearts go on leaving its chimney, the hearts
  // stay on the trees, and the heart in the clouds stays open over the roof, the sun in it by day and the moon by night.
  const YEAR = 64, T_WRITE = 8, STRIKE = [0.555, 0.6];
  const PAL = {      // sky overhead, sky halfway, sky at the edge, its glow, light on the ground, light on things, deep water, hills; then: cloud, stars, how far one sees, daylight, how wide the heart stands open
    morn: [[0.15, 0.31, 0.60], [0.74, 0.58, 0.62], [1.0, 0.80, 0.52], [1.0, 0.72, 0.38], [1.22, 1.08, 0.94], [1.12, 1.06, 0.98], [0.02, 0.12, 0.17], [0.20, 0.25, 0.28], [0.5, 0, 46, 1, 1]],
    noon: [[0.09, 0.27, 0.70], [0.36, 0.58, 0.88], [0.84, 0.90, 0.90], [0.7, 0.62, 0.4], [1.36, 1.3, 1.12], [1.2, 1.17, 1.06], [0.02, 0.15, 0.22], [0.14, 0.30, 0.24], [0.34, 0, 56, 1, 1]],
    dusk: [[0.10, 0.11, 0.30], [0.62, 0.30, 0.30], [1.0, 0.52, 0.22], [1.0, 0.45, 0.12], [0.92, 0.64, 0.5], [1.0, 0.78, 0.62], [0.02, 0.06, 0.09], [0.14, 0.085, 0.10], [0.56, 0.1, 42, 0.5, 1]],
    storm: [[0.012, 0.016, 0.03], [0.05, 0.06, 0.09], [0.10, 0.11, 0.15], [0.08, 0.09, 0.14], [0.27, 0.31, 0.44], [0.5, 0.55, 0.72], [0.004, 0.015, 0.026], [0.012, 0.015, 0.026], [0.96, 0, 30, 0.1, 0.72]],
    snow: [[0.008, 0.014, 0.045], [0.045, 0.065, 0.15], [0.13, 0.16, 0.27], [0.16, 0.2, 0.34], [0.44, 0.52, 0.78], [0.66, 0.74, 0.96], [0.006, 0.02, 0.04], [0.085, 0.10, 0.18], [0.58, 1, 40, 0.15, 1]],
    rose: [[0.06, 0.09, 0.24], [0.42, 0.24, 0.36], [0.95, 0.50, 0.30], [1.0, 0.5, 0.18], [0.8, 0.66, 0.72], [0.95, 0.84, 0.86], [0.012, 0.06, 0.09], [0.10, 0.07, 0.12], [0.6, 0.3, 44, 0.55, 1]]
  };
  const YK = [[0, "morn"], [0.15, "noon"], [0.27, "noon"], [0.38, "dusk"], [0.46, "dusk"], [0.53, "storm"], [0.62, "storm"], [0.69, "snow"], [0.86, "snow"], [0.94, "rose"], [1, "morn"]];
  const SUN_EL = [[0, 18], [0.15, 21], [0.27, 21], [0.37, 5], [0.46, -9], [0.9, -9], [1, 18]], SUN_X = [[0, 0.02], [0.27, 0.02], [0.38, -0.25], [0.5, -0.3], [0.88, 0.26], [1, 0.02]];      // the sun comes up on the right, stands in the heart, and goes down on the left
  const key = function (K, v) { let i = 0; while (i < K.length - 2 && v >= K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], smooth(K[i][0], K[i + 1][0], v)); };
  const SEASON0 = { snow: 0, Rm: 99, melt: 0, fallX: -18, fallOut: 0, rain: 0, flakes: 0, leaves: 0, bloom: 1, fly: 1, wind: 0, bow: 0, ray: 0, birds: -1, flash: 0, flashT: -9, fx: 0, fz: 1, struck: 0 };
  const season = Object.assign({}, SEASON0);
  const snowAt = d => season.snow * smooth(season.Rm - 3, season.Rm, d), fallAt = x => smooth(0, 1, (season.fallX - x) / 4) * season.fallOut;
  let moonC = MOON_C;
  function yearNow() {
    let i = 0; while (i < YK.length - 2 && ph >= YK[i + 1][0]) i++;
    const a = PAL[YK[i][1]], b = PAL[YK[i + 1][1]], q = smooth(YK[i][0], YK[i + 1][0], ph), S = (lo, hi) => smooth(lo, hi, ph);
    env.zen = mix3(a[0], b[0], q); env.mid = mix3(a[1], b[1], q); env.hor = mix3(a[2], b[2], q); env.glow = mix3(a[3], b[3], q);
    env.ambG = mix3(a[4], b[4], q); env.amb = mix3(a[5], b[5], q); env.deep = mix3(a[6], b[6], q); env.hill = mix3(a[7], b[7], q);
    env.cloud = lerp(a[8][0], b[8][0], q); env.night = lerp(a[8][1], b[8][1], q); env.fogD = lerp(a[8][2], b[8][2], q); dawn = lerp(a[8][3], b[8][3], q); env.open = lerp(a[8][4], b[8][4], q);
    const FX = 2 + 9 * TX; season.fallX = lerp(-FX, FX, S(0.28, 0.375)); season.fallOut = ph < 0.27 ? 0 : 1 - S(0.63, 0.72);                      // autumn: where its wind has got to, and how much of it is left
    season.snow = S(0.64, 0.76) * (1 - S(0.955, 0.985)); season.Rm = ph > 0.6 ? 15 * Math.pow(clamp((ph - 0.865) / 0.095, 0, 1), 1.3) : 99; season.melt = S(0.865, 0.88) * (1 - S(0.94, 0.965));       // snow: how much lies, and how far from the house it has gone again
    season.flakes = S(0.6, 0.67) * (1 - S(0.84, 0.9)); season.rain = 0.75 * S(0.49, 0.54) * (1 - S(0.59, 0.65)); season.leaves = S(0.29, 0.34) * (1 - S(0.44, 0.5));
    season.bloom = 1 - S(0.1, 0.2) + S(0.88, 0.93); season.fly = 1 - S(0.4, 0.47) + S(0.95, 1);
    season.wind = Math.max(0.8 * S(0.27, 0.3) * (1 - S(0.4, 0.46)), S(0.47, 0.53) * (1 - S(0.6, 0.66)));
    season.bow = yr < 0.5 ? 0 : ph > 0.5 ? S(0.9, 0.97) : 1 - S(0.03, 0.1); season.ray = S(0.11, 0.17) * (1 - S(0.27, 0.34)); season.birds = (ph - 0.355) / 0.115;
    const n = Math.floor(yr) * 2 + (ph > STRIKE[1] ? 2 : ph > STRIKE[0] ? 1 : 0);          // lightning: twice in the night of the storm
    if (n > season.struck) { season.struck = n; season.flashT = t; const az = (n % 2 ? -1 : 1) * (0.25 + 0.3 * rnd()); season.fx = Math.sin(az); season.fz = Math.cos(az); }
    const fa = t - season.flashT;
    season.flash = fa < 0 || fa > 1.4 ? 0 : (RM ? 0.3 : 0.85) * (Math.exp(-fa * 9) + 0.8 * Math.exp(-(((fa - 0.22) / 0.05) ** 2)) + 0.5 * Math.exp(-(((fa - 0.4) / 0.07) ** 2)));
    if (season.flash > 0) env.amb = [env.amb[0] + 0.5 * season.flash, env.amb[1] + 0.6 * season.flash, env.amb[2] + 0.9 * season.flash];
    moonK = S(0.47, 0.57) * (1 - S(0.87, 0.95));
  }
  function envNow() {
    yr = yearT ? (t - yearT) / YEAR : -1; ph = yearT ? yr % 1 : 0;
    if (!yearT) envStory(); else yearNow();
    env.fog = mix3(env.hor, env.mid, 0.4); env.fogS = env.fog.map(tone);
    // the way through the clouds climbs as they come in, so that at the end it stands over the roof; and the sun comes up into it
    const el = lerp(13.5, 22, 0.35 * smooth(Z_LAND - 16, Z_LAND, A.z) + 0.65 * (landT ? smooth(landT, landT + T_LEAVE + T_RISE + T_WALK, t) : 0)) * RAD;
    env.gap = norm([0.02, Math.tan(el), 1]); env.gx = norm(cross([0, 1, 0], env.gap)); env.gy = cross(env.gap, env.gx); moonC = yearT ? env.gap : MOON_C;
    const pre = -7 + 5 * smooth(0, Z_LAND, A.z) + 20 * (homeT ? smooth(homeT - 3, homeT + 17, t) : 0), se = (yearT ? lerp(pre, key(SUN_EL, ph), smooth(yearT, yearT + 4, t)) : pre) * RAD;
    env.sunD = norm([yearT ? lerp(0.02, key(SUN_X, ph), smooth(yearT, yearT + 4, t)) : 0.02, Math.tan(se), 1]); sunK = smooth(-1.5 * RAD, 2.5 * RAD, se);
  }
  function envStory() {
    const d = dawn = 0.12 + 0.46 * smooth(0, Z_LAND, A.z) + 0.42 * (landT ? smooth(landT + 2, landT + T_LEAVE + T_RISE + T_WALK + 9, t) : 0);
    env.zen = k3([0.006, 0.008, 0.02], [0.06, 0.09, 0.24], [0.15, 0.31, 0.60], d); env.mid = k3([0.044, 0.052, 0.094], [0.42, 0.24, 0.36], [0.74, 0.58, 0.62], d);
    env.hor = k3([0.15, 0.10, 0.11], [0.95, 0.50, 0.30], [1.0, 0.80, 0.52], d); env.glow = k3([0.35, 0.16, 0.07], [1.0, 0.5, 0.18], [1.0, 0.72, 0.38], d);
    env.ambG = k3([0.3, 0.34, 0.5], [0.8, 0.66, 0.72], [1.22, 1.08, 0.94], d); env.amb = k3([0.55, 0.6, 0.78], [0.95, 0.84, 0.86], [1.12, 1.06, 0.98], d);
    env.deep = k3([0.004, 0.017, 0.03], [0.012, 0.06, 0.09], [0.02, 0.12, 0.17], d); env.hill = k3([0.01, 0.012, 0.024], [0.10, 0.07, 0.12], [0.20, 0.25, 0.28], d);
    env.night = 1 - smooth(0.12, 0.5, d); env.cloud = lerp(0.83, 0.5, smooth(0.2, 1, d)); env.fogD = 46; env.open = 1;
    moonK = 1 - smooth(Z_LAND - 26, Z_LAND - 9, A.z);                              // the moon pales, and is gone by the time they land
  }
  const haze = d => 1 - Math.exp(-Math.pow(d / env.fogD, 1.35));

  // ---------- the two boats: ours with the gold light on the left, the other with the rose light beside it
  const mk = (x0, yaw0, col, tint, heart) => ({ x0: x0, yaw0: yaw0, x: x0, z: 0, y: 0, yaw: yaw0, roll: 0, pitch: 0, lit: 1, glow: 1, beat: -9, ans: 0, L: [0, 0.2, 0], L0: [0, 0.2, 0], rot: [1, 0, 1, 0, 1, 0], col: col, tint: tint, heart: heart, next: 0, bq: { cx: 0, cy: 0, hw: 0.1, hh: 0.1, zc: 1, wl: 0, ok: false } });
  const A = mk(-0.47, 0.78, [1, 0.8, 0.52], GOLDEN, [1, 0.87, 0.52]), B = mk(0.47, -0.74, [1, 0.6, 0.62], ROSE, [1, 0.62, 0.68]);
  Object.assign(A, { v: 0, boost: 0, kick: 0, kickT: -9 });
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
  function sail(dt) {
    if (!landT) {
      let v = lerp(0.42, 1.15, smooth(0.3, 5, t)) * (1 - 0.8 * smooth(Z_LAND - 8, Z_LAND, A.z));
      A.boost *= Math.exp(-dt * 0.8); v += A.boost * (1 - smooth(Z_LAND - 5, Z_LAND - 1, A.z));
      A.v = Math.max(v, 0.16); A.z += A.v * dt;
      if (A.z >= Z_LAND) { A.z = Z_LAND; A.v = 0; landT = t; A.kick = B.kick = 1; A.kickT = t; spray(A.x, 0.02, A.z + 0.3, 8, 0.6, false); spray(B.x, 0.02, B.z + 0.3, 8, 0.6, false); }
    }
    const up = landT ? smooth(landT, landT + 1.6, t) : 0, kq = (A.kick || 0) * Math.exp(-(t - A.kickT) * 1.5);       // 'up': how far they have settled on the sand
    [A, B].forEach(function (b, i) {
      const s = i ? -1 : 1, ph = i * 1.9;
      b.x = b.x0 + (1 - up) * 0.05 * Math.sin(t * 0.37 + ph); b.z = A.z + i * 0.3 * (1 - 0.6 * up);
      b.yaw = lerp(b.yaw0 + s * (0.2 * Math.sin(t * 0.23 + 0.3 + ph) + 0.08 * Math.sin(t * 0.51 + 2)), s * 0.42, up);
      b.pitch = (1 - up) * 0.03 * Math.sin(t * 1.3 + ph) + up * 0.07 + kq * 0.09 * Math.sin((t - A.kickT) * 7 + ph);
      b.roll = (1 - up) * (0.045 * Math.sin(t * 1.7 + ph) + 0.03 * Math.sin(t * 2.9 + 1)) - up * s * 0.2 + kq * 0.14 * Math.sin((t - A.kickT) * 6 + ph);
      b.y = (1 - up) * 0.016 * Math.sin(t * 1.1 + ph) + up * 0.02;
      b.rot = [Math.cos(b.roll), Math.sin(b.roll), Math.cos(b.pitch), Math.sin(b.pitch), Math.cos(b.yaw), Math.sin(b.yaw)];
      b.L = toWorld(b, LIGHT_AT);
      b.lit = landT ? 1 - smooth(landT + T_LEAVE, landT + T_LEAVE + 0.4, t) : 1;
      if (!landT || t < landT + T_LEAVE) b.L0 = b.L.slice();
    });
    const j = 0.3 + 0.2 * Math.exp(-((((t % 1.7) - 0.2) / 0.1) ** 2));               // the two lights beat as one
    A.glow = B.glow = 1 + j;
    for (const b of [A, B]) {
      if (b.ans && t > b.ans) { b.ans = 0; b.beat = t; heartUp(b.L[0], b.L[1] + 0.1, b.L[2], 0.1, b === B ? 1 : 0, 1); }
      if (b.lit > 0.9 && t > b.next) { b.next = t + 1.2 + rnd() * 0.9; heartUp(b.L[0], b.L[1] + 0.08, b.L[2], 0.07, b === B ? 1 : 0, 1); }
    }
  }
  function beat(b) { b.beat = t; if (b.lit > 0.5) heartUp(b.L[0], b.L[1] + 0.1, b.L[2], 0.11, b === B ? 1 : 0, 1); const o = b === A ? B : A; o.ans = t + 0.9; }

  // ---------- the two lights once they have left the boats. They rise, and go up the path together, each turning about
  // the other; where the path ends they close into one, and that one goes down into the ground, and is the house.
  const walk = { on: false, u: 0, c: [0, 1, 0], p: [[0, 0, 0], [0, 0, 0]], r: 0.3, k: 0, done: false, trail: 0 };
  function lightsTick() {
    if (!landT || t < landT + T_LEAVE) { walk.on = false; return; }
    walk.on = true;
    const a = t - landT - T_LEAVE, rise = smooth(0, T_RISE, a), u = walk.u = clamp((a - T_RISE) / T_WALK, 0, 1), e = u * u * (3 - 2 * u), close = smooth(0.9, 1, u), m = a - T_RISE - T_WALK;
    const z = lerp(Z_SHORE + 0.4, HZ - 0.55, e), ph = 1.2 + e * TAU * 3.25, r = 0.34 * (1 - close) + 0.03, down = m > 0.5 ? smooth(0.5, 1.7, m) : 0;
    walk.c = [pathX(z), lerp(0.75, 1.15, e) + 0.06 * Math.sin(t * 2.1) - 0.7 * down, z]; walk.r = r; walk.k = 1 - down;
    [A, B].forEach(function (b, i) {
      const s = i ? -1 : 1, tx = walk.c[0] + s * Math.cos(ph) * r, ty = walk.c[1] + s * Math.sin(ph) * r * 0.55, tz = walk.c[2] + s * Math.sin(ph) * r * 0.5;
      walk.p[i] = [lerp(b.L0[0], tx, rise), lerp(b.L0[1], ty, rise) + 0.5 * Math.sin(Math.PI * rise) * (1 - rise * 0.5), lerp(b.L0[2], tz, rise)];
    });
    if (t > walk.trail && m < 0.4) { walk.trail = t + 0.16; const i = Math.random() < 0.5 ? 0 : 1, p = walk.p[i]; hearts.push([p[0], p[1], p[2], (rnd() - 0.5) * 0.1, 0.05 + rnd() * 0.1, -0.1, 0, 1.5 + rnd(), 0.05 + rnd() * 0.03, rnd() * TAU, i]); }
    for (const L of lanterns) if (!L.lit && walk.c[2] > L.z - 1.4) { L.lit = true; L.t0 = t; L.next = t + 2 + rnd() * 3; heartUp(L.x - L.f * 0.0875 * L.s, 0.74 * L.s, L.z, 0.09, L.f > 0 ? 1 : 0, 1); }
    if (m > 0.35 && !walk.done) { walk.done = true; for (let k = 0; k < 16; k++) heartUp(walk.c[0] + (rnd() - 0.5) * 0.8, walk.c[1] + rnd() * 0.3, walk.c[2], 0.1 + rnd() * 0.05, k % 2, 1); spray(walk.c[0], walk.c[1], walk.c[2], 14, 0.7, true); }
    if (m > 0.9 && !homeT) homeT = t;
  }
  function homeTick() {
    for (const L of lanterns) { if (L.lit) { L.on = smooth(0, 0.7, t - L.t0); if (t > L.next && L.z > cam.p[2]) { L.next = t + 3 + rnd() * 3.5; heartUp(L.x - L.f * 0.0875 * L.s, 0.74 * L.s, L.z, 0.085, rnd() < 0.5 ? 1 : 0, 1); } } }
    if (!homeT) return;
    const ts = t - homeT - HOME_DUR;
    if (!house.lit && ts > HOME_ON[2] + 0.2) { house.lit = true; house.next = t + 1.5; for (let k = 0; k < 8; k++) { const a = rnd() * Math.PI; sparks.push([(rnd() - 0.5) * 0.3, 0.2 + rnd() * 0.4, HZ - 0.06, Math.cos(a) * 0.5, 0.25 + Math.sin(a) * 0.5, 0, -rnd() * 0.3, 1 + rnd() * 0.8, 0.2 + rnd() * 0.14, rnd() * TAU, 1, 0.5]); } }
    if (house.lit && t > house.next) { chimney(1); house.next = t + (1.6 + rnd() * 2) * (1 - 0.45 * season.snow); }      // more of them when it is cold out
    if (!writeT && ts > T_WRITE) { writeT = t; wordStart(); }                 // the fruit goes up to write
    if (!yearT && writeT && t > writeT + W_TOTAL) yearT = t;                 // and when it is back, the years begin
    if (!ended && yearT && t > yearT + 1.5) { ended = true; root.classList.add("end"); }
  }
  function chimney(n) { const u = house.s / HOME_H; for (let k = 0; k < n; k++) hearts.push([33 * u + (rnd() - 0.5) * 0.08, (HOME_G - 10) * u, HZ - 0.05, (rnd() - 0.5) * 0.18, 0.3 + rnd() * 0.16, 0, -k * 0.2, 4 + rnd() * 2, 0.2 + rnd() * 0.08, rnd() * TAU, Math.random() < 0.5 ? 1 : 0]); }

  function boatPicture(b) {
    const wv = TRIS.map(tr => tr.map(v => toWorld(b, v))), pr = wv.map(tr => tr.map(v => project(v[0], v[1], v[2]))), bq = b.bq;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; bq.ok = true;
    for (const tr of pr) for (const p of tr) { if (p[2] < 0.25) bq.ok = false; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    if (!bq.ok || x0 > 1.3 || x1 < -1.3) { bq.ok = false; return; }
    bq.cx = (x0 + x1) / 2; bq.cy = (y0 + y1) / 2; bq.hw = (x1 - x0) * 0.54 + 2 / W; bq.hh = (y1 - y0) * 0.54 + 2 / H; bq.zc = (z0 + z1) / 2; bq.wl = project(b.x, 0, b.z)[1];
    const C = toWorld(b, [0, 0.13, 0]), o2 = b === A ? B : A, lk = b.lit * b.glow * (1 + 0.5 * Math.exp(-(((t - b.beat - 0.08) / 0.16) ** 2)));
    const od = Math.hypot(o2.L[0] - C[0], o2.L[1] - C[1], o2.L[2] - C[2]), ok = (o2.lit * 0.3) / (1 + od * od * 0.8);
    const wk = walk.on ? Math.max(0, 1 - Math.hypot(walk.c[0] - C[0], walk.c[2] - C[2]) / 3.5) * walk.k * 0.5 : 0;       // the lights, while they are still near
    let o = 0;
    wv.forEach(function (tr, i) {
      const a = tr[0], c1 = tr[1], c2 = tr[2]; let n = norm(cross([c1[0] - a[0], c1[1] - a[1], c1[2] - a[2]], [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]]));
      const m = [(a[0] + c1[0] + c2[0]) / 3, (a[1] + c1[1] + c2[1]) / 3, (a[2] + c1[2] + c2[2]) / 3];
      if (n[0] * (m[0] - C[0]) + n[1] * (m[1] - C[1]) + n[2] * (m[2] - C[2]) < 0) n = [-n[0], -n[1], -n[2]];
      const inside = i < 6 && n[0] * (cam.p[0] - m[0]) + n[1] * (cam.p[1] - m[1]) + n[2] * (cam.p[2] - m[2]) < 0;
      if (inside) n = [-n[0], -n[1], -n[2]];
      const sun = Math.max(n[0] * env.sun[0] + n[2] * env.sun[2], 0), amb = ((inside ? 0.26 : 0.34) + 0.36 * (0.5 + 0.5 * n[1])) * (1 + 0.35 * smooth(0.4, 1, dawn));
      tr.forEach(function (v, j) {
        const dx = b.L[0] - v[0], dy = b.L[1] - v[1], dz = b.L[2] - v[2], dl = Math.hypot(dx, dy, dz) || 1e-3;
        const warm = Math.min(lk, 1.25) * (inside ? 1.7 : 0.7) * (0.45 + 0.55 * Math.abs((dx * n[0] + dy * n[1] + dz * n[2]) / dl)) / (1 + (dl / 0.21) ** 2);
        const p = pr[i][j];
        boatV[o++] = (p[0] - bq.cx) / bq.hw; boatV[o++] = (p[1] - bq.cy) / bq.hh; boatV[o++] = ((p[2] - z0) / (z1 - z0 + 1e-6)) * 1.6 - 0.8; boatV[o++] = TRIS[i][j][1] - SINK * 0.8;
        for (let q = 0; q < 3; q++) boatV[o++] = Math.min(1, PAPER[q] * (env.amb[q] * amb + tone(env.glow[q]) * 0.3 * sun + b.col[q] * warm + o2.col[q] * ok + [1, 0.72, 0.5][q] * wk));
      });
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, BN, BN); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P_BOAT.p); gl.bindVertexArray(boatVao); gl.bindBuffer(gl.ARRAY_BUFFER, boatBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, boatV);
    gl.drawArrays(gl.TRIANGLES, 0, TRIS.length * 3);
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0 + b.unit); gl.generateMipmap(gl.TEXTURE_2D);
  }

  // ---------- warm light: how much of it reaches a place, from the lanterns, the two lights, and the house
  const near = [];
  function warmAt(x, z) {
    let w = 0;
    for (const L of near) { const d = Math.hypot(x - L.x, z - L.z); if (d < 3.4) w += L.on * (1 - d / 3.4) ** 2; }
    for (const b of [A, B]) { const d = Math.hypot(x - b.x, z - b.z); if (d < 2.4) w += 0.6 * b.lit * (1 - d / 2.4) ** 2; }
    if (walk.on) { const d = Math.hypot(x - walk.c[0], z - walk.c[2]); if (d < 3.6) w += 0.9 * walk.k * (1 - d / 3.6) ** 2; }
    if (house.lit) { const d = Math.hypot(x, z - HZ); if (d < 7) w += 0.5 * (1 - d / 7) ** 2; }
    return Math.min(w, 1.3);
  }

  // ---------- the eye. It follows the boats in from a little behind and above; when the lights leave them it leaves
  // too, goes up the path after them, and at the end stands back before the house and looks up a little, at the roof
  // and the sky over it.
  const cs = { x: 0, yaw: 0, z: -BACK, y: EYE, pitch: 11 * RAD };
  function eye(dt) {
    const live = RM ? 0.3 : 1;
    let wx_, wz, wy, wp, tx, tz;
    if (!walk.on) { wx_ = 0; wz = A.z - BACK; wy = EYE; wp = 11; tx = 0; tz = A.z + 6; }
    else { const u = smooth(0, 1, walk.u), back = lerp(3.3, 5.9, smooth(0.45, 1, walk.u)); wz = Math.max(walk.c[2] - back, A.z - BACK); wx_ = pathX(wz) * 0.6; wy = lerp(EYE, 1.18, u); wp = lerp(11, -6.5, smooth(0.3, 1, walk.u)); tx = lerp(walk.c[0], 0, smooth(0.6, 1, walk.u)); tz = walk.c[2] + 3; }
    const k = 1 - Math.exp(-dt * 1.6);
    cs.x += (wx_ - cs.x) * k; cs.z += (wz - cs.z) * k; cs.y += (wy - cs.y) * k; cs.pitch += (wp * RAD - cs.pitch) * (1 - Math.exp(-dt * 1.1));
    cs.yaw += (Math.atan2(tx - cs.x, Math.max(tz - cs.z, 1)) - cs.yaw) * (1 - Math.exp(-dt * 1.6));
    const pitch = cs.pitch + live * 0.006 * Math.sin(t * 0.31 + 1), yaw = cs.yaw + live * 0.01 * Math.sin(t * 0.23);
    cam.p = [cs.x + live * 0.04 * Math.sin(t * 0.19 + 2), cs.y + live * 0.018 * Math.sin(t * 0.27), cs.z];
    cam.f = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]; cam.r = [Math.cos(yaw), 0, -Math.sin(yaw)]; cam.u = cross(cam.f, cam.r);
  }

  function reset() {
    t = 0; seed = 20270313; landT = homeT = yearT = writeT = 0; yr = -1; ph = 0; ended = false;
    Object.assign(season, SEASON0); fruitReset();
    for (const b of [A, B]) Object.assign(b, { z: 0, lit: 1, glow: 1, beat: -9, ans: 0, next: 1.5 });
    Object.assign(A, { v: 0, boost: 0, kick: 0, kickT: -9 });
    rings.length = hearts.length = sparks.length = 0; root.classList.remove("end");
    for (const L of lanterns) { L.on = 0; L.t0 = 0; L.lit = false; L.flare = -9; L.next = 0; }
    Object.assign(house, { lit: false, next: 0, shake: -9 }); Object.assign(walk, { on: false, u: 0, done: false, trail: 0, k: 0 });
    Object.assign(cs, { x: 0, yaw: 0, z: -BACK, y: EYE, pitch: 11 * RAD });
    lifeReset(); sail(0); envNow(); eye(1);
  }
  function tick(dt) {
    t += dt;
    sail(dt); lightsTick(); homeTick(); envNow(); eye(dt); lifeTick(dt); fruitTick();
    for (let k = sparks.length - 1; k >= 0; k--) { const p = sparks[k]; p[6] += dt; p[4] -= p[11] * dt; p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; if (p[6] > p[7] || p[1] < 0) { if (p[1] < 0 && !p[10] && rnd() < 0.3 && isSea(p[0], p[2])) ring(p[0], p[2], 0.04); sparks.splice(k, 1); } }
    for (let k = hearts.length - 1; k >= 0; k--) { const p = hearts[k]; p[6] += dt; if (p[6] > 0) { p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; } if (p[6] > p[7]) hearts.splice(k, 1); }
    for (let k = rings.length - 1; k >= 0; k--) if (t - rings[k][2] > 5) rings.splice(k, 1);
  }

  // ---------- what goes with them. Butterflies: the ones that went between the two boats at sea keep to both now, go
  // up the path with the two lights, and at the end have the house and its garden to themselves. Blossom, which is
  // small hearts: the land's air brings it out over the water to meet the boats. And under the clear water, fish.
  const FLY_TINT = [[1, 0.6, 0.16], [1, 0.84, 0.36], [1, 0.58, 0.68], [0.62, 0.84, 1], [1, 0.97, 0.9]], PETAL_COL = [[1, 0.72, 0.78], [1, 0.93, 0.9], [1, 0.8, 0.52], [1, 0.6, 0.66]];
  const flies = [], petals = [];
  let perchAt = 0, percher = null, nextPetal = 0, nextStar = 0, nextGust = 0, shoot = null;
  const gust = (x, z) => Math.pow(Math.max(0, Math.sin(t * 0.42 + z * 0.13 + x * 0.2)), 6) * (1 + 1.6 * season.wind);
  const LEAF_COL = [[1, 0.62, 0.14], [0.95, 0.36, 0.12], [1, 0.8, 0.3], [0.82, 0.3, 0.16]];
  const FLAKE = (function () { const R = prng(4242), a = []; for (let i = 0; i < 160; i++) a.push([R(), R(), R(), 0.42 + 0.4 * R(), R() * TAU, 0.07 + 0.07 * R()]); return a; })();
  const koi = [0, 1, 2, 3, 4].map(i => ({ lead: -1.4 + i * 1.2, ph: 1.3 + i * 2.17, x: 0, z: 0, ang: 0 }));
  function lifeReset() {
    flies.length = petals.length = 0; perchAt = 7; percher = null; nextPetal = 4; nextStar = 5; nextGust = 0; shoot = null;
    const R = prng(77);
    for (let i = 0; i < 12; i++) flies.push({ p: [(R() - 0.5) * 2, 0.4 + R() * 0.9, 0.3 + R() * 1.5], ph: R() * TAU, tint: FLY_TINT[i % 5], size: 0.1 + R() * 0.04, art: i % 2, fp: 0, fr: 27 + R() * 8, k: 1.0 + R() * 0.9, orb: [R() * TAU, 0.3 + R() * 0.7, 0.2 + R() * 0.8, (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.5)], lead: R() * 2.2, h: [0, 1], open: 0.5 });
  }
  function lifeTick(dt) {
    if (env.night > 0.55 && !shoot && t > nextStar) { const side = rnd() < 0.5 ? -1 : 1; shoot = { t0: t, x: side * (0.3 + rnd() * 0.5), y: 0.6 + rnd() * 0.3, a: (side > 0 ? -0.5 : Math.PI + 0.5) + (rnd() - 0.5) * 0.5, len: 0.2 + rnd() * 0.15, dur: 0.55 + rnd() * 0.3 }; nextStar = t + 6 + rnd() * 8; }
    if (shoot && t > shoot.t0 + shoot.dur) shoot = null;
    // butterflies
    const apex = toWorld(A, BV.A), sit0 = !walk.on;
    if (t > perchAt) { if (percher) { percher = null; perchAt = t + 4 + rnd() * 5; } else { percher = flies[Math.floor(rnd() * flies.length)]; perchAt = t + 5 + rnd() * 3; } }
    for (const b of flies) {
      const th = b.orb[0] + b.orb[3] * t; let tg, k = b.k, sit = false;
      if (season.fly < 0.5) { tg = [(b.orb[1] - 0.5) * 0.3, 0.3 + 0.25 * b.orb[2], HZ - 0.15]; k = 1.5; }                 // when it turns cold they go in at the door, and are out again in spring
      else if (homeT) tg = [Math.cos(th) * (0.9 + b.orb[1] * 2.6), 0.4 + b.orb[2] * 2.9 + 0.15 * Math.sin(t * 0.9 + b.ph), HZ - 0.4 + Math.sin(th) * (0.6 + b.orb[1] * 1.8)];
      else if (walk.on) tg = [walk.c[0] + Math.cos(th) * (0.3 + b.orb[1]), walk.c[1] - 0.3 + b.orb[2] + 0.14 * Math.sin(t * 0.9 + b.ph), walk.c[2] - 0.3 + b.lead * 0.6 + Math.sin(th) * b.orb[1]];
      else tg = [Math.cos(th) * b.orb[1] * 1.6, 0.3 + b.orb[2] + 0.14 * Math.sin(t * 0.9 + b.ph), A.z + 0.2 + b.lead + Math.sin(th) * b.orb[1] * 1.3];
      if (b === percher && sit0) { tg = [apex[0], apex[1] + 0.05, apex[2]]; k = 3.2; sit = Math.hypot(b.p[0] - tg[0], b.p[1] - tg[1], b.p[2] - tg[2]) < 0.08; }
      const px = b.p[0], py = b.p[1], pz = b.p[2];
      if (sit) { b.p = tg; b.open += (0.55 + 0.42 * Math.sin(t * 2.4 + b.ph) - b.open) * Math.min(1, dt * 6); b.h[0] += (0 - b.h[0]) * Math.min(1, dt * 5); b.h[1] += (1 - b.h[1]) * Math.min(1, dt * 5); continue; }
      const q = 1 - Math.exp(-dt * k);
      b.fp += dt * b.fr; b.open = 0.1 + 0.9 * (0.5 + 0.5 * Math.cos(b.fp));
      b.p[0] += (tg[0] - px) * q + (0.22 * Math.cos(t * 2.3 + b.ph) + 0.4 * gust(px, pz)) * dt; b.p[1] = Math.max(b.p[1] + (tg[1] - py) * q + 0.3 * Math.sin(b.fp) * dt, 0.06); b.p[2] += (tg[2] - pz) * q;
      const a = project(px, py, pz), c = project(b.p[0], b.p[1], b.p[2]), hx = ((c[0] - a[0]) * W) / H, hy = c[1] - a[1], l = Math.hypot(hx, hy) || 1, hk = 1 - Math.exp(-dt * 6);
      b.h[0] += (hx / l - b.h[0]) * hk; b.h[1] += (hy / l + 0.5 - b.h[1]) * hk;
    }
    // blossom
    const fallK = 3 * season.leaves, airK = Math.max(season.bloom, fallK);       // in spring it is blossom that comes down, in autumn leaves, both of them small hearts
    if (t > nextPetal && airK > 0.05 && petals.length < (pace.lean ? 14 + 10 * season.leaves : 32 + 28 * season.leaves) && A.z > Z_SHORE - 34) {
      nextPetal = t + (0.2 + rnd() * 0.3) / airK;
      const leaf = rnd() * (season.bloom + fallK) < fallK, home = yearT ? 1 : 0, vy = (0.15 + rnd() * 0.1) * (leaf ? 3.4 : 1 + 0.5 * home), dz = home ? 1.4 + rnd() * 4.6 : 5 + rnd() * 17;       // round the house they come down before it, within the picture
      petals.push({ p: [cam.p[0] + (rnd() * 2 - 1) * (home ? 0.4 + dz * TX * 1.2 : 6), home ? 1.2 + rnd() * (0.8 + dz * 0.75) : 1.1 + rnd() * 2, cam.p[2] + dz], v: [(rnd() - 0.5) * 0.3, -vy, home ? -0.1 * rnd() : -(0.2 + rnd() * 0.45)], age: 0, ph: rnd() * TAU, w1: 1.2 + rnd() * 1.3, w2: 2.6 + rnd() * 2.6, leaf: leaf, size: leaf ? 0.085 + rnd() * 0.055 : 0.05 + rnd() * 0.035, on: 0, life: 0, col: (leaf ? LEAF_COL : PETAL_COL)[Math.floor(rnd() * 4)] });
    }
    if (yearT && season.fallOut > 0.5 && Math.abs(season.fallX) < 1.9 + 9 * TX && t > nextGust && petals.length < 110) {
      nextGust = t + (pace.lean ? 0.09 : 0.045);
      const dz = 1.4 + rnd() * 5, x = Math.max(season.fallX - 0.6 - rnd() * 1.4, cam.p[0] - (0.5 + dz * TX * 1.25));
      if (x < cam.p[0] + 0.5 + dz * TX * 1.25) petals.push({ p: [x, 0.25 + rnd() * (1 + dz * 0.7), cam.p[2] + dz], v: [2.1 + rnd() * 1.3, -(0.1 + rnd() * 0.35), -0.05], age: 0, ph: rnd() * TAU, w1: 2 + rnd() * 2, w2: 4 + rnd() * 3, leaf: true, size: 0.08 + rnd() * 0.05, on: 0, life: 0, col: LEAF_COL[Math.floor(rnd() * 4)] });
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const q = petals[i]; q.age += dt;
      if (q.on === 1) { q.p[2] += 0.12 * dt; q.p[0] += 0.03 * Math.sin(t * 0.7 + q.ph) * dt; }       // on the water: it rides in slowly with the swell
      if (q.on) { if (q.age > q.life || q.p[2] < cam.p[2]) petals.splice(i, 1); continue; }
      const g = gust(q.p[0], q.p[2]);
      q.p[0] += (q.v[0] + 0.22 * Math.sin(t * q.w1 + q.ph) + 0.3 * g) * dt; q.p[1] += q.v[1] * (0.7 + 0.5 * Math.sin(t * q.w2 + q.ph * 1.3)) * dt; q.p[2] += (q.v[2] - 0.4 * g) * dt;
      if (q.p[2] < cam.p[2] + 0.2 || q.age > (q.leaf ? 8 : 20)) { petals.splice(i, 1); continue; }
      if (q.p[1] <= 0.01) { q.age = 0; if (isSea(q.p[0], q.p[2] + 0.3)) { q.on = 1; q.life = 9; ring(q.p[0], q.p[2], 0.035); } else { q.on = 2; q.life = 4 + rnd() * 4; } q.p[1] = 0.008; }
    }
    // fish: they go in with the boats as far as the water is deep enough for them
    koi.forEach(function (k, i) {
      const x = 1.7 * Math.sin(t * 0.31 + k.ph * 1.9), z = Math.min(A.z + k.lead + 1.5 * Math.sin(t * 0.23 + k.ph), zsS(x) - 2.4 - 0.5 * i + 0.4 * Math.sin(t * 0.4 + k.ph));
      if (dt > 0 && (k.x || k.z)) { const a = Math.atan2(x - k.x, z - k.z), d = Math.atan2(Math.sin(a - k.ang), Math.cos(a - k.ang)); k.ang += d * Math.min(1, dt * 4); }
      k.x = x; k.z = z;
    });
  }
  // snow: like the rain, not kept flake by flake; each has a rule for where it is now. A few far off behind everything, most of them before the house.
  function flakesDraw(far) {
    const k = season.flakes; if (k < 0.01) return;
    const n = Math.round((pace.lean ? 90 : 160) * k), TOP = 6.5, span = far ? 34 : 13, z0 = cam.p[2] + 0.9, zr = Math.max(HZ - 0.5 - z0, 2);
    for (let i = far ? 0 : 1; i < n; i++) {
      if ((i % 4 === 0) !== far) continue;
      const f = FLAKE[i], y = TOP - ((f[1] * TOP + f[3] * t) % TOP), x = cam.p[0] + ((f[0] * span + 0.22 * Math.sin(t * 0.7 + f[4]) + 0.12 * t) % span) - span / 2;
      thing(x, y, far ? HZ + 1.5 + f[2] * 13 : z0 + f[2] * zr, f[5] * (far ? 1.7 : 1), 1, R_GLOW, [0.93, 0.96, 1], 0.9 * smooth(0, 0.5, y) * smooth(TOP, TOP - 1, y), 0, 0, 0, 0);
    }
  }
  // summer: bright motes in the warm air. Autumn: birds going over, high up, in a line that is half of a heart's top.
  const MOTE = (function () { const R = prng(515), a = []; for (let i = 0; i < 46; i++) a.push([R(), R(), R(), R() * TAU, 0.6 + R()]); return a; })();
  function motesDraw() {
    const k = season.ray; if (k < 0.02) return;
    const z0 = cam.p[2] + 1.2, n = pace.lean ? 24 : 46;
    for (let i = 0; i < n; i++) {
      const m = MOTE[i], dz = m[2] * 5, hw = 0.4 + (1.2 + dz) * TX * 1.1, tw = 0.5 + 0.5 * Math.sin(t * m[4] * 1.7 + m[3]);
      thing(cam.p[0] + (m[0] * 2 - 1) * hw + 0.25 * Math.sin(t * 0.21 * m[4] + m[3]), 0.25 + m[1] * (1.2 + dz * 0.55) + 0.2 * Math.sin(t * 0.33 * m[4] + m[3] * 2), z0 + dz, 0.05 + 0.05 * tw, 1, R_GLOW, [1, 0.9, 0.55], 0.75 * k * tw * tw, 0, 1, 0, 0);
    }
  }
  function birdsDraw() {
    const bp = season.birds; if (!yearT || bp <= 0 || bp >= 1 || nA + 20 > MAXS) return;
    const lx = lerp(-1.45, 1.45, bp), ly = 0.5 + 0.07 * Math.sin(bp * 3.4), hh = 2.4 / H, L = Math.max(0.021, 9 / H), col = [0.1 * env.amb[0], 0.08 * env.amb[1], 0.12 * env.amb[2]];
    for (let j = 0; j < 9; j++) {
      const row = (j + 1) >> 1, side = j % 2 ? 1 : -1, cx = lx - (row * 0.085 * H) / W - (j ? 0.012 * Math.sin(t * 0.9 + j) : 0), cy = ly + (j ? side * row * 0.034 - row * 0.006 : 0) + 0.006 * Math.sin(t * 1.3 + j * 1.7), fl = 0.15 + 0.5 * Math.sin(t * 6.5 + j * 1.3);
      for (const w of [-1, 1]) put(sprA, nA++, cx + (w * L * 0.9 * Math.cos(fl) * H) / W, cy + L * 0.9 * Math.sin(fl), hh, L / hh, R_GLOW, col, 0.95 * smooth(0, 0.06, bp) * smooth(1, 0.94, bp), w * fl, 0, false, 0);
    }
  }
  function lifeDraw() {
    const dim = lerp(0.8, 1, smooth(0.2, 0.7, dawn)), flyA = smooth(0.02, 0.5, season.fly);
    for (const q of petals) {
      const d = q.p[2] - cam.p[2]; if (d < 0.3 || d > VIEW - 10) continue;
      const fog = haze(d) * 0.7, col = [q.col[0] * dim, q.col[1] * dim, q.col[2] * dim];
      if (q.on) { const a = smooth(0, 0.3, q.age) * (1 - smooth(q.life - 1.6, q.life, q.age)); thing(q.p[0], q.p[1], q.p[2], q.size * 0.42, 2.3, R_HEART, col, 0.92 * a, 0.1 * Math.sin(q.ph * 3), 0, 0, fog); }
      else thing(q.p[0], q.p[1], q.p[2], q.size, 0.3 + 0.7 * Math.abs(Math.sin(t * q.w2 + q.ph)), R_HEART, col, 0.92 * smooth(0, 0.6, q.age) * (q.leaf ? 1 - smooth(6.5, 8, q.age) : 1), 0.9 * Math.sin(t * q.w1 + q.ph) + q.ph, 0, q.p[1] < 0.7 ? 0.6 : 0, fog);
    }
    for (const b of flies) {
      const p = project(b.p[0], b.p[1], b.p[2]); if (p[2] < 0.3 || nB + 5 > MAXS || flyA < 0.01) continue;
      const hh = Math.max(b.size / 2 / (p[2] * TY), 2.5 / H), a = smooth(0.3, 1.3, p[2]) * flyA, rot = Math.atan2(-b.h[0], b.h[1]), c = Math.cos(rot), s = Math.sin(rot), w = b.open, hw = hh * 0.8 * w, col = [b.tint[0] * dim, b.tint[1] * dim, b.tint[2] * dim];
      const m = b.p[1] < 0.9 && isSea(b.p[0], b.p[2]) ? project(b.p[0], -b.p[1], b.p[2]) : null;
      put(sprB, nB++, p[0], p[1], hh * 2.4, 1, R_GLOW, b.tint, 0.12 * a * (1.4 - dawn), 0, 1, false, 0);
      for (let side = -1; side <= 1; side += 2) {
        const ox = side * 0.875 * hw, oy = 0.05 * hh;
        put(sprB, nB++, p[0] + ((c * ox - s * oy) * H) / W, p[1] + s * ox + c * oy, hh, side * 0.8 * w, R_WING[b.art], col, a, rot, 0, false, 0);
        if (m && nM < MAXS) put(sprM, nM++, m[0] + ((c * ox + s * oy) * H) / W, m[1] - s * ox - c * oy, hh, side * 0.8 * w, R_WING[b.art], col, 0.6 * a, -rot, 0, true, 0);
      }
      put(sprB, nB++, p[0] + (s * 0.257 * hh * H) / W, p[1] - c * 0.257 * hh, hh * 0.72, 32 / 112, R_BODY, WHITE, a, rot, 0, false, 0);
    }
      motesDraw(); flakesDraw(false);
  }

  // ---------- the fruit that writes. When the house stands and the sun is up, the oranges leave the trees and the
  // strawberries their plants, go up before the house, and write two words in the air, from right to left as the
  // words are written: مودة ورحمة, love and mercy. They hold them a while; then each goes back to where it grew, and
  // on the way it becomes a heart. From then on the trees carry hearts, through every season that follows.
  const W_STAG = 5.2, W_FLY = 2.5, W_HOLD = 6.5, R_STAG = 3.6, HOLD_END = W_STAG + W_FLY + W_HOLD, W_TOTAL = HOLD_END + R_STAG + W_FLY + 0.4;
  const WORDS = "مودة ورحمة", fruits = [], word = [], wordCache = {};
  const scriptFam = ((typeof getComputedStyle === "function" && getComputedStyle(root).getPropertyValue("--hv12-script")) || "").trim() || "\"Noto Naskh Arabic\", \"Geeza Pro\", \"Segoe UI\", serif";
  let wordSize = 0.1;
  (function () {       // every tree and plant that the last view takes in gives its fruit: the nearest of it will write, the rest only turns
    const camZ = HZ - 6.45, R = prng(909), cand = things.filter(p => (p.k === 0 || p.k === 1) && p.z > camZ + 1.2 && Math.abs(p.x) < (p.z - camZ) * 0.95 + 1.5);
    cand.sort((a, b) => (a.k - b.k) * 3 + Math.hypot(a.x, a.z - HZ) - Math.hypot(b.x, b.z - HZ));
    for (const p of cand) {
      if (fruits.length > 640) break;
      p.fr = [];
      for (const f of (p.k === 0 ? TREES : CLUMPS)[p.a].fruit) {
        const o = p.k === 0 ? { ox: ((f[0] - TW / 2) / TH) * p.s * p.f, oy: ((TH - f[1] - 8) / TH) * p.s, sz: ((2.3 * f[2]) / TH) * p.s, kind: 0 } : { ox: ((f[0] - CW / 2) / CH) * p.s * p.f, oy: ((CH - f[1] - 0.55 * f[2] - 10) / CH) * p.s, sz: ((1.15 * f[2]) / CH) * p.s, kind: 1 };
        p.fr.push(o); fruits.push(Object.assign(o, { p: p, i: -1, T: [0, 0, 0], C: [0, 0, 0], ph: R() * TAU, r1: R(), r2: R(), dep: 1e9, ret: 1e9, pop: 1e9, landed: false }));
      }
    }
  })();
  const swayOf = p => (0.012 * Math.sin(t * 0.8 + p.ph) + 0.005 * Math.sin(t * 1.9 + p.ph * 2.3) + 0.045 * gust(p.x, p.z) + 0.022 * season.wind * Math.sin(t * 2.3 + p.ph)) * (p.k === 0 ? 1 : p.k === 2 ? 3 : 2.2);
  const fruitHome = function (f, rot) { const c = Math.cos(rot), s = Math.sin(rot); return [f.p.x + c * f.ox - s * f.oy, s * f.ox + c * f.oy, f.p.z]; };
  // where the words' strokes run: the words are drawn once, out of sight, their thin strokes a little thickened, and
  // as many points as there is fruit for are spread evenly over the ink (each point drawn to the middle of the ink
  // nearest it, a few times over), so that thick strokes and thin are both filled and none is left out
  function sampleWord(n, two) {
    const FS = 120, lines = two ? WORDS.split(" ") : [WORDS], cw = two ? 520 : 900, lh = Math.round(FS * 1.02), ch = lh * lines.length + 110;
    const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
    const g = cv.getContext("2d", { willReadFrequently: true }); g.font = "500 " + FS + "px " + scriptFam; g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl"; g.fillStyle = g.strokeStyle = "#fff"; g.lineWidth = FS * 0.012; g.lineJoin = "round";
    lines.forEach(function (s, k) { g.fillText(s, cw / 2, 55 + lh * (k + 0.5)); g.strokeText(s, cw / 2, 55 + lh * (k + 0.5)); });
    const px = g.getImageData(0, 0, cw, ch).data, ink = [];
    for (let y = 0; y < ch; y += 2) for (let x = 0; x < cw; x += 2) if (px[(y * cw + x) * 4 + 3] > 110) ink.push(x, y);
    const m = ink.length / 2; if (m < 300) return null;
    n = Math.min(n, Math.floor(m / 4));
    const R = prng(31), cx = new Float32Array(n), cy = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n), sc = new Uint16Array(n);
    for (let k = 0; k < n; k++) { const q = Math.min(m - 1, Math.floor(((k + R()) / n) * m)); cx[k] = ink[q * 2]; cy[k] = ink[q * 2 + 1]; }
    for (let it = 0; it < 9; it++) {
      sx.fill(0); sy.fill(0); sc.fill(0);
      for (let q = 0; q < m; q++) { const x = ink[q * 2], y = ink[q * 2 + 1]; let b = 0, bd = 1e9; for (let k = 0; k < n; k++) { const dx = cx[k] - x, dy = cy[k] - y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; b = k; } } sx[b] += x; sy[b] += y; sc[b]++; }
      for (let k = 0; k < n; k++) if (sc[k]) { cx[k] = sx[k] / sc[k]; cy[k] = sy[k] / sc[k]; } else { const q = Math.floor(R() * m); cx[k] = ink[q * 2]; cy[k] = ink[q * 2 + 1]; }
    }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < n; k++) { x0 = Math.min(x0, cx[k]); x1 = Math.max(x1, cx[k]); y0 = Math.min(y0, cy[k]); y1 = Math.max(y1, cy[k]); }
    const hw = (x1 - x0) / 2, pts = []; for (let k = 0; k < n; k++) pts.push({ x: (cx[k] - (x0 + x1) / 2) / hw, y: -(cy[k] - (y0 + y1) / 2) / hw, line: two && cy[k] > 55 + lh ? 1 : 0 });
    pts.sort((a, b) => a.line - b.line || b.x - a.x);
    return { pts: pts, asp: (y1 - y0) / 2 / hw, gap: Math.sqrt((m * 4) / n) / hw };
  }
  const wordFor = function (two) { const k = two ? 2 : 1; if (!(k in wordCache)) { try { wordCache[k] = sampleWord(Math.min(300, fruits.length), two); } catch { wordCache[k] = null; } } return wordCache[k]; };
  // Laid out again once the lettering has arrived. Also when the load reports a failure: one face in the list (a fallback naming a font this device lacks) can fail while the real one has loaded.
  const relay = function () { if (!dead && W && !writeT) wordFor(W / H < 0.8); };
  try { document.fonts.load("500 120px " + scriptFam, WORDS).then(relay, relay); } catch { /* then the words are set in whatever letters the device has */ }
  function wordStart() {
    const wd = wordFor(W / H < 0.8); word.length = 0;
    for (const f of fruits) { f.i = -1; f.dep = f.ret = 1e9; f.landed = false; f.pop = HOLD_END + 0.4 + f.r1 * (R_STAG + W_FLY - 0.6); }
    if (!wd) return;
    const yaw = cs.yaw, pitch = cs.pitch, fw = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], rt = [Math.cos(yaw), 0, -Math.sin(yaw)], up = cross(fw, rt);
    const D = 4.0, hw = Math.min(0.86, (0.29 * TY) / (wd.asp * TX)), k = hw * TX * D, cy = 0.6 * TY * D, n = wd.pts.length, use = fruits.slice(0, n);
    wordSize = wd.gap * k * 1.2;
    use.sort((a, b) => b.p.x + b.ox - a.p.x - a.ox);                             // the fruit furthest right takes the first letter, and so on across: fewer of them cross
    use.forEach(function (f, i) {
      const q = wd.pts[i], a = q.x * k, b = cy + q.y * k;
      f.i = i; f.dep = (i / n) * W_STAG; f.ret = HOLD_END + (i / n) * R_STAG; f.q = q.x;
      f.T = [cs.x + D * fw[0] + a * rt[0] + b * up[0], cs.y + D * fw[1] + a * rt[1] + b * up[1], cs.z + D * fw[2] + a * rt[2] + b * up[2]];
      f.C = [(f.r1 - 0.5) * 2.4, 0.9 + 1.3 * f.r2, -0.4];
      word.push(f);
    });
  }
  function fruitReset() { word.length = 0; for (const f of fruits) { f.i = -1; f.dep = f.ret = f.pop = 1e9; f.landed = false; } }
  function fruitTick() {
    if (!writeT) return; const wt = t - writeT; if (wt > W_TOTAL + 1) return;
    for (const f of word) if (!f.landed && wt >= f.ret + W_FLY) { f.landed = true; const h = fruitHome(f, swayOf(f.p)); if (project(h[0], h[1], h[2])[2] > 0.5) spray(h[0], h[1], h[2], 1, 0.3, true); }
  }
  const HEART_TINT = [[1, 0.6, 0.16], [0.98, 0.24, 0.3]];
  function fruitsOn(p, rot, col, a, fog) {       // what hangs on a tree or a plant now: fruit, or, once it has been and come back, hearts
    const wt = writeT ? t - writeT : -1, beatK = 1 + 0.12 * Math.exp(-((((t % 1.7) - 0.2) / 0.1) ** 2)), c = [Math.min(col[0], 1), Math.min(col[1], 1), Math.min(col[2], 1)];
    for (const f of p.fr) {
      let hk;
      if (f.i < 0) hk = wt > f.pop ? smooth(f.pop, f.pop + 0.6, wt) : 0;
      else { if (wt >= f.dep && wt < f.ret + W_FLY) continue; hk = wt >= f.ret + W_FLY ? 1 : 0; }
      const h = fruitHome(f, rot);
      if (hk < 1) thing(h[0], h[1], h[2], f.sz, f.kind ? 0.75 : 1, f.kind ? R_BERRY : R_ORANGE, c, a * (1 - hk), rot, 0, 0, fog);
      if (hk > 0) { const tn = HEART_TINT[f.kind], pop = f.i < 0 ? 1 + 0.5 * Math.sin(Math.PI * hk) * (1 - hk) : 1 + 0.6 * Math.exp(-(wt - f.ret - W_FLY) * 4); thing(h[0], h[1], h[2], f.sz * (f.kind ? 1.5 : 1.3) * beatK * pop, 1, R_HEART, [tn[0] * (0.25 + 0.75 * c[0]), tn[1] * (0.25 + 0.75 * c[1]), tn[2] * (0.25 + 0.75 * c[2])], a * hk, 0.14 * Math.sin(t * 1.3 + f.ph), 0, 0, fog * 0.7); }
    }
  }
  function fruitsAir() {                         // and what is in the air: on its way up, in its letter, or on its way home
    if (!writeT) return; const wt = t - writeT; if (wt > W_TOTAL + 1) return;
    const amb = env.amb, c = [Math.min(amb[0], 1), Math.min(amb[1], 1), Math.min(amb[2], 1)], sweep = 1.3 - ((wt - W_STAG - W_FLY) / 2.6) % 1 * 2.6;
    for (const f of word) {
      if (wt < f.dep || wt >= f.ret + W_FLY) continue;
      const back = wt >= f.ret, q = back ? (wt - f.ret) / W_FLY : Math.min((wt - f.dep) / W_FLY, 1), s = q * q * (3 - 2 * q), e = back ? 1 - s : s, u = 1 - e;
      const h = fruitHome(f, swayOf(f.p)), T = f.T, w = 2 * u * e, sp = Math.sin(Math.PI * e) * 0.22, ang = e * 7 + f.ph, hold = e >= 1 ? 1 : 0;
      const x = u * u * h[0] + w * ((h[0] + T[0]) / 2 + f.C[0]) + e * e * T[0] + sp * Math.cos(ang), y = u * u * h[1] + w * ((h[1] + T[1]) / 2 + f.C[1]) + e * e * T[1] + sp * Math.sin(ang) + hold * 0.018 * Math.sin(t * 1.6 + f.ph), z = u * u * h[2] + w * ((h[2] + T[2]) / 2 + f.C[2]) + e * e * T[2];
      const lit = hold * Math.exp(-(((f.q - sweep) / 0.16) ** 2)), sz = lerp(f.sz, wordSize * (f.kind ? 1.2 : 1.05), smooth(0, 0.75, e)) * (1 + 0.28 * lit), hk = back ? smooth(0.12, 0.7, s) : 0, tn = HEART_TINT[f.kind];
      thing(x, y, z, sz * 2.4, 1, R_GLOW, BLACK, 0.2 * smooth(0.5, 1, e), 0, 0, 0, 0);                 // a little shade behind each, so that the word stands clear of a bright sky
      if (lit > 0.02) thing(x, y, z, sz * 2.7, 1, R_GLOW, [1, 0.85, 0.5], 0.4 * lit, 0, 1, 0, 0);
      if (hk < 1) thing(x, y, z, sz, f.kind ? 0.75 : 1, f.kind ? R_BERRY : R_ORANGE, c, 1 - hk, (1 - e) * 2.5 * (f.r1 - 0.5), 0, 0, 0);
      if (hk > 0) thing(x, y, z, sz * 1.35, 1, R_HEART, [tn[0] * (0.25 + 0.75 * c[0]), tn[1] * (0.25 + 0.75 * c[1]), tn[2] * (0.25 + 0.75 * c[2])], hk, 0.2 * Math.sin(t * 2 + f.ph), 0, 0, 0);
    }
  }

  // ---------- rain, for the night of the storm. The drops are not kept one by one: each is a rule, worked out afresh
  // every frame where it is drawn. It falls from above the top of the picture to the ground at its own distance before
  // the eye, again and again, each time somewhere new across the view; so all of the rain costs one drawing.
  const RAIN_MAX = 1300; let rainN = 560;
  const VS_RAIN = `#version 300 es
precision highp float;
uniform vec3 uCam, uCF, uCR, uCU; uniform vec2 uPx, uTan, uFF; uniform float uTime, uRain, uTopK, uAsp, uCount;
in vec2 aQ; in vec4 iA;
out vec2 vQ; out float vA; out vec2 vN;
vec2 hash21(float p){ vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 seen(vec3 w){ vec3 v = w - uCam; float zc = dot(v, uCF); return vec3(dot(v, uCR) / (zc * uTan.x), dot(v, uCU) / (zc * uTan.y), zc); }
void main(){
  float zw = 1.6 + 42. * pow(iA.y, 1.9), speed = 5.0 + 1.6 * iA.w, top = 1.3 + zw * uTopK, every = top / speed;
  float c = uTime / every + iA.z * 61., cyc = floor(c), hw = (zw + 1.) * uTan.x * 1.2, l1 = (hash21(cyc * 0.731 + iA.x * 977.).x * 2. - 1.) * hw;
  vec2 fr = vec2(uFF.y, -uFF.x), base = uCam.xz + uFF * zw; vec3 land = vec3(base.x + fr.x * l1, 0., base.y + fr.y * l1);
  float y = top * (1. - (c - cyc)), len = speed * 0.036; fr *= 0.10;          // it is seen as the line it draws in the twenty-eighth part of a second, leaning with the wind
  vec3 b = seen(vec3(land.x - fr.x * y, y, land.z - fr.y * y)), e = seen(vec3(land.x - fr.x * (y + len), y + len, land.z - fr.y * (y + len)));
  vec2 dv = (e.xy - b.xy) * vec2(uAsp, 1.), n = vec2(-dv.y, dv.x) / max(length(dv), 1e-6);
  float wide = 0.0030 / (b.z * uTan.y) / uPx.y, w = clamp(wide, 0.9, 2.4);
  vec2 p = mix(b.xy, e.xy, aQ.y * .5 + .5) + vec2(n.x / uAsp, n.y) * aQ.x * w * uPx.y;
  float there = smoothstep(0., 0.07, uRain - (float(gl_InstanceID) + .5) / uCount * 0.93) * (0.55 + 0.45 * iA.w);       // more of them as the rain comes on
  vA = there * min(1., 0.3 + wide * 1.3) * exp(-zw / 34.) * smoothstep(0.8, 2.2, b.z) * mix(0.5, 1., smoothstep(1.5, 7., b.z));
  vQ = aQ; vN = p;
  gl_Position = b.z > 0.3 && vA > 0.002 ? vec4(p, 0., 1.) : vec4(2., 2., 0., 1.);
}`;
  const FS_RAIN = `#version 300 es
precision highp float;
uniform vec4 uLightS; uniform float uAsp; uniform vec3 uTint;      // the house's light on the screen: its place, its size, how bright
in vec2 vQ; in float vA; in vec2 vN; out vec4 o;
void main(){
  float along = vQ.y * .5 + .5, a = (1. - abs(vQ.x)) * smoothstep(0., 0.07, along) * (1. - along);
  vec2 dh = (vN - uLightS.xy) * vec2(uAsp, 1.) / uLightS.z; float gold = uLightS.w * exp(-dot(dh, dh));     // near the house the rain is the colour of its windows
  o = vec4(mix(uTint, vec3(1.0, 0.78, 0.44), min(gold, 1.)) * ((0.42 + 1.2 * gold) * a * vA), 0.);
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
  function rainDraw(amount) {
    const P = P_RAIN, fl = Math.hypot(cam.f[0], cam.f[2]), ffx = cam.f[0] / fl, ffz = cam.f[2] / fl, lp = project(0, 0.55, HZ), k = 1 + 2.5 * season.flash;
    gl.useProgram(P.p);
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u);
    gl.uniform2f(P.u("uPx"), 2 / glc.width, 2 / glc.height); gl.uniform2f(P.u("uTan"), TX, TY); gl.uniform2f(P.u("uFF"), ffx, ffz); gl.uniform1f(P.u("uAsp"), W / H);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uRain"), amount); gl.uniform1f(P.u("uCount"), rainN);
    gl.uniform1f(P.u("uTopK"), (cam.f[1] + TY * cam.u[1]) / (fl + TY * (cam.u[0] * ffx + cam.u[2] * ffz)) + 0.04);
    gl.uniform3f(P.u("uTint"), 0.44 * k, 0.52 * k, 0.72 * k);
    gl.uniform4f(P.u("uLightS"), lp[0], lp[1], 2.4 / (Math.max(lp[2], 0.5) * TY), house.lit ? 0.75 : 0);
    gl.bindVertexArray(rainVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rainN);
  }

  // ---------- everything small, for this frame
  const ASP = [TW / TH, CW / CH, 1, LW / LH, 128 / 96, CW / CH, 1, 80 / 156];
  const enc = (hue, fall, snow) => 1 + Math.round(clamp(fall, 0, 1) * 30) + 32 * Math.round(clamp(snow, 0, 1) * 30) + 0.05 + 0.9 * hue;      // a leafy picture's own season, packed into one number for the drawing of it
  function lightSprites(b) { // the light a boat carries, while it still carries it
    const L = b.L, k = b.lit * b.glow, bb = Math.exp(-(((t - b.beat - 0.08) / 0.16) ** 2)), fl = 1 + 0.05 * Math.sin(t * 9.1 + b.yaw0) + 0.04 * Math.sin(t * 15.7);
    if (k <= 0.01) return;
    thing(L[0], L[1], L[2], 1.5 * (1 + 0.3 * bb), 1, R_GLOW, b.tint, 0.2 * k * fl * (1.2 - 0.5 * dawn), 0, 1, 0.8, 0);
    thing(L[0], L[1], L[2], 0.42 * (1 + 0.4 * bb), 1, R_GLOW, [1, 0.9, 0.72], 0.55 * k * fl, 0, 1, 1.2, 0);
    thing(L[0], L[1] + 0.02, L[2], 0.19 * (1 + 0.25 * bb) * (0.85 + 0.15 * b.glow), 1, R_HEART, b.heart, Math.min(k, 1), 0.08 * Math.sin(t * 1.3 + b.yaw0), 0, 1, 0);
    thing(L[0], L[1] + 0.02, L[2], 0.3, 1, R_SPARK, WHITE, 0.4 * k * (0.7 + 0.3 * Math.sin(t * 3.1)), t * 0.25, 1, 0, 0);
  }
  function walkSprites() { // the two lights on their way up the path; and, where it ends, the one light
    if (!walk.on || walk.k <= 0.01) return;
    const k = walk.k, one = smooth(0.9, 1, walk.u), beatK = 1 + 0.25 * Math.exp(-((((t % 1.7) - 0.2) / 0.1) ** 2));
    [A, B].forEach(function (b, i) {
      const p = walk.p[i];
      thing(p[0], p[1], p[2], 1.5 * beatK, 1, R_GLOW, b.tint, 0.22 * k, 0, 1, 0, 0);
      thing(p[0], p[1], p[2], 0.44 * beatK, 1, R_GLOW, [1, 0.9, 0.72], 0.55 * k, 0, 1, 0, 0);
      thing(p[0], p[1], p[2], 0.2 * beatK, 1, R_HEART, b.heart, k, 0.1 * Math.sin(t * 1.3 + i), 0, 0, 0);
      thing(p[0], p[1], p[2], 0.34, 1, R_SPARK, WHITE, 0.45 * k, t * 0.3 + i, 1, 0, 0);
    });
    if (one > 0) { thing(walk.c[0], walk.c[1], walk.c[2], 3.2 * beatK, 1, R_GLOW, [1, 0.76, 0.52], 0.4 * one * k, 0, 1, 0, 0); thing(walk.c[0], walk.c[1], walk.c[2], 0.9, 1, R_GLOW, WHITE, 0.55 * one * k, 0, 1, 0, 0); }
  }
  function lotusDraw(l) {
    const d = l.z - cam.p[2]; if (d < 0.4 || d > VIEW) return;
    const x = l.x + 0.05 * Math.sin(t * 0.4 + l.ph), y = 0.006 * Math.sin(t * 1.3 + l.ph), tilt = 0.05 * Math.sin(t * 0.9 + l.ph * 1.7), fl = 1 + 0.07 * Math.sin(t * 9.1 + l.ph * 3) + 0.05 * Math.sin(t * 15.7 + l.ph * 5), day = 1.25 - 0.6 * dawn;
    thing(x, y + 0.05, l.z, 0.55, 1, R_GLOW, WARM, 0.2 * fl * day, 0, 1, 0.5, 0);
    thing(x, y + 0.062, l.z, 0.15, 1.2, R_LOTUS, [0.95, 0.9, 0.9], 1, tilt, 0, 0.9, haze(d) * 0.6);
    thing(x, y + 0.095, l.z, 0.07 * fl, 0.5, R_FLAME, WHITE, 1, tilt * 0.5 + 0.06 * Math.sin(t * 5.3 + l.ph), 1, 1, 0);
    thing(x, y + 0.07, l.z, 0.18, 1, R_GLOW, [1, 0.86, 0.6], 0.28 * fl, 0, 1, 1.4, 0);
  }
  // The house. It comes up out of the ground where the one light went into it, and when it stands its lights come on:
  // a window of gold, a window of rose, and then the door, which stays open. After that small hearts leave its chimney.
  function homeDraw(p) {
    if (!homeT) return;
    const k = (t - homeT) / HOME_DUR; if (k <= 0) return;
    const q = project(p.x, 0, p.z); if (q[2] < 0.3) return;
    const g = k >= 1 ? 1 : Math.max(backOut(k, 0.45), 0.001), f = (p.s * g) / HOME_H / (q[2] * TY), ts = (k - 1) * HOME_DUR, amb = env.amb;
    const at = function (cx, cy, w, h, rc, col, a, add) { emit(q[0] + ((cx - HOME_W / 2) * f * H) / W, q[1] + (HOME_G - cy) * f, (h / 2) * f, w / h, rc, col, a, 0, add, 0); };
    const knock = Math.exp(-(((t - p.shake - 0.12) / 0.3) ** 2)), live = (1 + 0.045 * Math.sin(t * 6.7) + 0.035 * Math.sin(t * 11.3 + 1.7)) * (1 + 0.8 * knock);
    const on = HOME_ON.map(s => smooth(s, s + 0.5, ts)), fl = on.map((o, i) => o * live * (1 + 0.7 * Math.exp(-(((ts - HOME_ON[i] - 0.42) / 0.28) ** 2))));
    const all = (fl[0] + fl[1] + 2 * fl[2]) / 4, reach = 0.35 + 0.65 * smooth(HOME_ON[2], HOME_ON[2] + 1.8, ts), day = 1.15 - 0.6 * smooth(0.6, 1, dawn);
    at(112, 96, 760, 760, R_GLOW, [1, 0.78, 0.5], 0.6 * smooth(0, 0.15, k) * (1 - smooth(0.7, 1.6, k)), 1);      // the light it is made of, while it rises
    at(112, 100, 800, 800, R_GLOW, HEARTH, 0.34 * all * day, 1);
    at(112, HOME_G + 1, 250, 13, R_GLOW, BLACK, 0.5 * g, 0);
    at(68, HOME_G + 46, 30, 120, R_GLOW, GOLDEN, 0.32 * fl[0] * day, 1); at(156, HOME_G + 46, 30, 120, R_GLOW, ROSE, 0.32 * fl[1] * day, 1);
    at(112, HOME_G + 2 + 135 * reach, 34, 270 * reach, R_GLOWD, HEARTH, 0.75 * fl[2] * day, 1);
    at(112, HOME_H / 2, HOME_W, HOME_H, R_HOME, [amb[0] * 1.12, amb[1] * 1.12, amb[2] * 1.12], 1, 0);
    if (snowAt(0) > 0.01) at(112, HOME_H / 2, HOME_W, HOME_H, R_SNOW, [Math.min(1, amb[0] * 1.12), Math.min(1, amb[1] * 1.12), Math.min(1, amb[2] * 1.12)], smooth(0.05, 0.9, snowAt(0)), 0);
    at(68, 118, 56, 56, R_WIN, [1, 0.96, 0.8], on[0], 0.3); at(156, 118, 56, 56, R_WIN, [1, 0.74, 0.8], on[1], 0.3); at(112, 128, 64, 84, R_DOOR, WHITE, on[2], 0.3);
    at(68, 118, 76, 76, R_GLOW, GOLDEN, 0.26 * fl[0], 1); at(156, 118, 76, 76, R_GLOW, ROSE, 0.3 * fl[1], 1); at(112, 130, 104, 104, R_GLOW, HEARTH, 0.3 * fl[2], 1);
  }
  function gather() {
    nA = nB = nM = 0; nearer = false;
    const cz = cam.p[2], amb = env.amb, lean = pace.lean; let li = 0;
    const boats = function () { nearer = true; lightSprites(B); lightSprites(A); };
    birdsDraw(); flakesDraw(true);
    for (const p of things) {
      const dz = p.z - cz; if (dz > VIEW) continue; if (dz < 0.3) break;
      if (p.k === 6) { homeDraw(p); continue; }
      const q = project(p.x, 0, p.z); if (q[2] < 0.3) continue;
      if (Math.abs(q[0]) - (p.s * ASP[p.k] * 0.5) / (q[2] * TX) > 1.08) continue;
      const fog = haze(q[2]) * 0.95, a = smooth(0.35, 1.2, q[2]) * (1 - smooth(VIEW - 8, VIEW, dz)), w = warmAt(p.x, p.z) * (1.2 - 0.6 * dawn);
      const col = [amb[0] * p.dark + 0.62 * w, amb[1] * p.dark + 0.40 * w, amb[2] * p.dark + 0.16 * w];
      const sw = swayOf({ k: 0, x: p.x, z: p.z, ph: p.ph }), hue = (p.ph / TAU) % 1, sn = snowAt(Math.hypot(p.x, p.z - HZ)), fa = fallAt(p.x);
      if (p.k === 0) {
        const s = p.s, y0 = -(8 / TH) * s;
        thing(p.x, 0.012, p.z, s * 0.1, 7, R_GLOW, BLACK, 0.45 * (1 - fog) * a, 0, 0, 0, 0);
        leafy = enc(hue, fa, sn); stand(p.x, y0, p.z, s, ASP[0] * p.f, R_TREE[p.a][0], col, a, sw, fog, 0); leafy = 0;
        if (p.fr) fruitsOn(p, sw, [col[0] * 1.08, col[1] * 1.08, col[2]], a, fog); else stand(p.x, y0, p.z, s, ASP[0] * p.f, R_TREE[p.a][1], [col[0] * 1.08, col[1] * 1.08, col[2]], a, sw, fog, 0);
      } else if (p.k === 1 || p.k === 5) {
        const s = p.s, y0 = -(10 / CH) * s;
        leafy = enc(hue * 0.4, fa, sn); stand(p.x, y0, p.z, s, ASP[1] * p.f, R_CLUMP[p.a][0], [col[0] * 0.9, col[1] * 0.96, col[2] * 0.98], a, sw * 2.2, fog, 0); leafy = 0;
        if (p.fr) fruitsOn(p, sw * 2.2, col, a, fog); else if (p.k === 1) stand(p.x, y0, p.z, s, ASP[1] * p.f, R_CLUMP[p.a][1], col, a * (1 - 0.75 * sn), sw * 2.2, fog, 0);
      } else if (p.k === 2) { leafy = enc(0.2, fa, sn); stand(p.x, -0.012, p.z, p.s, p.f, R_REED[p.a], col, a, sw * 3 + 0.02 * Math.sin(t * 1.1 + p.ph), fog, 0); leafy = 0; }
      else if (p.k === 7) {       // the two made of snow: they come up when enough of it has fallen, and go when the thaw reaches them
        const g = smooth(0.55, 1, season.snow) * smooth(0.05, 0.6, sn); if (g < 0.02) continue;
        const s = p.s * (g >= 1 ? 1 : backOut(g, 0.5)), c = [Math.min(1, amb[0] + 0.5 * w), Math.min(1, amb[1] + 0.32 * w), Math.min(1, amb[2] + 0.12 * w)], lean = 0.03 * Math.sin(t * 0.7 + p.ph) + (p.f > 0 ? 0.05 : -0.07);
        thing(p.x, 0.012, p.z, s * 0.16, 6, R_GLOW, BLACK, 0.3 * a, 0, 0, 0, 0);
        stand(p.x, -0.01, p.z, s, ASP[7] * p.f, R_SNOWMAN, c, a, lean, fog, 0);
        thing(p.x - Math.sin(lean) * 0.47 * s, 0.47 * s, p.z, s * (40 / 156), 1.6 * p.f, R_SCARF, [p.tint[0] * c[0], p.tint[1] * c[1], p.tint[2] * c[2]], a, lean, 0, 0, fog);
      } else if (p.k === 4) {
        stand(p.x, -0.03 * p.s, p.z, p.s, ASP[4] * p.f, R_ROCK[p.a], col, a, 0, fog, 0.9);
        thing(p.x, 0.01, p.z - 0.05, p.s * 0.22, 6, R_GLOW, [amb[0] * 0.8, amb[1] * 0.86, amb[2]], 0.2 * a * (0.8 + 0.2 * Math.sin(t * 5 + p.x * 9)), 0, 1, 0, 0);
      } else {
        const s = p.s, lx = p.x - p.f * 0.0875 * s, ly = 0.6125 * s, on = p.on, k = Math.exp(-(((t - p.t0 - 0.35) / 0.3) ** 2)) + 0.9 * Math.exp(-(((t - p.flare - 0.1) / 0.25) ** 2));
        const live = (1 + 0.05 * Math.sin(t * 6.7 + p.ph) + 0.04 * Math.sin(t * 11.3 + p.ph * 2)) * (1 + 0.8 * k), day = 1.2 - 0.6 * dawn;
        if (on > 0) thing(lx, ly, p.z, 2.6 * s, 1, R_GLOW, HEARTH, 0.26 * on * live * day, 0, 1, 0, 0);
        stand(p.x, 0, p.z, s, ASP[3] * p.f, R_LAMP, col, a, 0, fog, 0);
        if (on > 0) { stand(p.x, 0, p.z, s, ASP[3] * p.f, R_LAMPLIT, WHITE, a * on, 0, fog * 0.4, 0); thing(lx, ly, p.z, 0.62 * s, 1, R_GLOW, [1, 0.84, 0.56], 0.42 * on * live, 0, 1, 0, 0); }
      }
    }
    while (li < lotus.length) { if (!nearer && lotus[li].z < A.z) boats(); lotusDraw(lotus[li++]); }
    if (!nearer) boats();
    walkSprites(); lifeDraw(); fruitsAir();
    for (const p of sparks) { const a = 1 - p[6] / p[7]; if (p[10]) thing(p[0], p[1], p[2], p[8] * (0.6 + 0.4 * a), 1, R_SPARK, GOLDEN, a, p[9] + p[6] * 0.7, 1, 0.6, 0); else thing(p[0], p[1], p[2], p[8] * 2.2, 1, R_GLOW, [amb[0], amb[1], amb[2] * 1.1], 0.8 * a, 0, 1, 0.8, 0); }
    for (const p of hearts) {
      if (p[6] <= 0) continue;
      const k = p[6] / p[7], a = smooth(0, 0.12, k) * (1 - smooth(0.55, 1, k)), x = p[0] + 0.03 * Math.sin(t * 1.3 + p[9]), col = p[10] ? ROSE : GOLDEN;
      if (!lean) thing(x, p[1], p[2], p[8] * 2.6, 1, R_GLOW, col, 0.2 * a, 0, 1, 0.5, 0);
      thing(x, p[1], p[2], p[8] * (0.7 + 0.3 * smooth(0, 0.3, k)), 1, R_HEART, col, 0.95 * a, 0.22 * Math.sin(t * 1.1 + p[9]), 0, 0.9, 0);
    }
    if (shoot) {
      const s = (t - shoot.t0) / shoot.dur, e = 1 - (1 - s) * (1 - s), a = Math.pow(Math.sin(Math.PI * s), 0.6) * env.night, ca = Math.cos(shoot.a), sa = Math.sin(shoot.a);
      const hx = shoot.x + (ca * shoot.len * e * H) / W, hy = shoot.y + sa * shoot.len * e, tail = 0.05 + 0.75 * shoot.len * (1 - s) * Math.min(1, s * 5), hh = 3.2 / H;
      if (nB + 2 < MAXS) { put(sprB, nB++, hx - (ca * tail * 0.5 * H) / W, hy - sa * tail * 0.5, hh, (tail * 0.5) / hh, R_GLOW, [0.82, 0.9, 1], 0.75 * a, shoot.a, 1, false, 0); put(sprB, nB++, hx, hy, 9 / H, 1, R_GLOW, WHITE, 0.9 * a, 0, 1, false, 0); }
    }
  }

  // ---------- drawing a frame
  const pace = { buf: new Float32Array(512), n: 0, t0: 0, wait: 3000, fN: 0, fSum: 0, per: 0, lim: 0, jank: 0, slow: 0, lean: false, soft: 0, base: 0, was: 0 };
  let seen = 0, reflTex = null, reflFb = null, RW = 2, RH = 2, AMB = 0.26, SKIP = 0;
  const sprBuf = gl.createBuffer(), sprVao = gl.createVertexArray();
  gl.bindVertexArray(sprVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, sprA.byteLength, gl.DYNAMIC_DRAW);
  [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 4, 48]].forEach(a => { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, SPF * 4, a[2]); gl.vertexAttribDivisor(a[0], 1); });
  gl.bindVertexArray(null);
  function sprites(buf, n, k, unit) {
    if (!n) return;
    gl.useProgram(P_SPR.p); gl.uniform1i(P_SPR.u("uAtlas"), unit); gl.uniform1f(P_SPR.u("uAsp"), W / H); gl.uniform3f(P_SPR.u("uFogC"), env.fogS[0] * k, env.fogS[1] * k, env.fogS[2] * k);
    gl.bindVertexArray(sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * SPF));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  const UNIT = [0, 0, 1, 1];
  function boatQuad(b, mirror) { // a boat's picture, set where the boat is; or turned over below its own waterline, for the water
    const q = b.bq; if (!q.ok || (mirror && landT && t > landT + 1)) return;
    put(sprOne, 0, q.cx, mirror ? 2 * q.wl - q.cy : q.cy, q.hh, (q.hw * W) / (q.hh * H), UNIT, mirror ? [0.55, 0.55, 0.6] : WHITE, mirror ? 0.9 : 1, 0, 0, mirror, 0);
    sprites(sprOne, 1, 0, b.unit);
  }
  const ringU = new Float32Array(32), lampU = new Float32Array(24), fishU = new Float32Array(20);
  function render() {
    near.length = 0;
    for (const L of lanterns) if (L.on > 0.01) near.push(L);
    boatPicture(B); boatPicture(A); gather();
    gl.bindFramebuffer(gl.FRAMEBUFFER, reflFb); gl.viewport(0, 0, RW, RH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!(SKIP & 32)) { sprites(sprM, nM, 0.5, U_ATLAS); boatQuad(B, true); boatQuad(A, true); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height); gl.disable(gl.BLEND);
    const P = P_SCENE; gl.useProgram(P.p);
    gl.uniform1i(P.u("uRip"), U_RIP); gl.uniform1i(P.u("uMarble"), U_MARBLE); gl.uniform1i(P.u("uRefl"), U_REFL); gl.uniform1i(P.u("uSdf"), U_SDF);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uAngPx"), (2 * TY) / glc.height); gl.uniform1f(P.u("uNight"), env.night); gl.uniform1f(P.u("uFogD"), env.fogD);
    gl.uniform1f(P.u("uAmb"), AMB); gl.uniform1f(P.u("uLean"), pace.lean ? 1 : 0); gl.uniform1f(P.u("uBoatV"), clamp(A.v / 1.15, 0, 1.7));
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u); gl.uniform2f(P.u("uTan"), TX, TY);
    gl.uniform3fv(P.u("uZen"), env.zen); gl.uniform3fv(P.u("uMid"), env.mid); gl.uniform3fv(P.u("uHor"), env.hor); gl.uniform3fv(P.u("uGlow"), env.glow); gl.uniform3fv(P.u("uSunDir"), env.sun);
    gl.uniform3fv(P.u("uAmbG"), env.ambG); gl.uniform3fv(P.u("uDeep"), env.deep); gl.uniform3fv(P.u("uHill"), env.hill); gl.uniform3fv(P.u("uFogC"), env.fog);
    gl.uniform4f(P.u("uCloud"), env.cloud, pace.lean ? 1 : 0, 0, 0);
    gl.uniform4f(P.u("uCloudT"), 0.31 + t * 0.0062, 0.77 + t * 0.0014, 0.13 - t * 0.0021, 0.52 + t * 0.0047);
    gl.uniform4f(P.u("uMoon"), env.gap[0], env.gap[1], env.gap[2], env.open); gl.uniform3fv(P.u("uMoonX"), env.gx); gl.uniform3fv(P.u("uMoonY"), env.gy); gl.uniform3fv(P.u("uMoonC"), moonC); gl.uniform4f(P.u("uSeas"), season.snow, yearT ? season.bloom : 0.08, season.Rm, season.melt); gl.uniform2f(P.u("uFall"), season.fallX, season.fallOut); gl.uniform3f(P.u("uSky2"), season.bow, season.ray, 0); gl.uniform3f(P.u("uFlash"), season.fx, season.fz, season.flash); gl.uniform1f(P.u("uMoonK"), moonK);
    gl.uniform4f(P.u("uSun"), env.sunD[0], env.sunD[1], env.sunD[2], sunK);
    rings.forEach(function (r, i) { ringU[i * 4] = r[0]; ringU[i * 4 + 1] = r[1]; ringU[i * 4 + 2] = t - r[2]; ringU[i * 4 + 3] = r[3]; });
    gl.uniform4fv(P.u("uRing"), ringU); gl.uniform1i(P.u("uRings"), rings.length);
    near.slice(0, 6).forEach(function (L, i) { lampU[i * 4] = L.x - L.f * 0.0875 * L.s; lampU[i * 4 + 1] = L.z; lampU[i * 4 + 2] = L.on * (1 + 0.05 * Math.sin(t * 6.7 + L.ph)) * (1.2 - 0.6 * dawn); lampU[i * 4 + 3] = 0; });
    gl.uniform4fv(P.u("uLamp"), lampU); gl.uniform1i(P.u("uLamps"), Math.min(near.length, 6));
    koi.forEach(function (k, i) { fishU[i * 4] = k.x; fishU[i * 4 + 1] = k.z; fishU[i * 4 + 2] = k.ang; fishU[i * 4 + 3] = k.ph; });
    gl.uniform4fv(P.u("uFish"), fishU); gl.uniform1i(P.u("uFishN"), pace.lean ? 0 : koi.length);
    gl.uniform4f(P.u("uBoat"), 0, A.z + 0.15, 0, 1);
    const la = walk.on ? walk.p[0] : A.L, lb = walk.on ? walk.p[1] : B.L, lk = (walk.on ? walk.k * 0.7 : A.lit * A.glow) * (1.25 - 0.55 * dawn);
    gl.uniform4f(P.u("uBoatL"), la[0], la[1], la[2], lk); gl.uniform4f(P.u("uBoatL2"), lb[0], lb[1], lb[2], lk);
    const hs = homeT ? t - homeT - HOME_DUR : -9;
    gl.uniform4f(P.u("uHome"), 0, HZ - 1.2, smooth(HOME_ON[0], HOME_ON[2] + 1.5, hs) * (yearT ? 0.64 - 0.14 * smooth(0.6, 1, dawn) : 1.1 - 0.6 * smooth(0.6, 1, dawn)), 0);
    if (!(SKIP & 2)) full();
    if (!(SKIP & 16)) { sprites(sprA, nA, 1, U_ATLAS); boatQuad(B, false); boatQuad(A, false); sprites(sprB, nB, 1, U_ATLAS); }
    if (season.rain > 0.003) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); rainDraw(season.rain); }
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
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
    rainN = Math.round(clamp(560 * Math.sqrt(W / H / 0.46), 560, RAIN_MAX) * (RM ? 0.35 : 1));
    if (reflTex) { gl.deleteTexture(reflTex); gl.deleteFramebuffer(reflFb); }
    RW = Math.max(2, Math.round(glc.width / 2)); RH = Math.max(2, Math.round(glc.height / 2));
    reflTex = tex(U_REFL, RW, RH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, {}); reflFb = target(reflTex);
    if (!warmed) { warmed = true; warm(); }
  }
  let warmed = false;
  function warm() { // everything that draws is used once, on a single point, before the story starts
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.viewport(0, 0, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    sprA.fill(0, 0, SPF); sprites(sprA, 1, 1, U_ATLAS); sprites(sprA, 1, 1, U_BOAT); gl.blendFunc(gl.ONE, gl.ONE); rainDraw(0.5);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  // ---------- a finger, or the mouse
  let pDown = false, pT = 0;
  function touch(nx, ny, first) {
    if (first) for (const b of [A, B]) {
      const lp = project(b.L[0], b.L[1], b.L[2]);
      if (b.lit > 0.5 && lp[2] > 0.3 && Math.hypot(((nx - lp[0]) * W) / H, ny - lp[1]) < Math.max(0.3 / (lp[2] * TY), 44 / H)) { beat(b); return; }
    }
    const g = onGround(nx, ny);
    if (g && Math.hypot(g[0] - cam.p[0], g[1] - cam.p[2]) < 40 && isSea(g[0], g[1])) {       // on the water: a ring, and the boats are sent on
      ring(g[0], g[1], first ? 0.2 : 0.09); pT = t;
      if (!first) return;
      spray(g[0], 0.01, g[1], 5, 0.55, false);
      if (!landT) { const d = Math.hypot(g[0], A.z - g[1]); A.boost = Math.min(A.boost + 0.9 / (1 + d * 0.5), 1.7); A.kick = 0.8 / (1 + d * 0.4); A.kickT = t; }
      return;
    }
    if (!first) return;
    if (g && Math.hypot(g[0] - cam.p[0], g[1] - cam.p[2]) < 30) {       // on the land: the house, a lantern, or only the ground, which lets a small heart go
      if (house.lit && Math.abs(g[0]) < 2.4 && g[1] > HZ - 2) { house.shake = t; chimney(3); return; }
      let best = null, bd = 1.3;
      for (const L of lanterns) { const d = Math.hypot(L.x - g[0], L.z - g[1]); if (L.on > 0.5 && d < bd) { bd = d; best = L; } }
      if (best) { best.flare = t; heartUp(best.x - best.f * 0.0875 * best.s, 0.72 * best.s, best.z, 0.1, 1, 2); }
      else heartUp(g[0], 0.08, g[1], 0.09, rnd() < 0.5 ? 1 : 0, 1);
      return;
    }
    if (house.lit) { house.shake = t; chimney(3); } else if (A.lit > 0.5) beat(A);       // on the sky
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
      + "at " + A.z.toFixed(0) + " of " + Z_SHORE + ", morning " + dawn.toFixed(2) + (yearT ? ", year " + yr.toFixed(2) : "") + ", pictures " + (nA + nB) + "+" + nM + "\n" + String(ri ? gl.getParameter(ri.UNMASKED_RENDERER_WEBGL) : "?").replace(/^ANGLE \(|\)$/g, "").slice(0, 60);
    iN = 0; iSum = 0; iWorst = 0; iLate = 0; iAt = now;
  }

  // ---------- keeping it even. For a device that cannot draw this as fast as its screen asks, three things are done,
  // each only on good evidence, each once, and in this order. A screen that asks for more than eighty pictures a
  // second and gets some of them late shows the lateness as a stutter: there the page settles for every second
  // picture, evenly. A device still late after that draws the same picture with less work: plainer filtering of what
  // lies at a slant far off, plainer clouds, the water's bed left out. And only if that was not enough does it draw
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
