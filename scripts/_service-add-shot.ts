// Verifies the service page: one participation request on load, and an
// optimistic add (POST stubbed, nothing written). Run: npx tsx --env-file=.env.local scripts/_service-add-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT!;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });

(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: await signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  const page = await ctx.newPage();
  // Read-only test: pretend the current terms are accepted instead of writing an acceptance.
  await page.route("**/api/auth/me", async route => {
    const res = await route.fetch(); const j = await res.json();
    if (j?.terms) j.terms.acceptedVersion = j.terms.version;
    route.fulfill({ response: res, json: j });
  });
  const hits: string[] = [];
  page.on("request", r => { const u = new URL(r.url()).pathname; if (u.includes("participation")) hits.push(`${r.method()} ${u}`); });
  const t0 = Date.now();
  await page.goto(`${BASE}/org/${SLUG}/service`);
  await page.waitForSelector(".psv-ev", { timeout: 60000 });
  await page.waitForFunction(() => [...document.querySelectorAll(".psv-ev .psv-stats b")].some(b => b.textContent !== "—"), null, { timeout: 30000 }).catch(() => console.log("no stats filled"));
  console.log("loaded in", Date.now() - t0, "ms; participation requests:", hits);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.screenshot({ path: `${OUT}/1-loaded.png` });

  // Batch endpoint vs per-event endpoint must agree.
  const cmp = await page.evaluate(`(async () => {
    const all = await (await fetch("/api/service-participation")).json();
    const evs = await (await fetch("/api/service-events")).json();
    const diffs = [];
    for (const e of evs) {
      const one = await (await fetch("/api/service-events/" + e.id + "/participation")).json();
      const mine = all.filter(r => r.serviceEventId === e.id);
      const k1 = JSON.stringify(one.map(r => [r.id, r.hours, r.brother.name]).sort());
      const k2 = JSON.stringify(mine.map(r => [r.id, r.hours, r.brother.name]).sort());
      if (k1 !== k2) diffs.push(e.id);
    }
    return { events: evs.length, rows: all.length, diffs };
  })()`);
  console.log("batch vs per-event:", cmp);

  for (const mode of ["ok", "fail"] as const) {
    await page.unroute("**/api/service-events").catch(() => {});
    await page.route("**/api/service-events", async route => {
      if (route.request().method() !== "POST") return route.continue();
      const body = JSON.parse(route.request().postData() ?? "{}");
      await new Promise(r => setTimeout(r, 2500));
      if (mode === "fail") return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "nope" }) });
      route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: 990001, title: body.title, date: body.date, location: body.location ?? "", notes: body.notes ?? "", createdAt: new Date().toISOString(), calendarEventId: 1, organizationId: org.id, schedule: body.schedule ?? null, time: null }) });
    });
    const before = await page.locator(".psv-ev").count();
    await page.getByRole("button", { name: "New service event" }).first().click();
    await page.fill("#svc-title", `Stub ${mode}`);
    await page.locator(".ui-modal").getByText("All day", { exact: true }).click();
    await page.locator('.ui-modal input[type="date"]').first().fill("2026-04-12");
    await page.locator(".svc-btn.primary").click();
    await page.waitForTimeout(400);
    const pend = await page.locator(".psv-ev.pending").count();
    const disabled = await page.locator(".psv-ev.pending .psv-head").isDisabled().catch(() => null);
    await page.screenshot({ path: `${OUT}/2-${mode}-pending.png` });
    await page.waitForTimeout(3200);
    const after = await page.locator(".psv-ev").count();
    console.log(mode, { before, pendingRows: pend, headDisabled: disabled, afterCount: after, pendingLeft: await page.locator(".psv-ev.pending").count() });
    await page.screenshot({ path: `${OUT}/3-${mode}-settled.png` });
    if (mode === "ok") { await page.reload(); await page.waitForSelector(".psv-ev", { timeout: 60000 }); }
  }
  await browser.close(); await prisma.$disconnect();
})().catch(e => { console.error(e); process.exit(1); });
