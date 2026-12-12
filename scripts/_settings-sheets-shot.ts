// Settings sheets A/B on :3100 (GET only): OUT=<dir> tsx --env-file=.env.local scripts/_settings-sheets-shot.ts
import { mkdirSync } from "node:fs";
import { devices, webkit, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3100", OUT = process.env.OUT!;
const SCENES: [string, string, string[], boolean?][] = [
  ["index", "/settings", []],
  ["person", "/settings?section=accounts", [".ac-row"]],
  ["person-admin-confirm", "/settings?section=accounts", [".ac-row >> nth=1", ".ac-switch"]],
  ["person-remove", "/settings?section=accounts", [".ac-row >> nth=2", ".ac-rm .ac-btn"]],
  ["area", "/settings?section=accounts", [".ac-views button >> nth=1"]],
  ["role-edit", "/settings?section=roles", [".rp-card-name"]],
  ["role-new", "/settings?section=roles", [".rp-bar .rp-btn"]],
  ["picker-role", "/settings?section=roles", [".rp-add-line"]],
  ["people", "/settings?section=roles", [".rp-views button >> nth=1"]],
  ["picker-person", "/settings?section=roles", [".rp-views button >> nth=1", ".rp-add-pill"]],
  ["revoke", "/settings?section=invitations", [".sc-btn-danger"]],
  // Phase 9b (the 4th field keeps the scroll where the last step left it)
  ["semester-new", "/settings?section=semesters", [".sc-btn-accent"]],
  ["semester-edit", "/settings?section=semesters", [".sc-row .sc-btn-ghost"]],
  ["metric-new", "/settings?section=custom-metrics", ["button:has-text('Add metric')"], true],
  ["threshold-edit", "/settings?section=thresholds", [".sc-edit-btn"], true],
  ["workflows-dirty", "/settings?section=workflows", [".sc-pick .sc-check >> nth=4", ".sc-dirty"], true],
  ["calendar-zone", "/settings?section=calendar", [".cal-check .sched-link"], true],
  ["calendar-unconfirmed", "/settings?section=calendar", [".cal-details summary"], true],
  // Phase 9c ("fill:<selector>=<text>" types instead of clicking)
  ["mf-edit", "/settings?section=member-fields", [".sc-card .sc-btn-ghost"]],
  ["mf-remove", "/settings?section=member-fields", [".sc-card .sc-btn-danger"]],
  ["et-edit", "/settings?section=event-types", [".sc-row .sc-btn-ghost"]],
  ["et-new", "/settings?section=event-types", ["button:has-text('Add event type')", "fill:input[placeholder='Rush Week']=Rush Week"], true],
  ["et-delete", "/settings?section=event-types", [".sc-row .sc-btn-danger"]],
  ["ef-add", "/settings?section=event-fields", ["button:has-text('+ New field')", "fill:input[placeholder='Beneficiary']=Bus company"], true],
  ["cat-edit", "/settings?section=money-categories", [".sc-row .sc-btn-ghost >> nth=1"]],
  ["cat-new", "/settings?section=money-categories", ["button:has-text('Add expense category')", "fill:input[placeholder='Rush']=Rush"], true],
  ["cat-delete", "/settings?section=money-categories", [".sc-row .sc-btn-danger"]],
  ["ob-dirty", "/settings?section=opening-balance", ["fill:input[aria-label='Opening balance']=250"]],
  ["danger", "/settings?section=identity", ["button:has-text('Delete chapter…')", "fill:#confirm-org-name=Oozma"]],
];
const ONLY = process.env.ONLY?.split(",");
(async () => {
  mkdirSync(OUT, { recursive: true });
  const b = await webkit.launch();
  for (const [name, path, steps, keep] of SCENES) {
    if (ONLY && !ONLY.includes(name)) continue;
    const ctx = await b.newContext({ ...devices["iPhone 14"], viewport: { width: 390, height: 844 } } as Parameters<typeof b.newContext>[0]);
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(2), url: BASE }, { name: "active_org_id", value: "1", url: BASE }]);
    await ctx.addInitScript(() => { try { localStorage.setItem("chaptos:theme:v1", "ivory"); localStorage.setItem("chaptos:first-load-splash:v1", "1"); } catch {} });
    const p: Page = await ctx.newPage();
    await p.route(u => u.pathname.startsWith("/api/"), r => (r.request().method() === "GET" || r.request().url().includes("/api/auth/terms") ? r.continue() : r.abort()));
    try {
      await p.goto(`${BASE}/org/ok-today${path}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal{display:none!important} *{scroll-behavior:auto!important;caret-color:transparent!important}" });
      await p.waitForSelector(".mtb", { timeout: 60000 });
      await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(2500);
      // The terms gate (throwaway DB): agree once, then the page is clickable.
      const agree = p.locator(".ui-modal .sg-submit");
      if (await agree.count()) { await agree.first().click(); await p.locator(".ui-modal").first().waitFor({ state: "detached", timeout: 20000 }).catch(() => {}); await p.waitForTimeout(1500); }
      await p.evaluate(() => window.scrollTo(0, 0));
      for (const s of steps) {
        if (s.startsWith("fill:")) { const body = s.slice(5), at = body.lastIndexOf("="), sel = body.slice(0, at), txt = body.slice(at + 1); await p.locator(sel!).first().fill(txt!, { timeout: 15000 }); await p.locator(sel!).first().blur(); }
        else await p.locator(s).first().click({ timeout: 15000 });
        await p.waitForTimeout(2200);
      }
      if (!keep) await p.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll("*").forEach(el => { if (el.scrollTop > 0) el.scrollTop = 0; }); });
      await p.waitForTimeout(400);
      await p.screenshot({ path: `${OUT}/${name}.png` });
      process.stdout.write(".");
    } catch (e) { console.log(`\n${name}: ${(e as Error).message.split("\n")[0]}`); }
    await ctx.close();
  }
  await b.close();
  console.log();
})();
