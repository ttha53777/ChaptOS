// Assembles "_design/Ask Chapt Exam Week Demo.html" from the capture written by
// scripts/_demo-chat-capture.ts: the real widget's sampled DOM + pruned CSS +
// inlined fonts, plus a small player that replays the six turns for screen
// recording. Samples are morphed into the live DOM (nodes persist, so CSS
// transitions and the talking tile's poses ease exactly as in the app); the two
// Web Animations a snapshot can't hold — the welcome → thread flight and the
// tile's answering pencil — are re-run here from the widget's own parameters.
//   node scripts/_demo-chat-build.mjs <capture.json> [out.html]
import { readFileSync, writeFileSync } from "node:fs";

const [, , src, out = "_design/Ask Chapt Exam Week Demo.html"] = process.argv;
const j = JSON.parse(readFileSync(src, "utf8"));
const NAME = "Jordan Lee";
const first = j.actor.split(" ")[0];
const clean = s => s == null ? s : s.replaceAll(j.actor, NAME).replaceAll(first, NAME.split(" ")[0]);

let css = j.css;
for (const [u, data] of Object.entries(j.fonts)) if (data) css = css.replaceAll(u, data);

// Distinct strings go in one table; samples point into it.
const P = [], idx = new Map();
const put = s => { s = clean(s); if (!idx.has(s)) { idx.set(s, P.length); P.push(s); } return idx.get(s); };
const pack = s => [s.t ?? 0, s.scene, s.spot, put(s.bar), put(s.body), put(s.dock), s.scroll];
const turns = j.turns.map(t => ({ q: t.q, tap: t.tap ?? null, caption: t.caption ?? "", prior: put(t.prior), pre: t.pre ? pack(t.pre) : null, s: t.samples.map(pack) }));
// The pencil: the four 2s cycles on one timeline (ChaptMark.tsx), not the CSS transitions around them.
const pencil = (j.pencil ?? []).filter(a => a.duration === 2000 && a.kf.length > 10).map(a => ({ cls: a.cls, kf: a.kf }));
const htmlAttrs = Object.entries(j.html).map(([k, v]) => `${k}="${v.replace(/"/g, "&quot;")}"`).join(" ");
const data = JSON.stringify({ landing: clean(j.landing), P, turns, pencil }).replace(/</g, "\\u003c");

