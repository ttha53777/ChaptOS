// Film engine: a pure function of time. window.seek(t) paints frame t; nothing
// carries state between frames (no transitions, timers, rAF or Math.random).
"use strict";

// ── format ───────────────────────────────────────────────────────────────────
// ?f=w → 1920×1080 (primary) · ?f=v → 1080×1920 (social). Scenes read F to lay out.
var F = (function () {
  var f = new URLSearchParams(location.search).get("f") || "w";
  return f === "v" ? { id: "v", w: 1080, h: 1920, v: true } : { id: "w", w: 1920, h: 1080, v: false };
})();
var W = F.w, H = F.h;

// ── math ─────────────────────────────────────────────────────────────────────
function clamp(x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return x < a ? a : x > b ? b : x; }
function lerp(a, b, u) { return a + (b - a) * u; }
function P(t, a, b) { return clamp((t - a) / (b - a)); }
var E = {
  lin: function (u) { return u; },
  outCubic: function (u) { return 1 - Math.pow(1 - u, 3); },
  inCubic: function (u) { return u * u * u; },
  inOutCubic: function (u) { return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; },
  outExpo: function (u) { return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u); },
  inExpo: function (u) { return u <= 0 ? 0 : Math.pow(2, 10 * u - 10); },
  inOutExpo: function (u) { return u <= 0 ? 0 : u >= 1 ? 1 : u < .5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2; },
  outQuint: function (u) { return 1 - Math.pow(1 - u, 5); },
  inOutQuint: function (u) { return u < .5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) / 2; },
  outBack: function (u) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); },
  inBack: function (u) { var c1 = 1.70158, c3 = c1 + 1; return c3 * u * u * u - c1 * u * u; },
};
// damped spring from 0→1 starting at t0; d = settle time
function spring(t, t0, d, bounce) {
  if (t <= t0) return 0;
  var x = (t - t0) / (d || .6);
  if (x >= 1.4) return 1;
  var b = bounce == null ? 1 : bounce;
  return 1 - Math.exp(-5.2 * x) * Math.cos(x * (4 + 7 * b));
}
// eased progress between a and b
function EP(t, a, b, e) { return (e || E.outExpo)(P(t, a, b)); }
// keyframes: [[t, v, ease], ...]; v number or array; ease shapes the segment arriving at that key
function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (var i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      var a = keys[i - 1], b = keys[i], u = (keys[i][2] || E.inOutCubic)((t - a[0]) / (b[0] - a[0]));
      if (typeof a[1] === "number") return lerp(a[1], b[1], u);
      return a[1].map(function (v, k) { return lerp(v, b[1][k], u); });
    }
  }
  return keys[keys.length - 1][1];
}
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// smooth seeded value noise for hand-held drift
function vnoise(seed) {
  var r = mulberry32(seed), pts = []; for (var i = 0; i < 256; i++) pts.push(r() * 2 - 1);
  return function (x) { var i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return lerp(pts[(i % 256 + 256) % 256], pts[((i + 1) % 256 + 256) % 256], s); };
}

// ── DOM ──────────────────────────────────────────────────────────────────────
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
function el(tag, cls, html, parent) {
  var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e); return e;
}
// cached style writes (seek is called per frame; skip no-op writes)
function S(e, k, v) { if (!e) return; var c = e.__s || (e.__s = {}); if (c[k] === v) return; c[k] = v; if (k.charAt(0) === "-") e.style.setProperty(k, v); else e.style[k] = v; }
function TX(e, v) { S(e, "transform", v); }
function OP(e, v) { S(e, "opacity", String(+v.toFixed(4))); }
function VIS(e, on) { S(e, "visibility", on ? "visible" : "hidden"); }
function TXT(e, s) { if (e.__t !== s) { e.__t = s; e.textContent = s; } }
function HTML(e, s) { if (e.__h !== s) { e.__h = s; e.innerHTML = s; } }
function CL(e, c, on) { if (!e) return; if (on) e.classList.add(c); else e.classList.remove(c); }
function px(v) { return v.toFixed(2) + "px"; }

