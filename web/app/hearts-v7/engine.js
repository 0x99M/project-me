// The /hearts-v7 engine: one 2D canvas. Half a golden heart and half a rose heart lie under clear spring water. The
// water rises as water-coloured butterflies and falls asleep across the night as small hearts. Each half is a single
// wing and cannot fly; brought together they are one heart; held, it warms, opens down its seam and is a butterfly.
// Its light wakes the sleeping hearts, and the flock settles into one great heart, gold on the left and rose on the
// right, which opens its own wings and carries everyone to the moon. There the water becomes a small home, and they
// rest. startHeartsV7(root) returns a cleanup.
export function startHeartsV7(root) {
  "use strict";
  const cv = root.querySelector("#hv7-cv"), ctx = cv.getContext("2d", { alpha: false });
  const sigEl = root.querySelector("#hv7-sig"), againBtn = root.querySelector("#hv7-again");
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FONT = (getComputedStyle(root).getPropertyValue("--font-hv7-script").trim() || '"Great Vibes"') + ', "Snell Roundhand", cursive';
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
    g.strokeStyle = rim; g.lineWidth = lw; g.lineJoin = "round"; g.stroke(WING);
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

  // ---------- sprites: every butterfly in the flock is stamped from these: twenty steps from the closed heart to the
  // open butterfly, in three sizes so a small one is never a shrunken large one. A wingbeat needs no pictures of its
  // own: seen from above, lifted wings are only narrower, so the open butterfly is drawn narrower, as smoothly as
  // the wings move.
  const CELL = { x0: -90, y0: -88, w: 180, h: 121 }, FRAMES = 20, FLMIN = Math.cos(78 * RAD);
  const MIPS = [];
  (function () {
    for (const span of [30, 60, 120]) {
      const k = span / 172, cw = Math.ceil(CELL.w * k), ch = Math.ceil(CELL.h * k);
      const c = document.createElement("canvas"); c.width = cw * FRAMES; c.height = ch * PAL.length;
      const g = c.getContext("2d"), detail = span >= 120 ? 2 : span >= 60 ? 1 : 0, lw = Math.max(1.5, 0.85 / k);
      for (let p = 0; p < PAL.length; p++) for (let f = 0; f < FRAMES; f++) {
        g.save(); g.beginPath(); g.rect(f * cw, p * ch, cw, ch); g.clip(); g.globalAlpha = PAL[p].a || 1;
        g.translate(f * cw - CELL.x0 * k, p * ch - CELL.y0 * k); g.scale(k, k);
        drawButterfly(g, { palL: PAL[p], palR: PAL[p], open: f / (FRAMES - 1), flap: 1, detail: detail, vein: 1, pearl: 1, lw: lw, letters: 0, fill: 0 });
        g.restore();
      }
      MIPS.push({ c: c, k: k, cw: cw, ch: ch });
    }
  })();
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

  // ---------- clear water: a net of light, bright where two cells meet, as the sun falls through ripples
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
  const motes = [], bubs = [], hbub = [], stars = [];
  (function () {
    const r = rng(4242);
    for (let k = 0; k < 40; k++) motes.push({ x: r(), y: r(), s: 1.2 + r() * 2.4, ph: r() * TAU, sp: 0.4 + r() * 1.2, dr: (r() - 0.5) * 0.012 });
    for (let k = 0; k < 24; k++) bubs.push({ x: r(), o: r(), r: 1 + r() * 2.6, v: 0.03 + r() * 0.06, ph: r() * TAU });
    for (let k = 0; k < 8; k++) hbub.push({ x: -46 + r() * 92, o: r() * 150, r: 0.9 + r() * 1.5, v: 8 + r() * 12, ph: r() * TAU });
    for (let k = 0; k < 130; k++) stars.push({ x: r(), y: r(), d: 0.15 + 0.85 * r() * r(), s: 0.7 + r() * 1.2, ph: r() * TAU, tw: 0.5 + r() * 2 });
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
  // craters: how far along the moon, how far below its edge, and how wide, all in moon radii
  const CRATERS = [[-0.34, 0.2, 0.085], [0.3, 0.13, 0.05], [0.52, 0.34, 0.1], [-0.1, 0.42, 0.13], [-0.56, 0.5, 0.07], [0.13, 0.22, 0.03], [0.22, 0.6, 0.08], [-0.28, 0.72, 0.11], [0.5, 0.75, 0.06], [-0.6, 0.16, 0.035], [0.04, 0.95, 0.15], [0.62, 1.1, 0.12], [-0.5, 1.2, 0.14]];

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

  // ---------- the world
  let W = 0, H = 0, DPR = 1, dprCap = Math.min(window.devicePixelRatio || 1, 2), U = 1, sc0 = 1, flockK = 0.14;
  let t = 0, last = 0, state = "", st0 = 0, hold = 0, adapt = true, pN = 0, pSum = 0, pLate = 0, pPrev = 0, pBase = 0, pStrikes = 0;
  // what never changes between one frame and the next is painted once: the night, the water's still part, the
  // sleeping hearts, the moon once it has landed, and the butterfly once it has opened
  const BG = document.createElement("canvas"), WL = root.querySelector("#hv7-wl"), SEA = document.createElement("canvas");
  let wctx = null, ws = 1, cau1 = null, cau2 = null, cauT1 = 1, cauT2 = 1, SLEEP = null, MOONC = null, HEROC = null, HALFC = null, WARMC = null, hcau = null, wlOn = false, coarse = false;
  const SB = 4;
  const S = () => t - st0;
  function enter(s) { state = s; st0 = t; }
  const ptr = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, sp: 0, down: false, id: -1, t0: 0, moved: 0, still: 0, seen: -1e9, mouse: false, up: -1e9 };
  let keyHold = false;

  let halves = [], grab = -1, lastGrab = 0, everGrab = false, joint = null, joined = false;
  const hero = { x: 0, y: 0, vx: 0, vy: 0, hd: 0, sc: 1, open: 0, flap: 1, ph: 0, vein: 0, pearl: 0, fill: 0, letters: 1, beat: 0, lift: 0, born: 0, glow: 0.5 };
  let warm = 0, warmTick = 0, beatPh = 0, wTarget = -1, wPick = 0, awake = 0, wave = null, byHand = false;
  let cyc0 = 0, G = 0, sG = 1, beatT = -1, beatN = 0, formed = false, halo = 0;
  const trail = [], rings = [];

  // the water they begin under, the flight, and the home on the moon
  let wet = false, liftR = 0, liftEnd = 1, hintN = -1, allWake = false;
  const lift = { x: 0, y: 0 };
  let voy = 0, flap0 = 0, cam = 0, camV = 0, homeVis = 0, homeFill = 0, homeGlow = 0, melted = 0, landed = false, landT = 0, HF = null;
  function moonPose(v) { // small in the sky until the flight; then it grows, sinks, and is the ground they come home to
    const e = easeIO(v), port = H >= W, r0 = U * 0.062, r1 = Math.max(U * 0.8, W * 0.62), r = r0 * Math.pow(r1 / r0, e);
    const x = lerp(W * (port ? 0.77 : 0.84), W / 2, smooth(0, 0.6, v)), y = lerp(H * (port ? 0.115 : 0.17), H * 0.62, e) + r * smooth(0.3, 1, e);
    return { x: x, y: y, r: r, top: y - r, e: e, k: r / r1 };
  }
  const homeSize = () => clamp(Math.min(U * 0.0029, H * 0.0021), 0.9, 2.3);
  function homeFrame() { // where the doorstep is, how large a home unit is, and how the water sways this instant
    const M = moonPose(voy), hs = homeSize() * M.k;
    return { M: M, x: M.x, y: M.top + 3 * hs, hs: hs, c: Math.sin(t * 0.9) * 0.012, d: 1 + Math.sin(t * 1.3) * 0.007 };
  }
  const homePt = (xu, yu) => [HF.x + (xu + HF.c * yu) * HF.hs, HF.y + yu * HF.d * HF.hs];
  function ground(X) { const M = HF.M, dx = X - M.x; return Math.abs(dx) < M.r ? M.y - Math.sqrt(M.r * M.r - dx * dx) : 1e9; }

  // the flock: the great heart's own first, then a few who never settle, then the ones who stay the colour of water
  let N = 0, Nf = 0, Nw0 = 0;
  let fx, fy, fvx, fvy, fhd, fph, fpr, fsz, fwk, fhx, fhy, fr0, fa0, fr1, fa1, fdl, ftl, foa, fow, forr, fn1, fn2, fbl, fpx, fpy, frl, fds, ffl, fcol, fwc, fpk, fst, fsb;
  function initFlock() {
    let base = clamp(Math.round((W * H) / 820), 260, 820); if (RM) base = Math.round(base * 0.6);
    N = base + Math.round(base * 0.17); Nw0 = base;
    Nf = base - Math.max(6, Math.round(base * 0.07)); if (Nf % 2) Nf--;
    const F = () => new Float32Array(N), B = () => new Uint8Array(N);
    fx = F(); fy = F(); fvx = F(); fvy = F(); fhd = F(); fph = F(); fpr = F(); fsz = F(); fwk = F(); fhx = F(); fhy = F();
    fr0 = F(); fa0 = F(); fr1 = F(); fa1 = F(); fdl = F(); ftl = F(); foa = F(); fow = F(); forr = F(); fn1 = F(); fn2 = F();
    fbl = F(); fpx = F(); fpy = F(); frl = F(); fds = F();
    ffl = F(); ffl.fill(1);
    fcol = B(); fwc = B(); fpk = B(); fst = B(); fsb = B();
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
      if (i < Nf) { fr0[i] = T[i].r0; fa0[i] = T[i].a0; fr1[i] = T[i].r1; fa1[i] = T[i].a1; fdl[i] = 0.3 + clamp((fr0[i] * Math.cos(fa0[i])) / 82, 0, 1) * 1.9 + rnd(0, 0.35); }
      fsz[i] = rnd(0.84, 1.18); fph[i] = rnd(0, TAU); ftl[i] = rnd(-0.34, 0.34); fsb[i] = clamp(Math.floor((fsz[i] - 0.84) / 0.085), 0, SB - 1);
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
  function placeHalves() {
    const port = H >= W;
    const ca = port ? [W * 0.29, H * 0.33] : [W * 0.3, H * 0.4], cb = port ? [W * 0.71, H * 0.6] : [W * 0.7, H * 0.6];
    halves = [mkHalf(0, -1, ca, -17 * RAD), mkHalf(1, 1, cb, 13 * RAD)];
  }
  function mkHalf(i, sd, c, rot) { // the wing point goes wherever puts the half's middle on c
    const ox = sd * 21 * sc0, oy = -48 * sc0, cs = Math.cos(rot), sn = Math.sin(rot);
    const x = c[0] - (ox * cs - oy * sn), y = c[1] - (ox * sn + oy * cs);
    return { i: i, sd: sd, x: x, y: y, vx: 0, vy: 0, hx: x, hy: y, rot: rot, rot0: rot, flap: 1, lift: 0, hop: -1, next: 1.3 + i * 1.6, gx: 0, gy: 0 };
  }
  function halfCentre(h) {
    const ox = h.sd * 21 * sc0, oy = -48 * sc0, cs = Math.cos(h.rot), sn = Math.sin(h.rot);
    return [h.x + ox * cs - oy * sn, h.y + ox * sn + oy * cs];
  }
  const midX = () => W / 2, midY = () => H * 0.47 - HCY * sc0;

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

  // ---------- size
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    if (!w || !h) return;
    const first = !W, kx = W ? w / W : 1, ky = H ? h / H : 1;
    W = w; H = h; U = Math.min(W, H);
    DPR = Math.min(dprCap, Math.max(0.7, Math.sqrt(2.6e6 / (W * H)))); // a large screen gets no more pixels than a phone would
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    sc0 = Math.min(U * 0.0047, 2.5);
    flockK = clamp(U * 0.058, 20, 36) / 172;
    layers();
    if (first) return;
    for (let i = 0; i < N; i++) { if (fst[i] === 0) { fx[i] = fhx[i] * W; fy[i] = fhy[i] * H; } else { fx[i] *= kx; fy[i] *= ky; } }
    for (const hf of halves) { hf.x *= kx; hf.y *= ky; hf.hx *= kx; hf.hy *= ky; }
    hero.x *= kx; hero.y *= ky; trail.length = 0;
  }
  function layers() {
    // the night
    BG.width = cv.width; BG.height = cv.height;
    let g = BG.getContext("2d", { alpha: false }); g.setTransform(DPR, 0, 0, DPR, 0, 0);
    let gr = g.createRadialGradient(W / 2, H * 0.44, 0, W / 2, H * 0.44, Math.max(W, H) * 0.78);
    gr.addColorStop(0, "#2b1021"); gr.addColorStop(0.42, "#190a13"); gr.addColorStop(1, "#0b0609");
    g.fillStyle = gr; g.fillRect(0, 0, W + 1, H + 1);
    // The water has a canvas of its own, laid over the scene at about half its sharpness: it is all soft light,
    // and what lies under it should look a little soft too. The browser stretches it to the screen, so nothing is
    // scaled by hand. Its still part, the deep colour and the light from above, is painted once.
    ws = Math.min(DPR, clamp(DPR * 0.5, 0.75, 1));
    WL.width = Math.ceil(W * ws); WL.height = Math.ceil(H * ws); wctx = WL.getContext("2d");
    SEA.width = WL.width; SEA.height = WL.height; g = SEA.getContext("2d", { alpha: false }); g.setTransform(ws, 0, 0, ws, 0, 0);
    gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#14687e"); gr.addColorStop(0.45, "#0b4358"); gr.addColorStop(1, "#062532");
    g.fillStyle = gr; g.fillRect(0, 0, W + 2, H + 2);
    g.globalCompositeOperation = "lighter";
    gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "rgba(170,240,250,.26)"); gr.addColorStop(0.4, "rgba(96,206,232,.1)"); gr.addColorStop(1, "rgba(60,176,222,.05)");
    g.fillStyle = gr; g.fillRect(0, 0, W + 2, H + 2);
    // The two nets of light, each already at its size and turned a little so they never line up. Turned by an
    // angle whose tangent is a ratio of whole numbers, a net still repeats exactly on a square tile, so each
    // frame only has to slide it.
    const tile = function (P, n, m) {
      const hy = Math.hypot(n, m), T = Math.max(8, Math.round(P * hy)), c = document.createElement("canvas"), k = T / hy / CAU_N;
      c.width = c.height = T; const q = c.getContext("2d");
      q.rotate(Math.atan2(m, n)); q.scale(k, k); q.fillStyle = q.createPattern(CAU, "repeat"); q.fillRect((-T * 2) / k, (-T * 2) / k, (T * 4) / k, (T * 4) / k);
      return c;
    };
    const t1 = tile(CAU_N * 1.2 * ws, 3, 1), t2 = tile(CAU_N * 1.75 * ws, 2, -1);
    cauT1 = t1.width; cauT2 = t2.width; cau1 = wctx.createPattern(t1, "repeat"); cau2 = wctx.createPattern(t2, "repeat");
    // Sleeping hearts never turn or change size, so each is a plain copy, pixel for pixel, of a picture made at
    // exactly its size: four sizes, in the two colours of water.
    const sc = document.createElement("canvas"), cells = [];
    let x = 0, hm = 0;
    for (let b = 0; b < SB; b++) { const k = flockK * 0.92 * (0.84 + (b + 0.5) * 0.085) * DPR, cw = Math.ceil(96 * k) + 2, ch = Math.ceil(90 * k) + 2; cells.push({ k: k, x: x, w: cw, h: ch, oy: ch - 1 - 3 * k }); x += cw; hm = Math.max(hm, ch); }
    sc.width = x; sc.height = hm * 2; g = sc.getContext("2d");
    for (let r = 0; r < 2; r++) for (let b = 0; b < SB; b++) {
      const c = cells[b], need = c.k * 172;
      g.save(); g.beginPath(); g.rect(c.x, r * hm, c.w, c.h); g.clip(); g.translate(c.x + c.w / 2, r * hm + c.oy); g.scale(c.k, c.k); g.globalAlpha = PAL[6 + r].a;
      drawButterfly(g, { palL: PAL[6 + r], palR: PAL[6 + r], open: 0, flap: 1, detail: need <= 36 ? 0 : need <= 76 ? 1 : 2, vein: 1, pearl: 1, lw: Math.max(1.5, 0.85 / c.k), letters: 0, fill: 0 });
      g.restore();
    }
    SLEEP = { c: sc, cells: cells, h: hm };
    // the warm light that goes with the butterfly, at its size; and the home's two nets of light at theirs
    const S = Math.max(8, Math.round(U * 0.84 * DPR)); WARMC = document.createElement("canvas"); WARMC.width = WARMC.height = S; WARMC.getContext("2d").drawImage(HAZE_WARM, 0, 0, S, S);
    hcau = [0.55, 0.8].map(function (f) {
      const T = Math.max(8, Math.round(CAU_N * f * homeSize() * DPR)), c = document.createElement("canvas"); c.width = c.height = T; c.getContext("2d").drawImage(CAU, 0, 0, T, T);
      return { T: T, p: ctx.createPattern(c, "repeat") };
    });
    halfSprites(); MOONC = null; HEROC = null;
  }
  function halfSprites() { // the two halves, each a picture of itself with its letter (made again once the lettering has loaded)
    HALFC = [-1, 1].map(function (sd) {
      const k = sc0 * DPR, c = document.createElement("canvas"), ox = (sd < 0 ? 48 : 4) * k + 2, oy = 87 * k + 2;
      c.width = Math.ceil(52 * k) + 4; c.height = Math.ceil(90 * k) + 4;
      const g = c.getContext("2d"); g.translate(ox, oy); g.scale(k, k);
      g.save(); if (sd > 0) g.scale(-1, 1); drawWing(g, sd < 0 ? PAL[0] : PAL[3], 2, 0, 0, 1.5); g.restore();
      g.font = "25px " + FONT; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = sd < 0 ? "rgba(112,62,6,.62)" : "rgba(255,236,196,.8)"; g.fillText(sd < 0 ? "M" : "S", sd * 21, -38);
      return { c: c, ox: ox, oy: oy };
    });
  }
  // ---------- pointer
  function at(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  on(cv, "pointerdown", function (e) {
    if (ptr.down) return;
    const p = at(e);
    if (e.isTrusted) touched = true;
    ptr.down = true; ptr.id = e.pointerId; ptr.x = ptr.px = p[0]; ptr.y = ptr.py = p[1]; ptr.vx = ptr.vy = ptr.sp = 0; ptr.t0 = t; ptr.moved = 0; ptr.still = 0; ptr.seen = t; ptr.mouse = e.pointerType === "mouse";
    try { cv.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (state === "water") startLift(p[0], p[1]);
    else if (state === "apart") {
      let best = -1, bd = sc0 * 100;
      for (const hf of halves) { const c = halfCentre(hf), d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd) { bd = d; best = hf.i; } }
      if (best >= 0) { grab = best; everGrab = true; halves[best].gx = halves[best].x - p[0]; halves[best].gy = halves[best].y - p[1]; halves[best].hop = -1; vib(8); }
    } else if (state === "warm") { warm = Math.min(1, warm + 0.05); }
    e.preventDefault();
  });
  on(cv, "pointermove", function (e) {
    if (ptr.down && e.pointerId !== ptr.id) return;
    const p = at(e);
    if (ptr.down) ptr.moved += Math.hypot(p[0] - ptr.x, p[1] - ptr.y);
    ptr.x = p[0]; ptr.y = p[1]; ptr.seen = t; ptr.mouse = e.pointerType === "mouse";
  });
  function release(e) {
    if (!ptr.down || e.pointerId !== ptr.id) return;
    ptr.down = false; ptr.up = t;
    if (grab >= 0) { const hf = halves[grab]; hf.hx = hf.x; hf.hy = hf.y; grab = -1; lastGrab = t; }
    if (t - ptr.t0 < 0.4 && ptr.moved < 14 && (state === "heart" || state === "swarm" || state === "lead" || state === "voyage" || state === "land" || state === "home")) tap(ptr.x, ptr.y);
  }
  on(cv, "pointerup", release); on(cv, "pointercancel", release);
  on(cv, "contextmenu", function (e) { e.preventDefault(); });
  on(cv, "keydown", function (e) {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (e.repeat) return;
    keyHold = true;
    if (state === "water") startLift(W / 2, H * 0.47);
    else if (state === "apart") lastGrab = t - 60;
    else if (state === "lead") st0 = Math.min(st0, t - 60);
    else if (state === "heart" || state === "home") tap(W / 2, H * 0.4);
  });
  on(cv, "keyup", function (e) { if (e.key === " " || e.key === "Enter") keyHold = false; });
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
  on(againBtn, "click", function () { againBtn.blur(); reset(); });
  on(window, "resize", resize);
  on(document, "visibilitychange", function () { last = 0; });

  // ---------- one run of the story
  function reset() {
    R = rng(20270313 + 7919 * runs++);
    sigEl.classList.remove("on"); againBtn.classList.remove("on");
    voy = 0; cam = 0; camV = 0; homeVis = 0; homeFill = 0; homeGlow = 0; melted = 0; landed = false; allWake = false; wet = true; liftR = 0; hintN = -1;
    initFlock(); placeHalves();
    grab = -1; everGrab = false; joined = false; joint = null; lastGrab = t;
    Object.assign(hero, { x: midX(), y: midY(), vx: 0, vy: 0, hd: 0, sc: sc0, open: 0, flap: 1, ph: 0, vein: 0, pearl: 0, fill: 0, letters: 1, beat: 0, lift: 0, born: 0, glow: 0.5 });
    warm = 0; warmTick = 0; beatPh = 0; wTarget = -1; awake = 0; wave = null; byHand = false; G = 0; sG = 1; beatT = -1; beatN = 0; formed = false; halo = 0;
    trail.length = 0; rings.length = 0; pL.fill(0);
    enter("water");
  }

  // ---------- under clear water, until the water takes wing
  const T_LIFT = 3.3;
  function swayHalves(dt) { // they rest on the bed of the spring and stir with it
    for (const hf of halves) {
      const k = wet && Math.hypot(hf.x - lift.x, hf.y - lift.y) > liftR ? 1 : 0;
      spring(hf, hf.hx + k * Math.sin(t * 0.8 + hf.i * 2.1) * sc0 * 4, hf.hy + k * Math.sin(t * 0.6 + hf.i) * sc0 * 3, 2.4, dt);
      hf.rot = angTo(hf.rot, hf.rot0 + k * Math.sin(t * 0.7 + hf.i * 1.7) * 0.045, 1 - Math.exp(-dt * 4));
    }
  }
  function updWater(dt) {
    swayHalves(dt);
    const q = S(), n = Math.floor((q - 1.2) / 1.5);
    if (q > 1.2 && n !== hintN) { hintN = n; ring(W / 2, H * 0.47, 6, U * 0.2, 1.7, "190,238,250", 1.2); } // touch the water
    if (q > 4.4) startLift(W / 2, H * 0.47);
  }
  function startLift(x, y) { // it opens from wherever it was touched
    lift.x = x; lift.y = y; liftR = 0;
    liftEnd = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y)) + 40;
    ring(x, y, 4, U * 0.5, 1.2, "200,240,252", 1.6); burst(x, y, 16, U * 0.4, [3, 3, 2], 6); vib(12);
    enter("lift");
  }
  function hatch(i, dx, dy) { // a piece of the water takes wing
    const dd = Math.hypot(dx, dy) || 1;
    fst[i] = BORN; fwk[i] = t; fx[i] = fhx[i] * W; fy[i] = fhy[i] * H; fpr[i] = 0; fhd[i] = rnd(-0.6, 0.6);
    fvx[i] = (dx / dd) * U * 0.25 + rnd(-1, 1) * U * 0.1; fvy[i] = (dy / dd) * U * 0.25 - U * rnd(0.05, 0.3);
    if (R() < 0.5) spawn(fx[i], fy[i], rnd(-1, 1) * U * 0.08, rnd(-1, 1) * U * 0.08, rnd(0.5, 1), rnd(3, 6), 3, 2, U * 0.12);
  }
  function updLift(dt) {
    const q = S() / T_LIFT; liftR = liftEnd * Math.pow(Math.min(q, 1), 1.3);
    swayHalves(dt);
    const rr = liftR + 16;
    for (let i = 0; i < N; i++) if (fst[i] === UNBORN) {
      const dx = fhx[i] * W - lift.x, dy = fhy[i] * H - lift.y;
      if (q >= 1 || dx * dx + dy * dy < rr * rr) hatch(i, dx, dy);
    }
    if (R() < dt * 40) { const a = rnd(0, TAU); spawn(lift.x + Math.cos(a) * liftR, lift.y + Math.sin(a) * liftR, -Math.cos(a) * U * 0.14, -Math.sin(a) * U * 0.14 - U * 0.05, rnd(0.5, 1), rnd(3, 6), R() < 0.7 ? 3 : 2, 2, U * 0.2); }
    if (q >= 1) { wet = false; lastGrab = t; enter("apart"); }
  }

  // ---------- the two halves
  function updApart(dt) {
    const A = halves[0], B = halves[1];
    const d = Math.hypot(A.x - B.x, A.y - B.y), prox = 1 - smooth(sc0 * 55, U * 0.9, d);
    const auto = grab < 0 ? smooth(0, 1, (t - lastGrab - (everGrab ? 5 : 5.5)) / 4.5) : 0; // left alone, they find each other
    for (const hf of halves) {
      const o = halves[1 - hf.i];
      if (grab === hf.i) spring(hf, ptr.x + hf.gx, ptr.y + hf.gy, 20, dt);
      else {
        const pull = grab >= 0 ? prox * prox * 0.42 : 0;
        let tx = lerp(hf.hx, midX(), auto), ty = lerp(hf.hy, midY(), auto);
        tx += (o.x - tx) * pull; ty += (o.y - ty) * pull;
        spring(hf, tx, ty, grab >= 0 ? 6 : 3.2, dt);
      }
      hf.rot = angTo(hf.rot, hf.rot0 * (1 - Math.max(prox, auto)), 1 - Math.exp(-dt * 5));
      // one wing cannot fly: now and then it tries
      if (hf.hop < 0 && grab < 0 && auto < 0.02 && S() > hf.next) { hf.hop = 0; hf.next = S() + rnd(3, 4.2); }
      if (hf.hop >= 0) {
        hf.hop += dt; const q = hf.hop / 1.05;
        if (q >= 1) { hf.hop = -1; hf.flap = 1; hf.lift = 0; burstDust(hf, 5); }
        else { const env = Math.sin(Math.PI * q); hf.flap = 1 - 0.62 * Math.abs(Math.sin(q * TAU * 3)) * env; hf.lift = -sc0 * 9 * env * env; }
      } else if (grab === hf.i) { hf.flap = 1 - 0.3 * Math.abs(Math.sin(t * 9)) * prox; hf.lift = 0; }
      else { hf.flap = lerp(hf.flap, 1, 1 - Math.exp(-dt * 8)); hf.lift *= Math.exp(-dt * 8); }
    }
    if (d < sc0 * 58) { // close enough: they pull each other in
      grab = -1; joint = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }; joined = false; enter("join");
    }
  }
  function burstDust(hf, n) { const c = halfCentre(hf); for (let k = 0; k < n; k++) spawn(c[0] + rnd(-1, 1) * sc0 * 18, c[1] + sc0 * 30, rnd(-1, 1) * U * 0.05, -rnd(0.01, 0.06) * U, rnd(0.7, 1.3), rnd(3, 6), hf.sd < 0 ? 0 : 1, 1.5, 0); }
  function updJoin(dt) {
    if (!joined) {
      for (const hf of halves) { spring(hf, joint.x, joint.y, 22, dt); hf.rot = angTo(hf.rot, 0, 1 - Math.exp(-dt * 16)); hf.flap = lerp(hf.flap, 1, 1 - Math.exp(-dt * 12)); hf.lift *= Math.exp(-dt * 12); }
      if (S() > 0.36) {
        joined = true; hero.x = joint.x; hero.y = joint.y; hero.vx = hero.vy = 0; hero.sc = sc0;
        for (let k = 0; k < 30; k++) { const y = joint.y - rnd(0, 69) * sc0, s = R() < 0.5 ? -1 : 1; spawn(joint.x, y, s * U * rnd(0.05, 0.45), rnd(-0.12, 0.05) * U, rnd(0.6, 1.3), rnd(4, 9), R() < 0.7 ? 0 : 2, 3, 0); }
        ring(joint.x, joint.y + HCY * sc0, sc0 * 30, sc0 * 150, 0.9, "255,224,160", 2);
        beatPh = 0; vib([16, 40, 16]);
      }
      return;
    }
    spring(hero, midX(), midY(), 3.4, dt);
    beatPh += dt * 0.95; hero.beat = 0.035 * pulse(beatPh);
    if (S() > 1.7) { enter("warm"); ptr.up = t; }
  }
  // ---------- held, the heart warms
  function updWarm(dt) {
    spring(hero, midX(), midY(), 3.4, dt);
    const holding = ptr.down || keyHold;
    if (holding) warm += dt / 2.4;
    else if (t - Math.max(ptr.up, st0) > 4.5) warm += dt / 4.2; // nobody is holding it: it warms by itself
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
    if ((awake >= N * 0.36 && S() > 5.5) || S() > (byHand ? 16 : 11)) { // then its joy runs through all of them at once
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
    return { e: e, sc: sc, vs: vs, x: W / 2, y: lerp(lerp(H * 0.45 - HCY * scH, H * 0.47, e), H * 0.385, ev) + (1 - sG) * sc * 5, shrink: lerp(1, Math.sqrt(scB / scH) * 1.08, e) * lerp(1, 0.8, ev) };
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
  const T_BEAT = 1.0, N_BEAT = 4, T_OPEN = 2.8, T_FLAP = 2.7, T_VOY = 9.5;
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
    spring(hero, F.x, F.y, 5, dt); hero.hd = angTo(hero.hd, 0, 1 - Math.exp(-dt * 4)); hero.flap = sG;
    streaks(dt);
    if (voy >= 0.8) enter("land");
  }
  function streaks(dt) { // the night goes by
    if (camV > 20 && R() < dt * 30 * Math.min(1, camV / (H * 0.3))) spawn(rnd(0, W), -6, 0, camV * rnd(0.6, 1.1), 2.4, rnd(2, 4.5), R() < 0.5 ? 2 : 3, 0, 0);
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
    if (landed && t - landT > 2.4 && voy >= 1) { enter("home"); sigEl.classList.add("on"); againBtn.classList.add("on"); }
  }
  function updHome(dt) { sG = 1; homeLife(dt); heroHome(dt); }

  // ---------- every butterfly in the flock
  function updFlock(dt) {
    const voyOn = state === "voyage", landOn = state === "land" || state === "home";
    const formOn = state === "form" || state === "heart" || voyOn || state === "land", free = state === "swarm" || state === "form" || state === "heart" || state === "home";
    const F = formOn ? formation() : null, q = S();
    const gather = free && ptr.down && ptr.still > 0.45, stir = free && ptr.down && !gather, rr = U * 0.27;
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
      let tx, ty, w, z, hdT = 0, perch = false, calm = false, nr = 36;
      const rel = landOn && (state === "home" || q > frl[i]); // let go, to its own place on the moon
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
        tx = ptr.x + Math.cos(a) * r; ty = ptr.y - U * 0.04 + Math.sin(a) * r; w = 4.4; z = 0.6;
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
        tx = F.x + u * F.sc; ty = F.y + v * F.sc; w = 6.5; z = 1; hdT = ftl[i] + (fa1[i] - fa0[i]) * F.e; perch = true;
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
      if (rel && fpk[i] === 3 && (dx * dx + dy * dy < 81 || state === "home" || q > frl[i] + 3.4)) { melt(i); continue; }
      let ax = w * w * dx - 2 * w * z * fvx[i], ay = w * w * dy - 2 * w * z * fvy[i];
      const flut = U * 1.4 * loose * (perch ? clamp(Math.hypot(dx, dy) / (U * 0.14), calm ? 0.04 : 0.12, 1) : 1);
      ax += Math.sin(t * fn1[i] * 2.3 + fn2[i]) * flut; ay += Math.cos(t * fn1[i] * 1.9 + foa[i]) * flut;
      if (stir) { // move through them and they part, and are carried along
        const px = fx[i] - ptr.x, py = fy[i] - ptr.y, dd = Math.hypot(px, py) || 1;
        if (dd < rr) { let f = 1 - dd / rr; f *= f; ax += (px / dd) * f * U * 15 + ptr.vx * f * 7; ay += (py / dd) * f * U * 15 + ptr.vy * f * 7; }
      }
      fvx[i] += ax * dt; fvy[i] += ay * dt; fx[i] += fvx[i] * dt; fy[i] += fvy[i] * dt;
      const sp = Math.hypot(fvx[i], fvy[i]), near = perch && dx * dx + dy * dy < nr && sp < 46;
      fpr[i] = pr + ((near ? 1 : 0) - pr) * kp;
      if (near || sp < 10) fhd[i] = angTo(fhd[i], hdT, kh * 0.5); else fhd[i] = angTo(fhd[i], Math.atan2(fvy[i], fvx[i]) + Math.PI / 2, kh);
      // wings: quick in flight, slow breathing at rest (slower and wider afloat), and one beat as the heart's pulse passes
      fph[i] += dt * TAU * lerp(4.2 + fn1[i], calm ? 0.42 + fn1[i] * 0.1 : 0.3 + fn1[i] * 0.16, fpr[i]);
      let s = 1 - lerp(0.8, calm ? 0.58 : 0.24, fpr[i]) * (0.5 - 0.5 * Math.cos(fph[i]));
      if (perch && !rel && st === 2 && fpr[i] > 0.5) {
        if (beatT >= 0) { const b = (beatT - fr0[i] / 260) % T_BEAT; if (b > 0 && b < 0.32) s = Math.min(s, 1 - 0.66 * Math.sin((Math.PI * b) / 0.32)); }
        else if (G > 0.5) s = lerp(s, Math.min(s, 0.45 + 0.55 * sG), smooth(0.5, 1, G));
      }
      ffl[i] = s < FLMIN ? FLMIN : s > 1 ? 1 : s;
    }
  }

  // ---------- drawing
  function stamp(frame, row, k, x, y, hd, sx) { // sx narrows it: the wings lifting
    const need = k * 172 * DPR, m = need <= 36 ? MIPS[0] : need <= 76 ? MIPS[1] : MIPS[2], q = (k * DPR) / m.k;
    const c = Math.cos(hd) * q, s = Math.sin(hd) * q;
    ctx.setTransform(c * sx, s * sx, -s, c, x * DPR, y * DPR);
    ctx.drawImage(m.c, frame * m.cw, row * m.ch, m.cw, m.ch, CELL.x0 * m.k, CELL.y0 * m.k, m.cw, m.ch);
  }
  function sleepA(i) { // a sleeping heart: faint, brighter near the butterfly's light
    let a = (0.09 + 0.11 * (0.5 + 0.5 * Math.sin(t * fn1[i] * 0.8 + fn2[i]))) * (0.6 + 0.7 * hero.born);
    if (hero.born > 0) { const hr = U * 0.5, dd = Math.hypot(fx[i] - hero.x, fy[i] - hero.y); if (dd < hr) a += 0.5 * hero.born * Math.pow(1 - dd / hr, 2); }
    return Math.min(1, a);
  }
  function drawFlock() {
    const landOn = state === "land" || state === "home", q = S();
    const shrink = state === "heart" || state === "voyage" || state === "land" ? formation().shrink : 1;
    let busy = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < N; i++) { // the sleeping ones: plain copies
      if (fst[i] !== 0) { busy = true; continue; }
      const c = SLEEP.cells[fsb[i]];
      ctx.globalAlpha = sleepA(i); ctx.drawImage(SLEEP.c, c.x, (fwc[i] - 6) * SLEEP.h, c.w, c.h, Math.round(fx[i] * DPR - c.w / 2), Math.round(fy[i] * DPR - c.oy), c.w, c.h);
    }
    if (busy) {
      for (let i = 0; i < N; i++) {
        const st = fst[i];
        if (st === 1) { // waking: the water in it warms to its own colour as it opens
          const w = clamp((t - fwk[i]) / WAKE, 0, 1), fr = Math.round(easeIO(w) * (FRAMES - 1)), k = flockK * fsz[i] * lerp(0.92, 1, w), a = lerp(0.45, 1, w);
          if (fcol[i] !== fwc[i] && w < 0.98) { ctx.globalAlpha = a * (1 - w); stamp(fr, fwc[i], k, fx[i], fy[i], 0, 1); ctx.globalAlpha = a * Math.min(1, w * 1.6); } else ctx.globalAlpha = a;
          stamp(fr, fcol[i], k, fx[i], fy[i], 0, 1);
        } else if (st === BORN) { // out of the water, the colour of water
          const g = clamp((t - fwk[i]) / 0.4, 0, 1);
          ctx.globalAlpha = g; stamp(FRAMES - 1, fwc[i], flockK * fsz[i] * lerp(0.35, 1, easeOut(g)), fx[i], fy[i], fhd[i], ffl[i]);
        } else if (st === FOLD) {
          const w = clamp((t - fwk[i]) / FOLD_T, 0, 1);
          ctx.globalAlpha = lerp(1, sleepA(i), w); stamp(Math.round((1 - easeIO(w)) * (FRAMES - 1)), fwc[i], flockK * fsz[i] * lerp(1, 0.92, w), fx[i], fy[i], fhd[i], lerp(ffl[i], 1, Math.min(1, w * 4)));
        }
      }
      let la = 1; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = !coarse;
      for (let i = 0; i < N; i++) if (fst[i] === 2) {
        const sh = i < Nf ? lerp(1, shrink, fpr[i]) : 1;
        let k = flockK * fsz[i], a = 1;
        if (landOn) { // on the moon the far ones are small and soft
          const b = state === "home" ? 1 : smooth(0, 2.4, q - frl[i]);
          k *= lerp(sh, fds[i], b); if (fpk[i] === 0) a = lerp(1, 0.42 + 0.5 * fds[i], b);
        } else k *= sh;
        if (a !== la) { ctx.globalAlpha = a; la = a; }
        stamp(FRAMES - 1, fcol[i], k, fx[i], fy[i], fhd[i], ffl[i]);
      }
    }
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function drawHalf(g, hf) {
    const c = halfCentre(hf), im = HALFC[hf.i];
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.56;
    g.drawImage(hf.sd < 0 ? HAZE_GOLD : HAZE_ROSE, c[0] - sc0 * 74, c[1] + hf.lift - sc0 * 74, sc0 * 148, sc0 * 148);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.save(); g.translate(hf.x, hf.y + hf.lift); g.rotate(hf.rot); g.scale(hf.flap / DPR, 1 / DPR); g.drawImage(im.c, -im.ox, -im.oy); g.restore();
  }
  function heroSprite() { // its wings and its body apart, so the wings can narrow without the body
    const hk = flockK * 4.6 * DPR, lw = Math.max(1.5, 0.9 / (flockK * 4.6));
    const mk = function (body) {
      const c = document.createElement("canvas"); c.width = Math.ceil(CELL.w * hk); c.height = Math.ceil(CELL.h * hk);
      const g = c.getContext("2d"); g.translate(-CELL.x0 * hk, -CELL.y0 * hk); g.scale(hk, hk);
      if (body) drawBody(g, 1, lw, false);
      else drawButterfly(g, { palL: PAL[0], palR: PAL[3], open: 1, flap: 1, detail: 2, vein: 1, pearl: 1, lw: lw, letters: 0, fill: 0, nobody: true });
      return c;
    };
    HEROC = { w: mk(false), b: mk(true), k: hk };
  }
  function drawHero() {
    const h = hero, cy = h.y + h.lift + HCY * h.sc * (1 - h.open);
    ctx.globalCompositeOperation = "lighter";
    const gr = h.sc * lerp(104, 150, h.open) * (1 + h.beat * 3);
    ctx.globalAlpha = 0.5 * h.glow; ctx.drawImage(HAZE_DUO, h.x - gr * 1.05, cy - gr, gr * 2.1, gr * 2);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    if (h.open >= 1 && h.vein >= 1 && h.pearl >= 1 && h.letters < 0.01 && h.fill < 0.01 && !h.beat && h.sc <= flockK * 4.6 * 1.15) {
      if (!HEROC) heroSprite();
      const q = (h.sc * DPR) / HEROC.k, c = Math.cos(h.hd) * q, s = Math.sin(h.hd) * q, X = h.x * DPR, Y = (h.y + h.lift) * DPR, ox = CELL.x0 * HEROC.k, oy = CELL.y0 * HEROC.k;
      ctx.setTransform(c * h.flap, s * h.flap, -s, c, X, Y); ctx.drawImage(HEROC.w, ox, oy);
      ctx.setTransform(c, s, -s, c, X, Y); ctx.drawImage(HEROC.b, ox, oy);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      return;
    }
    ctx.save(); ctx.translate(h.x, h.y + h.lift); ctx.rotate(h.hd); ctx.scale(h.sc, h.sc);
    if (h.beat) { const k = 1 + h.beat; ctx.translate(0, HCY); ctx.scale(k, k); ctx.translate(0, -HCY); }
    drawButterfly(ctx, { palL: PAL[0], palR: PAL[3], open: h.open, flap: h.flap, detail: 2, vein: h.vein, pearl: h.pearl, lw: Math.max(1.5, 0.9 / h.sc), letters: h.letters, fill: h.fill });
    ctx.restore();
  }
  function drawHints() {
    if (state === "apart" && !everGrab) { // a dotted path from one half to the other
      const a = clamp((S() - 1.4) / 1.2, 0, 1) * (1 - smooth(0, 1, (t - lastGrab - 5.5) / 1.5));
      if (a > 0.01) {
        const p0 = halfCentre(halves[0]), p1 = halfCentre(halves[1]), mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, dx = p1[0] - p0[0], dy = p1[1] - p0[1];
        const cx = mx + dy * 0.22, cy = my - dx * 0.22, n = Math.max(8, Math.round(Math.hypot(dx, dy) / 13));
        const P = (q) => [(1 - q) * (1 - q) * p0[0] + 2 * (1 - q) * q * cx + q * q * p1[0], (1 - q) * (1 - q) * p0[1] + 2 * (1 - q) * q * cy + q * q * p1[1]];
        ctx.fillStyle = "#f0c76a";
        for (let k = 2; k < n - 1; k++) { const p = P(k / n); ctx.globalAlpha = 0.3 * a; ctx.beginPath(); ctx.arc(p[0], p[1], 1.3, 0, TAU); ctx.fill(); }
        const q = (S() * 0.42) % 1, p = P(0.1 + 0.8 * easeIO(q));
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = a * Math.sin(Math.PI * q); ctx.drawImage(DOTS[0], p[0] - 13, p[1] - 13, 26, 26);
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    }
    if (state === "warm" && warm < 0.12) { // a ring closing on the heart: hold it
      const a = smooth(0, 0.8, S()) * (1 - warm / 0.12), q = (S() * 0.55) % 1;
      ctx.strokeStyle = "#f0c76a"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55 * a * Math.sin(Math.PI * q);
      ctx.beginPath(); ctx.arc(hero.x, hero.y + HCY * sc0, sc0 * lerp(112, 58, easeOut(q)), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  function updParticles(dt) {
    for (let i = 0; i < PM; i++) {
      if (pL[i] <= 0) continue;
      pA[i] += dt; if (pA[i] >= pL[i]) { pL[i] = 0; continue; }
      const k = Math.exp(-pD[i] * dt); pVX[i] *= k; pVY[i] = pVY[i] * k + pG[i] * dt; pX[i] += pVX[i] * dt; pY[i] += pVY[i] * dt;
    }
  }
  function drawParticles() {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < PM; i++) {
      if (pL[i] <= 0) continue;
      const q = pA[i] / pL[i], s = pS[i];
      if (pK[i] < KH) { ctx.globalAlpha = Math.pow(1 - q, 1.4) * (0.65 + 0.35 * Math.sin(pA[i] * 23 + i)); ctx.drawImage(DOTS[pK[i]], pX[i] - s, pY[i] - s, s * 2, s * 2); }
    }
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < PM; i++) {
      if (pL[i] <= 0 || pK[i] < KH) continue;
      const q = pA[i] / pL[i], s = pS[i] * (0.6 + 0.4 * smooth(0, 0.25, q)), x = pX[i] + Math.sin(pA[i] * 2.2 + i) * 5;
      ctx.globalAlpha = 0.85 * smooth(0, 0.15, q) * (1 - smooth(0.6, 1, q)); ctx.drawImage(HEARTS[pK[i] - KH], x - s / 2, pY[i] - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
  function drawTrail() {
    if (hero.open < 1 || trail.length < 2) return;
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.strokeStyle = "#ffd88a";
    for (let k = 1; k < trail.length; k++) {
      const a = trail[k - 1], b = trail[k], q = 1 - (t - b[2]) / 0.7; if (q <= 0) continue;
      ctx.globalAlpha = 0.3 * q * q; ctx.lineWidth = hero.sc * 9 * q; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  function drawStars() { // in flight they fall past, the near ones fastest
    ctx.fillStyle = "#fff3e2";
    const span = H + 40;
    for (let k = 0; k < stars.length; k++) {
      const s = stars[k], y = mod(s.y * span + cam * s.d, span) - 20, len = Math.min(70, camV * s.d * 0.05);
      ctx.globalAlpha = (0.18 + 0.5 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph))) * (0.45 + 0.55 * s.d);
      if (len > 1.5) ctx.fillRect(s.x * W - s.s * 0.4, y - len, s.s * 0.8, len + s.s); else ctx.fillRect(s.x * W - s.s / 2, y - s.s / 2, s.s, s.s);
    }
    ctx.globalAlpha = 1;
  }
  function moonGlow(g, M) { // all round it while it is small in the sky, and only along its edge once it is the ground
    const e = M.e, r = M.r;
    g.globalCompositeOperation = "lighter";
    if (e < 0.8) { const gr = r * lerp(3.6, 1.7, smooth(0, 0.6, e)); g.globalAlpha = 0.55 * (1 - smooth(0.45, 0.8, e)); g.drawImage(HAZE_MOON, M.x - gr, M.y - gr, gr * 2, gr * 2); }
    if (e > 0.45) { g.globalAlpha = 0.55 * smooth(0.45, 0.8, e); g.drawImage(HAZE_MOON, M.x - r * 1.1, M.top - r * 0.22, r * 2.2, r * 0.56); }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  }
  function drawMoon() {
    const M = HF.M;
    if (voy < 1) { moonGlow(ctx, M); moonBody(ctx, M); return; }
    if (!MOONC) { // it will not move again: one picture of it
      const y0 = Math.max(0, Math.round(Math.floor(M.top - M.r * 0.24) * DPR));
      MOONC = document.createElement("canvas"); MOONC.width = cv.width; MOONC.height = Math.max(1, cv.height - y0); MOONC.y0 = y0;
      const g = MOONC.getContext("2d"); g.setTransform(DPR, 0, 0, DPR, 0, -y0); moonGlow(g, M); moonBody(g, M);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(MOONC, 0, MOONC.y0); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function moonBody(g, M) {
    const e = M.e, r = M.r;
    const gr = g.createRadialGradient(M.x - r * 0.2, M.y - r * 0.7, r * 0.04, M.x - r * 0.05, M.y - r * 0.3, r * 1.32); // lit from above
    gr.addColorStop(0, "#fffaf0"); gr.addColorStop(0.28, "#f3e8d4"); gr.addColorStop(0.6, "#bcaaa9"); gr.addColorStop(1, "#4d3c52");
    g.save(); g.beginPath(); g.arc(M.x, M.y, r, 0, TAU); g.fillStyle = gr; g.fill(); g.clip();
    for (let k = 0; k < CRATERS.length; k++) {
      const c = CRATERS[k], rx = c[2] * r; if (rx < 0.9) continue;
      const X = M.x + c[0] * r, Y = M.y - Math.sqrt(1 - c[0] * c[0]) * r + c[1] * r;
      if (Y - rx > H || X + rx < 0 || X - rx > W) continue;
      const ry = rx * lerp(0.86, 0.42, e), rot = Math.asin(c[0]) * e;
      g.fillStyle = "rgba(74,56,84,.17)"; g.beginPath(); g.ellipse(X, Y, rx, ry, rot, 0, TAU); g.fill();
      if (rx > 2.5) { // the near lip catches the light, the far one keeps its shadow
        g.lineWidth = Math.max(0.7, rx * 0.06);
        g.strokeStyle = "rgba(52,36,62,.2)"; g.beginPath(); g.ellipse(X, Y, rx, ry, rot, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        g.strokeStyle = "rgba(255,251,240,.26)"; g.beginPath(); g.ellipse(X, Y, rx, ry, rot, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
      }
    }
    if (e > 0.25) { // further from the light it falls away into the night
      const y0 = M.top + (H - M.top) * 0.16, sg = g.createLinearGradient(0, y0, 0, H);
      sg.addColorStop(0, "rgba(14,7,14,0)"); sg.addColorStop(1, "rgba(14,7,14," + (0.88 * smooth(0.25, 1, e)).toFixed(3) + ")");
      g.fillStyle = sg; g.fillRect(0, y0, W, H - y0);
    }
    g.restore();
    g.strokeStyle = "rgba(255,252,244,.55)"; g.lineWidth = clamp(r * 0.03, 0.8, 1.6); g.beginPath(); g.arc(M.x, M.y, r - 0.5, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
  }
  // where the water has let go: an opening whose edge wavers like any water's
  function edgeR(a) { return liftR * (1 + 0.035 * Math.sin(a * 5 + t * 1.7) + 0.022 * Math.sin(a * 9 - t * 2.6)) + 5 * Math.min(1, liftR / 40) * Math.sin(a * 14 + t * 3.1); }
  function edgePath() {
    const E = new Path2D();
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * TAU, r = edgeR(a), x = lift.x + Math.cos(a) * r, y = lift.y + Math.sin(a) * r;
      if (k) E.lineTo(x, y); else E.moveTo(x, y);
    }
    E.closePath(); return E;
  }
  function drawWater(E) { // Salsabil: a pure, clear spring. Mostly light, and a faint cool body so it reads as water
    const g = wctx, w = WL.width, h = WL.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    g.drawImage(SEA, 0, 0);
    g.setTransform(ws, 0, 0, ws, 0, 0);
    drawHalf(g, halves[0]); drawHalf(g, halves[1]); // what lies in it, under its light
    g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 2; k++) { // two nets of light sliding across each other
      const T = k ? cauT2 : cauT1, ox = mod((k ? -15.75 : 15.6) * t * ws, T), oy = mod((k ? 14 : 6) * t * ws, T);
      g.setTransform(1, 0, 0, 1, ox, oy); g.globalAlpha = k ? 0.2 : 0.28; g.fillStyle = k ? cau2 : cau1; g.fillRect(-ox, -oy, w, h);
    }
    g.setTransform(ws, 0, 0, ws, 0, 0); g.globalAlpha = 1;
    for (let k = 0; k < 5; k++) { // soft shafts of light from above
      const x0 = mod(k * 0.23 + t * 0.01 * (k % 2 ? 1 : -1), 1) * W * 1.3 - W * 0.15, bw = 30 + ((k * 37) % 60), fl = 0.6 + 0.4 * Math.sin(t * 0.7 + k * 1.9);
      const lg = g.createLinearGradient(0, 0, 0, H * 0.85); lg.addColorStop(0, "rgba(235,250,255," + (0.15 * fl).toFixed(3) + ")"); lg.addColorStop(1, "rgba(235,250,255,0)");
      g.fillStyle = lg; g.beginPath(); g.moveTo(x0, -10); g.lineTo(x0 + bw, -10); g.lineTo(x0 + bw - 110, H); g.lineTo(x0 - 110, H); g.closePath(); g.fill();
    }
    for (const m of motes) { // tiny motes of light hanging in it, flashing as they turn
      const x = mod(m.x + t * m.dr, 1) * W + Math.sin(t * 0.6 + m.ph) * 10, y = m.y * H + Math.sin(t * 0.45 + m.ph * 2) * 6;
      const a = 0.2 + 0.8 * Math.pow(Math.abs(Math.cos(t * m.sp + m.ph)), 6), r = m.s * (0.9 + 1.7 * a);
      g.globalAlpha = 0.1 + 0.5 * a; g.drawImage(DOTS[2], x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.strokeStyle = "rgba(235,250,255,.55)"; g.lineWidth = 1;
    for (const b of bubs) { // bubbles, and now and then one shaped like a heart
      const x = b.x * W + Math.sin(t * 1.3 + b.ph) * 6, y = (1 - mod(t * b.v + b.o, 1)) * (H + 20) - 10;
      if (b.ph < 1.9) { const k = (b.r * 3.4) / 88; g.save(); g.translate(x, y + 41 * k); g.scale(k, k); g.lineWidth = 1 / k; g.stroke(HEART); g.restore(); continue; }
      g.beginPath(); g.arc(x, y, b.r, 0, TAU); g.stroke();
    }
    g.globalCompositeOperation = "lighter"; // ripples on its surface
    for (let k = 0; k < rings.length; k++) {
      const o = rings[k], q = (t - o.t0) / o.dur; if (q >= 1) continue;
      g.strokeStyle = "rgba(" + o.rgb + "," + (0.5 * Math.pow(1 - q, 1.6)).toFixed(3) + ")"; g.lineWidth = o.lw; g.beginPath(); g.arc(o.x, o.y, lerp(o.r0, o.r1, easeOut(q)), 0, TAU); g.stroke();
    }
    g.globalCompositeOperation = "source-over";
    if (!E) return;
    g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.fill(E); g.globalCompositeOperation = "source-over"; // the hole where it has taken wing
    g.lineJoin = "round"; // and round the hole a soft glow, a crisp bright edge, and glints where the light catches
    g.strokeStyle = "rgba(150,228,250,.3)"; g.lineWidth = 8; g.stroke(E);
    g.strokeStyle = "rgba(250,254,255,.95)"; g.lineWidth = 1.5; g.stroke(E);
    g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 16; k++) {
      const a = k * 0.3927 + t * 0.07 * ((k % 3) - 1), gl = Math.pow(Math.max(0, Math.sin(a * 7 + t * 2.6 + k)), 10);
      if (gl > 0.05) { const r = edgeR(a); g.globalAlpha = 0.9 * gl; g.drawImage(DOTS[2], lift.x + Math.cos(a) * r - 8, lift.y + Math.sin(a) * r - 8, 16, 16); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }
  function drawHome() {
    if (homeVis <= 0.01) return;
    const hs = HF.hs, fill = homeFill, glow = homeGlow * (0.88 + 0.12 * Math.min(1, pulse(t * 0.8)));
    ctx.globalCompositeOperation = "lighter"; // its light on the ground: the water's cool glow, and the warm doorway
    if (fill > 0.01) { ctx.globalAlpha = 0.6 * fill; ctx.drawImage(HAZE_AQUA, HF.x - 130 * hs, HF.y - 26 * hs, 260 * hs, 56 * hs); }
    if (glow > 0.01) {
      ctx.globalAlpha = 0.7 * glow; ctx.drawImage(HAZE_WARM, HF.x - 52 * hs, HF.y - 12 * hs, 104 * hs, 54 * hs);
      const p = homePt(0, -100); ctx.globalAlpha = 0.34 * glow; ctx.drawImage(HAZE_GOLD, p[0] - 70 * hs, p[1] - 70 * hs, 140 * hs, 140 * hs);
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(HF.x, HF.y); ctx.transform(1, 0, HF.c, HF.d, 0, 0); ctx.scale(hs, hs);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (fill < 1) { // a dotted outline waits for the water, as the first heart once waited to be drawn
      ctx.setLineDash([0.1, 5.5]); ctx.strokeStyle = "rgba(204,244,253," + (0.8 * homeVis * (1 - 0.7 * fill)).toFixed(3) + ")"; ctx.lineWidth = 1.7; ctx.stroke(HOME); ctx.setLineDash([]);
    }
    if (fill > 0.003) {
      const lv = lerp(3, -158, fill), wave = (x) => lv + 1.6 * Math.sin(x * 0.16 + t * 3.1) + 1.1 * Math.sin(x * 0.07 - t * 2.2);
      ctx.save();
      if (fill < 1) { ctx.beginPath(); ctx.moveTo(-92, 10); for (let x = -92; x <= 92; x += 6) ctx.lineTo(x, wave(x)); ctx.lineTo(92, 10); ctx.closePath(); ctx.clip(); } // it fills from the ground up
      ctx.save(); ctx.clip(HOME);
      ctx.fillStyle = "rgba(5,38,56,.42)"; ctx.fillRect(-84, -160, 168, 168);
      ctx.globalCompositeOperation = "lighter";
      let g = ctx.createLinearGradient(0, -152, 0, 0); g.addColorStop(0, "rgba(176,240,251,.3)"); g.addColorStop(0.5, "rgba(104,208,234,.2)"); g.addColorStop(1, "rgba(64,180,224,.34)");
      ctx.fillStyle = g; ctx.fillRect(-84, -160, 168, 168);
      ctx.save(); // the two nets of light, slid across in whole pixels
      for (let k = 0; k < 2; k++) {
        const o = hcau[k], v = hs * DPR * (k ? 0.8 : 0.55), ox = Math.round(mod((k ? -6 : 9) * t * v, o.T)), oy = Math.round(mod((k ? 6 : 4) * t * v, o.T));
        ctx.setTransform(1, 0, 0, 1, ox, oy); ctx.globalAlpha = k ? 0.4 : 0.55; ctx.fillStyle = o.p;
        ctx.fillRect((HF.x - 92 * hs) * DPR - ox, (HF.y - 168 * hs) * DPR - oy, 184 * hs * DPR, 180 * hs * DPR);
      }
      ctx.restore();
      g = ctx.createLinearGradient(-60, 0, -34, 0); g.addColorStop(0, "rgba(255,255,255,.28)"); g.addColorStop(1, "rgba(255,255,255,0)"); // a sheen, as on anything wet
      ctx.fillStyle = g; ctx.fillRect(-60, -73, 26, 70);
      ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(-57, -84); ctx.lineTo(-10, -130); ctx.stroke();
      ctx.strokeStyle = "rgba(235,250,255,.62)"; ctx.lineWidth = 0.7;
      for (const b of hbub) { ctx.beginPath(); ctx.arc(b.x + Math.sin(t * 1.3 + b.ph) * 3, -mod(t * b.v + b.o, 150), b.r, 0, TAU); ctx.stroke(); }
      ctx.globalCompositeOperation = "source-over";
      if (fill < 1) { ctx.strokeStyle = "rgba(250,254,255,.9)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-92, wave(-92)); for (let x = -86; x <= 92; x += 6) ctx.lineTo(x, wave(x)); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = "rgba(150,228,250,.34)"; ctx.lineWidth = 5; ctx.stroke(HOME); // a soft glow and a crisp bright edge
      ctx.strokeStyle = "rgba(250,254,255,.92)"; ctx.lineWidth = 1.3; ctx.stroke(HOME);
      ctx.restore();
    }
    const fa = smooth(0.55, 1, fill);
    if (fa > 0.01) { // a door, two windows and a heart under the roof; the light inside is theirs
      if (glow > 0.01) {
        const ga = (0.94 * glow).toFixed(3);
        let g = ctx.createLinearGradient(0, -52, 0, 0); g.addColorStop(0, "rgba(255,232,158," + ga + ")"); g.addColorStop(1, "rgba(255,186,104," + ga + ")");
        ctx.fillStyle = g; ctx.fill(DOOR); ctx.fill(WINL); ctx.fill(WINR);
        ctx.save(); ctx.translate(0, -88); ctx.scale(0.36, 0.36);
        g = ctx.createLinearGradient(-44, 0, 44, 0);
        g.addColorStop(0, "rgba(255,226,140," + ga + ")"); g.addColorStop(0.5, "rgba(246,196,92," + ga + ")"); g.addColorStop(0.5, "rgba(244,84,120," + ga + ")"); g.addColorStop(1, "rgba(255,138,164," + ga + ")");
        ctx.fillStyle = g; ctx.fill(HEART); ctx.restore();
      }
      ctx.strokeStyle = "rgba(244,253,255," + (0.72 * fa).toFixed(3) + ")"; ctx.lineWidth = 1.1;
      ctx.stroke(DOOR); ctx.stroke(WINL); ctx.stroke(WINR);
      ctx.beginPath(); ctx.moveTo(-38, -52); ctx.lineTo(-38, -30); ctx.moveTo(-47, -41); ctx.lineTo(-29, -41); ctx.moveTo(38, -52); ctx.lineTo(38, -30); ctx.moveTo(29, -41); ctx.lineTo(47, -41); ctx.stroke();
      ctx.save(); ctx.translate(0, -88); ctx.scale(0.36, 0.36); ctx.lineWidth = 3; ctx.stroke(HEART); ctx.restore();
      ctx.fillStyle = "rgba(255,255,255," + (0.8 * fa).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(7.5, -17, 1.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function draw(dt) {
    HF = homeFrame();
    if (wlOn !== wet) { wlOn = wet; WL.style.display = wet ? "block" : "none"; }
    const E = wet && liftR > 0 ? edgePath() : null;
    if (wet) { drawWater(E); if (!E) return; } // whole, the water hides everything else
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(BG, 0, 0); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); // the night
    drawStars(); drawMoon();
    if (wet) { drawHalf(ctx, halves[0]); drawHalf(ctx, halves[1]); } // as they are in air, for the opening to show
    // a little warm light wherever the butterfly is
    if (hero.born > 0) {
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.24 * hero.born; ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(WARMC, Math.round(hero.x * DPR - WARMC.width / 2), Math.round(hero.y * DPR - WARMC.width / 2));
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
    if (formed) {
      halo = clamp(halo + dt * (state === "land" || state === "home" ? -0.45 : 0.5), 0, 1);
      if (halo > 0.005) {
        const F = formation(), r = F.sc * lerp(64, 90, F.e) * (1 + (beatT >= 0 ? 0.06 * pulse(beatT / T_BEAT) : 0)), cy = F.y + HCY * F.sc * (1 - F.e);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.3 * halo;
        ctx.drawImage(HAZE_PAIR, F.x - r * 1.25, cy - r, r * 2.5, r * 2);
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    }
    drawHome();
    drawFlock();
    for (let k = rings.length - 1; k >= 0; k--) {
      const g = rings[k], q = (t - g.t0) / g.dur; if (q >= 1) { rings.splice(k, 1); continue; }
      ctx.globalCompositeOperation = "lighter"; const a = Math.pow(1 - q, 1.6), rr = lerp(g.r0, g.r1, easeOut(q));
      ctx.beginPath(); ctx.arc(g.x, g.y, rr, 0, TAU);
      ctx.strokeStyle = "rgba(" + g.rgb + "," + (0.12 * a) + ")"; ctx.lineWidth = g.lw * 7; ctx.stroke();
      ctx.strokeStyle = "rgba(" + g.rgb + "," + (0.5 * a) + ")"; ctx.lineWidth = g.lw; ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    drawTrail();
    if (!wet) { if (state === "apart" || (state === "join" && !joined)) { drawHalf(ctx, halves[0]); drawHalf(ctx, halves[1]); } else drawHero(); }
    drawParticles();
    drawHints();
  }
  // ---------- the loop
  function tick(dt) {
    // the pointer's speed, smoothed; staying still is its own gesture
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 14);
      ptr.vx += ((ptr.x - ptr.px) / dt - ptr.vx) * k; ptr.vy += ((ptr.y - ptr.py) / dt - ptr.vy) * k; ptr.px = ptr.x; ptr.py = ptr.y; ptr.sp = Math.hypot(ptr.vx, ptr.vy);
      if (ptr.down) { if (ptr.sp < U * 0.16) ptr.still += dt; else if (ptr.sp > U * 0.4) ptr.still = 0; }
    }
    HF = homeFrame();
    if (state === "water") updWater(dt);
    else if (state === "lift") updLift(dt);
    else if (state === "apart") updApart(dt);
    else if (state === "join") updJoin(dt);
    else if (state === "warm") updWarm(dt);
    else if (state === "open") updOpen(dt);
    else if (state === "lead") updLead(dt);
    else if (state === "wave") updWave(dt);
    else if (state === "swarm") updSwarm(dt);
    else if (state === "form") updForm(dt);
    else if (state === "heart") updHeart(dt);
    else if (state === "voyage") updVoyage(dt);
    else if (state === "land") updLand(dt);
    else if (state === "home") updHome(dt);
    { const c = H * 1.4 * easeIO(voy); camV = dt > 0 ? Math.max(0, (c - cam) / dt) : 0; cam = c; } // how far the night has fallen past
    updFlock(dt); updParticles(dt);
    if (hero.open >= 1 && state !== "open") { const b = trail[trail.length - 1]; if (!b || Math.hypot(hero.x - b[0], hero.y - b[1]) > 3) trail.push([hero.x, hero.y, t]); while (trail.length && t - trail[0][2] > 0.7) trail.shift(); }
    if (R() < dt * 5) spawn(rnd(0, W), rnd(0, H), rnd(-1, 1) * U * 0.01, -U * rnd(0.005, 0.03), rnd(3, 6), rnd(1.5, 3.5), R() < 0.7 ? 0 : 2, 0, 0);
  }
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!last) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now; t += dt;
    if (!W) { resize(); if (!W) return; reset(); }
    tick(dt);
    draw(dt);
    pace(raw, now);
  }
  // If the device cannot keep up, draw fewer pixels rather than drop frames. If two steps down change nothing, it was
  // never the pixels (a display held to thirty frames a second, say): put them back and leave it alone. One late
  // frame now and then is not a reason; a steady share of them is.
  function pace(raw, now) {
    if (!adapt || raw > 0.25) return;
    if (!hold) hold = now + 2000;
    if (now < hold) { pN = pSum = pLate = 0; return; }
    pN++; pSum += Math.min(raw, 0.05); if (raw > 0.022) pLate++;
    if (pN < 75) return;
    const mean = pSum / pN, late = pLate / pN; pN = pSum = pLate = 0;
    if (pPrev) { // the step just taken: did it help?
      if (mean > pPrev * 0.93) { if (++pStrikes >= 2) { dprCap = pBase; adapt = false; resize(); return; } }
      else { pStrikes = 0; pBase = 0; }
      pPrev = 0;
    }
    if (late < 0.15) return;
    if (DPR > 0.72) { if (!pBase) pBase = dprCap; pPrev = mean; dprCap = Math.max(0.7, DPR * (late > 0.6 ? 0.72 : 0.84)); hold = now + 500; resize(); }
    else coarse = true; // as small as it goes: the flock is drawn unsmoothed too
  }
  if (document.fonts && document.fonts.load) document.fonts.load("30px " + FONT).then(function () { if (!dead && W) halfSprites(); }, function () {});
  resize(); if (W) reset();
  raf = requestAnimationFrame(frame);

  return function () {
    dead = true; cancelAnimationFrame(raf);
    for (const l of listeners) l[0].removeEventListener(l[1], l[2], l[3]);
  };
}
