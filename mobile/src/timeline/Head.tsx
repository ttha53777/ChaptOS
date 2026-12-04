/**
 * The Timeline's head row and its Add sheet, as the Timeline mobile mock draws them
 * (_design/Timeline Mobile Mock.html: `.head`, `.addbtn`, `.ibtn`, `.stamp`, `.choice`).
 *
 *   head    "Time*line*" (34pt display, a sky highlighter under "line"), then officers'
 *           ink "+ Add" pill (lilac hard shadow), the round calendar-plus button (the
 *           calendar feed), and the org stamp in its lilac look
 *   add     one Add for officers: "Add to the timeline", Event (lilac) or Deadline (peach).
 *           Each card shows only to people who can save that kind (events: MANAGE_EVENTS,
 *           deadlines: MANAGE_TASKS), as everywhere else on the phone
 *
 * Press: Add sinks 1pt into its shadow (the mock's `.addbtn:active`); the cards and the
 * round button dim, the app's touch feedback.
 */
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { pressedDim } from "~/motion/press";
import { OrgStamp } from "~/shell/OrgStamp";
import { Sheet } from "~/shell/sheets";
import type { Tone } from "~/theme/palette";
import { useTheme } from "~/theme/PaperProvider";
import { hard } from "~/theme/shadow";
import { T } from "~/ui/T";
import { useLook } from "./look";

/* the mock's own glyphs (I.calAdd, I.plus, I.cal, I.check); the generated sprite has no calendar-plus */
function CalAdd({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Path d="M20.5 11V8a3 3 0 0 0-3-3h-11a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3H12M3.5 10h17M8 3v4M16 3v4M18 15v6M15 18h6" />
    </Svg>
  );
}
function Plus({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round">
      <Path d="M12 5v14M5 12h14" />
    </Svg>
  );
}
function Cal({ color }: { color: string }) {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Rect x={3.5} y={5} width={17} height={15} rx={3} />
      <Path d="M3.5 10h17M8 3v4M16 3v4" />
    </Svg>
  );
}
function Check({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}

export function TimelineHead({ onAdd, onFeed }: { onAdd?: () => void; onFeed: () => void }) {
  const { c } = useTheme();
  const look = useLook();
  const H = (s: string) => <T v="hero" size={34} lh={1.05} ls={-1 / 34} style={{ fontFamily: "Bricolage-700" }}>{s}</T>;
  return (
    <View style={styles.head}>
      <View style={styles.title} accessibilityRole="header" accessibilityLabel="Timeline">
        {H("Time")}
        <View>
          <View style={[styles.hl, { backgroundColor: c.pastel.sky.fill, opacity: look.markOp }]} />
          {H("line")}
        </View>
      </View>
      {onAdd ? (
        <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel="Add to the timeline"
          style={({ pressed }) => [styles.add, { backgroundColor: c.ink, borderColor: c.ink }, pressed ? styles.sunk : hard(c.pastel.lilac.fill, 3)]}>
          <Plus color={c.paper} />
          <T v="bodyStrong" size={14} lh={1.2} color={c.paper}>Add</T>
        </Pressable>
      ) : null}
      <Pressable onPress={onFeed} accessibilityRole="button" accessibilityLabel="Add to my calendar"
        style={({ pressed }) => [styles.ibtn, { backgroundColor: c.card, borderColor: c.line2 }, pressed && pressedDim]}>
        <CalAdd color={c.ink2} />
      </Pressable>
      <OrgStamp look="lilac" />
    </View>
  );
}

function Choice({ tone, icon, title, line, onPress }: { tone: Tone; icon: "cal" | "check"; title: string; line: string; onPress: () => void }) {
  const { c } = useTheme();
  const p = c.pastel[tone];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${line}`}
      style={({ pressed }) => [styles.choice, { borderColor: c.ink, backgroundColor: p.soft }, hard(p.fill, 3), pressed && pressedDim]}>
      <View style={[styles.ic, { backgroundColor: p.fill, borderColor: c.ink }]}>
        {icon === "cal" ? <Cal color="#26211B" /> : <Check color="#26211B" />}
      </View>
      <T v="title" size={19} lh={1.2} ls={0} style={{ fontFamily: "Bricolage-700" }}>{title}</T>
      <T v="meta" size={12.5} lh={1.4} color={c.ink2}>{line}</T>
    </Pressable>
  );
}

export function AddChoice({ open, onClose, onEvent, onDeadline }: { open: boolean; onClose: () => void; onEvent?: () => void; onDeadline?: () => void }) {
  const pick = (f: () => void) => () => { onClose(); f(); };
  return (
    <Sheet open={open} onClose={onClose} look="paper" kicker="Timeline" title="Add to the timeline" tone="lilac">
      <View style={styles.choices}>
        {onEvent ? <Choice tone="lilac" icon="cal" title="Event" line="A meeting, party or service day. Meetings can repeat." onPress={pick(onEvent)} /> : null}
        {onDeadline ? <Choice tone="peach" icon="check" title="Deadline" line="Something due by a date, on someone." onPress={pick(onDeadline)} /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, flexDirection: "row", alignItems: "flex-end", minWidth: 0 },
  // .head h2 .hl::before: left -3, right -4, bottom 4, 42% tall, uneven corners, -1.2deg
  hl: { position: "absolute", left: -3, right: -4, bottom: 4, height: "42%", borderTopLeftRadius: 10, borderTopRightRadius: 14, borderBottomRightRadius: 15, borderBottomLeftRadius: 9, transform: [{ rotate: "-1.2deg" }] },
  add: { height: 42, flexDirection: "row", alignItems: "center", gap: 7, paddingLeft: 13, paddingRight: 16, borderRadius: 21, borderWidth: 1.5 },
  sunk: { transform: [{ translateX: 1 }, { translateY: 1 }] },
  ibtn: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  choices: { flexDirection: "row", gap: 12 },
  choice: { flex: 1, borderWidth: 1.5, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 14, gap: 10, minHeight: 150 },
  ic: { width: 40, height: 40, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-4deg" }] },
});
