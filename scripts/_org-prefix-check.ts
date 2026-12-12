import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = "http://localhost:3000", SLUG = "lpe";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });

async function main() {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  const p = await ctx.newPage();
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  const orgHeaders = new Set<string>();
  p.on("request", r => { if (r.url().includes("/api/")) orgHeaders.add(r.headers()["x-org-slug"] ?? "(none)"); });
  const bad: string[] = [];
  p.on("response", r => { if (r.url().includes("/api/") && r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });

  // 1. A pre-move link lands on the same page under /org, query intact.
  await p.goto(`${BASE}/${SLUG}/treasury?tab=Dues`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  console.log("legacy →", new URL(p.url()).pathname + new URL(p.url()).search);

  // 2. Dashboard renders and every in-app link stays under /org/<slug>.
  await p.goto(`${BASE}/org/${SLUG}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await p.waitForSelector("nav a[href]", { timeout: 120_000 });
  await p.waitForTimeout(4000);
  const hrefs = await p.$$eval("a[href^='/']", as => as.map(a => a.getAttribute("href")!));
  const outside = [...new Set(hrefs)].filter(h => !h.startsWith("/org/") && !/^\/(login|terms|trust|help|pricing|contact|blog|create|welcome)?(\/|$|\?)/.test(h));
  console.log("links:", hrefs.length, "outside /org:", outside);
  await p.screenshot({ path: "_screenshots/org-prefix-dashboard.png" });

  // 3. Sidebar navigation goes to /org/<slug>/<page> and the page loads data.
  const treasury = p.locator(`nav a[href="/org/${SLUG}/treasury"]`).first();
  if (await treasury.count()) {
    await treasury.click();
    await p.waitForURL(`**/org/${SLUG}/treasury**`, { timeout: 120_000 });
    await p.waitForTimeout(4000);
    console.log("sidebar →", new URL(p.url()).pathname);
    await p.screenshot({ path: "_screenshots/org-prefix-treasury.png" });
  } else console.log("no sidebar treasury link; nav hrefs:", (await p.$$eval("nav a[href]", as => as.map(a => a.getAttribute("href")))).slice(0, 12));

  console.log("x-org-slug headers sent:", [...orgHeaders]);
  console.log("api errors:", bad);
  await browser.close(); await prisma.$disconnect();
}
main().catch(e => { console.error(e); process.exit(1); });
