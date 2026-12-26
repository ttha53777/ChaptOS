/**
 * Create: what the tab bar's + offers (the web's MobileTabBar `.mtb-sheet`). The same
 * choices and gates as the web, laid out for a thumb (~/shell/CreateMenu): grouped by what
 * they're for, with the likeliest one nearest the bar. A choice appears only when this
 * person can save it (nothing here opens a dead end):
 *
 *   For you
 *     Reimbursement   workflow "finance"; the request sheet (~/money/RequestSheet)
 *     Log excuse      always, as on the web; "Which meeting?" (required events I wasn't at and
 *                     haven't an excuse in for), then the excuse pad (~/timeline/Attendance).
 *                     Officers (MANAGE_ATTENDANCE) also pick who it's for; theirs is approved
 *                     as it's filed (POST /api/excuses with brotherId)
 *   Money             workflow "finance" + MANAGE_TREASURY: Log expense, Log revenue
 *                     (~/money/TxForm)
 *   For the chapter
 *     New event       workflow "events" + MANAGE_EVENTS (~/meetings/EventForm)
 *     Add task        MANAGE_TASKS (~/tasks/TaskForm); it starts on me
 *     Pinned note     MANAGE_ANNOUNCEMENTS + the operations "announcement" section on
 *                     (~/today/NoteEditor), with the current note in
 *     IG post         workflow "communications" + MANAGE_INSTAGRAM (~/media/sheets PostForm)
 *
 *   The inked one     officers: Open check-in, naming today's meeting when there is one
 *                     (~/meetings/CheckIn). Everyone else: an excuse for a required meeting
 *                     they weren't at in the last week, one tap from the reason
 *
 * The chosen form comes up over the choices with the slip's drawing in its heading. Backing
 * out lands back on the choices, with what was typed kept for the day (~/shell/draft). Once
 * the server has said yes both fold away and the thing flies to its tab (~/shell/Landing).
 * An excuse is filed optimistically: if it's refused, its pad opens again with the reason in.
 */
import type { Brother, CalendarEvent, Task } from "@/lib/api-types";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { refreshExcuses, useCalendar, useMyAttendance, useMyExcuses } from "~/data/calendar";
import { localDay, useAnnouncement, useLiveCheckIn } from "~/data/home";
import { excuseFor } from "~/data/meetings";
import { keepsBooks, useCategories, visibleExpense } from "~/data/money";
import { TxForm } from "~/money/TxForm";
import { TaskForm } from "~/tasks/TaskForm";
import { viewerOf } from "~/tasks/model";
import { canPin, NoteEditor } from "~/today/NoteEditor";
import { useRoster } from "~/data/tasks";
import { canManage as canMedia } from "~/media/model";
import { PostForm } from "~/media/sheets";
import { errorMessage } from "~/api/errors";
import { checkInCandidates, OpenCheckInSheet } from "~/meetings/CheckIn";
import { EventForm } from "~/meetings/EventForm";
import { canAttendance, canEvents } from "~/meetings/model";
import { useEntryOf } from "~/entry/EntryContext";
import { NO_TERM_LINE, useNoTerm } from "~/entry/term";
import { Icon, type IconName } from "~/icons/Icon";
import { RequestSheet } from "~/money/RequestSheet";
import { haptics } from "~/motion/haptics";
import { excusable } from "~/more/model";
import { Avatar, Tile } from "~/paper/bits";
import { alpha, type Tone } from "~/theme/palette";
import { useTheme } from "~/theme/PaperProvider";
import { ExcuseSheet, fileExcuse } from "~/timeline/Attendance";
import { clockLabel, daysFrom, money, monthDay, relDay, weekdayShort } from "~/today/time";
import { T } from "~/ui/T";
import { PaperArt, type ArtName } from "~/paper/PaperArt";
import { chrome } from "./chrome";
import { CreateMenu, InCreateLayer, type CreateControl, type CreateGroup, type CreateItem } from "./CreateMenu";
import { useDraftScope, useKeptDraft, type Via } from "./draft";
import { land } from "./Landing";
import { Sheet, type ArtFrom } from "./sheets";
import { SkeletonList } from "./states";
import { toast } from "./toast";

