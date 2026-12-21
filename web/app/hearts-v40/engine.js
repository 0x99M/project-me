import * as THREE from "three";
// /hearts-v40 "The Window": the twenty-seventh bead holds a stone room at night. High in one wall is a round opening with no glass in it; moonlight comes down through it in a shaft and lies pale on the floor, which is strewn with pieces of coloured glass. A gold piece drifts alone into the shaft and lights up; a rose piece, alone, the same. They climb the light together, turning round each other, and set side by side in the middle of the opening: the two halves of a small heart. The others rise from the floor after them and the window closes round the two. Then the sun comes up behind it: the glass blazes, the shaft turns to colours in the dusty air, and on the floor lies the window's picture, a heart, gold in one half and rose in the other, with an M and an S in it. After a touch the view pulls back: the room is inside a glass bead on the outline of a giant heart.
// Two shaders: one for the beads (ours is plain glass here, and so are the gravity's, the home's, the marbles', the umbrellas', the trains', the balloons', the fireworks', the magnets', the clockwork's, the dominoes' and the cranes' above it: those twelve are scenes in three dimensions that three.js draws over their beads on a canvas of its own, see makeStage, makeStained, makeGravity, makeHome, makeMarbles, makeUmbrellas, makeTrains, makeBalloons, makeFireworks, makeMagnets, makeClockwork, makeDominoes and makeCranes; above them the seahorses of /hearts-v28, the bloom of /hearts-v26, the ink of /hearts-v25, the hot chocolate of /hearts-v24, the snow of /hearts-v23, the oasis of /hearts-v22, the kites of /hearts-v21, the dress of /hearts-v20, the cloth of /hearts-v19, the lake of /hearts-v18, the sky of /hearts-v17, the tide of /hearts-v16, the meadow of /hearts-v15, the morning of /hearts-v14 and the storm of /hearts-v13, each at its end; the rest are empty glass) and one for the dark they float in.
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
function makeStained(THREE, stage) {
  const KQ = stage.KQ, V3 = THREE.Vector3, V4 = THREE.Vector4;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ----- the moments of the story: the two begin to climb; they set; the others set, from the first to the last; the sun begins to rise; it is day
  const T_UP = 6.3, T_SET = 9.0, T_C0 = 9.7, T_C1 = 15.5, T_SUN = 16.4, T_DAY = 20.2, T_GLOW = 24.4, T_BEAT = 26.05;
  // the window's radius and how high its middle is; the light comes down at 30 degrees; where the glass sits in the wall; how long a piece takes from the floor to its place
  const RW = 3, HC = 5.4, SA = 0.5, CA = Math.sqrt(0.75), KS = SA / CA, ZG = -0.22, RBEAD = 7.9, DUR = 2.6, SPAN = T_C1 + 0.5 - T_SET, KSM = 0.22, C0Y = 0.30, LEADW = 0.026, LW = 0.07;
  const F = (x, n) => x.toFixed(n == null ? 4 : n);

  // ----- the heart in the window (x to the right, y up, the window's middle at 0), and the small heart in its middle that the two make
  const hx = th => 16 * Math.pow(Math.sin(th), 3), hy = th => 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
  const NH = 220, YM = -2.5;
  let HS = 0; { let mr = 0; for (let i = 0; i < NH; i++) { const th = 2 * Math.PI * i / NH; mr = Math.max(mr, Math.hypot(hx(th), hy(th) - YM)); } HS = 2.62 / mr; }
  const Wd = p => [p[0] * HS, (p[1] - YM) * HS];
  const HEART = []; for (let i = 0; i < NH; i++) { const th = 2 * Math.PI * i / NH; HEART.push(Wd([hx(th), hy(th)])); }
  const inH = p => { let c = false; for (let i = 0, j = NH - 1; i < NH; j = i++) { const a = HEART[i], b = HEART[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const dH = p => { let d = 1e9; for (let i = 0, j = NH - 1; i < NH; j = i++) { const a = HEART[j], b = HEART[i], bx = b[0] - a[0], by = b[1] - a[1], px = p[0] - a[0], py = p[1] - a[1], h = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by || 1))); d = Math.min(d, Math.hypot(px - bx * h, py - by * h)); } return d; };
  const toS = p => [p[0] / KSM, (p[1] - C0Y) / KSM];
  // the letters: an M in the gold half, an S in the rose half
  const through = (pts, per) => { const out = [], n = pts.length;
    for (let k = 0; k < n - 1; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
      for (let i = 0; i < per; i++) { const u = i / per, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); } }
    out.push(pts[n - 1].slice()); return out; };
  const M_PTS = [[-11.0, -1.9], [-11.0, 5.9], [-7.8, 0.9], [-4.6, 5.9], [-4.6, -1.9]].map(Wd);
  const S_PTS = through([[10.5, 4.4], [8.9, 5.8], [6.7, 5.5], [5.5, 4.0], [6.3, 2.6], [8.0, 1.9], [9.7, 1.1], [10.4, -0.4], [9.4, -1.6], [7.2, -1.9], [5.5, -0.8]].map(Wd), 4);

  // ----- how far every place in the window is from the heart's line and from the letters: worked out once into a picture, which every piece of glass reads
  const sdfRT = new THREE.WebGLRenderTarget(768, 768, { type: stage.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false });
  { const seg = []; for (let i = 0; i < NH; i++) { const a = HEART[i], b = HEART[(i + 1) % NH]; seg.push(a[0], a[1], b[0], b[1]); }
    let NL = 0; [M_PTS, S_PTS].forEach(l => { for (let i = 0; i < l.length - 1; i++) { seg.push(l[i][0], l[i][1], l[i + 1][0], l[i + 1][1]); NL++; } });
    const tx = new THREE.DataTexture(new Float32Array(seg), NH + NL, 1, THREE.RGBAFormat, THREE.FloatType); tx.minFilter = tx.magFilter = THREE.NearestFilter; tx.needsUpdate = true;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tSeg: { value: tx } },
      vertexShader: `precision highp float; in vec3 position; out vec2 vP; void main() { vP = position.xy * ${F(RW, 2)}; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec2 vP; out vec4 o; uniform sampler2D tSeg;
float ds(vec2 p, vec4 s) { vec2 pa = p - s.xy, ba = s.zw - s.xy; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.)); }
void main() { float d = 1e9, dl = 1e9; bool c = false;
  for (int i = 0; i < ${NH}; i++) { vec4 s = texelFetch(tSeg, ivec2(i, 0), 0); d = min(d, ds(vP, s));
    if ((s.y > vP.y) != (s.w > vP.y) && vP.x < (s.z - s.x) * (vP.y - s.y) / (s.w - s.y) + s.x) c = !c; }
  for (int i = ${NH}; i < ${NH + NL}; i++) dl = min(dl, ds(vP, texelFetch(tSeg, ivec2(i, 0), 0)));
  o = vec4(clamp(.5 + (c ? -d : d), 0., 1.), clamp(dl, 0., 1.), 0., 1.); }` }));
    m.frustumCulled = false; const sc = new THREE.Scene(); sc.add(m);
    stage.renderer.setRenderTarget(sdfRT); stage.renderer.render(sc, new THREE.Camera()); stage.renderer.setRenderTarget(null); g.dispose(); m.material.dispose(); tx.dispose(); }

  // ----- the pieces. Each half of the heart and the glass round it is cut on its own, into cells round scattered points; the right side is the left side's mirror
  const SEEDS = [[], [], []];                               // the glass round the heart; the gold half; the rose half
  const scatter = (sp, f) => { let row = 0; for (let y = -RW; y <= RW; y += sp * 0.866, row++) for (let x = (row % 2) * sp * 0.5 + sp * 0.25; x <= RW; x += sp) { const k = row * 37.1 + x * 11.3 + sp * 100; f([x + (hsh(k) - 0.5) * sp * 0.55, y + (hsh(k + 5.5) - 0.5) * sp * 0.55]); } };
  scatter(0.47, p => { if (p[0] < 0.12 || !inH(p) || dH(p) < 0.11) return; const s = toS(p); if (inH(s) || dH(s) * KSM < 0.10) return; SEEDS[2].push(p); SEEDS[1].push([-p[0], p[1]]); });
  scatter(0.52, p => { if (p[0] < 0.14 || Math.hypot(p[0], p[1]) > RW - 0.12 || inH(p) || dH(p) < 0.11) return; SEEDS[0].push(p, [-p[0], p[1]]); });
  const BX = 1.3;
  const cell = (s, set) => { let poly = [[s[0] - BX, s[1] - BX], [s[0] + BX, s[1] - BX], [s[0] + BX, s[1] + BX], [s[0] - BX, s[1] + BX]];
    for (const o of set) { if (o === s) continue; const dx = o[0] - s[0], dy = o[1] - s[1]; if (dx * dx + dy * dy > 8 * BX * BX) continue;
      const mx = s[0] + dx / 2, my = s[1] + dy / 2, out = [];
      for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = (a[0] - mx) * dx + (a[1] - my) * dy, fb = (b[0] - mx) * dx + (b[1] - my) * dy;
        if (fa <= 0) out.push(a); if ((fa < 0) !== (fb < 0) && fa !== fb) { const u = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } }
      poly = out; if (poly.length < 3) break; }
    return poly; };
  const GOLD = [1.0, 0.52, 0.11], ROSE = [1.0, 0.17, 0.36];
  const PAL = [
    [[0.10, 0.24, 0.80], [0.16, 0.40, 0.92], [0.07, 0.46, 0.60], [0.34, 0.22, 0.78], [0.50, 0.66, 0.95], [0.12, 0.30, 0.86], [0.20, 0.52, 0.80]],
    [[1.0, 0.55, 0.10], [1.0, 0.42, 0.06], [1.0, 0.70, 0.22], [1.0, 0.78, 0.40], [0.95, 0.48, 0.08], [1.0, 0.62, 0.16]],
    [[1.0, 0.17, 0.36], [0.86, 0.08, 0.26], [1.0, 0.34, 0.50], [1.0, 0.54, 0.64], [0.94, 0.12, 0.32], [1.0, 0.25, 0.44]]];
  const P = [], AH = [], AC = [], AR = [];
  let NPC = 0;
  const put = (o, e, home, col, rnd) => { P.push(o[0], o[1], e); AH.push(home[0], home[1], home[2], home[3]); AC.push(col[0], col[1], col[2]); AR.push(rnd[0], rnd[1], rnd[2], rnd[3]); };
  SEEDS.forEach((set, reg) => set.forEach((s, i) => {
    const pair = reg === 0 ? i >> 1 : i, k = pair * 7.31 + reg * 101.7, side = s[0] < 0 ? -1 : 1, pal = PAL[reg], c0 = pal[Math.floor(hsh(k) * pal.length) % pal.length], sh = 0.78 + 0.40 * hsh(k + 1.7);
    const dist = Math.hypot(s[0], s[1] - C0Y), ta = Math.min(T_C1, Math.max(T_C0, T_C0 + 0.35 + (T_C1 - T_C0 - 0.35) * Math.pow(Math.min(1, dist / 3.05), 1.2) + (hsh(k + 3.3) - 0.5) * 0.5 + (side > 0 ? 0.07 : 0)));
    const home = [s[0], s[1], ta, reg], col = c0.map(v => v * sh);
    const rnd = [side * (3.7 + (reg ? 5.2 : 8.5) * hsh(k + 4.1 + side)), 1.0 + (reg ? 10 : 12.5) * hsh(k + 5.9 + side * 2), hsh(k + 8.8 + side * 3), hsh(k + 9.9 + side * 5)];
    const poly = cell(s, set); if (poly.length < 3) return; NPC++;
    for (let j = 0; j < poly.length; j++) { const a = poly[j], b = poly[(j + 1) % poly.length], bx = b[0] - a[0], by = b[1] - a[1], h = Math.abs(bx * (s[1] - a[1]) - by * (s[0] - a[0])) / (Math.hypot(bx, by) || 1);
      put([0, 0], h, home, col, rnd); put([a[0] - s[0], a[1] - s[1]], 0, home, col, rnd); put([b[0] - s[0], b[1] - s[1]], 0, home, col, rnd); } }));
  const NCROWD = P.length / 3;
  // the two: each a half of the small heart (they are moved by hand, see below; here they are only for the window's picture)
  const HW = 0.31, HHT = 0.51, PIV = [[-0.27, C0Y], [0.27, C0Y]];
  [[PIV[0], 3, GOLD], [PIV[1], 4, ROSE]].forEach(([pv, reg, col]) => { [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(c => put([c[0] * HW, c[1] * HHT], 9, [pv[0], pv[1], T_SET, reg], col, [0, 0, 0.5, 0.5])); });
  const gPieces = new THREE.BufferGeometry();
  gPieces.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); gPieces.setAttribute("aHome", new THREE.BufferAttribute(new Float32Array(AH), 4));
  gPieces.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(AC), 3)); gPieces.setAttribute("aRnd", new THREE.BufferAttribute(new Float32Array(AR), 4));

  // ----- what the shaders here share
  const COMMON = `const float RW = ${F(RW, 2)}, HC = ${F(HC, 2)}, KS = ${F(KS, 5)}, SA = ${F(SA, 3)}, CA = ${F(CA, 5)}, KSM = ${F(KSM, 3)}, ZG = ${F(ZG, 3)}, T_SET = ${F(T_SET, 2)}, SPAN = ${F(SPAN, 3)};
const vec2 C0 = vec2(0., ${F(C0Y, 3)}); const vec3 LD = vec3(0., -${F(SA, 3)}, ${F(CA, 5)});
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(.8, -.6, .6, .8) * p * 2.03 + 7.7; a *= .5; } return s; }
`;
  // the light of the shaft at the place in the window it came through: clear where no glass is yet, coloured where a piece has been set
  const PIC = `uniform sampler2D tPic; uniform vec3 uBeamC; uniform float uTs;
vec3 beamAt(vec2 q, float lod, float soft) {
  float m = 1. - smoothstep(RW - soft, RW + soft * .3, length(q));
  vec4 p = textureLod(tPic, q / (2. * RW) + .5, lod);
  float pres = smoothstep(0., .45, uTs - T_SET - p.a * SPAN);
  return uBeamC * m * mix(vec3(1.), p.rgb * p.rgb * 1.5, pres);
}
`;
  // the glass at a place in the window, as the piece that holds it has it: its colour with streaks and seeds in it, the letters, and how much of it is lead
  const GLASS = `uniform sampler2D tSdf;
vec2 sdfUv(vec2 p) { return p / (2. * RW) + .5; }
float smallH(vec2 h) { return (texture(tSdf, sdfUv((h - C0) / KSM)).r - .5) * KSM; }
vec4 glassAt(vec2 h, vec3 col, float reg, float edge, float seed, float px) {
  vec2 sd = texture(tSdf, sdfUv(h)).rg; float dHt = sd.r - .5, dL = sd.g, dS = smallH(h), r = length(h), b;
  if (reg < .5) { if (dHt < 0. || r > RW) discard; b = min(dHt, RW - r); }
  else if (reg < 2.5) { if (dHt > 0. || dS < 0. || (reg < 1.5 ? h.x > 0. : h.x < 0.)) discard; b = min(min(-dHt, dS), abs(h.x)); }
  else { if (dS > 0. || (reg < 3.5 ? h.x > 0. : h.x < 0.)) discard; b = min(-dS, abs(h.x)); }
  b = min(b, edge);
  float lead = 1. - smoothstep(${F(LEADW)} - px, ${F(LEADW)} + px, b);
  vec2 g = h * mat2(.92, .39, -.39, .92) + seed * 37.;
  float st = vn(g * vec2(2.2, 9.) + seed * 11.), bub = smoothstep(.80, .95, vn(g * 21.));
  vec3 c = col * (.74 + .42 * st) * (1. + .5 * bub) * (.86 + .20 * smoothstep(0., .16, b));
  if (reg > .5 && reg < 2.5) { float inL = 1. - smoothstep(${F(LW)} - px, ${F(LW)} + px, dL);
    c = mix(c, mix(col, vec3(1., .93, .80), .80) * (1.25 + .25 * st), inL);
    lead = max(lead, (1. - smoothstep(.012, .012 + px * 1.5, abs(dL - ${F(LW)}))) * .85); }
  return vec4(c, lead);
}
`;
  const U = { tSdf: { value: sdfRT.texture }, tPic: { value: null }, uTs: { value: 0 }, uT: stage.U.uT, uCam: stage.U.uCam, uBeamC: { value: new V3() }, uOut: { value: new V3() }, uWin: { value: new V3() }, uAmb: { value: new V3() }, uBounce: { value: new V3() }, uRim: { value: new V3() }, uSkyC: { value: new V3(0.035, 0.055, 0.14) },
    uDust: { value: 0.03 }, uPx: { value: 1 }, uNight: { value: 1 },
    uGP: { value: new V4() }, uRP: { value: new V4() }, uGM: { value: new THREE.Matrix3() }, uRM: { value: new THREE.Matrix3() } };
  const ADD = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

  // ----- the window's picture as the light carries it: every piece in its place, and in the fourth place of each point when its piece is set
  const picRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
  { const m = new THREE.Mesh(gPieces, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { tSdf: U.tSdf },
      vertexShader: `precision highp float; in vec3 position; in vec4 aHome; in vec3 aCol; in vec4 aRnd; out vec2 vH; out vec3 vC; out vec4 vK; out float vE;
void main() { vH = aHome.xy + position.xy; vE = position.z; vC = aCol; vK = vec4(aHome.z, 0., aHome.w, aRnd.w); gl_Position = vec4(vH / ${F(RW, 2)}, 0., 1.); }`,
      fragmentShader: `precision highp float; in vec2 vH; in vec3 vC; in vec4 vK; in float vE; out vec4 o;
${COMMON}${GLASS}void main() { vec4 g = glassAt(vH, vC, vK.z, vE, vK.w, length(fwidth(vH)) * .75);
  o = vec4(sqrt(mix(g.rgb, vec3(.02), g.a)), clamp((vK.x - T_SET) / SPAN, 0., 1.)); }` }));
    m.frustumCulled = false; const sc = new THREE.Scene(); sc.add(m);
    stage.renderer.setRenderTarget(picRT); stage.renderer.clear(); stage.renderer.render(sc, new THREE.Camera()); stage.renderer.setRenderTarget(null); m.material.dispose();
    U.tPic.value = picRT.texture; }

  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const raw = (o, extra) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: U }, o, extra || {}));
  const WORLD_VS = `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix; out vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

  // ----- the night outside, seen through the opening while it is empty
  { const m = new THREE.Mesh(new THREE.CircleGeometry(RW + 3, 48), raw({ vertexShader: WORLD_VS,
      fragmentShader: `precision highp float; in vec3 vW; out vec4 o; uniform float uT, uNight;
