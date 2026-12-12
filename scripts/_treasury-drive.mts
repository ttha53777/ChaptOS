// throwaway: drive Treasury in the app web preview (:8799 → :3100).
//   npx tsx --env-file=.env.local scripts/_treasury-drive.mts <as> [--h 3200] [--theme night] step…
// steps: "tap:<text>" (visible, last) · "label:<a11y label>" · "type:<placeholder>=<text>" · "wait:<ms>" · "shot:<file>" · "text" · "back"
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:8799";
const argv = process.argv.slice(2);
const opt = (k: string, d: string) => { const i = argv.indexOf(k); if (i < 0) return d; const v = argv[i + 1]!; argv.splice(i, 2); return v; };
const h = Number(opt("--h", "844"));
const theme = opt("--theme", "day") === "night" ? "dark" : "light";
const [as, ...steps] = argv;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: theme });
await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(Number(as)), url: BASE }]);
const p = await ctx.newPage();
const errs: string[] = [];
p.on("pageerror", e => errs.push(`pageerror: ${e.message}`));
p.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
p.on("response", r => { if (r.url().includes("/api/") && (r.status() >= 400 || r.request().method() !== "GET")) errs.push(`${r.request().method()} ${r.status()} ${r.url().replace(/^.*\/api/, "/api")}`); });
await p.goto(BASE + "/", { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
for (const s of steps) {
  const [k, ...rest] = s.split(":"); const v = rest.join(":");
  try {
    if (k === "tap") { await p.getByText(v, { exact: true }).locator("visible=true").last().click({ timeout: 8000 }); await p.waitForTimeout(1300); }
    else if (k === "label") { const [l, n] = v.split("="); const all = p.getByLabel(l!, { exact: true }).locator("visible=true"); await (n ? all.nth(Number(n)) : all.last()).click({ timeout: 8000 }); await p.waitForTimeout(1300); }
    else if (k === "type") { const [ph, txt, nth] = v.split("="); const all = p.getByPlaceholder(ph!, { exact: true }).locator("visible=true"); await (nth ? all.nth(Number(nth)) : all.last()).fill(txt!); await p.waitForTimeout(300); }
    else if (k === "inrow") { const [row, inner] = v.split("|"); await p.getByLabel(new RegExp("^" + row!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).locator("visible=true").last().getByLabel(inner!, { exact: true }).first().click({ timeout: 8000 }); await p.waitForTimeout(1300); }
    else if (k === "toast") { console.log("seen:", (await p.innerText("body")).includes(v) ? v : `MISSING ${v}`); }
    else if (k === "wait") await p.waitForTimeout(Number(v));
    else if (k === "shot") await p.screenshot({ path: v });
    else if (k === "back") { await p.goBack(); await p.waitForTimeout(1200); }
    else if (k === "text") console.log("text:", (await p.innerText("body")).replace(/\s*\n\s*/g, " | ").slice(0, 3000));
  } catch (e) { console.log(`step ${s} failed: ${(e as Error).message.split("\n")[0]}`); }
}
console.log(errs.length ? "events:\n  " + [...new Set(errs)].join("\n  ") : "(no events)");
await b.close();
