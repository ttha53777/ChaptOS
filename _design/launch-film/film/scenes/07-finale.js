// 54–62s · RESOLVE. Back to the desk from above: every plate slides together and squares
// up into one stack (a tap on the downbeat), the stack folds down into the mark, and the
// line lands: "Your whole org. Under control." Lockup, CTA, chaptos.com. Sonic logo resolves.
(function () {
  var C = TL.c;
  var view, world, plates, shadow, rect, face, kin, word, letters, cta, url, cursor;
  var OVER = { x: 1630 - 150, y: 680, s: .44, rx: 0, ry: 0, rz: -2 };
  // final composition
  var MK = F.v ? { x: W / 2, y: 470, m: 300 } : { x: 1580, y: 400, m: 340 };
  var TAG = F.v ? { x: 70, y: 860, fs: 150 } : { x: 104, y: 280, fs: 166 };

  scene("finale", function (root) {
    el("div", "paperbg", null, root);
    view = el("div", "view", null, root); world = el("div", "world", null, view);
    el("div", "desk", null, world);
    plates = DESK.build(world);
    shadow = el("div", "lg-shadow", null, root);
    rect = el("div", "win", null, root);
    face = el("div", "lg-mark", markSVG(), root);
    $(".m-rect", face).setAttribute("fill", "none"); $(".m-rect", face).setAttribute("stroke", "none");
    word = el("div", "lockword", null, root); letters = "ChaptOS".split("").map(function (c) { return el("span", null, c, word); });
    S(word, "fontSize", (F.v ? 130 : 118) + "px");
    kin = Kinetic(root, "", [["Your", "whole", "org."], ["Under", "*control."]]);
    S(kin.root, "fontSize", TAG.fs + "px"); S(kin.root, "left", TAG.x + "px"); S(kin.root, "top", TAG.y + "px");
    cta = el("div", "cta", "Set up your org — free" + ic("arrow-r"), root); S(cta, "position", "absolute");
    url = el("div", "url", "", root); S(url, "position", "absolute");
    cursor = el("div", "cursor", CURSOR_SVG, root); S(cursor, "width", "56px"); S(cursor, "height", "56px");
  }, function (t) {
    // ── desk: arrive from above, gather into one stack ──
    var arr = EP(t, 54.0, 54.45, E.outExpo);
    var cam = { x: OVER.x, y: OVER.y - (1 - arr) * 1600, s: OVER.s, rx: 0, ry: 0, rz: OVER.rz };
    var g = EP(t, C.gather, C.tap, E.inOutQuint);
    cam = { x: lerp(cam.x, DESK.CEN.x, g), y: lerp(cam.y, DESK.CEN.y, g), s: lerp(cam.s, .66, g), rx: lerp(0, 18, g), ry: 0, rz: lerp(cam.rz, -4, g) };
    var tap = t >= C.tap ? Math.exp(-(t - C.tap) * 12) * Math.sin((t - C.tap) * 40) : 0;
    cam.s *= 1 + tap * .015;
    TX(world, camTransform(cam));
    var foldGone = t >= C.sfold + .02;
    plates.forEach(function (w, i) {
      var p = DESK.POS[i], gi = EP(t, C.gather + i * .07, C.tap - .05 + i * .01, E.inOutQuint);
      var x = lerp(p[0], DESK.CEN.x + (i - 2.5) * 3, gi), y = lerp(p[1], DESK.CEN.y - (i - 2.5) * 3, gi), r = lerp(p[2], [1.8, -1.2, 2.4, -2, 1, 0][i], gi);
      if (t >= C.tap) r *= Math.exp(-(t - C.tap) * 10);
      DESK.place(w, x, y, r, gi * i * 6);
      DESK.U[w._p.id](w, 40);
      S(w, "display", foldGone ? "none" : "");
    });
    // ── the stack folds into the mark ──
    var fo = EP(t, C.sfold, C.whole[0], E.inExpo), M = MK.m, u = M / 40;
    var mr = { x: MK.x - M / 2 + 2.5 * u, y: MK.y - M / 2 + 4.5 * u, w: 35 * u, h: 31 * u };
    var sw = 860 * .66, sh = 600 * .66, sr = { x: W / 2 - sw / 2, y: H / 2 - sh / 2 + 20, w: sw, h: sh };
    var x = lerp(sr.x, mr.x, fo), y = lerp(sr.y, mr.y, fo), w = lerp(sr.w, mr.w, fo), h = lerp(sr.h, mr.h, fo);
    var land = spring(t, C.whole[0], .5, .55), sq = t >= C.whole[0] ? 1 + .08 * Math.sin(Math.min(1, land) * Math.PI) * Math.exp(-(t - C.whole[0]) * 4) : 1;
    var rot = lerp(-4, -5, fo) * (t >= C.sfold ? 1 : 0);
    [rect, shadow].forEach(function (e) { S(e, "left", px(x)); S(e, "top", px(y)); S(e, "width", px(w)); S(e, "height", px(h)); S(e, "borderRadius", px(lerp(22, 9 * u, fo))); });
    S(rect, "borderWidth", px(lerp(2.5, 2.4 * u, fo))); S(rect, "boxSizing", "border-box");
    S(rect, "background", "color-mix(in srgb, #FFE5A0 " + (fo * 100).toFixed(1) + "%, var(--card))");
    var tr = "rotate(" + rot.toFixed(2) + "deg) scale(" + sq.toFixed(4) + ")";
    var so = 14 * clamp(land);
    TX(rect, tr); TX(shadow, tr + " translate(" + px(so) + "," + px(so) + ")");
    VIS(rect, foldGone); VIS(shadow, foldGone && t >= C.whole[0]);
    S(face, "width", M + "px"); S(face, "height", M + "px"); S(face, "left", px(MK.x - M / 2)); S(face, "top", px(MK.y - M / 2));
    TX(face, tr); VIS(face, t >= C.whole[0]);
    $$(".m-eye", face).forEach(function (e, i) {
      var p = spring(t, C.whole[0] + .125 + i * .0625, .3, 1), bl = Math.abs(t - C.blink - .06) < .07 ? .12 : 1;
      e.setAttribute("r", (1.9 * p).toFixed(3)); e.setAttribute("transform", "translate(0 " + (16 * (1 - bl)).toFixed(2) + ") scale(1 " + bl + ")");
    });
    $(".m-smile", face).setAttribute("stroke-dashoffset", (1 - EP(t, C.whole[0] + .25, C.whole[0] + .6, E.outCubic)).toFixed(4));
    // ── tagline ──
    var at = [C.whole[0], C.whole[0] + .125, C.whole[0] + .25, C.whole[1], C.whole[1] + .125];
    kinUpdate(kin, t, at, null, C.ctlHi, .5);
    S(kin.root, "display", t >= C.whole[0] - .05 ? "" : "none");
    // ── lockup: wordmark rises under the mark ──
    S(word, "left", px(MK.x - word.offsetWidth / 2)); S(word, "top", px(MK.y + M * .5 - 10));
    letters.forEach(function (l, i) { var p = EP(t, C.lockup + i * .04, C.lockup + .5 + i * .04, E.outExpo); TX(l, "translateY(" + ((1 - p) * 110).toFixed(2) + "%)"); });
    // ── CTA + url ──
    var cx = F.v ? 70 : TAG.x + 8, cy = F.v ? 1320 : TAG.y + TAG.fs * 2 + 70;
    var cp = spring(t, C.cta, .5, .6);
    S(cta, "left", px(cx)); S(cta, "top", px(cy));
    VIS(cta, t >= C.cta);
    var pr = t >= C.click && t < C.click + .2 ? (t - C.click < .05 ? (t - C.click) / .05 : 1 - (t - C.click - .05) / .15) : 0;
    TX(cta, "translateY(" + px((1 - Math.min(1, cp)) * 60) + ") rotate(" + ((1 - Math.min(1, cp)) * -4).toFixed(2) + "deg) translate(" + px(3 * pr) + "," + px(3 * pr) + ")");
    S(cta, "boxShadow", px(7 * (1 - pr)) + " " + px(7 * (1 - pr)) + " 0 var(--lilac)");
    S(url, "left", px(F.v ? 74 : cx + cta.offsetWidth + 44)); S(url, "top", px(F.v ? cy + 150 : cy + (cta.offsetHeight - 44) / 2));
    type(url, "chaptos.com", t, C.url, 26, false);
    // cursor glides in, clicks
    var cu = EP(t, C.click - .9, C.click - .05, E.inOutCubic);
    VIS(cursor, t >= C.click - .9 && t < 61.2);
    S(cursor, "left", "0px"); S(cursor, "top", "0px");
    TX(cursor, "translate(" + px(lerp(W * .66, cx + cta.offsetWidth * .55, cu)) + "," + px(lerp(H + 60, cy + 40, cu)) + ") scale(" + (pr ? .88 : 1) + ")");
  });
})();