${COMMON}void main() { vec2 c = vW.xy - vec2(0., HC); float y = c.y / RW;
  vec3 col = mix(vec3(.060, .095, .23), vec3(.014, .022, .075), smoothstep(-1.2, 1.1, y));
  vec2 g = c * 7.5, id = floor(g), f = fract(g) - .5; float hs = h1(id), tw = .7 + .3 * sin(uT * (1. + 3. * hs) + hs * 40.);
  vec2 sp = (vec2(h1(id + 3.1), h1(id + 9.7)) - .5) * .7;
  col += vec3(.80, .86, 1.) * step(.80, hs) * exp(-dot(f - sp, f - sp) * 420.) * (.5 + 2.5 * h1(id + 5.5)) * tw;
  o = vec4(mix(vec3(1.5, 1.15, .75), col, uNight), 1.); }` }));
    m.position.set(0, HC, -0.56); m.frustumCulled = false; root.add(m); }

  // ----- the wall: courses of stone, a ring of stones round the opening
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(200, 70), raw({ vertexShader: WORLD_VS,
      fragmentShader: `precision highp float; in vec3 vW; out vec4 o; uniform vec3 uAmb, uBounce, uRim;
${COMMON}void main() { vec2 p = vW.xy, c = p - vec2(0., HC); float r = length(c); if (r < RW) discard;
  vec2 pv = fwidth(p); float px = max(pv.x, pv.y);
  float row = floor(p.y / .92), off = fract(row * .5) * 1.9 + h1(vec2(row, 3.)) * .6;
  vec2 b = vec2((p.x + off) / 1.9, p.y / .92), id = floor(b), f = fract(b);
  float joint = min(min(f.x, 1. - f.x) * 1.9, min(f.y, 1. - f.y) * .92);
  if (r < RW + .66) { float k = (atan(c.y, c.x) / 6.2832 + .5) * 30.; id = vec2(floor(k), 99.); joint = min(min(fract(k), 1. - fract(k)) * r * .2094, RW + .66 - r); }
  float jm = mix(smoothstep(.012, .045 + px, joint), .9, smoothstep(.10, .40, px));
  float grain = fbm(p * 5.), tone = (.74 + .42 * h1(id)) * (.70 + .60 * grain);
  vec3 alb = vec3(.215, .195, .17) * tone * mix(.40, 1., jm);
  vec3 toP = vec3(0., 0., 9.3) - vec3(p, 0.); float dp = length(toP);
  vec3 light = uAmb + uBounce * (toP.z / dp) / (1. + dp * dp * .022) + uRim * exp(-(r - RW) * 2.6);
  o = vec4(alb * light, 1.); }` }));
    m.position.set(0, 35, 0); m.frustumCulled = false; root.add(m); }
  // the thickness of the wall, seen inside the opening
  { const g = new THREE.CylinderGeometry(RW, RW, 0.6, 72, 1, true); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, raw({ side: THREE.BackSide, vertexShader: WORLD_VS,
      fragmentShader: `precision highp float; in vec3 vW; out vec4 o; uniform vec3 uAmb, uRim;
