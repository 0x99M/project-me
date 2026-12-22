import * as THREE from "three";
// /hearts-v42 "The Aurora": the twenty-ninth bead holds a polar night over a frozen lake. A gold ribbon of light wakes in one side of the sky and wanders there alone, and a rose one alone in the other side. They lean toward each other and their ends touch: one arc across the night, and light runs through both. Then the arc curls and closes, and the two ribbons are one heart, gold in one half and rose in the other, lying again in the ice of the lake; stars fall into it and write an M and an S. After a touch the view pulls back: the night is inside a glass bead on the outline of a giant heart.
// Two shaders: one for the beads and one for the dark they float in. Only our bead is alive: a scene in three dimensions that three.js draws over it on a canvas of its own (makeStage, makeAurora). Every finished bead (kinds 2 to 29, the storm of /hearts-v13 to the trees of /hearts-v41) is a picture of how its story ended, cut from one sheet; the rest are empty glass, and stay empty rings however small they are seen.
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
// ---------- the aurora: a scene in three dimensions on the stage
// A polar night over a frozen lake: stars, a line of mountains, firs along the far shore, all of it lying again in the dark ice.
// A gold ribbon of light wakes in one side of the sky and wanders there alone; a rose one, alone, in the other side.
// They lean toward each other across the sky and their ends touch: one arc now, from one side of the night to the other, and light runs through both.
// Then the arc curls: its middle sinks, its ends come up and round and close, and the two ribbons are one heart, gold in one half and rose in the other.
// Stars fall into it and write an M and an S; the snow and the ice take the colours, and the heart lies in the lake as well.
function makeAurora(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const cl = x => Math.min(1, Math.max(0, x));
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const F = (x, n) => x.toFixed(n == null ? 4 : n);

  // ----- the moments of the story: each wakes; they lean; they touch; the arc begins to curl; the heart is closed; the stars come; all is still; it glows
  const T_0 = [0.3, 3.4], T_LEAN = 6.6, T_MEET = 10.0, T_TW = 12.8, T_LIMB = 17.6, T_LET = 19.2, T_STILL = 22.0, T_GLOW = 24.4, T_BEAT = 26.05;
  // where the sky's picture hangs; the heart's scale and the height of its tip; how wide the bright line is and how high the rays stand; what the bead holds
  const ZS = -40, HS = 0.75, Y0 = 10, CW = 1.15, HM = 9.0, RBEAD = 41, LAG = 1.3;

  // ----- the heart (x to the right, y up), and the letters in it
  const hx = th => 16 * Math.pow(Math.sin(th), 3), hy = th => 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
  const Wd = p => [p[0] * HS, Y0 + (p[1] + 17) * HS];
  const through = (pts, per) => { const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out; };
  const M_PTS = [[-11.0, -1.9], [-11.0, 5.9], [-7.8, 0.9], [-4.6, 5.9], [-4.6, -1.9]].map(Wd);
  const S_PTS = through([[10.5, 4.4], [8.9, 5.8], [6.7, 5.5], [5.5, 4.0], [6.3, 2.6], [8.0, 1.9], [9.7, 1.1], [10.4, -0.4], [9.4, -1.6], [7.2, -1.9], [5.5, -0.8]].map(Wd), 4);
  const along = (pts, step) => { const out = []; let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry; while (s < l) { out.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s += step; } carry = s - l; }
    out.push(pts[pts.length - 1].slice()); return out; };
  // a line of points, set again at even steps along its length
  const even = (pts, n) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const out = [], tot = L[L.length - 1]; let j = 0;
    for (let i = 0; i <= n; i++) { const d = tot * i / n; while (j < pts.length - 2 && L[j + 1] < d) j++; const u = cl((d - L[j]) / ((L[j + 1] - L[j]) || 1)); out.push([mix(pts[j][0], pts[j + 1][0], u), mix(pts[j][1], pts[j + 1][1], u)]); }
    return out; };

  // ----- the land: the far shore of the lake, and the ground that rises from it
  const shore = x => -15 + 2.5 * Math.sin(x * 0.042 + 1) + 1.5 * Math.sin(x * 0.1);

  // ----- each ribbon's way through the sky at three moments: alone; joined to the other in one arc; half of the heart. Its head (s = 0) is the end that meets the other.
  const NS = 200, WAY = [];
  for (let k = 0; k < 2; k++) {
    const sg = k ? 1 : -1, A = [], B = [], H = [];
    for (let i = 0; i <= 400; i++) { const s = i / 400;
      A.push([sg * (10.5 + 23 * s), 23 + 4.5 * Math.sin(s * 4.2 + k * 1.7) + 3 * s]);
      B.push([sg * 26 * s, 17 + 9 * s * s + 1.5 * Math.sin(6 * s)]);
      const th = Math.PI * (1 - s), p = Wd([hx(th), hy(th)]); H.push([sg * p[0], p[1]]); }
    WAY.push([even(A, NS), even(B, NS), even(H, NS)]);
  }
  const m2of = (t, s) => sm((t - T_TW - LAG * s) / (T_LIMB - T_TW - LAG));
  const head = (k, t) => { const W = WAY[k], m1 = sm((t - T_LEAN) / (T_MEET - T_LEAN)), m2 = m2of(t, 0); return [mix(mix(W[0][0][0], W[1][0][0], m1), W[2][0][0], m2), mix(mix(W[0][0][1], W[1][0][1], m1), W[2][0][1], m2), ZS]; };

  // ----- what the shaders share
  const V3 = THREE.Vector3, V4 = THREE.Vector4;
  const U = { uT: stage.U.uT, uCam: stage.U.uCam, uL: { value: new V3() }, uM: { value: new V4() }, uBeat: { value: 0 }, uPx: { value: 600 }, uFlip: { value: 1 } };
  const UM = Object.assign({}, U, { uFlip: { value: -1 } });          // the same, for what lies in the lake
  const COMMON = `uniform float uT, uBeat, uPx, uFlip; uniform vec3 uCam, uL; uniform vec4 uM;
const float ZS = ${F(ZS, 2)}, CW = ${F(CW, 3)}, HM = ${F(HM, 3)}, TTW = ${F(T_TW, 3)}, TLIMB = ${F(T_LIMB, 3)}, LAG = ${F(LAG, 3)};
const vec3 GOLD = vec3(1., .64, .18), ROSE = vec3(1., .28, .50);
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return v; }
float shore(float x) { return -15. + 2.5 * sin(x * .042 + 1.) + 1.5 * sin(x * .1); }
float ground(vec2 q) { float d = max(0., shore(q.x) - q.y); return 1.3 * (1. - exp(-d / 7.)) + .25 * sin(q.x * .21 + q.y * .3) * clamp(d / 4., 0., 1.); }
// the light the two ribbons throw on what is under them: gold from one side of the sky, rose from the other
vec3 glow(float x) { float w = .5 + .5 * tanh(x / 14.); return GOLD * uL.x * (1. - w) + ROSE * uL.y * w; }
// what lies in the lake is the same thing turned over, and the ice is not quite flat
vec3 lake(vec3 w) { if (uFlip < 0.) { w.x += .22 * sin(w.y * .8 + uT * 1.1) * smoothstep(0., 6., w.y); w.y = -w.y; } return w; }
`;
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const raw = (o, u) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: u || U }, o));
  const MAT = "uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix;\n";
  const ADD = { transparent: true, blending: THREE.AdditiveBlending, premultipliedAlpha: true, depthWrite: false };
  const UNDER = { depthTest: false, depthWrite: false };               // what lies in the lake is drawn first, and the land over it

  // ----- the sky: the night from the horizon up, a pale band of far green light low down, the river of stars, the stars. Below the horizon it is the same sky, turned over.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), raw({ side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vD; void main() { vD = position; vec4 w = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; in vec3 vD; out vec4 o;
