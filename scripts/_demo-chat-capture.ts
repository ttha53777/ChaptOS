// Captures the "Exam week" Ask Chapt demo from the REAL widget: six scripted
// turns are streamed into it through an in-page fetch override (no LLM, no
// route to the server), the two Submit calls are answered in-page (no writes),
// and the widget is SAMPLED as it plays — header (the talking tile), body,
// dock and thread scroll, every ~60ms, deduped, with real timings — so
// scripts/_demo-chat-build.mjs can replay it as a standalone page.
//
// What a DOM sample can't hold is replayed by the player instead: the welcome
// → thread flight (ChatWidget's WAAPI) and the mark's answering pencil (its
// keyframes are read off the live animations here and stored).
//
//   tsx --env-file=.env.local scripts/_demo-chat-capture.ts
// (BASE=http://localhost:3000 SLUG=lpe THEME=ivory OUT=<json path>)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const THEME = process.env.THEME ?? "ivory";
const OUT = process.env.OUT ?? "/tmp/demo-chat.json";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });

// The story's week: Mon Nov 30 – Sun Dec 6 2026, "now" is Monday 10am.
const NOW = "2026-11-30T10:00:00";
const cat = (slug: string, label: string) => ({ slug, label, color: null, colorDark: null });
const ev = (id: number, date: string, time: string, title: string, c: [string, string], place: string, mandatory = false) =>
  ({ ref: { type: "event", id }, kind: "event", date, time, title, cat: cat(...c), place, mandatory, mine: false, attended: null });

type Frame = { e: string; d: unknown; wait?: number };

/** The headline streamed ahead of the rows, a few words at a time. */
function drafts(verdict: string): Frame[] {
  const words = verdict.split(" ");
  const out: Frame[] = [];
  for (let n = 2; n < words.length; n += 2) out.push({ e: "verdict_draft", d: { verdict: words.slice(0, n).join(" ") }, wait: 110 });
  out.push({ e: "verdict_draft", d: { verdict }, wait: 110 });
  return out;
}

function turn(steps: Array<[string, string, string]>, tail: Frame[]): Frame[] {
  const f: Frame[] = [{ e: "open", d: {} }];
  steps.forEach(([verb, source], i) => f.push({ e: "step", d: { id: String(i), verb, source }, wait: i === 0 ? 450 : 120 }));
  steps.forEach(([, , finding], i) => {
    f.push({ e: "step_start", d: { id: String(i) }, wait: 350 });
    f.push({ e: "step_done", d: { id: String(i), finding }, wait: 1500 });
  });
  f.push({ e: "composing", d: {}, wait: 300 });
  for (const t of tail) {
    const a = t.e === "answer" ? (t.d as { verdict?: string }) : null;
    if (a?.verdict) f.push(...drafts(a.verdict));
    f.push({ ...t, wait: a ? 500 : 700 });
  }
  f.push({ e: "done", d: {}, wait: 100 });
  return f;
}

const week = [
  ev(9102, "2026-12-03", "7:00 PM", "General meeting", ["chapter", "Meeting"], "Union 204", true),
  ev(9103, "2026-12-05", "7:00 PM", "Holiday social", ["party", "Social"], "The Commons"),
];
const after = ev(9104, "2026-12-10", "7:00 PM", "General meeting", ["chapter", "Meeting"], "Union 204", true);

const TRIP = "Spring trip to the lake?";
const excuseCard = {
  action: "propose_submit_excuse", endpoint: "/api/excuses", method: "POST",
  payload: { calendarEventId: 9102, reason: "Chem exam at 7" },
  summary: 'Excuse for "General meeting" (2026-12-03): Chem exam at 7. An officer reviews it.',
  display: { kind: "excuse", title: "Submit an excuse", rows: [
    { k: "Event", v: "General meeting" }, { k: "Date", v: "2026-12-03", em: true },
    { k: "Reason", v: "Chem exam at 7" }, { k: "Review", v: "Pending officer review" },
  ] },
  perm: { name: null, label: "Just you", canApprove: true }, sig: null, iat: Date.parse(NOW),
};
const voteCard = {
  action: "propose_cast_vote", endpoint: "/api/polls/9200/vote", method: "POST",
  payload: { optionId: 1 },
  summary: `Vote "Yes, I'm in" on "${TRIP}".`,
  display: { kind: "poll", title: "Cast your vote", rows: [
    { k: "Poll", v: TRIP }, { k: "Your vote", v: "Yes, I'm in", em: true },
  ] },
  perm: { name: null, label: "Just you", canApprove: true }, sig: null, iat: Date.parse(NOW),
};