${COMMON}void main() { vec2 c = vW.xy - vec2(0., HC); float k = (atan(c.y, c.x) / 6.2832 + .5) * 30.;
  float jm = smoothstep(.02, .10, min(fract(k), 1. - fract(k)) * .63), tone = (.74 + .42 * h1(vec2(floor(k), 99.))) * (.70 + .60 * fbm(vec2(k * .7, vW.z * 6.)));
  float up = .5 - .5 * c.y / RW;      // what comes in from outside falls on the lower part of the ring
  o = vec4(vec3(.215, .195, .17) * tone * mix(.4, 1., jm) * (uAmb + uRim * (.45 + 1.3 * up * up)), 1.); }` }));
    m.position.set(0, HC, -0.3); m.frustumCulled = false; root.add(m); }

  // ----- the floor: flags of stone, worn smooth, so that the window shows in them; the shaft of light lies on it
  { const g = new THREE.PlaneGeometry(200, 140); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, raw({ vertexShader: WORLD_VS,
      fragmentShader: `precision highp float; in vec3 vW; out vec4 o; uniform vec3 uCam, uAmb, uWin, uOut, uSkyC; uniform vec4 uGP, uRP; uniform mat3 uGM, uRM;
${COMMON}${PIC}uniform sampler2D tSdf;
// what one of the two throws on the floor while it hangs in the shaft: its own shape, in its own colour
float thrown(vec3 P, vec4 hp, mat3 hm, vec2 piv, float side) {
  vec3 n = hm[2]; float dn = dot(n, LD); if (hp.w <= 0. || abs(dn) < .06) return 0.;
  float s = dot(n, P - hp.xyz) / dn; if (s < 0.) return 0.;
  vec3 x = P - LD * s - hp.xyz; vec2 h = piv + vec2(dot(hm[0], x), dot(hm[1], x));
  float dS = (texture(tSdf, ((h - C0) / KSM) / (2. * RW) + .5).r - .5) * KSM, bl = .012 + .007 * s;
  return (1. - smoothstep(-bl, bl, dS)) * smoothstep(-bl, bl, side * h.x) * hp.w * smoothstep(.06, .25, abs(dn));
}
void main() { vec2 p = vW.xz; vec2 pv = fwidth(p); float px = max(pv.x, pv.y);
  vec2 b = p / 1.75; b.x += .5 * mod(floor(b.y), 2.); vec2 id = floor(b), f = fract(b);
  float joint = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * 1.75, jm = mix(smoothstep(.012, .05 + px, joint), .92, smoothstep(.10, .40, px));
  float grain = fbm(p * 4.), tone = (.76 + .40 * h1(id + 7.)) * (.70 + .60 * grain);
  vec3 alb = vec3(.20, .18, .16) * tone * mix(.42, 1., jm);
  vec2 q = vec2(p.x, KS * p.y - HC);
  vec3 beam = beamAt(q, 1.2 + .10 * p.y, .16 + .035 * p.y);
  float lum = dot(uBeamC, vec3(.3333));
  float tg = thrown(vW, uGP, uGM, vec2(${F(PIV[0][0], 3)}, C0.y), -1.), tr = thrown(vW, uRP, uRM, vec2(${F(PIV[1][0], 3)}, C0.y), 1.);
  beam = mix(beam, vec3(${GOLD.map(v => F(v, 2)).join(", ")}) * lum * 2.6, tg); beam = mix(beam, vec3(${ROSE.map(v => F(v, 2)).join(", ")}) * lum * 2.6, tr);
  vec3 toW = vec3(0., HC, 0.) - vW; float dw = length(toW);
  vec3 light = uAmb + beam * .85 + uWin * (toW.y / dw) / (1. + dw * dw * .02) * 2.;
  vec3 v = normalize(vW - uCam), rd = vec3(v.x, -v.y, v.z), refl = vec3(0.);
  if (rd.z < -.001) { float s = -vW.z / rd.z; vec3 hit = vW + rd * s; vec2 hq = hit.xy - vec2(0., HC);
    float bl = .05 + .012 * s, m = 1. - smoothstep(RW - bl * 2., RW + bl * 2., length(hq));
    vec4 pc = textureLod(tPic, hq / (2. * RW) + .5, 1. + .12 * s);
    float pres = smoothstep(0., .45, uTs - T_SET - pc.a * SPAN);
    refl = mix(uSkyC, pc.rgb * pc.rgb * uOut, pres) * m * (.025 + .5 * pow(1. - max(-v.y, 0.), 5.)) * (.55 + .45 * jm) * (.6 + .5 * grain); }
  o = vec4(alb * light + refl, 1.); }` }));
    m.position.set(0, 0, 70); m.frustumCulled = false; root.add(m); }

  // ----- the glass
  const GLASS_FS = `precision highp float; in vec2 vH; in vec3 vC; in vec3 vN; in vec3 vW; in vec4 vK; in float vE; out vec4 o; uniform vec3 uCam, uOut, uBeamC, uWin;
