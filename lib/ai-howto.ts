// How-to playbooks (docs/ask-chapt-answer-system-plan.md, Phase 3) — the closed
// list a Steps answer is drawn from, plus the Decline block.
//
// A how-to the model writes freehand can name a button that doesn't exist. So
// the model only picks a playbook by key; the crumbs, steps and field labels
// that reach the user come from here, never from the model.
//
// Two kinds of playbook:
//   • Written against the screen — the steps below, each label found in the
//     component (grep for it), the same rule as app/components/chat/ui-labels.ts.
//   • Drawn from a help article (`slug`, no `steps`): its numbered steps (or its
//     reference table) ARE the playbook, so fixing the article fixes Ask Chapt.
//     The articles were checked against the code; tests/ai/answer-kit.test.ts
//     also checks every **bold** label a drawn step names exists in the app.
//
// Every playbook names its help article (`slug`), which becomes the "Guide"
// link under the answer, and its screen as a key from lib/ai-screens.
//
// Server only: the client gets the resolved steps on the wire, never this file.

import type { db } from "@/lib/db";
import type { AnswerRow, ToolAccess } from "@/lib/ai-tools";
import type { ShapeRequest } from "@/lib/ai-shape-request";
import type { ShapeEvidence } from "@/lib/ai-shape-evidence";
import { hasPermission, type Permission } from "@/lib/permissions";
import type { DeclineShape, StepsShape } from "@/lib/api-types";
import type { BuiltShape } from "@/lib/ai-shapes";
import { SCREEN_PATHS, type ScreenKey } from "@/lib/ai-screens";
import { ARTICLES_BY_SLUG, type Article, type Block } from "@/app/help/content";

type Scoped = ReturnType<typeof db>;
interface Opts { rows: AnswerRow[]; today: string; access?: ToolAccess; question?: string }

type Step = { title: string; hint?: string; fields?: string[] };
/** A permission bit, or org-admin authority (billing), which no bit grants. */
type PermSpec = { name: Permission | "ORG_ADMIN"; label: string };

interface Source {
  /** One line for the model: when this is the right playbook. */
  when: string;
  /**
   * What the user's own question must match for this playbook to be drawn.
   * The model picks the key, but it can't vouch for the fit: with no playbook
   * for "how do I invite people" it once drew custom_metric under a correct
   * join-link headline. A miss draws nothing and the headline stands alone.
   */
  asks: RegExp;
  screen: ScreenKey;
  perm: PermSpec | null;
  /** The help article: the Guide link, and the steps when `steps` is absent. */
  slug: string;
  crumbs: string[];
  /** Written against the screen. Absent: drawn from the article. */
  steps?: Step[];
  /** Drawn steps only: which of the article's steps (0-based) are this how-to. */
  pick?: number[];
  /** Drawn steps only: use the article's reference table, for an article with no numbered steps. */
  fromTable?: true;
}

export interface Playbook {
  when: string;
  asks: RegExp;
  crumbs: string[];
  steps: Step[];
  /** Relative to the org, resolved from the screen key. */
  screen: { label: string; path: string };
  perm: PermSpec | null;
  slug: string;
  /** True when the steps came from the article (the label check reads these). */
  drawn: boolean;
}

const SET = { name: "MANAGE_SETTINGS", label: "Manage settings" } as const;
const ATT = { name: "MANAGE_ATTENDANCE", label: "Manage attendance" } as const;
const TRE = { name: "MANAGE_TREASURY", label: "Manage treasury" } as const;
const ROSTER = { name: "MANAGE_BROTHERS", label: "Manage roster" } as const;
const EVENTS = { name: "MANAGE_EVENTS", label: "Manage events" } as const;
const ADMIN = { name: "ORG_ADMIN", label: "an org admin" } as const;

