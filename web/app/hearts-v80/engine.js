import * as THREE from "three";
// /hearts-v80 "The Flying Carpet": the sixty-seventh bead holds high over a sea of clouds, at night, a great loom with only its bare threads on it, and round it spools with no colour. In the middle of the threads a rose light waits. A gold light comes past the spools with a thread behind it, in and out of the bare ones, straight to her. When he is with her a carpet begins between them and grows, a knot at a time, a garden full of flowers, gold on his side and rose on hers, and the spools take their colours. When its border is shut the loom lets it go, the morning comes, and it flies: a carpet in the shape of a heart, over the clouds. Last small white hearts settle before it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeCarpet). Every finished bead is a picture.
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
// ---------- the flying carpet: a scene in three dimensions on the stage
// High over a sea of clouds, at night, stands a great loom with only its bare threads on it, and round it hang spools with no colour. In the middle of the threads a rose light waits. A gold light comes past the spools with a thread behind it, in and out of the bare ones, straight to her.
// When he is with her a carpet begins between them and grows, a knot at a time, a garden with flowers and birds, gold on his side and rose on hers; the spools take their colours. When its border is shut the loom lets it go.
// The morning comes, and it flies: a carpet in the shape of a heart, over the clouds. Last white hearts settle before it: an M and an S.
function makeCarpet(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the first knot; most of it is done; the whole is seen; the letters; still; it glows
  const T_GO = 0.3, T_MEET = 8.6, T_WARM = 9.4, T_LAND = 13.0, T_LIMB = 21.6, T_LET = 22.4, T_LETD = 2.4, T_STILL = 25.8, T_GLOW = 27.0, T_BEAT = 28.5;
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
  // ----- his way past the spools to the loom, then in and out of its threads to her; the pace he goes at
  const HIS = [-2.2, -4, 2.2], HER = [2.2, -4, 2.2], T_REL = 17.0;
  const WAY = [[-62, 34, 96], [-50, 26, 72], [-30, 20, 58], [-26, 6, 36], [-30, -2, 14], [-21, -3, -5.5], [-15.5, -4, 5], [-10.5, -4, -4.5], [-6, -4, 4], HIS];
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.2, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayP = e => { const n = WAY.length - 1, x = Math.min(0.99999, Math.max(0, e)) * n, i = Math.floor(x), u = x - i, a = WAY[Math.max(0, i - 1)], b = WAY[i], c = WAY[i + 1], d = WAY[Math.min(n, i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };

  const hrtJ = (x, y) => { x = Math.abs(x); if (x + y > 1) return Math.hypot(x - 0.25, y - 0.75) - 0.353553; const k = 0.5 * Math.max(x + y, 0); return Math.sqrt(Math.min(x * x + (y - 1) * (y - 1), (x - k) * (x - k) + (y - k) * (y - k))) * Math.sign(x - y); };
  // ----- the heart's outline as even steps, for ice that goes round in it
  const HT = (() => { const P = []; for (let i = 0; i < 4096; i++) { const a = i / 4096 * TAU, sx = Math.sin(a), cy = Math.cos(a); let lo = 0, hi = 1.4; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (hrtJ(sx * m, 0.452 + cy * m) < 0) lo = m; else hi = m; } P.push([sx * lo, 0.452 + cy * lo]); } const L = [0]; for (let i = 1; i <= 4096; i++) { const a = P[i - 1], b = P[i % 4096]; L.push(L[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); } const D = new Float32Array(512 * 4); let j = 0; for (let i = 0; i < 512; i++) { const w = i / 512 * L[4096]; while (L[j + 1] < w) j++; const u = (w - L[j]) / (L[j + 1] - L[j]), a = P[j], b = P[(j + 1) % 4096]; D[i * 4] = mix(a[0], b[0], u); D[i * 4 + 1] = mix(a[1], b[1], u); D[i * 4 + 3] = 1; }
    const T = new THREE.DataTexture(D, 512, 1, THREE.RGBAFormat, THREE.FloatType); T.minFilter = T.magFilter = THREE.NearestFilter; T.wrapS = THREE.RepeatWrapping; T.needsUpdate = true; return T; })();
  U.uHt = { value: HT };
  const gs = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.86;
  const V3 = p => "vec3(" + p.map(e => F(e)).join(", ") + ")";
  // the light of the place: the moon at night, the two, and the low sun of the morning
  const LIT = `const vec3 MOON = vec3(-.45, .60, .66), SUN2 = vec3(-.62, .52, .588);
vec3 lit(vec3 p, vec3 n) { float dy = 1. - .55 * uDay; vec3 l = vec3(.026, .032, .062) * (.75 + .25 * n.y) + vec3(.10, .13, .22) * max(dot(n, MOON), 0.) * (1. - uDay); vec3 A = uG.xyz - p, B = uR.xyz - p; float a = dot(A, A), b = dot(B, B); l += dy * GOLD * uG.w * (.25 + max(dot(A, n) / sqrt(a), 0.)) * 1.5 / (1. + a * .030) + dy * ROSE * uR.w * (.25 + max(dot(B, n) / sqrt(b), 0.)) * 1.5 / (1. + b * .030); return l + uDay * (vec3(.24, .22, .31) * (.7 + .3 * n.y) + vec3(.92, .70, .52) * max(dot(n, SUN2), 0.)); }
`;
  const SKY = `vec3 sky(vec3 d) { float y = d.y, w = exp(-abs(y) * 5.); vec3 a = mix(vec3(.016, .022, .060), vec3(.003, .005, .020), smoothstep(-.05, .6, y)), h = mix(vec3(1., .50, .14), vec3(1., .33, .20), smoothstep(-.5, .5, d.x)); vec3 b = mix(vec3(.075, .085, .175), vec3(.008, .060, .140), smoothstep(.0, .42, y)) + h * exp(-abs(y) * 7.) * .40; return mix(a, b, uDay); }
`;
  // the way the carpet hangs, and how it moves when it flies
  const WAVE = `float wv(vec2 p) { float a = mix(.10, 2.1, smoothstep(${F(T_REL + 0.7)}, ${F(T_REL + 3.0)}, uS)) * mix(1., .72, smoothstep(21., 23., uS)), r = length(p) * .040; return a * (.35 + r) * (sin(p.x * .15 + p.y * .07 - uT * 1.25) + .6 * sin(p.y * .19 - p.x * .05 - uT * 1.6 + 1.7) + .25 * sin(p.x * .37 + uT * 2.3)); }
`;

  // ----- the pattern of the carpet, painted once: a garden, the same on both sides, in his colours and in hers
  const KN = 300;      // so many knots go across
  const pat = (() => {
    const S = 1024, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"), X = 1.28, k = S / X;
    g.setTransform(k, 0, 0, -k, S / 2, S - 0.06 * k);
    const heart = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0.5, 0.5); g.arc(0.25, 0.75, 0.353553, -Math.PI / 4, Math.PI * 0.75); g.arc(-0.25, 0.75, 0.353553, Math.PI / 4, Math.PI * 1.25); g.closePath(); };
    const PAL = [{ f: "#d99a2b", f2: "#b8721c", a: "#fff0cf", b: "#0f5f66", c: "#c8442e", d: "#23305e", e: "#ffd36a", l: "#2f7d5b" }, { f: "#d4476a", f2: "#a82a50", a: "#fff0ea", b: "#1a4f73", c: "#f2a24a", d: "#3a1f52", e: "#ff9fb4", l: "#3f8a6b" }];
    g.save(); heart(); g.fillStyle = "#1c2550"; g.fill(); g.clip();
    // the ground, gold for him and rose for her, that meet in a soft seam of small steps
    const grd = g.createLinearGradient(-0.10, 0, 0.10, 0); grd.addColorStop(0, PAL[0].f); grd.addColorStop(1, PAL[1].f); g.fillStyle = grd; g.fillRect(-1, -1, 3, 3);
    const flower = (x, y, r, n, cs, a0) => { for (let q = 0; q < cs.length; q++) { const R = r * (1 - q * 0.30), m = q === cs.length - 1 ? 0 : n; g.fillStyle = cs[q]; if (!m) { g.beginPath(); g.arc(x, y, R * 0.75, 0, TAU); g.fill(); continue; } for (let i = 0; i < m; i++) { const a = a0 + i / m * TAU; g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(R * 0.60, 0, R * 0.44, R * Math.min(0.40, 1.9 / m), 0, 0, TAU); g.fill(); g.restore(); } } };
    const leaf = (x, y, a, r, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.5, r * 0.42, r, 0); g.quadraticCurveTo(r * 0.5, -r * 0.42, 0, 0); g.fill(); g.restore(); };
    const bird = (x, y, r, a, p) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = p.b; g.beginPath(); g.ellipse(0, 0, r, r * 0.48, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(r * 0.95, r * 0.42, r * 0.36, 0, TAU); g.fill(); g.fillStyle = p.e; g.beginPath(); g.moveTo(r * 1.25, r * 0.5); g.lineTo(r * 1.65, r * 0.38); g.lineTo(r * 1.25, r * 0.28); g.fill(); g.fillStyle = p.c; g.beginPath(); g.moveTo(-r * 0.6, 0); g.lineTo(-r * 2.1, r * 0.55); g.lineTo(-r * 2.2, -r * 0.35); g.fill(); g.fillStyle = p.a; g.beginPath(); g.ellipse(-r * 0.1, r * 0.12, r * 0.55, r * 0.24, 0.3, 0, TAU); g.fill(); g.restore(); };
    // the garden of one side: stems that turn, leaves on them, a flower at each place, birds between
    const P = []; for (let q = 0; q < 9000 && P.length < 150; q++) { const x = 0.012 + rnd() * 0.56, y = rnd() * 1.1, d = hrtJ(x, y); if (d > -0.135) continue; const r = P.length < 9 ? 0.046 : P.length < 34 ? 0.027 : 0.0135; if (x < r * 0.9 && x > 0.02) continue; if (P.some(p => Math.hypot(p[0] - x, p[1] - y) < (p[2] + r) * 1.16)) continue; P.push([x, y, r, rnd(), rnd()]); }
    [0, 1].forEach(sd => { const p = PAL[sd]; g.save(); g.scale(sd ? 1 : -1, 1); g.lineCap = "round";
      P.forEach((a, i) => { if (!i) return; const L = P.slice(0, i).map(b => [Math.hypot(a[0] - b[0], a[1] - b[1]), b]).sort((u, v) => u[0] - v[0])[0], b = L[1], mx = (a[0] + b[0]) / 2 + (a[1] - b[1]) * 0.45, my = (a[1] + b[1]) / 2 - (a[0] - b[0]) * 0.45; g.strokeStyle = p.l; g.lineWidth = 0.0072; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(mx, my, b[0], b[1]); g.stroke(); for (let u = 0.25; u < 0.9; u += 0.22) { const w = 1 - u, x = w * w * a[0] + 2 * w * u * mx + u * u * b[0], y = w * w * a[1] + 2 * w * u * my + u * u * b[1]; leaf(x, y, u * 40 + a[3] * 6, 0.019, u > 0.5 ? p.l : p.b); } });
      P.forEach((a, i) => { const s = a[3]; if (a[2] < 0.02 && s < 0.13) { bird(a[0], a[1], 0.0125, a[4] - 0.5, p); return; } flower(a[0], a[1], a[2] * 1.12, a[2] > 0.04 ? 12 : a[2] > 0.02 ? 8 : 6, s < 0.3 ? [p.d, p.a, p.c, p.e] : s < 0.55 ? [p.c, p.a, p.d, p.e] : s < 0.8 ? [p.a, p.c, p.e, p.d] : [p.b, p.e, p.a, p.c], a[4] * 6); });
      g.restore(); });
    // the borders, from the inner one out: thin guards, the broad one with its flowers, the cord
    const st = (w, col) => { heart(); g.strokeStyle = col; g.lineWidth = 2 * w; g.lineJoin = "round"; g.stroke(); };
    st(0.128, "#fbe6bd"); st(0.123, "#8c1f3a"); st(0.112, "#f2b84b"); st(0.107, "#141d4a"); st(0.030, "#f2b84b"); st(0.025, "#8c1f3a"); st(0.0125, "#fbe6bd"); st(0.007, "#5a1530");
    const D = HT.image.data, at = (i, d) => { i = ((i % 512) + 512) % 512; const f = Math.floor(i), j = (f + 1) % 512, l = (f + 511) % 512, x = D[f * 4], y = D[f * 4 + 1]; let nx = -(D[j * 4 + 1] - D[l * 4 + 1]), ny = D[j * 4] - D[l * 4]; const m = Math.hypot(nx, ny) || 1; nx /= m; ny /= m; if (hrtJ(x + nx * 0.02, y + ny * 0.02) > 0) { nx = -nx; ny = -ny; } return [x + nx * d, y + ny * d, Math.atan2(ny, nx)]; };
    const NB = 44; g.lineWidth = 0.006; for (let s = 0; s < 2; s++) { g.strokeStyle = s ? "#3f9a7a" : "#e0a63e"; g.beginPath(); for (let i = 0; i <= 512; i++) { const q = at(i, 0.0685 + (s ? -1 : 1) * 0.024 * Math.sin(i / 512 * NB * Math.PI)); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); }
    for (let i = 0; i < NB; i++) { const q = at((i + 0.5) * 512 / NB, 0.0685), p = PAL[q[0] < 0 ? 0 : 1]; flower(q[0], q[1], 0.0225, 8, i % 2 ? [p.a, p.c, p.e] : [p.e, p.a, p.c], q[2]); const w = at(i * 512 / NB, 0.0685); leaf(w[0], w[1], w[2], 0.022, p.l); leaf(w[0], w[1], w[2] + Math.PI, 0.022, p.l); }
    for (let i = 0; i < 150; i++) { const a = at(i * 512 / 150, 0.1175), b = at((i + 0.5) * 512 / 150, 0.0188); g.fillStyle = "#fbe6bd"; g.beginPath(); g.arc(a[0], a[1], 0.0034, 0, TAU); g.fill(); g.fillStyle = "#f2b84b"; g.beginPath(); g.arc(b[0], b[1], 0.0034, 0, TAU); g.fill(); }
    g.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.flipY = true; return t;
  })();
  U.uPat = { value: pat };

  // ----- the carpet: it grows from the two outward, a knot at a time
  { const P = [], I = [], NX = 130, NY = 120; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { P.push((-0.62 + 1.24 * i / NX) * HS, (-0.015 + 1.135 * j / NY - 0.552) * HS, 0); if (i < NX && j < NY) { const e = j * (NX + 1) + i; I.push(e, e + 1, e + NX + 2, e, e + NX + 2, e + NX + 1); } }
    mesh(geoOf([["position", P, 3]], I), `in vec3 position; ${NOISE}${WAVE}out vec3 vW; out vec3 vN; out vec2 vP; void main() { vec2 p = position.xy; float z = wv(p), a = wv(p + vec2(.4, 0.)), b = wv(p + vec2(0., .4)); vN = normalize(vec3((z - a) / .4, (z - b) / .4, 1.)); vP = p / ${F(HS)} + vec2(0., .552); vW = vec3(p, z); gl_Position = pj(vW); }`,
      `in vec3 vW; in vec3 vN; in vec2 vP; uniform sampler2D uPat; ${LIT}float hrt(vec2 p) { p.x = abs(p.x); if (p.x + p.y > 1.) return length(p - vec2(.25, .75)) - .353553; vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y); }
void main() { if (hrt(vP) > 0.) discard; const float K = ${F(KN / 1.28, 4)}; vec2 q = vP * K, id = floor(q), f = fract(q) - .5; vec2 ce = (id + .5) / K; float h = h21(id + 7.), px = length(fwidth(q)) * .7; float d0 = length((ce - vec2(0., .463)) * vec2(1., 1.)), tk = ${F(T_WARM + 0.25)} + d0 * 9.4 - .8 * d0 * d0 + .45 * h + .5 * (vn(id * .09) - .5), t = uS - tk; if (t < 0.) discard; float e = smoothstep(0., .35, t); float fine = smoothstep(.62, .22, px); if (fine > .5 && max(abs(f.x), abs(f.y)) > .1 + .42 * e) discard;
  vec2 uv = vec2(ce.x / 1.28 + .5, (ce.y + .06) / 1.28), uf = vec2(vP.x / 1.28 + .5, (vP.y + .06) / 1.28); vec3 c = mix(texture(uPat, uf).rgb, textureLod(uPat, uv, 1.).rgb, fine); c = pow(c, vec3(2.2)); c *= mix(1., .86 + .28 * h, .35 + .65 * fine);
  float tw = sin((f.x * .8 + f.y) * 20. + h * 6.) * .5 + .5, pile = (1. - .62 * smoothstep(.20, .52, max(abs(f.x), abs(f.y)))) * (.82 + .30 * tw) * (1. - .22 * smoothstep(.10, .0, abs(f.x))); c *= mix(.86, pile * 1.12, fine); vec3 n = normalize(vN + vec3(f.x, f.y, 0.) * .5 * fine), V = normalize(uCam - vW); if (V.z < 0.) { n = -n; c *= .55; }
  vec3 l = lit(vW, n); float rim = pow(1. - max(dot(n, V), 0.), 2.); vec3 k = c * l * 1.25 + c * rim * (.10 + .30 * uDay); k += (side(vW.x * .4) * .9 + .10) * exp(-t * 3.2) * .95 * (1. - .5 * smoothstep(2., 5., uS - ${F(T_WARM)})); float ds = -hrt(vP); k += side(vW.x * .4) * (exp(-ds * 60.) * .45 * uBeat); o = vec4(k * mix(dimL(vW), 1., .18) * uLight, 1.); }`, { order: 0 });
    // its fringe
    const D = HT.image.data, A = []; for (let i = 0; i < 1024; i++) { const f = i / 2, a = Math.floor(f) % 512, b = (a + 1) % 512, u = f - Math.floor(f), x = mix(D[a * 4], D[b * 4], u), y = mix(D[a * 4 + 1], D[b * 4 + 1], u); let nx = D[b * 4 + 1] - D[a * 4 + 1], ny = -(D[b * 4] - D[a * 4]); const m = Math.hypot(nx, ny) || 1; nx /= m; ny /= m; if (hrtJ(x + nx * 0.01, y + ny * 0.01) < 0) { nx = -nx; ny = -ny; } A.push(x * HS, (y - 0.552) * HS, Math.atan2(ny, nx), rnd()); }
    const S = [], J = []; for (let i = 0; i <= 5; i++) { S.push(i / 5, -1, 0, i / 5, 1, 0); if (i < 5) J.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } const g = geoOf([["position", S, 3]], J, true); inst(g, [["aA", A, 4]], 1024);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}${WAVE}out vec3 vW; out vec2 vP; void main() { float d0 = length(aA.xy - vec2(0., -4.)) / ${F(HS)}, e = smoothstep(0., .8, uS - ${F(T_WARM + 0.8)} - d0 * 9.4 + .8 * d0 * d0 - aA.w * .5); if (e < .01) HIDE vec2 n = vec2(cos(aA.z), sin(aA.z)); float s = position.x * (1.35 + .5 * aA.w) * e, sw = .22 * sin(uT * 2.2 + aA.x * .3 + aA.w * 5.) * position.x * position.x; vec2 p = aA.xy + n * (s - .1) + vec2(-n.y, n.x) * (sw + position.y * mix(.055, .10, position.x)) + vec2(0., -.35) * position.x * position.x; vW = vec3(p, wv(aA.xy) + .1 * sin(aA.w * 40.) - .35 * position.x * position.x); vP = vec2(position.x, aA.w); gl_Position = pj(vW); }`, `in vec3 vW; in vec2 vP; ${LIT}void main() { vec3 c = mix(side(vW.x * .4), vec3(1., .86, .62), .45) * (.55 + .45 * vP.y) * (.75 + .25 * sin(vP.x * 60.)); c *= lit(vW, vec3(0., 0., 1.)); o = vec4((c + side(vW.x * .4) * uBeat * .25) * uLight, 1.); }`, { order: 0 }); }

  // ----- the bare threads of the loom; they sound when he goes by
  mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; uniform float uS; out vec3 vW; void main() { float e = smoothstep(${F(T_REL)}, ${F(T_REL + 1.6)}, uS); if (e >= 1.) HIDE vW = vec3(position.x * 30.5, 1.5 + position.y * 35.5, -.75); gl_Position = pj(vW); }`,
    `in vec3 vW; ${LIT}void main() { vec2 g = vW.xy - uG.xy; float near = exp(-dot(g, g) * .010) * exp(-abs(uG.z) * .12), x = vW.x + .10 * near * sin(uT * 34. + vW.x * 3.) * cos(vW.y * .09); const float P = .42667; float q = x / P, w = fwidth(q), f = abs(fract(q) - .5), id = floor(q), th = .17, a = clamp((th - f) / max(w, .001) + .5, 0., 1.); a = mix(a, th * 2., smoothstep(.35, .9, w)); float go = 1. - smoothstep(0., 1., (uS - ${F(T_REL)}) * 1.4 - .9 * h21(vec2(id, 3.))); if (a * go < .004) discard; float r = clamp(f / th, 0., 1.), tw = .7 + .3 * sin(vW.y * 22. + r * 3.); vec3 n = normalize(vec3((fract(q) - .5) * 4., 0., 1.)); vec3 c = vec3(.80, .74, .66) * lit(vW, n) * tw * (1.05 - .5 * r); float run = exp(-pow((abs(vW.y + 4.) - (uS - ${F(T_WARM)}) * 16.) * .22, 2.)) * step(${F(T_WARM)}, uS); c += side(vW.x * .4) * (run * .7 + near * uG.w * .16); o = vec4(c * uLight, 1.) * a * go; }`, { blend: 1, order: 2 });

  // ----- the wood of the loom, that stands up out of the clouds; and the spools that hang in the air round it, each with its thread
  { const lathe = (pf, m) => { const P = [], N = [], I = [], n = pf.length - 1; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const a = i / m * TAU, u = pf[Math.max(0, j - 1)], v = pf[Math.min(n, j + 1)], dr = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dr, dy) || 1; P.push(Math.cos(a) * pf[j][0], pf[j][1], Math.sin(a) * pf[j][0]); N.push(Math.cos(a) * dy / l, -dr / l, Math.sin(a) * dy / l); if (i < m && j < n) { const e = j * (m + 1) + i; I.push(e, e + 1, e + m + 2, e, e + m + 2, e + m + 1); } } return geoOf([["position", P, 3], ["aN", N, 3]], I, true); };
    const pr = [[0, -1]]; for (let i = 0; i <= 80; i++) { const v = i / 80 * 2 - 1, b = Math.abs(v); pr.push([1 + (b > 0.93 ? 0.55 : b > 0.90 ? 0.25 : 0) + 0.28 * Math.exp(-Math.pow((b - 0.80) * 22, 2)) + 0.20 * Math.exp(-Math.pow((b - 0.66) * 26, 2)) + (b < 0.03 ? 0.35 : 0), v]); } pr.push([0, 1]);
    const g = lathe(pr, 28); inst(g, [["aA", [-33, -4, 0, 48, 33, -4, 0, 48, 0, 37, 0, 35, 0, -34, 0, 35], 4], ["aB", [0, 1.5, 0, 1.5, 1, 1.3, 1, 1.3], 2]], 4);
    mesh(g, `in vec3 position; in vec3 aN; in vec4 aA; in vec2 aB; uniform float uS; out vec3 vW; out vec3 vN; out vec2 vP; void main() { float e = smoothstep(${F(T_REL + 0.2)}, ${F(T_REL + 3.2)}, uS); if (e >= 1.) HIDE vec3 p = vec3(position.x * aB.y, position.y * aA.w, position.z * aB.y), n = aN; if (aB.x > .5) { p = vec3(p.y, -p.x, p.z); n = vec3(n.y, -n.x, n.z); } vP = vec2(position.y * aA.w, atan(position.z, position.x)); vW = p + aA.xyz + vec3(sign(aA.x) * 60., aB.x > .5 ? sign(aA.y) * 90. : -30., 0.) * e * e; vN = n; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec2 vP; ${LIT}void main() { vec3 n = normalize(vN), V = normalize(uCam - vW); float g = fb(vec2(vP.x * .35, vP.y * 5.)), s = vn(vec2(vP.x * .8, vP.y * 22.)); vec3 c = mix(vec3(.11, .045, .022), vec3(.32, .15, .065), g) * (.7 + .5 * s); float a = fract(vP.x * .5) - .5, b = sin(vP.y * 6.), in1 = smoothstep(.05, .02, abs(abs(a) - .16 - .10 * b)); c = mix(c, vec3(.90, .60, .22), in1 * .8); vec3 l = lit(vW, n), R = reflect(-V, n); o = vec4((c * l + (.03 + .35 * in1) * pow(max(dot(R, MOON), 0.), 14.) * vec3(.6, .7, 1.) * (1. - uDay) + in1 * c * uBeat * .3) * uLight, 1.); }`, { order: 0 });
    const S = []; for (let q = 0; q < 5000 && S.length < 58; q++) { const x = (rnd() - 0.5) * 130, y = -26 + rnd() * 92, z = 62 - rnd() * 120, s = 0.7 + 1.3 * rnd() * rnd(); if (Math.abs(x) < 33 && y < 40 && z > -9 && (z < 30 || Math.abs(y) < 30)) continue; if (Math.abs(x) < 26 && Math.abs(y) < 27 && z <= -9 && z > -20) continue; let ok = !S.some(o => Math.hypot(o[0] - x, o[1] - y, o[2] - z) < 9); for (let i = 0; ok && i <= 40; i++) { const w = wayP(i / 40); if (Math.hypot(x - w[0], y - w[1], z - w[2]) < 5.5) ok = false; } if (ok) S.push([x, y, z, s]); }
    const sp = [[0, -2.6], [2.1, -2.6], [2.25, -2.5], [2.25, -2.2], [2.1, -2.1], [1.0, -2.05]]; for (let i = 0; i <= 14; i++) { const v = i / 14 * 2 - 1; sp.push([1.62 + 0.30 * Math.sqrt(Math.max(0, 1 - v * v)), v * 1.95]); } sp.push([1.0, 2.05], [2.1, 2.1], [2.25, 2.2], [2.25, 2.5], [2.1, 2.6], [0, 2.6]);
    const h = lathe(sp, 32), A = [], B = []; S.forEach(s => { A.push(...s); B.push(rnd(), rnd(), rnd(), T_WARM + 0.6 + Math.hypot(s[0], s[1], s[2]) / 20); }); inst(h, [["aA", A, 4], ["aB", B, 4]], S.length);
    const TURN = `vec3 trn(vec3 p, vec4 b) { float a = uT * (.25 + .5 * b.x) + b.y * 30.; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; float c = (b.z - .5) * 1.7, d = (b.y - .5) * 1.4; p.xy = mat2(cos(c), sin(c), -sin(c), cos(c)) * p.xy; p.yz = mat2(cos(d), sin(d), -sin(d), cos(d)) * p.yz; return p; }
vec3 bob(vec4 a, vec4 b) { return a.xyz + vec3(0., .7 * sin(uT * .5 + b.y * 30.), 0.); }
`, HUE = `vec3 hue(float x, float r) { vec3 h = side(x * .25); return r < .55 ? h : r < .75 ? mix(h, vec3(1., .85, .62), .65) : r < .88 ? vec3(.05, .36, .38) : mix(h, vec3(.55, .05, .12), .7); }
`;
    mesh(h, `in vec3 position; in vec3 aN; in vec4 aA; in vec4 aB; ${NOISE}${TURN}out vec3 vW; out vec3 vN; out vec3 vP; flat out vec4 vK; void main() { vP = vec3(length(position.xz), position.y, atan(position.z, position.x)); vW = bob(aA, aB) + trn(position, aB) * aA.w * .9; vN = trn(aN, aB); vK = vec4(aA.x, aB.z, smoothstep(0., 1.4, uS - aB.w), uS - aB.w); gl_Position = pj(vW); }`,
      `in vec3 vW; in vec3 vN; in vec3 vP; flat in vec4 vK; ${LIT}${HUE}void main() { vec3 n = normalize(vN), V = normalize(uCam - vW); vec3 c; float th = step(abs(vP.y), 2.0) * step(1.3, vP.x), s = vP.y * 26. + vP.z * .5, w = fwidth(s); if (th > .5) { float r = mix(.5 + .5 * cos(s), .6, smoothstep(1.2, 3., w)); c = mix(vec3(.50, .48, .46), hue(vK.x, vK.y), vK.z) * (.45 + .65 * r); n = normalize(n + vec3(0., -.35 * sin(s) * (1. - smoothstep(1., 2.5, w)), 0.)); } else c = mix(vec3(.16, .07, .035), vec3(.36, .18, .08), fb(vec2(vP.x * 6., vP.z * 2.)));
      vec3 l = lit(vW, n); o = vec4((c * l + th * hue(vK.x, vK.y) * (exp(-max(vK.w, 0.) * 1.8) * step(0., vK.w) * .8 + .10 * uBeat) + c * pow(1. - max(dot(n, V), 0.), 3.) * .25) * uLight, 1.); }`, { order: 0 });
    // the threads from the spools to the beams
    const T = [], J = [], Q = [], R = [], Z = []; for (let i = 0; i <= 40; i++) { T.push(i / 40, -1, 0, i / 40, 1, 0); if (i < 40) J.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } S.forEach((s, i) => { Q.push(...s); R.push(...B.slice(i * 4, i * 4 + 4)); Z.push(Math.max(-30, Math.min(30, s[0] * 0.7 + gs() * 8)), s[1] < -8 ? -34 : 37, 0, rnd()); }); const y = geoOf([["position", T, 3]], J, true); inst(y, [["aA", Q, 4], ["aB", R, 4], ["aC", Z, 4]], S.length);
    mesh(y, `in vec3 position; in vec4 aA; in vec4 aB; in vec4 aC; ${NOISE}${HUE}out vec4 vK; vec3 at(float u) { vec3 a = aA.xyz + vec3(0., .7 * sin(uT * .5 + aB.y * 30.), 0.), p = mix(a, aC.xyz, u); p.y -= 4. * u * (1. - u) * (3. + 5. * aC.w); p.x += .4 * sin(u * 9. + uT * .8 + aC.w * 20.) * u * (1. - u) * 4.; return p; } void main() { float go = 1. - smoothstep(${F(T_REL)}, ${F(T_REL + 1.2)}, uS - .8 * aC.w); if (go < .01) HIDE vec3 p = at(position.x), q = at(position.x + .02), f = normalize(uCam - p), n = normalize(cross(f, q - p)); float d = length(uCam - p), w = max(.07, d * uPx * .7); float e = smoothstep(0., 1., uS - aB.w - position.x * 1.5); vK = vec4((mix(vec3(.42, .42, .46) * .16, hue(aA.x, aB.z) * .42, e) + hue(aA.x, aB.z) * exp(-pow((uS - aB.w - position.x * 1.5 - .3) * 3., 2.)) * .8) * uLight, go * min(1., .07 / w)); gl_Position = pj(p + n * position.y * w); }`, `in vec4 vK; void main() { o = vec4(vK.rgb, .9) * vK.a; }`, { blend: 1, order: 3 }); }

  // ----- the thread he brings with him
  { const N = 420, P = [], J = [], Q = [], A = []; for (let i = 0; i <= N; i++) { const a = wayP(i / N), b = wayP(Math.min(1, i / N + 0.004)), c = i === N ? wayP(1 - 0.004) : null, d = c ? [a[0] - c[0], a[1] - c[1], a[2] - c[2]] : [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (const s of [-1, 1]) { P.push(...a); Q.push(...d); A.push(i / N, s); } if (i < N) J.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); }
    U.uWk = { value: 0 }; mesh(geoOf([["position", P, 3], ["aD", Q, 3], ["aE", A, 2]], J), `in vec3 position; in vec3 aD; in vec2 aE; ${NOISE}uniform float uWk; out vec4 vK; out float vS; void main() { float go = 1. - smoothstep(${F(T_WARM + 2)}, ${F(T_WARM + 5)}, uS + aE.x * 2.); if (aE.x > uWk || go < .01) HIDE float d0 = uWk - aE.x; vec3 p = position + vec3(0., -1.2 * smoothstep(0., .25, d0) * (1. - smoothstep(.55, .62, aE.x)), 0.) + .25 * sin(aE.x * 60. + uT) * smoothstep(0., .1, d0) * vec3(0., 1., 0.) * (1. - smoothstep(.5, .6, aE.x)); vec3 f = normalize(uCam - p), n = normalize(cross(f, aD)); float w = max(.13, length(uCam - p) * uPx); vS = aE.y; vK = vec4(GOLD * (.55 + 1.6 * exp(-d0 * 22.)) * uLight, go); gl_Position = pj(p + n * aE.y * w); }`, `in vec4 vK; in float vS; void main() { o = vec4(vK.rgb * (1. - .55 * vS * vS), 1.) * vK.a; }`, { blend: 1, order: 4 }); }

  // ----- the sea of clouds under it all
  { const P = [], I = [], NX = 170, NZ = 150; for (let j = 0; j <= NZ; j++) { const v = j / NZ, z = 130 - 230 * v - 700 * v * v * v; for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1; P.push(u * (150 + 480 * v * v), 0, z); if (i < NX && j < NZ) { const e = j * (NX + 1) + i; I.push(e, e + 1, e + NX + 2, e, e + NX + 2, e + NX + 1); } } }
    const HG = `float hg(vec2 q) { q += vec2(uT * .55, uT * .25); float a = fb(q * .014), b = fb(q * .042 + a * .6); return -56. + (a - .5) * 22. + (b - .5) * 10.; }
`;
    mesh(geoOf([["position", P, 3]], I), `in vec3 position; ${NOISE}${HG}out vec3 vW; void main() { vW = vec3(position.x, hg(position.xz), position.z); gl_Position = pj(vW); }`, `in vec3 vW; ${LIT}${SKY}${HG}void main() { vec2 q = vW.xz; float ds = length(uCam - vW), e = 1.2 + ds * .012, h = hg(q), hx = hg(q + vec2(e, 0.)), hz = hg(q + vec2(0., e)); float fi = exp(-ds * .010); vec2 m = q + vec2(uT * .55, uT * .25); float d1 = fb(m * .13), d2 = fb(m * .13 + vec2(.09, 0.)), d3 = fb(m * .13 + vec2(0., .09)); vec3 n = normalize(vec3((h - hx) / e + (d1 - d2) * 5. * fi, 1., (h - hz) / e + (d1 - d3) * 5. * fi)); float up = clamp((h + 66.) / 22. + (d1 - .5) * .6 * fi, 0., 1.) * .7, so = .55 + .45 * up; vec3 Lm = normalize(vec3(-.5, .45, -.55)), Ls = normalize(vec3(.15, .30, -.75)); float wr = max(dot(n, Lm) * .6 + .4, 0.); vec3 night = vec3(.012, .017, .042) * so + vec3(.10, .13, .23) * wr * wr * so * so; vec3 hs = mix(vec3(1., .60, .26), vec3(1., .40, .32), smoothstep(-60., 60., vW.x)); float ws = max(dot(n, Ls) * .62 + .38, 0.); vec3 day = mix(vec3(.030, .036, .110), vec3(.120, .115, .215), up) + hs * pow(ws, 3.) * .95 * so * so; vec3 c = mix(night, day, uDay); vec3 A = uG.xyz - vW, B = uR.xyz - vW; c += (GOLD * uG.w / (1. + dot(A, A) * .006) + ROSE * uR.w / (1. + dot(B, B) * .006)) * .30; vec3 d = normalize(vW - uCam); c = mix(sky(vec3(d.x, .004, d.z)), c, exp(-max(ds - 90., 0.) * .0036)); o = vec4(c * uLight, 1.); }`, { order: 0 }); }

  // ----- and the clouds that stand up out of it, great soft heaps of them, far ones first
  { const C = []; for (let q = 0; q < 112; q++) { const v = Math.pow((q + rnd()) / 112, 0.8), z = -470 + 545 * v, w = 70 + (75 - z) * 0.62, x = (rnd() - 0.5) * 2 * w, s = (0.92 + 0.9 * rnd() * rnd()) * (1 + (75 - z) * 0.0032), n = 6 + Math.floor(rnd() * 4), y0 = z > -60 ? -58 - 5 * rnd() : -55 + 4 * rnd(); for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, up = 1 - u * u; C.push([x + u * 17 * s + gs() * 3 * s, y0 + up * (5 + 7 * rnd()) * s + gs() * s, z + gs() * 5 * s, (5.0 + 5.5 * up * (0.5 + 0.5 * rnd())) * s]); } } C.sort((a, b) => a[2] - b[2]);
    const g = geoOf([["position", QUAD, 3]], null, true), N = C.length; inst(g, [["aA", C.flat(), 4], ["aB", C.map(() => rnd()), 1]], N);
    mesh(g, `in vec3 position; in vec4 aA; in float aB; ${NOISE}out vec2 vP; out vec3 vW; flat out vec2 vK; void main() { vec3 c = aA.xyz + vec3(-uT * .35 + .6 * sin(uT * .2 + aB * 30.), .5 * sin(uT * .25 + aB * 50.), 0.); vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); float ds = length(uCam - c); if (ds < aA.w * 2.) HIDE vP = position.xy; vK = vec2(aB * 60., smoothstep(aA.w * 2., aA.w * 4., ds)); vW = c + (r * position.x + cross(f, r) * position.y) * aA.w * 1.25; gl_Position = pj(vW); }`,
      `in vec2 vP; in vec3 vW; flat in vec2 vK; ${SKY}void main() { float r = length(vP); if (r > 1.) discard; vec2 q = vP * 1.5 + vK.x + uT * .012; float a = fb(q), b = fb(q * 2.7 + a), d = (1. - r) * 1.9 + (a - .5) * 1.5 + (b - .5) * .7 - .28; if (d < .01) discard; float al = smoothstep(0., .55, d) * smoothstep(1., .82, r); if (al < .01) discard; float a2 = fb(q + vec2(-.10, .16)), b2 = fb((q + vec2(-.05, .08)) * 2.7 + a); vec3 n = normalize(vec3(vP * 1.05, sqrt(max(1. - r * r * .8, .05)))); float bump = (a - a2) * 2.6 + (b - b2) * 1.2;
      float ln = clamp(dot(n, normalize(vec3(-.55, .75, .35))) * .55 + .40 + bump, 0., 1.3), ld = clamp(dot(n, normalize(vec3(.10, .92, .10))) * .60 + .30 + bump, 0., 1.3), low = smoothstep(-66., -44., vW.y); vec3 night = mix(vec3(.010, .014, .036), vec3(.105, .135, .240), ln * ln * low); vec3 hs = mix(vec3(1., .62, .30), vec3(1., .42, .34), smoothstep(-60., 60., vW.x)), day = mix(vec3(.040, .048, .150), vec3(.20, .165, .27), low * .8) + hs * ld * ld * (.14 + .52 * low); vec3 c = mix(night, day, uDay); vec3 A = uG.xyz - vW, B = uR.xyz - vW; c += (GOLD * uG.w / (1. + dot(A, A) * .005) + ROSE * uR.w / (1. + dot(B, B) * .005)) * .30 * ld; float ds = length(uCam - vW); vec3 dd = (vW - uCam) / ds; c = mix(sky(vec3(dd.x, .004, dd.z)), c, exp(-max(ds - 90., 0.) * .0036)); al *= vK.y; o = vec4(c * uLight, 1.) * al; }`, { blend: 1, order: 1.5 }); }

  // ----- the sky: stars and the moon, then the morning
  mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; out vec3 vD; void main() { gl_Position = vec4(position.xy, .99999, 1.); vec3 v = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = transpose(mat3(viewMatrix)) * v; }`, `in vec3 vD; ${SKY}vec3 sf(vec2 p, float n, float th) { vec2 i = floor(p * n), f = fract(p * n) - .5; float h = h21(i + n); if (h < th) return vec3(0.); vec2 c = (vec2(h21(i + 3.1), h21(i + 7.7)) - .5) * .7; float d = length(f - c) / (n * uPx); float k = fract(h * 91.); return mix(vec3(1., .82, .66), vec3(.66, .80, 1.), k) * exp(-d * d * .9) * (.15 + .9 * k * k * k) * (.8 + .2 * sin(uT * 2. + h * 600.)); }
