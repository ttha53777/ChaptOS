/**
 * The event sheet, as the Timeline mobile mock draws it (`eventSheet`, `deadlineSheet`,
 * `.tk`, `.pg`, `.legal`, `.box`), over the same data as before:
 *
 *   head         a dot + the category in its ink; officers get Edit / Delete (flat discs)
 *   ticket       the calendar page (tilted, taped: month on a band of the category ink,
 *                the day, the weekday) · category · title · "Tue, December 1 · 7:30 PM"
 *                and the place; a perforation; the stub: REQUIRED stamped in rose (or a
 *                category pill) over the countdown ("6 DAYS", "3:12:35 TO GO" by the
 *                second on the day, "Now · UNDER WAY", "2 DAYS AGO")
 *   agenda       on a lined butter legal pad
 *   where        the place, with Directions (the phone's maps app)
 *   about        the description
 *   details      ./Details (supplies claims are the one write)
 *   source       "Open in Parties →" and friends
 *   attendance   required events: officers' Take / Log attendance, then ./Attendance
 *                (my line, "Can't make it?" + Excuse, a quiet line under it)
 *   minutes      ./Minutes, when the meeting has a saved summary
 *
 * A deadline (a dated task folded into the line) opens a peach ticket: who it's on, the
 * "Managed from its source list" note, and Done / Reopen in the footer, the same write as
 * Today's plate and Tasks (~/tasks/tick).
 *
 * Motion: the ticket drops in (up 14pt from -2deg) and each section after it rises 8pt,
 * 60ms apart. Reduced: everything fades in together.
 */