${COMMON}void main() {
  vec3 rd = normalize(vD); rd.y = abs(rd.y);
  float el = rd.y, az = atan(rd.x, -rd.z);
  vec3 col = mix(vec3(.0060, .0125, .030), vec3(.0010, .0022, .0080), pow(clamp(el * 2.4, 0., 1.), .55));
  col += vec3(.003, .016, .013) * exp(-el * 16.) * (.6 + .5 * vn(vec2(az * 7., uT * .03)));
  float far = vn(vec2(az * 46. + uT * .05, 2.)); far = far * far * (.4 + vn(vec2(az * 9. - uT * .02, 5.)));
  float fe = (el - .085) / .05; col += vec3(.03, .30, .20) * .05 * far * exp(-fe * fe);
  float dm = el - (.34 + az * .55), band = exp(-dm * dm * 26.);
  if (band > .03) { float mw = fbm(vec2(az * 5. + el * 3., el * 9. - az * 2.)); col += vec3(.010, .013, .022) * band * (.25 + 1.3 * mw * mw); }
  for (int i = 0; i < 2; i++) {
    float N = i == 0 ? 44. : 96.; vec2 g = vec2(az, el) * N + float(i) * 31.7, id = floor(g), f = fract(g);
    float h = h21(id + 1.3);
    if (h > (i == 0 ? .55 : .35)) {
      vec2 c = .16 + .68 * vec2(h21(id + 3.1), h21(id + 7.7)); float r = length(f - c), w = max(i == 0 ? .034 : .050, 1.15 * fwidth(g.y));
      float b = (i == 0 ? 1.5 : .30) * pow(h21(id + 11.3), 5.) + (i == 0 ? .045 : .020), tw = .72 + .28 * sin(uT * (1.5 + 5. * h) + h * 60.);
      vec3 sc = mix(vec3(.75, .85, 1.), vec3(1., .88, .72), h21(id + 5.5));
      col += sc * b * tw * exp(-r * r / (w * w)) * min(1., pow((i == 0 ? .034 : .050) / w, 2.) * 1.6) * (1. + band);
    }
  }
  o = vec4(col, 1.);
}` }));
  sky.frustumCulled = false; sky.renderOrder = -20; scene.add(sky);

  // ----- the two ribbons: each a bright line along its way, and three sheets of rays standing up from it
  const ribbonGeo = (() => {
    const NV = 6, KINDS = 4, per = (NS + 1) * NV, n = 2 * KINDS * per;
    const aA = new Float32Array(n * 4), aB = new Float32Array(n * 4), aH = new Float32Array(n * 4), aS = new Float32Array(n * 4), idx = [];
    let v = 0;
    for (let k = 0; k < 2; k++) for (let kind = 0; kind < KINDS; kind++) {
      const v0 = v;
      for (let i = 0; i <= NS; i++) for (let j = 0; j < NV; j++, v++) {
        [aA, aB, aH].forEach((arr, w) => { const P = WAY[k][w], a = P[Math.max(0, i - 1)], b = P[Math.min(NS, i + 1)], p = P[i]; arr[v * 4] = p[0]; arr[v * 4 + 1] = p[1]; arr[v * 4 + 2] = b[0] - a[0]; arr[v * 4 + 3] = b[1] - a[1]; });
        aS[v * 4] = i / NS; aS[v * 4 + 1] = j / (NV - 1); aS[v * 4 + 2] = kind; aS[v * 4 + 3] = k;
      }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NV - 1; j++) { const a = v0 + i * NV + j, b = a + NV; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aA", new THREE.BufferAttribute(aA, 4)); g.setAttribute("aB", new THREE.BufferAttribute(aB, 4)); g.setAttribute("aH", new THREE.BufferAttribute(aH, 4)); g.setAttribute("aS", new THREE.BufferAttribute(aS, 4));
    g.setIndex(idx); return g;
  })();
  const ribbonMat = u => raw(Object.assign({ side: THREE.DoubleSide,
    vertexShader: `precision highp float; in vec4 aA, aB, aH, aS; ${MAT}out vec4 vS; out vec4 vE;