const SOURCES = {
  // ── Written against the screen ────────────────────────────────────────────
  // app/org/[slug]/settings/sections/CustomMetricsSection.tsx
  custom_metric: {
    when: "track a new number per member (study hours, reps, books read)",
    asks: /\b(custom )?metrics?\b|\btrack(ing)?\b.*\b(per member|each member|hours|reps|books|number)\b|\bnew (stat|number|kpi)\b/i,
    slug: "member-fields",
    crumbs: ["Settings", "Custom metrics", "Add metric"],
    steps: [
      { title: "Name it", hint: "The slug can't be changed later. Unit is optional.", fields: ["Name", "Slug", "Unit"] },
      { title: "Set the goal per member", hint: "At or above it counts as on track.", fields: ["Goal (per member)"] },
      { title: "Draw the at-risk line", hint: "Under it counts as at risk. Watch is an optional middle band.", fields: ["At Risk below", "Watch below"] },
      { title: "Pick the KPI card headline", fields: ["KPI card headline"] },
    ],
    screen: "settings_custom_metrics",
    perm: SET,
  },
  // app/org/[slug]/settings/sections/ThresholdsSection.tsx
  thresholds: {
    when: "change when members show as at risk or on watch, or the service hours goal",
    asks: /\bthresholds?\b|\bat[- ]risk\b|\bon watch\b|\bwatch (line|band|list)\b|\b(service )?hours? goal\b|\bcut-?off\b/i,
    slug: "standing",
    crumbs: ["Settings", "Thresholds"],
    steps: [
      { title: "Attendance", hint: "In percent.", fields: ["At risk below", "Watch below"] },
      { title: "GPA", fields: ["At risk below", "Watch below"] },
      { title: "Service", fields: ["Hours goal"] },
    ],
    screen: "settings_thresholds",
    perm: SET,
  },
  // app/org/[slug]/treasury/page.tsx ("Log money") → app/components/treasury/TxForm.tsx
  log_money: {
    when: "record an expense or income in the ledger",
    asks: /\b(log|record|add|enter|track)\b.*\b(expense|income|payment|purchase|money|transaction|spend(ing)?|receipt)s?\b|\b(expense|income|transaction)s?\b.*\b(log|record|add|enter)\b/i,
    slug: "treasury-basics",
    crumbs: ["Treasury", "Log money"],
    steps: [
      { title: "Pick income or expense", fields: ["Type"] },
      { title: "Fill in the amount", fields: ["Amount ($)", "Category", "Date"] },
      { title: "Say what it was", fields: ["Description"] },
      { title: "Link it to an event", hint: "Optional.", fields: ["Linked Events"] },
    ],
    screen: "treasury",
    perm: TRE,
  },
  // app/org/[slug]/brothers/page.tsx ("Invite") → app/components/members/InviteLinkSheet.tsx
  // ("Copy" / "Create a link (expires in 7 days)") → JoinRequestsPanel.tsx ("Review & approve")
  invite_members: {
    when: "invite or add people to the chapter, or share the join link",
    asks: /\binvit(e|es|ing|ation)\b|\bjoin link\b|\b(add|get|bring|onboard)\b.*\b(people|members?|brothers?|sisters?|someone|new)\b/i,
    slug: "invite-people",
    crumbs: ["Roster", "Invite"],
    steps: [
      { title: "Open Invite on the Roster", hint: "No working link? Create a link (expires in 7 days)." },
      { title: "Copy the link and send it", hint: "Anyone who opens it signs in with Google and asks to join. The link alone never gets anyone in." },
      { title: "Review & approve each request", hint: "Requests wait at the top of the Roster. You can hand them a role as you approve." },
    ],
    screen: "roster",
    perm: SET,
  },
  // Dashboard band + MobileTabBar quick action "Open check-in"
  open_checkin: {
    when: "take attendance live while a meeting is happening",
    asks: /\bcheck[- ]?in\b|\b(take|track|do)\b.*\battendance\b.*\b(live|during|now|today|at the meeting)\b/i,
    slug: "attendance",
    crumbs: ["Dashboard", "Open check-in"],
    steps: [
      { title: "Open check-in when the meeting starts", hint: "From the dashboard, or the quick actions on a phone." },
      { title: "Members check themselves in", hint: "From their phones. Attendance goes on each member's record." },
    ],
    screen: "dashboard",
    perm: ATT,
  },
  // app/org/[slug]/timeline/page.tsx — the event sheet's "Mark who attended"
  mark_attendance: {
    when: "record attendance after a meeting already happened",
    asks: /\b(mark|record|enter|take|log|fix|update)\b.*\b(attendance|attended|present|who (came|showed))\b|\battendance\b.*\b(after|past|last|yesterday)\b/i,
    slug: "attendance",
    crumbs: ["Timeline", "The meeting", "Mark who attended"],
    steps: [
      { title: "Open the meeting on Timeline" },
      { title: "Mark who attended" },
    ],
    screen: "timeline",
    perm: ATT,
  },
  // app/components/members/MemberSpotlight.tsx — "Excuse" on a missed meeting
  excuse_member: {
    when: "excuse someone else's absence as an officer",
    asks: /\bexcus(e|ed|ing)\b/i,
    slug: "excuses-and-exemptions",
    crumbs: ["Roster", "Their card", "Excuse"],
    steps: [
      { title: "Open their card from the Roster" },
      { title: "Excuse the meeting they missed", hint: "An excused meeting doesn't count for or against them." },
    ],
    screen: "roster",
    perm: ATT,
  },
  // app/components/members/MemberSpotlight.tsx — "Mark exempt…"
  mark_exempt: {
    when: "take someone out of attendance for a whole semester (abroad, co-op, inactive)",
    asks: /\bexempt(ion)?\b|\b(abroad|co-?op|inactive|leave of absence)\b/i,
    slug: "excuses-and-exemptions",
    crumbs: ["Roster", "Their card", "Mark exempt…"],
    steps: [
      { title: "Open their card from the Roster" },
      { title: "Mark exempt…", hint: "They drop out of every mandatory event this semester and never show as at risk for it." },
    ],
    screen: "roster",
    perm: ATT,
  },
  // settings/sections/roles: RolesSection ("By role" / "By person"), RoleCards
  // ("Give it to someone"), PeopleRegister ("Give a role"); rank rule from RolesSection.
  give_role: {
    when: "make someone treasurer, president or another officer — hand someone a role",
    asks: /\b(make|give|assign|set|appoint|promote|hand)\b.*\b(roles?|treasurer|president|officer|secretary|chair|vp|position)\b|\b(new|change) (treasurer|president|officer|secretary)\b/i,
    slug: "roles-and-permissions",
    crumbs: ["Settings", "Roles"],
    steps: [
      { title: "Open Settings → Roles", hint: "By role shows each role and who holds it; By person shows each member's roles." },
      { title: "Give it to someone", hint: "On the role's card. Or Give a role next to the person, under By person." },
      { title: "Pick who gets it", hint: "You can only hand out roles ranked below your own." },
    ],
    screen: "settings_roles",
    perm: { name: "MANAGE_ROLES", label: "Manage roles" },
  },
  // settings/sections/WorkflowsSection.tsx (save: "Save changes", lib/settings/workflows.ts)
  turn_pages: {
    when: "turn pages or dashboard widgets on or off, or reorder the sidebar",
    asks: /\b(turn|switch)\b.*\b(on|off)\b|\b(hide|show|enable|disable|remove|reorder)\b.*\b(pages?|tabs?|features?|sidebar|widgets?)\b|\bworkflows?\b/i,
    slug: "turn-pages-on-and-off",
    crumbs: ["Settings", "Workflows"],
    steps: [
      { title: "Open Settings → Workflows" },
      { title: "Switch pages on or off", hint: "Dashboard and Timeline are always on. Hidden never means deleted: turn a page back on and everything is still there." },
      { title: "Save changes" },
    ],
    screen: "settings_workflows",
    perm: SET,
  },
  // app/org/[slug]/chapter/page.tsx ("Add meeting", "Required attendance", "Repeat", "Templates")
  add_meeting: {
    when: "schedule a chapter meeting, including a repeating one",
    asks: /\b(add|schedule|create|set up|make|book|plan)\b.*\bmeetings?\b|\b(recurring|weekly|biweekly) meetings?\b/i,
    slug: "meetings-and-minutes",
    crumbs: ["Meetings", "Add meeting"],
    steps: [
      { title: "Add meeting on the Meetings page", hint: "Name, date, time and place." },
      { title: "Decide on Required attendance", hint: "Required counts toward standing and sends excuses for review. Optional takes no roll." },
      { title: "Start the notes from a template, or blank", hint: "Repeat weekly or every 2 weeks, until the end of the term." },
    ],
    screen: "meetings",
    perm: EVENTS,
  },
  // app/org/[slug]/chapter/page.tsx ("Summarize", "Re-summarize")
  write_minutes: {
    when: "write or summarize a meeting's minutes",
    asks: /\bminutes\b|\b(write|take|add|record|type)\b.*\bnotes\b|\bsummar\w*\b.*\bmeetings?\b/i,
    slug: "meetings-and-minutes",
    crumbs: ["Meetings", "The meeting"],
    steps: [
      { title: "Open the meeting on the Meetings page" },
      { title: "Write the notes", hint: "Write action items like “- Dev to send the budget by Oct 10”." },
      { title: "Summarize", hint: "Pulls out the decisions and who owes what. If the notes change, Re-summarize." },
    ],
    screen: "meetings",
    perm: EVENTS,
  },
  // app/org/[slug]/tasks/PaperTasks.tsx ("New task") → TaskSheets.tsx ("Everyone", "Everyone does it")
  new_task: {
    when: "hand out a task or deadline to people or a role",
    asks: /\b(add|create|make|assign|give|new|set)\b.*\b(tasks?|to-?dos?|deadlines?)\b/i,
    slug: "tasks-and-polls",
    crumbs: ["Tasks", "New task"],
    steps: [
      { title: "New task on the Tasks page" },
      { title: "Say what and when", hint: "A title, an optional due date and a note. A due date puts it on the Timeline as a deadline." },
      { title: "Choose who it's for", hint: "People, roles, or Everyone — every member doing their own, or one person for the chapter." },
    ],
    screen: "tasks",
    perm: { name: "MANAGE_TASKS", label: "Manage tasks" },
  },
  // TaskSheets.tsx poll sheet: "What are you asking", "Add a choice", "Close date",
  // "Who votes" — new polls go to the whole chapter (poll-service createPoll).
  new_poll: {
    when: "start a poll or a vote",
    asks: /\bpolls?\b|\b(create|start|set up|make|run|hold)\b.*\bvotes?\b|\bvote on\b/i,
    slug: "tasks-and-polls",
    crumbs: ["Tasks", "New poll"],
    steps: [
      { title: "New poll on the Tasks page" },
      { title: "Ask the question", hint: "Then Add a choice until you have them all, and an optional Close date." },
      { title: "The whole chapter votes", hint: "It sits on everyone's plate until they vote. Results stay hidden until you've voted or it closes." },
    ],
    screen: "tasks",
    perm: { name: "MANAGE_POLLS", label: "Manage polls" },
  },
  // app/org/[slug]/timeline/page.tsx ("Add event") → CalendarEventForm ("Required attendance")
  add_event: {
    when: "put an event on the calendar or Timeline",
    asks: /\b(add|create|schedule|put|make|new|post)\b.*\bevents?\b|\bon the (calendar|timeline)\b/i,
    slug: "timeline-and-events",
    crumbs: ["Timeline", "Add event"],
    steps: [
      { title: "Add event on the Timeline" },
      { title: "Give it a name, a type, a date and time", hint: "The type sets its colour and where it shows up." },
      { title: "Decide on Required attendance", hint: "That's what makes it take a roll and accept excuses. Location and notes are optional." },
    ],
    screen: "timeline",
    perm: EVENTS,
  },

  // lib/fundraising/ledger.ts copy: LIST.newOne "New fundraiser", COMPOSE.go
  // "Start the shopping list", "Add supply" (parts.tsx), LIST.heroAct "Wrap it up".
  // The help article's "Plan it / Count up" are its headings, not buttons.
  plan_fundraiser: {
    when: "plan a fundraiser (bake sale, car wash, raffle) and count up what it made",
    asks: /\bfundrais\w*\b|\b(bake sale|car wash|raffle)s?\b/i,
    slug: "fundraisers",
    crumbs: ["Fundraisers", "New fundraiser"],
    steps: [
      { title: "New fundraiser on the Fundraisers page", hint: "A name, a date, and optionally a time, a place and a goal. Call it “bake sale” or “car wash” and it suggests the supplies." },
      { title: "Start the shopping list", hint: "Add supply for everything you buy, with what it cost." },
      { title: "Wrap it up after the day", hint: "Type in the one total that came in. What it made is that, minus the supplies." },
    ],
    screen: "fundraisers",
    perm: { name: "MANAGE_FUNDRAISING", label: "Manage fundraising" },
  },

  // ── Drawn from the help article ───────────────────────────────────────────
  approve_join_request: {
    when: "approve or turn down someone who asked to join",
    asks: /\bjoin requests?\b|\b(approv\w*|accept|let)\b.*\b(requests?|join\w*|members?|someone|people|them|in)\b|\bpending (members|requests|people)\b/i,
    slug: "join-requests",
    crumbs: ["Members", "Join requests", "Review & approve"],
    screen: "join_requests",
    perm: ROSTER,
  },
  remove_member: {
    when: "archive someone who left or graduated, or remove them for good",
    asks: /\b(remove|archive|kick|delete|drop)\b.*\b(members?|someone|brothers?|sisters?|him|her|them|person|people|roster)\b|\b(graduat\w*|alumni|alum)\b|\btake .* off\b/i,
    slug: "remove-someone",
    crumbs: ["Members", "Their card", "Archive"],
    screen: "roster",
    perm: ROSTER,
  },
  hand_out_dues: {
    when: "charge dues, fines or one-off fees to members",
    asks: /\b(hand out|charge|set( up)?|bill|assign|create|add|issue)\b.*\b(dues|fines?|fees?)\b|\bdues\b.*\b(amount|charge|everyone|each|per (person|member))\b/i,
    slug: "dues",
    crumbs: ["Treasury", "Dues", "Hand out"],
    screen: "dues",
    perm: TRE,
  },
  request_reimbursement: {
    when: "a member asks to be paid back for something they bought",
    asks: /\breimburs\w*\b|\bpaid back\b|\bpay (me|them|someone|people) back\b|\bget (my |our )?money back\b/i,
    slug: "reimbursements",
    crumbs: ["Treasury", "Reimbursements", "Request reimbursement"],
    screen: "reimbursements",
    perm: null,
  },
  calendar_subscribe: {
    when: "get the chapter's events into your own Google or Apple calendar",
    asks: /\b(google|apple|ical|outlook|phone|my|own|personal) calendar\b|\bsubscribe\b|\bsync\w*\b.*\bcalendar\b|\bcalendar\b.*\bsync\w*\b/i,
    slug: "calendar-subscription",
    crumbs: ["Timeline", "Add to my calendar"],
    pick: [2, 3],
    screen: "timeline",
    perm: null,
  },
  calendar_turn_on: {
    when: "switch on the calendar subscription for the whole chapter (admins)",
    asks: /\b(turn on|enable|set up|switch on|activate)\b.*\bcalendar\b|\bcalendar subscription\b/i,
    slug: "calendar-subscription",
    crumbs: ["Settings", "Calendar subscription"],
    pick: [0, 1],
    screen: "settings_calendar",
    perm: ADMIN,
  },
  start_new_term: {
    when: "end the current term and start the next semester",
    asks: /\b(end|close|finish|wrap up|start|begin|new|next|roll over)\b.*\b(terms?|semesters?|quarters?|seasons?)\b/i,
    slug: "ending-a-term",
    crumbs: ["Settings", "Semesters", "New semester"],
    screen: "settings_semesters",
    perm: { name: "MANAGE_SEMESTERS", label: "Manage semesters" },
  },
  arrange_dashboard: {
    when: "rearrange, hide or add the cards on the dashboard",
    asks: /\b(arrange|rearrange|reorder|customi[sz]e|move|hide|remove|add)\b.*\b(dashboard|cards?|widgets?)\b|\bdashboard\b.*\b(layout|cards?|widgets?)\b/i,
    slug: "arrange-dashboard",
    crumbs: ["Dashboard", "Arrange"],
    screen: "dashboard",
    perm: SET,
  },
  upgrade_plan: {
    when: "the chapter hit its member limit and needs a bigger plan",
    asks: /\b(member|seat) limit\b|\b(upgrade|bigger plan|more seats|hit the limit|at (the|our) limit|over the limit|full)\b|\bcan'?t approve\b/i,
    slug: "member-limit",
    crumbs: ["Settings", "Billing"],
    screen: "billing",
    perm: ADMIN,
  },
  cancel_subscription: {
    when: "cancel the chapter's paid plan",
    asks: /\bcancel\w*\b.*\b(subscription|plan|billing|chaptos|paying)\b|\bstop (paying|billing|being charged)\b/i,
    slug: "cancelling",
    crumbs: ["Settings", "Billing", "Cancel subscription"],
    screen: "billing",
    perm: ADMIN,
  },
  first_week: {
    when: "a new admin asks what to set up first, or how to get the chapter started",
    asks: /\b(get(ting)? started|first (week|steps?|things?)|where (do|should) (i|we) (start|begin)|what (should|do) (i|we) (do|set up) first|new (here|admin))\b/i,
    slug: "first-week",
    crumbs: ["Dashboard"],
    screen: "dashboard",
    perm: null,
  },
  export_data: {
    when: "export or download the chapter's data (ledger, roster, minutes)",
    asks: /\bexport\w*\b|\b(download|csv|spreadsheet|excel|back ?up)\b/i,
    slug: "export-your-data",
    crumbs: ["Export CSV"],
    fromTable: true,
    screen: "treasury",
    perm: null,
  },
} satisfies Record<string, Source>;

