// Read-only: the dashboard Members card, live and stubbed. The dev DB is prod,
// so every non-GET /api call is aborted (Approve never reaches the server).
// tsx --env-file=.env.local scripts/_members-shot.ts   (SLUG=… OUT=… ONLY=a,b)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/members";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });

const REQS = [
  { id: 9001, name: "Ana Torres", email: null, avatarUrl: null, createdAt: new Date(Date.now() - 3600e3).toISOString(), inviteLabel: "Rush week", inviteId: 1 },
  { id: 9002, name: "Leo Park",   email: null, avatarUrl: null, createdAt: new Date(Date.now() - 86400e3).toISOString(), inviteLabel: null, inviteId: 1 },
  { id: 9003, name: "Chris Bell", email: null, avatarUrl: null, createdAt: new Date(Date.now() - 2 * 86400e3).toISOString(), inviteLabel: "Maya's", inviteId: 2 },
  { id: 9004, name: "Ivy Chen",   email: null, avatarUrl: null, createdAt: new Date(Date.now() - 3 * 86400e3).toISOString(), inviteLabel: null, inviteId: 2 },
];

type Scene = { name: string; width: number; reqs?: boolean; dayOne?: boolean; theme?: string; act?: (p: Page) => Promise<void> };

async function guard(p: Page, s: Scene, selfId: number) {
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), path = new URL(req.url()).pathname;
    if (req.method() !== "GET") return r.abort();
    if (s.reqs && path === "/api/join-requests") return r.fulfill({ json: { rows: REQS.slice(0, 3), total: REQS.length, pendingTotal: REQS.length, nextCursor: null, seats: { allowed: true } } });
    if (s.reqs && path === "/api/auth/me") {
      const res = await r.fetch(); const j = await res.json();
      if (j.org) j.org.pendingJoinRequestCount = REQS.length;
      return r.fulfill({ response: res, json: j });
    }
    if (s.dayOne && path === "/api/brothers") {
      const res = await r.fetch(); const j = await res.json();
      return r.fulfill({ response: res, json: (j as { id: number }[]).filter(b => b.id === selfId) });
    }
    return r.continue();
  });
}

(async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();

  const scenes: Scene[] = [
    { name: "live", width: 1440 },
    { name: "live-filter", width: 1440, act: async p => { await p.click(".mc-key button:nth-child(2)"); } },
    { name: "live-dusk", width: 1440, theme: "dusk" },
    { name: "live-phone", width: 390 },
    { name: "reqs", width: 1440, reqs: true },
    { name: "reqs-phone", width: 390, reqs: true },
    { name: "day1", width: 1440, dayOne: true },
    { name: "day1-phone", width: 390, dayOne: true },
  ];

  const b = await chromium.launch();
  const errors: string[] = [];
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.name)) continue;
    const ctx = await b.newContext({ viewport: { width: s.width, height: 1000 } });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(admin.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${s.name}: ${String(e).slice(0, 300)}`));
    await guard(p, s, admin.brotherId);
    await p.goto(`${BASE}/${SLUG}`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important} *{scroll-behavior:auto!important}" }).catch(() => {});
    await p.evaluate(t => { document.documentElement.dataset.theme = t; }, s.theme ?? "ivory");
    const ready = s.reqs ? ".mc-req" : s.dayOne ? ".mc-crew" : "#sec-brothers .mc-top";
    await p.waitForSelector(ready, { timeout: 120000 }).catch(async e => { await p.screenshot({ path: `${OUT}/${s.name}-FAIL.png` }); throw e; });
    await p.waitForTimeout(600);
    if (s.act) await s.act(p);
    await p.waitForTimeout(400);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) errors.push(`${s.name}: horizontal overflow ${overflow}px`);
    const card = p.locator("#sec-brothers");
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({ path: `${OUT}/${s.name}.png` });
    console.log(s.name, "ok");
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? errors.join("\n") : "no errors");
})();
