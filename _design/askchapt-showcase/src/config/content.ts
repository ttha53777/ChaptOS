// ─────────────────────────────────────────────────────────────────────────────
// CONTENT: every word and number on screen. All of it is fictional: no real
// members or orgs from the database.
//
// The status lines, chip labels, card titles, button labels and settled
// messages are copied from the product, so a beat only shows what Ask Chapt
// really does:
//   verbs / chips  → lib/ai-tools.ts TOOL_UI (e.g. list_calendar_events =
//                    "Scanning the calendar" · chip "Events")
//   settled lines  → lib/chat/working-status.ts statusFor()
//   writ card      → lib/ai-tools.ts proposeSubmitExcuse() rows + WritCard.tsx
//   approved text  → ChatWidget.tsx APPROVED_TEXT.excuse
//   slip           → ChatWidget.tsx "Drafted, not sent." slip
// ─────────────────────────────────────────────────────────────────────────────

import { C } from "./theme";

// ── 1. The collapse ──────────────────────────────────────────────────────────
export const GROUP_CHAT = "E-Board GC";
export const BANNERS: { sender: string; text: string }[] = [
  { sender: "Kayla", text: "is practice mandatory tonight??" },
  { sender: "Marcus", text: "when are dues due again 😭" },
  { sender: "Dev", text: "where's the form for the gala?" },
  { sender: "Kayla", text: "who's posting on insta" },
  { sender: "Ari", text: "sorry to bother you but" },
  { sender: "Marcus", text: "is practice mandatory tonight" },
  { sender: "Dev", text: "hello??" },
  { sender: "Lena", text: "wait which room is it in" },
  { sender: "Ari", text: "can someone check the budget" },
];
/** The stacked "more" pills at the end of the flood. */
export const BANNER_OVERFLOW = ["+38", "+99"];
export const COLLAPSE_PLACEHOLDER = "Ask the chapter anything…"; // the real phone placeholder

// ── 2. Title card ────────────────────────────────────────────────────────────
export const TITLE_LINE = "You didn't join your org to be its search engine.";
/** Words in TITLE_LINE that get the paper highlighter swipe. */
export const TITLE_MARK = ["search", "engine."];
/** The product is spelled "Ask Chapt" everywhere in the app (the sheet's title, the launcher). */
export const TITLE_MEET = { lead: "Meet", name: "Ask Chapt." };

// ── 3. The showcase ──────────────────────────────────────────────────────────
export const SHEET_TITLE = "Ask Chapt";
export const PLACEHOLDER = "Ask a follow-up…"; // the thread composer's real placeholder

export type Asker = { name: string; org: string; initial: string; tone: string; toneInk: string };

export const ASKERS = {
  jordan: { name: "Jordan", org: "Dance Team", initial: "J", tone: C.peach, toneInk: C.peachInk },
  alex: { name: "Alex", org: "Student Government", initial: "A", tone: C.lilac, toneInk: C.lilacInk },
  sam: { name: "Sam", org: "Debate Society", initial: "S", tone: C.sky, toneInk: C.skyInk },
  taylor: { name: "Taylor", org: "Treasurer, Club Soccer", initial: "T", tone: C.mint, toneInk: C.mintInk },
} satisfies Record<string, Asker>;

/** A working-line chip: one record the turn reads (chipsFor() in working-status.ts). */
export type ChipSpec = { label: string; verb: string; finding: string };

// a. Quick answer: list_calendar_events + get_brother_attendance
export const JORDAN = {
  prompt: "Is practice mandatory tonight?",
  chips: [
    { label: "Events", verb: "Scanning the calendar", finding: "1 event" },
    { label: "Attendance", verb: "Checking attendance", finding: "1 of 8 missed" },
  ] satisfies ChipSpec[],
  /** *word* = the highlighted key figure (compose_answer wraps it in asterisks). */
  verdict: "Yes. Tonight's practice is *mandatory*.",
  event: { dow: "Tue", day: "14", title: "Practice", sub: "7:00 PM · Studio B", tag: "Mandatory" },
  attendance: { title: "Your attendance", sub: "Missed 1 of 8 this semester", val: "88%" },
  settled: "Read 2 records in 0.9s",
};

