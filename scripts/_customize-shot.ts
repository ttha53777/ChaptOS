// Dashboard Customize mode, driven on :3000. The dev DB is prod, so the save
// PATCH is stubbed (body captured) and every other non-GET /api call is aborted.
// tsx --env-file=.env.local scripts/_customize-shot.ts   (SLUG=… OUT=… ONLY=a,b)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/customize";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });

type Scene = { name: string; width: number; height?: number; act: (p: Page, log: (m: string) => void) => Promise<void> };
const order = (p: Page) => p.$$eval(".dash > .grid .col", cols => cols.map(c => [...c.querySelectorAll(":scope > .dw")].map(d => (d as HTMLElement).dataset.w).join(",")).join(" | "));
const nums = (p: Page) => p.$$eval(".dash .ledger .measure .k", ks => ks.map(k => k.textContent?.trim()).join(", "));
const enter = async (p: Page) => { await p.click(".ba-chip.customize"); await p.waitForSelector(".edit-bar"); };

let patched: unknown[] = [];

(async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const member = await prisma.membership.findFirst({ where: { organizationId: org.id, isOrgAdmin: false }, select: { brotherId: true } });
  await prisma.$disconnect();

  const scenes: Scene[] = [
    { name: "a-normal", width: 1440, act: async (p, log) => { log(`grid: ${await order(p)}`); log(`numbers: ${await nums(p)}`); } },
    { name: "b-editing", width: 1440, act: async p => { await enter(p); } },
    { name: "c-picker", width: 1440, act: async (p, log) => {
      await enter(p);
      await p.click(".dn-cover >> nth=0");
      await p.waitForSelector(".dn-pick");
      log(`picker: ${await p.$$eval(".dn-pick button", b => b.map(x => x.textContent?.trim()).join(" / "))}`);
    } },
    { name: "d-moves", width: 1440, act: async (p, log) => {
      await enter(p);
      log(`before: ${await order(p)}`);
      await p.click('[data-w="needs"] .ed button[title="Move down"]');
      log(`needs down: ${await order(p)}`);
      await p.click('[data-w="members"] .ed button[aria-label$="to the other column"]');
      log(`members swap: ${await order(p)}`);
      await p.click('[data-w="activity"] .ed .ed-x');
      log(`activity hidden: ${await order(p)}`);
      // drag week onto the main column, above whatever is first
      await p.evaluate(() => {
        const w = window as unknown as { __dnd: string[] };
        w.__dnd = [];
        for (const t of ["dragstart", "drop", "dragend"]) document.addEventListener(t, e => {
          const el = (e.target as HTMLElement).closest?.(".dw") as HTMLElement | null;
          w.__dnd.push(`${t}:${el?.dataset.w ?? (e.target as HTMLElement).className}`);
        }, true);
      });
      const src = p.locator('[data-w="week"]'), dst = p.locator('[data-w="ballot"]');
      await src.scrollIntoViewIfNeeded();
      const a = (await src.boundingBox())!;
      await p.mouse.move(a.x + 30, a.y + 30);
      await p.mouse.down();
      await p.mouse.move(a.x + 40, a.y + 40, { steps: 4 });
      const b = (await dst.boundingBox())!;
      await p.mouse.move(b.x + 60, b.y + 10, { steps: 12 });
      await p.mouse.up();
      log(`dnd events: ${(await p.evaluate(() => (window as unknown as { __dnd: string[] }).__dnd)).join(" ")}`);
      log(`week dragged: ${await order(p)}`);
      await p.evaluate(() => document.querySelector("main")?.scrollTo(0, 0));
      await p.click(".dn-cover >> nth=0");
      await p.click('.dn-pick button:has-text("This week")');
      log(`numbers after swap: ${await nums(p)}`);
    } },
    { name: "e-tray", width: 1440, act: async (p, log) => {
      await p.evaluate(() => {
        const r = document.querySelector(".main-route-transition")!;
        (window as unknown as { __sl: string[] }).__sl = [];
        r.addEventListener("scroll", () => (window as unknown as { __sl: string[] }).__sl.push(`${Math.round(performance.now())}:${r.scrollLeft}:${document.activeElement?.className?.toString().slice(0, 40)}`));
        document.addEventListener("focusin", e => (window as unknown as { __sl: string[] }).__sl.push(`focus:${(e.target as HTMLElement).className?.toString().slice(0, 40)}`), true);
      });
      await enter(p);
      await p.evaluate(() => (document.querySelector(".eb-widgets") as HTMLElement).click());
      await p.waitForSelector(".dt.on");
      await p.waitForTimeout(450);
      log(`root: ${await p.evaluate(() => { const r = document.querySelector(".main-route-transition")!; return `sw=${r.scrollWidth} cw=${r.clientWidth} sl=${r.scrollLeft}`; })}`);
      log(`wider: ${await p.evaluate(() => { const r = document.querySelector(".main-route-transition")!; r.scrollLeft = 0; return [...r.querySelectorAll("*")].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 8).map(e => `${e.tagName}.${(e.className || "").toString().slice(0, 40)} r=${Math.round(e.getBoundingClientRect().right)} pos=${getComputedStyle(e).position}`).join(" ; "); })}`);
      log(`presets: ${await p.$$eval(".dt-preset b", b => b.map(x => x.textContent).join(", "))}`);
      log(`widgets: ${await p.$$eval(".gw b", b => b.map(x => x.textContent).join(", "))}`);
      await p.waitForTimeout(600);
      log(`scroll log: ${(await p.evaluate(() => (window as unknown as { __sl: string[] }).__sl)).join(" | ")}`);
    } },
    { name: "f-preset-save", width: 1440, act: async (p, log) => {
      await enter(p);
      await p.click(".eb-widgets");
      await p.waitForSelector(".dt.on");
      await p.click('.dt-preset:has-text("Events first")');
      await p.click('.dt-num:has-text("Open tasks")').catch(() => log("no Open tasks stat"));
      await p.click(".dt-f .eb-done");
      await p.waitForTimeout(400);
      log(`after preset: ${await order(p)} — numbers: ${await nums(p)}`);
      await p.click(".edit-bar .eb-done");
      await p.waitForSelector(".edit-bar", { state: "detached" });
      await p.waitForTimeout(600);
      log(`saved body: ${JSON.stringify(patched.at(-1))}`);
      log(`scrolled: ${await p.evaluate(() => [...document.querySelectorAll("*")].filter(e => e.scrollLeft > 0).map(e => `${e.tagName}.${(e.className || "").toString().slice(0, 40)} sl=${e.scrollLeft} sw=${e.scrollWidth} cw=${e.clientWidth}`).join(" ; "))}`);
      log(`wide: ${await p.evaluate(() => [...document.querySelectorAll(".dash *")].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest(".dt")).slice(0, 6).map(e => `${e.tagName}.${(e.className || "").toString().slice(0, 50)} r=${Math.round(e.getBoundingClientRect().right)}`).join(" ; "))}`);
      log(`toast: ${await p.getByText("Dashboard saved").innerText().catch(() => "?")}`);
    } },
    { name: "g-phone-editing", width: 390, height: 900, act: async p => { await enter(p); await p.locator('[data-w="needs"]').scrollIntoViewIfNeeded(); } },
    { name: "h-tablet", width: 1100, act: async (p, log) => {
      log(`tablet cols: ${await p.$$eval(".dash > .grid > .col > .dw", ds => ds.map(d => `${(d as HTMLElement).dataset.w}@${Math.round(d.getBoundingClientRect().left)},${Math.round(d.getBoundingClientRect().top)}`).join(" "))}`);
      await p.locator(".dash > .grid").scrollIntoViewIfNeeded();
    } },
    { name: "i-phone-tray", width: 390, height: 900, act: async p => { await enter(p); await p.click(".eb-widgets"); await p.waitForSelector(".dt.on"); await p.waitForTimeout(450); } },
    ...(member ? [{ name: "j-member", width: 1440, act: async (p: Page, log: (m: string) => void) => { log(`customize chip for member: ${await p.locator(".ba-chip.customize").count()}`); } }] : []),
  ];

  const b = await chromium.launch();
  const errors: string[] = [];
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.name)) continue;
    const ctx = await b.newContext({ viewport: { width: s.width, height: s.height ?? 1000 } });
    const who = s.name === "j-member" && member ? member.brotherId : admin.brotherId;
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
      return r.continue();
    });
    patched = [];
    await p.goto(`${BASE}/${SLUG}`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important} *{scroll-behavior:auto!important}" }).catch(() => {});
    await p.waitForSelector(".dash > .grid .dw", { timeout: 120000 }).catch(async e => { await p.screenshot({ path: `${OUT}/${s.name}-FAIL.png` }); throw e; });
    // /api/auth/me flakes on this pool ("Unable to start a transaction"); without
    // it there's no org, so reload until the admin's Customize chip shows up.
    if (s.name !== "j-member") {
      for (let i = 0; i < 4 && !(await p.waitForSelector(".ba-chip.customize", { timeout: 15000 }).catch(() => null)); i++) {
        await p.reload({ waitUntil: "domcontentloaded" });
      }
    }
    await p.waitForSelector(".dash .ledger .measure .v:not(:has(.skel))", { timeout: 60000 }).catch(() => {});
    await p.waitForSelector(".dash .week .row, .dash [data-w='week'] .card-h", { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(1500);
    await p.waitForTimeout(800);
    const log = (m: string) => console.log(`  ${s.name}: ${m}`);
    try { await s.act(p, log); } catch (e) { errors.push(`${s.name} act: ${String(e).slice(0, 300)}`); }
    await p.waitForTimeout(400);
    const sl = await p.evaluate(() => [...document.querySelectorAll("*")].filter(e => e.scrollLeft > 0).map(e => `${e.tagName}.${(e.className || "").toString().slice(0, 30)} sl=${e.scrollLeft}`).join(" ; "));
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
