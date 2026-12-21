import * as THREE from "three";
// /hearts-v41 "The Trees": the twenty-eighth bead holds a grassy hilltop. A gold sapling comes up alone and grows, and a rose one alone a little way off; each leans toward the other, their tips touch, they wind round each other, and above the winding each spreads its boughs to its own side. The leaves open, gold leaves on one and rose blossom on the other, and the two crowns are one heart; pale blossom opens along an M and an S in it, and the day ends golden with the sun in the heart's dip. After a touch the view pulls back: the hill is inside a glass bead on the outline of a giant heart.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeTrees). Every finished bead (kinds 2 to 28, the storm of /hearts-v13 to the window of /hearts-v40) is a picture of how its story ended, cut from one sheet; the rest are empty glass, and stay empty rings however small they are seen.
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
// ---------- the trees: a scene in three dimensions on the stage
// A grassy hilltop at dawn. A gold sapling comes up out of the grass alone and grows, straight; a rose one, alone, a little way off.
// Then each leans toward the other. Their tips touch; they wind round each other, climbing, and above the winding each spreads its boughs to its own side.
// The leaves open from the winding upward: gold leaves on one, rose blossom on the other, and the two crowns are one heart.
// The day goes to its golden end with the sun in the heart's dip; lights gather in the crown and write an M and an S.
function makeTrees(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const cl = x => Math.min(1, Math.max(0, x));
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const F = (x, n) => x.toFixed(n == null ? 4 : n);

  // ----- the moments of the story: each comes up; each has grown alone; they lean; they touch; the winding is done; the boughs are out; the crown is whole
  const T_0 = [0.25, 2.9], T_A = [4.5, 6.2], T_LEAN = 6.4, T_MEET = 10.0, T_TW = 13.0, T_LIMB = 16.6, T_STILL = 22.0, T_LET = 19.6, T_GLOW = 24.4, T_BEAT = 26.05;
  // how far apart they stand; how high each grows alone; where they touch; where the winding ends and the heart begins; the winding's radius; the heart's scale
  const XB = 1.2, YA = 0.8, YM = 2.0, YT = 3.0, RH = 0.108, HS = 0.165, TH = 1.05, RBEAD = 4.9;
  const hill = (x, z) => -1.6 * (1 - Math.exp(-(x * x + z * z) / 90));

  // ----- the heart the two crowns make (x to the right, y up), and the letters in it
  const hx = th => 16 * Math.pow(Math.sin(th), 3), hy = th => 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
  const Wd = p => [p[0] * HS, YT + (p[1] + 17) * HS];
  const NH = 160, HEART = []; for (let i = 0; i < NH; i++) { const th = 2 * Math.PI * i / NH; HEART.push(Wd([hx(th), hy(th)])); }
  const inH = (x, y) => { let c = false; for (let i = 0, j = NH - 1; i < NH; j = i++) { const a = HEART[i], b = HEART[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const dH = (x, y) => { let d = 1e9; for (let i = 0, j = NH - 1; i < NH; j = i++) { const a = HEART[j], b = HEART[i], bx = b[0] - a[0], by = b[1] - a[1], px = x - a[0], py = y - a[1], h = cl((px * bx + py * by) / (bx * bx + by * by)); d = Math.min(d, Math.hypot(px - bx * h, py - by * h)); } return d; };
  const thick = (x, y) => TH * Math.sqrt(cl(dH(x, y) / 1.0));        // how deep the crown is at this place: full in the middle of a lobe, nothing at the heart's edge
  const through = (pts, per) => { const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out; };
  const M_PTS = [[-11.0, -1.9], [-11.0, 5.9], [-7.8, 0.9], [-4.6, 5.9], [-4.6, -1.9]].map(Wd);
  const S_PTS = through([[10.5, 4.4], [8.9, 5.8], [6.7, 5.5], [5.5, 4.0], [6.3, 2.6], [8.0, 1.9], [9.7, 1.1], [10.4, -0.4], [9.4, -1.6], [7.2, -1.9], [5.5, -0.8]].map(Wd), 4);
  const along = (pts, step) => { const out = []; let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry; while (s < l) { out.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s += step; } carry = s - l; }
    out.push(pts[pts.length - 1].slice()); return out; };

  // ----- small vector help
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const bez3 = (a, b, c, d, u) => { const v = 1 - u; return [0, 1, 2].map(i => v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i]); };
  const bez2 = (a, b, c, u) => { const v = 1 - u; return [0, 1, 2].map(i => v * v * a[i] + 2 * v * u * b[i] + u * u * c[i]); };

  // ----- every stem, bough and twig is a tube along a line of points; it is only as long as it has grown, and as thick as its age
  const tubes = []; let NV = 0, NI = 0;
  function addTube(pts, sides, tree, grow, rad) {
    const n = pts.length, arc = new Float32Array(n), Tn = [], Nn = [], Bn = [];
    for (let j = 1; j < n; j++) arc[j] = arc[j - 1] + len(sub(pts[j], pts[j - 1]));
    for (let j = 0; j < n; j++) Tn.push(norm(sub(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)])));
    let N = norm(cross(Tn[0], Math.abs(Tn[0][2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    for (let j = 0; j < n; j++) { N = norm(sub(N, scl(Tn[j], dot(N, Tn[j])))); Nn.push(N); Bn.push(cross(Tn[j], N)); }
    const tb = { pts, arc, Nn, Bn, n, sides, tree, grow, rad, v0: NV, len: arc[n - 1] };
    NV += n * sides; NI += (n - 1) * sides * 6; tubes.push(tb); return tb;
  }
  const at = (tb, a) => { let j = 0; while (j < tb.n - 2 && tb.arc[j + 1] < a) j++; const u = cl((a - tb.arc[j]) / ((tb.arc[j + 1] - tb.arc[j]) || 1)); return { p: lerp(tb.pts[j], tb.pts[j + 1], u), N: lerp(tb.Nn[j], tb.Nn[j + 1], u), B: lerp(tb.Bn[j], tb.Bn[j + 1], u) }; };

  // the two stems: straight up alone; leaning in to the other; winding round it twice; then out and up into its own half of the heart
  const stems = [], twigEnds = [[], []];
  for (let k = 0; k < 2; k++) {
    const sg = k ? 1 : -1, pts = [], marks = [];
    for (let i = 0; i <= 22; i++) { const u = i / 22, y = mix(-0.08, YA, u); pts.push([sg * XB + 0.028 * Math.sin(y * 5.2 + k * 2), y, 0.02 * Math.sin(y * 4.1 + k)]); }
    marks.push(pts.length - 1);
    { const a = pts[pts.length - 1], b = [sg * XB * 0.99, YA + 0.52, 0], c = [sg * 0.46, YM - 0.50, 0], d = [RH * Math.cos(k ? 0 : Math.PI), YM, 0]; for (let i = 1; i <= 34; i++) pts.push(bez3(a, b, c, d, i / 34)); }
    marks.push(pts.length - 1);
    for (let i = 1; i <= 84; i++) { const u = i / 84, a = (k ? 0 : Math.PI) + 4 * Math.PI * u; pts.push([RH * Math.cos(a), mix(YM, YT - 0.05, u), RH * Math.sin(a)]); }
    marks.push(pts.length - 1);
    { const a = pts[pts.length - 1], b = [sg * RH, YT + 0.95, 0], c = [sg * 0.5, 4.95, 0.06], d = [sg * 1.28, 6.75, 0]; for (let i = 1; i <= 40; i++) pts.push(bez3(a, b, c, d, i / 40)); }
    marks.push(pts.length - 1);
    const st = { k, sg, marks };
    // how thick it is at last, along its length: a wide foot, a strong stem, slimmer where it winds, thin at the bough's end
    const full = j => { const y = pts[j][1]; if (j <= marks[1]) return mix(0.150, 0.112, j / marks[1]) * (1 + 0.55 * Math.exp(-Math.max(0, y) / 0.12)); if (j <= marks[2]) return mix(0.112, 0.098, cl((j - marks[1]) / 12)); return mix(0.098, 0.030, Math.pow((j - marks[2]) / (marks[3] - marks[2]), 0.8)); };
    const age = t => mix(0.17, 1, sm((t - T_0[k]) / (19.5 - T_0[k])));
    st.tb = addTube(pts, 9, k, t => st.arcAt(t), (a, g, t, j) => Math.max(0.001, Math.min(full(j) * age(t), 0.008 + 0.105 * Math.sqrt(Math.max(0, g - a)))));
    const A = marks.map(m => st.tb.arc[m]);
    const TT = [T_0[k], T_A[k], T_LEAN, T_MEET, T_TW, T_LIMB], AA = [0, A[0], A[0] + 0.06 * (A[1] - A[0]), A[1], A[2], A[3]];
    st.arcAt = t => { if (t <= TT[0]) return 0; if (t >= TT[5]) return AA[5]; let i = 0; while (TT[i + 1] < t) i++; const u = (t - TT[i]) / (TT[i + 1] - TT[i]); return mix(AA[i], AA[i + 1], mix(u, sm(u), 0.3)); };
    st.timeAt = a => { let lo = TT[0], hi = TT[5]; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (st.arcAt(m) < a) lo = m; else hi = m; } return hi; };
    st.A = A;
    stems.push(st);
  }
  // twigs on the young stems: they carry the first leaves, so that each is gold or rose from the start
  for (let k = 0; k < 2; k++) {
    const st = stems[k];
    for (let i = 0; i < 8; i++) {
      const a = mix(0.13, st.A[1] - 0.25, (i + 0.5) / 8), o = at(st.tb, a), ang = i * 2.4 + k * 1.3 + hsh(i * 3.1 + k) * 0.8;
      const out = norm(add(add(scl(o.N, Math.cos(ang)), scl(o.B, Math.sin(ang))), [0, 0.75, 0])), L = 0.24 + 0.16 * hsh(i * 7.7 + k * 5);
      const end = add(o.p, scl(out, L)), midp = add(add(o.p, scl(out, L * 0.5)), [0, 0.05, 0]), pts = [];
      for (let j = 0; j <= 6; j++) pts.push(bez2(o.p, midp, end, j / 6));
      const tb0 = st.timeAt(a) + 0.25, tb = addTube(pts, 4, k, t => tb.len * sm((t - tb0) / 1.1), (aa, g, t) => Math.max(0.001, Math.min(0.016 * (1 - 0.6 * aa / tb.len) * mix(0.6, 1.5, sm((t - tb0) / 12)), 0.002 + (g - aa) * 0.05)));
      twigEnds[k].push({ p: end, dir: out, t: tb0 + 0.55, mid: midp });
    }
  }
  // the boughs: from where each stem leaves the winding, into its own half of the heart (a few reach a little way over into the other's)
  const tips = [[], []];
  for (let k = 0; k < 2; k++) {
    const st = stems[k], sg = st.sg, NB = 24, NS = 52, tg = [];
    for (let i = 0; i < NB + NS; i++) {
      let best = null, bd = -1;
      for (let c = 0; c < 14; c++) {
        const x = sg * mix(-0.28, 2.75, hsh(i * 13.1 + c * 7.3 + k * 99)), y = mix(YT + 0.25, YT + 4.85, hsh(i * 5.9 + c * 3.7 + k * 41 + 2));
        if (!inH(x, y) || dH(x, y) < 0.12) continue;
        const z = (hsh(i * 3.3 + c * 9.1 + k * 17 + 5) * 2 - 1) * thick(x, y) * 0.82, p = [x, y, z];
        let d = 1e9; for (const q of tg) d = Math.min(d, len(sub(p, q)));
        if (d > bd) { bd = d; best = p; }
      }
      tg.push(best || [sg * 1.1, YT + 3, 0]);
    }
    const mains = [];
    for (let i = 0; i < NB; i++) {
      const T = tg[i];
      // it leaves the stem below where it is going, the higher the farther it has to climb
      let bj = st.marks[2] - 6, bs = 1e9;
      for (let j = st.marks[2] - 6; j <= st.marks[3] - 2; j++) { const p = st.tb.pts[j], d = len(sub(T, p)) + (p[1] > T[1] - 0.25 ? 3 * (p[1] - T[1] + 0.25) : 0); if (d < bs) { bs = d; bj = j; } }
      const A0 = st.tb.pts[bj], L = len(sub(T, A0)), ctl = add(lerp(A0, T, 0.45), [sg * 0.10 * L, 0.20 * L, (hsh(i * 9.1 + k) - 0.5) * 0.3 * L]), pts = [];
      for (let j = 0; j <= 9; j++) pts.push(bez2(A0, ctl, T, j / 9));
      const tb0 = st.timeAt(st.tb.arc[bj]) + 0.2, dur = 1.5 + 0.45 * L, r0 = 0.050 * (0.6 + 0.4 * cl(L / 2.2));
      const tb = addTube(pts, 5, k, t => tb.len * sm((t - tb0) / dur), (a, g, t) => Math.max(0.001, Math.min(r0 * (1 - 0.72 * a / tb.len) * mix(0.55, 1, sm((t - tb0) / 5)), 0.002 + (g - a) * 0.05)));
      mains.push({ tb, tb0, dur }); tips[k].push(T);
    }
    for (let i = NB; i < NB + NS; i++) {
      const T = tg[i]; let bm = null, ba = 0, bs = 1e9;
      for (const m of mains) for (let j = 3; j <= 8; j++) { const p = m.tb.pts[j], d = len(sub(T, p)); if (d < bs) { bs = d; bm = m; ba = j; } }
      const A0 = bm.tb.pts[ba], L = len(sub(T, A0)), ctl = add(lerp(A0, T, 0.5), [0, 0.16 * L, (hsh(i * 4.7 + k) - 0.5) * 0.25 * L]), pts = [];
      for (let j = 0; j <= 6; j++) pts.push(bez2(A0, ctl, T, j / 6));
      const tb0 = bm.tb0 + bm.dur * (0.3 + 0.6 * ba / 9), dur = 1.1 + 0.4 * L;
      const tb = addTube(pts, 4, k, t => tb.len * sm((t - tb0) / dur), (a, g, t) => Math.max(0.001, Math.min(0.020 * (1 - 0.7 * a / tb.len) * mix(0.6, 1, sm((t - tb0) / 4)), 0.002 + (g - a) * 0.04)));
      tips[k].push(T);
    }
  }
  const pos = new Float32Array(NV * 3), nor = new Float32Array(NV * 3), aC = new Float32Array(NV * 3), idx = new (NV > 65535 ? Uint32Array : Uint16Array)(NI);
  { let q = 0;
    for (const tb of tubes) { const S = tb.sides;
      for (let j = 0; j < tb.n; j++) for (let s = 0; s < S; s++) { const v = (tb.v0 + j * S + s) * 3; aC[v] = s / S; aC[v + 1] = tb.arc[j]; aC[v + 2] = tb.tree; }
      for (let j = 0; j < tb.n - 1; j++) for (let s = 0; s < S; s++) { const a = tb.v0 + j * S + s, b = tb.v0 + j * S + (s + 1) % S, c = a + S, d = b + S; idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; } } }
  const gTube = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3), aNor = new THREE.BufferAttribute(nor, 3); aPos.setUsage(THREE.DynamicDrawUsage); aNor.setUsage(THREE.DynamicDrawUsage);
  gTube.setAttribute("position", aPos); gTube.setAttribute("normal", aNor); gTube.setAttribute("aC", new THREE.BufferAttribute(aC, 3)); gTube.setIndex(new THREE.BufferAttribute(idx, 1));
  let grownAt = -1;
  const RING = {}; [4, 5, 9].forEach(S => { const c = new Float32Array(S), d = new Float32Array(S); for (let i = 0; i < S; i++) { c[i] = Math.cos(2 * Math.PI * i / S); d[i] = Math.sin(2 * Math.PI * i / S); } RING[S] = [c, d]; });
  function growTo(t) {
    t = Math.min(t, T_STILL); if (t === grownAt) return; grownAt = t; let wrote = false;
    for (const tb of tubes) {
      const g = Math.min(tb.len, tb.grow(t)), S = tb.sides, m = tb.n >> 1;
      // a tube that has not begun, or has stopped changing, is left as it was written last
      const r0 = g > 0 ? tb.rad(0, g, t, 0) : 0, rm = g > tb.arc[m] ? tb.rad(tb.arc[m], g, t, m) : 0;
      if (g === tb.g_ && r0 === tb.r0_ && rm === tb.rm_) continue; tb.g_ = g; tb.r0_ = r0; tb.rm_ = rm; wrote = true;
      const tip = at(tb, Math.max(0, g)), CA = RING[S][0], SA = RING[S][1];
      for (let j = 0; j < tb.n; j++) {
        const past = g <= 0 || tb.arc[j] >= g, C = past ? tip.p : tb.pts[j], N = past ? tip.N : tb.Nn[j], B = past ? tip.B : tb.Bn[j], r = past ? 0.0004 : tb.rad(tb.arc[j], g, t, j);
        const c0 = C[0], c1 = C[1], c2 = C[2], n0 = N[0], n1 = N[1], n2 = N[2], b0 = B[0], b1 = B[1], b2 = B[2];
        for (let q = 0, v = (tb.v0 + j * S) * 3; q < S; q++, v += 3) { const ca = CA[q], sa = SA[q], nx = n0 * ca + b0 * sa, ny = n1 * ca + b1 * sa, nz = n2 * ca + b2 * sa;
          pos[v] = c0 + nx * r; pos[v + 1] = c1 + ny * r; pos[v + 2] = c2 + nz * r; nor[v] = nx; nor[v + 1] = ny; nor[v + 2] = nz; }
      }
    }
    if (!wrote) return;
    aPos.needsUpdate = true; aNor.needsUpdate = true;
  }

  // ----- what the shaders share
  const V3 = THREE.Vector3;
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uSun: { value: new V3(0, 1, 0) }, uSunC: { value: new V3() }, uAmb: { value: new V3() }, uZen: { value: new V3() }, uHor: { value: new V3() }, uFog: { value: new V3() },
    uWind: { value: 1 }, uPx: { value: 600 }, uCrown: { value: 0 }, uFlow: { value: new V3() }, uBeat: { value: 0 }, uTipOn: { value: 1 }, uDusk: { value: 0 }, uTipG: { value: new V3() }, uTipR: { value: new V3() } };
  const COMMON = `uniform float uT, uWind, uPx, uCrown, uBeat, uTipOn, uDusk; uniform vec3 uCam, uSun, uSunC, uAmb, uZen, uHor, uFog, uFlow, uTipG, uTipR;
const float XB = ${F(XB, 3)}, YT = ${F(YT, 3)};
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return v; }
float hill(vec2 q) { return -1.6 * (1. - exp(-dot(q, q) / 90.)); }
// the wind moves the crown, more the higher: boughs and leaves by the same rule, so that the leaves stay on their boughs
vec3 sway(vec3 p) { float h = max(p.y - 2.3, 0.); p.x += (.020 * sin(uT * .9 + p.x * .7 + p.z) + .008 * sin(uT * 2.3 + p.y * 1.3)) * h * uWind; p.z += .014 * sin(uT * 1.1 + p.x * 1.1) * h * uWind; return p; }
`;
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const raw = (o, extra) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: U }, o, extra || {}));
  const MAT = "uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix;\n";

  // ----- the sky: its colour from the horizon up, the sun and its glow, slow clouds, two lines of far hills
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), raw({ side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vD; void main() { vD = position; vec4 w = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; in vec3 vD; out vec4 o;
${COMMON}void main() {
  vec3 rd = normalize(vD); float el = rd.y;
  vec3 col = mix(uHor, uZen, pow(clamp(el * 1.7 + .02, 0., 1.), .55));
  float sd = max(dot(rd, uSun), 0.);
  col += uSunC * (smoothstep(.99965, .99985, sd) * 9. + pow(sd, 220.) * .35 + pow(sd, 24.) * .10 + pow(sd, 4.) * .03);
  if (el > -.02) { vec2 q = rd.xz / (max(el, 0.) + .16) * .55 + vec2(uT * .006, 0.);
    float c = fbm(q * 1.15 + 3.), m = smoothstep(.56, .86, c) * smoothstep(-.02, .14, el);
    vec3 cc = mix(uHor, vec3(1.), .45) * (.22 + .80 * length(uAmb)) + uSunC * (.05 + .22 * pow(sd, 3.)) * smoothstep(.5, .9, c);
    col = mix(col, cc, m * .7); }
  float az = atan(rd.x, -rd.z);
  float r1 = .050 + .034 * vn(vec2(az * 2.6 + 1., 0.)) + .012 * vn(vec2(az * 9., 3.));
  col = mix(col, mix(uHor, uFog * .62, .55), smoothstep(.004, -.004, el - r1));
  float r2 = .020 + .026 * vn(vec2(az * 4.3 + 7., 5.)) + .006 * vn(vec2(az * 17., 1.));
  col = mix(col, mix(uHor, uFog * .50, .80), smoothstep(.003, -.003, el - r2));
  col = mix(col, uFog, smoothstep(.004, -.03, el));
  o = vec4(col, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; root.add(sky);

  // ----- the hill: grass, the shade of the crown, and small flowers that spread from each stem's foot, gold round one and rose round the other
  { const RN = 44, SN = 72, p = [], ix = [];
    for (let j = 0; j <= RN; j++) for (let s = 0; s < SN; s++) { const r = 70 * Math.pow(j / RN, 2.3), a = 2 * Math.PI * s / SN; p.push(r * Math.cos(a), hill(r, 0), r * Math.sin(a)); }
    for (let j = 0; j < RN; j++) for (let s = 0; s < SN; s++) { const a = j * SN + s, b = j * SN + (s + 1) % SN, c = a + SN, d = b + SN; if (j === 0) ix.push(a, d, c); else ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, raw({ side: THREE.DoubleSide,
      vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vW; out vec4 o;
${COMMON}void main() {
  vec2 p = vW.xz; float r = length(p), dist = length(vW - uCam);
  float n = fbm(p * .55 + 4.), n2 = vn(p * 9.), n3 = vn(p * vec2(47., 53.)) * smoothstep(26., 6., dist);
  vec3 g = mix(vec3(.10, .23, .06), vec3(.30, .44, .10), n) * (.74 + .42 * n2) * (.86 + .30 * n3);
  g = mix(g, g * vec3(1.25, 1.05, .6), uDusk * .5);
  vec3 col = g * (uAmb * 1.25 + uSunC * clamp(uSun.y * 1.1 + .22, 0., 1.) * .50);
  // the crown's shade lies away from the sun
  vec2 sc = -uSun.xz / max(uSun.y, .30) * 1.6, e = (p - sc) / vec2(3.3, 2.5);
  col *= 1. - .52 * uCrown * exp(-dot(e, e));
  col *= 1. - .45 * (exp(-dot(p - vec2(-XB, 0.), p - vec2(-XB, 0.)) / .035) * uFlow.x + exp(-dot(p - vec2(XB, 0.), p - vec2(XB, 0.)) / .035) * uFlow.y);
  // flowers, each in its own cell of the ground
  vec2 cq = p * 3.1, ci = floor(cq), cf = fract(cq) - .5; float hsd = h21(ci + 7.3);
  vec2 off = (vec2(h21(ci + 1.7), h21(ci + 9.1)) - .5) * .5, cc = (ci + .5 + off) / 3.1;
  float dg = length(cc - vec2(-XB, 0.)), dr = length(cc - vec2(XB, 0.)), fade = smoothstep(.55, .12, fwidth(cq.x) + fwidth(cq.y));
  float on = step(.52, hsd) * max(smoothstep(.5, 0., dg - uFlow.z * (.4 + .9 * h21(ci + 3.1))), smoothstep(.5, 0., dr - uFlow.z * (.4 + .9 * h21(ci + 5.9))));
  float fr = length(cf - off), rad = .10 + .07 * h21(ci + 2.2), disc = smoothstep(rad, rad * .55, fr) * on * fade;
  vec3 fc = mix(vec3(1., .74, .16), vec3(1., .36, .56), smoothstep(-.6, .6, cc.x + (h21(ci + 4.4) - .5) * 1.6));
  fc = mix(fc, vec3(1., .96, .86), smoothstep(rad * .45, 0., fr) * .75);
  col = mix(col, fc * (uAmb * 1.5 + uSunC * .42), disc);
  col = mix(col, uFog, 1. - exp(-r * r / 1500.));
  o = vec4(col, 1.); }` }));
    m.frustumCulled = false; root.add(m); }
  // blades of grass round the two, so that the ground is not flat when the eye is low
  { const NG = 9000, a = new Float32Array(NG * 4);
    for (let i = 0; i < NG; i++) { const r = 6.6 * Math.pow(hsh(i * 1.31 + 2), 0.62), an = hsh(i * 2.77 + 5) * 6.2832; a[i * 4] = r * Math.cos(an); a[i * 4 + 1] = r * Math.sin(an) * 0.8 + 0.7; a[i * 4 + 2] = 0.07 + 0.13 * hsh(i * 3.91 + 1); a[i * 4 + 3] = hsh(i * 5.3 + 9); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.setAttribute("aB", new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = NG;
    const m = new THREE.Mesh(g, raw({ side: THREE.DoubleSide,
      vertexShader: `precision highp float; in vec3 position; in vec4 aB; ${MAT}out vec3 vC;
${COMMON}void main() { float sd = aB.w, h = aB.z, y = position.y; vec3 rt = vec3(aB.x, hill(aB.xy) - .01, aB.y);
  float a = sd * 6.2832, w = sin(uT * 1.6 + aB.x * 1.3 + aB.y * .9 + sd * 6.) * .5 + sin(uT * 3.1 + sd * 20.) * .2;
  vec3 lean = vec3(cos(a), 0., sin(a)) * h * .30 + vec3(1., 0., .3) * h * .22 * w * uWind;
  vec3 side = normalize(cross(vec3(0., 1., 0.), uCam - rt));
  vec3 p = rt + side * position.x * .011 * (1. - y) + vec3(0., h, 0.) * y + lean * y * y;
  vec3 g = mix(vec3(.07, .17, .04), mix(vec3(.30, .46, .10), vec3(.46, .52, .14), sd), y);
  g = mix(g, g * vec3(1.25, 1.05, .6), uDusk * .5);
  vC = g * (uAmb * 1.25 + uSunC * (.30 + .38 * y) * clamp(uSun.y * 1.1 + .3, 0., 1.));
  vec2 sc = -uSun.xz / max(uSun.y, .30) * 1.6, e = (rt.xz - sc) / vec2(3.3, 2.5); vC *= 1. - .50 * uCrown * exp(-dot(e, e));
  vC = mix(vC, uFog, 1. - exp(-dot(rt.xz, rt.xz) / 1500.));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the wood
  { const m = new THREE.Mesh(gTube, raw({
      vertexShader: `precision highp float; in vec3 position; in vec3 normal; in vec3 aC; ${MAT}out vec3 vW; out vec3 vN; out vec3 vC;
${COMMON}void main() { vec3 p = sway(position); vW = p; vN = normal; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vW; in vec3 vN; in vec3 vC; out vec4 o;
${COMMON}void main() {
  vec3 N = normalize(vN), V = normalize(uCam - vW); float tr = vC.z;
  float rid = vn(vec2(vC.x * 18., vC.y * 6.)) * .6 + vn(vec2(vC.x * 46., vC.y * 26.)) * .4;
  float gr = vn(vec2(vC.x * 90., vC.y * 9.));
  vec3 alb = mix(vec3(.50, .31, .08), vec3(.42, .13, .19), tr) * (.42 + .80 * rid + .30 * gr);
  float ndl = dot(N, uSun);
  vec3 col = alb * (uAmb * 1.15 + uSunC * (max(ndl, 0.) * .85 + .10 * max(-ndl, 0.)));
  float fr = pow(1. - max(dot(N, V), 0.), 2.5);
  col += mix(vec3(1., .70, .22), vec3(1., .36, .52), tr) * fr * (.10 + .55 * length(uAmb)) * .55;
  col *= mix(.72, 1., smoothstep(YT + .2, YT - 1.2, vW.y) + (1. - uCrown));     // under the crown the wood is in its shade
  o = vec4(col, 1.); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- the leaves: gold leaves on one, rose blossom on the other; each opens when its time comes, from the winding upward and outward
  const leaves = [];
  for (let k = 0; k < 2; k++) {
    const sg = k ? 1 : -1, core = [sg * 0.95, YT + 3.2, 0];
    // the first few, on the young stems' twigs
    twigEnds[k].forEach((e, i) => { for (let j = 0; j < 4; j++) { const u = j / 3, p = add(lerp(e.mid, e.p, 0.35 + 0.65 * u), [(hsh(i * 3.3 + j * 7.1 + k) - 0.5) * 0.06, (hsh(i * 5.1 + j * 2.3 + k) - 0.5) * 0.05, (hsh(i * 9.7 + j * 1.9 + k) - 0.5) * 0.06]);
      leaves.push({ p, n: norm(add(scl(e.dir, 0.4), [0.1 * sg, 0.5, 0.75])), t: e.t + 0.25 * j, s: 0.10 + 0.05 * hsh(i * 4.9 + j * 3.1 + k), k, ao: 1 }); } });
    for (let j = 0; j < 3; j++) leaves.push({ p: [(j - 1) * 0.012, -0.015, j === 2 ? -0.01 : 0.01], n: norm([[-0.75, 0.62, 0.2], [0.75, 0.62, 0.2], [0.1, 0.95, -0.3]][j]), t: T_0[k] + 0.2 + 0.25 * j, s: k ? 0.10 : 0.125, k, ao: 9 });
    let made = 0, i = 0;
    while (made < 2500 && i < 60000) { i++;
      const x = sg * mix(-0.34, 2.8, hsh(i * 1.37 + k * 31)), y = mix(YT - 0.02, YT + 4.9, hsh(i * 2.91 + k * 57 + 1));
      if (!inH(x, y)) continue;
      const T = thick(x, y), u = hsh(i * 7.3 + k * 11 + 3), shell = 0.30 + 0.70 * Math.sqrt(u), front = hsh(i * 3.7 + k * 5 + 8) < 0.72 ? 1 : -1, z = front * (T * shell + 0.05);
      const p = [x, y, z], n = norm(add(scl(norm(sub(p, core)), 0.75), [0, 0.1, front * 0.9]));
      const fy = cl((y - YT) / (6.75 - YT)), xl = sg * (RH + (1.28 - RH) * Math.pow(fy, 1.6)), lat = Math.hypot(x - xl, z) / 1.7;
      leaves.push({ p, n, t: T_TW - 0.35 + (T_LIMB - T_TW) * fy + 1.0 * lat + 0.4 * hsh(i * 9.1 + k), s: 0.17 + 0.10 * hsh(i * 4.1 + k * 3), k, ao: mix(0.42, 1, shell) * (front > 0 ? 1 : 0.8) }); made++; }
  }
  [M_PTS, S_PTS].forEach((L, k) => { const q = along(L, 0.050), n = q.length;
    q.forEach((e, i) => { for (let j = 0; j < 2; j++) { const x = e[0] + (hsh(i * 3.1 + j * 7.7 + k) - 0.5) * 0.05, y = e[1] + (hsh(i * 5.3 + j * 2.9 + k) - 0.5) * 0.05;
      leaves.push({ p: [x, y, thick(x, y) + 0.17 + 0.04 * j], n: norm([(hsh(i + j * 9.1) - 0.5) * 0.3, 0.08, 1]), t: T_LET + 2.5 * i / n + 0.25 * j, s: 0.135 + 0.03 * hsh(i * 8.7 + j), k: 2, ao: 1.0 }); } }); });
  { const NL = leaves.length, aP = new Float32Array(NL * 3), aN = new Float32Array(NL * 3), aS = new Float32Array(NL * 4), aK = new Float32Array(NL * 2);
    leaves.forEach((l, i) => { aP.set(l.p, i * 3); aN.set(l.n, i * 3); aS[i * 4] = l.t; aS[i * 4 + 1] = l.s; aS[i * 4 + 2] = hsh(i * 1.93 + 4); aS[i * 4 + 3] = l.k; aK[i * 2] = l.ao; aK[i * 2 + 1] = hsh(i * 6.1 + 2); });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("aP", new THREE.InstancedBufferAttribute(aP, 3)); g.setAttribute("aN", new THREE.InstancedBufferAttribute(aN, 3)); g.setAttribute("aS", new THREE.InstancedBufferAttribute(aS, 4)); g.setAttribute("aK", new THREE.InstancedBufferAttribute(aK, 2));
    g.instanceCount = NL;
    const m = new THREE.Mesh(g, raw({ side: THREE.DoubleSide, alphaToCoverage: true,
      vertexShader: `precision highp float; in vec3 position; in vec3 aP; in vec3 aN; in vec4 aS; in vec2 aK; ${MAT}out vec2 vU; out vec3 vN; out vec3 vW; out vec4 vK;
${COMMON}void main() {
  float sd = aS.z, g = clamp((uT - aS.x) / 1.3, 0., 1.); g = g * g * (3. - 2. * g); g *= 1. + .22 * sin(3.14159 * g);
  bool tip = aK.x > 4.; if (tip) g = smoothstep(0., .9, uT - aS.x) * uTipOn;
  vec3 n = normalize(aN + .55 * (vec3(h21(vec2(sd, 1.)), h21(vec2(sd, 2.)), h21(vec2(sd, 3.))) - .5));
  vec3 t1 = normalize(cross(n, vec3(.31, .9, .22))), t2 = cross(n, t1); float a = sd * 6.2832 * 3.;
  vec3 d = cos(a) * t1 + sin(a) * t2; float bl = min(aS.w, 1.); d = normalize(mix(d, vec3(0., -1., 0.) - n * dot(n, vec3(0., -1., 0.)), .30 * (1. - bl)));
  if (tip) { d = normalize(aN); n = normalize(vec3(0., 0., 1.) - d * d.z); }
  float fl = (.30 * sin(uT * (1.9 + 2.6 * aK.y) + sd * 40.) + .14 * sin(uT * 5.3 + sd * 17.)) * uWind;
  n = normalize(n * cos(fl) + cross(d, n) * sin(fl)); vec3 s = cross(d, n);
  float sz = aS.y * g * (1. + .05 * uBeat);
  vec3 c = tip ? (aS.w < .5 ? uTipG : uTipR) + aP : sway(aP), w = c + sz * ((position.y + .5) * d * mix(1., .9, bl) + position.x * s * mix(.62, .9, bl));
  vU = position.xy + .5; vN = n; vW = w; vK = vec4(aS.w, sd, tip ? 1. : aK.x, g);
  gl_Position = g > .001 ? projectionMatrix * viewMatrix * vec4(w, 1.) : vec4(2., 2., 2., 1.); }`,
      fragmentShader: `precision highp float; in vec2 vU; in vec3 vN; in vec3 vW; in vec4 vK; out vec4 o;
${COMMON}void main() {
  float sd = vK.y, edge, shade = 1.; vec3 alb;
  if (vK.x < .5) {                                   // a gold leaf: pointed, with a rib down its middle
    float x = (vU.x - .5) * 2., y = vU.y, wd = pow(sin(3.14159 * pow(y, .72)), .8) * (1. - .30 * y) * .95;
    edge = wd - abs(x);
    alb = mix(vec3(.90, .36, .02), vec3(1., .60, .05), h21(vec2(sd, 7.))); alb = mix(alb, vec3(.80, .30, .04), step(.86, h21(vec2(sd, 9.))) * .7);
    shade = 1. - .28 * smoothstep(.07, .0, abs(x)) - .10 * smoothstep(.5, 1., abs(sin((y * 9. - abs(x) * 5.))));
  } else {                                           // a rose blossom: five petals round a pale middle
    vec2 q = (vU - .5) * 2.; float r = length(q), a = atan(q.y, q.x) + sd * 6.;
    edge = (.96 * (.56 + .44 * pow(abs(cos(2.5 * a)), .55)) - r) * .7;
    alb = mix(vec3(.96, .13, .36), vec3(1., .40, .58), smoothstep(.15, .95, r + (h21(vec2(sd, 5.)) - .5) * .5));
    alb = mix(alb, vec3(1., .86, .50), smoothstep(.20, .08, r));
    if (vK.x > 1.5) alb = mix(vec3(1., .96, .88), vec3(1., .78, .36), smoothstep(.22, .06, r)) * 1.1;
    shade = 1. - .16 * smoothstep(.75, 1., abs(sin(2.5 * a)));
  }
  float fw = max(fwidth(edge), 1e-4), cov = smoothstep(-.5 * fw, .9 * fw, edge);
  if (cov < .02) discard;
  vec3 V = normalize(uCam - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  float ndl = dot(N, uSun);
  // lit from the front it shows its colour; with the sun behind it, the light comes through and it glows
  vec3 col = alb * shade * (uAmb * 1.1 + uSunC * (max(ndl, 0.) * .70 + max(-ndl, 0.) * .46 * vec3(1.06, .97, .90)));
  col *= vK.z * mix(1., .80 + .40 * smoothstep(YT, YT + 4.6, vW.y), step(YT + .1, vW.y));
  col *= 1. + .22 * uBeat;
  o = vec4(col, cov); }` }));
    m.frustumCulled = false; root.add(m); }

  // ----- what falls from the crown once it is whole: gold leaves on one side, rose petals on the other
  const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  { const NF = 150, p = new Float32Array(NF * 3), a = new Float32Array(NF * 3);
    for (let i = 0; i < NF; i++) { const k = i % 2, sg = k ? 1 : -1; let x = 0, y = 0, c = 0; do { x = sg * mix(0.1, 2.6, hsh(i * 3.1 + c * 7.7)); y = mix(YT + 0.4, YT + 4.4, hsh(i * 5.3 + c * 2.9 + 1)); c++; } while (!inH(x, y) && c < 30);
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = (hsh(i * 7.9 + 3) * 2 - 1) * (thick(x, y) + 0.1); a[i * 3] = hsh(i * 1.7 + 6); a[i * 3 + 1] = 7 + 6 * hsh(i * 9.3 + 2); a[i * 3 + 2] = k; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aF", new THREE.BufferAttribute(a, 3));
    const m = new THREE.Points(g, raw({ transparent: true, depthWrite: false,
      vertexShader: `precision highp float; in vec3 position; in vec3 aF; ${MAT}out vec4 vC;
${COMMON}void main() { float sd = aF.x, per = aF.y, ph = fract((uT - ${F(T_STILL - 3, 2)}) / per + sd), life = ph * per, fall = min(life * .55, position.y - hill(position.xz) - .02);
  vec3 w = position + vec3(.35 * sin(life * 1.3 + sd * 30.) + .12 * life * uWind, -fall, .30 * cos(life * 1.1 + sd * 17.));
  float on = smoothstep(${F(T_STILL - 3, 2)}, ${F(T_STILL - 1, 2)}, uT - sd * per) * smoothstep(0., .5, life) * smoothstep(per, per - 1.2, life);
  vec3 alb = aF.z < .5 ? vec3(1., .66, .12) : vec3(1., .46, .62);
  vC = vec4(alb * (uAmb * 1.2 + uSunC * .75), on * .92);
  vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(.040 * uPx / max(-mv.z, .1) * (.7 + .6 * abs(sin(life * 3.1 + sd * 9.))), 1.5, 40.); }`,
      fragmentShader: `precision highp float; in vec4 vC; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q * vec2(1., 1.5), q * vec2(1., 1.5)); if (r2 > 1.) discard; o = vec4(vC.rgb, vC.a * smoothstep(1., .6, r2)); }` }));
    m.frustumCulled = false; m.renderOrder = 4; root.add(m); }

  // ----- motes that drift in the evening light
  { const NP = 110, p = new Float32Array(NP * 3), b = new Float32Array(NP * 2);
    for (let i = 0; i < NP; i++) { const an = hsh(i * 3.7 + 1) * 6.2832, rr = 0.8 + 3.6 * hsh(i * 5.1 + 2); p[i * 3] = rr * Math.cos(an); p[i * 3 + 1] = Math.max(0.3, YT + 1.6 + rr * Math.sin(an)); p[i * 3 + 2] = -0.6 + 2.6 * hsh(i * 7.7); b[i * 2] = hsh(i * 9.9 + 3); b[i * 2 + 1] = 14 + 5 * hsh(i * 4.1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aL", new THREE.BufferAttribute(b, 2));
    const m = new THREE.Points(g, raw(Object.assign({ depthTest: true,
      vertexShader: `precision highp float; in vec3 position; in vec2 aL; ${MAT}out vec3 vC;
${COMMON}void main() { float sd = aL.x;
  vec3 w = position + vec3(sin(uT * (.5 + sd) + sd * 40.), cos(uT * (.43 + .6 * sd) + sd * 23.), sin(uT * .37 + sd * 11.)) * .32;
  float on = smoothstep(aL.y, aL.y + 2.5, uT), tw = .5 + .5 * sin(uT * (1.4 + 2.2 * sd) + sd * 60.);
  vec4 mv = viewMatrix * vec4(w, 1.); float core = .034 * uPx / max(-mv.z, .1), size = clamp(core, 2., 40.);
  vC = mix(vec3(1., .80, .40), vec3(1., .70, .62), step(0., position.x)) * on * tw * (.9 + .8 * uBeat) * min(1., (core * core + .5) / (size * size));
  gl_Position = projectionMatrix * mv; gl_PointSize = size; }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q, q); if (r2 > 1.) discard; o = vec4(vC * (exp(-r2 * 4.5) - .011 + 1.2 * exp(-r2 * 30.)), 0.); }` }, ADD)));
    m.frustumCulled = false; m.renderOrder = 6; root.add(m); }

  // ----- where the eye is. Each row: the second; how much it follows the gold tip, the rose tip; else a place; half the width and height that must be seen; the angle round and up; how soft what is out of focus is
  const FIN = [0, 3.95, 0], EL_END = 0.035;
  const CAM = [
    [0.0, 1, 0, 0, 0.1, 0, 0.42, 0.46, 0.50, 0.16, 0.035],
    [2.4, 1, 0, 0, 0, 0, 0.62, 0.70, 0.22, 0.10, 0.04],
    [3.3, 0, 0, 0, 0.45, 0, 1.75, 1.2, 0.0, 0.07, 0.07],
    [4.3, 0, 1, 0, 0, 0, 0.50, 0.56, -0.50, 0.14, 0.035],
    [5.8, 0, 1, 0, 0, 0, 0.66, 0.74, -0.20, 0.10, 0.04],
    [T_LEAN + 0.3, 0, 0, 0, 0.75, 0, 1.7, 1.3, 0.0, 0.06, 0.07],
    [8.6, 0.5, 0.5, 0, 0, 0, 1.25, 1.1, 0.34, 0.0, 0.035],
    [T_MEET, 0, 0, 0, YM + 0.05, 0, 0.60, 0.66, 0.22, 0.05, 0.03],
    [11.5, 0.5, 0.5, 0, 0, 0, 0.70, 0.82, -0.62, -0.10, 0.03],
    [T_TW, 0, 0, 0, 2.65, 0, 1.35, 1.6, -0.28, -0.08, 0.05],
    [15.4, 0, 0, 0, 3.9, 0, 2.7, 3.3, 0.30, -0.14, 0.09],
    [18.4, 0, 0, 0, 4.5, 0, 3.1, 3.7, -0.24, 0.03, 0.12],
    [21.2, 0, 0, FIN[0], FIN[1], FIN[2], 3.2, 4.45, 0.0, EL_END, 0.16],
    [T_GLOW, 0, 0, FIN[0], FIN[1], FIN[2], 3.3, 4.55, 0.0, EL_END, 0.16],
  ];
  function eye(t) {
    const K = CAM, n = K.length, NC = K[0].length; if (t <= K[0][0]) return K[0]; if (t >= K[n - 1][0]) return K[n - 1];
    let k = 0; while (K[k + 1][0] < t) k++;
    const a = K[Math.max(0, k - 1)], b = K[k], c = K[k + 1], d = K[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 6 || i === 7, f = lg ? Math.log : x => x, A0 = f(a[i]), B0 = f(b[i]), C0 = f(c[i]), D0 = f(d[i]);
      // a smooth way through, that never goes past the next point and back
      let m1 = (C0 - A0) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D0 - B0) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C0 - B0; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B0 + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * C0 + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow, g, r) {
    const tanV = KQ * vh, tanH = tanV * asp, e = eye(t), own = Math.max(0, 1 - e[1] - e[2]);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the trees keep their place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[6] / tanH, e[7] / tanV), RBEAD / KQ, wide);
    const c = [0, 1, 2].map(i => mix(e[3 + i] * own + g[i] * e[1] + r[i] * e[2], FIN[i], wide));
    const az = mix(e[8], 0, wide) + 0.006 * Math.sin(t * 0.31), el = mix(e[9], EL_END, wide) + 0.003 * Math.sin(t * 0.23);
    const pos = [c[0] + D * Math.cos(el) * Math.sin(az), 0, c[2] + D * Math.cos(el) * Math.cos(az)];
    pos[1] = Math.max(hill(pos[0], pos[2]) + 0.16, c[1] + D * Math.sin(el));
    return { pos, tgt: c, focus: D, ap: mix(e[10], 0.05, wide), wide, exp: 1.0, bloom: 0.26, ext: mix(Math.max(e[6], e[7]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const key3 = (u, a, b, c, d) => { const e = d < 0.5 ? d * 2 : d * 2 - 1, p = d < 0.5 ? a : b, q = d < 0.5 ? b : c; u.value.set(mix(p[0], q[0], e), mix(p[1], q[1], e), mix(p[2], q[2], e)); };
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    growTo(t);
    // the day: from a cool dawn, through a clear morning, to a golden evening with the sun low behind the crown, in the heart's dip
    const d = cl(t / (T_GLOW - 1.2)), az = mix(-0.95, Math.PI, Math.pow(d, 0.85)), el = mix(0.20, 0.275, d) + 0.55 * Math.sin(Math.PI * d) * (1 - 0.35 * d);
    U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    key3(U.uSunC, [1.0, 0.58, 0.42], [1.55, 1.5, 1.4], [1.9, 1.05, 0.45], d);
    key3(U.uAmb, [0.16, 0.18, 0.28], [0.26, 0.32, 0.42], [0.26, 0.21, 0.24], d);
    key3(U.uZen, [0.10, 0.14, 0.32], [0.07, 0.20, 0.50], [0.10, 0.15, 0.36], d);
    key3(U.uHor, [0.62, 0.40, 0.36], [0.36, 0.50, 0.66], [0.80, 0.46, 0.22], d);
    key3(U.uFog, [0.30, 0.27, 0.32], [0.28, 0.40, 0.46], [0.44, 0.30, 0.20], d);
    U.uSunC.value.multiplyScalar(1 + 0.25 * beat); U.uAmb.value.multiplyScalar(1 + 0.2 * beat);
    U.uDusk.value = sm((d - 0.6) / 0.4); U.uBeat.value = beat; U.uPx.value = c.pxq / KQ;
    U.uWind.value = 0.75 + 0.35 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 0.83 + 1);
    U.uCrown.value = sm((t - T_TW - 0.5) / (T_STILL - T_TW - 1.5));
    U.uFlow.value.set(sm((t - T_0[0]) / 1.5), sm((t - T_0[1]) / 1.5), Math.max(0, (t - 4) * 0.36));
    const g = at(stems[0].tb, stems[0].arcAt(t)).p, r = at(stems[1].tb, stems[1].arcAt(t)).p;
    U.uTipG.value.set(g[0], g[1], g[2]); U.uTipR.value.set(r[0], r[1], r[2]); U.uTipOn.value = 1 - sm((t - T_TW + 0.4) / 1.2);
    const L = look(t, c.asp, st.vh, 1 / st.rn, g, r);
    L.exp = mix(1.15, 1.0, d) * Math.min(1, 0.25 + t / 1.6) * (1 - 0.14 * L.wide);
    return L;
  }
  return { scene, camera, frame, sky, depthCoc: true, edge: [1.0, 0.88, 0.72], last: null, T: { T_LEAN, T_MEET, T_TW, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, count: leaves.length, root };
}

export function startHeartsV41(root, assets) {
  const glc = root.querySelector("#hv41-gl");
  const stage = makeStage(THREE, root.querySelector("#hv41-3d")), trees = makeTrees(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, HOME = (WIND + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 28.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 29. - vI.z;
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
      inst[k + 4] = i === HOME ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
      let ds = Math.abs(i / N - sweep); ds = Math.min(ds, 1 - ds);
      let b = out * (0.75 * Math.exp(-ds * ds * 900) + 0.10 * Math.sin(clock * 2.3 + i * 2.4));
      if (i === HOME) b += out * (0.9 + 0.3 * Math.sin(clock * 1.1 + 2));
      if (i === GRAV) b += out * (0.8 + 0.3 * Math.sin(clock * 0.45 + 25));
      if (i === WIND) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 26));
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
    stage.draw(trees, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