// b. Remembers context: search_meeting_notes → quote shape, then a follow-up in the same thread
export const ALEX = {
  prompt: "What did we decide about the spring gala?",
  chips: [{ label: "Chapter · minutes", verb: "Reading meeting notes", finding: "1 meeting" }] satisfies ChipSpec[],
  verdict: "You voted for *The Grand Hall* on April 18.",
  quote: {
    meeting: "General Meeting",
    date: "Tue, Mar 3",
    text: "Spring Gala moves to The Grand Hall, April 18, capped at $4,000. Passed 14–3.",
  },
  settled: "Read 1 record in 0.6s",
  followUp: "who's handling the venue?",
  followChips: [{ label: "Chapter · minutes", verb: "Reading meeting notes", finding: "1 meeting" }] satisfies ChipSpec[],
  followVerdict: "*Priya*, due Friday.",
  item: { text: "Book The Grand Hall", owner: "Priya Shah", due: "Due Fri, Mar 6" },
  followSettled: "Read 1 record in 0.4s",
};

// c. Takes action: propose_submit_excuse → the writ card, approved by the user
export const SAM = {
  prompt: "Excuse me from Thursday's meeting, I have an exam.",
  drafting: "Drafting your excuse", // TOOL_UI.propose_submit_excuse.verb
  writ: {
    tag: "Proposal",
    title: "Submit an excuse", // PROPOSAL_META.propose_submit_excuse.title
    rows: [
      { k: "Event", v: "Weekly Meeting" },
      { k: "Date", v: "Thu, Mar 5", em: true },
      { k: "Reason", v: "I have an exam" },
      { k: "Review", v: "Pending officer review" },
    ],
    perm: ["Only affects ", "your own", " record"] as const,
    approve: "Submit", // self-scope writs say Submit, not Approve
    discard: "Discard",
    busy: "Submitting…",
    done: "Submitted — your excuse is filed.",
    stamp: "7:42 PM · Sam",
    rubber: "Filed",
  },
  slip: { title: "Drafted, not sent.", body: "Nothing changes until you approve the card above." },
  settled: "Answered in 0.8s",
};

// d. Pulls everything together: sum_transactions + get_budget + list_calendar_events in parallel → breakdown shape
export const TAYLOR = {
  prompt: "How's our budget looking for the rest of the semester?",
  chips: [
    { label: "Budget", verb: "Opening the budget", finding: "$6,400 pool" },
    { label: "Events", verb: "Scanning the calendar", finding: "2 events" },
    { label: "Treasury · ledger", verb: "Summing the ledger", finding: "net −$3,180" },
  ] satisfies ChipSpec[],
  verdict: "*$3,220* left, with two tournaments still ahead.",
  breakdown: {
    period: "Spring 2027",
    parts: [
      { label: "Travel", amount: 1420, budget: 1500, color: C.peach },
      { label: "Equipment", amount: 860, budget: 1800, color: C.sky },
      { label: "Tournaments", amount: 600, budget: 2200, color: C.mint },
      { label: "Social", amount: 300, budget: 900, color: C.butter },
    ],
    totalLabel: "Total spent",
  },
  settled: "Read 3 records in 1.0s",
};

// ── 4. The reveal grid: other orgs, other askers, all answered at once ───────
export const GRID: { asker: string; org: string; q: string; a: string; tone: string }[] = [
  { asker: "Mia", org: "A Cappella", q: "When's our next rehearsal?", a: "Thursday, *6:30 PM* in Hall C.", tone: C.rose },
  { asker: "Leo", org: "Robotics Club", q: "Who hasn't paid dues?", a: "*4 members* still owe dues.", tone: C.butter },
  { asker: "Nia", org: "Habitat Chapter", q: "How many service hours do I have?", a: "You've logged *12.5 hours*.", tone: C.mint },
  { asker: "Omar", org: "Model UN", q: "What did we decide about travel?", a: "Two cars, leaving *8 AM* Friday.", tone: C.sky },
  { asker: "Zoe", org: "Ski & Board", q: "What's our balance?", a: "*$2,410* on hand.", tone: C.lilac },
  { asker: "Ravi", org: "Hackathon Org", q: "Who missed the last meeting?", a: "*3 people* missed Tuesday.", tone: C.peach },
  { asker: "Ivy", org: "Film Society", q: "Log my 2 hours at the food bank", a: "Drafted. *Submit* to log it.", tone: C.mint },
  { asker: "Ben", org: "Ultimate Frisbee", q: "Any deadlines this week?", a: "*2 deadlines*, both Friday.", tone: C.butter },
  { asker: "Ana", org: "Pre-Med Society", q: "Where did our money go?", a: "Mostly *events*, 61% of spend.", tone: C.rose },
  { asker: "Kai", org: "Climbing Club", q: "Is the trip mandatory?", a: "No, it's *optional*.", tone: C.sky },
  { asker: "Elle", org: "Dance Marathon", q: "Who's posting on insta this week?", a: "*Rae* has Wednesday's post.", tone: C.lilac },
  { asker: "Sol", org: "Chess Club", q: "What's on this week?", a: "*3 events*, starting Monday.", tone: C.peach },
];
