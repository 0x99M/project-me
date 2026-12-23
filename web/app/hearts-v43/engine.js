import * as THREE from "three";
// /hearts-v43 "The Marbling": the thirtieth bead holds a table by a window and on it a tray of water sprinkled with pale colours. A gold brush lets a drop fall on the water and it spreads into a round, alone; a rose brush the same, a little way off. They take turns, drop after drop, and the rounds grow until they touch and run together: one round, gold in one half and rose in the other. Then the two brushes turn over, set their handles side by side at the top and draw down through the middle together, and the round is a heart; fine pale drops write an M and an S in it. After a touch the view pulls back: the table is inside a glass bead on the outline of a giant heart.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeMarbling). Every finished bead (kinds 2 to 30, the storm of /hearts-v13 to the aurora of /hearts-v42) is a picture of how its story ended, cut from one sheet; the rest are empty glass, and stay empty rings however small they are seen.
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
// ---------- the marbling: a scene in three dimensions on the stage
// A table by a window, and on it a long tray of water, its surface sprinkled with pale colours. Behind the tray two small pots of paint, gold and rose, a brush standing in each.
// The gold brush comes over the water alone and lets a drop fall: it spreads into a round. The rose brush, alone, the same, a little way off.
// Then they take turns, drop after drop into the middle of their own rounds; the rounds grow until they touch, press against each other, and are one round, gold in one half and rose in the other.
// The two brushes turn over, set their handles' ends side by side at the top of the round, and draw down together through the line where gold meets rose: the round becomes a heart.
// Fine pale drops fall along an M and an S. The paint is floated and moved as marbled paper is really made: each drop pushes all that lies on the water outward, the drawn line drags it along.
function makeMarbling(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const cl = x => Math.min(1, Math.max(0, x));
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const F = (x, n) => x.toFixed(n == null ? 4 : n);

  // ----- the moments of the story: each brush's first drop; they take turns; the rounds touch; the handles touch the water; the line is drawn; the letters; all is still; it glows
  const T_0 = [1.6, 4.8], T_LEAN = 7.6, T_TW = 12.6, T_LIMB = 16.3, T_LET = 17.5, T_STILL = 21.6, T_GLOW = 24.4, T_BEAT = 26.05;
  // the tray's inside (half its width and length), its wall, the water's height; where the two rounds are dropped; the line drawn through them
  const TX = 2.6, TZ = 3.8, TW = 0.16, TH = 0.24, WY = 0.16, CX = 0.74, CZ = -0.55, ZS = -3.0, ZE = 2.9, SS = 1.25, LS = 0.72, RBEAD = 4.9, JT = 0.84, JB = 1.08, JX = 1.25;
  const HOV = 0.95, BL = 1.92, JAR = [[-1.3, -4.95], [1.3, -4.95]];

  // ----- every drop that falls: where, how much paint (its radius squared), when it touches the water, which paint (two shades of each, so that the rings show)
  const DROPS = [];
  [0, 0.9, 1.8].forEach((dt, i) => DROPS.push([-CX, CZ, 0.13, T_0[0] + dt, i % 2]));
  [0, 0.9, 1.8].forEach((dt, i) => DROPS.push([CX, CZ, 0.13, T_0[1] + dt, 2 + i % 2]));
  for (let i = 0; i < 10; i++) { const k = i % 2; DROPS.push([k ? CX : -CX, CZ, 0.30 - 0.022 * i, T_LEAN + 0.34 * i, k * 2 + ((i >> 1) + 1) % 2]); }
  const ND = DROPS.length, FALL = 0.24, SPREAD = 1.15;
  // how wide the water between the two rounds still is: the inner edge of the first gold round, pushed by every drop since
  const r2At = (d, t) => { const u = cl((t - d[3]) / SPREAD); return d[2] * (1 - Math.pow(1 - u, 3)); };
  const gapAt = t => { let x = -CX + Math.sqrt(r2At(DROPS[0], t)); for (let j = 1; j < ND; j++) { const d = DROPS[j], r2 = r2At(d, t); if (r2 <= 0) continue; const dx = x - d[0]; x = d[0] + Math.sign(dx) * Math.sqrt(dx * dx + r2); } return -2 * x; };
  let T_MEET = T_LEAN; while (T_MEET < T_TW - 2 && gapAt(T_MEET) > 0.07) T_MEET += 0.02;

  // ----- the letters (x to the right, y up, in the heart's own measure), set on the water
  const through = (pts, per) => { const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out; };
  const LSC = 0.112, LZ = -0.50, Wd = p => [p[0] * LSC, LZ - p[1] * LSC];
  const M_PTS = [[-11.0, -1.9], [-11.0, 5.9], [-7.8, 0.9], [-4.6, 5.9], [-4.6, -1.9]].map(Wd);
  const S_PTS = through([[10.5, 4.4], [8.9, 5.8], [6.7, 5.5], [5.5, 4.0], [6.3, 2.6], [8.0, 1.9], [9.7, 1.1], [10.4, -0.4], [9.4, -1.6], [7.2, -1.9], [5.5, -0.8]].map(Wd), 4);
  const along = (pts, step) => { const out = []; let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry; while (s < l) { out.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s += step; } carry = s - l; }
    out.push(pts[pts.length - 1].slice()); return out; };

  // ----- a smooth way through rows of numbers (the first is the second it holds at), that never goes past the next row and back; lg: which numbers are sizes
  function track(K, t, lg) {
    const n = K.length, NC = K[0].length; if (t <= K[0][0]) return K[0]; if (t >= K[n - 1][0]) return K[n - 1];
    let k = 0; while (K[k + 1][0] < t) k++;
    const a = K[Math.max(0, k - 1)], b = K[k], c = K[k + 1], d = K[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const L = lg && lg.indexOf(i) >= 0, f = L ? Math.log : x => x, A0 = f(a[i]), B0 = f(b[i]), C0 = f(c[i]), D0 = f(d[i]);
      let m1 = (C0 - A0) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D0 - B0) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C0 - B0; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B0 + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * C0 + (u3 - u2) * m2;
      out.push(L ? Math.exp(v) : v);
    }
    return out;
  }

  // ----- where each brush is. Each row: the second; where its working end is (x, height, z); how far it leans to its own side; how far it is turned over (0 hair down, 1 handle down); how far it leans toward the eye
  const WAY = [0, 1].map(k => { const sg = k ? 1 : -1, J = JAR[k], t0 = k ? 3.5 : 0.3, rows = [
      [0, J[0], 0.30, J[1], 0.28, 0, 0.12], [t0, J[0], 0.30, J[1], 0.28, 0, 0.12],
      [t0 + 0.5, sg * 1.25, 1.55, -3.1, 0.40, 0, 0.35], [t0 + 0.95, sg * CX, HOV, CZ, 0.45, 0, 0.45]];
    if (!k) rows.push([3.6, sg * CX, HOV, CZ, 0.45, 0, 0.45], [4.2, sg * 2.05, 1.2, -1.5, 0.55, 0, 0.45], [6.9, sg * 2.05, 1.2, -1.5, 0.55, 0, 0.45], [7.35, sg * CX, HOV, CZ, 0.45, 0, 0.45]);
    rows.push([11.0, sg * CX, HOV, CZ, 0.45, 0, 0.45], [11.6, sg * 0.6, 1.7, -2.3, 0.25, 0.5, 0.3], [12.25, sg * 0.075, 0.70, ZS, 0.22, 1, -0.30],
      [T_TW, sg * 0.075, WY - 0.03, ZS, 0.22, 1, -0.30], [T_LIMB, sg * 0.075, WY - 0.03, ZE, 0.22, 1, -0.30], [T_LIMB + 0.4, sg * 0.3, 0.9, ZE + 0.1, 0.25, 1, -0.2],
      [T_LET - 0.3, sg * 0.98, 1.05, -0.45, 0.50, 0, 0.45], [T_LET + 3.0, sg * 0.98, 1.05, -0.45, 0.50, 0, 0.45],
      [T_LET + 3.9, J[0], 1.4, J[1] + 0.3, 0.32, 0, 0.2], [T_LET + 4.5, J[0], 0.30, J[1], 0.28, 0, 0.12]);
    return rows; });
  const tipZ = t => t < T_TW ? -100 : track(WAY[0], Math.min(t, T_LIMB))[3];
  // its place at a moment: both ends, and how it is turned
  function pose(k, t) {
    const sg = k ? 1 : -1, e = track(WAY[k], t); let y = e[2], x = e[1], z = e[3];
    for (const d of DROPS) if ((d[0] > 0) === (k === 1)) { const u = (t - (d[3] - FALL)) / 0.075; y -= 0.11 * Math.exp(-u * u); }      // a tap for each drop
    if (t > T_LET && t < T_LET + 3.0) { const a = sm((t - T_LET) / 0.3) * (1 - sm((t - T_LET - 2.7) / 0.3)); y += 0.05 * a * Math.sin(t * 31 + k); x += 0.04 * a * Math.sin(t * 23 + k * 2); z += 0.25 * a * Math.sin(t * 2.1 + k * 3); }
    const a = -sg * e[4] + sg * e[5] * Math.PI, b = e[6], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const ax = [-sa * cb, ca * cb, sb];                                    // the way the handle points, when the hair is down
    const f = e[5], lo = -f * BL, hi = BL - f * BL;
    return { p: [x, y, z], a, b, f, A: [x + ax[0] * lo, y + ax[1] * lo, z + ax[2] * lo], B: [x + ax[0] * hi, y + ax[1] * hi, z + ax[2] * hi] };
  }

  // ----- what the shaders share
  const V3 = THREE.Vector3, V4 = THREE.Vector4;
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uBeat: { value: 0 }, uPx: { value: 600 }, uTip: { value: -100 }, uJoin: { value: 0 }, uGlow: { value: 0 }, uLight: { value: 1 },
    uBA: { value: [new V3(), new V3()] }, uBB: { value: [new V3(), new V3()] }, uRip: { value: [new V4(), new V4(), new V4(), new V4()] } };
  const COMMON = `uniform float uT, uBeat, uPx, uTip, uGlow, uLight, uJoin; uniform vec3 uCam; uniform vec3 uBA[2]; uniform vec3 uBB[2]; uniform vec4 uRip[4];
const float TX = ${F(TX, 3)}, TZ = ${F(TZ, 3)}, TW = ${F(TW, 3)}, TH = ${F(TH, 3)}, WY = ${F(WY, 3)};
const vec3 SUN = vec3(-.4990, .7785, -.3792);
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return v; }
// the shadow a brush throws on what lies flat under it: sharper where the brush is near, softer where it is high
float segSh(vec3 w, vec3 a, vec3 b) {
  vec2 pa = a.xz - SUN.xz * (a.y - w.y) / SUN.y, pb = b.xz - SUN.xz * (b.y - w.y) / SUN.y, d = pb - pa;
  float h = clamp(dot(w.xz - pa, d) / max(dot(d, d), 1e-5), 0., 1.), hg = max(mix(a.y, b.y, h) - w.y, 0.), wd = .05 + .16 * hg;
  return 1. - .50 * smoothstep(wd, wd * .25, length(w.xz - pa - d * h)) / (1. + 1.5 * hg);
}
float brushSh(vec3 w) { return segSh(w, uBA[0], uBB[0]) * segSh(w, uBA[1], uBB[1]); }
// daylight from a window up and to the left, and the room's own light
vec3 lit(vec3 alb, vec3 n, vec3 w, float gloss, float sh) {
  vec3 v = normalize(uCam - w), h = normalize(SUN + v); float nl = max(dot(n, SUN), 0.) * sh; alb = pow(max(alb, 0.), vec3(2.2));
  vec3 amb = mix(vec3(.17, .145, .125), vec3(.27, .29, .33), .5 + .5 * n.y) * (.55 + .45 * sh);
  return (alb * (amb + vec3(.90, .84, .73) * nl) + pow(max(dot(n, h), 0.), 48.) * gloss * .6 * sh) * uLight;
}
`;
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const raw = (o, u) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: u || U }, o));
  const MAT = "uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix;\n";
  const put = (geo, mat, order, points) => { const m = points ? new THREE.Points(geo, mat) : new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order || 0; root.add(m); return m; };
  const VS = `precision highp float; in vec3 position, normal; ${MAT}out vec3 vW, vN, vL; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

  // ----- the table: pale boards, with the shadows of what stands on it
  { const g = new THREE.PlaneGeometry(240, 240, 1, 1); g.rotateX(-Math.PI / 2);
    put(g, raw({ vertexShader: VS, fragmentShader: `precision highp float; in vec3 vW, vN, vL; out vec4 o;
