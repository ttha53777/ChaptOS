/**
 * The Timeline's line on a phone, as the Timeline mobile mock draws it
 * (_design/Timeline Mobile Mock.html), on the same rules as before (lib/timeline/rows):
 *
 *   Toolbar       the filter chips with counts (ink when on, a lilac offset), the round
 *                 "i" Legend, and the Timeline / Calendar icon switch: one row that sticks
 *                 under the status bar, lifting with a shadow and a rule once stuck
 *   ReviewBand    officers: "N excuses awaiting review" on a taped butter slip → Review
 *   PastBar       "Earlier · N events · N overdue · Show ▾"; also a folded month ahead
 *   TodayMarker   the ink TODAY pill and the rust line
 *   MonthHead     "November 2026 ---- 2 left ▴", the current month on a sky highlighter;
 *                 a past month is quieter and doesn't fold
 *   Spine / Row   a tiny calendar page (the weekday on a band of the category colour),
 *                 a hollow node on the rail, and an airy card: the title with REQ, one
 *                 quiet line (Overdue · Done · Deadline · place · who), and a time column.
 *                 Rows sit apart by their day gap: a little more at two days, an "N days"
 *                 tag on the rail at three or more (upcoming only). Past rows go dashed
 *                 and quiet; an unticked past deadline keeps its weight on a peach wash.
 *   TodayTicket   today's row is a ticket: the sky-washed body (TONIGHT · 7:00 PM, title,
 *                 Required · place), a perforation, and a stub in words ("in 3 hrs",
 *                 "Soon", "Now"); while check-in is open, a tear-off strip under it
 *                 (I'm here → Checked in · Present · 7:02 PM)
 *   EndLine       "Nothing scheduled past Jan 19. Add event →"
 *
 * Motion: rows rise 8pt as a month opens (staggered, capped); a press lifts a card 1pt
 * onto a hard shadow in its colour; a just-added event pops from .96 with its wash fading;
 * delete tears the row off. Check-in: the strip sinks into its shadow, a green sweep runs
 * across, the badge inks in, then it settles as Checked in with a pop and a burst.
 * Reduced: fades only, no burst. Haptics: select on a chip or view, success on check-in.
 */
