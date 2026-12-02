// The navigation fast path (lib/ai-navigate) and the screen table it links
// through (lib/ai-screens). Pure: no DB, no OpenAI.

import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { matchNavigation, resolveNavigation, NAV_DESTINATION_KEYS, type NavViewer, type NavOrg } from "@/lib/ai-navigate";
import { SCREEN_PATHS, SCREEN_KEYS, isScreenKey } from "@/lib/ai-screens";
import { NAV_ITEMS } from "@/lib/settings/nav";
import { PERMISSIONS } from "@/lib/permissions";

const ALL_ON: NavOrg = {
  enabledWorkflows: ["meetings", "tasks", "members", "docs", "communications", "finance", "service", "events", "parties", "fundraisers"],
  vocabulary: {},
};
const member: NavViewer = { permissions: 0, isOrgAdmin: false, isPlatformAdmin: false };
const admin: NavViewer = { permissions: 0, isOrgAdmin: true, isPlatformAdmin: false };

describe("screen table", () => {
  it("every page path is a real route under app/org/[slug]", () => {
    const root = join(process.cwd(), "app/org/[slug]");
    for (const [key, { path }] of Object.entries(SCREEN_PATHS)) {
      const page = path.split(/[?#]/)[0];
      const dir = page === "" ? root : join(root, page);
      expect(existsSync(join(dir, "page.tsx")), `${key} → ${path}`).toBe(true);
    }
  });

  it("every settings_* key names a real section, with its label", () => {
    for (const key of SCREEN_KEYS.filter(k => k.startsWith("settings_"))) {
      const section = SCREEN_PATHS[key].path.split("section=")[1];
      const item = NAV_ITEMS.find(n => n.id === section);
      expect(item, key).toBeDefined();
      expect(SCREEN_PATHS[key].label).toBe(item!.label);
    }
    // …and every section without its own page has a key.
    for (const item of NAV_ITEMS.filter(n => !n.href)) {
      expect(SCREEN_KEYS.some(k => SCREEN_PATHS[k].path === `/settings?section=${item.id}`), item.id).toBe(true);
    }
  });

  it("rejects inherited keys", () => {
    expect(isScreenKey("toString")).toBe(false);
    expect(isScreenKey("__proto__")).toBe(false);
    expect(isScreenKey("dues")).toBe(true);
  });

  it("every destination links to a screen", () => {
    for (const k of NAV_DESTINATION_KEYS) expect(isScreenKey(k), k).toBe(true);
  });
});

describe("matchNavigation — hits", () => {
  const cases: Array<[string, string]> = [
    ["Where do I approve join requests?", "join_requests"],
    ["how do I get to the dues tab", "dues"],
    ["where can I see who owes dues", "dues"],
    ["take me to roles", "settings_roles"],
    ["where's the roster?", "roster"],
    ["Where are the thresholds?", "settings_thresholds"],
    ["where do I change the at-risk threshold", "settings_thresholds"],
    ["which page has the meeting minutes", "meetings"],
    ["where do I find reimbursements", "reimbursements"],
    ["how do I turn pages on and off", "settings_workflows"],
    ["where is billing", "billing"],
    ["open settings", "settings"],
    ["where do I find the member fields settings", "settings_member_fields"],
    ["where can I see the activity log", "settings_activity_log"],
    ["where's the invite link", "settings_invitations"],
    ["where do I subscribe to the calendar in google calendar", "settings_calendar"],
    ["where's the fundraisers page", "fundraisers"],
    ["where can I see my tasks", "tasks"],
  ];
  for (const [q, key] of cases) {
    it(q, () => expect(matchNavigation(q)?.key).toBe(key));
  }
});

describe("matchNavigation — misses (the model answers)", () => {
  for (const q of [
    "where's chapter this week?",             // a meeting, not the Meetings page
    "where is the formal",                    // an event's location
    "where did our money go",                 // a breakdown question
    "where are we on the rush tasks",         // status
    "where do I find last week's minutes",    // a specific record
    "do I have to go to the service event",   // not a navigation request
    "how do I get to the service event",      // directions
    "who owes dues",                          // data
    "what's the treasury balance",            // data
    "how do I add a custom metric",           // playbook steps
    "where do I add a custom metric",         // playbook steps
    "how do I log an expense",                // playbook steps
    "where's the roster sheet for the formal", // more than the place
    "where do I see the terms of service",    // not the Service page
    "where is the treasury balance",          // wants the number
    "where's the money",                      // wants the number
    "where can I see attendance for jake",    // wants Jake's record
    "how do I change my role",                // not the Roles section
    "where",
    "",
  ]) {
    it(JSON.stringify(q), () => expect(matchNavigation(q)).toBeNull());
  }
});

describe("resolveNavigation", () => {
  it("links to the place, in the org's words", () => {
    const a = resolveNavigation({ key: "roster", term: "roster" }, { ...ALL_ON, vocabulary: { Member: "Brother" } }, member)!;
    expect(a.pattern).toBe("nav:roster");
    expect(a.verdict).toBe("It's the *Brothers* page.");
    expect(a.rows).toEqual([expect.objectContaining({ title: "Brothers", screen: "roster" })]);
  });

  it("gives a settings section its full path", () => {
    const a = resolveNavigation({ key: "settings_thresholds", term: "thresholds" }, ALL_ON, admin)!;
    expect(a.verdict).toBe("It's in *Settings › Operations › Thresholds*.");
    expect(a.rows[0].screen).toBe("settings_thresholds");
  });

  it("a switched-off page: admins get the switch, members get who to ask", () => {
    const off: NavOrg = { ...ALL_ON, enabledWorkflows: ALL_ON.enabledWorkflows.filter(w => w !== "fundraisers") };
    const forAdmin = resolveNavigation({ key: "fundraisers", term: "fundraisers" }, off, admin)!;
    expect(forAdmin.pattern).toBe("nav-off:fundraisers");
    expect(forAdmin.rows[0].screen).toBe("settings_workflows");
    const forMember = resolveNavigation({ key: "fundraisers", term: "fundraisers" }, off, member)!;
    expect(forMember.rows[0].screen).toBeUndefined();
    expect(forMember.text).toMatch(/An admin can turn it on/);
  });

  it("treasury tabs follow the Treasury switch", () => {
    const off: NavOrg = { ...ALL_ON, enabledWorkflows: ALL_ON.enabledWorkflows.filter(w => w !== "finance") };
    expect(resolveNavigation({ key: "dues", term: "dues" }, off, admin)!.pattern).toBe("nav-off:dues");
  });

  it("a section they can't open gets no link, and says what it needs", () => {
    const a = resolveNavigation({ key: "settings_roles", term: "roles" }, ALL_ON, member)!;
    expect(a.pattern).toBe("nav-locked:settings_roles");
    expect(a.rows).toEqual([]);
    expect(a.verdict).toMatch(/Manage roles permission/);
    const officer: NavViewer = { ...member, permissions: PERMISSIONS.MANAGE_ROLES };
    expect(resolveNavigation({ key: "settings_roles", term: "roles" }, ALL_ON, officer)!.pattern).toBe("nav:settings_roles");
  });

  it("join requests need Edit the roster", () => {
    const a = resolveNavigation({ key: "join_requests", term: "join requests" }, ALL_ON, member)!;
    expect(a.pattern).toBe("nav-locked:join_requests");
    expect(a.rows).toEqual([]);
    const officer: NavViewer = { ...member, permissions: PERMISSIONS.MANAGE_BROTHERS };
    expect(resolveNavigation({ key: "join_requests", term: "join requests" }, ALL_ON, officer)!.pattern).toBe("nav:join_requests");
  });

  it("billing is org admins only", () => {
    const treasurer: NavViewer = { ...member, permissions: PERMISSIONS.MANAGE_SETTINGS | PERMISSIONS.MANAGE_TREASURY };
    expect(resolveNavigation({ key: "billing", term: "billing" }, ALL_ON, treasurer)!.pattern).toBe("nav-locked:billing");
    expect(resolveNavigation({ key: "billing", term: "billing" }, ALL_ON, admin)!.pattern).toBe("nav:billing");
  });
});
