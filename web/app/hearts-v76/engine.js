import * as THREE from "three";
// /hearts-v76 "The Falls": the sixty-third bead holds a wide dry land at night; all its rivers have gone, and their beds run from the far mountains to one great empty gorge, and on its floor a rose light waits. A gold light comes down the driest bed of all, straight to her, over the edge and down. When he is with her light runs out from the two, through the cracks of the floor, up the cliffs and along every bed to the mountains, and the rivers come back: from all sides the water runs in, the land greening beside it, and falls into the gorge all round. The gorge fills, trees and cliffs flower, gold on his side and rose on hers, and white birds circle in the spray: the place all the rivers run to is a heart. Last small white hearts settle on the water: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeFalls). Every finished bead is a picture.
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
// ---------- the falls: a scene in three dimensions on the stage
// A wide dry land at night. All its rivers have gone; their beds run from the horizon to one great empty gorge, and on its floor a rose light waits. A gold light comes down the driest bed of all, straight to her, over the edge and down.
// When he is with her light runs from the two of them through the cracks of the floor, up the cliffs and out along every bed to the far mountains, and the rivers come back: from all sides the water runs in, the land greening beside it, and falls into the gorge all round.
// The gorge fills, the trees and the cliffs flower, gold on his side and rose on hers, birds circle in the spray: the place all the rivers run to is a heart. Last white hearts settle on the water: an M and an S.
function makeFalls(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; light runs out; the rivers start back; they reach the edge; the whole is seen; the letters; still; it glows
  const T_GO = 0.3, T_MEET = 8.0, T_WARM = 8.8, T_LINE = 10.0, T_RIV = 11.6, T_FALL = 15.4, T_LIMB = 21.6, T_LET = 22.4, T_LETD = 2.4, T_STILL = 25.8, T_GLOW = 27.0, T_BEAT = 28.5;
  // the edge of the gorge is a heart for an eye at RP that looks GP down: HK is its size there, HV where its point is. DEP: how deep the gorge is; RISE: how high the water comes; CZ: the middle that everything is measured round
  const GP = 0.62, RD = 144, RP = [0, RD * Math.sin(GP), RD * Math.cos(GP)], HK = 0.1955, HV = -0.108, DEP = 12, RISE = 2.3, CZ = 2, MZ = 1, FAR = 420, NA = 720, NR = 150, EA = 12, EB = Math.log(1 + FAR / EA);
  const HIS = [-1.45, -DEP + 1.7, MZ], HER = [1.45, -DEP + 1.6, MZ], TAU = 6.2831853;
  // the rivers: where each comes to the edge (the angle round the middle, nought in front), half its width there, half its width in the land
  const RIV = [[0, 1.7, 1.7], [0.62, 2.0, 1.1], [-0.62, 2.0, 1.1], [1.28, 3.2, 1.4], [-1.28, 3.2, 1.4], [1.88, 4.2, 1.5], [-1.88, 4.2, 1.5], [2.37, 4.7, 1.9], [-2.37, 4.7, 1.9], [2.84, 4.1, 1.8], [-2.84, 4.1, 1.8]];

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

  // uDay: how far the morning is; uLv: how high the water stands
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uWarm: { value: 0 }, uDay: { value: 0 }, uLv: { value: -DEP }, uLet: { value: 0 }, uFoc: { value: 100 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uPx: { value: 0.001 }, uAt: { value: null }, uNz: { value: null }, uTre: { value: null }, uRim: { value: null }, uMp: { value: null } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const VS = `precision highp float; precision highp sampler2D; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; vec4 pj(vec3 w) { return projectionMatrix * viewMatrix * vec4(w, 1.); }
bool off(vec3 w, float r) { vec4 c = pj(w); return c.w < -r || abs(c.x) > c.w + r * projectionMatrix[0][0] || abs(c.y) > c.w + r * projectionMatrix[1][1]; }
#define HIDE { gl_Position = vec4(2., 2., 2., 1.); return; }
`;
  // where a place is for the eye the edge is a heart for, in the heart's own measure (its point at nought, its shoulders near one)
  const RSC = `const vec3 RP = vec3(${RP.map(v => F(v)).join(",")}), RF = vec3(0., ${F(-Math.sin(GP), 6)}, ${F(-Math.cos(GP), 6)}), RU = vec3(0., ${F(Math.cos(GP), 6)}, ${F(-Math.sin(GP), 6)});
vec2 rsc(vec3 w) { vec3 p = w - RP; float f = max(dot(p, RF), 8.); return (vec2(p.x, dot(p, RU)) / f - vec2(0., ${F(HV)})) / ${F(HK)}; }
`;
  const NOISE = `uniform highp float uT; uniform float uS, uLight, uBeat, uWarm, uDay, uLv, uLet, uPx, uFoc; uniform vec4 uG, uR; uniform vec3 uCam;
${RSC}float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uniform highp sampler2D uNz, uRim, uMp;   // soft noise, painted once; the edge all round: how far off, how it slants, how much water falls there; the land: how far from water, its hollows, what the sun reaches
float vn(vec2 p) { return textureLod(uNz, p / 64., 0.).r; }
float fb(vec2 p) { return textureLod(uNz, p / 64., 0.).g; }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .56, .11), ROSE = vec3(1., .20, .40), SUN = vec3(-.280, .600, .750);
vec3 side(float x) { return mix(GOLD, ROSE, smoothstep(-2.5, 2.5, x)); }
vec4 rim(vec2 p) { return textureLod(uRim, vec2(atan(p.x, p.y - ${F(CZ)}) / ${F(TAU, 7)} + .5, .5), 0.); }
// how far a place is from the edge of the gorge, in the land
float eR(vec2 p) { vec4 a = rim(p); return (length(p - vec2(0., ${F(CZ)})) - a.x) * a.y; }
// when the light runs out along a bed, and when the water comes back to a place so far from the edge
float lin(float e) { return ${F(T_LINE)} + e / 70.; }
float arr(float e) { return ${F(T_RIV)} + (1. - min(e, 150.) / 150.) * ${F(T_FALL - T_RIV)}; }
// the sky at night, and in the morning: blue above, gold low on his side, rose on hers
vec3 air(vec3 d) { float y = max(d.y, 0.); vec3 n = mix(vec3(.030, .040, .075), vec3(.004, .009, .032), smoothstep(-.02, .45, y)); vec3 m = mix(side(d.x * 9.) * vec3(1.05, .95, .9) * .46 + vec3(.17, .14, .13), mix(vec3(.22, .33, .52), vec3(.05, .14, .36), smoothstep(.10, .55, y)), smoothstep(-.02, .22, y)); return mix(n, m, uDay); }
vec3 clouds(vec3 d, vec3 c) { float y = max(d.y, .0) + .06; vec2 q = d.xz / y; float a = fb(q * 1.5 + uT * .012), b = fb(q * 1.5 + uT * .012 + vec2(.5, -.8)), k = smoothstep(.46, .74, a) * smoothstep(-.02, .06, d.y); vec3 l = mix(vec3(.014, .020, .038), side(d.x * 7.) * .62 + vec3(.14, .10, .09), uDay) * (.65 + 2.2 * clamp(a - b + .12, 0., .5)); return mix(c, l, k * mix(.45, .85, uDay)); }
float dimL(vec3 w) { if (uLet < .01) return 1.; vec2 q = rsc(w); q = abs(vec2(abs(q.x) - .245, q.y - .565)); return 1. - .50 * uLet * smoothstep(.22, .10, max(q.x, q.y)); }
vec4 mistF(vec3 w) { vec3 v = w - uCam; float d = length(v); vec3 dd = v / d; float k = max(d - uFoc * .95, 0.) * mix(.0032, .0016, uDay); vec3 a = air(vec3(dd.x, .02, dd.z)); return vec4(mix(a, vec3(.20, .26, .38), .5 * uDay), 1. - exp(-k)); }
vec3 mist(vec3 c, vec3 w) { vec4 m = mistF(w); return mix(c, m.rgb, m.a); }
// what the sun reaches down in the gorge
float shG(vec3 w) { return w.y > -.3 ? 1. : smoothstep(1.4, -1.2, eR(w.xz - SUN.xz * (w.y / SUN.y))); }
// light on a thing that is at w and looks to n; sh: what the sun reaches
vec3 lit(vec3 w, vec3 n, float sh) { vec3 c = mix(vec3(.052, .070, .125) * (.55 + .45 * n.y) + vec3(.10, .125, .19) * max(dot(n, vec3(.48, .56, .67)), 0.), vec3(.150, .185, .270) * (.60 + .40 * n.y), uDay);
  c += mix(vec3(1., .84, .62), side(w.x * .16) + vec3(.16), .34) * sh * max(dot(n, SUN), 0.) * .92 * uDay;
  vec3 a = uG.xyz + vec3(0., .4, 0.) - w, b = uR.xyz + vec3(0., .4, 0.) - w; float la = dot(a, a), lb = dot(b, b); c += GOLD * uG.w * (.25 + .75 * max(dot(a, n), 0.) / sqrt(la + .01)) * 1.25 / (1. + la * .030) + ROSE * uR.w * (.25 + .75 * max(dot(b, n), 0.) / sqrt(lb + .01)) * 1.25 / (1. + lb * .030); return c; }
// cracks in dry ground: how near one is, which piece this is
vec2 vor(vec2 p) { vec2 i = floor(p), f = p - i, mr = vec2(0.), mg = vec2(0.); float m = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); float a = h21(i + g), b = fract(a * 57.3); vec2 r = g + .15 + .7 * vec2(a, b) - f; float d = dot(r, r); if (d < m) { m = d; mr = r; mg = i + g; } } float e = 9.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = vec2(float(x), float(y)); float a = h21(i + g), b = fract(a * 57.3); vec2 r = g + .15 + .7 * vec2(a, b) - f, q = r - mr; if (dot(q, q) > 1e-4) e = min(e, dot(.5 * (mr + r), normalize(q))); } return vec2(e, h21(mg + 3.)); }
`;
  const FS = `precision highp float; precision highp sampler2D; out vec4 o; ${NOISE}`;
  const mesh = (geo, vs, fs, opt) => { opt = opt || {}; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4000);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: opt.u ? Object.assign({}, U, opt.u) : U, side: THREE.DoubleSide, vertexShader: VS + vs, fragmentShader: FS + fs }, opt.blend ? { transparent: true, premultipliedAlpha: true, depthWrite: false } : {})));
    m.frustumCulled = false; m.renderOrder = opt.order || 0; root.add(m); return m; };
  const geoOf = (lists, idx, instd) => { const g = instd ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); lists.forEach(([n, a, s]) => g.setAttribute(n, a.isBufferAttribute ? a : new THREE.BufferAttribute(new Float32Array(a), s))); if (idx) g.setIndex(idx); return g; };
  const inst = (geo, lists, n) => { lists.forEach(([name, arr, sz]) => geo.setAttribute(name, arr.isBufferAttribute ? arr : new THREE.InstancedBufferAttribute(new Float32Array(arr), sz))); geo.instanceCount = n; };
  const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0];

  const nzPic = new THREE.WebGLRenderTarget(1024, 1024, { type: stage.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, stencilBuffer: false });
  const nzScene = new THREE.Scene(); { const m = new THREE.Mesh(geoOf([["position", QUAD, 3]]), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: {}, depthTest: false, depthWrite: false, vertexShader: "precision highp float; in vec3 position; out vec2 vP; void main() { vP = (position.xy * .5 + .5) * 64.; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `precision highp float; in vec2 vP; out vec4 o;
float h(vec2 p, float m) { p = mod(p, m); vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float v(vec2 p, float m) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i, m), h(i + vec2(1., 0.), m), f.x), mix(h(i + vec2(0., 1.), m), h(i + vec2(1., 1.), m), f.x), f.y); }
void main() { o = vec4(v(vP, 64.), (.5 * v(vP + 7., 64.) + .25 * v(vP * 2. + 3., 128.) + .125 * v(vP * 4. + 11., 256.) + .0625 * v(vP * 8. + 5., 512.)) * 1.04, 0., 1.); }` })); m.frustumCulled = false; nzScene.add(m); }
  // ----- small pictures, painted once: hanging blossom, a spray of blossom, leaves, twigs, grass, meadow flowers, a snow flower. Red is how light, green says stalk and leaf, blue says white or the heart of a flower
  const at = document.createElement("canvas"); at.width = 2048; at.height = 1024;
  { const g = at.getContext("2d"); g.lineCap = "round"; const C = (v, a, b) => "rgb(" + Math.round(255 * Math.min(1, Math.max(0, v))) + "," + Math.round(255 * a) + "," + Math.round(255 * b) + ")";
    const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * 512 + 4, Math.floor(i / 4) * 512 + 4, 504, 504); g.clip(); g.translate((i % 4) * 512 + 256, Math.floor(i / 4) * 512 + 256); f(); g.restore(); };
    const petal = (x, y, a, l, w, v, b) => { g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, C(v * 0.55, 0, b)); q.addColorStop(0.45, C(v * 0.86, 0, b)); q.addColorStop(1, C(v, 0, b)); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.3, -w, l * 0.95, -w * 0.9, l, -w * 0.12); g.lineTo(l * 0.93, 0); g.lineTo(l, w * 0.12); g.bezierCurveTo(l * 0.95, w * 0.9, l * 0.3, w, 0, 0); g.fill(); g.restore(); };
    const flower = (x, y, r, v, n, b, core) => { const a0 = rnd() * 6; for (let k = 0; k < n; k++) petal(x, y, a0 + k / n * 6.283, r * (0.92 + 0.16 * rnd()), r * 0.5, v * (0.86 + 0.2 * rnd()), b); g.fillStyle = C(core[0], core[1], core[2]); g.beginPath(); g.arc(x, y, r * 0.17, 0, 7); g.fill(); for (let k = 0; k < 7; k++) { const a = rnd() * 6.3; g.fillRect(x + Math.cos(a) * r * 0.32 - 1.5, y + Math.sin(a) * r * 0.32 - 1.5, 3, 3); } };
    const leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = C(v, 1, 0); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -w, l, 0); g.fill(); g.fillStyle = C(v * 0.72, 1, 0); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, w, l, 0); g.fill(); g.strokeStyle = C(v * 1.25, 1, 0); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); };
    const line = (x, y, X, Y, w, v, gr) => { g.strokeStyle = C(v, gr, 0); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); };
    cell(0, () => { line(0, -250, 6, 200, 5, 0.5, 1); for (let i = 0; i < 118; i++) { const s = i / 118, y = -222 + 440 * s, r = 96 * Math.pow(Math.sin(Math.PI * Math.pow(1 - s * 0.94, 0.62)), 0.7) * Math.sqrt(1 - s * 0.7), x = (rnd() * 2 - 1) * r, v = 0.62 + 0.30 * (1 - Math.abs(x) / (r + 1)) + 0.12 * rnd(), l = 30 - 13 * s; line(x * 0.2, y - 12, x, y, 2, 0.5, 1); petal(x, y, -1.57 + (rnd() - 0.5) * 1.1, l, l * 0.52, v, 0); petal(x, y, 1.57 + (rnd() - 0.5) * 0.9, l * 0.8, l * 0.36, v * 0.80, 0); petal(x, y - 2, -1.57, l * 0.42, l * 0.16, v, 0.75); } });
    cell(1, () => { const T = []; for (let k = 0; k < 7; k++) { const a = k * 0.897 + 0.4 * rnd(), L = 130 + 95 * rnd(); line(0, 0, Math.cos(a) * L, Math.sin(a) * L, 6, 0.3, 0.6); T.push([Math.cos(a) * L, Math.sin(a) * L, a]); leaf(Math.cos(a) * L * 0.7, Math.sin(a) * L * 0.7, a + (rnd() - 0.5) * 2, 88, 24, 0.55 + 0.4 * rnd()); } const Q = []; for (let i = 0; i < 74; i++) { const q = T[i % 7], s = 0.25 + 0.78 * rnd(), w = 58 * (1.1 - 0.7 * s); Q.push([q[0] * s + (rnd() - 0.5) * 2 * w, q[1] * s + (rnd() - 0.5) * 2 * w, rnd()]); } Q.sort((a, b) => a[2] - b[2]); Q.forEach((q, i) => flower(q[0], q[1], 24 + 12 * rnd(), 0.5 + 0.45 * i / 74 + 0.12 * rnd(), 5, 0, [0.95, 0, 1])); });
    cell(2, () => { for (let k = 0; k < 7; k++) { const a = -1.57 + (k - 3) * 0.62 + 0.2 * rnd(), L = 150 + 60 * rnd(); line(0, 190, Math.cos(a) * L, 190 + Math.sin(a) * L * 1.7, 5, 0.4, 1); for (let i = 1; i <= 7; i++) { const s = i / 7, x = Math.cos(a) * L * s, y = 190 + Math.sin(a) * L * 1.7 * s; leaf(x, y, a - 0.8, 74 - 22 * s, 19, 0.55 + 0.4 * rnd()); leaf(x, y, a + 0.8, 74 - 22 * s, 19, 0.55 + 0.4 * rnd()); } } });
    cell(3, () => { const br = (x, y, a, l, w) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; line(x, y, X, Y, w, 0.42 + 0.2 * rnd(), 0.0); g.strokeStyle = C(0.95, 0, 1); g.lineWidth = w * 0.4; g.beginPath(); g.moveTo(x, y - w * 0.4); g.lineTo(X, Y - w * 0.4); g.stroke(); if (l < 16) return; br(X, Y, a + 0.25 * (rnd() - 0.5), l * 0.86, w * 0.78); if (rnd() < 0.9) br(X, Y, a + 0.55 + 0.3 * rnd(), l * 0.66, w * 0.6); if (rnd() < 0.9) br(X, Y, a - 0.55 - 0.3 * rnd(), l * 0.66, w * 0.6); }; br(0, 246, -1.57, 82, 11); });
    cell(4, () => { for (let i = 0; i < 90; i++) { const x = (rnd() - 0.5) * 330, h = 180 + 270 * rnd() * (1 - Math.abs(x) / 260), b = (rnd() - 0.5) * 150 + x * 0.35, v = 0.45 + 0.5 * rnd(); g.fillStyle = C(v, 1, 0); g.beginPath(); g.moveTo(x - 6, 252); g.quadraticCurveTo(x + b * 0.1, 252 - h * 0.6, x + b, 252 - h); g.quadraticCurveTo(x + b * 0.1 + 9, 252 - h * 0.6, x + 6, 252); g.fill(); } });
    cell(5, () => { const P = []; for (let i = 0; i < 17; i++) P.push([(rnd() - 0.5) * 400, -190 + 330 * rnd()]); P.sort((a, b) => a[1] - b[1]); P.forEach(p => { g.strokeStyle = C(0.5, 1, 0); g.lineWidth = 5; g.beginPath(); g.moveTo(p[0] * 0.5, 252); g.quadraticCurveTo(p[0] * 0.6, 100, p[0], p[1]); g.stroke(); leaf(p[0] * 0.6, 200, -1.57 + p[0] * 0.004, 110, 14, 0.6 + 0.3 * rnd()); }); P.forEach((p, i) => flower(p[0], p[1], 40 + 12 * rnd(), 0.8 + 0.2 * rnd(), i % 3 ? 5 : 8, i % 3 ? 0 : 0.9, [1, 0, i % 3 ? 1 : 0.4])); });
    cell(6, () => { for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, a = -1.57 + u * 1.15; leaf(0, 246, a, 250 + 190 * (1 - Math.abs(u)) * (0.7 + 0.3 * rnd()), 62 - 14 * Math.abs(u), 0.5 + 0.45 * rnd()); } });
    cell(7, () => { for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, r = 170 * Math.sqrt(rnd()), x = Math.cos(a) * r, y = Math.sin(a) * r; leaf(x, y, a + (rnd() - 0.5) * 2, 92, 26, 0.45 + 0.5 * rnd()); } for (let i = 0; i < 8; i++) { const a = i * 0.785 + rnd() * 0.5, r = 60 + 95 * rnd(), x = Math.cos(a) * r, y = Math.sin(a) * r, R = 30 + 9 * rnd(), q = g.createRadialGradient(x - R * 0.35, y - R * 0.4, 2, x, y, R); q.addColorStop(0, C(1, 0, 0.55)); q.addColorStop(0.35, C(0.95, 0, 0)); q.addColorStop(1, C(0.55, 0, 0)); g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); if (i % 2) leaf(x, y - R, a, 80, 24, 0.9); } }); }
  const atTex = new THREE.CanvasTexture(at); atTex.premultiplyAlpha = true; atTex.colorSpace = THREE.NoColorSpace; atTex.generateMipmaps = true; atTex.minFilter = THREE.LinearMipmapLinearFilter; atTex.anisotropy = 4; U.uAt.value = atTex;
  // reads one of them; q: 0..1 inside it; w: how wide the piece is in the world, d how far off
  const SPR = `uniform sampler2D uAt;
