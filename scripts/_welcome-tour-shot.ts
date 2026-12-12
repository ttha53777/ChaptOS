// First-day welcome tour, driven read-only on :3000. /api/auth/me is rewritten to
// say the org hasn't had its tour; the completion PATCH is stubbed (body
// captured) and every other non-GET /api call is aborted, since dev is prod.
// tsx --env-file=.env.local scripts/_welcome-tour-shot.ts   (SLUG=… OUT=… ONLY=desk,phone,tablet THEME=ivory)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/welcome-tour";
const ONLY = process.env.ONLY?.split(",");
// REPLAY=1: the org has had its tour; open ?tour=1 and expect the stops directly.
const REPLAY = process.env.REPLAY === "1";
// MEMBER=1: sign in as a non-admin and fake a just-approved member's /me.
const MEMBER = process.env.MEMBER === "1";
mkdirSync(OUT, { recursive: true });

const sizes = [
  { name: "desk", width: 1440, height: 900 },
  { name: "tablet", width: 900, height: 1100 },
  { name: "phone", width: 390, height: 844 },
];

(async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const member = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: false, archivedAt: null }, select: { brotherId: true } });
  await prisma.$disconnect();

  const b = await chromium.launch();
  const errors: string[] = [];
  for (const s of sizes) {
    if (ONLY && !ONLY.includes(s.name)) continue;
    const ctx = await b.newContext({ viewport: { width: s.width, height: s.height }, hasTouch: s.name === "phone" });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(MEMBER ? member.brotherId : admin.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    if (process.env.THEME) await ctx.addInitScript(t => { try { localStorage.setItem("chaptos:theme:v1", t); } catch {} }, process.env.THEME);
    const p = await ctx.newPage();
    const patched: unknown[] = [];
    p.on("pageerror", e => errors.push(`${s.name}: ${String(e).slice(0, 300)}`));
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|auth\/me (failed|returned 500)/.test(m.text())) errors.push(`${s.name} console: ${m.text().slice(0, 200)}`); });
    await p.route(u => u.pathname.startsWith("/api/"), async r => {
      const req = r.request(), path = new URL(req.url()).pathname;
      if (req.method() === "PATCH" && path === "/api/orgs/config") { patched.push(req.postDataJSON()); return r.fulfill({ json: { ok: true } }); }
      if (req.method() === "POST" && path === "/api/auth/welcome-tour") { patched.push("POST /api/auth/welcome-tour"); return r.fulfill({ json: { ok: true } }); }
      if (req.method() !== "GET") return r.abort();
      if (path === "/api/auth/me") {
        const res = await r.fetch();
        const json = await res.json().catch(() => null);
        if (json?.org && !REPLAY && !MEMBER) json.org.onboardingComplete = false;
        if (json && MEMBER) json.memberTour = { approvedBy: "Thalha" };
        // A new founder accepted the terms in /create, so no terms wall.
        if (json?.terms) json.terms.acceptedVersion = json.terms.version;
        return r.fulfill({ response: res, json });
      }
      return r.continue();
    });

    await p.goto(`${BASE}/org/${SLUG}${REPLAY ? "?tour=1" : ""}`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    const log = (m: string) => console.log(`[${s.name}] ${m}`);
    if (REPLAY) {
      let n = await p.waitForSelector(".wt-note", { timeout: 90000 }).catch(() => null);
      for (let i = 0; i < 3 && !n; i++) { await p.reload({ waitUntil: "domcontentloaded" }); n = await p.waitForSelector(".wt-note", { timeout: 60000 }).catch(() => null); }
      log(`replay: note=${!!n} welcome card=${!!(await p.$(".wt-welcome"))} url=${new URL(p.url()).search || "(clean)"}`);
    }
    let welcome = REPLAY ? null : await p.waitForSelector(".wt-welcome", { timeout: 90000 }).catch(() => null);
    for (let i = 0; i < 3 && !welcome && !REPLAY; i++) {
      await p.reload({ waitUntil: "domcontentloaded" });
      welcome = await p.waitForSelector(".wt-welcome", { timeout: 60000 }).catch(() => null);
    }
    if (!welcome && !REPLAY) { await p.screenshot({ path: `${OUT}/${s.name}-FAIL.png` }); errors.push(`${s.name}: no welcome card`); await ctx.close(); continue; }
    if (!REPLAY) {
    await p.waitForTimeout(1600);
    log(`welcome: ${(await p.textContent(".wt-welcome"))?.replace(/\s+/g, " ").trim()}`);
    await p.screenshot({ path: `${OUT}/${s.name}-0-welcome.png` });

    await p.click(".wt-welcome [data-primary]");
    }
    for (let i = 1; i <= 6; i++) {
      const note = await p.waitForSelector(".wt-note", { timeout: 5000 }).catch(() => null);
      if (!note) break;
      await p.waitForTimeout(1300);
      const t = await p.$eval(".wt-note", el => `${el.querySelector(".wt-count")?.textContent} · ${el.querySelector("h3")?.textContent} · ${el.querySelector("p")?.textContent}`);
      const over = await p.evaluate(() => {
        const n = document.querySelector(".wt-note")!.getBoundingClientRect();
        return n.left < 0 || n.top < 0 || n.right > innerWidth + 1 || n.bottom > innerHeight + 1 ? `note off-screen ${Math.round(n.left)},${Math.round(n.top)},${Math.round(n.right)},${Math.round(n.bottom)}` : "";
      });
      const menu = await p.$(".sb-pop-me") ? " (profile menu open)" : "";
      log(`stop ${i}: ${t}${menu}${over ? " !! " + over : ""}`);
      await p.screenshot({ path: `${OUT}/${s.name}-${i}.png` });
      const last = await p.$eval(".wt-note [data-primary]", el => el.textContent?.includes("Done"));
      await p.click(".wt-note [data-primary]");
      if (last) break;
    }
    await p.waitForTimeout(900);
    log(`after: tour gone=${!(await p.$(".wt"))} menu closed=${!(await p.$(".sb-pop-me"))} patched=${JSON.stringify(patched)}`);
    await p.screenshot({ path: `${OUT}/${s.name}-9-after.png` });
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no errors");
})();
