// ChaptOS teaser — "Loose Ends". 1080×1920, a pure function of time: window.seek(t) paints frame t
// from nothing. No transitions, timers or rAF in render mode; all variation is seeded (mulberry32).
// Story: a pen draws a tally; the page fills with a chapter's loose marks; a gold thread pulls them
// into one ordered line; the line coils into the ChaptOS mark; the last two marks become its eyes.
(function () {
  var W = 1080, H = 1920, C = TL.c;
  var cv = document.getElementById("c"); cv.width = W; cv.height = H;
  var ctx = cv.getContext("2d");

  // palettes (all dark grounds): ground / marks / the one accent. ?pal=<key> picks one
  var PALS = {
    gold:  [[20, 17, 13], [241, 232, 216], [217, 180, 90]],    // ink & gold (v1)
    coral: [[14, 18, 32], [230, 233, 242], [236, 124, 96]],    // midnight & coral
    sage:  [[12, 20, 17], [236, 230, 214], [150, 205, 172]],   // forest & mint
    lilac: [[20, 15, 26], [237, 230, 242], [185, 163, 240]],   // plum & lilac
    red:   [[16, 16, 16], [236, 236, 236], [255, 92, 56]],     // graphite & vermilion
    // white grounds: marks in warm ink, the mark's face in ink
    wgold:  [[250, 249, 246], [30, 26, 21], [214, 166, 58], 1],
    wcoral: [[250, 249, 246], [30, 26, 21], [232, 106, 76], 1],
    wblue:  [[250, 249, 246], [30, 26, 21], [52, 92, 230], 1],
    // the app's own mark: #FFE5A0 face, #26211B outline/eyes/smile; the thread is a deeper butter so it reads on white
    app:    [[250, 249, 246], [38, 33, 27], [227, 178, 60], 1, [255, 229, 160]],
  };
  var Q = new URLSearchParams(location.search), PAL = PALS[Q.get("pal")] || PALS.app;
  var INK = PAL[0], CREAM = PAL[1], GOLD = PAL[2], LIGHT = !!PAL[3], FACE = LIGHT ? CREAM : INK, FILL = PAL[4] || GOLD, OUTLINED = !!PAL[4];
  if (Q.get("line")) TL.line = Q.get("line");
  var rgb = function (c) { return "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")"; };
  var mix = function (a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };

  // ── math ──
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var clamp = function (x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.min(b, Math.max(a, x)); };
  var lerp = function (a, b, u) { return a + (b - a) * u; };
  var prog = function (t, a, d) { return clamp((t - a) / d); };
  var eio = function (u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  var eo = function (u) { return 1 - Math.pow(1 - u, 3); };
  var eo5 = function (u) { return 1 - Math.pow(1 - u, 5); };
  var ei = function (u) { return u * u * u; };
  var expoIO = function (u) { return u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2; };
  var back = function (u, k) { k = k || 1.5; var c3 = k + 1; return 1 + c3 * Math.pow(u - 1, 3) + k * Math.pow(u - 1, 2); };
  var logLerp = function (a, b, u) { return Math.exp(lerp(Math.log(a), Math.log(b), u)); };
  // 1D value noise, seeded
  var NT = (function () { var r = mulberry32(99), a = []; for (var i = 0; i < 512; i++) a.push(r() * 2 - 1); return a; })();
  function vn(x) { var i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return lerp(NT[i & 511], NT[(i + 1) & 511], s); }

  // ── pen strokes: dense points + per-point width; a glyph is a list of strokes ──
  function cr(pts, steps) {
    steps = steps || 12; var out = [], n = pts.length;
    var P = function (i) { return pts[Math.max(0, Math.min(n - 1, i))]; };
    for (var i = 0; i < n - 1; i++) {
      var p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      for (var s = 0; s < steps; s++) {
        var u = s / steps, u2 = u * u, u3 = u2 * u, q = [];
        for (var d = 0; d < 2; d++) q.push(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3));
        out.push(q);
      }
    }
    out.push(pts[n - 1]); return out;
  }
  function resample(pts, step) {
    var out = [pts[0]], acc = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = out[out.length - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
      while (d >= step) { var u = step / d; a = [a[0] + dx * u, a[1] + dy * u]; out.push(a); dx = b[0] - a[0]; dy = b[1] - a[1]; d = Math.hypot(dx, dy); }
    }
    var last = pts[pts.length - 1], tail = out[out.length - 1];
    if (Math.hypot(last[0] - tail[0], last[1] - tail[1]) > 0.2) out.push(last);
    return out;
  }
  var SEED = 1;
  function stroke(raw, opt) {
    opt = opt || {};
    var seed = (SEED += 37.3), base = opt.w || 4.4;
    var p = resample(raw, 1.5), n = p.length, w = [], len = (n - 1) * 1.5;
    for (var i = 0; i < n; i++) {
      // hand wobble along the normal
      var a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      var o = vn(seed + i * 0.045) * (opt.wob === undefined ? 0.9 : opt.wob);
      p[i] = [p[i][0] - (ty / tl) * o, p[i][1] + (tx / tl) * o];
      var s = i * 1.5, tin = clamp(s / 7), tout = clamp((len - s) / (len * 0.28 + 2));
      w.push(base * (0.35 + 0.65 * Math.sqrt(tin)) * (0.3 + 0.7 * Math.sqrt(tout)) * (0.86 + 0.28 * (vn(seed * 3 + i * 0.03) * 0.5 + 0.5)));
    }
    return { p: p, w: w, len: len };
  }
  var L = function (a, b, o) { return stroke([a, [lerp(a[0], b[0], 0.5) + 0.6, lerp(a[1], b[1], 0.5)], b], o); };
  var PL = function (pts, o) { return stroke(pts, o); };
  var CR = function (pts, o) { return stroke(cr(pts), o); };
  function loop(rx, ry, a0, turns, o) {
    var pts = [], N = 90;
    for (var i = 0; i <= N; i++) { var a = a0 + (i / N) * Math.PI * 2 * turns, k = 1 + 0.05 * Math.sin(a * 2.3) + 0.03 * i / N; pts.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]); }
    return stroke(pts, o);
  }
  function glyph(strokes, extra) { var g = { s: strokes, total: 0 }; strokes.forEach(function (s) { g.total += s.len; }); for (var k in extra) g[k] = extra[k]; return g; }

  var GL = {
    tally: function () { return glyph([L([-30, -40], [-31, 40]), L([-12, -41], [-11, 39]), L([6, -40], [5, 40]), L([24, -39], [25, 41]), L([-44, 25], [38, -22], { w: 4.8 })]); },
    check: function () { return glyph([PL(cr([[-36, -4], [-24, 10], [-10, 28], [10, -6], [40, -38]], 8))]); },
    cross: function () { return glyph([L([-28, -30], [30, 28]), L([29, -31], [-27, 30])]); },
    c14: function () { return glyph([loop(46, 38, -2.1, 1.12), L([-14, -18], [-14, 20], { w: 3.8 }), PL([[12, -20], [1, 7], [23, 7]], { w: 3.8 }), L([16, -6], [16, 22], { w: 3.8 })]); },
    c7: function () { return glyph([loop(40, 40, 0.6, 1.1), PL(cr([[-11, -17], [12, -17], [4, 0], [-2, 20]], 6), { w: 3.8 })]); },
    dollar: function () { return glyph([CR([[16, -19], [2, -25], [-15, -17], [-10, -4], [9, 3], [16, 15], [1, 25], [-16, 19]]), L([1, -36], [-1, 36], { w: 3.6 })]); },
    scrib: function () {
      var pts = [], N = 160; for (var i = 0; i <= N; i++) { var u = i / N; pts.push([-50 + 100 * u + 9 * Math.sin(Math.PI * 2 * 6 * u), -10 * Math.cos(Math.PI * 2 * 6 * u) * (0.75 + 0.25 * Math.sin(u * 9)) + 4 * u]); }
      return glyph([stroke(pts, { w: 3.4 }), L([-58, 4], [58, -2], { w: 4.6 })]);
    },
    week: function () {
      var s = [PL([[-49, -10], [49, -10], [49, 10], [-49, 10], [-49, -10]], { w: 3.4, wob: 0.6 })];
      for (var k = 1; k < 7; k++) s.push(L([-49 + k * 14, -10], [-49 + k * 14, 10], { w: 3 }));
      s.push(L([7, -7], [19, 7], { w: 3.6 }), L([19, -7], [7, 7], { w: 3.6 }));
      return glyph(s);
    },
    arrow: function () { return glyph([CR([[-46, 22], [-14, -8], [16, -16], [42, -6]]), PL([[28, -22], [43, -6], [27, 6]])]); },
    aster: function () { return glyph([L([0, -34], [0, 34]), L([-30, -17], [30, 17]), L([30, -17], [-30, 17])]); },
    list: function () {
      return glyph([PL([[-46, -26], [-34, -26], [-34, -14], [-46, -14], [-46, -26]], { w: 3 }), PL(cr([[-45, -21], [-41, -16], [-33, -31]], 4), { w: 3.4 }), L([-24, -20], [44, -20], { w: 3.4 }),
        PL([[-46, -6], [-34, -6], [-34, 6], [-46, 6], [-46, -6]], { w: 3 }), L([-24, 0], [30, 0], { w: 3.4 }),
        PL([[-46, 14], [-34, 14], [-34, 26], [-46, 26], [-46, 14]], { w: 3 }), L([-24, 20], [38, 20], { w: 3.4 })]);
    },
    wave: function () { var pts = []; for (var i = 0; i <= 40; i++) { var u = i / 40; pts.push([-50 + 100 * u, Math.sin(u * Math.PI * 3) * 9]); } return glyph([stroke(pts), stroke([[-40, 22], [40, 20]], { w: 3 })]); },
    dot: function () { return glyph([], { dot: 9 }); },
  };

  // draw a glyph at u ∈ [0,1] of its total ink length, in the current transform
  function drawGlyph(g, u, col) {
    ctx.strokeStyle = ctx.fillStyle = rgb(col); ctx.lineCap = "round";
    if (g.dot) { if (u <= 0) return; var r = g.dot * (0.4 + 0.6 * eo(clamp(u * 1.6))); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); return; }
    var left = u * g.total;
    for (var k = 0; k < g.s.length && left > 0; k++) {
      var s = g.s[k], n = Math.min(s.p.length, Math.floor(left / 1.5) + 2);
      for (var i = 1; i < n; i++) { ctx.lineWidth = s.w[i]; ctx.beginPath(); ctx.moveTo(s.p[i - 1][0], s.p[i - 1][1]); ctx.lineTo(s.p[i][0], s.p[i][1]); ctx.stroke(); }
      left -= s.len;
    }
  }

  // ── layout: the tally, 24 scattered marks (two of them pen taps), their slots on the thread ──
  var R = mulberry32(20261014);
  var TALLY = [0, -60];
  var types = ["check", "c14", "dollar", "scrib", "week", "cross", "arrow", "aster", "c7", "list", "wave", "check", "dollar", "scrib", "c14", "week", "check", "arrow", "cross", "list", "aster", "wave", "c7", "dollar"];
  for (var i = types.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), tmp = types[i]; types[i] = types[j]; types[j] = tmp; }
  var pos = [];
  for (var tries = 0; pos.length < 24 && tries < 20000; tries++) {
    var c = [(R() * 2 - 1) * 440, (R() * 2 - 1) * 820], ok = Math.hypot(c[0] - TALLY[0], c[1] - TALLY[1]) > 200;
    for (var q = 0; q < pos.length && ok; q++) if (Math.hypot(c[0] - pos[q][0], c[1] - pos[q][1]) < 182) ok = false;
    if (ok) pos.push(c);
  }
  pos.sort(function (a, b) { return Math.hypot(a[0] - TALLY[0], a[1] - TALLY[1]) - Math.hypot(b[0] - TALLY[0], b[1] - TALLY[1]); });

  var M = [{ g: GL.tally(), x: TALLY[0], y: TALLY[1], sc: 1.55, rot: -0.06, t0: 0, tally: true, shade: 1, ph: 0.3 }];
  for (i = 0; i < 24; i++) {
    var isDot = C.dots.indexOf(i) >= 0;
    M.push({ g: isDot ? GL.dot() : GL[types[i]](), x: pos[i][0], y: pos[i][1], sc: isDot ? 1.4 : 1.0 + R() * 0.65, rot: (R() * 2 - 1) * 0.48,
      t0: C.blooms[i], dur: C.bloomDur[i], dot: isDot, shade: 0.62 + R() * 0.38, ph: R() * 10 });
  }
  // slots: everyone but the two taps in scatter-y order, the taps last (they become the eyes)
  var order = M.filter(function (m) { return !m.dot; }).sort(function (a, b) { return a.y - b.y; }).concat(M.filter(function (m) { return m.dot; }));
  var SLOT0 = -780, SLOTD = 65, SLOTX = 96, SLOTSC = 0.8;
  order.forEach(function (m, k) { m.k = k; m.sx = k % 2 ? -SLOTX : SLOTX; m.sy = SLOT0 + k * SLOTD; m.snap = C.snaps[k]; m.cl = C.collapse + k * 0.012; });
  var dotsInOrder = order.filter(function (m) { return m.dot; });

  // ── the mark (chaptos.com brand mark, viewBox 40 → world) ──
  var MK = { cx: 0, cy: -170, u: 9.5 };
  var mx = function (x) { return MK.cx + (x - 20) * MK.u; }, my = function (y) { return MK.cy + (y - 20) * MK.u; };
  var RECT = { x0: mx(2.5), y0: my(4.5), x1: mx(37.5), y1: my(35.5), r: 9 * MK.u };
  var EYES = [[mx(14.6), my(16)], [mx(25.4), my(16)]], EYER = 1.9 * MK.u, MSW = 2.4 * MK.u;
  function rectPerim(N) {
    var x0 = RECT.x0, y0 = RECT.y0, x1 = RECT.x1, y1 = RECT.y1, r = RECT.r, segs = [], out = [];
    // clockwise from top-centre
    var arc = function (cx, cy, a0) { return { arc: [cx, cy, a0], len: (Math.PI / 2) * r }; };
    var ln = function (ax, ay, bx, by) { return { ln: [ax, ay, bx, by], len: Math.hypot(bx - ax, by - ay) }; };
    segs.push(ln((x0 + x1) / 2, y0, x1 - r, y0), arc(x1 - r, y0 + r, -Math.PI / 2), ln(x1, y0 + r, x1, y1 - r), arc(x1 - r, y1 - r, 0),
      ln(x1 - r, y1, x0 + r, y1), arc(x0 + r, y1 - r, Math.PI / 2), ln(x0, y1 - r, x0, y0 + r), arc(x0 + r, y0 + r, Math.PI), ln(x0 + r, y0, (x0 + x1) / 2, y0));
    var total = segs.reduce(function (s, g) { return s + g.len; }, 0);
    for (var i = 0; i < N; i++) {
      var d = (i / (N - 1)) * total, g = 0;
      while (g < segs.length - 1 && d > segs[g].len) { d -= segs[g].len; g++; }
      var sg = segs[g], u = clamp(d / sg.len);
      if (sg.ln) out.push([lerp(sg.ln[0], sg.ln[2], u), lerp(sg.ln[1], sg.ln[3], u)]);
      else { var a = sg.arc[2] + u * Math.PI / 2; out.push([sg.arc[0] + Math.cos(a) * r, sg.arc[1] + Math.sin(a) * r]); }
    }
    return out;
  }
  function roundRectPath() { var x0 = RECT.x0, y0 = RECT.y0, x1 = RECT.x1, y1 = RECT.y1, r = RECT.r; ctx.beginPath(); ctx.moveTo(x0 + r, y0); ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r); ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r); ctx.closePath(); }
  // smile: M12 21.5 c2.2 3.4 5 5 8.4 5 3.2 0 5.9-1.5 8-4.6
  var SMILE = (function () {
    var bz = function (p0, p1, p2, p3, n) { var o = []; for (var i = 0; i <= n; i++) { var u = i / n, v = 1 - u; o.push([v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]]); } return o; };
    var a = bz([12, 21.5], [14.2, 24.9], [17, 26.5], [20.4, 26.5], 30), b = bz([20.4, 26.5], [23.6, 26.5], [26.3, 25], [28.4, 21.9], 30).slice(1);
    return a.concat(b).map(function (p) { return [mx(p[0]), my(p[1])]; });
  })();

  // the thread: a slightly unsteady vertical line, resampled to match the mark's perimeter
  var TN = 420, TY0 = -900, TY1 = 900;
  var THREAD = []; for (i = 0; i < TN; i++) { var u = i / (TN - 1); THREAD.push([vn(400 + u * 9) * 4 + vn(77 + u * 31) * 1.2, lerp(TY0, TY1, u)]); }
  var PERIM = rectPerim(TN);

  // ── textures: world-space paper blotches, screen-space film grain (24 fps cadence) ──
  var PAPER = document.createElement("canvas"); PAPER.width = 300; PAPER.height = 400;
  (function () {
    var p = PAPER.getContext("2d"), img = p.createImageData(300, 400), r2 = mulberry32(5);
    var tbl = []; for (var i = 0; i < 4096; i++) tbl.push(r2());
    var n2 = function (x, y) { var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      var h = function (a, b) { return tbl[((a * 73856093) ^ (b * 19349663)) & 4095]; };
      return lerp(lerp(h(xi, yi), h(xi + 1, yi), sx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), sx), sy); };
    for (var y = 0; y < 400; y++) for (var x = 0; x < 300; x++) {
      var v = n2(x / 40, y / 40) * 0.55 + n2(x / 13, y / 13) * 0.3 + n2(x / 4, y / 4) * 0.15, o = (y * 300 + x) * 4;
      img.data[o] = 74; img.data[o + 1] = 62; img.data[o + 2] = 48; img.data[o + 3] = Math.max(0, (v - 0.35)) * 70;
    }
    p.putImageData(img, 0, 0);
  })();
  var GRAIN = [];
  for (var gi = 0; gi < 8; gi++) {
    var gc = document.createElement("canvas"); gc.width = 540; gc.height = 960;
    var gx = gc.getContext("2d"), gimg = gx.createImageData(540, 960), r3 = mulberry32(1000 + gi);
    for (var p = 0; p < gimg.data.length; p += 4) { var nv = r3() - 0.5; gimg.data[p] = gimg.data[p + 1] = gimg.data[p + 2] = nv > 0 ? 255 : 0; gimg.data[p + 3] = Math.abs(nv) * 2 * 30; }
    gx.putImageData(gimg, 0, 0); GRAIN.push(gc);
  }

  // ── camera ──
  function cam(t) {
    var hook = { x: TALLY[0] + lerp(-14, 8, clamp(t / 1.25)), y: TALLY[1] + lerp(-6, 4, clamp(t / 1.25)), s: lerp(4.6, 4.2, eo(clamp(t / 1.25))), r: lerp(0.06, 0.035, clamp(t / 1.25)) };
    if (t < C.pull[0]) return hook;
    var A = { x: 0, y: 0, s: 1.0, r: -0.018 };
    if (t < C.pull[1]) { var e = expoIO(prog(t, C.pull[0], C.pull[1] - C.pull[0]) * 0.92 + 0.04), es = eio(prog(t, C.pull[0], C.pull[1] - C.pull[0])); var h = cam(C.pull[0] - 1e-6); return { x: lerp(h.x, A.x, e), y: lerp(h.y, A.y, e), s: logLerp(h.s, A.s, es), r: lerp(h.r, A.r, es) }; }
    var drift = prog(t, 2.0, 2.25), D = { x: lerp(0, -10, drift), y: lerp(0, 24, drift), s: lerp(1.0, 0.93, eio(drift)), r: lerp(-0.018, 0.004, eio(drift)) };
    if (t < 4.25) return D;
    if (t < C.pullOut[0]) {
      var b = eio(prog(t, 4.25, 0.5)), ytr = lerp(-560, 560, eio(prog(t, 4.45, 1.6)));
      return { x: lerp(D.x, 0, b), y: lerp(D.y, ytr, b), s: logLerp(D.s, 1.45, b), r: lerp(D.r, 0, b) };
    }
    if (t < 7.0) { var o = eio(prog(t, C.pullOut[0], 0.5)); return { x: 0, y: lerp(560, 0, o), s: logLerp(1.45, 1.0, o) * (1 + 0.012 * prog(t, 6.5, 0.5)), r: 0 }; }
    var s0 = 1.012, c1 = eio(prog(t, 7.0, 0.5));
    if (t < C.hit) return { x: 0, y: lerp(0, 40, c1), s: lerp(s0, 1.07, c1) * (1 + 0.025 * eo(prog(t, 7.5, 0.5))), r: 0 };
    var pu = eo5(prog(t, C.hit, 0.7)), s1 = 1.07 * 1.025;
    return { x: 0, y: 40, s: lerp(s1, 1.0, pu) * (1 + 0.028 * eio(prog(t, 8.7, 3.3))), r: 0 };
  }

  // ── marks at time t ──
  function markState(m, t) {
    var sway = t * 1.1 + m.ph;
    var x = m.x + Math.sin(sway) * 4, y = m.y + Math.cos(sway * 0.8) * 3, rot = m.rot + Math.sin(sway * 0.7) * 0.02, sc = m.sc, col = mix(INK, CREAM, m.shade);
    var dep = m.snap - C.snapDur;
    if (t > dep) {
      var u = prog(t, dep, C.snapDur), e = back(u, 1.3), x0 = m.x + Math.sin(dep * 1.1 + m.ph) * 4, y0 = m.y + Math.cos((dep * 1.1 + m.ph) * 0.8) * 3;
      x = lerp(x0, m.sx, e); y = lerp(y0, m.sy, e); rot = lerp(m.rot, 0, eo(u)); sc = lerp(m.sc, SLOTSC * (m.dot ? 1.25 : 1), eo(u));
      col = mix(col, mix(INK, CREAM, 0.94), eo(u));
    }
    if (!m.dot && t > m.cl) { var c = eio(prog(t, m.cl, 0.2)); x = lerp(m.sx, 0, c); sc *= 1 - c; }
    if (m.dot) {
      var di = dotsInOrder.indexOf(m), ft = C.eyes[di] - C.eyeDur;
      if (t > ft) {
        var f = prog(t, ft, C.eyeDur), fe = eio(f), E = EYES[di];
        x = lerp(m.sx, E[0], fe); y = lerp(m.sy, E[1], fe) - Math.sin(Math.PI * f) * 160; sc = lerp(SLOTSC * 1.25, EYER / 9, eo(f)); col = mix(col, OUTLINED ? FACE : GOLD, eo(f));
      }
    }
    return { x: x, y: y, rot: rot, sc: sc, col: col };
  }

  function thread(t) {
    var d = eo(prog(t, C.thread[0], C.thread[1] - C.thread[0]));
    if (d <= 0) return;
    var c0 = C.coil[0], cd = C.coil[1] - C.coil[0], n = Math.max(2, Math.round(d * TN)), wsum = 0;
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var a = THREAD[i], b = PERIM[i], e = eio(prog(t, c0 + (i / TN) * cd * 0.4, cd * 0.6)), sw = Math.sin(Math.PI * e) * 0.9 * (1 - i / TN * 0.4);
      var px = lerp(a[0], b[0], e) - MK.cx, py = lerp(a[1], b[1], e) - MK.cy, cs = Math.cos(sw), sn = Math.sin(sw);
      var X = MK.cx + px * cs - py * sn, Y = MK.cy + px * sn + py * cs;
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      wsum += e;
    }
    var ea = wsum / n;
    if (ea > 0.999) ctx.closePath();
    ctx.strokeStyle = rgb(OUTLINED ? mix(GOLD, FACE, eio(prog(t, C.coil[0] + 0.15, C.coil[1] - C.coil[0]))) : GOLD); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = lerp(4.2, MSW, ea); ctx.stroke();
  }

  function nodes(t) {
    ctx.fillStyle = rgb(GOLD);
    order.forEach(function (m) {
      var p = prog(t, m.snap, 0.16); if (p <= 0) return;
      var r = 5.5 * back(p, 2.2) * (1 - eio(prog(t, m.cl - 0.04, 0.16)));
      if (r <= 0.05) return;
      ctx.beginPath(); ctx.arc(lerp(THREAD[0][0], 0, 0) + vn(400 + ((m.sy - TY0) / (TY1 - TY0)) * 9) * 4, m.sy, r, 0, Math.PI * 2); ctx.fill();
    });
  }

  function brand(t) {
    if (t < C.hit) return;
    var fr = eo(prog(t, C.hit, 0.22)) * 300, blink = t > C.blink ? 1 - 0.9 * Math.sin(Math.PI * prog(t, C.blink, 0.16)) : 1;
    ctx.save(); roundRectPath(); ctx.clip();
    ctx.fillStyle = rgb(FILL); ctx.beginPath(); ctx.arc(0, -150, fr, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -150, fr, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = rgb(FACE);
    EYES.forEach(function (E) { ctx.beginPath(); ctx.ellipse(E[0], E[1], EYER, EYER * blink, 0, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
    if (OUTLINED) { roundRectPath(); ctx.strokeStyle = rgb(FACE); ctx.lineWidth = MSW; ctx.stroke(); }
    var sp = eio(prog(t, C.smile[0], C.smile[1]));
    if (sp > 0) {
      ctx.strokeStyle = rgb(FACE); ctx.lineWidth = MSW; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
      var n = Math.max(2, Math.round(sp * SMILE.length));
      for (var i = 0; i < n; i++) i ? ctx.lineTo(SMILE[i][0], SMILE[i][1]) : ctx.moveTo(SMILE[i][0], SMILE[i][1]);
      ctx.stroke();
    }
  }

  var WORD = "ChaptOS", WFONT = '600 172px "Bricolage Grotesque"', LFONT = '400 44px "IBM Plex Mono"', WY = 205, LY = 336;
  var UNDER = null;
  function words(t) {
    if (t < C.letters[0]) return;
    ctx.font = WFONT; ctx.letterSpacing = "-4.8px"; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    var full = ctx.measureText(WORD).width, x0 = -full / 2;
    for (var k = 0; k < WORD.length; k++) {
      var u = prog(t, C.letters[k], 0.42); if (u <= 0) continue;
      var lx = x0 + ctx.measureText(WORD.slice(0, k)).width, dy = (1 - back(u, 1.1)) * 170;
      ctx.save(); ctx.beginPath(); ctx.rect(lx - 20, WY - 170, 260, 214); ctx.clip();
      ctx.fillStyle = rgb(CREAM); ctx.fillText(WORD[k], lx, WY + dy); ctx.restore();
    }
    // the line types itself; a caret leads it
    var line = TL.line;
    ctx.font = LFONT; ctx.letterSpacing = "1px";
    var lw = ctx.measureText(line).width, lx0 = -lw / 2;
    var nch = t < C.type ? 0 : Math.min(line.length, Math.floor((t - C.type) / C.cps) + 1);
    ctx.fillStyle = rgb(mix(INK, CREAM, 0.66));
    if (nch) ctx.fillText(line.slice(0, nch), lx0, LY);
    var caretOn = t > C.type - 0.5 && t < C.under + 0.05 && (nch < line.length || Math.floor(t * 4) % 2 === 0);
    if (caretOn) { var cx = lx0 + (nch ? ctx.measureText(line.slice(0, nch)).width + 4 : 0); ctx.fillStyle = rgb(mix(INK, CREAM, 0.8)); ctx.fillRect(cx, LY - 38, 4, 48); }
    // accent underline under the last word
    var up = prog(t, C.under, 0.24);
    if (up > 0) {
      if (!UNDER) {
        var a = lx0 + ctx.measureText(line.slice(0, line.lastIndexOf(" ") + 1)).width, b = lx0 + lw - 4, pts = [];
        for (var i = 0; i <= 24; i++) { var v = i / 24; pts.push([lerp(a, b, v), LY + 20 + Math.sin(v * Math.PI) * 3 - v * 2]); }
        UNDER = glyph([stroke(pts, { w: 4.2, wob: 0.5 })]);
      }
      drawGlyph(UNDER, eio(up), GOLD);
    }
  }

  // ── frame ──
  function seek(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = rgb(INK); ctx.fillRect(0, 0, W, H);
    var k = cam(t);
    ctx.setTransform(1, 0, 0, 1, W / 2, H / 2); ctx.rotate(k.r); ctx.scale(k.s, k.s); ctx.translate(-k.x, -k.y);
    var base = ctx.getTransform();
    // paper (world space, a little parallax)
    ctx.save(); ctx.translate(k.x * 0.35, k.y * 0.35); ctx.imageSmoothingQuality = "high"; ctx.globalAlpha = LIGHT ? 0.18 : 1; ctx.drawImage(PAPER, -1500, -2000, 3000, 4000); ctx.restore();
    thread(t);
    nodes(t);
    M.forEach(function (m) {
      var u = m.tally ? 1 : prog(t, m.t0, m.dur);
      if (m.tally) {
        // stroke-by-stroke on the cue grid
        var lens = m.g.s.map(function (s) { return s.len; }), done = 0, i;
        var starts = C.tally.concat([C.slash]), durs = [C.tallyDur, C.tallyDur, C.tallyDur, C.tallyDur, C.slashDur];
        for (i = 0; i < 5; i++) done += lens[i] * eo(prog(t, starts[i], durs[i]));
        // strokes draw in order, so the cumulative ink is exact while each stroke is the only one moving
        u = done / m.g.total;
      }
      if (u <= 0) return;
      var s = markState(m, t); if (s.sc <= 0.01) return;
      ctx.setTransform(base); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.scale(s.sc, s.sc);
      drawGlyph(m.g, m.dot ? eo(u) : eo(u), s.col);
    });
    ctx.setTransform(base);
    brand(t);
    words(t);
    // vignette + grain (screen space)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var vg = ctx.createRadialGradient(W / 2, H * 0.47, 380, W / 2, H * 0.47, 1250);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, LIGHT ? "rgba(60,48,30,0.05)" : "rgba(0,0,0,0.5)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = LIGHT ? 0.22 : 0.9; ctx.drawImage(GRAIN[Math.floor(Math.max(0, t) * 24) % GRAIN.length], 0, 0, W, H); ctx.globalAlpha = 1;
  }

  // sub-frame count for the renderer's accumulation blur
  window.mb = function (t) { for (var i = 0; i < TL.blur.length; i++) { var b = TL.blur[i]; if (t >= b[0] && t < b[1]) return b[2]; } return 1; };
  window.seek = seek;
  window.READY = Promise.all([document.fonts.load(WFONT, WORD), document.fonts.load(LFONT, TL.line)]).then(function () {
    var q = Q, t = +(q.get("t") || 0);
    seek(t);
    if (q.has("play")) {   // preview only — never used by the renderer
      var au = new Audio("out/mix.wav"), t0 = null;
      au.play().catch(function () {});
      var tick = function (now) { if (t0 === null) t0 = now; var tt = (now - t0) / 1000; seek(Math.min(tt, TL.dur)); if (tt < TL.dur) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }
    return true;
  });
})();
