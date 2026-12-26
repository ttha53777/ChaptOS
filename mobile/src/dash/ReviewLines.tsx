/**
 * The reimbursement requests under Home's "to review" row, each with Reject / Approve.
 *
 * Motion: once the server has a decision, that line fades off (180ms) and the ones under
 * it close up (320ms, with the card around them), so the list only ever holds what still needs you. "Approve all"
 * folds them one after another as each is saved. Reduced: lines fade; nothing slides.
 */
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOut, ReduceMotion } from "react-native-reanimated";
import { useCardGlide } from "./Card";
import { pressedDim } from "~/motion/press";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { T } from "~/ui/T";

export interface ReviewLine { id: number; name: string; title: string; sub: string }

/** The pills draw ~26pt tall; the touch area reaches 44pt+. */
const HIT = { top: 10, bottom: 10, left: 4, right: 4 };

export function ReviewLines({ lines, busy, onDecide }: {
  lines: ReviewLine[]; busy: boolean; onDecide: (id: number, status: "approved" | "rejected") => void;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const glide = useCardGlide();
  const leave = FadeOut.duration(m.t(180)).reduceMotion(ReduceMotion.Never);
  return (
    <>
      {lines.map(r => (
        <Animated.View key={r.id} layout={glide} exiting={leave} style={[styles.line, { borderColor: c.line }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="bodyStrong" size={13.6} numberOfLines={1}>{r.title}</T>
            <T v="meta" size={12} color={c.ink3} numberOfLines={1}>{r.sub}</T>
          </View>
          <Pressable disabled={busy} hitSlop={HIT} onPress={() => onDecide(r.id, "rejected")} accessibilityRole="button" accessibilityLabel={`Reject ${r.name}`}
            style={({ pressed }) => [styles.mini, { borderColor: c.line2 }, pressed && pressedDim]}>
            <T v="buttonSm" size={12}>Reject</T>
          </Pressable>
          <Pressable disabled={busy} hitSlop={HIT} onPress={() => onDecide(r.id, "approved")} accessibilityRole="button" accessibilityLabel={`Approve ${r.name}`}
            style={({ pressed }) => [styles.mini, { borderColor: c.pastel.mint.border, backgroundColor: c.pastel.mint.soft }, pressed && pressedDim]}>
            <T v="buttonSm" size={12} color={c.pastel.mint.ink}>Approve</T>
          </Pressable>
        </Animated.View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopWidth: 1 },
  mini: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1.5 },
});
