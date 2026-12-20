import * as THREE from "three";
// /hearts-v39 "The Gravity": the twenty-sixth bead holds deep space, and space itself drawn as a sheet of fine lines. A gold star crosses it alone, the sheet dipping under it, its way straight; a rose star, alone, the same. Their ways cross: each bends the sheet under the other and neither goes straight again. They swing apart, round, and fall back together, wind round each other down to one place and circle each other there for good, and their circling sends waves out through the sheet. The eye rises: the ways they went are a heart, gold up one side and rose up the other; the waves wake stars along it, and stars inside it join up into an M and an S. After a touch the view pulls back: all that space is inside a glass bead on the outline of a giant heart.
// Two shaders: one for the beads (ours is plain glass here, and so are the home's, the marbles', the umbrellas', the trains', the balloons', the fireworks', the magnets', the clockwork's, the dominoes' and the cranes' above it: those eleven are scenes in three dimensions that three.js draws over their beads on a canvas of its own, see makeStage, makeGravity, makeHome, makeMarbles, makeUmbrellas, makeTrains, makeBalloons, makeFireworks, makeMagnets, makeClockwork, makeDominoes and makeCranes; above them the seahorses of /hearts-v28, the bloom of /hearts-v26, the ink of /hearts-v25, the hot chocolate of /hearts-v24, the snow of /hearts-v23, the oasis of /hearts-v22, the kites of /hearts-v21, the dress of /hearts-v20, the cloth of /hearts-v19, the lake of /hearts-v18, the sky of /hearts-v17, the tide of /hearts-v16, the meadow of /hearts-v15, the morning of /hearts-v14 and the storm of /hearts-v13, each at its end; the rest are empty glass) and one for the dark they float in.
// assets: where the twelve pictures are: one sheet that holds the oasis bead's and the kites bead's together (oasis; see /hearts-v22), the dress bead's two (room, dress), the cloth bead's two (light, wood), the lake bead's two (dusk, lantern) and the sky bead's five (nebula, sun, moon, corona, planets). The bead shader already holds as many pictures as a phone allows, so the oasis shares one sheet with the kites: on it are the desert and the same land as a garden, their cloud, glass heart, butterfly, water, trees, bushes, flowers, grass and fruit, and the kites bead's own sheet at a third of its size. The water, the rain's fall, the green's spread, the rainbow and the butterflies' flight are drawn live over them. The sun and the moon of the sky bead lie side by side in one picture now (sunmoon), which frees a sampler for the snow's sheet (snow; see /hearts-v23): the ground, three firs, a bush, a boulder, six crystals and two boot prints, from five photographs. The hot chocolate's five photographs (a room with a tartan blanket on its table, a wooden tray, two mugs, a copper jug; see /hearts-v24) lie on the same sheet as the snow's pieces, above them: the bead shader has no room for one more picture. The chocolate, the pour, the marshmallows, the steam, the heart and the letters are drawn live. The ink's four photographs (a dark desk top, a sheet of handmade paper, a brass inkwell and a white quill, all from straight above; see tools/assets25.py) lie on that sheet too, above the rest. The inkwell and the quill each serve twice; the ink, the letters, the heart, the light and the shades are drawn live. The bloom's six photographs (dry earth, meadow, stone heart, rose, leaf, galaxy) lie on the snow's sheet, above the ink's; its drop is the oasis' glass heart and the small plants round its stem are the oasis' too; the sky, the hills, the stem, the breaking of the heart, the gold in its breaks and the letters are drawn live. The seahorses' photographs (the water, the sand, one seahorse, four blades of sea grass, a clump of coral) lie on one sheet (sea), which also holds the lanterns' small picture and has taken its sampler.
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

// ---------- the cranes: a real scene in three dimensions, drawn by three.js on a canvas of its own that lies over the bead
// A curtain of paper cranes hangs on threads over a dark, polished floor. A gold crane and a rose one fly in, meet, circle each other
// and come to rest face to face; light runs out from them through the curtain and the cranes it wakes are one heart, gold and rose, with M and S in it.
function makeCranes(THREE, stage) {
  const KQ = stage.KQ, COC = stage.COC;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ----- the curtain: where each crane hangs, and which of them are the heart and the letters
  const DX = 0.64, DY = 0.60, COLS = 20, ROWS = 34, Y0 = 1.0, JB = 3, HC = 12, HR = 23;
  const YC = Y0 + (JB + HR * 1.12 / 2.25) * DY;                    // the heart's middle
  const HEART_HW = HC * DX, HEART_HH = HR * DY / 2, HEART_MY = Y0 + (JB + HR / 2) * DY;
  const PAIR = [0, YC - 0.75, 2.0];                               // where the two come to rest, before the curtain
  const FM = ["X...X", "XX.XX", "X.X.X", "X...X", "X...X", "X...X", "X...X"], FS = [".XXXX", "X....", "X....", ".XXX.", "....X", "....X", "XXXX."];
  const inHeart = (i, j) => { const u = i / HC * 1.13, v = (j - JB) / HR * 2.25 - 1, a = u * u + v * v - 1; return a * a * a - u * u * v * v * v <= 0; };
  const letter = (i, j) => { const r = JB + 18 - j; if (r < 0 || r > 6) return 0; if (i >= -8 && i <= -4) return FM[r][i + 8] === "X" ? 1 : 0; if (i >= 4 && i <= 8) return FS[r][i - 4] === "X" ? 1 : 0; return 0; };
  const cells = [];
  for (let i = -COLS; i <= COLS; i++) {
    const top = ROWS - 1 - Math.floor(hsh(i * 3.3 + 1) * 3), bot = Math.floor(hsh(i * 7.7 + 5) * 2.2);
    for (let j = bot; j <= top; j++) cells.push([i, j]);
  }
  // a few more, deeper in the room and nearer the eye, so that the room is full of them
  const extra = [];
  for (let k = 0; k < 420; k++) {
    const far = k % 5 !== 0;
    extra.push([(hsh(k * 1.7 + 0.3) - 0.5) * (far ? 90 : 30), 1.5 + hsh(k * 2.9 + 4.1) * (far ? 34 : 20), far ? -5 - hsh(k * 5.3 + 2.2) * 60 : 6 + hsh(k * 4.1 + 9) * 9, 0.27 + 0.1 * hsh(k * 9.1)]);
  }

  // ----- one paper crane: flat faces, as folded
  const tri = [];
  const T = (a, b, c, part, sh) => tri.push([a, b, c, part, sh == null ? 1 : sh]);
  { const A = [0, 0.30, 0], Fr = [0.42, 0.02, 0], Re = [-0.42, 0.02, 0], Bl = [0, 0, 0.16], Br = [0, 0, -0.16], Kb = [0, -0.16, 0];
    T(A, Fr, Bl, 0); T(A, Bl, Re, 0); T(A, Re, Br, 0); T(A, Br, Fr, 0);
    T(Kb, Bl, Fr, 0, 0.72); T(Kb, Re, Bl, 0, 0.72); T(Kb, Br, Re, 0, 0.72); T(Kb, Fr, Br, 0, 0.72);
    const Nl = [0.26, 0.04, 0.055], Nr = [0.26, 0.04, -0.055], Nf = [0.40, -0.05, 0], Nt = [0.80, 0.64, 0], Hd = [1.04, 0.45, 0], Hl = [0.755, 0.54, 0.035], Hr = [0.755, 0.54, -0.035];
    T(Nf, Nl, Nt, 2); T(Nf, Nt, Nr, 2); T(Nl, Nr, Nt, 2, 0.8);
    T(Nt, Hl, Hd, 2); T(Nt, Hd, Hr, 2); T(Hl, Hr, Hd, 2, 0.8);
    const Tl = [-0.26, 0.04, 0.055], Tr = [-0.26, 0.04, -0.055], Tf = [-0.40, -0.05, 0], Tt = [-0.94, 0.72, 0];
    T(Tf, Tt, Tl, 3); T(Tf, Tr, Tt, 3); T(Tl, Tt, Tr, 3, 0.8);
    for (const s of [1, -1]) {
      const Wf = [0.32, 0.06, s * 0.06], Wr = [-0.32, 0.06, s * 0.06], Wt = [-0.06, 0.10, s * 1.06], Wm = [0.16, 0.00, s * 0.52];
      T(Wr, Wf, Wt, s); T(Wf, Wm, Wt, s, 0.9);
    } }
  const NV = tri.length * 3, gp = new Float32Array(NV * 3), gn = new Float32Array(NV * 3), gb = new Float32Array(NV * 3), ga = new Float32Array(NV * 2);
  tri.forEach((t, k) => {
    const [a, b, c] = t, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    [a, b, c].forEach((p, m) => { const o = (k * 3 + m) * 3; gp.set(p, o); gn.set([nx, ny, nz], o); gb.set([m === 0 ? 1 : 0, m === 1 ? 1 : 0, m === 2 ? 1 : 0], o); ga.set([t[3], t[4]], (k * 3 + m) * 2); });
  });
  function craneGeo(n) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(gp, 3)); g.setAttribute("normal", new THREE.BufferAttribute(gn, 3));
    g.setAttribute("aBary", new THREE.BufferAttribute(gb, 3)); g.setAttribute("aPart", new THREE.BufferAttribute(ga, 2));
    const P = new Float32Array(n * 4), A = new Float32Array(n * 4), D = new Float32Array(n * 4);
    g.setAttribute("iPos", new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute("iAng", new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute("iDat", new THREE.InstancedBufferAttribute(D, 4));
    g.instanceCount = n;
    return { g, P, A, D };
  }
  const NC = cells.length + extra.length, cur = craneGeo(NC), lines = [];
  cells.forEach(([i, j], k) => {
    const s = hsh(i * 12.9 + j * 78.2 + 0.5), heart = inHeart(i, j), let_ = heart && letter(i, j);
    const x = i * DX + (hsh(i * 3.1 + 9) - 0.5) * 0.05, y = Y0 + j * DY, z = (hsh(i * 5.7 + 2) - 0.5) * 0.5;
    let spill = 0;
    if (!heart) { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (inHeart(i + a, j + b)) spill = Math.max(spill, 1 - Math.hypot(a, b) / 3.6); }
    cur.P.set([x, y, z, let_ ? 0.36 : 0.31], k * 4);
    cur.A.set([hsh(i * 9.7 + j * 3.3) * 6.283, spill, 0, 0], k * 4);
    cur.D.set([s, Math.hypot(x - PAIR[0], y - PAIR[1]), Math.min(1, Math.max(0, 0.5 + i / 4)), (heart ? 1 : 0) + (let_ ? 2 : 0)], k * 4);
  });
  for (let i = -COLS; i <= COLS; i++) { const col = cells.filter(c => c[0] === i), x = i * DX + (hsh(i * 3.1 + 9) - 0.5) * 0.05, z = (hsh(i * 5.7 + 2) - 0.5) * 0.5; lines.push(x, 70, z, x, Y0 + col[0][1] * DY, z); }
  extra.forEach(([x, y, z, sc], k) => {
    const n = cells.length + k;
    cur.P.set([x, y, z, sc], n * 4); cur.A.set([hsh(k * 3.9) * 6.283, 0, 0, 0], n * 4); cur.D.set([hsh(k * 7.3 + 0.1), 99, 0.5, 0], n * 4);
    lines.push(x, 70, z, x, y + 0.1, z);
  });
  const hero = craneGeo(2);
  hero.g.getAttribute("iPos").setUsage(THREE.DynamicDrawUsage); hero.g.getAttribute("iAng").setUsage(THREE.DynamicDrawUsage); hero.g.getAttribute("iDat").setUsage(THREE.DynamicDrawUsage);

  // ----- what the scene shaders share
  const U = {
    uT: stage.U.uT, uWave: { value: new THREE.Vector4() }, uCoc: stage.U.uCoc,
    uHp: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uHc: { value: [new THREE.Vector3(), new THREE.Vector3()] },
    uCam: stage.U.uCam, uDim: { value: 1 },
  };
  const VS_CRANE = `precision highp float;
in vec3 position; in vec3 normal; in vec3 aBary; in vec2 aPart;
in vec4 iPos; in vec4 iAng; in vec4 iDat;
uniform mat4 projectionMatrix; uniform mat4 viewMatrix;
uniform float uT, uMirror; uniform vec4 uWave;
out vec3 vW; out vec3 vN; out vec3 vB; out vec4 vD; out vec3 vL; out float vZ;
mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
void main() {
  float seed = iDat.x, fl = iDat.w, isHero = step(3.5, fl), isLet = step(1.5, mod(fl, 4.)), isHeart = step(.5, mod(fl, 2.));
  float yaw = iAng.x, pitch = iAng.y, roll = iAng.z, wing = iAng.w, lit = 0., flare = 0.;
  if (isHero > .5) lit = iDat.y;
  else {
    float x = uWave.x - iDat.y;                                   // how far the light has gone past this one
    float on = smoothstep(0., 1.3, x) * isHeart;
    flare = exp(-(x - .7) * (x - .7) / .6) * step(0., x) * isHeart;
    lit = on;
    yaw += .30 * sin(uT * .37 + seed * 31.) + .5 * on * sin(seed * 9.) ;
    pitch = .07 * sin(uT * .8 + seed * 17.); roll = .09 * sin(uT * .63 + seed * 7.);
    wing = .30 + .07 * sin(uT * 1.1 + seed * 50.) + isHeart * step(0., x) * .55 * sin(x * 4.6) * exp(-x * .55) + .10 * on * uWave.y;
  }
  vec3 p = position, n = normal;
  if (abs(aPart.x) > .5 && abs(aPart.x) < 1.5) {
    float sd = aPart.x, c = cos(wing), s = sin(wing);
    vec2 r = vec2(sd * p.z - .06, p.y - .06); p.z = sd * (.06 + r.x * c - r.y * s); p.y = .06 + r.x * s + r.y * c;
    vec2 m = vec2(sd * n.z, n.y); n.z = sd * (m.x * c - m.y * s); n.y = m.x * s + m.y * c;
  }
  mat3 R = rY(yaw) * rZ(pitch) * rX(roll);
  vec3 w = iPos.xyz + R * (p * iPos.w); n = R * n;
  w.y *= uMirror; n.y *= uMirror;
  vW = w; vN = n; vB = aBary; vD = vec4(lit, flare, iDat.z, isLet + 2. * isHero); vL = vec3(aPart.y, isHeart, iAng.y * (1. - isHero));
  vec4 mv = viewMatrix * vec4(w, 1.); vZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
  const FS_CRANE = `precision highp float;
in vec3 vW; in vec3 vN; in vec3 vB; in vec4 vD; in vec3 vL; in float vZ;
uniform float uT, uMirror, uDim; uniform vec4 uWave; uniform vec3 uCam; uniform vec3 uHp[2]; uniform vec3 uHc[2];
` + COC + `out vec4 o;
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, vN) < 0.) n = -n;       // the face as folded: flat
  vec3 v = normalize(uCam - vW); float facing = dot(n, v); if (facing < 0.) { n = -n; facing = -facing; }
  float isHero = step(1.5, vD.w), isLet = step(.5, mod(vD.w, 2.)), side = vD.z;
  vec3 GOLD = vec3(1., .50, .09), ROSE = vec3(1., .16, .34), tint = mix(GOLD, ROSE, side);
  float grain = .93 + .14 * h3(floor(vW * 90.)) * .5 + .07 * h3(floor(vW * 23.));
  float e = min(vB.x, min(vB.y, vB.z)), crease = smoothstep(0., .035, e);
  // the room's own light: night blue from above, a little from the side
  float hemi = .5 + .5 * n.y;
  vec3 light = mix(vec3(.010, .016, .036), vec3(.070, .105, .19), hemi) + vec3(.16, .20, .30) * pow(max(dot(n, normalize(vec3(-.5, .6, .62))) * .6 + .4, 0.), 2.) * .55;
  // the two that fly carry light with them
  vec3 spec = vec3(0.);
  for (int i = 0; i < 2; i++) {
    vec3 dl = uHp[i] * vec3(1., uMirror, 1.) - vW; float r2 = dot(dl, dl); vec3 l = dl * inversesqrt(r2 + 1e-4);
    float at = 1. / (1. + r2 * .22);
    light += uHc[i] * at * (max(dot(n, l), 0.) * .75 + .25) * (1. - isHero);
    spec += uHc[i] * at * pow(max(dot(n, normalize(l + v)), 0.), 24.) * .25 * (1. - isHero);
  }
  light += tint * vL.z * uWave.z * (.07 + .04 * uWave.y);                          // the heart's glow on those beside it
  vec3 paper = mix(vec3(.80, .83, .90), vec3(.95, .93, .90), isLet) * grain * vL.x * mix(.80, 1., crease);
  vec3 col = paper * light * mix(1., .42, uWave.z * (1. - vL.y)) + spec;
  // woken: the paper glows from within
  float lit = vD.x, flare = vD.y, beat = uWave.y;
  vec3 glow = mix(tint, vec3(1., .90, .74), isLet * .9) * (.55 + .45 * facing) * (.85 + .3 * h3(floor(vW * 6.) + 3.)) * mix(.74, 1., crease);
  col += glow * lit * (mix(1.45, 2.3, isLet) + 1.3 * flare + (.40 + .30 * isLet) * beat) * vL.x;
  if (isHero > .5) {
    // gold and rose paper with a sheen, lit from inside
    vec3 base = mix(vec3(1., .66, .22), vec3(1., .36, .47), side);
    vec3 l1 = normalize(vec3(-.4, .8, .5)); float nl = max(dot(n, l1) * .5 + .5, 0.);
    float sp = pow(max(dot(n, normalize(l1 + v)), 0.), 36.) + .5 * pow(max(dot(reflect(-v, n), normalize(vec3(.5, .4, .7))), 0.), 14.);
    col = base * grain * mix(.70, 1., crease) * vL.x * (.05 + .30 * nl + (.35 + .65 * facing * facing) * (.30 + vD.x * .62 + .30 * beat * vD.x)) + vec3(1., .92, .80) * sp * (.30 + .35 * vD.x);
  }
  if (uMirror < 0.) col *= .62 * smoothstep(-26., -1., vW.y);
  col *= uDim;
  o = vec4(col, cocOf(vZ));
}`;
  const craneMat = mirror => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS_CRANE, fragmentShader: FS_CRANE, side: THREE.DoubleSide,
    uniforms: { uT: U.uT, uWave: U.uWave, uCoc: U.uCoc, uHp: U.uHp, uHc: U.uHc, uCam: U.uCam, uDim: U.uDim, uMirror: { value: mirror } },
  });
  const scene = new THREE.Scene();
  const add = (obj, order) => { obj.frustumCulled = false; obj.renderOrder = order; scene.add(obj); return obj; };
  add(new THREE.Mesh(cur.g, craneMat(-1)), -5); add(new THREE.Mesh(hero.g, craneMat(-1)), -5);
  add(new THREE.Mesh(cur.g, craneMat(1)), 0); add(new THREE.Mesh(hero.g, craneMat(1)), 1);

  // the threads they hang on
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(lines), 3));
  const lineMat = mirror => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { uCoc: U.uCoc, uMirror: { value: mirror } },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uMirror; out float vZ; out float vY;
void main() { vec3 w = position; vY = w.y; w.y *= uMirror; vec4 mv = viewMatrix * vec4(w, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `precision highp float; in float vZ; in float vY; uniform float uMirror;\n` + COC + `out vec4 o;
void main() { o = vec4(vec3(.016, .021, .036) * (uMirror < 0. ? .45 : 1.) * smoothstep(50., 20., vY), cocOf(vZ)); }`,
  });
  add(new THREE.LineSegments(lg, lineMat(-1)), -5); add(new THREE.LineSegments(lg, lineMat(1)), 0);

  // the dark of the room, a little lighter where the far wall would be
  const sky = add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uDim: U.uDim },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; uniform float uDim; out vec4 o;
void main() { vec3 d = normalize(vP); float up = abs(d.y);
  vec3 c = mix(vec3(.0040, .0055, .016), vec3(.0012, .0018, .006), smoothstep(0., .5, up));
  c += vec3(.0045, .0055, .015) * exp(-up * up / .02) * (.5 + .5 * exp(-d.x * d.x / .3));
  o = vec4(c * uDim, .5); }`,
  })), -10);

  // the floor: dark and polished; the cranes drawn again upside down under it are its reflection
  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uCam: U.uCam, uDim: U.uDim },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform mat4 modelMatrix; out vec3 vW;
void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vW; uniform vec3 uCam; uniform float uDim; out vec4 o;
void main() { vec3 v = uCam - vW; float dist = length(v); float cs = clamp(v.y / dist, 0., 1.);
  float refl = mix(.36, 1., pow(1. - cs, 2.4));
  o = vec4(vec3(.0016, .0024, .007) * uDim, 1. - refl); }`,
  })), -4);
  floor.rotation.x = -Math.PI / 2;

  // points of light: far lamps out of focus, and dust in the air that the two light up as they pass
  const NP = 150 + 320, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), pd = new Float32Array(NP * 2);
  for (let k = 0; k < NP; k++) {
    if (k < 150) {
      pp.set([(hsh(k * 1.31) - 0.5) * 420, 3 + Math.pow(hsh(k * 2.77 + 1), 1.6) * 120, -90 - hsh(k * 3.91 + 2) * 150], k * 3);
      const w = hsh(k * 5.1 + 3); const c = w < 0.5 ? [1, 0.58, 0.22] : w < 0.82 ? [1, 0.36, 0.46] : [0.55, 0.72, 1]; let it = 0.5 + 1.6 * hsh(k * 6.7 + 4);
      if (k % 5 > 2) it = 0; pc.set([c[0] * it * 0.6, c[1] * it * 0.6, c[2] * it * 0.6, 0], k * 4); pd.set([1.1 + 1.6 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    } else {
      pp.set([(hsh(k * 1.13) - 0.5) * 30, 0.4 + hsh(k * 2.31 + 1) * 20, 0.6 + hsh(k * 3.57 + 2) * 16], k * 3);
      pc.set([0.5, 0.62, 0.9, 1], k * 4); pd.set([0.03 + 0.04 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3)); pg.setAttribute("aCol", new THREE.BufferAttribute(pc, 4)); pg.setAttribute("aDat", new THREE.BufferAttribute(pd, 2));
  const UP = { uPx: { value: 1 }, uFar: { value: 1 } };
  add(new THREE.Points(pg, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uT: U.uT, uCoc: U.uCoc, uHp: U.uHp, uHc: U.uHc, uPx: UP.uPx, uFar: UP.uFar, uWave: U.uWave },
    vertexShader: `precision highp float; in vec3 position; in vec4 aCol; in vec2 aDat;
uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uT, uPx, uFar; uniform vec4 uCoc; uniform vec4 uWave; uniform vec3 uHp[2]; uniform vec3 uHc[2];
out vec4 vC; out float vS;
void main() {
  vec3 w = position; float s = aDat.y, dust = aCol.a;
  w += dust * vec3(sin(uT * .21 + s * 40.), sin(uT * .17 + s * 71.) + .15 * uT * (s - .5), cos(uT * .19 + s * 23.)) * .7;
  if (dust > .5) w.y = .3 + mod(w.y, 20.);
  vec4 mv = viewMatrix * vec4(w, 1.); float z = -mv.z;
  float blur = abs(uCoc.x * (1. / uCoc.y - 1. / max(z, .05))) * uCoc.z;            // in pixels
  float core = aDat.x * uPx / max(z, .1) * (dust > .5 ? 1. : .52);
  float size = clamp(core + 2. * blur * (dust > .5 ? 1. : 1.6), 1.6, 110.);
  vec3 c = aCol.rgb;
  if (dust > .5) {
    vec3 l = vec3(.012, .017, .03);
    for (int i = 0; i < 2; i++) { vec3 dl = uHp[i] - w; l += uHc[i] * 1.6 / (1. + dot(dl, dl) * .5); }
    l += mix(vec3(1., .6, .2), vec3(1., .3, .42), step(0., w.x)) * .05 * uWave.z * smoothstep(9., 2., length(w.xy - vec2(0., uWave.w)));
    c = l * (.6 + .8 * s);
  } else c *= uFar * (.8 + .2 * sin(uT * (.6 + s) + s * 50.));
  vC = vec4(c * min(1., (core * core + 3.) / (size * size)) * (dust > .5 ? 26. : 1.), dust);
  vS = size;
  gl_Position = projectionMatrix * mv; gl_PointSize = size;
}`,
    fragmentShader: `precision highp float; in vec4 vC; in float vS; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p); if (r > 1.) discard;
  float a = smoothstep(1., 1. - 2.4 / vS - .25 * smoothstep(8., 40., vS), r) * (.85 + .15 * smoothstep(.5, .9, r));
  o = vec4(vC.rgb * a, 0.); }`,
  })), -9);


  // ----- the story: where the two are, and where the eye is
  const cr = (pts, t) => {                                          // a smooth way through points given with their moments
    const n = pts.length; if (t <= pts[0][0]) return pts[0].slice(1); if (t >= pts[n - 1][0]) return pts[n - 1].slice(1);
    let k = 0; while (pts[k + 1][0] < t) k++;
    const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)], u = (t - p1[0]) / (p2[0] - p1[0]), u2 = u * u, u3 = u2 * u, out = [];
    for (let i = 1; i < 4; i++) {
      const m1 = (p2[i] - p0[i]) / (p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[i] - p1[i]) / (p3[0] - p1[0]) * (p2[0] - p1[0]);
      out.push((2 * u3 - 3 * u2 + 1) * p1[i] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[i] + (u3 - u2) * m2);
    }
    return out;
  };
  const T_MEET = 11.3, T_DANCE = 12.9, T_REST = 18.2, T_WAKE = 19.2;
  const GIN = [[0, -17, YC + 3.6, 8], [2.5, -12, YC + 0.2, 8.6], [5, -8, YC - 2.2, 7], [7.5, -5, YC + 0.3, 5], [9.6, -3, YC - 0.9, 3.6], [T_MEET, -1.40, YC - 0.6, 3.0]];
  const RIN = [[0, 26, YC + 11, 3], [3, 17, YC + 8, 6], [5.5, 10.5, YC + 4.6, 8], [8, 5.6, YC + 1.1, 5.4], [10, 3.2, YC + 0.1, 3.7], [T_MEET + 0.2, 1.40, YC - 0.5, 3.0]];
  function where(k, t) {                                            // k: 0 the gold one, 1 the rose one
    const sg = k ? 1 : -1;
    if (t < T_DANCE) {
      const p = cr(k ? RIN : GIN, t), e = sm((t - T_MEET + 0.6) / 1.4);
      p[1] += 0.10 * Math.sin(t * 1.7 + k * 2) * e;
      return p;
    }
    const a = sm((t - T_DANCE) / (T_REST - T_DANCE)), th = (k ? 0 : Math.PI) + a * Math.PI * 3;      // one and a half turns round each other
    const r = mix(1.40, 1.04, sm(a * 1.15)) + 0.30 * Math.sin(a * Math.PI), lift = Math.sin(a * Math.PI) * 1.5;
    const s = sm((t - T_REST + 0.9) / 1.2);
    const x = mix(Math.cos(th) * r, sg * 1.04, s), z = mix(3.0 + Math.sin(th) * r * 0.85, PAIR[2], s);
    return [x, mix(YC - 0.55 + lift * (k ? 1.1 : 0.9), PAIR[1], s) + 0.07 * Math.sin(t * 1.5 + k * 1.3), z];
  }
  function pose(k, t) {
    const p = where(k, t), a = where(k, t - 0.05), b = where(k, t + 0.05);
    const vx = (b[0] - a[0]) / 0.1, vy = (b[1] - a[1]) / 0.1, vz = (b[2] - a[2]) / 0.1, sp = Math.hypot(vx, vy, vz);
    const a2 = where(k, t - 0.25), b2 = where(k, t + 0.25);
    const yawV = Math.atan2(-vz, vx), yawF = k ? Math.PI + 0.42 : -0.42;                                       // at rest they face each other
    const mv = Math.min(1, sp / 1.2) * (1 - sm((t - T_REST + 0.9) / 1.0)) * (t < T_MEET - 0.4 || t > T_DANCE ? 1 : sm((T_MEET - t + 0.5) / 0.9) + sm((t - T_DANCE + 0.1) / 0.5));
    let dy = yawV - yawF; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const yaw = yawF + dy * Math.min(1, mv);
    const yaw0 = Math.atan2(-(p[2] - a2[2]), p[0] - a2[0]), yaw1 = Math.atan2(-(b2[2] - p[2]), b2[0] - p[0]);
    let turn = yaw1 - yaw0; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const fly = Math.min(1, sp / 2.5), nod = (k ? Math.exp(-Math.pow((t - 12.45) / 0.22, 2)) : Math.exp(-Math.pow((t - 11.85) / 0.22, 2))) * 0.38;
    const ph = t * 13.5 + k * 1.9 - 5.5 * sm((t - T_REST) / 3) * (t - T_REST);
    return { p, yaw, pitch: Math.max(-0.5, Math.min(0.5, Math.atan2(vy, Math.hypot(vx, vz) + 0.6))) * Math.min(1, mv) - nod, roll: Math.max(-0.6, Math.min(0.6, -turn * 1.6)) * Math.min(1, mv),
      wing: 0.10 + (0.34 + 0.38 * fly) * Math.sin(ph), glow: 0.35 + 0.65 * sm((t - T_REST + 0.6) / 1.6) };
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp;
    // the middle of what is to be seen, a little behind the two so that the eye does not jerk
    let cx = 0, cy = 0, cz = 0, hw = 0, hh = 0;
    for (let i = 0; i < 5; i++) {
      const tt = t + (i - 2) * 0.3, g = where(0, tt), r = where(1, tt), sep = Math.hypot(g[0] - r[0], g[1] - r[1]);
      const w = 0.5 * sm(1 - (sep - 4.5) / 7);
      cx += mix(g[0], r[0], w); cy += mix(g[1], r[1], w); cz += mix(g[2], r[2], w);
      hw += 1.60 + Math.abs(g[0] - r[0]) * w; hh += 1.8 + Math.abs(g[1] - r[1]) * w;
    }
    cx /= 5; cy /= 5; cz /= 5; hw /= 5; hh /= 5;
    const out = sm((t - T_WAKE - 0.2) / 7.4);                                  // then back, until the whole heart is seen
    const D0 = Math.max(hw / tanH, hh / tanV, 9), D1 = Math.max(HEART_HW * 1.13 / tanH, (HEART_HH + 1.9) * 1.06 / tanV);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh)), D = mix(mix(D0, D1, out), Math.min(D1, HEART_HW * 1.13 / (KQ * 0.66)), wide);
    cx = mix(cx, 0, out); cy = mix(cy, HEART_MY - 1.5, out); cz = mix(cz, 0, out);
    const az = -0.20 + 0.33 * sm(t / T_REST) - 0.13 * out + 0.012 * Math.sin(t * 0.31), el = mix(0.21, 0.07, out) + 0.02 * Math.sin(t * 0.23);
    const px = cx + D * Math.sin(az) * Math.cos(el), py = Math.max(0.8, cy + D * Math.sin(el)), pz = cz + D * Math.cos(az) * Math.cos(el);
    const g = where(0, t), r = where(1, t), near = sm((t - 6) / 4);
    const fz = mix(Math.hypot(px - g[0], py - g[1], pz - g[2]), Math.hypot(px - (g[0] + r[0]) / 2, py - (g[1] + r[1]) / 2, pz - (g[2] + r[2]) / 2), near);
    return { pos: [px, py, pz], tgt: [cx, cy, cz], focus: mix(fz, Math.hypot(px, py - HEART_MY, pz), out), ap: mix(0.34, 0.16, out), out, wide };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, L = look(t, c.asp, st.vh, 1 / st.rn);
    const wake = sm((t - T_WAKE) / 1.2), beatT = Math.max(0, t - 27.4), beat = sm((t - 27.4) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    for (let i = 0; i < 2; i++) {
      const h = pose(i, t);
      hero.P.set([h.p[0], h.p[1], h.p[2], 0.95], i * 4); hero.A.set([h.yaw, h.pitch, h.roll, h.wing], i * 4); hero.D.set([i * 0.37, h.glow, i, 4], i * 4);
      U.uHp.value[i].set(h.p[0], h.p[1], h.p[2]);
      const it = 0.5 + 1.1 * h.glow + 0.6 * beat;
      if (i === 0) U.uHc.value[i].set(1.0 * it, 0.62 * it, 0.20 * it); else U.uHc.value[i].set(1.0 * it, 0.30 * it, 0.42 * it);
    }
    hero.g.getAttribute("iPos").needsUpdate = true; hero.g.getAttribute("iAng").needsUpdate = true; hero.g.getAttribute("iDat").needsUpdate = true;
    const wu = Math.min(1, Math.max(0, (t - T_WAKE) / 6.2)), R = 15.8 * (1 - Math.pow(1 - wu, 1.9));
    U.uWave.value.set(t < T_WAKE ? -1 : R, beat, wake * sm((t - T_WAKE - 1) / 5), PAIR[1]);
    U.uDim.value = Math.min(1, t / 1.6);
    UP.uFar.value = 1 - 0.45 * sm((t - T_WAKE) / 6);
    UP.uPx.value = c.pxq / KQ;
    return L;
  }
  return { scene, camera, sky, frame, edge: [1, 0.84, 0.74], T_WAKE, last: null };
}

// ---------- the dominoes: a scene in three dimensions on the stage
// On a dark, polished wooden floor stand two long lines of tiles, a gold line from the left and a rose one from the right. A glass bead rolls up to each
// and tips its first tile. The two falls run in, cross the outline of a heart and set it falling both ways, write an M and an S inside it, and run on to the
// middle, where two tall tiles stand face to face: they fall toward each other and each catches the other. Then everything that fell lights up.
function makeDominoes(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ----- the plan on the floor. The heart is given as on paper (x right, y up) and laid down: paper's up is away from the eye
  const HK = 0.62, SZ = 1.12, HY0 = -1.5;
  const W = (x, y) => [x, -(y - HY0) * SZ];
  const heartPt = th => { const s = Math.sin(th); return W(16 * s * s * s * HK, (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) * HK); };
  const PITCH = 0.5, TW = 0.62, TH = 1.15, TD = 0.15;
  const TALL = { w: 0.80, h: 1.75, d: 0.20, g: 0.82 };              // the two in the middle; g: how far each foot is from the middle
  const HEART_HW = 16 * HK + TW / 2, Z_TOP = heartPt(1.0)[1] - 0.6, Z_TIP = heartPt(Math.PI)[1];
  const PAIR_Y = -1.6, PAIR = [0, 0, W(0, PAIR_Y)[1]];

  // a smooth line through points, as many small steps
  function through(pts, per) {
    const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) {
      const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) {
        const u = i / per, u2 = u * u, u3 = u2 * u;
        out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3)));
      }
    }
    out.push(pts[n - 1].slice());
    return out;
  }
  const bend = (a, c, b, n) => { const out = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; out.push([v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]]); } return out; };
  const straight = (pts, step) => { const out = []; for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let i = 0; i < n; i++) out.push([mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]); } out.push(pts[pts.length - 1].slice()); return out; };
  function measured(poly) {
    const L = [0]; for (let i = 1; i < poly.length; i++) L.push(L[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
    const at = s => { s = Math.min(L[L.length - 1], Math.max(0, s)); let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; } const u = (s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]); return [mix(poly[lo][0], poly[hi][0], u), mix(poly[lo][1], poly[hi][1], u)]; };
    return { len: L[L.length - 1], at };
  }

  // ----- the tiles. Each stands at (x, z), will fall the way it faces (hx, hz) at its moment tf, and comes to rest leaning by th
  const tiles = [], runs = [];
  // a run of tiles along a line: they fall one after another, dt apart, the first at t0
  function run(poly, o) {
    const m = measured(poly), first = o.first || 0, n = Math.max(1, Math.floor((m.len - first - (o.short || 0)) / PITCH + 1.0001)), i0 = tiles.length, r = { i0, n, t0: o.t0, dt: o.dt, side: o.side, light: o.light == null ? 1 : o.light };
    for (let k = 0; k < n; k++) {
      const s = first + k * PITCH, p = m.at(s), a = m.at(s - 0.3), b = m.at(s + 0.3);
      let hx = b[0] - a[0], hz = b[1] - a[1]; const l = Math.hypot(hx, hz) || 1; hx /= l; hz /= l;
      if (o.fan && k < 3) { const f = (k + 1) / 4; hx = mix(o.fan[0], hx, f); hz = mix(o.fan[1], hz, f); const q = Math.hypot(hx, hz) || 1; hx /= q; hz /= q; }
      const letter = o.letter && s >= o.letter[0] && s <= o.letter[1];
      tiles.push({ x: p[0], z: p[1], hx, hz, w: TW, h: TH, d: TD, tf: o.t0 + k * o.dt, th: Math.acos(TD / PITCH), T: o.dt / 0.33, side: o.side, flags: (o.heart ? 1 : 0) + (letter ? 2 : 0), b: 0.035 });
    }
    tiles[tiles.length - 1].th = o.end == null ? Math.PI / 2 : o.end;
    r.tEnd = o.t0 + (n - 1) * o.dt; r.next = r.tEnd + o.dt;
    runs.push(r);
    return r;
  }
  const T_J = 12.6, DT_IN = 0.112, DT_INR = 0.100, DT = 0.098;      // the moment both falls reach the heart; the pace of his line, of hers (shorter: she sets out later), and of the heart
  const JL = heartPt(1.5 * Math.PI), JR = heartPt(0.5 * Math.PI);
  // the two lines that lead in
  const leadG = through([[-46.5, 6.4], [-40, 4.5], [-34.5, 2.0], [-29.5, -3.2], [-24, -4.2], [-19.5, -0.6], [-15.5, -2.6], [-12.6, JL[1] + 0.12], [JL[0] - 0.55, JL[1]]], 24);
  const leadR = through([[31.6, -7.6], [29, -4.6], [23.5, -5.6], [19, -8.6], [15.2, -6.6], [12.6, JR[1] - 0.14], [JR[0] + 0.55, JR[1]]], 24);
  const nG = Math.floor(measured(leadG).len / PITCH + 1.0001), nR = Math.floor(measured(leadR).len / PITCH + 1.0001);
  const T0G = T_J - nG * DT_IN, T0R = T_J - nR * DT_INR;              // when each bead touches its first tile
  run(leadG, { t0: T0G, dt: DT_IN, side: 0, end: 1.25 }); run(leadR, { t0: T0R, dt: DT_INR, side: 1, end: 1.25 });
  // the heart's outline: from where each line meets it, up over the lobe to the cleft and down to the tip
  const arc = (a, b) => { const out = []; for (let i = 0; i <= 260; i++) out.push(heartPt(mix(a, b, i / 260))); return out; };
  run(arc(1.5 * Math.PI, 2 * Math.PI), { t0: T_J, dt: DT, side: 0, heart: 1, first: 0.45, short: 0.12, fan: [1, 0] });
  run(arc(1.5 * Math.PI, Math.PI), { t0: T_J, dt: DT, side: 0, heart: 1, first: 0.45, short: 0.22, fan: [1, 0] });
  run(arc(0.5 * Math.PI, 0), { t0: T_J, dt: DT, side: 1, heart: 1, first: 0.45, short: 0.12, fan: [-1, 0] });
  run(arc(0.5 * Math.PI, Math.PI), { t0: T_J, dt: DT, side: 1, heart: 1, first: 0.45, short: 0.22, fan: [-1, 0] });
  // his line goes on into the heart and writes an M: down its first stroke, and down, up and down the rest; then on to the middle
  const LT = 4.1, LB = -0.5, MX0 = -6.0, MX1 = -2.6, SX = 4.3, SY = (LT + LB) / 2, endX = TALL.g + TALL.d + 0.44;
  const Wp = pts => pts.map(p => W(p[0], p[1]));
  const cG = bend(W(-16 * HK + 0.55, 4 * HK), W(-7.7, 4 * HK), W(MX0 - 0.38, LT - 0.30), 30), rcG = run(cG, { t0: T_J, dt: DT, side: 0, light: 0.7 });
  run(Wp(straight([[MX0, LT - 0.42], [MX0, LB]], 0.05)), { t0: rcG.next, dt: DT, side: 0, letter: [0, 99], fan: [0.7, -0.7], heart: 1 });
  const mRest = Wp(straight([[MX0 + 0.16, LT - 0.30], [(MX0 + MX1) / 2, 1.35], [MX1, LT], [MX1, LB + 0.1]], 0.05)), mLen = measured(mRest).len;
  const toPairG = bend(W(MX1, LB + 0.1), W(MX1, PAIR_Y), W(-endX, PAIR_Y), 24);
  const rmG = run(mRest.concat(toPairG.slice(1)), { t0: rcG.next, dt: DT, side: 0, letter: [0, mLen + 0.01], heart: 1, end: 1.15 });
  // her line goes on into the heart and writes an S; from the foot of the S a few tiles run on to the middle
  const S = [[1.45, 1.42], [0.98, 2.08], [0, 2.3], [-0.98, 2.04], [-1.45, 1.28], [-1.05, 0.44], [0, 0], [1.05, -0.44], [1.45, -1.28], [0.98, -2.04], [0, -2.3], [-0.98, -2.08], [-1.45, -1.42]].map(p => [SX + p[0], SY + p[1]]);
  const cR = bend(W(16 * HK - 0.55, 4 * HK), W(7.4, 4 * HK), W(S[0][0] + 0.42, S[0][1] - 0.5), 30), sPoly = through(Wp(S), 16);
  const cLen = measured(cR).len, sAll = cR.concat(sPoly), sLen = measured(sAll).len;
  // the pace of her line inside the heart is set so that both reach the middle at the same moment
  const sFoot = (() => { const m = measured(sAll); let best = 0, bd = 1e9; const f = W(SX, SY - 2.3); for (let s = cLen; s < sLen; s += 0.02) { const p = m.at(s), d = Math.hypot(p[0] - f[0], p[1] - f[1]); if (d < bd) { bd = d; best = s; } } return best; })();
  const toPairR = bend(W(SX - 0.5, SY - 2.36), W(2.6, PAIR_Y), W(endX, PAIR_Y), 24);
  const nFoot = Math.floor(sFoot / PITCH) + 1, nTail = Math.floor(measured(toPairR).len / PITCH + 1.0001);
  const T_PAIR = rmG.next, DT_R = (T_PAIR - T_J) / (nFoot + nTail);
  run(sAll, { t0: T_J, dt: DT_R, side: 1, letter: [cLen + 0.2, 999], heart: 1 });
  run(toPairR, { t0: T_J + nFoot * DT_R, dt: DT_R, side: 1, fan: [-0.9, 0.44], heart: 1, end: 1.15, light: 0.7 });
  // the two tall ones in the middle
  for (const sg of [-1, 1]) tiles.push({ x: sg * (TALL.g + TALL.d / 2), z: PAIR[2], hx: -sg, hz: 0, w: TALL.w, h: TALL.h, d: TALL.d, tf: T_PAIR, th: Math.asin(TALL.g / TALL.h), T: 0.62, side: sg < 0 ? 0 : 1, flags: 1 + 4, b: 0.05 });
  const T_TOUCH = T_PAIR + 0.62, T_GLOW = T_TOUCH + 0.25, T_BEAT = T_TOUCH + 9.4;
  // a little unevenness, as when tiles are set up by hand
  tiles.forEach((t, k) => { if (t.flags & 4) return; const a = (hsh(k * 5.3 + 0.7) - 0.5) * 0.07, c = Math.cos(a), s = Math.sin(a), hx = t.hx * c - t.hz * s, hz = t.hx * s + t.hz * c; t.hx = hx; t.hz = hz; t.x += (hsh(k * 2.1 + 4) - 0.5) * 0.02; t.z += (hsh(k * 8.7 + 2) - 0.5) * 0.02; });

  // ----- one tile: a box with rounded edges, so that every edge catches the light
  function tileGeo(w, h, d, r, fine) {
    const P = [], N = [], UV = [], I = [], dim = [w, h, d], G = fine ? [-2, -1.5, -1, 1, 1.5, 2] : [-2, -1, 1, 2], NG = G.length;
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const b = (a + 1) % 3, c = (a + 2) % 3, base = P.length / 3;
      for (const ub of G) for (const uc of G) {
        const q = [0, 0, 0], n = [0, 0, 0];
        q[a] = s; q[b] = Math.max(-1, Math.min(1, ub)); q[c] = Math.max(-1, Math.min(1, uc));
        n[a] = s; n[b] = Math.abs(ub) > 1 ? Math.sign(ub) * Math.tan((Math.abs(ub) - 1) * Math.PI / 4) : 0; n[c] = Math.abs(uc) > 1 ? Math.sign(uc) * Math.tan((Math.abs(uc) - 1) * Math.PI / 4) : 0;
        const l = Math.hypot(n[0], n[1], n[2]), p = [0, 1, 2].map(i => q[i] * (dim[i] / 2 - r) + n[i] / l * r);
        P.push(p[0], p[1] + h / 2, p[2]); N.push(n[0] / l, n[1] / l, n[2] / l); UV.push(p[0] / w + 0.5, (p[1] + h / 2) / h);
      }
      for (let i = 0; i < NG - 1; i++) for (let j = 0; j < NG - 1; j++) { const p = base + i * NG + j; if (s > 0) I.push(p, p + NG, p + 1, p + 1, p + NG, p + NG + 1); else I.push(p, p + 1, p + NG, p + 1, p + NG + 1, p + NG); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(UV), 2)); g.setIndex(I);
    return g;
  }

  // ----- what the tiles are made of. Their faces are drawn once, as pictures: the colour, how polished each part is and whether it is metal, and where the inlay is
  const GOLD = [1.0, 0.74, 0.30], ROSE = [1.0, 0.56, 0.56], PEARL = [0.86, 0.83, 0.78];
  const lin2s = v => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };
  const css = c => "rgb(" + lin2s(c[0]) + "," + lin2s(c[1]) + "," + lin2s(c[2]) + ")";
  const CW = 512, CH = 1024;
  function inlay(g, fill, blur) {                                   // a fine line round the face and a heart in its middle
    g.save(); g.fillStyle = fill; g.strokeStyle = fill; if (blur) { g.shadowColor = fill; g.shadowBlur = blur; }
    const ix = CW * 0.125, iy = CH * 0.068, rr = CW * 0.075; g.lineWidth = CW * 0.030;
    g.beginPath(); g.moveTo(ix + rr, iy); g.lineTo(CW - ix - rr, iy); g.arcTo(CW - ix, iy, CW - ix, iy + rr, rr); g.lineTo(CW - ix, CH - iy - rr); g.arcTo(CW - ix, CH - iy, CW - ix - rr, CH - iy, rr);
    g.lineTo(ix + rr, CH - iy); g.arcTo(ix, CH - iy, ix, CH - iy - rr, rr); g.lineTo(ix, iy + rr); g.arcTo(ix, iy, ix + rr, iy, rr); g.closePath(); g.stroke();
    const cx = CW / 2, cy = CH / 2, s = CW * 0.27, sy = s * 1.08;
    g.beginPath(); g.moveTo(cx, cy + sy * 0.78); g.bezierCurveTo(cx - s * 1.45, cy - sy * 0.15, cx - s * 0.62, cy - sy * 1.12, cx, cy - sy * 0.36); g.bezierCurveTo(cx + s * 0.62, cy - sy * 1.12, cx + s * 1.45, cy - sy * 0.15, cx, cy + sy * 0.78); g.closePath(); g.fill();
    g.restore();
  }
  const aniso = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy());
  function picture(draw, srgb) {
    const c = document.createElement("canvas"); c.width = CW; c.height = CH; draw(c.getContext("2d"));
    const t = new THREE.CanvasTexture(c); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const tMask = picture(g => { g.fillStyle = "rgb(10,10,10)"; g.fillRect(0, 0, CW, CH); inlay(g, "#fff", 5); }, false);
  // green: how rough (the field is satin, brushed across; the inlay is polished); blue: metal or not
  const orm = (fieldR, fieldM, inR, inM, brushed) => picture(g => {
    g.fillStyle = "rgb(0," + Math.round(fieldR * 255) + "," + Math.round(fieldM * 255) + ")"; g.fillRect(0, 0, CW, CH);
    if (brushed) for (let k = 0; k < 2600; k++) { const y = hsh(k * 1.7) * CH, x = hsh(k * 3.1 + 1) * CW - 80, l = 60 + hsh(k * 5.9 + 2) * 260, r = fieldR + (hsh(k * 7.3 + 3) - 0.5) * 0.34; g.strokeStyle = "rgba(0," + Math.round(Math.max(0.05, r) * 255) + "," + Math.round(fieldM * 255) + ",0.35)"; g.lineWidth = 1 + hsh(k * 9.1) * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (hsh(k * 4.4) - 0.5) * 3); g.stroke(); }
    inlay(g, "rgb(0," + Math.round(inR * 255) + "," + Math.round(inM * 255) + ")", 0);
    const im = g.getImageData(0, 0, CW, CH), d = im.data;
    for (let y = 0; y < CH; y++) { const v = 1 - y / CH, ex = Math.min(1, 0.38 + 0.62 * Math.pow(v, 0.7)), r = Math.round(255 * ex); for (let x = 0; x < CW; x++) d[(y * CW + x) * 4] = r; }
    g.putImageData(im, 0, 0);
  }, false);
  const tOrmMetal = orm(0.34, 1, 0.20, 0, true), tOrmPearl = orm(0.20, 0, 0.24, 1, false);
  const colour = (field, inl) => picture(g => { g.fillStyle = css(field); g.fillRect(0, 0, CW, CH); inlay(g, css(inl), 0); }, true);
  const UPOOL = { value: new THREE.Vector4(0, 0, 10, 0.05) };       // where the lamp's pool of light is on the floor, how wide, and how dark it is outside
  const POOL = "uniform vec4 uPool;\nfloat poolAt(vec3 w) { float d = length(w.xz - uPool.xy); return mix(uPool.w, 1., smoothstep(uPool.z * 1.75, uPool.z * .4, d)); }\n";
  const pooled = f => f.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );", "getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= poolAt(vWp);"));
  const glowing = m => {                                            // each tile has its own amount of light in its inlay
    m.onBeforeCompile = sh => {
      sh.uniforms.uPool = UPOOL;
      sh.vertexShader = "attribute float aGlow;\nvarying float vGlow;\nvarying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vGlow = aGlow;\n  vWp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = "varying float vGlow;\nvarying vec3 vWp;\n" + POOL + pooled(sh.fragmentShader).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vGlow;");
    };
    return m;
  };
  const tint = side => side ? [1.0, 0.20, 0.34] : [1.0, 0.52, 0.14];
  const metalMat = side => glowing(new THREE.MeshStandardMaterial({
    map: colour(side ? ROSE : GOLD, side ? [0.90, 0.77, 0.75] : [0.88, 0.81, 0.68]), metalness: 1, roughness: 1, metalnessMap: tOrmMetal, roughnessMap: tOrmMetal, aoMap: tOrmMetal,
    bumpMap: tMask, bumpScale: 1.4, emissive: new THREE.Color().setRGB(...tint(side)), emissiveMap: tMask, emissiveIntensity: 2.4 }));
  const pearlMat = side => glowing(new THREE.MeshStandardMaterial({
    map: colour(PEARL, side ? ROSE : GOLD), metalness: 1, roughness: 1, metalnessMap: tOrmPearl, roughnessMap: tOrmPearl, aoMap: tOrmPearl,
    bumpMap: tMask, bumpScale: 1.4, emissive: new THREE.Color().setRGB(...tint(side)), emissiveMap: tMask, emissiveIntensity: 2.6 }));
  const MATS = { M0: metalMat(0), M1: metalMat(1), P0: pearlMat(0), P1: pearlMat(1) };

  const scene = new THREE.Scene(), root = new THREE.Group();        // root: all that the floor mirrors
  scene.add(root);
  const geoTile = [tileGeo(TW, TH, TD, 0.034, 0), tileGeo(TW, TH, TD, 0.034, 1)], geoTall = [tileGeo(TALL.w, TALL.h, TALL.d, 0.044, 0), tileGeo(TALL.w, TALL.h, TALL.d, 0.044, 1)], sets = {};
  tiles.forEach((t, k) => { const key = (t.flags & 4 ? "T" : "N") + (t.flags & 2 ? "P" : "M") + t.side; (sets[key] = sets[key] || { ids: [] }).ids.push(k); });
  for (const key in sets) {
    const s = sets[key];
    s.glow = new THREE.InstancedBufferAttribute(new Float32Array(s.ids.length), 1); s.glow.setUsage(THREE.DynamicDrawUsage);
    s.geo = (key[0] === "T" ? geoTall : geoTile).map(g0 => { const g = g0.clone(); g.setAttribute("aGlow", s.glow); return g; });
    s.ord = s.ids.map((v, i) => i); s.dist = new Float32Array(s.ids.length);
    s.mesh = new THREE.InstancedMesh(s.geo[1], MATS[key.slice(1)], s.ids.length); s.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    s.mesh.castShadow = true; s.mesh.receiveShadow = true; s.mesh.frustumCulled = false; root.add(s.mesh);
  }
  // where every tile is at a moment: it turns about the foot of its face, quicker and quicker, then rests on the next one
  const spread = t => t < T_GLOW ? -1 : 46 * (1 - Math.pow(1 - Math.min(1, (t - T_GLOW) / 4.6), 2.2));
  function place(t, ex, ez, fine) {
    const R = spread(t);
    for (const key in sets) {
      const s = sets[key], M = s.mesh.instanceMatrix.array, GL = s.glow.array, D = s.dist;
      for (let i = 0; i < s.ids.length; i++) { const q = tiles[s.ids[i]]; D[i] = (q.x - ex) * (q.x - ex) + (q.z - ez) * (q.z - ez); }
      s.ord.sort((a, b) => D[a] - D[b]); s.mesh.geometry = s.geo[fine];
      for (let i = 0; i < s.ids.length; i++) {
        const q = tiles[s.ids[s.ord[i]]], u = (t - q.tf) / q.T; let th = 0, land = 0;
        if (u > 0) { let g = Math.sin(1.5708 * Math.min(u, 1)); g *= g; const v = Math.max(u - 1, 0) * q.T; g -= q.b * Math.exp(-v * 7) * Math.abs(Math.sin(v * 17)); th = q.th * g; land = Math.min(1, Math.max(0, (u - 0.75) / 0.25)); }
        const c = Math.cos(th), sn = Math.sin(th), hx = q.hx, hz = q.hz, hd = q.d / 2, o = i * 16;
        M[o] = hz; M[o + 1] = 0; M[o + 2] = -hx; M[o + 3] = 0;
        M[o + 4] = sn * hx; M[o + 5] = c; M[o + 6] = sn * hz; M[o + 7] = 0;
        M[o + 8] = c * hx; M[o + 9] = -sn; M[o + 10] = c * hz; M[o + 11] = 0;
        M[o + 12] = q.x + hd * (1 - c) * hx; M[o + 13] = hd * sn; M[o + 14] = q.z + hd * (1 - c) * hz; M[o + 15] = 1;
        const d = Math.hypot(q.x - PAIR[0], q.z - PAIR[2]), w = Math.min(1, Math.max(0, (R - d) / 2.2));
        GL[i] = w * w * (3 - 2 * w) * land * (q.flags & 1 ? 1 : 0.45);
      }
      s.mesh.instanceMatrix.needsUpdate = true; s.glow.needsUpdate = true;
    }
  }

  let floorEnv = null;
  // ----- the room as polished things show it: a wide warm lamp overhead, lit walls, a strip of light at each side, a few small bright lamps
  { const env = new THREE.Scene();
    const lit = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(44, 26, 44), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.012, 0.009, 0.008), side: THREE.BackSide })));
    lit(18, 12, 0, 9, -5, Math.PI / 2, 0, [1.15, 0.98, 0.78]);
    lit(34, 8, 0, 3, -21, 0, 0, [0.10, 0.07, 0.05]);
    lit(20, 9, 0, 5, 21, 0, Math.PI, [0.40, 0.34, 0.28]);
    lit(9, 13, -21, 4, -3, 0, Math.PI / 2, [1.7, 1.32, 0.90]);
    lit(9, 13, 21, 4, 3, 0, -Math.PI / 2, [1.6, 1.25, 0.95]);
    lit(1.3, 1.3, 7, 12, 6, Math.PI / 2, 0, [46, 40, 30]); lit(1.0, 1.0, -8, 12, 4, Math.PI / 2, 0, [36, 31, 26]); lit(0.9, 0.9, 2, 12, 9, Math.PI / 2, 0, [30, 27, 24]);
    const pm = new THREE.PMREMGenerator(stage.renderer); scene.environment = pm.fromScene(env, 0.02).texture; floorEnv = scene.environment; pm.dispose(); stage.renderer.setRenderTarget(null);
  }

  // ----- the lamps. One overhead and to the side gives the shadows; a small one in each bead; one where the two tall tiles touch; and, once the heart is lit, a ring of them along it
  const key = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.90, 0.76), 3.6), KD = [-0.42, 0.80, -0.50];
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.012;
  root.add(key); root.add(key.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color().setRGB(1, 0.92, 0.82), new THREE.Color().setRGB(0.5, 0.40, 0.32), 1.2); root.add(hemi);   // soft light from all round, so no face is ever black
  // one small lamp: in whichever bead the eye is with, and later where the two tall tiles touch
  const lamp = new THREE.PointLight(new THREE.Color(), 0, 20, 2); root.add(lamp);
  const PAIRLAMP = [0, TALL.h * 0.75, PAIR[2] + 0.5];
  // the light the lit tiles throw on the floor, as a picture: every tile's glow where it lies
  let tSpill, SPB;
  { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const q of tiles) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    x0 -= 6; x1 += 6; z0 -= 6; z1 += 6;
    const SW = 640, SH = Math.max(64, Math.round(SW * (z1 - z0) / (x1 - x0))), f = new Float32Array(SW * SH * 3), sx = SW / (x1 - x0), sz = SH / (z1 - z0), sig = 0.80, rad = Math.ceil(3.2 * sig * sx);
    for (const q of tiles) {
      const c = q.side ? [1, 0.36, 0.46] : [1, 0.55, 0.18], k = (q.flags & 1 ? 1 : 0.45) * (q.flags & 2 ? 1.25 : 1), wx = q.x + q.hx * q.h * 0.45, wz = q.z + q.hz * q.h * 0.45, cx = (wx - x0) * sx, cz = (wz - z0) * sz;
      for (let j = Math.max(0, Math.floor(cz - rad)); j <= Math.min(SH - 1, Math.ceil(cz + rad)); j++) for (let i = Math.max(0, Math.floor(cx - rad)); i <= Math.min(SW - 1, Math.ceil(cx + rad)); i++) {
        const dx = (i + 0.5 - cx) / sx, dz = (j + 0.5 - cz) / sz, g = Math.exp(-(dx * dx + dz * dz) / (2 * sig * sig)) * k, o = (j * SW + i) * 3;
        f[o] += c[0] * g; f[o + 1] += c[1] * g; f[o + 2] += c[2] * g;
      }
    }
    const h = new Uint16Array(SW * SH * 4);
    for (let k = 0; k < SW * SH; k++) { h[k * 4] = THREE.DataUtils.toHalfFloat(Math.min(60, f[k * 3])); h[k * 4 + 1] = THREE.DataUtils.toHalfFloat(Math.min(60, f[k * 3 + 1])); h[k * 4 + 2] = THREE.DataUtils.toHalfFloat(Math.min(60, f[k * 3 + 2])); h[k * 4 + 3] = THREE.DataUtils.toHalfFloat(1); }
    tSpill = new THREE.DataTexture(h, SW, SH, THREE.RGBAFormat, THREE.HalfFloatType); tSpill.minFilter = tSpill.magFilter = THREE.LinearFilter; tSpill.needsUpdate = true;
    SPB = new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
  }

  // ----- the two glass beads that set it all off: clear coloured glass with a light inside
  const BR = 0.36, ballGeo = new THREE.SphereGeometry(1, 48, 32);
  const beads = [0, 1].map(i => {
    const g = new THREE.Group(), tc = tint(i), uC = { value: new THREE.Vector3() };
    const inner = new THREE.Mesh(ballGeo, new THREE.ShaderMaterial({                       // the light inside: strongest through the middle, a rim of it at the edge
      uniforms: { uC }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main() { float f = clamp(dot(normalize(vN), normalize(vV)), 0., 1.); float core = pow(f, 10.) * 2.6 + pow(f, 2.5) * .30 + pow(1. - f, 3.) * .45; gl_FragColor = vec4(uC * core, 1.); }" }));
    inner.scale.setScalar(BR * 0.97); inner.renderOrder = 1;
    const shell = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.30,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: false }));
    shell.scale.setScalar(BR); shell.renderOrder = 2;
    g.add(inner); g.add(shell); root.add(g);
    return { g, uC, tc };
  });

  // ----- the dark of the room
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o;
void main() { vec3 d = normalize(vP); float up = abs(d.y);
  vec3 c = mix(vec3(.0085, .0055, .0055), vec3(.0020, .0015, .0022), smoothstep(0., .5, up));
  c += vec3(.012, .0075, .0055) * exp(-up * up / .02);
  o = vec4(c, 1.); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  const U = { uT: stage.U.uT, uCoc: stage.U.uCoc, uGlow: { value: new THREE.Vector4(-1, 0, 0, 0) } };
  // ----- the floor: dark varnished boards. It takes the shadows; what it mirrors is the scene drawn once more, upside down, into a picture of its own
  const UF = { tRefl: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } };
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.30, metalness: 0, envMap: floorEnv, envMapIntensity: 0.05 });
  floorMat.onBeforeCompile = sh => {
    sh.uniforms.tRefl = UF.tRefl; sh.uniforms.uRes = UF.uRes; sh.uniforms.uPool = UPOOL; sh.uniforms.tSpill = { value: tSpill }; sh.uniforms.uSpB = { value: SPB }; sh.uniforms.uGlow = U.uGlow; sh.uniforms.uPair = { value: new THREE.Vector2(PAIR[0], PAIR[2]) };
    sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = POOL + `varying vec3 vWp; uniform sampler2D tRefl; uniform vec2 uRes; uniform sampler2D tSpill; uniform vec4 uSpB; uniform vec4 uGlow; uniform vec2 uPair;
float wh1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float wvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh1(i), wh1(i + vec2(1., 0.)), f.x), mix(wh1(i + vec2(0., 1.)), wh1(i + 1.), f.x), f.y); }
// boards that run from left to right, each with its own tone and its own grain; g: the grain, seam: 0 in the joints.
// Every layer of the grain fades out before it gets finer than the pixels, so nothing shimmers far away
vec3 woodAt(vec2 p, out float g, out float seam) {
  float fw = max(length(dFdx(p)), length(dFdy(p)));
  float bw = 2.7, row = floor(p.y / bw), off = wh1(vec2(row, 3.)) * 80., bx = (p.x + off) / 31., col = floor(bx), id = wh1(vec2(row, col));
  float v = p.y - row * bw;
  vec2 q = vec2(p.x * .045 + id * 31., v * .55 + id * 17.);
  float n = wvn(q) + .5 * wvn(q * vec2(2.1, 2.3) + 5.);
  float ring = .5 + .5 * cos((n * 6.5 + v * 1.1 + .6 * wvn(vec2(p.x * .3, v * 3. + id * 5.))) * 6.283);                                   // the year rings, cut along the board
  float str = wvn(vec2(p.x * .4 + id * 3., v * 24.));                                        // streaks
  float fib = wvn(vec2(p.x * 1.3 + id * 9., v * 90.));                                       // fibres
  g = .5 + (ring - .5) * .36 * (1. - smoothstep(.03, .09, fw)) + (str - .5) * .18 * (1. - smoothstep(.012, .035, fw)) + (fib - .5) * .24 * (1. - smoothstep(.003, .009, fw));
  g = clamp(g, 0., 1.);
  float jy = abs(fract(p.y / bw) - .5) * bw, jx = abs(fract(bx) - .5) * 31., w = max(.02, fw * 1.3);
  seam = 1. - (1. - smoothstep(0., w, bw * .5 - jy) * smoothstep(0., w, 15.5 - jx)) * min(1., .03 / w);
  vec3 c = mix(vec3(.030, .012, .006), vec3(.125, .055, .023), g) * (.78 + .44 * id);
  c = mix(c, c * vec3(1.16, .92, .80), wvn(p * .35 + 7.));
  return c * mix(.25, 1., seam);
}
` + pooled(sh.fragmentShader)
      .replace("#include <map_fragment>", "float wG, wSeam; vec3 wCol = woodAt(vWp.xz, wG, wSeam); float wFar = 1. / (1. + dot(vViewPosition, vViewPosition) * .0006);\n  wG = mix(.5, wG, wFar); diffuseColor.rgb *= wCol;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + (.5 - wG) * .22 + (1. - wSeam) * .4, .06, 1.);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  { float hgt = wG * .0016 * wFar; vec3 dpx = dFdx(vWp), dpy = dFdy(vWp); float hx = dFdx(hgt), hy = dFdy(hgt);
    vec3 nW = vec3(0., 1., 0.), r1 = cross(dpy, nW), r2 = cross(nW, dpx); float det = dot(dpx, r1);
    vec3 nb = normalize(abs(det) * nW - sign(det) * (hx * r1 + hy * r2));
    normal = normalize((viewMatrix * vec4(nb, 0.)).xyz); }`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n  reflectedLight.indirectDiffuse *= poolAt(vWp);")
      .replace("#include <opaque_fragment>", `{ float ndv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), fr = .045 + .955 * pow(1. - ndv, 5.);
    vec2 ruv = gl_FragCoord.xy / uRes + normal.xy * .004 * wFar;
    vec3 rc = textureLod(tRefl, ruv, 1.1 + 2.2 * (1. - wG) * (1. - wG)).rgb;
    outgoingLight += rc * fr * mix(.55, 1., wSeam);
    vec2 suv = (vWp.xz - uSpB.xy) * uSpB.zw;
    if (uGlow.z > 0. && suv.x > 0. && suv.x < 1. && suv.y > 0. && suv.y < 1.) outgoingLight += wCol * texture2D(tSpill, suv).rgb * smoothstep(0., 2.2, uGlow.x - length(vWp.xz - uPair)) * (1. + .6 * uGlow.y) * .24; }
  #include <opaque_fragment>`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.frustumCulled = false; scene.add(floor);
  let rtR = null;
  // before the scene itself is drawn: the same scene upside down, for the floor to show
  function before(c) {
    const w = Math.ceil(c.RW / 2), h = Math.ceil(c.RH / 2);
    if (!rtR || rtR.width !== w || rtR.height !== h) { if (rtR) rtR.dispose(); rtR = new THREE.WebGLRenderTarget(w, h, { type: stage.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true }); }
    root.scale.y = -1; floor.visible = false; sky.visible = false; key.castShadow = false;
    c.aim(rtR, 3, true); c.renderer.render(scene, c.camera);
    root.scale.y = 1; floor.visible = true; sky.visible = true; key.castShadow = true;
    UF.tRefl.value = rtR.texture; UF.uRes.value.set(c.RW, c.RH);
  }

  // ----- points of light: far lamps out of focus, and dust in the air
  const NP = 130 + 260, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), pd = new Float32Array(NP * 2);
  for (let k = 0; k < NP; k++) {
    if (k < 130) {
      const a = hsh(k * 1.31) * 6.283, rr = 120 + hsh(k * 3.91 + 2) * 130;
      pp.set([Math.cos(a) * rr, 4 + Math.pow(hsh(k * 2.77 + 1), 1.7) * 90, Math.sin(a) * rr], k * 3);
      const w = hsh(k * 5.1 + 3); const c = w < 0.5 ? [1, 0.60, 0.24] : w < 0.8 ? [1, 0.38, 0.44] : [1, 0.86, 0.62]; let it = 0.5 + 1.5 * hsh(k * 6.7 + 4);
      if (k % 5 > 2) it = 0; pc.set([c[0] * it * 0.55, c[1] * it * 0.55, c[2] * it * 0.55, 0], k * 4); pd.set([1.1 + 1.6 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    } else {
      pp.set([(hsh(k * 1.13) - 0.5) * 70, 0.2 + hsh(k * 2.31 + 1) * 9, (hsh(k * 3.57 + 2) - 0.5) * 44], k * 3);
      pc.set([0.9, 0.74, 0.55, 1], k * 4); pd.set([0.022 + 0.03 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3)); pg.setAttribute("aCol", new THREE.BufferAttribute(pc, 4)); pg.setAttribute("aDat", new THREE.BufferAttribute(pd, 2));
  const UP = { uPx: { value: 1 }, uFar: { value: 1 } };
  const pts = new THREE.Points(pg, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uT: U.uT, uCoc: U.uCoc, uPx: UP.uPx, uFar: UP.uFar, uGlow: U.uGlow },
    vertexShader: `precision highp float; in vec3 position; in vec4 aCol; in vec2 aDat;
uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix; uniform float uT, uPx, uFar; uniform vec4 uCoc; uniform vec4 uGlow;
out vec4 vC; out float vS;
void main() {
  vec3 w = position; float s = aDat.y, dust = aCol.a;
  w += dust * vec3(sin(uT * .21 + s * 40.), sin(uT * .17 + s * 71.) + .08 * uT * (s - .5), cos(uT * .19 + s * 23.)) * .6;
  if (dust > .5) w.y = .15 + mod(w.y, 9.);
  vec4 mv = viewMatrix * modelMatrix * vec4(w, 1.); float z = -mv.z;
  float blur = abs(uCoc.x * (1. / uCoc.y - 1. / max(z, .05))) * uCoc.z;            // in pixels
  float core = aDat.x * uPx / max(z, .1) * (dust > .5 ? 1. : .52);
  float size = clamp(core + 2. * blur * (dust > .5 ? 1. : 1.6), 1.6, 110.);
  vec3 c = aCol.rgb;
  if (dust > .5) {
    vec3 l = vec3(.060, .050, .040) * exp(-dot(w.xz, w.xz) / 1500.);
    l += mix(vec3(1., .6, .2), vec3(1., .3, .42), step(0., w.x)) * .05 * uGlow.z * smoothstep(13., 3., length(w.xz));
    c = l * (.6 + .8 * s);
  } else c *= uFar * (.8 + .2 * sin(uT * (.6 + s) + s * 50.));
  vC = vec4(c * min(1., (core * core + 3.) / (size * size)) * (dust > .5 ? 12. : 1.), dust);
  vS = size;
  gl_Position = projectionMatrix * mv; gl_PointSize = size;
}`,
    fragmentShader: `precision highp float; in vec4 vC; in float vS; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p); if (r > 1.) discard;
  float a = smoothstep(1., 1. - 2.4 / vS - .25 * smoothstep(8., 40., vS), r) * (.85 + .15 * smoothstep(.5, .9, r));
  o = vec4(vC.rgb * a, 0.); }`,
  }));
  pts.frustumCulled = false; root.add(pts);

  // ----- the story: where the beads are, where each fall has got to, and where the eye is
  const NT = tiles.length;
  const mLeadG = measured(leadG), mLeadR = measured(leadR);
  const startDir = m => { const a = m.at(0), b = m.at(0.6), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const dG = startDir(mLeadG), dR = startDir(mLeadR);
  function bead(k, t) {                                             // k: 0 the gold one, 1 the rose one
    const m = k ? mLeadR : mLeadG, d = k ? dR : dG, t0 = k ? T0R : T0G, p0 = m.at(0), touch = BR * 0.82 + TD / 2;
    const u = Math.min(1, Math.max(0, (t - (t0 - 3.4)) / 3.4)), gap = touch + 9.5 * (1 - u) * (1 - u) * (1 - 0.35 * u) + (t > t0 ? 0.16 * (1 - Math.exp(-(t - t0) * 2.2)) : 0);
    return [p0[0] - d[0] * gap, BR, p0[1] - d[1] * gap];
  }
  const frontG = t => mLeadG.at(Math.min(mLeadG.len, Math.max(0, (t - T0G) / DT_IN) * PITCH)), frontR = t => mLeadR.at(Math.min(mLeadR.len, Math.max(0, (t - T0R) / DT_INR) * PITCH));
  // the eye's way: at each moment what it looks at, how much of the scene must fit (half width, half height), from where, and how open the lens is
  const zMid = (Z_TOP + Z_TIP) / 2, EL1 = 1.10, hhEnd = (Z_TIP - Z_TOP) / 2 * Math.sin(EL1) + 0.9;
  const p0 = mLeadG.at(0.9), q0 = mLeadR.at(0.9), T_FLY = T0G + 1.9;
  const KEYS = [
    // t, x, y, z, half width, half height, from the side, from above, lens, whether the whole width must be seen
    [0.0, p0[0] - 1.25, 0.52, p0[1], 2.0, 1.25, -0.52, 0.150, 0.36, 0],
    [T0G, p0[0] - 0.25, 0.55, p0[1], 2.1, 1.30, -0.44, 0.155, 0.36, 0],
    [T_FLY, frontG(T_FLY + 0.3)[0], 0.5, frontG(T_FLY + 0.3)[1], 2.7, 1.6, -0.34, 0.18, 0.34, 0],
    // over the heart that stands waiting, to her side
    [(T_FLY + T0R - 0.9) / 2, 0, 0.2, -2.0, 11.5, 7.0, 0.04, 0.60, 0.20, 0.6],
    [T0R - 0.9, q0[0] + 1.25, 0.52, q0[1], 2.0, 1.25, 0.50, 0.150, 0.36, 0],
    [T0R + 0.2, q0[0] + 0.3, 0.55, q0[1], 2.1, 1.30, 0.44, 0.155, 0.36, 0],
    [T0R + 2.0, frontR(T0R + 2.3)[0], 0.5, frontR(T0R + 2.3)[1], 2.9, 1.8, 0.34, 0.20, 0.32, 0],
    [T_J - 1.1, 0, 0.3, -2.8, 12.4, 6.8, 0.07, 0.54, 0.22, 1],
    [T_J + 1.2, 0, 0.2, -1.6, 10.6, 8.6, -0.05, 0.74, 0.18, 1],
    [T_PAIR - 1.9, 0, 0.3, PAIR[2] - 1.0, 8.0, 5.8, 0.06, 0.60, 0.20, 1],
    [T_PAIR - 0.2, 0, 0.85, PAIR[2] - 0.2, 4.3, 2.5, 0.16, 0.27, 0.26, 0],
    [T_TOUCH + 0.9, 0, 0.90, PAIR[2] - 0.1, 3.9, 2.3, 0.24, 0.24, 0.26, 0],
    [T_TOUCH + 3.4, 0, 0.3, zMid * 0.5 + PAIR[2] * 0.5, 7.4, 5.6, 0.14, 0.66, 0.20, 0.6],
    [T_TOUCH + 7.6, 0, 0, zMid + 0.9, HEART_HW * 1.13, hhEnd + 1.0, 0.0, EL1, 0.13, 1],
  ];
  function eye(t) {
    const n = KEYS.length, NC = KEYS[0].length; if (t <= KEYS[0][0]) return KEYS[0]; if (t >= KEYS[n - 1][0]) return KEYS[n - 1];
    let k = 0; while (KEYS[k + 1][0] < t) k++;
    const a = KEYS[Math.max(0, k - 1)], b = KEYS[k], c = KEYS[k + 1], d = KEYS[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]);
      // a smooth way through, that never goes past the next point and back
      let m1 = (C - A) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D - B) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C - B; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, e = eye(t), last = KEYS[KEYS.length - 1];
    // drawn back so far that the whole bead is seen, the eye comes nearer and looks from above: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D1 = Math.max(last[4] / tanH, last[5] / tanV), Dw = Math.min(D1, HEART_HW * 1.13 / (KQ * 0.70));
    const slim = mix(mix(0.52, 1, sm((asp - 0.6) / 0.7)), 1, e[9]);
    const D = mix(Math.max(e[4] * slim / tanH, e[5] / tanV), Dw, wide);
    // while a fall runs along its line the eye goes with the fall itself: first his, then hers
    const fwG = sm((t - T0G - 0.2) / 1.2) * (1 - sm((t - T_FLY + 0.5) / 0.9)), fwR = sm((t - T0R - 0.3) / 1.2) * (1 - sm((t - T0R - 1.7) / 1.7));
    let gx = 0, gz = 0, rx = 0, rz = 0;
    for (let i = -2; i <= 2; i++) { const f = frontG(t + 0.30 + i * 0.22), r = frontR(t + 0.30 + i * 0.22); gx += f[0] / 5; gz += f[1] / 5; rx += r[0] / 5; rz += r[1] / 5; }
    const cx = mix(mix(mix(e[1], gx, fwG), rx, fwR), last[1], wide), cy = mix(e[2], last[2], wide), cz = mix(mix(mix(e[3], gz, fwG), rz, fwR), last[3], wide);
    const az = mix(e[6], 0, wide) + 0.010 * Math.sin(t * 0.31), el = mix(e[7], last[7], wide) + 0.008 * Math.sin(t * 0.23);
    const px = cx + D * Math.sin(az) * Math.cos(el), py = Math.max(0.35, cy + D * Math.sin(el)), pz = cz + D * Math.cos(az) * Math.cos(el);
    return { pos: [px, py, pz], tgt: [cx, cy, cz], focus: Math.hypot(px - cx, py - cy, pz - cz), ap: mix(e[8], last[8], wide), wide, exp: mix(1.0, 1.35, wide), bloom: 0.22, ext: mix(Math.max(e[4] * slim, e[5]), Math.max(last[4], last[5]), wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, L = look(t, c.asp, st.vh, 1 / st.rn);
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const amount = sm((t - T_GLOW) / 3.2);
    place(t, L.pos[0], L.pos[2], L.ext < 3.8 ? 1 : 0);
    for (const key in sets) sets[key].mesh.material.emissiveIntensity = (key[1] === "P" ? 2.6 : 2.4) * (1 + 0.6 * beat);
    U.uGlow.value.set(spread(t), beat, amount, 0);
    UP.uFar.value = 1 - 0.4 * amount; UP.uPx.value = c.pxq / KQ;
    // the beads: each is shown, and lit, only while the eye is with it
    let lampOn = 0;
    for (let i = 0; i < 2; i++) {
      const b = bead(i, t), t0 = i ? T0R : T0G, g = 0.55 + 0.45 * sm((t - t0 + 1.2) / 1.2), on = i ? (t > T0R - 4 && t < T0R + 3.6) : t < T_FLY + 1.4, B = beads[i];
      B.g.visible = on; B.g.position.set(b[0], b[1], b[2]); B.uC.value.set(B.tc[0] * g, B.tc[1] * g, B.tc[2] * g);
      if (on && (i === 1 || !lampOn)) { lampOn = 1; lamp.position.set(b[0], b[1] + 0.05, b[2]); lamp.color.setRGB(B.tc[0], B.tc[1], B.tc[2]); lamp.intensity = 0.9 * g; }
    }
    if (!lampOn) { lamp.position.set(PAIRLAMP[0], PAIRLAMP[1], PAIRLAMP[2]); lamp.color.setRGB(1, 0.62, 0.40); lamp.intensity = t < 13 ? 0 : Math.exp(-Math.pow((t - T_TOUCH - 0.1) / 0.5, 2)) * 3.5 + (2.2 + 1.4 * beat) * amount; }
    hemi.intensity = 1.2 * (1 - 0.8 * amount);
    key.intensity = 3.6 * (1 - 0.86 * amount); scene.environmentIntensity = 1 - 0.62 * amount;
    // the lamp that gives the shadows is aimed at what the eye looks at, and its shadows are as fine as the view needs
    const S = Math.min(34, Math.max(7, L.ext * 1.9 + 3)), tx = L.tgt[0], tz = L.tgt[2], cam = key.shadow.camera;
    key.target.position.set(tx, 0, tz); key.position.set(tx + KD[0] * 60, KD[1] * 60, tz + KD[2] * 60);
    cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 170; cam.updateProjectionMatrix();
    UPOOL.value.set(tx, tz, L.ext * 1.35 + 2.5, 0.035);
    key.shadow.radius = Math.min(4.5, Math.max(1.2, 0.045 / (2 * S / 2048)));
    L.exp *= Math.min(1, t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, before, depthCoc: true, edge: [1, 0.80, 0.62], last: null, T: { T0G, T0R, T_J, T_PAIR, T_TOUCH, T_GLOW, T_BEAT }, count: NT };
}

// ---------- the clockwork: a scene in three dimensions on the stage
// A watch movement in the shape of a heart lies on a dark bench under a lamp, and nothing in it moves, but for two wheels that spin each alone:
// a gold one on the left and a rose one on the right, with a gap between them. They slow, slide together, and their teeth meet. Then they turn as one,
// and every wheel in the heart turns with them; the balance in the middle begins to swing; the jewels light up one after another, and an M and an S.
function makeClockwork(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  let seed = 20261219;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ----- the plan, as on paper: u to the right, v up the page. In the room the page lies flat: v is away from the eye (the room's z is -v)
  const HK = 0.62, SZ = 1.12, HY0 = -1.5, VC = 0.5;
  const heartAt = (th, k) => { const s = Math.sin(th), u = 16 * s * s * s * HK, v = ((13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) * HK - HY0) * SZ; return [u * k, VC + (v - VC) * k]; };
  const heartPoly = (k, n) => { const o = []; for (let i = 0; i < n; i++) o.push(heartAt(i / n * 2 * Math.PI, k)); return o; };
  const V_TOP = heartAt(1.0, 1)[1] + 0.3, V_TIP = heartAt(Math.PI, 1)[1], HEART_HW = 16 * HK;
  const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const distPoly = (p, poly) => { let d = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j], ex = b[0] - a[0], ey = b[1] - a[1], l = ex * ex + ey * ey, u = l ? Math.min(1, Math.max(0, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / l)) : 0; d = Math.min(d, Math.hypot(p[0] - a[0] - ex * u, p[1] - a[1] - ey * u)); } return d; };
  const K_RIM = 0.93, K_IN = 0.925;                                  // the rim's inner edge; how far the wheels may reach

  // ----- the wheels. All teeth are of one size, so any two wheels whose pitch circles touch run together
  const MOD = 1.5 / 18, TIP = MOD, ROOT = 1.15 * MOD, rOf = N => MOD * N / 2;
  const NM = 36, RM = rOf(NM), VP = -0.6, SLIDE = 0.9;              // the two that meet: their size, where they end up (at u = -RM and +RM), how far apart each starts
  const BR = { u0: -6.75, u1: -2.55, v0: 1.15, v1: 6.45 };          // the bridge his letter lies on (hers is its mirror)
  const VB = -4.3, RB = 1.5;                                         // the balance: on the middle line, above the wheels
  // the left half is laid out, wheel by wheel, each touching the one that drives it and clear of all others; the right half is its mirror
  const L = [{ u: -RM, v: VP, N: NM, par: -1, main: 1 }];
  for (const sg of [1, -1]) { const a = sg * 68 * Math.PI / 180, d = RM + rOf(12); L.push({ u: -RM + d * Math.cos(a), v: VP + d * Math.sin(a), N: 12, par: 0 }); }
  { const inner = heartPoly(K_IN, 240);
    const ok = (u, v, N, par) => {
      const r = rOf(N), R = r + TIP;
      if (u + R > -0.17) return false;
      if (!inside([u, v], inner) || distPoly([u, v], inner) < R + 0.07) return false;
      if (Math.hypot(Math.max(BR.u0 - u, 0, u - BR.u1), Math.max(BR.v0 - v, 0, v - BR.v1)) < R + 0.10) return false;
      for (let k = 0; k < L.length; k++) {
        if (k === par) continue;
        const g = L[k], cu = g.main ? Math.min(-RM, Math.max(-RM - SLIDE, u)) : g.u;
        if (Math.hypot(u - cu, v - g.v) < r + rOf(g.N) + 2 * TIP + 0.07) return false;
      }
      return true;
    };
    for (const set of [[40, 30], [30, 24, 20], [24, 20, 16], [20, 16, 14], [16, 14, 12], [12, 10], [10]]) {
      let fails = 0;
      while (fails < (set[0] <= 16 ? 30000 : 9000) && L.length < 90) {
        const pi = 1 + Math.floor(rnd() * (L.length - 1)), p = L[pi], N = set[Math.floor(rnd() * set.length)], a = rnd() * 6.2832, d = rOf(p.N) + rOf(N), u = p.u + d * Math.cos(a), v = p.v + d * Math.sin(a);
        if (ok(u, v, N, pi)) { L.push({ u, v, N, par: pi }); fails = 0; } else fails++;
      }
    }
  }
  const NL = L.length, gears = [];
  for (let side = 0; side < 2; side++) L.forEach((g, i) => {
    const q = { u: side ? -g.u : g.u, v: g.v, N: g.N, r: rOf(g.N), par: g.par < 0 ? -1 : g.par + side * NL, side, main: g.main ? 1 : 0, kind: side ? "R" : "G" };
    if (!q.main && hsh(i * 7.7 + 3) < 0.16) q.kind = "S";            // now and then a steel one
    gears.push(q);
  });
  gears.forEach(g => { if (g.par >= 0) { const p = gears[g.par]; g.phi = Math.atan2(g.v - p.v, g.u - p.u); g.first = p.main; } });
  const NG = gears.length;

  // ----- the moments of the story
  const T_S = 10.3, T_L = 11.5, T_J = 12.6, T_GLOW = 16.9, T_BEAT = 26.05, W_C = 0.8, T_X = T_J + 6;
  const off = t => SLIDE * (1 - sm((t - T_S) / (T_J - T_S)));       // how far each of the two still is from its place
  // how fast the gold one turns: restless while it is alone, slowing as the two near each other, almost still as they touch, then slowly more, with all the others
  const wLock = t => 0.03 + (W_C - 0.03) * sm((t - T_J - 0.25) / 4.6);
  const wG = t => mix(1.5 + 0.6 * Math.sin(0.8 * t + 0.5) + 0.3 * Math.sin(2.1 * t), wLock(t), sm((t - 9.7) / (T_L - 9.7)));
  const wR = t => mix(-(1.15 + 0.5 * Math.sin(1.1 * t + 2) + 0.28 * Math.sin(2.6 * t + 1)), -wLock(t), sm((t - 9.7) / (T_L - 9.7)));
  const DTT = 1 / 240, NT = Math.ceil(T_X / DTT) + 1, tabG = new Float64Array(NT), tabR = new Float64Array(NT), iL = Math.round(T_L / DTT);
  for (let i = 1; i < NT; i++) tabG[i] = tabG[i - 1] + (wG((i - 1) * DTT) + wG(i * DTT)) / 2 * DTT;
  const tab = (T, t) => { const x = Math.min(NT - 1.001, Math.max(0, t / DTT)), i = Math.floor(x); return mix(T[i], T[i + 1], x - i); };
  const angG = t => t <= T_X ? tab(tabG, t) : tabG[NT - 1] + W_C * (t - (NT - 1) * DTT);
  // the rose one: from the moment they fall in step it is the gold one's partner, tooth in gap; before that it has its own way
  const partner = th => Math.PI + Math.PI / NM - th;
  tabR[iL] = partner(tabG[iL]);
  for (let i = iL - 1; i >= 0; i--) tabR[i] = tabR[i + 1] - (wR(i * DTT) + wR((i + 1) * DTT)) / 2 * DTT;
  const angR = t => t >= T_L ? partner(angG(t)) : tab(tabR, t);
  // when each of the two first reaches the small wheels beside it
  let T_C = T_S; { const c = gears[1]; while (T_C < T_J && Math.hypot(c.u + RM + off(T_C), c.v - VP) > RM + c.r + 2 * TIP) T_C += 0.005; }
  const ang = new Float64Array(NG), pu = new Float64Array(NG);
  function turn(t) {
    const te = Math.max(t, T_C), o = off(t), oe = off(te);
    for (let i = 0; i < NG; i++) {
      const g = gears[i];
      if (g.main) { ang[i] = g.side ? angR(t) : angG(t); pu[i] = g.side ? RM + o : -RM - o; continue; }
      let phi = g.phi, pa = ang[g.par];
      if (g.first) { const mu = g.side ? RM + oe : -RM - oe; phi = Math.atan2(g.v - VP, g.u - mu); pa = g.side ? angR(te) : angG(te); }   // as the big one slides in, the small one rolls into its teeth
      ang[i] = phi + Math.PI + Math.PI / g.N - (pa - phi) * gears[g.par].N / g.N; pu[i] = g.u;
    }
  }
  const balance = t => 2.6 * sm((t - T_J - 0.6) / 3.2) * Math.sin(4.8 * (t - T_J - 0.6));
  const spread = t => t < T_GLOW ? -1 : 17 * (1 - Math.pow(1 - Math.min(1, (t - T_GLOW) / 4.6), 2.2));

  // ----- shapes
  const v2 = pts => pts.map(p => new THREE.Vector2(p[0], p[1]));
  const shapeOf = (pts, holes) => { const s = new THREE.Shape(v2(pts)); (holes || []).forEach(h => s.holes.push(new THREE.Path(v2(h)))); return s; };
  // a flat piece cut from sheet: the outline on paper, how thick, how wide the chamfer along its edges, how high it lies
  function cut(shape, thick, bev, y0) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, y0 + bev, 0);
    return g;
  }
  const TOOTH = [[-0.58, -ROOT], [-0.47, -ROOT + 0.25 * MOD], [-0.47, 0], [-0.36, 0.45 * MOD], [-0.19, 0.8 * MOD], [0, MOD], [0.19, 0.8 * MOD], [0.36, 0.45 * MOD], [0.47, 0], [0.47, -ROOT + 0.25 * MOD], [0.58, -ROOT], [1, -ROOT]];
  function gearPts(N) { const r = rOf(N), hp = Math.PI / N, P = []; for (let k = 0; k < N; k++) for (const f of TOOTH) { const a = (2 * k + f[0]) * hp, q = r + f[1]; P.push([q * Math.cos(a), q * Math.sin(a)]); } return P; }
  const arcPts = (r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n); o.push([r * Math.cos(a), r * Math.sin(a)]); } return o; };
  // the windows between a wheel's arms
  function windows(ri, rh, na, w) {
    const H = [];
    for (let k = 0; k < na; k++) { const a0 = k * 2 * Math.PI / na + 0.3, a1 = a0 + 2 * Math.PI / na, d1 = Math.asin(Math.min(0.9, w / ri)), d0 = Math.asin(Math.min(0.9, w / rh)); if (a1 - a0 - 2 * d0 < 0.15) continue; H.push(arcPts(ri, a0 + d1, a1 - d1, 12).concat(arcPts(rh, a1 - d0, a0 + d0, 6))); }
    return H;
  }
  // the two that meet have windows in the shape of hearts, their points toward the hub
  function heartWindows(ri, rh, n) {
    const hs = (ri - rh - 0.16) / 1.71, rc = (ri + rh) / 2 + 0.145 * hs, H = [];
    for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n + 0.2, er = [Math.cos(a), Math.sin(a)], et = [-er[1], er[0]], h = []; for (let j = 0; j < 28; j++) { const th = j / 28 * 2 * Math.PI, s = Math.sin(th), x = 16 * s * s * s / 17 * hs, y = (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 17 * hs; h.push([(rc + y) * er[0] + x * et[0], (rc + y) * er[1] + x * et[1]]); } H.push(h); }
    return H;
  }
  const YG = 0.16, TG = 0.10, TM = 0.14;                            // how high the wheels lie over the plate, how thick they are, and the two big ones
  function gearGeo(N, main) {
    const r = rOf(N), rr = r - ROOT;
    if (main) return cut(shapeOf(gearPts(N), heartWindows(rr - 0.165, 0.39, 5)), TM, 0.012, YG);
    const na = N >= 30 ? 5 : N >= 20 ? 4 : N >= 16 ? 3 : 0;
    return cut(shapeOf(gearPts(N), na ? windows(rr - Math.max(0.12, 0.10 * r), Math.max(0.19, 0.25 * r), na, Math.max(0.06, 0.08 * r)) : []), TG, 0.009, YG);
  }

  // ----- what things are made of
  const GOLD = [1.0, 0.76, 0.33], ROSE = [1.0, 0.57, 0.50], STEEL = [0.55, 0.57, 0.62], BLUE = [0.035, 0.10, 0.50], PLATE = [0.060, 0.060, 0.068], BRIDGE = [0.13, 0.13, 0.145];
  const tint = side => side ? [1.0, 0.20, 0.34] : [1.0, 0.52, 0.14];
  const col = c => new THREE.Color().setRGB(c[0], c[1], c[2]);
  const UPOOL = { value: new THREE.Vector4(0, 0, 10, 0.05) };       // the light falls in two pools, one on each of the two wheels: how far each is from the middle, how far away, how wide, and how dark it is outside
  const POOL = "uniform vec4 uPool;\nfloat poolAt(vec3 w) { float d = length(vec2(abs(w.x) - uPool.x, w.z - uPool.y)); return mix(uPool.w, 1., smoothstep(uPool.z * 1.25, uPool.z * .72, d)); }\n";
  const pooled = f => f.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );", "getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= poolAt(vWp);"));
  const U = { uT: stage.U.uT, uCoc: stage.U.uCoc, uGlow: { value: new THREE.Vector4(-1, 0, 0, 0) }, uBal: { value: 0 }, tSpill: { value: null }, uSpB: { value: new THREE.Vector4() }, uMid: { value: new THREE.Vector2(0, -VP) } };
  // how a brushed face spreads the light: across its fine grooves. Round the middle on a wheel; in small overlapping rounds on the plate; in bands on the bridges
  const GROOVES = {
    radial: "ad = vWp.xz - vCen; float rl = length(ad); ad = rl > 1e-4 ? ad / rl : vec2(1., 0.); as = .80 * smoothstep(.03, .14, rl);",
    perlage: `vec2 gq = vWp.xz / .5, gi = floor(gq), bc = gi + .5; float best = -1e9;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = gi + vec2(float(i), float(j)) + .5; c.x += .5 * mod(c.y - .5, 2.); vec2 dq = gq - c; float pr = c.y * 64. - c.x; if (dot(dq, dq) < .5 && pr > best) { best = pr; bc = c; } }
  ad = gq - bc; float rl = length(ad); ad = rl > 1e-4 ? ad / rl : vec2(1., 0.); as = .66 * smoothstep(.04, .2, rl) * (1. - smoothstep(.05, .14, fwidth(vWp.x) / .5));
  material.roughness = clamp(material.roughness + .16 * smoothstep(.52, .70, rl), .05, 1.);`,
    stripes: "float bq = vWp.x * .5 + vWp.z * .866; float ga = 1.05 + mix(-.2, .2, mod(floor(bq / .62), 2.)); ad = vec2(cos(ga), sin(ga)); as = .6;",
  };
  const aniso = kind => `{ vec3 nW = inverseTransformDirection(normal, viewMatrix); float up = smoothstep(.90, .985, nW.y); vec2 ad; float as;
  ` + GROOVES[kind] + `
  vec3 tV = (viewMatrix * vec4(ad.x, 0., ad.y, 0.)).xyz; tV = normalize(tV - normal * dot(tV, normal));
  material.anisotropy = as * up; material.alphaT = mix(pow2(material.roughness), 1., pow2(material.anisotropy));
  material.anisotropyT = tV; material.anisotropyB = normalize(cross(normal, tV)); }`;
  let nKey = 0;
  // o: glow (each piece has its own amount of light), grooves, spill (how much of the jewels' light it takes), vert and frag (more changes)
  function hook(m, o) {
    const key = "ck" + (nKey++);
    m.onBeforeCompile = sh => {
      sh.uniforms.uPool = UPOOL; sh.uniforms.tSpill = U.tSpill; sh.uniforms.uSpB = U.uSpB; sh.uniforms.uGlow = U.uGlow; sh.uniforms.uMid = U.uMid; sh.uniforms.uBal = U.uBal;
      let v = sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  #ifdef USE_INSTANCING
    mat4 wm = modelMatrix * instanceMatrix;
  #else
    mat4 wm = modelMatrix;
  #endif
  ` + (o.vert || "") + `
  vWp = (wm * vec4(transformed, 1.)).xyz; vCen = wm[3].xz;` + (o.glow ? "\n  vGlow = aGlow;" : ""));
      if (o.norm) v = v.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n" + o.norm);
      sh.vertexShader = (o.glow ? "attribute float aGlow;\nvarying float vGlow;\n" : "") + "varying vec3 vWp;\nvarying vec2 vCen;\nuniform float uBal;\n" + (o.vhead || "") + v;
      let f = pooled(sh.fragmentShader).replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  { float pk = poolAt(vWp); reflectedLight.indirectSpecular *= pk; reflectedLight.indirectDiffuse *= pk; }");
      if (o.glow) f = f.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vGlow;");
      if (o.grooves) f = f.replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n" + aniso(o.grooves));
      if (o.spill) f = f.replace("#include <opaque_fragment>", `{ vec2 suv = (vWp.xz - uSpB.xy) * uSpB.zw;
    if (uGlow.z > 0.) outgoingLight += texture2D(tSpill, suv).rgb * smoothstep(0., 2.2, uGlow.x - length(vWp.xz - uMid)) * (1. + .6 * uGlow.y) * ` + o.spill.toFixed(3) + `; }
  #include <opaque_fragment>`);
      if (o.frag) f = o.frag(f);
      sh.fragmentShader = (o.glow ? "varying float vGlow;\n" : "") + "varying vec3 vWp;\nvarying vec2 vCen;\nuniform sampler2D tSpill; uniform vec4 uSpB; uniform vec4 uGlow; uniform vec2 uMid;\n" + POOL + (o.fhead || "") + f;
    };
    m.customProgramCacheKey = () => key;
    return m;
  }
  const brushed = (c, rough, o) => hook(new THREE.MeshPhysicalMaterial({ color: col(c), metalness: 1, roughness: rough, anisotropy: 0.5 }), Object.assign({ grooves: "radial", spill: 0.05 }, o || {}));
  const polished = (c, rough, o) => hook(new THREE.MeshStandardMaterial(Object.assign({ color: col(c), metalness: 1, roughness: rough }, (o && o.mat) || {})), Object.assign({ spill: 0.05 }, o || {}));
  const MAT = { G: brushed(GOLD, 0.33), R: brushed(ROSE, 0.35), S: brushed(STEEL, 0.28) };

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const lit = m => { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };

  // ----- the plate, the rim round it, the bench under it
  { const plate = lit(new THREE.Mesh(cut(shapeOf(heartPoly(0.955, 300)), 0.5, 0, -0.5), hook(new THREE.MeshPhysicalMaterial({ color: col(PLATE), metalness: 1, roughness: 0.34, anisotropy: 0.5 }), { grooves: "perlage", spill: 0.055 })));
    plate.castShadow = false;
    for (let side = 0; side < 2; side++) {
      const o = [], i = [], n = 150;
      for (let k = 0; k <= n; k++) { const th = side ? Math.PI * k / n : Math.PI + Math.PI * k / n; o.push(heartAt(th, 1)); i.push(heartAt(th, K_RIM)); }
      lit(new THREE.Mesh(cut(shapeOf(o.concat(i.reverse())), 0.92, 0.05, -0.5), polished(side ? ROSE : GOLD, 0.17, { spill: 0.03 })));
    }
  }
  const benchMat = hook(new THREE.MeshStandardMaterial({ color: col([0.016, 0.014, 0.013]), metalness: 0, roughness: 0.62 }), { spill: 0.012,
    fhead: "float bh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }\n",
    frag: f => f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  { float gr = bn(vWp.xz * 9.) * .6 + bn(vWp.xz * 23.) * .4, fw = fwidth(vWp.x); roughnessFactor = clamp(roughnessFactor + (gr - .5) * .12 * (1. - smoothstep(.02, .09, fw)), .2, 1.); diffuseColor.rgb *= .9 + .2 * bn(vWp.xz * 1.7); }")
 });
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), benchMat); bench.rotation.x = -Math.PI / 2; bench.position.y = -0.5; bench.receiveShadow = true; bench.frustumCulled = false; root.add(bench);

  // ----- the two bridges and the letters on them
  const through = (pts, per) => {
    const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out;
  };
  const YBR = 0.20, letters = [];
  { const rr = 0.55, box = sg => { const a = sg < 0 ? BR.u0 : -BR.u1, b = sg < 0 ? BR.u1 : -BR.u0, P = [];
      for (const [cx, cy, a0] of [[b - rr, BR.v1 - rr, 0], [a + rr, BR.v1 - rr, 1], [a + rr, BR.v0 + rr, 2], [b - rr, BR.v0 + rr, 3]]) for (let i = 0; i <= 8; i++) { const an = (a0 + i / 8) * Math.PI / 2; P.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]); }
      return P; };
    const bridgeMat = hook(new THREE.MeshPhysicalMaterial({ color: col(BRIDGE), metalness: 1, roughness: 0.30, anisotropy: 0.5 }), { grooves: "stripes", spill: 0.05 });
    for (const sg of [-1, 1]) lit(new THREE.Mesh(cut(shapeOf(box(sg)), YBR, 0.03, 0), bridgeMat));
    // M
    const MW = 3.3, MH = 4.2, w = 0.6, mu = -6.35, mv = 1.72;
    const M = [[0, 0], [0, MH], [w * 1.15, MH], [MW / 2, MH * 0.42], [MW - w * 1.15, MH], [MW, MH], [MW, 0], [MW - w, 0], [MW - w, MH * 0.68], [MW / 2, MH * 0.13], [w, MH * 0.68], [w, 0]].map(p => [mu + p[0], mv + p[1]]);
    // S: a stroke of even width along its middle line
    const sc = through([[1.45, 1.42], [0.98, 2.08], [0, 2.3], [-0.98, 2.04], [-1.45, 1.28], [-1.05, 0.44], [0, 0], [1.05, -0.44], [1.45, -1.28], [0.98, -2.04], [0, -2.3], [-0.98, -2.08], [-1.45, -1.42]].map(p => [4.7 + p[0] * 1.06, mv + MH / 2 + p[1] * 0.913]), 10);
    const sl = [], sr = [];
    for (let i = 0; i < sc.length; i++) { const a = sc[Math.max(0, i - 1)], b = sc[Math.min(sc.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 0.34, ny = dx / l * 0.34; sl.push([sc[i][0] + nx, sc[i][1] + ny]); sr.push([sc[i][0] - nx, sc[i][1] - ny]); }
    [M, sl.concat(sr.reverse())].forEach((pts, side) => {
      const m = polished(side ? ROSE : GOLD, 0.20, { spill: 0.0, mat: { emissive: col(tint(side)), emissiveIntensity: 0 } });
      lit(new THREE.Mesh(cut(shapeOf(pts), 0.20, 0.06, YBR), m)); letters.push(m);
    });
  }

  // ----- the wheels, each kind once, shown as many times as the plan has it
  const sets = {};
  gears.forEach((g, k) => { const key = (g.main ? "M" : "N") + g.N + g.kind; (sets[key] = sets[key] || { ids: [], N: g.N, main: g.main, kind: g.kind }).ids.push(k); });
  const geos = {};
  for (const key in sets) {
    const s = sets[key], gk = (s.main ? "M" : "N") + s.N; geos[gk] = geos[gk] || gearGeo(s.N, s.main);
    s.mesh = lit(new THREE.InstancedMesh(geos[gk], MAT[s.kind], s.ids.length)); s.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  // on each wheel's middle a jewel in its setting: amber on his side, ruby on hers
  const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
  const jewels = [0, 1].map(side => {
    const ids = gears.map((g, i) => i).filter(i => gears[i].side === side), n = ids.length + 1;      // one more: on the balance
    const glow = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); glow.setUsage(THREE.DynamicDrawUsage);
    const dg = new THREE.SphereGeometry(0.60, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 0.62, 1); dg.translate(0, 0.30, 0); dg.setAttribute("aGlow", glow);
    const dome = new THREE.InstancedMesh(dg, hook(new THREE.MeshStandardMaterial({ color: col(side ? [0.50, 0.012, 0.045] : [0.62, 0.20, 0.012]), metalness: 0, roughness: 0.05, emissive: col(tint(side)), emissiveIntensity: 3.2 }), { glow: 1 }), n);
    const ring = new THREE.InstancedMesh(lathe([[0.50, 0], [1.0, 0], [1.0, 0.30], [0.84, 0.46], [0.64, 0.42], [0.56, 0.28]], 24), polished(side ? ROSE : GOLD, 0.14, { spill: 0.0 }), n);
    for (const m of [dome, ring]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; root.add(m); }
    ring.castShadow = true;
    return { ids, n, glow, dome, ring };
  });
  // screws of blued steel, in the bridges and here and there in the plate
  { const spots = [];
    for (const sg of [-1, 1]) for (const [u, v] of [[BR.u0 + 0.42, BR.v0 + 0.42], [BR.u1 - 0.42, BR.v0 + 0.42], [BR.u0 + 0.42, BR.v1 - 0.42], [BR.u1 - 0.42, BR.v1 - 0.42]]) spots.push([sg < 0 ? u : -u, v, YBR, 0.20]);
    const inner = heartPoly(K_IN, 240), free = [];
    for (let k = 0; k < 4000 && free.length < 9; k++) {
      const u = -rnd() * 9, v = V_TIP + rnd() * (V_TOP - V_TIP); if (u > -0.5 || !inside([u, v], inner) || distPoly([u, v], inner) < 0.34) continue;
      if (Math.hypot(Math.max(BR.u0 - u, 0, u - BR.u1), Math.max(BR.v0 - v, 0, v - BR.v1)) < 0.3) continue;
      let clear = true; for (let i = 0; i < NL; i++) { const g = L[i], cu = g.main ? Math.min(-RM, Math.max(-RM - SLIDE, u)) : g.u; if (Math.hypot(u - cu, v - g.v) < rOf(g.N) + TIP + 0.24) { clear = false; break; } }
      for (const f of free) if (Math.hypot(u - f[0], v - f[1]) < 1.6) clear = false;
      if (Math.hypot(u, v - VB) < RB + 0.3) clear = false;
      if (clear) free.push([u, v]);
    }
    for (const f of free) { spots.push([f[0], f[1], 0, 0.18]); spots.push([-f[0], f[1], 0, 0.18]); }
    const head = new THREE.InstancedMesh(lathe([[0, 0.42], [0.80, 0.42], [1.0, 0.26], [1.0, 0]], 20), polished([0.30, 0.42, 0.95], 0.40, { spill: 0.02 }), spots.length);
    const slot = new THREE.InstancedMesh(new THREE.BoxGeometry(1.86, 0.03, 0.24), new THREE.MeshStandardMaterial({ color: 0x010102, metalness: 0, roughness: 0.6 }), spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    spots.forEach((sp, k) => { q.setFromAxisAngle(ax, hsh(k * 3.7 + 1) * 3.14); s.setScalar(sp[3]); m.compose(p.set(sp[0], sp[2], -sp[1]), q, s); head.setMatrixAt(k, m); m.compose(p.set(sp[0], sp[2] + 0.42 * sp[3], -sp[1]), q, s); slot.setMatrixAt(k, m); });
    lit(head); slot.frustumCulled = false; root.add(slot);
  }

  // ----- the balance: a wheel without teeth that swings to and fro on a spring wound flat, the heart of any watch
  const YB = 0.62, bal = new THREE.Group(); bal.position.set(0, 0, -VB); root.add(bal);
  { const rimMat = brushed([0.96, 0.86, 0.62], 0.26);
    const rim = new THREE.Mesh(cut(shapeOf(arcPts(RB, 0, Math.PI * 2 * 71 / 72, 71), windows(RB - 0.20, 0.24, 3, 0.085)), 0.12, 0.014, YB), rimMat);
    rim.castShadow = true; rim.receiveShadow = true; rim.frustumCulled = false; bal.add(rim);
    // small weights round the rim
    const nw = 14, wg = new THREE.InstancedMesh(lathe([[0, 0.5], [0.8, 0.5], [1, 0.35], [1, 0]], 12), polished(GOLD, 0.16, { spill: 0.0 }), nw), m = new THREE.Matrix4();
    for (let k = 0; k < nw; k++) { const a = (k + 0.5) / nw * Math.PI * 2; m.makeScale(0.075, 0.075, 0.075); m.setPosition((RB - 0.10) * Math.cos(a), YB + 0.12, (RB - 0.10) * Math.sin(a)); wg.setMatrixAt(k, m); }
    wg.frustumCulled = false; wg.castShadow = true; bal.add(wg);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, YB + 0.2, 16), polished(STEEL, 0.2, { spill: 0.0 })); staff.position.set(0, (YB + 0.2) / 2, 0); staff.frustumCulled = false; bal.add(staff);
  }
  // the spring: its inner end turns with the balance, its outer end is held, so it winds and unwinds as it breathes
  { const n = 520, turns = 6.5, r0 = 0.20, r1 = 1.02, hw = 0.0105, y0 = YB + 0.15, y1 = YB + 0.205, P = [], Nn = [], S = [], I = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, a = turns * 2 * Math.PI * s, r = mix(r0, r1, s), c = Math.cos(a), sn = Math.sin(a);
      // top (two points), outer wall (two), inner wall (two)
      P.push((r - hw) * c, y1, (r - hw) * sn, (r + hw) * c, y1, (r + hw) * sn, (r + hw) * c, y1, (r + hw) * sn, (r + hw) * c, y0, (r + hw) * sn, (r - hw) * c, y0, (r - hw) * sn, (r - hw) * c, y1, (r - hw) * sn);
      Nn.push(0, 1, 0, 0, 1, 0, c, 0, sn, c, 0, sn, -c, 0, -sn, -c, 0, -sn); for (let k = 0; k < 6; k++) S.push(s);
      if (i < n) for (const o of [0, 2, 4]) { const p = i * 6 + o; I.push(p, p + 6, p + 1, p + 1, p + 6, p + 7); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(Nn), 3)); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(S), 1)); g.setIndex(I);
    const tw = "{ float ta = uBal * (1. - aS), tc = cos(ta), ts = sin(ta); XX.xz = vec2(tc * XX.x + ts * XX.z, -ts * XX.x + tc * XX.z); }";
    const spring = new THREE.Mesh(g, hook(new THREE.MeshStandardMaterial({ color: col([0.05, 0.14, 0.62]), metalness: 1, roughness: 0.22, side: THREE.DoubleSide }), { vhead: "attribute float aS;\n", vert: tw.replace(/XX/g, "transformed"), norm: tw.replace(/XX/g, "objectNormal") }));
    spring.frustumCulled = false; spring.castShadow = true; root.add(spring); spring.position.copy(bal.position);
    const stud = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.11), polished(BLUE, 0.2, { spill: 0.0 })); stud.position.set(r1 * Math.cos(turns * 2 * Math.PI), YB + 0.19, -VB + r1 * Math.sin(turns * 2 * Math.PI)); stud.frustumCulled = false; root.add(stud);
  }

  // ----- the room as polished things show it: a wide warm lamp overhead, lit walls, a strip of light at each side, a few small bright lamps
  { const env = new THREE.Scene();
    const pan = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(44, 26, 44), new THREE.MeshBasicMaterial({ color: col([0.014, 0.011, 0.010]), side: THREE.BackSide })));
    pan(20, 13, -2, 9, -6, Math.PI / 2, 0, [1.0, 0.86, 0.68]);
    pan(34, 8, 0, 3, -21, 0, 0, [0.16, 0.12, 0.09]);
    pan(20, 9, 0, 5, 21, 0, Math.PI, [0.42, 0.36, 0.30]);
    pan(9, 13, -21, 4, -3, 0, Math.PI / 2, [1.7, 1.32, 0.90]);
    pan(9, 13, 21, 4, 3, 0, -Math.PI / 2, [1.5, 1.2, 0.98]);
    pan(1.3, 1.3, 7, 12, 6, Math.PI / 2, 0, [46, 40, 30]); pan(1.0, 1.0, -8, 12, 4, Math.PI / 2, 0, [36, 31, 26]); pan(0.9, 0.9, 2, 12, 9, Math.PI / 2, 0, [30, 27, 24]);
    const pm = new THREE.PMREMGenerator(stage.renderer); scene.environment = pm.fromScene(env, 0.02).texture; pm.dispose(); stage.renderer.setRenderTarget(null);
  }
  // ----- the lamps: one overhead and to the side gives the shadows; soft light from all round; a small one where the two wheels meet
  const key = new THREE.DirectionalLight(col([1, 0.90, 0.76]), 1.7), KD = [-0.42, 0.80, -0.50];
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.008;
  root.add(key); root.add(key.target);
  const hemi = new THREE.HemisphereLight(col([1, 0.92, 0.82]), col([0.5, 0.40, 0.32]), 0.7); root.add(hemi);
  const lamp = new THREE.PointLight(col([1, 0.62, 0.40]), 0, 22, 2); lamp.position.set(0, 1.6, -VP + 0.4); root.add(lamp);

  // ----- the light the lit jewels and letters throw on what lies round them, as a picture
  { const x0 = -HEART_HW - 4, x1 = HEART_HW + 4, z0 = -V_TOP - 4, z1 = -V_TIP + 4, SW = 512, SH = Math.round(SW * (z1 - z0) / (x1 - x0)), f = new Float32Array(SW * SH * 3), sx = SW / (x1 - x0), sz = SH / (z1 - z0);
    const splat = (u, v, c, k, sig) => { const cx = (u - x0) * sx, cz = (-v - z0) * sz, rad = Math.ceil(3.2 * sig * sx);
      for (let j = Math.max(0, Math.floor(cz - rad)); j <= Math.min(SH - 1, Math.ceil(cz + rad)); j++) for (let i = Math.max(0, Math.floor(cx - rad)); i <= Math.min(SW - 1, Math.ceil(cx + rad)); i++) { const dx = (i + 0.5 - cx) / sx, dz = (j + 0.5 - cz) / sz, g = Math.exp(-(dx * dx + dz * dz) / (2 * sig * sig)) * k, o = (j * SW + i) * 3; f[o] += c[0] * g; f[o + 1] += c[1] * g; f[o + 2] += c[2] * g; } };
    const cG = [1, 0.55, 0.18], cR = [1, 0.34, 0.44];
    for (const g of gears) splat(g.main ? (g.side ? RM : -RM) : g.u, g.v, g.side ? cR : cG, 0.5 + 0.5 * g.r, 0.42 + 0.3 * g.r);
    splat(0, VB, [1, 0.45, 0.32], 1.6, 0.9);
    for (let k = 0; k < 14; k++) { splat(-4.7 + (hsh(k) - 0.5) * 2.6, 1.72 + 4.2 * (k + 0.5) / 14, cG, 0.5, 0.7); splat(4.7 + (hsh(k + 9) - 0.5) * 2.6, 1.72 + 4.2 * (k + 0.5) / 14, cR, 0.5, 0.7); }
    const h = new Uint16Array(SW * SH * 4);
    for (let k = 0; k < SW * SH; k++) { for (let c = 0; c < 3; c++) h[k * 4 + c] = THREE.DataUtils.toHalfFloat(Math.min(60, f[k * 3 + c])); h[k * 4 + 3] = THREE.DataUtils.toHalfFloat(1); }
    const t = new THREE.DataTexture(h, SW, SH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    U.tSpill.value = t; U.uSpB.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
  }

  // ----- the dark of the room
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o;
void main() { vec3 d = normalize(vP); float up = abs(d.y);
  vec3 c = mix(vec3(.0085, .0055, .0055), vec3(.0020, .0015, .0022), smoothstep(0., .5, up));
  c += vec3(.012, .0075, .0055) * exp(-up * up / .02);
  o = vec4(c, 1.); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ----- points of light: far lamps out of focus, and dust in the air
  const NP = 130 + 220, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), pd = new Float32Array(NP * 2);
  for (let k = 0; k < NP; k++) {
    if (k < 130) {
      const a = hsh(k * 1.31) * 6.283, rr = 120 + hsh(k * 3.91 + 2) * 130;
      pp.set([Math.cos(a) * rr, 4 + Math.pow(hsh(k * 2.77 + 1), 1.7) * 90, Math.sin(a) * rr], k * 3);
      const w = hsh(k * 5.1 + 3); const c = w < 0.5 ? [1, 0.60, 0.24] : w < 0.8 ? [1, 0.38, 0.44] : [1, 0.86, 0.62]; let it = 0.5 + 1.5 * hsh(k * 6.7 + 4);
      if (k % 5 > 2) it = 0; pc.set([c[0] * it * 0.55, c[1] * it * 0.55, c[2] * it * 0.55, 0], k * 4); pd.set([1.1 + 1.6 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    } else {
      pp.set([(hsh(k * 1.13) - 0.5) * 40, 0.4 + hsh(k * 2.31 + 1) * 8, (hsh(k * 3.57 + 2) - 0.5) * 36], k * 3);
      pc.set([0.9, 0.74, 0.55, 1], k * 4); pd.set([0.016 + 0.022 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3)); pg.setAttribute("aCol", new THREE.BufferAttribute(pc, 4)); pg.setAttribute("aDat", new THREE.BufferAttribute(pd, 2));
  const UP = { uPx: { value: 1 }, uFar: { value: 1 } };
  const pts = new THREE.Points(pg, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uT: U.uT, uCoc: U.uCoc, uPx: UP.uPx, uFar: UP.uFar, uGlow: U.uGlow },
    vertexShader: `precision highp float; in vec3 position; in vec4 aCol; in vec2 aDat;
uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix; uniform float uT, uPx, uFar; uniform vec4 uCoc; uniform vec4 uGlow;
out vec4 vC; out float vS;
void main() {
  vec3 w = position; float s = aDat.y, dust = aCol.a;
  w += dust * vec3(sin(uT * .21 + s * 40.), sin(uT * .17 + s * 71.) + .08 * uT * (s - .5), cos(uT * .19 + s * 23.)) * .6;
  if (dust > .5) w.y = .5 + mod(w.y, 8.);
  vec4 mv = viewMatrix * modelMatrix * vec4(w, 1.); float z = -mv.z;
  float blur = abs(uCoc.x * (1. / uCoc.y - 1. / max(z, .05))) * uCoc.z;            // in pixels
  float core = aDat.x * uPx / max(z, .1) * (dust > .5 ? 1. : .52);
  float size = clamp(core + 2. * blur * (dust > .5 ? 1. : 1.6), 1.6, 110.);
  vec3 c = aCol.rgb;
  if (dust > .5) {
    vec3 l = vec3(.060, .050, .040) * exp(-dot(w.xz, w.xz) / 700.);
    l += mix(vec3(1., .6, .2), vec3(1., .3, .42), step(0., w.x)) * .05 * uGlow.z * smoothstep(13., 3., length(w.xz));
    c = l * (.6 + .8 * s);
  } else c *= uFar * (.8 + .2 * sin(uT * (.6 + s) + s * 50.));
  vC = vec4(c * min(1., (core * core + 3.) / (size * size)) * (dust > .5 ? 12. : 1.), dust);
  vS = size;
  gl_Position = projectionMatrix * mv; gl_PointSize = size;
}`,
    fragmentShader: `precision highp float; in vec4 vC; in float vS; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p); if (r > 1.) discard;
  float a = smoothstep(1., 1. - 2.4 / vS - .25 * smoothstep(8., 40., vS), r) * (.85 + .15 * smoothstep(.5, .9, r));
  o = vec4(vC.rgb * a, 0.); }`,
  }));
  pts.frustumCulled = false; root.add(pts);

  // ----- every frame: where each wheel is and how far it has turned; which jewels are lit
  const jm = new THREE.Matrix4();
  function place(t) {
    turn(t);
    const R = spread(t);
    for (const key in sets) {
      const s = sets[key], M = s.mesh.instanceMatrix.array;
      for (let i = 0; i < s.ids.length; i++) { const k = s.ids[i], g = gears[k], c = Math.cos(ang[k]), sn = Math.sin(ang[k]), o = i * 16;
        M[o] = c; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = 1; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = pu[k]; M[o + 13] = 0; M[o + 14] = -g.v; M[o + 15] = 1; }
      s.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const J of jewels) {
      for (let i = 0; i < J.n; i++) {
        const last = i === J.ids.length, k = last ? -1 : J.ids[i], g = last ? null : gears[k];
        const u = last ? 0 : pu[k], v = last ? VB : g.v, sc = last ? 0.24 : g.main ? 0.24 : Math.min(0.22, Math.max(0.115, 0.23 * g.r)), y = last ? YB + 0.20 : YG + (g.main ? TM : TG);
        jm.makeScale(sc, sc, sc); jm.setPosition(u, y, -v);
        if (last && J !== jewels[1]) jm.makeScale(0, 0, 0);          // the balance has one jewel: a ruby
        J.dome.setMatrixAt(i, jm); J.ring.setMatrixAt(i, jm);
        const d = Math.hypot(u, v - VP), w = Math.min(1, Math.max(0, (R - d) / 2.2));
        J.glow.array[i] = w * w * (3 - 2 * w) * (last ? 1.5 : g.main ? 1.3 : 1);
      }
      J.dome.instanceMatrix.needsUpdate = true; J.ring.instanceMatrix.needsUpdate = true; J.glow.needsUpdate = true;
    }
    bal.rotation.y = balance(t); U.uBal.value = bal.rotation.y;
  }

  // ----- the eye's way: at each moment what it looks at, how much must fit (half width, half height), from where, and how open the lens is
  const zMid = -(V_TOP + V_TIP) / 2, EL1 = 1.16, hhEnd = (V_TOP - V_TIP) / 2 * Math.sin(EL1) + 0.7;
  const GU = -RM - SLIDE, ZP = -VP;
  const KEYS = [
    // t, x, y, z, half width, half height, from the side, from above, lens, whether the whole width must be seen
    [0.0, GU - 0.2, 0.25, ZP, 2.3, 1.45, -0.50, 0.66, 0.24, 0],
    [3.4, GU + 0.3, 0.25, ZP, 2.1, 1.35, -0.34, 0.70, 0.24, 0],
    [5.4, 0, 0.25, ZP - 0.2, 3.6, 2.2, 0.0, 0.70, 0.26, 0],
    [7.4, -GU - 0.3, 0.25, ZP, 2.1, 1.35, 0.30, 0.70, 0.24, 0],
    [9.6, -GU + 0.1, 0.25, ZP, 2.3, 1.45, 0.36, 0.66, 0.24, 0],
    [T_L, 0, 0.25, ZP, 4.6, 2.7, 0.10, 0.84, 0.22, 0.5],
    [T_J + 0.2, 0, 0.25, ZP, 2.4, 1.5, 0.20, 0.62, 0.30, 0],
    [T_J + 2.4, 0, 0.25, ZP, 2.3, 1.4, 0.30, 0.78, 0.26, 0],
    [T_GLOW + 0.3, 0, 0.3, ZP + 1.2, 4.4, 3.4, 0.16, 0.80, 0.24, 0.5],
    [T_GLOW + 3.0, 0, 0.2, mix(ZP, zMid, 0.6), 7.6, 5.8, 0.08, 0.98, 0.18, 0.8],
    [T_GLOW + 7.4, 0, 0, zMid + 0.35, HEART_HW * 1.13, hhEnd + 1.0, 0.0, EL1, 0.13, 1],
  ];
  function eye(t) {
    const n = KEYS.length, NC = KEYS[0].length; if (t <= KEYS[0][0]) return KEYS[0]; if (t >= KEYS[n - 1][0]) return KEYS[n - 1];
    let k = 0; while (KEYS[k + 1][0] < t) k++;
    const a = KEYS[Math.max(0, k - 1)], b = KEYS[k], c = KEYS[k + 1], d = KEYS[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]);
      // a smooth way through, that never goes past the next point and back
      let m1 = (C - A) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D - B) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C - B; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, last = KEYS[KEYS.length - 1]; let e = eye(t);
    // drawn back so far that the whole bead is seen, the eye comes nearer and looks from above: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D1 = Math.max(last[4] / tanH, last[5] / tanV), Dw = Math.min(D1, HEART_HW * 1.13 / (KQ * 0.70));
    const slim = mix(mix(0.56, 1, sm((asp - 0.6) / 0.7)), 1, e[9]);
    const D = mix(Math.max(e[4] * slim / tanH, e[5] / tanV), Dw, wide);
    const cx = mix(e[1], last[1], wide), cy = mix(e[2], last[2], wide), cz = mix(e[3], last[3], wide);
    const az = mix(e[6], 0, wide) + 0.010 * Math.sin(t * 0.31), el = mix(e[7], last[7], wide) + 0.008 * Math.sin(t * 0.23);
    const px = cx + D * Math.sin(az) * Math.cos(el), py = Math.max(0.6, cy + D * Math.sin(el)), pz = cz + D * Math.cos(az) * Math.cos(el);
    return { pos: [px, py, pz], tgt: [cx, cy, cz], focus: Math.hypot(px - cx, py - cy, pz - cz), ap: mix(e[8], last[8], wide), wide, exp: mix(mix(0.68, 0.90, sm((t - T_J) / 6)), 1.2, wide), bloom: 0.22, ext: mix(Math.max(e[4] * slim, e[5]), Math.max(last[4], last[5]), wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, L = look(t, c.asp, st.vh, 1 / st.rn);
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const amount = sm((t - T_GLOW) / 3.2);
    place(t);
    for (const J of jewels) J.dome.material.emissiveIntensity = 3.2 * (1 + 0.6 * beat);
    letters.forEach(m => { const w = Math.min(1, Math.max(0, (spread(t) - 4.6) / 3)); m.emissiveIntensity = 0.13 * w * w * (3 - 2 * w) * (1 + 0.6 * beat); });
    U.uGlow.value.set(spread(t), beat, amount, 0);
    UP.uFar.value = 1 - 0.4 * amount; UP.uPx.value = c.pxq / KQ;
    lamp.intensity = Math.exp(-Math.pow((t - T_J - 0.1) / 0.5, 2)) * 1.0 + (1.6 + 1.0 * beat) * amount;
    hemi.intensity = 0.7 * (1 - 0.6 * amount);
    key.intensity = 1.7 * (1 - 0.62 * amount); scene.environmentIntensity = 0.88 * (1 - 0.45 * amount);
    // the lamp that gives the shadows is aimed at what the eye looks at, and its shadows are as fine as the view needs
    const S = Math.min(26, Math.max(6, L.ext * 1.9 + 3)), tx = L.tgt[0], tz = L.tgt[2], cam = key.shadow.camera;
    key.target.position.set(tx, 0, tz); key.position.set(tx + KD[0] * 60, KD[1] * 60, tz + KD[2] * 60);
    cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 170; cam.updateProjectionMatrix();
    UPOOL.value.set(RM + off(t), -VP, 2.3 + 11.5 * sm((t - T_J - 0.3) / 5.6), 0.07);
    key.shadow.radius = Math.min(4.5, Math.max(1.2, 0.03 / (2 * S / 2048)));
    L.exp *= Math.min(1, t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, depthCoc: true, edge: [1, 0.80, 0.66], last: null, T: { T_S, T_L, T_C, T_J, T_GLOW, T_BEAT }, count: NG, gears };
}

// ---------- the magnets: a scene in three dimensions on the stage
// Iron filings lie scattered on a dark sheet. Two magnets, each one half of a heart, a gold half and a rose half, glide over it far from each other:
// the filings near each turn to it and stand up along its rim, and lie as it left them where it has passed. The two come within reach, and the last of the way
// they are pulled: they snap together and are one heart. Then all the filings draw in round them, line after line, each line a heart; an M and an S on the two halves.
function makeMagnets(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  let seed = 20261220;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.732;

  // ----- the plan, as on paper: u to the right, v up the page. In the room the page lies flat: v is away from the eye (the room's z is -v)
  const HK = 0.62, SZ = 1.12, HY0 = -1.5, VC = 0.5;
  const heartAt = (th, k) => { const s = Math.sin(th), u = 16 * s * s * s * HK, v = ((13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) * HK - HY0) * SZ; return [u * k, VC + (v - VC) * k]; };
  const heartPoly = (k, n) => { const o = []; for (let i = 0; i < n; i++) o.push(heartAt(i / n * 2 * Math.PI, k)); return o; };
  const V_TOP = heartAt(1.0, 1)[1] + 0.3, V_TIP = heartAt(Math.PI, 1)[1], HEART_HW = 16 * HK;
  const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const distPoly = (p, poly) => { let d = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j], ex = b[0] - a[0], ey = b[1] - a[1], l = ex * ex + ey * ey, u = l ? Math.min(1, Math.max(0, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / l)) : 0; d = Math.min(d, Math.hypot(p[0] - a[0] - ex * u, p[1] - a[1] - ey * u)); } return d; };

  // ----- the two magnets: together they are a small heart at the middle of the plan; each is one half of it
  const KM = 0.25, MHEART = heartPoly(KM, 220).map(p => [p[0], p[1] - VC]), POLE = [1.06, 0.40], TMAG = 0.5;
  // ----- the moments of the story
  const T_A = 10.3, T_K = 12.4, T_J = 12.6, T_GLOW = 16.9, T_BEAT = 26.05, G0 = 9.0, G1 = 5.4, G2 = 1.3, GA = 2 * (G1 - G2) / (T_K - T_A) * (T_J - T_K) / G2;
  // how far each still is from its place: a slow glide while it is alone; then, in sight of the other, faster and faster; the last of the way it is pulled
  const gap = t => { if (t <= 0) return G0; if (t <= T_A) return G0 - (G0 - G1) * (1 - Math.pow(1 - t / T_A, 1.4)); if (t <= T_K) { const x = (t - T_A) / (T_K - T_A); return G1 - (G1 - G2) * x * x; } if (t < T_J) { const y = (t - T_K) / (T_J - T_K); return G2 * (1 - (GA * y + (1 - GA) * y * y)); } return 0; };
  const wob = t => 1 - sm((t - 8.4) / 2.8);
  const yawOf = (t, side) => (side ? -0.22 * Math.sin(0.47 * t + 2.1) : 0.25 * Math.sin(0.55 * t + 0.6)) * wob(t);
  const dvOf = (t, side) => (side ? 0.30 * Math.sin(0.33 * t + 4.0) : 0.34 * Math.sin(0.29 * t + 1.2)) * wob(t);
  const front = t => -0.5 + 16 * (1 - Math.pow(1 - Math.min(1, Math.max(0, (t - T_J - 0.3) / 7.2)), 1.6));   // how far out the filings have been drawn into their lines

  // ----- the filings: where each lies at first, and its place in the heart
  const K0 = 0.33, NRING = 15, DKR = (1 - K0) / (NRING - 1), DENS = 31;
  const dest = [];                                                // u, v, heading, how far from the middle, side, whether it stands at the magnets' rim
  for (let r = 0; r < NRING; r++) {
    const k = K0 + r * DKR, P = heartPoly(k, 500), n = P.length, rim = r === NRING - 1; let len = 0; const L = [0];
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); L.push(len); }
    const cnt = Math.round(len * DENS * (rim ? 2.1 : 1)); let j = 0;
    for (let c = 0; c < cnt; c++) {
      const s = (c + rnd()) / cnt * len; while (L[j + 1] < s) j++;
      const a = P[j], b = P[(j + 1) % n], f = (s - L[j]) / (L[j + 1] - L[j]), tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty), off = gauss() * (rim ? 0.11 : 0.075);
      const u = mix(a[0], b[0], f) - ty / tl * off, v = mix(a[1], b[1], f) + tx / tl * off;
      dest.push([u, v, rnd() < 0.07 ? rnd() * Math.PI : Math.atan2(ty, tx) + gauss() * 0.16, Math.hypot(u, v - VC), u < 0 ? 0 : 1, 0]);
    }
  }
  { const n = MHEART.length;
    for (let c = 0; c < 1100; c++) { const i = Math.floor(rnd() * n), a = MHEART[i], b = MHEART[(i + 1) % n], f = rnd(), tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty), off = 0.02 + 0.2 * rnd() * rnd();
      const u = mix(a[0], b[0], f) + ty / tl * off, v = VC + mix(a[1], b[1], f) - tx / tl * off;
      dest.push([u, v, Math.atan2(-tx, ty) + gauss() * 0.2, Math.hypot(u, v - VC), u < 0 ? 0 : 1, 1]); } }
  const NF = dest.length, home = [];
  while (home.length < NF) { const r = Math.sqrt(rnd()), a = rnd() * 6.2832, x = Math.min(1, Math.max(0, (r - 0.72) / 0.28)); if (rnd() < x * x * (3 - 2 * x) * 0.9) continue; home.push([15.5 * r * Math.cos(a), VC + 12.6 * r * Math.sin(a)]); }
  // each goes to a place near where it lies: both lots are put in order round the middle, slice by slice, and within a slice from the middle outward
  const aH = new Float32Array(NF * 4), aD = new Float32Array(NF * 4), aS = new Float32Array(NF * 4);
  { const ang = p => Math.atan2(p[1] - VC, p[0]), rad = p => Math.hypot(p[0], p[1] - VC), SL = 48;
    const hi = home.map((p, i) => i).sort((a, b) => ang(home[a]) - ang(home[b])), di = dest.map((p, i) => i).sort((a, b) => ang(dest[a]) - ang(dest[b]));
    for (let s = 0; s < NF; s += SL) { const hs = hi.slice(s, s + SL).sort((a, b) => rad(home[a]) - rad(home[b])), ds = di.slice(s, s + SL).sort((a, b) => rad(dest[a]) - rad(dest[b]));
      for (let i = 0; i < hs.length; i++) { const k = s + i, h = home[hs[i]], d = dest[ds[i]], big = rnd();
        aH.set([h[0], h[1], rnd() * Math.PI, rnd()], k * 4); aD.set([d[0], d[1], d[2], d[3]], k * 4);
        aS.set([0.07 + 0.12 * big * big + 0.03 * rnd(), 0.013 + 0.010 * rnd(), rnd(), d[4] + 2 * d[5]], k * 4); } } }

  // ----- what things are made of
  const GOLD = [1.0, 0.76, 0.33], ROSE = [1.0, 0.57, 0.50];
  const tint = side => side ? [1.0, 0.20, 0.34] : [1.0, 0.52, 0.14];
  const col = c => new THREE.Color().setRGB(c[0], c[1], c[2]);
  const UPOOL = { value: new THREE.Vector4(0, 0, 10, 0.05) };       // the light falls in two pools, one on each magnet: how far each is from the middle, how far away, how wide, and how dark it is outside
  const POOL = "uniform vec4 uPool;\nfloat poolAt(vec3 w) { float d = length(vec2(abs(w.x) - uPool.x, w.z - uPool.y)); return mix(uPool.w, 1., smoothstep(uPool.z * 1.25, uPool.z * .72, d)); }\n";
  const pooled = f => f.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );", "getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= poolAt(vWp);"));
  const U = { uT: stage.U.uT, uCoc: stage.U.uCoc, uGlow: { value: new THREE.Vector4(-1, 0, 0, 0) }, uMag: { value: new THREE.Vector4() }, uYaw: { value: new THREE.Vector4() }, uForm: { value: new THREE.Vector4() }, uWave: { value: new THREE.Vector4() }, uPxw: { value: 1 }, tSd: { value: null } };
  // a brushed face spreads the light across its fine grooves, which run round the middle of the heart the two halves make
  const ANISO = `{ vec3 nW = inverseTransformDirection(normal, viewMatrix); float up = smoothstep(.90, .985, nW.y); vec2 ad = vWp.xz - vCen; float rl = length(ad); ad = rl > 1e-4 ? ad / rl : vec2(1., 0.); float as = .80 * smoothstep(.03, .14, rl);
  vec3 tV = (viewMatrix * vec4(ad.x, 0., ad.y, 0.)).xyz; tV = normalize(tV - normal * dot(tV, normal));
  material.anisotropy = as * up; material.alphaT = mix(pow2(material.roughness), 1., pow2(material.anisotropy));
  material.anisotropyT = tV; material.anisotropyB = normalize(cross(normal, tV)); }`;
  let nKey = 0;
  // o: grooves, filings (each is placed and turned by the shader), fhead and frag (more changes)
  function hook(m, o) {
    const key = "mg" + (nKey++);
    m.onBeforeCompile = sh => {
      for (const k of ["uGlow", "uMag", "uYaw", "uForm", "uWave", "uPxw", "tSd"]) sh.uniforms[k] = U[k]; sh.uniforms.uPool = UPOOL;
      let v = sh.vertexShader;
      if (o.filings) v = v.replace("#include <beginnormal_vertex>", FIL_V).replace("#include <begin_vertex>", "vec3 transformed = fPos;\n  vWp = fPos; vCen = vec2(0.);");
      else v = v.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vCen = modelMatrix[3].xz;");
      sh.vertexShader = "varying vec3 vWp;\nvarying vec2 vCen;\n" + (o.filings ? FIL_H : "") + v;
      let f = pooled(sh.fragmentShader).replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  { float pk = poolAt(vWp); reflectedLight.indirectSpecular *= pk; reflectedLight.indirectDiffuse *= pk; }");
      if (o.grooves) f = f.replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n" + ANISO);
      if (o.filings) f = f.replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb = vCol;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += vCol * vAux.y;")
        .replace("#include <opaque_fragment>", "outgoingLight *= vAux.x;\n  #include <opaque_fragment>");
      if (o.frag) f = o.frag(f);
      sh.fragmentShader = "varying vec3 vWp;\nvarying vec2 vCen;\nuniform vec4 uGlow;\n" + (o.filings ? "varying vec3 vCol;\nvarying vec2 vAux;\n" : "") + POOL + (o.fhead || "") + f;
    };
    m.customProgramCacheKey = () => key;
    return m;
  }
  const HSD = 3.5;                                                  // half the side of the square the small heart's nearness is kept for
  const FIL_H = `attribute vec4 aHome;
attribute vec4 aDest;
attribute vec4 aShape;
uniform vec4 uMag, uYaw, uForm, uWave, uGlow; uniform float uPxw; uniform sampler2D tSd;
varying vec3 vCol; varying vec2 vAux;
// how far a point is from the small heart's outline (less than nothing inside), the point given from the heart's own middle
float heartSd(vec2 l) { vec2 q = clamp(l, -${HSD.toFixed(1)}, ${HSD.toFixed(1)}); return texture2D(tSd, q / ${(2 * HSD).toFixed(1)} + .5).r + length(l - q); }
vec2 turn2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
`;
  const FIL_V = `
  vec2 fh = aHome.xy, mA = uMag.xy, mB = uMag.zw, pole = vec2(${POLE[0]}, ${POLE[1]});
  float rn = aShape.z, isFur = step(1.5, aShape.w), side = aShape.w - 2. * isFur;
  // each magnet as this filing knows it: where it is, or, once it has passed, where it was as it left
  vec2 rA = vec2(min(mA.x, fh.x + 1.2), mA.y) + vec2(-pole.x, pole.y), rB = vec2(max(mB.x, fh.x - 1.2), mB.y) + pole;
  vec2 da = fh - rA, db = fh - rB; float qa = dot(da, da) + .2, qb = dot(db, db) + .2;
  vec2 F = da / (qa * sqrt(qa)) - db / (qb * sqrt(qb)); float fs = length(F), fw = smoothstep(0., 1., (log(fs + 1e-6) + 3.5) / 2.0);
  float own = aHome.z; vec2 o2 = mix(vec2(cos(2. * own), sin(2. * own)), fs > 1e-6 ? vec2(F.x * F.x - F.y * F.y, 2. * F.x * F.y) / (fs * fs) : vec2(1., 0.), fw);
  // drawn a little toward each; and those close to a magnet are pulled to its rim and stand there
  vec2 p = fh - da / sqrt(qa) * .3 * smoothstep(.03, .4, 1. / qa) - db / sqrt(qb) * .3 * smoothstep(.03, .4, 1. / qb);
  vec2 la = turn2(p - mA, -uYaw.x), lb = turn2(p - mB, -uYaw.y);
  float sa = max(heartSd(la), la.x), sb = max(heartSd(lb), -lb.x), sd = min(sa, sb);
  vec2 cd = p - (sa < sb ? mA + turn2(vec2(-pole.x, pole.y), uYaw.x) : mB + turn2(pole, uYaw.y)); float cl = length(cd); cd = cl > 1e-4 ? cd / cl : vec2(1., 0.);
  float cap = clamp(sd / 1.4, 0., 1.), sd2 = sd > 0. ? sd * mix(.2, 1., cap * cap) : sd;
  p -= cd * (sd - sd2);
  float fur = smoothstep(-.04, .03, sd2) * (1. - smoothstep(.06, .5, sd2));
  o2 = mix(o2, vec2(cd.x * cd.x - cd.y * cd.y, 2. * cd.x * cd.y), fur);
  // then its place in the heart, as the lines form from the middle outward
  float fq = clamp((uForm.x - aDest.w - 1.2 * rn) / 3., 0., 1.), fe = fq * fq * (3. - 2. * fq), hop = sin(3.14159 * fq);
  vec2 dv = aDest.xy - p; p += dv * fe + vec2(-dv.y, dv.x) * .18 * hop * (rn - .5);
  o2 = mix(o2, vec2(cos(2. * aDest.z), sin(2. * aDest.z)), fe);
  float pitch = mix(fur * (.7 + .55 * rn), isFur * (.65 + .55 * rn) + .09 * rn, fe) + hop * .7 * (rn - .3);
  // a wave runs out from the middle as the two snap together, and one with each beat: the filings it passes stand up
  float dc = length(p - vec2(0., ${VC}));
  float w1 = uWave.y * exp(-pow((dc - uWave.x) / 1.1, 2.)), w2 = uWave.w * exp(-pow((dc - uWave.z) / 1.5, 2.));
  pitch = clamp(pitch + (w1 * .8 + w2 * .6) * (.4 + rn), -.3, 1.45);
  float th = .5 * atan(o2.y, o2.x); vec2 hd = vec2(cos(th), sin(th)); if (dot(hd, isFur * fe > .5 ? aDest.xy - vec2(0., ${VC}) : cd) < 0.) hd = -hd;
  float cp = cos(pitch), sp = sin(pitch);
  vec3 ax = vec3(cp * hd.x, sp, -cp * hd.y), sx = vec3(hd.y, 0., hd.x), ay = cross(sx, ax);
  float rl = aHome.w * 6.2832, cr = cos(rl), sr = sin(rl);
  vec3 e1 = ay * cr + sx * sr, e2 = sx * cr - ay * sr;
  float hl = aShape.x, tk = aShape.y;
  vec3 ctr = vec3(p.x, tk + abs(sp) * hl + w1 * .10 + hop * .06, -p.y);
  // never thinner than a pixel and a bit, and dimmer by as much as it was made wider
  float zv = -(viewMatrix * vec4(ctr, 1.)).z, fat = max(1., 1.15 * zv / (2. * tk * uPxw));
  vec3 sc3 = vec3(hl, tk * fat, tk * .6 * fat);
  vec3 fPos = ctr + ax * position.x * sc3.x + e1 * position.y * sc3.y + e2 * position.z * sc3.z;
  vec3 nl = normal / sc3; vec3 objectNormal = normalize(ax * nl.x + e1 * nl.y + e2 * nl.z);
  vCol = mix(vec3(.60, .62, .68), side > .5 ? vec3(${ROSE.join(", ")}) : vec3(${GOLD.join(", ")}), fe * .94);
  vAux = vec2(pow(1. / fat, .7), fe * (.05 + uGlow.z * (.14 + .22 * uGlow.y + .5 * w2)));
`;

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const v2 = pts => pts.map(p => new THREE.Vector2(p[0], p[1]));
  const shapeOf = pts => new THREE.Shape(v2(pts));
  // a flat piece cut from sheet: the outline on paper, how thick, how wide the chamfer along its edges, how high it lies
  function cut(shape, thick, bev, y0) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, y0 + bev, 0);
    return g;
  }

  // ----- the sheet the filings lie on
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), hook(new THREE.MeshStandardMaterial({ color: col([0.011, 0.010, 0.012]), metalness: 0, roughness: 0.58 }), {
    fhead: "float bh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }\n",
    frag: f => f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  { float gr = bn(vWp.xz * 9.) * .6 + bn(vWp.xz * 23.) * .4, fw = fwidth(vWp.x); roughnessFactor = clamp(roughnessFactor + (gr - .5) * .14 * (1. - smoothstep(.02, .09, fw)), .2, 1.); diffuseColor.rgb *= .88 + .24 * bn(vWp.xz * 1.3); }") }));
  sheet.rotation.x = -Math.PI / 2; sheet.receiveShadow = true; sheet.frustumCulled = false; root.add(sheet);

  // ----- the filings: one small sliver of steel, shown many times; the shader lays each where it belongs
  { const P = [], Nn = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const tri = [[sx, 0, 0], [0, sy, 0], [0, 0, sz]]; if (sx * sy * sz < 0) tri.reverse(); for (const q of tri) { P.push(q[0], q[1], q[2]); Nn.push(sx, sy, sz); } }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(Nn), 3));
    g.setAttribute("aHome", new THREE.InstancedBufferAttribute(aH, 4)); g.setAttribute("aDest", new THREE.InstancedBufferAttribute(aD, 4)); g.setAttribute("aShape", new THREE.InstancedBufferAttribute(aS, 4));
    g.instanceCount = NF;
    const m = new THREE.Mesh(g, hook(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.72, roughness: 0.34 }), { filings: true }));
    m.receiveShadow = true; m.frustumCulled = false; root.add(m);
  }
  // how near any point is to the small heart's outline, kept as a picture the filings' shader reads
  { const SN = 128, h = new Uint16Array(SN * SN * 4);
    for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) { const p = [((i + 0.5) / SN * 2 - 1) * HSD, ((j + 0.5) / SN * 2 - 1) * HSD], d = distPoly(p, MHEART) * (inside(p, MHEART) ? -1 : 1), o = (j * SN + i) * 4; h[o] = THREE.DataUtils.toHalfFloat(d); h[o + 3] = THREE.DataUtils.toHalfFloat(1); }
    const t = new THREE.DataTexture(h, SN, SN, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.tSd.value = t; }

  // ----- the two magnets, and the letter on each
  const through = (pts, per) => {
    const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out;
  };
  const mags = [], letters = [];
  { const LS = 0.41, LU = 1.20, LV = 0.03, MW = 3.3 * LS, MHh = 4.2 * LS, w = 0.6 * LS;
    const M = [[0, 0], [0, MHh], [w * 1.15, MHh], [MW / 2, MHh * 0.42], [MW - w * 1.15, MHh], [MW, MHh], [MW, 0], [MW - w, 0], [MW - w, MHh * 0.68], [MW / 2, MHh * 0.13], [w, MHh * 0.68], [w, 0]].map(p => [-LU - MW / 2 + p[0], LV + p[1]]);
    const sc = through([[1.45, 1.42], [0.98, 2.08], [0, 2.3], [-0.98, 2.04], [-1.45, 1.28], [-1.05, 0.44], [0, 0], [1.05, -0.44], [1.45, -1.28], [0.98, -2.04], [0, -2.3], [-0.98, -2.08], [-1.45, -1.42]].map(p => [LU + p[0] * 1.06 * LS, LV + MHh / 2 + p[1] * 0.913 * LS]), 10);
    const sl = [], sr = [];
    for (let i = 0; i < sc.length; i++) { const a = sc[Math.max(0, i - 1)], b = sc[Math.min(sc.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 0.34 * LS, ny = dx / l * 0.34 * LS; sl.push([sc[i][0] + nx, sc[i][1] + ny]); sr.push([sc[i][0] - nx, sc[i][1] - ny]); }
    const n = MHEART.length, GAP = 0.012;
    for (let side = 0; side < 2; side++) {
      // one half of the small heart: the points on its side of the middle line, closed along that line
      const half = []; for (let i = 0; i <= n / 2; i++) { const p = MHEART[(side ? i : i + n / 2) % n]; half.push([side ? Math.max(GAP, p[0]) : Math.min(-GAP, p[0]), p[1]]); }
      const grp = new THREE.Group(); root.add(grp);
      const body = new THREE.Mesh(cut(shapeOf(half), TMAG, 0.06, 0.004), hook(new THREE.MeshPhysicalMaterial({ color: col(side ? ROSE : GOLD), metalness: 1, roughness: side ? 0.36 : 0.31, anisotropy: 0.5, envMapIntensity: side ? 0.8 : 1 }), { grooves: true }));
      const lm = hook(new THREE.MeshStandardMaterial({ color: col(side ? ROSE : GOLD), metalness: 1, roughness: 0.16, emissive: col(tint(side)), emissiveIntensity: 0 }), {});
      const letter = new THREE.Mesh(cut(shapeOf(side ? sl.concat(sr.reverse()) : M), 0.075, 0.025, 0.004 + TMAG - 0.012), lm);
      for (const m of [body, letter]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; grp.add(m); }
      mags.push(grp); letters.push(lm);
    }
  }

  // ----- the room as polished things show it: a wide warm lamp overhead, lit walls, a strip of light at each side, a few small bright lamps
  { const env = new THREE.Scene();
    const pan = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(44, 26, 44), new THREE.MeshBasicMaterial({ color: col([0.014, 0.011, 0.010]), side: THREE.BackSide })));
    pan(20, 13, -2, 9, -6, Math.PI / 2, 0, [1.0, 0.86, 0.68]);
    pan(34, 8, 0, 3, -21, 0, 0, [0.16, 0.12, 0.09]);
    pan(20, 9, 0, 5, 21, 0, Math.PI, [0.42, 0.36, 0.30]);
    pan(9, 13, -21, 4, -3, 0, Math.PI / 2, [1.7, 1.32, 0.90]);
    pan(9, 13, 21, 4, 3, 0, -Math.PI / 2, [1.5, 1.2, 0.98]);
    pan(1.3, 1.3, 7, 12, 6, Math.PI / 2, 0, [46, 40, 30]); pan(1.0, 1.0, -8, 12, 4, Math.PI / 2, 0, [36, 31, 26]); pan(0.9, 0.9, 2, 12, 9, Math.PI / 2, 0, [30, 27, 24]);
    const pm = new THREE.PMREMGenerator(stage.renderer); scene.environment = pm.fromScene(env, 0.02).texture; pm.dispose(); stage.renderer.setRenderTarget(null);
  }
  // ----- the lamps: one overhead and to the side gives the shadows; soft light from all round; a small one where the two meet
  const key = new THREE.DirectionalLight(col([1, 0.90, 0.76]), 1.8), KD = [-0.42, 0.80, -0.50];
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.008;
  root.add(key); root.add(key.target);
  const hemi = new THREE.HemisphereLight(col([1, 0.92, 0.82]), col([0.5, 0.40, 0.32]), 0.7); root.add(hemi);
  const lamp = new THREE.PointLight(col([1, 0.62, 0.40]), 0, 26, 2); lamp.position.set(0, 2.2, -VC - 0.3); root.add(lamp);

  // ----- the dark of the room
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o;
void main() { vec3 d = normalize(vP); float up = abs(d.y);
  vec3 c = mix(vec3(.0085, .0055, .0055), vec3(.0020, .0015, .0022), smoothstep(0., .5, up));
  c += vec3(.012, .0075, .0055) * exp(-up * up / .02);
  o = vec4(c, 1.); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ----- points of light: far lamps out of focus, and dust in the air
  const NP = 130 + 220, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), pd = new Float32Array(NP * 2);
  for (let k = 0; k < NP; k++) {
    if (k < 130) {
      const a = hsh(k * 1.31) * 6.283, rr = 120 + hsh(k * 3.91 + 2) * 130;
      pp.set([Math.cos(a) * rr, 4 + Math.pow(hsh(k * 2.77 + 1), 1.7) * 90, Math.sin(a) * rr], k * 3);
      const w = hsh(k * 5.1 + 3); const c = w < 0.5 ? [1, 0.60, 0.24] : w < 0.8 ? [1, 0.38, 0.44] : [1, 0.86, 0.62]; let it = 0.5 + 1.5 * hsh(k * 6.7 + 4);
      if (k % 5 > 2) it = 0; pc.set([c[0] * it * 0.55, c[1] * it * 0.55, c[2] * it * 0.55, 0], k * 4); pd.set([1.1 + 1.6 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    } else {
      pp.set([(hsh(k * 1.13) - 0.5) * 40, 0.4 + hsh(k * 2.31 + 1) * 8, (hsh(k * 3.57 + 2) - 0.5) * 36], k * 3);
      pc.set([0.9, 0.74, 0.55, 1], k * 4); pd.set([0.016 + 0.022 * hsh(k * 8.3), hsh(k * 9.9)], k * 2);
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3)); pg.setAttribute("aCol", new THREE.BufferAttribute(pc, 4)); pg.setAttribute("aDat", new THREE.BufferAttribute(pd, 2));
  const UP = { uPx: { value: 1 }, uFar: { value: 1 } };
  const pts = new THREE.Points(pg, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uT: U.uT, uCoc: U.uCoc, uPx: UP.uPx, uFar: UP.uFar, uGlow: U.uGlow },
    vertexShader: `precision highp float; in vec3 position; in vec4 aCol; in vec2 aDat;
uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix; uniform float uT, uPx, uFar; uniform vec4 uCoc; uniform vec4 uGlow;
out vec4 vC; out float vS;
void main() {
  vec3 w = position; float s = aDat.y, dust = aCol.a;
  w += dust * vec3(sin(uT * .21 + s * 40.), sin(uT * .17 + s * 71.) + .08 * uT * (s - .5), cos(uT * .19 + s * 23.)) * .6;
  if (dust > .5) w.y = .5 + mod(w.y, 8.);
  vec4 mv = viewMatrix * modelMatrix * vec4(w, 1.); float z = -mv.z;
  float blur = abs(uCoc.x * (1. / uCoc.y - 1. / max(z, .05))) * uCoc.z;            // in pixels
  float core = aDat.x * uPx / max(z, .1) * (dust > .5 ? 1. : .52);
  float size = clamp(core + 2. * blur * (dust > .5 ? 1. : 1.6), 1.6, 110.);
  vec3 c = aCol.rgb;
  if (dust > .5) {
    vec3 l = vec3(.060, .050, .040) * exp(-dot(w.xz, w.xz) / 700.);
    l += mix(vec3(1., .6, .2), vec3(1., .3, .42), step(0., w.x)) * .05 * uGlow.z * smoothstep(13., 3., length(w.xz));
    c = l * (.6 + .8 * s);
  } else c *= uFar * (.8 + .2 * sin(uT * (.6 + s) + s * 50.));
  vC = vec4(c * min(1., (core * core + 3.) / (size * size)) * (dust > .5 ? 12. : 1.), dust);
  vS = size;
  gl_Position = projectionMatrix * mv; gl_PointSize = size;
}`,
    fragmentShader: `precision highp float; in vec4 vC; in float vS; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p); if (r > 1.) discard;
  float a = smoothstep(1., 1. - 2.4 / vS - .25 * smoothstep(8., 40., vS), r) * (.85 + .15 * smoothstep(.5, .9, r));
  o = vec4(vC.rgb * a, 0.); }`,
  }));
  pts.frustumCulled = false; root.add(pts);

  // ----- the eye's way: at each moment what it looks at, how much must fit (half width, half height), from where, and how open the lens is
  const zMid = -(V_TOP + V_TIP) / 2, EL1 = 1.16, hhEnd = (V_TOP - V_TIP) / 2 * Math.sin(EL1) + 0.7, ZC = -VC - 0.2;
  const KEYS = [
    // t, which magnet it follows (-1 the gold, 1 the rose, 0 the middle), y, z, half width, half height, from the side, from above, lens, whether the whole width must be seen
    [0.0, -1, 0.3, ZC, 3.3, 2.1, -0.52, 0.50, 0.24, 0],
    [3.6, -1, 0.3, ZC, 3.0, 1.9, -0.30, 0.62, 0.24, 0],
    [5.5, 0, 0.3, ZC, 10.0, 3.6, 0.0, 1.02, 0.20, 1],
    [7.5, 1, 0.3, ZC, 3.0, 1.9, 0.30, 0.62, 0.24, 0],
    [9.6, 1, 0.3, ZC, 3.3, 2.1, 0.40, 0.52, 0.24, 0],
    [T_A + 0.5, 0, 0.3, ZC, 7.6, 3.3, 0.06, 0.90, 0.21, 1],
    [T_K - 0.1, 0, 0.3, ZC, 4.4, 2.6, 0.12, 0.74, 0.24, 1],
    [T_J + 0.5, 0, 0.3, ZC, 3.6, 2.5, 0.18, 0.58, 0.28, 0],
    [T_J + 2.4, 0, 0.3, ZC, 4.0, 3.0, 0.26, 0.74, 0.26, 0],
    [T_GLOW + 0.3, 0, 0.3, ZC + 0.6, 5.6, 4.3, 0.14, 0.82, 0.22, 0.5],
    [T_GLOW + 3.0, 0, 0.2, mix(ZC, zMid, 0.6), 8.0, 6.3, 0.06, 1.0, 0.17, 0.8],
    [T_GLOW + 7.4, 0, 0, zMid + 0.35, HEART_HW * 1.13, hhEnd + 1.0, 0.0, EL1, 0.13, 1],
  ];
  function eye(t) {
    const n = KEYS.length, NC = KEYS[0].length; if (t <= KEYS[0][0]) return KEYS[0]; if (t >= KEYS[n - 1][0]) return KEYS[n - 1];
    let k = 0; while (KEYS[k + 1][0] < t) k++;
    const a = KEYS[Math.max(0, k - 1)], b = KEYS[k], c = KEYS[k + 1], d = KEYS[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]);
      // a smooth way through, that never goes past the next point and back
      let m1 = (C - A) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D - B) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C - B; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    const tanV = KQ * vh, tanH = tanV * asp, last = KEYS[KEYS.length - 1]; let e = eye(t);
    // drawn back so far that the whole bead is seen, the eye comes nearer and looks from above: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D1 = Math.max(last[4] / tanH, last[5] / tanV), Dw = Math.min(D1, HEART_HW * 1.13 / (KQ * 0.70));
    const slim = mix(mix(0.56, 1, sm((asp - 0.6) / 0.7)), 1, e[9]);
    const D = mix(Math.max(e[4] * slim / tanH, e[5] / tanV), Dw, wide);
    const cx = mix(e[1] * (gap(t) + POLE[0]), 0, wide), cy = mix(e[2], last[2], wide), cz = mix(e[3], last[3], wide);
    const jolt = t > T_J ? 0.05 * Math.exp(-(t - T_J) / 0.16) * Math.cos(46 * (t - T_J)) * (1 - wide) : 0;
    const az = mix(e[6], 0, wide) + 0.010 * Math.sin(t * 0.31), el = mix(e[7], last[7], wide) + 0.008 * Math.sin(t * 0.23);
    const px = cx + D * Math.sin(az) * Math.cos(el), py = Math.max(0.6, cy + D * Math.sin(el)) + jolt, pz = cz + D * Math.cos(az) * Math.cos(el);
    return { pos: [px, py, pz], tgt: [cx, cy, cz], focus: Math.hypot(px - cx, py - cy, pz - cz), ap: mix(e[8], last[8], wide), wide, exp: mix(mix(0.72, 1.0, sm((t - T_J - 3) / 8)), 1.18, wide), bloom: 0.22, ext: mix(Math.max(e[4] * slim, e[5]), Math.max(last[4], last[5]), wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, L = look(t, c.asp, st.vh, 1 / st.rn), g = gap(t);
    const beatT = Math.max(0, t - T_BEAT), PER = 2 * Math.PI / 2.4, ph = (beatT % PER) / PER, on = sm((t - T_BEAT) / 1.2);
    const beat = on * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const amount = sm((t - T_GLOW) / 3.2), sn = t - T_J;
    for (let side = 0; side < 2; side++) { const m = mags[side], sg = side ? 1 : -1; m.position.set(sg * g, 0, -(VC + dvOf(t, side))); m.rotation.y = yawOf(t, side); }
    U.uMag.value.set(-g, VC + dvOf(t, 0), g, VC + dvOf(t, 1)); U.uYaw.value.set(yawOf(t, 0), yawOf(t, 1), 0, 0);
    U.uForm.value.set(front(t), 0, 0, 0);
    U.uWave.value.set(sn > 0 ? 0.6 + 9 * sn : -9, sn > 0 ? Math.exp(-sn / 0.55) : 0, 0.5 + ph * 15, on * Math.sin(Math.PI * Math.min(1, ph * 1.25)) * 0.8);
    U.uGlow.value.set(front(t), beat, amount, 0); U.uPxw.value = c.pxq / KQ;
    letters.forEach(m => { m.emissiveIntensity = (0.10 + 0.26 * amount) * sm((t - T_J - 1.2) / 3.5) * (1 + 0.5 * beat) * (1 - 0.5 * L.wide); });
    UP.uFar.value = 1 - 0.4 * amount; UP.uPx.value = c.pxq / KQ;
    lamp.intensity = Math.exp(-Math.pow((t - T_J - 0.08) / 0.4, 2)) * 2.2 + (1.2 + 0.9 * beat) * amount;
    hemi.intensity = 0.7 * (1 - 0.5 * amount);
    key.intensity = 1.8 * (1 - 0.2 * amount); scene.environmentIntensity = 0.9 * (1 - 0.15 * amount);
    // the lamp that gives the shadows is aimed at what the eye looks at, and its shadows are as fine as the view needs
    const S = Math.min(26, Math.max(6, L.ext * 1.9 + 3)), tx = L.tgt[0], tz = L.tgt[2], cam = key.shadow.camera;
    key.target.position.set(tx, 0, tz); key.position.set(tx + KD[0] * 60, KD[1] * 60, tz + KD[2] * 60);
    cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 170; cam.updateProjectionMatrix();
    UPOOL.value.set(g + POLE[0], -VC - POLE[1], 3.8 + 2.0 * sm((t - T_A) / (T_J - T_A)) + 11 * sm((t - T_J - 0.2) / 6.5), 0.05);
    key.shadow.radius = Math.min(4.5, Math.max(1.2, 0.03 / (2 * S / 2048)));
    L.exp *= Math.min(1, t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, depthCoc: true, edge: [1, 0.78, 0.68], last: null, T: { T_A, T_K, T_J, T_GLOW, T_BEAT }, count: NF, root };
}

// ---------- the fireworks: a scene in three dimensions on the stage
// Night over still water, a far shore with a few lamps. A gold rocket goes up alone on the left and opens, and fades; a rose one on the right, and fades.
// Then the two go up together, winding round each other, and open as one: a heart, gold on one side and rose on the other, and its sparks do not fall.
// Sparks write an M and an S in it, the sky fills with smaller bursts, and when it is quiet again the heart is still there, over the water that mirrors it.
function makeFireworks(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ----- the moments of the story
  const T_A0 = 1.5, T_A = 3.7, T_B0 = 5.0, T_B = 7.2, T_D0 = 9.6, T_J = 13.0, T_L0 = 15.3, T_L1 = 18.4, T_F0 = 19.3, T_F1 = 24.0, T_GLOW = 24.4, T_BEAT = 26.05, T_LOOP = 27.5;
  // ----- the heart, in the plane the fireworks are in (x to the right, y up, the water at y = 0)
  const HC = [0, 30, 0];
  const heartAt = th => { const s = Math.sin(th); return [16 * s * s * s, 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)]; };
  const fine = []; for (let i = 0; i <= 2400; i++) fine.push(heartAt(2 * Math.PI * i / 2400));
  const flen = [0]; for (let i = 1; i < fine.length; i++) flen.push(flen[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const evenly = (pts, len, n, closed) => { const out = []; let j = 0; for (let i = 0; i < n; i++) { const s = len[len.length - 1] * i / (closed ? n : n - 1); while (j < pts.length - 2 && len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j] || 1); out.push([mix(pts[j][0], pts[j + 1][0], f), mix(pts[j][1], pts[j + 1][1], f)]); } return out; };
  const along = (pts, n) => { const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return evenly(pts, len, n, false); };
  const OUT = evenly(fine, flen, 420, true);
  const inside = (x, y) => { let c = false; for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) { const a = OUT[i], b = OUT[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const far = (x, y) => { let d = 1e9; for (const p of OUT) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y)); return d; };
  const through = (pts, per) => {
    const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out;
  };

  // ----- the rockets' ways up: u from 0 at the water to 1 where it opens
  const wayA = u => [-13 + 1.5 * u + 0.3 * Math.sin(u * 9), 0.5 + 27.5 * (1 - (1 - u) * (1 - u)), 0];
  const wayB = u => [13 - 1.5 * u - 0.3 * Math.sin(u * 8), 0.5 + 24.5 * (1 - (1 - u) * (1 - u)), 0];
  const wayD = (u, side) => { const b = 6 * (1 - sm(u / 0.55)), h = 2.4 * sm(u / 0.45) * (1 - sm((u - 0.78) / 0.22)), ph = 2 * Math.PI * 3 * u, s = side ? 1 : -1;
    return [s * (b + h * Math.cos(ph)), 0.5 + (HC[1] - 0.5) * (1 - Math.pow(1 - u, 1.8)), s * h * Math.sin(ph)]; };
  const CA = wayA(1), CB = wayB(1);

  // ----- where the smaller bursts of the end open: round the heart, never over it
  const CAND = [];
  for (let k = 0; CAND.length < 14 && k < 4000; k++) { const x = (hsh(k * 1.37 + 5) - 0.5) * 42, y = 8 + hsh(k * 2.91 + 9) * 45, hx = x - HC[0], hy = y - HC[1];
    if (Math.hypot(Math.abs(hx) - 7.6, hy - 2.4) < 8.5 || (inside(hx, hy) && far(hx, hy) > 3)) continue; if (CAND.some(c => Math.hypot(c[0] - x, c[1] - y) < (k < 2000 ? 9.5 : 6))) continue; CAND.push([x, y, (hsh(k * 4.1) - 0.5) * 6]); }
  while (CAND.length < 14) CAND.push([(CAND.length % 2 ? 1 : -1) * 19, 20 + CAND.length * 3, 0]);
  const NFIN = 14, NB = 3 + NFIN, FT = [];
  for (let i = 0; i < NFIN; i++) FT.push(T_F0 + (T_F1 - T_F0) * Math.pow(i / (NFIN - 1), 0.7));

  // ----- every spark: what kind it is, and the numbers its way is worked out from, each frame, where it is drawn
  // kinds: 0 a star of a burst, 1 a star of the heart, 2 a spark a rocket or a writing spark leaves behind, 3 a spark of a letter, 4 a star of the sky or a lamp on the shore, 6 the flash a burst opens with
  const P = [], A = [], Q = [], LAG = 0.016;
  const add = (p, a, q) => { P.push(p[0], p[1], p[2]); A.push(a[0], a[1], a[2], a[3]); Q.push(q[0], q[1], q[2], q[3]); };
  function burst(id, n, V, life, colf, nt, size, crackle, s0) {
    for (let i = 0; i < n; i++) { const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), ph = i * 2.399963 + hsh(i * 1.7 + s0) * 0.5, v = V * (0.84 + 0.3 * hsh(i * 3.3 + s0 + 1)), sd = hsh(i * 7.7 + s0 + 2), lf = life * (0.82 + 0.32 * hsh(i * 5.1 + s0 + 3)), c = colf(i, sd);
      for (let j = 0; j < nt; j++) add([r * Math.cos(ph) * v, z * v, r * Math.sin(ph) * v], [0, sd, j * LAG, size], [id, lf, c, crackle]); }
    add([0, 0, 0], [6, 0, 0, V * 0.11], [id, 0, colf(0, 0.5), 1]);
  }
  burst(0, 400, 21, 3.5, () => 0, 11, 0.38, 0.35, 11);                                              // the gold one, alone
  burst(1, 400, 19.5, 3.3, (i, s) => s > 0.86 ? 2 : 1, 11, 0.38, 1, 23);                            // the rose one, alone
  burst(2, 260, 10, 2.3, (i, s) => s > 0.5 ? 2 : s > 0.25 ? 0 : 1, 6, 0.30, 1, 37);                // what the heart opens out of
  for (let i = 0; i < NFIN; i++) burst(3 + i, 112, 11.5 + 4 * hsh(i * 3.7), 2.3, (k, s) => i % 3 === 2 ? (s > 0.5 ? 2 : 0.5) : i % 3, 6, 0.32, i % 2, 50 + i * 13);
  // the heart: gold on the left, rose on the right; its sparks fly out to their places and stay
  OUT.forEach((p, i) => { const sd = hsh(i * 3.1 + 7), k = 1 + (hsh(i * 5.3 + 1) - 0.5) * 0.05, c = sm((p[0] + 1.6) / 3.2);
    for (let j = 0; j < 5; j++) add([p[0] * k, p[1] * k, (hsh(i * 9.1) - 0.5) * 0.8], [1, sd, j * LAG, 0.44], [T_J, 0, c, 1]); });
  for (let i = 0; i < 150; i++) { const p = OUT[(i * 14 + 5) % OUT.length], sd = hsh(i * 4.7 + 3), k = 0.88 + 0.07 * hsh(i * 2.3); add([p[0] * k, p[1] * k - 0.3, (hsh(i * 6.1) - 0.5) * 1.5], [1, sd, 0, 0.30], [T_J, 0, sm((p[0] + 1.6) / 3.2), 0.45]); }
  // the letters, each written by one spark that leaves them behind, and what falls from it as it writes
  const M_WAY = along([[-10.8, -1.6], [-10.8, 6.2], [-7.6, 1.2], [-4.4, 6.2], [-4.4, -1.6]], 96);
  const S_WAY = along(through([[10.3, 4.7], [8.7, 6.1], [6.5, 5.8], [5.3, 4.3], [6.1, 2.9], [7.8, 2.2], [9.5, 1.4], [10.2, -0.1], [9.2, -1.3], [7.0, -1.6], [5.3, -0.5]], 14), 96);
  [M_WAY, S_WAY].forEach((way, w) => way.forEach((p, i) => { const te = T_L0 + (T_L1 - T_L0) * i / (way.length - 1), sd = hsh(i * 3.9 + w * 17 + 2);
    add([HC[0] + p[0], HC[1] + p[1], 0], [3, sd, 0, 0.40], [te, 0, w, 1]);
    add([HC[0] + p[0], HC[1] + p[1], 0], [2, hsh(i * 8.3 + w * 5), 0, 0.24], [te, 1.5, w, 2.6]); }));
  // the rockets: each leaves a line of sparks behind as it climbs
  const rocket = (way, t0, t1, n, c) => { for (let i = 0; i < n; i++) { const u = i / (n - 1); add(way(u), [2, hsh(i * 2.7 + c * 31 + t0), 0, 0.30], [mix(t0, t1, u), 1.0, c, 2.5]); } };
  rocket(wayA, T_A0, T_A, 320, 0); rocket(wayB, T_B0, T_B, 320, 1);
  rocket(u => wayD(u, 0), T_D0, T_J, 720, 0); rocket(u => wayD(u, 1), T_D0, T_J, 720, 1);
  // the stars of the sky, and the lamps of the far shore
  for (let i = 0; i < 460; i++) add([(hsh(i * 1.3 + 1) - 0.5) * 640, 15 + Math.pow(hsh(i * 2.7 + 2), 1.4) * 250, -250], [4, hsh(i * 5.9), 0, 0.30], [0, 0.22 + 1.5 * Math.pow(hsh(i * 7.1 + 4), 4), 2, 0]);
  for (let i = 0; i < 54; i++) add([(hsh(i * 3.3 + 8) - 0.5) * 420, 0.5 + hsh(i * 4.9) * 3.2, -168], [4, hsh(i * 6.7 + 1), 0, 0.42], [0, 0.5 + 0.9 * hsh(i * 9.3), hsh(i * 2.2) > 0.7 ? 1 : 0.2, 0]);
  const NPT = P.length / 3;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(A), 4)); geo.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(Q), 4));

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const UB = []; for (let i = 0; i < NB; i++) UB.push(new THREE.Vector4());
  UB[0].set(CA[0], CA[1], CA[2], T_A); UB[1].set(CB[0], CB[1], CB[2], T_B); UB[2].set(HC[0], HC[1], HC[2], T_J);
  const NL = 6, UL = [], ULC = []; for (let i = 0; i < NL; i++) { UL.push(new THREE.Vector4(0, 0, 10, 0)); ULC.push(new THREE.Vector3(1, 0.6, 0.3)); }
  const UF = { uPx: { value: 1 }, uB: { value: UB }, uBeat: { value: 0 }, uL: { value: UL }, uLc: { value: ULC } };

  // ----- the sky and the water under it: the water is the sky upside down, darker and never quite still; the smoke the bursts leave is seen where a burst lights it
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: { uT: stage.U.uT, uCam: stage.U.uCam, uL: UF.uL, uLc: UF.uLc },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o;
uniform vec3 uCam; uniform float uT; uniform vec4 uL[${NL}]; uniform vec3 uLc[${NL}];
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
void main() {
  vec3 d = normalize(vP); float up = abs(d.y);
  vec3 c = mix(vec3(.0110, .0135, .0320), vec3(.0016, .0022, .0080), smoothstep(0., .40, up));
  c += vec3(.022, .016, .026) * exp(-up * up / .003);
  float rip = 1.;
  if (d.y < 0.) { float s = uCam.y / max(-d.y, 1e-4); vec2 wp = uCam.xz + d.xz * s; rip = .45 + 1.1 * fbm(vec2(wp.x * .20, wp.y * .030 + uT * .10)); c *= .55 + .12 * rip; }
  if (d.z < -.01) {
    float s = -uCam.z / d.z; vec2 q = uCam.xy + d.xy * s; float k = q.y < 0. ? .42 * rip : 1.; q.y = abs(q.y);
    float smoke = .28 + .95 * fbm(q * .075 + vec2(uT * .015, 0.)) * fbm(q * .021 + 3.);
    for (int i = 0; i < ${NL}; i++) { vec2 e = q - uL[i].xy; c += uLc[i] * (uL[i].w * exp(-dot(e, e) / (uL[i].z * uL[i].z)) * smoke * k); }
  }
  o = vec4(c, 1.); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ----- the far shore: low hills, dark against the sky
  { const hp = [], hi = [], NX = 220;
    for (let i = 0; i <= NX; i++) { const x = -460 + 920 * i / NX, h = 4.5 + 4.5 * Math.sin(x * 0.011 + 1.3) * Math.sin(x * 0.0047 + 0.4) + 2.2 * Math.sin(x * 0.037 + 2.1) + 1.1 * Math.sin(x * 0.09);
      hp.push(x, -0.2, -170, x, Math.max(1.2, h + 3), -170); if (i < NX) { const a = i * 2; hi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(hp), 3)); g.setIndex(hi);
    const hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.0030, 0.0036, 0.0085), side: THREE.DoubleSide, depthTest: false, depthWrite: false }));
    hills.frustumCulled = false; hills.renderOrder = -5; root.add(hills); }

  // ----- the sparks, and the same again upside down in the water
  const VS = `precision highp float; in vec3 position; in vec4 aP; in vec4 aQ;
uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uT, uPx, uBeat, uRefl; uniform vec4 uB[${NB}];
out vec3 vC; out float vS;
const vec3 GOLD = vec3(1., .58, .14), ROSE = vec3(1., .22, .36), WHITE = vec3(1., .86, .70);
vec3 colOf(float c) { return c > 1.5 ? WHITE : mix(GOLD, ROSE, clamp(c, 0., 1.)); }
void main() {
  float kind = aP.x, seed = aP.y, lag = aP.z, sz = aP.w, I = 0.; vec3 w = position, col = colOf(aQ.z);
  float tw = .74 + .26 * sin(uT * (1.5 + 2.5 * seed) + seed * 50.) + 1.4 * pow(max(0., sin(uT * .7 + seed * 90.)), 40.);
  if (kind < .5) {
    vec4 b = uB[int(aQ.x + .5)]; float a = uT - b.w - lag, life = aQ.y;
    if (a > 0. && a < life) {
      float e = (1. - exp(-1.6 * a)) / 1.6, f = a / life, tr = 1. - lag / .19;
      w = b.xyz + position * e - vec3(0., 2.6, 0.) * (a - e) / 1.6;
      I = (1. - smoothstep(.5, 1., f)) * tr * sqrt(tr) * (1. + 2.2 * exp(-a * 5.));
      I *= mix(1., step(.5, fract(a * 15. + seed * 37.)) * 2.3, smoothstep(.3, .65, f) * aQ.w);
      col = mix(col, WHITE, .5 * exp(-a * 3.)); sz *= .45 + .55 * tr;
    }
  } else if (kind < 1.5) {
    float a = uT - aQ.x - lag;
    if (a > 0.) {
      float ex = exp(-1.5 * a), tr = 1. - lag / .19;
      w = vec3(${HC[0].toFixed(1)}, ${HC[1].toFixed(1)}, ${HC[2].toFixed(1)}) + position * (1. - ex);
      I = (lag > .001 ? smoothstep(.5, 4., length(position) * 1.5 * ex) * tr * tr : 1.) * (1. + 2.6 * exp(-a * 2.)) * tw * (1. + .9 * uBeat) * aQ.w;
      col = mix(col, WHITE, .7 * exp(-a * 1.6));
    }
  } else if (kind < 2.5) {
    float a = uT - aQ.x;
    if (a > 0. && a < aQ.y * 2.2) {
      vec3 dr = vec3(fract(seed * 13.7) - .5, fract(seed * 29.3) - .5, fract(seed * 47.9) - .5) * 1.1;
      w = position + dr * a - vec3(0., 1.5 * a * a, 0.);
      I = exp(-a * aQ.w) * (1. + .6 * sin(a * 40. + seed * 20.)) + 8. * exp(-a * 24.);
      col = mix(col, WHITE, .8 * exp(-a * 9.));
    }
  } else if (kind < 3.5) {
    float a = uT - aQ.x;
    if (a > 0.) { I = (.95 + 6. * exp(-a * 3.2)) * tw * (1. + .9 * uBeat); col = mix(col, WHITE, .7 * exp(-a * 3.)); }
  } else if (kind < 4.5) {
    I = aQ.y * (.72 + .28 * sin(uT * (1. + seed * 2.) + seed * 60.)) * .55;
  } else {
    vec4 b = uB[int(aQ.x + .5)]; float a = uT - b.w;
    if (a > 0. && a < .6) { w = b.xyz; I = 5. * exp(-a * 13.); col = mix(col, WHITE, .6); }
  }
  if (I <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.); vS = 1.; return; }
  if (uRefl > .5) {
    float y0 = w.y;
    w.x += (sin(y0 * .55 + uT * 1.7) * .30 + sin(y0 * 1.9 - uT * 2.3) * .13 + (fract(seed * 71.3) - .5) * .22) * smoothstep(0., 6., y0);
    w.y = -y0 * (1. + .012 * sin(y0 * .8 + uT * 1.1)); I *= .46; sz *= 1.2;
  }
  vec4 mv = viewMatrix * vec4(w, 1.); float z = -mv.z;
  float core = sz * uPx / max(z, .1), size = clamp(core, 1.7, 120.);
  vC = col * I * 2.6 * min(1., (core * core + .5) / (size * size)); vS = size;
  gl_Position = projectionMatrix * mv; gl_PointSize = size;
}`;
  const FS = `precision highp float; in vec3 vC; in float vS; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard;
  float a = exp(-r2 * 5.) - .0067 + .9 * exp(-r2 * 26.);
  o = vec4(vC * a, 0.); }`;
  const mk = refl => { const m = new THREE.Points(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uT: stage.U.uT, uPx: UF.uPx, uB: UF.uB, uBeat: UF.uBeat, uRefl: { value: refl } }, vertexShader: VS, fragmentShader: FS }));
    m.frustumCulled = false; m.renderOrder = refl ? 1 : 2; root.add(m); return m; };
  mk(1); mk(0);

  // ----- the eye's way: at each moment what it looks at (x, y), and how much must fit: half the width, half the height
  const keysFor = asp => { const tall = 1 - sm((asp - 0.6) / 0.7); return [
    // t, x, y, -, half width, half height, from the side
    [0.0, -12.5, 7, 0, 9, 8, -0.10],
    [1.5, -12.5, 7, 0, 9, 8, -0.10],
    [2.2, -12.6, 14, 0, 9, 8, -0.09],
    [3.0, -12, 23, 0, 8.5, 8, -0.07],
    [3.9, -11.6, 27.5, 0, 14.5, 12, -0.05],
    [4.9, -8, 25, 0, 16, 14, -0.03],
    [6.0, 6, 16, 0, 13, 13, 0.04],
    [7.4, 11.6, 24.5, 0, 14.5, 12, 0.05],
    [8.6, 6, 21, 0, 16, 14, 0.03],
    [9.7, 0, 8, 0, 11, 10, 0],
    [11.0, 0, 18, 0, 8, 9, 0],
    [12.4, 0, 27.5, 0, 8, 9, 0],
    [13.5, 0, 29.5, 0, 17, 15, 0],
    [15.0, 0, 28, 0, 19, 17.5, 0],
    [17.0, 0, 32.5, 0, 14, 8.5, 0],
    [19.2, 0, 28, 0, 20, 18, 0],
    [T_GLOW, 0, mix(24, 3, tall), 0, mix(30, 22, tall), mix(27, 50, tall), 0],
  ]; };
  let KEYS = keysFor(0.46), keysAsp = 0.46;
  function eye(t) {
    const n = KEYS.length, NC = KEYS[0].length; if (t <= KEYS[0][0]) return KEYS[0]; if (t >= KEYS[n - 1][0]) return KEYS[n - 1];
    let k = 0; while (KEYS[k + 1][0] < t) k++;
    const a = KEYS[Math.max(0, k - 1)], b = KEYS[k], c = KEYS[k + 1], d = KEYS[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]);
      // a smooth way through, that never goes past the next point and back
      let m1 = (C - A) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D - B) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C - B; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow) {
    if (asp !== keysAsp) { KEYS = keysFor(asp); keysAsp = asp; }
    const tanV = KQ * vh, tanH = tanV * asp, e = eye(t);
    // drawn back so far that the whole bead is seen, the eye comes nearer and level with the heart: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), 27 / KQ, wide);
    const tx = mix(e[1], 0, wide), ty = mix(e[2], HC[1] - 4, wide), cy = mix(3, ty, wide * 0.9), az = mix(e[6], 0, wide) + 0.008 * Math.sin(t * 0.31);
    return { pos: [tx + D * Math.sin(az), cy, D * Math.cos(az)], tgt: [tx, ty, 0], focus: D, ap: 0, wide, exp: mix(1.0, 1.12, wide), bloom: 0.5, ext: 30 };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const pulse = (a, tau) => a < 0 ? 0 : (1 - Math.exp(-a / 0.05)) * Math.exp(-a / tau);
  const FCOL = [[1, 0.58, 0.16], [1, 0.24, 0.38], [1, 0.80, 0.62]];
  function frame(st, c) {
    const t = st.t, L = look(t, c.asp, st.vh, 1 / st.rn);
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    UF.uPx.value = c.pxq / KQ; UF.uBeat.value = beat;
    // the smaller bursts: first those of the end of the show; afterwards, now and then, one or another of them again, somewhere else
    let g1 = 0, g2 = 0, i1 = 0, i2 = 0;
    for (let i = 0; i < NFIN; i++) { let t0 = FT[i], p = CAND[i];
      if (i < 6 && t >= T_LOOP + i * 1.5) { const cyc = Math.floor((t - T_LOOP - i * 1.5) / 9); t0 = T_LOOP + i * 1.5 + cyc * 9; p = CAND[(i * 5 + cyc * 3 + 1) % NFIN]; }
      UB[3 + i].set(p[0], p[1], p[2], t0);
      const g = pulse(t - t0, 0.9); if (g > g1) { g2 = g1; i2 = i1; g1 = g; i1 = i; } else if (g > g2) { g2 = g; i2 = i; } }
    UL[0].set(CA[0], CA[1], 17, 0.25 * pulse(t - T_A, 1.3)); ULC[0].set(1, 0.58, 0.16);
    UL[1].set(CB[0], CB[1], 17, 0.25 * pulse(t - T_B, 1.3)); ULC[1].set(1, 0.24, 0.38);
    UL[2].set(HC[0], HC[1], 27, 0.20 * pulse(t - T_J, 1.3) + 0.050 * sm((t - T_J) / 2) * (1 + 0.9 * beat)); ULC[2].set(1, 0.44, 0.30);
    UL[3].set(UB[3 + i1].x, UB[3 + i1].y, 11, 0.24 * g1); ULC[3].fromArray(FCOL[i1 % 3]);
    UL[4].set(UB[3 + i2].x, UB[3 + i2].y, 11, 0.24 * g2); ULC[4].fromArray(FCOL[i2 % 3]);
    // the light a climbing rocket throws round itself
    let rp = null, rg = 0;
    if (t > T_A0 && t < T_A) { rp = wayA((t - T_A0) / (T_A - T_A0)); rg = 1; ULC[5].set(1, 0.6, 0.2); }
    else if (t > T_B0 && t < T_B) { rp = wayB((t - T_B0) / (T_B - T_B0)); rg = 1; ULC[5].set(1, 0.3, 0.4); }
    else if (t > T_D0 && t < T_J) { rp = wayD((t - T_D0) / (T_J - T_D0), 0); rp[0] = 0; rg = 1.5; ULC[5].set(1, 0.46, 0.30); }
    else if (t > T_L0 && t < T_L1 + 0.6) { rp = [0, HC[1] + 2.4, 0]; rg = 0.9; ULC[5].set(1, 0.46, 0.30); }
    if (rp) UL[5].set(rp[0], rp[1], 6.5, 0.085 * rg); else UL[5].w = 0;
    L.exp *= Math.min(1, t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, depthCoc: true, edge: [1, 0.80, 0.72], last: null, T: { T_A, T_B, T_D0, T_J, T_L0, T_L1, T_F0, T_F1, T_GLOW, T_BEAT }, count: NPT, root };
}

// ---------- the balloons: a scene in three dimensions on the stage
// Before sunrise, over a sea of cloud. A gold balloon comes up out of the cloud alone, its burner lighting it from inside; then a rose one, alone, some way off.
// The wind brings them together, and as they meet the sun comes up behind them. All round them more balloons rise out of the cloud, one after another,
// and take their places: a heart of balloons, with the two in the middle of it, an M on the one and an S on the other.
function makeBalloons(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ----- the moments of the story, and the sizes of things
  const T_J = 12.8, T_GLOW = 24.4, T_BEAT = 26.05;
  const HC = [0, 38], HS = 1.375, RB = 3.3, LB = 1.5 * RB, SMALL = 0.42, NS = 40, NI = NS + 2;
  function track(KEYS, t) {
    const n = KEYS.length, NC = KEYS[0].length; if (t <= KEYS[0][0]) return KEYS[0]; if (t >= KEYS[n - 1][0]) return KEYS[n - 1];
    let k = 0; while (KEYS[k + 1][0] < t) k++;
    const a = KEYS[Math.max(0, k - 1)], b = KEYS[k], c = KEYS[k + 1], d = KEYS[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]);
      // a smooth way through, that never goes past the next point and back
      let m1 = (C - A) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D - B) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C - B; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }
  // the two balloons' ways: t, x, y (the middle of the balloon's widest part)
  const WAY_G = [[0, -17, 1.5], [4.5, -14.5, 10.5], [9, -10, 12], [T_J, -3.7, 11], [15.2, -3.7, 14], [21, -3.7, 39.5], [30, -3.7, 39.5]];
  const WAY_R = [[0, 17, -9.5], [5.8, 16.5, -6], [8.8, 14, 9.5], [T_J, 3.7, 10.6], [15.2, 3.7, 14], [21, 3.7, 39.5], [30, 3.7, 39.5]];
  // the heart the others make: where each ends up, and when it sets out from under the cloud
  const heartAt = th => { const s = Math.sin(th); return [16 * s * s * s, 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)]; };
  const fine = []; for (let i = 0; i <= 2400; i++) fine.push(heartAt(Math.PI + 2 * Math.PI * i / 2400));          // from the tip, round, back to the tip
  const flen = [0]; for (let i = 1; i < fine.length; i++) flen.push(flen[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const SM = []; { let j = 0;
    for (let i = 0; i < NS; i++) { const s = flen[flen.length - 1] * (i + 0.5) / NS; while (j < fine.length - 2 && flen[j + 1] < s) j++; const f = (s - flen[j]) / (flen[j + 1] - flen[j] || 1), u = mix(fine[j][0], fine[j + 1][0], f), v = mix(fine[j][1], fine[j + 1][1], f);
      const up = 1 - Math.abs((i + 0.5) / NS * 2 - 1), h1 = hsh(i * 3.7 + 1), h2 = hsh(i * 5.9 + 2);                  // up: 0 at the notch, 1 at the tip
      SM.push({ x: HC[0] + u * HS, y: HC[1] + v * HS, z: -1.6 + (h1 - 0.5) * 2, t0: T_J + 0.2 + 4.2 * (0.55 * (1 - up) + 0.45 * h2), dur: 5.0 + 1.2 * h1, drift: (h2 - 0.5) * 7, y0: -9.5 - 3 * h1, ph: h1 * 6.283, left: u < 0, mid: Math.abs(u) < 2.2, h1, h2 }); } }

  // ----- one balloon: the envelope, the basket under it, the ropes between them, the burner's flame. Its middle (the widest part of the envelope) is at 0
  const merge = parts => { const pos = [], nor = [], uv = [], part = [], idx = []; let base = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const { g, m, p } of parts) { const gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv; nm.getNormalMatrix(m);
      for (let i = 0; i < gp.count; i++) { v.fromBufferAttribute(gp, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(gu.getX(i), gu.getY(i)); part.push(p); }
      const gi = g.index; for (let i = 0; i < gi.count; i++) idx.push(base + gi.getX(i)); base += gp.count; }
    const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); out.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3));
    out.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2)); out.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(part), 1)); out.setIndex(idx); return out; };
  const RM = 0.20 * RB, prof = [];
  for (let i = 0; i <= 18; i++) { const t = 1 - i / 18; prof.push(new THREE.Vector2(RM + (RB - RM) * Math.pow(Math.cos(t * Math.PI / 2), 0.8), -LB * t)); }
  for (let i = 1; i <= 16; i++) { const th = Math.PI / 2 * (1 - i / 16); prof.push(new THREE.Vector2(Math.max(0.001, RB * Math.sin(th)), RB * Math.cos(th))); }
  const BY = -LB - 1.0 * RB, BW = 0.30 * RB, FY = -LB - 0.42 * RB, M4 = () => new THREE.Matrix4();
  const parts = [{ g: new THREE.LatheGeometry(prof, 44, Math.PI, Math.PI * 2), m: M4(), p: 0 },
    { g: new THREE.BoxGeometry(BW * 2, 0.5 * RB, BW * 2), m: M4().makeTranslation(0, BY, 0), p: 1 },
    { g: new THREE.ConeGeometry(0.10 * RB, 0.62 * RB, 10), m: M4().makeTranslation(0, FY + 0.31 * RB, 0), p: 3 }];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const a = new THREE.Vector3(sx * RM * 0.72, -LB, sz * RM * 0.72), b = new THREE.Vector3(sx * BW, BY + 0.25 * RB, sz * BW), d = b.clone().sub(a), len = d.length();
    parts.push({ g: new THREE.CylinderGeometry(0.014 * RB, 0.014 * RB, len, 4), m: M4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), p: 2 }); }
  const geo = merge(parts);
  // each balloon's own colours, and: how hard its burner burns, its letter (1 the M, 2 the S, 0 none), its pattern, a number of its own
  const colA = new Float32Array(NI * 3), colB = new Float32Array(NI * 3), dat = new Float32Array(NI * 4);
  const GOLDS = [[1, 0.66, 0.17], [1, 0.80, 0.40], [0.98, 0.56, 0.24], [1, 0.86, 0.58]], ROSES = [[0.95, 0.34, 0.46], [1, 0.58, 0.63], [0.88, 0.28, 0.42], [1, 0.74, 0.72]], MIDS = [[1, 0.62, 0.42], [1, 0.74, 0.56]];
  colA.set([1, 0.64, 0.14], 0); colB.set([1, 0.90, 0.66], 0); dat.set([0, 1, 0, 0.3], 0);
  colA.set([0.94, 0.30, 0.44], 3); colB.set([1, 0.84, 0.84], 3); dat.set([0, 2, 0, 0.7], 4);
  SM.forEach((s, i) => { const k = i + 2, pal = s.mid ? MIDS : s.left ? GOLDS : ROSES; colA.set(pal[i % pal.length], k * 3); colB.set(i % 4 === 1 ? [1, 0.97, 0.92] : [1, 0.91, 0.78], k * 3); dat.set([0, 0, (i * 7 + 1) % 3, s.h1], k * 4); });
  for (let i = 0; i < NI * 3; i++) { colA[i] = Math.pow(colA[i], 2.2); colB[i] = Math.pow(colB[i], 2.2); }
  geo.setAttribute("aColA", new THREE.InstancedBufferAttribute(colA, 3)); geo.setAttribute("aColB", new THREE.InstancedBufferAttribute(colB, 3));
  const datAttr = new THREE.InstancedBufferAttribute(dat, 4); datAttr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("aDat", datAttr);

  // the two letters, as a small picture of how far each point is from the letter's line (the M in red, the S in green)
  const LN = 64, ld = new Uint8Array(LN * LN * 4);
  { const through = (pts, per) => { const out = [], n = pts.length;
      for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
        for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
      out.push(pts[n - 1].slice()); return out; };
    const LM = [[-0.46, -0.50], [-0.46, 0.50], [0, -0.10], [0.46, 0.50], [0.46, -0.50]];
    const LS = through([[0.36, 0.34], [0.20, 0.50], [-0.12, 0.52], [-0.36, 0.36], [-0.32, 0.10], [0, -0.01], [0.31, -0.13], [0.37, -0.37], [0.13, -0.53], [-0.17, -0.51], [-0.38, -0.34]], 10);
    const dist = (L, x, y) => { let d = 9; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); } return d; };
    for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) { const x = (i + 0.5) / LN * 2 - 1, y = (j + 0.5) / LN * 2 - 1, o = (j * LN + i) * 4; ld[o] = Math.min(255, dist(LM, x, y) / 0.25 * 255); ld[o + 1] = Math.min(255, dist(LS, x, y) / 0.25 * 255); ld[o + 3] = 255; } }
  const letTex = new THREE.DataTexture(ld, LN, LN, THREE.RGBAFormat); letTex.magFilter = THREE.LinearFilter; letTex.minFilter = THREE.LinearFilter; letTex.needsUpdate = true;

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const U = { uSun: { value: new THREE.Vector3(0, 0, -1) }, uUp: { value: 0 }, uDay: { value: 1 }, uHaze: { value: new THREE.Vector3(0.9, 0.6, 0.5) }, uLet: { value: letTex }, uCloud: { value: new THREE.Vector3(0.4, 0.3, 0.45) } };

  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSun = U.uSun; sh.uniforms.uUp = U.uUp; sh.uniforms.uLet = U.uLet; sh.uniforms.uCloud = U.uCloud;
    sh.vertexShader = "attribute float aPart; attribute vec3 aColA; attribute vec3 aColB; attribute vec4 aDat;\nvarying float vPart; varying vec3 vColA; varying vec3 vColB; varying vec3 vObj; varying vec4 vDat; varying vec2 vUvB; varying float vWy;\n" +
      sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  vPart = aPart; vColA = aColA; vColB = aColB; vDat = aDat; vObj = position; vUvB = uv;
  if (aPart > 2.5) { float bn = aDat.x; transformed.xz *= .35 + .65 * bn; transformed.y = ${FY.toFixed(3)} + (transformed.y - (${FY.toFixed(3)})) * (.12 + 1.05 * bn * (.85 + .15 * sin(aDat.w * 40. + bn * 23.))); }
  vWy = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).y;`);
    sh.fragmentShader = "varying float vPart; varying vec3 vColA; varying vec3 vColB; varying vec3 vObj; varying vec4 vDat; varying vec2 vUvB; varying float vWy;\nuniform vec3 uCloud; uniform vec3 uSun; uniform float uUp; uniform sampler2D uLet;\n" +
      sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  float gore = vUvB.x * 16., gf = fract(gore) - .5, env = step(vPart, .5);
  vec3 base;
  if (vPart < .5) {
    float sel = vDat.z < .5 ? mod(floor(gore), 2.) : vDat.z < 1.5 ? mod(floor(gore + vUvB.y * 12.), 2.) : step(.5, fract(vUvB.y * 4.5 + .2));
    base = mix(vColA, vColB, sel);
    base = mix(base, vColA * .62, 1. - smoothstep(.035, .05, vUvB.y)); base = mix(base, vColB, smoothstep(.955, .97, vUvB.y));
    base *= 1. - .22 * smoothstep(.40, .5, abs(gf));                              // the seams between the panels
    if (vDat.y > .5 && vObj.z > 0.) {
      vec2 m = vec2(vObj.x, vObj.y - ${(0.10 * RB).toFixed(3)}) / ${(0.58 * RB).toFixed(3)}; float rr = length(m), disc = 1. - smoothstep(.97, 1., rr);
      base = mix(base, vColA * .34, disc);
      base = mix(base, vec3(1., .93, .80), disc * smoothstep(.86, .89, rr));
      vec4 lt = texture2D(uLet, m * .5 + .5); float dl = vDat.y < 1.5 ? lt.r : lt.g;
      base = mix(base, vec3(1., .93, .80), disc * (1. - smoothstep(.38, .46, dl)) * (1. - smoothstep(.80, .86, rr)));
    }
  } else if (vPart < 1.5) base = vec3(.16, .08, .03) * (.75 + .25 * step(.5, fract(vObj.y * 9.))) * (.85 + .15 * step(.5, fract((vObj.x + vObj.z) * 6.)));
  else if (vPart < 2.5) base = vec3(.10, .07, .05);
  else base = vec3(0.);
  diffuseColor.rgb = base;`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  { vec3 upV = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), tU = cross(upV, normal); normal = normalize(normal + tU * gf * .62 * env * smoothstep(.02, .2, vUvB.y) * (1. - smoothstep(.8, 1., vUvB.y))); }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  { vec3 sunV = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
    if (vPart < .5) {
      totalEmissiveRadiance += base * vec3(1., .80, .58) * (pow(max(0., dot(-normal, sunV)), 1.5) * .60 * uUp);                 // the sun shines through the cloth
      float low = 1. - vUvB.y; totalEmissiveRadiance += base * vec3(1., .60, .26) * vDat.x * (.25 + 1.9 * low * low);          // and so does the burner's flame, from inside
    } else if (vPart > 2.5) totalEmissiveRadiance += vec3(1., .50, .13) * (2. + 9. * vDat.x) * step(.03, vDat.x);
    else totalEmissiveRadiance += base * vec3(1., .6, .3) * vDat.x * 1.6; }`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
  gl_FragColor.rgb = mix(uCloud, gl_FragColor.rgb, smoothstep(-3.6, -.6, vWy));`);
  };
  mat.customProgramCacheKey = () => "balloons";
  const flock = new THREE.InstancedMesh(geo, mat, NI); flock.frustumCulled = false; flock.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(flock);

  // ----- a picture of heights, billowy, that tiles: the sea of cloud is one sheet whose billows are found by stepping along the eye's ray through a picture of heights (so near billows hide far ones, and hide what sinks into them)
  const HN = 512, hd = new Uint8Array(HN * HN * 4), CA = 4.2, CW = 190;
  { const lat = (per, seed) => { const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = hsh(i * 1.37 + seed * 71.3);
      return (x, y) => { x *= per; y *= per; const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const x0 = ix % per, x1 = (ix + 1) % per, y0 = (iy % per) * per, y1 = ((iy + 1) % per) * per; return mix(mix(g[y0 + x0], g[y0 + x1], fx), mix(g[y1 + x0], g[y1 + x1], fx), fy); }; };
    const n1 = lat(7, 1), n2 = lat(15, 2), n3 = lat(33, 3), hf = new Float32Array(HN * HN); let lo = 9, hi = -9;
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const u = (i + 0.5) / HN, v = (j + 0.5) / HN, h = 0.60 * Math.abs(2 * n1(u, v) - 1) + 0.27 * Math.abs(2 * n2(u, v) - 1) + 0.13 * Math.abs(2 * n3(u, v) - 1); hf[j * HN + i] = h; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    for (let k = 0; k < HN * HN; k++) { const h = Math.pow((hf[k] - lo) / (hi - lo), 0.85); hd[k * 4] = hd[k * 4 + 1] = hd[k * 4 + 2] = Math.round(h * 255); hd[k * 4 + 3] = 255; } }
  const htTex = new THREE.DataTexture(hd, HN, HN, THREE.RGBAFormat); htTex.wrapS = htTex.wrapT = THREE.RepeatWrapping; htTex.magFilter = THREE.LinearFilter; htTex.minFilter = THREE.LinearMipmapLinearFilter; htTex.generateMipmaps = true; htTex.needsUpdate = true;

  // ----- the sky before and at sunrise; under the skyline it is the far haze the sea of cloud runs into
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: { uT: stage.U.uT, uSun: U.uSun, uUp: U.uUp, uDay: U.uDay, uHaze: U.uHaze, uHt: { value: htTex } },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o;
uniform vec3 uSun, uHaze; uniform float uT, uUp, uDay; uniform sampler2D uHt;
void main() {
  vec3 d = normalize(vP); float e = d.y, sd = max(dot(d, uSun), 0.), side = max(dot(normalize(d.xz), normalize(uSun.xz)), 0.), s3 = side * side * side;
  vec3 c = mix(vec3(.95, .34, .095), vec3(.55, .17, .25), smoothstep(-.01, .07, e)); c = mix(c, vec3(.085, .07, .33), smoothstep(.04, .22, e)); c = mix(c, vec3(.010, .016, .11), smoothstep(.20, .65, e));
  c = mix(c * vec3(.45, .55, .95), c, s3) * uDay;                                                                              // away from where the sun comes up the sky is still night-blue
  c += vec3(1., .40, .12) * pow(sd, 60.) * .30 * (.3 + .7 * uUp) + vec3(1., .60, .28) * pow(sd, 700.) * .45 * uUp;
  vec2 q = d.xz / (abs(e) + .28); float st = .62 * texture(uHt, q * vec2(.045, .21) + vec2(uT * .0004, .3)).r + .38 * texture(uHt, q * vec2(.10, .47) + .7).r;
  c += vec3(1., .30, .26) * smoothstep(.50, .82, st) * smoothstep(.02, .22, e) * (.025 + .22 * s3 * side) * uDay;                  // thin high cloud, lit from under
  c += vec3(1., .86, .62) * smoothstep(.99972, .99986, dot(d, uSun)) * 3.5;
  c = mix(c, uHaze, smoothstep(.004, -.03, e));
  o = vec4(c, 1.); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ----- far hills that stand out of the cloud
  const ridges = [];
  for (const [z, hi, seed, col, hzk] of [[-380, 36, 1.3, [0.16, 0.08, 0.19], 0.50], [-250, 17, 4.1, [0.06, 0.035, 0.12], 0.25]]) { const hp = [], hx = [], NX = 400;
    for (let i = 0; i <= NX; i++) { const x = -640 + 1280 * i / NX, gap = 1 - 0.94 * Math.exp(-Math.pow(x / (z < -300 ? 34 : 46), 2));
      const h = gap * (hi * (0.3 + 0.7 * Math.pow(Math.abs(Math.sin(x * 0.041 + seed) * Math.sin(x * 0.017 + seed * 2.1)), 0.8)) + hi * 0.14 * Math.sin(x * 0.11 + seed * 3) + hi * 0.06 * Math.sin(x * 0.27 + seed));
      hp.push(x, -12, z, x, Math.max(-11, h), z); if (i < NX) { const a = i * 2; hx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(hp), 3)); g.setIndex(hx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.col = col; m.userData.hz = hzk; root.add(m); ridges.push(m); }

  // ----- the sea of cloud itself
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uT: stage.U.uT, uCam: stage.U.uCam, uSun: U.uSun, uUp: U.uUp, uDay: U.uDay, uHaze: U.uHaze, uHt: { value: htTex } },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix; out vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vW; out vec4 o;
uniform vec3 uCam, uSun, uHaze; uniform float uT, uUp, uDay; uniform sampler2D uHt; uniform mat4 projectionMatrix; uniform mat4 viewMatrix;
const float A = ${CA.toFixed(2)};
float lod;
float hgt(vec2 p) { return textureLod(uHt, mat2(.8776, .4794, -.4794, .8776) * p * ${(1 / CW).toFixed(6)} + vec2(uT * .0005, 0.), lod).r; }
void main() {
  vec3 rd = normalize(vW - uCam), p = vW; float dist0 = length(vW - uCam); lod = clamp(log2(dist0 / 100.), 0., 4.);
  if (dist0 < 750.) {
    const int N = 22; float full = A / max(-rd.y, .004), tl = min(full, 110.); vec3 dp = rd * (tl / float(N));
    float jt = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 a = vW - dp * jt, b = a; bool hit = false;
    for (int i = 0; i <= N; i++) { b = a + dp; if (b.y < A * (hgt(b.xz) - 1.)) { hit = true; break; } a = b; }
    if (hit) { for (int i = 0; i < 4; i++) { vec3 m = (a + b) * .5; if (m.y < A * (hgt(m.xz) - 1.)) b = m; else a = m; } p = b; }
    else p = tl < full ? b : vW + rd * full;
  }
  float h = hgt(p.xz), sl = (hgt(p.xz + vec2(0., 1.)) - h) * A, lit = clamp(.5 + sl * 1.1, 0., 1.), dist = length(p - uCam), hz = 1. - exp(-dist / 300.);
  float fine = textureLod(uHt, p.xz * .023 + .37, lod).r;
  vec3 c = mix(vec3(.075, .060, .19), vec3(.40, .21, .30), h * (.75 + .5 * fine)) * uDay;                                     // the hollows violet, the tops rose
  c += vec3(1., .42, .16) * (h * h * .45 + lit * lit * h * .65) * (.10 + .90 * uUp) * uDay;                                  // the first light on the tops
  vec3 v = p - uCam; c += vec3(1., .50, .20) * uUp * pow(max(dot(normalize(v.xz), normalize(uSun.xz)), 0.), 500.) * .5 * h * smoothstep(30., 250., length(v.xz));   // the sun's road
  c = mix(c, uHaze, max(hz * hz, smoothstep(420., 740., dist0)));
  vec4 cp = projectionMatrix * viewMatrix * vec4(p, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.);
  o = vec4(c, 1.); }`,
  }));
  cloud.rotation.x = -Math.PI / 2; cloud.frustumCulled = false; cloud.renderOrder = 5; root.add(cloud);

  // ----- the light: the sun low behind, the sky all round
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.74, 0.48), 0); root.add(sun); root.add(sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color().setRGB(0.50, 0.56, 0.95), new THREE.Color().setRGB(1, 0.64, 0.50), 1); root.add(hemi);

  // ----- the eye's way: whom it follows (-1 the gold balloon, 1 the rose one, 0 neither), else what it looks at (x, y); how much must fit: half the width, half the height; from the side; how high the eye is
  const CAM = [
    [0.0, -1, 0, 0, 5.4, 8.0, -0.30, 2.6],
    [3.4, -1, 0, 0, 6.4, 9.0, -0.14, 4.5],
    [5.0, 0, 0, 9, 21, 14, 0.0, 4.5],
    [6.6, 1, 0, 0, 5.4, 8.0, 0.30, 2.6],
    [8.8, 1, 0, 0, 6.4, 9.0, 0.14, 4.5],
    [10.8, 0, 0, 10, 15, 11, 0.0, 4.2],
    [T_J + 0.4, 0, 0, 9.5, 9.4, 10.5, 0.0, 3.6],
    [16.0, 0, 0, 20, 17, 22, 0.0, 4.2],
    [20.0, 0, 0, 36, 24.5, 25, 0.0, 5],
    [T_GLOW, 0, 0, 36.5, 25.5, 26.5, 0.0, 5],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow, pg, pr) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t), last = CAM[CAM.length - 1];
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh)), who = e[1] < 0 ? pg : pr, fo = Math.abs(e[1]);
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), 31 / KQ, wide);
    const tx = mix(mix(e[2], who[0], fo), 0, wide), ty = mix(mix(e[3], who[1] - 2.2, fo), last[3], wide);
    const cy = mix(e[7], 20, wide), dy = ty - cy, Dh = Math.sqrt(Math.max(1, D * D - dy * dy)), az = mix(e[6], 0, wide) + 0.008 * Math.sin(t * 0.31);
    return { pos: [tx + Dh * Math.sin(az), cy, Dh * Math.cos(az)], tgt: [tx, ty, 0], focus: D, ap: 0, wide, exp: mix(1.0, 1.1, wide), bloom: 0.22, ext: 30 };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const burn = (t, list) => { let b = 0; for (const [a, z] of list) b = Math.max(b, sm((t - a) / 0.25) * (1 - sm((t - z) / 0.5))); return b * (0.86 + 0.14 * Math.sin(t * 31)); };
  const BURN_G = [[0.5, 2.2], [3.3, 4.2], [7.4, 8.1], [10.3, 11.0], [T_J + 0.5, T_J + 2.4], [15.4, 17.0], [18.6, 19.6], [21.4, 22.2]], BURN_R = [[6.2, 8.0], [9.2, 9.9], [11.0, 11.6], [T_J + 0.5, T_J + 2.4], [15.6, 17.2], [19.0, 20.0], [22.6, 23.3]];
  const tmpC = new THREE.Vector3(), mtx = new THREE.Matrix4(), pv = new THREE.Vector3(), qv = new THREE.Quaternion(), sv = new THREE.Vector3(), ev = new THREE.Euler();
  const put = (k, x, y, z, s, yaw, tilt) => { pv.set(x, y, z); ev.set(tilt * 0.6, yaw, tilt); qv.setFromEuler(ev); sv.set(s, s, s); mtx.compose(pv, qv, sv); flock.setMatrixAt(k, mtx); };
  function frame(st, c) {
    const t = st.t, g = track(WAY_G, t), r = track(WAY_R, t);
    const pg = [g[1] + 0.25 * Math.sin(t * 0.37), g[2] + 0.30 * Math.sin(t * 0.52 + 1)], pr = [r[1] + 0.25 * Math.sin(t * 0.33 + 2), r[2] + 0.30 * Math.sin(t * 0.47 + 3)];
    const L = look(t, c.asp, st.vh, 1 / st.rn, pg, pr);
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const quiet = 1 - sm((t - T_GLOW) / 1.5);
    put(0, pg[0], pg[1], 1.5, 1, 0.10 * Math.sin(t * 0.21), 0.025 * Math.sin(t * 0.43));
    put(1, pr[0], pr[1], 1.5, 1, 0.10 * Math.sin(t * 0.19 + 2), 0.025 * Math.sin(t * 0.39 + 1));
    dat[0] = Math.max(burn(t, BURN_G) * quiet, 0.85 * beat); dat[4] = Math.max(burn(t, BURN_R) * quiet, 0.85 * beat);
    SM.forEach((s, i) => { const u = Math.min(1, Math.max(0, (t - s.t0) / s.dur)), e = 1 - Math.pow(1 - u, 2.4), k = i + 2;
      put(k, s.x + (1 - e) * s.drift + 0.22 * Math.sin(t * 0.31 + s.ph), mix(s.y0, s.y, e) + 0.28 * Math.sin(t * 0.45 + s.ph * 2), s.z, SMALL, s.ph + 0.12 * Math.sin(t * 0.2 + s.ph), 0.03 * Math.sin(t * 0.4 + s.ph));
      dat[k * 4] = Math.max(Math.pow(Math.max(0, Math.sin(t * (0.9 + 0.5 * s.h2) + s.ph)), 5) * (0.35 + 0.65 * (1 - e)) * quiet, 0.8 * beat) * (u > 0 ? 1 : 0); });
    flock.instanceMatrix.needsUpdate = true; datAttr.needsUpdate = true;
    // the sun: under the skyline at first, on it as the two meet, then a little above
    const el = mix(mix(-0.034, -0.010, sm((t - 6) / (T_J - 6))), 0.016, sm((t - T_J) / 8)), up = sm((el + 0.034) / 0.044), day = mix(0.42, 1, sm((t - 2) / 17));
    U.uSun.value.set(0, Math.sin(el), -Math.cos(el)); U.uUp.value = up; U.uDay.value = day;
    U.uHaze.value.set(0.90, 0.36, 0.17).multiplyScalar(day * (0.65 + 0.40 * up));
    for (const m of ridges) { const k = m.userData.hz, c = m.userData.col, hzc = U.uHaze.value; m.material.color.setRGB(mix(c[0] * day, hzc.x, k), mix(c[1] * day, hzc.y, k), mix(c[2] * day, hzc.z, k)); }
    U.uCloud.value.set(0.24, 0.135, 0.25).multiplyScalar(day).add(tmpC.set(1, 0.42, 0.16).multiplyScalar(0.3 * (0.10 + 0.90 * up) * day));
    sun.position.set(L.tgt[0], L.tgt[1] + Math.sin(el) * 200, -Math.cos(el) * 200); sun.target.position.set(L.tgt[0], L.tgt[1], 0); sun.intensity = 2.4 * up;
    hemi.intensity = 0.7 + 0.9 * day;
    L.exp *= Math.min(1, t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, depthCoc: true, edge: [1, 0.82, 0.70], last: null, T: { T_J, T_GLOW, T_BEAT }, count: NI, root };
}

// ---------- the trains: a scene in three dimensions on the stage
// A small railway in a meadow, late in the day. A gold train runs alone along a double track, puffing; then a rose one, alone, some way behind on the other track.
// The rose one catches up, and from where they draw level the two run side by side. The day turns to dusk, the lamps along the line come on one after another,
// gold on one side and rose on the other, and the eye rises: the line they have been running on all along is a heart. Lights on the grass write an M and an S in it,
// and the two go on round it together, their smoke rising as small hearts.
function makeTrains(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const lin = c => c.map(v => Math.pow(v, 2.2));
  const V3 = THREE.Vector3, M4 = THREE.Matrix4;

  // ----- the moments of the story, and the sizes of things
  const T_J = 12.8, T_GLOW = 24.4, T_BEAT = 26.05;
  const RBEAD = 39, HS = 1.7, SPEED = 6.5, GAP0 = 40, OFF = 0.78, RMIN = 2.8, TOP = 0.10;           // TOP: how high the track bed lies
  function track(KEYS, t) {
    const n = KEYS.length, NC = KEYS[0].length; if (t <= KEYS[0][0]) return KEYS[0]; if (t >= KEYS[n - 1][0]) return KEYS[n - 1];
    let k = 0; while (KEYS[k + 1][0] < t) k++;
    const a = KEYS[Math.max(0, k - 1)], b = KEYS[k], c = KEYS[k + 1], d = KEYS[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]);
      let m1 = (C - A) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D - B) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C - B; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }

  // ----- the line: a heart on the ground (its tip towards the eye), with its tip and its notch rounded so that a train can run all the way round
  const NC = 1400;
  const resample = (p, n) => { const m = p.length, len = [0]; for (let i = 1; i <= m; i++) len.push(len[i - 1] + Math.hypot(p[i % m][0] - p[i - 1][0], p[i % m][1] - p[i - 1][1]));
    const out = []; let j = 0; for (let i = 0; i < n; i++) { const s = len[m] * i / n; while (len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j] || 1), a = p[j], b = p[(j + 1) % m]; out.push([mix(a[0], b[0], f), mix(a[1], b[1], f)]); } return out; };
  let pts = []; for (let i = 0; i < 2400; i++) { const th = Math.PI + 2 * Math.PI * i / 2400, k = Math.sin(th); pts.push([16 * k * k * k * HS, -(13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th) + 2.5) * HS]); }
  pts = resample(pts, NC);
  for (let it = 0; it < 2400; it++) { const K = 6, mark = new Uint8Array(NC); let any = false;
    for (let i = 0; i < NC; i++) { const a = pts[(i - K + NC) % NC], b = pts[i], c = pts[(i + K) % NC], ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
      const cr = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); if (ab * bc * ca < 2 * RMIN * cr) { any = true; for (let j = -12; j <= 12; j++) mark[(i + j + NC) % NC] = 1; } }
    if (!any) break;
    pts = pts.map((p, i) => { if (!mark[i]) return p; const a = pts[(i - 1 + NC) % NC], b = pts[(i + 1) % NC]; return [0.5 * p[0] + 0.25 * (a[0] + b[0]), 0.5 * p[1] + 0.25 * (a[1] + b[1])]; });
    if (it % 12 === 11) pts = resample(pts, NC); }
  pts = resample(pts, NC);
  let PER = 0; for (let i = 0; i < NC; i++) PER += Math.hypot(pts[(i + 1) % NC][0] - pts[i][0], pts[(i + 1) % NC][1] - pts[i][1]);
  let SIDE = 1; { let im = 0; for (let i = 0; i < NC; i++) if (pts[i][0] > pts[im][0]) im = i; const a = pts[(im - 1 + NC) % NC], b = pts[(im + 1) % NC]; SIDE = (b[1] - a[1]) > 0 ? 1 : -1; }
  // where the line is at s along it, off to the side by off (outwards)
  const at = (s, off) => { let f = ((s % PER) + PER) % PER / PER * NC; const i = Math.floor(f) % NC; f -= Math.floor(f); const a = pts[i], b = pts[(i + 1) % NC], p = pts[(i - 1 + NC) % NC], q = pts[(i + 2) % NC];
    let tx = mix(b[0] - p[0], q[0] - a[0], f), tz = mix(b[1] - p[1], q[1] - a[1], f); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    return { x: mix(a[0], b[0], f) + tz * SIDE * off, z: mix(a[1], b[1], f) - tx * SIDE * off, tx, tz }; };
  const inside = (x, z) => { let c = false; for (let i = 0, j = NC - 8; i < NC; j = i, i += 8) { const a = pts[i], b = pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const far = (x, z) => { let d = 1e9; for (let i = 0; i < NC; i += 6) d = Math.min(d, Math.hypot(pts[i][0] - x, pts[i][1] - z)); return d; };
  // where the two are along the line: the gold one keeps its pace, the rose one comes up from behind and from T_J on is level with it
  const S_J = 5;
  const sGold = t => S_J + (t - T_J) * SPEED, sRose = t => sGold(t) - GAP0 * (1 - sm(t / T_J));

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const U = { uNight: { value: 0 }, uTs: { value: 0 }, uBeat: { value: 0 }, uHaze: { value: new V3(0.8, 0.6, 0.4) }, uSunC: { value: new V3(1, 0.8, 0.6) } };

  // a picture of heights that tiles: the grass's mottling and the gravel's grain
  const HN = 256, hd = new Uint8Array(HN * HN * 4);
  { const lat = (per, seed) => { const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = hsh(i * 1.37 + seed * 71.3);
      return (x, y) => { x *= per; y *= per; const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const x0 = ix % per, x1 = (ix + 1) % per, y0 = (iy % per) * per, y1 = ((iy + 1) % per) * per; return mix(mix(g[y0 + x0], g[y0 + x1], fx), mix(g[y1 + x0], g[y1 + x1], fx), fy); }; };
    const n1 = lat(5, 1), n2 = lat(11, 2), n3 = lat(23, 3), n4 = lat(53, 4), wr = x => x - Math.floor(x);
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const u = (i + 0.5) / HN, v = (j + 0.5) / HN, o = (j * HN + i) * 4;
      hd[o] = Math.round(255 * (0.5 * n1(u, v) + 0.3 * n2(wr(u + v), wr(v - u)) + 0.2 * n3(u, v)));
      hd[o + 1] = Math.round(255 * (0.45 * n3(wr(u + v), wr(v - u)) + 0.55 * n4(u, v))); hd[o + 2] = Math.round(255 * n4(wr(u + 2 * v), wr(v - u))); hd[o + 3] = 255; } }
  const htTex = new THREE.DataTexture(hd, HN, HN, THREE.RGBAFormat); htTex.wrapS = htTex.wrapT = THREE.RepeatWrapping; htTex.magFilter = THREE.LinearFilter; htTex.minFilter = THREE.LinearMipmapLinearFilter; htTex.generateMipmaps = true; htTex.needsUpdate = true;

  // ----- what polished paint shows: the sky, and the low sun
  { const env = new THREE.Scene();
    const lit = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(44, 26, 44), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.10, 0.12, 0.10), side: THREE.BackSide })));
    lit(40, 40, 0, 12.5, 0, Math.PI / 2, 0, [0.55, 0.70, 1.0]);
    lit(12, 9, -21, 5, -8, 0, Math.PI / 2, [5.5, 3.6, 1.9]);
    lit(40, 10, 0, 6, -21, 0, 0, [0.9, 0.62, 0.42]); lit(40, 10, 0, 6, 21, 0, Math.PI, [0.35, 0.40, 0.55]);
    const pm = new THREE.PMREMGenerator(stage.renderer); scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose(); stage.renderer.setRenderTarget(null);
  }

  // ----- the ground: a meadow, level where the line runs, low hills farther off
  const h2 = (i, j) => hsh(i * 57.31 + j * 113.7 + 0.5);
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); };
  const groundH = (x, z) => { const r = Math.hypot(x, z); return sm((r - 46) / 60) * (15 * (0.6 * vn(x * 0.013 + 3, z * 0.013 + 7) + 0.4 * vn(x * 0.031, z * 0.031 + 2)) - 1.5) + sm((r - 36) / 30) * 0.5 * (vn(x * 0.09, z * 0.09) - 0.5); };
  const UG = { uHt: { value: htTex }, uHaze: U.uHaze, uNight: U.uNight };
  const hazeFrag = "gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(60., 230., length(vWp.xz)) * .92);";
  { const SZ = 520, G = 170, p = [], ix = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const x = (i / G - 0.5) * SZ, z = (j / G - 0.5) * SZ; p.push(x, groundH(x, z), z); }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, UG);
      sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = "varying vec3 vWp; uniform sampler2D uHt; uniform vec3 uHaze; uniform float uNight;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  { vec2 p = vWp.xz; vec3 a = texture2D(uHt, p * .0047).rgb, b = texture2D(uHt, p * .031 + .3).rgb, c = texture2D(uHt, p * .23 + .7).rgb;
    vec3 g = mix(vec3(.026, .075, .010), vec3(.095, .155, .018), smoothstep(.25, .75, a.r));                       // darker and lighter grass, in wide patches
    g = mix(g, vec3(.17, .16, .035), smoothstep(.56, .78, b.r) * .5);                                           // drier places
    g *= .62 + .76 * c.g;                                                                                        // tufts
    float fl = smoothstep(.74, .84, c.b) * smoothstep(.42, .60, b.g);                                           // flowers, in drifts: gold on the one side, rose on the other
    g = mix(g, mix(vec3(.95, .50, .04), vec3(.95, .13, .26), smoothstep(-6., 6., p.x)), fl * .9);
    float fld = smoothstep(58., 80., length(p)), k = floor(a.g * 5.);                                           // farther off, fields
    g = mix(g, mix(g, vec3(.16, .15, .035) + vec3(.03, .0, .0) * mod(k, 3.), .32) * (.96 + .08 * sin(dot(p, vec2(cos(k * 2.1), sin(k * 2.1))) * 1.6)), fld * step(1.5, mod(k + 1., 3.)));
    diffuseColor.rgb = g * mix(vec3(1.), vec3(.62, .86, 1.25), uNight); }`)
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n  " + hazeFrag); };
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); }
  // the sky, for where the look reaches past the hills
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uHaze: U.uHaze, uNight: U.uNight },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o; uniform vec3 uHaze; uniform float uNight;
void main() { float e = normalize(vP).y; o = vec4(mix(uHaze, mix(vec3(.30, .46, .85), vec3(.030, .045, .16), uNight), smoothstep(0., .5, e)), 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ----- the two tracks: a bed of gravel, sleepers, rails
  { const NS = 700, p = [], ix = [], uv = [];                                                // the bed: flat on top, sloping down to the grass at both sides
    for (let i = 0; i <= NS; i++) { const s = PER * i / NS; [[-2.15, -0.06], [-1.62, TOP], [1.62, TOP], [2.15, -0.06]].forEach(([o, y], k) => { const a = at(s, o); p.push(a.x, y, a.z); uv.push(s / 5, k / 3 * 0.8); }); }
    for (let i = 0; i < NS; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = a + 1, c = a + 4, d = c + 1; ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals();
    const bm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    bm.onBeforeCompile = sh => { sh.uniforms.uHt = UG.uHt; sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = "varying vec3 vWp; uniform sampler2D uHt;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  { vec3 a = texture2D(uHt, vWp.xz * .83).rgb, b = texture2D(uHt, vWp.xz * 2.9 + .37).rgb;
    diffuseColor.rgb = mix(vec3(.050, .040, .032), vec3(.26, .215, .17), smoothstep(.2, .8, a.g * .6 + b.b * .4)) * (.75 + .5 * b.g); }`); };
    const bed = new THREE.Mesh(g, bm); bed.receiveShadow = true; bed.frustumCulled = false; root.add(bed);
    const rp = [], ri = [], GA = 0.30, RW = 0.045, RH = 0.11; let base = 0;                    // four rails, each a strip with a top and two sides
    for (const off of [OFF - GA, OFF + GA, -OFF - GA, -OFF + GA]) { for (let i = 0; i <= NS; i++) { const s = PER * i / NS; for (const [o, y] of [[-RW, TOP + 0.03], [-RW, TOP + RH], [RW, TOP + RH], [RW, TOP + 0.03]]) { const a = at(s, off + o); rp.push(a.x, y, a.z); } }
      for (let i = 0; i < NS; i++) for (let k = 0; k < 3; k++) { const a = base + i * 4 + k, b = a + 1, c = a + 4, d = c + 1; ri.push(a, b, c, b, d, c); } base += (NS + 1) * 4; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rp), 3)); rg.setIndex(ri); rg.computeVertexNormals();
    const rails = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.40, 0.41, 0.45), roughness: 0.34, metalness: 0.9, envMapIntensity: 0.6, side: THREE.DoubleSide })); rails.frustumCulled = false; root.add(rails);
    const NSL = Math.round(PER / 0.52), sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.07, 0.17), new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(0.085, 0.055, 0.035) }), NSL * 2), m = new M4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new V3(1, 1, 1), pv = new V3();
    for (let k = 0; k < 2; k++) for (let i = 0; i < NSL; i++) { const a = at(PER * i / NSL, k ? -OFF : OFF); e.set(0, Math.atan2(a.tx, a.tz), 0); q.setFromEuler(e); m.compose(pv.set(a.x, TOP + 0.03, a.z), q, one); sl.setMatrixAt(k * NSL + i, m); }
    sl.instanceMatrix.needsUpdate = true; sl.frustumCulled = false; sl.receiveShadow = true; root.add(sl); }

  // ----- the trains: an engine and two coaches each. Built of plain shapes, each with its own colour; what is painted takes the train's colour; wheels turn
  const T = (x, y, z, rx, ry, rz, sc) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), sc ? new V3(sc[0], sc[1], sc[2]) : new V3(1, 1, 1));
  const merge = parts => { const pos = [], nor = [], tint = [], flag = [], ax = [], idx = []; let base = 0; const v = new V3(), nm = new THREE.Matrix3();
    for (const P of parts) { const gp = P.g.attributes.position, gn = P.g.attributes.normal; nm.getNormalMatrix(P.m); const w = P.wheel || [0, 0, 0];
      for (let i = 0; i < gp.count; i++) { v.fromBufferAttribute(gp, i).applyMatrix4(P.m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        tint.push(P.tint[0], P.tint[1], P.tint[2]); flag.push(P.paint || 0, P.glow || 0, w[2], P.part || 0); ax.push(w[0], w[1]); }
      const gi = P.g.index; for (let i = 0; i < gi.count; i++) idx.push(base + gi.getX(i)); base += gp.count; }
    const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); out.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3));
    out.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(tint), 3)); out.setAttribute("aFlag", new THREE.BufferAttribute(new Float32Array(flag), 4)); out.setAttribute("aAx", new THREE.BufferAttribute(new Float32Array(ax), 2)); out.setIndex(idx); return out; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (rt, rb, h, n) => new THREE.CylinderGeometry(rt, rb, h, n || 16), ball = r => new THREE.SphereGeometry(r, 14, 10), RX = Math.PI / 2, RZ = Math.PI / 2;
  const DARK = lin([0.13, 0.13, 0.15]), BRASS = lin([0.98, 0.80, 0.42]), RED = lin([0.62, 0.12, 0.10]), WHITE = [1, 1, 1], STEEL = lin([0.72, 0.73, 0.78]);
  const wheels = (zs, r, parts) => { for (const z of zs) for (const x of [-0.43, 0.43]) { const w = [r, z, r];
    parts.push({ g: cyl(r, r, 0.09, 18), m: T(x, r, z, 0, 0, RZ), tint: DARK, wheel: w }, { g: cyl(r * 0.36, r * 0.36, 0.11, 10), m: T(x, r, z, 0, 0, RZ), tint: BRASS, wheel: w },
      { g: box(0.025, r * 1.7, r * 0.26), m: T(x * 1.115, r, z), tint: BRASS, wheel: w }, { g: box(0.025, r * 0.26, r * 1.7), m: T(x * 1.115, r, z), tint: BRASS, wheel: w }); } return parts; };
  const engGeo = merge(wheels([-0.86, -0.05, 0.76], 0.27, [
    { g: box(0.92, 0.12, 2.6), m: T(0, 0.46, 0), tint: DARK },
    { g: cyl(0.34, 0.34, 1.55, 22), m: T(0, 0.88, 0.30, RX), tint: WHITE, paint: 1 },               // the boiler
    { g: cyl(0.355, 0.355, 0.05, 22), m: T(0, 0.88, -0.10, RX), tint: BRASS }, { g: cyl(0.355, 0.355, 0.05, 22), m: T(0, 0.88, 0.55, RX), tint: BRASS },      // its bands
    { g: cyl(0.36, 0.36, 0.26, 22), m: T(0, 0.88, 1.17, RX), tint: DARK },                         // the smokebox
    { g: cyl(0.135, 0.10, 0.44, 12), m: T(0, 1.40, 1.12), tint: DARK }, { g: cyl(0.16, 0.16, 0.05, 12), m: T(0, 1.63, 1.12), tint: BRASS },                      // the chimney
    { g: ball(0.17), m: T(0, 1.22, 0.42), tint: BRASS }, { g: cyl(0.035, 0.035, 0.22, 8), m: T(0, 1.30, -0.22), tint: BRASS }, { g: ball(0.05), m: T(0, 1.42, -0.22), tint: BRASS },
    { g: cyl(0.014, 0.014, 1.5, 6), m: T(-0.37, 1.02, 0.30, RX), tint: STEEL }, { g: cyl(0.014, 0.014, 1.5, 6), m: T(0.37, 1.02, 0.30, RX), tint: STEEL },                                           // the dome
    { g: box(0.88, 0.94, 0.80), m: T(0, 0.98, -0.86), tint: WHITE, paint: 1, part: 6 },             // the cab
    { g: cyl(0.55, 0.55, 1.0, 20), m: T(0, 1.45, -0.86, RX, 0, 0, [1, 1, 0.30]), tint: DARK },
    { g: box(0.94, 0.20, 0.10), m: T(0, 0.48, 1.33), tint: RED },
    { g: ball(0.095), m: T(0, 1.02, 1.31), tint: WHITE, glow: 1 },                                  // the lamp
    { g: box(0.03, 0.055, 1.74), m: T(-0.505, 0.27, -0.05), tint: STEEL, part: 7, wheel: [0.13, 0.27, 0] }, { g: box(0.03, 0.055, 1.74), m: T(0.505, 0.27, -0.05), tint: STEEL, part: 7, wheel: [0.13, 0.27, 0] },     // the rods that join the wheels
  ]));
  const coachGeo = merge(wheels([-0.70, 0.70], 0.21, [
    { g: box(0.90, 0.10, 2.25), m: T(0, 0.40, 0), tint: DARK },
    { g: box(0.88, 0.80, 2.15), m: T(0, 0.85, 0), tint: WHITE, paint: 1, part: 5 },
    { g: cyl(0.52, 0.52, 2.3, 22), m: T(0, 1.25, 0, RX, 0, 0, [1, 1, 0.36]), tint: DARK },
  ]));
  const vmat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.15, envMapIntensity: 1.2 });
  vmat.onBeforeCompile = sh => { sh.uniforms.uNight = U.uNight;
    const VARY = "varying vec3 vTint; varying vec4 vFlag; varying vec3 vObj; varying vec3 vCol; varying vec3 vNo;\n";
    sh.vertexShader = "attribute vec3 aTint; attribute vec4 aFlag; attribute vec2 aAx; attribute vec3 aCol; attribute float aRoll;\n" + VARY +
      sh.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
  float wa = aFlag.z > 0. ? aRoll / aFlag.z : 0., wc = cos(wa), ws = sin(wa);
  objectNormal.yz = vec2(objectNormal.y * wc - objectNormal.z * ws, objectNormal.y * ws + objectNormal.z * wc);`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
  if (aFlag.w > 6.5) { float ra = aRoll / aAx.y; transformed.yz -= aAx.x * vec2(cos(ra), sin(ra)); }
  else if (aFlag.z > 0.) { vec2 d = transformed.yz - aAx; transformed.yz = aAx + vec2(d.x * wc - d.y * ws, d.x * ws + d.y * wc); }
  vTint = aTint; vFlag = aFlag; vObj = position; vCol = aCol; vNo = normal;`);
    sh.fragmentShader = "uniform float uNight;\n" + VARY + "float win;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  vec3 base = vTint * (vFlag.x > .5 ? vCol : vec3(1.)); win = 0.;
  if (abs(vNo.x) > .5) {
    if (vFlag.w > 4.5 && vFlag.w < 5.5) { if (vObj.y > .80) base = vec3(.92, .82, .60); if (abs(vObj.y - .80) < .02) base = vec3(.9, .62, .22);          // the coach: cream above the waist, a line of brass, windows
      win = step(.88, vObj.y) * step(vObj.y, 1.13) * step(abs(fract(vObj.z * 1.9 + .5) - .5), .33) * step(abs(vObj.z), .98); }
    if (vFlag.w > 5.5) win = step(1.04, vObj.y) * step(vObj.y, 1.32) * step(abs(vObj.z + .86), .26);                                                      // the cab's window
  }
  base = mix(base, vec3(.02, .03, .045), win);
  diffuseColor.rgb = base;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .08, win);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(1., .66, .30) * win * (.10 + 2.3 * uNight) + vec3(1., .86, .60) * step(.5, vFlag.y) * (1.2 + 5. * uNight);`); };
  vmat.customProgramCacheKey = () => "trains";
  const mkFleet = (geo, n, cols) => { const g = geo.clone(), col = new Float32Array(n * 3), roll = new Float32Array(n); cols.forEach((c, i) => col.set(c, i * 3));
    g.setAttribute("aCol", new THREE.InstancedBufferAttribute(col, 3)); const ra = new THREE.InstancedBufferAttribute(roll, 1); ra.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aRoll", ra);
    const m = new THREE.InstancedMesh(g, vmat, n); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); return { m, roll, ra }; };
  const GOLD = lin([1, 0.66, 0.10]), ROSE = lin([0.96, 0.30, 0.44]);
  const engines = mkFleet(engGeo, 2, [GOLD, ROSE]), coaches = mkFleet(coachGeo, 4, [GOLD, GOLD, ROSE, ROSE]);
  const mtx = new M4(), qv = new THREE.Quaternion(), ev = new THREE.Euler(), pv = new V3(), ONE = new V3(1, 1, 1);
  // a vehicle stands on the line with its two ends: hb is half the distance between them
  const stand = (fleet, k, s, off, hb) => { const a = at(s + hb, off), b = at(s - hb, off), yaw = Math.atan2(a.x - b.x, a.z - b.z);
    ev.set(0, yaw, 0); qv.setFromEuler(ev); mtx.compose(pv.set((a.x + b.x) / 2, TOP + RHT, (a.z + b.z) / 2), qv, ONE); fleet.m.setMatrixAt(k, mtx); fleet.roll[k] = s; return [(a.x + b.x) / 2, (a.z + b.z) / 2, yaw]; };
  const RHT = 0.11;

  // ----- trees, in woods and alone: gold-leaved ones on the one side of the heart, ones in rose blossom on the other, green ones everywhere
  { const trunk = lin([0.30, 0.20, 0.12]);
    const mk = parts => { const pos = [], nor = [], col = [], idx = []; let base = 0; const v = new V3(), nm = new THREE.Matrix3();
      for (const P of parts) { const gp = P.g.attributes.position, gn = P.g.attributes.normal; nm.getNormalMatrix(P.m);
        for (let i = 0; i < gp.count; i++) { v.fromBufferAttribute(gp, i); if (P.lump) { const k = 1 + P.lump * (vn(v.x * 2.3 + 5, v.y * 2.3 + v.z * 1.7) - 0.5); v.multiplyScalar(k); } v.applyMatrix4(P.m); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); const sh = P.shade ? 0.62 + 0.38 * Math.min(1, Math.max(0, (pos[pos.length - 2] - P.shade[0]) / P.shade[1])) : 1; col.push(P.c[0] * sh, P.c[1] * sh, P.c[2] * sh); }
        const gi = P.g.index; if (gi) for (let i = 0; i < gi.count; i++) idx.push(base + gi.getX(i)); else for (let i = 0; i < gp.count; i++) idx.push(base + i); base += gp.count; }
      const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); out.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); out.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3)); out.setIndex(idx); return out; };
    const S3 = (x, y, z, sx, sy, sz) => new M4().compose(new V3(x, y, z), new THREE.Quaternion(), new V3(sx, sy, sz));
    const round = mk([{ g: cyl(0.07, 0.11, 0.8, 7), m: T(0, 0.4, 0), c: trunk }, { g: new THREE.IcosahedronGeometry(1, 2), m: S3(0, 1.25, 0, 0.78, 0.74, 0.78), c: WHITE, lump: 0.5, shade: [0.6, 1.2] },
      { g: new THREE.IcosahedronGeometry(1, 1), m: S3(0.42, 0.95, 0.2, 0.46, 0.42, 0.46), c: WHITE, lump: 0.4, shade: [0.6, 1.2] }, { g: new THREE.IcosahedronGeometry(1, 1), m: S3(-0.38, 1.0, -0.25, 0.44, 0.42, 0.44), c: WHITE, lump: 0.4, shade: [0.6, 1.2] }]);
    const fir = mk([{ g: cyl(0.06, 0.09, 0.5, 6), m: T(0, 0.25, 0), c: trunk }, { g: new THREE.ConeGeometry(0.62, 0.95, 9), m: T(0, 0.82, 0), c: WHITE, shade: [0.35, 0.5] }, { g: new THREE.ConeGeometry(0.48, 0.85, 9), m: T(0, 1.36, 0), c: WHITE, shade: [0.95, 0.45] }, { g: new THREE.ConeGeometry(0.32, 0.75, 9), m: T(0, 1.88, 0), c: WHITE, shade: [1.5, 0.4] }]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = sh => { sh.uniforms.uHaze = U.uHaze; sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = "varying vec3 vWp; uniform vec3 uHaze;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", "#include <opaque_fragment>\n  " + hazeFrag); };
    const GREENS = [[0.16, 0.36, 0.10], [0.22, 0.44, 0.12], [0.12, 0.30, 0.12], [0.30, 0.46, 0.13]].map(lin), FIRS = [[0.07, 0.24, 0.13], [0.09, 0.28, 0.15]].map(lin), AUT = [[1, 0.66, 0.12], [0.98, 0.52, 0.10], [1, 0.78, 0.26]].map(lin), BLO = [[1, 0.52, 0.62], [0.98, 0.40, 0.54], [1, 0.70, 0.76]].map(lin);
    const R = [], F = []; let k = 0;
    while (R.length + F.length < 330 && k < 6000) { k++; const b = k * 3.7 + 11, ring = hsh(b) < 0.72, r = ring ? 0 : 60 + 120 * hsh(b + 1), a = hsh(b + 2) * 6.2832;
      let x, z; if (ring) { const o = at(hsh(b + 3) * PER, 0), d = (hsh(b + 4) < 0.8 ? 1 : -1) * (6.4 + 26 * Math.pow(hsh(b + 5), 1.6)); x = o.x + o.tz * SIDE * d; z = o.z - o.tx * SIDE * d; } else { x = r * Math.cos(a); z = r * Math.sin(a); }
      const dd = far(x, z), inn = inside(x, z); if (dd < 6.2 || inn) continue;                         // none on the line, and the heart itself is kept clear
      if (vn(x * 0.06 + 20, z * 0.06 + 4) < 0.36 && hsh(b + 6) < 0.8) continue;                                      // in woods, with glades between
      const isFir = hsh(b + 7) < 0.26, s = (isFir ? 1.5 : 1.35) * (0.75 + 0.9 * hsh(b + 8)) * (dd < 7 ? 0.8 : 1), spec = hsh(b + 9) < 0.42 && !isFir, pal = isFir ? FIRS : spec ? (x < 0 ? AUT : BLO) : GREENS;
      (isFir ? F : R).push({ x, y: groundH(x, z) - 0.03, z, s, rot: hsh(b + 10) * 6.28, c: pal[k % pal.length] }); }
    for (const [geo, list] of [[round, R], [fir, F]]) { const im = new THREE.InstancedMesh(geo, mat, list.length), col = new THREE.Color();
      list.forEach((t, i) => { ev.set(0, t.rot, 0); qv.setFromEuler(ev); mtx.compose(pv.set(t.x, t.y, t.z), qv, new V3(t.s, t.s * (0.9 + 0.25 * hsh(i * 1.9)), t.s)); im.setMatrixAt(i, mtx); im.setColorAt(i, col.setRGB(t.c[0], t.c[1], t.c[2])); });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; root.add(im); } }

  // ----- lamps along the line (gold ones up the one side of the heart, rose ones up the other), and small lights on the grass that write the two letters. Each has its own moment to come on
  const LAMPS = [], NL = Math.round(PER / 3.5);
  for (let i = 0; i < NL; i++) { const s = PER * (i + 0.5) / NL, a = at(s, 2.75), d = Math.min(s, PER - s) / (PER / 2), w = sm((a.x + 5) / 10);       // d: 0 at the tip, 1 at the notch
    LAMPS.push({ x: a.x, z: a.z, h: 1.15, r: 0.12, glow: 7.5, c: lin([1, mix(0.60, 0.30, w), mix(0.16, 0.42, w)]), on: T_J + 0.7 + d * (T_GLOW - 2.6 - T_J) }); }
  const NLAMP = LAMPS.length;
  { const through = (pts, per) => { const out = [], n = pts.length;
      for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
        for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
      out.push(pts[n - 1].slice()); return out; };
    const LM = [[-0.46, -0.50], [-0.46, 0.50], [0, -0.10], [0.46, 0.50], [0.46, -0.50]];
    const LS = through([[0.36, 0.34], [0.20, 0.50], [-0.12, 0.52], [-0.36, 0.36], [-0.32, 0.10], [0, -0.01], [0.31, -0.13], [0.37, -0.37], [0.13, -0.53], [-0.17, -0.51], [-0.38, -0.34]], 10);
    const SZ = 10.5, STEP = 0.82;
    for (const [L, cx, c] of [[LM, -8.1 * HS, lin([1, 0.62, 0.16])], [LS, 8.1 * HS, lin([1, 0.30, 0.42])]]) { const cz = -6.3 * HS, seg = [0]; for (let i = 1; i < L.length; i++) seg.push(seg[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) * SZ);
      const n = Math.round(seg[seg.length - 1] / STEP); let j = 0;
      for (let i = 0; i <= n; i++) { const s = seg[seg.length - 1] * i / n; while (j < L.length - 2 && seg[j + 1] < s) j++; const f = (s - seg[j]) / (seg[j + 1] - seg[j] || 1);
        LAMPS.push({ x: cx + mix(L[j][0], L[j + 1][0], f) * SZ, z: cz - mix(L[j][1], L[j + 1][1], f) * SZ, h: 0.16, r: 0.15, glow: 2.3, c, on: T_GLOW - 2.3 + 2.1 * i / n }); } } }
  const NLT = LAMPS.length;
  const ENGP = new THREE.BufferAttribute(new Float32Array(6), 3); ENGP.setUsage(THREE.DynamicDrawUsage);
  const UL = { uTs: U.uTs, uBeat: U.uBeat, uNight: U.uNight }, UHALO = { value: 1 };
  const lampAttrs = g => { const pos = new Float32Array(NLT * 4), col = new Float32Array(NLT * 4); LAMPS.forEach((l, i) => { pos.set([l.x, l.h, l.z, l.r], i * 4); col.set([l.c[0], l.c[1], l.c[2], l.on], i * 4); });
    g.setAttribute("aLp", new THREE.InstancedBufferAttribute(pos, 4)); g.setAttribute("aLc", new THREE.InstancedBufferAttribute(col, 4)); g.instanceCount = NLT; return g; };
  const ON = "float on = smoothstep(0., .5, uTs - aLc.a) * (1. + .55 * uBeat);";
  { const g = lampAttrs(new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, 10, 8)));                    // the bulbs
    const bulbs = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: UL,
      vertexShader: `precision highp float; in vec3 position; in vec4 aLp; in vec4 aLc; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uTs, uBeat; out vec3 vC;
void main() { ${ON} vC = mix(vec3(.16, .15, .14), aLc.rgb * 5.5 + .8, on); gl_Position = projectionMatrix * viewMatrix * vec4(aLp.xyz + position * aLp.w * (1. + .15 * on) * (aLp.y < .5 ? smoothstep(0., .3, on) : 1.), 1.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.); }` })); bulbs.frustumCulled = false; root.add(bulbs);
    const pg = new THREE.InstancedBufferGeometry().copy(new THREE.CylinderGeometry(0.03, 0.04, 1, 5)); pg.setAttribute("aLp", g.attributes.aLp); pg.instanceCount = NLAMP;       // the posts
    const posts = new THREE.Mesh(pg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3,
      vertexShader: `precision highp float; in vec3 position; in vec4 aLp; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(aLp.x + position.x, (position.y + .5) * aLp.y, aLp.z + position.z, 1.); }`,
      fragmentShader: `precision highp float; out vec4 o; void main() { o = vec4(.012, .012, .016, 1.); }` })); posts.frustumCulled = false; root.add(posts);
    const gg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)); gg.setAttribute("aLp", g.attributes.aLp); gg.setAttribute("aLc", g.attributes.aLc); gg.instanceCount = NLT;       // the light each throws on the grass
    const gsz = new Float32Array(NLT); LAMPS.forEach((l, i) => { gsz[i] = l.glow; }); gg.setAttribute("aSz", new THREE.InstancedBufferAttribute(gsz, 1));
    const pools = new THREE.Mesh(gg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: UL,
      vertexShader: `precision highp float; in vec3 position; in vec4 aLp; in vec4 aLc; in float aSz; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uTs, uBeat, uNight; out vec2 vP; out vec3 vC;
void main() { ${ON} vP = position.xy; vC = aLc.rgb * on * (.16 + 1.35 * uNight); gl_Position = projectionMatrix * viewMatrix * vec4(aLp.x + position.x * aSz, .16, aLp.z + position.y * aSz, 1.); }`,
      fragmentShader: `precision highp float; in vec2 vP; in vec3 vC; out vec4 o; void main() { float d = dot(vP, vP); o = vec4(vC * (exp(-d * 5.) + .35 * exp(-d * 1.6)) * smoothstep(1., .6, d), 1.); }` })); pools.frustumCulled = false; pools.renderOrder = 4; root.add(pools);
    const hg = new THREE.BufferGeometry(), hp = new Float32Array(NLT * 3), hc = new Float32Array(NLT * 4); LAMPS.forEach((l, i) => { hp.set([l.x, l.h, l.z], i * 3); hc.set([l.c[0], l.c[1], l.c[2], l.on], i * 4); });     // and the glow round each
    hg.setAttribute("position", new THREE.BufferAttribute(hp, 3)); hg.setAttribute("aLc", new THREE.BufferAttribute(hc, 4));
    const halos = new THREE.Points(hg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({ uPx: UHALO }, UL),
      vertexShader: `precision highp float; in vec3 position; in vec4 aLc; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uTs, uBeat, uNight, uPx; out vec3 vC;
void main() { ${ON} vec4 mv = viewMatrix * vec4(position, 1.); vC = aLc.rgb * on * (.25 + .75 * uNight); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((position.y < .5 ? 1.5 : 2.3) * (1. + .25 * uBeat) * uPx / max(-mv.z, .1), 2., 160.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); o = vec4(vC * (.9 * exp(-d * 9.) + .22 * exp(-d * 2.6)) * smoothstep(1., .5, d), 1.); }` })); halos.frustumCulled = false; halos.renderOrder = 5; root.add(halos);
    const eg = new THREE.BufferGeometry(); eg.setAttribute("position", ENGP); eg.setAttribute("aLc", new THREE.BufferAttribute(new Float32Array([1, 0.60, 0.16, 0, 1, 0.30, 0.42, 0]), 4));       // and the same glow round each engine's lamp
    const eh = new THREE.Points(eg, halos.material); eh.frustumCulled = false; eh.renderOrder = 5; root.add(eh); }

  // ----- smoke: each engine leaves puffs behind that rise and thin out; from where the two are level, the puffs are small hearts
  const NPF = 21, PUFF_DT = 0.16, pfp = new Float32Array(NPF * 2 * 3), pfd = new Float32Array(NPF * 2 * 4);
  const pfg = new THREE.BufferGeometry(); const pfpA = new THREE.BufferAttribute(pfp, 3), pfdA = new THREE.BufferAttribute(pfd, 4); pfpA.setUsage(THREE.DynamicDrawUsage); pfdA.setUsage(THREE.DynamicDrawUsage); pfg.setAttribute("position", pfpA); pfg.setAttribute("aD", pfdA);
  const UPF = { uPx: { value: 1 }, uSunC: U.uSunC };
  const puffs = new THREE.Points(pfg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: UPF,
    vertexShader: `precision highp float; in vec3 position; in vec4 aD; out vec4 vD; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uPx;
void main() { vec4 mv = viewMatrix * vec4(position, 1.); vD = aD; gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aD.x * uPx / max(-mv.z, .1), 1., 220.); }`,
    fragmentShader: `precision highp float; in vec4 vD; out vec4 o; uniform vec3 uSunC;
void main() { vec2 p = gl_PointCoord * 2. - 1.; p.y = -p.y; float a;
  vec3 c;
  if (vD.z > .5) { vec2 q = p * 1.25; q.y += .12; float x = abs(q.x), y = q.y - .62 * sqrt(x), d = length(vec2(x, y) * vec2(1., 1.05)); a = 1. - smoothstep(.66, .78, d);
    c = mix(uSunC * .62, uSunC * 1.05, clamp(.55 + .5 * p.y - .35 * p.x, 0., 1.)) * (vD.z > 1.5 ? vec3(1., .50, .62) : vec3(1., .78, .36)); c += uSunC * .35 * smoothstep(.5, .0, length(q - vec2(-.3, .25)) * 2.2); }
  else { float h = 0.; vec2 n = vec2(0.);                                                    // a puff: a few balls run together, lit from the sun's side
    for (int i = 0; i < 4; i++) { float fi = float(i), r = .52 - .07 * fi; vec2 q = (p - .36 * vec2(cos(vD.w * 20. + fi * 1.7), sin(vD.w * 31. + fi * 2.3)) * step(.5, fi)) / r; float d2 = dot(q, q); if (d2 < 1.) { float z = sqrt(1. - d2) * r; if (z > h) { h = z; n = q; } } }
    a = smoothstep(0., .34, h); vec3 nn = normalize(vec3(n, sqrt(max(0., 1. - dot(n, n))) + .2));
    c = mix(uSunC * vec3(.46, .48, .58), uSunC * 1.02, smoothstep(-.5, .9, dot(nn, vec3(-.55, .62, .56)))); }
  o = vec4(c, a * vD.y); }` }));
  puffs.frustumCulled = false; puffs.renderOrder = 6; root.add(puffs);

  // ----- the light: the low sun and the sky
  const SD = new V3(-0.62, 0.40, -0.50).normalize();
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.78, 0.52), 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; root.add(sun); root.add(sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color().setRGB(0.55, 0.70, 1), new THREE.Color().setRGB(0.30, 0.26, 0.14), 1); root.add(hemi);

  // ----- the eye's way: t; how far it keeps to the trains (1) or to a place of its own (0): x, z; how much must fit: half the width, half the height; from the side; from above; how soft what is near and far gets
  const CAM = [
    [0.0, 1, 0, 0, 4.4, 3.4, 0.55, 0.42, 0.50],
    [4.5, 1, 0, 0, 5.4, 4.0, 0.25, 0.46, 0.50],
    [5.6, 1, 0, 0, 7.5, 5.0, 0.00, 0.50, 0.45],
    [6.8, 1, 0, 0, 4.6, 3.4, -0.35, 0.44, 0.50],
    [9.4, 1, 0, 0, 5.6, 4.0, -0.15, 0.46, 0.50],
    [11.2, 1, 0, 0, 7.5, 5.0, 0.00, 0.52, 0.50],
    [T_J + 0.6, 1, 0, 0, 6.5, 4.6, 0.10, 0.56, 0.55],
    [16.0, 0.75, 0, -2.4, 15, 11, 0.05, 0.72, 1.4],
    [20.0, 0, 0, -2.4, 31, 25.5, 0.0, 0.90, 4.0],
    [T_GLOW, 0, 0, -2.4, 32, 26.2, 0.0, 0.90, 4.0],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow, fx, fz) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const cx = mix(mix(e[2], fx, e[1]), 0, wide), cz = mix(mix(e[3], fz, e[1]), -1.5, wide), az = mix(e[6], 0, wide) + 0.008 * Math.sin(t * 0.31), el = mix(e[7], 0.92, wide) + 0.004 * Math.sin(t * 0.23);
    return { pos: [cx + D * Math.cos(el) * Math.sin(az), 0.5 + D * Math.sin(el), cz + D * Math.cos(el) * Math.cos(az)], tgt: [cx, 0.5, cz], focus: D, ap: mix(e[8], 2.2, wide), wide, exp: 1, bloom: 0.20, ext: mix(Math.max(e[4], e[5] / Math.sin(el)), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const DAYH = [0.80, 0.60, 0.40], DUSKH = [0.085, 0.085, 0.21];
  function frame(st, c) {
    const t = st.t, sg = sGold(t), sr = sRose(t);
    const G = stand(engines, 0, sg, OFF, 0.8), R = stand(engines, 1, sr, -OFF, 0.8);
    stand(coaches, 0, sg - 2.55, OFF, 0.7); stand(coaches, 1, sg - 4.92, OFF, 0.7); stand(coaches, 2, sr - 2.55, -OFF, 0.7); stand(coaches, 3, sr - 4.92, -OFF, 0.7);
    ENGP.setXYZ(0, G[0] + Math.sin(G[2]) * 1.33, TOP + RHT + 1.02, G[1] + Math.cos(G[2]) * 1.33); ENGP.setXYZ(1, R[0] + Math.sin(R[2]) * 1.33, TOP + RHT + 1.02, R[1] + Math.cos(R[2]) * 1.33); ENGP.needsUpdate = true;
    for (const f of [engines, coaches]) { f.m.instanceMatrix.needsUpdate = true; f.ra.needsUpdate = true; }
    // the eye keeps to the gold one, then drops back to the rose one, then to both
    const wR = sm((t - 4.7) / 1.5) * (1 - 0.5 * sm((t - 9.6) / 1.6)), lead = 0.9;
    const fx = mix(G[0] + Math.sin(G[2]) * lead, R[0] + Math.sin(R[2]) * lead, wR), fz = mix(G[1] + Math.cos(G[2]) * lead, R[1] + Math.cos(R[2]) * lead, wR);
    const L = look(t, c.asp, st.vh, 1 / st.rn, fx, fz);
    const night = sm((t - 10.5) / 11), beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    U.uNight.value = night; U.uTs.value = t; U.uBeat.value = beat;
    U.uHaze.value.set(mix(DAYH[0], DUSKH[0], night), mix(DAYH[1], DUSKH[1], night), mix(DAYH[2], DUSKH[2], night));
    const day = 1 - night;
    sun.intensity = 3.4 * Math.pow(day, 1.25) + 0.10; sun.color.setRGB(1, mix(0.50, 0.78, day), mix(0.26, 0.52, day));
    hemi.intensity = mix(2.3, 1.9, day); hemi.color.setRGB(mix(0.30, 0.55, day), mix(0.31, 0.70, day), mix(0.66, 1, day)); hemi.groundColor.setRGB(mix(0.10, 0.30, day), mix(0.07, 0.26, day), mix(0.16, 0.14, day));
    scene.environmentIntensity = mix(0.30, 1, day);
    U.uSunC.value.set(mix(0.42, 1.25, day), mix(0.44, 1.08, day), mix(0.62, 0.90, day));
    // the lamp that gives the shadows is aimed at what the eye looks at, and its shadows are as fine as the view needs
    { const S = Math.min(50, Math.max(9, L.ext * 1.5 + 3)), tx = L.tgt[0], tz = L.tgt[2], cam = sun.shadow.camera;
      sun.target.position.set(tx, 0, tz); sun.position.set(tx + SD.x * 90, SD.y * 90, tz + SD.z * 90);
      cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 220; cam.updateProjectionMatrix(); sun.shadow.radius = Math.min(4, Math.max(1.2, 0.05 / (2 * S / 2048))); }
    // the smoke
    for (let k = 0; k < 2; k++) { const sOf = k ? sRose : sGold, off = k ? -OFF : OFF, last = Math.floor(t / PUFF_DT);
      for (let i = 0; i < NPF; i++) { const n = last - i, tb = n * PUFF_DT + (k ? 0.07 : 0), age = t - tb, o = (k * NPF + i), h1 = hsh(n * 3.1 + k * 17), h2 = hsh(n * 5.3 + k * 29 + 1);
        const sb = sOf(tb), a = at(sb + 1.12, off), life = 3.2, u = age / life, heart = tb > T_J - 0.05;
        pfp[o * 3] = a.x + (h1 - 0.5) * 0.25 + age * 0.35 * (h2 - 0.3); pfp[o * 3 + 1] = TOP + RHT + 1.72 + 1.25 * age * (1 - 0.12 * age) + 0.3 * Math.sqrt(Math.max(0, age)); pfp[o * 3 + 2] = a.z + (h2 - 0.5) * 0.25 + age * 0.2 * (h1 - 0.5);
        pfd[o * 4] = (heart ? 0.6 : 0.42) + (heart ? 0.75 : 1.35) * Math.sqrt(Math.max(0, u)); pfd[o * 4 + 1] = age < 0 || u > 1 || (heart && (n & 1)) ? 0 : sm(age / 0.10) * (1 - sm((u - 0.25) / 0.75)) * (heart ? 0.95 : 0.85); pfd[o * 4 + 2] = heart ? (k ? 2 : 1) : 0; pfd[o * 4 + 3] = h1; } }
    pfpA.needsUpdate = true; pfdA.needsUpdate = true; UPF.uPx.value = c.pxq / KQ; UHALO.value = c.pxq / KQ;
    L.exp = mix(1.0, 1.28, night) * Math.min(1, 0.25 + t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, depthCoc: true, edge: [1, 0.84, 0.70], last: null, T: { T_J, T_GLOW, T_BEAT }, count: NLT, root };
}

// ---------- the umbrellas: a scene in three dimensions on the stage
// A paved square at night in the rain, street lamps round it, the stones wet and mirroring. Nobody is there: a gold umbrella floats across it alone, a little above the stones;
// a rose one floats across it alone from another side. They meet in the middle and stop, and then they turn round each other, slowly, a dance in the rain. Others come in out of the dark,
// one after another, umbrellas of every gold and every rose, and gather round the two; the eye rises until it looks down on the square: they stand in a heart, gold on the one half and rose
// on the other. Drops of light on the stones write an M and an S, and with each beat a ring of light runs out over the wet square.
function makeUmbrellas(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const lin = c => c.map(v => Math.pow(v, 2.2));
  const V3 = THREE.Vector3;

  // ----- the moments of the story, and the sizes of things (one unit is about a metre)
  const T_J = 12.8, T_GLOW = 24.4, T_BEAT = 26.05;
  const RBEAD = 7.9, HW = 5.6, CZ = 0.8, V = 1.12, T_STOP = T_J - 0.35, TD0 = 14.0, TD1 = 21.7, RP = 0.74, RQ = 0.64, RH = 0.76, RC = 0.585, DUR = 6.0, LEN = 13;
  const HY = 0.60, RIM = 0.52, TH = 1.12, HC = 0.42;         // how high the pole is held (nobody holds it), how far above that the canopy's rim; the canopy's shape
  function track(K, t) {
    const n = K.length; if (t <= K[0][0]) return K[0]; if (t >= K[n - 1][0]) return K[n - 1];
    let k = 0; while (K[k + 1][0] < t) k++;
    const a = K[Math.max(0, k - 1)], b = K[k], c = K[k + 1], d = K[Math.min(n - 1, k + 2)], h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < b.length; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]), dl = C - B;
      let m1 = k === 0 ? 0 : (C - A) / (c[0] - a[0]) * h, m2 = k === n - 2 ? 0 : (D - B) / (d[0] - b[0]) * h;
      // no overshoot: a slope never points away from the step it belongs to, and is never more than three times as steep
      const cl = m => dl === 0 || m * dl <= 0 ? 0 : Math.abs(m) > 3 * Math.abs(dl) ? 3 * dl : m; m1 = cl(m1); m2 = cl(m2);
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2; out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }

  // ----- the heart's outline: half as wide as 1, its middle at the origin, its tip towards +z; points evenly spaced, from the notch down the right side to the tip and up the left again
  const NO = 240;
  const resample = (P, n) => { const m = P.length, cum = [0]; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const out = []; let k = 0; for (let j = 0; j < n; j++) { const s = cum[m] * j / n; while (cum[k + 1] < s) k++; const a = P[k], b = P[(k + 1) % m], u = (s - cum[k]) / (cum[k + 1] - cum[k] || 1); out.push([mix(a[0], b[0], u), mix(a[1], b[1], u)]); } return out; };
  const OUT = (() => { let P = []; const M = 1440;
    for (let i = 0; i < M; i++) { const a = 2 * Math.PI * i / M, s = Math.sin(a); P.push([s * s * s, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16]); }
    P = resample(P, 480);
    for (let it = 0; it < 6; it++) { const Q = P.map((p, i) => { const a = P[(i + 479) % 480], b = P[(i + 1) % 480]; return [0.25 * a[0] + 0.5 * p[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * p[1] + 0.25 * b[1]]; }); Q[0][0] = 0; P = Q; }
    P = resample(P, NO);
    const iT = NO / 2; P[iT][0] = 0;
    for (let i = 1; i < iT; i++) P[NO - i] = [-P[i][0], P[i][1]];
    return P.map((p, i) => { const a = P[(i + NO - 1) % NO], b = P[(i + 1) % NO], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz); return { x: p[0], z: p[1], nx: -tz / l, nz: tx / l }; });
  })();
  if (OUT[60].nx < 0) for (const p of OUT) { p.nx = -p.nx; p.nz = -p.nz; }   // the normals point out

  const GOLD = lin([0.97, 0.63, 0.11]), ROSE = lin([0.91, 0.27, 0.44]), IVORY = lin([0.95, 0.92, 0.87]);
  const GOLDS = [[0.97, 0.63, 0.11], [0.99, 0.74, 0.24], [0.90, 0.52, 0.07], [1.0, 0.82, 0.42]].map(lin), ROSES = [[0.91, 0.27, 0.44], [0.97, 0.50, 0.60], [0.78, 0.15, 0.34], [0.99, 0.70, 0.76]].map(lin);
  
  // ----- the lamps round the square
  const LAMPS = [];
  for (const [r, n, off] of [[11.5, 6, Math.PI / 6], [24, 10, 0.314], [40, 14, 0.224]]) for (let k = 0; k < n; k++) { const a = off + 2 * Math.PI * k / n; LAMPS.push({ x: r * Math.sin(a), z: r * Math.cos(a) }); }

  // ----- the umbrellas on the square: 0 the gold one, 1 the rose one, then those that come and gather round them, each with a place on the heart
  const FIG = [{ hero: -1, R: RH, tall: 1.06, cc: GOLD, fx: -RQ, fz: CZ, ta: TD1 - 0.3 }, { hero: 1, R: RH, tall: 0.97, cc: ROSE, fx: RQ, fz: CZ, ta: TD1 - 0.3 }];
  { const pts = OUT.slice(0, NO / 2 + 1), cum = [0]; for (let i = 0; i < NO / 2; i++) cum.push(cum[i] + Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z) * HW);
    const tot = cum[NO / 2], NH = 15;
    const at = s => { let k = 0; while (k < NO / 2 - 1 && cum[k + 1] < s) k++; const a = pts[k], b = pts[k + 1], u = (s - cum[k]) / (cum[k + 1] - cum[k]); return { x: mix(a.x, b.x, u) * HW, z: mix(a.z, b.z, u) * HW, nx: mix(a.nx, b.nx, u), nz: mix(a.nz, b.nz, u) }; };
    const push = (q, sd, f) => { const k = FIG.length, h = hsh(k * 3.3 + 1); let ang = sd === 0 ? 0 : (hsh(k * 7.1 + 2) - 0.5) * 0.7, dx = 0, dz = 0;
      for (let tries = 0; tries < 12; tries++) { const l = Math.hypot(q.nx, q.nz), ca = Math.cos(ang), sa = Math.sin(ang); dx = (q.nx * ca - q.nz * sa) / l; dz = (q.nx * sa + q.nz * ca) / l;
        let ok = true; for (const L of LAMPS.slice(0, 6)) { const px = L.x - q.x, pz = L.z - q.z, s = Math.max(0, Math.min(LEN, px * dx + pz * dz)); if (Math.hypot(px - dx * s, pz - dz * s) < 1.1) ok = false; }
        if (ok) break; ang += 0.17; }
      FIG.push({ hero: 0, R: RC * (0.96 + 0.08 * hsh(k * 5.7)), tall: 0.93 + 0.13 * hsh(k * 9.1 + 4), cc: sd === 0 ? IVORY : (sd < 0 ? GOLDS : ROSES)[(k >> 1) % 4], fx: q.x, fz: q.z, dx, dz, ta: mix(22.7, 16.3, f) + (sd === 0 ? 0 : (h - 0.5) * 0.3), ph0: h * 6.283 }); };
    push(at(0), 0, 0); push(at(tot), 0, 1);
    for (let j = 1; j <= NH; j++) { const sl = 1.5 + (tot - 2.68) * (j - 1) / (NH - 1), f = sl / tot, q = at(sl); for (const sd of [-1, 1]) push({ x: sd * q.x, z: q.z, nx: sd * q.nx, nz: q.nz }, sd, f); } }
  const NA = FIG.length;

  // ----- the letters: drops of light on the stones, an M in the gold half and an S in the rose one
  const DROPS = [];
  { const line = (pts, STEP) => { const cum = [0]; for (let i = 0; i < pts.length - 1; i++) cum.push(cum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])); const tot = cum[pts.length - 1], n = Math.round(tot / STEP) + 1, o = []; let k = 0;
      for (let j = 0; j < n; j++) { const s = tot * j / (n - 1); while (k < pts.length - 2 && cum[k + 1] < s) k++; const u = (s - cum[k]) / (cum[k + 1] - cum[k]); o.push([mix(pts[k][0], pts[k + 1][0], u), mix(pts[k][1], pts[k + 1][1], u)]); } return o; };
    for (const sd of [-1, 1]) { const cx = sd * 2.72, zt = -2.75, zb = -0.80, hh = zb - zt, w = 1.34, L = [];
      if (sd < 0) L.push(...line([[cx - w / 2, zb], [cx - w / 2, zt], [cx, zt + hh * 0.58], [cx + w / 2, zt], [cx + w / 2, zb]], 0.262));
      else { const r = hh / 4, pts = []; for (let i = 0; i <= 24; i++) { const th = (28 + 242 * i / 24) * Math.PI / 180; pts.push([cx + r * 1.30 * Math.cos(th), zt + r - r * Math.sin(th)]); }
        for (let i = 1; i <= 24; i++) { const th = (90 - 242 * i / 24) * Math.PI / 180; pts.push([cx + r * 1.30 * Math.cos(th), zt + 3 * r - r * Math.sin(th)]); } L.push(...line(pts, 0.262)); }
      L.forEach((p, j) => DROPS.push({ x: p[0], z: p[1], c: sd < 0 ? GOLD : ROSE, t0: mix(19.3, 22.3, j / (L.length - 1)) })); } }

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);      // root: all that the wet stones mirror
  const SDL = new V3(-0.40, 0.82, 0.41).normalize();
  const U = { uT: stage.U.uT, uTs: { value: 0 }, uBeat: { value: 0 }, uGlow: { value: 0 }, uWave: { value: new THREE.Vector2(0, 0) }, uPx: { value: 1 }, uC: { value: new V3() }, uS: { value: new V3(8, 9, 8) }, uMir: { value: 1 } };
  const pick = (...k) => { const o = {}; for (const n of k) o[n] = U[n]; return o; };

  // ----- what the wet cloth of the umbrellas shows of the night: the dark, the sky's last blue, the lamps
  { const env = new THREE.Scene();
    const lit = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.016, 0.024, 0.050), side: THREE.BackSide })));
    lit(56, 56, 0, 14.5, 0, Math.PI / 2, 0, [0.16, 0.24, 0.46]);
    lit(5, 4, -29, 7, -9, 0, Math.PI / 2, [7, 4.2, 1.9]); lit(5, 4, 29, 6, 8, 0, Math.PI / 2, [6, 3.6, 1.6]); lit(5, 4, -8, 7, 29, 0, 0, [6, 3.6, 1.6]); lit(5, 4, 10, 6, -29, 0, 0, [5, 3.0, 1.4]);
    lit(56, 56, 0, -14.5, 0, Math.PI / 2, 0, [0.05, 0.045, 0.05]);
    const pm = new THREE.PMREMGenerator(stage.renderer); scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose(); stage.renderer.setRenderTarget(null);
  }

  // ----- the night round the square: dark above, the town's glow low down, far windows and lamps out of focus. The same below as above, for the stones to mirror
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: pick("uT"),
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o; uniform float uT;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() { vec3 d = normalize(vP); d.y = abs(d.y); float el = asin(clamp(d.y, 0., 1.)), az = atan(d.x, -d.z);
  vec3 c = mix(vec3(.030, .036, .066), vec3(.005, .008, .020), smoothstep(0., .75, el));
  c += vec3(.11, .060, .030) * exp(-el * 8.);
  { float N = 84., sc = N / 6.2832; vec2 g = vec2(az * sc, el * sc), id = floor(g), f = fract(g) - .5; id.x = mod(id.x, N);
    float r = h1(id), rad = mix(.20, .34, h1(id + 9.3)), dd = length(f - (vec2(h1(id + 3.1), h1(id + 5.7)) - .5) * .30);
    float on = step(.52, r) * smoothstep(.0, .03, el) * smoothstep(.34, .10, el), disc = smoothstep(rad, rad * .84, dd);
    c += on * disc * mix(vec3(1., .62, .26), vec3(.30, .40, .62), step(.80, h1(id + 1.7))) * (.60 + .40 * sin(uT * (.5 + r) + r * 30.)) * .58; }
  o = vec4(c, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; sky.visible = false; scene.add(sky);          // the eye always looks down: the night is seen only in the wet stones

  // ----- two pictures made once: the light the lamps throw on the square, and the glow that lies round those who stand in the heart
  const dataTex = (n, fn) => { const d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = fn((i + 0.5) / n * 2 - 1, (j + 0.5) / n * 2 - 1); for (let k = 0; k < 3; k++) d[(j * n + i) * 4 + k] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, c[k])))); d[(j * n + i) * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
  const PS = 52, SS = 9;
  const tPool = dataTex(256, (u, v) => { const x = u * PS, z = v * PS; let s = 0; for (const L of LAMPS) { const d2 = (x - L.x) * (x - L.x) + (z - L.z) * (z - L.z); s += 1 / Math.pow(1 + d2 / 6.5, 2.1); } return [s * 0.9, s * 0.9, s * 0.9]; });
  const tSpill = dataTex(256, (u, v) => { const x = u * SS, z = v * SS, c = [0, 0, 0];
    for (const F of FIG) { const d2 = (x - F.fx) * (x - F.fx) + (z - F.fz) * (z - F.fz), g = Math.exp(-d2 / (2 * 0.62 * 0.62)) * (F.hero ? 0.55 : 0.42), m = Math.max(F.cc[0], F.cc[1], F.cc[2]); for (let k = 0; k < 3; k++) c[k] += g * F.cc[k] / m; }
    for (const D of DROPS) { const d2 = (x - D.x) * (x - D.x) + (z - D.z) * (z - D.z), g = Math.exp(-d2 / (2 * 0.20 * 0.20)) * 0.5; for (let k = 0; k < 3; k++) c[k] += g * D.c[k] / Math.max(D.c[0], D.c[1]); }
    return c; });
  const UF = { tRefl: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, tPool: { value: tPool }, tSpill: { value: tSpill } };
  const POOL = `uniform sampler2D tPool;\nfloat poolAt(vec2 p) { float s = texture2D(tPool, p / ${(2 * PS).toFixed(1)} + .5).r; return s * s; }\n`;
  const WP = "{ vec4 w4 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n  w4 = instanceMatrix * w4;\n#endif\n  vWp = (modelMatrix * w4).xyz; }";

  // ----- the square: setts laid in rows, wet, with water standing on them here and there. They take the shadows; what they mirror is the scene drawn once more, upside down, into a picture of its own
  const groundMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  groundMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, UF, pick("uT", "uGlow", "uBeat", "uWave", "uMir"));
    sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = POOL + `varying vec3 vWp; uniform sampler2D tRefl, tSpill; uniform vec2 uRes, uWave; uniform float uT, uGlow, uBeat, uMir;
float gh1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh1(i), gh1(i + vec2(1., 0.)), f.x), mix(gh1(i + vec2(0., 1.)), gh1(i + 1.), f.x), f.y); }
// a ring where a drop has fallen: xy the way it pushes what the water mirrors, z how strong
vec3 ringAt(vec2 p, float sc, float sd) { vec2 g = p * sc, id = floor(g), f = fract(g) - .5; float h = gh1(id + sd), per = .65 + 1.1 * h, q = uT / per + gh1(id + sd + 3.7), n = floor(q), ph = q - n;
  vec2 d = f - (vec2(gh1(id + sd + n * 7.1), gh1(id + sd + 2.1 + n * 3.3)) - .5) * .36; float l = length(d), w = .030 + .035 * ph, a = (1. - ph) * (1. - ph) * smoothstep(0., .08, ph);
  float r = exp(-pow((l - ph * .30) / w, 2.)) * a * step(.38, gh1(id + sd + n * 1.9 + 4.4)); return vec3(d / max(l, 1e-4) * r, r); }
` + sh.fragmentShader
      .replace("#include <map_fragment>", `vec2 gp = vWp.xz; float gfw = max(length(dFdx(gp)), length(dFdy(gp))), gdet = 1. - smoothstep(.035, .13, gfw);
  float grow = floor(gp.y / .26); vec2 gq = vec2(gp.x / .52 + .5 * mod(grow, 2.), gp.y / .26), gid = floor(gq), gf = fract(gq);
  float gtone = gh1(gid * 1.7 + 5.), gjw = max(.014, gfw * 1.2), gseam = smoothstep(0., gjw, min(min(gf.x, 1. - gf.x) * .52, min(gf.y, 1. - gf.y) * .26)); gseam = mix(1., gseam, gdet * min(1., .02 / gjw));
  float gpud = smoothstep(.47, .62, gvn(gp * .21 + 11.) * .62 + gvn(gp * .57 + 3.) * .38);
  vec3 gcol = mix(vec3(.017, .020, .029), vec3(.040, .043, .055), mix(.5, gtone, gdet)) * (.86 + .28 * gh1(gid + 9.)) * mix(.30, 1., gseam);
  gcol *= mix(1., .72, gpud); float gfar = smoothstep(80., 34., length(gp)); float gpool = poolAt(gp);
  diffuseColor.rgb *= gcol;`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .58, .26) * gpool * 11.;")
      .replace("#include <opaque_fragment>", `{ float ndv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), fr = .15 + .85 * pow(1. - ndv, 3.);
    vec3 rg = vec3(0.); if (gfw < .05) rg = (ringAt(gp, 2.3, 0.) + ringAt(gp + 7.3, 1.35, 5.)) * (1. - smoothstep(.012, .05, gfw));
    float gn = gvn(gp * 8.); vec2 ruv = gl_FragCoord.xy / uRes + rg.xy * .016 + (vec2(gn, fract(gn * 7.31 + gtone)) - .5) * .010 * (1. - gpud) * gdet;
    vec3 rc = uMir > 0. ? textureLod(tRefl, ruv, mix(2.3, .3, gpud) + 1.2 * (1. - gseam)).rgb * uMir : vec3(0.);
    outgoingLight += rc * fr * mix(.50, 1., gpud) * mix(.6, 1., gseam);
    outgoingLight += (vec3(.30, .38, .56) * .035 + vec3(1., .62, .30) * gpool * .5 + rc * .5) * rg.z * (.25 + .5 * gpud);
    vec2 suv = gp / ${(2 * SS).toFixed(1)} + .5;
    if (uGlow > 0. && suv.x > 0. && suv.x < 1. && suv.y > 0. && suv.y < 1.) { vec3 sp = texture2D(tSpill, suv).rgb; sp *= sp; outgoingLight += (gcol * 13. + .03) * sp * uGlow * (.75 + .7 * uBeat); }
    float wv = exp(-pow((length(gp - vec2(0., ${CZ.toFixed(2)})) - uWave.x) / .45, 2.)) * uWave.y;
    outgoingLight += (gcol * 5. + .010) * vec3(1., .74, .62) * wv * 1.6;
    outgoingLight *= gfar; }
  #include <opaque_fragment>`); };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.frustumCulled = false; scene.add(ground);

  // ----- shapes
  const mk = (pos, nor, idx) => { let s = 0;     // the corners of each face are put in the order its normals ask for
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      s += (uy * vz - uz * vy) * (nor[a] + nor[b] + nor[c]) + (uz * vx - ux * vz) * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + (ux * vy - uy * vx) * (nor[a + 2] + nor[b + 2] + nor[c + 2]); }
    if (s < 0) for (let i = 0; i < idx.length; i += 3) { const q = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = q; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; };
  const surf = (nu, nv, fn, mid) => { const pos = [], nor = [], idx = [], e = 1e-3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, uc = Math.min(0.985, Math.max(0.015, u)), p = fn(u, v), a = fn(uc + e, v), b = fn(uc - e, v), c = fn(uc, v + e), d = fn(uc, v - e), o = mid(u);
      let nx = (a[1] - b[1]) * (c[2] - d[2]) - (a[2] - b[2]) * (c[1] - d[1]), ny = (a[2] - b[2]) * (c[0] - d[0]) - (a[0] - b[0]) * (c[2] - d[2]), nz = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]);
      const q = fn(uc, v), ox = q[0] - o[0], oy = q[1] - o[1], oz = q[2] - o[2]; let l = Math.hypot(nx, ny, nz);
      if (!(l > 1e-12)) { nx = ox; ny = oy; nz = oz; l = Math.hypot(nx, ny, nz) || 1; } if (nx * ox + ny * oy + nz * oz < 0) l = -l;
      pos.push(p[0], p[1], p[2]); nor.push(nx / l, ny / l, nz / l); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    return mk(pos, nor, idx); };
  const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0] + 1e-4, p[1])), n);

  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), P3 = new V3(), S3 = new V3(), UP3 = new V3(), COL = new THREE.Color();
  const dyn = (geo, mat, n, cast, recv) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !!cast; m.receiveShadow = !!recv; m.frustumCulled = false; root.add(m); return m; };
  const fixed = (geo, mat, list, cast) => { const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((q, i) => { EU.set(0, q.yaw || 0, 0, "YXZ"); QT.setFromEuler(EU); M4.compose(P3.set(q.x, q.y, q.z), QT, S3.set(q.sx, q.sy, q.sz)); m.setMatrixAt(i, M4); if (q.c) m.setColorAt(i, COL.setRGB(q.c[0], q.c[1], q.c[2])); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = !!cast; m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };

  // ----- an umbrella's canopy: eight panels between eight ribs, the cloth drawn in a little between them; its rim lies at 0, it is as wide as 1
  const NU = 6, NV = 48;
  const canopyGeo = surf(NU, NV, (u, v) => { const a = 2 * Math.PI * v, w = Math.pow(Math.abs(Math.sin(4 * a)), 1.4), r = Math.sin(u * TH) / Math.sin(TH) * (1 - 0.105 * u * u * w), y = HC * (Math.cos(u * TH) - Math.cos(TH)) / (1 - Math.cos(TH)) + 0.035 * u * u * u * w; return [r * Math.sin(a), y, r * Math.cos(a)]; }, () => [0, -0.6, 0]);
  { const col = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const rib = j % 6 === 0 ? 0.80 : 1, trim = i === NU ? 1.30 : 1, s = rib * trim * (0.94 + 0.06 * i / NU); col.push(s, s, s); } canopyGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); }
  canopyGeo.setAttribute("aT0", new THREE.InstancedBufferAttribute(new Float32Array(FIG.map(F => F.ta + 0.3)), 1));
  const canopyMat = new THREE.MeshPhysicalMaterial({ roughness: 0.58, metalness: 0, clearcoat: 0.38, clearcoatRoughness: 0.30, side: THREE.DoubleSide, vertexColors: true, envMapIntensity: 0.6 });
  canopyMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, { tPool: UF.tPool }, pick("uTs", "uGlow", "uBeat"));
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying float vOn; attribute float aT0; uniform float uTs;").replace("#include <begin_vertex>", "#include <begin_vertex>\n" + WP + "\nvOn = step(aT0, uTs);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying float vOn; uniform float uGlow, uBeat;\n" + POOL)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vec3(1., .60, .28) * poolAt(vWp.xz) * 1.1 + vOn * uGlow * (.05 + .17 * uBeat));"); };
  const canopy = dyn(canopyGeo, canopyMat, NA, true, false);
  const poleMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.10, 0.10, 0.11), metalness: 0.8, roughness: 0.35 });
  const poleGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.18, 6); poleGeo.translate(0, 0.41, 0);                   // from a little under where it is held to 1
  const pole = dyn(poleGeo, poleMat, NA, true, false);
  // the handle: a crook of dark wood at the foot of the pole
  const gripGeo = new THREE.TorusGeometry(0.055, 0.021, 8, 14, Math.PI); gripGeo.rotateZ(Math.PI); gripGeo.translate(0.055, 0, 0);
  const grip = dyn(gripGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.16, 0.085, 0.04), metalness: 0, roughness: 0.38, envMapIntensity: 0.9 }), NA, true, false);
  FIG.forEach((F, i) => canopy.setColorAt(i, COL.setRGB(F.cc[0], F.cc[1], F.cc[2]))); canopy.instanceColor.needsUpdate = true;

  // ----- the lamps: an iron post, a globe of warm light, and the glow the rain makes round it
  { const posts = LAMPS.map(L => ({ x: L.x, y: 0, z: L.z, sx: 1, sy: 1, sz: 1 }));
    fixed(lathe([[0, 0], [0.17, 0], [0.17, 0.10], [0.085, 0.22], [0.062, 0.9], [0.05, 1.0], [0.045, 3.25], [0.11, 3.34], [0.12, 3.40]], 10), new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.035, 0.038, 0.045), metalness: 0.7, roughness: 0.45 }), posts, true);
    fixed(new THREE.SphereGeometry(0.20, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(7.5, 4.3, 1.7), toneMapped: false }), LAMPS.map(L => ({ x: L.x, y: 3.58, z: L.z, sx: 1, sy: 1.08, sz: 1 })), false);
    fixed(lathe([[0.0, 3.86], [0.06, 3.84], [0.20, 3.76], [0.23, 3.73], [0.0, 3.73]].reverse(), 10), new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.035, 0.038, 0.045), metalness: 0.7, roughness: 0.45 }), posts, false);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(LAMPS.flatMap(L => [L.x, 3.58, L.z]), 3));
    const halo = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pick("uPx"),
      vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix, modelViewMatrix; uniform float uPx;
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(3.4 * uPx / gl_Position.w, 2., 420.); }`,
      fragmentShader: `precision highp float; out vec4 o;
void main() { float d = length(gl_PointCoord * 2. - 1.), a = pow(max(0., 1. - d), 2.6); o = vec4(vec3(1., .60, .27) * .55, a); }` }));
    halo.frustumCulled = false; halo.renderOrder = 5; root.add(halo); }

  // ----- the drops of light that write the letters: each comes at its own moment
  { const geo = lathe([[0, 0], [1.0, 0.0], [0.94, 0.26], [0.72, 0.52], [0.40, 0.68], [0, 0.74]], 12);
    geo.setAttribute("aT0", new THREE.InstancedBufferAttribute(new Float32Array(DROPS.map(q => q.t0)), 1));
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0, envMapIntensity: 0.8 });
    mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, pick("uTs", "uBeat"));
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aT0; uniform float uTs;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ float g = clamp((uTs - aT0) / .30, 0., 1.); g = 1. - (1. - g) * (1. - g); transformed *= g * (1. + .30 * sin(g * 3.1416)); }");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uBeat;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (2.6 + 2.6 * uBeat);"); };
    fixed(geo, mat, DROPS.map(q => ({ x: q.x, y: 0.004, z: q.z, sx: 0.088, sy: 0.088, sz: 0.088, c: q.c })), false); }

  // ----- glints: the rain on every canopy that has found its place, and on the drops of light; with each beat a wave of them goes out from the two
  { const GL = [];
    FIG.forEach((F, i) => { const y0 = (HY + RIM) * F.tall, n = F.hero ? 9 : 5; GL.push({ x: F.fx, y: y0 + HC * F.R + 0.03, z: F.fz, c: F.cc, t0: F.ta + 0.4, s: F.hero ? 0.50 : 0.40 });
      for (let k = 0; k < n; k++) { const a = hsh(i * 7.3 + k * 3.1) * 6.2832, u = 0.45 + 0.5 * hsh(i * 2.9 + k * 5.7 + 1), r = Math.sin(u * TH) / Math.sin(TH) * F.R * 0.95; GL.push({ x: F.fx + r * Math.sin(a), y: y0 + HC * F.R * (Math.cos(u * TH) - Math.cos(TH)) / (1 - Math.cos(TH)) + 0.02, z: F.fz + r * Math.cos(a), c: F.cc, t0: F.ta + 0.4 + 0.3 * hsh(k + i), s: 0.30 }); } });
    DROPS.forEach(q => GL.push({ x: q.x, y: 0.09, z: q.z, c: q.c, t0: q.t0, s: 0.36 }));
    const n = GL.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dat = new Float32Array(n * 3);
    GL.forEach((q, i) => { pos.set([q.x, q.y, q.z], i * 3); const m = Math.max(q.c[0], q.c[1], q.c[2]); col.set([mix(1, q.c[0] / m, 0.7), mix(1, q.c[1] / m, 0.7), mix(1, q.c[2] / m, 0.7)], i * 3); dat.set([q.t0, hsh(i * 3.7 + 1), q.s], i * 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(col, 3)); g.setAttribute("aD", new THREE.BufferAttribute(dat, 3));
    const m = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pick("uT", "uTs", "uGlow", "uWave", "uPx"),
      vertexShader: `precision highp float; in vec3 position; in vec3 aCol; in vec3 aD; uniform mat4 projectionMatrix, modelViewMatrix; uniform float uT, uTs, uGlow, uPx; uniform vec2 uWave; out vec3 vC; out float vA;
void main() { float on = step(aD.x + .3, uTs), tw = pow(max(0., sin(uT * (1.3 + 1.9 * aD.y) + aD.y * 40.)), 12.), wv = exp(-pow((length(position.xz - vec2(0., ${CZ.toFixed(2)})) - uWave.x) / .8, 2.)) * uWave.y;
  vA = on * (.25 + .75 * uGlow) * (.04 + .96 * tw + 1.5 * wv * uGlow); vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = max(2., aD.z * (1. + .5 * tw + .9 * wv) * uPx / gl_Position.w); }`,
      fragmentShader: `precision highp float; in vec3 vC; in float vA; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = length(p), a = pow(max(0., 1. - d), 3.) + .55 * max(0., 1. - d) * (pow(max(0., 1. - abs(p.x) * 9.), 2.) + pow(max(0., 1. - abs(p.y) * 9.), 2.)); if (vA * a < .003) discard; o = vec4(vC * 1.6, min(1., vA * a)); }` }));
    m.frustumCulled = false; m.renderOrder = 6; root.add(m); }

  // ----- the rain: thin lines that fall round the place the eye looks at
  const NR = 2200;
  const rain = (() => { const pos = new Float32Array(NR * 6), en = new Float32Array(NR * 2);
    for (let i = 0; i < NR; i++) { const a = hsh(i * 1.37 + 0.2), b = hsh(i * 2.91 + 1.1), c = hsh(i * 4.53 + 2.7); pos.set([a, b, c, a, b, c], i * 6); en[i * 2] = 0; en[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aE", new THREE.BufferAttribute(en, 1));
    const m = new THREE.LineSegments(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pick("uT", "uC", "uS"),
      vertexShader: `precision highp float; in vec3 position; in float aE; uniform mat4 projectionMatrix, viewMatrix; uniform float uT; uniform vec3 uC, uS; out float vA;
void main() { float h = fract(position.x * 37.7 + position.z * 91.3), sp = 9. + 5. * h, H = uS.y, y = fract(position.y - uT * sp / H) * H; vec2 w = uS.xz * 2.;
  vec2 xz = uC.xz + (fract((position.xz * w * 3. - uC.xz) / w + .5) - .5) * w;
  vec3 p = vec3(xz.x, y, xz.y) + vec3(.05, 1., .02) * aE * (.22 + .20 * h) * (H / 9.);
  vA = (.16 + .20 * h) * smoothstep(0., .4, y) * (.55 + .45 * aE); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `precision highp float; in float vA; out vec4 o; void main() { o = vec4(vec3(.50, .60, .86), vA); }` }));
    m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; })();

  // ----- the light: cool from high up, as a town's night sky gives it; it throws the shadows
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(0.78, 0.86, 1.0), 1.65); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; root.add(sun); root.add(sun.target);
  root.add(new THREE.HemisphereLight(new THREE.Color().setRGB(0.26, 0.36, 0.70), new THREE.Color().setRGB(0.36, 0.26, 0.20), 0.95));

  // before the scene itself is drawn: the same scene upside down, for the wet stones to show
  let rtR = null;
  function before(c) {
    if (U.uMir.value <= 0) return;                                             // from high above the wet stones show next to nothing of it
    const w = Math.ceil(c.RW / 2.6), h = Math.ceil(c.RH / 2.6);
    if (!rtR || rtR.width !== w || rtR.height !== h) { if (rtR) rtR.dispose(); rtR = new THREE.WebGLRenderTarget(w, h, { type: stage.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true }); }
    root.scale.y = -1; ground.visible = false; rain.visible = false; sky.visible = true; c.renderer.shadowMap.autoUpdate = false;       // the shadows stay as they were drawn last
    c.aim(rtR, 3, true); c.renderer.render(scene, c.camera);
    root.scale.y = 1; ground.visible = true; rain.visible = true; sky.visible = false; c.renderer.shadowMap.autoUpdate = true;
    UF.tRefl.value = rtR.texture; UF.uRes.value.set(c.RW, c.RH);
  }

  // ----- where each one is. The two come in towards the middle, slow down and stop; then they turn round each other and come to rest side by side
  const gF = tau => tau <= 0 ? 0 : tau >= 1.4 ? tau - 0.7 : tau * tau / 2.8;
  function heroAt(sd, t, o) {
    if (t < TD0) { const r = V * gF(T_STOP - t), th = 0.9 * sm(r / 7), R = RP + r; o.x = sd * R * Math.cos(th); o.z = CZ - R * Math.sin(th); o.s = r; o.mv = Math.min(1, Math.max(0, (T_STOP - t) / 1.4)); return o; }      // each comes in from its own far corner, in a bow that ends face to face
    const k = sm((t - TD0) / (TD1 - TD0)), th = Math.PI + 2 * Math.PI * k + (sd > 0 ? Math.PI : 0), R = mix(RP, RQ, sm((t - TD0) / 1.5));
    o.x = R * Math.cos(th); o.z = CZ + R * Math.sin(th); o.s = R * 2 * Math.PI * k; o.mv = Math.min(1, Math.sqrt(Math.max(0, 5 * k * (1 - k)))); return o;
  }
  const ST = { x: 0, z: 0, s: 0, mv: 0 }, ST2 = { x: 0, z: 0, s: 0, mv: 0 };
  const HP = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  function place(t, beat) {
    for (let i = 0; i < NA; i++) { const F = FIG[i]; let x, z, hx, hz, s, mv, on = 1, greet = 0, lift = 0;
      if (F.hero) { heroAt(F.hero, t, ST); x = ST.x; z = ST.z; s = ST.s; mv = ST.mv;
        if (t < TD0) { heroAt(F.hero, t + 0.3, ST2); hx = ST2.x - x; hz = ST2.z - z; if (Math.hypot(hx, hz) < 0.03) { hx = -x; hz = CZ - z; } } else { hx = -x; hz = CZ - z; }
        const tw = sm((t - TD1 + 1.2) / 1.6); if (tw > 0) { hx = mix(hx, 0, tw); hz = mix(hz, 1, tw); }                     // at the end both look the way the heart points
        greet = sm((t - T_STOP) / 0.8) * (1 - sm((t - TD0 + 0.3) / 1.0)); lift = 0.05 * greet + 0.035 * beat;
        HP[i].x = x; HP[i].y = 0.9; HP[i].z = z; }
      else { const u = (t - F.ta + DUR) / DUR, uc = Math.min(1, Math.max(0, u)), dist = LEN * Math.pow(1 - uc, 1.7), lat = 0.45 * Math.sin(dist * 0.3 + F.ph0) * sm(dist / 3);
        x = F.fx + F.dx * dist - F.dz * lat; z = F.fz + F.dz * dist + F.dx * lat; s = dist; mv = u < 1 ? Math.min(1, Math.pow(1 - uc, 0.7) * 1.7 * LEN / DUR / 1.5) : 0; on = sm(u / 0.06);
        const fc = sm((u - 0.9) / 0.25), cl = Math.hypot(F.fx, CZ - F.fz) || 1; hx = mix(-F.dx, -F.fx / cl, fc); hz = mix(-F.dz, (CZ - F.fz) / cl, fc); lift = 0.018 * beat * (u > 1 ? 1 : 0); }
      const hd = Math.atan2(hx, hz), tall = F.tall, fl = t * (1.5 + 0.5 * hsh(i * 3.9)) + i * 2.4, bob = 0.030 * Math.sin(fl) + 0.012 * mv * Math.sin(s * 3.1);
      // the umbrella floats a little above the stones, nobody under it: it leans into the way it goes and sways as it hangs; the two lean to each other when they meet
      EU.set(0.20 * mv + 0.13 * greet + 0.03 * Math.sin(fl * 0.7 + 1), hd, 0.04 * Math.sin(fl * 0.83), "YXZ"); QT.setFromEuler(EU); UP3.set(0, 1, 0).applyQuaternion(QT);
      const py = HY * tall + bob + lift, len = RIM * tall + HC * F.R + 0.07;
      M4.compose(P3.set(x + UP3.x * RIM * tall, py + UP3.y * RIM * tall, z + UP3.z * RIM * tall), QT, S3.set(F.R * on, F.R * on, F.R * on)); canopy.setMatrixAt(i, M4);
      M4.compose(P3.set(x, py, z), QT, S3.set(on, len * on, on)); pole.setMatrixAt(i, M4);
      M4.compose(P3.set(x - UP3.x * 0.18 * len, py - UP3.y * 0.18 * len, z - UP3.z * 0.18 * len), QT, S3.set(on, on, on)); grip.setMatrixAt(i, M4); }
    for (const m of [canopy, pole, grip]) m.instanceMatrix.needsUpdate = true;
  }

  // ----- the eye's way: t; how far it keeps to the one it watches (1) or to a place of its own (0): x, z; how much must fit: half the width, half the height; from the side; from above; how soft what is near and far gets; how high it looks
  const CAM = [
    [0.0, 1, 0, 0, 1.7, 1.5, 0.78, 0.40, 0.10, 0.85],
    [3.7, 1, 0, 0, 2.1, 1.8, 0.58, 0.44, 0.10, 0.85],
    [5.45, 1, 0, 0, 5.7, 4.2, 0.0, 0.92, 0.18, 0.4],
    [7.3, 1, 0, 0, 1.7, 1.5, -0.78, 0.40, 0.10, 0.85],
    [9.7, 1, 0, 0, 2.1, 1.8, -0.58, 0.44, 0.10, 0.85],
    [11.5, 0, 0, CZ, 2.9, 2.0, 0.0, 0.40, 0.10, 0.9],
    [T_J + 0.4, 0, 0, CZ, 2.3, 1.7, 0.0, 0.40, 0.10, 0.95],
    [15.8, 0, 0, 0.5, 4.2, 3.4, 0.0, 0.72, 0.14, 0.6],
    [18.6, 0, 0, 0.05, 6.5, 6.2, 0.0, 1.06, 0.20, 0.3],
    [20.8, 0, 0, 0.0, 6.7, 6.6, 0.0, 1.20, 0.22, 0.2],
    [T_GLOW, 0, 0, 0.0, 6.9, 6.8, 0.0, 1.20, 0.22, 0.2],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow, f) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const cx = mix(e[2] + e[1] * f.x, 0, wide), cz = mix(e[3] + e[1] * f.z, 0.0, wide), ty = mix(e[9], 0.2, wide), az = mix(e[6], 0, wide) + 0.006 * Math.sin(t * 0.31), el = mix(e[7], 1.24, wide) + 0.002 * Math.sin(t * 0.23);
    return { pos: [cx + D * Math.cos(el) * Math.sin(az), ty + D * Math.sin(el), cz + D * Math.cos(el) * Math.cos(az)], tgt: [cx, ty, cz], focus: D, ap: mix(e[8], 0.20, wide), wide, el, exp: 1, bloom: 0.20, ext: mix(Math.max(e[4], e[5] / Math.sin(el)), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    { const b0 = beatT - 0.654, P = 2.618; if (b0 > 0) { const t1 = b0 % P; U.uWave.value.set(t1 * 7.5, sm(t1 / 0.12) * (1 - sm(t1 / 1.25))); } else U.uWave.value.set(0, 0); }
    place(t, beat);
    // the eye keeps to the gold one, then to the rose one, then to the place where they meet
    const wR = sm((t - 4.6) / 1.7);
    const L = look(t, c.asp, st.vh, 1 / st.rn, { x: mix(HP[0].x, HP[1].x, wR), z: mix(HP[0].z, HP[1].z, wR) });
    U.uTs.value = t; U.uBeat.value = beat; U.uGlow.value = sm((t - T_GLOW + 1.0) / 1.8); U.uPx.value = c.pxq / KQ;
    U.uC.value.set(L.tgt[0], 0, L.tgt[2]); { const w = Math.max(7, L.ext * 1.7); U.uS.value.set(w, Math.max(9, w * 0.8), w); }
    // the light that gives the shadows is aimed at what the eye looks at, and its shadows are as fine as the view needs
    { const S = Math.min(11, Math.max(4, L.ext * 1.25 + 1.5)), tx = L.tgt[0], tz = L.tgt[2], cam = sun.shadow.camera;
      sun.target.position.set(tx, 0.5, tz); sun.position.set(tx + SDL.x * 40, 0.5 + SDL.y * 40, tz + SDL.z * 40);
      cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 90; cam.updateProjectionMatrix(); sun.shadow.radius = Math.min(4, Math.max(1.2, 0.05 / (2 * S / 1024))); }
    U.uMir.value = 1 - sm((L.el - 0.96) / 0.2);
    L.exp = Math.min(1, 0.25 + t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, before, depthCoc: true, edge: [1, 0.82, 0.74], last: null, T: { T_J, T_GLOW, T_BEAT }, count: NA, root };
}

// ---------- the marbles: a scene in three dimensions on the stage
// A marble run of pale wood on a table, late in the day: two long gutters come down from far off, one along each side of a round board, bend in under it and cross. A gold glass marble
// rolls down the one alone; a rose one rolls down the other alone. Each crosses over to the far side of the board and runs up a groove there, round and over, and at the top the two come
// to rest against each other. Others come racing down after them, golds down the one run and roses down the other, and line up behind the two, marble against marble, and the eye rises
// until it looks down on the board: the groove is a heart, gold on the one half and rose on the other. Small beads of glass fall into it and write an M and an S; the day goes, and the
// glass is lit from inside, and with each beat a wave of light runs down the heart from the two.
function makeMarbles(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const lin = c => c.map(v => Math.pow(v, 2.2));
  const V3 = THREE.Vector3;

  // ----- the moments of the story, and the sizes of things (a marble is 0.72 across)
  const T_J = 12.8, T_GLOW = 24.4, T_BEAT = 26.05;
  const RBEAD = 7.9, HW = 5.0, HZ = -0.5, CB = 0.6, RB = 6.75, TB = 0.30;            // the heart: half its width, where its middle is; the middle of the bead's view; the board: how wide, how thick
  const GD = 0.20, RG = 0.50, CW = Math.sqrt(RG * RG - (RG - 0.26) * (RG - 0.26)), WR = 0.53, SLOPE = 0.115, U0 = 1.75;     // the groove: how deep in the board, how round, half its width; half a gutter's width; how steep the runs are, where they leave the board
  const VH = 4.4, VF = 8.0, RH = 0.44, RM = 0.36, RI = 0.40, RL = 0.15, T_G = T_J - 1.3, TF0 = 15.0, TF1 = 22.2, T_IV = 23.0;
  function track(K, t) {
    const n = K.length; if (t <= K[0][0]) return K[0]; if (t >= K[n - 1][0]) return K[n - 1];
    let k = 0; while (K[k + 1][0] < t) k++;
    const a = K[Math.max(0, k - 1)], b = K[k], c = K[k + 1], d = K[Math.min(n - 1, k + 2)], h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < b.length; i++) {
      const lg = i === 4 || i === 5, f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]), dl = C - B;
      let m1 = k === 0 ? 0 : (C - A) / (c[0] - a[0]) * h, m2 = k === n - 2 ? 0 : (D - B) / (d[0] - b[0]) * h;
      // no overshoot: a slope never points away from the step it belongs to, and is never more than three times as steep
      const cl = m => dl === 0 || m * dl <= 0 ? 0 : Math.abs(m) > 3 * Math.abs(dl) ? 3 * dl : m; m1 = cl(m1); m2 = cl(m2);
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2; out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }

  // ----- the heart's outline: half as wide as 1, its middle at the origin, its tip towards +z; points evenly spaced, from the notch down the right side to the tip and up the left again
  const NO = 240;
  const resample = (P, n) => { const m = P.length, cum = [0]; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const out = []; let k = 0; for (let j = 0; j < n; j++) { const s = cum[m] * j / n; while (cum[k + 1] < s) k++; const a = P[k], b = P[(k + 1) % m], u = (s - cum[k]) / (cum[k + 1] - cum[k] || 1); out.push([mix(a[0], b[0], u), mix(a[1], b[1], u)]); } return out; };
  const OUT = (() => { let P = []; const M = 1440;
    for (let i = 0; i < M; i++) { const a = 2 * Math.PI * i / M, s = Math.sin(a); P.push([s * s * s, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16]); }
    P = resample(P, 480);
    for (let it = 0; it < 6; it++) { const Q = P.map((p, i) => { const a = P[(i + 479) % 480], b = P[(i + 1) % 480]; return [0.25 * a[0] + 0.5 * p[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * p[1] + 0.25 * b[1]]; }); Q[0][0] = 0; P = Q; }
    P = resample(P, NO);
    const iT = NO / 2; P[iT][0] = 0;
    for (let i = 1; i < iT; i++) P[NO - i] = [-P[i][0], P[i][1]];
    return P;
  })();

  const GOLD = lin([0.98, 0.62, 0.08]), ROSE = lin([0.93, 0.22, 0.42]), IVORY = lin([0.96, 0.93, 0.88]);
  const GOLDS = [[0.98, 0.62, 0.08], [0.99, 0.74, 0.22], [0.92, 0.50, 0.05], [1.0, 0.82, 0.40]].map(lin), ROSES = [[0.93, 0.22, 0.42], [0.97, 0.48, 0.60], [0.80, 0.12, 0.32], [0.99, 0.68, 0.76]].map(lin);

  // ----- the way a marble goes, drawn for the rose one (the gold one's is the same, left for right): down its run on the left of the board, in under the heart's tip, across to the
  // right half of the heart and up it to the notch. Kept as points 0.04 apart; y is the bottom of the groove
  const DS = 0.04;
  const PATH = (() => {
    const HALF = OUT.slice(0, NO / 2 + 1).map(p => [p[0] * HW, p[1] * HW + HZ]);            // from the notch (0) to the tip
    const cumH = [0]; for (let i = 0; i < NO / 2; i++) cumH.push(cumH[i] + Math.hypot(HALF[i + 1][0] - HALF[i][0], HALF[i + 1][1] - HALF[i][1]));
    let i1 = NO / 2; while (cumH[NO / 2] - cumH[i1] < 0.9) i1--;                            // where the groove leaves the outline to run straight on, past the tip
    const Q1 = HALF[i1], dx = HALF[i1 + 1][0] - HALF[i1 - 1][0], dz = HALF[i1 + 1][1] - HALF[i1 - 1][1], dl = Math.hypot(dx, dz), tx = dx / dl, tz = dz / dl, lam = -Q1[0] / tx;
    const C = [0, Q1[1] + lam * tz], hx = -tx, hz = -tz;                                    // where the two grooves cross, and the way the rose one goes there
    const ctrl = [[-10.5, -23], [-12.5, -18], [-11.5, -12.5], [-8.6, -8], [-7.1, -3.5], [-7.2, 0.5], [-6.9, 4.0], [-5.3, 6.5], [-3.1, 7.25], [C[0] - 2.2 * hx, C[1] - 2.2 * hz], [C[0] - 1.1 * hx, C[1] - 1.1 * hz], C, [C[0] + 1.1 * hx, C[1] + 1.1 * hz]];
    const run = []; for (let k = 0; k < ctrl.length - 2; k++) { const p0 = ctrl[Math.max(0, k - 1)], p1 = ctrl[k], p2 = ctrl[k + 1], p3 = ctrl[k + 2];
      for (let j = 0; j < 30; j++) { const t = j / 30, t2 = t * t, t3 = t2 * t, o = [0, 0]; for (let c = 0; c < 2; c++) o[c] = 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3); run.push(o); } }
    run.push(C);
    let LT = 0; for (let i = 0; i < run.length - 1; i++) LT += Math.hypot(run[i + 1][0] - run[i][0], run[i + 1][1] - run[i][1]);
    // then the board: straight to the outline, up it; the last point is where the rose one stops, as far from the middle as it is round
    const all = run.slice(); for (let i = i1; i >= 0; i--) { if (i < NO / 8 && HALF[i][0] < RH) { const a = HALF[i + 1], b = HALF[i], u = (a[0] - RH) / (a[0] - b[0]); all.push([RH, mix(a[1], b[1], u)]); break; } all.push(HALF[i]); }
    const cum = [0]; for (let i = 0; i < all.length - 1; i++) cum.push(cum[i] + Math.hypot(all[i + 1][0] - all[i][0], all[i + 1][1] - all[i][1]));
    const L = cum[all.length - 1], n = Math.floor(L / DS) + 1, X = new Float32Array(n + 1), Y = new Float32Array(n + 1), Z = new Float32Array(n + 1); let k = 0;
    for (let j = 0; j <= n; j++) { const s = Math.min(L, j * DS); while (k < all.length - 2 && cum[k + 1] < s) k++; const u = (s - cum[k]) / (cum[k + 1] - cum[k] || 1); X[j] = mix(all[k][0], all[k + 1][0], u); Z[j] = mix(all[k][1], all[k + 1][1], u); Y[j] = -GD + Math.max(0, SLOPE * (LT - s - U0)); }
    return { X, Y, Z, n, L, LT, C, HALF, hx, hz };
  })();
  // where a marble is that has gone s along its way: sd 1 the rose side (the heart's right half), -1 the gold
  function at(sd, s, o) { const q = Math.min(PATH.n - 1e-3, Math.max(0, s / DS)), j = Math.floor(q), u = q - j, X = PATH.X, Y = PATH.Y, Z = PATH.Z;
    o.x = sd * mix(X[j], X[j + 1], u); o.y = mix(Y[j], Y[j + 1], u); o.z = mix(Z[j], Z[j + 1], u);
    const a = Math.max(0, j - 2), b = Math.min(PATH.n, j + 3); o.tx = sd * (X[b] - X[a]); o.tz = Z[b] - Z[a]; return o; }
  const O = { x: 0, y: 0, z: 0, tx: 0, tz: 1 };
  const ZN = at(1, PATH.L, O).z;                       // where the two meet

  // ----- the marbles: 0 the gold one, 1 the rose one, then those that follow each, and last a white one that closes the heart at its tip
  const MB = [{ sd: -1, hero: 1, r: RH, c: GOLD, sS: PATH.L, th: T_G }, { sd: 1, hero: 1, r: RH, c: ROSE, sS: PATH.L, th: T_J }];
  { const lo = PATH.LT + 0.80, hi = PATH.L - RH - RM, N = Math.floor((hi - lo) / (2 * RM)) + 1, step = (hi - lo) / (N - 1), dt = (TF1 - TF0) / (N - 1);
    for (let k = 0; k < N; k++) for (const sd of [-1, 1]) { const i = MB.length; MB.push({ sd, hero: 0, r: RM, c: (sd < 0 ? GOLDS : ROSES)[(k + (k >> 2)) % 4], sS: hi - k * step, th: TF0 + k * dt + (sd > 0 ? dt / 2 : 0) + (hsh(i * 3.3) - 0.5) * 0.06 }); }
    MB.push({ sd: -1, hero: 0, r: RI, c: IVORY, sS: PATH.LT, th: T_IV }); }
  const NA = MB.length;
  for (const m of MB) { at(m.sd, m.sS, O); m.fx = O.x; m.fz = O.z; }

  // ----- the letters: small beads of glass that fall onto the board, an M in the gold half and an S in the rose one
  const DROPS = [];
  { const line = (pts, STEP) => { const cum = [0]; for (let i = 0; i < pts.length - 1; i++) cum.push(cum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])); const tot = cum[pts.length - 1], n = Math.round(tot / STEP) + 1, o = []; let k = 0;
      for (let j = 0; j < n; j++) { const s = tot * j / (n - 1); while (k < pts.length - 2 && cum[k + 1] < s) k++; const u = (s - cum[k]) / (cum[k + 1] - cum[k]); o.push([mix(pts[k][0], pts[k + 1][0], u), mix(pts[k][1], pts[k + 1][1], u)]); } return o; };
    for (const sd of [-1, 1]) { const cx = sd * 2.40, zt = -3.05, zb = -1.05, hh = zb - zt, w = 1.32, L = [];
      if (sd < 0) L.push(...line([[cx - w / 2, zb], [cx - w / 2, zt], [cx, zt + hh * 0.58], [cx + w / 2, zt], [cx + w / 2, zb]], 0.335));
      else { const r = hh / 4, pts = []; for (let i = 0; i <= 24; i++) { const th = (28 + 242 * i / 24) * Math.PI / 180; pts.push([cx + r * 1.30 * Math.cos(th), zt + r - r * Math.sin(th)]); }
        for (let i = 1; i <= 24; i++) { const th = (90 - 242 * i / 24) * Math.PI / 180; pts.push([cx + r * 1.30 * Math.cos(th), zt + 3 * r - r * Math.sin(th)]); } L.push(...line(pts, 0.335)); }
      L.forEach((p, j) => DROPS.push({ x: p[0], z: p[1], c: sd < 0 ? GOLD : ROSE, t0: mix(19.2, 22.4, j / (L.length - 1)) })); } }
  const ND = DROPS.length;

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const SDL = new V3(-0.26, 0.78, -0.57).normalize(), SXZ = Math.hypot(SDL.x, SDL.z), LX = SDL.x / SXZ, LZ = SDL.z / SXZ;
  const U = { uT: stage.U.uT, uTs: { value: 0 }, uBeat: { value: 0 }, uGlow: { value: 0 }, uDay: { value: 1 }, uWave: { value: new THREE.Vector2(0, 0) }, uPx: { value: 1 } };
  const pick = (...k) => { const o = {}; for (const n of k) o[n] = U[n]; return o; };

  // ----- what the glass shows of the room: a dim warm room, a tall window where the light comes from, a lamp
  { const env = new THREE.Scene();
    const lit = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.050, 0.040, 0.036), side: THREE.BackSide })));
    lit(56, 56, 0, 14.5, 0, Math.PI / 2, 0, [0.20, 0.17, 0.15]);
    lit(11, 13, -29, 9, -14, 0, Math.PI / 2, [9, 8.2, 7.0]); lit(11, 13, -12, 9, -29, 0, 0, [7, 6.2, 5.2]); lit(4, 4, 29, 8, 6, 0, Math.PI / 2, [5, 3.0, 1.4]); lit(5, 4, 6, 7, 29, 0, 0, [2.4, 1.6, 0.9]);
    lit(56, 56, 0, -14.5, 0, Math.PI / 2, 0, [0.16, 0.10, 0.06]);
    const pm = new THREE.PMREMGenerator(stage.renderer); scene.environment = pm.fromScene(env, 0.02).texture; pm.dispose(); stage.renderer.setRenderTarget(null);
  }

  // ----- two pictures made once: how far each place on the board is from the middle of a groove, and the glow that lies round the marbles and the beads when they are lit
  const dataTex = (n, d) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
  const NG = 384, SG = RB + 0.05, DM = 0.9, SS = 8;
  const tGroove = (() => { const D = new Float32Array(NG * NG).fill(DM), px = 2 * SG / NG, R = Math.ceil(DM / px) + 1;
    const stamp = (x, z) => { const ci = (x + SG) / px - 0.5, cj = (z + SG) / px - 0.5, i0 = Math.max(0, Math.floor(ci - R)), i1 = Math.min(NG - 1, Math.ceil(ci + R)), j0 = Math.max(0, Math.floor(cj - R)), j1 = Math.min(NG - 1, Math.ceil(cj + R));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i - ci) * px, (j - cj) * px); if (d < D[j * NG + i]) D[j * NG + i] = d; } };
    for (let s = PATH.LT - U0 - 2.4; s <= PATH.L; s += 0.03) { at(1, s, O); stamp(O.x, O.z); stamp(-O.x, O.z); }
    for (let i = 0; i < 6; i++) { const p = PATH.HALF[i]; if (p[0] < RH) for (let u = 0; u < 1; u += 0.2) { const q = PATH.HALF[i + 1], x = mix(p[0], q[0], u), z = mix(p[1], q[1], u); stamp(x, z); stamp(-x, z); } }
    const d = new Uint8Array(NG * NG * 4); for (let i = 0; i < NG * NG; i++) { d[i * 4] = Math.round(255 * Math.sqrt(D[i] / DM)); d[i * 4 + 3] = 255; } return dataTex(NG, d); })();
  const tSpill = (() => { const n = 256, d = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n * 2 - 1) * SS, z = ((j + 0.5) / n * 2 - 1) * SS, c = [0, 0, 0];
      for (const F of MB) { const d2 = (x - F.fx) * (x - F.fx) + (z - F.fz) * (z - F.fz), g = Math.exp(-d2 / (2 * 0.50 * 0.50)) * (F.hero ? 0.62 : 0.46), m = Math.max(F.c[0], F.c[1], F.c[2]); for (let k = 0; k < 3; k++) c[k] += g * F.c[k] / m; }
      for (const D of DROPS) { const d2 = (x - D.x) * (x - D.x) + (z - D.z) * (z - D.z), g = Math.exp(-d2 / (2 * 0.22 * 0.22)) * 0.55; for (let k = 0; k < 3; k++) c[k] += g * D.c[k] / Math.max(D.c[0], D.c[1]); }
      for (let k = 0; k < 3; k++) d[(j * n + i) * 4 + k] = Math.round(255 * Math.sqrt(Math.min(1, c[k]))); d[(j * n + i) * 4 + 3] = 255; }
    return dataTex(n, d); })();
  const NOISE = `float gh1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh1(i), gh1(i + vec2(1., 0.)), f.x), mix(gh1(i + vec2(0., 1.)), gh1(i + 1.), f.x), f.y); }
`;
  // wood: bands of grain along x, fine lines in them; a the pale tone, b the dark one
  const WOOD = `vec3 wood(vec2 p, vec3 a, vec3 b) { float n1 = gvn(vec2(p.x * .33 + 3., p.y * 2.3)), n2 = gvn(vec2(p.x * 1.7, p.y * 23.) + n1 * 3.), ring = .5 + .5 * sin((p.y * 1.9 + n1 * 2.6) * 6.2832); return mix(b, a, .50 * ring + .50 * n2) * (.90 + .20 * gvn(p * .7 + 9.)); }
`;

  // ----- the table: dark cloth, lit where the board stands and lost in the dark further off
  const groundMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  groundMat.onBeforeCompile = sh => {
    sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = "varying vec3 vWp;\n" + NOISE + sh.fragmentShader
      .replace("#include <map_fragment>", "vec2 gp = vWp.xz; float glen = length(gp);\n  diffuseColor.rgb *= vec3(.034, .085, .100) * (.80 + .40 * gvn(gp * 9.)) * (.60 + .40 * gvn(gp * 1.3 + 4.));")
      .replace("#include <opaque_fragment>", "outgoingLight *= mix(.16, 1., exp(-glen * glen / 900.)) * smoothstep(90., 34., glen);\n  #include <opaque_fragment>"); };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.y = -TB; ground.receiveShadow = true; ground.frustumCulled = false; scene.add(ground);

  // ----- the board: a round of brown wood with the grooves cut into it; the grooves are drawn, not made: the picture says how far the middle of a groove is, and the light falls on it as on a hollow
  const UF = { tGroove: { value: tGroove }, tSpill: { value: tSpill } };
  const boardMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  boardMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, UF, pick("uGlow", "uBeat", "uWave"));
    sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = `varying vec3 vWp; uniform sampler2D tGroove, tSpill; uniform vec2 uWave; uniform float uGlow, uBeat;\n` + NOISE + WOOD + sh.fragmentShader
      .replace("#include <map_fragment>", `vec2 bp = vWp.xz; vec3 bcol = wood(bp, vec3(.33, .185, .095), vec3(.175, .088, .042)); float btop = step(-.01, vWp.y), bd = 9., bin = 0.; vec2 bg = vec2(0.);
  if (btop > .5) { vec2 uv = bp / ${(2 * SG).toFixed(2)} + .5; float e = 1. / ${NG}., s0 = texture2D(tGroove, uv).r, sx = texture2D(tGroove, uv + vec2(e, 0.)).r, sz = texture2D(tGroove, uv + vec2(0., e)).r;
    bd = s0 * s0 * ${DM.toFixed(1)}; bg = vec2(sx * sx - s0 * s0, sz * sz - s0 * s0); float gl2 = length(bg); bg = gl2 > 1e-5 ? bg / gl2 : vec2(0.);
    bin = 1. - smoothstep(${(CW - 0.03).toFixed(3)}, ${(CW + 0.03).toFixed(3)}, bd);
    bcol = mix(bcol, bcol * 1.5 + .012, bin) * mix(1., .50 + .50 * smoothstep(0., ${CW.toFixed(3)}, bd), bin);
    bcol *= 1. - .30 * exp(-pow((bd - ${(CW + 0.02).toFixed(3)}) / .035, 2.)); }
  bcol *= mix(.72, 1., smoothstep(${(RB - 0.02).toFixed(2)}, ${(RB - 0.35).toFixed(2)}, length(bp)));
  diffuseColor.rgb *= bcol;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  if (bin > 0.) { float k = bin * min(1.7, bd / sqrt(max(.006, ${(RG * RG).toFixed(3)} - bd * bd))); normal = normalize((viewMatrix * vec4(normalize(vec3(-k * bg.x, 1., -k * bg.y)), 0.)).xyz); }`)
      .replace("#include <opaque_fragment>", `{ vec2 suv = bp / ${(2 * SS).toFixed(1)} + .5;
    if (uGlow > 0. && btop > .5) { vec3 sp = texture2D(tSpill, suv).rgb; sp *= sp; outgoingLight += (bcol * 2.6 + .012) * sp * uGlow * (.70 + .75 * uBeat); }
    float wv = exp(-pow((length(bp - vec2(0., ${ZN.toFixed(2)})) - uWave.x) / .5, 2.)) * uWave.y * btop;
    outgoingLight += (bcol * 2.2 + .008) * vec3(1., .76, .64) * wv; }
  #include <opaque_fragment>`); };
  { const g = new THREE.LatheGeometry([[RB, -TB], [RB, -0.05], [RB - 0.05, 0], [RB - 0.30, 0], [0, 0]].map(p => new THREE.Vector2(p[0] + 1e-4, p[1])), 128);
    const m = new THREE.Mesh(g, boardMat); m.receiveShadow = true; m.castShadow = true; m.frustumCulled = false; root.add(m); }

  // ----- shapes
  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), P3 = new V3(), S3 = new V3(), COL = new THREE.Color();
  const dyn = (geo, mat, n, cast, recv) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !!cast; m.receiveShadow = !!recv; m.frustumCulled = false; root.add(m); return m; };
  const fixed = (geo, mat, list, cast) => { const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((q, i) => { EU.set(0, q.yaw || 0, 0, "YXZ"); QT.setFromEuler(EU); M4.compose(P3.set(q.x, q.y, q.z), QT, S3.set(q.sx, q.sy, q.sz)); m.setMatrixAt(i, M4); if (q.c) m.setColorAt(i, COL.setRGB(q.c[0], q.c[1], q.c[2])); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = !!cast; m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };

  // ----- the two runs: a gutter of pale wood, a round groove along a square beam, on posts. One is made; the other is the same, left for right
  const railMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, envMapIntensity: 0.55 });
  railMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aW; varying vec2 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\n  vW = aW;");
    sh.fragmentShader = "varying vec2 vW;\n" + NOISE + WOOD + sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor.rgb *= wood(vW, vec3(.60, .40, .22), vec3(.40, .24, .12));"); };
  const postList = [];
  { const s1 = PATH.LT - U0 - GD / SLOPE, NS = Math.ceil(s1 / 0.2), pos = [], nor = [], aw = [], idx = [];
    // across the gutter: the groove (round), the two rims, the two sides, the underside; each [a, b, na, nb]: sideways, up, and the way it faces
    const strips = []; { const g = [], NAR = 9, thm = Math.acos(1 - 0.26 / RG); for (let i = 0; i <= NAR; i++) { const th = -thm + 2 * thm * i / NAR; g.push([RG * Math.sin(th), RG * (1 - Math.cos(th)), -Math.sin(th), Math.cos(th)]); } strips.push(g);
      strips.push([[-WR, 0.26, 0, 1], [-CW, 0.26, 0, 1]], [[CW, 0.26, 0, 1], [WR, 0.26, 0, 1]], [[-WR, -0.14, -1, 0], [-WR, 0.26, -1, 0]], [[WR, 0.26, 1, 0], [WR, -0.14, 1, 0]], [[WR, -0.14, 0, -1], [-WR, -0.14, 0, -1]]); }
    const fr = []; for (let i = 0; i <= NS; i++) { const s = s1 * i / NS; at(1, s, O); const tl = Math.hypot(O.tx, O.tz); fr.push({ x: O.x, y: -GD + SLOPE * (PATH.LT - s - U0), z: O.z, tx: O.tx / tl, tz: O.tz / tl, s }); }
    for (const st of strips) { const base = pos.length / 3, m = st.length;
      for (const f of fr) for (const [a, b, na, nb] of st) { const sx = f.tz, sz = -f.tx;     // to the right of the way it goes
        pos.push(f.x + sx * a, f.y + b, f.z + sz * a); nor.push(sx * na, nb, sz * na); aw.push(f.s * 0.5 + b * 0.5, a * 0.9 + (na !== 0 && nb === 0 ? b : 0) + st[0][0]); }
      for (let i = 0; i < NS; i++) for (let j = 0; j < m - 1; j++) { const p = base + i * m + j, q = p + m; idx.push(p, q, p + 1, p + 1, q, q + 1); } }
    // the right way round for each face: its corners in the order its normals ask for
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      if ((uy * vz - uz * vy) * nor[a] + (uz * vx - ux * vz) * nor[a + 1] + (ux * vy - uy * vx) * nor[a + 2] < 0) { const q = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = q; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aW", new THREE.Float32BufferAttribute(aw, 2)); g.setIndex(idx);
    for (const sx of [1, -1]) { const m = new THREE.Mesh(g, railMat); m.scale.x = sx; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
    for (let s = s1 - 1.3; s > 0.5; s -= 2.7) { at(1, s, O); const yb = -GD + SLOPE * (PATH.LT - s - U0) - 0.14, y0 = Math.hypot(O.x, O.z) < RB ? 0 : -TB; if (yb - y0 > 0.10) for (const sx of [1, -1]) postList.push({ x: sx * O.x, y: y0, z: O.z, sx: 1, sy: yb - y0 + 0.02, sz: 1 }); } }
  { const g = new THREE.CylinderGeometry(0.15, 0.15, 1, 12); g.translate(0, 0.5, 0); g.setAttribute("aW", new THREE.Float32BufferAttribute(Array.from(g.attributes.position.array).flatMap((v, i, a) => i % 3 === 0 ? [a[i + 1] * 2, Math.atan2(a[i + 2], a[i]) * 0.2] : []), 2));
    fixed(g, railMat, postList, true); }

  // ----- the marbles: glass. The light goes through one and gathers on its far side; inside is a twist of paler glass, which is how one sees it roll
  const marbleGeo = new THREE.SphereGeometry(1, 30, 20);
  marbleGeo.setAttribute("aT0", new THREE.InstancedBufferAttribute(new Float32Array(MB.map(m => m.th)), 1));
  const marbleMat = new THREE.MeshStandardMaterial({ roughness: 0.05, metalness: 0, envMapIntensity: 1.25 });
  marbleMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, pick("uTs", "uGlow", "uBeat", "uWave", "uDay"), { uSun: { value: SDL } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOb, vWn; varying float vOn, vWv; attribute float aT0; uniform float uTs; uniform vec2 uWave;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vOb = normal; vWn = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vOn = step(aT0, uTs);
  { vec3 c = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vWv = exp(-pow((length(c.xz - vec2(0., ${ZN.toFixed(2)})) - uWave.x) / 1.1, 2.)) * uWave.y; }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOb, vWn; varying float vOn, vWv; uniform float uGlow, uBeat, uDay; uniform vec3 uSun;")
      .replace("#include <color_fragment>", `#include <color_fragment>
  vec3 mTint = diffuseColor.rgb; float mNdv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.);
  { vec3 ob = normalize(vOb); float a = atan(ob.z, ob.x) + ob.y * 2.4, band = smoothstep(.50, .92, abs(sin(a * 1.5))) * (1. - ob.y * ob.y) * pow(mNdv, 1.3);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(1.), .62), band * .75) * mix(.30, .78, mNdv); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  { float thr = pow(max(dot(normalize(vWn), -uSun), 0.), 1.5), lit = vOn * uGlow;
    totalEmissiveRadiance += mTint * (thr * 1.55 * uDay + pow(mNdv, 2.2) * .22 * uDay + lit * (.20 + .26 * pow(mNdv, 1.5) + .85 * vWv + .10 * uBeat)); }`); };
  const marbles = dyn(marbleGeo, marbleMat, NA, true, false);
  MB.forEach((m, i) => marbles.setColorAt(i, COL.setRGB(m.c[0], m.c[1], m.c[2]))); marbles.instanceColor.needsUpdate = true;

  // the light a marble gathers and throws on the wood, in its own shadow
  const spotMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pick("uDay"),
    vertexShader: `varying vec2 vU; varying vec3 vC; void main() { vU = uv * 2. - 1.; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; uniform float uDay; void main() { float d = length(vU), a = pow(max(0., 1. - d), 1.7); gl_FragColor = vec4(vC * a * .95 * uDay, 1.); }` });
  const spotGeo = new THREE.PlaneGeometry(2, 2); spotGeo.rotateX(-Math.PI / 2);
  const spots = dyn(spotGeo, spotMat, NA, false, false); spots.renderOrder = 4;
  MB.forEach((m, i) => spots.setColorAt(i, COL.setRGB(m.c[0], m.c[1], m.c[2]))); spots.instanceColor.needsUpdate = true;

  // ----- the beads that write the letters
  const beadGeo = new THREE.SphereGeometry(1, 14, 10);
  beadGeo.setAttribute("aT0", new THREE.InstancedBufferAttribute(new Float32Array(DROPS.map(q => q.t0)), 1));
  const beadMat = new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0, envMapIntensity: 1.0 });
  beadMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, pick("uTs", "uGlow", "uBeat"));
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vOn; attribute float aT0; uniform float uTs;").replace("#include <begin_vertex>", "#include <begin_vertex>\n  vOn = smoothstep(0., .5, uTs - aT0);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vOn; uniform float uGlow, uBeat;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (.45 * vOn + uGlow * (1.5 + 1.6 * uBeat));"); };
  const beads = dyn(beadGeo, beadMat, ND, true, false);
  DROPS.forEach((q, i) => beads.setColorAt(i, COL.setRGB(q.c[0], q.c[1], q.c[2]))); beads.instanceColor.needsUpdate = true;

  // ----- glints: on every marble that has come to rest, and on the beads; with each beat a wave of them goes down the heart from the two
  { const GL = [];
    MB.forEach(F => { GL.push({ x: F.fx + LX * F.r * 0.42, y: -GD + F.r * 1.86, z: F.fz + LZ * F.r * 0.42, c: F.c, t0: F.th + 0.2, s: F.hero ? 0.46 : 0.36 }); });
    DROPS.forEach(q => GL.push({ x: q.x, y: RL * 2.1, z: q.z, c: q.c, t0: q.t0 + 0.5, s: 0.30 }));
    const n = GL.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dat = new Float32Array(n * 3);
    GL.forEach((q, i) => { pos.set([q.x, q.y, q.z], i * 3); const m = Math.max(q.c[0], q.c[1], q.c[2]); col.set([mix(1, q.c[0] / m, 0.7), mix(1, q.c[1] / m, 0.7), mix(1, q.c[2] / m, 0.7)], i * 3); dat.set([q.t0, hsh(i * 3.7 + 1), q.s], i * 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(col, 3)); g.setAttribute("aD", new THREE.BufferAttribute(dat, 3));
    const m = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pick("uT", "uTs", "uGlow", "uWave", "uPx"),
      vertexShader: `precision highp float; in vec3 position; in vec3 aCol; in vec3 aD; uniform mat4 projectionMatrix, modelViewMatrix; uniform float uT, uTs, uGlow, uPx; uniform vec2 uWave; out vec3 vC; out float vA;
void main() { float on = step(aD.x + .3, uTs), tw = pow(max(0., sin(uT * (1.3 + 1.9 * aD.y) + aD.y * 40.)), 12.), wv = exp(-pow((length(position.xz - vec2(0., ${ZN.toFixed(2)})) - uWave.x) / .9, 2.)) * uWave.y;
  vA = on * (.20 + .80 * uGlow) * (.05 + .95 * tw + 1.5 * wv * uGlow); vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = max(2., aD.z * (1. + .5 * tw + .9 * wv) * uPx / gl_Position.w); }`,
      fragmentShader: `precision highp float; in vec3 vC; in float vA; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = length(p), a = pow(max(0., 1. - d), 3.) + .55 * max(0., 1. - d) * (pow(max(0., 1. - abs(p.x) * 9.), 2.) + pow(max(0., 1. - abs(p.y) * 9.), 2.)); if (vA * a < .003) discard; o = vec4(vC * 1.6, min(1., vA * a)); }` }));
    m.frustumCulled = false; m.renderOrder = 6; root.add(m); }

  // ----- far lights in the room, out of focus
  { const NL = 46, pos = new Float32Array(NL * 3), dat = new Float32Array(NL * 3);
    for (let i = 0; i < NL; i++) { const a = hsh(i * 3.1 + 0.4) * 6.2832, r = 34 + 30 * hsh(i * 5.3 + 1.2); pos.set([r * Math.sin(a), 1.5 + 13 * hsh(i * 7.7 + 2.1), r * Math.cos(a)], i * 3); dat.set([hsh(i * 1.9 + 4), hsh(i * 2.3 + 5), 2.2 + 2.6 * hsh(i * 4.1 + 6)], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aD", new THREE.BufferAttribute(dat, 3));
    const m = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pick("uT", "uPx"),
      vertexShader: `precision highp float; in vec3 position; in vec3 aD; uniform mat4 projectionMatrix, modelViewMatrix; uniform float uT, uPx; out vec3 vC;
void main() { vC = mix(vec3(1., .60, .24), aD.y > .78 ? vec3(1., .36, .46) : vec3(1., .78, .46), step(.45, aD.y)) * (.55 + .45 * sin(uT * (.4 + aD.x) + aD.x * 30.)) * .30; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(aD.z * uPx / gl_Position.w, 2., 300.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { float d = length(gl_PointCoord * 2. - 1.); o = vec4(vC * (.75 + .25 * smoothstep(.55, .95, d)), smoothstep(1., .86, d)); }` }));
    m.frustumCulled = false; m.renderOrder = -5; root.add(m); }

  // ----- the light: warm and low through the window, it throws the shadows; the room gives a little back
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1.0, 0.90, 0.76), 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; root.add(sun); root.add(sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color().setRGB(0.62, 0.66, 0.82), new THREE.Color().setRGB(0.40, 0.28, 0.20), 0.80); root.add(hemi);

  // ----- where each one is. The two roll down at their ease and slow to a stop where the heart's halves join; those that follow come fast and stop against the one before
  const gF = tau => tau <= 0 ? 0 : tau >= 1.4 ? tau - 0.7 : tau * tau / 2.8;
  const HP = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  const fall = (tau, r) => {                                  // a bead: it falls, lands at 0, skips twice and lies still
    if (tau < 0) return r + 15 * tau * tau; let v = 3.4, t0 = 0;
    for (let k = 0; k < 3; k++) { const d = 2 * v / 30; if (tau < t0 + d) { const u = tau - t0; return r + v * u - 15 * u * u; } t0 += d; v *= 0.42; } return r; };
  function place(t, beat) {
    for (let i = 0; i < NA; i++) { const m = MB[i]; let s;
      if (m.hero) { s = m.sS - VH * gF(m.th - t); const tk = t - T_J; if (tk > 0) s -= 0.05 * Math.exp(-3.2 * tk) * Math.abs(Math.sin(7 * tk)) * (i === 0 ? 0.6 : 1); }
      else { const tau = m.th - t; s = tau > 0 ? m.sS - VF * tau : m.sS - 0.11 * Math.exp(7 * tau) * Math.abs(Math.sin(15 * tau)); }
      const on = s <= 0 ? 0 : sm(s / 1.6); at(m.sd, Math.max(0, s), O);
      const y = O.y + m.r + (m.hero ? 0.012 * beat : 0);
      EU.set(s / m.r, Math.atan2(O.tx, O.tz), 0, "YXZ"); QT.setFromEuler(EU);
      M4.compose(P3.set(O.x, y, O.z), QT, S3.set(m.r * on, m.r * on, m.r * on)); marbles.setMatrixAt(i, M4);
      const flat = on > 0.99 && O.y < -GD + 0.03 ? 1 : 0; EU.set(0, Math.atan2(LX, LZ), 0, "YXZ"); QT.setFromEuler(EU);
      M4.compose(P3.set(O.x - LX * m.r * 0.80, 0.006, O.z - LZ * m.r * 0.80), QT, S3.set(m.r * 0.60 * flat, 1, m.r * 0.72 * flat)); spots.setMatrixAt(i, M4);
      if (m.hero) { HP[i].x = O.x; HP[i].y = y; HP[i].z = O.z; } }
    QT.identity();
    for (let i = 0; i < ND; i++) { const q = DROPS[i], tau = t - q.t0, vis = tau > -0.8 ? 1 : 0; M4.compose(P3.set(q.x, fall(tau, RL), q.z), QT, S3.set(RL * vis, RL * vis, RL * vis)); beads.setMatrixAt(i, M4); }
    marbles.instanceMatrix.needsUpdate = true; spots.instanceMatrix.needsUpdate = true; beads.instanceMatrix.needsUpdate = true;
  }

  // ----- the eye's way: t; how far it keeps to the one it watches (1) or to a place of its own (0): x, z; how much must fit: half the width, half the height; from the side; from above; how soft what is near and far gets; how high it looks
  const CAM = [
    [0.0, 1, 0, 0, 1.7, 1.5, 0.45, 0.42, 0.10, 0.15],
    [3.7, 1, 0, 0, 2.1, 1.8, 0.05, 0.46, 0.10, 0.15],
    [5.45, 1, 0, 0, 8.0, 5.6, 0.0, 0.95, 0.20, 0.0],
    [7.3, 1, 0, 0, 1.8, 1.6, 0.35, 0.90, 0.10, 0.1],
    [9.7, 1, 0, 0, 2.2, 1.9, -0.25, 0.80, 0.10, 0.1],
    [11.5, 0, 0, ZN + 0.3, 2.9, 2.0, 0.0, 0.42, 0.10, 0.35],
    [T_J + 0.4, 0, 0, ZN, 2.0, 1.6, 0.0, 0.42, 0.10, 0.35],
    [15.8, 0, 0, -0.8, 4.6, 3.6, 0.0, 0.72, 0.14, 0.2],
    [18.6, 0, 0, 0.5, 6.4, 6.6, 0.0, 1.06, 0.20, 0.0],
    [20.8, 0, 0, 0.7, 6.5, 7.0, 0.0, 1.20, 0.22, 0.0],
    [T_GLOW, 0, 0, 0.7, 6.6, 7.1, 0.0, 1.20, 0.22, 0.0],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow, f) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const cx = mix(e[2] + e[1] * f.x, 0, wide), cz = mix(e[3] + e[1] * f.z, CB, wide), ty = mix(e[9] + e[1] * f.y, 0.1, wide), az = mix(e[6], 0, wide) + 0.006 * Math.sin(t * 0.31), el = mix(e[7], 1.24, wide) + 0.002 * Math.sin(t * 0.23);
    return { pos: [cx + D * Math.cos(el) * Math.sin(az), ty + D * Math.sin(el), cz + D * Math.cos(el) * Math.cos(az)], tgt: [cx, ty, cz], focus: D, ap: mix(e[8], 0.20, wide), wide, el, exp: 1, bloom: 0.20, ext: mix(Math.max(e[4], e[5] / Math.sin(el)), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    { const b0 = beatT - 0.654, P = 2.618; if (b0 > 0) { const t1 = b0 % P; U.uWave.value.set(t1 * 8.5, sm(t1 / 0.12) * (1 - sm(t1 / 1.35))); } else U.uWave.value.set(0, 0); }
    place(t, beat);
    // the eye keeps to the gold one, then to the rose one, then to the place where they meet
    const wR = sm((t - 4.6) / 1.7);
    const L = look(t, c.asp, st.vh, 1 / st.rn, { x: mix(HP[0].x, HP[1].x, wR), y: mix(HP[0].y, HP[1].y, wR), z: mix(HP[0].z, HP[1].z, wR) });
    // the day goes: the window's light sinks, and what is lit from inside shows
    const dusk = sm((t - 20.6) / 3.6), day = 1 - 0.78 * dusk;
    U.uTs.value = t; U.uBeat.value = beat; U.uGlow.value = sm((t - T_GLOW + 1.0) / 1.8); U.uDay.value = day; U.uPx.value = c.pxq / KQ;
    sun.intensity = 2.5 * day; hemi.intensity = 0.80 * (1 - 0.55 * dusk); scene.environmentIntensity = 1 - 0.45 * dusk;
    // the light that gives the shadows is aimed at what the eye looks at, and its shadows are as fine as the view needs
    { const S = Math.min(11, Math.max(4, L.ext * 1.25 + 1.5)), tx = L.tgt[0], tz = L.tgt[2], cam = sun.shadow.camera;
      sun.target.position.set(tx, 0.3, tz); sun.position.set(tx + SDL.x * 40, 0.3 + SDL.y * 40, tz + SDL.z * 40);
      cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 90; cam.updateProjectionMatrix(); sun.shadow.radius = Math.min(4, Math.max(1.2, 0.05 / (2 * S / 1024))); }
    L.exp = Math.min(1, 0.25 + t / 1.6);
    return L;
  }
  return { scene, camera, frame, depthCoc: true, edge: [1, 0.82, 0.70], last: null, T: { T_J, T_GLOW, T_BEAT }, count: NA, root };
}

// ---------- the home: a scene in three dimensions on the stage
// A small house in a meadow, and a road that leaves its door and comes back to it. Two lanterns hang by the door, a gold one and a rose one. At dawn the gold one leaves:
// it goes out along the road and lights the lamps that stand by it, one after another, and each takes some of its flame. Wind comes, then rain; by nightfall it is a small ember
// behind sooty glass that can hardly keep off the ground. It comes back to the door and hangs itself up beside the rose one, which has burned there steadily all day. She leans to him
// and touches him: his flame comes back, higher than it was in the morning, the soot goes, the windows of the house light up. The eye rises: the road he went is a heart with
// the house in its tip, its lamps gold up the one side and rose up the other; lights on the grass write an M and an S in it.
function makeHome(THREE, stage) {
  const KQ = stage.KQ;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const lin = c => c.map(v => Math.pow(v, 2.2));
  const V3 = THREE.Vector3, M4 = THREE.Matrix4;

  // ----- the moments of the story, and the sizes of things
  const T_OUT = 1.0, T_BACK = 14.0, T_J = 15.0, T_GLOW = 24.4, T_BEAT = 26.05;
  const HS = 1.25, RBEAD = 27.5, RT = 3.7, RN = 2.3, LS = 1.1, YF = 2.05;                              // RT: how round the heart's tip is (the house stands in it); YF: how high a lantern floats (its ring)
  function track(KEYS, t, logs) {
    const n = KEYS.length, NC = KEYS[0].length; if (t <= KEYS[0][0]) return KEYS[0]; if (t >= KEYS[n - 1][0]) return KEYS[n - 1];
    let k = 0; while (KEYS[k + 1][0] < t) k++;
    const a = KEYS[Math.max(0, k - 1)], b = KEYS[k], c = KEYS[k + 1], d = KEYS[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = logs && (i === 4 || i === 5), f = lg ? Math.log : x => x, A = f(a[i]), B = f(b[i]), C = f(c[i]), D = f(d[i]);
      let m1 = (C - A) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (D - B) / (d[0] - b[0]) * (c[0] - b[0]);
      if (k === 0) m1 = 0; if (k === n - 2) m2 = 0;
      const dl = C - B; if (dl === 0) { m1 = 0; m2 = 0; } else { if (m1 / dl < 0) m1 = 0; if (m2 / dl < 0) m2 = 0; m1 = Math.sign(dl) * Math.min(Math.abs(m1), 3 * Math.abs(dl)); m2 = Math.sign(dl) * Math.min(Math.abs(m2), 3 * Math.abs(dl)); }
      const v = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m2;
      out.push(lg ? Math.exp(v) : v);
    }
    return out;
  }
  // a value that is set at some moments and goes smoothly from one to the next
  const keyed = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return mix(K[i - 1][1], K[i][1], sm((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K[K.length - 1][1]; };

  // ----- the road: a heart on the ground (its tip towards the eye). Its notch is rounded, and its tip much more: the road goes round the house there
  const NC = 1000;
  const resample = (p, n) => { const m = p.length, len = [0]; for (let i = 1; i <= m; i++) len.push(len[i - 1] + Math.hypot(p[i % m][0] - p[i - 1][0], p[i % m][1] - p[i - 1][1]));
    const out = []; let j = 0; for (let i = 0; i < n; i++) { const s = len[m] * i / n; while (len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j] || 1), a = p[j], b = p[(j + 1) % m]; out.push([mix(a[0], b[0], f), mix(a[1], b[1], f)]); } return out; };
  let pts = []; for (let i = 0; i < 2400; i++) { const th = Math.PI + 2 * Math.PI * i / 2400, k = Math.sin(th); pts.push([16 * k * k * k * HS, -(13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th) + 2.5) * HS]); }
  pts = resample(pts, NC);
  for (let it = 0; it < 9000; it++) { const K = 5, mark = new Uint8Array(NC); let any = false;
    for (let i = 0; i < NC; i++) { const a = pts[(i - K + NC) % NC], b = pts[i], c = pts[(i + K) % NC], ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
      const cr = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); if (ab * bc * ca < 2 * (b[1] > 5 ? RT : RN) * cr) { any = true; for (let j = -10; j <= 10; j++) mark[(i + j + NC) % NC] = 1; } }
    if (!any) break;
    pts = pts.map((p, i) => { if (!mark[i]) return p; const a = pts[(i - 1 + NC) % NC], b = pts[(i + 1) % NC]; return [0.5 * p[0] + 0.25 * (a[0] + b[0]), 0.5 * p[1] + 0.25 * (a[1] + b[1])]; });
    if (it % 12 === 11) pts = resample(pts, NC); }
  pts = resample(pts, NC);
  { let ib = 0; for (let i = 0; i < NC; i++) if (pts[i][1] > pts[ib][1]) ib = i; pts = pts.slice(ib).concat(pts.slice(0, ib)); if (pts[30][0] > 0) { pts.reverse(); pts.unshift(pts.pop()); } }      // it begins at the lowest point of the tip and goes up the left side first
  let PER = 0; for (let i = 0; i < NC; i++) PER += Math.hypot(pts[(i + 1) % NC][0] - pts[i][0], pts[(i + 1) % NC][1] - pts[i][1]);
  let SIDE = 1; { let im = 0; for (let i = 0; i < NC; i++) if (pts[i][0] > pts[im][0]) im = i; const a = pts[(im - 1 + NC) % NC], b = pts[(im + 1) % NC]; SIDE = (b[1] - a[1]) > 0 ? 1 : -1; }
  // where the road is at s along it, off to the side by off (outwards)
  const at = (s, off) => { let f = ((s % PER) + PER) % PER / PER * NC; const i = Math.floor(f) % NC; f -= Math.floor(f); const a = pts[i], b = pts[(i + 1) % NC], p = pts[(i - 1 + NC) % NC], q = pts[(i + 2) % NC];
    let tx = mix(b[0] - p[0], q[0] - a[0], f), tz = mix(b[1] - p[1], q[1] - a[1], f); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    return { x: mix(a[0], b[0], f) + tz * SIDE * off, z: mix(a[1], b[1], f) - tx * SIDE * off, tx, tz }; };
  const inside = (x, z) => { let c = false; for (let i = 0, j = NC - 8; i < NC; j = i, i += 8) { const a = pts[i], b = pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const far = (x, z) => { let d = 1e9; for (let i = 0; i < NC; i += 6) d = Math.min(d, Math.hypot(pts[i][0] - x, pts[i][1] - z)); return d; };
  let ZTOP = 0; for (let i = 0; i < NC; i++) ZTOP = Math.min(ZTOP, pts[i][1]);
  // the house stands in the tip, its door towards the eye; the two lanterns hang from a beam before the door
  const ZB = pts[0][1], ZH = ZB - RT - 0.1, ZF = ZH + 1.35, ZP = ZF + 0.75, ZC = (ZB + ZTOP) / 2 + 0.6;
  const HG = [-0.43, 2.44, ZP], HR = [0.43, 2.44, ZP];

  // ----- the gold one's way: from its hook out onto the road, all the way round, and back past the rose one to its hook
  const cr3 = (P, per) => { const out = [], n = P.length;
    for (let k = 0; k < n - 1; k++) { const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1, 2].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(P[n - 1].slice()); return out; };
  const r3 = s => { const a = at(s, 0); return [a.x, YF, a.z]; }, SJ = 3.6, DS = 0.05;
  const plen = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); return l; };
  const spurOut = cr3([HG, [-0.72, 2.34, ZP + 0.85], r3(1.3), r3(2.4), r3(SJ)], 24), D0 = plen(spurOut);
  let raw = spurOut.slice(); for (let s = SJ + 0.1; s < PER - SJ; s += 0.1) raw.push(r3(s));
  raw = raw.concat(cr3([r3(PER - SJ), r3(PER - 2.4), r3(PER - 1.1), [0.62, 2.30, ZP + 0.95], [-0.20, 2.40, ZP + 0.50], HG], 24));
  const WAY = (() => { const len = [0]; for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]));
    const L = len[raw.length - 1], n = Math.ceil(L / DS), X = new Float32Array(n + 1), Y = new Float32Array(n + 1), Z = new Float32Array(n + 1); let j = 0;
    for (let i = 0; i <= n; i++) { const d = Math.min(L, i * DS); while (j < raw.length - 2 && len[j + 1] < d) j++; const f = (d - len[j]) / (len[j + 1] - len[j] || 1); X[i] = mix(raw[j][0], raw[j + 1][0], f); Y[i] = mix(raw[j][1], raw[j + 1][1], f); Z[i] = mix(raw[j][2], raw[j + 1][2], f); }
    return { X, Y, Z, L, n }; })();
  const LP = WAY.L;
  const wayAt = d => { const f = Math.min(WAY.n - 1e-4, Math.max(0, d / DS)), i = Math.floor(f), u = f - i, i0 = Math.max(0, i - 1), i1 = Math.min(WAY.n, i + 2);
    let tx = WAY.X[i1] - WAY.X[i0], tz = WAY.Z[i1] - WAY.Z[i0]; const l = Math.hypot(tx, tz) || 1; return { x: mix(WAY.X[i], WAY.X[i + 1], u), y: mix(WAY.Y[i], WAY.Y[i + 1], u), z: mix(WAY.Z[i], WAY.Z[i + 1], u), tx: tx / l, tz: tz / l }; };
  const dOf = s => D0 + (s - SJ), sOf = d => Math.min(PER - SJ, Math.max(SJ, d - D0 + SJ));
  // how far it has gone by each moment: slowly where the eye is near, quickly where it looks on from far off
  const KD = [[T_OUT, 0], [2.3, D0], [4.7, dOf(0.105 * PER)], [7.2, dOf(0.455 * PER)], [10.0, dOf(0.555 * PER)], [12.3, dOf(PER - SJ)], [T_BACK, LP]];
  const dist = t => track(KD, t)[1];
  const tOfD = d => { let a = T_OUT, b = T_BACK; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (dist(m) < d) a = m; else b = m; } return (a + b) / 2; };

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const U = { uNight: { value: 0 }, uTs: { value: 0 }, uBeat: { value: 0 }, uHaze: { value: new V3(0.8, 0.6, 0.4) }, uZen: { value: new V3(0.3, 0.46, 0.85) }, uStar: { value: 0 }, uStorm: { value: 0 }, uWet: { value: 0 }, uWind: { value: 0 } };

  // a picture of heights that tiles: the grass's mottling and the road's grain
  const HN = 256, hd = new Uint8Array(HN * HN * 4);
  { const lat = (per, seed) => { const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = hsh(i * 1.37 + seed * 71.3);
      return (x, y) => { x *= per; y *= per; const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const x0 = ix % per, x1 = (ix + 1) % per, y0 = (iy % per) * per, y1 = ((iy + 1) % per) * per; return mix(mix(g[y0 + x0], g[y0 + x1], fx), mix(g[y1 + x0], g[y1 + x1], fx), fy); }; };
    const n1 = lat(5, 1), n2 = lat(11, 2), n3 = lat(23, 3), n4 = lat(53, 4), wr = x => x - Math.floor(x);
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const u = (i + 0.5) / HN, v = (j + 0.5) / HN, o = (j * HN + i) * 4;
      hd[o] = Math.round(255 * (0.5 * n1(u, v) + 0.3 * n2(wr(u + v), wr(v - u)) + 0.2 * n3(u, v)));
      hd[o + 1] = Math.round(255 * (0.45 * n3(wr(u + v), wr(v - u)) + 0.55 * n4(u, v))); hd[o + 2] = Math.round(255 * n4(wr(u + 2 * v), wr(v - u))); hd[o + 3] = 255; } }
  const htTex = new THREE.DataTexture(hd, HN, HN, THREE.RGBAFormat); htTex.wrapS = htTex.wrapT = THREE.RepeatWrapping; htTex.magFilter = THREE.LinearFilter; htTex.minFilter = THREE.LinearMipmapLinearFilter; htTex.generateMipmaps = true; htTex.needsUpdate = true;
  // and a picture of how far each place is from the road (and from the path from the door to it)
  const SG = 27, RDN = 512, DM = 2.2, rdd = new Uint8Array(RDN * RDN * 4).fill(255);
  { const R = Math.ceil(DM / (2 * SG / RDN)) + 1, stamp = (x, z) => { const ci = Math.floor((x / SG * 0.5 + 0.5) * RDN), cj = Math.floor((z / SG * 0.5 + 0.5) * RDN);
      for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i >= RDN || j >= RDN) continue; const wx = ((i + 0.5) / RDN * 2 - 1) * SG, wz = ((j + 0.5) / RDN * 2 - 1) * SG;
        const v = Math.round(255 * Math.sqrt(Math.min(1, Math.hypot(wx - x, wz - z) / DM))), o = (j * RDN + i) * 4; if (v < rdd[o]) rdd[o] = v; } };
    for (let i = 0; i < NC; i += 2) stamp(pts[i][0], pts[i][1]);
    for (let z = ZF + 0.2; z < ZB; z += 0.12) stamp(0, z); }
  const rdTex = new THREE.DataTexture(rdd, RDN, RDN, THREE.RGBAFormat); rdTex.magFilter = THREE.LinearFilter; rdTex.minFilter = THREE.LinearFilter; rdTex.needsUpdate = true;

  // ----- what polished metal and glass show: the sky, and a low sun
  { const env = new THREE.Scene();
    const lit = (w, h, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(44, 26, 44), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.10, 0.12, 0.10), side: THREE.BackSide })));
    lit(40, 40, 0, 12.5, 0, Math.PI / 2, 0, [0.55, 0.70, 1.0]);
    lit(12, 9, -21, 5, 8, 0, Math.PI / 2, [5.0, 3.6, 2.2]);
    lit(40, 10, 0, 6, -21, 0, 0, [0.9, 0.66, 0.46]); lit(40, 10, 0, 6, 21, 0, Math.PI, [0.50, 0.55, 0.66]);
    const pm = new THREE.PMREMGenerator(stage.renderer); scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose(); stage.renderer.setRenderTarget(null);
  }

  // ----- the ground: a meadow, level where the road runs, low hills farther off
  const h2 = (i, j) => hsh(i * 57.31 + j * 113.7 + 0.5);
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); };
  const groundH = (x, z) => { const r = Math.hypot(x, z); return sm((r - 46) / 60) * (15 * (0.6 * vn(x * 0.013 + 3, z * 0.013 + 7) + 0.4 * vn(x * 0.031, z * 0.031 + 2)) - 1.5) + sm((r - 36) / 30) * 0.5 * (vn(x * 0.09, z * 0.09) - 0.5); };
  const UG = { uHt: { value: htTex }, uRoad: { value: rdTex }, uHaze: U.uHaze, uNight: U.uNight, uWet: U.uWet };
  const hazeFrag = "gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(60., 230., length(vWp.xz)) * .92);";
  { const SZ = 520, G = 120, p = [], ix = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const x = (i / G - 0.5) * SZ, z = (j / G - 0.5) * SZ; p.push(x, groundH(x, z), z); }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, UG);
      sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = "varying vec3 vWp; uniform sampler2D uHt; uniform sampler2D uRoad; uniform vec3 uHaze; uniform float uNight, uWet;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  { vec2 p = vWp.xz; vec3 a = texture2D(uHt, p * .0047).rgb, b = texture2D(uHt, p * .031 + .3).rgb, c = texture2D(uHt, p * .23 + .7).rgb, e = texture2D(uHt, p * .71 + .2).rgb;
    vec3 g = mix(vec3(.026, .075, .010), vec3(.095, .155, .018), smoothstep(.25, .75, a.r));                       // darker and lighter grass, in wide patches
    g = mix(g, vec3(.17, .16, .035), smoothstep(.56, .78, b.r) * .5);                                           // drier places
    g *= .62 + .76 * c.g;                                                                                        // tufts
    float fl = smoothstep(.74, .84, c.b) * smoothstep(.42, .60, b.g);                                           // flowers, in drifts: gold on the one side, rose on the other
    g = mix(g, mix(vec3(.95, .50, .04), vec3(.95, .13, .26), smoothstep(-4., 4., p.x)), fl * .9);
    float fld = smoothstep(58., 80., length(p)), k = floor(a.g * 5.);                                           // farther off, fields
    g = mix(g, mix(g, vec3(.16, .15, .035) + vec3(.03, .0, .0) * mod(k, 3.), .32) * (.96 + .08 * sin(dot(p, vec2(cos(k * 2.1), sin(k * 2.1))) * 1.6)), fld * step(1.5, mod(k + 1., 3.)));
    float rd = texture2D(uRoad, p / ${(2 * SG).toFixed(1)} + .5).r; rd = rd * rd * ${DM.toFixed(2)};                                            // the road: trodden earth, its edges ragged
    float rm = smoothstep(1.02 + .5 * (c.g - .5), .62 + .5 * (c.g - .5), rd) * step(max(abs(p.x), abs(p.y)), ${(SG - 0.5).toFixed(1)});
    vec3 earth = mix(vec3(.30, .215, .125), vec3(.19, .130, .075), smoothstep(.3, .7, e.g)) * (.80 + .40 * e.r) * (1. - .22 * smoothstep(.5, .0, rd) * step(.5, e.b));
    g = mix(g, earth, rm);
    g *= mix(1., mix(.62, .50, rm), uWet);                                                                       // wet, it is darker
    diffuseColor.rgb = g * mix(vec3(1.), vec3(.62, .86, 1.25), uNight); }`)
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n  " + hazeFrag); };
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); }
  // the sky: clear at dawn and by day, heavy in the storm, full of stars at night
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uHaze: U.uHaze, uZen: U.uZen, uStar: U.uStar, uStorm: U.uStorm, uTs: U.uTs },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o; uniform vec3 uHaze, uZen; uniform float uStar, uStorm, uTs;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
void main() { vec3 d = normalize(vP); float e = d.y; vec3 c = mix(uHaze, uZen, smoothstep(0., .5, e));
  vec2 q = d.xz / (abs(e) + .25) * 2.2 + vec2(uTs * .05, 0.); float cl = vn(q) * .55 + vn(q * 2.3 + 4.) * .30 + vn(q * 5.1) * .15;                // clouds, when the weather turns
  c = mix(c, c * (.45 + .75 * cl), uStorm);
  vec2 sp = d.xz / (abs(e) + .35) * 90.; vec2 si = floor(sp), sf = fract(sp) - .5; float sh = h1(si);                                           // stars
  c += vec3(.9, .95, 1.) * uStar * step(.965, sh) * smoothstep(.22, .0, length(sf + (vec2(h1(si + 7.), h1(si + 13.)) - .5) * .5)) * (.5 + .8 * h1(si + 3.)) * smoothstep(.02, .25, e);
  o = vec4(c, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ----- things built of plain shapes, each part with its own colour
  const T = (x, y, z, rx, ry, rz, sc) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), sc ? new V3(sc[0], sc[1], sc[2]) : new V3(1, 1, 1));
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (rt, rb, h, n, open) => new THREE.CylinderGeometry(rt, rb, h, n || 16, 1, !!open), ball = r => new THREE.SphereGeometry(r, 14, 10);
  const mk = parts => { const pos = [], nor = [], col = [], flag = [], idx = []; let base = 0; const v = new V3(), nm = new THREE.Matrix3();
    for (const P of parts) { const g = P.g, gp = g.attributes.position, gn = g.attributes.normal; nm.getNormalMatrix(P.m);
      for (let i = 0; i < gp.count; i++) { v.fromBufferAttribute(gp, i); if (P.lump) { const k = 1 + P.lump * (vn(v.x * 2.3 + 5, v.y * 2.3 + v.z * 1.7) - 0.5); v.multiplyScalar(k); } v.applyMatrix4(P.m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); const sh = P.shade ? 0.62 + 0.38 * Math.min(1, Math.max(0, (pos[pos.length - 2] - P.shade[0]) / P.shade[1])) : 1; col.push(P.c[0] * sh, P.c[1] * sh, P.c[2] * sh); flag.push(P.paint || 0); }
      const gi = g.index; if (gi) for (let i = 0; i < gi.count; i++) idx.push(base + gi.getX(i)); else for (let i = 0; i < gp.count; i++) idx.push(base + i); base += gp.count; }
    const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); out.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); out.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
    out.setAttribute("aPaint", new THREE.BufferAttribute(new Float32Array(flag), 1)); out.setIndex(idx); return out; };
  const flat = tris => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tris), 3)); g.computeVertexNormals(); return g; };
  const I4 = new M4(), WHITE = [1, 1, 1];
  const mtx = new M4(), qv = new THREE.Quaternion(), ev = new THREE.Euler(), pv = new V3();

  // ----- the house: cream walls, a red roof, a door between two windows; before the door two posts and a beam, and on the beam two hooks
  const HW = 3.3, HD = 2.7, HH = 2.56, HR_ = 3.72, OV = 0.30, HE = 2.30;
  const panes = [];
  { const WALL = lin([0.94, 0.87, 0.73]), ROOF = lin([0.72, 0.25, 0.17]), WOOD = lin([0.42, 0.25, 0.14]), TRIM = lin([0.97, 0.96, 0.92]), STONE = lin([0.52, 0.50, 0.47]), BRICK = lin([0.58, 0.30, 0.22]), IRON = lin([0.10, 0.10, 0.11]);
    const x0 = -HW / 2 - OV, x1 = HW / 2 + OV, zs = HD / 2 + OV, hw = HW / 2, hd2 = HD / 2;
    const roof = flat([x0, HE, zs, x1, HE, zs, x1, HR_, 0, x0, HE, zs, x1, HR_, 0, x0, HR_, 0, x1, HE, -zs, x0, HE, -zs, x0, HR_, 0, x1, HE, -zs, x0, HR_, 0, x1, HR_, 0]);
    const under = flat([x1, HE - 0.07, zs, x0, HE - 0.07, zs, x0, HR_ - 0.07, 0, x1, HE - 0.07, zs, x0, HR_ - 0.07, 0, x1, HR_ - 0.07, 0, x0, HE - 0.07, -zs, x1, HE - 0.07, -zs, x1, HR_ - 0.07, 0, x0, HE - 0.07, -zs, x1, HR_ - 0.07, 0, x0, HR_ - 0.07, 0]);
    const gab = flat([hw, HH, hd2, hw, HH, -hd2, hw, HR_ - 0.06, 0, -hw, HH, -hd2, -hw, HH, hd2, -hw, HR_ - 0.06, 0]);
    const parts = [
      { g: box(HW + 0.12, 0.2, HD + 0.12), m: T(0, 0.1, 0), c: STONE },
      { g: box(HW, HH, HD), m: T(0, HH / 2, 0), c: WALL },
      { g: gab, m: I4, c: WALL }, { g: roof, m: I4, c: ROOF }, { g: under, m: I4, c: lin([0.30, 0.18, 0.12]) },
      { g: box(0.46, 1.05, 0.46), m: T(0.95, 3.45, -0.45), c: BRICK }, { g: box(0.56, 0.10, 0.56), m: T(0.95, 4.0, -0.45), c: STONE },
      { g: box(0.86, 1.78, 0.07), m: T(0, 0.2 + 0.89, hd2 + 0.02), c: WOOD }, { g: box(1.02, 0.10, 0.10), m: T(0, 2.03, hd2 + 0.03), c: TRIM }, { g: box(0.09, 1.84, 0.10), m: T(-0.475, 1.12, hd2 + 0.03), c: TRIM }, { g: box(0.09, 1.84, 0.10), m: T(0.475, 1.12, hd2 + 0.03), c: TRIM },
      { g: ball(0.045), m: T(0.28, 1.05, hd2 + 0.08), c: lin([0.98, 0.80, 0.42]) },
      { g: box(1.5, 0.14, 0.95), m: T(0, 0.07, hd2 + 0.48), c: STONE },
      { g: box(0.10, 2.5, 0.10), m: T(-1.08, 1.25, hd2 + 0.75), c: TRIM }, { g: box(0.10, 2.5, 0.10), m: T(1.08, 1.25, hd2 + 0.75), c: TRIM }, { g: box(2.42, 0.11, 0.13), m: T(0, 2.5, hd2 + 0.75), c: TRIM },
      { g: box(0.10, 0.10, 0.75), m: T(-1.08, 2.5, hd2 + 0.38), c: TRIM }, { g: box(0.10, 0.10, 0.75), m: T(1.08, 2.5, hd2 + 0.38), c: TRIM },
      { g: cyl(0.012, 0.012, 0.07, 6), m: T(-0.43, 2.435, hd2 + 0.75), c: IRON }, { g: cyl(0.012, 0.012, 0.07, 6), m: T(0.43, 2.435, hd2 + 0.75), c: IRON },
    ];
    for (const sx of [-1, 1]) { const wx = sx * 1.07, wy = 1.42;                                 // a window: its frame, the cross in it, a box of flowers under it (gold on the one side, rose on the other)
      for (const [w, h, x, y] of [[0.80, 0.08, 0, 0.36], [0.80, 0.08, 0, -0.36], [0.08, 0.80, 0.36, 0], [0.08, 0.80, -0.36, 0], [0.045, 0.66, 0, 0], [0.66, 0.045, 0, 0]]) parts.push({ g: box(w, h, 0.07), m: T(wx + x, wy + y, hd2 + 0.03), c: TRIM });
      parts.push({ g: box(0.84, 0.15, 0.20), m: T(wx, wy - 0.52, hd2 + 0.11), c: WOOD });
      for (let i = 0; i < 7; i++) parts.push({ g: new THREE.IcosahedronGeometry(0.075 + 0.03 * hsh(i * 3.1 + sx), 1), m: T(wx - 0.33 + 0.11 * i, wy - 0.40 + 0.04 * hsh(i * 1.7 + sx * 2), hd2 + 0.11 + 0.04 * (hsh(i * 5.3) - 0.5)), c: i % 3 === 1 ? lin([0.20, 0.42, 0.12]) : sx < 0 ? lin([1, 0.66, 0.10]) : lin([0.98, 0.34, 0.48]) });
      { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial()); p.position.set(wx, wy, ZH + hd2 + 0.012); root.add(p); panes.push(p); } }
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.70), new THREE.MeshBasicMaterial()); p.position.set(sx * (hw + 0.012), 1.42, ZH); p.rotation.y = sx * Math.PI / 2; root.add(p); panes.push(p);      // and one in each side wall
      for (const [w, h, y, z] of [[0.74, 0.08, 0.39, 0], [0.74, 0.08, -0.39, 0], [0.08, 0.84, 0, 0.33], [0.08, 0.84, 0, -0.33], [0.045, 0.70, 0, 0]]) parts.push({ g: box(0.07, h, w), m: T(sx * (hw + 0.03), 1.42 + y, z), c: TRIM }); }
    const hm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const house = new THREE.Mesh(mk(parts), hm); house.position.set(0, 0, ZH); house.castShadow = true; house.receiveShadow = true; root.add(house); }

  // ----- trees, in woods and alone: gold-leaved ones on the one side of the heart, ones in rose blossom on the other, green ones everywhere
  { const trunk = lin([0.30, 0.20, 0.12]);
    const S3 = (x, y, z, sx, sy, sz) => new M4().compose(new V3(x, y, z), new THREE.Quaternion(), new V3(sx, sy, sz));
    const round = mk([{ g: cyl(0.07, 0.11, 0.8, 7), m: T(0, 0.4, 0), c: trunk }, { g: new THREE.IcosahedronGeometry(1, 2), m: S3(0, 1.25, 0, 0.78, 0.74, 0.78), c: WHITE, lump: 0.5, shade: [0.6, 1.2] },
      { g: new THREE.IcosahedronGeometry(1, 1), m: S3(0.42, 0.95, 0.2, 0.46, 0.42, 0.46), c: WHITE, lump: 0.4, shade: [0.6, 1.2] }, { g: new THREE.IcosahedronGeometry(1, 1), m: S3(-0.38, 1.0, -0.25, 0.44, 0.42, 0.44), c: WHITE, lump: 0.4, shade: [0.6, 1.2] }]);
    const fir = mk([{ g: cyl(0.06, 0.09, 0.5, 6), m: T(0, 0.25, 0), c: trunk }, { g: new THREE.ConeGeometry(0.62, 0.95, 9), m: T(0, 0.82, 0), c: WHITE, shade: [0.35, 0.5] }, { g: new THREE.ConeGeometry(0.48, 0.85, 9), m: T(0, 1.36, 0), c: WHITE, shade: [0.95, 0.45] }, { g: new THREE.ConeGeometry(0.32, 0.75, 9), m: T(0, 1.88, 0), c: WHITE, shade: [1.5, 0.4] }]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = sh => { sh.uniforms.uHaze = U.uHaze; sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;");
      sh.fragmentShader = "varying vec3 vWp; uniform vec3 uHaze;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", "#include <opaque_fragment>\n  " + hazeFrag); };
    const GREENS = [[0.16, 0.36, 0.10], [0.22, 0.44, 0.12], [0.12, 0.30, 0.12], [0.30, 0.46, 0.13]].map(lin), FIRS = [[0.07, 0.24, 0.13], [0.09, 0.28, 0.15]].map(lin), AUT = [[1, 0.66, 0.12], [0.98, 0.52, 0.10], [1, 0.78, 0.26]].map(lin), BLO = [[1, 0.52, 0.62], [0.98, 0.40, 0.54], [1, 0.70, 0.76]].map(lin);
    const R = [], F = []; let k = 0;
    while (R.length + F.length < 230 && k < 6000) { k++; const b = k * 3.7 + 11, ring = hsh(b) < 0.70, r = ring ? 0 : 55 + 120 * hsh(b + 1), a = hsh(b + 2) * 6.2832;
      let x, z; if (ring) { const o = at(hsh(b + 3) * PER, 0), d = 7.5 + 26 * Math.pow(hsh(b + 5), 1.6); x = o.x + o.tz * SIDE * d; z = o.z - o.tx * SIDE * d; } else { x = r * Math.cos(a); z = r * Math.sin(a); }
      const dd = far(x, z), inn = inside(x, z); if (dd < 7.2 || inn) continue;                         // none by the road, and the heart itself is kept clear
      if (z > ZB - 6 && Math.abs(x) < 15 + (z - ZB) * 0.55) continue;                                                // and none before the house, where the eye stands
      if (vn(x * 0.06 + 20, z * 0.06 + 4) < 0.36 && hsh(b + 6) < 0.8) continue;                                      // in woods, with glades between
      const isFir = hsh(b + 7) < 0.26, s = (isFir ? 1.5 : 1.35) * (0.75 + 0.9 * hsh(b + 8)), spec = hsh(b + 9) < 0.42 && !isFir, pal = isFir ? FIRS : spec ? (x < 0 ? AUT : BLO) : GREENS;
      (isFir ? F : R).push({ x, y: groundH(x, z) - 0.03, z, s, rot: hsh(b + 10) * 6.28, c: pal[k % pal.length] }); }
    for (const [geo, list] of [[round, R], [fir, F]]) { const im = new THREE.InstancedMesh(geo, mat, list.length), col = new THREE.Color();
      list.forEach((t, i) => { ev.set(0, t.rot, 0); qv.setFromEuler(ev); mtx.compose(pv.set(t.x, t.y, t.z), qv, new V3(t.s, t.s * (0.9 + 0.25 * hsh(i * 1.9)), t.s)); im.setMatrixAt(i, mtx); im.setColorAt(i, col.setRGB(t.c[0], t.c[1], t.c[2])); });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; root.add(im); } }

  // ----- the lamps by the road, each lit at the moment the gold one passes it (and each takes a little of its flame); and small lights on the grass that write the two letters.
  // When the two lanterns are together again a wave goes out from the house along both sides of the road, and each lamp it reaches takes its own colour: gold up the one side, rose up the other
  const LAMPS = [], NL = Math.round(PER / 4.3);
  for (let i = 0; i < NL; i++) { const s = PER * (i + 0.5) / NL; if (s < 5 || s > PER - 5) continue; const a = at(s, 1.45), w = sm((a.x + 2) / 4);
    LAMPS.push({ s, x: a.x, z: a.z, h: 1.78, r: 0.135, glow: 6.5, c: lin([1, mix(0.60, 0.30, w), mix(0.16, 0.42, w)]), on: tOfD(dOf(s)), wv: T_J + 1.5 + 3.4 * Math.min(s, PER - s) / (PER / 2) }); }
  const NLAMP = LAMPS.length;
  // how much flame the gold one has left by the time it is at s along the road
  const flameS = s => { let c = 0; for (let i = 0; i < NLAMP; i++) c += sm((s - LAMPS[i].s + 0.6) / 1.2); return 1 - 0.90 * c / NLAMP; };
  { const through = (P, per) => { const out = [], n = P.length;
      for (let k = 0; k < n - 1; k++) { const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(n - 1, k + 2)];
        for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
      out.push(P[n - 1].slice()); return out; };
    const LM = [[-0.46, -0.50], [-0.46, 0.50], [0, -0.10], [0.46, 0.50], [0.46, -0.50]];
    const LSS = through([[0.36, 0.34], [0.20, 0.50], [-0.12, 0.52], [-0.36, 0.36], [-0.32, 0.10], [0, -0.01], [0.31, -0.13], [0.37, -0.37], [0.13, -0.53], [-0.17, -0.51], [-0.38, -0.34]], 10);
    const SZ = 6.4 * HS, STEP = 0.66;
    for (const [L, cx, c] of [[LM, -8.1 * HS, lin([1, 0.62, 0.16])], [LSS, 8.1 * HS, lin([1, 0.30, 0.42])]]) { const cz = -6.3 * HS, seg = [0]; for (let i = 1; i < L.length; i++) seg.push(seg[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) * SZ);
      const n = Math.round(seg[seg.length - 1] / STEP); let j = 0;
      for (let i = 0; i <= n; i++) { const s = seg[seg.length - 1] * i / n; while (j < L.length - 2 && seg[j + 1] < s) j++; const f = (s - seg[j]) / (seg[j + 1] - seg[j] || 1), on = 19.4 + 3.0 * i / n;
        LAMPS.push({ x: cx + mix(L[j][0], L[j + 1][0], f) * SZ, z: cz - mix(L[j][1], L[j + 1][1], f) * SZ, h: 0.16, r: 0.13, glow: 1.9, c, on, wv: on - 1 }); } } }
  const NLT = LAMPS.length;
  const UL = { uTs: U.uTs, uBeat: U.uBeat, uNight: U.uNight }, UHALO = { value: 1 };
  const lampAttrs = g => { const pos = new Float32Array(NLT * 4), col = new Float32Array(NLT * 4), wv = new Float32Array(NLT); LAMPS.forEach((l, i) => { pos.set([l.x, l.h, l.z, l.r], i * 4); col.set([l.c[0], l.c[1], l.c[2], l.on], i * 4); wv[i] = l.wv; });
    g.setAttribute("aLp", new THREE.InstancedBufferAttribute(pos, 4)); g.setAttribute("aLc", new THREE.InstancedBufferAttribute(col, 4)); g.setAttribute("aLw", new THREE.InstancedBufferAttribute(wv, 1)); g.instanceCount = NLT; return g; };
  // on: how much it is lit (a flash as it catches, more with each beat once the wave has reached it); lc: its colour (a pale flame until the wave reaches it)
  const ON = "float dt = uTs - aLc.a, wk = smoothstep(0., .7, uTs - aLw), on = smoothstep(0., .35, dt) * (mix(.62, 1., wk) + 1.3 * exp(-max(dt, 0.) * 3.5) + .55 * uBeat * wk); vec3 lc = mix(vec3(1., .62, .30), aLc.rgb, wk);";
  { const g = lampAttrs(new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, 10, 8)));                    // the bulbs
    const bulbs = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: UL,
      vertexShader: `precision highp float; in vec3 position; in vec4 aLp; in vec4 aLc; in float aLw; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uTs, uBeat; out vec3 vC;
void main() { ${ON} vC = mix(vec3(.20, .21, .22) * (.55 + .45 * position.y), lc * 5.5 + .8, min(on, 1.4)); gl_Position = projectionMatrix * viewMatrix * vec4(aLp.xyz + position * aLp.w * (1. + .15 * min(on, 1.)) * (aLp.y < .5 ? smoothstep(0., .3, on) : 1.), 1.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.); }` })); bulbs.frustumCulled = false; root.add(bulbs);
    const pgeo = mk([{ g: cyl(0.035, 0.05, 1.62, 6), m: T(0, 0.81, 0), c: WHITE }, { g: cyl(0.10, 0.05, 0.08, 8), m: T(0, 1.63, 0), c: WHITE }, { g: cyl(0.02, 0.17, 0.10, 8), m: T(0, 1.955, 0), c: WHITE }, { g: cyl(0.07, 0.09, 0.05, 6), m: T(0, 0.025, 0), c: WHITE }]);
    const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute("position", pgeo.attributes.position); pg.setAttribute("normal", pgeo.attributes.normal); pg.setIndex(pgeo.index); pg.setAttribute("aLp", g.attributes.aLp); pg.instanceCount = NLAMP;       // the posts: iron, with a small hood over the bulb
    const posts = new THREE.Mesh(pg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uNight: U.uNight },
      vertexShader: `precision highp float; in vec3 position; in vec3 normal; in vec4 aLp; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; out float vL; void main() { vL = .55 + .45 * dot(normal, normalize(vec3(-.5, .55, .62))); gl_Position = projectionMatrix * viewMatrix * vec4(aLp.x + position.x, position.y, aLp.z + position.z, 1.); }`,
      fragmentShader: `precision highp float; in float vL; uniform float uNight; out vec4 o; void main() { o = vec4(vec3(.050, .052, .060) * vL * (1. - .8 * uNight), 1.); }` })); posts.frustumCulled = false; root.add(posts);
    const gg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)); gg.setAttribute("aLp", g.attributes.aLp); gg.setAttribute("aLc", g.attributes.aLc); gg.setAttribute("aLw", g.attributes.aLw); gg.instanceCount = NLT;       // the light each throws on the ground
    const gsz = new Float32Array(NLT); LAMPS.forEach((l, i) => { gsz[i] = l.glow; }); gg.setAttribute("aSz", new THREE.InstancedBufferAttribute(gsz, 1));
    const pools = new THREE.Mesh(gg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: UL,
      vertexShader: `precision highp float; in vec3 position; in vec4 aLp; in vec4 aLc; in float aLw; in float aSz; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uTs, uBeat, uNight; out vec2 vP; out vec3 vC;
void main() { ${ON} vP = position.xy; vC = lc * on * (.10 + 1.25 * uNight); gl_Position = projectionMatrix * viewMatrix * vec4(aLp.x + position.x * aSz, .06, aLp.z + position.y * aSz, 1.); }`,
      fragmentShader: `precision highp float; in vec2 vP; in vec3 vC; out vec4 o; void main() { float d = dot(vP, vP); o = vec4(vC * (exp(-d * 5.) + .35 * exp(-d * 1.6)) * smoothstep(1., .6, d), 1.); }` })); pools.frustumCulled = false; pools.renderOrder = 4; root.add(pools);
    const hg = new THREE.BufferGeometry(), hp = new Float32Array(NLT * 3), hc = new Float32Array(NLT * 4), hw = new Float32Array(NLT); LAMPS.forEach((l, i) => { hp.set([l.x, l.h, l.z], i * 3); hc.set([l.c[0], l.c[1], l.c[2], l.on], i * 4); hw[i] = l.wv; });     // and the glow round each
    hg.setAttribute("position", new THREE.BufferAttribute(hp, 3)); hg.setAttribute("aLc", new THREE.BufferAttribute(hc, 4)); hg.setAttribute("aLw", new THREE.BufferAttribute(hw, 1));
    const halos = new THREE.Points(hg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({ uPx: UHALO }, UL),
      vertexShader: `precision highp float; in vec3 position; in vec4 aLc; in float aLw; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uTs, uBeat, uNight, uPx; out vec3 vC;
void main() { ${ON} vec4 mv = viewMatrix * vec4(position, 1.); vC = lc * on * (.22 + .78 * uNight); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((position.y < .5 ? 1.4 : 2.3) * (1. + .25 * uBeat * wk) * uPx / max(-mv.z, .1), 2., 160.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); o = vec4(vC * (.9 * exp(-d * 9.) + .22 * exp(-d * 2.6)) * smoothstep(1., .5, d), 1.); }` })); halos.frustumCulled = false; halos.renderOrder = 5; root.add(halos); }

  // ----- the two lanterns: a painted base and cap, a glass between them with a flame in it, a ring to hang by. The place they are held at is the top of the ring
  const BRASS = lin([0.98, 0.80, 0.42]), DARK = lin([0.13, 0.13, 0.15]);
  const lantGeo = (() => { const P = [
      { g: new THREE.TorusGeometry(0.17, 0.016, 8, 28), m: T(0, -0.17, 0), c: BRASS },
      { g: cyl(0.055, 0.085, 0.09, 14), m: T(0, -0.385, 0), c: BRASS }, { g: cyl(0.095, 0.215, 0.13, 20), m: T(0, -0.495, 0), c: WHITE, paint: 1 }, { g: cyl(0.225, 0.225, 0.025, 20), m: T(0, -0.572, 0), c: BRASS },
      { g: cyl(0.205, 0.205, 0.03, 20), m: T(0, -0.872, 0), c: BRASS }, { g: cyl(0.20, 0.235, 0.115, 20), m: T(0, -0.943, 0), c: WHITE, paint: 1 }, { g: cyl(0.245, 0.245, 0.022, 20), m: T(0, -0.989, 0), c: BRASS },
      { g: cyl(0.045, 0.065, 0.07, 10), m: T(0, -0.853, 0), c: BRASS } ];
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; P.push({ g: cyl(0.011, 0.011, 0.30, 5), m: T(0.192 * Math.cos(a), -0.722, 0.192 * Math.sin(a)), c: DARK }); }
    return mk(P); })();
  const NOISE = `float gh1(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gvn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(gh1(i), gh1(i + vec3(1., 0., 0.)), f.x), mix(gh1(i + vec3(0., 1., 0.)), gh1(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(gh1(i + vec3(0., 0., 1.)), gh1(i + vec3(1., 0., 1.)), f.x), mix(gh1(i + vec3(0., 1., 1.)), gh1(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }\n`;
  // worn: how sooty and dull it has become; clean: how far up it has been made clean again (0 to 1 and beyond); shine: a light of its own
  const WORN = "float wn = gvn(vOb * 9. + 3.) * .6 + gvn(vOb * 23.) * .4; wornK = clamp(uWorn * smoothstep(uClean - .10, uClean + .10, vOb.y + 1.) * (.62 + .62 * wn), 0., 1.);";
  const mkLantern = (col, flameCol) => { const u = { uCol: { value: new V3(col[0], col[1], col[2]) }, uWorn: { value: 0 }, uClean: { value: -0.2 }, uShine: { value: 0 }, uFl: { value: 1 }, uFlC: { value: new V3(flameCol[0], flameCol[1], flameCol[2]) } };
    const body = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.6, envMapIntensity: 1.15 });
    body.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
      sh.vertexShader = "attribute float aPaint; varying float vPaint; varying vec3 vOb; varying vec3 vVc;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vPaint = aPaint; vOb = position; vVc = color;");
      sh.fragmentShader = "uniform vec3 uCol, uFlC; uniform float uWorn, uClean, uShine, uFl; varying float vPaint; varying vec3 vOb; varying vec3 vVc;\nfloat wornK; vec3 baseC;\n" + NOISE + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  { baseC = vVc * mix(vec3(1.), uCol, vPaint); ${WORN}
    diffuseColor.rgb = mix(baseC, vec3(.050, .043, .036) * (.6 + .8 * wn), wornK * .90); }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .95, wornK);")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n  metalnessFactor *= 1. - .8 * wornK;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += baseC * uShine * (1. - wornK) + uFlC * uFl * .10 * smoothstep(.34, .0, abs(vOb.y + .72)) * (1. - .7 * wornK);"); };
    body.customProgramCacheKey = () => "homeLantern"; body.vertexColors = true;
    const glass = new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0, envMapIntensity: 1.3, transparent: true, opacity: 1 });
    glass.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
      sh.vertexShader = "varying vec3 vOb;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vOb = position;");
      sh.fragmentShader = "uniform vec3 uCol, uFlC; uniform float uWorn, uClean, uShine, uFl; varying vec3 vOb;\nfloat wornK;\n" + NOISE + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  { ${WORN} wornK = clamp(wornK * 1.25, 0., 1.);
    diffuseColor.rgb = mix(vec3(.80, .86, .90), vec3(.030, .024, .018), wornK); diffuseColor.a = mix(.14, .93, wornK); }`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += uFlC * uFl * (.12 + .26 * smoothstep(.16, .0, abs(vOb.y + .76))) * (1. - .93 * wornK);"); };
    glass.customProgramCacheKey = () => "homeGlass";
    const grp = new THREE.Group();
    const bm = new THREE.Mesh(lantGeo, body); bm.castShadow = true; grp.add(bm);
    const fg = new THREE.SphereGeometry(1, 12, 10); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - 0.62 * Math.max(0, y); p.setXYZ(i, p.getX(i) * k, y > 0 ? y * 2.0 : y * 0.8, p.getZ(i) * k); } }
    const flame = new THREE.Mesh(fg, new THREE.MeshBasicMaterial()); flame.position.set(0, -0.775, 0); grp.add(flame);
    const gm = new THREE.Mesh(cyl(0.150, 0.172, 0.285, 24, true), glass); gm.position.set(0, -0.716, 0); gm.renderOrder = 2; grp.add(gm);
    grp.scale.setScalar(LS); root.add(grp);
    const light = new THREE.PointLight(new THREE.Color().setRGB(flameCol[0], flameCol[1], flameCol[2]), 1, 22, 2); root.add(light);
    return { u, grp, flame, light, fc: flameCol }; };
  const gold = mkLantern(lin([1, 0.66, 0.10]), [1, 0.60, 0.17]), rose = mkLantern(lin([0.96, 0.30, 0.44]), [1, 0.32, 0.42]);
  // the glow round each flame, and the light each throws on the ground under it
  const LH = new THREE.BufferAttribute(new Float32Array(6), 3), LHC = new THREE.BufferAttribute(new Float32Array(8), 4); LH.setUsage(THREE.DynamicDrawUsage); LHC.setUsage(THREE.DynamicDrawUsage);
  { const g = new THREE.BufferGeometry(); g.setAttribute("position", LH); g.setAttribute("aC", LHC);
    const h = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: UHALO },
      vertexShader: `precision highp float; in vec3 position; in vec4 aC; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uPx; out vec3 vC;
void main() { vec4 mv = viewMatrix * vec4(position, 1.); vC = aC.rgb; gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aC.a * uPx / max(-mv.z, .1), 2., 420.); }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); o = vec4(vC * (.75 * exp(-d * 14.) + .20 * exp(-d * 3.2)) * smoothstep(1., .5, d), 1.); }` })); h.frustumCulled = false; h.renderOrder = 6; root.add(h); }
  const poolM = c => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { uC: { value: new V3(c[0], c[1], c[2]) }, uK: { value: 0 } },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec2 vP; uniform vec3 uC; uniform float uK; out vec4 o; void main() { float d = dot(vP, vP); o = vec4(uC * uK * (exp(-d * 5.) + .35 * exp(-d * 1.6)) * smoothstep(1., .6, d), 1.); }` }));
  const poolG = poolM([1, 0.60, 0.17]), poolR = poolM([1, 0.32, 0.42]);
  for (const p of [poolG, poolR]) { p.rotation.x = -Math.PI / 2; p.frustumCulled = false; p.renderOrder = 4; root.add(p); }

  // ----- the rain: thin lines that fall, slanted by the wind, round the place the eye looks at; and leaves that the wind carries across
  const UW = { uT: U.uTs, uC: { value: new V3() }, uS: { value: new V3(14, 12, 14) }, uA: U.uStorm, uWd: U.uWind, uPx: UHALO };
  { const NR = 2400, pos = new Float32Array(NR * 6), en = new Float32Array(NR * 2);
    for (let i = 0; i < NR; i++) { const a = hsh(i * 1.37 + 0.2), b = hsh(i * 2.91 + 1.1), c = hsh(i * 4.53 + 2.7); pos.set([a, b, c, a, b, c], i * 6); en[i * 2] = 0; en[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aE", new THREE.BufferAttribute(en, 1));
    const rain = new THREE.LineSegments(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: UW,
      vertexShader: `precision highp float; in vec3 position; in float aE; uniform mat4 projectionMatrix, viewMatrix; uniform float uT, uA, uWd; uniform vec3 uC, uS; out float vA;
void main() { float h = fract(position.x * 37.7 + position.z * 91.3), sp = 13. + 6. * h, H = uS.y, y = fract(position.y - uT * sp / H) * H; vec2 w = uS.xz * 2.;
  vec2 xz = uC.xz + (fract((position.xz * w * 3. - uC.xz) / w + .5) - .5) * w; float sl = .34 * uWd;
  vec3 p = vec3(xz.x - sl * (H - y), y, xz.y) + vec3(sl, 1., .02) * aE * (.26 + .22 * h) * (H / 9.);
  vA = (.20 + .22 * h) * smoothstep(0., .4, y) * (.55 + .45 * aE) * uA; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `precision highp float; in float vA; out vec4 o; void main() { o = vec4(vec3(.62, .68, .80), vA); }` })); rain.frustumCulled = false; rain.renderOrder = 7; root.add(rain);
    const NV = 150, lp = new Float32Array(NV * 3); for (let i = 0; i < NV * 3; i++) lp[i] = hsh(i * 3.77 + 9.1);
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
    const leaves = new THREE.Points(lg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: UW,
      vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix, viewMatrix; uniform float uT, uWd, uPx; uniform vec3 uC, uS; out vec3 vD;
void main() { float h = fract(position.x * 51.3 + position.y * 17.7); vec3 w = vec3(uS.x * 2., 4.5, uS.z * 2.);
  vec3 q = position * w * 3. + vec3(uT * (6. + 5. * h), sin(uT * (1.3 + h) + h * 40.) * .7, uT * 1.6 * (h - .35));
  vec3 p = vec3(uC.x, 2.3, uC.z) + (fract((q - vec3(uC.x, 0., uC.z)) / w + .5) - .5) * w; p.y = max(p.y, .06);
  vec4 mv = viewMatrix * vec4(p, 1.); vD = vec3(h, uT * (5. + 7. * h) + h * 60., smoothstep(.25, .8, uWd)); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((.11 + .09 * h) * uPx / max(-mv.z, .1), 1., 60.); }`,
      fragmentShader: `precision highp float; in vec3 vD; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float c = cos(vD.y), s = sin(vD.y); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); float d = length(p * vec2(1., 2.1 + 1.5 * abs(sin(vD.y * .7))));
  vec3 col = vD.x < .4 ? vec3(.50, .30, .05) : vD.x < .7 ? vec3(.30, .16, .05) : vec3(.16, .26, .05); o = vec4(col * (.7 + .5 * p.x), smoothstep(1., .7, d) * vD.z); }` })); leaves.frustumCulled = false; leaves.renderOrder = 7; root.add(leaves); }

  // ----- the light: the sun (and after it the moon), and the sky
  const SD = new V3(-0.50, 0.55, 0.62).normalize();
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.9, 0.8), 3); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; root.add(sun); root.add(sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color().setRGB(0.55, 0.70, 1), new THREE.Color().setRGB(0.30, 0.26, 0.14), 1); root.add(hemi);

  // ----- the eye's way: t; how far it keeps to the gold one (1) or to a place of its own (0): x, z; how much must fit: half the width, half the height; from the side; from above; how soft what is near and far gets; how high it looks
  const CAM = [
    [0.0, 0, 0, ZP, 1.50, 1.60, 0.16, 0.10, 0.10, 1.78],
    [1.0, 0, 0, ZP, 1.55, 1.60, 0.10, 0.10, 0.10, 1.78],
    [2.0, 1, 0, 0, 1.9, 2.1, 0.22, 0.14, 0.10, 1.6],
    [2.9, 1, 0, 0, 1.8, 2.1, 0.50, 0.20, 0.10, 1.5],
    [4.5, 1, 0, 0, 1.9, 2.3, 0.85, 0.24, 0.10, 1.5],
    [5.9, 0.85, -6, 2, 9.0, 10.0, 0.30, 0.78, 0.40, 1.0],
    [7.0, 0.9, -4, -4, 6.0, 6.8, -0.15, 0.54, 0.28, 1.2],
    [8.0, 1, 0, 0, 1.8, 2.2, -0.50, 0.20, 0.10, 1.2],
    [9.7, 1, 0, 0, 1.9, 2.3, -0.25, 0.22, 0.10, 1.2],
    [11.1, 0.75, 9, 6, 10, 11, -0.12, 0.72, 0.40, 1.0],
    [12.4, 0.5, 1.5, ZP + 1, 5.0, 4.6, -0.20, 0.34, 0.16, 1.5],
    [13.5, 0, 0, ZP, 1.85, 1.75, -0.14, 0.10, 0.10, 1.80],
    [T_J + 0.5, 0, 0, ZP, 1.20, 1.30, 0.0, 0.08, 0.09, 1.72],
    [T_J + 2.6, 0, 0, ZP, 1.45, 1.50, 0.06, 0.10, 0.10, 1.80],
    [18.9, 0, 0, ZH - 2, 8.5, 8.5, 0.0, 0.62, 0.30, 1.0],
    [20.8, 0, 0, ZC, 21.2, 20.0, 0.0, 1.10, 2.6, 0.5],
    [T_GLOW, 0, 0, ZC, 21.6, 20.4, 0.0, 1.10, 2.6, 0.5],
  ];
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  function look(t, asp, vh, vhNow, f) {
    const tanV = KQ * vh, tanH = tanV * asp, e = track(CAM, t, true);
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[4] / tanH, e[5] / tanV), RBEAD / KQ, wide);
    const cx = mix(mix(e[2], f.x, e[1]), 0, wide), cz = mix(mix(e[3], f.z, e[1]), ZC, wide), cy = mix(mix(e[9], f.y, e[1] * 0.8), 0.5, wide), az = mix(e[6], 0, wide) + 0.008 * Math.sin(t * 0.31), el = mix(e[7], 1.06, wide) + 0.004 * Math.sin(t * 0.23);
    return { pos: [cx + D * Math.cos(el) * Math.sin(az), cy + D * Math.sin(el), cz + D * Math.cos(el) * Math.cos(az)], tgt: [cx, cy, cz], focus: D, ap: mix(e[8], 2.0, wide), wide, exp: 1, bloom: 0.22, ext: mix(Math.max(e[4], e[5] / Math.sin(Math.max(0.25, el))), RBEAD, wide) };
  }

  // how the day goes: how much sun; storm; wind
  const K_SUN = [[0, 0.34], [2.6, 1], [5.6, 1], [7.3, 0.36], [9.8, 0.30], [11.2, 0.10], [12.6, 0.0]];
  const K_STORM = [[5.2, 0], [7.2, 1], [9.7, 1], [11.0, 0]], K_WIND = [[1.5, 0.12], [4.4, 0.75], [7.4, 1], [9.8, 1], [11.6, 0.08]], K_RAIN = [[6.6, 0], [7.7, 1], [9.7, 1], [10.9, 0]];
  const C3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  const SKY = { dawnH: [1.0, 0.66, 0.46], dawnZ: [0.34, 0.44, 0.74], dayH: [0.74, 0.82, 0.90], dayZ: [0.24, 0.44, 0.86], stormH: [0.33, 0.35, 0.38], stormZ: [0.15, 0.17, 0.21], nightH: [0.050, 0.060, 0.14], nightZ: [0.012, 0.020, 0.075] };
  const eu = new THREE.Euler();
  // a lantern: where its ring is, how it leans, how much flame it has, how sooty it is
  function set(L, x, y, z, rx, rz, fl, worn, clean, shine, t, nightK, wind, k) {
    L.grp.position.set(x, y, z); eu.set(rx, 0, rz); L.grp.quaternion.setFromEuler(eu);
    const fk = 0.5 + 0.5 * Math.sin(t * 13.1 + k * 2.1) * Math.sin(t * 7.3 + k) , fd = fl * (1 - (0.10 + 0.22 * wind) * fk);                       // the flame flickers, more in the wind
    const sz = 0.030 + 0.055 * Math.sqrt(Math.max(0, fd)); L.flame.scale.set(sz * (1 + 0.1 * fk), sz * (1.15 + 0.5 * fd), sz * (1 + 0.1 * fk)); L.flame.rotation.z = -0.5 * wind * (0.5 + 0.5 * Math.sin(t * 9.7 + k));
    const hb = 0.9 + 1.0 * Math.min(1.7, fd); L.flame.material.color.setRGB(L.fc[0] * hb + 0.30 * fd, L.fc[1] * hb + 0.20 * fd, L.fc[2] * hb + 0.08 * fd);
    const dim = 1 - 0.80 * worn * (1 - sm((clean - 0.1) / 0.7));                                                                                       // sooty glass lets little of it out
    L.u.uFl.value = fd; L.u.uWorn.value = worn; L.u.uClean.value = clean; L.u.uShine.value = shine;
    // the flame's own place, for the glows
    const s = Math.sin(rz), c = Math.cos(rz), fy = -0.74 * LS, fx = x - fy * s, fyy = y + fy * c * Math.cos(rx), fz = z + fy * Math.sin(rx);
    L.light.position.set(fx, fyy + 0.1, fz + 0.95); L.light.intensity = fd * dim * (0.35 + 1.0 * nightK);       // (it stands a little before the lantern: at the flame itself it would burn out the lantern's own glass and frame)
    return [fx, fyy, fz, fd * dim];
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  function frame(st, c) {
    const t = st.t, d = dist(t), w = wayAt(d), s = sOf(d), onRoad = sm((d - D0 * 0.4) / 2.5) * sm((LP - 1.2 - d) / 2.5);
    const sunK = keyed(K_SUN, t), storm = keyed(K_STORM, t), wind = keyed(K_WIND, t), rainK = keyed(K_RAIN, t), night = sm((t - 10.2) / 2.4), dark = 1 - sunK;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    // ---- the gold one: its flame goes with every lamp it lights; back at the door, touched, it comes back higher than it was
    const back = sm((t - T_J - 0.05) / 2.0), tired = 1 - flameS(s);
    const flG = t < T_J ? flameS(s) : mix(0.10, 1.50, back) + 0.26 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - T_J - 0.5) / 1.7)));
    const wornG = Math.min(1, tired * 1.12) * (t < T_OUT ? 0 : 1), cleanG = -0.2 + 1.5 * sm((t - T_J - 0.15) / 2.2);
    // it reaches to each lamp as it passes; tired, it sinks; in the wind it is pushed about
    let reach = 0; for (let i = 0; i < NLAMP; i++) { const q = (s - LAMPS[i].s) / 1.25; reach += Math.exp(-q * q); } reach = Math.min(1, reach) * onRoad;
    const gx = w.x + w.tz * SIDE * 0.62 * reach + onRoad * wind * 0.16 * Math.sin(t * 2.3), gz = w.z - w.tx * SIDE * 0.62 * reach + onRoad * wind * 0.10 * Math.sin(t * 1.7 + 1), gy = w.y + onRoad * (0.10 * reach - 0.78 * tired * tired + 0.05 * Math.sin(t * 2.9) - 0.10 * rainK * (0.5 + 0.5 * Math.sin(t * 4.1)));
    const hangG = 1 - sm((d) / 0.5) + sm((d - (LP - 0.5)) / 0.5), swayG = 0.03 * Math.sin(t * 1.9 + 1) * hangG;
    const lean = sm((t - (T_J - 1.0)) / 0.95), rest = sm((t - T_J - 0.6) / 1.6);                                         // the rose one leans to him until they touch; afterwards both lean, and stay so
    const rzG = swayG + onRoad * (0.10 * wind * Math.sin(t * 2.3 + 0.6) - 0.16 * wind) + (t > T_BACK ? mix(0.05, 0.15, rest) * lean : 0);
    const rxG = onRoad * (0.10 + 0.05 * Math.sin(t * 3.1)) * Math.min(1, (dist(t + 0.05) - d) / 0.2);
    const G = set(gold, gx, gy, gz, rxG, rzG, flG * (1 + 0.16 * beat), wornG, cleanG, 0.10 * back + 0.10 * beat, t, night, wind * onRoad, 0);
    // ---- the rose one: she burns steadily by the door all day
    const flR = 1 + 0.35 * sm((t - T_J - 0.3) / 2.2) + 0.10 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - T_J) / 0.8)));
    const rzR = 0.035 * Math.sin(t * 1.7) * (1 - lean) + 0.03 * wind * Math.sin(t * 2.6) * (1 - lean) - mix(0.25, 0.15, rest) * lean;
    const R = set(rose, HR[0], HR[1], HR[2], 0, rzR, flR * (1 + 0.16 * beat), 0, 2, 0.06 * back + 0.10 * beat, t, night, wind * 0.25, 1);
    LH.setXYZ(0, G[0], G[1], G[2]); LH.setXYZ(1, R[0], R[1], R[2]); LH.needsUpdate = true;
    const hk = 0.12 + 0.22 * Math.max(dark, night);
    LHC.setXYZW(0, 1.0 * G[3] * hk, 0.60 * G[3] * hk, 0.17 * G[3] * hk, 0.9 + 1.0 * Math.sqrt(Math.max(0, G[3]))); LHC.setXYZW(1, 1.0 * R[3] * hk, 0.32 * R[3] * hk, 0.42 * R[3] * hk, 0.9 + 1.0 * Math.sqrt(Math.max(0, R[3]))); LHC.needsUpdate = true;
    poolG.position.set(G[0], 0.07, G[2]); poolG.scale.setScalar(2.0 + 1.5 * Math.sqrt(Math.max(0, G[3]))); poolG.material.uniforms.uK.value = G[3] * (0.04 + 0.24 * Math.max(night, dark * 0.6));
    poolR.position.set(R[0], 0.07, R[2]); poolR.scale.setScalar(2.0 + 1.5 * Math.sqrt(R[3])); poolR.material.uniforms.uK.value = R[3] * (0.04 + 0.24 * Math.max(night, dark * 0.6));
    // the windows: dark by day; she lights the house at dusk; when he is back they are warm and bright
    { const lit = 0.42 * sm((t - 9.6) / 1.6) + 0.70 * back + 0.25 * beat, day = sunK; for (const p of panes) p.material.color.setRGB(0.05 + 0.10 * day + 1.0 * lit, 0.07 + 0.13 * day + 0.64 * lit, 0.10 + 0.17 * day + 0.26 * lit); }

    const L = look(t, c.asp, st.vh, 1 / st.rn, { x: G[0], y: G[1], z: G[2] });
    U.uNight.value = Math.max(night, dark * 0.62); U.uTs.value = t; U.uBeat.value = beat; U.uStorm.value = storm; U.uWet.value = sm((t - 7.0) / 1.2); U.uWind.value = wind; U.uStar.value = night * (1 - storm);
    // the sky's colours: dawn, day, storm, night
    { const dawn = 1 - sm(t / 2.8); let H = C3(SKY.dayH, SKY.dawnH, dawn), Z = C3(SKY.dayZ, SKY.dawnZ, dawn); H = C3(H, SKY.stormH, storm); Z = C3(Z, SKY.stormZ, storm); H = C3(H, SKY.nightH, night); Z = C3(Z, SKY.nightZ, night);
      U.uHaze.value.set(H[0], H[1], H[2]); U.uZen.value.set(Z[0], Z[1], Z[2]);
      sun.intensity = 3.3 * Math.pow(sunK, 1.2) * (1 - 0.5 * storm) + 0.75 * night; const wm = dawn * (1 - night);
      sun.color.setRGB(mix(mix(1, 0.80, storm), 0.55, night), mix(mix(mix(0.93, 0.66, wm), 0.86, storm), 0.70, night), mix(mix(mix(0.82, 0.42, wm), 0.95, storm), 1.0, night));
      hemi.intensity = mix(mix(1.55, 1.25, storm), 1.9, night); hemi.color.setRGB(mix(mix(0.55, 0.50, storm), 0.22, night), mix(mix(0.70, 0.56, storm), 0.32, night), mix(mix(1.0, 0.66, storm), 0.74, night));
      hemi.groundColor.setRGB(mix(0.30, 0.10, night), mix(0.26, 0.10, night), mix(0.14, 0.20, night));
      scene.environmentIntensity = mix(mix(1, 0.5, storm), 0.22, night); }
    // the lamp that gives the shadows is aimed at what the eye looks at, and its shadows are as fine as the view needs
    { const S = Math.min(46, Math.max(8, L.ext * 1.5 + 3)), tx = L.tgt[0], tz = L.tgt[2], cam = sun.shadow.camera;
      sun.target.position.set(tx, 0, tz); sun.position.set(tx + SD.x * 90, SD.y * 90, tz + SD.z * 90);
      cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 220; cam.updateProjectionMatrix(); sun.shadow.radius = Math.min(4, Math.max(1.2, 0.05 / (2 * S / 1536))); }
    UW.uC.value.set(L.tgt[0], 0, L.tgt[2]); { const e = Math.max(9, L.ext * 1.25); UW.uS.value.set(e, Math.max(11, e * 0.8), e); }
    UHALO.value = c.pxq / KQ;
    L.exp = mix(mix(1.0, 1.12, storm), 1.42, night) * Math.min(1, 0.25 + t / 1.6);
    L.bloom = mix(0.20, 0.30, night);
    return L;
  }
  return { scene, camera, sky, frame, depthCoc: true, edge: [1, 0.84, 0.70], last: null, T: { T_J, T_GLOW, T_BEAT }, count: NLT, root, way: { PER, LP, D0, ZB, ZH, ZTOP, NLAMP } };
}

// ---------- the gravity: a scene in three dimensions on the stage
// Deep space, and space itself drawn as a sheet of fine lines. A gold star crosses it alone: the sheet dips under it and its way is straight. A rose star, alone, the same.
// Their ways cross. Each bends the sheet under the other, and neither goes straight again: they swing apart, round, and fall back together, and wind round each other
// down to one place, where they circle each other for good. Their circling sends waves out through the sheet. The eye rises: the ways they went are a heart,
// gold up one side and rose up the other; the waves wake stars along it, and stars inside it join up into an M and an S.
function makeGravity(THREE, stage) {
  const KQ = stage.KQ, V3 = THREE.Vector3, V4 = THREE.Vector4;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ----- the moments of the story: their ways cross; they come together again at the top; they are bound; the waves reach the heart; the letters
  const T_X = 6.6, T_N = 12.4, T_J = 15.0, T_W = 16.2, T_L0 = 19.4, T_L1 = 22.4, T_GLOW = 24.4, T_BEAT = 26.05;
  const HS = 1.25, RBEAD = 27, R0 = 1.2, RB = 1.25, OM = 2.4, W1 = 5.2, WV = 4.5, WK = 2 * OM / WV, RS = 0.6, DEL = 0.26, V0 = 2.2, VX = 10, PB = 2.4, WD = 1.6, ZCB = -2.4;

  // ----- the heart, in its own measure (x to the right, y up): the right half runs from the notch (th = 0) to the tip (th = PI), the left is its mirror
  const hx = th => 16 * Math.pow(Math.sin(th), 3), hy = th => 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
  const tanAt = th => { const e = 1e-4, dx = hx(th + e) - hx(th - e), dy = hy(th + e) - hy(th - e), l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
  const TH_T = Math.PI - 0.6, TH_B = 0.62, YN = 6.2;
  const PT = [hx(TH_T), hy(TH_T)], TT = tanAt(TH_T), YX = PT[1] - PT[0] * TT[1] / TT[0];       // each half leaves the curve near the tip and goes on straight: the two lines cross on the axis, at YX
  let YTOP = 0; for (let i = 0; i <= 400; i++) YTOP = Math.max(YTOP, hy(Math.PI * i / 400));
  const YMID = (YTOP + YX) / 2, W = p => [p[0] * HS, -(p[1] - YMID) * HS];                     // into the scene: x to the right, z towards the eye (the tip is nearest), the middle of the heart at 0
  const ZX = W([0, YX])[1], ZN = W([0, YN])[1], VN = PB * (ZCB - ZN) / (T_J - T_N);
  // the gold one's way as far as the top: a straight line from below on the right, through the crossing, up the left half, and down into the notch
  const HP = [], SX = 20;
  { const dx = -PT[0], dy = PT[1] - YX, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, L0 = SX / HS;
    for (let i = 0; i <= 240; i++) { const k = -L0 + (L0 + l) * i / 240; HP.push([ux * k, YX + uy * k]); }
    for (let i = 1; i <= 800; i++) { const th = TH_T + (TH_B - TH_T) * i / 800; HP.push([-hx(th), hy(th)]); }
    const tb = tanAt(TH_B), B0 = HP[HP.length - 1], B3 = [-R0 / HS, YN], bl = 0.42 * Math.hypot(B3[0] - B0[0], B3[1] - B0[1]), B1 = [B0[0] + tb[0] * bl, B0[1] - tb[1] * bl], B2 = [B3[0], B3[1] + bl];
    for (let i = 1; i <= 100; i++) { const u = i / 100, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; HP.push([a * B0[0] + b * B1[0] + c * B2[0] + d * B3[0], a * B0[1] + b * B1[1] + c * B2[1] + d * B3[1]]); } }
  const WP = HP.map(W), WS = [0]; for (let i = 1; i < WP.length; i++) WS.push(WS[i - 1] + Math.hypot(WP[i][0] - WP[i - 1][0], WP[i][1] - WP[i - 1][1]));
  const SEND = WS[WS.length - 1], LH = SEND - SX;
  const at = s => { s = Math.min(SEND, Math.max(0, s)); let a = 0, b = WS.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (WS[m] <= s) a = m; else b = m; } const f = (s - WS[a]) / (WS[b] - WS[a] || 1); return [mix(WP[a][0], WP[b][0], f), mix(WP[a][1], WP[b][1], f)]; };
  // how far along it at each moment: slowly while it is alone, faster and faster as it falls towards the crossing, round the heart, and into the notch at the pace the winding begins with
  const PW = (VX - V0) * T_X / (SX - V0 * T_X);
  const sOf = t => { if (t <= T_X) return V0 * t + (SX - V0 * T_X) * Math.pow(Math.max(0, t) / T_X, PW);
    const u = Math.min(1, (t - T_X) / (T_N - T_X)), a = VX * (T_N - T_X) / LH, b = VN * (T_N - T_X) / LH, u2 = u * u, u3 = u2 * u;
    return SX + LH * ((u3 - 2 * u2 + u) * a + (3 * u2 - 2 * u3) + (u3 - u2) * b); };
  // from the notch on they wind round each other, down to the place where they stay; how far round at each moment
  const PHI = [], PDT = 1 / 240, T_PE = T_J + 1.6;
  { let ph = 0; for (let t = T_N; t <= T_PE + 1e-9; t += PDT) { PHI.push(ph); ph += (t < T_J ? W1 * sm((t - T_N) / (T_J - T_N) * 1.3) : mix(W1, OM, sm((t - T_J) / 1.6))) * PDT; } }
  const phi = t => { if (t <= T_N) return 0; if (t >= T_PE) return PHI[PHI.length - 1] + OM * (t - T_PE); const f = (t - T_N) / PDT, i = Math.floor(f); return mix(PHI[i], PHI[Math.min(PHI.length - 1, i + 1)], f - i); };
  const wind = (t, sg) => { const u = Math.min(1, (t - T_N) / (T_J - T_N)), zc = ZN + (ZCB - ZN) * (1 - Math.pow(1 - u, PB)), r = mix(R0, RB, sm(u)) + 0.5 * Math.pow(Math.sin(Math.PI * u), 2), p = phi(t); return [-sg * r * Math.cos(p), zc - sg * r * Math.sin(p)]; };
  const posG = t => t <= T_N ? at(sOf(t)) : wind(t, 1);
  const posR = t => { if (t > T_N) return wind(t, -1); const p = at(sOf(t - DEL * (1 - sm((t - T_X - 0.4) / (T_N - T_X - 1.6))))); return [-p[0], p[1]]; };   // the rose one comes to the crossing a moment later: they pass, they do not meet
  const wellJ = (r2, m) => m * WD / Math.sqrt(1 + r2 * 0.5) * Math.exp(-r2 * 0.0011);

  // ----- what every shader here shares: where the two are and how heavy, the waves, and how deep the sheet lies at a place
  const U = { uG: { value: new V4() }, uR: { value: new V4() }, uW: { value: new V4(0, ZCB, T_J - 0.3, 0) }, uX: { value: new V4(0, ZX, T_X - 0.1, 0.34) }, uTs: { value: 0 }, uPhi: { value: 0 }, uBeat: { value: 0 }, uPx: { value: 1 }, uLit: { value: 1 }, uHot: { value: 1 } };
  const DIP = `uniform vec4 uG, uR, uW, uX; uniform float uTs, uPhi;
float well(vec2 d, float m) { float r2 = dot(d, d); return m * ${WD.toFixed(2)} * inversesqrt(1. + r2 * .5) * exp(-r2 * .0011); }
float wave(vec2 p) {
  float w = 0., a = uTs - uW.z, b = uTs - uX.z;
  if (a > 0.) { vec2 d = p - uW.xy; float r = length(d);
    w += sin(2. * atan(d.y, d.x) - 2. * uPhi + r * ${WK.toFixed(4)}) * smoothstep(1.7, 4.6, r) * (1. - smoothstep(a * ${WV.toFixed(2)} - 4., a * ${WV.toFixed(2)}, r)) / (1. + r * .15) * uW.w; }
  if (b > 0.) { float q = (length(p - uX.xy) - b * 6.5) * .8; w += uX.w * exp(-q * q) * cos(q * 2.2) * exp(-b * .5); }
  return w;
}
float dip(vec2 p) { return wave(p) - well(p - uG.xy, uG.z) - well(p - uR.xy, uR.z); }
`;
  const ADD = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);

  // ----- the sky: clouds of gas and a band of far stars, worked out once into a picture all round, and the nearer stars over it
  const NOISE = `float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + 1.), f.x), f.y), f.z); }
`;
  const SKY_VS = `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  const AX = new V3(0.30, 0.95, 0.06).normalize();        // the band of far stars lies low, along the edge of the sheet
  const cube = new THREE.WebGLCubeRenderTarget(512, { type: stage.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  { const bake = new THREE.Scene(), bm = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uAx: { value: AX } }, vertexShader: SKY_VS,
      fragmentShader: `precision highp float; in vec3 vP; out vec4 o; uniform vec3 uAx;
${NOISE}float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vn3(p); p = mat3(.36, .48, -.80, -.80, .60, .00, .48, .64, .60) * p * 2.02 + vec3(13.1, 7.7, 3.3); a *= .5; } return s; }
void main() {
  vec3 d = normalize(vP);
  vec3 wp = d * 1.5 + vec3(fbm(d * 2.1 + 5.), fbm(d * 2.1 + 17.), fbm(d * 2.1 + 31.)) * 1.4;
  float n1 = fbm(wp * 1.5), n2 = fbm(wp * 2.4 + 40.), n3 = fbm(d * 5. + 80.), n4 = fbm(wp * 2.0 + 70.);
  float bd = dot(d, uAx), band = exp(-bd * bd / .030);
  vec3 c = vec3(.0022, .0030, .0085);
  c += vec3(.010, .022, .085) * smoothstep(.44, .82, n1);
  c += vec3(.075, .012, .042) * smoothstep(.52, .84, n2) * (.30 + .70 * n1);
  c += vec3(.006, .040, .046) * smoothstep(.56, .90, n4) * .7;
  float lane = smoothstep(.40, .62, fbm(d * 7. + wp * 2.));
  c += band * (vec3(.085, .090, .125) * (.30 + .95 * n3) * (1. - .78 * lane) + vec3(.045, .040, .095) * n1);
  o = vec4(sqrt(c), 1.); }` }));
    bake.add(bm); const cc = new THREE.CubeCamera(1, 200, cube); cc.update(stage.renderer, bake); stage.renderer.setRenderTarget(null); bm.geometry.dispose(); bm.material.dispose(); }
  const USKY = { tSky: { value: cube.texture }, uGain: { value: 1 }, uT: stage.U.uT, uPxS: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: USKY, vertexShader: SKY_VS,
    fragmentShader: `precision highp float; in vec3 vP; out vec4 o; uniform samplerCube tSky; uniform float uGain;
void main() { vec3 c = texture(tSky, normalize(vP)).rgb; o = vec4(c * c * uGain, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  { const p = [], a = [], N1 = 2600, N2 = 1500;
    for (let i = 0; i < N1 + N2; i++) {
      let x, y, z;
      if (i < N1) { y = 1 - 2 * (i + 0.5) / N1; const r = Math.sqrt(1 - y * y), ph = i * 2.399963 + hsh(i * 1.3) * 0.7; x = r * Math.cos(ph); z = r * Math.sin(ph); }
      else { const k = i - N1, ph = hsh(k * 2.7 + 1) * 6.2832, h = (hsh(k * 3.9 + 2) + hsh(k * 5.1 + 3) + hsh(k * 7.7 + 4) - 1.5) * 0.24, b1 = new V3(1, 0, 0).cross(AX).normalize(), b2 = AX.clone().cross(b1), v = b1.multiplyScalar(Math.cos(ph)).add(b2.multiplyScalar(Math.sin(ph))).add(AX.clone().multiplyScalar(h)).normalize(); x = v.x; y = v.y; z = v.z; }
      p.push(x * 290, y * 290, z * 290);
      a.push(hsh(i * 5.9 + 7), (i < N1 ? 0.70 : 0.50) + 2.4 * Math.pow(hsh(i * 7.1 + 4), 6), hsh(i * 9.3 + 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(a), 3));
    const m = new THREE.Points(g, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, depthTest: true, depthWrite: false, uniforms: USKY,
      vertexShader: `precision highp float; in vec3 position; in vec3 aS; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform float uT, uPxS, uGain; out vec3 vC;
void main() { float tw = .78 + .22 * sin(uT * (1.2 + 2.4 * aS.x) + aS.x * 60.);
  vec3 col = aS.z > .82 ? vec3(1., .80, .60) : aS.z < .22 ? vec3(.66, .78, 1.) : vec3(.92, .94, 1.);
  float core = aS.y * uPxS, size = clamp(core, 1.8, 26.);
  vC = col * tw * uGain * 1.9 * min(1., (core * core + .25) / (size * size));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size; }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard; o = vec4(vC * (exp(-r2 * 5.) - .0067 + .9 * exp(-r2 * 26.)), 0.); }` }, ADD)));
    m.frustumCulled = false; m.renderOrder = -9; sky.add(m); }

  // ----- the sheet: space, drawn as lines. Finer in the middle, where the two are in the end; it dips under each of them, and the waves run through it
  {
    const N = 360, G = 100, p = [], ix = [], w = u => G * u * (0.4 + 0.6 * u * u);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) p.push(w(-1 + 2 * i / N), 0, w(-1 + 2 * j / N));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: true, depthWrite: true, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; out vec2 vP; out vec3 vK;
${DIP}void main() { vec2 p = position.xz; float wg = well(p - uG.xy, uG.z), wr = well(p - uR.xy, uR.z), wv = wave(p); vP = p; vK = vec3(wg, wr, wv);
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, wv - wg - wr, p.y, 1.); }`,
      fragmentShader: `precision highp float; in vec2 vP; in vec3 vK; out vec4 o; uniform float uLit, uBeat; uniform vec4 uW;
float lines(vec2 q, float wpx) { vec2 f = abs(fract(q - .5) - .5), dq = fwidth(q); vec2 a = (1. - smoothstep(dq * (wpx - .5), dq * (wpx + .5), f)) * (1. - smoothstep(.07, .26, dq)); return max(a.x, a.y); }
void main() {
  float fade = 1. - smoothstep(42., 88., length(vP)), depth = (vK.x + vK.y) / ${WD.toFixed(2)};
  vec2 dq = fwidth(vP); float farK = smoothstep(.10, .26, max(dq.x, dq.y));
  float L0 = lines(vP * .25, 1.0), L1 = lines(vP * .5, 1.0) * (1. - .8 * farK), L2 = lines(vP * 2., .75);
  vec3 tint = (vec3(1., .56, .14) * vK.x + vec3(1., .20, .40) * vK.y) / ${WD.toFixed(2)};
  float crest = max(vK.z, 0.) / max(uW.w, .05) * step(.01, uW.w) + max(vK.z, 0.) * 2.;
  vec3 lc = mix(vec3(.085, .21, .78), vec3(.42, .56, 1.), clamp(depth * .55, 0., 1.)) * (.50 + .70 * min(depth, 1.6)) + tint * .70 + vec3(.50, .46, 1.) * crest * .80;
  vec3 c = lc * (max(L0, L1) * .52 + L2 * .15) + vec3(.085, .21, .78) * .010 + tint * .030 + vec3(.26, .24, .70) * crest * .035;
  o = vec4(c * fade * uLit, 0.); }` }, ADD)));
    m.frustumCulled = false; m.renderOrder = 1; root.add(m); }

  // ----- the two stars: each a ball of fire with its light round it
  const STAR_VS = `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix; out vec3 vN; out vec3 vWp;
void main() { vN = position; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const STAR_FS = `precision highp float; in vec3 vN; in vec3 vWp; out vec4 o; uniform vec3 uCam, uCol; uniform float uT, uI, uSpin;
${NOISE}float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn3(p); p = p * 2.03 + vec3(13.1, 7.7, 3.3); a *= .5; } return s; }
void main() {
  vec3 n = normalize(vN), v = normalize(uCam - vWp); float mu = max(dot(n, v), 0.), c = cos(uSpin), s = sin(uSpin);
  vec3 q = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  float g = fbm(q * 4.5 + vec3(0., uT * .10, 0.)), g2 = fbm(q * 11. - vec3(uT * .16, 0., 0.)), gran = .40 + 2.6 * g * g2;
  vec3 col = uCol * gran * (.50 + .50 * pow(mu, .5)) + vec3(1., .86, .66) * pow(mu, 3.) * .16 * gran + uCol * pow(1. - mu, 2.5) * .7;
  o = vec4(col * uI, 1.); }`;
  const HALO_VS = `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform vec3 uC; uniform float uSize; out vec2 vP;
void main() { vec4 mv = viewMatrix * vec4(uC, 1.); mv.xy += position.xy * uSize; vP = position.xy; gl_Position = projectionMatrix * mv; }`;
  const HALO_FS = `precision highp float; in vec2 vP; out vec4 o; uniform vec3 uCol; uniform float uI;
void main() { float r2 = dot(vP, vP); if (r2 > 1.) discard;
  float sp = exp(-abs(vP.x) * 46.) * exp(-abs(vP.y) * 3.6) + exp(-abs(vP.y) * 46.) * exp(-abs(vP.x) * 3.6);
  float a = (.16 * exp(-r2 * 24.) + .085 * exp(-r2 * 6.) + .022 * exp(-r2 * 1.6) + .10 * sp) * (1. - smoothstep(.55, 1., r2));
  o = vec4(uCol * a * uI, 0.); }`;
  const ball = new THREE.SphereGeometry(1, 48, 32), quad = new THREE.PlaneGeometry(2, 2);
  const mkStar = col => {
    const u = { uCam: stage.U.uCam, uCol: { value: new V3(col[0], col[1], col[2]) }, uT: stage.U.uT, uI: { value: 1 }, uSpin: { value: 0 } };
    const body = new THREE.Mesh(ball, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: STAR_VS, fragmentShader: STAR_FS })); body.frustumCulled = false; root.add(body);
    const hu = { uC: { value: new V3() }, uSize: { value: 3 }, uCol: u.uCol, uI: { value: 1 } };
    const halo = new THREE.Mesh(quad, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: hu, vertexShader: HALO_VS, fragmentShader: HALO_FS }, ADD))); halo.frustumCulled = false; halo.renderOrder = 6; root.add(halo);
    return { body, u, hu };
  };
  const GOLD = [1.0, 0.52, 0.11], ROSE = [1.0, 0.17, 0.36];
  const gold = mkStar(GOLD), rose = mkStar(ROSE);

  // ----- the ways they went: a line of light on the sheet behind each. The straight ways they came by fade; what they went round each other stays
  const TE = T_PE + 2 * Math.PI / OM + 0.15, NT = Math.ceil(TE * 60);
  const TRAIL_VS = `precision highp float; in vec3 position; in vec3 aA; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uBeat, uKeep, uHot; out float vI; out float vS;
${DIP}void main() { float a = uTs - aA.x, on = smoothstep(0., .04, a); a = max(a, 0.);
  vI = on * (aA.y * uKeep * (1. + .45 * uBeat) + uHot * (1.5 * exp(-a * 1.4) + 3.5 * exp(-a * 8.))); vS = aA.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(position.x, dip(position.xz) + .10, position.z, 1.); }`;
  const TRAIL_FS = `precision highp float; in float vI; in float vS; out vec4 o; uniform vec3 uCol;
void main() { float e = 1. - vS * vS; o = vec4(uCol * vI * e * e, 0.); }`;
  // a ribbon along points [x, z, t, keep], lying on the sheet
  const ribbon = (pts, wd, col, keepU) => {
    const p = [], a = [], ix = [], n = pts.length;
    for (let i = 0; i < n; i++) { const A = pts[Math.max(0, i - 1)], B = pts[Math.min(n - 1, i + 1)]; let tx = B[0] - A[0], tz = B[1] - A[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      for (const s of [-1, 1]) { p.push(pts[i][0] - tz * s * wd, 0, pts[i][1] + tx * s * wd); a.push(pts[i][2], pts[i][3], s); }
      if (i < n - 1) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(a), 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -60,
      uniforms: Object.assign({ uCol: { value: new V3(col[0], col[1], col[2]) }, uKeep: keepU }, U), vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS }, ADD)));
    m.frustumCulled = false; m.renderOrder = 2; root.add(m); return m;
  };
  const UKEEP = { value: 0.5 }, UKEEPL = { value: 0.55 };
  const wayOf = (pos, tx) => { const out = []; for (let i = 0; i <= NT; i++) { const t = TE * i / NT, q = pos(t); out.push([q[0], q[1], t, t < tx ? 0 : t < T_N ? 1 : t < T_J + 0.3 ? 0.55 : 0.16]); } return out; };
  const WAYG = wayOf(posG, T_X), WAYR = wayOf(posR, T_X + DEL);
  ribbon(WAYG, 0.19, [1.0, 0.50, 0.10], UKEEP); ribbon(WAYR, 0.19, [1.0, 0.16, 0.34], UKEEP);

  // ----- the small lights: stars along the heart, which the waves wake; the stars of the letters; and the dust that gathers round the two
  // kinds: 0 a star of the heart, 1 a star of a letter, 2 a grain of dust
  const P = [], A = [], Q = [];
  const add = (p, a, q) => { P.push(p[0], p[1], p[2]); A.push(a[0], a[1], a[2], a[3]); Q.push(q[0], q[1], q[2], q[3]); };
  [WAYG, WAYR].forEach((way, w) => { let acc = 0.9, k = 0;
    for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i]; if (b[2] < (w ? T_X + DEL : T_X) + 0.03 || b[2] > T_N) continue; acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc >= 1.8) { acc -= 1.8; k++; add([b[0], 0.16, b[1]], [0, hsh(k * 3.7 + w * 19), 0.42 + 0.14 * hsh(k * 5.3 + w), w], [b[2], T_W + Math.hypot(b[0], b[1] - ZCB) / 6.2, 0, 0]); } } });
  const along = (pts, n) => { const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const out = []; let j = 0;
    for (let i = 0; i < n; i++) { const s = len[len.length - 1] * i / (n - 1); while (j < pts.length - 2 && len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j] || 1); out.push([mix(pts[j][0], pts[j + 1][0], f), mix(pts[j][1], pts[j + 1][1], f)]); } return out; };
  const through = (pts, per) => { const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out; };
  const M_PTS = [[-11.0, -1.9], [-11.0, 5.9], [-7.8, 0.9], [-4.6, 5.9], [-4.6, -1.9]].map(W);
  const S_PTS = [[10.5, 4.4], [8.9, 5.8], [6.7, 5.5], [5.5, 4.0], [6.3, 2.6], [8.0, 1.9], [9.7, 1.1], [10.4, -0.4], [9.4, -1.6], [7.2, -1.9], [5.5, -0.8]].map(W);
  [[M_PTS, along(M_PTS, 160), 21, GOLD, 0], [S_PTS, along(through(S_PTS, 14), 160), 19, ROSE, 1]].forEach(([knots, line, ns, col, w]) => {
    ribbon(line.map((p, i) => [p[0], p[1], mix(T_L0, T_L1, i / (line.length - 1)), 1]), 0.11, col, UKEEPL);
    const st = along(line, ns), isKnot = p => knots.some(k => Math.hypot(k[0] - p[0], k[1] - p[1]) < 0.75);
    st.forEach((p, i) => { const big = w === 0 ? isKnot(p) : i % 3 === 0; add([p[0], 0.18, p[1]], [1, hsh(i * 4.1 + w * 23 + 2), big ? 0.72 : 0.42, w], [mix(T_L0, T_L1, i / (ns - 1)), 0, big ? 1.25 : 0.7, 0]); }); });
  for (let i = 0; i < 1500; i++) { const rr = 2.0 + 2.9 * Math.pow(hsh(i * 1.7 + 3), 1.5); add([rr, hsh(i * 2.9 + 5) * 6.2832, 0.10 + 0.5 * hsh(i * 4.3 + 1) * hsh(i * 6.1 + 2)], [2, hsh(i * 5.7 + 9), 0.07 + 0.09 * hsh(i * 8.3 + 4), hsh(i * 9.9 + 6) > 0.5 ? 1 : 0], [0, 0, 0, 0]); }
  const NPT = P.length / 3;
  { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(A), 4)); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(Q), 4));
    const m = new THREE.Points(g, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, depthTest: true, depthWrite: false, uniforms: U,
      vertexShader: `precision highp float; in vec3 position; in vec4 aP; in vec4 aQ; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uBeat, uPx; out vec3 vC;
${DIP}const vec3 GOLD = vec3(1., .55, .13), ROSE = vec3(1., .20, .38), WHITE = vec3(1., .88, .74);
void main() {
  float kind = aP.x, seed = aP.y, sz = aP.z, I = 0.; vec3 w = position, col = mix(GOLD, ROSE, aP.w);
  float tw = .76 + .24 * sin(uTs * (1.5 + 2.5 * seed) + seed * 50.) + 1.2 * pow(max(0., sin(uTs * .7 + seed * 90.)), 40.);
  if (kind < .5) {
    float a0 = uTs - aQ.x, a1 = uTs - aQ.y;
    I = smoothstep(0., .3, a0) * (.16 + smoothstep(0., .4, a1) * (1. + 2.4 * exp(-max(a1, 0.) * 3.) + .8 * uBeat)) * tw;
    col = mix(col, WHITE, .25 + .5 * exp(-max(a1, 0.) * 2.) * step(0., a1)); sz *= .55 + .45 * smoothstep(0., .4, a1);
  } else if (kind < 1.5) {
    float a0 = uTs - aQ.x;
    I = smoothstep(0., .25, a0) * (1. + 3. * exp(-max(a0, 0.) * 3.) + .8 * uBeat) * tw * aQ.z; col = mix(col, WHITE, .35 + .4 * exp(-max(a0, 0.) * 2.5));
  } else {
    float a = uTs - ${T_J.toFixed(2)} - position.x * .35, ang = position.y + uTs * ${OM.toFixed(2)} * pow(${RB.toFixed(2)} / position.x, 1.5) * 1.9;
    w = vec3(uW.x + position.x * cos(ang), position.z, uW.y + position.x * sin(ang));
    I = smoothstep(0., 2., a) * (.25 + .75 * pow(.5 + .5 * cos(2. * (ang - uPhi) + position.x * 1.5), 2.)) * (.7 + .3 * tw) * (1. + .5 * uBeat) * .8;
  }
  if (I <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.); return; }
  w.y += dip(w.xz);
  vec4 mv = viewMatrix * vec4(w, 1.); float core = sz * uPx / max(-mv.z, .1), size = clamp(core, 1.7, 90.);
  vC = col * I * 2.4 * min(1., (core * core + .5) / (size * size));
  gl_Position = projectionMatrix * mv; gl_PointSize = size; }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard; o = vec4(vC * (exp(-r2 * 5.) - .0067 + .9 * exp(-r2 * 26.)), 0.); }` }, ADD)));
    m.frustumCulled = false; m.renderOrder = 3; root.add(m); }

  // ----- the eye's way: t; how far it keeps to the gold one, to the rose one (the rest: to a place of its own, x, z); how much must fit: half the width, half the height; from the side; from above; how soft what is near and far gets; how high it looks
  const CAM = [
    [0.0, 1, 0, 0, 0, 2.4, 2.6, 0.55, 0.20, 0.10, -0.9],
    [2.2, 1, 0, 0, 0, 2.6, 2.8, 0.25, 0.24, 0.10, -0.9],
    [3.0, 0.5, 0.5, 0, 0, 11, 7, 0.0, 0.34, 0.20, -0.6],
    [3.8, 0, 1, 0, 0, 2.6, 2.8, -0.45, 0.24, 0.10, -0.9],
    [5.2, 0, 1, 0, 0, 2.6, 2.8, -0.20, 0.22, 0.10, -0.9],
    [6.0, 0.5, 0.5, 0, 0, 6.5, 6.0, 0.0, 0.40, 0.22, -0.7],
    [T_X, 0, 0, 0, ZX, 4.2, 4.2, 0.0, 0.46, 0.16, -1.0],
    [7.3, 1, 0, 0, 0, 4.5, 4.5, 0.25, 0.40, 0.16, -0.8],
    [8.4, 1, 0, 0, 0, 5.0, 5.0, 0.50, 0.36, 0.16, -0.8],
    [9.7, 0.5, 0.5, 0, 0, 22.5, 14, 0.0, 0.80, 0.50, 0.0],
    [11.2, 0.5, 0.5, 0, 0, 12, 9, 0.0, 0.55, 0.30, -0.3],
    [T_N, 0.5, 0.5, 0, 0, 3.6, 3.8, 0.0, 0.36, 0.12, -0.9],
    [13.6, 0.5, 0.5, 0, 0, 3.2, 3.4, 0.35, 0.30, 0.10, -1.0],
    [T_J, 0.5, 0.5, 0, 0, 3.0, 3.2, 0.60, 0.26, 0.10, -1.1],
    [T_J + 1.6, 0.5, 0.5, 0, 0, 3.4, 3.4, 0.75, 0.24, 0.10, -1.1],
    [T_J + 3.0, 0.5, 0.5, 0, 0, 7.5, 7.0, 0.50, 0.36, 0.25, -0.6],
    [18.9, 0, 0, 0, -1.5, 11, 11, 0.15, 0.66, 0.30, 0.0],
    [20.8, 0, 0, 0, 0, 21.2, 18.6, 0.0, 1.10, 0.50, 0.0],
    [T_GLOW, 0, 0, 0, 0, 21.6, 19.0, 0.0, 1.10, 0.50, 0.0],
  ];
  function eye(t) {
    const K = CAM, n = K.length, NC = K[0].length; if (t <= K[0][0]) return K[0]; if (t >= K[n - 1][0]) return K[n - 1];
    let k = 0; while (K[k + 1][0] < t) k++;
    const a = K[Math.max(0, k - 1)], b = K[k], c = K[k + 1], d = K[Math.min(n - 1, k + 2)], u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u, out = [t];
    for (let i = 1; i < NC; i++) {
      const lg = i === 5 || i === 6, f = lg ? Math.log : x => x, A0 = f(a[i]), B0 = f(b[i]), C0 = f(c[i]), D0 = f(d[i]);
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
    // drawn back so far that the whole bead is seen, the eye comes nearer: the heart keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[5] / tanH, e[6] / tanV), RBEAD / KQ, wide);
    const cx = mix(e[3] * own + g[0] * e[1] + r[0] * e[2], 0, wide), cz = mix(e[4] * own + g[2] * e[1] + r[2] * e[2], 0, wide), cy = mix(e[10], 0, wide), az = mix(e[7], 0, wide) + 0.008 * Math.sin(t * 0.31), el = mix(e[8], 1.06, wide) + 0.004 * Math.sin(t * 0.23);
    return { pos: [cx + D * Math.cos(el) * Math.sin(az), cy + D * Math.sin(el), cz + D * Math.cos(el) * Math.cos(az)], tgt: [cx, cy, cz], focus: D, ap: mix(e[9], 0.5, wide), wide, exp: 1.1, bloom: 0.36, ext: mix(Math.max(e[5], e[6]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const pulse = (a, tau) => a < 0 ? 0 : (1 - Math.exp(-a / 0.06)) * Math.exp(-a / tau);
  function frame(st, c) {
    const t = st.t, g = posG(t), r = posR(t), d2 = (g[0] - r[0]) * (g[0] - r[0]) + (g[1] - r[1]) * (g[1] - r[1]);
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const bound = sm((t - T_J + 0.2) / 1.4), flash = pulse(t - T_J, 0.9), near = Math.exp(-d2 / 14) * (1 - bound), mass = 1 + 0.25 * bound + 0.05 * beat;
    const y = -wellJ(0, mass) - wellJ(d2, mass) + RS * 0.9, sz = RS * (1 + 0.10 * bound + 0.05 * beat);
    const G3 = [g[0], y, g[1]], R3 = [r[0], y, r[1]];
    U.uG.value.set(g[0], g[1], mass, 0); U.uR.value.set(r[0], r[1], mass, 0);
    U.uW.value.w = 0.33 * sm((t - T_J + 0.3) / 1.5) * (1 + 0.9 * beat); U.uTs.value = t; U.uPhi.value = phi(t); U.uBeat.value = beat; U.uPx.value = c.pxq / KQ;
    U.uLit.value = Math.min(1, 0.15 + t / 1.4);
    UKEEP.value = 0.42 + 0.60 * bound; UKEEPL.value = 0.80; U.uHot.value = 1 - 0.8 * sm((t - T_J + 0.4) / 1.2);
    // alone each burns evenly; passing the other it flares; bound, both burn brighter than they did
    const I = 0.80 + 0.22 * bound + 0.7 * flash + 0.3 * near + 0.20 * beat;
    [[gold, G3, 0.0], [rose, R3, 2.0]].forEach(([s, p, k]) => {
      s.body.position.set(p[0], p[1], p[2]); s.body.scale.setScalar(sz * (k ? 0.94 : 1)); s.u.uI.value = I; s.u.uSpin.value = t * 0.35 + k;
      s.hu.uC.value.set(p[0], p[1], p[2]); s.hu.uSize.value = sz * (5.4 + 1.4 * bound + 2.4 * flash + 1.2 * near + 0.8 * beat) * (1 + 0.03 * Math.sin(t * 5.3 + k)); s.hu.uI.value = I; });
    const L = look(t, c.asp, st.vh, 1 / st.rn, G3, R3);
    U.uLit.value *= mix(1, 0.52, sm((L.focus - 40) / 80));
    USKY.uGain.value = Math.min(1, 0.2 + t / 1.6); USKY.uPxS.value = c.pxq / 520;
    L.exp *= Math.min(1, 0.25 + t / 1.6);
    return L;
  }
  return { scene, camera, sky, frame, depthCoc: true, edge: [0.80, 0.82, 1.0], last: null, T: { T_X, T_N, T_J, T_GLOW, T_BEAT }, count: NPT, root, way: { ZX, ZN, ZCB, SEND, VN } };
}

export function startHeartsV39(root, assets) {
  const glc = root.querySelector("#hv39-gl");
  const stage = makeStage(THREE, root.querySelector("#hv39-3d")), gravity = makeGravity(THREE, stage);
  // the ten finished scenes are made one at a time, a frame apart, while the page is still getting ready: made all at once they held everything up for seconds
  let home = null, marbles = null, umbrellas = null, trains = null, balloons = null, fireworks = null, magnets = null, clockwork = null, dominoes = null, cranes = null;
  const toMake = [() => { home = makeHome(THREE, stage); }, () => { marbles = makeMarbles(THREE, stage); }, () => { umbrellas = makeUmbrellas(THREE, stage); }, () => { trains = makeTrains(THREE, stage); }, () => { balloons = makeBalloons(THREE, stage); }, () => { fireworks = makeFireworks(THREE, stage); }, () => { magnets = makeMagnets(THREE, stage); }, () => { clockwork = makeClockwork(THREE, stage); }, () => { dominoes = makeDominoes(THREE, stage); }, () => { cranes = makeCranes(THREE, stage); }];
  let warmed = false;
  const gl = glc.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no webgl2");
  let dead = false, raf = 0;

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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, HOME = (HOUSE + STEP) % N;
  const CK = (CRANES < HOME ? CRANES + 1 : CRANES) * 6, DK = (DOMINOES < HOME ? DOMINOES + 1 : DOMINOES) * 6, QK = (CLOCK < HOME ? CLOCK + 1 : CLOCK) * 6, MK = (MAGNETS < HOME ? MAGNETS + 1 : MAGNETS) * 6, FK = (FIRE < HOME ? FIRE + 1 : FIRE) * 6, BK = (BALLOON < HOME ? BALLOON + 1 : BALLOON) * 6, TK = (TRAIN < HOME ? TRAIN + 1 : TRAIN) * 6, UK = (UMB < HOME ? UMB + 1 : UMB) * 6, RK = (MARB < HOME ? MARB + 1 : MARB) * 6, HMK = (HOUSE < HOME ? HOUSE + 1 : HOUSE) * 6;      // where the cranes' bead, the dominoes', the clockwork's and the magnets' are among the beads as they are drawn   // the meadow, the tide, the sky, the lake, the cloth, the dress, then the kites, each the next one down
  const SIDE = [dots[STORM][0] - dots[MORN][0], dots[STORM][1] - dots[MORN][1]];
  { const l = Math.hypot(SIDE[0], SIDE[1]); SIDE[0] /= l; SIDE[1] /= l; }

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
layout(location=2) in vec2 aB;   // 1 an empty bead, 2 the storm, 3 the morning, 4 the meadow, 5 the tide, 6 the sky, 7 the lake, 8 the cloth, 9 the dress, 10 the kites, 11 the oasis, 12 the snow, 13 the hot chocolate, 14 the ink, 15 the bloom, 16 the seahorses, 17 the cranes, 18 the dominoes, 19 the clockwork, 20 the magnets, 21 the fireworks, 22 the balloons, 23 the trains, 24 the umbrellas, 25 the marbles, 26 the home, 27 the gravity (ours; these eleven are drawn over their beads by three.js); extra light
uniform vec2 uView; uniform float uPx;
out vec2 vQ; flat out vec4 vI;
void main() { vQ = aQ * 4.8; vI = vec4(aA.w, aA.z * uPx, aB.x, aB.y); gl_Position = vec4((aA.xy + aQ * 4.8 * aA.z) * uView, 0., 1.); }`;
  const FS_DOT = COMMON + `
uniform vec3 uFlash;   // lightning: how bright now, where across the sky, which bolt
uniform vec2 uSide;    // which way the storm's bead lies
uniform float uS;      // the meadow's story, in seconds (here it has ended)
uniform float uW;      // the tide's story, in seconds (ended too)
uniform vec3 uSun, uMoon;   // the two bodies: where, and how big
uniform sampler2D uNeb, uSunT, uCor, uPl;   // the pictures: the sky's dust, the sun and the moon side by side in one, his light round her, the three worlds side by side
uniform vec4 uC;       // how far round the heart they have drawn, how much of him she covers, the jewel, the seconds
in vec2 vQ; flat in vec4 vI;
out vec4 o;
vec4 cloud(vec2 q, float sc, vec2 drift, float cover, vec3 lit, vec3 shd, float warp) {
  vec2 p = q * vec2(sc * .58, sc) + drift;
  if (warp > 0.) p += (fbm3(p * .5 + 3. + vec2(0., uT * .05)) - .5) * warp;
  float lo, d = fbmLo(p, lo), d2 = fbm3(p + vec2(.14, .3));
  float a = smoothstep(cover, cover + .2, d);
  float sh = clamp(.5 + (lo - d2) * 3.4, 0., 1.);
  vec3 c = mix(shd, lit, sh);
  c = mix(c, lit, smoothstep(cover + .02, cover + .12, d) * (1. - smoothstep(cover + .12, cover + .3, d)) * .35);   // a lit rim
  return vec4(c * a, a);
}
// How far p is from the edge of a heart about one unit across (below zero inside).
float hd(vec2 p) { p.y += .12; float a = dot(p, p) - 1., y3 = p.y * p.y * p.y, F = a * a * a - p.x * p.x * y3;
  vec2 g = vec2(6. * p.x * a * a - 2. * p.x * y3, 6. * p.y * a * a - 3. * p.x * p.x * p.y * p.y); return F / max(length(g), .02); }
// The spring (سلسبيل): where it runs at each depth of the field, and how wide.
const float HOR = -.07;
float strX(float dp) { return -.05 + (.03 + dp * .5) * sin(dp * 13. - .84); }
float strW(float dp) { return .003 + dp * .06; }
// The story: the field waits, dry and in bud; the spring comes down from the hills and what it reaches opens.
float reach(float dp) { return 2. + 8. * pow(min(dp, 1.), .625); }   // when the water gets this far
// One row of heart flowers. cell: spacing; yTop..yBot: the strip of field they grow in; many: how full; haze: how far off (paler).
vec4 flower(vec2 q, float ox, float cell, float seed, float px, float yTop, float yBot, float many, float haze) {
  q.x += ox;
  vec2 u = q / cell, id = floor(u), f = fract(u) - .5;
  vec2 qq = (id + .5) * cell;
  if (qq.y > yTop + cell || qq.y < yBot - cell) return vec4(0.);
  vec3 r = hash3(id + seed * 5.3);
  // more of them where the water is, none in it, and room left round the chosen one
  float dpc = max(HOR - qq.y, 0.), dxs = abs(qq.x - ox - strX(dpc)) - strW(dpc);
  if (dxs < cell * .3) return vec4(0.);
  if (length(vec2(qq.x - ox, qq.y) - vec2(-.04, -.30)) < .085 + cell * .5) return vec4(0.);
  if (r.x > many * mix(.5, 1.7, exp(-dxs * 9.))) return vec4(0.);
  float ppx = px * cell, show = smoothstep(2., 5., .16 * ppx);
  if (show <= 0.) return vec4(0.);
  float b = smoothstep(0., 1.6, uS - reach(dpc) - max(dxs, 0.) * 10.);   // in bud until the water has come, nearest the water first
  float sz = mix(.13, .19, r.y) * mix(.36, 1., b) * (1. + .22 * sin(b * 3.1416)), aa = 1.2 / ppx;
  float sway = .05 * sin(uT * (.7 + .3 * r.y) + r.z * 20. + qq.x * 8.) + .04 * sin(uT * .43 + qq.x * 3.);
  vec2 head = vec2((r.z - .5) * .36, .10 + (fract(r.x * 31.) - .5) * .18);
  float t = clamp((f.y + .5) / (head.y + .5), 0., 1.);
  float sx = head.x + sway * t * t;
  float stem = smoothstep(.014 + aa, .014 - aa, abs(f.x - sx)) * step(f.y, head.y) * smoothstep(-.5, -.2, f.y);
  // a leaf on the stem
  vec2 lf = f - vec2(sx + .05 * sign(r.z - .5), mix(-.3, -.1, r.y));
  lf.x *= sign(r.z - .5);
  float leaf = smoothstep(aa, -aa, length(lf * vec2(1., 2.2) - vec2(0., lf.x * .9)) - .05);
  vec2 l = f - head - vec2(sway, 0.);
  float rot = sway * 2.2, cs = cos(rot), sn = sin(rot);
  vec2 p = vec2(cs * l.x - sn * l.y, sn * l.x + cs * l.y) / sz * 1.25; p.y += .12;
  float a = dot(p, p) - 1., y3 = p.y * p.y * p.y;
  float F = a * a * a - p.x * p.x * y3;
  vec2 g = vec2(6. * p.x * a * a - 2. * p.x * y3, 6. * p.y * a * a - 3. * p.x * p.x * p.y * p.y);
  float dd = F / max(length(g), .02) * sz / 1.25;
  float fill = smoothstep(aa, -aa, dd);
  float k = fract(r.x * 13.7);
  vec3 col = k < .4 ? vec3(1., .30, .50) : k < .65 ? vec3(1., .72, .24) : k < .85 ? vec3(1., .80, .88) : vec3(.74, .50, 1.);
  col = mix(vec3(.36, .60, .26), col, b);
  col = mix(col * .74, col, smoothstep(0., -.05, dd));
  col += vec3(1., .96, .9) * (.26 * clamp(p.y * .5 + .35 - p.x * .25, 0., 1.) + .4 * smoothstep(.34, .0, length(p - vec2(-.42, .42))));
  vec3 green = vec3(.13, .40, .16);
  vec3 c = mix(green, col, fill);
  float al = max(max(stem, leaf), fill);
  c = mix(c, vec3(.56, .74, .62), haze);
  return vec4(c * al, al) * show;
}
// The chosen one (مصطفى): one heart at the water's edge that does not stop growing. Its stem climbs out of the sky and through the dark to the moon,
// and there it becomes the moon: a great heart of gold, and the spring follows it up and covers it with clear water.
const vec2 CB = vec2(-.035, -.44);
const float YTOP = 4.2, BIG = .19;
float climb() { float u = clamp((uS - 11.5) / 12.5, 0., 1.); return u * u * u * (u * (u * 6. - 15.) + 10.); }
float stemX(float y) { float h = y - CB.y; return CB.x + .06 * sin(h * 1.9) * smoothstep(0., .8, h) * smoothstep(YTOP - CB.y, YTOP - CB.y - .9, h); }
vec4 chosen(vec2 q, float px) {
  float grow = smoothstep(reach(.37), reach(.37) + 3., uS), hb = smoothstep(9., 10.6, uS), E = climb();
  float big = smoothstep(23.4, 26.6, uS), lv = smoothstep(26.8, 30.6, uS);
  float tip = CB.y + .20 * mix(.2, 1., grow) + (YTOP - CB.y - .20) * E;
  float sz = mix(.058 * mix(.3, 1., hb) * (1. + .22 * sin(hb * 3.1416)), BIG, big);
  float sx = stemX(q.y), dx = q.x - sx;
  if (abs(dx) > .62 || q.y < CB.y - .03 || q.y > tip + .75) return vec4(0.);
  float aa = 1.2 / px;
  float sway = (.012 * sin(uT * .55) + .006 * sin(uT * .23 + 1.)) * (1. - big);
  float nearTip = smoothstep(tip - .2, tip, q.y);
  float sw = .0036 + .0016 * smoothstep(1.2, 0., tip - q.y) * E;
  float stem = smoothstep(sw + aa, sw - aa, abs(dx - sway * nearTip * nearTip)) * step(CB.y, q.y) * step(q.y, tip);
  // leaves, one after another up the stem, each opening as the tip passes it
  float lc = floor((q.y - CB.y) / .09 - .1), ly = CB.y + (lc + .6) * .09, sg = mod(lc, 2.) < .5 ? 1. : -1.;
  float open = smoothstep(ly + .02, ly + .16, tip) * step(0., lc);
  vec2 lf = vec2(q.x - stemX(ly), q.y - ly); lf.x *= sg;
  lf = vec2(lf.x * .8 + lf.y * .6, -lf.x * .6 + lf.y * .8) - vec2(.024, 0.);
  float leaf = smoothstep(aa, -aa, length(lf * vec2(1., 2.6)) - .024 * open) * step(.01, open);
  // the water going up after it: light running along the stem
  float wy = CB.y + (YTOP - CB.y) * smoothstep(13., 26.8, uS);
  float wetS = smoothstep(wy + .02, wy - .06, q.y) * smoothstep(13., 14.5, uS);
  vec3 green = mix(vec3(.12, .40, .16), vec3(.34, .70, .76), wetS * .5);
  vec2 bq = vec2(dx - sway * nearTip * nearTip, (fract(q.y * 7. - uT * .9) - .5) / 7.);
  float bead = smoothstep(.0105 + aa, .0105 - aa, length(bq)) * wetS * step(CB.y, q.y) * step(q.y, tip - .01);
  // a small heart opens beside each leaf, rose then gold, turn about
  vec2 bl = vec2(q.x - stemX(ly) + sg * .034, q.y - ly - .03);
  float bo = smoothstep(ly + .2, ly + .55, tip) * step(0., lc), bsz = .017 * bo + .0001;
  float bud = smoothstep(aa / bsz, -aa / bsz, hd(bl / bsz * 1.25)) * step(.02, bo);
  vec3 budC = (mod(lc, 4.) < 1.5 ? vec3(1., .40, .58) : vec3(1., .76, .34)) + vec3(.35) * smoothstep(.012, .0, length(bl - vec2(-.005, .006)));
  // gold dust shaken from the heart as it climbs
  vec2 du = vec2(dx * 60., q.y * 60. + uT * 1.6), di = floor(du); vec3 dr = hash3(di + 31.);
  vec2 df = fract(du) - .5 - (dr.yz - .5) * .6;
  float dust = step(dr.x, .34) * exp(-dot(df, df) * 34.) * exp(-abs(dx) * 16.) * smoothstep(tip - .75, tip - .05, q.y) * step(q.y, tip + .06) * min(1., E * (1. - E) * 9.) * (.5 + .5 * sin(uT * (3. + 4. * dr.y) + dr.z * 40.));
  vec2 hc = vec2(stemX(tip) + sway, tip + sz * .55), l = q - hc;
  float beat = 1. + .05 * pow(max(0., sin(uT * 1.9)), 6.) + .03 * pow(max(0., sin(uT * 1.9 - .5)), 6.);
  float rot = sway * 3., cs = cos(rot), sn = sin(rot);
  vec2 p = vec2(cs * l.x - sn * l.y, sn * l.x + cs * l.y) / (sz * beat) * 1.25; p.y += .12;
  float a = dot(p, p) - 1., y3 = p.y * p.y * p.y;
  float F = a * a * a - p.x * p.x * y3;
  vec2 g = vec2(6. * p.x * a * a - 2. * p.x * y3, 6. * p.y * a * a - 3. * p.x * p.x * p.y * p.y);
  float dd = F / max(length(g), .02) * sz / 1.25;
  float fill = smoothstep(aa, -aa, dd);
  vec3 col = mix(vec3(1., .22, .42), vec3(1., .62, .30), clamp(p.y * .45 + .45, 0., 1.));
  // on the moon it is all gold
  vec3 au = mix(vec3(.93, .56, .12), vec3(1., .86, .42), clamp(p.y * .4 + .55 - p.x * .2, 0., 1.));
  if (big > 0. && fill > 0.) au *= .88 + .2 * fbm3(p * 2.2 + 3.);
  col = mix(col, au, big);
  col = mix(vec3(.36, .60, .26), col, hb);
  col = mix(col * .8, col, smoothstep(0., -.012 - .03 * big, dd));
  col += vec3(1., .96, .88) * (.30 * clamp(p.y * .5 + .35 - p.x * .25, 0., 1.) + .55 * smoothstep(.36, .0, length(p - vec2(-.42, .42)))) * (1. - .45 * big);
  col = mix(col, vec3(1., .9, .6), smoothstep(-.004, 0., dd) * fill * .55);    // a rim of gold
  float rr = length(l) / sz;
  float glow = (exp(-rr * rr * .55) * .42 + exp(-rr * 1.1) * .16) * (.85 + .25 * (beat - 1.) * 20.);
  float an = atan(l.y, l.x), rays = .5 + .5 * sin(an * 9. + uT * .25) * sin(an * 5. - uT * .17);
  glow += rays * exp(-rr * .9) * .10 * smoothstep(.8, 1.6, rr);
  glow *= hb;
  float bt = uS - 10.3;   // as it opens, one ring of light goes out over the field
  if (bt > 0. && bt < 5.) glow += exp(-pow((rr - bt * 2.6) * 1.5, 2.)) * exp(-bt * 1.2) * .9 * smoothstep(4.8, 3.2, rr);
  bt = uS - 26.4;         // and one more when it has become the moon
  if (bt > 0. && bt < 6.) glow += exp(-pow((rr - 1. - bt * .9) * 2.2, 2.)) * exp(-bt * .8) * .8;
  vec3 c = mix(green, col, fill);
  float al = max(max(stem, leaf), fill);
  if (fill < .5) { c = mix(c, budC, bud); al = max(al, bud); }
  c = mix(c, vec3(.74, .93, 1.) + vec3(.5) * smoothstep(.008, .0, length(bq - vec2(-.003, .003))), bead * (1. - fill)); al = max(al, bead * (1. - fill));
  vec3 outc = c * al + vec3(1., .82, .46) * (glow + dust * .9) * (1. - fill);
  // the clear water: it rises over the heart from below and stays, a skin of it all round, light moving in it
  if (lv > 0.) {
    // the water's own outline: the same heart, a little larger all round
    vec2 pw = (p + vec2(0., .03)) / (1.11 + .012 * sin(atan(p.y, p.x) * 5. + uT * 1.3));
    float a2 = dot(pw, pw) - 1., w3 = pw.y * pw.y * pw.y, F2 = a2 * a2 * a2 - pw.x * pw.x * w3;
    vec2 g2 = vec2(6. * pw.x * a2 * a2 - 2. * pw.x * w3, 6. * pw.y * a2 * a2 - 3. * pw.x * pw.x * pw.y * pw.y);
    float wd = F2 / max(length(g2), .02) * sz * 1.11 / 1.25;
    float wfill = smoothstep(aa, -aa, wd);
    float level = mix(-1.5, 1.6, lv) + .035 * sin(p.x * 7. + uT * 2.2) * (1. - lv);
    float cov = wfill * smoothstep(level + .03, level - .03, p.y);
    vec2 wp = p * 3.2;
    float ca = pow(max(0., 1. - abs(nz(wp + vec2(uT * .22, uT * .10)) - nz(wp * 1.13 - vec2(uT * .18, -uT * .12) + 9.)) * 4.), 2.);
    float skin = cov * (1. - fill);                                        // water past the heart's own edge
    vec3 wcol = outc * mix(vec3(1.), vec3(.86, .97, 1.06), cov * fill);     // gold seen through it, a breath cooler
    wcol += vec3(.95, 1., 1.) * ca * .15 * cov * fill;
    // her small hearts, rose, going round in the water over his gold
    if (cov * fill > 0. && lv > .85) for (int i = 0; i < 5; i++) {
      float ang = uT * .33 + float(i) * 1.2566, hsz = .10 + .02 * sin(float(i) * 2.1);
      vec2 hp = (p - vec2(cos(ang) * .60, sin(ang) * .40 + .22)) / hsz; hp.y -= .12;
      float tl = .3 * sin(uT * .8 + float(i)), sh = smoothstep(.12, -.12, hd(vec2(cos(tl) * hp.x - sin(tl) * hp.y, sin(tl) * hp.x + cos(tl) * hp.y) * 1.25));
      wcol = mix(wcol, vec3(1., .50, .66) + vec3(.4) * smoothstep(.5, .0, length(hp - vec2(-.3, .35))), sh * .8 * cov * fill * smoothstep(.85, 1., lv));
    }                       // the light net
    wcol = mix(wcol, vec3(.55, .84, 1.) * .5 + vec3(1.) * ca * .12, skin * .5);
    wcol += vec3(1.) * skin * smoothstep(-.007, -.001, wd) * .6;            // its bright outer edge
    wcol += vec3(1.) * cov * (.5 * smoothstep(.30, .0, length(p - vec2(-.46, .50))) + .22 * smoothstep(.14, .0, length(p - vec2(.50, .26) - .03 * vec2(sin(uT * .7), cos(uT * .9)))));
    wcol += vec3(.8, .95, 1.) * wfill * exp(-abs(p.y - level) * 40.) * .7 * (1. - smoothstep(.9, 1., lv));   // the rising line
    outc = wcol; al = max(al, skin * .5);
  }
  return vec4(outc, al);
}
// A butterfly or two, wandering.
vec4 bfly(vec2 q, float cell, float seed, float px) {
  vec2 u = q / cell + vec2(uT * .02, 0.), id = floor(u), f = fract(u) - .5;
  vec3 r = hash3(id + seed + 77.);
  if (r.x > .6) return vec4(0.);
  float ppx = px * cell; if (ppx < 90.) return vec4(0.);
  float tt = uT * (.35 + .3 * r.y) + r.z * 30.;
  vec2 c = vec2(.26 * sin(tt * 1.3) + .06 * sin(tt * 5.1), .2 * sin(tt * 1.9 + 1.) + .05 * sin(tt * 7.3));
  vec2 p = (f - c) / .05;
  float tilt = .5 * cos(tt * 1.3); p = vec2(cos(tilt) * p.x - sin(tilt) * p.y, sin(tilt) * p.x + cos(tilt) * p.y);
  float flap = .25 + .75 * abs(sin(uT * 9. + r.z * 9.));
  p.x = abs(p.x) / flap;
  float aa = 1.3 / (ppx * .05);
  float up = length((p - vec2(.52, .22)) / vec2(.52, .62)) - 1., lo = length((p - vec2(.38, -.42)) / vec2(.38, .44)) - 1.;
  float wing = smoothstep(aa, -aa, min(up, lo) * .4);
  float body = smoothstep(aa, -aa, length(vec2(p.x * flap * 3.2, p.y * .75)) - .55);
  vec3 wc = r.y < .34 ? vec3(1., .62, .14) : r.y < .67 ? vec3(1., .97, .9) : vec3(.42, .68, 1.);
  wc = mix(wc, wc * .35, smoothstep(-.35, .0, min(up, lo)));
  vec3 col = mix(wc, vec3(.12, .08, .06), body);
  float al = max(wing, body);
  return vec4(col * al, al);
}
// ---------- the tide. The golden heart is the moon now (المصطفى), and the sea under it is hers (سلسبيل): it rises to him.
const vec2 MO = vec2(0., .14);
const float MSZ = .105;
float q5(float u) { u = clamp(u, 0., 1.); return u * u * u * (u * (u * 6. - 15.) + 10.); }
// the top of the water: level at first, then it swells toward the heart
float seaTop(float x) { float r = q5((uW - 12.) / 10.); return -.16 + .055 * r + .20 * r * exp(-x * x * 19.) + .0025 * sin(x * 46. - uT * 1.5) * r; }
// the heart of gold under its skin of clear water, as the meadow's story left it
vec4 moonH(vec2 l, float px) {
  float aa = 1.2 / px, sz = MSZ;
  float beat = 1. + .04 * pow(max(0., sin(uT * 1.9)), 6.) + .025 * pow(max(0., sin(uT * 1.9 - .5)), 6.);
  vec2 p = l / (sz * beat) * 1.25; p.y += .12;
  float a = dot(p, p) - 1., y3 = p.y * p.y * p.y, F = a * a * a - p.x * p.x * y3;
  vec2 g = vec2(6. * p.x * a * a - 2. * p.x * y3, 6. * p.y * a * a - 3. * p.x * p.x * p.y * p.y);
  float dd = F / max(length(g), .02) * sz / 1.25, fill = smoothstep(aa, -aa, dd);
  vec3 au = mix(vec3(.95, .52, .10), vec3(1., .80, .34), clamp(p.y * .4 + .55 - p.x * .2, 0., 1.));
  au *= .88 + .2 * fbm3(p * 2.2 + 3.);
  // once they have met her rose goes up into him: one heart of two halves, gold and rose, a seam of light between
  float join = smoothstep(21.5, 27.5, uW);
  if (join > 0.) {
    float sx = .26 * sin(p.y * 2.3 + .5 + .35 * sin(uT * .5)), lvl = mix(-1.35, 1.6, join) + .05 * sin(p.x * 6. + uT * 2.2) * (1. - join);
    float under = smoothstep(lvl + .05, lvl - .05, p.y), side = smoothstep(-.035, .035, p.x - sx) * under;
    vec3 ro = mix(vec3(.93, .20, .42), vec3(1., .56, .68), clamp(p.y * .4 + .55 - p.x * .2, 0., 1.)) * (.88 + .2 * fbm3(p * 2.2 + 9.));
    au = mix(au, ro, side);
    au += vec3(1., .93, .86) * (exp(-pow((p.x - sx) / .05, 2.)) * under * .55 + exp(-abs(p.y - lvl) * 26.) * .5 * (1. - smoothstep(.9, 1., join)) * step(sx, p.x));
  }
  au = mix(au * .8, au, smoothstep(0., -.022, dd));
  au += vec3(1., .96, .88) * (.30 * clamp(p.y * .5 + .35 - p.x * .25, 0., 1.) + .55 * smoothstep(.36, .0, length(p - vec2(-.42, .42)))) * .55;
  au = mix(au, vec3(1., .9, .6), smoothstep(-.003, 0., dd) * fill * .55);
  vec2 pw = (p + vec2(0., .02)) / (1.075 + .010 * sin(atan(p.y, p.x) * 5. + uT * 1.3));
  float a2 = dot(pw, pw) - 1., w3 = pw.y * pw.y * pw.y, F2 = a2 * a2 * a2 - pw.x * pw.x * w3;
  vec2 g2 = vec2(6. * pw.x * a2 * a2 - 2. * pw.x * w3, 6. * pw.y * a2 * a2 - 3. * pw.x * pw.x * pw.y * pw.y);
  float wd = F2 / max(length(g2), .02) * sz * 1.075 / 1.25, wfill = smoothstep(aa, -aa, wd);
  vec2 wp = p * 3.2;
  float ca = pow(max(0., 1. - abs(nz(wp + vec2(uT * .22, uT * .10)) - nz(wp * 1.13 - vec2(uT * .18, -uT * .12) + 9.)) * 4.), 2.);
  float skin = wfill * (1. - fill);
  vec3 c = au * fill * vec3(1.04, .96, .90);
  c += vec3(1., .97, .9) * ca * .10 * fill;
  c = mix(c, vec3(.50, .80, 1.) * .55 + vec3(1.) * ca * .12, skin * .4);
  c += vec3(.9, .97, 1.) * skin * smoothstep(-.004, -.0006, wd) * .7;
  c += vec3(1.) * wfill * (.5 * smoothstep(.30, .0, length(p - vec2(-.46, .50))) + .22 * smoothstep(.14, .0, length(p - vec2(.50, .26) - .03 * vec2(sin(uT * .7), cos(uT * .9)))));
  return vec4(c, max(fill, skin * .4));
}
// ---------- the sky. A small world lit from one side.
vec4 orb(vec2 l, float r, float tile, vec3 L, float px) {
  float dd = length(l) / r; if (dd > 1.15) return vec4(0.);
  float aa = 1.3 / (px * r), m = smoothstep(1. + aa, 1. - aa, dd);
  vec3 n = vec3(l / r, sqrt(max(0., 1. - dd * dd)));
  float lit = clamp(dot(n, L), 0., 1.);
  vec3 t = textureLod(uPl, vec2((tile + clamp(l.x / r * .485 + .5, .01, .99)) / 3., l.y / r * .485 + .5), max(0., log2(128. / (r * px)))).rgb;
  vec3 c = t * (.13 + 1.2 * lit) + vec3(.3, .4, .7) * pow(1. - n.z, 3.) * .3 * lit;
  return vec4(c * m, m);
}
// ---------- the lake. On the wedding night a lantern is let go from each shore: his is gold, hers is rose. Then both shores send theirs up after them.
const float LHZ = -.14, LHS = .175;
const vec2 LCN = vec2(0., .075);
const vec3 LG = vec3(1., .70, .26), LR = vec3(1., .40, .56);
uniform vec4 uLan[34];        // the lanterns that make the heart: where, half the height, how alight
uniform vec4 uPA, uPB, uLk;
uniform sampler2D uGl, uIx;    // their light, gold and rose, over the box they fly in; and for each small square of that box, which lantern is nearest   // the two; then the seconds, how far they are tied, how whole the heart is, the star between them
uniform sampler2D uLanT, uDusk;   // the pictures: one paper lantern (red: its paper's brightness, green: its outline); the sky at dusk
// One paper lantern, seen a little from below: the picture of one, its cream paper tinted. l: the place from its middle; s: half its height; lit: how alight; mark: a heart on its paper.
vec4 lamp(vec2 l, float s, vec3 tn, float px, float tilt, float lit, float mark) {
  vec2 p = l / s;
  if (abs(p.x) > 1. || abs(p.y) > 1.2) return vec4(0.);
  float cs = cos(tilt), sn = sin(tilt); p = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);
  if (abs(p.x) >= .587 || abs(p.y) >= 1.) return vec4(0.);
  vec3 t = textureLod(uLanT, vec4(0.667969, 0.328402, 0.109375, 0.284024).xy + clamp(vec2(p.x / .587, p.y) * .5 + .5, 0., 1.) * vec4(0.667969, 0.328402, 0.109375, 0.284024).zw, min(4., max(0., log2(192. / (s * px))))).rgb;   // (its picture lies on the seahorses' sheet now)
  float body = t.g;                                                                  // green says where the lantern is, red how bright its paper
  if (body <= 0.) return vec4(0.);
  t = t.r * vec3(1., .915, .80);
  vec2 fp = (p - vec2(0., -.75)) * vec2(1., .60);
  float heat = exp(-dot(fp, fp) * 1.3);                                              // the flame is at the mouth: the paper is hottest there
  vec3 c = t * mix(tn, vec3(1., .95, .76), .16 + .56 * heat) * 1.14;
  if (mark > 0.) {
    float aa = 1.3 / (s * px), hm = smoothstep(aa * 4.6, -aa * 4.6, hd((p - vec2(0., .06)) / .27 * 1.25));
    c = mix(c, vec3(1., .97, .88) * (.82 + .3 * heat), hm * .8 * mark);
  }
  float fy = p.y + .865;
  c += vec3(1., .95, .80) * exp(-(p.x * p.x * 16. + fy * fy * 150.)) * .8;           // the flame, seen up through the mouth
  c = mix(t * tn * .10 + .006, c, lit);
  return vec4(c * body, body);
}
// Lanterns let go from the far shore, one layer of them. p: the place, its height counted from the shore. Returns colour and cover; g takes their light.
vec4 flock(vec2 p, float cell, float sp, float seed, float size, float many, float px, float tL, inout vec3 g) {
  vec2 u = p / cell;
  float cx = floor(u.x), hc = hash1(cx * 1.37 + seed * 7.1), v = sp * (.7 + .6 * hc), sh = uT * v / cell + hc * 41.;
  u.y -= sh;
  vec2 id = vec2(cx, floor(u.y)), f = fract(u) - .5;
  vec3 r = hash3(id + seed * 3.7);
  if (r.x > many) return vec4(0.);
  vec2 c = vec2((r.z - .5) * .44 + .06 * sin(uT * (.4 + .5 * r.y) + r.x * 40.), (fract(r.x * 7.7) - .5) * .4);
  float up = (id.y + .5 + c.y + sh) * cell;                                         // how high it has come
  float left = tL - up / v - 11.6 - abs((cx + .5) * cell) * 5. - r.y * 2.5;         // how long ago it was let go, counted from when its turn came
  if (left < 0. || up < 0.) return vec4(0.);
  float on = min(1., left * .8) * smoothstep(0., .03, up) * (.9 + .1 * sin(uT * (5. + 4. * r.z) + r.y * 60.));
  float s = size * mix(.75, 1.25, r.y) * mix(.45, 1., smoothstep(0., .25, up));
  vec2 l = (f - c) * cell;
  float k = fract(r.x * 13.);
  vec3 tn = k > .86 ? vec3(1., .84, .62) : mix(LG, LR, step(p.x > 0. ? .24 : .62, k));   // his shore sends mostly gold, hers mostly rose
  float r2 = dot(l, l) / (s * s), win = smoothstep(.5, .3, max(abs(f.x), abs(f.y)));
  g += tn * (exp(-r2 * .5) * .30 + exp(-sqrt(r2) * 1.2) * .06) * on * win;
  return lamp(l, s, tn, px, .15 * sin(uT * .7 + r.z * 30.), on, 0.);
}
// ---------- the cloth. Two threads, his gold and hers rose, come in from its two sides, meet, and stitch one heart: each its own half, and the middle together.
const float CL = .0225;                                   // one cross
const vec2 CO = vec2(-7.5 * CL, -.105);                   // the lower left corner of the heart's squares, fifteen across and thirteen up
const float DIPY = -.105 + 10. * CL;                      // where the heart dips at the top: the cord goes on from there
const vec3 TG = vec3(1., .76, .22), TR = vec3(.93, .22, .42);
uniform sampler2D uSt;        // every square of the heart: how much of each leg of its cross is laid, whose they are, which lies on top
uniform vec4 uNA, uNB;        // the two needles: the point (x, y), how far lifted off the cloth, how much there
uniform vec4 uArc;            // his path in: the circle it follows (centre, radius) and the angle it starts from; hers is the mirror
uniform vec4 uTh;             // how far along its path each has stitched (his, hers), how high the cord has come, the knot's moment
uniform vec4 uCl;             // the seconds, how whole the heart is, its beat, and whether the screen stands upright
uniform sampler2D uSunL, uWood;   // the pictures: sunlight through leaves, pale wood for the hoop
float gNear = 0.;
// A length of floss lying on the cloth. n: across it (-1..1); s: along it (-1..1; at both ends it goes down through the cloth); lt: where the light comes from, across and along; sh: more shine.
vec3 floss(float n, float s, vec3 tn, vec2 lt, float sh) {
  float h = sqrt(max(0., 1. - n * n));
  vec3 N = normalize(vec3(n, s * s * s * .8, h + .22));
  float dif = clamp(dot(N, normalize(vec3(lt, .62))), 0., 1.);
  float ply = .5 + .5 * sin(s * 7. + n * 2.4);                                  // its strands, twisted
  vec3 c = tn * (.46 + .70 * dif) * (.84 + .16 * ply);
  float sp = exp(-pow((n - lt.x * .5) * 2.7, 2.)) * (.45 + .55 * ply) * (1. - .5 * s * s);   // silk: a line of light along it
  c += mix(tn, vec3(1., .95, .84), .62) * sp * (.34 + sh);
  return c * (.74 + .26 * h);
}
// One leg of a cross, from the lower left corner of its square to the upper right. f: the place in the square (-.5..5); pr: how much of it is laid. Returns colour and cover.
vec4 leg(vec2 f, float pr, vec3 tn, vec2 L, float aa, float sh) {
  gNear = 0.;
  if (pr <= 0.) return vec4(0.);
  float s = (f.x + f.y) / .95, s2 = s * s;
  if (abs(s) > 1.1) return vec4(0.);
  float hw = .215 * (1. - .50 * s2 * s2);                                       // thin where it goes down into the hole
  float n = (f.x - f.y) * .7071 / hw;
  float end = smoothstep(1. + aa * 2., 1. - aa * 2., abs(s)) * smoothstep(aa * 2.5, -aa * 2.5, s * .5 + .5 - pr * 1.03);
  float cov = smoothstep(1. + aa / hw, 1. - aa / hw, abs(n)) * end;
  gNear = smoothstep(1.7, 1., abs(n)) * end;
  if (cov <= 0.) return vec4(0.);
  return vec4(floss(clamp(n, -1., 1.), clamp(s, -1., 1.), tn, vec2((L.x - L.y) * .7071, (L.x + L.y) * .7071), sh), cov);
}
// The cross in the square at g (counted in squares from the corner of the heart's grid). Colour times cover, and cover.
vec4 cross1(vec2 g, vec2 L, float aa, float sh) {
  vec2 ci = floor(g);
  if (ci.x < 0. || ci.x > 14. || ci.y < 0. || ci.y > 12.) return vec4(0.);
  vec4 st = texelFetch(uSt, ivec2(ci), 0);
  if (st.r + st.g <= 0.) return vec4(0.);
  int fl = int(st.b * 255. + .5);
  vec2 f = g - ci - .5;
  vec3 cS = (fl & 1) != 0 ? TR : TG, cB = (fl & 2) != 0 ? TR : TG;
  if ((fl & 8) != 0) { cS *= vec3(.90, .84, .86); cB *= vec3(.90, .84, .86); }                 // the heart's rim is stitched a shade deeper
  if ((fl & 16) != 0) { vec3 dp = (fl & 1) != 0 ? vec3(.40, .26, .44) : vec3(.58, .41, .26); cS *= dp; cB *= dp; }   // the two letters: a deeper shade of the same thread
  vec4 a = leg(f, st.r, cS, L, aa, sh); float na = gNear;
  vec4 b = leg(vec2(-f.x, f.y), st.g, cB, vec2(-L.x, L.y), aa, sh); float nb = gNear;
  if ((fl & 4) != 0) { vec4 t = a; a = b; b = t; nb = na; }                                     // b lies on top
  a.rgb *= 1. - .42 * nb;                                                                       // and the one beneath is in its shade
  return vec4(a.rgb * a.a * (1. - b.a) + b.rgb * b.a, a.a + b.a - a.a * b.a);
}
// One of the two paths in: running stitches along an arc, as far as its needle has come. Colour and cover.
vec4 path1(vec2 q, float come, vec3 tn, vec2 L, float aa, float sh) {
  vec2 v = q - uArc.xy; float r = length(v);
  if (abs(r - uArc.z) > .008 + aa * 2.) return vec4(0.);
  float da = mod(atan(v.y, v.x) - uArc.w + 3.14159, 6.28318) - 3.14159, al = da * uArc.z;
  if (al < 0. || al > come) return vec4(0.);
  float s = fract(al / .034) / .62 * 2. - 1.;                                   // a stitch, then a gap where the thread runs under the cloth
  if (s > 1.1) return vec4(0.);
  float s2 = s * s, hw = .0054 * (1. - .5 * s2 * s2), n = (r - uArc.z) / hw;
  float cov = smoothstep(1. + aa / hw, 1. - aa / hw, abs(n)) * smoothstep(1. + aa * 60., 1. - aa * 60., abs(s)) * smoothstep(come, come - aa * 3., al);
  if (cov <= 0.) return vec4(0.);
  vec2 rd = v / r;
  return vec4(floss(clamp(n, -1., 1.), clamp(s, -1., 1.), tn, vec2(dot(L, rd), dot(L, vec2(-rd.y, rd.x))), sh), cov);
}
// A needle over the cloth. p: the place, from its point; dr: the way its eye lies. Colour and cover.
vec4 needle(vec2 p, vec2 dr, float aa) {
  const float NLN = .112;
  float s = dot(p, dr) / NLN, n = dot(p, vec2(dr.y, -dr.x));
  if (s < -.06 || s > 1.06 || abs(n) > .012 + aa) return vec4(0.);
  float hw = .0048 * (.10 + .90 * smoothstep(0., .34, s)) * (1. + .22 * smoothstep(.74, .90, s)) * sqrt(clamp(1. - pow(max(0., (s - .95) / .05), 2.), 0., 1.));
  float cov = smoothstep(hw + aa, hw - aa, abs(n)) * smoothstep(-aa / NLN, aa / NLN, s);
  if (cov <= 0.) return vec4(0.);
  float x = n / max(hw, .0004);
  vec3 c = mix(vec3(.34, .35, .40), vec3(.86, .87, .92), exp(-pow((x + .30) * 1.7, 2.))) + vec3(1., .98, .94) * exp(-pow((x + .34) * 6., 2.)) * .55;
  c *= .86 + .14 * sin(s * 40.);
  float eye = smoothstep(.0015 + aa, .0015 - aa, abs(n)) * smoothstep(.082, .086, s * NLN) * smoothstep(.104, .100, s * NLN);   // the eye: a slot
  c = mix(c, vec3(.16, .13, .10), eye * .9);
  return vec4(c, cov);
}
// The thread from where it leaves the cloth up to the needle's eye, hanging slack. Colour and cover.
vec4 slack(vec2 q, vec2 a, vec2 e, float bow, vec3 tn, float aa) {
  vec2 ax = e - a; float len = max(length(ax), .0001); ax /= len;
  vec2 p = q - a; float x = dot(p, ax) / len, y = dot(p, vec2(-ax.y, ax.x));
  if (x < -.06 || x > 1.06 || abs(y) > abs(bow) + .008) return vec4(0.);
  float xc = clamp(x, 0., 1.), yc = bow * 4. * xc * (1. - xc), sl = bow * 4. * (1. - 2. * xc) / len;
  float dd = (y - yc) / sqrt(1. + sl * sl);
  float cov = smoothstep(.0027 + aa, .0027 - aa, abs(dd)) * smoothstep(-aa / len, aa / len, x) * smoothstep(1. + aa / len, 1. - aa / len, x);
  if (cov <= 0.) return vec4(0.);
  float n = clamp(dd / .0027, -1., 1.);
  return vec4(tn * (.42 + .62 * sqrt(1. - n * n)) + mix(tn, vec3(1.), .5) * .30 * exp(-pow((n + .4) * 3., 2.)), cov);
}
// The linen. (In /hearts-v19 it was a photograph of real cloth; here the bead is only seen from outside, where no thread can be told from the next.)
vec3 linen(vec2 q, float px, vec2 L) {
  return vec3(.835, .79, .705) * (.95 + .10 * fbm3(q * 7. + 4.));
}
// The light on it: sun through a window and the leaves outside, 0 in a leaf's shadow, 1 in the sun. The leaves never hang quite still.
float sunOn(vec2 q, float px) {
  vec2 s = uCl.w > .5 ? vec2(q.y / 1.18, -q.x / .817) : vec2(-q.x / 1.18, q.y / .817);
  s += .010 * vec2(sin(uT * .55 + q.y * 2.), sin(uT * .43 + 1.7 + q.x * 2.5)) + .003 * vec2(sin(uT * 1.3 + q.x * 9.), sin(uT * 1.1 + q.y * 8.));
  float a = textureLod(uSunL, s + .5, max(0., log2(542. / px))).r;
  vec2 e = abs(s);
  float w = smoothstep(.5, .43, e.x) * smoothstep(.5, .43, e.y);
  if (w >= 1.) return a;
  // Past the picture's edge it would repeat as in a mirror, and seen whole the cloth would look like a kaleidoscope:
  // out there the same leaves are laid again larger and turned, so nothing repeats.
  vec2 r = vec2(q.x * .80 + q.y * .60, -q.x * .60 + q.y * .80) / vec2(2.4, 1.66);
  r += .006 * vec2(sin(uT * .5 + q.y * 1.5), sin(uT * .4 + q.x * 1.7));
  return mix(textureLod(uSunL, r + .5, max(0., log2(267. / px))).r, a, w);
}
// ---------- the dress. It stands in a bright room; the two threads of the cloth come to it and embroider it.
// Places on it are counted as in its photograph: one unit is a thousand of the picture's pixels, from its middle, up is up.
uniform sampler2D uRoom, uDress;   // the pictures: the room, out of focus; the dress above and the bare form below (of each, left half: its brightness; right half: where it is)
uniform vec4 uDrC;                 // the look: its middle on the dress (x, y), how much of the dress one unit of the bead shows, the seconds
uniform vec4 uDrA, uDrB;           // the two needles: the point (x, y), how far lifted, how much there
uniform vec4 uDrT;                 // where each one's thread comes from: his (x, y), hers (x, y)
uniform vec4 uDrM;                 // the making of the dress: how far down it is sewn (below -1: all of it)
uniform vec4 uDrW;                 // how high the water stands on the dress; how far the gold has spread over the dress from its heart (0: none); how new the letters are; how far down the strands and their hearts have come
const float GOLDTOP = .392;
uniform vec4 uDrL;                 // how much there is of the M, of the S, of the small heart between; and how far the sun has passed over (below 0: not yet)
const vec3 DG = vec3(1., .975, .925), DR = vec3(.86, .20, .40);   // on the gold dress: his thread is the ivory the dress was, hers the rose
float gSh = 0.;
float sq2(vec2 v) { return dot(v, v); }
// How far outside a heart (negative: inside). Its point is at (0, 0), its top a little above (0, 1).
float dHeart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.) return sqrt(sq2(p - vec2(.25, .75))) - .35355;
  return sqrt(min(sq2(p - vec2(0., 1.)), sq2(p - .5 * max(p.x + p.y, 0.)))) * sign(p.x - p.y);
}
// A heart in satin stitch. l: the place in its own round (-1..1, upright); laid: how much of it is sewn here; rdu: its size on the dress; pxd: pixels to a unit of dress.
// Colour times cover, and cover; gSh is the shade it throws on the satin beside it.
vec4 embHeart(vec2 l, float laid, vec3 tn, float rdu, float pxd, float sh, float aa) {
  gSh = 0.;
  vec2 hp = l * .64 + vec2(0., .55);
  float sd = dHeart(hp) / .64;
  gSh = .24 * smoothstep(.16, -.08, dHeart(hp + vec2(-.050, .060)) / .64) * laid;
  float cov = smoothstep(aa, -aa, sd) * laid;
  if (cov <= 0.) return vec4(0.);
  // it stands a little proud of the cloth: lit on the side toward the window, shaded on the other
  float g = clamp((dHeart(hp + vec2(-.032, .038)) / .64 - sd) / .078, -1., 1.), rim = smoothstep(.40, 0., -sd);
  float shade = .84 + .30 * g * rim - .12 * rim * (1. - max(g, 0.));
  float vis = smoothstep(1.8, 3.6, .0022 * pxd);                                   // its threads, when they are large enough to see
  float th = .5 + .5 * cos(6.2832 * (l.x + l.y * .30) * rdu / .0022);
  vec3 c = tn * shade * mix(1., .80 + .28 * th, vis);
  c += mix(tn, vec3(1., .96, .86), .6) * exp(-pow((l.x * .6 - l.y * .5 + .18) * 3.0, 2.)) * (.12 + .42 * sh);   // silk: a band of light across it
  return vec4(c * cov, cov);
}
// A small pearl. b: the place in its own round; tn: what it takes its tint from.
vec4 pearl(vec2 b, vec3 tn, float aa, float sh) {
  float r = length(b), cov = smoothstep(1. + aa, 1. - aa, r);
  if (cov <= 0.) return vec4(0.);
  float hgt = sqrt(max(0., 1. - r * r));
  vec3 c = mix(vec3(.60, .56, .52), vec3(1., .985, .96), hgt) * tn;
  c += vec3(1.) * smoothstep(.36, 0., length(b - vec2(-.35, .38))) * (.5 + .4 * sh);
  return vec4(c * cov, cov);
}
// A heart drawn with a cord round it, a veil within and a pearl at its middle. l: the place in its own round (-1..1, upright); rdu: its size on the dress.
// Colour times cover, and cover; gSh is the shade it throws, gIn how far inside its outline we are.
float gIn = 0.;
vec4 lineHeart(vec2 l, vec3 tn, float rdu, float pxd, float sh, float aa) {
  vec2 hp = l * .64 + vec2(0., .55);
  float sd = dHeart(hp) / .64, w = max(.080, .9 * aa);
  gIn = smoothstep(aa, -aa, sd);
  gSh = .22 * smoothstep(w + .10, w - .03, abs(dHeart(hp + vec2(-.040, .048)) / .64 + w));
  float n = (sd + w) / w, cov = smoothstep(1. + aa / w, 1. - aa / w, abs(n));
  float vis = smoothstep(2., 5., w * rdu * pxd);                                    // the twist of the cord, when it is large enough to see
  vec3 c = tn * (.50 + .52 * sqrt(max(0., 1. - n * n))) * mix(1., .82 + .24 * cos(atan(hp.y - .58, hp.x) * 30. + n * 2.), vis);
  c += mix(tn, vec3(1., .97, .88), .6) * exp(-pow((n + .35) * 2.4, 2.)) * (.22 + .5 * sh);
  vec4 o = vec4(c * cov, cov);
  float veil = smoothstep(aa, -aa, sd + 2. * w) * (1. - cov) * .20;
  o += vec4(mix(tn, vec3(1.), .5) * veil, veil);
  vec4 pl = pearl((l - vec2(0., .10)) / .19, mix(vec3(1.), tn, .22), aa / .19, sh);
  return o * (1. - pl.a) + pl;
}
// A line of satin stitch. n: across it (-1..1); a: along it, in threads.
vec3 satin(float n, float a, vec3 tn, float sh, float vis) {
  float h = sqrt(max(0., 1. - n * n));
  vec3 c = tn * (.52 + .50 * h) * mix(1., .86 + .20 * (.5 + .5 * cos(6.2832 * a)), vis);
  return c + mix(tn, vec3(1., .96, .86), .6) * exp(-pow((n + .32) * 2.6, 2.)) * (.28 + .5 * sh);
}
// The letter M as one line, in a square one high. Returns how far from the line (signed), how far along it, and its whole length.
vec3 strokeM(vec2 l) {
  vec2 P[5] = vec2[5](vec2(-.35, -.5), vec2(-.35, .5), vec2(0., -.08), vec2(.35, .5), vec2(.35, -.5));
  float best = 9., al = 0., acc = 0., sg = 1.;
  for (int i = 0; i < 4; i++) {
    vec2 a = P[i], ab = P[i + 1] - a; float len = length(ab), t = clamp(dot(l - a, ab) / (len * len), 0., 1.);
    vec2 dv = l - (a + ab * t); float dd = length(dv);
    if (dd < best) { best = dd; al = acc + t * len; sg = ab.x * dv.y - ab.y * dv.x < 0. ? -1. : 1.; }
    acc += len;
  }
  return vec3(best * sg, al, acc);
}
// The letter S as one line: most of a circle, and most of another under it, turning the other way.
vec3 strokeS(vec2 l) {
  const float R = .25, ARC = 4.18879, LU = ARC * R;
  vec2 u = l - vec2(0., R), v = l + vec2(0., R);
  float au = mod(atan(u.y, u.x) - .5236, 6.28318), bl = mod(1.5708 - atan(v.y, v.x), 6.28318);
  float du, su, dl, sl;
  if (au <= ARC) { du = length(u) - R; su = au * R; }
  else { float d0 = length(u - R * vec2(.866, .5)), d1 = length(u - vec2(0., -R)); du = min(d0, d1); su = d0 < d1 ? 0. : LU; }
  if (bl <= ARC) { dl = R - length(v); sl = LU + bl * R; }
  else { float d0 = length(v - vec2(0., R)), d1 = length(v - R * vec2(-.866, -.5)); dl = min(d0, d1); sl = d0 < d1 ? LU : 2. * LU; }
  return abs(du) < abs(dl) ? vec3(du, su, 2. * LU) : vec3(dl, sl, 2. * LU);
}
// The room behind it. Past the picture's edges its last colours run on, softer and softer, so nothing repeats.
vec3 roomC(vec2 p, float pxd) {
  vec2 uv = vec2(.60 + p.x / 1.228, .115 + (p.y + .466) / 1.83);
  uv.x += .0035 * sin(uT * .55 + uv.y * 5.) * smoothstep(.62, .25, uv.x);            // the curtains breathe
  vec2 e = max(abs(uv - .5) - .5, 0.);
  float lodR = min(7., max(0., log2(319. / pxd)) + max(e.x, e.y) * 9.);
  return textureLod(uRoom, clamp(uv, .01, .99), lodR).rgb;
}
// ---------- the kites. A blue day over green hills; two kites, a gold and a rose, each on its thread.
// Places are counted from the middle of the sky they fly in; the heart they draw is half a unit across.
uniform vec4 uKC;        // the look: its middle (x, y), how much of the sky one unit of the bead shows, the seconds
uniform vec4 uKA, uKB;   // the two kites: where its two sticks cross (x, y), how far its nose leans from straight up, how much there
uniform vec4 uKS;        // where each string goes down behind the hill: his (x, y), hers (x, y)
uniform vec4 uKL;        // how much the two strings are wound as one; how whole the heart is; where the light runs along the tails (below 0: nowhere); how far apart the kites are
uniform vec4 uKW;        // the wind: how far it has carried the clouds, how far the waves in the grass
uniform vec4 uKT[64];    // the two tails, from each kite backward: his (x, y) and hers (x, y); the points lie closer together near the kite.
                         // (Beside the stitches in uSt, from its column 16 on, lies a small map of the sky: for each square of it, which lengths of each tail pass near, first and last.)
uniform sampler2D uOa;   // the oasis' sheet: its two photographs of the place, its cut-out trees, plants, cloud, drop and butterfly; and, small, the kites' sheet (sky, hills, land, near hills, paper kite, where the kite is)
const vec4 R_KIT = vec4(0.580078, 0.515278, 0.322754, 0.151111);
vec4 kpTex(vec2 uv, float lod) { return textureLod(uOa, R_KIT.xy + uv * R_KIT.zw, max(lod - 1.585, 0.)); }
const float KLEN = .115; // a kite, nose to foot
const vec4 KSKY = vec4(0.0000000, 0.5196078, 0.5887097, 0.4803922), KHIL = vec4(0.0000000, 0.0098039, 0.5887097, 0.4803922), KLAND = vec4(0.6129032, 0.7598039, 0.2943548, 0.2401961), KNEAR = vec4(0.6129032, 0.4852941, 0.2943548, 0.2401961), KLUM = vec4(0.6129032, 0.2132353, 0.1764113, 0.2377451), KMSK = vec4(0.8064516, 0.2132353, 0.1764113, 0.2377451);   // where each lies on the sheet: its lower left, its size
// One kite, of white paper in the picture, and coloured here. l: the place from where the string holds it, nose up, in kite lengths (nose at .40, foot at -.60).
// cA, cB: its paper, the lit side and the other; cH: the heart it carries.
vec4 kite(vec2 l, vec3 cA, vec3 cB, vec3 cH, float lod, float aa) {
  vec2 t = vec2((l.x * 737. + 349.) / 700., 1. - ((.40 - l.y) * 737. + 19.) / 776.);
  if (t.x < 0. || t.x > 1. || t.y < 0. || t.y > 1.) return vec4(0.);
  float cov = smoothstep(.25, .75, kpTex(KMSK.xy + t * KMSK.zw, lod).r);
  if (cov <= 0.) return vec4(0.);
  // the day shines through the paper; its two sticks, and its creases, show dark in it
  float lum = kpTex(KLUM.xy + t * KLUM.zw, lod).r / .90;
  vec3 c = mix(cA, cB, smoothstep(-.04, .04, l.x)) * (.22 + .82 * lum * lum);
  c *= .96 + .16 * exp(-dot(l - vec2(-.10, .06), l - vec2(-.10, .06)) * 9.);
  // the other's heart on it
  c = mix(c, cH, smoothstep(aa, -aa, dHeart((l - vec2(0., -.17)) / .25) * .25));
  return vec4(c, cov);
}
// A kite's string: from where it is held (a) up to the kite (b), bowed by the wind. wound: how much it is twined with the other, when it weaves from side to side (sg: which side first).
vec4 kstring(vec2 p, vec2 a, vec2 b, float bow, float wound, float sg, vec3 tn, float aa) {
  vec2 ax = b - a; float len = max(length(ax), .0001); ax /= len;
  vec2 r = p - a; float x = dot(r, ax) / len, y = dot(r, vec2(-ax.y, ax.x));
  if (x < 0. || x > 1. || abs(y) > abs(bow) + .012 + aa) return vec4(0.);
  float yc = bow * 4. * x * (1. - x) + sg * wound * .0042 * sin(x * len * 92.) * smoothstep(0., .05, x) * smoothstep(1., .88, x);
  float sl = bow * 4. * (1. - 2. * x) / len, dd = (y - yc) / sqrt(1. + sl * sl);
  const float hw = .0013;
  return vec4(tn * (.80 + .20 * cos(x * len * 92.) * sg * wound), smoothstep(hw + aa, hw - aa, abs(dd)));
}
// ---------- the oasis. A desert, a dry hollow shaped like a heart, rain of clear water hearts, and what the water makes of the sand.
// The place is two photographs of one spot, the desert and the garden it becomes, laid over each other; the trees, plants, cloud, drops and butterflies are photographs too, cut out. The water is drawn.
// Places are counted from the middle of the view; the far edge of the ground lies at GH, and the ground runs from it down toward us.
uniform vec4 uGC;        // the look: its middle (x, y), how much of the land one unit of the bead shows, the seconds of the story
uniform vec4 uGB[2];     // the two butterflies, the gold and the rose: where (x, y), how it leans, how much there
uniform vec4 uGM[28];    // the butterflies that write the two letters, fifteen gold for the M and thirteen rose for the S: where (x, y), how it leans, how much there
uniform vec4 uGMB;       // the box they are all inside just now (left, bottom, right, top)
uniform vec4 uGL;        // where the sun stands from left to right, how much farther the clouds part (both for a wide look with little sky)
const vec4 R_GAR = vec4(0.006226, 0.521319, 0.561768, 0.475139), R_DES = vec4(0.580444, 0.673264, 0.382080, 0.323194), R_TRE = vec4(0.130737, 0.011597, 0.280518, 0.059306), R_WAT = vec4(0.007812, 0.297778, 0.246094, 0.209722);
const vec4 R_CLD = vec4(0.518555, 0.180000, 0.312500, 0.110000), R_HRT = vec4(0.005859, 0.004444, 0.112793, 0.066667), R_FLY = vec4(0.603516, 0.099722, 0.146484, 0.072500);
const vec4 PK[8] = vec4[8](vec4(0.521484, 0.358611, 0.190918, 0.150000), vec4(0.724121, 0.358611, 0.204590, 0.150000), vec4(0.267578, 0.353056, 0.165039, 0.155556), vec4(0.444336, 0.358611, 0.065430, 0.150000), vec4(0.169434, 0.080556, 0.160645, 0.091667), vec4(0.005859, 0.077778, 0.151855, 0.094444), vec4(0.423340, 0.029444, 0.080078, 0.041667), vec4(0.515137, 0.029444, 0.054199, 0.041667));      // the trees, the bushes, the two fruits
const vec3 PKA[8] = vec3[8](vec3(0.7241, 0.4995, 540.0), vec3(0.7759, 0.5041, 540.0), vec3(0.6036, 0.5050, 560.0), vec3(0.2481, 0.4576, 540.0), vec3(0.9970, 0.5000, 330.0), vec3(0.9147, 0.5000, 340.0), vec3(1.0933, 0.5000, 150.0), vec3(0.7400, 0.5000, 150.0));     // each: how wide for its height, where its foot is across it, how many dots high its picture is
const vec4 FK[9] = vec4[9](vec4(0.005859, 0.178889, 0.081543, 0.111111), vec4(0.099121, 0.178889, 0.071289, 0.111111), vec4(0.182129, 0.178889, 0.104980, 0.111111), vec4(0.298828, 0.178889, 0.041016, 0.111111), vec4(0.351562, 0.178889, 0.072266, 0.111111), vec4(0.435547, 0.178889, 0.071289, 0.111111), vec4(0.761719, 0.104167, 0.159668, 0.068056), vec4(0.341797, 0.088889, 0.132812, 0.083333), vec4(0.486328, 0.088889, 0.105469, 0.083333));      // the six flowers, the three tufts of grass
const vec3 FKA[9] = vec3[9](vec3(0.4175, 0.4574, 400.0), vec3(0.3650, 0.4239, 400.0), vec3(0.5375, 0.4612, 400.0), vec3(0.2100, 0.4059, 400.0), vec3(0.3700, 0.4880, 400.0), vec3(0.3650, 0.3894, 400.0), vec3(1.3347, 0.4849, 245.0), vec3(0.9067, 0.4867, 300.0), vec3(0.7200, 0.4553, 300.0));
const float GJX = -0.0701;                  // where the second stream meets the first
const float GH = .141;                   // the far edge of the ground
const vec2 GTIP = vec2(0., -.44);        // the point of the heart-shaped hollow
const float GS = .34, GSQ = .62;         // its size, and how flat it lies as we see it
const float GCL = -.2292;                // its cleft
const float FW = 1.0766, FXS = .0112;    // the photographs: how wide they lie (they are 1.6 high, from -.8 up), and how far their middle is off ours
const vec3 SKYD = vec3(.941, .890, .827);   // the desert's sky behind its bare trees
float gsm(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
vec4 oTex(vec4 rc, vec2 q, float lod) { return textureLod(uOa, rc.xy + clamp(q, 0., 1.) * rc.zw, lod); }
float gTri(float x) { return 1. - abs(1. - mod(x, 2.)); }
// The middle of the stream that comes down from the far edge into the cleft, at this height.
float gRivA(float y) { float h = clamp(GH - y, 0., GH - GCL), u = h / (GH - GCL); return .10 * pow(1. - u, 1.5) + .38 * h * sin(1. / (h + .06) + 1.3) * smoothstep(0., .3, 1. - u); }
// How far a place is from the water there will be: from the pool (below zero in it), and from the streams (below zero in them).
vec2 gWd(vec2 s) {
  float dp = dHeart(vec2(s.x, (s.y - GTIP.y) / GSQ) / GS) * GS * .8, h = GH - s.y, dr = 1.;
  if (s.y < GTIP.y) { float d = GTIP.y - s.y; dr = abs(s.x + .25 * d + 1.2 * d * d) - (.016 + .10 * d); }
  else if (s.y > GCL) {
    dr = abs(s.x - gRivA(s.y)) - (.004 + .034 * clamp(h / (GH - GCL), 0., 1.));
    if (h < .24) { float v = (.24 - max(h, 0.)) / .24; dr = min(dr, abs(s.x - (GJX - .38 * pow(v, .8) + .22 * h * sin(.9 / (max(h, 0.) + .05) + 4.) * smoothstep(0., .25, v))) - (.002 + .058 * max(h, 0.))); }
  }
  return vec2(dp, dr);
}
// When the green comes to a place: it goes out from the water, the pool's first, then each stream's as it arrives.
float gArr(vec2 s, vec2 wd) {
  float h = max(GH - s.y, .002), k = 7.5 / (h + .08);
  float tr = s.y < GTIP.y ? 15.5 + 6. * (GTIP.y - s.y) : 13. + 4.5 * sqrt(clamp(h / (GH - GCL), 0., 1.));
  return min(min(13.6 + max(wd.x, 0.) * k, tr + .8 + max(wd.y, 0.) * k), 25.5);
}
// The ground in squares that grow smaller toward its far edge, each standing upright to us. K: how many to a unit, one unit below the edge; lh: the logarithm of how far below.
// Gives the place in the square (x and y from -.5 to .5, y up), which square it is, where its near edge stands, and how big it is as we see it.
void gSq(vec2 p, float lh, float K, float off, out vec2 f, out vec2 id, out vec2 base, out float sz) {
  float uy = -lh * K + off * .37, iy = floor(uy), hc = exp(-(iy + .5 - off * .37) / K);
  float ux = p.x / hc * K + off + iy * .37, ix = floor(ux);
  id = vec2(ix, iy); f = vec2(ux - ix - .5, uy - iy - .5);
  sz = hc / K; base = vec2((ix + .5 - off - iy * .37) * sz, GH - hc * exp(.42 / K));
}
// One layer of falling hearts of clear water. q: place; cell: spacing; speed: fall per second; px: pixels per unit; amt: how hard it rains.
vec4 gRain(vec2 q, float cell, float speed, float seed, float px, float amt) {
  vec2 u = q / cell;
  float cx = floor(u.x), hc = hash1(cx * 1.37 + seed * 7.1);
  u.y += uT * speed * (.75 + .5 * hc) / cell + hc * 41.;
  vec2 id = vec2(cx, floor(u.y)), f = fract(u) - .5;
  vec3 r = hash3(id + seed * 3.7);
  if (r.x > .58) return vec4(0.);
  float sz = mix(.15, .24, r.y), ppx = px * cell, show = smoothstep(1.2, 3.5, sz * ppx) * smoothstep(r.z * .6, r.z * .6 + .3, amt);
  if (show <= 0.) return vec4(0.);
  vec2 l = f - vec2((r.z - .5) * .20, (fract(r.x * 7.7) - .5) * .2);
  float rot = .16 * sin(uT * (.9 + r.z) + r.y * 30.), cs = cos(rot), sn = sin(rot);
  vec2 p = vec2(cs * l.x - sn * l.y, sn * l.x + cs * l.y) / sz;
  if (abs(p.x) > 1. || abs(p.y) > 1.04) return vec4(0.);
  vec4 s = oTex(R_HRT, vec2(.5 + .5 * p.x, .5 + .48 * p.y), clamp(log2(120. / (sz * ppx)), 0., 4.));
  if (s.a <= .004) return vec4(0.);
  // glass in the photograph; here water: clear where the glass is dark, white where it shines
  float L = s.g / s.a, al = s.a * mix(.20, 1., smoothstep(.22, .92, L));
  return vec4(mix(vec3(.34, .64, .94), vec3(1.), smoothstep(.12, .80, L)) * al, al) * show;
}
// What grows in the ground's squares: the six flowers and the three tufts of grass, each coming up when the green reaches its foot.
vec4 gPlants(vec2 p, float lh, float K, float off, float t, float pxk, float many) {
  if (pxk * exp(lh) < K * 10.) return vec4(0.);
  vec2 f, id, base; float sz; gSq(p, lh, K, off, f, id, base, sz);
  vec3 r = hash3(id + off * 13.1);
  if (r.x > many) return vec4(0.);
  vec2 wd = gWd(base);
  if (wd.x < .028 || wd.y < .014) return vec4(0.);
  float g = gsm((t - gArr(base, wd) - 1.2 - 3. * r.y) / 2.4);
  if (g <= 0.) return vec4(0.);
  int k = int(fract(r.x * 37.3 / many) * 9.);
  vec3 ka = FKA[k];
  float sc = (k > 5 ? .60 : 1.) * (.66 + .34 * fract(r.y * 5.3)) * .96 * g, wdt = sc * ka.x;
  vec2 l = vec2(f.x - (r.z - .5) * max(0., 1. - wdt), (f.y + .5) / sc);
  if (l.y > 1.) return vec4(0.);
  l.x = (l.x + .05 * l.y * l.y * sin(uT * (1.1 + .5 * r.y) + r.z * 40.)) / wdt;
  if (fract(r.z * 11.3) > .5) l.x = -l.x;
  l.x += ka.y;
  if (l.x < 0. || l.x > 1.) return vec4(0.);
  return oTex(FK[k], l, clamp(log2(ka.z / (sz * sc * pxk)), 0., 5.));
}
// A butterfly from above (the photograph is white: the colour is laid on it). p: from its middle, its wings reaching about one each way; flap: how open.
vec4 gWing(vec2 p, float flap, vec3 wc, float lod) {
  vec2 q = vec2(.5 + .5 * p.x / max(flap, .16), .5 + .57 * p.y);
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec4(0.);
  vec4 s = oTex(R_FLY, q, lod);
  float L = s.g / max(s.a, .004);
  return vec4(s.rgb * mix(wc * .55, wc, smoothstep(.45, .95, L)) * (1. + .25 * smoothstep(.90, 1., L)), s.a);
}
// Butterflies, each wandering in its own piece of the air. amt: how many have come.
vec4 gFlies(vec2 q, float cell, float seed, float px, float amt) {
  vec2 u = q / cell + vec2(uT * .015, 0.), id = floor(u), f = fract(u) - .5;
  vec3 r = hash3(id + seed + 77.);
  float show = smoothstep(r.x * 1.4, r.x * 1.4 + .25, amt) * smoothstep(40., 80., px * cell);
  if (show <= 0. || r.x > .70) return vec4(0.);
  float tt = uT * (.35 + .3 * r.y) + r.z * 30.;
  vec2 c = vec2(.26 * sin(tt * 1.3) + .06 * sin(tt * 5.1), .2 * sin(tt * 1.9 + 1.) + .05 * sin(tt * 7.3));
  vec2 p = (f - c) / .060;
  if (dot(p, p) > 2.2) return vec4(0.);
  float tilt = .5 * cos(tt * 1.3); p = vec2(cos(tilt) * p.x - sin(tilt) * p.y, sin(tilt) * p.x + cos(tilt) * p.y);
  float k = fract(r.y * 9.1);
  vec3 wc = k < .2 ? vec3(1., .66, .20) : k < .4 ? vec3(1., .98, .94) : k < .58 ? vec3(.50, .74, 1.) : k < .76 ? vec3(1., .52, .68) : k < .9 ? vec3(1., .88, .30) : vec3(.80, .60, 1.);
  return gWing(p, .25 + .75 * abs(sin(uT * 9. + r.z * 9.)), wc, clamp(log2(150. / (px * cell * .060)), 0., 5.)) * show;
}
// One of the two clouds. c: its middle; w: how wide; grey: how heavy.
vec4 gCloud(vec2 p, vec2 c, float w, float flip, float grey, float pxk) {
  vec2 q = (p - c) / vec2(w, w * .619) + .5;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec4(0.);
  q += (vec2(nz(p * 5. + vec2(uT * .05, 3.)), nz(p * 5. + vec2(7., uT * .04))) - .5) * .022;
  if (flip > 0.) q.x = 1. - q.x;
  vec4 s = oTex(R_CLD, q, clamp(log2(640. / (w * pxk)), 0., 5.));
  s.rgb *= mix(vec3(1.06), vec3(.50, .53, .60) + .26 * q.y, grey);
  return s;
}
// One of the letters' butterflies, smaller than the two.
void gLetterFly(inout vec3 col, vec2 p, int k, float pxk) {
  vec4 b = uGM[k]; vec2 r = (p - b.xy) / .0225;
  if (b.w <= 0. || dot(r, r) > 2.2) return;
  float ca = cos(b.z), sa = sin(b.z), fk = float(k);
  vec4 c = gWing(vec2(ca * r.x - sa * r.y, sa * r.x + ca * r.y), .58 + .42 * abs(sin(uT * (5.5 + 2. * fract(fk * .37)) + fk * 1.7)), k < 15 ? vec3(1., .80, .22) : vec3(1., .50, .68), clamp(log2(150. / (.0225 * pxk)), 0., 5.)) * b.w;
  col = col * (1. - c.a) + c.rgb;
}
// One tree or bush planted by hand. a: x, its foot, how tall, mirrored or not; tt: the second it starts to grow, its own sway, which it is.
void gPlant(inout vec3 col, vec2 p, float t, float pxk, float dim, vec4 a, vec3 tt) {
  int kk = int(tt.z); vec4 rc = PK[kk]; vec3 ka = PKA[kk];
  float dy = p.y - a.y, dx = p.x - a.x;
  if (dy > a.z || dy < -.06 * a.z) return;
  float g = gsm((t - tt.x) / 3.4);
  if (g <= 0.) return;
  g *= 1.10 - .10 * g;
  float wdt = a.z * ka.x;
  { vec2 sd = vec2(dx / (wdt * .30), dy / (a.z * .030)); col *= 1. - .36 * g * exp(-dot(sd, sd)); }      // its shade on the ground under it
  if (dy < 0.) return;
  float hh = a.z * g;
  vec2 sq = vec2(dx / (hh * ka.x), dy / hh);
  if (sq.y > 1.) return;
  sq.x += .028 * sq.y * sq.y * sin(uT * (.8 + .3 * tt.y) + tt.y * 20.);
  if (a.w > .5) sq.x = -sq.x;
  sq.x += ka.y;
  if (sq.x < 0. || sq.x > 1.) return;
  vec4 c = oTex(rc, sq, clamp(log2(ka.z / (hh * pxk)), 0., 5.));
  col = col * (1. - c.a) + c.rgb * dim;
}
// ---------- the snow. A field of snow at night, seen from straight above: two who walk with lamps, the prints they leave, and the heart they walk together.
uniform sampler2D uSn;   // the snow's sheet of photographs: the ground (made to repeat), three firs, a bush and a boulder from above, six crystals, a left and a right boot print
uniform vec4 uWC;        // the look: its middle (x, y), how much of the field one unit of the bead shows, the seconds of the story
uniform vec4 uWA, uWB;   // the two walkers, the gold and the rose: where (x, y), which way each faces, how bright its lamp
uniform vec4 uWP;        // how far each has come: he alone, she alone, the two round the heart, the two into its middle
uniform vec4 uWE;        // how far the snow has filled the ways they came alone; how whole the heart is; where the light runs round it (below 0: nowhere); its beat
uniform vec4 uWL;        // the two letters: how much of the M is written, how much of the S; how bright the sparks that write them; how warm the letters glow
uniform vec4 uWS;        // where the two sparks are: the gold one (x, y), the rose one (x, y)
// the heart they walk (one side of it; the other is its mirror): its point, the round of its lobe, the long arc from the lobe down to the point
const vec2 WTIP = vec2(0.00000, -0.40000), WC1 = vec2(0.15000, 0.09500), WC2 = vec2(-3.12385, 2.38738);
const float WR1 = 0.19000, WR2 = 4.18664, WPHI = -0.61087, WPSI = -0.72854, WTHC = 2.48075, WL1 = 0.49265, WLH = 1.08006;   // the two radii; the angles where the arcs join, where the long one reaches the point, where the lobe reaches the cleft; the long arc's length, one side's length
const float WOFF = 0.01900, WJY = -0.01398;                 // how far each walks from the heart's line; the height where the two arcs join
const vec3 WBOX = vec3(0.38000, -0.45000, 0.32500);              // the heart's box: half its width, its bottom, its top
const vec2 WGF = vec2(-0.01418, -0.41265), WRF = vec2(0.00000, -0.37138), WMID = vec2(0.02700, -0.03500);        // where each stands when the heart is closed, and where she stands in its middle (he: the mirror of that)
const vec2 WLY = vec2(-0.56232, -0.26967);                   // the two ways in lie between these heights
// his way in, from the left, and hers, from the right: five arcs each
const vec4 WGA[5] = vec4[5](vec4(-2.12314, 1.47767, 2.00000, 1.00000), vec4(-1.39694, -1.32993, 0.90000, -1.00000), vec4(-0.99812, 0.11608, 0.60000, 1.00000), vec4(-0.51780, -0.92881, 0.55000, -1.00000), vec4(-0.15683, 0.05720, 0.50000, 1.00000));   // each arc: its centre, its radius, which way it turns
const vec3 WGB[5] = vec3[5](vec3(-1.61769, 0.00000, 0.60000), vec3(1.82390, 0.60000, 0.47000), vec3(-1.83991, 1.07000, 0.42000), vec3(2.00168, 1.49000, 0.43000), vec3(-1.92173, 1.92000, 0.35000));   // and the angle it starts at, how far along the way it starts, how long it is
const vec4 WRA[5] = vec4[5](vec4(1.94050, 1.61500, 2.00000, -1.00000), vec4(1.33126, -1.22028, 0.90000, 1.00000), vec4(0.87287, 0.20796, 0.60000, -1.00000), vec4(0.45523, -0.80967, 0.50000, 1.00000), vec4(0.09356, 0.06879, 0.45000, -1.00000));   // each arc: its centre, its radius, which way it turns
const vec3 WRB[5] = vec3[5](vec3(-1.48246, 0.00000, 0.60000), vec3(1.35913, 0.60000, 0.47000), vec3(-1.26024, 1.07000, 0.42000), vec3(1.18136, 1.49000, 0.39000), vec3(-1.18024, 1.88000, 0.27000));   // and the angle it starts at, how far along the way it starts, how long it is
// the letters written in the snow. The M: its five corners, and for each stroke where along the letter it starts and how long it is
const vec2 WMP[5] = vec2[5](vec2(-0.21200, 0.01700), vec2(-0.21200, 0.15700), vec2(-0.15000, 0.06900), vec2(-0.08800, 0.15700), vec2(-0.08800, 0.01700));
const vec2 WMB[4] = vec2[4](vec2(0.00000, 0.14000), vec2(0.14000, 0.10765), vec2(0.24765, 0.10765), vec2(0.35530, 0.14000));
// the S: two arcs, as the ways in are written
const vec4 WSA[2] = vec4[2](vec4(0.15000, 0.12250, 0.03550, 1.00000), vec4(0.15000, 0.05150, 0.03550, -1.00000));
const vec3 WSB[2] = vec3[2](vec3(0.66323, 0.00000, 0.14375), vec3(1.57080, 0.14375, 0.14375));
const vec4 WLB = vec4(0.15000, 0.08700, 0.13700, 0.14500);   // the letters' boxes: how far each lies from the middle line, its height, half its width and half its height with room for the glow
// the snow's sheet: where each piece lies on it (its bottom-left corner, its width and height, as parts of the sheet)
const vec4 WQG = vec4(0.007812, 0.003906, 0.507812, 0.160156), WQF = vec4(0.527344, 0.089844, 0.156250, 0.078125), WQB = vec4(0.527344, 0.025391, 0.125000, 0.062500), WQR = vec4(0.652344, 0.025391, 0.125000, 0.062500);   // the ground; the first of the three firs, which lie side by side; the bush; the boulder
const vec4 WQC = vec4(0.777344, 0.013672, 0.074219, 0.037109), WQP0 = vec4(0.533203, 0.006836, 0.062500, 0.014648), WQP1 = vec4(0.609375, 0.006836, 0.062500, 0.014648);        // the first of the six crystals (three to a row, two rows); the left boot's print, the right one's
const vec2 WTILE = vec2(1.10000, 0.69385), WPL = vec2(.0237, .0111);   // how much of the field one repeat of the ground covers; how long and wide a print's piece lies on the snow
const float WTPU = 945.45455;                               // the ground's dots to one unit of the field
const vec2 WMOON = vec2(-.6, .8);        // where the moon's light comes from
const float WST = .042, WFO = .0062;     // a step; how far each foot falls from the middle of the way
const float WBAND = .034;                // how far from a way its prints can lie
const vec3 WGOLD = vec3(1., .74, .30), WROSE = vec3(1., .46, .58);
// Where a place lies on one of the two ways in (0 his, 1 hers): how far along it, and how far to its left. Off the way: (0, 9).
vec2 wWay(vec2 p, int w) {
  for (int k = 0; k < 5; k++) {
    vec4 a = w == 0 ? WGA[k] : WRA[k]; vec3 b = w == 0 ? WGB[k] : WRB[k];
    vec2 q = p - a.xy; float lat = (a.z - length(q)) * a.w;
    if (abs(lat) > WBAND) continue;
    float u = mod((atan(q.y, q.x) - b.x) * a.w, 6.2832) * a.z;
    if (u <= b.z) return vec2(b.y + u, lat);
  }
  return vec2(0., 9.);
}
// Where a place lies on the heart they walk: how far round it from its point (up the right side, over, and down the left), and how far outside its line. Away from the line: (0, 9).
vec2 wHeart(vec2 p) {
  vec2 q = vec2(abs(p.x), p.y), a = q - WC1; float ra = length(a), s = -9., dd = 9.;
  if (abs(ra - WR1) < WBAND) { float th = atan(a.y, a.x); if (th > WPHI && th < WTHC + .2) { s = WL1 + (th - WPHI) * WR1; dd = ra - WR1; } }
  if (s < -8.) { a = q - WC2; ra = length(a); if (abs(ra - WR2) < WBAND) { float th = atan(a.y, a.x); if (th > WPSI - .02 && th <= WPHI) { s = (th - WPSI) * WR2; dd = ra - WR2; } } }
  if (s < -8.) return vec2(0., 9.);
  return vec2(p.x > 0. ? s : 2. * WLH - s, dd);
}
// How far a place is from a letter written in the snow, as much of it as is written so far (0: the M, four straight strokes; 1: the S, two arcs).
float wLetter(vec2 p, int w, float upto) {
  float d = 9.;
  if (w == 0) {
    for (int k = 0; k < 4; k++) {
      float lim = clamp((upto - WMB[k].x) / WMB[k].y, 0., 1.);
      if (lim <= 0.) break;
      vec2 a = WMP[k], e = WMP[k + 1] - a, r = p - a;
      d = min(d, length(r - e * clamp(dot(r, e) / dot(e, e), 0., lim)));
    }
  } else {
    for (int k = 0; k < 2; k++) {
      float lim = min(upto - WSB[k].y, WSB[k].z);
      if (lim <= 0.) break;
      vec4 a = WSA[k]; vec2 q = p - a.xy;
      float u = mod((atan(q.y, q.x) - WSB[k].x) * a.w, 6.2832) * a.z;
      if (u <= lim) d = min(d, abs(length(q) - a.z));
      else { float g = WSB[k].x + a.w * lim / a.z; d = min(d, min(length(q - a.z * vec2(cos(WSB[k].x), sin(WSB[k].x))), length(q - a.z * vec2(cos(g), sin(g))))); }
    }
  }
  return d;
}
// Along a straight way from a to b: how far along, how far to its left.
vec2 wLine(vec2 p, vec2 a, vec2 b) { vec2 t = normalize(b - a), r = p - a; return vec2(dot(r, t), t.x * r.y - t.y * r.x); }
// A footprint, if one lies here: where its hollow is (a sole and a heel), and from the photograph of a boot print how much darker or lighter the snow is there (left boot, right boot).
// sw: along the way and to its left; upto: how far the walker has come; lod: how small the photograph is seen.
vec2 wPrint(vec2 sw, float upto, float aa, float lod) {
  float n = floor(sw.x / WST + .5);
  if (n * WST > upto - .4 * WST) return vec2(0.);
  float side = mod(n, 2.) * 2. - 1.;
  vec2 l = vec2(sw.x - n * WST, sw.y - side * WFO), uv = l / WPL + .5;
  float dd = min(length((l - vec2(.0032, 0.)) / vec2(.0074, .0041)) - 1., length((l + vec2(.0064, 0.)) / vec2(.0036, .0033)) - 1.) * .0037, rel = 0.;
  if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) { vec4 rc = side > 0. ? WQP0 : WQP1; vec2 ed = min(uv, 1. - uv); rel = (textureLod(uSn, rc.xy + uv * rc.zw, min(lod, 3.)).r - .502) * 2. * smoothstep(0., .10, ed.x) * smoothstep(0., .16, ed.y); }
  return vec2(smoothstep(aa, -aa, dd), rel);
}
// The wood is two sets of squares laid over each other, with at most one tree to a square. This gives the tree of one square, if it has one:
// where it stands (x, y), how wide it reaches, and what makes it itself. None: its reach is 0. None stands on the heart's ground, nor in the long open strip the two come in by.
// Among the smaller ones, some are no firs but low things, a bush or a boulder: these reach half as far, and 2 is added to what makes them themselves.
vec4 wTreeAt(vec2 id, float cell, float seed) {
  vec3 r = hash3(id + seed);
  vec2 c = (id + .5 + (r.xy - .5) * .22) * cell;
  float rad = cell * (.25 + .12 * fract(r.z * 37.));
  if (r.z > .49 + .37 * sin(id.x * cell * 9.1 + seed + 2.2 * sin(id.y * cell * 7.3 + seed)) || (c.y - rad < -.19 && c.y + rad > -.66) || length((c - vec2(0., -.03)) / (vec2(.47, .52) + rad)) < 1.) return vec4(0.);
  return cell < .15 && fract(r.x * 7.31) < .26 ? vec4(c, rad * .52, r.x + 2.) : vec4(c, rad, r.x);
}
// How much of the shade of one square's fir falls on a place: long, pointed, stepped like the tree.
float wShade(vec2 p, vec2 id, float cell, float seed) {
  vec4 tr = wTreeAt(id, cell, seed);
  if (tr.z <= 0.) return 0.;
  vec2 r = p - tr.xy, e = vec2(1.26, -1.68) * tr.z * (tr.w > 1.5 ? .55 : 1.);      // (a low thing's shade is short)
  float along = clamp(dot(r, e) / dot(e, e), 0., 1.);
  return smoothstep(1.05, .55, length(r - e * along) / (tr.z * (.04 + .80 * (1. - along) * (.74 + .26 * fract(along * 4.5)))));
}
// The shade of the firs of one set of squares: this square's tree, and those of the squares toward the moon when the place is near enough to them.
float wShades(vec2 p, float cell, float seed) {
  vec2 u = p / cell, id = floor(u), f = u - id;
  float ts = wShade(p, id, cell, seed);
  if (f.x < .38) ts = max(ts, wShade(p, id + vec2(-1., 0.), cell, seed));
  if (f.y > .46) { ts = max(ts, wShade(p, id + vec2(0., 1.), cell, seed)); if (f.x < .38) ts = max(ts, wShade(p, id + vec2(-1., 1.), cell, seed)); }
  return ts;
}
// A fir heavy with snow, seen from above, from the photographs: one of three, turned its own way; or a low thing, a bush or a boulder.
// q: from its middle, in its own reach; sd: what makes it itself; lod: how small it is seen. Colour times cover, and cover; lit as the night lights it, brighter on the moon's side.
vec4 wTree(vec2 q, float sd, float lod) {
  if (dot(q, q) > 1.04) return vec4(0.);
  float s1 = fract(sd); vec4 rc; vec2 r = q;
  if (sd > 1.5) { rc = fract(s1 * 23.1) < .42 ? WQR : WQB; if (fract(s1 * 5.7) < .5) r.y = -r.y; }
  else { float a = s1 * 40., cs = cos(a), sn = sin(a); r = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y); rc = WQF; rc.x += floor(fract(s1 * 13.7) * 3.) * WQF.z; }
  vec4 t = textureLod(uSn, rc.xy + (r * .49 + .5) * rc.zw, clamp(lod, 0., 4.));
  return vec4(t.rgb * mix(vec3(.22, .30, .54), vec3(.66, .80, 1.18), clamp(.60 + .44 * dot(q, WMOON), 0., 1.)), t.a);
}
// One layer of falling snow, seen from above: soft flakes the wind carries. cell: how far apart; speed: how fast they pass; px: pixels to a unit.
float wFlakes(vec2 p, float cell, float speed, float seed, float px) {
  vec2 u = p / cell + vec2(.38, -1.) * (uT * speed / cell) + seed * 17.3, id = floor(u), f = fract(u) - .5;
  vec3 r = hash3(id + seed * 3.3);
  if (r.x > .55) return 0.;
  vec2 c = (r.yz - .5) * .56 + .09 * vec2(sin(uT * (.9 + r.y) + r.z * 20.), cos(uT * (.7 + r.z) + r.y * 20.));
  float rad = .055 + .075 * fract(r.x * 9.);
  return smoothstep(rad, rad * .2, length(f - c)) * smoothstep(.5, 1.5, rad * cell * px);
}
// The nearest flakes, from the photographs of six real crystals: few, large, each turning slowly as the wind carries it past.
float wCrystals(vec2 p, float px) {
  const float cell = .30;
  vec2 u = p / cell + vec2(.38, -1.) * (uT * .17 / cell) + 4.7, id = floor(u), f = fract(u) - .5;
  vec3 r = hash3(id + 21.);
  if (r.x > .44) return 0.;
  vec2 c = (r.yz - .5) * .5 + .05 * vec2(sin(uT * (.5 + r.y) + r.z * 20.), cos(uT * (.4 + r.z) + r.y * 20.));
  float rad = .055 + .035 * fract(r.x * 9.);
  vec2 q = (f - c) / rad;
  if (dot(q, q) > 1.) return 0.;
  float a = uT * (.22 + .5 * r.y) * (r.z > .5 ? 1. : -1.) + r.z * 6., cs = cos(a), sn = sin(a), k = floor(fract(r.x * 53.) * 6.);
  q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
  return textureLod(uSn, WQC.xy + (vec2(mod(k, 3.), floor(k / 3.)) + q * .48 + .5) * WQC.zw, clamp(log2(76. / (rad * cell * px)) + .4, 0., 4.)).r * smoothstep(.3, 1.2, rad * cell * px / 8.);
}
// One of the two, from above: shoulders, a hat of its own colour, the shade the moon throws beside it, and its lamp held out ahead.
void wWalker(inout vec3 col, vec2 p, vec4 wk, vec3 tn, float aa) {
  vec2 r = p - wk.xy;
  if (dot(r, r) > .0036) return;
  float cs = cos(wk.z), sn = sin(wk.z);
  vec2 l = vec2(cs * r.x + sn * r.y, cs * r.y - sn * r.x), sh = r + WMOON * .014;      // l: ahead, and to its left
  col *= 1. - .46 * smoothstep(1.25, .45, length(vec2(dot(sh, vec2(.8, .6)) / .012, dot(sh, vec2(-.6, .8)) / .020)));
  float arm = smoothstep(aa, -aa, abs(l.y + .006) - .0022) * step(0., l.x) * step(l.x, .022);
  float body = smoothstep(aa, -aa, (length(l / vec2(.0078, .0135)) - 1.) * .0078);
  float hat = smoothstep(aa, -aa, length(l - vec2(.0012, 0.)) - .0062);
  vec3 coat = mix(vec3(.085, .095, .15), tn * .30, .45) * (1. + 1.6 * wk.w * smoothstep(-.012, .012, l.x));     // its front lit by its lamp
  col = mix(col, coat, max(arm * .9, body));
  col = mix(col, tn * (.55 + .5 * wk.w) * (.80 + .25 * smoothstep(.006, 0., length(l - vec2(.003, .002)))), hat);
  // the lamp: a small bright heart of light, and its glare
  vec2 lr = l - vec2(.024, -.006); float ld = dot(lr, lr);
  col += (mix(tn, vec3(1.), .55) * 1.5 * exp(-ld / .000016) + tn * .55 * exp(-ld / .00011)) * wk.w;
}
// ---------- the hot chocolate. A wooden tray on a tartan blanket in lamplight with two mugs on it, his with a gold rim and hers with a rose one; a copper jug that fills them; the steam of the two, and the heart it draws.
// The room with its blanket, the tray, the two mugs and the jug are photographs; they lie on the snow's sheet (uSn), above the snow's own pieces.
uniform vec4 uQC;        // the look: its middle (x, y), how much of the room one unit of the bead shows, the seconds of the story
uniform vec4 uQD;        // the jug: where it is held (x, y), how far it is tipped, how much of it is there
uniform vec4 uQP;        // what it pours: where across its top is, its top, its foot, how strong
uniform vec4 uQF;        // how full his mug is, how full hers; how strongly his steams, how strongly hers
uniform vec4 uQS;        // how far the two steams lean to each other; how far round the heart they have come; how whole the heart is; its beat
uniform vec4 uQH;        // the head of his steam as it draws (x, y; hers is its mirror), how bright the two heads; how bright the light where the two meet
uniform vec4 uQK;        // where they meet (x, y); which way the jug's lip faces (1 right, -1 left, between: as it turns round)
uniform vec4 uQL;        // the two letters: how much of the M is written, how much of the S; how bright the motes that write them; how warm the letters glow
uniform vec4 uQM;        // where the two motes are: the gold one (x, y), the rose one (x, y)
// the photographs: where each lies on the sheet (its bottom-left corner, its width and height, as parts of the sheet), and how large the sheet is
const vec4 QQR = vec4(0.000000, 0.171875, 0.570312, 0.191406), QQT = vec4(0.582031, 0.262207, 0.390625, 0.099121), QQJ = vec4(0.582031, 0.180420, 0.134766, 0.077881), QQG = vec4(0.724609, 0.197022, 0.146484, 0.061279), QQP = vec4(0.878906, 0.204101, 0.115234, 0.054199);   // the room, the tray, the jug, his mug, hers
const vec2 QSZ = vec2(2048., 4096.);
const vec4 QRM = vec4(-1.450000, -0.912447, 2.900000, 1.946575);   // where the room's photograph lies: its lower left corner, its size
const float QRPU = 402.75862;                                    // its dots to one unit of the room
const vec2 QTC = vec2(0., -0.47200), QTR = vec2(0.35000, 0.09103);   // the tray: the middle of its rim, how wide and how high it lies as we see it
const vec4 QTM = vec4(-0.350000, -0.601141, 0.700000, 0.220176);   // where its photograph lies
const vec4 QGM = vec4(-0.262593, -0.442492, 0.186212, 0.155589), QPM = vec4(0.081367, -0.459795, 0.177749, 0.167312);   // where the two mugs' photographs lie, his and hers
const vec4 QGI = vec4(-0.150000, -0.320928, 0.069907, 0.030004), QPI = vec4(0.150000, -0.320949, 0.062940, 0.023088);   // their mouths as we see them: the middle, half the width and half the height of the opening
const vec2 QGB = vec2(-0.15124, -0.43538), QPB = vec2(0.14178, -0.45252);   // where each stands on the tray
const float QPH = 0.23000;                                   // the jug's height
const vec4 QJM = vec4(-0.524721, -0.003190, 0.874003, 1.009569);   // where its photograph lies, in parts of its height: from its middle line and its foot
const float QCX = .15, QTOPY = -.32;                      // the mugs: how far each mouth is from the middle, how high the mouths are
const float QHS = .8, QHY = .22;                          // the steam's heart: its size against the heart in the snow, and how high it hangs
const float QY0 = -.326, QY1 = -.10;                      // the steam's way from a mug to the heart's point lies between these heights
const vec3 QCOPPER = vec3(.86, .43, .22);
// The room behind and the blanket on the table, from their photograph. Past the photograph's edge it goes on mirrored, and dark.
vec3 qRoom(vec2 p, float pxk) {
  float lod = clamp(log2(QRPU / pxk), 0., 6.);
  vec2 uv = (p - QRM.xy) / QRM.zw, ins = .5 * exp2(lod) / (QQR.zw * QSZ);
  vec2 out_ = max(abs(uv - .5) - .5, 0.) * QRM.zw;                                  // (how far past the photograph's edge)
  vec3 c = textureLod(uSn, QQR.xy + clamp(1. - abs(1. - abs(uv)), ins, 1. - ins) * QQR.zw, lod).rgb;   // (past its edge it goes on as its own mirror)
  c *= exp(-dot(out_, out_) * 9.);
  // the wool's grain, which a photograph seen this near has lost
  c *= 1. + .26 * (nz(p * vec2(390., 570.)) - .5) * smoothstep(-.15, -.27, p.y) * smoothstep(.7, 1.6, pxk / 390.);
  return c;
}
// How much of something that ends at 0 covers a dot: e is how far inside its edge the dot lies.
float qIn(float e, float aa) { return smoothstep(-aa, aa, e); }
// A mug, from its photograph, and what is in it: the chocolate with its paler froth at the edge and three small marshmallows.
// rc: where it lies on the sheet; pl: where it stands in the room (its lower left corner, its size); mo: its mouth as we see it (its middle, how wide and high it is inside); full: how full it is.
void qMug(inout vec3 col, vec2 p, vec4 rc, vec4 pl, vec4 mo, float full, vec3 lit, float pxk, float aa) {
  vec2 uv = (p - pl.xy) / pl.zw;
  if (uv.x <= 0. || uv.x >= 1. || uv.y <= 0. || uv.y >= 1.) return;
  vec4 c = textureLod(uSn, rc.xy + uv * rc.zw, clamp(log2(rc.z * QSZ.x / pl.z / pxk), 0., 4.));
  col = col * (1. - c.a) + c.rgb * lit;
  if (full <= 0.) return;
  vec2 m = (p - mo.xy) / mo.zw; float e = length(m);
  if (e > 1.1) return;
  float drop = (1. - full) * .080 + .0045, sc = .97 - .22 * (1. - full);
  vec2 sm_ = (p - mo.xy + vec2(0., drop)) / (mo.zw * sc); float se = length(sm_);
  vec3 cho = mix(vec3(.215, .095, .045), vec3(.42, .245, .14), smoothstep(.62, .98, se) * (.6 + .4 * nz(sm_ * 9. + mo.x * 30.))) * (.60 + .40 * lit);
  cho += vec3(1., .80, .55) * .20 * smoothstep(.50, 0., length(sm_ - vec2(-.42, .30))) * lit.r;      // the lamp in it
  float up = smoothstep(.80, 1., full);
  for (int k = 0; k < 3; k++) {
    vec2 mc = k == 0 ? vec2(-.30, -.12) : k == 1 ? vec2(.22, .22) : vec2(.34, -.30);
    float md = length((sm_ - mc + vec2(.012 * sin(uT * 1.1 + float(k) * 2. + mo.x * 9.), 0.)) / vec2(.23, .30));
    cho = mix(cho * (1. - .35 * smoothstep(1.5, .9, md) * up), vec3(.98, .95, .90) * (.55 + .45 * smoothstep(.9, -.2, length((sm_ - mc - vec2(-.06, .08)) / vec2(.23, .30)))) * lit, smoothstep(1., .82, md / max(up, .01)));
  }
  col = mix(col, cho, qIn((1. - se) * mo.w * sc, aa) * qIn((1. - e) * mo.w, aa));
}
// The copper jug, from its photograph, held in the air and tipped. It can turn round to face the other way: then what stands out from its side, its handle and its lip, draws in.
void qPot(inout vec3 col, vec2 p, vec3 lit, float pxk) {
  vec2 r = (p - uQD.xy) / QPH;
  if (uQD.w <= 0. || dot(r, r) > .72) return;
  float fc = uQK.z, mr = fc < 0. ? -1. : 1., fa = max(abs(fc), .03);
  r.x *= mr;                                                                       // (facing left, it is its own mirror)
  float cs = cos(uQD.z), sn = sin(uQD.z);
  vec2 l = vec2(cs * r.x + sn * r.y, cs * r.y - sn * r.x);
  float v = l.y + .40, x = l.x, bL = -(.22 + .13 * smoothstep(.72, .40, v));       // (v: 0 its foot, 1 its rim; bL: its body's left edge where the handle stands)
  if (x < bL && v > .36 && v < .95) x = bL + (x - bL) / fa;
  if (x > .225 && v > .80) x = .225 + (x - .225) / fa;
  vec2 uv = (vec2(x, v) - QJM.xy) / QJM.zw;
  if (uv.x <= 0. || uv.x >= 1. || uv.y <= 0. || uv.y >= 1.) return;
  vec4 c = textureLod(uSn, QQJ.xy + uv * QQJ.zw, clamp(log2(QQJ.w * QSZ.y / (QJM.w * QPH) / pxk), 0., 4.));
  c.rgb += QCOPPER * .045 * c.a;                                                   // (a little of the room's light in its shade)
  col = col * (1. - c.a * uQD.w) + c.rgb * lit * uQD.w;
}
// Where a place lies on one side of the steam's heart (the right one; the place given in the measure of the heart in the snow):
// how far along it from its point, and how far outside its line.
vec2 qSide(vec2 q) {
  vec2 a = q - WC1;
  if (.81915 * a.y + .57358 * a.x > 0. || (a.x < 0. && a.y > 0.)) return vec2(WL1 + (atan(a.y, a.x) - WPHI) * WR1, length(a) - WR1);
  a = q - WC2;
  return vec2((atan(a.y, a.x) - WPSI) * WR2, length(a) - WR2);
}
// Steam along a way: three thin threads that wind round each other inside a faint veil, all of it flowing along the way.
// S: how far along; lat: how far to one side; sd: what makes it itself; wide: how far it has spread.
float qWisp(float S, float lat, float sd, float wide, float pxk) {
  float w = .004 + .011 * wide;
  float o1 = w * 1.2 * sin(S * 23. - uT * 1.7 + sd), o2 = w * 1.5 * sin(S * 14. - uT * 1.1 + sd * 2.3 + 1.), o3 = w * .9 * sin(S * 37. - uT * 2.6 + sd * 4.1);
  float sg = max(.0032, 1.1 / pxk), k = .0032 / sg;
  float fil = exp(-pow((lat - o1) / sg, 2.)) + .75 * exp(-pow((lat - o2) / (sg * 1.25), 2.)) + .55 * exp(-pow((lat - o3) / (sg * .85), 2.));
  float veil = exp(-pow(lat / (w * 2.6 + .006), 2.));
  return (fil * k * .50 + veil * (.18 + .24 * nz(vec2(S * 16. - uT * 1.3, lat * 60. + sd)))) * (.50 + .50 * nz(vec2(S * 7. - uT * .8, sd * 7.3)));
}
// The steam of one mug, as his is: the mug on the left, the heart's right side (for hers, the place is mirrored).
// First it rises alone and wavers; leaning, it bends over to the heart's point; from there it goes up the far side of the heart, as far as it has come.
float qStream(vec2 p, float lean, float upto, float st, float sd, float pxk) {
  float a = 0.;
  float u = (p.y - QY0) / (QY1 - QY0);
  if (st > 0. && u > -.05 && u < 1.75) {
    float g = u < 1. ? u * u * (1.723 - .723 * u) : 1. + 1.277 * (u - 1.), dg = u < 1. ? u * (3.446 - 2.169 * u) : 1.277, free = 1. - lean;
    float wob = (.030 * sin(u * 4.2 - uT * 1.1 + sd) + .018 * sin(u * 9.1 - uT * 1.9 + sd * 2.)) * smoothstep(0., .7, u) * (.22 + .78 * free);
    float sl = QCX * lean * dg / (QY1 - QY0), lat = (p.x + QCX * (1. - lean * g) - wob) / sqrt(1. + sl * sl);
    if (abs(lat) < .09) a += qWisp(u * .27, lat, sd, .25 + u * (.9 * free + .35), pxk) * smoothstep(-.02, .10, u) * mix(1. - smoothstep(.30, 1.65, u), 1. - smoothstep(.95, 1.04, u), smoothstep(.70, 1., lean));
  }
  if (upto > 0.) {
    vec2 h = (p - vec2(0., QHY)) / QHS;
    if (h.x > -.10 && h.x < .45 && h.y > -.47 && h.y < .40) {
      vec2 s = qSide(h); float lat = s.y * QHS;
      if (abs(lat) < .09) a += qWisp(.27 + s.x * QHS, lat, sd, .60 + .45 * s.x, pxk) * smoothstep(upto, upto - .09, s.x) * smoothstep(-.02, .03, s.x) * (1. - smoothstep(WLH - .01, WLH + .05, s.x));
      // and what leaves it: a veil that drifts up from the line and thins
      float rise = .035 + .030 * nz(vec2(h.x * 6. + sd, h.y * 4. - uT * .25));
      vec2 s2 = qSide(h - vec2(.012 * sin(h.y * 14. - uT * .9 + sd), rise));
      if (abs(s2.y) < .07) a += .30 * exp(-pow(s2.y / .030, 2.)) * nz(vec2(s2.x * 9. - uT * .5, h.y * 22. - uT * .8 + sd)) * smoothstep(upto - .05, upto - .22, s2.x) * smoothstep(.0, .12, s2.x) * (1. - smoothstep(WLH - .04, WLH + .03, s2.x));
    }
  }
  return a * st;
}
// ---------- the ink. A sheet of cream paper on a dark desk in lamplight, seen from straight above; over it two wells of ink, a gold and a rose one; and two quills, his and hers.
// The desk, the sheet, a well and a quill are photographs (the one well and the one quill each serve twice); they lie on the snow's sheet (uSn), above the hot chocolate's pieces.
// The ink, the light and the shades are drawn. The heart they draw is the heart in the snow (the same arcs), smaller.
uniform vec4 uIC;        // the look: its middle (x, y), how much of the desk one unit of the bead shows, the seconds of the story
uniform vec4 uIA;        // his quill: where its nib is (x, y), which way it lies from its nib, how high it is held (0: its nib on the paper; below 0: laid down)
uniform vec4 uIB;        // her quill: the same
uniform vec4 uIL;        // how much of the M is written, how much of the S; how far up its side of the heart each has drawn; how whole the heart is
uniform vec4 uIE;        // the drop where the two nibs first meet, the drop where they meet again; the heart's beat; how wet the heart's line still is
uniform vec4 uID;        // the rings in his well and in hers (seconds since a nib touched the ink); how wet the M still is, how wet the S
const float IHS = .72, IHY = .17;                         // the heart: its size against the heart in the snow, and how high it lies on the sheet
const vec2 IWL = vec2(.20, .60);                          // the wells: how far each is from the middle line, how high they stand
const float IWR = .075, IQL = .46;                        // a well's size (to its outer rim); a quill's length
// the photographs: where each lies on the sheet (its bottom-left corner, its width and height, as parts of the sheet), and how large the sheet is
const vec4 IQD = vec4(0.000000, 0.367187, 0.382812, 0.285156), IQP = vec4(0.390625, 0.422607, 0.321289, 0.229737), IQQ = vec4(0.719238, 0.384277, 0.131348, 0.268066), IQW = vec4(0.858398, 0.582763, 0.136719, 0.069580);   // the desk, the sheet of paper, the quill, the well
const vec2 ISZ = vec2(2048., 4096.);
const vec4 IDM = vec4(-0.650000, -0.898367, 1.300000, 1.936735);   // where the desk's photograph lies: its lower left corner, its size
const float IDPU = 603.07692;                                    // its dots to one unit of the desk
const vec4 IPM = vec4(-0.358779, -0.513086, 0.717557, 1.026172);   // where the sheet's photograph lies
const float IPPU = 917.00000;
const vec4 IQM = vec4(-0.122201, -0.012127, 0.250933, 1.024254);   // where the quill's photograph lies, in parts of the quill's length: from its shaft and from its nib
const float IQPX = 1072.00000;                                   // the quill's length in dots
const vec4 IWM = vec4(-1.030808, -1.049126, 2.061615, 2.098251);   // where the well's photograph lies, in parts of the well's size: from its middle
const float IWPX = 135.81608, IWK = .69;                         // the well's size in dots, as it lies on the sheet; how much of it is ink
const float IHW = .0165, IHA = .1745;                     // the heart's line: half its greatest width, and the way the nib's edge lies as it is drawn (a broad nib: thick across its edge, thin along it)
const float INW = .0090, INA = .70, ILS = 1.4;            // the letters: the same; and how much larger they are written than in the snow
const vec2 IPT = vec2(0.00000, -0.11798), IDP = vec2(0.00000, 0.32237);       // the heart's point and its dip, on the sheet
const vec3 IGOLD = vec3(.80, .56, .15), IROSE = vec3(.71, .16, .32);
// How far inside the ink of a letter a place lies, as much of the letter as is written so far (0: the M, four straight strokes; 1: the S, two arcs), and half the stroke's width there.
vec2 iLetter(vec2 p, int w, float upto) {
  float e = -9., hw = INW;
  if (w == 0) {
    for (int k = 0; k < 4; k++) {
      float lim = clamp((upto - WMB[k].x) / WMB[k].y, 0., 1.);
      if (lim <= 0.) break;
      vec2 a = WMP[k], b = WMP[k + 1] - a, r = p - a;
      float h = INW * (.24 + .76 * abs(sin(atan(b.y, b.x) - INA))), ek = h - length(r - b * clamp(dot(r, b) / dot(b, b), 0., lim));
      if (ek > e) { e = ek; hw = h; }
    }
  } else {
    for (int k = 0; k < 2; k++) {
      float lim = min(upto - WSB[k].y, WSB[k].z);
      if (lim <= 0.) break;
      vec4 a = WSA[k]; vec2 q = p - a.xy;
      float u = mod((atan(q.y, q.x) - WSB[k].x) * a.w, 6.2832) * a.z;
      if (u > lim) u = (u - lim) < (6.2832 * a.z - u) ? lim : 0.;
      float g = WSB[k].x + a.w * u / a.z;
      float h = INW * (.24 + .76 * abs(sin(g + a.w * 1.5708 - INA))) * (k == 0 ? .45 + .55 * smoothstep(0., .03, u) : 1.), ek = h - length(q - a.z * vec2(cos(g), sin(g)));
      if (ek > e) { e = ek; hw = h; }
    }
  }
  return vec2(e, hw);
}
// Ink on the sheet. pc: the sheet's own colour there; sp: the light it throws back besides. e: how far inside the ink's edge the place lies; hw: half the stroke's width there;
// rose: 0 his gold ink, 1 her rose ink; wet: how wet it still is; shim: how much the lamp runs over it.
void iInk(inout vec3 pc, inout vec3 sp, vec2 p, float e, float hw, float rose, float wet, float shim, float aa) {
  float soak = smoothstep(-.0055, 0., e);
  if (soak <= 0.) return;
  float n = nz(p * 75.), cv = smoothstep(-aa, aa, e), pool = smoothstep(.0042, 0., e);
  float sk = nz(p * 610.), tw = smoothstep(.72, .97, sk) * (.55 + .45 * sin(uT * 1.7 + sk * 50.));
  vec3 g = IGOLD * (.76 + .44 * n) + vec3(1., .86, .50) * tw * .50, r = IROSE * (.80 + .38 * n) + vec3(1., .70, .78) * tw * .10;
  vec3 c = mix(g, r, rose) * (1. - .24 * pool);
  pc = mix(pc, mix(pc, c, .16), soak * (1. - cv));                        // (the sheet drinks a little of it past its edge)
  pc = mix(pc, c, cv * .97);
  float ridge = smoothstep(.40, .95, e / max(hw, .0008));
  sp += cv * mix(vec3(1., .90, .60), vec3(1., .78, .84), rose) * (.55 * wet * ridge + shim * (.22 + .50 * ridge));
}
// The desk, from its photograph. Past the photograph's edge it goes on as its own mirror (its grain runs across, so the turn hardly shows).
vec3 iDesk(vec2 p, float pxk) {
  float lod = clamp(log2(IDPU / pxk), 0., 4.);
  vec2 uv = (p - IDM.xy) / IDM.zw, ins = .5 * exp2(lod) / (IQD.zw * ISZ);
  uv = 1. - abs(1. - mod(uv, 2.));
  vec3 c = textureLod(uSn, IQD.xy + clamp(uv, ins, 1. - ins) * IQD.zw, lod).rgb;
  // the grain's finest lines, which a photograph seen this near has lost
  return c * (1. + .24 * (nz(vec2(p.x * 9., p.y * 190.)) - .5) * smoothstep(.7, 1.6, pxk / 600.));
}
// A quill's outline, for its shade: how far inside it a place lies. u: how far along it (0 its nib, 1 its tip); v: how far off its shaft; L: its length.
float iFeather(float u, float v, float L) {
  float e = .013 * L * min(1., clamp(u, 0., 1.) / .035) - abs(v);                           // the shaft, cut to a point at its nib
  e = min(e, min(u, 1. - u) * L + .0005);
  float x = (u - .20) / .80, k = 1. - (x - .52) * (x - .52) * 4.;
  if (k > 0.) e = max(e, .112 * L * sqrt(k) - abs(v));                                      // the vane
  return e;
}
// A quill, from its photograph, and its shade on what lies under it. q: its nib (x, y), the way it lies, how high it is held. side: which way it is turned (hers is his in a mirror).
// tint: the colour its feather takes toward its tip; inkc: its ink.
void iQuill(inout vec3 col, vec2 p, vec4 q, float side, vec3 tint, vec3 inkc, vec3 lit, float pxk) {
  vec2 ax = vec2(cos(q.z), sin(q.z)), r = p - q.xy;
  float hi = max(q.w, 0.), slope = 1. + min(q.w, 0.), L = IQL * (1. + .05 * hi);
  float al = clamp(dot(r, ax), -.03, L + .03);
  if (length(r - ax * al) > .085 + .12 * hi + .06 * slope) return;
  float u = dot(r, ax) / L, uc = clamp(u, 0., 1.), v = (ax.x * r.y - ax.y * r.x) * side - .018 * uc * (1. - uc) * 4.;      // (it bends a little)
  // its shade: near under its nib, farther under its tip, which stands higher; farther and softer still when it is held up
  vec2 rs = r - vec2(.010, -.014) * ((.20 + 1.9 * uc) * slope + .45 * (1. - slope) + 4.5 * hi);
  float us = dot(rs, ax) / L, usc = clamp(us, 0., 1.), vs = (ax.x * rs.y - ax.y * rs.x) * side - .018 * usc * (1. - usc) * 4.;
  float soft = .0035 + .010 * slope * uc + .024 * hi;
  col *= 1. - (.46 - .16 * hi) * smoothstep(-soft, soft, iFeather(us, vs, L));
  vec2 uv = (vec2(-v / L, u) - IQM.xy) / IQM.zw;
  if (uv.x <= 0. || uv.x >= 1. || uv.y <= 0. || uv.y >= 1.) return;
  vec4 c = textureLod(uSn, IQQ.xy + uv * IQQ.zw, clamp(log2(IQPX / (L * pxk)), 0., 4.));
  if (c.a <= 0.) return;
  // white, taking its colour toward the tip; a little darker on the side away from the lamp; its nib dark with its ink
  vec3 k = mix(vec3(1.), tint, .05 + .78 * smoothstep(.36, .97, u));
  k *= v * side * (ax.x + ax.y) < 0. ? 1. : .93;
  k = mix(k, inkc * .62, smoothstep(.070, .030, u));
  col = col * (1. - c.a) + c.rgb * k * min(lit * 1.32, vec3(1.12, 1.07, 1.));      // (lit a little more than the sheet, or its white would look grey on the cream)
}
// A well of ink, from its photograph: a round brass pot seen from above. The ink in its mouth is drawn, his gold and hers rose; rings run out over it when a nib has touched it.
void iWell(inout vec3 col, vec2 p, vec2 c, vec3 inkc, float gold, float age, vec3 lit, float pxk) {
  vec2 r = p - c;
  if (max(abs(r.x), abs(r.y)) > IWR * 1.5) return;
  float d = length(r), k = d / IWR;
  col *= 1. - .58 * smoothstep(1.30, .84, length(r - vec2(.014, -.019)) / IWR);              // its shade on the desk
  vec2 uv = (r / IWR - IWM.xy) / IWM.zw;
  if (uv.x <= 0. || uv.x >= 1. || uv.y <= 0. || uv.y >= 1.) return;
  vec4 t = textureLod(uSn, IQW.xy + uv * IQW.zw, clamp(log2(IWPX / (IWR * pxk)), 0., 4.));
  if (t.a <= 0.) return;
  // the brass: brighter on the lamp's side
  float lampSide = dot(r / max(d, 1e-4), vec2(-.55, .83));
  vec3 g = t.rgb * (.84 + .42 * max(0., lampSide) + .10 * pow(max(0., -lampSide), 3.));
  // the ink
  float in_ = smoothstep(IWK + .025, IWK - .015, k);
  float front = age * .030, rings = sin((d - front) * 900.) * exp(-age * 1.1) * smoothstep(front + .004, front - .012, d) * smoothstep(8., 0., age);
  vec3 ic = inkc * (.62 + .22 * nz(p * 60. + uT * .05)) * (1. + .5 * rings) * (1. - .40 * smoothstep(IWK - .30, IWK, k));
  ic += vec3(1., .88, .56) * gold * .40 * smoothstep(.70, .96, nz(p * 420. + vec2(uT * .02, 0.)))
      + vec3(1., .95, .88) * (.55 * exp(-dot(r - vec2(-.019, .023), r - vec2(-.019, .023)) / .00010) + .25 * max(0., rings));
  g = mix(g, (ic + t.rgb * .9) * t.a, in_);
  col = col * (1. - t.a) + g * lit;
}
// ---------- the bloom. Dry, cracked ground before morning, and over it a heart of stone, shattered: its pieces hang apart. One drop of clear water, shaped like a heart, falls through it and strikes the ground.
// The pieces draw together and gold light runs in the breaks; a stem comes up from where the drop struck and takes the heart on its tip; two leaves unfold; the stone gives way, from its middle outward, to the petals of one flower in the shape of a heart.
// Then everything round it blooms as well, farther and farther: the ground, the hills, the stars (which open into small hearts), and last the galaxy over them all, while the look draws back to take it in.
// Six photographs, on the snow's sheet (uSn): the dry earth and the meadow, each from straight above; the heart of red stone; the rose in the shape of a heart; one leaf in the shape of a heart; the galaxy.
// The drop is the oasis' photograph of a glass heart, and the tufts of grass and small flowers round the stem's foot are the oasis' too (uOa). The sky, the hills, the stem, the breaking, the gold and the letters are drawn.
uniform vec4 uBC;        // the look: its middle (x, y), how much one unit of the bead shows, the seconds of the story
uniform vec4 uBA;        // the drop: where it is (x, y), how much of it there is, the seconds since it struck the ground (below 0: not yet)
uniform vec4 uBG;        // what has grown: how high the stem's tip stands, how far the left leaf has unfolded, how far the right one, how far the flower's petals have opened
uniform vec4 uBL;        // how much of the M is written, how much of the S; how whole it all is; the heart's beat
uniform vec4 uBE;        // how far the morning has come; how far the green has spread from the stem's foot; how wet the ground is there; how much of the green cup under the flower there is
uniform vec4 uBS;        // the heart of stone: how far apart its pieces hang (1 to 0); how much gold light is in its breaks; how far the stone has given way to petals, from the middle outward (0 to 1.3)
uniform vec4 uBW;        // the wider bloom: how far it has run from the flower; how far the galaxy has opened; how far the look has drawn back; how many flowers stand in the grass and on the hills
uniform vec4 uBX;        // the drop passing through the heart: the flash of it, the seconds since (below 0: not yet)
const float BHZ = -.30;                                    // the horizon
const vec2 BFT = vec2(0., -.47);                           // the stem's foot, where the drop strikes
const float BBS = .215;                                    // the flower's size (half its width)
const vec2 BLA = vec2(-.062, -.078), BLB = vec2(.062, -.036);   // where each leaf hangs from its stalk (the left one, the right one)
const float BLZ = .250;                                    // a leaf's length, from its cleft to its point
const float BLT = 0.620;                                   // how large the letters are against the letters in the snow
const float BDZ = .062;                                    // the drop's size (half its width)
// the photographs: where each lies on the sheet (its bottom-left corner, its width and height, as parts of the sheet), and how large the sheet is
const vec4 BQE = vec4(0.000000, 0.765625, 0.312500, 0.234375), BQM = vec4(0.312500, 0.765625, 0.312500, 0.234375), BQG = vec4(0.000000, 0.656250, 0.210938, 0.105469);   // the dry earth, the meadow, the galaxy
const vec4 BQR = vec4(0.632812, 0.813477, 0.348633, 0.186523), BQS = vec4(0.218750, 0.656738, 0.207031, 0.104980), BQL = vec4(0.632812, 0.670166, 0.234375, 0.139893);   // the rose, the heart of stone, the leaf
const vec2 BSZ = vec2(2048., 4096.);
const vec4 BRM = vec4(-1.034783, -1.034783, 2.069565, 2.214493), BSM = vec4(-1.024742, -1.024742, 2.049485, 2.076289);   // where the rose's photograph lies in the flower's own round (two units wide, its point at -1), and the stone heart's
const vec2 BRC = vec2(0.01449, 0.19130);                         // the rose's heart: the middle of its innermost petals
const float BRPX = 345.00, BSPX = 206.88;                      // their dots, as they lie on the sheet, to one unit of that round
const vec4 BLM = vec4(-0.486364, -0.143939, 0.972727, 1.162121);   // where the leaf's photograph lies, in parts of the leaf's length: across from its rib, along from where its stalk meets it
const float BLPX = 493.46;                                    // the leaf's length in dots, as it lies on the sheet
const float BGK = 0.46371, BGPX = 426.22;                        // the galaxy: how much of its photograph its reach takes; its dots to one unit of the sky
const vec2 BFC = vec2(-.0035, .250);                       // the flower's middle, once it stands on the stem
const vec2 BGC = vec2(.03, 1.10);                          // the galaxy's middle
const float BGZ = .47;                                     // the galaxy's size (half its length)
// the heart of stone: the middle of each of its eight pieces, in the flower's own round
const vec2 BSH[8] = vec2[8](vec2(-.58, .54), vec2(-.08, .40), vec2(.52, .62), vec2(-.52, -.02), vec2(.14, .02), vec2(.64, .10), vec2(-.16, -.52), vec2(.26, -.40));
// what comes up round the stem's foot, the farthest first: where each one's foot is (x, y), how high it stands, which of the oasis' small plants it is (0 to 5 its flowers, 6 to 8 its tufts of grass)
const vec4 BPL[9] = vec4[9](vec4(-.070, -.428, .050, 0.), vec4(.205, -.440, .058, 4.), vec4(-.245, -.455, .062, 8.), vec4(.325, -.470, .070, 7.), vec4(.135, -.487, .078, 7.),
                            vec4(-.118, -.502, .088, 6.), vec4(.262, -.540, .098, 6.), vec4(-.200, -.562, .112, 2.), vec4(.082, -.565, .100, 8.));
// The sky, from night to the first of the morning: a glow low down, behind where the flower will stand.
vec3 bSky(vec2 p, float dawn) {
  float h = clamp((p.y - BHZ) / 1.15, 0., 1.), gx = exp(-p.x * p.x / .42);
  vec3 night = mix(vec3(.135, .115, .285), vec3(.018, .024, .080), pow(h, .55)) + vec3(.44, .17, .22) * exp(-h * 7.) * .40 * gx;
  vec3 morn = mix(mix(vec3(1., .66, .40), vec3(.84, .42, .52), smoothstep(0., .22, h)), mix(vec3(.40, .30, .62), vec3(.085, .125, .36), smoothstep(.45, 1., h)), smoothstep(.10, .60, h));
  morn += vec3(1., .80, .50) * (.55 * exp(-h * 9.) * gx + .30 * exp(-(p.x * p.x + (p.y - BHZ) * (p.y - BHZ) * 1.6) / .060));
  return mix(mix(night, morn, dawn), vec3(.028, .026, .085), smoothstep(.45, 1.30, p.y) * (.25 + .70 * dawn));      // (high up it stays night: the morning is low)
}
// How far up the stem leans to one side, at a height.
float bStemX(float y) { return .020 * sin((y - BFT.y) * 6.5); }
// A piece of the snow's sheet. rc: where it lies; uv: the place in it.
vec4 bTex(vec4 rc, vec2 uv, float lod) { return textureLod(uSn, rc.xy + clamp(uv, 0., 1.) * rc.zw, lod); }
// One of the two photographed grounds, laid over and over (each was made to meet itself without a seam). t: the place on the ground, in copies.
vec3 bGround(vec4 rc, vec2 t, float lod) {
  vec2 f = fract(t), ins = .5 * exp2(lod) / (rc.zw * BSZ);
  return textureLod(uSn, rc.xy + mix(ins, 1. - ins, f) * rc.zw, lod).rgb;
}
// A leaf in the shape of a heart (the photograph), hanging from its stalk by its cleft. at: where it hangs; ax: the way from its cleft to its point; sz: its length.
// Gives its colour and how much of it covers the place. lit: the light on it; back: how much morning shines through it.
vec4 bLeaf(vec2 p, vec2 at, vec2 ax, float sz, vec3 lit, vec3 rimc, float back, float aa) {
  vec2 r = p - at;
  if (dot(r, r) > sz * sz * 1.25) return vec4(0.);
  vec2 a = vec2(ax.x * r.y - ax.y * r.x, dot(r, ax)) / sz, uv = vec2((a.x - BLM.x) / BLM.z, 1. - (a.y - BLM.y) / BLM.w);
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.);
  vec4 s = bTex(BQL, uv, clamp(log2(BLPX * aa / (1.2 * sz)), 0., 4.));
  if (s.a < .004) return vec4(0.);
  float half_ = smoothstep(-.06, .06, a.x * (ax.x < 0. ? -1. : 1.));
  vec3 c = s.rgb * (.74 + .20 * half_) * lit + s.rgb * vec3(1., 1., .5) * back * .16 * (.4 + .6 * half_) + rimc * .10 * (1. - s.a);
  return vec4(c, s.a);
}
// The flower: the photograph of a rose whose outline is a heart. l: the place in the flower's own round; glow: the light at its heart; back: how much morning shines through its petals.
vec4 bRose(vec2 l, float glow, vec3 lit, float back, float lod) {
  vec2 uv = (l - BRM.xy) / BRM.zw;
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.);
  vec4 s = bTex(BQR, uv, lod);
  if (s.a < .004) return vec4(0.);
  vec2 m = l - BRC; float d2 = dot(m, m);
  vec3 c = s.rgb * mix(vec3(1.), vec3(1.12, .97, .62), exp(-d2 * 9.));          // (gold at its heart)
  c = c * lit + s.rgb * back * .14 + vec3(1., .74, .36) * (.55 * glow * exp(-d2 * 4.5) + .06 * back * exp(-d2 * 16.));
  return vec4(c, s.a);
}
// The drop: a heart of clear water (the oasis' glass heart, seen as water). l: the place in its own round; behind: what is seen through it.
vec4 bDrop(vec2 l, vec3 behind, float lod) {
  if (abs(l.x) > 1. || abs(l.y) > 1.04) return vec4(0.);
  vec4 s = oTex(R_HRT, vec2(.5 + .5 * l.x, .5 + .48 * l.y), lod);
  if (s.a <= .004) return vec4(0.);
  float L = s.g / s.a, al = s.a * mix(.26, 1., smoothstep(.22, .92, L));
  vec3 c = mix(behind * s.a, mix(vec3(.40, .68, .96), vec3(1.), smoothstep(.12, .80, L)), al);
  return vec4(c, max(s.a * .92, al));
}
// One of the oasis' small plants (its six flowers, its three tufts of grass), standing on the ground. pl: where its foot is (x, y), how high it stands, which it is; grown: how much of it has come up.
vec4 bPlant(vec2 p, vec4 pl, float grown, float flip, float pxk) {
  if (grown <= 0.) return vec4(0.);
  int k = int(pl.w); vec3 ka = FKA[k];
  float hgt = pl.z * (.25 + .75 * grown);
  vec2 l = vec2(p.x - pl.x, (p.y - pl.y) / hgt);
  if (l.y < 0. || l.y > 1. || abs(l.x) > hgt * ka.x) return vec4(0.);
  l.x = (l.x + .012 * l.y * l.y * sin(uT * 1.2 + pl.x * 40.)) / (hgt * ka.x) * flip + ka.y;
  if (l.x < 0. || l.x > 1.) return vec4(0.);
  return oTex(FK[k], l, clamp(log2(ka.z / (hgt * pxk)), 0., 5.)) * smoothstep(0., .25, grown);
}
// A small star of light.
float bStar(vec2 r, float size) {
  r /= size; float d2 = dot(r, r);
  return exp(-d2 * 9.) + .45 * exp(-d2 * 1.2) + .55 * (exp(-abs(r.y) * 22.) * exp(-abs(r.x) * 1.6) + exp(-abs(r.x) * 22.) * exp(-abs(r.y) * 1.6));
}
// The heart of stone (the photograph), in pieces. l: the place in the flower's own round; ap: how far apart the pieces hang; seam: the gold light in the breaks. Gives its colour and how much of it covers the place.
// Each piece is the part of the heart nearest its own middle; apart, each is pushed out from the heart's middle, turned a little, and drifts.
vec4 bShards(vec2 l, float ap, float seam, vec3 lit, vec3 rimc, float aq, float lod) {
  float far = 1.25 + .42 * ap;
  if (dot(l, l) > far * far) return vec4(0.);
  vec4 o = vec4(0.);
  for (int k = 0; k < 8; k++) {
    vec2 s = BSH[k]; float fk = float(k), hk = fract(fk * .618 + .21);
    vec2 dv = (normalize(s + vec2(.02, .05)) * (.13 + .15 * hk) - vec2(0., .10 * hk) + .028 * vec2(sin(uT * .50 + fk * 2.1), cos(uT * .43 + fk * 1.3))) * ap;
    vec2 r = l - s - dv;
    float dk = dot(r, r);
    if (dk > .46) continue;
    float an = (hk - .5) * 1.1 * ap, cs = cos(an), sn = sin(an);
    r = vec2(cs * r.x + sn * r.y, -sn * r.x + cs * r.y);
    vec2 lk = r + s;
    float e = 9.;
    for (int j = 0; j < 8; j++) { if (j == k) continue; vec2 w = lk - BSH[j]; e = min(e, (dot(w, w) - dk) / (2. * length(BSH[j] - s))); }
    if (e < 0.) continue;
    vec2 uv = (lk - BSM.xy) / BSM.zw;
    if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) continue;
    vec4 tx = bTex(BQS, uv, lod);
    if (tx.a < .02) continue;
    // each piece is lit a little differently, as if it faced its own way; its broken edges are paler
    vec2 fd = vec2(cos(fk * 2.4), sin(fk * 2.4));
    vec3 c = tx.rgb * (.86 + .14 * nz(lk * 23.)) * (.74 + .36 * hk + .30 * ap * dot(r, fd));
    c = c * (lit * 1.05 + .16) + (rimc + vec3(.25, .10, .12)) * (.10 + .30 * ap) * exp(-e / .030);
    c += vec3(1., .78, .36) * seam * (1.4 * exp(-e / .020) + .28 * exp(-e / .10)) * (1. - ap) + vec3(1., .93, .78) * seam * .9 * exp(-e / .006) * (1. - ap);
    o = vec4(c, tx.a * mix(1., smoothstep(0., aq * 1.5, e), smoothstep(0., .05, ap)));
  }
  return o;
}
// The galaxy (the photograph), seen at a slant and turning slowly. gB: how far it has opened (closed, it is small, grey and wound tight). Light to add.
vec3 bGalaxy(vec2 p, float gB, float lod) {
  vec2 r = p - BGC;
  if (dot(r, r) > .32) return vec3(0.);
  vec2 g = vec2(r.x * .906 + r.y * .423, (-r.x * .423 + r.y * .906) / .64) / (BGZ * (.42 + .58 * gB));
  float rr = length(g);
  if (rr > 1.09) return vec3(0.);
  float tw = (1. - gB) * 2.4 * (1. - rr) - uT * .02, cs = cos(tw), sn = sin(tw);
  g = vec2(cs * g.x - sn * g.y, sn * g.x + cs * g.y);
  vec3 c = max(bTex(BQG, .5 + g * BGK, lod).rgb - .025, 0.) * smoothstep(1.09, .82, rr);
  float lum = dot(c, vec3(.30, .40, .30));
  // a few stars of its own, thick where it is bright: gold ones and rose ones
  vec2 sg = g * 23., sc = floor(sg); float sh = nz(sc * 2.7 + 5.1);
  vec2 sf = sg - sc - vec2(.2 + .6 * fract(sh * 19.7), .2 + .6 * fract(sh * 43.3));
  c = c * (1.25 + .9 * lum) + mix(vec3(1., .84, .50), vec3(1., .60, .70), step(.5, fract(sh * 7.7))) * step(.45, sh) * exp(-dot(sf, sf) * 70.) * lum * 1.6 * (.6 + .4 * sin(uT * 1.7 + sh * 90.));
  return mix(vec3(lum) * vec3(.55, .60, .85) * .32, c, gB);
}
// ---------- the seahorses. Blue water with the light coming down through it in shafts, a floor of pale sand with sea grass and coral. A gold seahorse holds on to a blade of grass with its tail; a rose one drifts down out of the light.
// He lets go and swims up to her; they nod to each other, rise a little way side by side, and come together, snout to snout and tail in tail: the two of them are the outline of one heart.
// Light runs out through the water from them and the sea floor lights up; a spark from each writes a letter over them, his M and her S.
// The water, the sand, the seahorse (one photograph, for both), four blades of grass and a clump of coral are photographs. They lie on one sheet, with the lanterns' small picture, whose sampler (uLanT) the sheet has taken.
// The seahorse's tail moves: it is a chain of places down its middle, and each dot of it is looked up in the photograph where the same spot of the tail lies there.
const int YN = 26;                                       // the places along a seahorse's tail
uniform vec4 uYC;        // the look: its middle (x, y), how much one unit of the bead shows, the seconds of the story
uniform vec4 uYA;        // the gold seahorse: where its middle is (x, y), how far it leans, how much it glows
uniform vec4 uYB;        // the same for the rose one
uniform vec4 uYG;        // how far the ring of light has run from them; how much the sea floor is lit; how much the two are one heart; where the blade of grass stands that the gold one holds
uniform vec4 uYM;        // the two sparks that write: the gold one (x, y), the rose one (x, y)
uniform vec4 uYL;        // how much of the M is written, how much of the S; how whole it all is; the heart's beat
uniform vec4 uYV;        // what is seen when the bead fills the view: half its width, half its height; how high the water's picture begins
uniform vec3 uYS[YN];    // the tail now, from its root to its tip: where each place is in the seahorse's own measure (x, y)
const vec3 YR[YN] = vec3[YN](vec3(-0.09243, -0.17207, 0.06000), vec3(-0.10745, -0.19604, 0.05588), vec3(-0.12109, -0.22083, 0.05302), vec3(-0.13259, -0.24667, 0.05123), vec3(-0.14414, -0.27249, 0.04883), vec3(-0.15379, -0.29909, 0.04704), vec3(-0.15838, -0.32700, 0.04492), vec3(-0.15977, -0.35525, 0.04393), vec3(-0.15478, -0.38310, 0.04159), vec3(-0.14559, -0.40985, 0.04112), vec3(-0.13041, -0.43372, 0.03874), vec3(-0.11069, -0.45401, 0.03677), vec3(-0.08619, -0.46814, 0.03545), vec3(-0.05899, -0.47590, 0.03409), vec3(-0.03070, -0.47597, 0.03226), vec3(-0.00409, -0.46638, 0.03139), vec3(0.01784, -0.44850, 0.03125), vec3(0.02953, -0.42274, 0.02966), vec3(0.02935, -0.39445, 0.02694), vec3(0.01915, -0.36807, 0.02642), vec3(-0.00350, -0.35112, 0.02385), vec3(-0.03169, -0.34871, 0.02250), vec3(-0.05555, -0.36390, 0.02001), vec3(-0.06216, -0.39141, 0.01839), vec3(-0.04231, -0.41156, 0.01482), vec3(-0.01662, -0.39971, 0.01200));   // the tail as it lies in the photograph (x, y), and half its thickness there
const vec3 YB[5] = vec3[5](vec3(.088, .265, .105), vec3(-.008, .220, .085), vec3(-.062, .120, .105), vec3(-.045, 0., .125), vec3(-.058, -.110, .100));   // its head and body, roughly (the first and the last are used, for its light)
const vec4 YQW = vec4(0.000000, 0.136095, 0.382812, 0.863905), YQF = vec4(0.386719, 0.642012, 0.570312, 0.357988), YQS = vec4(0.402344, 0.051775, 0.200684, 0.560651), YQC = vec4(0.656250, 0.132396, 0.130371, 0.166420);   // where each lies on the sheet: the water, the sand, the seahorse, the coral
const vec4 YQG[4] = vec4[4](vec4(0.800781, 0.221893, 0.020020, 0.408284), vec4(0.825684, 0.371302, 0.035645, 0.258876), vec4(0.866211, 0.258876, 0.018555, 0.371302), vec4(0.889648, 0.361686, 0.048340, 0.268491));                         // and the four blades of grass
const vec2 YGP[4] = vec2[4](vec2(0.07428, 1.00000), vec2(0.13225, 0.63406), vec2(0.06884, 0.90942), vec2(0.17935, 0.65761));                         // how wide and how high each blade is against the tallest
const vec2 YSO = vec2(0.428016, 0.558606), YSK = vec2(1.945525, 1.055966);                         // from the seahorse's own measure to its photograph
const float YSTX = 800.0;                                  // dots of the photograph in one unit of that measure
const float YWA = 0.67123, YFA = 0.41438, YFH = 0.6901, YCA = 0.84270;   // the water's width against its height; the sand's height against its width, and how high in it the far edge of the sand lies; the coral's height against its width
const float YSZ = 0.550;                                   // how large a seahorse is: one unit of its own measure in the scene
const vec2 YHC = vec2(0.000, -0.105);                       // where the heart's middle comes to be
const float YFL = -.60;                                    // the far edge of the sand
const float YLT = 0.860;                                   // how large the letters are against the letters in the snow
const vec2 YLC = vec2(0.150, 0.465);                       // where each letter's middle is: how far to the side of the heart's middle line, how high above its middle
const vec3 YGOLD = vec3(1., .70, .24), YROSE = vec3(1., .40, .56);
float yBell(float x) { return exp(-x * x); }
// The water behind everything: the photograph, laid to fill what is seen; near the surface it wavers, and the shafts of light shift.
vec3 yWater(vec2 p, float pxk) {
  float sw = max(uYV.x * 2.12, (uYV.y * 2. + .24) * YWA), sh = sw / YWA;
  vec2 uv = vec2(p.x / sw + .5, 1. - (uYV.z - p.y) / sh);
  float hi = clamp(uv.y, 0., 1.) * smoothstep(1.01, .93, uv.y);
  uv.x += .0030 * sin(uv.y * 43. + uT * .8) * smoothstep(.70, 1., uv.y);
  uv = 1. - abs(1. - mod(uv, 2.));                         // (past its edge it goes on as its own mirror)
  vec3 c = textureLod(uLanT, YQW.xy + clamp(uv, .004, .996) * YQW.zw, clamp(log2(784. / (sw * pxk)), 0., 3.)).rgb;
  float an = p.x / max(uYV.z + .16 * sh - p.y, .05);
  float rays = nz(vec2(an * 7.3 + uT * .030, 1.7)) * nz(vec2(an * 17. - uT * .045, 9.2)) + .35 * nz(vec2(an * 41. + uT * .06, 4.4)) * nz(vec2(an * 9., 6.1));
  return c * .93 * (1. + (smoothstep(.14, .60, rays) * 1.1 - .30) * hi * hi * .34);
}
// One layer of what drifts in the water: small pale flecks, sinking slowly; where the ring of light has come by (woke) they shine gold and rose.
vec3 yFleck(vec2 p, float fk, float cell, float sharp, float woke, float whole) {
  vec2 mg = (p + vec2(uT * .006 * (1. + fk), uT * .011 + fk * .3)) * cell, mc = floor(mg); float mh = nz(mc * 9.1 + 4.4 + fk * 31.);
  vec2 mf = mg - mc - vec2(.2 + .6 * fract(mh * 23.1) + .08 * sin(uT * .6 + mh * 30.), .2 + .6 * fract(mh * 51.3));
  float tw = .5 + .5 * sin(uT * (1.1 + fract(mh * 3.7)) + mh * 80.);
  return (mix(vec3(.60, .84, .92) * .20, mix(vec3(1., .82, .44), vec3(1., .56, .68), step(.5, fract(mh * 7.7))) * (.55 + .45 * whole), woke * step(.52, mh))) * step(.34, mh) * exp(-dot(mf, mf) * sharp) * (.45 + .55 * tw);
}
// One blade of sea grass from the photograph, standing at (gx, by); gh: how high the tallest kind would be; hsh picks its kind and its side; bend: how far its tip is pushed over.
vec4 yBlade(vec2 p, float gx, float by, float gh, float hsh, float bend, float pxk) {
  int k = int(fract(hsh * 3.3) * 3.999);
  float ky = (p.y - by) / (gh * YGP[k].y);
  if (ky < 0. || ky > 1.) return vec4(0.);
  float x = (p.x - gx - bend * ky * ky) / (gh * YGP[k].x);
  if (fract(hsh * 17.) < .5) x = -x;
  if (abs(x) > .5) return vec4(0.);
  vec4 rc = YQG[k];
  return textureLod(uLanT, rc.xy + vec2(x + .5, ky) * rc.zw, clamp(log2(552. / (gh * pxk)), 0., 4.));
}
// One seahorse. l: the place in its own measure (it looks to the right). rose: 0 the gold one, 1 the rose one; fin: how fast its fin beats; glow: how much it shines; pxl: dots of the screen in one unit.
// Gives its colour times cover, and cover; dOut is roughly how far outside it the place is (and far, toward the edge of the room it is drawn in, so that its light ends softly there).
vec4 ySea(vec2 l, float rose, float fin, float glow, float pxl, out float dOut) {
  dOut = 9.;
  float room = min(min(l.x + .34, .41 - l.x), min(l.y + .87, .535 - l.y));
  if (room < 0.) return vec4(0.);
  // roughly, for its light and to know what is near: its body as one thick line, its tail as two
  float co, ct, ctf = 9.;
  { vec2 a = YB[0].xy, e = YB[4].xy - a, r = l - a; float hh = clamp(dot(r, e) / dot(e, e), 0., 1.); co = length(r - e * hh) - mix(.110, .125, hh); }
  { vec2 a = uYS[0].xy, m = uYS[YN / 2].xy, b = uYS[YN - 1].xy, e = m - a, r = l - a; float hh = clamp(dot(r, e) / dot(e, e), 0., 1.); ct = length(r - e * hh) - .045;
    e = b - m; r = l - m; hh = clamp(dot(r, e) / dot(e, e), 0., 1.); ct = min(ct, length(r - e * hh) - .045); }
  dOut = min(co, ct) + .6 * smoothstep(.10, 0., room);
  // closer to the tail: every third place of it
  if (ct < .10) for (int i = 0; i < YN - 1; i += 3) {
    int j = min(i + 3, YN - 1);
    vec2 a = uYS[i].xy, e = uYS[j].xy - a, r = l - a; float hh = clamp(dot(r, e) / dot(e, e), 0., 1.);
    ctf = min(ctf, length(r - e * hh) - mix(YR[i].z, YR[j].z, hh));
  }
  float lod = clamp(log2(YSTX / pxl), 0., 4.);
  vec4 o = vec4(0.);
  float along = l.y * 9.;                                  // (for the light that runs down it)
  // its head and body, as the photograph has them; the fin on its back beats
  vec2 root = YR[0].xy, t0 = normalize(YR[1].xy - root);
  if (dot(l - root, t0) < 0.) {
    vec2 pl = l;
    pl.y += .0050 * sin(uT * 19. * fin + l.x * 240.) * smoothstep(.075, .020, length(l - vec2(-0.168, -0.078))) * smoothstep(-0.168 + .022, -0.168 - .020, l.x);
    vec2 uv = YSO + pl * YSK;
    if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) o = textureLod(uLanT, YQS.xy + uv * YQS.zw, lod);
  } else if (ctf < .045) {
    // its tail: the nearest place down its middle, and the same spot in the photograph
    float best = 9., bh = 0.; int bi = 0;
    for (int i = 0; i < YN - 1; i++) {
      vec2 a = uYS[i].xy, e = uYS[i + 1].xy - a, r = l - a;
      float hh = clamp(dot(r, e) / dot(e, e), 0., 1.), dd = length(r - e * hh) - mix(YR[i].z, YR[i + 1].z, hh);
      if (dd < best) { best = dd; bi = i; bh = hh; }
    }
    if (best < .012) {
      int ip = max(bi - 1, 0), iq = min(bi + 1, YN - 2);
      vec2 a = uYS[bi].xy, b = uYS[bi + 1].xy, tA = normalize(b - a), tP = normalize(uYS[ip + 1].xy - uYS[ip].xy), tN = normalize(uYS[iq + 1].xy - uYS[iq].xy);
      vec2 ra = YR[bi].xy, rb = YR[bi + 1].xy, sA = normalize(rb - ra), sP = normalize(YR[ip + 1].xy - YR[ip].xy), sN = normalize(YR[iq + 1].xy - YR[iq].xy);
      vec2 t = normalize(bh < .5 ? mix(tP, tA, bh + .5) : mix(tA, tN, bh - .5)), s = normalize(bh < .5 ? mix(sP, sA, bh + .5) : mix(sA, sN, bh - .5));
      vec2 w = l - mix(a, b, bh);
      vec2 lr = mix(ra, rb, bh) + s * dot(w, t) + vec2(-s.y, s.x) * dot(w, vec2(-t.y, t.x));
      vec2 uv = YSO + lr * YSK;
      if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) o = textureLod(uLanT, YQS.xy + uv * YQS.zw, lod) * smoothstep(.012, .006, best);
      along = l.y * 9. - (float(bi) + bh) * .05;
    }
  }
  if (o.a < .003) return vec4(0.);
  // his colour is the photograph's own gold, warmed; hers is the same skin turned to rose
  vec3 c = mix(o.rgb * vec3(1.12, .98, .72), vec3(o.r * 1.06, o.g * .50 + o.b * .36, o.g * .66 + o.b * .56), rose);
  float lum = dot(o.rgb, vec3(.30, .50, .20)) / max(o.a, .05);
  c *= mix(vec3(.80, .90, 1.), vec3(1.), glow) * (.90 + .42 * glow);                         // (the water's blue on it until it glows)
  c += c * lum * lum * (.25 + 1.1 * glow) * (.5 + .5 * sin(uT * 2.2 + along));               // small lights on its rings, that run down it
  return vec4(c, o.a);
}
const float HSZ = .23;
void main() {
  float d = length(vQ), px = vI.y, seed = vI.x, aa = 1.2 / px, fl = uFlash.x;
  bool ours = vI.z > 1.5, storm = ours && vI.z < 2.5, noon = vI.z > 3.5 && vI.z < 4.5, tide = vI.z > 4.5 && vI.z < 5.5, sky6 = vI.z > 5.5 && vI.z < 6.5, lake = vI.z > 6.5 && vI.z < 7.5, cloth = vI.z > 7.5 && vI.z < 8.5, dress = vI.z > 8.5 && vI.z < 9.5;
  float lod = smoothstep(5., 18., px);
  // the other beads are empty glass, gold to rose; ours holds the storm
  vec3 tint = mix(vec3(1., .80, .55), vec3(1., .52, .64), hash1(seed * 2.3));
  if (!storm) fl = 0.;
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
  vec3 halo = glowC * (exp(-max(d - 1., 0.) * 4.2) * .34 + exp(-max(d - 1., 0.) * 16.) * .5) * (1. + vI.w * 1.6) * (1. + 1.1 * (1. - lod)) * (ours ? 1. : mix(1., .55, lod)) * smoothstep(2.4, 1.5, d);
  if (d > 1. + aa) { o = vec4(halo, 0.); return; }
  float inside = smoothstep(1. + aa, 1. - aa, d);
  vec3 plainC = mix(glowC, vec3(1.), .25) * (1.08 - .25 * d * d) + vec3(1.) * .5 * exp(-dot(vQ - vec2(-.3, .35), vQ - vec2(-.3, .35)) * 5.);
  if (!ours) {
    // clear glass: a bright edge, a spot of light, a little of its colour, and the dark showing through
    float edge = smoothstep(.8, .985, d), spot = exp(-dot(vQ - vec2(-.46, .52), vQ - vec2(-.46, .52)) * 30.);
    vec3 g = tint * (.05 + .5 * edge * edge) + vec3(1.) * (.42 * spot + .3 * smoothstep(.93, .99, d)) + tint * .14 * exp(-dot(vQ - vec2(.3, -.4), vQ - vec2(.3, -.4)) * 6.);
    float ga = .10 + .5 * edge * edge + .4 * spot;
    vec3 c = mix(plainC, g, lod) * (1. + vI.w);
    float a = mix(1., ga, lod) * inside;
    o = vec4(halo * (1. - inside) + c * inside * mix(1., 1., lod), a);
    return;
  }
  vec3 col = plainC, edgeC = vec3(1.);
  if (lod > 0. && vI.z < 16.5) {
   if (storm) {
    const vec3 top = vec3(.07, .09, .21), bot = vec3(.33, .31, .47), lit0 = vec3(.56, .58, .74), shd = vec3(.10, .11, .22), mistC = vec3(.46, .47, .63), hA = vec3(1., .33, .50), hB = vec3(1., .74, .40);
    vec3 lit = lit0 + vec3(.44, .47, .52) * fl;
    // the glass bends the sky a little toward the rim
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    // the wind: everything falls aslant, and it comes in gusts
    float gust = .5 + .5 * sin(uT * .37) * sin(uT * .23 + 1.3);
    float ang = .30 + .13 * gust, ca = cos(ang), sa = sin(ang);
    vec2 qs = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
    vec2 w = vec2(uT * (.085 + .02 * gust) + 2.2 * sin(uT * .05), uT * .006);
    col = mix(bot, top, smoothstep(-.6, .62, q.y + .08 * q.x));
    col += vec3(.38, .40, .54) * fl * (.5 + .7 * exp(-abs(q.x - uFlash.y) * 5.));
    gTrail = .34;
    vec4 r = rain(qs + 7., .045, .11, seed, .0, px, mix(hA, bot, .4), mix(hB, bot, .4), .62);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    vec4 c = cloud(q, 10.5, w * 3. + 11., .42 + .10 * q.y, lit * .82, shd, 0.);
    col = col * (1. - c.a) + c.rgb;
    // the bolt, between the far cloud and the near
    if (fl > 0.) {
      float fs = uFlash.z, yy = .62 - q.y;
      float xb = uFlash.y + (fbm3(vec2(q.y * 8. + fs * 13., fs * 5.)) - .44) * .30 * yy + (nz(vec2(q.y * 46., fs * 9.)) - .5) * .022;
      float yEnd = -.34 + .3 * hash1(fs * 3.3);
      float db = abs(q.x - xb), on = smoothstep(yEnd, yEnd + .03, q.y);
      float yF = .1 + .2 * hash1(fs * 7.7), side = hash1(fs * 1.9) < .5 ? -1. : 1.;
      float xf = uFlash.y + (fbm3(vec2(yF * 8. + fs * 13., fs * 5.)) - .44) * .30 * (.62 - yF) + side * (yF - q.y) * .55 + (nz(vec2(q.y * 60., fs * 4.)) - .5) * .03;
      float df = abs(q.x - xf), onF = smoothstep(yF - .24, yF - .2, q.y) * step(q.y, yF);
      float wd = max(.0022, 1.3 / px);
      float bolt = on * (smoothstep(wd, 0., db) + .5 * exp(-db * 70.)) + onF * (.7 * smoothstep(wd * .7, 0., df) + .25 * exp(-df * 90.));
      col += vec3(.86, .88, 1.) * bolt * min(1., fl * 1.5);
    }
    r = rain(qs + 3., .075, .19, seed + 1., .0, px, hA, hB, .64);
    col = col * (1. - r.a) + r.rgb;
    c = cloud(q, 7.4, w * 4.4 + 53., .45 + .16 * q.y, lit * .92, mix(shd, lit0, .12), 0.);
    col = col * (1. - c.a * .9) + c.rgb * .9;
    c = cloud(q, 5.2, w * 6.4 + 31., .47 + .2 * q.y, lit, mix(shd, lit0, .22), 1.1);
    col = col * (1. - c.a * .9) + c.rgb * .9;
    float mn = fbm3(q * vec2(3.2, 7.5) + vec2(uT * .5, uT * .04)), veil = smoothstep(.36, .8, mn);
    col = mix(col, mistC + vec3(.3) * fl, veil * .34);
    // the rain itself: fine streaks, two depths
    float zoomIn = smoothstep(120., 500., px);
    float st = smoothstep(.70, .98, nz(vec2(qs.x * 150., qs.y * 5. + uT * 34.))) * .20 + smoothstep(.74, .98, nz(vec2(qs.x * 80. + 40., qs.y * 3. + uT * 23.))) * .16;
    col += vec3(.70, .74, .95) * st * zoomIn * (.85 + .8 * fl);
    r = rain(qs + 1., .12, .30, seed + 2., .004, px, hA, hB, .6);
    col = col * (1. - r.a) + r.rgb;
    float bank = smoothstep(-.16, -.62, q.y + .26 * (mn - .5));
    col = mix(col, mistC + vec3(.25) * fl, bank * .8);
    r = rain(qs, .21, .52, seed + 3., .03, px, mix(hA, vec3(1.), .12), mix(hB, vec3(1.), .12), .5);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    edgeC = mix(lit, vec3(1.), .4);
   } else if (vI.z < 3.5) {
    const vec3 top = vec3(.22, .40, .76), mid = vec3(.58, .72, .93), hor = vec3(1., .82, .60), hA = vec3(1., .34, .52), hB = vec3(1., .66, .26);
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    const vec2 sunP = vec2(-.085, -.2);
    col = mix(mix(hor, mid, smoothstep(-.36, .0, q.y)), top, smoothstep(.0, .62, q.y));
    // the sun, low, and its rays through the wet air
    vec2 sv = q - sunP; float sd = length(sv), an = atan(sv.y, sv.x);
    float rays = nz(vec2(an * 9. + uT * .04, 1.5)) * .6 + nz(vec2(an * 23. - uT * .06, 7.5)) * .4;
    float near = exp(-sd * 3.);
    col += vec3(1., .80, .52) * (near * .30 + exp(-sd * 9.) * .34) * (.6 + .9 * rays * smoothstep(.0, .22, sd));
    col = mix(col, vec3(1., .99, .93), smoothstep(.046 + aa, .046 - aa, sd));
    col += vec3(1., .9, .7) * exp(-max(sd - .046, 0.) * 40.) * .35;
    // the rainbow: one leg of it, rising out of the mist on the far side from the sun
    float rd = (length(q - vec2(.47, -.48)) - .56) / .058 + .5;
    if (rd > 0. && rd < 1.) {
      float hue = (1. - rd) * .8;
      vec3 rb = clamp(abs(mod(hue * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
      col += (rb - .28) * smoothstep(0., .22, rd) * smoothstep(1., .78, rd) * .5 * smoothstep(-.42, -.16, q.y) * smoothstep(.62, .3, q.y);
    }
    // far hills, pale in the haze
    float h1 = -.375 + .06 * fbm3(vec2(q.x * 2.6 + 4., 2.)), h2 = -.45 + .07 * fbm3(vec2(q.x * 3.4 + 9., 6.));
    col = mix(col, vec3(.56, .64, .68) + vec3(.3, .2, .06) * near, smoothstep(h1 + aa, h1 - aa, q.y) * .8);
    col = mix(col, mix(vec3(.30, .50, .40), vec3(.20, .36, .34), smoothstep(h2, h2 - .5, q.y)) + vec3(.34, .24, .06) * near, smoothstep(h2 + aa, h2 - aa, q.y) * .92);
    float sky = smoothstep(h1 - .01, h1 + .07, q.y);   // cloud keeps to the sky
    gTrail = 0.;
    vec4 r = rain(q + 7., .05, -.022, seed, .0, px, mix(hA, mid, .35), mix(hB, mid, .35), .34);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    // white cloud, gold where it faces the sun
    vec3 lit = mix(vec3(1., .95, .9), vec3(1., .84, .58), near), shd = mix(vec3(.60, .60, .78), vec3(.86, .62, .56), near);
    vec2 w = vec2(uT * .012, uT * .002);
    vec4 c = cloud(q, 10.5, w * 3. + 11., .56 + .06 * q.y, lit, shd, 0.);
    c *= sky; col = col * (1. - c.a * .9) + c.rgb * .9;
    r = rain(q + 3., .085, -.038, seed + 1., .0, px, hA, hB, .34);
    col = col * (1. - r.a) + r.rgb;
    c = cloud(q, 6.2, w * 4.4 + 53., .58 + .05 * q.y, lit, shd, 0.);
    c *= sky; col = col * (1. - c.a * .92) + c.rgb * .92;
    // the last of the storm, leaving toward its own bead
    float dk = dot(q, uSide);
    c = cloud(q, 5.2, -uSide * uT * .03 + 31., mix(.9, .30, smoothstep(.02, .6, dk)), mix(vec3(.62, .62, .76), lit, .25), vec3(.17, .18, .31), 1.1);
    c *= sky; col = col * (1. - c.a * .95) + c.rgb * .95;
    // mist lifting off the ground
    float mn = fbm3(q * vec2(3., 6.) + vec2(uT * .03, -uT * .085));
    vec3 mistC = mix(vec3(.90, .86, .95), vec3(1., .84, .66), near);
    col = mix(col, mistC, smoothstep(.46, .86, mn) * smoothstep(.2, -.4, q.y) * .42);
    r = rain(q + 1., .14, -.058, seed + 2., .004, px, hA, hB, .32);
    col = col * (1. - r.a) + r.rgb;
    col = mix(col, mistC, smoothstep(-.3, -.6, q.y + .3 * (mn - .5)) * .5 * smoothstep(-1., -.6, q.y));
    // drops still hanging in the air, catching the light
    float zoomIn = smoothstep(120., 500., px);
    if (zoomIn > 0.) {
      vec2 gu = q / .034 + vec2(0., uT * .09), gi = floor(gu);
      vec3 gr = hash3(gi + 91.);
      vec2 gf = fract(gu) - .5 - (gr.yz - .5) * .6;
      float tw = pow(max(0., sin(uT * (1.2 + 2.6 * gr.y) + gr.z * 40.)), 10.);
      col += vec3(1., .96, .86) * step(gr.x, .2) * tw * exp(-dot(gf, gf) * 420.) * zoomIn;
    }
    r = rain(q, .24, -.085, seed + 3., .03, px, mix(hA, vec3(1.), .12), mix(hB, vec3(1.), .12), .26);
    col = col * (1. - r.a * .8) + r.rgb * .8;
    edgeC = vec3(1., .96, .88);
   } else if (noon) {
    const float hor = HOR;
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float L = (YTOP + .05) * climb();
    q.y += L;                            // the eye goes up with the heart
    col = mix(vec3(.68, .86, .98), vec3(.12, .39, .86), smoothstep(hor, .78, q.y));
    // above the sky: the dark, its stars, and the moon waiting
    float space = smoothstep(.9, 2.5, q.y);
    if (space > 0.) {
      vec3 dark = vec3(.015, .02, .06) + vec3(.10, .05, .16) * smoothstep(.35, .8, fbm3(q * 1.3 + 4.)) * .5;
      col = mix(col, dark, space);
      vec2 su = q * 36., si = floor(su); vec3 sr = hash3(si + 3.);
      vec2 sf = fract(su) - .5 - (sr.yz - .5) * .7;
      col += vec3(1., .96, .9) * step(sr.x, .4) * exp(-dot(sf, sf) * mix(70., 300., sr.y)) * (.55 + .45 * sin(uT * (1. + 3. * sr.z) + sr.x * 50.)) * smoothstep(1.3, 2.6, q.y);
      // a deeper field of stars that passes more slowly, and now and then one that falls
      su = vec2(q.x, q.y - L * .45) * 64.; si = floor(su); sr = hash3(si + 11.);
      sf = fract(su) - .5 - (sr.yz - .5) * .7;
      col += vec3(.85, .9, 1.) * step(sr.x, .5) * exp(-dot(sf, sf) * 240.) * (.35 + .25 * sin(uT * (1. + 2. * sr.z) + sr.y * 50.)) * smoothstep(1.3, 2.6, q.y);
      float fsl = floor(uT / 4.7), ft = uT - fsl * 4.7;
      if (ft < 1.1) {
        vec3 fr = hash3(vec2(fsl, 3.));
        vec2 fa = vec2((fr.x - .3) * .7, .18 + fr.y * .3) + vec2(-.62, -.34) * ft * .8, fd = normalize(vec2(.62, .34));
        vec2 fq = vec2(q.x, q.y - L) - fa; float al2 = dot(fq, fd), pe = length(fq - fd * clamp(al2, 0., .16));
        col += vec3(1., .95, .85) * exp(-pe * 420.) * smoothstep(.16, 0., al2) * step(0., al2) * sin(ft / 1.1 * 3.1416) * .9 * space;
      }
      float big = smoothstep(23.4, 26.6, uS);
      vec2 ml = q - vec2(CB.x, YTOP + BIG * .55);
      float md = length(ml);
      col += mix(vec3(.75, .82, 1.), vec3(1., .80, .45), big) * (exp(-md * 3.2) * .30 + exp(-md * 9.) * .25);
      vec3 mc = vec3(.93, .93, .88) * (.80 + .22 * fbm3(ml * 9. + 2.)) * (1.05 - .5 * smoothstep(.0, .17, length(ml - vec2(-.05, .05))));
      mc *= 1. - .16 * smoothstep(.040, .026, length(ml - vec2(.06, -.04))) - .13 * smoothstep(.055, .038, length(ml - vec2(-.075, -.06))) - .11 * smoothstep(.028, .016, length(ml - vec2(.02, .085))) - .09 * smoothstep(.02, .01, length(ml - vec2(-.03, .03)));
      // where the heart touches it, the gold spreads
      float gs = smoothstep(0., .07, (uS - 22.4) * .13 - length(ml - vec2(0., -.165)));
      mc = mix(mc, vec3(1., .80, .36) * (.85 + .25 * fbm3(ml * 9. + 2.)), gs);
      col = mix(col, mc, smoothstep(.165 + aa, .165 - aa, md) * (1. - big));
    }
    vec4 f = vec4(0.), r = vec4(0.);
    float late = smoothstep(11., 15.5, uS);
    gTrail = 0.;
    if (q.y < 1.9) {
    // the sun, high
    const vec2 sunP = vec2(.085, .40);
    float sd = length(q - sunP);
    col += vec3(1., .95, .8) * (exp(-sd * 5.) * .30 + exp(-sd * 24.) * .6);
    col = mix(col, vec3(1.), smoothstep(.028 + aa, .028 - aa, sd));
    // a few small white clouds
    vec2 w = vec2(uT * .016, 0.);
    float sky = smoothstep(hor + .03, hor + .13, q.y) * (1. - smoothstep(1., 1.8, q.y));
    vec4 c = vec4(0.);
    if (sky > 0.) {
      c = cloud(q, 9., w * 3. + 5., .60, vec3(1.), vec3(.70, .78, .93), 0.);
      c *= sky; col = col * (1. - c.a) + c.rgb;
      c = cloud(q, 5.4, w * 5. + 40., .63, vec3(1.), vec3(.72, .80, .94), 0.);
      c *= sky; col = col * (1. - c.a) + c.rgb;
    }
    // far hills, then a line of trees
    float h1 = hor + .05 + .06 * fbm3(vec2(q.x * 2.2 + 1., 3.));
    col = mix(col, vec3(.46, .64, .74), smoothstep(h1 + aa, h1 - aa, q.y) * .88);
    float h2 = hor + .010 + .03 * fbm3(vec2(q.x * 5. + 7., 1.)) + .009 * nz(vec2(q.x * 70., 2.));
    col = mix(col, vec3(.20, .44, .32), smoothstep(h2 + aa, h2 - aa, q.y));
    // the field, running away to the horizon, the breeze moving over it
    if (q.y < hor + .01) {
      float dp = max(hor - q.y, 0.), z = 1. / (dp + .03);
      vec2 g = vec2(q.x * z, z);
      float pat = fbm3(g * vec2(.6, .25) + vec2(uT * .02, 0.));
      vec3 gc = mix(vec3(.52, .74, .36), vec3(.16, .46, .19), smoothstep(0., .5, dp));
      gc *= .80 + .38 * pat;
      gc += vec3(.06, .07, .02) * sin(g.x * 1.2 - uT * .6 + pat * 5.);
      // the stream the rain left, bright with the sky
      float xs = strX(dp), ws = strW(dp), across = (q.x - xs) / ws, soft = max(aa, .0015) / ws;
      float st = smoothstep(1. + soft, 1. - soft, abs(across));
      float front = pow(clamp((uS - 2.) / 8., 0., 1.), 1.6), wet = smoothstep(front, front - .02, dp) * step(.0001, front);
      float gold = clamp((uS - 10.6) * .3 - abs(dp - .37) * 1.3, 0., 1.);   // the chosen one gives its gold back to the water
      // before the water: a dry bed; after it: greener wherever it reaches
      gc = mix(gc * vec3(1.04, .94, .80), gc, wet * .0 + smoothstep(0., 3., uS - reach(dp) - max(abs(across) - 1., 0.) * ws * 10.));
      gc = mix(gc, vec3(.62, .57, .40) * (.8 + .3 * pat), st * (1. - wet) * .9);
      gc = mix(gc, gc * vec3(.86, 1.12, .84) + vec3(.02, .05, .0), exp(-max(abs(across) - 1., 0.) * ws * 26.) * .8 * wet);
      vec3 wc = mix(vec3(.72, .90, 1.), vec3(.20, .50, .88), smoothstep(0., .42, dp));
      float along = dp * 60. - uT * .9;
      wc *= .90 + .16 * fbm3(vec2(across * 1.6, along));                        // the water moving, slow and even
      wc = mix(wc, vec3(.10, .34, .46), smoothstep(.55, 1., abs(across)) * .5);   // deeper under the banks
      float gl = smoothstep(.60, .86, nz(vec2(across * 5. + 20., along * 2.4))) * smoothstep(.2, .7, nz(vec2(across * 2., along * .7 + 9.)));
      wc = mix(wc, wc * vec3(1.08, .98, .78) + vec3(.16, .10, .0), gold * .55);
      wc += mix(vec3(1., .98, .9), vec3(1., .80, .36), gold) * gl * (.55 + .5 * gold) * (1. - smoothstep(.5, 1., abs(across))) * smoothstep(60., 300., px);
      // small rose hearts riding the water down
      float fs = dp * 16. - uT * .32; vec3 fr = hash3(vec2(floor(fs), 5.));
      float fh = smoothstep(.07, -.07, hd(vec2((across - (fr.y - .5) * 1.0) / .40, -(fract(fs) - .5) * 2.6))) * step(fr.x, .65) * smoothstep(5., 14., px * ws);
      wc = mix(wc, vec3(1., .46, .62) + vec3(.3) * smoothstep(.2, -.5, across - (fr.y - .5)), fh * .92);
      gc = mix(gc, wc, st * wet);
      gc += vec3(1., .72, .82) * st * exp(-abs(dp - front) * 60.) * .7 * step(.0001, front) * step(front, .999);   // the head of the water, rose
      col = mix(col, gc, smoothstep(hor + .004, hor - .004, q.y));
    }
    // the flowers are hearts on stems, small far off, tall up close
    f = flower(q, 0., .034, seed, px, hor - .035, hor - .17, .55, .35);
    col = col * (1. - f.a) + f.rgb;
    f = flower(q, 3.3, .058, seed + 1., px, hor - .10, hor - .32, .5, .18);
    col = col * (1. - f.a) + f.rgb;
    }
    // petals the breeze has lifted, drifting across
    r = rain(q + vec2(-uT * .03, 7.), .052, .006, seed, .0, px, vec3(1., .46, .60), vec3(1., .78, .40), .2);
    r *= late; col = col * (1. - r.a * .9) + r.rgb * .9;
    if (q.y < 1.4) {
    f = flower(q, 6.1, .10, seed + 2., px, hor - .20, hor - .56, .5, .06);
    col = col * (1. - f.a) + f.rgb;
    f = bfly(q, .34, seed, px) * late * (1. - smoothstep(.8, 1.4, q.y));
    col = col * (1. - f.a) + f.rgb;
    }
    // motes of pollen in the sunlight
    if (q.y < 1.2) {
      vec2 mu = q / .06 + vec2(uT * .05, -uT * .03), mi = floor(mu); vec3 mr = hash3(mi + 19.);
      vec2 mf = fract(mu) - .5 - (mr.yz - .5) * .6 - .08 * vec2(sin(uT * .6 + mr.x * 30.), cos(uT * .5 + mr.y * 30.));
      col += vec3(1., .95, .7) * step(mr.x, .45) * exp(-dot(mf, mf) * 900.) * .7 * smoothstep(120., 400., px) * (.5 + .5 * sin(uT * (.8 + mr.z) + mr.x * 40.)) * (1. - smoothstep(.8, 1.2, q.y));
    }
    // المصطفى: of all the hearts in the field, the one that was chosen, standing where the spring bends
    f = chosen(q, px);
    col = col * (1. - f.a) + f.rgb;
    r = rain(q + vec2(-uT * .055, 2.), .095, .01, seed + 1., .004, px, vec3(1., .40, .56), vec3(1., .74, .34), .2);
    r *= late; col = col * (1. - r.a) + r.rgb;
    // the grass nearest the eye, leaning with the breeze
    if (q.y < -.38) {
      float bx = q.x * 85. + 2.2 * sin(uT * .9 + q.x * 7.) * (q.y + .62) * 5.;
      float bh = -.60 + .17 * nz(vec2(bx, 3.)) + .04 * nz(vec2(bx * .31, 8.));
      vec3 bc = mix(vec3(.10, .34, .13), vec3(.36, .64, .26), smoothstep(-.62, -.42, q.y)) * (.8 + .4 * nz(vec2(bx * 2., 5.)));
      col = mix(col, bc, smoothstep(bh + .012 + aa * 2., bh - .012, q.y));
    }
    if (q.y < .2) {
    f = flower(q, 9.7, .17, seed + 3., px, hor - .36, -2., .5, 0.);
    col = col * (1. - f.a) + f.rgb;
    }
    edgeC = vec3(.96, 1., .92);
   } else if (tide) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float hz = seaTop(q.x), dp = hz - q.y, mt = uW - 19., meet = smoothstep(0., 5., mt), up = q5((uW - 12.) / 10.), dawn = q5((uW - 26.5) / 9.);
    vec2 ml = q - MO; float md = length(ml), hf = 0.;
    const vec3 gold = vec3(1., .78, .40), rose = vec3(1., .42, .62);
    gTrail = 0.;
    if (dp < .02) {
      // the night sky
      col = mix(vec3(.040, .060, .20), vec3(.006, .010, .055), smoothstep(-.2, .7, q.y));
      col += vec3(.07, .05, .20) * smoothstep(.42, .85, fbm3(q * 1.6 + 4.)) * .35;
      // and together they bring the morning: gold and rose are the colours of the dawn
      if (dawn > 0.) {
        float hh = q.y + .105;
        vec3 dsk = mix(mix(vec3(1., .68, .44), vec3(.92, .44, .56), smoothstep(0., .30, hh)), vec3(.21, .22, .50), smoothstep(.18, .95, hh));
        col = mix(col, dsk, dawn);
      }
      float away = smoothstep(.10, .30, md) * (1. - dawn * .93);
      vec2 su = q * 36., si = floor(su); vec3 sr = hash3(si + 3.);
      vec2 sf = fract(su) - .5 - (sr.yz - .5) * .7;
      col += vec3(1., .96, .9) * step(sr.x, .4) * exp(-dot(sf, sf) * mix(70., 300., sr.y)) * (.55 + .45 * sin(uT * (1. + 3. * sr.z) + sr.x * 50.)) * away;
      su = q * 64. + 7.; si = floor(su); sr = hash3(si + 11.);
      sf = fract(su) - .5 - (sr.yz - .5) * .7;
      col += vec3(.85, .9, 1.) * step(sr.x, .5) * exp(-dot(sf, sf) * 240.) * (.35 + .25 * sin(uT * (1. + 2. * sr.z) + sr.y * 50.)) * away;
      float fsl = floor(uT / 5.3), ft = uT - fsl * 5.3;
      if (ft < 1.1) {
        vec3 fr = hash3(vec2(fsl, 3.));
        vec2 fa = vec2((fr.x - .3) * .6, .26 + fr.y * .2) + vec2(-.62, -.34) * ft * .5, fd = normalize(vec2(.62, .34));
        vec2 fq = q - fa; float al2 = dot(fq, fd), pe = length(fq - fd * clamp(al2, 0., .12));
        col += vec3(1., .95, .85) * exp(-pe * 420.) * smoothstep(.12, 0., al2) * step(0., al2) * sin(ft / 1.1 * 3.1416) * .9;
      }
      // the heart's light in the air, and, once they have met, the sea's light under it
      float an = atan(ml.y, ml.x), rays = .5 + .5 * sin(an * 9. + uT * .25) * sin(an * 5. - uT * .17);
      col += vec3(1., .70, .34) * (exp(-md * 4.2) * .15 + exp(-md * 11.) * .30 + rays * exp(-md * 6.) * .12 * smoothstep(.08, .2, md) * (1. + 1.5 * dawn)) * (1. + .35 * meet + .2 * dawn);
      col += vec3(1., .84, .60) * exp(-md * 2.6) * .12 * dawn;
      col += mix(vec3(.46, .13, .30), vec3(.55, .28, .16), exp(-abs(q.x) * 3.)) * meet * exp(-max(-dp, 0.) * 10.) * .42;
      col += vec3(1., .62, .76) * up * (1. - meet) * exp(-max(-dp, 0.) * 30.) * exp(-q.x * q.x * 30.) * .28;
      if (dawn > 0.) {
        // long thin clouds, lit from below
        float band = smoothstep(.0, .10, q.y + .08) * smoothstep(.75, .25, q.y) * smoothstep(.14, .30, md) * dawn;
        if (band > 0.) {
          vec4 c = cloud(q * vec2(.55, 1.9), 6.5, vec2(uT * .008, 0.) + 23., .60, vec3(1., .84, .70), vec3(.62, .34, .52), 0.);
          c *= band * .9; col = col * (1. - c.a) + c.rgb;
        }
      }
    }
    if (md < .2) {
      vec2 hl = ml;
      if (dp > 0.) hl.x += .003 * sin(q.y * 170. - uT * 3.) * smoothstep(0., .01, dp);   // what is under the water wavers
      vec4 mh = moonH(hl, px);
      col = col * (1. - mh.a) + mh.rgb; hf = mh.a;
    }
    if (dp < .02 && meet > 0.) {
      // small hearts let go by the lit sea, going up
      float lift = meet * smoothstep(.75, .05, -dp) * smoothstep(.0, .03, -dp);
      vec4 r = rain(q + 7., .05, -.016, seed, .0, px, mix(rose, vec3(.2, .1, .3), .3), mix(gold, vec3(.2, .1, .3), .3), .26);
      r *= lift; col = col * (1. - r.a * .85) + r.rgb * .85;
      r = rain(q + 3., .085, -.026, seed + 1., .0, px, rose, gold, .24);
      r *= lift; col = col * (1. - r.a) + r.rgb;
    }
    if (dp > -aa) {
      float z = 1. / (dp + .03), u = (q.x - MO.x) * z, lg = log(dp + .03);
      vec3 sc = mix(vec3(.05, .075, .19), vec3(.012, .022, .07), smoothstep(0., .5, dp));
      float rip = fbm3(vec2(u * 1.2, z * 1.6 - uT * .35));
      sc *= .78 + .5 * rip;
      sc += vec3(.10, .13, .26) * smoothstep(.62, .9, nz(vec2(u * 5., z * 9. - uT * .9))) * .45 * exp(-dp * 2.);
      // the light that goes out over the water from where they touch
      float rr = length(vec2(q.x - MO.x, dp * 1.5)), spread = max(mt, 0.) * .24;
      float lit = smoothstep(spread, spread - .3, rr) * step(0., mt);
      // his path of gold, unrolling from the far edge of the sea toward us
      float front = q5((uW - 2.5) / 5.5) * 1.7, pw = .012 + dp * (.20 + .16 * lit), ax = (q.x - MO.x) / pw;
      float pm = exp(-ax * ax * 1.2) * smoothstep(front, front - .14, dp);
      float gl = smoothstep(.45, .95, sin(lg * 105. + nz(vec2(u * 5. + 3., lg * 9. - uT * .25)) * 10. - uT * 1.7)) * smoothstep(.34, .66, nz(vec2(u * 9., lg * 15. + uT * .45)));
      sc += gold * pm * (gl * 1.25 * (.45 + .55 * exp(-dp * 2.2)) + exp(-ax * ax * 6.) * .20 + .06) * (1. + .3 * lit);
      sc += vec3(1., .9, .62) * exp(-abs(dp - front) * 34.) * exp(-ax * ax * 1.6) * .8 * step(front, 1.69) * step(.001, front);
      // the heart itself, mirrored and broken by the ripples
      vec2 rl = vec2(q.x - MO.x + .010 * sin(z * 3. - uT * 2.) * (.3 + dp * 4.), hz + dp - MO.y);
      float rf = smoothstep(.22 + dp * 3., -.22 - dp * 3., hd(rl / MSZ * 1.25)) * (.55 + .45 * sin(lg * 34. + uT * 2.6));
      sc += gold * rf * .55 * exp(-dp * 5.);
      // her waves: they wake near us and run out to the heart, one after another, small hearts riding them
      float edge = mix(.95, -.06, q5((uW - 7.) / 6.));
      float wm = smoothstep(edge, edge + .14, dp) * step(7., uW);
      float wA = q.x * 17. + lg * 4. + uT * .5, wB = q.x * 31. - lg * 2. - uT * .8;
      float s = lg * 2. + uT * .22 + .26 * (fbm3(vec2(q.x * 4.5, lg * 1.3 + uT * .06)) - .5) + .07 * sin(wA) + .04 * sin(wB);
      // how u and s change across the picture, to set each small heart upright on its wave
      float hzx = -7.6 * q.x * up * exp(-q.x * q.x * 19.), lx = hzx * z;
      vec4 jc = vec4(z - (q.x - MO.x) * z * lx, (q.x - MO.x) * z * z,
        2. * lx + .07 * cos(wA) * (17. + 4. * lx) + .04 * cos(wB) * (31. - 2. * lx), -z * (2. + .28 * cos(wA) - .08 * cos(wB)));
      if (wm > 0.) {
        float ci = floor(s + .5), sf = s - ci;
        float turn = step(.5, fract(ci * .5)) * lit;                       // after they meet, every second wave is gold
        vec3 wc = mix(rose, gold, turn);
        float brk = smoothstep(.22, .62, nz(vec2(q.x * 7. + ci * 3.1, uT * .16 + ci * 7.3)));
        float line = exp(-sf * sf * 190.) * (.25 + .95 * brk) + exp(-sf * sf * 16.) * .16;
        float tail = smoothstep(.46, 0., sf) * step(0., sf);
        sc += mix(wc, vec3(1., .92, .92), .35 * exp(-sf * sf * 700.) * brk) * (line * .85 + tail * tail * .20) * wm * (.8 + .35 * lit);
        sc *= 1. - .25 * smoothstep(.0, -.2, sf) * smoothstep(-.4, -.2, sf) * wm;   // the hollow before each crest
        float cu = u * 1.6 + ci * .37, hid = floor(cu), fx = cu - hid - .5;
        vec3 hr = hash3(vec2(hid, ci) + seed);
        float hs = .085 * mix(.7, 1.15, hr.z), hpx = px * hs * (dp + .03);
        if (hr.x < .62 && hpx > 2.2) {
          vec2 off = vec2(fx - (hr.y - .5) * .45, sf + hs * 1.1), ja = jc.xy * 1.6;
          float det = ja.x * jc.w - ja.y * jc.z; det = abs(det) < 1e-6 ? -1e-6 : det;
          vec2 hp = vec2(off.x * jc.w - ja.y * off.y, ja.x * off.y - off.x * jc.z) / det / (hs * (dp + .03));
          float tl = .28 * sin(uT * 1.3 + hr.y * 40.), ha = 1.5 / hpx;
          hp = vec2(cos(tl) * hp.x - sin(tl) * hp.y, sin(tl) * hp.x + cos(tl) * hp.y);
          float hh = hd(hp * 1.25), hfill = smoothstep(ha, -ha, hh) * smoothstep(2.2, 4.5, hpx);
          vec3 hc = mix(vec3(1., .46, .64), vec3(1., .80, .44), step(.5, hr.z) * lit);
          hc += vec3(.45) * smoothstep(.5, .0, length(hp - vec2(-.3, .35))) + vec3(.2, .08, .1) * hp.y;
          sc += wc * exp(-dot(hp, hp) * 1.4) * .22 * wm;
          sc = mix(sc, hc, hfill * wm);
        }
      }
      // where the water has climbed toward him its edge is bright
      sc += mix(vec3(1., .64, .78), vec3(1., .86, .66), meet) * exp(-dp * 70.) * up * exp(-q.x * q.x * 9.) * .7;
      // the meeting: gold and rose run together and the whole sea is alight
      if (mt > 0.) {
        sc = mix(sc, sc * 1.15 + mix(vec3(.22, .05, .16), vec3(.24, .12, .04), .5 + .5 * sin(lg * 5. - uT * .4)) * (.4 + rip), lit);
        vec2 ku = vec2(u * 8., lg * 11. + uT * .06), ki = floor(ku); vec3 kr = hash3(ki + 41.);
        vec2 kf = fract(ku) - .5 - (kr.yz - .5) * .6;
        sc += mix(gold, vec3(1., .6, .74), step(.5, kr.y)) * step(kr.x, .5) * exp(-dot(kf, kf) * 60.) * pow(max(0., sin(uT * (1.5 + 2.5 * kr.z) + kr.x * 40.)), 6.) * 1.3 * lit;
        sc += vec3(1., .88, .74) * exp(-pow((rr - spread) * 13., 2.)) * exp(-mt * .3) * .85;
        sc += vec3(1., .9, .7) * exp(-rr * rr * 260.) * exp(-mt * .5) * 1.2;
      }
      if (dawn > 0.) {
        vec3 dr = mix(vec3(.50, .24, .40), vec3(1., .66, .46), exp(-dp * 3.5) * (.55 + .45 * exp(-q.x * q.x * 6.)));
        sc = mix(sc, sc * .55 + dr * (.55 + .6 * rip), dawn * .8);
      }
      col = mix(col, sc, smoothstep(-aa, aa, dp) * (1. - .5 * hf * smoothstep(.05, .0, dp)));
    }
    if (meet > 0.) {
      vec4 r = rain(q + vec2(0., 1.), .15, -.036, seed + 2., .005, px, vec3(1., .46, .64), vec3(1., .80, .44), .2);
      r *= meet * smoothstep(-.9, -.1, -dp + .0) ; col = col * (1. - r.a) + r.rgb;
    }
    edgeC = vec3(1., .92, .88);
   } else if (sky6) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float th = uC.x, ecl = uC.y, dia = uC.z, tc = uC.w;
    const vec3 gold = vec3(1., .70, .22), rose = vec3(1., .36, .60);
    const vec2 CC = vec2(0., .02);
    // deep space: its dark, its dust, its band of far stars
    col = mix(vec3(.034, .020, .080), vec3(.005, .009, .040), smoothstep(-.6, .6, q.y));
    float n2 = fbm3(q * 3.1 - vec2(uT * .006, 5.));
    vec3 nb = textureLod(uNeb, q * vec2(1.2, .806) + .5 + vec2(uT * .0008, 0.), max(0., log2(941. / px))).rgb;
    col += max(nb - .012, 0.) * (.62 + .25 * n2);
    float bd = dot(q, vec2(.6, .8)) + .1;
    col += vec3(.11, .10, .18) * exp(-bd * bd * 12.) * (.35 + n2);
    float hush = 1. - .55 * exp(-dot(q - uSun.xy, q - uSun.xy) / (uSun.z * uSun.z) * .12) * (1. - ecl);   // his light hides the faint ones near him
    vec2 su = q * 34., si = floor(su); vec3 sr = hash3(si + 3.);
    vec2 sf = fract(su) - .5 - (sr.yz - .5) * .7;
    float tw = .55 + .45 * sin(uT * (1. + 3. * sr.z) + sr.x * 50.);
    col += mix(vec3(1., .86, .72), vec3(.78, .88, 1.), sr.z) * step(sr.x, .3) * (exp(-dot(sf, sf) * mix(70., 300., sr.y)) + .25 * step(sr.y, .12) * (exp(-abs(sf.x) * 60. - abs(sf.y) * 9.) + exp(-abs(sf.y) * 60. - abs(sf.x) * 9.))) * tw * hush * (1. + .5 * ecl);
    su = q * 62. + 7.; si = floor(su); sr = hash3(si + 11.);
    sf = fract(su) - .5 - (sr.yz - .5) * .7;
    col += vec3(.85, .9, 1.) * step(sr.x, .5) * exp(-dot(sf, sf) * 240.) * (.35 + .25 * sin(uT * (1. + 2. * sr.z) + sr.y * 50.)) * hush * (.8 + .5 * ecl);
    su = q * 120. + 3.; si = floor(su); sr = hash3(si + 23.);
    sf = fract(su) - .5 - (sr.yz - .5) * .7;
    col += vec3(.8, .85, 1.) * step(sr.x, .55) * exp(-dot(sf, sf) * 200.) * .22 * (.4 + exp(-bd * bd * 12.) * 1.6) * smoothstep(200., 600., px);
    // now and then a comet
    float fsl = floor(uT / 6.1), ft = uT - fsl * 6.1;
    if (ft < 1.6) {
      vec3 fr = hash3(vec2(fsl, 3.));
      vec2 fd = normalize(vec2(.7, .3 + .3 * fr.z)), fa = vec2((fr.x - .2) * .5, (fr.y - .5) * .8) - fd * ft * .32;
      vec2 fq = q - fa; float al2 = dot(fq, fd), pe = length(fq - fd * clamp(al2, 0., .2));
      col += mix(vec3(.75, .9, 1.), vec3(1., .95, .85), smoothstep(.1, 0., al2)) * (exp(-pe * 380.) * smoothstep(.2, 0., al2) * step(0., al2) + exp(-dot(fq, fq) * 30000.) * 1.5) * sin(ft / 1.6 * 3.1416) * .9;
    }
    // the heart they draw: his half gold, hers rose, light running along it
    vec2 hp = q / HSZ * 1.25;
    float hdist = hd(hp) * HSZ / 1.25, tp = atan(abs(hp.x), -(hp.y + .12));
    float drawn = smoothstep(th + .012, th - .05, tp) * step(.001, th);
    if (drawn > 0.) {
      vec3 tcx = mix(gold, rose, smoothstep(-.012, .012, q.x));
      float ad = abs(hdist), run = .72 + .28 * sin(tp * 13. - uT * 2.2);
      float pulse = 1. + .35 * ecl * (.5 + .5 * sin(uT * 1.9));
      col += (mix(tcx, vec3(1.), .22) * exp(-ad * ad * 110000.) * 1.2 * run + tcx * tcx * exp(-ad * 70.) * .46 * smoothstep(.09, .03, ad)) * drawn * pulse;
      vec2 ku = q * 85., ki = floor(ku); vec3 kr = hash3(ki + 61.);
      vec2 kf = fract(ku) - .5 - (kr.yz - .5) * .6;
      col += mix(tcx, vec3(1.), .5) * step(kr.x, .5) * exp(-dot(kf, kf) * 90.) * exp(-ad * 42.) * pow(max(0., sin(uT * (1.5 + 2.5 * kr.z) + kr.x * 40.)), 5.) * drawn;
    }
    float bt = tc - 5.2;      // where they first touch, a ring of light
    if (bt > 0. && bt < 5.) { float tl = length(q - vec2(0., -.206)); col += vec3(1., .84, .80) * (exp(-pow((tl - bt * .11) * 38., 2.)) * exp(-bt * 1.1) * .8 + exp(-tl * tl * 700.) * exp(-bt * 1.6) * 1.2); }
    // the worlds that gather round the two of them, each on its own path
    float app = smoothstep(16.5, 22., tc);
    vec4 front = vec4(0.);
    if (app > 0.) for (int i = 0; i < 3; i++) {
      vec3 pa = i == 0 ? vec3(.150, .052, .5) : i == 1 ? vec3(.245, .080, -.62) : vec3(.335, .118, .9);
      vec3 pb = i == 0 ? vec3(.34, 1., .019) : i == 1 ? vec3(.21, 3.3, .027) : vec3(.13, 5.1, .021);   // speed, where it starts, size
      float cs = cos(pa.z), sn = sin(pa.z); vec2 o = q - CC, e = vec2(cs * o.x + sn * o.y, -sn * o.x + cs * o.y);
      float k = length(e / pa.xy);
      col += vec3(.62, .66, 1.) * exp(-pow((k - 1.) * pa.y * 330., 2.)) * .20 * app * (1. - .7 * smoothstep(1.4, .9, length(o) / uSun.z));
      float ph = uT * pb.x + pb.y; vec2 pe = pa.xy * vec2(cos(ph), sin(ph)), pp = CC + vec2(cs * pe.x - sn * pe.y, sn * pe.x + cs * pe.y);
      float near = -sin(ph), pr = pb.z * (1. + .22 * near) * app;
      vec2 l = q - pp;
      if (length(l) < pr * 2.4) {
        vec3 L = normalize(vec3((uSun.xy - pp) * 4., mix(.5, .22, ecl)));
        vec4 w = orb(l, pr, float(i), L, px);
        if (i == 1) {   // this one wears a ring of its own
          vec2 rl = vec2(.94 * l.x + .34 * l.y, (-.34 * l.x + .94 * l.y) * 3.2) / pr; float rk = length(rl), ra = 1.3 / (px * pr);
          float ring = smoothstep(1.35 - ra, 1.35 + ra, rk) * smoothstep(2.15 + ra, 2.15 - ra, rk) * (.55 + .45 * sin(rk * 26.)) * .8;
          ring *= rl.y > 0. ? 1. - w.a : 1.;
          w = vec4(w.rgb * (1. - ring) + vec3(1., .86, .66) * ring * (.35 + .65 * (1. - ecl)), max(w.a, ring));
        }
        if (near > 0.) front = front * (1. - w.a) + w; else col = col * (1. - w.a) + w.rgb;
      }
    }
    // him: the sun, and the light round him that is seen best when she stands before him
    vec2 sl = q - uSun.xy; float sd = length(sl), rs = uSun.z, so = max(sd - rs, 0.) / rs, an = atan(sl.y, sl.x);
    vec2 dirv = sl / max(sd, 1e-4);
    float st1 = pow(nz(dirv * 2.6 + vec2(3., uT * .05)), 2.) * (.35 + .65 * nz(dirv * 7. - vec2(1., uT * .04))) + .5 * pow(nz(dirv * 15. + vec2(uT * .03, 8.)), 3.);
    vec3 corC = mix(vec3(1., .72, .32), vec3(1., .93, .84), ecl);
    col += corC * ((exp(-so * 2.4) * .50 + exp(-so * .75) * .14) * (1. - .82 * ecl) + exp(-so * mix(1.7, .95, ecl)) * st1 * mix(.8, .30, ecl));
    col += vec3(1., .5, .6) * exp(-so * 9.) * ecl * .5 * step(rs, sd);
    if (ecl > 0.) {
      const float CK = 2.651 * 1.03;   // how much wider the corona's picture is than the dark disc in its middle
      float ca = uT * .012, cc = cos(ca), cn = sin(ca); vec2 cuv = vec2(cc * sl.x - cn * sl.y, cn * sl.x + cc * sl.y) / (rs * CK) * .5 + .5;
      if (cuv.x > 0. && cuv.x < 1. && cuv.y > 0. && cuv.y < 1.) col += max(textureLod(uCor, cuv, max(0., log2(384. / (rs * CK * px)))).rgb - .025, 0.) * vec3(1., .95, .88) * ecl * ecl * 1.6;
    }
    float sm0 = smoothstep(rs + aa, rs - aa, sd);
    if (sm0 > 0.) {
      float limb = sqrt(max(0., 1. - sd * sd / (rs * rs)));
      vec2 suv = sl / rs; suv += (vec2(nz(suv * 5. + vec2(uT * .12, 0.)), nz(suv * 5. + vec2(9., -uT * .10))) - .5) * .014;   // the surface is never still
      vec3 sc = textureLod(uSunT, (suv * .488 + .5) * vec2(.5, 1.), max(0., log2(256. / (rs * px)))).rgb;
      sc = sc * (1.02 + .30 * limb) + vec3(1., .8, .4) * limb * limb * .08;
      col = mix(col, sc, sm0);
    }
    col += vec3(1., .96, .88) * exp(-pow((sd - rs) / (rs * .03), 2.)) * (.45 * ecl + .5 * dia) * (1. - .5 * sm0);
    // her: the moon, rose, lit by him, and dark when she stands in front
    vec2 mv = q - uMoon.xy; float rm = uMoon.z, mdn = length(mv) / rm;
    col += rose * exp(-max(mdn - 1., 0.) * 3.2) * .13 * (1. - ecl);
    if (mdn < 1.1) {
      float ma = 1.3 / (px * rm), m = smoothstep(1. + ma, 1. - ma, mdn);
      vec3 n = vec3(mv / rm, sqrt(max(0., 1. - mdn * mdn)));
      vec3 L = normalize(vec3((uSun.xy - uMoon.xy) * 8., mix(.6, -1., ecl)));
      float lit = clamp(dot(n, L), 0., 1.);
      vec3 mt = textureLod(uSunT, (mv / rm * .488 + .5) * vec2(.5, 1.) + vec2(.5, 0.), max(0., log2(256. / (rm * px)))).rgb * vec3(1.22, .84, 1.02);
      vec3 mc = mt * mix(.56 + .80 * lit, .09 + .10 * lit, ecl) * 1.12;
      mc += vec3(1., .45, .62) * pow(1. - n.z, 2.5) * .5 * ecl;
      col = mix(col, mc, m);
    }
    col = col * (1. - front.a) + front.rgb;
    // the jewel: one bead of his light past her edge, and the ring is whole
    if (dia > 0.) {
      vec2 bq = q - (uSun.xy + vec2(.7071) * rs * .985); float bl = length(bq);
      vec2 br = vec2(bq.x + bq.y, bq.x - bq.y) * .7071;
      float fl2 = exp(-bl * bl * 14000.) * 2.6 + exp(-bl * 46.) * .75 + (exp(-abs(br.x) * 1100. - abs(br.y) * 26.) + exp(-abs(br.y) * 1100. - abs(br.x) * 26.) + .6 * exp(-abs(bq.x) * 1300. - abs(bq.y) * 44.) + .6 * exp(-abs(bq.y) * 1300. - abs(bq.x) * 44.)) * (.85 + .15 * sin(uT * 3.1));
      col += vec3(1., .97, .92) * fl2 * dia;
    }
    edgeC = vec3(.92, .90, 1.);
   } else if (lake) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float tL = uLk.x, meet = uLk.y, full = uLk.z;
    float dp = LHZ - q.y, rp = .5;
    vec2 s = q;
    if (dp > 0.) {
      // the lake is a mirror that will not keep still: under the shore we look at the sky again, upside down and shaken
      float z = 1. / (dp + .035), amp = .002 + dp * .040;
      rp = nz(vec2(q.x * z * 1.1 + 3., z * 2.6 - uT * .40));
      float n2 = nz(vec2(q.x * z * 2.6, z * 7. + uT * .7));
      s = vec2(q.x + (rp - .5) * amp * .9 + (n2 - .5) * amp * .4, LHZ + max(.0004, dp * 1.03 + (n2 - .5) * amp * 2.2 + (rp - .5) * amp * 1.2));
    }
    float sy = s.y - LHZ;                                                         // how high above the far shore
    // the night, and the last of the day low in it: the picture is of dusk; here it is later, and darker
    vec3 dk = textureLod(uDusk, vec2(s.x / 1.1 + .5 + uT * .0005, sy / 1.15), max(0., log2(1015. / px))).rgb;
    col = dk * sqrt(dk) * vec3(.50, .52, .80) * mix(.95, .55, smoothstep(0., .45, sy)) + vec3(.006, .008, .026);
    float sf0 = smoothstep(.03, .30, sy) * (1. - .3 * full) * (dp > 0. ? .2 : 1.) * (1. - .6 * smoothstep(.08, .4, dk.g));
    vec2 su = s * 36., si = floor(su); vec3 sr = hash3(si + 3.);
    vec2 sf = fract(su) - .5 - (sr.yz - .5) * .7;
    col += vec3(1., .96, .9) * step(sr.x, .4) * exp(-dot(sf, sf) * mix(70., 300., sr.y)) * (.55 + .45 * sin(uT * (1. + 3. * sr.z) + sr.x * 50.)) * sf0;
    su = s * 64. + 7.; si = floor(su); sr = hash3(si + 11.);
    sf = fract(su) - .5 - (sr.yz - .5) * .7;
    col += vec3(.85, .9, 1.) * step(sr.x, .5) * exp(-dot(sf, sf) * 240.) * (.35 + .25 * sin(uT * (1. + 2. * sr.z) + sr.y * 50.)) * sf0;
    // the far shore: hills, then the trees at the water's edge
    float h1 = .012 + .085 * fbm3(vec2(s.x * 2.2 + 1., 3.)), h2 = .006 + .016 * fbm3(vec2(s.x * 6. + 7., 1.)) + .006 * nz(vec2(s.x * 80., 2.));
    col = mix(col, vec3(.030, .040, .095), smoothstep(h1 + aa, h1 - aa, sy));
    col = mix(col, vec3(.010, .013, .035), smoothstep(h2 + aa, h2 - aa, sy));
    vec3 lg = vec3(0.);
    {   // the people on the two shores: their lights come on from the middle outward
      float cu = s.x / .011, ci = floor(cu); vec3 hr = hash3(vec2(ci, 9.));
      float on = smoothstep(0., 1.2, tL - 10.8 - abs(s.x) * 7. - hr.y * 2.) * step(hr.x, .55);
      vec2 lf = vec2((fract(cu) - .5 - (hr.z - .5) * .5) * .011, sy - .004 - .006 * hr.y);
      lg += mix(mix(LG, LR, smoothstep(-.06, .06, s.x + (hr.y - .5) * .1)), vec3(1., .9, .7), .3) * exp(-dot(lf, lf) * 190000.) * on * (.7 + .3 * sin(uT * (2. + 3. * hr.z) + hr.x * 30.)) * 1.1;
    }
    // the heart they will make, and the quiet kept inside it
    float hdist = hd((s - LCN) / LHS * 1.25) * LHS / 1.25;
    float calm = 1. - .62 * full * smoothstep(.025, -.03, hdist);
    vec3 fg = vec3(0.);
    vec4 b = flock(vec2(s.x, sy), .030, .020, 1., .0046, .30, px, tL, fg);
    col = col * (1. - b.a * calm) + b.rgb * calm;
    b = flock(vec2(s.x + .017, sy), .058, .030, 2., .0085, .40, px, tL, fg);
    col = col * (1. - b.a * calm) + b.rgb * calm;
    lg += fg * calm;
    col += mix(LG, LR, smoothstep(-.012, .012, s.x - LCN.x)) * exp(-hdist * hdist * 26000.) * .16 * full;   // a thread of light from lantern to lantern
    // the two families' lanterns, each on its way to its place in the heart
    vec4 lay = vec4(0.);
    vec2 buv = (s - vec2(-.36, LHZ)) / vec2(.72, .48);
    if (buv.x > 0. && buv.x < 1. && buv.y < 1.) {
      // the script keeps two small maps of them: their light, and which one is nearest
      vec2 g2 = textureLod(uGl, buv, 0.).rg;
      lg += LG * g2.r + LR * g2.g;
      int bi = int(texelFetch(uIx, ivec2(buv * vec2(192., 128.)), 0).r * 255. + .5) - 1;
      if (bi >= 0) { vec4 L = uLan[bi]; lay = lamp(s - L.xy, L.z, bi < 17 ? LG : LR, px, .12 * sin(uT * .9 + float(bi) * 1.7), min(1., L.w), 0.); }
    }
    // the two
    {
      vec2 l = s - uPA.xy; float r2 = dot(l, l) / (uPA.z * uPA.z);
      if (r2 < 60.) {
        lg += LG * (exp(-r2 * .4) * .44 + exp(-sqrt(r2) * .8) * .15) * uPA.w;
        vec4 w = lamp(l, uPA.z, LG, px, .10 * sin(uT * .8) * (1. - meet), uPA.w, 1.);
        lay = lay + w * (1. - lay.a);
      }
      l = s - uPB.xy; r2 = dot(l, l) / (uPB.z * uPB.z);
      if (r2 < 60.) {
        lg += LR * (exp(-r2 * .4) * .44 + exp(-sqrt(r2) * .8) * .15) * uPB.w;
        vec4 w = lamp(l, uPB.z, LR, px, .10 * sin(uT * .8 + 2.) * (1. - meet), uPB.w, 1.);
        lay = lay + w * (1. - lay.a);
      }
    }
    col += lg + vec3(.22, .11, .07) * exp(-dot(s - LCN, s - LCN) * 14.) * .30 * full;
    col = col * (1. - lay.a) + lay.rgb;
    float tm = tL - 10.6;        // where the two first touch, a ring of light
    if (tm > 0. && tm < 5.) { float tl = length(s - (uPA.xy + uPB.xy) * .5); col += vec3(1., .86, .78) * (exp(-pow((tl - tm * .10) * 38., 2.)) * exp(-tm * 1.1) * .45 + exp(-tl * tl * 900.) * exp(-tm * 1.6) * .4); }
    if (meet > .02) {
      // they are tied: one thread from mouth to mouth, and one heart hanging from it, half gold and half rose
      vec2 a = uPA.xy - vec2(0., uPA.z * 1.04), e = uPB.xy - vec2(0., uPB.z * 1.04);
      float tx = clamp((s.x - a.x) / (e.x - a.x), 0., 1.), sag = .017 * meet;
      float yc = mix(a.y, e.y, tx) - sag * 4. * tx * (1. - tx), slope = sag * 4. * (1. - 2. * tx) / (e.x - a.x);
      float dth = abs(s.y - yc) / sqrt(1. + slope * slope), wd = max(.0008, .9 / px);
      col += mix(LG, LR, tx) * (smoothstep(wd, 0., dth) * .9 + exp(-dth * 600.) * .22) * step(a.x, s.x) * step(s.x, e.x) * meet;
      float csz = .0135 * meet, sw = .16 * sin(uT * 1.1);
      vec2 cl = s - vec2((a.x + e.x) * .5, (a.y + e.y) * .5 - sag - csz * .92);
      float bl = length(cl);
      cl = vec2(cos(sw) * cl.x - sin(sw) * cl.y, sin(sw) * cl.x + cos(sw) * cl.y);
      vec2 cp = cl / csz * 1.25; float cd = hd(cp) * csz / 1.25, cf = smoothstep(aa, -aa, cd), cr = bl / csz;
      vec3 cc = mix(vec3(1., .74, .30), vec3(1., .42, .60), smoothstep(-.07, .07, cp.x));
      cc = mix(cc * .8, cc, smoothstep(0., -.003, cd)) + vec3(1., .96, .9) * (.25 * clamp(cp.y * .5 + .35 - cp.x * .25, 0., 1.) + .5 * smoothstep(.36, .0, length(cp - vec2(-.42, .42))));
      if (cr < 6.) {
        col += vec3(1., .62, .46) * exp(-cr * cr * .5) * .32 * meet;
        col = mix(col, cc, cf);
      }
      // and when the heart round them is whole, that small heart shines like a star
      float fin = uLk.w;
      if (fin > 0.) col += vec3(1., .95, .86) * (exp(-bl * bl * 9000.) * 1.3 + exp(-bl * 60.) * .45 + (exp(-abs(cl.x) * 900. - abs(cl.y) * 30.) + exp(-abs(cl.y) * 900. - abs(cl.x) * 30.)) * (.8 + .2 * sin(uT * 3.1))) * fin;
    }
    if (dp > 0.) {
      float z = 1. / (dp + .035);
      vec3 deep = mix(vec3(.020, .032, .085), vec3(.006, .010, .035), smoothstep(0., .5, dp));
      float glint = smoothstep(.62, .92, nz(vec2(q.x * z * 3., z * 16. - uT * 1.2)));     // thin bright lines where the water tilts toward a light
      col = col * mix(.90, .64, smoothstep(0., .45, dp)) * (.80 + .40 * rp + .9 * glint) + deep * (.8 + .4 * rp);
    }
    col += vec3(.07, .08, .15) * exp(-abs(q.y - LHZ) * 42.) * .8;                  // mist where the water meets the shore
    edgeC = vec3(1., .90, .78);
   } else if (cloth) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float tC = uCl.x, full = uCl.y;
    const vec2 L2 = vec2(-.64, .77);                                              // the light comes in low from the upper left
    const vec2 SO = vec2(.0030, -.0036);                                          // so every shadow falls to the lower right
    vec2 qm = vec2(-q.x, q.y), Lm = vec2(-L2.x, L2.y);
    // light passing over the finished heart, and the shine of its beat
    float sw = (tC - 27.5) / 2.6, shn = full * (.9 * exp(-pow((q.x + q.y * .35 - mix(-.34, .34, sw)) / .07, 2.)) * step(0., sw) * step(sw, 1.) + .30 * uCl.z);
    col = linen(q, px, L2);
    // what lies on the cloth shades it
    float ca = aa / CL;
    vec2 g = (q - CO) / CL;
    float shd = cross1(g - SO / CL, L2, ca * 7. + .05, 0.).a;
    shd = max(shd, path1(q - SO * .7, uTh.x, TG, L2, aa * 4. + .0012, 0.).a);
    shd = max(shd, path1(qm + SO * vec2(.7, -.7), uTh.y, TR, Lm, aa * 4. + .0012, 0.).a);
    float cdT = uTh.z;
    float cdX = .011 * sin((q.y - DIPY) * 8.5) * smoothstep(0., .08, q.y - DIPY);     // the cord does not go straight: it wanders a little, as a path does
    if (cdT > DIPY) shd = max(shd, smoothstep(.0090, .0042, abs(q.x - cdX - SO.x)) * smoothstep(cdT, cdT - .006, q.y - SO.y) * smoothstep(DIPY - .006, DIPY, q.y - SO.y));
    col *= 1. - .52 * shd;
    // the two paths in
    vec4 w = path1(q, uTh.x, TG, L2, aa, shn * .4);
    col = mix(col, w.rgb, w.a);
    w = path1(qm, uTh.y, TR, Lm, aa, shn * .4);
    col = mix(col, w.rgb, w.a);
    // the heart
    w = cross1(g, L2, ca, shn);
    col = col * (1. - w.a) + w.rgb;
    // the cord: the two threads wound round each other, going on
    if (cdT > DIPY && abs(q.x - cdX) < .010 && q.y > DIPY - .006 && q.y < cdT + .004) {
      float n = (q.x - cdX) / .0061, ph = (q.y - DIPY) / .0108 + n * .62, s = fract(ph) * 2. - 1.;
      vec3 c = floss(clamp(n, -1., 1.), s * .55, mod(floor(ph), 2.) < .5 ? TG : TR, L2, shn * .4) * (.70 + .30 * sqrt(max(0., 1. - s * s)));
      col = mix(col, c, smoothstep(1. + aa / .0061, 1. - aa / .0061, abs(n)) * smoothstep(cdT, cdT - .005, q.y) * smoothstep(DIPY - .006, DIPY - .001, q.y));
    }
    // where the two first made one cross, a ring of light goes out over the cloth
    float tm = tC - uTh.w;
    if (tm > 0. && tm < 5.) { float tl = length(q - (CO + vec2(7.5 * CL, .5 * CL))); col += vec3(1., .88, .70) * (exp(-pow((tl - tm * .10) * 34., 2.)) * exp(-tm * 1.1) * .30 + exp(-tl * tl * 700.) * exp(-tm * 1.5) * .30); }
    // the two needles, their shadows, and the thread each one carries
    {
      vec2 dr = normalize(vec2(-.42 + .05 * sin(uT * 1.3), .91)), tp = q - uNA.xy;
      float lf = uNA.z;
      if (uNA.w > 0. && dot(tp, tp) < .03) {
        col *= 1. - .46 * uNA.w * needle(tp - SO * (1.6 + 7. * lf), dr, aa * 2. + .0010 + .0030 * lf).a;
        vec2 ey = uNA.xy + dr * .112 * .83;
        w = slack(q, uNA.xy, ey, -(.011 + .010 * lf) * (1. + .2 * sin(uT * 2.1)), TG, aa); w.a *= uNA.w;
        col = mix(col, w.rgb, w.a);
        w = needle(tp, dr, aa); w.a *= uNA.w;
        col = mix(col, w.rgb, w.a);
      }
      dr = normalize(vec2(.42 + .05 * sin(uT * 1.1 + 2.), .91)); tp = q - uNB.xy; lf = uNB.z;
      if (uNB.w > 0. && dot(tp, tp) < .03) {
        col *= 1. - .46 * uNB.w * needle(tp - SO * (1.6 + 7. * lf), dr, aa * 2. + .0010 + .0030 * lf).a;
        vec2 ey = uNB.xy + dr * .112 * .83;
        w = slack(q, uNB.xy, ey, (.011 + .010 * lf) * (1. + .2 * sin(uT * 1.9 + 1.)), TR, aa); w.a *= uNB.w;
        col = mix(col, w.rgb, w.a);
        w = needle(tp, dr, aa); w.a *= uNB.w;
        col = mix(col, w.rgb, w.a);
      }
    }
    // the light on the cloth: warm, never quite still, fuller at the middle
    float sun = sunOn(q, px);
    float lg = mix(.755, 1.11, sun) + .06 * full;
    lg *= 1. + .12 * clamp(dot(q - vec2(0., .04), L2) * 2.2, -1., 1.);                // it comes from one side
    col *= lg * mix(vec3(.93, .935, .985), vec3(1.07, .99, .87), sun) * (1.06 - .34 * smoothstep(.12, .95, length(q - vec2(0., .04))));   // cooler in the leaves' shade
    // the hoop that holds the cloth: a ring of pale wood, seen only from outside
    float hp = smoothstep(.868, .886, d);
    col *= 1. - .40 * smoothstep(.78, .872, d) * (1. - hp);                             // its shadow on the cloth
    if (hp > 0.) {
      float ang = atan(vQ.y, vQ.x);                                                    // the grain runs round the ring, as bent wood's does
      vec3 wood = textureLod(uWood, vec2(ang / 3.14159 * 4., .15 + (d - .868) * 2.6), max(0., log2(894. / px))).rgb;
      wood = wood * wood * vec3(.98, .92, .84) * (.62 + .60 * smoothstep(.886, .925, d) * smoothstep(.995, .94, d));
      wood *= .86 + .30 * dot(vQ / d, L2);
      col = mix(col, wood, hp);
    }
    edgeC = vec3(1., .93, .80);
   } else if (dress) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float tD = uDrC.w, zz = uDrC.z, pxd = px / zz, aaD = 1.2 / pxd;
    vec2 p = uDrC.xy + q * zz;
    float sw = uDrL.w, done = smoothstep(34., 36., tD);
    // the water: its top is never quite flat, and what lies under it sways as water makes things sway
    float wy = uDrW.x + .0050 * sin(p.x * 11. + uT * 1.5) + .0030 * sin(p.x * 23. - uT * 2.3);
    float under = smoothstep(aaD, -aaD, p.y - wy), dep = max(0., wy - p.y);
    // what comes down the dress after the letters: how much of it is there at this height, and the light that runs at its front
    float above = smoothstep(0., .014, p.y - uDrW.w), wet = above * exp(-max(0., p.y - uDrW.w) / .05) * step(-1., uDrW.w) * step(uDrW.w, 1.);
    vec2 p0 = p;
    p += under * min(1., dep / .04) * .0015 * vec2(sin(p.y * 26. + uT * 1.7), cos(p.x * 21. - uT * 1.3));
    col = roomC(p, pxd) * vec3(.90, .89, .88);
    // the dress darkens the floor under it, away from the window
    float fy = uDrM.x, shK = fy > -1. ? .22 + .78 * smoothstep(.39, -.49, fy) : 1.;       // little shadow under a bare form
    col *= 1. - shK * .40 * exp(-pow((p.x - .06) / .36, 2.) - pow((p.y + .478) / .036, 2.)) - shK * .16 * exp(-pow((p.x - .12) / .50, 2.) - pow((p.y + .47) / .11, 2.));
    // its skirt is never quite still
    float low = smoothstep(.10, -.46, p.y);
    vec2 pd = vec2(p.x + .0045 * (1. + 1.2 * under) * low * low * sin(uT * .7 + p.y * 5.), p.y);
    vec2 dv = vec2(pd.x / .784 + .5, pd.y / 1.168 + .5);
    float m = 0., lum = 0.;
    if (dv.x > 0. && dv.x < 1. && dv.y > 0. && dv.y < 1.) {
      float lodD = clamp(log2(1000. / pxd), 0., 4.), ux = clamp(dv.x, .003, .997) * .49;
      lum = textureLod(uDress, vec2(ux, .5 + .5 * dv.y), lodD).r;
      float wd = clamp(100. / pxd, .02, .5);                                       // its edge, drawn sharp however near we stand
      m = smoothstep(.5 - wd, .5 + wd, textureLod(uDress, vec2(ux + .51, .5 + .5 * dv.y), lodD).r) * smoothstep(GOLDTOP + .003 + aaD, GOLDTOP + .003 - aaD, pd.y);   // the dress ends at its collar: the neck above it is the form's
    }
    // until it is sewn the dress is not there, only the form
    float sband = 0.; vec2 cc = vec2(0.);
    if (fy > -1.) {
      // the dress, as far as it is sewn: in squares, row under row, the newest rows still plainly stitches
      const float CS = .0125;
      vec2 cg = pd / CS, ci = floor(cg); cc = fract(cg) - .5;
      float made = step(fy + .016 * hash1(ci.x * 17.3 + ci.y * 71.7 + 3.), (ci.y + .5) * CS);
      sband = smoothstep(.115, .012, pd.y - fy);
      m *= made;
    }
    // the form the dress is made on: linen over a body's shape, a wooden pole, a wooden foot; always there, behind the dress
    // (once the dress is whole only its neck is drawn: nothing of it should show in the gaps between sleeve and body)
    if (m < 1. && abs(p.x + .002) < .115 && p.y > (fy > -1. ? -.50 : GOLDTOP - .02) && p.y < .46) {
      vec2 fv = vec2(p.x / .784 + .5, p.y / 1.168 + .5);
      float lodF = clamp(log2(1000. / pxd), 0., 4.), fx = clamp(fv.x, .003, .997) * .49, wf = clamp(100. / pxd, .02, .5);
      float fm = smoothstep(.5 - wf, .5 + wf, textureLod(uDress, vec2(fx + .51, .5 * fv.y), lodF).r);
      if (fm > 0.) {
        float fl = textureLod(uDress, vec2(fx, .5 * fv.y), lodF).r;
        vec3 fc = p.y > -.004 ? vec3(1., .972, .925) * 1.10 * pow(fl, .80) : vec3(1.36, .90, .56) * 1.45 * fl;   // linen above, wood below
        col = mix(col, fc * mix(vec3(.94, .95, .98), vec3(1.04, 1., .94), smoothstep(.10, -.10, p.x)), fm);
      }
    }
    if (m > 0.) {
      float lk = lum / .88;
      vec3 dc = vec3(1., .972, .93) * .93 * pow(lk, 1.5);
      if (sband > 0.) {
        // cross-stitch, as on the linen: his gold on the left of the dress, her rose on the right; it settles into satin behind the needles
        const float TW = .15; float aaC = aaD / .0125;
        vec3 tn = pd.x < -.002 ? TG : TR;
        float d1 = abs(cc.x - cc.y) * .7071, d2 = abs(cc.x + cc.y) * .7071, inC = step(max(abs(cc.x), abs(cc.y)), .45);
        vec3 st = dc * (.80 + .10 * step(.5, fract((floor(pd.x / .0125) + floor(pd.y / .0125)) * .5)));
        st = mix(st, tn * (.50 + .50 * sqrt(max(0., 1. - pow(d2 / TW, 2.)))) * .86, smoothstep(TW + aaC, TW - aaC, d2) * inC);
        st = mix(st, tn * (.52 + .54 * sqrt(max(0., 1. - pow(d1 / TW, 2.)))), smoothstep(TW + aaC, TW - aaC, d1) * inC);
        dc = mix(dc, st * (.35 + .65 * lk), sband);
      }
      // in the water it turns to gold, from the heart outward
      float gr = uDrW.y;
      float gd = gr <= 0. ? 0. : smoothstep(gr, gr - .07, length((pd - vec2(-.002, .282)) * vec2(1., .80)) + .16 * (fbm3(pd * 6. + vec2(0., uT * .08)) - .5));
      gd *= smoothstep(GOLDTOP + .006, GOLDTOP - .006, pd.y);                      // the dress, not the form it stands on
      if (gd > 0.) {
        float fold = smoothstep(.70, 1.03, lk);
        vec3 gc = mix(vec3(.42, .23, .04), vec3(.90, .64, .20), fold) + vec3(1., .86, .50) * smoothstep(.95, 1.05, lk) * .30;
        gc *= .90 + .20 * fbm3(pd * vec2(26., 7.) + 3.);                             // gold satin is never one gold
        // gold dust on it, turning in the light
        vec2 gu = pd * 150., gi = floor(gu);
        float hh = hash1(gi.x * 37.7 + gi.y * 113.1 + 5.), tw = pow(.5 + .5 * sin(uT * (1.5 + 2.5 * hh) + hh * 60.), 6.);
        vec2 gf = fract(gu) - .5 - .5 * vec2(hash1(hh * 91. + 3.) - .5, hash1(hh * 57. + 7.) - .5);
        gc += vec3(1., .96, .78) * step(.70, hh) * tw * smoothstep(.20, .04, length(gf)) * .55 * smoothstep(.5, 1.6, pxd / 1000.);
        dc = mix(dc, gc, gd) + vec3(1., .90, .60) * gd * (1. - gd) * .7;          // where the gold is arriving, it is brightest
      }
      dc *= 1. + .030 * (nz(pd * vec2(1100., 300.)) - .5) * smoothstep(1.2, 3., pxd / 1000.);      // satin, seen near: the faintest grain
      dc *= mix(vec3(.93, .94, .98), vec3(1.05, 1.0, .93), smoothstep(.24, -.24, pd.x));           // the window is on the left
      float band = sw < 0. ? 0. : exp(-pow((pd.x + pd.y * .30 - mix(-.62, .62, sw)) / .10, 2.));   // the sun passing over
      dc += vec3(1., .93, .78) * band * .16;
      dc += vec3(1., .94, .72) * .16 * wet;
      float visT = smoothstep(1.8, 3.6, .0022 * pxd);
      // over the heart: M, a small heart, S
      const vec2 LC = vec2(-.002, .282); const float LH = .044;
      vec2 e = pd - LC;
      if (abs(e.x) < .080 && abs(e.y) < .036) {
        float aaL = aaD / LH, shL = band * .8 + .10 * done + 1.0 * uDrW.z;
        if (uDrL.x > 0. && e.x < -.020) {
          vec3 st = strokeM((e - vec2(-.041, 0.)) / LH);
          float on = smoothstep(uDrL.x * (st.z + .06) + aaL, uDrL.x * (st.z + .06) - aaL, st.y);
          dc *= 1. - .20 * smoothstep(.115, .05, abs(st.x - .022)) * on;
          dc = mix(dc, satin(st.x / .052, st.y * LH / .0022, DG, shL, visT) * (.25 + .75 * lk), smoothstep(.052 + aaL, .052 - aaL, abs(st.x)) * on);
        }
        if (uDrL.y > 0. && e.x > .020) {
          vec3 st = strokeS((e - vec2(.041, 0.)) / LH);
          float on = smoothstep(uDrL.y * (st.z + .06) + aaL, uDrL.y * (st.z + .06) - aaL, st.y);
          dc *= 1. - .20 * smoothstep(.115, .05, abs(st.x - .022)) * on;
          dc = mix(dc, satin(st.x / .052, st.y * LH / .0022, DR, shL, visT) * (.25 + .75 * lk), smoothstep(.052 + aaL, .052 - aaL, abs(st.x)) * on);
        }
        if (uDrL.z > 0. && abs(e.x) < .019) {
          // the small heart: his half and hers
          vec2 l = e / .0125; float aaH = aaD / .0125, fr = mix(-1.15, 1.15, uDrL.z);
          vec4 hc = embHeart(l, smoothstep(fr + aaH, fr - aaH, l.y), mix(DG, DR, smoothstep(-aaH, aaH, l.x)), .0125, pxd, shL, aaH);
          dc *= 1. - gSh;
          dc = dc * (1. - hc.a) + hc.rgb * (.25 + .75 * lk);
        }
      }
      // from the small heart, two strands of pearls, his and hers: as one down to the waist, then apart and round the skirt, across each other, and together again at the hem
      vec4 sv = vec4(0.);
      if (above > 0. && pd.y < .268 && pd.y > -.388 && abs(pd.x + .002) < .16) {
        const float SP = .0078, PR = .0027;
        float ty = pd.y, bi = floor(ty / SP), by = (fract(ty / SP) - .5) * SP, aaP = aaD / PR, thw = max(.0007, .6 / pxd);
        if (ty > .05) {
          float dx = pd.x + .002;
          sv = vec4(vec3(.93, .80, .74), 1.) * smoothstep(thw + aaD, thw - aaD, abs(dx)) * .8;
          vec4 pl = pearl(vec2(dx, by) / PR, mod(bi, 2.) < .5 ? vec3(1.) : mix(vec3(1.), DR, .5), aaP, wet);
          sv = sv * (1. - pl.a) + pl;
        } else {
          float e = (.05 - ty) / .435, ph = e * 6.2832, hwd = .070 + (.013 - ty) * .34, am = .64 * hwd, sn = sin(ph);
          float dxy = -.2176 * sn - am * cos(ph) * 14.444, sl = sqrt(1. + dxy * dxy);
          for (int k = 0; k < 2; k++) {
            float sg = k == 0 ? 1. : -1., dd = (pd.x + .002 - sg * am * sn) / sl;
            if (abs(dd) > PR * 1.6) continue;
            vec3 tnp = k == 0 ? vec3(1.) : mix(vec3(1.), DR, .5);
            vec4 ln = vec4(tnp * vec3(.93, .86, .80), 1.) * smoothstep(thw + aaD, thw - aaD, abs(dd)) * .8;
            // pearls a like distance apart however the strand lies: counted down it where it is steep, across where it is flat
            float al = abs(dxy) < 1. ? by * sl : (fract(pd.x / SP) - .5) * SP * sl / abs(dxy);
            vec4 pl = pearl(vec2(dd, al) / PR, tnp, aaP, wet);
            ln = ln * (1. - pl.a) + pl;
            sv = sv * (1. - ln.a) + ln;
          }
        }
      }
      // along them, hearts: a cord round each, a pearl in it; his ivory, hers rose, and where the strands meet, one of both
      vec4 hv = vec4(0.); float hole = 0., hsh = 0.;
      if (above > 0. && pd.y < .07) {
        vec2 gp = vec2(pd.x * 1000. + 392., 584. - pd.y * 1000.) / 49.;
        ivec2 b0 = ivec2(floor(gp - .5));
        for (int k = 0; k < 4; k++) {
          ivec2 ci = b0 + ivec2(k & 1, k >> 1);
          if (ci.x < 0 || ci.x > 15 || ci.y < 10 || ci.y > 23) continue;
          vec4 dn = texelFetch(uSt, ivec2(ci.x, 40 + ci.y), 0);
          int hf = int(dn.g * 255. + .5);
          if ((hf & 1) == 0) continue;
          vec4 sg = texelFetch(uSt, ivec2(ci.x, 16 + ci.y), 0);
          float rr = sg.b * .5;                                                    // its size, in squares
          vec2 lv = (gp - (vec2(ci) + sg.rg)) / rr;
          if (dot(lv, lv) > 1.9) continue;
          float an = (sg.a - .5) * 1.6, ca = cos(an), sa = sin(an);
          vec2 l = vec2(ca * lv.x - sa * lv.y, -sa * lv.x - ca * lv.y);              // it leans as the skirt falls: its top toward the waist
          float aaH = aaD / (rr * .049);
          vec3 tn = (hf & 4) != 0 ? mix(DG, DR, smoothstep(-aaH, aaH, l.x)) : (hf & 2) != 0 ? DR : DG;
          float shH = wet + band * .9 + done * (.06 + .50 * pow(.5 + .5 * sin(uT * 1.7 + dn.b * 40.), 8.));
          vec4 hc = lineHeart(l, tn, rr * .049, pxd, shH, aaH);
          hole = max(hole, gIn); hsh = max(hsh, gSh);
          hv = hv * (1. - hc.a) + hc;
        }
      }
      sv *= (1. - hole) * above; hv *= above;
      dc *= 1. - .16 * sv.a - hsh * above * (1. - hv.a);
      dc = dc * (1. - sv.a) + sv.rgb * (.30 + .70 * lk);
      dc = dc * (1. - hv.a) + hv.rgb * (.30 + .70 * lk);
      col = mix(col, dc, m);
    }
    // the two needles, their shadows on the dress, and the thread each one draws after it
    {
      const float NK = .30;                                                        // a needle here is a third the size of the cloth's
      vec2 P = p / NK; float aaN = aaD / NK;
      vec2 dr = normalize(vec2(-.42 + .05 * sin(uT * 1.3), .91)), tp = P - uDrA.xy / NK;
      float lf = uDrA.z; vec4 w;
      if (uDrA.w > 0. && dot(tp, tp) < .5) {
        col *= 1. - .40 * m * uDrA.w * needle(tp - vec2(.0030, -.0036) * (1.6 + 7. * lf), dr, aaN * 2. + .0010 + .0030 * lf).a;
        vec2 ey = uDrA.xy / NK + dr * .112 * .83;
        w = slack(P, uDrT.xy / NK, ey, -(.011 + .010 * lf) * (1. + .2 * sin(uT * 2.1)), TG, aaN); w.a *= uDrA.w;
        col = mix(col, w.rgb, w.a);
        w = needle(tp, dr, aaN); w.a *= uDrA.w;
        col = mix(col, w.rgb, w.a);
      }
      dr = normalize(vec2(.42 + .05 * sin(uT * 1.1 + 2.), .91)); tp = P - uDrB.xy / NK; lf = uDrB.z;
      if (uDrB.w > 0. && dot(tp, tp) < .5) {
        col *= 1. - .40 * m * uDrB.w * needle(tp - vec2(.0030, -.0036) * (1.6 + 7. * lf), dr, aaN * 2. + .0010 + .0030 * lf).a;
        vec2 ey = uDrB.xy / NK + dr * .112 * .83;
        w = slack(P, uDrT.zw / NK, ey, (.011 + .010 * lf) * (1. + .2 * sin(uT * 1.9 + 1.)), TR, aaN); w.a *= uDrB.w;
        col = mix(col, w.rgb, w.a);
        w = needle(tp, dr, aaN); w.a *= uDrB.w;
        col = mix(col, w.rgb, w.a);
      }
    }
    // the water over it all, clear
    if (under > 0.) {
      // light through water: a net of bright lines, drifting
      vec2 cq = p0 * 8. + vec2(uT * .22, uT * .15);
      float c1 = nz(cq + 1.6 * nz(cq * 1.3 + uT * .25)), c2 = nz(cq * 1.9 - vec2(uT * .2, 0.) + 1.2 * c1);
      float cau = pow(1. - abs(2. * c1 - 1.), 7.) + .6 * pow(1. - abs(2. * c2 - 1.), 7.);
      float shw = min(1., dep / .05);                                              // nothing of it right at the top
      vec3 wC = col * mix(vec3(1.), vec3(.925, .975, .99), shw) + vec3(.92, 1., 1.) * cau * .055 * shw;
      vec3 wc = wC;
      wc *= 1. - .22 * exp(-dep / .010);                                          // seen from the side, the top of the water is a dark line...
      col = mix(col, wc, under);
    }
    col += vec3(.92, .98, 1.) * .50 * exp(-pow((p0.y - wy) / max(.0030, 1.5 / pxd), 2.));   // ...with a bright one on it
    // the light of the window lies over everything, fuller when the work is done
    col += vec3(1., .90, .72) * (.05 + .05 * done) * smoothstep(.9, -.5, p.x + p.y * .2);
    col *= 1.04 - .22 * smoothstep(.5, 1.5, length((p - uDrC.xy) / zz));
    edgeC = vec3(1., .95, .88);
   } else if (vI.z < 10.5) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float zz = uKC.z, pxk = px / zz, aaK = 1.2 / pxk, whole = uKL.y;
    vec2 p = uKC.xy + q * zz;
    // the sky is a picture, and the wind carries it slowly; past its sides it comes again, turned round. The sun is high on the left, out of sight.
    vec2 su = vec2((p.x + uKW.x * .25) / 2.2645 + .41, (p.y + .47) / 1.52);
    su = clamp(vec2(abs(fract(su.x * .5) * 2. - 1.), su.y), vec2(.002), vec2(.998));
    col = kpTex(KSKY.xy + su * KSKY.zw, clamp(log2(516. / pxk), 0., 3.)).rgb;
    // the land is another: two green hills with a dip between them, and a far ridge, blue with distance, seen through the dip
    float lodH = clamp(log2(1136. / pxk), 0., 3.), wm = clamp(68. / pxk, .03, .40), nearM = 0.;
    vec2 hu = vec2(p.x / 1.02784 + .496575, (p.y + .67655) / .93296);
    hu = clamp(vec2(abs(fract(hu.x * .5) * 2. - 1.), abs(hu.y)), vec2(.002), vec2(.998));   // (under its foot the meadow comes again, turned over: only ever seen out of focus)
    vec3 hc = vec3(0.);
    if (hu.y < .37) {
      hc = kpTex(KHIL.xy + hu * KHIL.zw, lodH).rgb;
      col = mix(col, hc, smoothstep(.60 - wm, .60 + wm, kpTex(KLAND.xy + hu * KLAND.zw, max(0., lodH - 1.)).r));
      nearM = smoothstep(.60 - wm, .60 + wm, kpTex(KNEAR.xy + hu * KNEAR.zw, max(0., lodH - 1.)).r);
    }
    // the two strings: each from the hand that holds it, behind the hill, up to its kite
    {
      float la = length(uKA.xy - uKS.xy), lb = length(uKB.xy - uKS.zw);
      float sway = .008 * sin(uT * .9), own = .020 * (1. - uKL.x), ka = min(1., la * la / .16), kb = min(1., lb * lb / .16);
      // they weave round each other only where they run together: from the hands up to where they part
      vec2 ra = p - uKS.xy; float xa = clamp(dot(ra, uKA.xy - uKS.xy) / (la * la), 0., 1.);
      float tw = uKL.x * smoothstep(.040, .012, xa * uKL.w);
      vec4 w = kstring(p, uKS.zw, uKB.xy, (sway - own) * kb, tw, -1., vec3(.90, .20, .40), aaK);
      col = mix(col, w.rgb, w.a * uKB.w);
      w = kstring(p, uKS.xy, uKA.xy, (sway + own) * ka, tw, 1., vec3(.98, .72, .16), aaK);
      col = mix(col, w.rgb, w.a * uKA.w);
    }
    // the two tails, long ribbons that turn over and over in the wind: hers, then his over it
    vec2 gq = (p - vec2(-.42, -.52)) * vec2(48. / .84, 64. / 1.08);
    if (gq.x >= 0. && gq.x < 48. && gq.y >= 0. && gq.y < 64.) {
      vec4 cell = texelFetch(uSt, ivec2(16 + int(gq.x), int(gq.y)), 0) * 255.;
      float aaR = min(aaK, .010), thin = aaR / aaK;                                              // far off, a ribbon is thinner than can be drawn: it pales instead
      for (int k = 1; k >= 0; k--) {
        int lo = int((k == 0 ? cell.r : cell.b) + .5), hi = min(62, int((k == 0 ? cell.g : cell.a) + .5));
        if (lo > hi) continue;
        float best = 1e9, at = 0.;
        for (int i = lo; i <= hi; i++) {
          vec4 t0 = uKT[i], t1 = uKT[i + 1];
          vec2 a = k == 0 ? t0.xy : t0.zw, ab = (k == 0 ? t1.xy : t1.zw) - a, ap = p - a;
          float h = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-9), 0., 1.);
          vec2 dd = ap - ab * h; float d2 = dot(dd, dd);
          if (d2 < best) { best = d2; at = float(i) + h; }
        }
        float sN = pow(at / 63., 1.6), tw = cos(sN * 52. - uT * 3.0 + float(k) * 1.9);
        float hw = .0068 * (.42 + .58 * abs(tw)) * smoothstep(1., .93, sN) * (.5 + .5 * smoothstep(0., .02, sN));
        float dist = sqrt(best), show = (k == 0 ? uKA.w : uKB.w) * thin, cov = smoothstep(hw + aaR, hw - aaR, dist) * show;
        col *= 1. - .16 * smoothstep(hw + .006, hw, dist) * (1. - cov) * show;                     // it stands a little off the sky
        if (cov <= 0.) continue;
        vec3 tn = k == 0 ? vec3(1., .74, .15) : vec3(.96, .29, .50);
        float n = min(1., dist / max(hw, .0001));
        vec3 rc = tn * mix(.68, 1.03, smoothstep(-.25, .25, tw)) * (.84 + .16 * sqrt(1. - n * n));     // its face and its back
        rc += vec3(1., .96, .84) * (.16 * pow(abs(tw), 8.) + (uKL.z < 0. ? 0. : .55 * exp(-pow((sN - uKL.z) / .06, 2.))));
        col = mix(col, rc, cov);
      }
    }
    // the kites
    for (int k = 1; k >= 0; k--) {
      vec4 kk = k == 0 ? uKA : uKB;
      vec2 r = p - kk.xy;
      if (kk.w <= 0. || dot(r, r) > .0074) continue;
      float ca = cos(kk.z), sa = sin(kk.z);
      vec2 l = vec2(ca * r.x - sa * r.y, sa * r.x + ca * r.y) / KLEN;
      float lodK = clamp(log2(3204. / pxk), 0., 4.);
      vec4 kc = k == 0 ? kite(l, vec3(1., .80, .25), vec3(.99, .66, .13), vec3(.92, .20, .42), lodK, aaK / KLEN)
                       : kite(l, vec3(1., .50, .64), vec3(.92, .31, .50), vec3(1., .82, .28), lodK, aaK / KLEN);
      col = mix(col, kc.rgb, kc.a * kk.w);
    }
    // the near hills stand before all that flies; the wind goes through their grass in waves of light
    if (nearM > 0.) {
      float wv = nz(vec2(p.x * 4.5 + uKW.y * .45, p.y * 15. + uKW.y * 1.2 + 2.2 * nz(p * 6.)));
      col = mix(col, hc * (1. + .11 * (smoothstep(.40, .80, wv) - .35)), nearM);
    }
    // nearer grass, at our feet, out of focus
    float ny = -.640 + .010 * sin(p.x * 1.9 + .5) - .008 * cos(p.x * 4.3);
    float nm = smoothstep(aaK + .007, -aaK - .007, p.y - ny - .016 * (nz(vec2(p.x * 120. + 1.6 * sin(uT * 1.8 + p.x * 5.), 11.)) - .3) - .006 * nz(vec2(p.x * 420. + sin(uT * 2.6 + p.x * 14.), 5.)));
    if (nm > 0.) {
      float dp = max(0., ny - p.y);
      // the meadow's own colours, blurred
      vec3 g = kpTex(KHIL.xy + vec2(hu.x, min(hu.y, .20)) * KHIL.zw, min(lodH + 3.2, 4.5)).rgb * (.86 + .10 * nz(vec2(p.x * 3. + uKW.y * .4, dp * 9. - uKW.y)));
      g = mix(g, vec3(.50, .68, .22), .22 * exp(-dp / .020));
      col = mix(col, g * (1. - .22 * smoothstep(0., .5, dp)), nm);
    }
    // when the heart is whole the day is a little warmer
    col *= mix(vec3(1.), vec3(1.05, 1.01, .95), whole * .7);
    col *= 1.04 - .22 * smoothstep(.5, 1.5, length((p - uKC.xy) / zz));
    edgeC = vec3(.90, .96, 1.);
   } else if (vI.z < 11.5) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float zz = uGC.z, pxk = px / zz, aaG = 1.2 / pxk, t = uGC.w;
    vec2 p = uGC.xy + q * zz;
    float top = 2. * uGC.y + .8;                                         // the top of what is seen
    float rainy = gsm((t - 8.) / 4.) * (1. - gsm((t - 19.5) / 5.));     // how hard it rains
    float grey = gsm((t - 5.5) / 4.) * (1. - gsm((t - 19.) / 6.));      // how heavy the clouds are
    float lush = gsm((t - 13.) / 12.);                                   // how far the day has turned
    float beatG = (pow(max(0., sin(uT * 1.9)), 6.) + .6 * pow(max(0., sin(uT * 1.9 - .5)), 6.)) * gsm((t - 30.8) / 2.);
    // the place, in both its photographs; past their sides they go on mirrored, and above the meadow as the strip between the two trees, back and forth
    vec2 fu = vec2((p.x + FXS) / FW + .5, (p.y + .8) / 1.6);
    float lodG = clamp(log2(1070. / pxk), 0., 5.), lodD = max(lodG - .55, 0.);
    vec2 uv = vec2(gTri(fu.x), clamp(fu.y, .002, .9985)), us = vec2(.437 + .166 * gTri((fu.x - .437) / .166), uv.y);
    vec3 D = oTex(R_DES, uv, lodD).rgb, Gd = oTex(R_GAR, uv, lodG).rgb;
    float past = abs(fu.x - .5) - .5;
    if (past > 0.) D = mix(D, oTex(R_DES, vec2(fract(fu.x), uv.y), lodD).rgb, smoothstep(0., .14, past + (nz(p * vec2(9., 30.)) - .5) * .12));   // the sand's ripples run one way: past the sides the desert goes on unturned
    float side = smoothstep(0., .05, past) * smoothstep(.548, .574, fu.y);
    if (side > 0.) { D = mix(D, oTex(R_DES, us, lodD).rgb, side); Gd = mix(Gd, oTex(R_GAR, us, lodG).rgb, side); }
    if (fu.y > 1.) { float up = fu.y - 1.; D *= 1. - .10 * up; Gd *= 1. - .55 * up; }
    else if (fu.y < 0.) {                                             // under the photographs (seen only from outside the bead): the ground goes on, out of focus and darker
      vec2 ub = vec2(uv.x, min(.012 - fu.y * .8, .3)); float bl = min(lodG + 1.5 - 30. * fu.y, 5.), dk = 1. / (1. - 3. * fu.y);
      D = oTex(R_DES, ub, bl).rgb * dk; Gd = oTex(R_GAR, ub, bl).rgb * dk;
    }
    // the two trees: where the bare ones stand dark against the desert's sky, and where they will be in flower
    vec3 Gb = Gd; float bare = 0., crown = 0.;
    if (fu.y > .5561 && fu.y < .8072 && abs(fu.x - .5) < .478 && abs(fu.x - .5165) > .080) {
      vec4 mt = oTex(R_TRE, vec2(fu.x, (fu.y - .5561) / .2511), max(lodG - 1., 0.));
      if (mt.r + mt.g > .004) {
        bare = mt.r; crown = smoothstep(0., .25, mt.g);
        Gb = mix(Gd, oTex(R_GAR, us, lodG).rgb, mt.g);                  // the garden as it would be with no tree there
      }
    }
    // how far each place has turned: the sky with the hours, the far forest late, the ground as the green reaches it from the water
    float h = max(GH - p.y, .0015), lh = log(h), land = smoothstep(GH + .010, GH - .004, p.y);
    vec2 G = vec2(p.x, 1.) / h, wd = vec2(1.);
    float arr = 99., green = 0., gn = .5, n2 = .5;
    if (land > 0.) {
      wd = gWd(p); gn = nz(G * vec2(2.1, .95) + 40.); n2 = nz(G * vec2(3.1, 1.3) + 9.);
      arr = gArr(p, wd); green = gsm((t - arr - 2.4 * (gn - .5)) / 2.2);
    }
    float skyG = smoothstep(.09, .17, Gb.b - Gb.g);
    float forest = gsm((t - 18.5 - 30. * max(p.y - GH, 0.) - 1.5 * nz(p * vec2(40., 20.))) / 2.5);       // the forest climbs the far hills
    float m = mix(mix(forest, lush, skyG), green, land);
    // the sand: the rain speckles it dark, then soaks it; and the hollow in it, its far wall in shadow, its floor cracked
    vec3 sand = mix(D, vec3(.48, .77, .96), lush * smoothstep(.80, .90, D.g) * (1. - land) * (1. - skyG));   // where the forest will stand, the day's own sky until it does
    if (land > 0. && m < 1.) {
      float wet = smoothstep(0., .3, (t - 8.2) / 3.2 - .35 * n2 - .65 * nz(p * 90.)) * land;
      float inBed = smoothstep(.004, -.004, wd.x);
      if (inBed > 0.) {
        vec2 l = vec2(p.x, (p.y - GTIP.y) / GSQ) / GS;
        float ck = min(abs(nz(l * 9. + 5.) - .5), abs(nz(l * 9. + 31.) - .5));
        float wall = smoothstep(-.003, .004, dHeart(vec2(p.x, (p.y + .020 - GTIP.y) / GSQ) / GS) * GS * .8);
        vec3 bed = D * vec3(.80, .72, .64) * (.90 + .20 * nz(l * 5.)) * (1. - .42 * smoothstep(.028, 0., ck)) * (1. - .42 * wall) * (.86 + .14 * smoothstep(-.09, -.01, wd.x));
        sand = mix(sand, bed, inBed);
      }
      sand *= 1. - .09 * smoothstep(.010, -.006, wd.y) * smoothstep(GH - .004, GH - .035, p.y) + .10 * smoothstep(.012, .002, wd.x) * smoothstep(-.002, .003, wd.x);   // the dry bed of the stream; the hollow's lit lip
      sand = mix(sand, sand * vec3(.72, .64, .58), .62 * wet);
    }
    // the garden: the grass first, and a little after it the flowers open
    vec3 gar = Gb;
    if (land > 0. && green > 0. && green < 1.5) {
      float fl = smoothstep(.04, .20, max(Gb.r, Gb.b) - Gb.g * .92) * land;
      float open = gsm((t - arr - 1.0 - 1.8 * nz(p * vec2(70., 50.) + 3.)) / 1.3);
      if (open < 1.) gar = mix(gar, vec3(.26, .47, .11) * (.45 + 1.25 * dot(Gb, vec3(.3, .5, .2))), .85 * fl * (1. - open));
    }
    float kT = step(.5, fu.x), t0 = 20. + kT;                           // the gold tree flowers first, the rose a second after
    float bAll = gsm((t - t0 - 3.2) / 2.6);
    vec3 gc = mix(sand, gar * mix(vec3(1.), min(D / SKYD, 1.), bare * (1. - bAll)), m);
    // water: the pool fills from its middle; the stream comes down from the far edge and runs on from the point
    if (land > 0.) {
      float fill = gsm((t - 10.) / 4.2), dpn = max(wd.x, length((p - vec2(0., GTIP.y + .125)) * vec2(1., 1.5)) - fill * .30 * (.80 + .40 * nz(p * vec2(11., 17.) + 13.))), hA = (GH - GCL) * pow(clamp((t - 13.) / 4.5, 0., 1.), 2.), rw = 0., run = 0.;
      if (p.y < GTIP.y) run = smoothstep(.012, -.012, (GTIP.y - p.y) - (t - 15.5) * .2);
      else if (p.y > GCL) run = smoothstep(.015, -.015, h - hA);
      rw = run * smoothstep(aaG, -aaG, wd.y) * smoothstep(GH + .006, GH - .012, p.y);
      float pw = smoothstep(aaG, -aaG, dpn), water = max(pw, rw);
      float bank = max((1. - pw) * smoothstep(.014, 0., dpn) * step(.02, fill), rw > 0. ? 0. : run * smoothstep(.010 * (h + .3), 0., wd.y));
      gc *= 1. - .30 * bank;                                                                       // the wet edge of the water
      if (water > 0.) {
        float ins = pw > rw ? -dpn : -wd.y, dep = clamp(ins / (.13 * (h + .15)), 0., 1.), fz = smoothstep(0., .10, h);          // shallow at its edge
        vec2 wv = G * vec2(.55, .22);
        float flow = rw > pw ? uT * .11 : 0., lodW = clamp(log2(170. / (h * h * pxk)), 0., 4.5);
        vec3 wa = oTex(R_WAT, vec2(gTri(wv.x + uT * .010), gTri(wv.y + flow + uT * .008)), lodW).rgb;
        vec3 wb = oTex(R_WAT, vec2(gTri(wv.x * 1.37 - uT * .009 + .31), gTri(wv.y * 1.37 + flow * 1.3 - uT * .006 + .57)), lodW).rgb;
        float net = max(wa.g - .80, 0.) * max(wb.g - .80, 0.) * 60.;
        vec3 bot = min(wa, wb) * 1.10 + net;                                                       // clear to the bottom, the light of its ripples moving on the sand there
        vec3 wc = mix(bot * vec3(.80, .98, 1.), mix(bot * vec3(.30, .84, .92), vec3(.05, .46, .76), .30 + .25 * dep), .18 + .62 * dep);   // green-blue where it deepens
        wc = mix(wc, mix(vec3(.86, .93, .98), vec3(.46, .70, .96), lush) * (1. - .3 * grey), .10 + .16 * dep + .14 * smoothstep(.45, .70, gn));   // the sky in it
        wc += smoothstep(.86, .97, nz(vec2(p.x * 110. + uT * .7, p.y * 250. - uT * .5))) * .50 * fz * (.4 + .6 * dep);                         // glints
        wc += .22 * smoothstep(.005, 0., ins);                                                                                                // its bright edge
        if (rainy > 0.) {                                                                                                                     // rings where the hearts fall into it
          vec2 f, id, base; float sz; gSq(p, lh, 10., 2.3, f, id, base, sz);
          vec3 r = hash3(id + 3.); float ph = fract(uT * (.7 + .4 * r.y) + r.x * 9.);
          wc += .34 * rainy * (1. - ph) * smoothstep(.06, 0., abs(length(vec2(f.x - (r.z - .5) * .4, f.y * 2.2)) - ph * .42)) * step(r.x, .7);
        }
        wc += vec3(1., .94, .88) * .16 * beatG * pw * (.5 + .5 * smoothstep(.05, 0., abs(-wd.x - .11 * fract(uT * 1.9 / 6.2832 + .1))));    // whole, the heart of water beats with the great one
        gc = mix(gc, wc, water);
      }
    }
    // a rainbow, when the rain thins: behind the hills and the trees
    float rb = gsm((t - 23.5) / 4.) * skyG * (1. - land);
    if (rb > 0.) {
      float rr = (length(p - vec2(0., GH - .07)) - .52) / .034;
      if (abs(rr) < 1.) gc = mix(gc, .18 + .92 * clamp(abs(fract(vec3(0., .6667, .3333) + .36 - .36 * rr) * 6. - 3.) - 1., 0., 1.), .36 * rb * (1. - rr * rr * rr * rr) * smoothstep(GH, GH + .20, p.y));
    }
    // the two trees come into flower, in puffs, from the middle of each crown outward: his gold, hers rose
    if (crown > 0.) {
      vec2 cc = (p - vec2(kT > .5 ? .292 : -.282, .30)) / vec2(.20, .15);
      gc = mix(gc, Gd, crown * gsm((t - t0 - 1.7 * length(cc) - 2.2 * nz(p * 36. + kT * 7.)) / 1.2));
    }
    col = gc * mix(vec3(1.), vec3(.72, .76, .84), grey);
    { vec2 sp = p - vec2(uGL.x, min(1.03, top - .12)); float ds = dot(sp, sp);                      // the sun
      col += vec3(1., .94, .78) * (1.1 * exp(-ds / .0020) + .30 * exp(-ds / .022) + .07 * exp(-ds / .25)) * (1. - .92 * grey) * mix(1., .70, lush); }
    // the clouds: two, one from each side; they meet over the hollow, grow heavy, and later part and thin
    {
      float come = gsm((t - 1.5) / 6.5), part = gsm((t - 20.) / 7.), cy = top - .23;
      if (p.y > cy - .26) {
        vec4 c = gCloud(p, vec2(mix(1.10, .19, come) + (.17 + uGL.y) * part + .02 * sin(uT * .11), cy + .04 + .03 * part), mix(.74, .44, part), 1., grey, pxk);
        col = col * (1. - c.a) + c.rgb;
        c = gCloud(p, vec2(mix(-1.10, -.17, come) - (.13 + uGL.y) * part + .02 * sin(uT * .09 + 2.), cy - .01 * part), mix(.70, .38, part), 0., grey, pxk);
        col = col * (1. - c.a) + c.rgb;
      }
    }
    // what grows: flowers and grass in the ground's squares, the trees and bushes each in its own place, then the flowers nearest us
    float dim = 1. - .22 * grey;
    if (land > 0. && t > 14.) {
      vec4 c = vec4(0.);
      if (h < .62) { c = gPlants(p, lh, 6.4, 1.7, t, pxk, .34); col = col * (1. - c.a) + c.rgb * dim; }
      if (h > .10) { c = gPlants(p, lh, 3.3, 7.3, t, pxk, .40); col = col * (1. - c.a) + c.rgb * dim; }
    }
    if (p.y < .47 && p.y > -.82 && t > 14.) {
      int pn = 0; vec4 pa0 = vec4(0.), pa1 = vec4(0.), pa2 = vec4(0.), pa3 = vec4(0.); vec3 pb0 = vec3(0.), pb1 = vec3(0.), pb2 = vec3(0.), pb3 = vec3(0.);
      if (p.x < -0.0887) {
        if (p.x < -0.6823) {
          if (p.x < -1.0228) {
            if (p.x < -1.1557) {
              if (p.x < -1.4443) {
              } else {
                if (p.x < -1.3372) {
                  pn = 1; pa0 = vec4(-1.300, 0.040, 0.300, 1.); pb0 = vec3(23.0, 0.07, 1.);
                } else {
                  pn = 2; pa0 = vec4(-1.300, 0.040, 0.300, 1.); pb0 = vec3(23.0, 0.07, 1.); pa1 = vec4(-1.180, -0.360, 0.420, 1.); pb1 = vec3(22.5, 0.77, 2.);
                }
              }
            } else {
              if (p.x < -1.1037) {
                if (p.x < -1.1354) {
                  pn = 1; pa0 = vec4(-1.180, -0.360, 0.420, 1.); pb0 = vec3(22.5, 0.77, 2.);
                } else {
                  pn = 2; pa0 = vec4(-1.100, 0.090, 0.230, 1.); pb0 = vec3(22.5, 0.48, 3.); pa1 = vec4(-1.180, -0.360, 0.420, 1.); pb1 = vec3(22.5, 0.77, 2.);
                }
              } else {
                if (p.x < -1.0646) {
                  pn = 3; pa0 = vec4(-1.100, 0.090, 0.230, 1.); pb0 = vec3(22.5, 0.48, 3.); pa1 = vec4(-0.960, -0.120, 0.320, 0.); pb1 = vec3(21.0, 0.92, 0.); pa2 = vec4(-1.180, -0.360, 0.420, 1.); pb2 = vec3(22.5, 0.77, 2.);
                } else {
                  pn = 2; pa0 = vec4(-0.960, -0.120, 0.320, 0.); pb0 = vec3(21.0, 0.92, 0.); pa1 = vec4(-1.180, -0.360, 0.420, 1.); pb1 = vec3(22.5, 0.77, 2.);
                }
              }
            }
          } else {
            if (p.x < -0.8177) {
              if (p.x < -0.9221) {
                if (p.x < -0.9934) {
                  pn = 1; pa0 = vec4(-0.960, -0.120, 0.320, 0.); pb0 = vec3(21.0, 0.92, 0.);
                } else {
                  pn = 2; pa0 = vec4(-0.960, -0.120, 0.320, 0.); pb0 = vec3(21.0, 0.92, 0.); pa1 = vec4(-0.880, -0.620, 0.200, 0.); pb1 = vec3(22.0, 0.99, 5.);
                }
              } else {
                if (p.x < -0.8823) {
                  pn = 3; pa0 = vec4(-0.720, -0.020, 0.420, 0.); pb0 = vec3(20.0, 0.18, 1.); pa1 = vec4(-0.960, -0.120, 0.320, 0.); pb1 = vec3(21.0, 0.92, 0.); pa2 = vec4(-0.880, -0.620, 0.200, 0.); pb2 = vec3(22.0, 0.99, 5.);
                } else {
                  pn = 4; pa0 = vec4(-0.850, 0.095, 0.210, 0.); pb0 = vec3(22.0, 0.11, 3.); pa1 = vec4(-0.720, -0.020, 0.420, 0.); pb1 = vec3(20.0, 0.18, 1.); pa2 = vec4(-0.960, -0.120, 0.320, 0.); pb2 = vec3(21.0, 0.92, 0.); pa3 = vec4(-0.880, -0.620, 0.200, 0.); pb3 = vec3(22.0, 0.99, 5.);
                }
              }
            } else {
              if (p.x < -0.7666) {
                if (p.x < -0.8163) {
                  pn = 3; pa0 = vec4(-0.720, -0.020, 0.420, 0.); pb0 = vec3(20.0, 0.18, 1.); pa1 = vec4(-0.960, -0.120, 0.320, 0.); pb1 = vec3(21.0, 0.92, 0.); pa2 = vec4(-0.880, -0.620, 0.200, 0.); pb2 = vec3(22.0, 0.99, 5.);
                } else {
                  pn = 2; pa0 = vec4(-0.720, -0.020, 0.420, 0.); pb0 = vec3(20.0, 0.18, 1.); pa1 = vec4(-0.880, -0.620, 0.200, 0.); pb1 = vec3(22.0, 0.99, 5.);
                }
              } else {
                if (p.x < -0.7636) {
                  pn = 1; pa0 = vec4(-0.720, -0.020, 0.420, 0.); pb0 = vec3(20.0, 0.18, 1.);
                } else {
                  pn = 2; pa0 = vec4(-0.720, -0.020, 0.420, 0.); pb0 = vec3(20.0, 0.18, 1.); pa1 = vec4(-0.640, -0.420, 0.200, 0.); pb1 = vec3(21.0, 0.14, 4.);
                }
              }
            }
          }
        } else {
          if (p.x < -0.2908) {
            if (p.x < -0.4877) {
              if (p.x < -0.5164) {
                if (p.x < -0.5179) {
                  pn = 3; pa0 = vec4(-0.585, 0.060, 0.260, 0.); pb0 = vec3(21.5, 0.96, 2.); pa1 = vec4(-0.720, -0.020, 0.420, 0.); pb1 = vec3(20.0, 0.18, 1.); pa2 = vec4(-0.640, -0.420, 0.200, 0.); pb2 = vec3(21.0, 0.14, 4.);
                } else {
                  pn = 2; pa0 = vec4(-0.585, 0.060, 0.260, 0.); pb0 = vec3(21.5, 0.96, 2.); pa1 = vec4(-0.640, -0.420, 0.200, 0.); pb1 = vec3(21.0, 0.14, 4.);
                }
              } else {
                if (p.x < -0.5097) {
                  pn = 1; pa0 = vec4(-0.585, 0.060, 0.260, 0.); pb0 = vec3(21.5, 0.96, 2.);
                } else {
                  pn = 2; pa0 = vec4(-0.585, 0.060, 0.260, 0.); pb0 = vec3(21.5, 0.96, 2.); pa1 = vec4(-0.375, -0.200, 0.300, 1.); pb1 = vec3(17.6, 0.66, 0.);
                }
              }
            } else {
              if (p.x < -0.4392) {
                if (p.x < -0.4518) {
                  pn = 1; pa0 = vec4(-0.375, -0.200, 0.300, 1.); pb0 = vec3(17.6, 0.66, 0.);
                } else {
                  pn = 2; pa0 = vec4(-0.375, -0.200, 0.300, 1.); pb0 = vec3(17.6, 0.66, 0.); pa1 = vec4(-0.310, -0.770, 0.250, 0.); pb1 = vec3(21.0, 0.73, 5.);
                }
              } else {
                if (p.x < -0.3053) {
                  pn = 3; pa0 = vec4(-0.375, -0.200, 0.300, 1.); pb0 = vec3(17.6, 0.66, 0.); pa1 = vec4(-0.365, -0.470, 0.120, 1.); pb1 = vec3(20.0, 0.88, 4.); pa2 = vec4(-0.310, -0.770, 0.250, 0.); pb2 = vec3(21.0, 0.73, 5.);
                } else {
                  pn = 4; pa0 = vec4(-0.375, -0.200, 0.300, 1.); pb0 = vec3(17.6, 0.66, 0.); pa1 = vec4(-0.285, -0.262, 0.030, 0.); pb1 = vec3(24.5, 0.03, 6.); pa2 = vec4(-0.365, -0.470, 0.120, 1.); pb2 = vec3(20.0, 0.88, 4.); pa3 = vec4(-0.310, -0.770, 0.250, 0.); pb3 = vec3(21.0, 0.73, 5.);
                }
              }
            }
          } else {
            if (p.x < -0.1929) {
              if (p.x < -0.2413) {
                if (p.x < -0.2647) {
                  pn = 3; pa0 = vec4(-0.375, -0.200, 0.300, 1.); pb0 = vec3(17.6, 0.66, 0.); pa1 = vec4(-0.285, -0.262, 0.030, 0.); pb1 = vec3(24.5, 0.03, 6.); pa2 = vec4(-0.310, -0.770, 0.250, 0.); pb2 = vec3(21.0, 0.73, 5.);
                } else {
                  pn = 2; pa0 = vec4(-0.375, -0.200, 0.300, 1.); pb0 = vec3(17.6, 0.66, 0.); pa1 = vec4(-0.310, -0.770, 0.250, 0.); pb1 = vec3(21.0, 0.73, 5.);
                }
              } else {
                if (p.x < -0.2403) {
                  pn = 3; pa0 = vec4(-0.165, 0.030, 0.170, 0.); pb0 = vec3(21.8, 0.44, 0.); pa1 = vec4(-0.375, -0.200, 0.300, 1.); pb1 = vec3(17.6, 0.66, 0.); pa2 = vec4(-0.310, -0.770, 0.250, 0.); pb2 = vec3(21.0, 0.73, 5.);
                } else {
                  pn = 2; pa0 = vec4(-0.165, 0.030, 0.170, 0.); pb0 = vec3(21.8, 0.44, 0.); pa1 = vec4(-0.310, -0.770, 0.250, 0.); pb1 = vec3(21.0, 0.73, 5.);
                }
              }
            } else {
              if (p.x < -0.1471) {
                if (p.x < -0.1682) {
                  pn = 3; pa0 = vec4(-0.165, 0.030, 0.170, 0.); pb0 = vec3(21.8, 0.44, 0.); pa1 = vec4(-0.310, -0.770, 0.250, 0.); pb1 = vec3(21.0, 0.73, 5.); pa2 = vec4(-0.170, -0.775, 0.050, 0.); pb2 = vec3(25.0, 0.10, 7.);
                } else {
                  pn = 2; pa0 = vec4(-0.165, 0.030, 0.170, 0.); pb0 = vec3(21.8, 0.44, 0.); pa1 = vec4(-0.170, -0.775, 0.050, 0.); pb1 = vec3(25.0, 0.10, 7.);
                }
              } else {
                if (p.x < -0.1198) {
                  pn = 1; pa0 = vec4(-0.165, 0.030, 0.170, 0.); pb0 = vec3(21.8, 0.44, 0.);
                } else {
                  pn = 2; pa0 = vec4(-0.045, 0.104, 0.200, 0.); pb0 = vec3(23.5, 0.74, 2.); pa1 = vec4(-0.165, 0.030, 0.170, 0.); pb1 = vec3(21.8, 0.44, 0.);
                }
              }
            }
          }
        }
      } else {
        if (p.x < 0.5597) {
          if (p.x < 0.2423) {
            if (p.x < 0.1269) {
              if (p.x < 0.0298) {
                if (p.x < 0.0200) {
                  pn = 1; pa0 = vec4(-0.045, 0.104, 0.200, 0.); pb0 = vec3(23.5, 0.74, 2.);
                } else {
                  pn = 2; pa0 = vec4(0.040, 0.112, 0.130, 0.); pb0 = vec3(19.5, 0.00, 3.); pa1 = vec4(-0.045, 0.104, 0.200, 0.); pb1 = vec3(23.5, 0.74, 2.);
                }
              } else {
                if (p.x < 0.0600) {
                  pn = 1; pa0 = vec4(0.040, 0.112, 0.130, 0.); pb0 = vec3(19.5, 0.00, 3.);
                } else {
                }
              }
            } else {
              if (p.x < 0.1564) {
                if (p.x < 0.1278) {
                  pn = 1; pa0 = vec4(0.150, 0.106, 0.150, 1.); pb0 = vec3(21.5, 0.37, 3.);
                } else {
                  pn = 2; pa0 = vec4(0.150, 0.106, 0.150, 1.); pb0 = vec3(21.5, 0.37, 3.); pa1 = vec4(0.200, 0.040, 0.150, 0.); pb1 = vec3(20.5, 0.70, 1.);
                }
              } else {
                if (p.x < 0.1731) {
                  pn = 3; pa0 = vec4(0.150, 0.106, 0.150, 1.); pb0 = vec3(21.5, 0.37, 3.); pa1 = vec4(0.200, 0.040, 0.150, 0.); pb1 = vec3(20.5, 0.70, 1.); pa2 = vec4(0.250, -0.665, 0.165, 1.); pb2 = vec3(22.0, 0.36, 5.);
                } else {
                  pn = 2; pa0 = vec4(0.200, 0.040, 0.150, 0.); pb0 = vec3(20.5, 0.70, 1.); pa1 = vec4(0.250, -0.665, 0.165, 1.); pb1 = vec3(22.0, 0.36, 5.);
                }
              }
            }
          } else {
            if (p.x < 0.4277) {
              if (p.x < 0.2722) {
                if (p.x < 0.2603) {
                  pn = 3; pa0 = vec4(0.200, 0.040, 0.150, 0.); pb0 = vec3(20.5, 0.70, 1.); pa1 = vec4(0.335, -0.500, 0.150, 0.); pb1 = vec3(19.0, 0.25, 4.); pa2 = vec4(0.250, -0.665, 0.165, 1.); pb2 = vec3(22.0, 0.36, 5.);
                } else {
                  pn = 4; pa0 = vec4(0.200, 0.040, 0.150, 0.); pb0 = vec3(20.5, 0.70, 1.); pa1 = vec4(0.410, -0.170, 0.400, 1.); pb1 = vec3(19.6, 0.29, 2.); pa2 = vec4(0.335, -0.500, 0.150, 0.); pb2 = vec3(19.0, 0.25, 4.); pa3 = vec4(0.250, -0.665, 0.165, 1.); pb3 = vec3(22.0, 0.36, 5.);
                }
              } else {
                if (p.x < 0.3436) {
                  pn = 3; pa0 = vec4(0.410, -0.170, 0.400, 1.); pb0 = vec3(19.6, 0.29, 2.); pa1 = vec4(0.335, -0.500, 0.150, 0.); pb1 = vec3(19.0, 0.25, 4.); pa2 = vec4(0.250, -0.665, 0.165, 1.); pb2 = vec3(22.0, 0.36, 5.);
                } else {
                  pn = 2; pa0 = vec4(0.410, -0.170, 0.400, 1.); pb0 = vec3(19.6, 0.29, 2.); pa1 = vec4(0.335, -0.500, 0.150, 0.); pb1 = vec3(19.0, 0.25, 4.);
                }
              }
            } else {
              if (p.x < 0.5579) {
                if (p.x < 0.5384) {
                  pn = 1; pa0 = vec4(0.410, -0.170, 0.400, 1.); pb0 = vec3(19.6, 0.29, 2.);
                } else {
                  pn = 2; pa0 = vec4(0.700, 0.000, 0.360, 1.); pb0 = vec3(20.5, 0.81, 0.); pa1 = vec4(0.410, -0.170, 0.400, 1.); pb1 = vec3(19.6, 0.29, 2.);
                }
              } else {
                if (p.x < 0.5592) {
                  pn = 3; pa0 = vec4(0.700, 0.000, 0.360, 1.); pb0 = vec3(20.5, 0.81, 0.); pa1 = vec4(0.410, -0.170, 0.400, 1.); pb1 = vec3(19.6, 0.29, 2.); pa2 = vec4(0.660, -0.440, 0.180, 1.); pb2 = vec3(21.5, 0.51, 5.);
                } else {
                  pn = 4; pa0 = vec4(0.590, 0.075, 0.200, 0.); pb0 = vec3(21.5, 0.59, 3.); pa1 = vec4(0.700, 0.000, 0.360, 1.); pb1 = vec3(20.5, 0.81, 0.); pa2 = vec4(0.410, -0.170, 0.400, 1.); pb2 = vec3(19.6, 0.29, 2.); pa3 = vec4(0.660, -0.440, 0.180, 1.); pb3 = vec3(21.5, 0.51, 5.);
                }
              }
            }
          }
        } else {
          if (p.x < 1.0360) {
            if (p.x < 0.7640) {
              if (p.x < 0.7315) {
                if (p.x < 0.6208) {
                  pn = 3; pa0 = vec4(0.590, 0.075, 0.200, 0.); pb0 = vec3(21.5, 0.59, 3.); pa1 = vec4(0.700, 0.000, 0.360, 1.); pb1 = vec3(20.5, 0.81, 0.); pa2 = vec4(0.660, -0.440, 0.180, 1.); pb2 = vec3(21.5, 0.51, 5.);
                } else {
                  pn = 2; pa0 = vec4(0.700, 0.000, 0.360, 1.); pb0 = vec3(20.5, 0.81, 0.); pa1 = vec4(0.660, -0.440, 0.180, 1.); pb1 = vec3(21.5, 0.51, 5.);
                }
              } else {
                if (p.x < 0.7621) {
                  pn = 3; pa0 = vec4(0.840, 0.080, 0.290, 0.); pb0 = vec3(22.0, 0.22, 2.); pa1 = vec4(0.700, 0.000, 0.360, 1.); pb1 = vec3(20.5, 0.81, 0.); pa2 = vec4(0.660, -0.440, 0.180, 1.); pb2 = vec3(21.5, 0.51, 5.);
                } else {
                  pn = 2; pa0 = vec4(0.840, 0.080, 0.290, 0.); pb0 = vec3(22.0, 0.22, 2.); pa1 = vec4(0.700, 0.000, 0.360, 1.); pb1 = vec3(20.5, 0.81, 0.);
                }
              }
            } else {
              if (p.x < 0.8616) {
                if (p.x < 0.7676) {
                  pn = 3; pa0 = vec4(0.840, 0.080, 0.290, 0.); pb0 = vec3(22.0, 0.22, 2.); pa1 = vec4(0.700, 0.000, 0.360, 1.); pb1 = vec3(20.5, 0.81, 0.); pa2 = vec4(0.900, -0.600, 0.220, 1.); pb2 = vec3(22.0, 0.62, 4.);
                } else {
                  pn = 4; pa0 = vec4(0.840, 0.080, 0.290, 0.); pb0 = vec3(22.0, 0.22, 2.); pa1 = vec4(0.700, 0.000, 0.360, 1.); pb1 = vec3(20.5, 0.81, 0.); pa2 = vec4(0.960, -0.100, 0.400, 1.); pb2 = vec3(21.0, 0.55, 1.); pa3 = vec4(0.900, -0.600, 0.220, 1.); pb3 = vec3(22.0, 0.62, 4.);
                }
              } else {
                if (p.x < 0.9485) {
                  pn = 3; pa0 = vec4(0.840, 0.080, 0.290, 0.); pb0 = vec3(22.0, 0.22, 2.); pa1 = vec4(0.960, -0.100, 0.400, 1.); pb1 = vec3(21.0, 0.55, 1.); pa2 = vec4(0.900, -0.600, 0.220, 1.); pb2 = vec3(22.0, 0.62, 4.);
                } else {
                  pn = 2; pa0 = vec4(0.960, -0.100, 0.400, 1.); pb0 = vec3(21.0, 0.55, 1.); pa1 = vec4(0.900, -0.600, 0.220, 1.); pb1 = vec3(22.0, 0.62, 4.);
                }
              }
            }
          } else {
            if (p.x < 1.1538) {
              if (p.x < 1.0862) {
                if (p.x < 1.0474) {
                  pn = 1; pa0 = vec4(0.960, -0.100, 0.400, 1.); pb0 = vec3(21.0, 0.55, 1.);
                } else {
                  pn = 2; pa0 = vec4(0.960, -0.100, 0.400, 1.); pb0 = vec3(21.0, 0.55, 1.); pa1 = vec4(1.200, -0.340, 0.340, 0.); pb1 = vec3(22.5, 0.40, 0.);
                }
              } else {
                if (p.x < 1.1524) {
                  pn = 3; pa0 = vec4(1.120, 0.090, 0.220, 1.); pb0 = vec3(22.5, 0.85, 3.); pa1 = vec4(0.960, -0.100, 0.400, 1.); pb1 = vec3(21.0, 0.55, 1.); pa2 = vec4(1.200, -0.340, 0.340, 0.); pb2 = vec3(22.5, 0.40, 0.);
                } else {
                  pn = 2; pa0 = vec4(1.120, 0.090, 0.220, 1.); pb0 = vec3(22.5, 0.85, 3.); pa1 = vec4(1.200, -0.340, 0.340, 0.); pb1 = vec3(22.5, 0.40, 0.);
                }
              }
            } else {
              if (p.x < 1.3526) {
                if (p.x < 1.2227) {
                  pn = 1; pa0 = vec4(1.200, -0.340, 0.340, 0.); pb0 = vec3(22.5, 0.40, 0.);
                } else {
                  pn = 2; pa0 = vec4(1.320, 0.050, 0.260, 1.); pb0 = vec3(23.0, 0.33, 2.); pa1 = vec4(1.200, -0.340, 0.340, 0.); pb1 = vec3(22.5, 0.40, 0.);
                }
              } else {
                if (p.x < 1.4173) {
                  pn = 1; pa0 = vec4(1.320, 0.050, 0.260, 1.); pb0 = vec3(23.0, 0.33, 2.);
                } else {
                }
              }
            }
          }
        }
      }
      if (pn > 0) gPlant(col, p, t, pxk, dim, pa0, pb0);
      if (pn > 1) gPlant(col, p, t, pxk, dim, pa1, pb1);
      if (pn > 2) gPlant(col, p, t, pxk, dim, pa2, pb2);
      if (pn > 3) gPlant(col, p, t, pxk, dim, pa3, pb3);
    }
    // the rain: hearts of clear water, over the land and before our eyes
    if (rainy > 0. && p.y < top - .20) {
      float under = smoothstep(top - .20, top - .36, p.y) * smoothstep(.80, .50, abs(p.x));
      vec4 c = gRain(p + 3.3, .068, .70, 2., pxk, rainy) * under * smoothstep(-.42, -.28, p.y); col = col * (1. - c.a) + c.rgb;
      c = gRain(p + 7.7, .140, 1.10, 3., pxk, rainy) * under; col = col * (1. - c.a) + c.rgb;
    }
    // butterflies; and the two that find each other over the heart of water
    {
      float amt = gsm((t - 24.) / 7.) * smoothstep(.62, .40, p.y);
      if (amt > 0.) {
        vec4 c = gFlies(p, .25, 1., pxk, amt); col = col * (1. - c.a) + c.rgb;
      }
      // the ones that rise from the flowers and write the two letters in the sky: of all of them only the two nearest this place are drawn
      if (p.x > uGMB.x && p.x < uGMB.z && p.y > uGMB.y && p.y < uGMB.w) {
        float d1 = 9., d2 = 9.; int i1 = 0, i2 = 0;
        for (int k = 0; k < 28; k++) {
          vec2 r = p - uGM[k].xy; float dd = dot(r, r);
          if (dd < d1) { d2 = d1; i2 = i1; d1 = dd; i1 = k; } else if (dd < d2) { d2 = dd; i2 = k; }
        }
        if (d2 < .0012) gLetterFly(col, p, i2, pxk);
        if (d1 < .0012) gLetterFly(col, p, i1, pxk);
      }
      for (int k = 0; k < 2; k++) {
        vec4 b = uGB[k]; vec2 r = (p - b.xy) / .044;
        if (b.w <= 0. || dot(r, r) > 2.2) continue;
        float ca = cos(b.z), sa = sin(b.z);
        vec4 c = gWing(vec2(ca * r.x - sa * r.y, sa * r.x + ca * r.y), .22 + .78 * abs(sin(uT * 8. + float(k) * 1.7)), k == 0 ? vec3(1., .80, .22) : vec3(1., .50, .68), clamp(log2(150. / (.044 * pxk)), 0., 5.)) * b.w;
        col = col * (1. - c.a) + c.rgb;
      }
    }
    col *= 1.04 - .22 * smoothstep(.5, 1.5, length((p - uGC.xy) / zz));
    edgeC = vec3(.92, 1., .92);
   } else if (vI.z < 12.5) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float zz = uWC.z, pxk = px / zz, aaW = 1.2 / pxk, t = uWC.w;
    vec2 p = uWC.xy + q * zz;
    float whole = uWE.y, beatW = uWE.w;
    // the snow under the moon, from its photograph: drifts lit from one side and the grain of the crystals (the grain goes when the field is seen small); thin cloud passing over
    float lodG = log2(WTPU / pxk), lodP = max(0., log2(128. / (WPL.x * pxk)));
    vec2 tuv = WQG.xy + fract(vec2(.966 * p.x + .259 * p.y, .966 * p.y - .259 * p.x) / WTILE + .37) * WQG.zw;      // (laid a little turned, so its repeats do not run along the screen's edges)
    float gC = textureLod(uSn, tuv, 3.).r, gF = textureLod(uSn, tuv, clamp(lodG, 0., 3.)).r;
    float shade = clamp(.50 + 1.7 * (gC - .5) + .85 * (gF - gC) * smoothstep(4.5, 2.5, lodG) + .30 * (nz(p * 1.3 + 3.) - .5), 0., 1.);
    // their letters, written into the snow by a spark from each lamp: an M in his half of the heart, an S in hers. Each is a furrow: its far wall catches the moon
    float wl = 9.;
    if ((p.x < 0. ? uWL.x : uWL.y) > 0. && abs(abs(p.x) - WLB.x) < WLB.z && abs(p.y - WLB.y) < WLB.w) {
      int lw = p.x < 0. ? 0 : 1; float up = p.x < 0. ? uWL.x : uWL.y;
      wl = wLetter(p, lw, up);
      shade = clamp(shade + 1.05 * (smoothstep(.0105, .002, wLetter(p + WMOON * .006, lw, up)) - smoothstep(.0105, .002, wl)), 0., 1.);
    }
    col = mix(vec3(.066, .104, .235), vec3(.235, .325, .555), shade) * (.92 + .16 * nz(p * 1.1 + vec2(uT * .012, uT * .005)));
    // the firs' shade on it (none reaches the middle of the clearing)
    bool wood = length((p - vec2(0., -.03)) / vec2(.27, .30)) > 1.;
    if (wood) col *= 1. - .56 * max(wShades(p, .125, 71.), wShades(p, .205, 133.));
    // the light of the two lamps on the snow
    vec2 la = uWA.xy + .024 * vec2(cos(uWA.z), sin(uWA.z)) + .006 * vec2(sin(uWA.z), -cos(uWA.z)), lb = uWB.xy + .024 * vec2(cos(uWB.z), sin(uWB.z)) + .006 * vec2(sin(uWB.z), -cos(uWB.z));
    float da = dot(p - la, p - la), db = dot(p - lb, p - lb);
    vec3 lamp = WGOLD * uWA.w * (.72 * exp(-da / .0032) + .40 * exp(-da / .024) + .10 * exp(-da / .14)) + WROSE * uWB.w * (.72 * exp(-db / .0032) + .40 * exp(-db / .024) + .10 * exp(-db / .14));
    // and of the two sparks that write
    float ds1 = dot(p - uWS.xy, p - uWS.xy), ds2 = dot(p - uWS.zw, p - uWS.zw);
    lamp += (WGOLD * exp(-ds1 / .0011) + WROSE * exp(-ds2 / .0011)) * .60 * uWL.z;
    // footprints. The ways they came alone: plain dents, which the falling snow fills
    float dent = 0., eg = 0., er = 0., lg = 0., lr = 0., run = 0., relD = 0., rel = 0.;      // (rel: how the photographed prints darken and lighten the snow)
    if (uWE.x < 1. && p.y > WLY.x && p.y < WLY.y) {
      if (p.x < .05) { vec2 sw = wWay(p, 0); if (sw.y < 1.) { vec2 e = wPrint(sw, uWP.x, aaW, lodP); dent = e.x; relD = e.y; } }
      if (p.x > -.03 && dent <= 0. && relD == 0.) { vec2 sw = wWay(p, 1); if (sw.y < 1.) { vec2 e = wPrint(sw, uWP.y, aaW, lodP); dent = e.x; relD = e.y; } }
      dent *= 1. - uWE.x; relD *= 1. - uWE.x;
    }
    // the way they walk together, round the heart: his prints outside, hers inside, and these keep the warmth of the lamps
    if (uWP.z > 0. && abs(p.x) < WBOX.x && p.y > WBOX.y && p.y < WBOX.z) {
      vec2 hs = wHeart(p);
      if (hs.y < 1.) {
        float ax = smoothstep(.0008, .0055, abs(p.x));                                          // (no half prints where the two sides of the heart meet)
        vec2 e1 = wPrint(vec2(hs.x, hs.y - WOFF), uWP.z, aaW, lodP) * ax, e2 = wPrint(vec2(hs.x + .5 * WST, hs.y + WOFF), uWP.z + .5 * WST, aaW, lodP) * ax;
        eg = e1.x; er = e2.x; rel = e1.y + e2.y;
        float on = smoothstep(uWP.z - .02, uWP.z - .09, hs.x) * mix(smoothstep(0., .07, hs.x), 1., smoothstep(2. * WLH - .12, 2. * WLH - .02, uWP.z));   // (its first steps fade in until the heart is closed)
        lg = exp(-pow((hs.y - WOFF) / .0105, 2.)) * on; lr = exp(-pow((hs.y + WOFF) / .0105, 2.)) * on;
        if (uWE.z >= 0.) run = exp(-pow((hs.x - uWE.z) / .07, 2.)) * exp(-pow(hs.y / .030, 2.));
      }
    }
    // and from its point into its middle
    if (uWP.w > 0. && abs(p.x) < .05 && p.y > WTIP.y - .03 && p.y < WMID.y + .02) {
      vec2 sw = wLine(p, WGF, vec2(-WMID.x, WMID.y)); float len = length(vec2(-WMID.x, WMID.y) - WGF);
      if (abs(sw.y) < WBAND && sw.x > 0. && sw.x < len) { vec2 e = wPrint(sw, uWP.w * len, aaW, lodP); eg = max(eg, e.x); rel += e.y; lg = max(lg, .35 * exp(-pow(sw.y / .0105, 2.)) * smoothstep(uWP.w * len - .02, uWP.w * len - .07, sw.x) * smoothstep(.02, .07, sw.x)); }
      sw = wLine(p, WRF, WMID); len = length(WMID - WRF);
      if (abs(sw.y) < WBAND && sw.x > 0. && sw.x < len) { vec2 e = wPrint(sw + vec2(.5 * WST, 0.), uWP.w * len + .5 * WST, aaW, lodP); er = max(er, e.x); rel += e.y; lr = max(lr, .35 * exp(-pow(sw.y / .0105, 2.)) * smoothstep(uWP.w * len - .02, uWP.w * len - .07, sw.x) * smoothstep(.02, .07, sw.x)); }
    }
    float prints = max(dent, max(eg, er));
    col *= (1. - .30 * prints) * clamp(1. + 2.6 * (rel + relD), .30, 1.35);                    // a print is a small hollow, dark under the moon, its far wall lit
    col *= 1. - .36 * smoothstep(.0072, .0030, wl);                                            // and so is a furrow
    col = col * (1. - .55 * min(1., dot(lamp, vec3(.5)))) + (.35 + .65 * shade) * (1. - .45 * prints) * lamp * 1.15;        // lamplight on snow: warm, and the night's blue gone from it
    // the warmth they leave: a line of light along each track, an ember in each print
    {
      float warm = (.50 + .50 * whole) * (1. + .55 * beatW * whole);
      col += WGOLD * (lg * .26 + eg * .70) * warm + WROSE * (lr * .30 + er * .78) * warm + vec3(1., .90, .74) * run * .55;
      if (wl < .09) col += (p.x < 0. ? WGOLD : WROSE * 1.12) * (.50 * exp(-pow(wl / .0046, 2.)) + .13 * exp(-wl / .022) * smoothstep(.070, .030, wl)) * uWL.w * (1. + .55 * beatW * whole);   // the letters keep the sparks' warmth
      // whole, the heart's own ground glows, and beats with the great one
      if (whole > 0.) {
        vec2 hq = vec2(abs(p.x), p.y);
        float dn = length(hq - WC1) - WR1, df = length(vec2(-hq.x, hq.y) - WC1) - WR1, hm = clamp(.5 + .5 * (df - dn) / .12, 0., 1.);
        float din = min(mix(df, dn, hm) - .12 * hm * (1. - hm), hq.y < WJY ? length(hq - WC2) - WR2 : 9.);   // (the two lobes run into each other smoothly: no crease down the middle)
        col += vec3(1., .58, .42) * (.050 + .050 * beatW) * whole * smoothstep(.01, -.10, din) * (.6 + .8 * shade);
      }
    }
    // the snow's glitter, brightest in the lamplight
    {
      vec2 g = p * 230.; vec3 r = hash3(floor(g) + 9.);
      if (r.x > .955) col += (vec3(.60, .72, 1.) * .50 + lamp * 1.5) * pow(max(0., sin(uT * (1.2 + 2.4 * r.y) + r.z * 40.)), 10.) * smoothstep(.34, .06, length(fract(g) - .5 - (r.yz - .5) * .5)) * smoothstep(1.1, 2.4, pxk / 230.);
    }
    // the two
    wWalker(col, p, uWA, WGOLD, aaW);
    wWalker(col, p, uWB, WROSE, aaW);
    // the sparks themselves
    col += (mix(WGOLD, vec3(1.), .6) * (1.7 * exp(-ds1 / .000010) + .45 * exp(-ds1 / .00012)) + mix(WROSE, vec3(1.), .6) * (1.7 * exp(-ds2 / .000010) + .45 * exp(-ds2 / .00012))) * uWL.z;
    // the firs: the smaller ones, then the larger
    if (wood) for (int k = 0; k < 2; k++) {
      float cell = k == 0 ? .125 : .205;
      vec4 tr = wTreeAt(floor(p / cell), cell, k == 0 ? 71. : 133.);
      if (tr.z > 0.) {
        vec2 tq = (p - tr.xy) / tr.z;
        col *= 1. - .30 * smoothstep(1.30, .75, length(tq + vec2(.10, -.13)));                  // the dark under its boughs
        vec4 c = wTree(tq, tr.w, log2(160. / (tr.z * pxk))); col = col * (1. - c.a) + c.rgb * (1. + 2.2 * lamp);
      }
    }
    // snow falling, between us and the ground: three depths of it, and nearest of all a few real crystals
    {
      float fall = 1. - .40 * whole;
      vec3 fc = vec3(.62, .72, .95) * .55 + lamp * 1.3;
      col += fc * wFlakes(p, .050, .030, 1., pxk) * .55 * fall;
      col += fc * wFlakes(p, .092, .060, 2., pxk) * .42 * fall;
      col += (vec3(.62, .72, .95) * .40 + lamp * .5) * wFlakes(p, .185, .115, 3., pxk) * .22 * fall;
      col += (vec3(.70, .80, 1.) * .50 + lamp * .5) * wCrystals(p, pxk) * .62 * fall;
    }
    col *= 1.04 - .22 * smoothstep(.5, 1.5, length((p - uWC.xy) / zz));
    edgeC = vec3(.82, .90, 1.);
   } else if (vI.z < 13.5) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float zz = uQC.z, pxk = px / zz, aaQ = 1.2 / pxk;
    vec2 p = uQC.xy + q * zz;
    float whole = uQS.z, beatQ = uQS.w;
    // the lamp, which wavers a little; and, once the heart is whole, the heart's own light on everything under it
    float flick = 1. + .030 * sin(uT * 7.1) + .022 * sin(uT * 11.7 + 1.);
    vec3 glowH = mix(WGOLD, WROSE, .5 + .5 * clamp(p.x * 5., -1., 1.) * -1.) * whole * (.16 + .10 * beatQ);
    vec3 lit = (vec3(1., .86, .66) * flick + glowH) / vec3(1., .86, .66);                  // (the photographs carry the lamp's colour already)
    col = qRoom(p, pxk) * flick * (1. + .5 * whole * exp(-dot(p - vec2(0., .2), p - vec2(0., .2)) / .5));
    // the tray's shade on the blanket
    { vec2 sp = (p - QTC - vec2(.026, -.036)) / (QTR * vec2(1.05, 1.22)); col *= 1. - .66 * smoothstep(1.16, .78, length(sp)); }
    // the tray, from its photograph: the mugs' shade on it, and the light of the heart in it
    {
      vec2 uv = (p - QTM.xy) / QTM.zw;
      if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
        vec4 c = textureLod(uSn, QQT.xy + uv * QQT.zw, clamp(log2(QQT.z * QSZ.x / QTM.z / pxk), 0., 4.));
        for (int k = 0; k < 2; k++) { vec2 cs = (p - (k == 0 ? QGB : QPB) - vec2(.040, -.004)) / vec2(.098, .028); c.rgb *= 1. - .55 * smoothstep(1.15, .35, length(cs)); }
        c.rgb = c.rgb * lit + (p.x < 0. ? WROSE : WGOLD) * whole * (.035 + .03 * beatQ) * smoothstep(1., .2, length((p - QTC) / QTR)) * c.a;
        col = col * (1. - c.a) + c.rgb;
      }
    }
    // the two mugs, his on the left and hers on the right
    qMug(col, p, QQG, QGM, QGI, uQF.x, lit, pxk, aaQ);
    qMug(col, p, QQP, QPM, QPI, uQF.y, lit, pxk, aaQ);
    // the jug, and what it pours
    qPot(col, p, lit, pxk);
    if (uQP.w > 0. && p.y < uQP.y + .01 && p.y > uQP.z - .01) {
      float cxs = uQP.x < 0. ? -QCX : QCX, e = clamp((uQP.y - p.y) / max(.001, uQP.y - QY0 + .03), 0., 1.);
      float xs = uQP.x + (cxs - uQP.x) * sqrt(e), dd = abs(p.x - xs) - (.0042 + .0012 * sin(p.y * 70. + uT * 12.));
      vec4 mo = uQP.x < 0. ? QGI : QPI;
      float m = smoothstep(aaQ, -aaQ, dd) * smoothstep(uQP.y + .004, uQP.y - .004, p.y) * smoothstep(uQP.z - .004, uQP.z + .004, p.y) * uQP.w * max(step(mo.y, p.y), step(length((p - mo.xy) / mo.zw), 1.));
      col = mix(col, (vec3(.25, .11, .05) + vec3(1., .80, .58) * .42 * smoothstep(.0012, -.0022, p.x - xs)) * lit, m);
    }
    // the steam of the two: his crosses to the heart's right side, hers to its left
    {
      float sA = qStream(p, uQS.x, uQS.y, uQF.z, 1.3, pxk), sB = qStream(vec2(-p.x, p.y), uQS.x, uQS.y, uQF.w, 4.9, pxk);
      float warm = 1. + .45 * whole * (1. + .6 * beatQ);
      col += (mix(vec3(1., .94, .84), WGOLD, .62) * sA + mix(vec3(1., .90, .90), WROSE, .62) * sB * 1.08) * .78 * warm;
    }
    // whole, the heart's own air glows, and beats with the great one
    vec2 hq = (p - vec2(0., QHY)) / QHS;
    if (whole > 0. && abs(hq.x) < .50 && hq.y > -.50 && hq.y < .42) {
      vec2 ha = vec2(abs(hq.x), hq.y);
      // (how far inside the heart's line: under the join of its two arcs, from the long arc; above it, from the lobe's round, and nearer the middle from the lobe's top)
      float ex = ha.x - WC1.x, din = ha.y < WJY ? length(ha - WC2) - WR2 : mix(ha.y - WC1.y - sqrt(max(0., WR1 * WR1 - ex * ex)), length(ha - WC1) - WR1, smoothstep(-.09, 0., ex));
      col += mix(WROSE, WGOLD, smoothstep(-.20, .20, hq.x)) * (.060 + .055 * beatQ) * whole * smoothstep(.02, -.11, din);
    }
    // their letters, written in the heart by a mote from each mug: a gold M over his mug, a rose S over hers. They are of steam too, and waver
    if ((hq.x < 0. ? uQL.x : uQL.y) > 0. && abs(abs(hq.x) - WLB.x) < WLB.z && abs(hq.y - WLB.y) < WLB.w) {
      vec2 wv = hq + .0045 * vec2(sin(hq.y * 31. - uT * 1.3 + hq.x * 9.), cos(hq.x * 27. + uT * 1.1));
      float wl = wLetter(wv, hq.x < 0. ? 0 : 1, hq.x < 0. ? uQL.x : uQL.y) * QHS;
      col += (hq.x < 0. ? WGOLD : WROSE * 1.12) * (.95 * exp(-pow(wl / .0042, 2.)) + .34 * exp(-pow(wl / .011, 2.)) + .12 * exp(-wl / .020) * smoothstep(.056, .024, wl)) * uQL.w * (1. + .5 * beatQ * whole) * (.80 + .20 * nz(vec2(hq.x * 40. - uT * .9, hq.y * 40.)));
    }
    // the heads of the two steams as they draw, the light where they meet, the two motes
    {
      vec2 e1 = p - uQH.xy, e2 = p - vec2(-uQH.x, uQH.y), ek = p - uQK.xy;
      col += (mix(WGOLD, vec3(1.), .5) * (exp(-dot(e1, e1) / .00006) + .30 * exp(-dot(e1, e1) / .0011)) + mix(WROSE, vec3(1.), .5) * (exp(-dot(e2, e2) / .00006) + .30 * exp(-dot(e2, e2) / .0011))) * uQH.z;
      col += vec3(1., .80, .62) * (.9 * exp(-dot(ek, ek) / .0005) + .35 * exp(-dot(ek, ek) / .012)) * uQH.w;
      float d1 = dot(p - uQM.xy, p - uQM.xy), d2 = dot(p - uQM.zw, p - uQM.zw);
      col += (mix(WGOLD, vec3(1.), .6) * (1.6 * exp(-d1 / .000012) + .40 * exp(-d1 / .00020)) + mix(WROSE, vec3(1.), .6) * (1.6 * exp(-d2 / .000012) + .40 * exp(-d2 / .00020))) * uQL.z;
    }
    col *= 1.05 - .30 * smoothstep(.45, 1.5, length((p - uQC.xy) / zz));
    edgeC = vec3(1., .88, .70);
   } else if (vI.z < 14.5) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float zz = uIC.z, pxk = px / zz, aaI = 1.2 / pxk;
    vec2 p = uIC.xy + q * zz;
    float whole = uIL.w, beatI = uIE.z;
    // the lamp, up and to the left of the sheet, which wavers a little
    float flick = 1. + .025 * sin(uT * 6.3) + .018 * sin(uT * 10.9 + 1.);
    vec2 lp = p - vec2(-.50, .95);
    vec3 lit = vec3(1., .90, .74) * flick * (.50 + .64 * exp(-dot(lp, lp) / 1.5));
    vec3 litP = mix(lit, vec3(dot(lit, vec3(.3333))), .30) * 1.22;      // (the sheet and the feathers take the lamp's light paler than the wood does)
    // the desk, from its photograph
    col = iDesk(p, pxk) * lit + vec3(1., .85, .60) * .05 * exp(-dot(lp, lp) / .5);
    // the sheet, from its photograph: first its shade on the desk, then the sheet itself
    vec2 puv = (p - IPM.xy) / IPM.zw, suv = puv - vec2(.010, -.014) / IPM.zw;
    if (suv.x > 0. && suv.x < 1. && suv.y > 0. && suv.y < 1.) col *= 1. - .58 * textureLod(uSn, IQP.xy + suv * IQP.zw, 3.5).a;
    vec4 ph = puv.x > 0. && puv.x < 1. && puv.y > 0. && puv.y < 1. ? textureLod(uSn, IQP.xy + puv * IQP.zw, clamp(log2(IPPU / pxk), 0., 4.)) : vec4(0.);
    float onP = ph.a;
    if (onP > 0.) {
      vec3 pc = ph.rgb / onP * vec3(1.02, 1., .94) * (.975 + .05 * nz(p * 330.)), sp = vec3(0.);
      vec2 hq = (p - vec2(0., IHY)) / IHS;
      float fe = (nz(p * 520.) - .5) * .0020 + (nz(p * 170.) - .5) * .0026;          // (ink creeps a little way along the fibres)
      // whole, the sheet inside the heart warms, and beats with the great one
      if (whole > 0. && abs(hq.x) < .40 && hq.y > -.42 && hq.y < .30) {
        vec2 ha = vec2(abs(hq.x), hq.y);
        float ex = ha.x - WC1.x, din = ha.y < WJY ? length(ha - WC2) - WR2 : mix(ha.y - WC1.y - sqrt(max(0., WR1 * WR1 - ex * ex)), length(ha - WC1) - WR1, smoothstep(-.09, 0., ex));
        pc = mix(pc, pc * mix(vec3(1.04, .93, .78), vec3(1.05, .88, .88), smoothstep(-.20, .20, hq.x)), (.45 + .40 * beatI) * whole * smoothstep(.0, -.10, din));
      }
      // the heart's line: his side on the left in gold, hers on the right in rose; where the two meet, the inks run into each other
      if (uIL.z > 0. && abs(hq.x) < .45 && hq.y > -.47 && hq.y < .34) {
        vec2 s = qSide(vec2(abs(hq.x), hq.y));
        float th = (s.x < WL1 ? WPSI + s.x / WR2 : WPHI + (s.x - WL1) / WR1) + 1.5708;
        float hw = IHW * (.15 + .85 * pow(abs(sin(th - IHA)), 1.3)) * (.60 + .40 * smoothstep(0., .07, s.x));
        float e = (hw - length(vec2(s.y, max(s.x - uIL.z, 0.) + max(-s.x, 0.)))) * IHS + fe;
        float run = fract(uIC.w * .11) * 1.7 - .25, shim = whole * (.10 + .12 * beatI + .85 * exp(-pow((s.x / WLH - run) / .10, 2.)));
        iInk(pc, sp, p, e, hw * IHS, smoothstep(-.016, .016, p.x + (nz(p * 90.) - .5) * .034), max(uIE.w, .9 * smoothstep(.10, 0., uIL.z - s.x) * step(uIL.z, WLH - .001)), shim, aaI);
      }
      // their letters: his M in the left half, her S in the right
      vec2 lc = vec2(hq.x < 0. ? -WLB.x : WLB.x, WLB.y);
      if ((hq.x < 0. ? uIL.x : uIL.y) > 0. && abs(hq.x - lc.x) < WLB.z * ILS && abs(hq.y - lc.y) < WLB.w * ILS) {
        vec2 le = iLetter((hq - lc) / ILS + lc, hq.x < 0. ? 0 : 1, hq.x < 0. ? uIL.x : uIL.y) * IHS * ILS;
        iInk(pc, sp, p, le.x + fe * .7, le.y, hq.x < 0. ? 0. : 1., hq.x < 0. ? uID.z : uID.w, whole * (.10 + .14 * beatI), aaI);
      }
      // the two drops: where the nibs first meet, and where they meet again
      for (int k = 0; k < 2; k++) {
        float am = k == 0 ? uIE.x : uIE.y;
        if (am <= 0.) continue;
        vec2 r = p - (k == 0 ? IPT : IDP); float rb = .0105 * sqrt(am) * (1. + .16 * (nz(p * 70. + float(k) * 9.) - .5));
        if (dot(r, r) < .0006) iInk(pc, sp, p, rb - length(r) + fe, rb, smoothstep(.32, .68, nz(p * 150. + 7.) + p.x * 16.), max(uIE.w, 1. - am), whole * (.14 + .14 * beatI), aaI);
      }
      col = mix(col, pc * litP + sp * flick, onP);
    }
    // the two wells
    iWell(col, p, vec2(-IWL.x, IWL.y), IGOLD, 1., uID.x, lit, pxk);
    iWell(col, p, IWL, IROSE, 0., uID.y, lit, pxk);
    // the two quills, his and hers
    iQuill(col, p, uIA, -1., vec3(1., .76, .34), IGOLD, litP, pxk);
    iQuill(col, p, uIB, 1., vec3(1., .56, .66), IROSE, litP, pxk);
    col *= 1.06 - .34 * smoothstep(.45, 1.5, length((p - uIC.xy) / zz));
    edgeC = vec3(1., .90, .74);
   } else if (vI.z < 15.5) {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float zz = uBC.z, pxk = px / zz, aaB = 1.2 / pxk;
    vec2 p = uBC.xy + q * zz;
    float dawn = uBE.x, wholeB = uBL.z, beatB = uBL.w, tip = uBG.x, open = uBG.w;
    // the light on things: the blue of night, then the first of the morning, which comes from behind them
    vec3 lit = mix(vec3(.25, .29, .50), vec3(.86, .76, .74), dawn), rimc = mix(vec3(.46, .30, .44), vec3(1., .80, .52), dawn);
    vec3 hillC = mix(vec3(.058, .050, .130), vec3(.40, .235, .33), dawn);
    float runB = uBW.x, dfl = length(p - BFC), won = clamp(uBS.z / 1.2, 0., 1.);
    if (uBW.w > 0. && p.y > BHZ - .04 && p.y < BHZ + .12) hillC = mix(hillC, (mix(vec3(.10, .23, .10), vec3(.21, .35, .14), nz(p * vec2(7., 22.))) + vec3(.30, .10, .16) * nz(p * vec2(23., 51.) + 5.)) * (lit + .08), uBW.w * .85);      // (the hills go green, with a blush of blossom)
    // the sky: stars, which stay where it is still night; the galaxy high over it all; far hills
    if (p.y > BHZ) {
      col = bSky(p, dawn);
      float sv = max((1. - dawn) * (1. - dawn), smoothstep(.30, .95, p.y)) * smoothstep(.02, .40, p.y - BHZ);
      if (sv > .01) {
        vec2 sg = p * 13., sc = floor(sg); float sh = nz(sc * 3.3 + 1.9);
        vec2 sf = sg - sc - vec2(.24 + .52 * fract(sh * 19.7), .24 + .52 * fract(sh * 43.3));
        // where the bloom has come by, a star takes the gold or the rose, and one in three opens into a small heart
        float sb = smoothstep(runB, runB - .22, length((sc + .5) / 13. - BFC)), on = step(.45, sh) * sv, tw = .55 + .45 * sin(uT * (1.2 + 2. * fract(sh * 7.)) + sh * 300.);
        vec3 sc3 = fract(sh * 5.3) < .5 ? vec3(1., .82, .46) : vec3(1., .56, .68);
        col += mix(vec3(.86, .90, 1.), sc3 * 1.2, sb) * on * exp(-dot(sf, sf) * mix(2600., 700., fract(sh * 91.)) / (1. + 1.6 * uBW.z)) * tw * 1.3 * (1. + .5 * sb);
        if (sb > 0. && on > 0. && fract(sh * 13.7) < .36) {
          float hs = (.13 + .10 * fract(sh * 29.)) * sb, dh = dHeart(vec2(sf.x, sf.y + hs * .55) / hs) * hs, dp = max(dh, 0.);
          col += sc3 * on * (.90 * smoothstep(aaB * 13., -aaB * 13., dh) + .40 * exp(-dp * dp / .0030)) * (.72 + .28 * tw);
        }
      }
      if (p.y > .40) col += bGalaxy(p, uBW.y, clamp(log2(BGPX / pxk), 0., 3.)) * smoothstep(.40, .62, p.y);
      // the bloom itself, running out through the air as a faint ring of light
      if (runB > .05 && runB < 2.4) { float dw = dfl - runB; col += vec3(1., .66, .60) * .11 * exp(-dw * dw / .0045) * smoothstep(.05, .30, runB) * smoothstep(2.4, 1.7, runB); }
      float hy = BHZ + .026 + .052 * nz(vec2(p.x * 1.9 + 2., 3.)) + .013 * nz(vec2(p.x * 8., 7.));
      col = mix(col, hillC + rimc * .16 * exp(-max(hy - p.y, 0.) / .014), smoothstep(aaB, -aaB, p.y - hy));
    } else {
      // the ground, running from the hills toward us: dry and cracked
      // (the two photographs lie flat on it, smaller and closer-packed toward the hills)
      float s = BHZ - p.y, gz = 1. / (s + .06);
      vec2 gt = vec2(p.x * gz + .31, gz * .667);
      float gl = clamp(log2(640. * gz * max(1., gz * .667 * 1.5) / pxk) - .5, 0., 6.);
      vec3 gc = bGround(BQE, gt, gl) * vec3(.86, .80, .78);
      // where the drop struck: wet, and then green, a little farther every second
      float rg = length(vec2(p.x - BFT.x, (p.y - BFT.y) * 2.7)), ed = (nz(p * 19.) - .5) * .11;
      float wet = uBE.z * smoothstep(.20 + uBE.y, .07 + uBE.y * .8, rg + ed);
      float grn = smoothstep(uBE.y, uBE.y - .055, rg + ed) * step(.001, uBE.y);
      gc *= 1. - .42 * wet * (1. - grn);
      if (grn > 0.) gc = mix(gc, bGround(BQM, gt * .55 + vec2(.37, .11), max(gl - .85, 0.)) * (.86 + .22 * smoothstep(.02, .0, abs(grn - .5) - .3)), grn);
      // lit low from the far side: brighter toward the hills, darker toward us
      col = gc * (lit * mix(1.14, .74, smoothstep(0., .5, s)) + rimc * .34 * exp(-s * 9.)) + rimc * .09 * wet * (1. - grn);
      col = mix(col, hillC, smoothstep(.030, 0., s) * .85);
      // the ring that runs out from where it struck
      if (uBA.w > 0. && uBA.w < 3.) col += vec3(.80, .90, 1.) * .50 * exp(-uBA.w * 1.4) * smoothstep(.010, .0, abs(rg - uBA.w * .17)) * (lit + .2);
      // the shade of the plant at its foot
      col *= 1. - .34 * smoothstep(0., .30, tip - BFT.y) * exp(-rg * rg / .010);
    }
    // what comes up round the stem's foot as the green spreads: tufts of grass, a few small flowers
    if (p.y < -.36 && p.y > -.57 && abs(p.x) < .40) for (int k = 0; k < 9; k++) {
      vec4 pl = BPL[k];
      if (abs(p.x - pl.x) > pl.z || p.y < pl.y || p.y > pl.y + pl.z) continue;
      float reach = length(vec2(pl.x - BFT.x, (pl.y - BFT.y) * 2.7));
      vec4 c = bPlant(p, pl, smoothstep(0., .10, uBE.y - reach - .02), (k & 1) == 0 ? 1. : -1., pxk);
      col = col * (1. - c.a) + c.rgb * (lit * .92 + rimc * .10);
    }
    // where the heart is: it hangs in the air, drifting a little, until the stem has come up to take it
    float scB = 1. + .022 * beatB;
    vec2 fc = BFC + vec2(0., .013 * sin(uT * .9) * (1. - smoothstep(-.16, .03, tip)));
    // the flower's own light on the morning air behind it
    if (won > 0.) { vec2 r = p - fc - vec2(0., .02); col += vec3(1., .52, .46) * won * (.10 + .08 * wholeB + .10 * beatB) * exp(-dot(r, r) / .085); }
    // the stem, as far as it has grown
    if (tip > BFT.y + .002 && abs(p.x) < .09 && p.y > BFT.y - .012 && p.y < tip + .004) {
      float sx = bStemX(p.y), dsx = .13 * cos((p.y - BFT.y) * 6.5), up = (p.y - BFT.y) / .51;
      float w = mix(.0105, .0062, up) * smoothstep(-.004, .030, tip - p.y) * smoothstep(-.012, .004, p.y - BFT.y);
      float ds = (p.x - sx) / sqrt(1. + dsx * dsx), sd = ds / max(w, 1e-4);
      vec3 sc = mix(vec3(.050, .17, .065), vec3(.17, .40, .13), smoothstep(-1., 1., sd)) * lit + rimc * .30 * smoothstep(.45, 1., abs(sd));
      col = mix(col, sc, smoothstep(aaB, -aaB, abs(ds) - w));
    }
    // its two leaves, each on a short stalk; each unfolds: small and upright at first, then out and down to where it hangs
    for (int k = 0; k < 2; k++) {
      float lo = k == 0 ? uBG.y : uBG.z;
      if (lo <= 0.) continue;
      vec2 at = k == 0 ? BLA : BLB, from = vec2(bStemX(at.y - .040), at.y - .040), ax0 = normalize(k == 0 ? vec2(-.50, -.866) : vec2(.50, -.866));
      float sw = (k == 0 ? -1. : 1.) * (1.5 * (1. - lo) + .035 * sin(uT * 1.1 + float(k) * 2.)), cs = cos(sw), sn = sin(sw);
      vec2 ax = vec2(cs * ax0.x - sn * ax0.y, sn * ax0.x + cs * ax0.y), hang = mix(from, at, lo), ab = hang - from, r = p - from;
      float hs = clamp(dot(r, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
      col = mix(col, vec3(.10, .29, .10) * lit + rimc * .08, smoothstep(aaB, -aaB, length(r - ab * hs) - .0040) * step(.02, lo));
      vec4 c = bLeaf(p, hang, ax, BLZ * (.10 + .90 * lo), lit, rimc, dawn, aaB);
      if (c.a > 0.) {
        // its letter, in veins of light: his M on the left leaf, her S on the right
        float upl = k == 0 ? uBL.x : uBL.y, sd = k == 0 ? -1. : 1.;
        vec2 lq = (p - hang - ax * BLZ * .43) / BLT;
        if (upl > 0. && abs(lq.x) < WLB.z && abs(lq.y) < WLB.w) {
          float dl = wLetter(lq + vec2(sd * WLB.x, WLB.y), k, upl) * BLT;
          vec3 lc = k == 0 ? vec3(1., .82, .36) : vec3(1., .56, .66);
          c.rgb *= 1. - .34 * exp(-dl * dl / .00060);
          c.rgb += lc * (1.20 * smoothstep(.0050 + aaB, .0050 - aaB, dl) + .42 * exp(-dl * dl / .00022)) * (.84 + .10 * wholeB + .22 * beatB) + vec3(1., .97, .90) * .50 * smoothstep(.0020 + aaB, .0020 - aaB, dl);
        }
        col = mix(col, c.rgb, c.a);
      }
    }
    // the green cup the heart comes to sit in
    if (uBE.w > 0.) {
      vec2 cr = (p - vec2(fc.x, tip + .003)) / (vec2(.031, .021) * max(uBE.w, .05));
      col = mix(col, vec3(.085, .27, .09) * lit + rimc * .10, smoothstep(1. + 2. * aaB / .02, 1., length(cr)));
    }
    vec3 flit = mix(vec3(.34, .36, .58), vec3(1.02, .95, .92), dawn);
    vec2 lh = (p - fc) / BBS;
    float rnl = length(lh - BRC) + (nz(lh * 6.) - .5) * .16;       // (how far from the rose's heart: the stone gives way in that order)
    // the flower, where the stone has given way to it
    if (uBS.z > 0.) {
      vec4 c = bRose(lh / scB, .14 * dawn + (.16 + .30 * beatB) * wholeB, flit, dawn, clamp(log2(BRPX / (BBS * pxk)), 0., 4.));
      // dew on it, once it is all open: small beads that glint
      if (c.a > 0. && won > .85) {
        vec2 dg = lh * 5.5, dc = floor(dg); float hsh = nz(dc * 5.7 + 2.3);
        vec2 df = dg - dc - vec2(.25 + .5 * fract(hsh * 17.3), .25 + .5 * fract(hsh * 41.7));
        float bead = step(.66, hsh) * smoothstep(.0052, .0030, length(df) / 5.5 * BBS), tw = pow(max(0., sin(uT * 1.5 + hsh * 60.)), 4.);
        c.rgb = mix(c.rgb, c.rgb * .72 + vec3(.50, .56, .64), bead * .55 * smoothstep(.85, 1., won));
        c.rgb += vec3(1., .97, .94) * step(.66, hsh) * smoothstep(.85, 1., won) * (.25 + .75 * tw) * (.5 + .5 * wholeB) * bStar(df / 5.5 * BBS - vec2(-.0012, .0014), .008) * .8;
      }
      if (uBS.z < 1.3) c.a *= smoothstep(uBS.z + .06, uBS.z - .02, rnl);
      col = mix(col, c.rgb, c.a);
    }
    // the heart of stone: in pieces, then whole with gold in its breaks, then gone, from the rose's heart outward
    if (uBS.z < 1.3) {
      vec4 c = bShards(lh, uBS.x, uBS.y, flit, rimc, aaB / BBS, clamp(log2(BSPX / (BBS * pxk)), 0., 4.));
      if (c.a > 0.) {
        // (the drop's water runs over it as a ring of light)
        if (uBX.y > 0. && uBX.y < 3.5) c.rgb += vec3(.55, .78, 1.) * (.55 * exp(-uBX.y * 1.1) * smoothstep(.10, .0, abs(length(lh) - uBX.y * .75)) + .30 * uBX.x);
        c.rgb += vec3(1., .80, .42) * exp(-pow((rnl - uBS.z) / .07, 2.)) * step(.001, uBS.z) * 1.1;
        col = mix(col, c.rgb, c.a * smoothstep(uBS.z - .03, uBS.z + .03, rnl));
      }
    }
    if (uBX.x > 0.) { vec2 r = p - BFC; col += vec3(.60, .80, 1.) * .40 * uBX.x * exp(-dot(r, r) / .030); }
    // the drop: a heart of clear water, falling; what is seen through it is the sky turned over
    if (uBA.z > 0.) {
      vec2 l = (p - uBA.xy) / BDZ;
      if (abs(l.x) < 2.6 && abs(l.y) < 2.6) {
        col += vec3(.55, .72, 1.) * .22 * uBA.z * exp(-dot(l, l) / 1.6);
        vec4 c = bDrop(l, bSky(vec2(p.x - l.x * .10, BHZ + .04 + (l.y + 1.) * .30), dawn) * 1.5 + vec3(.05, .07, .12), clamp(log2(116. / (BDZ * pxk)), 0., 4.)) * uBA.z;
        col = col * (1. - c.a) + c.rgb;
      }
    }
    // where it strikes: small drops thrown up, that fall again
    if (uBA.w > 0. && uBA.w < 1.1 && abs(p.x - BFT.x) < .22 && p.y > BFT.y - .03 && p.y < BFT.y + .22) {
      for (int k = 0; k < 7; k++) {
        float fk = float(k), an = (fk - 3.) * .33 + .11 * sin(fk * 5.1), v = .30 + .09 * sin(fk * 3.3 + 1.);
        vec2 c = BFT + vec2(sin(an), cos(an)) * v * uBA.w * .62 - vec2(0., .62 * uBA.w * uBA.w);
        if (c.y < BFT.y - .004) continue;
        col = mix(col, vec3(.78, .90, 1.) * (lit + .40), smoothstep(aaB, -aaB, length(p - c) - .0052 - .0022 * sin(fk * 2.7)) * .85);
      }
    }
    // motes of gold and rose light that rise round the open flower
    if (won > .5) {
      vec2 mg = vec2(p.x, p.y - uT * .022) * 6.5, mc = floor(mg); float mh = nz(mc * 9.1 + 4.4);
      vec2 mf = mg - mc - vec2(.2 + .6 * fract(mh * 23.1) + .10 * sin(uT * .7 + mh * 30.), .2 + .6 * fract(mh * 51.3));
      col += mix(vec3(1., .82, .44), vec3(1., .58, .66), step(.5, fract(mh * 7.7))) * step(.60, mh) * smoothstep(.5, 1., won) * (.35 + .35 * wholeB) * exp(-dot(mf, mf) * 700.) * (.5 + .5 * sin(uT * 1.9 + mh * 80.)) * smoothstep(BHZ - .2, BHZ + .1, p.y);
    }
    col *= 1.06 - .34 * smoothstep(.45, 1.5, length((p - uBC.xy) / zz));
    edgeC = mix(vec3(.70, .74, 1.), vec3(1., .80, .70), dawn);
   } else {
    vec2 q = vQ * (1. + .28 * smoothstep(.62, 1., d));
    float zz = uYC.z, pxk = px / zz, aaY = 1.2 / pxk;
    vec2 p = uYC.xy + q * zz;
    float wholeY = uYL.z, beatY = uYL.w, litY = uYG.y, oneY = uYG.z, runY = uYG.x;
    float dhc = length(p - YHC), woke = runY > 0. ? smoothstep(runY, runY - .25, dhc) : 0.;       // (where the ring of light has come by)
    col = yWater(p, pxk);
    // the sea floor: the photograph of the sand, its far edge lost in the water; light moves over it
    {
      float fw = max(uYV.x * 2.08, 1.06), fh = fw * YFA;
      vec2 fuv = vec2(p.x / fw + .5, YFH + (p.y - YFL) / fh);
      if (fuv.y < .985) {
        fuv.x = 1. - abs(1. - mod(fuv.x, 2.));
        if (fuv.y < 0.) { float sm = YFH - .08, tm = mod(-fuv.y, 2. * sm); fuv.y = tm < sm ? tm : 2. * sm - tm; }   // (below the photograph the sand goes on as its own mirror)
        vec3 f = textureLod(uLanT, YQF.xy + clamp(fuv, vec2(.003, .008), vec2(.997, .992)) * YQF.zw, clamp(log2(1168. / (fw * pxk)), 0., 3.)).rgb;
        float sand = smoothstep(YFH + .04, YFH - .06, fuv.y), dp = max(YFL - p.y, 0.);
        f *= 1. + sand * .30 * (smoothstep(.40, .75, nz(vec2(p.x * 9. / (.5 + dp * 2.) + uT * .10, dp * 34. - uT * .07))) - .25);
        f += mix(YGOLD, YROSE, .5 + .5 * clamp(p.x / .2, -1., 1.)) * (.10 * litY + .05 * beatY) * sand * exp(-p.x * p.x / .12);
        col = mix(col, f, smoothstep(.985, YFH + .06, fuv.y));
      }
    }
    if (p.y < YFL + .36) {
      // far sea grass, small and dim with the water between
      if (p.y > YFL - .03 && p.y < YFL + .19) for (int k = -1; k <= 1; k++) {
        float ci = floor(p.x / .052) + float(k), hsh = nz(vec2(ci * 3.7, 11.));
        float gx = (ci + .2 + .6 * fract(hsh * 13.)) * .052, gh = .07 + .11 * fract(hsh * 7.);
        vec4 b = yBlade(p, gx, YFL - .006 - .022 * fract(hsh * 5.), gh, hsh, (.020 * sin(uT * .75 + gx * 7.) + .03 * (fract(hsh * 3.) - .5)) * gh / .18, pxk);
        if (b.a > 0.) col = col * (1. - b.a * .85) + b.rgb * .85 * mix(vec3(.16, .46, .62), vec3(.50, .95, .86), litY * .8);
      }
      // coral, dark and blue until the light comes
      if (p.y > YFL - .09 && p.y < YFL + .15) for (int k = -1; k <= 1; k++) {
        float ci = floor(p.x / .42) + float(k), hsh = nz(vec2(ci * 5.1 + 2., 17.));
        float gx = (ci + .5 + .30 * (fract(hsh * 11.) - .5)) * .42, cw = .14 + .08 * fract(hsh * 7.), by = YFL - .040 - .045 * fract(hsh * 3.);
        vec2 uv = vec2((p.x - gx) / cw + .5, (p.y - by) / (cw * YCA));
        if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) continue;
        if (fract(hsh * 29.) < .5) uv.x = 1. - uv.x;
        vec4 t = textureLod(uLanT, YQC.xy + uv * YQC.zw, clamp(log2(267. / (cw * pxk)), 0., 4.));
        float hue = fract(hsh * 41.);
        vec3 cc = hue < .40 ? t.rgb : hue < .72 ? vec3(t.r, t.g * .40 + t.b * .55, t.g * .74 + t.b * .60) : vec3(t.b + t.g * .22, t.g * .98, t.r * .94);
        vec2 sg = p * 70., sc = floor(sg); float shh = nz(sc * 5.3 + 1.7);
        vec3 lit = cc * (1.02 + .10 * beatY) + mix(cc, t.aaa, .5) * step(.66, shh) * exp(-dot(sg - sc - .5, sg - sc - .5) * 9.) * (.5 + .5 * sin(uT * 1.4 + shh * 50.)) * .55;
        col = col * (1. - t.a) + mix(cc * vec3(.20, .46, .68), lit, litY);
      }
      // near sea grass, swaying: lower before the middle, where the two will be
      if (p.y > YFL - .18 && p.y < YFL + .29) for (int k = -1; k <= 1; k++) {
        float ci = floor(p.x / .105) + float(k), hsh = nz(vec2(ci * 4.3 + 9., 23.));
        float gx = (ci + .2 + .6 * fract(hsh * 13.)) * .105, gh = (.13 + .21 * fract(hsh * 7.)) * mix(.45, 1., smoothstep(.05, .26, abs(gx)));
        vec4 b = yBlade(p, gx, YFL - .065 - .11 * fract(hsh * 5.), gh, hsh, (.030 * sin(uT * .75 + gx * 7.) + .05 * (fract(hsh * 3.) - .5)) * gh / .25, pxk);
        if (b.a > 0.) col = col * (1. - b.a) + b.rgb * (mix(vec3(.22, .56, .66), vec3(.92, 1.12, .88), litY) + mix(vec3(.30, 1., .80), fract(hsh * 5.) < .5 ? YGOLD : YROSE, .5) * litY * .18);
      }
      // the blade the gold seahorse holds
      if (abs(p.x - uYG.w) < .035) { vec4 b = yBlade(p, uYG.w, YFL - .055, .40, .05, .012 * sin(uT * .75), pxk);
        if (b.a > 0.) col = col * (1. - b.a) + b.rgb * mix(vec3(.26, .62, .70), vec3(.95, 1.12, .88), litY); }
    }
    // the ring of light itself
    if (runY > .02 && runY < 2.6) col += vec3(.45, .95, 1.) * .16 * yBell((dhc - runY) / .06) * smoothstep(2.6, 1.6, runY);
    // the light of the two on the water round them
    { vec2 r = p - YHC; col += mix(YGOLD, YROSE, .5 + .5 * clamp(r.x / .2, -1., 1.)) * (.10 * oneY + .07 * wholeY + .10 * beatY) * exp(-dot(r, r) / .11); }
    // what drifts in the water: small pale flecks, sinking slowly; where the ring has come by they shine gold and rose
    col += yFleck(p, 0., 7., 520., woke, wholeY) + yFleck(p, 1., 12., 300., woke, wholeY);
    // the two seahorses, each with its own light on the water close to it: hers first, his over it, so that his tail lies over hers where they hold
    {
      float dB, cs = cos(uYB.z), sn = sin(uYB.z); vec2 r = (p - uYB.xy) / YSZ;
      vec2 l = vec2(cs * r.x + sn * r.y, -sn * r.x + cs * r.y); l.x = -l.x;
      vec4 c = ySea(l, 1., 1.07, uYB.w, pxk * YSZ, dB);
      col += YROSE * (.05 + .16 * uYB.w) * exp(-max(dB, 0.) / .085);
      col = col * (1. - c.a) + c.rgb;
    }
    {
      float dA, cs = cos(uYA.z), sn = sin(uYA.z); vec2 r = (p - uYA.xy) / YSZ;
      vec2 l = vec2(cs * r.x + sn * r.y, -sn * r.x + cs * r.y);
      vec4 c = ySea(l, 0., 1., uYA.w, pxk * YSZ, dA);
      col += YGOLD * (.05 + .16 * uYA.w) * exp(-max(dA, 0.) / .085);
      col = col * (1. - c.a) + c.rgb;
    }
    // bubbles, rising
    for (int k = 0; k < 2; k++) {
      float fk = float(k), cell = k == 0 ? 5.5 : 9.;
      vec2 bg = vec2(p.x + fk * .21 + .010 * sin(uT * 1.7 + p.y * 9.), p.y - uT * (.045 + .03 * fk)) * cell, bc = floor(bg); float bh = nz(bc * 6.3 + 2.9 + fk * 17.);
      if (bh < .80) continue;
      vec2 bf = bg - bc - vec2(.25 + .5 * fract(bh * 17.), .25 + .5 * fract(bh * 41.));
      float br = (.035 + .05 * fract(bh * 9.)), bd = length(bf);
      col += vec3(.70, .95, 1.) * (.30 * yBell((bd - br) / (.012 + aaY * cell)) + .55 * exp(-dot(bf - vec2(-.35, .35) * br, bf - vec2(-.35, .35) * br) / (br * br * .06))) * (.22 + .20 * litY);
    }
    // the letters over them, each written by a spark: his M to the left, her S to the right
    for (int k = 0; k < 2; k++) {
      float upl = k == 0 ? uYL.x : uYL.y, sd = k == 0 ? -1. : 1.;
      vec3 lc = k == 0 ? vec3(1., .80, .38) : vec3(1., .52, .66);
      vec2 sp = k == 0 ? uYM.xy : uYM.zw;
      if (sp.y > -5.) col += (lc * .9 + .25) * bStar(p - sp, .030) * (.75 + .25 * sin(uT * 9.));
      if (upl <= 0.) continue;
      vec2 lq = (p - YHC - vec2(sd * YLC.x, YLC.y)) / YLT;
      col *= 1. - .30 * min(upl * 3., 1.) * exp(-dot(lq, lq) / .045);                      // (the water is a little darker behind a letter, so that it reads against the bright surface)
      if (abs(lq.x) > WLB.z || abs(lq.y) > WLB.w) continue;
      float dl = wLetter(lq + vec2(sd * WLB.x, WLB.y), k, upl) * YLT;
      float sparkle = .70 + .30 * nz(p * 95. + uT * .7), roomL = smoothstep(0., .05, min(WLB.z - abs(lq.x), WLB.w - abs(lq.y)));
      col += lc * (1.15 * smoothstep(.0052 + aaY, .0052 - aaY, dl) * sparkle + .46 * exp(-dl * dl / .00032) + .14 * roomL * exp(-dl * dl / .0030)) * (.84 + .10 * wholeY + .22 * beatY) + vec3(1., .97, .90) * .50 * smoothstep(.0020 + aaY, .0020 - aaY, dl);
    }
    col *= 1.06 - .36 * smoothstep(.45, 1.5, length((p - uYC.xy) / zz));
    edgeC = vec3(.62, .90, 1.);
   }
    // the bead itself: darker toward the rim, a bright edge, a spot of light
    float rim = smoothstep(.66, 1., d);
    col *= 1. - .34 * rim * rim;
    col += edgeC * (smoothstep(.92, .99, d) * .42 + .55 * exp(-dot(vQ - vec2(-.5, .56), vQ - vec2(-.5, .56)) * 34.) * smoothstep(.55, .75, d));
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
  const PICS = [["nebula", "uNeb", [10, 10, 26], true], ["sunmoon", "uSunT", [255, 170, 40], false], ["corona", "uCor", [0, 0, 0], false], ["planets", "uPl", [150, 150, 190], false], ["dusk", "uDusk", [34, 38, 80], true], ["sea", "uLanT", [236, 255, 0], false, true], ["light", "uSunL", [255, 255, 255], true], ["wood", "uWood", [226, 196, 160], true], ["room", "uRoom", [226, 218, 204], false], ["dress", "uDress", [0, 0, 0], false], ["oasis", "uOa", [0, 0, 0], false, true], ["snow", "uSn", [128, 128, 128], false, true]];
  const picUnit = i => i < 7 ? 2 + i : 5 + i;     // (sun and moon share one picture now, so there are still twelve) the first seven sit on 2 to 8; 9, 10 and 11 are the lake's two maps and the stitches; the cloth's two and the dress's two on 12 to 15, the kites' one on 16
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
  // ---------- the sky's story: where the sun and the moon are at each moment
  const HK = 0.23 / 1.25, TH0 = 0.16, TH1 = Math.PI - 0.13, CEN = [0, 0.02];
  function onHeart(th, sgn, K = HK) {                    // the point of the heart's outline at this angle from its lower tip
    const dx = sgn * Math.sin(th), dy = -Math.cos(th);
    let lo = 0.3, hi = 2.2;
    for (let i = 0; i < 26; i++) { const r = (lo + hi) / 2, x = dx * r, y = dy * r, a = x * x + y * y - 1; if (a * a * a - x * x * y * y * y < 0) lo = r; else hi = r; }
    return [dx * lo * K, (dy * lo - 0.12) * K];
  }
  const bez = (a, b, c, t) => [(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]];
  const tipS = onHeart(TH0, -1), tipM = onHeart(TH0, 1), topS = onHeart(TH1, -1), topM = onHeart(TH1, 1);
  function story(t) {
    let th = 0, sun, moon, rs = 0.034, rm = 0.026, dia = 0;
    if (t < 5.5) {                               // each alone, then drawn to the other until they touch
      const e = sm(t / 5.5);
      sun = bez([-0.19, 0.17], [-0.25, -0.10], tipS, e); moon = bez([0.20, 0.02], [0.23, -0.20], tipM, e);
    } else if (t < 16) {                         // they go up together, he on one side and she on the other, and the line they leave is a heart
      const x = (t - 5.5) / 10.5, e = x * x * (3 - 2 * x);
      th = TH0 + (TH1 - TH0) * e; sun = onHeart(th, -1); moon = onHeart(th, 1);
    } else {                                     // they meet again at the top, come to the middle, and she stands before him
      th = TH1 + (Math.PI + 0.1 - TH1) * sm((t - 16) / 1.5);
      const es = sm((t - 16) / 3.5), em = sm((t - 16) / 5);
      sun = bez(topS, [-0.05, 0.10], CEN, es); rs = 0.034 + 0.038 * es;
      moon = bez(topM, [0.17, 0.13], CEN, em); rm = 0.026 + 0.0475 * em;
      dia = sm((t - 23.5) / 1.8);
      moon[0] -= 0.0052 * dia; moon[1] -= 0.0052 * dia;
    }
    const dd = Math.hypot(sun[0] - moon[0], sun[1] - moon[1]);
    const c = Math.min(1, Math.max(0, (rs + rm - dd) / (2 * rs)));
    return { th, sun, moon, rs, rm, dia, ecl: t < 16 ? 0 : c * c * (3 - 2 * c) };
  }
  const skyEnd = story(600);                    // the sky's story is told: it stays at its end
  // ---------- the lake's story: where every lantern is at each moment
  const LHZ = -0.14, LCN = [0, 0.075], LK = 0.175 / 1.25, NL = 34, LSZ = 0.0148;
  const hsh = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const slots = [];                              // seventeen places up each side of the heart, evenly apart, from its tip to its dip
  {
    const pts = [], cl = [0];
    for (let i = 0; i <= 600; i++) { pts.push(onHeart((Math.PI * i) / 600, 1, LK)); if (i) cl.push(cl[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    for (let j = 0, k = 0; j < NL / 2; j++) {
      const want = ((j + 0.5) / (NL / 2)) * cl[600];
      while (cl[k + 1] < want) k++;
      const f = (want - cl[k]) / (cl[k + 1] - cl[k]);
      slots.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]);
    }
  }
  const lanBuf = new Float32Array(NL * 4);
  // two small maps over the box the heart's lanterns fly in, redrawn every frame: their light (gold, rose), and which lantern is nearest
  const GW = 96, GH = 64, IW = 192, IH = 128, BX0 = -0.36, BW = 0.72;   // the box is 0.72 wide and 0.48 high, from the far shore up
  const glowBuf = new Float32Array(GW * GH * 2), idxBuf = new Uint8Array(IW * IH), idxD = new Float32Array(IW * IH);
  let mapsClear = true;
  const mkMap = (unit, ifmt, w, h, fmt, type, filter) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const texGl = mkMap(9, gl.RG16F, GW, GH, gl.RG, gl.FLOAT, gl.LINEAR), texIx = mkMap(10, gl.R8, IW, IH, gl.RED, gl.UNSIGNED_BYTE, gl.NEAREST);
  function maps() {
    let any = false;
    for (let i = 0; i < NL; i++) if (lanBuf[i * 4 + 3] > 0) { any = true; break; }
    if (!any && mapsClear) return;
    glowBuf.fill(0); idxBuf.fill(0); idxD.fill(1e9);
    const gc = BW / GW, ic = BW / IW;
    for (let i = 0; i < NL; i++) {
      const k = i * 4, x = lanBuf[k], y = lanBuf[k + 1], sz = lanBuf[k + 2], w = lanBuf[k + 3];
      if (w <= 0) continue;
      // its light: never finer than the map can hold
      const es = Math.max(sz, 0.009), amp = (w * sz * sz) / (es * es), R = es * 6, ch = i < NL / 2 ? 0 : 1;
      let x0 = Math.max(0, Math.floor((x - R - BX0) / gc)), x1 = Math.min(GW - 1, Math.ceil((x + R - BX0) / gc)), y0 = Math.max(0, Math.floor((y - R - LHZ) / gc)), y1 = Math.min(GH - 1, Math.ceil((y + R - LHZ) / gc));
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const dx = BX0 + (xx + 0.5) * gc - x, dy = LHZ + (yy + 0.5) * gc - y, r2 = (dx * dx + dy * dy) / (es * es);
        if (r2 >= 36) continue;
        const tt = 1 - r2 / 36;
        glowBuf[(yy * GW + xx) * 2 + ch] += tt * tt * amp * (0.36 / (1 + 0.55 * r2 + 0.12 * r2 * r2) + 0.10 / (1 + 0.35 * r2));
      }
      // and the squares it stands in
      x0 = Math.max(0, Math.floor((x - 1.2 * sz - BX0) / ic) - 1); x1 = Math.min(IW - 1, Math.ceil((x + 1.2 * sz - BX0) / ic) + 1); y0 = Math.max(0, Math.floor((y - 1.4 * sz - LHZ) / ic) - 1); y1 = Math.min(IH - 1, Math.ceil((y + 1.4 * sz - LHZ) / ic) + 1);
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const dx = BX0 + (xx + 0.5) * ic - x, dy = LHZ + (yy + 0.5) * ic - y, r2 = (dx * dx + dy * dy) / (sz * sz), j = yy * IW + xx;
        if (r2 < idxD[j]) { idxD[j] = r2; idxBuf[j] = i + 1; }
      }
    }
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, texGl); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RG, gl.FLOAT, glowBuf);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, texIx); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, IW, IH, gl.RED, gl.UNSIGNED_BYTE, idxBuf);
    mapsClear = !any;
  }
  function lake(t) {   // (told: it is only ever asked for its end)
    // the two: lit one after the other, each on its own shore; they rise, come toward us and toward each other, and meet over the water
    const ea = sm((t - 3.2) / 7.3), eb = sm((t - 4.0) / 6.5), up = 0.035 * sm((t - 10.5) / 9) + 0.0025 * Math.sin(clock * 0.6);
    const A = bez([-0.165, LHZ + 0.016], [-0.215, 0.15], [-0.0275, LCN[1] - 0.005], ea), B = bez([0.165, LHZ + 0.016], [0.22, 0.09], [0.0275, LCN[1] - 0.005], eb);
    A[0] += 0.03 * Math.sin(clock * 0.7) * ea * (1 - ea); B[0] += 0.03 * Math.sin(clock * 0.6 + 2) * eb * (1 - eb);
    A[1] += up; B[1] += up + 0.0012 * Math.sin(clock * 0.9 + 1);
    const full = sm((t - 27.2) / 2.2);
    const beat = full * (Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6));
    for (let i = 0; i < NL; i++) {
      const sgn = i < NL / 2 ? -1 : 1, j = i % (NL / 2), x = j / (NL / 2 - 1), k = i * 4;
      const arrive = 20 + 7 * x + (hsh(i) - 0.5) * 0.8, len = 7.5 + 1.5 * hsh(i + 50), go0 = arrive - len;
      const lit = Math.min(1, Math.max(0, (t - go0 + 0.8) / 1.2));
      if (lit <= 0) { lanBuf[k] = 99; lanBuf[k + 1] = 99; lanBuf[k + 2] = 0.001; lanBuf[k + 3] = 0; continue; }
      const e = sm((t - go0) / len), slot = [LCN[0] + sgn * slots[j][0], LCN[1] + slots[j][1]];
      const from = [sgn * (0.05 + 0.28 * hsh(i + 100)), LHZ + 0.010], by = [sgn * (0.12 + 0.20 * hsh(i + 150)), LHZ + 0.10 + 0.5 * (slot[1] - LHZ) + 0.10 * hsh(i + 200)];
      const P = bez(from, by, slot, e);
      lanBuf[k] = P[0] + 0.02 * Math.sin(clock * 0.8 + i) * e * (1 - e) + 0.0014 * Math.sin(clock * 0.7 + i * 2.1);
      lanBuf[k + 1] = P[1] + 0.0016 * Math.sin(clock * 0.9 + i * 1.3);
      lanBuf[k + 2] = (0.0042 + (LSZ - 0.0042) * Math.pow(e, 1.3)) * (1 + 0.05 * beat);
      // when the last one is home a light runs up both sides of the heart, and then they all beat together
      const w = x - (t - 27.3) / 1.8;
      lanBuf[k + 3] = lit * (0.92 + 0.08 * Math.sin(clock * (5 + 3 * hsh(i + 9)) + i)) * (1 + 0.7 * Math.exp(-w * w * 30) + 0.16 * beat);
    }
    return { A, B, sa: 0.011 + 0.027 * ea, sb: 0.011 + 0.027 * eb, la: sm((t - 1.5) / 1.6) * (0.93 + 0.07 * Math.sin(clock * 6.1)), lb: sm((t - 2.4) / 1.6) * (0.93 + 0.07 * Math.sin(clock * 5.3 + 1)),
      meet: sm((t - 10.3) / 1.4), full, fin: sm((t - 28.6) / 2.2) * (0.85 + 0.15 * Math.sin(clock * 1.9)) };
  }
  const lakeEnd = lake(600);                    // the lake's story is told: its lanterns stay in their heart
  maps();
  // ---------- the cloth's story: where each needle is at every moment, and how much of every cross is laid
  const CL = 0.0225, COY = -0.105, HF = CL * 0.47, DIPY = COY + 10 * CL;
  const ROWS = ["..XXX.....XXX..", ".XXXXX...XXXXX.", "XXXXXXX.XXXXXXX", "XXXXXXXXXXXXXXX", "XXXXXXXXXXXXXXX", "XXXXXXXXXXXXXXX", ".XXXXXXXXXXXXX.", "..XXXXXXXXXXX..", "...XXXXXXXXX...", "....XXXXXXX....", ".....XXXXX.....", "......XXX......", ".......X......."];
  // The two letters, five squares by five, in the widest rows of the heart: M in his half, S in hers, each sewn in a deeper shade of its own half's thread.
  const LET_M = ["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], LET_S = [".XXXX", "X....", ".XXX.", "....X", "XXXX."];
  const inLetter = (rows, col, k) => k >= 6 && k <= 10 && col >= 0 && col <= 4 && rows[10 - k][col] === "X";
  const inHeart = (x, k) => k >= 0 && k < 13 && x >= -7 && x <= 7 && ROWS[12 - k][x + 7] === "X";
  // her side, in the order she stitches it (his is the mirror): up from the tip row by row, turning at each end, and meeting him in the middle square of every row; then the top of her half, its rim first
  const steps = [[0, 0]];
  for (let k = 1; k <= 9; k++) {
    const hw = Math.min(k, 7);
    if (k % 2) { steps.push([0, k]); for (let x = 1; x <= hw; x++) steps.push([x, k]); }
    else { for (let x = hw; x >= 1; x--) steps.push([x, k]); steps.push([0, k]); }
  }
  for (const c of [[7, 10], [6, 11], [5, 12], [4, 12], [3, 12], [2, 11], [3, 11], [4, 11], [5, 11], [6, 10], [5, 10], [4, 10], [3, 10], [2, 10], [1, 10]]) steps.push(c);
  const stU = [0];
  for (const c of steps) stU.push(stU[stU.length - 1] + (c[0] === 0 ? 0.55 : 1));
  const UT = stU[steps.length];
  const stBuf = new Uint8Array(16 * 64 * 4);     // rows 0 to 15: the cloth's crosses; 16 to 39 and 40 to 63: the dress's hearts, where they are and how much of each is sewn
  const texSt = gl.createTexture();
  gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, texSt);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);   // columns 0 to 15: the stitches and the dress's hearts; 16 to 63: the map of the kites' tails
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const c01 = x => Math.min(1, Math.max(0, x));
  const lerp2 = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  const corner = (c, sx, sy) => [c[0] * CL + sx * HF, COY + (c[1] + 0.5) * CL + sy * HF];
  const TIP = corner([0, 0], 1, -1), DIP = [0.0052, DIPY];      // hers: where her path in ends, and where the cord begins
  const T_KNOT = 10.4, T_GO = 11.7, T_DONE = 27.0, T_UP = 27.8;
  let arc = [0, 0, 1, 0, 0];                    // his path in: centre, radius, the angle it starts from, its length
  function setArc(asp) {
    // from the rim of the bead to the heart's tip, turning as it comes; steeper on a tall screen, so that more of it is seen
    const wide = sm((asp - 0.7) / 0.9), a0 = (238 - 46 * wide) * Math.PI / 180, turn = (55 - 27 * wide) * Math.PI / 180;
    const S = [0.97 * Math.cos(a0), 0.97 * Math.sin(a0)], T = [-TIP[0], TIP[1]];
    const cx = T[0] - S[0], cy = T[1] - S[1], c = Math.hypot(cx, cy), R = c / (2 * Math.sin(turn / 2)), hh = Math.sqrt(R * R - c * c / 4);
    const C = [(S[0] + T[0]) / 2 - (cy / c) * hh, (S[1] + T[1]) / 2 + (cx / c) * hh];   // it bends upward as it comes, so the two arrive side by side
    arc = [C[0], C[1], R, Math.atan2(S[1] - C[1], S[0] - C[0]), R * turn];
  }
  const onArc = s => { const a = arc[3] + s / arc[2]; return [arc[0] + arc[2] * Math.cos(a), arc[1] + arc[2] * Math.sin(a)]; };
  function cloth(t) {   // (told: it is only ever asked for its end)
    // how many stitches are done: the first cross slowly, then a hand that warms to its work
    const x = c01((t - T_GO) / (T_DONE - T_GO));
    const u = t < T_GO ? 0.55 * c01((t - T_KNOT) / 0.9) : 0.55 + (UT - 0.55) * (0.40 * x + 0.60 * x * x);
    let at = steps.length - 1, ap = 1;
    for (let i = 0; i < steps.length; i++) {
      const c = steps[i], mid = c[0] === 0, p = c01((u - stU[i]) / (stU[i + 1] - stU[i]));
      if (p > 0 && p < 1) { at = i; ap = p; }
      const edge = !(inHeart(c[0] - 1, c[1]) && inHeart(c[0] + 1, c[1]) && inHeart(c[0], c[1] - 1) && inHeart(c[0], c[1] + 1)) ? 8 : 0;
      if (mid) {
        const k = (c[1] * 16 + 7) * 4, e = Math.round(255 * sm(p / 0.8));
        stBuf[k] = e; stBuf[k + 1] = e; stBuf[k + 2] = 2 | (c[1] % 2 ? 0 : 4) | edge;
      } else {
        const first = Math.round(255 * c01(p / 0.42)), second = Math.round(255 * c01((p - 0.5) / 0.42));
        let k = (c[1] * 16 + 7 + c[0]) * 4;       // hers: the falling leg first, the rising one over it
        stBuf[k] = second; stBuf[k + 1] = first; stBuf[k + 2] = 7 | (inLetter(LET_S, c[0] - 2, c[1]) ? 16 : 0) | edge;
        k = (c[1] * 16 + 7 - c[0]) * 4;           // his: the mirror
        stBuf[k] = first; stBuf[k + 1] = second; stBuf[k + 2] = (inLetter(LET_M, 6 - c[0], c[1]) ? 16 : 0) | edge;
      }
    }
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, texSt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 16, 16, gl.RGBA, gl.UNSIGNED_BYTE, stBuf);
    // the paths in: he sets out first
    // (each has already come some of its way, out of sight, when the story opens: quickly at first, then slower as they near each other)
    const sA = arc[4] * (0.42 + 0.58 * (1 - Math.pow(1 - c01((t - 1.0) / 9.3), 1.8))), sB = arc[4] * (0.42 + 0.58 * (1 - Math.pow(1 - c01((t - 1.8) / 8.5), 1.8)));
    let A, B, la, lb, show = 1;
    const up = t <= T_UP ? 0 : Math.min(1.1 - DIPY, 0.105 * (t - T_UP) * sm((t - T_UP) / 1.5));
    if (u <= 0) {
      A = onArc(sA); B = onArc(sB); B[0] = -B[0];
      la = 0.22 + 0.5 * Math.abs(Math.sin(Math.PI * sA / 0.034 + 0.6)) * (sA < arc[4] ? 1 : 0);
      lb = 0.22 + 0.5 * Math.abs(Math.sin(Math.PI * sB / 0.034 + 0.6)) * (sB < arc[4] ? 1 : 0);
    } else if (u < UT) {
      // her needle (his mirrors it): along each leg, then lifted over to where the next begins
      const c = steps[at], nx = steps[at + 1], next = nx ? corner(nx, 1, -1) : corner(c, 1, 1);
      let P, l = 0.2;
      if (c[0] === 0) {
        if (ap < 0.8) P = lerp2(corner(c, 1, -1), corner(c, -1, 1), sm(ap / 0.8));
        else { const e = (ap - 0.8) / 0.2; P = lerp2(corner(c, -1, 1), next, sm(e)); l += 0.8 * Math.sin(Math.PI * e); }
      } else if (ap < 0.42) P = lerp2(corner(c, 1, -1), corner(c, -1, 1), ap / 0.42);
      else if (ap < 0.5) { const e = (ap - 0.42) / 0.08; P = lerp2(corner(c, -1, 1), corner(c, -1, -1), sm(e)); l += 0.6 * Math.sin(Math.PI * e); }
      else if (ap < 0.92) P = lerp2(corner(c, -1, -1), corner(c, 1, 1), (ap - 0.5) / 0.42);
      else { const e = (ap - 0.92) / 0.08; P = lerp2(corner(c, 1, 1), next, sm(e)); l += 0.6 * Math.sin(Math.PI * e); }
      B = P; A = [-P[0], P[1]]; la = lb = l;
    } else {
      // the heart is whole: both come to its dip, and go on upward side by side, making one cord
      const e = sm((t - T_DONE) / (T_UP - T_DONE)), P = lerp2(corner(steps[steps.length - 1], 1, 1), DIP, e);
      const bob = up > 0 ? Math.sin(t * 7) : 0;
      const wu = c01(up / 0.08), wx = 0.011 * Math.sin(up * 8.5) * wu * wu * (3 - 2 * wu);   // the cord wanders, and they with it
      B = [P[0] + wx, P[1] + up + 0.004 * bob]; A = [-P[0] + wx, P[1] + up - 0.004 * bob];
      la = 0.25 + 1.0 * Math.sin(Math.PI * e) + 0.2 * Math.max(0, -bob); lb = 0.25 + 1.0 * Math.sin(Math.PI * e) + 0.2 * Math.max(0, bob);
      show = 1 - sm((DIPY + up - 0.86) / 0.1);
    }
    const full = sm((t - T_DONE - 0.2) / 2.2);
    return { A, B, la, lb, show, sA, sB, cord: up > 0 ? DIPY + up : -9, full,
      beat: full * (Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6)) };
  }
  let clothEnd = cloth(600);                    // the cloth's story is told: its heart is whole, its cord gone on
  // ---------- the dress's story: where the look rests, how high the water stands, how far the gold has gone
  const HEARTS = [[8,12,0.66,0.008,14.8,0.055,0],[7,12,0.258,0.008,14.8,-0.055,1],[9,13,0.192,0.117,16.1,0.097,0],[6,13,0.726,0.117,16.1,-0.097,1],[9,14,0.002,0.227,17.4,0.082,0],[6,14,0.917,0.227,17.4,-0.082,1],[6,16,0.575,0.446,20.1,-0.109,0],[9,16,0.343,0.446,20.1,0.109,1],[5,17,0.76,0.556,21.4,-0.172,0],[10,17,0.158,0.556,21.4,0.172,1],[6,18,0.234,0.666,22.7,-0.135,0],[9,18,0.685,0.666,22.7,0.135,1],[7,15,0.959,0.337,18.0,0.0,2],[7,20,0.959,0.224,24.0,0.0,2]];                    // along the strands: the square of the photograph each lies in (column, row), where in that square, its size in pixels, its lean, and whose it is (0 his, 1 hers, 2 both)
  for (const h of HEARTS) {
    const k = ((16 + h[1]) * 16 + h[0]) * 4, k2 = ((40 + h[1]) * 16 + h[0]) * 4;
    stBuf[k] = Math.round(h[2] * 255); stBuf[k + 1] = Math.round(h[3] * 255); stBuf[k + 2] = Math.round(h[4] / 24.5 * 255); stBuf[k + 3] = Math.round((h[5] / 1.6 + 0.5) * 255);
    stBuf[k2] = 255; stBuf[k2 + 1] = 1 | (h[6] === 1 ? 2 : 0) | (h[6] === 2 ? 4 : 0); stBuf[k2 + 2] = Math.floor(hsh(h[0] * 7.3 + h[1] * 3.1) * 255);
  }
  // the water rises over the dress and stays; the dress turns to gold in it; the letters write themselves; the strands come down
  const T_IN0 = 0.8, T_C0 = 2.0, T_C1 = 10.4, T_RISE = 10.8, T_FULL = 15.6, T_GOLD = 16.2, T_GOLD1 = 20.6, T_M = 21.4, T_S = 22.4, T_H = 24.6, T_ST = 25.9, T_ST1 = 33.2;
  const LEV = [[-9, -0.80], [T_RISE, -0.80], [T_FULL, 0.80], [T_FULL + 3, 1.70], [999, 1.70]];
  const FRT = [[-9, 0.275], [T_ST, 0.275], [27.3, 0.05], [32.6, -0.44], [T_ST1, -0.52], [999, -0.52]];
  const keyAt = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return a[1] + (b[1] - a[1]) * c01((t - a[0]) / (b[0] - a[0])); };
  const eased = (K, t) => { let v = 0; for (let k = -3; k <= 3; k++) v += keyAt(K, t + k * 0.2); return v / 7; };   // no corners in how it moves
  const wr = x => { x = c01(x); return x * x * (3 - 2 * x) * 0.35 + x * 0.65; };
  function dress(t, asp, vh) {   // vh: half the height of what is seen, in beads
    // the look: all of the dress while the water rises; then near, on the heart of it, as the gold comes and the letters are written; then all of it again as the strands go down the skirt
    const vw = vh * asp;
    const zFit = Math.max(0.50 / (2 * vw * 0.95), 0.935 / (2 * vh * 0.84)), zNear = Math.max(0.235 / (2 * vw), 0.29 / (2 * vh));
    const near = sm((t - 18.2) / 3.4) * (1 - sm((t - 26.6) / 4.2));
    const first = 1 - sm((t - 3.4) / 4.6);                                       // at the start a little nearer, on the collar where the sewing begins
    const z = Math.exp(Math.log(zFit) + Math.log(0.62) * first + (Math.log(zNear) - Math.log(zFit)) * near);
    const cam = [-0.002 * near, -0.021 + 0.200 * first + (0.236 + 0.021) * near];
    // the making: the two come down wound round each other, part at the collar, and sew downward, he the left of each row and she the right
    const top = cam[1] + vh * z + 0.05;
    const envW = y => y > 0.06 ? 0.100 + 0.028 * c01((0.37 - y) / 0.31) : Math.min(0.275, 0.070 + (0.013 - y) * 0.42);
    const sew = tt => {
      const x = c01((tt - T_C0) / (T_C1 - T_C0)), fr = 0.398 - 0.905 * (0.45 * x + 0.55 * x * x), w = envW(fr);
      return { fr, A: [-0.002 - w * (0.05 + 0.95 * (0.5 + 0.5 * Math.sin(tt * 6.2))), fr - 0.004], B: [-0.002 + w * (0.05 + 0.95 * (0.5 + 0.5 * Math.sin(tt * 6.2 + 1.9))), fr - 0.004] };
    };
    let A, B, TA, TB, la = 0.3, lb = 0.3, show = 0, made = 0.41;
    if (t < T_C0) {
      const e = sm((t - T_IN0) / (T_C0 - T_IN0)), wv = 0.022 * Math.sin(t * 5) * Math.sin(Math.PI * e), s0 = sew(T_C0);
      A = [-0.004 + (s0.A[0] + 0.004) * e + wv, top + (s0.A[1] - top) * e]; B = [0.004 + (s0.B[0] - 0.004) * e - wv, top + 0.012 + (s0.B[1] - top - 0.012) * e];
      TA = [A[0], A[1] + 0.05]; TB = [B[0], B[1] + 0.05];
      la = lb = 0.3 + 0.9 * (1 - e); show = sm((t - T_IN0) / 0.5);
    } else if (t < T_C1) {
      const n = sew(t), p0 = sew(t - 0.07);
      A = n.A; B = n.B; TA = [p0.A[0], n.fr + 0.006]; TB = [p0.B[0], n.fr + 0.006];
      la = 0.2 + 0.5 * Math.abs(Math.cos(t * 12.4)); lb = 0.2 + 0.5 * Math.abs(Math.cos(t * 12.4 + 1.9));
      show = 1; made = n.fr;
    } else {
      const e = sm((t - T_C1) / 2.4), wv = 0.026 * Math.sin(t * 2.6) * Math.sin(Math.PI * Math.min(1, e * 1.2)), n = sew(T_C1), out = [0.10, top + 0.06];
      A = lerp2(n.A, out, e); B = lerp2(n.B, [out[0] + 0.008, out[1] + 0.012], e); A[0] += wv; B[0] -= wv;
      const e2 = sm((t - T_C1 - 0.12) / 2.4);
      TA = lerp2(n.A, out, e2); TB = lerp2(n.B, out, e2); TA[1] -= 0.010 * e; TB[1] -= 0.010 * e;
      la = lb = 0.3 + 0.9 * e; show = 1 - sm((t - T_C1 - 1.9) / 0.5); made = -9;
    }
    const lev = t >= T_FULL + 3.6 ? 9 : eased(LEV, t);
    const ge = c01((t - T_GOLD) / (T_GOLD1 - T_GOLD)), gold = t >= T_GOLD1 ? 9 : 2.3 * (0.25 * ge + 0.75 * ge * ge);
    const fresh = sm((t - T_M) / 0.8) * (1 - sm((t - T_ST - 0.3) / 1.6));
    const front = t < T_ST - 0.7 ? 9 : t >= T_ST1 + 0.7 ? -9 : eased(FRT, t);
    return { cam, z, lev, gold, fresh, front, A, B, TA, TB, la, lb, show, made, pm: wr((t - T_M) / 2.4), ps: wr((t - T_S) / 2.4), ph: sm((t - T_H) / 1.2), sun: t < 34.4 ? -1 : c01((t - 34.4) / 3.0) };
  }
  gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, texSt);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 40, 16, 24, gl.RGBA, gl.UNSIGNED_BYTE, stBuf.subarray(40 * 16 * 4));
  gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, texSt);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 16, 16, 24, gl.RGBA, gl.UNSIGNED_BYTE, stBuf.subarray(16 * 16 * 4, 40 * 16 * 4));
  let dressEnd = dress(600, 1, 0.42);            // the dress's story is told: it stands in its water, gold, with its letters and its hearts
  // ---------- the kites' story: where each kite is at every moment, how its tail lies, where its string is held
  const KW = 0.50 / 32, KOY = -0.085 + 17 * KW, KC = [0, KOY], KAO = 0.069, KEXP = 1.6;      // the heart in the sky: its size (half a unit across) and its middle; from a kite's foot to where its sticks cross; how the tail's points crowd toward the kite
  const KCR = [216,218,219,221,223,224,226,227,228,230,231,232,234,235,236,238,238,240,240,241,242,243,244,244,244,244,244,245,245,244,244,244,243,242,241,240,239,238,236,235,233,231,230,228,226,224,222,220,218,215,214,211,209,208,205,203,202,200,199,197,195,193,192,191,191,190,188,187,186,186,185,184,184,185,185,185,185,186,186,186,186,187,188,190,190,192,193,194,196,197,199,200,202,204,206,209,211,213,215,217,219,221,223,225,227,229,231,232,234,236,237,238,240,240,241,242,242,242,243,242,242,242,242,241,241,240,239,238,237,236,234,233,231,230,228,227,225,224,222,220,218,216,215,213,211,209,208];   // the top of the near hills in the picture, every eighth column, counted up from its foot
  const KHX = 0.00088, KHY = 0.00119, KYB = -0.385 - 245 * KHY;   // what one dot of the picture is in the sky, across and up (the hills are drawn a little taller than they were); where its foot lies
  const hillJ = x => { const u = Math.min(KCR.length - 1.001, Math.max(0, (x / KHX + 580) / 8)), i = Math.floor(u); return KYB + KHY * (KCR[i] + (KCR[i + 1] - KCR[i]) * (u - i)); };
  // his way round the heart (hers is its mirror): from the foot of it up and round the left half and down into the cleft; there he turns, across her way, and goes up
  const kHeart = u => [-16 * Math.pow(Math.sin(u), 3) * KW, KOY + (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * KW];
  const KP = [], KPL = [0];
  let KI0 = 0;
  {
    const NP = 300, U1 = 0.372;
    for (let i = 0; i <= NP; i++) KP.push(kHeart(Math.PI - (Math.PI - U1) * i / NP));
    while (KP[KI0][0] > -0.040) KI0++;
    const a = KP[NP - 1], b = KP[NP], R = 0.027;
    let al = Math.atan2(b[1] - a[1], b[0] - a[0]), p = b;
    while (al < Math.PI / 2 - 1e-6) { const da = Math.min(0.004 / R, Math.PI / 2 - al); p = [p[0] + Math.cos(al + da / 2) * R * da, p[1] + Math.sin(al + da / 2) * R * da]; al += da; KP.push(p); }
    for (let i = 1; i <= 8; i++) KP.push([p[0] + 0.0006 * i, p[1] + 0.004 * i]);
    for (let i = 1; i < KP.length; i++) KPL.push(KPL[i - 1] + Math.hypot(KP[i][0] - KP[i - 1][0], KP[i][1] - KP[i - 1][1]));
  }
  const KLP = KPL[KPL.length - 1], KTL = KLP + 0.09, KL0 = KPL[KI0], KFA = [KP[KI0][0], KP[KI0][1] + KAO];   // a tail is as long as the way, and a little over: its end hangs below the heart
  const kAt = l => {
    l = Math.min(KLP, Math.max(0, l));
    let lo = 0, hi = KPL.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (KPL[m] <= l) lo = m; else hi = m; }
    const a = KP[lo], b = KP[hi], f = (l - KPL[lo]) / Math.max(1e-9, KPL[hi] - KPL[lo]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  // before the heart: up from behind its own hill, alone in the wind; thrown toward the other; round each other, slower and slower, until they are side by side and still
  const T_ORB = 12.0, T_SET = 15.4, T_HRT = 17.0, T_HRT1 = 29.4;
  const kKeys = (K, th0) => {
    for (let t = T_ORB; t < T_SET + 0.05; t += 0.1) {
      const x = c01((t - T_ORB) / (T_SET - T_ORB)), sx = 0.5 * (1 - (1 - x) * (1 - x)) + 0.5 * x * x * (3 - 2 * x), e = sm(x);
      const th = th0 + 3 * Math.PI * sx, rho = 0.085 + (Math.abs(KFA[0]) - 0.085) * e;
      K.push([t, rho * Math.cos(th), 0.04 + (KFA[1] - 0.04) * e + rho * Math.sin(th)]);
    }
    return K;
  };
  const KEYA = kKeys([[1.0, -0.225, -0.52], [2.6, -0.20, -0.26], [4.4, -0.14, 0.02], [5.6, -0.20, 0.10], [6.6, -0.25, 0.00], [7.3, -0.26, -0.17], [8.3, -0.17, -0.02], [9.3, -0.13, 0.12], [10.2, -0.17, 0.14], [11.2, -0.02, 0.03]], 0);
  const KEYB = kKeys([[1.9, 0.225, -0.52], [3.6, 0.19, -0.28], [5.2, 0.15, 0.04], [6.2, 0.21, 0.15], [7.4, 0.25, 0.11], [8.4, 0.24, -0.10], [9.4, 0.15, 0.03], [10.3, 0.19, 0.16], [11.3, 0.03, 0.10]], Math.PI);
  const kSpl = (K, t) => {
    const n = K.length;
    if (t <= K[0][0]) return [K[0][1], K[0][2]];
    if (t >= K[n - 1][0]) return [K[n - 1][1], K[n - 1][2]];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (K[m][0] <= t) lo = m; else hi = m; }
    const a = K[lo], b = K[hi], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
    const tan = (i, c) => i === 0 || i === n - 1 ? 0 : (K[i + 1][c] - K[i - 1][c]) / (K[i + 1][0] - K[i - 1][0]);
    const at = c => (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * tan(lo, c) + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * h * tan(hi, c);
    return [at(1), at(2)];
  };
  // alone, a kite is never still: how much it is shaken (none before it is up, none once they are together)
  const kShake = (w, t) => sm((t - (w ? 1.9 : 1.0) - 0.6) / 1.5) * (1 - sm((t - 11.4) / 3.6));
  const kPre = (w, t) => {
    const p = kSpl(w ? KEYB : KEYA, t), E = kShake(w, t), ph = w ? 2.1 : 0;
    return [p[0] + E * (0.018 * Math.sin(2.9 * t + ph) + 0.010 * Math.sin(5.3 * t + 2 * ph)), p[1] + E * 0.012 * Math.sin(3.7 * t + ph + 1)];
  };
  const kLen = t => { const x = c01((t - T_HRT) / (T_HRT1 - T_HRT)); return KL0 + (KLP - KL0) * (0.45 * x + 0.55 * x * x * (3 - 2 * x)); };
  // a kite at a moment: where its sticks cross, how its nose leans, where its foot is (the tail is tied there)
  const kPose = (w, t) => {
    const sg = w ? -1 : 1;
    if (t < T_HRT) {
      const p = kPre(w, t), vx = (kPre(w, t + 0.05)[0] - kPre(w, t - 0.05)[0]) / 0.1;
      // it leans the way it goes; and once, when the wind drops it, its nose goes right over
      const ang = Math.max(-1.1, Math.min(1.1, 1.9 * vx)) + kShake(w, t) * 0.22 * Math.sin(4.3 * t + (w ? 2.1 : 0)) - sg * 1.7 * Math.exp(-Math.pow((t - (w ? 8.25 : 7.15)) / 0.42, 2));
      return { pos: p, ang, bc: [p[0] - Math.sin(ang) * KAO, p[1] - Math.cos(ang) * KAO], l: KL0 };
    }
    // round the heart: its foot keeps to the line, its nose points the way it flies. She comes to the cleft a breath after him, and passes behind
    const l = kLen(w ? t - 0.32 * sm((t - (T_HRT1 - 3.4)) / 3.0) : t);
    const a = kAt(l - 0.012), b = kAt(l + 0.012), c = kAt(l);
    const ang = sg * Math.atan2(b[0] - a[0], b[1] - a[1]) * sm((t - T_HRT) / 1.1), bc = [sg * c[0], c[1]];
    return { pos: [bc[0] + Math.sin(ang) * KAO, bc[1] + Math.cos(ang) * KAO], ang, bc, l };
  };
  const kS = []; for (let i = 0; i < 64; i++) kS.push(KTL * Math.pow(i / 63, KEXP));
  const tailBuf = new Float32Array(256), kgBuf = new Uint8Array(48 * 64 * 4), tlA = new Float32Array(128), tlB = new Float32Array(128), tlT = new Float32Array(128);
  const wrapA = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  // a length of tail hanging from a place: it leaves the way it is led (b0), then falls, and the wind runs down it in waves. u0: how much of the tail lies before this place; i0: its first point here
  function kHang(ox, oy, b0, u0, i0, t, ph, out) {
    const bg = -Math.PI / 2 + 0.16 * Math.sin(0.8 * t + ph) + 0.09 * Math.sin(1.7 * t + 2 * ph), d0 = wrapA(b0 - bg);
    let x = ox, y = oy, prev = u0;
    for (let i = i0; i < 64; i++) {
      const s = kS[i], u = s - u0, ds = s - prev, be = bg + d0 * Math.exp(-Math.max(0, u - ds / 2) / 0.06);
      prev = s; x += Math.cos(be) * ds; y += Math.sin(be) * ds;
      const am = Math.min(0.028, 0.003 + 0.05 * u) * sm(u / 0.03) * (Math.sin(30 * s - 5.0 * t + ph) + 0.5 * Math.sin(53 * s - 8.3 * t + 1.3 * ph));
      out[2 * i] = x - Math.sin(be) * am; out[2 * i + 1] = y + Math.cos(be) * am;
    }
  }
  // a tail drawn after its kite along the heart: so much of it as the kite has flown lies on the line; the rest still hangs from the foot of the heart
  function kRope(w, l, t, ph, out) {
    const sg = w ? -1 : 1;
    let i = 0;
    for (; i < 64 && kS[i] <= l; i++) {
      const s = kS[i], c = kAt(l - s), a = kAt(l - s - 0.006), b = kAt(l - s + 0.006), tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const am = 0.0032 * sm(s / 0.06) * Math.sin(34 * s - 4.6 * t + ph);
      out[2 * i] = sg * (c[0] - (b[1] - a[1]) / tl * am); out[2 * i + 1] = c[1] + (b[0] - a[0]) / tl * am;
    }
    if (i < 64) { const a = kAt(0); kHang(sg * a[0], a[1], -Math.PI / 2 - sg * 0.5 * sm((l - 0.3) / 0.5), l, i, t, ph, out); }
  }
  function kites(t, asp, vh, beatNow) {   // vh: half the height of what is seen, in beads
    // the look: low and near at first, on the hills; then back and up, to hold the hills and all the sky the heart will need
    const vw = vh * asp, zFit = Math.max(0.36 / (vw * 0.97), 0.60 / (vh * 0.97));
    const first = 1 - sm((t - 2.0) / 7.0), z = zFit * Math.exp(Math.log(0.82) * first);
    const cyF = -0.665 + vh * zFit, cam = [0, cyF + (-0.688 + vh * zFit * 0.82 - cyF) * first];
    const pa = kPose(0, t), pb = kPose(1, t);
    for (let w = 0; w < 2; w++) {
      const P = w ? pb : pa, ph = w ? 2.1 : 0, out = w ? tlB : tlA;
      if (t < T_HRT) {
        kHang(P.bc[0], P.bc[1], Math.atan2(-Math.cos(P.ang), -Math.sin(P.ang)), 0, 0, t, ph, out);
        // it also remembers where the kite has been: the further down it, the longer ago
        for (let i = 1; i < 64; i++) { const s = kS[i], h = kPose(w, t - s / 0.85).bc, k = 1 - Math.exp(-s / 0.05); out[2 * i] += 0.7 * (h[0] - P.bc[0]) * k; out[2 * i + 1] += 0.3 * (h[1] - P.bc[1]) * k; }
        if (t > T_SET) { kRope(w, KL0, t, ph, tlT); const e = sm((t - T_SET) / (T_HRT - T_SET)); for (let i = 0; i < 128; i++) out[i] += (tlT[i] - out[i]) * e; }
      } else kRope(w, P.l, t, ph, out);
    }
    // whole, the heart beats with the great one
    const whole = sm((t - 29.3) / 1.6), bt = 1 + 0.022 * sm((t - 30.8) / 2.0) * beatNow;
    const big = (x, y) => [KC[0] + (x - KC[0]) * bt, KC[1] + (y - KC[1]) * bt];
    for (let i = 0; i < 64; i++) {
      const a = big(tlA[2 * i], tlA[2 * i + 1]), b = big(tlB[2 * i], tlB[2 * i + 1]);
      tailBuf[4 * i] = a[0]; tailBuf[4 * i + 1] = a[1]; tailBuf[4 * i + 2] = b[0]; tailBuf[4 * i + 3] = b[1];
    }
    // the small map of the sky: for each square, the first and the last length of each tail that passes within reach of it
    for (let k = 0; k < kgBuf.length; k += 4) { kgBuf[k] = 255; kgBuf[k + 1] = 0; kgBuf[k + 2] = 255; kgBuf[k + 3] = 0; }
    for (let w = 0; w < 2; w++) for (let i = 0; i < 63; i++) {
      const o = 4 * i + 2 * w, ax = tailBuf[o], ay = tailBuf[o + 1], bx = tailBuf[o + 4], by = tailBuf[o + 5], R = 0.020;
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + 0.42) * (48 / 0.84))), x1 = Math.min(47, Math.floor((Math.max(ax, bx) + R + 0.42) * (48 / 0.84)));
      const y0 = Math.max(0, Math.floor((Math.min(ay, by) - R + 0.52) * (64 / 1.08))), y1 = Math.min(63, Math.floor((Math.max(ay, by) + R + 0.52) * (64 / 1.08)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (y * 48 + x) * 4 + 2 * w; if (i < kgBuf[k]) kgBuf[k] = i; if (i > kgBuf[k + 1]) kgBuf[k + 1] = i; }
    }
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, texSt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 16, 0, 48, 64, gl.RGBA, gl.UNSIGNED_BYTE, kgBuf);
    // the two who hold the strings are never seen: only that they come down from their hills to one place, as their kites come together
    const xa = -0.225 + 0.219 * sm((t - 10.5) / 5.0);
    const A = big(pa.pos[0], pa.pos[1]), B = big(pb.pos[0], pb.pos[1]);
    return { cam, z, A, B, angA: pa.ang, angB: pb.ang, SA: [xa, hillJ(xa) - 0.015], SB: [-xa, hillJ(-xa) - 0.015], wound: sm((t - 12.6) / 3.0), whole,
      shim: t < 30.6 || t > 33.6 ? -1 : 1 - (t - 30.6) / 2.8, sep: Math.hypot(A[0] - B[0], A[1] - B[1]),
      drift: -(0.020 * t + 0.16 * sm((t - 4) / 9)), grass: 0.9 * t + 3.0 * sm((t - 4) / 9) };
  }
  let kitesEnd = null;                           // the kites' story is told: their heart hangs in the day, the two side by side above it
  // ---------- the oasis: the look, and the two butterflies. All of it follows from the seconds alone.
  // where each butterfly sits in its letter, across and up, each letter in its own square: the M's two posts and its two slopes; the S, from its top end round to its bottom end
  const MS = [[0, 0], [0, 0.25], [0, 0.5], [0, 0.75], [0, 1], [0.2, 0.74], [0.35, 0.545], [0.5, 0.35], [0.65, 0.545], [0.8, 0.74], [1, 1], [1, 0.75], [1, 0.5], [1, 0.25], [1, 0]];
  for (let j = 0; j < 13; j++) { const a = (j < 7 ? 30 + 40 * j : 50 - 40 * (j - 7)) * Math.PI / 180; MS.push([0.5 + 0.5 * Math.cos(a), (j < 7 ? 0.75 : 0.25) + 0.25 * Math.sin(a)]); }
  function garden(t, asp, vh) {   // vh: half the height of what is seen, in beads
    const vw = vh * asp, zFit = Math.max(0.44 / (vw * 0.97), 0.80 / (vh * 0.97));
    const z = zFit * (1 - 0.12 * (1 - sm((t - 0.5) / 8)));          // a little nearer at first
    const fly = (w, tt) => {
      const sg = w ? 1 : -1, e = sm((tt - 26) / 5.5), o = sm((tt - 30.5) / 1.2) * (1 - sm((tt - 33.2) / 1.8)), rest = sm((tt - 33.2) / 1.8), wa = 1 - 0.8 * e;
      let x = sg * (0.70 - 0.63 * e) + wa * (0.08 * Math.sin(tt * 1.3 + w * 2.1) + 0.03 * Math.sin(tt * 3.7 + w));
      let y = 0.28 + 0.08 * w - (0.47 + 0.08 * w) * e + wa * (0.06 * Math.sin(tt * 1.9 + w * 1.3) + 0.025 * Math.sin(tt * 4.9));
      const a = tt * 2.6 + w * Math.PI;
      x += (0.07 * Math.cos(a) - x) * o; y += (-0.19 + 0.045 * Math.sin(a) - y) * o;
      x += (sg * 0.045 - x) * rest; y += (-0.19 + 0.012 * Math.sin(tt * 2.2 + w * 2) - y) * rest;
      return [x, y];
    };
    // the letters. Each butterfly has its place in its letter, a flower it starts from, and its own second to leave
    const top = -0.80 + 2 * vh * zFit, hw = vw * zFit, low = sm((1.12 - top) / 0.2);          // low: a wide look with little sky
    const LH = 0.28, ly = Math.min(0.63, top - 0.19) - LH / 2, M = new Float32Array(112);
    let bx0 = 9, by0 = 9, bx1 = -9, by1 = -9;
    const at = (i, tt) => {
      const g = MS[i], h1 = (i * 0.618034 + 0.13) % 1, h2 = (i * 0.754877 + 0.41) % 1, h3 = (i * 0.569840 + 0.77) % 1, left = i < 15;
      const tx = (left ? -0.265 + 0.24 * g[0] : 0.095 + 0.17 * g[0]), ty = ly + LH * g[1];
      const sx = (left ? -0.40 + 0.36 * h1 : 0.04 + 0.36 * h1), sy = -0.62 + 0.50 * h2, d = 29.0 + 3.2 * h3, e = sm((tt - d) / 3.8), sw = Math.sin(Math.PI * e);
      const x = sx + (tx - sx) * e + sw * (left ? -1 : 1) * (0.05 + 0.07 * h2) + (1 - e) * 0.03 * Math.sin(tt * 2.3 + i) + 0.003 * Math.sin(tt * 1.7 + i * 2.4);
      const y = sy + (ty - sy) * (e * e * (3 - 2 * e) * 0.5 + e * 0.5) + (1 - e) * 0.02 * Math.sin(tt * 3.1 + i * 1.3) + 0.004 * Math.sin(tt * 2.1 + i * 1.9);
      return [x, y, sm((tt - d) / 0.7)];
    };
    for (let i = 0; i < 28; i++) {
      const a = at(i, t), b = at(i, t - 0.06), k = i * 4;
      M[k] = a[0]; M[k + 1] = a[1]; M[k + 2] = Math.max(-0.6, Math.min(0.6, (a[0] - b[0]) * 9)) + 0.07 * Math.sin(t * 1.3 + i * 2.2); M[k + 3] = a[2];
      if (a[2] > 0) { bx0 = Math.min(bx0, a[0]); bx1 = Math.max(bx1, a[0]); by0 = Math.min(by0, a[1]); by1 = Math.max(by1, a[1]); }
      else { M[k] = 50; M[k + 1] = 50; }
    }
    const sunX = -0.25 + low * (-Math.max(0.25, Math.min(1.15, hw - 0.12)) + 0.25), wide = low * Math.max(0, Math.min(0.42, hw - 0.45));
    const one = w => { const a = fly(w, t), b = fly(w, t - 0.06); return [a[0], a[1], Math.max(-0.7, Math.min(0.7, (a[0] - b[0]) * 9)), sm((t - 25.5) / 1.5)]; };
    return { cam: [0, -0.80 + vh * z], z, A: one(0), B: one(1), M, box: [bx0 - 0.045, by0 - 0.045, bx1 + 0.045, by1 + 0.045], sunX, wide };
  }
  let gardenEnd = null;                          // the oasis' story is told: the land is green, its letters stand in the sky
  // ---------- the snow: the look, the two walkers, and how far each has come. All of it follows from the seconds alone.
  // the heart they walk and the two ways in, as the shader has them (tools/geom23.py)
  const WG = {C:[0.15,0.095],R:0.19,C2:[-3.12385,2.38737],R2:4.18663,phi:-0.61086,psi:-0.72853,L1:0.49265,LH:1.08005,off:0.019,gEnd:[0.01417,-0.41264],rEnd:[0.0,-0.37137],gFin:[-0.01417,-0.41264],mid:[0.027,-0.035],gold:[{c:[-2.12313,1.47767],r:2.0,sg:1,a0:-1.61769,s0:0.0,len:0.6},{c:[-1.39694,-1.32993],r:0.9,sg:-1,a0:1.82390,s0:0.6,len:0.47},{c:[-0.99812,0.11607],r:0.6,sg:1,a0:-1.83991,s0:1.06999,len:0.42},{c:[-0.51779,-0.92880],r:0.55,sg:-1,a0:2.00168,s0:1.48999,len:0.43},{c:[-0.15683,0.05719],r:0.5,sg:1,a0:-1.92173,s0:1.91999,len:0.35}],rose:[{c:[1.94050,1.61499],r:2.0,sg:-1,a0:-1.48245,s0:0.0,len:0.6},{c:[1.33125,-1.22028],r:0.9,sg:1,a0:1.35913,s0:0.6,len:0.47},{c:[0.87286,0.20795],r:0.6,sg:-1,a0:-1.26023,s0:1.06999,len:0.42},{c:[0.45523,-0.80967],r:0.5,sg:1,a0:1.18135,s0:1.48999,len:0.39},{c:[0.09356,0.06878],r:0.45,sg:-1,a0:-1.18023,s0:1.88,len:0.27}],LG:2.26999,LR:2.15};
  // the two letters, as the shader has them: the M's corners and strokes, the S's two arcs
  const WT = {mp:[[-0.212,0.01699],[-0.212,0.157],[-0.15,0.06899],[-0.088,0.157],[-0.088,0.01699]],ms:[0,0.14,0.24764,0.35529],ml:[0.14,0.10764,0.10764,0.14],LM:0.49529,sa:[{c:[0.15,0.1225],r:0.0355,sg:1.0,a0:0.66322,s0:0.0,len:0.14374},{c:[0.15,0.0515],r:0.0355,sg:-1.0,a0:1.57079,s0:0.14374,len:0.14374}],LS:0.28749};
  const wLet = (w, s) => {                        // a place on a letter (0 the M, 1 the S)
    if (w) return wAlong(WT.sa, Math.max(0, Math.min(WT.LS, s)));
    let k = 3; for (let i = 0; i < 4; i++) if (s <= WT.ms[i] + WT.ml[i]) { k = i; break; }
    const e = Math.max(0, Math.min(1, (s - WT.ms[k]) / WT.ml[k])), a = WT.mp[k], b = WT.mp[k + 1];
    return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  };
  const wAlong = (way, s) => {                    // a place on a way in
    let a = way[way.length - 1];
    for (let i = 0; i < way.length; i++) if (s <= way[i].s0 + way[i].len) { a = way[i]; break; }
    const g = a.a0 + a.sg * (s - a.s0) / a.r;
    return [a.c[0] + a.r * Math.cos(g), a.c[1] + a.r * Math.sin(g)];
  };
  const wRound = (s, off) => {                    // a place on the way round the heart: from its point up the right side, over, and down the left; off: how far outside its line
    const h = Math.max(0, Math.min(WG.LH, s <= WG.LH ? s : 2 * WG.LH - s));
    const g = h < WG.L1 ? WG.psi + h / WG.R2 : WG.phi + (h - WG.L1) / WG.R, c = h < WG.L1 ? WG.C2 : WG.C, r = (h < WG.L1 ? WG.R2 : WG.R) + off;
    const x = Math.max(0, c[0] + r * Math.cos(g));
    return [s <= WG.LH ? x : -x, c[1] + r * Math.sin(g)];
  };
  const wIn = { hw: -1, g: 0, r: 0 };             // where each way in crosses the edge of what is seen
  function snow(t, asp, vh) {   // vh: half the height of what is seen, in beads
    const vw = vh * asp, zFit = Math.max(0.40 / (vw * 0.97), 0.64 / (vh * 0.97)), hw = vw * zFit;
    const z = zFit * (1 - 0.10 * (1 - sm((t - 0.5) / 9)));          // a little nearer at first
    if (Math.abs(hw - wIn.hw) > 1e-4) {
      wIn.hw = hw;
      for (const [k, way, L] of [["g", WG.gold, WG.LG], ["r", WG.rose, WG.LR]]) {
        let s = L; while (s > 0 && Math.abs(wAlong(way, s)[0]) < hw + 0.07) s -= 0.01;
        wIn[k] = Math.max(0, s);
      }
    }
    const T0 = 12.0, T1 = 27.4, T2 = 28.0, T3 = 31.2;               // they set off together; the heart is closed; they turn in; they stand
    const ease = x => { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 1.7); };
    const go2 = x => { x = Math.min(1, Math.max(0, x)); return 0.55 * x + 0.45 * sm(x); };
    const sG = tt => wIn.g + (WG.LG - wIn.g) * ease((tt - 0.4) / 10.3), sR = tt => wIn.r + (WG.LR - wIn.r) * ease((tt - 0.9) / 10.3);
    const sT = tt => 2 * WG.LH * go2((tt - T0) / (T1 - T0)), sF = tt => sm((tt - T2) / (T3 - T2));
    const raw = (w, tt) => {
      if (tt < T0) return w ? wAlong(WG.rose, sR(tt)) : wAlong(WG.gold, sG(tt));
      if (tt < T2) return wRound(sT(tt), w ? -WG.off : WG.off);
      const a = w ? WG.rEnd : WG.gFin, e = sF(tt), bx = w ? WG.mid[0] : -WG.mid[0];
      return [a[0] + (bx - a[0]) * e, a[1] + (WG.mid[1] - a[1]) * e];
    };
    const at = (w, tt) => { let x = 0, y = 0; for (let i = -2; i <= 2; i++) { const q = raw(w, tt + i * 0.09); x += q[0]; y += q[1]; } return [x / 5, y / 5]; };
    const one = w => {
      const a = at(w, t), b = at(w, t - 0.25), c = at(w, t + 0.08), o = at(1 - w, t);
      // it faces the way it walks; standing, it faces the other
      const dl = Math.hypot(o[0] - a[0], o[1] - a[1]) || 1, face = 0.004 + 0.02 * sm((t - T3 + 0.6) / 0.8);
      const hx = (c[0] - b[0]) + (o[0] - a[0]) / dl * face, hy = (c[1] - b[1]) + (o[1] - a[1]) / dl * face;
      const near = sm((t - 7.5) / 3.5), fl = 0.06 * Math.sin(t * 7.3 + w * 2) + 0.04 * Math.sin(t * 12.1 + w * 5);
      const lamp = 0.50 + 0.45 * near + fl * (1 - 0.7 * near) + 0.40 * Math.exp(-Math.pow((t - 11.5) / 0.6, 2)) + 0.15 * sm((t - T3) / 2.5);
      return [a[0], a[1], Math.atan2(hy, hx), lamp];
    };
    // standing, a spark leaves each lamp, flies to its half of the heart and writes a letter into the snow: his an M, hers an S
    const L0 = T3 + 0.5, L1 = L0 + 1.0, L2 = L1 + 3.3, A = one(0), B = one(1);
    const wr = x => { x = Math.min(1, Math.max(0, x)); return 0.7 * x + 0.3 * sm(x); };
    const spark = (w, k) => {
      const upto = (w ? WT.LS : WT.LM) * wr((t - L1) / (L2 - L1));
      if (t >= L1) return [wLet(w, upto), upto];
      const h = k[2], from = [k[0] + 0.024 * Math.cos(h) + 0.006 * Math.sin(h), k[1] + 0.024 * Math.sin(h) - 0.006 * Math.cos(h)], to = wLet(w, 0), e = sm((t - L0) / (L1 - L0)), up = 0.05 * Math.sin(Math.PI * e);
      return [[from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e + up], 0];
    };
    const s0 = spark(0, A), s1 = spark(1, B), sb = sm((t - L0) / 0.3) * (1 - sm((t - L2) / 0.8)) * (0.85 + 0.15 * Math.sin(t * 23));
    const whole = sm((t - T3 - 0.2) / 2.6), rt = (t - T3 - 1.6) % 11;
    const beat = Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6);
    return { cam: [0, -0.075], z, A, B, L: [s0[1], s1[1], sb, 0.70 + 0.30 * sm((t - L2) / 1.5)], S: [s0[0][0], s0[0][1], s1[0][0], s1[0][1]], P: [sG(t), sR(t), t < T0 ? 0 : sT(t), sF(t)],
      E: [sm((t - 13.5) / 8.5), whole, t > T3 + 1.6 && rt < 3.2 ? 2 * WG.LH * rt / 3.2 : -1, beat * sm((t - T3 - 1.5) / 2.5)] };
  }
  // ---------- the hot chocolate: the look, the jug and what it pours, the mugs, the two steams, the letters. All of it follows from the seconds alone.
  const QCX = 0.15, QY0 = -0.326, QHS = 0.8, QHY = 0.22, QPH = 0.23, QTOP = -0.32;     // as the shader has them (QTOP: a mug's mouth)
  const qTip = a => [QPH * (0.298 * Math.cos(a) - 0.60 * Math.sin(a)), QPH * (0.298 * Math.sin(a) + 0.60 * Math.cos(a))];   // from where the jug is held to the tip of its lip, when it is tipped by a (facing right)
  const qMap = q => [q[0] * QHS, q[1] * QHS + QHY];      // from the measure of the heart in the snow to the steam's heart
  function chocolate(t, asp, vh) {   // vh: half the height of what is seen, in beads
    const vw = vh * asp, zFit = Math.max(0.36 / (vw * 0.97), 0.58 / (vh * 0.97));
    const far = sm((t - 10.5) / 7.5);                                // nearer the tray at first; then the look rises with the steam
    const z = zFit * (0.97 + 0.03 * far), cam = [0, -0.17 + 0.13 * far];
    // the jug comes down from above, facing left, fills his mug, turns round, fills hers, and leaves the way it came.
    // Each line: when; the tip of its lip (x, y); how far it is tipped; which way it faces
    const A1 = 3.4, B1 = 5.9, A2 = 8.1, B2 = 10.6, TX = QCX - 0.012, up = cam[1] + vh * zFit + 0.40;
    const keys = [[0.9, -TX, up, 0, -1], [2.8, -TX, -0.02, 0, -1], [A1, -TX, -0.19, -1.15, -1], [B1, -TX, -0.19, -1.15, -1], [6.6, -TX, -0.02, -0.12, -1],
      [7.5, TX, -0.02, -0.12, 1], [A2, TX, -0.19, -1.15, 1], [B2, TX, -0.19, -1.15, 1], [11.3, TX, -0.02, 0, 1], [13.4, TX, up, 0, 1]];
    let k = 0; while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
    const ka = keys[k], kb = keys[k + 1], ke = sm((t - ka[0]) / (kb[0] - ka[0])), mixk = i => ka[i] + (kb[i] - ka[i]) * ke;
    const tilt = mixk(3), face = mixk(4), tip = [mixk(1), mixk(2)];
    const off = qTip(tilt), sway = 0.004 * Math.sin(t * 2.3);
    const D = [tip[0] - face * off[0], tip[1] - off[1] + sway, tilt, t > 0.9 && t < 13.4 ? 1 : 0];
    const fG = Math.min(1, Math.max(0, (t - A1 - 0.17) / (B1 - A1))), fR = Math.min(1, Math.max(0, (t - A2 - 0.17) / (B2 - A2)));
    // what it pours: a thin stream, which takes a moment to fall and a moment to end
    let P = [0, 0, 0, 0];
    for (const [a, b, f] of [[A1, B1, fG], [A2, B2, fR]]) if (t > a && t < b + 0.4) {
      const top = tip[1] + sway - (t > b ? 5 * (t - b) * (t - b) : 0), foot = Math.max(QTOP - 0.003 - ((1 - f) * 0.080 + 0.0045), tip[1] - 5 * (t - a) * (t - a));
      if (top > foot) P = [tip[0], top, foot, 1];
    }
    // the steam of each mug comes with the chocolate; then the two lean to each other, and meet at the heart's point
    const stG = sm((t - A1 - 0.9) / 2.6), stR = sm((t - A2 - 0.9) / 2.6), lean = sm((t - 12.4) / 3.8);
    const T0 = 16.5, T1 = 26.5, go2 = x => { x = Math.min(1, Math.max(0, x)); return 0.55 * x + 0.45 * sm(x); };
    const upto = (WG.LH + 0.10) * go2((t - T0) / (T1 - T0)), head = qMap(wRound(Math.min(upto, WG.LH), 0));
    const hb = sm((t - T0) / 0.4) * (1 - sm((t - T1 + 0.2) / 0.6)) * (0.8 + 0.2 * Math.sin(t * 19));
    const meet = Math.exp(-Math.pow((t - 16.3) / 0.5, 2)) + Math.exp(-Math.pow((t - T1 - 0.1) / 0.55, 2)), K = qMap(wRound(t < 21 ? 0 : WG.LH, 0));
    const whole = sm((t - T1 - 0.1) / 2.4);
    // then a mote rises from each mug into the half of the heart above it, and writes a letter there: his an M, hers an S
    const L0 = T1 + 0.8, L1 = L0 + 1.4, L2 = L1 + 3.4;
    const wr = x => { x = Math.min(1, Math.max(0, x)); return 0.7 * x + 0.3 * sm(x); };
    const mote = w => {
      const upl = (w ? WT.LS : WT.LM) * wr((t - L1) / (L2 - L1));
      if (t >= L1) return [qMap(wLet(w, upl)), upl];
      const from = [w ? QCX : -QCX, QY0 + 0.008], to = qMap(wLet(w, 0)), e = sm((t - L0) / (L1 - L0));
      return [[from[0] + (to[0] - from[0]) * e + (w ? 0.022 : -0.022) * Math.sin(Math.PI * e), from[1] + (to[1] - from[1]) * e], 0];
    };
    const m0 = mote(0), m1 = mote(1), mb = sm((t - L0) / 0.3) * (1 - sm((t - L2) / 0.8)) * (0.85 + 0.15 * Math.sin(t * 23));
    const beat = Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6);
    return { cam, z, D, P, F: [fG, fR, stG, stR], S: [lean, upto, whole, beat * sm((t - T1 - 1.5) / 2.5)], H: [head[0], head[1], hb, meet], K, face,
      L: [m0[1], m1[1], mb, 0.72 + 0.28 * sm((t - L2) / 1.5)], M: [m0[0][0], m0[0][1], m1[0][0], m1[0][1]] };
  }
  // ---------- the ink: the look, the two quills, how much is written. All of it follows from the seconds alone.
  const IHS = 0.72, IHY = 0.17, ILS = 1.4;                // as the shader has them
  const iMap = q => [q[0] * IHS, q[1] * IHS + IHY];       // from the measure of the heart in the snow to the sheet
  const iLet = (w, s) => { const q = wLet(w, s), cx = w ? 0.15 : -0.15, cy = 0.087; return iMap([cx + (q[0] - cx) * ILS, cy + (q[1] - cy) * ILS]); };   // a place on a letter as it is written on the sheet
  const iTrack = (keys, t) => {                           // where a quill is between the places it is told to be: each line is when, x, y, how high, which way it lies
    let k = 0; while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
    const a = keys[k], b = keys[k + 1], e = sm((t - a[0]) / (b[0] - a[0]));
    return [1, 2, 3, 4].map(i => a[i] + (b[i] - a[i]) * e);
  };
  function ink(t, asp, vh) {   // vh: half the height of what is seen, in beads
    const vw = vh * asp, zFit = Math.max(0.37 / (vw * 0.97), 0.62 / (vh * 0.97)), out = vw * zFit + 0.10;
    const far = sm((t - 9.5) / 5);                                  // nearer the wells and the letters at first; then the whole sheet
    const z = zFit * (0.93 + 0.07 * far), cam = [0, 0.13 - 0.07 * far];
    const M0 = 3.8, M1 = 7.0, S0 = 6.6, S1 = 9.8, K0 = 12.9, T0 = 13.4, T1 = 23.4, R0 = 24.3, R1 = 26.9;
    const wr = x => { x = Math.min(1, Math.max(0, x)); return 0.7 * x + 0.3 * sm(x); };
    const go2 = x => { x = Math.min(1, Math.max(0, x)); return 0.55 * x + 0.45 * sm(x); };
    const uM = WT.LM * wr((t - M0) / (M1 - M0)), uS = WT.LS * wr((t - S0) / (S1 - S0)), uH = WG.LH * go2((t - T0) / (T1 - T0));
    const mS = iLet(0, 0), mE = iLet(0, WT.LM), sS = iLet(1, 0), sE = iLet(1, WT.LS), pt = iMap(wRound(0, 0)), dip = iMap(wRound(WG.LH, 0));
    const WX = 0.20, WY = 0.60, AG = -1.850, AR = -1.292, AG2 = -4.503, AR2 = 1.361, NB = 0.0015;      // the wells; the way his quill lies as he holds it, and hers (at first hanging down from its nib; then, as the heart's sides part, each swings outward and up, so that the letters are not hidden when the heart closes); how near the middle line each nib comes
    // his quill: in from the left, into the gold, the M, into the gold again, to the heart's point, up its left side to the dip, and down to lie under the heart
    const gk = [[0.8, -out, 0.42, 1, AG], [2.2, -WX, WY, 0.8, AG], [2.5, -WX, WY, 0, AG], [2.9, -WX, WY, 0.7, AG], [M0 - 0.1, mS[0], mS[1], 0, AG], [M1, mE[0], mE[1], 0, AG], [M1 + 0.3, mE[0], mE[1], 0.5, AG],
      [8.2, -WX, WY, 0.8, AG], [8.5, -WX, WY, 0, AG], [8.9, -WX, WY, 0.7, AG], [10.5, -0.035, pt[1] - 0.005, 0.5, AG], [12.4, -0.035, pt[1] - 0.005, 0.5, AG], [K0, -NB, pt[1], 0, AG], [T0, -NB, pt[1], 0, AG],
      [T0 + 4.0, -NB, pt[1], 0, AG2], [T1, -NB, dip[1], 0, AG2], [T1 + 0.5, -NB, dip[1], 0, AG2], [R0, -0.03, dip[1] - 0.01, 0.6, AG2], [R1, 0.150, -0.470, -1, -3.962]];
    // her quill: in from the right, into the rose, the S, into the rose again, to the heart's point, up its right side, and down to lie across his
    const rk = [[3.6, out, 0.42, 1, AR], [5.0, WX, WY, 0.8, AR], [5.3, WX, WY, 0, AR], [5.7, WX, WY, 0.7, AR], [S0 - 0.1, sS[0], sS[1], 0, AR], [S1, sE[0], sE[1], 0, AR], [S1 + 0.3, sE[0], sE[1], 0.5, AR],
      [11.0, WX, WY, 0.8, AR], [11.3, WX, WY, 0, AR], [11.7, WX, WY, 0.7, AR], [12.5, 0.035, pt[1] - 0.005, 0.5, AR], [K0, NB, pt[1], 0, AR], [T0, NB, pt[1], 0, AR],
      [T0 + 4.0, NB, pt[1], 0, AR2], [T1, NB, dip[1], 0, AR2], [T1 + 0.5, NB, dip[1], 0, AR2], [R0 + 0.25, 0.03, dip[1] - 0.01, 0.6, AR2], [R1 + 0.25, -0.150, -0.470, -1, 0.820]];
    const A = iTrack(gk, t), B = iTrack(rk, t);
    if (t > M0 && t < M1) { const q = iLet(0, uM); A[0] = q[0]; A[1] = q[1]; }
    if (t > S0 && t < S1) { const q = iLet(1, uS); B[0] = q[0]; B[1] = q[1]; }
    if (t > T0 && t < T1) { const q = iMap(wRound(uH, 0)); A[0] = -Math.max(q[0], NB); A[1] = q[1]; B[0] = Math.max(q[0], NB); B[1] = q[1]; }
    // a held quill is never quite still
    const still = 1 - sm((t - R0) / (R1 - R0));
    for (const [Q, ph] of [[A, 0], [B, 2.1]]) { const hi = Math.max(Q[2], 0); Q[0] += 0.004 * hi * Math.sin(t * 2.1 + ph); Q[1] += 0.003 * hi * Math.cos(t * 1.7 + ph); Q[3] += 0.045 * still * Math.sin(t * 1.3 + ph); }
    const since = (a, b) => t >= b ? t - b : t >= a ? t - a : 99;
    const whole = sm((t - T1 - 0.8) / 2.6);
    const beat = Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6);
    return { cam, z, A: [A[0], A[1], A[3], A[2]], B: [B[0], B[1], B[3], B[2]], L: [uM, uS, uH, whole],
      E: [sm((t - K0) / 0.9), sm((t - T1) / 0.9), beat * sm((t - T1 - 2.5) / 2.5), 1 - sm((t - T1 - 0.5) / 4)],
      D: [since(2.5, 8.5), since(5.3, 11.3), 1 - sm((t - M1) / 5), 1 - sm((t - S1) / 5)] };
  }
  // ---------- the bloom: the look, where the drop is, how the stone heart mends, how much has grown, how much is written, how far the bloom has run. All of it follows from the seconds alone.
  const BFY = -0.47, BTOP = 0.04, BFCY = 0.25;         // as the shader has them: the height of the stem's foot; how high its tip comes to stand; the height of the flower's middle
  function bloom(t, asp, vh) {   // vh: half the height of what is seen, in beads
    // the look: close on the heart, and from second 23 drawing back and up, until the galaxy over it is in it too
    const vw = vh * asp, z0 = Math.max(0.37 / (vw * 0.97), 0.68 / (vh * 0.97)), pull = sm((t - 23.0) / 8.5), z = z0 * (1 + 0.62 * pull), cam = [0, -0.03 + 0.47 * pull];
    // the drop comes into view from above, falls ever faster, passes through the heart's pieces (at TH) and strikes the ground (at TS)
    const T1 = 1.0, TS = 5.0, f = Math.min(1, Math.max(0, (t - T1) / (TS - T1))), y0 = -0.03 + vh * z0 + 0.10, yT = BFY + 0.050;
    const TH = T1 + (TS - T1) * Math.pow((y0 - BFCY - 0.03) / (y0 - yT), 1 / 1.7);
    const drop = [0.014 * Math.sin(t * 1.9) * (1 - f), y0 + (yT - y0) * Math.pow(f, 1.7), 1 - sm((t - TS) / 0.07), t - TS];
    const tip = BFY + (BTOP - BFY) * sm((t - 6.2) / 6.0);
    const M0 = 17.8, M1 = 20.6, S0 = 20.3, S1 = 23.1;
    const wr = x => { x = Math.min(1, Math.max(0, x)); return 0.7 * x + 0.3 * sm(x); };
    const whole = sm((t - 30.0) / 2.6);
    const beat = Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6);
    return { cam, z, A: drop, G: [tip, sm((t - 9.8) / 2.8), sm((t - 10.4) / 2.8), 0.75 + 0.25 * sm((t - 12.4) / 6.0)],
      L: [WT.LM * wr((t - M0) / (M1 - M0)), WT.LS * wr((t - S0) / (S1 - S0)), whole, beat * sm((t - 31.0) / 2.5)],
      E: [sm((t - 8.5) / 12.0), 0.60 * sm((t - 5.8) / 15) + 3.4 * sm((t - 22.0) / 7.0), sm((t - TS) / 0.6), sm((t - 11.3) / 1.0)],
      S: [1 - sm((t - TH) / 4.2), sm((t - TH - 1.6) / 3.2), 1.3 * sm((t - 12.4) / 5.0), 0],
      W: [2.5 * sm((t - 21.5) / 10.0), sm((t - 25.5) / 5.5), pull, sm((t - 23.5) / 5.0)],
      X: [t > TH ? Math.exp(-(t - TH) * 2.2) : 0, t - TH, 0, 0] };
  }
  // ---------- the seahorses: the look, where each one is and how it leans, how its tail lies, the light that runs out, how much is written. All of it follows from the seconds alone.
  const YSZ = 0.550, YHC = [0.000, -0.105], YN = 26, YLT = 0.86, YLC = [0.150, 0.465], YFL = -0.60;   // as the shader has them
  // the seahorse of the photograph, in its own measure: the tip of its snout, the top of its crest, the middle of its curled tail; how far each leans back in the heart
  const YSN = [0.27500, 0.05500], YCR = [0.09800, 0.40200], YCO = [-0.02200, -0.40500], YPHI = 0.41888;
  // its tail, a chain from the root: where it begins and which way; how long a link is; how each joint turns as the photograph has it (curled), and as it lies in the heart (reaching for the other's, with the same curl at its end)
  const YR0 = [-0.09243, -0.17207], YA0 = -2.13066, YSEG = 0.028289;
  const YDR = [0.0000, 0.0570, 0.0841, -0.0020, 0.0724, 0.1854, 0.1136, 0.2263, 0.1538, 0.2356, 0.2048, 0.2763, 0.2453, 0.2755, 0.3484, 0.3382, 0.4605, 0.4325, 0.3627, 0.5594, 0.5572, 0.6521, 0.7682, 1.0137, 1.2251];
  const YDH = [0.0000, 0.0570, 0.1076, 0.1076, 0.1076, 0.1076, 0.1076, 0.1076, 0.1076, 0.0105, 0.0105, 0.0105, 0.0105, 0.0105, 0.0105, 0.0105, 0.0105, 0.0105, 0.0105, 0.5594, 0.5572, 0.6521, 0.7682, 1.0137, 1.2251];
  const ySpine = new Float32Array(YN * 3);
  function yPose(curl, t) {   // curl: 0 the tail is curled as in the photograph, 1 it reaches for the other's
    let x = YR0[0], y = YR0[1], a = YA0;
    for (let i = 0; i < YN; i++) {
      ySpine[i * 3] = x; ySpine[i * 3 + 1] = y; ySpine[i * 3 + 2] = 0;
      if (i > 0) a += YDR[i] + (YDH[i] - YDR[i]) * curl + 0.022 * Math.sin(t * 1.15 - i * 0.45) * Math.min(1, Math.max(0, (i - 2) / 6)) * (1 - 0.6 * curl);
      x += YSEG * Math.cos(a); y += YSEG * Math.sin(a);
    }
    return ySpine;
  }
  // where a place of a seahorse is in the scene; and where its middle must be for that place to lie at a point
  const yAt = (pos, lean, l, mir) => { const c = Math.cos(lean), s = Math.sin(lean), x = mir ? -l[0] : l[0]; return [pos[0] + YSZ * (x * c - l[1] * s), pos[1] + YSZ * (x * s + l[1] * c)]; };
  const yPut = (at, lean, l) => { const o = yAt([0, 0], lean, l, false); return [at[0] - o[0], at[1] - o[1]]; };
  const YBX = -0.13;                                                                    // where the blade of grass stands that he holds
  const yG0 = yPut([YBX - 0.004, YFL + 0.19], 0, YCO), yG1 = yPut([-0.035, -0.10], 0, YSN), yGH = yPut([-0.002, YHC[1] + YSZ * 0.2920], YPHI, YSN);
  function seahorses(t, asp, vh) {   // vh: half the height of what is seen, in beads
    const vw = vh * asp, z = Math.max(0.345 / (vw * 0.97), 0.74 / (vh * 0.97));
    const bell = x => Math.exp(-x * x);
    // he holds his blade of grass until second 6.2, then swims up; she has been drifting down out of the light since second 2; by 11.5 they are face to face
    const ga = sm((t - 6.2) / 5.3), ra = sm((t - 2.0) / 9.2), join = sm((t - 14.0) / 4.6), curl = sm((t - 15.6) / 3.4), free = 1 - join;
    let gx = yG0[0] + (yG1[0] - yG0[0]) * ga + 0.035 * Math.sin(ga * Math.PI), gy = yG0[1] + (yG1[1] - yG0[1]) * ga;
    let rx = 0.30 + (-yG1[0] - 0.30) * ra + 0.055 * Math.sin(ra * Math.PI * 2), ry = 1.22 + (yG1[1] - 1.22) * ra;
    gx += 0.004 * Math.sin(t * 0.75) * (1 - ga); gy += 0.012 * Math.sin(t * 1.3) * free * (0.25 + 0.75 * ga); ry += 0.014 * Math.sin(t * 1.2 + 2) * free;
    const up = 0.03 * Math.sin(join * Math.PI);
    gx += (yGH[0] - gx) * join; gy += (yGH[1] - gy) * join + up; rx += (-yGH[0] - rx) * join; ry += (yGH[1] - ry) * join + up;
    // how each leans: forward as it swims; a nod to the other (he first, she after); back, in the heart
    const gl_ = (-0.20 * Math.sin(ga * Math.PI) - 0.22 * bell((t - 12.5) / 0.42) + 0.030 * Math.sin(t * 0.9)) * free + YPHI * join;
    const rl = (0.16 * Math.sin(ra * Math.PI) + 0.22 * bell((t - 13.2) / 0.42) + 0.030 * Math.sin(t * 0.8 + 1)) * free - YPHI * join;
    const one = sm((t - 18.2) / 1.6), whole = sm((t - 27.6) / 2.6);
    const beat = (Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6)) * sm((t - 29.0) / 2.5);
    // the letters, and the spark that writes each: it leaves its seahorse's crest, rises to where the letter begins, writes it and goes out
    const M0 = 22.6, M1 = 25.4, S0 = 25.1, S1 = 27.9;
    const wr = x => { x = Math.min(1, Math.max(0, x)); return 0.7 * x + 0.3 * sm(x); };
    const lm = WT.LM * wr((t - M0) / (M1 - M0)), ls = WT.LS * wr((t - S0) / (S1 - S0));
    const crest = yAt(yGH, YPHI, YCR, false);
    const spark = (w, s, t0, t1) => {
      if (t < t0 - 1.0 || t > t1 + 0.25) return [0, -9];
      const sd = w ? 1 : -1, q = wLet(w, s), to = [YHC[0] + sd * YLC[0] + (q[0] - sd * 0.15) * YLT, YHC[1] + YLC[1] + (q[1] - 0.087) * YLT], from = [-sd * crest[0], crest[1]], k = sm((t - (t0 - 1.0)) / 1.0);
      return [from[0] + (to[0] - from[0]) * k + sd * 0.03 * Math.sin(k * Math.PI), from[1] + (to[1] - from[1]) * k];
    };
    const sM = spark(0, lm, M0, M1), sS = spark(1, ls, S0, S1);
    return { cam: [0, -0.12 + 0.14 * sm((t - 4.0) / 14.0)], z, V: [z * vw, z * vh, 0.04 + z * vh + 0.2 * Math.max(0, z * vw * 2.12 / 0.67123 - (z * vh * 2 + 0.24))], spine: yPose(curl, t),
      A: [gx, gy, gl_, 0.15 + 0.50 * one + 0.20 * whole + 0.30 * beat], B: [rx, ry, rl, 0.15 + 0.50 * one + 0.20 * whole + 0.30 * beat],
      G: [t > 19.0 ? (t - 19.0) * 0.50 : 0, sm((t - 19.6) / 4.5), one, YBX], M: [sM[0], sM[1], sS[0], sS[1]], L: [lm, ls, whole, beat] };
  }
  function resize() {
    const r = root.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(r.height);
    if (!W || !H) { W = 0; return; }
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    const w = Math.round(W * DPR), h = Math.round(H * DPR);
    if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
    gl.viewport(0, 0, w, h);
    stage.resize(w, h);
    setArc(W / H);
    clothEnd = cloth(600);
    dressEnd = dress(600, W / H, 0.6 / Math.hypot(1, W / H));
    kitesEnd = kites(600, W / H, 0.6 / Math.hypot(1, W / H), 0);
    gardenEnd = garden(600, W / H, 0.6 / Math.hypot(1, W / H));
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
    const h = Math.exp(lh);
    const g = Math.pow(Math.min(1, Math.max(0, (h - h0) / (h1 - h0))), 1.45);
    const out = sm((e - 0.86) / 0.14);                       // 1 when the whole heart is in view
    const beat = 1 + out * 0.018 * (Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6));
    const hx = dots[HOME][0] * beat, hy = (dots[HOME][1] - HCY) * beat + HCY;
    const cx = hx + (0 - hx) * g, cy = hy + (HCY - 0.06 - hy) * g;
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
      inst[k + 4] = i === HOME ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
      let ds = Math.abs(i / N - sweep); ds = Math.min(ds, 1 - ds);
      let b = out * (0.75 * Math.exp(-ds * ds * 900) + 0.10 * Math.sin(clock * 2.3 + i * 2.4));
      if (i === HOME) b += out * (0.9 + 0.3 * Math.sin(clock * 1.1 + 2));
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
    const lk = lakeEnd, ct = clothEnd, dr = dressEnd, kt = kitesEnd || (kitesEnd = kites(600, asp, 0.42, 0)), gd = gardenEnd || (gardenEnd = garden(600, asp, 0.42)), sn = snow(600, asp, 0.6 / Math.hypot(1, asp)), cf = chocolate(600, asp, 0.6 / Math.hypot(1, asp)), ik = ink(600, asp, 0.6 / Math.hypot(1, asp)), bl = bloom(600, asp, 0.6 / Math.hypot(1, asp)), sh = seahorses(40 + Math.min(clock, 560), asp, 0.6 / Math.hypot(1, asp));
    gl.disable(gl.BLEND);
    const covered = Math.hypot(h * asp, h) + Math.hypot(cx - hx, cy - hy) < RAD * 0.97;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texN);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texH);
    for (let i = 0; i < picTex.length; i++) { gl.activeTexture(gl.TEXTURE0 + picUnit(i)); gl.bindTexture(gl.TEXTURE_2D, picTex[i]); }
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, texGl); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, texIx);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, texSt);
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
    gl.uniform2f(P_DOT.u.uSide, SIDE[0], SIDE[1]);
    gl.uniform1f(P_DOT.u.uS, 600);
    gl.uniform1f(P_DOT.u.uW, 600);
    const st = skyEnd;
    gl.uniform3f(P_DOT.u.uSun, st.sun[0], st.sun[1], st.rs); gl.uniform3f(P_DOT.u.uMoon, st.moon[0], st.moon[1], st.rm);
    gl.uniform4f(P_DOT.u.uC, st.th, st.ecl, st.dia, 600);
    gl.uniform4fv(P_DOT.u.uLan, lanBuf);
    gl.uniform1i(P_DOT.u.uGl, 9); gl.uniform1i(P_DOT.u.uIx, 10);
    gl.uniform4f(P_DOT.u.uPA, lk.A[0], lk.A[1], lk.sa, lk.la); gl.uniform4f(P_DOT.u.uPB, lk.B[0], lk.B[1], lk.sb, lk.lb);
    gl.uniform4f(P_DOT.u.uLk, 600, lk.meet, lk.full, lk.fin);
    gl.uniform1i(P_DOT.u.uSt, 11);
    gl.uniform4f(P_DOT.u.uNA, ct.A[0], ct.A[1], ct.la, ct.show); gl.uniform4f(P_DOT.u.uNB, ct.B[0], ct.B[1], ct.lb, ct.show);
    gl.uniform4f(P_DOT.u.uArc, arc[0], arc[1], arc[2], arc[3]);
    gl.uniform4f(P_DOT.u.uTh, ct.sA, ct.sB, ct.cord, T_KNOT + 0.9);
    gl.uniform4f(P_DOT.u.uCl, 600, 1, Math.pow(Math.max(0, Math.sin(clock * 1.9)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(clock * 1.9 - 0.5)), 6), H > W ? 1 : 0);
    gl.uniform4f(P_DOT.u.uDrC, dr.cam[0], dr.cam[1], dr.z, 600);
    gl.uniform4f(P_DOT.u.uDrW, dr.lev, dr.gold, dr.fresh, dr.front);
    gl.uniform4f(P_DOT.u.uDrA, dr.A[0], dr.A[1], dr.la, dr.show); gl.uniform4f(P_DOT.u.uDrB, dr.B[0], dr.B[1], dr.lb, dr.show);
    gl.uniform4f(P_DOT.u.uDrT, dr.TA[0], dr.TA[1], dr.TB[0], dr.TB[1]); gl.uniform4f(P_DOT.u.uDrM, dr.made, 0, 0, 0);
    gl.uniform4f(P_DOT.u.uDrL, dr.pm, dr.ps, dr.ph, dr.sun);
    gl.uniform4f(P_DOT.u.uKC, kt.cam[0], kt.cam[1], kt.z, 600);
    gl.uniform4f(P_DOT.u.uGC, gd.cam[0], gd.cam[1], gd.z, 600);
    gl.uniform4f(P_DOT.u.uWC, sn.cam[0], sn.cam[1], sn.z, 600);
    gl.uniform4f(P_DOT.u.uWA, sn.A[0], sn.A[1], sn.A[2], sn.A[3]); gl.uniform4f(P_DOT.u.uWB, sn.B[0], sn.B[1], sn.B[2], sn.B[3]);
    gl.uniform4f(P_DOT.u.uWP, sn.P[0], sn.P[1], sn.P[2], sn.P[3]); gl.uniform4f(P_DOT.u.uWE, sn.E[0], sn.E[1], sn.E[2], sn.E[3]);
    gl.uniform4f(P_DOT.u.uWL, sn.L[0], sn.L[1], sn.L[2], sn.L[3]); gl.uniform4f(P_DOT.u.uWS, sn.S[0], sn.S[1], sn.S[2], sn.S[3]);
    gl.uniform4f(P_DOT.u.uQC, cf.cam[0], cf.cam[1], cf.z, 600);
    gl.uniform4f(P_DOT.u.uQD, cf.D[0], cf.D[1], cf.D[2], cf.D[3]); gl.uniform4f(P_DOT.u.uQP, cf.P[0], cf.P[1], cf.P[2], cf.P[3]);
    gl.uniform4f(P_DOT.u.uQF, cf.F[0], cf.F[1], cf.F[2], cf.F[3]); gl.uniform4f(P_DOT.u.uQS, cf.S[0], cf.S[1], cf.S[2], cf.S[3]);
    gl.uniform4f(P_DOT.u.uQH, cf.H[0], cf.H[1], cf.H[2], cf.H[3]); gl.uniform4f(P_DOT.u.uQK, cf.K[0], cf.K[1], cf.face, 0);
    gl.uniform4f(P_DOT.u.uQL, cf.L[0], cf.L[1], cf.L[2], cf.L[3]); gl.uniform4f(P_DOT.u.uQM, cf.M[0], cf.M[1], cf.M[2], cf.M[3]);
    gl.uniform4f(P_DOT.u.uIC, ik.cam[0], ik.cam[1], ik.z, 600);
    gl.uniform4f(P_DOT.u.uIA, ik.A[0], ik.A[1], ik.A[2], ik.A[3]); gl.uniform4f(P_DOT.u.uIB, ik.B[0], ik.B[1], ik.B[2], ik.B[3]);
    gl.uniform4f(P_DOT.u.uIL, ik.L[0], ik.L[1], ik.L[2], ik.L[3]); gl.uniform4f(P_DOT.u.uIE, ik.E[0], ik.E[1], ik.E[2], ik.E[3]);
    gl.uniform4f(P_DOT.u.uID, ik.D[0], ik.D[1], ik.D[2], ik.D[3]);
    gl.uniform4f(P_DOT.u.uBC, bl.cam[0], bl.cam[1], bl.z, 600);
    gl.uniform4f(P_DOT.u.uBA, bl.A[0], bl.A[1], bl.A[2], bl.A[3]); gl.uniform4f(P_DOT.u.uBG, bl.G[0], bl.G[1], bl.G[2], bl.G[3]);
    gl.uniform4f(P_DOT.u.uBL, bl.L[0], bl.L[1], bl.L[2], bl.L[3]); gl.uniform4f(P_DOT.u.uBE, bl.E[0], bl.E[1], bl.E[2], bl.E[3]);
    gl.uniform4f(P_DOT.u.uBS, bl.S[0], bl.S[1], bl.S[2], bl.S[3]); gl.uniform4f(P_DOT.u.uBW, bl.W[0], bl.W[1], bl.W[2], bl.W[3]); gl.uniform4f(P_DOT.u.uBX, bl.X[0], bl.X[1], bl.X[2], bl.X[3]);
    gl.uniform4f(P_DOT.u.uYC, sh.cam[0], sh.cam[1], sh.z, Math.min(clock, 600)); gl.uniform3fv(P_DOT.u.uYS, sh.spine);
    gl.uniform4f(P_DOT.u.uYA, sh.A[0], sh.A[1], sh.A[2], sh.A[3]); gl.uniform4f(P_DOT.u.uYB, sh.B[0], sh.B[1], sh.B[2], sh.B[3]); gl.uniform4f(P_DOT.u.uYG, sh.G[0], sh.G[1], sh.G[2], sh.G[3]);
    gl.uniform4f(P_DOT.u.uYV, sh.V[0], sh.V[1], sh.V[2], 0); gl.uniform4f(P_DOT.u.uYM, sh.M[0], sh.M[1], sh.M[2], sh.M[3]); gl.uniform4f(P_DOT.u.uYL, sh.L[0], sh.L[1], sh.L[2], sh.L[3]);
    gl.uniform4fv(P_DOT.u.uGB, gd.A.concat(gd.B));
    gl.uniform4fv(P_DOT.u.uGM, gd.M); gl.uniform4f(P_DOT.u.uGMB, gd.box[0], gd.box[1], gd.box[2], gd.box[3]); gl.uniform4f(P_DOT.u.uGL, gd.sunX, gd.wide, 0, 0);
    gl.uniform4f(P_DOT.u.uKA, kt.A[0], kt.A[1], kt.angA, 1); gl.uniform4f(P_DOT.u.uKB, kt.B[0], kt.B[1], kt.angB, 1);
    gl.uniform4f(P_DOT.u.uKS, kt.SA[0], kt.SA[1], kt.SB[0], kt.SB[1]);
    gl.uniform4f(P_DOT.u.uKL, kt.wound, kt.whole, kt.shim, kt.sep);
    gl.uniform4f(P_DOT.u.uKW, kt.drift, kt.grass, 0, 0);
    gl.uniform4fv(P_DOT.u.uKT, tailBuf);
    gl.uniform2f(P_DOT.u.uView, 1 / (h * asp), 1 / h); gl.uniform1f(P_DOT.u.uPx, ppu);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, covered ? 1 : N);
    // ours: the gravity, laid over its glass (the bead's place and size on the screen are those of the first of the beads); and the home, the marbles, the umbrellas, the trains, the balloons, the fireworks, the magnets, the clockwork, the dominoes and the cranes over theirs, as they are at the end of their stories
    stage.begin();
    stage.draw(gravity, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });
    if (!warmed && clock > 2) { warmed = true; stage.warm(home); stage.warm(marbles); stage.warm(umbrellas); stage.warm(trains); stage.warm(balloons); stage.warm(fireworks); stage.warm(magnets); stage.warm(clockwork); stage.warm(dominoes); stage.warm(cranes); }
    if (!covered) stage.draw(home, { t: 40 + Math.min(clock, 560), bx: inst[HMK] / (h * asp), by: inst[HMK + 1] / h, rn: inst[HMK + 2] / h, px: inst[HMK + 2] * ppu, b: inst[HMK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(marbles, { t: 40 + Math.min(clock, 560), bx: inst[RK] / (h * asp), by: inst[RK + 1] / h, rn: inst[RK + 2] / h, px: inst[RK + 2] * ppu, b: inst[RK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(umbrellas, { t: 40 + Math.min(clock, 560), bx: inst[UK] / (h * asp), by: inst[UK + 1] / h, rn: inst[UK + 2] / h, px: inst[UK + 2] * ppu, b: inst[UK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(trains, { t: 40 + Math.min(clock, 560), bx: inst[TK] / (h * asp), by: inst[TK + 1] / h, rn: inst[TK + 2] / h, px: inst[TK + 2] * ppu, b: inst[TK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(balloons, { t: 40 + Math.min(clock, 560), bx: inst[BK] / (h * asp), by: inst[BK + 1] / h, rn: inst[BK + 2] / h, px: inst[BK + 2] * ppu, b: inst[BK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(fireworks, { t: 40 + Math.min(clock, 560), bx: inst[FK] / (h * asp), by: inst[FK + 1] / h, rn: inst[FK + 2] / h, px: inst[FK + 2] * ppu, b: inst[FK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(magnets, { t: 40 + Math.min(clock, 560), bx: inst[MK] / (h * asp), by: inst[MK + 1] / h, rn: inst[MK + 2] / h, px: inst[MK + 2] * ppu, b: inst[MK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(clockwork, { t: 40 + Math.min(clock, 560), bx: inst[QK] / (h * asp), by: inst[QK + 1] / h, rn: inst[QK + 2] / h, px: inst[QK + 2] * ppu, b: inst[QK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(dominoes, { t: 40 + Math.min(clock, 560), bx: inst[DK] / (h * asp), by: inst[DK + 1] / h, rn: inst[DK + 2] / h, px: inst[DK + 2] * ppu, b: inst[DK + 5], vh: h0 / RAD });
    if (!covered) stage.draw(cranes, { t: 40 + Math.min(clock, 560), bx: inst[CK] / (h * asp), by: inst[CK + 1] / h, rn: inst[CK + 2] / h, px: inst[CK + 2] * ppu, b: inst[CK + 5], vh: h0 / RAD });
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
    if (toMake.length) { toMake.shift()(); last = 0; return; }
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
