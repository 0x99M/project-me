import * as THREE from "three";
// /hearts-v96 "The One Thread": the eighty-third bead holds in the night float worlds that are balls of wool, and far off a small rose light. A gold light sets out with the thread, and stitch by stitch he knits the world he goes over: fields and a river, houses and hills, and behind them the sky with its moon and its stars. From every ball a thread runs into the one blanket. When he is with her no stitch is missing. Then the blanket gathers itself up and wraps itself round, with all that is in it, and is one soft heart: gold wool on his side and rose on hers. Morning comes, and the balls that are left float round it. Last small white hearts settle on it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeKnit). Every finished bead is a picture.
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
// ---------- the one thread: a scene in three dimensions on the stage, all of it knitted
// In the night float worlds that are balls of wool. Far off is a rose light. A gold light sets out with the thread, and stitch by stitch he knits the world he goes over: fields and a river, houses and hills, and the sky behind them with its moon.
// From every ball a thread runs into the one blanket. When he is with her no stitch is missing; then the blanket gathers itself up and wraps itself round, with all that is in it, and is one soft heart: gold wool on his side, rose on hers.
// Morning comes. Last white hearts settle on it: an M and an S.
function makeKnit(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the rails come; most of them are there; the whole is seen; the letters; still; it glows
  const T_GO = 0.3, T_MEET = 8.6, T_WARM = 9.4, T_LAND = 13.0, T_LIMB = 21.6, T_LET = 22.4, T_LETD = 2.4, T_STILL = 25.8, T_GLOW = 27.0, T_BEAT = 28.5, T_GATH = 10.0;
  // the heart is HS large for an eye straight before it, ED off, straight before it
  const HS = 45, EL = 0, ED = 100, SE = Math.sin(EL), CE = Math.cos(EL), TAU = 6.2831853;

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

  // uDay: how far the morning is
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uWarm: { value: 0 }, uDay: { value: 0 }, uLet: { value: 0 }, uFoc: { value: 100 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uPx: { value: 0.001 }, uAt: { value: null }, uNz: { value: null }, uTre: { value: null } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const VS = `precision highp float; precision highp sampler2D; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; vec4 pj(vec3 w) { return projectionMatrix * viewMatrix * vec4(w, 1.); }
bool off(vec3 w, float r) { vec4 c = pj(w); return c.w < -r || abs(c.x) > c.w + r * projectionMatrix[0][0] || abs(c.y) > c.w + r * projectionMatrix[1][1]; }
#define HIDE { gl_Position = vec4(2., 2., 2., 1.); return; }
`;
  // where a place is in the heart's own measure (its point at nought, its shoulders near one)
  const RSC = `vec2 rsc(vec3 w) { float t = ${F(ED)} / (${F(ED)} - (w.y * ${F(SE, 6)} + w.z * ${F(CE, 6)})); return vec2(w.x, w.y * ${F(CE, 6)} - w.z * ${F(SE, 6)}) * t / ${F(HS)} + vec2(0., .552); }
`;
  const NOISE = `uniform highp float uT; uniform float uS, uLight, uBeat, uWarm, uDay, uLet, uPx, uFoc; uniform vec4 uG, uR; uniform vec3 uCam;
${RSC}float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uniform highp sampler2D uNz;   // soft noise, painted once; the edge all round: how far off, how it slants, how much water falls there; the land: how far from water, its hollows, what the sun reaches
float vn(vec2 p) { return textureLod(uNz, p / 64., 0.).r; }
float fb(vec2 p) { return textureLod(uNz, p / 64., 0.).g; }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .56, .11), ROSE = vec3(1., .20, .40), SUN = vec3(-.280, .600, .750);
vec3 side(float x) { return mix(GOLD, ROSE, smoothstep(-2.5, 2.5, x)); }
const vec3 SUNV = vec3(-.268, .894, .358);
// the sky at night, and in the morning: blue above, gold low on his side, rose on hers
vec3 air(vec3 d) { return vec3(.004, .005, .014); float y = d.y; return mix(mix(vec3(.0015, .0065, .018), vec3(.010, .034, .070), smoothstep(-.4, .9, y)), mix(vec3(.004, .070, .135), vec3(.035, .270, .360), smoothstep(-.5, .8, y)), uDay); }
vec3 clouds(vec3 d, vec3 c) { float y = max(d.y, .0) + .06; vec2 q = d.xz / y; float a = fb(q * 1.5 + uT * .012), b = fb(q * 1.5 + uT * .012 + vec2(.5, -.8)), k = smoothstep(.46, .74, a) * smoothstep(-.02, .06, d.y); vec3 l = mix(vec3(.014, .020, .038), side(d.x * 7.) * .30 + vec3(.09, .06, .07), uDay) * (.65 + 2.2 * clamp(a - b + .12, 0., .5)); return mix(c, l, k * mix(.45, .85, uDay)); }
float dimL(vec3 w) { if (uLet < .01 || w.z < -14.) return 1.; vec2 q = rsc(w); q = abs(vec2(abs(q.x) - .262, q.y - .735)); return 1. - .86 * uLet * smoothstep(.22, .10, max(q.x, q.y)); }
vec4 mistF(vec3 w) { vec3 v = w - uCam; float d = length(v); vec3 dd = v / d; float k = max(d - uFoc * .95, 0.) * mix(.0060, .0068, uDay); vec3 a = air(vec3(dd.x, .02, dd.z)); return vec4(a, 1. - exp(-k)); }
vec3 mist(vec3 c, vec3 w) { vec4 m = mistF(w); c *= mix(vec3(1.), vec3(.66, .97, 1.), uDay * clamp(1.15 - w.y * .055, 0., 1.)); m.a = max(m.a, .13 * uDay); return mix(c, m.rgb, m.a); }
// light on a thing that is at w and looks to n; sh: what the sun reaches
vec3 lit(vec3 w, vec3 n, float sh) { vec3 c = mix(vec3(.034, .062, .100) * (.55 + .45 * n.y) + vec3(.060, .110, .150) * max(dot(n, vec3(.48, .56, .67)), 0.), vec3(.135, .250, .300) * (.62 + .38 * n.y), uDay);
  vec3 a = uG.xyz + vec3(0., .4, 0.) - w, b = uR.xyz + vec3(0., .4, 0.) - w; float la = dot(a, a), lb = dot(b, b); c += GOLD * uG.w * (.25 + .75 * max(dot(a, n), 0.) / sqrt(la + .01)) * 1.25 / (1. + la * .022) + ROSE * uR.w * (.25 + .75 * max(dot(b, n), 0.) / sqrt(lb + .01)) * 1.25 / (1. + lb * .022); return c; }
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

  // ----- noise, and the heart
  { const R = stage.renderer, old = R.getRenderTarget(); R.setScissorTest(false); R.setRenderTarget(nzPic); R.render(nzScene, new THREE.Camera()); U.uNz.value = nzPic.texture; R.setRenderTarget(old); }   // the soft noise, painted once
  // ----- his way: over the land to her; the pace he goes at
  const HIS = [-2.2, -4, 2.4], HER = [2.2, -4, 2.4];
  const PTS = [[-24, -44, 36], [-16, -28, 32], [-3, -25, 24], [10, -22, 14], [14, -15, 2], [4, -9, -10], [-10, -5, -16], [-16, 4, -14], [-8, 11, -8], [4, 7, -2], [5, 0, 2], HIS];
  const PATH = (() => { const P = [], cat = (Q, n) => { for (let i = 0; i < Q.length - 1; i++) for (let k = 0; k < n; k++) { const u = k / n, a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)]; P.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u))); } };
    cat(PTS, 40); P.push(HIS);
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(...[0, 1, 2].map(k => P[i][k] - P[i - 1][k]))); const R = [], N = 1500, T = L[L.length - 1]; let j = 0; for (let i = 0; i <= N; i++) { const w = i / N * T; while (j < P.length - 2 && L[j + 1] < w) j++; const u = (w - L[j]) / (L[j + 1] - L[j] || 1); R.push([0, 1, 2].map(k => mix(P[j][k], P[j + 1][k], Math.min(1, u)))); } return R; })();
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.16, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayP = e => { const x = Math.min(0.99999, Math.max(0, e)) * (PATH.length - 1), i = Math.floor(x), u = x - i; return [0, 1, 2].map(k => mix(PATH[i][k], PATH[i + 1][k], u)); };

  const hrtJ = (x, y) => { x = Math.abs(x); if (x + y > 1) return Math.hypot(x - 0.25, y - 0.75) - 0.353553; const k = 0.5 * Math.max(x + y, 0); return Math.sqrt(Math.min(x * x + (y - 1) * (y - 1), (x - k) * (x - k) + (y - k) * (y - k))) * Math.sign(x - y); };
  // ----- the heart that the blanket becomes
  const HZ = 10.5, HC = -3, hx = a => { const s = Math.sin(a), c = Math.max(0, -Math.cos(a)); return 1.36 * 16 * Math.sign(s) * Math.pow(Math.abs(s), 3 - 1.1 * c * c * (3 - 2 * c)); }, hy = a => 1.36 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) - 1.2;
  const RAD = new Float32Array(2049); { const Q = []; for (let i = 0; i <= 6000; i++) { const a = i / 6000 * TAU, x = hx(a), y = hy(a) - HC; Q.push([Math.atan2(y, x), Math.hypot(x, y)]); } for (let i = 0; i < Q.length - 1; i++) { let [a, r] = Q[i], [b, s] = Q[i + 1]; if (Math.abs(a - b) > 3) continue; if (a > b) [a, r, b, s] = [b, s, a, r]; for (let k = Math.ceil((a + Math.PI) / TAU * 2048); k <= (b + Math.PI) / TAU * 2048; k++) RAD[k] = mix(r, s, (k / 2048 * TAU - Math.PI - a) / (b - a || 1)); } for (let k = 0; k <= 2048; k++) if (!RAD[k]) RAD[k] = RAD[k - 1] || RAD[k + 1] || 20; }
  const NIGHT = `vec3 neb(vec3 d) { float an = atan(d.x, -d.z), s = smoothstep(-.6, .6, an); vec2 q = vec2(an, d.y) * 2.2; float a = fb(q * 1.3 + vec2(uT * .006, 2.)), b = fb(q * 2.6 + a * 2.2), e = fb(q * 6. + b * 2.); vec3 c = mix(vec3(.0014, .0024, .010), vec3(.004, .003, .013), s); float m = smoothstep(.38, .85, a * .55 + b * .55); vec3 k1 = mix(vec3(.010, .040, .085), vec3(.048, .014, .080), s), k2 = mix(vec3(.120, .055, .022), vec3(.130, .026, .062), s); c += m * mix(k1, k2, uDay) * (.55 + .9 * e); c += pow(m, 3.) * mix(vec3(.030, .070, .110), mix(vec3(.16, .085, .03), vec3(.16, .045, .08), s), uDay) * .8; return c; }
`;
  const hs = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, nz = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hs(i, j), hs(i + 1, j), u), mix(hs(i, j + 1), hs(i + 1, j + 1), u), v); };
  // ----- one blanket, stitch by stitch: it hangs down before us, lies over the land, and goes up behind as the sky
  const NU = 156, NV = 282, DROP = 52, LAND = 84, BEND = 24, SC = DROP + LAND + BEND + 8;
  const bump = (x, z) => { const far = Math.min(1, Math.max(0, (22 - z) / 30)), q = Math.min(1, Math.max(0, (z + 60) / 16)); return far * q * (15 * Math.pow(nz(x * 0.045 + 3.3, z * 0.055 + 8.2), 1.6) + 5 * nz(x * 0.10 + 1, z * 0.12)) + 1.6 * nz(x * 0.09, z * 0.09 + 4); };
  const cloth = (i, j) => { const x = (i - NU / 2) * 1.0, s = j; if (s < DROP) { const d = DROP - s, w = Math.min(1, d / 26); return [x * (1 - 0.05 * w), -35 - d + bump(x, 30) * (1 - Math.min(1, d / 8)), 31 + 2.6 * w * Math.sin(x * 0.30 + 0.7 * Math.sin(x * 0.11)) + 1.2 * Math.min(1, d / 5)]; } if (s < DROP + LAND) { const d = s - DROP, z = 31 - d; return [x, -35 + d * 0.10 + bump(x, z), z]; } const y0 = -35 + LAND * 0.10, z0 = 31 - LAND, R = BEND / 1.5708, d = s - DROP - LAND; if (d < BEND) { const a = d / R; return [x, y0 + R * (1 - Math.cos(a)) + bump(x, z0) * Math.max(0, 1 - d / 9), z0 - R * Math.sin(a)]; } const h = d - BEND; return [x, y0 + R + h, z0 - R + 1.8 * Math.sin(x * 0.09 + h * 0.03) * Math.min(1, h / 20)]; };
  // the same stitch in the heart: those in the middle lie before, all the others are drawn round behind
  const RM = 192, bund = (i, j) => { const dx = i - NU / 2, dy = j - SC, rho = Math.hypot(dx, dy), th = Math.atan2(dy, dx), q = (th + Math.PI) / TAU * 2048, k = Math.min(2047, Math.floor(q)), R = mix(RAD[k], RAD[k + 1], q - k), f = R * 1.24, t = rho / f; let r, z; if (t < 1) { r = Math.sin(t * 1.5708); z = HZ * Math.pow(Math.cos(t * 1.5708), 0.86); } else { const b = Math.min(1, (rho - f) / (RM - f)); r = Math.cos(b * 1.5708); z = -HZ * 0.72 * Math.pow(Math.sin(b * 1.5708), 0.8); } return [R * r * Math.cos(th), HC + R * r * Math.sin(th), z, t]; };
  const flat = p => { const k = 100 / (100 - p[2]); return [p[0] * k, (p[1] + 4) * k - 4]; }, RP = t => 8 + 3.0 * t + 1.75 * t * t, WG = []; for (let i = 0; i <= 200; i++) WG.push(flat(wayP(walkE(i * 0.045))));
  const knitAt = p => { const q = flat(p); for (let i = 0; i <= 200; i++) if (Math.hypot(q[0] - WG[i][0], q[1] - WG[i][1]) < RP(i * 0.045)) return i * 0.045; return 9; };
  // ----- the pattern: what colour of wool every stitch has, in the land and in the heart
  const mc = (a, b, t) => a.map((x, i) => mix(x, b[i], Math.min(1, Math.max(0, t))));
  const MOT = { heart: [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."], star: ["....X....", ".X..X..X.", "..X.X.X..", "...XXX...", "XXXXXXXXX", "...XXX...", "..X.X.X..", ".X..X..X.", "....X...."], fir: ["...X...", "..XXX..", "...X...", "..XXX..", ".XXXXX.", "..XXX..", ".XXXXX.", "XXXXXXX", "...X..."], house: ["...R...", "..RRR..", ".RRRRR.", "RRRRRRR", ".WWWWW.", ".WYWYW.", ".WWWWW.", ".WWDWW."], bloom: [".X.", "XYX", ".X."] };
  const CA = new Uint8Array(NU * NV * 4), CB = new Uint8Array(NU * NV * 4), put = (A, i, j, c) => { if (i < 0 || j < 0 || i >= NU || j >= NV) return; const o = (j * NU + i) * 4; for (let k = 0; k < 3; k++) A[o + k] = 255 * Math.sqrt(Math.min(1, Math.max(0, c[k]))); A[o + 3] = 255; }, stamp = (A, m, i0, j0, pal) => m.forEach((row, r) => [...row].forEach((ch, c) => { if (pal[ch]) put(A, i0 + c, j0 + m.length - 1 - r, pal[ch]); }));
  const CREAM = [0.80, 0.70, 0.54];
  { const rivX = d => 78 + 13 * Math.sin(d * 0.085 + 0.6) - d * 0.06, PAT = [[0.10, 0.24, 0.07], [0.30, 0.32, 0.06], [0.05, 0.17, 0.09], [0.56, 0.32, 0.05], [0.17, 0.28, 0.08], [0.40, 0.18, 0.05]];
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const g = 0.88 + 0.24 * rnd(); let c; if (j < DROP) { const b = j % 26; c = b < 13 ? [0.16, 0.035, 0.05] : [0.04, 0.09, 0.15]; if (b === 0 || b === 12 || b === 13 || b === 25) c = CREAM; else if (b === 2 || b === 10) c = i % 2 ? [0.72, 0.36, 0.06] : c; else if (b > 14 && b < 24 && (Math.abs((i % 12) - 6) === Math.abs(b - 19) || Math.abs((i % 12) - 6) + Math.abs(b - 19) < 2)) c = [0.70, 0.55, 0.30]; }
      else if (j < DROP + LAND + 8) { const d = j - DROP, u = i + 9 * nz(i * 0.05, d * 0.06), w = d + 9 * nz(i * 0.05 + 9, d * 0.05), cx = Math.floor(u / 17), cy = Math.floor(w / 15); c = PAT[Math.floor(hs(cx + 3, cy + 7) * 6) % 6]; const st = hs(cx, cy + 50); if (st > 0.66 ? d % 3 === 0 : st > 0.33 ? i % 3 === 0 : (i + d) % 4 === 0) c = mc(c, [0.75, 0.62, 0.22], 0.28); const r = Math.abs(i - rivX(d)), rw = 7.5 - d * 0.045; if (r < rw) { c = (i + Math.round(2 * Math.sin(d * 0.9))) % 7 < 2 && d % 4 === 0 ? [0.55, 0.70, 0.74] : [0.03, 0.17, 0.34]; } else if (r < rw + 1.4) c = [0.62, 0.50, 0.30]; if (d > LAND - 10) c = mc(c, [0.10, 0.14, 0.34], (d - LAND + 10) / 16); }
      else { const h = (j - DROP - LAND - 8) / (NV - DROP - LAND - 8); c = mc([0.12, 0.10, 0.34], [0.014, 0.030, 0.13], Math.min(1, h * 1.7)); if ((j % 10) === 0) c = mc(c, [0.22, 0.30, 0.60], 0.35); if ((i * 7 + j * 13) % 41 === 0) c = [0.55, 0.60, 0.78]; }
      put(CA, i, j, c.map(x => x * g)); }
    // flowers, firs and small houses on the land; stars, a moon and worlds in the sky
    for (let n = 0; n < 150; n++) { const i = Math.floor(rnd() * NU), d = 3 + Math.floor(rnd() * 66); if (Math.abs(i - rivX(d)) > 10) stamp(CA, MOT.bloom, i, DROP + d, { X: [[0.78, 0.10, 0.10], [0.85, 0.76, 0.66], [0.78, 0.24, 0.36], [0.30, 0.22, 0.70]][n % 4], Y: [0.95, 0.62, 0.10] }); }
    for (let n = 0; n < 34; n++) { const i = Math.floor(rnd() * NU), d = 16 + Math.floor(rnd() * 54); if (Math.abs(i + 3 - rivX(d)) > 12) stamp(CA, MOT.fir, i, DROP + d, { X: n % 3 ? [0.02, 0.09, 0.06] : [0.05, 0.15, 0.13] }); }
    [[52, 40], [61, 45], [100, 38], [110, 44], [36, 52], [122, 52], [92, 50], [20, 42], [140, 40]].forEach(([i, d]) => stamp(CA, MOT.house, i, DROP + d, { R: [0.52, 0.08, 0.05], W: [0.78, 0.66, 0.48], Y: [1.0, 0.72, 0.16], D: [0.22, 0.09, 0.04] }));
    const S0 = DROP + LAND + BEND; for (let n = 0; n < 60; n++) stamp(CA, n % 3 ? MOT.bloom : MOT.star, Math.floor(rnd() * (NU - 10)), S0 + 6 + Math.floor(rnd() * 108), { X: [0.92, 0.80, 0.46], Y: [1, 0.92, 0.7] });
    const disc = (x, y, r, f) => { for (let j = -r * 2.4 | 0; j <= r * 2.4; j++) for (let i = -r * 2.4 | 0; i <= r * 2.4; i++) { const c = f(i / r, j / r); if (c) put(CA, x + i, y + j, c); } };
    disc(104, S0 + 38, 11, (x, y) => { const l = Math.hypot(x, y); return l < 1 ? (Math.hypot(x + 0.3, y - 0.3) < 0.24 || Math.hypot(x - 0.4, y + 0.1) < 0.18 || Math.hypot(x + 0.1, y + 0.55) < 0.16 ? [0.66, 0.50, 0.26] : [0.95, 0.80, 0.46]) : l < 1.14 ? [0.55, 0.40, 0.22] : null; });
    const ringed = (x, y, r, a, b, k) => disc(x, y, r, (u, v) => { const p = u * 0.94 + v * 0.34, q = (v * 0.94 - u * 0.34) * 3.4, m = Math.hypot(p, q), l = Math.hypot(u, v); if (m > 1.4 && m < 2.2 && (l > 1 || q < 0)) return k; return l < 1 ? (Math.sin(v * 8) > 0 ? a : b) : null; });
    ringed(46, S0 + 46, 9, [0.62, 0.20, 0.10], [0.82, 0.50, 0.22], CREAM); ringed(128, S0 + 70, 8, [0.10, 0.34, 0.50], [0.30, 0.56, 0.62], [0.70, 0.40, 0.50]); disc(74, S0 + 74, 7, (x, y) => Math.hypot(x, y) < 1 ? (nz(x * 3 + 9, y * 3 + 4) > 0.5 ? [0.62, 0.12, 0.30] : [0.82, 0.34, 0.42]) : null); disc(60, S0 + 101, 8, (x, y) => Math.hypot(x, y) < 1 ? (Math.sin(y * 8 + x) > 0 ? [0.76, 0.46, 0.12] : [0.90, 0.68, 0.34]) : null); disc(20, S0 + 22, 6, (x, y) => Math.hypot(x, y) < 1 ? (Math.sin(y * 9) > 0 ? [0.20, 0.44, 0.34] : [0.50, 0.66, 0.40]) : null);
    // the heart: bands of small patterns, as on a good winter jumper
    const HP2 = [[[0.86, 0.40, 0.03], [0.62, 0.22, 0.02], [0.96, 0.60, 0.12], [1.0, 0.86, 0.58]], [[0.80, 0.06, 0.16], [0.50, 0.015, 0.09], [0.92, 0.26, 0.38], [1.0, 0.80, 0.78]]];
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const s = i < NU / 2 ? 0 : 1, [a, b, l, w] = HP2[s], x = s ? i - NU / 2 : NU / 2 - 1 - i, y = ((j - SC + 200) % 28 + 28) % 28; let c = a; const g = 0.90 + 0.2 * rnd(); if (y < 8) { c = b; const r = 6 - y, m = MOT.heart[r]; if (m && m[(x + 3) % 9] === "X") c = w; } else if (y === 8 || y === 13) c = l; else if (y < 13) { c = (x + (y - 8)) % 4 === 0 || (x - (y - 8) + 40) % 4 === 0 ? l : a; } else if (y < 23) { c = b; const m = MOT.star[y - 14]; if (m && m[(x + 4) % 12] === "X") c = y % 2 || true ? w : l; } else if (y === 23) c = l; else c = (x + y) % 2 ? a : l; put(CB, i, j, c.map(q => q * g)); } }
  const tex = A => { const t = new THREE.DataTexture(A, NU, NV, THREE.RGBAFormat); t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  const KN = `float gat(float rho) { return sm5((uS - ${F(T_GATH - 0.3)} - .0055 * rho) / 2.7); }
vec3 lay(vec3 a, vec3 b, float rho, float e) { vec3 w = a + vec3(0., .45 * sin(uT * .9 + a.x * .08 + a.z * .06), .6 * sin(uT * .8 + a.y * .07 + a.x * .05)) * (1. - e); vec3 h = vec3(0., -4., 0.) + (b - vec3(0., -4., 0.)) * (1. + .030 * uBeat); vec3 p = mix(w, h, e); float k = e * (1. - e) * 4.; p.xy += vec2(-(p.y + 4.), p.x) * .28 * k; p.z -= 10. * k * smoothstep(20., 90., rho); return p; }
`;
  // ----- the night in which the balls of wool float; and the morning
  mesh(geoOf([["position", [-1, -1, 0, 3, -1, 0, -1, 3, 0], 3]]), `in vec3 position; out vec3 vD; void main() { vD = transpose(mat3(viewMatrix)) * vec3(position.xy / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.); gl_Position = vec4(position.xy, .99995, 1.); }`,
    `in vec3 vD; ${NIGHT}vec3 ball(vec3 c, vec3 d, vec2 at, float r, vec3 k1, vec3 k2, float seed, float rg) { if (d.z > -.2) return c; vec2 q = (d.xy / -d.z - at) / r; float l = length(q); vec3 L = normalize(vec3(.75, .35, .45)); if (rg > .5) { vec2 m = vec2(q.x * .94 + q.y * .34, (q.y * .94 - q.x * .34) * 3.6); float a = length(m), b = smoothstep(1.35, 1.42, a) * smoothstep(2.25, 2.15, a) * (.45 + .55 * smoothstep(.3, .6, vn(vec2(a * 14., seed)))); if (l > 1. || m.y < 0.) c = mix(c, k2 * .9, b * .75); if (l < 1.) { float z = sqrt(1. - l * l); vec3 n = vec3(q, z); float lt = max(dot(n, L), 0.); vec2 u = vec2(q.x * .94 + q.y * .34, q.y * .94 - q.x * .34); vec3 k = mix(k1, k2, smoothstep(.3, .7, fb(vec2(u.x * 1.2, u.y * 7. + seed)))); c = k * (lt * 1.15 + .035); if (m.y < 0.) c = mix(c, k2 * .9, b * .85); } } else if (l < 1.) { float z = sqrt(1. - l * l); vec3 n = vec3(q, z); float lt = max(dot(n, L), 0.); vec3 k = mix(k1, k2, smoothstep(.35, .65, fb(q * 1.7 / (.4 + z) + seed))); c = k * (lt * 1.15 + .035); } else c += k2 * .10 * exp(-(l - 1.) * 5.); return c; }
void main() { vec3 d = normalize(vD); float an = atan(d.x, -d.z), s = smoothstep(-.5, .5, d.x); vec3 hz = mix(vec3(1., .46, .14), vec3(1., .22, .38), s), c = neb(d) * 1.2 + mix(vec3(.006, .010, .024), hz * .060, uDay) * (.4 + .6 * exp(-abs(d.y) * 2.)); for (int i = 0; i < 2; i++) { vec2 u = vec2(an, d.y) * (i < 1 ? 46. : 95.), g = floor(u), f = fract(u) - .5; float h = h21(g + float(i) * 31.); f -= (vec2(h21(g + 3.), h21(g + 7.)) - .5) * .7; c += mix(vec3(.6, .8, 1.), vec3(1., .85, .7), h21(g + 9.)) * step(.76, h) * exp(-dot(f, f) * (i < 1 ? 480. : 300.)) * (h - .6) * (i < 1 ? 2.4 : 1.) * (.7 + .3 * sin(uT * 2. + h * 90.)); }
  c = ball(c, d, vec2(.13, .42), .050, vec3(.20, .195, .20), vec3(.42, .40, .40), 3., 0.); c = ball(c, d, vec2(-.16, -.44), .040, vec3(.06, .10, .20), vec3(.18, .28, .42), 11., 1.); vec2 q = d.xy / max(.1, -d.z); c += hz * uDay * exp(-dot(q, q) * 10.) * .12 * (1. + .8 * uBeat); o = vec4(c * uLight, 1.); }`, { order: 7 });

  // ----- the blanket. Every stitch is two leaves of spun wool
  { const W = NU + 1, H = NV + 1, A = new Float32Array(W * H * 3), B = new Float32Array(W * H * 3), NA = new Float32Array(W * H * 3), NB = new Float32Array(W * H * 3), K = new Float32Array(W * H * 4), I = new Uint32Array(NU * NV * 6);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i, a = cloth(i, j), b = bund(i, j); A.set(a, o * 3); B.set(b.slice(0, 3), o * 3); K.set([i, j, knitAt(a) + 0.12 * hs(j, 3) , Math.hypot(i - NU / 2, j - SC)], o * 4); }
    const nrm = (P, N) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const g = (x, y) => { const o = (Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 3; return [P[o], P[o + 1], P[o + 2]]; }, a = g(i + 1, j), b = g(i - 1, j), c = g(i, j + 1), d = g(i, j - 1), u = a.map((x, k) => x - b[k]), v = c.map((x, k) => x - d[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; N.set(n.map(x => x / l), (j * W + i) * 3); } }; nrm(A, NA); nrm(B, NB);
    let q = 0; for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * W + i, c = a + W; I[q++] = a; I[q++] = a + 1; I[q++] = c + 1; I[q++] = a; I[q++] = c + 1; I[q++] = c; }
    const BA = (a, n) => new THREE.BufferAttribute(a, n), g = geoOf([["position", BA(A, 3)], ["aB", BA(B, 3)], ["aN", BA(NA, 3)], ["aM", BA(NB, 3)], ["aK", BA(K, 4)]]); g.setIndex(new THREE.BufferAttribute(I, 1));
    mesh(g, `in vec3 position, aB, aN, aM; in vec4 aK; ${NOISE}${KN}out vec3 vW, vN; out vec4 vK; out float vE; void main() { float e = gat(aK.w); vW = lay(position, aB, aK.w, e); vN = normalize(mix(aN, aM, e) + 1e-4); vK = aK; vE = e; gl_Position = pj(vW); }`,
      `in vec3 vW, vN; in vec4 vK; in float vE; uniform sampler2D uCa, uCb; void main() { vec2 q = vK.xy; float fw = max(length(dFdx(q)), length(dFdy(q))), fx = fract(q.x) - .5, sd = fx < 0. ? -1. : 1., ax = abs(fx), w = q.y - ax * 1.25, row = floor(w), t = w - row, p = (ax - .25) / .25; float nw = uS - vK.z; if (nw < 0.) discard;
  float pr = 1. - p * p, en = 1. - pow(abs(t * 2. - 1.), 3.5), h = sqrt(max(pr, 0.)) * sqrt(max(en, 0.)), gr = clamp(nw / .5, 0., 1.); if (h < 1. - gr * 1.6 && gr < .62) discard; vec2 cell = clamp(vec2(floor(q.x), row), vec2(0.), vec2(${NU - 1}., ${NV - 1}.)), uv = (cell + .5) / vec2(${NU}., ${NV}.); vec3 ka = texture(uCa, uv).rgb, kb = texture(uCb, uv).rgb; float cw = uS - ${F(T_GATH + 0.7)} - .030 * vK.w - .4 * h21(cell), ch = sm5(cw / .7); vec3 k = mix(ka * ka, kb * kb, ch);
  float lod = smoothstep(.55, .16, fw), tw = sin((t * 2.6 + p * .55 * 1.) * 6.2832), fi = vn(vec2(p * 5. + cell.x * 3., t * 3. + cell.y * 7. + p * 2.)); vec3 n = normalize(vN), v = normalize(uCam - vW); vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(q), uy = dFdy(q); vec3 T = normalize(dx * uy.y - dy * ux.y + 1e-6), B = normalize(dy * ux.x - dx * uy.x + 1e-6); float dt = ux.x * uy.y - ux.y * uy.x; if (dt < 0.) { T = -T; B = -B; } if (dot(n, v) < 0.) n = -n;
  float px = p * sd, ny = (t - .5) * 1.5; vec3 m = normalize(n + lod * (T * (px * .85 - ny * .30 * sd) + B * (ny * .62 + tw * .20) + T * tw * .16)); float ao = mix(.62, mix(.16, 1., smoothstep(.0, .75, h)), lod); vec3 L = normalize(vec3(-.45, .62, .62)); float df = max(dot(m, L) * .75 + .25, 0.), bk = max(dot(m, normalize(vec3(.8, .1, .4))), 0.);
  vec3 am = mix(vec3(.16, .20, .34), vec3(.42, .30, .30), uDay); vec3 c = k * ao * (am * (.6 + .4 * m.y) + df * mix(vec3(.62, .64, .78), vec3(.92, .80, .70), uDay) + bk * .10) * (1. + (fi - .5) * .55 * lod + tw * .10 * lod);
  vec3 a = uG.xyz - vW, b = uR.xyz - vW; float la = length(a), lb = length(b), nl = 1. - .75 * sm5((uS - 11.) / 2.); c += (k * .9 + .02) * ao * nl * (GOLD * uG.w * (.3 + .7 * max(dot(m, a / la), 0.)) * 1.9 / (1. + la * la * .012) + ROSE * uR.w * (.3 + .7 * max(dot(m, b / lb), 0.)) * 1.9 / (1. + lb * lb * .012));
  float rim = pow(1. - max(dot(normalize(vN) * sign(dot(vN, v)), v), 0.), 2.5); c += (k * .8 + .03) * rim * mix(.30, .55, uDay) * (.5 + fi); vec3 li = mix(GOLD, ROSE, step(${F(NU / 2)}, cell.x)); c += GOLD * exp(-max(nw - .3, 0.) * 2.6) * .22 * h * step(uS, 9.8); c += li * ch * exp(-max(cw - .5, 0.) * 2.) * .5 * h; vec2 hq = vW.xy + vec2(0., 4.); c += k * vE * uBeat * .6 * exp(-dot(hq, hq) * .006); c *= mix(1., dimL(vW), step(.99, vE)); o = vec4(c * uLight, 1.); }`, { order: 3, u: { uCa: { value: tex(CA) }, uCb: { value: tex(CB) } } }); }

  // ----- the worlds are balls of wool; from each a thread runs to the blanket, and as the blanket grows they grow smaller
  { const BL = [[-34, 20, 6, 8.5, 0, 140], [33, 31, -8, 9.5, 156, 170], [-27, 47, -20, 7, 10, 235], [24, -22, 34, 5.5, 156, 70], [-30, -30, 36, 6, 0, 40], [18, 55, -10, 6, 120, 262], [52, 4, 0, 8, 156, 110], [-58, -6, -4, 9, 0, 100], [60, 38, -20, 7, 156, 230], [-62, 36, -16, 8, 0, 220], [3, -52, 38, 5, 70, 0], [42, -40, 20, 6, 156, 20]], COL = [[0.70, 0.10, 0.12], [0.86, 0.52, 0.10], [0.10, 0.30, 0.56], [0.16, 0.36, 0.16], [0.80, 0.70, 0.52], [0.46, 0.14, 0.50], [0.10, 0.42, 0.46], [0.84, 0.30, 0.38], [0.90, 0.72, 0.36], [0.30, 0.22, 0.64], [0.84, 0.36, 0.08], [0.60, 0.10, 0.26]];
    const X = [], C = [], T1 = [], T2 = []; BL.forEach(([x, y, z, r, i, j], n) => { X.push(x, y, z, r); C.push(...COL[n], n * 1.7 + 0.3); const a = cloth(i, j), b = bund(i, j); T1.push(...a, knitAt(a)); T2.push(...b.slice(0, 3), Math.hypot(i - NU / 2, j - SC)); });
    const WL = `vec3 wool(vec3 p, float id, out float tw) { vec3 ax[4] = vec3[4](normalize(vec3(.3, 1., .2)), normalize(vec3(1., .2, -.4)), normalize(vec3(-.5, .4, 1.)), normalize(vec3(.7, -.8, .5))); float best = -9.; int bi = 0; for (int i = 0; i < 4; i++) { float s = vn(p.xy * 1.3 + p.z * 1.1 + float(i) * 13. + id * 7.) - .45 * abs(dot(p, ax[i])); if (s > best) { best = s; bi = i; } } float l = dot(p, ax[bi]), x = asin(clamp(l, -1., 1.)) * 11., f = fract(x) * 2. - 1.; vec3 sd = normalize(ax[bi] - p * l + 1e-5); vec3 e = normalize(cross(p, sd)); tw = sin((atan(dot(p, normalize(cross(ax[bi], vec3(.3, .5, .8)))), dot(p, cross(ax[bi], normalize(cross(ax[bi], vec3(.3, .5, .8)))))) * 11. + f * .8) * 3.); return normalize(p * sqrt(max(1. - f * f, .02)) + sd * f * .9 + e * tw * .16); }
`, BV = `vec4 ballAt(vec4 x, float id, float ph) { float g = sm5((uS - 1.) / 9.), h = gat(60.); vec3 c = x.xyz + vec3(sin(uT * .3 + id * 3.), sin(uT * .4 + id * 5.), 0.) * 1.1; vec2 d = normalize(c.xy + vec2(0., 4.)); c = mix(c, vec3(d * vec2(34., 41.) * (.96 + .40 * fract(id * .37)) - vec2(0., 4.), -6. - 10. * fract(id * .61)), h); float a = .05 * uT * h * 0.; return vec4(c, x.w * mix(1., .46, g)); }
`;
    { const P = [], I = [], A = 40, B = 28; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * TAU, b = (j / B - 0.5) * Math.PI; P.push(Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b + 1, a, b + 1, b); } const g = geoOf([["position", P, 3]], I, true); inst(g, [["aX", X, 4], ["aC", C, 4]], BL.length);
      mesh(g, `in vec3 position; in vec4 aX, aC; ${NOISE}${KN}${BV}out vec3 vW, vL; flat out vec4 vC; flat out vec2 vR; void main() { vec4 b = ballAt(aX, aC.w, 0.); if (off(b.xyz, b.w)) HIDE float a = uT * .25 + aC.w + uS * .5 * step(uS, 10.); vL = position; vR = vec2(cos(a), sin(a)); vW = b.xyz + position * b.w; vC = aC; gl_Position = pj(vW); }`,
        `in vec3 vW, vL; flat in vec4 vC; flat in vec2 vR; ${WL}void main() { vec3 p = normalize(vL); p = vec3(p.x * vR.x + p.z * vR.y, p.y, p.z * vR.x - p.x * vR.y); float tw; vec3 n = wool(p, vC.w, tw); n = vec3(n.x * vR.x - n.z * vR.y, n.y, n.z * vR.x + n.x * vR.y); vec3 g = normalize(vL), v = normalize(uCam - vW), k = vC.rgb * vC.rgb * 1.1 + vC.rgb * .1; float ao = .30 + .70 * smoothstep(.1, .8, dot(n, g)), df = max(dot(n, normalize(vec3(-.45, .62, .62))) * .8 + .2, 0.); vec3 c = k * ao * (mix(vec3(.12, .16, .28), vec3(.36, .25, .26), uDay) + df * vec3(.80, .74, .74)) * (1. + tw * .12); vec3 a = uG.xyz - vW, b = uR.xyz - vW; c += k * ao * (GOLD * uG.w * max(dot(n, normalize(a)) + .2, 0.) * 2.4 / (1. + dot(a, a) * .008) + ROSE * uR.w * max(dot(n, normalize(b)) + .2, 0.) * 2.4 / (1. + dot(b, b) * .008)) * (1. - .7 * uDay); c += (k + .03) * pow(1. - max(dot(g, v), 0.), 2.5) * .7; o = vec4(c * uLight, 1.); }`, { order: 2 }); }
    { const P = [], I = [], A = 60, B = 6; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) P.push(i / A, j / B * TAU, 0); for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, c = a + B + 1; I.push(a, c, c + 1, a, c + 1, a + 1); } const g = geoOf([["position", P, 3]], I, true); inst(g, [["aX", X, 4], ["aC", C, 4], ["aP", T1, 4], ["aQ", T2, 4]], BL.length);
      mesh(g, `in vec3 position; in vec4 aX, aC, aP, aQ; ${NOISE}${KN}${BV}out vec3 vW, vN; out float vU; flat out vec3 vC; vec3 ln(vec3 a, vec3 b, float u) { float l = length(a - b); return mix(a, b, u) + vec3(sin(u * 9. + uT * .6 + aC.w) * .8, -.16 * l * 4. * u * (1. - u), cos(u * 7. + aC.w) * .8) * sin(3.1416 * u); } void main() { vec4 b = ballAt(aX, aC.w, 0.); float gr = sm5((uS - aP.w + .6) / .9) * (1. - sm5((uS - 13.4 - 1.6 * fract(aC.w * .73)) / 1.8)); if (gr <= 0.) HIDE vec3 t = lay(aP.xyz, aQ.xyz, aQ.w, gat(aQ.w)), s = b.xyz + normalize(t - b.xyz) * b.w * .9; float u = position.x * gr; vec3 p = ln(s, t, u), q = ln(s, t, u + .01), d = normalize(q - p), x = normalize(cross(d, vec3(.1, .2, 1.))), y = cross(x, d); vN = x * cos(position.y) + y * sin(position.y); vW = p + vN * .30; vU = u * length(t - s) * 2. + position.y * .32; vC = aC.rgb; gl_Position = pj(vW); }`,
        `in vec3 vW, vN; in float vU; flat in vec3 vC; void main() { vec3 n = normalize(vN), k = vC * vC * 1.1 + vC * .1; float df = max(dot(n, normalize(vec3(-.45, .62, .62))) * .8 + .2, 0.); o = vec4(k * (.25 + df * .9) * (.75 + .35 * sin(vU * 6.2832)) * uLight, 1.); }`, { order: 2 }); } }

  // ----- the two: a bright heart of light in a round glow
  { const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy * 7.; vI = aI; vA = q.w; gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); if (uS > 0.) gl_Position.z = -.98 * gl_Position.w; }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .6 * uWarm) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uWarm); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

  // ----- dust on the wind; sparks behind him; motes over the water in the morning, and petals on the wind
  { const A = [], B = []; const add = (n, k) => { for (let i = 0; i < n; i++) { A.push(rnd(), rnd(), rnd(), k); B.push(rnd(), rnd()); } }; add(1, 0); add(700, 1);
    const W = []; for (let i = 0; i <= 24; i++) W.push(wayP(walkE(T_GO + (T_MEET - T_GO) * i / 24))); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}const vec3 WY[25] = vec3[25](${W.map(p => "vec3(" + p.map(e => F(e)).join(",") + ")").join(",")});
out vec2 vP; flat out vec4 vK; flat out float vM; void main() { vec3 c, k; float a, w; vM = aA.w; vP = position.xy;
  if (aA.w < .5) { float am = 1. - uDay; if (aB.y > am * 1.1 - .05) HIDE vec3 b = vec3(max(.55 * uFoc, 24.), 17., uFoc * .9), fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), m = uCam + fw * uFoc * .92; m.y = 6.; vec3 q = vec3(aA.x * b.x + uT * (5. + 6. * aB.x), aA.y * b.y + sin(uT * .9 + aB.x * 40.) * .8, aA.z * b.z), o0 = m - b * .5; c = o0 + mod(q - o0, b); vec3 dv = normalize(vec3(1., .05, 0.)), f = normalize(uCam - c), u = normalize(cross(f, dv)); float dl = length(uCam - c), wd = max(.045 + .04 * aB.x, dl * uPx * .7); vec3 la = uG.xyz - c; k = vec3(.40, .46, .60) * .16 + GOLD * uG.w * 1.3 / (1. + dot(la, la) * .03); vK = vec4(k, .30 * smoothstep(8., 34., dl) * am * smoothstep(8.5, 2., abs(c.y - 6.))); gl_Position = pj(c + u * position.y * wd + dv * position.x * wd * 9.); return; }
  else if (aA.w < 1.5) { float L = 1.0 + 1.3 * aA.y, tt = fract(aA.x + uT / L), b = (uS - tt * L - ${F(T_GO)}) / ${F(T_MEET - T_GO)}; if (b < .01 || b > 1.) HIDE float x = b * 24.; int i = int(min(x, 23.)); c = mix(WY[i], WY[i + 1], x - float(i)) + (vec3(aA.z, fract(aA.z * 17.), fract(aA.z * 31.)) - .5) * (.8 + 2.4 * tt)  * 1.2; a = (1. - tt) * .7; k = GOLD; w = .07; }
  else if (aA.w < 2.5) { float on = sm5((uS - ${F(T_WARM + 4)} - aB.y * 3.) / 1.5); c = vec3((aA.x - .5) * 130. + 1.6 * sin(uT * .4 + aB.y * 40.), 3. + 46. * aA.y + .5 * sin(uT * .7 + aB.x * 30.), 50. - 110. * aA.z); a = on * dimL(c) * (.45 + .45 * sin(uT * 1.4 + aB.y * 80.)); k = mix(side(c.x * .5), vec3(1., .9, .7), .4); w = .15; }
  else { float on = sm5((uS - ${F(T_WARM + 2.5)} - aB.y * 3.) / 1.5), h = fract(aA.y + uT * (.030 + .02 * aB.y)); if (on <= 0.) HIDE c = vec3((aA.x - .5) * 46. + 12. * (h - .5) + 2. * sin(uT * .5 + aB.y * 30.), 66. * (1. - h) + 1., 34. - 30. * aA.z); float q = uT * (1.2 + aB.y) + aB.y * 40.; vec3 p = vec3(position.x * .7, position.y * cos(q), position.y * sin(q)) * .36 * on * smoothstep(0., .08, h) * smoothstep(1., .95, h); vK = vec4(mix(side(c.x * .4), vec3(1., .88, .78), .4 * fract(aB.y * 7.)) * .34 * dimL(c), 1.); gl_Position = pj(c + p); return; }
  if (a < .01) HIDE vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); float w0 = length(uCam - c) * uPx * 1.1; w = max(w, w0); vK = vec4(k, a); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * w * 1.6); }`, `in vec2 vP; flat in vec4 vK; flat in float vM; void main() { float r = dot(vP, vP); if (r > 1.) discard; if (vM > 2.5) { o = vec4(vK.rgb * uLight, 1.); return; } float a = (1. - r) * (vM < .5 ? 1. : 1. - r) * vK.a; o = vec4(vK.rgb * (vM < .5 ? 1. : 1.7) * a * uLight, a * .3); }`, { blend: 1, order: 9 }); }

  // ----- the letters: small white hearts that come down on the water
  { const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], A = [], B = []; const sp = 0.060;
    LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== "X") return; const px = ((li ? 0.262 : -0.262) + (c - 2) * sp) * HS, pv = (0.735 + (2 - r) * sp - 0.552) * HS, q = 12 / ED; A.push(px * (1 - q), pv * (1 - q) * CE + 12 * SE, -pv * (1 - q) * SE + 12 * CE, T_LET + n++ / tot * (T_LETD - 0.7)); B.push(sp * HS * 0.41, rnd()); })); });
    const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.w) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * aB.x * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; p = vec3(p.x, p.y * ${F(CE, 6)} + p.z * ${F(SE, 6)}, p.z * ${F(CE, 6)} - p.y * ${F(SE, 6)}); vec3 w = mix(vec3(aA.x * 1.4, aA.y * 1.4 + 4., 60.), aA.xyz, e) + p; w.y += .08 * sin(uT * 1.3 + aB.y * 20.); gl_Position = pj(w); gl_Position.z = (-.97 - .0004 * p.z) * gl_Position.w; }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const RBEAD = 41, FW = [0, 0, 0];
  const CAM = [[0.0, 15, 19], [2.4, 20, 26], [5.4, 29, 38], [T_MEET, 27, 34], [T_GATH, 32, 40], [12.4, 33, 38], [15.0, 31, 32.5], [T_LET + 1.8, 28.8, 30.6], [T_GLOW, 29.8, 31.6]];
  // the eye follows him softly: the middle of where he has been and where he will be
  const SOFT = []; for (let i = 0; i <= 200; i++) { const t = i / 200 * 11, s = [0, 0, 0]; let w = 0; for (let k = -12; k <= 12; k++) { const g = Math.exp(-k * k / 50), p = wayP(walkE(t + k * 0.11)); w += g; for (let j = 0; j < 3; j++) s[j] += p[j] * g; } SOFT.push(s.map(e => e / w)); }
  const soft = t => { const x = Math.min(199.999, Math.max(0, t / 11 * 200)), i = Math.floor(x); return [0, 1, 2].map(k => mix(SOFT[i][k], SOFT[i + 1][k], x - i)); };
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [1, 2]), wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[1] / tanH, e[2] / tanV), RBEAD / KQ, wide), w = soft(t), k = 0.92, m = sm((t - 6.8) / 2.0), up = sm((t - 10.0) / 5.0), sw = sm((t - T_STILL) / 3);
    const c = [w[0] * 0.85 * (1 - m), mix(w[1] * k, -4 * (1 - up), m), w[2] * (1 - m)].map(x => mix(x, 0, wide));
    const az = mix((-0.34 + 0.60 * sm(t / 8)) * (1 - sm((t - 9.0) / 3)) - 0.46 * sm((t - 9.4) / 3.5) * (1 - sm((t - 14.5) / 6.5)) + 0.10 * Math.sin((t - T_STILL) * 0.31) * sw, 0, wide), el = mix((0.30 - 0.12 * sm((t - 3) / 5)) * (1 - up) + 0.04 * up + 0.16 * sm((t - 11) / 3) * (1 - sm((t - 15.5) / 5.5)) + 0.04 * Math.sin((t - T_STILL) * 0.23) * sw, 0, wide);
    camera.up.set(0, 1, 0); U.uFoc.value = D; return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D, ap: 0, near: 2, wide, exp: 1.15, bloom: mix(0.26, 0.17, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), HR = HER, met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.15 * Math.sin(t * 1.5), warm = sm((t - 13.4) / 3.0), dim = 1 - 0.30 * warm;
    U.uG.value.set(g[0], g[1] + bob * 0.5, g[2], (1.3 + 0.5 * met + 0.15 * beat) * dim  * sm((t + 0.2) / 0.8)); U.uR.value.set(HR[0], HR[1] + 0.15 * Math.sin(t * 1.5 + 1.2 * (1 - near)), HR[2], (0.95 + 0.25 * near + 0.08 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
U.uWarm.value = warm; U.uDay.value = sm((t - 13.4) / 3.0); U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [1.0, 0.62, 0.50], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV96(root, assets) {
  const glc = root.querySelector("#hv96-gl");
  const stage = makeStage(THREE, root.querySelector("#hv96-3d")), knt = makeKnit(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, SKYI = (LANE + STEP) % N, GLAS = (SKYI + STEP) % N, VALL = (GLAS + STEP) % N, WRLD = (VALL + STEP) % N, CASC = (WRLD + STEP) % N, GLXY = (CASC + STEP) % N, RNGW = (GLXY + STEP) % N, LMPS = (RNGW + STEP) % N, CRPT = (LMPS + STEP) % N, MRBL = (CRPT + STEP) % N, ORRY = (MRBL + STEP) % N, CHND = (ORRY + STEP) % N, PINW = (CHND + STEP) % N, WLDS = (PINW + STEP) % N, MIRR = (WLDS + STEP) % N, PLCE = (MIRR + STEP) % N, NOTS = (PLCE + STEP) % N, LNKS = (NOTS + STEP) % N, SLAN = (LNKS + STEP) % N, SHET = (SLAN + STEP) % N, HRGL = (SHET + STEP) % N, MWIN = (HRGL + STEP) % N, SHEL = (MWIN + STEP) % N, PNTG = (SHEL + STEP) % N, HOME = (PNTG + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 83.5 ? vec3(1., .62, .50) : vI.z > 82.5 ? vec3(.50, .74, 1.) : vI.z > 81.5 ? vec3(1., .80, .72) : vI.z > 80.5 ? vec3(.86, .66, 1.) : vI.z > 79.5 ? vec3(1., .86, .42) : vI.z > 78.5 ? vec3(.62, .74, 1.) : vI.z > 77.5 ? vec3(1., .62, .24) : vI.z > 76.5 ? vec3(.46, 1., .78) : vI.z > 75.5 ? vec3(.40, .72, 1.) : vI.z > 74.5 ? vec3(.72, .62, 1.) : vI.z > 73.5 ? vec3(1., .86, .60) : vI.z > 72.5 ? vec3(.72, .56, 1.) : vI.z > 71.5 ? vec3(.42, .76, 1.) : vI.z > 70.5 ? vec3(1., .50, .42) : vI.z > 69.5 ? vec3(1., .78, .36) : vI.z > 68.5 ? vec3(.40, .92, .95) : vI.z > 67.5 ? vec3(1., .66, .42) : vI.z > 66.5 ? vec3(.50, .70, 1.) : vI.z > 65.5 ? vec3(1., .80, .62) : vI.z > 64.5 ? vec3(.72, .58, 1.) : vI.z > 63.5 ? vec3(.66, .90, .80) : vI.z > 62.5 ? vec3(.62, .78, 1.) : vI.z > 61.5 ? vec3(.70, .92, .94) : vI.z > 60.5 ? vec3(.72, .84, .96) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 83.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 84. - vI.z;
    vec3 rc = k < 1.5 ? vec3(0., 0., 1024.) : k < 5.5 ? vec3(1024. + mod(k - 2., 2.) * 512., floor((k - 2.) / 2.) * 512., 512.) : vec3(mod(k - 6., 8.) * 256., 1024. + floor((k - 6.) / 8.) * 256., 256.);
    vec2 uv = vec2(rc.x + (.5 + vQ.x * 0.47) * rc.z, 3584. - rc.y - (.5 - vQ.y * 0.47) * rc.z) / vec2(2048., 3584.);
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
      inst[k + 4] = i === HOME ? 84 : i === PNTG ? 83 : i === SHEL ? 82 : i === MWIN ? 81 : i === HRGL ? 80 : i === SHET ? 79 : i === SLAN ? 78 : i === LNKS ? 77 : i === NOTS ? 76 : i === PLCE ? 75 : i === MIRR ? 74 : i === WLDS ? 73 : i === PINW ? 72 : i === CHND ? 71 : i === ORRY ? 70 : i === MRBL ? 69 : i === CRPT ? 68 : i === LMPS ? 67 : i === RNGW ? 66 : i === GLXY ? 65 : i === CASC ? 64 : i === WRLD ? 63 : i === VALL ? 62 : i === GLAS ? 61 : i === SKYI ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
      if (i === CASC) b += out * (0.8 + 0.3 * Math.sin(clock * 0.57 + 62));
      if (i === GLXY) b += out * (0.8 + 0.3 * Math.sin(clock * 0.51 + 63));
      if (i === RNGW) b += out * (0.8 + 0.3 * Math.sin(clock * 0.59 + 64));
      if (i === LMPS) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 65));
      if (i === CRPT) b += out * (0.8 + 0.3 * Math.sin(clock * 0.61 + 66));
      if (i === MRBL) b += out * (0.8 + 0.3 * Math.sin(clock * 0.57 + 67));
      if (i === ORRY) b += out * (0.8 + 0.3 * Math.sin(clock * 0.59 + 68));
      if (i === CHND) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 69));
      if (i === PINW) b += out * (0.8 + 0.3 * Math.sin(clock * 0.61 + 70));
      if (i === WLDS) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 71));
      if (i === MIRR) b += out * (0.8 + 0.3 * Math.sin(clock * 0.57 + 72));
      if (i === PLCE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 73));
      if (i === NOTS) b += out * (0.8 + 0.3 * Math.sin(clock * 0.59 + 74));
      if (i === LNKS) b += out * (0.8 + 0.3 * Math.sin(clock * 0.56 + 75));
      if (i === SLAN) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 76));
      if (i === SHET) b += out * (0.8 + 0.3 * Math.sin(clock * 0.57 + 77));
      if (i === HRGL) b += out * (0.8 + 0.3 * Math.sin(clock * 0.51 + 78));
      if (i === MWIN) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 79));
      if (i === SHEL) b += out * (0.8 + 0.3 * Math.sin(clock * 0.53 + 80));
      if (i === PNTG) b += out * (0.8 + 0.3 * Math.sin(clock * 0.56 + 81));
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
    stage.draw(knt, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
