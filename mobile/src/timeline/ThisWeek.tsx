/**
 * "This week" (the Timeline mobile mock's `.week`): one taped card that replaces the old
 * date pill + headline + digest.
 *
 *   top      a sky dash + THIS WEEK, and the range (NOV 23–29) in mono
 *   strip    Mon–Sun: the weekday's initial over the date. Past days are muted and struck
 *            through; today is inked in with a hand-drawn peach ring around it (drawn
 *            once, as the card first shows); a day with something on gets a paper disc;
 *            up to three dots under each, in the category colour. A day opens its sheet.
 *   digest   lib/timeline/rows timelineDigest (overdue left out: it has its own note),
 *            after a lilac spark; the day words sit on a butter highlighter
 *   overdue  "N deadline(s) is/are overdue →" on a taped peach sticky note
 *
 * Motion: the ring draws itself (0.9s after 0.35s). Reduced: it's simply there.
 */
import type { CalEventType, CalendarEvent } from "@/lib/api-types";
import { MONTH_NAMES, type DigestPart } from "@/lib/timeline/rows";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { pressedDim } from "~/motion/press";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { hard } from "~/theme/shadow";
import { T } from "~/ui/T";
import { catFor, Tape, useLook } from "./look";

const APath = Animated.createAnimatedComponent(Path);
const RING = "M27 4C13 3 3 12 4 23c1 11 11 18 23 17 12-1 20-9 19-19C45 10 36 3 23 5 16 6 10 9 7 14";
const DOW = ["S", "M", "T", "W", "T", "F", "S"];
const LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const at = (d: string) => new Date(`${d}T12:00:00Z`);
const addDays = (d: string, n: number) => { const x = at(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

function Ring() {
  const { c } = useTheme();
  const m = useMotion();
  const off = useSharedValue(m.reduced ? 0 : 180);
  useEffect(() => {
    if (!m.reduced) off.value = withDelay(m.t(350), withTiming(0, { duration: m.t(900), easing: Easing.bezier(0.6, 0.1, 0.3, 1) }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const props = useAnimatedProps(() => ({ strokeDashoffset: off.value }));
  return (
    <View pointerEvents="none" style={styles.ring}>
      <Svg width={50} height={44} viewBox="0 0 50 44" style={{ overflow: "visible" }}>
        <APath d={RING} fill="none" stroke={c.pastel.peach.ink} strokeWidth={2.2} strokeLinecap="round" strokeDasharray="180" animatedProps={props} />
      </Svg>
    </View>
  );
}

function Spark({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round">
      <Path d="M12 3v5M12 16v5M3 12h5M16 12h5M6.5 6.5l2.5 2.5M15 15l2.5 2.5M17.5 6.5L15 9M9 15l-2.5 2.5" />
    </Svg>
  );
}

/** The digest, word by word so a bold run can sit on a half-height highlighter (`.digest b`). */
function Digest({ parts }: { parts: DigestPart[] }) {
  const { c } = useTheme();
  const look = useLook();
  // words, each remembering whether it's bold and whether a space follows it
  const words: { w: string; bold: boolean }[] = [];
  for (const p of parts) {
    const bits = p.text.split(/(\s+)/);
    for (const b of bits) {
      if (!b) continue;
      if (/^\s+$/.test(b)) { const last = words[words.length - 1]; if (last) last.w += " "; continue; }
      words.push({ w: b, bold: !!p.bold });
    }
  }
  const text = parts.map(p => p.text).join("");
  return (
    <View style={[styles.digest, { borderTopColor: c.line }]} accessible accessibilityLabel={text}>
      <View style={styles.spark}><Spark color={c.pastel.lilac.ink} /></View>
      {words.map((x, i) => {
        const nextBold = words[i + 1]?.bold;
        // a space between two bold words stays inside the highlight
        const trail = x.w.endsWith(" ");
        const core = trail && !(x.bold && nextBold) ? x.w.slice(0, -1) : x.w;
        return (
          <View key={i} style={styles.word}>
            {x.bold ? <View style={[styles.mark, { backgroundColor: c.pastel.butter.fill, opacity: look.markOp }]} /> : null}
            <T v="body" size={14.5} lh={1.5} color={x.bold ? c.ink : c.ink2} style={x.bold ? { fontFamily: "Inter-600", paddingHorizontal: 1 } : undefined}>{core}</T>
            {core !== x.w ? <T v="body" size={14.5} lh={1.5}>{" "}</T> : null}
          </View>
        );
      })}
    </View>
  );
}

export function ThisWeek({ all, types, today, weekStart, digest, overdue, onDay, onOverdue }: {
  all: CalendarEvent[]; types: CalEventType[] | undefined; today: string; weekStart: string;
  digest: DigestPart[] | null; overdue: number; onDay: (d: string) => void; onOverdue: () => void;
}) {
  const { c } = useTheme();
  const look = useLook();
  const end = addDays(weekStart, 6);
  const range = `${MONTH_NAMES[Number(weekStart.slice(5, 7)) - 1]!.slice(0, 3).toUpperCase()} ${Number(weekStart.slice(8, 10))}–${Number(end.slice(8, 10))}`;
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <View style={[styles.week, { backgroundColor: c.card, borderColor: c.ink }, hard(c.pastel.sky.fill, 4)]} accessibilityLabel="This week">
      <Tape tint={c.pastel.butter.fill} rotate={-2} style={styles.tape} />
      <View style={styles.top}>
        <View style={styles.k}>
          <View style={[styles.dash, { backgroundColor: c.pastel.sky.ink }]} />
          <T v="kicker" size={10.5} ls={1.2 / 10.5} color={c.ink2}>This week</T>
        </View>
        <T v="mono" size={11} ls={0.6 / 11} color={look.ink3} style={{ fontFamily: "PlexMono-500" }}>{range}</T>
      </View>
      <View style={styles.days}>
        {days.map(d => {
          const on = all.filter(e => e.date === d);
          const gone = d < today, isToday = d === today;
          const dow = at(d).getUTCDay();
          return (
            <Pressable key={d} onPress={() => onDay(d)} accessibilityRole="button"
              accessibilityLabel={`${LONG[dow]}, ${MONTH_NAMES[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${on.length ? `${on.length} on the books` : "an open day"}`}
              style={({ pressed }) => [styles.day, pressed && { backgroundColor: c.paper2 }]}>
              {isToday ? <Ring /> : null}
              <T v="mono" size={10} ls={0.08} color={look.ink3} style={{ fontFamily: "PlexMono-600" }}>{DOW[dow]}</T>
              <View style={[styles.dn, isToday ? { backgroundColor: c.ink } : on.length ? { backgroundColor: c.paper3 } : null]}>
                <T v="title" size={18} lh={1} ls={0} color={isToday ? c.paper : gone ? look.ink3 : c.ink}
                  style={[{ fontFamily: gone ? "Bricolage-500" : "Bricolage-700" }, gone && { textDecorationLine: "line-through", textDecorationColor: `${look.ink3}8C` }]}>
                  {Number(d.slice(8, 10))}
                </T>
              </View>
              <View style={styles.dots}>
                {on.slice(0, 3).map(e => <View key={e.id} style={[styles.dot, { backgroundColor: catFor(e.category, types?.find(t => t.slug === e.category), c).ink }]} />)}
              </View>
            </Pressable>
          );
        })}
      </View>
      {digest ? <Digest parts={digest} /> : null}
      {overdue > 0 ? (
        <Pressable onPress={onOverdue} accessibilityRole="button" accessibilityLabel={`${overdue} deadline${overdue === 1 ? " is" : "s are"} overdue. Show`}
          style={({ pressed }) => [styles.od, { backgroundColor: look.night ? "#E8B9A6" : c.pastel.peach.fill }, pressed && styles.odPressed]}>
          <Tape tint={c.paper3} width={38} height={14} rotate={-6} style={styles.odTape} />
          <T v="bodyStrong" size={13.5} lh={1.3} color="#26211B">{`${overdue} deadline${overdue === 1 ? " is" : "s are"} overdue`}</T>
          <T v="bodyStrong" size={13.5} lh={1.3} color="#26211B">→</T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { borderWidth: 1.5, borderRadius: 20, paddingTop: 18, paddingHorizontal: 12, paddingBottom: 14 },
  tape: { position: "absolute", top: -10, alignSelf: "center", zIndex: 3 },
  top: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 4, paddingBottom: 10 },
  k: { flexDirection: "row", alignItems: "center", gap: 8 },
  dash: { width: 18, height: 2.5, borderRadius: 2 },
  days: { flexDirection: "row", gap: 4 },
  day: { flex: 1, borderRadius: 14, paddingTop: 6, paddingBottom: 7, alignItems: "center", gap: 4, minHeight: 64 },
  ring: { position: "absolute", top: 12, left: "50%", marginLeft: -25, width: 50, height: 44, transform: [{ rotate: "-8deg" }], zIndex: 2 },
  dn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  digest: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", marginTop: 12, marginHorizontal: 4, paddingTop: 12, borderTopWidth: 1.5, borderStyle: "dashed" },
  spark: { height: 21.75, justifyContent: "center", marginRight: 4, paddingTop: 2 },
  word: { flexDirection: "row" },
  mark: { position: "absolute", left: 0, right: 0, bottom: 3, height: "42%" },
  od: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, marginHorizontal: 4, marginBottom: 2, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 9,
    borderTopLeftRadius: 3, borderTopRightRadius: 3, borderBottomRightRadius: 12, borderBottomLeftRadius: 3, transform: [{ rotate: "-1.5deg" }],
    boxShadow: [{ offsetX: 2, offsetY: 3, blurRadius: 0, spreadDistance: 0, color: "rgba(38,33,27,0.12)" }] },
  odPressed: { transform: [{ rotate: "-1.5deg" }, { translateX: 1 }, { translateY: 1 }] },
  odTape: { position: "absolute", top: -9, left: 14 },
});