type Key = "event" | "task" | "announcement" | "expense" | "revenue" | "reimburse" | "excuse" | "ig";
type Form = Key | "checkin";
/** The member's shortcut is its own slip, so its drawing comes back to the right place. */
const MISSED = "missed";

const FACE: Record<Form, { label: string; art: ArtName; tone: Tone; sub?: string }> = {
  reimburse:    { label: "Reimbursement", art: "reimburse", tone: "sky", sub: "Get paid back" },
  excuse:       { label: "Log excuse", art: "excuse", tone: "lilac", sub: "Missing a meeting" },
  expense:      { label: "Log expense", art: "expense", tone: "rose" },
  revenue:      { label: "Log revenue", art: "revenue", tone: "mint" },
  event:        { label: "New event", art: "event", tone: "sky" },
  task:         { label: "Add task", art: "task", tone: "peach" },
  announcement: { label: "Pinned note", art: "note", tone: "butter" },
  ig:           { label: "IG post", art: "ig", tone: "rose" },
  checkin:      { label: "Open check-in", art: "checkin", tone: "lilac" },
};

export function CreateSheet({ open, onOpen, onClose, ctl, bottom, origin }: {
  open: boolean; onOpen: () => void; onClose: () => void;
  ctl: CreateControl; bottom: number; origin: { x: number; up: number };
}) {
  const me = useEntryOf("ready")?.me ?? null;
  const [form, setForm] = useState<Form | null>(null);
  const [from, setFrom] = useState<ArtFrom | null>(null);
  /** The meeting the excuse pad opens straight onto (the shortcut, or a refused one). */
  const [direct, setDirect] = useState<CalendarEvent | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<Key, string | null>>>({});
  const scope = useDraftScope();
  const today = localDay();
  const finance = !!me?.org?.enabledWorkflows.includes("finance");
  const events = !!me && !!me.org?.enabledWorkflows.includes("events") && canEvents(me);
  const officerA = !!me && canAttendance(me);
  const cats = useCategories(open && finance);
  // The web shows "IG post" to everyone with the communications workflow, but only
  // MANAGE_INSTAGRAM can save one; the phone offers it only to people who can.
  const ig = !!me && !!me.org?.enabledWorkflows.includes("communications") && canMedia(me);
  const cal = useCalendar();
  const att = useMyAttendance();
  const ex = useMyExcuses();
  const live = useLiveCheckIn(false);
  const noTerm = useNoTerm();
  const tasks = !!me && viewerOf(me).canManage;
  const pin = !!me && canPin(me);
  const note = useAnnouncement();
  const books = finance && !!me && keepsBooks(me);
  const termStart = me?.org?.activeTerm?.startDate;

  const groups = useMemo<CreateGroup[]>(() => {
    const item = (k: Key): CreateItem => ({ key: k, ...FACE[k], draft: drafts[k] === scope });
    const mine = [...(finance ? [item("reimburse")] : []), item("excuse")];
    const cash = books ? [item("expense"), item("revenue")] : [];
    const chapter = [
      ...(events ? [item("event")] : []), ...(tasks ? [item("task")] : []),
      ...(pin ? [item("announcement")] : []), ...(ig ? [item("ig")] : []),
    ];
    // one group needs no name
    if (!cash.length && !chapter.length) return [{ items: mine }];
    return [
      { label: "For you", items: mine },
      ...(cash.length ? [{ label: "Money", items: cash }] : []),
      ...(chapter.length ? [{ label: "For the chapter", items: chapter }] : []),
    ];
  }, [finance, books, events, tasks, pin, ig, drafts, scope]);

  const missed = useMemo(() => {
    if (officerA || noTerm || !cal.data || !att.data || !ex.data) return null;
    const e = excusable(cal.data, att.data.attendedEventIds, ex.data, today, termStart).find(x => x.date < today);
    return e && daysFrom(today, e.date) >= -7 ? e : null;
  }, [officerA, noTerm, cal.data, att.data, ex.data, today, termStart]);

  const hero = useMemo<CreateItem | null>(() => {
    if (officerA) {
      const running = live.data && live.data.state !== "closed" ? live.data.event.title : null;
      const next = cal.data ? checkInCandidates(cal.data, live.data, today)[0] : undefined;
      const at = next && next.date === today ? clockLabel(next.time) : null;
      return {
        key: "checkin", ...FACE.checkin,
        sub: running ? `Already open for ${running}`
          : next && next.date === today ? `${next.title}, today${at ? ` at ${at}` : ""}`
          : "Members check themselves in from their phones",
      };
    }
    return missed ? { key: MISSED, art: "excuse", tone: "butter", label: `Couldn't make ${missed.title}?`, sub: `Log an excuse for ${monthDay(missed.date)}` } : null;
  }, [officerA, live.data, cal.data, today, missed]);

  useEffect(() => { if (!open) setForm(null); }, [open]);

  const choose = (key: string, at: ArtFrom) => {
    setDirect(key === MISSED ? missed : null);
    setFrom(at);
    setForm(key === MISSED ? "excuse" : key as Form);
  };
  const back = () => setForm(null);
  const done = () => {
    // nothing goes back to its slip now: the heading's drawing sinks with its sheet
    setFrom(null);
    ctl.out.value = 0;
    setForm(null);
    onClose();
  };
  const added = (k: Form, title: string, meta: string, to: string) => { done(); land({ art: FACE[k].art, tone: FACE[k].tone, title, meta, to }); };
  const refused = (e: CalendarEvent) => {
    // unless you've already moved on to something else (it's still a draft under the +)
    if (chrome.get().stacked) return;
    setFrom(null); setDirect(e); setForm("excuse"); onOpen();
  };
  const via = (k: Form): Via => ({
    art: <PaperArt name={FACE[k].art} tone={k === "excuse" && direct ? "butter" : FACE[k].tone} />,
    from: form === k || form === null ? from : null,
    onDraft: k === "checkin" ? undefined : s => setDrafts(d => ((d[k] ?? null) === s ? d : { ...d, [k]: s })),
  });
  /** Home shows my tasks; everyone else's are on the Tasks page, behind More. */
  const homeOf = (t: Task) => (t.everyone || t.assignments.some(a => a.brotherId === me?.id || me?.roles.some(r => r.id === a.roleId)) ? "today" : "more");

  return (
    <>
      <InCreateLayer>
        <CreateMenu open={open} covered={form != null} groups={groups} hero={hero} ctl={ctl} bottom={bottom} origin={origin} onClose={onClose} onPick={choose} />
      </InCreateLayer>

      {me && finance ? (
        <RequestSheet open={open && form === "reimburse"} onClose={back} onSent={done} via={via("reimburse")}
          meId={me.id} categories={visibleExpense(cats.data)} />
      ) : null}
      <ExcuseFlow open={open && form === "excuse"} direct={direct} onBack={back} via={via("excuse")} officer={officerA} onRefused={refused}
        onFiled={(e, who) => added("excuse", who ? `${who} is excused` : "Excuse filed", `${e.title} · ${monthDay(e.date)}`, "timeline")} />
      {events ? (
        <EventForm open={open && form === "event"} kind="event" onClose={back} via={via("event")} onSaved={(_id, title) => added("event", title, "On the Timeline", "timeline")} />
      ) : null}
      {tasks ? (
        <TaskForm open={open && form === "task"} task={null} onClose={back} via={via("task")}
          onSaved={t => added("task", t.title, t.dueDate ? `Due ${relDay(today, t.dueDate).replace(/^T/, "t")}` : "No due date", homeOf(t))} />
      ) : null}
      {pin ? (
        <NoteEditor open={open && form === "announcement"} current={note.data} onClose={back} via={via("announcement")}
          onSaved={title => added("announcement", title, "Pinned for everyone", "today")} />
      ) : null}
      {/* one form each, so a half-typed expense isn't there when you open revenue */}
      {books ? (["expense", "revenue"] as const).map(k => (
        <TxForm key={k} open={open && form === k} kind={k === "revenue" ? "income" : "expense"} tx={null} cats={cats.data ?? []} onClose={back} via={via(k)}
          onSaved={t => added(k, t.description, `${k === "expense" ? "−" : "+"}${money(t.amount)} · Treasury`, "more")} />
      )) : null}
      {ig ? (
        <PostForm open={open && form === "ig"} post={null} events={cal.data ?? []} onClose={back} via={via("ig")}
          onSaved={p => added("ig", p.title, `${p.type} · Media`, "more")} />
      ) : null}
      {officerA ? (
        <OpenCheckInSheet open={open && form === "checkin"} onClose={back} via={via("checkin")} onOpened={e => added("checkin", e.title, "Check-in is open", "today")} />
      ) : null}
    </>
  );
}

