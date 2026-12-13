// 15.85–36.6s · THE DESK. Six plates from the mock reel lie on one desk; the camera
// whip-pans plate to plate every 1.5 bars while one story runs through them (Priya joins,
// the meeting is added, checked into, Maya pays, the minutes become tasks, Priya gets
// Treasurer). Then the camera cranes up: the whole org on one desk, threads between.
"use strict";
var DESK = (function () {
  var C = TL.c;
  // world layout (plate centres) — a loose 3×2 spread
  var POS = [[0, 0, -1.4], [1500, -140, 1.2], [3020, 60, -.9], [260, 1200, 1.5], [1780, 1130, -1.1], [3260, 1260, .8]];
  var CEN = { x: 1630, y: 620 };
  function seat(t0, t1, i, n) { return t0 + (t1 - t0) * (i / n); }

  // per-plate updates — pure functions of t; the finale calls them with a late t
  var U = {
    p1: function (w, t) {
      var c = C.p1, st = w.q("stamp");
      var sp = EP(t, c.stamp, c.stamp + .16, E.inCubic);
      OP(st, t < c.stamp ? 0 : .88); TX(st, "rotate(-9deg) scale(" + lerp(2.1, 1, sp).toFixed(4) + ")");
      var cp = w.q("copy"); press(cp, t, c.copy); CL(cp, "ok", t >= c.copy + .1);
      HTML(cp, t >= c.copy + .1 ? ic("check") + "<span>Copied</span>" : ic("copy") + "<span>Copy</span>");
      var reqs = $$(".req", w), faces = $$(".avatar", w.q("faces")), arrived = 0, ok = 0;
      reqs.forEach(function (li, i) {
        var p = spring(t, c.reqs[i], .5, .7); if (t >= c.reqs[i]) arrived++;
        TX(li, "translateX(" + px((1 - p) * 60) + ") rotate(" + ((1 - p) * 3).toFixed(2) + "deg)"); OP(li, P(t, c.reqs[i], c.reqs[i] + .08));
        press($$(".btn", li)[1], t, c.ok[i]);
        var done = t >= c.ok[i] + .1; if (done) ok++;
        CL(li, "ok", done); CL(li, "in", true);
        var f = faces[4 + i], fp = spring(t, c.ok[i] + .1, .45, 1);
        TX(f, "scale(" + fp.toFixed(4) + ")"); S(f, "marginLeft", fp > 0 ? "" : "-38px");
      });
      TXT(w.q("rqn"), String(arrived - ok));
      TXT(w.q("seats"), (arrived - ok) + " waiting on you");
      HTML(w.q("rn"), (39 + ok) + "<small>members</small>");
    },
    p2: function (w, t) {
      var c = C.p2;
      type(w.q("title"), "General Meeting", t, c.type[0], 44);
      type(w.q("when"), "Thu, Oct 15 · 7:00 PM", t, c.type[1], 70);
      type(w.q("where"), "Eng Hall 204", t, c.type[2], 60);
      CL($(".chip", w.q("kind")), "on", t >= c.kind);
      CL(w.q("att"), "on", t >= c.att);
      press(w.q("add"), t, c.add);
      var fl = w._fl, cell = w._cell, k = EP(t, c.add + .02, c.drop, E.inOutCubic);
      VIS(fl, t >= c.add + .02 && t < c.drop);
      if (w._geo) {
        var g = w._geo, x = lerp(g.a.x, g.b.x, k), y = lerp(g.a.y, g.b.y, k) - Math.sin(k * Math.PI) * 140;
        S(fl, "left", px(x)); S(fl, "top", px(y)); TX(fl, "translate(-50%,-50%) rotate(" + (lerp(-12, 0, k)).toFixed(2) + "deg) scale(" + lerp(1.4, 1, k).toFixed(3) + ")");
      }
      VIS(w._tk, t >= c.drop); TX(w._tk, "scale(" + (t >= c.drop ? 1 + .25 * (1 - spring(t, c.drop, .4, 1)) : 1).toFixed(3) + ")");
      var fh = t >= c.drop ? Math.exp(-(t - c.drop) * 2.4) : 0;
      S(cell, "background", fh > .01 ? "color-mix(in srgb, var(--butter) " + (fh * 100).toFixed(1) + "%, transparent)" : "");
      TXT(w.q("evn"), t >= c.drop ? "2026 · 8 events" : "2026 · 7 events");
      var tp = spring(t, c.toast, .45, .6), to = w.q("toast");
      OP(to, t >= c.toast ? 1 : 0); TX(to, "translate(-50%," + px((1 - tp) * 30) + ")");
      var up = w.q("up"), upp = spring(t, c.toast + .125, .5, .6);
      OP(up, t >= c.toast + .125 ? 1 : 0); TX(up, "translateY(" + px((1 - upp) * 20) + ")");
    },
    p3: function (w, t) {
      var c = C.p3, seats = $$(".seat", w);
      press(w.q("here"), t, c.here); CL(w.q("phone"), "done", t >= c.here + .12);
      var rc = $(".rcpt", w), rp = spring(t, c.here + .12, .45, 1); TX(rc, "scale(" + rp.toFixed(3) + ")");
      if (!w._order) {
        var EX = [18, 29], ABS = [6, 7], ME = 4, r = mulberry32(9), o = [];
        for (var i = 0; i < 42; i++) if (EX.indexOf(i) < 0 && ABS.indexOf(i) < 0 && i !== ME) o.push(i);
        for (i = o.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), tmp = o[i]; o[i] = o[j]; o[j] = tmp; }
        w._order = o;
      }
      var n = t >= c.here + .12 ? 1 : 0;
      CL(seats[4], "here", n > 0); CL(seats[4], "me", n > 0);
      w._order.forEach(function (idx, k) {
        var u = k / w._order.length, at = c.flood[0] + (c.flood[1] - c.flood[0]) * (1 - Math.pow(1 - u, 1.6));
        var on = t >= at; if (on) n++;
        CL(seats[idx], "here", on);
        TX(seats[idx], on ? "scale(" + (1 + .35 * (1 - spring(t, at, .3, 1))).toFixed(3) + ")" : "none");
      });
      TXT(w.q("n"), String(n));
      S(w.q("m"), "--w", (n / 40 * 100).toFixed(2) + "%");
      var closed = t >= c.close + .1;
      press(w.q("close"), t, c.close);
      CL(w.q("band"), "closed", closed); TXT(w.q("bt"), closed ? "Recorded · General Meeting" : "Check-in open · General Meeting");
      S(w.q("close"), "display", closed ? "none" : "");
      var secs = Math.max(0, 3598 - Math.floor(Math.max(0, t - 22) * 48));
      TXT(w.q("clock"), closed ? "closed" : Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0"));
      [6, 7].forEach(function (i) { CL(seats[i], "gone", closed); });
      var st = w.q("stamp"), sp = EP(t, c.stamp, c.stamp + .15, E.inCubic);
      OP(st, t < c.stamp ? 0 : .9); TX(st, "rotate(-7deg) scale(" + lerp(2.2, 1, sp).toFixed(4) + ")");
    },
    p4: function (w, t) {
      var c = C.p4;
      press(w.q("log"), t, c.log);
      var shIn = spring(t, c.sheet, .5, .5), shOut = EP(t, c.save + .1, c.save + .35, E.inCubic), sh = w.q("sheet");
      S(sh, "visibility", t >= c.sheet && shOut < 1 ? "visible" : "hidden");
      TX(sh, "translate(-50%," + ((1 - shIn) * 110 + shOut * 110).toFixed(2) + "%)");
      S(sh, "boxShadow", "0 -8px 30px -10px rgba(38,33,27,.3)");
      OP(w.q("scrim"), clamp(P(t, c.sheet, c.sheet + .2) - shOut));
      type(w.q("from"), "Maya Lin", t, c.type[0], 40);
      type(w.q("amt"), "$75.00", t, c.type[1], 34);
      CL($(".chip", w.q("cat")), "on", t >= c.cat);
      press(w.q("save"), t, c.save);
      // ledger: the new row pushes the others down
      var rowH = 37, rp = EP(t, c.row, c.row + .45, E.outExpo);
      TX(w.q("rin"), "translateY(" + px(-rowH * (1 - rp)) + ")");
      var nr = w.q("newrow"), fh = t >= c.row ? Math.exp(-(t - c.row) * 1.6) : 0;
      S(nr, "background", fh > .01 ? "color-mix(in srgb, var(--butter) " + (fh * 100).toFixed(1) + "%, transparent)" : "");
      S(w.q("rows"), "height", px(rowH * 4));
      var bp = EP(t, c.row, c.row + .8, E.outCubic), bal = w.q("bal");
      TXT(bal, money(4812.5 + 75 * bp));
      S(bal, "background", fh > .01 ? "color-mix(in srgb, var(--butter) " + (fh * 100).toFixed(1) + "%, transparent)" : ""); S(bal, "borderRadius", "8px");
      var v = 2325 + 75 * bp;
      TXT(w.q("col"), "$" + Math.round(v).toLocaleString("en-US")); TXT(w.q("pct"), Math.round(v / 30) + "%");
      S(w.q("dm"), "--w", (77.5 + 2.5 * bp).toFixed(2) + "%");
      var m = w.q("maya"), paid = t >= c.paid;
      CL(m, "paid", paid); TXT($(".a", m), paid ? "Paid" : "$75");
      var g = EP(t, c.gone, c.gone + .4, E.inOutCubic);
      S(m, "maxHeight", px(48 * (1 - g))); S(m, "paddingTop", px(8 * (1 - g))); S(m, "paddingBottom", px(8 * (1 - g))); OP(m, 1 - g);
      TXT(w.q("on"), t >= c.gone ? "8" : "9");
    },
    p5: function (w, t) {
      var c = C.p5;
      $$(".ag h4", w).forEach(function (h, i) { S(h, "clipPath", "inset(0 " + ((1 - EP(t, c.heads[i], c.heads[i] + .25, E.outCubic)) * 100).toFixed(1) + "% 0 0)"); });
      var L = ["7:02 PM, quorum met (38 of 40).", "Balance $4,887.50. Dues 80% in, Maya paid tonight.", "Servo order arrived. Drivetrain rebuild on track.", "Spring showcase moving to Eng Hall, 120 seats."];
      $$(".ag p[data-line]", w).forEach(function (p, i) { type(p, L[i], t, c.lines[0] + i * .14, 110, false); });
      var AI = [["Book Eng Hall for showcase ", "@Jordan", " · Fri"], ["Post regionals carpool sheet ", "@Ana", " · Mon"]];
      $$(".ag p.ai", w).forEach(function (p, i) {
        var tx = $(".tx", p), a = AI[i], full = a[0].length;
        var n = type(tx, a[0], t, c.ai[i], 90, false);
        if (n >= full && t >= c.ai[i] + full / 90 + .05) HTML(tx, esc(a[0]) + '<span class="at">' + a[1] + "</span>" + a[2]);
        CL(p, "lift", t >= c.lift[i]);
        var card = w.q("t" + i), g = w._geo && w._geo["t" + i], k = spring(t, c.lift[i] + .06, .6, .55);
        VIS(card, t >= c.lift[i] + .06);
        if (g) TX(card, "translate(" + px((1 - k) * g.dx) + "," + px((1 - k) * g.dy) + ") rotate(" + lerp(-8, i ? -1.4 : 1.6, Math.min(1, k)).toFixed(2) + "deg) scale(" + lerp(.85, 1, Math.min(1, k)).toFixed(3) + ")");
      });
    },
    p6: function (w, t) {
      var c = C.p6, mems = $$(".mem", w), k = 0;
      c.ticks.forEach(function (tt, i) { var on = t >= tt; CL(mems[i], "done", on); if (on) k++; TX($(".cb", mems[i]), on ? "scale(" + (1 + .3 * (1 - spring(t, tt, .3, 1))).toFixed(3) + ")" : "none"); });
      var last = t >= c.tick; CL(mems[4], "done", last); if (last) k++;
      var cnt = 21 + k * 2; TXT(w.q("tn"), String(cnt)); S(w.q("tm"), "--w", (cnt / 42 * 100).toFixed(2) + "%");
      var pri = w.q("priya"), fl = w._fl, g = w._geo, land = c.fly + .45;
      CL(pri, "hot", t >= c.hot);
      VIS(pri, t < c.fly); VIS(fl, t >= c.fly && t < land); VIS(w._chip, t >= land);
      if (g) {
        var u = EP(t, c.fly, land, E.inOutCubic);
        S(fl, "left", px(lerp(g.a.x, g.b.x, u))); S(fl, "top", px(lerp(g.a.y, g.b.y, u) - Math.sin(u * Math.PI) * 90));
        TX(fl, "rotate(" + (Math.sin(u * Math.PI) * -10).toFixed(2) + "deg) scale(" + (1 + Math.sin(u * Math.PI) * .25).toFixed(3) + ")");
      }
      TX(w._chip, "scale(" + (t >= land ? 1 + .2 * (1 - spring(t, land, .35, 1)) : 1).toFixed(3) + ")");
      CL(w.q("tslot"), "empty", t < land);
      TXT(w.q("mn"), t >= land ? "+37" : "+38");
      $$(".key", w.q("tkeys")).forEach(function (kk, i) { CL(kk, "on", t >= c.keys[i]); });
      var tre = w.q("tre"), un = t >= c.unlock;
      CL(tre, "locked", !un); CL(tre, "unlock", un);
      HTML(w.q("lk"), un ? '<use href="#d-unlock"/>' : '<use href="#d-lock"/>');
      TX(tre, un ? "scale(" + (1 + .08 * (1 - spring(t, c.unlock, .35, 1))).toFixed(3) + ")" : "none");
    },
  };

  // build plates into a world; returns list with geometry hooks
  function build(world) {
    return PLATES.map(function (p, i) {
      var w = buildPlate(p); world.appendChild(w);
      w._p = p; w._pos = POS[i];
      S(w, "left", "0px"); S(w, "top", "0px");
      if (p.id === "p2") {
        w._cell = $('.d[data-d="15"]', w);
        w._tk = el("span", "tk new", "General Meeting", w._cell);
        w._fl = el("span", "flyer tk new", "General Meeting", w);
        S(w._fl, "fontSize", ".6rem"); S(w._fl, "fontWeight", "600"); S(w._fl, "padding", "2px 6px"); S(w._fl, "borderRadius", "5px");
        S(w._fl, "background", "var(--lilac)"); S(w._fl, "border", "1.5px solid var(--ink)"); S(w._fl, "boxShadow", "3px 3px 0 var(--ink)"); S(w._fl, "whiteSpace", "nowrap");
      }
      if (p.id === "p6") {
        w._fl = el("span", "flyer mchip hot", avatar("Priya Shah", "peach", 1) + "Priya", w);
        w._chip = el("span", "mchip", avatar("Priya Shah", "peach", 1) + "Priya", w.q("tslot"));
      }
      return w;
    });
  }
  function measure(plates) {
    plates.forEach(function (w) {
      w._h = w.offsetHeight; w._w = w.offsetWidth;
      if (w._p.id === "p2") {
        var a = offsetIn(w.q("add"), w), b = offsetIn(w._cell, w);
        w._geo = { a: { x: a.x + w.q("add").offsetWidth / 2, y: a.y + 10 }, b: { x: b.x + w._cell.offsetWidth / 2, y: b.y + 34 } };
      }
      if (w._p.id === "p5") {
        w._geo = {};
        [0, 1].forEach(function (i) {
          var ai = offsetIn($('.ag p.ai[data-ai="' + i + '"]', w), w), cd = offsetIn(w.q("t" + i), w);
          w._geo["t" + i] = { dx: ai.x - cd.x + 20, dy: ai.y - cd.y - 10 };
        });
      }
      if (w._p.id === "p6") {
        var a6 = offsetIn(w.q("priya"), w), b6 = offsetIn(w.q("tslot"), w);
        w._geo = { a: a6, b: { x: b6.x + w.q("tslot").offsetWidth - w.q("priya").offsetWidth, y: b6.y + 2 } };
      }
    });
  }
  function place(w, x, y, r, z, sc) {
    TX(w, "translate(-50%,-50%) translate3d(" + px(x) + "," + px(y) + "," + px(z || 0) + ") rotate(" + r.toFixed(3) + "deg)" + (sc ? " scale(" + sc.toFixed(4) + ")" : ""));
  }
  return { POS: POS, CEN: CEN, U: U, build: build, measure: measure, place: place };
})();

