import * as THREE from "three";
// /hearts-v75 "The Little World": the sixty-second bead holds a deep night between the stars; far off hangs a small world, grey and dead, without air or water, and on it a rose light waits. A gold light comes through the dark, past drifting stones, straight to her. When he is with her the world wakes: grass runs out from the two, trees flower, gold on his side and rose on hers, the seas fill, the air turns blue, clouds gather, its two moons take their colours and the sun comes round: the land of this world is a heart. Then two lights go out from them, gold and rose, down to one point and up on either side; every dead world they pass comes to life, and where they meet a burnt-out sun takes fire: the whole sky is a heart, and the little world lies in its middle. Last small white hearts settle in it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makePlanet). Every finished bead is a picture.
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
// ---------- the little world: a scene in three dimensions on the stage
// Deep night between the stars. Far off hangs a small world, grey and dead, without air or water, and on it a rose light waits. A gold light comes through the dark, past drifting stones, straight to her.
// When he is with her the world wakes: grass runs out from the two, trees flower, gold on his side and rose on hers, the seas fill, the air turns blue, clouds gather, its two moons take their colours, the sun comes round: the land of this world is a heart.
// And it does not stop there. Two lights go out from them, gold and rose, down to one point and up again on either side, and every dead world they pass comes to life, and where they meet a burnt-out sun takes fire: the whole sky is a heart, and the little world lies in its middle.
// Last white hearts settle in it: an M and an S.
function makePlanet(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the world wakes; the whole is seen; the letters; still; it glows
  const T_GO = 0.3, T_MEET = 7.5, T_WARM = 8.3, T_LIMB = 14.6, T_OUT = 15.4, T_SUN = 23.4, T_LET = 24.4, T_LETD = 2.6, T_STILL = 28.0, T_GLOW = 29.2, T_BEAT = 30.6;
  // R0: how large the world is; HK, HV: how large the heart on it is, and how high its point lies; MD: where the two meet
  const R0 = 15, HK = 19, HV = -10.7, RBEAD = 68, unit = v => { const l = Math.hypot(...v) || 1; return v.map(e => e / l); }, MY = -3.4, MD = unit([0, MY, Math.sqrt(R0 * R0 - MY * MY)]);
  const HIS = [-1.4, MD[1] * (R0 + 2.0), MD[2] * (R0 + 2.0)], HER = [1.4, MD[1] * (R0 + 1.9), MD[2] * (R0 + 1.9)];
  const WAY = [[-15, 10, 420], [11, -5, 350], [-10, 7, 280], [9, 8, 212], [-7, -5, 150], [6, -13, 92], [3, -15, 50], [-0.5, -8.5, 27], HIS];
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.25, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayP = e => { const n = WAY.length - 1, x = Math.min(0.99999, Math.max(0, e)) * n, i = Math.floor(x), u = x - i, a = WAY[Math.max(0, i - 1)], b = WAY[i], c = WAY[i + 1], d = WAY[Math.min(n, i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };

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

  // uDay: how far the sun has come round (uSun: where it stands); uWarm: how awake the world is
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uWarm: { value: 0 }, uDay: { value: 0 }, uSun: { value: new THREE.Vector3(0, 0, 1) }, uLet: { value: 0 }, uFoc: { value: 100 }, uAsp: { value: 0 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uPx: { value: 0.001 }, uAt: { value: null }, uNz: { value: null }, uFr: { value: -1 }, uIgn: { value: 0 } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const VS = `precision highp float; precision highp sampler2D; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; vec4 pj(vec3 w) { return projectionMatrix * viewMatrix * vec4(w, 1.); }
bool off(vec3 w, float r) { vec4 c = pj(w); return c.w < -r || abs(c.x) > c.w + r * projectionMatrix[0][0] || abs(c.y) > c.w + r * projectionMatrix[1][1]; }
#define HIDE { gl_Position = vec4(2., 2., 2., 1.); return; }
`;
  const NOISE = `uniform highp float uT; uniform float uS, uLight, uBeat, uWarm, uDay, uLet, uPx, uFoc, uAsp; uniform vec4 uG, uR; uniform vec3 uCam, uSun;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uniform highp sampler2D uNz;   // soft noise, painted once
float vn(vec2 p) { return textureLod(uNz, p / 64., 0.).r; }
float fb(vec2 p) { return textureLod(uNz, p / 64., 0.).g; }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .56, .11), ROSE = vec3(1., .20, .40);
vec3 side(float x) { return mix(GOLD, ROSE, smoothstep(-2.5, 2.5, x)); }
// the globe laid flat, to paint on: true in front, and never torn where the eye can go
vec2 fl(vec3 d) { return d.xy / (1.25 + d.z) * 26.; }
float hrt(vec2 p) { p.x = abs(p.x); if (p.y + p.x > 1.) return length(p - vec2(.25, .75)) - .353553; vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y); }
// how far a place is from the shore of the heart, in the sea
float shore(vec3 d) { float f = hrt((d.xy * ${F(R0)} - vec2(0., ${F(HV)})) / ${F(HK)}) * ${F(HK)}; return d.z < 0. ? max(f, 3. - 9. * d.z) : f; }
// when waking comes to a place: it goes out from the two, over the globe
float wk(vec3 d, float r) { return ${F(T_WARM)} + acos(clamp(dot(d, vec3(${MD.map(v => F(v)).join(",")})), -1., 1.)) * 2.3 + .7 * r; }
float cloud(vec3 d) { float a = uT * .012; d.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * d.xz; vec2 p = fl(d) * 1.0; p += 1.6 * vec2(vn(p * .5), vn(p * .5 + 19.)); return smoothstep(.52, .76, fb(p) + .16 * (fb(p * 3.7 + 7.) - .5)); }
float cg(vec3 d) { return sm5((uS - wk(d, .5) - 1.6) / 2.5); }   // whether there are clouds yet
float clear(vec3 d) { return smoothstep(.2, 3.4, shore(d) + 1.6 * (vn(fl(d) * .8) - .5)); }
float dimL(vec3 w) { return 1.; }
// the air: blue at the rim of the globe, once there is any
vec4 airF(vec3 w) { vec3 d = normalize(w), V = normalize(uCam - w); float r = pow(1. - clamp(dot(d, V), 0., 1.), 2.6), l = smoothstep(-.25, .5, dot(d, uSun)); return vec4(mix(vec3(.03, .06, .16), vec3(.24, .48, .95), l), r * .72 * uWarm * smoothstep(8., 40., length(uCam - w))); }
vec3 mist(vec3 c, vec3 w) { vec4 a = airF(w); return mix(c, a.rgb, a.a) * dimL(w); }
// light on a thing that is at w and looks to n; d: which way is up there
vec3 lit(vec3 w, vec3 n, vec3 d) { float up = smoothstep(-.12, .30, dot(d, uSun)); vec3 c = mix(vec3(.022, .027, .048), vec3(.085, .115, .19), uDay) * (.65 + .35 * dot(n, d)); c += mix(vec3(.95, .95, 1.), vec3(1., .90, .74), uWarm) * max(dot(n, uSun), 0.) * up * mix(.85, .82, uDay);
  vec3 a = uG.xyz - w, b = uR.xyz - w; float la = dot(a, a), lb = dot(b, b); c += GOLD * uG.w * (.2 + .8 * max(dot(a, n), 0.) / sqrt(la + .01)) * .95 / (1. + la * .085) + ROSE * uR.w * (.2 + .8 * max(dot(b, n), 0.) / sqrt(lb + .01)) * .95 / (1. + lb * .085); return c; }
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

  { const R = stage.renderer, old = R.getRenderTarget(); R.setScissorTest(false); R.setRenderTarget(nzPic); R.render(nzScene, new THREE.Camera()); U.uNz.value = nzPic.texture; R.setRenderTarget(old); }

  // ----- the globe: how high it is while it is dead (craters), and when it lives (the heart, islands, the bottom of the sea)
  const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k); return mix(mix(mix(h3(i, j, k), h3(i + 1, j, k), u), mix(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), mix(mix(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), mix(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
  const f3 = (d, s, o, n) => { let a = 0.5, r = 0; for (let i = 0; i < n; i++) { r += a * n3(d[0] * s + o, d[1] * s + o * 2, d[2] * s + o * 3); s *= 2.03; a *= 0.5; } return r / (1 - Math.pow(0.5, n)); };
  const hrt = (x, y) => { x = Math.abs(x); if (x + y > 1) return Math.hypot(x - 0.25, y - 0.75) - 0.353553; const k = 0.5 * Math.max(x + y, 0); return Math.sqrt(Math.min(x * x + (y - 1) * (y - 1), (x - k) * (x - k) + (y - k) * (y - k))) * Math.sign(x - y); };
  const shoreJ = d => { const f = hrt(d[0] * R0 / HK, (d[1] * R0 - HV) / HK) * HK; return d[2] < 0 ? Math.max(f, 3 - 9 * d[2]) : f; };
  const landH = d => { const s = shoreJ(d), a = -s + 0.5 * (f3(d, 5, 3, 2) - 0.5), n = f3(d, 6, 9, 3); let h = a > 0 ? 0.05 + 0.30 * sm(a / 1.6) + 0.55 * sm((a - 0.8) / 3) * n : Math.max(-0.9, a * 0.30); if (s > 1.2) { const m = f3(d, 2.7, 41, 4), i = (m - 0.565 - 0.10 * (1 - sm((s - 1.2) / 2.6))) * 5; h = Math.max(h, i > 0 ? 0.05 + 0.5 * Math.min(i, 0.5) + 2.8 * Math.pow(Math.max(0, i - 0.22), 1.35) * (0.45 + n) : i * 0.9); } return Math.max(h, -0.9); };
  const CR = []; for (let i = 0; i < 130; i++) CR.push([unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.42]), 0.05 + 0.22 * Math.pow(rnd(), 2.4)]); CR.push([unit([0.10, -0.10, 0.95]), 0.17], [unit([-0.42, 0.40, 0.8]), 0.24], [unit([0.55, 0.32, 0.75]), 0.18]);
  const deadH = d => { let h = 0.55 * (f3(d, 3.2, 5, 4) - 0.5) + 0.10 * (f3(d, 14, 7, 2) - 0.5); for (const [c, r] of CR) { const q = d[0] * c[0] + d[1] * c[1] + d[2] * c[2]; if (q < 1 - r * r * 1.6) continue; const x = Math.sqrt(Math.max(0, 2 - 2 * q)) / r; h += r * 4.6 * (x < 1 ? Math.max(-0.40, (x * x - 1) * 0.72 + 0.24) : 0.24 * Math.max(0, 1 - (x - 1) / 0.6) ** 2); } return h * (1 - 0.8 * Math.max(0, 1 - Math.hypot(d[0] - MD[0], d[1] - MD[1], d[2] - MD[2]) / 0.16)); };
  const GF = [], GN = 104, SN = 6 * (GN + 1) * (GN + 1), PD = new Float32Array(SN * 3), PH = new Float32Array(SN * 2), NL = new Float32Array(SN * 3), ND = new Float32Array(SN * 3), TILES = [];
  { const FACE = [[[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0]], [[0, -1, 0], [1, 0, 0]]];
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    FACE.forEach(([n, r], fi) => { const u = crs(n, r), B = fi * (GN + 1) * (GN + 1), W = GN + 3, D = [], HL = new Float32Array(W * W), HD = new Float32Array(W * W); // one row more on every side, so that no seam shows
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = Math.tan((2 * (i - 1) / GN - 1) * 0.785398), b = Math.tan((2 * (j - 1) / GN - 1) * 0.785398), d = unit([0, 1, 2].map(k => n[k] + r[k] * a + u[k] * b)); D.push(d); HL[j * W + i] = landH(d); HD[j * W + i] = deadH(d); }
      GF.push([n, r, u, HL, W]); const nor = (H, q, out, o) => { const p = k => D[k].map(e => e * (R0 + H[k])), a = p(q - 1), b = p(q + 1), c = p(q - W), e = p(q + W), m = unit(crs([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [e[0] - c[0], e[1] - c[1], e[2] - c[2]])), s = m[0] * D[q][0] + m[1] * D[q][1] + m[2] * D[q][2] < 0 ? -1 : 1; out[o] = m[0] * s; out[o + 1] = m[1] * s; out[o + 2] = m[2] * s; };
      for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const k = B + j * (GN + 1) + i, q = (j + 1) * W + i + 1; PD.set(D[q], k * 3); PH[k * 2] = HL[q]; PH[k * 2 + 1] = HD[q]; nor(HL, q, NL, k * 3); nor(HD, q, ND, k * 3); }
      const TT = 52; for (let tj = 0; tj < GN / TT; tj++) for (let ti = 0; ti < GN / TT; ti++) { const I = []; for (let j = tj * TT; j < tj * TT + TT; j++) for (let i = ti * TT; i < ti * TT + TT; i++) { const k = B + j * (GN + 1) + i; I.push(k, k + 1, k + GN + 2, k, k + GN + 2, k + GN + 1); } const m = B + (tj * TT + TT / 2) * (GN + 1) + ti * TT + TT / 2; TILES.push({ I, d: [PD[m * 3], PD[m * 3 + 1], PD[m * 3 + 2]], ms: [] }); } }); }
  // the height at a place of the living globe, read from the net
  const hAt = d => { let k = 0, m = -1; GF.forEach((f, i) => { const q = d[0] * f[0][0] + d[1] * f[0][1] + d[2] * f[0][2]; if (q > m) { m = q; k = i; } }); const [, r, u, H, W] = GF[k], c = e => 1 + GN * (Math.atan((d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / m) / 0.785398 + 1) / 2, x = c(r), y = c(u), i = Math.min(W - 2, Math.floor(x)), j = Math.min(W - 2, Math.floor(y)), a = x - i, b = y - j; return mix(mix(H[j * W + i], H[j * W + i + 1], a), mix(H[(j + 1) * W + i], H[(j + 1) * W + i + 1], a), b); };
  const aP = new THREE.BufferAttribute(PD, 3), aH = new THREE.BufferAttribute(PH, 2), aL = new THREE.BufferAttribute(NL, 3), aD = new THREE.BufferAttribute(ND, 3);
  const globe = (vs, fs, opt) => { const first = mesh(geoOf([["position", aP, 3], ["aH", aH, 2], ["aL", aL, 3], ["aD", aD, 3]], TILES[0].I), vs, fs, opt); root.remove(first); TILES.forEach(t => { const g = geoOf([["position", aP, 3], ["aH", aH, 2], ["aL", aL, 3], ["aD", aD, 3]]); if (!t.ib) t.ib = new THREE.BufferAttribute(new Uint32Array(t.I), 1); g.setIndex(t.ib); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...t.d.map(e => e * R0)), 9.5); const m = new THREE.Mesh(g, first.material); m.renderOrder = opt.order; root.add(m); t.ms.push(m); }); return first.material; };
  globe(`in vec3 position; in vec2 aH; in vec3 aL; in vec3 aD; ${NOISE}out vec3 vD; out vec3 vN; out vec2 vH; out vec3 vW; void main() { float g = sm5((uS - wk(position, .5)) / 1.6); vD = position; vN = mix(aD, aL, g); vH = aH; vW = position * (${F(R0)} + mix(aH.y, aH.x, g)); gl_Position = pj(vW); }`,
    `in vec3 vD; in vec3 vN; in vec2 vH; in vec3 vW; void main() { vec3 d = normalize(vD); { float s = sm5((uS - wk(d, .5) - .5) / 2.0); if (s > .02 && length(vW) < ${F(R0 - 0.06)} - .95 * (1. - s)) { o = vec4(0., .02, .04, 1.); return; } } // under the sea: nobody sees it
  vec2 p = fl(d); float D = length(uCam - vW), nr = smoothstep(90., 25., D), n1 = vn(p * 3.), n2 = fb(p * 1.4), n3 = vn(p * 11.), g = sm5((uS - wk(d, n2)) / 1.4); vec3 t = normalize(cross(vec3(0., 1., 0.), d)), b = cross(d, t); vec2 dn = vec2(vn(p * 5.) - vn(p * 5. + vec2(.35, 0.)), vn(p * 5. + 9.) - vn(p * 5. + vec2(9., 9.35))) + .6 * nr * vec2(vn(p * 14.) - vn(p * 14. + vec2(.4, 0.)), vn(p * 14.) - vn(p * 14. + vec2(0., .4))); vec3 n = normalize(vN + (t * dn.x + b * dn.y) * mix(.38, .40, g)); float st = dot(normalize(vN), d);
  vec3 dust = mix(vec3(.105, .100, .118), vec3(.300, .285, .300), n2 * .75 + .3 * (n3 - .3)) * (.50 + .85 * smoothstep(-.7, .45, vH.y)); dust = mix(dust, vec3(.38, .37, .39), smoothstep(.55, .75, n1) * .25);
  float h = vH.x + .10 * (n1 - .5); vec3 gs = mix(vec3(.028, .085, .012), vec3(.125, .215, .035), n2 * .8 + .3 * (n3 - .3)), sand = mix(vec3(.62, .50, .32), vec3(.80, .70, .50), n3), rock = mix(vec3(.13, .12, .115), vec3(.28, .26, .24), n1); vec3 c = mix(sand, gs, smoothstep(.085, .20, h)); c = mix(c, rock, smoothstep(.93, .80, st + .1 * (n1 - .5)) * smoothstep(.2, .4, h)); c = mix(c, vec3(.82, .87, .95), smoothstep(.92, 1.15, h + .25 * (n1 - .5)) * smoothstep(.62, .8, st)); c = mix(c, vec3(.035, .11, .13), smoothstep(.0, -.3, h));
  // petals under the trees
  float hd = -shore(d); vec2 q = p * 5., qi = floor(q); float r = h21(qi); c = mix(c, side(d.x * 14. + (r - .5) * 3.) * .72, step(r, .62) * smoothstep(.38, .16, length(fract(q) - .5 - .24 * vec2(cos(r * 90.), sin(r * 90.)))) * smoothstep(.9, 2.2, hd) * .8); c = mix(dust, c, g);
  vec3 l = lit(vW, n, d); vec3 k = c * l; float cs = cg(d); if (cs > .01) cs *= cloud(normalize(d + uSun * .10)) * clear(d); k *= 1. - .5 * cs * step(0., d.z + .4);
  float fw = (uS - wk(d, n2)) / 1.4; k += side(d.x * 9.) * exp(-pow((fw - .2) * 5., 2.)) * .30; k += side(d.x * 12.) * uBeat * .05 * smoothstep(0., 1.5, hd); o = vec4(mist(k, vW) * uLight, 1.); }`, { order: 1 });

  // ----- the seas: they rise behind the green as it runs over the globe
  globe(`in vec3 position; in vec2 aH; in vec3 aL; in vec3 aD; ${NOISE}out vec3 vD; out vec3 vW; out float vH; void main() { float g = sm5((uS - wk(position, .5) - .5) / 2.0); if (g <= .01) HIDE vD = position; vH = aH.x; vW = position * (${F(R0)} - .95 * (1. - g)); gl_Position = pj(vW); }`,
    `in vec3 vD; in vec3 vW; in float vH; void main() { vec3 d = normalize(vD); vec2 p = fl(d); vec3 V = normalize(uCam - vW), t = normalize(cross(vec3(0., 1., 0.), d)), b = cross(d, t); vec2 g = vec2(vn(p * 2.6 + uT * vec2(.25, .2)) - .5, vn(p * 2.6 + 23. - uT * vec2(.2, .28)) - .5) * .16 + vec2(vn(p * 9. + uT * .6) - .5, vn(p * 9. + 31. - uT * .6) - .5) * .12; vec3 n = normalize(d + t * g.x + b * g.y);
  float dp = -vH; vec3 c = mix(vec3(.16, .62, .56), vec3(.020, .27, .40), smoothstep(.0, .34, dp)); c = mix(c, vec3(.006, .065, .180), smoothstep(.22, .85, dp + .25 * (fb(p * .6) - .5))); vec3 l = lit(vW, d, d); vec3 k = c * l * 1.15; vec3 h = normalize(uSun + V); float up = smoothstep(-.05, .25, dot(d, uSun)); k += vec3(1., .88, .68) * (pow(max(dot(n, h), 0.), 130.) * .9 + pow(max(dot(n, h), 0.), 14.) * .07) * up * uDay; for (int i = 0; i < 2; i++) { vec4 L = i == 0 ? uG : uR; vec3 hh = normalize(normalize(L.xyz - vW) + V); k += (i == 0 ? GOLD : ROSE) * L.w * pow(max(dot(n, hh), 0.), 60.) * .25; }
  // the sea takes a little of their colours beside the heart; foam comes and goes on every shore
  float hd = shore(d); k += side(d.x * 12.) * exp(-max(hd, 0.) * .9) * .10 * uWarm * (1. + uBeat) * up; float fo = smoothstep(.13, .02, abs(dp - .045 - .035 * sin(uT * .9 + vn(p * 2.) * 9.)) * 1.6) * (.35 + .8 * vn(p * 8.)); k = mix(k, vec3(.85, .93, .95) * l, fo * .55); float cs = cg(d); if (cs > .01) k *= 1. - .45 * cs * cloud(normalize(d + uSun * .10)) * clear(d); o = vec4(mist(k, vW) * uLight, 1.); }`, { order: 2 });

  // ----- trees. In the heart: crowns of blossom, each of some sprays, on a stem. On the islands firs, solid ones
  const up3 = d => { const t = unit(Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [1, 0, 0]); return [t, [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]]; };
  { const A = [], B = [], N = [], S = [], C = [], Cb = []; const T = []; for (let i = 0; i < 40000 && T.length < 620; i++) { const x = (rnd() - 0.5) * 25, y = -11 + 22 * rnd(), z2 = R0 * R0 - x * x - y * y; if (z2 < 0) continue; const d = unit([x, y, Math.sqrt(z2)]), s = shoreJ(d); if (s > -0.55) continue; if (Math.hypot(x, y - MY) < 2.3 || Math.abs(x + 0.55 * Math.sin(y * 0.9)) < 0.34) continue; if (Math.sin(x * 1.1 + 2) * Math.sin(y * 0.9 + 1) > 0.62) continue; let ok = true; for (const q of T) if (Math.hypot(q[0] - x, q[1] - y, q[2] - Math.sqrt(z2)) < 0.70) { ok = false; break; } if (ok) T.push([x, y, Math.sqrt(z2), d, s]); }
    T.forEach(q => { const d = q[3], h = hAt(d), H = 0.75 + 0.75 * rnd(), k = rnd(), g = rnd() < 0.13 ? 1 : 0, [t, b] = up3(d); S.push(...d.map(e => e * (R0 + h - 0.05)), H, k); for (let j = 0; j < 6; j++) { const a = j * 1.05 + k * 6, r = j === 5 ? 0 : 0.30 + 0.12 * rnd(), u = j === 5 ? H + 0.34 : H + 0.22 * (rnd() - 0.4); A.push(...[0, 1, 2].map(e => d[e] * (R0 + h + u) + (t[e] * Math.cos(a) + b[e] * Math.sin(a)) * r), k); const n = unit([0, 1, 2].map(e => d[e] * (j === 5 ? 1.2 : 0.5) + (t[e] * Math.cos(a) + b[e] * Math.sin(a)) * (j === 5 ? 0 : 0.8))); B.push(g ? 2.2 : 1, 0.29 + 0.13 * rnd(), rnd() * 6.28, rnd()); N.push(...n); } });
    // small flowers in the grass, and on the islands
    for (let i = 0; i < 30000 && A.length < 4 * 7600; i++) { const d = unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), h = hAt(d); if (h < 0.17 || h > 0.75) continue; const s = shoreJ(d); if (s > 0 && rnd() > 0.35) continue; const w = 0.13 + 0.14 * rnd(); A.push(...d.map(e => e * (R0 + h + w * 0.5)), rnd()); B.push(rnd() < 0.7 ? 1 : 5, w, rnd() * 0.6 - 0.3, rnd()); N.push(...d); }
    const O = [...Array(A.length / 4).keys()].sort((p, q) => A[q * 4 + 2] - A[p * 4 + 2]), pick = (Q, n) => O.flatMap(o => Q.slice(o * n, o * n + n)); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", pick(A, 4), 4], ["aB", pick(B, 4), 4], ["aN", pick(N, 3), 3]], O.length);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; in vec3 aN; ${NOISE}out vec2 vP; flat out float vI; out float vL; flat out vec3 vC; flat out vec3 vG; flat out vec4 vF; void main() { vec3 d = normalize(aA.xyz); float e = sm5((uS - wk(d, .5 + aA.w) - .15) / 1.3); vec3 f = normalize(uCam - aA.xyz); if (e <= .01 || dot(d, f) < -.25 || off(aA.xyz, 1.) || dot(uCam - aA.xyz, uCam - aA.xyz) < 100.) HIDE vec3 c = mix(d * ${F(R0 + 0.2)}, aA.xyz, e) + .03 * sin(uT * 1.2 + aA.w * 30.) * vec3(1., .4, 0.); vec3 r = normalize(cross(viewMatrix[1].xyz * 0. + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), f)), u = cross(f, r); float a = aB.z, s = aB.y * e; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; vP = position.xy * .5 + .5; vI = floor(aB.x); vec3 w = c + (r * q.x + u * q.y) * s * 1.25 + f * .15; vL = log2(max(uPx * length(uCam - c) * 512. / (aB.y * 2.5), 1.)); gl_Position = pj(w);
  float x = c.x + (aB.w - .5) * 1.8; vec3 k = mix(mix(vec3(1., .52, .03), vec3(1., .80, .16), aB.w), mix(vec3(.90, .10, .30), vec3(1., .44, .62), aB.w), smoothstep(-.7, .7, x)); if (fract(aA.w * 7.) > .90) k = mix(k, vec3(1., .92, .86), .7); vec3 l = lit(c, normalize(aN + d * .3), d) * (aB.y > .28 ? .34 + .80 * smoothstep(.45, 1., dot(aN, d)) : .8); float dm = dimL(c) * uLight; vC = (mix(k, k * k, .55) * l * 1.12 + k * (.03 + .12 * uBeat) * uWarm) * dm; vG = mix(vec3(.035, .115, .018), vec3(.130, .260, .045), aB.w) * l * dm; vF = airF(c); vF.rgb *= dm; }`,
      `in vec2 vP; flat in float vI; in float vL; flat in vec3 vC; flat in vec3 vG; flat in vec4 vF; ${SPR}void main() { vec4 t = spr4(vI, vP); if (t.a * (1. + .25 * vL) < .42) discard; vec3 c = mix(mix(vC, vec3(dot(vC, vec3(.45))) + vC * .2, .7 * t.b * step(t.g, .5)), vG, t.g) * (.36 + .80 * t.r * t.r); o = vec4(mix(c, vF.rgb, vF.a), 1.); }`, { order: 0 });
    // stems and firs: rings of a few corners, set up on the globe
    const cone = (P, sd) => { const V = [], I = []; P.forEach(([r, y], j) => { for (let i = 0; i < sd; i++) { const a = i / sd * 6.2832; V.push(Math.cos(a) * r, y, Math.sin(a) * r); if (j < P.length - 1) { const k = j * sd + i, m = j * sd + (i + 1) % sd; I.push(k, m, m + sd, k, m + sd, k + sd); } } }); return geoOf([["position", V, 3]], I, true); };
    for (let i = 0; i < 60000 && C.length < 4 * 620; i++) { const d = unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), h = hAt(d); if (h < 0.18 || h > 0.95 || shoreJ(d) < 0.5) continue; C.push(...d.map(e => e * (R0 + h - 0.06)), 0.55 + 0.65 * rnd()); Cb.push(rnd()); }
    const solid = (g, a, b, n, kind) => { inst(g, [["aA", a, 4], ["aK", b, 1]], n); mesh(g, `in vec3 position; in vec4 aA; in float aK; ${NOISE}out vec3 vW; out vec3 vN; out vec3 vD; flat out float vK; void main() { vec3 d = normalize(aA.xyz); float e = sm5((uS - wk(d, .4 + aK)) / 1.2); if (e <= .01 || dot(d, uCam - aA.xyz) < -3.) HIDE vec3 t = normalize(cross(vec3(.02, 1., .01), d)), b = cross(d, t); float s = aA.w * e; vec3 q = position; vN = normalize(t * q.x + b * q.z + d * (.35 * length(q.xz) + .06)); vW = aA.xyz + (t * q.x + b * q.z) * s * ${kind ? "1." : ".055"} + d * q.y * s; vD = d; vK = aK; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec3 vD; flat in float vK; void main() { vec3 c = ${kind ? "mix(vec3(.030, .105, .040), vec3(.085, .185, .050), vK)" : "vec3(.12, .075, .05)"}; o = vec4(mist(c * lit(vW, normalize(vN), vD) * 1.25, vW) * uLight, 1.); }`, { order: 0 }); };
    const Sa = [], Sb = []; for (let i = 0; i < S.length; i += 5) { Sa.push(S[i], S[i + 1], S[i + 2], S[i + 3]); Sb.push(S[i + 4]); } solid(cone([[1.3, 0], [0.8, 0.3], [0.6, 1.05]], 5), Sa, Sb, Sb.length, 0); solid(cone([[0.08, 0], [0.42, 0.14], [0.20, 0.46], [0.32, 0.44], [0.13, 0.76], [0.22, 0.74], [0, 1.15]], 7), C, Cb, Cb.length, 1); }

  // ----- the clouds, a skin of their own a little over the globe; none stand over the heart. The air round it all
  { const g = new THREE.SphereGeometry(R0 + 1.25, 72, 48); mesh(g, `in vec3 position; ${NOISE}out vec3 vD; void main() { if (uS < ${F(T_WARM + 1.6)}) HIDE vD = position; gl_Position = pj(position); }`, `in vec3 vD; void main() { vec3 d = normalize(vD), V = normalize(uCam - vD); if (dot(d, V) < 0.) discard; float c = cg(d); if (c < .01) discard; c *= clear(d); if (c < .01) discard; c *= cloud(d); if (c < .01) discard; float s = cloud(normalize(d + uSun * .06)); vec3 l = lit(vD, d, d); vec3 k = mix(vec3(.80, .84, .92), side(d.x * 6.) * .6 + vec3(.42), .28) * l * (1.05 - .55 * s * .8) + vec3(.10, .12, .16) * uDay * smoothstep(-.2, .3, dot(d, uSun)); vec4 a = airF(vD); k = mix(k, a.rgb, a.a * .7); float al = c * .92 * smoothstep(0., .18, dot(d, V)); o = vec4(k * al * uLight, al); }`, { blend: 1, order: 4 });
    mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; ${NOISE}out vec3 vW; void main() { if (uWarm < .01 && uS < 1.) { } vec3 f = normalize(uCam), r = normalize(cross(vec3(0., 1., 0.), f)); vW = (r * position.x + cross(f, r) * position.y) * ${F(R0 * 1.7)}; gl_Position = pj(vW); }`, `in vec3 vW; void main() { vec3 v = normalize(vW - uCam); float t = -dot(uCam, v); vec3 q = uCam + v * t; float b = length(q) - ${F(R0)}; if (b < -1.) discard; vec3 d = normalize(q); float l = smoothstep(-.55, .75, dot(d, uSun)); float a = exp(-max(b, 0.) / 1.15) * .85 + exp(-max(b, 0.) / 3.6) * .22; a *= smoothstep(${F(R0 * 0.7)}, 3.5, b); vec3 c = mix(vec3(.16, .38, 1.), mix(vec3(.55, .75, 1.), side(d.x * 5.), .45), exp(-max(b, 0.) / .5) * .5) * a * uWarm * (.10 + l) * (1. + .3 * uBeat); c += vec3(.5, .55, .7) * exp(-max(b, 0.) / .22) * .10 * (1. - uWarm) * l; o = vec4(c * uLight, 0.); }`, { blend: 1, order: 3 }); }

  // ----- the sky: stars without number, and dust among them that takes the two colours when the world wakes
  root.userData.sky = mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; out vec3 vD; void main() { vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, .99999, 1.); }`, `in vec3 vD; uniform float uFr;
float tri(vec3 d, float s) { vec3 w = pow(abs(d), vec3(5.)); w /= w.x + w.y + w.z; return fb(d.yz * s + 3.) * w.x + fb(d.xz * s + 17.) * w.y + fb(d.xy * s + 31.) * w.z; }
vec3 stars(vec3 d, float K, float th, float sz) { vec3 a = abs(d); vec2 p; float f; if (a.z >= a.x && a.z >= a.y) { p = d.xy / d.z; f = d.z > 0. ? 1. : 2.; } else if (a.x >= a.y) { p = d.yz / d.x; f = d.x > 0. ? 3. : 4.; } else { p = d.xz / d.y; f = d.y > 0. ? 5. : 6.; } p = p * K + f * 57.; vec2 id = floor(p); float r = h21(id); if (r < th) return vec3(0.); vec2 q = fract(p) - .5 - .32 * vec2(sin(r * 6000.), cos(r * 8000.)); float b = fract(r * 5100.); return mix(vec3(1., .80, .62), vec3(.70, .84, 1.), fract(r * 9100.)) * smoothstep(sz, 0., length(q)) * (.25 + 1.3 * b * b * b) * (.8 + .2 * sin(uT * (1. + 2. * b) + r * 900.)); }
void main() { vec3 d = normalize(vD); float band = exp(-pow((d.y * .82 - d.x * .50 + .10) * 2.7, 2.)); float a = tri(d, 9.), b = tri(d * 1.0 + .21, 21.), dk = smoothstep(.42, .70, tri(d + .4, 15.)); vec3 c = vec3(.0035, .0050, .0140); float m = smoothstep(.46, .95, a * .70 + b * .42 + .20 * band); vec3 nb = mix(vec3(.012, .017, .050), mix(side((d.x * 1.0 + (a - .5) * .5) * 11.) * vec3(.085, .075, .085), vec3(.018, .028, .085), .40), .35 + .65 * uDay); c += nb * m * (.35 + 1.2 * band) * (1. - .75 * dk * band) * (.7 + .5 * uDay) * (1. - .45 * smoothstep(-.35, .6, uFr)); c += vec3(.050, .054, .080) * band * band * smoothstep(.45, .75, b) * (1. - .8 * dk) * .5; c += stars(d, 46., .90, .13) * 1.2 + stars(d, 110., .84, .22) * (.5 + .9 * band) + stars(d, 14., .955, .055) * 2.2; o = vec4(c * uLight, 1.); }`, { order: 6 });

  // ----- two moons, stones that drift where he passes
  { const ico = (n, k) => { const g = new THREE.IcosahedronGeometry(1, n), p = g.attributes.position, V = []; for (let i = 0; i < p.count; i++) { const d = unit([p.getX(i), p.getY(i), p.getZ(i)]), r = 1 + k * (f3(d, 1.7, 23, 3) - 0.5) * 2; V.push(d[0] * r, d[1] * r, d[2] * r); } const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.BufferAttribute(new Float32Array(V), 3)); const E = 0.02, N = []; for (let i = 0; i < V.length; i += 3) { const d = unit([V[i], V[i + 1], V[i + 2]]), [t, b] = up3(d), H = q => 1 + k * (f3(q, 1.7, 23, 3) - 0.5) * 2, h = H(d), ht = (H(unit(d.map((e, j) => e + t[j] * E))) - h) / E, hb = (H(unit(d.map((e, j) => e + b[j] * E))) - h) / E; N.push(...unit(d.map((e, j) => e - (t[j] * ht + b[j] * hb) / h))); } o.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N), 3)); return o; };
    const st = ico(4, 0.62), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", st.attributes.position); g.setAttribute("normal", st.attributes.normal); const A = [], B = []; for (let i = 0; i < 150; i++) { const e = 0.02 + 0.66 * (i + rnd()) / 150, w = wayP(e), a = rnd() * 6.283, r = 7 + 36 * Math.pow(rnd(), 1.3), s = Math.min(r * 0.34, 0.25 + 2.6 * Math.pow(rnd(), 3)); A.push(w[0] + Math.cos(a) * r, w[1] + Math.sin(a) * r * 1.4, w[2] + (rnd() - 0.5) * 30, s); B.push(rnd(), rnd(), rnd()); } for (let i = 0; i < 150; i++) { const a = rnd() * 6.283, r = 0.05 + 0.62 * Math.sqrt(rnd()), d = unit([MD[0] + Math.cos(a) * r, MD[1] + Math.sin(a) * r, MD[2]]); if (Math.hypot(Math.cos(a) * r, Math.sin(a) * r) < 0.13) continue; A.push(...d.map(e => e * (R0 + deadH(d) + 0.02)), 0.07 + 0.38 * Math.pow(rnd(), 3)); B.push(rnd(), -rnd() - 0.01, rnd()); } inst(g, [["aA", A, 4], ["aB", B, 3]], A.length / 4);
    mesh(g, `in vec3 position; in vec3 normal; in vec4 aA; in vec3 aB; ${NOISE}out vec3 vW; out vec3 vN; out vec3 vQ; void main() { vec3 vz = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); if (dot(uCam - aA.xyz, vz) < uFoc * .32 || off(aA.xyz, aA.w * 1.6) || (aB.y >= 0. && uS > ${F(T_MEET)})) HIDE float gz = aB.y >= 0. ? 1. : 1. - sm5((uS - wk(normalize(aA.xyz), .3)) / 1.2); if (gz < .01) HIDE vec3 ax = normalize(aB - .5); float a = (aB.y >= 0. ? uT * (.15 + .3 * aB.x) : 0.) + aB.y * 6.28, c = cos(a), s = sin(a); vec3 q = position * vec3(1., .75 + .4 * aB.z, .85), n = normal; vQ = q * 2. + aB * 9.; q = q * c + cross(ax, q) * s + ax * dot(ax, q) * (1. - c); n = n * c + cross(ax, n) * s + ax * dot(ax, n) * (1. - c); vW = aA.xyz + q * aA.w * gz; vN = n; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec3 vQ; void main() { vec3 n = normalize(vN); float a = fb(vQ.xy * 1.5 + vQ.z), b = vn(vQ.yz * 5.); n = normalize(n + (vec3(vn(vQ.xy * 3.), vn(vQ.yz * 3.), vn(vQ.zx * 3.)) - .5) * .7); vec3 c = mix(vec3(.10, .09, .10), vec3(.32, .28, .26), a * .8 + .3 * (b - .4)); vec3 l = vec3(.020, .026, .050) + vec3(.95, .93, 1.) * max(dot(n, uSun), 0.) * .8; vec3 q = uG.xyz - vW; float d2 = dot(q, q); l += GOLD * uG.w * max(dot(q, n), 0.) / sqrt(d2 + .01) * 9. / (1. + d2 * .06); o = vec4(c * l * uLight, 1.); }`);
    const mo = ico(5, 0.05), h = new THREE.InstancedBufferGeometry(); h.setAttribute("position", mo.attributes.position); h.setAttribute("normal", mo.attributes.normal); inst(h, [["aI", [0, 1], 1]], 2);
    mesh(h, `in vec3 position; in vec3 normal; in float aI; ${NOISE}out vec3 vW; out vec3 vN; out vec3 vQ; flat out float vI; void main() { float a = uT * .05 + aI * 3.1416, s = aI < .5 ? 2.0 : 1.7; vec3 c = mix(vec3(aI < .5 ? -8.6 : 8.4, aI < .5 ? 23. : -23.5, 3.), vec3(aI < .5 ? -27. : 27., aI < .5 ? 9.5 : -8., 3.), uAsp) + vec3(sin(a) * 1.2, cos(a * 1.3) * .8, 0.); vW = c + position * s; vN = normal; vQ = position; vI = aI; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec3 vQ; flat in float vI; void main() { vec3 n = normalize(vN); vec2 p = fl(normalize(vQ)) * .32 + vI * 20.; float a = fb(p * 1.2), cr = 0.; for (int i = 0; i < 2; i++) { vec2 q = p * (i == 0 ? .8 : 1.9), id = floor(q); float r = h21(id + 7.), l = length(fract(q) - .5) / (.18 + .22 * r); cr += (smoothstep(1.15, .95, l) - 1.35 * smoothstep(.95, .75, l)) * step(.45, r); } vec3 c = mix(vec3(.16), vec3(.42), a) * (1. + .30 * cr); c = mix(c, (vI < .5 ? vec3(1., .66, .22) : vec3(1., .40, .54)) * (.50 + .62 * a) * (1. + .25 * cr), sm5((uS - ${F(T_WARM + 2.4)}) / 2.5)); vec3 l = vec3(.03, .035, .06) + vec3(1., .94, .84) * max(dot(n, uSun), 0.); vec3 V = normalize(uCam - vW); o = vec4((c * l + (vI < .5 ? GOLD : ROSE) * pow(1. - max(dot(n, V), 0.), 3.) * .35 * uWarm) * uLight, 1.); }`); }

  // ----- white birds that go round the world, in small flocks
  { const P = [0, 0, 0.5, 0.95, 0.10, -0.25, 0, 0, -0.22, 0, 0, 0.5, 0, 0, -0.22, -0.95, 0.10, -0.25, 0, 0, -0.2, 0.16, 0, -0.55, -0.16, 0, -0.55], A = []; for (let f = 0; f < 4; f++) for (let i = 0; i < 7; i++) A.push(f, i, rnd(), rnd()); const g = geoOf([["position", P, 3]], null, true); inst(g, [["aA", A, 4]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out float vS; out vec3 vW; void main() { float e = sm5((uS - ${F(T_WARM + 4)} - aA.x * .5) / 2.); if (e <= 0.) HIDE float k = floor((aA.y + 1.) / 2.), sd = mod(aA.y, 2.) < .5 ? -1. : 1., a = uT * .11 + aA.x * 1.9 - k * .045, tl = aA.x * .9 + .5; vec3 ax = normalize(vec3(.75 * sin(tl * 2.1), 1., .5 * cos(tl * 1.7))), u = normalize(cross(ax, vec3(0., 0., 1.))), v = cross(ax, u); vec3 d = normalize(u * cos(a) + v * sin(a) + ax * (sd * k * .032 + .30 * sin(aA.x * 3.))), f = normalize(cross(ax, d)), r = cross(d, f); float fl = .55 * sin(uT * (6. + aA.z) + aA.w * 6.); vec3 p = position * .46 * e; vW = d * (${F(R0 + 2.1)} + .15 * aA.z) + r * p.x * cos(fl) + d * (abs(p.x) * sin(fl) + p.y) + f * p.z; vS = .85 + .25 * sin(fl); gl_Position = pj(vW); }`, `in float vS; in vec3 vW; void main() { vec3 d = normalize(vW); o = vec4(vec3(1., .96, .90) * vS * (.12 + .95 * smoothstep(-.15, .4, dot(d, uSun))) * uLight, 1.); }`, { order: 3 }); }

  // ----- the two: a bright heart of light in a round glow
  { const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy * 7.; vI = aI; vA = q.w; gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); if (uS > 6.3) gl_Position.z = -.98 * gl_Position.w; }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .6 * uWarm) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uWarm); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

  // ----- the great heart: the whole sky's heart, with the little world in its middle. s: the way along one side of it, 0 at the point below, 1 in the cleft above
  const HY = -48, SL = 145.42, wyJ = s => { const a = s * SL; if (a < 56.57) return [0.70711 * a, HY + 0.70711 * a]; const t = (a - 56.57) / 28.284 - 0.7854; return [20 + 28.284 * Math.cos(t), 12 + 28.284 * Math.sin(t)]; };
  const GREAT = `uniform float uFr, uIgn;   // how far the two lights have come round; whether the sun in the cleft burns
vec3 wy(float s) { if (s < 0.) { float u = 1. + s / .35, v = 1. - u; return v * v * vec3(1.4, -3.4, 17.) + 2. * u * v * vec3(-9., -38., 26.) + u * u * vec3(0., ${F(HY)}, 0.); } float a = min(s, 1.) * ${F(SL)}; if (a < 56.57) return vec3(.70711 * a, ${F(HY)} + .70711 * a, 0.); float t = (a - 56.57) / 28.284 - .7854; return vec3(20. + 28.284 * cos(t), 12. + 28.284 * sin(t), 0.); }
float wyS(vec2 p) { p.x = abs(p.x); vec2 q = p - vec2(20., 12.); if (q.x + q.y > 0.) return (56.57 + 28.284 * (atan(q.y, q.x) + .7854)) / ${F(SL)}; if (q.y > 0.) return 1.; return clamp(dot(p - vec2(0., ${F(HY)}), vec2(.70711)), 0., 56.57) / ${F(SL)}; }
float T3(vec3 d) { vec3 w = abs(normalize(d)); w *= w; w *= w; w /= w.x + w.y + w.z; return fb(d.yz * 5. + 3.) * w.x + fb(d.xz * 5. + 17.) * w.y + fb(d.xy * 5. + 31.) * w.z; }
`;
  // its worlds, all dead at first and lost in the dark; each has its place on the heart. side, s, size, kind (0 bands, 1 seas and land, 2 ice, 3 embers), ring, lean, three colours, where it is lost
  const PL = [
    [-1, .085, 3.4, 2, 0, .3, [.95, .62, .22], [1, .86, .55], [1, .95, .70], .10, -13, 23], [1, .085, 3.4, 2, 0, -.4, [.72, .30, .62], [1, .66, .84], [1, .88, 1], .19, 15, -23],
    [-1, .205, 5.2, 1, 0, .4, [.02, .22, .42], [.42, .50, .08], [1, .93, .8], .29, 15, 19], [1, .205, 5.0, 0, 0, .2, [.80, .16, .34], [1, .60, .66], [1, .88, .82], .36, -17, -20],
    [-1, .345, 6.9, 0, 1, -.45, [.86, .42, .08], [1, .80, .40], [.58, .22, .05], .47, -14, -24], [1, .345, 6.7, 1, 0, -.3, [.05, .30, .50], [.80, .24, .42], [1, .90, .95], .45, 9, 27],
    [-1, .485, 4.6, 3, 0, .2, [.16, .05, .02], [.42, .14, .03], [1, .52, .10], .64, 17, -23], [1, .485, 5.0, 2, 1, .5, [.36, .26, .74], [.80, .62, 1], [1, .82, 1], .56, -16, 25],
    [-1, .62, 5.7, 1, 0, -.2, [.03, .34, .36], [.80, .60, .16], [1, .95, .82], .70, -20, 24], [1, .62, 7.0, 0, 1, .42, [.72, .20, .50], [1, .66, .74], [.42, .12, .40], .74, 21, 22],
    [-1, .755, 5.0, 0, 0, .6, [.98, .66, .20], [1, .90, .62], [.80, .34, .08], 0, -52, 34], [1, .755, 4.7, 3, 0, -.3, [.15, .02, .07], [.44, .06, .18], [1, .30, .50], 0, 50, 40],
    [-1, .885, 3.7, 2, 0, .1, [.30, .62, .66], [.95, .92, .70], [1, .90, .60], 0, -30, 58], [1, .885, 3.9, 1, 0, .3, [.16, .20, .52], [.92, .48, .60], [1, .92, .95], 0, 34, -52]];
  const BODY = PL.map(([sd, s, r, k, ring, tl, a, b, c, e, ox, oy], i) => { const p = wyJ(s), w = e ? wayP(e) : [0, 0, -30 + 9 * (i % 4)]; return { sd, s, r, k, ring, tl, a, b, c, from: [w[0] + ox, w[1] + oy, w[2]], to: [sd * p[0], p[1], 5 * Math.sin(i * 2.4)], seed: i * 1.7 + 0.3, i }; });
  BODY.push({ sd: 0, s: 1, r: 3.9, k: 4, ring: 0, tl: 0, a: [1, .70, .30], b: [1, .92, .74], c: [1, .5, .5], from: [0, 46, -20], to: [0, 31.6, 0], seed: 9, i: 14, sun: true });
  [[2, 1.5, .9], [3, 1.6, .8], [4, 2.7, 1.0], [5, 1.55, 1.1], [5, 2.0, .6], [8, 1.6, .9], [9, 2.75, 1.1], [10, 1.6, .8], [6, 1.7, .6], [11, 1.7, .7]].forEach(([p, d, r], j) => { const q = BODY[p]; BODY.push({ moon: q, d: d * q.r + r, r, sd: q.sd, s: q.s + 0.02, k: j % 3 === 1 ? 2 : 0, ring: 0, tl: 0, a: q.b, b: q.c, c: [1, .95, .9], seed: j * 2.3 + 20, i: j }); });
  const nB = BODY.length, bP = new THREE.InstancedBufferAttribute(new Float32Array(nB * 4), 4), bW = new THREE.InstancedBufferAttribute(new Float32Array(nB * 4), 4), bK = new THREE.InstancedBufferAttribute(new Float32Array(nB * 4), 4), b1 = new THREE.InstancedBufferAttribute(new Float32Array(nB * 3), 3), b2 = new THREE.InstancedBufferAttribute(new Float32Array(nB * 3), 3), b3 = new THREE.InstancedBufferAttribute(new Float32Array(nB * 3), 3);
  const bodies = (t, eye, fr, ign) => { BODY.forEach(q => { if (q.moon) return; const e = sm((t - T_WARM - 1.2 - 0.12 * q.i) / 6.2), b = Math.sin(e * 3.14159) * 34, l = Math.hypot(q.from[0], q.from[1]) || 1; q.p = [0, 1, 2].map(k => mix(q.from[k], q.to[k], e) + (k < 2 ? q.from[k] / l * b : 0) + (k === 1 ? 0.35 * Math.sin(t * 0.7 + q.seed) * e : 0)); }); BODY.forEach(q => { if (q.moon) { const a = t * (0.30 + 0.5 / q.d) + q.seed * 3; q.p = [q.moon.p[0] + Math.cos(a) * q.d, q.moon.p[1] + Math.sin(a) * q.d * 0.30 + Math.cos(a) * q.d * 0.25 * Math.sin(q.seed), q.moon.p[2] + Math.sin(a) * q.d]; } q.z = Math.hypot(eye[0] - q.p[0], eye[1] - q.p[1], eye[2] - q.p[2]); });
    BODY.sort((a, b) => b.z - a.z).forEach((q, i) => { bP.array.set([...q.p, q.r], i * 4); bW.array.set([q.sun ? ign * 1.8 - 0.6 : (fr - q.s) * 6.5, sm((q.z - 14 - q.r) / 22), q.sd, 0], i * 4); bK.array.set([q.k, q.seed, q.ring, q.tl], i * 4); b1.array.set(q.a, i * 3); b2.array.set(q.b, i * 3); b3.array.set(q.c, i * 3); }); [bP, bW, bK, b1, b2, b3].forEach(a => { a.needsUpdate = true; }); };
  // each world is a flat piece on which the ball, its ring and its air are worked out for every point: round at any size
  { const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aP", bP, 4], ["aW", bW, 4], ["aK", bK, 4], ["a1", b1, 3], ["a2", b2, 3], ["a3", b3, 3]], nB);
    mesh(g, `in vec3 position; in vec4 aP; in vec4 aW; in vec4 aK; in vec3 a1; in vec3 a2; in vec3 a3; ${NOISE}out vec3 vW; flat out vec4 vP; flat out vec4 vG; flat out vec4 vK; flat out vec3 c1; flat out vec3 c2; flat out vec3 c3; void main() { float R = aP.w * (aK.x > 3.5 ? 7. : aK.z > .5 ? 2.6 : 1.75); if (aW.y <= .01 || off(aP.xyz, R)) HIDE vec3 f = normalize(uCam - aP.xyz), r = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), f)); vW = aP.xyz + (r * position.x + cross(f, r) * position.y) * R; vP = aP; vG = aW; vK = aK; c1 = a1; c2 = a2; c3 = a3; gl_Position = pj(vW); }`,
      `in vec3 vW; flat in vec4 vP; flat in vec4 vG; flat in vec4 vK; flat in vec3 c1; flat in vec3 c2; flat in vec3 c3; ${GREAT}
