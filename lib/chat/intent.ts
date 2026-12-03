// The intent line and the guessed chips the working line shows before the
// model has named a single tool. Shared by the web widget and the phone app
// (it is in the mobile import whitelist), so it must stay pure: no imports
// beyond types, no DOM, no React.
//
// WHY THIS EXISTS. Between `open` and the first tool-call delta the model is
// spending reasoning tokens, and nothing is on the wire — the longest single
// stretch of a request, and the one the mock never had (its plan was authored
// up front). We fill it with a keyword guess at the records the question is
// about, rendered PENDING so it reads as "expected", never as "found".
//
// HONESTY RULES — the guess must never be able to masquerade as a result:
//   • provisional rows are always `pending`; they never spin and never post a
//     finding, because we have not read anything yet;
//   • the moment the model names a real tool they are reconciled by source and
//     the leftovers are dropped (ChatWidget / the app's thread.ts on step_start);
//   • they are stripped before the trace is persisted, so the audit record only
//     ever contains records actually consulted;
//   • no keyword match means NO rows. A blank ledger under the intent line is
//     the correct answer when we genuinely can't tell.
//
// Verbs and sources are copied from TOOL_UI (lib/ai-tools.ts) so a guess that
// turns out right lines up exactly with the real step that replaces it.

/** A step as both clients hold it. Each client's own step type matches this shape. */
export interface ChatStep {
  id: string;
  verb: string;
  source?: string;
  status: "pending" | "active" | "done";
  finding?: string;
  /** A keyword guess shown while the model decides. Never persisted. */
  provisional?: boolean;
}

interface Guess {
  /** Substrings that put the question in this subject. */
  match: string[];
  /** Serif italic line above the ledger — describes the QUESTION, not the answer. */
  intent: string;
  /** Up to two records we'd expect to read, as {verb, source} from TOOL_UI. */
  plan: Array<{ verb: string; source: string }>;
}

const ROSTER = { verb: "Reading the roster", source: "Roster" };
const ATTENDANCE = { verb: "Pulling attendance", source: "Attendance" };
const TREASURY = { verb: "Reading the treasury", source: "Treasury" };
const LEDGER = { verb: "Summing the ledger", source: "Treasury · ledger" };
const BUDGET = { verb: "Opening the budget", source: "Budget" };
const TIMELINE = { verb: "Checking deadlines", source: "Timeline" };
const EVENTS = { verb: "Scanning the calendar", source: "Events" };

// Ordered — first match wins, so put the specific subjects above the general.
const GUESSES: Guess[] = [
  // Self-service asks — above dues/attendance, whose keywords ("paid", "missed") they share.
  { match: ["reimburse", "pay me back"], intent: "Drafting your reimbursement…", plan: [] },
  { match: ["excuse", "can t make", "cant make", "won t make"], intent: "Finding the event…", plan: [EVENTS] },
  { match: ["dues", "due", "owe", "paid", "payment"], intent: "Reading the chapter's dues…", plan: [ROSTER] },
  { match: ["attendance", "attend", "missed", "absent", "showed up"], intent: "Cross-checking attendance…", plan: [ATTENDANCE, ROSTER] },
  { match: ["budget", "spent", "spending", "expense"], intent: "Opening the books…", plan: [BUDGET, LEDGER] },
  { match: ["treasury", "balance", "money", "funds", "cash"], intent: "Reading the books…", plan: [TREASURY, LEDGER] },
  { match: ["deadline", "due date", "overdue"], intent: "Checking the timeline…", plan: [TIMELINE] },
  { match: ["event", "calendar", "schedule", "happening", "agenda", "this week", "next week"], intent: "Scanning what's coming up…", plan: [EVENTS, TIMELINE] },
  { match: ["gpa", "grade", "academic", "service hour", "service hours"], intent: "Reading the roster…", plan: [ROSTER] },
  { match: ["roster", "member", "brother", "who is", "who's"], intent: "Reading the roster…", plan: [ROSTER] },
  { match: ["officer", "role", "president", "treasurer"], intent: "Checking who holds what…", plan: [] },
];

const DEFAULT_INTENT = "Searching the records…";