${COMMON}float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
void main() {
  vec2 p = vW.xz; float plank = floor(p.x / 1.55 + .5), u = p.x / 1.55 + .5 - plank, seed = h21(vec2(plank, 3.));
  float gr = .6 * vn(vec2(p.x * 11. + seed * 30., p.y * .7 + seed * 90.)) + .4 * vn(vec2(p.x * 31. + seed * 7., p.y * 1.9)), kn = vn(vec2(p.x * 2. + seed * 9., p.y * .22));
  vec3 alb = mix(vec3(.80, .66, .47), vec3(.66, .50, .32), .65 * gr + .35 * kn) * (.92 + .16 * seed);
  alb *= 1. - .35 * smoothstep(.47, .5, abs(u - .5));                                          // the gaps between the boards
  float sh = 1. - .50 * smoothstep(.30, -.06, box(p + SUN.xz * (TH * .5 / SUN.y), vec2(TX + TW, TZ + TW)));        // the tray's shadow
  sh *= 1. - .30 * smoothstep(.14, 0., box(p, vec2(TX + TW, TZ + TW)));
  for (int i = 0; i < 2; i++) { vec2 c = vec2(i == 0 ? ${F(JAR[0][0], 3)} : ${F(JAR[1][0], 3)}, ${F(JAR[0][1], 3)}); sh *= 1. - .45 * smoothstep(.95, .25, length((p - c + SUN.xz * .32) * vec2(1., 1.25))); sh *= 1. - .3 * smoothstep(.60, .40, length(p - c)); }
  sh *= brushSh(vW);
  vec3 col = lit(alb, vec3(0., 1., 0.), vW, .10, sh);
  col = mix(col, vec3(.20, .155, .125) * uLight, smoothstep(9., 46., length(p)));                // the room beyond, out of focus
  o = vec4(col, 1.);
}` })); }

  // ----- the tray: four walls of dark wood
  { const trayMat = raw({ vertexShader: VS, fragmentShader: `precision highp float; in vec3 vW, vN, vL; out vec4 o;