(function () {
  var C = TL.c, view, world, plates, kins = [], ebs = [], threads, kAll;
  // camera framing per plate: plate sits right of centre (16:9) or low (9:16); each gets its own angle
  // fx/fy: the part of the plate where the action happens (fraction of plate size)
  var VIEW = [
    { rx: 4, ry: -6, rz: 1.5, s: 1.48, fx: .56, fy: .52 }, { rx: 20, ry: 0, rz: -6, s: 1.5, fx: .5, fy: .5 }, { rx: 26, ry: 4, rz: 6, s: 1.52, fx: .52, fy: .52 },
    { rx: 6, ry: 8, rz: -2.5, s: 1.55, fx: .55, fy: .5 }, { rx: 22, ry: -4, rz: -8, s: 1.52, fx: .56, fy: .48 }, { rx: 12, ry: 6, rz: 5, s: 1.55, fx: .55, fy: .5 },
  ];
  function camFor(i, push) {
    var p = DESK.POS[i], v = VIEW[i], s = v.s * (F.v ? .98 : 1) * (1 + (push || 0));
    var pw = plates[i]._w || 860, ph = plates[i]._h || 560, pr = p[2] * Math.PI / 180;
    var fxo = (v.fx - .5) * pw, fyo = (v.fy - .5) * ph;
    p = [p[0] + fxo * Math.cos(pr) - fyo * Math.sin(pr), p[1] + fxo * Math.sin(pr) + fyo * Math.cos(pr), p[2]];
    var dx = F.v ? 0 : 370, dy = F.v ? 330 : 40;
    // shift so the plate lands at (W/2+dx, H/2+dy) on screen (approx. for small angles)
    var rz = (v.rz - p[2]) * Math.PI / 180, ox = (dx * Math.cos(rz) + dy * Math.sin(rz)) / s, oy = (-dx * Math.sin(rz) + dy * Math.cos(rz)) / s;
    return { x: p[0] - ox, y: p[1] - oy, s: s, rx: v.rx, ry: v.ry, rz: v.rz - p[2] };
  }
  var OVER = F.v ? { x: DESK.CEN.x, y: DESK.CEN.y, s: .24, rx: 0, ry: 0, rz: -90 } : { x: DESK.CEN.x - 150, y: DESK.CEN.y + 60, s: .44, rx: 0, ry: 0, rz: -2 };

  scene("desk", function (root) {
    el("div", "paperbg", null, root);
    view = el("div", "view", null, root);
    world = el("div", "world", null, view);
    el("div", "desk", null, world);
    // threads: the story's path across the desk, drawn in ink
    threads = el("div", "threads", '<svg width="1" height="1" style="overflow:visible"><path pathLength="1" stroke-dasharray="1 1" d="' + (function () {
      var P2 = DESK.POS, d = "M" + P2[0][0] + " " + P2[0][1];
      for (var i = 1; i < P2.length; i++) { var a = P2[i - 1], b = P2[i]; d += " C" + (a[0] + 500) + " " + (a[1] - 380) + " " + (b[0] - 500) + " " + (b[1] + 380) + " " + b[0] + " " + b[1]; }
      return d;
    })() + '"/></svg>', world);
    plates = DESK.build(world);
    PLATES.forEach(function (p, i) {
      var e = el("div", "eb", null, root); S(e, "--eb", "var(--" + p.tc + "-ink)"); ebs.push(e);
      var k = Kinetic(root, "knock", p.head); S(k.root, "fontSize", F.v ? "124px" : "104px");
      S(k.root, "left", F.v ? "70px" : "96px"); S(k.root, "top", F.v ? "200px" : "418px");
      S(e, "left", F.v ? "74px" : "100px"); S(e, "top", F.v ? "140px" : "356px");
      $$(".mark", k.root).forEach(function (m) { S(m, "--mk", "var(--" + p.mk + ")"); });
      kins.push(k);
    });
    kAll = Kinetic(root, "knock", [["All", "of", "it."], ["*One", "*place."]]);
    S(kAll.root, "fontSize", F.v ? "150px" : "178px"); S(kAll.root, "left", F.v ? "70px" : "110px"); S(kAll.root, "top", F.v ? "1300px" : "640px");
  }, function (t) {
    var T0 = C.plates;
    // ── camera: hold on each plate with a slow push, whip to the next on the downbeat ──
    var keys = [[15.85, (function () { var c = camFor(0); c.x += 1400; c.y += 260; c.rz -= 30; return c; })()]];
    T0.forEach(function (a, i) {
      keys.push([a, camFor(i, 0), E.outExpo]);
      keys.push([a + 2.62, camFor(i, .07), E.inOutCubic]);
    });
    keys.push([C.crane + .9, OVER, E.inOutQuint]);
    keys.push([36.6, { x: OVER.x, y: OVER.y, s: OVER.s * 1.1, rx: 0, ry: 0, rz: OVER.rz + 2 }, E.lin]);
    // p4 opens on a macro of the balance, then pulls out
    var cam = camKeys(t, keys);
    if (t >= T0[3] && t < T0[3] + 1) {
      var mac = EP(t, T0[3] + .3, T0[3] + .75, E.inOutCubic);
      var p4 = DESK.POS[3], m = { x: p4[0] - 210, y: p4[1] - 210, s: 2.3 };
      cam.x = lerp(m.x, cam.x, mac); cam.y = lerp(m.y, cam.y, mac); cam.s = lerp(m.s, cam.s, mac);
    }
    TX(world, camTransform(cam));
    // ── plates ──
    plates.forEach(function (w, i) { var p = DESK.POS[i]; DESK.place(w, p[0], p[1], p[2], 0); DESK.U[w._p.id](w, t); });
    // ── type per plate ──
    PLATES.forEach(function (p, i) {
      var a = T0[i], on = t >= a - .2 && t < a + 3.1;
      S(kins[i].root, "display", on ? "" : "none"); S(ebs[i], "display", on ? "" : "none");
      if (!on) return;
      type(ebs[i], "0" + (i + 1) + " · " + p.kick, t, a, 40, false);
      TX(ebs[i], "translateY(" + px(EP(t, a + 2.6, a + 2.85, E.inExpo) * -60) + ")");
      var n = kins[i].words.length, at = []; for (var k = 0; k < n; k++) at.push(a + .125 + k * .125);
      kinUpdate(kins[i], t, at, [a + 2.55, a + 2.8], a + .125 + n * .125 + .1, .45);
    });
    // ── overhead: threads draw, "All of it. One place." ──
    $("path", threads).setAttribute("stroke-dashoffset", (1 - EP(t, C.threads, C.threads + 1.2, E.inOutCubic)).toFixed(4));
    var on = t >= C.all[0] - .1; S(kAll.root, "display", on ? "" : "none");
    if (on) kinUpdate(kAll, t, [C.all[0], C.all[0] + .125, C.all[0] + .25, C.all[1], C.all[1] + .125], null, C.all[1] + .4, .5);
  });
  SCENES[SCENES.length - 1].measure = function () { DESK.measure(plates); };
})();
