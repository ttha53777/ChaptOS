// Read-only: the minutes book end to end — connecting card (normal + error),
// the full-width pad, / blocks, @mentions, tick-off, Summarize sliding the
// margin in, mobile. Every API write is stubbed or aborted (the dev DB is prod).
// THEME=ivory AES=paper OUT=… tsx --env-file=.env.local scripts/_minutes-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
import { seedNotes } from "../lib/collaboration/notes-document";

const BASE = "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/minutes";
const THEME = process.env.THEME ?? "ivory";
const AES = process.env.AES ?? "paper";
const ONLY = process.env.ONLY?.split(",");
const ID = 999002;

const notes = (who: string, role: string) => `## Call to order
Called to order at 7:02 PM by @${who}. Quorum met — 18 of 24.
Minutes from Sept 30 approved as read.

## Treasury report
Balance is **$4,820** after the formal deposit cleared. Six members still owe *spring* dues.
- @${who} to send the dues reminder by Oct 10
- Late fee goes to $15 starting November.

## Philanthropy
Hall cleanup moves to Saturday the 18th.
- [x] Voted 17–3–1 to put $300 from social toward the cleanup
- [ ] @${role} to book the van by Friday
---
## Adjourn
`;

const meeting = (text: string) => ({
  id: ID, organizationId: 0, title: "Chapter Meeting — Week 6", date: "2026-10-07", time: null, category: "chapter", mandatory: true,
  schedule: { kind: "timed", start: new Date(Date.now() - 38 * 60_000).toISOString(), end: new Date(Date.now() + 52 * 60_000).toISOString(), timeZone: "America/New_York" },
  location: "Chapter room, 2nd floor", description: text, notesSeed: null, agendaTemplateId: 1, notesSummary: null, notesSummaryData: null,
  notesSummaryAt: null, notesUpdatedAt: new Date().toISOString(), notesDocSeq: 14, notesContentRevision: 2, notesSummaryRevision: null,
  notesProtocolVersion: 1, owner: "", status: "Upcoming", notesInitialized: true, notesCollaborationEnabled: true, programmingEventId: null, partyEventId: null,
});

