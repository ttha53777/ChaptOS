// 35.5–49.4s · ASK CHAPT. The lights go down on the desk (an iris closing on one spot).
// ⌘ and K rise out of the dark and press; the spotlight unfolds out of the K. The question
// types. Then the part that makes it real: the ledger checks the actual records — the
// Treasury and Attendance lists slide in as vellum strips, overlap, and the three people on
// both light up and fly into the answer. A reminder is drafted and waits on a person.
// Approve → SENT (scene 06 floods the light back in from the stamp).
"use strict";
var ASK = { hit: null };
(function () {
  var C = TL.c;
  var Q = "Who owes dues and missed 2+ of the last 4 meetings?";
  var OWE = [["Omar Haddad", "peach"], ["Theo Grant", "sky"], ["Zoe Carter", "mint"], ["Sam Okafor", "butter"], ["Ben Adler", "lilac"], ["Lena Fischer", "mint"], ["Ivy Chen", "rose"], ["Kai Tanaka", "sky"]];
  var MISS = [["Ravi Iyer", "butter"], ["Theo Grant", "sky"], ["Noah Weiss", "rose"], ["Sam Okafor", "butter"], ["Freya Lund", "peach"], ["Lena Fischer", "mint"]];
  var MATCH = [1, 3, 5];
  var PX = F.v ? 0 : 250, PY = F.v ? 260 : 0;           // panel centre in world
  var VX = F.v ? 0 : -330, VA = F.v ? -560 : -170, VB = F.v ? -380 : 50; // vellum strips
  var room, iris, view, world, caps = [], bases = [], dk, panel, parts = {}, stripA, stripB, facesA = [], facesB = [], cursor, kin, geo = ASK.geo = {};

  function face(n, col) { var f = el("div", "face", ini(n[0])); S(f, "background", "var(--" + n[1] + ")"); return f; }

  scene("ask", function (root) {
    room = el("div", "room", null, root);
    iris = el("div", "iris", null, root); S(iris, "position", "absolute"); S(iris, "inset", "0");
    view = el("div", "view dk", null, root);
    world = el("div", "world", null, view);
    ["⌘", "K"].forEach(function (k, i) {
      var b = el("div", "keybase", null, world), c = el("div", "keycap", k + (i ? "" : ""), world);
      bases.push(b); caps.push(c);
    });
    // vellum strips (world-level so faces can fly into the panel)
    stripA = el("div", "vellum", '<div class="vh">' + ic("wallet") + 'Owe Fall dues · Treasury<b>8</b></div><div class="faces"></div>', world);
    stripB = el("div", "vellum", '<div class="vh">' + ic("hand") + 'Missed 2+ of 4 · Attendance<b>6</b></div><div class="faces"></div>', world);
    S(stripA, "--vb", "#FFB49A"); S(stripA, "--vf", "rgba(255,178,148,.13)");
    S(stripB, "--vb", "#8FDDB6"); S(stripB, "--vf", "rgba(140,220,180,.13)");
    OWE.forEach(function (n) { facesA.push(world.appendChild(face(n))); });
    MISS.forEach(function (n) { facesB.push(world.appendChild(face(n))); });
    // the spotlight (mock markup, dark paper theme)
    panel = el("div", "spot", null, world);
    panel.innerHTML =
      '<div class="sp-bar"><span class="spark">' + ic("spark") + '</span><b>Ask Chapt</b><span class="tab"><span>Ask</span><span>Approvals</span></span></div>' +
      '<div class="sp-body"><div class="scr">' +
        '<div class="starters"><span class="k">Try</span><span class="chip">Who still owes dues?</span><span class="chip">Is anyone double-booked next week?</span><span class="chip">Draft Thursday’s agenda</span></div>' +
        '<div class="q"><span>' + Q + "</span></div>" +
        '<div class="lg"><div class="cba">Checking before answering</div><div class="ledger7">' +
          '<div class="step"><div class="s">Reading the dues ledger</div><span class="f" style="background:var(--peach-soft);color:var(--peach-ink)">8 members owe · $600</span></div>' +
          '<div class="step"><div class="s">Checking attendance, last 4 meetings</div><span class="f" style="background:var(--mint-soft);color:var(--mint-ink)">6 missed 2 or more</span></div>' +
          '<div class="step"><div class="s">Cross-referencing the two</div><span class="f" style="background:var(--lilac-soft);color:var(--lilac-ink)">3 on both lists</span></div>' +
        '</div><div class="consulted"><span class="k">Consulted</span><span class="pill t-peach">Treasury</span><span class="pill t-mint">Attendance</span><span class="pill t-lilac">Timeline</span></div></div>' +
        '<div class="trw"><div class="trace">' + ic("spark") + "Checked 3 sources · 2.4s</div></div>" +
        '<div class="verdict"><span class="hi"><i class="vmark"></i>3 members</span> owe Fall dues and missed two or more meetings.</div>' +
        '<div class="ans">' + [["Theo Grant", "sky", "missed 3 of 4"], ["Sam Okafor", "butter", "missed 3 of 4"], ["Lena Fischer", "mint", "missed 2 of 4"]].map(function (r) {
          return '<div class="arow">' + avatar(r[0], r[1], 1) + '<b style="font-weight:600">' + r[0] + '</b><span class="a" style="color:var(--peach-ink)">owes $75</span><span class="a" style="color:var(--ink-3)">' + r[2] + "</span></div>";
        }).join("") + "</div>" +
        '<div class="writ"><div class="wh"><span class="wtag">Draft</span><span class="what">Send a dues reminder</span><span class="waiting"><i></i>Waiting on you</span></div>' +
          '<div class="wb"><div class="wrow"><span class="wk">To</span><span>Theo, Sam, Lena</span></div><div class="wrow"><span class="wk">Message</span><span class="msg"></span></div></div>' +
          '<div class="permline">' + ic("key") + "<span><b>Priya Shah · Treasurer</b> can send this · ChaptOS never sends on its own</span></div>" +
          '<div class="wfoot"><button class="btn btn--sm ok" style="--hs:var(--mint)">' + ic("check") + 'Approve &amp; send</button><button class="btn btn--soft btn--sm">Edit</button><button class="btn btn--soft btn--sm">Discard</button></div>' +
          '<div class="settled"><span class="tk">' + ic("check") + '</span><span>Sent to 3 members</span><span class="st">7:41 PM · Priya Shah</span></div>' +
          '<span class="rubber">Sent<small>Approved · Priya Shah</small></span></div>' +
      "</div></div>" +
      '<div class="composer"><span class="in"></span><kbd>⌘K</kbd><button class="send">' + ic("send") + "</button></div>";
    ["scr", "starters", "q", "lg", "cba", "trw", "verdict", "ans", "writ", "consulted", "composer"].forEach(function (k) { parts[k] = $("." + k, panel); });
    parts.cin = $(".composer .in", panel); parts.send = $(".composer .send", panel);
    parts.steps = $$(".step", panel); parts.rows = $$(".arow", panel); parts.vmark = $(".vmark", panel);
    parts.msg = $(".msg", panel); parts.approve = $(".wfoot .btn", panel); parts.wfoot = $(".wfoot", panel); parts.settled = $(".settled", panel); parts.stamp = $(".writ .rubber", panel);
    cursor = el("div", "cursor", CURSOR_SVG, world);
    kin = Kinetic(root, "knock dk", [["Nothing", "sends"], ["without", "your", "*OK."]]);
    S(kin.root, "fontSize", F.v ? "120px" : "104px"); S(kin.root, "left", F.v ? "70px" : "96px"); S(kin.root, "top", F.v ? "1460px" : "700px");
    $$(".mark", kin.root).forEach(function (m) { S(m, "--mk", "#6E5BC4"); });
  }, function (t) {
    // ── lights down: an iris closes on the spot where the keys will rise ──
    var ir = EP(t, 35.4, 36.05, E.inOutCubic), R = lerp(1250, 0, ir);
    S(iris, "background", ir >= 1 ? "transparent" : "radial-gradient(circle at 50% 46%, transparent " + px(R) + ", rgba(18,14,10," + (.6 + .4 * ir).toFixed(3) + ") " + px(R + 380) + ")");
    S(room, "clipPath", ir >= 1 ? "none" : "circle(0 at 50% 50%)");
    // ── camera ──
    var cam = camKeys(t, [
      [35.5, { x: 0, y: 30, s: 1.05, rx: 34, ry: 0, rz: -6 }],
      [C.k + .1, { x: 0, y: 10, s: 1.3, rx: 26, ry: 0, rz: -3 }, E.outCubic],
      [C.unfold + .45, F.v ? { x: PX, y: PY, s: 1.15, rx: 14, ry: -6, rz: 0 } : { x: PX, y: 20, s: 1.5, rx: 14, ry: -8, rz: 0 }, E.outCubic],
      [C.type[1], F.v ? { x: PX, y: PY + 250, s: 2.0, rx: 9, ry: -5, rz: 0 } : { x: PX + 30, y: 236, s: 2.18, rx: 9, ry: -9, rz: -.5 }, E.inOutCubic],
      [C.send + .45, F.v ? { x: 0, y: -60, s: 1.06, rx: 6, ry: 0, rz: 0 } : { x: 0, y: 0, s: 1.55, rx: 7, ry: -5, rz: 0 }, E.inOutQuint],
      [C.fold, F.v ? { x: 0, y: -40, s: 1.08, rx: 6, ry: 0, rz: 0 } : { x: 20, y: 0, s: 1.58, rx: 6, ry: -6, rz: 0 }, E.inOutCubic],
      [C.writ + .2, F.v ? { x: PX, y: PY, s: 1.22, rx: 6, ry: -4, rz: 0 } : { x: 120, y: 30, s: 1.46, rx: 6, ry: -9, rz: 0 }, E.inOutQuint],
      [C.press - .3, F.v ? { x: PX, y: PY + 120, s: 1.5, rx: 8, ry: -6, rz: 0 } : { x: 180, y: 140, s: 1.82, rx: 8, ry: -12, rz: .5 }, E.inOutCubic],
      [49.4, F.v ? { x: PX, y: PY + 120, s: 1.56, rx: 8, ry: -6, rz: 0 } : { x: 186, y: 146, s: 1.9, rx: 8, ry: -12, rz: .5 }, E.lin],
    ]);
    // the question is the hero: a macro that follows the caret along the composer
    var ty = EP(t, C.type[0] - .05, C.type[0] + .3, E.inOutCubic) * (1 - EP(t, C.send, C.send + .45, E.inOutQuint));
    if (ty > 0 && geo.cin) {
      var nch = clamp((t - C.type[0]) / (C.type[1] - C.type[0])) * Q.length, cxw = geo.cin.x + Math.min(nch * 8.1, 410) - (F.v ? 40 : 120);
      var mac = { x: cxw, y: geo.cin.y, s: F.v ? 2.9 : 3.3, rx: 12, ry: -14, rz: -1.5 };
      cam = { x: lerp(cam.x, mac.x, ty), y: lerp(cam.y, mac.y, ty), s: lerp(cam.s, mac.s, ty), rx: lerp(cam.rx, mac.rx, ty), ry: lerp(cam.ry, mac.ry, ty), rz: lerp(cam.rz, mac.rz, ty) };
    }
    if (t >= C.press) { var d = t - C.press, sh = Math.exp(-d * 9); cam.x += Math.sin(d * 70) * 9 * sh; cam.y += Math.cos(d * 63) * 7 * sh; cam.rz += Math.sin(d * 55) * .5 * sh; }
    TX(world, camTransform(cam));
    // ── keycaps ──
    var gone = EP(t, C.unfold, C.unfold + .45, E.inExpo);
    [C.cmd, C.k].forEach(function (tp, i) {
      var up = spring(t, C.keysUp + i * .125, .6, .5), down = t >= tp ? 1 - .25 * Math.min(1, spring(t, tp + .12, .3, 0) * 0) : 0;
      var pr = t >= tp ? (t < tp + .05 ? (t - tp) / .05 : 1) : 0;
      var x = (i ? 115 : -115), y = 0, zU = lerp(-900, 0, Math.min(1, up)) - gone * 700;
      TX(bases[i], "translate(-50%,-50%) translate3d(" + px(x + 12) + "," + px(y + 12 + gone * 500) + "," + px(zU - 2) + ")");
      TX(caps[i], "translate(-50%,-50%) translate3d(" + px(x + pr * 10) + "," + px(y + pr * 10 + gone * 500) + "," + px(zU) + ") rotateX(" + ((1 - Math.min(1, up)) * 50).toFixed(2) + "deg)");
      VIS(caps[i], t >= C.keysUp && t < C.unfold + .45); VIS(bases[i], t >= C.keysUp && t < C.unfold + .45);
      S(caps[i], "background", pr ? "#3A3026" : "");
    });
    // ── panel unfolds out of the K ──
    var uf = spring(t, C.unfold, .6, .35), ufc = Math.min(1, uf);
    VIS(panel, t >= C.unfold);
    S(panel, "left", "0px"); S(panel, "top", "0px"); S(panel, "transformOrigin", "50% 100%");
    TX(panel, "translate(-50%,-50%) translate3d(" + px(lerp(115, PX, ufc)) + "," + px(lerp(60, PY, ufc)) + ",0) rotateX(" + ((1 - uf) * 88).toFixed(2) + "deg) scale(" + lerp(.3, 1, ufc).toFixed(4) + ")");
    // composer: types the question, send
    var sent = t >= C.send;
    if (!sent) { if (t < C.type[0]) HTML(parts.cin, '<span style="color:var(--ink-3)">Ask about dues, attendance, events…</span>'); else type(parts.cin, Q, t, C.type[0], Q.length / (C.type[1] - C.type[0])); CL(parts.cin, "has", t >= C.type[0]); }
    else { HTML(parts.cin, "Ask a follow-up…"); CL(parts.cin, "has", false); }
    press(parts.send, t, C.send);
    S(parts.starters, "display", sent ? "none" : "flex");
    var qp = spring(t, C.send, .45, .6); S(parts.q, "display", sent ? "flex" : "none"); TX(parts.q, "translateY(" + px((1 - qp) * 260) + ")");
    // ledger steps
    var foldP = EP(t, C.fold, C.fold + .4, E.inOutCubic);
    S(parts.lg, "display", t >= C.steps[0] - .125 ? "block" : "none");
    S(parts.cba, "clipPath", "inset(0 " + ((1 - EP(t, C.steps[0] - .125, C.steps[0] + .2, E.outCubic)) * 100).toFixed(1) + "% 0 0)");
    parts.steps.forEach(function (s, i) {
      var a = C.steps[i], f = C.found[i], p = spring(t, a, .45, .6);
      S(s, "display", t >= a ? "block" : "none"); TX(s, "translateY(" + px((1 - p) * 10) + ")");
      CL(s, "act", t >= a && t < f); CL(s, "ok", t >= f);
      var ff = $(".f", s); S(ff, "visibility", t >= f ? "visible" : "hidden"); TX(ff, "scale(" + (t >= f ? 1 + .15 * (1 - spring(t, f, .3, 1)) : 1).toFixed(3) + ")");
      if (t >= a && t < f) { var sp = (t * 720) % 360; S(s, "--spin", sp + "deg"); }
    });
    S(parts.consulted, "visibility", t >= C.consulted ? "visible" : "hidden");
    if (geo.lgH) { S(parts.lg, "height", px(geo.lgH * (1 - foldP))); S(parts.lg, "overflow", "hidden"); S(parts.trw, "height", px(geo.trH * foldP)); S(parts.trw, "overflow", "hidden"); }
    // verdict, rows, writ
    VIS(parts.verdict, t >= C.verdict); S(parts.verdict, "clipPath", "inset(-20% " + ((1 - EP(t, C.verdict, C.verdict + .35, E.outCubic)) * 100).toFixed(1) + "% -20% 0)");
    TX(parts.vmark, "rotate(-1deg) scaleX(" + EP(t, C.verdict + .3, C.verdict + .7, E.outQuint).toFixed(4) + ")");
    VIS(parts.ans, t >= C.rowsA[0]);
    parts.rows.forEach(function (r, i) {
      var p = spring(t, C.rowsA[i], .45, .6); VIS(r, t >= C.rowsA[i]); TX(r, "translateX(" + px((1 - p) * -16) + ")");
      VIS($(".avatar", r), t >= C.rowsA[i] + .3);
    });
    var wp = spring(t, C.writ, .55, .45); VIS(parts.writ, t >= C.writ);
    TX(parts.writ, "translateY(" + px((1 - Math.min(1, wp)) * 60) + ") rotate(" + ((1 - Math.min(1, wp)) * 2.5).toFixed(2) + "deg)");
    type(parts.msg, "Hey! Your Fall dues ($75) are still open, and we’ve missed you at GM. Pay in the app or find Priya at Thursday’s meeting.", t, C.msg[0], 130 / (C.msg[1] - C.msg[0]));
    var done = t >= C.press + .06;
    S(parts.wfoot, "display", done ? "none" : "flex"); S(parts.settled, "display", done ? "flex" : "none");
    press(parts.approve, t, C.press);
    var stp = EP(t, C.press, C.press + .12, E.inCubic);
    OP(parts.stamp, t < C.press ? 0 : .92); TX(parts.stamp, "rotate(-9deg) scale(" + lerp(2.4, 1, stp).toFixed(4) + ")");
    // scroll the conversation as it grows
    var sc = geo.scroll ? geo.scroll(t) : 0; TX(parts.scr, "translateY(" + px(-sc) + ")");
    // ── vellum strips: the two lists, then the overlap ──
    var vIn = [spring(t, C.owe[0] - .1, .55, .5), spring(t, C.miss[0] - .1, .55, .5)];
    var cross = EP(t, C.cross, C.cross + .55, E.inOutQuint), out = EP(t, C.rowsA[0] - .15, C.rowsA[0] + .45, E.inExpo);
    var yB = lerp(VB, VA, cross);
    // as the strips overlap, B's header gives way and A's becomes the result
    OP($(".vh", stripB), 1 - EP(t, C.cross, C.cross + .3, E.outCubic));
    var res = t >= C.cross + .5; HTML($(".vh", stripA), res ? ic("spark") + 'On both lists<b>3</b>' : ic("wallet") + 'Owe Fall dues · Treasury<b>8</b>');
    S(stripA, "--vb", res ? "#C4B6FF" : "#FFB49A");
    [[stripA, VA, 0], [stripB, yB, 1]].forEach(function (s) {
      var p = Math.min(1, vIn[s[2]]);
      VIS(s[0], vIn[s[2]] > 0 && out < 1);
      TX(s[0], "translate(-50%,-50%) translate3d(" + px(VX - (1 - p) * 700 - out * 900) + "," + px(s[1] + out * 200) + "," + px(s[2] * 2) + ") rotate(" + ((1 - p) * -6 - out * 8).toFixed(2) + "deg)");
    });
    var matchOn = EP(t, C.cross + .5, C.cross + .75, E.outCubic);
    function placeFace(f, i, y, list, at, isA) {
      var p = spring(t, at, .4, 1), x = VX - 185 + i * 50;
      var m = MATCH.indexOf(i) > -1, dim = !m && t >= C.cross + .5 ? lerp(1, .22, matchOn) : 1;
      var lift = m ? matchOn * 14 : 0;
      var fx = x - out * 900, fy = y + 12 - lift + out * 200;
      // matched faces (strip A's) fly into the answer rows
      if (isA && m && geo.rowAv) {
        var k = MATCH.indexOf(i), ra = C.rowsA[k], u = EP(t, ra - .1, ra + .3, E.inOutCubic);
        var tg = geo.rowAv[k]; fx = lerp(x, tg.x, u); fy = lerp(y + 12 - lift, tg.y - (geo.scroll ? geo.scroll(t) : 0), u) - Math.sin(u * Math.PI) * 80;
        S(f, "width", px(lerp(40, 22, u))); S(f, "height", px(lerp(40, 22, u))); S(f, "fontSize", px(lerp(13, 8, u)));
        VIS(f, t >= at && t < ra + .3);
      } else VIS(f, t >= at && out < 1);
      TX(f, "translate(-50%,-50%) translate3d(" + px(fx) + "," + px(fy) + "," + px(6 + lift) + ") scale(" + (Math.min(1.2, p) * (1 + (m ? matchOn * .14 : 0))).toFixed(3) + ")");
      OP(f, isA || !m ? dim : 1 - matchOn);
      S(f, "boxShadow", m && t >= C.cross + .5 ? "0 0 0 " + px(4 * matchOn) + " #C4B6FF" : "");
    }
    facesA.forEach(function (f, i) { placeFace(f, i, VA, OWE, C.owe[0] + (C.owe[1] - C.owe[0]) * i / 7, true); });
    facesB.forEach(function (f, i) { placeFace(f, i, yB, MISS, C.miss[0] + (C.miss[1] - C.miss[0]) * i / 5, false); });
    // ── cursor → Approve & send ──
    if (geo.btn) {
      var cu = EP(t, C.cursor, C.press - .1, E.inOutCubic), b = geo.btn, scy = geo.scroll ? geo.scroll(t) : 0;
      var cx = lerp(b.x + 520, b.x + 30, cu) + Math.sin(cu * Math.PI) * 40, cy = lerp(b.y + 260, b.y + 12 - scy, cu);
      VIS(cursor, t >= C.cursor);
      S(cursor, "left", "0px"); S(cursor, "top", "0px");
      TX(cursor, "translate3d(" + px(cx) + "," + px(cy) + ",30px) scale(" + (t >= C.press && t < C.press + .12 ? .86 : 1) + ")");
    }
    // ── type ──
    var on = t >= C.nothing[0] - .1; S(kin.root, "display", on ? "" : "none");
    if (on) kinUpdate(kin, t, [C.nothing[0], C.nothing[0] + .125, C.nothing[1], C.nothing[1] + .125, C.nothing[1] + .25], [C.press - .05, C.press + .2], C.nothing[1] + .5, .5);
    // where the stamp is on screen (scene 06 floods the light from here)
    if (t >= C.press - .1) { var rr = parts.stamp.getBoundingClientRect(); ASK.hit = { x: rr.left + rr.width / 2, y: rr.top + rr.height / 2 }; }
  });
  SCENES[SCENES.length - 1].measure = function () {
    // panel world origin (centre at PX,PY with its natural size)
    var pw = panel.offsetWidth, ph = panel.offsetHeight, ox = PX - pw / 2, oy = PY - ph / 2;
    [parts.steps].forEach(function (a) { a.forEach(function (s) { S(s, "display", "block"); }); });
    S(parts.lg, "display", "block"); S(parts.q, "display", "flex"); S(parts.starters, "display", "none");
    geo.lgH = parts.lg.offsetHeight + 10; S(parts.trw, "height", "auto"); geo.trH = parts.trw.offsetHeight;
    // folded layout for the answer + writ
    S(parts.lg, "height", "0px"); S(parts.lg, "overflow", "hidden");
    var body = $(".sp-body", panel), bodyH = body.clientHeight;
    var ansY = parts.ans.offsetTop + parts.ans.offsetHeight, writB = parts.writ.offsetTop + parts.writ.offsetHeight;
    var s1 = Math.max(0, ansY - bodyH + 24), s2 = Math.max(0, writB - bodyH + 28);
    geo.scroll = function (t) { return lerp(0, s1, EP(t, C.rowsA[0], C.rowsA[0] + .5, E.outCubic)) + (s2 - s1) * EP(t, C.writ, C.writ + .6, E.outQuint); };
    geo.rowAv = parts.rows.map(function (r) { var o = offsetIn($(".avatar", r), panel); return { x: ox + o.x + 11, y: oy + o.y + 11 }; });
    var oc = offsetIn(parts.cin, panel); geo.cin = { x: ox + oc.x, y: oy + oc.y + 10 };
    var ob = offsetIn(parts.approve, panel); geo.btn = { x: ox + ob.x + parts.approve.offsetWidth * .4, y: oy + ob.y + parts.approve.offsetHeight * .5 };
  };
})();
