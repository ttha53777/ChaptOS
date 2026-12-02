// Where an Ask Chapt answer row may link. A closed table rather than a free
// href: the key is model output (or a fast-path pick), and mapping it here,
// server-side, is what keeps a hallucinated or injected path from becoming a
// live link. Unknown keys are dropped and the row falls back to its `ask`.
//
// Paths are relative to the org; the client prefixes its own /org/<slug>.
// Every page path must be a real route under app/org/[slug]/ and every
// settings_* key a real section in lib/settings/nav.ts — the screens test
// (tests/ai/ai-navigate.test.ts) checks both, so a renamed page breaks the
// build instead of quietly sending people to a 404.
//
// Labels are the plain defaults. The sidebar shows some pages under the org's
// own words (Members → "Brothers", Meetings → "Chapter"); the navigator
// (lib/ai-navigate) uses those in what it writes, and these stay neutral.
//
// Pure: no server imports, so tests and shared code can read it.

export const SCREEN_PATHS = {
  // Sidebar pages (lib/nav-order.ts NAV_GROUPS, routes from Sidebar NAV_ROUTES)
  dashboard:      { label: "Dashboard",      path: "" },
  timeline:       { label: "Timeline",       path: "/timeline" },
  roster:         { label: "Members",        path: "/brothers" },
  join_requests:  { label: "Join requests",  path: "/brothers#join-requests" },
  meetings:       { label: "Meetings",       path: "/chapter" },
  tasks:          { label: "Tasks",          path: "/tasks" },
  docs:           { label: "Docs",           path: "/docs" },
  instagram:      { label: "Media",          path: "/media" },
  events:         { label: "Programming",    path: "/events" },
  service:        { label: "Service",        path: "/service" },
  parties:        { label: "Parties",        path: "/parties" },
  fundraisers:    { label: "Fundraisers",    path: "/fundraisers" },
  treasury:       { label: "Treasury",       path: "/treasury" },
  // Treasury tabs (NAV_TABS in app/org/[slug]/treasury/page.tsx read ?tab=)
  dues:           { label: "Dues",           path: "/treasury?tab=Dues" },
  reimbursements: { label: "Reimbursements", path: "/treasury?tab=Reimbursements" },
  transactions:   { label: "Transactions",   path: "/treasury?tab=Transactions" },
  reports:        { label: "Reports",        path: "/treasury?tab=Reports" },
  // Attendance has no page of its own: rolls are taken on events in the
  // Timeline, and the excuse queue lives there too.
  attendance:     { label: "Timeline",       path: "/timeline" },
  billing:        { label: "Billing",        path: "/billing" },
  // Settings and its sections (?section=<id>, lib/settings/nav.ts NAV_ITEMS)
  settings:                  { label: "Settings",              path: "/settings" },
  settings_identity:         { label: "Identity",              path: "/settings?section=identity" },
  settings_accounts:         { label: "Accounts",              path: "/settings?section=accounts" },
  settings_invitations:      { label: "Invitations",           path: "/settings?section=invitations" },
  settings_roles:            { label: "Roles",                 path: "/settings?section=roles" },
  settings_member_fields:    { label: "Member fields",         path: "/settings?section=member-fields" },
  settings_thresholds:       { label: "Thresholds",            path: "/settings?section=thresholds" },
  settings_semesters:        { label: "Semesters",             path: "/settings?section=semesters" },
  settings_custom_metrics:   { label: "Custom metrics",        path: "/settings?section=custom-metrics" },
  settings_event_types:      { label: "Event types",           path: "/settings?section=event-types" },
  settings_event_fields:     { label: "Event fields",          path: "/settings?section=event-fields" },
  settings_calendar:         { label: "Calendar subscription", path: "/settings?section=calendar" },
  settings_opening_balance:  { label: "Opening balance",       path: "/settings?section=opening-balance" },
  settings_money_categories: { label: "Money categories",      path: "/settings?section=money-categories" },
  settings_workflows:        { label: "Workflows",             path: "/settings?section=workflows" },
  settings_activity_log:     { label: "Activity log",          path: "/settings?section=activity-log" },
} as const;

export type ScreenKey = keyof typeof SCREEN_PATHS;

export const SCREEN_KEYS = Object.keys(SCREEN_PATHS) as ScreenKey[];

/** Own keys only — `"toString" in SCREEN_PATHS` is true, and must not resolve. */
export function isScreenKey(k: unknown): k is ScreenKey {
  return typeof k === "string" && Object.prototype.hasOwnProperty.call(SCREEN_PATHS, k);
}

/**
 * The screen a page the client says it's on stands for — "/treasury?tab=Dues"
 * → dues, "/fundraisers/12" → fundraisers — or null. The client's string is
 * never used as text, only matched against this table, so the most it can do
 * is name a different real screen. Pure; exported for tests.
 */
export function screenForPage(page: unknown): ScreenKey | null {
  if (typeof page !== "string" || page.length > 200) return null;
  const [beforeHash] = page.split("#");
  const [rawPath, query = ""] = beforeHash.split("?");
  const path = rawPath === "/" ? "" : rawPath.replace(/\/+$/, "");
  if (!/^(\/[a-z0-9-]+)*$/.test(path)) return null;
  const params = new URLSearchParams(query);
  // A section or tab picks the exact row; otherwise the page itself.
  let pageHit: ScreenKey | null = null;
  let best: { key: ScreenKey; len: number } | null = null;
  for (const key of SCREEN_KEYS) {
    const [kPath, kQuery] = SCREEN_PATHS[key].path.split("#")[0].split("?");
    if (kQuery) {
      const [name, value] = kQuery.split("=");
      if (kPath === path && params.get(name) === value) return key;
      continue;
    }
    if (SCREEN_PATHS[key].path.includes("#")) continue;
    if (kPath === path) pageHit ??= key;
    else if (kPath && path.startsWith(`${kPath}/`) && (!best || kPath.length > best.len)) best = { key, len: kPath.length };
  }
  return pageHit ?? best?.key ?? null;
}

/** Words a page adds to a vague question, for matching a playbook or a help article. */
const PAGE_WORDS: Partial<Record<ScreenKey, string>> = {
  treasury: "treasury transaction", transactions: "treasury transaction", dues: "dues",
  reimbursements: "reimbursement", roster: "members", join_requests: "join requests",
  meetings: "meeting minutes", tasks: "task", timeline: "event", attendance: "attendance",
  events: "programming event", fundraisers: "fundraiser", billing: "billing plan",
  settings_roles: "role", settings_custom_metrics: "custom metric", settings_semesters: "semester",
  settings_workflows: "workflows pages", settings_calendar: "calendar subscription", settings_invitations: "invite link",
};

// "How do I add one?", "what does this mean", "edit it": the subject is the page.
const VAGUE = /\b(one|ones|it|this|that|these|those|them|here)\b/i;

/**
 * Pure: the question with the page's words added when the question leans on
 * the page for its subject ("how do I add one" on Treasury → "… treasury
 * transaction"); otherwise unchanged. Only for matching — never shown or sent
 * to the model. Exported for tests.
 */
export function withPage(question: string, screen: ScreenKey | null): string {
  if (!screen) return question;
  const words = question.trim().split(/\s+/).length;
  if (!VAGUE.test(question) && words > 4) return question;
  const extra = PAGE_WORDS[screen] ?? SCREEN_PATHS[screen].label.toLowerCase();
  return `${question} ${extra}`;
}