${COMMON}void main() {
  vec3 n = normalize(vN); vec2 q = abs(n.x) > .5 ? vW.zy : abs(n.z) > .5 ? vW.xy : (abs(vW.x) > TX ? vW.zx : vW.xz);
  float gr = fbm(vec2(q.x * 1.3, q.y * 26.));
  vec3 alb = mix(vec3(.30, .17, .09), vec3(.17, .09, .05), gr);
  float inside = step(abs(vW.x), TX + .001) * step(abs(vW.z), TZ + .001), sh = brushSh(vW) * mix(1., .72 + .28 * smoothstep(WY, TH, vW.y), inside);
  o = vec4(lit(alb, n, vW, .35, sh), 1.);
}` });
    [[0, -(TZ + TW / 2), 2 * (TX + TW), TW], [0, TZ + TW / 2, 2 * (TX + TW), TW], [-(TX + TW / 2), 0, TW, 2 * TZ], [TX + TW / 2, 0, TW, 2 * TZ]].forEach(b => { const g = new THREE.BoxGeometry(b[2], TH, b[3]); g.translate(b[0], TH / 2, b[1]); put(g, trayMat); }); }

  // ----- the water, and all that floats on it
  { const g = new THREE.PlaneGeometry(2 * TX, 2 * TZ, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, WY, 0);
    put(g, raw({ vertexShader: VS, fragmentShader: `precision highp float; in vec3 vW, vN, vL; out vec4 o;
