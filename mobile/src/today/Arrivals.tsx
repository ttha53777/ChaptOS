/**
 * "Last in" under the check-in ticket: who's just checked in, newest first. The list is
 * re-read while the screen is open, so names arrive on their own: a new one fades in at the
 * top while the others move down for it (240ms), and the oldest fades off the end. What was
 * there when the screen opened is simply there.
 *
 * Reduced motion: new names fade in; nothing slides.
 */
import type { LiveCheckIn } from "@/lib/api-types";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig, LinearTransition, ReduceMotion } from "react-native-reanimated";
import { EASE } from "~/motion/motion";
import { Avatar } from "~/paper/bits";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { T } from "~/ui/T";

export function Arrivals({ recent }: { recent: LiveCheckIn["recent"] }) {
  const { c } = useTheme();
  const m = useMotion();
  const glide = m.reduced ? undefined : LinearTransition.duration(m.t(240)).easing(EASE.standard).reduceMotion(ReduceMotion.Never);
  const enter = FadeIn.duration(m.t(220)).delay(m.t(m.reduced ? 0 : 80)).reduceMotion(ReduceMotion.Never);
  const leave = FadeOut.duration(m.t(140)).reduceMotion(ReduceMotion.Never);
  return (
    <LayoutAnimationConfig skipEntering>
      <View style={{ gap: 10 }}>
        <T v="label" color={c.ink3}>Last in</T>
        {recent.length ? recent.map(r => (
          <Animated.View key={r.brotherId} layout={glide} entering={enter} exiting={leave} style={styles.row}>
            <Avatar name={r.name} uri={r.avatarUrl} size="sm" />
            <T v="callout" style={{ flex: 1 }} numberOfLines={1}>{r.name}</T>
            <T v="mono" color={c.ink3}>{new Date(r.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</T>
          </Animated.View>
        )) : <T v="meta" color={c.ink3}>Nobody yet. Be the first.</T>}
      </View>
    </LayoutAnimationConfig>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: 10 } });
