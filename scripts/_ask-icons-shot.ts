// Ask Chapt: starters, rows, follow-ups, which-part tiles, notices, approvals. Every answer is made up; no model call. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [BASE=…] [ONLY=a,b] npx tsx --env-file=.env.local scripts/_ask-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/ask-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; stream?: string; fail?: boolean; go: (p: Page) => Promise<void> };
const f = (e: string, d: unknown) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;
const row = (kind: string, title: string, subtitle: string, o: object = {}) => ({ kind, title, subtitle, ...o });
const nav = (label: string, title: string) => row("generic", title, "Opens " + label, { screen: { label, path: "/" + label.toLowerCase() } });
const answer = (o: object) => f("answer", { verdict: "Here is *what I found*.", rows: [], follows: [{ label: "Who is on a payment plan?", ask: "x" }, { label: "Draft a reminder", ask: "y" }], sources: ["Dues", "Roster"], ...o }) + f("done", {});
const ROWS = answer({ rows: [row("person", "Sam Example", "Owes since October", { value: "$320" }), row("money", "Fall dues", "Due October 1", { value: "$1,240", ref: { type: "transaction", id: 1 } }), row("task", "Book the venue", "Due Friday"), nav("Treasury", "Set a budget"), nav("Timeline", "Add the retreat"), nav("Service", "Log hours"), nav("Settings", "Change the cutoffs")],
  citations: [{ attachmentId: "a", name: "Bylaws.pdf", kind: "pdf", unit: "p7", locator: "p. 7" }] });
const CLARIFY = answer({ follows: [], sources: [], verdict: "Which part of the chapter?", askback: { questions: [{ question: "Which part?", chips: ["Attendance", "Money", "Service", "Tasks", "Events", "Roster"], areas: ["attendance", "money", "service", "tasks", "events", "roster"] }] } });
const DECLINE = answer({ shape: { type: "decline", scope: "I only read this chapter's records in ChaptOS (events, money, people, minutes, docs)." } });
const MISSING = answer({ shape: { type: "missing", term: "beach cleanup", looked: [{ source: "events", label: "Timeline", scope: "this term", of: 24 }, { source: "service", label: "Service", scope: "all time", of: 9 }, { source: "programming", label: "Programming", scope: "all time", of: 6 }, { source: "docs", label: "Docs", scope: "titles", of: 12 }] } });
const OOPS = f("notice", { kind: "error", message: "x" }) + f("done", {});
const at = new Date().toISOString();
const APPROVALS = [["timeline", "Added a deadline"], ["dues", "Recorded a payment"], ["events", "Added the retreat"], ["instagram", "Scheduled a post"], ["programming", "Pitched a workshop"]].map(([kind, summary], i) => ({ id: i + 1, kind, action: "x", summary, permLabel: "Manage " + kind, approvedByName: "Sam Example", approvedByRole: "President", approvedAt: at, display: { kind, title: summary, rows: [] } }));
const ask = (sel: string) => async (p: Page) => { await p.fill(".cs-spot textarea", "How are we doing on dues?"); await p.keyboard.press("Enter"); await p.waitForSelector(sel, { timeout: 20000 }); await p.waitForTimeout(1500); await p.locator(sel).last().evaluate(e => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(400); };
const then = (a: S["go"], sel: string, out: string) => async (p: Page) => { await a(p); await p.locator(sel).first().click(); await p.waitForSelector(out, { timeout: 15000 }); await p.waitForTimeout(800); };
const approvals = (sel: string) => async (p: Page) => { await p.locator(".apprchip").first().click(); await p.waitForSelector(sel, { timeout: 15000 }); await p.waitForTimeout(800); };
const four = (n: string, go: S["go"], o: Partial<S> = {}): S[] => [{ n, w: 1440 }, { n: n + "-night", w: 1440, theme: "dusk" }, { n: n + "-phone", w: 390 }, { n: n + "-phone-night", w: 390, theme: "dusk" }].map(s => ({ ...s, go, ...o }));
const scenes: S[] = [
  ...four("welcome", async p => { await p.waitForTimeout(2500); }), ...four("rows", ask(".res .glyph"), { stream: ROWS }), ...four("follows", ask(".chip.next"), { stream: ROWS }),
  ...four("clarify", ask(".ab-area"), { stream: CLARIFY }), ...four("decline", ask(".dc"), { stream: DECLINE }), ...four("missing", ask(".looked"), { stream: MISSING }), ...four("slip", ask(".slip"), { stream: OOPS }),
  ...four("peek", then(ask(".res .glyph"), ".res:has([data-kind=money])", ".peek-id .glyph"), { stream: ROWS }),
  ...four("approvals", approvals(".appr-row")), ...four("appr-empty", approvals(".inbox-empty .pp-art"), { stream: "none" }), { n: "appr-fail", w: 1440, fail: true, go: approvals(".inbox-empty .pp-art") },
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
      if (u.pathname === "/api/ai/chat") return r.request().method() === "GET" ? r.fulfill({ json: { enabled: true } }) : r.fulfill({ headers: { "content-type": "text/event-stream" }, body: f("open", {}) + s.stream });
      if (r.request().method() !== "GET") return r.abort();
      if (u.pathname === "/api/ai/approvals") return s.fail ? r.fulfill({ status: 500, json: {} }) : r.fulfill({ json: { approvals: s.stream === "none" ? [] : APPROVALS } });
      if (u.pathname.startsWith("/api/ai/peek") || u.pathname.startsWith("/api/peek")) return r.fulfill({ status: 500, json: {} });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector(".chat-launcher", { state: "attached", timeout: 60000 }); await p.waitForTimeout(2500);
      await p.locator(".chat-launcher").first().click({ force: true }); await p.waitForSelector(".cs-spot", { timeout: 20000 }); await p.waitForTimeout(900);
      await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll(".chat-root .pp-tile").length, over: document.documentElement.scrollWidth - innerWidth,
        art: [...document.querySelectorAll(".chat-root .pp-art")].map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute("class"), Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(","); }) })));
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); if (tries[s.n] !== 3) { tries[s.n] = (tries[s.n] ?? 1) + 1; scenes.push(s); } }
    await ctx.close();
  }
  await b.close();
})();