/* ── Log excuse: which meeting, then the pad ──────────────────────────────────── */

function ExcuseFlow({ open, direct, onBack, onFiled, onRefused, officer, via }: {
  open: boolean;
  /** Skip "Which meeting?": the pad opens on this one. */
  direct: CalendarEvent | null;
  onBack: () => void; onFiled: (e: CalendarEvent, forWho: string | null) => void; onRefused: (e: CalendarEvent) => void; officer: boolean; via: Via;
}) {
  const { c } = useTheme();
  const me = useEntryOf("ready")?.me ?? null;
  const noTerm = useNoTerm();
  const cal = useCalendar();
  const att = useMyAttendance();
  const ex = useMyExcuses();
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [draft, setDraft] = useState("");
  const [who, setWho] = useState<Brother | null>(null);
  const [choosing, setChoosing] = useState(false);
  const today = localDay();
  const kept = useKeptDraft({ open, typed: !!draft.trim(), onDraft: via.onDraft });
  useEffect(() => {
    if (!open) return;
    setEvent(null); setChoosing(false);
    if (!kept.resume()) { setDraft(""); setWho(null); }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // the pad keeps its meeting while it slides away
  const [last, setLast] = useState<CalendarEvent | null>(null);
  useEffect(() => { if (event ?? direct) setLast(event ?? direct); }, [event, direct]);

  const loaded = cal.data && att.data && ex.data;
  const termStart = me?.org?.activeTerm?.startDate;
  // for someone else: the term's required meetings (their record is the server's to check)
  const list = !loaded ? [] : who
    ? cal.data!.filter(e => e.mandatory && (!termStart || e.date >= termStart)).sort((a, b) => a.date.localeCompare(b.date))
    : excusable(cal.data!, att.data!.attendedEventIds, ex.data!, today, termStart);
  const anyRequired = !!cal.data?.some(e => e.mandatory);
  const ahead = list.filter(e => e.date >= today);
  const missed = list.filter(e => e.date < today).reverse();

  const file = (reason: string) => {
    const ev = event ?? direct;
    if (!ev) return;
    kept.saved();
    setEvent(null);
    onFiled(ev, who?.name ?? null);
    const refused = () => { kept.keep(); onRefused(ev); };
    if (who) {
      const name = who.name;
      excuseFor(ev.id, who.id, reason).then(
        () => { haptics.success(); toast.show(`${name} is excused`, { detail: `${ev.title} · ${monthDay(ev.date)}` }); },
        e => { haptics.error(); toast.error(`Couldn't excuse ${name}`, { detail: errorMessage(e) }); refused(); },
      );
      return;
    }
    fileExcuse(ev, reason, {
      ok: () => { haptics.soft(); toast.show("Excuse filed", { detail: `${ev.title} · an officer will look at it.` }); },
      refused: restore => { restore(); void refreshExcuses(); refused(); },
    });
  };

  return (
    <>
      <Sheet open={open && !direct} onClose={onBack} art={via.art} from={via.from} title="Which meeting?" kicker={who ? `Log excuse · for ${who.name}` : "Log excuse"} tone="butter" icon="form">
        {officer && !noTerm ? (
          <View style={styles.forRow}>
            <T v="label" color={c.ink3}>For</T>
            <ForChip label="Me" on={!who} onPress={() => { haptics.select(); setWho(null); }} />
            <ForChip label={who ? who.name : "Someone else"} on={!!who} icon={who ? undefined : "people"} onPress={() => { haptics.select(); setChoosing(true); }} />
          </View>
        ) : null}
        {noTerm ? (
          <Quiet icon="cal" line={NO_TERM_LINE} />
        ) : !loaded ? (
          cal.isError || att.isError || ex.isError
            ? <Quiet icon="alert" line="Couldn't load the calendar. Try again in a moment." />
            : <SkeletonList count={3} />
        ) : !list.length ? (
          <Quiet icon="check" tone="mint" line={!anyRequired ? "No required meetings on the calendar yet." : who ? "No required meetings this term." : "Nothing to excuse. You were at every required meeting."} />
        ) : (
          <View style={{ gap: 16 }}>
            {ahead.length ? <Section label="Coming up" events={ahead} today={today} onPick={e => { haptics.select(); setEvent(e); }} /> : null}
            {missed.length ? <Section label="Missed" events={missed} today={today} onPick={e => { haptics.select(); setEvent(e); }} /> : null}
            <T v="meta" color={c.ink3}>{who ? "Filed by you, it's approved right away. If they were marked here, it says so." : "Only officers who take attendance read your reason."}</T>
          </View>
        )}
      </Sheet>
      {(event ?? direct ?? last) ? (
        <ExcuseSheet open={open && !!(event ?? direct)} event={(event ?? direct ?? last)!} draft={draft} setDraft={setDraft} onSubmit={file} forName={who?.name}
          onClose={() => { if (direct) onBack(); else setEvent(null); }} via={direct ? via : undefined} />
      ) : null}
      {officer ? <PersonPicker open={open && choosing} meId={me?.id ?? 0} onClose={() => setChoosing(false)} onPick={b => { setWho(b); setChoosing(false); }} /> : null}
    </>
  );
}

function ForChip({ label, on, icon, onPress }: { label: string; on: boolean; icon?: IconName; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`For ${label}`}
      style={[styles.forChip, { borderColor: on ? c.ink : c.line2, backgroundColor: on ? c.pastel.butter.soft : c.card }]}>
      {icon ? <Icon name={icon} size={13} color={c.ink3} /> : null}
      <T v="pill" color={on ? c.ink : c.ink2} numberOfLines={1} style={{ maxWidth: 150 }}>{label}</T>
    </Pressable>
  );
}

/** Who it's for: the roster with a find line, me left out. */
function PersonPicker({ open, meId, onClose, onPick }: { open: boolean; meId: number; onClose: () => void; onPick: (b: Brother) => void }) {
  const { c } = useTheme();
  const roster = useRoster(open);
  const [q, setQ] = useState("");
  useEffect(() => { if (open) setQ(""); }, [open]);
  const people = (roster.data ?? []).filter(b => b.id !== meId).sort((a, b) => a.name.localeCompare(b.name));
  const shown = q.trim() ? people.filter(b => b.name.toLowerCase().includes(q.trim().toLowerCase())) : people;
  return (
    <Sheet open={open} onClose={onClose} size="tall" title="Who's it for?" kicker="Log excuse" tone="butter" icon="people">
      {!roster.data ? <SkeletonList count={5} /> : (
        <View style={{ gap: 12 }}>
          <View style={[styles.find, { borderColor: c.line2, backgroundColor: c.card }]}>
            <Icon name="search" size={15} color={c.ink3} />
            <TextInput value={q} onChangeText={setQ} placeholder="Find someone" placeholderTextColor={c.faint} accessibilityLabel="Find someone" style={[styles.findIn, { color: c.ink }]} />
          </View>
          <View style={[styles.people, { borderColor: c.line, backgroundColor: c.card }]}>
            {shown.map((b, i) => (
              <Pressable key={b.id} onPress={() => { haptics.select(); onPick(b); }} accessibilityRole="button" accessibilityLabel={b.name}
                style={({ pressed }) => [styles.person, i > 0 && { borderTopWidth: 1, borderTopColor: c.lineSoft }, pressed && { backgroundColor: c.paper2 }]}>
                <Avatar name={b.name} uri={b.avatarUrl ?? null} tone="butter" style={{ width: 32, height: 32, borderRadius: 16 }} />
                <View style={{ flex: 1 }}>
                  <T v="callout" numberOfLines={1}>{b.name}</T>
                  {b.role ? <T v="meta" color={c.ink3} numberOfLines={1}>{b.role}</T> : null}
                </View>
                <Icon name="chev-r" size={14} color={c.ink3} />
              </Pressable>
            ))}
            {!shown.length ? <T v="meta" color={c.ink3} style={{ padding: 14 }}>No one by that name.</T> : null}
          </View>
        </View>
      )}
    </Sheet>
  );
}

function Section({ label, events, today, onPick }: { label: string; events: CalendarEvent[]; today: string; onPick: (e: CalendarEvent) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <T v="label" color={c.ink3} accessibilityRole="header">{label}</T>
      {events.slice(0, 6).map(e => <MeetingRow key={e.id} e={e} today={today} onPress={() => onPick(e)} />)}
    </View>
  );
}

/** A meeting as a torn ticket: a date stub, a perforation, then the name and when. */
function MeetingRow({ e, today, onPress }: { e: CalendarEvent; today: string; onPress: () => void }) {
  const { c } = useTheme();
  const past = e.date < today;
  const d = daysFrom(today, e.date);
  const when = past ? `Missed · ${monthDay(e.date)}` : d <= 6 ? `${relDay(today, e.date)}${e.time ? ` · ${e.time}` : ""}` : `${monthDay(e.date)}${e.time ? ` · ${e.time}` : ""}`;
  const p = c.pastel[past ? "rose" : "butter"];
  const day = Number(e.date.slice(8, 10));
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${e.title}, ${when}`}
      style={({ pressed }) => [styles.row, { backgroundColor: c.card, borderColor: pressed ? c.ink : c.line, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      <View style={[styles.stub, { backgroundColor: p.soft }]}>
        <T v="kicker" color={p.ink} style={{ fontSize: 9.5 }}>{weekdayShort(e.date)}</T>
        <T v="title" color={c.ink} style={{ fontSize: 21, lineHeight: 24 }}>{day}</T>
      </View>
      <View style={[styles.perf, { borderColor: alpha(c.ink, 0.22) }]} />
      <View style={{ flex: 1, gap: 2, paddingVertical: 11 }}>
        <T v="callout" numberOfLines={1}>{e.title}</T>
        <T v="meta" color={past ? p.ink : c.ink3} numberOfLines={1}>{when}</T>
      </View>
      <Icon name="chev-r" size={15} color={c.ink3} />
    </Pressable>
  );
}

function Quiet({ icon, line, tone = "butter" }: { icon: IconName; line: string; tone?: Tone }) {
  const { c } = useTheme();
  return (
    <View style={[styles.quiet, { borderColor: c.line2 }]}>
      <Tile icon={icon} tone={tone} rotate={-4} />
      <T v="body" color={c.ink2} style={{ flex: 1 }}>{line}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingRight: 14, borderWidth: 1.5, borderRadius: 14, overflow: "hidden", minHeight: 58 },
  stub: { width: 54, alignSelf: "stretch", alignItems: "center", justifyContent: "center", gap: 1 },
  perf: { alignSelf: "stretch", borderLeftWidth: 1.5, borderStyle: "dashed", marginVertical: 6, marginLeft: -12 },
  forRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" },
  forChip: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, minHeight: 34 },
  find: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 12, minHeight: 44 },
  findIn: { flex: 1, fontSize: 16, paddingVertical: 8 },
  people: { borderWidth: 1.5, borderRadius: 16, overflow: "hidden" },
  person: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 12, minHeight: 52 },
  quiet: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed" },
});
