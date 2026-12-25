import * as THREE from "three";
// /hearts-v58 "The Touch": the forty-fifth bead holds a house, seen from straight above, bare, grey and dim. He, a gold light, brings the things in through the door one after another and sets them down anyhow: a rug, a sofa, a table, two armchairs, a shelf, a lamp that does not burn, pots of bare twigs. It is full, and it is cheerless. He goes out to seek her, a rose light, finds her at once and brings her home. In the middle of the room she touches the floor, once; from her touch it goes out through the whole house: the boards turn warm, the sun comes in, every thing turns right and finds its place, the lamp burns, the twigs bloom, a carpet spreads from where she stood, a heart, flowers open round it, and the bare ground outside becomes a garden. The two lights sit side by side on the sofa. Small white flowers, an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeRoom). Every finished bead is a picture.
// assets: beads, the sheet of finished beads (compose.py; slim.tile says where each lies: the nearest one back from ours largest).
// ---------- the stage: one three.js renderer on a canvas of its own that lies over the beads' canvas. A scene in three dimensions is drawn
// through it into one bead: what is out of focus is blurred, bright things spill light, and the last pass gives the picture the look of the bead's glass.
function makeStage(THREE, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  renderer.autoClear = false; renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const gl = renderer.getContext();
  const HDR = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  const TYPE = HDR ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const KQ = 0.52;                      // one bead radius is this much of the look's tangent
  const mix = (a, b, t) => a + (b - a) * t;
  // what every scene's shaders share: the time, the focus, where the eye is
  const U = { uT: { value: 0 }, uCoc: { value: new THREE.Vector4(0, 10, 0, 0) }, uCam: { value: new THREE.Vector3() } };
  const COC = `uniform vec4 uCoc;\nfloat cocOf(float z) { return clamp(.5 + .5 * uCoc.x * (1. / uCoc.y - 1. / max(z, .05)), 0., 1.); }\n`;

  // ----- after the scene: what is out of focus is blurred, bright things spill light, then the look of the bead's glass
  const VS_FS = `precision highp float; in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
  const fsGeo = new THREE.BufferGeometry(); fsGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false;
  const fsScene = new THREE.Scene(); fsScene.add(fsMesh);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const post = (fragmentShader, uniforms, extra) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: VS_FS, fragmentShader: "precision highp float; in vec2 vUv; out vec4 o;\n" + fragmentShader, uniforms, depthTest: false, depthWrite: false }, extra || {}));
  const mHalf = post(`uniform sampler2D tA; uniform vec2 uPxl;
void main() { vec4 a = texture(tA, vUv + uPxl * vec2(-.5, -.5)), b = texture(tA, vUv + uPxl * vec2(.5, -.5)), c = texture(tA, vUv + uPxl * vec2(-.5, .5)), d = texture(tA, vUv + uPxl * vec2(.5, .5));
  o = (a + b + c + d) * .25; }`, { tA: { value: null }, uPxl: { value: new THREE.Vector2() } });
  // the same, for a scene drawn with three's own materials: how far out of focus each point is, is taken from how deep it lies
  const mHalfZ = post(`uniform sampler2D tA; uniform highp sampler2D tZ; uniform vec2 uPxl; uniform vec2 uNF;
` + COC + `float cz(vec2 uv) { float d = texture(tZ, uv).r; return cocOf(uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x))); }
void main() { vec2 a = vUv + uPxl * vec2(-.5, -.5), b = vUv + uPxl * vec2(.5, -.5), c = vUv + uPxl * vec2(-.5, .5), d = vUv + uPxl * vec2(.5, .5);
  o = vec4((texture(tA, a).rgb + texture(tA, b).rgb + texture(tA, c).rgb + texture(tA, d).rgb) * .25, (cz(a) + cz(b) + cz(c) + cz(d)) * .25); }`, { tA: { value: null }, tZ: { value: null }, uPxl: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(0.5, 700) }, uCoc: U.uCoc });
  const mDof = post(`uniform sampler2D tA; uniform vec2 uPxl; uniform float uR;
void main() {
  vec4 c0 = texture(tA, vUv); vec3 acc = vec3(0.); float wsum = 0.;
  for (int i = 0; i < 28; i++) {
    float fi = float(i) + .5, r = sqrt(fi / 28.) * uR, th = fi * 2.39996323;
    vec4 s = texture(tA, vUv + vec2(cos(th), sin(th)) * r * uPxl);
    float cs = abs(s.a * 2. - 1.) * uR, w = smoothstep(r - 1., r + .5, cs);
    acc += s.rgb * w; wsum += w;
  }
  float own = abs(c0.a * 2. - 1.);
  o = vec4(wsum > 0. ? acc / wsum : c0.rgb, clamp(max(wsum / 11., own * 2.2), 0., 1.));
}`, { tA: { value: null }, uPxl: { value: new THREE.Vector2() }, uR: { value: 8 } });
  const mFill = post(`uniform sampler2D tA; uniform vec2 uPxl; uniform float uR;
void main() {
  vec4 c0 = texture(tA, vUv); float r = c0.a * uR * .30; vec4 acc = c0;
  for (int i = 0; i < 8; i++) { float th = float(i) * .785398 + .39; acc += texture(tA, vUv + vec2(cos(th), sin(th)) * r * uPxl); }
  o = acc / 9.;
}`, { tA: { value: null }, uPxl: { value: new THREE.Vector2() }, uR: { value: 8 } });
  const mDown = post(`uniform sampler2D tA; uniform vec2 uPxl; uniform float uKnee;
void main() { vec3 a = texture(tA, vUv + uPxl * vec2(-1., -1.)).rgb, b = texture(tA, vUv + uPxl * vec2(1., -1.)).rgb, c = texture(tA, vUv + uPxl * vec2(-1., 1.)).rgb, d = texture(tA, vUv + uPxl * vec2(1., 1.)).rgb, e = texture(tA, vUv).rgb;
  vec3 s = (a + b + c + d) * .2 + e * .2;
  if (uKnee > 0.) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(uKnee * .35, uKnee * 1.6, l); s = min(s, vec3(6.)); }
  o = vec4(s, 1.); }`, { tA: { value: null }, uPxl: { value: new THREE.Vector2() }, uKnee: { value: 0 } });
  const mUp = post(`uniform sampler2D tA; uniform sampler2D tB; uniform vec2 uPxl; uniform float uMix;
