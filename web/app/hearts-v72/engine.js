import * as THREE from "three";
// /hearts-v72 "The Sky Islands": the fifty-ninth bead holds a sea of cloud before dawn, and over it, far apart, two halves of an island hang in the sky, grey and bare; on the farther one a rose light waits. A gold light sets out from his half, straight to her, from floating stone to floating stone, and each stone turns green and flowers behind him. When he is with her his half of the land comes after him through the cloud and the two halves close; light runs down the seam, a spring rises where they meet and falls from ledge to ledge into the cloud, and trees flower outward from the two, gold on his side and rose on hers, while the sun comes up behind: the land the two halves make is a heart in the sky. Last small white hearts settle on it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeIsles). Every finished bead is a picture.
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
// ---------- the sky islands: a scene in three dimensions on the stage
// Before dawn, over a sea of cloud, half an island hangs in the sky, grey and bare; far off and higher hangs the other half, and there a rose light waits. A gold light sets out from his half, straight to her, from floating stone to floating stone, and each stone turns green and flowers behind him.
// When he is with her his half of the land comes after him through the cloud and the two halves close; light runs down the seam, a spring rises where they meet, water falls from ledge to ledge into the cloud, grass and trees wake outward from the two, gold on his side and rose on hers, the sun comes up behind: the land the two halves make is a heart in the sky.
// Last white hearts settle on it: an M and an S.
function makeIsles(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; his land comes after him; the halves close; the whole is seen; the letters; still; it glows
  const T_GO = 0.5, T_MEET = 6.8, T_COME = 7.0, T_JOIN = 10.4, T_LIMB = 15.6, T_LET = 16.2, T_LETD = 2.4, T_STILL = 19.4, T_GLOW = 20.6, T_BEAT = 22.25;
  // OG: how far his half lies from its place at first; HIS, HER: where the two are at last
  const HD = 0.98, CY = 5.5, RBEAD = 40, OG = [-68, -36, 52], HIS = [-1.7, 15.6, 11], HER = [1.7, 15.3, 11], CLOUD = -47, ZL = 21;
  const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], lets = [];
  LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") lets.push([(li ? 7.6 : -7.6) + (c - 2) * 1.42, 9.6 + (2 - r) * 1.42, T_LET + n++ / tot * (T_LETD - 0.7)]); })); });
  const WAY = [[OG[0] - 2.5, OG[1] + 15.6, OG[2] + 11], [-62, -20, 62], [-52, -11, 48], [-41, -13, 34], [-31, -1, 30], [-19, 3, 22], [-9, 13, 17], HIS];
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.2, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayP = e => { const n = WAY.length - 1, x = Math.min(0.99999, Math.max(0, e)) * n, i = Math.floor(x), u = x - i, a = WAY[Math.max(0, i - 1)], b = WAY[i], c = WAY[i + 1], d = WAY[Math.min(n, i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  const wayT = []; for (let i = 0; i <= 70; i++) { const t = T_GO + (T_MEET - T_GO) * i / 70; wayT.push([t, wayP(walkE(t))]); }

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

  // uOG: how far his half still is from its place, and how far it is turned; uAt, uNz, uRk: pictures painted once
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uDay: { value: 0 }, uLet: { value: 0 }, uFoc: { value: 100 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uPx: { value: 0.001 }, uOG: { value: new THREE.Vector4() }, uOut: { value: 0 }, uAt: { value: null }, uNz: { value: null }, uRk: { value: null } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const VS = `precision highp float; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; vec4 pj(vec3 w) { return projectionMatrix * viewMatrix * vec4(w, 1.); }
bool off(vec3 w, float r) { vec4 c = pj(w); return c.w < -r || abs(c.x) > c.w + r * projectionMatrix[0][0] || abs(c.y) > c.w + r * projectionMatrix[1][1]; }
#define HIDE { gl_Position = vec4(2., 2., 2., 1.); return; }
uniform vec4 uOG; uniform highp float uT; uniform float uOut;
// a thing goes with the land it is on: s below nought: his half; above one and a half: a floating stone (above four: one that moves aside when the halves close); else it stands
vec3 mr(vec3 n, float s) { if (s < -.5) { float c = cos(uOG.w), k = sin(uOG.w); return vec3(n.x * c + n.z * k, n.y, n.z * c - n.x * k); } return n; }
vec3 mv(vec3 p, float s) { if (s < -.5) return mr(p, s) + uOG.xyz; if (s > 1.5) { p.y += .55 * sin(uT * .55 + s * 40.); if (s > 4.) p += vec3(-18. - 30. * fract(s * 3.), -12. + 34. * fract(s * 7.), -26. - 30. * fract(s * 5.)) * uOut; } return p; }
`;
  const NOISE = `uniform float uS, uLight, uBeat, uDay, uLet, uPx, uFoc; uniform vec4 uG, uR; uniform vec3 uCam;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uniform highp sampler2D uNz;   // soft noise, painted once: one kind, and the same in four sizes added up
float vn(vec2 p) { return textureLod(uNz, p / 64., 0.).r; }
float fb(vec2 p) { return textureLod(uNz, p / 64., 0.).g; }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .56, .11), ROSE = vec3(1., .20, .40);
vec3 side(float x) { return mix(GOLD, ROSE, smoothstep(-3., 3., x)); }
// the air: night with a grey edge first, then morning
vec3 air(vec3 d) { float s = max(dot(d, normalize(vec3(0., .040, -1.))), 0.), y = d.y; vec3 w = mix(vec3(.082, .072, .140), vec3(.010, .020, .066), smoothstep(-.03, .24, y));
  vec3 m = mix(vec3(.40, .215, .165), vec3(.085, .185, .335), smoothstep(-.01, .10, y)); m = mix(m, vec3(.022, .125, .330), smoothstep(.06, .25, y)); m = mix(m, mix(vec3(.60, .30, .09), vec3(.55, .17, .20), smoothstep(-.10, .10, d.x)), pow(s, 95.) * .62);
  m += vec3(1., .72, .40) * (.16 * pow(s, 300.) + 1.2 * pow(s, 2800.)) * (1. + .2 * uBeat); return mix(w, m, uDay); }
// behind the letters it is a little darker, so that they can be read
float dimL(vec3 w) { vec2 p = uCam.xy + (w.xy - uCam.xy) * (${F(ZL)} - uCam.z) / min(w.z - uCam.z, -1.), q = abs(vec2(abs(p.x) - 7.6, p.y - 9.6)); return 1. - .50 * uLet * smoothstep(6., 3., max(q.x, q.y)); }
vec4 mistF(vec3 w) { vec3 v = w - uCam; float d = length(v), low = exp(-max(w.y + 40., 0.) * .11); return vec4(air(vec3(v.x / d, max(v.y / d, -.02), v.z / d)), 1. - exp(-max(d - uFoc * .92, 0.) * mix(.0048, .0019, uDay) - low * mix(1.2, .7, uDay))); }
vec3 mist(vec3 c, vec3 w) { vec4 m = mistF(w); return mix(c, m.rgb, m.a) * dimL(w); }
// light on a thing that is at w and looks to n
vec3 lit(vec3 w, vec3 n) { vec3 c = mix(vec3(.105, .125, .215) * (.60 + .40 * n.y), vec3(.17, .21, .31) * (.62 + .38 * n.y) + vec3(.13, .075, .055) * (.5 - .5 * n.y), uDay);
  c += uDay * (vec3(.88, .66, .42) * max(dot(n, vec3(-.40, .52, .755)), 0.) + vec3(1.1, .62, .30) * max(dot(n, vec3(.0, .28, -.96)), 0.));
  vec3 a = uG.xyz - w, b = uR.xyz - w; float la = dot(a, a), lb = dot(b, b); c += GOLD * uG.w * (.3 + .7 * max(dot(a, n), 0.) / sqrt(la + .01)) * .95 / (1. + la * .020) + ROSE * uR.w * (.3 + .7 * max(dot(b, n), 0.) / sqrt(lb + .01)) * .95 / (1. + lb * .020); return c; }
`;
  const FS = `precision highp float; out vec4 o; uniform highp float uT; ${NOISE}`;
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
    cell(6, () => { for (let i = 0; i < 5; i++) { const x = (i - 2) * 86 + 20 * rnd(), y = -40 + 90 * rnd(), k = 1 + 0.3 * rnd(); leaf(x * 0.6, 250, -1.57 + x * 0.004, 250, 11, 0.7); leaf(x * 0.6, 250, -1.57 - x * 0.006 + 0.15, 210, 10, 0.55); line(x * 0.6, 250, x, y, 7, 0.85, 0.3); petal(x, y, -1.57 - 0.42, 130 * k, 40, 0.80, 0.5); petal(x, y, -1.57 + 0.42, 130 * k, 40, 0.86, 0.5); petal(x, y, -1.57, 142 * k, 40, 1.0, 0.8); } }); }
  const atTex = new THREE.CanvasTexture(at); atTex.premultiplyAlpha = true; atTex.colorSpace = THREE.NoColorSpace; atTex.generateMipmaps = true; atTex.minFilter = THREE.LinearMipmapLinearFilter; atTex.anisotropy = 4; U.uAt.value = atTex;
  // reads one of them; q: 0..1 inside it; w: how wide the piece is in the world, d how far off
  const SPR = `uniform sampler2D uAt;
vec4 spr4(float i, vec2 q) { vec2 b = vec2(mod(i, 4.), floor(i / 4.)); vec2 uv = (b + vec2(q.x, 1. - q.y) * .984 + .008) / vec2(4., 2.); vec4 t = texture(uAt, vec2(uv.x, 1. - uv.y)); return vec4(t.rgb / max(t.a, .02), t.a); }
`;

  // ----- the rock: its grain is painted once
  const rkPic = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 4, depthBuffer: false, stencilBuffer: false });
  const rkScene = new THREE.Scene(); { const m = new THREE.Mesh(geoOf([["position", QUAD, 3]]), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, depthTest: false, depthWrite: false, vertexShader: "precision highp float; in vec3 position; out vec2 vP; void main() { vP = position.xy * 30.; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `precision highp float; in vec2 vP; out vec4 o; ${NOISE}
float hgt(vec2 p) { vec2 w = p + 2.2 * vec2(fb(p * .22), fb(p * .22 + 9.)); float st = fb(vec2(w.x * .10, w.y * .85)), cr = abs(fb(w * .34 + 20.) - .5), g = fb(w * 1.6); float pits = smoothstep(.62, .80, vn(w * 1.3 + 3.)); return st * .62 + g * .34 + .10 * smoothstep(0., .10, cr) - .06 * pits; }
void main() { float h = hgt(vP), e = .05; vec2 n = vec2(hgt(vP + vec2(e, 0.)) - h, hgt(vP + vec2(0., e)) - h) / e; float t = fb(vP * .5 + 40.); o = vec4(clamp(.5 - n * .46, 0., 1.), h, t); }` })); m.frustumCulled = false; rkScene.add(m); }
  const nz = (() => { const P = new Uint8Array(512); for (let i = 0; i < 256; i++) P[i] = P[i + 256] = Math.floor(rnd() * 256); const f = t => t * t * (3 - 2 * t); return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z), g = (i, j, k) => P[P[P[(X + i) & 255] + ((Y + j) & 255) & 255] + ((Z + k) & 255) & 255] / 255; return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w) - 0.5; }; })();

  // ----- the shape of the land: seen from before it is a heart; its upper part goes back in ledges, its lower part is hanging rock
  const hx = a => 16 * Math.pow(Math.sin(a), 3) * HD, hy = a => (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD + CY;
  let AT = 0; for (let a = 0; a < 1.5; a += 0.002) if (hy(a) > hy(AT)) AT = a;
  const YT = hy(Math.PI), YN = hy(0), YL = hy(AT), BH = 2.75;
  const inv = (y, a, b) => { for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if ((hy(m) > y) === (hy(a) > y)) a = m; else b = m; } return hx((a + b) / 2); };
  const TBN = 500, Xo = [], Xi = []; for (let i = 0; i <= TBN; i++) { const y = mix(YT, YL, i / TBN); Xo.push(inv(y, AT, Math.PI)); Xi.push(y > YN ? inv(y, AT, 0) : 0); }
  const tab = (T, y) => { const k = Math.min(TBN - 0.001, Math.max(0, (y - YT) / (YL - YT) * TBN)), i = Math.floor(k); return mix(T[i], T[i + 1], k - i); };
  const Dm = y => y < 6 ? 13.5 * Math.pow(Math.max(0, (y - YT) / (6 - YT)), 0.60) : 13.5 * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, (y - 6) / (YL + 1.5 - 6)), 1.6)), 0.85);
  const wob = (x, s) => 1.5 * nz(x * 0.15, s * 9 + 20, 1);
  // the front of the land at x (0 and up), y on side s: how far it stands out, how high it is on its ledge (1: the ledge itself), how far from the edge
  function front(x, y, s) {
    const xo = tab(Xo, y), xi = tab(Xi, y), k = sm((y - YN) / 3), p1 = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, x / (xo + 1e-4)), 2.5)), 0.55), c = Math.min(1, Math.abs((x - (xi + xo) / 2) / ((xo - xi) / 2 + 1e-4))), pr = mix(p1, Math.pow(1 - Math.pow(c, 2.5), 0.55), k);
    const up = sm((y - 0) / 2.5), Y = (y + wob(x, s)) / BH, b = Math.floor(Y), f = Y - b, yq = (b + sm((f - 0.80) / 0.20)) * BH - wob(x, s);
    const z = Dm(mix(y, yq, up)) * pr, r = mix(1, 0.35, up) * Math.min(1, pr * 1.6); return [z + r * (2.6 * nz(x * 0.20 * s + 7, y * 0.20, 5) + 1.3 * nz(x * 0.55 * s, y * 0.40, 9) + 0.6 * nz(x * 1.3 * s, y * 1.1, 2)), up > 0.5 ? f : 0.3, pr];
  }
  const jag = (y, z) => 1.0 * (Math.abs(((y * 0.42 + 0.3 * nz(y * 0.6, 3, 3) + 100) % 1) - 0.5) * 2 - 0.5) + 0.5 * nz(y * 1.1, z * 0.5, 4);
  const lay = (x, y, z, s) => { const e = 1 + 0.045 * nz(x * 0.5 * s + 3, y * 0.5, 7) * Math.min(1, x / 5); return [s * x * e + jag(y, 0) * Math.exp(-x / 2), y, z]; };
  const wakeH = (x, y, z, r) => T_JOIN + 0.25 + Math.hypot(x, (y - 13) * 1.05, (z - 9) * 0.6) * 0.135 + 0.45 * r;
  const rkVary = `out vec3 vW; out vec3 vN; out vec4 vK; out vec3 vL;`;
  // how land looks: rock with its grain, grass and flowers where it is flat and awake. k: side, the second it wakes, height on the ledge, how open; l: where it is on its own land
  const LAND = `uniform sampler2D uRk;
vec3 land(vec3 w, vec3 l, vec3 n, vec4 k, vec3 g) { vec3 an = abs(g); an = pow(an, vec3(5.)); an /= an.x + an.y + an.z; vec2 of = vec2(k.x * .37); vec4 sx = texture(uRk, l.zy / 34. + of), sy = texture(uRk, l.xz / 34. + of), sz = texture(uRk, l.xy / 34. + of), s = sx * an.x + sy * an.y + sz * an.z; sx.xy -= .5; sy.xy -= .5; sz.xy -= .5; vec3 b = (vec3(0., sx.y, sx.x) * an.x + vec3(sy.x, 0., sy.y) * an.y + vec3(sz.xy, 0.) * an.z) * 1.9;
  float e = sm5((uS - k.y) / 1.5), fl = smoothstep(.30, .62, g.y + (s.w - .5) * .7);
  vec3 c = mix(vec3(.12, .095, .080), vec3(.54, .42, .32), smoothstep(.25, .85, s.z)) * mix(vec3(.90, .92, 1.0), vec3(1.14, .98, .82), s.w); c *= .55 + .65 * smoothstep(.25, .62, s.z); c = mix(c * vec3(.80, .90, 1.10), c, .3 + .7 * uDay);
  float mo = max(fl, smoothstep(.52, .70, s.w + .25 * g.y + .10 * k.w)) ; vec3 gr = mix(vec3(.050, .115, .020), vec3(.200, .310, .055), s.z * .7 + .3 * vn(l.xz * 2.2)); c = mix(c, gr, mo * e * (fl > .5 ? 1. : .8));
  c = mix(c, vec3(.46, .50, .62) * (.6 + .5 * s.z), fl * (1. - e) * .55); // before: pale dust and frost on what is flat
  vec2 q = l.xz * 1.7 + l.y; vec2 id = floor(q); float r = h21(id + k.x); vec2 u = fract(q) - .5 - .25 * vec2(sin(r * 70.), cos(r * 90.)); c = mix(c, mix(side(l.x + (r - .5) * 5.), vec3(1., .92, .84), step(.8, r)), smoothstep(.26, .18, length(u)) * step(r, .55) * fl * e * smoothstep(.16, .06, uPx * length(w - uCam)));
  vec3 m = normalize(n + b * (1. - .6 * mo * e)); return c * lit(w, m) * k.w; }
`;
  { const NX = 58, NY = 230;
    [-1, 1].forEach(s => { const P = [], N = [], K = [], I = []; const add = (p, n, wk, f, ao) => { P.push(...p); N.push(...n); K.push(s, wk, f, ao); };
      for (let j = 0; j <= NY; j++) { const y = mix(YT + 0.02, YL - 0.02, j / NY), xi = tab(Xi, y), xo = tab(Xo, y); for (let i = 0; i <= NX; i++) { const u = i / NX, x = mix(xi, xo, y > YN ? 0.5 - 0.5 * Math.cos(u * Math.PI) : Math.sin(u * Math.PI / 2)), d = 0.05, q = front(x, y, s), p = lay(x, y, q[0], s), zx = (front(x + d, y, s)[0] - front(Math.max(0, x - d), y, s)[0]) / (x > d ? 2 * d : x + d), zy = (front(x, y + d, s)[0] - front(x, y - d, s)[0]) / (2 * d); let n = [-zx * s, -zy, 1]; const l = Math.hypot(...n); n = n.map(e => e / l);
          const low = sm((YT + 16 - y) / 16); add(p, n, wakeH(p[0], y, p[2], 0.3 + nz(x, y, 1)), q[1], (1 - 0.45 * low) * (0.62 + 0.38 * sm(q[1] * 3)) * (q[2] < 0.02 ? 0.8 : 1)); if (i < NX && j < NY) { const k = j * (NX + 1) + i; I.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); } } }
      // its back, plain; and the broken face where the other half fits
      const B = P.length / 3, bx = 20, by = 60; for (let j = 0; j <= by; j++) { const y = mix(YT + 0.02, YL - 0.02, j / by), xi = tab(Xi, y), xo = tab(Xo, y); for (let i = 0; i <= bx; i++) { const x = mix(xi, xo, 0.5 - 0.5 * Math.cos(i / bx * Math.PI)), z = -0.55 * front(x, y, s)[0] - 0.05, p = lay(x, y, z, s); add(p, [s * (x - (xi + xo) / 2) / (xo - xi + 0.1), 0.2, -0.8], 99, 0.3, 0.6); if (i < bx && j < by) { const k = B + j * (bx + 1) + i; I.push(k, k + 1, k + bx + 2, k, k + bx + 2, k + bx + 1); } } }
      const C = P.length / 3, cz = 16, cy = 80; for (let j = 0; j <= cy; j++) { const y = mix(YT + 0.02, YN, j / cy), z1 = front(0, y, s)[0]; for (let i = 0; i <= cz; i++) { const u = i / cz, z = mix(-0.55 * z1, z1, u), e = Math.min(1, 4 * u * (1 - u)) * Math.min(1, (YN - y) * 2); add([jag(y, 0) + 1.6 * e * nz(z * 0.35, y * 0.4, 2) + 0.7 * e * nz(z * 1.1, y * 1.2, 6), y, z], [-s, 0.1 + nz(z * 0.7, y * 0.7, 1), 1.3 * nz(z * 0.7, y * 0.7, 9)], 99, -1, 0.8); if (i < cz && j < cy) { const k = C + j * (cz + 1) + i; I.push(k, k + 1, k + cz + 2, k, k + cz + 2, k + cz + 1); } } }
      mesh(geoOf([["position", P, 3], ["normal", N, 3], ["aK", K, 4]], I), `in vec3 position; in vec3 normal; in vec4 aK; ${rkVary}void main() { vL = position; vW = mv(position, aK.x); vN = mr(normal, aK.x); vK = aK; gl_Position = pj(vW); }`,
        `in vec3 vW; in vec3 vN; in vec4 vK; in vec3 vL; ${LAND}void main() { vec3 n = normalize(vN); vec3 c = land(vW, vL, n, vK, n);
  // light runs down the seam when the halves close
  float t = uS - ${F(T_JOIN - 0.15)}, sd = exp(-abs(vL.x) * mix(1.9, .55, clamp(t * .6, 0., 1.))), run = smoothstep(0., .25, t - (13. - vL.y) * .035) * exp(-max(t - .5, 0.) * 1.1); c += (side(vL.x * 2.) * .7 + vec3(.5, .36, .22)) * sd * run * 2.2; o = vec4(mist(c, vW) * uLight, 1.); }`); }); }

  // ----- the floating stones: some along his way, the others round about, near and far
  const IS = []; const isle = (x, y, z, r, wk) => { IS.push([x, y, z, r, (x > -40 && z > 0 && y > -20 ? 4 : 2) + rnd(), wk]); };
  { const n = 8; for (let i = 0; i < n; i++) { const u = 0.10 + 0.80 * i / (n - 1), p = wayP(u); let t = 0; while (walkE(t) < u) t += 0.02; isle(p[0] + (i % 2 ? 2.2 : -1.8) + rnd() - 0.5, p[1] - 3.1 - rnd() * 0.8, p[2] - 1 - rnd() * 2, 2.3 + 1.7 * rnd(), t - 0.6); }
    const O = [[-30, 25, -40, 4.5], [31, 27, -30, 5], [-34, 2, -46, 6], [33, 5, -26, 5], [26, -15, -8, 4.2], [-27, -17, -20, 5], [41, -8, -70, 8], [-48, 14, -90, 9], [50, 20, -110, 10], [-22, 33, -70, 5], [20, 35, -60, 4.5], [-60, -8, -140, 13], [66, -2, -150, 12], [-86, 30, -190, 14], [92, 34, -200, 14], [15, -21, 22, 2.6], [-15, -23, 18, 2.4], [-110, 4, -40, 9], [-92, -30, 0, 7], [-84, -2, -10, 6], [-50, -34, 20, 5], [-28, -26, 44, 3.4], [-90, -44, 60, 7], [-47, -38, 74, 4]];
    O.forEach(q => isle(q[0], q[1], q[2], q[3], T_JOIN + 1.4 + Math.hypot(q[0], q[1], q[2]) * 0.014)); }
  { const S = [], I = [], a = 40, b = 22; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { S.push(i / a * 6.28318, j / b, 0); if (i < a && j < b) { const k = j * (a + 1) + i; I.push(k, k + 1, k + a + 2, k, k + a + 2, k + a + 1); } }
    const g = geoOf([["position", S, 3]], I, true); inst(g, [["aA", IS.flatMap(q => q.slice(0, 4)), 4], ["aB", IS.flatMap(q => q.slice(4)), 2]], IS.length);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}${rkVary}
vec3 at(float a, float v) { vec2 d = vec2(cos(a), sin(a)); float s = aB.x * 91., rim = 1. + .55 * (vn(d * 1.1 + s) - .5) + .30 * (vn(d * 2.7 + s) - .5); float r, y; if (v < .4) { r = v / .4; y = .10 * (1. - r * r) + .10 * (vn(d * r * 2.4 + s * 3.) - .5) * (1. - r * r); } else { float u = (v - .4) / .6; float kk = fract(s * 1.7); r = (1. - .10 * smoothstep(0., .12, u)) * mix(pow(1. - u, .55), pow(1. - u, 1.25) * .75 + .25 * sqrt(1. - u), kk); y = -(1.0 + .9 * fract(s * 2.3)) * u - .16 * smoothstep(0., .10, u); r *= 1. + (1.0 * (vn(d * 1.6 + s + u * 3.1) - .5) + .7 * (vn(d * 4. + s + vec2(0., u * 6.)) - .5)) * smoothstep(0., .2, u); } return vec3(d.x * r * rim, y, d.y * r * rim) * aA.w; }
void main() { vec3 p = at(position.x, position.y), q = at(position.x + .04, position.y), r = at(position.x, position.y + (position.y > .5 ? -.02 : .02)); vec3 n = cross(q - p, r - p); n = normalize(n + vec3(0., 1e-5, 0.)) * (position.y > .5 ? -1. : 1.); if (position.y < .4 && n.y < 0.) n = -n; if (position.y > .45 && dot(n.xz, p.xz) < 0.) n = -n; vL = p + aA.xyz; vW = mv(vL, aB.x); vN = n; vK = vec4(aB, 0., position.y < .4 ? 1. : mix(1., .5, position.y)); gl_Position = pj(vW); }`,
      `in vec3 vW; in vec3 vN; in vec4 vK; in vec3 vL; ${LAND}void main() { vec3 n = normalize(vN); o = vec4(mist(land(vW, vL, n, vK, n), vW) * uLight, 1.); }`); }

  // ----- the trees: a stem, bare twigs before, a crown of blossom after; hanging blossom on the rock; bushes on the edge; grass and flowers on the ledges
  const SA = [], SB = [], SN = [], SC = [], TA = [], TB = [], GA = [], GB = [];
  // a piece of blossom or leaf: where, which picture, how large, how it leans, which way it looks out, its land, when it wakes
  const spr = (p, ty, s, a, n, sd, wk) => { SA.push(p[0], p[1], p[2], rnd()); SB.push(ty, s, a, rnd()); SN.push(...n); SC.push(sd, wk); };
  const tree = (p, h, sd, wk, m, big) => { const lx = (rnd() - 0.5) * 0.5 * h, lz = 0.12 * h * rnd(); TA.push(p[0], p[1] - 0.3, p[2], h); TB.push(lx, lz, sd, wk); const R = h * (0.40 + 0.10 * rnd());
    for (let i = 0; i < m; i++) { const a = rnd() * 6.283, v = Math.acos(1 - 1.7 * rnd()), r = 0.6 + 0.4 * rnd(), d = [Math.sin(v) * Math.cos(a), Math.cos(v), Math.sin(v) * Math.sin(a)]; spr([p[0] + lx + d[0] * R * 1.12 * r, p[1] + h * 0.80 + d[1] * R * 0.85 * r, p[2] + lz + d[2] * R * r], rnd() < 0.18 ? 2 : 1, R * (0.62 + 0.30 * rnd()) * (big || 1), rnd() * 6.28, d, sd, wk + 0.35 + 0.8 * rnd()); }
    if (rnd() < 0.55) for (let i = 0; i < 4; i++) { const a = rnd() * 6.283; spr([p[0] + lx + Math.cos(a) * R * 0.9, p[1] + h * 0.62, p[2] + lz + Math.sin(a) * R * 0.9], 0, R * 0.75, 0, [Math.cos(a), -0.4, Math.sin(a)], sd, wk + 0.9 + 0.6 * rnd()); } };
  const spots = []; const free = (p, d) => spots.every(q => Math.hypot(q[0] - p[0], q[1] - p[1], (q[2] - p[2]) * 0.8) > d);
  for (let i = 0; i < 9000 && spots.length < 168; i++) { const s = i % 2 ? 1 : -1, y = mix(1, YL - 0.5, Math.pow(rnd(), 0.85)), xi = tab(Xi, y), xo = tab(Xo, y), x = mix(xi, xo, 0.04 + 0.92 * rnd()), q = front(x, y, s); if (q[1] < 0.90 || q[2] < 0.2) continue; const p = lay(x, y, q[0], s); if (Math.abs(p[0]) < 2.6 && y < YN + 4) continue; if (!free(p, 1.75)) continue; spots.push(p); const h = (2.5 + 1.5 * rnd()) * mix(1, 0.72, sm((y - 13) / 6)); tree(p, h, s, wakeH(...p, rnd()), 15); }
  // the edge of the heart, from the notch round to below its widest place: low bushes; lower down blossom that hangs
  for (let i = 0; i < 620; i++) { const s = i % 2 ? 1 : -1, a = 0.16 + 2.1 * (i + rnd()) / 620, k = 0.90 + 0.10 * rnd(), y = Math.min(YL, CY + 2 + (hy(a) - CY - 2) * k), x = hx(a) * k, z = front(x, y, s)[0] * 0.8 + 0.6 * rnd(), p = lay(x, y, z, s); spr(p, rnd() < 0.72 ? 1 : 2, 0.8 + 0.6 * rnd(), rnd() * 6.28, [s * Math.sin(a), Math.cos(a) * 0.6, 0.8], s, wakeH(...p, rnd())); }
  for (let i = 0; i < 1900; i++) { const s = i % 2 ? 1 : -1, y = mix(YT + 1, 13, Math.pow(rnd(), 0.75)), xo = tab(Xo, y), x = xo * (0.06 + 0.93 * Math.pow(rnd(), 0.8)), q = front(x, y, s); if (nz(x * 0.32 * s + (s > 0 ? 40 : 71), y * 0.13, 3) < (y > 3 ? 0.0 : -0.09) || (q[1] > 0.7 && y > 1)) continue; const p = lay(x, y, q[0] + 0.35, s); if (Math.abs(p[0]) < 1.4) continue; spr(p, rnd() < 0.62 ? 0 : 2, 0.9 + 0.9 * rnd(), 0, [0.3 * s * x / xo, -0.1, 1], s, wakeH(...p, rnd())); }
  // on the floating stones
  IS.forEach((q, i) => { const n = q[3] > 7 ? 5 : q[3] > 3.6 ? 3 : 1 + (i % 2), k0 = rnd() * 6; for (let k = 0; k < n; k++) { const a = k0 + k * 2.4, r = q[3] * (n > 1 ? 0.45 : 0.2), h = q[3] > 7 ? q[3] * (0.40 + 0.2 * rnd()) : 1.9 + 1.5 * rnd(); tree([q[0] + Math.cos(a) * r, q[1] + 0.05 * q[3], q[2] + Math.sin(a) * r * 0.7], h, q[4], q[5] + 0.3 * rnd(), q[3] > 7 ? 12 : 13, 1.1); }
    for (let k = 0; k < 9; k++) { const a = rnd() * 6.283; spr([q[0] + Math.cos(a) * q[3] * 0.92, q[1] - 0.12 * q[3], q[2] + Math.sin(a) * q[3] * 0.9 + 0.2], rnd() < 0.6 ? 0 : 2, q[3] * (0.17 + 0.1 * rnd()) + 0.25, 0, [Math.cos(a), 0, Math.sin(a)], q[4], q[5] + 0.4 + 0.7 * rnd()); }
    for (let k = 0; k < 22; k++) { const a = rnd() * 6.283, r = q[3] * 0.85 * Math.sqrt(rnd()); GA.push(q[0] + Math.cos(a) * r, q[1] + 0.02, q[2] + Math.sin(a) * r, rnd()); GB.push(rnd() < 0.5 ? 4 : 5, 0.7 + 0.5 * rnd() + 0.05 * q[3], q[4], q[5] + 0.2 + 0.6 * rnd()); } });
  for (let i = 0, k = 0; i < 20000 && k < 1100; i++) { const s = i % 2 ? 1 : -1, y = mix(0.6, YL - 0.4, rnd()), x = mix(tab(Xi, y), tab(Xo, y), 0.01 + 0.97 * rnd()), q = front(x, y, s); if (q[1] < 0.84) continue; const p = lay(x, y, q[0], s); GA.push(p[0], p[1] - 0.12, p[2] + 0.1, rnd()); GB.push(rnd() < 0.42 ? 4 : 5, 0.75 + 0.55 * rnd(), s, wakeH(...p, rnd())); k++; }
  { const S = [], I = [], a = 7, b = 6; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { S.push(i / a * 6.28318, j / b, 0); if (i < a && j < b) { const k = j * (a + 1) + i; I.push(k, k + 1, k + a + 2, k, k + a + 2, k + a + 1); } }
    const g = geoOf([["position", S, 3]], I, true); inst(g, [["aA", TA, 4], ["aB", TB, 4]], TA.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; out vec3 vW; out vec3 vN; void main() { float s = position.y, a = position.x; vec3 c = aA.xyz + vec3(aB.x * s * s + .06 * aA.w * sin(s * 5. + aA.x), aA.w * .82 * s, aB.y * s); float r = aA.w * .058 * (1. - .7 * s) * (1. + .9 * exp(-s * 12.)); vN = mr(vec3(cos(a), .1, sin(a)), aB.z); vW = mv(c + vec3(cos(a), 0., sin(a)) * r, aB.z); gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; void main() { vec3 n = normalize(vN); float b = vn(vW.xy * vec2(6., 2.)); vec3 c = mix(vec3(.060, .042, .034), vec3(.20, .145, .11), b); o = vec4(mist(c * lit(vW, n), vW) * uLight, 1.); }`);
    const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aA", TA, 4], ["aB", TB, 4]], TA.length / 4);
    mesh(h, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec2 vP; out vec3 vW; out float vL; void main() { float e = sm5((uS - aB.w - .4) / 1.2); if (e >= 1.) HIDE vec3 c = mv(aA.xyz + vec3(aB.x * .5, aA.w * .42, aB.y * .5), aB.z), f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r); vP = position.xy * .5 + .5; if (fract(aA.x * 3.3) > .5) vP.x = 1. - vP.x; vW = c + (r * position.x * .52 + u * vP.y * 1.05) * aA.w * (1. - .4 * e); vL = log2(max(uPx * length(uCam - c) * 512. / aA.w, 1.)); gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; in float vL; ${SPR}void main() { vec4 t = spr4(3., vP); if (t.a * (1. + .30 * vL) < .42) discard; vec3 c = mix(vec3(.17, .135, .13), vec3(.60, .64, .78), smoothstep(.2, .7, t.b)) * (.5 + .7 * t.r); o = vec4(mist(c * lit(vW, normalize(vec3(0., .7, .6))), vW) * uLight, 1.); }`); }
  { const O = []; for (let i = 0; i < SA.length / 4; i++) O.push(i); O.sort((p, q) => SA[q * 4 + 2] - SA[p * 4 + 2]); [[SA, 4], [SB, 4], [SN, 3], [SC, 2]].forEach(([Q, n]) => { const c = Q.slice(); O.forEach((o, i) => { for (let j = 0; j < n; j++) Q[i * n + j] = c[o * n + j]; }); });   // the nearest first: what they hide need not be drawn
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", SA, 4], ["aB", SB, 4], ["aN", SN, 3], ["aC", SC, 2]], SA.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; in vec3 aN; in vec2 aC; ${NOISE}out vec2 vP; flat out vec4 vK; out float vL; flat out vec3 vC; flat out vec3 vG; flat out vec4 vF; void main() { float e = sm5((uS - aC.y) / 1.3), ty = aB.x; if (e <= .01) HIDE vec3 c = mv(aA.xyz, aC.x); if (off(c, aB.y * 2.)) HIDE c += vec3(sin(uT * .8 + aA.x * .5 + aA.y * .3), .4 * sin(uT + aA.y), 0.) * .05;
  vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r); float s = aB.y * e; vP = position.xy * .5 + .5; vec2 q = position.xy; if (ty < .5) { float sw = .13 * sin(uT * 1.1 + aA.x * .5 + aA.w * 9.); q = vec2(q.x * .25 + (q.y - 1.) * sw, q.y - .9); vP.x = .5 + (vP.x - .5) * .43; } else { float a = aB.z + .05 * sin(uT + aA.w * 20.); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * .80; } vec3 vW = c + (r * q.x + u * q.y) * s; vK = vec4(ty, aA.w, aB.w, aA.x); vL = log2(max(uPx * length(uCam - c) * 512. / (aB.y * 1.6), 1.)); gl_Position = pj(vW);
  // its colour, its light and the mist before it are worked out once for each piece
  float x = aA.x + (aA.w - .5) * 2.6, sx = smoothstep(-1.6, 1.6, x); vec3 k = mix(mix(vec3(1., .46, .030), vec3(1., .70, .15), aB.w), mix(vec3(.94, .11, .30), vec3(1., .36, .55), aB.w), sx); if (ty < .5) k = mix(k, mix(vec3(1., .58, .05), vec3(.86, .18, .52), sx), .6); k = mix(k, vec3(1., .90, .82), aA.w > .90 ? .6 : .03);
  vec3 gn = mix(vec3(.060, .150, .022), vec3(.200, .330, .050), aB.w) * 1.15; float ao = .24 + .80 * smoothstep(-.7, 1.15, aN.y * .8 + aN.z * .7 + .2); vec3 n = normalize(mr(aN, aC.x) * 1.1 + vec3(0., 0., .45)), l = lit(c, n) * ao + uDay * vec3(1., .66, .36) * .30 * smoothstep(-.2, 1., aN.y - aN.z * .6);
  vC = k * l * 1.12 + k * .06 * uBeat; vG = gn * l; vF = mistF(c); float dm = dimL(c) * uLight; vC *= dm; vG *= dm; vF.rgb *= dm; }`,
      `in vec2 vP; flat in vec4 vK; in float vL; flat in vec3 vC; flat in vec3 vG; flat in vec4 vF; ${SPR}void main() { vec4 t = spr4(vK.x, vP); if (t.a * (1. + .22 * vL) < .45) discard; vec3 c = mix(mix(vC, vec3(dot(vC, vec3(.45))) + vC * .2, .7 * t.b * step(t.g, .5)), vG, t.g) * (.32 + .78 * t.r * t.r) * (.86 + .28 * vP.y); o = vec4(mix(c, vF.rgb, vF.a), 1.); }`); }
  { const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", GA, 4], ["aB", GB, 4]], GA.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec2 vP; flat out vec4 vK; out float vL; flat out vec3 vC; flat out vec4 vF; void main() { float e = sm5((uS - aB.w) / 1.1); if (e <= .01) HIDE vec3 c = mv(aA.xyz, aB.z); if (off(c, aB.y * 2.)) HIDE vec3 f = uCam - c; f.y = 0.; f = normalize(f); vec3 r = vec3(f.z, 0., -f.x); vP = vec2(position.x * (aA.w > .5 ? 1. : -1.), position.y) * .5 + .5; float y = position.y * .5 + .5; vec3 vW = c + (r * (position.x * .55 + .10 * y * sin(uT * 1.2 + aA.x + aA.z * .2)) + vec3(0., y, 0.)) * aB.y * e; vC = lit(c, normalize(vec3(0., .8, .5))); vF = mistF(c); vK = vec4(aB.x, aA.w, aA.x, e); vL = log2(max(uPx * length(uCam - c) * 512. / aB.y, 1.)); gl_Position = pj(vW); }`,
      `in vec2 vP; flat in vec4 vK; in float vL; flat in vec3 vC; flat in vec4 vF; ${SPR}void main() { vec4 t = spr4(vK.x, vP); if (t.a * (1. + .25 * vL) < .45) discard; vec3 k = fract(vK.y * 7.) > .35 ? side(vK.z) : fract(vK.y * 7.) > .16 ? vec3(.42, .34, .95) : vec3(1., .92, .84), gn = mix(vec3(.050, .120, .020), vec3(.200, .310, .050), fract(vK.y * 13.)); k = mix(k, vec3(1., .93, .80), t.b * .8); vec3 c = mix(k, gn, t.g) * (.35 + .75 * t.r) * min(vC, vec3(1.3)) * (.55 + .7 * vP.y); o = vec4(mix(c, vF.rgb, vF.a) * uLight, 1.); }`); }

  // ----- the water: a spring where the halves meet, that falls from ledge to ledge; thinner falls on both sides. All fall into the cloud
  { const P = [], K = [], M = [], I = []; const fall = (x, s, y0, w, on) => { let z = -99, L = 0, py = y0, pz = 0, first = true; const B = P.length / 3, pts = []; for (let y = y0; y > -40; y -= y > YT ? 0.24 : 1.4) { const xo = tab(Xo, y), inn = y > YT && x < xo - 0.1; if (inn) z = Math.max(z, front(x, y, s)[0] + 0.32); if (!first) L += Math.hypot(py - y, z - pz); first = false; py = y; pz = z; let yo = y0; while (yo > YT && x < tab(Xo, yo)) yo -= 0.3; const jx = lay(x, Math.max(y, yo), z, s)[0]; pts.push([x < 0.1 ? 0 : jx, y, z, L, Math.max(0, yo - y)]); }
      pts.forEach((p, i) => { [-1, 1].forEach(q => { P.push(p[0], p[1], p[2]); K.push(q, p[3], on, p[4]); M.push(w * (0.8 + 0.25 * Math.sin(i * 0.31 + x)), x < 0.1 ? 1 : s, rnd() * 0 + x * 3.7 + (s > 0 ? 9 : 0)); }); if (i) { const k = B + i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } }); };
    fall(0, 1, YN + 0.6, 1.25, T_JOIN + 0.5); [[4.6, 12.6, 0.42, 1.6], [9.6, 9.8, 0.55, 2.2], [13.0, 7.0, 0.42, 2.8]].forEach(q => { fall(q[0], -1, q[1], q[2], T_JOIN + q[3]); fall(q[0] - 0.7, 1, q[1] - 0.8, q[2] * 1.1, T_JOIN + q[3] + 0.3); });
    mesh(geoOf([["position", P, 3], ["aK", K, 4], ["aM", M, 3]], I), `in vec3 position; in vec4 aK; in vec3 aM; out vec4 vK; out vec3 vW; flat out float vS; void main() { vec3 c = mv(position, aM.y); c.x += aK.x * aM.x * (1. + .05 * aK.w); vW = c; vK = vec4(aK.xy, aK.z, aK.w); vS = aM.z; gl_Position = pj(c); }`, `in vec4 vK; in vec3 vW; flat in float vS; void main() { float on = clamp((uS - vK.z) * 11. - vK.y, 0., 1.); if (on <= 0.) discard; float a1 = vn(vec2(vK.x * 2.6 + vS, vK.y * .42 - uT * 3.6)), a2 = vn(vec2(vK.x * 6. + vS, vK.y * 1.1 - uT * 7.)), s = a1 * .6 + a2 * .4; float a = smoothstep(1., .40, abs(vK.x) + .55 * (1. - s)) * on * (.42 + .75 * smoothstep(.30, .75, s)) * exp(-vK.w * .085); a *= smoothstep(-42., -30., vW.y); a = min(a, 1.); vec3 c = (side(vW.x * .8) * .30 + vec3(.56, .64, .70)) * (.12 + .92 * uDay) * (.60 + .55 * s) + side(vW.x) * .10; o = vec4(c * a * dimL(vW) * uLight, a * .80); }`, { blend: 1, order: 5 }); }

  // ----- the sky, the stars, the sun, and the sea of cloud under it all
  mesh(geoOf([["position", QUAD, 3]]), `uniform vec3 uCam; in vec3 position; out vec3 vW; void main() { vW = vec3(uCam.x + position.x * 620., uCam.y + position.y * 620., uCam.z - 640.); gl_Position = pj(vW); }`, `in vec3 vW;
float hg(vec2 p) { return fb(p * .034 + vec2(uT * .010, 0.)) * .72 + fb(p * .115 + vec2(3., uT * .016)) * .30; }
void main() { vec3 v = vW - uCam, d = normalize(v); vec3 c = air(d); 
  if (d.y > -.02) { vec2 st = d.xy / -d.z * 210.; vec2 id = floor(st); float r = h21(id); vec2 q = fract(st) - .5 - .3 * vec2(sin(r * 60.), cos(r * 80.)); c += (1. - uDay) * step(.90, r) * smoothstep(.20, .02, length(q)) * (.35 + .65 * fract(r * 51.)) * (.7 + .3 * sin(uT * 2. + r * 90.)) * smoothstep(.0, .16, d.y) * vec3(.85, .90, 1.);
    // thin high clouds
    float cl = fb(vec2(d.x * 26. + uT * .02, d.y * 90.)), c2 = fb(vec2(d.x * 26. + uT * .02 + .2, d.y * 90. - .5)); vec3 hc = mix(vec3(.10, .10, .17), mix(vec3(.66, .40, .24), vec3(.62, .30, .30), smoothstep(-.12, .12, d.x)), uDay); c = mix(c, hc * (.75 + 1.6 * clamp(cl - c2 + .1, 0., .3)), smoothstep(.46, .78, cl) * .62 * smoothstep(.015, .10, d.y)); }
  if (d.y < -.004) { float t0 = (${F(CLOUD)} - uCam.y) / d.y, dt = 15. / -d.y / 9., t = t0, h = 0., y = 0.; vec2 p; float hit = 0., pd = -1.; for (int i = 0; i < 9; i++) { p = uCam.xz + d.xz * t; y = -15. * float(i) / 9.; h = (hg(p) - .52) * 34. - 7.; if (h > y) { hit = 1.; break; } pd = y - h; t += dt; } if (hit > .5 && pd > 0.) t -= dt * clamp((h - y) / (h - y + pd), 0., 1.); p = uCam.xz + d.xz * t;
    float h0 = hg(p), sl = h0 - hg(p + vec2(2., 7.)), sz = h0 - hg(p + vec2(6., -3.)), hi = smoothstep(.30, .72, h0); vec3 lo = mix(vec3(.018, .022, .055), vec3(.115, .100, .185), uDay), up = mix(vec3(.105, .115, .215), mix(vec3(.58, .37, .23), vec3(.54, .29, .29), smoothstep(-60., 60., p.x)), uDay); vec3 cc = mix(lo, up, clamp(hi * .62 + sl * 1.7 * uDay + sz * 1.2 + .10, 0., 1.)); float dc = length(p - uCam.xz);
    vec3 gl = vec3(p.x, ${F(CLOUD - 5)}, p.y); vec3 a = uG.xyz - gl, b = uR.xyz - gl; cc += GOLD * uG.w * 1.2 / (1. + dot(a, a) * .006) * (1. - uDay) * .30; cc += vec3(.9, .5, .25) * uDay * .16 * exp(-abs(p.x) * .02) * smoothstep(.45, .7, h0);
    c = mix(cc, c, 1. - exp(-dc * dc * mix(.0000050, .0000028, uDay))); }
  o = vec4(c * uLight, 1.); }`, { order: 4 });

  // ----- banks of cloud that drift between the stones, the farthest first
  { const A = [], B = []; const put = (x, y, z, w, h, a) => { A.push(x, y, z, w); B.push(h, a, rnd()); };
    [[-60, -16, -180, 70, 0.30, 0.6], [70, -10, -170, 74, 0.30, 0.6], [0, -22, -120, 90, 0.24, 0.6], [-50, 22, -120, 44, 0.24, 0.35], [52, 30, -130, 46, 0.24, 0.35], [-44, -14, -60, 40, 0.30, 0.7], [44, -18, -50, 42, 0.30, 0.7], [-120, -20, -60, 60, 0.30, 0.7], [30, -26, -14, 32, 0.34, 0.75], [-28, -28, -10, 32, 0.34, 0.75], [-76, -26, 10, 30, 0.34, 0.7], [-100, -34, 30, 34, 0.34, 0.8], [0, -36, 6, 40, 0.32, 0.8], [-40, -28, 26, 24, 0.36, 0.6], [22, -33, 30, 30, 0.34, 0.75], [-20, -34, 34, 30, 0.34, 0.75], [-58, -34, 58, 24, 0.40, 0.7], [-82, -40, 74, 30, 0.40, 0.8], [-34, -31, 60, 22, 0.36, 0.55], [8, -40, 52, 34, 0.34, 0.8]].forEach(q => put(...q));
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 3]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec3 aB; ${NOISE}out vec2 vP; out vec3 vW; flat out vec3 vK; void main() { vec3 c = aA.xyz + vec3(3. * sin(uT * .07 + aB.z * 30.), .5 * sin(uT * .2 + aB.z * 9.), 0.); vP = position.xy; vW = c + vec3(position.x * aA.w, position.y * aA.w * aB.x, 0.); vK = vec3(aB.y * smoothstep(22., 60., uCam.z - c.z), aB.z * 40., aB.x); gl_Position = pj(vW); }`, `in vec2 vP; in vec3 vW; flat in vec3 vK; void main() { vec2 q = vec2(vP.x, vP.y * (vP.y < 0. ? 1.5 : 1.)); float r = length(q); if (r > 1.) discard; vec2 p = vec2(vP.x * 5. / vK.z * .34, vP.y * 5. * .34) * 1.25 + vK.y + vec2(uT * .03, 0.); float n = fb(p), n2 = fb(p + vec2(-.25, .55)), a = smoothstep(.18, .62, n * 1.15 + (1. - r) * .75 - .52) * smoothstep(1., .6, r) * vK.x; vec3 lo = mix(vec3(.022, .028, .064), vec3(.17, .145, .24), uDay), up = mix(vec3(.100, .112, .205), mix(vec3(.58, .39, .26), vec3(.55, .32, .32), smoothstep(-40., 40., vW.x)), uDay); vec3 c = mix(lo, up, clamp(.35 + .45 * vP.y + 2.6 * (n - n2), 0., 1.)); vec3 g = uG.xyz - vW; c += GOLD * uG.w * .35 * (1. - .8 * uDay) / (1. + dot(g, g) * .012); o = vec4(c * a * uLight, a); }`, { blend: 1, order: 6 }); }

  // ----- the sun's rays behind the land
  mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; out vec2 vP; void main() { vP = position.xy; gl_Position = pj(vec3(position.x * 44., 15. + position.y * 44., -26.)); }`, `in vec2 vP; void main() { float r = length(vP), a = atan(vP.y, vP.x), y = .5 * vn(vec2(a * 5. + 30., uT * .10)) + .5 * vn(vec2(a * 12. + 60., 9. - uT * .14)); float v = smoothstep(1., .2, r) * (.10 + .60 * smoothstep(.40, .76, y)) * .20 * uDay * (1. + .25 * uBeat) * smoothstep(-.35, .1, vP.y); o = vec4((side(vP.x * 26.) * .45 + vec3(.55, .42, .26)) * v * uLight, 0.); }`, { blend: 1, order: 5 });
  // ----- the two: a bright heart of light in a round glow
  { const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy * 7.; vI = aI; vA = q.w; gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .6 * uDay) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uDay); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

  // ----- sparks behind him; sparks out of the seam; petals on the wind; motes
  { const A = [], B = []; for (let i = 0; i < 300; i++) { A.push(rnd(), rnd(), rnd(), 0); B.push(rnd(), rnd()); } for (let i = 0; i < 260; i++) { A.push(rnd(), rnd(), rnd(), 1); B.push(rnd(), rnd()); } for (let i = 0; i < 260; i++) { A.push((rnd() - 0.5) * 60, rnd(), 2 + 26 * rnd(), 2); B.push(rnd(), rnd()); } for (let i = 0; i < 160; i++) { A.push((rnd() - 0.5) * 60, (rnd() - 0.5) * 60, 30 * rnd(), 3); B.push(rnd(), rnd()); }
    const W = []; for (let i = 0; i <= 16; i++) W.push(wayP(walkE(T_GO + (T_MEET - T_GO) * i / 16))); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}const vec3 WY[17] = vec3[17](${W.map(p => "vec3(" + p.map(e => F(e)).join(",") + ")").join(",")});
