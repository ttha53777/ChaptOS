// Read-only check for Ask Chapt event rows (date stub + turnout strip in
// AnswerBlock.tsx): feeds synthetic answers through a stubbed /api/ai/chat
// stream into the real widget and screenshots them. No LLM call, no writes.
// tsx --env-file=.env.local scripts/_evrow-shot.ts   (W=390 for phone, THEME=dusk)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
import type { AnswerRow } from "../lib/api-types";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/evrow";
const THEME = process.env.THEME ?? "ivory";
const W = Number(process.env.W ?? 1280);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
const frame = (e: string, d: unknown) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;

const ev = (id: number, title: string, date: string, turnout: AnswerRow["event"] extends infer E ? E extends { turnout: infer T } ? T : never : never, x: Partial<AnswerRow> = {}): AnswerRow =>
  ({ kind: "event", title, ref: { type: "event", id }, event: { date, turnout }, ask: `Who missed ${title}?`, ...x });

const future = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
const ANSWERS: Record<string, { verdict: string; rows: AnswerRow[] }> = {
  // The user's real question, as it should look now: the tie only.
  tie: {
    verdict: "Lowest logged meeting attendance is *8 (tie)* at Chapter Meeting on 2026-10-05 and 2026-10-12.",
    rows: [
      ev(1, "Chapter meeting", "2026-10-05", { attended: 8, absent: 1, excused: 0 }, { subtitle: "8 attended · 1 absent · 0 excused", value: "8" }),
      ev(2, "CHAPTER MEETING", "2026-10-12", { attended: 8, absent: 1, excused: 0 }, { subtitle: "8 attended · 1 absent · 0 excused", value: "8" }),
    ],
  },
  // Every state at once, the stress case.
  all: {
    verdict: "Turnout held at *89%* or better across the term.",
    rows: [
      ev(3, "Chapter Meeting", "2026-09-28", { attended: 9, absent: 0, excused: 0 }, { value: "9" }),
      ev(4, "Chapter Meeting", "2026-10-19", { attended: 6, absent: 1, excused: 2 }, { subtitle: "6 attended · 1 absent · 2 excused", value: "6" }),
      ev(5, "Spring Formal Info Night with a long enough title to wrap", "2026-10-22", { attended: 38, absent: 9, excused: 4 }, { value: "38" }),
      ev(6, "CHAPTER MEETING 11/10", "2026-11-10", { attended: 0, absent: 0, excused: 0 }, { subtitle: "No attendance logged yet" }),
      ev(7, "Philanthropy 5K", "2026-11-14", null, { subtitle: "Lakeshore path · mandatory" }),
      ev(8, "Chapter Meeting", future, null),
    ],
  },
};

