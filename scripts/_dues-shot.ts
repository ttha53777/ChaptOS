// Read-only: the Treasury → Dues tab, live and stubbed. The dev DB is prod, so
// every non-GET /api call is aborted, and the mid-term / day-one scenes answer
// /api/dues* from a synthetic board built over the org's real member ids.
// tsx --env-file=.env.local scripts/_dues-shot.ts   (SLUG=… OUT=… ONLY=a,b)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
import type { DuesBoard, MemberDuesBook, MemberDuesStanding } from "../lib/api-types/dues";

const BASE = "http://localhost:3000";
const SLUG = process.env.SLUG ?? "oozma-kappa";
const OUT = process.env.OUT ?? "_screenshots/dues";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });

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

async function guard(p: Page, board: DuesBoard | null) {
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), path = new URL(req.url()).pathname;
    if (req.method() !== "GET") return r.abort();
    if (board && path === "/api/dues") return r.fulfill({ json: board });
    if (board && path.startsWith("/api/dues/members/")) return r.fulfill({ json: bookFor(board, Number(path.split("/").pop())) });
    return r.continue();
  });
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const roster = await prisma.membership.findMany({ where: { organizationId: org.id, archivedAt: null, brother: { isGhost: false } }, select: { brotherId: true, isOrgAdmin: true }, orderBy: { brotherId: "asc" } });
  const plain = roster.find(m => !m.isOrgAdmin && m.brotherId !== admin.brotherId)?.brotherId ?? admin.brotherId;
  await prisma.$disconnect();
  const ids = roster.map(m => m.brotherId);
  const mid = midTerm(ids, admin.brotherId);
  const asMember = midTerm(ids, plain);
  const empty: DuesBoard = { ...mid, charges: [], members: mid.members.map(m => ({ ...m, standing: "none", billed: 0, paid: 0, owes: 0, overdue: 0, lateDays: 0, nextChargeId: null, nextDueDate: null, open: [], lines: [] })), totals: { billed: 0, paid: 0, owes: 0, overdue: 0 }, viewer: null };

  type Scene = { name: string; width: number; board: DuesBoard | null; as: number; tab?: string; path?: string; ready?: string; act?: (p: Page) => Promise<void> };
  const scenes: Scene[] = [
    { name: "live", width: 1440, board: null, as: admin.brotherId },
    { name: "mid", width: 1440, board: mid, as: admin.brotherId },
    { name: "mid-1024", width: 1024, board: mid, as: admin.brotherId },
    { name: "mid-390", width: 390, board: mid, as: admin.brotherId },
    { name: "scoped", width: 1440, board: mid, as: admin.brotherId, act: async p => { await p.locator(".du-stub").first().click(); } },
    { name: "list", width: 1440, board: mid, as: admin.brotherId, act: async p => { await p.getByRole("button", { name: "List" }).click(); } },
    { name: "role", width: 1440, board: mid, as: admin.brotherId, act: async p => { await p.getByRole("button", { name: "Role", exact: true }).click(); } },
    { name: "drawer", width: 1440, board: mid, as: admin.brotherId, act: async p => { await p.locator(".du-tag[data-s='overdue']").first().click(); await p.waitForSelector(".du-book"); } },
    { name: "drawer-390", width: 390, board: mid, as: admin.brotherId, act: async p => { await p.locator(".du-tag[data-s='overdue']").first().click(); await p.waitForSelector(".du-book"); } },
    { name: "member", width: 1440, board: asMember, as: plain },
    { name: "dayone", width: 1440, board: empty, as: admin.brotherId },
    { name: "dayone-390", width: 390, board: empty, as: admin.brotherId },
    { name: "ov", width: 1440, board: mid, as: admin.brotherId, tab: "Overview", act: async p => { await p.locator(".du-dq").scrollIntoViewIfNeeded(); } },
    { name: "ov-1024", width: 1024, board: mid, as: admin.brotherId, tab: "Overview", act: async p => { await p.locator(".du-dq").scrollIntoViewIfNeeded(); } },
    { name: "ov-390", width: 390, board: mid, as: admin.brotherId, tab: "Overview", act: async p => { await p.locator(".du-dq").scrollIntoViewIfNeeded(); } },
    { name: "ov-dayone", width: 1440, board: empty, as: admin.brotherId, tab: "Overview", act: async p => { await p.locator(".du-dq").scrollIntoViewIfNeeded(); } },
    { name: "ov-go-overdue", width: 1440, board: mid, as: admin.brotherId, tab: "Overview", act: async p => {
      await p.locator(".du-dq-row[data-s='overdue']").click();
      await p.waitForSelector(".du-fchip[aria-pressed='true']:has-text('Overdue')", { timeout: 15000 });
      console.log("  overdue row → Dues tab filtered to Overdue");
    } },
    { name: "ov-log", width: 1440, board: null, as: admin.brotherId, tab: "Overview", act: async p => {
      await p.waitForSelector(".tr-table", { timeout: 60000 });
      const n = await p.locator(".tr-dues-link").count();
      console.log(`  dues rows linked in the log: ${n}`);
      if (n) { await p.locator(".tr-dues-link").first().scrollIntoViewIfNeeded(); await p.locator(".tr-dues-link").first().click(); await p.waitForSelector(".du-drawer", { timeout: 30000 }); await p.waitForTimeout(4000); console.log("  drawer:", (await p.locator(".du-drawer").innerText()).replace(/\s+/g, " ").slice(0, 200)); }
    } },
    { name: "roster", width: 1440, board: mid, as: admin.brotherId, path: "brothers", ready: ".dues-late", act: async p => {
      console.log(`  late tags on the roster: ${await p.locator(".dues-late").count()}`);
      await p.locator(".dues-late").first().scrollIntoViewIfNeeded();
    } },
    { name: "spotlight", width: 1440, board: mid, as: admin.brotherId, path: "brothers", ready: ".dues-late", act: async p => {
      await p.locator("tr:has(.dues-late)").first().click();
      await p.waitForSelector(".ms-overlay", { timeout: 30000 });
      await p.waitForTimeout(1500);
      await p.locator(".ms-overlay .ms-stat", { hasText: "late" }).first().click();
      await p.waitForTimeout(500);
      console.log("  spotlight:", (await p.locator(".ms-overlay").innerText()).replace(/\s+/g, " ").slice(0, 300));
    } },
    { name: "home", width: 1440, board: mid, as: admin.brotherId, path: "", ready: ".area-needs .att-row, .area-needs", act: async p => {
      await p.waitForFunction(() => !document.body.innerText.includes("Loading the roster"), null, { timeout: 180000 });
      await p.waitForSelector(".area-needs .att-row", { timeout: 240000 }).catch(() => {});
      const more = p.locator(".area-needs .att-more");
      if (await more.count()) await more.click();
      const row = p.locator("[data-kind='dues']");
      if (await row.count()) { await row.scrollIntoViewIfNeeded(); console.log("  needs attention:", (await row.innerText()).replace(/\s+/g, " ")); }
      else console.log("  no dues row; needs-attention says:", (await p.locator(".area-needs").innerText()).replace(/\s+/g, " ").slice(0, 300));
    } },
    { name: "ov-go-member", width: 1440, board: mid, as: admin.brotherId, tab: "Overview", act: async p => {
      await p.locator(".du-dq .du-strip button").first().click();
      await p.waitForSelector(".du-drawer .du-book", { timeout: 15000 });
      console.log("  square → member drawer open");
      await p.locator(".du-x").click();
      await p.locator(".tr-tabs button[data-tab='Overview']").click();
      await p.locator(".tr-tabs button[data-tab='Dues']").click();
      await p.waitForTimeout(600);
      console.log(`  re-opening the tab by hand re-opens a drawer: ${await p.locator(".du-drawer").count() > 0}`);
    } },
  ];

  const b = await chromium.launch();
  const errors: string[] = [];
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.name)) continue;
    const ctx = await b.newContext({ viewport: { width: s.width, height: 1000 } });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(s.as), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${s.name}: ${String(e).slice(0, 300)}`));
    p.on("console", msg => { if (msg.type() === "error") errors.push(`${s.name} console: ${msg.text().slice(0, 200)}`); });
    await guard(p, s.board);
    await p.goto(s.path !== undefined ? `${BASE}/org/${SLUG}${s.path ? `/${s.path}` : ""}` : `${BASE}/org/${SLUG}/treasury?tab=${s.tab ?? "Dues"}`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important} *{scroll-behavior:auto!important}" }).catch(() => {});
    await p.waitForSelector(s.ready ?? ".du-hero, .du-d1, .du-empty, .du-dq-sum, .du-dq-d1", { timeout: 120000 });
    await p.waitForTimeout(400);
    if (s.act) await s.act(p);
    await p.waitForTimeout(500);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) errors.push(`${s.name}: horizontal overflow ${overflow}px`);
    if (s.name === "live") {
      const txt = await p.locator(".du").innerText();
      console.log("LIVE:", txt.slice(0, 400).replace(/\n+/g, " | "));
    }
    if (s.path === undefined) await p.locator(".du").first().scrollIntoViewIfNeeded().catch(() => {});
    if (!s.tab && s.path === undefined) await p.evaluate(() => window.scrollTo(0, (document.querySelector(".tr-tabs") as HTMLElement | null)?.getBoundingClientRect().top! + window.scrollY - 20));
    await p.screenshot({ path: `${OUT}/${s.name}.png` });
    console.log("shot", s.name);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
})();