vec4 spr4(float i, vec2 q) { vec2 b = vec2(mod(i, 4.), floor(i / 4.)); vec2 uv = (b + vec2(q.x, 1. - q.y) * .984 + .008) / vec2(4., 2.); vec4 t = texture(uAt, vec2(uv.x, 1. - uv.y)); return vec4(t.rgb / max(t.a, .02), t.a); }
`;

  // ----- the edge of the gorge, all round: a heart for the eye at RP, with the small bays and noses that water makes
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  const hrtJ = (x, y) => { x = Math.abs(x); if (x + y > 1) return Math.hypot(x - 0.25, y - 0.75) - 0.353553; const k = 0.5 * Math.max(x + y, 0); return Math.sqrt(Math.min(x * x + (y - 1) * (y - 1), (x - k) * (x - k) + (y - k) * (y - k))) * Math.sign(x - y); };
  const rscJ = (x, y, z) => { const a = y - RP[1], b = z - RP[2], f = -a * Math.sin(GP) - b * Math.cos(GP); return f < 8 ? [9, 9] : [x / f / HK, ((a * Math.cos(GP) - b * Math.sin(GP)) / f - HV) / HK]; };
  const NE = 1024, RR = new Float32Array(NE), RK = new Float32Array(NE);
  for (let j = 0; j < NE; j++) { const th = ((j + 0.5) / NE - 0.5) * TAU, s = Math.sin(th), c = Math.cos(th); let a = 1, b = 90; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (hrtJ(...rscJ(s * m, 0, CZ + c * m)) < 0) a = m; else b = m; } const q = Math.min(1, Math.min(Math.abs(th), Math.PI - Math.abs(th)) * 4); RR[j] = a + q * (0.95 * (n2(a * s * 0.45 + 50, a * c * 0.45 + 50) - 0.5) + 0.5 * (n2(a * s * 1.4 + 90, a * c * 1.4 + 90) - 0.5)); }
  for (let j = 0; j < NE; j++) { const d = (RR[(j + 2) % NE] - RR[(j + NE - 2) % NE]) / (4 * TAU / NE); RK[j] = Math.max(0.45, RR[j] / Math.hypot(RR[j], d)); }
  const rimAt = (Q, th) => { const x = ((th / TAU + 0.5) % 1 + 1) % 1 * NE - 0.5, i = Math.floor(x), u = x - i; return mix(Q[(i + NE) % NE], Q[(i + 1) % NE], u); };
  // how much water falls at a place of the edge: over nought where it does
  const fallJ = (th, r) => { let b = -9; RIV.forEach(q => { let a = th - q[0]; a -= TAU * Math.round(a / TAU); b = Math.max(b, q[1] - Math.abs(a) * r); }); return b; };
  { const D = new Uint16Array(NE * 4), H = THREE.DataUtils.toHalfFloat; for (let j = 0; j < NE; j++) { const th = ((j + 0.5) / NE - 0.5) * TAU; D[j * 4] = H(RR[j]); D[j * 4 + 1] = H(RK[j]); D[j * 4 + 2] = H(fallJ(th, RR[j])); } const t = new THREE.DataTexture(D, NE, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; U.uRim.value = t; }
  const mnd = (i, r, e) => { const t = Math.min(1, Math.max(0, e / 26)); return (0.13 * Math.sin(r * 0.043 + i * 1.7 + 1) + 0.055 * Math.sin(r * 0.105 + i * 2.9)) * t * t * (3 - 2 * t) * (i ? 1 : 0.42); };

  // ----- the land, laid in rings round the gorge: how high it is and where its rivers run, worked out once by the graphics chip
  const LANDF = `${RSC}uniform highp sampler2D uRim;
