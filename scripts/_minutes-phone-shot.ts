// Read-only: the minutes book on a phone (WebKit iPhone 14) plus a desktop
// regression pass. Every API write is stubbed or aborted (the dev DB is prod).
// tsx --env-file=.env.local scripts/_minutes-phone-shot.ts   (OUT=… THEME=ivory|dusk)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, devices, webkit, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
import { seedNotes } from "../lib/collaboration/notes-document";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/minutes-phone";
const THEME = process.env.THEME ?? "ivory";
const ID = 999003;

const notes = (who: string) => `## Call to order
Called to order at 7:02 PM by @${who}. Quorum met — 18 of 24.

## Treasury report
Balance is **$4,820** after the formal deposit cleared.
- Six members still owe spring dues.
- [ ] @${who} to send the dues reminder by Oct 10

## New business

`;

const meeting = (text: string) => ({
  id: ID, organizationId: 0, title: "Chapter Meeting — Week 6", date: new Date().toISOString().slice(0, 10), time: null, category: "chapter", mandatory: true,
  schedule: { kind: "timed", start: new Date(Date.now() - 38 * 60_000).toISOString(), end: new Date(Date.now() + 52 * 60_000).toISOString(), timeZone: "America/New_York" },
  location: "Chapter room, 2nd floor", description: text, notesSeed: null, agendaTemplateId: 1, notesSummary: null, notesSummaryData: null,
  notesSummaryAt: null, notesUpdatedAt: new Date().toISOString(), notesDocSeq: 14, notesContentRevision: 2, notesSummaryRevision: null,
  notesProtocolVersion: 1, owner: "", status: "Upcoming", notesInitialized: true, notesCollaborationEnabled: true, programmingEventId: null, partyEventId: null,
});

async function stub(p: Page, text: string, who: string) {
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), url = new URL(req.url()), path = url.pathname;
    if (path === "/api/calendar" && req.method() === "GET" && url.searchParams.get("category") === "chapter") return r.fulfill({ json: [meeting(text)] });
    if (path === `/api/calendar/${ID}/notes/session`) return r.fulfill({ json: {
      notesInitialized: true, id: ID, organizationId: 0, notesDoc: Buffer.from(seedNotes(text)).toString("base64"), notesDocSeq: 14,
      notesContentRevision: 2, notesSummaryRevision: null, notesProtocolVersion: 1, notesUpdatedAt: new Date(Date.now() - 4 * 60_000).toISOString(), description: text,
      topic: "stub", realtime: false, actor: { id: 1, authUserId: "stub", name: "Stub" },
    } });
    if (path === `/api/calendar/${ID}/notes` && req.method() === "PATCH") {
      const body = JSON.parse(req.postData() ?? "{}");
      return r.fulfill({ json: { notesInitialized: true, id: ID, organizationId: 0, notesDoc: body.notesDoc, notesDocSeq: 15, notesContentRevision: 3,
        notesSummaryRevision: null, notesProtocolVersion: 1, notesUpdatedAt: new Date().toISOString(), description: text } });
    }
    if (path === "/api/ai/summarize-meeting") {
      await new Promise(res => setTimeout(res, 1200));
      return r.fulfill({ json: { id: ID, notesSummary: "x", notesSummaryAt: new Date().toISOString(), notesSummaryRevision: 3, notesContentRevision: 3, notesSummaryData: {
        gist: "Treasury sits at $4,820 with six members behind on dues.",
        decisions: ["Minutes from Sept 30 approved as read."],
        actions: [{ id: "a1", text: "Send the dues reminder", owner: who, brotherId: null, due: "2026-10-10", done: false }],
      } } });
    }
    if (path.startsWith(`/api/calendar/${ID}`)) return r.fulfill({ json: { unchanged: true } });
    if (req.method() === "GET" || req.method() === "HEAD") return r.continue();
    return r.abort();
  });
}

const fails: string[] = [];
const check = (ok: unknown, msg: string) => { console.log(ok ? "  ✓" : "  ✗", msg); if (!ok) fails.push(msg); };

