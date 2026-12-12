// Read-only before/after snapshot for the Ledger dead-code pass: per page, a
// screenshot plus the DOM as Paper shows it (.lg-only dropped, pp-only token
// stripped), so the two runs can be diffed.
// OUT=<dir> tsx --env-file=.env.local scripts/_deadcode-snap.ts
import { writeFileSync, mkdirSync, statfsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT!;
const THEME = process.env.THEME ?? "ivory";
const ONLY = process.env.ONLY?.split(",");
// name, path, then click steps "name=selector" taken in order (each one snapshotted).
const PAGES: [string, string, string[]][] = [
  ["dashboard", "", []],
  ["brothers", "/brothers", []],
  ["docs", "/docs", []],
  ["parties", "/parties", []],
  ["chapter", "/chapter", []],
  ["templates", "/chapter/templates", []],
  ["service", "/service", []],
  ["timeline", "/timeline", []],
  ["events", "/events", []],
  ["treasury", "/treasury", ["transactions=.tr-tabs button[data-tab=Transactions]", "reimbursements=.tr-tabs button[data-tab=Reimbursements]", "reports=.tr-tabs button[data-tab=Reports]"]],
  ["settings", "/settings", []],
];
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  mkdirSync(OUT, { recursive: true });
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 2400 }, reducedMotion: "reduce" });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  await ctx.addInitScript(theme => { try { localStorage.setItem("chaptos:theme:v1", theme); } catch {} }, THEME);
  const snap = async (p: import("playwright").Page, name: string) => {
    await p.screenshot({ path: `${OUT}/${name}.png` });
    const html = await p.evaluate(() => {
      const c = document.body.cloneNode(true) as HTMLElement;
      c.querySelectorAll(".lg-only, script, style, nextjs-portal, next-route-announcer").forEach(n => n.remove());
      c.querySelectorAll(".pp-only").forEach(n => { n.classList.remove("pp-only"); if (!n.getAttribute("class")) n.removeAttribute("class"); });
      return c.innerHTML.replace(/></g, ">\n<");
    });
    writeFileSync(`${OUT}/${name}.html`, html);
    console.log("snap", name);
  };
  for (const [name, path, steps] of PAGES) {
    if (ONLY && !ONLY.includes(name)) continue;
    // The dev server's cache grows per compiled page; a full disk bricks the shell.
    const fs = statfsSync("/"), freeMb = Math.round(fs.bavail * fs.bsize / 1e6);
    if (freeMb < 1000) { console.log("STOP low disk", freeMb, "MB before", name); break; }
    const p = await ctx.newPage();
    try {
      await p.goto(`${BASE}/org/${SLUG}${path}`, { waitUntil: "domcontentloaded" });
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await p.waitForSelector(".dash, main", { timeout: 90000 });
      await p.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(3000);
      await snap(p, name);
      for (const s of steps) {
        const eq = s.indexOf("=");
        try { await p.locator(s.slice(eq + 1)).first().evaluate(el => (el as HTMLElement).click(), undefined, { timeout: 8000 }); await p.waitForTimeout(1500); await snap(p, `${name}-${s.slice(0, eq)}`); }
        catch (e) { console.log("fail", name, s, String(e).slice(0, 140)); }
      }
    } catch (e) { console.log("FAIL", name, String(e).slice(0, 200)); }
    await p.close();
  }
  await b.close();
})();