${COMMON}${GLASS}void main() {
  vec4 g = glassAt(vH, vC, vK.z, vE, vK.w, length(fwidth(vH)) * .75); g.rgb = pow(g.rgb, vec3(1.3));
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(uCam - vW); float set = vK.x;
  // where it is in the room: in the shaft of light, or not
  float inB = (1. - smoothstep(RW - .6, RW, length(vec2(vW.x, vW.y + KS * vW.z - HC)))) * step(0., vW.z);
  vec3 toW = vec3(0., HC, 0.) - vW; float dw = length(toW); toW /= dw; float fall = 1. / (1. + dw * dw * .03);
  // on its way: the shaft shines through it when it is in it; the opening's glow lies on it; set: what is outside shines through
  vec3 fly = uBeamC * inB * (.35 + .65 * abs(dot(n, LD))) * 1.5 + uWin * (.25 + .75 * abs(dot(n, toW))) * fall + vec3(.010, .012, .020);
  vec3 thr = uOut * (.72 + .9 * pow(max(dot(v, LD), 0.), 6.));
  vec3 c = g.rgb * mix(fly, thr, set);
  float sp = pow(max(dot(n, normalize(toW + v)), 0.), 48.), sb = pow(max(dot(n, normalize(v - LD)), 0.), 70.);
  c += (uWin * 7. * sp * fall + uBeamC * inB * sb * .9) * (1. - set) * (.4 + .6 * g.rgb);
  c += vC * vK.y;
  vec3 lead = vec3(.010, .010, .012) + (uWin * fall + uBeamC * inB * .1) * .06 * pow(1. - max(dot(n, v), 0.), 2.);
  o = vec4(mix(c, lead, g.a), 1.); }`;
  { const m = new THREE.Mesh(gPieces, raw({ side: THREE.DoubleSide, fragmentShader: GLASS_FS,
      vertexShader: `precision highp float; in vec3 position; in vec4 aHome; in vec3 aCol; in vec4 aRnd; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uTs;
