// ────────────────────────────────────────────────────────────────────────────
// Navigation fast path for Ask Chapt: "where is X" questions answered with no
// model call at all.
//
// "Where do I approve join requests?", "how do I get to the dues tab?", "take me
// to roles" have one right answer, a place in the app, and the model gets it
// wrong as often as not (it last named a /attendance page that doesn't exist).
// So these are answered from a table: the place, the path to it in the words the
// org's sidebar uses, and one row that opens it, after checking that the page
// is switched on for this org and that this person can see it.
//
// FAIL-OPEN, like lib/ai-fastpath. Unsure → null → the model answers as before.
// That means it only fires when the question is plainly about a PLACE (a
// navigation verb, or "where" next to page/tab/settings/section), names exactly
// one destination, and isn't a how-to a playbook already answers with steps.
// "Where's chapter this week?" is a question about a meeting, not the Meetings
// page, and stays with the model.
//
// Pure apart from resolveNavigation's inputs: tests drive matchNavigation and
// resolveNavigation with no DB and no OpenAI.
// ────────────────────────────────────────────────────────────────────────────

import { SCREEN_PATHS, type ScreenKey } from "@/lib/ai-screens";
import { NAV_ITEMS, sectionVisible, type NavItem, type SectionGates } from "@/lib/settings/nav";
import { NAV_DESCRIPTIONS, navDisplayName } from "@/lib/settings/workflows";
import { isNavVisible } from "@/lib/nav-order";
import { hasPermission, type Permission } from "@/lib/permissions";
import { resolveLabel, type VocabOverrides } from "@/lib/vocab";
import { playbookFits, PLAYBOOK_KEYS } from "@/lib/ai-howto";
import type { AnswerRow } from "@/lib/ai-tools";

type SectionId = NavItem["id"];

interface Destination {
  key: ScreenKey;
  /**
   * Phrases that name this place, over the normalized question (lowercase,
   * punctuation → spaces). Single words match whole-word; phrases by substring.
   * A longer match beats a shorter one, so "member fields" wins over "members".
   */
  terms: string[];
  /** Sidebar label (lib/nav-order NAV_WORKFLOW_MAP) — gates on enabledWorkflows. */
  nav?: string;
  /** Settings section — gates on sectionVisible. */
  section?: SectionId;
  /** Treasury tab: sits under the Treasury page, so needs the finance workflow. */
  tab?: true;
  /**
   * May answer a bare "where is X" with no page/tab/settings word. Only for
   * names that can't also be a thing that happens somewhere: "where's the
   * roster" is a place, "where's chapter" is probably a meeting.
   */
  bare?: true;
  /** One line under the row, when the place needs saying more than its name. */
  hint?: string;
  /** A permission the place needs beyond the page being on, and how to say it. */
  perm?: { name: Permission; label: string };
}