void main() { vec3 s = (texture(tA, vUv + uPxl * vec2(-1., -1.)).rgb + texture(tA, vUv + uPxl * vec2(1., -1.)).rgb + texture(tA, vUv + uPxl * vec2(-1., 1.)).rgb + texture(tA, vUv + uPxl * vec2(1., 1.)).rgb) * .25;
  o = vec4(texture(tB, vUv).rgb + s * uMix, 1.); }`, { tA: { value: null }, tB: { value: null }, uPxl: { value: new THREE.Vector2() }, uMix: { value: 1 } });
  const mFinal = post(`uniform sampler2D tS; uniform sampler2D tD; uniform sampler2D tB; uniform vec4 uBead; uniform vec4 uBead2; uniform vec3 uEdge; uniform float uT; uniform vec2 uRes; uniform float uExp, uBloom;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 n = vUv * 2. - 1.;
  vec2 vQ = (n - uBead.xy) * vec2(uBead.w, 1.) / uBead.z; float d = length(vQ), aa = 1.2 / uBead2.x;
  if (d > 1. + aa) discard;
  vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
  vec2 uv = (uBead.xy + q * uBead.z / uBead2.y / vec2(uBead.w, 1.)) * .5 + .5;
  vec4 s = texture(tS, uv), f = texture(tD, uv);
  vec3 c = mix(s.rgb, f.rgb, f.a) + texture(tB, uv).rgb * uBloom;
  c = pow(aces(c * uExp), vec3(1. / 2.2));
  c += (h2(gl_FragCoord.xy + fract(uT) * 71.) - .5) * .018;
  c *= 1.06 - .36 * smoothstep(.45, 1.5, length(q));
  float rim = smoothstep(.66, 1., d); c *= 1. - .34 * rim * rim;
  c += uEdge * (smoothstep(.92, .99, d) * .42 + .55 * exp(-dot(vQ - vec2(-.5, .56), vQ - vec2(-.5, .56)) * 34.) * smoothstep(.55, .75, d));
  c = max(c, 0.) * (1. + uBead2.z);
  float a = smoothstep(1. + aa, 1. - aa, d) * uBead2.w;
  o = vec4(c * a, a);
}`, { tS: { value: null }, tD: { value: null }, tB: { value: null }, uBead: { value: new THREE.Vector4() }, uBead2: { value: new THREE.Vector4() }, uEdge: { value: new THREE.Vector3(1, 0.84, 0.74) }, uT: U.uT, uRes: { value: new THREE.Vector2() }, uExp: { value: 1.25 }, uBloom: { value: 0.42 } },
    { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });

  let RW = 0, RH = 0, rtS = null, rtH = null, rtD = null, rtE = null, down = [], up = [];
  const mk = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), Object.assign({ type: TYPE, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false, stencilBuffer: false }, o || {}));
  function resize(w, h) {
    if (w === RW && h === RH) return;
    RW = w; RH = h; renderer.setSize(w, h, false);
    [rtS, rtH, rtD, rtE, ...down, ...up].forEach(t => t && t.dispose());
    rtS = mk(w, h, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h) });
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    rtH = mk(hw, hh); rtD = mk(hw, hh); rtE = mk(hw, hh);
    down = []; up = [];
    for (let i = 0, a = hw, b = hh; i < 5; i++) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); down.push(mk(a, b)); if (i < 4) up.push(mk(a, b)); }
  }
  let box = null;                                                   // the bead's part of the screen (-1..1), or null when it is all of it
  function aim(rt, margin, wipe) {                                  // draw into this, and only into the bead's part of it
    const w = rt ? rt.width : RW, h = rt ? rt.height : RH;
    let full = !box, x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (box) {
      x0 = Math.max(0, Math.floor((box[0] * 0.5 + 0.5) * w - margin)); x1 = Math.min(w, Math.ceil((box[2] * 0.5 + 0.5) * w + margin));
      y0 = Math.max(0, Math.floor((box[1] * 0.5 + 0.5) * h - margin)); y1 = Math.min(h, Math.ceil((box[3] * 0.5 + 0.5) * h + margin));
      full = x0 === 0 && y0 === 0 && x1 === w && y1 === h;
    }
    if (rt) {
      rt.scissorTest = false;
      if (wipe || !full) { renderer.setRenderTarget(rt); renderer.clear(); }
      if (!full) { rt.scissor.set(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); rt.scissorTest = true; }
      renderer.setRenderTarget(rt);
    } else {
      renderer.setRenderTarget(null); renderer.setScissorTest(!full);
      if (!full) renderer.setScissor(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
    }
  }
  const pass = (mat, target, margin) => { fsMesh.material = mat; aim(target, margin == null ? 2 : margin, false); renderer.render(fsScene, fsCam); };

  const tgt = new THREE.Vector3();
  function begin() { renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.clear(); }
  // sc: a scene (see makeCranes); st: t seconds; bx, by the bead's middle on the screen (-1..1); rn its radius as a part of half the screen's height; px its radius in pixels; b extra light; vh half the height seen while the bead fills the screen
  function draw(sc, st) {
    const asp = RW / RH, lod = Math.min(1, Math.max(0, (st.px - 5) / 13)), lodS = lod * lod * (3 - 2 * lod);
    const reach = 1 + 1.3 / st.px;
    if (lodS <= 0 || st.bx - st.rn * reach / asp > 1 || st.bx + st.rn * reach / asp < -1 || st.by - st.rn * reach > 1 || st.by + st.rn * reach < -1) return false;
    const t = st.t;
    U.uT.value = t;
    // how far the farthest corner of the screen is from the bead's middle: the glass bends the look only near its rim
    let dm = 0; for (const sx of [-1, 1]) for (const sy of [-1, 1]) dm = Math.max(dm, Math.hypot((sx - st.bx) * asp, sy - st.by) / st.rn);
    const sdm = Math.min(1, Math.max(0, (Math.min(1, dm) - 0.62) / 0.38)), m = 1 + 0.28 * sdm * sdm * (3 - 2 * sdm);
    const pxq = st.px / m;                                                      // pixels for one bead radius, as drawn here
    const L = sc.frame(st, { asp, m, pxq });                                    // the scene moves what moves in it and says where the eye is
    const camera = sc.camera;
    camera.position.set(L.pos[0], L.pos[1], L.pos[2]); tgt.set(L.tgt[0], L.tgt[1], L.tgt[2]); camera.lookAt(tgt); camera.updateMatrixWorld();
    const near = L.near || 0.5, far = 700, k = KQ * m / st.rn * near;
    camera.projectionMatrix.makePerspective((-1 - st.bx) * asp * k, (1 - st.bx) * asp * k, (1 - st.by) * k, (-1 - st.by) * k, near, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    if (sc.sky) sc.sky.position.copy(camera.position);
    U.uCam.value.copy(camera.position);
    // focus: sharp where the scene says; what is nearer or farther is soft
    const RMAX = Math.max(3, Math.min(18, 0.011 * pxq * 2));
    U.uCoc.value.set(L.ap / 2 / KQ * pxq / RMAX, L.focus, RMAX, 0);
    const ext = st.rn * Math.max(1, 1.28 / m) * 1.01;
    box = [st.bx - ext / asp, st.by - ext, st.bx + ext / asp, st.by + ext];
    if (box[0] <= -1 && box[1] <= -1 && box[2] >= 1 && box[3] >= 1) box = null;
    if (sc.before) sc.before({ renderer, camera, aim, RW, RH });      // what the scene must draw first (the picture its floor mirrors)
    aim(rtS, RMAX + 3, true); renderer.render(sc.scene, camera);
    // half size, then the blur for what is out of focus
    if (sc.depthCoc) { mHalfZ.uniforms.tA.value = rtS.texture; mHalfZ.uniforms.tZ.value = rtS.depthTexture; mHalfZ.uniforms.uNF.value.set(near, far); mHalfZ.uniforms.uPxl.value.set(1 / RW, 1 / RH); pass(mHalfZ, rtH, RMAX / 2 + 2); }
    else { mHalf.uniforms.tA.value = rtS.texture; mHalf.uniforms.uPxl.value.set(1 / RW, 1 / RH); pass(mHalf, rtH, RMAX / 2 + 2); }
    mDof.uniforms.tA.value = rtH.texture; mDof.uniforms.uPxl.value.set(1 / rtH.width, 1 / rtH.height); mDof.uniforms.uR.value = RMAX / 2; pass(mDof, rtD);
    mFill.uniforms.tA.value = rtD.texture; mFill.uniforms.uPxl.value.set(1 / rtH.width, 1 / rtH.height); mFill.uniforms.uR.value = RMAX / 2; pass(mFill, rtE);
    // light that spills
    let src = rtH;
    for (let i = 0; i < down.length; i++) { mDown.uniforms.tA.value = src.texture; mDown.uniforms.uPxl.value.set(1 / src.width, 1 / src.height); mDown.uniforms.uKnee.value = i === 0 ? 0.85 : 0; pass(mDown, down[i]); src = down[i]; }
    for (let i = up.length - 1; i >= 0; i--) { mUp.uniforms.tA.value = src.texture; mUp.uniforms.tB.value = down[i].texture; mUp.uniforms.uPxl.value.set(1 / src.width, 1 / src.height); mUp.uniforms.uMix.value = 0.9; pass(mUp, up[i]); src = up[i]; }
    mFinal.uniforms.tS.value = rtS.texture; mFinal.uniforms.tD.value = rtE.texture; mFinal.uniforms.tB.value = src.texture;
    if (box) { const e1 = st.rn * reach; box = [st.bx - e1 / asp, st.by - e1, st.bx + e1 / asp, st.by + e1]; }
    mFinal.uniforms.uExp.value = L.exp != null ? L.exp : mix(1.25, 1.9, L.wide || 0);
    mFinal.uniforms.uBloom.value = L.bloom != null ? L.bloom : 0.42;
    mFinal.uniforms.uEdge.value.fromArray(sc.edge || [1, 0.84, 0.74]);
    mFinal.uniforms.uBead.value.set(st.bx, st.by, st.rn, asp); mFinal.uniforms.uBead2.value.set(st.px, m, st.b || 0, lodS); mFinal.uniforms.uRes.value.set(RW, RH);
    pass(mFinal, null);
    sc.last = L;
    return true;
  }
  // a scene that will be shown later is made ready ahead of time, so that nothing halts when it first comes into view
  function warm(sc) { try { const p = renderer.compileAsync(sc.scene, sc.camera); if (p && p.catch) p.catch(() => {}); } catch { /* it will be made ready when first drawn */ } renderer.setRenderTarget(null); }
  return { THREE, renderer, gl, hdr: HDR, KQ, U, COC, resize, begin, draw, warm,
    dispose() { [rtS, rtH, rtD, rtE, ...down, ...up].forEach(t => t && t.dispose()); renderer.dispose(); } };
}
// ---------- the room: a scene in three dimensions on the stage
// A bare house seen from straight above, grey and dim. He, a gold light, brings the things in through the door, one after another, and sets them down anyhow: a rug, a sofa, a table, two armchairs, a shelf, a lamp that does not burn, pots of bare twigs. It is full, and it is cheerless.
// Then he goes out to seek her, a rose light waiting outside, and finds her at once, and brings her home. In the middle of the room she touches the floor, once.
// From her touch it goes out through the whole house: the boards turn warm, the sun comes in at the windows, every thing turns right and finds its place, the lamp burns, the twigs leaf and bloom, a carpet spreads from where she stood, a heart, gold on his side and rose on hers, flowers open round its edge and the bare ground outside becomes a garden.
// The two lights sit down side by side on the sofa. Small white flowers: an M and an S.
function makeRoom(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();


  // ----- the moments: he begins to bring things in; the last is set down; he goes out to seek her; he is with her; they turn back; they stand in the room; her one touch; they sit down; the heart is whole; the letters; still; it glows
  const T_IN = 0.6, TRIP = 0.9, CARRY = 0.62, NTRIP = 9, T_DONE = T_IN + NTRIP * TRIP, T_GO = T_DONE + 0.7, T_MEET = T_GO + 1.4, T_BACK = T_MEET + 0.4, T_ARR = T_BACK + 1.7, T_TOUCH = T_ARR + 0.3, WSP = 10.5, T_SIT = T_TOUCH + 3.6, T_LIMB = T_TOUCH + 5.0, T_LET = T_LIMB + 0.2, T_LETD = 2.2, T_STILL = T_LET + 3.0, T_GLOW = T_STILL + 1.6, T_BEAT = T_GLOW + 1.65;
  const HD = 1.3, CY = 1.5, RBEAD = 40, RX = 24, RY0 = -24, RY1 = 27, OUT = [0, -34], RP = [15, -37], SOFA = [0, -9];

  const HP = (a, s) => [16 * Math.pow(Math.sin(a), 3) * HD * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD * s + CY];
  const through = (pts, per) => { const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out; };
  const along = (pts, step) => { const o = [pts[0].slice()]; let need = step;
    for (let i = 1; i < pts.length; i++) { let a = pts[i - 1]; const b = pts[i]; let L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (L >= need) { const u = need / L; a = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; o.push(a); L -= need; need = step; } need -= L; }
    return o; };
  const LS = 0.62, LC = [8.6, 7.4], Wd = (p, sg) => [sg * LC[0] + p[0] * LS, LC[1] + p[1] * LS];
  const M_PTS = along([[-4.0, -4.6], [-4.0, 4.6], [0, -1.0], [4.0, 4.6], [4.0, -4.6]].map(p => Wd(p, -1)), 0.55);
  const S_PTS = along(through([[2.9, 3.3], [1.5, 4.6], [-0.5, 4.5], [-2.3, 3.3], [-1.9, 1.3], [0, 0.1], [1.9, -1.1], [2.4, -3.1], [0.7, -4.5], [-1.5, -4.4], [-2.9, -3.1]].map(p => Wd(p, 1)), 6), 0.55);

  // ----- the carpet: a heart, in rings from its middle out, each knowing how far out it lies
  const ggeo = new THREE.BufferGeometry();
  { const pos = [], lv = [], idx = [], NR = 14, NA = 160; for (let r = 0; r <= NR; r++) for (let a = 0; a < NA; a++) { const s = r / NR, p = HP(a / NA * Math.PI * 2, s); pos.push(p[0], p[1], 0.005); lv.push(s); }
    for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { const i0 = r * NA + a, i1 = r * NA + (a + 1) % NA, j0 = i0 + NA, j1 = i1 + NA; idx.push(i0, j0, i1, i1, j0, j1); }
    ggeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); ggeo.setAttribute("aLv", new THREE.BufferAttribute(new Float32Array(lv), 1)); ggeo.setIndex(idx); ggeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200); }

  // ----- every thing: where it belongs (place, how it is turned, size), where he put it and when (place, the second, a number of its own), what it is (side: 0 gold 1 rose 2 white, how far it is turned wrong, 1 for the two, kind: 0 the old rug, 1 the sofa, 2 an armchair, 3 the table, 4 the lamp, 5 a pot, 6 the shelf, 7 a flower, 8 a light)
  const trip = i => T_IN + i * TRIP;
  // place it belongs, turned, size | place he put it, trip | side, turned wrong, kind
  const FUR = [
    [1.5, 0.5, 0.22, 7.2, 1.5, 0.5, 0, 2, 0, 0],
    [0, 25.1, 0, 9.5, -4, 22.3, 5, 2, -0.10, 6],
    [-20.5, -20.5, 0, 1.9, -18, -4, 7, 0, 0, 5], [20.5, -20.5, 0, 1.9, 4, -18, 7, 1, 0, 5], [-15.5, 2.5, 0, 1.7, -6, 16, 8, 0, 0, 5], [15.5, 2.5, 0, 1.7, 19, 3, 8, 1, 0, 5],
    [SOFA[0], SOFA[1], Math.PI, 5.6, -11, -13, 1, 2, 0.55, 1],
    [-8.8, -3.0, Math.PI - 0.95, 2.5, -14, 9, 3, 0, 2.2, 2], [8.8, -3.0, Math.PI + 0.95, 2.5, 13, -11, 4, 1, -1.9, 2],
    [0, -2.0, 0, 2.6, 9, 9, 2, 2, 0.4, 3],
  ];
  const LAMPS = [[0, 7.6, 0, 3.4, 16, 17, 6, 2, 0, 4], [-7.7, -10.6, 0, 1.9, -4, -20, 6, 0, 0, 4], [7.7, -10.6, 0, 1.9, 10, -17, 6, 1, 0, 4]];
  const row = f => [f[0], f[1], f[2], f[3], f[4], f[5], trip(f[6]), rnd(), f[7], f[8], 0, f[9]];
  const FU = FUR.map(row), FL = [];
  // the flowers: round the carpet's edge, and out in the garden; each opens when her touch reaches it
  { const edge = along((() => { const r = []; for (let i = 0; i <= 900; i++) r.push(HP(Math.PI * 2 * i / 900, 1.075)); return r; })(), 1.12);
    edge.forEach(p => { const q = [p[0] + (rnd() - 0.5) * 0.5, p[1] + (rnd() - 0.5) * 0.5]; FL.push([q[0], q[1], rnd() * 6.3, 0.62 + 0.30 * rnd(), 999, 0, T_TOUCH + Math.hypot(q[0], q[1]) / WSP + 0.35 + rnd() * 0.4, rnd(), q[0] < 0 ? 0 : 1, rnd(), 0, 7]); });
    let n = 0; while (n < 190) { const x = (rnd() - 0.5) * 96, y = (rnd() - 0.5) * 124; if (Math.abs(x) < RX + 2.6 && y > RY0 - 2.6 && y < RY1 + 2.6) continue; if (Math.abs(x) < 4.4 && y < RY0) continue; if (Math.hypot(x, y) > 47 && Math.abs(x) > 30) continue;
      FL.push([x, y, rnd() * 6.3, 0.55 + 0.45 * rnd(), 999, 0, T_TOUCH + Math.hypot(x, y) / WSP + 0.35 + rnd() * 0.5, rnd(), rnd() < 0.2 ? 2 : x < 0 ? 0 : 1, rnd(), 0, 7]); n++; } }
  [M_PTS, S_PTS].forEach(P => P.forEach((p, j) => { FL.push([p[0], p[1], rnd() * 6.3, 0.56 + 0.14 * rnd(), 999, 0, T_LET + j / P.length * (T_LETD - 0.9) + rnd() * 0.15, rnd(), 2, rnd(), 0, 7]); }));
  const LI = [[0, 0, 0, 3.6, 0, 0, -99, 0.5, 0, 0.5, 1, 8], [0, 0, 0, 3.6, 0, 0, -99, 0.5, 1, 0.5, 1, 8]];
  // the trees outside: bare until her touch reaches them; and the butterflies that come after it (the middle of its way, where on it, size | how wide its way is, when it comes)
  const TR = [[-15, 41, 6.5], [14, 45, 7.5], [-19, -40, 7], [17, -45, 7.5], [33, 31, 6], [-33, -31, 6], [35, -17, 5.5], [-35, 12, 5.5], [-3, 56, 7], [4, -58, 7]].map((p, i) => [p[0], p[1], rnd() * 6.3, p[2], p[0], p[1], 0, rnd(), i % 2, 0, 0, 9]);
  const BF = []; for (let i = 0; i < 18; i++) { const inn = i < 5, x = inn ? (rnd() - 0.5) * 30 : (rnd() - 0.5) * 52, y = inn ? -19 + rnd() * 5 + (i % 2) * 40 : (rnd() < 0.5 ? -1 : 1) * (31 + rnd() * 20) + 1.5;
    BF.push([x, y, rnd() * 6.3, 1.2 + 0.5 * rnd(), 3 + rnd() * 5, 2 + rnd() * 3, T_TOUCH + Math.hypot(x, y) / WSP + 1 + rnd() * 2.5, rnd(), i % 2, rnd(), 0, 10]); }
  const L = FU.concat(TR, FL, LAMPS.map(row), BF, LI), NL = L.length;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 1, 3, 2]);
  { const E = new Float32Array(NL * 4), S = new Float32Array(NL * 4), C = new Float32Array(NL * 4);
    L.forEach((l, i) => { E.set(l.slice(0, 4), i * 4); S.set(l.slice(4, 8), i * 4); C.set(l.slice(8, 12), i * 4); });
    geo.setAttribute("aE", new THREE.InstancedBufferAttribute(E, 4)); geo.setAttribute("aS", new THREE.InstancedBufferAttribute(S, 4)); geo.setAttribute("aC", new THREE.InstancedBufferAttribute(C, 4)); }
  geo.instanceCount = NL; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);

  // ----- a smooth way through rows of numbers (the first is the second it holds at), that never goes past the next row and back; lg: which numbers are sizes
  function track(K, t, lg) {
    const n = K.length, NK = K[0].length; if (t <= K[0][0]) return K[0]; if (t >= K[n - 1][0]) return K[n - 1];
    let k = 0; while (K[k + 1][0] < t) k++;
    const a = K[Math.max(0, k - 1)], b = K[k], c = K[k + 1], d = K[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NK; i++) {
      const Lg = lg && lg.indexOf(i) >= 0, f = Lg ? Math.log : x => x, A0 = f(a[i]), B0 = f(b[i]), C0 = f(c[i]), D0 = f(d[i]);
      let m1 = (C0 - A0) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D0 - B0) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C0 - B0; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B0 + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * C0 + (u3 - u2) * m2;
      out.push(Lg ? Math.exp(v) : v);
    }
    return out;
  }

  // uH0: where his light is and how strong; uH1: hers; uW: how far her touch has gone out through the house; uRug: how far the carpet has spread
  const U = { uT: stage.U.uT, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uWarm: { value: 0 }, uH0: { value: new THREE.Vector4() }, uH1: { value: new THREE.Vector4() }, uW: { value: -30 }, uRug: { value: 0 } };
  const NOISE = `float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