export type PlaybookKey = keyof typeof SOURCES;
export const PLAYBOOK_KEYS = Object.keys(SOURCES) as PlaybookKey[];

// ── Drawing steps from an article ───────────────────────────────────────────

/** Article markup → plain step text. */
function flat(t: string): string {
  return t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").trim();
}

/**
 * Pure: one numbered help step → a Steps rail entry. A bold lead ("**Who's
 * paying?** Everyone…") becomes the title; otherwise the first sentence does,
 * when it's short; the rest is the hint. Exported for tests.
 */
export function stepFromText(raw: string): Step {
  const step = splitStep(raw.replace(/^(Anyone|Everyone|Admins?|Officers?):\s*/, ""));
  const hint = step.hint?.replace(/^[\s.:;,—–-]+/, "");
  return { title: step.title, ...(hint ? { hint: hint[0].toUpperCase() + hint.slice(1) } : {}) };
}

function splitStep(raw: string): Step {
  const lead = raw.match(/^\*\*([^*]+)\*\*\s*[—–-]?\s*([\s\S]*)$/);
  if (lead) {
    const hint = flat(lead[2]);
    return { title: flat(lead[1]).replace(/[.:]$/, ""), ...(hint ? { hint } : {}) };
  }
  const text = flat(raw);
  const m = text.match(/^([\s\S]{6,90}?[.!?])\s+([\s\S]+)$/);
  if (m) return { title: m[1].replace(/\.$/, ""), hint: m[2] };
  return { title: text.replace(/\.$/, "") };
}