void main() { vec3 rd = normalize(vW - uCam), oc = uCam - vP.xyz; float r = vP.w, b = dot(oc, rd), dm = sqrt(max(dot(oc, oc) - b * b, 0.)), px = length(oc) * uPx, cov = clamp((r - dm) / px + .5, 0., 1.), t = -b - sqrt(max(r * r - dm * dm, 0.)); vec3 hue = vG.z < 0. ? GOLD : vG.z > 0. ? ROSE : vec3(1., .72, .42); vec4 c = vec4(0.);
  vec3 A = normalize(vec3(sin(vK.w), cos(vK.w), .40)), X = normalize(cross(A, vec3(0., 0., 1.))), Z = cross(X, A);
  if (cov > 0.) { vec3 n = normalize(oc + rd * t), m = vec3(dot(n, X), dot(n, A), dot(n, Z)); float a = uT * .10 + vK.y; m.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * m.xz; vec3 q = m + vK.y * .37; float n1 = T3(q), n2 = T3(q * 2.7), y = m.y;
    vec3 w = abs(m); vec2 cp = w.z > w.x && w.z > w.y ? m.xy / m.z : w.x > w.y ? m.yz / m.x : m.xz / m.y; float sm0 = smoothstep(1., .82, max(abs(cp.x), abs(cp.y))), cr = 0.; for (int i = 0; i < 2; i++) { vec2 u = (cp + .16 * (vec2(n1, n2) - .5)) * (i == 0 ? 1.9 : 4.3) + vK.y, id = floor(u); float h = h21(id + 7.), l = length(fract(u) - .5) / (.18 + .24 * h); cr += (.55 * smoothstep(1.35, .95, l) - 1.25 * smoothstep(1.0, .55, l)) * step(.45, h) * sm0; }
    vec3 dead = mix(vec3(.13, .125, .14), vec3(.34, .32, .33), n1 * .7 + .4 * (n2 - .3)) * (1. + .34 * cr);
    // it wakes from the side that the light passes, over the whole ball
    float wv = vG.x * 1.7 - (.5 - .5 * dot(n, normalize(vec3(-vG.z * .6, -.5, .6)))) * .9 - .5 * n2, g = sm5(wv * 2.2 + .2); vec3 lv, em = vec3(0.); float gl = 0.;
    if (vK.x < .5) { float s = y + .10 * (n1 - .5) + .035 * (n2 - .5); lv = mix(c1, c2, smoothstep(.25, .75, vn(vec2(s * 5.5 + vK.y, 1.5)))); lv = mix(lv, c3, .65 * smoothstep(.52, .72, vn(vec2(s * 13. + vK.y * 3., 7.5)))); float sp = length((m - normalize(vec3(.5, -.35, .8))) * vec3(1., 1.8, 1.)); lv = mix(lv, c3 * .9, smoothstep(.30, .22, sp) * .8); }
    else if (vK.x < 1.5) { float h = n1 + .25 * (n2 - .5); lv = mix(mix(c1, c1 * 2.4 + .06, smoothstep(.40, .52, h)), mix(c2, c2 * .55, n2), smoothstep(.515, .535, h)); gl = 1. - smoothstep(.51, .53, h); lv = mix(lv, vec3(.92, .95, 1.), smoothstep(.78, .86, abs(y) + .12 * (n2 - .5))); vec3 qq = q * 1.7 + vec3(uT * .012, 0., 5.); lv = mix(lv, c3, smoothstep(.55, .72, T3(qq) + .2 * (n2 - .5)) * .85); }
    else if (vK.x < 2.5) { lv = mix(c1, c2, smoothstep(.3, .7, n1)); float k = smoothstep(.030, .0, abs(n1 - .5)) + .7 * smoothstep(.030, .0, abs(n2 - .48)); lv = mix(lv, c3, .75 * min(k, 1.)); em = c3 * k * .34; gl = .6; }
    else if (vK.x < 3.5) { lv = mix(c1, c2, n2); float k = smoothstep(.085, .0, abs(n1 - .5)) + .5 * smoothstep(.05, .0, abs(n2 - .5)); em = c3 * k * (1.0 + .25 * sin(uT * 1.3 + n1 * 20.)); }
    else { lv = vec3(0.); em = mix(vec3(1., .50, .12), vec3(1., .88, .62), smoothstep(.34, .66, n2 + .12 * sin(uT * .5 + n1 * 12.))) * 1.15 + side(n.x * 4.) * pow(1. - max(dot(n, -rd), 0.), 1.5) * .7; dead *= .45; }
    float df = max(dot(n, uSun), 0.), fr = pow(1. - max(dot(n, -rd), 0.), 3.); vec3 l = vec3(.045, .055, .095) + vec3(1., .94, .84) * mix(.75, 1.12, g) * smoothstep(0., 1., df + .06 * g); if (vK.z > .5) { vec3 p = n; float ds = dot(p, A) / dot(uSun, A); float h = length(p - uSun * ds); l *= 1. - .55 * g * step(ds, 0.) * smoothstep(1.30, 1.42, h) * smoothstep(2.25, 2.1, h); }
    lv = lv * lv * .62 + lv * .10; vec3 k = mix(dead, lv, g) * l + em * em * g; k += hue * exp(-pow((wv * 2.2 - .3) * 2.2, 2.)) * .85 + hue * .05 * uBeat * g; k += mix(hue, vec3(.55, .75, 1.), .55) * fr * (.25 + df) * .45 * g * step(vK.x, 3.); k += vec3(1., .93, .8) * pow(max(dot(n, normalize(uSun - rd)), 0.), 60.) * gl * .8 * g; c = vec4(k, 1.) * cov; }
  float G = sm5(vG.x * 1.3);
  if (vK.x > 3.5) { float d = max(dm - r, 0.) / r; vec2 q = vec2(dot(vW - vP.xyz, vec3(1., 0., 0.)), vW.y - vP.y); float a = atan(q.y, q.x), ra = .6 + .8 * vn(vec2(a * 5. + 40., uT * .25 + 3.)); float e = smoothstep(6., 3., d + 1.); vec3 h = mix(vec3(1., .82, .55), side(q.x * .45), smoothstep(0., 1.6, d)); c.rgb += (1. - cov) * h * (exp(-d * 3.2) * .60 + exp(-d * 1.0) * .20 * ra) * e * G * (1. + .35 * uBeat); }
  else c.rgb += (1. - cov) * mix(hue, vec3(.45, .65, 1.), .45) * exp(-max(dm - r, 0.) / (r * .14)) * G * .34 * (.35 + .65 * smoothstep(-.6, .7, dot(normalize(oc + rd * -b), uSun)));
  if (vK.z > .5) { float tr = -dot(oc, A) / dot(rd, A); vec3 q = oc + rd * tr; float rr = length(q) / r, w = px / r * 2.; if (rr > 1.3 && rr < 2.5 && (cov < .5 || tr < t)) { float bd = vn(vec2(rr * 26. + vK.y, 3.)), al = smoothstep(1.38 - w, 1.42 + w, rr) * smoothstep(2.36 + w, 2.30 - w, rr) * (.35 + .65 * smoothstep(.25, .6, bd)) * (1. - .85 * smoothstep(.05 + w, .02, abs(rr - 1.98))); float along = dot(q, uSun), pd = length(q - uSun * along); float sh = along < 0. ? smoothstep(r * .94, r * 1.04, pd) : 1.; vec3 k = mix(vec3(.17, .165, .18), mix(c2 * c2, c3 * c3, vn(vec2(rr * 11., 9.))) * .62 + hue * .08, G) * (.16 + .84 * sh); al *= mix(.45, .92, G); c = vec4(k * al, al) + c * (1. - al); } }
  o = vec4(c.rgb * uLight, c.a) * vG.y; }`, { blend: 1, order: 5 }); }

  // ----- the stones: a field of rubble about the grey world; when the lights pass they fall into their place, a belt that glows
  { const st = new THREE.IcosahedronGeometry(1, 2), p = st.attributes.position, V = [], N = []; for (let i = 0; i < p.count; i++) { const d = unit([p.getX(i), p.getY(i), p.getZ(i)]), r = 1 + 1.1 * (f3(d, 1.6, 77, 2) - 0.5); V.push(d[0] * r, d[1] * r * 0.8, d[2] * r); } const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.BufferAttribute(new Float32Array(V), 3)); o.computeVertexNormals(); N.push(...o.attributes.normal.array);
    const g = geoOf([["position", V, 3], ["normal", N, 3]], null, true), A = [], B = [], C = []; for (let i = 0; i < 520; i++) { const s = rnd(), sd = i % 2 ? 1 : -1, w = wyJ(s); let q; do { q = [sd * w[0] + (rnd() - 0.5) * 70, w[1] + (rnd() - 0.5) * 80, (rnd() - 0.6) * 130]; } while (Math.hypot(...q) < 23 || (q[2] > -5 && Math.hypot(q[0], q[1] + 12) < 34)); const u = rnd() * 6.28, h = 2.9 * Math.sqrt(-Math.log(1 - 0.95 * rnd())) * 0.62; A.push(s, sd, Math.cos(u) * h, Math.sin(u) * h * 1.6); B.push(...q, 0.16 + 0.85 * Math.pow(rnd(), 3.5)); C.push(rnd(), rnd(), rnd()); }
    inst(g, [["aA", A, 4], ["aB", B, 4], ["aC", C, 3]], 520);
    mesh(g, `in vec3 position; in vec3 normal; in vec4 aA; in vec4 aB; in vec3 aC; ${NOISE}${GREAT}out vec3 vW; out vec3 vN; flat out vec4 vK; void main() { float e = sm5((uFr - aA.x) * 5. + .15 + .25 * aC.x), l = (uFr - aA.x) * 5.; vec3 h = wy(aA.x); h.x *= aA.y; h += vec3(aA.zw, 0.).xzy * vec3(1., 1., 1.) + vec3(0., aC.y - .5, 0.) * 3.; vec3 c = mix(aB.xyz, h, e); if (off(c, aB.w * 2.) || dot(c - uCam, c - uCam) < 260.) HIDE vec3 ax = normalize(aC - .5); float a = uT * (.2 + .4 * aC.x) + aC.y * 6.28, cs = cos(a), s = sin(a); vec3 q = position, n = normal; q = q * cs + cross(ax, q) * s + ax * dot(ax, q) * (1. - cs); n = n * cs + cross(ax, n) * s + ax * dot(ax, n) * (1. - cs); vW = c + q * aB.w; vN = n; vK = vec4(aA.y < 0. ? GOLD : ROSE, exp(-pow(l - .7, 2.) * 3.) + .28 * sm5(l) * (1. + .6 * uBeat)); vK.rgb = mix(vK.rgb, vec3(1., .85, .7), .35 * aC.z); gl_Position = pj(vW); }`,
      `in vec3 vW; in vec3 vN; flat in vec4 vK; void main() { vec3 n = normalize(vN); float df = max(dot(n, uSun), 0.); vec3 c = mix(vec3(.21, .195, .20), vK.rgb * .75 + .05, clamp(vK.w * 2.6, 0., 1.)) * (vec3(.03, .035, .06) + df * .9); c += vK.rgb * vK.w * (.35 + .65 * df); o = vec4(c * uLight, 1.); }`); }

  // ----- the glow of the great heart, and clouds of light in it
  mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; ${NOISE}${GREAT}out vec3 vW; void main() { if (uFr < -.05) HIDE vW = vec3(position.xy * 66. + vec2(0., -4.), -14.); gl_Position = pj(vW); }`, `in vec3 vW; ${GREAT}void main() { vec2 p = vW.xy; float f = hrt(vec2(p.x, p.y - ${F(HY)}) / 80.) * 80.; if (f > 16.) discard; float s = wyS(p), g = sm5((uFr - s) * 7.); vec2 q = p * .16; q += 1.4 * vec2(vn(q * .7 + uT * .03), vn(q * .7 + 9.)); float n = fb(q), n2 = fb(q * 2.7 + 5.); float a = (exp(-f * f / 7.) * (.30 + .75 * n2) * .46 + exp(-abs(f) / 4.5) * .22 * (.4 + n)) * g; a += smoothstep(3., -16., f) * smoothstep(.32, .80, n * .8 + .3 * n2) * .26 * uIgn; a += exp(-pow((uFr - s) * 11., 2.)) * exp(-f * f / 22.) * .5; a *= smoothstep(16., 9., f); o = vec4(side(p.x * .28) * a * (1. + .5 * uBeat) * uLight, 0.); }`, { blend: 1, order: 1 });

  // ----- far wheels of stars, grey smears until the sun burns; and stars with tails
  { const G = [[-41, 86, -150, 27, 1.05, .5, -1], [50, 74, -170, 17, .6, -.9, 1], [46, -96, -150, 29, .95, -.6, 1], [-52, -84, -170, 18, .5, 1.1, -1], [-128, 22, -160, 34, 1.0, .35, -1], [136, -14, -160, 34, .9, -.5, 1], [118, 62, -170, 17, .7, .8, 1], [-120, -60, -170, 18, .8, -.7, -1]], g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", G.flatMap(q => q.slice(0, 4)), 4], ["aB", G.flatMap((q, i) => [q[4], q[5], q[6], i]), 4]], G.length);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}${GREAT}out vec2 vP; flat out vec3 vK; void main() { if (off(aA.xyz, aA.w)) HIDE vP = position.xy; vK = vec3(sm5(uIgn * 2.2 - aB.w * .13), aB.z, aB.w); float c = cos(aB.y), s = sin(aB.y); vec2 q = mat2(c, s, -s, c) * (position.xy * vec2(1., cos(aB.x))); gl_Position = pj(aA.xyz + vec3(q, 0.) * aA.w); }`, `in vec2 vP; flat in vec3 vK; void main() { float r = length(vP); if (r > 1.) discard; float a = atan(vP.y, vP.x), n = fb(vP * 7. + vK.z * 9.), w = .5 + .5 * cos(2. * (a - uT * .02) + log(r + .03) * 5.2 + (n - .5) * 1.8); float arm = pow(w, 2.2) * exp(-r * 2.7) * (.35 + 1.1 * n) * smoothstep(1., .55, r), core = exp(-r * r * 110.) * 1.1 + exp(-r * 8.) * .5, st = step(.955, h21(floor(vP * 46.) + vK.z)) * w * exp(-r * 2.) * .7; vec3 hue = vK.y < 0. ? vec3(1., .62, .22) : vec3(1., .36, .62); vec3 c = mix(vec3(.10, .11, .15) * (arm * 1.2 + core), (mix(hue, vec3(.45, .55, 1.), smoothstep(.25, .75, r)) * (arm * 1.5 + st) + mix(hue, vec3(1., .92, .8), .7) * core) * .85, vK.x); o = vec4(c * smoothstep(1., .8, r) * uLight, 0.); }`, { blend: 1, order: 0 });
    const C = []; for (let i = 0; i < 7; i++) C.push(rnd() * 6.28, 58 + 12 * i, i % 2 ? 1 : -1, rnd()); const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aA", C, 4]], 7);
    mesh(h, `in vec3 position; in vec4 aA; ${NOISE}${GREAT}out vec2 vP; flat out vec3 vK; void main() { float on = sm5(uIgn * 2. - aA.w); if (on <= .01) HIDE float a = aA.x + uT * (.05 + .02 * aA.w) * aA.z, tl = aA.x * 3.; mat2 M = mat2(cos(tl), sin(tl), -sin(tl), cos(tl)); vec2 c = M * (vec2(cos(a), .62 * sin(a)) * aA.y), d = normalize(M * vec2(-sin(a), .62 * cos(a))) * aA.z; float L = 15. + 8. * aA.w; vP = position.xy; vK = vec3(on, aA.z, aA.w); gl_Position = pj(vec3(c - d * L * (.5 - .5 * position.x) + d * 1.2 + vec2(-d.y, d.x) * position.y * 1.9, -34. - 5. * aA.w)); }`, `in vec2 vP; flat in vec3 vK; void main() { float u = .5 - .5 * vP.x, w = abs(vP.y) / (.10 + .85 * u); vec2 h = vec2((u - .07) * 9., vP.y); float a = exp(-w * w * 3.) * pow(1. - u, 2.4) * smoothstep(.02, .10, u) * .55 + exp(-dot(h, h) * 14.) * 1.6; o = vec4(mix(vK.y < 0. ? vec3(1., .74, .36) : vec3(1., .52, .70), vec3(.85, .92, 1.), .35) * a * vK.x * uLight, 0.); }`, { blend: 1, order: 2 }); }

  // ----- the two lights that go out from them, and what stays burning where they passed
  { const A = [], B = []; for (let i = 0; i < 2; i++) { A.push(0, i ? 1 : -1, .5, 2); B.push(.5, .5, 0, 0); } for (let i = 0; i < 520; i++) { A.push(rnd(), i % 2 ? 1 : -1, rnd(), 0); B.push(rnd(), rnd(), rnd(), rnd()); } for (let i = 0; i < 1000; i++) { A.push(rnd(), i % 2 ? 1 : -1, rnd(), 1); B.push(rnd(), rnd(), rnd(), rnd()); } const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 4]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}${GREAT}out vec2 vP; flat out vec4 vK; void main() { if (uFr <= -.349) HIDE vP = position.xy; float w, a; vec3 c, k = aA.y < 0. ? GOLD : ROSE; float run = smoothstep(1.06, .99, uFr);
  if (aA.w > 1.5) { c = wy(uFr); w = 4.2; a = run * .75; k = mix(k, vec3(1.), .25); }
  else if (aA.w < .5) { float l = aA.x * aA.x * .34, s = uFr - l; if (s < -.35 || s > 1. || uFr > 1.3) HIDE c = wy(s) + (aB.xyz - .5) * (.5 + 16. * l); a = (1. - aA.x) * .9; w = .22 + .5 * aB.w * (1. - aA.x); k = mix(k, vec3(1., .9, .8), .5 * aB.w); }
  else { float e = sm5((uFr - aA.x) * 9.); if (e <= .01) HIDE vec2 j = vec2(aB.x + aB.y - 1., aB.z + aB.w - 1.); c = wy(aA.x) + vec3(j * 8.5, (aA.z - .5) * 9.); float s = fract(aA.z * 37.); a = e * (.25 + .75 * pow(.5 + .5 * sin(uT * (.8 + 1.6 * s) + s * 90.), 3.)) * (.8 + .6 * uBeat); w = .16 + .30 * s * s; k = mix(k, vec3(1., .92, .85), .55 * fract(aA.z * 91.)); }
  c.x *= aA.y; vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); w = max(w, length(uCam - c) * uPx * 1.15); vK = vec4(k, a); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * w * 1.6); }`, `in vec2 vP; flat in vec4 vK; void main() { float r = dot(vP, vP); if (r > 1.) discard; float a = (1. - r) * (1. - r); a = (a * a * .9 + pow(a, 9.) * 2.2) * vK.a; o = vec4(vK.rgb * 1.7 * a * uLight, 0.); }`, { blend: 1, order: 9 }); }

  // ----- far dust that streams by; sparks behind him; petals and motes about the world; a falling star now and then
  { const A = [], B = []; const add = (n, k) => { for (let i = 0; i < n; i++) { A.push(rnd(), rnd(), rnd(), k); B.push(rnd(), rnd()); } }; add(700, 0); add(420, 1); add(240, 2); add(3, 3);
    const W = []; for (let i = 0; i <= 24; i++) W.push(wayP(walkE(T_GO + (T_MEET - T_GO) * i / 24))); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}const vec3 WY[25] = vec3[25](${W.map(p => "vec3(" + p.map(e => F(e)).join(",") + ")").join(",")});
out vec2 vP; flat out vec4 vK; flat out float vM; void main() { vec3 c, k; float a, w; vM = aA.w; vP = position.xy;
  if (aA.w < .5) { if (uWarm > .5) HIDE vec3 b = vec3(max(.7 * uFoc, 36.), max(1.1 * uFoc, 60.), 150.), o0 = vec3(uCam.xy - b.xy * .5, uCam.z - uFoc * .22 - b.z); c = o0 + mod(aA.xyz * b - o0, b); if (dot(c, c) < 300.) HIDE a = (.25 + .5 * aB.x) * (1. - uWarm * 2.); k = mix(vec3(.6, .72, 1.), vec3(1., .85, .7), aB.y) * .8; vec3 la = uG.xyz - c; k += GOLD * uG.w * 5. / (1. + dot(la, la) * .06); w = .035 + .035 * aB.x; float sp = exp(-pow((uS - 3.6) / 2.2, 2.)); vec3 f = normalize(uCam - c), dv = vec3(0., 0., 1.), u = normalize(cross(f, dv)); float w0 = length(uCam - c) * uPx * .9; w = max(w, w0); vK = vec4(k, a); gl_Position = pj(c + u * position.y * w + (dv * (w + 3.5 * sp) + cross(u, f) * w * (1. - sp)) * position.x); return; }
  else if (aA.w < 1.5) { float L = 1.0 + 1.6 * aA.y, tt = fract(aA.x + uT / L), b = (uS - tt * L - ${F(T_GO)}) / ${F(T_MEET - T_GO)}; if (b < .01 || b > 1.) HIDE float x = b * 24.; int i = int(min(x, 23.)); c = mix(WY[i], WY[i + 1], x - float(i)) + (vec3(aA.z, fract(aA.z * 17.), fract(aA.z * 31.)) - .5) * (.6 + 3.2 * tt); a = (1. - tt) * .9; k = mix(GOLD, vec3(1., .85, .6), .4 * aB.x); w = .10 + .06 * aB.y; }
  else if (aA.w < 2.5) { float on = sm5((uS - ${F(T_WARM + 1.5)} - aB.y * 3.) / 1.5), h = fract(aA.y + uT * (.05 + .03 * aB.y)); if (on <= 0.) HIDE vec2 q = (aA.xz - .5) * vec2(20., 18.); vec3 d = normalize(vec3(q, 13.)); c = d * (${F(R0 + 0.6)} + 4.2 * h) + .4 * sin(uT * .6 + aB.x * 30.); a = on * smoothstep(0., .1, h) * smoothstep(1., .5, h) * (.5 + .4 * sin(uT * 1.6 + aB.y * 80.)); k = mix(side(c.x), vec3(1., .9, .75), .35); w = .075; }
  else { float P = 6. + 2. * aA.x, q = uT / P + aA.y, id = floor(q), f = fract(q) * P; if (f > .9 || uS < ${F(T_WARM + 5)}) HIDE float r1 = h21(vec2(id, aA.w + aA.z)), r2 = h21(vec2(id + 9., aA.z)); vec3 s = vec3((r1 - .5) * 60., 26. + 14. * r2, -60.), dv = normalize(vec3(r1 > .5 ? -1. : 1., -.45, 0.)); vec3 u = vec3(-dv.y, dv.x, 0.); a = sin(f / .9 * 3.14) * .8; vK = vec4(vec3(1., .93, .85), a); gl_Position = pj(s + dv * (f * 38. + position.x * 3.5) + u * position.y * .09); return; }
  if (a < .01) HIDE vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); float w0 = length(uCam - c) * uPx * 1.1; w = max(w, w0); vK = vec4(k, a); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * w * 1.6); }`, `in vec2 vP; flat in vec4 vK; flat in float vM; void main() { float r = dot(vP, vP); if (r > 1.) discard; float a = (1. - r) * (1. - r) * vK.a; o = vec4(vK.rgb * 1.6 * a * uLight, a * .3); }`, { blend: 1, order: 9 }); }

  // ----- the letters: small white hearts that settle over the land
  { const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], A = [], sp = 3.0;
    LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== "X") return; const x = (li ? 22.4 : -22.4) + (c - 2) * sp, y = 15.5 + (2 - r) * sp; A.push(x, y, T_LET + n++ / tot * (T_LETD - 0.7), rnd()); })); });
    const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.z) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * 1.42 * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; vec3 w = mix(vec3(aA.x * 1.7, 74., 60.), vec3(aA.xy, 8.), e) + p; w.y += .12 * sin(uT * 1.3 + aA.w * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const M = MD.map(e => e * (R0 + 1.6));
  const CAM = [
    [0.0, 0, 0, 400, 13, 15, 0.10, 0.06],
    [2.0, 0, 0, 330, 13, 15, -0.05, 0.02],
    [4.2, 0, 0, 170, 14, 16, 0.05, 0.02],
    [5.8, 0, -3, 40, 12, 14, 0.02, -0.18],
    [T_MEET - 0.1, M[0], M[1] + 0.3, M[2], 5.6, 7, -0.03, -0.92],
    [T_WARM + 0.7, M[0], M[1] + 0.5, M[2], 6.2, 7.6, -0.02, -0.95],
    [T_WARM + 2.7, 0, 0, 7, 13, 14, 0.04, -0.55],
    [T_LIMB - 1.4, 0, 0, 0, 18.6, 18.8, 0.14, -0.10],
    [T_OUT + 0.3, 0, -0.5, 0, 17.6, 18.6, 0.02, 0.0],
    [T_OUT + 2.2, 0, -20, 0, 30, 36, 0.10, -0.10],
    [T_OUT + 4.6, 0, -12, 0, 47, 46, -0.12, -0.12],
    [T_SUN - 0.6, 0, -1, 0, 60, 52, 0.05, -0.02],
    [T_LET + 1.9, 0, 0, 0, 58, 49, -0.05, 0.03],
    [T_STILL + 0.3, 0, -2, 0, 60, 52, -0.02, 0.0],
    [T_GLOW, 0, -2, 0, 60, 52, 0.0, 0.0],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), fw = 0.8 * (1 - sm((t - T_MEET + 2.4) / 2.0)), w = wayP(walkE(t));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c = [0, 1, 2].map(i => mix(mix(e[i + 1], w[i] - (i === 2 ? 10 : 0), fw), i === 1 ? -4 : 0, wide));
    const az = mix(e[6], 0, wide) + 0.05 * Math.sin(t * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], 0, wide);
    camera.up.set(0, 1, 0); U.uFoc.value = D; U.uAsp.value = sm((asp - 0.6) / 0.6) * (1 - sm((t - T_OUT) / 3));
    return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D - (t > T_WARM + 2 ? 12 : 0), ap: 0.008 * Math.min(1.6, D / 60) * (1 - sm((t - T_OUT) / 2)), near: 2, wide, exp: 1.18, bloom: mix(0.20, 0.13, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const S0 = unit([-0.86, 0.40, 0.16]), S1 = unit([0.50, 0.52, 0.69]), sunQ = new THREE.Vector3();
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.1 * Math.sin(t * 1.5), warm = sm((t - T_WARM) / 4.0), dim = 1 - 0.35 * warm;
    U.uG.value.set(g[0] + 0.35 * near, g[1], g[2] + bob, (1.3 + 0.5 * met + 0.15 * beat) * dim * sm((t + 0.2) / 0.8)); U.uR.value.set(HER[0] - 0.35 * near, HER[1], HER[2] + 0.1 * Math.sin(t * 1.5 + 1.2 * (1 - near)), (0.95 + 0.25 * near + 0.08 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
    const day = sm((t - T_WARM - 0.6) / 5.4), a = day * 1.0; sunQ.set(mix(S0[0], S1[0], a), mix(S0[1], S1[1], a) + 0.25 * Math.sin(a * 3.14), mix(S0[2], S1[2], a) + 0.35 * Math.sin(a * 3.14)).normalize(); U.uSun.value.copy(sunQ);
    U.uWarm.value = warm; U.uDay.value = day; const go = Math.min(1, Math.max(0, (t - T_OUT) / (T_SUN - T_OUT))), fr = t < T_OUT ? -1 : -0.35 + 1.35 * mix(go, go * go * (3 - 2 * go), 0.6) + Math.max(0, t - T_SUN) * 0.25, ign = sm((t - T_SUN + 0.1) / 1.6); U.uFr.value = fr; U.uIgn.value = ign; U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    const L = look(t, c.asp, st.vh, 1 / st.rn), D = Math.hypot(...L.pos); bodies(t, L.pos, fr, ign); TILES.forEach(q => { const f = (q.d[0] * L.pos[0] + q.d[1] * L.pos[1] + q.d[2] * L.pos[2]) / D; q.ms.forEach((m, i) => { m.visible = f > -0.62 && (i === 0 || t > T_WARM); }); });   // the far side of the globe is not drawn
    return L;
  }
  return { scene, camera, frame, depthCoc: true, edge: [0.62, 0.78, 1], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV75(root, assets) {
  const glc = root.querySelector("#hv75-gl");
  const stage = makeStage(THREE, root.querySelector("#hv75-3d")), pla = makePlanet(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, SKYI = (LANE + STEP) % N, GLAS = (SKYI + STEP) % N, VALL = (GLAS + STEP) % N, HOME = (VALL + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 62.5 ? vec3(.62, .78, 1.) : vI.z > 61.5 ? vec3(.70, .92, .94) : vI.z > 60.5 ? vec3(.72, .84, .96) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 62.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 63. - vI.z;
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
      inst[k + 4] = i === HOME ? 63 : i === VALL ? 62 : i === GLAS ? 61 : i === SKYI ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(pla, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
    const w = !go && clock > 39.5;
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