${COMMON}const int ND = ${ND};
const vec4 DROP[ND] = vec4[ND](${DROPS.map(d => `vec4(${F(d[0], 3)}, ${F(d[1], 3)}, ${F(d[2], 3)}, ${F(d[3], 3)})`).join(", ")});
const int DK[ND] = int[ND](${DROPS.map(d => d[4]).join(", ")});
const vec3 INK[4] = vec3[4](vec3(1., .63, .10), vec3(.91, .48, .05), vec3(.97, .40, .54), vec3(.88, .25, .43));
// the ground: what was sprinkled on the water before anything else, pale spots large and small on a deep blue-green
vec3 ground(vec2 p, float w) {
  vec3 col = mix(vec3(.07, .26, .33), vec3(.10, .34, .40), vn(p * 1.7));
  for (int s = 0; s < 2; s++) {
    float sc = s == 0 ? 1.45 : 3.9; vec2 g = p * sc + float(s) * 17.3, id = floor(g - .5), f = g - id; float wob = .05 * (vn(g * 3.3) - .5);
    // each spot keeps within half a cell of its cell's middle, so only the four nearest cells can reach here
    for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
      vec2 o2 = vec2(float(i), float(j)), cell = id + o2; float h = h21(cell + .5); if (h < .22) continue;
      vec2 c = o2 + .5 + .25 * (vec2(h21(cell + 3.1), h21(cell + 7.7)) * 2. - 1.);
      float rr = .10 + .15 * h21(cell + 5.9), d = length(f - c) + wob;
      float m = smoothstep(w * sc, -w * sc, d - rr); if (m <= 0.) continue;
      float k = fract(h * 7.31);
      vec3 pc = k < .30 ? vec3(.92, .87, .74) : k < .66 ? vec3(.42, .70, .72) : k < .90 ? vec3(.06, .15, .26) : vec3(.84, .68, .50);
      pc *= 1. - .22 * smoothstep(rr - .05, rr, d);
      col = mix(col, pc, m * .92);
    }
  }
  return col;
}
// what colour lies at this place now: each thing done to the water is undone in turn, the last first, until the place is found where this bit of paint first lay
vec3 marble(vec2 p, float w, out float paint, out float side) {
  float S = ${F(SS, 3)} * exp(-abs(p.x) / ${F(LS, 3)});
  if (uTip > -50. && S > .002) { float lo = p.y - S, hi = p.y; for (int i = 0; i < 9; i++) { float m = .5 * (lo + hi); if (m + S * smoothstep(-.4, 1.6, uTip - m) - p.y > 0.) hi = m; else lo = m; } p.y = .5 * (lo + hi); }
  vec3 acc = vec3(0.); float left = 1.; side = 0.; vec2 pj = p;
  for (int i = ND - 1; i >= 0; i--) {
    vec4 d = DROP[i]; float tt = (uT - d.w) / ${F(SPREAD, 3)}; if (tt <= 0.) continue;
    float e = 1. - pow(1. - min(tt, 1.), 3.), r2 = d.z * e; vec2 q = p - d.xy; float l2 = dot(q, q), l = sqrt(l2), r = sqrt(r2);
    float m = smoothstep(w, -w, l - r);
    if (m > 0.) { vec3 c = INK[DK[i]] * (1. - .16 * smoothstep(.07, 0., r - l) * smoothstep(.10, .30, r)); acc += left * m * c; side += left * m * (DK[i] < 2 ? -1. : 1.); left *= 1. - m; if (left < .004) break; }
    p = d.xy + q * sqrt(max(1. - r2 / max(l2, 1e-6), 0.));
  }
  if (uJoin > 0. && left > .004) { vec2 q = pj - vec2(0., ${F(CZ, 3)}); float sd = smoothstep(-w, w, q.x), xr = q.x / ${F(JX, 3)};
    // downward it closes round like the rounds themselves; upward it leaves a hollow between them, as two drops that run together do
    float d = q.y > 0. ? (length(vec2(xr, q.y / (${F(JB, 3)} * uJoin))) - 1.) * ${F(JB, 3)} * uJoin : max(-q.y - uJoin * ${F(JT, 3)} - .42 * q.x * q.x, abs(q.x) - ${F(CX, 3)}), m = smoothstep(w, -w, d);
    acc += left * m * mix(INK[0], INK[2], sd); side += left * m * (sd * 2. - 1.); left *= 1. - m; }
  paint = 1. - left;
  return acc + left * ground(p, w);
}
void main() {
  vec2 p = vW.xz; float w = .75 * length(fwidth(p)), paint, side;
  vec3 alb = marble(p, w, paint, side);
  // the gold paint has metal in it
  vec3 v = normalize(uCam - vW);
  float fleck = .55 * pow(vn(p * 85.), 9.) * smoothstep(0., -.6, side) * paint;
  alb *= 1. + (.10 + .10 * uGlow) * paint + .20 * uBeat * paint;
  // rings run out from where each drop fell, and the light slides on them
  vec2 gdt = vec2(0.);
  for (int i = 0; i < 4; i++) { vec4 rp = uRip[i]; float ta = uT - rp.z; if (rp.w <= 0. || ta <= 0. || ta > 3.) continue;
    vec2 dv = p - rp.xy; float dl = length(dv) + 1e-4, x = dl - 1.25 * ta, en = rp.w * exp(-ta * 1.5) * exp(-x * x / .20) / (1. + dl);
    gdt += dv / dl * en * cos(x * 15.); }
  vec3 n = normalize(vec3(-gdt.x * .55, 1., -gdt.y * .55));
  float wall = min(TX - abs(p.x), TZ - abs(p.y)), sh = brushSh(vW) * (1. - .30 * smoothstep(.20, 0., wall));
  vec3 col = lit(alb, n, vW, 0., sh);
  // the water's shine: the window in it, more at a low look
  vec3 rf = reflect(-v, n); float fr = .035 + .55 * pow(1. - max(dot(n, v), 0.), 5.);
  float win = smoothstep(.80, .97, dot(rf, normalize(vec3(-.45, .62, -.64))));
  vec3 env = mix(vec3(.13, .105, .09), vec3(.40, .45, .52), smoothstep(-.2, .9, rf.y)) + vec3(1.25, 1.2, 1.1) * win;
  col = mix(col, env * uLight, fr) + vec3(1., .80, .40) * fleck * (.25 + 1.6 * win + .7 * uGlow + .9 * uBeat) * sh * uLight;
  o = vec4(col, 1.);
}` })); }

  // ----- the two pots of paint
  JAR.forEach((J, k) => {
    const pr = [[0.001, 0], [0.36, 0], [0.40, 0.03], [0.46, 0.66], [0.47, 0.70], [0.44, 0.72], [0.41, 0.70], [0.38, 0.10]].map(e => new THREE.Vector2(e[0], e[1]));
    const g = new THREE.LatheGeometry(pr, 40); g.translate(J[0], 0, J[1]);
    put(g, raw({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: `precision highp float; in vec3 vW, vN, vL; out vec4 o;