const float RT[11] = float[11](${RIV.map(q => F(q[0])).join(",")}), W0[11] = float[11](${RIV.map(q => F(q[1])).join(",")}), W1[11] = float[11](${RIV.map(q => F(q[2])).join(",")});
float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 gr(vec2 i) { float a = 6.2831853 * hh(i); return vec2(cos(a), sin(a)); }
float gn(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); return 1.5 * mix(mix(dot(gr(i), f), dot(gr(i + vec2(1., 0.)), f - vec2(1., 0.)), u.x), mix(dot(gr(i + vec2(0., 1.)), f - vec2(0., 1.)), dot(gr(i + vec2(1.)), f - vec2(1.)), u.x), u.y); }
float peaks(vec2 p) { vec2 q = p * .0125; q += .38 * vec2(gn(q * 1.3 + 3.), gn(q * 1.3 + 17.)); float a = .5, s = 0., w = 1.; for (int i = 0; i < 7; i++) { float n = 1. - abs(gn(q)); n *= n; s += a * n * w; w = clamp(n * 1.7, 0., 1.); q = mat2(.8, .6, -.6, .8) * q * 2.03 + 5.3; a *= .5; } return s; }
float river(float th, float r, float e) { float b = 1e3; for (int i = 0; i < 11; i++) { float k = float(i), m = (.13 * sin(r * .043 + k * 1.7 + 1.) + .055 * sin(r * .105 + k * 2.9)) * smoothstep(0., 26., e) * (i == 0 ? .42 : 1.); float a = th - RT[i] - m; a -= 6.2831853 * round(a / 6.2831853); b = min(b, abs(a) * r - mix(W0[i], W1[i], smoothstep(0., 15., e))); } return b; }
float ringE(float k) { return ${F(EA)} * (exp(k * ${F(EB, 6)}) - 1.); }
vec2 place(float u, float e) { float th = (u - .5) * 6.2831853; return vec2(0., ${F(CZ)}) + vec2(sin(th), cos(th)) * (textureLod(uRim, vec2(u, .5), 0.).x + e); }
vec2 land(float u, float e) { float th = (u - .5) * 6.2831853, r = textureLod(uRim, vec2(u, .5), 0.).x + e; vec2 p = place(u, e); float d = river(th, r, e), front = smoothstep(-5., 25., p.y);
  float h = .30 * gn(p * .30) * smoothstep(0., 4., e) + 1.5 * gn(p * .050) * smoothstep(2., 20., e) + .8 * smoothstep(1., 9., d) * smoothstep(1., 8., e);
  float q = gn(p * .019 + 7.) + .22 * gn(p * .066) + .06 * gn(p * .25), m = smoothstep(13., 30., e) * smoothstep(3., 13., d) * mix(1., .55 * smoothstep(16., 34., abs(p.x)), front); // table mountains, two steps high
  h += m * (smoothstep(.10, .17, q) * (6.5 + 1.2 * gn(p * .11)) + smoothstep(.33, .39, q) * (6. + 1.2 * gn(p * .13 + 5.)));
  h += smoothstep(95., 260., r) * smoothstep(70., -50., p.y) * (74. * peaks(p)) * smoothstep(0., 30., d + 10.);
  h -= 1.0 * smoothstep(1.7, -1.2, d) * smoothstep(-1., 3., e); h -= .45 * pow(1. - min(e / 1.4, 1.), 2.); return vec2(h, d); }
`;
  const R = stage.renderer, fl = !!stage.gl.getExtension("EXT_color_buffer_float"), old = R.getRenderTarget();
  const rtOf = (w, h, type, filter) => new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, wrapS: THREE.RepeatWrapping, generateMipmaps: false, depthBuffer: false, stencilBuffer: false });
  const paint = (rt, body, u) => { const s = new THREE.Scene(), m = new THREE.Mesh(geoOf([["position", QUAD, 3]]), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: Object.assign({ uRim: U.uRim }, u || {}), depthTest: false, depthWrite: false, vertexShader: "precision highp float; in vec3 position; out vec2 vP; void main() { vP = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `precision highp float; precision highp sampler2D; in vec2 vP; out vec4 o;\n${LANDF}${body}` })); m.frustumCulled = false; s.add(m); R.setRenderTarget(rt); R.render(s, new THREE.Camera()); m.geometry.dispose(); m.material.dispose(); };
  R.setScissorTest(false); R.setRenderTarget(nzPic); R.render(nzScene, new THREE.Camera()); U.uNz.value = nzPic.texture;
  // the rings' own heights, read back once: trees and flowers stand on them
  const HTYPE = fl ? THREE.FloatType : THREE.HalfFloatType, hNet = rtOf(NA + 1, NR + 1, HTYPE, THREE.NearestFilter); paint(hNet, `void main() { vec2 c = floor(gl_FragCoord.xy); o = vec4(land(c.x / ${F(NA)}, ringE(c.y / ${F(NR)})), 0., 1.); }`);
  const HN = (NA + 1) * (NR + 1), HB = fl ? new Float32Array(HN * 4) : new Uint16Array(HN * 4); R.readRenderTargetPixels(hNet, 0, 0, NA + 1, NR + 1, HB); const HV4 = fl ? HB : Float32Array.from(HB, v => THREE.DataUtils.fromHalfFloat(v)); hNet.dispose();
  const polar = (x, z) => { const th = Math.atan2(x, z - CZ); return [th, Math.hypot(x, z - CZ) - rimAt(RR, th)]; };
  const at4 = (th, e, k) => { const a = Math.min(NA - 0.001, Math.max(0, (th / TAU + 0.5) * NA)), b = Math.min(NR - 0.001, Math.max(0, Math.log(1 + Math.max(0, e) / EA) / EB * NR)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, q = (m, n) => HV4[(n * (NA + 1) + m) * 4 + k]; return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); };
  const hy = (x, z) => { const [th, e] = polar(x, z); return e < 0 ? -DEP : at4(th, e, 0); };
  const htR = rtOf(1024, 768, THREE.HalfFloatType, THREE.LinearFilter); paint(htR, "void main() { o = vec4(land(vP.x, ringE(vP.y)), 0., 1.); }");
  const mpR = rtOf(1024, 768, THREE.HalfFloatType, THREE.LinearFilter); paint(mpR, `uniform sampler2D uHt; float hl(vec2 p) { vec2 q = p - vec2(0., ${F(CZ)}); float u = atan(q.x, q.y) / 6.2831853 + .5, e = length(q) - textureLod(uRim, vec2(u, .5), 0.).x; return e < 0. ? -12. : textureLod(uHt, vec2(u, log(1. + e / ${F(EA)}) / ${F(EB, 6)}), 0.).r; }
