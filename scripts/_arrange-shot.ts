// Dashboard Arrange mode, driven on the dev server (BASE, default :3001). The
// dev DB is prod, so the save PATCH is stubbed (body captured) and every other
// non-GET /api call is aborted.
// tsx --env-file=.env.local scripts/_arrange-shot.ts   (SLUG=… OUT=… ONLY=a,b BASE=…)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3001";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/arrange";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });

type Scene = { name: string; width: number; height?: number; theme?: string; withEvent?: boolean; withMetric?: boolean; act: (p: Page, log: (m: string) => void) => Promise<void> };
const order = (p: Page) => p.$$eval(".dash > .grid .col", cols => cols.map(c => [...c.querySelectorAll(":scope > [data-w]")].map(d => (d as HTMLElement).dataset.w).join(",")).join(" | "));
const topSpot = (p: Page) => p.$$eval(".dash > .ar-top > [data-w], .dash > .dw-top", es => es.map(e => (e as HTMLElement).dataset.w).join(",") || "(empty)");
const tray = (p: Page) => p.$$eval(".ar-tray .ar-it b", bs => bs.map(b => b.textContent).join(", "));
const nums = (p: Page) => p.$$eval(".dash .ledger .measure:not(.dn-add) .k", ks => ks.map(k => k.textContent?.trim()).join(", "));
const enter = async (p: Page) => { await p.click(".ba-chip.customize"); await p.waitForSelector(".ar-bar"); await p.waitForTimeout(450); };
const center = async (p: Page, sel: string) => { const b = (await p.locator(sel).first().boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
/** Mouse-drag `from` to a point; the drag starts past the 6px threshold. */
async function drag(p: Page, from: string, to: { x: number; y: number }, mid?: () => Promise<void>) {
  const a = await center(p, from);
  await p.mouse.move(a.x - 30, a.y);
  await p.mouse.down();
  await p.mouse.move(a.x - 20, a.y + 10, { steps: 3 });
  await p.mouse.move(to.x, to.y, { steps: 14 });
  await p.waitForTimeout(150);
  if (mid) await mid();
  await p.mouse.up();
  await p.waitForTimeout(450);
}

let patched: unknown[] = [];

(async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const member = await prisma.membership.findFirst({ where: { organizationId: org.id, isOrgAdmin: false }, select: { brotherId: true } });
  await prisma.$disconnect();

  const scenes: Scene[] = [
    { name: "a-normal", width: 1440, act: async (p, log) => { log(`top: ${await topSpot(p)} · grid: ${await order(p)}`); log(`numbers: ${await nums(p)}`); } },
    { name: "p2-cards", width: 1440, withEvent: true, act: async (p, log) => {
      await p.waitForSelector(".rd-row:not(.rd-skel), .rd .un-empty, .rd .sec-err", { timeout: 30000 }).catch(() => {});
      log(`up next: ${await p.locator(".un").innerText().then(t => t.replace(/\s+/g, " ")).catch(() => "none")}`);
      log(`docs: ${await p.locator(".rd").innerText().then(t => t.replace(/\s+/g, " ")).catch(() => "none")}`);
      await p.locator(".un").scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${OUT}/p2-cards-upnext.png` });
      if (await p.locator(".un-hit").count()) {
        await p.locator(".un-hit").click();
        await p.waitForTimeout(500);
        log(`peek opened: ${await p.locator("[role=dialog]").count() > 0}`);
      }
    } },
    { name: "p2-pin-move", width: 1440, act: async (p, log) => {
      await enter(p);
      log(`top: ${await topSpot(p)} · grid: ${await order(p)}`);
      await p.screenshot({ path: `${OUT}/p2-pin-move-before.png` });
      const rail = await center(p, '.col[data-col="rail"] > [data-w]:nth-child(2)');
      log(`aiming at ${await p.locator('.col[data-col="rail"] > [data-w]:nth-child(2)').getAttribute("data-w")} y=${Math.round(rail.b.y)}`);
      await drag(p, '.ar-top [data-w="announcement"]', { x: rail.x, y: rail.b.y + 4 }, async () => {
        log(`mid: ${await order(p)} · rail tops: ${await p.$$eval('.col[data-col="rail"] > [data-w]', es => es.map(e => `${(e as HTMLElement).dataset.w}@${Math.round(e.getBoundingClientRect().top)}`).join(" "))}`);
      });
      log(`pin → side: top: ${await topSpot(p)} · grid: ${await order(p)}`);
      await p.screenshot({ path: `${OUT}/p2-pin-move-arranged.png` });
      await p.click(".ar-btn.ink");
      await p.waitForSelector(".ar-bar", { state: "detached" });
      await p.waitForTimeout(900);
      log(`saved: ${JSON.stringify(patched.at(-1))}`);
      log(`after save: top: ${await topSpot(p)} · grid: ${await order(p)} · in-col note: ${await p.locator(".pinned.in-col").count()}`);
      await p.locator('[data-w="announcement"]').scrollIntoViewIfNeeded().catch(() => {});
    } },
    { name: "p2-pin-back", width: 1440, act: async (p, log) => {
      await enter(p);
      await p.locator('.ar-top [data-w="announcement"]').focus();
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(400);
      log(`↓ from top: top: ${await topSpot(p)} · grid: ${await order(p)}`);
      await p.screenshot({ path: `${OUT}/p2-pin-back-empty-top.png` });
      await p.keyboard.press("ArrowUp");
      await p.waitForTimeout(400);
      log(`↑ back: top: ${await topSpot(p)} · grid: ${await order(p)}`);
      await p.locator('.ar-top [data-w="announcement"] .ar-x').click();
      await p.waitForTimeout(400);
      log(`× : top: ${await topSpot(p)} · tray: ${await tray(p)}`);
      await p.locator('.ar-tray [data-w="announcement"]').click();
      await p.waitForTimeout(400);
      log(`tap in tray: top: ${await topSpot(p)} · tray: ${await tray(p) || "(empty)"}`);
      // drag from the side column back up into the top spot
      await p.locator('.ar-top [data-w="announcement"]').focus();
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(400);
      const t = await center(p, ".ar-top");
      await drag(p, '.col [data-w="announcement"]', t);
      log(`drag back to top: top: ${await topSpot(p)} · grid: ${await order(p)}`);
    } },
    { name: "p2-docs-day", width: 1440, theme: "ivory", withEvent: true, act: async p => {
      await p.waitForSelector(".rd-row:not(.rd-skel), .rd .un-empty", { timeout: 30000 }).catch(() => {});
      await p.evaluate(() => document.querySelector(".rd")!.scrollIntoView({ block: "end" }));
      await p.waitForTimeout(300);
    } },
    { name: "p3-cards", width: 1440, withMetric: true, act: async (p, log) => {
      await enter(p);
      log(`tray: ${await tray(p)}`);
      for (const k of ["money", "dues", "service", "gpa", "social"]) {
        const t = p.locator(`.ar-tray [data-w="${k}"]`);
        if (await t.count()) { await t.click(); await p.waitForTimeout(350); } else log(`no ${k} tile (org doesn't track it)`);
      }
      const m = p.locator('.ar-tray [data-w^="metric:"]').first();
      if (await m.count()) { await m.click(); await p.waitForTimeout(350); }
      log(`after adding: ${await order(p)} · tray: ${await tray(p) || "(empty)"}`);
      await p.click(".ar-btn.ink");
      await p.waitForSelector(".ar-bar", { state: "detached" });
      // The shared DB is slow: wait until no opt-in card is still a skeleton.
      await p.waitForFunction(() => document.querySelectorAll(".dash .tk").length > 0 && !document.querySelector(".dash .tk .tk-skel"), null, { timeout: 60000 }).catch(() => log("some cards still loading after 60s"));
      log(`saved main: ${JSON.stringify((patched.at(-1) as { dashboardLayout: { main: string[] } }).dashboardLayout.main)}`);
      for (const card of await p.locator(".dash .tk").all()) {
        const name = (await card.getAttribute("aria-label"))!.replace(/\W+/g, "-").toLowerCase();
        await card.scrollIntoViewIfNeeded();
        log(`${name}: ${(await card.innerText()).replace(/\s+/g, " ").slice(0, 170)}`);
        await card.screenshot({ path: `${OUT}/p3-${name}.png` });
      }
    } },
    { name: "p3-day", width: 1440, theme: "ivory", withMetric: true, act: async p => {
      await enter(p);
      for (const k of ["gpa", "service", "money", "dues"]) { const t = p.locator(`.ar-tray [data-w="${k}"]`); if (await t.count()) { await t.click(); await p.waitForTimeout(300); } }
      await p.click(".ar-btn.ink");
      await p.waitForSelector(".ar-bar", { state: "detached" });
      await p.waitForFunction(() => document.querySelectorAll(".dash .tk").length > 0 && !document.querySelector(".dash .tk .tk-skel"), null, { timeout: 60000 }).catch(() => {});
      await p.locator('.dash .tk').first().scrollIntoViewIfNeeded();
    } },
    { name: "p3-phone", width: 390, height: 860, withMetric: true, act: async p => {
      await enter(p);
      for (const k of ["gpa", "social"]) { const t = p.locator(`.ar-tray [data-w="${k}"]`); if (await t.count()) { await t.click(); await p.waitForTimeout(300); } }
      await p.screenshot({ path: `${OUT}/p3-phone-tray.png` });
      await p.click(".ar-btn.ink");
      await p.waitForSelector(".ar-bar", { state: "detached" });
      await p.waitForFunction(() => document.querySelectorAll(".dash .tk").length > 0 && !document.querySelector(".dash .tk .tk-skel"), null, { timeout: 60000 }).catch(() => {});
      await p.locator('.dash .tk').first().scrollIntoViewIfNeeded();
    } },
    { name: "p2-phone", width: 390, height: 860, withEvent: true, act: async p => { await p.locator(".un").scrollIntoViewIfNeeded(); } },
    { name: "b-arranging", width: 1440, act: async (p, log) => { await enter(p); log(`grid: ${await order(p)}`); log(`tray: ${await tray(p) || "(empty)"}`); } },
    { name: "c-drag", width: 1440, act: async (p, log) => {
      await enter(p);
      const top = await center(p, '.col[data-col="main"] > [data-w]');
      await drag(p, '[data-w="activity"].ar-strip', { x: top.x, y: top.b.y + 4 });
      log(`activity → top of main: ${await order(p)}`);
      const t = await center(p, ".ar-tray");
      await drag(p, '[data-w="members"].ar-strip', t);
      log(`members → tray: ${await order(p)} · tray: ${await tray(p)}`);
      log(`toast: ${await p.locator(".ar-toast span").innerText().catch(() => "?")}`);
      await p.screenshot({ path: `${OUT}/c-drag-mid.png` });
      // drag it back up out of the tray into the side column
      const rail = await center(p, '.col[data-col="rail"]');
      await drag(p, '.ar-tray [data-w="members"]', { x: rail.x, y: rail.b.y + 40 });
      log(`members ← tray into side: ${await order(p)} · tray: ${await tray(p) || "(empty)"}`);
      await p.keyboard.press("Meta+z");
      await p.waitForTimeout(300);
      log(`⌘Z: ${await order(p)} · tray: ${await tray(p)}`);
      await p.locator('.ar-tray [data-w="members"]').click();
      await p.waitForTimeout(450);
      log(`tap members in tray: ${await order(p)} · tray: ${await tray(p) || "(empty)"}`);
    } },
    { name: "d-numbers", width: 1440, act: async (p, log) => {
      await enter(p);
      log(`numbers: ${await nums(p)}`);
      await p.locator(".dn-x").first().click();
      await p.waitForTimeout(300);
      log(`after ×: ${await nums(p)} · add slot: ${await p.locator(".dn-add span").innerText()}`);
      await p.locator(".dn-add").click();
      await p.waitForSelector(".dn-pick");
      log(`add picker: ${await p.$$eval(".dn-pick button", b => b.map(x => `${x.textContent?.trim()}${(x as HTMLButtonElement).disabled ? "(off)" : ""}`).join(" / "))}`);
      await p.screenshot({ path: `${OUT}/d-numbers-pick.png` });
      await p.locator('.dn-pick button:not(:disabled)').last().click();
      await p.waitForTimeout(300);
      log(`after add: ${await nums(p)}`);
      await p.locator(".dn-cover").first().click();
      await p.waitForSelector(".dn-pick");
      const third = await p.locator(".dn-pick button small").first().innerText().catch(() => "");
      await p.locator(".dn-pick button:has(small)").first().click();
      await p.waitForTimeout(300);
      log(`swap with "${third}": ${await nums(p)}`);
      for (let i = 0; i < 3; i++) { if (await p.locator(".dn-x").count()) { await p.locator(".dn-x").first().click(); await p.waitForTimeout(250); } }
      log(`all removed → slot: ${await p.locator(".dn-add span").innerText().catch(() => "none")} solo=${await p.locator(".dn.solo").count()}`);
    } },
    { name: "e-keyboard", width: 1440, act: async (p, log) => {
      await enter(p);
      await p.locator('.ar-strip[data-w="needs"]').focus();
      await p.keyboard.press("ArrowRight");
      await p.waitForTimeout(400);
      log(`needs → side: ${await order(p)} focused=${await p.evaluate(() => (document.activeElement as HTMLElement)?.dataset?.w)}`);
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(400);
      log(`needs ↓: ${await order(p)}`);
      await p.keyboard.press("Delete");
      await p.waitForTimeout(400);
      log(`needs Delete: ${await order(p)} · tray: ${await tray(p)}`);
      const band = p.locator(".ar-bands .ar-strip").first();
      if (await band.count()) {
        const id = await band.getAttribute("data-w");
        await band.locator(".ar-x").click();
        await p.waitForTimeout(300);
        log(`band ${id} ×: bands=${await p.locator(".ar-bands .ar-strip").count()} · tray: ${await tray(p)}`);
      }
      await p.screenshot({ path: `${OUT}/e-keyboard-tray.png` });
      await p.keyboard.press("Escape");
      await p.waitForTimeout(700);
      log(`Esc left arrange: ${await p.locator(".ar-bar").count() === 0} · saved: ${JSON.stringify(patched.at(-1))}`);
    } },
    { name: "f-save", width: 1440, act: async (p, log) => {
      await enter(p);
      await p.locator('.ar-strip[data-w="activity"] .ar-x').click();
      await p.waitForTimeout(400);
      await p.click(".ar-btn.ink");
      await p.waitForSelector(".ar-bar", { state: "detached" });
      await p.waitForTimeout(800);
      log(`saved body: ${JSON.stringify(patched.at(-1))}`);
      log(`after save: ${await order(p)} · briefing back: ${await p.locator(".briefing").count()} · tray gone: ${await p.locator(".ar-tray").count() === 0}`);
    } },
    { name: "g-phone", width: 390, height: 860, act: async (p, log) => {
      await enter(p);
      log(`strip widths: ${await p.$$eval(".ar-strip", s => s.map(e => Math.round(e.getBoundingClientRect().width)).join(","))}`);
    } },
    { name: "g-phone-tray", width: 390, height: 860, act: async p => { await enter(p); await p.evaluate(() => document.querySelector("main")!.scrollTo(0, 99999)); await p.waitForTimeout(300); } },
    { name: "g-phone-touch", width: 390, height: 860, act: async (p, log) => {
      await enter(p);
      await p.evaluate(() => document.querySelector('.ar-strip[data-w="week"]')!.scrollIntoView({ block: "center" }));
      await p.waitForTimeout(200);
      const cdp = await p.context().newCDPSession(p);
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
      const s0 = await center(p, '.ar-strip[data-w="needs"]');
      // a quick swipe scrolls and must not drag
      await touch("touchStart", s0.x - 60, s0.y); await touch("touchMove", s0.x - 60, s0.y + 40); await touch("touchEnd", 0, 0);
      await p.waitForTimeout(800);
      log(`after swipe: ${await order(p)}`);
      // the swipe scrolled the page: measure again
      const a = await center(p, '.ar-strip[data-w="needs"]');
      const b = await center(p, '.ar-strip[data-w="members"]');
      // hold 250ms, then drag below Brothers
      await touch("touchStart", a.x - 60, a.y);
      await p.waitForTimeout(450);
      for (let i = 1; i <= 12; i++) await touch("touchMove", a.x - 60, a.y + ((b.y + 8 - a.y) * i) / 12);
      await p.waitForTimeout(150);
      log(`mid-drag: placeholder=${await p.locator(".ar-strip.ph").count()} lifted=${await p.locator(".ar-lift").count()}`);
      await touch("touchEnd", 0, 0);
      await p.waitForTimeout(500);
      log(`after hold-drag: ${await order(p)} · tray: ${await tray(p) || "(empty)"}`);
    } },
    { name: "h-tablet", width: 1024, act: async p => { await enter(p); } },
    { name: "i-day", width: 1440, theme: "ivory", act: async p => { await enter(p); await drag(p, '[data-w="week"].ar-strip', await center(p, ".ar-tray")); await p.waitForTimeout(200); } },
    { name: "j-day-tablet", width: 1024, theme: "ivory", act: async p => { await enter(p); await p.locator(".dn-cover").first().click(); await p.waitForSelector(".dn-pick"); } },
    ...(member ? [{ name: "k-member", width: 1440, act: async (p: Page, log: (m: string) => void) => { log(`arrange chip for member: ${await p.locator(".ba-chip.customize").count()}`); } }] : []),
  ];

  const b = await chromium.launch();
  const errors: string[] = [];
  for (const s of scenes) {
    if (ONLY && !ONLY.some(o => s.name.startsWith(o))) continue;
    const ctx = await b.newContext({ viewport: { width: s.width, height: s.height ?? 1000 } });
    const who = s.name === "k-member" && member ? member.brotherId : admin.brotherId;
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(who), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${s.name}: ${String(e).slice(0, 300)}`));
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|auth\/me (failed|returned 500)/.test(m.text())) errors.push(`${s.name} console: ${m.text().slice(0, 200)}`); });
    await p.route(u => u.pathname.startsWith("/api/"), async r => {
      const req = r.request(), path = new URL(req.url()).pathname;
      if (req.method() === "PATCH" && path === "/api/orgs/config") { patched.push(req.postDataJSON()); return r.fulfill({ json: { ok: true } }); }
      if (req.method() !== "GET") return r.abort();
      // The shared DB pool flakes /api/auth/me; retry a 500 inside the route.
      for (let i = 0; i < 4; i++) {
        const res = await r.fetch().catch(() => null);
        // lpe switched the pinned note off in Settings; switch it back on in
        // the response (never in the DB) so its card can be arranged.
        if (res && res.status() < 500 && path === "/api/auth/me" && res.status() === 200) {
          const me = await res.json();
          const ops: string[] | undefined = me?.org?.disabledFeatures?.operations;
          if (ops) me.org.disabledFeatures.operations = ops.filter(f => f !== "announcement");
          return r.fulfill({ response: res, json: me });
        }
        // A fixture custom metric (browser-side only) when the org has none, so
        // the metric card has dots to draw.
        if (res && res.status() === 200 && path === "/api/metrics/snapshot" && s.withMetric) {
          const snaps = await res.json();
          if (Array.isArray(snaps) && snaps.length) return r.fulfill({ response: res, json: snaps });
          const values = [19, 16, 15, 14, 13, 12, 12, 11, 10, 10, 9, 9, 9, 8, 8, 8, 7, 6, 6, 5, 3, 2, 2, 0];
          return r.fulfill({ response: res, json: [{ definitionId: 990002, slug: "fixture-hours", name: "Fixture hours", unit: "hrs", aggregation: "count_on_track", headline: 16, trend: null, sparkData: [], onTrackCount: 16, watchCount: 0, atRiskCount: 8, totalCount: 24, goal: 8, atRiskBelow: 4, watchBelow: null, values }] });
        }
        // A fixture event today (browser-side only) so Up next has a ticket to draw.
        if (res && res.status() === 200 && path === "/api/calendar" && s.withEvent) {
          const evs = await res.json();
          const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          const cat = evs[0]?.category ?? "chapter";
          return r.fulfill({ response: res, json: [...evs, { id: 990001, title: "Chapter meeting: spring planning", date: today, time: "23:30", category: cat, mandatory: true, location: "Student Union 214" }] });
        }
        if (res && res.status() < 500) return r.fulfill({ response: res });
        if (i === 3 && res) return r.fulfill({ response: res });
      }
      return r.abort();
    });
    patched = [];
    await p.goto(`${BASE}/${SLUG}`, { waitUntil: "domcontentloaded" });
    if (s.theme) await p.evaluate(t => { document.documentElement.dataset.theme = t; }, s.theme);
    await p.addStyleTag({ content: "nextjs-portal{display:none!important} *{scroll-behavior:auto!important}" }).catch(() => {});
    await p.waitForSelector(".dash > .grid .dw", { timeout: 120000 }).catch(async e => { await p.screenshot({ path: `${OUT}/${s.name}-FAIL.png` }); throw e; });
    if (s.name !== "k-member") {
      for (let i = 0; i < 4 && !(await p.waitForSelector(".ba-chip.customize", { timeout: 15000 }).catch(() => null)); i++) {
        await p.reload({ waitUntil: "domcontentloaded" });
      }
    }
    await p.waitForSelector(".dash .ledger .measure .v:not(:has(.skel))", { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2000);
    const log = (m: string) => console.log(`  ${s.name}: ${m}`);
    try { await s.act(p, log); } catch (e) { errors.push(`${s.name} act: ${String(e).slice(0, 300)}`); }
    await p.waitForTimeout(400);
    const sl = await p.evaluate(() => [...document.querySelectorAll("*")].filter(e => e.scrollLeft > 0 && !e.closest(".ar-shelf") && !e.classList.contains("ar-shelf")).map(e => `${e.tagName}.${(e.className || "").toString().slice(0, 30)} sl=${e.scrollLeft}`).join(" ; "));
    if (sl) errors.push(`${s.name}: scrolled sideways: ${sl}`);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) errors.push(`${s.name}: horizontal overflow ${overflow}px`);
    await p.screenshot({ path: `${OUT}/${s.name}.png` });
    console.log(s.name, "ok");
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? errors.join("\n") : "no errors");
})();
