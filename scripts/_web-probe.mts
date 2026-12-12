// throwaway: after taps, report whether text T is in the DOM, visible, and what element sits on top of it.
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const [as, route, text, ...taps] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(Number(as)), url: "http://localhost:3100" }]);
const p = await ctx.newPage();
await p.goto("http://localhost:3100" + route, { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
for (const t of taps) { await p.locator(t).first().click(); await p.waitForTimeout(1200); }
const out = await p.evaluate((t) => {
  const el = [...document.querySelectorAll("body *")].find(e => e.childElementCount === 0 && e.textContent?.trim() === t) as HTMLElement | undefined;
  if (!el) return "not in DOM";
  const r = el.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) as HTMLElement | null;
  return JSON.stringify({ rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], onTop: top === el || el.contains(top), topIs: top ? `${top.tagName}.${top.className}`.slice(0, 80) : null });
}, text);
console.log(out); await b.close();
