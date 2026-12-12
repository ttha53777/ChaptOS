// Renders ThisWeek with fixture data and swaps it into a live :3001 dashboard so
// it picks up the real CSS + icon sprite. Read-only; the shared DB isn't needed.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";
import { ThisWeek } from "../app/components/dashboard/ledger/ThisWeek";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3001";
const OUT = "_screenshots/week";
const types = new Map<string, any>([
  ["chapter", { slug: "chapter", label: "Chapter", color: "#7c5cbf", colorDark: "#b9a3f0" }],
  ["service", { slug: "service", label: "Service", color: "#2f8a5b", colorDark: "#7fd3a6" }],
  ["social",  { slug: "social",  label: "Social",  color: "#c2477a", colorDark: "#f29bbf" }],
]);
const ev = (id: number, title: string, date: string, time: string | null, category: string, location: string, mandatory = false) =>
  ({ id, title, date, time, category, location, mandatory } as any);
const events = [
  ev(1, "Chapter meeting", "2026-10-21", "7:00 PM", "chapter", "Hall 2", true),
  ev(2, "Study hours", "2026-10-22", "9:00 AM", "academic", "Library 3rd floor"),
  ev(3, "Exec board sync", "2026-10-22", "8:30 PM", "chapter", "Zoom"),
  ev(4, "Park cleanup with the Rotary club and friends from campus", "2026-10-24", "10:00 AM", "service", "Riverside Park"),
  ev(5, "Mixer", "2026-10-24", "9:00 PM", "social", "House"),
];
const deadlines = [{ id: 7, title: "Submit risk forms", dueDate: "2026-10-24", assignments: [], everyone: null } as any];

const html = (props: Partial<React.ComponentProps<typeof ThisWeek>>) => renderToStaticMarkup(
  <ThisWeek events={events} deadlines={deadlines} weekStart="2026-10-19" weekEnd="2026-10-25" today="2026-10-22"
    onAll={() => {}} onSelect={() => {}} eventTypes={types} onAddEvent={() => {}} {...props} />);

const scenes = [
  { name: "static-today", width: 1440, markup: html({}) },
  { name: "static-sat", width: 1440, markup: html({ today: "2026-10-23" }) },
  { name: "static-phone", width: 390, markup: html({}) },
  { name: "static-dark", width: 1440, markup: html({}), theme: "dusk" },
  { name: "static-firstweek", width: 1440, markup: html({ events: [], deadlines: [], calendarEmpty: true }) },
];

(async () => {
  const b = await chromium.launch();
  for (const s of scenes) {
    const ctx = await b.newContext({ viewport: { width: s.width, height: 1000 } });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(3), url: BASE }]);
    const p = await ctx.newPage();
    await p.route(u => u.pathname.startsWith("/api/"), r => r.request().method() !== "GET" ? r.abort() : r.continue());
    await p.goto(`${BASE}/lpe`, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#sec-deadlines", { timeout: 180000 });
    const head = await p.evaluate(() => {
      const css = "<style>" + [...document.styleSheets].map(sh => { try { return [...sh.cssRules].map(r => r.cssText).join("\n"); } catch { return ""; } }).join("\n") + "</style>";
      const sprite = [...document.querySelectorAll("svg")].find(x => x.querySelector("symbol"))?.outerHTML ?? "";
      return { css, sprite, attrs: document.documentElement.outerHTML.match(/^<html[^>]*>/)![0], bodyCls: document.body.className };
    });
    const w = s.width > 600 ? 730 : 358;
    const attrs = head.attrs.replace(/data-theme="[^"]*"/, `data-theme="${(s as any).theme ?? "ivory"}"`);
    await p.close();
    const q = await ctx.newPage();
    await q.setContent(`<!doctype html>${attrs}<head><base href="${BASE}/">${head.css}</head><body class="${head.bodyCls}">${head.sprite}
      <div class="dash" style="display:block;padding:24px 16px;background:var(--paper);min-height:100vh"><div style="width:${w}px;margin:0 auto">${s.markup}</div></div></body></html>`, { waitUntil: "load" });
    await q.evaluate(() => document.querySelector("#sec-deadlines")!.setAttribute("data-static", "1"));
    await q.waitForTimeout(400);
    const card = q.locator("#sec-deadlines[data-static]");
    console.log(s.name, await q.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    await card.screenshot({ path: `${OUT}/${s.name}.png` });
    await ctx.close();
  }
  await b.close();
})();
