import * as THREE from "three";
// /hearts-v69 "The Fountain": the fifty-sixth bead holds a palace garden lies asleep under the moon: a long channel of still water between tiles, hedges and cypresses, and at its end, in the middle of a round pool, a marble bowl in which a rose light waits. From far down the channel a gold light comes over the water, straight to her, and thin arcs of water spring up on both sides of his way. When he is with her the great fountain wakes: jet beside jet rises out of the bowl in a fan, gold on his side and rose on hers, the windows of the palace light up and the roses open; two streams run up the rim of the fan, his and hers, and meet at the top and fall together, and the water of the fountain is a heart, mirrored in the pool and the channel. Last small white hearts of light settle in the water: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeFountain). Every finished bead is a picture.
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
// ---------- the fountain: a scene in three dimensions on the stage
// A palace garden at night, asleep: a long channel of still water between hedges and cypresses, a round pool at its end, and in the pool a marble bowl in which a rose light waits. From far down the channel a gold light comes over the water, straight to her, and on both sides of his way thin arcs of water spring up.
// When he is with her the great fountain wakes: jet beside jet rises out of the bowl in a fan, gold on his side and rose on hers; two streams run up its rim, his and hers, and meet at the top and fall together: the fan of water is a heart, mirrored in the pool. The windows of the palace light up, the roses open.
// Last white lights settle in the water: an M and an S.
function makeFountain(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the fountain wakes; the two streams meet; the whole heart is seen; the letters; still; it glows
  const T_GO = 1.9, T_MEET = 7.4, T_LAY = 7.8, T_RIM = 10.0, T_JOIN = 13.8, T_LIMB = 15.4, T_LET = 15.8, T_LETD = 2.4, T_STILL = 19.0, T_GLOW = 20.6, T_BEAT = 22.25;
  // WL: how high the water lies; GR: the ground; RP: the pool's radius; CW: half the channel's width; ZE: how far the garden reaches toward the eye; ZB: the palace
  const HD = 1.15, CY = 1.5, RBEAD = 40, WL = -17, GR = -16.3, RP = 26, CW = 3.3, ZE = 300, ZB = -75, XW = 46, BOWL = -15.15, HER = [1.05, -13.7, 0.6], HIS = [-1.05, -13.7, 0.6], Z0 = 124;
  const HPT = (a, s) => [16 * Math.pow(Math.sin(a), 3) * HD * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD * s + CY];
  const TIP = HPT(Math.PI, 1), CLEFT = HPT(0, 1);
  const hisE = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), 1.45);
  const passT = z => { const e = Math.min(0.98, Math.max(0, (Z0 - z) / (Z0 - HIS[2]))); return T_GO + (T_MEET - T_GO) * (1 - Math.pow(1 - e, 1 / 1.45)); };
  const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], lets = [];
  LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") lets.push([(li ? 9.2 : -9.2) + (c - 2) * 1.75, 6.6 + (2 - r) * 1.75, T_LET + n++ / tot * (T_LETD - 0.7)]); })); });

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

  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uDay: { value: 0 }, uHeart: { value: 0 }, uLet: { value: 0 }, uM: { value: 1 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uMir: { value: null }, uRS: { value: new THREE.Vector2(1, 1) }, uPx: { value: 0.001 } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  // uM is -1 while the picture the water mirrors is drawn: everything then stands upside down under the water
  const VS = `precision highp float; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uM; out float vY;
vec4 pj(vec3 w) { vY = w.y - ${F(WL)}; if (uM < 0.) w.y = 2. * ${F(WL)} - w.y; return projectionMatrix * viewMatrix * vec4(w, 1.); }
`;
  const NOISE = `uniform float uT, uS, uLight, uBeat, uDay, uHeart, uLet, uPx; uniform vec4 uG, uR; uniform vec3 uCam;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .56, .11), ROSE = vec3(1., .20, .40), MOON = vec3(-.42, .72, .55);
vec3 side(float x) { return mix(GOLD, ROSE, smoothstep(-3., 3., x)); }
// moonlight
vec3 light(vec3 n) { return vec3(.050, .062, .115) + vec3(.13, .16, .27) * max(dot(n, MOON), 0.); }
// the two lights, and the light the woken fountain throws on all that stands round it
vec3 lamps(vec3 w) { vec3 a = uG.xyz - w, b = uR.xyz - w; return GOLD * uG.w / (1. + dot(a, a) * .16) + ROSE * uR.w / (1. + dot(b, b) * .16); }
vec3 glow(vec3 w, vec3 n) { vec3 d = vec3(clamp(w.x, -10., 10.), -2., 0.) - w; float l = dot(d, d); return side(w.x) * uHeart * (1. + .2 * uBeat) * (.35 + .65 * max(dot(n, d) / sqrt(l + .01), 0.)) / (1. + l * .0030); }
`;
  const FS = `precision highp float; uniform float uM; in float vY; out vec4 o; ${NOISE}
#define CLIP if (uM < 0. && vY < 0.) discard;
`;
  const mesh = (geo, vs, fs, opt) => { opt = opt || {}; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4000);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide, vertexShader: VS + vs, fragmentShader: FS + fs }, opt.blend ? { transparent: true, premultipliedAlpha: true, depthWrite: false } : {})));
    m.frustumCulled = false; m.renderOrder = opt.order || 0; root.add(m); if (opt.dry) dry.push(m); return m; };
  const dry = [];                                                       // what the water does not mirror
  const geoOf = (lists, idx, instd) => { const g = instd ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); lists.forEach(([n, a, s]) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s))); if (idx) g.setIndex(idx); return g; };
  const inst = (geo, lists, n) => { lists.forEach(([name, arr, sz]) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(arr), sz))); geo.instanceCount = n; };
  const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0];

  // ----- the sky: far mountains with snow on them and the veil of the milky way are painted once into a picture; the stars, the moon and the glow over the garden are drawn live over it
  const SKYF = `float ridge(float x) { return vn(vec2(x * 3.1, 1.)) * .55 + vn(vec2(x * 7.3, 4.)) * .27 + vn(vec2(x * 17., 7.)) * .12 + vn(vec2(x * 41., 2.)) * .06; }
float fb(vec2 p) { float a = 0., k = .5; for (int i = 0; i < 5; i++) { a += k * vn(p); p = mat2(.8, .6, -.6, .8) * p * 2.03 + 7.; k *= .5; } return a; }
`;
  const skyPic = new THREE.WebGLRenderTarget(4096, 1024, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false, stencilBuffer: false });
  U.uSky = { value: null }; U.uMoon = { value: new THREE.Vector2(0.088, 0.190) };
  const skyScene = new THREE.Scene(); { const m = new THREE.Mesh(geoOf([["position", QUAD, 3]]), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: "precision highp float; in vec3 position; out vec2 vP; void main() { vP = vec2(position.x * 1.3, position.y * .5 + .4); gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `precision highp float; in vec2 vP; out vec4 o; ${NOISE}${SKYF}
void main() { vec2 p = vP; vec3 c = mix(vec3(.018, .022, .062), vec3(.0025, .0045, .020), smoothstep(-.02, .26, p.y)); float k = 1.;
  float dm = p.y - .16 - p.x * .32, mw = exp(-dm * dm * 130.); c += vec3(.030, .030, .062) * mw * smoothstep(.30, .78, fb(p * 9.)) * 1.3;
  float hA = -.004 + .085 * ridge(p.x + 2.), hB = -.012 + .050 * ridge(p.x * 1.6 + 9.), e = .0007;
  float sl = ridge(p.x + 2. + .006) - ridge(p.x + 2. - .006), fo = fb(vec2(p.x * 46. + p.y * 30., p.y * 34.)), sn = smoothstep(-.05, .12, (p.y - .018) * 3. + (fo - .5) * .26); vec3 mt = mix(vec3(.008, .010, .026), vec3(.085, .10, .17), sn) * (.55 + .5 * smoothstep(-.02, .03, sl) + .5 * fb(p * vec2(120., 50.) + 3.)); mt = mix(mt, vec3(.030, .026, .060), .40 * exp(-max(p.y, 0.) * 18.));
  float a = smoothstep(hA + e, hA - e, p.y), b = smoothstep(hB + e, hB - e, p.y); c = mix(c, mt, a); k = mix(k, .12, a); c = mix(c, vec3(.007, .009, .021), b); k = mix(k, .05, b); o = vec4(sqrt(c * 4.), k); }` })); m.frustumCulled = false; skyScene.add(m); }
  mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; out vec3 vW; void main() { vW = vec3(position.x * 900., position.y * 500. + 100., -330.); gl_Position = pj(vW); }`, `in vec3 vW; uniform sampler2D uSky; uniform vec2 uMoon;
void main() { CLIP vec2 p = vec2(vW.x, vW.y - 8.) / 340.; vec4 s = texture(uSky, vec2(p.x / 2.6 + .5, p.y + .1)); vec3 c = s.rgb * s.rgb * .25;
  if (s.a > .5) for (int k = 0; k < 2; k++) { vec2 q = p * (k == 0 ? 95. : 210.), id = floor(q); float h = h21(id + float(k) * 31.); if (h < (k == 0 ? .82 : .70)) continue; vec2 f = fract(q) - .5 - (vec2(h21(id + 7.), h21(id + 13.)) - .5) * .6; float r = k == 0 ? .075 : .09; c += mix(vec3(.75, .85, 1.1), vec3(1.1, .9, .7), h21(id + 3.)) * smoothstep(r, r * .3, length(f)) * (k == 0 ? .95 : .35) * (.7 + .3 * sin(uT * 1.7 + h * 60.)); }
  c += mix(vec3(.20, .075, .060), vec3(.17, .035, .105), smoothstep(-.35, .35, p.x)) * exp(-max(p.y, 0.) * 13.) * (.10 + .62 * uDay) * s.a;
  vec2 m = p - uMoon; float r = length(m); if (r < .4) { if (r < .024) c = mix(c, vec3(1.05, .98, .84) * (.80 + .20 * vn(m * 150.) - .16 * smoothstep(.45, .7, vn(m * 70. + 5.))), smoothstep(.0232, .0222, r) * (uM < 0. ? .25 : 1.)); c += (vec3(.30, .30, .38) * exp(-r * r * 420.) * .16 + vec3(.05, .055, .09) * exp(-r * 10.) * .5) * s.a; }
  o = vec4(c * uLight, 1.); }`, { order: 5 });

  // ----- the ground: marble and small glazed tiles beside the water, beds, grass
  { const I = 1; const P = [-420, 0, 330, 420, 0, 330, 420, 0, -330, -420, 0, 330, 420, 0, -330, -420, 0, -330]; void I;
    mesh(geoOf([["position", P, 3]]), `in vec3 position; out vec3 vW; void main() { vW = vec3(position.x, ${F(GR)}, position.z); gl_Position = pj(vW); }`, `in vec3 vW;
float star(vec2 p) { p = abs(p); return min(max(p.x, p.y), (p.x + p.y) * .7071); }
vec3 tiles(vec2 p, float fw) { vec2 id = floor(p), f = fract(p) - .5; float d = star(f), h = h21(id), k = clamp(fw * 2.2, 0., 1.); vec3 a = mix(vec3(.05, .20, .24), vec3(.06, .11, .30), step(.5, fract((id.x + id.y) * .5))); vec3 c = vec3(.52, .49, .43) * (.88 + .2 * h); c = mix(c, a, smoothstep(fw, -fw, d - .34)); c = mix(c, vec3(.60, .42, .14), smoothstep(fw, -fw, d - .20)); c = mix(c, vec3(.50, .48, .44), smoothstep(fw, -fw, d - .10));
  float e = abs(d - .34); c *= .55 + .45 * smoothstep(0., .03 + fw, e); vec2 g = .5 - abs(f); vec2 cr = .5 - abs(fract(p + .5) - .5) ; c = mix(c, a.zyx * .8, smoothstep(.13 + fw, .13 - fw, star(.5 - abs(f)))); return mix(c, vec3(.33, .33, .30), k); }
void main() { vec2 p = vW.xz; float ax = abs(p.x), r = length(p), dW = min(p.y > 0. ? ax - ${F(CW)} : 1e3, r - ${F(RP)}); if (dW < 0.) discard; if (uM < 0.) discard;
  float fw = length(fwidth(p)) * .6; vec3 c; float g = vn(p * 1.3) * .5 + vn(p * 5.) * .3 + vn(p * 17.) * .2; vec3 grass = vec3(.028, .060, .022) * (.5 + g);
  c = grass; float beds = p.y > 0. ? ax : 1e3; vec3 earth = vec3(.060, .036, .024) * (.6 + .8 * g);
  if (r < 37.5) { c = r < 30. ? tiles(vec2(atan(p.y, p.x) * 16.5521, r * .62), fw * .62) : r < 34. ? earth : vec3(.36, .33, .28) * (.8 + .3 * g); }
  else if (beds < 7.) c = tiles(p * .62, fw * .62); else if (beds < 13.) c = earth; else if (beds < 15.) c = vec3(.36, .33, .28) * (.8 + .3 * g) * (.7 + .3 * smoothstep(.0, .06, abs(fract(p.y * .5) - .5) - .0));
  if (dW < 7.) { float jt = 1.; if (dW < 1.) c = vec3(.52, .50, .47) * (.9 + .1 * g); c *= jt; }
  vec3 n = vec3(0., 1., 0.); vec3 V = normalize(vW - uCam);
  vec3 col = c * (light(n) + lamps(vW) * 1.1 + glow(vW, n) * .9);
  // wet stone shines a little under the lights
  if (beds < 7. || r < 30.) col += (glow(vW, n) * .05 + lamps(vW) * .06) * (1. - g);
  // shadows at the feet of the hedges
  if (r > 37.5 && beds > 6.2 && beds < 13.) col *= .55 + .45 * smoothstep(0., .8, abs(beds - 7.7) - .55);
  col = mix(col, vec3(.007, .009, .021) + vec3(.014, .006, .010) * uDay, smoothstep(75., 150., -p.y + 20.)); o = vec4(max(col, 0.) * uLight, 1.); }`, { dry: 1, order: 3 }); }

  // ----- the water: it mirrors the garden, moved by rings that run out from the bowl and from what falls into it
  mesh(geoOf([["position", [-RP - 1, 0, ZE, RP + 1, 0, ZE, RP + 1, 0, -RP - 1, -RP - 1, 0, ZE, RP + 1, 0, -RP - 1, -RP - 1, 0, -RP - 1], 3]]), `in vec3 position; out vec3 vW; void main() { vW = vec3(position.x, ${F(WL)}, position.z); gl_Position = pj(vW); }`, `in vec3 vW; uniform sampler2D uMir; uniform vec2 uRS;
float wv(vec2 p) { float a = .10 + .55 * uDay, r = length(p), f = 0.; f += (vn(p * vec2(.55, .9) + vec2(uT * .23, uT * .31)) - .5) * .9; f += (vn(p * vec2(1.4, 2.1) - vec2(uT * .5, uT * .37)) - .5) * .45;   float w = f * a; w += sin(r * 1.9 - uT * 4.2) * .16 * uDay * exp(-r * .055) * step(p.y, 27.);
  // the wake behind him
  float dz = p.y - uG.z, on = uG.w * step(uG.y, -14.2); float q = abs(abs(p.x - uG.x) - dz * .16); w += on * step(0., dz) * exp(-dz * .06) * .5 * exp(-q * q * 9.) * sin(dz * 2.6 - uT * 3.); w += on * .35 * exp(-dot(p - uG.xz, p - uG.xz) * .10) * sin(length(p - uG.xz) * 5. - uT * 9.); return w; }
void main() { vec2 p = vW.xz; float ax = abs(p.x), r = length(p); if (!(r < ${F(RP + 0.3)} || (p.y > 0. && ax < ${F(CW + 0.3)}))) discard;
  vec3 V = normalize(vW - uCam); float ds = length(vW - uCam), e = .09, w0 = wv(p); vec2 g = vec2(wv(p + vec2(e, 0.)) - w0, wv(p + vec2(0., e)) - w0) / e; g *= 1. / (1. + ds * .004); vec3 n = normalize(vec3(-g.x * .22, 1., -g.y * .22));
  vec2 uv = gl_FragCoord.xy / uRS; vec2 of = vec2(n.x * .060, n.z * .040) * clamp(60. / ds, .25, 1.2); vec3 m = texture(uMir, uv + of).rgb * .62 + texture(uMir, uv + of * 1.7 + vec2(0., .0025)).rgb * .38;
  float c = clamp(dot(-V, n), 0., 1.), k = 1. - c, fr = .10 + .90 * k * k * k * k * k; fr = max(fr, .34);
  // tiles on the pool's floor, seen where light falls into the water
  vec2 q = p + V.xz / max(-V.y, .25) * .9 + n.xz * 1.6; vec2 f = abs(fract(q * .8) - .5); float gr = smoothstep(.02, .07, min(.5 - f.x, .5 - f.y)); vec3 fl = mix(vec3(.02, .06, .08), vec3(.05, .19, .22) * (.75 + .5 * h21(floor(q * .8))), gr);
  float cau = vn(q * 1.7 + uT * .4) * vn(q * 2.3 - uT * .5); cau = smoothstep(.18, .55, cau);
  vec3 body = vec3(.004, .012, .026) + fl * (light(vec3(0., 1., 0.)) * .8 + lamps(vW) * 1.3 + side(p.x) * uDay * (.20 + 1.1 * cau) * (.10 + .75 / (1. + r * r * .006)));
  vec3 col = mix(body, m, fr); float sp = max(dot(reflect(V, n), normalize(MOON)), 0.); sp *= sp; sp *= sp; sp *= sp; sp *= sp; sp *= sp; col += vec3(.55, .6, .75) * sp * .5;
  // foam where the water falls
  float fo = uDay * exp(-pow(abs(r - 9.8), 2.) * .9) * smoothstep(.45, .8, vn(p * 2.6 + vec2(uT * .9, -uT * .7))); col += side(p.x) * fo * .35 + fo * .12;
  o = vec4(max(col, 0.) * uLight, 1.); }`, { dry: 1, order: 4 });

  // ----- marble: the rims of the pool and of the channel, and the bowl in the middle
  { const P = [], N = [], I = []; const v = (x, y, z, nx, ny, nz) => { P.push(x, y, z); N.push(nx, ny, nz); return P.length / 3 - 1; };
    const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
    // around the pool, open where the channel comes in
    const a0 = Math.asin(CW / RP), NA = 160, prof = [[RP, WL - 0.6, -1, 0], [RP, GR + 0.42, -1, 0], [RP, GR + 0.42, 0, 1], [RP + 1.0, GR + 0.42, 0, 1], [RP + 1.0, GR + 0.42, 1, 0], [RP + 1.0, GR, 1, 0]];
    for (let s = 0; s < 6; s += 2) { let pr = null; for (let i = 0; i <= NA; i++) { const a = Math.PI / 2 + a0 + i / NA * (2 * Math.PI - 2 * a0), c = Math.cos(a), z = Math.sin(a), q = [0, 1].map(j => { const p = prof[s + j]; return v(c * p[0], p[1], z * p[0], c * p[2], p[3], z * p[2]); }); if (pr) quad(pr[0], pr[1], q[1], q[0]); pr = q; } }
    [-1, 1].forEach(sd => { const x0 = sd * CW, x1 = sd * (CW + 0.8), z0 = Math.sqrt(RP * RP - CW * CW), y = GR + 0.34; quad(v(x0, WL - 0.6, z0, -sd, 0, 0), v(x0, y, z0, -sd, 0, 0), v(x0, y, ZE, -sd, 0, 0), v(x0, WL - 0.6, ZE, -sd, 0, 0)); quad(v(x0, y, z0, 0, 1, 0), v(x1, y, z0, 0, 1, 0), v(x1, y, ZE, 0, 1, 0), v(x0, y, ZE, 0, 1, 0)); quad(v(x1, y, z0, sd, 0, 0), v(x1, GR, z0, sd, 0, 0), v(x1, GR, ZE, sd, 0, 0), v(x1, y, ZE, sd, 0, 0)); });
    // the bowl, turned; its foot stands in a wide low basin
    const B = [[9.4, -17.6], [9.4, -16.45], [9.7, -16.3], [9.6, -16.12], [9.1, -16.12], [8.9, -16.5], [1.5, -16.55], [1.1, -16.3], [0.85, -16.0], [1.3, -15.85], [2.6, -15.72], [3.9, -15.42], [4.5, -15.18], [4.55, -15.02], [4.3, -15.0], [3.8, -15.2], [0, -15.3]], NB = 72; let pr = null;
    for (let i = 0; i <= NB; i++) { const a = i / NB * 6.28318, c = Math.cos(a), z = Math.sin(a), q = []; for (let j = 0; j < B.length - 1; j++) { const p = B[j], w = B[j + 1], dx = w[0] - p[0], dy = w[1] - p[1], l = Math.hypot(dx, dy) || 1; q.push(v(c * p[0], p[1], z * p[0], c * dy / l, -dx / l, z * dy / l), v(c * w[0], w[1], z * w[0], c * dy / l, -dx / l, z * dy / l)); } if (pr) for (let j = 0; j < q.length; j += 2) quad(pr[j], pr[j + 1], q[j + 1], q[j]); pr = q; }
    mesh(geoOf([["position", P, 3], ["normal", N, 3]], I), `in vec3 position; in vec3 normal; out vec3 vW; out vec3 vN; void main() { vW = position; vN = normal; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; void main() { CLIP vec3 n = normalize(vN); float r = length(vW.xz), a = atan(vW.z, vW.x); vec3 c = vec3(.60, .575, .55) * (.82 + .16 * vn(vW.xz * 2.1 + vW.y) + .10 * vn(vW.xz * 9. + vW.y * 7.)); float ve = abs(vn(vW.xz * .7 + 9.) - .5); c *= .82 + .18 * smoothstep(0., .05, ve);
  if (r < 9.9) { float k = r < 5. ? 28. : 40.; float fl = abs(fract(a * k / 6.28318) - .5); if (n.y < .5 && r > 1.) c *= .60 + .55 * smoothstep(.0, .34, fl); }
  else { float s = r < ${F(RP + 1.2)} ? a * 26. : vW.z; c *= .72 + .28 * smoothstep(.0, .03, abs(fract(s / 3.1) - .5)); }
  float wet = smoothstep(${F(WL + 0.35)}, ${F(WL + 0.05)}, vW.y); c *= 1. - .45 * wet; vec3 gl = side(vW.x) * uDay * 1.1 / (1. + dot(vW - vec3(0., -14., 0.), vW - vec3(0., -14., 0.)) * .02);
  o = vec4(c * (light(n) + lamps(vW) * .9 + glow(vW, n) + gl) * uLight, 1.); }`); }

  // ----- hedges, cut straight, along the channel and round the pool; small leaves on them
  { const P = [], N = [], I = []; const v = (x, y, z, nx, ny, nz) => { P.push(x, y, z); N.push(nx, ny, nz); return P.length / 3 - 1; }, quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
    const run = (pt, n, w, h) => { [[-w, 0, -w, h, -1, 0], [-w, h, w, h, 0, 1], [w, h, w, 0, 1, 0]].forEach(([a, ya, b, yb, na, ny]) => { let pr = null; for (let i = 0; i <= n; i++) { const [x, z, nx, nz] = pt(i / n), q = [v(x + nx * a, GR + ya, z + nz * a, nx * na, ny, nz * na), v(x + nx * b, GR + yb, z + nz * b, nx * na, ny, nz * na)]; if (pr) quad(pr[0], pr[1], q[1], q[0]); pr = q; } }); [0, 1].forEach(e => { const [x, z, nx, nz] = pt(e), tz = e ? 1 : -1; quad(v(x - nx * w, GR, z - nz * w, nz * tz, 0, tz), v(x - nx * w, GR + h, z - nz * w, nz * tz, 0, tz), v(x + nx * w, GR + h, z + nz * w, nz * tz, 0, tz), v(x + nx * w, GR, z + nz * w, nz * tz, 0, tz)); }); };
    [-1, 1].forEach(sd => { for (let z = 39; z < 230; z += 17.6) run(u => [sd * 7.7, z + u * 15.6, sd, 0], 12, 0.55, 1.25); });
    [-1, 1].forEach(sd => { const A0 = 0.30, n = 5; for (let k = 0; k < n; k++) { const s0 = A0 + k * (Math.PI - A0) / n, s1 = s0 + (Math.PI - A0) / n - 0.09; run(u => { const a = Math.PI / 2 - sd * (s0 + (s1 - s0) * u); return [Math.cos(a) * 30.6, Math.sin(a) * 30.6, Math.cos(a), Math.sin(a)]; }, 14, 0.6, 1.25); } });
    mesh(geoOf([["position", P, 3], ["normal", N, 3]], I), `in vec3 position; in vec3 normal; out vec3 vW; out vec3 vN; void main() { vW = position; vN = normal; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; void main() { CLIP vec3 n = normalize(vN); vec2 p = abs(n.y) > .5 ? vW.xz : vec2(dot(vW.xz, vW.xz) < 1200. && length(vW.xz) > 29.5 ? atan(vW.x, vW.z) * 30.6 : vW.x * n.z - vW.z * n.x, vW.y); vec2 q = p * 5.2, id = floor(q), f = fract(q); float best = 9., h = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = vec2(float(i), float(j)); float hh = h21(id + c); vec2 d = c + vec2(hh, fract(hh * 37.)) - f; float an = hh * 40.; d = vec2(d.x * cos(an) + d.y * sin(an), -d.x * sin(an) + d.y * cos(an)) * vec2(1., 1.9); float l = dot(d, d); if (l < best) { best = l; h = hh; } }
  vec3 c = mix(vec3(.018, .050, .016), vec3(.060, .125, .035), fract(h * 91.)) * (1.25 - best * 1.1); float y = (vW.y - ${F(GR)}) / 1.25; c *= .35 + .75 * y; o = vec4(max(c, 0.) * (light(n) * 1.5 + lamps(vW) * 1.2 + glow(vW, n) * 1.6) * uLight, 1.); }`); }

  // ----- cypresses, and round orange trees behind them. [x, z, height, how round]
  { const A = [], add = (x, z, h, k) => A.push(x, z, h, k);
    [-1, 1].forEach(sd => { for (let z = 46; z < 220; z += 8.8) add(sd * (11.4 + 0.3 * rnd()), z, 8.6 + 1.8 * rnd(), 0); for (let z = 40; z < 210; z += 9.5) add(sd * (21 + rnd()), z + 3 * rnd(), 6.4 + 1.2 * rnd(), 1); for (let z = 44; z < 200; z += 13) add(sd * (31 + 3 * rnd()), z + 4 * rnd(), 9 + 3 * rnd(), 0);
      for (let k = 0; k < 8; k++) { const a = Math.PI / 2 - sd * (0.62 + k * 0.33); add(Math.cos(a) * 35.2, Math.sin(a) * 35.2, 10 + 2.5 * rnd(), 0); } [[8, -48, 17], [15, -52, 20], [23, -47, 16], [31, -54, 21], [39, -44, 18], [38, -20, 13], [40, 2, 14], [39, 22, 12]].forEach(q => add(sd * (q[0] + rnd()), q[1] + 2 * rnd(), q[2], 0)); });
    const P = [], I = [], NU = 22, NV = 26; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) P.push(i / NU, j / NV, 0); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i; I.push(a, a + 1, a + NU + 2, a, a + NU + 2, a + NU + 1); }
    const g = geoOf([["position", P, 3]], I, true); inst(g, [["aA", A, 4]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec3 vW; out vec3 vN; out vec4 vK; void main() { float a = position.x * 6.28318, v = position.y, h = aA.z, sd = h21(aA.xy); float w = aA.w < .5 ? h * .115 * pow(max(sin(3.14159 * pow(.10 + .90 * v, .58)), 0.), .72) : h * .34 * sqrt(max(1. - pow(abs(v * 2. - 1.), 2.), 0.)); float y = aA.w < .5 ? v * h - .15 : h * .36 + v * h * .62;
  float bu = vn(vec2(cos(a) * 2.6 + sd * 30., sin(a) * 2.6 + v * h * (aA.w < .5 ? .55 : .8))) - .45 + .5 * (vn(vec2(cos(a) * 6. + sd * 9., sin(a) * 6. + v * h * 1.6)) - .5); w *= 1. + bu * .62; w += .0; float sw = .10 * v * v * sin(uT * .7 + sd * 20.) ;
  if (aA.w > .5 && v < .02) { w = .22; y = 0.; } vec3 n = vec3(cos(a), aA.w < .5 ? .25 : v * 2. - 1., sin(a)); vW = vec3(aA.x + cos(a) * w + sw, ${F(GR)} + y, aA.y + sin(a) * w); vN = normalize(n); vK = vec4(a, v * h, sd, aA.w); gl_Position = pj(vW); }`,
      `in vec3 vW; in vec3 vN; in vec4 vK; void main() { CLIP vec3 n = normalize(vN); vec2 p = vec2(vK.x * (vK.w < .5 ? 2.6 : 4.), vK.y * (vK.w < .5 ? .9 : 1.8)); float a = vn(p * vec2(2., 1.3) + vK.z * 40.), b = vn(p * vec2(6., 3.1) + vK.z * 70.), d = vn(p * vec2(17., 8.)); float t = a * .45 + b * .35 + d * .2; n = normalize(n + vec3(a - .5, b - .5, d - .5) * .9); vec3 c = mix(vec3(.008, .022, .012), vec3(.050, .098, .036), smoothstep(.25, .75, t));
  if (vK.w > .5) { vec2 q = p * vec2(1.4, 1.5), id = floor(q), f = fract(q) - .5; float h = h21(id + vK.z * 50.); float r = length(f - (vec2(h, fract(h * 9.)) - .5) * .4); c = mix(c, vec3(.75, .24, .02) * (.7 + .5 * (f.y + .5)), step(.52, h) * smoothstep(.17, .13, r)); }
  // a lamp at the foot of each lights it from below once the garden is awake
  float up = uDay * exp(-max(vW.y - ${F(GR)}, 0.) * .20) * 1.5; vec3 col = c * (light(n) * 1.35 + lamps(vW) + glow(vW, n) * 1.5 + mix(side(vW.x), vec3(1., .82, .55), .6) * up * (.6 + .4 * n.z)); o = vec4(max(col, 0.) * uLight, 1.); }`); }

  // ----- roses in the beds and round the pool: buds before, open when the garden wakes
  { const A = [], n0 = 2300; for (let i = 0; i < n0; i++) { const ring = i < 700, sd = i % 2 ? 1 : -1; let x, z; if (ring) { const a = Math.PI / 2 - sd * (0.34 + rnd() * (Math.PI - 0.34)), r = 31.6 + 2.2 * rnd(); x = Math.cos(a) * r; z = Math.sin(a) * r; } else { x = sd * (8.8 + 4.0 * rnd()); z = 39 + 120 * Math.pow(rnd(), 1.25); } A.push(x, GR + 0.35 + 0.75 * rnd(), z, rnd()); }
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4]], n0);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; out vec3 vW; flat out vec4 vK; void main() { float op = sm5((uS - ${F(T_LAY + 0.6, 2)} - length(aA.xz) * .022 - aA.w * .8) / 1.2); vP = position.xy; vec3 c = vec3(aA.x + .06 * sin(uT + aA.w * 30.), aA.y, aA.z), r = normalize(cross(vec3(0., 1., 0.), uCam - c)), f = normalize(uCam - c), u = normalize(mix(cross(f, r), vec3(0., .4, -1.), .35)); float s = mix(.17, .30 + .16 * fract(aA.w * 7.), op); vW = c + (r * position.x + u * position.y) * s; vK = vec4(aA.w, op, aA.x, 0.); gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; flat in vec4 vK; void main() { CLIP float r = length(vP), a = atan(vP.y, vP.x) + vK.x * 20.; float ed = .90 + .06 * abs(cos(a * 2.5)); if (r > ed) discard; float ri = r * 3.4, k0 = floor(ri), aa = a * (2. + k0) * .5 + k0 * 1.9, sp = (.35 + .65 * fract(ri)) * (.55 + .45 * sqrt(abs(sin(aa)))); vec3 c = side(vK.z) * vec3(.9, .85, .9); float w = step(.78, fract(vK.x * 13.)); c = mix(c, vec3(.92, .86, .80), w); c = mix(vec3(.05, .09, .035), c, .22 + .78 * vK.y); c *= (.25 + .95 * sp) * (.70 + .40 * r);
  vec3 n = normalize(vec3(vP * .6, 1.)); o = vec4(c * (light(n) * 1.7 + lamps(vW) * 1.2 + glow(vW, n) * 1.8 + side(vK.z) * uDay * .16 + uDay * .05) * uLight, 1.); }`); }

  // ----- the palace: arcades round the garden, two towers. One shader draws arches, the lit rooms behind them, carved bands, windows and battlements on every wall
  { const P = [], N = [], TT = [], Q = [], I = []; const wall = (x0, z0, x1, z1, y1, kind) => { const L = Math.hypot(x1 - x0, z1 - z0), t = [(x1 - x0) / L, (z1 - z0) / L], n = [-t[1], t[0]], o = P.length / 3; [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v]) => { P.push(mix(x0, x1, u), GR + v * y1, mix(z0, z1, u)); N.push(n[0], 0, n[1]); TT.push(t[0], 0, t[1]); Q.push((u - 0.5) * L, v * y1, y1, kind); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    wall(-XW, ZB, XW, ZB, 15, 0); wall(-XW, ZE, -XW, ZB, 12, 0); wall(XW, ZB, XW, ZE, 12, 0);
    [-1, 1].forEach(s => { const c = s * 30, w = 8.5, z = ZB + 5; wall(c - w, z, c + w, z, 33, 1); wall(c - w, z - 17, c - w, z, 33, 1); wall(c + w, z, c + w, z - 17, 33, 1); });
    wall(-9, ZB + 3, 9, ZB + 3, 20, 2); wall(-9, ZB, -9, ZB + 3, 20, 3); wall(9, ZB + 3, 9, ZB, 20, 3);
    mesh(geoOf([["position", P, 3], ["normal", N, 3], ["aT", TT, 3], ["aQ", Q, 4]], I), `in vec3 position; in vec3 normal; in vec3 aT; in vec4 aQ; out vec3 vW; out vec3 vN; out vec3 vT; out vec4 vQ; void main() { vW = position; vN = normal; vT = aT; vQ = aQ; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec3 vT; in vec4 vQ;
// how far a point is from the opening of a horseshoe arch: w half its width, s where the round part begins
float arch(vec2 p, float w, float s) { float a = length(p - vec2(0., s + w * .35)) - w * 1.12, b = max(abs(p.x) - w * .94, p.y - s - w * .1); return min(a, b); }
void main() { CLIP float H = vQ.z, k = vQ.w; vec2 p = vQ.xy; float fw = max(length(fwidth(p)), .001); if (p.y > H - 1.1 && abs(fract(p.x / 2.) - .5) > .27) discard;
  vec3 n = normalize(vN), eye = uCam; if (uM < 0.) eye.y = 2. * ${F(WL)} - eye.y; vec3 V = normalize(vW - eye); float dn = max(-dot(V, n), .12);
  vec3 stone = mix(vec3(.36, .20, .125), vec3(.42, .27, .17), vn(p * .7)) * (.80 + .22 * vn(p * vec2(1.2, 4.)) + .12 * vn(p * 9.)); vec2 br = vec2(p.x * .5 + .5 * mod(floor(p.y * 1.1), 2.), p.y * 1.1); stone *= .86 + .14 * smoothstep(0., .05 + fw, min(.5 - abs(fract(br.x) - .5), .5 - abs(fract(br.y) - .5)));
  float hs = h21(vec2(floor(p.x / 5.4), k + sign(vW.x) * 2.)), onT = ${F(T_LAY + 1.6, 2)} + abs(vW.z - vW.x * .3) * .012 + hs * 1.6, on = sm5((uS - onT) / 1.1), d = 1e3; vec3 room = vec3(0.); vec3 warm = mix(vec3(1., .52, .16), vec3(1., .42, .20), step(0., vW.x));
  vec2 c = p; float w = 1.95, s = 4.6, per = 5.4; bool low = k < .5 || k > 1.5;
  if (k > 1.5 && k < 2.5) { per = 40.; w = 4.2; s = 8.2; } if (k > 2.5) low = false;
  if (low) { c.x = (fract(p.x / per + .5) - .5) * per; d = arch(c, w, s); }
  else if (k < 1.5) { vec2 a = p - vec2(0., 21.); a.x = (fract(a.x / 4.4 + .5) - .5) * 4.4; d = abs(p.x) < 6.6 ? arch(a, 1.0, 2.1) : 1e3; d = max(d, -a.y); vec2 b = p - vec2(0., 11.5); b.x = (fract(b.x / 5.8 + .5) - .5) * 5.8; float d2 = abs(p.x) < 5.8 ? max(arch(b, .8, 1.7), -b.y) : 1e3; d = min(d, d2); c = p.y > 20. ? a : b; w = 1.; s = 2.; }
  if (d < 0.) { // the room behind: its far wall, a floor, a lamp that hangs in it
    float dep = low ? 5. : 2.; vec2 r = c + vec2(dot(V, vT), V.y) / dn * dep; float f = smoothstep(0., .4, r.y); vec3 wl = mix(vec3(.30, .20, .13), vec3(.10, .17, .19), step(r.y, 2.2)) * (.75 + .35 * step(.5, fract((floor(r.x * 1.6) + floor(r.y * 1.6)) * .5))); vec2 m = c + vec2(dot(V, vT), V.y) / dn * dep * .5 - vec2(0., s + .2); float l = dot(m, m);
    room = wl * f * (.02 + on * warm * 1.5 / (1. + dot(r - vec2(0., s), r - vec2(0., s)) * .10)) + on * warm * (2.2 * smoothstep(.34, .26, length(m * vec2(1.25, .85))) + .30 * exp(-l * .5)); if (!low) room += on * warm * .55; }
  vec3 ca = stone; float bnd = low ? smoothstep(fw, -fw, abs(d - .32) - .30) : smoothstep(fw, -fw, abs(d - .2) - .16); float an = atan(c.y - s - w * .35, c.x); ca = mix(ca, mix(vec3(.62, .55, .45), vec3(.42, .12, .07), step(.5, fract(an * (low ? 4.1 : 2.4)))), bnd * step(s, c.y)); if (low && c.y < s) { float hw = per * .5 - abs(c.x); if (k < .5) ca = mix(ca, vec3(.56, .53, .48) * (.55 + .5 * sqrt(max(1. - hw * hw / (per * .5 - w * .94) / (per * .5 - w * .94), 0.))) * (p.y > s - .7 ? 1.15 : 1.), step(-.02, d)); else { vec2 q = p * .95, f = abs(fract(q) - .5); float st = min(max(f.x, f.y), (f.x + f.y) * .7071); vec3 z = mix(vec3(.50, .47, .40), mix(vec3(.05, .20, .23), vec3(.07, .11, .30), step(.5, fract((floor(q.x) + floor(q.y)) * .5))), smoothstep(fw, -fw, st - .33)); z = mix(z, vec3(.60, .42, .14), smoothstep(fw, -fw, st - .16)); ca = mix(ca, z, step(p.y, 5.2)); ca = mix(ca, vec3(.60, .54, .45), smoothstep(fw, -fw, abs(p.y - 5.35) - .15)); } }
  float y1 = low ? (k > 1.5 ? 14.6 : 9.) : 29.5; float bz = smoothstep(fw, -fw, abs(p.y - y1 - .7) - .7); vec2 lz = vec2(p.x + p.y, p.x - p.y) * 1.1; float lat = smoothstep(.30, .22, min(abs(fract(lz.x) - .5), abs(fract(lz.y) - .5)) * 2.); ca = mix(ca, mix(vec3(.12, .10, .11), vec3(.62, .54, .42), lat), bz * .85); ca = mix(ca, vec3(.60, .54, .45), smoothstep(fw, -fw, min(abs(p.y - y1 + .12), abs(p.y - y1 - 1.52)) - .10));
  if (low && k < .5 && p.y > 11.4 - (15. - H)) { }
  vec3 up = warm * on * (.10 + .55 * exp(-max(p.y - 1., 0.) * .22) + (p.y > y1 ? .30 * exp(-(H - p.y) * .3) : 0.));
  vec3 col = d < 0. ? room : ca * (light(n) * 1.1 + up * 1.5 + glow(vW, n) * 1.2 + lamps(vW)); float ds = length(vW - uCam); col = mix(col, vec3(.030, .028, .062), clamp((ds - 60.) / 620., 0., .42)); o = vec4(max(col, 0.) * uLight, 1.); }`, { order: 2 }); }

  // ----- the jets. Each is a thin ribbon that turns to the eye; the same way through the air carries its drops.
  // aS: where it begins and the second it wakes; aD: how far it reaches and how long it takes to rise; aH: how high it arches, how much it bends, which colour (below 0 his, above 0 hers; 1 deep, 2 pale), how wide
  const JS = [], JD = [], JH = [], jet = (s, T, d, dur, h, b, hue, w) => { JS.push(s[0], s[1], s[2], T); JD.push(d[0], d[1], d[2], dur); JH.push(h, b, hue, w); };
  // the fan: three hearts of jets, one within the other, all out of the bowl
  [[0.40, 26, 0.3, 1.95, 0.85], [0.68, 40, 0.75, 1.5, 1.0], [0.975, 58, 1.3, 1.0, 1.15]].forEach(([k, n, dt, hue, w], li) => { let L = 0; const pts = []; let pv = null; for (let i = 0; i <= 600; i++) { const p = HPT(Math.PI * (1 - i / 600), 1); if (pv) L += Math.hypot(p[0] - pv[0], p[1] - pv[1]); pts.push([p[0], p[1], L]); pv = p; }
    for (let i = 0; i < n; i++) { const q = 0.12 + 0.88 * (i + 0.5) / n; const p = pts.find(e => e[2] >= q * L) || pts[600]; [-1, 1].forEach(sd => { const ex = TIP[0] + p[0] * k * sd, ey = TIP[1] + (p[1] - TIP[1]) * k, u = 1 - i / n, sx = sd * (0.35 + 1.5 * u) * (0.6 + 0.4 * li), sz = (li - 1) * -0.9 + 0.5 * (rnd() - 0.5); jet([sx, BOWL, sz], T_LAY + dt + 0.9 * u + 0.1 * rnd(), [ex - sx, ey - BOWL, 0], 1.5, 0, 0.30, sd * hue, w); }); } });
  const nFan = JS.length / 4;
  // arcs over the channel, both ways, that spring up as he comes by; a ring of low arcs in the pool
  for (let z = 30; z < 200; z += 4.4) [-1, 1].forEach(sd => jet([sd * (CW + 0.35), GR + 0.35, z], z > Z0 - 4 ? T_LAY + 1.2 + (z - Z0) * 0.02 : passT(z) - 0.12, [-sd * 2.7, WL - GR - 0.35, 0], 0.7, 2.7, 0, sd * 1.25, 0.62));
  for (let i = 0; i < 34; i++) { const a = (i + 0.5) / 34 * 6.28318, c = Math.cos(a), z = Math.sin(a); if (z > 0 && Math.abs(c * 21) < 3.5) continue; jet([c * 22, WL, z * 22], T_LAY + 0.8 + 0.5 * rnd(), [-c * 8, 0, -z * 8], 1.1, 3.0, 0, Math.sign(c) * 1.3, 0.8); }
  const nJ = JS.length / 4;
  const PATH = `vec3 way(vec4 S, vec4 D, vec4 H, float s) { float g = sm5((uS - S.w) / D.w); vec3 d = D.xyz * g; return S.xyz + d * s + vec3(0., H.x * g * 4. * s * (1. - s) + d.y * H.y * (s - s * s), 0.); }
vec3 tint(float hue, float x) { float k = abs(hue) - 1.; vec3 a = hue < 0. ? mix(vec3(1., .36, .025), vec3(1., .60, .16), k) : mix(vec3(1., .045, .20), vec3(1., .27, .42), k); return a; }
`;
  // where the letters stand the jets are a little darker, so that the white can be read
  const DIM = `float dimL(vec2 p) { vec2 q = abs(vec2(abs(p.x) - 9.2, p.y - 6.6)); float d = max(q.x, q.y); return 1. - .66 * uLet * smoothstep(6.2, 4.4, d); }\n`;
  { const P = [], I = [], n = 30; for (let i = 0; i <= n; i++) { P.push(-1, i / n, 0, 1, i / n, 0); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    const g = geoOf([["position", P, 3]], I, true); inst(g, [["aS", JS, 4], ["aD", JD, 4], ["aH", JH, 4]], nJ);
    mesh(g, `in vec3 position; in vec4 aS; in vec4 aD; in vec4 aH; ${NOISE}${PATH}out vec3 vP; out vec3 vW; flat out vec4 vK; void main() { float s = position.y; vec3 a = way(aS, aD, aH, s), b = way(aS, aD, aH, s + .02), f = normalize(b - a + vec3(0., 1e-4, 0.)), r = normalize(cross(f, uCam - a)); float L = length(aD.xyz) + aH.x * 2.; float w = aH.w * (.10 + .15 * s); w = max(w, length(uCam - a) * uPx * .75); vW = a + r * position.x * w; vP = vec3(position.x, s, s * L); vK = vec4(aH.z, h21(aS.xy + aD.xy), smoothstep(.01, .12, sm5((uS - aS.w) / aD.w)), aH.x); if (uS < aS.w) { gl_Position = vec4(2., 2., 2., 1.); vY = 0.; return; } gl_Position = pj(vW); }`,
      `in vec3 vP; in vec3 vW; flat in vec4 vK; ${PATH}${DIM}void main() { CLIP float s = vP.y, v = vP.x, sd = vK.y * 50.; float sp = vK.w > 0. ? 7. : 15.; float a = vn(vec2(v * 1.6 + sd, vP.z * .8 - uT * sp * .8)), b = vn(vec2(v * 3.4 + sd * 2., vP.z * 2.2 - uT * sp * 2.2)); float t = a * .6 + b * .4, core = 1. - v * v, br = smoothstep(mix(.02, .52, s * s), mix(.30, .74, s * s), t); float al = core * (.30 + .70 * br) * mix(1., .55, s) * vK.z;
  vec3 c = tint(vK.x, vW.x); float lit = uDay; vec3 col = c * (.40 + .32 * smoothstep(1., 15., vP.z)) * (.55 + .75 * br) * (1. + .22 * uBeat) + vec3(1., .93, .85) * .16 * core * core * br * smoothstep(2., 12., vP.z); if (vK.w > 0.) { vec3 g = mix(GOLD * 1.1, c, lit); vec3 l = lamps(vW); col = g * .20 * (1. + 1.2 * lit) + l * .8 + vec3(.10, .12, .17); col += (vec3(.10) + g * .3) * core * br; al *= .85; }
  col *= dimL(vW.xy); o = vec4(max(col, 0.) * al * uLight, al * (vK.w > 0. ? .55 : .92)); }`, { blend: 1, order: 8 }); }

  // ----- the drops: they leave the jets toward the end and fall
  { const S = [], D = [], H = [], R = []; const drop = (j, n) => { for (let i = 0; i < n; i++) { for (let q = 0; q < 4; q++) { S.push(JS[j * 4 + q]); D.push(JD[j * 4 + q]); H.push(JH[j * 4 + q]); } R.push(rnd(), rnd() - 0.5, rnd() - 0.5, rnd()); } };
    for (let j = 0; j < nJ; j++) drop(j, j < 52 ? 14 : j < 132 ? 20 : j < nFan ? 30 : 13);
    const n = R.length / 4, g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aS", S, 4], ["aD", D, 4], ["aH", H, 4], ["aR", R, 4]], n);
    mesh(g, `in vec3 position; in vec4 aS; in vec4 aD; in vec4 aH; in vec4 aR; ${NOISE}${PATH}out vec2 vP; out vec3 vW; flat out vec4 vK; vec3 at(float u) { bool arc = aH.x > 0.; float s = min(u, 1.), k = max(u - 1., 0.); vec3 p = way(aS, aD, aH, s) + vec3(aR.y, aR.z * .7, aR.w - .5) * (.12 + .75 * s * s) * (arc ? .55 : 1.); if (arc) { p.y += k > 0. ? (k * 4. * .9 - k * k * 22.) * (.4 + aR.w) : 0.; p.xz += k * vec2(aR.y, aR.z) * 5.; } else { p.y += k * 2.0 - k * k * 26.; p.x += k * aD.x * .22; } return p; }
void main() { float on = step(aS.w + .25, uS); float u = fract(aR.x + uT * (aH.x > 0. ? .95 : .52) * (.85 + .3 * aR.w)) * (aH.x > 0. ? 1.22 : 1.40); vec3 a = at(u), b = at(u + .012), f = b - a; float l = length(f); f = l > 1e-4 ? f / l : vec3(0., 1., 0.); vec3 r = normalize(cross(f, uCam - a)); float px = length(uCam - a) * uPx; float w = max(.045 + .07 * aR.w * aR.w, px * .8), fa = u > 1. ? 1. - (u - 1.) / (aH.x > 0. ? .22 : .40) : smoothstep(.15, .55, u); vP = position.xy; vW = a + r * position.x * w + f * position.y * (w * 1.5 + l * .35); vK = vec4(aH.z, fa, aR.w, aH.x); if (on < .5 || fa <= 0.) { gl_Position = vec4(2., 2., 2., 1.); vY = 0.; return; } gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; flat in vec4 vK; ${PATH}${DIM}void main() { CLIP float r = dot(vP, vP); if (r > 1.) discard; float a = (1. - r) * vK.y; float tw = .7 + .6 * vK.z; vec3 c = mix(tint(vK.x, 0.), vec3(1., .93, .85), .30 + .3 * vK.z); if (vK.w > 0.) c = mix(GOLD, c, uDay) * .55 + lamps(vW) * .5 + .10; o = vec4(c * 1.05 * a * tw * (1. + .25 * uBeat) * dimL(vW.xy) * uLight, a * .4); }`, { blend: 1, order: 9 }); }

  // ----- the two streams that run up the rim of the heart, his on the left and hers on the right, and meet over its middle
  const RIM = `float front() { return clamp((uS - ${F(T_RIM)}) / ${F(T_JOIN - T_RIM)}, 0., 1.); }
float ease(float f) { return f * f * (3. - 2. * f) * .35 + f * .65; }
vec2 hp(float a) { float s = sin(a), c = cos(a); return vec2(16. * s * s * s, 13. * c - 5. * cos(2. * a) - 2. * cos(3. * a) - cos(4. * a) + 2.5) * ${F(HD)} + vec2(0., ${F(CY)}); }
vec2 rim(float f) { return hp(3.14159 * (1. - f)); }
`;
  { const P = [], I = [], n = 190; for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) { const o = P.length / 3; P.push(-1, Math.pow(i / n, 0.9), k ? 1 : -1, 1, Math.pow(i / n, 0.9), k ? 1 : -1); if (i < n) I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    mesh(geoOf([["position", P, 3]], I), `in vec3 position; ${NOISE}${RIM}out vec3 vP; out vec3 vW; void main() { float f = position.y * ease(front()); vec2 a = rim(f), b = rim(min(f + .004, 1.)), c = rim(max(f - .004, 0.)); vec2 t = normalize(b - c + vec2(1e-5)); float w = .50 * smoothstep(-.05, .10, f) * (1. - .55 * smoothstep(.93, 1., f)); vec2 q = a + vec2(-t.y, t.x) * position.x * w; vW = vec3(q.x * position.z, q.y, .5); vP = vec3(position.x, f, position.z); if (uS < ${F(T_RIM)}) { gl_Position = vec4(2., 2., 2., 1.); vY = 0.; return; } gl_Position = pj(vW); }`,
      `in vec3 vP; in vec3 vW; ${PATH}${RIM}void main() { CLIP float v = vP.x, z = vP.y * 62., a = vn(vec2(v * 2.1 + 5. * vP.z, z * .55 - uT * 5.)), b = vn(vec2(v * 5. + 9., z * 1.6 - uT * 13.)), t = a * .55 + b * .45, core = 1. - v * v, br = smoothstep(.25, .62, t + .25 * core); vec3 c = tint(vP.z * 1.1, 0.); float hd = exp(-(ease(clamp((uS - ${F(T_RIM)}) / ${F(T_JOIN - T_RIM)}, 0., 1.)) - vP.y) * 26.) * (1. - uLet) ; vec3 col = c * (.72 + .2 * uBeat) * (.6 + .6 * br) + vec3(1., .92, .85) * (.26 * core * core * br + .8 * hd * core); float al = core * (.35 + .65 * br); o = vec4(col * al * uLight, al * .9); }`, { blend: 1, order: 10 });
    // their spray, and what falls down the middle after they have met
    const R = [], N1 = 2600, N2 = 620; for (let i = 0; i < N1 + N2; i++) { const e = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(rnd() * 6.2832); R.push(rnd(), e, rnd(), i < N1 ? (i % 2 ? 1 : -1) : (i % 2 ? 2 : -2)); }
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aR", R, 4]], N1 + N2);
    mesh(g, `in vec3 position; in vec4 aR; ${NOISE}${RIM}out vec2 vP; out vec3 vW; flat out vec4 vK; void main() { float sd = sign(aR.w), fa, w = .05 + .09 * aR.z * aR.z; vec3 a; vec2 t; bool on;
  if (abs(aR.w) < 1.5) { float e = ease(front()), f = fract(aR.x + uT * (.085 + .03 * aR.z)); on = f < e; vec2 p = rim(f), q = rim(min(f + .004, 1.)); t = normalize(q - p + vec2(1e-5)); vec2 n = vec2(-t.y, t.x); float o1 = aR.y * .42, k = fract(aR.x * 7. + uT * .8); p += n * o1; p.y -= abs(o1) * k * 1.2; a = vec3(p.x * sd, p.y, .5 + .6 * (aR.z - .5)); t.x *= sd; fa = (1. - .7 * k * min(abs(o1), 1.)) * smoothstep(0., .03, f); }
  else { float u = fract(aR.x + uT * .42), s = u * 2.05; on = uS > ${F(T_JOIN)} + aR.x * 1.6; float vx = aR.y * .42 + sd * .15, vy = 3.5 + 4. * aR.z; a = vec3(vx * s, ${F(CLEFT[1])} + vy * s - 7.6 * s * s, .7 + .5 * (aR.z - .5)); t = normalize(vec2(vx, vy - 15.2 * s)); fa = smoothstep(0., .06, u) * (1. - .75 * u); w *= .9; }
  vec3 fw = vec3(t, 0.), r = normalize(cross(fw, uCam - a)); w = max(w, length(uCam - a) * uPx * .8); vP = position.xy; vW = a + r * position.x * w + fw * position.y * w * 1.9; vK = vec4(sd, fa, aR.z, abs(aR.w)); if (!on || a.y < ${F(BOWL)} || uS < ${F(T_RIM)}) { gl_Position = vec4(2., 2., 2., 1.); vY = 0.; return; } gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; flat in vec4 vK; ${PATH}void main() { CLIP float r = dot(vP, vP); if (r > 1.) discard; float a = (1. - r) * vK.y; vec3 c = mix(tint(vK.x * 1.1, 0.), vec3(1., .92, .84), .25 + .45 * vK.z); o = vec4(c * 1.1 * a * (1. + .25 * uBeat) * uLight, a * .5); }`, { blend: 1, order: 11 }); }

  // ----- the sheet of water that runs over the edge of the bowl, and the mist that hangs over the pool
  { const P = [], I = [], n = 96; for (let i = 0; i <= n; i++) { P.push(i / n, 0, 0, i / n, 1, 0); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    [[4.55, -15.02, 5.0, -16.5, 0.35], [9.72, -16.15, 9.95, WL, 0.9]].forEach(([r0, y0, r1, y1, dt]) => mesh(geoOf([["position", P, 3]], I), `in vec3 position; out vec3 vW; out vec2 vP; void main() { float a = position.x * 6.28318, r = mix(${F(r0)}, ${F(r1)}, sqrt(position.y)); vP = vec2(position.x, position.y); vW = vec3(cos(a) * r, mix(${F(y0)}, ${F(y1)}, position.y), sin(a) * r); gl_Position = pj(vW); }`,
      `in vec3 vW; in vec2 vP; void main() { CLIP float on = sm5((uS - ${F(T_LAY + dt, 2)}) / 1.2); float x = vP.x * ${F(r0 * 14)}, t = vn(vec2(x, vP.y * 1.3 - uT * 3.)) * .6 + vn(vec2(x * 2.7, vP.y * 2.5 - uT * 5.)) * .4; float a = on * smoothstep(.36, .66, t) * .75; vec3 c = side(vW.x) * .75 + .22; o = vec4(c * a * (.8 + .5 * (1. - vP.y)) * uLight, a * .6); }`, { blend: 1, order: 7 }));
    const M = []; for (let i = 0; i < 26; i++) { const a = rnd() * 6.2832, r = 3 + 15 * rnd(); M.push(Math.cos(a) * r, WL + 1.3 + 1.5 * rnd(), Math.sin(a) * r * 0.8, rnd()); }
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", M, 4]], 26);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; out vec3 vW; flat out float vK; void main() { vec3 c = aA.xyz + vec3(1.5 * sin(uT * .2 + aA.w * 30.), .4 * sin(uT * .3 + aA.w * 11.), 0.), f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy; vW = c + (r * position.x * 5.5 + vec3(0., 1., 0.) * position.y * 1.7); vK = aA.w; gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; flat in float vK; void main() { CLIP float r = dot(vP, vP); if (r > 1.) discard; float a = (1. - r) * (1. - r) * uDay * .16 * (.4 + vn(vP * 2.2 + vK * 30. + uT * .15)); o = vec4((side(vW.x) * .8 + .15) * a * uLight, a * .5); }`, { blend: 1, order: 12, dry: 1 }); }

  // ----- petals: on the water of the channel, and carried on the air when the roses are open
  { const A = [], n = 260; for (let i = 0; i < n; i++) { const wat = i < 120; A.push(wat ? (rnd() - 0.5) * 6 : (rnd() - 0.5) * 60, rnd(), wat ? 24 + 100 * rnd() : -14 + 60 * rnd(), wat ? rnd() : 1 + rnd()); }
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4]], n);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; out vec3 vW; out vec3 vN; flat out vec2 vK; void main() { float sd = fract(aA.w), wat = step(aA.w, 1.); float on = sm5((uS - ${F(T_LAY + 2.6, 2)} - sd * 2.) / 1.2); float a = uT * (1. + sd) + sd * 40., b = sd * 50. + (wat > .5 ? uT * .1 : uT * 1.1); vec3 p = vec3(position.x * .75, position.y, 0.) * (wat > .5 ? .17 : .20) * on; p = vec3(p.x * cos(b) - p.y * sin(b), p.x * sin(b) + p.y * cos(b), 0.); vec3 c;
  if (wat > .5) { p = p.xzy; vN = vec3(0., 1., 0.); c = vec3(aA.x + .3 * sin(uT * .3 + sd * 20.), ${F(WL + 0.03)}, aA.z + .4 * sin(uT * .21 + sd * 9.)); } else { vN = vec3(0., sin(a), cos(a)); p = vec3(p.x, p.y * cos(a), -p.y * sin(a)); float h = fract(aA.y - uT * (.03 + .02 * sd)); p *= smoothstep(0., .05, h) * smoothstep(1., .9, h); c = vec3(aA.x + 1.6 * sin(uT * .5 + sd * 30.), ${F(GR)} + 34. * h, aA.z); }
  vP = position.xy; vK = vec2(aA.x, sd); vW = c + p; gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; in vec3 vN; flat in vec2 vK; void main() { CLIP if (length(vP * vec2(1., 1. - .25 * vP.y)) > .95) discard; vec3 c = mix(side(vK.x) * vec3(.95, .9, .95), vec3(.92, .84, .78), step(.72, fract(vK.y * 17.))); vec3 n = normalize(vN); if (n.z < 0.) n = -n; o = vec4(c * (light(n) * 2. + glow(vW, n) * 1.4 + uDay * .12) * uLight, 1.); }`, { order: 6, dry: 1 }); }

  // ----- the two lights: a drop of light each, and small drops of water that leap round it. He runs over the water of the channel; she waits in the bowl
  { const R = []; for (let k = 0; k < 2; k++) for (let i = 0; i < 90; i++) R.push(rnd(), rnd() * 6.2832, rnd(), k); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aR", R, 4]], 180);
    mesh(g, `in vec3 position; in vec4 aR; ${NOISE}out vec2 vP; out vec3 vW; flat out vec4 vK; void main() { bool hers = aR.w > .5; float u = fract(aR.x + uT * (1. + .4 * aR.z)), s = u * (hers ? .85 : .8), tt = uS - s; vec3 c = (hers ? uR : uG).xyz; float str = (hers ? uR.w : uG.w);
  if (!hers) { float e = clamp((tt - ${F(T_GO)}) / ${F(T_MEET - T_GO)}, 0., 1.); e = 1. - pow(1. - e, 1.45); c.z = mix(${F(Z0)}, ${F(HIS[2])}, e); }
  float v = .5 + .9 * aR.z; vec3 a = vec3(c.x + cos(aR.y) * v * s * 1.7, c.y - .35 + (3.2 + 2.6 * aR.z) * s - 6.8 * s * s, c.z + sin(aR.y) * v * s * 1.7); float w = max(.045 + .04 * aR.z, length(uCam - a) * uPx * .8); vec3 f = normalize(uCam - a), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy; vW = a + (r * position.x + cross(f, r) * position.y * 1.5) * w; float gone = 1. - sm5((uS - ${F(T_LAY + 0.8, 2)}) / 1.5); vK = vec4(aR.w, (1. - u) * min(str, 1.) * gone, aR.z, 0.); if (vK.y < .01) { gl_Position = vec4(2., 2., 2., 1.); vY = 0.; return; } gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; flat in vec4 vK; void main() { CLIP float r = dot(vP, vP); if (r > 1.) discard; float a = (1. - r) * vK.y; vec3 c = mix(vK.x > .5 ? ROSE : GOLD, vec3(1., .92, .84), .35 * vK.z + .1); o = vec4(c * 1.6 * a * uLight, a * .5); }`, { blend: 1, order: 13 });
    const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2);
    mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy; vI = aI; vA = min(q.w, 1.6); gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 2.6 + f * .4); }`,
      `in vec2 vP; flat in float vI; in float vA; void main() { CLIP float r = length(vP * 2.6); vec2 p = vP * 2.6; vec3 c = vI < .5 ? GOLD : ROSE; float y = p.y + .10, w = .34 * sqrt(clamp(1. - (y + .1) * (y + .1) / (y > -.1 ? .72 : .12), 0., 1.)) * (y > -.1 ? 1. - .55 * clamp((y + .1) / .85, 0., 1.) : 1.); float dr = smoothstep(.05, -.05, abs(p.x) - w) * smoothstep(0., .06, w), in1 = smoothstep(.9, .1, length((p + vec2(0., .10)) / vec2(.30, .42))); vec3 col = c * dr * 1.35 + vec3(1., .93, .80) * in1 * dr * 1.0; float ha = max(1. - r / 2.6, 0.); col += c * (exp(-r * r * 1.3) * .55 + ha * ha * ha * .18); o = vec4(col * vA * uLight, dr * min(vA, 1.) * .9); }`, { blend: 1, order: 14 }); }

  // ----- the letters: small white hearts of light that settle in the water
  { const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const A = []; lets.forEach(l => A.push(l[0], l[1], l[2], rnd())); const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4]], lets.length);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.z) / .9, e = sm5(u), tn = (1. - e) * 7.; vec3 p = position * .80 * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; vec3 w = mix(vec3(0., ${F(CLEFT[1])}, 1.), vec3(aA.xy, 2.), e) + vec3(0., 2. * sin(3.1416 * e), 0.) + p; w.y += .05 * sin(uT * 1.3 + aA.w * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { CLIP o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 6 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, -1.5, 0], EL_END = 0.085;
  const CAM = [
    [0.0, 0, -9, 10, 21, 19, 0.10, 0.17],
    [1.5, 0, -10.5, 24, 17, 15, 0.06, 0.15],
    [3.1, -0.6, -14.0, 80, 5.4, 5.2, 0.05, 0.135],
    [T_MEET - 1.6, -0.6, -14.0, 20, 5.4, 5.2, -0.05, 0.13],
    [T_MEET, 0, -13.7, 0, 4.4, 4.4, -0.03, 0.12],
    [T_LAY + 0.5, 0, -13.4, 0, 5.0, 5.0, -0.02, 0.115],
    [T_LAY + 2.4, 0, -7, 0, 14, 13, 0.06, 0.09],
    [T_LAY + 4.8, 0, -1, 0, 20.5, 19, 0.12, 0.075],
    [T_LIMB, FIN[0], FIN[1], 0, 21.5, 21.5, 0.05, 0.08],
    [T_LET + 1.7, 0, 3.2, 0, 19.5, 13, -0.08, 0.075],
    [T_STILL + 0.3, FIN[0], FIN[1], 0, 21, 21, -0.05, 0.085],
    [T_GLOW, FIN[0], FIN[1], 0, 21.5, 21.5, 0.0, EL_END],
  ];
  function two(t) {
    const e = hisE(t), z = mix(Z0, HIS[2], e), k = sm((12 - z) / 8), up = sm((t - T_LAY - 0.2) / 1.6), jy = Math.min(1, Math.max(0, (t - T_RIM) / (T_JOIN - T_RIM)));
    void jy; return { h: [HIS[0], mix(WL + 1.05, HIS[1], k) + 0.09 * Math.sin(t * 5.1) * (1 - k) - 0.6 * up, z], r: [HER[0], HER[1] + 0.10 * Math.sin(t * 2.3) - 0.6 * up, HER[2]] };
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), g = two(t).h, fw = sm((t - T_GO - 0.5) / 1.4) * (1 - sm((t - T_MEET + 1.6) / 1.5));
    U.uMoon.value.set(mix(0.088, 0.27, wide), mix(0.190, 0.35, wide));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], g[0] * 0.5, fw), e[2], mix(e[3], g[2] - 3, fw)], c = [0, 1, 2].map(i => mix(c0[i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.025 * Math.sin(t * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], EL_END, wide);
    camera.up.set(0, 1, 0);
    return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D, ap: 0.012 * Math.min(1.6, D / 60), near: 2, wide, exp: 1.12, bloom: mix(0.20, 0.10, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const b = two(t), met = Math.exp(-Math.pow((t - T_LAY) / 0.35, 2)), dim = 1 - 0.65 * sm((t - T_LAY - 1) / 3);
    U.uG.value.set(b.h[0], b.h[1], b.h[2], (1 + 0.6 * met + 0.2 * beat) * dim * sm((t - T_GO + 0.5) / 0.7)); U.uR.value.set(b.r[0], b.r[1], b.r[2], (0.9 + 0.08 * Math.sin(t * 3.3) + 0.6 * met + 0.2 * beat) * dim * sm((t - 0.2) / 0.8));
    U.uDay.value = sm((t - T_LAY - 0.2) / 3.4); U.uHeart.value = sm((t - T_LAY - 0.6) / 4); U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    return look(t, c.asp, st.vh, 1 / st.rn);
  }

  // the picture the water mirrors, drawn first, at half the size
  let rtM = null;
  function before({ renderer, camera: cam, aim, RW, RH }) {
    const w = Math.max(1, Math.ceil(RW / 2)), h = Math.max(1, Math.ceil(RH / 2));
    if (!rtM || rtM.width !== w || rtM.height !== h) { if (rtM) rtM.dispose(); rtM = new THREE.WebGLRenderTarget(w, h, { type: stage.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: true, stencilBuffer: false }); }
    if (!U.uSky.value) { renderer.setRenderTarget(skyPic); renderer.render(skyScene, cam); U.uSky.value = skyPic.texture; }
    U.uRS.value.set(RW, RH); U.uMir.value = null; U.uM.value = -1; dry.forEach(m => { m.visible = false; });
    aim(rtM, 10, true); renderer.render(scene, cam);
    U.uM.value = 1; dry.forEach(m => { m.visible = true; }); U.uMir.value = rtM.texture;
  }
  return { scene, camera, frame, before, depthCoc: true, edge: [0.80, 0.80, 1.0], last: null, n: nJ, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV69(root, assets) {
  const glc = root.querySelector("#hv69-gl");
  const stage = makeStage(THREE, root.querySelector("#hv69-3d")), fou = makeFountain(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, HOME = (BOOK + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 56.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 57. - vI.z;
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
      inst[k + 4] = i === HOME ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(fou, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
