// 5.75–9s · THE MARK. Every scrap collapses into one point and the chaptos.com mark
// slams down on the downbeat (sonic logo #1). Eyes pop, the smile draws, the wordmark
// slides out from behind it. Then the mark's own rounded rect grows into the app window.
(function () {
  var C = TL.c;
  var bg, shadow, rect, face, word, eb, chromeb, letters;
  // mark geometry, in mark units (viewBox 40): rect 35×31 at (2.5,4.5), radius 9, stroke 2.4
  var M = F.v ? 330 : 300;           // mark box size in px
  var LOCK = F.v ? { x: W / 2, y: H / 2 - 120 } : { x: W / 2 - 330, y: H / 2 - 40 };

  scene("logo", function (root) {
    bg = el("div", "paperbg", null, root);
    word = el("div", "lg-word", null, root);
    var winner = el("span", "wi", null, word); S(winner, "display", "inline-block");
    letters = "ChaptOS".split("").map(function (ch) { return el("span", null, ch, winner); });
    S(word, "fontSize", (F.v ? 170 : 200) + "px");
    eb = el("div", "eb", "The operating system for student orgs", root);
    S(eb, "--eb", "var(--butter-ink)");
    shadow = el("div", "lg-shadow", null, root);
    rect = el("div", "win", null, root);
    chromeb = el("div", "chromebar", "<i></i><i></i><i></i><span>chaptos.app / hilltop-robotics</span>", rect); S(chromeb, "whiteSpace", "nowrap");
    face = el("div", "lg-mark", markSVG(), root);
    $(".m-rect", face).setAttribute("fill", "none"); $(".m-rect", face).setAttribute("stroke", "none");
  }, function (t) {
    var on = t >= C.stamp - .07;
    VIS(bg, t >= C.stamp - .02);
    // stamp: fall from 2.4× with a twist, land on the beat, settle with a spring
    var land = spring(t, C.stamp - .07, .42, .55), sc = lerp(2.6, 1, Math.min(1, EP(t, C.stamp - .07, C.stamp, E.inCubic))) * (1 + (land - 1) * -.06);
    var rot = lerp(-16, -4, EP(t, C.stamp - .07, C.stamp, E.inCubic));
    // lockup: mark slides left at C.word, wordmark slides out from behind it
    var lk = EP(t, C.word, C.word + .6, E.outExpo);
    var cx = lerp(W / 2, LOCK.x, F.v ? 0 : lk), cy = lerp(H / 2, LOCK.y, F.v ? lk : lk);
    // morph into the window
    var mo = EP(t, C.morph, C.morph + .85, E.inOutExpo);
    var R = DASH.rect();
    var u = M / 40;
    var mr = { x: cx - M / 2 + 2.5 * u, y: cy - M / 2 + 4.5 * u, w: 35 * u, h: 31 * u };
    // apply stamp scale/rotation around the mark centre (fades out as the morph takes over)
    var x = lerp(mr.x, R.x, mo), y = lerp(mr.y, R.y, mo), w = lerp(mr.w, R.w, mo), h = lerp(mr.h, R.h, mo);
    var rad = lerp(9 * u, 26 * DASH.s, mo), bw = lerp(2.4 * u, 2.5 * DASH.s, mo);
    var tr = "translate(" + px(cx - (x + w / 2)) + "," + px(cy - (y + h / 2)) + ") rotate(" + (rot * (1 - mo)).toFixed(3) + "deg) scale(" + (sc + (1 - sc) * mo).toFixed(4) + ") translate(" + px(-(cx - (x + w / 2))) + "," + px(-(cy - (y + h / 2))) + ")";
    [rect, shadow].forEach(function (e) {
      S(e, "left", px(x)); S(e, "top", px(y)); S(e, "width", px(w)); S(e, "height", px(h)); S(e, "borderRadius", px(rad));
    });
    S(rect, "borderWidth", px(bw)); S(rect, "boxSizing", "border-box");
    VIS(rect, on); VIS(shadow, on);
    // butter → paper as it becomes the window; hard peach shadow lands with the stamp
    var bt = clamp(mo * 1.4);
    S(rect, "background", "color-mix(in srgb, var(--paper) " + (bt * 100).toFixed(1) + "%, #FFE5A0)");
    var so = (land >= 1 ? 1 : clamp(land)) * lerp(12, 0, mo);
    TX(rect, tr); TX(shadow, tr + " translate(" + px(so) + "," + px(so) + ")");
    S(shadow, "background", "var(--peach)");
    // window chrome slides down once it's a window
    VIS(chromeb, t >= C.morph + .5); TX(chromeb, "translateY(" + ((1 - EP(t, C.morph + .55, C.morph + .9, E.outExpo)) * -100).toFixed(2) + "%)");
    S(chromeb, "height", px(58 * DASH.s)); S(chromeb, "padding", "0 " + px(22 * DASH.s)); S(chromeb, "fontSize", px(20 * DASH.s));
    // face: eyes pop, smile draws; shrinks away into the window's corner during the morph
    var fs = 1 - EP(t, C.morph, C.morph + .35, E.inExpo);
    S(face, "width", M + "px"); S(face, "height", M + "px"); S(face, "left", px(cx - M / 2)); S(face, "top", px(cy - M / 2));
    TX(face, "rotate(" + rot.toFixed(3) + "deg) scale(" + (sc * fs).toFixed(4) + ")"); VIS(face, on && fs > 0);
    $$(".m-eye", face).forEach(function (e, i) { var p = spring(t, C.eyes[i], .3, 1); e.setAttribute("r", (1.9 * p).toFixed(3)); });
    // blink at 7.5
    var bl = Math.abs(t - 7.62) < .07 ? .15 : 1; $$(".m-eye", face).forEach(function (e) { e.setAttribute("transform", "translate(0 " + (16 * (1 - bl)).toFixed(2) + ") scale(1 " + bl + ")"); });
    $(".m-smile", face).setAttribute("stroke-dashoffset", (1 - EP(t, C.smile, C.smile + .3, E.outCubic)).toFixed(4));
    // wordmark: letters slide out from behind the mark, staggered 16ths
    var wl = F.v ? W / 2 - 330 : cx + M * .5 + 6, wt = F.v ? LOCK.y + M * .5 + 10 : LOCK.y - (F.v ? 85 : 120);
    S(word, "left", px(wl)); S(word, "top", px(wt));
    var wp = EP(t, C.word, C.word + .6, E.outExpo);
    TX($(".wi", word), F.v ? "none" : "translateX(" + ((1 - wp) * -760).toFixed(1) + "px)");
    letters.forEach(function (l, i) {
      var a = C.word + i * .035, p = EP(t, a, a + .45, E.outExpo), out = EP(t, C.morph - .1 + i * .02, C.morph + .25 + i * .02, E.inExpo);
      TX(l, "translateY(" + ((1 - p) * (F.v ? -110 : 18) + out * 140).toFixed(1) + "%)");
    });
    S(word, "clipPath", F.v ? "none" : "inset(-20% -10% -20% 0)");
    // kicker underneath, typed in
    S(eb, "left", px(F.v ? W / 2 - 330 : wl + 8)); S(eb, "top", px(F.v ? wt + 210 : wt + 250));
    type(eb, "The operating system for student orgs", t, C.kicker, 46, false);
    TX(eb, "translateY(" + (EP(t, C.morph - .1, C.morph + .25, E.inExpo) * 80).toFixed(1) + "px)");
    S(eb, "clipPath", "inset(-10% -10% -10% -10%)");
    VIS(eb, t < C.morph + .25); VIS(word, t >= C.word && t < C.morph + .4);
  });
})();