out vec2 vH; out vec3 vC; out vec3 vN; out vec3 vW; out vec4 vK; out float vE;
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
void main() {
  if (aHome.w > 2.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float ta = aHome.z, u = clamp((uTs - ta + ${F(DUR, 2)}) / ${F(DUR, 2)}, 0., 1.), e = u * u * u * (u * (u * 6. - 15.) + 10.), back = 1. - e;
  vec3 S = vec3(aRnd.x, .035 + .03 * aRnd.w, aRnd.y), H = vec3(aHome.x, ${F(HC, 2)} + aHome.y, ${F(ZG, 3)});
  vec3 M = mix(S, H, .5) + vec3(-sign(aRnd.x) * (.4 + 1.4 * aRnd.w), 1.4 + 1.8 * aRnd.z, 2.4 + 2.2 * aRnd.w);
  vec3 c = mix(mix(S, M, e), mix(M, H, e), e);
  mat3 R = ry((aRnd.z * 6.2832 + 6.2832 * (1. + floor(aRnd.w * 2.))) * back) * rx(-(1.5708 + 6.2832 * floor(aRnd.z * 2.)) * back);
  vec3 w = c + R * vec3(position.xy, 0.);
  vN = R * vec3(0., 0., 1.); vW = w; vH = aHome.xy + position.xy; vE = position.z; vC = aCol;
  vK = vec4(smoothstep(.94, 1., u), uTs > ta ? exp(-(uTs - ta) * 4.5) * .9 : 0., aHome.w, aRnd.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }` }));
    m.geometry.setDrawRange(0, NCROWD); m.frustumCulled = false; root.add(m); }
  const HERO_VS = `precision highp float; in vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat4 modelMatrix; uniform vec4 uHero; uniform vec3 uCol; uniform float uFlash;
out vec2 vH; out vec3 vC; out vec3 vN; out vec3 vW; out vec4 vK; out float vE;
void main() { vec4 w = modelMatrix * vec4(position.xy, 0., 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); vH = uHero.xy + position.xy; vE = 9.; vC = uCol;
  vK = vec4(uHero.w, uFlash, uHero.z, .5); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const gHero = new THREE.PlaneGeometry(HW * 2, HHT * 2);
  const mkHero = (k, col) => { const u = Object.assign({ uHero: { value: new V4(PIV[k][0], PIV[k][1], 3 + k, 0) }, uCol: { value: new V3(col[0], col[1], col[2]) }, uFlash: { value: 0 } }, U);
    const m = new THREE.Mesh(gHero, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: u, vertexShader: HERO_VS, fragmentShader: GLASS_FS })); m.frustumCulled = false; m.rotation.order = "YXZ"; root.add(m); return { m, u }; };
  const gold = mkHero(0, GOLD), rose = mkHero(1, ROSE);

  // ----- the shaft of light in the dusty air: looked through from the eye, step by step
  { const g = new THREE.BoxGeometry(2 * RW + 0.4, HC + RW + 0.4, (HC + RW) / KS + 0.6);
    const m = new THREE.Mesh(g, raw(Object.assign({ side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: WORLD_VS,
      fragmentShader: `precision highp float; in vec3 vW; out vec4 o; uniform vec3 uCam; uniform float uT, uDust;
${COMMON}${PIC}void main() {
  vec3 ro = uCam, rd = normalize(vW - uCam);
  vec2 A = vec2(ro.x, ro.y + KS * ro.z - HC), B = vec2(rd.x, rd.y + KS * rd.z);
  float a = dot(B, B), b = dot(A, B), c = dot(A, A) - RW * RW, disc = b * b - a * c;
  if (disc <= 0. || a < 1e-6) discard;
  float sq = sqrt(disc), t0 = max((-b - sq) / a, 0.), t1 = (-b + sq) / a;
  if (rd.z < 0.) t1 = min(t1, -ro.z / rd.z); else if (rd.z > 0.) t0 = max(t0, -ro.z / rd.z);
  if (rd.y < 0.) t1 = min(t1, -ro.y / rd.y); else if (rd.y > 0.) t0 = max(t0, -ro.y / rd.y);
  if (t1 <= t0) discard;
  float dt = (t1 - t0) / 14., j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 acc = vec3(0.);
  for (int i = 0; i < 14; i++) { float t = t0 + (float(i) + j) * dt; vec3 p = ro + rd * t;
    float dens = .60 + .40 * sin(p.x * 1.7 + p.y * 2.3 + uT * .21) * sin(p.z * 1.3 - p.y * 1.9 - uT * .17);
    acc += beamAt(A + B * t, 2.2, .5) * dens * exp(-p.z * .04); }
  o = vec4(acc * dt * uDust * (.55 + .9 * pow(max(dot(rd, -LD), 0.), 3.)), 0.); }` }, ADD)));
    m.position.set(0, (HC + RW + 0.4) / 2 - 0.2, ((HC + RW) / KS + 0.6) / 2 - 0.3); m.frustumCulled = false; m.renderOrder = 5; root.add(m); }
  // and the motes of dust that drift in it
  const NDUST = 800;
  { const p = [], a = [];
    for (let i = 0; i < NDUST; i++) { const r = RW * 0.97 * Math.sqrt(hsh(i * 1.7 + 3)), ph = hsh(i * 2.9 + 5) * 6.2832; p.push(r * Math.cos(ph), r * Math.sin(ph), hsh(i * 4.3 + 1)); a.push(hsh(i * 5.7 + 9), 0.011 + 0.017 * hsh(i * 8.3 + 4)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(a), 2));
    const m = new THREE.Points(g, raw(Object.assign({ depthTest: true, depthWrite: false,
      vertexShader: `precision highp float; in vec3 position; in vec2 aS; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform float uT, uPx; out vec3 vC;
${COMMON}${PIC}void main() { float seed = aS.x; vec2 q = position.xy + .14 * vec2(sin(uT * .23 + seed * 40.), cos(uT * .19 + seed * 31.));
  float s = fract(position.z + uT * .004 * (.4 + seed)) * (HC + q.y) / SA;
  vec3 w = vec3(q.x, HC + q.y, 0.) + LD * s;
  float tw = .25 + .75 * pow(.5 + .5 * sin(uT * (.9 + 1.8 * seed) + seed * 70.), 3.);
  vec4 mv = viewMatrix * vec4(w, 1.); float core = aS.y * uPx / max(-mv.z, .1), size = clamp(core, 1.6, 40.);
  vC = beamAt(q, 2., .3) * tw * .42 * min(1., (core * core + .4) / (size * size)) * smoothstep(.0, .5, s);
  gl_Position = projectionMatrix * mv; gl_PointSize = size; }`,
      fragmentShader: `precision highp float; in vec3 vC; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard; o = vec4(vC * (exp(-r2 * 5.) - .0067 + .9 * exp(-r2 * 26.)), 0.); }` }, ADD)));
    m.frustumCulled = false; m.renderOrder = 6; root.add(m); }

  // ----- where the two are: each drifts alone into the shaft; then they climb it, turning round each other, to their places in the middle of the opening
  const P0 = [[-5.2, 1.5, 6.4], [5.4, 1.9, 7.4]], P1 = [0.85, 2.25, 5.0], HOME = [[PIV[0][0], HC + PIV[0][1], ZG], [PIV[1][0], HC + PIV[1][1], ZG]];
  function hero(t, k) {
    const sg = k ? 1 : -1, a = sm((t - (k ? 3.0 : 0)) / 3.0), e = sm((t - T_UP) / (T_SET - T_UP)), bob = 1 - e;
    let p = [mix(P0[k][0], sg * P1[0], a), mix(P0[k][1], P1[1], a) + 0.10 * Math.sin(t * 1.3 + sg) * bob, mix(P0[k][2], P1[2], a)];
    if (e > 0) { const rad = mix(P1[0], Math.abs(PIV[k][0]), e) + 0.55 * Math.sin(Math.PI * e), ph = (k ? 0 : Math.PI) + 4 * Math.PI * e, cy = mix(P1[1], HOME[k][1], e), cz = mix(P1[2], ZG, e), o = 0.7 * rad * Math.sin(ph);
      p = [rad * Math.cos(ph), cy + o * CA + 0.10 * Math.sin(t * 1.3 + sg) * bob, cz + o * SA * bob]; }
    return { p, yaw: (-sg * 0.36 + 0.42 * Math.sin(t * 0.7 + sg * 1.3)) * bob + 2 * Math.PI * e, tilt: 0.30 * Math.sin(t * 0.9 + 2 + sg) * bob, roll: 0.25 * Math.sin(t * 0.6 + sg * 2) * bob };
  }

  // ----- the eye's way: t; how far it keeps to the gold one, to the rose one (the rest: to a place of its own, x, y, z); how much must fit: half the width, half the height; from the side; from above; how soft what is near and far gets
  const FIN = [0, 3.3, 5.5], EL_END = 0.40;
  const CAM = [
    [0.0, 1, 0, 0, 0, 0, 1.5, 1.6, 0.55, 0.12, 0.10],
    [2.6, 1, 0, 0, 0, 0, 1.5, 1.6, 0.20, 0.16, 0.10],
    [3.3, 0, 0, 0, 2.9, 4.6, 4.3, 4.4, 0.0, 0.20, 0.22],
    [4.1, 0, 1, 0, 0, 0, 1.6, 1.7, -0.55, 0.12, 0.10],
    [5.6, 0, 1, 0, 0, 0, 1.5, 1.6, -0.20, 0.16, 0.10],
    [T_UP, 0.5, 0.5, 0, 0, 0, 2.0, 2.0, 0.0, 0.22, 0.12],
    [7.7, 0.5, 0.5, 0, 0, 0, 2.4, 2.6, 0.40, -0.16, 0.14],
    [T_SET, 0, 0, 0, HC + 0.3, 0, 1.5, 1.7, 0.22, -0.06, 0.10],
    [10.2, 0, 0, 0, HC, 0, 3.3, 3.5, 0.10, 0.0, 0.16],
    [12.6, 0, 0, 0, 3.7, 2.4, 4.9, 5.4, -0.42, 0.14, 0.30],
    [15.6, 0, 0, 0, HC, 0, 3.6, 3.7, 0.0, 0.04, 0.18],
    [18.2, 0, 0, 0, 2.4, 6.2, 5.3, 4.8, 0.80, 0.20, 0.30],
    [21.0, 0, 0, FIN[0], FIN[1], FIN[2], 3.75, 8.3, 0.0, EL_END, 0.45],
    [T_GLOW, 0, 0, FIN[0], FIN[1], FIN[2], 3.85, 8.4, 0.0, EL_END, 0.45],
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
    // drawn back so far that the whole bead is seen, the eye comes nearer: the window keeps its place in the glass
    const wide = sm((vhNow - vh) / (1 - vh));
    const D = mix(Math.max(e[6] / tanH, e[7] / tanV), RBEAD / KQ, wide);
    const c = [0, 1, 2].map(i => mix(e[3 + i] * own + g[i] * e[1] + r[i] * e[2], FIN[i], wide));
    const az = mix(e[8], 0, wide) + 0.006 * Math.sin(t * 0.31), el = mix(e[9], EL_END, wide) + 0.003 * Math.sin(t * 0.23);
    const pos = [c[0] + D * Math.cos(el) * Math.sin(az), Math.max(0.35, c[1] + D * Math.sin(el)), Math.max(0.6, c[2] + D * Math.cos(el) * Math.cos(az))];
    return { pos, tgt: c, focus: D, ap: mix(e[10], 0.45, wide), wide, exp: 1.2, bloom: 0.40, ext: mix(Math.max(e[6], e[7]), RBEAD, wide) };
  }

  // st as the stage has it; c: asp the screen's shape, pxq the pixels for one bead radius as drawn
  const pulse = (a, tau) => a < 0 ? 0 : (1 - Math.exp(-a / 0.06)) * Math.exp(-a / tau);
  const set3 = (u, a, b, k, s) => u.value.set(mix(a[0], b[0], k) * s, mix(a[1], b[1], k) * s, mix(a[2], b[2], k) * s);
  const m4 = new THREE.Matrix4();
  function frame(st, c) {
    const t = st.t;
    const beatT = Math.max(0, t - T_BEAT), beat = sm((t - T_BEAT) / 1.2) * (Math.pow(Math.max(0, Math.sin(beatT * 2.4)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(beatT * 2.4 - 0.5)), 6));
    const sun = sm((t - T_SUN) / (T_DAY - T_SUN)), set = sm((t - T_SET + 0.22) / 0.22), flash = pulse(t - T_SET, 0.8);
    U.uTs.value = t; U.uPx.value = c.pxq / KQ; U.uNight.value = 1 - sun;
    set3(U.uBeamC, [0.27, 0.31, 0.48], [2.7, 2.25, 1.6], sun, 1 + 0.30 * beat);
    set3(U.uOut, [0.24, 0.27, 0.40], [0.84, 0.74, 0.58], sun, 1 + 0.22 * beat);
    set3(U.uWin, [0.12, 0.155, 0.30], [0.55, 0.40, 0.34], sun, 1 + 0.2 * beat);
    set3(U.uAmb, [0.014, 0.018, 0.034], [0.030, 0.026, 0.024], sun, 1);
    set3(U.uBounce, [0.012, 0.014, 0.024], [0.15, 0.10, 0.085], sun, 1 + 0.3 * beat);
    set3(U.uRim, [0.05, 0.07, 0.15], [0.40, 0.26, 0.20], sun, 1 + 0.25 * beat);
    U.uDust.value = mix(0.050, 0.034, sun);
    const H = [hero(t, 0), hero(t, 1)];
    [[gold, U.uGP, U.uGM], [rose, U.uRP, U.uRM]].forEach(([h, up, um], k) => { const s = H[k], p = s.p;
      h.m.position.set(p[0], p[1], p[2]); h.m.rotation.set(s.tilt, s.yaw, s.roll); h.m.updateMatrixWorld();
      h.u.uHero.value.w = set; h.u.uFlash.value = flash * 1.3 + 0.13 * (1 - set);
      const inB = 1 - sm((Math.hypot(p[0], p[1] + KS * p[2] - HC) - (RW - 0.6)) / 0.6);
      up.value.set(p[0], p[1], p[2], inB * (1 - sm((t - T_SET) / 0.45))); um.value.setFromMatrix4(m4.extractRotation(h.m.matrixWorld)); });
    const L = look(t, c.asp, st.vh, 1 / st.rn, H[0].p, H[1].p);
    L.exp = mix(1.75, 1.12, sun) * Math.min(1, 0.25 + t / 1.6);
    return L;
  }
  return { scene, camera, frame, depthCoc: true, edge: [1.0, 0.84, 0.70], last: null, T: { T_UP, T_SET, T_C0, T_C1, T_SUN, T_DAY, T_GLOW, T_BEAT }, count: NPC, root };
}

