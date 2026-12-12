// throwaway: print the web page's visible text at phone width (:3100), optionally after taps.
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const [as, route, ...taps] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(Number(as)), url: "http://localhost:3100" }]);
const p = await ctx.newPage();
await p.goto("http://localhost:3100" + route, { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
for (const t of taps) { await p.locator(t).first().click(); await p.waitForTimeout(1200); }
console.log((await p.innerText(process.env.SCOPE ?? "main").catch(() => p.innerText("body"))).replace(/\s*\n\s*/g, " | ").slice(0, 3500));
await b.close();
