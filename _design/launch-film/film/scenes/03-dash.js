// 9–15.85s · THE BRIEFING. The window the mark became fills with the real dashboard
// (the live site's hero card, Hilltop's numbers), then tilts into 3D and comes apart in
// layers while the site's own line lands: "Open one page. It already knows what today needs."
(function () {
  var C = TL.c;
  var view, world, win, db, parts = {}, kin;
  var CAM0 = { x: 0, y: -DASH.cy / DASH.s, s: DASH.s, rx: 0, rz: 0 };

  scene("dash", function (root) {
    el("div", "paperbg", null, root);
    view = el("div", "view", null, root);
    world = el("div", "world", null, view);
    win = el("div", "win", '<div class="chromebar"><i></i><i></i><i></i><span>chaptos.app / hilltop-robotics</span></div>' + buildDashboard(), world);
    S(win, "width", DASH.w + "px"); S(win, "height", DASH.h + "px"); S(win, "left", -DASH.w / 2 + "px"); S(win, "top", -DASH.h / 2 + "px");
    S(win, "borderRadius", "26px"); S(win, "overflow", "visible"); S(win, "transformStyle", "preserve-3d"); S(win, "boxShadow", "0 0 0 0 transparent");
    db = $(".db", win); S(db, "borderRadius", "0 0 24px 24px");
    parts.date = $(".date", db); parts.hello = $(".hello", db); parts.digest = $(".digest", db);
    parts.dial = $(".dial", db); parts.arc = $(".arc", db); parts.dialN = $(".dial b", db);
    parts.meas = $$(".meas", db); parts.nah = $(".na-h", db); parts.na = $$(".na", db);
    kin = Kinetic(root, "knock", F.v ? [["Open", "one", "page."], ["It", "already", "knows"], ["*what", "*today", "*needs."]] : [["Open", "one", "page."], ["It", "already", "knows"], ["*what", "*today", "*needs."]]);
    S(kin.root, "left", F.v ? "70px" : "96px"); S(kin.root, "top", F.v ? "150px" : "250px"); S(kin.root, "fontSize", F.v ? "118px" : "112px");
  }, function (t) {
    // ── camera ──
    var cam = camKeys(t, [
      [9.0, CAM0],
      [C.explode, CAM0, E.lin],
      [C.explode + 1.1, F.v ? { x: 0, y: -330, s: .62, rx: 46, rz: -16 } : { x: -470, y: 30, s: .7, rx: 47, rz: -19 }, E.inOutQuint],
      [C.rows[0], F.v ? { x: 0, y: -300, s: .66, rx: 44, rz: -18 } : { x: -440, y: 60, s: .74, rx: 45, rz: -21 }, E.inOutCubic],
      [15.3, F.v ? { x: 120, y: -40, s: .86, rx: 40, rz: -14 } : { x: -230, y: 250, s: 1.02, rx: 38, rz: -14 }, E.inOutCubic],
      [15.85, F.v ? { x: 1400, y: 300, s: .9, rx: 30, rz: -40 } : { x: 1300, y: 380, s: 1.0, rx: 30, rz: -38 }, E.inExpo],
    ]);
    TX(world, camTransform(cam));
    var ex = EP(t, C.explode, C.explode + 1.1, E.inOutQuint);
    // ── build ──
    function rise(e, a, z, extra) {
      var p = spring(t, a, .55, .7), y = (1 - Math.min(1, p)) * 26;
      TX(e, "translate3d(0," + px(y) + "," + px(z * ex + (1 - Math.min(p, 1)) * 60 + (extra || 0)) + ")");
      OP(e, Math.min(1, P(t, a, a + .12)));
      S(e, "boxShadow", "");
    }
    rise(parts.date, 9.0, 60); rise(parts.hello, 9.0, 70); rise(parts.digest, 9.0625, 70);
    rise(parts.dial, C.dial, 170);
    var dp = EP(t, C.dial, C.dial + .85, E.outCubic), Cc = 2 * Math.PI * 62;
    parts.arc.setAttribute("stroke-dashoffset", (Cc * (1 - .82 * dp)).toFixed(2));
    TXT(parts.dialN, String(Math.round(82 * dp)));
    parts.meas.forEach(function (m, i) {
      rise(m, C.meas[i], 110 + i * 22);
      if (ex > 0) S(m, "boxShadow", "0 " + px(30 * ex) + " " + px(50 * ex) + " -14px rgba(38,33,27," + (.22 * ex).toFixed(3) + ")");
    });
    rise(parts.nah, 9.75, 50);
    parts.na.forEach(function (n, i) {
      var lift = spring(t, C.rows[i], .5, .6) * 70;
      rise(n, 9.8125 + i * .0625, 40 + i * 26, lift);
      if (ex > 0) S(n, "boxShadow", "0 " + px(18 * ex + lift * .5) + " " + px(36 * ex + lift) + " -12px rgba(38,33,27," + (.18 * ex + lift * .002).toFixed(3) + ")");
      // the row being looked at gets the ink treatment
      var hot = i === 1 && t >= C.rows[1];
      S(n, "borderColor", hot ? "var(--ink)" : "");
      if (hot) S(n, "boxShadow", "6px 6px 0 var(--butter), 0 " + px(18 * ex + lift * .5) + " " + px(36 * ex + lift) + " -12px rgba(38,33,27,.3)");
    });
    // ── type ──
    var at = [C.dLines[0], C.dLines[0] + .125, C.dLines[0] + .25, C.dLines[1], C.dLines[1] + .125, C.dLines[1] + .25, C.dLines[2], C.dLines[2] + .125, C.dLines[2] + .25];
    kinUpdate(kin, t, at, [15.25, 15.55], C.dHi, .5);
  });
})();
