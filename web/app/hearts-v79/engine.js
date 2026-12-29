import * as THREE from "three";
// /hearts-v79 "The Lamps of the Earth": the sixty-sixth bead holds the earth at night, and not a lamp on it. Far round the world a rose light waits in the dark. A gold light flies low over seas and mountains, straight to her, and wherever it passes the lamps come on under it. When he is with her their light goes out over the land: town after town, and the roads from each to the next, gold on his side and rose on hers, while northern lights stand up over the top of the world. From far off all the lamps are one great heart, and the morning begins on the rim of the earth. Last small white hearts settle before it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeLamps). Every finished bead is a picture.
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
// ---------- all the lamps of the earth: a scene in three dimensions on the stage
// The earth at night, and not a lamp on it. Far round the world a rose light waits in the dark. A gold light flies low over seas and mountains, straight to her, and wherever it passes the lamps come on under it.
// When he is with her their light goes out over the land: town after town, and the roads from each to the next, gold on his side and rose on hers. Northern lights stand up over the top of the world.
// From far off all the lamps are one great heart, and the morning begins on the rim of the earth. Last white hearts settle before it: an M and an S.
function makeLamps(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; he is with her; the lamps come on; most of them are lit; the whole is seen; the letters; still; it glows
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
  const hrtJ = (x, y) => { x = Math.abs(x); if (x + y > 1) return Math.hypot(x - 0.25, y - 0.75) - 0.353553; const k = 0.5 * Math.max(x + y, 0); return Math.sqrt(Math.min(x * x + (y - 1) * (y - 1), (x - k) * (x - k) + (y - k) * (y - k))) * Math.sign(x - y); };
  { const R = stage.renderer, old = R.getRenderTarget(); R.setScissorTest(false); R.setRenderTarget(nzPic); R.render(nzScene, new THREE.Camera()); U.uNz.value = nzPic.texture; R.setRenderTarget(old); }   // the soft noise, painted once
  // ----- the earth is a ball RG large round the middle of everything; a place on it by how far east and how far north
  const RG = 44, dirOf = (lo, la) => [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)], unit = v => { const l = Math.hypot(...v) || 1; return v.map(e => e / l); }, dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], arc = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot3(a, b))));
  const lift = (x, y) => { const E2 = ED * ED, a = x * x + y * y + E2, t = (E2 - Math.sqrt(Math.max(0, E2 * E2 - a * (E2 - RG * RG)))) / a; return unit([x * t, y * t, ED - ED * t]); };      // the place on the near side that stands at x, y for the eye
  const HUP = 1.5, HIS = lift(-3.7, -4), HER = lift(3.7, -4), MID = lift(0, -4);
  // ----- his way over the dark lands to her; the pace he goes at
  const WAY = [[-1.95, 0.50], [-1.62, 0.44], [-1.28, 0.20], [-0.98, -0.02], [-0.66, -0.06], [-0.36, 0.04], [-0.16, -0.03]].map(p => dirOf(p[0], p[1])).concat([HIS]);
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.2, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayD = e => { const n = WAY.length - 1, x = Math.min(0.99999, Math.max(0, e)) * n, i = Math.floor(x), u = x - i, a = WAY[Math.max(0, i - 1)], b = WAY[i], c = WAY[i + 1], d = WAY[Math.min(n, i + 2)]; return unit([0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u))); };
  const wayP = e => wayD(e).map(v => v * (RG + HUP));

  // ----- the heart's outline as even steps, for ice that goes round in it
  const HT = (() => { const P = []; for (let i = 0; i < 4096; i++) { const a = i / 4096 * TAU, sx = Math.sin(a), cy = Math.cos(a); let lo = 0, hi = 1.4; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (hrtJ(sx * m, 0.452 + cy * m) < 0) lo = m; else hi = m; } P.push([sx * lo, 0.452 + cy * lo]); } const L = [0]; for (let i = 1; i <= 4096; i++) { const a = P[i - 1], b = P[i % 4096]; L.push(L[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); } const D = new Float32Array(512 * 4); let j = 0; for (let i = 0; i < 512; i++) { const w = i / 512 * L[4096]; while (L[j + 1] < w) j++; const u = (w - L[j]) / (L[j + 1] - L[j]), a = P[j], b = P[(j + 1) % 4096]; D[i * 4] = mix(a[0], b[0], u); D[i * 4 + 1] = mix(a[1], b[1], u); D[i * 4 + 3] = 1; }
    const T = new THREE.DataTexture(D, 512, 1, THREE.RGBAFormat, THREE.FloatType); T.minFilter = T.magFilter = THREE.NearestFilter; T.wrapS = THREE.RepeatWrapping; T.needsUpdate = true; return T; })();
  U.uHt = { value: HT };
  const points = (geo, vs, fs, opt) => { const m = mesh(geo, vs, fs, opt); root.remove(m); const p = new THREE.Points(geo, m.material); p.frustumCulled = false; p.renderOrder = opt.order; root.add(p); return p; };
  const gs = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.86;
  const SUNW = `const vec3 SUN2 = vec3(.301, .722, -.623), MOON = vec3(-.55, .52, .653);
float hrt(vec2 p) { p.x = abs(p.x); if (p.x + p.y > 1.) return length(p - vec2(.25, .75)) - .353553; vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y); }
`;

  // ----- the towns, the roads between them, and every lamp
  { const sd = (x, y) => hrtJ(x / HS, y / HS + 0.552) * HS, T = [], M = 460; const D = HT.image.data;
    // towns: along the edge of the heart, then all through it, no two too near
    const NR = 132; for (let i = 0; i < NR; i++) { const k = Math.floor(i / NR * 512) * 4; T.push([D[k] * HS * 0.992, (D[k + 1] - 0.552) * HS * 0.992, 1.0 + 0.5 * rnd(), 1]); }
    for (let q = 0; q < 60000 && T.length < M; q++) { const x = (rnd() - 0.5) * 60, y = (rnd() - 0.5) * 60, d = sd(x, y); if (d > -0.9) continue; const near = 1.55 - 0.55 * Math.exp(-Math.hypot(x, y + 4) * 0.12); if (T.some(p => Math.hypot(p[0] - x, p[1] - y) < near)) continue; T.push([x, y, 0.55 + 1.6 * Math.pow(rnd(), 5) + 0.5 * Math.exp(-Math.hypot(x, y + 4) * 0.2), 0]); }
    const E = [], seen = new Set(); T.forEach((a, i) => { const L = T.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1]), j]).sort((p, q) => p[0] - q[0]).slice(1, a[3] ? 3 : 5); L.forEach(([d, j]) => { const k = i < j ? i + "," + j : j + "," + i; if (d > 5 || seen.has(k)) return; seen.add(k); E.push([i, j, d]); }); }); for (let i = 0; i < NR; i++) { const k = i < NR - 1 ? i + "," + (i + 1) : "0," + i; if (!seen.has(k)) { seen.add(k); E.push([i, (i + 1) % NR, Math.hypot(T[i][0] - T[(i + 1) % NR][0], T[i][1] - T[(i + 1) % NR][1])]); } }
    // when a lamp comes on: as he goes over it, or when the light from the two gets there
    const W = []; for (let i = 0; i <= 160; i++) { const t = T_GO + (T_MEET - T_GO) * i / 160; W.push([wayD(walkE(t)), t]); } 
    const onAt = d => { let b = -2, tb = 0; for (const w of W) { const a = dot3(w[0], d); if (a > b) { b = a; tb = w[1]; } } b = Math.acos(Math.min(1, b)) * RG; const far = arc(MID, d) * RG; return Math.min(b < (d[2] > 0.8 ? 4 : 9) ? tb - 0.15 + b * 0.20 : 99, T_WARM + 0.25 + Math.min(far, 18) / 3 + Math.max(0, far - 18) / 14 + 0.5 * rnd()); };
    const A = [], B = [], lamp = (d, s, k) => { A.push(d[0], d[1], d[2], onAt(d) + (k === 2 ? 1.2 : 0)); B.push(s, rnd(), k, 0); };
    // the lamps of a town: thick in the middle, along its streets
    T.forEach(t => { const n = Math.round(70 + 135 * t[2] * t[2] * (t[3] ? 0.45 : 1)), a0 = rnd() * TAU, sp = 3 + Math.floor(rnd() * 4); for (let i = 0; i < Math.min(n, 700); i++) { let x, y; if (rnd() < 0.55) { const a = a0 + Math.floor(rnd() * sp) / sp * TAU, r = t[2] * 0.95 * Math.pow(rnd(), 1.2), j = gs() * 0.035; x = Math.cos(a) * r - Math.sin(a) * j; y = Math.sin(a) * r + Math.cos(a) * j; } else { const r = t[2] * 0.55 * Math.pow(rnd(), 1.3), a = rnd() * TAU; x = Math.cos(a) * r; y = Math.sin(a) * r; } lamp(lift(t[0] + x, t[1] + y), 0.35 + 0.65 * Math.pow(rnd(), 3), 0); } });
    const bend = (a, b, u, k) => { const w = Math.sin(u * Math.PI) * k, dx = b[0] - a[0], dy = b[1] - a[1]; return [a[0] + dx * u - dy * w, a[1] + dy * u + dx * w]; };
    E.forEach(e => { const a = T[e[0]], b = T[e[1]], rimE = a[3] && b[3], n = Math.round(e[2] * (rimE ? 60 : 20)); e[3] = rimE ? 0 : gs() * 0.16; for (let i = 0; i < n; i++) { const p = bend(a, b, (i + rnd() * 0.6) / n, e[3]); lamp(lift(p[0] + gs() * (rimE ? 0.16 : 0.025), p[1] + gs() * (rimE ? 0.16 : 0.025)), (rimE ? 0.55 : 0.28) + 0.3 * rnd(), rimE ? 1 : 0); } });
    // the other lands: a few towns by the shores, far apart; and a string of lamps all along his way
    for (let i = 0; i < 330; i++) { let d; do { d = unit([gs(), gs(), gs()]); } while (d[2] > 0 && sd(d[0] * RG * ED / (ED - d[2] * RG), d[1] * RG * ED / (ED - d[2] * RG)) < 4); const s = 0.25 + 0.8 * rnd() * rnd(), n = 12 + Math.round(90 * s * s); for (let k = 0; k < n; k++) { const r = 0.020 * s * Math.pow(rnd(), 0.8); lamp(unit([d[0] + gs() * r * 1.6, d[1] + gs() * r * 1.6, d[2] + gs() * r * 1.6]), 0.3 + 0.4 * rnd(), 2); } }
    { const C = []; for (let q = 0; q < 4000 && C.length < 150; q++) { const w = wayD(0.02 + 0.98 * rnd()), r = 0.075, d = unit([w[0] + gs() * r, w[1] + gs() * r, w[2] + gs() * r]); if (d[2] > 0 && sd(d[0] * RG * ED / (ED - d[2] * RG), d[1] * RG * ED / (ED - d[2] * RG)) < 2) continue; if (C.some(c => dot3(c, d) > 0.99955)) continue; C.push(d); }
      C.forEach((d, ci) => { const s = 0.5 + 0.9 * rnd() * rnd(), n = Math.round(110 * s), e = unit([d[2], 0.001, -d[0]]), f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], a0 = rnd() * TAU, sp = 3 + Math.floor(rnd() * 4);
        for (let i = 0; i < n; i++) { const a = rnd() < 0.6 ? a0 + Math.floor(rnd() * sp) / sp * TAU + gs() * 0.05 : rnd() * TAU, r = 0.017 * s * Math.pow(rnd(), 1.2); lamp(unit([0, 1, 2].map(k => d[k] + (e[k] * Math.cos(a) + f[k] * Math.sin(a)) * r)), 0.35 + 0.6 * Math.pow(rnd(), 3), 2.5); }
        C.map((c, j) => [dot3(c, d), j]).filter(c => c[1] !== ci && c[0] > 0.994).sort((a, b) => b[0] - a[0]).slice(0, 3).forEach(([k, j]) => { if (j < ci) return; const m = Math.round(Math.acos(k) * RG * 16), w = gs() * 0.012; for (let i = 0; i < m; i++) { const u = (i + 0.6 * rnd()) / m, v = Math.sin(u * Math.PI) * w; lamp(unit([0, 1, 2].map(q => mix(d[q], C[j][q], u) + e[q] * v)), 0.26 + 0.25 * rnd(), 2.5); } }); }); }
    const N = A.length / 4; root.userData.lamps = N;
    points(geoOf([["position", new Float32Array(N * 3), 3], ["aA", A, 4], ["aB", B, 4]]), `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec3 vK; void main() { vec3 p = aA.xyz * ${F(RG + 0.05)}, V = normalize(uCam - p); float fc = dot(V, aA.xyz); if (fc < .02) HIDE float t = uS - aA.w, e = smoothstep(0., .5, t); if (e < .01) HIDE vec4 g = pj(p); if (g.w < 1. || abs(g.x) > g.w * 1.05 || abs(g.y) > g.w * 1.05) HIDE float ds = length(uCam - p), w = .055 + .055 * aB.x, px = w / (ds * uPx), s = max(px * 2., 1.7); gl_Position = g; gl_PointSize = min(s, 22.); vec3 h = side(p.x * .5), k = aB.z > 2.2 ? mix(GOLD, vec3(1., .85, .6), .3) : aB.z > 1.5 ? mix(vec3(1., .78, .50), vec3(.75, .86, 1.), step(.7, aB.y)) * .55 : mix(h, vec3(1., .90, .74), .12 + .40 * aB.y * aB.y); float a = aB.x * (.75 + .25 * sin(uT * (1. + 3. * aB.y) + aB.y * 90.)) * smoothstep(.02, .22, fc) * min(1., px * px * 1.4 + .30); vK = k * a * e * (1. + 3. * exp(-t * 2.2)) * (1. + .9 * uBeat * step(.5, aB.z) * step(aB.z, 1.5)) * dimL(p) * .30 * uLight; }`,
      `in vec3 vK; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float a = (1. - r) * (1. - r); o = vec4(vK * a * 1.7, 0.); }`, { blend: 1, order: 5 });
    // the shine of each town on the air over it, and of the road that goes round
    const Q = [], R = []; T.forEach(t => { const d = lift(t[0], t[1]); Q.push(...d, onAt(d) + 0.2); R.push((t[3] ? 1.25 : 1.0) * (0.8 + 0.75 * t[2]), t[3] ? 0.028 : 0.010 + 0.016 * t[2]); }); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", Q, 4], ["aB", R, 2]], T.length);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}out vec2 vP; flat out vec3 vK; void main() { vec3 n = aA.xyz, r = normalize(cross(vec3(0., 1., 0.), n)), p = n * ${F(RG + 0.12)}; float fc = dot(normalize(uCam - p), n), t = uS - aA.w, e = sm5(t / 1.2); if (fc < .02 || e < .01) HIDE vP = position.xy; vK = side(p.x * .5) * aB.y * e * (1. + 1.8 * exp(-t * 1.6)) * (1. + .6 * uBeat) * dimL(p) * smoothstep(.02, .3, fc) * uLight; gl_Position = pj(p + (r * position.x + cross(n, r) * position.y) * aB.x * 1.9); }`, `in vec2 vP; flat in vec3 vK; void main() { float r = dot(vP, vP); if (r > 1.) discard; o = vec4(vK * pow(1. - r, 3.), 0.); }`, { blend: 1, order: 4 });
    // what travels on the roads
    const X = [], Y = [], Z = []; for (let i = 0; i < 1500; i++) { const e = E[Math.floor(rnd() * E.length)], a = T[e[0]], b = T[e[1]], f = rnd() < 0.5; X.push(f ? a[0] : b[0], f ? a[1] : b[1], f ? b[0] : a[0], f ? b[1] : a[1]); Y.push(rnd(), (0.25 + 0.2 * rnd()) / Math.max(0.6, e[2]), f ? e[3] : -e[3], onAt(lift(a[0], a[1])) + 2); }
    points(geoOf([["position", new Float32Array(1500 * 3), 3], ["aA", X, 4], ["aB", Y, 4]]), `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec3 vK; void main() { float e = smoothstep(0., 1., uS - aB.w); if (e < .01) HIDE float u = fract(aB.x + uT * aB.y); vec2 d = aA.zw - aA.xy, q = aA.xy + d * u + vec2(-d.y, d.x) * sin(u * 3.14159) * aB.z; float a2 = dot(q, q) + ${F(ED * ED)}, tt = (${F(ED * ED)} - sqrt(max(${F(ED ** 4, 1)} - a2 * ${F(ED * ED - RG * RG)}, 0.))) / a2; vec3 p = vec3(q * tt, ${F(ED)} * (1. - tt)) * 1.002; gl_Position = pj(p); float px = .11 / (length(uCam - p) * uPx); gl_PointSize = clamp(px * 2., 2., 14.); vK = mix(side(p.x * .5), vec3(1., .95, .88), .6) * e * .9 * smoothstep(0., .1, u) * smoothstep(1., .9, u) * dimL(p) * uLight; }`, `in vec3 vK; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; o = vec4(vK * (1. - r) * (1. - r) * 1.6, 0.); }`, { blend: 1, order: 6 }); }

  // ----- the earth at night, under the moon: seas, lands, mountains; the clouds over it; the thin air round it, and the dawn on its rim
  { const ball = (R, m, n) => { const P = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const a = i / m * TAU, b = j / n * Math.PI; P.push(Math.sin(b) * Math.cos(a) * R, Math.cos(b) * R, Math.sin(b) * Math.sin(a) * R); if (i < m && j < n) { const e = j * (m + 1) + i; I.push(e, e + 1, e + m + 2, e, e + m + 2, e + m + 1); } } return geoOf([["position", P, 3]], I); };
    const TRI = `float tri(vec3 p, vec3 w, float s, float k) { float r = 0.; if (w.x > 0.) r += fb(p.yz * s + k) * w.x; if (w.y > 0.) r += fb(p.zx * s + k + 13.) * w.y; if (w.z > 0.) r += fb(p.xy * s + k + 29.) * w.z; return r; }
`;
    mesh(ball(RG, 160, 110), `in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = pj(vW); }`, `in vec3 vW; ${SUNW}${TRI}void main() { vec3 n = normalize(vW), V = normalize(uCam - vW), w = max(pow(abs(n), vec3(4.)) - .035, 0.); w /= w.x + w.y + w.z; float a = tri(n, w, 5., 3.), b = tri(n, w, 16., 7.), c = tri(n, w, 52., 11.); float hd = n.z > 0. ? hrt(rsc(vW)) * ${F(HS)} : 9.; float in1 = smoothstep(1.2, -.6, hd + (b - .5) * 5. + (a - .5) * 6.); float ld = a + (b - .5) * .30 + (c - .5) * .10, land = smoothstep(.505, .530, mix(ld, .62 + .2 * (b - .5), in1 * .96)); float b2 = tri(n + vec3(.004, .004, 0.), w, 52., 11.), rl = clamp((c - b2) * 1.6 + (tri(n + vec3(.010, .010, 0.), w, 16., 7.) - b) * 3.2, -.7, .7); float d1 = tri(n, w, 150., 17.), d2 = tri(n + vec3(.0016, .0016, 0.), w, 150., 17.); rl = clamp(rl + (d1 - d2) * 1.3, -.8, .8); vec3 lc = mix(vec3(.055, .075, .085), vec3(.12, .125, .135), smoothstep(.45, .75, b)); lc = mix(lc, vec3(.24, .27, .34), smoothstep(.60, .86, b + .20 * (c - .5) + .25 * abs(n.y) - .10)) * (.80 + .45 * d1); vec3 sc = vec3(.010, .024, .052) + vec3(.0, .018, .028) * smoothstep(.44, .52, ld);
  float m = max(dot(n, MOON), 0.); vec3 k = mix(sc, lc * (1. - rl * 1.3), land) * (.08 + .40 * m); vec3 R = reflect(-V, normalize(n + (vec3(b, c, a) - .5) * .05 * (1. - land))); k += vec3(.16, .21, .30) * (1. - land) * (pow(max(dot(R, MOON), 0.), 60.) * .55 + pow(max(dot(R, MOON), 0.), 8.) * .05); vec3 A = uG.xyz - vW, B = uR.xyz - vW; k += (mix(vec3(.10, .12, .15), lc * 2.4 * (1. - rl), land) + .03) * (GOLD * uG.w * max(dot(normalize(A), n), 0.) * 1.7 / (1. + dot(A, A) * .22) + ROSE * uR.w * max(dot(normalize(B), n), 0.) * 1.7 / (1. + dot(B, B) * .22));
  float on = smoothstep(0., 1., uS - ${F(T_WARM + 0.4)} - distance(vW, vec3(${MID.map(e => F(e * RG)).join(", ")})) / 3.); k += side(vW.x * .5) * (land * (lc * 1.6 + .02) * (1. - rl)) * smoothstep(.6, -2.5, hd) * on * .22; float dn = smoothstep(-.10, .30, dot(n, SUN2)) * uDay; k += mix(sc * 6., lc * 3., land) * dn * vec3(1., .75, .55) * .35; float fr = pow(1. - max(dot(n, V), 0.), 3.5); k += (vec3(.05, .13, .30) * .30 + .30 * mix(vec3(.10, .25, .55), vec3(1., .55, .34), smoothstep(-.35, .15, dot(n, SUN2))) * smoothstep(-.65, .15, dot(n, SUN2)) * uDay * 1.5) * fr; o = vec4(k * dimL(vW) * uLight, 1.); }`, { order: 0 });
    mesh(ball(RG + 0.55, 120, 80), `in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = pj(vW); }`, `in vec3 vW; ${SUNW}${TRI}void main() { vec3 n = normalize(vW), V = normalize(uCam - vW); if (dot(n, V) < 0.) discard; float ca = cos(uT * .006), sa = sin(uT * .006); vec3 q = vec3(n.x * ca + n.z * sa, n.y, n.z * ca - n.x * sa); vec3 wq = max(pow(abs(q), vec3(4.)) - .035, 0.); wq /= wq.x + wq.y + wq.z; float a = tri(q * vec3(1., 1.8, 1.), wq, 6., 33.), b = tri(q * vec3(1., 1.5, 1.) + a * .25, wq, 19., 41.), c = tri(q, wq, 60., 47.); float d = smoothstep(.50, .78, a * .55 + b * .45 + (c - .5) * .16); float hd = n.z > 0. ? hrt(rsc(vW)) * ${F(HS)} : 9.; d *= 1. - .94 * smoothstep(3.2, -1.5, hd) * smoothstep(${F(T_WARM)}, ${F(T_WARM + 4)}, uS); float m = max(dot(n, MOON), 0.); vec3 k = vec3(.14, .17, .25) * (.05 + .30 * m) * (.6 + .8 * b); vec3 A = uG.xyz - vW, B = uR.xyz - vW; k += (GOLD * uG.w / (1. + dot(A, A) * .16) + ROSE * uR.w / (1. + dot(B, B) * .16)) * .28; vec2 cq = vec2(atan(q.x, q.z), q.y) * 7., cl = floor(cq), cf = fract(cq) - .5; float hs = h21(cl + floor(uT * 1.3 + h21(cl) * 9.)); k += vec3(.55, .62, 1.) * step(.93, hs) * smoothstep(.48, .05, length(cf)) * pow(max(sin(fract(uT * 1.3 + h21(cl) * 9.) * 25.), 0.), 3.) * smoothstep(.5, .9, d) * .8 * step(2., hd); k += mix(vec3(.4, .5, .8), vec3(1., .62, .42), smoothstep(-.3, .2, dot(n, SUN2))) * smoothstep(-.25, .3, dot(n, SUN2)) * uDay * .16; float al = d * .72 * smoothstep(.0, .25, dot(n, V)); o = vec4(k * al * dimL(vW) * uLight, al); }`, { blend: 1, order: 3 });
    // the air
    mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; uniform vec3 uCam; out vec3 vD; void main() { vec3 f = normalize(uCam), r = normalize(cross(abs(f.y) > .95 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), f)); vec3 w = (r * position.x + cross(f, r) * position.y) * 74.; vD = w; gl_Position = pj(w); }`, `in vec3 vD; ${SUNW}void main() { vec3 f = normalize(uCam), d = normalize(vD); float D = length(uCam), ap = ${F(RG)} / sqrt(max(D * D - ${F(RG * RG)}, 1.)) * D, x = (length(vD) - ap) / ap; if (x < -.02) discard; x = max(x, 0.); float s = dot(d, SUN2), dw = pow(smoothstep(-.1, 1., s), 2.) * uDay; vec3 k = vec3(.10, .30, .75) * exp(-x * 40.) * .22 + vec3(.05, .14, .42) * exp(-x * 13.) * .09; k += (mix(vec3(1., .46, .26), vec3(1., .86, .66), exp(-x * 60.)) * exp(-x * 38.) * .62 + mix(vec3(.35, .30, .75), vec3(1., .50, .34), exp(-x * 14.)) * exp(-x * 8.) * .12) * dw; o = vec4(k * smoothstep(.65, .4, x) * uLight, 0.); }`, { blend: 1, order: 2 });
    // the sun itself, on the edge of the world, at the last
    mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; ${NOISE}${SUNW}out vec2 vP; void main() { if (uDay < .3) HIDE vP = position.xy; vec3 f = normalize(uCam), d = normalize(SUN2 - f * dot(SUN2, f)), p = d * ${F(RG + 0.7)}; vec4 g = pj(p); float s = 30.; vec3 r = normalize(cross(vec3(0., 1., 0.), f)); gl_Position = pj(p + (r * position.x + cross(f, r) * position.y) * s); }`, `in vec2 vP; void main() { float r = length(vP), a = atan(vP.y, vP.x); float c = exp(-r * r * 1500.) * 6. + exp(-r * 24.) * .8 + exp(-r * 7.) * .10 * (.6 + .4 * vn(vec2(a * 10., 3.))); c *= smoothstep(1., .6, r) * smoothstep(.3, 1., uDay); o = vec4(vec3(1., .84, .62) * c * uLight, 0.); }`, { blend: 1, order: 7 }); }

  // ----- northern lights, standing round the top of the world, and fainter ones round the foot
  { const NA = 360, NV = 10, P = [], I = []; for (let q = 0; q < 3; q++) { const k0 = P.length / 3; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NA; i++) { P.push(i / NA, j / NV, q); if (i < NA && j < NV) { const k = k0 + j * (NA + 1) + i; I.push(k, k + 1, k + NA + 2, k, k + NA + 2, k + NA + 1); } } }
    mesh(geoOf([["position", P, 3]], I), `in vec3 position; ${NOISE}out vec3 vW; out vec3 vA; void main() { float a = position.x * 6.2831853, q = position.z, lt = (q > 1.5 ? -1.22 : 1.06 + .13 * q) + .055 * sin(a * 3. + uT * .10 + q * 2.) + .030 * sin(a * 7. - uT * .16) + .013 * sin(a * 17. + uT * .3); vec3 n = vec3(sin(a) * cos(lt), sin(lt), cos(a) * cos(lt)); vW = n * (${F(RG + 0.8)} + position.y * (5.2 + 2.2 * sin(a * 5. + uT * .2))); vA = position; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vA; void main() { float on = smoothstep(${F(T_LAND)}, ${F(T_LAND + 3)}, uS) * .85 + .15; float x = vA.x * 64., y = vA.y, ry = vn(vec2(x * 7., uT * .5 + vA.z * 9.)) * .6 + vn(vec2(x * 19., uT * .9)) * .4, big = smoothstep(.25, .75, vn(vec2(x * .5 + uT * .05, vA.z * 7.))); float a = smoothstep(0., .08, y) * exp(-y * 2.7) * (.25 + 1.1 * ry * ry) * big; vec3 k = mix(vec3(.08, .95, .55), mix(vec3(.45, .25, 1.), vec3(1., .22, .55), smoothstep(-8., 14., vW.x)), smoothstep(.10, .65, y)); o = vec4(k * a * on * .62 * uLight, 0.); }`, { blend: 1, order: 4 }); }

  // ----- the moon
  { const P = [], I = [], m = 48, n = 30; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const a = i / m * TAU, b = j / n * Math.PI; P.push(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); if (i < m && j < n) { const e = j * (m + 1) + i; I.push(e, e + 1, e + m + 2, e, e + m + 2, e + m + 1); } }
    mesh(geoOf([["position", P, 3]], I), `in vec3 position; out vec3 vN; void main() { vN = position; gl_Position = pj(position * 5.2 + vec3(-26., 82., -46.)); }`, `in vec3 vN; void main() { vec3 n = normalize(vN); float a = fb(n.xy * 3. + 5.), b = fb(n.xy * 9. + 2.); vec3 k = mix(vec3(.38, .40, .46), vec3(.95, .93, .90), smoothstep(.32, .62, a * .7 + b * .3)); o = vec4(k * (.03 + .85 * smoothstep(-.05, .7, dot(n, normalize(vec3(.62, .30, .72))))) * uLight, 1.); }`, { order: 0 }); }

  // ----- galaxies a long way off, that light up when the two are one; comets
  { const A = [], B = []; for (let i = 0; i < 40; i++) { const d = 260 + 380 * rnd(); A.push((rnd() - 0.5) * d * 1.5, (rnd() - 0.5) * d * 1.5, 40 - d, (0.012 + 0.030 * rnd() * rnd()) * d); B.push(rnd() * TAU, 0.18 + 0.8 * rnd(), rnd(), rnd()); } const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 4]], 40);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec2 vP; flat out vec4 vK; void main() { vP = position.xy; float c = cos(aB.x), s = sin(aB.x); vec2 q = vec2(position.x, position.y * aB.y) * aA.w; q = mat2(c, s, -s, c) * q; float e = sm5((uS - ${F(T_LAND + 4)} - aB.w * 3.) / 2.); vK = vec4(mix(vec3(.16, .20, .34), side(aA.x * .03) * .9 + vec3(.10, .07, .09), e) * (.5 + 1.3 * e + .3 * uBeat), aB.z); gl_Position = pj(aA.xyz + vec3(q, 0.)); }`, `in vec2 vP; flat in vec4 vK; void main() { float r = length(vP); if (r > 1.) discard; float a = atan(vP.y, vP.x), w = .5 + .5 * cos(2. * a + (vK.a > .5 ? 1. : -1.) * (5.5 * log(r + .05)) - uT * .12), f = (1. - r) * (1. - r); vec3 c = vK.rgb * f * (.12 + .9 * w * w) + mix(vK.rgb, vec3(1.), .4) * exp(-r * r * 60.) * .8; o = vec4(c * uLight, 0.); }`, { blend: 1, order: 2 });
    const Q = []; for (let i = 0; i < 9; i++) Q.push(rnd(), rnd(), rnd(), i); const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aA", Q, 4]], 9);
    mesh(h, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; flat out vec4 vK; void main() { float T = 5.5 + 4. * aA.y, u = fract(uT / T + aA.x), on = smoothstep(${F(T_LAND + 4)}, ${F(T_LAND + 6)}, uS); if (on < .01) HIDE vec3 d = normalize(vec3(aA.z > .5 ? 1. : -1., -.5 - .5 * aA.y, .1)), n = vec3(-d.y, d.x, 0.) / length(d.xy); vec3 c = vec3((aA.y - .5) * 60., (fract(aA.x * 7.) - .5) * 100., -45. - 30. * aA.z) + d * (u - .5) * 150.; vP = position.xy; vK = vec4(mix(side(c.x * .3), vec3(.7, .85, 1.), .45), on * smoothstep(0., .2, u) * smoothstep(1., .8, u)); gl_Position = pj(c + d * (position.x - 1.) * 9. + n * position.y * 1.3); }`, `in vec2 vP; flat in vec4 vK; void main() { float x = vP.x * .5 + .5, w = mix(.9, .10, x), a = exp(-vP.y * vP.y / (w * w) * 3.) * x * x * .4 * smoothstep(1., .96, x) + exp(-dot((vP - vec2(.93, 0.)) * vec2(7., 1.), (vP - vec2(.93, 0.)) * vec2(7., 1.)) * 14.) * 2.; o = vec4(vK.rgb * a * vK.a * uLight, 0.); }`, { blend: 1, order: 4 }); }

  // ----- the dark behind it all: a thin veil of light and far stars
  mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; out vec3 vD; void main() { gl_Position = vec4(position.xy, .99999, 1.); vec3 v = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = transpose(mat3(viewMatrix)) * v; }`, `in vec3 vD; vec3 sf(vec2 p, float n, float th) { vec2 i = floor(p * n), f = fract(p * n) - .5; float h = h21(i + n); if (h < th) return vec3(0.); vec2 c = (vec2(h21(i + 3.1), h21(i + 7.7)) - .5) * .7; float d = length(f - c) / (n * uPx); float k = fract(h * 91.); return mix(vec3(1., .82, .66), vec3(.66, .80, 1.), k) * exp(-d * d * .9) * (.15 + .9 * k * k * k) * (.8 + .2 * sin(uT * 2. + h * 600.)); }
