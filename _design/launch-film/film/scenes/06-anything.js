// 48–54.4s · ANYTHING. The light floods back in from the SENT stamp (a cream circle
// growing out of it). "Ask your org anything." beside the settled, stamped reminder. Then
// every kind of org drops onto the page — the site's own list.
(function () {
  var C = TL.c;
  var bg, card, kin, eb, kin2, kinds = [];
  var KINDS = [["Greek Life", "peach"], ["Cultural orgs", "lilac"], ["Club team", "sky"], ["Volunteer corps", "mint"], ["Theatre & band", "rose"], ["Student government", "butter"], ["Honor society", "lilac"]];
  // landing spots (16:9: a loose two-row heap, bottom right; 9:16: stacked)
  var SPOT = F.v
    ? [[540, 1180, -4], [300, 1330, 3], [760, 1320, -2], [420, 1480, 5], [700, 1480, -3], [470, 1640, 2], [330, 1790, -5]]
    : [[420, 690, -4], [930, 680, 3], [1460, 700, -3], [640, 840, 4], [1190, 835, -2], [1700, 860, 3], [900, 985, -4]];
  var view, world;

  scene("anything", function (root) {
    bg = el("div", "paperbg", null, root);
    view = el("div", "view", null, root); world = el("div", "world", null, view);
    card = el("div", "writ ask-done", '<div class="wh"><span class="wtag">Draft</span><span class="what">Send a dues reminder</span></div>' +
      '<div class="wb"><div class="wrow"><span class="wk">To</span><span>Theo, Sam, Lena</span></div><div class="wrow"><span class="wk">Message</span><span class="msg">Hey! Your Fall dues ($75) are still open, and we’ve missed you at GM. Pay in the app or find Priya at Thursday’s meeting.</span></div></div>' +
      '<div class="settled" style="display:flex"><span class="tk">' + ic("check") + '</span><span>Sent to 3 members</span><span class="st">7:41 PM · Priya Shah</span></div>' +
      '<span class="rubber" style="opacity:.92">Sent<small>Approved · Priya Shah</small></span>', world);
    kin = Kinetic(root, "", [["Ask", "your", "org"], ["*anything."]]);
    S(kin.root, "fontSize", F.v ? "150px" : "164px"); S(kin.root, "left", F.v ? "70px" : "110px"); S(kin.root, "top", F.v ? "220px" : "300px");
    $$(".mark", kin.root).forEach(function (m) { S(m, "--mk", "var(--lilac)"); });
    eb = el("div", "eb", null, root); S(eb, "--eb", "var(--peach-ink)"); S(eb, "fontSize", "22px");
    S(eb, "left", F.v ? "74px" : "112px"); S(eb, "top", F.v ? "230px" : "190px");
    kin2 = Kinetic(root, "", [["There’s", "a", "place", "here"], ["for", "*every", "*kind", "of", "org."]]);
    S(kin2.root, "fontSize", F.v ? "96px" : "112px"); S(kin2.root, "left", F.v ? "70px" : "110px"); S(kin2.root, "top", F.v ? "300px" : "264px");
    KINDS.forEach(function (k) { var e = el("div", "kind t-" + k[1], "<i></i>" + k[0], root); S(e, "position", "absolute"); S(e, "left", "0px"); S(e, "top", "0px"); kinds.push(e); });
  }, function (t, sc) {
    // the flood: a cream circle grows out of the stamp
    var hit = ASK.hit || { x: W * .62, y: H * .62 };
    var fl = EP(t, C.press, C.press + .55, E.outCubic), R = Math.hypot(W, H) * fl;
    S(sc.root, "clipPath", t < C.press + .56 ? "circle(" + px(R) + " at " + px(hit.x) + " " + px(hit.y) + ")" : "none");
    // the stamped card, tilted on the right, sliding away for the kinds section
    var out = EP(t, 51.2, 51.7, E.inExpo);
    var cam = { x: F.v ? 0 : -413, y: F.v ? -260 : -40, s: F.v ? 1.35 : 1.35, rx: 10, ry: -14 + (t - 48) * 2, rz: -2 };
    TX(world, camTransform(cam));
    S(card, "left", "0px"); S(card, "top", "0px"); S(card, "width", "560px");
    var cp = spring(t, C.press + .1, .7, .5);
    TX(card, "translate(-50%,-50%) translate3d(" + px(out * -400) + "," + px(out * -1100) + "," + px((1 - Math.min(1, cp)) * -300) + ") rotate(" + (2 - out * 14).toFixed(2) + "deg)");
    kinUpdate(kin, t, [C.anyLines[0], C.anyLines[0] + .125, C.anyLines[0] + .25, C.anyLines[1]], [51.15, 51.45], C.anyHi, .5);
    S(kin.root, "display", t < 51.6 ? "" : "none");
    // org kinds
    var k2 = t >= 51.4; S(kin2.root, "display", k2 ? "" : "none"); S(eb, "display", k2 ? "" : "none");
    var exit = EP(t, C.kindsOut, C.kindsOut + .55, E.inExpo);
    if (k2) {
      type(eb, "For chapters · clubs · teams · councils · volunteer corps", t, 51.5, 70, false);
      TX(eb, "translateY(" + px(-exit * 400) + ")");
      var at = []; for (var i = 0; i < 9; i++) at.push(51.5 + i * .0625);
      kinUpdate(kin2, t, at, [C.kindsOut, C.kindsOut + .3], 52.1, .45);
    }
    kinds.forEach(function (e, i) {
      var a = C.kinds[i + 1] - .18, sp = SPOT[i], u = P(t, a, a + .18);
      // fall (accelerating), land on the cue, bounce
      var y = u < 1 ? lerp(-260, sp[1], u * u) : sp[1] - Math.abs(Math.sin((t - a - .18) * 16)) * 40 * Math.exp(-(t - a - .18) * 9);
      var r = u < 1 ? sp[2] + (1 - u) * (i % 2 ? 30 : -30) : sp[2] * (1 + .4 * Math.exp(-(t - a - .18) * 7) * Math.cos((t - a) * 22));
      VIS(e, t >= a);
      TX(e, "translate(-50%,-50%) translate(" + px(sp[0]) + "," + px(y + exit * 1300) + ") rotate(" + r.toFixed(2) + "deg)");
    });
  });
})();