${COMMON}void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 alb = vec3(.90, .88, .83) * (.94 + .08 * vn(vW.xy * 40.)); alb = mix(alb, ${k ? "vec3(.90, .28, .45)" : "vec3(.96, .60, .10)"}, smoothstep(.40, .38, vW.y) * smoothstep(.30, .32, vW.y) * .9);
  o = vec4(lit(alb, n, vW, .55, brushSh(vW)), 1.); }` }));
    const c = new THREE.CircleGeometry(0.43, 40); c.rotateX(-Math.PI / 2); c.translate(J[0], 0.56, J[1]);
    put(c, raw({ vertexShader: VS, fragmentShader: `precision highp float; in vec3 vW, vN, vL; out vec4 o;
${COMMON}void main() { vec3 alb = ${k ? "vec3(.94, .30, .47)" : "vec3(1., .66, .13)"}; float d = length(vW.xz - vec2(${F(J[0], 3)}, ${F(J[1], 3)}));
  vec3 col = lit(alb, vec3(0., 1., 0.), vW, .8, brushSh(vW) * (.62 + .38 * smoothstep(.43, .15, d + .25 * dot(normalize(vW.xz - vec2(${F(J[0], 3)}, ${F(J[1], 3)}) + 1e-4), -SUN.xz))));
  o = vec4(col, 1.); }` }));
  });

  // ----- the two brushes: a bundle of horsehair bound to a stick
  const brushGeo = (() => { const pr = [[0.003, 0], [0.030, 0.05], [0.070, 0.20], [0.082, 0.33], [0.060, 0.44], [0.066, 0.445], [0.066, 0.56], [0.040, 0.565], [0.036, 1.2], [0.030, BL - 0.02], [0.001, BL]].map(e => new THREE.Vector2(e[0], e[1])); return new THREE.LatheGeometry(pr, 18); })();
  const brushes = [0, 1].map(k => { const m = put(brushGeo, raw({ vertexShader: VS, fragmentShader: `precision highp float; in vec3 vW, vN, vL; out vec4 o;
