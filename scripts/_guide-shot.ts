// Read-only check for Ask Chapt how-to answers: a playbook's Steps card with its
// Guide link, and a plain-text reply with one. Real playbook shapes
// (lib/ai-howto stepsFromPlaybook) go through a stubbed /api/ai/chat stream
// into the real widget. No LLM call, no writes.
// tsx --env-file=.env.local scripts/_guide-shot.ts   (W=390 for phone, THEME=dusk)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
import { stepsFromPlaybook } from "../lib/ai-howto";
import { guideForSlug } from "../lib/ai-help";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/guide";
const THEME = process.env.THEME ?? "ivory";
const W = Number(process.env.W ?? 1280);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
const frame = (e: string, d: unknown) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;

const officer = { actorId: 1, permissions: 0, isOrgAdmin: true, isPlatformAdmin: false };
const member = { ...officer, isOrgAdmin: false };

type Case = { verdict?: string; text?: string; playbook?: string; asMember?: boolean; guide: string };
const CASES: Record<string, Case> = {
  role: { verdict: "Use *Settings → Roles* to give someone the Treasurer role.", playbook: "give_role", guide: "roles-and-permissions" },
  dues: { verdict: "Hand out dues from *Treasury → Dues*.", playbook: "hand_out_dues", asMember: true, guide: "dues" },
  metric: { verdict: "Add it under *Settings → Custom metrics*.", playbook: "custom_metric", guide: "member-fields" },
  text: { text: "Everyone sees the **Dues** tab. Recording, waiving or handing out dues needs the Treasury permission.", guide: "dues" },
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
  let sentPage: unknown = "(none)";
  await p.route("**/api/ai/chat", r => {
    if (r.request().method() === "GET") return r.fulfill({ json: { enabled: true } });
    const body = JSON.parse(r.request().postData() ?? "{}") as { messages?: Array<{ content: string }>; page?: unknown };
    sentPage = body.page;
    const q = (body.messages?.at(-1)?.content ?? "").toLowerCase();
    const c = CASES[Object.keys(CASES).find(k => q.startsWith(k)) ?? "role"];
    const step = frame("step", { id: "help", verb: "Checking the help centre", source: "Help centre" }) + frame("step_done", { id: "help", finding: "an article" });
    let reply: string;
    if (c.playbook) {
      const built = stepsFromPlaybook(c.playbook, c.playbook === "custom_metric" ? { Name: "Study hours" } : undefined, c.asMember ? member : officer)!;
      reply = frame("answer", { verdict: c.verdict, rows: [], shape: built.shape, follows: [], sources: ["Help centre"] });
    } else {
      reply = frame("text", { delta: c.text });
    }
    return r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" },
      body: frame("open", {}) + step + reply + frame("guide", guideForSlug(c.guide)) + frame("done", {}) });
  });

  await p.goto(`${BASE}/org/${SLUG}/treasury`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.waitForSelector(".chat-launcher", { timeout: 90000 });
  await p.waitForTimeout(1500);
  await p.click(".chat-launcher");
  await p.waitForSelector(".cs-spot, .cs-sheet, .chat-root textarea", { timeout: 20000 });
  let n = 0;
  for (const k of Object.keys(CASES)) {
    await p.locator(".chat-root textarea").first().fill(`${k}: question`);
    await p.keyboard.press("Enter");
    n++;
    await p.waitForFunction(c => document.querySelectorAll(".chat-root .cs-guide").length >= c, n, { timeout: 20000 }).catch(() => console.log("NO GUIDE", k));
    await p.waitForTimeout(1200);
    const guide = p.locator(".chat-root .cs-guide").last();
    const info = await guide.evaluate(el => {
      const a = el as HTMLAnchorElement;
      const r = a.getBoundingClientRect();
      const host = a.closest(".msg, .answer, .ai") as HTMLElement | null;
      return { href: a.getAttribute("href"), target: a.target, text: a.innerText.replace(/\s+/g, " "), w: Math.round(r.width), overflow: host ? host.scrollWidth - host.clientWidth : null };
    });
    const stepsCard = await p.locator(".chat-root .sp").count();
    if (k === "text") console.log("align", JSON.stringify(await p.evaluate(() => {
      const g = [...document.querySelectorAll(".chat-root .cs-guide")].pop() as HTMLElement;
      const note = g.previousElementSibling as HTMLElement | null;
      const cs = note ? getComputedStyle(note) : null;
      const range = document.createRange(); const first = note?.querySelector("p, li") ?? note; if (first) range.selectNodeContents(first);
      return { prev: note?.className, noteLeft: note?.getBoundingClientRect().left, textLeft: first ? range.getBoundingClientRect().left : null, guideLeft: g.getBoundingClientRect().left, pad: cs?.paddingLeft, border: cs?.borderLeftWidth, margin: cs?.marginLeft };
    })));
    console.log(k, JSON.stringify(info), "steps cards:", stepsCard, "page sent:", JSON.stringify(sentPage));
    const box = p.locator(".chat-root .msg.ai, .chat-root .answer").last();
    await box.scrollIntoViewIfNeeded().catch(() => {});
    await (await box.count() ? box : p.locator(".chat-root")).screenshot({ path: `${OUT}/${k}-${THEME}-${W}.png` });
  }
  await b.close();
})();
