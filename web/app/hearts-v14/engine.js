// /hearts-v14 "The Morning": the morning after the storm, in the bead beside it. Sun, a rainbow, mist lifting and hearts rising; drawn back, two beads on the giant heart are alive.
// Two shaders: one for the beads (ours holds the morning, its neighbour the storm of /hearts-v13, the rest are empty glass), one for the dark behind them.
export function startHeartsV14(root) {
  const glc = root.querySelector("#hv14-gl");
  const gl = glc.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no webgl2");
  let dead = false, raf = 0;

  // ---------- the heart's outline, and the beads set evenly along it
  const N = 210, HCY = 0.16;
  const curve = [];
  for (let i = 0; i <= 4000; i++) {
    const a = (i / 4000) * Math.PI * 2, s = Math.sin(a);
    curve.push([s * s * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + HCY]);
  }
  const cum = [0];
  for (let i = 1; i < curve.length; i++) cum.push(cum[i - 1] + Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]));
  const PERIM = cum[cum.length - 1], SPACE = PERIM / N, RAD = SPACE * 0.44;
  const dots = [];
  for (let i = 0, j = 0; i < N; i++) {
    const want = (i + 0.5) * SPACE;
    while (cum[j + 1] < want) j++;
    const f = (want - cum[j]) / (cum[j + 1] - cum[j]);
    dots.push([curve[j][0] + (curve[j + 1][0] - curve[j][0]) * f, curve[j][1] + (curve[j + 1][1] - curve[j][1]) * f]);
  }
  // the one we begin inside: on the outer side of the right lobe
  let STORM = 0;
  for (let i = 1, best = 9; i < N; i++) { const d = Math.hypot(dots[i][0] - 0.93, dots[i][1] - 0.52); if (d < best) { best = d; STORM = i; } }
  // the storm was the first bead; the morning is the one just under it, and the last clouds leave toward the storm
  const HOME = dots[(STORM + 1) % N][1] < dots[(STORM + N - 1) % N][1] ? (STORM + 1) % N : (STORM + N - 1) % N;
  const SIDE = [dots[STORM][0] - dots[HOME][0], dots[STORM][1] - dots[HOME][1]];
  { const l = Math.hypot(SIDE[0], SIDE[1]); SIDE[0] /= l; SIDE[1] /= l; }

  // ---------- shaders
  const COMMON = `#version 300 es
precision highp float;
uniform sampler2D uN;
uniform float uT;
float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return texture(uN, (i + f + .5) / 256.).r; }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * nz(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return v; }
float fbmLo(vec2 p, out float lo) { float v = 0., a = .5; lo = 0.; for (int i = 0; i < 5; i++) { v += a * nz(p); if (i == 2) lo = v; p = p * 2.03 + vec2(17., 9.); a *= .5; } return v; }
float fbm3(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 3; i++) { v += a * nz(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return v; }
vec3 hash3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float gTrail = .16;
float hash1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
// One layer of falling hearts. q: place; cell: spacing; speed: fall per second; px: screen pixels per unit of q; blur: softness (out of focus); returns colour and cover, cover already applied.
vec4 rain(vec2 q, float cell, float speed, float seed, float blur, float px, vec3 cA, vec3 cB, float many) {
  vec2 u = q / cell;
  float cx = floor(u.x), hc = hash1(cx * 1.37 + seed * 7.1);
  u.y += uT * speed * (.75 + .5 * hc) / cell + hc * 41.;
  vec2 id = vec2(cx, floor(u.y)), f = fract(u) - .5;
  vec3 r = hash3(id + seed * 3.7);
  if (r.x > many) return vec4(0.);
  float sz = mix(.10, .19, r.y);
  float ppx = px * cell;                       // pixels per cell
  float show = smoothstep(1.2, 3.5, sz * ppx);  // too small to be a heart: let it go
  if (show <= 0.) return vec4(0.);
  vec2 c = vec2((r.z - .5) * .24 + .045 * sin(uT * (.7 + r.y) + r.x * 40.), (fract(r.x * 7.7) - .5) * .2);
  vec2 l = f - c;
  float rot = .32 * sin(uT * (.5 + r.z) + r.y * 30.), cs = cos(rot), sn = sin(rot);
  vec2 p = vec2(cs * l.x - sn * l.y, sn * l.x + cs * l.y) / sz * 1.25; p.y += .12;
  float a = dot(p, p) - 1., y3 = p.y * p.y * p.y;
  float F = a * a * a - p.x * p.x * y3;
  vec2 g = vec2(6. * p.x * a * a - 2. * p.x * y3, 6. * p.y * a * a - 3. * p.x * p.x * p.y * p.y);
  float d = F / max(length(g), .02) * sz / 1.25;   // about the distance to the heart's edge, in cells
  float aa = max(blur, 1.1 / ppx);
  float fill = smoothstep(aa, -aa, d);
  vec3 col = mix(cA, cB, step(.55, fract(r.x * 13.)));
  col = mix(col * .78, col, smoothstep(0., -.05 - blur, d));                     // a darker edge
  col += vec3(1., .95, .9) * (.30 * clamp(p.y * .5 + .35 - p.x * .25, 0., 1.) + .45 * smoothstep(.34, .0, length(p - vec2(-.42, .42))));
  float rr = length(l) / sz, glow = exp(-rr * rr * 2.2) * .34;
  float dy = l.y, tr = smoothstep(sz * .22, 0., abs(l.x)) * smoothstep(.36, .02, dy) * step(0., dy) * gTrail;
  float cover = clamp(fill + tr, 0., 1.);
  return vec4(col * fill + mix(cA, vec3(1.), .5) * (glow + tr), cover + glow * .35) * show;
}
`;
  const VS_DOT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 aA;   // centre from the camera (x, y), radius, seed
