// Read-only: Settings → Semesters Edit modal. Semester list + PATCH are stubbed.
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3001", SLUG = "lpe", OUT = process.env.OUT!;
const SEMS = [
  { id: 15, label: "Fall 2026", startDate: "2026-08-22", endDate: "2028-12-30", isActive: true },
  { id: 14, label: "Spring 2026", startDate: "2026-01-10", endDate: "2026-05-10", isActive: false },
];
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
  await ctx.addInitScript(() => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", "ivory"); } catch {} });
  const p = await ctx.newPage();
  const errors: string[] = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), path = new URL(req.url()).pathname, meth = req.method();
    if (path === "/api/semesters" && meth === "GET") return r.fulfill({ json: SEMS });
    if (path === "/api/auth/me" && process.env.STUB_ME) return r.fulfill({ json: { id: 3, name: "Officer", role: "President", isAdmin: true, email: "o@example.com", avatarUrl: null, hasCustomAvatar: false, org: null, orgId: org.id, memberships: [], permissions: 0x3fffffff, maxRank: null, roles: [] } });
    if (meth === "GET") return r.continue();
    const pm = path.match(/^\/api\/semesters\/(\d+)$/);
    if (pm && meth === "PATCH") { const body = JSON.parse(req.postData() ?? "{}"); console.log("PATCH", path, JSON.stringify(body)); return r.fulfill({ json: { ...SEMS.find(s => s.id === Number(pm[1])), ...body } }); }
    console.log("blocked", meth, path); return r.abort();
  });
  await p.goto(`${BASE}/${SLUG}/settings?section=semesters`);
  await p.getByRole("button", { name: "Edit", exact: true }).first().waitFor({ timeout: 30000 });
  await p.screenshot({ path: `${OUT}/1-list.png` });
  await p.getByRole("button", { name: "Edit", exact: true }).first().click();
  await p.getByText("Edit semester").waitFor();
  await p.screenshot({ path: `${OUT}/2-modal.png` });
  await p.locator('input[type="date"]').nth(1).fill("2026-12-30");
  await p.getByRole("button", { name: "Save" }).click();
  await p.getByText("2026-08-22 – 2026-12-30").waitFor();
  await p.screenshot({ path: `${OUT}/3-saved.png` });
  console.log("errors:", errors);
  await b.close();
})();
