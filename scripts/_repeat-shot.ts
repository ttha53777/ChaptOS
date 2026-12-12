// Read-only: the Repeat switch in Add meeting on the real /[slug]/chapter page.
// GET /api/calendar is a fixed spine; every write is stubbed (POST answers with a series).
// LOOK=paper|ledger W=1280 H=900 tsx --env-file=.env.local scripts/_repeat-shot.ts
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3001";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/repeat";
const W = Number(process.env.W ?? 390), H = Number(process.env.H ?? 844);
const LOOK = process.env.LOOK ?? "paper", THEME = process.env.THEME ?? "ivory";
const ONLY = process.env.ONLY?.split(",");
const SLOW = Number(process.env.SLOW ?? 1);

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const at = (date: string, hh: number) => new Date(`${date}T${String(hh).padStart(2, "0")}:00:00-04:00`).toISOString();
const ev = (id: number, title: string, n: number, category: string, hh = 19, mandatory = false) => {
  const date = day(n);
  return { id, title, date, time: null, category, mandatory, location: null, description: null, details: [],
    schedule: { kind: "timed", start: at(date, hh), end: at(date, hh + 2), timeZone: "America/New_York" },
    programmingEventId: null, partyEventId: null };
};
const SPINE = [
  ev(9101, "Chapter meeting", 1, "chapter", 19, true), ev(9102, "Park cleanup", 3, "service", 9),
  ev(9103, "Welcome back BBQ", 4, "social", 17), ev(9104, "Chapter meeting", 8, "chapter", 19, true),
  ev(9106, "Food bank shift", 13, "service", 13), ev(9107, "Chapter meeting", 15, "chapter", 19, true),
  ev(9108, "Friendsgiving", 18, "social", 18),
];
type Mode = { post?: "ok" | "500"; delay?: number };
async function stub(p: Page, mode: Mode, writes: string[]) {
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), url = new URL(req.url()), path = url.pathname, m = req.method();
    if (path === "/api/calendar" && m === "GET" && !url.search) return r.fulfill({ json: SPINE });
    // TERM_END=2028-12-30 reproduces a term typed with the wrong end year.
    if (path === "/api/semesters" && m === "GET" && process.env.TERM_END) return r.fulfill({ json: [{ id: 15, label: "Fall 2026", startDate: "2026-08-22", endDate: process.env.TERM_END, isActive: true }] });
    // A chapter meeting already on day 12, which a weekly repeat from day 5 lands on.
    if (path === "/api/calendar" && m === "GET" && url.searchParams.get("category") === "chapter") return r.fulfill({ json: [ev(9120, "Chapter meeting", 12, "chapter", 19, true)] });
    if (path === "/api/calendar/subscription" && m === "GET") return r.fulfill({ json: { timeZone: "America/New_York" } });
    // The running dev server's /api/auth/me 500s (stale client); an officer with every bit stands in.
    if (path === "/api/auth/me" && process.env.STUB_ME) return r.fulfill({ json: { id: 3, name: "Officer", role: "President", isAdmin: true, email: "officer@example.com", avatarUrl: null, hasCustomAvatar: false, org: null, orgId: Number(process.env.STUB_ME), memberships: [], permissions: 0x3fffffff, maxRank: null, roles: [] } });
    if (m === "GET") return r.continue();
    writes.push(`${m} ${path}`);
    await new Promise(res => setTimeout(res, mode.delay ?? 400));
    if (mode.post === "500") return r.fulfill({ status: 500, json: { error: "Internal error" } });
    if (path === "/api/calendar" && m === "POST") {
      const body = JSON.parse(req.postData() ?? "{}");
      const { repeat, ...one } = body;
      console.log("POST repeat:", JSON.stringify(repeat ?? null), "date:", one.date);
      const dates: string[] = [];
      if (repeat) for (let d = new Date(`${one.date}T12:00`); d.toISOString().slice(0, 10) <= repeat.until; d.setDate(d.getDate() + 7 * repeat.every)) dates.push(d.toISOString().slice(0, 10));
      const [first, ...rest] = (repeat ? dates : [one.date]).map((date, i) => ({ ...one, schedule: null, date, id: 9900 + i }));
      return r.fulfill({ json: rest.length ? { ...first, schedule: one.schedule, series: rest } : { ...first, schedule: one.schedule } });
    }
    const pm = path.match(/^\/api\/calendar\/(\d+)$/);
    if (pm && m === "PATCH") return r.fulfill({ json: { ...SPINE.find(e => e.id === Number(pm[1])), ...JSON.parse(req.postData() ?? "{}") } });
    return r.abort();
  });
}
async function frames(p: Page, dir: string, times: number[], prefix = "f") {
  const t0 = Date.now();
  for (const t of times) {
    const wait = t * SLOW - (Date.now() - t0);
    if (wait > 0) await p.waitForTimeout(wait);
    await p.screenshot({ path: `${dir}/${prefix}-${String(t).padStart(4, "0")}.png` });
  }
}
const slowmo = (p: Page) => SLOW > 1 ? p.evaluate(s => { const o = Element.prototype.animate; Element.prototype.animate = function (k: any, opt: any) { if (typeof opt === "number") opt = opt * s; else if (opt) opt = { ...opt, duration: (opt.duration ?? 0) * s, delay: (opt.delay ?? 0) * s }; return o.call(this, k, opt); }; const st = window.setTimeout; (window as any).setTimeout = (f: any, ms = 0, ...a: any[]) => st(f, ms * s, ...a); }, SLOW) : Promise.resolve();

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const errors: string[] = [];
  const dir = OUT;
  mkdirSync(dir, { recursive: true });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700, deviceScaleFactor: 1 });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  await ctx.addInitScript(([look, theme]) => {
    try { localStorage.setItem("chaptos:aesthetic:v1", look); localStorage.setItem("chaptos:theme:v1", theme); localStorage.setItem("chaptos:timeline-view", "timeline"); } catch {}
  }, [LOOK, THEME]);
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(String(e).slice(0, 300)));
  p.on("console", e => { if (e.type() === "error") errors.push(e.text().slice(0, 200)); });
  const writes: string[] = [];
  await stub(p, {}, writes);
  await p.goto(`${BASE}/${SLUG}/chapter`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  // /api/auth/me sometimes 500s on the dev pool; Add meeting only shows once it loads.
  for (let i = 0; i < 5; i++) {
    if (await p.waitForSelector("button.mt-add-btn:not(.mt-tpl-btn)", { timeout: 25000 }).then(() => true, () => false)) break;
    await p.reload({ waitUntil: "domcontentloaded" });
  }
  await p.waitForTimeout(1500);
  const tag = `${LOOK}-${THEME}-${W}`;
  try {
    await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await p.locator("button.mt-add-btn:not(.mt-tpl-btn)").first().click();
    await p.waitForSelector(".cef-sheet .cef-title");
    await p.waitForTimeout(600);
    await p.locator(".cef-sheet input[type=date]").first().fill(day(Number(process.env.FIRST ?? 5)));
    await p.locator(".cef-sheet input[type=time]").first().fill("19:00");
    await p.locator(".cef-sheet input[type=time]").nth(1).fill("20:30");
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${dir}/${tag}-off.png` });
    await p.locator(".cef-r:has-text('Repeat') .cef-sw").first().click();
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${dir}/${tag}-on.png` });
    console.log("sum:", await p.textContent(".cef-rp-sum"), "| button:", await p.textContent(".cef-sheet button[type=submit]"));
    console.log("term pill:", await p.locator(".cef-pick").first().textContent());
    console.log("clash:", await p.locator(".cef-rp-sum.warn").allTextContents());
    await p.getByRole("button", { name: "Every 2 weeks" }).click();
    console.log("clash (every 2):", await p.locator(".cef-rp-sum.warn").allTextContents());
    await p.waitForTimeout(200);
    console.log("sum:", await p.textContent(".cef-rp-sum"), "| button:", await p.textContent(".cef-sheet button[type=submit]"));
    await p.getByRole("button", { name: "Weekly" }).click();
    // Type an end date like a person does: digit by digit into the date field.
    await p.getByRole("radio", { name: "A date" }).click();
    const until = p.locator(".cef-pick input[type=date]");
    console.log("A date starts at:", await until.inputValue());
    await until.focus();
    for (const [i, ch] of [..."11172026"].entries()) {
      await p.keyboard.type(ch);
      await p.waitForTimeout(80);
      console.log(`  typed ${"11172026".slice(0, i + 1).padEnd(8)} → input ${await until.inputValue() || "(empty)"} | ${await p.textContent(".cef-rp-sum")}`);
    }
    await p.screenshot({ path: `${dir}/${tag}-typed.png` });
    if (process.env.NO_SUBMIT) throw new Error("stop before submit");
    await p.click(".cef-sheet button[type=submit]");
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${dir}/${tag}-after.png` });
    console.log("toast:", await p.locator("[data-sonner-toast]").first().textContent().catch(() => "none"));
  } catch (e) { errors.push(`driver: ${String(e).slice(0, 300)}`); await p.screenshot({ path: `${dir}/error.png` }); }
  console.log("writes:", writes.join(", ") || "none");
  await b.close();
  console.log(errors.length ? errors.join("\n") : "no page errors");
})();