export function startHeartsV40(root, assets) {
  const glc = root.querySelector("#hv40-gl");
  const stage = makeStage(THREE, root.querySelector("#hv40-3d")), stained = makeStained(THREE, stage);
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
  const MORN = (STORM + STEP) % N, MEAD = (MORN + STEP) % N, TIDE = (MEAD + STEP) % N, SKY = (TIDE + STEP) % N, LAKE = (SKY + STEP) % N, CLOTH = (LAKE + STEP) % N, DRESS = (CLOTH + STEP) % N, KITES = (DRESS + STEP) % N, OASIS = (KITES + STEP) % N, SNOW = (OASIS + STEP) % N, CHOC = (SNOW + STEP) % N, INK = (CHOC + STEP) % N, BLOOM = (INK + STEP) % N, SEA = (BLOOM + STEP) % N, CRANES = (SEA + STEP) % N, DOMINOES = (CRANES + STEP) % N, CLOCK = (DOMINOES + STEP) % N, MAGNETS = (CLOCK + STEP) % N, FIRE = (MAGNETS + STEP) % N, BALLOON = (FIRE + STEP) % N, TRAIN = (BALLOON + STEP) % N, UMB = (TRAIN + STEP) % N, MARB = (UMB + STEP) % N, HOUSE = (MARB + STEP) % N, GRAV = (HOUSE + STEP) % N, HOME = (GRAV + STEP) % N;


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
  vec3 glowC = storm ? mix(vec3(.80, .82, 1.), vec3(1.), fl) * (1. + 1.4 * fl) : vI.z > 27.5 ? vec3(1., .82, .68) : vI.z > 26.5 ? vec3(.80, .82, 1.) : vI.z > 25.5 ? vec3(1., .82, .70) : vI.z > 24.5 ? vec3(1., .80, .68) : vI.z > 23.5 ? vec3(1., .80, .78) : vI.z > 22.5 ? vec3(1., .76, .74) : vI.z > 21.5 ? vec3(1., .78, .70) : vI.z > 20.5 ? vec3(1., .80, .72) : vI.z > 19.5 ? vec3(1., .78, .68) : vI.z > 18.5 ? vec3(1., .80, .66) : vI.z > 17.5 ? vec3(1., .80, .62) : vI.z > 16.5 ? vec3(1., .84, .74) : vI.z > 15.5 ? vec3(.62, .92, 1.) : vI.z > 14.5 ? vec3(1., .80, .78) : vI.z > 13.5 ? vec3(1., .90, .74) : vI.z > 12.5 ? vec3(1., .86, .66) : vI.z > 11.5 ? vec3(.80, .88, 1.) : vI.z > 10.5 ? vec3(.86, 1., .84) : vI.z > 9.5 ? vec3(.80, .91, 1.) : dress ? vec3(1., .92, .82) : cloth ? vec3(1., .86, .66) : lake ? vec3(1., .78, .56) : sky6 ? vec3(.86, .80, 1.) : tide ? vec3(1., .76, .66) : noon ? vec3(.84, 1., .74) : ours ? vec3(1., .86, .58) : tint;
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
  if (lod > 0. && vI.z < 27.5) {
    // its picture on the sheet: the nearest one back from ours is the largest, since it is the one seen largest
    float k = 28. - vI.z;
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
      inst[k + 4] = i === HOME ? 28 : i === GRAV ? 27 : i === HOUSE ? 26 : i === MARB ? 25 : i === UMB ? 24 : i === TRAIN ? 23 : i === BALLOON ? 22 : i === FIRE ? 21 : i === MAGNETS ? 20 : i === CLOCK ? 19 : i === DOMINOES ? 18 : i === CRANES ? 17 : i === SEA ? 16 : i === BLOOM ? 15 : i === INK ? 14 : i === CHOC ? 13 : i === SNOW ? 12 : i === OASIS ? 11 : i === KITES ? 10 : i === DRESS ? 9 : i === CLOTH ? 8 : i === LAKE ? 7 : i === SKY ? 6 : i === TIDE ? 5 : i === MEAD ? 4 : i === MORN ? 3 : i === STORM ? 2 : 1;
      let ds = Math.abs(i / N - sweep); ds = Math.min(ds, 1 - ds);
      let b = out * (0.75 * Math.exp(-ds * ds * 900) + 0.10 * Math.sin(clock * 2.3 + i * 2.4));
      if (i === HOME) b += out * (0.9 + 0.3 * Math.sin(clock * 1.1 + 2));
      if (i === GRAV) b += out * (0.8 + 0.3 * Math.sin(clock * 0.45 + 25));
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
    stage.draw(stained, { t: clock, bx: inst[0] / (h * asp), by: inst[1] / h, rn: inst[2] / h, px: inst[2] * ppu, b: inst[5], vh: h0 / RAD });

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
