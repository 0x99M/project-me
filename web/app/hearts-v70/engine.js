import * as THREE from "three";
// /hearts-v70 "The Cenote": the fifty-seventh bead holds a cave deep under the ground, dark, still water in it, and over a stone in the water a rose light waits. From high up in the dark a gold light comes down, straight to her, past the hanging stones, and small lights wake on the rock beside his way. When he is with her the rock over them opens: stone after stone lifts away, and the opening is a heart full of morning sky, gold on his side and rose on hers. The sun falls through it into the water, the water turns blue and green and holds a second heart, flowers open round the rim, vines hang down, thin falls run, white birds come in. Last small white hearts settle before the sky: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeCenote). Every finished bead is a picture.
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
// ---------- the cenote: a scene in three dimensions on the stage
// Deep under the ground lies a cave, dark, with still water in it, and on a stone in the water a rose light waits. From high up in the dark a gold light comes down, straight to her, past the hanging stones, and small lights wake on the rock beside his way.
// When he is with her the rock over them opens: stone after stone lifts away, and the opening is a heart full of morning sky, gold on his side and rose on hers. The sun falls through it into the water, the water turns blue and green and holds a second heart, flowers open round the rim, vines hang down, white birds come in.
// Last white hearts settle on the sky: an M and an S.
function makeCenote(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the rock opens; it is open; the whole is seen; the letters; still; it glows
  const T_GO = 0.4, T_MEET = 7.4, T_OPEN = 8.7, T_FULL = 13.6, T_LIMB = 15.2, T_LET = 15.8, T_LETD = 2.4, T_STILL = 19.0, T_GLOW = 20.6, T_BEAT = 22.25;
  // GR: the water; HIS, HER: where they are at last; the heart of sky lies in a plane that leans over them: z = ZH + LEAN (y - CY)
  const HD = 0.98, CY = 5.5, RBEAD = 40, GR = -14, ZH = -22, LEAN = 0.42, DF = 164, HIS = [-2.5, -7.6, 8], HER = [2.5, -8.0, 8];
  const H2 = (a, s) => [16 * Math.pow(Math.sin(a), 3) * HD * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD * s + CY];
  // a point of the heart, set where the eye at last sees it as a true heart although the rock leans
  const HP = (a, s, dz) => { const h = H2(a, s), z = ZH + LEAN * (h[1] - CY) + (dz || 0), k = (DF - z) / DF; return [h[0] * k, CY + (h[1] - CY) * k, z]; };
  const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], lets = [];
  LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") lets.push([(li ? 7.7 : -7.7) + (c - 2) * 1.52, 10.0 + (2 - r) * 1.52, T_LET + n++ / tot * (T_LETD - 0.7)]); })); });
  // his way down through the dark
  const WAY = [[-40, 40, 30], [-25, 31, 10], [-33, 17, 14], [-20, 6, 26], [-13, -5, 18], [-6.5, -9.0, 12], HIS];
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.2, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayP = e => { const n = WAY.length - 1, x = Math.min(0.99999, Math.max(0, e)) * n, i = Math.floor(x), u = x - i, a = WAY[Math.max(0, i - 1)], b = WAY[i], c = WAY[i + 1], d = WAY[Math.min(n, i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  const wayT = []; for (let i = 0; i <= 60; i++) { const t = T_GO + (T_MEET - T_GO) * i / 60; wayT.push([t, wayP(walkE(t))]); }
  // the second a place wakes: when he goes by near it, or when the rock opens
  const wakeAt = (x, y, z, r) => { let b = 1e9, bt = 0; wayT.forEach(([t, q]) => { const d = Math.hypot(q[0] - x, q[1] - y, (q[2] - z) * 0.6); if (d < b) { b = d; bt = t; } }); return b < 22 ? bt + b * 0.03 + 0.4 * r : T_OPEN + 0.4 + Math.hypot(x, y, z) * 0.02 + r; };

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

  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uDay: { value: 0 }, uLet: { value: 0 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uPx: { value: 0.001 }, uRk: { value: null } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const VS = `precision highp float; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; vec4 pj(vec3 w) { return projectionMatrix * viewMatrix * vec4(w, 1.); }
#define HIDE { gl_Position = vec4(2., 2., 2., 1.); return; }
`;
  const NOISE = `uniform float uT, uS, uLight, uBeat, uDay, uLet, uPx; uniform vec4 uG, uR; uniform vec3 uCam;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fb(vec2 p) { float a = 0., k = .5; for (int i = 0; i < 4; i++) { a += k * vn(p); p = mat2(.8, .6, -.6, .8) * p * 2.03 + 7.; k *= .5; } return a * 1.04; }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .56, .11), ROSE = vec3(1., .20, .40);
vec3 side(float x) { return mix(GOLD, ROSE, smoothstep(-4., 4., x)); }
// how far inside the heart a place of its plane is (below nought: outside)
float heart(vec2 p) { p = vec2(abs(p.x), p.y - ${F(CY)}) / ${F(HD)}; p.y -= 2.5; float s = pow(min(p.x / 16., 1.) + 1e-6, 1. / 3.), c = sqrt(max(1. - s * s, 0.)), c2 = c * c, e = -5. * (2. * c2 - 1.) - (8. * c2 * c2 - 8. * c2 + 1.), o = 13. * c - 2. * (4. * c2 * c - 3. * c); return min(min(e + o - p.y, p.y - e + o) * .75, (16. - p.x) * 1.2) * ${F(HD)}; }
float dimL(vec2 p) { vec2 q = abs(vec2(abs(p.x) - 7.7, p.y - 10.)); return 1. - .52 * uLet * smoothstep(5.8, 3.4, max(q.x, q.y)); }
// the morning sky over the cave
vec3 sky(vec2 p) { vec2 q = p - vec2(0., 1.); float r = length(q * vec2(1., .9)); vec3 c = mix(side(p.x * .8) * vec3(.66, .42, .50), mix(vec3(.30, .16, .10), vec3(.20, .06, .24), smoothstep(-8., 8., p.x)), smoothstep(6., 25., p.y + 3. * vn(p * .2)) * .7);
  float cl = fb(p * vec2(.13, .24) + vec2(uT * .02, 3.)), c2 = fb(p * vec2(.13, .24) + vec2(uT * .02 + .25, 3.5)); c = mix(c, side(p.x) * .62 + vec3(.20, .14, .12), smoothstep(.42, .74, cl) * (.45 + 1.9 * clamp(cl - c2 + .1, 0., .5))); c += (side(p.x) * .55 + vec3(.40, .30, .18)) * (.80 * exp(-r * r * .06) + .16 * exp(-r * .20)) * (1. + .22 * uBeat); return c * dimL(p); }
const vec3 HC = vec3(0., 7., -20.);
vec3 lit(vec3 w, vec3 n) { vec3 c = vec3(.034, .062, .092) * (.60 + .40 * n.y + .25 * n.x);
  vec3 a = uG.xyz - w, b = uR.xyz - w, d = HC - w; float la = dot(a, a), lb = dot(b, b), l = dot(d, d), il = 1. / sqrt(l + .01); c += GOLD * uG.w * (.3 + .7 * max(dot(a, n), 0.) / sqrt(la + .01)) / (1. + la * .022) + ROSE * uR.w * (.3 + .7 * max(dot(b, n), 0.) / sqrt(lb + .01)) / (1. + lb * .022);
  c += uDay * (1. + .15 * uBeat) * ((side(w.x * .5) * .75 + vec3(.32, .30, .30)) * (.22 + 1.15 * max(dot(d, n) * il, 0.)) * 1.5 / (1. + l * .0011) + vec3(.05, .13, .13) * max(-n.y * .6 + .5, 0.) * exp(-max(w.y + 14., 0.) * .05) + vec3(.20, .20, .17) * max(n.y, 0.)); return c; }
vec3 mist(vec3 c, vec3 w) { float d = max(w.z * -1. + 30., 0.); return mix(c, uDay * mix(vec3(.30, .22, .09), vec3(.30, .11, .13), smoothstep(-25., 25., w.x)) + (1. - uDay) * vec3(.012, .024, .036), (1. - exp(-d * .0035)) * .8); }
`;
  const FS = `precision highp float; out vec4 o; ${NOISE}`;
  const mesh = (geo, vs, fs, opt) => { opt = opt || {}; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4000);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: opt.u ? Object.assign({}, U, opt.u) : U, side: THREE.DoubleSide, vertexShader: VS + vs, fragmentShader: FS + fs }, opt.blend ? { transparent: true, premultipliedAlpha: true, depthWrite: false } : {})));
    m.frustumCulled = false; m.renderOrder = opt.order || 0; root.add(m); return m; };
  const geoOf = (lists, idx, instd) => { const g = instd ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); lists.forEach(([n, a, s]) => g.setAttribute(n, a.isBufferAttribute ? a : new THREE.BufferAttribute(new Float32Array(a), s))); if (idx) g.setIndex(idx); return g; };
  const inst = (geo, lists, n) => { lists.forEach(([name, arr, sz]) => geo.setAttribute(name, arr.isBufferAttribute ? arr : new THREE.InstancedBufferAttribute(new Float32Array(arr), sz))); geo.instanceCount = n; };
  const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0];

  // ----- the rock: its grain is painted once
  const rkPic = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 4, depthBuffer: false, stencilBuffer: false });
  const rkScene = new THREE.Scene(); { const m = new THREE.Mesh(geoOf([["position", QUAD, 3]]), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: {}, depthTest: false, depthWrite: false, vertexShader: "precision highp float; in vec3 position; out vec2 vP; void main() { vP = position.xy * 30.; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `precision highp float; in vec2 vP; out vec4 o; ${NOISE}
float hgt(vec2 p) { vec2 w = p + 2.2 * vec2(fb(p * .22), fb(p * .22 + 9.)); float st = fb(vec2(w.x * .10, w.y * .85)), cr = abs(fb(w * .34 + 20.) - .5), g = fb(w * 1.6); float pits = smoothstep(.62, .80, vn(w * 1.3 + 3.)); return st * .62 + g * .34 + .10 * smoothstep(0., .10, cr) - .06 * pits; }
void main() { float h = hgt(vP), e = .05; vec2 n = vec2(hgt(vP + vec2(e, 0.)) - h, hgt(vP + vec2(0., e)) - h) / e; float t = fb(vP * .5 + 40.); o = vec4(clamp(.5 - n * .46, 0., 1.), h, t); }` })); m.frustumCulled = false; rkScene.add(m); }
  // how a piece of rock looks: k the wetness near the water, moss where light can fall
  const ROCK = `uniform sampler2D uRk;
vec3 rock(vec3 w, vec3 n, float seed) { vec3 an = abs(n); an = pow(an, vec3(5.)); an /= an.x + an.y + an.z; vec2 of = vec2(seed * .37, seed * .37 + .13 * sin(w.x * .03)); vec4 sx = texture(uRk, w.zy / 60. + of), sy = texture(uRk, w.xz / 60. + of), sz = texture(uRk, w.xy / 60. + of), s = sx * an.x + sy * an.y + sz * an.z; sx.xy -= .5; sy.xy -= .5; sz.xy -= .5; vec3 m = normalize(n + (vec3(0., sx.y, sx.x) * an.x + vec3(sy.x, 0., sy.y) * an.y + vec3(sz.xy, 0.) * an.z) * 2.1);
  vec3 c = mix(vec3(.10, .085, .070), vec3(.46, .385, .30), smoothstep(.25, .85, s.z)) * mix(vec3(.86, .92, 1.02), vec3(1.12, .98, .84), s.w); c *= .50 + .75 * smoothstep(.25, .62, s.z); c *= 1. - .45 * smoothstep(20., 62., length(w.xy - vec2(0., 5.)) - .25 * w.z);
  float mo = smoothstep(.40, .62, s.w + .35 * n.y + .15 * exp(-max(w.y + 14., 0.) * .12) - .05); c = mix(c, mix(vec3(.030, .075, .018), vec3(.120, .200, .045), s.z), mo * (.45 + .4 * uDay)); float wet = smoothstep(2.6, .2, w.y + 14. - s.z * 1.5); c *= 1. - .55 * wet;
  vec3 l = lit(w, m), V = normalize(uCam - w); float sp = pow(max(dot(m, normalize(V + normalize(HC - w))), 0.), 24.) * uDay * .25 + pow(max(dot(m, normalize(V + normalize(uG.xyz - w))), 0.), 24.) * uG.w * .5 / (1. + dot(uG.xyz - w, uG.xyz - w) * .02); return mist(c * l + (.3 + .7 * wet) * sp * side(w.x) * .5, w); }
`;
  // the vault: from the rim of the heart outwards and forwards, over the water and round it
  const nz = (() => { const P = new Uint8Array(512); for (let i = 0; i < 256; i++) P[i] = P[i + 256] = Math.floor(rnd() * 256); const f = t => t * t * (3 - 2 * t); return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z), g = (i, j, k) => P[P[P[(X + i) & 255] + ((Y + j) & 255) & 255] + ((Z + k) & 255) & 255] / 255; return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w) - 0.5; }; })();
  const RIM = 1.13, NA = 256, NV = 58, NTU = 6;
  const vault = (a, v) => { if (v <= 0) { const k = -v, h = HP(a, mix(RIM, 1.0, Math.min(1, k)), mix(9, 0, k)), j = 1 + 0.035 * Math.sin(k * 3.14) * nz(h[0] * 0.5, h[1] * 0.5, k * 4); return [h[0] * j, CY + (h[1] - CY) * j, h[2]]; }
    const h = HP(a, RIM, 9), ph = Math.atan2(h[1] - CY + 2, h[0]), E = [Math.cos(ph) * 100, CY + Math.sin(ph) * 82], k = Math.pow(v, 1.25), x = mix(h[0], E[0], k), y = mix(h[1], E[1], k), z = h[2] + 5 * Math.sqrt(v) * Math.max(0, Math.sin(ph)) + 105 * v * v + 16 * v;
    const am = Math.min(1, v * 9), d = am * (9 * nz(x * 0.055, y * 0.055, z * 0.055 + 3) + 5 * nz(x * 0.14, y * 0.14, z * 0.14) + 2.2 * nz(x * 0.36, y * 0.36, z * 0.36)); const l = Math.hypot(x, y - CY) || 1; return [x + x / l * d * 0.6, y + (y - CY) / l * d * 0.6, z + d * 1.1]; };
  const VP = [], VN = [], VI = [], SURF = [];
  { const vv = j => j < NTU ? (j - NTU) / NTU : Math.pow((j - NTU) / NV, 1.45); for (let j = 0; j <= NV + NTU; j++) for (let i = 0; i <= NA; i++) { const a = (i / NA) * 6.283185, v = vv(j), p = vault(a, v), q = vault(a + 0.012, v), r = vault(a, v + 0.006), A = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], B = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(...n) || 1; const s = (n[2] * 1 - n[0] * p[0] * 0.02 - n[1] * (p[1] - CY) * 0.02) < 0 ? -1 : 1; n = n.map(e => e / l * s); VP.push(...p); VN.push(...n); if (v > 0.01) SURF.push([p[0], p[1], p[2], n[0], n[1], n[2], v, a]);
      if (i < NA && j < NV + NTU) { const k = j * (NA + 1) + i; VI.push(k, k + 1, k + NA + 2, k, k + NA + 2, k + NA + 1); } } }
  mesh(geoOf([["position", VP, 3], ["normal", VN, 3]], VI), `in vec3 position; in vec3 normal; out vec3 vW; out vec3 vN; void main() { vW = position; vN = normal; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; ${ROCK}void main() { if (vW.y < ${F(GR - 1)}) discard; vec3 n = normalize(vN); o = vec4(rock(vW, n, 0.) * uLight, 1.); }`);
  // seen from the front, is this place on the open heart?
  const onHeart = (x, y, z, m) => { const k = DF / (DF - z), X = x * k, Y = CY + (y - CY) * k; for (let i = 0; i < 40; i++) { const h = H2(i / 40 * 6.2832, m); if (Math.hypot(h[0] - X, h[1] - Y) < 1.5) return true; } const q = H2(0, m), s = Math.cbrt(Math.min(1, Math.abs(X) / (16 * HD * m))); if (s >= 1) return false; const a = Math.asin(s), up = H2(a, m)[1], lo = H2(Math.PI - a, m)[1]; return Y < up && Y > lo; };
  const zAt = (x, y) => { let b = 1e9, z = 0; for (const s of SURF) { const d = (s[0] - x) * (s[0] - x) + (s[1] - y) * (s[1] - y); if (d < b) { b = d; z = s[2]; } } return z; };

  // ----- stones: boulders in the water, the stone the two are on, stones that hang and stones that stand
  { const P = [], I = [], a = 18, b = 12; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const u = i / a * 6.28318, v = j / b * 3.14159, x = Math.sin(v) * Math.cos(u), y = Math.cos(v), z = Math.sin(v) * Math.sin(u), r = 1 + 0.42 * nz(x * 1.6 + 5, y * 1.6, z * 1.6) + 0.20 * nz(x * 4 + 9, y * 4, z * 4); P.push(x * r, y * r, z * r); if (i < a && j < b) { const k = j * (a + 1) + i; I.push(k, k + a + 1, k + a + 2, k, k + a + 2, k + 1); } }
    const A = [0, GR - 0.9, 8, 7.4, 3.2, 4.8, 0.3, 0.2, -5, GR - 0.5, 11, 3, 1.6, 2.4, 1.3, 0.5, 5.6, GR - 0.4, 5.5, 2.8, 1.9, 2.2, 2.6, 0.7]; const B = (x, z, s, h) => A.push(x, GR - 0.1 * s, z, s * (0.8 + 0.5 * rnd()), s * h, s * (0.8 + 0.4 * rnd()), rnd() * 6, rnd());
    for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * (13 + 30 * rnd()); B(x, -12 + 34 * rnd() * (Math.abs(x) / 30), 2 + 3.6 * rnd(), 0.5 + 0.4 * rnd()); } for (let i = 0; i < 9; i++) B(-11 + 22 * rnd(), -15 + 3 * rnd(), 1.4 + 1.8 * rnd(), 0.7); [[-15, 52, 3.6], [15.5, 58, 3.4], [-26, 44, 6], [27, 46, 6.4], [-19, 70, 3.4], [21, 76, 3.2]].forEach(q => B(q[0], q[1], q[2], 0.55));
    const M = A.length / 8, g = geoOf([["position", P, 3], ["normal", P, 3]], I, true); inst(g, [["aA", A.filter((e, i) => i % 8 < 4), 4], ["aB", A.filter((e, i) => i % 8 > 3), 4]], M);
    mesh(g, `in vec3 position; in vec3 normal; in vec4 aA; in vec4 aB; out vec3 vW; out vec3 vN; flat out float vK; void main() { float c = cos(aB.z), s = sin(aB.z); vec3 S = vec3(aA.w, aB.xy), p = position; p.y = p.y > .55 ? .55 + (p.y - .55) * .35 : p.y; vec3 q = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s), n = vec3(normal.x * c + normal.z * s, normal.y, normal.z * c - normal.x * s); vW = aA.xyz + q * S; vN = n / S; vK = aB.w; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; flat in float vK; ${ROCK}void main() { if (vW.y < ${F(GR - 0.6)}) discard; o = vec4(rock(vW, normalize(vN), vK) * uLight, 1.); }`);
    // hanging stones, each like a candle that has run
    const C = [], CI = [], ca = 12, cb = 16; for (let j = 0; j <= cb; j++) for (let i = 0; i <= ca; i++) { const u = i / ca * 6.28318, h = j / cb; C.push(u, h, 0); if (i < ca && j < cb) { const k = j * (ca + 1) + i; CI.push(k, k + 1, k + ca + 2, k, k + ca + 2, k + ca + 1); } }
    const T = [], put = (x, y, z, r, l) => T.push(x, y, z, r, l, rnd() * 9);
    const cand = SURF.filter(s => s[1] > 12 && s[4] < 0.1 && s[6] > 0.05 && s[6] < 0.8); for (let i = 0; i < 1400 && T.length / 6 < 130; i++) { const s = cand[Math.floor(rnd() * cand.length)], l = 4 + 17 * Math.pow(rnd(), 1.6), y = s[1] + 1.5; if ([0, 0.35, 0.7, 1].some(k => onHeart(s[0], y - l * k, s[2] + 1, 1.32))) continue; put(s[0], y + l * 0.15, s[2] + 0.2, 0.4 + l * 0.095, l); }
    [[-39, 70, 6, 3.2, 86], [42, 70, 2, 3.6, 86], [-56, 70, 30, 4.5, 90], [58, 72, 34, 4.5, 90]].forEach(c => put(c[0], c[1], c[2], c[3], -c[4]));
    for (let i = 0; i < 16; i++) { const x = (i % 2 ? 1 : -1) * (19 + 24 * rnd()), l = 3 + 6 * rnd(); put(x, GR - 0.5, -8 + 26 * rnd(), 0.8 + l * 0.12, -100 - l); }
    const h = geoOf([["position", C, 3]], CI, true), N2 = T.length / 6; inst(h, [["aA", T.filter((e, i) => i % 6 < 4), 4], ["aB", T.filter((e, i) => i % 6 > 3), 2]], N2);
    mesh(h, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}out vec3 vW; out vec3 vN; flat out float vK; void main() { float u = position.x, h = position.y, L = abs(aB.x), dn = aB.x > 0. ? -1. : aB.x < -99. ? 1. : -1.; bool col = aB.x < 0. && aB.x > -99.; if (L > 99.9 && !col) L -= 100.; float r = col ? 1. + 1.1 * pow(abs(h * 2. - 1.), 4.) : pow(1. - h, .8) * (aB.x > 0. ? 1.25 * pow(smoothstep(-.02, .30, h), .7) : 1. + .8 * exp(-h * 9.)); float bu = 1. + .16 * sin(u * 3. + aB.y * 7.) + .10 * sin(u * 5. + aB.y * 3. + h * 3.) + .14 * sin(h * (col ? 40. : 16.) + aB.y * 5. + .6 * sin(u * 2.)) * (col ? 1. : 1. - h); r *= aA.w * bu; vec3 n = vec3(cos(u), dn * -.18, sin(u)); vW = aA.xyz + vec3(n.x * r, dn * L * h, n.z * r) + vec3(sin(h * 3. + aB.y) - sin(aB.y), 0., 0.) * .25 * aA.w; vN = n + vec3(0., .3 * cos(h * (col ? 40. : 16.) + aB.y * 5.), 0.); vK = fract(aB.y * 3.1); gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; flat in float vK; ${ROCK}void main() { if (vW.y < ${F(GR - 0.6)}) discard; o = vec4(rock(vW, normalize(vN), vK) * uLight, 1.); }`); }

  // ----- the rock that shuts the heart: stone beside stone, that lift away one after the other
  { const S = []; for (let j = -1; j < 9; j++) for (let i = -1; i < 10; i++) S.push([-21 + i * 4.7 + (j % 2) * 2.3 + (rnd() - 0.5) * 2.6, CY - 17 + j * 4.4 + (rnd() - 0.5) * 2.4]); const P = [], N = [], C = [];
    S.forEach(([sx, sy], q) => { if (!onHeart(sx, sy, 0, 1.22)) return; let po = [[sx - 9, sy - 9], [sx + 9, sy - 9], [sx + 9, sy + 9], [sx - 9, sy + 9]]; S.forEach(([x, y], k) => { if (k === q || Math.hypot(x - sx, y - sy) > 13) return; const mx = (x + sx) / 2, my = (y + sy) / 2, dx = x - sx, dy = y - sy, f = p => (p[0] - mx) * dx + (p[1] - my) * dy, out = []; po.forEach((p, i) => { const r = po[(i + 1) % po.length], a = f(p), b = f(r); if (a <= 0) out.push(p); if (a * b < 0) { const u = a / (a - b); out.push([mix(p[0], r[0], u), mix(p[1], r[1], u)]); } }); po = out; });
      const cz = 0.5 + 0.7 * rnd(), tx = (rnd() - 0.5) * 0.22, ty = (rnd() - 0.5) * 0.22, on = T_OPEN + 0.5 + Math.hypot(sx, sy - 3) * 0.12 + 0.5 * rnd(), W = (p, s, z) => { const X = sx + (p[0] - sx) * s, Y = sy + (p[1] - sy) * s, Z = ZH + LEAN * (Y - CY) + 4.6 + z + (X - sx) * tx + (Y - sy) * ty, k = (DF - Z) / DF; return [X * k, CY + (Y - CY) * k, Z]; }, cc = W([sx, sy], 1, 0), tri = (a, b, c) => { const A = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], B = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = (Math.hypot(...n) || 1) * (n[2] < 0 ? -1 : 1); [a, b, c].forEach(p => { P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(cc[0], cc[1], cc[2], on); }); };
      po.forEach((p, i) => { const r = po[(i + 1) % po.length], a = W(p, 1.01, -2.2), b = W(r, 1.01, -2.2), c = W(p, 0.985, cz), d = W(r, 0.985, cz), e = W([sx, sy], 1, cz + 0.8); tri(a, b, d); tri(a, d, c); tri(c, d, e); }); });
    mesh(geoOf([["position", P, 3], ["normal", N, 3], ["aC", C, 4]]), `uniform float uS; in vec3 position; in vec3 normal; in vec4 aC; out vec3 vW; out vec3 vN; out float vE; void main() { float u = clamp((uS - aC.w) / 1.7, 0., 1.), e = u * u * (3. - 2. * u); if (u >= 1.) HIDE float a = e * 2.4 * sin(aC.x * 9.); vec3 p = (position - aC.xyz) * (1. - e * e), n = normal; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; n.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * n.xz; vW = aC.xyz + p + vec3(aC.x * .25, 9., -11.) * e; vN = n; vE = clamp((uS - aC.w + 1.) / 1.4, 0., 1.); gl_Position = pj(vW); }`,
      `in vec3 vW; in vec3 vN; in float vE; ${ROCK}void main() { vec3 n = normalize(vN); vec3 c = rock(vW, n, .4); c += side(vW.x) * vE * vE * (.22 + 1.6 * pow(1. - abs(n.z), 2.)); o = vec4(c * uLight, 1.); }`); }

  // ----- the sky behind it, and the light that comes in
  mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; out vec2 vP; void main() { vec3 w = vec3(position.x * 34., ${F(CY)} + position.y * 32., ${F(ZH - 15)}); vP = vec2(w.x, w.y - ${F(CY)}) * ${F(DF / (DF - ZH + 15))} + vec2(0., ${F(CY)}); gl_Position = pj(w); }`, `in vec2 vP; void main() { float on = smoothstep(${F(T_OPEN - 0.2)}, ${F(T_OPEN + 1.6)}, uS); o = vec4(mix(vec3(.004, .008, .014), sky(vP), on) * uLight, 1.); }`, { order: 4 });

  // ----- the water: it mirrors the heart, the rock and the two lights, and under it lies the pale ground
  mesh(geoOf([["position", [-110, 0, 150, 110, 0, 150, 110, 0, -40, -110, 0, 150, 110, 0, -40, -110, 0, -40], 3]]), `in vec3 position; out vec3 vW; void main() { vW = vec3(position.x, ${F(GR)}, position.z); gl_Position = pj(vW); }`, `in vec3 vW; ${ROCK}