void main() { float e = ringE(vP.y); vec2 p = place(vP.x, e), a = textureLod(uHt, vP, 0.).rg; float av = 0.; for (int i = 0; i < 10; i++) { float t = float(i) * .6283; av += max(hl(p + vec2(cos(t), sin(t)) * (i % 2 == 0 ? 2. : 5.)), -1.); } float cav = clamp(.5 + (av * .1 - a.x) * .22, 0., 1.);
  vec3 S = vec3(-.280, .600, .750); float sh = 1., t = .8; for (int i = 0; i < 44; i++) { float g = a.x + .30 + S.y * t - hl(p + S.xz * t); sh = min(sh, .5 + 7. * g / t); t *= 1.10; if (sh < 0.) break; } o = vec4(a.y, cav, clamp(sh, 0., 1.), a.x); }`, { uHt: { value: htR.texture } }); U.uMp.value = mpR.texture;
  R.setRenderTarget(old); htR.dispose();

  // ----- his way: down the dry bed, over the edge, to the floor; the pace he goes at
  const bed = r => { const e = r - RR[NE / 2], a = mnd(0, r, e); return [r * Math.sin(a), 0, CZ + r * Math.cos(a)]; };
  const WAY = [238, 200, 164, 128, 94, 62, 36].map(r => { const p = bed(r); return [p[0], hy(p[0], p[2]) + 2.1, p[2]]; }).concat([[0.1, 1.9, 24], [0.1, -4.2, 13.5], HIS]);
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.2, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayP = e => { const n = WAY.length - 1, x = Math.min(0.99999, Math.max(0, e)) * n, i = Math.floor(x), u = x - i, a = WAY[Math.max(0, i - 1)], b = WAY[i], c = WAY[i + 1], d = WAY[Math.min(n, i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };

  // ----- the land's rings
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(e => e / l); };
  { const P = new Float32Array(HN * 3), N = new Float32Array(HN * 3), K = new Float32Array(HN * 2), W = NA + 1; for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const n = j * W + i, th = (i / NA - 0.5) * TAU, r = rimAt(RR, th) + EA * (Math.exp(j / NR * EB) - 1); P[n * 3] = Math.sin(th) * r; P[n * 3 + 1] = HV4[n * 4]; P[n * 3 + 2] = CZ + Math.cos(th) * r; K[n * 2] = i / NA; K[n * 2 + 1] = j / NR; }
    const at = (i, j) => { const n = (j * W + (i + NA) % NA) * 3; return [P[n], P[n + 1], P[n + 2]]; }; for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const a = at(i - 1, j), b = at(i + 1 > NA ? 1 : i + 1, j), c = at(i, Math.max(0, j - 1)), d = at(i, Math.min(NR, j + 1)); let m = unit(crs([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]])); if (m[1] < 0) m = m.map(e => -e); N.set(m, (j * W + i) * 3); }
    const pa = new THREE.BufferAttribute(P, 3), na = new THREE.BufferAttribute(N, 3), ka = new THREE.BufferAttribute(K, 2); let mat = null; const TA = 45, TR = 30;
    for (let tj = 0; tj < NR / TR; tj++) for (let ti = 0; ti < NA / TA; ti++) { const J = []; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let j = tj * TR; j < tj * TR + TR; j++) for (let i = ti * TA; i < ti * TA + TA; i++) { const n = j * W + i; J.push(n, n + 1, n + W + 1, n, n + W + 1, n + W); } for (let j = tj * TR; j <= tj * TR + TR; j += 5) for (let i = ti * TA; i <= ti * TA + TA; i += 5) for (let k = 0; k < 3; k++) { const v = P[(j * W + i) * 3 + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
      const g = geoOf([["position", pa, 3], ["aN", na, 3], ["aK", ka, 2]], J); const sp = new THREE.Sphere(new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 4);
      if (!mat) { const m = mesh(g, `in vec3 position; in vec3 aN; in vec2 aK; out vec3 vW; out vec3 vN; out vec2 vK; void main() { vW = position; vN = aN; vK = aK; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec2 vK; void main() { vec2 p = vW.xz; vec4 a = texture(uMp, vK); float D = length(uCam - vW), nr = smoothstep(190., 70., D), e = ${F(EA)} * (exp(vK.y * ${F(EB, 6)}) - 1.), far = smoothstep(80., 160., e); vec3 V = (uCam - vW) / D, n = normalize(vN);
  float n1 = vn(p * .9), n2 = fb(p * .30), n3 = vn(p * 3.7), d = a.r + .55 * (n1 - .5); vec2 dd = vec2(vn(p * 1.7) - vn(p * 1.7 + vec2(.3, 0.)), vn(p * 1.7 + 9.) - vn(p * 1.7 + vec2(9., 9.3))); vec3 nd = normalize(n + vec3(dd.x, 0., dd.y) * (.30 + .6 * nr));
  float ar = arr(e), g = sm5((uS - ar - .25 - clamp(d, 0., 34.) * .050 - .9 * n2) / 1.5), steep = smoothstep(.66, .84, n.y + .15 * (n1 - .5));
  // dry: dust, layered rock where it is steep, pale stones in the beds, dead tufts
  vec3 c = vec3(0.), rock = c; if (g < .995 || steep < .995) { float st = vn(vec2(vW.y * 1.7 + n2 * 2.5, n1 * 2.)); rock = mix(vec3(.170, .095, .070), vec3(.400, .260, .180), st) * (.75 + .5 * n3); }
  if (g < .995) { vec3 dust = mix(vec3(.165, .115, .085), vec3(.375, .275, .200), n2 * .85 + .35 * (n3 - .35)); c = mix(rock, dust, steep);
  if (d < .5) { vec2 sq = p * 1.6, si = floor(sq); float sr = h21(si), stone = smoothstep(.42, .26, length(fract(sq) - .5 - .16 * vec2(cos(sr * 40.), sin(sr * 40.))) / (.45 + .55 * fract(sr * 7.))); c = mix(c, vec3(.42, .37, .32) * (.55 + .6 * fract(sr * 13.)), stone * step(.35, sr) * smoothstep(.5, -.5, d) * .8); } else c = mix(c, c * vec3(.55, .60, .5), smoothstep(.62, .80, vn(p * 2.3 + 11.)) * steep * .6); }
  // green: grass, moss on the ledges, and flowers, thick by the edge and by the water, gold on his side and rose on hers
  if (g > .005) { vec3 gs = mix(vec3(.028, .085, .014), vec3(.130, .220, .040), n2 * .85 + .35 * (n3 - .3)); float rich = max(smoothstep(24., 0., e), .75 * smoothstep(9., .5, d)); gs = mix(gs, gs * vec3(1.5, 1.05, .8), .5 * smoothstep(.5, .75, fb(p * .11 + 9.)));
  vec2 fq = p * 3.3 + 1.2 * n1, fi = floor(fq); float fr = h21(fi), den = (.03 + .55 * rich * smoothstep(.35, .62, fb(p * .7 + 13.)) + .40 * smoothstep(.54, .72, fb(p * .10 + 40.)) * smoothstep(.4, .6, n1)) * steep; float dt = smoothstep(.46, .18, length(fract(fq) - .5 - .2 * vec2(cos(fr * 40.), sin(fr * 40.)))); vec3 fc = mix(side((p.x + (fr - .5) * 7.) * .5), vec3(1., .9, .8), step(.9, fract(fr * 13.)) * .7); vec3 lv = mix(mix(rock * vec3(.62, .72, .52), gs, .35 * smoothstep(.45, .7, n1)), gs, steep); lv *= mix(1., .62 + .5 * vn(p * .55 + 50.), rich); lv = mix(lv, mix(fc, fc * fc, .5) * .62, step(fr, den) * dt * (1. - .6 * far)); lv = mix(lv, side(p.x * .3) * vec3(.30, .26, .24) + gs * .4, .42 * rich * steep * smoothstep(.35, .65, fb(p * .5 + 3.)));
  c = mix(c, lv, g); } float snow = far * smoothstep(26., 40., vW.y + 12. * (n2 - .5)) * smoothstep(.45, .65, n.y); c = mix(c, vec3(.74, .79, .87), snow); c *= mix(1.08, .60, a.g);
  vec3 r = c * lit(vW, nd, a.b);
  // the light that runs out along the beds; the water that comes back
  vec3 hue = side(p.x * .6 + (n1 - .5)); float la = uS - lin(e), glo = (exp(-la * la * 5.) * 1.5 + .85 * step(0., la) * exp(-la * .32)) * (1. - uDay) * smoothstep(.9, -.6, d); if (glo > .004) { float gs2 = vn(vec2(vK.x * 1500., e * .30 - uT * 2.6)), gs3 = vn(vec2(vK.x * 3300., e * .8 - uT * 5.)); r += hue * glo * (.10 + 1.5 * pow(.5 * gs2 + .5 * gs3, 2.6)) * smoothstep(230., 150., e); }
  float wa = uS - ar + .25 * (n3 - .5), isl = 2.6 * max(vn(p * .75 + 31.) - .60, 0.) * smoothstep(15., 6., e) * 2.2, wet = smoothstep(.16, -.16, d + isl) * smoothstep(0., .22, wa);
  if (wet > .01) { float fl = vn(vec2(vK.x * 900., e * .42 + uT * 1.9)), f2 = vn(vec2(vK.x * 2300., e * 1.1 + uT * 3.6)); vec2 wn = vec2(vn(p * 1.5 + uT * .8) - .5, vn(p * 1.5 + 17. - uT * .7) - .5) * .20; vec3 wnn = normalize(vec3(wn.x, 1., wn.y)), rd = reflect(-V, wnn); rd.y = abs(rd.y); float frs = .06 + .94 * pow(1. - max(dot(wnn, V), 0.), 4.);
    vec3 w = mix(vec3(.012, .085, .105), vec3(.050, .200, .195), .5 * smoothstep(-1.6, -.1, d) + .4 * fl) * (.16 + .84 * uDay) * (.55 + .45 * a.b); w = mix(w, air(rd) * 1.15, clamp(frs * 1.5 + .12, 0., .8)); float fo = smoothstep(.62, .95, fl * .55 + f2 * .5 + .26 * exp(-e * .30) + .10 * smoothstep(-.7, 0., d)); w = mix(w, vec3(.66, .74, .78) * (lit(vW, vec3(0., 1., 0.), a.b)), fo * .75); w += side(p.x) * pow(max(dot(rd, SUN), 0.), 40.) * .5 * uDay; w += hue * exp(-max(wa, 0.) * 2.2) * 1.2 + hue * .07 * uBeat; r = mix(r, w, wet); }
  // the front of the green glows as it passes
  float fw = (uS - ar - .25 - clamp(d, 0., 34.) * .050 - .9 * n2) / 1.5; r += side(p.x * .4) * exp(-pow((fw - .22) * 5., 2.)) * .13 * steep * smoothstep(150., 60., e);
  o = vec4(mist(r, vW) * uLight, 1.); }`, { order: 1 }); mat = m.material; root.remove(m); }
      g.boundingSphere = sp; const m = new THREE.Mesh(g, mat); m.renderOrder = 1; root.add(m); } }

  // ----- the cliffs
  const CR = 26, cliffR = (th, r, y) => { const arc = th * r, t = -y / DEP; return 0.15 + 1.0 * Math.pow(n2(arc * 0.75 + 200, y * 0.16 + 40), 1.5) * Math.min(1, t * 5) + 0.42 * n2(arc * 2.1 + 300, y * 0.7 + 60) * Math.min(1, t * 6) + 1.5 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2) * (0.5 + n2(arc * 0.5 + 400, 3)); };
  { const P = [], K = [], I = []; for (let i = 0; i <= NA; i++) { const th = (i / NA - 0.5) * TAU, r = rimAt(RR, th), h0 = HV4[(i % NA) * 4], arc = th * 30, f = fallJ(th, r); for (let j = 0; j <= CR; j++) { const y = mix(h0, -DEP - 0.4, j / CR), q = r - (j ? cliffR(th, 30, y) : 0); P.push(Math.sin(th) * q, y, CZ + Math.cos(th) * q); K.push(arc, y, f); if (i < NA && j < CR) { const n = i * (CR + 1) + j; I.push(n, n + 1, n + CR + 2, n, n + CR + 2, n + CR + 1); } } }
    const g = geoOf([["position", P, 3], ["aK", K, 3]], I); g.computeVertexNormals(); const na = g.attributes.normal; for (let j = 0; j <= CR; j++) for (let k = 0; k < 3; k++) { const a = j * 3 + k, b = (NA * (CR + 1) + j) * 3 + k, m = (na.array[a] + na.array[b]) / 2; na.array[a] = na.array[b] = m; } { let s = 0; for (let i = 0; i < na.count; i += 7) s += na.array[i * 3] * P[i * 3] + na.array[i * 3 + 2] * (P[i * 3 + 2] - CZ); if (s > 0) for (let i = 0; i < na.array.length; i++) na.array[i] *= -1; }
    mesh(g, `in vec3 position; in vec3 normal; in vec3 aK; out vec3 vW; out vec3 vN; out vec3 vK; void main() { vW = position; vN = normal; vK = aK; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec3 vK; void main() { vec3 n = normalize(vN); float y = vW.y, ar = vK.x; if (y < uLv - .4 && uLv > ${F(-DEP + 0.1)}) { o = vec4(0., .03, .04, 1.); return; } float n1 = vn(vec2(ar * 1.1, y * 1.1)), n2 = fb(vec2(ar * .5, y * .5)), n3 = vn(vec2(ar * 4.5, y * 3.5)), cr = vn(vec2(ar * 2.3, y * .28 + 7.));
  vec3 t = normalize(vec3(n.z, 0., -n.x)); n = normalize(n + t * (vn(vec2(ar * 3., y * .9)) - vn(vec2(ar * 3. + .5, y * .9))) * 1.0 + vec3(0., 1., 0.) * (vn(vec2(ar * 1.2, y * 3.)) - vn(vec2(ar * 1.2, y * 3. + .5))) * .8);
  float st = vn(vec2(y * 2.1 + n2 * 1.6, ar * .05 + 3.)); vec3 c = mix(vec3(.135, .080, .062), vec3(.370, .235, .165), st * .8 + .3 * (n3 - .3)) * (.62 + .62 * smoothstep(.22, .55, cr));
  float g = sm5((uS - ${F(T_FALL + 0.3)} + y * .13 - 1.3 * n1) / 1.7), wet = smoothstep(-1.4, .4, vK.z) * smoothstep(0., .8, uS - ${F(T_FALL)} + y * .05); c *= 1. - .5 * wet;
  // ferns and hanging gardens, with flowers in them
  float gr = smoothstep(.40, .58, n2 * .7 + .45 * n1 + .20 * smoothstep(-5., 0., y) - .10 * wet); vec3 gs = mix(vec3(.020, .070, .016), vec3(.105, .210, .045), n3 * .8 + .2 * n1); vec2 fq = vec2(ar, y) * 2.6, fi = floor(fq); float fr = h21(fi); gs = mix(gs, side(vW.x * .8 + (fr - .5) * 3.) * .72, step(fr, .46) * smoothstep(.44, .18, length(fract(fq) - .5 - .2 * vec2(cos(fr * 40.), sin(fr * 40.)))) * step(wet, .7)); c = mix(c, gs, gr * g);
  float ao = mix(.45, 1., smoothstep(${F(-DEP)}, -4., y)) * mix(.75, 1., smoothstep(0., -.8, y)); vec3 r = c * lit(vW, n, shG(vW)) * ao;
  float la = uS - ${F(T_WARM + 0.75)} - (y + ${F(DEP)}) * .045, lc = smoothstep(.035, .0, abs(vn(vec2(ar * 1.6 + 1.1 * n1, y * .035 + 7.)) - .5)) + .5 * smoothstep(.03, .0, abs(vn(vec2(ar * 3.8 + .9 * n1, y * .09 + 21.)) - .5)); r += side(vW.x) * lc * (exp(-la * la * 7.) * 1.5 + .30 * step(0., la) * exp(-la * .5)) * (1. - uDay); r += side(vW.x) * (.025 + .06 * uBeat) * uDay * smoothstep(-3., -10., y); o = vec4(mist(r, vW) * uLight, 1.); }`, { order: 0 }); }

  // ----- the floor while it is dry: cracked earth, and the light that runs out through it
  { root.userData.floor = mesh(geoOf([["position", [-24, -DEP, 26, 24, -DEP, 26, 24, -DEP, -36, -24, -DEP, 26, 24, -DEP, -36, -24, -DEP, -36], 3]]), `in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = pj(vW); }`, `in vec3 vW; void main() { vec2 p = vW.xz; if (eR(p) > .4) discard; float n1 = vn(p * .9), n2 = fb(p * .35), n3 = vn(p * 4.); vec2 wp = p + 1.2 * vec2(vn(p * .6) - .5, vn(p * .6 + 17.) - .5), a = vor(wp * .62 + 3.), b = vor(wp * 1.9 + 11.); float cr = smoothstep(.075, .015, a.x), c2 = smoothstep(.07, .0, b.x) * .55; vec3 c = mix(vec3(.21, .155, .118), vec3(.42, .325, .245), n2 * .7 + .22 * a.y + .3 * (n3 - .4)) * (1. - .85 * cr) * (1. - .5 * c2); vec3 n = normalize(vec3((n1 - .5) * .3 + .25 * (vn(p * 2.2) - .5), 1., .25 * (vn(p * 2.2 + 9.) - .5)));
  float r0 = length(p - vec2(0., ${F(MZ)})), la = uS - ${F(T_WARM)} - r0 * .034; vec3 r = c * lit(vW, n, 1.); r += side(p.x * .6) * (cr * 1.4 + c2 * .6 + .05) * (exp(-la * la * 8.) * 1.6 + .55 * step(0., la) * exp(-la * .35)); float wt = smoothstep(.0, 1.6, la - .4); r = mix(r, r * vec3(.45, .55, .62) + side(p.x) * .02, wt * .7); o = vec4(mist(r, vW) * uLight, 1.); }`, { order: 2 }); }

  // ----- the water in the gorge: it holds the sky, the cliffs and what falls from them
  { const m = root.userData.pool = mesh(geoOf([["position", [-24, 0, 26, 24, 0, 26, 24, 0, -36, -24, 0, 26, 24, 0, -36, -24, 0, -36], 3]]), `in vec3 position; ${NOISE}out vec3 vW; void main() { vW = vec3(position.x, uLv, position.z); gl_Position = pj(vW); }`, `in vec3 vW;
// what a look over the water meets: the cliff with its falls, or the sky
vec3 seen(vec3 w, vec3 d) { float t = 1.; vec3 q = w; float e = -1., e0 = -9.; for (int i = 0; i < 9; i++) { q = w + d * t; e = eR(q.xz); if (e > -.9 || q.y > 2.) break; e0 = e; t += max(-e * .75, .9); } if (q.y > .3) return clouds(d, air(d)); vec4 a = rim(q.xz); float ar = atan(q.x, q.z - ${F(CZ)}) * 30., on = smoothstep(${F(T_FALL)}, ${F(T_FALL + 1.6)}, uS); float n2 = fb(vec2(ar * .5, q.y * .5)); vec3 c = mix(vec3(.12, .085, .065), mix(vec3(.05, .13, .035), side(q.x) * .45, smoothstep(.45, .7, vn(vec2(ar * 1.4, q.y * 1.4)))), on * smoothstep(.35, .6, n2)); vec3 nn = normalize(vec3(-q.x, 6., ${F(CZ)} - q.z)); c *= lit(q, nn, .8); float f = smoothstep(-.3, .5, a.z + .8 * (vn(vec2(ar * 1.2, q.y * .3 + uT * 1.5)) - .5)) * on; return mix(c, vec3(.80, .87, .93) * (.25 + .65 * uDay) * (.65 + .6 * vn(vec2(ar * 2.4, q.y * .5 + uT * 3.))), f * .85); }
void main() { vec2 p = vW.xz; vec4 ri = rim(p); float e = (length(p - vec2(0., ${F(CZ)})) - ri.x) * ri.y; if (e > .3) discard; vec3 V = uCam - vW; float D = length(V); V /= D; float n2 = fb(p * .35), b = -e, fa = smoothstep(-.8, .6, ri.z), up = clamp((uLv + ${F(DEP)}) / ${F(RISE)}, 0., 1.);
  vec2 rd2 = normalize(p - vec2(0., ${F(CZ)}) + .001); vec2 g = vec2(vn(p * .7 + uT * vec2(.22, .30)) - .5, vn(p * .7 + 20. + uT * vec2(-.2, .3)) - .5) * .13 + vec2(vn(p * 2.1 + uT * .7) - .5, vn(p * 2.1 + 31. - uT * .7) - .5) * .07; g *= mix(.75, 1.9, fa * smoothstep(11., 3., b)); g += rd2 * sin(b * 2.4 - uT * 4.2) * fa * exp(-b * .22) * .055; float r0 = length(p - vec2(0., ${F(MZ)})); g += normalize(p - vec2(0., ${F(MZ)}) + .01) * sin(r0 * 2.2 - uT * 3.) * exp(-r0 * .28) * .05;
  vec3 n = normalize(vec3(g.x, 1., g.y)), rd = reflect(-V, n); rd.y = abs(rd.y); float fr = .05 + .95 * pow(1. - max(dot(n, V), 0.), 4.), dp = smoothstep(1.2, 11., b) * up; float sh = shG(vW);
  vec3 body = mix(vec3(.10, .46, .42), mix(vec3(.022, .28, .33), vec3(.004, .150, .215), dp), smoothstep(0., .40, dp)); body += side(p.x * .26) * .055 * uDay * smoothstep(0., 7., b); body *= 1.12 * mix(vec3(.10, .14, .20), vec3(.36) + .34 * sh, uDay);
  vec3 c = mix(body, seen(vW, rd), clamp(fr * 1.15 + .02, 0., .80)); c += side(p.x) * pow(max(dot(rd, SUN), 0.), 50.) * .7 * uDay * sh;
  // foam where the falls come down, drifting out; sparks of light
  float fo = fa * smoothstep(6.5, 1.6, b + 2.4 * (vn(p * 1.1 - rd2 * -uT * .9) - .5)) * smoothstep(.0, .5, uS - ${F(T_FALL + 1.0)}); fo += .5 * fa * smoothstep(12., 4., b) * smoothstep(.58, .74, fb(p * 1.3 + rd2 * uT * .5)); vec3 wl = lit(vW, vec3(0., 1., 0.), sh); c = mix(c, vec3(.86, .92, .95) * wl, clamp(fo, 0., .88) * (.55 + .5 * vn(p * 5. + uT)));
  c += side(p.x * .5) * step(.80, vn(p * 3.1 + uT * .9)) * step(.62, vn(p * 2.3 - uT * .7)) * (.28 + .5 * uBeat) * uDay; for (int i = 0; i < 2; i++) { vec4 L = i == 0 ? uG : uR; vec3 k = i == 0 ? GOLD : ROSE, q = L.xyz - vW, h = normalize(normalize(q) + V); c += k * L.w * (pow(max(dot(n, h), 0.), 90.) * .8 + .13 * exp(-dot(q.xz, q.xz) * .035)); }
  float ed = exp(-pow((r0 - (uS - ${F(T_FALL + 0.6)}) * 11.) * .45, 2.)) * step(${F(T_FALL + 0.6)}, uS); c += side(p.x) * ed * .22; o = vec4(mist(c * dimL(vW), vW) * uLight, smoothstep(0., .12, up)); }`, { order: 3, blend: 1 }); m.material.depthWrite = true; }

  // ----- what falls: sheets of water that leave the edge and stand off the cliff as they go down
  { const FR = 18, P = [], K = [], I = [], N = []; for (let i = 0; i <= NA; i++) { const th = (i / NA - 0.5) * TAU, r = rimAt(RR, th), h0 = HV4[(i % NA) * 4] + 0.42, f = fallJ(th, r); for (let j = 0; j <= FR; j++) { const u = j / FR, y = mix(h0, -DEP + RISE - 0.3, u * u * 0.6 + u * 0.4), dr = h0 - y, q = r + 0.25 - 0.55 * Math.sqrt(dr) - (u > 0.02 ? Math.max(0.25, 0.2 + cliffR(th, 30, y) * 0.9 - 0.55 * Math.sqrt(dr) * 0.7) : 0); P.push(Math.sin(th) * q, y, CZ + Math.cos(th) * q); K.push(th * r, dr, f); N.push(-Math.sin(th), 0.2, -Math.cos(th)); if (i < NA && j < FR && (f > -0.8 || fallJ(((i + 1) / NA - 0.5) * TAU, r) > -0.8)) { const n = i * (FR + 1) + j; I.push(n, n + 1, n + FR + 2, n, n + FR + 2, n + FR + 1); } } }
    mesh(geoOf([["position", P, 3], ["aK", K, 3], ["aN", N, 3]], I), `in vec3 position; in vec3 aK; in vec3 aN; out vec3 vW; out vec3 vK; out vec3 vN; void main() { vW = position; vK = aK; vN = aN; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vK; in vec3 vN; void main() { float ar = vK.x, d = vK.y, ta = uS - ${F(T_FALL)} - .45 * vn(vec2(ar * .5, 3.)); if (ta <= 0. || d > 7. * ta * ta + .4 || vW.y < uLv - .1) discard; float sq = sqrt(d + .25), y0 = sq * 2.6 - uT * 2.7;
  float aw = ar + .10 * sin(y0 * .7 + ar * 1.7); float s1 = vn(vec2(aw * 2.3, y0 * .36)), s2 = vn(vec2(aw * 6.1, y0 * .62 + 9.)), s3 = vn(vec2(aw * 15., y0 * 1.0 + 21.)), w = vK.z - 5. * max(vn(vec2(ar * .62 + 40., 5.)) - .62, 0.) * (1.6 - .06 * d) * 1.1 + .06 * d + 1.5 * (vn(vec2(ar * 1.3, d * .12 - uT * .25)) - .5) + .7 * (s2 - .5); float a = smoothstep(-.35, .55, w); if (a < .01) discard; float bd = s1 * .34 + s2 * .38 + s3 * .33; a *= smoothstep(.22, .54, bd + .25 * smoothstep(.6, 0., d) + .10 * smoothstep(4., 9., d)); a *= mix(.70, .94, smoothstep(0., 3., d));
  float sh = shG(vW - normalize(vec3(vN.x, 0., vN.z)) * -.6); vec3 l = lit(vW, normalize(vN + vec3((s2 - .5) * .9, .45, (s3 - .5) * .5)), sh); vec3 c = mix(vec3(.13, .30, .36), vec3(.62, .70, .76), smoothstep(.36, .72, bd + .12 * smoothstep(2., 9., d))) * (l * .92 + .05 * uDay); c = mix(vec3(.08, .34, .33) * (l + .1), c, smoothstep(.0, .9, d)); c += side(vW.x) * (.07 + .16 * uBeat) * uDay * (1. - .4 * bd) + side(vW.x) * exp(-ta * 1.6) * .55; o = vec4(mist(c, vW) * a * uLight, a); }`, { blend: 1, order: 4 }); }

  // ----- spray that stands at the foot of the falls and drifts up
  { const A = [], B = []; for (let i = 0; i < 300 && A.length < 4 * 46; i++) { const th = (rnd() < 0.86 ? 1.7 + 1.4 * rnd() : 0.3 + 1.4 * rnd()) * (rnd() < 0.5 ? -1 : 1), r = rimAt(RR, th); if (fallJ(th, r) < 0.6) continue; const q = r - 2.4 - 1.8 * rnd(); A.push(Math.sin(th) * q, CZ + Math.cos(th) * q, 2.2 + 1.8 * rnd(), rnd()); B.push(rnd()); } const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 1]], B.length);
    mesh(g, `in vec3 position; in vec4 aA; in float aB; ${NOISE}out vec2 vP; flat out vec4 vK; flat out float vI; void main() { float on = sm5((uS - ${F(T_FALL + 0.9)} - .5 * aB) / 1.4), h = fract(aA.w + uT * (.05 + .03 * aB)); if (on < .01) HIDE vec3 c = vec3(aA.x, uLv + .4 + 5.2 * h, aA.y), f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); c.xz *= 1. - .10 * h; float s = aA.z * (.7 + 1.0 * h); vP = position.xy; vI = aA.w * 40.; vec3 l = lit(c, vec3(0., .8, .6), .55 + .45 * shG(c)); vK = vec4(mix(l * .85, side(c.x * .8) * .75, .25 * uDay), on * smoothstep(0., .2, h) * smoothstep(1., .35, h) * .34); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * s + f * 1.2); }`, `in vec2 vP; flat in vec4 vK; flat in float vI; void main() { float r = length(vP); if (r > 1.) discard; float a = smoothstep(1., .15, r) * smoothstep(.22, .72, fb(vP * 2.6 + vI + uT * vec2(.05, -.16)) + .30 * (1. - r)) * vK.a; o = vec4(vK.rgb * a * uLight, a); }`, { blend: 1, order: 6 }); }

  // ----- stones: in the beds, at the foot of the cliffs, about the edge
  { const f2 = (d, s, o) => { let a = 0.5, r = 0; for (let i = 0; i < 3; i++) { r += a * (n2(d[0] * s + o + 20, d[1] * s + o * 2 + d[2] * s * 1.7 + 20)); s *= 2; a *= 0.5; } return r / 0.875; }; const st = new THREE.IcosahedronGeometry(1, 3), p = st.attributes.position, V = []; for (let i = 0; i < p.count; i++) { const d = unit([p.getX(i), p.getY(i), p.getZ(i)]), r = 1 + 0.75 * (f2(d, 1.5, 5) - 0.5); V.push(d[0] * r, d[1] * r * 0.72, d[2] * r); } const g = new THREE.InstancedBufferGeometry(); { const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.BufferAttribute(new Float32Array(V), 3)); t.computeVertexNormals(); g.setAttribute("position", t.attributes.position); g.setAttribute("normal", t.attributes.normal); }
    const A = [], B = []; for (let i = 0; i < 4000 && B.length < 300; i++) { const k = rnd(); if (k < 0.45) { const th = (rnd() - 0.5) * TAU, q = rimAt(RR, th) - 1.6 - 1.5 * rnd(), s = 0.35 + 1.1 * Math.pow(rnd(), 2.5); A.push(Math.sin(th) * q, -DEP + 0.1, CZ + Math.cos(th) * q, s); B.push(rnd()); } else { const e = k < 0.7 ? 0.6 + 14 * rnd() : 10 + 190 * rnd(), th = k < 0.7 ? (rnd() - 0.5) * TAU : (rnd() - 0.5) * 0.5, d = at4(th, e, 1); if (d > 2.4 || (Math.abs(th) < 0.6 && Math.abs(d + 1.7) < 1.1)) continue; const r = rimAt(RR, th) + e, s = 0.18 + 0.75 * Math.pow(rnd(), 3) * (e > 12 ? 1.5 : 0.8); A.push(Math.sin(th) * r, at4(th, e, 0) + s * 0.15, CZ + Math.cos(th) * r, s); B.push(rnd()); } }
    inst(g, [["aA", A, 4], ["aB", B, 1]], B.length); mesh(g, `in vec3 position; in vec3 normal; in vec4 aA; in float aB; ${NOISE}out vec3 vW; out vec3 vN; flat out float vB; void main() { if (off(aA.xyz, aA.w * 1.6)) HIDE float a = aB * 40., c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c); vec3 q = position, n = normal; q.xz = m * q.xz; n.xz = m * n.xz; vW = aA.xyz + q * aA.w; vN = n; vB = aB; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; flat in float vB; void main() { vec3 n = normalize(vN); vec2 p = vW.xz * 1.3 + vW.y * 1.1; float n1 = vn(p * 1.7), n3 = vn(p * 5.); n = normalize(n + (vec3(vn(p * 3.), vn(p * 3. + 9.), vn(p * 3. + 17.)) - .5) * .7); vec3 c = mix(vec3(.13, .10, .085), vec3(.38, .30, .24), n1 * .7 + .3 * n3); float g = sm5((uS - ${F(T_FALL + 0.4)} - vB) / 1.6); c = mix(c * (1. - .4 * g), vec3(.05, .13, .03) * (.6 + n3), g * smoothstep(.45, .8, n.y + .4 * (n1 - .5))); o = vec4(mist(c * lit(vW, n, shG(vW)), vW) * uLight, 1.); }`, { order: 0 }); }

  // ----- trees, painted once: two that are in leaf, and a bare one. Red is how light, green says leaf
  const tc = document.createElement("canvas"); tc.width = 1536; tc.height = 512;
  { const g = tc.getContext("2d"); g.lineCap = "round"; const C = (v, a) => "rgb(" + Math.round(255 * Math.min(1, Math.max(0, v))) + "," + Math.round(255 * a) + ",0)";
    const limb = (x, y, a, l, w, k) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l, q = g.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, C(0.62, 0)); q.addColorStop(1, C(0.25, 0)); g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + (rnd() - 0.5) * l * 0.2, (y + Y) / 2, X, Y); g.stroke(); if (k <= 0) return; const n = k > 3 ? 3 : 2; for (let i = 0; i < n; i++) limb(X, Y, a + (i - (n - 1) / 2) * 0.72 + (rnd() - 0.5) * 0.5, l * (0.66 + 0.2 * rnd()), w * 0.62, k - 1); };
    for (let c = 0; c < 2; c++) { g.save(); g.beginPath(); g.rect(c * 512 + 3, 0, 506, 512); g.clip(); g.translate(c * 512 + 256, 508); limb(0, 0, -1.57, 130, 26, 3); const cl = []; for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt(i / 15) * (c ? 150 : 172); cl.push([Math.cos(a) * r, -312 + Math.sin(a) * r * (c ? 0.98 : 0.68), 62 + 26 * rnd()]); } cl.sort((a, b) => a[1] - b[1] + 40 * (rnd() - 0.5)); cl.reverse(); cl.forEach(([x, y, r]) => { for (let i = 0; i < 520; i++) { const a = rnd() * TAU, q = Math.pow(rnd(), 0.42) * r * (i % 9 ? 1 : 1.14), X = Math.cos(a) * q, Y = Math.sin(a) * q * 0.8, v = 0.43 - 0.36 * Y / r - 0.16 * X / r + 0.34 * (rnd() - 0.5) - 0.17 * (y + 312) / 170 - 0.10 * x / 170; g.save(); g.translate(x + X, y + Y); g.rotate(rnd() * TAU); g.fillStyle = C(v, 1); g.beginPath(); g.ellipse(0, 0, 5 + 4 * rnd(), 2.6 + 2 * rnd(), 0, 0, 7); g.fill(); g.restore(); } }); g.restore(); }
    g.save(); g.beginPath(); g.rect(1027, 0, 506, 512); g.clip(); g.translate(1280, 508); limb(0, 0, -1.6, 128, 24, 5); g.restore(); }
  const tTex = new THREE.CanvasTexture(tc); tTex.premultiplyAlpha = true; tTex.colorSpace = THREE.NoColorSpace; tTex.generateMipmaps = true; tTex.minFilter = THREE.LinearMipmapLinearFilter; tTex.anisotropy = 4; U.uTre.value = tTex;
  // when a place wakes, as the land's own paint has it
  const wakeJ = (e, d) => T_RIV + (1 - Math.min(e, 150) / 150) * (T_FALL - T_RIV) + 0.25 + Math.min(34, Math.max(0, d)) * 0.050;
  const inHeart = (x, y, z, m) => hrtJ(...rscJ(x, y, z)) < m;
  { const L = []; for (let i = 0; i < 70000 && L.length < 4300; i++) { const k = i % 4, th = (rnd() - 0.5) * TAU, e = k === 0 ? 0.9 + 9 * rnd() : k === 1 ? 4 + 34 * rnd() : 4 + 170 * Math.pow(rnd(), 1.4), d = at4(th, e, 1); if (d < 0.9) continue; const r = rimAt(RR, th) + e, x = Math.sin(th) * r, z = CZ + Math.cos(th) * r, h = at4(th, e, 0); if (h > 24) continue; const sl = Math.abs(at4(th, e + 1, 0) - h) + Math.abs(at4(th, Math.max(0, e - 1), 0) - h); if (sl > 1.1) continue; const cl = Math.sin(x * 0.13 + 1) * Math.sin(z * 0.10) + 0.5 * Math.sin(x * 0.3 + z * 0.24); if (cl < -0.35 + 1.0 * rnd() - 0.75 * Math.exp(-e / 14) - 0.45 * Math.exp(-d / 5)) continue; if (z > 20 && Math.abs(th) < 0.5 && d < 2.6) continue;
      const H = (2.3 + 2.0 * rnd()) * (e < 8 ? 0.72 : 1); let bad = false; for (const f of [0, 0.5, 1]) for (const s of [-0.35, 0.35]) if (inHeart(x + s * H, h + H * f, z, 0.012)) bad = true; if (bad) continue; L.push([x, h - 0.1, z, H, rnd() < 0.10 + 0.72 * Math.exp(-e / 26) + 0.25 * Math.exp(-d / 5) ? 1 : 0, rnd(), wakeJ(e, d) + 0.5 * rnd(), 0.35 + 0.65 * rnd()]); }
    L.sort((a, b) => b[2] - a[2]); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", L.flatMap(e => e.slice(0, 4)), 4], ["aB", L.flatMap(e => e.slice(4)), 4]], L.length);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec2 vP; out vec3 vC; flat out vec4 vF; flat out vec4 vK; out float vL; void main() { vec3 c = aA.xyz + vec3(0., aA.w * .5, 0.); float dc = dot(uCam - c, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])); if (dc < uFoc * .20 || off(c, aA.w)) HIDE float e = sm5((uS - aB.z) / 1.3); vec3 f = uCam - c, f0 = normalize(f); f.y = 0.; f = normalize(f); vec3 r = vec3(f.z, 0., -f.x), up = normalize(mix(vec3(0., 1., 0.), cross(f0, r), .45)); vP = position.xy * .5 + .5; float sw = sin(uT * 1.5 + aA.x) * .014 * vP.y * vP.y, s = mix(.86, 1., e) * (1. + .10 * sin(e * 3.14)); vec3 w = aA.xyz + (r * (position.x * .5 + sw) + up * vP.y) * aA.w * s; if (fract(aB.y * 9.) > .5) vP.x = 1. - vP.x;
  vC = lit(w, normalize(r * position.x * .7 + vec3(0., .2 + .5 * vP.y, 0.) + f * .8), .55 + .45 * aB.w); vF = mistF(c); vK = vec4(aB.x * (aA.x < 0. ? 1. : -1.) * smoothstep(1., 3., abs(aA.x) + 1.4 * aB.y), aB.y, e, step(.5, fract(aB.y * 5.))); vL = log2(max(uPx * length(uCam - c) * 512. / aA.w, 1.)); gl_Position = pj(w); }`,
      `uniform sampler2D uTre; in vec2 vP; in vec3 vC; flat in vec4 vF; flat in vec4 vK; in float vL; void main() { bool lf = vn(vP * 14. + vK.y * 50.) < vK.z * 1.15 - .08; vec4 t = texture(uTre, vec2((vP.x + (lf ? vK.w : 2.)) / 3., vP.y)); if (t.a * (1. + .24 * vL) < .42) discard; float s = t.r / max(t.a, .02), g = step(.5 * t.a, t.g); vec3 k = mix(vec3(.030, .085, .022), vec3(.095, .150, .028), vK.y); vec3 sp = vK.x > 0. ? mix(vec3(.86, .24, .008), vec3(1., .47, .025), vK.y) : mix(vec3(.62, .045, .15), vec3(.98, .24, .38), vK.y); k = mix(k, sp * .80, step(.5, abs(vK.x))); k = mix(vec3(.16, .12, .095), k, g); vec3 c = k * (.10 + 2.0 * s * s + .22 * s) * vC * 1.25; c += sp * step(.5, abs(vK.x)) * g * (.02 + .07 * uBeat) * uDay; o = vec4(mix(c, vF.rgb, vF.a) * uLight, 1.); }`, { order: 0 }); }

  // ----- flowers: thick along the edge, beside the water, in drifts over the land; and gardens that hang on the cliffs
  { const L = []; for (let i = 0; i < 90000 && L.length < 7400; i++) { const k = i % 3, th = (rnd() - 0.5) * TAU, e = k ? 0.15 + 3.6 * rnd() * rnd() : 1 + 46 * rnd() * rnd(), d = at4(th, e, 1); if (d < 0.25) continue; if (!k && rnd() > Math.exp(-d / 3) + 0.12) continue; const r = rimAt(RR, th) + e, x = Math.sin(th) * r, z = CZ + Math.cos(th) * r, h = at4(th, e, 0), s = 0.32 + 0.40 * rnd(); if (inHeart(x, h + s * 1.1, z, -0.010)) continue; L.push([x, h + s * 0.6, z, rnd(), rnd() < 0.66 ? 1 : rnd() < 0.72 ? 5 : 4, s, wakeJ(e, d) + 0.4 + 0.9 * rnd(), rnd()]); }
    for (let i = 0; i < 9000 && L.length < 8400; i++) { const th = (0.9 + 2.24 * rnd()) * (i % 2 ? 1 : -1), r = rimAt(RR, th), f = fallJ(th, r); if (f > -0.25) continue; const y = -0.3 - 8.4 * Math.pow(rnd(), 1.4), q = r - cliffR(th, 30, y) - 0.25, s = 0.55 + 0.65 * rnd(); L.push([Math.sin(th) * q, y - s * 0.4, CZ + Math.cos(th) * q, rnd(), rnd() < 0.62 ? 0 : rnd() < 0.5 ? 1 : 2, s, T_FALL + 0.7 - y * 0.13 + 1.3 * rnd(), rnd()]); }
    L.sort((a, b) => b[2] - a[2]); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", L.flatMap(e => e.slice(0, 4)), 4], ["aB", L.flatMap(e => e.slice(4)), 4]], L.length);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec2 vP; flat out float vI; out float vL; flat out vec3 vC; flat out vec3 vG; flat out vec4 vF; void main() { float e = sm5((uS - aB.z) / 1.3); if (e <= .01 || off(aA.xyz, 1.5)) HIDE vec3 c = aA.xyz; vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)), u = normalize(cross(f, r) + vec3(0., .5, 0.)); float s = aB.y * e, hang = step(aA.y, -.1); vP = position.xy * .5 + .5; vec3 w = c - vec3(0., aB.y * .6 * (1. - e) * (1. - 2. * hang), 0.) + (r * (position.x * (aB.x < .5 ? .62 : 1.) + (position.y + 1.) * .06 * sin(uT * 1.5 + aA.x)) + u * position.y) * s * (aB.x < 1.5 ? .92 : 1.) + f * .1; if (aA.w > .5) vP.x = 1. - vP.x; vI = aB.x; vL = log2(max(uPx * length(uCam - c) * 512. / (aB.y * 1.8), 1.)); gl_Position = pj(w);
  float x = c.x + (aA.w - .5) * 3.; vec3 k = mix(mix(vec3(1., .33, .012), vec3(1., .60, .07), aB.w), mix(vec3(.82, .055, .20), vec3(1., .30, .48), aB.w), smoothstep(-1.2, 1.2, x)); if (fract(aB.w * 7.) > .88) k = mix(k, vec3(1., .92, .86), .75); vec3 l = lit(c, normalize(vec3(0., .75, .65)), hang > .5 ? shG(c) : .9); vC = (k * l * .98 + k * (.05 + .14 * uBeat) * uWarm) * uLight; vG = mix(vec3(.040, .110, .018), vec3(.130, .230, .040), aB.w) * l * uLight; vF = mistF(c); vF.rgb *= uLight; }`,
      `in vec2 vP; flat in float vI; in float vL; flat in vec3 vC; flat in vec3 vG; flat in vec4 vF; ${SPR}void main() { vec4 t = spr4(vI, vP); if (t.a * (1. + .25 * vL) < .42) discard; vec3 c = mix(mix(vC, vec3(dot(vC, vec3(.45))) + vC * .2, .7 * t.b * step(t.g, .5)), vG, t.g) * (.40 + .78 * t.r * t.r) * (.72 + .40 * vP.y); o = vec4(mix(c, vF.rgb, vF.a), 1.); }`, { order: 0 }); }

  // ----- the sky; stars at night, clouds that the morning paints
  root.userData.sky = mesh(geoOf([["position", QUAD, 3]]), `uniform vec3 uCam; in vec3 position; out vec3 vW; void main() { vW = vec3(uCam.x + position.x * 640., uCam.y + position.y * 640., uCam.z - 640.); gl_Position = pj(vW); gl_Position.z = .99999 * gl_Position.w; }`, `in vec3 vW; void main() { vec3 d = normalize(vW - uCam), c = air(d); vec2 st = d.xy / -d.z * 120., id = floor(st); float r = h21(id); vec2 q = fract(st) - .5 - .3 * vec2(sin(r * 60.), cos(r * 80.)); c += (1. - uDay) * step(.72, r) * smoothstep(.17, .02, length(q)) * (.35 + .9 * fract(r * 51.)) * (.7 + .3 * sin(uT * 2. + r * 90.)) * vec3(.85, .92, 1.); float bn = exp(-pow((d.y - .20 - d.x * .55) * 6., 2.)); c += (1. - uDay) * bn * vec3(.035, .042, .070) * smoothstep(.35, .7, fb(d.xy * 30.)); c = clouds(d, c); o = vec4(c * uLight, 1.); }`, { order: 5 });

  // ----- white birds that go round over the gorge, in small flocks
  { const P = [0, 0, 0.20, 1.05, 0.12, -0.34, 0, 0, -0.10, 0, 0, 0.20, 0, 0, -0.10, -1.05, 0.12, -0.34, 0, 0, 0.42, 0.085, 0, -0.5, -0.085, 0, -0.5], A = []; for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) A.push(f, i, rnd(), rnd()); const g = geoOf([["position", P, 3]], null, true); inst(g, [["aA", A, 4]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out float vS; out vec3 vW; void main() { float e = sm5((uS - ${F(T_FALL + 0.2)} - aA.x * .35) / 1.6); if (e <= 0.) HIDE float k = floor((aA.y + 1.) / 2.), sd = mod(aA.y, 2.) < .5 ? -1. : 1., R = aA.x < 4. ? 11. + 2.2 * aA.x : 40. + 9. * (aA.x - 4.), dr = mod(aA.x, 2.) < .5 ? 1. : -1., a = dr * (uT * (aA.x < 4. ? .20 : .085) - k * .85 / R) + aA.x * 1.9; vec3 f = vec3(-sin(a), 0., cos(a)) * dr, r = vec3(cos(a), 0., sin(a)); float fl = .55 * sin(uT * (6. + aA.z) + aA.w * 6.); vec3 p = position * (aA.x < 4. ? .58 : .95) * (.4 + .6 * e); vW = vec3(0., (aA.x < 4. ? 1.5 + 1.6 * aA.x : 15. + 5. * (aA.x - 4.)) + .5 * sin(uT * .7 + aA.x) + .2 * aA.z - 9. * (1. - e) * step(aA.x, 3.5), -7.) + vec3(cos(a), 0., sin(a) * .9) * (R + sd * k * .8 * R / 14.) + r * p.x * cos(fl) + vec3(0., abs(p.x) * sin(fl) + p.y, 0.) + f * p.z; vS = (.85 + .25 * sin(fl)) * e; gl_Position = pj(vW); }`, `in float vS; in vec3 vW; void main() { o = vec4(mist(mix(vec3(1., .96, .90), side(vW.x * .4) + .25, .16) * vS * (.12 + .92 * uDay), vW) * uLight, 1.); }`, { order: 0 }); }

  // ----- the two: a bright heart of light in a round glow
  { const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy * 7.; vI = aI; vA = q.w; gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); if (uS > 7.4) gl_Position.z = -.98 * gl_Position.w; }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .6 * uWarm) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uWarm); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

  // ----- dust on the wind; sparks behind him; motes over the water in the morning, and petals on the wind
  { const A = [], B = []; const add = (n, k) => { for (let i = 0; i < n; i++) { A.push(rnd(), rnd(), rnd(), k); B.push(rnd(), rnd()); } }; add(420, 0); add(340, 1); add(200, 2); add(200, 3);
    const W = []; for (let i = 0; i <= 24; i++) W.push(wayP(walkE(T_GO + (T_MEET - T_GO) * i / 24))); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}const vec3 WY[25] = vec3[25](${W.map(p => "vec3(" + p.map(e => F(e)).join(",") + ")").join(",")});