${COMMON}void main() {
  float s = aS.x, v = aS.y, kind = aS.z, k = aS.w, seed = kind * 1.7 + k * 5.3;
  // the heart closes from the head outward: the tail comes round last
  float m1 = uM.x, m2 = clamp((uT - TTW - LAG * s) / (TLIMB - TTW - LAG), 0., 1.); m2 = m2 * m2 * m2 * (m2 * (m2 * 6. - 15.) + 10.);
  vec4 P = mix(mix(aA, aB, m1), aH, m2);
  vec2 p = P.xy, tg = normalize(P.zw), nr = vec2(-tg.y, tg.x);
  // it never hangs still; but where the two are joined, and where the heart is closed, it holds
  float calm = mix(1., .20, m2), pin = mix(1., smoothstep(0., .16, s), uM.y) * mix(1., smoothstep(1., .84, s), m2);
  p += nr * (sin(s * 9. + uT * .55 + k * 2.) * 1.25 + sin(s * 21. - uT * .9 + k * 4.) * .42) * calm * pin;
  vec2 R = normalize(vec2(.05 * p.x / 15., 1.));
  vec3 w;
  if (kind < .5) { p += nr * (v - .5) * CW; w = vec3(p, ZS); }
  else { float lay = kind - 2.;
    p += nr * (sin(s * 33. + uT * .7 + seed * 3.) * .22 + lay * .22) * calm * pin;
    p += R * (v * HM - .35);
    w = vec3(p, ZS - .8 + lay * .7 + .9 * sin(s * 15. - uT * .5 + seed)); }
  // a sheet seen along itself is brighter
  float comp = 1. / clamp(abs(tg.x * R.y - tg.y * R.x), .34, 1.);
  // it wakes from its far end inward
  float T0 = k < .5 ? ${F(T_0[0], 3)} : ${F(T_0[1], 3)}, on = smoothstep(0., 1., (uT - T0 - 1.4 * (1. - s)) / 1.2);
  vS = aS; vE = vec4(comp, on, m2, 0.);
  gl_Position = projectionMatrix * viewMatrix * vec4(lake(w), 1.);
}`,
    fragmentShader: `precision highp float; in vec4 vS; in vec4 vE; out vec4 o;
