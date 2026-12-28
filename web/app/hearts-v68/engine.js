import * as THREE from "three";
// /hearts-v68 "The Pop-Up Book": the fifty-fifth bead holds an old book lies shut on a table in a dark room. It opens, its leaves turn, and on the right-hand page a small rose paper bird sits on a branch and waits. From the left a gold paper bird comes flying, straight to her, over the blank page and over the fold, and small paper flowers stand up beside his way. When he is with her it goes out from the two over both pages: sheet after sheet of cut paper stands up out of the book, hills, trees and houses, gold on his page and rose on hers, and in the middle, layer behind layer, a heart with a whole country in it and a sun at its back; paper stars and clouds come down on threads, white birds fly round it. The two rise into the heart and circle each other before its sun. Last small white paper hearts settle on it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeBook). Every finished bead is a picture.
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
// ---------- the pop-up book: a scene in three dimensions on the stage
// An old book lies shut on a table in a dark room. It opens, its leaves turn, and on the right-hand page a small rose paper bird sits on a branch and waits. From the left a gold paper bird comes flying, straight to her: over the blank page and over the fold, and small paper flowers stand up beside his way.
// When he is with her it goes out from the two over both pages: sheet after sheet of cut paper stands up out of the book, hills, trees and houses, gold on his page and rose on hers, and in the middle, layer behind layer, a heart with a whole country in it and a sun at its back; paper stars and clouds come down on threads, birds fly round.
// The two rise into the heart and circle before its sun. Last small white paper hearts settle on it: an M and an S.
function makeBook(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the paper begins to stand up; the whole heart is seen; the letters; still; it glows
  const T_GO = 1.9, T_MEET = 7.4, T_LAY = 7.8, T_LIMB = 15.4, T_LET = 15.8, T_LETD = 2.4, T_STILL = 19.0, T_GLOW = 20.6, T_BEAT = 22.25;
  // YB: how high the pages lie; PW, PD: how wide a page is and half how deep; the pages' fold runs toward the eye at x = 0
  const HD = 1.15, CY = 1.5, RBEAD = 40, YB = -15.6, PW = 25, PD = 18, HER = [4.0, YB + 3.05, 10], HIS0 = [-31, YB + 8.5, 19], HIS1 = [1.5, YB + 3.15, 10], ZF = 4.2, DZ = 1.45;
  const HPT = (a, s) => [16 * Math.pow(Math.sin(a), 3) * HD * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD * s + CY];
  const lowY = (x, s) => HPT(Math.PI - Math.asin(Math.cbrt(Math.min(1, Math.abs(x) / (16 * HD * s)))), s)[1];
  const hisE = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), 1.5);
  const passT = x => { const e = Math.min(0.98, Math.max(0, (x - HIS0[0]) / (HIS1[0] - HIS0[0]))); return T_GO + (T_MEET - T_GO) * (1 - Math.pow(1 - e, 1 / 1.5)); };
  const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], lets = [];
  LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") lets.push([(li ? 9.7 : -9.7) + (c - 2) * 1.75, 6.6 + (2 - r) * 1.75, T_LET + n++ / tot * (T_LETD - 0.7)]); })); });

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

  const U = { uT: stage.U.uT, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uDay: { value: 0 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uSh: { value: null }, uBP: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uBF: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const MAT = "uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix;\n";
  const NOISE = `uniform float uT, uS, uLight, uBeat, uDay; uniform vec4 uG, uR;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .62, .14), ROSE = vec3(1., .32, .48), LAMP = vec3(-.46, .66, .59);
// the fibres of the paper
float fib(vec2 p) { return .90 + .12 * vn(p * vec2(2.3, 9.)) + .08 * vn(p * vec2(23., 7.)); }
// the reading lamp of the dark room: weak and cool before, warm when the book is awake
vec3 light(vec3 n) { return mix(vec3(.13, .13, .17), vec3(.30, .27, .27), uDay) + mix(vec3(.30, .26, .21), vec3(.58, .50, .40), uDay) * max(dot(n, LAMP), 0.); }
vec3 lamps(vec3 w) { vec3 a = uG.xyz - w, b = uR.xyz - w; return GOLD * uG.w / (1. + dot(a, a) * .22) + ROSE * uR.w / (1. + dot(b, b) * .22); }
// the light that comes from the open book itself once it is awake
vec3 bookLight(vec3 w) { vec3 d = w - vec3(0., ${F(CY - 6, 2)}, 0.); return mix(GOLD, ROSE, smoothstep(-9., 9., w.x)) * uDay * (1. + .2 * uBeat) / (1. + dot(d, d) * .0042); }
`;
  const SOLID = `precision highp float; in vec3 vC; in vec3 vW; in vec3 vN; in float vE; out vec4 o; ${NOISE}
void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 col = vC * (light(n) + .06) + vC * lamps(vW) * .8 + vC * vE; o = vec4(max(col, 0.) * uLight, 1.); }`;
  const mesh = (geo, vs, fs) => { geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000); const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: fs || SOLID })); m.frustumCulled = false; root.add(m); return m; };
  const inst = (geo, lists, n) => { lists.forEach(([name, arr, sz]) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(arr), sz))); geo.instanceCount = n; };

  // ----- the room: a dark wall with far lamps out of focus on it, and the table
  { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-260, -140, -70, 260, -140, -70, 260, 200, -70, -260, -140, -70, 260, 200, -70, -260, 200, -70]), 3));
    mesh(geo, `precision highp float; in vec3 position; ${MAT}out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `precision highp float; in vec3 vW; out vec4 o; ${NOISE}
void main() { vec2 p = vW.xy; float r = length(p - vec2(0., 2.)); vec3 col = mix(vec3(.030, .022, .050), vec3(.006, .007, .018), smoothstep(10., 75., r)); col += mix(vec3(.30, .13, .03), vec3(.28, .05, .10), smoothstep(-22., 22., p.x)) * exp(-r * r * .0011) * uDay * .38;
  for (int k = 0; k < 2; k++) { float s = k == 0 ? 11. : 17.; vec2 g = p / s + float(k) * 3.7, id = floor(g), f = fract(g) - .5; float h = h21(id + float(k) * 9.); vec2 c = (vec2(h21(id + 3.), h21(id + 7.)) - .5) * .5; float d = length(f - c), rr = .10 + .12 * fract(h * 7.); float disc = smoothstep(rr, rr - .03, d) * (.55 + .45 * smoothstep(rr * .6, rr, d));
    col += mix(vec3(.9, .48, .14), vec3(.75, .28, .45), step(.55, fract(h * 13.))) * disc * step(.55, h) * .055 * (.8 + .2 * sin(uT * .7 + h * 30.)) * (.4 + .6 * uDay); }
  o = vec4(col * uLight, 1.); }`); }
  { const y = YB - 2.0, geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-260, y, 90, 260, y, 90, 260, y, -70, -260, y, 90, 260, y, -70, -260, y, -70]), 3));
    mesh(geo, `precision highp float; in vec3 position; ${MAT}out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `precision highp float; in vec3 vW; out vec4 o; ${NOISE}
void main() { vec2 p = vW.xz; float pl = floor(p.y / 7.5), sd = h21(vec2(pl, 3.)), gr = vn(vec2(p.x * .22 + sd * 40., p.y * 2.4)) * .6 + vn(vec2(p.x * .9 + sd * 9., p.y * 9.)) * .4; vec3 c = mix(vec3(.085, .036, .016), vec3(.20, .095, .042), gr) * (.75 + .5 * sd); c *= .45 + .55 * smoothstep(0., .02, abs(fract(p.y / 7.5) - .5) < .49 ? 1. : 0.);
  vec2 q = max(abs(p) - vec2(mix(${F(PW + 1)}, ${F(PW + 1)}, 1.), ${F(PD + 1)}), 0.); float openL = smoothstep(.2, 1.9, uS), dB = p.x < 0. ? mix(length(max(vec2(-p.x, abs(p.y) - ${F(PD + 1)}), 0.)), length(q), openL) : length(q); float ao = 1. - .75 * exp(-dB * .55);
  vec3 col = c * (light(vec3(0., 1., 0.)) * exp(-dot(p, p) * .0007) * 1.1 + .02) * ao + c * lamps(vW) + c * bookLight(vW) * 1.2 * ao; o = vec4(max(col, 0.) * uLight, 1.); }`); }

  // ----- the book: on each side the page (0), the edges of the leaves under it (1) and the cover (2). The left side lies shut on the right one and turns over
  { const P = [], Nn = [], K = [], I = []; const v = (x, y, z, n, k, sd) => { P.push(x, y, z); Nn.push(n[0], n[1], n[2]); K.push(k, sd); return P.length / 3 - 1; };
    const ph = x => 0.5 * (1 - Math.exp(-Math.abs(x) / 1.3)) - 0.5;
    [-1, 1].forEach(sd => { const NX = 44; for (let i = 0; i <= NX; i++) { const u = Math.pow(i / NX, 2), x = sd * u * PW, dx = sd * Math.min(3, 0.5 / 1.3 * Math.exp(-Math.abs(x) / 1.3)); const l = Math.hypot(dx, 1), n = [-dx / l, 1 / l, 0]; const a = v(x, ph(x), PD, n, 0, sd); v(x, ph(x), -PD, n, 0, sd); v(x, ph(x), PD, [0, 0, 1], 1, sd); v(x, -1.6, PD, [0, 0, 1], 1, sd); v(x, ph(x), -PD, [0, 0, -1], 1, sd); v(x, -1.6, -PD, [0, 0, -1], 1, sd); if (i < NX) [0, 2, 4].forEach(o => I.push(a + o, a + o + 6, a + o + 1, a + o + 1, a + o + 6, a + o + 7)); }
      { const x = sd * PW, n = [sd, 0, 0], a = v(x, 0, PD, n, 1, sd), b = v(x, 0, -PD, n, 1, sd), c = v(x, -1.6, PD, n, 1, sd), d = v(x, -1.6, -PD, n, 1, sd); I.push(a, b, c, c, b, d); }
      { const b = new THREE.BoxGeometry(PW + 1, 0.38, PD * 2 + 2), bp = b.attributes.position.array, bn = b.attributes.normal.array, o = P.length / 3; for (let i = 0; i < bp.length; i += 3) v(bp[i] + sd * (PW + 1) / 2, bp[i + 1] - 1.79, bp[i + 2], [bn[i], bn[i + 1], bn[i + 2]], 2, sd); for (const i of b.index.array) I.push(i + o); } });
    const geo = new THREE.BufferGeometry(); geo.setIndex(I); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(Nn), 3)); geo.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(K), 2));
    const PAGE = `// a page: cream paper, a fine double line round it, small ornaments in its corners
vec3 page(vec2 p, float lit) { float fx = abs(p.x); vec3 c = vec3(.78, .70, .56) * fib(p * .8) * (.94 + .06 * vn(p * .35)); vec2 e = vec2(min(fx - 1.9, ${F(PW)} - fx), ${F(PD)} - abs(p.y)); float d = min(e.x, e.y);
  vec3 ink = mix(vec3(.50, .26, .05), vec3(.50, .08, .16), step(0., p.x)); float ln = max(1. - smoothstep(.05, .09, abs(d - 1.1)), 1. - smoothstep(.02, .05, abs(d - 1.42))); vec2 cn = e - 2.6; float r = length(cn), an = atan(cn.y, cn.x); ln = max(ln, 1. - smoothstep(.02, .08, abs(r - .62 - .30 * abs(cos(an * 4.))) - .02)); ln = max(ln, 1. - smoothstep(.16, .2, r));
  ln *= step(0., min(e.x, e.y)); return mix(c, ink, ln * .62); }
`;
    mesh(geo, `precision highp float; in vec3 position; in vec3 normal; in vec2 aK; ${MAT}${NOISE}out vec3 vW; out vec3 vN; out vec3 vL; out vec2 vK; void main() { vec3 p = position, n = normal; vL = p; vK = aK; if (aK.y < 0.) { float a = 3.14159 * (1. - sm5(uS / 2.0)), c = cos(a), s = sin(a); p.xy = vec2(c * p.x + s * p.y, -s * p.x + c * p.y); n.xy = vec2(c * n.x + s * n.y, -s * n.x + c * n.y); } vN = n; vW = p + vec3(0., ${F(YB)}, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      `precision highp float; in vec3 vW; in vec3 vN; in vec3 vL; in vec2 vK; out vec4 o; ${NOISE}${PAGE}
void main() { vec3 n = normalize(vN), c; vec2 p = vL.xz; float g = 1.;
  if (vK.x < .5) { c = page(p, 0.); g = 1. - .62 * exp(-abs(p.x) * 1.1); }
  else if (vK.x < 1.5) { c = vec3(.60, .50, .36) * (.62 + .38 * vn(vec2(vL.y * 34., (p.x + p.y) * .7))) * (.75 + .25 * smoothstep(-1.6, -.2, vL.y)); }
  else { c = vec3(.045, .030, .085) * (.7 + .5 * vn(p * 3.) + .3 * vn(p * 11.)); vec2 e = vec2(min(abs(p.x), ${F(PW + 1)} - abs(p.x)), ${F(PD + 1)} - abs(p.y)); float d = min(e.x, e.y), ln = max(1. - smoothstep(.10, .15, abs(d - 1.3)), 1. - smoothstep(.04, .08, abs(d - 1.8)));
    vec2 q = p - vec2(-${F((PW + 1) / 2)}, 0.); float r = length(q), a = atan(q.y, q.x); float st = .35 + .65 * abs(cos(a * 4.)); ln = max(ln, 1. - smoothstep(.06, .12, abs(r - 5.2 * st))); ln = max(ln, 1. - smoothstep(.06, .12, abs(r - 6.6))); ln = max(ln, 1. - smoothstep(.9, 1., r)); vec2 cn = e - 3.2; float rc = length(cn); ln = max(ln, 1. - smoothstep(.06, .1, abs(rc - .9 * (.4 + .6 * abs(cos(atan(cn.y, cn.x) * 2.))))));
    if (abs(n.y) > .5) c = mix(c, vec3(.75, .44, .12) * (.8 + .4 * vn(p * 8.)), ln * .9); }
  vec3 col = c * (light(n) * g + .02) + c * lamps(vW) * g + c * bookLight(vW) * (vK.x < .5 ? .2 : .25) * g; o = vec4(max(col, 0.) * uLight, 1.); }`);
    // three single leaves that turn over after the cover, bending as they go
    const L = [], Li = []; for (let i = 0; i <= 26; i++) { L.push(i / 26 * PW, 0, PD, i / 26 * PW, 0, -PD); if (i < 26) Li.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    const lg = new THREE.InstancedBufferGeometry(); lg.setIndex(Li); lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(L), 3)); inst(lg, [["aI", [0, 1, 2], 1]], 3);
    mesh(lg, `precision highp float; in vec3 position; in float aI; ${MAT}${NOISE}out vec3 vW; out vec3 vN; out vec3 vL; void main() { float th = 3.14159 * sm5((uS - 1.15 - .34 * aI) / 1.25), r = position.x, k = sin(th), a = th - k * (.9 * (1. - r / ${F(PW)}) * -1. + .55) * .8 * (r / ${F(PW)}); vec2 q = vec2(cos(a), sin(a)) * r; float side = cos(th);
  vW = vec3(q.x, ${F(YB)} + max(q.y, 0.) + .03 + .02 * aI * -side + (.5 * (1. - exp(-abs(q.x) / 1.3)) - .5), position.z); vN = vec3(-sin(a), cos(a), 0.); vL = vec3(q.x < 0. ? -r : r, 0., position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      `precision highp float; in vec3 vW; in vec3 vN; in vec3 vL; out vec4 o; ${NOISE}${PAGE}
void main() { vec3 n = normalize(vN); if (n.y < 0.) n = -n; vec3 c = page(vL.xz, 0.); float g = 1. - .62 * exp(-abs(vL.x) * 1.1); vec3 col = c * (light(n) * g + .02) + c * lamps(vW) * g + c * bookLight(vW) * .2 * g; o = vec4(max(col, 0.) * uLight, 1.); }`); }

  // ----- the cut paper. Every sheet is a card that stands up out of the page: where it folds (cx), how deep in the book it stands, the second it begins to stand, how long it takes. All cards are one mesh.
  // put: a piece cut to an outline (absolute x, y), its colour, how much light comes through it, how far in front of its card it is glued
  const V = [], VB = [], VT = [], VC = [], VI = [], cells = [[], [], [], [], [], [], []]; let nv = 0;
  const raw = (cd, pts, tri, c, glow, dz, ox, oy) => { pts.forEach(p => { V.push(p[0] + ox - cd.cx, p[1] + oy - YB, dz); VB.push(cd.cx, cd.z, cd.T, cd.dur); VT.push(cd.hang || 0, cd.layer == null ? -1 : cd.layer); VC.push(c[0], c[1], c[2], glow); }); tri.forEach(t => VI.push(t[0] + nv, t[1] + nv, t[2] + nv)); nv += pts.length; };
  const put = (cd, pts, c, o) => { o = o || {}; const tri = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []), dz = o.dz || 0;
    raw(cd, pts, tri, c, o.glow || 0, dz, 0, 0); if (o.edge !== 0) { const w = o.edge || 0.055; raw(cd, pts, tri, mix3(c.map(q => q * 1.5), [0.95, 0.86, 0.74], 0.34), o.glow || 0, dz - 0.035, -w * 0.7, w); }
    if (cd.layer != null && cd.layer >= 0) cells[cd.layer].push(pts); };
  const sh = (c, k) => c.map(q => q * k), dzr = () => 0.05 + 0.30 * rnd();
  const disc = (x, y, r, n, a0) => { const P = []; for (let i = 0; i < n; i++) { const a = (a0 || 0) + i / n * 6.2832; P.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } return P; };
  // a leaf folded along its middle: one half catches the light, the other does not
  const leaf = (cd, x, y, a, L, w, c, dz) => { const ca = Math.cos(a), sa = Math.sin(a), at = (u, q) => [x + ca * u * L - sa * q * w, y + sa * u * L + ca * q * w], half = s => { const P = [at(0, 0)]; for (let i = 1; i < 7; i++) { const u = i / 7; P.push(at(u, s * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.85) * 0.5)); } P.push(at(1, 0)); return P; }; const up = ca > 0 ? 1 : -1; put(cd, half(up), sh(c, 1.12), { dz, edge: 0.035 }); put(cd, half(-up), sh(c, 0.72), { dz, edge: 0 }); };
  const flower = (cd, x, y, r, n, c, c2, dz) => { const a0 = rnd() * 6; for (let i = 0; i < n; i++) leaf(cd, x, y, a0 + i / n * 6.2832, r, r * 1.05, sh(c, 0.88 + 0.24 * (i % 2)), dz + 0.012 * i); put(cd, disc(x, y, r * 0.27, 10), c2, { dz: dz + 0.12, glow: 0.6, edge: 0.03 }); };
  const fir = (cd, x, y, h, c, dz) => { const w = h * 0.24; put(cd, [[x - h * 0.03, y - 0.3], [x + h * 0.03, y - 0.3], [x + h * 0.03, y + h * 0.2], [x - h * 0.03, y + h * 0.2]], sh(c, 0.4), { dz, edge: 0 }); for (let i = 0; i < 3; i++) { const b = y + h * (0.14 + 0.24 * i), t = b + h * (0.40 - 0.02 * i), ww = w * (1 - 0.25 * i); put(cd, [[x - ww, b], [x, b + h * 0.04], [x, t]], sh(c, 1.1), { dz: dz + 0.03 * i, edge: 0.03 }); put(cd, [[x, b + h * 0.04], [x + ww, b], [x, t]], sh(c, 0.72), { dz: dz + 0.03 * i, edge: 0 }); } };
  const tree = (cd, x, y, h, c, dz) => { put(cd, [[x - h * 0.035, y - 0.3], [x + h * 0.035, y - 0.3], [x + h * 0.02, y + h * 0.6], [x - h * 0.02, y + h * 0.6]], sh(c, 0.35), { dz, edge: 0 }); const P = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832, r = h * 0.29 * (1 + 0.10 * Math.cos(a * 7)); P.push([x + r * Math.cos(a), y + h * 0.68 + r * 1.12 * Math.sin(a)]); } put(cd, P, c, { dz: dz + 0.03, edge: 0.04 }); leaf(cd, x, y + h * 0.42, 1.5708, h * 0.48, h * 0.30, sh(c, 1.15), dz + 0.06); };
  const house = (cd, x, y, w, h, c, r, dz) => { put(cd, [[x - w / 2, y - 0.4], [x + w / 2, y - 0.4], [x + w / 2, y + h], [x - w / 2, y + h]], c, { dz, edge: 0.03 }); put(cd, [[x - w * 0.62, y + h], [x + w * 0.62, y + h], [x, y + h + w * 0.62]], r, { dz: dz + 0.05, edge: 0.04 }); put(cd, [[x + w * 0.2, y + h + w * 0.25], [x + w * 0.36, y + h + w * 0.25], [x + w * 0.36, y + h + w * 0.72], [x + w * 0.2, y + h + w * 0.72]], sh(r, 0.7), { dz: dz - 0.02, edge: 0 }); const q = w * 0.11; [[-0.24, 0.62], [0.24, 0.62], [0.24, 0.2]].forEach(([a, b]) => { const X = x + a * w, Y = y + b * h; put(cd, [[X - q, Y - q * 1.2], [X + q, Y - q * 1.2], [X + q, Y + q * 1.2], [X - q, Y + q * 1.2]], [1, 0.74, 0.30], { dz: dz + 0.06, glow: 2.6, edge: 0 }); }); put(cd, [[x - w * 0.34, y - 0.2], [x - w * 0.12, y - 0.2], [x - w * 0.12, y + h * 0.36], [x - w * 0.34, y + h * 0.36]], sh(r, 0.6), { dz: dz + 0.06, edge: 0 }); };
  const cloud = (cd, x, y, w, c, dz, glow) => { const P = [], N = 40; for (let i = 0; i <= N; i++) { const u = i / N, a = Math.PI * (1 - u), b = Math.abs(Math.sin(u * Math.PI * 5)); P.push([x + Math.cos(a) * w * 0.5 * (1 + 0.05 * b), y + Math.sin(a) * w * 0.25 * (0.82 + 0.32 * b) * (1 + 0.35 * Math.sin(u * 7))]); } put(cd, P, c, { dz, edge: 0.07, glow }); };
  const star = (cd, x, y, r, c) => { const a0 = 1.5708 + (rnd() - 0.5) * 0.5; for (let i = 0; i < 5; i++) { const a = a0 + i * 1.25664; [-1, 1].forEach(s => put(cd, [[x, y], [x + r * Math.cos(a), y + r * Math.sin(a)], [x + r * 0.42 * Math.cos(a + s * 0.62832), y + r * 0.42 * Math.sin(a + s * 0.62832)]], sh(c, s > 0 ? 1.15 : 0.62), { edge: 0, glow: 0.35 })); } };

  // ----- colours: k from 0, the outermost sheet, to 1, the innermost; gold on his side, rose on hers
  const RG = [[0.34, 0.095, 0.010], [0.72, 0.27, 0.018], [0.90, 0.44, 0.055], [0.92, 0.56, 0.16]], RR = [[0.25, 0.012, 0.055], [0.62, 0.050, 0.14], [0.86, 0.17, 0.27], [0.92, 0.34, 0.39]];
  const ramp = (k, x) => { const R = x < 0 ? RG : RR, u = Math.min(2.999, Math.max(0, k * 3)), i = Math.floor(u); return mix3(R[i], R[i + 1], u - i); };

  // ----- the heart: six sheets with ever smaller hearts cut out of them, leaves and flowers round the openings of the outer ones, hills with firs, houses and trees in the inner ones, and at the back a sheet with the sun
  { const HOLE = [0.885, 0.785, 0.69, 0.605, 0.535, 0.475];
    const cds = []; for (let k = 0; k < 7; k++) cds.push({ cx: 0, z: ZF - DZ * k, T: T_LAY + 1.5 + 0.34 * (6 - k), dur: 1.5, layer: k });
    HOLE.forEach((hs, k) => { const cd = cds[k], os = 1 - 0.006 * k; [-1, 1].forEach(sd => { const P = [], n = 90; for (let i = 0; i <= n; i++) { const p = HPT(sd * i / n * Math.PI, os); P.push(p); } for (let i = n; i >= 0; i--) P.push(HPT(sd * i / n * Math.PI, hs)); put(cd, P, ramp(k / 6, sd), { edge: 0.09 }); });
      if (k < 3) { const n = [92, 74, 70][k]; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832, p = HPT(a, hs + 0.012), q = HPT(a + 0.02, hs), r = HPT(a - 0.02, hs), tx = q[0] - r[0], ty = q[1] - r[1]; if (Math.hypot(tx, ty) < 1e-3) continue; const inn = Math.atan2(-tx, ty) + Math.PI, x = p[0]; if (Math.abs(x) < 0.5) continue; const c = ramp((k + 0.35 + 0.5 * rnd()) / 6, x), dir = inn + (i % 2 ? 0.75 : -0.75) * (0.7 + 0.5 * rnd());
          if (k === 1 && i % 6 === 2) flower(cd, x + Math.cos(inn) * 0.3, p[1] + Math.sin(inn) * 0.3, 1.05 + 0.25 * rnd(), 6, ramp(0.62, x), [1, 0.86, 0.5], 0.25); else leaf(cd, x, p[1], dir, [2.3, 1.9, 1.5][k] * (0.75 + 0.5 * rnd()), [0.95, 0.75, 0.55][k], c, dzr()); }
        if (k === 0) for (let i = 0; i < 15; i++) { const a = (i + 0.5) / 15 * 6.2832, p = HPT(a, 0.93); if (Math.abs(p[0]) > 0.8) flower(cd, p[0], p[1], 0.95 + 0.3 * rnd(), i % 2 ? 5 : 7, ramp(0.50 + 0.2 * rnd(), p[0]), [1, 0.88, 0.55], 0.4); } }
      if (k >= 3) { const lev = [-5.7, -4.2, -2.7][k - 3], f = x => CY + lev + 0.55 * Math.sin(x * 0.62 + k * 2.1) + 0.35 * Math.sin(x * 1.23 + k), xm = 16 * HD * 0.93; [-1, 1].forEach(sd => { const P = [], n = 40; for (let i = 0; i <= n; i++) { const x = sd * i / n * xm; P.push([x, Math.max(f(x), lowY(x, 0.95) + 0.02)]); } for (let i = n; i >= 0; i--) { const x = sd * i / n * xm; P.push([x, lowY(x, 0.95)]); } put(cd, P, ramp((k + 0.3) / 6.4, sd), { dz: 0.02, edge: 0.07 }); });
        const X = (HOLE[k] + 0.05) * 14; if (k === 3) for (let i = 0; i < 24; i++) { const x = (i + 0.2 + 0.6 * rnd()) / 24 * 2 * X - X; if (Math.abs(x) > 0.5) fir(cd, x, f(x) - 0.1, 1.3 + 1.1 * rnd(), sh(ramp(0.34, x), 0.8), dzr()); }
        if (k === 4) { [-5.6, -4.1, -2.4, 2.2, 3.8, 5.7].forEach((x, i) => house(cd, x, f(x) - 0.12, 0.95 + 0.25 * (i % 2), 0.85, ramp(0.86, x), ramp(0.3, x), 0.12)); for (let i = 0; i < 12; i++) { const x = (rnd() - 0.5) * 2 * X; if (Math.abs(x) > 0.6) tree(cd, x, f(x) - 0.15, 1.1 + 0.6 * rnd(), ramp(0.55, x), 0.05 + 0.05 * rnd()); } }
        if (k === 5) { for (let i = 0; i < 26; i++) { const x = (i + rnd()) / 26 * 2 * X - X; if (Math.abs(x) > 0.3) leaf(cd, x, f(x) - 0.1, 1.5708 + 0.05 * (rnd() - 0.5), 1.0 + 1.0 * rnd(), 0.34, ramp(0.62, x), dzr() * 0.5); } cloud(cd, -5.6, CY + 3.6, 4.6, [0.95, 0.62, 0.30], 0.1); cloud(cd, 5.8, CY + 4.7, 4.2, [0.95, 0.50, 0.50], 0.1); } } });
    const B = cds[6]; [-1, 1].forEach(sd => { const P = []; for (let i = 0; i <= 90; i++) P.push(HPT(sd * i / 90 * Math.PI, 0.96)); put(B, P, sd < 0 ? [0.86, 0.36, 0.055] : [0.80, 0.15, 0.24], { edge: 0.09, glow: 0 }); });
    [[7.4, [0.92, 0.36, 0.13], 0.02], [5.6, [0.96, 0.50, 0.22], 0.10], [3.9, [1, 0.74, 0.44], 0.24]].forEach(([r, c, g], i) => [-1, 1].forEach(sd => { const P = []; for (let j = 0; j <= 40; j++) { const a = j / 40 * Math.PI; P.push([sd * r * Math.sin(a), CY + 1.2 + r * Math.cos(a)]); } put(B, P, c, { dz: 0.08 + 0.12 * i, glow: g, edge: 0 }); })); }

  // ----- the country on the two pages: before the heart low at the fold and higher to the sides; behind it hills and mountains
  { const S = [[15.4, 0.35, 1.0, 0], [12.9, 0.45, 1.9, 1], [10.4, 0.55, 2.8, 2], [7.6, 0.6, 4.2, 3], [-7.4, 2.5, 6.6, 4], [-9.6, 4, 9.5, 5], [-12.2, 6, 12.5, 6], [-14.8, 8, 16, 7]];
    S.forEach(([z, h0, h1, k]) => { const back = k > 3, T = T_LAY + 0.25 + (back ? 0.9 + 0.32 * (k - 4) : 0.30 * (3 - k)), XM = PW - 0.6 - (back ? 0 : 0.4);
      const f = x => { const u = Math.min(1, Math.max(0, (Math.abs(x) - 2) / 19)), s = u * u * (3 - 2 * u); return h0 + h1 * s * (0.82 + 0.18 * Math.sin(x * 0.55 + k * 1.7)) + (k > 5 ? 1.7 * Math.abs(((x * 0.16 + k * 0.37) % 1 + 1) % 1 - 0.5) * 2 * s : 0.22 * Math.sin(x * 1.3 + k * 2.3) * (0.3 + s)); };
      const col = x => { const night = back ? 0.30 + 0.17 * (k - 4) : 0, b = x < 0 ? [0.34, 0.15, 0.030] : [0.33, 0.045, 0.10], bb = back ? sh(b, 0.9) : sh(b, 0.55 + 0.17 * k), nc = x < 0 ? [0.12, 0.10, 0.20] : [0.15, 0.075, 0.21]; return mix3(bb, sh(nc, 0.85 + 0.25 * (k - 4)), night); };
      [-1, 1].forEach(sd => { const cd = { cx: 0, z, T, dur: 1.1 + 0.05 * k }, P = [], n = k > 5 ? 90 : 60; for (let i = 0; i <= n; i++) { const x = sd * i / n * XM; P.push([x, YB + f(x)]); } P.push([sd * XM, YB], [0, YB]); put(cd, P, col(sd), { edge: 0.07 });
        const rx = a => sd * (a + (XM - a - 0.6) * rnd()), many = (n, a, g) => { for (let i = 0; i < n; i++) { const x = rx(a); g(x, YB + f(x) - 0.12); } }, br = x => x < 0 ? [0.92, 0.48, 0.06] : [0.90, 0.16, 0.30];
        if (k === 0) { many(60, 0.8, (x, y) => leaf(cd, x, y - 0.3, 1.5708 + (rnd() - 0.5) * 0.9, 0.9 + 0.9 * rnd(), 0.24, sh(col(x), 1.2 + 0.8 * rnd()), dzr())); many(9, 3, (x, y) => { put(cd, [[x - 0.03, y - 0.2], [x + 0.03, y - 0.2], [x + 0.03, y + 1.1], [x - 0.03, y + 1.1]], sh(col(x), 1.4), { dz: 0.3, edge: 0 }); flower(cd, x, y + 1.2, 0.55, 6, br(x), [1, 0.85, 0.5], 0.36); }); }
        if (k === 1) { many(15, 2.5, (x, y) => flower(cd, x, y + 0.35 + 0.4 * rnd(), 0.6 + 0.35 * rnd(), rnd() < 0.5 ? 5 : 7, rnd() < 0.35 ? [0.90, 0.74, 0.56] : br(x), [1, 0.8, 0.4], 0.1 + 0.2 * rnd())); many(34, 1.5, (x, y) => leaf(cd, x, y - 0.2, 1.5708 + (rnd() - 0.5) * 1.6, 1.1 + 0.8 * rnd(), 0.5, sh(col(x), 1.0 + 0.7 * rnd()), dzr() * 0.4)); }
        if (k === 2) { for (let i = 0; i < 5; i++) { const x = sd * (5.2 + i * 3.9 + rnd()); house(cd, x, YB + f(x) - 0.1, 1.5 + 0.5 * rnd(), 1.3 + 0.7 * rnd(), x < 0 ? [0.72, 0.44, 0.17] : [0.72, 0.30, 0.31], x < 0 ? [0.42, 0.12, 0.02] : [0.36, 0.03, 0.09], 0.1); } many(11, 3, (x, y) => tree(cd, x, y, 1.9 + 0.9 * rnd(), sh(col(x), 1.7), 0.02 + 0.06 * rnd())); }
        if (k === 3) { many(13, 3.4, (x, y) => tree(cd, x, y, 2.4 + 1.3 * rnd(), mix3(col(x), br(x), 0.25 + 0.4 * rnd()), dzr())); many(9, 3.4, (x, y) => fir(cd, x, y, 2.6 + 1.6 * rnd(), sh(col(x), 1.1), dzr())); }
        if (k === 4) many(24, 5, (x, y) => rnd() < 0.5 ? tree(cd, x, y, 1.8 + 1.4 * rnd(), sh(col(x), 1.5), dzr()) : fir(cd, x, y, 2.2 + 1.8 * rnd(), sh(col(x), 1.2), dzr()));
        if (k === 5) many(30, 6, (x, y) => fir(cd, x, y, 1.8 + 1.8 * rnd(), sh(col(x), 1.25), dzr() * 0.6)); }); }); }

  // ----- the branch she sits on; the small flowers and grasses that stand up beside his way
  { const cd = { cx: HER[0], z: HER[2] - 0.25, T: 2.7, dur: 1.0 }, x = HER[0], c = [0.24, 0.045, 0.075]; put(cd, [[x + 0.9, YB], [x + 1.4, YB], [x + 1.12, YB + 1.6], [x + 0.7, YB + 2.5], [x - 0.3, YB + 2.86], [x - 1.5, YB + 2.75], [x - 0.2, YB + 2.66], [x + 0.5, YB + 2.3], [x + 0.86, YB + 1.5]], c, { edge: 0.05 }); put(cd, [[x + 0.9, YB + 1.9], [x + 2.1, YB + 3.5], [x + 1.12, YB + 1.6]], c, { edge: 0.04 });
    [[1.0, 2.3, 0.6], [1.5, 2.8, 0.2], [1.9, 3.3, 1.0], [2.1, 3.5, 2.0], [0.3, 2.5, 5.2], [-0.9, 2.75, 2.3], [-1.5, 2.75, 3.2], [1.25, 1.2, 0.3], [1.0, 1.0, 2.6], [1.7, 3.0, 2.4]].forEach(([a, b, d]) => leaf(cd, x + a, YB + b, d, 0.75, 0.42, [0.62, 0.10, 0.19], 0.06 + 0.1 * rnd())); flower(cd, x + 2.1, YB + 3.55, 0.5, 6, [0.95, 0.40, 0.48], [1, 0.85, 0.5], 0.2); flower(cd, x + 0.75, YB + 1.95, 0.42, 5, [0.95, 0.40, 0.48], [1, 0.85, 0.5], 0.2);
    for (let i = 0; i < 74; i++) { const u = (i + 0.5) / 74, X = mix(-23.6, 1.0, u), zw = mix(HIS0[2], HIS1[2], (X - HIS0[0]) / (HIS1[0] - HIS0[0])), z = zw + (i % 2 ? 1 : -1) * (1.1 + 1.9 * rnd()) ; if (Math.abs(X) < 0.7 || z > PD - 0.6) continue; const c1 = { cx: X, z, T: passT(X) + 0.1 * rnd(), dur: 0.8 }, g = [0.46, 0.25, 0.045], h = 0.7 + 0.9 * rnd();
      for (let j = 0; j < 4; j++) leaf(c1, X, YB, 1.5708 + (j - 1.5) * 0.5, 0.7 + 0.5 * rnd(), 0.24, sh(g, 0.7 + 0.6 * rnd()), 0.03 * j); if (i % 3) { put(c1, [[X - 0.03, YB], [X + 0.03, YB], [X + 0.03, YB + h], [X - 0.03, YB + h]], sh(g, 0.8), { dz: 0.05, edge: 0 }); flower(c1, X, YB + h, 0.38 + 0.2 * rnd(), 5 + i % 3, i % 4 === 1 ? [0.92, 0.80, 0.60] : [0.95, 0.52, 0.07], [1, 0.8, 0.35], 0.1); } else fir(c1, X, YB, 1.5 + 0.8 * rnd(), [0.58, 0.32, 0.06], 0.1); } }

  // ----- what comes down from above on threads: stars and clouds of paper
  { const at = []; for (let k = 0; k < 9000 && at.length < 40; k++) { const x = (rnd() - 0.5) * 68, y = 1 + rnd() * 36, r = Math.hypot(x, y - 1); if (r > 37 || r < 20 + 2.5 * rnd() || (Math.abs(x) < 19 && y < 19.5) || at.some(p => Math.hypot(p[0] - x, p[1] - y) < 4.3)) continue; at.push([x, y]); }
    at.forEach(([x, y], i) => { const cd = { cx: x, z: -3 - 8 * rnd(), T: T_LAY + 3.2 + 2.4 * rnd(), dur: 1.6, hang: 1 }, g = x < 0; put(cd, [[x - 0.025, y], [x + 0.025, y], [x + 0.025, 60], [x - 0.025, 60]], [0.30, 0.26, 0.26], { edge: 0 }); if (i % 4 === 0) cloud(cd, x, y - 0.7, 4.6 + 2.2 * rnd(), g ? [0.62, 0.45, 0.30] : [0.60, 0.36, 0.40], 0.05, 0.05); else star(cd, x, y, 0.75 + 0.75 * rnd(), g ? [1, 0.60, 0.13] : [1, 0.34, 0.44]); }); }

  // the shadow each sheet of the heart throws on the one behind it: their outlines drawn small, one beside the other
  { const cv = document.createElement("canvas"); cv.width = 2048; cv.height = 1024; const g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 2048, 1024); g.fillStyle = "#fff";
    cells.forEach((ps, k) => { const ox = (k % 4) * 512, oy = (k >> 2) * 512; g.save(); g.beginPath(); g.rect(ox, oy, 512, 512); g.clip(); ps.forEach(P => { g.beginPath(); P.forEach((p, i) => g[i ? "lineTo" : "moveTo"](ox + (p[0] / 40 + 0.5) * 512, oy + (0.5 - (p[1] - 1) / 40) * 512)); g.closePath(); g.fill(); }); g.restore(); });
    const t = new THREE.CanvasTexture(cv); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; U.uSh.value = t; }
  { const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(VI), 1)); [["position", V, 3], ["aB", VB, 4], ["aH", VT, 2], ["aC", VC, 4]].forEach(([n, a, s]) => geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)));
    mesh(geo, `precision highp float; in vec3 position; in vec4 aB; in vec2 aH; in vec4 aC; ${MAT}${NOISE}out vec3 vW; out vec2 vP; out vec4 vC; flat out float vL; out float vUp; void main() { float s = (uS - aB.z) / aB.w; vec3 p = position; vC = aC; vL = aH.y; vP = vec2(aB.x + p.x, ${F(YB)} + p.y); vUp = p.y;
  if (s <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  // it stands up out of the page, goes a little too far and comes back; its two halves fold open at the same time
  float g = 1. - exp(-4.4 * s) * (cos(6.4 * s) + .69 * sin(6.4 * s));
  if (aH.x > .5) { float sw = .012 * sin(uT * .8 + aB.x * 1.7) * (60. - vP.y); vW = vec3(vP.x + sw, vP.y + (1. - g) * 46., aB.y + p.z); }
  else { float a = 1.5 * (1. - g), f = 1.25 * max(1. - g, 0.), k = smoothstep(0., .5, s * 2.2); vW = vec3(aB.x + p.x * cos(f), ${F(YB)} + p.y * k * max(cos(a), 0.), aB.y + p.z - p.y * k * sin(a) * .55 - abs(p.x) * sin(f) * .45); }
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      `precision highp float; in vec3 vW; in vec2 vP; in vec4 vC; flat in float vL; in float vUp; out vec4 o; ${NOISE}uniform sampler2D uSh;
float cov(float k, vec2 p) { vec2 q = vec2(p.x / 40. + .5, .5 - (p.y - 1.) / 40.); q = clamp(q, .002, .998); return texture(uSh, (vec2(mod(k, 4.), floor(k / 4.)) + q) * vec2(.25, .5)).r; }
void main() { vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (n.z < 0.) n = -n; float s = 1.;
  // a sheet throws its shadow only once it stands
  float up1 = sm5((uS - ${F(T_LAY + 1.7, 2)} - .34 * (7. - vL)) / .9);
  if (vL > .5) { float a = 0.; for (int i = 0; i < 8; i++) { float th = float(i) * 2.4 + .4, r = .16 + .085 * float(i); a += cov(vL - 1., vP + vec2(-.42, .62) + r * vec2(cos(th), sin(th))); } s = 1. - .70 * up1 * a / 8.; float b = 0.; if (vL > 1.5) { for (int i = 0; i < 4; i++) { float th = float(i) * 1.571 + .8; b += cov(vL - 2., vP + vec2(-.84, 1.24) + .9 * vec2(cos(th), sin(th))); } s *= 1. - .30 * up1 * b / 4.; } }
  float inH = step(-.5, vL), d = length(vP - vec2(0., ${F(CY + 1.2)})); vec3 c = vC.rgb * fib(vP * 1.7);
  float foot = mix(.45 + .55 * smoothstep(0., 2.2, vUp), 1., inH);
  vec3 col = c * (light(n) * s + .02) * foot + c * lamps(vW) * .55 + c * bookLight(vW) * (1. - inH) * .75 * foot;
  // the light inside the heart, strongest round its sun
  col += c * inH * uDay * s * (.05 + .30 * exp(-d * d * .016)) * (1. + .22 * uBeat) * vec3(1.05, .95, .85); col += c * vC.a * uDay * (.62 + .25 * uBeat);
  o = vec4(max(col, 0.) * uLight, 1.); }`); }

  // ----- a paper bird, folded: its nose at +x, its wings out to both sides (z). [x, y, z], [how far out on the wing, how light the paper is there]
  const BIRD = (() => { const P = [], Q = []; const tri = (a, b, c, k) => [a, b, c].forEach(q => { P.push(q[0], q[1], q[2]); Q.push(Math.max(0, Math.abs(q[2]) - 0.08), k); });
    [-1, 1].forEach(s => { const k = s > 0 ? 1 : 0.80; tri([1.0, 0, 0], [0.42, 0.10, 0], [0.30, 0, 0.17 * s], k * 1.05); tri([0.42, 0.10, 0], [-0.75, 0.04, 0], [0.30, 0, 0.17 * s], k * 0.92); tri([-0.75, 0.04, 0], [-0.25, 0, 0.13 * s], [0.30, 0, 0.17 * s], k * 0.84);
      tri([0.42, 0.04, 0.10 * s], [0.34, 0.04, 0.72 * s], [-0.22, 0.02, 0.10 * s], k * 1.08); tri([0.34, 0.04, 0.72 * s], [-0.10, 0.02, 0.66 * s], [-0.22, 0.02, 0.10 * s], k * 0.86); tri([0.34, 0.04, 0.72 * s], [-0.55, 0.02, 1.55 * s], [-0.10, 0.02, 0.66 * s], k);
      tri([-0.62, 0.03, 0], [-1.55, 0.0, 0.42 * s], [-0.82, 0.02, 0.02 * s], k * 0.95); }); return [P, Q]; })();
  const FLY = "vec3 fly(vec3 p, vec3 f, vec3 up, float w, float fl) { p.y += w * sin(fl) * .62; p.z *= 1. - .12 * abs(sin(fl)) * step(.01, w); vec3 r = normalize(cross(f, up)), u = cross(r, f); return f * p.x + u * p.y + r * p.z; }\n";
  const birdGeo = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BIRD[0]), 3)); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(BIRD[1]), 2)); return g; };
  // the two: uBP where each is and how big, uBF which way it flies and how its wings stand; w of the first forward tells how far they have turned their backs to the eye
  { const geo = birdGeo(); inst(geo, [["aI", [0, 1], 1]], 2);
    mesh(geo, `precision highp float; in vec3 position; in vec2 aQ; in float aI; ${MAT}${NOISE}uniform vec4 uBP[2]; uniform vec4 uBF[2]; ${FLY}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { int i = int(aI + .5); vec4 B = uBP[i], f = uBF[i]; float tw = sm5((uS - ${F(T_LAY + 0.5, 2)}) / 2.6); vec3 up = normalize(mix(vec3(0., .92, .38), vec3(0., .22, 1.), tw));
  vW = B.xyz + fly(position, normalize(f.xyz), up, aQ.x, f.w) * B.w; vN = up; vC = (i == 0 ? vec3(.95, .40, .03) : vec3(.85, .07, .20)) * aQ.y * mix(.62, 1., tw); vE = mix(.25, .10, tw) + .15 * uBeat; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }
  // white birds that fly round the heart, before it and behind it. [phase, how far out, height, speed]
  { const A = [], n = 22; for (let i = 0; i < n; i++) A.push(rnd() * 6.2832, 22 + 9 * rnd(), 2 + 20 * rnd() * (i % 2 ? 1 : 0.5), 0.16 + 0.10 * rnd()); const geo = birdGeo(); inst(geo, [["aA", A, 4]], n);
    mesh(geo, `precision highp float; in vec3 position; in vec2 aQ; in vec4 aA; ${MAT}${NOISE}${FLY}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float on = sm5((uS - ${F(T_LAY + 3.4, 2)} - aA.x * .3) / 1.4), a = aA.x + uT * aA.w; vec3 c = vec3(cos(a) * aA.y, aA.z - 4. + 2.2 * sin(a * 2. + aA.x * 5.) + (1. - on) * -14., sin(a) * 11.), f = normalize(vec3(-sin(a) * aA.y, 4.4 * cos(a * 2. + aA.x * 5.), cos(a) * 11.));
  vec3 up = normalize(vec3(-cos(a) * .3, .75, .75)); vW = c + fly(position, f, up, aQ.x, uT * 5. + aA.x * 9.) * .95 * on; vN = up; vC = mix(vec3(.95, .80, .56), vec3(.95, .68, .66), step(3.14, aA.x)) * aQ.y; vE = .25; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- snippets of coloured paper that drift down when the book has woken; the white hearts of the letters, that fly up from the two
  const HEART = (() => { const P = [], n = 22; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) P.push(0, 0, 0.12); P.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); return P; })();
  { const A = [], n = 170; for (let i = 0; i < n; i++) A.push((rnd() - 0.5) * 60, rnd(), -8 + 22 * rnd(), rnd()); const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, -0.32, 0, 0.5, -0.32, 0, 0.5, 0.32, 0, -0.5, -0.32, 0, 0.5, 0.32, 0, -0.5, 0.32, 0]), 3)); inst(geo, [["aA", A, 4]], n);
    mesh(geo, `precision highp float; in vec3 position; in vec4 aA; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float sd = aA.w, on = sm5((uS - ${F(T_LAY + 2.6, 2)} - sd * 2.) / 1.2), h = fract(aA.y - uT * (.030 + .025 * sd)), a = uT * (1. + 2. * sd) + sd * 40., b = uT * 1.3 + sd * 17.; vec3 p = position * (.22 + .22 * fract(sd * 7.)) * on * smoothstep(0., .04, h);
  p = vec3(p.x * cos(b) - p.y * sin(b), p.x * sin(b) + p.y * cos(b), 0.); vN = vec3(0., sin(a), cos(a)); p = vec3(p.x, p.y * cos(a), -p.y * sin(a)); vW = vec3(aA.x + 1.2 * sin(uT * .6 + sd * 30.), ${F(YB)} + 48. * h, aA.z) + p; vec3 g = mix(vec3(1., .52, .06), vec3(.95, .20, .32), smoothstep(-6., 6., aA.x)); vC = mix(g, vec3(.95, .85, .70), step(.7, fract(sd * 11.))); vE = .25; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }
  { const A = []; lets.forEach(l => A.push(l[0], l[1], l[2], rnd())); const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(HEART), 3)); inst(geo, [["aA", A, 4]], lets.length);
    mesh(geo, `precision highp float; in vec3 position; in vec4 aA; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float u = (uS - aA.z) / .9, e = sm5(u), tn = (1. - e) * 7.; vec3 p = position * .86 * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn));
  vW = mix(vec3(0., ${F(CY + 1.2)}, 7.), vec3(aA.xy, ${F(ZF + 1.3)}), e) + vec3(0., 2.4 * sin(3.1416 * e), 1.5 * sin(3.1416 * e)) + p; vN = normalize(vec3(position.xy * .5, 1.)); vC = vec3(1., .97, .92) * (position.x < 0. ? 1. : .86); vE = 1.0 + .25 * uBeat; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- small lamps: a string of them round the front of the heart
  const mot = []; for (let k = 0; k < 64; k++) { const p = HPT((k + 0.5) / 64 * 6.2832, 0.985); mot.push([p[0], p[1], T_LAY + 5.2 + 1.6 * Math.abs(((k + 0.5) / 64 * 2 + 1) % 2 - 1)]); }
  const NB = mot.length, bP = new Float32Array(NB * 4), bC = new Float32Array(NB * 3), bAttr = new THREE.InstancedBufferAttribute(bP, 4);
  mot.forEach((m, i) => bC.set(m[0] < 0 ? [1.5, 0.95, 0.34] : [1.5, 0.62, 0.70], i * 3));
  { const ic = new THREE.IcosahedronGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", ic.attributes.position); geo.setAttribute("aP", bAttr); geo.setAttribute("aC", new THREE.InstancedBufferAttribute(bC, 3)); geo.instanceCount = NB;
    mesh(geo, `precision highp float; in vec3 position; in vec4 aP; in vec3 aC; ${MAT}out vec3 vC; void main() { vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(aP.xyz + position * aP.w, 1.); }`, `precision highp float; in vec3 vC; out vec4 o; uniform float uLight; void main() { o = vec4(vC * uLight, 1.); }`); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, -1.5, 0], EL_END = 0.24;
  const CAM = [
    [0.0, 9, YB + 1, 0, 21, 20, -0.42, 0.86],
    [1.4, 2, YB + 3, 0, 24, 21, -0.30, 0.80],
    [2.9, -5, YB + 2.5, 8, 13, 11, -0.22, 0.62],
    [T_MEET - 2.2, -5, YB + 2.6, 11, 7.2, 7.2, -0.14, 0.48],
    [T_MEET, 2.7, YB + 2.9, 10, 4.6, 4.6, -0.06, 0.36],
    [T_LAY + 0.5, 2.6, YB + 3.2, 10, 5.2, 5.2, -0.04, 0.36],
    [T_LAY + 2.4, 0, YB + 8, 3, 16, 15, 0.10, 0.44],
    [T_LAY + 5.0, 0, -2, 0, 22, 20, 0.22, 0.34],
    [T_LIMB, FIN[0], FIN[1], 0, 21.5, 21.5, 0.05, 0.26],
    [T_LET + 1.7, 0, 3.2, 0, 19.5, 12, -0.10, 0.20],
    [T_STILL + 0.3, FIN[0], FIN[1], 0, 21, 21, -0.05, 0.22],
    [T_GLOW, FIN[0], FIN[1], 0, 21.5, 21.5, 0.0, 0.24],
  ];
  // where the two are, which way they fly, how their wings stand. He comes in one straight line; then both rise in a spiral into the heart and circle each other there
  function birds(t) {
    const e = hisE(t), w = sm((t - T_LAY - 0.5) / 4.2), ph = 0.9 * Math.max(0, t - T_LAY - 0.5) * sm((t - T_LAY - 0.5) / 2), R = mix((HER[0] - HIS1[0]) / 2, 2.35, w), mx = (HER[0] + HIS1[0]) / 2, my = HER[1], bob = 1 - sm((t - T_MEET + 1) / 1);
    const C = [mix(mx, 0, w), mix(my, CY + 1.2, w), mix(HER[2], 7.2, sm(w * 1.4))], up = sm((t - T_LAY - 0.5) / 0.9);
    const o = s => { const a = ph + (s < 0 ? Math.PI : 0); return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a), C[2], -Math.sin(a), Math.cos(a)]; }, h = o(-1), r = o(1);
    const p0 = t < T_LAY ? [mix(HIS0[0], HIS1[0], e), mix(HIS0[1], HIS1[1], e) + bob * 0.45 * Math.sin(t * 2.1), mix(HIS0[2], HIS1[2], e)] : h;
    return { h: p0, r, hf: [mix(1, h[3], up), mix(-0.05, h[4], up), mix(-0.18, 0, up)], rf: [mix(-0.96, r[3], up), mix(0.10, r[4], up), mix(0.28, 0, up)], hw: mix(t * 9, t * 5.5, up), rw: up > 0 ? t * 5.5 + 1.6 : 0.5 + 0.16 * Math.sin(t * 2), sz: mix(1, 1.55, w) };
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), g = birds(t + 0.15).h, fw = sm((t - T_GO - 0.5) / 1.6) * (1 - sm((t - T_MEET + 1.4) / 1.4));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], Math.max(-21, g[0] + 2.4), fw), mix(e[2], g[1] - 1.2, fw), mix(e[3], g[2] - 1, fw)], c = [0, 1, 2].map(i => mix(c0[i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.03 * Math.sin(t * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], EL_END, wide);
    camera.up.set(0, 1, 0);
    return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D, ap: 0.012, near: 2, wide, exp: 1.12, bloom: mix(0.13, 0.07, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const b = birds(t), met = Math.exp(-Math.pow((t - T_LAY) / 0.35, 2)), rose = sm((t - 2.6) / 0.8), dim = 1 - 0.72 * sm((t - T_LAY - 1) / 3), [B0, B1] = U.uBP.value, [F0, F1] = U.uBF.value;
    mot.forEach((m, i) => bP.set([m[0], m[1], ZF + 0.5, 0.15 * sm((t - m[2]) / 0.5) * (1 + 0.2 * beat)], i * 4)); bAttr.needsUpdate = true;
    B0.set(b.h[0], b.h[1], b.h[2], b.sz * sm((t - T_GO + 0.3) / 0.5)); B1.set(b.r[0], b.r[1], b.r[2], b.sz * 0.94 * rose); F0.set(b.hf[0], b.hf[1], b.hf[2], b.hw); F1.set(b.rf[0], b.rf[1], b.rf[2], b.rw);
    U.uG.value.set(b.h[0], b.h[1] + 0.2, b.h[2] + 0.6, (0.95 + 0.6 * met + 0.2 * beat) * dim * sm((t - T_GO) / 0.6)); U.uR.value.set(b.r[0], b.r[1] + 0.2, b.r[2] + 0.6, (0.95 + 0.06 * Math.sin(t * 4.3) + 0.6 * met + 0.2 * beat) * dim * rose);
    U.uDay.value = sm((t - T_LAY) / 3.6); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [1.0, 0.86, 0.66], last: null, n: nv, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV68(root, assets) {
  const glc = root.querySelector("#hv68-gl");
  const stage = makeStage(THREE, root.querySelector("#hv68-3d")), bok = makeBook(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, HOME = (TULP + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 55.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 56. - vI.z;
    vec3 rc = k < 1.5 ? vec3(0., 0., 1024.) : k < 5.5 ? vec3(1024. + mod(k - 2., 2.) * 512., floor((k - 2.) / 2.) * 512., 512.) : vec3(mod(k - 6., 8.) * 256., 1024. + floor((k - 6.) / 8.) * 256., 256.);
    vec2 uv = vec2(rc.x + (.5 + vQ.x * 0.47) * rc.z, 3072. - rc.y - (.5 - vQ.y * 0.47) * rc.z) / vec2(2048., 3072.);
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
      inst[k + 4] = i === HOME ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
      if (i === DEEP) b += out * (0.8 + 0.3 * Math.sin(clock * 0.49 + 48));
      if (i === SUNF) b += out * (0.8 + 0.3 * Math.sin(clock * 0.51 + 49));
      if (i === WING) b += out * (0.8 + 0.3 * Math.sin(clock * 0.47 + 50));
      if (i === RICE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 51));
      if (i === ISLE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.49 + 52));
      if (i === TULP) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 53));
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
    stage.draw(bok, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
