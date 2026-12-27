// Settings and Billing: index, sections, role sheet, ways out, empty states. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [BASE=…] [ONLY=a,b] npx tsx --env-file=.env.local scripts/_settings-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/settings-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; path: string; theme?: string; fail?: boolean; plain?: boolean; go?: (p: Page) => Promise<void> };
const sect = (s: string) => `/settings?section=${s}`;
const into = (sel: string) => async (p: Page) => { await p.waitForSelector(sel, { timeout: 60000 }); await p.locator(sel).first().evaluate(e => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(400); };
const click = (sel: string, then: string) => async (p: Page) => { await into(sel)(p); await p.locator(sel).first().click(); await into(then)(p); await p.waitForTimeout(500); };
const shelf = async (p: Page) => { await click(".rp-bar .rp-btn", ".rs-pg")(p); for (const i of [0, 3, 6, 9]) { const b = p.locator(".rs-pg:not(:disabled)").nth(i); if (await b.count()) await b.click(); } await p.locator(".rs-legend").evaluate(e => e.scrollIntoView({ block: "start" })); await p.waitForTimeout(500); };
const four = (n: string, path: string, go?: S["go"], o: Partial<S> = {}): S[] => [{ n, w: 1440 }, { n: n + "-night", w: 1440, theme: "dusk" }, { n: n + "-phone", w: 390 }, { n: n + "-phone-night", w: 390, theme: "dusk" }].map(s => ({ ...s, path, go, ...o }));
const scenes: S[] = [
  ...four("index", "/settings", into(".ix-row >> nth=11")),
  ...four("group", "/settings", click('.set-ix-grp[data-group="system"] .grp-label', ".set-block")),
  ...four("dues", sect("workflows"), into(".wf-dues")),
  ...four("shelf", sect("roles"), shelf),
  ...four("danger", sect("identity"), into(".id-danger")),
  { n: "danger-modal", w: 1440, path: sect("identity"), go: click(".id-danger .id-btn", ".ui-modal-body") },
  ...four("exits", sect("accounts"), into(".ac-exits")),
  { n: "leave-modal", w: 1440, path: sect("accounts"), go: click(".ac-exit .ac-btn", ".ui-modal-body") },
  { n: "delete-modal", w: 1440, path: sect("accounts"), go: click(".ac-exit.del .ac-btn", ".ui-modal-body") },
  ...four("admin", sect("accounts"), click(".ac-row", ".ac-master")),
  ...four("nobody", sect("accounts"), async p => { await into(".ac-row")(p); await p.locator(".ac-page input").first().fill("zzqq"); await into(".ac-empty")(p); }),
  { n: "e-invites", w: 1440, path: sect("invitations"), go: into(".sc-empty") }, { n: "e-semesters", w: 1440, path: sect("semesters"), go: into(".sc-empty") },
  { n: "e-metrics", w: 1440, path: sect("custom-metrics"), go: into(".sc-empty") }, { n: "e-fields", w: 1440, path: sect("member-fields"), go: into(".sc-empty") },
  { n: "e-log", w: 1440, path: sect("activity-log"), go: into(".sc-empty") }, { n: "e-log-lock", w: 1440, path: sect("activity-log"), go: into(".sc-empty"), fail: true },
  ...four("billing-fail", "/billing", into(".bl-wall"), { fail: true }), { n: "billing-lock", w: 1440, path: "/billing", go: into(".bl-wall"), plain: true },
];
const tries: Record<string, number> = {}; // a busy machine times pages out: each gets three goes
process.on("unhandledRejection", e => { if (!/disposed|closed|route.fetch|JSON/i.test(String(e))) throw e; }); // a stub in flight when its page closes
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch({ channel: "chrome" });
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.n)) continue;
    const w = s.w;
    const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, reducedMotion: "reduce" });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
    await ctx.addInitScript(t => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", t); } catch {} }, s.theme ?? "ivory");
    const p = await ctx.newPage();
    p.on("response", r => { if (r.status() >= 400 && r.url().includes("/api/")) console.log(s.n, r.status(), new URL(r.url()).pathname); });
    p.on("requestfailed", r => { if (r.url().includes("/api/")) console.log(s.n, "failed", r.method(), new URL(r.url()).pathname, r.failure()?.errorText); });
    p.on("pageerror", e => console.log(s.n, "ERR", e.message.slice(0, 200)));
    await p.routeWebSocket(u => !u.host.startsWith("localhost"), () => {}); // no live minutes connection
    await p.route("**/api/**", async r => {
      const u = new URL(r.request().url());
      if (r.request().method() !== "GET") return r.abort();
      const empty = s.n.startsWith("e-");
      if (empty && u.pathname === "/api/activity/full") return s.fail ? r.fulfill({ status: 403, json: { error: "x" } }) : r.fulfill({ json: [] });
      if (empty && ["/api/invites", "/api/metrics/definitions"].includes(u.pathname) || (s.n === "e-semesters" && u.pathname === "/api/semesters")) return r.fulfill({ json: [] });
      if (s.fail && u.pathname.startsWith("/api/billing")) return r.fulfill({ status: 500, json: { error: "Something went wrong." } });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        if (s.plain) { j.isAdmin = false; j.memberships?.forEach((m: { isOrgAdmin: boolean }) => { m.isOrgAdmin = false; }); }
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}${s.path}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector("main .ix-row, main .set-section, main .bl-wall", { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.n === "e-semesters") await p.addStyleTag({ content: ".fixed:has([role=dialog]),[role=dialog]{display:none!important}" }); // the no-semester wall
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll("main .pp-tile").length, over: document.documentElement.scrollWidth - innerWidth,
        art: [...document.querySelectorAll("main .pp-art, [role=dialog] .pp-art")].map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute("class"), Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(","); }) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); if (tries[s.n] !== 3) { tries[s.n] = (tries[s.n] ?? 1) + 1; scenes.push(s); } }
    await ctx.close();
  }
  await b.close();
})();
