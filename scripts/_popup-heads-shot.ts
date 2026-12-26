// Pop-up headings and the phone Create sheet on :3000. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [ONLY=a,b] npx tsx --env-file=.env.local scripts/_popup-heads-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/popup-heads";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; path?: string; w?: number; theme?: string; terms?: boolean; noSem?: boolean; full?: boolean; sel?: string; numbers?: boolean; go?: (p: Page) => Promise<void> };
const btn = (re: RegExp) => async (p: Page) => { await p.getByRole("button", { name: re }).filter({ visible: true }).first().click({ timeout: 20000 }); };
const create = async (p: Page) => { await p.waitForTimeout(9000); await btn(/^Create$/)(p); };
const keys = ["expense", "revenue", "reimburse", "excuse", "task", "event", "ig", "checkin", "announcement"];
const openDelete = async (p: Page) => {
  const del = p.getByTitle("Delete event").first();
  { await p.locator("button, [role=button]").filter({ hasText: /^Earlier/ }).first().click({ timeout: 9000 }); await p.waitForTimeout(1200); await p.locator(".tl-row[data-event-id]").filter({ visible: true }).last().click({ timeout: 15000 }); }
  await del.click({ timeout: 15000 }); await p.waitForTimeout(1500);
};
const scenes: S[] = [
  { n: "create", w: 390, full: true, go: create }, { n: "create-night", w: 390, theme: "dusk", full: true, go: create },
  ...keys.map(k => ({ n: k, path: `?create=${k}` })),
  { n: "expense-phone", w: 390, path: "?create=expense" }, { n: "expense-night", theme: "dusk", path: "?create=expense" },
  { n: "excuse-night", theme: "dusk", path: "?create=excuse" }, { n: "task-phone", w: 390, path: "?create=task" }, { n: "task-night", theme: "dusk", path: "?create=task" },
  { n: "poll", path: "/tasks", go: btn(/^(New poll|Ask the chapter something)$/) }, { n: "poll-night", theme: "dusk", path: "/tasks", go: btn(/^(New poll|Ask the chapter something)$/) },
  { n: "doc", path: "/docs", go: btn(/add (a |your first )?doc|new doc/i) }, { n: "folder", path: "/docs", go: btn(/new folder/i) },
  { n: "invite", path: "/brothers", go: btn(/^invite/i) },
  { n: "igpost", path: "/media", go: btn(/add (a |your first )?post|new post/i) },
  { n: "party", path: "/parties", go: btn(/add (a |your first )?party|new party/i) },
  { n: "service", path: "/service", go: btn(/new service event/i) },
  { n: "delete-event", path: "/timeline", go: openDelete }, { n: "delete-event-night", theme: "dusk", path: "/timeline", go: openDelete },
  { n: "leave", path: "/settings?section=accounts", go: btn(/^leave/i) }, { n: "delete-account", path: "/settings?section=accounts", go: async p => { await p.waitForTimeout(4000); await btn(/^delete.*account/i)(p); } },
  ...["Dues", "GPA", "Attendance"].map(k => ({ n: `drawer-${k.toLowerCase()}`, sel: ".dash-drawer:not(.closed)", numbers: true, go: async (p: Page) => { await p.locator(".measure[role=button]").filter({ hasText: new RegExp(k, "i") }).first().click({ timeout: 30000 }); } })),
  { n: "semgate", noSem: true }, { n: "semgate-phone", noSem: true, w: 390, theme: "dusk" },
  { n: "terms", terms: true }, { n: "terms-night", terms: true, theme: "dusk" },
];
process.on("unhandledRejection", e => { if (!/disposed|closed|route.fetch/i.test(String(e))) throw e; }); // a stub in flight when its page closes
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch({ channel: "chrome" });
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.n)) continue;
    const w = s.w ?? 1280;
    const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, reducedMotion: "reduce" });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
    await ctx.addInitScript(t => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", t); } catch {} }, s.theme ?? "ivory");
    const p = await ctx.newPage();
    p.on("pageerror", e => console.log(s.n, "ERR", e.message.slice(0, 200)));
    await p.route("**/api/**", async r => {
      const u = new URL(r.request().url());
      if (r.request().method() !== "GET") return r.abort();
      if (u.pathname === "/api/semesters" && s.noSem) return r.fulfill({ json: [] });
      if (u.pathname === "/api/auth/account") return r.fulfill({ json: { canDelete: true, orgs: [] } });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (s.numbers && j?.org) j.org.dashboardLayout = { top: [], main: ["next", "week"], rail: ["needs"], hidden: [], numbers: ["dues", "gpa", "attendance", "service"] };
        if (j?.terms) j.terms.acceptedVersion = s.terms ? null : j.terms.version; // this browser only
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}${s.path ?? ""}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      if (s.go) { await p.waitForTimeout(6000); await s.go(p); }
      const sel = s.sel ?? (s.full ? ".bsheet-layer.open .bsheet" : ".ui-modal-panel, dialog[open]");
      const el = p.locator(sel).filter({ visible: true }).first();
      await el.waitFor({ timeout: 40000 }); await p.waitForTimeout(900);
      console.log(s.n, await el.evaluate(e => {
        const c = e.getBoundingClientRect(), h = e.querySelector("h1,h2,h3"), a = e.querySelector(".pp-art")?.getBoundingClientRect(), t = h?.getBoundingClientRect();
        return JSON.stringify({ title: h?.textContent, tone: e.querySelector(".pp-art")?.getAttribute("class"), art: a && [a.width, Math.round(a.left - c.left), Math.round(a.top - c.top)], title_x: t && Math.round(t.left - c.left), tiles: e.querySelectorAll(".pp-tile,.tile").length, over: e.scrollWidth - e.clientWidth });
      }));
      if (s.full) await p.screenshot({ path: `${OUT}/${s.n}.png` });
      else { const r = (await el.boundingBox())!; await p.screenshot({ path: `${OUT}/${s.n}.png`, clip: { x: Math.max(0, r.x - 8), y: Math.max(0, r.y - 8), width: Math.min(r.width + 18, w), height: Math.min(r.height + 16, 330) } }); }
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