void main() { vec3 d = normalize(vD); vec3 c = sky(d); vec2 p = d.xy / max(-d.z, .2); float b = p.y * .8 - p.x * .55 - .25, v = fb(p * 6. + 4.); c += vec3(.030, .026, .070) * exp(-b * b * 9.) * v * v * 1.6 * (1. - uDay); c += (sf(p, 38., .60) + sf(p + 3., 90., .72) * .6) * (1. - .85 * uDay) * smoothstep(.0, .12, d.y);
  float w1 = fb(vec2(p.x * 1.6 + uT * .006, p.y * 9.)), w2 = fb(vec2(p.x * 5. + uT * .01, p.y * 26.)); float s = smoothstep(.50, .80, w1 * .7 + w2 * .3) * smoothstep(.03, .14, d.y); c = mix(c, mix(vec3(.020, .026, .055), mix(vec3(1., .60, .34), vec3(1., .42, .46), smoothstep(-.4, .4, p.x)) * .34, uDay), s * .75);
  vec2 m = p - vec2(-.155, .455); float r = length(m) / .040, mo = smoothstep(1., .96, r); vec3 mc = vec3(.95, .93, .86) * (.45 + .75 * fb(m * 90. + 3.)) * mix(.75, .30, uDay); c = mix(c, mc + c * .3, mo) + vec3(.30, .36, .55) * exp(-max(r - 1., 0.) * 1.1) * .16 * (1. - uDay) * (1. - mo); o = vec4(c * uLight, 1.); }`, { order: 1 });

  // ----- the two: a bright heart of light in a round glow
  { const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy * 7.; vI = aI; vA = q.w; gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); if (uS > 4.) gl_Position.z = -.98 * gl_Position.w; }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .6 * uWarm) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uWarm); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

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
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.w) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * aB.x * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; p = vec3(p.x, p.y * ${F(CE, 6)} + p.z * ${F(SE, 6)}, p.z * ${F(CE, 6)} - p.y * ${F(SE, 6)}); vec3 w = mix(vec3(aA.x * 1.4, aA.y * 1.4 + 4., 60.), aA.xyz, e) + p; w.y += .08 * sin(uT * 1.3 + aB.y * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const RBEAD = 41, FW = [0, 0, 0];
  const CAM = [
    [0.0, -62, 34, 96, 10, 11, 0.40, 0.10],
    [2.6, -34, 20, 60, 11, 12, 0.10, 0.06],
    [5.2, -24, 0, 14, 12, 13, -0.10, 0.10],
    [7.0, -9, -3, 1, 10, 11.5, -0.62, 0.10],
    [T_MEET, 0, -4, 0, 8.0, 9.0, -0.34, 0.10],
    [T_WARM + 1.4, 0, -4, 0, 9.0, 10, 0.0, 0.04],
    [T_WARM + 4.0, 0, -2, 0, 17, 19, 0.30, 0.10],
    [T_WARM + 6.4, 0, 0, 0, 27, 29, 0.44, 0.06],
    [T_REL + 1.0, 0, 0, 0, 32, 36, 0.10, 0.16],
    [T_REL + 2.9, 0, 0, 0, 30, 33, -0.42, -0.16],
    [T_LIMB + 0.2, 0, 0, 0, 28.6, 30.5, 0.0, 0.0],
    [T_LET + 1.8, 0, 0, 0, 27.6, 29, 0.0, 0.0],
    [T_STILL + 0.3, 0, 0, 0, 28.6, 30.5, 0.0, 0.0],
    [T_GLOW, 0, 0, 0, 29, 31, 0.0, 0.0],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), fw = 0.85 * (1 - sm((t - 5.6) / 1.8)), w = wayP(walkE(t)), wa = wayP(walkE(t + 0.5));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], (w[0] + wa[0]) / 2, fw), mix(e[2], (w[1] + wa[1]) / 2, fw), mix(e[3], (w[2] + wa[2]) / 2, fw)], c = [0, 1, 2].map(i => mix(c0[i], FW[i], wide));
    const az = mix(e[6], 0, wide) + 0.09 * Math.sin((t - T_STILL) * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], EL, wide);
    camera.up.set(0, 1, 0); U.uFoc.value = D; const pos = [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)]; return { pos, tgt: c, focus: U.uFoc.value, ap: 0, near: 2, wide, exp: 1.18, bloom: mix(0.20, 0.13, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), HR = HER, met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.15 * Math.sin(t * 1.5), warm = sm((t - T_WARM) / 4.0), dim = 1 - 0.30 * warm;
    U.uG.value.set(g[0], g[1] + bob * 0.5, g[2], (1.3 + 0.5 * met + 0.15 * beat) * dim  * sm((t + 0.2) / 0.8)); U.uR.value.set(HR[0], HR[1] + 0.15 * Math.sin(t * 1.5 + 1.2 * (1 - near)), HR[2], (0.95 + 0.25 * near + 0.08 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
    U.uWk.value = walkE(t); U.uWarm.value = warm; U.uDay.value = sm((t - 15.6) / 5.0); U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [1, 0.66, 0.42], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV80(root, assets) {
  const glc = root.querySelector("#hv80-gl");
  const stage = makeStage(THREE, root.querySelector("#hv80-3d")), cpt = makeCarpet(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, SKYI = (LANE + STEP) % N, GLAS = (SKYI + STEP) % N, VALL = (GLAS + STEP) % N, WRLD = (VALL + STEP) % N, CASC = (WRLD + STEP) % N, GLXY = (CASC + STEP) % N, RNGW = (GLXY + STEP) % N, LMPS = (RNGW + STEP) % N, HOME = (LMPS + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 67.5 ? vec3(1., .66, .42) : vI.z > 66.5 ? vec3(.50, .70, 1.) : vI.z > 65.5 ? vec3(1., .80, .62) : vI.z > 64.5 ? vec3(.72, .58, 1.) : vI.z > 63.5 ? vec3(.66, .90, .80) : vI.z > 62.5 ? vec3(.62, .78, 1.) : vI.z > 61.5 ? vec3(.70, .92, .94) : vI.z > 60.5 ? vec3(.72, .84, .96) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 67.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 68. - vI.z;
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
      inst[k + 4] = i === HOME ? 68 : i === LMPS ? 67 : i === RNGW ? 66 : i === GLXY ? 65 : i === CASC ? 64 : i === WRLD ? 63 : i === VALL ? 62 : i === GLAS ? 61 : i === SKYI ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(cpt, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