import type { Brother, CalEventType, CalendarEvent, InstagramPost, Task } from "@/lib/api-types";
import * as Clipboard from "expo-clipboard";
import { useState, type ReactNode } from "react";
import { Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, { withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { config } from "~/config";
import { useCalendarFeed } from "~/data/calendar";
import { DUR } from "~/motion/motion";
import { pressedDim } from "~/motion/press";
import { initials } from "~/paper/bits";
import { Sheet } from "~/shell/sheets";
import { ErrorState, SkeletonCard } from "~/shell/states";
import { useActiveOrg } from "~/state/org";
import { canTick, type Viewer } from "~/tasks/model";
import { tickTask } from "~/tasks/tick";
import { alpha } from "~/theme/palette";
import { useMotion, useTheme, type Motion } from "~/theme/PaperProvider";
import { hard } from "~/theme/shadow";
import { useNow } from "~/today/live";
import { daysFrom, startOf } from "~/today/time";
import { agendaLines } from "~/today/UpNext";
import { T } from "~/ui/T";
import { AttendanceBlock } from "./Attendance";
import { Box, Btn, Lbl } from "./bits";
import { Details, hasDetails } from "./Details";
import { startClock, typeOf } from "./Line";
import { catFor, useLook, type Cat } from "./look";
import { Minutes } from "./Minutes";
import { labelOf, toneOf } from "./model";

/** What an officer can do from the sheet (the web rail's Edit / Delete / Log attendance). */
export interface SheetOfficer {
  canEdit: boolean; canDelete: boolean; canLog: boolean;
  onEdit: () => void; onDelete: () => void; onLog: () => void;
}

/** Where the event came from, when another page owns it ("Open in Parties →"). */
export interface SheetLinks { party?: () => void; fundraiser?: () => void; programming?: () => void; media?: () => void }

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const at = (d: string) => new Date(`${d}T12:00:00`);
/** "Tue, December 1" */
const dayLine = (d: string) => { const x = at(d); return `${DAYS[x.getDay()]!.slice(0, 3)}, ${MONTHS[x.getMonth()]} ${x.getDate()}`; };
/** "Nov 29" */
const short = (d: string) => { const x = at(d); return `${MONTHS[x.getMonth()]!.slice(0, 3)} ${x.getDate()}`; };

export function EventSheet({ event, task, post, types, viewer, today, roster, officer, links, linkedPosts, managed, onClose }: {
  event: CalendarEvent | null; task: Task | null; post?: InstagramPost | null; types: CalEventType[] | undefined; viewer: Viewer; today: string;
  roster: Map<number, Brother>; officer?: SheetOfficer | null; links?: SheetLinks; linkedPosts?: InstagramPost[];
  /** Folded in from another list (a task, a post, a legacy deadline row): edited there, not here. */
  managed?: boolean;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const open = event != null || task != null || post != null;
  const slug = event ? event.category : "deadline";
  const cat = catFor(slug, typeOf(types, slug), c);
  const title = event?.title ?? task?.title ?? post?.title;
  const actions = event && officer?.canEdit ? (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <HeadIcon d="M4 20h4L19 9l-4-4L4 16z" label="Edit event" onPress={officer.onEdit} />
      {officer.canDelete ? <HeadIcon d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" label="Delete event" danger onPress={officer.onDelete} /> : null}
    </View>
  ) : undefined;
  return (
    <Sheet open={open} onClose={onClose} size="tall" look="paper" tone={toneOf(slug)} ink={cat.ink} kicker={post ? "Media post" : event ? labelOf(slug, types) : "Deadline"}
      accessibilityLabel={title} actions={actions}
      footer={task ? <DeadlineFooter task={task} viewer={viewer} /> : post && links?.media ? <Btn label="Open in Media" kind="ghost" block onPress={links.media} /> : undefined}>
      {event ? <EventBody key={`e${event.id}`} event={event} cat={cat} types={types} viewer={viewer} today={today} roster={roster} officer={officer ?? null} links={links} linkedPosts={linkedPosts} managed={!!managed} />
        : task ? <DeadlineBody key={`t${task.id}`} task={task} viewer={viewer} today={today} roster={roster} />
        : post ? <PostBody key={`p${post.id}`} post={post} today={today} /> : null}
    </Sheet>
  );
}

/** `.x`: a flat paper-3 disc; Delete's glyph in rose. */
function HeadIcon({ d, label, danger, onPress }: { d: string; label: string; danger?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => [styles.x, { backgroundColor: c.paper3 }, pressed && pressedDim]}>
      <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={danger ? c.pastel.rose.ink : c.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /></Svg>
    </Pressable>
  );
}

/* ── motion ───────────────────────────────────────────────────────────────────── */

const LAND = 140, STEP = 60;

/** `.sh-b > *`: section `i` rises 8pt and fades, 60ms after the one before. */
function rise(m: Motion, i: number) {
  const cfg = m.timing(m.reduced ? DUR.fade : 400, "out");
  const delay = m.t(LAND + (m.reduced ? 0 : (i + 1) * STEP));
  const from = m.reduced ? 0 : 8;
  return () => {
    "worklet";
    return {
      initialValues: { opacity: 0, transform: [{ translateY: from }] },
      animations: { opacity: withDelay(delay, withTiming(1, cfg)), transform: [{ translateY: withDelay(delay, withTiming(0, cfg)) }] },
    };
  };
}

/** `@keyframes drop`: the ticket rises 14pt and settles from -2deg. Reduced: a fade. */
function drop(m: Motion) {
  const cfg = m.timing(m.reduced ? DUR.fade : 500, m.reduced ? "out" : "spring");
  const fade = m.timing(m.reduced ? DUR.fade : 260, "out");
  const delay = m.t(m.reduced ? 0 : LAND - 60);
  const y = m.reduced ? 0 : 14, r = m.reduced ? "0deg" : "-2deg";
  return () => {
    "worklet";
    return {
      initialValues: { opacity: 0, transform: [{ translateY: y }, { rotate: r }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, fade)),
        transform: [{ translateY: withDelay(delay, withTiming(0, cfg)) }, { rotate: withDelay(delay, withTiming("0deg", cfg)) }],
      },
    };
  };
}

function Sections({ hero, children }: { hero: ReactNode; children: ReactNode[] }) {
  const m = useMotion();
  const shown = children.filter(Boolean);
  return (
    <View style={{ gap: 20 }}>
      <Animated.View entering={drop(m)}>{hero}</Animated.View>
      {shown.map((ch, i) => <Animated.View key={i} entering={rise(m, i)}>{ch}</Animated.View>)}
    </View>
  );
}

/* ── the ticket ───────────────────────────────────────────────────────────────── */

/** `.pg`: the tilted, taped calendar page. */
function CalPage({ date, cat }: { date: string; cat: Cat }) {
  const { c } = useTheme();
  const look = useLook();
  const d = at(date);
  return (
    <View style={styles.pg} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.pgTape, { backgroundColor: look.tape, borderColor: c.line2 }]} />
      <View style={[styles.bx, { backgroundColor: c.card, borderColor: c.ink }]}>
        <View style={[styles.mo, { backgroundColor: cat.ink }]}>
          <T v="mono" size={9.5} lh={1.2} ls={1 / 9.5} color={c.card} align="center" style={{ fontFamily: "PlexMono-600" }}>{MONTHS[d.getMonth()]!.slice(0, 3).toUpperCase()}</T>
        </View>
        <T v="title" size={30} lh={34 / 30} ls={0} style={{ fontFamily: "Bricolage-700" }}>{d.getDate()}</T>
        <T v="mono" size={10} lh={1.2} ls={0} color={look.ink3} style={{ fontFamily: "PlexMono-400", paddingBottom: 5 }}>{DAYS[d.getDay()]!.slice(0, 3)}</T>
      </View>
    </View>
  );
}

/** The mock's countdown: by the second on the day, days under two weeks, then weeks. */
function useCountdown(date: string, time: string | null | undefined, today: string, deadline: boolean): { face: string; unit: string; small?: boolean } {
  const n = daysFrom(today, date);
  const start = n === 0 ? startOf(date, time) : null;
  const now = useNow(n === 0 && !!start, true);
  if (n === 0 && start) {
    const left = start.getTime() - now;
    if (left <= 0) return { face: "Now", unit: "UNDER WAY", small: true };
    const s = Math.floor(left / 1000);
    return { face: `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`, unit: "TO GO", small: true };
  }
  if (n === 0) return { face: "Today", unit: deadline ? "DUE" : "ALL DAY", small: true };
  if (n > 0) return n < 14 ? { face: String(n), unit: n === 1 ? "DAY" : "DAYS" } : { face: String(Math.round(n / 7)), unit: "WEEKS" };
  return -n < 14 ? { face: String(-n), unit: -n === 1 ? "DAY AGO" : "DAYS AGO" } : { face: String(Math.round(-n / 7)), unit: "WEEKS AGO" };
}

function CPill({ label, cat }: { label: string; cat: Cat }) {
  const { c } = useTheme();
  return (
    <View style={[styles.cpill, { backgroundColor: c.card, borderColor: cat.bd }]}>
      <View style={[styles.cpDot, { backgroundColor: cat.ink }]} />
      <T v="bodyStrong" size={11.5} lh={1.2} color={cat.ink}>{label}</T>
    </View>
  );
}

function StampR({ label, ink }: { label: string; ink: string }) {
  return (
    <View style={[styles.stampr, { borderColor: ink }]}>
      <T v="mono" size={10} lh={1.2} ls={1.4 / 10} color={ink} style={{ fontFamily: "PlexMono-600", fontWeight: "700" }}>{label}</T>
    </View>
  );
}

/** `.tk`: page + words | perforation | stamp + countdown. */
function TicketCard({ date, cat, kicker, title, meta, mark, cd, peach }: {
  date: string; cat: Cat; kicker: string; title: string; meta: string; mark: ReactNode; cd: { face: string; unit: string; small?: boolean }; peach?: boolean;
}) {
  const { c } = useTheme();
  const look = useLook();
  return (
    <View style={[styles.tk, { backgroundColor: peach ? c.pastel.peach.soft : c.card, borderColor: c.ink }, hard(cat.fill, 3)]}>
      <View style={styles.tkM}>
        <CalPage date={date} cat={cat} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="kicker" size={10.5} lh={1.3} ls={1.1 / 10.5} color={cat.ink} numberOfLines={1}>{kicker}</T>
          <T v="title" size={23} lh={1.1} ls={-0.6 / 23} numberOfLines={3} style={{ fontFamily: "Bricolage-700", marginTop: 3 }} accessibilityRole="header">{title}</T>
          {meta ? <T v="meta" size={13} lh={1.4} color={c.ink2} style={{ marginTop: 5 }}>{meta}</T> : null}
        </View>
      </View>
      <View style={[styles.tkPf, { borderLeftColor: c.ink }]} />
      <View style={styles.tkSt} accessible accessibilityLabel={`${cd.face.replace(/:/g, " ")} ${cd.unit.toLowerCase()}`}>
        {mark}
        <T v="mono" size={cd.small ? 17 : 26} lh={1} ls={0} style={{ fontFamily: "PlexMono-600" }}>{cd.face}</T>
        <T v="mono" size={10} lh={1.2} ls={1 / 10} color={look.ink3}>{cd.unit}</T>
      </View>
    </View>
  );
}

/* ── sections ─────────────────────────────────────────────────────────────────── */

/** `.legal`: a lined butter pad, numbered, tilted a hair. */
function Agenda({ lines, ink }: { lines: string[]; ink: string }) {
  const { c } = useTheme();
  return (
    <View>
      <Lbl ink={ink}>Agenda</Lbl>
      <View style={[styles.legal, { backgroundColor: c.pastel.butter.soft, borderColor: c.pastel.butter.border }]}>
        {lines.map((l, i) => (
          <View key={i} style={[styles.legalLine, { borderBottomColor: c.pastel.butter.border }]}>
            <T v="body" size={15} lh={28 / 15} style={styles.legalNum}>{`${i + 1}.`}</T>
            <T v="body" size={15} lh={28 / 15} style={{ flex: 1 }}>{l}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

const mapsUrl = (q: string) => Platform.OS === "ios" ? `maps://?q=${encodeURIComponent(q)}` : `geo:0,0?q=${encodeURIComponent(q)}`;

function Where({ place, ink }: { place: string; ink: string }) {
  const { c } = useTheme();
  return (
    <View>
      <Lbl ink={ink}>Where</Lbl>
      <Box>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={c.pastel.sky.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><Path d="M14.3 10a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z" />
        </Svg>
        <T v="callout" size={15} lh={1.35} style={{ flex: 1, fontFamily: "Inter-500" }} selectable>{place}</T>
        <Btn label="Directions" kind="sky" onPress={() => { void Linking.openURL(mapsUrl(place)).catch(() => undefined); }} />
      </Box>
    </View>
  );
}

function About({ text, ink }: { text: string; ink: string }) {
  const { c } = useTheme();
  return (
    <View>
      <Lbl ink={ink}>About</Lbl>
      <T v="body" size={15} color={c.ink2}>{text}</T>
    </View>
  );
}

function Muted({ children, italic }: { children: string; italic?: boolean }) {
  const look = useLook();
  return <T v="meta" size={13} lh={1.45} color={look.ink3} style={italic ? { fontStyle: "italic" } : undefined}>{children}</T>;
}

/** `.srclink`: "Open in Parties" … → */
function SourceLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="link" style={({ pressed }) => [styles.src, { borderColor: c.line, backgroundColor: pressed ? c.paper2 : c.card }]}>
      <T v="bodyStrong" size={14} lh={1.3}>{label}</T>
      <T v="bodyStrong" size={14} lh={1.3}>→</T>
    </Pressable>
  );
}

function SourceLinks({ links }: { links: SheetLinks }) {
  return (
    <View style={{ gap: 8 }}>
      {links.party ? <SourceLink label="Open in Parties" onPress={links.party} /> : null}
      {links.fundraiser ? <SourceLink label="Open in Fundraisers" onPress={links.fundraiser} /> : null}
      {links.programming ? <SourceLink label="Open in Programming" onPress={links.programming} /> : null}
    </View>
  );
}

/* ── event ────────────────────────────────────────────────────────────────────── */

function EventBody({ event, cat, types, viewer, today, roster, officer, links, linkedPosts, managed }: {
  event: CalendarEvent; cat: Cat; types: CalEventType[] | undefined; viewer: Viewer; today: string; roster: Map<number, Brother>;
  officer: SheetOfficer | null; links?: SheetLinks; linkedPosts?: InstagramPost[]; managed: boolean;
}) {
  const { c } = useTheme();
  const label = labelOf(event.category, types);
  const clock = startClock(event);
  const agenda = agendaLines(event);
  const desc = event.description?.trim() || null;
  const details = hasDetails(event.details);
  const cd = useCountdown(event.date, event.time, today, false);
  const past = event.date < today;
  const meta = `${dayLine(event.date)}${clock ? ` · ${clock}` : ""}${event.location ? `\n${event.location}` : ""}`;

  const hero = (
    <TicketCard date={event.date} cat={cat} kicker={label} title={event.title} meta={meta} cd={cd}
      mark={event.mandatory ? <StampR label="REQUIRED" ink={c.pastel.rose.ink} /> : <CPill label={label.split(" ")[0]!} cat={cat} />} />
  );

  return (
    <Sections hero={hero}>
      {[
        agenda.length ? <Agenda key="agenda" lines={agenda} ink={cat.ink} /> : null,
        event.location ? <Where key="where" place={event.location} ink={cat.ink} /> : null,
        desc ? <About key="about" text={desc} ink={cat.ink} /> : null,
        details ? <Details key="details" event={event} meId={viewer.id} roster={roster} /> : null,
        event.mandatory ? <AttendanceBlock key="att" event={event} meId={viewer.id} today={today} look="mock" ink={cat.ink} /> : null,
        event.mandatory && officer?.canLog ? <Btn key="log" label={past ? "Log attendance" : "Take attendance"} kind="sky" icon="check" onPress={officer.onLog} style={{ alignSelf: "stretch" }} /> : null,
        links?.party || links?.fundraiser || links?.programming ? <SourceLinks key="src" links={links} /> : null,
        linkedPosts?.length ? <LinkedPosts key="posts" posts={linkedPosts} onOpen={links?.media} ink={cat.ink} /> : null,
        event.notesSummaryAt ? <Minutes key="min" eventId={event.id} meId={viewer.id} /> : null,
        managed ? <Muted key="managed" italic>Managed from its source list — edit there to update.</Muted> : null,
      ]}
    </Sections>
  );
}

function LinkedPosts({ posts, onOpen, ink }: { posts: InstagramPost[]; onOpen?: () => void; ink: string }) {
  const { c } = useTheme();
  return (
    <View>
      <Lbl ink={ink}>Media posts</Lbl>
      <View style={[styles.postList, { borderColor: c.line, backgroundColor: c.card }]}>
        {posts.map((p, i) => (
          <Pressable key={p.id} onPress={onOpen} disabled={!onOpen} accessibilityRole="button"
            style={({ pressed }) => [styles.postRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.lineSoft }, pressed && { backgroundColor: c.paper2 }]}>
            <View style={[styles.postType, { backgroundColor: c.pastel.lilac.soft, borderColor: c.pastel.lilac.border }]}><T v="mono" size={10} color={c.pastel.lilac.ink}>{p.type.toUpperCase()}</T></View>
            <T v="callout" numberOfLines={1} style={{ flex: 1 }}>{p.title}</T>
            <T v="mono" size={11} color={c.ink3}>{short(p.dueDate)}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ── media post ───────────────────────────────────────────────────────────────── */

function PostBody({ post, today }: { post: InstagramPost; today: string }) {
  const { c } = useTheme();
  const done = post.status === "posted";
  const cat = catFor("deadline", undefined, c);
  const cd = useCountdown(post.dueDate, null, today, true);
  return (
    <Sections hero={
      <TicketCard date={post.dueDate} cat={cat} peach kicker={`Instagram ${post.type}`} title={post.title} meta={`Due ${short(post.dueDate)} · ${post.status}`} cd={cd}
        mark={done ? <StampR label="POSTED" ink={c.pastel.mint.ink} /> : <CPill label="Deadline" cat={cat} />} />
    }>
      {[<Muted key="managed" italic>Managed from its source list — edit there to update.</Muted>]}
    </Sections>
  );
}

/* ── deadline ─────────────────────────────────────────────────────────────────── */

function DeadlineBody({ task, viewer, today, roster }: { task: Task; viewer: Viewer; today: string; roster: Map<number, Brother> }) {
  const { c } = useTheme();
  const look = useLook();
  const done = task.status === "done";
  const cat = catFor("deadline", undefined, c);
  const cd = useCountdown(task.dueDate!, task.dueTime, today, true);
  const mine = task.assignments.some(a => a.brotherId === viewer.id);
  // Who it's on: one person by name, one role by name, else the task's own words.
  const one = task.assignments.length === 1 ? task.assignments[0]! : null;
  const who = task.everyone === "each" ? "Everyone, each their own" : task.everyone === "any" ? "Anyone"
    : one?.role ? one.role.name : one ? (one.brother?.name ?? roster.get(one.brotherId ?? -1)?.name ?? "Someone")
    : task.assignments.map(a => a.role?.name ?? a.brother?.name ?? "Someone").join(", ") || "No one";
  return (
    <Sections hero={
      <TicketCard date={task.dueDate!} cat={cat} peach kicker="Deadline" title={task.title} meta={`Due ${short(task.dueDate!)}`} cd={cd}
        mark={done ? <StampR label="DONE" ink={c.pastel.mint.ink} /> : <CPill label="Deadline" cat={cat} />} />
    }>
      {[
        <View key="who">
          <Lbl ink={cat.ink}>Who it&apos;s on</Lbl>
          <View style={styles.whoRow}>
            <View style={[styles.av, { backgroundColor: c.pastel.lilac.fill }]}><T v="pill" size={12} lh={1.2} color="#26211B" style={{ fontFamily: "Inter-700" }}>{initials(who)}</T></View>
            <T v="callout" size={15} lh={1.35} style={{ fontFamily: "Inter-500", flexShrink: 1 }}>
              {who}{mine && one && !one.role ? <T v="callout" size={15} color={look.ink3}> · you</T> : null}
            </T>
          </View>
        </View>,
        task.notes ? <About key="note" text={task.notes} ink={cat.ink} /> : null,
        <Muted key="managed" italic>Managed from its source list — edit there to update.</Muted>,
      ]}
    </Sections>
  );
}

function DeadlineFooter({ task, viewer }: { task: Task; viewer: Viewer }) {
  const look = useLook();
  if (!canTick(task, viewer)) return <T v="meta" size={13} lh={1.45} color={look.ink3} style={{ flex: 1, paddingVertical: 8 }}>Only the people on it can tick this off.</T>;
  const each = task.everyone === "each";
  return task.status === "done"
    ? <Btn label={each ? "Undo my part" : "Reopen"} kind="butter" block onPress={() => tickTask(task, false)} />
    : <Btn label={each ? "Done my part" : "Done"} kind="mint" icon="check" block onPress={() => tickTask(task, true)} />;
}


/* ── Add to your calendar ─────────────────────────────────────────────────────── */

type Provider = "apple" | "google";
/** "Added to … Calendar" for this session, per chapter (the mock's S.feed.added). */
const added = new Map<string, { provider: Provider; at: string }>();

function ProviderGlyph({ k }: { k: Provider }) {
  const { c } = useTheme();
  // the mock's tiles carry a 1.5pt ink drop under the glyph
  return (
    <View style={{ width: 38, height: 38 }}>
      <View style={[StyleSheet.absoluteFill, { left: 1.5, top: 1.5, borderRadius: 7, backgroundColor: c.ink, opacity: 0.9, transform: [{ scale: 0.86 }] }]} />
      <Svg width={38} height={38} viewBox="0 0 28 28" style={StyleSheet.absoluteFill}>
        <Rect x={2} y={3} width={24} height={23} rx={5} fill="#fff" stroke="#26211B" strokeWidth={1.4} />
        {k === "apple" ? (
          <>
            <Path d="M8.3 8h1.4l.9 2.8.9-2.8H13v4.1h-.9V9.2l-.9 2.9h-.8l-.9-2.9v2.9h-.9zM14 8h2.7v.8h-1.8v.9h1.6v.8h-1.6v.9h1.8v.8H14zM17.6 8h1.2c1.2 0 1.8.8 1.8 2s-.6 2.1-1.8 2.1h-1.2zm.9.8v2.5h.3c.6 0 .9-.5.9-1.3s-.3-1.2-.9-1.2z" fill="#E5484D" />
            <Path d="M8.6 22v-1c1.9-1.5 3.2-2.7 3.2-3.8 0-.7-.4-1.1-1.1-1.1s-1.2.4-1.6.9l-.7-.7c.6-.8 1.4-1.1 2.4-1.1 1.3 0 2.2.7 2.2 2 0 1.3-1.1 2.5-2.7 3.7h2.8V22zM14.8 21l.7-.8c.5.5 1 .8 1.8.8.8 0 1.3-.5 1.3-1.2s-.5-1.1-1.3-1.1c-.5 0-.8.1-1.1.4l-.6-.4.3-3.8h4v1h-3l-.2 1.9c.3-.1.6-.2.9-.2 1.2 0 2.2.7 2.2 2.1 0 1.5-1.1 2.3-2.5 2.3-1.1 0-1.9-.4-2.5-1z" fill="#26211B" />
          </>
        ) : (
          <>
            <Path d="M2.7 8a4.3 4.3 0 0 1 4.3-4.3h14A4.3 4.3 0 0 1 25.3 8v2H2.7z" fill="#4285F4" />
            <Path d="M9 19.2l.8-.9c.5.6 1 .9 1.7.9.8 0 1.3-.4 1.3-1.1s-.6-1.1-1.6-1.1h-.4v-1h.4c.9 0 1.4-.4 1.4-1 0-.6-.4-.9-1.1-.9-.6 0-1 .3-1.5.8l-.7-.9c.6-.6 1.4-1 2.3-1 1.4 0 2.3.7 2.3 1.8 0 .8-.5 1.3-1.2 1.6.8.2 1.4.8 1.4 1.7 0 1.3-1.1 2.1-2.6 2.1-1.1 0-2-.4-2.5-1zM16.3 14.4l-1.1.7-.5-.9 1.8-1.1h1v6.9h-1.2z" fill="#4285F4" />
          </>
        )}
      </Svg>
    </View>
  );
}

const TICK = "M5 12.5l4.5 4.5L19 7.5";
const COPY_D = "M10.5 8h7A2.5 2.5 0 0 1 20 10.5v7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 8 17.5v-7A2.5 2.5 0 0 1 10.5 8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2";

function Tile({ k, on, onPress }: { k: Provider; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const look = useLook();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={k === "apple" ? "Apple Calendar" : "Google Calendar"}
      style={[styles.tile, on ? [{ backgroundColor: c.pastel.sky.soft, borderColor: c.ink, borderWidth: 2, transform: [{ translateX: -1 }, { translateY: -1 }] }, hard(c.ink, 3)] : { backgroundColor: c.card, borderColor: c.line2 }]}>
      <View style={[styles.rd, on ? { backgroundColor: c.ink, borderColor: c.ink } : { backgroundColor: c.paper, borderColor: c.line2 }]}>
        {on ? <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={c.paper} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d={TICK} /></Svg> : null}
      </View>
      <ProviderGlyph k={k} />
      <T v="title" size={16} lh={1.15} ls={-0.3 / 16} style={{ fontFamily: "Bricolage-700" }}>{k === "apple" ? "Apple\nCalendar" : "Google\nCalendar"}</T>
      <T v="meta" size={12} lh={1.3} color={look.ink3} style={{ marginTop: -6 }}>{k === "apple" ? "iPhone, iPad, Mac" : "Gmail, Android"}</T>
    </Pressable>
  );
}

function FieldLabel({ children }: { children: string }) {
  const look = useLook();
  return <T v="kicker" size={10.5} lh={1} ls={1 / 10.5} color={look.ink3} style={{ marginBottom: 7 }}>{children}</T>;
}

/** `.cf-copy`: the link in mono, and (unless plain) an inked Copy button. */
function CopyField({ label, value, copied, onCopy }: { label: string; value: string; copied?: boolean; onCopy?: () => void }) {
  const { c } = useTheme();
  return (
    <View>
      <FieldLabel>{label}</FieldLabel>
      <View style={[styles.copy, !onCopy && styles.copyPlain, { backgroundColor: c.card, borderColor: c.line2 }]}>
        <T v="mono" size={12} lh={1.3} ls={0} color={c.ink2} numberOfLines={1} style={{ flex: 1, fontFamily: "PlexMono-500" }} selectable>{value.replace(/^https?:\/\//, "")}</T>
        {onCopy ? (
          <Pressable onPress={onCopy} accessibilityRole="button" accessibilityLabel={copied ? "Copied" : "Copy link"} hitSlop={6}
            style={({ pressed }) => [styles.copyBtn, { backgroundColor: copied ? c.pastel.mint.fill : c.card, borderColor: c.ink }, pressed ? styles.copyDown : hard(c.ink, 2)]}>
            <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#26211B" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><Path d={copied ? TICK : COPY_D} /></Svg>
            <T v="bodyStrong" size={13} lh={1.2} color="#26211B" style={{ fontFamily: "Inter-700" }}>{copied ? "Copied" : "Copy"}</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** A row in "What shows up". */
export interface FeedPreviewRow { id: number; date: string; title: string; when: string; fill: string }

/**
 * GET /api/calendar/subscription?view=member, as the mock's Calendar feed sheet (the
 * web's AddToCalendarDialog on a phone): pick Apple or Google, see what lands, then the
 * one button. Google can't add a calendar from a phone, so it hands off a link to open on
 * a computer. "Having trouble?" has the feed link to paste by hand (kept private), the
 * steps, and when the feed last published.
 */
export function SubscribeSheet({ open, onClose, onAdded, upcoming }: { open: boolean; onClose: () => void; onAdded?: () => void; upcoming?: FeedPreviewRow[] }) {
  const { c } = useTheme();
  const look = useLook();
  const { slug } = useActiveOrg();
  const q = useCalendarFeed(open);
  const url = q.data?.enabled ? q.data.url : null;
  const [provider, setProvider] = useState<Provider>(Platform.OS === "android" ? "google" : "apple");
  const [onComputer, setOnComputer] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [copied, setCopied] = useState<"" | "feed" | "hand">("");
  const [, bump] = useState(0);
  const apple = provider === "apple";
  const googlePhone = !apple && !onComputer;
  const done = slug ? added.get(slug) : undefined;
  const isDone = done?.provider === provider;
  const handoff = `${config.apiUrl || "https://chaptos.com"}/org/${slug ?? ""}/timeline?subscribe=google`;
  const webcal = url ? url.replace(/^https?:/, "webcal:") : null;
  const copy = (what: "feed" | "hand") => { void Clipboard.setStringAsync(what === "hand" ? handoff : url ?? "").then(() => setCopied(what), () => undefined); };
  const go = () => {
    if (!webcal) return;
    const href = apple ? webcal : `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;
    void Linking.openURL(href).then(() => {
      if (slug) added.set(slug, { provider, at: short(new Date().toISOString().slice(0, 10)) });
      bump(n => n + 1);
      onAdded?.();
    }, () => undefined);
  };
  const now = new Date();
  const updated = q.data?.status.updatedAt ? Math.max(1, Math.round((Date.now() - Date.parse(q.data.status.updatedAt)) / 60000)) : null;
  const B = (s: string, color = c.ink2) => <T v="meta" size={13} color={color} style={{ fontFamily: "Inter-700" }}>{s}</T>;

  const cta = (label: string, glyph: ReactNode, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.cta, { backgroundColor: c.pastel.sky.fill, borderColor: c.ink }, pressed ? styles.ctaDown : hard(c.ink, 4)]}>
      {glyph}
      <T v="title" size={17} lh={1.2} ls={-0.3 / 17} color="#26211B" style={{ fontFamily: "Bricolage-700" }}>{label}</T>
    </Pressable>
  );
  const footer = url ? (
    <View style={styles.cfF}>
      {googlePhone ? cta(copied === "hand" ? "Link copied" : "Copy link for your computer",
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#26211B" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><Path d={COPY_D} /></Svg>, () => copy("hand"))
        : isDone ? (
          <View style={[styles.added, { backgroundColor: c.pastel.mint.fill, borderColor: c.ink }]} accessibilityRole="text">
            <View style={styles.addedTk}><Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#FFFCF6" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><Path d={TICK} /></Svg></View>
            <View style={{ flex: 1 }}>
              <T v="title" size={16} lh={1.15} ls={0} color="#26211B" style={{ fontFamily: "Bricolage-700" }}>{`Added to ${apple ? "Apple" : "Google"} Calendar`}</T>
              <T v="meta" size={12.5} lh={1.35} color="#155F44" style={{ marginTop: 2 }}>{`${done!.at} · New events show up ${apple ? "on the next refresh" : "within a day"}.`}</T>
            </View>
          </View>
        ) : cta(apple ? "Open in Apple Calendar" : "Add to Google Calendar",
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#26211B" strokeWidth={2} strokeLinecap="round"><Rect x={3.5} y={5} width={17} height={15} rx={3} /><Path d="M3.5 10h17M8 3v4M16 3v4" /></Svg>, go)}
      {googlePhone || !isDone ? (
        <T v="meta" size={13} lh={1.45} color={look.ink3} align="center" style={styles.hint}>
          {googlePhone ? "Send it to yourself, or open chaptos.com on your laptop."
            : apple ? <>Choose {B("Subscribe")}, and pick iCloud to see it on all your devices.</>
            : <>Google Calendar opens. Just choose {B("Add")}.</>}
        </T>
      ) : null}
    </View>
  ) : undefined;

  return (
    <Sheet open={open} onClose={onClose} size="tall" look="paper" kicker="Calendar feed" tone="sky" footer={footer}>
      <View style={styles.hero}>
        <View style={[styles.pad, { backgroundColor: c.card, borderColor: c.ink }, hard(c.pastel.sky.fill, 3)]}>
          <View style={[styles.padTop, { backgroundColor: c.pastel.sky.fill, borderBottomColor: c.ink }]}>
            <T v="mono" size={9} lh={1} ls={1 / 9} color="#26211B" align="center" style={{ fontFamily: "PlexMono-600", fontWeight: "700" }}>{DAYS[now.getDay()]!.slice(0, 3).toUpperCase()}</T>
          </View>
          <T v="title" size={25} lh={1} ls={-0.8 / 25} style={{ fontFamily: "Bricolage-700", marginTop: 6 }}>{now.getDate()}</T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="title" size={24} lh={1.1} ls={-0.6 / 24} style={{ fontFamily: "Bricolage-700" }} accessibilityRole="header">Add to your calendar</T>
          <T v="body" size={14} lh={1.45} color={c.ink2} style={{ marginTop: 6 }}>
            <T v="body" size={14} color={c.ink} style={{ fontFamily: "Inter-700" }}>{q.data?.orgName ?? "Your chapter"}</T>&apos;s events and deadlines in your own calendar, updated automatically.
          </T>
        </View>
      </View>

      {q.isPending ? <SkeletonCard lines={2} title={false} />
        : q.isError ? <ErrorState compact title="Couldn't load the feed." error={q.error} onRetry={() => void q.refetch()} />
        : !url ? (
          <T v="body" color={c.ink2}>
            {q.data.available ? "Your chapter hasn't turned the calendar feed on yet. An officer can turn it on from Timeline on the web."
              : "The calendar feed isn't available for your chapter yet."}
          </T>
        ) : (
          <>
            <View>
              <Lbl ink={c.pastel.sky.ink}>Your calendar</Lbl>
              <View style={styles.pick} accessibilityRole="radiogroup" accessibilityLabel="Your calendar">
                <Tile k="apple" on={apple} onPress={() => { setProvider("apple"); setCopied(""); }} />
                <Tile k="google" on={!apple} onPress={() => { setProvider("google"); setCopied(""); }} />
              </View>
            </View>

            {googlePhone ? (
              <View style={[styles.hand, { backgroundColor: c.pastel.butter.soft, borderColor: c.pastel.butter.border }]}>
                <T v="body" size={14} lh={1.45} color={c.ink2}>
                  <T v="body" size={14} color={c.ink} style={{ fontFamily: "Inter-700" }}>Google only adds calendars from a computer.</T> Open this link there. It then syncs to the Google Calendar app on your phone.
                </T>
                <CopyField label="Link to open on your computer" value={handoff} />
                <Pressable onPress={() => setOnComputer(true)} accessibilityRole="button" style={({ pressed }) => [styles.cfLink, { borderBottomColor: c.ink }, pressed && pressedDim]}>
                  <T v="bodyStrong" size={13.5} lh={1.3}>I&apos;m on a computer</T>
                </Pressable>
              </View>
            ) : null}

            {upcoming?.length ? (
              <View>
                <Lbl ink={c.pastel.sky.ink}>What shows up</Lbl>
                <View style={[styles.prev, { backgroundColor: c.card, borderColor: c.line }]}>
                  {upcoming.slice(0, 3).map((e, i) => (
                    <View key={e.id} style={[styles.prevRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.line2, borderStyle: "dashed" }]}>
                      <View style={styles.prevD}>
                        <T v="mono" size={9} lh={1} ls={1 / 9} color={look.ink3} align="center" style={{ fontFamily: "PlexMono-600" }}>{DAYS[at(e.date).getDay()]!.slice(0, 3).toUpperCase()}</T>
                        <T v="title" size={18} lh={1.1} ls={0} align="center" style={{ fontFamily: "Bricolage-700", marginTop: 2 }}>{at(e.date).getDate()}</T>
                      </View>
                      <View style={[styles.prevBar, { backgroundColor: e.fill }]} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T v="bodyStrong" size={14.5} lh={1.3} numberOfLines={1}>{e.title}</T>
                        <T v="meta" size={12.5} lh={1.35} color={look.ink3} numberOfLines={1}>{e.when}</T>
                      </View>
                    </View>
                  ))}
                  <View style={[styles.more, { backgroundColor: c.paper2, borderTopColor: c.line2 }]}>
                    <T v="mono" size={10.5} lh={1} ls={0.6 / 10.5} color={look.ink3}>+ everything after, as it&apos;s added</T>
                  </View>
                </View>
              </View>
            ) : null}

            <View style={[styles.trouble, { borderColor: c.line2 }, trouble && { borderStyle: "solid", backgroundColor: c.paper2 }]}>
              <Pressable onPress={() => setTrouble(t => !t)} accessibilityRole="button" accessibilityState={{ expanded: trouble }} style={styles.troubleHead}>
                <T v="bodyStrong" size={14.5} lh={1.3} style={{ flex: 1 }}>Having trouble?</T>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={look.ink3} strokeWidth={2.4} strokeLinecap="round" style={{ transform: [{ rotate: trouble ? "180deg" : "0deg" }] }}><Path d="M6 9l6 6 6-6" /></Svg>
              </Pressable>
              {trouble ? (
                <View style={styles.troubleIn}>
                  <CopyField label="Or add it by link" value={url} copied={copied === "feed"} onCopy={() => copy("feed")} />
                  <View style={{ gap: 2, paddingLeft: 4 }}>
                    {(apple
                      ? [<>iPhone: in Calendar, <T v="meta" size={13.5} color={c.ink} style={{ fontFamily: "Inter-700" }}>Calendars → Add Calendar → Add Subscription Calendar</T>.</>,
                        <>Mac: <T v="meta" size={13.5} color={c.ink} style={{ fontFamily: "Inter-700" }}>File → New Calendar Subscription</T>.</>,
                        <>Paste the link, then <T v="meta" size={13.5} color={c.ink} style={{ fontFamily: "Inter-700" }}>Subscribe</T>.</>]
                      : [<>In Google Calendar on a computer: <T v="meta" size={13.5} color={c.ink} style={{ fontFamily: "Inter-700" }}>Other calendars → + → From URL</T>.</>,
                        <>Paste the link, then <T v="meta" size={13.5} color={c.ink} style={{ fontFamily: "Inter-700" }}>Add calendar</T>.</>]
                    ).map((l, i) => <T key={i} v="meta" size={13.5} lh={1.55} color={c.ink2}>{`${i + 1}. `}{l}</T>)}
                  </View>
                  <T v="meta" size={13} lh={1.45} color={look.ink3}>Keep this link private: anyone with it can see the schedule.</T>
                  <T v="meta" size={13} lh={1.45} color={look.ink3}>
                    {B("Events not showing? ")}{apple ? "Apple Calendar refreshes on its own schedule." : "Google can take up to a day to refresh."} If they landed in your main calendar, you imported a one-time copy; delete them and use the button instead.
                  </T>
                  {updated != null ? (
                    <View style={styles.pub}>
                      <View style={[styles.pubDot, { backgroundColor: c.pastel.mint.ink }]} />
                      <T v="mono" size={11} lh={1.3} ls={0} color={look.ink3}>{`Calendar updated by ChaptOS · ${updated < 60 ? `${updated} min` : `${Math.round(updated / 60)} hr`} ago`}</T>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          </>
        )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  x: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  tk: { flexDirection: "row", borderWidth: 1.5, borderRadius: 18 },
  tkM: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start", gap: 14, paddingTop: 16, paddingBottom: 16, paddingLeft: 16, paddingRight: 14 },
  tkPf: { width: 0, borderLeftWidth: 1.5, borderStyle: "dashed", marginVertical: 10 },
  tkSt: { width: 86, alignItems: "center", justifyContent: "center", gap: 7, paddingVertical: 10, paddingHorizontal: 6 },
  pg: { transform: [{ rotate: "-3deg" }], marginTop: 2 },
  pgTape: { position: "absolute", top: -9, left: 12, width: 30, height: 12, borderWidth: 1, borderStyle: "dashed", transform: [{ rotate: "4deg" }], zIndex: 1 },
  bx: { width: 56, borderRadius: 10, overflow: "hidden", borderWidth: 1.5, alignItems: "center" },
  mo: { alignSelf: "stretch", paddingTop: 4, paddingBottom: 3 },
  cpill: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8 },
  cpDot: { width: 6, height: 6, borderRadius: 3 },
  stampr: { borderWidth: 2, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 6, transform: [{ rotate: "-6deg" }] },
  legal: { borderWidth: 1.5, borderRadius: 14, paddingTop: 12, paddingBottom: 14, paddingLeft: 34, paddingRight: 16, transform: [{ rotate: "-0.4deg" }], overflow: "hidden",
    boxShadow: [{ offsetX: 2, offsetY: 2, blurRadius: 0, spreadDistance: 0, color: "rgba(38,33,27,0.06)" }] },
  legalLine: { flexDirection: "row", borderBottomWidth: 1, marginLeft: -34, paddingLeft: 34, marginRight: -16, paddingRight: 16 },
  legalNum: { position: "absolute", left: 14, width: 18 },
  src: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5 },
  postList: { borderRadius: 14, borderWidth: 1.5, overflow: "hidden" },
  postRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 14 },
  postType: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5, borderWidth: 1 },
  whoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  av: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  // calendar feed (`.cf-*`)
  hero: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  pad: { width: 58, height: 62, marginTop: 4, borderWidth: 1.5, borderRadius: 12, overflow: "hidden", alignItems: "center", transform: [{ rotate: "-5deg" }] },
  padTop: { alignSelf: "stretch", paddingTop: 5, paddingBottom: 4, borderBottomWidth: 1.5 },
  pick: { flexDirection: "row", gap: 12 },
  tile: { flex: 1, alignItems: "flex-start", gap: 10, paddingTop: 14, paddingHorizontal: 13, paddingBottom: 13, borderRadius: 16, borderWidth: 1.5 },
  rd: { position: "absolute", top: 12, right: 12, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  hand: { gap: 10, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 13, borderRadius: 16, borderWidth: 1.5 },
  cfLink: { alignSelf: "flex-start", borderBottomWidth: 1.5, paddingVertical: 2 },
  copy: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderRadius: 12, paddingTop: 5, paddingRight: 5, paddingBottom: 5, paddingLeft: 12 },
  copyPlain: { paddingVertical: 11, paddingHorizontal: 12 },
  copyBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1.5, borderRadius: 9, paddingVertical: 7, paddingHorizontal: 12 },
  copyDown: { transform: [{ translateX: 2 }, { translateY: 2 }] },
  prev: { borderWidth: 1.5, borderRadius: 16, overflow: "hidden" },
  prevRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 14 },
  prevD: { width: 38 },
  prevBar: { width: 4, alignSelf: "stretch", borderRadius: 2 },
  more: { paddingTop: 8, paddingBottom: 10, paddingHorizontal: 14, borderTopWidth: 1, borderStyle: "dashed" },
  trouble: { borderWidth: 1.5, borderStyle: "dashed", borderRadius: 16, overflow: "hidden" },
  troubleHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 13, paddingHorizontal: 14 },
  troubleIn: { gap: 12, paddingHorizontal: 14, paddingBottom: 14 },
  pub: { flexDirection: "row", alignItems: "center", gap: 8 },
  pubDot: { width: 7, height: 7, borderRadius: 4 },
  cfF: { flex: 1, paddingRight: 4 },
  cta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 2, borderRadius: 16, minHeight: 56 },
  ctaDown: { transform: [{ translateX: 4 }, { translateY: 4 }] },
  hint: { marginTop: 10, marginHorizontal: 2 },
  added: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, paddingHorizontal: 13, borderRadius: 14, borderWidth: 2 },
  addedTk: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#26211B", alignItems: "center", justifyContent: "center" },
});