// `tap` = the turn is asked by clicking that follow chip on the previous
// answer, not typed. `caption` = the one line the player shows over the turn.
const TURNS: Array<{ q: string; tap?: string; caption: string; frames: Frame[] }> = [
  {
    q: "exam week. what can't i skip?",
    caption: "Ask in plain words.",
    frames: turn(
      [["Scanning this week", "Timeline", "2 events"], ["Checking open polls", "Polls", "1 closes Fri"]],
      [{ e: "answer", d: {
        verdict: "Just one you can't skip: *Thursday's general meeting*. The lake trip poll (Apr 18–20, about $60) closes Friday too.",
        rows: week.map(it => ({ kind: "event", title: it.title, ref: it.ref, event: { date: it.date, turnout: null } })),
        follows: [
          { label: "Vote yes on the trip", ask: "Vote yes on the spring trip" },
          { label: "Vote no", ask: "Vote no on the spring trip" },
        ],
        sources: ["Timeline", "Polls"],
        shape: { type: "week", start: "2026-11-30", items: week, after },
      } }],
    ),
  },
  {
    q: "Vote yes on the spring trip", tap: "Vote yes on the trip",
    caption: "One tap to vote.",
    frames: turn(
      [["Drafting your vote", "Polls", TRIP]],
      [
        { e: "proposal", d: voteCard },
        { e: "text", d: { delta: "Your vote is ready. Submit to cast it." } },
      ],
    ),
  },
  {
    q: "excuse me thursday, chem exam at 7",
    caption: "It drafts the excuse for you.",
    frames: turn(
      [["Drafting your excuse", "Attendance", "General meeting · Dec 3"]],
      [
        { e: "proposal", d: excuseCard },
        { e: "text", d: { delta: "Here's your excuse for Thursday. Submit it when you're ready." } },
      ],
    ),
  },
];

// The in-page sampler (a string: tsx would wrap named closures in __name()).
// prior = how many thread children belong to earlier turns; they're cut from
// each body sample (the player re-inserts them at <!--PRIOR-->).
const SAMPLER = `(function(){
  var CLK = /(<span class="wl-clock"[^>]*>)[^<]*(<\\/span>)/g;
  function snap(prior) {
    var root = document.querySelector(".chat-root");
    var body = root.querySelector(".cs-body").cloneNode(true);
    var th = body.querySelector(".cs-thread");
    if (th) { for (var i = 0; i < prior && th.firstChild; i++) th.removeChild(th.firstElementChild); th.insertBefore(document.createComment("PRIOR"), th.firstChild); }
    var dock = root.querySelector(".cs-dock");
    var liveTh = root.querySelector(".cs-thread");
    return {
      scene: root.getAttribute("data-scene"),
      spot: root.querySelector(".cs-spot").className,
      bar: root.querySelector(".cs-bar").outerHTML,
      body: body.innerHTML.replace(CLK, "$1$2"),
      dock: dock ? dock.outerHTML : "",
      scroll: liveTh ? Math.round(liveTh.scrollTop) : 0,
    };
  }
  window.__snap = snap;
  window.__startSampling = function (prior) {
    var t0 = performance.now(), last = null, out = [];
    window.__samples = out;
    function tick() {
      var s = snap(prior);
      var key = s.scene + s.spot + s.bar + s.body + s.dock;
      if (!last || last.key !== key || Math.abs(last.scroll - s.scroll) > 1) {
        s.t = Math.round(performance.now() - t0); out.push(s); last = { key: key, scroll: s.scroll };
      }
      // The pencil's keyframes, read once off the live animations.
      if (!window.__pencil) {
        var svg = document.querySelector(".cs-mark svg");
        if (svg && svg.getAttribute("data-state") === "answering") {
          var an = svg.getAnimations({ subtree: true }).filter(function (a) { return a.effect && a.effect.target && a.effect.getKeyframes; });
          if (an.length >= 4) window.__pencil = an.map(function (a) {
            var t = a.effect.getTiming();
            return { cls: a.effect.target.getAttribute("class").split(" ")[0], kf: a.effect.getKeyframes().map(function (k) {
              var o = {}; for (var p in k) if (p !== "computedOffset" && p !== "composite" && k[p] != null) o[p] = k[p]; return o;
            }), duration: t.duration, easing: t.easing };
          });
        }
      }
    }
    tick();
    window.__sampler = setInterval(tick, 60);
  };
  window.__stopSampling = function () { clearInterval(window.__sampler); return window.__samples; };
})()`;