float wv(vec2 p) { return vn(p * .55 + uT * vec2(.12, .32)) * .6 + vn(p * 1.5 + uT * vec2(-.3, .42)) * .28; }
void main() { vec2 p = vW.xz; vec3 V = normalize(uCam - vW); float D = length(uCam - vW), e = .12 + D * uPx * 1.5, h = wv(p); vec2 g = vec2(wv(p + vec2(e, 0.)) - h, wv(p + vec2(0., e)) - h) / e;
  float rr = length(p - vec2(0., 8.)), tr = uS - ${F(T_MEET)}, rg = 0.; for (int i = 0; i < 3; i++) { float x = rr - (tr - float(i) * .55) * 11.; rg += exp(-x * x * .5) * cos(x * 2.2) * step(0., tr) * exp(-rr * .025); } g += normalize(p - vec2(0., 8.) + .01) * rg * .8 * exp(-max(tr - 3., 0.));
  vec3 n = normalize(vec3(-g.x * .026, 1., -g.y * .046)), R = reflect(-V, n); R.y = abs(R.y) + 1e-3;
  // where the mirrored look meets the plane of the heart
  float k = (${F(ZH - LEAN * CY)} + ${F(LEAN)} * vW.y - vW.z) / (R.z - ${F(LEAN)} * R.y); vec3 q = vW + R * max(k, 0.); vec2 hp = vec2(q.x, q.y - ${F(CY)}) * ${F(DF)} / (${F(DF)} - q.z) + vec2(0., ${F(CY)}); float in1 = heart(hp), op = smoothstep(${F(T_OPEN + 0.6)}, ${F(T_OPEN + 3)}, uS);
  vec3 q2 = q; q2.z += 6. + .10 * dot(q.xy, q.xy) * .1; vec4 s = texture(uRk, q.xy / 60.); vec3 rc = mix(vec3(.07, .07, .06), vec3(.30, .26, .20), s.z); vec3 rf = rc * lit(q2, vec3(0., -.3, .95)) * .8;
  float band = smoothstep(-5.2, -3.6, in1) * smoothstep(.4, -.8, in1), fl = vn(hp * 1.6); rf = mix(rf, mix(vec3(.13, .15, .04), side(hp.x) * .80, smoothstep(.42, .6, fl)) * (.3 + .7 * op), band * op); rf = mix(rf, sky(hp), smoothstep(-.3, .5, in1) * op * step(0., k)); // the heart in the water
  float fr = .05 + .95 * pow(1. - max(dot(V, n), 0.), 3.4); vec3 body = mix(vec3(.004, .012, .018), vec3(.012, .205, .215), uDay); vec2 b = p + V.xz * 3. + g * .5; float ca = pow(1. - abs(vn(b * .32 + uT * .16) + vn(b * .37 - uT * .13) - 1.), 9.); float inl = exp(-dot(p - vec2(0., 6.), (p - vec2(0., 6.)) * vec2(1., .5)) * .0016); body += uDay * (vec3(.10, .42, .36) * ca * .7 + side(p.x) * .10) * inl; body *= .55 + .6 * inl;
  vec3 c = mix(body, rf * .92, clamp(fr * 1.05, 0., .93));
  for (int i = 0; i < 2; i++) { vec4 L = i == 0 ? uG : uR; vec3 l = L.xyz - vW, H = normalize(normalize(l) + V); float sp = pow(max(dot(normalize(vec3(n.x * 4., n.y, n.z * 3.6)), H), 0.), 700.); c += (i == 0 ? GOLD : ROSE) * L.w * (sp * 1.7 * (1. - .5 * uDay) + .11 / (1. + dot(l, l) * .05)); }
  float sh = length((p - vec2(0., 8.)) / vec2(8.6, 5.8)); c *= .45 + .55 * smoothstep(.85, 1.25, sh); c += side(p.x) * rg * rg * .10; o = vec4(mist(c, vec3(vW.xy, max(vW.z, 0.))) * uLight, 1.); }`, { order: 3 });

  // ----- vines that hang from the rim and the rock, their leaves, and the flowers: a wreath round the heart, gold on his side and rose on hers
  const VINE = `vec3 vine(vec4 A, vec2 B, float s) { return A.xyz + vec3(sin(s * 3. + B.y * 9.) * .5 * s + sin(uT * .8 + B.y * 20. + s * 1.5) * .05 * A.w * s * s, -A.w * s, B.x * s); }\n`;
  const VA = [], VB = [], LA = [], LB = [], FA = [], FB = [];
  const addVine = (x, y, z, l, out) => { const sd = rnd(); VA.push(x, y, z, l); VB.push(out, sd); const n = Math.round(l * 3.4); for (let i = 0; i < n; i++) { const s = (i + rnd()) / n; LA.push(x, y, z, l); LB.push(out, sd, s, rnd()); if (rnd() < 0.24 + 0.16 * s) { FA.push(x, y, z, l); FB.push(out, sd, s, rnd()); } } };
  for (let i = 0; i < 40; i++) { const a = (i + 0.5) / 40 * 6.2832; if (Math.cos(a) < -0.2) continue; const h = HP(a, 1.2 + 0.1 * rnd(), 10.5), side1 = Math.abs(h[0]) > 13 ? 1 : 0.32; addVine(h[0], h[1] + 0.5, h[2] + 0.8, (3 + 9 * rnd()) * side1, 0.3); }
  { const c = SURF.filter(s => s[1] > 16 && s[6] > 0.08 && s[6] < 0.6); for (let i = 0, k = 0; i < 900 && k < 44; i++) { const s = c[Math.floor(rnd() * c.length)], l = 6 + 18 * rnd(); if ([0, 0.3, 0.6, 1].some(u => onHeart(s[0], s[1] - l * u, s[2] + 1.5, 1.25))) continue; addVine(s[0], s[1] + 1, s[2] + 1.5, l, 0.5); k++; } }
  { const S = []; for (let i = 0; i <= 12; i++) { S.push(-1, i / 12, 0, 1, i / 12, 0); } const I = []; for (let i = 0; i < 12; i++) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); const g = geoOf([["position", S, 3]], I, true); inst(g, [["aA", VA, 4], ["aB", VB, 2]], VA.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}${VINE}out vec3 vW; void main() { vW = vine(aA, aB, position.y); vW.x += position.x * .09 * (1.2 - position.y); gl_Position = pj(vW); }`, `in vec3 vW; void main() { o = vec4(mist(vec3(.10, .12, .04) * lit(vW, vec3(0., 0., 1.)), vW) * uLight, 1.); }`); }
  // leaves and flowers of the wreath lie on the rim itself (length nought)
  for (let i = 0; i < 1500; i++) { const a = rnd() * 6.2832, k = Math.pow(rnd(), 1.3), h = HP(a, 1.10 + 0.24 * k, 9.6 + 1.6 * rnd()); LA.push(h[0], h[1], h[2], 0); LB.push(0, rnd(), 0, rnd()); }
  for (let i = 0; i < 760; i++) { const a = (i + rnd()) / 760 * 6.2832, k = Math.pow(rnd(), 1.5), h = HP(a, 1.09 + 0.20 * k, 10.4 + 1.6 * rnd()); FA.push(h[0], h[1], h[2], 0); FB.push(0, rnd(), 0, rnd()); }
  // on the stones and beside the water
  for (let i = 0; i < 420; i++) { const a = rnd() * 6.2832, r = Math.sqrt(rnd()), x = Math.cos(a) * r * 7, z = 8 + Math.sin(a) * r * 4.4, y = GR + 1.1 * (1 - r * r) + 0.35; (i % 5 < 3 ? [LA, LB] : [FA, FB]).forEach((q, j) => j ? q.push(0, rnd(), 0, rnd()) : q.push(x, y, z, 0)); }
  { const c = SURF.filter(s => s[1] < 14 && s[1] > GR && s[6] > 0.04 && s[6] < 0.55); for (let i = 0; i < 1100; i++) { const s = c[Math.floor(rnd() * c.length)]; if (nz(s[0] * 0.2, s[1] * 0.2, 3) < -0.02) continue; const q = i % 7 < 5 ? [LA, LB] : [FA, FB]; q[0].push(s[0] + rnd() * 1.4, s[1] + rnd() * 1.4, s[2] + 0.9, 0); q[1].push(0, rnd(), 0, rnd()); } }
  const OPENT = `float openAt(vec3 p, float r) { return ${F(T_OPEN + 1.2)} + clamp((p.y + 14.) / 34., 0., 1.6) * 2.4 + r * .9; }\n`;
  { const g = geoOf([["position", [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3]], null, true); inst(g, [["aA", LA, 4], ["aB", LB, 4]], LA.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}${VINE}${OPENT}out vec2 vP; out vec3 vW; out vec3 vN; flat out float vK; void main() { vec3 c = aA.w > 0. ? vine(aA, aB.xy, aB.z) : aA.xyz; float gr = .55 + .45 * sm5((uS - openAt(c, aB.w) + .6) / 1.4), a = aB.w * 6.283, t = .5 + .5 * sin(aB.y * 90. + aB.w * 40.); float s = (aA.w > 0. ? .95 : 1.25) * (.7 + .6 * fract(aB.w * 17.)) * gr; vec3 d = normalize(vec3(cos(a), sin(a) * .8 - .35, .25 + .6 * t)), r = normalize(cross(d, vec3(.3 * sin(a * 3.), .2, 1.))), n = normalize(cross(r, d)); if (n.z < 0.) n = -n; float y = position.y; vP = vec2(position.x, y); vW = c + (d * y + r * position.x * .36 - vec3(0., .30 * y * y, 0.)) * s + sin(uT * 1.1 + aB.w * 30.) * .03 * y; vN = n; vK = aB.w; gl_Position = pj(vW); }`, `in vec2 vP; in vec3 vW; in vec3 vN; flat in float vK; void main() { float x = abs(vP.x), w = sin(3.1416 * pow(vP.y, .72)); if (x > w) discard; vec3 c = mix(vec3(.030, .085, .016), vec3(.120, .235, .035), fract(vK * 7.3)); c *= .72 + .28 * smoothstep(0., .12, x) + .12 * sin(vP.y * 40. - x * 9.); vec3 l = lit(vW, normalize(vN + vec3(vP.x * .5, 0., 0.))) + uDay * vec3(.10, .13, .02); o = vec4(mist(c * l, vW) * uLight, 1.); }`);
    const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aA", FA, 4], ["aB", FB, 4]], FA.length / 4);
    mesh(h, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}${VINE}${OPENT}out vec2 vP; out vec3 vW; out vec3 vN; flat out vec3 vK; void main() { vec3 c = aA.w > 0. ? vine(aA, aB.xy, aB.z) : aA.xyz; float e = sm5((uS - openAt(c, aB.w)) / 1.1); if (e <= 0.) HIDE float a = aB.w * 50., s = (.62 + .62 * fract(aB.w * 23.)) * e; vec3 n = normalize(vec3(.7 * sin(aB.y * 60.), .55 * cos(aB.w * 90.) - .15, 1.)), r = normalize(cross(vec3(0., 1., 0.), n)), u = cross(n, r); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; vP = position.xy; vW = c + (r * q.x + u * q.y) * s + n * .45; vN = n; vK = vec3(c.x, fract(aB.w * 91.), aB.w); gl_Position = pj(vW); }`, `in vec2 vP; in vec3 vW; in vec3 vN; flat in vec3 vK; void main() { float r = length(vP), a = atan(vP.y, vP.x), pt = abs(fract(a * .795775) - .5) * 2., R = .62 + .38 * sqrt(max(1. - pt * pt, 0.)); if (r > R) discard; vec3 b = side(vK.x + (vK.y - .5) * 5.), c = mix(b, vec3(1., .90, .80), vK.y > .72 ? .75 : .12 + .25 * smoothstep(.3, .9, r)); c *= .62 + .38 * smoothstep(.98, .5, pt); c = mix(c, vec3(1., .70, .16), smoothstep(.26, .20, r)); vec3 n = normalize(vN + vec3(vP * .5, 0.)); o = vec4(mist(c * (lit(vW, n) * .92 + side(vK.x) * .07 * (1. + uBeat)), vW) * uLight, 1.); }`); }

  // ----- leaves that swim on the water, a flower on some of them
  { const A = []; for (let i = 0; i < 400 && A.length < 4 * 64; i++) { const x = (rnd() - 0.5) * 58, z = -8 + 78 * rnd(); if (Math.hypot(x / 9.5, (z - 8) / 6.6) < 1 || (Math.abs(x) < 7 && z > 14) || nz(x * 0.09, z * 0.06, 9) < -0.02) continue; A.push(x, z, 0.9 + 1.3 * rnd(), rnd()); } const n = A.length / 4;
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4]], n);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; out vec3 vW; flat out float vK; void main() { float a = aA.w * 40.; vP = position.xy; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aA.z; vW = vec3(aA.x + q.x + .15 * sin(uT * .4 + aA.w * 30.), ${F(GR + 0.10)} + .05 * sin(uT + a), aA.y + q.y); vK = aA.w; gl_Position = pj(vW); }`, `in vec2 vP; in vec3 vW; flat in float vK; void main() { float r = length(vP), a = atan(vP.y, vP.x); if (r > 1. || abs(a) < .22 * r) discard; vec3 c = mix(vec3(.035, .110, .030), vec3(.110, .230, .050), fract(vK * 9.)) * (.75 + .25 * smoothstep(.0, .16, abs(sin(a * 5.)))) + vec3(.10, .03, .02) * smoothstep(.86, 1., r); o = vec4(mist(c * lit(vW, vec3(0., 1., 0.)) * 1.6, vW) * uLight, 1.); }`);
    // each water flower: three rings of petals
    const L = []; for (let i = 0; i < n; i++) if (A[i * 4 + 3] > 0.42) for (let k = 0; k < 17; k++) L.push(A[i * 4], A[i * 4 + 1], A[i * 4 + 3], k); const h = geoOf([["position", [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3]], null, true); inst(h, [["aA", L, 4]], L.length / 4);
    mesh(h, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; out vec3 vW; out vec3 vN; flat out float vK; void main() { float e = sm5((uS - ${F(T_OPEN + 2.2)} - aA.z * 2.) / 1.6), ring = aA.w < 8. ? 0. : aA.w < 13. ? 1. : 2., n = ring < .5 ? 8. : ring < 1.5 ? 5. : 4., a = aA.w / n * 6.283 + ring * .4 + aA.z * 9., t = mix(1.45, .35 + .45 * ring, e), y = position.y, s = (1.25 - .22 * ring) * (.35 + .65 * e); vec3 d = vec3(cos(a), 0., sin(a)), r = vec3(-d.z, 0., d.x); vP = vec2(position.x, y); float el = t + y * .35; vW = vec3(aA.x + .15 * sin(uT * .4 + aA.z * 30.), ${F(GR + 0.2)}, aA.y) + (d * cos(el) + vec3(0., sin(el), 0.)) * y * s + r * position.x * .34 * s; vN = normalize(vec3(-d.x * sin(el), cos(el), -d.z * sin(el))); vK = aA.x; gl_Position = pj(vW); }`, `in vec2 vP; in vec3 vW; in vec3 vN; flat in float vK; void main() { if (abs(vP.x) > sin(3.1416 * pow(vP.y, .8)) + .02) discard; vec3 c = mix(vec3(1., .82, .62), side(vK) * vec3(1., .9, 1.), smoothstep(.15, 1., vP.y)); o = vec4(mist(c * (lit(vW, normalize(vN)) + side(vK) * .10 * uDay), vW) * uLight, 1.); }`); }

  // ----- two thin falls of water beside the heart, with the light in them
  { const A = []; [[-27, 17, 2.0], [28.5, 15, 1.9], [-32.5, 9, 1.0], [35, 22, 1.2]].forEach(([x, y, w]) => { let z = -30; for (let k = 0; k <= 6; k++) z = Math.max(z, zAt(x, mix(GR, y, k / 6))); A.push(x, y, z + 1.4, w); }); const S = [], I = []; for (let i = 0; i <= 10; i++) { S.push(-1, i / 10, 0, 1, i / 10, 0); if (i < 10) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } const g = geoOf([["position", S, 3]], I, true); inst(g, [["aA", A, 4]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; out vec3 vW; flat out float vK; void main() { float s = position.y; vP = vec2(position.x, s * (aA.y + 14.)); vK = s; vW = vec3(aA.x + position.x * aA.w * (.7 + .5 * s), mix(aA.y, ${F(GR)}, s), aA.z + 1.6 * sqrt(s)); gl_Position = pj(vW); }`, `in vec2 vP; in vec3 vW; flat in float vK; void main() { float on = clamp((uS - ${F(T_OPEN + 0.8)}) * 16. - vP.y, 0., 1.); float s = vn(vec2(vP.x * 3.4, vP.y * .30 - uT * 3.4)) * .6 + vn(vec2(vP.x * 9., vP.y * .7 - uT * 6.)) * .4, a = smoothstep(1., .35, abs(vP.x) + .5 * (1. - s)) * on; a *= (.35 + .75 * smoothstep(.35, .75, s)) * smoothstep(0., 2.5, vP.y + 1.5 * s - .8); float fo = smoothstep(${F(GR + 3)}, ${F(GR)}, vW.y); a = max(a, fo * .7 * on * smoothstep(1., .2, abs(vP.x)) * vn(vec2(vP.x * 4., uT * 5. + vP.y))); vec3 c = (side(vW.x) * .55 + vec3(.40, .46, .48)) * (.10 + .85 * uDay); o = vec4(c * a * uLight, a * .75); }`, { blend: 1, order: 5 }); }

  // ----- beams of the morning that come down through the heart into the water, and the soft light round the two
  { const B = []; for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7 * 2 - 1; B.push(u * 12 + rnd(), 9 - 7 * Math.abs(u) + 3 * rnd(), 1.5 + 1.7 * rnd(), rnd()); } const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", B, 4]], 7);
    mesh(g, `in vec3 position; in vec4 aA; out vec2 vP; out vec3 vW; flat out float vK; void main() { float s = .5 - position.y * .5; vec3 a = vec3(aA.x, aA.y, -14.), b = vec3(aA.x * 1.7 - 2., ${F(GR)}, 26.); vW = mix(a, b, s) + vec3(position.x * aA.z * (1. + 1.3 * s), 0., 0.); vP = vec2(position.x, s); vK = aA.w; gl_Position = pj(vW); }`, `in vec2 vP; in vec3 vW; flat in float vK; void main() { float a = 1. - vP.x * vP.x; a *= a * smoothstep(0., .12, vP.y) * (1. - .6 * vP.y) * uDay * (.085 + .045 * sin(uT * .4 + vK * 30.)) * (.6 + .6 * vn(vW.xy * .16 + uT * .12)); o = vec4((side(vW.x) * .6 + vec3(.42, .36, .28)) * a * uLight, 0.); }`, { blend: 1, order: 6 });
    // the two: a bright heart of light in a round glow
    const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy * 7.; vI = aI; vA = q.w; gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .5 * uDay) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uDay); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

  // ----- small lights on the rock that wake as he goes by; sparks behind him; dust in the beams; petals
  { const A = [], B = []; const c = SURF.filter(s => s[6] < 0.75 && s[1] > GR + 2); for (let i = 0; i < 620; i++) { const s = c[Math.floor(rnd() * c.length)], x = s[0] + s[3] * 0.5 + rnd() * 2, y = s[1] + s[4] * 0.5 + rnd() * 2, z = s[2] + s[5] * 0.6 + 0.4; A.push(x, y, z, 0); B.push(wakeAt(x, y, z, rnd()), rnd()); }
    for (let i = 0; i < 300; i++) { A.push(rnd(), rnd(), rnd(), 1); B.push(0, rnd()); } for (let i = 0; i < 240; i++) { A.push((rnd() - 0.5) * 46, rnd(), -12 + 46 * rnd(), 2); B.push(0, rnd()); } for (let i = 0; i < 170; i++) { A.push((rnd() - 0.5) * 40, rnd(), -10 + 50 * rnd(), 3); B.push(0, rnd()); }
    const W = wayT.filter((e, i) => i % 5 === 0).map(e => e[1]), g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}const vec3 WY[13] = vec3[13](${W.map(p => "vec3(" + p.map(e => F(e)).join(",") + ")").join(",")});
out vec2 vP; flat out vec4 vK; flat out float vM; void main() { vec3 c, k; float a, w; vM = aA.w; vP = position.xy; if (aA.w < .5) { c = aA.xyz; float e = clamp((uS - aB.x) / .9, 0., 1.); a = e * (.45 + .4 * sin(uT * (1. + aB.y) + aB.y * 60.)) * (1. - .55 * uDay) + .5 * exp(-pow((uS - aB.x - .5) * 2.2, 2.)); k = mix(mix(vec3(.02, .42, .50), vec3(.05, .22, .62), aB.y), side(c.x) + .1, .75 * uDay); w = .12 + .12 * aB.y; }
  else if (aA.w < 1.5) { float L = 1.1 + 1.3 * aA.y, tt = fract(aA.x + uT / L), b = (uS - tt * L - ${F(T_GO)}) / ${F(T_MEET - T_GO)}; if (b < .02 || b > 1.) HIDE float x = b * 12.; int i = int(min(x, 11.)); c = mix(WY[i], WY[i + 1], x - float(i)) + (vec3(aA.z, fract(aA.z * 17.), fract(aA.z * 31.)) - .5) * (1. + 2.5 * tt) - vec3(0., 2.4 * tt * tt, 0.); a = (1. - tt) * .9; k = GOLD; w = .10; }
  else if (aA.w < 2.5) { c = vec3(aA.x, ${F(GR)} + 34. * fract(aA.y + uT * .012), aA.z) + sin(vec3(1., 2., 3.) * aB.y * 40. + uT * .4); a = uDay * (.35 + .35 * sin(uT + aB.y * 80.)); k = side(c.x) + .25; w = .08; }
  else { float on = sm5((uS - ${F(T_OPEN + 2)} - aB.y * 2.) / 1.5), h = fract(aA.y - uT * (.03 + .02 * aB.y)); if (on <= 0.) HIDE c = vec3(aA.x + 2. * sin(uT * .5 + aB.y * 30. + h * 5.), ${F(GR)} + 38. * h, aA.z); float q = uT * (1. + aB.y) + aB.y * 40.; vec3 p = vec3(position.x * .7, position.y * cos(q), position.y * sin(q)) * .34 * on * smoothstep(0., .05, h); vK = vec4(mix(side(aA.x), vec3(1., .88, .78), .3 * fract(aB.y * 7.)) * .75, 1.); gl_Position = pj(c + p); return; }
  if (a < .01) HIDE vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); w = max(w, length(uCam - c) * uPx * 1.1); vK = vec4(k, a); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * w * 1.6); }`, `in vec2 vP; flat in vec4 vK; flat in float vM; void main() { float r = dot(vP, vP); if (r > 1.) discard; if (vM > 2.5) { o = vec4(vK.rgb * (.25 + .75 * uDay) * uLight, 1.); return; } float a = (1. - r) * (1. - r) * vK.a; o = vec4(vK.rgb * 1.7 * a * uLight, a * .3); }`, { blend: 1, order: 8 }); }

  // ----- white birds that come in through the heart and go round in it
  { const A = []; for (let i = 0; i < 16; i++) A.push(rnd(), rnd(), rnd(), i / 16); const P = [0, 0, 0.5, 0, 0, -0.5, 1, 0, -0.1, 1, 0, -0.1, 0, 0, -0.5, 2.1, 0, -0.6, 0, 0, 0.5, 0, 0, -0.5, -1, 0, -0.1, -1, 0, -0.1, 0, 0, -0.5, -2.1, 0, -0.6, 0.13, 0.05, -0.3, -0.13, 0.05, -0.3, 0, 0.05, 0.9, 0.12, 0, -0.4, -0.12, 0, -0.4, 0, 0, -1.1]; const g = geoOf([["position", P, 3]], null, true); inst(g, [["aA", A, 4]], 16);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out float vS; vec3 at(float t) { float in1 = sm5((uS - ${F(T_OPEN + 3)} - aA.w * 2.5) / 3.), a = t * (.34 + .10 * aA.x) + aA.w * 6.283; vec3 c = vec3(cos(a) * (17. + 8. * aA.y), -3. + 15. * aA.z * 1.6 + 1.5 * sin(t * .6 + aA.x * 9.), 12. + sin(a) * 14.); return mix(vec3(0., 9., -30.), c, in1); } void main() { if (uS < ${F(T_OPEN + 3)} + aA.w * 2.5) HIDE vec3 c = at(uT), f = normalize(at(uT + .05) - c + 1e-5), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r); float fl = sin(uT * (7. + 3. * aA.x) + aA.y * 20.) * (.5 + .5 * sin(uT * .7 + aA.x * 30.)); vec3 p = position * .62; p.y += abs(p.x) * fl * .7; vS = .8 + .2 * fl; gl_Position = pj(c + r * p.x + u * p.y + f * p.z); }`, `in float vS; void main() { o = vec4(vec3(1., .95, .90) * vS * uLight, 1.); }`); }

  // ----- the letters: small white hearts that settle before the sky
  { const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const A = []; lets.forEach(l => A.push(l[0], l[1], l[2], rnd())); const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4]], lets.length);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.z) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * .70 * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; vec3 w = mix(vec3(aA.x * 1.4, 27., 2.), vec3(aA.xy, 1.), e) + p; w.y += .05 * sin(uT * 1.3 + aA.w * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, -3, 0], EL_END = 0.05;
  const CAM = [
    [0.0, 0, -8, 4, 13, 12, 0.10, 0.07],
    [0.9, -4, 0, 4, 15, 13, 0.05, 0.02],
    [2.2, -26, 27, 10, 14, 13, -0.16, -0.10],
    [3.8, -28, 15, 14, 13.5, 13, 0.16, 0.0],
    [5.4, -14, 0, 18, 13, 12, 0.14, 0.05],
    [T_MEET - 0.2, -1, -8, 8, 11, 10, -0.05, 0.08],
    [T_OPEN, 0, -7, 6, 11.5, 11, -0.10, 0.07],
    [T_OPEN + 1.6, 0, 1, 0, 17, 17, -0.14, 0.0],
    [T_FULL - 0.8, 0, 0, 0, 20.5, 21, 0.10, 0.02],
    [T_LIMB, FIN[0], FIN[1], 0, 21.5, 26, 0.04, 0.05],
    [T_LET + 1.7, 0, 5, 0, 18.5, 16, -0.03, 0.04],
    [T_STILL + 0.3, FIN[0], FIN[1], 0, 21, 25.5, -0.03, 0.05],
    [T_GLOW, FIN[0], FIN[1], 0, 21.5, 26, 0.0, EL_END],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), fw = 0.75 * sm((t - 1.4) / 1.4) * (1 - sm((t - T_MEET + 1.6) / 1.6)), w = wayP(walkE(t));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], w[0] + 3, fw), mix(e[2], w[1] - 4, fw), mix(e[3], w[2], fw)], c = [0, 1, 2].map(i => mix(c0[i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.022 * Math.sin(t * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], EL_END, wide);
    camera.up.set(0, 1, 0);
    return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), Math.max(GR + 2.5, c[1] + D * Math.sin(el)), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D, ap: 0.012 * Math.min(1.6, D / 60), near: 2, wide, exp: 1.12, bloom: mix(0.20, 0.12, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.22 * Math.sin(t * 1.5);
    U.uG.value.set(g[0] + 0.7 * near, g[1] + bob, g[2], (1.25 + 0.5 * met + 0.15 * beat) * (1 - 0.35 * sm((t - T_OPEN - 1) / 3)) * sm((t + 0.2) / 0.8)); U.uR.value.set(HER[0] - 0.7 * near, HER[1] + 0.2 * near + 0.22 * Math.sin(t * 1.5 + 1.2 * (1 - near)), HER[2], (0.55 + 0.30 * near + 0.06 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * sm((t + 0.4) / 0.8));
    U.uDay.value = sm((t - T_OPEN - 0.6) / 4); U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  // the grain of the rock is painted once, before the first picture
  function before({ renderer, camera: cam }) { if (U.uRk.value) return; renderer.setRenderTarget(rkPic); renderer.render(rkScene, cam); U.uRk.value = rkPic.texture; }
  return { scene, camera, frame, before, depthCoc: true, edge: [0.60, 0.95, 0.92], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV70(root, assets) {
  const glc = root.querySelector("#hv70-gl");
  const stage = makeStage(THREE, root.querySelector("#hv70-3d")), cen = makeCenote(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, HOME = (FOUN + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 57.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 58. - vI.z;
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
      inst[k + 4] = i === HOME ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(cen, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