${COMMON}void main() {
  float s = vS.x, v = vS.y, kind = vS.z, k = vS.w, seed = kind * 1.7 + k * 5.3, m2 = vE.z;
  vec3 C = k < .5 ? GOLD : ROSE, O = k < .5 ? ROSE : GOLD, TOP = k < .5 ? vec3(.62, .92, .30) : vec3(.58, .34, 1.);
  // where they are joined each has some of the other's colour
  C = mix(C, O, .45 * uM.y * exp(-s * 9.));
  float flick = .78 + .22 * vn(vec2(s * 14. - uT * .8, k * 9. + 3.));
  vec3 col;
  if (kind < .5) { float d = (v - .5) * 2., g = exp(-d * d * 6.5); col = mix(C, vec3(1., .96, .90), .5 * g * g) * g * 1.15 * flick; }
  else {
    float st = vn(vec2(s * 95. + uT * .22 * (kind - 2.), seed)); st = st * st * (.45 + 1.1 * vn(vec2(s * 270., seed + 4.)));
    float hh = .28 + .72 * vn(vec2(s * 7. - uT * .10, seed + 9.));
    float base = smoothstep(0., .09, v) * exp(-v * 3.1 / hh) * smoothstep(1., .45, v);
    vec3 c = mix(C, TOP, smoothstep(.05, .85, v) * (k < .5 ? .30 : .50)); c = mix(c, vec3(1., .96, .90), .30 * exp(-v * 16.));
    col = c * base * (.20 + 1.75 * st) * vE.x * .66 * flick;
  }
  // its ends fade into the night, until they have another end to hold
  float ends = mix(smoothstep(0., .05, s), 1., uM.y) * mix(smoothstep(1., .90, s), 1., smoothstep(.7, 1., m2));
  // when they touch, a brightness; and then a wave of it running out through both
  float flash = uM.z * exp(-s * 16.) * 3.2, wd = (s - uM.w) / .07, wave = exp(-wd * wd) * step(0., uM.w) * (1. - uM.w) * 1.6;
  col *= vE.y * ends * (1. + flash + wave) * (1. + .55 * uBeat) * (.55 + .45 * uL.z) * (uFlip < 0. ? .62 : 1.);
  o = vec4(col, 0.);
}` }, ADD), u);

  // ----- the mountains behind the lake: a line of peaks with snow on them
  const mountGeo = (() => { const N = 900, p = new Float32Array((N + 1) * 2 * 3), a = new Float32Array((N + 1) * 2 * 2), idx = [];
    for (let i = 0; i <= N; i++) { const x = mix(-175, 175, i / N); let r = 0, am = 0.55, f = 0.045;
      for (let o = 0; o < 6; o++) { const q = x * f + o * 7.3, c = Math.floor(q), u = q - c, w = u * u * (3 - 2 * u), nn = mix(hsh(c + o * 31), hsh(c + 1 + o * 31), w); r += am * (o < 2 ? 1 - Math.abs(2 * nn - 1) : nn); am *= 0.5; f *= 2.1; }
      const top = 2.2 + 6.4 * Math.pow(cl(r * 0.95), 1.5);
      for (let j = 0; j < 2; j++) { const v = (i * 2 + j); p[v * 3] = x; p[v * 3 + 1] = j ? top : 0; p[v * 3 + 2] = -35; a[v * 2] = j; a[v * 2 + 1] = top; }
      if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aV", new THREE.BufferAttribute(a, 2)); g.setIndex(idx); return g; })();
  const mountMat = (u, o) => raw(Object.assign({ side: THREE.DoubleSide,
    vertexShader: `precision highp float; in vec3 position; in vec2 aV; ${MAT}out vec3 vW; out vec2 vV;
${COMMON}void main() { vW = position; vV = aV; gl_Position = projectionMatrix * viewMatrix * vec4(lake(position), 1.); }`,
    fragmentShader: `precision highp float; in vec3 vW; in vec2 vV; out vec4 o;