(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true, name: true } });
  await prisma.$disconnect();

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(admin.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  await ctx.addInitScript(theme => {
    try { localStorage.setItem("chaptos:theme:v1", theme); localStorage.setItem("chaptos_chat_seen_v1", "1"); } catch {}
    const w = window as unknown as { __frames: Array<{ e: string; d: unknown; wait?: number }> };
    w.__frames = [];
    const real = window.fetch.bind(window);
    const enc = new TextEncoder();
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      if (url.includes("/api/ai/chat") && !url.includes("/api/ai/chat/")) {
        if (method === "GET") return Promise.resolve(new Response(JSON.stringify({ enabled: true }), { headers: { "content-type": "application/json" } }));
        const frames = w.__frames;
        const body = new ReadableStream({
          async start(c) {
            for (const f of frames) {
              if (f.wait) await new Promise(r => setTimeout(r, f.wait));
              c.enqueue(enc.encode(`event: ${f.e}\ndata: ${JSON.stringify(f.d)}\n\n`));
            }
            c.close();
          },
        });
        return Promise.resolve(new Response(body, { headers: { "content-type": "text/event-stream" } }));
      }
      // The Submit buttons, and any other write: answered here, never sent.
      if (method !== "GET") {
        return Promise.resolve(new Response(JSON.stringify({ id: 1, ok: true }), { headers: { "content-type": "application/json" } }));
      }
      return real(input, init);
    };
  }, THEME);

  const p = await ctx.newPage();
  // Time flows from NOW (setFixedTime would freeze the working line's clock).
  await p.clock.setSystemTime(new Date(NOW));
  p.on("pageerror", e => console.log("PAGEERROR", String(e).slice(0, 300)));
  await p.route("**/api/auth/me", async r => {
    const res = await r.fetch();
    const j = await res.json() as { terms?: { version: string; acceptedVersion: string | null } };
    if (j.terms) j.terms.acceptedVersion = j.terms.version;
    return r.fulfill({ response: res, json: j });
  });
  await p.goto(`${BASE}/org/${SLUG}`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.waitForSelector(".chat-launcher", { timeout: 120000 });
  await p.waitForTimeout(2500);
  await p.click(".chat-launcher");
  await p.waitForSelector(".cs-spot .cs-welcome");
  await p.waitForTimeout(1200);
  await p.evaluate(SAMPLER);
  const landing = await p.evaluate("document.querySelector('.chat-root').outerHTML") as string;

  type Sample = { t: number; scene: string; spot: string; bar: string; body: string; dock: string; scroll: number };
  const turns: Array<{ q: string; tap?: string; caption: string; prior: string; pre: Sample | null; samples: Sample[] }> = [];
  for (const [i, t] of TURNS.entries()) {
    await p.evaluate(f => { (window as unknown as { __frames: unknown }).__frames = f; }, t.frames);
    const prior = await p.evaluate(n => {
      const th = document.querySelector(".cs-thread");
      return th ? Array.from(th.children).slice(0, n).map(c => c.outerHTML).join("") : "";
    }, i * 2);
    let pre: Sample | null = null;
    if (!t.tap) {
      await p.fill(".composer textarea", t.q);
      await p.waitForTimeout(700);
      pre = await p.evaluate(n => (window as unknown as { __snap: (n: number) => Sample }).__snap(n), i * 2);
    }
    await p.evaluate(n => (window as unknown as { __startSampling: (n: number) => void }).__startSampling(n), i * 2);
    if (t.tap) await p.locator(".cs-thread .msg.ai").last().locator(".follows .chip", { hasText: t.tap }).click();
    else await p.keyboard.press("Enter");
    // The turn is over when its reply has an answer, text or a card, and the stream is done.
    await p.waitForFunction(n => {
      const m = document.querySelectorAll(".cs-thread .msg.ai")[n] as HTMLElement | undefined;
      return !!m && !m.querySelector(".wl.live");
    }, i, { timeout: 30000 });
    await p.waitForTimeout(1600);
    if (t.frames.some(f => f.e === "proposal")) {
      await p.locator(".cs-thread .msg.ai").last().locator('button[data-w="ratify"]').click();
      await p.waitForTimeout(1800);
    }
    const samples = await p.evaluate(() => (window as unknown as { __stopSampling: () => Sample[] }).__stopSampling());
    turns.push({ q: t.q, tap: t.tap, caption: t.caption, prior, pre, samples });
    console.log("turn", i, "samples", samples.length, "span", samples.at(-1)?.t, "ms");
  }
  const pencil = await p.evaluate(() => (window as unknown as { __pencil?: unknown }).__pencil ?? null);
  console.log("pencil", pencil ? (pencil as unknown[]).length + " anims" : "NOT CAPTURED");
  await p.screenshot({ path: OUT.replace(/\.json$/, ".png") });

  // The CSS these samples use, pruned by selector; fonts inlined. Selectors are
  // pruned against the live DOM, so park every distinct sample in it (hidden).
  const parts = new Set<string>([landing]);
  for (const t of turns) for (const s of [...(t.pre ? [t.pre] : []), ...t.samples]) {
    parts.add(`<div class="chat-root" data-scene="${s.scene}"><div class="cs-overlay"><div class="${s.spot}">${s.bar}<div class="cs-body">${s.body.replace("<!--PRIOR-->", t.prior)}</div>${s.dock}</div></div></div>`);
  }
  await p.evaluate(html => {
    const box = document.createElement("div");
    box.style.display = "none";
    box.innerHTML = html;
    document.body.appendChild(box);
  }, Array.from(parts).join(""));
  const captured = await p.evaluate(readFileSync("scripts/_demo-chat-capture.browser.js", "utf8")) as { css: string; fonts: Record<string, string>; html: Record<string, string>; body: Record<string, string> };

  for (const u of Object.keys(captured.fonts)) {
    try {
      const r = await fetch(u);
      captured.fonts[u] = `data:font/woff2;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
    } catch (e) { console.log("font fetch failed", u, String(e)); }
  }
  writeFileSync(OUT, JSON.stringify({ actor: admin.name, landing, turns, pencil, ...captured }));
  console.log("wrote", OUT, "css KB", Math.round(captured.css.length / 1024), "fonts", Object.keys(captured.fonts).length);
  await b.close();
  process.exit(0);
})();