float bx(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return r - length(max(d, 0.)) - min(max(d.x, d.y), 0.); }
const vec3 GOLD = vec3(1., .66, .10), ROSE = vec3(1., .30, .50);
`;
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const raw = o => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: U }, o));
  const MAT = "uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix;\n";
  const put = (g, mat, order) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order || 0; root.add(m); return m; };
  const flat = { side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false };

  // ----- the house from above: the boards of the floor, the walls with their windows and the door, the ground outside. Grey and dim until her touch has passed; then warm wood, sun through the windows, pale walls, and a garden outside
  put(new THREE.PlaneGeometry(1400, 1400, 1, 1), raw({ vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vW; out vec4 o; uniform float uT, uLight, uWarm, uBeat, uW;
${NOISE}void main() { vec2 p = vW.xy; float lp = length(p), w = sm5((uW - lp) / 5.);
  float din = min(${F(RX, 1)} - abs(p.x), min(p.y - (${F(RY0, 1)}), ${F(RY1, 1)} - p.y)); float door = step(abs(p.x), 4.4) * step(p.y, ${F(RY0 + 1, 1)});
  float inside = smoothstep(-.05, .05, din), wall = (1. - inside) * smoothstep(-1.75, -1.6, din) * (1. - door);
  vec3 col = vec3(0.);
  if (din > -1.8) { // the floor
    float by = floor(p.y / 1.7), fy = fract(p.y / 1.7), hx = h21(vec2(by, 7.)), bxx = p.x / 9. + hx * 5., tone = h21(vec2(by, floor(bxx)));
    float seam = smoothstep(.0, .05, fy) * smoothstep(1., .95, fy) * smoothstep(.0, .012, abs(fract(bxx) - .5) * 2. - .0) ; seam = mix(.62, 1., seam * smoothstep(.0, .01, fract(bxx)));
    float grain = vn(vec2(p.x * .7 + hx * 30., p.y * 9.));
    vec3 live = mix(vec3(.215, .122, .054), vec3(.325, .195, .09), tone) * (.88 + .22 * grain), grey = vec3(.066, .068, .075) * (.75 + .5 * tone) * (.9 + .2 * grain);
    // the sun through the windows, laid slanting on the boards
    float u = p.x + ${F(RX, 1)}, v = p.y - 5. + u * .55, sunL = smoothstep(.0, 1.2, u) * smoothstep(17., 12., u) * smoothstep(6., 5.3, abs(v)) * smoothstep(.25, .55, abs(v));
    float v2 = ${F(RY1, 1)} - p.y, u2 = abs(p.x - v2 * .45) - 11., sunT = smoothstep(.0, 1.2, v2) * smoothstep(11., 7., v2) * smoothstep(4.6, 4., abs(u2)) * smoothstep(.2, .45, abs(u2));
    live *= 1. + .55 * max(sunL, sunT) * (.9 + .1 * sin(uT * .7));
    live *= 1. - .22 * smoothstep(3.5, .0, u) * (1. - sunL) - .22 * smoothstep(3.5, .0, v2) * (1. - sunT);
    grey *= .72 + .5 * vn(p * .28 + 11.);
    if (w < .999) { vec2 cq = vec2(${F(RX, 1)} - abs(p.x), min(p.y - (${F(RY0, 1)}), ${F(RY1, 1)} - p.y)); float cr = length(cq), ct = atan(cq.y, cq.x);
      float web = max(smoothstep(.06, .0, abs(sin(ct * 9.)) * cr * .11), smoothstep(.05, .0, abs(fract(cr * .75 + .12 * sin(ct * 18.)) - .5) / .75)) * smoothstep(7.5, 5., cr); grey += vec3(.07, .072, .08) * web; }
    // the hearth in the wall: cold, then a fire in it and its light on the boards
    { vec2 hq = p - vec2(${F(RX, 1)}, -12.5); float fl = .75 + .15 * sin(uT * 9.) + .25 * vn(vec2(uT * 3., 4.)); live += vec3(1., .42, .10) * .40 * fl * exp(-dot(hq, hq) / 50.); }
    col = mix(grey, live, w) * seam;
    { vec2 hq = p - vec2(${F(RX - 0.9, 1)}, -12.5); float hb = bx(hq, vec2(1.3, 3.6), .2), hin = smoothstep(0., .1, hb), op = smoothstep(0., .1, bx(hq + vec2(.5, 0.), vec2(.75, 2.2), .2));
      float fl = .7 + .2 * sin(uT * 11. + hq.y * 3.) + .35 * vn(vec2(hq.y * 2.2, uT * 4.));
      vec3 stone = mix(vec3(.13, .13, .14), vec3(.36, .31, .26), w) * (.85 + .3 * h21(floor(hq * vec2(1.6, 1.1) + 20.)));
      vec3 fire = mix(vec3(.03, .03, .035), mix(vec3(.95, .25, .03), vec3(1., .85, .35), smoothstep(.5, 1.1, fl * (1. - abs(hq.y) / 2.4))) * fl, w);
      col = mix(col, mix(stone, fire, op), hin); } }
  if (din < .1) { // outside: bare grey ground, then grass, and a path of pale stones from the door
    float n = vn(p * 1.4), f = vn(p * 5.); vec3 grey = vec3(.052, .054, .060) * (.8 + .4 * vn(p * .4)) * (.9 + .2 * f);
    vec3 live = mix(vec3(.034, .115, .032), vec3(.08, .20, .05), .55 * n + .45 * f) * (.85 + .25 * vn(p * .25 + 7.));
    vec2 st = vec2(p.x, p.y + 100.) / vec2(3.4, 2.6); st.x += .5 * mod(floor(st.y), 2.); vec2 sf = fract(st) - .5; float pv = smoothstep(.46, .40, max(abs(sf.x), abs(sf.y))) * step(abs(p.x), 3.4) * step(p.y, ${F(RY0 - 0.5, 1)});
    live = mix(live, vec3(.30, .275, .24) * (.85 + .3 * h21(floor(st))), pv); grey = mix(grey, vec3(.10, .10, .105) * (.85 + .3 * h21(floor(st))), pv);
    // the wall's shadow on the ground, away from the sun
    float shd = smoothstep(2.6, .0, max(p.x - ${F(RX + 1.7, 1)}, ${F(RY0 - 1.7, 1)} - p.y)) * step(-1.7, -din) * step(p.x, ${F(RX + 4.5, 1)}) * step(${F(RY0 - 4.5, 1)}, p.y) * (1. - door);
    live *= 1. - .35 * shd;
    col = mix(mix(grey, live, w), col, max(inside, door * step(${F(RY0 - 1.7, 1)}, p.y))); }
  if (wall > .001) { // the walls from above, and the glass in them
    float gl = step(-1.3, din) * 0. ; float win = max(step(abs(p.y - 5.), 5.5) * step(${F(RX - 0.1, 1)}, abs(p.x)), step(abs(abs(p.x) - 11.), 4.2) * step(${F(RY1 - 0.1, 1)}, p.y));
    vec3 live = vec3(.42, .38, .31) * (.92 + .1 * vn(p * 3.)), grey = vec3(.15, .15, .16);
    vec3 glassL = vec3(.30, .50, .58) * (.9 + .25 * vn(p * 2. + uT * .2)), glassG = vec3(.10, .11, .125); float pane = win * smoothstep(-1.35, -1.2, din) * smoothstep(-.25, -.4, din);
    vec3 wc = mix(mix(grey, live, w), mix(glassG, glassL, w), pane);
    { float iv = smoothstep(.50, .62, vn(p * .55 + 5.)) * (.4 + .6 * smoothstep(-.6, -1.6, din)) * w * (1. - pane * .7); vec3 ivc = mix(vec3(.03, .13, .035), vec3(.09, .25, .06), vn(p * 3.));
      float bl = smoothstep(.74, .80, vn(p * 2.6 + 40.)); ivc = mix(ivc, p.x < 0. ? vec3(1., .80, .26) : vec3(1., .52, .68), bl); wc = mix(wc, ivc, iv); } wc *= .85 + .15 * smoothstep(-1.7, -.9, din);
    col = mix(col, wc, wall); }
  // her touch going out: a ring of light on everything
  { float fade = step(0., uW) * smoothstep(66., 30., uW), d0 = lp - uW, ring = exp(-d0 * d0 / 7.) + .45 * exp(-(d0 + 5.) * (d0 + 5.) / 5.) + .25 * exp(-(d0 + 10.) * (d0 + 10.) / 5.);
    col += (mix(GOLD, ROSE, .75) * .15 * ring + vec3(1., .95, .88) * 2.2 * pow(vn(p * 3.4 + uT * .6), 16.) * exp(-d0 * d0 / 12.)) * fade; }
  col *= mix(.80, 1., w);
  { vec2 d = p - vec2(0., 2.5); col += mix(GOLD, ROSE, smoothstep(-7., 7., p.x)) * uWarm * (.03 + .03 * uBeat) * exp(-dot(d, d) / 520.); }
  col *= 1. - .30 * dot(p / 90., p / 90.);
  o = vec4(max(col, 0.) * uLight, 1.); }` }), 0);

  // ----- the carpet: it spreads from where she touched, woven gold on the one side and rose on the other, a pale border round it
  put(ggeo, raw(Object.assign({ vertexShader: `precision highp float; in vec3 position; in float aLv; ${MAT}out vec3 vW; out float vLv; void main() { vW = position; vLv = aLv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vW; in float vLv; out vec4 o; uniform float uLight, uRug, uBeat;
${NOISE}void main() { vec2 p = vW.xy; float g = uRug * 1.3 - .08, a = smoothstep(g, g - .10, vLv + .05 * (vn(p * .9) - .5)) * step(.001, uRug); if (a < .004) discard;
  float sd = smoothstep(-3., 3., p.x); vec3 field = mix(vec3(.265, .14, .026), vec3(.275, .048, .105), sd), pale = mix(vec3(.50, .35, .12), vec3(.50, .23, .28), sd);
  vec2 l = vec2(p.x + p.y, p.x - p.y) * .36; vec2 lf = abs(fract(l) - .5); float lat = smoothstep(.07, .03, min(lf.x, lf.y)), dot1 = smoothstep(.16, .10, length(fract(l + .5) - .5));
  vec3 col = mix(field, pale, .55 * lat * smoothstep(.84, .80, vLv)); col = mix(col, pale * 1.1, dot1 * .7 * smoothstep(.84, .80, vLv));
  col = mix(col, vec3(.40, .335, .24), smoothstep(.86, .88, vLv)); col = mix(col, field * .8, smoothstep(.015, .008, abs(vLv - .93)) ); col = mix(col, field * .7, smoothstep(.012, .006, abs(vLv - .845)));
  { float an = atan(p.y - 1.5, p.x); col = mix(col, vec3(.44, .38, .28) * (.6 + .5 * step(.5, fract(an * 46.))), smoothstep(.962, .97, vLv)); col = mix(col, pale * 1.15, smoothstep(.5, .8, sin(an * 64.)) * smoothstep(.02, .012, abs(vLv - .80)) ); }
  col *= .90 + .12 * sin(p.x * 16.) * sin(p.y * 16.); col *= .93 + .10 * vn(p * .5 + 3.);
  o = vec4(col * (1. + .06 * uBeat) * uLight, a); }` }, flat)), 1);

  // ----- the things, each a flat picture turned its own way
  put(geo, raw(Object.assign({
    vertexShader: `precision highp float; in vec3 position; in vec4 aE, aS, aC; ${MAT}uniform float uS, uT, uBeat, uW; uniform vec4 uH0, uH1; out vec2 vQ; out vec4 vC; out float vSeed, vAng, vE, vX;
${NOISE}void main() { float seed = aS.w, k = aC.w, sz = aE.w, ang = aE.z, e = 1., x = 0.; vec2 sc = vec2(sz), P = aE.xy;
  if (k < 6.5) { // a piece of the house: he carries it in through the door and sets it down, anyhow; her touch turns it right and moves it home
    float a = sm5((uS - aS.z) / ${F(CARRY, 2)}); x = sm5((uW - length(aS.xy)) / 6.); e = step(0., uS - aS.z);
    P = mix(mix(vec2(${F(OUT[0], 1)}, ${F(OUT[1], 1)}), aS.xy, a), aE.xy, x); ang = aE.z + aC.y * (1. - x) + (1. - a) * (seed - .5) * 1.5;
    sc = sz * (k < .5 ? vec2(1., .66) : k < 1.5 ? vec2(1., .44) : k > 5.5 ? vec2(1., .2) : vec2(1.)); sc *= 1. + .06 * sin(x * 3.14159); }
  else if (k > 9.5) { // a butterfly on a looping way of its own, its wings going
    e = sm5((uS - aS.z) / 1.2); float th = uT * (.30 + .25 * seed) + aE.z; P = aE.xy + vec2(cos(th) * aS.x, sin(th * 1.3 + seed * 5.) * aS.y);
    vec2 v = vec2(-sin(th) * aS.x, 1.3 * cos(th * 1.3 + seed * 5.) * aS.y); ang = atan(v.y, v.x) - 1.5708; sc = sz * e * vec2(.30 + .70 * abs(sin(uT * 8. + seed * 30.)), 1.); }
  else if (k > 8.5) { x = sm5((uW - length(aE.xy)) / 7.); sc *= .78 + .22 * x; ang += .03 * sin(uT * .8 + seed * 20.) * x; }
  else if (k < 7.5) { e = sm5((uS - aS.z) / 1.1); sc *= e * (1. + .10 * uBeat * step(1.5, aC.x)); ang += (1. - e) * 1.2 + .06 * sin(uT * .9 + seed * 40.); }
  else if (k < 8.5) { vec4 h = aC.x < .5 ? uH0 : uH1; P = h.xy; x = h.w; e = step(.001, h.w); sc *= 1. + .25 * max(0., h.w - 1.); }
  float c = cos(ang), s = sin(ang); vec2 q = position.xy * sc * step(.0005, e);
  vQ = position.xy; vC = aC; vSeed = seed; vAng = ang; vE = e; vX = x;
  gl_Position = projectionMatrix * viewMatrix * vec4(P + vec2(c * q.x - s * q.y, s * q.x + c * q.y), .02, 1.); }`,
    fragmentShader: `precision highp float; in vec2 vQ; in vec4 vC; in float vSeed, vAng, vE, vX; out vec4 o; uniform float uLight, uBeat, uT;
${NOISE}vec3 dull(vec3 c, float w) { return mix(vec3(dot(c, vec3(.30, .45, .25))) * vec3(.62, .64, .70) + .012, c, w); }
void main() { float cs = cos(vAng), sn = sin(vAng); vec2 sun = vec2(-.6 * cs + .8 * sn, .6 * sn + .8 * cs); vec3 col; float a; float k = vC.w; vec3 SH = vec3(.035, .03, .03);
  if (k > 9.5) { // a butterfly: four wings and a thin body
    vec2 q = vec2(abs(vQ.x), vQ.y); float up = 1. - length((q - vec2(.46, .26)) / vec2(.50, .56)), lo = 1. - length((q - vec2(.36, -.38)) / vec2(.36, .40)), wg = max(up, lo), bd = 1. - length(vQ / vec2(.07, .55));
    a = max(smoothstep(0., .12, wg), smoothstep(0., .3, bd)) * vE; if (a < .004) discard;
    vec3 wc = vC.x < .5 ? mix(vec3(.75, .38, .02), vec3(1., .78, .20), smoothstep(.0, .5, wg)) : mix(vec3(.70, .10, .30), vec3(1., .50, .68), smoothstep(.0, .5, wg)); wc = mix(wc, vec3(1., .96, .9), smoothstep(.08, .04, length(q - vec2(.58, .40))));
    col = mix(wc, vec3(.10, .07, .06), smoothstep(0., .3, bd)); }
  else if (k > 8.5) { // a tree from above: bare boughs; after her touch a round crown of leaves, blossom in it
    float r = length(vQ), th = atan(vQ.y, vQ.x), br = max(smoothstep(.05, .015, abs(sin(th * 2.5 + vSeed * 6.)) * r) * step(r, .86), smoothstep(.12, .08, r));
    float rc = (.80 + .10 * sin(th * 5. + vSeed * 9.) + .05 * sin(th * 11. + vSeed * 4.)) * vX, cr = smoothstep(rc + .02, rc - .06, r) * step(.001, vX);
    vec2 qs = vQ + sun * .16; float rs = length(qs), ths = atan(qs.y, qs.x), sh = smoothstep(rc + .04, rc - .10, rs * (1. + .0 * ths)) * .42 * step(.001, vX);
    a = max(max(br * (1. - .5 * vX), cr), sh); if (a < .004) discard;
    float cl = vn(vQ * 6. + vSeed * 20.), cl2 = vn(vQ * 15. + vSeed * 7.);
    vec3 g = mix(vec3(.020, .095, .028), vec3(.085, .235, .055), .6 * cl + .4 * cl2) * (.78 + .40 * smoothstep(-.6, .7, dot(vQ, sun))) * (1.05 - .35 * r);
    g = mix(g, vC.x < .5 ? vec3(.92, .58, .08) : vec3(.92, .32, .50), smoothstep(.74, .80, vn(vQ * 24. + vSeed * 33.)) * .95);
    col = mix(SH, vec3(.085, .075, .075), br); col = mix(col, g * (1. + .05 * uBeat), cr); }
  else if (k > 7.5) { // a light: his gold, hers rose
    float d = length(vQ); a = (exp(-d * d * 7.) * .75 + smoothstep(.6, .0, d) * .12) * min(vX, 1.6) * smoothstep(1., .7, d); if (a < .004) discard; a = min(a, 1.);
    col = mix(vC.x < .5 ? vec3(1., .74, .26) : vec3(1., .42, .58), vec3(1., .95, .9), exp(-d * d * 60.)); }
  else if (k > 6.5) { // a flower: five round petals; gold on the one side, rose on the other, white for the letters
    float d = length(vQ), th = atan(vQ.y, vQ.x), r = .56 + .28 * abs(cos(th * 2.5)), pet = smoothstep(r + .04, r - .04, d), sh = smoothstep(r + .10, r - .08, length(vQ + sun * .13)) * .40;
    a = max(pet, sh); if (a < .004) discard;
    vec3 pc = vC.x < .5 ? mix(vec3(1., .80, .22), vec3(1., .93, .62), vC.y) : vC.x < 1.5 ? mix(vec3(1., .46, .62), vec3(1., .74, .82), vC.y) : vec3(.99, .98, .96), mc = vC.x < .5 ? vec3(.95, .50, .05) : vC.x < 1.5 ? vec3(.85, .14, .36) : vec3(1., .80, .25);
    vec3 pcol = pc * (.80 + .20 * smoothstep(.1, .8, d)) * (.90 + .12 * abs(cos(th * 2.5)));
    col = mix(SH, mix(mc, pcol, smoothstep(.17, .24, d)), pet); col *= 1. + .2 * uBeat * step(1.5, vC.x); }
  else if (k > 5.5) { // the shelf: a long board against the wall, the backs of its books in a row
    vec2 q = vQ * vec2(1., .2); float d = bx(q, vec2(.98, .185), .02), in1 = smoothstep(0., .02, d), sh = smoothstep(-.02, .05, bx(q + sun * .035, vec2(.98, .185), .02)) * .45; a = max(in1, sh) * vE; if (a < .004) discard;
    float bxx = q.x * 17. + 17., id = floor(bxx), h = h21(vec2(id, 3.)), h2 = h21(vec2(id, 9.));
    vec3 bk = h < .28 ? vec3(.50, .31, .06) : h < .56 ? vec3(.48, .12, .24) : h < .78 ? vec3(.07, .24, .27) : vec3(.48, .42, .33); bk *= .75 + .4 * h2;
    bk *= smoothstep(.0, .12, fract(bxx)) * smoothstep(1., .88, fract(bxx)) * .5 + .5; bk *= step(q.y, .12 - .08 * h2) * .65 + .35;
    vec3 c = mix(vec3(.22, .125, .055), bk, smoothstep(.03, .05, d) * step(-.13, q.y)); col = mix(SH, dull(c, vX), in1); }
  else if (k > 4.5) { // a pot: bare twigs in it; after her touch, leaves and a blossom
    float r = length(vQ), th = atan(vQ.y, vQ.x), pot = smoothstep(.0, .03, .44 - r), sh = smoothstep(.50, .40, length(vQ + sun * .12)) * .45;
    float tw = smoothstep(.05, .02, abs(sin(th * 1.5 + vSeed * 6.)) * r) * step(r, .78) * (1. - vX);
    float rl = (.52 + .44 * abs(cos(th * 3.5 + vSeed * 6.))) * vX, lf = smoothstep(rl + .03, rl - .03, r) * step(.001, vX), rb = (.20 + .10 * abs(cos(th * 2.5))) * vX, bl = smoothstep(rb + .02, rb - .02, r) * step(.001, vX);
    a = max(max(pot, sh), max(tw, lf)) * vE; if (a < .004) discard;
    vec3 pc = mix(vec3(.10, .055, .03), vec3(.42, .18, .08) * (.8 + .3 * dot(normalize(vQ + .001), -sun)), smoothstep(.33, .36, r)); pc = dull(pc, vX);
    vec3 g = mix(vec3(.025, .14, .035), vec3(.10, .30, .07), .5 + .5 * cos(th * 7. + vSeed * 6.)) * (.65 + .6 * r);
    vec3 b = (vC.x < .5 ? vec3(1., .80, .22) : vec3(1., .50, .66)) * (.8 + .3 * smoothstep(.0, .2, r)); b = mix(vC.x < .5 ? vec3(.95, .50, .05) : vec3(.85, .14, .36), b, smoothstep(.05, .08, r));
    col = mix(SH, pc, pot); col = mix(col, vec3(.13, .10, .09), tw); col = mix(col, g, lf); col = mix(col, b, bl); }
  else if (k > 3.5) { // the lamp: a round shade seen from above, dark; after her touch it burns
    float r = length(vQ), in1 = smoothstep(.0, .03, .36 - r), sh = smoothstep(.42, .32, length(vQ + sun * .07)) * .45 * (1. - .6 * vX), gl = exp(-r * r * 3.6) * .42 * vX * smoothstep(1., .7, r);
    a = max(max(in1, sh), gl) * vE; if (a < .004) discard;
    vec3 lit = vec3(1., .80, .46) * (.70 + .45 * smoothstep(.36, .0, r)), dk = vec3(.12, .12, .13) * (.7 + .5 * smoothstep(.2, .36, r)); vec3 c = mix(dk, lit * (1. + .10 * uBeat), vX); c = mix(c, c * .6, smoothstep(.05, .03, r) );
    col = mix(mix(SH, vec3(1., .74, .34), step(sh, gl)), c, in1); }
  else if (k > 2.5) { // the table: a round board; after her touch a jar of flowers stands on it
    float r = length(vQ), th = atan(vQ.y, vQ.x), in1 = smoothstep(.0, .04, .88 - r), sh = smoothstep(1., .84, length(vQ + sun * .09)) * .45; a = max(in1, sh) * vE; if (a < .004) discard;
    vec3 c = vec3(.34, .195, .085) * (.86 + .16 * sin(r * 26. + 3. * vn(vQ * 3.))) * (1. - .3 * smoothstep(.76, .88, r)); c = dull(c, vX);
    float rr = (.30 + .14 * abs(cos(th * 3. + 1.))) * vX, fl = smoothstep(rr + .02, rr - .02, r) * step(.001, vX);
    vec3 f = mix(vec3(1., .78, .22), vec3(1., .46, .62), step(0., sin(th * 3. + 2.6))) * (.75 + .5 * r / .4); f = mix(vec3(.10, .30, .07), f, smoothstep(.10, .16, r)); f = mix(vec3(.98, .97, .95), f, smoothstep(.05, .08, r));
    c *= 1. - .35 * smoothstep(.50, .30, length(vQ + sun * .08)) * vX * (1. - fl);
    col = mix(SH, mix(c, f, fl), in1); }
  else if (k > 1.5) { // an armchair: a back, two arms, a seat
    float d = bx(vQ, vec2(.84, .84), .24), in1 = smoothstep(0., .04, d), sh = smoothstep(-.03, .10, bx(vQ + sun * .10, vec2(.84, .84), .24)) * .45; a = max(in1, sh) * vE; if (a < .004) discard;
    float back = smoothstep(.36, .42, vQ.y), arm = smoothstep(.50, .56, abs(vQ.x)), up = max(back, arm);
    vec3 base = vC.x < .5 ? vec3(.50, .30, .05) : vec3(.50, .12, .23); vec3 c = base * (.72 + .36 * (1. - up)) * (.9 + .25 * smoothstep(.0, .3, d));
    c *= 1. - .40 * smoothstep(.05, .0, abs(vQ.y - .36)) * (1. - arm) - .40 * smoothstep(.05, .0, abs(abs(vQ.x) - .50)) * (1. - back); c *= .94 + .10 * vn(vQ * 14.);
    col = mix(SH, dull(c, vX), in1); }
  else if (k > .5) { // the sofa: a long back, two arms, three seats; after her touch two cushions lie on it, a gold and a rose
    vec2 q = vQ * vec2(1., .44); float d = bx(q, vec2(.97, .42), .10), in1 = smoothstep(0., .02, d), sh = smoothstep(-.02, .06, bx(q + sun * .05, vec2(.97, .42), .10)) * .45; a = max(in1, sh) * vE; if (a < .004) discard;
    float back = smoothstep(.17, .20, q.y), arm = smoothstep(.76, .79, abs(q.x)), up = max(back, arm);
    vec3 c = vec3(.065, .225, .255) * (.72 + .36 * (1. - up)) * (.9 + .25 * smoothstep(.0, .15, d));
    c *= 1. - .40 * smoothstep(.025, .0, abs(q.y - .17)) * (1. - arm) - .40 * smoothstep(.025, .0, abs(abs(q.x) - .76)) * (1. - back) - .30 * smoothstep(.02, .0, abs(abs(q.x) - .255)) * (1. - up); c *= .94 + .10 * vn(vQ * vec2(22., 10.)); c = dull(c, vX);
    for (float sg = -1.; sg < 1.5; sg += 2.) { vec2 cq = q - vec2(sg * .50, .02); float ca = sg * .35; cq = vec2(cos(ca) * cq.x - sin(ca) * cq.y, sin(ca) * cq.x + cos(ca) * cq.y); float dc = bx(cq, vec2(.125, .125), .05);
      vec3 cc = (sg < 0. ? vec3(.62, .40, .07) : vec3(.62, .17, .30)) * (.85 + .5 * smoothstep(.0, .12, dc)); c = mix(c * (1. - .4 * vX * smoothstep(-.05, .02, bx(cq + sun * .03, vec2(.125), .05))), cc, smoothstep(0., .015, dc) * vX); }
    col = mix(SH, c, in1); }
  else { // the old rug: grey stripes, lying askew; it goes when the carpet comes
    vec2 q = vQ * vec2(1., .66); float d = bx(q, vec2(.95, .62), .03), in1 = smoothstep(0., .02, d); a = in1 * (1. - sm5(vX * 2.)) * vE; if (a < .004) discard;
    col = vec3(.115, .117, .125) * (.80 + .30 * step(.5, fract(q.x * 6.))) * (.92 + .12 * vn(vQ * 20.)); }
  o = vec4(col * uLight, a); }` }, flat)), 3);

  // ----- where he put each thing, trip by trip (the first of each trip is the one his light is on)
  const PUT = []; FUR.concat(LAMPS).forEach(f => { if (!PUT[f[6]]) PUT[f[6]] = [f[4], f[5]]; });
  const GWAY = [[T_DONE, PUT[NTRIP - 1][0], PUT[NTRIP - 1][1]], [T_DONE + 0.5, -2, -5], [T_GO, -2, -5], [T_GO + 0.55, 0, -25], [T_MEET, RP[0] - 2.6, RP[1]], [T_BACK, RP[0] - 2.6, RP[1]], [T_BACK + 0.75, -1, -27], [T_ARR, -2.6, 0], [T_SIT, -2.6, 0], [T_SIT + 1.5, SOFA[0] - 1.75, SOFA[1] - 0.2]];
  const RWAY = [[T_BACK + 0.15, RP[0], RP[1]], [T_BACK + 0.95, 1, -27.5], [T_ARR + 0.1, 0, 0], [T_SIT + 0.1, 0, 0], [T_SIT + 1.6, SOFA[0] + 1.75, SOFA[1] - 0.2]];

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, 1.5, 0], EL_END = 0;
  const CAM = [
    [0.0, 0, -15, 0, 15, 15, 0.0, 0.0],
    [T_IN + 2.6, 0, -1, 0, 24, 23, 0.0, 0.0],
    [T_GO, 0, -3, 0, 24, 23, 0.0, 0.0],
    [T_MEET, 11, -33, 0, 10, 10, 0.0, 0.0],
    [T_BACK + 0.2, 11, -33, 0, 10, 10, 0.0, 0.0],
    [T_ARR, 0, 0, 0, 11, 11, 0.0, 0.0],
    [T_TOUCH + 0.4, 0, 0, 0, 12, 12, 0.0, 0.0],
    [T_TOUCH + 3.2, 0, 1.5, 0, 27, 26, 0.0, 0.0],
    [T_SIT + 2.4, 0, -6.5, 0, 11.5, 10, 0.0, 0.0],
    [T_LET + 1.6, 0, 6.8, 0, 17, 9, 0.0, 0.0],
    [T_STILL + 0.3, FIN[0], FIN[1], FIN[2], 27, 28, 0.0, EL_END],
    [T_GLOW, FIN[0], FIN[1], FIN[2], 27.5, 28.5, 0.0, EL_END],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the house keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c = [0, 1, 2].map(i => mix(e[1 + i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.006 * Math.sin(t * 0.31), el = mix(e[7], EL_END, wide);
    const pos = [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)];
    camera.up.set(0, 1, 0);
    return { pos, tgt: c, focus: D, ap: 0.003, near: 2, wide, exp: 1.0, bloom: 0.08, ext: mix(Math.max(e[4], e[5]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    // his light: out to fetch, in with the thing, and out again; then to her, and home with her
    let g;
    if (t < T_DONE) { const i = Math.max(0, Math.min(NTRIP - 1, Math.floor((t - T_IN) / TRIP))), u = t - trip(i), p = PUT[i], a = sm(u / CARRY), b = i === NTRIP - 1 ? 0 : sm((u - CARRY - 0.04) / (TRIP - CARRY - 0.04)); g = [mix(mix(OUT[0], p[0], a), OUT[0], b), mix(mix(OUT[1], p[1], a), OUT[1], b)]; }
    else { const k = track(GWAY, t); g = [k[1], k[2]]; }
    const r = track(RWAY, t), dT = t - T_TOUCH;
    U.uH0.value.set(g[0], g[1], 0, sm((t - T_IN + 0.5) / 0.5) * (1 - 0.25 * sm((t - T_DONE) / 0.5) * (1 - sm((t - T_MEET + 0.3) / 0.5))) * (1 - 0.3 * sm((t - T_SIT - 0.6) / 1.2)));
    U.uH1.value.set(r[1], r[2], 0, 0.8 + 0.08 * Math.sin(t * 2.1) + 0.2 * sm((t - T_MEET + 0.4) / 0.6) + 2.2 * Math.exp(-dT * dT / 0.09) - 0.3 * sm((t - T_SIT - 0.6) / 1.2));
    U.uW.value = dT < 0 ? -30 : Math.min(90, WSP * dT);
    U.uRug.value = sm(dT / 2.6);
    U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2); U.uWarm.value = sm((t - T_LIMB + 2.5) / 4);
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [1.0, 0.66, 0.50], last: null, n: NL, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV58(root, assets) {
  const glc = root.querySelector("#hv58-gl");
  const stage = makeStage(THREE, root.querySelector("#hv58-3d")), room = makeRoom(THREE, stage);
  const gl = glc.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no webgl2");
  let dead = false, raf = 0;
  const camO = { on: false, x: 0, y: 0, h: 1 };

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
  const STEP = dots[(STORM + 1) % N][1] < dots[(STORM + N - 1) % N][1] ? 1 : N - 1;
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, HOME = (PALM + STEP) % N;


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
layout(location=2) in vec2 aB;   // 1 an empty bead, 2 the storm, 3 the morning, 4 the meadow, 5 the tide, 6 the sky, 7 the lake, 8 the cloth, 9 the dress, 10 the kites, 11 the oasis, 12 the snow, 13 the hot chocolate, 14 the ink, 15 the bloom, 16 the seahorses, 17 the cranes, 18 the dominoes, 19 the clockwork, 20 the magnets, 21 the fireworks, 22 the balloons, 23 the trains, 24 the umbrellas, 25 the marbles, 26 the home, 27 the gravity, 28 the window (ours; these twelve are drawn over their beads by three.js); extra light
uniform vec2 uView; uniform float uPx;
out vec2 vQ; flat out vec4 vI;
void main() { vQ = aQ * 4.8; vI = vec4(aA.w, aA.z * uPx, aB.x, aB.y); gl_Position = vec4((aA.xy + aQ * 4.8 * aA.z) * uView, 0., 1.); }`;
  const FS_DOT = COMMON + `
uniform vec3 uFlash;   // lightning: how bright now (the storm's bead still flickers when it is seen from far)
uniform sampler2D uAt; // the finished beads, each as a picture of how its story ended
in vec2 vQ; flat in vec4 vI;
out vec4 o;
void main() {
  float d = length(vQ), px = vI.y, seed = vI.x, aa = 1.2 / px, fl = uFlash.x;
  bool ours = vI.z > 1.5, storm = ours && vI.z < 2.5, noon = vI.z > 3.5 && vI.z < 4.5, tide = vI.z > 4.5 && vI.z < 5.5, sky6 = vI.z > 5.5 && vI.z < 6.5, lake = vI.z > 6.5 && vI.z < 7.5, cloth = vI.z > 7.5 && vI.z < 8.5, dress = vI.z > 8.5 && vI.z < 9.5;
  float lod = smoothstep(5., 18., px);
  // the other beads are empty glass, gold to rose; ours holds the storm
  vec3 tint = mix(vec3(1., .80, .55), vec3(1., .52, .64), hash1(seed * 2.3));
  if (!storm) fl = 0.;
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
  vec3 halo = glowC * (exp(-max(d - 1., 0.) * 4.2) * .34 + exp(-max(d - 1., 0.) * 16.) * .5) * (1. + vI.w * 1.6) * (ours ? 1. + 1.1 * (1. - lod) : mix(.30, .55, lod)) * smoothstep(2.4, 1.5, d);
  if (d > 1. + aa) { o = vec4(halo, 0.); return; }
  float inside = smoothstep(1. + aa, 1. - aa, d);
  vec3 plainC = mix(glowC, vec3(1.), .25) * (1.08 - .25 * d * d) + vec3(1.) * .5 * exp(-dot(vQ - vec2(-.3, .35), vQ - vec2(-.3, .35)) * 5.);
  if (!ours) {
    // clear glass: a bright edge, a spot of light, a little of its colour, and the dark showing through
    float far = 1. - lod, ew = max(.2, 2.1 / px), edge = smoothstep(1. - ew, .985, d), spot = exp(-dot(vQ - vec2(-.46, .52), vQ - vec2(-.46, .52)) * 30.) * lod;
    vec3 g = tint * (.05 * lod + (.5 + .55 * far) * edge * edge) + vec3(1.) * (.42 * spot + .3 * smoothstep(.93, .99, d) * lod) + tint * .14 * lod * exp(-dot(vQ - vec2(.3, -.4), vQ - vec2(.3, -.4)) * 6.);
    float ga = .10 * lod + .5 * edge * edge + .4 * spot;
    vec3 c = g * (1. + vI.w);
    float a = ga * inside;
    o = vec4(halo * (1. - inside) + c * inside * mix(1., 1., lod), a);
    return;
  }
  vec3 col = plainC;
  if (lod > 0. && vI.z < 45.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 46. - vI.z;
    vec3 rc = k < 1.5 ? vec3(0., 0., 1024.) : k < 5.5 ? vec3(1024. + mod(k - 2., 2.) * 512., floor((k - 2.) / 2.) * 512., 512.) : vec3(mod(k - 6., 8.) * 256., 1024. + floor((k - 6.) / 8.) * 256., 256.);
    vec2 uv = vec2(rc.x + (.5 + vQ.x * 0.47) * rc.z, 2560. - rc.y - (.5 - vQ.y * 0.47) * rc.z) / vec2(2048., 2560.);
    col = textureLod(uAt, uv, clamp(log2(rc.z * 0.47 / px), 0., 4.)).rgb;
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
  let sd = 20261213;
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

  // ---------- the pictures. Each starts as one plain pixel and is replaced when its file arrives; the story waits for them (not for ever).
  const PICS = [["beads", "uAt", [44, 34, 52], false]];
  const picUnit = i => 2 + i;
  let ready = false, pending = 0;
  const picTex = PICS.map(([key, , rgb, mirror, cover], i) => {
    const t = gl.createTexture(), wrap = mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    const bind = () => { gl.activeTexture(gl.TEXTURE0 + picUnit(i)); gl.bindTexture(gl.TEXTURE_2D, t); };
    bind();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(rgb));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    const url = assets && assets[key];
    if (url) {
      pending++;
      const im = new Image();
      const done = ok => {
        if (dead) return;
        if (ok) {
          bind();
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          if (cover) {
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            let srcIm = im;
            const lim = gl.getParameter(gl.MAX_TEXTURE_SIZE), big = Math.max(im.naturalWidth, im.naturalHeight);
            if (big > lim) {                                   // a sheet larger than this device takes: read it smaller
              const cv = document.createElement("canvas"); cv.width = Math.floor(im.naturalWidth * lim / big); cv.height = Math.floor(im.naturalHeight * lim / big);
              cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); srcIm = cv;
            }
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, srcIm);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        }
        if (--pending === 0) ready = true;
      };
      im.onload = () => done(true); im.onerror = () => done(false);
      im.src = url;
    }
    return t;
  });
  if (!pending) ready = true;
  const giveUp = setTimeout(() => { ready = true; }, 6000);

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
  const hsh = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function resize() {
    const r = root.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(r.height);
    if (!W || !H) { W = 0; return; }
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    const w = Math.round(W * DPR), h = Math.round(H * DPR);
    if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
    gl.viewport(0, 0, w, h);
    stage.resize(w, h);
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
    const h = camO.on ? camO.h : Math.exp(lh);
    const g = Math.pow(Math.min(1, Math.max(0, (h - h0) / (h1 - h0))), 1.45);
    const out = sm((e - 0.86) / 0.14);                       // 1 when the whole heart is in view
    const beat = 1 + out * 0.018 * (Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6));
    const hx = dots[HOME][0] * beat, hy = (dots[HOME][1] - HCY) * beat + HCY;
    const cx = camO.on ? camO.x : hx + (0 - hx) * g, cy = camO.on ? camO.y : hy + (HCY - 0.06 - hy) * g;
    const ppu = (H * DPR) / (2 * h);
    const sweep = (clock * 0.11) % 1;
    // lightning: one strike in every stretch of 3.4 s, at a moment and a place of its own; a flash, then a weaker second one
    const slot = Math.floor(clock / 3.4);
    const since = clock - (slot * 3.4 + hsh(slot) * 1.9);
    const flash = since < 0 ? 0 : Math.min(1, Math.exp(-since * 9) + (since > 0.14 ? 0.75 * Math.exp(-(since - 0.14) * 12) : 0) + (since > 0.3 && hsh(slot + 0.5) > 0.5 ? 0.5 * Math.exp(-(since - 0.3) * 10) : 0));
    const boltX = (hsh(slot * 1.7 + 3) - 0.5) * 0.36;
    for (let i = 0; i < N; i++) {
      const k = (i === HOME ? 0 : i < HOME ? i + 1 : i) * 6, d = dots[i];   // ours goes first: alone, it is all that need be drawn
      inst[k] = d[0] * beat - cx; inst[k + 1] = (d[1] - HCY) * beat + HCY - cy; inst[k + 2] = RAD * beat; inst[k + 3] = i * 1.618 + 0.37;
      inst[k + 4] = i === HOME ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
      let ds = Math.abs(i / N - sweep); ds = Math.min(ds, 1 - ds);
      let b = out * (0.75 * Math.exp(-ds * ds * 900) + 0.10 * Math.sin(clock * 2.3 + i * 2.4));
      if (i === HOME) b += out * (0.9 + 0.3 * Math.sin(clock * 1.1 + 2));
      if (i === GRAV) b += out * (0.8 + 0.3 * Math.sin(clock * 0.45 + 25));
      if (i === WIND) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 26));
      if (i === TREE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 27));
      if (i === AURO) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 28));
      if (i === PAPER) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 29));
      if (i === SOAP) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 30));
      if (i === FLOCK) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 31));
      if (i === SAND) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 32));
      if (i === POND) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 33));
      if (i === JIG) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 34));
      if (i === HIVE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 35));
      if (i === PANE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 36));
      if (i === LINE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.52 + 37));
      if (i === YARD) b += out * (0.8 + 0.3 * Math.sin(clock * 0.54 + 38));
      if (i === CHIP) b += out * (0.8 + 0.3 * Math.sin(clock * 0.56 + 39));
      if (i === MOOR) b += out * (0.8 + 0.3 * Math.sin(clock * 0.58 + 40));
      if (i === GLIM) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 41));
      if (i === BERRY) b += out * (0.8 + 0.3 * Math.sin(clock * 0.57 + 42));
      if (i === PALM) b += out * (0.8 + 0.3 * Math.sin(clock * 0.61 + 43));
      if (i === HOUSE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 24));
      if (i === MARB) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 23));
      if (i === UMB) b += out * (0.8 + 0.3 * Math.sin(clock * 0.6 + 22));
      if (i === TRAIN) b += out * (0.8 + 0.3 * Math.sin(clock * 0.65 + 21));
      if (i === BALLOON) b += out * (0.8 + 0.3 * Math.sin(clock * 0.7 + 20));
      if (i === FIRE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.75 + 19));
      if (i === MAGNETS) b += out * (0.8 + 0.3 * Math.sin(clock * 0.8 + 18));
      if (i === CLOCK) b += out * (0.8 + 0.3 * Math.sin(clock * 0.85 + 17));
      if (i === DOMINOES) b += out * (0.8 + 0.3 * Math.sin(clock * 0.9 + 16));
      if (i === CRANES) b += out * (0.8 + 0.3 * Math.sin(clock * 0.95 + 15));
      if (i === SEA) b += out * (0.8 + 0.3 * Math.sin(clock * 1.05 + 14));
      if (i === BLOOM) b += out * (0.8 + 0.3 * Math.sin(clock * 1.0 + 13));
      if (i === INK) b += out * (0.8 + 0.3 * Math.sin(clock * 1.05 + 12));
      if (i === CHOC) b += out * (0.8 + 0.3 * Math.sin(clock * 1.0 + 11));
      if (i === SNOW) b += out * (0.8 + 0.3 * Math.sin(clock * 1.1 + 10));
      if (i === OASIS) b += out * (0.8 + 0.3 * Math.sin(clock * 0.95 + 9));
      if (i === KITES) b += out * (0.8 + 0.3 * Math.sin(clock * 1.05 + 8));
      if (i === DRESS) b += out * (0.8 + 0.3 * Math.sin(clock * 1.15 + 7));
      if (i === CLOTH) b += out * (0.8 + 0.3 * Math.sin(clock * 1.25 + 6));
      if (i === LAKE) b += out * (0.8 + 0.3 * Math.sin(clock * 1.4 + 5));
      if (i === SKY) b += out * (0.8 + 0.3 * Math.sin(clock * 1.2 + 3));
      if (i === TIDE) b += out * (0.8 + 0.3 * Math.sin(clock * 1.0 + 1));
      if (i === MEAD) b += out * (0.8 + 0.3 * Math.sin(clock * 0.9 + 4));
      if (i === MORN) b += out * (0.8 + 0.3 * Math.sin(clock * 1.3));
      if (i === STORM) b += out * (0.7 + 0.5 * Math.sin(clock * 3.1));
      inst[k + 5] = b;
    }
    gl.disable(gl.BLEND);
    const covered = Math.hypot(h * asp, h) + Math.hypot(cx - hx, cy - hy) < RAD * 0.97;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texN);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texH);
    for (let i = 0; i < picTex.length; i++) { gl.activeTexture(gl.TEXTURE0 + picUnit(i)); gl.bindTexture(gl.TEXTURE_2D, picTex[i]); }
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
    for (let i = 0; i < PICS.length; i++) gl.uniform1i(P_DOT.u[PICS[i][1]], picUnit(i));
    gl.uniform3f(P_DOT.u.uFlash, flash, boltX, slot);
    gl.uniform2f(P_DOT.u.uView, 1 / (h * asp), 1 / h); gl.uniform1f(P_DOT.u.uPx, ppu);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, covered ? 1 : N);
    // ours: the window, laid over its glass (the bead's place and size on the screen are those of the first of the beads); and the gravity, the home, the marbles, the umbrellas, the trains, the balloons, the fireworks, the magnets, the clockwork, the dominoes and the cranes over theirs, as they are at the end of their stories
    stage.begin();
    stage.draw(room, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
    if (!ready) { last = 0; return; }
    const raw = last ? now - last : 16.7; last = now;
    const dt = Math.min(0.05, raw / 1000);
    clock += dt;
    // it stays inside the bead until it is touched; the ring says so
    pos = Math.min(go ? END : T_IN, Math.max(0, pos + dir * dt * (dir < 0 ? 1.7 : go && pos < T_IN ? 3 : 1)));
    if (dir < 0 && pos < T_IN * 0.5) { pos = T_IN * 0.5; dir = 1; go = false; }
    const w = !go && clock > 31.5;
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
    dead = true; cancelAnimationFrame(raf); clearTimeout(giveUp); stage.dispose();
    glc.removeEventListener("pointerdown", tap); glc.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis);
    if (infoEl) infoEl.remove();
    const lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
  };
}
