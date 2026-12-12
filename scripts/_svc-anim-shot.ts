// Drives add / edit / delete on /service with every /api/service-events call
// stubbed (nothing reaches the DB) and checks the card motion fires.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Route } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const TRACE = process.env.TRACE === "1";
const BASE = "http://localhost:3000", SLUG = "lpe", OUT = "_screenshots/svc-anim";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
const ev = (id: number, title: string, date: string) => ({ id, title, date, location: "Main quad", notes: "", createdAt: "2026-10-01T00:00:00Z", schedule: null, time: null });
let events = [ev(1, "Food bank shift", "2026-11-20"), ev(2, "Park cleanup", "2026-11-12"), ev(3, "Blood drive", "2026-10-28"), ev(4, "Beach sweep", "2026-10-10")];
let nextId = 10;
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  await ctx.addInitScript(() => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", "ivory"); } catch {} });
  const p = await ctx.newPage();
  p.on("pageerror", e => console.log("PAGEERROR", e.message));
  await p.route(/\/api\/service-events(\/.*)?(\?.*)?$/, async (r: Route) => {
    const req = r.request(), url = new URL(req.url()), method = req.method();
    const id = Number(url.pathname.split("/")[3]);
    console.log("stub", method, url.pathname);
    if (url.pathname.endsWith("/participation")) return r.fulfill({ json: [] });
    if (method === "GET") return r.fulfill({ json: events });
    if (method === "POST") { const body = JSON.parse(req.postData() || "{}"); const e = { ...ev(nextId++, body.title, body.date || "2026-11-15"), ...body }; events.push(e); return r.fulfill({ json: e }); }
    if (method === "PATCH") { const body = JSON.parse(req.postData() || "{}"); events = events.map(e => e.id === id ? { ...e, ...body } : e); return r.fulfill({ json: events.find(e => e.id === id) }); }
    if (method === "DELETE") { events = events.filter(e => e.id !== id); return r.fulfill({ json: { ok: true } }); }
    return r.continue();
  });
  await p.goto(`${BASE}/org/${SLUG}/service`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await p.addStyleTag({ content: "nextjs-portal,.ui-modal:has(.sg-submit){display:none!important}" + (process.env.NOBLUR ? ".ui-modal-scrim{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}" : "") + "" }).catch(() => {});
  await p.waitForSelector(".psv-ev", { timeout: 90000 });
  await p.waitForTimeout(1500);
  const state = () => p.evaluate(() => [...document.querySelectorAll(".psv-ev")].map(el => {
    const t = el.querySelector(".psv-main .t")?.childNodes[0]?.textContent;
    const anims = el.getAnimations({ subtree: false }).map(a => (a as CSSAnimation).animationName || "waapi");
    return `${t} [${el.className.replace("psv-ev", "").trim()}] ${anims.join(",")}`;
  }));
  console.log("initial", await state());
  const REC = `(() => {
    window.__rec = []; window.__on = true;
    const page = document.querySelector(".psv-page");
    const tick = t => {
      if (!window.__on) return;
      const top0 = page.getBoundingClientRect().top;
      const els = {};
      document.querySelectorAll(".psv-ev, .psv-sec").forEach(el => {
        const k = el.classList.contains("psv-sec") ? "§" + el.querySelector("h2").textContent : (el.querySelector(".psv-main .t")?.childNodes[0]?.textContent ?? "?");
        const r = el.getBoundingClientRect();
        els[k] = [Math.round((r.top - top0) * 10) / 10, Math.round(Number(getComputedStyle(el).opacity) * 100) / 100];
      });
      window.__rec.push({ t, els });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })()`;
  const startRec = () => p.evaluate(REC);
  const stopRec = async (label: string) => {
    const rec = await p.evaluate("(window.__on = false, window.__rec)") as { t: number; els: Record<string, [number, number]> }[];
    const gaps = rec.slice(1).map((f, i) => f.t - rec[i].t);
    const long = gaps.filter(g => g > 34).length;
    console.log(`\n== ${label}: ${rec.length} frames, worst frame ${Math.round(Math.max(...gaps))}ms, ${long} frames >34ms`);
    const moveStart = rec.findIndex((f, i) => i > 0 && JSON.stringify(f.els) !== JSON.stringify(rec[i - 1].els));
    gaps.forEach((g, i) => { if (g > 34) console.log(`  long frame ${Math.round(g)}ms ends at frame ${i + 1}; first visual change at frame ${moveStart}`); });
    const keys = new Set(rec.flatMap(f => Object.keys(f.els)));
    for (const k of keys) {
      const ys = rec.map(f => f.els[k]?.[0]);
      let maxStep = 0, reversals = 0, lastDir = 0, moved = 0;
      for (let i = 1; i < ys.length; i++) {
        const a = ys[i - 1], b = ys[i];
        if (a === undefined || b === undefined) continue;
        const d = b - a; moved += Math.abs(d);
        if (Math.abs(d) > Math.abs(maxStep)) maxStep = d;
        const dir = Math.abs(d) < 0.5 ? 0 : Math.sign(d);
        if (dir && lastDir && dir !== lastDir) reversals++;
        if (dir) lastDir = dir;
      }
      if (moved < 1 && !rec.some(f => f.els[k] && f.els[k][1] < 1)) continue;
      const path = ys.filter((y, i) => i % 3 === 0 && y !== undefined).map(y => Math.round(y!)).join(" ");
      console.log(`  ${k}: travelled ${Math.round(moved)}px, biggest single-frame step ${Math.round(maxStep)}px, reversals ${reversals}`);
      console.log(`     y every 3rd frame: ${path}`);
    }
  };

  // EDIT: rename Blood drive + move its date into Coming up.
  await p.locator(".psv-ev", { hasText: "Blood drive" }).locator(".psv-head").click();
  await p.click(".psv-ev.open .psv-btn:has-text('Edit')");
  await p.fill("#svc-title", "Blood drive (moved)");
  await p.locator("button.cef-chip:has-text('All day')").click().catch(() => {});
  await p.locator("input[type=date]").first().fill("2026-11-25");
  await startRec();
  if (TRACE) await b.startTracing(p, { path: `${OUT}/edit-trace.json`, categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8.execute", "blink.user_timing"] });
  await p.click("button:has-text('Save changes')");
  await p.waitForTimeout(1500);
  if (TRACE) await b.stopTracing();
  await stopRec("EDIT (rename + move to Coming up)");

  // DELETE Park cleanup.
  await p.locator(".psv-ev", { hasText: "Park cleanup" }).locator(".psv-head").click();
  await p.waitForTimeout(300);
  await startRec();
  await p.click(".psv-ev.open .psv-btn:has-text('Delete')");
  await p.waitForTimeout(1500);
  await stopRec("DELETE (Park cleanup, first card)");

  // ADD.
  await p.click(".psv-acts-top .psv-btn:has-text('New service event')");
  await p.fill("#svc-title", "Library shelving");
  await p.locator("button.cef-chip:has-text('All day')").click().catch(() => {});
  await p.locator("input[type=date]").first().fill("2026-11-08");
  await startRec();
  if (TRACE) await b.startTracing(p, { path: `${OUT}/add-trace.json`, categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8.execute", "blink.user_timing"] });
  await p.click("button:has-text('Log event')");
  await p.waitForTimeout(1800);
  if (TRACE) await b.stopTracing();
  await stopRec("ADD (Library shelving, lands first)");
  await p.locator(".psv-ev", { hasText: "Beach sweep" }).locator(".psv-head").click();
  await p.waitForTimeout(400);
  await startRec();
  await p.click(".psv-ev.open .psv-btn:has-text('Delete')");
  await p.waitForTimeout(1500);
  await stopRec("DELETE (Beach sweep, last card under Logged)");
  console.log("final", await state());
  await b.close();
})();