// layout offset of e inside ancestor a (ignores transforms — offsetParent chain)
function offsetIn(e, a) { var x = 0, y = 0; while (e && e !== a) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y }; }
// shared geometry: the dashboard window (scene 02 morphs into it, scene 03 starts on it)
var DASH = { w: 1276, h: 812, s: F.v ? .78 : .9, cx: F.v ? 0 : 0, cy: F.v ? 120 : 14 };
DASH.rect = function () { return { x: W / 2 - DASH.w * DASH.s / 2 + DASH.cx, y: H / 2 - DASH.h * DASH.s / 2 + DASH.cy, w: DASH.w * DASH.s, h: DASH.h * DASH.s }; };
// typing: text revealed at cps from t0, with an ink caret while typing
function type(e, str, t, t0, cps, caret) {
  var n = t < t0 ? 0 : Math.min(str.length, Math.floor((t - t0) * (cps || 30)) + 1);
  var typing = t >= t0 && n < str.length;
  var on = caret !== false && (typing || (t >= t0 && t - (t0 + str.length / (cps || 30)) < .25));
  HTML(e, esc(str.slice(0, n)) + (on && Math.floor(t * 4) % 2 === 0 || typing && on ? '<i class="caret"></i>' : ""));
  return n;
}
function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
// a button press: sink into its hard shadow for 140ms
function press(btn, t, tp) {
  var d = t - tp, k = d < 0 || d > .22 ? 0 : d < .06 ? d / .06 : 1 - (d - .06) / .16;
  TX(btn, k ? "translate(" + px(1.5 * k) + "," + px(1.5 * k) + ")" : "none");
  S(btn, "boxShadow", k ? (2.5 * (1 - k)).toFixed(2) + "px " + (2.5 * (1 - k)).toFixed(2) + "px 0 var(--hs)" : "");
}
// money with fixed decimals
function money(v, d) { return "$" + v.toLocaleString("en-US", { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); }

// ── 3D camera ────────────────────────────────────────────────────────────────
// A world div lives inside a perspective viewport. cam {x,y,s,rx,ry,rz}: (x,y) is the
// world point at frame centre, s the on-plane scale (z derived), r* in degrees.
var PERSP = 2600;
function camTransform(c) {
  var z = PERSP - PERSP / Math.max(.02, c.s);
  return "translate3d(" + px(W / 2) + "," + px(H / 2) + ",0) translateZ(" + px(z) + ") rotateX(" + (c.rx || 0).toFixed(3) + "deg) rotateY(" + (c.ry || 0).toFixed(3) + "deg) rotateZ(" + (c.rz || 0).toFixed(3) + "deg) translate3d(" + px(-c.x) + "," + px(-c.y) + ",0)";
}
function camKeys(t, keys) {
  var v = kf(t, keys.map(function (k) { return [k[0], [k[1].x, k[1].y, k[1].s, k[1].rx || 0, k[1].ry || 0, k[1].rz || 0], k[2]]; }));
  return { x: v[0], y: v[1], s: v[2], rx: v[3], ry: v[4], rz: v[5] };
}

// ── kinetic type ─────────────────────────────────────────────────────────────
// Words rise out of a mask one by one, each on its own cue.
// spec: { lines: [[word, word…], …], at: [t per word], hi: {word index, t, color} }
function Kinetic(parent, cls, lines) {
  var root = el("div", "kin " + (cls || ""), null, parent), words = [];
  lines.forEach(function (ln) {
    var row = el("div", "kl", null, root);
    ln.forEach(function (w) {
      var m = el("span", "km", null, row);
      var inner = el("span", "kw", w.replace(/^\*/, ""), m);
      if (w.charAt(0) === "*") { m.classList.add("khi"); inner.insertAdjacentHTML("afterbegin", '<i class="mark"></i>'); }
      words.push({ m: m, w: inner, mark: $(".mark", inner) });
      row.appendChild(document.createTextNode(" "));
    });
  });
  return { root: root, words: words };
}
// in: per-word start times; out: [t0, t1] exit (words drop out, staggered); hiAt: time the marker swipes
function kinUpdate(k, t, ins, out, hiAt, dur) {
  k.words.forEach(function (w, i) {
    var a = ins[Math.min(i, ins.length - 1)] + (i >= ins.length ? (i - ins.length + 1) * .0625 : 0);
    var u = EP(t, a, a + (dur || .5), E.outExpo), y = (1 - u) * 112, r = (1 - u) * 6;
    if (out) { var o = EP(t, out[0] + i * .03, out[0] + i * .03 + (out[1] - out[0]), E.inExpo); y -= o * 112; r -= o * 4; }
    TX(w.w, "translateY(" + y.toFixed(2) + "%) rotate(" + r.toFixed(2) + "deg)");
    if (w.mark) TX(w.mark, "rotate(-1.2deg) scaleX(" + EP(t, hiAt, hiAt + .45, E.outQuint).toFixed(4) + ")");
  });
}

// ── grain ────────────────────────────────────────────────────────────────────
var GRAIN = (function () {
  var c = document.createElement("canvas"); c.width = c.height = 256;
  var g = c.getContext("2d"), id = g.createImageData(256, 256), r = mulberry32(7);
  for (var i = 0; i < id.data.length; i += 4) { var v = 128 + (r() + r() + r() - 1.5) * 120; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); return c.toDataURL();
})();

// ── scene registry + seek ────────────────────────────────────────────────────
var SCENES = [];
function scene(name, build, update) { SCENES.push({ name: name, win: TL.S[name], build: build, update: update }); }
var FILM, GR;
window.T = 0;
window.seek = function (t) {
  window.T = t;
  SCENES.forEach(function (s) {
    var on = t >= s.win[0] && t < s.win[1];
    S(s.root, "display", on ? "block" : "none");
    if (on) s.update(t, s);
  });
  // whip smear on every camera layer
  var sm = 0; for (var i = 0; i < TL.blur.length; i++) { var w = TL.blur[i]; if (t >= w[0] && t < w[1] && w[3]) sm = w[3] * Math.sin(Math.PI * (t - w[0]) / (w[1] - w[0])); }
  if (!window.__views) window.__views = $$(".view");
  window.__views.forEach(function (v) { S(v, "filter", sm > .35 ? "blur(" + sm.toFixed(2) + "px)" : "none"); });
  var fr = Math.round(t * 60), r = mulberry32(fr * 9973 + 1);
  S(GR, "backgroundPosition", Math.floor(r() * 256) + "px " + Math.floor(r() * 256) + "px");
  return t;
};
// accumulation motion-blur sample count for frame t (renderer averages sub-frames)
window.mb = function (t) {
  for (var i = 0; i < TL.blur.length; i++) if (t >= TL.blur[i][0] && t < TL.blur[i][1]) return TL.blur[i][2];
  return 1;
};
window.DUR = TL.dur;
window.READY = (async function () {
  if (document.readyState === "loading") await new Promise(function (r) { addEventListener("DOMContentLoaded", r); });
  FILM = $("#film");
  S(FILM, "width", W + "px"); S(FILM, "height", H + "px");
  document.documentElement.dataset.f = F.id;
  SCENES.forEach(function (s) { s.root = el("div", "scene sc-" + s.name, null, FILM); s.build(s.root, s); S(s.root, "display", "none"); });
  GR = el("div", "grain", null, FILM); S(GR, "backgroundImage", "url(" + GRAIN + ")");
  await Promise.all(['700 100px "Bricolage Grotesque"', '600 20px Inter', '400 20px Inter', '600 20px "IBM Plex Mono"', '500 20px "IBM Plex Mono"', '400 20px "IBM Plex Mono"'].map(function (f) { return document.fonts.load(f); }));
  await document.fonts.ready;
  await Promise.all($$("img").map(function (i) { return i.decode().catch(function () {}); }));
  SCENES.forEach(function (s) { if (s.measure) { S(s.root, "display", "block"); s.measure(s); S(s.root, "display", "none"); } });
  window.seek(+(new URLSearchParams(location.search).get("t") || 0));
  return true;
})();

// preview playback (not used by the renderer): ?play
if (new URLSearchParams(location.search).has("play")) {
  window.READY.then(function () {
    var t0 = performance.now(), off = +(new URLSearchParams(location.search).get("t") || 0);
    var a = new Audio("../out/mix.wav"); a.currentTime = off; a.play().catch(function () {});
    (function loop() { var t = off + (performance.now() - t0) / 1000; window.seek(t % TL.dur); requestAnimationFrame(loop); })();
  });
}