function drawSteps(a: Article, s: Source): Step[] {
  if (s.fromTable) {
    const table = a.body.find((b): b is Extract<Block, { k: "table" }> => b.k === "table");
    return table ? table.rows.map(([k, v]) => ({ title: flat(k), hint: flat(v) })) : [];
  }
  const block = a.body.find((b): b is Extract<Block, { k: "steps" }> => b.k === "steps");
  if (!block) return [];
  const items = s.pick ? s.pick.map(i => block.items[i]).filter((x): x is string => !!x) : block.items;
  return items.slice(0, 8).map(stepFromText);
}

/** The raw article text of a drawn playbook's steps, for the label check. */
export function drawnStepSource(key: PlaybookKey): string[] {
  const s: Source = SOURCES[key];
  const a = ARTICLES_BY_SLUG.get(s.slug);
  if (!a || s.steps) return [];
  if (s.fromTable) {
    const t = a.body.find((b): b is Extract<Block, { k: "table" }> => b.k === "table");
    return t ? t.rows.map(r => r.join(" ")) : [];
  }
  const block = a.body.find((b): b is Extract<Block, { k: "steps" }> => b.k === "steps");
  return block ? (s.pick ? s.pick.map(i => block.items[i] ?? "") : block.items) : [];
}

function resolve(s: Source): Playbook | null {
  const article = ARTICLES_BY_SLUG.get(s.slug);
  const steps = s.steps ?? (article ? drawSteps(article, s) : []);
  // A renamed article or a lost steps block drops the playbook rather than
  // drawing an empty rail; the tests catch it before it ships.
  if (!article || steps.length === 0) return null;
  return {
    when: s.when,
    asks: s.asks,
    crumbs: [...s.crumbs],
    steps,
    screen: { ...SCREEN_PATHS[s.screen] },
    perm: s.perm,
    slug: s.slug,
    drawn: !s.steps,
  };
}

