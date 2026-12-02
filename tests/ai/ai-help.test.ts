// Help-centre search for Ask Chapt (lib/ai-help). Pure: no DB, no OpenAI.

import { describe, it, expect } from "vitest";
import { searchHelp, pickHelp, looksLikeHowTo, helpPreseed, guideFor, trimArticle, stem } from "@/lib/ai-help";
import { ARTICLES } from "@/app/help/content";

describe("ranking", () => {
  const cases: Array<[string, string]> = [
    ["how do I make someone treasurer", "roles-and-permissions"],
    ["how do I remove someone from the chapter", "remove-someone"],
    ["what does at risk mean", "standing"],
    ["how do I end the semester", "ending-a-term"],
    ["how do I export our data", "export-your-data"],
    ["who can see the activity log", "activity-log"],
    ["how do I add a reimbursement", "reimbursements"],
    ["how do I write minutes", "meetings-and-minutes"],
    ["how do I subscribe to the calendar", "calendar-subscription"],
    ["what happens when we hit the member limit", "member-limit"],
    ["how do I excuse myself from chapter", "excuses-and-exemptions"],
    ["how do I leave an org", "leaving-or-deleting"],
    ["how do I rename brothers to members", "rename-the-words"],
    ["how do I make a poll", "tasks-and-polls"],
    ["how do I log an expense", "treasury-basics"],
    ["how do I take attendance", "attendance"],
    ["how do I approve join requests", "join-requests"],
    ["how do I move a doc into a folder", "docs-library"],
    ["is there a dark mode", "appearance"],
  ];
  for (const [q, slug] of cases) {
    it(q, () => expect(pickHelp(q).articles[0]?.slug).toBe(slug));
  }

  it("finds nothing for what the app isn't", () => {
    expect(searchHelp("what's the weather").articles).toEqual([]);
    expect(searchHelp("").articles).toEqual([]);
  });

  it("stems so word forms meet", () => {
    expect(stem("inviting")).toBe(stem("invite"));
    expect(stem("invites")).toBe(stem("invited"));
    expect(stem("excuses")).toBe(stem("excused"));
  });
});

describe("what the model is sent stays small", () => {
  it("every article trims to a bounded result", () => {
    for (const a of ARTICLES) {
      const hit = trimArticle(a, a.title);
      expect(JSON.stringify(hit).length, a.slug).toBeLessThan(3500);
      expect(hit.points.length).toBeLessThanOrEqual(4);
    }
  });

  it("at most two articles", () => {
    for (const q of ["how do I invite people", "how do I add an event", "how do I end the semester"]) {
      expect(searchHelp(q).articles.length).toBeLessThanOrEqual(2);
    }
  });

  it("keeps the click path, who can, and the real labels", () => {
    const hit = searchHelp("how do I change the at risk thresholds").articles.find(a => a.slug === "standing");
    expect(hit?.where).toBe("Settings › Operations › Thresholds");
    expect(hit?.who).toBeTruthy();
    expect(JSON.stringify(searchHelp("how do I log an expense"))).not.toMatch(/\]\(\//); // links flattened
  });
});

describe("preseed: only plain how-tos", () => {
  for (const q of ["how do I make someone treasurer", "How can I add a role?", "where do I find the invite link", "can members see dues", "what does at risk mean", "why can't I see the treasury", "who can approve reimbursements", "what happens if we hit the member limit"]) {
    it(`how-to: ${q}`, () => expect(looksLikeHowTo(q)).toBe(true));
  }
  for (const q of ["who owes dues", "how many members do we have", "how much did we spend on formal", "what's on this week", "when is chapter", "who's at risk"]) {
    it(`records: ${q}`, () => {
      expect(looksLikeHowTo(q)).toBe(false);
      expect(helpPreseed(q)).toBeNull();
    });
  }
  it("a how-to with no article sends nothing", () => {
    expect(helpPreseed("how do I bake bread")).toBeNull();
  });
});

describe("the guide link", () => {
  it("links the best article when it covers the question", () => {
    expect(guideFor(searchHelp("how do I log an expense"))).toEqual({ slug: "treasury-basics", title: "How the Treasury works", path: "/help/treasury-basics" });
  });

  it("no link when the best article only half fits", () => {
    // The ledger isn't the account-deletion article, whatever "delete" says.
    expect(guideFor(searchHelp("can I delete a transaction"))).toBeNull();
  });

  it("never links a slug that isn't a real article", () => {
    expect(guideFor({ sure: true, articles: [{ slug: "../../evil", title: "x" }] })).toBeNull();
    expect(guideFor(null)).toBeNull();
    expect(guideFor({ error: "x" })).toBeNull();
  });
});