const page = `<!doctype html>
<html ${htmlAttrs}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Exam Week Demo</title>
<style>${css}</style>
<style>
/* ── Demo stage (not app CSS) ─────────────────────────────────────────────── */
body { margin: 0; min-height: 100vh; background: var(--paper, #f6f1e7); }
.demo-desk { position: fixed; inset: 0; background:
  radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--ink) 9%, transparent) 1px, transparent 0) 0 0 / 22px 22px,
  var(--paper, #f6f1e7); }
/* The widget is fixed to the viewport in the app; keep that, and never let a click do anything. */
#stage .chat-root button, #stage .chat-root form, #stage .chat-root textarea { pointer-events: none; }
#stage .cs-x, #stage .cs-close { visibility: hidden; }
/* Real UI, but not part of the story: kept out of the frame. */
#stage .apprchip, #stage .feedback { visibility: hidden; }

/* One line per beat, over the widget. */
.demo-cap { position: fixed; z-index: 1500; left: 50%; top: 26px; transform: translate(-50%, 6px); opacity: 0; pointer-events: none;
  font-family: var(--font-fraunces), Georgia, serif; font-weight: 600; font-size: 30px; letter-spacing: -.02em; color: var(--ink); white-space: nowrap;
  transition: opacity .4s ease, transform .5s cubic-bezier(.2,.8,.2,1); }
.demo-cap.on { opacity: 1; transform: translate(-50%, 0); }
@media (max-height: 820px) { .demo-cap { font-size: 22px; top: 14px; } }
.chat-launcher { display: none !important; }

/* Title cards */
.demo-card { position: fixed; inset: 0; z-index: 2000; display: grid; place-items: center; background: var(--paper, #f6f1e7);
  opacity: 0; pointer-events: none; transition: opacity .55s ease; }
.demo-card.on { opacity: 1; }
.demo-card .in-card { text-align: center; padding: 0 24px; max-width: 760px; }
.demo-card .kick { font-family: var(--font-geist-mono), ui-monospace, monospace; font-size: 13px; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
.demo-card h1 { font-family: var(--font-fraunces), Georgia, serif; font-weight: 600; letter-spacing: -.035em; line-height: 1.08;
  font-size: clamp(36px, 6vw, 68px); color: var(--ink); margin: 14px 0 0; text-wrap: balance; }
.demo-card h1 em { font-style: normal; position: relative; z-index: 0; white-space: nowrap; }
.demo-card h1 em::before { content: ''; position: absolute; z-index: -1; left: -.1em; right: -.1em; bottom: .06em; height: .45em;
  background: var(--pp-butter, #f7e3a1); border-radius: .4em .55em .38em .6em; transform: rotate(-.8deg); }
.demo-card p { font-family: var(--font-geist-sans), system-ui, sans-serif; font-size: 18px; color: var(--ink-soft); margin: 18px 0 0; }
.demo-card .brand { margin-top: 34px; display: inline-flex; align-items: center; gap: 9px; font-family: var(--font-fraunces), serif;
  font-weight: 600; font-size: 22px; color: var(--ink); letter-spacing: -.02em; }
.demo-card .brand .cmk { width: 30px; height: 30px; }
.demo-card .in-card > * { opacity: 0; transform: translateY(10px); transition: opacity .5s ease, transform .6s cubic-bezier(.2,.8,.2,1); }
.demo-card.on .in-card > * { opacity: 1; transform: none; }
.demo-card.on .in-card > :nth-child(2) { transition-delay: .12s; }
.demo-card.on .in-card > :nth-child(3) { transition-delay: .3s; }
.demo-card.on .in-card > :nth-child(4) { transition-delay: .5s; }

/* Controls (hidden in record mode) */
.demo-ctl { position: fixed; z-index: 3000; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; gap: 6px; align-items: center;
  background: var(--card, #fff); border: 1.5px solid var(--ink); border-radius: 999px; padding: 5px; box-shadow: 3px 3px 0 var(--pp-lilac, #d9d1ff);
  font: 600 12px/1 var(--font-geist-sans), system-ui, sans-serif; transition: opacity .2s; }
.demo-ctl button { all: unset; cursor: pointer; padding: 8px 13px; border-radius: 999px; color: var(--ink); }
.demo-ctl button:hover { background: var(--paper-2, #efe8da); }
.demo-ctl button.on { background: var(--ink); color: var(--paper, #fff); }
.demo-ctl .k { color: var(--muted); font-weight: 500; padding: 0 10px 0 4px; }
body.rec .demo-ctl { opacity: 0; pointer-events: none; }
body.rec, body.rec * { cursor: none !important; }
/* A chip about to be tapped (the cursor is hidden while recording). */
#stage .follows .chip.demo-hover { border-color: var(--ink); box-shadow: 2px 2px 0 var(--pp-lilac, #d9d1ff); transform: translate(-1px, -1px); transition: all .18s ease; }
@media (max-width: 720px) { .demo-ctl .k { display: none; } }
</style>
</head>
<body class="${(j.body.class ?? "").replace(/"/g, "")}">
<div class="demo-desk"></div>
<div id="stage"></div>
<div class="demo-cap" id="cap"></div>

<div class="demo-card" id="open"><div class="in-card">
  <div class="kick">Exam week</div>
  <h1>Three midterms. <em>No time</em> for club stuff.</h1>
  <p>Jordan opens Ask Chapt.</p>
</div></div>
<div class="demo-card" id="close"><div class="in-card">
  <div class="kick">Done in under a minute</div>
  <h1>Club stuff: <em>done.</em><br>Back to studying.</h1>
  <p>Ask your org anything.</p>
  <div class="brand"><span id="brand-mark"></span>Chaptos</div>
</div></div>

<div class="demo-ctl" id="ctl">
  <button id="b-play">▶ Play</button>
  <button id="b-static" class="on">Full conversation</button>
  <button id="b-rec">Record mode</button>
  <button id="b-speed">1×</button>
  <span class="k">Space play · R record · Esc stop</span>
</div>

<script>
const D = ${data};
const stage = document.getElementById("stage");
const $ = (s, el = document) => el.querySelector(s);
const FLIGHT_EASE = "cubic-bezier(.16,.9,.3,1.02)";   // ChatWidget.tsx
let run = 0;                       // bumps to cancel a playing sequence
let SPEED = Number(new URLSearchParams(location.search).get("speed")) || 1;
const sleep = ms => new Promise((res, rej) => { const r = run; setTimeout(() => (r === run ? res() : rej("stop")), ms / SPEED); });
const frag = html => { const t = document.createElement("template"); t.innerHTML = html; return t.content; };

// ── Morph: patch the live DOM toward a sample, keeping every node that matches
// so CSS transitions run between states instead of restarting.
function sameKind(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return false;
  if (a.nodeType !== 1) return true;
  const ca = (a.getAttribute("class") || "").split(" ")[0], cb = (b.getAttribute("class") || "").split(" ")[0];
  return ca === cb;
}
function morph(a, b) {
  if (a.nodeType === 3 || a.nodeType === 8) { if (a.data !== b.data) a.data = b.data; return; }
  for (const at of Array.from(a.attributes)) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of Array.from(b.attributes)) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  if (a.nodeName === "TEXTAREA" || a.classList.contains("wl-clock")) return;
  morphKids(a, b);
}
function morphKids(a, b) {
  const kb = Array.from(b.childNodes);
  let i = 0;
  for (; i < kb.length; i++) {
    const ca = a.childNodes[i], cb = kb[i];
    if (!ca) a.appendChild(cb);
    else if (sameKind(ca, cb)) morph(ca, cb);
    else a.replaceChild(cb, ca);
  }
  while (a.childNodes.length > i) a.removeChild(a.lastChild);
}

// ── The tile's pencil (ChaptMark.tsx): four 2s cycles pinned to one start.
let pencilAnims = [];
function syncPencil(root) {
  const svg = $(".cs-mark svg", root);
  const on = svg?.getAttribute("data-state") === "answering";
  if (on && !pencilAnims.length && D.pencil.length) {
    pencilAnims = D.pencil.map(p => svg.querySelector("." + p.cls)?.animate(p.kf, { duration: 2000, iterations: Infinity, easing: "linear" })).filter(Boolean);
    const t0 = document.timeline.currentTime;
    for (const a of pencilAnims) a.startTime = t0;
  } else if (!on && pencilAnims.length) {
    const done = pencilAnims; pencilAnims = [];
    setTimeout(() => done.forEach(a => a.cancel()), 220);
  }
}

// ── Mounting and applying samples.
let root = null, prior = "";
function mountLanding() {
  pencilAnims.forEach(a => a.cancel()); pencilAnims = [];
  stage.innerHTML = D.landing;
  root = $(".chat-root", stage);
  return root;
}
function apply(s, opts = {}) {
  const [, scene, spot, bar, body, dock, scroll] = s;
  root.setAttribute("data-scene", scene);
  const sp = $(".cs-spot", root);
  if (sp.className !== spot) sp.className = spot;
  morph($(".cs-bar", root), frag(D.P[bar]).firstElementChild);
  morphKids($(".cs-body", root), frag(D.P[body].replace("<!--PRIOR-->", prior)));
  const d = $(".cs-dock", root);
  if (D.P[dock]) { const nd = frag(D.P[dock]).firstElementChild; d ? morph(d, nd) : sp.appendChild(nd); }
  else if (d) d.remove();
  const th = $(".cs-thread", root);
  if (th && !opts.noScroll && Math.abs(th.scrollTop - scroll) > 1) th.scrollTop = scroll;
  syncPencil(root);
}

// The working line's clock, ticked here (samples carry it blank).
let clockFrom = 0, clockTimer = 0;
function fmtElapsed(ms) { const s = Math.max(0, ms) / 1000; return s < 60 ? s.toFixed(1) + "s" : Math.floor(s / 60) + "m " + String(Math.floor(s % 60)).padStart(2, "0") + "s"; }
function startClock() {
  clockFrom = performance.now(); clearInterval(clockTimer);
  const tick = () => root && root.querySelectorAll(".wl-clock").forEach(c => { c.textContent = fmtElapsed((performance.now() - clockFrom) * SPEED); });
  tick(); clockTimer = setInterval(tick, 100);
}

// ── Static view: the whole conversation, settled.
function showStatic() {
  run++;
  capEl.classList.remove("on");
  clearInterval(clockTimer);
  document.querySelectorAll(".demo-card").forEach(c => c.classList.remove("on"));
  mountLanding();
  const last = D.turns[D.turns.length - 1];
  prior = D.P[last.prior];
  apply(last.s[last.s.length - 1], { noScroll: true });
  idleMark();
  setBtn("b-static");
}
function idleMark() { const svg = root && $(".cs-mark svg", root); if (svg) { svg.setAttribute("data-state", "idle"); syncPencil(root); } }

async function type(text) {
  const ta = $(".composer textarea", root), send = $(".composer .send", root);
  ta.value = "";
  for (const ch of text) {
    ta.value += ch; if (send) send.disabled = false;
    await sleep(ch === " " ? 55 : 38 + Math.random() * 40);
  }
  await sleep(380);
  ta.value = "";                                   // sent: the widget clears the field
}

/** A follow chip, pressed: it lights, dips, and the turn starts. */
async function tap(label) {
  const chip = Array.from(root.querySelectorAll(".cs-thread .msg.ai:last-child .follows .chip")).find(c => c.textContent.trim() === label);
  if (!chip) return;
  const th = $(".cs-thread", root);
  const r = chip.getBoundingClientRect(), tr = th.getBoundingClientRect();
  if (r.bottom > tr.bottom - 12 || r.top < tr.top) { th.scrollTo({ top: th.scrollTop + r.bottom - tr.bottom + 40, behavior: "smooth" }); await sleep(700); }
  chip.classList.add("demo-hover"); await sleep(520);
  chip.animate([{ transform: "none" }, { transform: "scale(.96)" }, { transform: "none" }], { duration: 260 / SPEED, easing: "ease-out" });
  await sleep(300);
  chip.classList.remove("demo-hover");
}

/** The welcome → thread flight, as ChatWidget runs it (askFromWelcome + its layout effect). */
function leaveWelcome() {
  const comp = $(".brief .composer", root), field = $(".brief .composer textarea", root);
  if (!comp) return null;
  root.querySelectorAll(".brief h2, .brief .try").forEach((el, i) => el.animate(
    [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-8px)" }],
    { duration: 170 / SPEED, delay: i * 18 / SPEED, easing: "ease-in", fill: "forwards" },
  ));
  const cr = comp.getBoundingClientRect();
  return { comp: cr, x: field.getBoundingClientRect().left, y: cr.top + cr.height / 2 };
}
function land(from) {
  const comp = $(".cs-dock .composer", root);
  if (comp) {
    const cr = comp.getBoundingClientRect();
    comp.animate([
      { transform: \`translate(\${from.comp.left - cr.left}px, \${from.comp.top - cr.top}px)\`, width: \`\${from.comp.width}px\` },
      { transform: "none", width: \`\${cr.width}px\` },
    ], { duration: 560 / SPEED, easing: FLIGHT_EASE });
  }
  const users = root.querySelectorAll(".cs-thread .msg.user"), note = users[users.length - 1];
  if (note) {
    note.style.animation = "none";
    const nr = note.getBoundingClientRect(), cs = getComputedStyle(note);
    const dx = from.x - (nr.left + parseFloat(cs.paddingLeft)), dy = from.y - (nr.top + nr.height / 2);
    const bare = { borderColor: "transparent", backgroundColor: "transparent", boxShadow: "0 0 0 transparent" };
    note.animate([
      { transform: \`translate(\${dx}px, \${dy}px)\`, ...bare },
      { ...bare, offset: 0.45 },
      { transform: "none", borderColor: cs.borderColor, backgroundColor: cs.backgroundColor, boxShadow: cs.boxShadow },
    ], { duration: 620 / SPEED, easing: FLIGHT_EASE });
  }
  const turns = root.querySelectorAll(".cs-thread .msg.ai"), turn = turns[turns.length - 1];
  if (turn) {
    turn.style.animation = "none";
    turn.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
      { duration: 360 / SPEED, delay: 300 / SPEED, easing: "ease-out", fill: "backwards" });
  }
}

const capEl = document.getElementById("cap");
async function caption(text) {
  if (capEl.classList.contains("on")) { capEl.classList.remove("on"); await sleep(380); }
  capEl.textContent = text;
  if (text) capEl.classList.add("on");
}

async function play() {
  run++;
  setBtn("b-play");
  try {
    const open = document.getElementById("open"), close = document.getElementById("close");
    close.classList.remove("on");
    capEl.classList.remove("on");
    mountLanding();
    open.classList.add("on");
    await sleep(2900);
    open.classList.remove("on");
    await sleep(900);
    for (const t of D.turns) {
      prior = D.P[t.prior];
      await caption(t.caption);
      await sleep(700);
      if (t.tap) await tap(t.tap);
      else { apply(t.pre, { noScroll: true }); await type(t.q); }   // the tile hears you typing
      const from = $(".cs-welcome", root) ? leaveWelcome() : null;
      startClock();
      let at = 0;
      for (const s of t.s) {
        if (s[0] > at) await sleep(s[0] - at);
        at = s[0];
        const wasWelcome = !!$(".cs-welcome", root);
        apply(s);
        if (from && wasWelcome && s[1] === "thread") land(from);
      }
      clearInterval(clockTimer);
      // Let the answer sit; a long one gets read down before the next question.
      const th = $(".cs-thread", root), ai = th && th.lastElementChild;
      await sleep(1200);
      idleMark();
      const tall = !!ai && ai.getBoundingClientRect().height > th.clientHeight * .7;
      await sleep(tall ? 1800 : 2600);
      if (tall) { th.scrollTo({ top: th.scrollHeight, behavior: "smooth" }); await sleep(3200); }
    }
    await sleep(600);
    await caption("");
    await sleep(800);
    close.classList.add("on");
    setBtn(null);
  } catch (e) { if (e !== "stop") throw e; }
}

function setBtn(id) { document.querySelectorAll(".demo-ctl button").forEach(b => b.classList.toggle("on", b.id === id)); }
document.getElementById("b-play").onclick = play;
document.getElementById("b-static").onclick = showStatic;
const spd = document.getElementById("b-speed");
const SPEEDS = [1, 1.25, 1.6, 2];
spd.textContent = SPEED + "×";
spd.onclick = () => { SPEED = SPEEDS[(SPEEDS.indexOf(SPEED) + 1) % SPEEDS.length]; spd.textContent = SPEED + "×"; };
document.getElementById("b-rec").onclick = () => { document.body.classList.add("rec"); play(); };
addEventListener("keydown", e => {
  if (e.key === " ") { e.preventDefault(); document.body.classList.remove("rec"); play(); }
  else if (e.key === "r" || e.key === "R") { document.body.classList.add("rec"); play(); }
  else if (e.key === "Escape") { document.body.classList.remove("rec"); showStatic(); }
});
// The closing card's brand wears the same tile, smiling.
{ const m = frag(D.landing).querySelector(".cs-mark svg"); if (m) { m.setAttribute("data-state", "idle"); document.getElementById("brand-mark").replaceWith(m); } }
showStatic();
</script>
</body>
</html>
`;
writeFileSync(out, page);
console.log("wrote", out, Math.round(page.length / 1024), "KB", "parts", P.length);