import type { CalEventType, CalendarEvent } from "@/lib/api-types";
import { LAYERS, daysBetween, dowOf, shortDate, type CalLayer, type MonthGroup } from "@/lib/timeline/rows";
import { memo, useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  Easing, FadeIn, FadeOut, Keyframe, LinearTransition, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { catOf, timeText } from "~/dash/UpNextCard";
import { haptics } from "~/motion/haptics";
import { pressedDim } from "~/motion/press";
import { Sheet } from "~/shell/sheets";
import { alpha } from "~/theme/palette";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { hard } from "~/theme/shadow";
import { useNow } from "~/today/live";
import { parseClock } from "~/today/time";
import { T } from "~/ui/T";
import { catFor, Tape, useLook, type Cat } from "./look";

export const typeOf = (types: CalEventType[] | undefined, slug: string) => types?.find(t => t.slug === slug);
export const catLabel = (types: CalEventType[] | undefined, slug: string) => typeOf(types, slug)?.label ?? slug;

/** The start clock alone ("7:30 PM"), from a range when there is one ("7:30 – 9:00 PM"). */
export function startClock(e: CalendarEvent): string | null {
  const t = timeText(e);
  if (!t) return null;
  const [a, b] = t.split(/\s*–\s*/);
  if (/ (AM|PM)$/.test(a!)) return a!;
  const mer = b?.match(/(AM|PM)$/)?.[1];
  return mer ? `${a} ${mer}` : a!;
}
const minsOf = (clock: string | null) => clock ? parseClock(clock) : null;

/* ── mock glyphs ──────────────────────────────────────────────────────────────── */
function Glyph({ d, size, color, w = 2 }: { d: string; size: number; color: string; w?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /></Svg>;
}
function CalGlyph({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Rect x={3.5} y={5} width={17} height={15} rx={3} /><Path d="M3.5 10h17M8 3v4M16 3v4" />
    </Svg>
  );
}
const LINE_D = "M6 4v16M6 7h11M6 12h8M6 17h12";
const ALERT_D = "M12 8v5M12 16.5v.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z";
const TICK_D = "M5.5 12.5l4.2 4.2 8.8-9.4";

/* ── toolbar ──────────────────────────────────────────────────────────────────── */

export type TimelineView = "timeline" | "calendar";

/** The sticky row: chips · i · view switch (`.bar`). Bleeds to the screen edges. */
export function Toolbar({ value, counts, onChange, view, onView, types, workflows, stuck }: {
  value: CalLayer; counts: Record<CalLayer, number>; onChange: (l: CalLayer) => void;
  view: TimelineView; onView: (v: TimelineView) => void; types: CalEventType[] | undefined; workflows: string[]; stuck: boolean;
}) {
  const { c } = useTheme();
  const [legend, setLegend] = useState(false);
  const shown = (types ?? []).filter(t => !t.hidden && (t.workflowId == null || workflows.includes(t.workflowId))).sort((a, b) => a.displayOrder - b.displayOrder);
  return (
    <View style={[styles.bar, { backgroundColor: alpha(c.paper, 0.94) }, stuck && { borderBottomColor: c.line, boxShadow: "0 6px 12px -10px rgba(0,0,0,0.3)" }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
          <View style={{ flexDirection: "row", gap: 6 }} accessibilityRole="tablist" accessibilityLabel="Filter events">
            {LAYERS.map(l => {
              const on = l.id === value;
              return (
                <Pressable key={l.id} accessibilityRole="tab" accessibilityState={{ selected: on }}
                  onPress={() => { if (!on) { haptics.select(); onChange(l.id); } }}
                  style={({ pressed }) => [styles.chip, on ? [{ backgroundColor: c.ink, borderColor: c.ink }, hard(c.pastel.lilac.fill, 2)] : { backgroundColor: c.card, borderColor: c.line2 }, pressed && !on && { backgroundColor: c.paper2 }]}>
                  <T v="callout" size={13} lh={1.2} color={on ? c.paper : c.ink2} style={{ fontFamily: on ? "Inter-600" : "Inter-500" }}>{l.label}</T>
                  <T v="mono" size={11} lh={1.2} ls={0} color={on ? c.paper : c.ink2} style={{ opacity: 0.75 }}>{counts[l.id]}</T>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        {/* the mask: the chips fade out over their last 28pt */}
        <View pointerEvents="none" style={styles.fade}>
          <Svg width="100%" height="100%">
            <Defs><LinearGradient id="chipfade" x1="0" x2="1" y1="0" y2="0"><Stop offset="0" stopColor={c.paper} stopOpacity={0} /><Stop offset="1" stopColor={c.paper} stopOpacity={1} /></LinearGradient></Defs>
            <Rect width="100%" height="100%" fill="url(#chipfade)" />
          </Svg>
        </View>
      </View>
      <View style={styles.tools}>
        <Pressable onPress={() => setLegend(true)} accessibilityRole="button" accessibilityLabel="Legend"
          style={({ pressed }) => [styles.lg, { borderColor: c.line2, backgroundColor: c.card }, pressed && pressedDim]}>
          <T v="mono" size={12} lh={1.2} ls={0} color={c.ink2} style={{ fontFamily: "PlexMono-600", fontWeight: "700" }}>i</T>
        </Pressable>
        <View accessibilityRole="radiogroup" accessibilityLabel="View" style={[styles.vt, { borderColor: c.line, backgroundColor: c.paper2 }]}>
          {(["timeline", "calendar"] as const).map(v => {
            const on = view === v;
            return (
              <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={v === "timeline" ? "Timeline" : "Calendar"}
                onPress={() => { if (!on) { haptics.select(); onView(v); } }}
                style={[styles.vtBtn, on && [{ backgroundColor: c.ink }, hard(c.pastel.lilac.fill, 2)]]}>
                {v === "timeline" ? <Glyph d={LINE_D} size={16} w={2.1} color={on ? c.paper : c.ink2} /> : <CalGlyph size={17} color={on ? c.paper : c.ink2} />}
              </Pressable>
            );
          })}
        </View>
      </View>
      <Sheet open={legend} onClose={() => setLegend(false)} look="paper" kicker="Timeline" title="Legend" tone="lilac">
        <View style={styles.legendGrid}>
          {shown.map(t => (
            <View key={t.slug} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: catFor(t.slug, t, c).ink }]} />
              <T v="body" size={15} lh={1.3}>{t.label}</T>
            </View>
          ))}
          <View style={styles.legendItem}>
            <View style={[styles.reqKey, { backgroundColor: c.ink }]}><T v="mono" size={9} lh={1.2} ls={0.8 / 9} color={c.paper} style={{ fontFamily: "PlexMono-600", fontWeight: "700" }}>REQ</T></View>
            <T v="body" size={15} lh={1.3}>Attendance taken</T>
          </View>
        </View>
      </Sheet>
    </View>
  );
}

/** The officer's slip: taped butter paper, tilted, "N excuses awaiting review", Review. */
export function ReviewBand({ count, onReview }: { count: number; onReview: () => void }) {
  const { c } = useTheme();
  const look = useLook();
  const words = `${count} excuse${count === 1 ? "" : "s"} awaiting review`;
  return (
    <Animated.View entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)} style={{ marginTop: 4 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${words}. Review`} onPress={onReview}
        style={({ pressed }) => [styles.review, { backgroundColor: look.night ? "#E9CF8C" : c.pastel.butter.fill }, pressed && pressedDim]}>
        <Tape tint={c.paper3} rotate={-3} style={styles.reviewTape} />
        <Glyph d={ALERT_D} size={17} w={2.2} color="#26211B" />
        <T v="bodyStrong" size={15} lh={1.3} color="#26211B" style={{ flex: 1 }}>{words}</T>
        <View style={styles.reviewGo}><T v="bodyStrong" size={14} lh={1.2} color="#26211B" style={{ fontFamily: "Inter-700" }}>Review</T></View>
      </Pressable>
    </Animated.View>
  );
}

/* ── the line ─────────────────────────────────────────────────────────────────── */

export function PastBar({ label, count, overdue, open, ahead, onPress }: { label: string; count: string; overdue?: number; open: boolean; ahead?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const look = useLook();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress}
      style={({ pressed }) => [styles.fold, { borderColor: c.line2, backgroundColor: pressed ? c.paper2 : "transparent" }, ahead && { marginTop: 16 }]}>
      <T v="bodyStrong" size={15.5} lh={1.3}>{label}</T>
      <T v="body" size={14.5} lh={1.3} color={look.ink3}>{count}</T>
      {overdue ? (
        <View style={[styles.od, { backgroundColor: c.pastel.peach.soft, borderColor: c.pastel.peach.border }]}>
          <T v="bodyStrong" size={12.5} lh={1.3} color={c.pastel.peach.ink}>{`${overdue} overdue`}</T>
        </View>
      ) : null}
      <View style={{ flex: 1 }} />
      <T v="mono" size={11.5} lh={1.2} ls={0} color={look.ink3}>{open ? "Hide ▴" : "Show ▾"}</T>
    </Pressable>
  );
}

export function TodayMarker({ today, onLayout }: { today: string; onLayout?: (e: LayoutChangeEvent) => void }) {
  const { c } = useTheme();
  const label = `TODAY · ${dowOf(today).toUpperCase()} ${shortDate(today).toUpperCase()}`;
  return (
    <View style={styles.todayRow} onLayout={onLayout} accessibilityRole="header" accessibilityLabel={label}>
      <View style={[styles.todayPill, { backgroundColor: c.ink }, hard(c.pastel.peach.fill, 2.5)]}>
        <T v="mono" size={11.5} lh={1.3} ls={0.9 / 11.5} color={c.paper}>{label}</T>
      </View>
      <View style={[styles.todayLine, { backgroundColor: c.pastel.peach.ink }]} />
    </View>
  );
}

export function MonthHead({ group, past, open, onToggle }: { group: MonthGroup; past?: boolean; open?: boolean; onToggle?: () => void }) {
  const { c } = useTheme();
  const look = useLook();
  const count = group.events.length;
  const required = group.events.filter(e => e.mandatory).length;
  const cnt = past ? `${count} event${count === 1 ? "" : "s"}`
    : `${count} ${group.isCurrentMonth ? "left" : `event${count === 1 ? "" : "s"}`}${required > 0 ? ` · ${required} required` : ""}`;
  const body = (
    <>
      <View>
        {group.isCurrentMonth && !past ? <View style={[styles.monthMark, { backgroundColor: c.pastel.sky.fill, opacity: look.markOp }]} /> : null}
        <T v="hero" size={25} lh={1.1} ls={-0.8 / 25} color={past ? c.ink2 : c.ink} style={{ fontFamily: "Bricolage-700" }}>{group.monthLabel}</T>
      </View>
      <T v="mono" size={11.5} lh={1.2} ls={0} color={look.ink3} style={styles.yr}>{String(group.year)}</T>
      <View style={[styles.rule, { borderTopColor: c.line2 }]} />
      <T v="mono" size={11.5} lh={1.2} ls={0} color={look.ink3} style={{ fontFamily: "PlexMono-400" }}>{cnt}</T>
      {!past ? <T v="mono" size={11.5} lh={1.2} ls={0} color={look.ink3} style={{ fontFamily: "PlexMono-400" }}>{open ? "▴" : "▾"}</T> : null}
    </>
  );
  if (past || !onToggle) return <View style={styles.month} accessibilityRole="header">{body}</View>;
  return (
    <Pressable style={styles.month} accessibilityRole="button" accessibilityState={{ expanded: !!open }}
      accessibilityLabel={`${group.monthLabel} ${group.year}, ${cnt}`} onPress={onToggle}>{body}</Pressable>
  );
}

/** Today's check-in, for the ticket's tear-off strip. */
export type TodayCheckIn = { eventId: number; here: boolean; at: string | null; onCheckIn: () => Promise<boolean> } | null;

/**
 * One month's line. Memoized, as is each Row: opening an event must not re-render every
 * card under the sheet that's sliding up, so everything passed in is stable (the maps come
 * from the memoized rows, the callbacks are the screen's useCallbacks, `block` names the
 * month for the layout callbacks).
 */
export const Spine = memo(function Spine({ block, events, types, today, past, doneById, ownerById, landed, tearing, checkIn, onOpen, onRowLayout, onLayoutY }: {
  block: string; events: CalendarEvent[]; types: CalEventType[] | undefined; today: string; past?: boolean;
  doneById?: ReadonlyMap<number, boolean>; ownerById?: ReadonlyMap<number, string>; landed?: number | null;
  /** The row being deleted: it tears off (tilts, drops, fades) as it leaves. */
  tearing?: number | null;
  checkIn?: TodayCheckIn;
  onOpen: (e: CalendarEvent) => void; onRowLayout?: (block: string, id: number, y: number) => void; onLayoutY?: (block: string, y: number) => void;
}) {
  const { c } = useTheme();
  return (
    <Animated.View style={styles.spine} layout={LinearTransition.duration(260).reduceMotion(ReduceMotion.System)}
      onLayout={onLayoutY ? (e: LayoutChangeEvent) => onLayoutY(block, e.nativeEvent.layout.y) : undefined}>
      <View style={[styles.rail, { backgroundColor: c.line }]} />
      {events.map((e, i) => {
        const prev = !past && i > 0 ? events[i - 1]! : null;
        const g = prev ? daysBetween(prev.date, e.date) : 0;
        return (
          <View key={e.id}>
            {g >= 3 ? <GapTag days={g} /> : null}
            <Row block={block} event={e} types={types} today={today} past={!!past} i={i} sp2={g === 2}
              done={doneById?.get(e.id)} owner={ownerById?.get(e.id)} landed={landed === e.id} torn={tearing === e.id}
              checkIn={checkIn && checkIn.eventId === e.id ? checkIn : null} onOpen={onOpen} onLayout={onRowLayout} />
          </View>
        );
      })}
    </Animated.View>
  );
});

function GapTag({ days }: { days: number }) {
  const { c } = useTheme();
  const look = useLook();
  return (
    <View style={styles.gap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.gapTag, { backgroundColor: c.paper, borderColor: c.line2 }]}>
        <T v="mono" size={10.5} lh={1} ls={0} color={look.ink3}>{`${days} days`}</T>
      </View>
    </View>
  );
}

/** The tear: the card tilts, drops 22pt and fades as its slot closes. Reduced: a fade. */
const TEAR = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }, { rotate: "0deg" }] },
  35: { opacity: 1, transform: [{ translateY: -3 }, { rotate: "1.5deg" }] },
  100: { opacity: 0, transform: [{ translateY: 22 }, { rotate: "-5deg" }] },
});

function Stub({ date, cat, dim }: { date: string; cat: Cat; dim: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.stub, { backgroundColor: c.card, borderColor: c.line }, dim && { opacity: 0.55 }]}>
      <View style={[styles.stubW, { backgroundColor: cat.fill }]}>
        <T v="mono" size={9.5} lh={1} ls={0.9 / 9.5} color="#26211B" align="center" style={{ fontFamily: "PlexMono-600" }}>{dowOf(date).toUpperCase()}</T>
      </View>
      <T v="title" size={19} lh={1} ls={-0.5 / 19} style={{ fontFamily: "Bricolage-700", paddingTop: 4, paddingBottom: 5 }}>{Number(date.slice(8, 10))}</T>
    </View>
  );
}

/** `@keyframes rise`: up 8pt and in. */
function riseIn(duration: number, delay: number) {
  return () => {
    "worklet";
    const cfg = { duration, easing: Easing.out(Easing.cubic) };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: 8 }] },
      animations: { opacity: withDelay(delay, withTiming(1, cfg)), transform: [{ translateY: withDelay(delay, withTiming(0, cfg)) }] },
    };
  };
}

const Row = memo(function Row({ block, event, types, today, past, done, owner, i, sp2, landed, torn, checkIn, onOpen, onLayout }: {
  block: string; event: CalendarEvent; types: CalEventType[] | undefined; today: string; past: boolean; done?: boolean; owner?: string;
  i: number; sp2: boolean; landed: boolean; torn: boolean; checkIn: TodayCheckIn; onOpen: (e: CalendarEvent) => void; onLayout?: (block: string, id: number, y: number) => void;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const look = useLook();
  const cat = catFor(event.category, typeOf(types, event.category), c);
  const overdue = past && done === false;
  const isToday = !past && event.date === today;
  const quiet = past && !overdue;
  const clock = startClock(event);
  const deadline = event.category === "deadline";
  const label = catLabel(types, event.category);

  // A just-added event lands: pop from .96 while its wash fades.
  const pop = useSharedValue(1);
  const wash = useSharedValue(0);
  useEffect(() => {
    if (!landed) return;
    wash.value = withSequence(withTiming(1, { duration: m.t(60) }), withTiming(0, { duration: m.t(500) }));
    if (!m.reduced) pop.value = withSequence(withTiming(0.96, { duration: m.t(60) }), withSpring(1, m.spring("pop")));
  }, [landed]); // eslint-disable-line react-hooks/exhaustive-deps
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const washStyle = useAnimatedStyle(() => ({ opacity: wash.value }));

  const enter = m.reduced ? FadeIn.duration(200) : riseIn(m.t(320), m.t(Math.min(i, 8) * 30));
  const a11y = [event.title, label, event.mandatory ? "Required" : null, overdue ? "Overdue" : null, done ? "Done" : null, `${dowOf(event.date)} ${shortDate(event.date)}`, timeText(event), event.location, owner].filter(Boolean).join(", ");

  return (
    <Animated.View entering={enter} exiting={torn ? (m.reduced ? FadeOut.duration(200) : TEAR.duration(m.t(360))) : undefined}
      onLayout={onLayout ? (e: LayoutChangeEvent) => onLayout(block, event.id, e.nativeEvent.layout.y) : undefined}>
      <Pressable onPress={() => onOpen(event)} accessibilityRole="button" accessibilityLabel={a11y} style={[styles.row, sp2 && { paddingTop: 12 }]}>
        {({ pressed }) => (
          <>
            <Stub date={event.date} cat={cat} dim={quiet} />
            <View style={[styles.node, quiet && { opacity: 0.55 }]}>
              <View style={[styles.dot, { borderColor: cat.ink, backgroundColor: isToday ? cat.ink : c.card, boxShadow: `0 0 0 4px ${c.paper}` }, isToday && { transform: [{ scale: 1.2 }] }]} />
            </View>
            {isToday ? (
              <Animated.View style={[{ flex: 1, minWidth: 0 }, popStyle]}>
                <TodayTicket event={event} cat={cat} checkIn={checkIn} />
                <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: cat.soft, borderRadius: 16 }, washStyle]} />
              </Animated.View>
            ) : (
              <Animated.View style={[styles.card,
                { backgroundColor: c.card, borderColor: alpha(c.line, 0.75), boxShadow: "0 1px 2px rgba(38,33,27,0.04)" },
                quiet && { backgroundColor: "transparent", borderStyle: "dashed", borderColor: c.line, boxShadow: "none" },
                overdue && { backgroundColor: c.pastel.peach.soft, borderColor: c.pastel.peach.border },
                pressed && !quiet && [{ borderColor: c.ink, transform: [{ translateX: -1 }, { translateY: -1 }] }, hard(cat.fill, 3)],
                popStyle]}>
                <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: cat.soft, borderRadius: 15 }, washStyle]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.trow}>
                    <T v="bodyStrong" size={16} lh={1.3} ls={-0.1 / 16} numberOfLines={1} color={quiet ? c.ink2 : c.ink} style={[{ flexShrink: 1 }, done && { textDecorationLine: "line-through", textDecorationColor: c.line2 }]}>{event.title}</T>
                    {event.mandatory ? <Req /> : null}
                  </View>
                  <SubLine parts={[
                    overdue ? { t: "Overdue", color: c.pastel.peach.ink, bold: true } : null,
                    done ? { t: "✓ Done", color: c.pastel.mint.ink, bold: true } : null,
                    deadline ? { t: "Deadline" } : null,
                    event.location ? { t: event.location } : null,
                    owner ? { t: owner } : null,
                  ]} color={look.ink3} />
                </View>
                <View style={[styles.when, { borderLeftColor: alpha(c.line2, 0.8) }]}>
                  {clock ? (
                    <>
                      <T v="mono" size={15} lh={1} ls={-0.3 / 15} color={quiet ? c.ink2 : c.ink} style={{ fontFamily: "PlexMono-600" }}>{clock.replace(/ (AM|PM)$/, "")}</T>
                      <T v="mono" size={9.5} lh={1} ls={1 / 9.5} color={look.ink3}>{clock.slice(-2)}</T>
                    </>
                  ) : <T v="mono" size={9.5} lh={1} ls={1 / 9.5} color={look.ink3}>{deadline ? "DUE" : "ALL DAY"}</T>}
                </View>
              </Animated.View>
            )}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
});

/** One quiet line, parts joined by a faint "·" (`.sub`). */
function SubLine({ parts, color, strong }: { parts: ({ t: string; color?: string; bold?: boolean } | null)[]; color: string; strong?: string }) {
  const shown = parts.filter((p): p is { t: string; color?: string; bold?: boolean } => p != null);
  if (!shown.length) return null;
  return (
    <T v="meta" size={13} lh={1.35} color={color} numberOfLines={1} style={{ marginTop: 4 }}>
      {shown.map((p, i) => (
        <T key={i} v="meta" size={13} lh={1.35} color={p.color ?? (p.bold ? strong ?? color : color)} style={p.bold ? { fontFamily: p.color ? "Inter-700" : "Inter-600" } : undefined}>
          {i > 0 ? <T v="meta" size={13} color={color} style={{ opacity: 0.6 }}>{"  ·  "}</T> : null}{p.t}
        </T>
      ))}
    </T>
  );
}

/* ── today ────────────────────────────────────────────────────────────────────── */

/** "in 3 hrs" / "in 25 min" / "Soon" / "Now" / "Today", the way the mock's door stub says it. */
function relWords(startMin: number | null, nowMin: number): { lead: string; big: string } {
  if (startMin == null) return { lead: "", big: "Today" };
  const left = startMin - nowMin;
  if (left <= 0) return { lead: "", big: "Now" };
  if (left <= 10) return { lead: "", big: "Soon" };
  if (left < 60) return { lead: "in", big: `${Math.round(left / 5) * 5} min` };
  const h = Math.round(left / 60);
  return { lead: "in", big: `${h} hr${h === 1 ? "" : "s"}` };
}

function TodayTicket({ event, cat, checkIn }: { event: CalendarEvent; cat: Cat; checkIn: TodayCheckIn }) {
  const { c } = useTheme();
  const look = useLook();
  const now = useNow(true, false);
  const clock = startClock(event);
  const sm = minsOf(clock);
  const d = new Date(now);
  const r = relWords(sm, d.getHours() * 60 + d.getMinutes());
  const night = sm != null && sm >= 17 * 60;
  const when = night ? "TONIGHT" : "TODAY";
  return (
    <View style={[styles.ticket, { backgroundColor: c.card, borderColor: c.ink }, hard(cat.fill, 3)]}>
      <View style={{ flexDirection: "row" }}>
        <View style={[styles.tm, { backgroundColor: cat.soft }]}>
          <T v="mono" size={10.5} lh={1.3} ls={1 / 10.5} color={cat.ink} style={{ fontFamily: "PlexMono-600" }}>{clock ? `${when} · ${clock}` : "TODAY"}</T>
          <T v="title" size={17} lh={1.15} ls={-0.4 / 17} numberOfLines={2} style={{ fontFamily: "Bricolage-700", marginTop: 3 }}>{event.title}</T>
          <SubLine parts={[event.mandatory ? { t: "Required", color: cat.ink, bold: true } : null, event.location ? { t: event.location } : null]} color={c.ink2} />
        </View>
        <View style={[styles.pf, { borderLeftColor: c.ink }]} />
        <View style={styles.door} accessible accessibilityLabel={`${r.lead ? `${r.lead} ` : ""}${r.big}, ${when.toLowerCase()}`}>
          <T v="mono" size={9.5} lh={1} ls={1 / 9.5} color={look.ink3}>{r.lead ? r.lead.toUpperCase() : " "}</T>
          <T v="title" size={21} lh={1} ls={-0.5 / 21} style={{ fontFamily: "Bricolage-700" }}>{r.big}</T>
          <T v="mono" size={9.5} lh={1} ls={1 / 9.5} color={look.ink3}>{when}</T>
        </View>
      </View>
      {checkIn ? <CheckInStrip ck={checkIn} title={event.title} /> : null}
    </View>
  );
}

function Burst() {
  const { c } = useTheme();
  const m = useMotion();
  if (m.reduced) return null;
  return (
    <View pointerEvents="none" style={styles.burst}>
      {[0, 60, 120, 180, 240, 300].map(r => <Ray key={r} r={r} color={c.pastel.mint.ink} />)}
    </View>
  );
}
function Ray({ r, color }: { r: number; color: string }) {
  const m = useMotion();
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(m.t(100), withTiming(1, { duration: m.t(550), easing: Easing.out(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({
    opacity: p.value < 0.6 ? 1 : 1 - (p.value - 0.6) / 0.4,
    transform: [{ rotate: `${r}deg` }, { translateY: 8 - p.value * 11 }, { scaleY: 0.4 + 0.6 * p.value }],
  }));
  return <Animated.View style={[styles.ray, { backgroundColor: color }, st]} />;
}

/** The tear-off strip under today's ticket: I'm here → Checked in. */
function CheckInStrip({ ck, title }: { ck: NonNullable<TodayCheckIn>; title: string }) {
  const { c } = useTheme();
  const m = useMotion();
  const [going, setGoing] = useState(false);
  const [fresh, setFresh] = useState(false);
  const sweep = useSharedValue(0);
  const pulse = useSharedValue(1);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (ck.here || m.reduced) return;
    pulse.value = withRepeat(withSequence(withTiming(0.35, { duration: 800 }), withTiming(1, { duration: 800 })), -1);
  }, [ck.here]); // eslint-disable-line react-hooks/exhaustive-deps
  const sweepStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: sweep.value }] }));
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const tap = async () => {
    if (going) return;
    setGoing(true);
    if (!m.reduced) sweep.value = withTiming(1, { duration: 380, easing: Easing.bezier(0.3, 0.7, 0.2, 1) });
    const ok = await ck.onCheckIn();
    sweep.value = 0;
    setGoing(false);
    if (ok) {
      haptics.success();
      setFresh(true);
      if (!m.reduced) { pop.value = 0.6; pop.value = withSpring(1, m.spring("pop")); }
      setTimeout(() => setFresh(false), 900);
    }
  };

  const at = ck.at ? new Date(ck.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null;
  if (ck.here) {
    return (
      <View style={[styles.ckWrap, styles.ckWrapHere, { backgroundColor: c.card, borderTopColor: c.ink }]}>
        <View style={[styles.ckin, { backgroundColor: c.pastel.mint.fill, borderColor: c.ink }]} accessibilityRole="text" accessibilityLabel={`Checked in. Present${at ? ` at ${at}` : ""}`}>
          <Animated.View style={[styles.badge, { backgroundColor: "#26211B", borderColor: "#26211B" }, popStyle]}>
            <Glyph d={TICK_D} size={20} w={3} color="#FFFCF6" />
            {fresh ? <Burst /> : null}
          </Animated.View>
          <View style={styles.ckTx}>
            <T v="title" size={18} lh={1.05} ls={-0.5 / 18} color="#26211B" style={{ fontFamily: "Bricolage-700" }}>Checked in</T>
            <T v="mono" size={9.5} lh={1.2} ls={0.9 / 9.5} color="#155F44" numberOfLines={1} style={{ fontFamily: "PlexMono-600" }}>{`PRESENT${at ? ` · ${at}` : ""}`}</T>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.ckWrap, { backgroundColor: c.card, borderTopColor: c.ink }]}>
      <Pressable onPress={() => void tap()} accessibilityRole="button" accessibilityLabel={`I'm here: check in to ${title}`}
        style={({ pressed }) => [styles.ckin, { backgroundColor: c.pastel.mint.fill, borderColor: c.ink, overflow: "hidden" },
          pressed || going ? { transform: [{ translateX: 4 }, { translateY: 4 }] } : hard(c.ink, 4)]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sweep, sweepStyle]} />
        <View style={[styles.badge, going ? { backgroundColor: "#26211B", borderColor: "#26211B" } : { backgroundColor: "#FFFCF6", borderColor: "#26211B", boxShadow: "inset 0 -3px 0 rgba(38,33,27,0.12)" }]}>
          <Glyph d={TICK_D} size={20} w={3} color={going ? "#FFFCF6" : "#26211B"} />
        </View>
        <View style={styles.ckTx}>
          <T v="title" size={20} lh={1.05} ls={-0.5 / 20} color="#26211B" style={{ fontFamily: "Bricolage-700" }}>I&apos;m here</T>
          <View style={styles.live}>
            <Animated.View style={[styles.liveDot, pulseStyle]} />
            <T v="mono" size={9.5} lh={1.2} ls={0.9 / 9.5} color="#155F44" numberOfLines={1} style={{ fontFamily: "PlexMono-600" }}>CHECK-IN IS OPEN</T>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

export function Req() {
  const { c } = useTheme();
  const look = useLook();
  return (
    <View style={[styles.req, { borderColor: c.line2 }]}>
      <T v="mono" size={9} lh={1} ls={1.1 / 9} color={look.ink3} style={{ fontFamily: "PlexMono-600", fontWeight: "700" }}>REQ</T>
    </View>
  );
}

export function EndLine({ last, onAdd }: { last: string; onAdd?: () => void }) {
  const { c } = useTheme();
  const look = useLook();
  return (
    <View style={styles.end}>
      <View style={[styles.endDot, { borderColor: c.line2 }]} />
      <T v="body" size={14} lh={1.3} color={look.ink3}>{`Nothing scheduled past ${shortDate(last)}.`}</T>
      {onAdd ? (
        <Pressable onPress={onAdd} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [[styles.endAdd, { borderBottomColor: c.ink2 }], pressed && pressedDim]}>
          <T v="bodyStrong" size={14} lh={1.3}>Add event →</T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** "No events on this filter." and, off All, "Show all events". */
export function FilterEmpty({ onAll }: { onAll?: () => void }) {
  const { c } = useTheme();
  const look = useLook();
  return (
    <View style={{ alignItems: "center", paddingVertical: 64, gap: 14 }}>
      <T v="body" size={15} color={look.ink3} style={{ fontStyle: "italic" }}>No events on this filter.</T>
      {onAll ? (
        <Pressable onPress={onAll} accessibilityRole="button" style={({ pressed }) => [[styles.ghost, { borderColor: c.line2, backgroundColor: c.card }], pressed && { transform: [{ translateX: 1 }, { translateY: 1 }] }]}>
          <T v="bodyStrong" size={14} lh={1.2}>Show all events</T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Block({ children, gap = 0 }: { children: ReactNode; gap?: number }) {
  return <Animated.View layout={LinearTransition.duration(220).reduceMotion(ReduceMotion.System)} style={{ gap }}>{children}</Animated.View>;
}

/** Kept for callers that colour by category without the Timeline's service teal. */
export { catOf };

const styles = StyleSheet.create({
  bar: { marginHorizontal: -16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: "transparent" },
  chips: { paddingLeft: 16, paddingRight: 18 },
  chip: { flexDirection: "row", alignItems: "baseline", gap: 6, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1.5, minHeight: 36 },
  fade: { position: "absolute", right: 0, top: 0, bottom: 0, width: 28 },
  tools: { flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 16 },
  lg: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  vt: { flexDirection: "row", borderRadius: 999, borderWidth: 1.5, padding: 3 },
  vtBtn: { width: 36, height: 30, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  legendGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  legendItem: { width: "50%", flexDirection: "row", alignItems: "center", gap: 10 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  reqKey: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  review: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16,
    borderTopLeftRadius: 3, borderTopRightRadius: 3, borderBottomRightRadius: 14, borderBottomLeftRadius: 3, transform: [{ rotate: "0.6deg" }],
    boxShadow: [{ offsetX: 2, offsetY: 3, blurRadius: 0, spreadDistance: 0, color: "rgba(38,33,27,0.12)" }] },
  reviewTape: { position: "absolute", top: -9, left: 30, zIndex: 3 },
  reviewGo: { borderBottomWidth: 1.5, borderBottomColor: "#26211B" },
  fold: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1.5, borderStyle: "dashed", minHeight: 54 },
  od: { paddingVertical: 2, paddingHorizontal: 9, borderRadius: 999, borderWidth: 1 },
  todayRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 20, marginBottom: 2 },
  todayPill: { paddingVertical: 5, paddingHorizontal: 13, borderRadius: 999 },
  todayLine: { flex: 1, height: 2, borderRadius: 2 },
  month: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 24, marginBottom: 8 },
  monthMark: { position: "absolute", left: -3, right: -3, bottom: 2, height: "46%", borderTopLeftRadius: 10, borderTopRightRadius: 14, borderBottomRightRadius: 15, borderBottomLeftRadius: 9, transform: [{ rotate: "-0.8deg" }] },
  yr: { alignSelf: "flex-end", marginLeft: -4, marginBottom: 4, fontFamily: "PlexMono-400" },
  rule: { flex: 1, height: 0, borderTopWidth: 1.5, borderStyle: "dashed", marginTop: 4 },
  spine: { position: "relative" },
  rail: { position: "absolute", left: 60, top: 8, bottom: 8, width: 2, borderRadius: 2 },
  gap: { height: 24, flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: -2, zIndex: 1 },
  gapTag: { marginLeft: 47, paddingVertical: 4, paddingHorizontal: 8, borderWidth: 1, borderStyle: "dashed", borderRadius: 999 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 5 },
  stub: { width: 46, borderRadius: 9, overflow: "hidden", borderWidth: 1.5, alignItems: "center" },
  stubW: { alignSelf: "stretch", paddingTop: 4, paddingBottom: 3 },
  node: { width: 30, alignSelf: "stretch", alignItems: "center", justifyContent: "center", zIndex: 1 },
  dot: { width: 11, height: 11, borderRadius: 7, borderWidth: 2.5 },
  card: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1.5 },
  trow: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  req: { paddingVertical: 3, paddingHorizontal: 6, borderRadius: 5, borderWidth: 1.2 },
  when: { alignSelf: "stretch", alignItems: "flex-end", justifyContent: "center", gap: 5, paddingLeft: 12, borderLeftWidth: 1.5, borderStyle: "dashed", minWidth: 52 },
  ticket: { flex: 1, minWidth: 0, borderRadius: 16, borderWidth: 1.5, overflow: "hidden" },
  tm: { flex: 1, minWidth: 0, paddingVertical: 14, paddingRight: 14, paddingLeft: 16 },
  pf: { width: 0, borderLeftWidth: 1.5, borderStyle: "dashed", marginVertical: 8 },
  door: { width: 80, alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, paddingHorizontal: 6 },
  ckWrap: { borderTopWidth: 1.5, borderStyle: "dashed", paddingTop: 10, paddingLeft: 10, paddingRight: 14, paddingBottom: 14 },
  ckWrapHere: { paddingTop: 9, paddingBottom: 10 },
  ckin: { flexDirection: "row-reverse", alignItems: "center", gap: 12, minHeight: 58, paddingVertical: 9, paddingRight: 11, paddingLeft: 16, borderRadius: 13, borderWidth: 2 },
  sweep: { backgroundColor: "rgba(27,129,91,0.16)", transformOrigin: "0% 50%" },
  badge: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: "center", justifyContent: "center", zIndex: 1 },
  ckTx: { flex: 1, minWidth: 0, gap: 3, zIndex: 1 },
  live: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#1B815B" },
  burst: { position: "absolute", left: "50%", top: "50%", width: 0, height: 0 },
  ray: { position: "absolute", left: -1.5, top: -28, width: 3, height: 7, borderRadius: 2, transformOrigin: "1.5px 28px" },
  end: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, marginTop: 26 },
  endDot: { width: 10, height: 10, borderRadius: 6, borderWidth: 2, borderStyle: "dashed" },
  endAdd: { borderBottomWidth: 1.5, paddingBottom: 1 },
  ghost: { paddingVertical: 9, paddingHorizontal: 16, minHeight: 40, borderRadius: 999, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});