(async () => {
  mkdirSync(OUT, { recursive: true });
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: W < 600 ? 844 : 1000 }, deviceScaleFactor: 2, hasTouch: W < 600, isMobile: W < 600 });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(admin.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  await ctx.addInitScript(theme => { try { localStorage.setItem("chaptos:theme:v1", theme); } catch {} }, THEME);
  const p = await ctx.newPage();
  p.on("pageerror", e => console.log("PAGEERROR", String(e).slice(0, 400)));
  await p.route("**/api/auth/me", async r => {
    const res = await r.fetch();
    const j = await res.json() as { terms?: { version: string; acceptedVersion: string | null } };
    if (j.terms) j.terms.acceptedVersion = j.terms.version;
    return r.fulfill({ response: res, json: j });
  });
  await p.route("**/api/ai/chat", r => {
    if (r.request().method() === "GET") return r.fulfill({ json: { enabled: true } });
    const body = JSON.parse(r.request().postData() ?? "{}") as { messages?: Array<{ content: string }> };
    const q = (body.messages?.at(-1)?.content ?? "").toLowerCase();
    const a = ANSWERS[Object.keys(ANSWERS).find(k => q.startsWith(k)) ?? "tie"];
    return r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" },
      body: frame("open", {}) + frame("answer", { ...a, follows: [{ label: "Who missed them?", ask: "Who missed them?" }], sources: ["Attendance"] }) + frame("done", {}) });
  });
  // Peek cards: logged (2), large (5), nothing logged (6), as eventPeek shapes them.
  const absentNames = ["Arijit Das", "Noah Kim", "Bryan Lee", "Elvin De La Cruz", "Jacob Hwang", "Rinchen Sherpalama", "Issac Chong", "Nathaniel Baccaray", "Thalha Thabish"];
  const peekCard = (id: number) => {
    const row = Object.values(ANSWERS).flatMap(a => a.rows).find(r => r.ref?.id === id)!;
    const t = row.event!.turnout ?? { attended: 0, absent: 0, excused: 0 };
    const logged = t.attended + t.absent + t.excused > 0;
    return {
      type: "event", id, title: row.title.replace(/ 11\/10$/, ""), subtitle: row.event!.date, date: row.event!.date, turnout: t,
      badge: { label: "Mandatory", tone: "warn" },
      facts: [{ k: "Time", v: "7:00 PM", mono: true }, { k: "Location", v: "Chapter room" }, { k: "Category", v: "chapter" }, { k: "Attendance required", v: "Yes", tone: "warn" }],
      sections: [
        { label: "Attendance", rows: logged ? [{ title: "Present", value: String(t.attended), tone: "good" }, { title: "Absent", value: String(t.absent), tone: "risk" }, { title: "Excused", value: String(t.excused), tone: "muted" }] : [], empty: "No attendance logged for this event yet." },
        ...(t.absent ? [{ label: "Missed it", rows: absentNames.slice(0, Math.min(8, t.absent)).map(title => ({ title })) }] : []),
      ],
    };
  };
  if (process.env.LOADING) {
    // The loading moment: no row date to seed from, and the card never lands.
    for (const a of Object.values(ANSWERS)) for (const r of a.rows) delete r.event;
    await p.route("**/api/ai/peek**", () => new Promise(() => {}));
  } else await p.route("**/api/ai/peek**", r => r.fulfill({ json: peekCard(Number(new URL(r.request().url()).searchParams.get("id"))) }));
  await p.goto(`${BASE}/org/${SLUG}`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.waitForSelector(".chat-launcher", { timeout: 90000 });
  await p.waitForTimeout(1500);
  await p.click(".chat-launcher");
  await p.waitForSelector(".cs-spot");
  let n = 0;
  for (const k of Object.keys(ANSWERS)) {
    await p.fill(".cs-dock textarea", `${k}: question`);
    await p.keyboard.press("Enter");
    n++;
    await p.waitForFunction(c => document.querySelectorAll(".reslist").length >= c, n, { timeout: 20000 }).catch(() => console.log("MISSING", k));
    await p.waitForTimeout(1200);
    const list = p.locator(".reslist").last();
    await list.scrollIntoViewIfNeeded();
    console.log(k, "stubs:", await list.locator(".ev-stub").count(), "strips:", await list.locator(".ev-turn").count(), "overflow:", await list.evaluate(el => el.scrollWidth - el.clientWidth));
    const box = p.locator(".msg, .answer").last();
    await (await box.count() ? box : list).screenshot({ path: `${OUT}/${k}-${THEME}-${W}.png` });
  }
  // Tap into rows: the peek sheet should lead with the stub and draw seats.
  for (const [i, name] of [[1, "logged"], [2, "large"], [3, "unlogged"]] as const) {
    await p.locator(".reslist").last().locator(".res").nth(i).click();
    if (process.env.LOADING) await p.waitForSelector(".cs-peek", { timeout: 15000 });
    else await p.waitForSelector(".cs-peek .peek-facts", { timeout: 15000 }).catch(() => console.log("NO PEEK", name));
    await p.waitForTimeout(700);
    console.log("peek", name, "stub:", await p.locator(".cs-peek .ev-stub").count(), "seats:", await p.locator(".cs-peek .peek-seats").count(), "flag glyph:", await p.locator(".cs-peek .peek-id .glyph").count());
    await p.locator(".cs-peek").screenshot({ path: `${OUT}/peek-${process.env.LOADING ? "loading-" : ""}${name}-${THEME}-${W}.png` });
    await p.click(".peek-back");
    await p.waitForTimeout(500);
  }
  await b.close();
})();