export const HOWTO_PLAYBOOKS: Partial<Record<PlaybookKey, Playbook>> = Object.fromEntries(
  PLAYBOOK_KEYS.flatMap(k => {
    const p = resolve(SOURCES[k]);
    return p ? [[k, p]] : [];
  }),
);

function playbook(key: string): Playbook | null {
  return Object.prototype.hasOwnProperty.call(HOWTO_PLAYBOOKS, key) ? HOWTO_PLAYBOOKS[key as PlaybookKey] ?? null : null;
}

/**
 * Pure: does the user's question ask for what this playbook does? Unknown key
 * or no question to check → no. Exported for tests.
 */
export function playbookFits(key: string, question: string | undefined): boolean {
  const pb = playbook(key);
  if (!pb || !question?.trim()) return false;
  return pb.asks.test(question);
}

/** One line per playbook, for the prompt. */
export function playbookGuide(): string {
  return PLAYBOOK_KEYS.filter(k => HOWTO_PLAYBOOKS[k]).map(k => `${k} (${HOWTO_PLAYBOOKS[k]!.when})`).join("; ");
}

/** The help article a playbook was written from, for the Guide link. */
export function playbookSlug(key: string): string | null {
  return playbook(key)?.slug ?? null;
}

function allowed(access: ToolAccess | undefined, perm: PermSpec["name"]): boolean {
  if (!access) return false;
  if (access.isPlatformAdmin || access.isOrgAdmin) return true;
  return perm !== "ORG_ADMIN" && hasPermission(access.permissions, perm);
}

