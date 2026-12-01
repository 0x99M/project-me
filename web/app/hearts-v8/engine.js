// The /hearts-v8 engine: everything the earlier seven did, as one story.
//
//   Among billions (v3, v4)   a universe of hearts in the shape of a heart; one golden heart crosses it to one rose heart
//   The spring (v6, v5)       she is cracked; a clear spring rises, gold runs into the cracks, and the two dissolve
//                             into gold and rose ink that settles into a single heart
//   The name, the promise     her initial is traced on it (v1), and it is held until it is full of light (v2)
//   Wings (v7)                it opens down its middle into a butterfly; the water rises as butterflies, the hearts of
//                             the sky wake, and they fly to the moon, where the water becomes a home
//   Everything, at home (v4)  the eye comes up to the home; the whole universe of hearts gathers inside it, and the
//                             butterflies fly in and build one heart there, each in its own place
//
// Two canvases. The lower one is WebGL: the sky, the water, the ink and everything that flies are drawn by the
// graphics chip, so a frame costs almost nothing however many hearts are in it. The upper one is an ordinary 2D
// canvas for the few things drawn by hand (the jewel heart, the cracks, the letter, the home) and is only painted
// while one of them is on screen. startHeartsV8(root) returns a cleanup.
export function startHeartsV8(root) {
  "use strict";
  const glc = root.querySelector("#hv8-gl"), ov = root.querySelector("#hv8-ov"), ctx = ov.getContext("2d");
  const sigEl = root.querySelector("#hv8-sig"), againBtn = root.querySelector("#hv8-again");
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cssVars = getComputedStyle(root);
  const FONT = (cssVars.getPropertyValue("--font-hv8-script").trim() || '"Great Vibes"') + ', "Snell Roundhand", cursive';
  const NUMF = (cssVars.getPropertyValue("--font-hv8-num").trim() || '"Cormorant Garamond"') + ', "Iowan Old Style", Georgia, serif';
  const listeners = [];
  function on(el, ev, fn, o) { el.addEventListener(ev, fn, o); listeners.push([el, ev, fn, o]); }
  let dead = false, raf = 0;

  // ---------- helpers
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  function pulse(ph) { // one heartbeat: a strong beat and a softer one
    ph = ph - Math.floor(ph);
    return Math.exp(-Math.pow((ph - 0.1) / 0.07, 2)) + 0.55 * Math.exp(-Math.pow((ph - 0.34) / 0.07, 2));
  }
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let k = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k;
      return ((k ^ (k >>> 14)) >>> 0) / 4294967296;
    };
  }
  let R = rng(20270313), runs = 0;
  const rnd = (a, b) => a + R() * (b - a);
  let touched = false;
  function vib(p) { if (!touched) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch { /* no haptics here */ } }
  // critically damped spring: smooth acceleration, no jumps when the target moves
  function spring(o, tx, ty, w, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let k = 0; k < n; k++) {
      o.vx += (w * w * (tx - o.x) - 2 * w * o.vx) * h; o.vy += (w * w * (ty - o.y) - 2 * w * o.vy) * h;
      o.x += o.vx * h; o.y += o.vy * h;
    }
  }
  function angTo(a, b, k) { let d = b - a; d -= Math.round(d / TAU) * TAU; return a + d * k; }
  const mod = (a, n) => ((a % n) + n) % n;
  function pip(poly, x, y) { // inside a polygon?
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  const GONE = 3, FOLD = 7, BORN = 8, UNBORN = 9, WAKE = 0.85, FOLD_T = 0.8; // a butterfly is asleep (0), waking (1), awake (2), or one of these

  // ---------- the heart from the earlier versions, moved so its bottom point is the origin. Split down the middle,
  // each half is a wing: the point is where the wings meet, and a butterfly opens by fanning the halves apart about it.
  const SEG = [[[0, 0], [-4, -4], [-44, -28], [-44, -56]], [[-44, -56], [-44, -72], [-32, -82], [-19, -82]], [[-19, -82], [-10, -82], [-3, -77], [0, -69]]];
  const WING = new Path2D(), EDGE = new Path2D(), HEART = new Path2D(); // the left half; its curved edge alone; both halves
  WING.moveTo(0, 0); EDGE.moveTo(0, 0); HEART.moveTo(0, 0);
  for (const s of SEG) { WING.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]); EDGE.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]); HEART.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]); }
  WING.closePath();
  for (let k = SEG.length - 1; k >= 0; k--) { const s = SEG[k]; HEART.bezierCurveTo(-s[2][0], s[2][1], -s[1][0], s[1][1], -s[0][0], s[0][1]); }
  HEART.closePath();
  const GLOSS = new Path2D("M-34 -53 C -35 -64, -28 -73, -18 -75");
  const OUT = (function () { // the curved edge as points, from the point up over the lobe to the cleft, with running length
    const pts = [];
    for (const s of SEG) for (let k = 0; k < 40; k++) {
      const q = k / 40, u = 1 - q;
      pts.push([u * u * u * s[0][0] + 3 * u * u * q * s[1][0] + 3 * u * q * q * s[2][0] + q * q * q * s[3][0],
        u * u * u * s[0][1] + 3 * u * u * q * s[1][1] + 3 * u * q * q * s[2][1] + q * q * q * s[3][1], 0]);
    }
    pts.push([0, -69, 0]);
    for (let k = 1; k < pts.length; k++) pts[k][2] = pts[k - 1][2] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    return pts;
  })();
  const OUT_LEN = OUT[OUT.length - 1][2];
  function outAt(f) { // a point a fraction f along the curved edge, and the direction pointing into the wing
    const L = clamp(f, 0, 1) * OUT_LEN; let k = 1;
    while (k < OUT.length - 1 && OUT[k][2] < L) k++;
    const a = OUT[k - 1], b = OUT[k], q = (L - a[2]) / Math.max(1e-6, b[2] - a[2]), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [a[0] + dx * q, a[1] + dy * q, -dy / d, dx / d];
  }
  function inWing(x, y) { // inside the left half?
    let c = false;
    for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) {
      const a = OUT[i], b = OUT[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  const TH = 52 * RAD;                       // how far each forewing swings out from the heart
  const HIND0 = 42 * RAD, HIND1 = 157 * RAD; // the hindwings wait behind the forewings, then fan down
  const HS = 0.72;                           // a hindwing is the same half-heart, smaller and turned over
  const HCY = -41;                           // the heart's centre, above the point
  const VEINS = [0.33, 0.43, 0.52, 0.61, 0.7, 0.79, 0.89];

  // ---------- colours: three golds and three roses, the first of each being the pair the story starts with, and two
  // the colour of clear water, a little see-through.
  const PAL = [
    { s: ["#fff9df", "#fbe39c", "#eec05c", "#c98d2e", "#8e5a16"], dark: "58,30,0", vein: "rgba(118,68,10,.5)", pearl: "#fffaf0" },
    { s: ["#fffdf2", "#fbeec4", "#efd692", "#cba85b", "#96732e"], dark: "62,40,6", vein: "rgba(130,90,30,.45)", pearl: "#ffffff" },
    { s: ["#ffeab4", "#f6c96b", "#dd9d3c", "#b0701e", "#74450d"], dark: "50,24,0", vein: "rgba(100,54,6,.5)", pearl: "#fff3d6" },
    { s: ["#ffd5dc", "#ff829b", "#e83a5f", "#a91638", "#63081e"], dark: "58,0,14", vein: "rgba(255,216,150,.62)", pearl: "#ffe9c4" },
    { s: ["#fff2f4", "#ffc8d4", "#f490a8", "#cf4d70", "#8a2345"], dark: "70,10,34", vein: "rgba(255,236,200,.6)", pearl: "#fff6e4" },
    { s: ["#ffbbc6", "#f25271", "#c51d45", "#870f2d", "#4c0416"], dark: "44,0,10", vein: "rgba(255,206,140,.6)", pearl: "#ffe2b0" },
    { s: ["#fbffff", "#cdf5fb", "#8fe0ef", "#49b9d9", "#1f86ad"], dark: "0,46,70", vein: "rgba(240,253,255,.55)", pearl: "#ffffff", rim: ["#ffffff", "#c6f1fa", "#62c3df", "#eafcff", "#96dcee"], a: 0.86 },
    { s: ["#ffffff", "#e6fbfd", "#b7edf5", "#79d0e4", "#429fbe"], dark: "6,60,84", vein: "rgba(255,255,255,.6)", pearl: "#ffffff", rim: ["#ffffff", "#dbf7fc", "#7fd0e6", "#f2fdff", "#aee6f2"], a: 0.8 },
  ];
  const RIM = ["#fff3cf", "#e8c47e", "#a9772f", "#f3d99a", "#c8964a"];

  // One wing, drawn as the left half in heart units. detail: 0 for the smallest sprites, 2 for the large butterfly.
  function drawWing(g, pal, detail, veinP, pearlP, lw) {
    const gr = g.createRadialGradient(-27, -63, 2, -21, -45, 66);
    gr.addColorStop(0, pal.s[0]); gr.addColorStop(0.2, pal.s[1]); gr.addColorStop(0.5, pal.s[2]); gr.addColorStop(0.82, pal.s[3]); gr.addColorStop(1, pal.s[4]);
    g.fillStyle = gr; g.fill(WING);
    g.save(); g.clip(WING);
    const sh = g.createRadialGradient(0, 0, 0, 0, 0, 52);
    sh.addColorStop(0, "rgba(" + pal.dark + ",.62)"); sh.addColorStop(1, "rgba(" + pal.dark + ",0)");
    g.fillStyle = sh; g.fillRect(-48, -86, 50, 88);
    g.strokeStyle = "rgba(" + pal.dark + ",.25)"; g.lineWidth = 13; g.stroke(EDGE);
    if (detail > 0 && veinP > 0) {
      g.strokeStyle = pal.vein; g.lineWidth = Math.max(0.85, lw * 0.5); g.lineCap = "round";
      for (let k = 0; k < VEINS.length; k++) {
        const e = outAt(VEINS[k]), bow = lerp(-0.11, 0.13, k / (VEINS.length - 1));
        const cx = e[0] * 0.5 - e[1] * bow, cy = e[1] * 0.5 + e[0] * bow, n = Math.max(2, Math.round(14 * veinP));
        g.beginPath(); g.moveTo(0, 0);
        for (let j = 1; j <= n; j++) { const q = (j / n) * veinP, u = 1 - q; g.lineTo(2 * u * q * cx + q * q * e[0], 2 * u * q * cy + q * q * e[1]); }
        g.stroke();
      }
    }
    if (detail > 1) {
      const hl = g.createRadialGradient(-28, -61, 0, -28, -61, 24);
      hl.addColorStop(0, "rgba(255,255,255,.5)"); hl.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = hl; g.fillRect(-52, -86, 50, 50);
      if (pearlP > 0) {
        g.fillStyle = pal.pearl; const ga = g.globalAlpha;
        for (let k = 0; k < 9; k++) {
          const a = clamp(pearlP * 9 - k, 0, 1); if (a <= 0) break;
          const e = outAt(0.3 + k * 0.07), r = (1.25 + 0.75 * Math.sin((k / 8) * Math.PI)) * a;
          g.globalAlpha = ga * 0.85 * a; g.beginPath(); g.arc(e[0] + e[2] * 6.4, e[1] + e[3] * 6.4, r, 0, TAU); g.fill();
        }
        g.globalAlpha = ga;
      }
    }
    g.restore();
    const rim = g.createLinearGradient(-44, -82, 0, 0), rc = pal.rim || RIM;
    rim.addColorStop(0, rc[0]); rim.addColorStop(0.35, rc[1]); rim.addColorStop(0.62, rc[2]); rim.addColorStop(0.85, rc[3]); rim.addColorStop(1, rc[4]);
    g.strokeStyle = rim; g.lineWidth = lw; g.lineJoin = "round"; g.stroke(pal.whole ? EDGE : WING);
    if (detail > 1) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.8; g.lineCap = "round"; g.stroke(GLOSS); }
  }
  function drawBody(g, a, lw, cool) {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha *= a;
    g.strokeStyle = cool ? "#c4ecf6" : "#d9b468"; g.lineWidth = Math.max(0.8, lw * 0.55); g.lineCap = "round";
    g.beginPath(); g.moveTo(-1, -14); g.quadraticCurveTo(-3, -27, -12, -36); g.moveTo(1, -14); g.quadraticCurveTo(3, -27, 12, -36); g.stroke();
    g.fillStyle = cool ? "#eefcff" : "#f3d58c"; g.beginPath(); g.arc(-12, -36, 1.5, 0, TAU); g.arc(12, -36, 1.5, 0, TAU); g.fill();
    const bw = Math.max(2.5, lw * 1.4), bg = g.createLinearGradient(-bw, 0, bw, 0);
    bg.addColorStop(0, cool ? "#0b3243" : "#1b0d07"); bg.addColorStop(0.45, cool ? "#5aa9c2" : "#7a5526"); bg.addColorStop(1, cool ? "#0b3243" : "#1b0d07");
    g.fillStyle = bg;
    g.beginPath(); g.moveTo(-bw * 0.85, 1); g.quadraticCurveTo(-bw, 15, 0, 30); g.quadraticCurveTo(bw, 15, bw * 0.85, 1); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(0, -3.5, bw * 1.18, 7.2, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, -12.4, Math.max(2.9, bw), 0, TAU); g.fill();
    g.restore();
  }
  // A whole butterfly about its wing point. open 0 is the heart, 1 the butterfly; flap narrows the wings as they lift.
  function drawButterfly(g, o) {
    const e = o.open, th = TH * e, ha = lerp(HIND0, HIND1, e);
    g.save(); g.scale(o.flap, 1);
    if (e > 0.015) for (let sd = -1; sd <= 1; sd += 2) {
      g.save(); if (sd > 0) g.scale(-1, 1);
      g.rotate(-ha); g.scale(-HS, HS);
      drawWing(g, sd < 0 ? o.palL : o.palR, Math.min(o.detail, 1), o.vein, 0, o.lw / HS);
      g.restore();
    }
    for (let sd = -1; sd <= 1; sd += 2) {
      g.save(); if (sd > 0) g.scale(-1, 1);
      g.rotate(-th);
      drawWing(g, sd < 0 ? o.palL : o.palR, o.detail, o.vein, o.pearl, o.lw);
      g.restore();
    }
    if (o.fill > 0.01 && e < 0.06) { // warm light rising inside the closed heart
      const y = -84 * o.fill, a = (1 - e / 0.06);
      g.save(); g.clip(HEART); g.globalCompositeOperation = "lighter";
      const fg = g.createLinearGradient(0, y - 12, 0, 2);
      fg.addColorStop(0, "rgba(255,236,170,0)"); fg.addColorStop(Math.min(0.5, 14 / (2 - y + 12)), "rgba(255,236,170," + (0.5 * a) + ")"); fg.addColorStop(1, "rgba(255,190,120," + (0.22 * a) + ")");
      g.fillStyle = fg; g.fillRect(-48, y - 12, 96, 16 - y);
      g.restore();
    }
    if (o.letters > 0.01) {
      g.font = "25px " + FONT; g.textAlign = "center"; g.textBaseline = "middle";
      g.save(); g.rotate(-th); g.globalAlpha *= o.letters; g.fillStyle = "rgba(112,62,6,.62)"; g.fillText("M", -21, -38); g.restore();
      g.save(); g.rotate(th); g.globalAlpha *= o.letters; g.fillStyle = "rgba(255,236,196,.8)"; g.fillText("S", 21, -38); g.restore();
    }
    g.restore();
    if (!o.nobody) drawBody(g, smooth(0.3, 0.9, e), o.lw, !!o.palL.rim);
  }
  const FLMIN = Math.cos(78 * RAD);
  function dot(rgb, size) {
    const o = document.createElement("canvas"); o.width = o.height = size; const g = o.getContext("2d"), m = size / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, "rgba(255,252,244,1)"); gr.addColorStop(0.16, "rgba(" + rgb + ",.95)"); gr.addColorStop(0.42, "rgba(" + rgb + ",.4)"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr; g.fillRect(0, 0, size, size); return o;
  }
  function haze(rgb, size) {
    const o = document.createElement("canvas"); o.width = o.height = size; const g = o.getContext("2d"), m = size / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, "rgba(" + rgb + ",.55)"); gr.addColorStop(0.35, "rgba(" + rgb + ",.2)"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr; g.fillRect(0, 0, size, size); return o;
  }
  function miniHeart(pal) {
    const o = document.createElement("canvas"); o.width = o.height = 40; const g = o.getContext("2d");
    g.translate(20, 36); g.scale(0.36, 0.36);
    const gr = g.createRadialGradient(-16, -58, 2, 0, -40, 60); gr.addColorStop(0, pal.s[0]); gr.addColorStop(0.5, pal.s[2]); gr.addColorStop(1, pal.s[3]);
    g.fillStyle = gr; g.shadowColor = pal.s[2]; g.shadowBlur = 5; g.fill(HEART); return o;
  }
  const KH = 4; // particles: 0..3 are motes of light (gold, rose, white, water); 4..6 are small hearts
  const DOTS = [dot("255,214,130", 32), dot("255,130,160", 32), dot("255,246,226", 32), dot("150,226,246", 32)];
  const HEARTS = [miniHeart(PAL[0]), miniHeart(PAL[3]), miniHeart(PAL[6])];
  const HAZE_GOLD = haze("255,206,128", 128), HAZE_ROSE = haze("255,112,146", 128), HAZE_WARM = haze("255,226,186", 128), HAZE_AQUA = haze("120,214,240", 128), HAZE_MOON = haze("255,243,218", 128);
  function hazePair(w, dx, a) { // gold on the left and rose on the right, as one picture
    const o = document.createElement("canvas"); o.width = w; o.height = 128; const g = o.getContext("2d");
    g.globalCompositeOperation = "lighter"; g.drawImage(HAZE_GOLD, 0, 0); g.globalAlpha = a; g.drawImage(HAZE_ROSE, dx, 0); return o;
  }
  const HAZE_DUO = hazePair(134, 6, 0.84), HAZE_PAIR = hazePair(160, 32, 1);
  const CAU_N = 192;
  const CAU = (function () {
    const n = CAU_N, c = document.createElement("canvas"); c.width = c.height = n;
    const g = c.getContext("2d"), img = g.createImageData(n, n), D = img.data, r = rng(77), pts = [];
    for (let k = 0; k < 13; k++) pts.push([r() * n, r() * n]);
    for (let y0 = 0; y0 < n; y0++) for (let x0 = 0; x0 < n; x0++) {
      // the lookup is bent by sines that tile, so the net comes out curved
      const x = x0 + 7 * Math.sin((y0 / n) * TAU * 2 + 1.3) + 4 * Math.sin((x0 / n + y0 / n) * TAU * 3);
      const y = y0 + 7 * Math.sin((x0 / n) * TAU * 2 + 0.4) + 4 * Math.sin((x0 / n - y0 / n) * TAU * 3);
      let f1 = 1e9, f2 = 1e9;
      for (let k = 0; k < pts.length; k++) for (let oy = -n; oy <= n; oy += n) for (let ox = -n; ox <= n; ox += n) {
        const dx = x - pts[k][0] - ox, dy = y - pts[k][1] - oy, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const v = Math.pow(clamp(1 - (f2 - f1) / 10, 0, 1), 2.4) * (0.55 + 0.45 * Math.sin(f1 * 0.15));
      const o = (y0 * n + x0) * 4; D[o] = 222; D[o + 1] = 252; D[o + 2] = 255; D[o + 3] = v * 255;
    }
    g.putImageData(img, 0, 0); return c;
  })();
  // ---------- the home on the moon, in its own units: the middle of its doorstep is the origin, and up is negative
  const HOME_PTS = [[-60, 0], [-60, -76], [-78, -76], [0, -152], [32, -120.8], [32, -141], [51, -141], [51, -102.3], [78, -76], [60, -76], [60, 0]];
  function roundPoly(pts, rad) {
    const P = new Path2D(), n = pts.length;
    for (let k = 0; k < n; k++) {
      const a = pts[(k + n - 1) % n], b = pts[k], c = pts[(k + 1) % n];
      const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(rad, d1 / 2, d2 / 2);
      const x1 = b[0] + ((a[0] - b[0]) / d1) * r, y1 = b[1] + ((a[1] - b[1]) / d1) * r;
      if (k) P.lineTo(x1, y1); else P.moveTo(x1, y1);
      P.quadraticCurveTo(b[0], b[1], b[0] + ((c[0] - b[0]) / d2) * r, b[1] + ((c[1] - b[1]) / d2) * r);
    }
    P.closePath(); return P;
  }
  const HOME = roundPoly(HOME_PTS, 7), DOOR = new Path2D();
  const WINL = roundPoly([[-47, -30], [-47, -52], [-29, -52], [-29, -30]], 4), WINR = roundPoly([[29, -30], [29, -52], [47, -52], [47, -30]], 4);
  DOOR.moveTo(-13, 0); DOOR.lineTo(-13, -33); DOOR.arc(0, -33, 13, Math.PI, 0); DOOR.lineTo(13, 0); DOOR.closePath();

  // ---------- where each butterfly belongs in the great heart, and in the great butterfly it opens into.
  // Everything is measured around the wing point: r0, a0 in the heart and r1, a1 in the butterfly (a = 0 is up).
  function formationTargets(n) {
    const half = n / 2;
    function lattice(count) { // evenly spread points inside the left half, a little irregular like anything alive
      const gen = function (d) {
        const pts = [];
        for (let row = 0, y = -84; y < 0; y += d * 0.866, row++) for (let x = -46 + ((row % 2) * d) / 2; x < -d * 0.3; x += d) if (inWing(x, y)) pts.push([x, y]);
        return pts;
      };
      let lo = 1.5, hi = 40;
      for (let it = 0; it < 24; it++) { const mid = (lo + hi) / 2; if (gen(mid).length >= count) lo = mid; else hi = mid; }
      const pts = gen(lo);
      while (pts.length > count) pts.splice((R() * pts.length) | 0, 1);
      for (const p of pts) for (let k = 0; k < 4; k++) {
        const x = p[0] + rnd(-0.3, 0.3) * lo, y = p[1] + rnd(-0.3, 0.3) * lo;
        if (x < -lo * 0.2 && inWing(x, y)) { p[0] = x; p[1] = y; break; }
      }
      return pts;
    }
    const pts = lattice(half), nh = Math.round(half * 0.34);
    const hindPts = lattice(nh).map(function (p) { // the hindwing: turned over, smaller, swung down
      const x = -p[0] * HS, y = p[1] * HS, c = Math.cos(-HIND1), s = Math.sin(-HIND1);
      return [x * c - y * s, x * s + y * c];
    });
    const ang = (p) => Math.atan2(p[0], -p[1]);
    const hindIdx = [];
    for (let j = 0; j < half; j++) if (Math.floor(((j + 1) * nh) / half) > Math.floor((j * nh) / half)) hindIdx.push(j);
    hindIdx.sort((a, b) => ang(pts[a]) - ang(pts[b])); hindPts.sort((a, b) => ang(a) - ang(b));
    const to = new Array(half);
    for (let k = 0; k < hindIdx.length; k++) to[hindIdx[k]] = hindPts[k];
    const out = [];
    for (let j = 0; j < half; j++) {
      const p = pts[j], r0 = Math.hypot(p[0], p[1]), a0 = ang(p), q = to[j];
      const r1 = q ? Math.hypot(q[0], q[1]) : r0, a1 = q ? ang(q) : a0 - TH;
      out.push({ sd: -1, r0: r0, a0: a0, r1: r1, a1: a1 }, { sd: 1, r0: r0, a0: -a0, r1: r1, a1: -a1 });
    }
    for (let k = out.length - 1; k > 0; k--) { const j = (R() * (k + 1)) | 0, x = out[k]; out[k] = out[j]; out[j] = x; }
    return out;
  }


  // ---------- the GL layer: the sky, the water, the ink and everything that flies
  let gl = null;
  try { gl = glc.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: !!window.__hv8Keep, powerPreference: "high-performance" }); } catch { gl = null; }
  if (!gl) { root.classList.add("plain"); return function () {}; }
  function shader(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs, fs, attribs) {
    const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    attribs.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p: p, u: u };
  }
  // A shader that is long in the making is made without being waited for, where the browser can do that: the story
  // starts at once, and ready() says when the shader can be used. Where the browser cannot, it is made on the spot.
  const KHR = gl.getExtension("KHR_parallel_shader_compile");
  function programLater(vs, fs, attribs, setup) {
    const p = gl.createProgram(), sv = gl.createShader(gl.VERTEX_SHADER), sf = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(sv, vs); gl.compileShader(sv); gl.shaderSource(sf, fs); gl.compileShader(sf);
    gl.attachShader(p, sv); gl.attachShader(p, sf); attribs.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); }); gl.linkProgram(p);
    const o = { p: p, u: null, bad: false };
    o.ready = function (wait) { // wait: it is needed this instant, so stop and finish it
      if (o.u) return true;
      if (o.bad || (!wait && KHR && !gl.getProgramParameter(p, KHR.COMPLETION_STATUS_KHR))) return false;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { o.bad = true; return false; }
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      o.u = u; setup(o); return true;
    };
    if (!KHR) o.ready(true);
    return o;
  }
  const VS_FULL = "attribute vec2 aPosition;varying vec2 vUv;void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}";
  const GLSL_HASH = "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}";
  const PR = {};
  // the night: the same deep plum as every earlier page, with a breath of cloud in it
  PR.bg = program(VS_FULL, [
    "precision highp float;varying vec2 vUv;uniform vec2 uRes;uniform float uT,uWarm;", GLSL_HASH,
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}",
    "void main(){float asp=uRes.x/uRes.y;vec2 q=(vUv-vec2(.5,.56))*vec2(asp,1.);float r=length(q)/(.78*max(asp,1.));",
    " vec3 col=mix(vec3(.169,.063,.129),vec3(.098,.039,.075),smoothstep(0.,.42,r));col=mix(col,vec3(.043,.024,.035),smoothstep(.42,1.,r));",
    " float n=vn(q*2.4+vec2(uT*.012,3.))*.62+vn(q*5.3-vec2(0.,uT*.016))*.38;",
    " col+=vec3(.06,.02,.05)*n*n*(1.-smoothstep(.15,1.,r));col+=uWarm*vec3(.075,.032,.022)*exp(-r*r*6.);",
    " col+=(hash(gl_FragCoord.xy+fract(uT))-.5)/200.;gl_FragColor=vec4(col,1.);}"
  ].join("\n"), ["aPosition"]);
  // the billions: every point a heart once it is near enough to see
  PR.stars = program([
    "attribute vec4 aPos;attribute vec2 aInfo;uniform vec3 uCam;uniform vec2 uF,uRot;uniform vec4 uFront;uniform float uSize,uT,uWarm,uBeat,uAlpha,uNear,uCrest;",
    "varying vec4 vCol;varying float vHeart,vSoft;",
    "void main(){vec3 p=aPos.xyz;p.xy*=1.+uBeat*.035*(.6+.4*sin(aPos.w*30.));",
    " float cy=cos(uRot.x),sy=sin(uRot.x),cp=cos(uRot.y),sp=sin(uRot.y);",
    " p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy);p=vec3(p.x,p.y*cp-p.z*sp,p.y*sp+p.z*cp);",
    " vec3 v=p-uCam;float z=-v.z;gl_Position=vec4(v.x*uF.x,v.y*uF.y,0.,z);",
    " float fd=distance(aPos.xyz,uFront.xyz)-uFront.w,wf=uWarm*(1.-smoothstep(-18.,0.,fd)),cr=uCrest*exp(-fd*fd/70.);", // warm behind the front, bright at it
    " float s=uSize*aInfo.y/max(z,.01)*(1.+.5*cr);",
    " float tw=.72+.28*sin(uT*(.8+fract(aPos.w*7.3)*2.2)+aPos.w*40.);",
    " float near=1.-smoothstep(uNear*.5,uNear,s);",
    " float a=tw*near*uAlpha*(1.+.35*wf+1.1*cr)*clamp(s*s*.9,.12,1.);",
    " vec3 cool=mix(vec3(.74,.68,.86),vec3(1.,.84,.88),fract(aPos.w*3.1));",
    " vec3 warm=mix(vec3(1.,.8,.42),vec3(1.,.4,.56),smoothstep(-5.,5.,aInfo.x+(fract(aPos.w*9.1)-.5)*8.));",
    " vec3 col=mix(mix(cool,warm,wf*(.6+.4*fract(aPos.w*5.7))),vec3(1.,.9,.7),min(1.,cr));",
    " vCol=vec4(col*a,a);vHeart=smoothstep(4.,8.,s);vSoft=smoothstep(1.5,7.,s);gl_PointSize=clamp(s,1.,uNear);}"
  ].join("\n"), [
    "precision highp float;varying vec4 vCol;varying float vHeart,vSoft;",
    "float dot2(vec2 v){return dot(v,v);}",
    "float sdH(vec2 p){p.x=abs(p.x);if(p.y+p.x>1.)return sqrt(dot2(p-vec2(.25,.75)))-.35355;",
    " return sqrt(min(dot2(p-vec2(0.,1.)),dot2(p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);}",
    "void main(){vec2 c=gl_PointCoord-.5;float m=exp(-dot(c,c)*mix(2.5,14.,vSoft));",
    " if(vHeart>.01){float d=sdH(vec2(c.x*1.5,(.5-gl_PointCoord.y)*1.5+.55));",
    "  m=mix(m,smoothstep(.03,-.03,d)*.8+exp(-max(d,0.)*10.)*.3,vHeart);}",
    " gl_FragColor=vCol*m;}"
  ].join("\n"), ["aPos", "aInfo"]);
  // everything that flies: one picture each, turned, narrowed by its wingbeat, at its own strength
  PR.spr = program([
    "attribute vec2 aCorner;attribute vec4 iA,iB,iC;uniform vec2 uRes;uniform vec3 uView;varying vec2 vUv;varying float vA;",
    "void main(){vec2 c=vec2(aCorner.x,aCorner.y-iB.w)*iA.zw;c.x*=iB.y;float cs=cos(iB.x),sn=sin(iB.x);",
    " vec2 p=iA.xy+vec2(c.x*cs-c.y*sn,c.x*sn+c.y*cs);p=uView.yz+(p-uView.yz)*uView.x;",
    " gl_Position=vec4(p/uRes*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);vUv=mix(iC.xy,iC.zw,aCorner+.5);vA=iB.z;}"
  ].join("\n"), "precision highp float;uniform sampler2D uTex;varying vec2 vUv;varying float vA;void main(){gl_FragColor=texture2D(uTex,vUv)*vA;}", ["aCorner", "iA", "iB", "iC"]);
  // Salsabil: a pure, clear spring. It rises from below; later an opening spreads in it where it takes wing.
  PR.water = program(VS_FULL, [
    "precision highp float;varying vec2 vUv;uniform vec2 uRes,uHole;uniform float uT,uLevel,uHoleR,uDim;uniform sampler2D uCau;",
    "vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}",
    "void main(){vec2 px=vec2(vUv.x,1.-vUv.y)*uRes;",
    " float wave=sin(px.x*.018+uT*1.6)*.55+sin(px.x*.043-uT*2.2)*.25+sin(px.x*.007+uT*.6)*.45;",
    " float d=px.y-(uLevel+wave*3.4);", // below the surface when positive
    " if(uHoleR>0.){vec2 hv=px-uHole;float an=atan(hv.y,hv.x);",
    "  float er=uHoleR*(1.+.035*sin(an*5.+uT*1.7)+.022*sin(an*9.-uT*2.6))+5.*min(1.,uHoleR/40.)*sin(an*14.+uT*3.1);",
    "  d=min(d,length(hv)-er);}", // and outside the opening
    " float body=smoothstep(-.75,.75,d),dep=px.y/uRes.y;",
    " vec3 col=mix(vec3(.078,.408,.494),vec3(.043,.263,.345),smoothstep(0.,.45,dep));col=mix(col,vec3(.024,.145,.196),smoothstep(.45,1.,dep));",
    " vec3 li=mix(vec3(.667,.941,.98)*.26,vec3(.376,.808,.91)*.1,smoothstep(0.,.4,dep));col+=mix(li,vec3(.235,.69,.87)*.05,smoothstep(.4,1.,dep));",
    " float c1=texture2D(uCau,rot(px,.23)/230.4+vec2(uT*.0677,uT*.026)).a,c2=texture2D(uCau,rot(px,-.52)/336.+vec2(-uT*.0469,uT*.0417)).a;",
    " col+=vec3(.87,.988,1.)*(c1*.28+c2*.2);",
    " float xs=px.x+110.*dep,sh=0.;", // soft shafts of light from above
    " for(int k=0;k<5;k++){float fk=float(k),sg=mod(fk,2.)<.5?-1.:1.;float x0=fract(fk*.23+uT*.01*sg)*uRes.x*1.3-.15*uRes.x,bw=30.+mod(fk*37.,60.);",
    "  sh+=smoothstep(x0-16.,x0+16.,xs)*(1.-smoothstep(x0+bw-16.,x0+bw+16.,xs))*(.6+.4*sin(uT*.7+fk*1.9));}",
    " col+=vec3(.92,.98,1.)*sh*.085*max(0.,1.-dep/.85);",
    " col*=uDim;float line=exp(-d*d/1.6),glow=exp(-abs(d)/5.)*.3;",
    " vec3 rgb=col*body+vec3(.59,.89,.98)*glow*(1.-.5*body)+vec3(.98,1.,1.)*line*.9;",
    " gl_FragColor=vec4(rgb,clamp(body+line*.9+glow*.5,0.,1.));}"
  ].join("\n"), ["aPosition"]);

  const vaoQuad = gl.createVertexArray(); gl.bindVertexArray(vaoQuad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  function blit(tg) { // one pass over a whole target (or the screen)
    if (tg) { gl.viewport(0, 0, tg.w, tg.h); gl.bindFramebuffer(gl.FRAMEBUFFER, tg.fbo); }
    else { gl.viewport(0, 0, glc.width, glc.height); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.bindVertexArray(vaoQuad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function texFrom(canvas, mip, repeat) {
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wr = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    return tx;
  }

  // ---------- pictures, painted once and handed to the graphics chip
  // The butterflies: sixteen steps from the closed heart to the open butterfly, for three golds, three roses and the
  // two colours of water. A wingbeat needs no pictures of its own: lifted wings, seen from above, are only narrower.
  const AT = { cw: 128, ch: 96, k: 0.64, frames: 16, ay: 65.6 / 96 - 0.5 };
  const texFlock = (function () {
    const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const g = c.getContext("2d");
    for (let p = 0; p < PAL.length; p++) for (let f = 0; f < AT.frames; f++) {
      g.save(); g.beginPath(); g.rect(f * AT.cw, p * AT.ch, AT.cw, AT.ch); g.clip(); g.globalAlpha = PAL[p].a || 1;
      g.translate(f * AT.cw + AT.cw / 2, p * AT.ch + 65.6); g.scale(AT.k, AT.k);
      drawButterfly(g, { palL: PAL[p], palR: PAL[p], open: f / (AT.frames - 1), flap: 1, detail: 2, vein: 1, pearl: 1, lw: 1.5, letters: 0, fill: 0 });
      g.restore();
    }
    return texFrom(c, true, false);
  })();
  const UVB = []; // where each of those is in the picture: UVB[colour][step]
  for (let p = 0; p < PAL.length; p++) { UVB.push([]); for (let f = 0; f < AT.frames; f++) UVB[p].push([(f * AT.cw + 0.5) / 2048, (p * AT.ch + 0.5) / 1024, ((f + 1) * AT.cw - 0.5) / 2048, ((p + 1) * AT.ch - 0.5) / 1024]); }
  // The one the story follows, large: its wings and its body apart, so the wings can narrow without the body.
  const HT = { k: 3.2, ww: 640, bw: 192, h: 448, ay: 312 / 448 - 0.5 };
  const texHero = (function () {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d");
    g.save(); g.translate(320, 312); g.scale(HT.k, HT.k);
    drawButterfly(g, { palL: PAL[0], palR: PAL[3], open: 1, flap: 1, detail: 2, vein: 1, pearl: 1, lw: 1.5, letters: 0, fill: 0, nobody: true });
    g.restore(); g.save(); g.translate(640 + 96, 312); g.scale(HT.k, HT.k); drawBody(g, 1, 1.5, false); g.restore();
    return texFrom(c, true, false);
  })();
  const UVH = [[0.5 / 1024, 0.5 / 512, 639.5 / 1024, 447.5 / 512], [640.5 / 1024, 0.5 / 512, 831.5 / 1024, 447.5 / 512]];
  // Motes of light, small hearts, glows, rings.
  const UVM = {};
  const texMisc = (function () {
    const c = document.createElement("canvas"); c.width = 512; c.height = 768; const g = c.getContext("2d");
    function cell(name, x, y, w, h, im) { if (im) g.drawImage(im, x, y, w, h); UVM[name] = [(x + 0.5) / 512, (y + 0.5) / 768, (x + w - 0.5) / 512, (y + h - 0.5) / 768]; }
    for (let k = 0; k < 4; k++) cell("dot" + k, k * 64, 0, 64, 64, DOTS[k]);
    for (let k = 0; k < 3; k++) cell("heart" + k, 256 + k * 64, 0, 64, 64, HEARTS[k]);
    for (let k = 0; k < 2; k++) { // a ring of light: warm, and the colour of water
      const rgb = k ? "200,240,252" : "255,228,170";
      g.save(); g.translate(k * 128 + 64, 128); g.beginPath(); g.arc(0, 0, 54, 0, TAU);
      g.strokeStyle = "rgba(" + rgb + ",.2)"; g.lineWidth = 10; g.stroke(); g.strokeStyle = "rgba(" + rgb + ",.9)"; g.lineWidth = 1.8; g.stroke(); g.restore();
      cell("ring" + k, k * 128, 64, 128, 128);
    }
    g.save(); g.translate(272, 80); g.strokeStyle = "rgba(235,250,255,.75)"; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.stroke(); // a bubble
    g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.arc(-4, -5, 1.6, 0, TAU); g.fill(); g.restore();
    cell("bub", 256, 64, 32, 32);
    const sg = g.createLinearGradient(0, 64, 0, 192); sg.addColorStop(0, "rgba(14,7,14,0)"); sg.addColorStop(1, "rgba(14,7,14,.88)"); // night, falling away
    g.fillStyle = sg; g.fillRect(304, 64, 16, 128); UVM.shade = [308 / 512, 64.5 / 768, 316 / 512, 191.5 / 768];
    cell("hazeG", 0, 192, 128, 128, HAZE_GOLD); cell("hazeR", 128, 192, 128, 128, HAZE_ROSE); cell("hazeW", 256, 192, 128, 128, HAZE_WARM); cell("hazeA", 384, 192, 128, 128, HAZE_AQUA);
    cell("hazeM", 0, 320, 128, 128, HAZE_MOON); cell("duo", 128, 320, 134, 128, HAZE_DUO); cell("pair", 272, 320, 160, 128, HAZE_PAIR);
    for (let k = 0; k < 2; k++) { // a shadow cast into view is the simplest soft heart there is
      g.save(); g.beginPath(); g.rect(k * 128, 448, 128, 128); g.clip();
      g.shadowColor = k ? "rgba(255,200,104,.9)" : "rgba(176,128,196,.9)"; g.shadowBlur = 15; g.shadowOffsetX = 600;
      g.translate(k * 128 + 64 - 600, 448 + 90); g.scale(0.62, 0.62); g.fillStyle = "#000"; g.fill(HEART); g.restore();
      if (k) { // the warm one turns from gold to rose across its middle
        const lg = g.createLinearGradient(128 + 50, 0, 128 + 78, 0); lg.addColorStop(0, "rgba(255,96,132,0)"); lg.addColorStop(1, "rgba(255,96,132,1)");
        g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = lg; g.fillRect(128, 448, 128, 128); g.restore();
      }
      cell("neb" + k, k * 128, 448, 128, 128);
    }
    return texFrom(c, true, false);
  })();
  const texCau = texFrom(CAU, false, true);

  // ---------- the instances: every picture drawn this frame, written into one buffer, sent once
  const IMAX = 5200, IB = new Float32Array(IMAX * 12);
  let ic = 0;
  function put(x, y, w, h, rot, flap, a, ay, uv) {
    if (ic >= IMAX) return;
    const o = ic++ * 12;
    IB[o] = x; IB[o + 1] = y; IB[o + 2] = w; IB[o + 3] = h; IB[o + 4] = rot; IB[o + 5] = flap; IB[o + 6] = a; IB[o + 7] = ay;
    IB[o + 8] = uv[0]; IB[o + 9] = uv[1]; IB[o + 10] = uv[2]; IB[o + 11] = uv[3];
  }
  const vaoSpr = gl.createVertexArray(); gl.bindVertexArray(vaoSpr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, IB.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 1; i <= 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); }
  const view = { s: 1, x: 0, y: 0 }; // the whole scene, drawn smaller about one point as the eye draws back from it
  function sprBatch(b, tex, add) { // the instances from b[0], b[1] of them, from one picture
    if (b[1] <= 0) return;
    gl.useProgram(PR.spr.p); gl.uniform2f(PR.spr.u.uRes, W, H); gl.uniform3f(PR.spr.u.uView, view.s, view.x, view.y); gl.uniform1i(PR.spr.u.uTex, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.bindVertexArray(vaoSpr); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    const o = b[0] * 48;
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, o); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, o + 16); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, o + 32);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b[1]);
  }

  // ---------- the billions: a universe of hearts in the shape of a heart, and the eye that moves through it
  const FOC = 1.6, Z_NEAR = 9, Z_SKY = 55, NSTAR = Math.min(window.innerWidth, window.innerHeight) < 700 ? 22000 : 34000;
  const eye = { x: 0, y: 0, z: 200, yaw: 0, pitch: 0 };
  const vaoStars = gl.createVertexArray();
  (function () {
    const a = new Float32Array(NSTAR * 6), r = rng(833);
    const gauss = () => (r() + r() + r() + r() - 2) * 1.1;
    for (let i = 0; i < NSTAR;) {
      const u = r(); let x, y, z, mag = 0.4 + 2.1 * Math.pow(r(), 3.4);
      if (u < 0.8) { // inside the heart
        x = -46 + 92 * r(); const yb = -84 + 86 * r(); if (!inWing(-Math.abs(x), yb)) continue;
        y = -yb + HCY; z = gauss() * 8;
      } else if (u < 0.93) { // a soft edge: a little dust just outside it
        const o = outAt(r()), out = -Math.log(1 - r() * 0.98) * 3.2, sd = r() < 0.5 ? -1 : 1;
        x = sd * (o[0] - o[2] * out); y = -(o[1] - o[3] * out) + HCY; z = gauss() * 6; mag *= 0.8;
      } else { x = (r() - 0.5) * 300; y = (r() - 0.5) * 300; z = -30 + (r() - 0.5) * 150; mag *= 0.9; } // and far, lone ones all around
      const o6 = i++ * 6; a[o6] = x; a[o6 + 1] = y; a[o6 + 2] = z; a[o6 + 3] = r(); a[o6 + 4] = x; a[o6 + 5] = mag;
    }
    gl.bindVertexArray(vaoStars); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
  })();
  const sky = { warm: 0, beat: 0, alpha: 1, sw: 0, front: 1e4, crest: 0, fx: 0, fy: 0 }; // sw: how warm the stars are behind the front; front: how far it has run from the home
  function zFar() { const a = W / H; return Math.max((88 * FOC) / (2 * a * 0.8), (82 * FOC) / (2 * 0.6)); } // far enough to see it whole
  function yFar() { return (-(W > H ? 0.085 : 0.03) * 2 * zFar()) / FOC; } // and from a little below its middle, so it sits above the signature
  function proj(x, y, z) { // where a place in that universe is on the screen, how far off, and how large a unit is there
    const cy = Math.cos(eye.yaw), sy = Math.sin(eye.yaw), cp = Math.cos(eye.pitch), sp = Math.sin(eye.pitch);
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const d = eye.z - z2, k = (FOC * H) / (2 * d);
    return [W / 2 + (x1 - eye.x) * k, H / 2 - (y2 - eye.y) * k, d, k];
  }
  function drawStars() {
    const u = PR.stars.u; gl.useProgram(PR.stars.p);
    gl.uniform3f(u.uCam, eye.x, eye.y, eye.z); gl.uniform2f(u.uF, (FOC * H) / W, FOC); gl.uniform2f(u.uRot, eye.yaw, eye.pitch);
    gl.uniform1f(u.uSize, clamp(H * 0.21, 150, 260) * DPR); gl.uniform1f(u.uT, t); gl.uniform1f(u.uWarm, sky.sw); gl.uniform1f(u.uBeat, sky.beat);
    gl.uniform4f(u.uFront, sky.fx, sky.fy, 0, sky.front); gl.uniform1f(u.uCrest, sky.crest);
    gl.uniform1f(u.uAlpha, sky.alpha); gl.uniform1f(u.uNear, 54 * DPR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(vaoStars); gl.drawArrays(gl.POINTS, 0, NSTAR);
  }


  // ---------- the moon. Its whole surface is worked out once, on the graphics chip, onto the six faces of a box round
  // it: at every place, which way the ground leans and how pale it is. After that, drawing it costs one lookup for each
  // dot of the screen: a ball, turned to wherever it is facing and lit from wherever the light is.
  // The side it shows in the sky is the one everybody knows, seas and all. They land on the far side, which nobody sees.
  const MOON_N = Math.min(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2) >= 1200 ? 1024 : 768, MOON_BANDS = 64;
  const MOON_TURN = 2.0; // how far round it has turned by the time they land
  const atLL = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  const farAt = function (x, y, z) { // a place given as it will be seen from where they land: across, up, towards the eye
    const n = Math.hypot(x, y, z), cb = Math.cos(MOON_TURN), sb = Math.sin(MOON_TURN); x /= n; y /= n; z /= n;
    return [x * cb + z * sb, y, -x * sb + z * cb];
  };
  const SEAS = [ // the dark plains: where, how wide (a chord of the ball), how dark
    [atLL(33, -16), 0.31, 1], [atLL(28, 17.5), 0.19, 1], [atLL(8.5, 31), 0.22, 1], [atLL(17, 59), 0.14, 1], [atLL(-8, 51), 0.16, 0.9], [atLL(-15, 35), 0.1, 0.9],
    [atLL(18, -57), 0.3, 0.95], [atLL(0, -45), 0.22, 0.9], [atLL(40, -60), 0.16, 0.9], [atLL(-24, -39), 0.11, 1], [atLL(-21, -17), 0.19, 0.85], [atLL(-10, -23), 0.11, 0.85],
    [atLL(7, -31), 0.12, 0.8], [atLL(13, 4), 0.07, 0.8], [atLL(56, -30), 0.1, 0.8], [atLL(57, -5), 0.09, 0.8], [atLL(56, 18), 0.09, 0.8], [atLL(54, 38), 0.08, 0.7],
    [atLL(51.6, -9.4), 0.028, 1], [atLL(27, 148), 0.075, 1], [atLL(-20, 129), 0.04, 1], [atLL(-34, 163), 0.06, 0.8], [atLL(-19, -93), 0.055, 0.9], [atLL(-53, -169), 0.55, 0.22],
    [atLL(-2, 87), 0.08, 0.8], [atLL(13, 86), 0.07, 0.7], [atLL(-39, 93), 0.14, 0.5]
  ];
  const BIGS = [ // craters with a place of their own: where, how wide, then how deep, how far its rays reach, how fresh, how much of it is flat floor
    [atLL(-43, -11), 0.025, 0.22, 1, 1, 0.3], [atLL(9.6, -20), 0.027, 0.2, 0.6, 1, 0.35], [atLL(8, -38), 0.01, 0.22, 0.45, 1, 0], [atLL(23.7, -47.5), 0.012, 0.22, 0.35, 1.6, 0],
    [atLL(51.6, -9.4), 0.03, 0.08, 0, 0, 0.7], [atLL(-58, -14), 0.065, 0.12, 0, 0, 0.6],
    [farAt(-0.42, 0.72, 0.55), 0.105, 0.11, 0, 0, 0.55], [farAt(0.3, 0.86, 0.41), 0.055, 0.16, 0, 0.4, 0.3], [farAt(0.52, 0.55, 0.65), 0.12, 0.1, 0, 0, 0.6],
    [farAt(-0.1, 0.6, 0.79), 0.07, 0.15, 0, 0.3, 0.4], [farAt(-0.66, 0.47, 0.58), 0.05, 0.2, 0, 0.6, 0], [farAt(0.16, 0.42, 0.89), 0.09, 0.11, 0, 0, 0.5],
    [farAt(0.62, 0.74, 0.26), 0.014, 0.22, 0.5, 1.2, 0], [farAt(-0.25, 0.9, 0.36), 0.035, 0.18, 0, 0.5, 0]
  ];
  const VS_FULL3 = "#version 300 es\nin vec2 aPosition;out vec2 vUv;void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}";
  // The shader that works the surface out is by far the longest of all to make. It is asked for last, after every
  // other has been made, so that none of them waits behind it; and it is not waited for.
  function bakeBegin() {
    if (PR.bake) return;
    PR.bake = programLater(VS_FULL3, [
      "#version 300 es", "#define NM " + SEAS.length, "#define NB " + BIGS.length, "#define NF " + (MOON_N > 800 ? 10 : 9),
      "precision highp float;precision highp int;in vec2 vUv;out vec4 o;",
      "uniform mat3 uFace;uniform vec3 uHome;uniform vec4 uMare[NM];uniform float uMareK[NM];uniform vec4 uBig[NB];uniform vec4 uBigK[NB];",
      "const vec4 FA[10]=vec4[10](vec4(3.,.5,1.,.13),vec4(4.4,.55,1.,.14),vec4(6.4,.6,1.,.16),vec4(9.3,.6,1.,.19),vec4(13.5,.6,.7,.22),vec4(19.6,.65,0.,.24),vec4(28.5,.75,0.,.25),vec4(41.,.85,0.,.26),vec4(60.,1.,0.,.26),vec4(87.,1.,0.,.2));",
      "const float FL[10]=float[10](.55,.5,.4,.2,0.,0.,0.,0.,0.,0.);",
      "const vec2 WQ[8]=vec2[8](vec2(1.9,1.7),vec2(1.9,9.2),vec2(1.9,23.5),vec2(7.,3.),vec2(7.,41.),vec2(7.,77.),vec2(4.3,31.),vec2(9.,57.));",
      // chance, the same on every device: whole-number arithmetic, not the sine of a large number
      "uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}",
      "uvec4 pcg4(uvec4 v){v=v*1664525u+1013904223u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;return v;}",
      "float h1(ivec3 c){return float(pcg3(uvec3(c+1024)).x)*(1./4294967296.);}",
      "float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);ivec3 c=ivec3(i);",
      " return mix(mix(mix(h1(c),h1(c+ivec3(1,0,0)),f.x),mix(h1(c+ivec3(0,1,0)),h1(c+ivec3(1,1,0)),f.x),f.y),",
      "  mix(mix(h1(c+ivec3(0,0,1)),h1(c+ivec3(1,0,1)),f.x),mix(h1(c+ivec3(0,1,1)),h1(c+ivec3(1,1,1)),f.x),f.y),f.z);}",
      "float fbm(vec3 p){float a=.5,s=0.;for(int k=0;k<5;k++){s+=a*vn(p);p=p*2.03+vec3(17.3,5.1,9.7);a*=.5;}return s;}",
      "float rough(vec3 p){return vn(p*38.)+.5*vn(p*85.+7.);}",
      // One crater, at c on the ball, its rim rho away. It adds its slope to the lean of the ground, and says how far
      // out p is in rim-widths: a floor (flat, in a wide one, with a hill in its middle), a wall, a rim, a skirt.
      "float crater(vec3 p,vec3 c,float rho,float dk,float fl,inout vec3 g){",
      " vec3 v=p-c;float x=length(v)/rho;if(x>=1.5)return x;",
      " vec3 td=v-p*dot(v,p);td/=max(length(td),1e-6);float s;",
      " if(x<1.){float t=max(x-fl,0.)/(1.-fl);s=dk*2.5*t/(1.-fl);if(fl>.28)s-=dk*30.*x*exp(-x*x*50.);}",
      " else s=-dk*1.25*exp(-5.*(x-1.))*(1.-smoothstep(1.2,1.5,x));",
      " g+=s*td;return x;}",
      // Craters of one size, scattered: space is cut into boxes, each box may hold one, and only those whose reach
      // crosses the surface show. Looking in the eight boxes round p finds every one that can touch it.
      "void field(vec3 p,float f,uint oc,float dens,float dk,float fl,inout vec3 g,inout float alb){",
      " ivec3 b=ivec3(floor(p*f-.5));",
      " for(int k=0;k<8;k++){ivec3 c=b+ivec3(k&1,(k>>1)&1,(k>>2)&1);",
      "  uvec4 h=pcg4(uvec4(uvec3(c+1024),oc));",
      "  float e1=float(h.w&1023u)/1023.,e2=float((h.w>>10u)&1023u)/1023.,e3=float(h.w>>20u)/4095.;",
      "  if(e1>dens)continue;",
      "  vec3 cp=(vec3(c)+vec3(h.xyz)*(1./4294967296.))/f;",
      "  float lc=length(cp),dl=lc-1.,rb=(.3+.2*e2)/f,r2=(rb*rb-dl*dl)/lc;",
      "  if(r2<=0.)continue;",
      "  float x=crater(p,cp/lc,sqrt(r2)/1.5,dk*(.22+.78*e3*e3),fl,g),fr=smoothstep(.75,1.,e3);",
      "  alb+=fr*.08*(1.-smoothstep(.7,1.5,x))-(1.-fr)*.015*(1.-smoothstep(.3,1.,x));}}",
      "void main(){",
      " vec3 p=normalize(uFace*vec3(vUv*2.-1.,1.));",
      // the seas: dark, smooth plains with ragged shores
      // Eight readings of the same cloudy noise (six bend the shores, two mottle the ground), taken in one loop: the
      // noise is then made ready once instead of eight times over, which is most of what this shader costs to make.
      " float fq[8];for(int j=0;j<8;j++)fq[j]=fbm(p*WQ[j].x+WQ[j].y);",
      " vec3 w=p+.8*(vec3(fq[0],fq[1],fq[2])-.48)+.15*(vec3(fq[3],fq[4],fq[5])-.48);",
      " float sea=0.;",
      " for(int k=0;k<NM;k++){float d=length(w-uMare[k].xyz);sea=max(sea,uMareK[k]*(1.-smoothstep(uMare[k].w*.8,uMare[k].w*1.08,d)));}",
      " float alb=mix(.77+.42*(fq[6]-.48),.47+.2*(fq[7]-.48),sea);",
      " vec3 g=vec3(0.);",
      " float quiet=1.-smoothstep(.1,.24,length(p-uHome)),dn=mix(1.,.3,sea);", // the seas are young, with few scars; and a quiet place is kept for the home
      // ten sizes of crater, the largest first: how many boxes across, how many of the boxes hold one, how much a
      // quiet place thins them, how deep, and how much of each is flat floor. (The tenth only on a finer moon.)
      " for(int i=0;i<NF;i++){vec4 a=FA[i];field(p,a.x,uint(i+1),a.y*dn*(1.-a.z*quiet),a.w,FL[i],g,alb);}",
      " for(int k=0;k<NB;k++){vec4 B=uBig[k],K=uBigK[k];",
      "  float x=crater(p,B.xyz,B.w,K.x,K.w,g);alb+=K.z*.08*(1.-smoothstep(.8,1.5,x));",
      "  if(K.y>0.){vec3 v=p-B.xyz;float d=length(v),sd=K.y*37.;", // a young one, with bright rays thrown out from it
      "   vec3 a1=normalize(cross(B.xyz,vec3(.31,.83,.46))),a2=cross(B.xyz,a1);float th=atan(dot(v,a1),dot(v,a2));",
      "   float sp=pow(.5+.5*sin(th*7.+2.4*sin(th*2.+sd)+sd*1.7),6.)+.7*pow(.5+.5*sin(th*12.+1.6*sin(th*3.+sd*.6)+sd*2.9),9.);",
      "   alb+=K.y*(.13*sp*exp(-d/(B.w*9.))*smoothstep(1.,2.2,x)*(.5+.5*vn(p*55.+sd))+.07*exp(-max(x-1.,0.)/1.6));}}",
      // and everywhere, the fine roughness of ground that has never been smoothed by anything
      " vec3 t1=normalize(cross(p,abs(p.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),t2=cross(p,t1);",
      " float e=.0025,r0=rough(p);g+=(1.-.6*sea)*.0026*((rough(p+t1*e)-r0)*t1+(rough(p+t2*e)-r0)*t2)/e;",
      " float gm=length(g);g*=min(1.,1.5/max(gm,1e-5));",
      " o=vec4(normalize(p-g)*.5+.5,clamp(alb,0.,1.));}"
    ].join("\n"), ["aPosition"], function (o) {
      gl.useProgram(o.p);
      gl.uniform4fv(o.u["uMare[0]"], new Float32Array(SEAS.flatMap((s) => [s[0][0], s[0][1], s[0][2], s[1]])));
      gl.uniform1fv(o.u["uMareK[0]"], new Float32Array(SEAS.map((s) => s[2])));
      gl.uniform4fv(o.u["uBig[0]"], new Float32Array(BIGS.flatMap((s) => [s[0][0], s[0][1], s[0][2], s[1]])));
      gl.uniform4fv(o.u["uBigK[0]"], new Float32Array(BIGS.flatMap((s) => [s[2], s[3], s[4], s[5]])));
      gl.uniform3f(o.u.uHome, 0, 1, 0);
    });
  }
  // which way each face of the box looks: across, up, out
  const MOON_FACES = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]].map((m) => new Float32Array(m));
  const moon = { tex: gl.createTexture(), fb: gl.createFramebuffer(), step: 0, ready: false };
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, moon.tex);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.floor(Math.log2(MOON_N)) + 1, gl.RGBA8, MOON_N, MOON_N);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  { const ax = gl.getExtension("EXT_texture_filter_anisotropic"); if (ax) gl.texParameterf(gl.TEXTURE_CUBE_MAP, ax.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
  // The working out is done a thin band at a time, one band a frame, all through the first act: long before the moon
  // is seen, and never enough in one frame to be felt.
  function moonBake(n) {
    if (moon.ready) return;
    if (!PR.bake) bakeBegin();
    if (!PR.bake.ready(n > 1e6)) return; // not until its shader is made; if the moon is wanted this instant, that is waited for
    gl.useProgram(PR.bake.p); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, moon.fb); gl.bindVertexArray(vaoQuad);
    gl.viewport(0, 0, MOON_N, MOON_N); gl.enable(gl.SCISSOR_TEST);
    for (; n > 0 && moon.step < 6 * MOON_BANDS; n--, moon.step++) {
      const face = (moon.step / MOON_BANDS) | 0, band = moon.step % MOON_BANDS, y0 = Math.round((band * MOON_N) / MOON_BANDS), y1 = Math.round(((band + 1) * MOON_N) / MOON_BANDS);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, moon.tex, 0);
      gl.scissor(0, y0, MOON_N, y1 - y0); gl.uniformMatrix3fv(PR.bake.u.uFace, false, MOON_FACES[face]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height);
    if (moon.step >= 6 * MOON_BANDS) { gl.bindTexture(gl.TEXTURE_CUBE_MAP, moon.tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.deleteFramebuffer(moon.fb); moon.ready = true; }
  }
  // The ball itself. Each dot of it is a place on the surface: its lean is looked up, turned to face the eye, and lit.
  // The day side is the cream of the earlier moon, its night the plum of the sky, and the edge of the day between them
  // is rose. Round it, light spills into the dark, more on the side the light comes from.
  PR.moon = program("#version 300 es\nin vec2 aPosition;uniform vec2 uRes,uC;uniform float uR,uExt;out vec2 vP;void main(){vP=aPosition*uExt;gl_Position=vec4((uC+vP*uR)/uRes*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}", [
    "#version 300 es", "precision highp float;in vec2 vP;out vec4 o;",
    "uniform samplerCube uMoon;uniform mat3 uRot;uniform vec3 uL,uLook;uniform vec4 uK;uniform float uExt;",
    "void main(){",
    " float d=length(vP),g=max(d-1.,0.);",
    " float side=.6+.4*clamp(dot(vec2(vP.x,-vP.y)/max(d,1e-4),uL.xy)*1.5,-1.,1.);",
    " vec3 halo=vec3(1.,.953,.86)*(uK.w*side*(1.-smoothstep(.6*(uExt-1.),uExt-1.,g)))*(.42*exp(-g/uK.y)+.3*exp(-g/uK.z)+.1*exp(-g/(uK.z*3.2)));",
    " float cover=1.-smoothstep(1.-uK.x,1.,d);vec3 col=vec3(0.);",
    " if(cover>0.){",
    "  float z=sqrt(max(1.-d*d,0.));vec3 n0=vec3(vP.x,-vP.y,z),s=uRot*n0;",
    "  vec4 tx=texture(uMoon,s,-.5);",
    "  vec3 n=normalize(mix(s,normalize(tx.rgb*2.-1.),uLook.y))*uRot;",
    "  float day=smoothstep(-.1,.22,dot(n0,uL)),lit=pow(clamp(dot(n,uL)+.04,0.,1.)*day,.75)*uLook.z;",
    "  float l=lit*1.08+.05*(.35+.65*z)*(.6+.4*dot(n,normalize(vec3(.3,-.2,1.))))+pow(1.-z,4.)*.16*day,pale=tx.a/.78;",
    "  col=mix(vec3(.1,.064,.125),vec3(.5,.33,.43),smoothstep(0.,.2,l));col=mix(col,vec3(.93,.76,.68),smoothstep(.1,.46,l));col=mix(col,vec3(1.,.972,.89),smoothstep(.4,.95,l));",
    "  col=min(col*pow(pale,.85)*mix(vec3(.93,.9,1.),vec3(1.),smoothstep(.62,.95,pale)),vec3(1.));}",
    " float dth=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;",
    " o=vec4((col*cover+halo*(1.-cover)+dth)*uLook.x,cover*uLook.x);}"
  ].join("\n"), ["aPosition"]);
  const moonRot = new Float32Array(9);
  const moonNow = { x: 0, y: 0, r: 1, turn: 0, tip: 0, lx: 0, ly: 0, lz: 1, glow: 0.5, a: 1, bump: 1, exp: 1 };
  function drawMoon(m, asItIs) {
    if (!moon.ready && !asItIs) moonBake(1e9);
    const u = PR.moon.u, cb = Math.cos(m.turn), sb = Math.sin(m.turn), ca = Math.cos(m.tip), sa = Math.sin(m.tip), X = moonRot;
    X[0] = cb; X[1] = 0; X[2] = -sb; X[3] = sb * sa; X[4] = ca; X[5] = cb * sa; X[6] = sb * ca; X[7] = -sa; X[8] = cb * ca; // turned, then tipped
    const r = Math.max(m.r, 0.01), wide = clamp(1.9 * r, 24, U * 0.19);
    gl.useProgram(PR.moon.p);
    gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uC, m.x, m.y); gl.uniform1f(u.uR, r); gl.uniform1f(u.uExt, 1 + (6 * wide) / r);
    gl.uniformMatrix3fv(u.uRot, false, X); gl.uniform3f(u.uL, m.lx, m.ly, m.lz); gl.uniform3f(u.uLook, m.a, m.bump, m.exp);
    gl.uniform4f(u.uK, Math.min(0.5, 1.5 / (r * DPR)), clamp(0.03 * r + 4, 4, 12) / r, wide / r, m.glow);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_CUBE_MAP, moon.tex); gl.uniform1i(u.uMoon, 2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vaoQuad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }


  // ---------- the ink: a real fluid on the GPU, as in /hearts-v5. Gold and rose swirl in the water; left alone,
  // two streams trace a heart and the inks settle into it. Everything here that is not marked otherwise is that
  // engine's own code.
  function fmt(g, internal, format, type) {
    if (renders(g, internal, format, type)) return { internal: internal, format: format };
    if (g.R16F && internal === g.R16F) return fmt(g, g.RG16F, g.RG, type);
    if (g.RG16F && internal === g.RG16F) return fmt(g, g.RGBA16F, g.RGBA, type);
    return null;
  }
  function renders(g, internal, format, type) {
    var t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.texImage2D(g.TEXTURE_2D, 0, internal, 4, 4, 0, format, type, null);
    var f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    var ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(f); g.deleteTexture(t);
    return ok;
  }
  const glx = (function () { // can this chip draw into half-float pictures? If not, the story goes on without the ink.
    gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_color_buffer_half_float");
    const type = gl.HALF_FLOAT, rgba = fmt(gl, gl.RGBA16F, gl.RGBA, type), rg = fmt(gl, gl.RG16F, gl.RG, type), r = fmt(gl, gl.R16F, gl.RED, type);
    return rgba && rg && r ? { type: type, rgba: rgba, rg: rg, r: r } : null;
  })();
  var HEAD = 'precision highp float;precision highp sampler2D;\n';
  var VARY = 'varying vec2 vUv,vL,vR,vT,vB;\n';
  var HEARTGL = [
    'uniform vec3 uHeart;', // aspect, scale, tip y
    'vec2 toHeart(vec2 uv){return vec2((uv.x-.5)*uHeart.x,uv.y-uHeart.z)/uHeart.y;}',
    'float dot2(vec2 v){return dot(v,v);}',
    'uniform sampler2D uSdf;float sdHeart(vec2 p){return texture2D(uSdf,vec2(p.x/1.8+.5,(p.y+.3)/1.8)).r;}',
    'vec2 heartGrad(vec2 p){float e=.02;vec2 g=vec2(sdHeart(p+vec2(e,0.))-sdHeart(p-vec2(e,0.)),sdHeart(p+vec2(0.,e))-sdHeart(p-vec2(0.,e)));return g/(length(g)+1e-6);}'
  ].join('\n') + '\n';

  var SRC = {
    vert: HEAD + 'attribute vec2 aPosition;uniform vec2 texelSize;' + VARY +
      'void main(){vUv=aPosition*.5+.5;vL=vUv-vec2(texelSize.x,0.);vR=vUv+vec2(texelSize.x,0.);vT=vUv+vec2(0.,texelSize.y);vB=vUv-vec2(0.,texelSize.y);gl_Position=vec4(aPosition,0.,1.);}',
    copy: HEAD + VARY + 'uniform sampler2D uTexture;void main(){gl_FragColor=texture2D(uTexture,vUv);}',
    clear: HEAD + VARY + 'uniform sampler2D uTexture;uniform float value;void main(){gl_FragColor=value*texture2D(uTexture,vUv);}',
    splat: HEAD + VARY + 'uniform sampler2D uTarget;uniform float aspectRatio,radius;uniform vec3 color;uniform vec2 point;' +
      'void main(){vec2 p=vUv-point;p.x*=aspectRatio;vec3 s=exp(-dot(p,p)/radius)*color;gl_FragColor=vec4(texture2D(uTarget,vUv).xyz+s,1.);}',
    advect: HEAD + VARY + HEARTGL +
      'uniform sampler2D uVelocity,uSource;uniform vec2 texelSize,dyeTexelSize;uniform float dt,dissipation,dissOut,drift,fill,uTime;uniform vec3 cGold,cRose;\n' +
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
      'float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}\n' +
      '#ifdef MANUAL\nvec4 bilerp(sampler2D s,vec2 uv,vec2 ts){vec2 st=uv/ts-.5;vec2 i=floor(st),f=fract(st);' +
      'vec4 a=texture2D(s,(i+vec2(.5,.5))*ts),b=texture2D(s,(i+vec2(1.5,.5))*ts),c=texture2D(s,(i+vec2(.5,1.5))*ts),d=texture2D(s,(i+vec2(1.5,1.5))*ts);' +
      'return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}\n#endif\n' +
      'void main(){\n#ifdef MANUAL\nvec2 vel=bilerp(uVelocity,vUv,texelSize).xy*texelSize;\n#else\nvec2 vel=texture2D(uVelocity,vUv).xy*texelSize;\n#endif\n' +
      ' vec2 hp=toHeart(vUv);float d=sdHeart(hp);' +
      ' vec2 dr=vec2(0.);if(drift>0.){vec2 g=heartGrad(hp);dr=-vec2(g.x/uHeart.x,g.y)*drift*(.3+clamp(d,0.,.7))*smoothstep(-.09,.0,d);}' +
      ' vec2 coord=vUv-dt*(vel+dr);\n#ifdef MANUAL\nvec4 r=bilerp(uSource,coord,dyeTexelSize);\n#else\nvec4 r=texture2D(uSource,coord);\n#endif\n' +
      ' if(fill>0.){float inside=smoothstep(-.004,-.03,d);float n=vnoise(hp*6.+vec2(uTime*.13,-uTime*.09))*.6+vnoise(hp*14.-uTime*.2)*.4;n=1.-abs(2.*n-1.);n=n*n*n;' +
      ' float side=smoothstep(-.12,.12,hp.x+.09*sin(hp.y*8.+uTime*.7));vec3 c=mix(cGold,cRose,side);' +
      ' r.rgb+=c*fill*dt*inside*(.18+1.6*n);}' +
      ' float diss=dissipation+dissOut*smoothstep(-.01,.025,d);gl_FragColor=r/(1.+diss*dt);}',
    heartForce: HEAD + VARY + HEARTGL +
      'uniform sampler2D uVelocity;uniform float amt,dt,toTex;' +
      'void main(){vec2 v=texture2D(uVelocity,vUv).xy;vec2 hp=toHeart(vUv);float d=sdHeart(hp);vec2 g=heartGrad(hp);' +
      ' float sx=hp.x<0.?-1.:1.;vec2 tang=sx>0.?vec2(-g.y,g.x):vec2(g.y,-g.x);' +
      ' vec2 r=hp-vec2(.25*sx,.72);float rr=dot(r,r);vec2 vort=sx*vec2(-r.y,r.x)/(rr+.03)*exp(-rr/.12);' +
      ' vec2 target=(tang*.16*exp(-d*d/.012)+vort*.045)*toTex;' +
      ' float inside=smoothstep(.06,-.04,d);float k=1.-exp(-(1.2+2.4*inside)*amt*dt);gl_FragColor=vec4(mix(v,target*inside,k),0.,1.);}',
    divergence: HEAD + VARY + 'uniform sampler2D uVelocity;void main(){float L=texture2D(uVelocity,vL).x,R=texture2D(uVelocity,vR).x,T=texture2D(uVelocity,vT).y,B=texture2D(uVelocity,vB).y;' +
      'vec2 C=texture2D(uVelocity,vUv).xy;if(vL.x<0.)L=-C.x;if(vR.x>1.)R=-C.x;if(vT.y>1.)T=-C.y;if(vB.y<0.)B=-C.y;gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}',
    curl: HEAD + VARY + 'uniform sampler2D uVelocity;void main(){float L=texture2D(uVelocity,vL).y,R=texture2D(uVelocity,vR).y,T=texture2D(uVelocity,vT).x,B=texture2D(uVelocity,vB).x;gl_FragColor=vec4(.5*(R-L-T+B),0.,0.,1.);}',
    vorticity: HEAD + VARY + 'uniform sampler2D uVelocity,uCurl;uniform float curl,dt;void main(){float L=texture2D(uCurl,vL).x,R=texture2D(uCurl,vR).x,T=texture2D(uCurl,vT).x,B=texture2D(uCurl,vB).x,C=texture2D(uCurl,vUv).x;' +
      'vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+.0001;f*=curl*C;f.y*=-1.;vec2 v=texture2D(uVelocity,vUv).xy+f*dt;gl_FragColor=vec4(clamp(v,-1000.,1000.),0.,1.);}',
    pressure: HEAD + VARY + 'uniform sampler2D uPressure,uDivergence;void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x;' +
      'gl_FragColor=vec4((L+R+B+T-texture2D(uDivergence,vUv).x)*.25,0.,0.,1.);}',
    gradient: HEAD + VARY + 'uniform sampler2D uPressure,uVelocity;void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x;' +
      'vec2 v=texture2D(uVelocity,vUv).xy-vec2(R-L,T-B);gl_FragColor=vec4(v,0.,1.);}',
    display: HEAD + VARY + HEARTGL +
      'uniform sampler2D uTexture;uniform vec2 dyeTexel;uniform float uBeat,uFade,uGain;' +
      'void main(){vec2 hc=vec2(.5,uHeart.z+.55*uHeart.y);vec2 uv=hc+(vUv-hc)/(1.+.022*uBeat);' +
      ' vec3 c=texture2D(uTexture,uv).rgb;vec3 lc=texture2D(uTexture,uv-vec2(dyeTexel.x,0.)).rgb,rc=texture2D(uTexture,uv+vec2(dyeTexel.x,0.)).rgb,' +
      ' tc=texture2D(uTexture,uv+vec2(0.,dyeTexel.y)).rgb,bc=texture2D(uTexture,uv-vec2(0.,dyeTexel.y)).rgb;' +
      ' vec3 n=normalize(vec3(length(rc)-length(lc),length(tc)-length(bc),length(dyeTexel)*1.6));vec3 l=normalize(vec3(-.45,.6,1.));' +
      ' float diff=clamp(dot(n,l)+.5,.62,1.12);float spec=pow(max(dot(reflect(-l,n),vec3(0.,0.,1.)),0.),28.);' +
      ' float den=max(max(c.r,c.g),c.b);vec3 ink=c/max(den,1e-4)*(1.-exp(-den*uGain))*clamp(diff,.72,1.1);ink+=spec*.4*clamp(length(c)*1.6,0.,1.)*vec3(1.,.9,.74);' +
      ' float a=clamp(max(max(ink.r,ink.g),ink.b)*1.7,0.,1.);gl_FragColor=vec4(ink,a)*uFade;}'
  };
  const SMALLS = Math.min(window.innerWidth, window.innerHeight) < 700;
  const P = { SIM: SMALLS ? 112 : 128, DYE: SMALLS ? 640 : 1024, ITER: 20, CURL: RM ? 8 : 24, VEL_DISS: 0.3, DYE_DISS: 0.34, PRESSURE: 0.8, RADIUS: 0.0022, FORCE: 5200 };
  const GOLD = [1.0, 0.68, 0.24], ROSE = [1.0, 0.24, 0.48];
  let prg = null, inkBroken = !glx, sdfTex = null, dye = null, vel = null, divg = null, curlF = null, pres = null;
  let ASP = 1, HSC = 0.3, TIP = 0.4, settle = 0, fillAmt = 0, clock = 0;
  function fbo(w, h, f, filter) {
    gl.activeTexture(gl.TEXTURE0);
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, f.format, glx.type, null);
    var b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex: t, fbo: b, w: w, h: h, tx: 1 / w, ty: 1 / h,
      attach: function (id) { gl.activeTexture(gl.TEXTURE0 + id); gl.bindTexture(gl.TEXTURE_2D, t); return id; },
      free: function () { gl.deleteTexture(t); gl.deleteFramebuffer(b); } };
  }
  function dbl(w, h, f, filter) {
    var a = fbo(w, h, f, filter), b = fbo(w, h, f, filter);
    return { w: w, h: h, tx: 1 / w, ty: 1 / h, read: a, write: b, swap: function () { var t = this.read; this.read = this.write; this.write = t; } };
  }
  function res(r) {
    var a = gl.drawingBufferWidth / gl.drawingBufferHeight; if (a < 1) a = 1 / a;
    var lo = Math.round(r), hi = Math.round(r * a);
    return gl.drawingBufferWidth > gl.drawingBufferHeight ? [hi, lo] : [lo, hi];
  }
  function splat(x, y, dx, dy, c, rMul) {
    var u = prg.splat.bind();
    gl.uniform1i(u.uTarget, vel.read.attach(0));
    gl.uniform1f(u.aspectRatio, ASP); gl.uniform2f(u.point, x, y); gl.uniform3f(u.color, dx, dy, 0);
    var r = P.RADIUS * (rMul || 1); if (ASP > 1) r *= ASP;
    gl.uniform1f(u.radius, r); gl.uniform2f(u.texelSize, vel.tx, vel.ty);
    blit(vel.write); vel.swap();
    if (c) {
      gl.uniform1i(u.uTarget, dye.read.attach(0)); gl.uniform3f(u.color, c[0], c[1], c[2]); gl.uniform2f(u.texelSize, dye.tx, dye.ty);
      blit(dye.write); dye.swap();
    }
  }
  function tint(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  function force(d, isX) {           // a movement across the screen, as a push in the water
    if (isX) { if (ASP < 1) d *= ASP; } else if (ASP > 1) d /= ASP;
    return d * P.FORCE;
  }
  function step(dt) {
    gl.disable(gl.BLEND);
    var u = prg.curl.bind();
    gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uVelocity, vel.read.attach(0)); blit(curlF);

    u = prg.vorticity.bind();
    gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uVelocity, vel.read.attach(0)); gl.uniform1i(u.uCurl, curlF.attach(1));
    gl.uniform1f(u.curl, P.CURL * (1 - 0.85 * settle)); gl.uniform1f(u.dt, dt); blit(vel.write); vel.swap();

    if (settle > 0.002) {
      u = prg.heartForce.bind();
      gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uVelocity, vel.read.attach(0));
      heartU(u); gl.uniform1f(u.amt, settle); gl.uniform1f(u.dt, dt); gl.uniform1f(u.toTex, HSC * vel.h);
      blit(vel.write); vel.swap();
    }

    u = prg.divergence.bind();
    gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uVelocity, vel.read.attach(0)); blit(divg);

    u = prg.clear.bind();
    gl.uniform1i(u.uTexture, pres.read.attach(0)); gl.uniform1f(u.value, P.PRESSURE); blit(pres.write); pres.swap();

    u = prg.pressure.bind();
    gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uDivergence, divg.attach(0));
    for (var i = 0; i < P.ITER; i++) { gl.uniform1i(u.uPressure, pres.read.attach(1)); blit(pres.write); pres.swap(); }

    u = prg.gradient.bind();
    gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uPressure, pres.read.attach(0)); gl.uniform1i(u.uVelocity, vel.read.attach(1));
    blit(vel.write); vel.swap();

    u = prg.advect.bind();
    gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform2f(u.dyeTexelSize, vel.tx, vel.ty);
    heartU(u);
    var vid = vel.read.attach(0); gl.uniform1i(u.uVelocity, vid); gl.uniform1i(u.uSource, vid);
    gl.uniform1f(u.dt, dt); gl.uniform1f(u.dissipation, P.VEL_DISS + 0.8 * settle); gl.uniform1f(u.dissOut, 0); gl.uniform1f(u.drift, 0); gl.uniform1f(u.fill, 0);
    blit(vel.write); vel.swap();

    gl.uniform2f(u.dyeTexelSize, dye.tx, dye.ty);
    gl.uniform1i(u.uVelocity, vel.read.attach(0)); gl.uniform1i(u.uSource, dye.read.attach(1));
    gl.uniform1f(u.dissipation, P.DYE_DISS * (1 - settle) + 0.42 * settle); gl.uniform1f(u.dissOut, 1.6 * settle); gl.uniform1f(u.drift, 0.09 * settle);
    gl.uniform1f(u.fill, fillAmt); gl.uniform1f(u.uTime, clock); gl.uniform3f(u.cGold, GOLD[0], GOLD[1], GOLD[2]); gl.uniform3f(u.cRose, ROSE[0], ROSE[1], ROSE[2]);
    blit(dye.write); dye.swap();
  }
  function bez(p, t) {
    var u = 1 - t;
    return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
            u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]];
  }
  function heartU(u) { const h3 = u.uHeart; gl.uniform3f(h3, ASP, HSC, TIP); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, sdfTex); gl.uniform1i(u.uSdf, 3); }
  function makeSdf() { // how far every place is from the heart's edge (inside is less than nothing), so the ink can find its way
    const n = 128, a = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const bx = -Math.abs(((i + 0.5) / n) * 1.8 - 0.9) * 74.5, by = -(((j + 0.5) / n) * 1.8 - 0.3) * 74.5;
      let m = 1e9;
      for (let k = 1; k < OUT.length; k++) {
        const p = OUT[k - 1], q = OUT[k], ex = q[0] - p[0], ey = q[1] - p[1], f = clamp(((bx - p[0]) * ex + (by - p[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1);
        const dx = bx - p[0] - ex * f, dy = by - p[1] - ey * f, dd = dx * dx + dy * dy; if (dd < m) m = dd;
      }
      a[j * n + i] = ((inWing(bx, by) ? -1 : 1) * Math.sqrt(m)) / 74.5;
    }
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, n, n, 0, gl.RED, gl.FLOAT, a);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tx;
  }
  function inkReady() { // made the first time the story needs it; false if this device cannot do it
    if (inkBroken) return false;
    try {
      if (!prg) {
        const made = {};
        ["copy", "clear", "splat", "advect", "heartForce", "divergence", "curl", "vorticity", "pressure", "gradient", "display"].forEach(function (k) {
          const o = program(SRC.vert, SRC[k], ["aPosition"]); o.bind = function () { gl.useProgram(o.p); return o.u; }; made[k] = o;
        });
        sdfTex = makeSdf(); prg = made;
      }
      if (!dye) {
        const s = res(P.SIM), dd = res(P.DYE); gl.disable(gl.BLEND);
        dye = dbl(dd[0], dd[1], glx.rgba, gl.LINEAR); vel = dbl(s[0], s[1], glx.rg, gl.LINEAR);
        divg = fbo(s[0], s[1], glx.r, gl.NEAREST); curlF = fbo(s[0], s[1], glx.r, gl.NEAREST); pres = dbl(s[0], s[1], glx.r, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
    } catch { inkBroken = true; return false; }
    return true;
  }
  function inkFree() {
    if (!dye) return;
    [dye.read, dye.write, vel.read, vel.write, divg, curlF, pres.read, pres.write].forEach(function (f) { f.free(); });
    dye = vel = divg = curlF = pres = null;
  }
  const ink = { on: false, phase: "", t: 0, idle: 0, stir: 0, formed: false, beat: 0, fade: 1, ghostT: 0, ghostN: 0, em: 0, turn: 0, touched: false, px: 0, py: 0, c: GOLD };
  const ghosts = [];
  const EO = 200, eoX = new Float32Array(EO), eoY = new Float32Array(EO); // the right half of the outline, point to cleft, a little inside the edge
  for (let j = 0; j < EO; j++) { const o = outAt(j / (EO - 1)); eoX[j] = (-o[0] / 74.5) * 0.93; eoY[j] = 0.55 + (-o[1] / 74.5 - 0.55) * 0.93; }
  function heartUV(hx, hy) { return [0.5 + (hx * HSC) / ASP, TIP + hy * HSC]; }
  function inkStart() { // the water is ready for ink, with the heart it will find set where the story's heart will be
    if (!inkReady()) return false;
    ASP = W / H; HSC = (74.5 * sc0) / H; TIP = 1 - midY() / H;
    Object.assign(ink, { on: true, phase: "play", t: 0, idle: 0, stir: 0, formed: false, beat: 0, fade: 1, ghostT: 0.7, em: 0, touched: false });
    settle = 0; fillAmt = 0; ghosts.length = 0;
    return true;
  }
  function inkDrop(x, y, c, amt, push) { // ink let into the water at a place on the screen
    const a = rnd(0, TAU); splat(x / W, 1 - y / H, Math.cos(a) * push, Math.sin(a) * push, tint(c, amt), 2.4);
  }
  function newGhost() { // nobody is stirring: the water stirs itself
    const left = ink.ghostN++ % 2 === 0, y0 = 0.3 + R() * 0.4, y1 = 0.3 + R() * 0.4;
    ghosts.push({ t: 0, dur: 1.5 + R() * 0.5, c: left ? GOLD : ROSE, lx: null, ly: null,
      p: [left ? 0.1 : 0.9, y0, left ? 0.35 : 0.65, y0 + (R() - 0.5) * 0.5, left ? 0.55 : 0.45, y1 + (R() - 0.5) * 0.4, left ? 0.7 : 0.3, y1] });
  }
  function inkTick(dt) { // stirred, it is two inks; left alone, they find the heart; stirred again, they come back to it
    ink.t += dt; ink.idle = ptr.down ? 0 : ink.idle + dt; clock += dt;
    if (ink.phase === "play") {
      ink.ghostT -= dt; if (!RM && !ptr.down && ink.ghostT <= 0) { newGhost(); ink.ghostT = 1.5; }
      if (!ptr.down && ink.idle > 2.2 && (ink.stir > 1.4 || ink.formed || ink.t > 3.6)) { ink.phase = "settle"; ink.t = 0; ink.em = 0; ghosts.length = 0; }
    }
    const want = ink.phase === "settle" ? 1 : 0;
    settle += (want - settle) * (1 - Math.exp(-dt * (want ? 0.9 : 6)));
    const fw = ink.phase === "settle" ? 0.34 * clamp((ink.t - 2.2) / 3, 0, 1) : 0;
    fillAmt += (fw - fillAmt) * (1 - Math.exp(-dt * (fw > fillAmt ? 2 : 8)));
    if (ink.phase === "settle" && ink.t > 6.2 && !RM) { const u = (ink.t - 6.2) % 1.2, a = (u - 0.08) / 0.06, b = (u - 0.34) / 0.07; ink.beat = Math.exp(-a * a) + 0.55 * Math.exp(-b * b); }
    else ink.beat *= Math.exp(-dt * 6);
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i]; g.t += dt;
      const k = Math.min(1, g.t / g.dur), q = bez(g.p, k * k * (3 - 2 * k));
      if (g.lx !== null) splat(q[0], q[1], force(q[0] - g.lx, true) * 0.8, force(q[1] - g.ly, false) * 0.8, tint(g.c, 0.05 * Math.sin(Math.PI * k) + 0.008));
      g.lx = q[0]; g.ly = q[1];
      if (k >= 1) ghosts.splice(i, 1);
    }
    if (ink.phase === "settle" && ink.t > 0.9 && ink.t < 5.3) { // two streams trace the outline, gold on the left and rose on the right
      ink.em += dt / 4.4; if (ink.em > 1) ink.em -= 1;
      const j = Math.min(EO - 1, Math.floor(ink.em * (EO - 1))), j2 = Math.min(EO - 1, j + 3), amt = 3.2 * dt * settle;
      for (let side = -1; side <= 1; side += 2) {
        const a = heartUV(side * eoX[j], eoY[j]), b = heartUV(side * eoX[j2], eoY[j2]), dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) + 1e-6;
        splat(a[0], a[1], (dx / dl) * 30, (dy / dl) * 30, tint(side < 0 ? GOLD : ROSE, amt), 2.6);
      }
    }
    if (ptr.down) { // a finger in the water
      const x = ptr.x / W, y = 1 - ptr.y / H, dx = x - ink.px, dy = y - ink.py, dist = Math.hypot(dx * ASP, dy);
      if (dist > 0.0005) { ink.stir += dist; splat(x, y, force(dx, true), force(dy, false), tint(ink.c, 0.03 + Math.min(0.08, dist * 1.5))); ink.px = x; ink.py = y; }
    }
    step(Math.min(dt, 1 / 30));
  }
  function inkTouch() { // a finger lands: a drop of the other colour, and if the heart had formed it breaks up (and will return)
    ink.c = ink.turn++ % 2 ? ROSE : GOLD; ink.px = ptr.x / W; ink.py = 1 - ptr.y / H; ink.touched = true;
    if (ink.phase === "settle") { if (ink.t > 5) ink.formed = true; ink.phase = "play"; ink.t = 0; }
    splat(ink.px, ink.py, 0, 0, tint(ink.c, 0.32), 2.6);
  }
  function inkDraw() { // over the water, with a soft shine where the ink is thick
    const u = prg.display.bind();
    gl.uniform2f(u.texelSize, 1 / glc.width, 1 / glc.height); gl.uniform2f(u.dyeTexel, dye.tx, dye.ty);
    heartU(u); gl.uniform1f(u.uBeat, ink.beat); gl.uniform1f(u.uFade, ink.fade); gl.uniform1f(u.uGain, lerp(1.7, 2.4, settle)); // thin while it is stirred, rich once it is a heart
    gl.uniform1i(u.uTexture, dye.read.attach(0));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); blit(null);
  }


  // ---------- the world
  let W = 0, H = 0, DPR = 1, dprCap = Math.min(window.devicePixelRatio || 1, 2), U = 1, sc0 = 1, scA = 1, flockK = 0.14;
  let t = 0, last = 0, state = "", st0 = 0, hold = 0, adapt = true, pN = 0, pSum = 0, pBad = 0, pStep = 0, pWas = 0, pBase = 0;
  const S = () => t - st0;
  const onEnter = {};
  function enter(s) { state = s; st0 = t; if (onEnter[s]) onEnter[s](); }
  const ptr = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, sp: 0, down: false, id: -1, t0: 0, moved: 0, still: 0, seen: -1e9, mouse: false, up: -1e9 };
  let keyHold = false;

  // the one the story follows: a heart, then a butterfly (v7's names, so its story runs unchanged)
  const hero = { x: 0, y: 0, vx: 0, vy: 0, hd: 0, sc: 1, open: 0, flap: 1, ph: 0, vein: 0, pearl: 0, fill: 0, letters: 0, beat: 0, lift: 0, born: 0, glow: 0.5 };
  let warm = 0, warmTick = 0, beatPh = 0, wTarget = -1, wPick = 0, awake = 0, wave = null, byHand = false;
  let cyc0 = 0, G = 0, sG = 1, beatT = -1, beatN = 0, formed = false, halo = 0;
  const rings = [];
  // the water, the flight, and the home on the moon
  let wet = false, wl = 1e5, liftR = 0, liftEnd = 1, lifting = false, liftT0 = 0, waterDim = 1, allWake = false;
  const lift = { x: 0, y: 0 };
  let voy = 0, flap0 = 0, cam = 0, camV = 0, homeVis = 0, homeFill = 0, homeGlow = 0, melted = 0, landed = false, landT = 0, HF = null, hcau = null, moonCall = 0, arrived = false;
  let homeIn = 0, plan = 0, planG = 0, inGlow = 0, inBeat = -1, inBeat0 = 0, built = 0; // the last scene: how far the home has gone clear, the plan of the heart in it, and the heart as it is built
  const flightE = (v) => 0.5 - 0.5 * Math.cos(Math.PI * v); // the flight: away from rest and into rest, at an even pace between
  function moonPose(v) { // small in the sky until the flight; then it swells, its edge comes down the screen, and it is the ground they come home to
    const e = flightE(v), port = H >= W, r0 = U * 0.078, r1 = Math.max(U * 0.8, W * 0.62), r = r0 * Math.pow(r1 / r0, e);
    const x = lerp(W * (port ? 0.76 : 0.84), W / 2, smooth(0, 0.6, v)), y = lerp(H * (port ? 0.118 : 0.17), H * 0.62, e) + r * smooth(0.3, 1, e);
    return { x: x, y: y, r: r, top: y - r, e: e, k: r / r1 };
  }
  const homeSize = () => clamp(Math.min(U * 0.0029, H * 0.0021), 0.9, 2.3);
  function homeFrame() { // where the doorstep is, how large a home unit is, and how the water sways this instant
    const M = moonPose(voy), hs = homeSize() * M.k;
    return { M: M, x: M.x, y: M.top + 3 * hs, hs: hs, c: Math.sin(t * 0.9) * 0.012, d: 1 + Math.sin(t * 1.3) * 0.007 };
  }
  const homePt = (xu, yu) => [HF.x + (xu + HF.c * yu) * HF.hs, HF.y + yu * HF.d * HF.hs];
  function ground(X) { const M = HF.M, dx = X - M.x; return Math.abs(dx) < M.r ? M.y - Math.sqrt(M.r * M.r - dx * dx) : 1e9; }
  const midX = () => W / 2, midY = () => H * 0.47 - HCY * sc0;
  const hbub = []; // bubbles in the home's water
  (function () { const r = rng(4242); for (let k = 0; k < 8; k++) hbub.push({ x: -46 + r() * 92, o: r() * 150, r: 0.9 + r() * 1.5, v: 8 + r() * 12, ph: r() * TAU }); })();

  // the flock: the great heart's own first, then a few who never settle, then the ones who stay the colour of water
  let N = 0, Nf = 0, Nw0 = 0;
  let fx, fy, fvx, fvy, fhd, fph, fpr, fsz, fwk, fhx, fhy, fr0, fa0, fr1, fa1, fdl, ftl, foa, fow, forr, fn1, fn2, fbl, fpx, fpy, frl, fds, ffl, fbd, fin, fcol, fwc, fpk, fst, fgo;
  function initFlock() {
    let base = clamp(Math.round((W * H) / 640), 320, 1150); if (RM) base = Math.round(base * 0.6);
    N = base + Math.round(base * 0.17); Nw0 = base;
    Nf = base - Math.max(6, Math.round(base * 0.07)); if (Nf % 2) Nf--;
    const F = () => new Float32Array(N), B = () => new Uint8Array(N);
    fx = F(); fy = F(); fvx = F(); fvy = F(); fhd = F(); fph = F(); fpr = F(); fsz = F(); fwk = F(); fhx = F(); fhy = F();
    fr0 = F(); fa0 = F(); fr1 = F(); fa1 = F(); fdl = F(); ftl = F(); foa = F(); fow = F(); forr = F(); fn1 = F(); fn2 = F();
    fbl = F(); fpx = F(); fpy = F(); frl = F(); fds = F(); ffl = F(); ffl.fill(1); fbd = F(); fin = F();
    fcol = B(); fwc = B(); fpk = B(); fst = B(); fgo = B();
    const T = formationTargets(Nf);
    const cols = Math.max(1, Math.round(Math.sqrt((N * W) / H))), rows = Math.ceil(N / cols), cells = [];
    for (let k = 0; k < cols * rows; k++) cells.push(k);
    for (let k = cells.length - 1; k > 0; k--) { const j = (R() * (k + 1)) | 0, x = cells[k]; cells[k] = cells[j]; cells[j] = x; }
    for (let i = 0; i < N; i++) {
      const c = cells[i];
      fhx[i] = ((c % cols) + 0.5 + rnd(-0.4, 0.4)) / cols; fhy[i] = (((c / cols) | 0) + 0.5 + rnd(-0.4, 0.4)) / rows;
      fx[i] = fhx[i] * W; fy[i] = fhy[i] * H;
      const v = R(), fam = i < Nf ? (T[i].sd < 0 ? 0 : 3) : R() < 0.5 ? 0 : 3;
      fcol[i] = i < Nw0 ? fam + (v < 0.56 ? 0 : v < 0.8 ? 1 : 2) : v < 0.6 ? 6 : 7;
      fwc[i] = R() < 0.6 ? 6 : 7; fst[i] = UNBORN; fbl[i] = RM ? rnd(1.2, 1.8) : rnd(2, 3.3);
      if (i < Nf) {
        fr0[i] = T[i].r0; fa0[i] = T[i].a0; fr1[i] = T[i].r1; fa1[i] = T[i].a1; fdl[i] = 0.3 + clamp((fr0[i] * Math.cos(fa0[i])) / 82, 0, 1) * 1.9 + rnd(0, 0.35);
        // In the home, at the end, the heart is built in order: its edge first, the way the one who leads them draws
        // it (up his side from the point, over, and down hers), and then inwards from the edge.
        const hx = -Math.abs(fr0[i] * Math.sin(fa0[i])), hy = -fr0[i] * Math.cos(fa0[i]); let bd = 1e9, bl = 0;
        for (let k = 0; k < OUT.length; k++) { const dd = Math.hypot(OUT[k][0] - hx, OUT[k][1] - hy); if (dd < bd) { bd = dd; bl = OUT[k][2] / OUT_LEN; } }
        fbd[i] = (T[i].sd < 0 ? bl / 2 : 1 - bl / 2) * T_TRACE + bd * 0.07 + rnd(0, 0.14);
      } else fbd[i] = rnd(0.1, 1) * (T_TRACE + 1.6);
      fsz[i] = rnd(0.84, 1.18); fph[i] = rnd(0, TAU); ftl[i] = rnd(-0.34, 0.34);
      foa[i] = rnd(0, TAU); fow[i] = rnd(0.5, 1.5) * (R() < 0.5 ? -1 : 1); forr[i] = 0.07 + 0.36 * Math.sqrt(R());
      fn1[i] = rnd(1.1, 3.1); fn2[i] = rnd(0, TAU);
    }
    planLanding();
  }
  function planLanding() { // where each one will rest when they reach the moon
    const M = moonPose(1), hs = homeSize(), gnd = (X) => { const dx = X - M.x; return Math.abs(dx) < M.r ? M.y - Math.sqrt(M.r * M.r - dx * dx) : 1e9; };
    // the water butterflies pour into the home, the lowest first
    const nw = N - Nw0, gen = function (dd) {
      const pts = [];
      for (let row = 0, y = -5; y > -150; y -= dd * 0.866, row++) for (let x = -76 + ((row % 2) * dd) / 2; x < 77; x += dd) if (pip(HOME_PTS, x, y)) pts.push([x, y]);
      return pts;
    };
    let lo = 2, hi = 60;
    for (let it = 0; it < 22; it++) { const mid = (lo + hi) / 2; if (gen(mid).length >= nw) lo = mid; else hi = mid; }
    const hp = gen(lo); while (hp.length > nw) hp.splice((R() * hp.length) | 0, 1);
    for (let k = 0; k < nw; k++) { const i = Nw0 + k, p = hp[k % hp.length]; fpk[i] = 3; fpx[i] = p[0]; fpy[i] = p[1]; frl[i] = 0.3 + (k / nw) * 3 + rnd(0, 0.3); fds[i] = 0.78; }
    // of the others a few take the roof, some the ground, and the rest float where the sky is
    const idx = []; for (let i = 0; i < Nw0; i++) idx.push(i);
    for (let k = idx.length - 1; k > 0; k--) { const j = (R() * (k + 1)) | 0, x = idx[k]; idx[k] = idx[j]; idx[j] = x; }
    let n = 0;
    for (const p of [[-67, -92, -0.42], [-53, -105, -0.42], [-39, -119, -0.42], [-25, -133, -0.42], [14, -144, 0.4], [41.5, -146, 0], [60, -99, 0.42], [71, -88, 0.42]]) {
      const i = idx[n++]; fpk[i] = 2; fpx[i] = p[0]; fpy[i] = p[1]; ftl[i] = p[2]; frl[i] = rnd(1.4, 3); fds[i] = 0.7;
    }
    const zone = H - (0.05 * H + 150), pts = [], tries = 500;
    for (let k = 0; k < tries; k++) {
      const X = rnd(10, W - 10), Y = rnd(M.top, H - 16);
      if (Y > gnd(X) + 7 && !(Math.abs(X - W / 2) < 130 && Y > zone) && !(Math.abs(X - M.x) < 76 * hs && Y < M.top + 20 * hs)) pts.push([X, Y]);
    }
    const sw = 172 * flockK * 1.55, ng = clamp(Math.round(((pts.length / tries) * (W - 20) * (H - 16 - M.top)) / (sw * sw)), 6, Math.round(Nw0 * 0.3)), chosen = [];
    for (let k = 0; k < ng && pts.length; k++) { // each takes the emptiest of a handful of places
      let best = null, bd = -1;
      for (let c = 0; c < 14; c++) {
        const p = pts[(R() * pts.length) | 0]; let m = 1e9;
        for (const o of chosen) m = Math.min(m, Math.hypot(o[0] - p[0], o[1] - p[1]));
        if (m > bd) { bd = m; best = p; }
      }
      chosen.push(best);
      const i = idx[n++], g = gnd(best[0]);
      fpk[i] = 1; fpx[i] = (best[0] - W / 2) / (W / 2); fpy[i] = (best[1] - g) / Math.max(1, H - g); frl[i] = rnd(0, 1.8); fds[i] = lerp(0.7, 1.05, (best[1] - M.top) / (H - M.top));
    }
    // The sky keeps a clear heart round the home: its point is under the doorstep, its cleft over the roof. Whoever
    // would float inside it lines its edge instead, gold to the left and rose to the right.
    const KX = 3.3, KY = 3.6, py0 = M.top + 53 * hs;
    const inHeart = (X, Y) => inWing(-Math.abs((X - M.x) / (hs * KX)), (Y - py0) / (hs * KY));
    const sky = (X, f) => lerp(H * 0.04, Math.min(gnd(X), H) - U * 0.07, f);
    const edge = function (f, sd, out) { const o = outAt(f); return [M.x - sd * (o[0] - o[2] * out) * KX * hs, py0 + (o[1] - o[3] * out) * KY * hs]; };
    const clear = (P) => P[0] > 8 && P[0] < W - 8 && P[1] > 8 && P[1] < Math.min(gnd(P[0]), H) - U * 0.05;
    let f0 = 0; while (f0 < 0.9 && !clear(edge(f0, 1, 2))) f0 += 0.01; // where the edge rises clear of the ground
    const inside = [[], []];
    for (; n < idx.length; n++) {
      const i = idx[n]; fpk[i] = 0; frl[i] = rnd(0.2, 2.6); fds[i] = 0.32 + 0.68 * Math.pow(R(), 2.4);
      fpx[i] = fhx[i] * 2 - 1; fpy[i] = fhy[i];
      const X = fhx[i] * W; if (inHeart(X, sky(X, fhy[i]))) inside[fcol[i] < 3 ? 0 : 1].push(i);
    }
    for (let sd = 0; sd < 2; sd++) for (let k = 0; k < inside[sd].length; k++) {
      const i = inside[sd][k], P = edge(lerp(f0, 1, (k + rnd(0.15, 0.85)) / inside[sd].length), sd ? 1 : -1, rnd(0.3, 3.3));
      if (clear(P)) { fpk[i] = 4; fpx[i] = (P[0] - M.x) / hs; fpy[i] = (P[1] - M.top - 3 * hs) / hs; fds[i] = rnd(0.6, 0.95); frl[i] = rnd(0.6, 2.8); continue; }
      for (let c = 0; c < 40; c++) { // no room at the edge there: anywhere else in the sky
        const x = rnd(8, W - 8), f = R();
        if (!inHeart(x, sky(x, f))) { fpx[i] = (x - W / 2) / (W / 2); fpy[i] = f; break; }
      }
    }
  }

  // ---------- particles: dust, sparks and small hearts
  const PM = 560, pX = new Float32Array(PM), pY = new Float32Array(PM), pVX = new Float32Array(PM), pVY = new Float32Array(PM), pA = new Float32Array(PM), pL = new Float32Array(PM), pS = new Float32Array(PM), pD = new Float32Array(PM), pG = new Float32Array(PM), pK = new Uint8Array(PM);
  let pi = 0;
  function spawn(x, y, vx, vy, life, size, kind, drag, grav) {
    const i = pi; pi = (pi + 1) % PM;
    pX[i] = x; pY[i] = y; pVX[i] = vx; pVY[i] = vy; pA[i] = 0; pL[i] = life; pS[i] = size; pK[i] = kind; pD[i] = drag || 0; pG[i] = grav || 0;
  }
  function burst(x, y, n, speed, kinds, size) {
    for (let k = 0; k < n; k++) {
      const a = rnd(0, TAU), v = speed * rnd(0.25, 1);
      spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.6, 1.5), size * rnd(0.6, 1.3), kinds[(R() * kinds.length) | 0], 2.2, U * 0.05);
    }
  }
  function ring(x, y, r0, r1, dur, rgb, lw) { rings.push({ x: x, y: y, r0: r0, r1: r1, t0: t, dur: dur, rgb: rgb, lw: lw }); }


  // ---------- the two hearts before they are one: his whole and gold, hers rose and broken (v6). Pictures of each
  // are made once; hers is cut into pieces along a net of cracks, and the cracks are where the gold will run.
  let HSP = null, BROKEN = null;
  function heartSprites() {
    const ks = scA * DPR, w = Math.ceil(96 * ks) + 4, h = Math.ceil(90 * ks) + 4, ox = w / 2, oy = 86 * ks + 2;
    const mk = function (pal, dim) {
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
      g.translate(ox, oy); g.scale(ks, ks); g.fillStyle = pal.s[2]; g.fill(HEART); pal = Object.assign({ whole: true }, pal); // one heart, with no seam down it
      drawButterfly(g, { palL: pal, palR: pal, open: 0, flap: 1, detail: 2, vein: 0, pearl: 0, lw: Math.max(1.5, 0.9 / scA), letters: 0, fill: 0 });
      if (dim) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(40,22,42,.62)"; g.fillRect(0, 0, w, h); } // the colour gone out of it
      return c;
    };
    HSP = { gold: mk(PAL[0], false), rose: mk(PAL[3], false), dim: mk(PAL[3], true), x: -ox / ks, y: -oy / ks, w: w / ks, h: h / ks }; // its place and size in heart units
  }
  function clipHalf(V, Tg, nx, ny, c, tag) { // what is left of a polygon on the near side of a line; the new edge remembers who cut it
    const out = [], ot = [], n = V.length;
    for (let k = 0; k < n; k++) {
      const a = V[k], b = V[(k + 1) % n], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) { out.push(a); ot.push(Tg[k]); }
      if ((da <= 0) !== (db <= 0)) { const q = da / (da - db); out.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); ot.push(da <= 0 ? tag : Tg[k]); }
    }
    return [out, ot];
  }
  function breakHeart(seed) {
    const r = rng(seed), seeds = [];
    for (let tries = 0; seeds.length < 10 && tries < 4000; tries++) {
      const x = -40 + 80 * r(), y = -80 + 78 * r();
      if (inWing(-Math.abs(x), y) && seeds.every(function (s) { return Math.hypot(s[0] - x, s[1] - y) > 16; })) seeds.push([x, y]);
    }
    const n = seeds.length, pieces = [], edges = [], nodes = [], key = {};
    const node = function (p) { const k = Math.round(p[0] * 20) + "," + Math.round(p[1] * 20); if (!(k in key)) { key[k] = nodes.length; nodes.push([p[0], p[1]]); } return key[k]; };
    const bend = function (a, b, i, j) { // the middle of a crack, pushed a little aside so no crack is a ruled line (the same for both pieces it parts)
      const lo = Math.min(i, j), hi = Math.max(i, j), nx = seeds[hi][0] - seeds[lo][0], ny = seeds[hi][1] - seeds[lo][1], nl = Math.hypot(nx, ny) || 1;
      const amp = (((lo * 7 + hi * 13) % 9) / 8 - 0.5) * 0.16 * Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(a[0] + b[0]) / 2 + (nx / nl) * amp, (a[1] + b[1]) / 2 + (ny / nl) * amp];
    };
    for (let i = 0; i < n; i++) {
      let V = [[-54, -94], [54, -94], [54, 10], [-54, 10]], Tg = [-1, -1, -1, -1];
      for (let j = 0; j < n && V.length; j++) if (j !== i) {
        const nx = seeds[j][0] - seeds[i][0], ny = seeds[j][1] - seeds[i][1], cut = clipHalf(V, Tg, nx, ny, (nx * (seeds[i][0] + seeds[j][0]) + ny * (seeds[i][1] + seeds[j][1])) / 2, j);
        V = cut[0]; Tg = cut[1];
      }
      const path = new Path2D(); let cx = 0, cy = 0;
      for (let k = 0; k < V.length; k++) {
        const a = V[k], b = V[(k + 1) % V.length], j = Tg[k];
        if (k) path.lineTo(a[0], a[1]); else path.moveTo(a[0], a[1]);
        cx += a[0]; cy += a[1];
        if (j < 0) continue;
        const m = bend(a, b, i, j); path.lineTo(m[0], m[1]);
        if (j > i) { edges.push({ a: node(a), b: node(b), pts: [a, m, b], len: Math.hypot(m[0] - a[0], m[1] - a[1]) + Math.hypot(b[0] - m[0], b[1] - m[1]), i: i, j: j, f0: 0, f1: 0, seen: inWing(-Math.abs(m[0]), m[1]) }); }
      }
      path.closePath(); cx /= V.length || 1; cy /= V.length || 1;
      const dx = cx, dy = cy - HCY, dl = Math.hypot(dx, dy) || 1, far = 1.6 + 2.6 * r();
      pieces.push({ path: path, cx: cx, cy: cy, ox: (dx / dl) * far, oy: (dy / dl) * far, rot: (r() - 0.5) * 0.15, m: 0, ph: r() * TAU });
    }
    return { pieces: pieces, edges: edges, nodes: nodes, dist: null, maxD: 1 };
  }
  function mendFromNode(ux, uy) { // the gold starts at the crack nearest this place and runs along every crack from there
    const B = BROKEN, n = B.nodes.length, dist = new Float32Array(n).fill(1e9), done = new Uint8Array(n);
    let best = 0, bd = 1e9;
    for (let k = 0; k < n; k++) { const p = B.nodes[k]; if (!inWing(-Math.abs(p[0]), p[1])) continue; const dd = Math.hypot(p[0] - ux, p[1] - uy); if (dd < bd) { bd = dd; best = k; } }
    dist[best] = 0;
    for (let it = 0; it < n; it++) {
      let u = -1; for (let k = 0; k < n; k++) if (!done[k] && (u < 0 || dist[k] < dist[u])) u = k;
      if (u < 0 || dist[u] > 1e8) break; done[u] = 1;
      for (const e of B.edges) { const v = e.a === u ? e.b : e.b === u ? e.a : -1; if (v >= 0 && dist[u] + e.len < dist[v]) dist[v] = dist[u] + e.len; }
    }
    let mx = 1; for (const e of B.edges) if (e.seen) mx = Math.max(mx, Math.min(dist[e.a], dist[e.b]) + e.len);
    B.dist = dist; B.maxD = mx;
  }
  function mendTo(p) { // how far the gold has run (0 to 1): which part of each crack is filled, and how nearly each piece is home
    const B = BROKEN, reach = p * B.maxD;
    for (const pc of B.pieces) { pc.sum = 0; pc.cnt = 0; }
    for (const e of B.edges) {
      e.f0 = clamp((reach - B.dist[e.a]) / e.len, 0, 1); e.f1 = clamp((reach - B.dist[e.b]) / e.len, 0, 1);
      const lit = Math.min(1, e.f0 + e.f1); B.pieces[e.i].sum += lit; B.pieces[e.i].cnt++; B.pieces[e.j].sum += lit; B.pieces[e.j].cnt++;
    }
    for (const pc of B.pieces) pc.m = pc.cnt ? smooth(0.15, 1, pc.sum / pc.cnt) : p;
  }
  function strokePart(g, pts, f) { // a crack's line from its first end, as far as a share f of its length
    const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]), d = f * (l1 + l2);
    g.moveTo(pts[0][0], pts[0][1]);
    if (d <= l1) { const q = d / l1; g.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * q, pts[0][1] + (pts[1][1] - pts[0][1]) * q); return; }
    g.lineTo(pts[1][0], pts[1][1]); const q = (d - l1) / l2; g.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * q, pts[1][1] + (pts[2][1] - pts[1][1]) * q);
  }
  function drawWhole(im, cx, cy, sc, a) { // a heart's picture with its middle at a place on the screen
    if (a <= 0.004 || sc <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy - HCY * sc); ctx.scale(sc, sc); ctx.drawImage(im, HSP.x, HSP.y, HSP.w, HSP.h); ctx.restore();
  }
  function drawBroken(cx, cy, sc, a) { // hers: each piece a little out of place until the gold reaches it; then the gold stays, as seams
    if (a <= 0.004 || sc <= 0) return;
    const B = BROKEN;
    ctx.save(); ctx.translate(cx, cy - HCY * sc); ctx.scale(sc, sc);
    for (const pc of B.pieces) {
      const k = 1 - pc.m, tr = k * 0.14 * Math.sin(t * 9 + pc.ph);
      ctx.save(); ctx.translate(pc.ox * k + tr, pc.oy * k); ctx.translate(pc.cx, pc.cy); ctx.rotate(pc.rot * k); ctx.translate(-pc.cx, -pc.cy);
      ctx.clip(pc.path);
      ctx.globalAlpha = a; ctx.drawImage(HSP.dim, HSP.x, HSP.y, HSP.w, HSP.h);
      if (pc.m > 0.01) { ctx.globalAlpha = a * pc.m; ctx.drawImage(HSP.rose, HSP.x, HSP.y, HSP.w, HSP.h); }
      ctx.restore();
    }
    ctx.clip(HEART); ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.globalAlpha = a * 0.85; ctx.strokeStyle = "#1a0810"; ctx.lineWidth = 1.1; ctx.beginPath(); // the cracks, where no gold has come yet
    for (const e of B.edges) if (e.seen && e.f0 + e.f1 < 1) { ctx.moveTo(e.pts[0][0], e.pts[0][1]); ctx.lineTo(e.pts[1][0], e.pts[1][1]); ctx.lineTo(e.pts[2][0], e.pts[2][1]); }
    ctx.stroke();
    for (let pass = 0; pass < 2; pass++) { // the gold: a soft light, then a fine bright line
      ctx.globalAlpha = a * (pass ? 1 : 0.34); ctx.strokeStyle = pass ? "#ffe6a0" : "#ffcf70"; ctx.lineWidth = pass ? 0.95 : 3.4; ctx.beginPath();
      for (const e of B.edges) if (e.seen) {
        if (e.f0 + e.f1 >= 1) { ctx.moveTo(e.pts[0][0], e.pts[0][1]); ctx.lineTo(e.pts[1][0], e.pts[1][1]); ctx.lineTo(e.pts[2][0], e.pts[2][1]); continue; }
        if (e.f0 > 0) strokePart(ctx, e.pts, e.f0);
        if (e.f1 > 0) strokePart(ctx, [e.pts[2], e.pts[1], e.pts[0]], e.f1);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- the S of the first page (v1), as points along its stroke, in heart units about the heart's middle
  const SP = (function () {
    const segs = [[160, 52, 150, 22, 92, 14, 66, 36], [66, 36, 40, 58, 52, 92, 96, 116], [96, 116, 140, 140, 162, 172, 148, 208], [148, 208, 134, 244, 70, 252, 42, 222], [42, 222, 30, 208, 34, 192, 44, 186]];
    const raw = [];
    for (const s of segs) for (let k = 0; k < 40; k++) {
      const q = k / 40, u = 1 - q;
      raw.push([u * u * u * s[0] + 3 * u * u * q * s[2] + 3 * u * q * q * s[4] + q * q * q * s[6], u * u * u * s[1] + 3 * u * u * q * s[3] + 3 * u * q * q * s[5] + q * q * q * s[7], 0]);
    }
    raw.push([44, 186, 0]);
    for (let k = 1; k < raw.length; k++) raw[k][2] = raw[k - 1][2] + Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]);
    const L = raw[raw.length - 1][2], n = 150, out = [];
    for (let j = 0, k = 1; j < n; j++) {
      const want = (L * j) / (n - 1); while (k < raw.length - 1 && raw[k][2] < want) k++;
      const a = raw[k - 1], b = raw[k], f = (want - a[2]) / Math.max(1e-6, b[2] - a[2]);
      out.push([(a[0] + (b[0] - a[0]) * f - 96) * 0.27, HCY + (a[1] + (b[1] - a[1]) * f - 133) * 0.27]);
    }
    return out;
  })();


  // ---------- act one: among billions (v3, v4). The eye begins far enough off to see the whole universe of hearts,
  // falls towards one golden heart in it, and goes with him across to one rose heart. The number is how many hearts
  // are in view.
  const A3 = [-9, 13, 0], T3 = [15, 8, 0], GAP = 2.1, P3 = [T3[0] - GAP / 2, T3[1], 0], T_FAR = 2.6, T_DIVE = 4.2, T_PAN = 4.8, BIL = 8.33e9;
  let count = BIL, countA = 0, m3 = A3, heroA = 0, sceneA = 1;
  const RISE = 14, Z_MOON = 26; // on the way to the moon the eye goes up through the billions, and in among them
  const hM = { x: 0, y: 0, vx: 0, vy: 0, sc: 0, a: 0, beat: 0 }, hS = { x: 0, y: 0, vx: 0, vy: 0, sc: 0, a: 0, beat: 0 }; // his heart and hers, where their middles are on the screen
  function m3At(q) { // his way across to her: a bend, not a line
    const bx = T3[0] - GAP, by = T3[1], u = 1 - q, c1x = A3[0] + 8, c1y = A3[1] - 9, c2x = bx - 9, c2y = by + 7;
    return [u * u * u * A3[0] + 3 * u * u * q * c1x + 3 * u * q * q * c2x + q * q * q * bx, u * u * u * A3[1] + 3 * u * u * q * c1y + 3 * u * q * q * c2y + q * q * q * by, 0];
  }
  function seeHearts() { // where the two are on the screen, seen from wherever the eye is now
    const pm = proj(m3[0], m3[1], 0), ps = proj(T3[0], T3[1], 0);
    hM.x = pm[0]; hM.y = pm[1]; hM.sc = (scA * Z_NEAR) / pm[2]; hS.x = ps[0]; hS.y = ps[1]; hS.sc = (scA * Z_NEAR) / ps[2];
  }
  onEnter.far = function () { eye.x = 0; eye.y = yFar(); eye.z = zFar(); eye.yaw = 0; eye.pitch = 0; m3 = A3; };
  function updFar() {
    eye.z = zFar(); eye.y = yFar(); eye.yaw = Math.sin(t * 0.22) * 0.1; eye.pitch = Math.sin(t * 0.17) * 0.05;
    count = BIL; countA = smooth(0.4, 1.5, S()); seeHearts();
    if (S() > T_FAR) enter("fly");
  }
  function updFly(dt) {
    const q = S(), zf = zFar(), ed = easeIO(clamp(q / T_DIVE, 0, 1)), ep = easeIO(clamp((q - T_DIVE) / T_PAN, 0, 1));
    m3 = m3At(ep);
    eye.yaw *= Math.exp(-dt * 2.5); eye.pitch *= Math.exp(-dt * 2.5);
    eye.z = zf * Math.pow(12 / zf, ed) * lerp(1, Z_NEAR / 12, ep);
    eye.x = lerp(0, m3[0] + lerp(1.1, GAP / 2, ep), ed); eye.y = lerp(yFar(), m3[1] - ((0.06 * eye.z) / FOC) * ep, ed);
    count = Math.exp(lerp(Math.log(BIL), Math.log(2), Math.pow(clamp(q / (T_DIVE + T_PAN - 0.5), 0, 1), 0.85))); countA = 1;
    const ox = hM.x, oy = hM.y; seeHearts();
    if (q > T_DIVE * 0.7 && R() < dt * 46) spawn(hM.x + rnd(-1, 1) * hM.sc * 30, hM.y + rnd(-1, 1) * hM.sc * 26, (ox - hM.x) / Math.max(dt, 0.004) * 0.25 + rnd(-1, 1) * U * 0.03, (oy - hM.y) / Math.max(dt, 0.004) * 0.25 + rnd(-1, 1) * U * 0.03, rnd(0.7, 1.5), rnd(2.5, 6), R() < 0.75 ? 0 : 2, 1.2, 0);
    if (q >= T_DIVE + T_PAN) enter("meet");
  }
  // ---------- act two: the spring (v6, v5). She is cracked. A clear spring rises round them; gold runs into her
  // cracks and she is whole; then both dissolve into ink, and the two inks settle into one heart.
  let mendP = 0, mendGo = false, mendDone = 0;
  function heartsRest(dt, w) { // side by side, nearly touching, breathing
    const sep = 88 * scA * 1.02, bob = Math.sin(t * 1.1) * scA * 1.6;
    spring(hM, W / 2 - sep / 2, H * 0.47 + bob, w, dt); spring(hS, W / 2 + sep / 2, H * 0.47 - bob * 0.7, w, dt);
    hM.sc = hS.sc = scA; beatPh += dt * 0.95; hM.beat = 0.04 * pulse(beatPh);
  }
  onEnter.meet = function () { hM.vx = hM.vy = hS.vx = hS.vy = 0; count = 2; inkReady(); };
  function updMeet(dt) { heartsRest(dt, 2.6); if (S() > 2.1) enter("spring"); }
  onEnter.spring = function () { wet = true; wl = H + 30; liftR = 0; waterDim = 1; };
  function bubbles(dt, rate) { if (R() < dt * rate) spawn(rnd(0.05, 0.95) * W, Math.max(wl + 10, rnd(0.5, 1.05) * H), rnd(-1, 1) * 4, -rnd(18, 46), rnd(2.5, 5), rnd(2, 5), 7, 0, 0); }
  function updSpring(dt) {
    heartsRest(dt, 2.6); wl = lerp(H + 30, -60, easeIO(clamp(S() / 2.9, 0, 1))); bubbles(dt, 7);
    if (S() > 3.2) { eye.x = P3[0]; eye.y = P3[1]; eye.z = Z_SKY; sky.alpha = 0.3; enter("mend"); } // hidden by the water, the eye draws back a little: the billions become the sky
  }
  onEnter.mend = function () { mendP = 0; mendGo = false; mendDone = 0; ptr.up = t; };
  function mendStart(px, py) { // from the crack nearest a touch on her (or, untouched, nearest him)
    if (mendGo) return;
    mendFromNode((px - hS.x) / hS.sc, (py - hS.y) / hS.sc + HCY); mendGo = true; vib(10);
  }
  function updMend(dt) {
    heartsRest(dt, 2.6); bubbles(dt, 3);
    if (!mendGo && S() > 2.6) mendStart(hS.x - 30 * scA, hS.y);
    if (mendGo && mendP < 1) {
      mendP = Math.min(1, mendP + dt / (ptr.down ? 2.4 : 3.8)); mendTo(mendP);
      for (const e of BROKEN.edges) if (e.seen && e.f0 > 0 && e.f0 < 1 && R() < dt * 9) { // glints where the gold is running
        const q = e.f0, a = q < 0.5 ? e.pts[0] : e.pts[1], b = q < 0.5 ? e.pts[1] : e.pts[2], f = q < 0.5 ? q * 2 : q * 2 - 1;
        spawn(hS.x + (a[0] + (b[0] - a[0]) * f) * scA, hS.y + (a[1] + (b[1] - a[1]) * f - HCY) * scA, rnd(-1, 1) * 12, rnd(-1, 1) * 12, rnd(0.4, 0.9), rnd(2.5, 5), R() < 0.8 ? 0 : 2, 2, 0);
      }
      if (R() < dt * 16) { const q = R(); spawn(lerp(hM.x, hS.x, q), lerp(hM.y, hS.y, q) + rnd(-1, 1) * scA * 20, (hS.x - hM.x) * 0.5, rnd(-1, 1) * 10, rnd(0.5, 1), rnd(2, 4.5), 0, 1.5, 0); } // gold going over from him to her
    }
    if (mendP >= 1) {
      if (!mendDone) { mendDone = t; mendTo(1); ring(hS.x, hS.y, scA * 20, scA * 150, 1.1, "255,226,170", 2); burst(hS.x, hS.y, 26, U * 0.4, [0, 0, 1, 2], 6); vib([16, 40, 16]); }
      hS.beat = 0.05 * pulse((t - mendDone) * 0.95);
      if (t - mendDone > 1.4) enter("bloom");
    }
  }
  onEnter.bloom = function () { if (!inkStart()) enter("set"); };
  function updBloom(dt) {
    const q = clamp(S() / 1.5, 0, 1);
    hM.a = hS.a = 1 - smooth(0.1, 0.85, q); waterDim = lerp(1, 0.3, q);
    heartsRest(dt, 2.6);
    if (q < 0.8) { inkDrop(hM.x, hM.y, GOLD, 0.6 * dt, 120); inkDrop(hS.x, hS.y, ROSE, 0.6 * dt, 120); }
    inkTick(dt);
    if (q >= 1) enter("ink");
  }
  function updInk(dt) {
    inkTick(dt); bubbles(dt, 2);
    count = ink.phase === "settle" && ink.t > 4.4 ? 1 : 2;
    if (ink.phase === "settle" && ink.t > 7) enter("set");
  }
  // the ink firms into the jewel heart of the pages before: gold on the left, rose on the right
  onEnter.set = function () {
    Object.assign(hero, { x: midX(), y: midY(), vx: 0, vy: 0, hd: 0, sc: sc0, open: 0, flap: 1, ph: 0, vein: 0, pearl: 0, fill: 0, letters: 0, beat: 0, lift: 0, born: 0, glow: 0.5 });
    heroA = 0; hM.a = hS.a = 0; count = 1;
    ring(hero.x, hero.y + HCY * sc0, sc0 * 30, sc0 * 150, 1.2, "255,224,160", 2); vib([16, 40, 16]);
  };
  function updSet(dt) {
    const q = clamp(S() / 1.6, 0, 1);
    heroA = smooth(0, 0.75, q); ink.fade = 1 - smooth(0.25, 1, q); waterDim = lerp(0.3, 1, q); countA = 1 - smooth(0.3, 1, q);
    if (ink.on) inkTick(dt);
    beatPh += dt * 0.95; hero.beat = 0.035 * pulse(beatPh);
    if (q >= 1) { ink.on = false; inkFree(); heroA = 1; countA = 0; enter("name"); }
  }
  // ---------- act three: the name (v1) and the promise (v2). Her initial is traced on the heart, from either end;
  // then it is held until it is full of light. From here to the home on the moon the story is v7's own.
  let sF = 0, sB = SP.length - 1, sAuto = false, sDone = 0;
  onEnter.name = function () { sF = 0; sB = SP.length - 1; sAuto = false; sDone = 0; ptr.up = t; };
  function sTrace() { // the finger takes up the stroke from whichever end it is at
    const tol = Math.max(30, sc0 * 12) / sc0, ux = (ptr.x - hero.x) / sc0, uy = (ptr.y - hero.y) / sc0;
    for (let k = Math.min(sB, Math.floor(sF) + 16); k > sF; k--) if (Math.hypot(SP[k][0] - ux, SP[k][1] - uy) < tol) { sF = k; break; }
    for (let k = Math.max(Math.ceil(sF), sB - 16); k < sB; k++) if (Math.hypot(SP[k][0] - ux, SP[k][1] - uy) < tol) { sB = k; break; }
  }
  function updName(dt) {
    spring(hero, midX(), midY(), 3.4, dt); beatPh += dt * 0.95; hero.beat = 0.035 * pulse(beatPh); bubbles(dt, 2);
    if (!sDone) {
      if (ptr.down) sTrace(); else if (t - Math.max(ptr.up, st0) > 3.6) sAuto = true;
      if (sAuto) sF = Math.min(sB, sF + (dt * SP.length) / 1.5);
      if (sF >= sB - 1) {
        sDone = t; sF = sB;
        ring(hero.x, hero.y + HCY * sc0, sc0 * 20, sc0 * 130, 1, "255,224,160", 1.8); burst(hero.x, hero.y + HCY * sc0, 22, U * 0.4, [0, 0, 2], 6); vib([10, 30, 10]);
      }
    } else {
      hero.letters = smooth(0.3, 1.1, t - sDone);
      if (t - sDone > 1.5) { enter("warm"); ptr.up = t; }
    }
  }
  // ---------- held, the heart warms
  function updWarm(dt) {
    spring(hero, midX(), midY(), 3.4, dt);
    const holding = ptr.down || keyHold;
    if (holding) warm += dt / 2.4;
    else if (t - Math.max(ptr.up, st0) > 3.2) warm += dt / 3.6; // nobody is holding it: it warms by itself
    else warm -= dt / 8;
    warm = clamp(warm, 0, 1);
    hero.vein = smooth(0, 0.8, warm); hero.pearl = smooth(0.5, 1, warm); hero.fill = warm; hero.glow = 0.5 + 0.5 * warm;
    beatPh += dt * lerp(0.95, 1.85, warm); hero.beat = lerp(0.035, 0.06, warm) * pulse(beatPh);
    if (holding) { // light gathers into it
      const cx = hero.x, cy = hero.y + HCY * sc0;
      for (let k = 0; k < 2; k++) { const a = rnd(0, TAU), r = sc0 * rnd(95, 150), sp = r / 0.75; spawn(cx + Math.cos(a) * r, cy + Math.sin(a) * r, -Math.cos(a) * sp + Math.sin(a) * sp * 0.35, -Math.sin(a) * sp - Math.cos(a) * sp * 0.35, 0.72, rnd(3, 7), R() < 0.6 ? 0 : 1, 0.4, 0); }
      if (warm > warmTick + 0.12) { warmTick = warm; vib(7); }
    }
    if (warm >= 1) {
      enter("open");
      const cx = hero.x, cy = hero.y + HCY * sc0;
      ring(cx, cy, sc0 * 30, sc0 * 190, 1.1, "255,230,170", 2.4); burst(cx, cy, 40, U * 0.7, [0, 0, 1, 2], 8);
      vib([20, 50, 30]);
    }
  }
  // ---------- it opens: the halves were wings all along
  function updOpen(dt) {
    const q = S();
    hero.open = easeIO(clamp(q / 1.9, 0, 1));
    hero.letters = 1 - smooth(0.08, 0.6, q / 1.9); hero.fill = 1 - smooth(0, 0.5, q); hero.beat = 0; hero.born = smooth(0.4, 2.4, q);
    const f = q - 2.05;
    if (f > 0) { // the first slow beats of its wings
      const c = f / 0.95; hero.flap = 1 - 0.8 * Math.pow(Math.sin(Math.PI * c), 2);
      hero.lift = -sc0 * 16 * smooth(0, 1.9, f);
      if (R() < dt * 30 * (1 - hero.flap)) dust(hero.x + rnd(-1, 1) * sc0 * 60, hero.y + hero.lift + rnd(-30, 20) * sc0);
    }
    spring(hero, midX(), midY() - sc0 * 12 * smooth(0, 2.2, q), 3.4, dt);
    if (f > 1.9) { hero.y += hero.lift; hero.lift = 0; hero.ph = 0; enter("lead"); }
  }
  function dust(x, y) { spawn(x, y, rnd(-1, 1) * U * 0.05, rnd(0.02, 0.1) * U, rnd(0.7, 1.5), rnd(3, 6.5), R() < 0.55 ? 0 : R() < 0.6 ? 1 : 2, 1.2, U * 0.05); }

  // ---------- it flies where you lead it
  function heroTarget() {
    if (ptr.down || (ptr.mouse && t - ptr.seen < 2.5)) return [ptr.x, ptr.y - (ptr.mouse ? 0 : U * 0.1)];
    if (state === "lead") { // left alone it looks for the nearest sleeping heart
      if (wTarget < 0 || fst[wTarget] !== 0 || t > wPick) {
        let best = -1, bd = 1e12;
        for (let i = 0; i < N; i++) if (fst[i] === 0) { const d = Math.pow(fx[i] - hero.x, 2) + Math.pow(fy[i] - hero.y, 2) + (R() * U * 0.3) * (U * 0.3); if (d < bd) { bd = d; best = i; } }
        wTarget = best; wPick = t + 2;
      }
      if (wTarget >= 0) return [fx[wTarget], fy[wTarget] + HCY * flockK];
    }
    return [W / 2 + Math.sin(t * 0.7) * W * 0.24, H * 0.45 + Math.sin(t * 1.13) * H * 0.16];
  }
  function flyHero(dt, tx, ty) {
    const h = hero, dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy) || 1, maxV = U * 1.5, want = Math.min(maxV, d * 3.2);
    h.vx += ((dx / d) * want - h.vx) * Math.min(1, dt * 5); h.vy += ((dy / d) * want - h.vy) * Math.min(1, dt * 5);
    const sp = Math.hypot(h.vx, h.vy), spn = clamp(sp / maxV, 0, 1);
    h.x += h.vx * dt + Math.cos(t * 5.3) * U * 0.02 * dt; h.y += h.vy * dt + Math.sin(t * 7.1) * U * 0.035 * dt;
    h.hd = angTo(h.hd, sp > U * 0.07 ? Math.atan2(h.vy, h.vx) + Math.PI / 2 : 0, 1 - Math.exp(-dt * (sp > U * 0.07 ? 7 : 2.5)));
    h.ph += dt * TAU * lerp(2.1, 4.6, spn); h.flap = 0.57 + 0.43 * Math.cos(h.ph);
    if (R() < dt * (6 + 60 * spn)) dust(h.x + rnd(-1, 1) * h.sc * 50, h.y + rnd(-1, 1) * h.sc * 30);
  }
  function wake(i, quiet) {
    fst[i] = 1; fwk[i] = t; awake++;
    const x = fx[i], y = fy[i] + HCY * flockK, c = fcol[i] < 3 ? 0 : fcol[i] < 6 ? 1 : 2;
    for (let k = 0; k < (quiet ? 2 : 6); k++) { const a = rnd(0, TAU), v = U * rnd(0.04, 0.2); spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.5, 1), rnd(3, 6), c === 2 ? 3 : c, 2.5, 0); }
    if (!quiet) { spawn(x, y, 0, -U * 0.06, 1.2, 12, KH + c, 0.8, -U * 0.03); vib(6); }
  }
  function updLead(dt) {
    const q = heroTarget(); flyHero(dt, q[0], q[1]);
    hero.born = Math.min(1, hero.born + dt); hero.sc += (flockK * 4.6 - hero.sc) * (1 - Math.exp(-dt * 1.3));
    const wr = U * 0.115, hy = hero.y;
    if (ptr.down) byHand = true;
    for (let i = 0; i < N; i++) if (fst[i] === 0) { const dx = fx[i] - hero.x, dy = fy[i] + HCY * flockK - hy; if (dx * dx + dy * dy < wr * wr) wake(i, false); }
    if ((awake >= N * 0.36 && S() > 4.5) || S() > (byHand ? 14 : 8.5)) { // then its joy runs through all of them at once
      wave = { x: hero.x, y: hero.y, r: 0, end: Math.max(Math.hypot(hero.x, hero.y), Math.hypot(W - hero.x, hero.y), Math.hypot(hero.x, H - hero.y), Math.hypot(W - hero.x, H - hero.y)) + 30 };
      ring(hero.x, hero.y, 10, wave.end, wave.end / (U * 1.25), "255,226,170", 2.6);
      burst(hero.x, hero.y, 36, U * 0.8, [0, 1, 2], 8); vib([14, 30, 14, 30, 24]);
      enter("wave");
    }
  }
  function updWave(dt) {
    const q = heroTarget(); flyHero(dt, q[0], q[1]); hero.sc += (flockK * 4.6 - hero.sc) * (1 - Math.exp(-dt * 1.3));
    wave.r += dt * U * 1.25;
    for (let i = 0; i < N; i++) if (fst[i] === 0) { const dx = fx[i] - wave.x, dy = fy[i] - wave.y; if (dx * dx + dy * dy < wave.r * wave.r) wake(i, true); }
    if (wave.r > wave.end) { allWake = true; enter("swarm"); }
  }
  function updSwarm(dt) {
    const q = heroTarget(); flyHero(dt, q[0], q[1]); hero.sc += (flockK * 4.6 - hero.sc) * (1 - Math.exp(-dt * 1.3));
    if (S() > (ptr.down ? 9 : 3.4)) enter("form");
  }
  // ---------- the great heart, and the great butterfly
  function formation() { // where the wing point is on screen, and how large a heart unit is
    const e = easeIO(G), ev = smooth(0, 0.75, voy), vs = lerp(1, 0.58, ev); // in flight it draws away, towards the moon
    const scH = Math.min((W * 0.84) / 88, (H * 0.52) / 82), scB = Math.min((W * 0.95) / 172, (H * 0.5) / 90);
    const sc = lerp(scH, scB, e) * vs;
    const bank = Math.sin(Math.PI * smooth(0, 0.62, voy)); // setting out it leans towards the moon, and levels as the moon comes round in front of it
    return { e: e, sc: sc, vs: vs, rot: 0.16 * bank, x: W / 2 + W * 0.04 * bank, y: lerp(lerp(H * 0.45 - HCY * scH, H * 0.47, e), H * 0.385, ev) + (1 - sG) * sc * 5, shrink: lerp(1, Math.sqrt(scB / scH) * 1.08, e) * lerp(1, 0.8, ev) };
  }
  function outline(q, F) { // a point a fraction q of the way round the heart, starting and ending at its point
    const f = q < 0.5 ? q * 2 : (1 - q) * 2, p = outAt(f), sx = q < 0.5 ? 1 : -1, k = 1.13;
    return [F.x + sx * p[0] * k * F.sc, F.y + (HCY + (p[1] - HCY) * k) * F.sc];
  }
  function updForm(dt) {
    const F = formation(), q = S();
    hero.sc += (flockK * 3.3 - hero.sc) * (1 - Math.exp(-dt * 2));
    if (q < 0.8) flyHero(dt, F.x, F.y + F.sc * 4);
    else { // it flies once round the heart, and the path it takes is the heart
      const p = outline(easeIO(clamp((q - 0.8) / 3.6, 0, 1)), F), ox = hero.x, oy = hero.y;
      spring(hero, p[0], p[1], 9, dt);
      const sp = Math.hypot(hero.vx, hero.vy);
      hero.hd = angTo(hero.hd, sp > U * 0.05 ? Math.atan2(hero.vy, hero.vx) + Math.PI / 2 : 0, 1 - Math.exp(-dt * 7));
      hero.ph += dt * TAU * 4.2; hero.flap = 0.57 + 0.43 * Math.cos(hero.ph);
      const n = Math.min(4, Math.ceil(Math.hypot(hero.x - ox, hero.y - oy) / 5));
      for (let k = 0; k < n; k++) spawn(lerp(ox, hero.x, k / n) + rnd(-2, 2), lerp(oy, hero.y, k / n) + rnd(-2, 2), rnd(-1, 1) * U * 0.012, rnd(-1, 1) * U * 0.012, rnd(1.6, 2.6), rnd(3.5, 7), R() < 0.6 ? 0 : R() < 0.6 ? 2 : 1, 0.6, 0);
    }
    if (q > 5.0) { enter("heart"); cyc0 = t; formed = true; beatN = -1; }
  }
  const T_BEAT = 1.0, N_BEAT = 3, T_OPEN = 2.8, T_FLAP = 2.7, T_VOY = 11.5;
  const flapNow = () => 1 - 0.6 * Math.pow(Math.sin((Math.PI * (t - flap0)) / T_FLAP), 2);
  function updHeart(dt) {
    if (ptr.down) cyc0 += dt; // the turn waits while you play with them
    const c = t - cyc0, c1 = N_BEAT * T_BEAT, c2 = c1 + T_OPEN;
    beatT = -1; sG = 1;
    if (c < c1) { G = 0; beatT = c; const n = Math.floor(c / T_BEAT); if (n !== beatN) { beatN = n; vib([12, 90, 8]); } }
    else if (c < c2) G = (c - c1) / T_OPEN;
    else { G = 1; flap0 = cyc0 + c2; sG = flapNow(); }
    const F = formation();
    hero.sc += (flockK * 3.3 * lerp(1, 1.25, F.e) - hero.sc) * (1 - Math.exp(-dt * 2));
    if (ptr.down && ptr.still > 0.45) flyHero(dt, ptr.x, ptr.y - U * 0.1);
    else {
      spring(hero, F.x, F.y, 5, dt); hero.hd = angTo(hero.hd, 0, 1 - Math.exp(-dt * 4));
      hero.ph += dt * TAU * 0.55;
      let s = 0.82 + 0.18 * Math.cos(hero.ph);
      if (beatT >= 0) { const kp = beatT % T_BEAT; if (kp < 0.34) s = Math.min(s, 1 - 0.7 * Math.sin((Math.PI * kp) / 0.34)); }
      hero.flap = G > 0.5 ? lerp(s, sG, smooth(0.5, 1, G)) : s;
    }
    if (R() < dt * 2.6) spawn(rnd(0.04, 0.96) * W, rnd(0.25, 1) * H, rnd(-1, 1) * U * 0.02, -U * rnd(0.03, 0.08), rnd(3, 5.5), rnd(8, 16), KH + (R() < 0.5 ? 1 : 0), 0, 0);
    if (c >= c2 + T_FLAP && !ptr.down) { flap0 = t; enter("voyage"); } // one beat of its great wings, and it lifts away
  }

  // ---------- to the moon, and home
  function updVoyage(dt) {
    voy = Math.min(1, voy + dt / T_VOY); G = 1; beatT = -1; sG = flapNow();
    const F = formation();
    hero.sc += (flockK * 4.1 * F.vs - hero.sc) * (1 - Math.exp(-dt * 2));
    spring(hero, F.x, F.y, 5, dt); hero.hd = angTo(hero.hd, F.rot, 1 - Math.exp(-dt * 4)); hero.flap = sG;
    streaks(dt);
    if (voy >= 0.8) enter("land");
  }
  function streaks(dt) { // the night goes by: light drawn out into lines, streaming away from where they are heading
    const sp = Math.min(1, camV / (H * 0.18));
    if (sp < 0.06 || R() > dt * 34 * sp) return;
    const M = HF.M, a = rnd(0, TAU), d = U * 0.16 + Math.pow(R(), 0.6) * Math.hypot(W, H) * 0.75, v = d * (0.5 + 0.9 * sp);
    spawn(M.x + Math.cos(a) * d, clamp(M.y, H * 0.08, H * 0.3) + Math.sin(a) * d, Math.cos(a) * v, Math.sin(a) * v, rnd(0.45, 0.85), rnd(1.6, 3.2), 8, -1.1, 0);
  }
  function melt(i) { // a water butterfly pours itself into the home
    fst[i] = GONE; melted++;
    for (let k = 0; k < 3; k++) spawn(fx[i] + rnd(-4, 4), fy[i] + rnd(-4, 4), rnd(-1, 1) * U * 0.05, rnd(-0.02, 0.06) * U, rnd(0.5, 1), rnd(3, 6), R() < 0.7 ? 3 : 2, 2, U * 0.3);
    if ((melted & 7) === 0) vib(5);
  }
  function heroHome(dt) {
    hero.sc += (flockK * 2.6 - hero.sc) * (1 - Math.exp(-dt * 1.6));
    if (state === "home" && ptr.down && ptr.still > 0.45) { flyHero(dt, ptr.x, ptr.y - U * 0.1); return; }
    if (!landed) { const p = homePt(Math.sin(t * 0.8) * 46, -214 + Math.cos(t * 1.1) * 12); flyHero(dt, p[0], p[1]); return; } // it waits over the roof
    const p = homePt(0, -157), k = 1 - smooth(5, 46, Math.hypot(p[0] - hero.x, p[1] - hero.y)); // then settles on it
    spring(hero, p[0], p[1], 3.2, dt); hero.hd = angTo(hero.hd, 0, 1 - Math.exp(-dt * 4));
    hero.ph += dt * TAU * lerp(3.2, 0.3, k); hero.flap = lerp(0.57 + 0.43 * Math.cos(hero.ph), 0.84 + 0.16 * Math.cos(hero.ph), k);
  }
  function homeLife(dt) { // the light comes on, and love goes up the chimney
    homeGlow = Math.min(1, homeGlow + dt / 1.6);
    if (R() < dt * 7) { const X = rnd(0.02, 0.98) * W, g = ground(X); if (g < H) spawn(X, g + 3 + Math.pow(R(), 1.6) * (H - g) * 0.55, 0, 0, rnd(0.5, 1.1), rnd(1.3, 2.6), 2, 0, 0); }
    if (homeGlow > 0.5 && R() < dt * 1.1) { const p = homePt(41.5, -144); spawn(p[0], p[1], rnd(-1, 1) * U * 0.008, -U * rnd(0.035, 0.06), rnd(3, 4.6), rnd(8, 13), KH + (R() < 0.5 ? 0 : 1), 0, 0); }
  }
  function updLand(dt) {
    voy = Math.min(1, voy + dt / T_VOY); G = 1; beatT = -1; sG = flapNow();
    homeVis = Math.min(1, homeVis + dt / 1.2);
    const nw = N - Nw0;
    homeFill += ((nw ? melted / nw : 1) - homeFill) * (1 - Math.exp(-dt * 3.5));
    if (melted >= nw && homeFill > 0.985) homeFill = 1;
    if (homeFill >= 1) {
      if (!landed) {
        landed = true; landT = t;
        const p = homePt(0, -100); ring(p[0], p[1], HF.hs * 20, HF.hs * 200, 1.4, "255,226,170", 2); burst(p[0], p[1], 26, U * 0.5, [0, 1, 2, 3], 7); vib([16, 40, 16]);
      }
      homeLife(dt);
    }
    streaks(dt); heroHome(dt);
    if (landed && t - landT > 2.4 && voy >= 1) enter("home");
  }
  function updHome(dt) { sG = 1; homeLife(dt); heroHome(dt); }
  // as it opens, the water lets go from the heart outwards: everywhere it lets go, a butterfly the colour of water
  const T_LIFT = 3.4;
  onEnter.open = function () {
    lift.x = hero.x; lift.y = hero.y + HCY * sc0; liftR = 0.01; lifting = true; liftT0 = t; sky.alpha = 0.3;
    liftEnd = Math.max(Math.hypot(lift.x, lift.y), Math.hypot(W - lift.x, lift.y), Math.hypot(lift.x, H - lift.y), Math.hypot(W - lift.x, H - lift.y)) + 40;
  };
  function hatch(i, dx, dy) { // a piece of the water takes wing
    const dd = Math.hypot(dx, dy) || 1;
    fst[i] = BORN; fwk[i] = t; fx[i] = fhx[i] * W; fy[i] = fhy[i] * H; fpr[i] = 0; fhd[i] = rnd(-0.6, 0.6);
    fvx[i] = (dx / dd) * U * 0.25 + rnd(-1, 1) * U * 0.1; fvy[i] = (dy / dd) * U * 0.25 - U * rnd(0.05, 0.3);
    if (R() < 0.5) spawn(fx[i], fy[i], rnd(-1, 1) * U * 0.08, rnd(-1, 1) * U * 0.08, rnd(0.5, 1), rnd(3, 6), 3, 2, U * 0.12);
  }
  function liftTick(dt) {
    const q = (t - liftT0) / T_LIFT; liftR = liftEnd * Math.pow(Math.min(q, 1), 1.3);
    const rr = liftR + 16;
    for (let i = 0; i < N; i++) if (fst[i] === UNBORN) {
      const dx = fhx[i] * W - lift.x, dy = fhy[i] * H - lift.y;
      if (q >= 1 || dx * dx + dy * dy < rr * rr) hatch(i, dx, dy);
    }
    if (R() < dt * 40) { const a = rnd(0, TAU); spawn(lift.x + Math.cos(a) * liftR, lift.y + Math.sin(a) * liftR, -Math.cos(a) * U * 0.14, -Math.sin(a) * U * 0.14 - U * 0.05, rnd(0.5, 1), rnd(3, 6), R() < 0.7 ? 3 : 2, 2, U * 0.2); }
    if (q >= 1) { lifting = false; wet = false; }
  }
  function tap(x, y) { // a touch of love: a few small hearts, and the butterflies nearby start
    for (let k = 0; k < 9; k++) { const a = rnd(-Math.PI, 0), v = U * rnd(0.08, 0.3); spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - U * 0.05, rnd(1.1, 2), rnd(9, 17), KH + (k & 1), 1.6, -U * 0.05); }
    burst(x, y, 14, U * 0.5, [0, 1, 2], 7);
    ring(x, y, 4, U * 0.3, 0.7, "255,220,160", 1.4);
    const rr = U * 0.36;
    for (let i = 0; i < N; i++) if (fst[i] === 2) {
      const dx = fx[i] - x, dy = fy[i] - y, d = Math.hypot(dx, dy) || 1;
      if (d < rr) { const f = (1 - d / rr) * U * 1.5; fvx[i] += (dx / d) * f; fvy[i] += (dy / d) * f; fpr[i] = 0; }
    }
    vib(10);
  }
  // the moon calls: a ring of light goes out from it as they set off
  onEnter.voyage = function () { const M = HF.M; moonCall = 1; ring(M.x, M.y, M.r * 1.1, M.r * 4.6, 1.9, "255,243,218", 1.6); };
  // ---------- act five: everything, at home (v4). The eye comes up to the home until it fills the screen, and the
  // front of it goes clear. The whole universe of hearts, which has been their sky, draws in until it hangs inside the
  // home. The one who led them flies in at the door and once round the heart that is planned there; behind it every
  // butterfly comes in and takes its own place, the edge first and then inwards, gold on his side and rose on hers.
  // When the last is in its place the heart beats, and its warmth has run through all the billions.
  const T_B0 = 2.4, T_TRACE = 4.4, T_ZOOM = 6.5, T_UNI = 7.5, T_HB = 2.6; // when the building starts, how long once round takes, how long the eye and the universe take, and the heart's rest between beats
  const HIN = 1.12, HIN_Y = 9, UNI_K = 1.12, SKY_IN = 1.25; // a heart unit in home units, how far the heart's point is above the doorstep, and how much larger the universe hangs than the heart built over it
  const IN = { k: 2, vy: 0, z: 200, ey: 0, sc: 0.35, dusk: 60 }; // set out for the screen when it takes its size: how close the eye comes and about which point, where the universe comes to rest, how small a butterfly is in the home, how far below the doorstep the moon's day ends
  const ease5 = (k) => k * k * k * (k * (k * 6 - 15) + 10); // away from rest and back to rest without a start or a stop that can be felt
  let gEye = null, gHero = null, doneT = 0, tapBeat = 0;
  const orbit = { yaw: 0, pitch: 0 };
  function inOutline(q) { // a place a share q of the way round the heart in the home: from its point up his side, over, and down hers
    const f = q < 0.5 ? q * 2 : (1 - q) * 2, p = outAt(f), k = 1.06;
    return homePt((q < 0.5 ? 1 : -1) * p[0] * k * HIN, -HIN_Y + (HCY + (p[1] - HCY) * k) * HIN);
  }
  onEnter.gather = function () {
    gEye = { x: eye.x, y: eye.y, z: eye.z, a: sky.alpha }; gHero = [(hero.x - HF.x) / HF.hs, (hero.y - HF.y) / HF.hs];
    doneT = 0; built = 0; inBeat = -1; G = 0; sG = 1; beatT = -1; sky.fx = 0; sky.fy = HCY;
    homeUse(1); // the water in the home will be looked at closely: from here on it is painted that sharply
    const p = homePt(0, -24); ring(p[0], p[1], HF.hs * 14, HF.hs * 150, 1.7, "255,226,170", 2); vib(12); // the door's light goes out over the ground: come in
  };
  function heroIn(dt) { // the one who led them: off the roof, in at the door, once round the heart, and then to rest in the middle of it
    const q = S(), going = state === "gather", h = hero;
    h.sc += (flockK * IN.sc * 3.3 - h.sc) * (1 - Math.exp(-dt * 1.3));
    let p, w, trail = false;
    if (going && q < T_B0) { // round in front of the home and in at the door
      const k = easeIO(q / T_B0), u = 1 - k, a = homePt(gHero[0], gHero[1]), b = homePt(-92, -196), c = homePt(-118, -6), d = inOutline(0);
      p = [u * u * u * a[0] + 3 * u * u * k * b[0] + 3 * u * k * k * c[0] + k * k * k * d[0], u * u * u * a[1] + 3 * u * u * k * b[1] + 3 * u * k * k * c[1] + k * k * k * d[1]]; w = 6;
    } else if (going && q < T_B0 + T_TRACE) { p = inOutline((q - T_B0) / T_TRACE); w = 9; trail = true; }
    else { p = homePt(0, -HIN_Y + (HCY + 6) * HIN); w = 3; }
    const ox = h.x, oy = h.y; spring(h, p[0], p[1], w, dt);
    const sp = Math.hypot(h.vx, h.vy), fly = smooth(U * 0.012, U * 0.05, sp);
    h.hd = angTo(h.hd, fly > 0.25 ? Math.atan2(h.vy, h.vx) + Math.PI / 2 : 0, 1 - Math.exp(-dt * (fly > 0.25 ? 7 : 3)));
    h.ph += dt * TAU * lerp(0.3, 4.2, fly);
    let s = lerp(0.84 + 0.16 * Math.cos(h.ph), 0.57 + 0.43 * Math.cos(h.ph), fly);
    if (inBeat > 0 && inBeat < 0.34) s = Math.min(s, 1 - 0.7 * Math.sin((Math.PI * inBeat) / 0.34));
    h.flap = s;
    if (trail) { // light left along the way it goes: the line the others build on
      const n = Math.min(4, Math.ceil(Math.hypot(h.x - ox, h.y - oy) / 2.2));
      for (let k = 0; k < n; k++) spawn(lerp(ox, h.x, k / n) + rnd(-1, 1), lerp(oy, h.y, k / n) + rnd(-1, 1), rnd(-1, 1) * U * 0.006, rnd(-1, 1) * U * 0.006, rnd(1.2, 2.2), rnd(1.8, 3.6), R() < 0.6 ? 0 : R() < 0.6 ? 2 : 1, 0.6, 0);
    }
  }
  function updGather(dt) {
    const q = S(), ez = ease5(clamp(q / T_ZOOM, 0, 1)), eu = ease5(clamp((q - 0.3) / T_UNI, 0, 1));
    homeLife(dt);
    view.s = Math.exp(Math.log(IN.k) * ez); view.x = W / 2; view.y = IN.vy; // the eye comes up to the home
    eye.z = gEye.z * Math.pow(IN.z / gEye.z, eu); eye.x = lerp(gEye.x, 0, eu); eye.y = lerp(gEye.y, IN.ey, eu); // and the billions draw in, to hang inside it
    eye.yaw = Math.sin(t * 0.21) * 0.13 * eu; eye.pitch = Math.sin(t * 0.16) * 0.05 * eu;
    sky.alpha = lerp(gEye.a, SKY_IN, smooth(0.1, 0.8, eu));
    homeIn = smooth(0.2, 3.4, q); planG = easeIO(clamp((q - 0.5) / 1.9, 0, 1)); plan = smooth(0, 0.5, planG) * (1 - smooth(T_B0 + 1.2, T_B0 + T_TRACE + 1.4, q));
    const wq = clamp((q - T_B0) / (T_TRACE + 2.2), 0, 1); // warmth rises through them from the heart's point, as it is built
    sky.sw = 1; sky.front = 96 * Math.pow(wq, 1.3) + 300 * smooth(0.85, 1, wq); sky.crest = smooth(0, 0.1, wq) * (1 - smooth(0.7, 1, wq)); sky.warm = smooth(0.1, 0.95, wq);
    count = Math.exp(Math.log(BIL) * Math.pow(clamp((q - 0.6) / 5.4, 0, 1), 1.25)); countA = smooth(0.9, 1.9, q) * (1 - smooth(T_B0 + T_TRACE - 0.4, T_B0 + T_TRACE + 0.8, q)); // every heart there is, in view again
    heroIn(dt);
    inGlow += (built / Math.max(1, Nf) - inGlow) * (1 - Math.exp(-dt * 3));
    if (!doneT && (built >= Nf * 0.985 || q > T_B0 + T_TRACE + 4.5)) { // every one is in its place: the heart beats
      doneT = inBeat0 = t;
      const c = homePt(0, -HIN_Y + HCY * HIN); ring(c[0], c[1], HF.hs * 12, HF.hs * 120, 1.3, "255,226,170", 2); burst(c[0], c[1], 30, U * 0.26, [0, 0, 1, 2], 4); vib([16, 40, 16]);
    }
    if (doneT) { inBeat = t - inBeat0; sky.beat = inBeat < 1 ? 0.55 * Math.min(1.6, pulse(inBeat)) : 0; }
    if (doneT && t - doneT > 1.3) enter("all");
  }
  onEnter.all = function () { countA = 0; orbit.yaw = orbit.pitch = 0; sky.front = 1e4; sky.crest = 0; sigEl.classList.add("on"); againBtn.classList.add("on"); };
  function updAll(dt) {
    homeLife(dt); heroIn(dt);
    view.s = IN.k; view.x = W / 2; view.y = IN.vy; homeIn = 1; plan = 0; planG = 1;
    eye.x = 0; eye.y = IN.ey; eye.z = IN.z;
    if (ptr.down) { orbit.yaw = clamp(orbit.yaw + (ptr.vx * dt) / W * 1.6, -0.5, 0.5); orbit.pitch = clamp(orbit.pitch + (ptr.vy * dt) / H * 1.2, -0.35, 0.35); } // a finger turns the little universe a little, and parts the butterflies
    else { const k = 1 - Math.exp(-dt * 0.5); orbit.yaw -= orbit.yaw * k; orbit.pitch -= orbit.pitch * k; }
    eye.yaw = orbit.yaw + Math.sin(t * 0.21) * 0.13; eye.pitch = orbit.pitch + Math.sin(t * 0.16) * 0.05;
    sky.warm = 1; sky.sw = 1; sky.alpha = SKY_IN; tapBeat *= Math.exp(-dt * 3.2);
    const c = (t - inBeat0) % T_HB; inBeat = c < 1.45 ? c : -1; // it beats, and rests, and beats
    sky.beat = (inBeat > 0 && inBeat < 1 ? 0.55 * Math.min(1.6, pulse(inBeat)) : 0) + tapBeat;
    inGlow += (1 - inGlow) * (1 - Math.exp(-dt * 2));
  }
  function tapAll(x, y) { // a touch: the heart beats at once, and the butterflies under the finger start up and come back to their places
    const X = scnX(x), Y = scnY(y), vk = 1 / view.s, rr = U * 0.2 * vk;
    tapBeat = 1; inBeat0 = t;
    for (let k = 0; k < 9; k++) { const a = rnd(-Math.PI, 0), v = U * rnd(0.08, 0.3) * vk; spawn(X, Y, Math.cos(a) * v, Math.sin(a) * v - U * 0.05 * vk, rnd(1.1, 2), rnd(9, 17) * vk, KH + (k & 1), 1.6, -U * 0.05 * vk); }
    ring(X, Y, 4 * vk, U * 0.3 * vk, 0.7, "255,220,160", 1.4);
    for (let i = 0; i < Nw0; i++) if (fst[i] === 2) { const dx = fx[i] - X, dy = fy[i] - Y, d = Math.hypot(dx, dy) || 1; if (d < rr) { const f = (1 - d / rr) * U * 1.2 * vk; fvx[i] += (dx / d) * f; fvy[i] += (dy / d) * f; fpr[i] = 0; } }
    vib([12, 90, 8]);
  }


  // ---------- every butterfly in the flock. This is v7's, with the last scene added: when everything comes into the
  // home, each one flies in and takes its own place in the heart they build there.
  const scnX = (px) => view.x + (px - view.x) / view.s, scnY = (py) => view.y + (py - view.y) / view.s; // where a place on the screen is in the scene, once the eye has come close to it
  function updFlock(dt) {
    const voyOn = state === "voyage", inOn = state === "gather" || state === "all", landOn = state === "land" || state === "home" || inOn;
    const formOn = state === "form" || state === "heart" || voyOn || state === "land", free = state === "swarm" || state === "form" || state === "heart" || state === "home";
    const F = formOn ? formation() : null, q = S(), vk = 1 / view.s, PX = scnX(ptr.x), PY = scnY(ptr.y);
    const gather = free && ptr.down && ptr.still > 0.45, stir = (free || state === "all") && ptr.down && !gather, rr = U * 0.27 * (inOn ? vk * 0.8 : 1);
    const kh = 1 - Math.exp(-dt * 8), kp = 1 - Math.exp(-dt * 5);
    const ry = Math.min(1.9, H / W);
    for (let i = 0; i < N; i++) {
      const st = fst[i];
      if (st === 0) { if (allWake) wake(i, true); continue; }
      if (st === GONE || st === UNBORN) continue;
      if (st === FOLD) { // its wings close, and it is a small heart asleep where it settled
        const hx = fhx[i] * W, hy = fhy[i] * H;
        fx[i] += (hx - fx[i]) * kh; fy[i] += (hy - fy[i]) * kh; fhd[i] = angTo(fhd[i], 0, kh);
        if (t - fwk[i] > FOLD_T) { fst[i] = 0; fx[i] = hx; fy[i] = hy; fhd[i] = 0; }
        continue;
      }
      if (st === 1) { // waking: the little heart opens where it is
        const w = (t - fwk[i]) / WAKE;
        if (w < 1) { fy[i] -= dt * U * 0.035 * w; continue; }
        fst[i] = 2; fvx[i] = rnd(-1, 1) * U * 0.15; fvy[i] = -U * rnd(0.05, 0.2); fhd[i] = 0; fpr[i] = 0;
      }
      let tx, ty, w, z, hdT = 0, perch = false, calm = false, nr = 36, inside = false;
      const rel = landOn && (state !== "land" || q > frl[i]); // let go, to its own place on the moon
      if (st === BORN) { // newly out of the water: a short flight, then back to where it rose
        const age = t - fwk[i], hx = fhx[i] * W, hy = fhy[i] * H;
        if (age < fbl[i]) {
          const a = foa[i] + t * fow[i] * 2.2, r = U * (0.03 + forr[i] * 0.2);
          tx = hx + Math.cos(a) * r; ty = hy + Math.sin(a) * r * 0.8 - U * 0.06 * Math.sin((Math.PI * age) / fbl[i]); w = 3.2; z = 0.6;
        } else {
          if (fpr[i] > 0.75 || age > fbl[i] + 2.4) { fst[i] = FOLD; fwk[i] = t; continue; }
          tx = hx; ty = hy; w = 5; z = 1; perch = true;
        }
      } else if (gather) { // stay still and they come to you
        const a = foa[i] + t * fow[i] * 1.6, r = forr[i] * U * 0.62;
        tx = PX + Math.cos(a) * r; ty = PY - U * 0.04 + Math.sin(a) * r; w = 4.4; z = 0.6;
      } else if (inOn && i < Nw0 && (fgo[i] || state === "all" || q > T_B0 + fbd[i] - 1)) { // into the home
        if (!fgo[i]) { fgo[i] = 1; fpr[i] = 0; }
        fin[i] = Math.min(1, fin[i] + dt / 1.2); inside = true; z = 1;
        if (i < Nf) { // to its own place in the heart: gold on his side, rose on hers
          let u = fr0[i] * Math.sin(fa0[i]), v = -fr0[i] * Math.cos(fa0[i]);
          const b = inBeat - fr0[i] / 260;
          if (b > 0 && b < 1) { const k = 1 + 0.05 * pulse(b); u *= k; v = HCY + (v - HCY) * k; }
          const yu = -HIN_Y + v * HIN;
          tx = HF.x + (u * HIN + HF.c * yu) * HF.hs; ty = HF.y + yu * HF.d * HF.hs; w = 4.6; perch = true; hdT = ftl[i] * 0.7; nr = 9;
        } else { // a few never settle: they keep to the space under the roof, or to a corner by the door
          const rm = i % 3, cx = rm ? (rm === 1 ? -40 : 40) : 0, cy = rm ? -15 : -117;
          const xu = cx + 13 * Math.sin(t * 0.45 * fn1[i] + fn2[i]), yu = cy + 7 * Math.cos(t * 0.38 * fn1[i] + foa[i]);
          tx = HF.x + (xu + HF.c * yu) * HF.hs; ty = HF.y + yu * HF.d * HF.hs; w = 3; z = 0.8;
        }
      } else if (rel) {
        const pk = fpk[i]; perch = true; z = 1; hdT = ftl[i];
        if (pk === 2 || pk === 3) { // onto the roof, or into the home
          tx = HF.x + (fpx[i] + HF.c * fpy[i]) * HF.hs; ty = HF.y + fpy[i] * HF.d * HF.hs; w = pk === 3 ? 3.6 : 3;
        } else if (pk === 1) { // down onto the moon
          const X = W / 2 + (fpx[i] * W) / 2, g = Math.min(ground(X), H);
          tx = X; ty = g + fpy[i] * (H - g); w = 2.6;
        } else { // afloat, where falling is slow: along the heart that frames the home, or anywhere in the sky
          const dr = U * (pk === 4 ? 0.009 : 0.022);
          if (pk === 4) { tx = HF.x + fpx[i] * HF.hs; ty = HF.y + fpy[i] * HF.hs; }
          else { tx = W / 2 + (fpx[i] * W) / 2; ty = lerp(H * 0.04, Math.min(ground(tx), H) - U * 0.07, fpy[i]); }
          tx += Math.sin(t * 0.3 * fn1[i] + fn2[i]) * dr; ty += Math.cos(t * 0.26 * fn1[i] + foa[i]) * dr; w = 1.7; hdT = ftl[i] * 0.6; calm = true; nr = 144;
        }
      } else if (formOn && i < Nf && (state !== "form" || q > fdl[i])) {
        const r = lerp(fr0[i], fr1[i], F.e), a = lerp(fa0[i], fa1[i], F.e);
        let u = r * Math.sin(a) * sG, v = -r * Math.cos(a);
        if (beatT >= 0) { const k = 1 + 0.05 * pulse((beatT - fr0[i] / 260) / T_BEAT); u *= k; v = HCY + (v - HCY) * k; }
        if (F.rot) { const cr = Math.cos(F.rot), sr = Math.sin(F.rot), u0 = u; u = u0 * cr - v * sr; v = u0 * sr + v * cr; }
        tx = F.x + u * F.sc; ty = F.y + v * F.sc; w = 6.5; z = 1; hdT = ftl[i] + (fa1[i] - fa0[i]) * F.e + (F.rot || 0); perch = true;
      } else if (voyOn || state === "land") { // the rest fly with the great butterfly
        const a = foa[i] + t * fow[i] * 0.9, r = (0.16 + forr[i]) * U * 0.8 * F.vs;
        tx = F.x + Math.cos(a) * r * 1.15; ty = F.y - F.sc * 30 + Math.sin(a) * r * 0.8; w = 3; z = 0.6;
      } else if (formOn) { // a few never settle
        tx = W * (0.5 + 0.47 * Math.sin(t * 0.21 * fn1[i] + fn2[i])); ty = H * (0.5 + 0.45 * Math.sin(t * 0.17 * fn1[i] + foa[i])); w = 1.5; z = 0.7;
      } else { // around the one that woke them
        const a = foa[i] + t * fow[i], r = forr[i] * U;
        tx = hero.x + Math.cos(a) * r; ty = hero.y + Math.sin(a) * r * ry; w = 2.7; z = 0.55;
      }
      const dx = tx - fx[i], dy = ty - fy[i], pr = fpr[i], loose = 1 - pr;
      if (rel && fpk[i] === 3 && (dx * dx + dy * dy < 81 || state !== "land" || q > frl[i] + 3.4)) { melt(i); continue; }
      let ax = w * w * dx - 2 * w * z * fvx[i], ay = w * w * dy - 2 * w * z * fvy[i];
      const flut = U * 1.4 * loose * (perch ? clamp(Math.hypot(dx, dy) / (U * 0.14), calm ? 0.04 : 0.12, 1) : 1) * (inside ? vk * (perch ? 0.8 : 0.1) : 1);
      ax += Math.sin(t * fn1[i] * 2.3 + fn2[i]) * flut; ay += Math.cos(t * fn1[i] * 1.9 + foa[i]) * flut;
      if (stir) { // move through them and they part, and are carried along
        const px = fx[i] - PX, py = fy[i] - PY, dd = Math.hypot(px, py) || 1;
        if (dd < rr) { let f = 1 - dd / rr; f *= f; ax += ((px / dd) * f * U * 15 + ptr.vx * f * 7) * vk; ay += ((py / dd) * f * U * 15 + ptr.vy * f * 7) * vk; }
      }
      fvx[i] += ax * dt; fvy[i] += ay * dt; fx[i] += fvx[i] * dt; fy[i] += fvy[i] * dt;
      const sp = Math.hypot(fvx[i], fvy[i]), near = perch && dx * dx + dy * dy < nr && sp < (inside ? 30 : 46);
      fpr[i] = pr + ((near ? 1 : 0) - pr) * kp;
      if (fgo[i] === 1 && i < Nf && fpr[i] > 0.6) { // in its place: a small light, as when a stone is set
        fgo[i] = 2; built++;
        if (state === "gather") {
          if (built % 3 === 0) spawn(fx[i], fy[i], rnd(-1, 1) * U * 0.012, -U * rnd(0.004, 0.02), rnd(0.5, 1), rnd(1.6, 3), fcol[i] < 3 ? 0 : 1, 0.8, 0);
          if ((built & 15) === 0) vib(4);
        }
      }
      if (near || sp < 10) fhd[i] = angTo(fhd[i], hdT, kh * 0.5); else fhd[i] = angTo(fhd[i], Math.atan2(fvy[i], fvx[i]) + Math.PI / 2, kh);
      // wings: quick in flight, slow breathing at rest (slower and wider afloat), and one beat as the heart's pulse passes
      fph[i] += dt * TAU * lerp(4.2 + fn1[i], calm ? 0.42 + fn1[i] * 0.1 : 0.3 + fn1[i] * 0.16, fpr[i]);
      let s = 1 - lerp(0.8, calm ? 0.58 : 0.24, fpr[i]) * (0.5 - 0.5 * Math.cos(fph[i]));
      if (inside) { if (perch && fpr[i] > 0.5) { const b = inBeat - fr0[i] / 260; if (b > 0 && b < 0.32) s = Math.min(s, 1 - 0.66 * Math.sin((Math.PI * b) / 0.32)); } }
      else if (perch && !rel && st === 2 && fpr[i] > 0.5) {
        if (beatT >= 0) { const b = (beatT - fr0[i] / 260) % T_BEAT; if (b > 0 && b < 0.32) s = Math.min(s, 1 - 0.66 * Math.sin((Math.PI * b) / 0.32)); }
        else if (G > 0.5) s = lerp(s, Math.min(s, 0.45 + 0.55 * sG), smooth(0.5, 1, G));
      }
      ffl[i] = s < FLMIN ? FLMIN : s > 1 ? 1 : s;
    }
  }
  function sleepA(i) { // a sleeping heart: faint, brighter near the butterfly's light
    let a = (0.09 + 0.11 * (0.5 + 0.5 * Math.sin(t * fn1[i] * 0.8 + fn2[i]))) * (0.6 + 0.7 * hero.born);
    if (hero.born > 0) { const hr = U * 0.5, dd = Math.hypot(fx[i] - hero.x, fy[i] - hero.y); if (dd < hr) a += 0.5 * hero.born * Math.pow(1 - dd / hr, 2); }
    return Math.min(1, a);
  }
  function updParticles(dt) {
    for (let i = 0; i < PM; i++) {
      if (pL[i] <= 0) continue;
      pA[i] += dt; if (pA[i] >= pL[i]) { pL[i] = 0; continue; }
      const k = Math.exp(-pD[i] * dt); pVX[i] *= k; pVY[i] = pVY[i] * k + pG[i] * dt; pX[i] += pVX[i] * dt; pY[i] += pVY[i] * dt;
    }
  }

  // ---------- the home: v7's, drawn so that the eye can come right up to it. Close to, its front goes clear (door and
  // windows fade), the water in it thins, and the small heart under its roof comes down and grows into the plan of
  // the heart that will be built inside: a dotted line, as every heart in these pages first was.
  // The water in the home changes slowly. So it is painted into a picture of its own, thirty times a second at most,
  // and each frame only lays that picture down. The picture is as sharp as the home is drawn: at the home's size when
  // they land, and from the moment the eye starts towards it, at the size it will have close to.
  let homeCv = null, homeCx = null, homeCS = 1, homeAt = -1;
  function homeBody() {
    const hc = homeCx, CS = homeCS, w = homeCv.width, h = homeCv.height, inn = homeIn, thin = lerp(1, 0.26, inn), lwk = Math.pow(view.s, -0.5);
    homeAt = t;
    hc.setTransform(1, 0, 0, 1, 0, 0); hc.globalCompositeOperation = "source-over"; hc.globalAlpha = 1; hc.clearRect(0, 0, w, h);
    hc.setTransform(CS, 0, 0, CS, 92 * CS, 168 * CS);
    hc.save(); hc.clip(HOME);
    hc.fillStyle = "rgba(5,38,56," + lerp(0.42, 0.1, inn).toFixed(3) + ")"; hc.fillRect(-84, -160, 168, 168);
    hc.globalCompositeOperation = "lighter";
    let g = hc.createLinearGradient(0, -152, 0, 0); g.addColorStop(0, "rgba(176,240,251," + (0.3 * thin).toFixed(3) + ")"); g.addColorStop(0.5, "rgba(104,208,234," + (0.2 * thin).toFixed(3) + ")"); g.addColorStop(1, "rgba(64,180,224," + (0.34 * thin).toFixed(3) + ")");
    hc.fillStyle = g; hc.fillRect(-84, -160, 168, 168);
    for (let k = 0; k < 2; k++) { // the two nets of light, slid across in whole pixels
      const o = hcau[k], v = homeSize() * DPR * (k ? 0.8 : 0.55), ox = Math.round(mod((k ? -6 : 9) * t * v, o.T)), oy = Math.round(mod((k ? 6 : 4) * t * v, o.T));
      hc.setTransform(1, 0, 0, 1, ox, oy); hc.globalAlpha = (k ? 0.4 : 0.55) * lerp(1, 0.42, inn); hc.fillStyle = o.p;
      hc.fillRect(-ox, -oy, w, h);
    }
    hc.setTransform(CS, 0, 0, CS, 92 * CS, 168 * CS); hc.globalAlpha = 1;
    g = hc.createLinearGradient(-60, 0, -34, 0); g.addColorStop(0, "rgba(255,255,255," + (0.28 * thin).toFixed(3) + ")"); g.addColorStop(1, "rgba(255,255,255,0)"); // a sheen, as on anything wet
    hc.fillStyle = g; hc.fillRect(-60, -73, 26, 70);
    hc.lineCap = "round"; hc.strokeStyle = "rgba(255,255,255," + (0.3 * lerp(1, 0.7, inn)).toFixed(3) + ")"; hc.lineWidth = 3.2 * lwk; hc.beginPath(); hc.moveTo(-57, -84); hc.lineTo(-10, -130); hc.stroke();
    hc.restore();
  }
  let homeC = null; // two such pictures, both made when the screen takes its size: [0] at the home's size when they land, [1] at its size close to
  function homeSetup() {
    homeC = [1, IN.k].map(function (zoom) {
      const cs = homeSize() * DPR * zoom, cv = document.createElement("canvas"), cx = cv.getContext("2d");
      cv.width = Math.ceil(184 * cs); cv.height = Math.ceil(180 * cs);
      return { cv: cv, cx: cx, cs: cs, nets: [0.55, 0.8].map(function (f) { // the two nets of light, at their size
        const T = Math.max(8, Math.round(CAU_N * f * homeSize() * DPR)), c = document.createElement("canvas"); c.width = c.height = T; c.getContext("2d").drawImage(CAU, 0, 0, T, T);
        return { T: T, p: cx.createPattern(c, "repeat") };
      }) };
    });
    homeUse(at(state) >= at("gather") ? 1 : 0);
  }
  function homeUse(k) { const o = homeC[k]; homeCv = o.cv; homeCx = o.cx; homeCS = o.cs; hcau = o.nets; homeAt = -1; } // which of the two is painted and laid down
  function drawHome() {
    if (homeVis <= 0.01) return;
    const hs = HF.hs, fill = homeFill, glow = homeGlow * (0.88 + 0.12 * Math.min(1, pulse(t * 0.8)));
    const inn = homeIn, face = 1 - smooth(0, 0.55, inn), lwk = Math.pow(view.s, -0.5);
    ctx.save(); ctx.translate(HF.x, HF.y); ctx.transform(1, 0, HF.c, HF.d, 0, 0); ctx.scale(hs, hs);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (fill < 1) { // a dotted outline waits for the water, as the first heart once waited to be drawn
      ctx.setLineDash([0.1, 5.5]); ctx.strokeStyle = "rgba(204,244,253," + (0.8 * homeVis * (1 - 0.7 * fill)).toFixed(3) + ")"; ctx.lineWidth = 1.7; ctx.stroke(HOME); ctx.setLineDash([]);
    }
    if (fill > 0.003) {
      const lv = lerp(3, -158, fill), wave = (x) => lv + 1.6 * Math.sin(x * 0.16 + t * 3.1) + 1.1 * Math.sin(x * 0.07 - t * 2.2);
      ctx.save();
      if (fill < 1) { ctx.beginPath(); ctx.moveTo(-92, 10); for (let x = -92; x <= 92; x += 6) ctx.lineTo(x, wave(x)); ctx.lineTo(92, 10); ctx.closePath(); ctx.clip(); } // it fills from the ground up
      if (t - homeAt > 0.031 || t < homeAt) homeBody();
      ctx.drawImage(homeCv, -92, -168, homeCv.width / homeCS, homeCv.height / homeCS);
      ctx.save(); ctx.clip(HOME); ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(235,250,255,.62)"; ctx.lineWidth = 0.7 * lwk;
      for (const b of hbub) { ctx.beginPath(); ctx.arc(b.x + Math.sin(t * 1.3 + b.ph) * 3, -mod(t * b.v + b.o, 150), b.r * lwk, 0, TAU); ctx.stroke(); }
      ctx.globalCompositeOperation = "source-over";
      if (fill < 1) { ctx.strokeStyle = "rgba(250,254,255,.9)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-92, wave(-92)); for (let x = -86; x <= 92; x += 6) ctx.lineTo(x, wave(x)); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = "rgba(150,228,250,.34)"; ctx.lineWidth = 5 * lwk; ctx.stroke(HOME); // a soft glow and a crisp bright edge
      ctx.strokeStyle = "rgba(250,254,255,.92)"; ctx.lineWidth = 1.3 * lwk; ctx.stroke(HOME);
      ctx.restore();
    }
    const fa = smooth(0.55, 1, fill), fd = fa * face;
    if (fd > 0.01) { // a door and two windows; the light inside is theirs
      if (glow > 0.01) {
        const ga = (0.94 * glow * face).toFixed(3);
        const g = ctx.createLinearGradient(0, -52, 0, 0); g.addColorStop(0, "rgba(255,232,158," + ga + ")"); g.addColorStop(1, "rgba(255,186,104," + ga + ")");
        ctx.fillStyle = g; ctx.fill(DOOR); ctx.fill(WINL); ctx.fill(WINR);
      }
      ctx.strokeStyle = "rgba(244,253,255," + (0.72 * fd).toFixed(3) + ")"; ctx.lineWidth = 1.1 * lwk;
      ctx.stroke(DOOR); ctx.stroke(WINL); ctx.stroke(WINR);
      ctx.beginPath(); ctx.moveTo(-38, -52); ctx.lineTo(-38, -30); ctx.moveTo(-47, -41); ctx.lineTo(-29, -41); ctx.moveTo(38, -52); ctx.lineTo(38, -30); ctx.moveTo(29, -41); ctx.lineTo(47, -41); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255," + (0.8 * fd).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(7.5, -17, 1.2, 0, TAU); ctx.fill();
    }
    const ea = fa * (1 - smooth(0, 0.55, planG)); // the heart under the roof, and what it becomes
    if (ea > 0.01 || plan > 0.01) {
      const es = lerp(0.36, HIN, planG), ey = lerp(-88, -HIN_Y, planG), px = 1 / (es * hs * view.s);
      ctx.save(); ctx.translate(0, ey); ctx.scale(es, es);
      if (ea > 0.01) {
        if (glow > 0.01) {
          const ga = (0.94 * glow * ea).toFixed(3), g = ctx.createLinearGradient(-44, 0, 44, 0);
          g.addColorStop(0, "rgba(255,226,140," + ga + ")"); g.addColorStop(0.5, "rgba(246,196,92," + ga + ")"); g.addColorStop(0.5, "rgba(244,84,120," + ga + ")"); g.addColorStop(1, "rgba(255,138,164," + ga + ")");
          ctx.fillStyle = g; ctx.fill(HEART);
        }
        ctx.strokeStyle = "rgba(244,253,255," + (0.72 * ea).toFixed(3) + ")"; ctx.lineWidth = (1.1 * lwk) / es; ctx.stroke(HEART);
      }
      if (plan > 0.01) { ctx.setLineDash([0.1 * px, 8.5 * px]); ctx.strokeStyle = "rgba(255,240,208," + (0.9 * plan).toFixed(3) + ")"; ctx.lineWidth = 2.3 * px; ctx.stroke(HEART); ctx.setLineDash([]); }
      ctx.restore();
    }
    ctx.restore();
  }


  // ---------- drawing. First everything that is a picture is written down as an instance, in the order it will be
  // drawn; then the frame is a handful of passes on the graphics chip.
  const ORDER = ["far", "fly", "meet", "spring", "mend", "bloom", "ink", "set", "name", "warm", "open", "lead", "wave", "swarm", "form", "heart", "voyage", "land", "home", "gather", "all"];
  const at = (s) => ORDER.indexOf(s);
  const BT = { glow: [0, 0], sleep: [0, 0], haze: [0, 0], flock: [0, 0], hero: [0, 0], hearts: [0, 0], dots: [0, 0] };
  const heroDrawn = () => at(state) >= at("set");
  const heroByHand = () => heroDrawn() && (at(state) <= at("open") || (state === "lead" && hero.sc > flockK * 4.6 * 1.15)); // while it is still changing, it is drawn by hand
  function putFlock(i, frame, row, k, a, hd, sx) { put(fx[i], fy[i], 200 * k, 150 * k, hd, sx, a, AT.ay, UVB[row][frame]); }
  function instances() {
    const si = at(state), sceneOn = si >= at("open") && sceneA > 0.005, landOn = si >= at("land"), inOn = si >= at("gather"), q = S();
    ic = 0;
    // behind everything: the universe's own glow while it is seen whole
    BT.glow[0] = ic;
    const neb = smooth(46, 130, eye.z);
    if (neb > 0.01 && (si <= at("fly") || inOn)) {
      const p = proj(0, 0, 0), k = 1 / view.s, w = 88 * p[3] * 2.35 * Math.cos(eye.yaw) * k, h = 88 * p[3] * 2.35 * Math.cos(eye.pitch) * k, px = view.x + (p[0] - view.x) * k, py = view.y + (p[1] - view.y) * k;
      if (sky.warm < 0.99) put(px, py, w, h, 0, 1, 0.3 * neb * (1 - sky.warm), 0, UVM.neb0);
      if (sky.warm > 0.01) put(px, py, w, h, 0, 1, (0.26 + 0.14 * sky.beat) * smooth(96, 150, eye.z) * sky.warm, 0, UVM.neb1);
    }
    BT.glow[1] = ic - BT.glow[0]; BT.sleep[0] = ic;
    if (sceneOn) for (let i = 0; i < N; i++) if (fst[i] === 0) putFlock(i, 0, fwc[i], flockK * fsz[i] * 0.92, Math.min(1, sleepA(i) * 1.5) * sceneA, 0, 1);
    BT.sleep[1] = ic - BT.sleep[0]; BT.haze[0] = ic;
    // light: round the two hearts, round the one, round the great heart, and the home seen from far away
    if (si <= at("bloom")) {
      const gm = Math.max(26, 88 * hM.sc * 2.5), gs = Math.max(18, 88 * hS.sc * 2.3), near = smooth(8, 26, 88 * hM.sc);
      put(hM.x, hM.y, gm, gm, 0, 1, (0.5 + 0.3 * (1 - near) + hM.beat * 3) * (si < at("bloom") ? 1 : hM.a), 0, UVM.hazeG);
      if (si <= at("fly")) put(hM.x, hM.y, 9 + 5 * Math.sin(t * 3), 9 + 5 * Math.sin(t * 3), 0, 1, 1 - near, 0, UVM.dot0); // from far off he is one bright point
      put(hS.x, hS.y, gs, gs, 0, 1, (0.1 + 0.4 * mendP + hS.beat * 3) * near * (si < at("bloom") ? 1 : hS.a), 0, UVM.hazeR);
    }
    if (heroDrawn()) {
      const h = hero, cy = h.y + h.lift + HCY * h.sc * (1 - h.open), gr = h.sc * lerp(104, 150, h.open) * (1 + h.beat * 3);
      put(h.x, cy, gr * 2.1, gr * 2, 0, 1, 0.5 * h.glow * heroA * sceneA, 0, UVM.duo);
      if (h.born > 0) put(h.x, h.y, U * 0.84, U * 0.84, 0, 1, 0.24 * h.born * sceneA, 0, UVM.hazeW);
    }
    if (formed && halo > 0.005 && sceneOn) {
      const F = formation(), r = F.sc * lerp(64, 90, F.e) * (1 + (beatT >= 0 ? 0.06 * pulse(beatT / T_BEAT) : 0));
      put(F.x, F.y + HCY * F.sc * (1 - F.e), r * 2.5, r * 2, 0, 1, 0.3 * halo * sceneA, 0, UVM.pair);
    }
    if (landOn && homeVis > 0.01) { // the home's light on the ground (the water's cool glow, the warm doorway) and, until its front goes clear, in its window
      const hs = HF.hs, glow = homeGlow * (0.88 + 0.12 * Math.min(1, pulse(t * 0.8))), face = 1 - smooth(0, 0.55, homeIn);
      if (homeFill > 0.01) put(HF.x, HF.y + 2 * hs, 260 * hs, 56 * hs, 0, 1, 0.6 * homeFill, 0, UVM.hazeA);
      if (glow > 0.01) {
        put(HF.x, HF.y + 15 * hs, 104 * hs, 54 * hs, 0, 1, 0.7 * glow, 0, UVM.hazeW);
        if (face > 0.01) { const p = homePt(0, -100); put(p[0], p[1], 140 * hs, 140 * hs, 0, 1, 0.34 * glow * face, 0, UVM.hazeG); }
      }
    }
    if (inOn && inGlow > 0.005) { // the heart in the home: its own light, gold on his side and rose on hers
      const c = homePt(0, -HIN_Y + HCY * HIN), b = inBeat > 0 && inBeat < 1 ? pulse(inBeat) : 0, r = HIN * HF.hs * 62 * (1 + 0.05 * b);
      put(c[0], c[1], r * 2.5, r * 2, 0, 1, (0.3 + 0.1 * b) * inGlow, 0, UVM.pair);
    }
    BT.haze[1] = ic - BT.haze[0]; BT.flock[0] = ic;
    if (sceneOn) {
      const shrink = state === "heart" || state === "voyage" || state === "land" ? formation().shrink : 1;
      for (let i = 0; i < N; i++) {
        const st = fst[i];
        if (st === 1) { // waking: the water in it warms to its own colour as it opens
          const w = clamp((t - fwk[i]) / WAKE, 0, 1), fr = Math.round(easeIO(w) * (AT.frames - 1)), k = flockK * fsz[i] * lerp(0.92, 1, w), a = lerp(0.45, 1, w);
          if (fcol[i] !== fwc[i] && w < 0.98) { putFlock(i, fr, fwc[i], k, a * (1 - w), 0, 1); putFlock(i, fr, fcol[i], k, a * Math.min(1, w * 1.6), 0, 1); } else putFlock(i, fr, fcol[i], k, a, 0, 1);
        } else if (st === BORN) { const g = clamp((t - fwk[i]) / 0.4, 0, 1); putFlock(i, AT.frames - 1, fwc[i], flockK * fsz[i] * lerp(0.35, 1, easeOut(g)), g, fhd[i], ffl[i]); } // out of the water, the colour of water
        else if (st === FOLD) { const w = clamp((t - fwk[i]) / FOLD_T, 0, 1); putFlock(i, Math.round((1 - easeIO(w)) * (AT.frames - 1)), fwc[i], flockK * fsz[i] * lerp(1, 0.92, w), lerp(1, sleepA(i), w), fhd[i], lerp(ffl[i], 1, Math.min(1, w * 4))); }
        else if (st === 2) {
          const sh = i < Nf ? lerp(1, shrink, fpr[i]) : 1;
          let k = flockK * fsz[i], a = sceneA;
          if (landOn) { // on the moon the far ones are small and soft; in the home each is as small as its place in the heart
            const b = state === "land" ? smooth(0, 2.4, q - frl[i]) : 1, e = inOn ? smooth(0, 1, fin[i]) : 0;
            k *= lerp(lerp(sh, fds[i], b), IN.sc, e); if (fpk[i] === 0) a *= lerp(lerp(1, 0.42 + 0.5 * fds[i], b), 1, e);
          }
          else k *= sh;
          putFlock(i, AT.frames - 1, fcol[i], k, a, fhd[i], ffl[i]);
        }
      }
    }
    BT.flock[1] = ic - BT.flock[0]; BT.hero[0] = ic;
    if (heroDrawn() && !heroByHand() && sceneA > 0.005) {
      const h = hero;
      put(h.x, h.y + h.lift, 200 * h.sc, 140 * h.sc, h.hd, h.flap, sceneA, HT.ay, UVH[0]); put(h.x, h.y + h.lift, 60 * h.sc, 140 * h.sc, h.hd, 1, sceneA, HT.ay, UVH[1]);
    }
    BT.hero[1] = ic - BT.hero[0]; BT.hearts[0] = ic;
    for (let i = 0; i < PM; i++) { // small hearts, and bubbles
      if (pL[i] <= 0 || pK[i] < KH || pK[i] === 8) continue;
      const pq = pA[i] / pL[i];
      if (pK[i] === 7) { put(pX[i] + Math.sin(pA[i] * 1.3 + i) * 5, pY[i], pS[i] * 2.4, pS[i] * 2.4, 0, 1, 0.7 * smooth(0, 0.1, pq) * (1 - smooth(0.8, 1, pq)), 0, UVM.bub); continue; }
      const s = pS[i] * (0.6 + 0.4 * smooth(0, 0.25, pq)) * 1.25;
      put(pX[i] + Math.sin(pA[i] * 2.2 + i) * 5, pY[i], s, s, 0, 1, 0.85 * smooth(0, 0.15, pq) * (1 - smooth(0.6, 1, pq)), 0, UVM["heart" + (pK[i] - KH)]);
    }
    BT.hearts[1] = ic - BT.hearts[0]; BT.dots[0] = ic;
    for (let i = 0; i < PM; i++) { // motes of light
      if (pL[i] <= 0 || (pK[i] >= KH && pK[i] !== 8)) continue;
      if (pK[i] === 8) { // a line of light: as long as it is fast, lying along the way it is going
        const v = Math.hypot(pVX[i], pVY[i]);
        put(pX[i], pY[i], pS[i] * 3.2, clamp(v * 0.11, 12, 150), Math.atan2(pVY[i], pVX[i]) + Math.PI / 2, 1, 0.8 * Math.sin((Math.PI * pA[i]) / pL[i]), 0, UVM["dot" + (2 + (i & 1))]);
        continue;
      }
      const s = pS[i] * 2.6;
      put(pX[i], pY[i], s, s, 0, 1, Math.pow(1 - pA[i] / pL[i], 1.4) * (0.65 + 0.35 * Math.sin(pA[i] * 23 + i)), 0, UVM["dot" + pK[i]]);
    }
    for (const g of rings) { // rings of light
      const rq = (t - g.t0) / g.dur; if (rq >= 1) continue;
      const rr = lerp(g.r0, g.r1, easeOut(rq)) * 2.37;
      put(g.x, g.y, rr, rr, 0, 1, Math.pow(1 - rq, 1.6) * 0.9, 0, +g.rgb.split(",")[2] >= 230 ? UVM.ring1 : UVM.ring0);
    }
    BT.dots[1] = ic - BT.dots[0];
  }
  function moonLook() {
    const M = HF.M, e = M.e, m = moonNow, k = view.s, tq = 1 - Math.pow(1 - e, 1.7);
    m.x = view.x + (M.x - view.x) * k; m.y = view.y + (M.y - view.y) * k; m.r = M.r * k;
    m.turn = MOON_TURN * tq; m.tip = -0.2 * (1 - tq); // the side everybody knows turns away, and the far side comes round
    // In the sky it is lit from in front and a little to the left. On the ground the light is overhead and behind:
    // just far enough behind that the foot of the screen is the edge of its night, whatever shape the screen is.
    const dm = clamp((0.38 * H) / Math.max(U * 0.8, W * 0.62), 0.2, 1), lz1 = (0.06 - 0.9 * (1 - dm)) / Math.sqrt(2 * dm - dm * dm), q = smooth(0.12, 0.96, e);
    // And when the eye comes up to the home, the moon's day goes down behind it: a bright edge at the horizon, night
    // on the ground in front, and the home's own light the light there is.
    const cl = smooth(1, IN.k, k), d2 = clamp(IN.dusk / (M.r * Math.max(1, k)), 0.02, 1), lz2 = (0.06 - 0.9 * (1 - d2)) / Math.sqrt(2 * d2 - d2 * d2);
    const lx = lerp(lerp(-0.45, -0.27, q), -0.2, cl), ly = lerp(0.36, 0.9, q), lz = lerp(lerp(0.82, lz1, q), lz2, cl), ln = Math.hypot(lx, ly, lz);
    m.lx = lx / ln; m.ly = ly / ln; m.lz = lz / ln;
    m.exp = 1 / Math.max(0.7, m.lz >= 0 ? 1 : Math.hypot(m.lx, m.ly)); // lit from behind, its brightest is still bright
    m.bump = lerp(1, 1.2, e);
    m.glow = lerp(0.62, 0.5, e) * (1 + 0.8 * moonCall * moonCall) * (1 + 0.03 * Math.sin(t * 0.7));
    m.a = 1;
  }
  function drawGL() {
    instances();
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, IB.subarray(0, ic * 12));
    const whole = wet && wl < -24 && liftR <= 0; // the water covers everything: nothing under it need be drawn
    if (!whole) {
      gl.disable(gl.BLEND); gl.useProgram(PR.bg.p); gl.uniform2f(PR.bg.u.uRes, W, H); gl.uniform1f(PR.bg.u.uT, t); gl.uniform1f(PR.bg.u.uWarm, sky.warm); blit(null);
      drawStars();
      sprBatch(BT.glow, texMisc, true);
      if (at(state) >= at("open")) { moonLook(); drawMoon(moonNow); }
      sprBatch(BT.sleep, texFlock, true); // the sleeping ones are light, not paint
    }
    if (wet) {
      const u = PR.water.u; gl.useProgram(PR.water.p);
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uHole, lift.x, lift.y); gl.uniform1f(u.uT, t); gl.uniform1f(u.uLevel, wl); gl.uniform1f(u.uHoleR, liftR); gl.uniform1f(u.uDim, waterDim);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texCau); gl.uniform1i(u.uCau, 1);
      if (whole) gl.disable(gl.BLEND); else { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      blit(null);
    }
    if (ink.on) inkDraw();
    sprBatch(BT.haze, texMisc, true); sprBatch(BT.flock, texFlock, false); sprBatch(BT.hero, texHero, false); sprBatch(BT.hearts, texMisc, false); sprBatch(BT.dots, texMisc, true);
  }

  // ---------- the few things drawn by hand, on the canvas above: only painted while one of them is on screen
  let ovHas = false, heroCv = null, heroCx = null, heroKey = "", heroKept = "", fontIn = 0;
  function drawCount() { // how many hearts: thin figures, each in its own place so they do not jump about as they change
    const n = Math.round(count), s = n >= 1000 ? n.toLocaleString("en-US") : String(n), fs = clamp(U * 0.056, 19, 32), dw = fs * 0.5, cw = fs * 0.22;
    let wd = fs * 0.95; for (let k = 0; k < s.length; k++) wd += s[k] === "," ? cw : dw;
    let x = W / 2 - wd / 2; const y = H * 0.885;
    ctx.font = "300 " + fs + "px " + NUMF; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "rgba(246,231,218," + (0.85 * countA).toFixed(3) + ")";
    for (let k = 0; k < s.length; k++) { const sl = s[k] === "," ? cw : dw; ctx.fillText(s[k], x + sl / 2, y); x += sl; }
    ctx.save(); ctx.translate(x + fs * 0.52, y - fs * 0.02); ctx.scale(fs * 0.0072, fs * 0.0072); ctx.globalAlpha = 0.8 * countA; ctx.fillStyle = "#f0a08c"; ctx.fill(HEART); ctx.restore(); // of hearts
  }
  function drawGuide() { // the dotted S, the part of it already written, and where to begin
    const k = sDone ? smooth(0, 1, (t - sDone) / 1.1) : 0, a = 1 - k;
    if (a <= 0.01) return;
    ctx.save(); ctx.translate(hero.x, hero.y); ctx.scale(sc0, sc0);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.fillStyle = "rgba(255,244,214," + (0.75 * a).toFixed(3) + ")";
    for (let j = Math.ceil(sF / 5) * 5; j <= sB; j += 5) { ctx.beginPath(); ctx.arc(SP[j][0], SP[j][1], 0.62, 0, TAU); ctx.fill(); }
    const part = function (i0, i1) { if (i1 - i0 < 1) return; ctx.beginPath(); ctx.moveTo(SP[i0][0], SP[i0][1]); for (let j = i0 + 1; j <= i1; j++) ctx.lineTo(SP[j][0], SP[j][1]); ctx.stroke(); };
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? "rgba(255,246,214," + a.toFixed(3) + ")" : "rgba(255,206,112," + (0.4 * a).toFixed(3) + ")"; ctx.lineWidth = pass ? 1.5 : 4.6;
      part(0, Math.floor(sF)); part(Math.ceil(sB), SP.length - 1);
    }
    if (!sDone && !ptr.down) { // a light runs the way the stroke goes, and waits at its beginning
      const q = (S() * 0.5) % 1, j = Math.min(SP.length - 1, Math.floor(lerp(sF, sB, easeIO(q)))), pa = Math.sin(Math.PI * q);
      ctx.fillStyle = "rgba(255,236,170," + (0.9 * pa).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(SP[j][0], SP[j][1], 1.5, 0, TAU); ctx.fill();
      const f0 = Math.floor(sF); ctx.strokeStyle = "rgba(255,236,170," + (0.6 + 0.3 * Math.sin(t * 4)).toFixed(3) + ")"; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(SP[f0][0], SP[f0][1], 2.6 + 0.6 * Math.sin(t * 4), 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  function drawOv() {
    const si = at(state);
    let any = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0); if (ovHas) ctx.clearRect(0, 0, ov.width, ov.height);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    if (si <= at("bloom")) { // the two hearts: his, and hers in pieces
      const am = smooth(8, 26, 88 * hM.sc) * (si < at("bloom") ? 1 : hM.a), as = smooth(8, 26, 88 * hS.sc) * (si < at("bloom") ? 1 : hS.a);
      if (as > 0.004) { drawBroken(hS.x, hS.y, hS.sc * (1 + hS.beat), as); any = true; }
      if (am > 0.004) { drawWhole(HSP.gold, hM.x, hM.y, hM.sc * (1 + hM.beat), am); any = true; }
      if (state === "mend" && !mendGo) { // touch her
        const q = (S() * 0.6) % 1, a = smooth(0.4, 1.2, S()) * Math.sin(Math.PI * q);
        ctx.strokeStyle = "#f0c76a"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55 * a; ctx.beginPath(); ctx.arc(hS.x, hS.y, scA * lerp(84, 50, easeOut(q)), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    if (heroByHand() && heroA > 0.004) { // the one heart, while it is changing: the jewel, its letters, its light, its opening
      const h = hero;
      ctx.save(); ctx.globalAlpha = heroA; ctx.translate(h.x, h.y + h.lift); ctx.rotate(h.hd); ctx.scale(h.sc, h.sc);
      if (h.beat) { const k = 1 + h.beat; ctx.translate(0, HCY); ctx.scale(k, k); ctx.translate(0, -HCY); }
      const look = { palL: PAL[0], palR: PAL[3], open: h.open, flap: h.flap, detail: 2, vein: h.vein, pearl: h.pearl, lw: Math.max(1.5, 0.9 / h.sc), letters: h.letters, fill: h.fill };
      const key = h.open === 0 && h.flap === 1 ? h.vein + "," + h.pearl + "," + h.fill + "," + h.letters + "," + h.sc + "," + DPR + "," + fontIn : "";
      if (key && key === heroKey) { // nothing about it has changed since the frame before: its picture is kept, and only laid down
        if (heroKept !== key) {
          const k = h.sc * DPR, cw = Math.ceil(100 * k), ch = Math.ceil(92 * k);
          if (!heroCv) { heroCv = document.createElement("canvas"); heroCx = heroCv.getContext("2d"); }
          if (heroCv.width !== cw || heroCv.height !== ch) { heroCv.width = cw; heroCv.height = ch; } else { heroCx.setTransform(1, 0, 0, 1, 0, 0); heroCx.clearRect(0, 0, cw, ch); }
          heroCx.setTransform(k, 0, 0, k, 50 * k, 88 * k); drawButterfly(heroCx, look); heroKept = key;
        }
        ctx.drawImage(heroCv, -50, -88, heroCv.width / (h.sc * DPR), heroCv.height / (h.sc * DPR));
      } else drawButterfly(ctx, look);
      heroKey = key;
      ctx.restore(); any = true;
      if (state === "name") drawGuide();
      if (state === "warm" && warm < 0.12) { // a ring closing on the heart: hold it
        const a = smooth(0, 0.8, S()) * (1 - warm / 0.12), q = (S() * 0.55) % 1;
        ctx.strokeStyle = "#f0c76a"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55 * a * Math.sin(Math.PI * q);
        ctx.beginPath(); ctx.arc(h.x, h.y + HCY * sc0, sc0 * lerp(112, 58, easeOut(q)), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    if (homeVis > 0.01 && si >= at("land")) { // the home, drawn larger about one point as the eye comes up to it
      ctx.save(); ctx.translate(view.x, view.y); ctx.scale(view.s, view.s); ctx.translate(-view.x, -view.y); drawHome(); ctx.restore(); any = true;
    }
    if (countA > 0.01) { drawCount(); any = true; }
    ovHas = any;
  }


  // ---------- size
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    if (!w || !h) return;
    const dpr = Math.min(dprCap, Math.max(0.7, Math.sqrt(4.2e6 / (w * h)))); // up to about four million pixels: a phone, a tablet and most laptops at their own sharpness (never more than twice the page's own units)
    if (w === W && h === H && dpr === DPR) return; // told of a new size that is the old one (a browser's own bars coming and going): nothing is made again
    const first = !W, kx = W ? w / W : 1, ky = H ? h / H : 1;
    W = w; H = h; U = Math.min(W, H); DPR = dpr;
    glc.width = ov.width = Math.round(W * DPR); glc.height = ov.height = Math.round(H * DPR);
    sc0 = Math.min(U * 0.0066, H * 0.0042, 3.4); scA = clamp(U * 0.0033, 1, 2); flockK = clamp(U * 0.058, 20, 36) / 172;
    heartSprites();
    { // The last scene, set out for this screen. The home is drawn as large as the screen lets it be between the top
      // and the names; the universe of hearts comes to rest just larger than the heart that is built inside it.
      const hs0 = homeSize(), y0 = 0.62 * H + 3 * hs0, sigTop = H - (0.05 * H + 62 + clamp(0.084 * W, 30, 46)), top = 0.07 * H, room = sigTop - 0.035 * H - top;
      const hsF = Math.max(hs0 * 1.15, Math.min((0.9 * W) / 156, (0.86 * room) / 152)), yF = top + 0.42 * Math.max(0, room - 152 * hsF) + 152 * hsF, kS = HIN * hsF * UNI_K;
      IN.k = hsF / hs0; IN.vy = (IN.k * y0 - yF) / (IN.k - 1);
      IN.z = (FOC * H) / (2 * kS); IN.ey = (yF - (HIN_Y - HCY * HIN) * hsF - H / 2) / kS;
      IN.sc = ((HIN * hs0) / Math.min((W * 0.84) / 88, (H * 0.52) / 82)) * (RM ? 1.5 : 1.2); // with fewer of them, each is a little larger
      IN.dusk = Math.max(12, Math.min(0.1 * H, 0.6 * (sigTop - yF)));
    }
    homeSetup(); ovAt = -1;
    ovHas = true;
    if (first) return;
    for (let i = 0; i < N; i++) { if (fst[i] === 0) { fx[i] = fhx[i] * W; fy[i] = fhy[i] * H; } else { fx[i] *= kx; fy[i] *= ky; } }
    for (const o of [hero, hM, hS, lift]) { o.x *= kx; o.y *= ky; }
    if (wet && !lifting && wl < 0) wl = -60;
    if (ink.on) { inkFree(); if (inkReady()) { ASP = W / H; HSC = (74.5 * sc0) / H; TIP = 1 - midY() / H; } else ink.on = false; }
    else if (at(state) < at("bloom")) { inkFree(); inkReady(); } // not yet needed: remade at the new size, ahead of time
  }

  // ---------- pointer
  function where(e) { const r = glc.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  on(glc, "pointerdown", function (e) {
    if (ptr.down) return;
    const p = where(e);
    if (e.isTrusted) touched = true;
    ptr.down = true; ptr.id = e.pointerId; ptr.x = ptr.px = p[0]; ptr.y = ptr.py = p[1]; ptr.vx = ptr.vy = ptr.sp = 0; ptr.t0 = t; ptr.moved = 0; ptr.still = 0; ptr.seen = t; ptr.mouse = e.pointerType === "mouse";
    try { glc.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (state === "far") st0 = Math.min(st0, t - T_FAR);
    else if (state === "mend") mendStart(p[0], p[1]);
    else if ((state === "bloom" || state === "ink") && ink.on) inkTouch();
    else if (state === "warm") warm = Math.min(1, warm + 0.05);
    e.preventDefault();
  });
  on(glc, "pointermove", function (e) {
    if (ptr.down && e.pointerId !== ptr.id) return;
    const p = where(e);
    if (ptr.down) ptr.moved += Math.hypot(p[0] - ptr.x, p[1] - ptr.y);
    ptr.x = p[0]; ptr.y = p[1]; ptr.seen = t; ptr.mouse = e.pointerType === "mouse";
  });
  function release(e) {
    if (!ptr.down || e.pointerId !== ptr.id) return;
    ptr.down = false; ptr.up = t;
    if (t - ptr.t0 < 0.4 && ptr.moved < 14) {
      if (state === "all") tapAll(ptr.x, ptr.y);
      else if (at(state) >= at("lead") && at(state) <= at("home")) tap(ptr.x, ptr.y);
    }
  }
  on(glc, "pointerup", release); on(glc, "pointercancel", release);
  on(glc, "contextmenu", function (e) { e.preventDefault(); });
  on(glc, "keydown", function (e) {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (e.repeat) return;
    keyHold = true;
    if (state === "far") st0 = Math.min(st0, t - T_FAR);
    else if (state === "mend") mendStart(hS.x - 30 * scA, hS.y);
    else if (state === "ink" && ink.phase === "play") ink.t = 99;
    else if (state === "name") sAuto = true;
    else if (state === "lead") st0 = Math.min(st0, t - 60);
    else if (state === "all") tapAll(W / 2, H * 0.45);
    else if (state === "heart" || state === "home") tap(W / 2, H * 0.4);
  });
  on(glc, "keyup", function (e) { if (e.key === " " || e.key === "Enter") keyHold = false; });
  on(againBtn, "click", function () { againBtn.blur(); reset(); });
  on(window, "resize", resize);
  on(document, "visibilitychange", function () { last = 0; });
  on(glc, "webglcontextlost", function (e) { e.preventDefault(); dead = true; cancelAnimationFrame(raf); });
  on(glc, "webglcontextrestored", function () { window.location.reload(); });

  // ---------- one run of the story
  function reset() {
    R = rng(20270313 + 7919 * runs++);
    sigEl.classList.remove("on"); againBtn.classList.remove("on");
    voy = 0; cam = 0; camV = 0; homeVis = 0; homeFill = 0; homeGlow = 0; melted = 0; landed = false; allWake = false; moonCall = 0; arrived = false;
    homeIn = 0; plan = 0; planG = 0; inGlow = 0; inBeat = -1; built = 0; doneT = 0; if (homeC) homeUse(0);
    wet = false; wl = 1e5; liftR = 0; lifting = false; waterDim = 1;
    view.s = 1; sky.warm = 0; sky.beat = 0; sky.alpha = 1; sky.sw = 0; sky.front = 1e4; sky.crest = 0; count = BIL; countA = 0; heroA = 0; sceneA = 1; tapBeat = 0;
    ink.on = false; inkFree(); inkReady(); // the ink's water is made ready now, so that nothing has to be made when the story reaches it
    initFlock(); BROKEN = breakHeart(4177 + runs * 31);
    Object.assign(hero, { x: midX(), y: midY(), vx: 0, vy: 0, hd: 0, sc: sc0, open: 0, flap: 1, ph: 0, vein: 0, pearl: 0, fill: 0, letters: 0, beat: 0, lift: 0, born: 0, glow: 0.5 });
    Object.assign(hM, { vx: 0, vy: 0, a: 1, beat: 0 }); Object.assign(hS, { vx: 0, vy: 0, a: 1, beat: 0 });
    warm = 0; warmTick = 0; beatPh = 0; wTarget = -1; awake = 0; wave = null; byHand = false; G = 0; sG = 1; beatT = -1; beatN = 0; formed = false; halo = 0;
    mendP = 0; mendGo = false; mendDone = 0; rings.length = 0; pL.fill(0);
    enter("far");
  }

  // ---------- before the story starts. A graphics chip puts off part of making a shader ready until the first time
  // it is used, in the state it is used in; left to itself that would be a held breath in the middle of the story
  // (at the spring, at the ink, at the moon). So every kind of pass the story will ever draw is drawn once now, into
  // a corner two pixels wide that the first frame paints over, and the ink's shaders are made and run for one step.
  let warmed = false;
  function warmUp() {
    if (warmed) return; warmed = true;
    try {
      const one = [0, 1];
      ic = 0; put(0, 0, 1, 1, 0, 1, 0, 0, UVM.dot0);
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, IB.subarray(0, 12));
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 2, 2);
      gl.disable(gl.BLEND); gl.useProgram(PR.bg.p); blit(null);
      drawStars();
      sprBatch(one, texMisc, true); sprBatch(one, texMisc, false); sprBatch(one, texFlock, true); sprBatch(one, texFlock, false); sprBatch(one, texHero, false);
      gl.useProgram(PR.water.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texCau); gl.uniform1i(PR.water.u.uCau, 1);
      gl.disable(gl.BLEND); blit(null); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); blit(null);
      drawMoon(moonNow, true);
      if (inkStart()) { inkDrop(W / 2, H / 2, GOLD, 0.01, 1); inkTick(1 / 60); inkDraw(); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); for (const im of [HSP.gold, HSP.rose, HSP.dim]) ctx.drawImage(im, 0, 0, 2, 2); ovHas = true; // (a picture made on a canvas is not really painted until it is first used)
    } catch { /* then each is made ready when the story reaches it, as before */ }
    ink.on = false; gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); ic = 0;
    bakeBegin();
  }

  // The same for the canvas above. Whatever is drawn by hand (the two hearts, the one heart closed and opening, the
  // letter's guide, the count, the home filling and full and clear) is drawn once now, and made to be really painted
  // by being looked at, before it is wiped: a browser, too, makes its own shaders the first time each kind of paint
  // is used, and reads a function's code the first time it is called.
  function warmHand() {
    try {
      const keep = [homeVis, homeFill, homeGlow, homeIn, plan, planG, countA, hero.x, hero.y];
      HF = homeFrame(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      drawBroken(W * 0.3, H * 0.3, scA, 1); drawWhole(HSP.gold, W * 0.7, H * 0.3, scA, 1);
      for (const o of [0, 0.5]) {
        ctx.save(); ctx.translate(W / 2, H * 0.55); ctx.scale(sc0, sc0);
        drawButterfly(ctx, { palL: PAL[0], palR: PAL[3], open: o, flap: 1 - 0.3 * o, detail: 2, vein: 1, pearl: 1, lw: Math.max(1.5, 0.9 / sc0), letters: 1, fill: 0.5 });
        ctx.restore();
      }
      hero.x = W / 2; hero.y = H * 0.55; drawGuide(); countA = 1; drawCount();
      homeVis = 1; homeGlow = 1; homeFill = 0.5; drawHome(); // filling, with its door and windows
      homeFill = 1; homeIn = 0.5; plan = 0.6; planG = 0.5; homeUse(1); drawHome(); homeUse(0); // full, going clear, with the plan of the heart, and painted at its larger size
      const c = document.createElement("canvas"); c.width = c.height = 2; c.getContext("2d").drawImage(ov, 0, 0, 2, 2); // looked at, so that it is painted
      homeVis = keep[0]; homeFill = keep[1]; homeGlow = keep[2]; homeIn = keep[3]; plan = keep[4]; planG = keep[5]; countA = keep[6]; hero.x = keep[7]; hero.y = keep[8]; homeAt = -1;
    } catch { /* then each is made ready the first time it is drawn, as before */ }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, ov.width, ov.height); ovHas = true;
  }

  // ---------- For looking into how a device is doing. Opened with ?info (or #info) the page says, in a corner, how
  // many pixels it is drawing, how fast, and on what: enough to tell a slow device from a soft picture.
  let infoTick = null, infoEl = null, bakeWait = 0;
  if (/[?&#]info\b/.test(window.location.search + window.location.hash)) {
    const el = document.createElement("pre"), ri = gl.getExtension("WEBGL_debug_renderer_info"), gpu = String(ri ? gl.getParameter(ri.UNMASKED_RENDERER_WEBGL) : "?").replace(/^ANGLE \(|\)$/g, "").slice(0, 64);
    el.style.cssText = "position:absolute;left:8px;top:calc(8px + env(safe-area-inset-top,0px));margin:0;padding:6px 8px;font:11px/1.4 ui-monospace,Menlo,monospace;color:#f6e7da;background:rgba(0,0,0,.6);border-radius:6px;pointer-events:none;white-space:pre-wrap;max-width:calc(100% - 32px);z-index:5";
    root.appendChild(el); infoEl = el;
    let n = 0, sum = 0, late = 0, worst = 0, slowest = 0;
    infoTick = function (raw) {
      if (raw > 0.5) return;
      n++; sum += raw; if (raw > 0.022) late++; if (raw > worst) worst = raw;
      if (sum < 1) return;
      if (worst > slowest && t > 3) slowest = worst;
      el.textContent = "screen " + W + "x" + H + " @" + (+(window.devicePixelRatio || 1).toFixed(2)) + "   drawn " + glc.width + "x" + glc.height + " (x" + DPR.toFixed(2) + ")\n" +
        (n / sum).toFixed(0) + " frames/s   late " + Math.round((100 * late) / n) + "%   worst " + Math.round(worst * 1000) + " ms (ever " + Math.round(slowest * 1000) + ")\n" +
        "scene " + state + "   fewer pixels: " + (pStep ? (adapt ? "trying" : dprCap === pBase ? "tried, undone" : "yes") : "no") + "   ink " + (inkBroken ? "no" : "yes") + "   moon " + (moon.ready ? "ready" : moon.step + "/" + 6 * MOON_BANDS) + "\n" + gpu;
      n = sum = late = worst = 0;
    };
  }

  // ---------- the loop
  const UPD = { far: updFar, fly: updFly, meet: updMeet, spring: updSpring, mend: updMend, bloom: updBloom, ink: updInk, set: updSet, name: updName, warm: updWarm, open: updOpen, lead: updLead, wave: updWave, swarm: updSwarm, form: updForm, heart: updHeart, voyage: updVoyage, land: updLand, home: updHome, gather: updGather, all: updAll };
  function tick(dt) {
    if (dt > 0) { // the pointer's speed, smoothed; staying still is its own gesture
      const k = 1 - Math.exp(-dt * 14);
      ptr.vx += ((ptr.x - ptr.px) / dt - ptr.vx) * k; ptr.vy += ((ptr.y - ptr.py) / dt - ptr.vy) * k; ptr.px = ptr.x; ptr.py = ptr.y; ptr.sp = Math.hypot(ptr.vx, ptr.vy);
      if (ptr.down) { if (ptr.sp < U * 0.16) ptr.still += dt; else if (ptr.sp > U * 0.4) ptr.still = 0; }
    }
    HF = homeFrame();
    const si = at(state);
    if (si >= at("mend") && si <= at("home")) { // the sky drifts; on the way to the moon the eye goes up through it and in among the hearts, and they stream past
      const ev = flightE(voy);
      eye.x = P3[0] + Math.sin(t * 0.13) * 0.6; eye.y = P3[1] + RISE * ev + Math.sin(t * 0.11) * 0.4; eye.z = lerp(Z_SKY, Z_MOON, ev);
      sky.alpha = lerp(0.3, 0.2, ev) + 0.14 * Math.sin(Math.PI * ev); // brighter while they are among them, quiet again once they are home
      if (!arrived && voy > 0.93) { arrived = true; moonCall = 0.75; } // and the moon's light swells once as they come down to it
    }
    moonCall = Math.max(0, moonCall - dt / 1.7);
    UPD[state](dt);
    if (lifting) liftTick(dt);
    if (state === "open") hero.sc += (Math.min(U * 0.0047, 2.5, sc0) - hero.sc) * (1 - Math.exp(-dt * 1.5)); // as it opens it draws back to the size it will fly at
    if (formed) halo = clamp(halo + dt * (at(state) >= at("land") ? -0.45 : 0.5), 0, 1);
    { const c = H * 1.4 * flightE(voy); camV = dt > 0 ? Math.max(0, (c - cam) / dt) : 0; cam = c; } // how fast the night is falling past
    if (at(state) >= at("open")) updFlock(dt);
    updParticles(dt);
    for (let k = rings.length - 1; k >= 0; k--) if (t - rings[k].t0 >= rings[k].dur) rings.splice(k, 1);
    if (!wet && R() < dt * 4) spawn(scnX(rnd(0, W)), scnY(rnd(0, H)), (rnd(-1, 1) * U * 0.01) / view.s, (-U * rnd(0.005, 0.03)) / view.s, rnd(3, 6), rnd(1.5, 3.5) / view.s, R() < 0.7 ? 0 : 2, 0, 0);
    if (state === "home" && S() > 4 && !ptr.down && t - ptr.up > 2.5) enter("gather"); // they are home; now everything comes home
  }
  let ovAt = -1;
  function draw() {
    drawGL();
    // At home, and in the last scene, the canvas above holds only the home, the eye is still, and the home does no
    // more than sway: thirty times a second is as smooth to look at as sixty, for half the painting.
    if ((state === "home" || state === "all") && t >= ovAt && t - ovAt < 0.031) { if (homeFill > 0.003) homeBody(); return; } // (and the frame between is when the water in it is painted afresh)
    drawOv(); ovAt = t;
  }
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!last) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now; t += dt;
    if (!W) { resize(); if (!W) return; warmUp(); reset(); warmHand(); }
    if (raw < 0.021 || ++bakeWait >= 3) { bakeWait = 0; moonBake(1); } // the moon is worked out a little each frame; on a device already running late, only every third
    tick(dt);
    draw();
    if (infoTick) infoTick(raw);
    pace(raw, now);
  }
  // If a device truly cannot keep up, it draws somewhat fewer pixels: once, by a little, and only on good evidence.
  // Nothing is judged while the page is still setting itself up (every device is slow then), and the picture is
  // never taken below four fifths of its sharpness: a page that has gone soft looks far worse than one that now and
  // then drops a frame. What is weighed is the average time a frame takes over four seconds, twice running; and if
  // drawing fewer pixels did not help (a display held to thirty frames a second, say), they are put back for good.
  function pace(raw, now) {
    if (!adapt || raw > 0.25) return; // a pause (the page hidden, a finger on the browser's bars) is not slowness
    if (!moon.ready || at(state) < at("meet")) { hold = now + 2500; pN = pSum = 0; return; }
    if (now < hold) { pN = pSum = 0; return; }
    pN++; pSum += Math.min(raw, 0.1);
    if (pN < 240) return;
    const mean = pSum / pN; pN = pSum = 0;
    if (!pStep) { // at full sharpness
      if (mean < 0.0235 || DPR < 1.25) { pBad = 0; return; } // (slower than forty-odd frames a second is what counts)
      if (++pBad < 2) return;
      pBase = dprCap; pWas = mean; pStep = 1; dprCap = DPR * 0.82; hold = now + 1000; resize();
    } else { // one step softer: did that help?
      adapt = false;
      if (mean > pWas * 0.88) { dprCap = pBase; resize(); }
    }
  }
  if (document.fonts && document.fonts.load) { document.fonts.load("30px " + FONT).then(function () { fontIn = 1; }, function () {}); document.fonts.load("300 24px " + NUMF).catch(function () {}); }
  resize();
  if (W) warmUp();
  if (W) { reset(); warmHand(); }
  raf = requestAnimationFrame(frame);

  return function () {
    dead = true; cancelAnimationFrame(raf);
    for (const l of listeners) l[0].removeEventListener(l[1], l[2], l[3]);
    if (infoEl) infoEl.remove();
    inkFree(); const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) setTimeout(function () { if (!glc.isConnected) lose.loseContext(); }, 0); // (a page that is only being set up twice over, as when it is being worked on, keeps it)
  };
}