void main() { vec3 d = normalize(vD); vec3 ad = abs(d); vec2 p = -d.z > max(ad.x, ad.y) * .9 ? d.xy / -d.z : ad.x > ad.y ? d.zy / ad.x + 7. : d.xz / ad.y + 13.; float b = p.y * .8 + p.x * .55, v = fb(p * 7. + 4.), w = fb(p * 17. + 21.); float band = exp(-b * b * 5.); vec3 c = vec3(.0035, .0045, .013) + vec3(.022, .016, .050) * band * v * v * 1.5 + vec3(.008, .030, .060) * smoothstep(.45, .8, w) * (1. - band) * .3 * smoothstep(.25, .8, -d.z); c += side(p.x * 6.) * uDay * .040 * smoothstep(.36, .8, v) * (.35 + band); c *= 1. - .5 * band * smoothstep(.52, .7, w); c += sf(p, 38., .60) + sf(p + 3., 90., .72) * .6; o = vec4(c * uLight, 1.); }`, { order: 1 });

  // ----- the two: a bright heart of light in a round glow
  { const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vP = position.xy * 7.; vI = aI; { vec3 d = q.xyz - uCam; float L = length(d); d /= L; float b = -dot(uCam, d), h = length(uCam + d * b); vA = q.w * (b < L ? smoothstep(42.5, 44.5, h) : 1.); if (vA < .01) HIDE } gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); gl_Position.z = -.98 * gl_Position.w; }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .6 * uWarm) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uWarm); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

  // ----- dust on the wind; sparks behind him; motes over the water in the morning, and petals on the wind
  { const A = [], B = []; const add = (n, k) => { for (let i = 0; i < n; i++) { A.push(rnd(), rnd(), rnd(), k); B.push(rnd(), rnd()); } }; add(1, 0); add(260, 1);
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
    LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== "X") return; const px = ((li ? 0.262 : -0.262) + (c - 2) * sp) * HS, pv = (0.735 + (2 - r) * sp - 0.552) * HS, q = 50 / ED; A.push(px * (1 - q), pv * (1 - q) * CE + 50 * SE, -pv * (1 - q) * SE + 50 * CE, T_LET + n++ / tot * (T_LETD - 0.7)); B.push(sp * HS * 0.41 * 0.57, rnd()); })); });
    const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.w) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * aB.x * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; p = vec3(p.x, p.y * ${F(CE, 6)} + p.z * ${F(SE, 6)}, p.z * ${F(CE, 6)} - p.y * ${F(SE, 6)}); vec3 w = mix(vec3(aA.x * 1.3, aA.y * 1.3 + 3., 64.), aA.xyz, e) + p; w.y += .08 * sin(uT * 1.3 + aB.y * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const RBEAD = 50, FW = [0, 0, 0];
  const CAM = [
    [0.0, 0, -2, 44, 9, 10, -0.7, 0.0],
    [5.5, 0, -2, 44, 9, 10, -0.5, -0.25],
    [T_MEET, 0, -2, 44, 7.6, 8.6, -0.12, -0.50],
    [T_WARM + 1.0, 0, -2, 44, 8.6, 9.6, 0.06, -0.55],
    [T_WARM + 4.2, 0, 2, 36, 16, 17, 0.34, -0.62],
    [T_LAND + 3.4, 0, 5, 24, 25, 27, 0.36, -0.42],
    [T_LIMB + 0.2, 0, 0, 0, 26.4, 30.5, 0.0, 0.0],
    [T_LET + 1.8, 0, 0, 0, 25.6, 29, 0.0, 0.0],
    [T_STILL + 0.3, 0, 0, 0, 26.4, 30.5, 0.0, 0.0],
    [T_GLOW, 0, 0, 0, 26.8, 31, 0.0, 0.0],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), k = sm((t - 4.6) / 3.4);
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [e[1], e[2], e[3]], c = [0, 1, 2].map(i => mix(c0[i], FW[i], wide));
    const az = mix(e[6], 0, wide) + 0.09 * Math.sin((t - T_STILL) * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], EL, wide);
    U.uFoc.value = D; let up = [0, 1, 0]; const pos = [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)];
    { const h = wayP(walkE(t)), m = 0.62 * (1 - sm((t - 6.0) / 2.6)) * (1 - wide); for (let i = 0; i < 3; i++) { const d = (h[i] - c[i]) * m; c[i] += d; pos[i] += d; } }
    if (k < 1 && wide < 1) {      // at first the eye flies behind him, low, with the ground under it and the edge of the world before it
      const e0 = walkE(t), n = wayD(e0), a = wayD(Math.max(0, e0 - 0.02)), b = wayD(Math.min(1, e0 + 0.02)), f = unit([0, 1, 2].map(i => b[i] - a[i])), sd = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]], d = Math.max(7 / tanH, 7 / tanV), m = (1 - k) * (1 - wide);
      const p0 = [0, 1, 2].map(i => n[i] * (RG + 1.5 + d * 0.30) - f[i] * d * 0.92 + sd[i] * d * 0.12), t0 = [0, 1, 2].map(i => n[i] * (RG + 2.0) + f[i] * 3);
      for (let i = 0; i < 3; i++) { pos[i] = mix(pos[i], p0[i], m); c[i] = mix(c[i], t0[i], m); up[i] = mix(up[i], n[i], m); } const l = Math.hypot(...pos), lo = RG + 5; if (l < lo) for (let i = 0; i < 3; i++) pos[i] *= lo / l; U.uFoc.value = mix(D, d, m);
    }
    camera.up.set(...unit(up)); return { pos, tgt: c, focus: U.uFoc.value, ap: 0, near: 2, wide, exp: 1.18, bloom: mix(0.20, 0.13, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), HR = HER.map(v => v * (RG + HUP)), met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.15 * Math.sin(t * 1.5), warm = sm((t - T_WARM) / 4.0), dim = 1 - 0.30 * warm;
    U.uG.value.set(g[0], g[1] + bob * 0.5, g[2], (1.3 + 0.5 * met + 0.15 * beat) * dim  * sm((t + 0.2) / 0.8)); U.uR.value.set(HR[0], HR[1] + 0.15 * Math.sin(t * 1.5 + 1.2 * (1 - near)), HR[2], (0.95 + 0.25 * near + 0.08 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
    U.uWarm.value = warm; U.uDay.value = sm((t - 16.5) / 5.5); U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [0.50, 0.70, 1.0], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV79(root, assets) {
  const glc = root.querySelector("#hv79-gl");
  const stage = makeStage(THREE, root.querySelector("#hv79-3d")), lmp = makeLamps(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, SKYI = (LANE + STEP) % N, GLAS = (SKYI + STEP) % N, VALL = (GLAS + STEP) % N, WRLD = (VALL + STEP) % N, CASC = (WRLD + STEP) % N, GLXY = (CASC + STEP) % N, RNGW = (GLXY + STEP) % N, HOME = (RNGW + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 66.5 ? vec3(.50, .70, 1.) : vI.z > 65.5 ? vec3(1., .80, .62) : vI.z > 64.5 ? vec3(.72, .58, 1.) : vI.z > 63.5 ? vec3(.66, .90, .80) : vI.z > 62.5 ? vec3(.62, .78, 1.) : vI.z > 61.5 ? vec3(.70, .92, .94) : vI.z > 60.5 ? vec3(.72, .84, .96) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 66.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 67. - vI.z;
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
      inst[k + 4] = i === HOME ? 67 : i === RNGW ? 66 : i === GLXY ? 65 : i === CASC ? 64 : i === WRLD ? 63 : i === VALL ? 62 : i === GLAS ? 61 : i === SKYI ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(lmp, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
