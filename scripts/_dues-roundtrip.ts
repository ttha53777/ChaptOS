// Phase 4 round trip against the ISOLATED server (:3100, throwaway Postgres).
// tsx --env-file=.env.local scripts/_dues-roundtrip.ts
import { chromium, type Page, type BrowserContext } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = "http://localhost:3100", SLUG = "ok-test", ORG = 1;
const OUT = process.env.OUT!;
const DEV = 2, LEO = 5, MAYA = 4, THALHA = 1;
let step = 0;
const fails: string[] = [];
function check(ok: boolean, what: string) { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) fails.push(what); }

async function ctxAs(b: Awaited<ReturnType<typeof chromium.launch>>, id: number, width = 1440) {
  const ctx = await b.newContext({ viewport: { width, height: 1000 } });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(id), url: BASE },
    { name: "active_org_id", value: String(ORG), url: BASE },
  ]);
  return ctx;
}
const api = async <T>(ctx: BrowserContext, path: string): Promise<T> => {
  const r = await ctx.request.get(`${BASE}${path}`);
  if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`);
  return r.json() as Promise<T>;
};
type Board = { charges: { id: number; name: string; total: number; outstanding: number; people: number; dueDate: string | null }[]; members: { brotherId: number; owes: number; standing: string }[] };
const owes = (b: Board, id: number) => b.members.find(m => m.brotherId === id)?.owes ?? NaN;
async function shot(p: Page, name: string) { await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${String(++step).padStart(2, "0")}-${name}.png` }); }
async function open(p: Page) {
  await p.goto(`${BASE}/${SLUG}/treasury?tab=Dues`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important} *{scroll-behavior:auto!important}" }).catch(() => {});
  await p.waitForSelector(".du-hero, .du-d1, .du-empty", { timeout: 180000 });
}
/** Wait for a toast containing `want`; returns the text either way (so a FAIL shows what was there). */
async function toast(p: Page, want: string) {
  try { await p.locator(".du-toast", { hasText: want }).waitFor({ timeout: 20000 }); } catch {}
  return (await p.locator(".du-toast").innerText().catch(() => "(no toast)")).replace(/\s+/g, " ");
}

