// 0–6s · CHAOS. Hard open on a macro of one scrap; the camera whips scrap to scrap on
// the beat, then 8ths, then 16ths — the site's own "11 P.M. problem" lines. Pull out to
// the whole messy desk, "Your org is everywhere.", then every scrap is sucked into one
// point where the mark lands (scene 02).
(function () {
  var C = TL.c;
  // [kind, x, y, rot, html, tc]
  var HITS = [
    ["sheet", -980, -560, -6, '<div class="h">dues_FALL_v4_FINAL.xlsx</div><div class="g">' +
      [["", "Name", "Paid?", "Notes"], ["14", "Maya L", "??", "venmo'd?"], ["15", "Theo G", "no", "said friday"], ["16", "Sam O", "$75", "cash to Dev"], ["17", "Lena F", "", "#REF!"]].map(function (r, i) {
        return r.map(function (c, j) { return '<span class="' + (j === 0 ? "rn" : (c === "#REF!" || c === "??") ? "red" : "") + '">' + c + "</span>"; }).join("");
      }).join("") + "</div>"],
    ["chat", 1060, -760, 5, "<b>did anyone take attendance??</b><span>group chat · 11:52 PM</span>"],
    ["note", -160, 620, -4, "<b>47 Venmo notes</b><span>🍕 🎉 “dues i think”</span>", "sky"],
    ["pad", 1380, 420, 3, "<b>Attendance is a notebook.</b><span>sign in below ↓</span><span>Ana · Dev · Kenji · J?</span>"],
    ["pad", -1720, 260, -7, "<b>The notebook is in someone’s car.</b><span>(ask Jordan)</span>"],
    ["note", 420, -120, 6, "<b>The car is in Ohio.</b>", "rose"],
    ["receipt", -560, 1380, 9, "<b>PIZZA PALACE</b>2 × large ......... 41.00<br>1 × wings ............ 18.50<br>tip ................. 4.68<br>TOTAL ............ $64.18"],
    ["tile", 2280, -160, -5, "<small>SHARED DRIVE</small>Chapter Stuff (OLD) (2)"],
    ["chat", -2300, -880, -3, "<b>who has the storage room key</b><span>4 seen · 0 replies</span>"],
    ["tile", 900, 1300, 4, "<small>CALENDAR</small>2 events · same night · same room"],
  ];
  var FILL = [
    ["note", -2600, 620, 8, "<b>minutes??</b><span>Notes app · 3 people</span>", "butter"],
    ["tile", -1350, -1400, 6, "<small>EMAIL · 41 UNREAD</small>Re: Re: Fwd: budget (final)"],
    ["chat", 2500, 1050, -6, "<b>wait who’s treasurer now</b><span>exec chat · 1:14 AM</span>"],
    ["note", 2600, -1180, -9, "<b>reimburse me pls</b><span>$84.20 · receipt somewhere</span>", "mint"],
    ["receipt", -2700, -260, -11, "<b>HARDWARE CO</b>servo × 6 ........ 186.40<br>TOTAL ........... $186.40"],
    ["tile", 120, -1500, -2, "<small>FORM RESPONSES</small>Sign-in sheet (Copy) (3)"],
    ["pad", -400, -1100, 5, "<b>who owes:</b><span>Theo? Sam? ask Priya</span>"],
    ["note", 1900, -1500, 4, "<b>dues due fri!!!</b>", "peach"],
    ["chat", -1400, 1450, 7, "<b>is the meeting still at 7</b><span>group chat · 6:58 PM</span>"],
    ["tile", 3100, 300, 8, "<small>SPREADSHEET</small>attendance_fall (USE THIS ONE)"],
    ["note", -3200, 1300, -5, "<b>BYLAWS v2??</b>", "lilac"],
    ["receipt", 3000, -700, -7, "<b>COPY CENTER</b>flyers × 200 .... 32.00"],
  ];
  (function () {
    var rr = mulberry32(11), kinds = ["note", "tile", "receipt", "chat", "pad"], tcs = ["butter", "peach", "mint", "lilac", "sky", "rose"];
    var words = [["dues?", "ask Priya"], ["GM moved??", "check chat"], ["key → Dev", ""], ["$75 each!!", "by Fri"], ["sign-in sheet", "page 3"], ["who's driving", "regionals"], ["budget v3", "DRAFT"], ["RSVP form (2)", ""], ["pizza $$ ?", "Venmo me"], ["minutes 9/24", "missing"], ["new members", "list?"], ["officer pw", "in the doc"]];
    for (var i = 0; i < 26; i++) {
      var a = rr() * Math.PI * 2, d = 900 + rr() * 2600, k = kinds[i % 5], w = words[i % words.length];
      var h = k === "note" ? "<b>" + w[0] + "</b><span>" + w[1] + "</span>" : k === "chat" ? "<b>" + w[0] + "</b><span>group chat</span>" : k === "pad" ? "<b>" + w[0] + "</b><span>" + w[1] + "</span>" : k === "receipt" ? "<b>RECEIPT</b>" + w[0] + "<br>TOTAL .... $" + (10 + Math.floor(rr() * 90)) + ".00" : "<small>FILE</small>" + w[0];
      FILL.push([k, Math.cos(a) * d * 1.3, Math.sin(a) * d * .75, (rr() - .5) * 26, h, tcs[i % 6], -170 + rr() * 130]);
    }
  })();
  (function () {
    var rr = mulberry32(23), tcs = ["butter", "peach", "mint", "lilac", "sky", "rose"], bits = ["dues??", "who paid", "GM @ 7?", "$75", "RSVP", "key?", "minutes", "budget", "receipts", "venmo"];
    HITS.forEach(function (h, i) {
      for (var k = 0; k < 4; k++) {
        var a = rr() * Math.PI * 2, d = 620 + rr() * 520, kk = ["note", "tile", "receipt", "chat"][(i + k) % 4], w = bits[(i * 4 + k) % bits.length];
        var html = kk === "note" ? "<b>" + w + "</b>" : kk === "chat" ? "<b>" + w + "</b><span>group chat</span>" : kk === "receipt" ? "<b>RECEIPT</b>TOTAL .... $" + (10 + Math.floor(rr() * 90)) + ".00" : "<small>FILE</small>" + w + "_final(2)";
        FILL.push([kk, h[1] + Math.cos(a) * d * 1.25, h[2] + Math.sin(a) * d * .8, (rr() - .5) * 30, html, tcs[(i + k) % 6], -260 + rr() * 200]);
      }
    });
  })();
  var ALL = HITS.concat(FILL);
  var R = mulberry32(42), nx = vnoise(3), ny = vnoise(5);
  var items, kin, view, world, sizes = [];

  scene("chaos", function (root) {
    view = el("div", "view", null, root);
    world = el("div", "world", null, view);
    el("div", "desk", null, world);
    items = ALL.map(function (s, i) {
      var e = el("div", "scrap sc-" + s[0] + (s[5] ? " t-" + s[5] : ""), s[4], world);
      e.dataset.i = i;
      return { e: e, x: s[1], y: s[2], r: s[3], z: i < HITS.length ? 60 : (s[6] || -300), sr: R() };
    });
    kin = Kinetic(root, "knock", F.v ? [["Your", "org"], ["is"], ["everywhere."]] : [["Your", "org", "is"], ["everywhere."]]);
    S(kin.root, "left", F.v ? "70px" : "110px"); S(kin.root, "top", F.v ? "1180px" : "560px"); S(kin.root, "fontSize", F.v ? "178px" : "196px");
  }, function (t) {
    // ── camera ──
    var keys = [], hs = C.scraps;
    for (var i = 0; i < hs.length; i++) {
      var it = items[i], sz = sizes[i], fill = F.v ? .9 : (i < 6 ? .74 : .62);
      var s = Math.min((W * fill) / sz[0], (H * .74) / sz[1]);
      var c = { x: it.x + (i % 2 ? -1 : 1) * sz[0] * .04, y: it.y, s: s, rz: -it.r + (i % 2 ? 4 : -4), rx: i % 3 === 0 ? 14 : 4, ry: i % 2 ? -8 : 6 };
      var lead = i === 0 ? 0 : Math.min(.12, (hs[i] - hs[i - 1]) * .5);
      if (i > 0) keys.push([hs[i] - lead, keys[keys.length - 1][1], E.lin]);
      keys.push([hs[i], c, E.inOutQuint]);
    }
    var last = keys[keys.length - 1][1];
    keys.push([3.0, last, E.lin]);
    keys.push([3.42, { x: 120, y: 60, s: .27, rz: -4, rx: 26 }, E.outExpo]);
    keys.push([4.75, { x: 40, y: 20, s: .3, rz: -7, rx: 30 }, E.inOutCubic]);
    keys.push([5.85, { x: 0, y: 0, s: .55, rz: -14, rx: 12 }, E.inExpo]);
    var cam = camKeys(t, keys);
    // macro push during each hold
    var hi = -1; for (i = 0; i < hs.length; i++) if (t >= hs[i]) hi = i;
    if (t < 3 && hi >= 0) cam.s *= 1 + (t - hs[hi]) * .08;
    // hand-held drift
    cam.x += nx(t * 1.3) * 14 / cam.s; cam.y += ny(t * 1.1) * 10 / cam.s;
    TX(world, camTransform(cam));

    // ── scraps: land on their hit (drop in z), then get sucked into the centre ──
    items.forEach(function (it, i) {
      var land = i < hs.length ? hs[i] : 0, a = i < hs.length ? spring(t, land - .06, .35, .6) : 1;
      var z = (1 - a) * 260 + it.z * (1 - EP(t, 3.0, 3.6, E.inOutCubic) * .7);
      var su = EP(t, C.suck + it.sr * .55, C.suckEnd + it.sr * .15, E.inExpo);
      var x = lerp(it.x, 0, su), y = lerp(it.y, 0, su), r = it.r + su * (it.sr > .5 ? 200 : -160), sc = lerp(1, .12, su);
      z += su * 30 * (1 + it.sr);
      TX(it.e, "translate(-50%,-50%) translate3d(" + px(x) + "," + px(y) + "," + px(z) + ") rotate(" + r.toFixed(2) + "deg) scale(" + sc.toFixed(4) + ")");
      S(it.e, "left", "0px"); S(it.e, "top", "0px");
    });
    kinUpdate(kin, t, [C.line1[0], C.line1[0] + .125, C.line1[0] + .25, C.line1[1]], [4.6, 4.85], 99, .45);
  });
  // scrap sizes (camera framing needs them)
  SCENES[SCENES.length - 1].measure = function () { sizes = items.map(function (it) { return [it.e.offsetWidth, it.e.offsetHeight]; }); };
})();
