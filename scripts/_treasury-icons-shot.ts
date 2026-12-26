// Treasury and Dues: headings, empty and locked states, sheets, drawer. Every figure shown is made up,
// so nothing here can reach a real books on :3000. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [ONLY=a,b] npx tsx --env-file=.env.local scripts/_treasury-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import type { DuesBoard, MemberDuesBook, MemberDuesStanding } from "../lib/api-types/dues";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/treasury-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; go?: (p: Page) => Promise<void> };
// Good answers are kept between scenes and flaky ones retried, so a busy database can't fail a shot.
const kept = new Map<string, any>();
async function get(r: any) {
  const url = r.request().url();
  for (let i = 0; !kept.has(url) && i < 6; i++) { const res = await r.fetch({ timeout: 30000 }).catch(() => null); if (res?.ok()) kept.set(url, await res.json()); else await new Promise(x => setTimeout(x, 1500)); }
  return structuredClone(kept.get(url));
}
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const shift = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
const TODAY = shift(0);

function midTerm(ids: number[], viewer: number | null): DuesBoard {
  const charges = [
    { id: 1001, name: "Fall dues", dueDate: shift(-18), note: "Venmo @oozma-kappa · ask Dev about a payment plan", audienceKind: "role" as const, audienceLabel: "By role", amounts: [90, 140] },
    { id: 1002, name: "Composite photo", dueDate: shift(11), note: null, audienceKind: "all" as const, audienceLabel: "Everyone", amounts: [20] },
    { id: 1003, name: "Missed-chapter fine", dueDate: shift(13), note: "Two unexcused absences", audienceKind: "pick" as const, audienceLabel: "3 people", amounts: [25] },
  ];
  const members: MemberDuesStanding[] = ids.map((id, k) => {
    const fall = k % 7 === 6 ? 90 : 140;
    const lines = [
      { chargeId: 1001, amount: fall, rest: k % 5 === 1 ? fall : k % 5 === 3 ? 40 : 0 },
      { chargeId: 1002, amount: 20, rest: k % 3 === 0 ? 0 : 20 },
      ...(k < 3 ? [{ chargeId: 1003, amount: 25, rest: 25 }] : []),
    ];
    const owes = lines.reduce((s, l) => s + l.rest, 0), billed = lines.reduce((s, l) => s + l.amount, 0);
    const overdue = lines[0].rest;
    const standing = owes === 0 ? "paid" : overdue > 0 ? "overdue" : "due";
    const next = lines.find(l => l.rest > 0);
    return {
      brotherId: id, standing, billed, paid: billed - owes, owes, overdue, lateDays: overdue ? 18 : 0,
      nextChargeId: next?.chargeId ?? null, nextDueDate: next ? charges.find(c => c.id === next.chargeId)!.dueDate : null,
      open: lines.filter(l => l.rest > 0).map(l => ({ chargeId: l.chargeId, rest: l.rest })), lines,
    };
  });
  const full = charges.map(c => {
    const ls = members.flatMap(m => m.lines.filter(l => l.chargeId === c.id));
    const out = ls.reduce((s, l) => s + l.rest, 0);
    return { ...c, semesterId: null, createdAt: new Date().toISOString(), people: ls.length, paidPeople: ls.filter(l => l.rest === 0).length,
      total: ls.reduce((s, l) => s + l.amount, 0), outstanding: out, overdue: c.dueDate < TODAY && out > 0 };
  }).reverse();
  const sum = (k: "billed" | "paid" | "owes" | "overdue") => members.reduce((s, m) => s + m[k], 0);
  return { today: TODAY, term: null, charges: full, members,
    totals: { billed: sum("billed"), paid: sum("paid"), owes: sum("owes"), overdue: sum("overdue") },
    viewer: members.find(m => m.brotherId === viewer) ?? null };
}

function bookFor(board: DuesBoard, id: number): MemberDuesBook {
  const m = board.members.find(x => x.brotherId === id)!;
  const name = (cid: number) => board.charges.find(c => c.id === cid)!;
  return {
    brotherId: id, standing: m,
    entries: [
      ...m.lines.map((l, i) => ({ kind: "charge" as const, date: shift(-40 + i * 12), title: name(l.chargeId).name, detail: name(l.chargeId).dueDate ? `Due ${name(l.chargeId).dueDate}` : null, amount: l.amount, chargeId: l.chargeId, refId: 10 + i })),
      ...(m.paid ? [{ kind: "payment" as const, date: shift(-9), title: "Paid", detail: "venmo", amount: -m.paid, chargeId: null, refId: 99 }] : []),
    ],
    open: m.open.map(o => ({ chargeId: o.chargeId, name: name(o.chargeId).name, dueDate: name(o.chargeId).dueDate, rest: o.rest })),
  };
}

