// /hearts-v10, "The Stream": the first of three parts. The spring of /hearts-v9 overflows, and its water goes looking
// for the sea. The golden heart lets one small light fall into a paper boat, and the boat is followed down the stream:
// through the orange grove at dusk, where the lanterns on the banks light one after another ahead of it; over two
// small falls; through a meadow where fireflies gather into a heart over the water and then go with it a while; under
// taller trees as the night comes down and the sky clouds over; and out, at last, onto a wide dark river, where far
// off another light answers its own. There it stops: to be continued.
// The picture is worked out for every pixel from the ray of sight through it (sky, banks, and the water with what it
// mirrors and what lies under it); the trees, the lanterns and every small thing are pictures set into it, and the
// boat is folded from ten triangles.
export function startHeartsV10(root) {
  "use strict";
  const glc = root.querySelector("#hv10-gl");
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
  const RING = HALF.concat(HALF.slice(1, -1).reverse().map(p => [-p[0], p[1]]));
  function inHeart(hx, hy) {
    let c = false;
    for (let i = 0, j = RING.length - 1; i < RING.length; j = i++) {
      const a = RING[i], b = RING[j];
      if ((a[1] > hy) !== (b[1] > hy) && hx < ((b[0] - a[0]) * (hy - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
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
  const U_SDF = 0, U_RIP = 1, U_MARBLE = 2, U_REFL = 3, U_ATLAS = 4, U_BOAT = 5, U_PTS = 6;      // the texture units, one each for the life of the page

  const triBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, triBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const triVao = gl.createVertexArray(); gl.bindVertexArray(triVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const VS_FULL = `#version 300 es
in vec2 aP; out vec2 vUv; out vec2 vNdc;
void main(){ vUv = aP * .5 + .5; vNdc = aP; gl_Position = vec4(aP, 0., 1.); }`;
  function full() { gl.bindVertexArray(triVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // ---------- the stream. It runs away from the eye along z; these say, for any z, where its middle is, which way it
  // is turning, and how wide it is. The shaders are given the same rules in their own language, so that the water is
  // drawn exactly where the boat sails. It starts straight, winds through the garden, straightens, and at Z_OPEN its
  // banks fall away to either side: the river.
  const Z_OPEN = 84, Z_END = 93, WEIR = [24.5, 50.5];
  const envS = z => smooth(8, 20, z) * (1 - smooth(Z_OPEN - 16, Z_OPEN - 3, z));
  const cxS = z => envS(z) * (1.5 * Math.sin(z * 0.115 + 0.6) + 0.7 * Math.sin(z * 0.27 + 2.1));
  const dcxS = z => envS(z) * (0.1725 * Math.cos(z * 0.115 + 0.6) + 0.189 * Math.cos(z * 0.27 + 2.1));
  const hwS = z => { const o = Math.max(z - (Z_OPEN - 6), 0); return 0.84 + 0.13 * Math.sin(z * 0.21 + 1) + 0.07 * o * o + 0.004 * o * o * o; };
  const G_STREAM = `
const float Z_OPEN = ${Z_OPEN.toFixed(1)};
float envS(float z){ return smoothstep(8., 20., z) * (1. - smoothstep(Z_OPEN - 16., Z_OPEN - 3., z)); }
float cxS(float z){ return envS(z) * (1.5 * sin(z * 0.115 + 0.6) + 0.7 * sin(z * 0.27 + 2.1)); }
float dcxS(float z){ return envS(z) * (0.1725 * cos(z * 0.115 + 0.6) + 0.189 * cos(z * 0.27 + 2.1)); }
float hwS(float z){ float o = max(z - (Z_OPEN - 6.), 0.); return 0.84 + 0.13 * sin(z * 0.21 + 1.) + 0.07 * o * o + 0.004 * o * o * o; }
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

  // the boat: its triangles, already placed and coloured, into a picture of its own; nothing of it below the water
  const VS_BOAT = `#version 300 es
precision highp float;
in vec4 aP; in vec3 aC; out vec3 vC; out float vY;
void main(){ vC = aC; vY = aP.w; gl_Position = vec4(aP.xyz, 1.); }`;
  const FS_BOAT = `#version 300 es
precision highp float;
in vec3 vC; in float vY; out vec4 o;
void main(){ if (vY < 0.) discard; o = vec4(vC, 1.); }`;

  // ---------- gold: the healed heart of /hearts-v9, the same gold. Its colours are chosen as they should arrive on the
  // screen; 'untone' turns such a colour into the amount of light that the scene's last step will bring back to it.
  const G_GOLD = `
vec3 untone(vec3 y){ y = clamp(y, 0., 0.985); vec3 a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03; return (b + sqrt(b * b + 0.56 * y * a)) / (2. * a); }
vec3 puff(vec2 g, float sd){ float w = 1. - clamp(-sd / 0.52, 0., 1.); g *= min(1., 1. / max(length(g), 1e-4)); return normalize(vec3(g * w * 1.25, sqrt(max(1. - w * w, 0.)) + 0.10)); }
vec3 goldLook(vec3 n, vec2 q, float glow, float back, float tm){
  vec3 r = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.), L = normalize(vec3(-0.40, 0.62, 0.68));
  float top = smoothstep(-0.40, 0.95, r.y + 0.30 * q.y);
  float sheen = 0.5 + 0.5 * sin(dot(q, vec2(1.7, 2.3)) - tm * 0.5 + 2.2 * n.x);
  float e = 0.14 + 0.84 * top * (0.80 + 0.20 * sheen) + 0.34 * smoothstep(0.30, 1., -r.y) * (1. - n.z) + 0.30 * glow * n.z;
  e -= 0.10 * exp(-pow((r.y + 0.10) / 0.12, 2.)) * (1. - n.z * n.z);
  vec3 c = mix(vec3(0.155, 0.042, 0.004), vec3(0.807, 0.402, 0.034), smoothstep(0., 0.62, e));
  c = mix(c, vec3(1.0, 0.730, 0.223), smoothstep(0.50, 1.0, e));
  float sp = max(dot(r, L), 0.);
  c += vec3(1.0, 0.94, 0.72) * (0.85 * pow(sp, 44.) + 0.16 * pow(sp, 6.));
  c += back * vec3(0.80, 0.88, 1.0) * pow(1. - n.z, 2.6) * (0.50 + 0.50 * n.y) * 0.8;
  return c;
}
`;

  // ---------- the picture itself, worked out for every pixel from the ray of sight through it: sky above the far edge
  // of the world, and below it the ground, which is either bank or water. The water mirrors the sky (more of it the
  // flatter the ray lies) and whatever stands on its banks; where the eye looks down into it, it is clear, and shows
  // its bed of stones with the light moving over them.
  const FS_SCENE = `#version 300 es
precision highp float;
precision highp sampler2D;
${G_STREAM}
${G_GOLD}
in vec2 vNdc; in vec2 vUv; out vec4 o;
uniform float uTime, uAngPx, uNight, uFogD, uAmb, uLean, uBoatV;
uniform vec3 uCam, uCF, uCR, uCU; uniform vec2 uTan;
uniform sampler2D uRip, uMarble, uRefl, uSdf;
uniform vec3 uZen, uMid, uHor, uGlow, uSunDir, uAmbG, uDeep, uHill, uFogC, uWeir;
uniform vec4 uCloud, uCloudT;                     // the clouds: how much of them, (a device short of time), lightning and where it is; and where they have drifted to
uniform vec4 uRing[8]; uniform int uRings;        // rings on the water: where, how old, how strong
uniform vec4 uBoat, uBoatL;                       // the boat: where it is and which way it heads; its light: where, and how bright
uniform vec4 uLamp[6]; uniform int uLamps;        // the lit lanterns nearest
uniform vec4 uFish[5]; uniform int uFishN;        // the fish that go with the boat: where, which way they head, and each one's own time
uniform vec3 uGhP; uniform vec4 uGh;              // the golden heart over the stream's beginning: where; its size, how much it is there, its glow, the light round it
const float DEPTH = 0.30, RS1 = 0.55, RS2 = 1.9; const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8);
const vec3 GOLD = vec3(1.0, 0.74, 0.32), LAMP = vec3(1.0, 0.62, 0.28);

float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float sdH(vec2 h){ return textureLod(uSdf, h / 1.5 * .5 + .5, 0.).r; }

// ----- the sky: dusk going to night, the last light low ahead
vec3 skyBase(vec3 d){
  float h = clamp(d.y, 0., 1.);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.26, h)); c = mix(c, uZen, smoothstep(0.12, 0.8, h));
  float g = max(dot(normalize(d.xz + 1e-5), uSunDir.xz), 0.);
  return c + uGlow * (pow(g, 5.) * exp(-h * 6.5) + 0.22 * exp(-h * 13.)) + vec3(0.50, 0.56, 0.80) * (uCloud.z * 0.05);
}
vec3 hills(vec3 c, vec3 d, float ap){
  float az = atan(d.x, d.z);
  float h1 = 0.019 + 0.008 * sin(az * 4.1 + 1.3) + 0.005 * sin(az * 9.7 + 0.4) + 0.002 * sin(az * 21.3 + 2.1);
  float h2 = 0.008 + 0.004 * sin(az * 6.3 + 4.0) + 0.003 * sin(az * 15.1 + 1.0) + 0.0015 * sin(az * 47. + 0.3);
  c = mix(c, mix(uHill, uFogC, 0.45), (1. - smoothstep(h1 - ap, h1 + ap, d.y)) * 0.88);
  c = mix(c, uHill, 1. - smoothstep(h2 - ap, h2 + ap, d.y));
  return mix(c, uFogC, exp(-max(d.y, 0.) * 70.) * 0.45);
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
// clouds: a layer high up, seen from below and from far off, so that it lies in long shapes that close up toward the
// far edge. The last light reaches their undersides where they are low and thin; lightning shows inside them.
float cloudN(vec2 p, float lod){
  return 0.58 * textureLod(uMarble, p * 0.9 + uCloudT.xy, lod).r + 0.42 * textureLod(uMarble, vec2(p.y, -p.x) * 1.47 + uCloudT.zw, lod + 0.7).a;
}
vec4 clouds(vec3 d, float blur, float ap){
  if (uCloud.x <= 0.002 || d.y <= 0.) return vec4(0.);
  float el = d.y + 0.32; vec2 p = d.xz / el;
  float lod = log2(max((ap + blur) * 276. / (el * el), 1.));
  float n = cloudN(p, lod) * 0.86, th = 0.86 - 0.50 * uCloud.x;
  n += blur <= 0. && uCloud.y < .5 ? 0.14 * textureLod(uMarble, p * 3.3 + uCloudT.xy * 2.6, lod + 1.9).r : 0.07;
  float dens = smoothstep(th, th + 0.25, n);
  if (dens <= 0.) return vec4(0.);
  vec2 az = normalize(d.xz + 1e-5);
  float g = max(dot(az, uSunDir.xz), 0.), low = exp(-d.y * 4.2);
  vec3 lit = uGlow * (0.62 * low * (0.30 + 0.70 * g * g) * (1.2 - 0.85 * dens));
  vec3 body = mix(uMid, uZen, 0.45) * (1.35 - 0.75 * dens) + uHor * 0.07;
  float fz = max(dot(az, vec2(sin(uCloud.w), cos(uCloud.w))), 0.);
  vec3 fl = vec3(0.62, 0.70, 1.0) * (uCloud.z * (0.14 + 1.9 * pow(fz, 10.) * exp(-d.y * 2.6)) * (0.25 + 0.75 * n));
  return vec4(body + lit + fl, dens * 0.96);
}
vec3 sky(vec3 d, float blur, float ap, bool whole){
  vec3 c = skyBase(d);
  vec4 cl = clouds(d, blur, ap);
  if (whole && uNight > 0.01 && cl.a < 0.98) c += vec3(0.80, 0.86, 1.0) * (stars(d, ap) * uNight * (1. - cl.a) * smoothstep(0., 0.07, d.y));
  return hills(mix(c, cl.rgb, cl.a), d, ap + blur);
}

// ----- the golden heart: a flat thing standing over the water where the stream begins, facing up it
vec4 heartPic(vec2 q, float soft){
  if (max(abs(q.x), abs(q.y)) > 2.7) return vec4(0.);
  vec2 qc = clamp(q, -1.45, 1.45);
  float sd = sdH(qc) + length(q - qc), a = clamp(0.5 - sd / soft, 0., 1.);
  vec3 c = vec3(0.);
  if (a > 0.) {
    vec2 e = vec2(max(soft, 0.13), 0.);
    vec2 g = vec2(sdH(qc + e.xy) - sdH(qc - e.xy), sdH(qc + e.yx) - sdH(qc - e.yx)) / (2. * e.x);
    c = untone(goldLook(puff(g, sd), q, uGh.z, 0.3, uTime));
  }
  float d = max(sd, 0.) + soft * 0.5, an = atan(q.y - 0.06, q.x);
  float rays = 0.7 + 0.3 * sin(an * 7. + 1.7 * sin(an * 3. + uTime * 0.21) + uTime * 0.13);
  vec3 cor = vec3(1.0, 0.80, 0.50) * uGh.w * (0.80 * exp(-d * 15.) + 0.40 * exp(-d * 4.) * rays + 0.09 * exp(-d * 1.7)) + vec3(1.0, 0.62, 0.20) * uGh.z * 0.26 * exp(-d * 5.);
  cor = untone(cor) * (1. - smoothstep(1.5, 2.65, length(q - vec2(0., 0.06))));
  return vec4(c * a + cor * (1. - a), a) * uGh.y;
}
vec4 heartSeen(vec3 O, vec3 rd, float pre, float ap){
  if (rd.z < 1e-3) return vec4(0.);
  float tt = (uGhP.z - O.z) / rd.z; if (tt <= 0.) return vec4(0.);
  vec3 X = O + rd * tt;
  return heartPic((X.xy - uGhP.xy) / uGh.x, max((pre + tt) * ap * 1.3 / uGh.x, 1e-4));
}

// ----- the ground
vec3 pebbles(vec2 p, float fp){
  vec4 a = textureLod(uMarble, p * 4.7, log2(max(fp * 1203., 1.)));
  vec4 b = textureLod(uMarble, p * 0.37 + 0.31, log2(max(fp * 95., 1.)));
  vec3 c = mix(vec3(0.22, 0.21, 0.20), vec3(0.46, 0.42, 0.37), b.r) * (0.80 + 0.40 * a.r);
  c = mix(c, vec3(0.44, 0.27, 0.18), smoothstep(0.60, 0.80, b.a) * 0.5);          // some of them russet
  return c * (1. - 0.6 * smoothstep(0.80, 0.97, a.g));                           // and the dark between one stone and the next
}
vec3 lamps(vec2 p){ // the warm light that falls at a place: lanterns, the boat's light, and at the start the heart's
  vec3 l = vec3(0.);
  for (int i = 0; i < 6; i++) { if (i >= uLamps) break; vec2 dv = p - uLamp[i].xy; l += LAMP * (uLamp[i].z * 2.3 / (1. + dot(dv, dv) * 1.1)); }
  vec2 db = p - uBoatL.xz, dh = p - uGhP.xz;
  return l + GOLD * (uBoatL.w * 1.5 / (1. + dot(db, db) * 1.5) + uGh.y * uGh.w * 0.5 / (1. + dot(dh, dh) * 0.16));
}
vec3 bankCol(vec3 P, float e, float fp){
  float n1 = textureLod(uMarble, P.xz * 0.11, log2(max(fp * 28., 1.))).r;
  vec4 m2 = textureLod(uMarble, P.xz * 0.83 + 0.4, log2(max(fp * 212., 1.)));
  vec3 g = mix(vec3(0.016, 0.060, 0.030), vec3(0.060, 0.135, 0.045), n1) * (0.6 + 0.8 * m2.b) * (0.8 + 0.4 * m2.a);
  vec2 q = P.xz * 11., c = floor(q), h = hash22(c);                              // small flowers in the grass, where the eye is near enough to see them
  float sp = step(h.x, 0.10) * smoothstep(0.5, 0.9, e) * (1. - smoothstep(0.13, 0.2, length(fract(q) - 0.25 - 0.5 * hash22(c + 7.3)))) * (1. - smoothstep(0.003, 0.010, fp));
  g = mix(g, mix(vec3(0.62, 0.60, 0.52), vec3(0.62, 0.30, 0.36), step(0.55, h.y)), sp);
  g = mix(g, pebbles(P.xz, fp) * 0.8, 1. - smoothstep(0.0, 0.30 + 0.25 * n1, e));      // and stones where it comes down to the water
  return g * (uAmbG + lamps(P.xz));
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
vec2 wakeSlope(vec2 p, out float churn){ // what the boat leaves behind it: two lines opening, and the water stirred between them
  vec2 dv = p - uBoat.xy, f = uBoat.zw, rt = vec2(f.y, -f.x);
  float s = -dot(dv, f), u = dot(dv, rt); churn = 0.;
  if (s < -0.5 || s > 7. || abs(u) > 3.2) return vec2(0.);
  float k = uBoatV * smoothstep(-0.45, 0.1, s) * exp(-s * 0.9) * 0.6;
  float a = abs(u) - 0.10 - 0.34 * (s + 0.3), w = 0.045 + 0.03 * s, arm = -(a / w) * exp(-a * a / (w * w));
  churn = k * exp(-u * u / 0.012) * exp(-s * 0.9);
  return (rt * sign(u) * 0.9 - f * 0.3) * (arm * k);
}
vec3 waterCol(vec3 P, vec3 d, float e, float fp, float dist, out vec4 mir){
  vec2 sp = vec2(P.x - cxS(P.z), P.z);
  float lip = 0., foam = 0.;
  for (int i = 0; i < 3; i++) { float dz = P.z - uWeir[i]; lip = max(lip, smoothstep(-1.6, -0.05, dz) * step(dz, 0.)); foam = max(foam, step(0., dz) * exp(-dz * 1.5)); }
  float open = smoothstep(Z_OPEN - 5., Z_OPEN + 8., P.z), far = smoothstep(3., 18., dist);
  float l1 = log2(max(fp * RS1 * 256., 1.)), l2 = log2(max(fp * RS2 * 256., 1.));
  vec2 s = (textureLod(uRip, sp * RS1 - vec2(0., uTime * 0.42), l1).rg - .5) + (textureLod(uRip, ROT * (sp * RS2 - vec2(0., uTime * 1.7)), l2).rg - .5) * ROT * 0.55;
  s *= uAmb * mix(1., 0.5, far) * (1. - 0.75 * lip) * (1. + 0.6 * open);
  s.y += open * 0.045 * sin(P.z * 0.9 + uTime * 0.9 + 0.6 * sin(P.x * 0.23));     // the long slow waves of the river, coming in
  float churn; s += ringSlope(P.xz) + wakeSlope(P.xz, churn);
  if (foam > 0.01) s += (textureLod(uRip, sp * 3.1 - vec2(0., uTime * 2.6), l2 + .7).rg - .5) * (foam * 1.4);
  vec3 n = normalize(vec3(-s.x, 1., -s.y));
  vec3 r = reflect(d, n); r.y = abs(r.y) + 0.003; r = normalize(r);
  float F = clamp(0.03 + 1.05 * pow(1. - max(dot(-d, n), 0.), 5.), 0., 1.);
  vec3 rs = sky(r, 0.004 + 0.02 * far, uAngPx, false);
  if (uGh.y > 0.) { vec4 hm = heartSeen(P, r, dist, uAngPx * 2.5 + 0.004); rs = rs * (1. - hm.a) + hm.rgb; }
  // under it: the bed, where the eye looks down into clear water
  vec3 body = uDeep;
  vec2 db = P.xz - uBoatL.xz; float bl = uBoatL.w / (1. + dot(db, db) * 1.3);
  if (far < 1. && uLean < .5) {
    float dep = 0.03 + DEPTH * smoothstep(0., 0.55, -e);
    vec3 tr = refract(d, n, 0.75); float path = dep / max(-tr.y, 0.25); vec2 bp = P.xz + tr.xz * path;
    vec2 cu = vec2(bp.x - cxS(P.z), bp.y);
    float c1 = textureLod(uRip, cu * 0.62 - vec2(0., uTime * 0.24), l1 + 1.).r, c2 = textureLod(uRip, ROT * cu * 0.8 + vec2(uTime * 0.06, -uTime * 0.29), l1 + 1.).g;
    float caus = pow(max(1. - abs(c1 - c2) * 7., 0.), 2.);                       // the net of light that moving water lays on its bed
    vec3 lw = lamps(bp), lit = uAmbG * 0.32 + 0.035 + (uAmbG * 0.32 + lw * 0.45) * (0.4 + 1.15 * caus);
    vec3 bed = pebbles(bp, fp); float gh = 0., gs = 0.;
    // hearts of gold lying among the stones
    vec2 hq = cu * 1.45, hc = floor(hq), hh = hash22(hc + 3.1);
    if (hh.x < 0.34 && fp < 0.05) {
      float an = (hh.y - .5) * 1.6, hs = 0.075 + 0.05 * fract(hh.x * 7.3); vec2 hl = (fract(hq) - 0.3 - 0.4 * hash22(hc + 9.7)) / hs;
      hl = vec2(cos(an) * hl.x - sin(an) * hl.y, sin(an) * hl.x + cos(an) * hl.y);
      if (max(abs(hl.x), abs(hl.y)) < 1.4) { gs = sdH(hl); gh = (1. - smoothstep(-0.05, 0.05, gs)) * (1. - smoothstep(0.02, 0.05, fp)); }
    }
    vec3 under = bed * lit * vec3(0.62, 0.93, 1.0);
    under = mix(under, vec3(1.0, 0.72, 0.26) * ((0.16 + 0.5 * uAmbG.g + 0.5 * dot(lw, vec3(0.33))) * (0.55 + 0.6 * smoothstep(-0.7, -0.05, gs)) * (0.8 + 0.5 * caus)), gh);
    // and the fish, between the bed and the eye
    vec2 pf = P.xz + tr.xz * (path * 0.45);
    for (int i = 0; i < 5; i++) {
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
    body = mix(body, mix(uDeep, under, exp(-path * 0.65)), 1. - far);
  } else body += GOLD * bl * 0.10;
  vec3 c = mix(body, rs, F);
  // the boat's light on the surface itself: points of gold that come and go with the ripples
  vec3 L = uBoatL.xyz - P; float dl = length(L);
  c += GOLD * (uBoatL.w * (6. * pow(max(dot(r, L / dl), 0.), 60.) + 0.05) / (1. + dl * dl * 0.9));
  float fn = textureLod(uMarble, sp * vec2(1.3, 0.45) - vec2(0., uTime * 0.9), l1).r;
  float fm = clamp(foam * (0.30 + 1.4 * fn) + churn * (0.4 + fn) * 0.6, 0., 1.);
  c = mix(c, (uAmbG * 1.9 + lamps(P.xz) * 0.5 + 0.02) * vec3(0.86, 0.92, 1.0), fm * 0.85);
  c *= mix(0.55, 1., smoothstep(0., 0.07, -e));                                   // the bank's own shadow, where they meet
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
    float sx = P.x - cxS(P.z), sg = sx < 0. ? -1. : 1., o2 = max(P.z - (Z_OPEN - 6.), 0.);
    float sl = sg * dcxS(P.z) + 0.0273 * cos(P.z * 0.21 + 1.) + 0.14 * o2 + 0.012 * o2 * o2, inv = inversesqrt(1. + sl * sl);
    float e = (abs(sx) - hwS(P.z)) * inv;
    vec2 v = normalize(g.xz), ge = vec2(sg, -sl) * inv;                           // how wide a pixel is across the water's edge here
    float w = clamp(length(vec2(dot(ge, vec2(v.y, -v.x)) * t * ap, dot(ge, v) * fp)) * 0.8, 1e-4, 0.6), wk = smoothstep(-w, w, e);
    vec3 gc = vec3(0.);
    if (wk < 1.) { vec4 m; gc = waterCol(P, g, min(e, 0.), fp, t, m); mir = m * (1. - wk) * (1. - sk); }
    if (wk > 0.) gc = mix(gc, bankCol(P, max(e, 0.), fp), wk);
    gc = mix(gc, skyBase(normalize(vec3(g.x, 0.012, g.z))), 1. - exp(-pow(t / uFogD, 1.35)));      // far off it is taken by the haze
    col = mix(gc, col, sk);
  }
  if (uGh.y > 0.) { vec4 hp = heartSeen(uCam, d, 0., ap); col = col * (1. - hp.a) + hp.rgb; }
  col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14);
  if (mir.z > 0.) { vec4 m = texture(uRefl, vUv + mir.xy); col = col * (1. - m.a * mir.z) + m.rgb * mir.z; }       // what stands on the banks, and the lights, as the water shows them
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

  // ---------- the small pictures, all on one sheet: orange trees and strawberry plants (each twice over, and each in
  // two layers, leaves and fruit), a lantern on its post and the same lantern lit, reeds, stones, and the lights: a
  // glow, a flame, a glint, a small heart, a paper lotus.
  const ATW = 2048, ATH = 1024, OX = 1640, OY = 716, TW = 448, TH = 512, CW = 384, CH = 288;
  const rect = (x, y, w, h) => [x / ATW, 1 - (y + h) / ATH, (x + w) / ATW, 1 - y / ATH];
  const R_GLOW = rect(OX, OY, 128, 128), R_FLAME = rect(OX + 132, OY, 48, 96), R_SPARK = rect(OX + 220, OY, 64, 64), R_LOTUS = rect(OX, OY + 132, 192, 160), R_HEART = rect(OX + 292, OY + 2, 100, 100);
  const R_TREE = [[rect(16, 16, TW, TH), rect(480, 16, TW, TH)], [rect(944, 16, TW, TH), rect(1408, 16, TW, TH)]];
  const R_CLUMP = [[rect(16, 544, CW, CH), rect(416, 544, CW, CH)], [rect(816, 544, CW, CH), rect(1216, 544, CW, CH)]];
  const LW = 96, LH = 160, RW_ = 160, RH_ = 160;
  const R_WING = [rect(880, 848, 128, 160), rect(1024, 848, 128, 160)], R_BODY = rect(1168, 848, 32, 112);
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
  function drawAtlas() {
    const c = document.createElement("canvas"); c.width = ATW; c.height = ATH; const g = c.getContext("2d");
    const into = function (x, y, w, h, f) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(); g.restore(); };
    TREES.forEach(function (T, i) { into(16 + 928 * i, 16, TW, TH, () => paintTree(g, T, false)); into(480 + 928 * i, 16, TW, TH, () => paintTree(g, T, true)); });
    CLUMPS.forEach(function (C, i) { into(16 + 800 * i, 544, CW, CH, () => paintClump(g, C, false)); into(416 + 800 * i, 544, CW, CH, () => paintClump(g, C, true)); });
    into(16, 848, LW, LH, () => paintLamp(g)); into(128, 848, LW, LH, () => paintLampLit(g));
    into(240, 848, RW_, RH_, () => paintReed(g, 71)); into(416, 848, RW_, RH_, () => paintReed(g, 93));
    into(880, 848, 128, 160, () => paintWing(g, 0)); into(1024, 848, 128, 160, () => paintWing(g, 1)); into(1168, 848, 32, 112, () => paintBody(g));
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
  // the boat's own picture: drawn larger than it will be shown, so that its folds have clean edges
  const BN = 512, boatTex = tex(U_BOAT, BN, BN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { mips: true }), boatFb = target(boatTex);
  { const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, BN, BN); gl.bindFramebuffer(gl.FRAMEBUFFER, boatFb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }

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
  let nA = 0, nB = 0, nM = 0, nearer = false;
  function put(buf, n, cx, cy, hh, asp, rc, col, a, rot, add, flip, fog) { // a negative 'asp' turns the picture over, left to right
    const o = n * SPF;
    buf[o] = cx; buf[o + 1] = cy; buf[o + 2] = (hh * asp * H) / W; buf[o + 3] = hh;
    buf[o + 4] = rc[0]; buf[o + 5] = flip ? rc[3] : rc[1]; buf[o + 6] = rc[2]; buf[o + 7] = flip ? rc[1] : rc[3];
    buf[o + 8] = col[0]; buf[o + 9] = col[1]; buf[o + 10] = col[2]; buf[o + 11] = a; buf[o + 12] = rot; buf[o + 13] = add; buf[o + 14] = fog || 0; buf[o + 15] = 0;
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
  const WARM = [1, 0.72, 0.38], WHITE = [1, 1, 1], GOLDEN = [1, 0.76, 0.36], ROSE = [1, 0.5, 0.56], BLACK = [0, 0, 0], HEARTH = [1, 0.70, 0.36], FIREFLY = [0.82, 1, 0.42];

  // ---------- time, and the story. It is told by where the boat is, not by the clock: a hand on the water sends the
  // boat on faster, and everything along the stream happens as it gets there.
  let t = 0, dead = false, raf = 0, last = 0;
  const T_DROP = 1.5, T_LAND = 4.2, T_GO = 5.0, HEART_AT = [0, 2.5, 6.4], HEART_U = 0.44, START_Z = 3.0, EYE = 1.0, BACK = 2.9, VIEW = 50;
  const boat = { head: 0, z: START_Z, x: 0, off: 0, voff: 0, v: 0, boost: 0, yaw: 0, roll: 0, pitch: 0, y: 0, kick: 0, kickT: -9, lit: 0, glow: 1, beat: -9, fell: [-9, -9], wet: [0, 0], landed: false, endT: 0, L: [0, 0.2, START_Z] };
  const rings = [], hearts = [], sparks = [], motes = [];
  function ring(x, z, amp) { rings.push([x, z, t, amp]); if (rings.length > 8) rings.shift(); }
  const heartUp = function (x, y, z, size, kind, n) { for (let k = 0; k < (n || 1); k++) hearts.push([x + (rnd() - 0.5) * 0.1, y, z, (rnd() - 0.5) * 0.12, 0.2 + rnd() * 0.14, 0, -k * 0.18, 2.6 + rnd() * 1.4, size * (0.8 + 0.4 * rnd()), rnd() * TAU, kind]); };
  const spray = function (x, y, z, n, power, gold) { for (let k = 0; k < n; k++) { const a = rnd() * TAU, s = (0.2 + rnd() * 0.6) * power; sparks.push([x, y, z, Math.cos(a) * s * 0.5, (0.5 + rnd() * 0.9) * power, Math.sin(a) * s * 0.5, 0, 0.5 + rnd() * 0.5, gold ? 0.07 + rnd() * 0.06 : 0.02 + rnd() * 0.02, rnd() * TAU, gold ? 1 : 0, gold ? 0.6 : 4.2]); } };

  // ---------- what stands along the stream, laid out once: orange trees in ranks on both banks, strawberry plants and
  // reeds at the water, stones at the two falls, and the lanterns, one every few steps on alternate banks.
  const things = [], lanterns = [];
  (function () {
    const R = prng(4242), biome = z => (z < 30 ? 0 : z < 58 ? 1 : 2), thin = z => 1 - smooth(Z_OPEN - 13, Z_OPEN - 1, z);
    for (let z = 7; z < Z_OPEN; z += 2.5) for (const side of [-1, 1]) for (let rank = 0; rank < 3; rank++) {
      const b = biome(z), zz = z + (side > 0 ? 1.25 : 0) + rank * 0.8 + (R() - 0.5) * 0.9, keep = R(), size = (b === 2 ? 2.9 : 2.3) + 0.7 * R(), off = hwS(zz) + 1.3 + rank * 2.3 + R() * 0.7, ph = R() * TAU;
      if (keep > thin(zz) * (b === 1 && rank === 0 ? 0.5 : 1)) continue;
      things.push({ k: 0, x: cxS(zz) + side * off, z: zz, s: size, f: -side, a: (rank + (side > 0 ? 1 : 0) + Math.round(z)) % 2, ph: ph, fruit: b !== 2 || keep < 0.3, dark: b === 2 ? 0.74 : 1 });
    }
    for (let z = 5; z < Z_OPEN - 3; z += 1.15) for (const side of [-1, 1]) {
      const b = biome(z), zz = z + R() * 0.9, u = R(), far = R(), size = 0.3 + 0.18 * R(), ph = R() * TAU, fl = R();
      if (u > [0.55, 0.92, 0.35][b] * thin(zz)) continue;
      things.push({ k: u < 0.12 ? 5 : 1, x: cxS(zz) + side * (hwS(zz) + 0.2 + far * (b === 1 ? 1.5 : 0.5)), z: zz, s: size, f: fl < 0.5 ? -1 : 1, a: Math.round(u * 97) % 2, ph: ph, dark: 1 });
    }
    for (let z = 4; z < Z_OPEN + 1; z += 0.85) for (const side of [-1, 1]) {
      const zz = z + R() * 0.7, u = R(), size = 0.5 + 0.35 * R(), ph = R() * TAU, o = R();
      if (u > 0.42) continue;
      things.push({ k: 2, x: cxS(zz) + side * (hwS(zz) - 0.03 + 0.12 * o), z: zz, s: size, f: side, a: u < 0.2 ? 0 : 1, ph: ph, dark: 1 });
    }
    for (const wz of WEIR) for (const side of [-1, 1]) for (let k = 0; k < 2; k++) things.push({ k: 4, x: cxS(wz) + side * hwS(wz) * (k ? 0.52 + 0.1 * R() : 0.97), z: wz + 0.04 + 0.1 * R(), s: k ? 0.2 + 0.08 * R() : 0.34 + 0.1 * R(), f: side, a: k, ph: 0, dark: 1 });
    for (let z = 11.5, i = 0; z < Z_OPEN - 7; z += 4.4, i++) { const side = i % 2 ? 1 : -1, L = { k: 3, x: cxS(z) + side * (hwS(z) + 0.42), z: z, s: 1.18, f: side, on: 0, t0: 0, sent: false, lit: false, flare: -9, ph: R() * TAU, dark: 1 }; lanterns.push(L); things.push(L); }
    things.sort((a, b) => b.z - a.z);               // the far ones are drawn first
  })();
  // a few of the paper lotuses that carried lights on the pool have gone over its lip too, and drift down ahead of the boat
  const lotus = [66, 57, 44, 33, 21, 15, 9.5].map((z, i) => ({ z: z, z0: z, lat: (i % 2 ? 1 : -1) * (0.42 + 0.1 * (i % 3)), ph: i * 1.7, v: 0.3 + 0.05 * (i % 3) }));

  // ---------- fireflies. Most of them keep to a place of their own. Some, in the meadow, come together over the water
  // as the boat draws near and make a heart of themselves; when the eye passes through it they break, and go with the
  // boat a while before they are left behind.
  const ZF = 41, HEART_C = [cxS(ZF), 1.66, ZF], HEART_S = 0.8, FF = [];
  let burstT = 0;
  (function () {
    const R = prng(909);
    for (let i = 0; i < 84; i++) {
      const z = i % 2 ? 30 + R() * 28 : 13 + R() * (Z_OPEN - 22), side = R() < 0.5 ? -1 : 1, lat = R() < 0.3 ? (R() * 2 - 1) * hwS(z) * 0.8 : side * (hwS(z) + R() * 2.4);
      FF.push({ g: 0, h: [cxS(z) + lat, 0.2 + R() * 1.3, z], ph: R() * TAU, w: 0.5 + R() * 0.9, bl: 0.7 + R() * 1.1, s: 0.8 + 0.5 * R(), sc: -9 });
    }
    const pts = []; for (let k = 0; k < 46; k++) pts.push(RING[Math.floor((k / 46) * RING.length)]);
    for (let k = 0; pts.length < 62 && k < 4000; k++) { const hx = R() * 2 - 1, hy = R() * 2 - 1; if (inHeart(hx, hy) && !pts.some(p => Math.hypot(p[0] - hx, p[1] - hy) < 0.25)) pts.push([hx, hy]); }
    for (const q of pts) {
      const z = ZF + (R() - 0.5) * 9, side = R() < 0.5 ? -1 : 1;
      FF.push({ g: 1, h: [cxS(z) + side * (hwS(z) + 0.2 + R() * 2.2), 0.2 + R() * 1.2, z], tg: q, ph: R() * TAU, w: 0.5 + R() * 0.9, bl: 0.7 + R() * 1.1, s: 0.9 + 0.4 * R(), k: 1.1 + R() * 1.7, orb: [R() * TAU, 0.42 + R() * 0.8, 0.14 + R() * 0.8, (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.8)], sc: -9, free: false });
    }
    for (const f of FF) f.p = f.h.slice();
  })();
  let formK = 0;
  function fliesTick(dt) {
    formK = smooth(ZF - 19, ZF - 10.5, boat.z);
    if (!burstT && cam.p[2] > ZF - 1.1) burstT = t;
    const a = burstT ? t - burstT : -1;
    for (const f of FF) {
      const wx_ = f.h[0] + 0.42 * Math.sin(t * f.w + f.ph), wy = f.h[1] + 0.2 * Math.sin(t * f.w * 1.3 + f.ph * 2), wz = f.h[2] + 0.42 * Math.cos(t * f.w * 0.8 + f.ph * 1.7);
      if (!f.g || f.free) { f.p[0] = wx_; f.p[1] = wy; f.p[2] = wz; continue; }
      let dx, dy, dz, k = f.k;
      if (a < 0) { // toward its place in the heart, as the boat nears
        const hx = HEART_C[0] + f.tg[0] * HEART_S, hy = HEART_C[1] + f.tg[1] * HEART_S + 0.02 * Math.sin(t * 2 + f.ph);
        dx = lerp(wx_, hx, formK); dy = lerp(wy, hy, formK); dz = lerp(wz, HEART_C[2], formK); k = 0.8 + f.k * 0.5;
      } else if (a < 1.1) { // it breaks: outward, and on down the stream
        const e = a * 2.2; dx = HEART_C[0] + f.tg[0] * HEART_S * (1 + e); dy = Math.max(HEART_C[1] + f.tg[1] * HEART_S * (1 + 0.5 * e), 0.2); dz = HEART_C[2] + 3.6 * a; k = 5;
      } else if (a < 15) { // round the boat
        const th = f.orb[0] + f.orb[3] * t; dx = boat.x + Math.cos(th) * f.orb[1]; dy = f.orb[2] + 0.1 * Math.sin(t * 1.7 + f.ph); dz = boat.z + 0.5 + Math.sin(th) * f.orb[1] * 1.3; k = f.k;
      } else { f.free = true; f.h = [f.p[0], Math.min(f.p[1] + 0.3, 1.4), f.p[2]]; f.ph -= t * f.w; continue; }       // and left to itself where it was
      const q = 1 - Math.exp(-dt * k);
      f.p[0] += (dx - f.p[0]) * q; f.p[1] += (dy - f.p[1]) * q; f.p[2] += (dz - f.p[2]) * q;
    }
  }

  // ---------- the hour, and the weather: dusk when the boat sets out, night by the meadow, and cloud coming over as
  // it nears the river. Everything that needs to know the colour of the light asks here.
  const tone = v => (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
  const env = { zen: [0, 0, 0], mid: [0, 0, 0], hor: [0, 0, 0], glow: [0, 0, 0], ambG: [0, 0, 0], deep: [0, 0, 0], hill: [0, 0, 0], fog: [0, 0, 0], fogS: [0, 0, 0], amb: [1, 1, 1], night: 0, cloud: 0.3, fogD: 24, sun: norm([0.24, 0, 0.97]) };
  function envAt(z) {
    const n = smooth(14, 56, z), s = smooth(60, Z_OPEN + 3, z);
    env.zen = mix3(mix3([0.020, 0.036, 0.125], [0.006, 0.009, 0.028], n), [0.006, 0.008, 0.020], s);
    env.mid = mix3(mix3([0.20, 0.13, 0.33], [0.020, 0.026, 0.066], n), [0.034, 0.040, 0.076], s);
    env.hor = mix3(mix3([0.86, 0.42, 0.25], [0.060, 0.058, 0.115], n), [0.052, 0.060, 0.104], s);
    env.glow = mix3(mix3([0.95, 0.50, 0.16], [0.045, 0.040, 0.075], n), [0.010, 0.012, 0.020], s);
    env.ambG = mix3(mix3([0.86, 0.76, 0.90], [0.34, 0.42, 0.66], n), [0.22, 0.27, 0.42], s);
    env.deep = mix3([0.014, 0.058, 0.078], [0.005, 0.020, 0.036], n);
    env.hill = mix3([0.034, 0.034, 0.072], [0.008, 0.010, 0.024], n);
    env.fog = mix3(env.hor, env.mid, 0.4); env.fogS = env.fog.map(tone);
    env.amb = mix3(mix3([1.0, 0.90, 0.93], [0.60, 0.68, 0.92], n), [0.46, 0.52, 0.70], s);
    env.night = n * (1 - 0.85 * s); env.cloud = lerp(0.30, 0.95, s); env.fogD = lerp(24, 19, s);
  }
  const haze = d => 1 - Math.exp(-Math.pow(d / env.fogD, 1.35));
  const wx = { rain: 0, flash: 0, amp: 0, az: 0.2, flashT: -9, next: 1e9, zi: 0, force: null };
  const FLASH_Z = [72, 80], pulse = a => Math.exp(-((a / 0.09) ** 2)) + Math.exp(-(((a - 0.3) / 0.09) ** 2));
  let farK = 0, farGlow = 0, farTap = -9, ended = false, shoot = null;
  const FAR = [cxS(Z_END) + 9, 0.16, Z_END + 70];
  function strike(k, az) { wx.flashT = t; wx.amp = k; wx.az = az === undefined ? (rnd() - 0.5) * 1.1 : az; }
  function weatherTick() {
    if (wx.zi < FLASH_Z.length && boat.z > FLASH_Z[wx.zi]) { strike(0.35 + 0.2 * wx.zi, wx.zi ? 0.35 : -0.3); wx.zi++; }        // far off, before the river: light without sound
    if (boat.endT && t > wx.next) { strike(0.7 + 0.5 * rnd()); wx.next = t + 7 + rnd() * 8; }
    const a = t - wx.flashT;
    wx.flash = a < 0 || a > 1.4 ? 0 : wx.amp * (Math.exp(-a * 9) + 0.8 * Math.exp(-(((a - 0.22) / 0.05) ** 2)) + 0.5 * Math.exp(-(((a - 0.4) / 0.07) ** 2)));
    wx.rain = wx.force !== null ? wx.force : boat.endT ? 0.6 * smooth(boat.endT + 5.5, boat.endT + 12, t) : 0;
    if (boat.endT) {                                  // the other light, far out on the river: it shows, and then the two of them answer one another
      const b = t - boat.endT - 4.2, ph = b > 0 ? b % 4.6 : -1;
      farK = smooth(boat.endT + 1.6, boat.endT + 4.2, t);
      farGlow = farK * (0.5 + (ph >= 0 ? 0.9 * pulse(ph - 0.2) : 0) + 1.1 * pulse(t - farTap));
      boat.glow = 1 + (ph >= 0 ? 0.55 * pulse(ph - 1.7) : 0);
      if (!ended && t > boat.endT + 8.5) { ended = true; root.classList.add("end"); }
    }
  }

  // ---------- the boat: where it is on the stream, how it sits in the water
  function sail(dt) {
    const go = smooth(T_GO, T_GO + 4, t);
    let v = 1.15 * go * (1 - smooth(Z_END - 10, Z_END, boat.z));
    for (const wz of WEIR) v *= boat.z < wz ? 1 + 0.45 * smooth(-2.2, 0, boat.z - wz) : 1 + 0.7 * Math.exp(-(boat.z - wz) * 1.2);       // the water quickens toward a fall, and below it
    boat.boost *= Math.exp(-dt * 0.8); v += boat.boost * go * (1 - smooth(Z_END - 5, Z_END - 1, boat.z));
    const z0 = boat.z; boat.v = v; boat.z += v * dt;
    WEIR.forEach(function (wz, i) { if (z0 < wz && boat.z >= wz) { boat.fell[i] = t; boat.wet[i] = t + 0.26; } });
    boat.wet.forEach(function (w, i) { if (w && t > w) { boat.wet[i] = 0; ring(boat.x, boat.z + 0.25, 0.2); spray(boat.x, 0.02, boat.z + 0.3, 16, 1.1, false); } });
    if (!boat.endT && boat.z > Z_END - 3) { boat.endT = t; wx.next = t + 4.6; }
    const lim = Math.min(hwS(boat.z) - 0.36, 0.9), wob = 0.10 * Math.sin(t * 0.37 + 1.3) + 0.06 * Math.sin(t * 0.83);
    boat.voff += ((wob - boat.off) * 2.2 - boat.voff * 1.6) * dt; boat.off = clamp(boat.off + boat.voff * dt, -lim, lim);
    boat.x = cxS(boat.z) + boat.off;
    boat.head += (Math.atan(dcxS(boat.z) + boat.voff / Math.max(v, 0.6)) - boat.head) * (1 - Math.exp(-dt * 3));
    boat.yaw = boat.head + 0.78 + 0.24 * Math.sin(t * 0.23 + 0.3) + 0.1 * Math.sin(t * 0.51 + 2);       // a paper boat does not keep its bow to the stream: it goes down it a little sideways, turning slowly
    let pitch = 0, y = 0;
    for (const f of boat.fell) { const a = t - f; if (a < 3) { pitch += -0.42 * Math.exp(-(((a - 0.16) / 0.15) ** 2)) + 0.2 * Math.exp(-(((a - 0.55) / 0.22) ** 2)) - 0.07 * Math.exp(-(((a - 1.0) / 0.3) ** 2)); y -= 0.06 * Math.exp(-(((a - 0.3) / 0.2) ** 2)); } }
    const sw = smooth(Z_OPEN - 4, Z_OPEN + 6, boat.z), kq = boat.kick * Math.exp(-(t - boat.kickT) * 1.5);
    boat.pitch = pitch + 0.02 * Math.sin(t * 1.3) + sw * 0.07 * Math.sin(t * 0.9 + 0.5) + kq * 0.09 * Math.sin((t - boat.kickT) * 7);
    boat.roll = 0.045 * Math.sin(t * 1.7) + 0.03 * Math.sin(t * 2.9 + 1) - 0.35 * boat.voff + sw * 0.06 * Math.sin(t * 0.7) + kq * 0.15 * Math.sin((t - boat.kickT) * 6);
    boat.y = y + 0.01 * Math.sin(t * 2.1) + sw * 0.03 * Math.sin(t * 0.9);
    boat.lit = smooth(T_LAND - 0.05, T_LAND + 0.7, t);
    if (!boat.landed && t >= T_LAND) { boat.landed = true; boat.kick = 1; boat.kickT = t; ring(boat.x, boat.z, 0.15); spray(boat.L[0], boat.L[1], boat.L[2], 12, 0.5, true); }
  }
  function beat() { // a finger on the boat's light: it beats once, and lets a small heart go
    boat.beat = t; heartUp(boat.L[0], boat.L[1] + 0.1, boat.L[2], 0.11, 0, 1);
    if (boat.endT) farTap = t + 1.1;
  }

  // The boat is folded as a paper boat is: a hull of two sides that meet in a point at each end, and the peak standing
  // in the middle of it. Ten triangles; the paper takes the colour of the hour, and the light it carries shows through it.
  const BL = 0.86, BW = 0.36, SINK = 0.03, LIGHT_AT = [0, 0.215, -0.15], PAPER = [0.97, 0.94, 0.87];
  const BV = { Bt: [0, 0.215, BL / 2], St: [0, 0.215, -BL / 2], ML: [-BW / 2, 0.135, 0], MR: [BW / 2, 0.135, 0], Kf: [0, 0, 0.2], Ka: [0, 0, -0.2], A: [0, 0.43, 0], F: [0, 0.035, 0.21], Af: [0, 0.035, -0.21], PL: [-0.075, 0.02, 0], PR: [0.075, 0.02, 0] };
  const TRIS = [[BV.Kf, BV.Bt, BV.ML], [BV.Kf, BV.ML, BV.Ka], [BV.Ka, BV.ML, BV.St], [BV.Kf, BV.MR, BV.Bt], [BV.Kf, BV.Ka, BV.MR], [BV.Ka, BV.St, BV.MR], [BV.F, BV.A, BV.PL], [BV.PL, BV.A, BV.Af], [BV.F, BV.PR, BV.A], [BV.PR, BV.Af, BV.A]];
  const boatV = new Float32Array(TRIS.length * 21), boatBuf = gl.createBuffer(), boatVao = gl.createVertexArray();
  gl.bindVertexArray(boatVao); gl.bindBuffer(gl.ARRAY_BUFFER, boatBuf); gl.bufferData(gl.ARRAY_BUFFER, boatV.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); gl.bindVertexArray(null);
  const bq = { cx: 0, cy: 0, hw: 0.1, hh: 0.1, ok: false };       // where the boat's picture goes on the screen
  let bRot = [1, 0, 1, 0, 1, 0];
  function toWorld(v) {
    const x1 = v[0] * bRot[0] - v[1] * bRot[1], y1 = v[0] * bRot[1] + v[1] * bRot[0];               // heeling
    const y2 = y1 * bRot[2] + v[2] * bRot[3], z2 = -y1 * bRot[3] + v[2] * bRot[2];                  // bow up or down
    return [boat.x + x1 * bRot[4] + z2 * bRot[5], boat.y - SINK + y2, boat.z - x1 * bRot[5] + z2 * bRot[4]];   // heading
  }
  function boatPose() {
    bRot = [Math.cos(boat.roll), Math.sin(boat.roll), Math.cos(boat.pitch), Math.sin(boat.pitch), Math.cos(boat.yaw), Math.sin(boat.yaw)];
    boat.L = toWorld(LIGHT_AT);
  }
  function boatPicture() {
    const wv = TRIS.map(tr => tr.map(toWorld)), pr = wv.map(tr => tr.map(v => project(v[0], v[1], v[2])));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; bq.ok = true;
    for (const tr of pr) for (const p of tr) { if (p[2] < 0.25) bq.ok = false; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    if (!bq.ok) return;
    bq.cx = (x0 + x1) / 2; bq.cy = (y0 + y1) / 2; bq.hw = (x1 - x0) * 0.54 + 2 / W; bq.hh = (y1 - y0) * 0.54 + 2 / H;
    const C = toWorld([0, 0.13, 0]), hk = heartLight(boat.x, boat.z), lk = boat.lit * boat.glow * (1 + 0.5 * Math.exp(-(((t - boat.beat - 0.08) / 0.16) ** 2)));
    let o = 0;
    wv.forEach(function (tr, i) {
      const a = tr[0], b = tr[1], c = tr[2]; let n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
      const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      if (n[0] * (m[0] - C[0]) + n[1] * (m[1] - C[1]) + n[2] * (m[2] - C[2]) < 0) n = [-n[0], -n[1], -n[2]];                // now it points away from the boat's middle
      const inside = i < 6 && n[0] * (cam.p[0] - m[0]) + n[1] * (cam.p[1] - m[1]) + n[2] * (cam.p[2] - m[2]) < 0;           // the eye sees the hull's inner face
      if (inside) n = [-n[0], -n[1], -n[2]];
      const up = 0.5 + 0.5 * n[1], sun = Math.max(n[0] * env.sun[0] + n[2] * env.sun[2], 0), amb = (inside ? 0.26 : 0.34) + 0.36 * up;
      tr.forEach(function (v, j) {
        const dx = boat.L[0] - v[0], dy = boat.L[1] - v[1], dz = boat.L[2] - v[2], dl = Math.hypot(dx, dy, dz) || 1e-3;
        const warm = lk * (inside ? 1.9 : 0.85) * (0.45 + 0.55 * Math.abs((dx * n[0] + dy * n[1] + dz * n[2]) / dl)) / (1 + (dl / 0.21) ** 2);
        const p = pr[i][j];
        boatV[o++] = (p[0] - bq.cx) / bq.hw; boatV[o++] = (p[1] - bq.cy) / bq.hh; boatV[o++] = ((p[2] - z0) / (z1 - z0 + 1e-6)) * 1.6 - 0.8; boatV[o++] = v[1];
        boatV[o++] = Math.min(1, PAPER[0] * (env.amb[0] * amb + tone(env.glow[0]) * 0.3 * sun + 1.0 * warm + 0.9 * hk * up));
        boatV[o++] = Math.min(1, PAPER[1] * (env.amb[1] * amb + tone(env.glow[1]) * 0.3 * sun + 0.80 * warm + 0.66 * hk * up));
        boatV[o++] = Math.min(1, PAPER[2] * (env.amb[2] * amb + tone(env.glow[2]) * 0.3 * sun + 0.52 * warm + 0.3 * hk * up));
      });
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, boatFb); gl.viewport(0, 0, BN, BN); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P_BOAT.p); gl.bindVertexArray(boatVao); gl.bindBuffer(gl.ARRAY_BUFFER, boatBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, boatV);
    gl.drawArrays(gl.TRIANGLES, 0, TRIS.length * 3);
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0 + U_BOAT); gl.generateMipmap(gl.TEXTURE_2D);
  }

  // ---------- warm light. How much of it reaches a place: from the lit lanterns, from the boat's own light, and at the
  // beginning from the golden heart.
  const near = [];                                    // the lit lanterns the eye can see, for this frame
  const heartK = () => 1 - smooth(HEART_AT[2] - 1.4, HEART_AT[2] - 0.4, cam.p[2]);
  function heartLight(x, z) { const d = Math.hypot(x - HEART_AT[0], z - HEART_AT[2]); return d < 10 ? heartK() * (1 - d / 10) ** 2 : 0; }
  function warmAt(x, z) {
    let w = heartLight(x, z) * 0.8;
    for (const L of near) { const d = Math.hypot(x - L.x, z - L.z); if (d < 3.4) w += L.on * (1 - d / 3.4) ** 2; }
    const d = Math.hypot(x - boat.x, z - boat.z); if (d < 2.4) w += 0.7 * boat.lit * (1 - d / 2.4) ** 2;
    return Math.min(w, 1.3);
  }

  // ---------- the eye. It follows the boat down the stream from a little behind and above, looking on ahead of it,
  // and is never quite still.
  const cs = { x: 0, yaw: 0 };
  let PITCH = 10.5 * RAD;
  function eye(dt) {
    const cz = boat.z - BACK, tz = boat.z + 5.5;
    const k = 1 - Math.exp(-dt * 2.2);
    cs.x += (lerp(cxS(cz), boat.x, 0.45) - cs.x) * k; cs.yaw += (Math.atan2(lerp(cxS(tz), boat.x, 0.35) - cs.x, tz - cz) - cs.yaw) * (1 - Math.exp(-dt * 1.8));
    let drop = 0, dip = 0;
    for (const wz of WEIR) { const a = (cz - wz) / 1.3; if (a > -0.4 && a < 3) { drop -= 0.07 * Math.exp(-(((a - 0.25) / 0.24) ** 2)); dip += 0.022 * Math.exp(-(((a - 0.2) / 0.3) ** 2)); } }
    const live = RM ? 0.3 : 1, open = 1 - smooth(T_GO + 0.5, T_GO + 7, t);
    const pitch = PITCH - 4 * RAD * open + dip * live + live * 0.007 * Math.sin(t * 0.31 + 1), yaw = cs.yaw + live * 0.012 * Math.sin(t * 0.23);
    cam.p = [cs.x + live * 0.05 * Math.sin(t * 0.19 + 2), EYE + live * (0.02 * Math.sin(t * 0.27) + drop), cz];
    cam.f = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]; cam.r = [Math.cos(yaw), 0, -Math.sin(yaw)]; cam.u = cross(cam.f, cam.r);
  }

  function reset() {
    t = 0; seed = 20270313;
    Object.assign(boat, { head: 0, z: START_Z, x: 0, off: 0, voff: 0, v: 0, boost: 0, yaw: 0, roll: 0, pitch: 0, y: 0, kick: 0, kickT: -9, lit: 0, glow: 1, beat: -9, fell: [-9, -9], wet: [0, 0], landed: false, endT: 0 });
    rings.length = hearts.length = sparks.length = motes.length = 0; burstT = 0; farK = farGlow = 0; farTap = -9; ended = false; shoot = null; root.classList.remove("end");
    for (const L of lanterns) { L.on = 0; L.t0 = 0; L.sent = false; L.lit = false; L.flare = -9; }
    for (const f of FF) { if (f.g) f.free = false; f.p = f.h.slice(); }
    lotus.forEach(l => { l.z = l.z0; });
    Object.assign(wx, { rain: 0, flash: 0, flashT: -9, next: 1e9, zi: 0, amp: 0 });
    lifeReset(); cs.x = 0; cs.yaw = 0; envAt(boat.z); boatPose(); eye(1);
  }

  function tick(dt) {
    t += dt;
    sail(dt); boatPose(); envAt(boat.z); eye(dt); weatherTick(); fliesTick(dt); lifeTick(dt);
    // the lanterns: the boat's light sends a spark on ahead to each as it comes within reach, and where the spark lands the lantern lights
    for (const L of lanterns) {
      if (!L.sent && boat.lit > 0.5 && L.z - boat.z < 10.5) { L.sent = true; L.t0 = t + 0.95; motes.push({ from: boat.L.slice(), L: L, t0: t, dur: 0.95 }); }
      if (L.sent && t >= L.t0) { L.on = smooth(0, 0.7, t - L.t0); if (!L.lit) { L.lit = true; L.next = t + 2.5 + rnd() * 3; flyNew(L.x - L.f * 0.0875 * L.s, 0.74 * L.s, L.z, ROSE); }
        if (t > L.next && L.z > cam.p[2] && L.z < cam.p[2] + 24) { L.next = t + 3 + rnd() * 3.5; heartUp(L.x - L.f * 0.0875 * L.s, 0.74 * L.s, L.z, 0.085, rnd() < 0.5 ? 1 : 0, 1); } }
    }
    for (let k = motes.length - 1; k >= 0; k--) if (t > motes[k].t0 + motes[k].dur) motes.splice(k, 1);
    for (const l of lotus) if (l.z < Z_OPEN + 4) l.z += l.v * dt;
    for (let k = sparks.length - 1; k >= 0; k--) { const p = sparks[k]; p[6] += dt; p[4] -= p[11] * dt; p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; if (p[6] > p[7] || p[1] < 0) { if (p[1] < 0 && !p[10] && rnd() < 0.3) ring(p[0], p[2], 0.04); sparks.splice(k, 1); } }
    for (let k = hearts.length - 1; k >= 0; k--) { const p = hearts[k]; p[6] += dt; if (p[6] > 0) { p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; } if (p[6] > p[7]) hearts.splice(k, 1); }
    for (let k = rings.length - 1; k >= 0; k--) if (t - rings[k][2] > 5) rings.splice(k, 1);
    if (shoot && t > shoot.t0 + shoot.dur) shoot = null;
  }

  // ---------- what goes with the boat. Butterflies: each begins as a small heart (the first few leave the boat's
  // light as it lands, and every lantern lets one go as it lights); the heart rises a little way and opens, and the
  // butterfly keeps the boat company, now and then settling on the peak of it. Blossom, which here is small hearts
  // too: it comes off the trees on the moving air, turns over as it falls, and what lands on the water is carried down
  // with it. A small heart leaves the boat's light every little while. And under the clear water, fish.
  const EGG = 1.2, HATCH = 0.9, FLY_MAX = 14, FLY_TINT = [[1, 0.6, 0.16], [1, 0.84, 0.36], [1, 0.58, 0.68], [0.62, 0.84, 1], [1, 0.97, 0.9]], PETAL_COL = [[1, 0.72, 0.78], [1, 0.93, 0.9], [1, 0.8, 0.52], [1, 0.6, 0.66]];
  const flies = [], petals = [];
  let flyN = 0, perchAt = 0, percher = null, flownOff = false, firstFlies = false, nextPetal = 0, nextTrail = 0, nextStar = 0;
  const gust = (x, z) => Math.pow(Math.max(0, Math.sin(t * 0.42 + z * 0.13 + x * 0.2)), 6);       // a breath of air that comes down the stream now and then
  const koi = [0, 1, 2, 3, 4].map(i => ({ lead: -1.6 + i * 1.25, ph: 1.3 + i * 2.17, x: 0, z: 0, ang: 0 }));
  function flyNew(x, y, z, from) {
    const i = flyN++;
    flies.push({ p: [x, y, z], born: t, ph: rnd() * TAU, tint: FLY_TINT[i % FLY_TINT.length], from: from, size: 0.1 + rnd() * 0.04, art: i % 2, fp: 0, fr: 27 + rnd() * 8, k: 1.1 + rnd() * 0.9,
      orb: [rnd() * TAU, 0.3 + rnd() * 0.62, 0.32 + rnd() * 0.85, (rnd() < 0.5 ? -1 : 1) * (0.3 + rnd() * 0.5)], lead: -0.4 + rnd() * 3.2, h: [0, 1], open: 0.06, away: false, far: false, hold: null });
    const live = flies.filter(b => !b.away); if (live.length > FLY_MAX) live[0].away = true;       // the oldest is left behind
  }
  function lifeReset() { flies.length = petals.length = 0; flyN = 0; perchAt = 14; percher = null; flownOff = firstFlies = false; nextPetal = 6; nextTrail = T_LAND + 2; nextStar = 30; for (const L of lanterns) L.next = 0; }
  function lifeTick(dt) {
    if (!firstFlies && t > T_LAND + 0.25) { firstFlies = true; for (let k = 0; k < 5; k++) flyNew(boat.L[0] + (rnd() - 0.5) * 0.5, boat.L[1] + 0.05 + rnd() * 0.15, boat.L[2] + (rnd() - 0.5) * 0.4, GOLDEN); }
    if (boat.lit > 0.9 && t > nextTrail) { nextTrail = t + 1.1 + rnd() * 0.9; heartUp(boat.L[0], boat.L[1] + 0.08, boat.L[2], 0.07, rnd() < 0.3 ? 1 : 0, 1); }
    if (env.night > 0.45 && env.cloud < 0.5 && !shoot && t > nextStar) { const side = rnd() < 0.5 ? -1 : 1; shoot = { t0: t, x: side * (0.2 + rnd() * 0.6), y: 0.55 + rnd() * 0.35, a: (side > 0 ? -0.5 : Math.PI + 0.5) + (rnd() - 0.5) * 0.5, len: 0.2 + rnd() * 0.15, dur: 0.55 + rnd() * 0.3 }; nextStar = t + 7 + rnd() * 9; }
    // butterflies
    const apex = toWorld(BV.A);
    if (boat.endT && !flownOff && t > boat.endT + 5.5) { flownOff = true; percher = null; flies.forEach(function (b, i) { b.away = b.far = true; b.go = t + i * 0.25; }); }       // at the river they leave the boat, for the other light
    if (!flownOff && t > perchAt) {
      if (percher) { percher = null; perchAt = t + 4 + rnd() * 5; }
      else { const c = flies.filter(b => !b.away && t - b.born > EGG + HATCH + 1.5); if (c.length) { percher = c[Math.floor(rnd() * c.length)]; perchAt = t + 5 + rnd() * 3; } else perchAt = t + 2; }
    }
    for (let i = flies.length - 1; i >= 0; i--) {
      const b = flies[i], age = t - b.born;
      if (age < EGG + HATCH) { const k = age < EGG ? 1 : 0.35; b.p[1] += 0.2 * dt * k; b.p[0] += 0.03 * Math.sin(t * 1.3 + b.ph) * dt; b.open = lerp(0.06, 1, smooth(0, 1, (age - EGG) / HATCH)); continue; }
      let tg, k = b.k, sit = false;
      if (b.far) { tg = t > b.go ? [b.p[0] + (FAR[0] - b.p[0]) * 0.03 + 0.3, 0.7 + b.orb[2] * 1.2, b.p[2] + 2.6] : b.p; k = 0.9; if (b.p[2] > cam.p[2] + 44) { flies.splice(i, 1); continue; } }
      else if (b.away) { if (!b.hold) b.hold = [b.p[0], b.p[1] + 0.2, b.p[2]]; tg = [b.hold[0] + 0.5 * Math.sin(t * 0.6 + b.ph), b.hold[1] + 0.2 * Math.sin(t * 0.9 + b.ph), b.hold[2] + 0.5 * Math.cos(t * 0.5 + b.ph)]; if (b.p[2] < cam.p[2] - 0.3) { flies.splice(i, 1); continue; } }
      else if (b === percher) { tg = [apex[0], apex[1] + 0.05, apex[2]]; k = 3.2; sit = Math.hypot(b.p[0] - tg[0], b.p[1] - tg[1], b.p[2] - tg[2]) < 0.07; }
      else { const th = b.orb[0] + b.orb[3] * t; tg = [boat.x + Math.cos(th) * b.orb[1], b.orb[2] + 0.14 * Math.sin(t * 0.9 + b.ph), boat.z + b.lead + Math.sin(th) * b.orb[1] * 1.3]; }
      const q = 1 - Math.exp(-dt * k), px = b.p[0], py = b.p[1], pz = b.p[2];
      if (sit) { b.p = tg; b.open += (0.55 + 0.42 * Math.sin(t * 2.4 + b.ph) - b.open) * Math.min(1, dt * 6); b.h[0] += (0 - b.h[0]) * Math.min(1, dt * 5); b.h[1] += (1 - b.h[1]) * Math.min(1, dt * 5); continue; }
      b.fp += dt * b.fr; b.open = 0.1 + 0.9 * (0.5 + 0.5 * Math.cos(b.fp));
      b.p[0] += (tg[0] - px) * q + (0.22 * Math.cos(t * 2.3 + b.ph) + 0.5 * gust(px, pz)) * dt; b.p[1] = Math.max(b.p[1] + (tg[1] - py) * q + 0.3 * Math.sin(b.fp) * dt, 0.05); b.p[2] += (tg[2] - pz) * q;
      const a = project(px, py, pz), c = project(b.p[0], b.p[1], b.p[2]), hx = ((c[0] - a[0]) * W) / H, hy = c[1] - a[1], l = Math.hypot(hx, hy) || 1, hk = 1 - Math.exp(-dt * 6);
      b.h[0] += (hx / l - b.h[0]) * hk; b.h[1] += (hy / l + 0.5 - b.h[1]) * hk;
    }
    // blossom
    if (t > nextPetal && petals.length < (pace.lean ? 14 : 30) && boat.z < Z_OPEN - 6) {
      nextPetal = t + 0.22 + rnd() * 0.3;
      const z = boat.z + 2 + rnd() * 15, side = rnd() < 0.5 ? -1 : 1;
      petals.push({ p: [cxS(z) + side * (hwS(z) + 0.3 + rnd() * 1.5), 1.0 + rnd() * 1.5, z], v: [-side * (0.12 + rnd() * 0.3), -(0.15 + rnd() * 0.1), -(0.05 + rnd() * 0.3)], age: 0, ph: rnd() * TAU, w1: 1.2 + rnd() * 1.3, w2: 2.6 + rnd() * 2.6, size: 0.05 + rnd() * 0.035, on: 0, life: 0, lat: 0, col: PETAL_COL[Math.floor(rnd() * PETAL_COL.length)] });
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const q = petals[i]; q.age += dt;
      if (q.on === 1) { q.p[2] += 0.78 * dt; q.p[0] = cxS(q.p[2]) + q.lat + 0.03 * Math.sin(t * 0.7 + q.ph); }       // on the water: it goes down with the stream
      if (q.on) { if (q.age > q.life || q.p[2] < cam.p[2]) petals.splice(i, 1); continue; }
      const g = gust(q.p[0], q.p[2]);
      q.p[0] += (q.v[0] + 0.22 * Math.sin(t * q.w1 + q.ph) + 0.5 * g) * dt; q.p[1] += q.v[1] * (0.7 + 0.5 * Math.sin(t * q.w2 + q.ph * 1.3)) * dt; q.p[2] += (q.v[2] + 0.5 * g) * dt;
      if (q.p[2] < cam.p[2] + 0.2 || q.age > 20) { petals.splice(i, 1); continue; }
      if (q.p[1] <= 0.01) { q.age = 0; if (edgeAt(q.p[0], q.p[2]) < -0.05) { q.on = 1; q.life = 10; q.lat = q.p[0] - cxS(q.p[2]); ring(q.p[0], q.p[2], 0.035); } else { q.on = 2; q.life = 3 + rnd() * 3; } q.p[1] = 0.008; }
    }
    // fish: they keep near the light, now ahead of the boat and now beside it
    for (const k of koi) {
      const z = boat.z + k.lead + 1.5 * Math.sin(t * 0.23 + k.ph), hw = Math.min(hwS(z), 1.6), x = cxS(z) + hw * 0.62 * Math.sin(t * 0.31 + k.ph * 1.9);
      if (dt > 0 && (k.x || k.z)) { const a = Math.atan2(x - k.x, z - k.z), d = Math.atan2(Math.sin(a - k.ang), Math.cos(a - k.ang)); k.ang += d * Math.min(1, dt * 4); }
      k.x = x; k.z = z;
    }
  }
  function lifeDraw() {
    const dim = lerp(1, 0.8, env.night);
    for (const q of petals) {
      const d = q.p[2] - cam.p[2]; if (d < 0.3 || d > VIEW - 10) continue;
      const fog = haze(d) * 0.7;
      if (q.on) { const a = smooth(0, 0.3, q.age) * (1 - smooth(q.life - 1.6, q.life, q.age)); thing(q.p[0], q.p[1], q.p[2], q.size * 0.42, 2.3, R_HEART, [q.col[0] * dim, q.col[1] * dim, q.col[2] * dim], 0.92 * a, 0.1 * Math.sin(q.ph * 3), 0, 0, fog); }
      else thing(q.p[0], q.p[1], q.p[2], q.size, 0.3 + 0.7 * Math.abs(Math.sin(t * q.w2 + q.ph)), R_HEART, [q.col[0] * dim, q.col[1] * dim, q.col[2] * dim], 0.92 * smooth(0, 0.6, q.age), 0.9 * Math.sin(t * q.w1 + q.ph) + q.ph, 0, q.p[1] < 0.7 ? 0.6 : 0, fog);
    }
    for (const b of flies) {
      const p = project(b.p[0], b.p[1], b.p[2]); if (p[2] < 0.3 || nB + 5 > MAXS) continue;
      const age = t - b.born, u = clamp((age - EGG) / HATCH, 0, 1), far = 1 - smooth(26, 40, p[2]);
      if (u < 1) {                                    // the heart it comes from: it grows as it rises, and folds away as the wings come out of it
        const k = clamp(age / EGG, 0, 1), ha = smooth(0, 0.15, k) * (1 - smooth(0.1, 0.62, u)), hs = b.size * (0.5 + 0.45 * k);
        if (ha > 0) { thing(b.p[0], b.p[1], b.p[2], hs * 2.8, 1, R_GLOW, b.from, 0.24 * ha, 0, 1, 0.5, 0); thing(b.p[0], b.p[1], b.p[2], hs * (1 + 0.25 * u), 1 - 0.55 * smooth(0, 0.6, u), R_HEART, b.from, 0.95 * ha, 0.16 * Math.sin(t * 1.1 + b.ph) * (1 - u), 0, 0.9, 0); }
        if (u <= 0) continue;
      }
      const hh = Math.max(b.size / 2 / (p[2] * TY), 2.5 / H), a = smooth(0.02, 0.5, u) * far, rot = Math.atan2(-b.h[0], b.h[1]), c = Math.cos(rot), s = Math.sin(rot), w = b.open, hw = hh * 0.8 * w, col = [b.tint[0] * dim, b.tint[1] * dim, b.tint[2] * dim];
      const m = b.p[1] < 0.9 ? project(b.p[0], -b.p[1], b.p[2]) : null;
      put(sprB, nB++, p[0], p[1], hh * 2.4, 1, R_GLOW, b.tint, 0.14 * a, 0, 1, false, 0);
      for (let side = -1; side <= 1; side += 2) {
        const ox = side * 0.875 * hw, oy = 0.05 * hh;
        put(sprB, nB++, p[0] + ((c * ox - s * oy) * H) / W, p[1] + s * ox + c * oy, hh, side * 0.8 * w, R_WING[b.art], col, a, rot, 0, false, 0);
        if (m && nM < MAXS) put(sprM, nM++, m[0] + ((c * ox + s * oy) * H) / W, m[1] - s * ox - c * oy, hh, side * 0.8 * w, R_WING[b.art], col, 0.6 * a, -rot, 0, true, 0);
      }
      put(sprB, nB++, p[0] + (s * 0.257 * hh * H) / W, p[1] - c * 0.257 * hh, hh * 0.72, 32 / 112, R_BODY, WHITE, a, rot, 0, false, 0);
    }
  }

  // ---------- rain, for the end. The drops are not kept one by one: each is a rule, worked out afresh every frame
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
  float len = speed * 0.036; vec2 fr = vec2(uFF.y, -uFF.x) * 0.07;            // it is seen as the line it draws in the twenty-eighth part of a second, leaning a little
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
  // where a drop has just landed: a small ring that opens and goes
  const VS_PLASH = `#version 300 es
precision highp float;
${G_RAIN}
out vec2 vQ; out vec2 vK;
void main(){
  vec3 land, was; float y, speed, since, every; fall(land, y, speed, was, since, every);
  float age = since / min(0.4, every * 0.9), r = 0.012 + 0.05 * sqrt(clamp(age, 0., 1.));
  vec3 c = seen(was), f = seen(vec3(was.x + uFF.x * r, 0., was.z + uFF.y * r));
  float hx = r / (c.z * uTan.x), raw = abs(c.y - f.y), hy = max(raw, uPx.y * 0.8);
  vK = vec2(age, there() * exp(-c.z / 20.) * min(1., raw / (uPx.y * 0.8)) * 1.6); vQ = aQ;
  gl_Position = age < 1. && c.z > 0.5 && vK.y > 0.004 ? vec4(c.xy + aQ * vec2(max(hx, uPx.x * 1.2), hy), 0., 1.) : vec4(2., 2., 0., 1.);
}`;
  const FS_PLASH = `#version 300 es
precision highp float;
uniform vec3 uTint;
in vec2 vQ; in vec2 vK; out vec4 o;
void main(){
  float d = length(vQ), g = (d - 0.74) / 0.16;
  o = vec4(uTint * ((exp(-g * g) * (1. - vK.x) * 0.26 + exp(-d * d * 9.) * (1. - smoothstep(0., 0.3, vK.x)) * 0.45) * vK.y), 0.);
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
  function rainDraw(P) {
    const fl = Math.hypot(cam.f[0], cam.f[2]), ffx = cam.f[0] / fl, ffz = cam.f[2] / fl, lp = project(boat.L[0], boat.L[1], boat.L[2]), k = 1 + 2.5 * wx.flash;
    gl.useProgram(P.p);
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u);
    gl.uniform2f(P.u("uPx"), 2 / glc.width, 2 / glc.height); gl.uniform2f(P.u("uTan"), TX, TY); gl.uniform2f(P.u("uFF"), ffx, ffz); gl.uniform1f(P.u("uAsp"), W / H);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uRain"), wx.rain); gl.uniform1f(P.u("uCount"), rainN);
    gl.uniform1f(P.u("uTopK"), (cam.f[1] + TY * cam.u[1]) / (fl + TY * (cam.u[0] * ffx + cam.u[2] * ffz)) + 0.04);
    gl.uniform3f(P.u("uTint"), 0.44 * k, 0.52 * k, 0.72 * k);
    gl.uniform4f(P.u("uLightS"), lp[0], lp[1], 1.1 / (Math.max(lp[2], 0.5) * TY), boat.lit * boat.glow * 0.9);
    gl.bindVertexArray(rainVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rainN);
  }

  // ---------- everything small, for this frame
  const ASP = [TW / TH, CW / CH, 1, LW / LH, 128 / 96, CW / CH];
  function lightSprites() { // the light the boat carries: a small heart of gold, and the glow of it
    const L = boat.L, k = boat.lit * boat.glow, b = Math.exp(-(((t - boat.beat - 0.08) / 0.16) ** 2)), fl = 1 + 0.05 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 15.7);
    if (k <= 0.01) return;
    thing(L[0], L[1], L[2], 1.5 * (1 + 0.3 * b), 1, R_GLOW, GOLDEN, 0.2 * k * fl, 0, 1, 0.8, 0);
    thing(L[0], L[1], L[2], 0.42 * (1 + 0.4 * b), 1, R_GLOW, [1, 0.9, 0.66], 0.55 * k * fl, 0, 1, 1.2, 0);
    thing(L[0], L[1] + 0.02, L[2], 0.19 * (1 + 0.25 * b) * (0.6 + 0.4 * boat.lit) * (0.85 + 0.15 * boat.glow), 1, R_HEART, [1, 0.87, 0.52], Math.min(k, 1), 0.08 * Math.sin(t * 1.3), 0, 1, 0);
    thing(L[0], L[1] + 0.012, L[2], 0.3, 1, R_SPARK, WHITE, 0.4 * k * (0.7 + 0.3 * Math.sin(t * 3.1)), t * 0.25, 1, 0, 0);
  }
  function lotusDraw(l) {
    const hw = Math.min(hwS(l.z), 1.3), x = cxS(l.z) + l.lat * hw, y = 0.004 * Math.sin(t * 1.3 + l.ph), tilt = 0.05 * Math.sin(t * 0.9 + l.ph * 1.7), fl = 1 + 0.07 * Math.sin(t * 9.1 + l.ph * 3) + 0.05 * Math.sin(t * 15.7 + l.ph * 5);
    const d = l.z - cam.p[2]; if (d < 0.4 || d > VIEW) return;
    thing(x, y + 0.05, l.z, 0.55, 1, R_GLOW, WARM, 0.2 * fl, 0, 1, 0.5, 0);
    thing(x, y + 0.062, l.z, 0.15, 1.2, R_LOTUS, [0.95, 0.9, 0.9], 1, tilt, 0, 0.9, haze(d) * 0.6);
    thing(x, y + 0.095, l.z, 0.07 * fl, 0.5, R_FLAME, WHITE, 1, tilt * 0.5 + 0.06 * Math.sin(t * 5.3 + l.ph), 1, 1, 0);
    thing(x, y + 0.07, l.z, 0.18, 1, R_GLOW, [1, 0.86, 0.6], 0.28 * fl, 0, 1, 1.4, 0);
  }
  function gather() {
    nA = nB = nM = 0; nearer = false;
    const cz = cam.p[2], amb = env.amb, lean = pace.lean; let li = 0;
    for (const p of things) {
      const dz = p.z - cz; if (dz > VIEW) continue; if (dz < 0.3) break;
      while (li < lotus.length && lotus[li].z > p.z) { if (!nearer && lotus[li].z < boat.z) { nearer = true; lightSprites(); } lotusDraw(lotus[li++]); }
      if (!nearer && p.z < boat.z) { nearer = true; lightSprites(); }
      const q = project(p.x, 0, p.z); if (q[2] < 0.3) continue;
      if (Math.abs(q[0]) - (p.s * ASP[p.k] * 0.5) / (q[2] * TX) > 1.08) continue;      // off to one side: not seen
      const fog = haze(q[2]) * 0.95, a = smooth(0.35, 1.2, q[2]) * (1 - smooth(VIEW - 8, VIEW, dz)), w = warmAt(p.x, p.z), fl = 1 + 1.6 * wx.flash;
      const col = [amb[0] * p.dark * fl + 0.62 * w, amb[1] * p.dark * fl + 0.40 * w, amb[2] * p.dark * fl + 0.16 * w];
      const sw = 0.012 * Math.sin(t * 0.8 + p.ph) + 0.005 * Math.sin(t * 1.9 + p.ph * 2.3) + 0.045 * gust(p.x, p.z);
      if (p.k === 0) {
        const s = p.s, y0 = -(8 / TH) * s;
        thing(p.x, 0.012, p.z, s * 0.1, 7, R_GLOW, BLACK, 0.45 * (1 - fog) * a, 0, 0, 0, 0);
        stand(p.x, y0, p.z, s, ASP[0] * p.f, R_TREE[p.a][0], col, a, sw, fog, 0.9);
        if (p.fruit) stand(p.x, y0, p.z, s, ASP[0] * p.f, R_TREE[p.a][1], [col[0] * 1.08, col[1] * 1.08, col[2]], a, sw, fog, 0.9);
      } else if (p.k === 1 || p.k === 5) {
        const s = p.s, y0 = -(10 / CH) * s, c2 = [col[0] * 0.9, col[1] * 0.96, col[2] * 0.98];
        stand(p.x, y0, p.z, s, ASP[1] * p.f, R_CLUMP[p.a][0], c2, a, sw * 2.2, fog, 0.8);
        if (p.k === 1) stand(p.x, y0, p.z, s, ASP[1] * p.f, R_CLUMP[p.a][1], col, a, sw * 2.2, fog, 0.8);
      } else if (p.k === 2) stand(p.x, -0.012, p.z, p.s, p.f, R_REED[p.a], col, a, sw * 3 + 0.02 * Math.sin(t * 1.1 + p.ph), fog, 0.9);
      else if (p.k === 4) {
        stand(p.x, -0.03 * p.s, p.z, p.s, ASP[4] * p.f, R_ROCK[p.a], col, a, 0, fog, 0.9);
        thing(p.x, 0.01, p.z - 0.02, p.s * 0.22, 6, R_GLOW, [amb[0] * 0.8, amb[1] * 0.86, amb[2]], 0.22 * a * (0.8 + 0.2 * Math.sin(t * 5 + p.x * 9)), 0, 1, 0, 0);      // the water breaking white round it
      } else {
        const s = p.s, lx = p.x - p.f * 0.0875 * s, ly = 0.6125 * s, on = p.on, k = Math.exp(-(((t - p.t0 - 0.35) / 0.3) ** 2)) + 0.9 * Math.exp(-(((t - p.flare - 0.1) / 0.25) ** 2));
        const live = (1 + 0.05 * Math.sin(t * 6.7 + p.ph) + 0.04 * Math.sin(t * 11.3 + p.ph * 2)) * (1 + 0.8 * k);
        if (on > 0) thing(lx, ly, p.z, 2.6 * s, 1, R_GLOW, HEARTH, 0.26 * on * live * (1 - 0.6 * fog), 0, 1, 0.5, 0);       // the air round it is lit
        stand(p.x, 0, p.z, s, ASP[3] * p.f, R_LAMP, col, a, 0, fog, 0.9);
        if (on > 0) {
          stand(p.x, 0, p.z, s, ASP[3] * p.f, R_LAMPLIT, WHITE, a * on, 0, fog * 0.4, 1.6);
          thing(lx, ly, p.z, 0.62 * s, 1, R_GLOW, [1, 0.84, 0.56], 0.42 * on * live, 0, 1, 1.5, 0);
        }
      }
    }
    while (li < lotus.length) { if (!nearer && lotus[li].z < boat.z) { nearer = true; lightSprites(); } lotusDraw(lotus[li++]); }
    if (!nearer) { nearer = true; lightSprites(); }
    // the white of the two falls, seen from above them: the air over each is full of it
    for (const wz of WEIR) {
      const d = wz - cz; if (d < 0.5 || d > VIEW) continue;
      for (let k = 0; k < 5; k++) { const u = (k + 0.5) / 5 - 0.5, hw = hwS(wz); thing(cxS(wz) + u * 1.7 * hw, 0.08 + 0.05 * Math.sin(t * 1.7 + k * 2.1), wz + 0.4 + 0.12 * Math.sin(t * 1.1 + k), 0.55 * hw, 1.7, R_GLOW, [amb[0] * 0.7, amb[1] * 0.76, amb[2] * 0.9], 0.1 * (1 - 0.7 * haze(d)), 0, 1, 0, 0); }
    }
    // the light as it leaves the heart and comes down to the boat
    if (t > T_DROP - 1.2 && t < T_LAND + 0.5) {
      const tip = [HEART_AT[0], HEART_AT[1] - HEART_U * 1.02, HEART_AT[2]];
      if (t < T_DROP) { const g = smooth(T_DROP - 1.2, T_DROP, t); thing(tip[0], tip[1], tip[2], 0.5 * g, 1, R_GLOW, [1, 0.92, 0.7], 0.9 * g, 0, 1, 1, 0); }
      else {
        const land = Math.exp(-(((t - T_LAND) / 0.22) ** 2));
        for (let n = 5; n >= 0; n--) {
          const q = clamp((t - T_DROP - n * 0.05) / (T_LAND - T_DROP), 0, 1), e = q * q * (1.7 - 0.7 * q), x = lerp(tip[0], boat.L[0], e) + 0.1 * Math.sin(q * 7) * (1 - q), y = lerp(tip[1], boat.L[1], e), z = lerp(tip[2], boat.L[2], e);
          if (t > T_LAND && n) continue;
          if (n === 0) { if (t <= T_LAND) { thing(x, y, z, 0.6, 1, R_GLOW, GOLDEN, 0.6, 0, 1, 1, 0); thing(x, y, z, 0.16, 1, R_GLOW, [1, 0.96, 0.8], 1, 0, 1, 1, 0); thing(x, y, z, 0.34, 1, R_SPARK, WHITE, 0.8, t * 0.6, 1, 0, 0); } }
          else thing(x, y, z, 0.3 - 0.04 * n, 1, R_GLOW, GOLDEN, 0.42 - 0.07 * n, 0, 1, 0.6, 0);
        }
        if (land > 0.01) { thing(boat.L[0], boat.L[1], boat.L[2], 2.6, 1, R_GLOW, GOLDEN, 0.7 * land, 0, 1, 0.8, 0); thing(boat.L[0], boat.L[1], boat.L[2], 0.9, 1, R_GLOW, WHITE, 0.6 * land, 0, 1, 0.8, 0); }
      }
    }
    // a spark on its way to a lantern
    for (const m of motes) {
      const s = (t - m.t0) / m.dur, L = m.L, tx = L.x - L.f * 0.0875 * L.s, ty = 0.6125 * L.s;
      for (let n = 3; n >= 0; n--) {
        const q = Math.max(s - n * 0.05, 0), e = q * q * (3 - 2 * q), x = lerp(m.from[0], tx, e), y = lerp(m.from[1], ty, e) + 0.7 * Math.sin(Math.PI * e), z = lerp(m.from[2], L.z, e);
        thing(x, y, z, n ? 0.16 - 0.03 * n : 0.26, 1, R_GLOW, n ? GOLDEN : [1, 0.9, 0.62], n ? 0.5 - 0.12 * n : 0.95, 0, 1, 0.7, 0);
      }
    }
    lifeDraw();
    // fireflies
    const ffK = smooth(8, 22, boat.z), ba = burstT ? t - burstT : -1, hb = 0.82 + 0.18 * Math.sin(t * 3.9);
    for (const f of FF) {
      const d = f.p[2] - cz; if (d < 0.25 || d > VIEW - 6) continue;
      let b = smooth(0.25, 0.85, 0.5 + 0.5 * Math.sin(t * f.bl + f.ph * 3)), g = 0;
      if (f.g && !f.free) { g = ba < 0 ? formK : 1 - smooth(11, 15, ba); b = lerp(b, hb, g); }
      b *= Math.max(ffK, g) * (1 - smooth(VIEW - 16, VIEW - 6, d)); if (b < 0.02) continue;
      const sc = Math.exp(-(t - f.sc) * 1.6), col = g > 0 ? mix3(FIREFLY, [1, 0.84, 0.44], g) : FIREFLY;
      const x = f.p[0] + sc * 0.5 * Math.sin(f.ph * 7), y = f.p[1] + sc * 0.45;
      thing(x, y, f.p[2], 0.05 * f.s * (1 + 0.5 * g), 1, R_GLOW, col, 0.95 * b, 0, 1, 0.9, 0);
      if (!lean) thing(x, y, f.p[2], 0.26 * f.s, 1, R_GLOW, col, 0.2 * b, 0, 1, 0.5, 0);
    }
    for (const p of sparks) { const a = 1 - p[6] / p[7]; if (p[10]) thing(p[0], p[1], p[2], p[8] * (0.6 + 0.4 * a), 1, R_SPARK, GOLDEN, a, p[9] + p[6] * 0.7, 1, 0.6, 0); else thing(p[0], p[1], p[2], p[8] * 2.2, 1, R_GLOW, [amb[0], amb[1], amb[2] * 1.1], 0.8 * a, 0, 1, 0.8, 0); }
    for (const p of hearts) {
      if (p[6] <= 0) continue;
      const k = p[6] / p[7], a = smooth(0, 0.12, k) * (1 - smooth(0.55, 1, k)), x = p[0] + 0.03 * Math.sin(t * 1.3 + p[9]), col = p[10] ? ROSE : GOLDEN;
      thing(x, p[1], p[2], p[8] * 2.6, 1, R_GLOW, col, 0.2 * a, 0, 1, 0.5, 0);
      thing(x, p[1], p[2], p[8] * (0.7 + 0.3 * smooth(0, 0.3, k)), 1, R_HEART, col, 0.95 * a, 0.22 * Math.sin(t * 1.1 + p[9]), 0, 0.9, 0);
    }
    // the other light, far out on the river, and the long way it lies on the water
    if (farK > 0.005) {
      const g = farGlow;
      thing(FAR[0], FAR[1], FAR[2], 10, 1, R_GLOW, WARM, 0.2 * g, 0, 1, 0, 0);
      thing(FAR[0], FAR[1], FAR[2], 1.5, 1, R_GLOW, [1, 0.9, 0.66], Math.min(1, 0.95 * g), 0, 1, 1, 0);
      thing(FAR[0], FAR[1], FAR[2], 4.2, 1, R_SPARK, [1, 0.9, 0.7], 0.55 * g, 0, 1, 0, 0);
      const m = project(FAR[0], -FAR[1], FAR[2]);
      if (nM < MAXS) put(sprM, nM++, m[0], m[1] - 0.1, 0.11, 0.07, R_GLOW, WARM, Math.min(1, 0.8 * g), 0, 1, true, 0);
    }
    if (shoot) {                                      // a star falling
      const s = (t - shoot.t0) / shoot.dur, e = 1 - (1 - s) * (1 - s), a = Math.pow(Math.sin(Math.PI * s), 0.6), ca = Math.cos(shoot.a), sa = Math.sin(shoot.a);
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
  function sprites(buf, n, k, unit) { // 'k': how much of the haze's colour to use (the water's mirror keeps its pictures darker)
    if (!n) return;
    gl.useProgram(P_SPR.p); gl.uniform1i(P_SPR.u("uAtlas"), unit); gl.uniform1f(P_SPR.u("uAsp"), W / H); gl.uniform3f(P_SPR.u("uFogC"), env.fogS[0] * k, env.fogS[1] * k, env.fogS[2] * k);
    gl.bindVertexArray(sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * SPF));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  const UNIT = [0, 0, 1, 1];
  function boatQuad(mirror) { // the boat's picture, set where the boat is; or turned over below its own waterline, for the water
    if (!bq.ok) return;
    const wl = project(boat.x, 0, boat.z)[1];
    put(sprOne, 0, bq.cx, mirror ? 2 * wl - bq.cy : bq.cy, bq.hh, (bq.hw * W) / (bq.hh * H), UNIT, mirror ? [0.55, 0.55, 0.6] : WHITE, mirror ? 0.9 : 1, 0, 0, mirror, 0);
    sprites(sprOne, 1, 0, U_BOAT);
  }
  const ringU = new Float32Array(32), lampU = new Float32Array(24), fishU = new Float32Array(20);
  function render() {
    near.length = 0;
    for (const L of lanterns) if (L.on > 0.01 && L.z > cam.p[2] - 2.5 && L.z < cam.p[2] + 30) near.push(L);
    if (near.length > 6) { near.sort((a, b) => Math.abs(a.z - boat.z - 3) - Math.abs(b.z - boat.z - 3)); near.length = 6; }
    boatPicture(); gather();
    // what the water mirrors
    gl.bindFramebuffer(gl.FRAMEBUFFER, reflFb); gl.viewport(0, 0, RW, RH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!(SKIP & 32)) { sprites(sprM, nM, 0.5, U_ATLAS); boatQuad(true); }
    // the picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height); gl.disable(gl.BLEND);
    const P = P_SCENE; gl.useProgram(P.p);
    gl.uniform1i(P.u("uRip"), U_RIP); gl.uniform1i(P.u("uMarble"), U_MARBLE); gl.uniform1i(P.u("uRefl"), U_REFL); gl.uniform1i(P.u("uSdf"), U_SDF);
    gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uAngPx"), (2 * TY) / glc.height); gl.uniform1f(P.u("uNight"), env.night); gl.uniform1f(P.u("uFogD"), env.fogD);
    gl.uniform1f(P.u("uAmb"), AMB); gl.uniform1f(P.u("uLean"), pace.lean ? 1 : 0); gl.uniform1f(P.u("uBoatV"), clamp(boat.v / 1.15, 0, 1.7));
    gl.uniform3fv(P.u("uCam"), cam.p); gl.uniform3fv(P.u("uCF"), cam.f); gl.uniform3fv(P.u("uCR"), cam.r); gl.uniform3fv(P.u("uCU"), cam.u); gl.uniform2f(P.u("uTan"), TX, TY);
    const fk = 1 + 2.2 * wx.flash;
    gl.uniform3fv(P.u("uZen"), env.zen); gl.uniform3fv(P.u("uMid"), env.mid); gl.uniform3fv(P.u("uHor"), env.hor); gl.uniform3fv(P.u("uGlow"), env.glow); gl.uniform3fv(P.u("uSunDir"), env.sun);
    gl.uniform3f(P.u("uAmbG"), env.ambG[0] * fk, env.ambG[1] * fk, env.ambG[2] * fk); gl.uniform3fv(P.u("uDeep"), env.deep); gl.uniform3fv(P.u("uHill"), env.hill); gl.uniform3fv(P.u("uFogC"), env.fog);
    gl.uniform3f(P.u("uWeir"), WEIR[0], WEIR[1], 1e6);
    gl.uniform4f(P.u("uCloud"), env.cloud, pace.lean ? 1 : 0, wx.flash, wx.az);
    gl.uniform4f(P.u("uCloudT"), 0.31 + t * 0.0062, 0.77 + t * 0.0014, 0.13 - t * 0.0021, 0.52 + t * 0.0047);
    rings.forEach(function (r, i) { ringU[i * 4] = r[0]; ringU[i * 4 + 1] = r[1]; ringU[i * 4 + 2] = t - r[2]; ringU[i * 4 + 3] = r[3]; });
    gl.uniform4fv(P.u("uRing"), ringU); gl.uniform1i(P.u("uRings"), rings.length);
    near.forEach(function (L, i) { lampU[i * 4] = L.x - L.f * 0.0875 * L.s; lampU[i * 4 + 1] = L.z; lampU[i * 4 + 2] = L.on * (1 + 0.05 * Math.sin(t * 6.7 + L.ph)); lampU[i * 4 + 3] = 0; });
    gl.uniform4fv(P.u("uLamp"), lampU); gl.uniform1i(P.u("uLamps"), near.length);
    const bb = Math.exp(-(((t - boat.beat - 0.08) / 0.16) ** 2));
    gl.uniform4f(P.u("uBoat"), boat.x, boat.z, Math.sin(boat.head), Math.cos(boat.head)); gl.uniform4f(P.u("uBoatL"), boat.L[0], boat.L[1], boat.L[2], boat.lit * boat.glow * (1 + 0.5 * bb));
    koi.forEach(function (k, i) { fishU[i * 4] = k.x; fishU[i * 4 + 1] = k.z; fishU[i * 4 + 2] = k.ang; fishU[i * 4 + 3] = k.ph; });
    gl.uniform4fv(P.u("uFish"), fishU); gl.uniform1i(P.u("uFishN"), pace.lean ? 0 : koi.length);
    gl.uniform3fv(P.u("uGhP"), HEART_AT); gl.uniform4f(P.u("uGh"), HEART_U, heartK(), 0.5 + 0.12 * Math.sin(t * 3.9), 0.8 + 0.06 * Math.sin(t * 3.9));
    if (!(SKIP & 2)) full();
    const wet = wx.rain > 0.003;
    if (wet) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_PLASH); }
    if (!(SKIP & 16)) { sprites(sprA, nA, 1, U_ATLAS); boatQuad(false); sprites(sprB, nB, 1, U_ATLAS); }
    if (wet) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_RAIN); }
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
    if (W / H > 0.95 / 0.72) { TX = 0.95; TY = (0.95 * H) / W; } else { TY = 0.72; TX = (0.72 * W) / H; }      // a tall screen looks down the stream; a wide one is not let see too far to either side
    if (reflTex) { gl.deleteTexture(reflTex); gl.deleteFramebuffer(reflFb); }
    RW = Math.max(2, Math.round(glc.width / 2)); RH = Math.max(2, Math.round(glc.height / 2));
    reflTex = tex(U_REFL, RW, RH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, {}); reflFb = target(reflTex);
    rainN = Math.round(clamp(560 * Math.sqrt(W / H / 0.46), 560, RAIN_MAX) * (RM ? 0.35 : 1));
    if (!warmed) { warmed = true; warm(); }
  }
  // Everything that draws is used once here, on a single point, before the story starts: a chip makes each kind of
  // drawing ready the first time it is asked for, and that must not happen in the middle of the journey.
  let warmed = false;
  function warm() {
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.viewport(0, 0, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    sprA.fill(0, 0, SPF); sprites(sprA, 1, 1, U_ATLAS); sprites(sprA, 1, 1, U_BOAT);
    gl.blendFunc(gl.ONE, gl.ONE); rainDraw(P_PLASH); rainDraw(P_RAIN);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  // ---------- a finger, or the mouse
  let pDown = false, pT = 0;
  const edgeAt = (x, z) => Math.abs(x - cxS(z)) - hwS(z);
  function touch(nx, ny, first) {
    const lp = project(boat.L[0], boat.L[1], boat.L[2]);
    if (first && boat.lit > 0.5 && Math.hypot(((nx - lp[0]) * W) / H, ny - lp[1]) < Math.max(0.3 / (lp[2] * TY), 40 / H)) { beat(); return; }
    const g = onGround(nx, ny);
    if (g && Math.hypot(g[0] - cam.p[0], g[1] - cam.p[2]) < 40 && edgeAt(g[0], g[1]) < 0) {       // on the water: a ring, and the boat is sent on
      ring(g[0], g[1], first ? 0.2 : 0.09); pT = t;
      if (!first) return;
      spray(g[0], 0.01, g[1], 5, 0.55, false);
      const d = Math.hypot(boat.x - g[0], boat.z - g[1]);
      if (boat.lit > 0.5) { boat.boost = Math.min(boat.boost + 0.9 / (1 + d * 0.5), 1.7); boat.voff += clamp((boat.x - g[0]) * 0.6, -0.35, 0.35) / (1 + d * 0.6); boat.kick = 0.8 / (1 + d * 0.4); boat.kickT = t; }
      for (const f of FF) if (Math.hypot(f.p[0] - g[0], f.p[2] - g[1]) < 1.2) f.sc = t;
      return;
    }
    if (!first) return;
    if (g) {                                          // on a bank: the nearest lantern leaps, or a small heart comes up out of the grass
      let best = null, bd = 1.3;
      for (const L of lanterns) { const d = Math.hypot(L.x - g[0], L.z - g[1]); if (L.on > 0.5 && d < bd) { bd = d; best = L; } }
      if (best) { best.flare = t; heartUp(best.x - best.f * 0.0875 * best.s, 0.72 * best.s, best.z, 0.1, 1, 2); }
      else if (Math.hypot(g[0] - cam.p[0], g[1] - cam.p[2]) < 30) heartUp(g[0], 0.08, g[1], 0.09, 1, 1);
      for (const f of FF) if (Math.hypot(f.p[0] - g[0], f.p[2] - g[1]) < 1.5) f.sc = t;
      return;
    }
    if (env.cloud > 0.6) strike(0.6 + 0.4 * rnd(), Math.atan2(rayDir(nx, ny)[0], rayDir(nx, ny)[2]));      // on the sky: under cloud, lightning; under stars, one of them falls
    else shoot = { t0: t, x: nx, y: ny, a: (nx > 0 ? -0.5 : Math.PI + 0.5) + (rnd() - 0.5) * 0.5, len: 0.2 + rnd() * 0.15, dur: 0.55 + rnd() * 0.3 };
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
      + "at " + boat.z.toFixed(0) + " of " + Z_END + ", pictures " + (nA + nB) + "+" + nM + "\n" + String(ri ? gl.getParameter(ri.UNMASKED_RENDERER_WEBGL) : "?").replace(/^ANGLE \(|\)$/g, "").slice(0, 60);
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
