// Read-only: the phone dashboard (tab bar, folded tiles, sheets, Create) on the
// running dev server. The dev DB is prod, so every non-GET /api call is aborted.
// tsx --env-file=.env.local scripts/_phone-shot.ts   (BASE=… SLUG=… OUT=… ENGINE=webkit|chromium ONLY=a,b)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, devices, webkit, type Page, type Route } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3001";
const SLUG = process.env.SLUG ?? "lpe";
const ENGINE = process.env.ENGINE ?? "webkit";
const OUT = process.env.OUT ?? `_screenshots/phone-${ENGINE}`;
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });

type Scene = { name: string; width?: number; height?: number; member?: boolean; theme?: "dusk" | "ivory"; path?: string; desktop?: boolean; act?: (p: Page) => Promise<void> };

async function guard(p: Page) {
  await p.route(u => u.pathname.startsWith("/api/"), async (r: Route) => {
    if (r.request().method() !== "GET") return r.abort();
    for (let i = 0; ; i++) {
      const res = await r.fetch({ timeout: 60000 }).catch(() => null);
      if (res && (res.status() < 500 || i === 5)) return r.fulfill({ response: res });
      if (!res && i === 5) return r.abort();
      await new Promise(z => setTimeout(z, 800));
    }
  });
}

const tap = (sel: string) => async (p: Page) => { await p.locator(sel).first().click(); await p.waitForTimeout(600); };
const scrollMain = (y: number) => async (p: Page) => { await p.evaluate(v => { const m = document.querySelector("main"); if (m) m.scrollTop = v; }, y); await p.waitForTimeout(400); };

(async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const member = await prisma.membership.findFirstOrThrow({
    where: { organizationId: org.id, isOrgAdmin: false, archivedAt: null, brother: { authUserId: { not: null }, roles: { none: { organizationId: org.id } } } },
    select: { brotherId: true },
  });
  await prisma.$disconnect();

  const scenes: Scene[] = [
    { name: "home" },
    { name: "home-2", act: scrollMain(700) },
    { name: "home-3", act: scrollMain(1400) },
    { name: "home-end", act: scrollMain(99999) },
    { name: "tile-treasury", act: tap('.dw[data-w="treasury"] .dw-glance') },
    { name: "tile-members", act: tap('.dw[data-w="members"] .dw-glance') },
    { name: "tile-activity", act: tap('.dw[data-w="activity"] .dw-glance') },
    { name: "create", act: tap(".mtb-create") },
    { name: "create-event", act: async p => { await tap(".mtb-create")(p); await tap('.mcr-it:has-text("New event")')(p); await p.waitForTimeout(600); } },
    { name: "create-checkin", act: async p => { await tap(".mtb-create")(p); await tap(".mcr-hero")(p); await p.waitForTimeout(800); } },
    { name: "more", act: tap('.mtb-tab[aria-label="More pages"]') },
    { name: "me", act: tap(".tb-me") },
    { name: "day", theme: "ivory" },
    { name: "day-create", theme: "ivory", act: tap(".mtb-create") },
    { name: "member", member: true },
    { name: "member-create", member: true, act: tap(".mtb-create") },
    { name: "timeline", path: "/timeline" },
    { name: "treasury-end", path: "/treasury", act: scrollMain(99999) },
    { name: "carried-create", path: "/tasks", act: async p => { await tap(".mtb-create")(p); await tap('.mcr-it:has-text("Add task")')(p); await p.waitForURL(u => u.pathname === `/org/${SLUG}`, { timeout: 60000 }); await p.waitForTimeout(2500); } },
    { name: "w320", width: 320, height: 640 },
    { name: "w430", width: 430, height: 932 },
    { name: "desktop", desktop: true, width: 1440, height: 900 },
  ];

  const engine = ENGINE === "webkit" ? webkit : chromium;
  const b = await engine.launch();
  const errors: string[] = [];
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.name)) continue;
    const who = s.member ? member.brotherId : admin.brotherId;
    const base = s.desktop ? {} : devices["iPhone 14"];
    const ctx = await b.newContext({
      ...base,
      viewport: { width: s.width ?? 390, height: s.height ?? 664 },
    } as Parameters<typeof b.newContext>[0]);
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(who), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    await ctx.addInitScript(t => { try { localStorage.setItem("chaptos:theme:v1", t); } catch { /* */ } }, s.theme ?? "dusk");
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${s.name}: ${String(e).slice(0, 300)}`));
    await guard(p);
    await p.goto(`${BASE}/org/${SLUG}${s.path ?? ""}`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important} *{scroll-behavior:auto!important}" }).catch(() => {});
    // The toolbar avatar needs /me and the roster; the grid needs the rest.
    const ready = s.path ? ".mtb" : ".tb-me";
    for (let tries = 0; ; tries++) {
      const ok = await p.waitForSelector(ready, { timeout: 40000 }).then(() => true, () => false);
      if (ok) break;
      if (tries === 3) { await p.screenshot({ path: `${OUT}/${s.name}-FAIL.png` }); throw new Error(`${s.name}: never loaded`); }
      await p.reload({ waitUntil: "domcontentloaded" });
    }
    await p.waitForTimeout(s.path ? 3500 : 5000);
    if (s.act) await s.act(p);
    await p.waitForTimeout(500);
    const m = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bar: (() => { const r = document.querySelector(".mtb")?.getBoundingClientRect(); return r && r.height ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null; })(),
      vh: window.innerHeight,
      mainEnd: (() => { const mm = document.querySelector("main"); return mm ? mm.scrollHeight : 0; })(),
    }));
    if (m.overflow > 0) errors.push(`${s.name}: horizontal overflow ${m.overflow}px`);
    if (!s.desktop && (!m.bar || m.bar.bottom !== m.vh)) errors.push(`${s.name}: tab bar not pinned to the bottom ${JSON.stringify(m.bar)} vh=${m.vh}`);
    if (s.desktop && m.bar) errors.push(`${s.name}: tab bar visible on desktop`);
    await p.screenshot({ path: `${OUT}/${s.name}.png` });
    console.log(s.name, "ok", JSON.stringify(m));
    await p.unrouteAll({ behavior: "ignoreErrors" });
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? errors.join("\n") : "no errors");
})();
