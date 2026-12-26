import * as THREE from "three";
// /hearts-v62 "The Sea": the forty-ninth bead holds a sea without life, seen from within: grey silt, grey coral, weed lying flat, fish hanging still, a whale that does not move. A gold light is alone in it; a rose light waits. The gold light goes straight to her. She goes down and touches the bed of the sea, once. From the touch it goes out through the whole sea: the water clears, the light of the surface comes down and plays on the sand, the coral takes colour, the weed stands and sways, the fish wake and swim in their schools, the whale swims, bubbles rise. Then the view draws back: the sea has a shore of gold and its shape is a heart; the sea is his heart. Last small lights wake over it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeSea). Every finished bead is a picture.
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
// ---------- the sea: a scene in three dimensions on the stage
// A sea without life, seen from within, looking down: grey silt, grey coral, weed lying flat, fish hanging still, a whale that does not move; no light comes down. A gold light is alone in it. A rose light waits.
// The gold light goes straight to her. She goes down and touches the bed of the sea, once.
// From the touch it goes out through the whole sea: the water clears, the light of the surface comes down and plays on the sand, the coral takes colour, the weed stands and sways, the fish wake and swim in their schools, the whale swims, bubbles rise.
// The view draws back, and the sea has a shore of gold, and its shape is a heart: the sea is his heart. Last small lights wake over it: an M and an S.
function makeSea(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; she touches the bed; it begins to go out; the whole heart is seen; the lights wake; still; it glows
  const T_GO = 1.2, T_MEET = 5.0, T_TOUCH = 5.9, T_LAY = 6.0, WV = 5.2, WR = 34, T_LIMB = 15.4, T_LET = 15.8, T_LETD = 2.4, T_STILL = 19.0, T_GLOW = 20.6, T_BEAT = 22.25;
  const HD = 1.3, CY = 1.5, RBEAD = 40, ZB = -6.5, ZL = -5.2, ZT = -0.4, T_RIM = T_LAY + 3.2, HIS = [-0.8, 1.2], HER = [0.8, 1.2], MID = [0, 1.2], S0 = [-7.5, -5.6];
  const HPT = (a, s) => [16 * Math.pow(Math.sin(a), 3) * HD * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD * s + CY];
  const NP = 120, poly = []; for (let i = 0; i < NP; i++) { const p = HPT(i / NP * Math.PI * 2, 1); poly.push([p[0], p[1] - CY]); }
  // how far out from the heart's middle a place is: 1 on its line
  const level = (x, y) => { y -= CY; const r = Math.hypot(x, y); if (r < 1e-6) return 0; const dx = x / r, dy = y / r; let R = 1e9;
    for (let i = 0; i < NP; i++) { const a = poly[i], b = poly[(i + 1) % NP], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const t = (a[0] * ey - a[1] * ex) / den, u = (a[0] * dy - a[1] * dx) / den; if (t > 0 && u >= 0 && u <= 1 && t < R) R = t; }
    return r / R; };
  // the second the touch's wave reaches a place d away
  const twOf = d => T_LAY + WV * Math.pow(Math.min(1, d / WR), 1 / 0.9);
  const inHeart = m => { for (;;) { const x = (rnd() - 0.5) * 44, y = (rnd() - 0.5) * 40; if (level(x, y) < m) return [x, y]; } };

  // ----- the coral: reefs of lumps, plates and fingers. [x, y, turn, seed, sx, sy, sz, hue]
  const cor = [];
  for (let c = 0; c < 24; c++) { let p; do p = inHeart(0.84); while (Math.hypot(p[0] - MID[0], p[1] - MID[1]) < 4.2); const n = 12 + Math.floor(rnd() * 12), hue = rnd();
    for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 2.3, x = p[0] + Math.cos(a) * d, y = p[1] + Math.sin(a) * d; if (level(x, y) > 0.93) continue; const k = rnd(), r = 0.45 + 0.6 * rnd();
      cor.push(k < 0.45 ? [x, y, rnd() * 6.283, rnd(), r, r * (0.8 + 0.4 * rnd()), r * 0.75, hue + 0.12 * rnd()] : k < 0.7 ? [x, y, rnd() * 6.283, rnd(), r * 1.3, r * 1.1, 0.16 + 0.1 * rnd(), hue + 0.12 * rnd()] : [x, y, rnd() * 6.283, rnd(), 0.2 + 0.1 * rnd(), 0.2 + 0.1 * rnd(), 0.9 + 1.3 * rnd(), hue + 0.12 * rnd()]); } }
  const NCO = cor.length;
  // ----- the weed: [x, y, height, seed]
  const weed = []; for (let c = 0; c < 26; c++) { const p = inHeart(0.86); for (let i = 0; i < 11; i++) { const x = p[0] + (rnd() - 0.5) * 2.6, y = p[1] + (rnd() - 0.5) * 2.6; if (level(x, y) < 0.92 && Math.hypot(x - MID[0], y - MID[1]) > 2.5) weed.push([x, y, 1.8 + 2.8 * rnd(), rnd()]); } }
  // and the anemones: rings of arms that lie flat, outward, and stand and sway once alive. wv: which it is, and its colour
  const wv = weed.map(() => [0, 0]);
  for (let c = 0; c < 40; c++) { let p; do p = inHeart(0.86); while (Math.hypot(p[0] - MID[0], p[1] - MID[1]) < 2.2); const hue = rnd(), hg = 0.8 + 0.5 * rnd(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; weed.push([p[0] + Math.cos(a) * 0.3, p[1] + Math.sin(a) * 0.3, hg * (0.8 + 0.4 * rnd()), i / 10]); wv.push([1, hue]); } }
  // ----- the fish, in schools: each school has a middle it swims round. [hx, hy, R, a0, speed, z, size, wake, hue, seed]
  const fish = []; for (let c = 0; c < 24; c++) { const h = inHeart(0.6), R = 2.2 + 3.2 * rnd(), a0 = rnd() * 6.283, sp = (0.45 + 0.35 * rnd()) * (rnd() < 0.5 ? -1 : 1) * 2.2 / R, z = ZB + 1.4 + 3.4 * rnd(), hue = rnd(), big = 0.75 + 0.7 * rnd();
    for (let i = 0; i < 12; i++) { const a = a0 + (rnd() - 0.5) * 1.3, r = R + (rnd() - 0.5) * 1.3, x = h[0] + Math.cos(a) * r, y = h[1] + Math.sin(a) * r; if (level(x, y) > 0.9) continue; fish.push([h[0], h[1], r, a, sp, z + (rnd() - 0.5) * 0.9, big * (0.8 + 0.4 * rnd()), twOf(Math.hypot(x - MID[0], y - MID[1])), hue, rnd()]); } }
  const NF = fish.length;
  // ----- bubbles: each rises again and again from one place on the bed. [x, y, size, seed]
  const bub = []; for (let c = 0; c < 34; c++) { const p = inHeart(0.85); for (let i = 0; i < 11; i++) bub.push([p[0] + (rnd() - 0.5) * 0.9, p[1] + (rnd() - 0.5) * 0.9, 0.07 + 0.16 * rnd() * rnd(), rnd()]); }
  const NBUB = bub.length;

  // ----- a picture from above: how far out from the heart's middle each place is (1 on its line), and where coral stands
  const TN = 256, EXT = 32, PPU = TN / (2 * EXT), map = new Uint8Array(TN * TN * 4), occ = new Float32Array(TN * TN);
  for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) map[(j * TN + i) * 4] = Math.min(255, Math.round(level((i + 0.5) / PPU - EXT, (j + 0.5) / PPU - EXT) * 100));
  for (const c of cor) { const px = (c[0] + EXT) * PPU, py = (c[1] + EXT) * PPU, R = Math.max(c[4], c[5]) * 1.7, r = Math.ceil(R * PPU); for (let j = Math.max(0, Math.floor(py - r)); j <= Math.min(TN - 1, Math.ceil(py + r)); j++) for (let i = Math.max(0, Math.floor(px - r)); i <= Math.min(TN - 1, Math.ceil(px + r)); i++) { const d = Math.hypot(i + 0.5 - px, j + 0.5 - py) / PPU / R; if (d < 1) occ[j * TN + i] = Math.max(occ[j * TN + i], 1 - d); } }
  for (let k = 0; k < TN * TN; k++) map[k * 4 + 1] = Math.round(255 * occ[k]);
  const mapTex = new THREE.DataTexture(map, TN, TN, THREE.RGBAFormat, THREE.UnsignedByteType); mapTex.magFilter = mapTex.minFilter = THREE.LinearFilter; mapTex.generateMipmaps = false; mapTex.needsUpdate = true;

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





  // uG, uR: where the gold and the rose light are, and how bright; uWave: how far out the touch has gone; uW0: where the whale is and which way it looks
  const U = { uT: stage.U.uT, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uWave: { value: 0 }, uSurf: { value: 0 }, uTgt: { value: new THREE.Vector2() }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uW0: { value: new THREE.Vector4() }, uMap: { value: mapTex } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const MAT = "uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix;\n";
  const NOISE = `precision highp sampler2D; uniform float uT, uS, uLight, uBeat, uWave, uSurf; uniform vec2 uTgt; uniform vec4 uG, uR, uW0; uniform sampler2D uMap;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .66, .14), ROSE = vec3(1., .34, .50), SEA = vec3(.012, .085, .16), MURK = vec3(.030, .034, .040), DARK = vec3(.009, .011, .015); const vec2 MID = vec2(${F(MID[0], 2)}, ${F(MID[1], 2)});
// how alive a place is: 0 before the touch has come to it, 1 after
float life(vec2 p) { return sm5((uWave - length(p - MID)) / 2.4); }
// the surface's light as it falls through the water: a net of bright lines that moves
float caus(vec2 p, float t) { vec2 q = p * .62; q += .55 * vec2(sin(q.y * 1.3 + t * .50), cos(q.x * 1.1 - t * .43)); q += .30 * vec2(cos(q.y * 2.3 - t * .37), sin(q.x * 2.1 + t * .31));
  float v = sin(q.x * 2.1 + t * .2) + sin(q.y * 1.9 - t * .17) + sin((q.x + q.y) * 1.4 + t * .11); v = 1. - abs(v) / 3.; v *= v; return v * v * v; }
// what the two lights throw on a thing at w
vec3 lamps(vec3 w) { vec3 a = uG.xyz - w, b = uR.xyz - w; return GOLD * uG.w / (1. + dot(a, a) * .22) + ROSE * uR.w / (1. + dot(b, b) * .22); }
// a living colour for a number: warm golds on his side, roses on hers, now and then a sea-green or a violet
vec3 hueOf(float h, float x) { h = fract(h); vec3 warm = mix(vec3(.80, .30, .03), vec3(.85, .62, .06), fract(h * 3.7)), rose = mix(vec3(.70, .06, .22), vec3(.86, .30, .40), fract(h * 3.7));
  vec3 c = mix(warm, rose, smoothstep(-2., 2., x)); return h < .10 ? vec3(.03, .30, .30) : h < .18 ? vec3(.26, .10, .46) : c; }
// the wave of the touch itself: a bright front going out, and ripples that follow it
vec3 ring(vec2 p) { if (uWave < .01 || uWave > ${F(WR, 1)}) return vec3(0.); float d = length(p - MID) - uWave, k = step(.01, uWave) * (1. - smoothstep(${F(WR - 8, 1)}, ${F(WR, 1)}, uWave)), rp = sin(d * 1.9); rp *= rp;
  return (mix(GOLD, ROSE, .6) * .55 * exp(-d * d / .9) + vec3(.45, .75, .85) * .12 * rp * exp(min(d, 0.) * .40) * step(d, 0.)) * k; }
// no light comes down into a sea without life: far from where the eye looks it is dark
float murk(vec2 p, float lf) { return (1. - lf) * smoothstep(3.5, 14., length(p - uTgt)); }
`;

  // ----- the bed of the sea: grey silt at first; then sand with the light's net on it
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 1, 1), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
    vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vW; void main() { vW = vec3(position.xy, ${F(ZB, 1)}); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vW; out vec4 o; ${NOISE}
void main() { vec2 p = vW.xy; vec4 m = texture(uMap, (p + ${F(EXT, 1)}) / ${F(2 * EXT, 1)}); float s = m.r * 2.55, lf = life(p);
  float big = vn(p * .06), mid = vn(p * .31 + 7.), rip = sin(p.x * 1.5 + p.y * .6 + 3. * mid) * .5 + .5, c = lf > .01 && s < 1.06 ? caus(p, uT) : 0.;
  vec3 dead = vec3(.040, .041, .044) * (.70 + .5 * mid) * (.9 + .1 * rip);
  vec3 sand = mix(vec3(.014, .095, .140), vec3(.040, .165, .200), big * .55 + mid * .45) * (.88 + .12 * rip); sand = sand * (.82 + .70 * c) + vec3(.012, .045, .050) * c;
  vec3 col = mix(dead, sand, lf) * (1. - .55 * m.g);
  { vec2 d = p - uW0.xy - vec2(.7, -.5); float cs = cos(uW0.z), sn = sin(uW0.z); vec2 q = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / vec2(4.8, 1.9); col *= 1. - .34 * (1. - smoothstep(.35, 1.25, length(q))); }
  col += (mix(dead, sand, lf) * 9. + .02) * lamps(vW) * .5 + ring(p); col = mix(col, DARK, murk(p, lf));
  { vec2 d = p - vec2(${F(HER[0], 2)}, ${F(HER[1], 2)}); float dt = uS - ${F(T_TOUCH, 2)}; col += vec3(1., .70, .75) * .9 * exp(-dt * dt / .08) * exp(-dot(d, d) / 3.); }
  // outside the heart: the dark under its shore
  col = mix(col, mix(vec3(.030, .031, .034), vec3(.020, .012, .008), sm5((uS - ${F(T_RIM, 2)}) / 2.6)), smoothstep(.98, 1.06, s));
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- what lies round the sea, level with its surface: dark, and gold where it meets the water
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 1, 1), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
    vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vW; void main() { vW = vec3(position.xy, ${F(ZT, 1)}); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vW; out vec4 o; ${NOISE}
void main() { vec2 p = vW.xy; float s = texture(uMap, (p + ${F(EXT, 1)}) / ${F(2 * EXT, 1)}).r * 2.55; if (s < 1.) discard;
  float lf = sm5((uS - ${F(T_RIM, 2)}) / 2.6), d = s - 1., far = 1. - smoothstep(22., 31., max(abs(p.x), abs(p.y)));
  vec3 col = mix(vec3(.036, .037, .040) * (.8 + .3 * vn(p * .31 + 7.)), vec3(.022, .012, .014) * (.8 + .4 * vn(p * .4)), lf) + vec3(.55, .30, .05) * (.40 * exp(-d * 9.) + .10 * exp(-d * 2.6)) * far * lf * (1. + .55 * uBeat);
  { float rp = max(sin((s - 1.) * 15. - uS * 1.5), 0.); rp *= rp; rp *= rp; col += vec3(.60, .34, .07) * rp * .30 * exp(-d * 2.0) * far * lf * (.55 + uBeat); }
  col = mix(col, DARK, murk(p, life(p))); col *= 1. - .30 * dot(p / 90., p / 90.);
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }
  // the shore itself: a round band of gold along the heart's line
  { const pts = []; for (let i = 0; i < 240; i++) { const p = HPT(i / 240 * 2 * Math.PI, 1.012); pts.push(new THREE.Vector3(p[0], p[1], ZT)); }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 480, 0.95, 10, true);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; in vec3 normal; ${MAT}out vec3 vN; out vec3 vW; void main() { vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vN; in vec3 vW; out vec4 o; ${NOISE}
void main() { vec3 n = normalize(vN), L = normalize(vec3(-.45, .55, .70)); float lf = sm5((uS - ${F(T_RIM, 2)}) / 2.6), ndl = max(dot(n, L), 0.), sp = pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 60.), env = .5 + .5 * sin(n.x * 4. + n.y * 3. + n.z * 2. + 1.);
  vec3 base = vec3(.56, .34, .06) * (1. + .30 * uBeat);
  vec3 col = base * (.20 + .75 * ndl + .30 * env * env) * (.9 + .2 * vn(vW.xy * 5.)) + mix(base * 2.2, vec3(1., .93, .8), .35) * sp * .8;
  col = mix(vec3(.040, .041, .044) * (.7 + .4 * ndl), col, lf);
  { float gl = max(sin(atan(vW.y - 1.5, vW.x) - uS * .8), 0.); gl *= gl; gl *= gl; gl *= gl; gl *= gl; gl *= gl; col += vec3(1., .85, .5) * gl * .6 * lf; }
  col = mix(col, DARK, murk(vW.xy, life(vW.xy)));
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the coral
  { const ic = new THREE.IcosahedronGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", ic.attributes.position);
    const A = new Float32Array(NCO * 4), B = new Float32Array(NCO * 4); cor.forEach((c, i) => { A.set([c[0], c[1], c[2], c[3]], i * 4); B.set([c[4], c[5], c[6], c[7]], i * 4); });
    geo.setAttribute("aC", new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute("aS", new THREE.InstancedBufferAttribute(B, 4)); geo.instanceCount = NCO; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; in vec4 aC; in vec4 aS; ${MAT}${NOISE}out vec3 vBase; out float vHt; out vec3 vN; out vec3 vW; out vec3 vO; out float vH; void main() {
  float bump = 1. + .16 * sin(position.x * 4. + aC.w * 9.) * sin(position.y * 3.5 + aC.w * 5.) * sin(position.z * 4.5 + aC.w * 3.); float lg = life(aC.xy), bo = .24 * sin(3.1416 * lg), gs = mix(.58, 1., lg) + bo; vec3 p = position * bump * aS.xyz * vec3(gs, gs, mix(.5, 1., lg) + bo * 1.4); vHt = position.z; float cs = cos(aC.z), sn = sin(aC.z);
  vW = vec3(aC.x + cs * p.x - sn * p.y, aC.y + sn * p.x + cs * p.y, ${F(ZB, 1)} + p.z + aS.z * .55); vec3 n = normalize(position / aS.xyz); vN = vec3(cs * n.x - sn * n.y, sn * n.x + cs * n.y, n.z); vO = position * aS.xyz + aC.w * 31.; vH = aS.w; vBase = hueOf(aS.w, vW.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vBase; in float vHt; in vec3 vN; in vec3 vW; in vec3 vO; in float vH; out vec4 o; ${NOISE}
void main() { vec3 n = normalize(vN); float lf = life(vW.xy), top = smoothstep(-.3, .8, n.z), pol = vn(vO.xy * 9. + vO.z * 6.), c = lf > .01 ? caus(vW.xy + 2., uT) : 0.;
  float gr = .5 + .5 * sin(16. * pol + vO.z * 3. + vO.x * 2.), ao = .42 + .58 * smoothstep(-.75, .55, vHt), rim = 1. - abs(n.z);
  vec3 base = vBase, alive = base * (.24 + .30 * pol + .24 * gr) * (1. + .22 * uBeat), dead = vec3(.062, .062, .066) * (.6 + .6 * pol);
  vec3 alb = mix(dead, alive, lf);
  vec3 col = alb * (.30 + .50 * top) * ao * mix(.75, 1. + .8 * c * top, lf) + alb * lamps(vW) * 2.2 + ring(vW.xy) * top + base * .09 * rim * rim * lf;
  col = mix(col, mix(MURK, SEA, lf), .12); col = mix(col, DARK, murk(vW.xy, lf));
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the branching coral: bare stumps at first; when the touch comes it grows, branch out of branch. Each: where it starts and how thick; which way and how long; its colour, how many forks down it is, where its root stands
  { const br = [], grow = (x, y, z, dx, dy, dz, len, rad, k, hue, rx, ry) => { br.push([x, y, z, rad, dx, dy, dz, len, hue, k, rx, ry]); if (k >= 4) return;
      for (let i = 0, n = k < 1 ? 3 : 2; i < n; i++) { const ex = dx + (rnd() - 0.5) * 1.5, ey = dy + (rnd() - 0.5) * 1.5, ez = dz + (rnd() - 0.5) * 0.7 + 0.12, l = Math.hypot(ex, ey, ez); grow(x + dx * len, y + dy * len, z + dz * len, ex / l, ey / l, ez / l, len * 0.8, rad * 0.7, k + 1, hue, rx, ry); } };
    for (let c = 0; c < 34; c++) { let p; do p = inHeart(0.76); while (Math.hypot(p[0] - MID[0], p[1] - MID[1]) < 3.4); const a = rnd() * 6.283; grow(p[0], p[1], ZB, Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.937, 0.9 + 0.5 * rnd(), 0.17, 0, rnd(), p[0], p[1]); }
    const cy = new THREE.CylinderGeometry(0.7, 1, 1, 5, 1, true); cy.rotateX(Math.PI / 2); const geo = new THREE.InstancedBufferGeometry(); geo.index = cy.index; geo.setAttribute("position", cy.attributes.position);
    const A = new Float32Array(br.length * 4), B = new Float32Array(br.length * 4), D = new Float32Array(br.length * 4); br.forEach((b, i) => { A.set(b.slice(0, 4), i * 4); B.set(b.slice(4, 8), i * 4); D.set(b.slice(8, 12), i * 4); });
    geo.setAttribute("aA", new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute("aB", new THREE.InstancedBufferAttribute(B, 4)); geo.setAttribute("aD", new THREE.InstancedBufferAttribute(D, 4)); geo.instanceCount = br.length; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide,
      vertexShader: `precision highp float; in vec3 position; in vec4 aA; in vec4 aB; in vec4 aD; ${MAT}${NOISE}out vec3 vBase; out vec3 vN; out vec3 vW; out float vHu; out float vK; out float vLf; out float vHh; void main() {
  float hh = position.z + .5, x = max(uWave - length(aD.zw - MID), 0.) / 6.5, g = aD.y < 1.5 ? 1. : clamp((x - (aD.y - 2.) * .32) / .32, 0., 1.); g = g * g * (3. - 2. * g); float lf = life(aD.zw);
  vec3 d = aB.xyz, u = normalize(abs(d.z) < .9 ? cross(d, vec3(0., 0., 1.)) : cross(d, vec3(1., 0., 0.))), v = cross(d, u), nn = u * position.x + v * position.y;
  vec3 w = aA.xyz + nn * aA.w * min(g * 3., 1.) + d * hh * aB.w * g; w.xy += lf * .05 * (w.z - ${F(ZB, 1)}) * vec2(sin(uT * 1.1 + aD.z), cos(uT * .9 + aD.w));
  vW = w; vN = nn; vBase = hueOf(aD.x + .3, w.x); vHu = aD.x; vK = aD.y; vLf = lf; vHh = hh; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vBase; in vec3 vN; in vec3 vW; in float vHu; in float vK; in float vLf; in float vHh; out vec4 o; ${NOISE}
void main() { vec3 n = normalize(vN); float top = .5 + .5 * n.z, pol = .5 + .5 * sin(vW.x * 23. + vW.z * 17.) * sin(vW.y * 19. - vW.z * 11.);
  vec3 base = vBase, alive = base * (.26 + .28 * pol + .07 * vK) * (1. + .22 * uBeat) + base * .22 * step(3.5, vK) * smoothstep(.5, 1., vHh), dead = vec3(.075, .074, .072) * (.55 + .5 * pol);
  vec3 alb = mix(dead, alive, vLf), col = alb * (.35 + .60 * top) * mix(.75, 1.15, vLf) + alb * lamps(vW) * 2.2 + ring(vW.xy) * .5;
  col = mix(col, mix(MURK, SEA, vLf), .10); col = mix(col, DARK, murk(vW.xy, vLf));
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the weed: lying over at first; then it stands and sways
  { const cn = new THREE.ConeGeometry(0.17, 1, 4, 4); cn.rotateX(Math.PI / 2); const geo = new THREE.InstancedBufferGeometry(); geo.index = cn.index; geo.setAttribute("position", cn.attributes.position);
    const A = new Float32Array(weed.length * 4); weed.forEach((w, i) => A.set(w, i * 4)); geo.setAttribute("aW", new THREE.InstancedBufferAttribute(A, 4)); { const V = new Float32Array(weed.length * 2); wv.forEach((v, i) => V.set(v, i * 2)); geo.setAttribute("aV", new THREE.InstancedBufferAttribute(V, 2)); } geo.instanceCount = weed.length; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; in vec4 aW; in vec2 aV; ${MAT}${NOISE}out vec2 vV; out float vHh; out vec3 vW; out float vSd; void main() { float hh = position.z + .5, lf = life(aW.xy);
  float off = (sin(uT * 1.3 + aW.w * 20. + hh * 2.5) * .30 * lf + (1. - lf) * 1.3) * hh * hh * aW.z * .5; float a = aW.w * 6.283;
  vV = aV; vW = vec3(aW.xy + position.xy * (1.3 - .3 * hh) * (1. + .5 * aV.x) + vec2(cos(a), sin(a)) * off, ${F(ZB, 1)} + hh * aW.z * mix(.35, 1., lf)); vHh = hh; vSd = aW.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec2 vV; in float vHh; in vec3 vW; in float vSd; out vec4 o; ${NOISE}
void main() { float lf = life(vW.xy); vec3 alive = vV.x > .5 ? hueOf(vV.y, vW.x) * (.14 + .95 * vHh * vHh) * (1. + .3 * uBeat) : mix(vec3(.02, .16, .07), vec3(.04, .26, .20), vSd) * (.5 + .9 * vHh) * 1.2, dead = vec3(.040, .044, .040) * (.6 + .5 * vHh);
  vec3 col = mix(dead, alive, lf); col += col * lamps(vW) * 3. + ring(vW.xy) * .5; col = mix(col, DARK, murk(vW.xy, lf)); o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the fish: a body and a tail; still and grey at first, then swimming in their schools
  { const fp = [], fk = []; const add = (d, part, sx, sy, sz, tx) => { const g = new THREE.IcosahedronGeometry(1, d); g.scale(sx, sy, sz); g.translate(tx, 0, 0); const p = g.attributes.position.array; for (let i = 0; i < p.length; i++) fp.push(p[i]); for (let i = 0; i < p.length / 3; i++) fk.push(part); };
    add(1, 0, 0.42, 0.15, 0.22, 0); add(0, 1, 0.20, 0.035, 0.22, -0.52); add(0, 2, 0.12, 0.25, 0.02, 0.08);
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(fp), 3)); geo.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(fk), 1));
    const A = new Float32Array(NF * 4), B = new Float32Array(NF * 4), C = new Float32Array(NF * 2); fish.forEach((f, i) => { A.set([f[0], f[1], f[2], f[3]], i * 4); B.set([f[4], f[5], f[6], f[7]], i * 4); C.set([f[8], f[9]], i * 2); });
    geo.setAttribute("aF", new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute("aG", new THREE.InstancedBufferAttribute(B, 4)); geo.setAttribute("aH", new THREE.InstancedBufferAttribute(C, 2)); geo.instanceCount = NF; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; in float aPart; in vec4 aF; in vec4 aG; in vec2 aH; ${MAT}${NOISE}out vec3 vBase; out vec3 vW; out vec3 vQ; out float vHu; out float vLf; void main() {
  float x = max(uS - aG.w, 0.), go = x - (1. - exp(-x * 1.2)) / 1.2, lf = clamp(x / 1.2, 0., 1.), ang = aF.w + aG.x * go, hd = ang + sign(aG.x) * 1.5708 + (1. - lf) * (aH.y - .5) * 2.4;
  vec3 p = position; p.y += sin(uT * 9. * lf + aH.y * 40. - p.x * 4.) * .16 * lf * max(-p.x, 0.) * 2.; p.y += (1. - lf) * .0; p *= aG.z;
  float cs = cos(hd), sn = sin(hd); vec2 c = aF.xy + aF.z * vec2(cos(ang), sin(ang));
  vW = vec3(c.x + cs * p.x - sn * p.y, c.y + sn * p.x + cs * p.y, aG.y + p.z + .12 * sin(uT * 1.1 + aH.y * 20.) * lf - (1. - lf) * .8 * aH.y); vQ = position; vHu = aH.x; vLf = lf; vBase = hueOf(aH.x + .5, vW.x); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vBase; in vec3 vW; in vec3 vQ; in float vHu; in float vLf; out vec4 o; ${NOISE}
void main() { float top = .55 + .45 * smoothstep(-.2, .2, vQ.z), bk = 1. - .45 * (1. - smoothstep(.0, .07, abs(vQ.y))) * step(-.4, vQ.x), bd = fract(vHu * 7.3) > .5 ? (1. - smoothstep(.02, .05, abs(vQ.x - .12))) + (1. - smoothstep(.02, .05, abs(vQ.x + .16))) : 0.;
  vec3 hc = vBase, alive = mix(hc * bk, vec3(.80, .80, .74), bd * .85) * .95 * (1. + .25 * uBeat); if (vQ.x < -.36) alive = mix(alive, hc * 1.2 + .04, .6); vec3 dead = vec3(.050, .051, .054);
  vec3 alb = mix(dead, alive, vLf); vec3 col = alb * top * mix(.6, 1.2, vLf) + alb * lamps(vW) * 2.; col = mix(col, mix(MURK, SEA, vLf), .10); col = mix(col, DARK, murk(vW.xy, vLf));
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the jellyfish: lying grey on the bed; once alive they rise, and their bells beat. [x, y, phase, size], [colour, the height it floats at, how far it drifts, the second it wakes]
  { const jel = []; for (let i = 0; i < 18; i++) { const p = inHeart(0.72); jel.push([p[0], p[1], rnd() * 6.283, 0.34 + 0.28 * rnd(), rnd(), ZB + 2.6 + 2.4 * rnd(), 0.6 + 1.0 * rnd(), twOf(Math.hypot(p[0] - MID[0], p[1] - MID[1]))]); }
    const sp = new THREE.SphereGeometry(1, 18, 12); sp.rotateX(Math.PI / 2); const geo = new THREE.InstancedBufferGeometry(); geo.index = sp.index; geo.setAttribute("position", sp.attributes.position);
    const A = new Float32Array(jel.length * 4), B = new Float32Array(jel.length * 4); jel.forEach((j, i) => { A.set(j.slice(0, 4), i * 4); B.set(j.slice(4, 8), i * 4); });
    geo.setAttribute("aJ", new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute("aL", new THREE.InstancedBufferAttribute(B, 4)); geo.instanceCount = jel.length; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide,
      vertexShader: `precision highp float; in vec3 position; in vec4 aJ; in vec4 aL; ${MAT}${NOISE}out vec3 vN; out vec3 vW; out float vHu; out float vLf; void main() {
  float x = max(uS - aL.w, 0.), up = clamp(x / 2.4, 0., 1.); up = up * up * (3. - 2. * up); float pu = sin(uT * 2.4 + aJ.z) * up;
  vec3 p = position; float t = clamp(-p.z, 0., 1.);
  p.xy *= mix(1. + .16 * pu, .60 - .12 * pu, t); p.z = p.z > 0. ? p.z * mix(.25, .62 - .08 * pu, up) : p.z * mix(.25, 2.6, up);
  p.xy += t * t * .24 * up * vec2(sin(uT * 1.9 + aJ.z + p.z * 2.), cos(uT * 1.6 + aJ.z * 2. + p.z * 2.));
  vec2 c = aJ.xy + aL.z * up * vec2(cos(uT * .13 + aJ.z), sin(uT * .11 + aJ.z * 1.7));
  vW = vec3(c + p.xy * aJ.w, mix(${F(ZB + 0.2, 2)}, aL.y + .25 * sin(uT * .5 + aJ.z), up) + p.z * aJ.w + .12 * pu);
  vN = position; vHu = aL.x; vLf = up; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vN; in vec3 vW; in float vHu; in float vLf; out vec4 o; ${NOISE}
void main() { vec3 n = normalize(vN); float rim = 1. - abs(n.z), a = atan(n.y, n.x); if (n.z < -.06 && sin(a * 9.) < .25) discard;
  vec3 hc = mix(hueOf(vHu, vW.x), vec3(.80, .50, .85), .35); float vein = .5 + .5 * sin(a * 16.);
  vec3 alive = mix(SEA * 1.6, hc * .8, .22 + .78 * rim * rim) * (.6 + .5 * vein * rim) + hc * .55 * rim * rim * rim * (1. + .6 * uBeat), dead = vec3(.034, .035, .040) * (.6 + .5 * rim);
  vec3 alb = mix(dead, alive, vLf), col = alb + alb * lamps(vW) * 1.5; col = mix(col, DARK, murk(vW.xy, vLf));
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- one whale: grey and unmoving at first
  const gp = [], gn = [], gk = [];
  { const push = (g, part) => { const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { gp.push(p[i]); gn.push(n[i]); } for (let i = 0; i < p.length / 3; i++) gk.push(part); };
    const ell = (d, part, sx, sy, sz, rz, tx, ty, tz) => { const g = new THREE.IcosahedronGeometry(1, d); g.scale(sx, sy, sz); g.rotateZ(rz); g.translate(tx, ty, tz); push(g, part); };
    // the body: long, thick at the shoulders, thin to the tail
    { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { const x = p[i], t = (x + 1) / 2, gy = (0.22 + 0.78 * Math.pow(t, 0.62)) * (1 - 0.16 * Math.pow(t, 5)), sy = 0.96 * gy, sz = 0.70 * gy;
        const nx = x / (2.8 * 2.8), ny = p[i + 1] / sy, nz = p[i + 2] / sz, l = Math.hypot(nx, ny, nz) || 1; p[i] = x * 2.8; p[i + 1] *= sy; p[i + 2] *= sz; n[i] = nx / l; n[i + 1] = ny / l; n[i + 2] = nz / l; } push(g, 0); }
    ell(2, 1, 0.78, 0.36, 0.07, 0.62, -3.05, 0.52, 0); ell(2, 1, 0.78, 0.36, 0.07, -0.62, -3.05, -0.52, 0);
    ell(2, 2, 1.30, 0.26, 0.07, 2.25, 0.25, 1.50, -0.12); ell(2, 3, 1.30, 0.26, 0.07, -2.25, 0.25, -1.50, -0.12);
    ell(1, 4, 0.34, 0.07, 0.17, 0, -1.15, 0, 0.40); }
  const aI = new Float32Array(4), aK = new Float32Array(4), iAttr = new THREE.InstancedBufferAttribute(aI, 4), kAttr = new THREE.InstancedBufferAttribute(aK, 4);
  { const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(gp), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(gn), 3)); geo.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(gk), 1));
    geo.setAttribute("aI", iAttr); geo.setAttribute("aK", kAttr); geo.instanceCount = 1; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; in vec3 normal; in float aPart; in vec4 aI; in vec4 aK; ${MAT}out vec3 vN; out vec3 vO; out vec3 vW; out float vP; out float vK; void main() {
  vec3 p = position; float tw = smoothstep(1.2, -3.4, p.x), ph = aI.w;
  p.z += (.06 + .42 * aK.z) * sin(ph - p.x * .85) * tw * tw; float fin = step(1.5, aPart) * step(aPart, 3.5); p.z += fin * (abs(p.y) - .6) * (.16 * sin(ph * .5 + .6) * aK.z - .05);
  float cs = cos(aI.z), sn = sin(aI.z); p *= aK.x; vW = vec3(aI.x + cs * p.x - sn * p.y, aI.y + sn * p.x + cs * p.y, aK.w + p.z);
  vN = vec3(cs * normal.x - sn * normal.y, sn * normal.x + cs * normal.y, normal.z); vO = position; vP = aPart; vK = aK.y; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vN; in vec3 vO; in vec3 vW; in float vP; in float vK; out vec4 o; ${NOISE}
void main() { vec3 n = normalize(vN); float lf = vK, c = caus(vW.xy + 3., uT), top = smoothstep(-.2, .7, n.z), sc = vn(vO.xy * vec2(3., 9.)) * .6 + vn(vO.xy * 14.) * .4;
  vec3 skin = mix(vec3(.022, .040, .064), vec3(.050, .078, .110), sc); skin = mix(skin, vec3(.20, .26, .28), (vP > .5 && vP < 3.5 ? .55 : 0.) + .25 * smoothstep(.62, .9, vn(vO.xy * vec2(1.6, 5.))));
  vec3 alb = mix(vec3(.055, .056, .060) * (.7 + .5 * sc), skin, lf);
  vec3 col = alb * (.40 + .55 * top) * mix(.8, 1. + .6 * c * top, lf) + alb * lamps(vW) * 2.; col = mix(col, mix(MURK, SEA * 1.4, lf), .14); col = mix(col, DARK, murk(vW.xy, lf));
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the bubbles: once a place is alive they rise from it, again and again
  { const ic = new THREE.IcosahedronGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", ic.attributes.position);
    const B = new Float32Array(NBUB * 4); bub.forEach((b, i) => B.set(b, i * 4)); geo.setAttribute("aB", new THREE.InstancedBufferAttribute(B, 4)); geo.instanceCount = NBUB; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; in vec4 aB; ${MAT}${NOISE}out vec3 vN; void main() { float lf = life(aB.xy), u = fract(uT * (.10 + .08 * aB.w) + aB.w * 7.), z = mix(${F(ZB + 0.3, 1)}, ${F(ZT - 0.6, 1)}, u);
  vec3 c = vec3(aB.xy + .25 * vec2(sin(u * 14. + aB.w * 30.), cos(u * 11. + aB.w * 17.)), z); float r = aB.z * lf * (.6 + .9 * u) * smoothstep(1., .92, u) * smoothstep(0., .05, u);
  vN = position; gl_Position = projectionMatrix * viewMatrix * vec4(c + position * r, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vN; out vec4 o; uniform float uLight; void main() { vec3 n = normalize(vN); float f = 1. - max(n.z, 0.);
  vec3 col = vec3(.035, .16, .22) * (.9 + .5 * n.y) + vec3(.60, .85, .90) * f * f * f * 1.2 + vec3(.9, .97, 1.) * (1. - smoothstep(.0, .12, length(n.xy - vec2(-.36, .42)))) * .8; o = vec4(col * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the lights: his, hers, and the letters'
  const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], lets = [];
  LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") lets.push([(li ? 10.2 : -10.2) + (c - 2) * 1.5, 5.6 + (2 - r) * 1.5, n++ / tot]); })); });
  const NMO = 150, NSP = 60, MB = 2 + lets.length, mot = []; for (let i = 0; i < NMO; i++) { const p = inHeart(0.95); mot.push([p[0], p[1], ZB + 0.5 + (ZT - ZB - 1) * rnd(), twOf(Math.hypot(p[0] - MID[0], p[1] - MID[1])) + 0.3, rnd() * 6.283]); }
  const NB = MB + NMO + NSP, bP = new Float32Array(NB * 4), bC = new Float32Array(NB * 3), bAttr = new THREE.InstancedBufferAttribute(bP, 4);
  bC.set([1.3, 0.82, 0.16, 1.3, 0.40, 0.62]); lets.forEach((l, i) => bC.set([1.15, 1.12, 0.98], 6 + i * 3));
  mot.forEach((m, i) => bC.set(i % 5 < 2 ? [0.85, 1.1, 1.15] : m[0] < 0 ? [1.2, 0.85, 0.3] : [1.2, 0.5, 0.65], (MB + i) * 3)); for (let i = 0; i < NSP; i++) bC.set(i % 3 === 0 ? [1.15, 1.1, 1.0] : i % 3 === 1 ? [1.25, 0.8, 0.2] : [1.25, 0.42, 0.6], (MB + NMO + i) * 3);
  { const ic = new THREE.IcosahedronGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", ic.attributes.position);
    geo.setAttribute("aP", bAttr); geo.setAttribute("aC", new THREE.InstancedBufferAttribute(bC, 3)); geo.instanceCount = NB; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uLight: U.uLight },
      vertexShader: `precision highp float; in vec3 position; in vec4 aP; in vec3 aC; ${MAT}out vec3 vC; out float vF; void main() { vC = aC; vF = position.z; gl_Position = projectionMatrix * viewMatrix * vec4(aP.xyz + position * aP.w, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vC; in float vF; out vec4 o; uniform float uLight; void main() { o = vec4(vC * (.8 + .3 * vF) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, 0.4, 0], EL_END = 0;
  const CAM = [
    [0.0, S0[0], S0[1] + 1, ZB + 1, 6, 6, -0.32, -0.66],
    [T_MEET, MID[0], MID[1], ZB + 1, 4.6, 4.6, -0.18, -0.62],
    [T_LAY + 0.5, MID[0], MID[1], ZB + 1, 4.8, 4.8, -0.14, -0.60],
    [T_LAY + 2.8, MID[0], MID[1] - 0.6, ZB + 2, 7.5, 6.6, -0.04, -0.54],
    [T_LAY + 6.4, 0, 0.4, -1, 24, 24, 0.0, -0.46],
    [T_LIMB, 0, 0.4, 0, 24, 24, 0.0, -0.42],
    [T_LET + 1.7, 0, 5.4, 0, 17.5, 7.5, 0.0, -0.46],
    [T_STILL + 0.3, FIN[0], FIN[1], FIN[2], 24, 24, 0.0, -0.36],
    [T_GLOW, FIN[0], FIN[1], FIN[2], 24.5, 24.5, 0.0, -0.34],
  ];
  const hisAt = t => { const u = sm((t - T_GO) / (T_MEET - T_GO)); return [mix(S0[0], HIS[0], u), mix(S0[1], HIS[1], u)]; };
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the sea keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const fw = 1 - sm((t - T_MEET + 1.2) / 1.2), g = hisAt(t + 0.15);
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], g[0], fw), mix(e[2], g[1] + 0.8, fw), e[3]], c = [0, 1, 2].map(i => mix(c0[i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.006 * Math.sin(t * 0.31), el = mix(e[7], EL_END, wide);
    const pos = [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)];
    camera.up.set(0, 1, 0);
    return { pos, tgt: c, focus: D, ap: 0.003, near: 2, wide, exp: 1.0, bloom: mix(0.20, 0.05, wide), ext: mix(Math.max(e[4], e[5]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const WH = { tw: twOf(9), a0: 3.6 };
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    // he comes straight to her; she goes down and touches the bed, once; afterwards the two rise a little
    const g = hisAt(t), dip = Math.exp(-Math.pow((t - T_TOUCH) / 0.2, 2)), up = 1.6 * sm((t - T_LAY - 1) / 5), pulse = 1 + 0.18 * beat;
    const gz = ZL + up + 0.08 * Math.sin(t * 2.3), rz = ZL + up - 1.05 * dip + 0.08 * Math.sin(t * 2.0 + 1);
    bP.set([g[0], g[1], gz, 0.30 * pulse, HER[0], HER[1], rz, 0.30 * pulse]);
    lets.forEach((l, i) => { const a = sm((t - T_LET - l[2] * (T_LETD - 0.7)) / 0.7); bP.set([l[0] + 0.06 * Math.sin(t * 0.9 + i), l[1] + 0.06 * Math.cos(t * 0.8 + i * 2), ZT + 0.9 + 0.15 * Math.sin(t * 0.7 + i), 0.52 * a * (1 + 0.14 * beat)], 8 + i * 4); });
    bAttr.needsUpdate = true;
    U.uG.value.set(g[0], g[1], gz, 0.55 + 0.05 * Math.sin(t * 5.1) + 0.2 * beat); U.uR.value.set(HER[0], HER[1], rz, 0.55 + 0.05 * Math.sin(t * 4.3) + 0.5 * dip + 0.2 * beat);
    const w = t <= T_LAY ? 0 : t < T_LAY + WV ? WR * Math.pow((t - T_LAY) / WV, 0.9) : WR + 20 * (t - T_LAY - WV); U.uWave.value = w; U.uSurf.value = sm((t - T_RIM) / 2.6);
    // the glitter in the living water, and the sparks that ride the front of the touch's wave
    mot.forEach((m, i) => { const a = sm((t - m[3]) / 0.8); bP.set([m[0] + 0.3 * Math.sin(t * 0.4 + m[4]), m[1] + 0.3 * Math.cos(t * 0.33 + m[4] * 2), m[2] + 0.2 * Math.sin(t * 0.5 + m[4] * 3), 0.05 * a * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + m[4] * 5)))], (MB + i) * 4); });
    { const sa = w > 0 && w < WR ? 1 - w / WR : 0; for (let i = 0; i < NSP; i++) { const a = i / NSP * 6.283 + 0.3 * Math.sin(i * 7.1), r = Math.max(0, w - 0.9 * ((i * 0.618) % 1)); bP.set([MID[0] + Math.cos(a) * r, MID[1] + Math.sin(a) * r, ZB + 0.5 + 2.2 * ((i * 0.381) % 1) * (1 - sa * 0.5), 0.13 * Math.sqrt(sa) * (0.6 + 0.4 * Math.sin(t * 9 + i))], (MB + NMO + i) * 4); } }
    bAttr.needsUpdate = true;
    // the whale: round and round, slowly, once it has woken
    { const x = Math.max(0, t - WH.tw), go = x - (1 - Math.exp(-x * 0.6)) / 0.6, a = WH.a0 + 0.17 * go, lf = Math.min(1, x / 1.5);
      const px = 9.2 * Math.cos(a), py = -2.2 + 6.4 * Math.sin(a), hd = Math.atan2(6.4 * Math.cos(a), -9.2 * Math.sin(a));
      aI.set([px, py, hd, go * 1.5]); aK.set([1.5, lf, 0.7 * lf, -2.3 + 0.2 * Math.sin(t * 0.6)]); iAttr.needsUpdate = true; kAttr.needsUpdate = true; U.uW0.value.set(px, py, hd, 0); }
    U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    const L = look(t, c.asp, st.vh, 1 / st.rn); U.uTgt.value.set(mix(L.tgt[0], g[0], 0.5 * (1 - sm((t - T_MEET) / 1))), L.tgt[1]); return L;
  }
  return { scene, camera, frame, depthCoc: true, edge: [1.0, 0.72, 0.36], last: null, n: NCO + NF, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV62(root, assets) {
  const glc = root.querySelector("#hv62-gl");
  const stage = makeStage(THREE, root.querySelector("#hv62-3d")), sea = makeSea(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, HOME = (WAX + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 49.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 50. - vI.z;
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
      inst[k + 4] = i === HOME ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
      if (i === ROOM) b += out * (0.8 + 0.3 * Math.sin(clock * 0.49 + 44));
      if (i === TILE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 45));
      if (i === MAZE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.47 + 46));
      if (i === WAX) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 47));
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
    stage.draw(sea, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