${COMMON}void main() { vec3 n = normalize(vN); float y = vL.y, an = atan(vL.x, vL.z);
  vec3 ink = ${k ? "vec3(.93, .29, .47)" : "vec3(1., .64, .12)"};
  vec3 hair = mix(vec3(.16, .11, .08), vec3(.40, .30, .20), vn(vec2(an * 14., y * 5.))); hair = mix(hair, ink, smoothstep(.34, .10, y) * .95);
  vec3 wood = mix(vec3(.42, .22, .13), vec3(.27, .13, .08), fbm(vec2(an * 2., y * 9.)));
  wood = mix(wood, ink * .95, smoothstep(.02, .0, abs(y - 1.62) - .07));                                  // a band of its own colour near the handle's end
  vec3 bind = ink * (.55 + .45 * step(.5, fract(y * 70.)));                                             // the thread that binds the hair
  vec3 alb = y < .445 ? hair : y < .565 ? bind : wood;
  o = vec4(lit(alb, n, vW, y < .445 ? .12 : .5, 1.), 1.); }` })); m.matrixAutoUpdate = false; return m; });
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mC = new THREE.Matrix4();
  function setBrush(k, P) { const m = brushes[k].matrix; m.makeTranslation(P.p[0], P.p[1], P.p[2]); mA.makeRotationX(P.b); mB.makeRotationZ(P.a); mC.makeTranslation(0, -P.f * BL, 0); m.multiply(mA).multiply(mB).multiply(mC); brushes[k].matrixWorldNeedsUpdate = true; U.uBA.value[k].fromArray(P.A); U.uBB.value[k].fromArray(P.B); }

  // ----- the drops on their way down
  { const p = new Float32Array(ND * 3), a = new Float32Array(ND * 2);
    DROPS.forEach((d, i) => { p[i * 3] = d[0]; p[i * 3 + 1] = WY; p[i * 3 + 2] = d[1]; a[i * 2] = d[3]; a[i * 2 + 1] = d[4]; });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aD", new THREE.BufferAttribute(a, 2));
    put(g, raw({ vertexShader: `precision highp float; in vec3 position; in vec2 aD; ${MAT}out vec3 vC;