const TX = (id: number, type: string, category: string, amount: number, off: number, description: string, over = {}) => ({ id, type, category, amount, date: shift(off), description, paymentMethod: "venmo", semester: null, status: "completed", calendarEvents: [], deletedAt: null, brotherId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...over });
const txns = [TX(1, "income", "dues", 1400, -20, "Fall dues"), TX(2, "expense", "social", 320, -12, "Pizza night"), TX(3, "expense", "venue", 500, -5, "Hall deposit"), TX(4, "income", "fundraising", 260, -3, "Bake sale")];
const soon = TX(5, "expense", "venue", 700, 9, "Formal balance", { status: "scheduled" });
const tab = (t: string) => async (p: Page) => { await p.locator(`.tr-tabs button[data-tab="${t}"]`).click(); await p.waitForTimeout(1200); };
const into = async (p: Page, sel: string) => { await p.locator(sel).filter({ visible: true }).first().evaluate(e => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(500); };
const dues = (then?: (p: Page) => Promise<void>) => async (p: Page) => { await tab("Dues")(p); await p.waitForSelector(".du-hero, .du-d1, .du-empty"); if (then) await then(p); await p.waitForTimeout(900); };
const G: [string, (p: Page) => Promise<void>][] = [
  ["over", async p => { await into(p, ".tr-brk-card"); }], ["over-low", async p => { await into(p, ".tr-up-card"); }], ["over-calm", async p => { await into(p, ".tr-up-card"); }],
  ["first", async () => {}], ["first-log", async p => { await into(p, ".tr-table-empty"); }], ["locked", async () => {}],
  ["nomatch", async p => { await tab("Transactions")(p); await p.locator(".tr-log-search input").fill("zzz"); await p.waitForTimeout(500); await into(p, ".tr-table-empty"); }],
  ["reimb", async p => { await into(p, ".tz-reimb-empty").catch(async () => { await p.locator(".tr-tabs button", { hasText: /reimb/i }).click(); await into(p, ".tz-reimb-empty"); }); }],
  ["d1", dues(async p => { await into(p, ".du-ways"); })], ["d-err", dues()], ["d-none", dues(async p => { await p.locator(".du-srch input").first().fill("zzz"); await into(p, ".du-empty"); })],
  ["hand", dues(async p => { await p.getByRole("button", { name: /^Hand out/i }).filter({ visible: true }).first().click(); await p.waitForSelector(".du-sheet"); })],
  ["edit", dues(async p => { await p.locator(".du-stub-more").first().click(); await p.waitForSelector(".du-sheet"); })],
  ["drawer", dues(async p => { await p.locator(".du-tag[data-s='overdue']").first().click(); await p.waitForSelector(".du-acts"); })],
];
const scenes: S[] = [["", 1440, "ivory"], ["-night", 1440, "dusk"], ["-phone", 390, "ivory"], ["-phone-night", 390, "dusk"]].flatMap(([x, w, theme]) => G.map(([n, go]) => ({ n: n + x, w: w as number, theme: theme as string, go })));
process.on("unhandledRejection", e => { if (!/disposed|closed|route.fetch|JSON/i.test(String(e))) throw e; }); // a stub in flight when its page closes
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const roster = await prisma.membership.findMany({ where: { organizationId: org.id, archivedAt: null, brother: { isGhost: false } }, select: { brotherId: true }, orderBy: { brotherId: "asc" } });
  const board = midTerm(roster.map(x => x.brotherId), m.brotherId); if (!board.charges.length) throw new Error("no board");
  const empty: DuesBoard = { ...board, charges: [], members: board.members.map(x => ({ ...x, standing: "none", billed: 0, paid: 0, owes: 0, overdue: 0, lateDays: 0, nextChargeId: null, nextDueDate: null, open: [], lines: [] })), totals: { billed: 0, paid: 0, owes: 0, overdue: 0 }, viewer: null };
  await prisma.$disconnect();
  const b = await chromium.launch({ channel: "chrome" });
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.n)) continue;
    const w = s.w === 390 ? Number(process.env.PW ?? 390) : s.w;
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
      const base = s.n.replace(/(-phone)?(-night)?$/, ""), bare = /^(first|locked)/.test(base);
      if (u.pathname === "/api/treasury") { const j = await get(r); return r.fulfill({ json: { ...j, openingBalance: base === "locked" ? null : 500, balance: 500, projected: 500, trend: [] } }); }
      if (u.pathname === "/api/transactions") return r.fulfill({ json: bare ? [] : base === "over-calm" ? txns : [...txns, soon] });
      if (["/api/parties", "/api/reimbursements", "/api/dues-payments"].includes(u.pathname)) return r.fulfill({ json: [] });
      if (u.pathname === "/api/dues") return base === "d-err" ? r.fulfill({ status: 500, json: { error: "Couldn't load dues." } }) : r.fulfill({ json: bare || base === "d1" ? empty : board });
      if (u.pathname.startsWith("/api/dues/members/")) return r.fulfill({ json: bookFor(board, Number(u.pathname.split("/").pop())) });
      if (u.pathname === "/api/auth/me") {
        const j = await get(r);
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        if (base === "locked") for (const x of [j, j.user, j.currentUser].filter(Boolean)) Object.assign(x, { permissions: 0, isOrgAdmin: false, isPlatformAdmin: false });
        return r.fulfill({ json: j });
      }
      const j = await get(r); return j === undefined ? r.abort() : r.fulfill({ json: j });
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}/treasury`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector(".tr-bal-card, .tr-locked", { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ over: document.documentElement.scrollWidth - innerWidth,
        boxed: [...document.querySelectorAll("svg")].filter(e => e.getBoundingClientRect().width).map(e => e.parentElement!).filter(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return e.tagName !== "BUTTON" && r.width < 60 && Math.abs(r.width - r.height) < 3 && (c.backgroundColor !== "rgba(0, 0, 0, 0)" || c.borderTopWidth !== "0px"); }).map(e => (e.closest("[class]")!.getAttribute("class") + "/" + e.parentElement!.className)).filter((x, i, a) => a.indexOf(x) === i),
        art: [...document.querySelectorAll(".pp-art")].filter(e => e.getBoundingClientRect().width).map(e => Math.round(e.getBoundingClientRect().width)).join() })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