function normalize(question: string): string {
  return question.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function guessFor(question: string): Guess | null {
  const q = normalize(question);
  if (!q) return null;
  return GUESSES.find(g => g.match.some(term => q.includes(term))) ?? null;
}

/** The serif line above the ledger. Describes the question, so it can't be wrong. */
export function intentFor(question: string): string {
  return guessFor(question)?.intent ?? DEFAULT_INTENT;
}

/**
 * The spans of the question the guess keyed on, as [start, end) offsets into
 * the ORIGINAL text, widened to whole words — so the user's own bubble can
 * mark what we think the question is about while the turn is live.
 *
 * Only the winning guess's terms, because those are the only words that
 * actually shaped anything on screen. No match → [] and nothing is marked.
 */
export function keywordsFor(question: string): Array<[number, number]> {
  const guess = guessFor(question);
  if (!guess) return [];
  // Rebuild normalize()'s output alongside a map back to source offsets.
  let norm = "";
  const at: number[] = [];
  let gap = true;
  for (let i = 0; i < question.length; i++) {
    const ch = question.charAt(i).toLowerCase();
    if (/[a-z0-9]/.test(ch)) { norm += ch; at.push(i); gap = false; }
    else if (!gap) { norm += " "; at.push(i); gap = true; }
  }
  const word = /[\p{L}\p{N}'’]/u;
  const spans: Array<[number, number]> = [];
  for (const term of guess.match) {
    let from = 0;
    for (let hit = norm.indexOf(term, from); hit !== -1; hit = norm.indexOf(term, from)) {
      let s = at[hit] ?? 0;
      let e = (at[hit + term.length - 1] ?? s) + 1;
      while (s > 0 && word.test(question.charAt(s - 1))) s--;
      while (e < question.length && word.test(question.charAt(e))) e++;
      spans.push([s, e]);
      from = hit + term.length;
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const sp of spans) {
    const last = merged[merged.length - 1];
    if (last && sp[0] <= last[1]) last[1] = Math.max(last[1], sp[1]);
    else merged.push([sp[0], sp[1]]);
  }
  return merged;
}

/**
 * Pending rows to show while the model decides. Empty when we can't tell —
 * an empty ledger is better than an invented one.
 */
export function planFor(question: string): ChatStep[] {
  const guess = guessFor(question);
  if (!guess) return [];
  return guess.plan.map((p, i) => ({
    id: `guess:${i}`,
    verb: p.verb,
    source: p.source,
    status: "pending" as const,
    provisional: true,
  }));
}

/**
 * Fold a real step into a provisional plan. A guess that named the same record
 * is REPLACED in place (the row keeps its position, so nothing jumps); anything
 * else appends. Called for every `step` event.
 */
export function reconcileStep<T extends ChatStep>(steps: T[], incoming: T): T[] {
  const hit = steps.findIndex(s => s.provisional && s.source === incoming.source);
  if (hit === -1) return [...steps, incoming];
  const next = [...steps];
  next[hit] = incoming;
  return next;
}

/** Drop any guess the model didn't corroborate. Called once the batch is known. */
export function dropProvisional<T extends ChatStep>(steps: T[]): T[] {
  return steps.filter(s => !s.provisional);
}

/**
 * Freeze the ledger for the record, once the turn is over one way or another.
 * Guesses and steps that were named but never ran are removed (neither is
 * something we consulted); anything still spinning is settled, so a trace can
 * never rehydrate with a node that will never resolve.
 *
 * Returns the SAME array when nothing needs changing — this runs on every prose
 * delta, and a fresh array each time would rerender the thread per token.
 */
export function settleLedger<T extends ChatStep>(steps: T[] | undefined): T[] {
  if (!steps || steps.length === 0) return steps ?? [];
  const keep = steps.filter(s => !s.provisional && s.status !== "pending");
  const changed = keep.length !== steps.length || keep.some(s => s.status !== "done");
  if (!changed) return steps;
  return keep.map(s => (s.status === "done" ? s : { ...s, status: "done" as const }));
}

/**
 * Freeze the ledger of a turn that was cut off (Stop, a dropped connection).
 * Unlike settleLedger, a step that was still running is DROPPED rather than
 * settled: it never returned, so the trace mustn't list it as read. The slip
 * names the record it broke on.
 */
export function settleHalted<T extends ChatStep>(steps: T[] | undefined): T[] {
  return (steps ?? []).filter(s => !s.provisional && s.status === "done");
}