(async () => {
  const b = await chromium.launch();
  const errors: string[] = [];
  const ctx = await ctxAs(b, DEV);
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(String(e).slice(0, 300)));
  p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|favicon|realtime|websocket/i.test(m.text())) errors.push(m.text().slice(0, 200)); });

  await open(p);
  check(await p.locator(".du-d1").isVisible(), "day one shows before anything is billed");
  await shot(p, "dayone");

  // ── 1. By role, with a stacked officer ──
  await p.locator(".du-way", { hasText: "By role" }).click();
  await p.waitForSelector(".du-sheet");
  await p.locator(".du-rate", { hasText: "Treasurer" }).locator(".du-cb").click();
  await p.locator(".du-rate", { hasText: "Treasurer" }).locator("input").fill("60");
  await p.locator(".du-rate", { hasText: "Social chair" }).locator(".du-cb").click();
  await p.locator(".du-rate", { hasText: "Social chair" }).locator("input").fill("40");
  await p.locator(".du-rate", { hasText: "Members with no role" }).locator("input").fill("140");
  await p.getByLabel("Charge name").fill("Fall dues");
  const rc = (await p.locator(".du-rcpt").innerText()).replace(/\s+/g, " ");
  check(rc.includes("$1,400"), `receipt totals $1,400 (got: ${rc.slice(0, 200)})`);
  check(rc.includes("1 person holds 2+ rows"), "receipt flags the stacked officer");
  await shot(p, "sheet-role");
  await p.locator(".du-go .du-btn").click();
  check((await toast(p, "Fall dues handed out · 11 people · $1,400")).includes("Fall dues handed out · 11 people · $1,400"), "issue toast names people and total");
  await p.waitForSelector(".du-hero");
  let board = await api<Board>(ctx, "/api/dues?semester=FA26");
  check(board.charges[0]?.total === 1400, "server wrote $1,400");
  check(owes(board, DEV) === 100 && owes(board, 3) === 40 && owes(board, LEO) === 140 && owes(board, THALHA) === 0, "Dev pays both rows ($100), Jordan $40, Leo $140, the President nothing");
  await shot(p, "after-role");

  // ── 2. Everyone, $20 ──
  await p.getByRole("button", { name: /Hand out dues/ }).first().click();
  await p.waitForSelector(".du-sheet");
  await p.getByLabel("Charge name").fill("Composite photo");
  await p.locator(".du-sugg .du-sg", { hasText: "$25" }).waitFor();
  await p.getByLabel("Amount each").fill("20");
  await p.locator(".du-go .du-btn").click();
  check((await toast(p, "12 people · $240")).includes("12 people · $240"), "everyone charge: 12 × $20");

  // ── 3. Duplicate: Leo already has Fall dues; Thalha doesn't ──
  await p.getByRole("button", { name: /Hand out dues/ }).first().click();
  await p.locator(".du-mode", { hasText: "Pick people" }).click();
  await p.locator(".du-pk", { hasText: "Leo Park" }).click();
  await p.locator(".du-pk", { hasText: "Thalha Thabish" }).click();
  await p.getByLabel("Charge name").fill("fall  DUES");
  await p.getByLabel("Amount each").fill("140");
  const warn = (await p.locator(".du-side .du-warn").innerText()).replace(/\s+/g, " ");
  check(warn.includes("1 person already has “Fall dues”"), `duplicate warning (got: ${warn})`);
  check((await p.locator(".du-go .du-btn").innerText()).includes("Bill 1 person · $140"), "skip leaves only Thalha");
  await shot(p, "sheet-dup");
  await p.locator(".du-go .du-btn").click();
  const t3 = await toast(p, "1 skipped");
  check(t3.includes("1 person") && t3.includes("1 skipped"), `dup toast says 1 skipped (got: ${t3})`);
  // Undo it from the toast
  await p.locator(".du-toast button", { hasText: "Undo" }).click();
  check((await toast(p, "Charge taken back. Nobody was billed.")).includes("Charge taken back. Nobody was billed."), "undo takes the charge back");
  board = await api<Board>(ctx, "/api/dues?semester=FA26");
  check(owes(board, THALHA) === 20 && board.charges.length === 2, "after undo Thalha owes only the photo");

  // ── 4. Record a payment from Leo's drawer ──
  await p.locator(".du-tag", { hasText: "Leo Park" }).click();
  await p.waitForSelector(".du-acts");
  await p.locator(".du-acts button", { hasText: "Record payment" }).click();
  const amt = p.locator(".du-inline input[aria-label='Amount']");
  check(await amt.inputValue() === "160", "payment prefilled with what Leo owes ($160)");
  await amt.fill("500");
  check(await p.locator(".du-bad").isVisible(), "over-paying is blocked in the form");
  await amt.fill("100");
  await p.locator(".du-inline .du-sg", { hasText: "Zelle" }).click();
  await shot(p, "drawer-pay");
  await p.locator(".du-inline button[type=submit]").click();
  check((await toast(p, "$100 from Leo posted to the books")).includes("$100 from Leo posted to the books"), "payment toast");
  const txs = await api<{ category: string; amount: number; brotherId: number | null; paymentMethod: string | null }[]>(ctx, "/api/transactions");
  check(txs.some(t => t.category === "Dues" && t.amount === 100 && t.brotherId === LEO && t.paymentMethod === "zelle"), "a $100 Dues income row for Leo landed in the books (zelle)");
  board = await api<Board>(ctx, "/api/dues?semester=FA26");
  check(owes(board, LEO) === 60, "Leo now owes $60");
  await p.waitForFunction(() => document.querySelector(".du-acct .du-row1 b")?.textContent === "$60", null, { timeout: 15000 }).then(() => check(true, "drawer re-read: $60"), () => check(false, "drawer re-read: $60"));

  // ── 5. Waive, then undo ──
  await p.locator(".du-acts button", { hasText: "Waive some" }).click();
  await amt.fill("20");
  await p.getByLabel("Reason").fill("hardship");
  await p.locator(".du-inline button[type=submit]").click();
  check((await toast(p, "$20 waived for Leo")).includes("$20 waived for Leo"), "waive toast");
  board = await api<Board>(ctx, "/api/dues?semester=FA26");
  check(owes(board, LEO) === 40, "waive lowered Leo to $40");
  await shot(p, "drawer-waived");
  await p.locator(".du-toast button", { hasText: "Undo" }).click();
  check((await toast(p, "Waiver undone")).includes("Waiver undone"), "waiver undo toast");
  board = await api<Board>(ctx, "/api/dues?semester=FA26");
  check(owes(board, LEO) === 60, "undo put Leo back to $60");

  // ── 6. Take Maya off the photo (from her drawer) ──
  await p.locator(".du-scrim").first().click({ position: { x: 20, y: 300 } });
  await p.locator(".du-tag", { hasText: "Maya Rivera" }).click();
  await p.waitForSelector(".du-off-b");
  await p.locator(".du-bk", { hasText: "Composite photo" }).locator(".du-off-b").click();
  await p.locator(".du-off-q button", { hasText: "Take off" }).click();
  check((await toast(p, "Maya taken off Composite photo")).includes("Maya taken off Composite photo"), "take-off toast");
  board = await api<Board>(ctx, "/api/dues?semester=FA26");
  check(owes(board, MAYA) === 140, "Maya owes only Fall dues");
  await p.locator(".du-x").click();

  // ── 7. Edit a charge's due date into the past → overdue ──
  await p.locator(".du-stub-w", { hasText: "Composite photo" }).hover();
  await p.locator(".du-stub-w", { hasText: "Composite photo" }).locator(".du-stub-more").click();
  await p.waitForSelector(".du-sheet-sm");
  await p.getByLabel("Due date").fill("2026-10-01");
  await shot(p, "edit-sheet");
  await p.getByRole("button", { name: "Save changes" }).click();
  check((await toast(p, "Composite photo updated")).includes("Composite photo updated"), "edit toast");
  board = await api<Board>(ctx, "/api/dues?semester=FA26");
  check(board.charges.find(c => c.name === "Composite photo")?.dueDate === "2026-10-01", "due date saved");
  check(board.members.some(m => m.standing === "overdue"), "someone is overdue now");

  // ── 8. Take back Fall dues after Leo paid toward it → 409 copy shown ──
  await p.locator(".du-stub-w", { hasText: "Fall dues" }).hover();
  await p.locator(".du-stub-w", { hasText: "Fall dues" }).locator(".du-stub-more").click();
  await p.getByRole("button", { name: /Take back this charge/ }).click();
  await p.getByRole("button", { name: "Take it back" }).click();
  const err = await p.locator(".du-sheet-sm .du-err").innerText({ timeout: 15000 }).catch(() => "");
  check(/paid/i.test(err), `take-back refused with the server's copy (got: ${err})`);
  await shot(p, "takeback-409");
  await p.keyboard.press("Escape");

  // ── 8b. Entry points: Bill <role>, Bill <name>, + everyone overdue, split ──
  await p.getByRole("button", { name: "Role", exact: true }).click();
  await p.locator(".du-lane-bill", { hasText: "Bill Social chair" }).click();
  await p.waitForSelector(".du-sheet");
  check(await p.locator(".du-rate", { hasText: "Social chair" }).locator(".du-cb").getAttribute("aria-checked") === "true"
    && await p.locator(".du-rate", { hasText: "Members with no role" }).locator(".du-cb").getAttribute("aria-checked") === "false", "Bill Social chair opens with only that row checked");
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Standing", exact: true }).click();
  await p.locator(".du-tag", { hasText: "Leo Park" }).click();
  await p.locator(".du-acts button", { hasText: "Bill Leo" }).click();
  await p.waitForSelector(".du-sheet");
  check((await p.locator(".du-picked").innerText()).startsWith("1"), "Bill Leo opens the sheet with Leo picked");
  await p.locator(".du-link", { hasText: "+ everyone overdue" }).click();
  const overdueN = (await api<Board>(ctx, "/api/dues?semester=FA26")).members.filter(m => m.standing === "overdue").length;
  const pickedN = Number((await p.locator(".du-picked b").innerText()));
  check(pickedN === overdueN + (await api<Board>(ctx, "/api/dues?semester=FA26")).members.filter(m => m.brotherId === LEO && m.standing !== "overdue").length, `+ everyone overdue adds them (${pickedN} picked, ${overdueN} overdue)`);
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: /Hand out dues/ }).first().click();
  await p.getByLabel("Charge name").fill("Retreat");
  await p.getByRole("button", { name: "Split a total" }).click();
  await p.getByLabel("Total to split").fill("100");
  const note = await p.locator(".du-split-note").innerText();
  check(note.includes("$8.33") && note.includes("a cent more"), `split preview is exact (got: ${note})`);
  await p.locator(".du-go .du-btn").click();
  check((await toast(p, "Retreat handed out")).includes("12 people · $100"), "split writes exactly $100");
  await shot(p, "after-split");

  // ── 9. Reconciliation: no drift ──
  const rec = await api<unknown>(ctx, "/api/dues/reconciliation");
  console.log("reconciliation:", JSON.stringify(rec).slice(0, 400));
  await open(p);
  await shot(p, "officer-final");

  // ── 10. A plain member sees no controls ──
  const mctx = await ctxAs(b, LEO);
  const m = await mctx.newPage();
  m.on("pageerror", e => errors.push("member: " + String(e).slice(0, 300)));
  await open(m);
  check(await m.locator(".du-you").isVisible(), "member gets Your tab");
  check(await m.locator(".du-cta, .du-stub-more, .du-foot .du-link:has-text('New charge')").count() === 0, "member sees no CTAs or stub menus");
  await shot(m, "member");
  await m.locator(".du-you .du-btn").click();
  await m.waitForSelector(".du-book");
  check(await m.locator(".du-acts, .du-off-b").count() === 0, "member drawer has no actions");
  await shot(m, "member-drawer");

  // ── 11. The sheet on a phone ──
  const pctx = await ctxAs(b, DEV, 390);
  const ph = await pctx.newPage();
  await open(ph);
  await ph.getByRole("button", { name: /Hand out dues/ }).first().click();
  await ph.locator(".du-mode", { hasText: "By role" }).click();
  await shot(ph, "phone-sheet");
  const over = await ph.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(over <= 0, `no horizontal overflow at 390 (${over}px)`);
  check(await ph.locator(".du-mob-sum").isVisible(), "phone shows the sticky summary");

  await b.close();
  console.log(errors.length ? `PAGE ERRORS:\n${errors.join("\n")}` : "no page errors");
  console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASSED");
})().catch(e => { console.error(e); process.exit(1); });