// Order is irrelevant: the longest matching term wins, ties are ambiguous.
const DESTINATIONS: Destination[] = [
  { key: "dashboard",   nav: "Dashboard",   terms: ["dashboard", "home page", "home screen"], bare: true },
  { key: "timeline",    nav: "Timeline",    terms: ["timeline", "calendar"], bare: true },
  { key: "roster",      nav: "Brotherhood", terms: ["roster", "members", "member list", "brothers", "brotherhood", "member cards", "member card", "member profiles"], bare: true },
  { key: "join_requests", nav: "Brotherhood", terms: ["join requests", "join request", "pending requests", "approve requests", "approve people", "approve members", "new member requests"], bare: true,
    hint: "The band at the top of the page, when anyone is waiting.",
    perm: { name: "MANAGE_BROTHERS", label: "the Edit the roster permission" } },
  { key: "meetings",    nav: "Chapter",     terms: ["meetings page", "minutes", "meeting minutes", "agenda", "agendas"] },
  { key: "tasks",       nav: "Tasks",       terms: ["tasks", "task list", "polls", "my tasks", "to dos", "todos"], bare: true },
  { key: "docs",        nav: "Docs",        terms: ["docs", "documents", "docs library", "files", "links"], bare: true },
  { key: "instagram",   nav: "Instagram",   terms: ["media", "instagram", "social posts", "posts", "social media"], bare: true },
  { key: "events",      nav: "Programming", terms: ["programming", "programming board", "program board"], bare: true },
  { key: "service",     nav: "Service",     terms: ["service", "service hours", "community service", "volunteering"] },
  { key: "parties",     nav: "Parties",     terms: ["parties", "party ledger", "socials"] },
  { key: "fundraisers", nav: "Fundraisers", terms: ["fundraisers", "fundraiser", "fundraising"], bare: true },
  { key: "treasury",    nav: "Treasury",    terms: ["treasury", "finances", "finance", "budget"], bare: true },
  { key: "dues",          tab: true, terms: ["dues", "dues tab", "who owes", "dues board", "dues payments"], bare: true },
  { key: "reimbursements", tab: true, terms: ["reimbursements", "reimbursement", "reimbursement requests", "pay back requests"], bare: true },
  { key: "transactions",  tab: true, terms: ["transactions", "transaction list", "ledger", "expenses", "revenue"], bare: true },
  { key: "reports",       tab: true, terms: ["reports", "treasury reports", "financial reports"], bare: true },
  { key: "attendance",  nav: "Timeline",    terms: ["attendance", "take attendance", "roll call", "excuses", "excuse requests"],
    hint: "Rolls and excuses are on each event in the Timeline." },
  { key: "billing",     terms: ["billing", "subscription", "invoices", "payment method", "member limit"], bare: true },
  { key: "settings",    terms: ["settings", "preferences", "configuration", "config"], bare: true },
  { key: "settings_identity",   section: "identity",   terms: ["identity", "chapter icon", "org icon", "logo", "instagram handle", "vocabulary", "rename the words", "terminology"], bare: true },
  { key: "settings_accounts",   section: "accounts",   terms: ["accounts", "permissions", "who can edit", "who has access", "access levels"], bare: true },
  { key: "settings_invitations", section: "invitations", terms: ["invitations", "invite link", "invite links", "invites", "invite people", "invite members"], bare: true },
  { key: "settings_roles",      section: "roles",      terms: ["roles", "officer roles", "positions", "role permissions"], bare: true },
  { key: "settings_member_fields", section: "member-fields", terms: ["member fields", "custom fields", "profile fields"], bare: true },
  { key: "settings_thresholds", section: "thresholds", terms: ["thresholds", "at risk cutoff", "at risk threshold", "cutoffs", "gpa cutoff", "attendance cutoff"], bare: true },
  { key: "settings_semesters",  section: "semesters",  terms: ["semesters", "semester settings", "term dates", "start a new semester", "new semester", "end the semester"], bare: true },
  { key: "settings_custom_metrics", section: "custom-metrics", terms: ["custom metrics", "custom metric", "metrics"], bare: true },
  { key: "settings_event_types", section: "event-types", terms: ["event types", "event type", "event categories"], bare: true },
  { key: "settings_event_fields", section: "event-fields", terms: ["event fields", "event details fields"], bare: true },
  { key: "settings_calendar",   section: "calendar",   terms: ["calendar subscription", "subscribe to the calendar", "google calendar", "ical", "apple calendar"], bare: true },
  { key: "settings_opening_balance", section: "opening-balance", terms: ["opening balance", "starting balance"], bare: true },
  { key: "settings_money_categories", section: "money-categories", terms: ["money categories", "transaction categories", "expense categories", "budget categories"], bare: true },
  { key: "settings_workflows",  section: "workflows",  terms: ["workflows", "turn pages on", "turn pages off", "hide pages", "show pages", "enable pages", "sidebar pages", "reorder the sidebar"], bare: true },
  { key: "settings_activity_log", section: "activity-log", terms: ["activity log", "audit log", "history of changes", "who changed"], bare: true },
];

