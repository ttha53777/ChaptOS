/**
 * Seed "Oozma Kappa" — a fully populated demo chapter for customer demos.
 *
 * Usage:
 *   npx tsx scripts/seed-demo-oozma.ts <founder-email>
 *
 * The founder is the EXISTING account with that email: they become President
 * (org admin) of the new org through provisionOrg, the same path /create uses,
 * so they can sign in and land straight in it. Everyone else is an accountless
 * roster member (no authUserId) — they show on every page but can't sign in.
 *
 * Refuses to run if the slug already exists. To start over, delete the org from
 * Settings → Danger zone (deleteOrg hand-orders the cascade) and re-run.
 *
 * Data is deterministic (seeded RNG) and anchored to TODAY so the dashboard has
 * a believable past (Aug 24 → today) and a busy next six weeks.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { randomBytes, randomUUID } from "node:crypto";

const SLUG = "oozma-kappa";
const NAME = "Oozma Kappa";
const TZ = "America/New_York";
const TODAY = "2026-10-17";
const TERM = { label: "FA26", startDate: "2026-08-24", endDate: "2026-12-18" };
const DUES = 450;

const founderEmail = process.argv[2];
if (!founderEmail) {
  console.error("Usage: npx tsx scripts/seed-demo-oozma.ts <founder-email>");
  process.exit(1);
}

// ── Deterministic RNG ────────────────────────────────────────────────────────
let seed = 0x0ba5e;
function rand() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;
const round2 = (n: number) => Math.round(n * 100) / 100;
const cents = (n: number) => BigInt(Math.round(n * 100));
const at = (date: string, hhmm = "12:00") => new Date(`${date}T${hhmm}:00-04:00`);

// ── Roster ───────────────────────────────────────────────────────────────────
// `role` = officer title (matches a Role row below), `rel` = how reliably they
// show up, `paid` = share of the $450 dues paid so far.
type M = { name: string; role?: string; year: string; major: string; gpa: number; rel: number; paid: number; email?: string };
const ROSTER: M[] = [
  { name: "Mike Wazowski",       role: "Vice President", year: "Junior",    major: "Scaring",            gpa: 3.94, rel: 1.00, paid: 1 },
  { name: "James P. Sullivan",   role: "Rush Chair",     year: "Junior",    major: "Scaring",            gpa: 2.71, rel: 0.85, paid: 1 },
  { name: "Scott Squibbles",     role: "Secretary",      year: "Sophomore", major: "Undeclared",         gpa: 3.42, rel: 0.97, paid: 1 },
  { name: "Don Carlton",         role: "Treasurer",      year: "Senior",    major: "Business",           gpa: 3.18, rel: 0.95, paid: 1 },
  { name: "Terri Perry",         role: "Service Chair",  year: "Senior",    major: "Modern Dance",       gpa: 3.55, rel: 0.92, paid: 1 },
  { name: "Terry Perry",         role: "Social",         year: "Senior",    major: "Modern Dance",       gpa: 3.21, rel: 0.90, paid: 1 },
  { name: "Art",                 role: "PR",             year: "Junior",    major: "New Age Philosophy", gpa: 2.88, rel: 0.80, paid: 0.5 },
  { name: "Marcus Bell",        year: "Junior",    major: "Scream Engineering", gpa: 3.61, rel: 0.93, paid: 1 },
  { name: "Diego Ramirez",      year: "Sophomore", major: "Door Technology",    gpa: 3.08, rel: 0.88, paid: 1 },
  { name: "Kenji Watanabe",     year: "Junior",    major: "Scream Engineering", gpa: 3.77, rel: 0.95, paid: 1 },
  { name: "Jordan Hayes",       year: "Senior",    major: "Business",           gpa: 2.94, rel: 0.70, paid: 0 },
  { name: "Ethan Brooks",       year: "Freshman",  major: "Scaring",            gpa: 3.33, rel: 0.96, paid: 1 },
  { name: "Owen Patel",         year: "Sophomore", major: "Scare Canister Design", gpa: 3.86, rel: 0.98, paid: 1 },
  { name: "Caleb Nguyen",       year: "Junior",    major: "Door Technology",    gpa: 3.12, rel: 0.84, paid: 1 },
  { name: "Isaiah Thompson",    year: "Senior",    major: "Monster History",    gpa: 2.38, rel: 0.55, paid: 0.25 },
  { name: "Lucas Moreno",       year: "Freshman",  major: "Undeclared",         gpa: 3.05, rel: 0.90, paid: 1 },
  { name: "Nathan Cho",         year: "Sophomore", major: "Scream Engineering", gpa: 3.68, rel: 0.94, paid: 1 },
  { name: "Elijah Grant",       year: "Junior",    major: "Business",           gpa: 2.82, rel: 0.78, paid: 0.5 },
  { name: "Mateo Silva",        year: "Freshman",  major: "Scaring",            gpa: 3.27, rel: 0.91, paid: 1 },
  { name: "Ryan O'Connell",     year: "Senior",    major: "Monster History",    gpa: 3.01, rel: 0.82, paid: 1 },
  { name: "Samuel Okafor",      year: "Junior",    major: "Scare Canister Design", gpa: 3.72, rel: 0.97, paid: 1 },
  { name: "Tyler Bennett",      year: "Sophomore", major: "Business",           gpa: 2.56, rel: 0.62, paid: 0 },
  { name: "Aiden Park",         year: "Freshman",  major: "Door Technology",    gpa: 3.49, rel: 0.93, paid: 1 },
  { name: "Gabriel Torres",     year: "Junior",    major: "Scaring",            gpa: 3.15, rel: 0.87, paid: 1 },
  { name: "Henry Walsh",        year: "Senior",    major: "Monster History",    gpa: 2.97, rel: 0.74, paid: 0.5 },
  { name: "Jalen Carter",       year: "Sophomore", major: "Scream Engineering", gpa: 3.36, rel: 0.89, paid: 1 },
  { name: "Leo Fischer",        year: "Freshman",  major: "Undeclared",         gpa: 3.58, rel: 0.95, paid: 1 },
  { name: "Miles Robinson",     year: "Junior",    major: "Business",           gpa: 3.09, rel: 0.86, paid: 1 },
  { name: "Omar Haddad",        year: "Sophomore", major: "Door Technology",    gpa: 3.44, rel: 0.92, paid: 1 },
  { name: "Preston Hale",       year: "Senior",    major: "Scaring",            gpa: 2.69, rel: 0.68, paid: 0.25 },
  { name: "Rafael Costa",       year: "Freshman",  major: "Scare Canister Design", gpa: 3.22, rel: 0.90, paid: 1 },
  { name: "Sebastian Lin",      year: "Junior",    major: "Scream Engineering", gpa: 3.81, rel: 0.99, paid: 1 },
  { name: "Theo Marshall",      year: "Sophomore", major: "Monster History",    gpa: 3.03, rel: 0.83, paid: 1 },
  { name: "Victor Alvarez",     year: "Freshman",  major: "Business",           gpa: 2.91, rel: 0.80, paid: 0.5 },
  { name: "Wesley Kim",         year: "Junior",    major: "Scaring",            gpa: 3.47, rel: 0.91, paid: 1 },
];
const ABROAD = "Kenji Watanabe"; // exempt from attendance this term

const EXTRA_ROLES = [
  { name: "Vice President", color: "#8B5CF6", rank: 60, permissions: ["MANAGE_EVENTS", "MANAGE_ATTENDANCE", "MANAGE_BROTHERS", "MANAGE_TASKS", "MANAGE_POLLS"] },
  { name: "Secretary",      color: "#64748B", rank: 50, permissions: ["MANAGE_ANNOUNCEMENTS", "MANAGE_DOCS", "MANAGE_TASKS", "MANAGE_ATTENDANCE"] },
  { name: "Service Chair",  color: "#14B8A6", rank: 50, permissions: ["MANAGE_SERVICE", "MANAGE_EVENTS"] },
  { name: "Rush Chair",     color: "#EF4444", rank: 50, permissions: ["MANAGE_BROTHERS", "MANAGE_EVENTS"] },
] as const;

// ── Chapter meetings ─────────────────────────────────────────────────────────
const MEETINGS = ["2026-08-31", "2026-09-14", "2026-09-21", "2026-09-28", "2026-10-05", "2026-10-12",
                  "2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-30", "2026-12-07"];
const MEETING_LOC = "Squibbles House — Living Room";

const AGENDA = `## Call to order
• Roll call
• Approve last week's minutes

## Officer reports
• President
• Vice President
• Treasurer
• Social
• Service

## Old business

## New business

## Announcements
[ ] Next meeting: {{meeting_date}}`;

const MINUTES: Record<string, { body: string; gist: string; decisions: string[]; actions: { text: string; owner: string | null; due: string | null; done: boolean }[] }> = {
  "2026-09-28": {
    body: `## Officer reports
• Treasurer (Don): 24 of 35 brothers paid in full. Reminder that dues close Oct 31.
• Social (Terry): Glow Scare Party with PNK locked for Oct 3. Need 6 brothers on door.
• Service (Terri): Food bank shift went great — 41 hours logged.

## New business
• Mike proposed a weekly Scaring 101 study hall before midterms. Passed 29–2.
• Squishy's mom offered the basement for the brotherhood retreat if Tahoe falls through.

## Action items
[ ] Terry to post the door sign-up sheet
[ ] Mike to book Library 204 for study hall`,
    gist: "Dues are at 24/35 paid, the Glow Scare Party with PNK is locked for Oct 3, and the chapter approved a weekly study hall before midterms.",
    decisions: ["Weekly Scaring 101 study hall approved (29–2)", "Squibbles basement is the retreat fallback"],
    actions: [
      { text: "Post the door sign-up sheet for the Glow Scare Party", owner: "Terry Perry", due: "2026-09-30", done: true },
      { text: "Book Library 204 for study hall", owner: "Mike Wazowski", due: "2026-10-02", done: true },
    ],
  },
  "2026-10-05": {
    body: `## Officer reports
• Social (Terry): Glow Scare Party — 240 through the door, $1,860 at the door. Best party in chapter history.
• Treasurer (Don): Party spend came in at $690, under budget.
• PR (Art): Reel hit 12k views. Art would like a ring light.

## New business
• Homecoming tailgate with Jaws Theta Chi on Oct 24 — vote passed.
• Fall Formal venue poll goes out this week.

## Action items
[ ] Art to post the Homecoming tailgate flyer
[ ] Don to send a dues reminder to everyone with a balance`,
    gist: "The Glow Scare Party drew 240 people and $1,860 at the door under budget; the chapter voted in a Homecoming tailgate with Jaws Theta Chi.",
    decisions: ["Homecoming tailgate with Jaws Theta Chi on Oct 24", "Fall Formal venue goes to a chapter poll"],
    actions: [
      { text: "Post the Homecoming tailgate flyer", owner: "Art", due: "2026-10-20", done: false },
      { text: "Send dues reminder to brothers with a balance", owner: "Don Carlton", due: "2026-10-09", done: true },
    ],
  },
  "2026-10-12": {
    body: `## Officer reports
• Vice President (Mike): Midterm study hall averaged 14 brothers a night.
• Service (Terri): Campus cleanup with Fear Tech logged 30 hours. Kids' Halloween Carnival needs 10 volunteers.
• Treasurer (Don): $2,475 in dues still outstanding across 8 brothers.

## New business
• Monster Mash (Oct 31) wristbands at next meeting. Collab with Python Nu Kappa confirmed.
• Rush Chair (Sulley) wants a spring rush budget proposal by Nov 9.

## Action items
[ ] Sulley to draft spring rush budget
[ ] Terri to fill the Kids' Carnival volunteer sheet
[ ] Everyone: finish risk management training by Oct 30`,
    gist: "Study hall is working, $2,475 in dues is still outstanding, and Monster Mash with PNK is confirmed for Oct 31.",
    decisions: ["Monster Mash on Oct 31 with Python Nu Kappa", "Spring rush budget due Nov 9"],
    actions: [
      { text: "Draft the spring rush budget", owner: "James P. Sullivan", due: "2026-11-09", done: false },
      { text: "Fill the Kids' Carnival volunteer sheet", owner: "Terri Perry", due: "2026-10-23", done: false },
      { text: "Finish risk management training", owner: null, due: "2026-10-30", done: false },
    ],
  },
};

async function main() {
  const { prismaPrivileged: p } = await import("../lib/prisma-privileged");
  const { provisionOrg } = await import("../lib/services/org-service");
  const { db } = await import("../lib/db");
  const { recalcBrotherAttendance } = await import("../lib/attendance");
  const { recalcBrothersServiceHours } = await import("../lib/service-hours");
  const { PERMISSIONS } = await import("../lib/permissions");
  const permissionBits = (names: readonly (keyof typeof PERMISSIONS)[]) => names.reduce((a, n) => a | PERMISSIONS[n], 0);
  const { wallTimeToInstant, scheduleTime } = await import("../lib/calendar-feed/schedule");
  const { meetingSummaryMarkdown } = await import("../lib/meeting-summary");
  const { tierForCount } = await import("../lib/billing/tiers");
  type Schedule = import("../lib/calendar-feed/schedule").Schedule;

  const founder = await p.brother.findFirst({ where: { email: founderEmail }, select: { id: true, name: true, authUserId: true, email: true } });
  if (!founder?.authUserId) throw new Error(`No signed-up account with email ${founderEmail}`);
  const created = at("2026-08-20", "10:00");
  const ids = new Map<string, number>([[founder.name, founder.id]]);

  // Resume: an earlier run that died after the roster leaves the org and members
  // in place but no calendar. Pick up from there instead of starting over.
  const existing = await p.organization.findUnique({ where: { slug: SLUG }, select: { id: true } });
  let orgId: number;
  if (existing) {
    if (await p.calendarEvent.count({ where: { organizationId: existing.id } }) > 0) {
      throw new Error(`Org "${SLUG}" is already seeded — delete it first if you want a fresh copy.`);
    }
    orgId = existing.id;
    const rows = await p.membership.findMany({ where: { organizationId: orgId }, select: { brotherId: true, name: true } });
    for (const r of rows) if (r.brotherId !== founder.id && r.name) ids.set(r.name, r.brotherId);
    if (ids.size !== ROSTER.length + 1) throw new Error(`Partial roster (${ids.size} members) — delete the org and re-run.`);
    console.log(`Resuming org #${orgId} (${SLUG})`);
  } else {
    // ── 1. Provision through the real path ──────────────────────────────────
    ({ organizationId: orgId } = await provisionOrg({
      name: NAME, slug: SLUG, orgType: "fraternity", founderName: founder.name,
      blueprint: {
        enabledWorkflows: ["members", "events", "attendance", "finance", "parties", "service", "communications", "docs", "tasks", "meetings", "operations"],
        term: TERM,
        metrics: { builtins: { attendance: true, gpa: true, duesOwed: true, serviceHours: true }, custom: [{ name: "Scare Points", unit: "pts" }] },
      },
    }, founder.authUserId, founder.email));
    console.log(`Provisioned org #${orgId} (${SLUG})`);
  }

  const semester = await p.semester.findFirstOrThrow({ where: { organizationId: orgId, isActive: true } });
  await p.organization.update({ where: { id: orgId }, data: { timeZone: TZ, createdAt: created } });
  await p.organizationConfig.update({
    where: { organizationId: orgId },
    data: {
      instagramHandle: "oozmakappa_mu",
      openingBalance: 4215, openingBalanceCents: cents(4215),
      customMemberFields: [
        { id: "year",  label: "Class year", type: "select", required: false, showOnRoster: true, rosterOrder: 0, options: ["Freshman", "Sophomore", "Junior", "Senior"] },
        { id: "major", label: "Major",      type: "text",   required: false, showOnRoster: true, rosterOrder: 1 },
      ],
    },
  });

  if (!existing) {
    // ── 2. Roles ────────────────────────────────────────────────────────────
    for (const r of EXTRA_ROLES) {
      await p.role.create({ data: { organizationId: orgId, name: r.name, color: r.color, rank: r.rank, permissions: permissionBits([...r.permissions]), isSystem: false } });
    }
  }
  const roles = await p.role.findMany({ where: { organizationId: orgId } });
  const roleId = (name: string) => roles.find(r => r.name === name)!.id;

  if (!existing) {
    // ── 3. Members ──────────────────────────────────────────────────────────
    await p.membership.update({
      where: { brotherId_organizationId: { brotherId: founder.id, organizationId: orgId } },
      data: { joinedAt: created, gpa: 3.62, customFields: { year: "Senior", major: "Scream Engineering" } },
    });
    for (const [i, m] of ROSTER.entries()) {
      const b = await p.brother.create({ data: { organizationId: orgId, name: m.name } });
      ids.set(m.name, b.id);
      await p.membership.create({
        data: {
          brotherId: b.id, organizationId: orgId, name: m.name, role: m.role ?? "Brother",
          gpa: m.gpa, duesOwed: 0, joinedAt: new Date(created.getTime() + (i + 1) * 3600_000),
          customFields: { year: m.year, major: m.major },
        },
      });
      if (m.role) await p.brotherRole.create({ data: { brotherId: b.id, roleId: roleId(m.role), organizationId: orgId } });
    }
  }
  const id = (name: string) => ids.get(name)!;
  const memberIds = [...ids.values()];
  const everyone: { name: string; rel: number; paid: number }[] = [{ name: founder.name, rel: 0.98, paid: 1 }, ...ROSTER];
  console.log(`Roster: ${memberIds.length} members`);

  // ── 4. Calendar helpers ───────────────────────────────────────────────────
  const timed = (date: string, start: string, end?: string): Schedule => ({
    kind: "timed", timeZone: TZ,
    start: wallTimeToInstant(`${date}T${start}`, TZ),
    ...(end ? { end: wallTimeToInstant(`${date}T${end}`, TZ) } : {}),
  });
  const ev = (o: { title: string; date: string; start?: string; end?: string; category: string; mandatory?: boolean; location?: string; description?: string; notesSeed?: string; agendaTemplateId?: number }) => {
    const schedule = o.start ? timed(o.date, o.start, o.end) : null;
    return p.calendarEvent.create({
      data: {
        organizationId: orgId, title: o.title, date: o.date, category: o.category,
        time: schedule ? scheduleTime(schedule) : null, schedule: schedule ?? undefined,
        mandatory: o.mandatory ?? false, location: o.location ?? null, description: o.description ?? null,
        notesSeed: o.notesSeed ?? null, agendaTemplateId: o.agendaTemplateId ?? null,
      },
    });
  };

  // ── 5. Chapter meetings + minutes + attendance ────────────────────────────
  await p.agendaTemplate.deleteMany({ where: { organizationId: orgId } });
  const template = await p.agendaTemplate.create({
    data: { organizationId: orgId, name: "Weekly Chapter", description: "Monday night chapter, officer reports first.", category: "meetings", body: AGENDA, isDefault: true, createdById: founder.id },
  });
  const pastMeetings: { id: number; date: string }[] = [];
  for (const date of MEETINGS) {
    const m = MINUTES[date];
    const seedText = AGENDA.replace("{{meeting_date}}", "next Monday");
    const e = await ev({
      title: "Chapter Meeting", date, start: "19:00", end: "20:30", category: "chapter", mandatory: true, location: MEETING_LOC,
      agendaTemplateId: template.id,
      ...(date < TODAY ? { description: m?.body } : { description: seedText, notesSeed: seedText }),
    });
    if (m) {
      const data = {
        gist: m.gist, decisions: m.decisions,
        actions: m.actions.map((a, i) => ({ id: `a${i + 1}`, text: a.text, owner: a.owner ?? null, brotherId: a.owner ? ids.get(a.owner) ?? null : null, due: a.due, done: a.done })),
      };
      await p.calendarEvent.update({ where: { id: e.id }, data: { notesSummaryData: data, notesSummary: meetingSummaryMarkdown(data), notesSummaryAt: at(date, "21:00"), notesUpdatedAt: at(date, "20:45") } });
    }
    if (date < TODAY) pastMeetings.push({ id: e.id, date });
  }

  const records: { calendarEventId: number; brotherId: number; semesterId: number; attended: boolean; loggedAt: Date }[] = [];
  const excuses: { calendarEventId: number; brotherId: number; semesterId: number; reason: string; status: string; submittedAt: Date; decidedById?: number; decidedAt?: Date }[] = [];
  const REASONS = ["Midterm review session", "Family visit", "Lab ran late", "Sick — flu", "Work shift at the Scare Floor", "Away game with club soccer"];
  for (const mtg of pastMeetings) {
    for (const m of everyone) {
      if (m.name === ABROAD) continue;
      const attended = rand() < m.rel;
      records.push({ calendarEventId: mtg.id, brotherId: id(m.name), semesterId: semester.id, attended, loggedAt: at(mtg.date, "19:10") });
      if (!attended && rand() < 0.45) {
        const pending = mtg.date === "2026-10-12";
        excuses.push({
          calendarEventId: mtg.id, brotherId: id(m.name), semesterId: semester.id, reason: pick(REASONS),
          status: pending ? "pending" : "approved", submittedAt: at(mtg.date, "15:00"),
          ...(pending ? {} : { decidedById: id("Mike Wazowski"), decidedAt: at(mtg.date, "21:30") }),
        });
      }
    }
  }
  await p.attendanceRecord.createMany({ data: records });
  await p.attendanceExcuse.createMany({ data: excuses });
  await p.attendanceExemption.create({
    data: { organizationId: orgId, brotherId: id(ABROAD), semesterId: semester.id, reason: "abroad", note: "Exchange term at Fear Tech Tokyo", createdById: founder.id },
  });
  console.log(`Meetings: ${MEETINGS.length} (${records.length} roll entries, ${excuses.length} excuses)`);

  // ── 6. Parties ────────────────────────────────────────────────────────────
  const PARTIES = [
    { name: "Back to School Bash",  date: "2026-09-12", type: "Open",   theme: "Welcome back, monsters", collab: "",                   door: 1240, att: 186, exp: 520, notes: "Ran out of cups by 11. Buy double next time." },
    { name: "Glow Scare Party",     date: "2026-10-03", type: "Open",   theme: "Neon & black light",      collab: "Python Nu Kappa",    door: 1860, att: 240, exp: 690, notes: "Best party in chapter history. PNK wants a rematch." },
    { name: "Monster Mash",         date: "2026-10-31", type: "Open",   theme: "Halloween costume party", collab: "Python Nu Kappa",    door: 0,    att: 0,   exp: 0,   notes: "" },
    { name: "Fall Formal",          date: "2026-11-21", type: "Closed", theme: "A Night at Monstropolis", collab: "",                   door: 0,    att: 0,   exp: 0,   notes: "" },
  ];
  const partyEventIds: Record<string, number> = {};
  for (const x of PARTIES) {
    const e = await ev({ title: x.name, date: x.date, start: "21:00", end: "23:59", category: "party", location: x.type === "Closed" ? "Monstropolis Grand Hotel" : "Oozma Kappa House" });
    partyEventIds[x.name] = e.id;
    const done = x.date < TODAY;
    await p.partyEvent.create({
      data: {
        organizationId: orgId, attendanceEventId: e.id, name: x.name, date: x.date, partyType: x.type, theme: x.theme, collabOrg: x.collab,
        doorRevenue: x.door, attendance: x.att, expenses: x.exp, notes: x.notes, completed: done, completedAt: done ? at(x.date, "23:59") : null,
      },
    });
  }

  // ── 7. Service ────────────────────────────────────────────────────────────
  const SERVICE = [
    { title: "Monstropolis Food Bank Shift",      date: "2026-09-26", start: "09:00", end: "12:00", loc: "Monstropolis Food Bank", hours: 3,   share: 0.4 },
    { title: "Campus Cleanup with Fear Tech",     date: "2026-10-10", start: "10:00", end: "12:30", loc: "MU Quad",                hours: 2.5, share: 0.35 },
    { title: "Kids' Halloween Carnival",          date: "2026-10-25", start: "13:00", end: "17:00", loc: "Monstropolis Rec Center", hours: 4,  share: 0 },
    { title: "Habitat for Monsters Build",        date: "2026-11-14", start: "08:00", end: "14:00", loc: "Eastside Build Site",    hours: 6,   share: 0 },
  ];
  for (const s of SERVICE) {
    const e = await ev({ title: s.title, date: s.date, start: s.start, end: s.end, category: "service", location: s.loc });
    const se = await p.serviceEvent.create({ data: { organizationId: orgId, title: s.title, date: s.date, location: s.loc, calendarEventId: e.id } });
    const crew = everyone.filter(m => m.name !== ABROAD && rand() < s.share + (m.rel - 0.8));
    if (s.share > 0) {
      await p.serviceParticipation.createMany({ data: crew.map(m => ({ organizationId: orgId, serviceEventId: se.id, brotherId: id(m.name), hours: s.hours })) });
    }
  }

  // ── 8. Programming pipeline (social / fundraiser / programming) ───────────
  const PROG = [
    { title: "Rush Week: Scare Floor Open House", date: "2026-09-01", start: "18:00", cat: "programming", stage: "done",      owner: "James P. Sullivan", loc: "Oozma Kappa House",     spend: 34000, rating: 5, wrap: "62 rushees through the door, 9 bids extended, 8 accepted.", mandatory: true },
    { title: "Bid Day BBQ",                       date: "2026-09-06", start: "13:00", cat: "social",      stage: "done",      owner: "Terry Perry",       loc: "Squibbles Backyard",    spend: 21000, rating: 4, wrap: "New members loved it. Mrs. Squibbles' lemonade was the MVP." },
    { title: "Toxic Waste Car Wash",              date: "2026-09-19", start: "10:00", cat: "fundraiser",  stage: "done",      owner: "Don Carlton",       loc: "MU Parking Lot C",      spend: 4500,  rating: 4, wrap: "Raised $640. Hazmat suits were a hit on Instagram." },
    { title: "Scaring 101 Study Hall",            date: "2026-10-08", start: "19:00", cat: "programming", stage: "done",      owner: "Mike Wazowski",     loc: "Library Room 204",      spend: 3000,  rating: 5, wrap: "14 brothers a night on average. Keep it through finals." },
    { title: "Homecoming Tailgate",               date: "2026-10-24", start: "11:00", cat: "social",      stage: "confirmed", owner: "Terry Perry",       loc: "Stadium Lot B", collab: "Jaws Theta Chi", spend: 0 },
    { title: "Monsters, Inc. Alumni Career Night", date: "2026-11-05", start: "18:30", cat: "programming", stage: "confirmed", owner: "Mike Wazowski",    loc: "Student Union Ballroom", spend: 0, mandatory: true },
    { title: "Scream-a-thon",                     date: "2026-11-13", start: "12:00", cat: "fundraiser",  stage: "confirmed", owner: "Don Carlton",       loc: "MU Quad",               spend: 0 },
    { title: "Brotherhood Retreat",               date: "2026-11-07", cat: "social",      stage: "planning",  owner: "Scott Squibbles",   loc: "Lake Tahoe cabin (TBD)", spend: 0, note: "Cabin quote pending — Squibbles basement is the fallback." },
    { title: "Thanksgiving Potluck",              date: "2026-11-24", cat: "social",      stage: "planning",  owner: "Terri Perry",       loc: "Oozma Kappa House",     spend: 0 },
    { title: "Scare Games Rematch vs ROR",        cat: "social",      stage: "idea",      owner: "James P. Sullivan", spend: 0 },
    { title: "Paintball with HSS",                cat: "social",      stage: "idea",      owner: "Art",               spend: 0, collab: "Eta Hiss Hiss" },
    { title: "Resume Workshop",                   cat: "programming", stage: "idea",      owner: "Mike Wazowski",     spend: 0 },
  ] as { title: string; date?: string; start?: string; cat: string; stage: string; owner: string; loc?: string; collab?: string; spend: number; rating?: number; wrap?: string; mandatory?: boolean; note?: string }[];
  const progEvent: Record<string, number> = {};
  for (const x of PROG) {
    let calendarEventId: number | null = null;
    if (x.date && (x.stage === "done" || x.stage === "confirmed")) {
      const e = await ev({ title: x.collab ? `${x.title} w/ ${x.collab}` : x.title, date: x.date, start: x.start, category: x.cat, location: x.loc, mandatory: x.mandatory });
      calendarEventId = e.id;
      progEvent[x.title] = e.id;
    }
    const schedule = x.date && x.start ? timed(x.date, x.start) : null;
    await p.programmingEvent.create({
      data: {
        organizationId: orgId, calendarEventId, title: x.title, date: x.date ?? null, category: x.cat,
        location: x.loc ?? null, time: schedule ? scheduleTime(schedule) : null, schedule: schedule ?? undefined,
        stage: x.stage, status: x.stage === "done" ? "Complete" : "Upcoming", mandatory: x.mandatory ?? false,
        collabOrg: x.collab ?? "", spendingCents: x.spend, successRating: x.rating ?? null, wrapUpNotes: x.wrap ?? null,
        ownerBrotherId: id(x.owner), ownerNote: x.note ?? null,
      },
    });
  }
  // Rush open house was mandatory — fold it into the attendance history.
  const rushId = progEvent["Rush Week: Scare Floor Open House"]!;
  await p.attendanceRecord.createMany({
    data: everyone.filter(m => m.name !== ABROAD).map(m => ({ calendarEventId: rushId, brotherId: id(m.name), semesterId: semester.id, attended: rand() < m.rel + 0.05, loggedAt: at("2026-09-01", "18:15") })),
  });

  // ── 9. Treasury ───────────────────────────────────────────────────────────
  type Tx = { type: "income" | "expense"; category: string; amount: number; date: string; description: string; paymentMethod?: string; status?: string; brotherId?: number };
  const txs: Tx[] = [];
  const duesRows: { brotherId: number; amount: number; date: string; method: string; status: string }[] = [];
  const METHODS = ["Venmo", "Zelle", "Cash", "Check"];
  for (const m of everyone) {
    const bid = id(m.name);
    const paid = round2(DUES * m.paid);
    if (paid > 0) {
      const halves = m.paid === 1 && rand() < 0.3 ? [paid / 2, paid / 2] : [paid];
      for (const [i, amt] of halves.entries()) {
        const date = `2026-${i === 0 ? "09" : "10"}-${String(2 + Math.floor(rand() * 26)).padStart(2, "0")}`;
        duesRows.push({ brotherId: bid, amount: amt, date: date < TODAY ? date : "2026-10-09", method: pick(METHODS), status: "approved" });
      }
    }
    await p.membership.update({ where: { brotherId_organizationId: { brotherId: bid, organizationId: orgId } }, data: { duesOwed: round2(DUES - paid) } });
  }
  // Two members have sent money the treasurer hasn't confirmed yet.
  for (const name of ["Jordan Hayes", "Elijah Grant"]) duesRows.push({ brotherId: id(name), amount: 225, date: "2026-10-16", method: "Venmo", status: "pending" });

  const LEDGER: Tx[] = [
    { type: "income",  category: "Alumni giving", amount: 1500, date: "2026-08-28", description: "Alumni gift — Class of '98 (house fund)", paymentMethod: "Check" },
    { type: "income",  category: "Fundraiser",    amount: 640,  date: "2026-09-19", description: "Toxic Waste Car Wash proceeds", paymentMethod: "Cash" },
    { type: "income",  category: "Fines",         amount: 75,   date: "2026-09-29", description: "Unexcused absence fines (3)", paymentMethod: "Venmo" },
    { type: "income",  category: "Fines",         amount: 50,   date: "2026-10-13", description: "Unexcused absence fines (2)", paymentMethod: "Venmo" },
    { type: "income",  category: "Alumni giving", amount: 500,  date: "2026-10-06", description: "Mrs. Squibbles — study hall snacks fund", paymentMethod: "Check" },
    { type: "expense", category: "Operations",    amount: 1890, date: "2026-09-05", description: "National dues — FA26 per-member fee", paymentMethod: "ACH" },
    { type: "expense", category: "Operations",    amount: 125,  date: "2026-09-08", description: "Chapt subscription — September", paymentMethod: "Card" },
    { type: "expense", category: "Operations",    amount: 125,  date: "2026-10-08", description: "Chapt subscription — October", paymentMethod: "Card" },
    { type: "expense", category: "Rush",          amount: 340,  date: "2026-09-01", description: "Rush week food + scare floor props", paymentMethod: "Card" },
    { type: "expense", category: "Brotherhood",   amount: 210,  date: "2026-09-06", description: "Bid Day BBQ groceries", paymentMethod: "Card" },
    { type: "expense", category: "Fundraiser" as string, amount: 45, date: "2026-09-18", description: "Car wash supplies", paymentMethod: "Cash" },
    { type: "expense", category: "House",         amount: 650,  date: "2026-09-01", description: "Chapter room rent — September", paymentMethod: "Check" },
    { type: "expense", category: "House",         amount: 650,  date: "2026-10-01", description: "Chapter room rent — October", paymentMethod: "Check" },
    { type: "expense", category: "House",         amount: 650,  date: "2026-11-01", description: "Chapter room rent — November", paymentMethod: "Check", status: "scheduled" },
    { type: "expense", category: "Philanthropy",  amount: 300,  date: "2026-09-27", description: "Donation — Monstropolis Food Bank", paymentMethod: "Check" },
    { type: "expense", category: "Brotherhood",   amount: 30,   date: "2026-10-08", description: "Study hall snacks", paymentMethod: "Card" },
    { type: "expense", category: "Formal",        amount: 1200, date: "2026-10-15", description: "Fall Formal venue deposit — Monstropolis Grand", paymentMethod: "Check" },
    { type: "expense", category: "Formal",        amount: 2400, date: "2026-11-14", description: "Fall Formal venue balance", paymentMethod: "Check", status: "scheduled" },
    { type: "expense", category: "Operations",    amount: 89,   date: "2026-10-11", description: "Ring light for chapter content", paymentMethod: "Card" },
  ];
  // "Fundraiser" is an income stream in the fraternity pack; file car-wash supplies under Operations instead.
  LEDGER.find(t => t.description === "Car wash supplies")!.category = "Operations";
  txs.push(...LEDGER);

  for (const t of txs) {
    await p.transaction.create({
      data: { organizationId: orgId, type: t.type, category: t.category, amount: t.amount, amountCents: cents(t.amount), date: t.date, description: t.description, paymentMethod: t.paymentMethod ?? null, semester: TERM.label, semesterId: semester.id, status: t.status ?? "posted", brotherId: t.brotherId ?? null, createdAt: at(t.date) },
    });
  }
  for (const d of duesRows) {
    const name = everyone.find(m => id(m.name) === d.brotherId)!.name;
    const tx = d.status === "approved"
      ? await p.transaction.create({ data: { organizationId: orgId, type: "income", category: "Dues", amount: d.amount, amountCents: cents(d.amount), date: d.date, description: `Dues — ${name}`, paymentMethod: d.method, semester: TERM.label, semesterId: semester.id, status: "posted", brotherId: d.brotherId, createdAt: at(d.date) } })
      : null;
    await p.duesPayment.create({ data: { organizationId: orgId, brotherId: d.brotherId, amount: d.amount, amountCents: cents(d.amount), date: d.date, paymentMethod: d.method, status: d.status, transactionId: tx?.id ?? null, createdAt: at(d.date) } });
  }
  // Reimbursements: one paid back, two waiting on the treasurer.
  const reimbTx = await p.transaction.create({ data: { organizationId: orgId, type: "expense", category: "Reimbursement", amount: 86.4, amountCents: cents(86.4), date: "2026-10-04", description: "Reimbursement — Terry Perry (glow sticks)", paymentMethod: "Venmo", semester: TERM.label, semesterId: semester.id, status: "posted", brotherId: id("Terry Perry") } });
  await p.reimbursement.createMany({
    data: [
      { organizationId: orgId, brotherId: id("Terry Perry"),     amount: 86.4,  amountCents: cents(86.4),  date: "2026-10-02", description: "Glow sticks + black light bulbs", category: "Formal", status: "approved", transactionId: reimbTx.id },
      { organizationId: orgId, brotherId: id("James P. Sullivan"), amount: 142.18, amountCents: cents(142.18), date: "2026-10-14", description: "Rush flyers + poster board", category: "Rush", status: "pending" },
      { organizationId: orgId, brotherId: id("Art"),             amount: 38.5,  amountCents: cents(38.5),  date: "2026-10-16", description: "Props for Homecoming reel", category: "Operations", status: "pending" },
    ],
  });
  const budget = await p.budget.create({ data: { organizationId: orgId, semester: TERM.label, semesterId: semester.id, carryoverBalance: 4215, carryoverBalanceCents: cents(4215), reserveAmount: 1000, reserveAmountCents: cents(1000) } });
  await p.budgetAllocation.createMany({
    data: [["Formal", 30], ["House", 20], ["Operations", 18], ["Brotherhood", 12], ["Rush", 10], ["Philanthropy", 10]].map(([category, percent]) => ({ budgetId: budget.id, category: category as string, percent: percent as number })),
  });
  console.log(`Treasury: ${txs.length + duesRows.filter(d => d.status === "approved").length + 1} transactions, ${duesRows.length} dues payments`);

  // ── 10. Tasks ─────────────────────────────────────────────────────────────
  const TASKS = [
    { title: "Submit FA26 roster to Nationals",       due: "2026-09-10", status: "done", who: ["Scott Squibbles"], notes: "Confirmation #OK-2026-0917" },
    { title: "Book DJ for Monster Mash",              due: "2026-10-24", who: ["Terry Perry"], notes: "DJ Fungus quoted $350. Ask PNK to split." },
    { title: "Post Homecoming tailgate flyer",        due: "2026-10-20", who: ["Art"] },
    { title: "File receipts from Rush Week",          due: "2026-10-14", who: ["James P. Sullivan"], notes: "Don needs these before the reimbursement goes through." },
    { title: "Collect outstanding dues",              due: "2026-10-31", role: "Treasurer", notes: "8 brothers still carry a balance." },
    { title: "Complete risk management training",     due: "2026-10-30", everyone: "each", notes: "Nationals module — about 25 minutes." },
    { title: "Reserve Library 204 for finals study hall", due: "2026-11-30", everyone: "any" },
    { title: "Order Fall Formal tickets + wristbands", due: "2026-11-07", who: ["Terry Perry", "Terri Perry"] },
    { title: "Draft spring rush budget",              due: "2026-11-09", who: ["James P. Sullivan"] },
    { title: "Update chapter bylaws draft",           who: ["Scott Squibbles"], notes: "Section 4 (fines) needs a vote first." },
    { title: "Plan brotherhood retreat budget",       due: "2026-10-28", who: ["Mike Wazowski", "Scott Squibbles"] },
    { title: "Recruit 10 volunteers for Kids' Carnival", due: "2026-10-23", role: "Service Chair" },
    { title: "Send Glow Party thank-you to PNK",      due: "2026-10-06", status: "done", who: ["Terry Perry"] },
    { title: "Replace the broken scare canister in the trophy case", who: ["Don Carlton"] },
  ] as { title: string; due?: string; status?: string; who?: string[]; role?: string; everyone?: string; notes?: string }[];
  for (const t of TASKS) {
    const done = t.status === "done";
    const task = await p.task.create({
      data: {
        organizationId: orgId, title: t.title, dueDate: t.due ?? null, status: t.status ?? "open", everyone: t.everyone ?? null, notes: t.notes ?? null,
        createdById: founder.id, completedById: done ? id(t.who![0]!) : null, completedAt: done ? at(t.due!, "16:00") : null, createdAt: at("2026-09-02"),
      },
    });
    if (t.who) await p.taskAssignment.createMany({ data: t.who.map(n => ({ taskId: task.id, organizationId: orgId, brotherId: id(n) })) });
    if (t.role) await p.taskAssignment.create({ data: { taskId: task.id, organizationId: orgId, roleId: roleId(t.role) } });
    if (t.everyone === "each") {
      const doneBy = everyone.filter(m => rand() < m.rel - 0.3);
      await p.taskCompletion.createMany({ data: doneBy.map(m => ({ taskId: task.id, organizationId: orgId, brotherId: id(m.name), completedAt: at("2026-10-1" + Math.floor(rand() * 7)) })) });
    }
  }

  // ── 11. Polls ─────────────────────────────────────────────────────────────
  const POLLS = [
    { q: "Where should Fall Formal be?", close: "2026-10-22", status: "open", opts: [["Monstropolis Grand Hotel", 0.5], ["Harryhausen's Rooftop", 0.3], ["Scare Floor Ballroom", 0.2]], turnout: 0.7 },
    { q: "Homecoming shirt color?",       close: "2026-10-09", status: "closed", opts: [["Oozma green", 0.55], ["Purple", 0.3], ["Orange", 0.15]], turnout: 0.85 },
  ] as const;
  for (const pl of POLLS) {
    const poll = await p.poll.create({ data: { organizationId: orgId, question: pl.q, closeDate: pl.close, status: pl.status, createdById: id("Mike Wazowski"), closedById: pl.status === "closed" ? id("Mike Wazowski") : null, closedAt: pl.status === "closed" ? at(pl.close, "20:00") : null, createdAt: at("2026-10-05") } });
    const opts: { id: number }[] = [];
    for (const [i, [label]] of pl.opts.entries()) opts.push(await p.pollOption.create({ data: { organizationId: orgId, pollId: poll.id, label, position: i } }));
    const votes = everyone.filter(() => rand() < pl.turnout).map(m => {
      let r = rand(), k = 0;
      while (k < pl.opts.length - 1 && r > pl.opts[k]![1]) { r -= pl.opts[k]![1]; k++; }
      return { organizationId: orgId, pollId: poll.id, optionId: opts[k]!.id, brotherId: id(m.name), createdAt: at("2026-10-07") };
    });
    await p.pollVote.createMany({ data: votes });
  }

  // ── 12. Instagram ─────────────────────────────────────────────────────────
  await p.instagramTask.createMany({
    data: [
      { title: "Rush Week countdown",          dueDate: "2026-08-28", postedDate: "2026-08-28", status: "posted", type: "Reel" },
      { title: "Meet the new members",         dueDate: "2026-09-08", postedDate: "2026-09-09", status: "posted", type: "Carousel" },
      { title: "Car wash in hazmat suits",     dueDate: "2026-09-19", postedDate: "2026-09-19", status: "posted", type: "Reel" },
      { title: "Glow Scare Party recap",       dueDate: "2026-10-04", postedDate: "2026-10-04", status: "posted", type: "Reel", calendarEventId: partyEventIds["Glow Scare Party"] },
      { title: "Homecoming tailgate flyer",    dueDate: "2026-10-20", status: "open", type: "Story", calendarEventId: progEvent["Homecoming Tailgate"] },
      { title: "Monster Mash announcement",    dueDate: "2026-10-22", status: "open", type: "Carousel", calendarEventId: partyEventIds["Monster Mash"] },
      { title: "Kids' Carnival volunteer call", dueDate: "2026-10-19", status: "open", type: "Story" },
      { title: "Brother spotlight: Squishy",   dueDate: "2026-10-27", status: "open", type: "Carousel" },
      { title: "Alumni Career Night promo",    dueDate: "2026-11-02", status: "open", type: "Reel", calendarEventId: progEvent["Monsters, Inc. Alumni Career Night"] },
    ].map(t => ({ organizationId: orgId, postedDate: null, calendarEventId: null, ...t })),
  });

  // ── 13. Docs ──────────────────────────────────────────────────────────────
  const FOLDERS: [string, [string, string, string][]][] = [
    ["Chapter Ops", [
      ["Chapter Bylaws (2026 rev.)",   "https://docs.google.com/document/d/oozma-kappa-bylaws",   "Current bylaws — Section 4 under review."],
      ["Officer Transition Guide",     "https://docs.google.com/document/d/oozma-kappa-officers", "What every exec role owns, week by week."],
      ["Meeting Minutes Archive",      "https://drive.google.com/drive/folders/oozma-kappa-minutes", "Every chapter meeting since 2019."],
    ]],
    ["Rush", [
      ["FA26 Rush Plan",               "https://docs.google.com/document/d/oozma-kappa-rush-plan", "Schedule, roles, and talking points."],
      ["Rushee Tracker",               "https://docs.google.com/spreadsheets/d/oozma-kappa-rushees", "62 rushees, notes from every brother."],
    ]],
    ["Treasury", [
      ["FA26 Budget",                  "https://docs.google.com/spreadsheets/d/oozma-kappa-budget", "Approved Aug 31."],
      ["Reimbursement Policy",         "https://docs.google.com/document/d/oozma-kappa-reimb",     "Receipts within 14 days or it's on you."],
    ]],
    ["Risk & Policy", [
      ["Risk Management Policy",       "https://docs.google.com/document/d/oozma-kappa-risk",      "Required reading before any party."],
      ["Party Sober Monitor Sign-up",  "https://docs.google.com/spreadsheets/d/oozma-kappa-sober", "Two per party, rotating."],
    ]],
  ];
  for (const [fi, [folderName, docs]] of FOLDERS.entries()) {
    const folder = await p.docFolder.create({ data: { organizationId: orgId, name: folderName, createdById: founder.id, position: fi, pinnedAt: fi === 0 ? at("2026-08-25") : null } });
    for (const [di, [title, url, description]] of docs.entries()) {
      await p.doc.create({ data: { organizationId: orgId, title, url, description, folderId: folder.id, position: di, createdById: founder.id, embedOk: false, createdAt: at("2026-08-25") } });
    }
  }
  await p.doc.create({ data: { organizationId: orgId, title: "Oozma Kappa Brother Handbook", url: "https://docs.google.com/document/d/oozma-kappa-handbook", description: "Start here, new members.", createdById: founder.id, embedOk: false, pinnedAt: at("2026-08-25") } });

  // ── 14. Announcement, metrics, join requests, billing, activity ──────────
  await p.chapterAnnouncement.create({
    data: { organizationId: orgId, title: "Monster Mash is two weeks out", body: "Wristbands go out at Monday's meeting. Costumes mandatory — no costume, no entry. PNK is co-hosting, so bring your best.", ctaLabel: "See the party", ctaUrl: `/org/${SLUG}/parties`, authorId: id("Terry Perry"), authorName: "Terry Perry" },
  });

  const scare = await p.orgMetricDefinition.findFirst({ where: { organizationId: orgId, deletedAt: null } });
  if (scare) {
    await p.orgMetricDefinition.update({ where: { id: scare.id }, data: { goal: 50, atRiskBelow: 20, watchBelow: 35 } });
    await p.brotherMetricValue.createMany({ data: everyone.map(m => ({ brotherId: id(m.name), metricDefinitionId: scare.id, organizationId: orgId, value: Math.round(10 + m.rel * 50 * (0.7 + rand() * 0.5)) })) });
  }

  const invite = await p.orgInvite.create({ data: { organizationId: orgId, token: randomBytes(24).toString("base64url"), label: "FA26 rush", createdByBrotherId: id("James P. Sullivan"), createdAt: at("2026-08-30") } });
  await p.joinRequest.createMany({
    data: [
      { organizationId: orgId, inviteId: invite.id, authUserId: randomUUID(), email: "randy.boggs@example.com", name: "Randy Boggs",   createdAt: at("2026-10-15", "22:10") },
      { organizationId: orgId, inviteId: invite.id, authUserId: randomUUID(), email: "fungus.jr@example.com",   name: "Jerry Fungus",  createdAt: at("2026-10-16", "14:32") },
    ],
  });

  // A paid-up plan so the demo isn't capped at the 4 free seats. No Stripe ids,
  // so refreshFromStripe leaves it alone; "Manage billing" has nothing behind it.
  await p.subscription.upsert({
    where: { organizationId: orgId },
    update: { status: "active", tier: tierForCount(memberIds.length).id, billableMembers: memberIds.length, currentPeriodEnd: at("2027-01-20") },
    create: { organizationId: orgId, status: "active", tier: tierForCount(memberIds.length).id, billableMembers: memberIds.length, currentPeriodEnd: at("2027-01-20") },
  });

  const ACTIVITY: [string, string, string, string?][] = [
    ["2026-08-31", "20:40", "success", "Chapter Meeting attendance recorded — 32 present"],
    ["2026-09-01", "21:30", "success", "Rush Week: Scare Floor Open House wrapped — 62 rushees"],
    ["2026-09-05", "09:12", "info",    "Don Carlton recorded National dues — $1,890.00"],
    ["2026-09-12", "23:59", "success", "Back to School Bash closed out — $1,240 at the door"],
    ["2026-09-19", "15:05", "success", "Toxic Waste Car Wash raised $640.00"],
    ["2026-09-26", "12:30", "success", "Monstropolis Food Bank Shift — service hours logged"],
    ["2026-10-03", "23:59", "success", "Glow Scare Party closed out — 240 guests, $1,860 at the door"],
    ["2026-10-05", "21:05", "info",    "Mike Wazowski opened a poll: Where should Fall Formal be?"],
    ["2026-10-09", "10:00", "warning", "Dues reminder sent to 8 brothers with a balance"],
    ["2026-10-10", "13:00", "success", "Campus Cleanup with Fear Tech — service hours logged"],
    ["2026-10-12", "20:35", "success", "Chapter Meeting minutes summarized"],
    ["2026-10-14", "18:20", "info",    "James P. Sullivan requested a reimbursement — $142.18"],
    ["2026-10-15", "11:45", "info",    "Don Carlton recorded Fall Formal venue deposit — $1,200.00"],
    ["2026-10-16", "14:32", "info",    "Jerry Fungus asked to join Oozma Kappa"],
  ];
  await p.activityLog.createMany({ data: ACTIVITY.map(([d, t, type, message]) => ({ organizationId: orgId, message: message!, type, timestamp: at(d, t) })) });

  // ── 15. Derived roster numbers (the app's own recalcs) ────────────────────
  const scoped = db(orgId);
  for (const bid of memberIds) await recalcBrotherAttendance(scoped, bid, semester.id);
  await recalcBrothersServiceHours(scoped, memberIds);

  const owed = await p.membership.aggregate({ where: { organizationId: orgId }, _sum: { duesOwed: true } });
  console.log(`Dues outstanding: $${owed._sum.duesOwed}`);
  console.log(`\nDone → /${SLUG}  (signed in as ${founder.name})`);
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
