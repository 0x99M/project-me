import * as THREE from "three";
// /hearts-v100 "From Beside You": the eighty-seventh bead holds broken pieces lie everywhere in the night, and there is no sense in them. A small rose light is among them, and a gold light goes to her. At three places on his way the eye stands just where the pieces fall into line, and they are a world with its seas, a world with a ring, a moon. Not one piece has moved: each only lies nearer or farther on its own line of sight. When he is with her the eye comes round to where they look from, and all that is left falls into line too: a heart with one picture over all of it, gold on his side and rose on hers, small worlds about it, and sparks that are two fine lines. Then it is whole from everywhere. Morning comes. Last small white hearts settle on it: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeVista). Every finished bead is a picture.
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
// ---------- from beside you: a scene in three dimensions on the stage
// Broken pieces lie everywhere in the night and there is no sense in them. A gold light goes among them to a rose light, and at three places on his way the eye stands just where the pieces fall into line: a world with its seas, a world with a ring, a moon. Not one piece is moved; each lies on its own line of sight, nearer or farther and smaller or larger, so that from that one place they are whole.
// When he is with her the eye comes round to where they look from, and all that is left falls into line as well: a heart with one picture over all of it, gold on his side and rose on hers. Then it is whole from everywhere.
function makeVista(THREE, stage) {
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
  // ----- his way: round the worlds to her; the pace he goes at
  const HIS = [-2.2, -4, 2.4], HER = [2.2, -4, 2.4];

  const hrtJ = (x, y) => { x = Math.abs(x); if (x + y > 1) return Math.hypot(x - 0.25, y - 0.75) - 0.353553; const k = 0.5 * Math.max(x + y, 0); return Math.sqrt(Math.min(x * x + (y - 1) * (y - 1), (x - k) * (x - k) + (y - k) * (y - k))) * Math.sign(x - y); };
  // ----- the heart that the pieces are, seen from beside her
  const HZ = 10.5, HC = -3, hx = a => { const s = Math.sin(a), c = Math.max(0, -Math.cos(a)); return 1.36 * 16 * Math.sign(s) * Math.pow(Math.abs(s), 3 - 1.1 * c * c * (3 - 2 * c)); }, hy = a => 1.36 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) - 1.2;
  const RAD = new Float32Array(2049); { const Q = []; for (let i = 0; i <= 6000; i++) { const a = i / 6000 * TAU, x = hx(a), y = hy(a) - HC; Q.push([Math.atan2(y, x), Math.hypot(x, y)]); } for (let i = 0; i < Q.length - 1; i++) { let [a, r] = Q[i], [b, s] = Q[i + 1]; if (Math.abs(a - b) > 3) continue; if (a > b) [a, r, b, s] = [b, s, a, r]; for (let k = Math.ceil((a + Math.PI) / TAU * 2048); k <= (b + Math.PI) / TAU * 2048; k++) RAD[k] = mix(r, s, (k / 2048 * TAU - Math.PI - a) / (b - a || 1)); } for (let k = 0; k <= 2048; k++) if (!RAD[k]) RAD[k] = RAD[k - 1] || RAD[k + 1] || 20; }
  const hrtP = d => { const l = Math.hypot(d[0], d[1]), x = (Math.atan2(d[1], d[0]) + Math.PI) / TAU * 2048, i = Math.min(2047, Math.floor(x)), r = mix(RAD[i], RAD[i + 1], x - i); return [r * d[0], HC + r * d[1], HZ * Math.sign(d[2]) * Math.pow(Math.max(0, 1 - l * l), 0.46)]; };
  const NIGHT = `vec3 neb(vec3 d) { float an = atan(d.x, -d.z), s = smoothstep(-.6, .6, an); vec2 q = vec2(an, d.y) * 2.2; float a = fb(q * 1.3 + vec2(uT * .006, 2.)), b = fb(q * 2.6 + a * 2.2), e = fb(q * 6. + b * 2.); vec3 c = mix(vec3(.0014, .0024, .010), vec3(.004, .003, .013), s); float m = smoothstep(.38, .85, a * .55 + b * .55); vec3 k1 = mix(vec3(.010, .040, .085), vec3(.048, .014, .080), s), k2 = mix(vec3(.120, .055, .022), vec3(.130, .026, .062), s); c += m * mix(k1, k2, uDay) * (.55 + .9 * e); c += pow(m, 3.) * mix(vec3(.030, .070, .110), mix(vec3(.16, .085, .03), vec3(.16, .045, .08), s), uDay) * .8; return c; }
`;
  // ----- where the eye stands when each thing is whole: the first world, the second, the third, the heart
  const TS = [2.7, 4.9, 7.1, 11.5], AZS = [-3.45, -2.30, -1.15, 0], ELS = [0.14, -0.08, 0.20, 0.03], NS = 0.62;
  const ease = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]), e = u * u * (3 - 2 * u); return mix(K[i][1], K[i + 1][1], e); } return K[K.length - 1][1]; };
  const AZK = [[-0.6, -4.15]], ELK = [[-0.6, 0.34]]; TS.forEach((t, i) => { AZK.push([t - 0.12, AZS[i]], [t + 0.34, AZS[i]]); ELK.push([t - 0.12, ELS[i]], [t + 0.34, ELS[i]]); }); AZK.push([15.2, 0.50], [21.6, 0]); ELK.push([15.2, 0.17], [21.6, 0.04]);
  const FJ = AZS.map((a, i) => [Math.cos(ELS[i]) * Math.sin(a), Math.sin(ELS[i]), Math.cos(ELS[i]) * Math.cos(a)]), XJ = AZS.map(a => [Math.cos(a), 0, -Math.sin(a)]), YJ = FJ.map((f, i) => { const x = XJ[i]; return [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]]; });
  const RW = [12.5, 9.6, 10.5], C0 = [[-1, 13.5], [0, -15], [2, 13]].map(([x, y], j) => [0, 1, 2].map(k => XJ[j][k] * x + YJ[j][k] * y));
  // his way in time: he is before each world when it is whole
  const PATH = (() => { const on = (j, x, y, z) => [0, 1, 2].map(k => C0[j][k] + XJ[j][k] * x + YJ[j][k] * y + FJ[j][k] * z), Q = [[30, -4, -40], on(0, 24, -14, 12), on(0, 13, -6, 15), on(0, 0, -5, 15), on(0, -14, -9, 12), on(1, 20, 9, 10), on(1, 3, 3, 13), on(1, -13, 6, 12), on(2, 18, -13, 10), on(2, 2, -5, 13), [-15, -1, 9], HIS], N = 1500, P = [];
    for (let n = 0; n <= N; n++) { const x = Math.min(Q.length - 1.00001, n / N * (Q.length - 1)), i = Math.floor(x), u = x - i, a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)]; P.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u))); } return P; })();
  const walkE = t => Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO)));
  const wayP = e => { const x = Math.min(0.99999, Math.max(0, e)) * (PATH.length - 1), i = Math.floor(x), u = x - i; return [0, 1, 2].map(k => mix(PATH[i][k], PATH[i + 1][k], u)); };
  U.uC = { value: [0, 1, 2].map(() => new THREE.Vector4()) }; U.uV = { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }; U.uKs = { value: new THREE.Vector4() }; U.uSw = { value: new THREE.Vector4() }; U.uRo = { value: new THREE.Vector3() }; U.uEl = { value: new THREE.Vector2(27, 42) };
  const ANG = [-0.50, 2.95, 0.66];
  function set(t, asp, vh, vhNow) { const wd = sm((asp - 0.55) / 0.6), ex = mix(25.5, 47, wd), ey = mix(40, 25.5, wd); U.uEl.value.set(ex, ey); const now = look(t, asp, vh, vhNow).pos, ks = [], sw = [], ro = [];
    TS.forEach((T, j) => { U.uV.value[j].set(...(t < T ? look(T, asp, vh, vhNow).pos : now)); ks.push(sm((t - T - 0.10) / 0.5)); sw.push(t >= T + NS ? 1 : 0); ro.push(Math.max(0, t - T - NS)); });
    U.uKs.value.set(...ks); U.uSw.value.set(...sw);
    [0, 1, 2].forEach(j => { const r = ro[j], a = sm(r / 1.9), b = sm((t - 9.6 - 0.25 * j) / 2.6), up = C0[j].map((v, k) => k === 1 ? v + [31, -22, 11][j] * a : v * (1 + 0.5 * a)), h = [Math.sin(ANG[j]) * ex, Math.cos(ANG[j]) * ey - 2, [-10, -6, -8][j]]; if (wd > 0) h[0] *= mix(1, [1.45, 1.95, 1.32][j], wd), h[1] *= mix(1, [0.74, 0.86, 0.78][j], wd); const bob = 0.5 * Math.sin(t * 0.6 + j * 2) * b; U.uC.value[j].set(...up.map((v, k) => mix(v, h[k], b) + (k === 1 ? bob : 0)), RW[j] * mix(mix(1, [0.72, 0.8, 0.8][j], a), [0.58, 0.52, 0.60][j], b)); });
    U.uRo.value.set(...ro.map(r => 0.16 * r * sm(r / 2))); }
  const KN = `uniform vec4 uC[3], uKs, uSw; uniform vec3 uV[4], uRo; uniform vec2 uEl;
float n3(vec3 p) { float z = floor(p.z), f = p.z - z; f = f * f * (3. - 2. * f); return mix(vn(p.xy + z * 17.3), vn(p.xy + z * 17.3 + 17.3), f); }
float fb3(vec3 p) { return n3(p) * .50 + n3(p * 2.03 + 5.) * .26 + n3(p * 4.1 + 9.) * .15 + n3(p * 8.3 + 2.) * .09; }
vec3 gl(vec3 w, vec3 n) { vec3 a = uG.xyz - w, b = uR.xyz - w; float la = dot(a, a), lb = dot(b, b), q = 1. - .90 * sm5((uS - 11.) / 2.); return q * (GOLD * uG.w * (.16 + .84 * max(dot(a, n), 0.) / sqrt(la + .01)) * 6. / (1. + la * .030) + ROSE * uR.w * (.16 + .84 * max(dot(b, n), 0.) / sqrt(lb + .01)) * 5. / (1. + lb * .030)); }
// the light goes round with the eye, so that each world is lit from where it is whole
vec3 rnde(vec3 a) { vec2 s = normalize(uCam.xz + vec2(0., 1e-4)); return vec3(a.x * s.y + a.z * s.x, a.y, a.z * s.y - a.x * s.x); }
#define L1 rnde(vec3(-.50, .62, .60))
#define L3 rnde(vec3(.80, .20, .50))
// what shines in a smooth thing: a tall window on his side, a lower one on hers, the dark of the sky, the wheel of stars below
vec3 env(vec3 r) { float y = r.y; vec3 c = mix(mix(vec3(.030, .040, .085), vec3(.010, .014, .040), smoothstep(-.1, .7, y)), mix(vec3(.20, .13, .13), vec3(.07, .06, .12), smoothstep(-.2, .8, y)), uDay); c += mix(vec3(.05, .07, .16), vec3(.18, .09, .11), uDay) * exp(-abs(y + .12) * 7.); vec3 u = normalize(cross(vec3(0., 1., 0.), L1)), v = cross(L1, u); vec2 q = vec2(dot(r, u), dot(r, v)) / max(dot(r, L1), .01); float w = smoothstep(.40, .34, abs(q.x)) * smoothstep(.62, .54, abs(q.y)) * step(0., dot(r, L1)); w *= 1. - .75 * smoothstep(.035, .015, abs(q.x)) - .75 * smoothstep(.035, .015, abs(q.y - .05)); c += vec3(1., .93, .82) * w * 1.15; c += vec3(.75, .62, .85) * smoothstep(.93, .97, dot(r, normalize(L3))) * .55; return c; }
vec3 glint(vec3 w, vec3 r, float p) { vec3 a = uG.xyz - w, b = uR.xyz - w; return GOLD * uG.w * pow(max(dot(r, normalize(a)), 0.), p) * 2.4 / (1. + dot(a, a) * .012) + ROSE * uR.w * pow(max(dot(r, normalize(b)), 0.), p) * 2.4 / (1. + dot(b, b) * .012); }
`;
  // ----- the night, with worlds in it; and the morning
  mesh(geoOf([["position", [-1, -1, 0, 3, -1, 0, -1, 3, 0], 3]]), `in vec3 position; out vec3 vD; void main() { vD = transpose(mat3(viewMatrix)) * vec3(position.xy / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.); gl_Position = vec4(position.xy, .99995, 1.); }`,
    `in vec3 vD; ${KN}${NIGHT}vec3 ball(vec3 c, vec3 d, vec2 at, float r, vec3 k1, vec3 k2, float seed, float rg) { if (d.z > -.2) return c; vec2 q = (d.xy / -d.z - at) / r; float l = length(q); vec3 L = normalize(vec3(.75, .35, .45)); if (rg > .5) { vec2 m = vec2(q.x * .94 + q.y * .34, (q.y * .94 - q.x * .34) * 3.6); float a = length(m), b = smoothstep(1.35, 1.42, a) * smoothstep(2.25, 2.15, a) * (.45 + .55 * smoothstep(.3, .6, vn(vec2(a * 14., seed)))); if (l > 1. || m.y < 0.) c = mix(c, k2 * .9, b * .75); if (l < 1.) { float z = sqrt(1. - l * l); vec3 n = vec3(q, z); float lt = max(dot(n, L), 0.); vec2 u = vec2(q.x * .94 + q.y * .34, q.y * .94 - q.x * .34); vec3 k = mix(k1, k2, smoothstep(.3, .7, fb(vec2(u.x * 1.2, u.y * 7. + seed)))); c = k * (lt * 1.15 + .035); if (m.y < 0.) c = mix(c, k2 * .9, b * .85); } } else if (l < 1.) { float z = sqrt(1. - l * l); vec3 n = vec3(q, z); float lt = max(dot(n, L), 0.); vec3 k = mix(k1, k2, smoothstep(.35, .65, fb(q * 1.7 / (.4 + z) + seed))); c = k * (lt * 1.15 + .035); } else c += k2 * .10 * exp(-(l - 1.) * 5.); return c; }
void main() { vec3 d = normalize(vD); float an = atan(d.x, -d.z), s = smoothstep(-.5, .5, d.x); vec3 hz = mix(vec3(1., .46, .14), vec3(1., .22, .38), s), c = neb(d) * 1.2 + mix(vec3(.006, .010, .024), hz * .060, uDay) * (.4 + .6 * exp(-abs(d.y) * 2.)); for (int i = 0; i < 2; i++) { vec2 u = vec2(an, d.y) * (i < 1 ? 46. : 95.), g = floor(u), f = fract(u) - .5; float h = h21(g + float(i) * 31.); f -= (vec2(h21(g + 3.), h21(g + 7.)) - .5) * .7; c += mix(vec3(.6, .8, 1.), vec3(1., .85, .7), h21(g + 9.)) * step(.76, h) * exp(-dot(f, f) * (i < 1 ? 480. : 300.)) * (h - .6) * (i < 1 ? 2.4 : 1.) * (.7 + .3 * sin(uT * 2. + h * 90.)); }
  vec2 q = d.xy / max(.1, -d.z); c += hz * uDay * exp(-dot(q, q) * 10.) * .12 * (1. + .8 * uBeat); o = vec4(c * uLight, 1.); }`, { order: 7 });
  // ----- how a round thing is cut: cells in a disc, each a slab with a face, sides and a back
  const cells = (n, seg, RG) => { const S = [], out = []; for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n) * 0.96, a = i * 2.39996 + 0.7 * rnd(); S.push([r * Math.cos(a) + (rnd() - 0.5) * 0.9 / Math.sqrt(n), r * Math.sin(a) + (rnd() - 0.5) * 0.9 / Math.sqrt(n)]); }
    S.forEach((s, i) => { let P = []; for (let k = 0; k < 96; k++) P.push([Math.cos(k / 96 * TAU), Math.sin(k / 96 * TAU)]);
      S.forEach((q, j) => { if (i === j) return; const nx = q[0] - s[0], ny = q[1] - s[1], m = nx * (q[0] + s[0]) / 2 + ny * (q[1] + s[1]) / 2, O = []; P.forEach((a, k) => { const b = P[(k + 1) % P.length], da = a[0] * nx + a[1] * ny - m, db = b[0] * nx + b[1] * ny - m; if (da <= 0) O.push(a); if (da * db < 0) { const u = da / (da - db); O.push([mix(a[0], b[0], u), mix(a[1], b[1], u)]); } }); P = O; });
      if (P.length < 3) return; const E = []; P.forEach((a, k) => { const b = P[(k + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) return; const m = Math.max(1, Math.ceil(l / seg)); for (let q = 0; q < m; q++) E.push([mix(a[0], b[0], q / m), mix(a[1], b[1], q / m)]); });
      let cx = 0, cy = 0; E.forEach(p => { cx += p[0] / E.length; cy += p[1] / E.length; }); const r = Math.max(...E.map(p => Math.hypot(p[0] - cx, p[1] - cy))); out.push({ c: [cx, cy], E, r }); }); return out; };
  // each corner: put(disc place, layer 0 face, 1 side at the face, 2 side at the back, 3 back; how near the edge)
  const slab = (cell, RG, put, I, base) => { const n = cell.E.length, at2 = s => cell.E.map(p => [mix(cell.c[0], p[0], s), mix(cell.c[1], p[1], s)]); let v = base(); const b0 = v; RG.forEach(s => at2(s).forEach(p => put(p, 0, s))); put(cell.c, 0, 0); const q = (a, b, c, d) => I.push(a, b, d, a, d, c);
    for (let r = 0; r < RG.length - 1; r++) for (let i = 0; i < n; i++) q(b0 + r * n + i, b0 + r * n + (i + 1) % n, b0 + (r + 1) * n + i, b0 + (r + 1) * n + (i + 1) % n); { const r = b0 + (RG.length - 1) * n, m = b0 + RG.length * n; for (let i = 0; i < n; i++) I.push(r + i, r + (i + 1) % n, m); }
    v = base(); at2(1).forEach(p => put(p, 1, 1)); at2(1).forEach(p => put(p, 2, 1)); for (let i = 0; i < n; i++) q(v + i, v + n + i, v + (i + 1) % n, v + n + (i + 1) % n); v = base(); at2(1).forEach(p => put(p, 3, 1)); put(cell.c, 3, 0); for (let i = 0; i < n; i++) I.push(v + i, v + n, v + (i + 1) % n); };
  // how far along the eye's line a piece lies; never where it would hide another world when that is whole
  const far = (j, P, r) => { let bk = 1.2, bm = -9; for (let n = 0; n < 300 && bm < 0; n++) { const k = 1 + (mix(0.74, j === 3 ? 1.24 : 1.27, rnd()) - 1) * (1 + Math.max(0, n - 60) / 240 * 0.9); if (Math.abs(k - 1) < 0.035) continue; let m = 0; for (const D of [202, 252]) { const p = P.map((v, i) => FJ[j][i] * D * (j === 3 ? 1.148 : 1) * (1 - k) + v * k); for (let i = 0; i < j; i++) { const a = p.map((v, q) => v - FJ[i][q] * D), b = C0[i].map((v, q) => v - FJ[i][q] * D), la = Math.hypot(...a), lb = Math.hypot(...b), cs = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / la / lb; if (la < lb + RW[i] + r * k) m = Math.min(m, Math.acos(Math.min(1, cs)) - (RW[i] * (i === 1 ? 1.5 : 1)) / lb - r * k / la); } } if (m > bm) { bm = m; bk = k; } } return bk; };
  const hdirD = p => { const l = Math.min(0.9999, Math.hypot(p[0], p[1])), q = Math.hypot(p[0], p[1]) || 1; return [p[0] / q * l, p[1] / q * l, Math.sqrt(1 - l * l)]; };
  const SRF = `void wld(int k, vec3 s, out vec3 kl, out float h, out float au, out float em) { h = 0.; au = 0.; em = 0.; vec3 k0; if (k == 0) { vec3 k; vec3 q = s * 2.3 + 3.7; float c = fb3(q), ld = smoothstep(.505, .525, c), d = fb3(s * 6. + 11.), pl = smoothstep(.80, .90, abs(s.y) + .16 * (d - .5)); vec3 se = mix(vec3(.004, .030, .115), vec3(.016, .17, .30), smoothstep(.36, .51, c)); vec3 la = mix(vec3(.030, .13, .030), vec3(.32, .22, .085), smoothstep(.42, .62, d)); la = mix(la, vec3(.17, .11, .08), smoothstep(.62, .72, c)); k = mix(se, la, ld); k = mix(k, vec3(.30, .37, .46) * (.8 + .5 * d), pl); float cl = smoothstep(.52, .70, fb3(vec3(s.x * 3., s.y * 6., s.z * 3.) + vec3(uT * .03, 20., 0.) + d * .6)); k = mix(k, vec3(.46, .50, .58), cl * .8); h = ld * .2 + max(c - .5, 0.) * 3. + .35 * d * ld + cl * .5; au = max(au, (smoothstep(.496, .504, c) - smoothstep(.511, .519, c)) * (1. - cl));  kl = k; }
  else if (k == 1) { vec3 k; float w = fb3(s * 2.6 + 30.), y = s.y * 7. + 1.3 * (w - .5), bd = .5 + .5 * sin(y * 3.1), f2 = fb3(vec3(s.x * 3., s.y * 16. + 2. * w, s.z * 3.) + 7.); vec3 sp = normalize(vec3(.6, -.25, .75)); float dd = length((s - sp) * vec3(1., 1.9, 1.)), st = smoothstep(.36, .30, dd); float r = .5 + .5 * sin(dd * 46. - 6. * w); k = mix(vec3(.26, .050, .022), vec3(.60, .33, .15), clamp(bd * .7 + f2 * .9 - .25, 0., 1.)); k = mix(k, vec3(.34, .030, .050), smoothstep(.50, .70, f2) * (1. - bd)); k = mix(k, mix(vec3(.46, .045, .030), vec3(.80, .40, .22), r), st); h = f2 * .8 + r * st * .3; au = max(au, smoothstep(.030, .012, abs(dd - .335))); kl = k; }
  else { float d = fb3(s * 2.1 + 60.), f = fb3(s * 7. + 20.); kl = mix(vec3(.30, .29, .33), vec3(.085, .085, .125), smoothstep(.44, .58, d)) * (.72 + .6 * f); h = f * .5; for (int o = 0; o < 2; o++) { float z = o == 0 ? 3.2 : 7.5; vec3 p = s * z + 4., b = floor(p - .5); for (int i = 0; i < 8; i++) { vec3 g = b + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1); float r1 = h21(g.xy + g.z * 7.3), r2 = h21(g.yz + g.x * 5.1 + 3.); if (r1 < .35) continue; vec3 q = g + .5 + (vec3(r2, h21(g.zx + 9.), r1) - .5) * .6; float R = .22 + .26 * r2, l = length(p - q) / R; if (l > 1.7) continue; float rim = exp(-pow((l - 1.) * 6., 2.)), fl = smoothstep(1., .8, l); h += (rim * .9 - fl * .8) * (o == 0 ? 1. : .5); kl *= 1. + .55 * rim - .25 * fl; kl += vec3(.10, .10, .12) * smoothstep(1.7, 1., l) * (1. - fl) * .5; } } } }
vec3 bump(vec3 n, vec3 p, float h, float a) { vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * a * smoothstep(.40, .10, length(dx)) + 1e-7); }
vec3 shade(vec3 k, vec3 p, vec3 n, vec3 v, float au, float gs) { vec3 lt = mix(vec3(.11, .13, .22), vec3(.30, .22, .24), uDay) * (.65 + .35 * n.y) + vec3(1.05, .95, .86) * max(dot(n, normalize(L1)), 0.) + vec3(.35, .28, .50) * max(dot(n, normalize(L3)), 0.) * .5, g1 = gl(p, n), r = reflect(-v, n), rf = env(r); float fr = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.); vec3 c = k * (lt + g1); c = mix(c, rf, clamp(fr, 0., 1.) * .7) + rf * gs + glint(p, r, 45.) * .10; vec3 gd = vec3(1., .60, .20) * (rf * 1.5 + .16 + .30 * max(dot(n, normalize(L1)), 0.) + g1 * .22); return mix(c, gd, clamp(au, 0., 1.)); }
float vein(vec3 q, float d) { float w = vn(q.xy * 2. + q.z * 3.) - .5, x = (d + .10 * w) * 44. + w * 5., b = fract(x / 6.28318 * .5) - .5, f = fwidth(x) / 12.6; return smoothstep(.030 + f, .030, abs(b)) * smoothstep(.25, .05, f) * .85; }
// the cut sides of a piece: layers, hotter the deeper
vec3 cut(int k, vec3 q, float d, out float em) { float w = vn(q.xy * 2. + q.z * 3.) - .5, x = d + .10 * w, b = .5 + .5 * sin(x * 44. + w * 5.); em = 0.; if (k == 0) { em = smoothstep(.35, 1., x) * (.7 + .3 * b); return mix(mix(vec3(.13, .075, .045), vec3(.30, .17, .08), b), mix(vec3(.55, .11, .02), vec3(.95, .42, .08), smoothstep(.45, 1., x)), smoothstep(.22, .42, x)); } if (k == 1) { em = .35 * smoothstep(.5, 1., x); return mix(mix(vec3(.50, .24, .09), vec3(.28, .055, .03), b), vec3(.85, .55, .28), smoothstep(.3, .9, x) * .7); } if (k == 2) { float s = vn(q.xy * 9. + q.z * 11.); em = .4 * smoothstep(.55, 1., x) * s; return mix(vec3(.20, .20, .24) * (.7 + .5 * b), mix(vec3(.16, .05, .36), vec3(.55, .32, .85), s), smoothstep(.25, .40, x)); } float sx = smoothstep(-2., 2., q.x); em = .55 * smoothstep(.2, 1., x); return mix(mix(vec3(.30, .095, .010), vec3(.60, .27, .045), b), mix(vec3(.26, .012, .055), vec3(.66, .11, .20), b), sx); }
`.replace('k0;', 'k0 = s;');

  // ----- the three worlds in pieces
  { const A = [], B = [], D = [], I = [], base = () => A.length / 4; [22, 20, 24].forEach((n, j) => cells(n, 0.16).forEach(cl => { const d = hdirD(cl.c), P = [0, 1, 2].map(i => C0[j][i] + RW[j] * (XJ[j][i] * d[0] + YJ[j][i] * d[1] + FJ[j][i] * d[2])), k = far(j, P, cl.r * RW[j] + 3), q = rnd(); slab(cl, [1, 0.95, 0.72, 0.38], (p, l, e) => { A.push(p[0], p[1], l, e); B.push(cl.c[0], cl.c[1], k, j); D.push(q); }, I, base); }));
    mesh(geoOf([["position", A, 4], ["aB", B, 4], ["aD", D, 1]], I), `in vec4 position, aB; in float aD; ${NOISE}${KN}out vec3 vW, vS, vN; out vec3 vT; flat out int vK; void main() { int j = int(aB.w + .5); if (uSw[j] > .5) HIDE vec4 C = uC[j]; vec3 V = uV[j], f = normalize(V - C.xyz), x = normalize(cross(vec3(0., 1., 0.), f)), y = cross(f, x); float tm = acos(C.w / length(V - C.xyz)) / 1.570796, L = position.z; vec2 q = mix(position.xy, aB.xy, L > 1.5 ? .10 : 0.); float r = min(length(q), 1.), th = asin(r) * tm; vec2 u = r > 1e-4 ? q / r : vec2(0.); vec3 s = f * cos(th) + (x * u.x + y * u.y) * sin(th), P = C.xyz + s * C.w - V; float l = length(P), k = mix(aB.z, 1., uKs[j]); P *= k * (1. + (L > 1.5 ? .46 * C.w / l : 0.)); vW = V + P; vS = s; vN = s; vT = vec3(L, position.w, L < 1.5 ? 0. : 1.); vK = j; gl_Position = pj(vW); }`,
    `in vec3 vW, vS, vN; in vec3 vT; flat in int vK; ${KN}${SRF}void main() { vec3 v = normalize(uCam - vW), fn = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(fn, v) < 0.) fn = -fn; vec3 c; float al = exp(-pow((uS - TSK(vK) - .12) * 4., 2.)), sg = 1. - uKs[vK]; if (vT.x < .5) { vec3 k, n = normalize(vN); float h, au, em; wld(vK, normalize(vS), k, h, au, em); float ed = smoothstep(.955, .972, vT.y) * sg; n = bump(n, vW, h, .28); if (dot(n, v) < 0.) n = normalize(n - v * dot(n, v) * 1.02); c = shade(k, vW, n, v, max(au, ed), .05); c += vec3(1., .66, .25) * ed * al * 1.6; } else { float em; vec3 k = cut(vK, vS * 6. + vT.z * .6, vT.z, em); c = shade(k, vW, fn, v, max(smoothstep(.05, .02, vT.z), vein(vS * 6. + vT.z * .6, vT.z)), .06) + k * em * .55; } o = vec4(c * uLight, 1.); }`.replace('TSK(vK)', `(vK == 0 ? ${F(TS[0])} : vK == 1 ? ${F(TS[1])} : ${F(TS[2])})`), { order: 3 }); }
  // the same worlds, whole
  { const P = [], I = [], a = 72, b = 40; for (let i = 0; i <= b; i++) for (let j = 0; j <= a; j++) { const t = i / b * Math.PI, p = j / a * TAU; P.push(Math.sin(t) * Math.sin(p), Math.cos(t), Math.sin(t) * Math.cos(p)); } for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const k = i * (a + 1) + j, d = k + a + 1; I.push(k, d, d + 1, k, d + 1, k + 1); } const g = geoOf([["position", P, 3]], I, true); inst(g, [["aJ", [0, 1, 2], 1]], 3);
    mesh(g, `in vec3 position; in float aJ; ${NOISE}${KN}out vec3 vW, vS, vN; flat out int vK; void main() { int j = int(aJ + .5); if (uSw[j] < .5) HIDE float a = -uRo[j], cs = cos(a), sn = sin(a); vec3 s = position; vS = vec3(s.x * cs + s.z * sn, s.y, s.z * cs - s.x * sn); vN = s; vK = j; vW = uC[j].xyz + s * uC[j].w; gl_Position = pj(vW); }`,
    `in vec3 vW, vS, vN; flat in int vK; ${KN}${SRF}void main() { vec3 v = normalize(uCam - vW), n = normalize(vN), k; if (dot(n, v) < -.05) discard; float h, au, em; wld(vK, normalize(vS), k, h, au, em); n = bump(n, vW, h, .28); vec3 c = shade(k, vW, n, v, au, .05); c += vec3(.30, .45, .80) * pow(1. - max(dot(normalize(vN), v), 0.), 3.5) * .35 * smoothstep(0., 1.5, uRo[vK] * 8.); o = vec4(c * dimL(vW) * uLight, 1.); }`, { order: 2 }); }
  // the second world's ring, in pieces; those before it lie nearest the eye, those behind it farthest off
  { const A = [], B = [], I = [], NR = 17, TL = (() => { const f = FJ[1], x = XJ[1], y = YJ[1], n = [0, 1, 2].map(i => y[i] * 0.90 + f[i] * 0.34 + x[i] * 0.27), l = Math.hypot(...n), N = n.map(v => v / l), d = x[0] * N[0] + x[1] * N[1] + x[2] * N[2], e = x.map((v, i) => v - N[i] * d), m = Math.hypot(...e), X = e.map(v => v / m); return [N, X, [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]]]; })();
    for (let m = 0; m < NR; m++) for (let q = 0; q < 2; q++) { const a0 = (m + 0.5 * q) / NR * TAU, a1 = a0 + TAU / NR, r0 = q ? 1.70 : 1.36, r1 = q ? 2.12 : 1.70, am = (a0 + a1) / 2, dp = TL[1].map((v, i) => v * Math.cos(am) + TL[2][i] * Math.sin(am)), fr = dp[0] * FJ[1][0] + dp[1] * FJ[1][1] + dp[2] * FJ[1][2], k = fr > 0 ? mix(0.62, 0.71, rnd()) : mix(1.29, 1.40, rnd()), b0 = A.length / 4; for (let i = 0; i <= 10; i++) for (let j = 0; j < 2; j++) { A.push(mix(a0, a1, i / 10), j ? r1 : r0, i / 10, j); B.push(k); } for (let i = 0; i < 10; i++) { const a = b0 + i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    const v3 = p => "vec3(" + p.map(e => F(e, 5)).join(",") + ")"; mesh(geoOf([["position", A, 4], ["aB", B, 1]], I), `in vec4 position; in float aB; ${NOISE}${KN}out vec3 vW; out vec3 vT; void main() { vec3 d = ${v3(TL[1])} * cos(position.x) + ${v3(TL[2])} * sin(position.x), P = uC[1].xyz + d * position.y * uC[1].w - uV[1]; vW = uV[1] + P * mix(aB, 1., uKs.y); vT = vec3(position.y, position.zw); gl_Position = pj(vW); }`,
    `in vec3 vW, vT; ${KN}${SRF}void main() { vec3 v = normalize(uCam - vW), n = ${v3(TL[0])}; if (dot(n, v) < 0.) n = -n; float r = vT.x, b = vn(vec2(r * 46., 3.)), ga = smoothstep(.012, .006, abs(r - 1.70)); if (ga > .5 && uKs.y > .9) discard; vec2 e = min(vT.yz, 1. - vT.yz); float ed = max(smoothstep(.05, .03, e.y), smoothstep(.03, .018, e.x) * (1. - uKs.y)); vec3 k = mix(vec3(.13, .045, .035), vec3(.56, .33, .17), b) * (.75 + .5 * vn(vec2(r * 120., 5.))); k = mix(k, vec3(.30, .035, .07), smoothstep(.55, .75, vn(vec2(r * 21., 9.)))); vec3 c = shade(k, vW, n, v, ed, .05); c += k * .12; c += vec3(1., .66, .25) * ed * exp(-pow((uS - ${F(TS[1] + 0.12)}) * 4., 2.)) * 1.4; o = vec4(c * dimL(vW) * uLight, 1.); }`, { order: 3 }); }

  // ----- the heart, in pieces and whole: one picture goes over all of it, a great flower of gold lines about the two
  const MAND = `float pt(float a, float n, float r, float r0, float r1, float w, out float ins) { float sx = 6.28318 / n, u = abs(fract(a / sx) - .5) * sx * r, v = clamp((r - r0) / (r1 - r0), 0., 1.), hw = w * pow(sin(3.14159 * pow(v, .8)), .75); float d = u - hw, f = max(fwidth(d), .07); ins = smoothstep(f, -f, d) * step(r0, r) * step(r, r1); return d; }
float ln(float d, float w) { float f = max(fwidth(d), .02); return smoothstep(w + f, w - f * .3, abs(d)); }
void mand(vec2 p, float ed, out vec3 k, out float au, out float h) { vec2 q = p + vec2(0., 4.); float r = length(q), a = atan(q.x, q.y), i1, i2, d; au = 0.; h = 0.; float sx = smoothstep(-.5, .5, p.x), tn = .45; au = max(au, max(ln(r - 3.1, .07), max(ln(r - 7.6, .09), max(ln(r - 8.3, .05), max(ln(r - 13.2, .10), max(ln(r - 14., .05), ln(r - 20., .10)))))));
  if (r < 7.6) { d = pt(a, 12., r, 3.1, 7.5, .80, i1); tn = mix(.25, .95, i1); au = max(au, ln(d, .05) * step(3.1, r)); d = pt(a, 12., r, 3.7, 6.7, .42, i2); au = max(au, ln(d, .035) * step(3.7, r)); tn = mix(tn, .55, i2); h = i1 * .5 + i2 * .3; if (r < 3.1) { tn = .8; } }
  else if (r < 8.3) { float n = 44., u = (fract(a / 6.28318 * n) - .5) * 6.28318 / n * r; au = max(au, smoothstep(.24, .18, length(vec2(u, r - 7.95)))); tn = .1; }
  else if (r < 13.2) { d = pt(a + .0785, 20., r, 8.1, 13.0, 1.45, i2); tn = mix(.15, .40, i2); au = max(au, ln(d, .045)); d = pt(a, 20., r, 8.2, 12.3, .92, i1); tn = mix(tn, 1., i1); au = max(au, ln(d, .06)); float sn = 6.28318 / 20., u = (fract(a / sn) - .5) * sn * r, vv = r - 9.2; au = max(au, i1 * smoothstep(.06, .03, abs(u)) * step(9., r) * step(r, 11.6)); float vq = (r - abs(u) * .9) / .52; au = max(au, i1 * ln((fract(vq) - .5) * .42, .022) * step(8.9, r) * step(r, 11.4) * .75); h = i1 * .6 + i2 * .3; }
  else if (r < 14.) { float n = 76., u = (fract(a / 6.28318 * n) - .5) * 6.28318 / n * r; au = max(au, smoothstep(.27, .20, length(vec2(u, r - 13.6)))); tn = .1; }
  else if (r < 20.) { float n = 26., sn = 6.28318 / n, id = floor(a / sn), u = (fract(a / sn) - .5) * sn * r; vec2 e = vec2(u, r - 16.9); float an = atan(e.x, e.y), st = length(e) * (1. + .55 * pow(abs(sin(an * 4.)), .8)); tn = .22; float s1 = step(st, 1.55); tn = mix(tn, .95, s1); au = max(au, ln(st - 1.55, .06)); au = max(au, smoothstep(.34, .27, length(e))); d = pt(a + sn * .5, n, r, 14.1, 19.9, .85, i1); tn = mix(tn, .55, i1 * (1. - s1)); au = max(au, ln(d, .05) * (1. - s1)); h = s1 * .6 + i1 * .3; }
  else { float w = 1.35, y = (r - 20.) / w, row = floor(y), n = 46. + row * 3., u = (fract(a / 6.28318 * n + .5 * mod(row, 2.)) - .5) * 6.28318 / n * r, yy = (fract(y)) * w; float l = length(vec2(u, yy)); au = max(au, max(ln(l - 1.25, .05), ln(l - .70, .04))); tn = .30 + .5 * step(l, .7) + .25 * fract(row * .5) * 2.; h = smoothstep(1.3, .6, l) * .5; }
  float bd = smoothstep(.930, .940, ed); tn = mix(tn, .18, bd); au = mix(au, max(ln((ed - .945) * 20., .10), ln((ed - .985) * 20., .12)), bd); vec3 g = mix(mix(vec3(.30, .075, .004), vec3(.78, .34, .030), clamp(tn * 1.6, 0., 1.)), vec3(.95, .62, .17), smoothstep(.6, 1., tn)), e = mix(mix(vec3(.24, .006, .050), vec3(.74, .085, .20), clamp(tn * 1.6, 0., 1.)), vec3(.92, .32, .42), smoothstep(.6, 1., tn)); k = mix(g, e, sx); au *= .96; }
vec3 hrt(vec3 p, vec3 w, vec3 n, vec3 v, float ed, float seam, float al) { vec3 k; float au, h; mand(p.xy, ed, k, au, h); n = bump(n, w, h, .20); if (dot(n, v) < 0.) n = normalize(n - v * dot(n, v) * 1.02); vec3 c = shade(k, w, n, v, max(au, seam), .07); vec2 q = p.xy + vec2(0., 4.); c += k * k * (.10 + .55 * uBeat) * exp(-dot(q, q) * .005); c += vec3(1., .62, .30) * au * exp(-pow((uS - 12.2 - length(q) * .05) * 2.6, 2.)) * .9; c += vec3(1., .66, .25) * seam * al * 1.5; return c; }
`;
  { const A = [], H = [], HN = [], B = [], I = [], base = () => B.length / 4, nrm = p => { const e = 0.012, l = Math.hypot(p[0], p[1]), m = l > 0.97 ? 0.97 / l : 1, a = [p[0] * m, p[1] * m], x1 = hrtP(hdirD([a[0] + e, a[1]])), x0 = hrtP(hdirD([a[0] - e, a[1]])), y1 = hrtP(hdirD([a[0], a[1] + e])), y0 = hrtP(hdirD([a[0], a[1] - e])), X = x1.map((q, i) => q - x0[i]), Y = y1.map((q, i) => q - y0[i]), N = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], s = Math.hypot(...N) || 1; return N.map(q => q / s); };
    cells(54, 0.05).forEach(cl => { const P = hrtP(hdirD(cl.c)), k = far(3, P, cl.r * 25 + 4.5); slab(cl, [1, 0.95, 0.72, 0.45, 0.2], (p, l, e) => { const q = l > 1.5 ? [mix(p[0], cl.c[0], 0.10), mix(p[1], cl.c[1], 0.10)] : p; H.push(...hrtP(hdirD(q))); HN.push(...nrm(q)); A.push(l, e, Math.hypot(p[0], p[1])); B.push(k, 0, 0, 0); }, I, base); });
    mesh(geoOf([["position", H, 3], ["aN", HN, 3], ["aA", A, 3], ["aB", B, 4]], I), `in vec3 position, aN, aA; in vec4 aB; ${NOISE}${KN}out vec3 vW, vP, vN; out vec4 vT; void main() { if (uSw.w > .5) HIDE vec3 V = uV[3], P = position - V; float l = length(P); P *= mix(aB.x, 1., uKs.w) * (1. + (aA.x > 1.5 ? 6.5 / l : 0.)); vW = V + P; vP = position; vN = aN; vT = vec4(aA, aA.x < 1.5 ? 0. : 1.); gl_Position = pj(vW); }`,
    `in vec3 vW, vP, vN; in vec4 vT; ${KN}${SRF}${MAND}void main() { vec3 v = normalize(uCam - vW), fn = normalize(cross(dFdx(vW), dFdy(vW))), c; if (dot(fn, v) < 0.) fn = -fn; float sg = 1. - uKs.w; if (vT.x < .5) c = hrt(vP, vW, normalize(vN), v, vT.z, smoothstep(.955, .972, vT.y) * sg, exp(-pow((uS - ${F(TS[3] + 0.12)}) * 4., 2.))); else { float em; vec3 k = cut(3, vP * .4 + vT.w, vT.w, em); c = shade(k, vW, fn, v, max(smoothstep(.05, .02, vT.w), vein(vP * .4 + vT.w, vT.w)), .06) + k * em * .15; } o = vec4(c * uLight, 1.); }`, { order: 3 });
    const Q = [], QN = [], E = [], J = [], a = 160, RR = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.68, 0.76, 0.83, 0.89, 0.93, 0.96, 0.98, 0.992, 0.998, 1]; [1, -1].forEach(z => { const b0 = E.length; RR.forEach(r => { for (let j = 0; j <= a; j++) { const t = j / a * TAU, p = [r * Math.cos(t), r * Math.sin(t)], h = hrtP(hdirD(p)), n = nrm(p); Q.push(h[0], h[1], r === 1 ? 0 : h[2] * z); QN.push(n[0], n[1], n[2] * z); E.push(r); } }); for (let i = 0; i < RR.length - 1; i++) for (let j = 0; j < a; j++) { const k = b0 + i * (a + 1) + j, d = k + a + 1; J.push(k, d, d + 1, k, d + 1, k + 1); } });
    mesh(geoOf([["position", Q, 3], ["aN", QN, 3], ["aE", E, 1]], J), `in vec3 position, aN; in float aE; ${NOISE}${KN}out vec3 vW, vP, vN; out float vE; void main() { if (uSw.w < .5) HIDE vec3 c = vec3(0., -4., 0.); vW = c + (position - c) * (1. + .030 * uBeat); vP = position; vN = aN; vE = aE; gl_Position = pj(vW); }`,
    `in vec3 vW, vP, vN; in float vE; ${KN}${SRF}${MAND}void main() { vec3 v = normalize(uCam - vW), c = hrt(vP, vW, normalize(vN), v, vE, 0., 0.); o = vec4(c * dimL(vW) * uLight, 1.); }`, { order: 1 }); }

  // ----- the small worlds, cut too; they are whole at the same moment as the heart
  { const M = 11, X = [], A = [], B = [], I = [], base = () => A.length / 4, TH = [-1.55, -1.12, 0.10, 1.12, 1.52, 1.95, 2.38, 3.55, 3.92, 4.30, -0.0]; TH.pop(); for (let i = 0; i < TH.length; i++) X.push(TH[i], 2.3 + 1.3 * rnd(), i, rnd()); cells(7, 0.3).forEach((cl, n) => slab(cl, [1, 0.93, 0.5], (p, l, e) => { A.push(p[0], p[1], l, e); B.push(cl.c[0], cl.c[1], n); }, I, base));
    const PL = `in vec4 aX; vec3 plc() { float a = aX.x + .05 * sin(uT * .3 + aX.z) * uSw.w; return vec3(sin(a) * uEl.x, cos(a) * uEl.y - 2., -6. + 8. * sin(aX.z * 2.4)) * (.97 + .12 * aX.w); }
`, SM = `vec3 smc(vec3 q, float id, out float h) { float sd = id * 3.7; int t = int(mod(id, 5.)); float bd = t == 1 || t == 4 ? fb(vec2(q.y * 5. + .6 * fb(q.xz * 2. + sd), sd)) : fb(q.xy * 2.3 + q.z * 1.7 + sd) * .65 + .35 * fb(q.zy * 5. + sd); h = bd; vec3 p1 = t == 0 ? vec3(.02, .10, .32) : t == 1 ? vec3(.36, .13, .05) : t == 2 ? vec3(.30, .03, .08) : t == 3 ? vec3(.04, .22, .15) : vec3(.24, .06, .20), p2 = t == 0 ? vec3(.30, .56, .60) : t == 1 ? vec3(.80, .54, .28) : t == 2 ? vec3(.80, .40, .38) : t == 3 ? vec3(.42, .62, .34) : vec3(.72, .34, .50); return mix(p1, p2, smoothstep(.34, .66, bd)); }
`;
    const g = geoOf([["position", A, 4], ["aB", B, 3]], I, true); inst(g, [["aX", X, 4]], TH.length);
    mesh(g, `in vec4 position; in vec3 aB; ${NOISE}${KN}${PL}out vec3 vW, vS; out vec3 vT; flat out float vI; void main() { if (uSw.w > .5) HIDE vec3 C = plc(), V = uV[3], f = normalize(V - C), x = normalize(cross(vec3(0., 1., 0.), f)), y = cross(f, x); float L = position.z, R = aX.y, hk = h21(vec2(aB.z * 3.1 + 1., aX.z * 7.7 + 2.)), k = mix(hk < .5 ? mix(.76, .95, hk * 2.) : mix(1.05, 1.28, hk * 2. - 1.), 1., uKs.w); vec2 q = mix(position.xy, aB.xy, L > 1.5 ? .1 : 0.); float r = min(length(q), 1.); vec3 s = f * sqrt(1. - r * r) + x * q.x + y * q.y, P = C + s * R - V; P *= k * (1. + (L > 1.5 ? .6 * R / length(P) : 0.)); vW = V + P; if (off(vW, R * 2.)) HIDE vS = s; vT = vec3(L, position.w, L < 1.5 ? 0. : 1.); vI = aX.z; gl_Position = pj(vW); }`,
    `in vec3 vW, vS, vT; flat in float vI; ${KN}${SRF}${SM}void main() { vec3 v = normalize(uCam - vW), fn = normalize(cross(dFdx(vW), dFdy(vW))), c; if (dot(fn, v) < 0.) fn = -fn; float h, em; if (vT.x < .5) { vec3 k = smc(normalize(vS), vI, h), n = normalize(vS); if (dot(n, v) < 0.) n = normalize(n - v * dot(n, v) * 1.02); c = shade(k, vW, n, v, smoothstep(.93, .95, vT.y) * (1. - uKs.w), .05); } else { vec3 k = cut(int(mod(vI, 3.)), vS * 3. + vT.z, vT.z, em); c = shade(k, vW, fn, v, 0., .05) + k * em * .8; } o = vec4(c * uLight, 1.); }`, { order: 3 });
    const P = [], J = [], a = 32, b = 18; for (let i = 0; i <= b; i++) for (let j = 0; j <= a; j++) { const t = i / b * Math.PI, p = j / a * TAU; P.push(Math.sin(t) * Math.sin(p), Math.cos(t), Math.sin(t) * Math.cos(p)); } for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const k = i * (a + 1) + j, d = k + a + 1; J.push(k, d, d + 1, k, d + 1, k + 1); } const g2 = geoOf([["position", P, 3]], J, true); inst(g2, [["aX", X, 4]], TH.length);
    mesh(g2, `in vec3 position; ${NOISE}${KN}${PL}out vec3 vW, vS, vN; flat out float vI; void main() { if (uSw.w < .5) HIDE vec3 C = plc(); float a = -.25 * max(uS - ${F(TS[3] + 0.62)}, 0.), cs = cos(a), sn = sin(a); vec3 s = position; vS = vec3(s.x * cs + s.z * sn, s.y, s.z * cs - s.x * sn); vN = s; vW = C + s * aX.y; vI = aX.z; gl_Position = pj(vW); }`,
    `in vec3 vW, vS, vN; flat in float vI; ${KN}${SRF}${SM}void main() { vec3 v = normalize(uCam - vW), n = normalize(vN); if (dot(n, v) < -.05) discard; float h; vec3 k = smc(normalize(vS), vI, h); o = vec4(shade(k, vW, n, v, 0., .05) * dimL(vW) * uLight, 1.); }`, { order: 2 }); }

  // ----- sparks everywhere, as it seems; from beside her they are two fine lines about the heart
  { const A = [], B = [], n = 860; for (let i = 0; i < n; i++) { const o = i % 5 < 3 ? 0 : 1, a = (i * 0.6180339887 % 1) * TAU, s = o ? 1.235 : 1.13; A.push(hx(a) * s, (hy(a) - HC) * s + HC + 0.4, 0, mix(0.70, 1.34, rnd())); B.push(rnd(), rnd(), o); } const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 3]], n);
    mesh(g, `in vec3 position; in vec4 aA; in vec3 aB; ${NOISE}${KN}out vec2 vP; flat out vec4 vC; void main() { vec3 V = uV[3], P = aA.xyz - V; float k = mix(aA.w, 1., uKs.w); vec3 c = V + P * k, f = normalize(uCam - c), x = normalize(cross(vec3(0., 1., 0.), f)), y = cross(f, x); c += x * 0.; float tw = .5 + .5 * sin(uT * (1.2 + 2. * aB.x) + aB.y * 40.), al = exp(-pow((uS - ${F(TS[3] + 0.3)}) * 1.6, 2.)), s = max((.17 + .15 * aB.x - .05 * aB.z) * k, length(uCam - c) * uPx * 1.2); vP = position.xy; vC = vec4(mix(mix(GOLD, ROSE, smoothstep(-1., 1., aA.x)), vec3(1., .9, .8), .25), (.35 + .5 * tw + 1.2 * al + .5 * uBeat) * smoothstep(0., 1.5, uS + .4)); gl_Position = pj(c + (x * position.x + y * position.y) * s * 1.7); }`,
      `in vec2 vP; flat in vec4 vC; void main() { float r = dot(vP, vP); if (r > 1.) discard; o = vec4((vC.rgb * exp(-r * 3.) + vec3(1.) * exp(-r * 22.)) * vC.a * (1. - r) * uLight, 0.); }`, { blend: 1, order: 9 }); }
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
  const CAM = [[0.0, 27, 34], [T_MEET, 27, 34], [T_GATH, 29, 36], [11.4, 31, 37], [12.4, 31, 37], [15.0, 31, 35], [T_LET + 1.8, 28.8, 30.6], [T_GLOW, 29.8, 31.6]];
  // the eye follows him softly: the middle of where he has been and where he will be
  const SOFT = []; for (let i = 0; i <= 200; i++) { const t = i / 200 * 11, s = [0, 0, 0]; let w = 0; for (let k = -12; k <= 12; k++) { const g = Math.exp(-k * k / 50), p = wayP(walkE(t + k * 0.11)); w += g; for (let j = 0; j < 3; j++) s[j] += p[j] * g; } SOFT.push(s.map(e => e / w)); }
  const soft = t => { const x = Math.min(199.999, Math.max(0, t / 11 * 200)), i = Math.floor(x); return [0, 1, 2].map(k => mix(SOFT[i][k], SOFT[i + 1][k], x - i)); };
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [1, 2]), wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[1] / tanH, e[2] / tanV), RBEAD / KQ, wide), w = soft(t), k = 0.72, m = sm((t - 6.8) / 2.0), up = sm((t - 10.0) / 5.0), sw = sm((t - T_STILL) / 3);
    const c = [0, 0, 0], az = mix(ease(AZK, t) + 0.10 * Math.sin((t - T_STILL) * 0.31) * sw, 0, wide), el = mix(ease(ELK, t) + 0.04 * Math.sin((t - T_STILL) * 0.23) * sw, 0, wide);
    camera.up.set(0, 1, 0); U.uFoc.value = D; return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D, ap: 0, near: 2, wide, exp: 1.15, bloom: mix(0.26, 0.17, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), HR = HER, met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.15 * Math.sin(t * 1.5), warm = sm((t - 13.4) / 3.0), dim = 1 - 0.30 * warm;
    U.uG.value.set(g[0], g[1] + bob * 0.5, g[2], (1.3 + 0.5 * met + 0.15 * beat) * dim  * sm((t + 0.2) / 0.8)); U.uR.value.set(HR[0], HR[1] + 0.15 * Math.sin(t * 1.5 + 1.2 * (1 - near)), HR[2], (0.95 + 0.25 * near + 0.08 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
U.uWarm.value = warm; U.uDay.value = sm((t - 13.4) / 3.0); U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    set(t, c.asp, st.vh, 1 / st.rn); return look(t, c.asp, st.vh, 1 / st.rn);
  }
  return { scene, camera, frame, depthCoc: true, edge: [0.60, 0.85, 1.0], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV100(root, assets) {
  const glc = root.querySelector("#hv100-gl");
  const stage = makeStage(THREE, root.querySelector("#hv100-3d")), vst = makeVista(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, SKYI = (LANE + STEP) % N, GLAS = (SKYI + STEP) % N, VALL = (GLAS + STEP) % N, WRLD = (VALL + STEP) % N, CASC = (WRLD + STEP) % N, GLXY = (CASC + STEP) % N, RNGW = (GLXY + STEP) % N, LMPS = (RNGW + STEP) % N, CRPT = (LMPS + STEP) % N, MRBL = (CRPT + STEP) % N, ORRY = (MRBL + STEP) % N, CHND = (ORRY + STEP) % N, PINW = (CHND + STEP) % N, WLDS = (PINW + STEP) % N, MIRR = (WLDS + STEP) % N, PLCE = (MIRR + STEP) % N, NOTS = (PLCE + STEP) % N, LNKS = (NOTS + STEP) % N, SLAN = (LNKS + STEP) % N, SHET = (SLAN + STEP) % N, HRGL = (SHET + STEP) % N, MWIN = (HRGL + STEP) % N, SHEL = (MWIN + STEP) % N, PNTG = (SHEL + STEP) % N, KNIT = (PNTG + STEP) % N, CUBE = (KNIT + STEP) % N, HEXA = (CUBE + STEP) % N, PEEL = (HEXA + STEP) % N, HOME = (PEEL + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 87.5 ? vec3(.60, .85, 1.) : vI.z > 86.5 ? vec3(.85, .65, 1.) : vI.z > 85.5 ? vec3(.75, 1., .70) : vI.z > 84.5 ? vec3(.55, .85, 1.) : vI.z > 83.5 ? vec3(1., .62, .50) : vI.z > 82.5 ? vec3(.50, .74, 1.) : vI.z > 81.5 ? vec3(1., .80, .72) : vI.z > 80.5 ? vec3(.86, .66, 1.) : vI.z > 79.5 ? vec3(1., .86, .42) : vI.z > 78.5 ? vec3(.62, .74, 1.) : vI.z > 77.5 ? vec3(1., .62, .24) : vI.z > 76.5 ? vec3(.46, 1., .78) : vI.z > 75.5 ? vec3(.40, .72, 1.) : vI.z > 74.5 ? vec3(.72, .62, 1.) : vI.z > 73.5 ? vec3(1., .86, .60) : vI.z > 72.5 ? vec3(.72, .56, 1.) : vI.z > 71.5 ? vec3(.42, .76, 1.) : vI.z > 70.5 ? vec3(1., .50, .42) : vI.z > 69.5 ? vec3(1., .78, .36) : vI.z > 68.5 ? vec3(.40, .92, .95) : vI.z > 67.5 ? vec3(1., .66, .42) : vI.z > 66.5 ? vec3(.50, .70, 1.) : vI.z > 65.5 ? vec3(1., .80, .62) : vI.z > 64.5 ? vec3(.72, .58, 1.) : vI.z > 63.5 ? vec3(.66, .90, .80) : vI.z > 62.5 ? vec3(.62, .78, 1.) : vI.z > 61.5 ? vec3(.70, .92, .94) : vI.z > 60.5 ? vec3(.72, .84, .96) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 87.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 88. - vI.z;
    vec3 rc = k < 1.5 ? vec3(0., 0., 1024.) : k < 5.5 ? vec3(1024. + mod(k - 2., 2.) * 512., floor((k - 2.) / 2.) * 512., 512.) : vec3(mod(k - 6., 8.) * 256., 1024. + floor((k - 6.) / 8.) * 256., 256.);
    vec2 uv = vec2(rc.x + (.5 + vQ.x * 0.47) * rc.z, 4096. - rc.y - (.5 - vQ.y * 0.47) * rc.z) / vec2(2048., 4096.);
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
      inst[k + 4] = i === HOME ? 88 : i === PEEL ? 87 : i === HEXA ? 86 : i === CUBE ? 85 : i === KNIT ? 84 : i === PNTG ? 83 : i === SHEL ? 82 : i === MWIN ? 81 : i === HRGL ? 80 : i === SHET ? 79 : i === SLAN ? 78 : i === LNKS ? 77 : i === NOTS ? 76 : i === PLCE ? 75 : i === MIRR ? 74 : i === WLDS ? 73 : i === PINW ? 72 : i === CHND ? 71 : i === ORRY ? 70 : i === MRBL ? 69 : i === CRPT ? 68 : i === LMPS ? 67 : i === RNGW ? 66 : i === GLXY ? 65 : i === CASC ? 64 : i === WRLD ? 63 : i === VALL ? 62 : i === GLAS ? 61 : i === SKYI ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
      if (i === KNIT) b += out * (0.8 + 0.3 * Math.sin(clock * 0.52 + 82));
      if (i === CUBE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.58 + 83));
      if (i === HEXA) b += out * (0.8 + 0.3 * Math.sin(clock * 0.54 + 84));
      if (i === PEEL) b += out * (0.8 + 0.3 * Math.sin(clock * 0.50 + 85));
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
    stage.draw(vst, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
