/**
 * A sheet inside the Ask Chapt modal. The app's SheetHost lives under the native modal,
 * so the peek and citation sheets are drawn here instead, in the same paper: a scrim, a
 * card rising from the bottom with a grabber, the title row and a close ×. Drag the
 * grabber/header down (or flick) to close, and it carries on at the finger's speed; tap the scrim; Android back closes it first.
 *
 * Reduced motion: scrim and card fade, no travel.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { CloseX } from "~/shell/sheets";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { T } from "~/ui/T";

export function LocalSheet({ open, onClose, title, kicker, children }: { open: boolean; onClose: () => void; title?: string; kicker?: string; children: ReactNode }) {
  const { c } = useTheme();
  const m = useMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [shown, setShown] = useState(open);
  const p = useSharedValue(0);
  const drag = useSharedValue(0);
  const thrown = useRef(false); // let go downwards: the drag's own spring carries it off

  useEffect(() => {
    if (open) {
      setShown(true);
      thrown.current = false;
      drag.value = 0;
      p.value = withTiming(1, m.timing(m.reduced ? 180 : 300, m.reduced ? "out" : "sheet"));
    } else if (shown) {
      // "in" starts from still, which would read as a stall after a flick
      p.value = withTiming(0, m.timing(m.reduced ? 160 : 220, m.reduced || thrown.current ? "out" : "in"), fin => { if (fin) scheduleOnRN(setShown, false); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { onClose(); return true; });
    return () => sub.remove();
  }, [open, onClose]);

  // Built on the JS side: m.spring() must not run inside the gesture worklet.
  const settle = m.spring("settle");
  const away = m.spring("away");
  const throwAway = () => { thrown.current = true; onClose(); };
  const still = m.reduced;
  const pan = usePanGesture({
    activeOffsetY: [-6, 6],
    onUpdate: e => { "worklet"; drag.value = Math.max(0, e.translationY); },
    onDeactivate: e => {
      "worklet";
      if (drag.value > 120 || e.velocityY > 700) {
        if (!still) drag.value = withSpring(height, { ...away, velocity: Math.max(0, e.velocityY) });
        scheduleOnRN(throwAway);
      }
      // Hand the finger's speed to the spring, so a short flick settles instead of stopping dead.
      else drag.value = withSpring(0, { ...settle, velocity: e.velocityY });
    },
  });

  const reduced = m.reduced;
  const scrim = useAnimatedStyle(() => ({ opacity: p.value }));
  const card = useAnimatedStyle(() => (reduced
    ? { opacity: p.value, transform: [{ translateY: drag.value }] }
    : { transform: [{ translateY: (1 - p.value) * 520 + drag.value }] }));

  if (!shown) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? "auto" : "none"}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, scrim]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View accessibilityViewIsModal style={[styles.card, { backgroundColor: c.paper, borderColor: c.ink, maxHeight: height * 0.82, paddingBottom: insets.bottom + 12 }, card]}>
        <GestureDetector gesture={pan}>
          <View style={styles.head}>
            <View style={[styles.grab, { backgroundColor: c.line2 }]} />
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                {kicker ? <T v="kicker" color={c.ink3} style={{ fontSize: 10 }}>{kicker}</T> : null}
                {title ? <T v="heading" numberOfLines={2}>{title}</T> : null}
              </View>
              <CloseX onPress={onClose} />
            </View>
          </View>
        </GestureDetector>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 8 }}>{children}</ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1.5, borderBottomWidth: 0 },
  head: { paddingTop: 8, paddingBottom: 10, paddingHorizontal: 18, gap: 10 },
  grab: { alignSelf: "center", width: 38, height: 4.5, borderRadius: 3 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
});
