/**
 * The Timeline's Calendar view on a phone, as the Timeline mobile mock draws it (`.cal`):
 * an ink-bordered card on a sky offset with lilac tape, "November 2026", Today (when you've
 * paged away) and round ‹ ›, mono SUN–SAT, then the month's days only. Each day holds its
 * number and up to three dots in the category colour; past days go quiet; today is inked
 * in with a peach offset. A day opens its sheet (`daySheet`): the long date, "N on the
 * books · attendance taken" or "An open day.", its rows, and Add event for officers.
 *
 * Motion: paging a month slides the grid the way you went and fades it in. Reduced: a
 * fade. Paging is a select haptic; opening a day is navigation (none).
 */
import type { CalEventType, CalendarEvent } from "@/lib/api-types";
import { DAY_NAMES, DAY_NAMES_LONG, MONTH_NAMES } from "@/lib/timeline/rows";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, ReduceMotion, SlideInLeft, SlideInRight } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { byStart } from "~/dash/UpNextCard";
import { haptics } from "~/motion/haptics";
import { pressedDim } from "~/motion/press";
import { Sheet } from "~/shell/sheets";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { hard } from "~/theme/shadow";
import { T } from "~/ui/T";
import { catLabel, startClock, typeOf } from "./Line";
import { catFor, Tape, useLook } from "./look";

export interface Ym { year: number; month: number }
const pad = (n: number) => String(n).padStart(2, "0");

function Chev({ left, color }: { left?: boolean; color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={left ? 2.4 : 2.2} strokeLinecap="round">
      <Path d={left ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </Svg>
  );
}

function NavBtn({ left, label, onPress }: { left?: boolean; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => [styles.nav, { borderColor: c.line, backgroundColor: c.card }, pressed && pressedDim]}>
      <Chev left={left} color={c.ink2} />
    </Pressable>
  );
}