out vec2 vP; flat out vec4 vK; flat out float vM; void main() { vec3 c, k; float a, w; vM = aA.w; vP = position.xy;
  if (aA.w < .5) { float am = 1. - uDay; if (aB.y > am * 1.1 - .05) HIDE vec3 b = vec3(max(.55 * uFoc, 24.), 17., uFoc * .9), fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), m = uCam + fw * uFoc * .92; m.y = 6.; vec3 q = vec3(aA.x * b.x + uT * (5. + 6. * aB.x), aA.y * b.y + sin(uT * .9 + aB.x * 40.) * .8, aA.z * b.z), o0 = m - b * .5; c = o0 + mod(q - o0, b); vec3 dv = normalize(vec3(1., .05, 0.)), f = normalize(uCam - c), u = normalize(cross(f, dv)); float dl = length(uCam - c), wd = max(.045 + .04 * aB.x, dl * uPx * .7); vec3 la = uG.xyz - c; k = vec3(.42, .36, .32) * .34 + GOLD * uG.w * 1.3 / (1. + dot(la, la) * .03); vK = vec4(k, .30 * am * smoothstep(8.5, 2., abs(c.y - 6.))); gl_Position = pj(c + u * position.y * wd + dv * position.x * wd * 9.); return; }
  else if (aA.w < 1.5) { float L = 1.0 + 1.3 * aA.y, tt = fract(aA.x + uT / L), b = (uS - tt * L - ${F(T_GO)}) / ${F(T_MEET - T_GO)}; if (b < .01 || b > 1.) HIDE float x = b * 24.; int i = int(min(x, 23.)); c = mix(WY[i], WY[i + 1], x - float(i)) + (vec3(aA.z, fract(aA.z * 17.), fract(aA.z * 31.)) - .5) * (.8 + 2.4 * tt) - vec3(0., .7 * tt * tt, 0.); a = (1. - tt) * .9; k = GOLD; w = .10; }
  else if (aA.w < 2.5) { float on = sm5((uS - ${F(T_FALL + 1.8)} - aB.y * 3.) / 1.5); c = vec3((aA.x - .5) * 34. + 1.6 * sin(uT * .4 + aB.y * 40.), uLv + .8 + 9. * aA.y + .5 * sin(uT * .7 + aB.x * 30.), 14. - 40. * aA.z); a = on * (.45 + .45 * sin(uT * 1.4 + aB.y * 80.)); k = mix(side(c.x * .5), vec3(1., .9, .7), .4); w = .11; }
  else { float on = sm5((uS - ${F(T_FALL + 0.8)} - aB.y * 3.) / 1.5), h = fract(aA.y + uT * (.030 + .02 * aB.y)); if (on <= 0.) HIDE c = vec3((aA.x - .5) * 52. + 8. * (h - .5) + 2. * sin(uT * .5 + aB.y * 30.), uLv + 13. * (1. - h) + .4, 22. - 62. * aA.z); float q = uT * (1.2 + aB.y) + aB.y * 40.; vec3 p = vec3(position.x * .7, position.y * cos(q), position.y * sin(q)) * .25 * on * smoothstep(0., .08, h) * smoothstep(1., .95, h); vK = vec4(mix(side(c.x * .4), vec3(1., .88, .78), .4 * fract(aB.y * 7.)) * .85 * dimL(c), 1.); gl_Position = pj(c + p); return; }
  if (a < .01) HIDE vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); float w0 = length(uCam - c) * uPx * 1.1; w = max(w, w0); vK = vec4(k, a); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * w * 1.6); }`, `in vec2 vP; flat in vec4 vK; flat in float vM; void main() { float r = dot(vP, vP); if (r > 1.) discard; if (vM > 2.5) { o = vec4(vK.rgb * uLight, 1.); return; } float a = (1. - r) * (vM < .5 ? 1. : 1. - r) * vK.a; o = vec4(vK.rgb * (vM < .5 ? 1. : 1.7) * a * uLight, a * .3); }`, { blend: 1, order: 9 }); }

  // ----- the letters: small white hearts that come down on the water
  { const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], A = [], B = []; const sp = 0.056, Y = -DEP + RISE + 0.6;
    LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== "X") return; const u = ((li ? 0.245 : -0.245) + (c - 2) * sp) * HK, v = (0.565 + (2 - r) * sp) * HK + HV; const d = [u, -Math.sin(GP) + v * Math.cos(GP), -Math.cos(GP) - v * Math.sin(GP)], k = (Y - RP[1]) / d[1]; A.push(RP[0] + d[0] * k, Y, RP[2] + d[2] * k, T_LET + n++ / tot * (T_LETD - 0.7)); B.push(k * sp * HK * 0.47, rnd()); })); });
    const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.w) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * aB.x * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); p = vec3(p.x, p.y * ${F(Math.cos(GP))} + p.z * -${F(Math.sin(GP))}, p.y * -${F(Math.sin(GP))} + p.z * ${F(Math.cos(GP))}); vP = position; vec3 w = mix(vec3(aA.x * 1.3, 24., aA.z), aA.xyz, e) + p; w.y += .08 * sin(uT * 1.3 + aB.y * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const RBEAD = 47, FW = [0, -2, -4];
  const CAM = [
    [0.0, 0, 6, 236, 12, 14, 0.10, 0.12],
    [2.0, 0, 6, 180, 13, 16, 0.05, 0.13],
    [4.4, 0, 3, 90, 15, 18, -0.04, 0.20],
    [6.2, 0, -2, 20, 14, 17, -0.02, 0.44],
    [T_MEET, 0, -DEP + 2.8, MZ - 1.5, 7.6, 9.4, -0.03, 0.60],
    [T_WARM + 0.6, 0, -DEP + 3.4, MZ - 2, 9.4, 11.5, -0.03, 0.58],
    [T_LINE + 0.9, 0, -3, -12, 23, 28, 0.04, 0.33],
    [T_RIV + 0.7, 0, 3, -44, 36, 42, 0.08, 0.215],
    [T_FALL - 0.9, 0, 0, -32, 28, 33, 0.02, 0.24],
    [T_FALL + 1.2, 0, -4, -20, 16, 19, -0.05, 0.28],
    [T_FALL + 3.0, 0, -5, -17, 15.5, 18, 0.04, 0.33],
    [T_LIMB - 0.6, 0, 0, -1, 18.8, 21.8, 0.02, GP - 0.03],
    [T_LIMB + 0.4, 0, 0, 0, 19, 22, 0.0, GP],
    [T_LET + 1.8, 0, -5, -5, 16.4, 18, -0.01, GP + 0.02],
    [T_STILL + 0.3, 0, 0, 0, 18.7, 21.7, -0.01, GP],
    [T_GLOW, 0, 0, 0, 19, 22, 0.0, GP],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), fw = 0.85 * (1 - sm((t - T_MEET + 2.6) / 2.4)), w = wayP(walkE(t)), wa = wayP(walkE(t + 0.5));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], (w[0] + wa[0]) / 2, fw), mix(e[2], (w[1] + wa[1]) / 2 + 2.8, fw), mix(e[3], (w[2] + wa[2]) / 2, fw)], c = [0, 1, 2].map(i => mix(c0[i], FW[i], wide));
    const az = mix(e[6], 0, wide) + 0.02 * Math.sin(t * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], GP, wide);
    camera.up.set(0, 1, 0); U.uFoc.value = D; const pos = [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)]; let g = -99; for (const k of [0, 0.06, 0.12]) g = Math.max(g, hy(mix(pos[0], c[0], k), mix(pos[2], c[2], k))); pos[1] = Math.max(pos[1], g + 4);
    return { pos, tgt: c, focus: D, ap: 0.009 * Math.min(1.6, D / 60) * (1 - 0.5 * sm((t - T_LINE) / 2)), near: 2, wide, exp: 1.18, bloom: mix(0.20, 0.13, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const lv = RISE * sm((t - T_FALL - 0.7) / 4.4), g = wayP(walkE(t)), met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.15 * Math.sin(t * 1.5), warm = sm((t - T_WARM) / 4.0), dim = 1 - 0.30 * warm;
    U.uG.value.set(g[0] + 0.35 * near, g[1] + bob + lv, g[2], (1.3 + 0.5 * met + 0.15 * beat) * dim * sm((t + 0.2) / 0.8)); U.uR.value.set(HER[0] - 0.35 * near, HER[1] + 0.1 * near + 0.15 * Math.sin(t * 1.5 + 1.2 * (1 - near)) + lv, HER[2], (0.95 + 0.25 * near + 0.08 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
    U.uWarm.value = warm; U.uDay.value = sm((t - T_RIV - 0.2) / 5.4); U.uLv.value = -DEP + lv; U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    root.userData.floor.visible = lv < RISE * 0.98; root.userData.pool.visible = lv > 0;
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [0.66, 0.90, 0.80], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV76(root, assets) {
  const glc = root.querySelector("#hv76-gl");
  const stage = makeStage(THREE, root.querySelector("#hv76-3d")), fal = makeFalls(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, SKYI = (LANE + STEP) % N, GLAS = (SKYI + STEP) % N, VALL = (GLAS + STEP) % N, WRLD = (VALL + STEP) % N, HOME = (WRLD + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 63.5 ? vec3(.66, .90, .80) : vI.z > 62.5 ? vec3(.62, .78, 1.) : vI.z > 61.5 ? vec3(.70, .92, .94) : vI.z > 60.5 ? vec3(.72, .84, .96) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 63.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 64. - vI.z;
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
      inst[k + 4] = i === HOME ? 64 : i === WRLD ? 63 : i === VALL ? 62 : i === GLAS ? 61 : i === SKYI ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
      if (i === BOOK) b += out * (0.8 + 0.3 * Math.sin(clock * 0.51 + 54));
      if (i === FOUN) b += out * (0.8 + 0.3 * Math.sin(clock * 0.57 + 55));
      if (i === CENO) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 56));
      if (i === LANE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.59 + 57));
      if (i === SKYI) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 58));
      if (i === GLAS) b += out * (0.8 + 0.3 * Math.sin(clock * 0.57 + 59));
      if (i === VALL) b += out * (0.8 + 0.3 * Math.sin(clock * 0.61 + 60));
      if (i === WRLD) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 61));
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
    stage.draw(fal, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
    const w = !go && clock > 37.5;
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