/**
 * Pure: a playbook + the model's example values + who's asking → Steps.
 * Examples fill only fields the playbook itself declares; anything else is
 * dropped. Exported for tests.
 */
export function stepsFromPlaybook(key: string, examples: Record<string, string> | undefined, access: ToolAccess | undefined): BuiltShape<StepsShape> | null {
  const pb = playbook(key);
  if (!pb) return null;
  const ex = new Map(Object.entries(examples ?? {}).map(([k, v]) => [k.trim().toLowerCase(), v]));
  return {
    shape: {
      type: "steps",
      playbook: key,
      crumbs: [...pb.crumbs],
      steps: pb.steps.map(s => ({
        title: s.title,
        ...(s.hint ? { hint: s.hint } : {}),
        ...(s.fields ? { fields: s.fields.map(f => ({ label: f, ...(ex.get(f.toLowerCase()) ? { example: ex.get(f.toLowerCase())! } : {}) })) } : {}),
      })),
      screen: { ...pb.screen },
      perm: pb.perm ? { label: pb.perm.label, ok: allowed(access, pb.perm.name) } : null,
    },
    rows: [],
  };
}

export async function buildSteps(req: ShapeRequest, _evidence: ShapeEvidence, _scoped: Scoped, _orgId: number, o: Opts): Promise<BuiltShape | null> {
  if (!req.playbook || !playbookFits(req.playbook, o.question)) return null;
  return stepsFromPlaybook(req.playbook, req.examples, o.access);
}

// ────────────────────────────────────────────────────────────────────────────
// Decline
// ────────────────────────────────────────────────────────────────────────────

/** Pure: the scope line is fixed copy with the org's name; the model can't reword it. */
export function declineShape(orgName: string | null): BuiltShape<DeclineShape> {
  const whose = orgName?.trim() ? `${orgName.trim()}'s` : "your chapter's";
  return { shape: { type: "decline", scope: `I only read ${whose} records in ChaptOS: events, money, people, minutes and docs.` }, rows: [] };
}

export async function buildDecline(_req: ShapeRequest, _evidence: ShapeEvidence, scoped: Scoped): Promise<BuiltShape | null> {
  const org = await scoped.organization.findFirst({ select: { name: true } }) as { name: string } | null;
  return declineShape(org?.name ?? null);
}
