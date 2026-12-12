// Screenshots the dashboard calendar invite card + Add-to-calendar dialog as they are today.
// Read-only: the subscription API is stubbed live. Usage: tsx --env-file=.env.local scripts/_calinvite-shot.ts <outDir>
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const out = process.argv[2]!;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const iso = (n: number, h: number) => { const d = day(n); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const ymd = (n: number) => { const d = day(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const PREVIEW = [
  { title: "Chapter meeting", location: "Union 204", schedule: { kind: "timed", start: iso(2, 19), timeZone: "America/New_York" }, deadline: false, timeUnconfirmed: false },
  { title: "Dues", location: "", schedule: { kind: "allDay", start: ymd(4), end: ymd(5) }, deadline: true, timeUnconfirmed: false },
  { title: "Toy drive", location: "Mall", schedule: { kind: "timed", start: iso(5, 10), timeZone: "America/New_York" }, deadline: false, timeUnconfirmed: false },
];
async function main() {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true, name: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: false, archivedAt: null }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  for (const [theme, w, h] of [["ivory", 1440, 1000], ["dusk", 1440, 1000], ["ivory", 390, 844], ["ivory", 1100, 900]] as const) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    await ctx.addInitScript(t => { try { localStorage.clear(); localStorage.setItem("chaptos:theme:v1", t); } catch {} }, theme);
    await ctx.route("**/api/calendar/subscription**", route => {
      const u = new URL(route.request().url());
      if (u.searchParams.get("summary")) return route.fulfill({ json: { live: true } });
      return route.fulfill({ json: { enabled: true, available: true, url: "https://chaptos.com/api/calendar/feed/abc123.ics", orgName: org.name, preview: PREVIEW, timeZone: "America/New_York", admin: false, validated: true, status: { state: "current", updatedAt: new Date(Date.now() - 180000).toISOString() }, generation: 1 } });
    });
    await ctx.route("**/api/auth/me", async route => {
      try {
        const res = await route.fetch(); const json = await res.json();
        if (json?.terms) json.terms.acceptedVersion = json.terms.version;
        return await route.fulfill({ response: res, json });
      } catch { /* page closed mid-request */ }
    });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/org/${SLUG}`);
    await p.waitForSelector(".cal-invite", { timeout: 120_000 });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await p.waitForTimeout(6000);
    await p.locator(".cal-invite").scrollIntoViewIfNeeded();
    // The first-load splash sits over everything until it finishes.
    await p.waitForFunction(() => {
      const el = document.querySelector(".cal-invite"); if (!el) return false;
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, innerHeight - r.top - 4)));
    }, null, { timeout: 60_000 });
    await p.waitForTimeout(1500);
    const box = (await p.locator(".cal-invite").boundingBox())!;
    const tag = `${theme}-${w}`;
    console.log(tag, "h-overflow", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), "blocks", await p.locator(".cal-wk-t .c").count());
    await p.locator(".cal-invite").screenshot({ path: `${out}/card-${tag}.png` });
    if (process.env.LEAVE && w === 1440 && theme === "ivory") {
      const top = (await p.locator(".cal-invite").boundingBox())!.y - 40;
      // A string, not a function: tsx's __name helper doesn't exist in the page.
      const samples = await p.evaluate(`new Promise(res => {
        const wrap = document.querySelector(".cal-invite-wrap"), card = wrap.firstElementChild, out = [], t0 = performance.now();
        document.querySelector(".cal-invite-later").click();
        const iv = setInterval(() => {
          const t = Math.round(performance.now() - t0);
          if (!wrap.isConnected) { out.push(t + "ms unmounted"); clearInterval(iv); return res(out); }
          out.push(t + "ms h=" + Math.round(wrap.getBoundingClientRect().height) + " op=" + (+getComputedStyle(card).opacity).toFixed(2));
          if (t > 900) { clearInterval(iv); res(out); }
        }, 60);
      })`) as string[];
      console.log(samples.join(" | "));
      await p.waitForTimeout(200);
      console.log("after leave, cards:", await p.locator(".cal-invite").count(), "dismissed key:", await p.evaluate(() => Object.keys(localStorage).filter(k => k.includes("invite-dismissed"))));
      await ctx.close(); continue;
    }
    if (w === 1440 && theme === "ivory") {
      await p.click(".cal-invite-go:not(.apple)");
      await p.waitForSelector(".cal-flow .cal-cta");
      console.log("dialog google checked:", await p.locator("input[value=google]").isChecked());
      await p.screenshot({ path: `${out}/dialog-${tag}.png` });
    }
    await p.unrouteAll({ behavior: "ignoreErrors" });
    await ctx.close();
  }
  await b.close();
}
main().catch(e => { console.error(e); process.exit(1); });
