/**
 * Where a thing you just added went. As the form sinks, a card with its name lifts off
 * where the form was, arcs down into the tab it now lives behind, and that tab gives one
 * pop (~600ms, nothing waits on it). Forms call it once the server has said yes; only an
 * excuse, which is filed optimistically, goes first and has its pad opened again if refused.
 *
 *   land({ art: "event", tone: "sky", title: "Formal", meta: "New event", to: "timeline" })
 *
 * The tab bar says where its tabs are (`setTabSpots`). The + shows a tick for a moment
 * (`landed`). Reduced motion: no flight or pop; the tick and the toast say it.
 */
import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, makeMutable, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { PaperArt, type ArtName } from "~/paper/PaperArt";
import { createStore } from "~/state/store";
import type { Tone } from "~/theme/palette";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { hard } from "~/theme/shadow";
import { T } from "~/ui/T";

export interface Landed { art: ArtName; tone: Tone; title: string; meta: string; /** Route name of the tab. */ to: string; /** Land here instead (the Motion Lab). */ at?: { x: number; up: number } }

const flight = createStore<(Landed & { id: number }) | null>(null);
/** Counts what's been added; the + shows its tick when it goes up. */
export const landed = createStore(0);
/** The tab that's just been landed on. `n` tells two landings on the same tab apart. */
export const tabPop = makeMutable<{ to: string; n: number }>({ to: "", n: 0 });

/** Centre of each tab's icon: x from the left, `up` from the bottom of the screen. */
let spots: Record<string, { x: number; up: number }> = {};
export const setTabSpots = (s: typeof spots) => { spots = s; };

let n = 0;
export function land(l: Landed) {
  n += 1;
  landed.set(n);
  flight.set({ ...l, id: n });
}

const CARD_H = 64;

export function LandingHost() {
  const f = flight.use();
  const m = useMotion();
  const spot = f && (f.at ?? spots[f.to]);
  if (!f || m.reduced || !spot) return null;
  return <Flight key={f.id} f={f} spot={spot} />;
}

function Flight({ f, spot }: { f: Landed & { id: number }; spot: { x: number; up: number } }) {
  const { c } = useTheme();
  const m = useMotion();
  const { width, height } = useWindowDimensions();
  const show = useSharedValue(0);
  const go = useSharedValue(0);

  useEffect(() => {
    const { id, to } = f;
    const over = () => { if (flight.get()?.id === id) flight.set(null); };
    show.value = withTiming(1, m.timing(140, "out"));
    go.value = withDelay(m.t(110), withTiming(1, m.timing(470, "flight"), fin => {
      if (!fin) return;
      tabPop.value = { to, n: id };
      scheduleOnRN(over);
    }));
    return () => { cancelAnimation(show); cancelAnimation(go); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const w = width - 32;
  const top = Math.round(height * 0.3);
  const dx = spot.x - width / 2;
  const dy = height - spot.up - (top + CARD_H / 2);
  const style = useAnimatedStyle(() => {
    const t = go.value;
    const arc = Math.sin(Math.PI * t);
    return {
      opacity: Math.min(show.value, (1 - t) * 6),
      transform: [
        { translateX: dx * t }, { translateY: dy * t - 34 * arc + 10 * (1 - show.value) },
        { rotate: `${-2.4 * arc}deg` }, { scale: 1 - 0.87 * Math.max(0, (t - 0.1) / 0.9) },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.card, { top, width: w, backgroundColor: c.card, borderColor: c.ink }, hard(c.note.fill[f.tone]), style]}>
      <PaperArt name={f.art} tone={f.tone} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="callout" numberOfLines={1}>{f.title}</T>
        <T v="meta" color={c.ink3} numberOfLines={1}>{f.meta}</T>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", left: 16, height: CARD_H, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, borderWidth: 1.5, borderRadius: 16 },
});
