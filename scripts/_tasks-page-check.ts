// Drives the redesigned /tasks page (notes, ballots, rows, votes, finished) on the
// running :3000 server. Tasks and polls are answered from memory here, and every
// other write is refused, so nothing touches the shared dev/prod DB.
// OUT=… tsx --env-file=.env.local scripts/_tasks-page-check.ts
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Browser, type Page, type Route } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/tasks-page";
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const iso = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

type Row = Record<string, unknown> & { id: number };
type Server = { tasks: Row[]; polls: Row[]; delay: number; fail: boolean; pollsDown: boolean; log: string[]; refused: string[] };
let pass = 0, bad = 0;
const ok = (name: string, yes: unknown, extra: unknown = "") => { if (yes) pass++; else { bad++; console.log("  FAIL", name, extra); } };

(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const ms = await prisma.membership.findMany({ where: { organizationId: org.id, archivedAt: null }, select: { brotherId: true, isOrgAdmin: true, name: true }, take: 60 });
  await prisma.$disconnect();
  const me = process.env.AS ? ms.find(m => m.brotherId === Number(process.env.AS))! : ms.find(m => m.isOrgAdmin)!, others = ms.filter(m => m !== me);
  const them = (i: number) => others[i % others.length];
  let aid = 1;
  const to = (m: typeof me) => ({ id: aid++, brotherId: m.brotherId, roleId: null, role: null, brother: { id: m.brotherId, name: m.name ?? "Member", avatarUrl: null } });
  const task = (id: number, title: string, due: string | null, over: object = {}): Row => ({
    id, title, dueDate: due, dueTime: null, status: "open", notes: null, createdById: null, completedById: null, completedAt: null,
    createdAt: new Date(Date.now() - 6e8).toISOString(), assignments: [], everyone: null, doneCount: null, memberCount: null, ...over });
  const poll = (id: number, question: string, labels: string[], over: object = {}): Row => ({
    id, question, closeDate: iso(4), status: "open", createdById: null, closedById: null, closedAt: null, createdAt: new Date().toISOString(),
    options: labels.map((label, i) => ({ id: id * 10 + i, label, position: i, voteCount: null })), assignments: [], everyone: true, totalVotes: 7, assigneeCount: 12, myVoteOptionId: null, sealed: true, ...over });
  const busy = (): Server => ({ delay: 250, fail: false, pollsDown: false, log: [], refused: [],
    tasks: [
      task(1, "Send October minutes", iso(-2), { assignments: [to(me)] }),
      task(2, "Confirm the DJ for formal", iso(1), { assignments: [to(me), to(them(0))], dueTime: "17:00", notes: "Ask about the deposit." }),
      task(3, "Sign the risk waiver", iso(3), { everyone: "each", doneCount: 5, memberCount: 12 }),
      task(4, "Return the folding tables", null, { everyone: "any" }),
      task(5, "Order the banner", iso(-4), { assignments: [to(them(1))] }),
      task(6, "Book the van for Saturday", iso(0), { assignments: [to(them(2)), to(them(3))], notes: "x" }),
      task(7, "Draft the spring budget with every line item the finance committee asked about last week", iso(9), { assignments: [to(them(4))] }),
      ...[8, 9, 10, 11].map((id, i) => task(id, ["Update the bylaws", "Thank the alumni hosts", "Print name tags", "Lock the storage unit"][i], iso(-9 - i), { assignments: [to(me)], status: "done", completedById: i % 2 ? them(0).brotherId : me.brotherId, completedAt: new Date(Date.now() - 864e5 * (i + 1)).toISOString() })),
    ],
    polls: [poll(1, "Where should we hold spring formal?", ["The house", "Lakeside pavilion", "Downtown loft"]),
      poll(2, "Move meetings to 7 PM?", ["Yes", "No"], { myVoteOptionId: 20, sealed: false, options: [{ id: 20, label: "Yes", position: 0, voteCount: 5 }, { id: 21, label: "No", position: 1, voteCount: 2 }] }),
      poll(3, "Shirt colour", ["Navy", "Cream"], { status: "closed", closedAt: new Date().toISOString(), sealed: false, options: [{ id: 30, label: "Navy", position: 0, voteCount: 6 }, { id: 31, label: "Cream", position: 1, voteCount: 1 }] })],
  });

  // Everything else is read from the real server once and replayed, so a run of
  // page loads doesn't pile onto its small database pool.
  const kept = new Map<string, Promise<{ status: number; body: Buffer; type: string }>>();
  async function replay(r: Route) {
    const u = r.request().url();
    if (!kept.has(u)) kept.set(u, r.fetch({ timeout: 90000 }).then(async x => ({ status: x.status(), body: await x.body(), type: x.headers()["content-type"] ?? "application/json" })));
    try { const k = await kept.get(u)!; if (k.status >= 400) kept.delete(u); await r.fulfill({ status: k.status, body: k.body, contentType: k.type }); }
    catch { kept.delete(u); await r.abort().catch(() => {}); }
  }
  async function serve(p: Page, s: Server) {
    await p.route(/\/api\//, async r => {
      const q = r.request(), path = new URL(q.url()).pathname, m = q.method();
      const kind = /^\/api\/(tasks|polls)(?:\/(\d+))?(\/vote)?$/.exec(path);
      if (!kind) { if (m === "GET") return replay(r); s.refused.push(`${m} ${path}`); return r.fulfill({ status: 204, body: "" }); }
      const list = kind[1] === "tasks" ? s.tasks : s.polls;
      if (kind[1] === "polls" && s.pollsDown) return r.fulfill({ status: 500, json: {} });
      const row = list.find(x => x.id === Number(kind[2]));
      if (m === "GET") return r.fulfill({ json: kind[2] ? { id: Number(kind[2]), parts: row?.everyone === "each" ? [] : null, history: [] } : list });
      await sleep(s.delay);
      const b = q.postDataJSON() ?? {};
      s.log.push(`${m} ${path} ${JSON.stringify(b)}`);
      if (s.fail) return r.fulfill({ status: 500, json: { error: "no" } });
      if (m === "POST" && !row) {
        const n = task(100 + s.log.length, b.title, b.dueDate ?? null, { everyone: b.everyone ?? null, doneCount: b.everyone === "each" ? 0 : null, memberCount: b.everyone === "each" ? 12 : null, assignments: (b.assigneeBrotherIds ?? []).map((id: number) => to(ms.find(x => x.brotherId === id) ?? me)) });
        s.tasks.push(n); return r.fulfill({ json: n });
      }
      if (kind[3]) {
        const o = row!.options as { id: number; voteCount: number | null }[], was = row!.myVoteOptionId;
        o.forEach((x, i) => { x.voteCount = (x.voteCount ?? 2 + i) + (x.id === b.optionId ? 1 : 0) - (x.id === was ? 1 : 0); });
        Object.assign(row!, { myVoteOptionId: b.optionId, sealed: false, totalVotes: o.reduce((n, x) => n + x.voteCount!, 0) });
      } else if (b.status) Object.assign(row!, { status: b.status, completedAt: b.status === "done" ? new Date().toISOString() : null, completedById: b.status === "done" ? me.brotherId : null, ...(row!.everyone === "each" ? { doneCount: Number(row!.doneCount) + (b.status === "done" ? 1 : -1) } : {}) });
      return r.fulfill({ json: row });
    });
  }
  async function open(b: Browser, s: Server, o: { w?: number; h?: number; theme?: string; touch?: boolean; reduce?: boolean; init?: string } = {}) {
    const ctx = await b.newContext({ viewport: { width: o.w ?? 1440, height: o.h ?? 1000 }, hasTouch: o.touch, reducedMotion: o.reduce ? "reduce" : "no-preference" });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(me.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
    await ctx.addInitScript(([t]) => { try { localStorage.setItem("chaptos:theme:v1", t); } catch { /* */ } }, [o.theme ?? "ivory"]);
    if (o.init) await ctx.addInitScript(o.init);
    const p = await ctx.newPage(), errs: string[] = [];
    p.on("pageerror", e => !/SplashRun/.test(String(e.stack)) && errs.push(String(e.stack).split("\n").slice(0, 3).join(" ").slice(0, 400)));
    p.on("console", m => { if (m.type() === "error" && /hydrat|unique "key"|Maximum update|Cannot update/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
    await serve(p, s);
    await p.goto(`${BASE}/org/${SLUG}/tasks`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await p.addStyleTag({ content: "nextjs-portal,.ui-modal:has(.tg){display:none!important}" });
    const slow: string[] = [], open = new Set<string>();
    p.on("request", r => open.add(r.url())); p.on("requestfinished", r => open.delete(r.url()));
    p.on("requestfailed", r => slow.push(`failed ${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
    p.on("response", r => { if (r.status() >= 400) slow.push(`${r.status()} ${r.url().slice(0, 120)}`); });
    try { await p.waitForSelector("#tks-list, .tks-d1", { timeout: 60000 }); }
    catch (e) { await p.screenshot({ path: `${OUT}/stuck.png` }); console.log("  stuck at", p.url(), slow, [...open].slice(0, 12), (await p.locator("body").innerText()).slice(0, 200)); throw e; }
    await sleep(5500);   // the entrance, and the first-load splash
    return { p, errs, ctx };
  }
  const settled = (p: Page) => p.evaluate(() => ({ fx: document.querySelector(".tks-fx")?.childElementCount ?? 0, running: document.querySelector("#tks-list")!.getAnimations({ subtree: true }).filter(a => a.playState === "running").length }));
  const digest = async (p: Page) => (await p.locator(".tks-digest p").innerText()).replace(/\s+/g, " ");
  const saved = (s: Server, id: number) => s.tasks.find(t => t.id === id)!.status;

  const b = await chromium.launch({ channel: "chrome" });
  const only = process.env.ONLY;
  const part = async (name: string, fn: () => Promise<void>) => { if (only && !only.split(",").includes(name)) return; console.log("·", name); try { await fn(); } catch (e) { bad++; console.log("  THREW", String(e).slice(0, 400)); } };

  await part("shots", async () => {
    for (const [w, h, theme] of [[1440, 1300, "ivory"], [1440, 1300, "dusk"], [1024, 1300, "ivory"], [768, 1300, "ivory"], [390, 844, "ivory"], [360, 780, "dusk"]] as const) {
      const { p, errs, ctx } = await open(b, busy(), { w, h, theme, touch: w < 600 });
      const over = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>("#tks-list, #tks-list *")].filter(e => !e.closest(".tks-swipe") && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className).slice(0, 4));
      ok(`overflow ${w}`, !over.length, over); ok(`errors ${w}`, !errs.length, errs);
      await p.screenshot({ path: `${OUT}/${w}-${theme}.png` });
      await p.evaluate(() => document.querySelector("main")!.scrollTo(0, 9e4)); await sleep(300);
      await p.screenshot({ path: `${OUT}/${w}-${theme}-end.png` });
      await ctx.close();
    }
  });

  await part("tick", async () => {
    const s = busy(), { p, errs, ctx } = await open(b, s);
    console.log("  small print", await p.locator(".tks-ballot .tb-s").evaluate(e => { const c = getComputedStyle(e); return [c.fontWeight, c.fontFamily.slice(0, 30), c.fontSize, c.letterSpacing]; }));
    ok("digest", /^4 tasks are yours, 1 late, and one vote needs you\. Everyone else has 3, 1 late\./.test(await digest(p)), await digest(p));
    const w0 = await p.locator('[data-fk="t2"]').evaluate(e => (e as HTMLElement).offsetWidth);
    await p.locator('[data-fk="t1"] .nt-go').click();
    ok("gone at once", !await p.locator('#tks-list [data-fk="t1"]').count());
    await sleep(330); await p.screenshot({ path: `${OUT}/m-stamp.png` });
    await sleep(330); await p.screenshot({ path: `${OUT}/m-peel.png` });
    await sleep(1300);
    ok("saved", saved(s, 1) === "done"); ok("in finished", await p.locator('[data-fk="f1"]').count());
    ok("others kept width", w0 === await p.locator('[data-fk="t2"]').evaluate(e => (e as HTMLElement).offsetWidth));
    const st = await settled(p); ok("settled", st.fx === 0 && st.running === 0, st);
    await p.locator(".ui-toast button", { hasText: "Undo" }).click(); await sleep(1800);
    ok("undone", saved(s, 1) === "open" && await p.locator('#tks-list [data-fk="t1"]').count());
    // tick + undo faster than one round trip
    s.delay = 900; s.log.length = 0;
    await p.locator('[data-fk="t2"] .nt-go').click(); await sleep(150);
    await p.locator(".ui-toast button", { hasText: "Undo" }).click(); await sleep(3000);
    ok("fast undo wins", saved(s, 2) === "open" && await p.locator('#tks-list [data-fk="t2"]').count() === 1, s.log);
    // failure puts it back
    s.delay = 250; s.fail = true;
    await p.locator('[data-fk="t3"] .nt-go').click(); await sleep(1800);
    ok("failed tick is back", await p.locator('#tks-list [data-fk="t3"]').count() === 1 && await p.locator(".ui-toast-error").count() === 1);
    ok("no stale done toast", !await p.locator(".ui-toast-success").count());
    s.fail = false;
    // double-click
    s.log.length = 0; await p.locator('[data-fk="t5"] .tks-ck').dblclick(); await sleep(1500);
    ok("double-click ticks one", s.log.length === 1, s.log);
    // keyboard
    await p.locator('[data-fk="t6"] .tks-ck').focus(); await p.keyboard.press("Enter"); await sleep(1500);
    ok("focus moves on", await p.evaluate(() => (document.activeElement?.closest("li") as HTMLElement | null)?.dataset.fk) === "t7");
    // the spotlight: a tap on the paper, then its big button
    await p.locator('[data-fk="t1"] .nt-when').click(); await p.waitForSelector(".tks-spot.on"); await sleep(600);
    await p.screenshot({ path: `${OUT}/spot.png` });
    await p.locator(".tks-spot .bigtick").click(); await sleep(400); await p.screenshot({ path: `${OUT}/spot-stamp.png` }); await sleep(1800);
    ok("spotlight ticks", saved(s, 1) === "done" && !await p.locator(".tks-spot").count());
    ok("errors", !errs.length, errs); ok("nothing else written", !s.refused.filter(x => !/presence|seen|track/.test(x)).length, s.refused);
    await ctx.close();
  });

  await part("votes", async () => {
    const s = busy(); s.tasks.filter(t => [1, 2, 3, 4].includes(t.id)).forEach(t => { t.status = "done"; });
    const { p, errs, ctx } = await open(b, s);
    ok("vote-only digest", /^One vote is waiting on you\. No tasks besides that\./.test(await digest(p)), await digest(p));
    await p.screenshot({ path: `${OUT}/just-a-vote.png` });
    s.delay = 700;
    await p.locator(".tks-ballot .tb-o button").nth(1).dblclick(); await sleep(300); await p.screenshot({ path: `${OUT}/m-voted.png` });
    ok("ballot gone, card in", !await p.locator("#tks-list .tks-ballot").count() && await p.locator("#ptk-poll-1").count());
    ok("no made-up bars", !await p.locator("#ptk-poll-1 .pct").count());
    await sleep(1800);
    ok("one vote sent", s.log.length === 1, s.log); ok("bars in", await p.locator("#ptk-poll-1 .pct").count() === 3);
    ok("clear digest", /^Nothing needs you right now\./.test(await digest(p)), await digest(p));
    await p.locator("#ptk-poll-1 .tks-vote-o button").nth(0).click(); await sleep(1500);
    ok("vote changed", s.polls[0].myVoteOptionId === 10);
    await p.screenshot({ path: `${OUT}/all-done.png` });
    ok("errors", !errs.length, errs); await ctx.close();
    const s2 = busy(); s2.fail = true; const o = await open(b, s2);
    await o.p.locator(".tks-ballot .tb-o button").nth(0).click(); await sleep(1800);
    ok("failed vote returns the ballot", await o.p.locator("#tks-list .tks-ballot").count() === 1 && await o.p.locator(".ui-toast-error").count() === 1);
    await o.ctx.close();
    const s3 = busy(); s3.pollsDown = true; s3.tasks.filter(t => [1, 2, 3, 4].includes(t.id)).forEach(t => { t.status = "done"; });
    const q = await open(b, s3);
    ok("polls down: no false all-clear", /^No tasks are waiting on you\./.test(await digest(q.p)), await digest(q.p)); await q.ctx.close();
  });

  await part("rough", async () => {
    const s = busy(); for (let i = 0; i < 6; i++) s.tasks.push(task(40 + i, `Errand ${i + 1}`, iso(5 + i), { assignments: [to(me)] }));
    const { p, errs, ctx } = await open(b, s);
    await p.locator(".tks-lk", { hasText: "Show all 10" }).click(); await sleep(700); await p.screenshot({ path: `${OUT}/ten.png` });
    const cdp = await ctx.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await p.evaluate(async () => { for (let i = 0; i < 8; i++) { document.querySelector<HTMLElement>("#tks-list .nt .nt-go")?.click(); await new Promise(r => setTimeout(r, 40)); } });
    await sleep(6000);
    ok("eight fast ticks all saved", s.tasks.filter(t => (t.id < 5 || t.id >= 40) && t.status === "done").length === 8, s.log.length);
    const st = await settled(p); ok("clean after hammering", st.fx === 0 && st.running === 0, st); ok("one toast", await p.locator(".ui-toast").count() <= 1);
    ok("errors", !errs.length, errs); await ctx.close();
    for (const [name, o] of [["reduced motion", { reduce: true }], ["no animate", { init: "Element.prototype.animate = undefined" }], ["animate throws", { init: "Element.prototype.animate = () => { throw new Error('no') }" }]] as const) {
      const z = busy(), v = await open(b, z, o); await v.p.locator('[data-fk="t1"] .nt-go').click(); await v.p.locator(".tks-ballot .tb-o button").first().click(); await sleep(1500);
      ok(name, saved(z, 1) === "done" && z.polls[0].myVoteOptionId === 10 && !await v.p.locator('#tks-list [data-fk="t1"]').count() && !v.errs.length, v.errs); await v.ctx.close();
    }
  });

  await part("swipe", async () => {
    const s = busy(), { p, errs, ctx } = await open(b, s, { w: 390, h: 844, touch: true });
    const cdp = await ctx.newCDPSession(p);
    const swipe = async (fk: string, dist: number, step: number, end: "touchEnd" | "touchCancel" = "touchEnd", mid?: string) => {
      await p.locator(`[data-fk="${fk}"]`).scrollIntoViewIfNeeded(); await sleep(400);
      const r = (await p.locator(`[data-fk="${fk}"]`).boundingBox())!, x = r.x + r.width - 90, y = r.y + r.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let d = 10; d <= dist; d += step) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - d, y }] }); await sleep(16); }
      if (mid) { await sleep(80); await p.screenshot({ path: `${OUT}/${mid}.png` }); }
      await cdp.send("Input.dispatchTouchEvent", { type: end, touchPoints: [] }); await sleep(1500);
    };
    await swipe("t1", 60, 4); ok("short drag resets", saved(s, 1) === "open" && await p.locator('[data-fk="t1"]').evaluate(e => (e as HTMLElement).style.transform) === "" && !await p.locator(".tks-spot").count());
    await swipe("t1", 150, 8, "touchCancel"); ok("cancelled resets", saved(s, 1) === "open");
    await swipe("t1", 150, 8, "touchEnd", "m-swipe"); ok("past the line", saved(s, 1) === "done"); await p.screenshot({ path: `${OUT}/m-toast.png` });
    await swipe("t5", 90, 26); ok("flick", saved(s, 5) === "done");
    ok("errors", !errs.length, errs); await ctx.close();
  });

  await part("add", async () => {
    const s = busy(), { p, errs, ctx } = await open(b, s);
    await p.locator(".tks-head-btns .tks-btn").first().click(); await p.waitForSelector(".tsh"); await sleep(700);
    await p.fill("#tsh-title", "Book the room for chapter"); await p.locator('.tsh .mode[data-m="all"]').click(); await sleep(500);
    await p.screenshot({ path: `${OUT}/sheet.png` });
    await p.locator(".tsh button[type=submit]").click();
    for (const at of [450, 250, 250, 250, 500]) { await sleep(at); await p.screenshot({ path: `${OUT}/f-${at}-${Date.now() % 1e5}.png` }); }
    await sleep(3600);
    const li = p.locator("#tks-list .nt", { hasText: "Book the room for chapter" });
    ok("landed and visible", await li.count() === 1 && await li.evaluate(e => getComputedStyle(e).visibility) === "visible" && !await p.locator(".tsh-tape").count());
    const st = await settled(p); ok("settled", st.fx === 0 && st.running === 0, st);
    ok("errors", !errs.length, errs); await ctx.close();
  });

  // AS=<brotherId of a plain member>: no managing, only their own ticks.
  if (process.env.AS) await part("member", async () => {
    const { p, errs, ctx } = await open(b, busy());
    ok("no head buttons", !await p.locator(".tks-head-btns").count()); ok("own ticks only", await p.locator(".nt .nt-go").count() === 4 && !await p.locator(".rw .tks-ck").count());
    ok("reopen own only", await p.locator(".fin .tks-lk").count() === 3); ok("ballot", await p.locator("#tks-list .tks-ballot").count() === 1);
    await p.screenshot({ path: `${OUT}/member.png` }); ok("errors", !errs.length, errs); await ctx.close();
  });

  await part("dayone", async () => {
    const s = busy(); s.tasks = []; s.polls = [];
    for (const w of [1440, 390]) { const { p, errs, ctx } = await open(b, s, { w, h: 900 }); await p.screenshot({ path: `${OUT}/day-one-${w}.png` }); ok("errors", !errs.length, errs); await ctx.close(); }
  });

  await b.close();
  console.log(`${pass} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
