import * as THREE from "three";
// /hearts-v73 "The Glasshouse": the sixtieth bead holds a night of rain in a dark wood; by a pond stands an old house of glass, shut and dark, its panes blind with dust, and in it a rose light waits. A gold light comes through the wood, straight to her, lamp after lamp waking beside his way, over the stones in the pond and in at the door. When he is with her the house grows warm: light runs along its ribs, the panes clear, palms and fruit trees and flowers fill it to the roof, gold on his side and rose on hers; the rain stops and the stars come out: the front of the house is a heart full of garden, and the pond holds it a second time. Last small white hearts settle on the panes: an M and an S.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeGlass). Every finished bead is a picture.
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
// ---------- the glasshouse: a scene in three dimensions on the stage
// A night of rain in a dark wood. By a pond stands an old house of glass, shut and dark, its panes blind with dust, and in it a rose light waits. A gold light comes through the wood, straight to her, lamp after lamp waking beside his way, over the stones in the pond and in at the door.
// When he is with her the house grows warm: light runs along its ribs, the panes clear, palms and fruit trees and flowers fill it to the roof, gold on his side and rose on hers; the rain stops, the stars come out: the front of the house is a heart full of garden, and the pond holds it a second time.
// Last white hearts settle on the panes: an M and an S.
function makeGlass(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);
  const rnd = (() => { let a = 20270313; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  // ----- the moments: he sets out; the door opens; he is with her; the house wakes; the whole is seen; the letters; still; it glows
  const T_GO = 0.4, T_DOOR = 5.7, T_MEET = 7.6, T_WARM = 8.5, T_LIMB = 15.6, T_LET = 16.2, T_LETD = 2.4, T_STILL = 19.4, T_GLOW = 20.6, T_BEAT = 22.25;
  // GR: the water of the pond; FL: the floor of the house, which goes back to ZB; DW, DH: the door; HX, HY: half a heart, a little open at its point, where the door is
  const HD = 0.98, CY = 5.5, RBEAD = 40, GR = -10, FL = -8.9, ZB = -30, DW = 2.7, DH = 7.6, ZL = 3;
  const HX = u => { const a = Math.PI * (1 - u); return 16 * Math.pow(Math.sin(a), 3) * HD + 3.1 * Math.pow(1 - u, 3); };
  const HY = u => { const a = Math.PI * (1 - u); return (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * HD + CY; };
  const HIS = [-1.35, -4.1, -5], HER = [1.35, -4.3, -5];
  const LET = [["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], [".XXXX", "X....", ".XXX.", "....X", "XXXX."]], lets = [];
  LET.forEach((rows, li) => { let n = 0; const tot = rows.join("").split("X").length - 1; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") lets.push([(li ? 7.9 : -7.9) + (c - 2) * 1.45, 10.4 + (2 - r) * 1.45, T_LET + n++ / tot * (T_LETD - 0.7)]); })); });
  const WAY = [[-7, -3.6, 176], [5.5, -4.4, 146], [-4.5, -4.2, 114], [3.0, -5.4, 84], [-1.5, -5.4, 58], [0.4, -5.8, 34], [0, -5.4, 10], HIS];
  const walkE = t => { const u = Math.min(1, Math.max(0, (t - T_GO) / (T_MEET - T_GO))), a = 0.2, k = 1 / (1 - a); return u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) * (1 - u) / (2 * a) : k * (u - a / 2); };
  const wayP = e => { const n = WAY.length - 1, x = Math.min(0.99999, Math.max(0, e)) * n, i = Math.floor(x), u = x - i, a = WAY[Math.max(0, i - 1)], b = WAY[i], c = WAY[i + 1], d = WAY[Math.min(n, i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  const wayT = []; for (let i = 0; i <= 120; i++) { const t = T_GO + (T_MEET - T_GO) * i / 120; wayT.push([t, wayP(walkE(t))]); }
  const passAt = z => { for (const [t, p] of wayT) if (p[2] < z) return t; return T_MEET; }, wayX = z => { for (const [, p] of wayT) if (p[2] < z) return p[0]; return 0; };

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

  // uMir: one while the picture in the pond is drawn; uWarm: how awake the house is; uRain: how much rain; uDoor: how open the door
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uS: { value: 0 }, uBeat: { value: 0 }, uLight: { value: 1 }, uWarm: { value: 0 }, uRain: { value: 1 }, uDoor: { value: 0 }, uLet: { value: 0 }, uFoc: { value: 100 }, uG: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4() }, uPx: { value: 0.001 }, uMir: { value: 0 }, uAt: { value: null }, uNz: { value: null }, uPine: { value: null }, uMi: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const VS = `precision highp float; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uMir; vec4 pj(vec3 w) { if (uMir > .5) w.y = ${F(2 * GR)} - w.y; return projectionMatrix * viewMatrix * vec4(w, 1.); }
bool off(vec3 w, float r) { vec4 c = pj(w); return c.w < -r || abs(c.x) > c.w + r * projectionMatrix[0][0] || abs(c.y) > c.w + r * projectionMatrix[1][1]; }
#define HIDE { gl_Position = vec4(2., 2., 2., 1.); return; }
`;
  const NOISE = `uniform highp float uT; uniform float uS, uLight, uBeat, uWarm, uRain, uLet, uPx, uFoc; uniform vec4 uG, uR; uniform vec3 uCam;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uniform highp sampler2D uNz;   // soft noise, painted once: one kind, and the same in four sizes added up
float vn(vec2 p) { return textureLod(uNz, p / 64., 0.).r; }
float fb(vec2 p) { return textureLod(uNz, p / 64., 0.).g; }
float sm5(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
const vec3 GOLD = vec3(1., .56, .11), ROSE = vec3(1., .20, .40);
vec3 side(float x) { return mix(GOLD, ROSE, smoothstep(-2.5, 2.5, x)); }
// when the warmth comes to a place of the house: it goes out from the two
float wk(vec3 p, float r) { return ${F(T_WARM)} + length((p - vec3(0., -2., -5.)) * vec3(1., 1., .45)) * .115 + .7 * r; }
vec3 air(vec3 d) { float y = d.y; vec3 w = mix(vec3(.050, .068, .098), vec3(.022, .032, .056), smoothstep(-.02, .24, y)); vec3 c = mix(vec3(.026, .054, .105), vec3(.004, .010, .040), smoothstep(-.02, .24, y)); return mix(c, w, uRain); }
float dimL(vec3 w) { vec2 p = uCam.xy + (w.xy - uCam.xy) * (${F(ZL)} - uCam.z) / min(w.z - uCam.z, -1.), q = abs(vec2(abs(p.x) - 7.9, p.y - 10.4)); return 1. - .58 * uLet * smoothstep(6., 3., max(q.x, q.y)); }
vec4 mistF(vec3 w) { vec3 v = w - uCam; float d = length(v); return vec4(air(v / d), 1. - exp(-max(d - uFoc * .92, 0.) * mix(.0022, .0110, uRain))); }
vec3 mist(vec3 c, vec3 w) { vec4 m = mistF(w); return mix(c, m.rgb, m.a) * dimL(w); }
// light on a thing that is at w and looks to n: the night, the house when it is awake, the two
vec3 lit(vec3 w, vec3 n) { vec3 c = mix(vec3(.075, .115, .185), vec3(.080, .100, .140), uRain) * (.55 + .45 * n.y);
  float in1 = smoothstep(1.7, .2, w.z) * smoothstep(-34., -30., w.z) * smoothstep(20., 17., abs(w.x)); vec3 h = vec3(clamp(w.x, -9., 9.), clamp(w.y, -4., 10.), -3.) - w; float lh = dot(h, h); vec3 hc = side(w.x * .5) * .62 + vec3(.40, .26, .14);
  c += (1. - in1) * uWarm * hc * (.25 + 1.0 * max(dot(h, n), 0.) / sqrt(lh + .01)) * 1.25 / (1. + lh * .0095) * (1. + .2 * uBeat);
  if (in1 > 0.) { float e = sm5((uS - wk(w, .2)) / 1.6); c += in1 * e * ((side(w.x * .8) * .30 + vec3(.50, .40, .27)) * (.34 + .40 * n.y + .36 * n.z) * .92 * (.62 + .38 * smoothstep(-26., -4., w.z)) + side(w.x) * .30 * max(dot(n, normalize(vec3(0., 4., -4.) - w)), 0.)) * (1. + .12 * uBeat); }
  vec3 a = uG.xyz - w, b = uR.xyz - w; float la = dot(a, a), lb = dot(b, b); c += GOLD * uG.w * (.3 + .7 * max(dot(a, n), 0.) / sqrt(la + .01)) * .95 / (1. + la * .026) + ROSE * uR.w * (.3 + .7 * max(dot(b, n), 0.) / sqrt(lb + .01)) * .95 / (1. + lb * .026); return c; }
`;
  const FS = `precision highp float; out vec4 o; ${NOISE}`;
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

  // two firs, painted once
  const pc = document.createElement("canvas"); pc.width = 1024; pc.height = 1024;
  { const g = pc.getContext("2d"); g.lineCap = "round"; for (let q = 0; q < 2; q++) { g.save(); g.beginPath(); g.rect(q * 512 + 3, 3, 506, 1018); g.clip(); g.translate(q * 512 + 256, 0); g.strokeStyle = "rgb(60,0,0)"; g.lineWidth = 16; g.beginPath(); g.moveTo(0, 1024); g.lineTo(0, 870); g.stroke(); g.strokeStyle = "rgb(95,255,0)"; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 880); g.lineTo(0, 300); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 300); g.lineTo(0, 24); g.stroke();
      const N = q ? 21 : 25; for (let i = 0; i < N; i++) { const s = i / (N - 1), y = 50 + 850 * Math.pow(s, 1.08), R = (18 + 212 * Math.pow(s, 0.85)) * (0.84 + 0.3 * rnd()); for (let k = 0; k < 9; k++) { const u = (k - 4) / 4, L = R * (0.35 + 0.65 * Math.abs(u)) * (0.85 + 0.3 * rnd()) * (u < 0 ? -1 : 1), dy = 24 + 50 * s + (1 - Math.abs(u)) * 34 * s, v = 80 + 120 * rnd() * (1 - 0.4 * Math.abs(u));
          for (let m = 0; m < 16; m++) { const w = m / 15, x = L * w, yy = y + dy * w * w * 0.9 + 6 * Math.sin(w * 3), l = (13 + 26 * s) * (1 - 0.55 * w); g.strokeStyle = "rgb(" + Math.round(v * (0.7 + 0.5 * rnd())) + ",255,0)"; g.lineWidth = 2.6 + 1.6 * s; for (const e of [-0.55, 0.35, 1.1]) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + Math.sign(L) * l * Math.cos(e), yy + l * (0.25 + Math.sin(e))); g.stroke(); } } } } g.restore(); } }
  const pcTex = new THREE.CanvasTexture(pc); pcTex.premultiplyAlpha = true; pcTex.colorSpace = THREE.NoColorSpace; pcTex.generateMipmaps = true; pcTex.minFilter = THREE.LinearMipmapLinearFilter; pcTex.anisotropy = 4; U.uPine.value = pcTex;

  // ----- the outline by its height: how far out it goes at y, and on the two humps how far in
  let UT = 0.5; for (let u = 0.5; u < 1; u += 0.001) if (HY(u) > HY(UT)) UT = u;
  const YT = HY(0.0), YN = HY(1), YL = HY(UT), inv = (y, a, b) => { for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if ((HY(m) > y) === (HY(a) > y)) a = m; else b = m; } return HX((a + b) / 2); };
  const TBN = 400, Xo = [], Xi = []; for (let i = 0; i <= TBN; i++) { const y = mix(YT, YL, i / TBN); Xo.push(inv(y, UT, 0)); Xi.push(y > YN ? inv(y, UT, 1) : 0); }
  const tab = (T, y) => { const k = Math.min(TBN - 0.001, Math.max(0, (y - YT) / (YL - YT) * TBN)), i = Math.floor(k); return mix(T[i], T[i + 1], k - i); };
  const inH = (x, y, m) => { x = Math.abs(x); return y > YT && y < YL && x < tab(Xo, y) - m && (y < YN || x > tab(Xi, y) + m); };
  const door = (x, y) => Math.abs(x) < DW && y < FL + DH - 2.2 + Math.sqrt(Math.max(0, 1 - x * x / (DW * DW))) * 2.2;
  // a flat heart at z, as a net
  const flat = (z, m) => { const P = [], I = [], NX = 14, NY = 90; [-1, 1].forEach(s => { const B = P.length / 3; for (let j = 0; j <= NY; j++) { const y = mix(FL, YL - 0.01, j / NY), a = tab(Xi, y), b = Math.max(a, tab(Xo, y) - m); for (let i = 0; i <= NX; i++) { P.push(s * mix(a, b, i / NX), y, z); if (i < NX && j < NY) { const k = B + j * (NX + 1) + i; I.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); } } } }); return geoOf([["position", P, 3]], I); };

  // ----- the ground, the pond in it, and the way through the wood
  const pond = (x, z) => Math.hypot(x / 40, (z - 53) / 50) + 0.05 * Math.sin(x * 0.4) + 0.04 * Math.sin(z * 0.5 + x * 0.2) - 1;   // below nought: water
  const nz = (() => { const P = []; for (let i = 0; i < 4096; i++) P.push(rnd()); const f = t => t * t * (3 - 2 * t), h = (i, j) => P[((i & 63) * 64 + (j & 63)) & 4095]; return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = f(x - X), v = f(y - Y); return mix(mix(h(X, Y), h(X + 1, Y), u), mix(h(X, Y + 1), h(X + 1, Y + 1), u), v) - 0.5; }; })();
  const gy = (x, z) => { const p = pond(x, z), k = Math.max(0, p), w = z > 98 ? Math.abs(x - wayX(z)) : 99, base = GR + (p < 0 ? Math.max(-1.6, p * 9) : 1.0 * (1 - Math.exp(-k * 14)) + 1.1 * k); return base + (p > 0 ? (1.5 * nz(x * 0.09, z * 0.07) + 0.5 * nz(x * 0.4, z * 0.4)) * Math.min(1, k * 3) * Math.min(1, w / 9) * (z < 3 && Math.abs(x) < 20 ? 0.2 : 1) : 0) + 2.2 * sm((Math.abs(x) - 24) / 40); };
  { const P = [], N = [], K = [], I = [], nx = 120, nzz = 190; for (let j = 0; j <= nzz; j++) { const z = 290 - 420 * Math.pow(j / nzz, 0.9); for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, x = Math.sign(u) * (Math.abs(u) * 44 + 190 * Math.pow(Math.abs(u), 4)), y = gy(x, z), a = gy(x + 0.4, z) - y, b = gy(x, z + 0.4) - y, l = Math.hypot(a, 0.4, b); P.push(x, y, z); N.push(-a / l, 0.4 / l, -b / l); K.push(z > 98 ? Math.abs(x - wayX(z)) : z < 6 ? Math.abs(x) * 0.6 : 9); if (i < nx && j < nzz) { const k = j * (nx + 1) + i; I.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); } } }
    root.userData.ground = mesh(geoOf([["position", P, 3], ["normal", N, 3], ["aK", K, 1]], I), `in vec3 position; in vec3 normal; in float aK; out vec3 vW; out vec3 vN; out float vK; void main() { if (uMir > .5) HIDE vW = position; vN = normal; vK = aK; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in float vK; void main() { vec2 p = vW.xz; vec3 V = uCam - vW; float D = length(V); V /= D; float g1 = fb(p * vec2(.8, .5)), g2 = vn(p * vec2(6., 3.)), w = 1. - smoothstep(1.6, 3.2, vK + 1.6 * (vn(p * .5) - .5));
  vec2 dn = vec2(vn(p * 1.3) - vn(p * 1.3 + vec2(.25, 0.)), vn(p * 1.3 + 9.) - vn(p * 1.3 + vec2(9., 9.25))); vec3 n = normalize(vN + vec3(dn.x, 0., dn.y) * 1.1);
  vec3 gr = mix(vec3(.030, .055, .022), vec3(.105, .150, .050), g1 * .7 + .35 * g2); vec3 e = mix(vec3(.070, .055, .042), vec3(.17, .135, .10), fb(p * 1.4 + 5.)); vec2 q = p * vec2(.75, .55); q.x += .5 * mod(floor(q.y), 2.); vec2 f = abs(fract(q) - .5); float st = smoothstep(.47, .40, max(f.x, f.y) + .10 * (vn(p * 2.) - .5)); e = mix(e * .6, vec3(.24, .235, .23) * (.6 + .6 * h21(floor(q))), st); vec3 c = mix(gr, e, w);
  vec3 l = lit(vW, n); c *= l; // wet: the stones and the puddles throw the lights back
  float wet = (w * (.35 + .65 * st) + .25) * (.35 + .65 * uRain); vec3 nn = normalize(vec3(n.x * .5, 1., n.z * .5)); for (int i = 0; i < 2; i++) { vec4 L = i == 0 ? uG : uR; vec3 h = normalize(normalize(L.xyz - vW) + V); c += (i == 0 ? GOLD : ROSE) * L.w * wet * pow(max(dot(nn, h), 0.), 90.) * .55; }
  c += air(vec3(0., .1, -1.)) * wet * .5 * pow(1. - max(dot(V, nn), 0.), 4.); o = vec4(mist(c, vW) * uLight, 1.); }`, { order: 2 }); }

  // ----- the pond: it holds the picture drawn upside down, broken a little by the rain
  root.userData.pond = mesh(geoOf([["position", [-50, 0, 112, 50, 0, 112, 50, 0, 0, -50, 0, 112, 50, 0, 0, -50, 0, 0], 3]]), `in vec3 position; out vec3 vW; void main() { if (uMir > .5) HIDE vW = vec3(position.x, ${F(GR)}, position.z); gl_Position = pj(vW); }`, `uniform sampler2D uMi; uniform vec2 uRes; in vec3 vW;
vec3 drop(vec2 p, float s) { vec2 i = floor(p), f = fract(p) - .5; float r = h21(i + s), t = fract(uT * (.7 + .5 * r) + r * 7.); vec2 c = (vec2(fract(r * 17.), fract(r * 91.)) - .5) * .5, d = f - c; float l = length(d), x = (l - t * .42) * 26.; return vec3(d / (l + .01), 0.) * cos(x) * exp(-x * x * .35) * (1. - t) * step(fract(r * 53.), uRain); }
void main() { vec2 p = vW.xz; vec3 V = uCam - vW; float D = length(V); V /= D; vec2 g = vec2(vn(p * .7 + uT * vec2(.2, .3)) - .5, vn(p * .7 + 20. + uT * vec2(-.2, .35)) - .5) * mix(.10, .26, uRain); g += (drop(p * .55, 1.).xy + drop(p * .8 + 4., 3.).xy) * .55;
  float rr = length(p - vec2(uG.x, uG.z)), tr = uS - ${F(T_WARM)}; g += normalize(p - vec2(0., 4.)) * exp(-pow((length(p - vec2(0., 4.)) - tr * 10.) * .5, 2.)) * step(0., tr) * .35; g += normalize(p - uG.xz + .01) * exp(-rr * .22) * sin(rr * 2.4 - uT * 7.) * .28 * step(vW.z - 70., 0.) * step(uS, ${F(T_MEET)}) * smoothstep(70., 60., uG.z);
  vec2 uv = gl_FragCoord.xy / uRes + vec2(g.x, g.y * 1.8) * .055 * min(60. / D, 1.2); vec3 rf = texture(uMi, uv).rgb * .55 + texture(uMi, uv + vec2(0., .004)).rgb * .25 + texture(uMi, uv - vec2(0., .006)).rgb * .20; float fr = .10 + .90 * pow(1. - max(V.y, 0.), 4.); vec3 c = mix(vec3(.008, .018, .024), rf, clamp(fr, 0., .90)); c += side(p.x) * .02 * uWarm; o = vec4(c, 1.); }`, { order: 1 });

  // ----- the stones over the pond, the lamps beside the way: they wake as he goes by; pots at the door
  const tube = (r0, prof, n) => { const P = [], N = [], I = []; prof.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const a = i / n * 6.28318; P.push(Math.cos(a) * r * r0, y, Math.sin(a) * r * r0); const q = prof[Math.min(prof.length - 1, j + 1)], w = prof[Math.max(0, j - 1)], dy = q[1] - w[1], dr = (q[0] - w[0]) * r0, l = Math.hypot(dy, dr) || 1; N.push(Math.cos(a) * dy / l, -dr / l, Math.sin(a) * dy / l); if (i < n && j < prof.length - 1) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } } }); return geoOf([["position", P, 3], ["normal", N, 3]], I, true); };
  const LAMP = []; for (let i = 0; i < 5; i++) { const z = 166 - i * 11.5, s = i % 2 ? 1 : -1, x = wayX(z) + s * 5.2; LAMP.push([x, gy(x, z), z, passAt(z) - 0.25]); } [[-6.2, 2.6], [6.2, 2.6]].forEach(q => LAMP.push([q[0], gy(q[0], q[1]) - 0.1, q[1], T_DOOR - 0.5]));
  { const S = []; for (let i = 0; i < 14; i++) { const z = 98 - i * 6.95, x = wayX(z) * 0.8 + (i % 2 ? 0.5 : -0.5); S.push(x, passAt(z), z, 1.45 + 0.35 * rnd()); }
    const g = tube(1, [[0.9, -0.6], [1.02, 0], [0.99, 0.16], [0.90, 0.27], [0.78, 0.30], [0, 0.32]], 26); inst(g, [["aA", S, 4]], S.length / 4);
    mesh(g, `in vec3 position; in vec3 normal; in vec4 aA; out vec3 vW; out vec3 vN; out vec2 vK; void main() { float a = atan(position.z, position.x); vec3 p = position; p.xz *= aA.w * (1. + .10 * sin(a * 2. + aA.z) + .06 * sin(a * 5. + aA.z * 3.)); vK = vec2(length(position.xz), aA.y); vW = vec3(aA.x, ${F(GR)} + .02, aA.z) + p; vN = normal; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec2 vK; void main() { vec3 n = normalize(vN + vec3(vn(vW.xz * 2.) - .5, 0., vn(vW.xz * 2. + 9.) - .5) * .5); vec3 c = vec3(.24, .235, .23) * (.55 + .8 * fb(vW.xz * 1.5)); c = mix(c, vec3(.06, .11, .03), smoothstep(.5, .7, vn(vW.xz * 1.1 + 4.)) * .7); vec3 V = normalize(uCam - vW); vec3 h = normalize(normalize(uG.xyz - vW) + V); o = vec4(mist(c * lit(vW, n) + GOLD * uG.w * pow(max(dot(n, h), 0.), 40.) * .16 + mix(GOLD, side(vW.x * 3.), uWarm) * (smoothstep(.86, 1.02, vK.x) * .34 + .03 + .05 * vK.x * vK.x) * sm5((uS - vK.y) / .8) * (.8 + .3 * uBeat), vW) * uLight, 1.); }`);
    // each lamp: a post, a small house of glass with a flame, a roof
    const h = tube(1, [[0.42, 0], [0.42, 0.35], [0.20, 0.5], [0.13, 1.0], [0.12, 5.4], [0.30, 5.6], [0.34, 5.7], [0.52, 7.0], [0.72, 7.05], [0.18, 7.75], [0.10, 7.8], [0.12, 8.0], [0, 8.15]], 8); inst(h, [["aA", LAMP.flat(), 4]], LAMP.length);
    mesh(h, `in vec3 position; in vec3 normal; in vec4 aA; out vec3 vW; out vec3 vN; out vec2 vP; flat out float vK; void main() { vW = aA.xyz + position * .82; vN = normal; vP = vec2(atan(position.z, position.x), position.y); vK = aA.w; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec2 vP; flat in float vK; void main() { vec3 n = normalize(vN); vec3 c = vec3(.055, .060, .062) * lit(vW, n) * 1.6; float gl = step(5.72, vP.y) * step(vP.y, 6.98), bar = smoothstep(.10, .16, abs(fract(vP.x * .6366) - .5) * 2.) ; float e = sm5((uS - vK) / .7); c = mix(c, mix(vec3(.02, .025, .03), vec3(1.5, .92, .38) * (1. + .1 * sin(uT * 9. + vK * 9.)), e), gl * bar); o = vec4(mist(c, vW) * uLight, 1.); }`); }

  // ----- the wood: firs, the nearest first. No fir stands where the eye must pass, and one that comes too near is not drawn
  { const A = []; for (let i = 0; i < 1500 && A.length < 4 * 170; i++) { const z = 250 - 330 * rnd(), x = (rnd() - 0.5) * 2 * (40 + 60 * rnd()); if (pond(x, z) < 0.12 || (z < 8 && z > -44 && Math.abs(x) < 27 + 4 * rnd())) continue; const cor = z > 0 ? Math.max(9, 24 * (178 - z) / 178 + 3) : 0; if (Math.abs(x) < cor + (z > 0 ? 3 : 0) || (z > 50 && Math.abs(x - wayX(z)) < 9.5)) continue; let ok = true; for (let k = 0; k < A.length; k += 4) if (Math.hypot(A[k] - x, A[k + 2] - z) < 6) { ok = false; break; } if (!ok) continue; A.push(x, gy(x, z) - 1.2, z, (24 + 17 * rnd()) * (z < 0 ? 1.1 : 1)); }
    const L = []; for (let i = 0; i < A.length; i += 4) L.push(A.slice(i, i + 4)); L.sort((a, b) => b[2] - a[2]); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", L.flat(), 4]], L.length);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec2 vP; out vec3 vW; out vec3 vC; flat out vec4 vF; out float vL; void main() { vec3 c = aA.xyz + vec3(0., aA.w * .45, 0.); float dc = uCam.z - aA.z; if (dc < uFoc * .52 || (uMir > .5 && (aA.z > 80. || uS < 5.)) || off(c, aA.w * .6)) HIDE vec3 f = uCam - c; f.y = 0.; f = normalize(f); vec3 r = vec3(f.z, 0., -f.x); float r0 = fract(aA.x * 7.13 + aA.z); vP = position.xy * .5 + .5; float sw = sin(uT * 1.3 + aA.x) * (.006 + .012 * uRain) * vP.y * vP.y; vW = aA.xyz + (r * (position.x * .25 * (.9 + .3 * r0) + sw) + vec3(0., vP.y, 0.)) * aA.w; if (fract(r0 * 9.) > .5) vP.x = 1. - vP.x; vP.x = (vP.x + step(.5, r0)) * .5; vC = lit(vW, normalize(r * position.x * .8 + vec3(0., .4, 0.) + f * .8)); vF = mistF(c); vL = log2(max(uPx * length(uCam - c) * 1024. / aA.w, 1.)); gl_Position = pj(vW); }`,
      `uniform sampler2D uPine; in vec2 vP; in vec3 vW; in vec3 vC; flat in vec4 vF; in float vL; void main() { vec4 t = texture(uPine, vP); if (t.a * (1. + .28 * vL) < .42) discard; float s = t.r / max(t.a, .02); vec3 k = t.g > .3 * t.a ? vec3(.050, .095, .060) : vec3(.075, .055, .045); vec3 c = k * (.35 + 2.0 * s) * vC * 1.25; o = vec4(mix(c, vF.rgb, vF.a) * uLight, 1.); }`); }

  // ----- the house: its ribs and bars of white iron, and the door
  { const P = [], N = [], K = [], I = []; const rod = (pts, r, sd, k) => { const B = P.length / 3; pts.forEach((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], w = pts[Math.max(0, i - 1)], d = [0, 1, 2].map(e => q[e] - w[e]), dl = Math.hypot(...d) || 1, a = Math.abs(d[2] / dl) > 0.8 ? [1, 0, 0] : [0, 0, 1], u = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], ul = Math.hypot(...u) || 1, v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], vl = Math.hypot(...v) || 1; for (let j = 0; j <= sd; j++) { const t = j / sd * 6.28318, n = [0, 1, 2].map(e => u[e] / ul * Math.cos(t) + v[e] / vl * Math.sin(t)); P.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r); N.push(...n); K.push(k == null ? 0 : k); if (j < sd && i < pts.length - 1) { const b = B + i * (sd + 1) + j; I.push(b, b + 1, b + sd + 2, b, b + sd + 2, b + sd + 1); } } }); };
    const half = (s, z, m, n) => { const o = []; for (let i = 0; i <= n; i++) { const u = i / n, x = HX(u), y = HY(u); o.push([s * (x * m), CY + 1 + (y - CY - 1) * m, z]); } return o; };
    [-1, 1].forEach(s => { rod(half(s, 0.15, 1.012, 64), 0.42, 8); rod(half(s, 0.35, 0.965, 64), 0.12, 5); for (let k = 1; k <= 5; k++) rod(half(s, -6 * k, 1, 40), 0.17, 5);
      for (let k = 1; k < 16; k++) { const u = k / 16, x = s * HX(u), y = HY(u); rod([[x, y, 0], [x, y, ZB]], 0.085, 4); }
      rod(half(s, 0.1, 0.60, 48), 0.13, 5); for (let k = 2; k <= 15; k++) { const u = k / 16, x = HX(u), y = HY(u), a = [s * x * 0.60, CY + 1 + (y - CY - 1) * 0.60, 0.1]; if (door(a[0], a[1])) { let e = 0; while (e < 1 && door(mix(a[0], s * x, e), mix(a[1], y, e))) e += 0.04; a[0] = mix(a[0], s * x, e); a[1] = mix(a[1], y, e); } rod([a, [s * x, y, 0.1]], 0.085, 4); }
      // the frame of the door, and its two leaves (K: which leaf)
      const fr = []; for (let i = 0; i <= 20; i++) { const x = DW * (1 - i / 20) + 0.0, yy = FL + DH - 2.2 + Math.sqrt(Math.max(0, 1 - x * x / (DW * DW))) * 2.2; if (i === 0) fr.push([s * DW, FL, 0.3]); fr.push([s * x, yy, 0.3]); } rod(fr, 0.24, 6); const lf = fr.map(p => [s * Math.max(0.06, Math.abs(p[0]) - 0.22), p[1] - (p[1] > FL + 1 ? 0.2 : 0), 0.15]); rod(lf, 0.11, 5, s); rod([[s * 0.08, FL, 0.15], [s * 0.08, FL + DH - 0.25, 0.15]], 0.11, 5, s); for (const y of [FL + 0.2, FL + 2.0, FL + 3.8]) rod([[s * 0.1, y, 0.15], [s * (DW - 0.22), y, 0.15]], 0.08, 4, s); rod([[s * DW * 0.5, FL, 0.15], [s * DW * 0.5, FL + DH - 0.7, 0.15]], 0.06, 4, s); });
    // the spire where the halves meet
    rod([[0, YN - 0.3, 0.2], [0, YN + 2.0, 0.2]], 0.13, 6);
    mesh(geoOf([["position", P, 3], ["normal", N, 3], ["aK", K, 1]], I), `uniform float uDoor; in vec3 position; in vec3 normal; in float aK; out vec3 vW; out vec3 vN; void main() { vec3 p = position, n = normal; if (abs(aK) > .5) { float a = uDoor * 1.75 * aK, c = cos(a), s = sin(a); p.x -= aK * ${F(DW)}; p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s); p.x += aK * ${F(DW)}; } vW = p; vN = n; gl_Position = pj(vW); }`,
      `in vec3 vW; in vec3 vN; void main() { vec3 n = normalize(vN); float b = fb(vW.xy * vec2(1.4, 1.1) + vW.z), e = sm5((uS - wk(vW, .1)) / 1.2); vec3 c = mix(vec3(.30, .34, .34), vec3(.62, .66, .64), smoothstep(.3, .6, b)); c = mix(c, vec3(.20, .11, .06), smoothstep(.56, .72, b) * .7 * (1. - e)); c = mix(c, vec3(.86, .82, .74), e * .7); vec3 l = lit(vW, n) + e * (side(vW.x * .8) * .22 + vec3(.14, .10, .05)) * (.55 + .45 * smoothstep(1., -.5, n.z)); // light runs along the iron when the house wakes
  float r = exp(-pow((uS - wk(vW, .1) - .25) * 3., 2.)); o = vec4(mist(c * l + (side(vW.x) * .8 + .2) * r * .9, vW) * uLight, 1.); }`); }

  // ----- the panes: blind with dust and rain at first, then clear. The front, and the long roof
  const PANE = `// d: dust; the warmth wipes it off from the door outwards
vec4 pane(vec3 w, vec3 n) { float e = sm5((uS - wk(w, vn(w.xy * .7 + w.z) * 1.2) + .3) / 1.3); vec3 V = normalize(uCam - w); float fr = pow(1. - abs(dot(V, n)), 3.), sm = fb(w.xy * vec2(.55, .22) + w.z * .3), run = vn(vec2(w.x * 7. + .5 * vn(vec2(w.y * 1.2, w.x)), w.y * .35 + uT * .6)) * smoothstep(.35, .6, vn(w.xy * vec2(1.1, .16) + vec2(0., uT * .2))); vec3 b = uR.xyz - w, a = uG.xyz - w; vec3 du = vec3(.034, .046, .056) * (.7 + .9 * sm); du += ROSE * uR.w * .42 * exp(-dot(b.xy, b.xy) * .030) * (.6 + .8 * sm) + GOLD * uG.w * .30 * exp(-dot(a, a) * .025); du += smoothstep(.55, .85, run) * vec3(.035, .050, .065) * uRain;
  float al = mix(.84 + .14 * sm, .05 + .10 * smoothstep(.62, .8, sm), e); vec3 cl = air(vec3(0., .1, -1.)) * 1.2 + side(w.x) * .10 * uWarm; vec3 c = mix(du, cl, e) * al; c += (vec3(.10, .15, .22) * (1. - .6 * uRain) + side(w.x) * .10 * uWarm) * fr * .8; 
  vec2 q = w.xy * 2.3, id = floor(q); float r = h21(id + floor(w.z)); vec2 f = fract(q) - .5 - .3 * vec2(sin(r * 60.), cos(r * 80.)); c += smoothstep(.13, .05, length(f * vec2(1., .8))) * step(.55, r) * (vec3(.10, .13, .16) + side(w.x) * .35 * uWarm) * .5; return vec4(c, al); }
`;
  { const g = flat(0, 0.1); mesh(g, `in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = pj(vW); }`, `in vec3 vW; ${PANE}void main() { float x = abs(vW.x), y = vW.y - ${F(FL + DH - 2.2)}; if (x < ${F(DW)} && (y < 0. || length(vec2(x / ${F(DW)}, y / 2.2)) < 1.)) discard; vec4 c = pane(vW, vec3(0., 0., 1.)); float d = dimL(vW + vec3(0., 0., .1)); o = vec4(mist(c.rgb / max(c.a, .02), vW) * c.a * uLight, c.a); }`, { blend: 1, order: 6 });
    // the leaves of the door
    const D = [], K = []; [-1, 1].forEach(s => { [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(q => { D.push(s * q[0] * DW, FL + q[1] * DH, 0.12); K.push(s); }); }); mesh(geoOf([["position", D, 3], ["aK", K, 1]]), `uniform float uDoor; in vec3 position; in float aK; out vec3 vW; out vec2 vP; void main() { vP = position.xy; vec3 p = position; float a = uDoor * 1.75 * aK, c = cos(a), s = sin(a); p.x -= aK * ${F(DW)}; p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); p.x += aK * ${F(DW)}; vW = p; gl_Position = pj(vW); }`, `in vec3 vW; in vec2 vP; ${PANE}void main() { float y = vP.y - ${F(FL + DH - 2.2)}; if (y > 0. && length(vec2(vP.x / ${F(DW)}, y / 2.2)) > 1.) discard; vec4 c = pane(vW, vec3(0., 0., 1.)); o = vec4(mist(c.rgb / max(c.a, .02), vW) * c.a * uLight, c.a); }`, { blend: 1, order: 6 });
    const P = [], N = [], I = [], n = 40; [-1, 1].forEach(s => { const B = P.length / 3; for (let i = 0; i <= n; i++) { const u = i / n, x = HX(u), y = HY(u), tx = HX(Math.min(1, u + 0.01)) - HX(Math.max(0, u - 0.01)), ty = HY(Math.min(1, u + 0.01)) - HY(Math.max(0, u - 0.01)), l = Math.hypot(tx, ty) || 1; [0, ZB].forEach(z => { P.push(s * x, y, z); N.push(s * ty / l, -tx / l, 0); }); if (i < n) { const k = B + i * 2; I.push(k, k + 1, k + 3, k, k + 3, k + 2); } } });
    mesh(geoOf([["position", P, 3], ["normal", N, 3]], I), `in vec3 position; in vec3 normal; out vec3 vW; out vec3 vN; void main() { vW = position; vN = normal; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; ${PANE}void main() { vec4 c = pane(vW, normalize(vN)); o = vec4(mist(c.rgb / max(c.a, .02), vW) * c.a * uLight, c.a); }`, { blend: 1, order: 4 }); }

  // ----- what is at the back of the house: leaves without number, soft, and lamps among them
  mesh(flat(ZB + 0.3, 0.1), `in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = pj(vW); }`, `in vec3 vW; void main() { vec2 p = vW.xy; float e = sm5((uS - wk(vW, .6)) / 1.8), a = fb(p * .8), b = fb(p * 2.1 + 9.), h = smoothstep(-8., 18., p.y); vec3 g = mix(vec3(.012, .040, .012), vec3(.085, .170, .035), smoothstep(.3, .7, a * .6 + b * .5)); g = mix(g, side(p.x + (b - .5) * 5.) * vec3(.62, .50, .60), smoothstep(.54, .66, b) * .75); vec3 c = g * (side(p.x) * .8 + vec3(.7, .62, .45)) * (.75 + .8 * h) * e + vec3(.010, .015, .020); o = vec4(mist(c, vW) * uLight, 1.); }`);

  // ----- the beds go up both sides in steps, the floor between them is of stone
  const YS = [FL, -6.6, -4.3, -1.8, 0.9, 3.8], stepX = k => k === 0 ? 3.0 : Math.max(3.0 + k * 0.9, tab(Xo, YS[k]) - 1.6);
  { const P = [], N = [], I = []; const quad = (a, b, n, z0, z1) => { const B = P.length / 3; [[a, z0], [b, z0], [b, z1], [a, z1]].forEach(([p, z]) => { P.push(p[0], p[1], z); N.push(...n); }); I.push(B, B + 1, B + 2, B, B + 2, B + 3); }, low = x => { let y = YT; while (y < 8 && tab(Xo, y) < x) y += 0.05; return y; };
    [-1, 1].forEach(s => { for (let k = 0; k < 5; k++) { const x0 = s * stepX(k), x1 = s * stepX(k + 1), y0 = YS[k], y1 = YS[k + 1]; quad([x0, y0], [x0, y1], [-s, 0.1, 0.2], -0.9, ZB); quad([x0, y1], [x1, y1], [0, 1, 0], -0.9, ZB); // its front end
        const B = P.length / 3; [[x0, k ? Math.max(FL, low(stepX(k)) + 0.3) : FL], [x1, Math.min(y1, Math.max(FL, low(stepX(k + 1)) + 0.3))], [x1, y1], [x0, y1]].forEach(p => { P.push(p[0], p[1], -0.9); N.push(0, 0, 1); }); I.push(B, B + 1, B + 2, B, B + 2, B + 3); } }); quad([-3.2, FL], [3.2, FL], [0, 1, 0], 3.5, ZB);
    mesh(geoOf([["position", P, 3], ["normal", N, 3]], I), `in vec3 position; in vec3 normal; out vec3 vW; out vec3 vN; void main() { vW = position; vN = normal; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; void main() { vec3 n = normalize(vN); vec2 p = abs(n.y) > .5 ? vW.xz : abs(n.x) > .5 ? vW.zy : vW.xy; vec3 c; if (n.y > .5 && abs(vW.x) < 3.1) { vec2 q = p * .62; float r = h21(floor(q)); vec2 f = abs(fract(q) - .5); c = mix(vec3(.10, .09, .08), mix(vec3(.38, .30, .22), vec3(.46, .40, .32), r), smoothstep(.48, .44, max(f.x, f.y))); } else if (n.y > .5) c = mix(vec3(.045, .032, .022), vec3(.07, .12, .03), smoothstep(.4, .6, vn(p * 1.3))); else { vec2 q = p * vec2(.55, 1.3); q.x += .5 * mod(floor(q.y), 2.); vec2 f = abs(fract(q) - .5); c = mix(vec3(.07, .06, .05), mix(vec3(.34, .20, .14), vec3(.42, .29, .20), h21(floor(q))), smoothstep(.48, .43, max(f.x, f.y))) ; c = mix(c, vec3(.08, .13, .03), smoothstep(.50, .68, fb(p * .8)) * .8); } c *= .6 + .6 * fb(p * 2.); o = vec4(mist(c * lit(vW, n), vW) * uLight, 1.); }`); }

  // ----- the garden. Every piece: where, which picture, how large, how it leans, which way it looks out
  const SA = [], SB = [], SN = [], TA = [], TB = [], FA = [], FB = [];
  const spr = (p, ty, s, a, n) => { SA.push(p[0], p[1], p[2], rnd()); SB.push(ty, s, a, rnd()); SN.push(...n); };
  // a place inside, on one of the steps
  const bed = (k, s) => { const a = stepX(k) + 0.3, b = stepX(k + 1) - 0.3; return [s * mix(a, Math.max(a, b), rnd()), YS[k + 1], mix(-1.6, ZB + 2, rnd())]; };
  for (let i = 0; i < 950; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(rnd() * 5), p = bed(k, s); if (i % 3 === 0) p[2] = -1.2 - 3 * rnd(); const q = rnd(); spr([p[0], p[1] + 0.5 + 0.5 * rnd(), p[2]], q < 0.36 ? 2 : q < 0.55 ? 6 : q < 0.80 ? 5 : 1, 1.3 + 1.1 * rnd(), q > 0.8 ? rnd() * 6 : 0, [(rnd() - 0.5) * 0.8, 0.5, 0.8]); }
  // fruit trees and camellias: a stem and a crown, set so that the crowns fill the humps of the heart
  const tree = (p, h, R) => { const lx = (rnd() - 0.5) * 1.2; TA.push(p[0], p[1] - 0.2, p[2], h); TB.push(lx, (rnd() - 0.5) * 0.6, R, rnd()); const m = 46; for (let i = 0; i < m; i++) { const a = rnd() * 6.283, v = Math.acos(1 - 1.75 * rnd()), r = 0.55 + 0.45 * rnd(), d = [Math.sin(v) * Math.cos(a), Math.cos(v), Math.sin(v) * Math.sin(a)], c = [p[0] + lx + d[0] * R * r * 1.1, p[1] + h + d[1] * R * 0.85 * r, p[2] + d[2] * R * r]; if (!inH(c[0], c[1], 0.7) || c[2] > -0.9) continue; spr(c, rnd() < 0.52 ? 7 : rnd() < 0.6 ? 1 : 2, 1.35 + 0.7 * rnd(), rnd() * 6.28, d); } };
  [-1, 1].forEach(s => { [[10.4, 1, -6, 7.6, 3.9], [5.2, -4.3, -9, 11, 3.4], [12.6, 3.8, -11, 5.4, 3.4], [8.4, -1.8, -16, 13.4, 3.6], [4.4, -6.6, -20, 14.6, 3.6], [11.4, 1, -22, 10, 4.2], [6.4, -4.3, -4, 5.4, 2.3], [8.0, -1.8, -27, 16, 4], [13.2, 3.8, -4, 3.0, 2.2], [2.9, -8.9, -26, 13, 3.4]].forEach(q => tree([s * (q[0] + rnd() - 0.5), q[1], q[2] + rnd()], q[3] * (0.94 + 0.12 * rnd()), q[4])); });
  // blossom that climbs along the front rib: a wreath round the heart; and hangs from the ribs behind
  for (let i = 0; i < 620; i++) { const s = i % 2 ? 1 : -1, u = Math.max(0.10, (i + rnd()) / 620), m = 0.985 - 0.085 * Math.pow(rnd(), 1.5); spr([s * HX(u) * m, CY + 1 + (HY(u) - CY - 1) * m, 0.55 + 0.4 * rnd()], rnd() < 0.72 ? 1 : 2, 0.62 + 0.42 * rnd(), rnd() * 6.28, [0, 0.2, 1]); }
  for (let i = 0; i < 330; i++) { const s = i % 2 ? 1 : -1, u = 0.42 + 0.55 * rnd(), k = Math.floor(rnd() * 5), z = -6 * k - (k ? 0 : 0.9) - rnd(); spr([s * HX(u) * 0.97, HY(u) - 0.35 - 1.2 * rnd(), z], rnd() < 0.72 ? 0 : 2, 1.5 + 1.5 * rnd(), 0, [0, -0.1, 1]); }
  // baskets that hang from the roof
  const BK = [[-8.6, 13.4, -3.4], [8.6, 13.4, -3.4], [-4.6, 9.4, -7], [4.6, 9.4, -7], [-12.2, 9.8, -8], [12.2, 9.8, -8], [-6.6, 14.6, -13], [6.6, 14.6, -13]];
  BK.forEach(b => { for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, r = 1.15 * Math.sqrt(rnd()); spr([b[0] + Math.cos(a) * r, b[1] + 0.2 - (i % 2 ? 0.9 : 0) + 0.5 * rnd(), b[2] + Math.sin(a) * r], i % 2 ? 0 : 1, i % 2 ? 1.1 + 0.9 * rnd() : 0.85 + 0.4 * rnd(), i % 2 ? 0 : rnd() * 6, [Math.cos(a), i % 2 ? -0.2 : 0.6, Math.sin(a) + 0.3]); } });
  // outside: dark bushes at the foot of the glass, reeds round the pond
  const OA = [], OB = []; for (let i = 0; i < 300; i++) { const s = i % 2 ? 1 : -1, x = 4.6 + 21 * Math.pow(rnd(), 0.8), z = 1.0 + 2.2 * rnd() - (x > 15 ? 10 * rnd() : 0), y = gy(s * x, z) + 0.3 + rnd() * Math.min(3.0, 0.4 + 0.18 * x); OA.push(s * x, y, z, rnd()); OB.push(rnd() < 0.7 ? 2 : 1, 1.4 + 0.9 * rnd()); }
  for (let i = 0; i < 1500 && OA.length < 4 * 1250; i++) { const a = rnd() * 6.283, r = 1.0 + 0.16 * Math.pow(rnd(), 1.4), x = Math.cos(a) * 40 * r, z = 53 + Math.sin(a) * 50 * r; if (Math.abs(x - (z > 60 ? wayX(z) : 0)) < 4.4 || pond(x, z) < -0.03) continue; OA.push(x, gy(x, z) + 0.9, z, rnd()); OB.push(rnd() < 0.75 ? 4 : 5, 1.3 + 1.0 * rnd()); }
  for (let i = 0; i < 900; i++) { const z = 105 + 90 * rnd(), s = i % 2 ? 1 : -1, x = wayX(z) + s * (3.0 + 9 * rnd() * rnd()); OA.push(x, gy(x, z) + 0.7, z, rnd()); OB.push(rnd() < 0.6 ? 4 : rnd() < 0.7 ? 2 : 5, 1.1 + 0.9 * rnd()); }
  { const S = [], I = [], a = 7, b = 8; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { S.push(i / a * 6.28318, j / b, 0); if (i < a && j < b) { const k = j * (a + 1) + i; I.push(k, k + 1, k + a + 2, k, k + a + 2, k + a + 1); } }
    // palms: a stem with rings, and fronds that bow
    const PM = [[-9.2, -1.8, -11, 12.6], [9.4, -1.8, -10, 12.0], [-5.6, -4.3, -14, 17.4], [5.9, -4.3, -15, 17.0], [-3.7, -6.6, -7.5, 9.0], [3.8, -6.6, -8.5, 8.4], [-12.4, 3.8, -7, 6.6], [12.6, 3.8, -8, 6.2]]; PM.forEach(p => { TA.push(p[0], p[1] - 0.2, p[2], p[3]); TB.push((rnd() - 0.5) * 1.5, 0, -1, rnd()); const lx = TB[TB.length - 4]; for (let i = 0; i < 17; i++) { FA.push(p[0] + lx, p[1] + p[3], p[2], i * 2.4 + rnd() * 0.5); FB.push(3.2 + 1.7 * rnd(), 0.15 + 1.0 * i / 17, rnd()); } });
    const g = geoOf([["position", S, 3]], I, true); inst(g, [["aA", TA, 4], ["aB", TB, 4]], TA.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; ${NOISE}out vec3 vW; out vec3 vN; out vec2 vP; void main() { float s = position.y, a = position.x, e = .15 + .85 * sm5((uS - wk(aA.xyz, 0.)) / 1.4); bool pm = aB.z < 0.; vec3 c = aA.xyz + vec3(aB.x * s * s + (pm ? 0. : .25 * sin(s * 5. + aA.x)), aA.w * s * e, aB.y * s); float r = (pm ? .30 * (1. - .35 * s) * (1. + .10 * sin(s * aA.w * 9.)) : .26 * (1. - .6 * s)) * (1. + .8 * exp(-s * 14.)); vP = vec2(a, s * aA.w); vN = vec3(cos(a), .1, sin(a)); vW = c + vN * r; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec2 vP; void main() { vec3 n = normalize(vN); vec3 c = mix(vec3(.075, .052, .036), vec3(.27, .19, .12), vn(vec2(vP.x * 2., vP.y * 3.))); o = vec4(mist(c * lit(vW, n), vW) * uLight, 1.); }`);
    const Q = [], J = []; for (let i = 0; i <= 8; i++) { Q.push(-1, i / 8, 0, 0, i / 8, 0, 1, i / 8, 0); if (i < 8) { const k = i * 3; J.push(k, k + 1, k + 4, k, k + 4, k + 3, k + 1, k + 2, k + 5, k + 1, k + 5, k + 4); } } const h = geoOf([["position", Q, 3]], J, true); inst(h, [["aA", FA, 4], ["aB", FB, 3]], FA.length / 4);
    mesh(h, `in vec3 position; in vec4 aA; in vec3 aB; ${NOISE}out vec3 vW; out vec3 vN; out vec2 vP; flat out float vK; void main() { float s = position.y, e = sm5((uS - wk(aA.xyz, .4 + aB.z * .5)) / 1.5); if (e <= .01) HIDE float el = mix(1.35, aB.y, e) + .05 * sin(uT * .9 + aB.z * 30.), L = aB.x * e; vec3 d = vec3(cos(aA.w), 0., sin(aA.w)), r = vec3(-d.z, 0., d.x); vec3 p = d * (sin(el) * s + .10 * s * s) * L + vec3(0., (cos(el) * s - .75 * s * s) * L, 0.); float w = .95 * pow(sin(3.1416 * (.06 + .92 * s)), .6); vP = vec2(position.x, s); vW = aA.xyz + p + r * position.x * w - vec3(0., .42 * abs(position.x) * w, 0.); vN = normalize(vec3(d.x * .4, 1., d.z * .4) + r * position.x * .6); vK = aB.z; gl_Position = pj(vW); }`, `in vec3 vW; in vec3 vN; in vec2 vP; flat in float vK; void main() { float x = abs(vP.x), f = fract(vP.y * 17. - x * 1.3); if (x > .07 && f < .30 + .35 * x) discard; if (x > .98 - .2 * f) discard; vec3 n = normalize(vN); if (dot(n, uCam - vW) < 0.) n = -n; vec3 c = mix(vec3(.045, .130, .025), vec3(.170, .330, .055), vK * .6 + .4 * f); c = mix(c, vec3(.32, .36, .10), smoothstep(.10, .04, x)); o = vec4(mist(c * (lit(vW, n) + uWarm * vec3(.20, .24, .06)), vW) * uLight, 1.); }`); }
  { const O = []; for (let i = 0; i < SA.length / 4; i++) O.push(i); O.sort((p, q) => SA[q * 4 + 2] - SA[p * 4 + 2]); [[SA, 4], [SB, 4], [SN, 3]].forEach(([Q, n]) => { const c = Q.slice(); O.forEach((o, i) => { for (let j = 0; j < n; j++) Q[i * n + j] = c[o * n + j]; }); });   // the nearest first: what they hide need not be drawn
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", SA, 4], ["aB", SB, 4], ["aN", SN, 3]], SA.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec4 aB; in vec3 aN; ${NOISE}out vec2 vP; flat out vec4 vK; out float vL; flat out vec3 vC; flat out vec3 vG; flat out vec4 vF; void main() { float e = sm5((uS - wk(aA.xyz, .3 + aA.w)) / 1.4), ty = aB.x; if (e <= .01 || (uMir > .5 && aA.z < -14.) || off(aA.xyz, aB.y * 2.)) HIDE vec3 c = aA.xyz + vec3(sin(uT * .8 + aA.x * .5 + aA.y * .3), .4 * sin(uT + aA.y), 0.) * .03;
  vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r); float s = aB.y * e; vP = position.xy * .5 + .5; vec2 q = position.xy; if (ty < .5) { float sw = .08 * sin(uT * 1.1 + aA.x * .5 + aA.w * 9.); q = vec2(q.x * .25 + (q.y - 1.) * sw, q.y - .9); vP.x = .5 + (vP.x - .5) * .43; } else { float a = aB.z + .04 * sin(uT + aA.w * 20.); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * .80; } vec3 vW = c + (r * q.x + u * q.y) * s; vK = vec4(ty, aA.w, aB.w, aA.x); vL = log2(max(uPx * length(uCam - c) * 512. / (aB.y * 1.6), 1.)); gl_Position = pj(vW);
  float x = aA.x + (aA.w - .5) * 2.2, sx = smoothstep(-1.4, 1.4, x); vec3 k = mix(mix(vec3(1., .40, .020), vec3(1., .68, .12), aB.w), mix(vec3(.92, .08, .26), vec3(1., .34, .54), aB.w), sx); if (ty < .5) k = mix(k, mix(vec3(1., .55, .04), vec3(.82, .16, .52), sx), .6); if (ty < 6.5) k = mix(k, vec3(1., .90, .82), aA.w > .86 ? .7 : .03);
  vec3 gn = mix(vec3(.050, .140, .022), vec3(.180, .320, .050), aB.w) * 1.1; float ao = .30 + .74 * smoothstep(-.8, 1.1, aN.y * .7 + aN.z * .8 + .2); vec3 l = lit(c, normalize(aN * 1.1 + vec3(0., 0., .45))) * ao; vC = k * l * 1.15 + k * .06 * uBeat; vG = gn * l; vF = mistF(c); float dm = dimL(c) * uLight; vC *= dm; vG *= dm; vF.rgb *= dm; }`,
      `in vec2 vP; flat in vec4 vK; in float vL; flat in vec3 vC; flat in vec3 vG; flat in vec4 vF; ${SPR}void main() { vec4 t = spr4(vK.x, vP); if (t.a * (1. + .22 * vL) < .45) discard; vec3 c = mix(mix(vC, vec3(dot(vC, vec3(.45))) + vC * .2, .7 * t.b * step(t.g, .5)), vG, t.g) * (.32 + .78 * t.r * t.r) * (.86 + .28 * vP.y); o = vec4(mix(c, vF.rgb, vF.a), 1.); }`);
    const L = []; for (let i = 0; i < OA.length / 4; i++) L.push([OA.slice(i * 4, i * 4 + 4), OB.slice(i * 2, i * 2 + 2)]); L.sort((a, b) => b[0][2] - a[0][2]); const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aA", L.flatMap(e => e[0]), 4], ["aB", L.flatMap(e => e[1]), 2]], L.length);
    mesh(h, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}out vec2 vP; flat out vec4 vK; out float vL; flat out vec3 vC; flat out vec4 vF; void main() { vec3 c = aA.xyz; if (off(c, aB.y * 2.) || uCam.z - c.z < uFoc * .25) HIDE vec3 f = uCam - c; f.y = 0.; f = normalize(f); vec3 r = vec3(f.z, 0., -f.x); vP = position.xy * .5 + .5; if (aA.w > .5) vP.x = 1. - vP.x; vec3 vW = c + (r * (position.x * .7 + (position.y + 1.) * (.02 + .05 * uRain) * sin(uT * 1.8 + aA.x)) + vec3(0., position.y * .85, 0.)) * aB.y; vC = lit(c, normalize(vec3(0., .5, .8))); vF = mistF(c); vK = vec4(aB.x, aA.w, aA.x, sm5((uS - ${F(T_WARM + 2)} - aA.w * 2.) / 1.5)); vL = log2(max(uPx * length(uCam - c) * 512. / (aB.y * 1.6), 1.)); gl_Position = pj(vW); }`,
      `in vec2 vP; flat in vec4 vK; in float vL; flat in vec3 vC; flat in vec4 vF; ${SPR}void main() { vec4 t = spr4(vK.x, vP); if (t.a * (1. + .25 * vL) < .45) discard; vec3 gn = mix(vec3(.030, .065, .026), vec3(.095, .150, .045), fract(vK.y * 13.)), k = mix(vec3(.16, .15, .20), side(vK.z) * .9, vK.w); vec3 c = mix(k, gn, t.g) * (.35 + .75 * t.r) * vC * (.55 + .7 * vP.y); o = vec4(mix(c, vF.rgb, vF.a) * uLight, 1.); }`); }

  // ----- the sky: rain clouds, then stars
  root.userData.sky = mesh(geoOf([["position", QUAD, 3]]), `uniform vec3 uCam; in vec3 position; out vec3 vW; void main() { vW = vec3(uCam.x + position.x * 620., uCam.y + position.y * 620., uCam.z - 640.); gl_Position = pj(vW); }`, `in vec3 vW; void main() { vec3 d = normalize(vW - uCam), c = air(d); vec2 st = d.xy / -d.z * 200., id = floor(st); float r = h21(id); vec2 q = fract(st) - .5 - .3 * vec2(sin(r * 60.), cos(r * 80.)); float clr = 1. - uRain; c += clr * step(.86, r) * smoothstep(.20, .02, length(q)) * (.35 + .75 * fract(r * 51.)) * (.7 + .3 * sin(uT * 2. + r * 90.)) * vec3(.85, .92, 1.); float mw = exp(-pow((d.y - .20 - d.x * .55) * 9., 2.)); c += clr * mw * vec3(.055, .065, .125) * smoothstep(.15, .9, fb(d.xy * 16.)) * .8;
  float cl = fb(vec2(d.x * 16. + uT * .05, d.y * 40.)), c2 = fb(vec2(d.x * 16. + uT * .05 + .3, d.y * 40. + .6)); c = mix(c, vec3(.045, .060, .085) * (.6 + 2.6 * clamp(cl - c2 + .25, 0., .7)), smoothstep(mix(.55, .25, uRain), .9, cl) * mix(.22, .9, uRain)); o = vec4(c * uLight, 1.); }`, { order: 3 });

  // ----- small lamps along the ribs that wake one after the other, the glow of the lamps outside, the light in the house
  { const A = [], B = []; const put = (x, y, z, w, on, ty) => { A.push(x, y, z, w); B.push(on, ty, rnd()); }; [-1, 1].forEach(s => { for (let k = 0; k < 6; k++) { const n = k ? 22 : 46; for (let i = 1; i <= n; i++) { const u = i / (n + 0.5); put(s * HX(u) * 1.0, HY(u), -6 * k + (k ? 0.3 : 0.75), k ? 0.15 : 0.21, T_WARM + 0.15 + u * 1.7 + k * 0.22, 0); } } }); LAMP.forEach(l => put(l[0], l[1] + 5.2, l[2] + 0.3, 3.4, l[3], 1)); BK.forEach(b => put(b[0], b[1] - 0.6, b[2] + 1.0, 1.0, T_WARM + 1.6, 1));
    const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 3]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec3 aB; ${NOISE}out vec2 vP; flat out vec4 vK; void main() { float e = clamp((uS - aB.x) / .5, 0., 1.); if (e <= 0. || uCam.z - aA.z < 8.) HIDE vec3 f = normalize(uCam - aA.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); float fl = exp(-(uS - aB.x) * 2.5); vP = position.xy; float w = aA.w * (aB.y < .5 ? 3.2 : 1.) * (1. + fl * .6); vK = vec4((aB.y < .5 ? mix(side(aA.x), vec3(1., .80, .50), .45) * (1.0 + 1.5 * fl) * (1. + .5 * uBeat) : vec3(1., .60, .24) * .34 * (1. - .25 * step(-1., -abs(aA.z) + 40.))) * e * dimL(aA.xyz), aB.y); vec4 mf = mistF(aA.xyz); vK.rgb *= 1. - mf.a * .8; gl_Position = pj(aA.xyz + (r * position.x + cross(f, r) * position.y) * w); }`, `in vec2 vP; flat in vec4 vK; void main() { float r = length(vP); if (r > 1.) discard; float a = vK.w < .5 ? smoothstep(.36, .22, r) * 1.6 + .30 * pow(1. - r, 2.) : pow(1. - r, 2.4) + .5 * pow(1. - r, 9.); o = vec4(vK.rgb * a * uLight, 0.); }`, { blend: 1, order: 8 });
    mesh(geoOf([["position", QUAD, 3]]), `in vec3 position; out vec2 vP; void main() { vP = position.xy; gl_Position = pj(vec3(position.x * 40., 5. + position.y * 34., 1.5)); }`, `in vec2 vP; void main() { float r = length(vP); o = vec4((side(vP.x * 14.) * .7 + vec3(.3, .2, .1)) * pow(max(1. - r, 0.), 2.) * .16 * uWarm * (1. + .5 * uBeat) * uLight, 0.); }`, { blend: 1, order: 7 }); }
  // ----- the two: a bright heart of light in a round glow
  { const h = geoOf([["position", QUAD, 3]], null, true); inst(h, [["aI", [0, 1], 1]], 2); mesh(h, `in vec3 position; in float aI; ${NOISE}out vec2 vP; flat out float vI; out float vA; void main() { vec4 q = aI < .5 ? uG : uR; vec3 f = normalize(uCam - q.xyz), r = normalize(cross(vec3(0., 1., 0.), f)); vP = position.xy * 7.; vI = aI; vA = q.w; gl_Position = pj(q.xyz + (r * position.x + cross(f, r) * position.y) * 7. + f * 2.); }`, `in vec2 vP; flat in float vI; in float vA; void main() { vec3 k = vI < .5 ? GOLD : ROSE; float r = length(vP); vec2 q = vec2(abs(vP.x), vP.y); q.y -= .62 * sqrt(q.x + .002) - .18; float hr = length(q * vec2(1., 1.12)) + .02 * sin(uT * 3. + vI * 2.); float co = smoothstep(.98, .70, hr), ed = smoothstep(1.02, .86, hr); float gl = pow(max(1. - r / 7., 0.), 3.) * .42 * vA * (1. - .6 * uWarm) + .5 * exp(-max(hr - .9, 0.) * 2.6) * vA * (1. - .4 * uWarm); vec3 c = k * gl + (k * .85 + vec3(.45, .34, .28) * co) * ed * min(vA * 1.5, 1.3) * smoothstep(0., .2, vA); o = vec4(c * uLight, min(ed * .9 + gl * .15, 1.)); }`, { blend: 1, order: 9 }); }

  // ----- the rain; sparks behind him; warm sparks out of the house; fireflies over the grass after the rain; petals in the house
  { const A = [], B = []; for (let i = 0; i < 1100; i++) { A.push(rnd(), rnd(), rnd(), 0); B.push(rnd(), rnd()); } for (let i = 0; i < 260; i++) { A.push(rnd(), rnd(), rnd(), 1); B.push(rnd(), rnd()); } for (let i = 0; i < 200; i++) { A.push(rnd(), rnd(), rnd(), 2); B.push(rnd(), rnd()); } for (let i = 0; i < 130; i++) { const s = i % 2 ? 1 : -1; A.push(s * (6 + 30 * rnd()), rnd(), 3 + 64 * rnd(), 3); B.push(rnd(), rnd()); }
    const W = []; for (let i = 0; i <= 16; i++) W.push(wayP(walkE(T_GO + (T_MEET - T_GO) * i / 16))); const g = geoOf([["position", QUAD, 3]], null, true); inst(g, [["aA", A, 4], ["aB", B, 2]], A.length / 4);
    mesh(g, `in vec3 position; in vec4 aA; in vec2 aB; ${NOISE}const vec3 WY[17] = vec3[17](${W.map(p => "vec3(" + p.map(e => F(e)).join(",") + ")").join(",")});
out vec2 vP; flat out vec4 vK; flat out float vM; void main() { vec3 c, k; float a, w; vM = aA.w; vP = position.xy;
  if (aA.w < .5) { if (uRain < .01) HIDE float H = 60., Z = uFoc * 1.1; vec3 b = vec3(.62 * uFoc, H, Z), o0 = vec3(uCam.x - b.x * .5, ${F(GR)}, uCam.z - Z - uFoc * .22); vec3 q = vec3(aA.x * b.x, (aA.y - uT * (1.0 + .4 * aB.x)) * H, aA.z * Z); q.x += q.y * .06; c = o0 + mod(q - o0, b); if (aB.y > uRain) HIDE if (c.z < .5 && c.z > -31. && abs(c.x) < 17. && c.y < 20.) HIDE a = .26 * uRain; vec3 la = uG.xyz - c; k = vec3(.45, .58, .75) + GOLD * uG.w * 5. / (1. + dot(la, la) * .04) + uWarm * side(c.x) * .8 * smoothstep(40., 5., abs(c.z)); vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)), dn = normalize(vec3(.06, 1., 0.)); float wd = max(.018, length(uCam - c) * uPx * .7); vK = vec4(k, a * min(1., .035 / wd + .25)); gl_Position = pj(c + r * position.x * wd + dn * position.y * 1.5); return; }
  else if (aA.w < 1.5) { float L = 1.1 + 1.4 * aA.y, tt = fract(aA.x + uT / L), b = (uS - tt * L - ${F(T_GO)}) / ${F(T_MEET - T_GO)}; if (b < .01 || b > 1.) HIDE float x = b * 16.; int i = int(min(x, 15.)); c = mix(WY[i], WY[i + 1], x - float(i)) + (vec3(aA.z, fract(aA.z * 17.), fract(aA.z * 31.)) - .5) * (1. + 2.4 * tt) - vec3(0., 2. * tt * tt, 0.); a = (1. - tt) * .9; k = GOLD; w = .09; }
  else if (aA.w < 2.5) { float on = sm5((uS - ${F(T_WARM + 1)} - aB.y * 2.) / 1.5), h = fract(aA.y - uT * (.030 + .02 * aB.y)); if (on <= 0.) HIDE c = vec3((aA.x - .5) * 24. * smoothstep(-.35, .55, h) + 1.2 * sin(uT * .4 + aB.y * 30. + h * 5.), -8. + 22. * h, -1.4 - 20. * aA.z); float q = uT * (1. + aB.y) + aB.y * 40.; vec3 p = vec3(position.x * .7, position.y * cos(q), position.y * sin(q)) * .26 * on * smoothstep(0., .05, h) * smoothstep(1., .9, h); vK = vec4(mix(side(c.x), vec3(1., .88, .78), .4 * fract(aB.y * 7.)) * .85, 1.); gl_Position = pj(c + p); return; }
  else { float on = sm5((uS - ${F(T_WARM + 4)} - aB.y * 3.) / 1.5); c = vec3(aA.x + 1.6 * sin(uT * .4 + aB.y * 40.), ${F(GR + 0.8)} + 4.5 * aA.y + .5 * sin(uT * .7 + aB.x * 30.), aA.z + sin(uT * .3 + aB.x * 9.)); a = on * (.55 + .5 * sin(uT * 1.4 + aB.y * 80.)); k = mix(side(c.x), vec3(.75, 1., .35), .35); w = .13; }
  if (a < .01) HIDE vec3 f = normalize(uCam - c), r = normalize(cross(vec3(0., 1., 0.), f)); float w0 = length(uCam - c) * uPx * 1.1; w = max(w, w0); vK = vec4(k, a); gl_Position = pj(c + (r * position.x + cross(f, r) * position.y) * w * 1.6); }`, `in vec2 vP; flat in vec4 vK; flat in float vM; void main() { if (vM < .5) { float a = (1. - vP.x * vP.x) * smoothstep(-1., .6, -vP.y) * smoothstep(1., .8, abs(vP.y)) * vK.a; o = vec4(vK.rgb * a * uLight, 0.); return; } float r = dot(vP, vP); if (r > 1.) discard; if (vM > 1.5 && vM < 2.5) { o = vec4(vK.rgb * uLight, 1.); return; } float a = (1. - r) * (1. - r) * vK.a; o = vec4(vK.rgb * 1.7 * a * uLight, a * .3); }`, { blend: 1, order: 9 }); }

  // ----- white butterflies in the house
  { const A = []; for (let i = 0; i < 14; i++) A.push(rnd(), rnd(), rnd(), i / 14); const P = [0, 0, 0.25, 0, 0, -0.25, 0.9, 0, 0.6, 0, 0, -0.1, 0.65, 0, -0.75, 0.9, 0, 0.1, 0, 0, 0.25, 0, 0, -0.25, -0.9, 0, 0.6, 0, 0, -0.1, -0.65, 0, -0.75, -0.9, 0, 0.1]; const g = geoOf([["position", P, 3]], null, true); inst(g, [["aA", A, 4]], 14);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}flat out float vK; out float vS; void main() { float e = sm5((uS - ${F(T_WARM + 3)} - aA.w * 2.) / 1.5); if (e <= 0.) HIDE float a = uT * (.35 + .25 * aA.x) + aA.w * 6.283; vec3 c = vec3(cos(a) * (4. + 6. * aA.y), 4. + 7. * (aA.z - .3) + 1.2 * sin(uT * .9 + aA.x * 20.), 1.6 + 1.2 * sin(a)); if (aA.z < .35) c = vec3(cos(a) * 9., -5. + 2. * sin(uT + aA.x * 9.), 8. + 5. * sin(a)); vec3 f = normalize(vec3(-sin(a), .3 * sin(uT * 2. + aA.x * 9.), .5 * cos(a))), r = normalize(cross(vec3(0., .8, .6), f)), u = cross(f, r); float fl = 1.1 * sin(uT * (9. + 3. * aA.x) + aA.y * 20.); vec3 p = position * .62 * e; p = vec3(p.x * cos(fl), abs(p.x) * sin(fl), p.z); vK = c.x; vS = .75 + .25 * sin(fl); gl_Position = pj(c + r * p.x + u * p.y + f * p.z); }`, `flat in float vK; in float vS; void main() { o = vec4(mix(vec3(1., .95, .88), side(vK), .25) * vS * uLight, 1.); }`); }

  // ----- the letters: small white hearts that settle before the sky
  { const HEART = []; { const n = 26; for (let i = 0; i < n; i++) [i, i + 1].forEach((j, q) => { const a = j / n * 6.2832; if (!q) HEART.push(0, 0, 0.3); HEART.push(Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16, 0); }); }
    const A = []; lets.forEach(l => A.push(l[0], l[1], l[2], rnd())); const g = geoOf([["position", HEART, 3]], null, true); inst(g, [["aA", A, 4]], lets.length);
    mesh(g, `in vec3 position; in vec4 aA; ${NOISE}out vec3 vP; void main() { float u = (uS - aA.z) / .9, e = sm5(u), tn = (1. - e) * 7.; if (u <= 0.) HIDE vec3 p = position * .62 * smoothstep(0., .25, u) * (1. + .07 * uBeat); p = vec3(p.x * cos(tn) + p.z * sin(tn), p.y, p.z * cos(tn) - p.x * sin(tn)); vP = position; vec3 w = mix(vec3(aA.x * 1.4, 27., 8.), vec3(aA.xy, ${F(ZL)}), e) + p; w.y += .05 * sin(uT * 1.3 + aA.w * 20.); gl_Position = pj(w); }`,
      `in vec3 vP; void main() { o = vec4(vec3(1., .97, .92) * (.95 + .35 * vP.z) * (1. + .2 * uBeat) * uLight, 1.); }`, { order: 8 }); }

  // ----- where the eye is. Each row: the second; the place looked at; half the width and height that must be seen; the angle round and up
  const FIN = [0, 1.0, 0], EL_END = 0.035;
  const CAM = [
    [0.0, -3, 2, 160, 13, 15, 0.05, 0.05],
    [1.4, 0, 0, 128, 11, 13, 0.02, 0.06],
    [3.0, 0, 0, 84, 11.5, 14, -0.02, 0.05],
    [4.4, 0, -1, 36, 12.5, 15, 0.02, 0.05],
    [T_DOOR, 0, -2.5, 4, 9.5, 11, 0.03, 0.05],
    [T_MEET, 0, -3.0, -3, 6.6, 8, -0.02, 0.035],
    [T_WARM + 0.4, 0, -2.0, -3, 7.4, 9, -0.03, 0.035],
    [T_WARM + 2.4, 0, 2.5, 0, 14, 16, -0.05, 0.04],
    [T_LIMB - 1.4, 0, 1.2, 0, 21, 24, 0.05, 0.04],
    [T_LIMB, FIN[0], FIN[1], 0, 21.5, 25, 0.03, 0.036],
    [T_LET + 1.7, 0, 6, 0, 18.5, 17, -0.02, 0.03],
    [T_STILL + 0.3, FIN[0], FIN[1], 0, 21, 24.5, -0.02, 0.035],
    [T_GLOW, FIN[0], FIN[1], 0, 21.5, 25, 0.0, EL_END],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, [4, 5]);
    const wide = sm((vhNow - vh) / (1 - vh)), fw = 0.75 * (1 - sm((t - T_DOOR + 1.6) / 1.8)), w = wayP(walkE(t));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const c0 = [mix(e[1], w[0], fw), e[2], mix(e[3], w[2] - 14, fw)], c = [0, 1, 2].map(i => mix(c0[i], FIN[i], wide));
    const az = mix(e[6], 0, wide) + 0.03 * Math.sin(t * 0.31) * sm((t - T_STILL) / 3), el = mix(e[7], EL_END, wide);
    camera.up.set(0, 1, 0); U.uFoc.value = D;
    return { pos: [c[0] + D * Math.cos(el) * Math.sin(az), c[1] + D * Math.sin(el), c[2] + D * Math.cos(el) * Math.cos(az)], tgt: c, focus: D, ap: 0.012 * Math.min(1.6, D / 60), near: 2, wide, exp: 1.18, bloom: mix(0.22, 0.13, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const g = wayP(walkE(t)), met = Math.exp(-Math.pow((t - T_MEET - 0.4) / 0.45, 2)), near = sm((t - T_MEET + 0.3) / 1.2), bob = 0.2 * Math.sin(t * 1.5), warm = sm((t - T_WARM) / 4.0), dim = 1 - 0.25 * warm;
    U.uG.value.set(g[0] + 0.3 * near, g[1] + bob, g[2], (1.3 + 0.5 * met + 0.15 * beat) * dim * sm((t + 0.2) / 0.8)); U.uR.value.set(HER[0] - 0.3 * near, HER[1] + 0.3 * near + 0.2 * Math.sin(t * 1.5 + 1.2 * (1 - near)), HER[2], (0.95 + 0.25 * near + 0.08 * Math.sin(t * 3.1) + 0.6 * met + 0.15 * beat) * dim * sm((t + 0.4) / 0.8));
    U.uWarm.value = warm; U.uRain.value = 1 - sm((t - T_WARM - 1.2) / 4.4); U.uDoor.value = sm((t - T_DOOR) / 1.1); U.uLet.value = sm((t - T_LET + 0.3) / 1.4); U.uS.value = t; U.uBeat.value = beat; U.uLight.value = Math.min(1, 0.25 + t / 1.2);
    U.uPx.value = KQ / c.pxq;                                           // how wide one pixel is, one unit before the eye
    return look(t, c.asp, st.vh, 1 / st.rn);
  }
  // the noise is painted once, before the first picture; then in every picture what the pond mirrors is drawn, upside down, half as fine
  const far0 = new THREE.Vector3(); let mi = null, mw = 0, mh = 0;
  function before({ renderer, camera: cam, RW, RH }) {
    if (!U.uNz.value) { renderer.setRenderTarget(nzPic); renderer.render(nzScene, cam); U.uNz.value = nzPic.texture; }
    const w = Math.ceil(RW / 2), h = Math.ceil(RH / 2); if (!mi || mw !== w || mh !== h) { if (mi) mi.dispose(); mi = new THREE.WebGLRenderTarget(w, h, { type: stage.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true }); mw = w; mh = h; }
    // only as high as the far shore of the pond is in the picture
    far0.set(0, GR, 2).project(cam); const top = Math.min(1, Math.max(0.02, far0.y * 0.5 + 0.56)); mi.scissorTest = false; U.uRes.value.set(RW, RH); U.uMi.value = null; U.uMir.value = 1; renderer.setRenderTarget(mi); renderer.clear(); mi.scissor.set(0, 0, w, Math.ceil(h * top)); mi.scissorTest = true; renderer.setRenderTarget(mi); renderer.render(scene, cam); U.uMir.value = 0; U.uMi.value = mi.texture;
  }
  return { scene, camera, frame, before, depthCoc: true, edge: [0.72, 0.84, 0.96], last: null, n: 2, T: { T_MEET, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV73(root, assets) {
  const glc = root.querySelector("#hv73-gl");
  const stage = makeStage(THREE, root.querySelector("#hv73-3d")), gla = makeGlass(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, AURO = (TREE + STEP) % N, PAPER = (AURO + STEP) % N, SOAP = (PAPER + STEP) % N, FLOCK = (SOAP + STEP) % N, SAND = (FLOCK + STEP) % N, POND = (SAND + STEP) % N, JIG = (POND + STEP) % N, HIVE = (JIG + STEP) % N, PANE = (HIVE + STEP) % N, LINE = (PANE + STEP) % N, YARD = (LINE + STEP) % N, CHIP = (YARD + STEP) % N, MOOR = (CHIP + STEP) % N, GLIM = (MOOR + STEP) % N, BERRY = (GLIM + STEP) % N, PALM = (BERRY + STEP) % N, ROOM = (PALM + STEP) % N, TILE = (ROOM + STEP) % N, MAZE = (TILE + STEP) % N, WAX = (MAZE + STEP) % N, DEEP = (WAX + STEP) % N, SUNF = (DEEP + STEP) % N, WING = (SUNF + STEP) % N, RICE = (WING + STEP) % N, ISLE = (RICE + STEP) % N, TULP = (ISLE + STEP) % N, BOOK = (TULP + STEP) % N, FOUN = (BOOK + STEP) % N, CENO = (FOUN + STEP) % N, LANE = (CENO + STEP) % N, SKYI = (LANE + STEP) % N, HOME = (SKYI + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 60.5 ? vec3(.72, .84, .96) : vI.z > 59.5 ? vec3(.80, .86, 1.) : vI.z > 58.5 ? vec3(1., .86, .72) : vI.z > 57.5 ? vec3(.60, .95, .92) : vI.z > 56.5 ? vec3(.80, .80, 1.) : vI.z > 55.5 ? vec3(1., .86, .66) : vI.z > 54.5 ? vec3(1., .78, .62) : vI.z > 53.5 ? vec3(.62, .95, .92) : vI.z > 52.5 ? vec3(.86, .98, .80) : vI.z > 51.5 ? vec3(1., .80, .55) : vI.z > 50.5 ? vec3(1., .84, .42) : vI.z > 49.5 ? vec3(1., .72, .36) : vI.z > 48.5 ? vec3(1., .70, .42) : vI.z > 47.5 ? vec3(1., .70, .50) : vI.z > 46.5 ? vec3(1., .62, .42) : vI.z > 45.5 ? vec3(1., .66, .50) : vI.z > 44.5 ? vec3(1., .80, .45) : vI.z > 43.5 ? vec3(1., .36, .40) : vI.z > 42.5 ? vec3(.85, 1., .45) : vI.z > 41.5 ? vec3(.50, .95, 1.) : vI.z > 40.5 ? vec3(.45, 1., .70) : vI.z > 39.5 ? vec3(1., .82, .55) : vI.z > 38.5 ? vec3(1., .95, .85) : vI.z > 37.5 ? vec3(.70, .82, 1.) : vI.z > 36.5 ? vec3(1., .80, .40) : vI.z > 35.5 ? vec3(1., .84, .70) : vI.z > 34.5 ? vec3(.78, 1., .94) : vI.z > 33.5 ? vec3(1., .86, .66) : vI.z > 32.5 ? vec3(1., .82, .78) : vI.z > 31.5 ? vec3(.86, 1., .84) : vI.z > 30.5 ? vec3(1., .90, .78) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 60.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 61. - vI.z;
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
      inst[k + 4] = i === HOME ? 61 : i === SKYI ? 60 : i === LANE ? 59 : i === CENO ? 58 : i === FOUN ? 57 : i === BOOK ? 56 : i === TULP ? 55 : i === ISLE ? 54 : i === RICE ? 53 : i === WING ? 52 : i === SUNF ? 51 : i === DEEP ? 50 : i === WAX ? 49 : i === MAZE ? 48 : i === TILE ? 47 : i === ROOM ? 46 : i === PALM ? 45 : i === BERRY ? 44 : i === GLIM ? 43 : i === MOOR ? 42 : i === CHIP ? 41 : i === YARD ? 40 : i === LINE ? 39 : i === PANE ? 38 : i === HIVE ? 37 : i === JIG ? 36 : i === POND ? 35 : i === SAND ? 34 : i === FLOCK ? 33 : i === SOAP ? 32 : i === PAPER ? 31 : i === AURO ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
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
    stage.draw(gla, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
