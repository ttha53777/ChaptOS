// throwaway: web events no-match text after typing a search
import { chromium } from "playwright"; import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(Number(process.argv[2] ?? 12)), url: "http://localhost:3100" }]);
const p = await ctx.newPage(); await p.goto("http://localhost:3100/org/ok-today/events", { waitUntil: "networkidle" }); await p.waitForTimeout(2000);
await p.fill(".ev-search input", "zzz"); await p.waitForTimeout(800); console.log(await p.innerText(".ev-nomatch")); await b.close();