layout(location=2) in vec2 aB;   // 0 ours (the morning), 1 an empty bead, 2 the storm; extra light
uniform vec2 uView; uniform float uPx;
out vec2 vQ; flat out vec4 vI;
void main() { vQ = aQ * 4.8; vI = vec4(aA.w, aA.z * uPx, aB.x, aB.y); gl_Position = vec4((aA.xy + aQ * 4.8 * aA.z) * uView, 0., 1.); }`;
  const FS_DOT = COMMON + `
uniform vec3 uFlash;   // lightning: how bright now, where across the sky, which bolt
uniform vec2 uSide;    // which way the storm's bead lies
in vec2 vQ; flat in vec4 vI;
out vec4 o;
vec4 cloud(vec2 q, float sc, vec2 drift, float cover, vec3 lit, vec3 shd, float warp) {
  vec2 p = q * vec2(sc * .58, sc) + drift;
  if (warp > 0.) p += (fbm3(p * .5 + 3. + vec2(0., uT * .05)) - .5) * warp;
  float lo, d = fbmLo(p, lo), d2 = fbm3(p + vec2(.14, .3));
  float a = smoothstep(cover, cover + .2, d);
  float sh = clamp(.5 + (lo - d2) * 3.4, 0., 1.);
  vec3 c = mix(shd, lit, sh);
  c = mix(c, lit, smoothstep(cover + .02, cover + .12, d) * (1. - smoothstep(cover + .12, cover + .3, d)) * .35);   // a lit rim
  return vec4(c * a, a);
}
void main() {
  float d = length(vQ), px = vI.y, seed = vI.x, aa = 1.2 / px, fl = uFlash.x;
  bool ours = vI.z < .5 || vI.z > 1.5, storm = vI.z > 1.5;
  float lod = smoothstep(5., 18., px);
  // the other beads are empty glass, gold to rose; ours holds the storm
  vec3 tint = mix(vec3(1., .80, .55), vec3(1., .52, .64), hash1(seed * 2.3));
  if (!storm) fl = 0.;
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : ours ? vec3(1., .86, .58) : tint;
  vec3 halo = glowC * (exp(-max(d - 1., 0.) * 4.2) * .34 + exp(-max(d - 1., 0.) * 16.) * .5) * (1. + vI.w * 1.6) * (1. + 1.1 * (1. - lod)) * (ours ? 1. : mix(1., .55, lod)) * smoothstep(2.4, 1.5, d);
  if (d > 1. + aa) { o = vec4(halo, 0.); return; }
  float inside = smoothstep(1. + aa, 1. - aa, d);
  vec3 plainC = mix(glowC, vec3(1.), .25) * (1.08 - .25 * d * d) + vec3(1.) * .5 * exp(-dot(vQ - vec2(-.3, .35), vQ - vec2(-.3, .35)) * 5.);
  if (!ours) {
    // clear glass: a bright edge, a spot of light, a little of its colour, and the dark showing through
    float edge = smoothstep(.8, .985, d), spot = exp(-dot(vQ - vec2(-.46, .52), vQ - vec2(-.46, .52)) * 30.);
    vec3 g = tint * (.05 + .5 * edge * edge) + vec3(1.) * (.42 * spot + .3 * smoothstep(.93, .99, d)) + tint * .14 * exp(-dot(vQ - vec2(.3, -.4), vQ - vec2(.3, -.4)) * 6.);
    float ga = .10 + .5 * edge * edge + .4 * spot;
    vec3 c = mix(plainC, g, lod) * (1. + vI.w);
    float a = mix(1., ga, lod) * inside;
    o = vec4(halo * (1. - inside) + c * inside * mix(1., 1., lod), a);
    return;
  }
  vec3 col = plainC, edgeC = vec3(1.);
  if (lod > 0.) {
   if (storm) {
    const vec3 top = vec3(.07, .09, .21), bot = vec3(.33, .31, .47), lit0 = vec3(.56, .58, .74), shd = vec3(.10, .11, .22), mistC = vec3(.46, .47, .63), hA = vec3(1., .33, .50), hB = vec3(1., .74, .40);
    vec3 lit = lit0 + vec3(.44, .47, .52) * fl;
    // the glass bends the sky a little toward the rim
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    // the wind: everything falls aslant, and it comes in gusts
    float gust = .5 + .5 * sin(uT * .37) * sin(uT * .23 + 1.3);
    float ang = .30 + .13 * gust, ca = cos(ang), sa = sin(ang);
    vec2 qs = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
    vec2 w = vec2(uT * (.085 + .02 * gust) + 2.2 * sin(uT * .05), uT * .006);
    col = mix(bot, top, smoothstep(-.6, .62, q.y + .08 * q.x));
    col += vec3(.38, .40, .54) * fl * (.5 + .7 * exp(-abs(q.x - uFlash.y) * 5.));
    gTrail = .34;
    vec4 r = rain(qs + 7., .045, .11, seed, .0, px, mix(hA, bot, .4), mix(hB, bot, .4), .62);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    vec4 c = cloud(q, 10.5, w * 3. + 11., .42 + .10 * q.y, lit * .82, shd, 0.);
    col = col * (1. - c.a) + c.rgb;
    // the bolt, between the far cloud and the near
    if (fl > 0.) {
      float fs = uFlash.z, yy = .62 - q.y;
      float xb = uFlash.y + (fbm3(vec2(q.y * 8. + fs * 13., fs * 5.)) - .44) * .30 * yy + (nz(vec2(q.y * 46., fs * 9.)) - .5) * .022;
      float yEnd = -.34 + .3 * hash1(fs * 3.3);
      float db = abs(q.x - xb), on = smoothstep(yEnd, yEnd + .03, q.y);
      float yF = .1 + .2 * hash1(fs * 7.7), side = hash1(fs * 1.9) < .5 ? -1. : 1.;
      float xf = uFlash.y + (fbm3(vec2(yF * 8. + fs * 13., fs * 5.)) - .44) * .30 * (.62 - yF) + side * (yF - q.y) * .55 + (nz(vec2(q.y * 60., fs * 4.)) - .5) * .03;
      float df = abs(q.x - xf), onF = smoothstep(yF - .24, yF - .2, q.y) * step(q.y, yF);
      float wd = max(.0022, 1.3 / px);
      float bolt = on * (smoothstep(wd, 0., db) + .5 * exp(-db * 70.)) + onF * (.7 * smoothstep(wd * .7, 0., df) + .25 * exp(-df * 90.));
      col += vec3(.86, .88, 1.) * bolt * min(1., fl * 1.5);
    }
    r = rain(qs + 3., .075, .19, seed + 1., .0, px, hA, hB, .64);
    col = col * (1. - r.a) + r.rgb;
    c = cloud(q, 7.4, w * 4.4 + 53., .45 + .16 * q.y, lit * .92, mix(shd, lit0, .12), 0.);
    col = col * (1. - c.a * .9) + c.rgb * .9;
    c = cloud(q, 5.2, w * 6.4 + 31., .47 + .2 * q.y, lit, mix(shd, lit0, .22), 1.1);
    col = col * (1. - c.a * .9) + c.rgb * .9;
    float mn = fbm3(q * vec2(3.2, 7.5) + vec2(uT * .5, uT * .04)), veil = smoothstep(.36, .8, mn);
    col = mix(col, mistC + vec3(.3) * fl, veil * .34);
    // the rain itself: fine streaks, two depths
    float zoomIn = smoothstep(120., 500., px);
    float st = smoothstep(.70, .98, nz(vec2(qs.x * 150., qs.y * 5. + uT * 34.))) * .20 + smoothstep(.74, .98, nz(vec2(qs.x * 80. + 40., qs.y * 3. + uT * 23.))) * .16;
    col += vec3(.70, .74, .95) * st * zoomIn * (.85 + .8 * fl);
    r = rain(qs + 1., .12, .30, seed + 2., .004, px, hA, hB, .6);
    col = col * (1. - r.a) + r.rgb;
    float bank = smoothstep(-.16, -.62, q.y + .26 * (mn - .5));
    col = mix(col, mistC + vec3(.25) * fl, bank * .8);
    r = rain(qs, .21, .52, seed + 3., .03, px, mix(hA, vec3(1.), .12), mix(hB, vec3(1.), .12), .5);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    edgeC = mix(lit, vec3(1.), .4);
   } else {
    const vec3 top = vec3(.22, .40, .76), mid = vec3(.58, .72, .93), hor = vec3(1., .82, .60), hA = vec3(1., .34, .52), hB = vec3(1., .66, .26);
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    const vec2 sunP = vec2(-.085, -.2);
    col = mix(mix(hor, mid, smoothstep(-.36, .0, q.y)), top, smoothstep(.0, .62, q.y));
    // the sun, low, and its rays through the wet air
    vec2 sv = q - sunP; float sd = length(sv), an = atan(sv.y, sv.x);
    float rays = nz(vec2(an * 9. + uT * .04, 1.5)) * .6 + nz(vec2(an * 23. - uT * .06, 7.5)) * .4;
    float near = exp(-sd * 3.);
    col += vec3(1., .80, .52) * (near * .30 + exp(-sd * 9.) * .34) * (.6 + .9 * rays * smoothstep(.0, .22, sd));
    col = mix(col, vec3(1., .99, .93), smoothstep(.046 + aa, .046 - aa, sd));
    col += vec3(1., .9, .7) * exp(-max(sd - .046, 0.) * 40.) * .35;
    // the rainbow: one leg of it, rising out of the mist on the far side from the sun
    float rd = (length(q - vec2(.47, -.48)) - .56) / .058 + .5;
    if (rd > 0. && rd < 1.) {
      float hue = (1. - rd) * .8;
      vec3 rb = clamp(abs(mod(hue * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
      col += (rb - .28) * smoothstep(0., .22, rd) * smoothstep(1., .78, rd) * .5 * smoothstep(-.42, -.16, q.y) * smoothstep(.62, .3, q.y);
    }
    // far hills, pale in the haze
    float h1 = -.375 + .06 * fbm3(vec2(q.x * 2.6 + 4., 2.)), h2 = -.45 + .07 * fbm3(vec2(q.x * 3.4 + 9., 6.));
    col = mix(col, vec3(.56, .64, .68) + vec3(.3, .2, .06) * near, smoothstep(h1 + aa, h1 - aa, q.y) * .8);
    col = mix(col, mix(vec3(.30, .50, .40), vec3(.20, .36, .34), smoothstep(h2, h2 - .5, q.y)) + vec3(.34, .24, .06) * near, smoothstep(h2 + aa, h2 - aa, q.y) * .92);
    float sky = smoothstep(h1 - .01, h1 + .07, q.y);   // cloud keeps to the sky
    gTrail = 0.;
    vec4 r = rain(q + 7., .05, -.022, seed, .0, px, mix(hA, mid, .35), mix(hB, mid, .35), .34);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    // white cloud, gold where it faces the sun
    vec3 lit = mix(vec3(1., .95, .9), vec3(1., .84, .58), near), shd = mix(vec3(.60, .60, .78), vec3(.86, .62, .56), near);
    vec2 w = vec2(uT * .012, uT * .002);
    vec4 c = cloud(q, 10.5, w * 3. + 11., .56 + .06 * q.y, lit, shd, 0.);
    c *= sky; col = col * (1. - c.a * .9) + c.rgb * .9;
    r = rain(q + 3., .085, -.038, seed + 1., .0, px, hA, hB, .34);
    col = col * (1. - r.a) + r.rgb;
    c = cloud(q, 6.2, w * 4.4 + 53., .58 + .05 * q.y, lit, shd, 0.);
    c *= sky; col = col * (1. - c.a * .92) + c.rgb * .92;
    // the last of the storm, leaving toward its own bead
    float dk = dot(q, uSide);
    c = cloud(q, 5.2, -uSide * uT * .03 + 31., mix(.9, .30, smoothstep(.02, .6, dk)), mix(vec3(.62, .62, .76), lit, .25), vec3(.17, .18, .31), 1.1);
    c *= sky; col = col * (1. - c.a * .95) + c.rgb * .95;
    // mist lifting off the ground
    float mn = fbm3(q * vec2(3., 6.) + vec2(uT * .03, -uT * .085));
    vec3 mistC = mix(vec3(.90, .86, .95), vec3(1., .84, .66), near);
    col = mix(col, mistC, smoothstep(.46, .86, mn) * smoothstep(.2, -.4, q.y) * .42);
    r = rain(q + 1., .14, -.058, seed + 2., .004, px, hA, hB, .32);
    col = col * (1. - r.a) + r.rgb;
    col = mix(col, mistC, smoothstep(-.3, -.6, q.y + .3 * (mn - .5)) * .5 * smoothstep(-1., -.6, q.y));
    // drops still hanging in the air, catching the light
    float zoomIn = smoothstep(120., 500., px);
    if (zoomIn > 0.) {
      vec2 gu = q / .034 + vec2(0., uT * .09), gi = floor(gu);
      vec3 gr = hash3(gi + 91.);
      vec2 gf = fract(gu) - .5 - (gr.yz - .5) * .6;
      float tw = pow(max(0., sin(uT * (1.2 + 2.6 * gr.y) + gr.z * 40.)), 10.);
      col += vec3(1., .96, .86) * step(gr.x, .2) * tw * exp(-dot(gf, gf) * 420.) * zoomIn;
    }
    r = rain(q, .24, -.085, seed + 3., .03, px, mix(hA, vec3(1.), .12), mix(hB, vec3(1.), .12), .26);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    edgeC = vec3(1., .96, .88);
   }
    // the bead itself: darker toward the rim, a bright edge, a spot of light
    float rim = smoothstep(.66, 1., d);
    col *= 1. - .34 * rim * rim;
    col += edgeC * (smoothstep(.92, .99, d) * .42 + .55 * exp(-dot(vQ - vec2(-.5, .56), vQ - vec2(-.5, .56)) * 34.) * smoothstep(.55, .75, d));
    col = mix(plainC, col, lod);
  }
  col *= 1. + vI.w;
  o = vec4(mix(halo, col, inside), inside);
}`;
  const VS_BG = `#version 300 es
layout(location=0) in vec2 aQ; out vec2 vN;
void main() { vN = aQ * 2.; gl_Position = vec4(aQ * 2., 0., 1.); }`;
  const FS_BG = COMMON + `
uniform sampler2D uH;
uniform vec4 uCam; uniform vec4 uK;   // uK: pixels per unit, beat scale, how far out (0..1), light round the rim
uniform vec3 uHome;
in vec2 vN; out vec4 o;
void main() {
  vec2 p = uCam.xy + vN * uCam.zw;
  float far = uK.z;
  vec3 col = mix(vec3(.105, .05, .15), vec3(.022, .03, .10), smoothstep(-1., 1., vN.y));
  float m = fbm(p * .85 + vec2(uT * .012, 4.)), m2 = fbm3(p * 2.3 - vec2(uT * .018, 3.));
  col += (vec3(.30, .17, .38) * smoothstep(.36, .8, m) * .55 + vec3(.40, .20, .30) * smoothstep(.46, .86, m2) * .26) * mix(.35, 1., far);
  vec2 hp = (p - vec2(0., ${HCY.toFixed(2)})) / uK.y + vec2(0., ${HCY.toFixed(2)});
  vec4 hg = texture(uH, hp / 3.2 + .5);
  col += vec3(1., .32, .5) * hg.r * (.2 + .06 * uK.w) * mix(.5, 1., far) + vec3(1., .6, .52) * hg.g * mix(.16, .62, far);
  float px = uK.x, calm = far * (1. - .72 * hg.r) * (1. - .8 * min(1., hg.g * 1.6));
  vec4 r;
  if (far > 0.) {
  r = rain(p + 9., .085, .03, 11., .0, px, vec3(.7, .26, .42), vec3(.74, .5, .36), .3);
  col = col * (1. - r.a * .5 * calm) + r.rgb * .5 * calm;
  r = rain(p + 5., .15, .055, 12., .0, px, vec3(.95, .36, .5), vec3(.98, .7, .42), .32);
  col = col * (1. - r.a * .8 * calm) + r.rgb * .8 * calm;
  r = rain(p + 2., .27, .1, 13., .012, px, vec3(1., .44, .56), vec3(1., .78, .5), .3);
  col = col * (1. - r.a * .8 * calm) + r.rgb * .8 * calm;
  }
  // where we began: a small light that keeps calling
  float hd = length(p - uHome.xy), ring = fract(uT * .45);
  col += vec3(1., .86, .62) * uHome.z * (.55 * exp(-hd * hd * 260.) + .5 * (1. - ring) * exp(-pow((hd - ring * .16) * 60., 2.)));
  float bank = smoothstep(-.35, -1.15, vN.y + .3 * (fbm3(p * 1.3 + vec2(uT * .02, 0.)) - .5));
  col = mix(col, vec3(.42, .26, .46), bank * .5 * far);
  o = vec4(col, 1.);
}`;
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader");
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ""); u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
  }
  const P_DOT = prog(VS_DOT, FS_DOT), P_BG = prog(VS_BG, FS_BG);

  // ---------- textures: noise for cloud and mist; the giant heart's inner glow and the light along its rim
  let sd = 20261208;
  const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const nb = new Uint8Array(256 * 256); for (let i = 0; i < nb.length; i++) nb[i] = rnd() * 256;
  const texN = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texN);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, nb);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const HS = 256, hb = new Uint8Array(HS * HS * 2);
  {
    const fillA = new Float32Array(HS * HS), rimA = new Float32Array(HS * HS);
    for (let y = 0; y < HS; y++) for (let x = 0; x < HS; x++) {
      const wx = ((x + 0.5) / HS - 0.5) * 3.2, wy = ((y + 0.5) / HS - 0.5) * 3.2;
      let inside = false, near = 9;
      for (let i = 0, j = curve.length - 1; i < curve.length; j = i, i += 20) {
        const a = curve[i], b = curve[j];
        if ((a[1] > wy) !== (b[1] > wy) && wx < ((b[0] - a[0]) * (wy - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
        const dd = Math.hypot(a[0] - wx, a[1] - wy); if (dd < near) near = dd;
      }
      fillA[y * HS + x] = inside ? 1 : 0;
      rimA[y * HS + x] = Math.exp(-near * near * 700) + 0.22 * Math.exp(-near * 11);
    }
    const blur = (a, r) => {
      const t = new Float32Array(a.length);
      for (let pass = 0; pass < 3; pass++) {
        for (let y = 0; y < HS; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * HS + Math.min(HS - 1, Math.max(0, x))]; for (let x = 0; x < HS; x++) { t[y * HS + x] = s / (2 * r + 1); s += a[y * HS + Math.min(HS - 1, x + r + 1)] - a[y * HS + Math.max(0, x - r)]; } }
        for (let x = 0; x < HS; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(HS - 1, Math.max(0, y)) * HS + x]; for (let y = 0; y < HS; y++) { a[y * HS + x] = s / (2 * r + 1); s += t[Math.min(HS - 1, y + r + 1) * HS + x] - t[Math.max(0, y - r) * HS + x]; } }
      }
    };
    blur(fillA, 7);
    for (let i = 0; i < HS * HS; i++) { hb[i * 2] = Math.min(255, fillA[i] * 255); hb[i * 2 + 1] = Math.min(255, rimA[i] * 255); }
  }
  const texH = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texH);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, HS, HS, 0, gl.RG, gl.UNSIGNED_BYTE, hb);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // ---------- geometry
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
  const inst = new Float32Array(N * 6), instBuf = gl.createBuffer();
  const vaoDot = gl.createVertexArray();
  gl.bindVertexArray(vaoDot);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(2, 1);
  const vaoBg = gl.createVertexArray();
  gl.bindVertexArray(vaoBg);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  // ---------- the story: inside the bead until it is touched, then the long pull back; a touch turns it round
  const T_IN = 10, ZOOM = 26, END = T_IN + ZOOM + 2.5;
  let W = 0, H = 0, DPR = 1, dprCap = Math.min(window.devicePixelRatio || 1, 2);
  let clock = 0, pos = 0, dir = 1, last = 0, shown = false, ended = false, go = false, waiting = false;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  function resize() {
    const r = root.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(r.height);
    if (!W || !H) { W = 0; return; }
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    const w = Math.round(W * DPR), h = Math.round(H * DPR);
    if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
    gl.viewport(0, 0, w, h);
  }
  function tap() {
    if (!go) { go = true; dir = 1; }            // inside the bead: begin the pull back
    else dir = -dir;
  }
  function draw() {
    const asp = W / H;
    const h0 = (0.6 * RAD) / Math.hypot(1, asp), h1 = Math.max(1.22, 1.1 / asp);
    const e = sm((pos - T_IN) / ZOOM);
    const lh = Math.log(h0 * 0.84) + (Math.log(h0) - Math.log(h0 * 0.84)) * sm(pos / T_IN) + (Math.log(h1) - Math.log(h0)) * e;
    const h = Math.exp(lh);
    const g = Math.pow(Math.min(1, Math.max(0, (h - h0) / (h1 - h0))), 1.45);
    const out = sm((e - 0.86) / 0.14);                       // 1 when the whole heart is in view
    const beat = 1 + out * 0.018 * (Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6));
    const hx = dots[HOME][0] * beat, hy = (dots[HOME][1] - HCY) * beat + HCY;
    const cx = hx + (0 - hx) * g, cy = hy + (HCY - 0.06 - hy) * g;
    const ppu = (H * DPR) / (2 * h);
    const sweep = (clock * 0.11) % 1;
    // lightning: one strike in every stretch of 3.4 s, at a moment and a place of its own; a flash, then a weaker second one
    const slot = Math.floor(clock / 3.4), hsh = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const since = clock - (slot * 3.4 + hsh(slot) * 1.9);
    const flash = since < 0 ? 0 : Math.min(1, Math.exp(-since * 9) + (since > 0.14 ? 0.75 * Math.exp(-(since - 0.14) * 12) : 0) + (since > 0.3 && hsh(slot + 0.5) > 0.5 ? 0.5 * Math.exp(-(since - 0.3) * 10) : 0));
    const boltX = (hsh(slot * 1.7 + 3) - 0.5) * 0.36;
    for (let i = 0; i < N; i++) {
      const k = (i === HOME ? 0 : i < HOME ? i + 1 : i) * 6, d = dots[i];   // ours goes first: alone, it is all that need be drawn
      inst[k] = d[0] * beat - cx; inst[k + 1] = (d[1] - HCY) * beat + HCY - cy; inst[k + 2] = RAD * beat; inst[k + 3] = i * 1.618 + 0.37;
      inst[k + 4] = i === HOME ? 0 : i === STORM ? 2 : 1;
      let ds = Math.abs(i / N - sweep); ds = Math.min(ds, 1 - ds);
      let b = out * (0.75 * Math.exp(-ds * ds * 900) + 0.10 * Math.sin(clock * 2.3 + i * 2.4));
      if (i === HOME) b += out * (0.9 + 0.3 * Math.sin(clock * 1.3));
      if (i === STORM) b += out * (0.7 + 0.5 * Math.sin(clock * 3.1));
      inst[k + 5] = b;
    }
    gl.disable(gl.BLEND);
    const covered = Math.hypot(h * asp, h) + Math.hypot(cx - hx, cy - hy) < RAD * 0.97;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texN);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texH);
    if (!covered) {
      gl.useProgram(P_BG.p); gl.bindVertexArray(vaoBg);
      gl.uniform1i(P_BG.u.uN, 0); gl.uniform1i(P_BG.u.uH, 1); gl.uniform1f(P_BG.u.uT, clock);
      gl.uniform4f(P_BG.u.uCam, cx, cy, h * asp, h);
      gl.uniform3f(P_BG.u.uHome, hx, hy, out);
      gl.uniform4f(P_BG.u.uK, ppu, beat, sm((e - 0.5) / 0.4), (beat - 1) / 0.018);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.useProgram(P_DOT.p); gl.bindVertexArray(vaoDot);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
    gl.uniform1i(P_DOT.u.uN, 0); gl.uniform1f(P_DOT.u.uT, clock);
    gl.uniform3f(P_DOT.u.uFlash, flash, boltX, slot);
    gl.uniform2f(P_DOT.u.uSide, SIDE[0], SIDE[1]);
    gl.uniform2f(P_DOT.u.uView, 1 / (h * asp), 1 / h); gl.uniform1f(P_DOT.u.uPx, ppu);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, covered ? 1 : N);
    gl.bindVertexArray(null);
  }

  // ---------- looking in: "#info" says how the device is doing
  let infoEl = null, iN = 0, iSum = 0, iWorst = 0, iAt = 0, stepped = "";
  if (/info/.test(String(location.hash) + String(location.search))) {
    infoEl = document.createElement("pre");
    infoEl.style.cssText = "position:absolute;left:8px;top:calc(8px + env(safe-area-inset-top,0px));margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;color:#cfe;background:rgba(0,0,0,.55);border-radius:6px;pointer-events:none;z-index:5;white-space:pre";
    root.appendChild(infoEl);
  }
  function info(raw, now) {
    iN++; iSum += raw; if (raw > iWorst) iWorst = raw;
    if (now - iAt < 1000) return;
    const ri = gl.getExtension("WEBGL_debug_renderer_info");
    infoEl.textContent = "screen " + W + "x" + H + " @" + +(window.devicePixelRatio || 1).toFixed(2) + "  drawn " + glc.width + "x" + glc.height + " (x" + DPR.toFixed(2) + ")\n"
      + (1000 / (iSum / iN)).toFixed(0) + " fps  mean " + (iSum / iN).toFixed(1) + " ms  worst " + iWorst.toFixed(0) + " ms" + (stepped ? "  " + stepped : "") + "\n"
      + (ri ? String(gl.getParameter(ri.UNMASKED_RENDERER_WEBGL)).slice(0, 60) : "");
    iN = 0; iSum = 0; iWorst = 0; iAt = now;
  }
  // If the device cannot keep up, give up a little sharpness, once and late, and take it back if that did not help.
  const pace = { n: 0, sum: 0, at: 0, state: 0, was: 0, base: 0 };
  function watch(raw, now) {
    if (pace.state === 3 || raw > 250) return;
    pace.n++; pace.sum += raw;
    if (!pace.at) pace.at = now;
    if (now - pace.at < 4000) return;
    const mean = pace.sum / pace.n; pace.n = 0; pace.sum = 0; pace.at = now;
    if (pace.state === 0) { if (mean > 24 && clock > 6) { pace.state = 1; pace.was = mean; pace.base = dprCap; dprCap = DPR * 0.84; stepped = "eased"; resize(); } }
    else if (pace.state === 1) { if (mean > pace.was * 0.9) { dprCap = pace.base; stepped = "eased, undone"; resize(); } pace.state = 3; }
  }

  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!W) { resize(); if (!W) return; }
    const raw = last ? now - last : 16.7; last = now;
    const dt = Math.min(0.05, raw / 1000);
    clock += dt;
    // it stays inside the bead until it is touched; the ring says so
    pos = Math.min(go ? END : T_IN, Math.max(0, pos + dir * dt * (dir < 0 ? 1.7 : go && pos < T_IN ? 3 : 1)));
    if (dir < 0 && pos < T_IN * 0.5) { pos = T_IN * 0.5; dir = 1; go = false; }
    const w = !go && clock > 2.2;
    if (w !== waiting) { waiting = w; root.classList.toggle("wait", w); }
    draw();
    if (!shown) { shown = true; root.classList.add("on"); }
    const atEnd = pos >= END - 0.01 && dir > 0;
    if (atEnd !== ended) { ended = atEnd; root.classList.toggle("end", ended); }
    watch(raw, now);
    if (infoEl) info(raw, now);
  }
  const onKey = ev => { if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); tap(); } };
  const onVis = () => { last = 0; };
  glc.addEventListener("pointerdown", tap, { passive: true });
  glc.addEventListener("keydown", onKey);
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  resize();
  raf = requestAnimationFrame(frame);
  return function () {
    dead = true; cancelAnimationFrame(raf);
    glc.removeEventListener("pointerdown", tap); glc.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis);
    if (infoEl) infoEl.remove();
    const lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
  };
}