${COMMON}void main() { float u = (uT - (aD.x - ${F(FALL, 3)})) / ${F(FALL, 3)}; vec3 w = position; w.y = mix(${F(HOV - 0.12, 3)}, WY, u * u);
  vC = aD.y < .5 ? vec3(1., .63, .10) : aD.y < 1.5 ? vec3(.91, .48, .05) : aD.y < 2.5 ? vec3(.97, .40, .54) : vec3(.88, .25, .43);
  vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = (u < 0. || u > 1.) ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; gl_PointSize = clamp(.085 * uPx / max(-mv.z, .1), 2., 40.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o;
${COMMON}void main() { vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q, q); if (r2 > 1.) discard; vec3 n = normalize(vec3(q.x, -q.y, sqrt(1. - r2)));
  o = vec4(pow(vC, vec3(2.2)) * (.45 + .65 * max(dot(n, normalize(vec3(-.5, .6, .6))), 0.)) * uLight + pow(max(dot(n, normalize(vec3(-.4, .7, .6))), 0.), 30.) * .5, 1.); }` }), 3, true); }

  // ----- the letters: fine pale drops, each landing in its place
  { const pts = []; [M_PTS, S_PTS].forEach((L, k) => { const q = along(L, 0.125), n = q.length; q.forEach((e, i) => pts.push([e[0], e[1], i / n, k, hsh(i * 3.3 + k * 9.1)])); });
    const NL = pts.length, aP = new Float32Array(NL * 4), g = new THREE.InstancedBufferGeometry();
    pts.forEach((e, i) => { aP[i * 4] = e[0] + (e[4] - 0.5) * 0.02; aP[i * 4 + 1] = e[1] + (hsh(i * 7.1) - 0.5) * 0.02; aP[i * 4 + 2] = e[2] + 0.12 * e[3]; aP[i * 4 + 3] = e[4]; });
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setAttribute("aP", new THREE.InstancedBufferAttribute(aP, 4)); g.instanceCount = NL;
    put(g, raw({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `precision highp float; in vec3 position; in vec4 aP; ${MAT}out vec3 vQ; out vec3 vW;
${COMMON}void main() { float u = clamp((uT - ${F(T_LET, 3)} - 2.5 * aP.z - .2 * aP.w) / .5, 0., 1.), e = 1. - pow(1. - u, 3.), rr = (.046 + .016 * aP.w) * e;
  vec3 w = vec3(aP.x, WY + .003, aP.y) + position * rr; vQ = vec3(position.xz, step(.0001, u)); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vQ; in vec3 vW; out vec4 o;
${COMMON}void main() { float r = length(vQ.xy), aa = fwidth(r) * 1.2, a = smoothstep(1., 1. - aa, r) * vQ.z; if (a < .01) discard;
  vec3 alb = vec3(1., .97, .90) * (1. - .16 * smoothstep(.55, 1., r)) * (1. + .25 * uBeat);
  o = vec4(lit(alb, vec3(0., 1., 0.), vW, 0., brushSh(vW)), a); }` }), 2); }

  // ----- where the eye is. Each row: the second; a place; half the width and height that must be seen; the angle round and up; how soft what is out of focus is
  const FIN = [0, WY, 0], EL_END = 1.48;
  const CAM = [
    [0.0, JAR[0][0], 0.75, JAR[0][1], 1.25, 1.35, 0.42, 0.42, 0.05],
    [0.6, JAR[0][0] + 0.2, 0.8, JAR[0][1] + 0.6, 1.5, 1.5, 0.38, 0.46, 0.05],
    [1.5, -CX, 0.42, CZ, 1.15, 1.05, 0.30, 0.50, 0.06],
    [3.5, -CX, 0.32, CZ, 1.25, 1.10, 0.22, 0.66, 0.06],
    [4.2, 0, 0.3, CZ - 0.4, 2.7, 2.3, 0.0, 0.80, 0.05],
    [4.9, CX, 0.42, CZ, 1.15, 1.05, -0.30, 0.50, 0.06],
    [6.8, CX, 0.32, CZ, 1.25, 1.10, -0.22, 0.66, 0.06],
    [T_LEAN + 0.2, 0, 0.3, CZ, 2.2, 1.6, 0.0, 0.74, 0.05],
    [T_MEET + 0.2, 0, 0.22, CZ, 1.55, 1.35, 0.14, 0.92, 0.05],
    [11.2, 0, WY, CZ, 2.35, 2.2, 0.0, 1.08, 0.04],
    [T_TW, 0, 0.3, -1.7, 2.1, 1.9, -0.16, 0.80, 0.05],
    [14.4, 0, 0.2, -0.2, 2.3, 2.5, 0.10, 1.00, 0.04],
    [T_LIMB + 0.2, 0, WY, 0.0, 2.45, 2.9, 0.0, 1.20, 0.03],
    [19.0, 0, WY, -0.45, 2.15, 1.9, 0.0, 1.26, 0.03],
    [T_STILL, FIN[0], FIN[1], FIN[2], 2.95, 4.15, 0.0, EL_END, 0.02],
    [T_GLOW, FIN[0], FIN[1], FIN[2], 3.0, 4.2, 0.0, EL_END, 0.02],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the tray keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c = [0, 1, 2].map(i => mix(e[1 + i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.005 * Math.sin(t * 0.31), el = mix(e[7], EL_END, wide) + 0.003 * Math.sin(t * 0.23);
    const pos = [c[0] + D * Math.cos(el) * Math.sin(az), Math.max(0.6, c[1] + D * Math.sin(el)), c[2] + D * Math.cos(el) * Math.cos(az)];
    camera.up.set(0, Math.cos(el), -Math.sin(el));                         // so that looking straight down has a top and a bottom
    return { pos, tgt: c, focus: D, ap: mix(e[8], 0.02, wide), wide, exp: 1.0, bloom: 0.14, ext: mix(Math.max(e[4], e[5]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    setBrush(0, pose(0, t)); setBrush(1, pose(1, t));
    U.uTip.value = tipZ(t); U.uJoin.value = sm((t - T_MEET) / 1.5);
    // the four drops that fell last still send their rings out
    let n = 0; for (let i = ND - 1; i >= 0 && n < 4; i--) if (DROPS[i][3] <= t) { U.uRip.value[n++].set(DROPS[i][0], DROPS[i][1], DROPS[i][3], 1); }
    for (; n < 4; n++) U.uRip.value[n].set(0, 0, 0, 0);
    U.uGlow.value = sm((t - T_STILL + 1.5) / (T_GLOW - T_STILL + 1.5)); U.uBeat.value = beat; U.uPx.value = c.pxq / KQ;
    const L = look(t, c.asp, st.vh, 1 / st.rn);
    U.uLight.value = Math.min(1, 0.25 + t / 1.4);
    L.exp = 1.0 - 0.06 * L.wide;
    return L;
  }
  return { scene, camera, frame, depthCoc: true, edge: [1.0, 0.90, 0.78], last: null, gapAt, T: { T_LEAN, T_MEET, T_TW, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV43(root, assets) {
  const glc = root.querySelector("#hv43-gl");
  const stage = makeStage(THREE, root.querySelector("#hv43-3d")), marbling = makeMarbling(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, HOME = (AURO + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 30.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 31. - vI.z;
    vec3 rc = k < 1.5 ? vec3(0., 0., 1024.) : k < 5.5 ? vec3(1024. + mod(k - 2., 2.) * 512., floor((k - 2.) / 2.) * 512., 512.) : vec3(mod(k - 6., 8.) * 256., 1024. + floor((k - 6.) / 8.) * 256., 256.);
    vec2 uv = vec2(rc.x + (.5 + vQ.x * 0.47) * rc.z, 2048. - rc.y - (.5 - vQ.y * 0.47) * rc.z) / 2048.;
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
      inst[k + 4] = i === HOME ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
      let ds = Math.abs(i / N - sweep); ds = Math.min(ds, 1 - ds);
      let b = out * (0.75 * Math.exp(-ds * ds * 900) + 0.10 * Math.sin(clock * 2.3 + i * 2.4));
      if (i === HOME) b += out * (0.9 + 0.3 * Math.sin(clock * 1.1 + 2));
      if (i === GRAV) b += out * (0.8 + 0.3 * Math.sin(clock * 0.45 + 25));
      if (i === WIND) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 26));
      if (i === TREE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 27));
      if (i === AURO) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 28));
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
    stage.draw(marbling, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