export function MonthGrid({ events, types, month, onMonth, today, picked, onDay, dir }: {
  events: CalendarEvent[]; types: CalEventType[] | undefined; month: Ym; onMonth: (m: Ym, dir: 1 | -1) => void;
  today: string; picked: string | null; onDay: (d: string) => void; dir: 1 | -1 | 0;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const look = useLook();
  const byDay = useMemo(() => {
    const out = new Map<string, CalendarEvent[]>();
    for (const e of [...events].sort(byStart)) { const l = out.get(e.date); if (l) l.push(e); else out.set(e.date, [e]); }
    return out;
  }, [events]);
  const prefix = `${month.year}-${pad(month.month + 1)}`;
  const first = new Date(month.year, month.month, 1).getDay();
  const daysIn = new Date(month.year, month.month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: first }, () => null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const monthEvents = events.filter(e => e.date.startsWith(prefix));
  const isThisMonth = today.startsWith(prefix);
  const step = (delta: 1 | -1) => { haptics.select(); const d = new Date(month.year, month.month + delta, 1); onMonth({ year: d.getFullYear(), month: d.getMonth() }, delta); };
  const goToday = () => { haptics.select(); const [y, mo] = today.split("-").map(Number) as [number, number]; onMonth({ year: y, month: mo - 1 }, prefix < today ? 1 : -1); };
  const enter = m.reduced || dir === 0 ? FadeIn.duration(200) : (dir > 0 ? SlideInRight : SlideInLeft).duration(m.t(280)).reduceMotion(ReduceMotion.System);

  return (
    <View style={[styles.cal, { backgroundColor: c.card, borderColor: c.ink }, hard(c.pastel.sky.fill, 4)]}>
      <Tape tint={c.pastel.lilac.fill} rotate={4} style={styles.tape} />
      <View style={styles.head}>
        <T v="title" size={23} lh={1.2} ls={-0.6 / 23} style={{ flex: 1, fontFamily: "Bricolage-700" }} accessibilityRole="header">
          {MONTH_NAMES[month.month]}{" "}
          <T v="mono" size={12} ls={0} color={look.ink3} style={{ fontFamily: "PlexMono-400" }}>{String(month.year)}</T>
        </T>
        {!isThisMonth ? (
          <Pressable onPress={goToday} accessibilityRole="button" style={({ pressed }) => [[styles.pill, { backgroundColor: c.ink }], pressed && pressedDim]}>
            <T v="bodyStrong" size={12.5} lh={1.2} color={c.paper}>Today</T>
          </Pressable>
        ) : null}
        <NavBtn left label="Previous month" onPress={() => step(-1)} />
        <NavBtn label="Next month" onPress={() => step(1)} />
      </View>

      <View style={styles.row7} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {DAY_NAMES.map(n => <T key={n} v="mono" size={10.5} lh={1.2} ls={0.8 / 10.5} align="center" color={look.ink3} style={[styles.dowl, { fontFamily: "PlexMono-600" }]}>{n.toUpperCase()}</T>)}
      </View>

      <Animated.View key={prefix} entering={enter} style={{ gap: 2 }}
        accessibilityLabel={`${MONTH_NAMES[month.month]} ${month.year}, ${monthEvents.length} event${monthEvents.length === 1 ? "" : "s"}`}>
        {Array.from({ length: cells.length / 7 }, (_, w) => (
          <View key={w} style={styles.row7}>
            {cells.slice(w * 7, w * 7 + 7).map((day, i) => {
              if (day == null) return <View key={`b${i}`} style={styles.cell} />;
              const date = `${prefix}-${pad(day)}`;
              const list = byDay.get(date) ?? [];
              const isToday = date === today;
              return (
                <Pressable key={date} onPress={() => onDay(date)} accessibilityRole="button" accessibilityState={{ selected: date === picked }}
                  accessibilityLabel={`${DAY_NAMES_LONG[new Date(month.year, month.month, day).getDay()]}, ${MONTH_NAMES[month.month]} ${day}${list.length ? `, ${list.length} on the books` : ""}`}
                  style={({ pressed }) => [styles.cell, pressed && { backgroundColor: c.paper2 }]}>
                  <View style={[styles.num, isToday && [{ backgroundColor: c.ink }, hard(c.pastel.peach.fill, 2)]]}>
                    <T v="callout" size={15} lh={1.2} ls={0} color={isToday ? c.paper : date < today ? look.ink3 : c.ink} style={{ fontFamily: "Inter-500" }}>{day}</T>
                  </View>
                  <View style={styles.dots}>
                    {list.slice(0, 3).map(e => <View key={e.id} style={[styles.dot, { backgroundColor: catFor(e.category, typeOf(types, e.category), c).ink }]} />)}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

/** The mock's `daySheet`: the day, what it holds, and Add event for officers. */
export function DaySheet({ date, events, types, today, doneById, ownerById, onClose, onOpen, onAdd }: {
  date: string | null; events: CalendarEvent[]; types: CalEventType[] | undefined; today: string;
  doneById: ReadonlyMap<number, boolean>; ownerById?: ReadonlyMap<number, string>; onClose: () => void; onOpen: (e: CalendarEvent) => void; onAdd?: () => void;
}) {
  const { c } = useTheme();
  const look = useLook();
  const list = date ? events.filter(e => e.date === date).sort(byStart) : [];
  const d = date ? new Date(`${date}T12:00:00`) : null;
  const kicker = date === today ? "Today" : d ? DAY_NAMES[d.getDay()]!.toUpperCase() : "";
  return (
    <Sheet open={date != null} onClose={onClose} look="paper" tone="sky" kicker={kicker}>
      <View>
        <T v="title" size={24} lh={1.15} ls={-0.6 / 24} style={{ fontFamily: "Bricolage-700" }} accessibilityRole="header">
          {d ? `${DAY_NAMES_LONG[d.getDay()]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}` : ""}
        </T>
        <T v="meta" size={13} lh={1.45} color={look.ink3} style={{ marginTop: 3 }}>
          {list.length ? `${list.length} on the books${list.some(e => e.mandatory) ? " · attendance taken" : ""}` : "An open day."}
        </T>
      </View>
      {list.length ? (
        <View style={{ gap: 8 }}>
          {list.map(e => {
            const cat = catFor(e.category, typeOf(types, e.category), c);
            const clock = startClock(e);
            const owner = ownerById?.get(e.id);
            const rest = [clock, e.location, owner].filter(Boolean).join(" · ");
            return (
              <Pressable key={e.id} onPress={() => onOpen(e)} accessibilityRole="button"
                style={({ pressed }) => [styles.dayrow, { backgroundColor: c.card, borderColor: c.line }, pressed && { backgroundColor: c.paper2 }]}>
                <View style={[styles.dayDot, { backgroundColor: cat.ink }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="bodyStrong" size={15} lh={1.35} style={doneById.get(e.id) ? { textDecorationLine: "line-through" } : undefined}>{e.title}</T>
                  <T v="meta" size={13} lh={1.45} color={look.ink3}>
                    <T v="meta" size={13} color={cat.ink} style={{ fontFamily: "Inter-600" }}>{catLabel(types, e.category)}</T>
                    {rest ? ` · ${rest}` : ""}
                  </T>
                </View>
                <Chev color={look.ink3} />
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {onAdd ? (
        <Pressable onPress={onAdd} accessibilityRole="button" style={({ pressed }) => [styles.ghost, { borderColor: c.line2, backgroundColor: c.card }, pressed && { transform: [{ translateX: 1 }, { translateY: 1 }] }]}>
          <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={c.ink} strokeWidth={2.6} strokeLinecap="round"><Path d="M12 5v14M5 12h14" /></Svg>
          <T v="bodyStrong" size={14} lh={1.2}>Add event</T>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  cal: { marginTop: 4, borderWidth: 1.5, borderRadius: 20, paddingTop: 14, paddingHorizontal: 10, paddingBottom: 10 },
  tape: { position: "absolute", top: -10, right: 28, zIndex: 3 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 6, paddingBottom: 12 },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, minHeight: 32, justifyContent: "center" },
  nav: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  row7: { flexDirection: "row", gap: 2 },
  dowl: { flex: 1, paddingBottom: 6 },
  cell: { flex: 1, height: 52, borderRadius: 12, alignItems: "center", gap: 5, paddingTop: 7 },
  num: { minWidth: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dayrow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingRight: 12, paddingLeft: 14, borderRadius: 16, borderWidth: 1.5 },
  dayDot: { width: 10, height: 10, borderRadius: 5 },
  ghost: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9, paddingHorizontal: 16, minHeight: 40, borderRadius: 999, borderWidth: 1.5 },
});