async function open(p: Page) {
  await p.goto(`${BASE}/org/${SLUG}/chapter`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.getByText("Not now", { exact: false }).first().click({ timeout: 20000 }).catch(() => {});
  await p.waitForSelector(".led-row, .ondeck", { timeout: 90000 });
  for (let i = 0; i < 6 && !(await p.locator(".mt-sheet").count()); i++) {
    await p.locator(".ondeck button:has-text('minutes'), .led-row").first().click().catch(() => {});
    await p.waitForTimeout(900);
  }
  await p.waitForSelector(".collaborative-notes:not(.loading) .cm-content", { timeout: 30000 });
  await p.waitForTimeout(900);
}
const shown = (p: Page, sel: string) => p.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== "none" && r.height > 0; }).catch(() => false);
const rect = (p: Page, sel: string) => p.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height }; });

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true, name: true } });
  await prisma.$disconnect();
  const who = (m.name ?? "Jordan Reyes").trim();
  const text = notes(who);
  const errors: string[] = [];
  const cookies = [
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ];
  const prep = async (ctx: import("playwright").BrowserContext) => {
    await ctx.addCookies(cookies);
    await ctx.addInitScript(theme => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", theme); } catch {} }, THEME);
  };

  // ── phone ────────────────────────────────────────────────────────────────
  const wb = await webkit.launch();
  const ctx = await wb.newContext({ ...devices["iPhone 14"] });
  await prep(ctx);
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(`phone: ${String(e).slice(0, 300)}`));
  await stub(p, text, who);
  await open(p);
  const shot = (n: string) => p.screenshot({ path: `${OUT}/${n}.png` }).then(() => console.log("shot", n));
  const vh = p.viewportSize()!.height;

  console.log("reading");
  await shot("1-rest");
  check((await rect(p, ".mt-bar")).top >= 0, "header on screen");
  check(await shown(p, ".mt-tk"), "ticket shown");
  check(await shown(p, ".mt-tabs"), "tabs shown");
  check(await shown(p, ".mt-dock"), "dock shown");
  check(!(await shown(p, ".mt-meta")), "desktop meta strip hidden");
  check(!(await shown(p, ".notes-tools")), "desktop toolbar hidden");
  check((await rect(p, ".mt-dock")).bottom <= vh + 1, "dock inside the viewport");
  check(await p.locator(".mt-sub").innerText().then(t => /Saved|Live|Not live/.test(t)), "status line under the title");

  console.log("writing");
  await p.locator(".mt-dock .mt-btn.ink").click();
  await p.waitForTimeout(600);
  await shot("2-writing");
  check(await p.locator(".mt-ov.kb").count(), "keyboard state on focus");
  check(await shown(p, ".mt-acc .na-tools"), "formatting bar shown");
  check(!(await p.locator(".mt-dock").count()), "dock gone while writing");
  check((await rect(p, ".mt-chrome")).h < 2, "ticket and tabs folded");
  check((await rect(p, ".mt-bar")).top >= 0, "header still on screen while writing");
  const fs = await p.locator(".mt-pad.shared .cm-content").evaluate(e => parseFloat(getComputedStyle(e).fontSize));
  check(fs >= 16, `editor text ≥16px (${fs})`);

  // iOS scrolls the document to reach the caret; the page root (transformed) carries the sheet with it.
  // The ancestor that anchors the fixed sheet (a transform / filter / will-change), else the page itself.
  const anchor = await p.evaluate(() => {
    let e = document.querySelector(".mt-ov")!.parentElement;
    for (; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.transform !== "none" || cs.filter !== "none" || /transform|filter/.test(cs.willChange) || cs.translate !== "none" || /paint|layout|strict|content/.test(cs.contain)) { e.dataset.anchor = "1"; return `${e.tagName}.${[...e.classList].join(".")}`; }
    }
    return null;
  });
  console.log("  sheet anchored to:", anchor ?? "viewport");
  // Real pages transform a wrapper (.main-route-transition), never <body>; stand one in.
  await p.evaluate(() => { const a = (document.querySelector("[data-anchor]") ?? document.querySelector(".mt-ov")!.parentElement!) as HTMLElement; a.dataset.anchor = "1"; a.style.translate = "0 -150px"; window.dispatchEvent(new Event("scroll")); });
  await p.waitForTimeout(250);
  const drift = await p.evaluate(() => [document.querySelector(".mt-ov")!.getBoundingClientRect().top, visualViewport!.offsetTop]);
  check(Math.abs(drift[0] - drift[1]) < 1, `sheet re-pins to the visible top after the page moves (${drift.map(Math.round).join(" vs ")})`);
  check((await rect(p, ".mt-acc")).bottom <= vh + 1, "formatting bar still above the bottom edge after the page moves");
  await p.evaluate(() => { const a = document.querySelector("[data-anchor]") as HTMLElement; a.style.translate = ""; window.dispatchEvent(new Event("scroll")); });
  await p.waitForTimeout(250);
  // The keyboard takes the bottom 336px with the caret on the last line.
  await p.locator(".mt-body").evaluate(e => e.scrollTo(0, e.scrollHeight));
  await p.locator(".cm-line").last().click();
  await p.setViewportSize({ width: 390, height: vh - 336 });
  await p.waitForTimeout(700);
  const kb = vh - 336;
  check((await rect(p, ".mt-acc")).bottom <= kb + 1, "formatting bar rides on the keyboard");
  check((await rect(p, ".mt-bar")).top >= 0, "header stays on screen with the keyboard up");
  const caret = await p.evaluate(() => {
    const sel = getSelection()!, r = sel.getRangeAt(0).getBoundingClientRect();
    const n = sel.anchorNode; const line = (n instanceof Element ? n : n?.parentElement)?.closest(".cm-line");
    return r.height ? r.bottom : line!.getBoundingClientRect().bottom;
  });
  check(caret <= (await rect(p, ".mt-acc")).top, `caret on the last line stays above the bar (${Math.round(caret)} ≤ ${Math.round((await rect(p, ".mt-acc")).top)})`);
  await shot("2b-keyboard-last-line");
  await p.setViewportSize({ width: 390, height: vh });
  await p.waitForTimeout(400);

  await p.keyboard.type("Rush week budget");
  await p.keyboard.press("Enter");
  await p.locator(".na-tools .na-t[aria-label='Checklist']").click();
  const first = who.split(" ")[0];
  await p.keyboard.type(`@${first.slice(0, 3)}`);
  await p.waitForTimeout(300);
  await shot("3-mention-strip");
  check(await shown(p, ".na-strip"), "@ opens the chip strip");
  check(!(await p.locator(".notes-pop").count()), "no floating popover on phone");
  await p.locator(".na-strip .na-opt").first().click();
  await p.keyboard.type("to price the grill");
  await p.waitForTimeout(300);
  const doc = await p.locator(".cm-content").innerText();
  check(/Rush week budget/.test(doc), "typed text landed");
  check(await p.locator(".cm-content .cm-mention").count() >= 2, "mention chip inserted");
  check(await p.locator(".cm-content .cm-md-cb").count() >= 2, "checklist line made from the bar");
  await p.keyboard.type("/");
  await p.waitForTimeout(200);
  await p.keyboard.press("Backspace");
  await p.keyboard.press("Enter"); await p.keyboard.press("Enter");
  await p.keyboard.type("/");
  await p.waitForTimeout(300);
  check(await p.locator(".na-strip .na-opt").filter({ hasText: "Section" }).count(), "/ shows blocks in the strip");
  await shot("4-slash-strip");
  await p.keyboard.press("Backspace");
  await p.locator(".na-done").click();
  await p.waitForTimeout(500);
  check(!(await p.locator(".mt-ov.kb").count()), "Done drops the keyboard state");
  check(await shown(p, ".mt-dock"), "dock back after Done");
  await shot("5-after-done");

  console.log("tabs");
  await p.locator(".mt-tabs button", { hasText: "Summary" }).click();
  await p.waitForTimeout(300);
  check(await shown(p, ".mt-sum"), "Summary tab shows the summary card");
  check(!(await shown(p, ".mt-main")), "pad hidden on Summary tab");
  await shot("6-summary-empty");
  await p.locator(".mt-dock .mt-btn.out").click();
  await p.waitForTimeout(400);
  await shot("7-summarizing");
  await p.waitForSelector(".mt-sum .gist", { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(400);
  check(await p.locator(".mt-sum .gist").count(), "summary arrives on the Summary tab");
  await shot("8-summary");
  await p.locator(".mt-tabs button", { hasText: "Who came" }).click();
  await p.waitForTimeout(500);
  check(await shown(p, ".mt-att"), "Who came tab shows attendance");
  await shot("9-who-came");

  console.log("sheets");
  await p.locator(".mt-who").click();
  await p.waitForTimeout(500);
  check(await shown(p, ".bsheet-layer.open .mt-peers"), "who's here sheet opens");
  await shot("10-who-sheet");
  await p.locator(".bsheet-x").click();
  await p.waitForTimeout(450);
  check(await p.locator(".mt-sheet").count(), "closing a sheet keeps the book open");
  await p.locator(".mt-more .mt-icon").click();
  await p.waitForTimeout(500);
  check(await shown(p, ".bsheet-layer.open .mt-mrows"), "⋯ opens the actions sheet");
  check(!(await p.locator(".mt-menu").count()), "no desktop dropdown on phone");
  await shot("11-more-sheet");
  await p.locator(".bsheet-scrim").click({ position: { x: 20, y: 20 } });
  await p.waitForTimeout(450);
  check(await p.locator(".mt-sheet").count(), "scrim tap closes the sheet, not the book");
  check(!(await p.locator(".chat-launcher").evaluate(e => getComputedStyle(e).visibility !== "hidden").catch(() => false)), "Ask Chapt launcher out of the way");
  await p.locator(".mt-back").click();
  await p.waitForTimeout(500);
  check(!(await p.locator(".mt-sheet").count()), "Back closes the book");
  await wb.close();

  // ── the visible-area pin, in both client-coordinate conventions ───────────
  // Chrome measures getBoundingClientRect from the layout viewport; iOS Safari
  // from the visual one. Fake a keyboard pan (offsetTop 200, height 400) and
  // check the sheet lands on the visible area either way.
  for (const mode of ["layout", "visual"] as const) {
    console.log(`pin (${mode}-relative rects)`);
    const vb = await webkit.launch();
    const vctx = await vb.newContext({ ...devices["iPhone 14"] });
    await prep(vctx);
    await vctx.addInitScript(`(() => {
      window.__vv = { offsetTop: 0, height: null };
      const t = new EventTarget();
      const fake = {
        get offsetTop() { return window.__vv.offsetTop; }, get height() { return window.__vv.height ?? innerHeight; }, get width() { return innerWidth; },
        offsetLeft: 0, pageLeft: 0, get pageTop() { return window.__vv.offsetTop; }, scale: 1,
        addEventListener: t.addEventListener.bind(t), removeEventListener: t.removeEventListener.bind(t), dispatchEvent: t.dispatchEvent.bind(t),
      };
      Object.defineProperty(window, "visualViewport", { get: () => fake, configurable: true });
      if (${JSON.stringify(mode)} === "visual") {
        const orig = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () { const r = orig.call(this); return new DOMRect(r.x, r.y - window.__vv.offsetTop, r.width, r.height); };
      }
    })();`);
    const vp = await vctx.newPage();
    vp.on("pageerror", e => errors.push(`pin ${mode}: ${String(e).slice(0, 300)}`));
    await stub(vp, text, who);
    await open(vp);
    await vp.locator(".mt-dock .mt-btn.ink").click();
    await vp.waitForTimeout(300);
    const pan = async (offsetTop: number, height: number) => {
      await vp.evaluate(`window.__vv = { offsetTop: ${offsetTop}, height: ${height} }; visualViewport.dispatchEvent(new Event("resize")); visualViewport.dispatchEvent(new Event("scroll"));`);
      await vp.waitForTimeout(200);
      return vp.evaluate(() => { const cs = getComputedStyle(document.querySelector(".mt-ov")!); return [parseFloat(cs.top), parseFloat(cs.height)]; });
    };
    const [t1, h1] = await pan(200, 400);
    check(Math.abs(t1 - 200) < 1 && Math.abs(h1 - 400) < 1, `${mode}: sheet sits on the panned visible area (top ${t1}, height ${h1})`);
    const bar = await vp.evaluate<number>(`(() => { const r = document.querySelector(".mt-acc").getBoundingClientRect(), o = getComputedStyle(document.querySelector(".mt-ov")); return parseFloat(o.height) - (r.bottom - document.querySelector(".mt-ov").getBoundingClientRect().top); })()`);
    check(Math.abs(bar) < 2, `${mode}: formatting bar sits on the keyboard's top edge (off by ${Math.round(bar)}px)`);
    const [t2] = await pan(200, 400);
    check(Math.abs(t2 - 200) < 1, `${mode}: repeat events don't creep (top ${t2})`);
    // Done: the keyboard starts sliding away but iOS still reports the short, panned viewport.
    const read = () => vp.evaluate(() => { const cs = getComputedStyle(document.querySelector(".mt-ov")!); return [parseFloat(cs.top), parseFloat(cs.height)]; });
    await vp.locator(".na-done").click();
    await vp.waitForTimeout(60);
    const [d1, dh1] = await read();
    check(Math.abs(d1) < 1 && Math.abs(dh1 - vh) < 1, `${mode}: Done snaps to the full screen before iOS reports it (top ${d1}, height ${dh1})`);
    const dockGap = await vp.evaluate(() => { const o = document.querySelector(".mt-ov")!.getBoundingClientRect(), d = document.querySelector(".mt-dock")?.getBoundingClientRect(); return d ? o.bottom - d.bottom : 999; });
    check(Math.abs(dockGap) < 2, `${mode}: dock lands on the sheet's bottom edge right away (off by ${Math.round(dockGap)}px)`);
    await vp.evaluate(`visualViewport.dispatchEvent(new Event("resize")); visualViewport.dispatchEvent(new Event("scroll"));`);
    await vp.waitForTimeout(100);
    const [d2, dh2] = await read();
    check(Math.abs(d2) < 1 && Math.abs(dh2 - vh) < 1, `${mode}: a stale short reading after Done is ignored (top ${d2}, height ${dh2})`);
    const [t3, h3] = await pan(0, vh);
    check(Math.abs(t3) < 1 && Math.abs(h3 - vh) < 1, `${mode}: back to the full screen when the keyboard closes (top ${t3})`);
    await vb.close();
  }

  // ── desktop regression ───────────────────────────────────────────────────
  console.log("desktop");
  const cb = await chromium.launch();
  const dctx = await cb.newContext({ viewport: { width: 1440, height: 900 } });
  await prep(dctx);
  const d = await dctx.newPage();
  d.on("pageerror", e => errors.push(`desktop: ${String(e).slice(0, 300)}`));
  await stub(d, text, who);
  await open(d);
  await d.screenshot({ path: `${OUT}/20-desktop.png` });
  for (const sel of [".mt-tk", ".mt-tabs", ".mt-dock", ".mt-acc", ".mt-sub", ".mt-who"]) check(!(await shown(d, sel)), `desktop hides ${sel}`);
  for (const sel of [".mt-meta", ".notes-tools", ".mt-sumbtn", ".mt-live"]) check(await shown(d, sel), `desktop keeps ${sel}`);
  await d.locator(".mt-more .mt-icon").click();
  check(await shown(d, ".mt-menu"), "desktop ⋯ is still the dropdown");
  await cb.close();

  console.log(errors.length ? errors : "no page errors");
  console.log(fails.length ? `FAILED ${fails.length}: ${fails.join(" | ")}` : "ALL PASSED");
})();
