import * as THREE from "three";
// /hearts-v67 "The Tulips": the fifty-fourth bead holds a flat land before dawn, mist lying low on it: a field of bare earth in rows inside a canal, windmills standing still round it. In the middle of the field, by a small well, a rose light waits. From far down the gravel way a gold light comes, straight to her: over the wooden bridge and between the rows, the lamps on their posts waking beside his way. When the two are together it goes out from them over the field: the tulips come up out of the earth, row after row, and open, gold on the one side and rose on the other; the mist lifts, the sun rises, the windmills begin to turn, the meadows turn green, butterflies and geese come. The view draws back: inside its canal the field of tulips is a heart. Last some of them turn white: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeTulips). Every finished bead is a picture.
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
// ---------- the tulips: a scene in three dimensions on the stage
// Flat land before dawn, mist lying low on it: a field of bare earth in rows inside a canal, windmills standing still round it. In the middle of the field, by a small well, a rose light waits. From far down the gravel way a gold light comes, straight to her: over the wooden bridge and between the rows, the lamps on their posts waking beside his way.
// When the two are together it goes out from them over the field: the tulips come up out of the earth, row after row, and open, gold on the one side and rose on the other; the mist lifts, the sun rises, the windmills begin to turn, the meadows turn green, butterflies and geese come.
// The view draws back: inside its canal the field of tulips is a heart. Last some of them turn white: an M and an S.
function makeTulips(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the water begins; the whole heart is seen; the letters; still; it glows
  const T_GO = 1.0, T_MEET = 7.4, T_LAY = 7.8, WV = 4.6, T_LIMB = 15.4, T_LET = 15.8, T_LETD = 2.4, T_STILL = 19.0, T_GLOW = 20.6, T_BEAT = 22.25;
  // RX, RY: how far apart the tulips stand in a row, and the rows; L_F: the level the field reaches to; WR: how far out it goes
  const HD = 1.15, CY = 1.5, RBEAD = 40, Y0 = -25, BOT = 14.5 * HD, MID = [0, CY], HIS = [-0.8, CY - 0.2], HER = [0.8, CY - 0.2], WR = 26, RX = 0.30833, RY = 0.4625, L_F = 0.905;
  const HPT = (a, s) => [16 * Math.pow(Math.sin(a), 3) * HD * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD * s + CY];
  const NP = 120, poly = []; for (let i = 0; i < NP; i++) { const p = HPT(i / NP * Math.PI * 2, 1); poly.push([p[0], p[1] - CY]); }
  // how far out from the heart's middle a place is: 1 on its line
  const level = (x, y) => { y -= CY; const r = Math.hypot(x, y); if (r < 1e-6) return 0; const dx = x / r, dy = y / r; let R = 1e9;
    for (let i = 0; i < NP; i++) { const a = poly[i], b = poly[(i + 1) % NP], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const t = (a[0] * ey - a[1] * ex) / den, u = (a[0] * dy - a[1] * dx) / den; if (t > 0 && u >= 0 && u <= 1 && t < R) R = t; }
    return r / R; };
  // the second it comes to a place so far from the middle; how high the ground is at a level: flat, a low dike round the field, the canal, flat again
  const twOf = d => T_LAY + WV * Math.pow(Math.min(1, d / WR), 1 / 0.9), dMid = (x, y) => Math.hypot(x - MID[0], y - MID[1]);
  const landZ = lv => 0.16 * sm((lv - 0.915) / 0.02) * sm((0.975 - lv) / 0.012) - 0.22 * sm((lv - 0.975) / 0.012) * sm((1.085 - lv) / 0.012);
  const inside = m => { for (;;) { const x = (rnd() - 0.5) * 40, y = (rnd() - 0.5) * 40 + CY; if (level(x, y) < m) return [x, y]; } };

  // ----- the letters: which places in the heart turn white, and when
  const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], lets = [];
  LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") lets.push([(li ? 9.25 : -9.25) + (c - 2) * 1.85, 7.0 + (2 - r) * 1.85, T_LET + n++ / tot * (T_LETD - 0.7)]); })); });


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

  // uG, uR: where the gold and the rose light are, and how bright; uWave: how many terraces down the water has come; uDay: how far the sun is up
  const U = { uT: stage.U.uT, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uWave: { value: 0 }, uDay: { value: 0 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const MAT = "uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix;\n";
  const NOISE = `uniform float uT, uS, uLight, uBeat, uWave, uDay; uniform vec4 uG, uR;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
vec3 h23(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .66, .14), ROSE = vec3(1., .34, .50), SUN = vec3(-.50, .38, .78);
const vec2 MID = vec2(${F(MID[0], 2)}, ${F(MID[1], 2)});
// how alive a place is: 0 before it has come there, 1 after
float life(vec2 p) { return sm5((uWave - length(p - MID)) / 2.2); }
// the light of the hour on a thing that faces n: grey and cold before dawn, warm once the sun is up
vec3 light(vec3 n) { return mix(vec3(.105, .120, .160), vec3(.36, .32, .27), uDay) + mix(vec3(.045, .055, .080), vec3(.58, .47, .32), uDay) * max(dot(n, SUN), 0.); }
// what the two lights throw on a thing at w
vec3 haze(vec3 c, float z) { return c; }
// the colour of a flower or a coral: gold on his side, rose on hers
vec3 bloomCol(float h, float x) { vec3 g = mix(vec3(1., .30, .01), vec3(1., .46, .03), fract(h * 3.7)), r = mix(vec3(.86, .05, .16), vec3(.95, .16, .30), fract(h * 3.7)); return mix(g, r, smoothstep(-1., 1., x)); }
vec3 lamps(vec3 w) { vec3 a = uG.xyz - w, b = uR.xyz - w; return GOLD * uG.w / (1. + dot(a, a) * .30) + ROSE * uR.w / (1. + dot(b, b) * .30); }
`;
  // ----- the land in one sheet: every level of it is the same heart, smaller. The field of rows inside, a low dike, the canal, the meadows outside
  { const NA = 600, RL = [0, 0.05, 0.1, 0.3, 0.5, 0.7, 0.85, 0.905, 0.915, 0.935, 0.955, 0.965, 0.975, 0.987, 1.0, 1.03, 1.06, 1.073, 1.085, 1.097, 1.12, 1.2, 1.5, 2.2, 3.5, 6, 14, 40];
    const NR = RL.length, P = new Float32Array((NA + 1) * NR * 3), L = new Float32Array((NA + 1) * NR * 2), I = []; let arc = 0, prev = null;
    for (let i = 0; i <= NA; i++) { const c = HPT(i / NA * Math.PI * 2, 1); if (prev) arc += Math.hypot(c[0] - prev[0], c[1] - prev[1]); prev = c;
      RL.forEach((lv, j) => { const o = i * NR + j; P.set([c[0] * lv, (c[1] - CY) * lv + CY, landZ(lv)], o * 3); L.set([lv, arc], o * 2); if (i < NA && j < NR - 1) I.push(o, o + NR, o + 1, o + 1, o + NR, o + NR + 1); }); }
    const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("aL", new THREE.BufferAttribute(L, 2)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide,
      vertexShader: `precision highp float; in vec3 position; in vec2 aL; ${MAT}out vec3 vW; out vec2 vL; void main() { vW = position; vL = aL; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vW; in vec2 vL; out vec4 o; uniform vec3 cameraPosition; ${NOISE}
void main() { vec2 p = vW.xy; float lv = vL.x, h = vW.z, lf = life(p), n2 = vn(p * 5.), n1 = .5 + .25 * (sin(p.x * 1.1 + 1.3 * sin(p.y * .7)) + sin(p.y * 1.3 + 1.1 * sin(p.x * .9))); vec3 col, up = vec3(0., 0., 1.);
  // the gravel of his way and of the round place in the middle
  float way = max((1. - smoothstep(.40, .54, abs(p.x) + .06 * (n2 - .5))) * step(p.y, ${F(CY, 2)}) * (1. - smoothstep(.972, .978, lv) * (1. - smoothstep(1.082, 1.088, lv))), 1. - smoothstep(1.45, 1.62, length(p - MID) + .08 * (n2 - .5)));
  vec2 bq = p * vec2(3.6, 7.2); bq.x += .5 * step(.5, fract(bq.y * .5)); vec2 bf = fract(bq); vec3 gravel = mix(vec3(.36, .19, .12), vec3(.46, .32, .22), h21(floor(bq))) * (.85 + .2 * n2) * (.55 + .45 * smoothstep(.0, .12, min(min(bf.x, 1. - bf.x) * .5, min(bf.y, 1. - bf.y))));
  if (h < -.05) { vec3 V = normalize(cameraPosition - vW), nr = normalize(vec3(.03 * sin(p.x * 3.3 + p.y * 1.7 + uT * 1.1) + .05 * (n2 - .5), .03 * sin(p.y * 3.1 - p.x * 1.3 - uT * .9), 1.)), R = reflect(-V, nr); float fr = pow(1. - max(dot(V, nr), 0.), 3.);
    vec3 skyc = mix(vec3(.05, .07, .12), mix(mix(vec3(1., .62, .22), vec3(.98, .46, .52), smoothstep(-9., 9., p.x)), vec3(.40, .58, .82), clamp(R.z * 1.25 - .15, 0., 1.)), uDay), w = mix(mix(vec3(.02, .04, .05), vec3(.03, .10, .10), uDay), skyc, .45 + .5 * fr);
    w += vec3(1., .86, .62) * pow(max(dot(R, SUN), 0.), 120.) * uDay * .35; float sh = min(lv - .977, 1.083 - lv) * 17.; w = mix(w, w * .45, 1. - smoothstep(0., .22, sh)); col = w + w * lamps(vW); }
  else { vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (n.z < 0.) n = -n; vec3 c;
    if (lv < .912) { float rg = .5 - .5 * cos(6.2832 * (p.y - 7.) / ${F(RY, 4)}); c = vec3(.16, .10, .06) * (.72 + .30 * n2) * (.55 + .45 * rg) * mix(vec3(.85, .92, 1.05), vec3(1.05, 1., .90), lf);
      float band = mod(floor((floor((p.y - 7.) / ${F(RY, 4)}) + 60.) / 3.) + step(0., p.x), 4.); vec3 bc = p.x < 0. ? (band < .5 ? vec3(1., .34, .01) : band < 1.5 ? vec3(1., .52, .03) : band < 2.5 ? vec3(.95, .20, .01) : vec3(1., .62, .10)) : (band < .5 ? vec3(.86, .05, .16) : band < 1.5 ? vec3(.95, .20, .34) : band < 2.5 ? vec3(.62, .02, .20) : vec3(.95, .36, .48));
      c = mix(c, mix(vec3(.05, .17, .04), bc, .38) * (.55 + .35 * n2), sm5(lf * 1.9 - .8) * rg * .82 * step(.62, abs(p.x) + step(${F(CY, 2)}, p.y)) * smoothstep(1.7, 2.0, length(p - MID))); }
    else if (lv < 1.18 + .06 * n1) { c = mix(vec3(.12, .15, .12), mix(vec3(.05, .20, .04), vec3(.13, .32, .06), n1), lf) * (.8 + .3 * n2); }
    else { // the meadows and fields outside, a patchwork with ditches between
      vec2 q = vec2(p.x * .955 + p.y * .296, -p.x * .296 + p.y * .955) * vec2(.085, .15), ci = floor(q), cf = fract(q); vec3 hh = h23(ci);
      vec3 fc = hh.x < .58 ? mix(vec3(.04, .16, .04), vec3(.10, .26, .05), hh.y) : hh.x < .76 ? vec3(.17, .22, .05) * (.8 + .4 * hh.y) : hh.x < .92 ? vec3(.15, .10, .06) * (.8 + .4 * hh.y) : mix(vec3(.30, .26, .40), vec3(.42, .36, .12), hh.y);
      fc *= .86 + .14 * sin(cf.x * (40. + 60. * hh.z)); if (hh.x > .66) { float ns = 5. + floor(7. * hh.z), si = floor(cf.x * ns), k = h21(ci * 7.3 + si); vec3 fl = k < .28 ? vec3(.26, .10, .46) : k < .5 ? vec3(.70, .70, .64) : k < .7 ? vec3(.50, .56, .70) : k < .86 ? vec3(.12, .18, .52) : vec3(.42, .22, .50); float rowm = .5 + .5 * sin(cf.y * 150.), gap = smoothstep(.0, .10, abs(fract(cf.x * ns) - .5) - .40); fc = mix(mix(fl * (.75 + .3 * rowm), vec3(.06, .20, .05), .25 + .2 * rowm), vec3(.14, .10, .06), gap); } float dt = min(min(cf.x, 1. - cf.x) / .085, min(cf.y, 1. - cf.y) / .15);
      c = mix(vec3(.12, .15, .12) * (.7 + .5 * hh.y), fc, lf) * (.82 + .26 * n2); c = mix(mix(vec3(.03, .05, .07), vec3(.10, .20, .26), uDay), c, smoothstep(.10, .22, dt)); }
    c = mix(c, gravel, way * step(lv, 3.)); col = c * (light(n) + .07) + c * lamps(vW) * 1.2; }
  col = mix(col, mix(vec3(.040, .050, .075), vec3(.50, .58, .62), uDay), smoothstep(45., 120., length(p)) * .7);
  o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the lights: the lamps on posts beside his way, that wake as he passes; the dust of light over the field
  const lam = []; for (let y = -23.4; y < CY - 2.4; y += 2.0) [-0.66, 0.66].forEach(x => lam.push([x, y, y > -17.2 && y < -14.2 ? 0.86 : 0.66]));
  const flt = [], shad = [];
  // ----- places along a level of the hill, a given way apart
  const TB = []; { let L = 0, pv = null; for (let i = 0; i <= 2400; i++) { const c = HPT(i / 2400 * Math.PI * 2, 1); if (pv) L += Math.hypot(c[0] - pv[0], c[1] - pv[1]); pv = c; TB.push([c[0], c[1] - CY, L]); } }
  const LEN = TB[TB.length - 1][2];
  const anyAt = lv => { const a = TB[Math.floor(rnd() * (TB.length - 1))]; return [a[0] * lv, a[1] * lv + CY]; };
  const onWay = (x, y) => Math.abs(x) < 1.2 && y < CY;
  const SOLID = `precision highp float; in vec3 vC; in vec3 vW; in vec3 vN; in float vE; out vec4 o; ${NOISE}
void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 col = vC * (light(n) + .08) + vC * lamps(vW) * 1.2 + vC * vE; o = vec4(max(haze(col, vW.z), 0.) * uLight, 1.); }`;
  const inst = (geo, lists, n) => { lists.forEach(([name, arr, sz]) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(arr), sz))); geo.instanceCount = n; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000); };
  const add = (geo, vs) => { const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: SOLID })); m.frustumCulled = false; root.add(m); };
  const BLADES = n => { const P = []; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n + 0.3, c = Math.cos(a), s = Math.sin(a), L = 0.22 + 0.1 * (i % 2); P.push(c * 0.02 - s * 0.04, s * 0.02 + c * 0.04, 0, c * 0.02 + s * 0.04, s * 0.02 - c * 0.04, 0, c * L, s * L, 1); } return P; };

  const NMO = 110, mot = []; for (let i = 0; i < NMO; i++) { const p = inside(0.88); mot.push([p[0], p[1], twOf(dMid(p[0], p[1])) + 0.6, rnd() * 6.283, 0.8 + 2.0 * rnd(), 0.3]); }

  // ----- the tulips: a stem (0), two bent leaves (1), six petals in a cup (2), in rows that the letters' squares fit. [x, y, height, seed], [colour], the second it turns white
  { const GB = [[1, 0.34, 0.01], [1, 0.52, 0.03], [0.95, 0.20, 0.01], [1, 0.62, 0.10]], RB = [[0.86, 0.05, 0.16], [0.95, 0.20, 0.34], [0.62, 0.02, 0.20], [0.95, 0.36, 0.48]], A = [], C = [], Tl = []; let n = 0;
    for (let j = -44; j < 30; j++) for (let i = -64; i < 64; i++) { const gx = (i + 0.5) * RX, gy = 7.0 + (j + 0.5) * RY; if (level(gx, gy) > L_F || (Math.abs(gx) < 0.62 && gy < CY) || dMid(gx, gy) < 1.78) continue;
      let tl = 99; for (const l of lets) if (Math.max(Math.abs(gx - l[0]), Math.abs(gy - l[1])) < 0.93) tl = l[2];
      const b = (gx < 0 ? GB : RB)[(Math.floor((j + 60) / 3) + (gx < 0 ? 0 : 1)) % 4], sh = 0.86 + 0.28 * rnd(); A.push(gx + (rnd() - 0.5) * 0.09, gy + (rnd() - 0.5) * 0.07, 0.40 + 0.13 * rnd(), rnd()); C.push(b[0] * sh, b[1] * sh, b[2] * sh); Tl.push(tl + 0.3 * rnd()); n++; }
    const P = [], K = [], I = []; const v = (x, y, z, k) => { P.push(x, y, z); K.push(k); return P.length / 3 - 1; };
    { const s = [0, 1, 2].map(i => [v(Math.cos(i * 2.094) * 0.014, Math.sin(i * 2.094) * 0.014, 0, 0), v(Math.cos(i * 2.094) * 0.011, Math.sin(i * 2.094) * 0.011, 1, 0)]); for (let i = 0; i < 3; i++) { const a = s[i], b = s[(i + 1) % 3]; I.push(a[0], b[0], a[1], b[0], b[1], a[1]); } }
    [0.6, 3.6].forEach(a => { const c = Math.cos(a), s = Math.sin(a), q = (o, w, z) => v(c * o - s * w, s * o + c * w, z, 1);
      const b = q(0, 0, 0.02), l1 = q(0.10, 0.075, 0.36), r1 = q(0.10, -0.075, 0.36), l2 = q(0.21, 0.055, 0.64), r2 = q(0.21, -0.055, 0.64), t = q(0.34, 0, 0.78); I.push(b, r1, l1, l1, r1, r2, l1, r2, l2, l2, r2, t); });
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, o = (i % 2) * 0.10, R = (r, da, z) => v(Math.cos(a + da) * r, Math.sin(a + da) * r, z, 2);
      const b = R(0.12, 0, 1.0), ml = R(0.80 - o, -0.56, 1.42), mr = R(0.80 - o, 0.56, 1.42), ul = R(0.76 - o, -0.36, 1.80), ur = R(0.76 - o, 0.36, 1.80), t = R(0.60 - o, 0, 2.08); I.push(b, mr, ml, ml, mr, ur, ml, ur, ul, ul, ur, t); }
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(K), 1)); inst(geo, [["aA", A, 4], ["aC", C, 3], ["aT", Tl, 1]], n);
    add(geo, `precision highp float; in vec3 position; in float aK; in vec4 aA; in vec3 aC; in float aT; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { vec2 P = aA.xy; float sd = aA.w, H = aA.z, lf = life(P), g = sm5(lf * 1.7) * (1. + .22 * sin(lf * 3.1416) * (1. - lf)), open = sm5(lf * 1.9 - .8), a = sd * 6.2832, ca = cos(a), sa = sin(a);
  float fr = exp(-pow((uWave - length(P - MID)) / 1.5, 2.)) * step(.01, uWave), wh = sm5((uS - aT) / .7); vec3 p = position; float z, f = p.z - 1.;
  if (aK > 1.5) { p.xy *= .20 * (1. + .25 * wh) * (.50 + .50 * open + .10 * uBeat) * mix(1., mix(.36, 1., open), smoothstep(.3, 1.05, f)); z = H + f * .27 * (.75 + .25 * open); } else { z = p.z * H * (aK > .5 ? .9 : 1.); if (aK > .5) p.xy *= .8 + .4 * open; }
  p.xy = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y); vec2 sw = (.012 + .034 * uDay) * vec2(sin(uT * 1.2 + P.x * .5 + P.y * .3), cos(uT * 1.0 + P.y * .4)) * z * z * 3.;
  vW = vec3(P + (p.xy + sw) * g, z * g); vN = aK > 1.5 ? vec3(p.xy * 3., .8) : vec3(0., 0., 1.); vE = aK > 1.5 ? .55 * wh : 0.;
  vec3 green = mix(vec3(.05, .17, .04), vec3(.11, .30, .06), fract(sd * 7.3)) * (.6 + .5 * position.z);
  vec3 c = mix(aC, vec3(1., .98, .94), wh), c2 = c * (.52 + .50 * f); if (fract(sd * 5.7) > .62) c2 = mix(c2, mix(c, vec3(1., .93, .70), .65), smoothstep(.55, 1.05, f) * (1. - wh));
  vC = aK > 1.5 ? mix(green * 1.2, c2, open) * (1. + .22 * uBeat + .8 * fr) : green; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- petals on the wind: where it goes over the field some fly up, and after that a few are always in the air. [x, y, the second, seed]
  { const NPT = 230, A = []; for (let i = 0; i < NPT; i++) { const p = inside(0.88); A.push(p[0], p[1], twOf(dMid(p[0], p[1])) + 0.5, rnd()); }
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -0.5, 0, 0.36, 0.1, 0, -0.36, 0.1, 0, -0.36, 0.1, 0, 0.36, 0.1, 0, 0, 0.5, 0]), 3)); inst(geo, [["aA", A, 4]], NPT);
    add(geo, `precision highp float; in vec3 position; in vec4 aA; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float sd = aA.w, a = uS - aA.z - sd * .5, per = 5. + 4. * sd, a2 = a < 3. ? a : mod(a, per), u = clamp(a2 / 3., 0., 1.), g = step(0., a) * sin(u * 3.1416);
  vec3 p = position * (.13 + .07 * fract(sd * 9.1)) * g; float r1 = a2 * (4. + 3. * sd) + sd * 20., c1 = cos(r1), s1 = sin(r1); p.yz = vec2(c1 * p.y - s1 * p.z, s1 * p.y + c1 * p.z); float r2 = sd * 6.2832 + a2 * 2., c2 = cos(r2), s2 = sin(r2); p.xy = vec2(c2 * p.x - s2 * p.y, s2 * p.x + c2 * p.y);
  vW = vec3(aA.xy, 0.) + vec3(1.3 * a2 + .5 * sin(a2 * 2. + sd * 9.), (sd - .5) * 1.2 * a2 + .4 * cos(a2 * 1.7 + sd * 5.), .5 + 2.2 * u * (1.45 - u)) + p; vN = vec3(0., 0., 1.); vE = .12;
  vC = bloomCol(sd, aA.x) * (.75 + .35 * fract(sd * 3.1)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- the grass of the dike and the canal's banks, and the reeds at the water's edge. [x, y, z, seed], height
  { const A = [], B = []; let n = 0; for (let i = 0; i < 3400; i++) { const lv = rnd() < 0.5 ? 0.92 + 0.05 * rnd() : 1.09 + 0.10 * rnd() * rnd(), p = anyAt(lv); if (onWay(p[0], p[1]) && Math.abs(p[0]) < 0.7) continue; A.push(p[0] + (rnd() - 0.5) * 0.2, p[1] + (rnd() - 0.5) * 0.2, Math.max(0, landZ(lv)) - 0.02, rnd()); B.push(0.20 + 0.30 * rnd()); n++; }
    for (let i = 0; i < 1500; i++) { const lv = rnd() < 0.5 ? 0.981 + 0.006 * rnd() : 1.079 - 0.006 * rnd(), p = anyAt(lv); if (Math.abs(p[0]) < 1.1 && p[1] < CY) continue; A.push(p[0] + (rnd() - 0.5) * 0.1, p[1] + (rnd() - 0.5) * 0.1, -0.22, rnd()); B.push(0.62 + 0.40 * rnd()); n++; }
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BLADES(3)), 3)); inst(geo, [["aA", A, 4], ["aB", B, 1]], n);
    add(geo, `precision highp float; in vec3 position; in vec4 aA; in float aB; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { vec2 P = aA.xy; float sd = aA.w, lf = life(P), reed = step(.6, aB), z = position.z * aB * (.8 + .2 * lf);
  vec2 sw = (.012 + .03 * uDay) * vec2(sin(uT * 1.1 + P.x * .35 + P.y * .2), cos(uT * .9 + P.y * .3)) * z * 3.;
  vW = vec3(P + position.xy * (1. + 1.4 * z) * (1. - .55 * reed) + sw, aA.z + z); vN = vec3(0., 0., 1.); vE = 0.;
  vec3 green = mix(vec3(.05, .19, .03), vec3(.17, .40, .06), fract(sd * 7.3)); green = mix(green, mix(vec3(.16, .24, .06), vec3(.34, .24, .10), position.z), reed);
  vC = mix(vec3(.13, .16, .13), green, .2 + .8 * lf) * (.55 + .6 * position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- the windmills: a stone foot (0), a tower (0.2) with lit windows (0.3) and a door (0.4), a gallery round it (1), a cap (2), and four sails (3 + which) that begin to turn when it comes to them. [x, y, size, the way it faces], [the second it begins, seed]
  { const A = [], B = []; let n = 0; [[0.62, 1.30], [-0.62, 1.30], [1.45, 1.26], [-1.45, 1.26], [2.25, 1.34], [-2.25, 1.34], [0.30, 1.9], [-1.0, 2.3], [1.9, 2.4], [-2.0, 2.1], [2.45, 2.0]].forEach(([a, lv], i) => { const p = HPT(a, lv), sz = i < 6 ? 1.45 + 0.25 * rnd() : 1.0; A.push(p[0], p[1], sz, -1.5708 + (rnd() - 0.5) * 0.7 + (p[0] > 0 ? -0.25 : 0.25)); B.push(twOf(dMid(p[0], p[1]) * 0.8), rnd()); shad.push([p[0], p[1], 0.8 * sz, 3.6 * sz]); n++; });
    const P = [], K = [], I = []; const v = (x, y, z, k) => { P.push(x, y, z); K.push(k); return P.length / 3 - 1; }, ring = (r, z, k) => { const o = []; for (let i = 0; i < 8; i++) o.push(v(Math.cos(i * 0.7854 + 0.39) * r, Math.sin(i * 0.7854 + 0.39) * r, z, k)); return o; }, band = (a, b) => { for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; I.push(a[i], a[j], b[i], a[j], b[j], b[i]); } }, quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
    band(ring(0.82, 0, 0), ring(0.74, 0.34, 0)); band(ring(0.72, 0.34, 0.2), ring(0.60, 1.3, 0.2)); band(ring(0.60, 1.3, 0.2), ring(0.42, 3.2, 0.2)); band(ring(0.62, 1.30, 1), ring(1.04, 1.30, 1)); band(ring(1.04, 1.30, 1), ring(1.04, 1.38, 1));
    { const r0 = ring(1.02, 1.62, 1), r1 = ring(1.02, 1.66, 1); band(r0, r1); for (let i = 0; i < 8; i++) { const c = Math.cos(i * 0.7854 + 0.39), s = Math.sin(i * 0.7854 + 0.39), t = 0.03; quad(v(c * 1.02 - s * t, s * 1.02 + c * t, 1.38, 1), v(c * 1.02 + s * t, s * 1.02 - c * t, 1.38, 1), v(c * 1.02 + s * t, s * 1.02 - c * t, 1.62, 1), v(c * 1.02 - s * t, s * 1.02 + c * t, 1.62, 1)); } }
    { const a = ring(0.50, 3.2, 2), b = ring(0.40, 3.55, 2), t = v(0, 0, 3.82, 2); band(a, b); for (let i = 0; i < 8; i++) I.push(b[i], b[(i + 1) % 8], t); quad(v(0.3, -0.04, 3.4, 2), v(0.3, 0.04, 3.4, 2), v(1.25, 0.04, 1.5, 2), v(1.25, -0.04, 1.5, 2)); }
    // windows on three sides at two heights, a door in front
    [[1.5708, 0.9], [-1.5708, 0.9], [3.1416, 1.75], [1.5708, 2.35], [-1.5708, 2.35], [0, 2.0]].forEach(([a, z]) => { const r = (z < 1.3 ? 0.72 - 0.12 * (z - 0.34) / 0.96 : 0.60 - 0.18 * (z - 1.3) / 1.9) + 0.012, c = Math.cos(a), s = Math.sin(a), w = 0.085; quad(v(c * r - s * w, s * r + c * w, z - 0.13, 0.3), v(c * r + s * w, s * r - c * w, z - 0.13, 0.3), v(c * r + s * w, s * r - c * w, z + 0.13, 0.3), v(c * r - s * w, s * r + c * w, z + 0.13, 0.3)); });
    quad(v(-0.725, -0.14, 0.34, 0.4), v(-0.725, 0.14, 0.34, 0.4), v(-0.685, 0.14, 0.86, 0.4), v(-0.685, -0.14, 0.86, 0.4));
    for (let s = 0; s < 4; s++) { const k = 3 + s; for (let q = 0; q < 6; q++) { const u0 = 0.30 + q * 0.37, u1 = u0 + 0.33; quad(v(u0, 0.04, 0, k), v(u1, 0.04, 0, k), v(u1, 0.44, 0, k), v(u0, 0.44, 0, k)); } quad(v(0, -0.035, 0, k), v(2.55, -0.035, 0, k), v(2.55, 0.035, 0, k), v(0, 0.035, 0, k)); quad(v(0.30, 0.44, 0, k), v(2.52, 0.44, 0, k), v(2.52, 0.47, 0, k), v(0.30, 0.47, 0, k)); quad(v(0.30, 0.235, 0, k), v(2.52, 0.235, 0, k), v(2.52, 0.250, 0, k), v(0.30, 0.250, 0, k)); }
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(K), 1)); inst(geo, [["aA", A, 4], ["aB", B, 2]], n);
    add(geo, `precision highp float; in vec3 position; in float aK; in vec4 aA; in vec2 aB; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float sd = aB.y, s0 = max(0., uS - aB.x), th = (.9 + .5 * sd) * (s0 - (1. - exp(-s0 * .7)) / .7) + sd * 6.2832, c = cos(aA.w), s = sin(aA.w); vec3 p = position, n; vE = 0.;
  if (aK > 2.5) { float a = th + (aK - 3.) * 1.5708, ca = cos(a), sa = sin(a); p = vec3(-.66 - (position.y > .036 ? .03 : 0.), p.x * sa + p.y * ca, 3.34 + p.x * ca - p.y * sa); n = vec3(-1., 0., .15); vC = position.y < .036 || position.y > .439 || (position.y > .23 && position.y < .26) ? vec3(.15, .10, .06) : mix(vec3(.74, .68, .54), vec3(.62, .55, .42), step(.5, fract(position.x * 1.35 + .2))); }
  else if (aK > 1.5) { n = vec3(p.xy, .5); vC = vec3(.11, .09, .08) * (1. + .5 * step(3.5, p.z)); } else if (aK > .5) { n = vec3(p.xy * .3, 1.); vC = vec3(.26, .17, .10); }
  else if (aK > .35) { n = vec3(-1., 0., .1); vC = vec3(.10, .16, .12); } else if (aK > .25) { n = vec3(p.xy, .1); vC = vec3(1., .62, .22); vE = .15 + .95 * (1. - uDay); }
  else { n = vec3(p.xy, .12); vC = aK > .1 ? mix(mix(vec3(.60, .56, .48), vec3(.44, .21, .12), step(.55, sd)), vec3(.30, .34, .22), step(.82, sd)) * (.84 + .16 * step(.5, fract(p.z * 2.6))) : vec3(.32, .29, .26) * (.85 + .15 * step(.5, fract(p.z * 6.))); }
  p *= aA.z; p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y); vW = vec3(aA.xy, 0.) + p; vN = n; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- the farmhouses: walls (0), a tiled roof (1), windows with a light in them (2), a door (3), a chimney (4). [x, y, size, the way it faces], seed
  { const A = [], B = []; let n = 0; const put = (x, y, sz, a) => { A.push(x, y, sz, a); B.push(rnd()); shad.push([x, y, 0.75 * sz, 1.2 * sz]); n++; };
    [[0.92, 1.36], [-0.92, 1.36], [1.82, 1.34], [-1.82, 1.34], [2.62, 1.42], [-2.62, 1.42]].forEach(([a, lv]) => { const p = HPT(a, lv); put(p[0], p[1], 1.0 + 0.25 * rnd(), rnd() * 6.28); });
    for (let i = 0; i < 900 && n < 20; i++) { const x = (rnd() - 0.5) * 80, y = (rnd() - 0.5) * 80 + CY, lv = level(x, y); if (lv < 1.45 || lv > 2.9 || (Math.abs(x) < 3 && y < CY)) continue; put(x, y, 0.9 + 0.4 * rnd(), 0.3 + (rnd() < 0.5 ? 0 : 1.5708)); }
    const P = [], K = [], Nn = [], I = []; const v = (x, y, z, k, nx, ny, nz) => { P.push(x, y, z); K.push(k); Nn.push(nx, ny, nz); return P.length / 3 - 1; }, quad = (p0, p1, p2, p3, k, nn) => { const a = v(...p0, k, ...nn), b = v(...p1, k, ...nn), c = v(...p2, k, ...nn), d = v(...p3, k, ...nn); I.push(a, b, c, a, c, d); };
    const X = 0.70, Y = 0.44, Hh = 0.62, Rz = 1.12;
    quad([-X, -Y, 0], [X, -Y, 0], [X, -Y, Hh], [-X, -Y, Hh], 0, [0, -1, 0]); quad([-X, Y, 0], [X, Y, 0], [X, Y, Hh], [-X, Y, Hh], 0, [0, 1, 0]); quad([-X, -Y, 0], [-X, Y, 0], [-X, Y, Hh], [-X, -Y, Hh], 0, [-1, 0, 0]); quad([X, -Y, 0], [X, Y, 0], [X, Y, Hh], [X, -Y, Hh], 0, [1, 0, 0]);
    [-X, X].forEach(x => { const a = v(x, -Y, Hh, 0, Math.sign(x), 0, 0), b = v(x, Y, Hh, 0, Math.sign(x), 0, 0), c = v(x, 0, Rz, 0, Math.sign(x), 0, 0); I.push(a, b, c); });
    quad([-X - 0.08, -Y - 0.10, Hh - 0.07], [X + 0.08, -Y - 0.10, Hh - 0.07], [X + 0.08, 0, Rz + 0.02], [-X - 0.08, 0, Rz + 0.02], 1, [0, -0.7, 0.7]); quad([-X - 0.08, Y + 0.10, Hh - 0.07], [X + 0.08, Y + 0.10, Hh - 0.07], [X + 0.08, 0, Rz + 0.02], [-X - 0.08, 0, Rz + 0.02], 1, [0, 0.7, 0.7]);
    [-0.42, 0.42].forEach(x => { quad([x - 0.11, -Y - 0.01, 0.24], [x + 0.11, -Y - 0.01, 0.24], [x + 0.11, -Y - 0.01, 0.48], [x - 0.11, -Y - 0.01, 0.48], 2, [0, -1, 0]); quad([x - 0.11, Y + 0.01, 0.24], [x + 0.11, Y + 0.01, 0.24], [x + 0.11, Y + 0.01, 0.48], [x - 0.11, Y + 0.01, 0.48], 2, [0, 1, 0]); });
    quad([X + 0.01, -0.10, 0.50], [X + 0.01, 0.10, 0.50], [X + 0.01, 0.10, 0.74], [X + 0.01, -0.10, 0.74], 2, [1, 0, 0]); quad([-0.10, -Y - 0.01, 0], [0.10, -Y - 0.01, 0], [0.10, -Y - 0.01, 0.44], [-0.10, -Y - 0.01, 0.44], 3, [0, -1, 0]);
    { const cx = 0.36, w = 0.07; quad([cx - w, -w, 0.8], [cx + w, -w, 0.8], [cx + w, -w, 1.28], [cx - w, -w, 1.28], 4, [0, -1, 0]); quad([cx - w, w, 0.8], [cx + w, w, 0.8], [cx + w, w, 1.28], [cx - w, w, 1.28], 4, [0, 1, 0]); quad([cx - w, -w, 0.8], [cx - w, w, 0.8], [cx - w, w, 1.28], [cx - w, -w, 1.28], 4, [-1, 0, 0]); quad([cx + w, -w, 0.8], [cx + w, w, 0.8], [cx + w, w, 1.28], [cx + w, -w, 1.28], 4, [1, 0, 0]); }
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(Nn), 3)); geo.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(K), 1)); inst(geo, [["aA", A, 4], ["aB", B, 1]], n);
    add(geo, `precision highp float; in vec3 position; in vec3 normal; in float aK; in vec4 aA; in float aB; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float sd = aB, c = cos(aA.w), s = sin(aA.w); vec3 p = position * aA.z, n = normal; vE = 0.;
  p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y); vW = vec3(aA.xy, 0.) + p; vN = n;
  if (aK < .5) vC = mix(mix(vec3(.66, .62, .54), vec3(.48, .24, .15), step(.5, sd)), vec3(.60, .50, .30), step(.8, sd)) * (.9 + .1 * step(.5, fract(position.z * 9.)));
  else if (aK < 1.5) vC = mix(vec3(.50, .14, .07), vec3(.16, .14, .15), step(.7, fract(sd * 3.7))) * (.82 + .18 * step(.5, fract(position.z * 11.)));
  else if (aK < 2.5) { vC = vec3(1., .64, .24); vE = (.12 + .95 * (1. - uDay)) * step(.25, fract(sd * 7.1 + position.x * 1.3)); } else if (aK < 3.5) vC = vec3(.12, .20, .14); else vC = vec3(.30, .16, .11);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- the rowing boats that lie on the canal. [x, y, the way it lies, seed]
  { const A = []; let n = 0; [[0.52, 1], [-0.95, 1], [1.55, 1], [-2.05, 1], [2.55, 1], [-0.28, 1]].forEach(([a]) => { const p = HPT(a, 1.045), q = HPT(a + 0.01, 1.045); A.push(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]) - 1.5708, rnd()); n++; });
    const P = [], K = [], I = []; const v = (x, y, z, k) => { P.push(x, y, z); K.push(k); return P.length / 3 - 1; };
    const top = [[0, 0.62], [0.17, 0.25], [0.19, -0.20], [0.14, -0.52], [-0.14, -0.52], [-0.19, -0.20], [-0.17, 0.25]], t = top.map(q => v(q[0], q[1], 0.16, 0)), b = top.map(q => v(q[0] * 0.5, q[1] * 0.86, -0.05, 0)), dk = top.map(q => v(q[0] * 0.84, q[1] * 0.92, 0.07, 0.5));
    for (let i = 0; i < 7; i++) { const j = (i + 1) % 7; I.push(t[i], b[i], t[j], t[j], b[i], b[j], t[i], t[j], dk[i], t[j], dk[j], dk[i]); } for (let i = 1; i < 6; i++) I.push(dk[0], dk[i], dk[i + 1]);
    [-0.25, 0.08].forEach(y => { const a = v(-0.17, y, 0.13, 1), b2 = v(0.17, y, 0.13, 1), c = v(0.17, y + 0.09, 0.13, 1), d = v(-0.17, y + 0.09, 0.13, 1); I.push(a, b2, c, a, c, d); });
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(K), 1)); inst(geo, [["aA", A, 4]], n);
    add(geo, `precision highp float; in vec3 position; in float aK; in vec4 aA; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float sd = aA.w, c = cos(aA.z), s = sin(aA.z), roll = .06 * sin(uT * 1.3 + sd * 20.); vec3 p = position * 1.25; p.xz = vec2(p.x + p.z * roll, p.z - p.x * roll);
  p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); vW = vec3(aA.xy, -.19 + .015 * sin(uT * 1.6 + sd * 9.)) + p; vN = vec3(position.xy * .5, aK > .2 ? 1. : .5); vE = 0.;
  vC = aK > .9 ? vec3(.36, .24, .13) : aK > .2 ? vec3(.26, .17, .10) : mix(mix(vec3(.10, .22, .30), vec3(.42, .10, .08), step(.5, sd)), vec3(.72, .68, .60), step(.11, position.z)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- the trees of the meadows: tall poplars in two cones. [x, y, height, seed]
  { const A = []; let n = 0; for (let i = 0; i < 5000 && n < 170; i++) { const x = (rnd() - 0.5) * 100, y = (rnd() - 0.5) * 100 + CY, lv = level(x, y); if (lv < 1.24 || lv > 3.2 || (Math.abs(x) < 2.2 && y < CY)) continue; for (let k = 0; k < 3 && n < 170; k++) { const H = 1.5 + 1.3 * rnd(); A.push(x + k * 0.9 * 0.955, y - k * 0.9 * 0.296, H, rnd()); shad.push([x + k * 0.9 * 0.955, y - k * 0.9 * 0.296, 0.2 * H, H]); n++; } }
    const P = [], I = []; const v = (x, y, z) => { P.push(x, y, z); return P.length / 3 - 1; }; [[0.30, 0.18, 0.72], [0.22, 0.50, 1.0]].forEach(([r, z0, z1]) => { const t = v(0, 0, z1), b = []; for (let i = 0; i < 6; i++) b.push(v(Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r, z0)); for (let i = 0; i < 6; i++) I.push(b[i], b[(i + 1) % 6], t); });
    { const a = v(-0.03, 0, 0), b = v(0.03, 0, 0), c = v(0, 0, 0.3), d = v(0, -0.03, 0), e = v(0, 0.03, 0); I.push(a, b, c, d, e, c); }
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); inst(geo, [["aA", A, 4]], n);
    add(geo, `precision highp float; in vec3 position; in vec4 aA; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float sd = aA.w, lf = life(aA.xy), H = aA.z; vec3 p = position * vec3(H * .62, H * .62, H); p.xy += .03 * uDay * p.z * vec2(sin(uT * 1.1 + aA.x * .4), cos(uT * .9 + aA.y * .3));
  vW = vec3(aA.xy, 0.) + p; vN = vec3(position.xy * 3., .5); vE = 0.; vC = position.z < .17 ? vec3(.13, .10, .07) : mix(vec3(.10, .13, .11), mix(vec3(.04, .16, .04), vec3(.11, .28, .06), fract(sd * 7.3)), lf) * (.6 + .5 * position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- things made of boxes: the bridge over the canal, the lamp posts, the well in the middle, the cows of the meadows. [x, y, z], [size], [colour]
  { const A = [], S = [], C = []; let n = 0; const put = (x, y, z, sx, sy, sz, c) => { A.push(x, y, z); S.push(sx, sy, sz); C.push(c[0], c[1], c[2]); n++; }, WOOD = [0.24, 0.15, 0.09], STONE = [0.30, 0.28, 0.26];
    const yb = CY - BOT * 1.03; for (let k = -8; k <= 8; k++) { const y = yb + k * 0.17, zz = 0.20 - 0.10 * (k / 8) * (k / 8); put(0, y, zz, 1.10, 0.16, 0.06, WOOD.map(q => q * (0.8 + 0.4 * rnd()))); }
    [-0.55, 0.55].forEach(x => { put(x, yb, 0.58, 0.05, 2.9, 0.05, WOOD); for (let k = -2; k <= 2; k++) put(x, yb + k * 0.7, 0.36, 0.06, 0.06, 0.46, WOOD); });
    lam.forEach(m => put(m[0], m[1], m[2] / 2 - 0.05, 0.05, 0.05, m[2] - 0.1, [0.10, 0.10, 0.11]));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; put(0.50 * Math.cos(a), CY + 0.55 + 0.50 * Math.sin(a), 0.16, 0.20, 0.20, 0.32, STONE.map(q => q * (0.8 + 0.4 * rnd()))); }
    for (let i = 0, k = 0; i < 400 && k < 14; i++) { const x = (rnd() - 0.5) * 70, y = (rnd() - 0.5) * 70 + CY, lv = level(x, y); if (lv < 1.3 || lv > 2.3 || (Math.abs(x) < 3 && y < CY)) continue; k++; const h = rnd() * 6.28, c = Math.abs(Math.cos(h)) > 0.7, W = [0.62, 0.58, 0.52], Bk = [0.04, 0.035, 0.03], dx = c ? 1 : 0, dy = c ? 0 : 1, sx = c ? 0.62 : 0.26, sy = c ? 0.26 : 0.62;
      put(x, y, 0.42, sx, sy, 0.30, W); put(x + dx * 0.10, y + dy * 0.10, 0.50, sx * 0.4, sy * 0.4 + 0.2 * dx, 0.16, Bk); put(x + dx * 0.40, y + dy * 0.40, 0.44, 0.2, 0.2, 0.2, Bk); [[-0.22, -0.08], [-0.22, 0.08], [0.22, -0.08], [0.22, 0.08]].forEach(q => put(x + dx * q[0] + dy * q[1], y + dy * q[0] + dx * q[1], 0.14, 0.06, 0.06, 0.28, W)); }
    const bx = new THREE.BoxGeometry(1, 1, 1), geo = new THREE.InstancedBufferGeometry(); geo.setIndex(bx.index); geo.setAttribute("position", bx.attributes.position); geo.setAttribute("normal", bx.attributes.normal); inst(geo, [["aA", A, 3], ["aS", S, 3], ["aC", C, 3]], n);
    add(geo, `precision highp float; in vec3 position; in vec3 normal; in vec3 aA; in vec3 aS; in vec3 aC; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { vW = aA + position * aS; vN = normal; vE = 0.; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- the shadows the morning sun lays on the land: of the windmills, the houses and the trees. [x, y, how wide, how high the thing is]
  { const A = []; shad.forEach(q => A.push(q[0], q[1], q[2], q[3]));
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); inst(geo, [["aA", A, 4]], shad.length);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: `precision highp float; in vec3 position; in vec4 aA; ${MAT}${NOISE}out vec2 vQ; void main() { vec2 d = -normalize(SUN.xy), sd = vec2(-d.y, d.x); float len = aA.w * mix(2.6, 1.5, uDay);
  vec3 w = vec3(aA.xy + sd * position.x * aA.z * mix(1., .55, position.y) + d * (position.y * len - aA.z * .5), .035); vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `precision highp float; in vec2 vQ; out vec4 o; uniform float uDay; uniform float uLight;
void main() { float a = (1. - smoothstep(.55, 1., abs(vQ.x))) * (1. - smoothstep(.5, 1., vQ.y)) * smoothstep(0., .08, vQ.y) * .62 * uDay; o = vec4(vec3(.0, .02, .04) * uLight, a); }` }));
    m.frustumCulled = false; m.renderOrder = 2; root.add(m); }

  // ----- the ducks on the canal: small white shapes that paddle round their places
  { const ND = 16, A = []; for (let i = 0; i < ND; i++) { let p; do { p = anyAt(1.03); } while (Math.abs(p[0]) < 2.5 && p[1] < CY); A.push(p[0], p[1], rnd(), 0); }
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0.20, 0, 0.09, 0.02, 0, -0.09, 0.02, 0, 0.09, 0.02, 0, 0.06, -0.16, 0, -0.09, 0.02, 0, 0.06, -0.16, 0, -0.06, -0.16, 0, -0.09, 0.02, 0, 0, 0.30, 0.02, 0.035, 0.20, 0.02, -0.035, 0.20, 0.02]), 3)); inst(geo, [["aA", A, 4]], ND);
    add(geo, `precision highp float; in vec3 position; in vec4 aA; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float sd = aA.z, dir = sd > .5 ? 1. : -1., th = uT * (.25 + .3 * sd) * dir + sd * 40., r = .28 + .2 * fract(sd * 5.3);
  vec3 p = position * 1.5; float ha = th + (dir > 0. ? 0. : 3.1416), c = cos(ha), s = sin(ha); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  vW = vec3(aA.xy + r * vec2(cos(th), sin(th)), -.20 + p.z + .012) + vec3(p.xy, 0.); vN = vec3(0., 0., 1.); vE = 0.; vC = position.z > .01 ? vec3(.90, .40, .04) : vec3(.80, .78, .72); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  // ----- the mist of the morning: it lies low over the fields before dawn; what goes out from the two lifts it away
  { const A = [], B = []; let n = 0; for (let i = 0; i < 16; i++) { const a = rnd() * 6.2832, r = 5 + 19 * rnd(); A.push(r * Math.cos(a), CY + r * Math.sin(a), 0.7 + 0.5 * rnd(), 3.4 + 3.0 * rnd()); B.push(rnd()); n++; }
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); inst(geo, [["aA", A, 4], ["aB", B, 1]], n);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false,
      vertexShader: `precision highp float; in vec3 position; in vec4 aA; in float aB; ${MAT}${NOISE}out vec2 vQ; out vec3 vW; out vec2 vF; void main() { float sd = aB, gone = sm5((uWave - length(aA.xy - MID) + 5.) / 3.);
  vec3 c = aA.xyz + vec3(.8 * sin(uT * .11 + sd * 30.), .5 * cos(uT * .09 + sd * 17.), 0.) + vec3(0., 0., 2.5) * gone;
  vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vW = c + (rt * position.x * 1.6 + up * position.y * .34) * aA.w * (1. + .4 * gone) * step(gone, .995); vQ = position.xy; vF = vec2(1. - gone, sd); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; in vec2 vQ; in vec3 vW; in vec2 vF; out vec4 o; ${NOISE}
void main() { float d = length(vQ), a = (1. - smoothstep(.15, 1., d)) * (.78 + .22 * sin(vQ.x * 4. + vF.y * 20. + .6 * sin(vQ.y * 5. + uT * .3))) * vF.x * .30;
  vec3 col = mix(vec3(.20, .24, .33), vec3(.95, .78, .66), uDay) * (.85 + .25 * vQ.y) + lamps(vW) * .9; o = vec4(col * uLight, a); }` }));
    m.frustumCulled = false; m.renderOrder = 5; root.add(m); }

  // ----- the butterflies: each comes when the field round its place is awake. [x, y, the second, seed]
  { const NBF = 46, bf = []; for (let i = 0; i < NBF; i++) { const p = inside(0.86); bf.push([p[0], p[1], twOf(dMid(p[0], p[1])) + 0.8 + 1.5 * rnd(), rnd()]); }
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0.13, 0, 0, -0.11, 0, -0.34, -0.20, 0, 0, 0.13, 0, -0.34, -0.20, 0, -0.40, 0.27, 0, 0, 0.13, 0, 0.34, -0.20, 0, 0, -0.11, 0, 0, 0.13, 0, 0.40, 0.27, 0, 0.34, -0.20, 0]), 3));
    const A = new Float32Array(NBF * 4); bf.forEach((q, i) => A.set(q, i * 4)); geo.setAttribute("aA", new THREE.InstancedBufferAttribute(A, 4)); geo.instanceCount = NBF; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide,
      vertexShader: `precision highp float; in vec3 position; in vec4 aA; ${MAT}${NOISE}out vec3 vC; out vec3 vW; void main() { float sd = aA.w, g = sm5((uS - aA.z) / .8), th = uT * (.45 + .5 * sd) * (sd > .5 ? 1. : -1.) + sd * 40., r = .9 + 1.6 * fract(sd * 5.3);
  float f = .15 + 1.0 * abs(sin(uT * (9. + 5. * sd) + sd * 30.)); vec3 p = vec3(position.x * cos(f), position.y, abs(position.x) * sin(f)) * g * (.42 + .25 * fract(sd * 9.1));
  float ha = th + (sd > .5 ? 0. : 3.1416), c = cos(ha), s = sin(ha); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  vW = vec3(aA.xy + r * vec2(cos(th), sin(th)), 1.05 + .35 * sin(uT * 1.3 + sd * 9.) + 2. * (1. - g)) + p; vC = mix(bloomCol(sd, aA.x) * .6 + .40, vec3(.97, .95, .90), step(.7, fract(sd * 3.3))) * (.8 + .5 * abs(position.x));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vC; in vec3 vW; out vec4 o; ${NOISE}
void main() { vec3 col = vC * (light(vec3(0., 0., 1.)) + .10) + vC * lamps(vW); o = vec4(max(col, 0.) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }
  // ----- the geese: white birds that come over the fields in a wedge once it is day, and go round it
  { const NE = 13, P = [], K = [], Ix = []; const tri = (a, b, c, k) => { P.push(...a, ...b, ...c); K.push(k, k, k); };
    [1, -1].forEach(s => { tri([0, 0.16, 0], [0.62 * s, 0.10, 0], [0, -0.14, 0], 1); tri([0.62 * s, 0.10, 0], [0.58 * s, -0.16, 0], [0, -0.14, 0], 1); tri([0.62 * s, 0.10, 0], [1.25 * s, -0.10, 0], [0.58 * s, -0.16, 0], 2); });
    tri([0.07, 0.1, 0.01], [0, 0.62, 0.01], [-0.07, 0.1, 0.01], 0); tri([0.08, 0.1, 0.01], [-0.08, 0.1, 0.01], [0, -0.52, 0.01], 0);
    for (let i = 0; i < NE; i++) Ix.push(i);
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(K), 1)); inst(geo, [["aI", Ix, 1]], NE);
    add(geo, `precision highp float; in vec3 position; in float aK; in float aI; ${MAT}${NOISE}out vec3 vC; out vec3 vW; out vec3 vN; out float vE; void main() { float row = ceil(aI / 2.), sd = mod(aI, 2.) * 2. - 1., g = sm5((uS - ${F(T_LAY + 2.6, 2)} - row * .08) / 3.2);
  float th = uT * .10 - row * .075 + 4.4 - 2.6 * (1. - g), r = 22.5 + sd * row * .62 + 70. * (1. - g) * (1. - g), fl = .55 * sin(uT * 5.2 + aI * 1.7) * (.6 + .4 * sin(uT * .4 + aI));
  vec3 p = position; if (aK > .5) { float e = abs(p.x) * (aK > 1.5 ? 1.5 : 1.); p.z = e * sin(fl); p.x *= mix(1., cos(fl), .7); }
  float c = cos(th), s = sin(th); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y) * .92;
  vW = vec3(r * c, ${F(CY - 1, 2)} + r * s, 5.2 + .35 * sin(uT * .7 + aI * 2.)) + p * step(.001, g); vN = vec3(0., 0., 1.); vE = .12;
  vC = vec3(.90, .90, .86) * (aK > 1.5 ? .82 : 1.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`); }

  const NL = lam.length, NF = flt.length, NB = 2 + NL + NF + NMO, bP = new Float32Array(NB * 4), bC = new Float32Array(NB * 3), bAttr = new THREE.InstancedBufferAttribute(bP, 4);
  bC.set([1.3, 0.82, 0.16, 1.3, 0.40, 0.62]); lam.forEach((m, i) => bC.set([1.3, 0.86, 0.30], (2 + i) * 3)); flt.forEach((m, i) => bC.set([1.22, 1.16, 1.02], (2 + NL + i) * 3)); mot.forEach((m, i) => bC.set(m[0] < 0 ? [1.25, 0.95, 0.4] : [1.25, 0.62, 0.7], (2 + NL + NF + i) * 3));
  { const ic = new THREE.IcosahedronGeometry(1, 2), geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", ic.attributes.position);
    geo.setAttribute("aP", bAttr); geo.setAttribute("aC", new THREE.InstancedBufferAttribute(bC, 3)); geo.instanceCount = NB; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uLight: U.uLight },
      vertexShader: `precision highp float; in vec3 position; in vec4 aP; in vec3 aC; ${MAT}out vec3 vC; out float vF; void main() { vC = aC; vF = position.z; gl_Position = projectionMatrix * viewMatrix * vec4(aP.xyz + position * aP.w, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vC; in float vF; out vec4 o; uniform float uLight; void main() { o = vec4(vC * (.8 + .3 * vF) * uLight, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, -1.5, 0], EL_END = 0;
  const CAM = [
    [0.0, 0, Y0 + 2, 0.8, 5.0, 5.0, -0.30, -1.12],
    [T_MEET - 2.6, 0, -8, 0.8, 5.6, 5.6, -0.22, -1.06],
    [T_MEET - 1.0, 0, -3, 0.7, 5.4, 5.4, -0.14, -0.96],
    [T_MEET, 0, CY, 0.6, 4.4, 4.4, -0.10, -0.84],
    [T_LAY + 0.4, 0, CY + 0.1, 0.6, 4.6, 4.6, -0.08, -0.84],
    [T_LAY + 2.8, 0, 2.0, 0.4, 11.5, 10, 0.0, -0.72],
    [T_LAY + 6.2, 0, -2.0, 0, 20.5, 20.5, 0.0, -0.50],
    [T_LIMB, FIN[0], FIN[1], 0, 21, 21, 0.0, -0.40],
    [T_LET + 1.7, 0, 5.2, 0, 19.5, 9.5, 0.0, -0.34],
    [T_STILL + 0.3, FIN[0], FIN[1], 0, 21, 21, 0.0, -0.26],
    [T_GLOW, FIN[0], FIN[1], 0, 21.5, 21.5, 0.0, -0.22],
  ];
  // he comes along the way in one straight line, over the bridge and between the rows, and slows as he nears her
  const hisAt = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), e = 1 - Math.pow(1 - u, 1.5), y = mix(Y0, HIS[1], e); return [mix(0, HIS[0], sm((u - 0.78) / 0.22)), y, 0.80 + 0.22 * Math.exp(-Math.pow((y - CY + BOT * 1.03) / 1.3, 2))]; };
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the hill keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const fw = 1 - sm((t - T_MEET + 1.0) / 1.0), g = hisAt(t + 0.2);
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], g[0], fw), mix(e[2], g[1] + 1.4, fw), mix(e[3], 0.7, fw)], c = [0, 1, 2].map(i => mix(c0[i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.006 * Math.sin(t * 0.31), el = mix(e[7], EL_END, wide);
    const pos = [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)];
    camera.up.set(0, 1, 0);
    return { pos, tgt: c, focus: D, ap: 0.003, near: 2, wide, exp: 1.0, bloom: mix(0.16, 0.05, wide), ext: mix(Math.max(e[4], e[5]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = hisAt(t), met = Math.exp(-Math.pow((t - T_LAY) / 0.35, 2)), pulse = 1 + 0.18 * beat + 0.5 * met, day = sm((t - T_LAY) / 3.4), dim = 1 - 0.55 * day;
    const gz = g[2] + 0.06 * Math.sin(t * 2.3), rz = 0.80 + 0.06 * Math.sin(t * 2.0 + 1);
    bP.set([g[0], g[1], gz, 0.24 * pulse, HER[0], HER[1], rz, 0.24 * pulse]);
    lam.forEach((m, i) => bP.set([m[0], m[1], m[2], 0.085 * sm((g[1] - m[1] + 0.2) / 0.8) * (1 + 0.2 * beat)], (2 + i) * 4));
    mot.forEach((m, i) => { const a = sm((t - m[2]) / 0.9), up = ((t * 0.16 + m[3]) % 1); bP.set([m[0] + 0.4 * Math.sin(t * 0.5 + m[3]), m[1] + 0.4 * Math.cos(t * 0.4 + m[3] * 2), m[5] + 0.3 + m[4] * up, 0.05 * a * Math.sin(up * Math.PI) * (0.5 + 0.5 * Math.abs(Math.sin(t * 1.7 + m[3] * 5)))], (2 + NL + NF + i) * 4); });
    bAttr.needsUpdate = true;
    U.uG.value.set(g[0], g[1], gz, (0.62 + 0.05 * Math.sin(t * 5.1) + 0.5 * met + 0.2 * beat) * dim); U.uR.value.set(HER[0], HER[1], rz, (0.62 + 0.05 * Math.sin(t * 4.3) + 0.5 * met + 0.2 * beat) * dim);
    U.uWave.value = t <= T_LAY ? 0 : t < T_LAY + WV ? WR * Math.pow((t - T_LAY) / WV, 0.9) : WR + 20 * (t - T_LAY - WV);
    U.uDay.value = day; U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [1.0, 0.78, 0.62], last: null, n: NB, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV67(root, assets) {
  const glc = root.querySelector("#hv67-gl");
  const stage = makeStage(THREE, root.querySelector("#hv67-3d")), tul = makeTulips(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, HOME = (ISLE + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 54.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 55. - vI.z;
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
      inst[k + 4] = i === HOME ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(tul, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
