// throwaway: drive Tasks writes in the app web preview (:8799 → :3100). Steps are "tap:<text>", "type:<placeholder>=<text>", "shot:<file>", "wait:<ms>"
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:8799";
const [as, ...steps] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(Number(as)), url: BASE }]);
const p = await ctx.newPage();
const errs: string[] = [];
p.on("pageerror", e => errs.push(`pageerror: ${e.message}`));
p.on("response", r => { if (r.url().includes("/api/") && r.request().method() !== "GET") errs.push(`${r.request().method()} ${r.status()} ${r.url().replace(/^.*\/api/, "/api")}`); });
await p.goto(BASE + "/", { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
for (const s of steps) {
  const [k, ...rest] = s.split(":"); const v = rest.join(":");
  if (k === "tap") { await p.getByText(v, { exact: true }).locator("visible=true").last().click(); await p.waitForTimeout(1200); }
  else if (k === "type") { const [ph, txt] = v.split("="); await p.getByPlaceholder(ph!, { exact: true }).locator("visible=true").last().fill(txt!); await p.waitForTimeout(300); }
  else if (k === "label") { await p.getByLabel(v, { exact: true }).locator("visible=true").last().click({ timeout: 8000 }); await p.waitForTimeout(1200); }
  else if (k === "wait") await p.waitForTimeout(Number(v));
  else if (k === "shot") await p.screenshot({ path: v });
}
console.log(errs.join("\n") || "(no writes)");
await b.close();