async function stub(p: Page, text: string, opts: { delay?: number; fail?: boolean; who: string }) {
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), url = new URL(req.url()), path = url.pathname;
    if (path === "/api/calendar" && req.method() === "GET" && url.searchParams.get("category") === "chapter") return r.fulfill({ json: [meeting(text)] });
    if (path === `/api/calendar/${ID}/notes/session`) {
      if (opts.delay) await new Promise(res => setTimeout(res, opts.delay));
      if (opts.fail) return r.fulfill({ status: 503, json: { error: "Server didn’t answer (503)" } });
      return r.fulfill({ json: {
        notesInitialized: true, id: ID, organizationId: 0, notesDoc: Buffer.from(seedNotes(text)).toString("base64"), notesDocSeq: 14,
        notesContentRevision: 2, notesSummaryRevision: null, notesProtocolVersion: 1, notesUpdatedAt: new Date(Date.now() - 4 * 60_000).toISOString(), description: text,
        topic: "stub", realtime: false, actor: { id: 1, authUserId: "stub", name: "Stub" },
      } });
    }
    if (path === `/api/calendar/${ID}/notes` && req.method() === "PATCH") {
      const body = JSON.parse(req.postData() ?? "{}");
      return r.fulfill({ json: { notesInitialized: true, id: ID, organizationId: 0, notesDoc: body.notesDoc, notesDocSeq: 15, notesContentRevision: 3,
        notesSummaryRevision: null, notesProtocolVersion: 1, notesUpdatedAt: new Date().toISOString(), description: text } });
    }
    if (path === "/api/ai/summarize-meeting") {
      await new Promise(res => setTimeout(res, 1200));
      return r.fulfill({ json: { id: ID, notesSummary: "x", notesSummaryAt: new Date().toISOString(), notesSummaryRevision: 3, notesContentRevision: 3, notesSummaryData: {
        gist: "Treasury sits at $4,820 with six members behind on dues; the late fee rises to $15 and the cleanup got $300 from social.",
        decisions: ["Late fee goes to $15 starting November.", "$300 from social toward the Oct 18 cleanup (17–3–1)."],
        actions: [{ id: "a1", text: "Send the dues reminder", owner: opts.who, brotherId: null, due: "2026-10-10", done: false },
                  { id: "a2", text: "Book the van", owner: "Philanthropy chair", brotherId: null, due: null, done: false }],
      } } });
    }
    if (path.startsWith(`/api/calendar/${ID}`)) return r.fulfill({ json: { unchanged: true } });
    if (req.method() === "GET" || req.method() === "HEAD") return r.continue();
    return r.abort();
  });
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true, name: true } });
  const role = await prisma.brotherRole.findFirst({ where: { role: { organizationId: org.id } }, select: { role: { select: { name: true } } } });
  await prisma.$disconnect();
  const who = (m.name ?? "Jordan Reyes").trim(), roleName = role?.role.name ?? "President";
  const text = notes(who, roleName);
  const b = await chromium.launch();
  const errors: string[] = [];
  const scenes = [
    ["connecting", 1440, { delay: 2500 }], ["error", 1440, { fail: true }], ["editor", 1440, {}], ["mobile", 390, {}],
  ] as const;
  for (const [name, width, opts] of scenes) {
    if (ONLY && !ONLY.includes(name)) continue;
    const ctx = await b.newContext(name === "mobile" ? { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width, height: 900 } });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    await ctx.addInitScript(([aes, theme]) => {
      try { localStorage.setItem("chaptos:aesthetic:v1", aes); localStorage.setItem("chaptos:theme:v1", theme); } catch {}
    }, [AES, THEME]);
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${name}: ${String(e).slice(0, 300)}`));
    p.on("console", msg => { if (msg.type() === "error") errors.push(`${name} console: ${msg.text().slice(0, 200)}`); });
    await stub(p, text, { ...opts, who });
    await p.goto(`${BASE}/org/${SLUG}/chapter`, { waitUntil: "domcontentloaded", timeout: 180000 });
    const shot0 = () => p.screenshot({ path: `${OUT}/debug.png` });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    await p.getByText("Not now", { exact: false }).first().click({ timeout: 60000 }).catch(() => {});
    await p.waitForSelector(".led-row, .ondeck", { timeout: 90000 }).catch(async e => { await shot0(); console.log(p.url(), errors.slice(0,5)); throw e; });
    await p.getByText("Not now", { exact: false }).first().click({ timeout: 5000 }).catch(() => {});
    for (let i = 0; i < 5 && !(await p.locator(".mt-sheet").count()); i++) {
      await p.locator(".led-row, .ondeck button:has-text('minutes')").first().click().catch(() => {});
      await p.waitForTimeout(800);
    }
    const shot = (n: string) => p.screenshot({ path: `${OUT}/${n}.png` }).then(() => console.log("shot", n));
    if (name === "connecting") {
      await p.waitForSelector(".notes-loader .nl-lc", { timeout: 30000 }).catch(async e => { await shot("debug-" + name); console.log(await p.locator(".mt-sheet").count(), errors); throw e; });
      await p.waitForTimeout(900);
      await shot("1-connecting");
      continue;
    }
    if (name === "error") {
      await p.waitForSelector(".notes-loader .nl-st.bad", { timeout: 30000 });
      await p.waitForTimeout(600);
      await shot("2-error");
      await p.getByRole("button", { name: "Read last saved copy" }).click();
      await p.waitForSelector(".notes-read", { timeout: 5000 });
      await p.waitForTimeout(400);
      await shot("3-read-last-saved");
      continue;
    }
    await p.waitForSelector(".collaborative-notes:not(.loading) .cm-content", { timeout: 30000 });
    await p.waitForTimeout(1400);
    await shot(name === "mobile" ? "9-mobile" : "4-editor-full-width");
    if (name === "mobile") {
      const measure = (label: string) => p.evaluate(l => {
        const r = (s: string) => { const e = document.querySelector(s)?.getBoundingClientRect(); return e && { top: Math.round(e.top), bottom: Math.round(e.bottom) }; };
        const ov = document.querySelector<HTMLElement>(".mt-ov")!;
        return { l, vvh: visualViewport?.height, inner: innerHeight, vars: [ov.style.getPropertyValue("--cs-vvh"), ov.style.getPropertyValue("--cs-vvt")], ov: r(".mt-ov"), sheet: r(".mt-sheet"), bar: r(".mt-bar"), body: r(".mt-body"), bodyOverflow: document.body.style.overflow };
      }, label);
      console.log(await measure("open"));
      await p.locator(".mt-body").evaluate(e => e.scrollTo(0, e.scrollHeight));
      await p.locator(".cm-content").tap();
      await p.waitForTimeout(400);
      console.log(await measure("scrolled+focused"));
      await shot("9b-mobile-scrolled");
      // Shrink the viewport like a keyboard/toolbar would; the sheet should follow.
      await p.setViewportSize({ width: 390, height: 420 });
      await p.waitForTimeout(400);
      console.log(await measure("shrunk"));
      await shot("9c-mobile-shrunk");
      continue;
    }
    // A new line at the end, then / for blocks.
    await p.locator(".cm-content").click();
    await p.keyboard.press("ControlOrMeta+End");
    await p.keyboard.press("Enter");
    await p.keyboard.type("/");
    await p.waitForSelector(".notes-pop", { timeout: 3000 });
    await shot("5-slash");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter"); // Checklist
    await p.keyboard.type("Formal theme poll goes out with the reminder — ");
    await p.keyboard.type("@" + who.slice(0, 2).toLowerCase());
    await p.waitForSelector(".notes-pop", { timeout: 3000 });
    await shot("6-mention");
    await p.keyboard.press("Enter");
    await p.keyboard.type("picks three");
    await p.keyboard.press("Enter"); // continues the checklist
    await p.keyboard.type("Next item");
    await p.waitForTimeout(300);
    const box = p.locator(".cm-md-cb").first();
    await box.click();
    await p.waitForTimeout(300);
    await shot("7-typed-and-ticked");
    console.log("doc tail:", JSON.stringify(await p.evaluate(() => [...document.querySelectorAll(".cm-line")].slice(-4).map(l => (l as HTMLElement).innerText))));
    console.log("first box now:", await box.getAttribute("aria-checked"));
    await p.getByRole("button", { name: /summarize notes/i }).click();
    await p.waitForTimeout(450);
    await shot("8a-summarizing");
    await p.waitForSelector(".mt-sum .gist", { timeout: 10000 });
    await p.waitForTimeout(900);
    await shot("8b-margin");
    await p.locator(".mt-sum-x").click();
    await p.waitForTimeout(800);
    await shot("8c-margin-hidden");
    await p.getByRole("button", { name: "More" }).click();
    await p.waitForTimeout(250);
    await shot("8d-more-menu");
    await ctx.close();
  }
  console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
  await b.close();
})();