// ── Matching ────────────────────────────────────────────────────────────────

function normalize(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function hasTerm(q: string, term: string): boolean {
  return term.includes(" ") ? ` ${q} `.includes(` ${term} `) : new RegExp(`\\b${term}\\b`).test(q);
}

// Asking for a place outright. Questions ("how do i get to …", "where can i
// find …") anywhere; imperatives ("take me to …", "open the …") only at the
// start, since "do I have to go to the service event" isn't asking for a page.
const NAV_VERB = /\b(how (do|can|would|should) (i|we|you) (get to|find|open|reach|go to|navigate to|access|see|view|get into)|where (do|can|would|should) (i|we|you) (find|see|view|go|look|get to|access|change|edit|set|manage|turn|approve|check|update|open))\b|^(please )?(go to|take me to|bring me to|get me to|navigate to|open( up)?( the| my| our)?|show me the [a-z ]+ (page|tab|screen|section))\b/;
// "where" alone only counts beside a word for a part of the UI.
const WHERE = /\b(where|which page|what page|which tab|what tab|which screen|what screen|which menu)\b/;
const UI_NOUN = /\b(page|pages|tab|tabs|screen|section|settings?|menu|sidebar|button)\b/;
// "where's the roster", "where are the minutes" — the bare form, gated by Destination.bare.
const BARE_WHERE = /^(where (is|are|s|re)|wheres)( the| my| our)? /;
// "How do I …" / "where do I …" about a Settings section is a question about where it lives.
const HOW_WHERE = /^(how|where) (do|can|would|should) (i|we) /;
// The ChaptOS legal pages, not the Service page.
const NOT_A_PAGE = /\b(terms of service|terms and conditions|privacy policy|refund policy)\b/;

// A date or a specific record means they want the thing, not the page:
// "where do I find last week's minutes" is a question for the model.
// Somewhere physical: "how do I get to the service event" wants directions.
const PHYSICAL = /\b(event|meeting|location|address|venue|room|house|directions|parking|drive|walk)\b/;
const SPECIFIC = /\b(last|this|next|yesterday|today|tonight|tomorrow|ago|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b|\d/;

export interface NavMatch { key: ScreenKey; term: string }

/**
 * Pure: the one destination a question asks the way to, or null. Exported for
 * tests. A miss is cheap (the model answers); a wrong hit sends someone to the
 * wrong page with confidence, so every doubt returns null.
 */
export function matchNavigation(question: string): NavMatch | null {
  const q = normalize(question);
  if (!q || q.split(" ").length > 16) return null;
  if (SPECIFIC.test(q)) return null;

  if (NOT_A_PAGE.test(q)) return null;
  const viaVerb = NAV_VERB.test(q);
  const viaWhere = WHERE.test(q) && UI_NOUN.test(q);
  const bare = BARE_WHERE.test(q);
  const howWhere = HOW_WHERE.test(q);
  if (!viaVerb && !viaWhere && !bare && !howWhere) return null;

  let best: NavMatch | null = null;
  let tied = false;
  for (const d of DESTINATIONS) {
    for (const term of d.terms) {
      if (!hasTerm(q, term)) continue;
      if (!best || term.length > best.term.length) { best = { key: d.key, term }; tied = false; }
      else if (term.length === best.term.length && d.key !== best.key) tied = true;
    }
  }
  if (!best || tied) return null;
  if (PHYSICAL.test(q.replace(best.term, " "))) return null;
  // "…attendance for Jake", "…dues for the formal": a record, not the page.
  if (/\b(for|about) [a-z]+/.test(q.slice(q.indexOf(best.term) + best.term.length))) return null;

  // "How do I …" with no place verb only counts for Settings: "how do I turn
  // pages off" is about where the switch is; "how do I pay dues" is not.
  if (howWhere && !viaVerb && !viaWhere && !bare) {
    const dest = DESTINATIONS.find(d => d.key === best!.key)!;
    if (!dest.section && dest.key !== "billing" && dest.key !== "settings") return null;
  }

  // A bare "where's X" with no verb and no UI word only stands for safe names,
  // and only when X is the whole question ("where's the roster", not "where's
  // the roster sheet" or "where's the treasury balance", which want the thing).
  if (bare && !viaVerb && !viaWhere) {
    const dest = DESTINATIONS.find(d => d.key === best!.key)!;
    if (!dest.bare) return null;
    const rest = q.replace(BARE_WHERE, "").replace(best.term, "").replace(/\b(page|at|located|again|now|on here|in the app|in chaptos)\b/g, "").trim();
    if (rest) return null;
  }

  // A how-to a playbook covers ("where do I add a custom metric") gets the
  // model's steps answer, which also says what permission it needs.
  if (/\b(how (do|can|would|should) (i|we)|where (do|can) (i|we)|how to) (add|create|make|log|record|excuse|exempt|mark|invite|open check|start check)\b/.test(q)
      && PLAYBOOK_KEYS.some(k => playbookFits(k, question))) return null;

  return best;
}

// ── Resolving against who's asking ─────────────────────────────────────────

export interface NavViewer {
  permissions: number;
  isOrgAdmin: boolean;
  isPlatformAdmin: boolean;
}

export interface NavOrg {
  enabledWorkflows: readonly string[];
  vocabulary: VocabOverrides;
}

export interface NavAnswer {
  /** Telemetry: nav:<key>, nav-off:<key> (page switched off), nav-locked:<key> (no permission). */
  pattern: string;
  verdict: string;
  rows: AnswerRow[];
  /** Plain-text form, for a client that can't draw answers. */
  text: string;
}

function can(v: NavViewer, perm: Permission): boolean {
  return v.isPlatformAdmin || v.isOrgAdmin || hasPermission(v.permissions, perm);
}

/** The sidebar's own words for a page: "Brotherhood" shows as the org's plural Member word. */
function pageName(nav: string, vocab: VocabOverrides): string {
  switch (nav) {
    case "Brotherhood": return resolveLabel("Member", vocab, true);
    case "Chapter":     return resolveLabel("Meetings", vocab);
    case "Treasury":    return resolveLabel("Treasury", vocab);
    case "Service":     return resolveLabel("Service", vocab);
    default:            return navDisplayName(nav);
  }
}

const SECTION_PERM: Partial<Record<SectionId, string>> = {
  billing: "an org admin",
  roles: "the Manage roles permission",
  "money-categories": "the Manage treasury permission",
  "opening-balance": "the Manage treasury permission",
  "event-fields": "the Manage events permission",
};

function crumbsFor(d: Destination, org: NavOrg): string[] {
  if (d.section) {
    const item = NAV_ITEMS.find(n => n.id === d.section)!;
    return ["Settings", item.group, item.label];
  }
  if (d.tab) {
    const tab = d.key === "dues" ? resolveLabel("Dues", org.vocabulary) : SCREEN_PATHS[d.key].label;
    return [pageName("Treasury", org.vocabulary), `${tab} tab`];
  }
  if (d.key === "join_requests") return [pageName("Brotherhood", org.vocabulary), "Join requests"];
  if (d.key === "attendance") return ["Timeline", "the event"];
  if (d.key === "billing") return ["Settings", "System", "Billing"];
  if (d.key === "settings") return ["Settings"];
  return [pageName(d.nav!, org.vocabulary)];
}

function subtitleFor(d: Destination): string | undefined {
  if (d.hint) return d.hint;
  if (d.section) return NAV_ITEMS.find(n => n.id === d.section)?.blurb;
  if (d.nav) return NAV_DESCRIPTIONS[d.nav];
  return undefined;
}

const path = (crumbs: string[]) => crumbs.join(" › ");

/**
 * Pure: a matched destination + the org's switches + who's asking → the answer.
 * Three outcomes: the place (with a row that opens it), the page is switched
 * off (with the way to turn it on, or who can), or it needs a permission the
 * asker lacks (no link — the page would only refuse them).
 */
export function resolveNavigation(match: NavMatch, org: NavOrg, viewer: NavViewer): NavAnswer | null {
  const d = DESTINATIONS.find(x => x.key === match.key);
  if (!d) return null;
  const crumbs = crumbsFor(d, org);
  const here = path(crumbs);
  const title = crumbs[crumbs.length - 1].replace(/ tab$/, "");

  // Is the page on? Tabs ride on Treasury; settings sections that keep books need it too.
  const gateNav = d.nav ?? (d.tab ? "Treasury" : undefined);
  if (gateNav && !isNavVisible(gateNav, org.enabledWorkflows)) {
    const page = pageName(gateNav, org.vocabulary);
    const admin = can(viewer, "MANAGE_SETTINGS");
    return {
      pattern: `nav-off:${d.key}`,
      verdict: `*${page}* is switched off for your chapter.`,
      rows: admin
        ? [{ kind: "generic", title: `Turn on ${page}`, subtitle: "Settings › Operations › Workflows", screen: "settings_workflows" }]
        : [{ kind: "generic", title: `Ask an admin to turn on ${page}`, subtitle: "It's under Settings › Operations › Workflows." }],
      text: admin
        ? `${page} is switched off for your chapter. Turn it on in Settings → Operations → Workflows.`
        : `${page} is switched off for your chapter. An admin can turn it on in Settings → Operations → Workflows.`,
    };
  }

  // Can they see it?
  const gates: SectionGates = {
    isOrgAdmin: viewer.isOrgAdmin || viewer.isPlatformAdmin,
    canManageRoles: can(viewer, "MANAGE_ROLES"),
    canManageSettings: can(viewer, "MANAGE_SETTINGS"),
    canManageTreasury: can(viewer, "MANAGE_TREASURY"),
    canManageEvents: can(viewer, "MANAGE_EVENTS"),
    hasTreasury: isNavVisible("Treasury", org.enabledWorkflows),
  };
  if (d.perm && !can(viewer, d.perm.name)) {
    return {
      pattern: `nav-locked:${d.key}`,
      verdict: `*${title}* is on ${here.split(" › ")[0]}, but only people with ${d.perm.label} see it.`,
      rows: [],
      text: `${title} is on ${here.split(" › ")[0]}, but only people with ${d.perm.label} see it.`,
    };
  }
  const sectionId: SectionId | undefined = d.section ?? (d.key === "billing" ? "billing" : undefined);
  if (sectionId && !sectionVisible(sectionId, gates)) {
    if ((sectionId === "money-categories" || sectionId === "opening-balance") && !gates.hasTreasury) {
      const page = pageName("Treasury", org.vocabulary);
      return {
        pattern: `nav-off:${d.key}`,
        verdict: `*${title}* comes with ${page}, which is switched off for your chapter.`,
        rows: [],
        text: `${title} comes with ${page}, which is switched off for your chapter.`,
      };
    }
    const who = SECTION_PERM[sectionId] ?? "the Manage settings permission";
    return {
      pattern: `nav-locked:${d.key}`,
      verdict: `*${title}* is in ${here}, but it needs ${who}.`,
      rows: [],
      text: `${title} is in ${here.replace(/ › /g, " → ")}, but it needs ${who}.`,
    };
  }

  return {
    pattern: `nav:${d.key}`,
    verdict: crumbs.length > 1 ? `It's in *${here}*.` : `It's the *${here}* page.`,
    rows: [{ kind: "generic", title, ...(subtitleFor(d) ? { subtitle: subtitleFor(d) } : {}), screen: d.key }],
    text: here.replace(/ › /g, " → "),
  };
}

/** Every destination key, for the coverage test. */
export const NAV_DESTINATION_KEYS: ScreenKey[] = DESTINATIONS.map(d => d.key);