out vec2 vP; flat out vec4 vK; flat out float vM; void main() { vec3 c, k; float a, w; vM = aA.w; vP = position.xy;
  if (aA.w < .5) { float L = 1.1 + 1.4 * aA.y, tt = fract(aA.x + uT / L), b = (uS - tt * L - ${F(T_GO)}) / ${F(T_MEET - T_GO)}; if (b < .01 || b > 1.) HIDE float x = b * 16.; int i = int(min(x, 15.)); c = mix(WY[i], WY[i + 1], x - float(i)) + (vec3(aA.z, fract(aA.z * 17.), fract(aA.z * 31.)) - .5) * (1. + 2.8 * tt) - vec3(0., 2.4 * tt * tt, 0.); a = (1. - tt) * .9; k = GOLD; w = .11; }
  else if (aA.w < 1.5) { float t = (uS - ${F(T_JOIN)} - aB.y * .5) / (1.2 + 1.2 * aB.x); if (t < 0. || t > 1.) HIDE float q = 1. - (1. - t) * (1. - t); c = vec3((aA.x - .5) * 22. * q, mix(-8., 14., aA.y) + (aA.z - .3) * 9. * q - 5. * t * t, 13. + 9. * aB.x * q); a = (1. - t) * 1.1; k = mix(side(aA.x * 8. - 4.), vec3(1., .85, .6), .4); w = .13; }
  else if (aA.w < 2.5) { float on = sm5((uS - ${F(T_JOIN + 2)} - aB.y * 2.) / 1.5), h = fract(aA.y - uT * (.028 + .02 * aB.y)); if (on <= 0.) HIDE c = vec3(aA.x + 5. * sin(uT * .3 + aB.y * 30. + h * 5.), -30. + 58. * h, aA.z); float q = uT * (1. + aB.y) + aB.y * 40.; vec3 p = vec3(position.x * .7, position.y * cos(q), position.y * sin(q)) * .34 * on * smoothstep(0., .05, h); vK = vec4(mix(side(aA.x), vec3(1., .88, .78), .3 * fract(aB.y * 7.)) * (.2 + .65 * uDay), 1.); gl_Position = pj(c + p); return; }
  else { c = vec3(aA.xy, aA.z) + sin(vec3(1., 2., 3.) * aB.y * 40. + uT * .4); a = uDay * (.25 + .25 * sin(uT + aB.y * 80.)); k = side(c.x) + .25; w = .08; }
  if (a < .01) HIDE vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); float w0 = length(uCam - c) * uPx * 1.1; w = max(w, w0); vK = vec4(k, a); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * w * 1.6); }`, `in vec2 vP; flat in vec4 vK; flat in float vM; void main() { float r = dot(vP, vP); if (r > 1.) discard; if (vM > 1.5 && vM < 2.5) { o = vec4(vK.rgb * uLight, 1.); return; } float a = (1. - r) * (1. - r) * vK.a; o = vec4(vK.rgb * 1.7 * a * uLight, a * .3); }`, { blend: 1, order: 8 }); }

  // ----- white birds
  { const A = []; for (let i = 0; i < 16; i++) A.push(rnd(), rnd(), rnd(), i / 16); const P = [0, 0, 0.5, 0, 0, -0.5, 1, 0, -0.1, 1, 0, -0.1, 0, 0, -0.5, 2.1, 0, -0.6, 0, 0, 0.5, 0, 0, -0.5, -1, 0, -0.1, -1, 0, -0.1, 0, 0, -0.5, -2.1, 0, -0.6, 0.13, 0.05, -0.3, -0.13, 0.05, -0.3, 0, 0.05, 0.9, 0.12, 0, -0.4, -0.12, 0, -0.4, 0, 0, -1.1]; const g = geoOf([["position", P, 3]], null, true); inst(g, [["aA", A, 4]], 16);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out float vS; vec3 at(float t) { float in1 = sm5((uS - ${F(T_JOIN + 2)} - aA.w * 2.5) / 3.), a = t * (.34 + .10 * aA.x) + aA.w * 6.283; vec3 c = vec3(cos(a) * (20. + 9. * aA.y), 2. + 20. * aA.z + 1.5 * sin(t * .6 + aA.x * 9.), 22. + sin(a) * 14.); return mix(vec3(0., 20., -200.), c, in1); } void main() { if (uS < ${F(T_JOIN + 2)} + aA.w * 2.5) HIDE vec3 c = at(uT), f = normalize(at(uT + .05) - c + 1e-5), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r); float fl = sin(uT * (7. + 3. * aA.x) + aA.y * 20.) * (.5 + .5 * sin(uT * .7 + aA.x * 30.)); vec3 p = position * .62; p.y += abs(p.x) * fl * .7; vS = .8 + .2 * fl; gl_Position = pj(c + r * p.x + u * p.y + f * p.z); }`, `in float vS; void main() { o = vec4(vec3(1., .95, .90) * vS * uLight, 1.); }`); }

  // ----- the letters: small white hearts that settle before the sky
  { const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const A = []; lets.forEach(l => A.push(l[0], l[1], l[2], rnd())); const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4]], lets.length);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.z) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * .62 * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; vec3 w = mix(vec3(aA.x * 1.4, 27., 22.), vec3(aA.xy, ${F(ZL)}), e) + p; w.y += .05 * sin(uT * 1.3 + aA.w * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, 1.5, 0], EL_END = 0.055;
  const CAM = [
    [0.0, -66, -28, 56, 15, 19, 0.14, 0.10],
    [1.0, -64, -22, 58, 12, 14, 0.08, 0.08],
    [2.4, -50, -12, 46, 10.5, 12.5, -0.10, 0.06],
    [4.0, -30, -2, 30, 11, 13, 0.10, 0.03],
    [5.6, -10, 10, 16, 11.5, 13, 0.06, 0.05],
    [T_MEET + 0.1, 1, 12, 10, 10.5, 11.5, -0.06, 0.09],
    [T_COME + 1.4, -13, 2, 14, 27, 30, -0.08, 0.10],
    [T_JOIN - 0.5, -3, 4, 8, 20, 23, -0.06, 0.08],
    [T_JOIN + 0.9, 0, 6.5, 6, 18, 20, 0.05, 0.07],
    [T_LIMB - 1.6, 0, 3, 0, 21.5, 25, 0.07, 0.075],
    [T_LIMB, FIN[0], FIN[1], 0, 22, 26, 0.04, 0.06],
    [T_LET + 1.7, 0, 6, 0, 19.5, 18, -0.02, 0.05],
    [T_STILL + 0.3, FIN[0], FIN[1], 0, 21.5, 25.5, -0.03, 0.055],
    [T_GLOW, FIN[0], FIN[1], 0, 22, 26, 0.0, EL_END],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), fw = 0.7 * sm((t - 0.6) / 1.4) * (1 - sm((t - T_MEET + 1.4) / 1.4)), w = wayP(walkE(t));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], w[0] + 2, fw), mix(e[2], w[1] - 1, fw), mix(e[3], w[2], fw)], c = [0, 1, 2].map(i => mix(c0[i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.035 * Math.sin(t * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], EL_END, wide);
    camera.up.set(0, 1, 0); U.uFoc.value = D;
    return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D, ap: 0.010 * Math.min(1.6, D / 60), near: 2, wide, exp: 1.10, bloom: mix(0.18, 0.11, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), jn = Math.exp(-Math.pow((t - T_JOIN - 0.1) / 0.4, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.22 * Math.sin(t * 1.5), day = sm((t - T_JOIN + 0.4) / 4.4), dim = 1 - 0.3 * day;
    // his half comes after him: it sets out slowly, and closes softly
    const u = Math.min(1, Math.max(0, (t - T_COME) / (T_JOIN - T_COME))), k = 1 - sm(u), fl = 1 - sm((t - T_JOIN + 1) / 1); U.uOG.value.set(OG[0] * k, OG[1] * (1 - sm(u * 1.12)) + 0.5 * Math.sin(t * 0.55) * fl, OG[2] * k, 0.42 * k);
    U.uG.value.set(g[0] + 0.35 * near, g[1] + bob, g[2] + 2 * near, (1.25 + 0.5 * met + 0.4 * jn + 0.15 * beat) * dim * sm((t + 0.2) / 0.8)); U.uR.value.set(HER[0] - 0.35 * near, HER[1] + 0.3 * near + 0.22 * Math.sin(t * 1.5 + 1.2 * (1 - near)), HER[2] + 2 * near, (0.75 + 0.35 * near + 0.06 * Math.sin(t * 3.1) + 0.6 * met + 0.4 * jn + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
    U.uOut.value = sm((t - T_COME) / (T_JOIN - T_COME + 1)); U.uDay.value = day; U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  // the noise and the grain of the rock are painted once, before the first picture
  function before({ renderer, camera: cam }) { if (U.uRk.value) return; renderer.setRenderTarget(nzPic); renderer.render(nzScene, cam); U.uNz.value = nzPic.texture; renderer.setRenderTarget(rkPic); renderer.render(rkScene, cam); U.uRk.value = rkPic.texture; }
  return { scene, camera, frame, before, depthCoc: true, edge: [0.80, 0.86, 1.0], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV72(root, assets) {
  const glc = root.querySelector("#hv72-gl");
  const stage = makeStage(THREE, root.querySelector("#hv72-3d")), isl = makeIsles(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, HOME = (LANE + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 59.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 60. - vI.z;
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
      inst[k + 4] = i === HOME ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(isl, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