${COMMON}void main() {
  float h = vW.y, top = vV.y, n = fbm(vec2(vW.x * .55, h * 1.3)), rk = fbm(vec2(vW.x * 1.7 + 9., h * .5));
  // snow lies where the slope lets it: more of it higher up, in streaks down the faces
  float snow = smoothstep(.30, .62, n + .55 * (h / 8.) - .25 * (1. - h / top)) * (.55 + .45 * rk);
  vec3 lit = vec3(.010, .017, .034) + glow(vW.x) * (.020 + .030 * smoothstep(top - 2.2, top, h));
  vec3 col = mix(vec3(.30, .34, .42) * (.5 + .7 * rk), vec3(.82, .90, 1.), snow) * lit * 2.2;
  col = mix(col, vec3(.014, .026, .048) + glow(vW.x) * .012, smoothstep(2.4, 0., h) * .7);        // the cold air low over the land
  o = vec4(col * (uFlip < 0. ? .7 : 1.), 1.);
}` }, o || {}), u);

  // ----- the far shore: snow rising from the ice
  const landGeo = new THREE.PlaneGeometry(350, 28, 200, 16); landGeo.rotateX(-Math.PI / 2); landGeo.translate(0, 0, -23);
  const landMat = (u, o) => raw(Object.assign({ side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vW;
${COMMON}void main() { vec3 w = position; w.y = ground(w.xz); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(lake(w), 1.); }`,
    fragmentShader: `precision highp float; in vec3 vW; out vec4 o;
${COMMON}void main() {
  float d = shore(vW.x) - vW.z + .5 * (vn(vW.xz * .9) - .5); if (d < -.05) discard;
  float n = fbm(vW.xz * .7), sp = pow(vn(vW.xz * 23.), 14.);
  vec3 lit = vec3(.012, .019, .038) + glow(vW.x) * .034;
  vec3 col = vec3(.80, .88, 1.) * lit * (1.5 + 1.1 * n) + glow(vW.x) * sp * .5;
  o = vec4(col * (uFlip < 0. ? .7 : 1.), smoothstep(-.05, .05, d));
}` }, o || {}), u);

  // ----- the firs along the shore: each three tiers of boughs with snow on them
  const firGeo = (() => { const S = 7, p = [], nn = [];
    for (let tier = 0; tier < 3; tier++) { const y0 = 0.10 + 0.27 * tier, y1 = y0 + 0.44 - 0.02 * tier, r = 0.30 - 0.075 * tier;
      for (let i = 0; i < S; i++) { const a0 = 2 * Math.PI * i / S, a1 = 2 * Math.PI * (i + 1) / S, am = (a0 + a1) / 2, sl = r / (y1 - y0);
        p.push(0, y1, 0, r * Math.cos(a0), y0, r * Math.sin(a0), r * Math.cos(a1), y0, r * Math.sin(a1));
        nn.push(Math.cos(am), sl, Math.sin(am), Math.cos(a0), sl, Math.sin(a0), Math.cos(a1), sl, Math.sin(a1)); } }
    const NF = 210, aI = new Float32Array(NF * 4);
    for (let i = 0; i < NF; i++) { const x = (hsh(i * 3.1 + 1) * 2 - 1) * 110, dz = 0.6 + 16 * Math.pow(hsh(i * 7.7 + 2), 1.6); aI[i * 4] = x; aI[i * 4 + 1] = shore(x) - dz; aI[i * 4 + 2] = (1.3 + 1.7 * hsh(i * 5.3 + 3)) * (0.8 + 0.4 * hsh(Math.floor(x / 9) + 40)); aI[i * 4 + 3] = hsh(i * 9.9 + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nn), 3));
    g.setAttribute("aI", new THREE.InstancedBufferAttribute(aI, 4)); g.instanceCount = NF; return g; })();
  const firMat = (u, o) => raw(Object.assign({ side: THREE.DoubleSide,
    vertexShader: `precision highp float; in vec3 position, normal; in vec4 aI; ${MAT}out vec3 vN; out vec3 vW; out vec2 vK;
${COMMON}void main() { float a = aI.w * 6.2832, c = cos(a), sn = sin(a);
  vec3 q = vec3(position.x * c - position.z * sn, position.y, position.x * sn + position.z * c) * vec3(1.15, 1., 1.15) * aI.z;
  vec3 w = vec3(aI.x, ground(aI.xy) - .06, aI.y) + q; vN = vec3(normal.x * c - normal.z * sn, normal.y, normal.x * sn + normal.z * c); vW = w; vK = vec2(position.y, aI.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(lake(w), 1.); }`,
    fragmentShader: `precision highp float; in vec3 vN; in vec3 vW; in vec2 vK; out vec4 o;
${COMMON}void main() { vec3 n = normalize(vN);
  float tier = fract((vK.x - .10) / .27), snow = smoothstep(.25, .75, tier + .5 * vn(vW.xy * 5. + vK.y * 30.) - .15) * smoothstep(-.2, .5, n.y);
  vec3 lit = vec3(.010, .017, .034) + glow(vW.x) * (.020 + .030 * max(n.y, 0.) + .020 * max(-n.z, 0.));
  vec3 col = mix(vec3(.10, .20, .17), vec3(.85, .92, 1.), snow) * lit * 2.0;
  o = vec4(col * (uFlip < 0. ? .7 : 1.), 1.);
}` }, o || {}), u);

  // ----- the stars that fall into the heart and write the letters
  const letterGeo = (() => { const pts = []; [M_PTS, S_PTS].forEach((L, k) => { const q = along(L, 0.62), n = q.length; q.forEach((e, i) => pts.push([e[0], e[1], i / n, k, hsh(i * 3.3 + k * 9.1)])); });
    const NL = pts.length, p = new Float32Array(NL * 3), a = new Float32Array(NL * 3);
    pts.forEach((e, i) => { p[i * 3] = e[0]; p[i * 3 + 1] = e[1]; p[i * 3 + 2] = ZS + 1.6; a[i * 3] = e[2]; a[i * 3 + 1] = e[3]; a[i * 3 + 2] = e[4]; });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aL", new THREE.BufferAttribute(a, 3)); return g; })();
  const letterMat = u => raw(Object.assign({ depthTest: false,
    vertexShader: `precision highp float; in vec3 position, aL; ${MAT}out vec3 vC;
${COMMON}void main() { float sd = aL.z, sg = aL.y * 2. - 1.;
  float e = clamp((uT - ${F(T_LET, 3)} - 2.3 * aL.x - .5 * sd) / 1.0, 0., 1.), f = 1. - e; f = f * f * f;
  // each comes down out of the high sky on a slant, and stops in its place
  vec3 w = position + vec3(-sg * 9. - 6. + 4. * sd, 30., 0.) * f;
  float tw = .80 + .20 * sin(uT * (1.6 + 2.6 * sd) + sd * 50.);
  vec4 mv = viewMatrix * vec4(lake(w), 1.); float core = .30 * uPx / max(-mv.z, .1), size = clamp(core * 3.2, 2., 64.);
  vC = mix(vec3(1., .93, .78), vec3(1., .86, .92), aL.y) * step(.001, e) * (.35 + .65 * e) * tw * (1.5 + 1.2 * f * e + .7 * uBeat) * min(1., core * core * 10. / (size * size) + .25) * (uFlip < 0. ? .6 : 1.);
  gl_Position = projectionMatrix * mv; gl_PointSize = size; }`,
    fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q, q); if (r2 > 1.) discard;
  float ray = exp(-abs(q.x) * 26.) * exp(-abs(q.y) * 3.2) + exp(-abs(q.y) * 26.) * exp(-abs(q.x) * 3.2);
  o = vec4(vC * (1.6 * exp(-r2 * 34.) + .22 * exp(-r2 * 5.) - .0015 + .45 * ray) * (1. - r2), 0.); }` }, ADD), u);

  // ----- put together. First what lies in the lake, turned over; then the ice over it; then the land, and the sky's lights last.
  const put = (geo, mat, order, points) => { const m = points ? new THREE.Points(geo, mat) : new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };
  put(ribbonGeo, ribbonMat(UM), -12).material.depthTest = false;
  put(letterGeo, letterMat(UM), -11, true);
  put(mountGeo, mountMat(UM, UNDER), -10);
  put(landGeo, landMat(UM, Object.assign({}, UNDER, { alphaToCoverage: false, transparent: true })), -9);
  put(firGeo, firMat(UM, UNDER), -8);
  // the ice: dark, a mirror at a low angle, with snow blown across it in long drifts
  { const g = new THREE.PlaneGeometry(1400, 700, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, 290);
    put(g, raw({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `precision highp float; in vec3 position; ${MAT}out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `precision highp float; in vec3 vW; out vec4 o;
${COMMON}void main() {
  if (vW.z < shore(vW.x) - .6) discard;
  vec3 v = uCam - vW; float dist = length(v), graze = 1. - clamp(v.y / dist * 7., 0., 1.);
  // the nearer and steeper the look, the less it mirrors
  float a = mix(.52, .26, graze);
  float fade = smoothstep(520., 60., dist);
  float dr = smoothstep(.56, .80, fbm(vec2(vW.x * .045 + 3., vW.z * .30))) * fade, fine = vn(vec2(vW.x * .6, vW.z * 4.));
  float crack = smoothstep(.035, .0, abs(vn(vW.xz * .16 + 20.) - .5)) * .25 * fade;
  vec3 snow = vec3(.80, .88, 1.) * (vec3(.012, .019, .038) + glow(vW.x) * .030) * (1.4 + .6 * fine);
  float sa = clamp(dr * .62 + crack * .3, 0., 1.);
  vec3 dark = vec3(.004, .010, .024);
  o = vec4(dark * a * (1. - sa) + snow * sa, a + (1. - a) * sa);
}` }), -7); }
  put(mountGeo, mountMat(U), 0);
  put(landGeo, landMat(U), 1);
  put(firGeo, firMat(U), 2);
  put(ribbonGeo, ribbonMat(U), 5);
  put(letterGeo, letterMat(U), 6, true);

  // ----- dust of ice in the air near the eye, catching the light
  { const NP = 140, p = new Float32Array(NP * 3), b = new Float32Array(NP);
    for (let i = 0; i < NP; i++) { p[i * 3] = (hsh(i * 3.7 + 1) * 2 - 1) * 26; p[i * 3 + 1] = 0.6 + 34 * hsh(i * 5.1 + 2); p[i * 3 + 2] = ZS + 6 + 30 * hsh(i * 7.7); b[i] = hsh(i * 9.9 + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aL", new THREE.BufferAttribute(b, 1));
    put(g, raw(Object.assign({
      vertexShader: `precision highp float; in vec3 position; in float aL; ${MAT}out vec3 vC;
${COMMON}void main() { float sd = aL;
  vec3 w = position + vec3(sin(uT * (.2 + .3 * sd) + sd * 40.) * 1.6, -mod(uT * (.25 + .3 * sd), 6.) + 3., cos(uT * .17 + sd * 11.) * 1.2);
  float tw = pow(.5 + .5 * sin(uT * (1.2 + 2.6 * sd) + sd * 60.), 6.);
  vec4 mv = viewMatrix * vec4(w, 1.); float core = .07 * uPx / max(-mv.z, .1), size = clamp(core, 2., 24.);
  vC = (vec3(.55, .65, .85) * .25 + glow(w.x) * .9) * tw * min(1., (core * core + .4) / (size * size)) * smoothstep(${F(T_0[0], 2)}, ${F(T_0[0] + 3, 2)}, uT);
  gl_Position = projectionMatrix * mv; gl_PointSize = size; }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q, q); if (r2 > 1.) discard; o = vec4(vC * (exp(-r2 * 5.) - .007 + 1.3 * exp(-r2 * 30.)), 0.); }` }, ADD)), 7, true); }

  // ----- where the eye is. Each row: the second; how much it follows the gold ribbon's head, the rose one's; else a place; half the width and height that must be seen; the angle round and up; how soft what is out of focus is
  const FIN = [0, 0.3, ZS], EL_END = 0.014;
  const CAM = [
    [0.0, 1, 0, -5, 1.5, 0, 9.5, 9.5, 0.12, -0.10, 0.01],
    [2.8, 1, 0, -4, 1.5, 0, 11, 11, 0.05, -0.08, 0.01],
    [3.8, 0, 0, 0, 16, ZS, 29, 17, 0.0, -0.03, 0.01],
    [4.9, 0, 1, 5, 1.5, 0, 9.5, 9.5, -0.12, -0.10, 0.01],
    [6.3, 0, 1, 4, 1.5, 0, 11, 11, -0.05, -0.08, 0.01],
    [T_LEAN + 0.5, 0, 0, 0, 16, ZS, 28, 17, 0.0, -0.03, 0.01],
    [8.8, 0.5, 0.5, 0, 2.5, 0, 13, 10, 0.05, -0.06, 0.01],
    [T_MEET, 0, 0, 0, 19.5, ZS, 7.5, 7.5, 0.0, -0.08, 0.01],
    [11.5, 0, 0, 0, 21, ZS, 18, 12, -0.04, -0.05, 0.01],
    [T_TW, 0, 0, 0, 19, ZS, 28, 17, 0.0, -0.03, 0.01],
    [15.4, 0, 0, 0, 20, ZS, 23, 20, 0.04, -0.03, 0.01],
    [T_LIMB + 0.2, 0, 0, 0, 22.5, ZS, 15, 17.5, 0.0, -0.02, 0.01],
    [20.2, 0, 0, 0, 12, ZS, 15.5, 29, 0.0, 0.0, 0.01],
    [T_STILL, 0, 0, FIN[0], FIN[1], FIN[2], 16, 40.5, 0.0, EL_END, 0.01],
    [T_GLOW, 0, 0, FIN[0], FIN[1], FIN[2], 16.5, 41, 0.0, EL_END, 0.01],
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
    const tanV = KQ * vh, tanH = tanV * asp, e = eye(t), own = Math.max(0, 1 - e[1] - e[2]), fol = e[1] + e[2];
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart and the lake keep their place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[6] / tanH, e[7] / tanV), RBEAD / KQ, wide);
    // a row that follows a ribbon's head gives only how far from it to look
    const c = [0, 1, 2].map(i => mix(e[3 + i] * (fol > 0 ? 1 : own) + g[i] * e[1] + r[i] * e[2], FIN[i], wide));
    const az = mix(e[8], 0, wide) + 0.004 * Math.sin(t * 0.31), el = mix(e[9], EL_END, wide) + 0.002 * Math.sin(t * 0.23);
    const pos = [c[0] + D * Math.cos(el) * Math.sin(az), 0, c[2] + D * Math.cos(el) * Math.cos(az)];
    pos[1] = Math.max(0.5, c[1] + D * Math.sin(el));
    return { pos, tgt: c, focus: D, ap: e[10], wide, exp: 1.0, bloom: 0.5, near: 4, ext: mix(Math.max(e[6], e[7]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const glowUp = sm((t - T_STILL + 1.5) / (T_GLOW - T_STILL + 1.5));
    // how much light each throws on the land: none before it wakes, more when the heart is whole
    U.uL.value.set(sm((t - T_0[0] - 0.8) / 2.5) * (0.55 + 0.45 * glowUp) * (1 + 0.3 * beat), sm((t - T_0[1] - 0.8) / 2.5) * (0.55 + 0.45 * glowUp) * (1 + 0.3 * beat), glowUp);
    const dm = t - T_MEET;
    U.uM.value.set(sm((t - T_LEAN) / (T_MEET - T_LEAN)), sm((t - T_MEET + 0.7) / 0.7), Math.exp(-dm * dm / 0.35), dm > 0 ? dm / 2.6 : -1);
    if (U.uM.value.w > 1) U.uM.value.w = -1;
    U.uBeat.value = beat; U.uPx.value = c.pxq / KQ;
    const L = look(t, c.asp, st.vh, 1 / st.rn, head(0, t), head(1, t));
    L.exp = Math.min(1, 0.2 + t / 1.4) * (1 - 0.08 * L.wide);
    return L;
  }
  return { scene, camera, frame, sky, depthCoc: true, edge: [0.80, 0.92, 1.0], last: null, T: { T_LEAN, T_MEET, T_TW, T_LIMB, T_STILL, T_LET, T_GLOW, T_BEAT }, root };
}

export function startHeartsV42(root, assets) {
  const glc = root.querySelector("#hv42-gl");
  const stage = makeStage(THREE, root.querySelector("#hv42-3d")), aurora = makeAurora(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, WIND = (GRAV + STEP) % N, TREE = (WIND + STEP) % N, HOME = (TREE + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 29.5 ? vec3(.80, .90, 1.) : vI.z > 28.5 ? vec3(1., .88, .70) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 29.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 30. - vI.z;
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
      inst[k + 4] = i === HOME ? 30 : i === TREE ? 29 : i === WIND ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
      let ds = Math.abs(i / N - sweep); ds = Math.min(ds, 1 - ds);
      let b = out * (0.75 * Math.exp(-ds * ds * 900) + 0.10 * Math.sin(clock * 2.3 + i * 2.4));
      if (i === HOME) b += out * (0.9 + 0.3 * Math.sin(clock * 1.1 + 2));
      if (i === GRAV) b += out * (0.8 + 0.3 * Math.sin(clock * 0.45 + 25));
      if (i === WIND) b += out * (0.8 + 0.3 * Math.sin(clock * 0.5 + 26));
      if (i === TREE) b += out * (0.8 + 0.3 * Math.sin(clock * 0.55 + 27));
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
    stage.draw(aurora, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
