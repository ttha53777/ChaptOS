/**
 * The tab bar: the website's phone bar (app/components/MobileTabBar.tsx +
 * mobile-shell.css `.mtb`): Home · Timeline · [Create] · Members · More on a paper strip.
 * Members is the org's word for them and shows only with the "members" workflow; Tasks
 * and every other page live behind More, so More carries my overdue-task count (rose).
 *
 * The tab you're on is inked like the sidebar's active row (`.mtb-tab[aria-current]`): a
 * card tile, ink border, a 2px butter offset shadow. It pops in at 0.72 → 1 with the
 * settle spring; pressing nudges it 1px into its shadow. Tapping the tab you're on pops
 * its stack and scrolls to top (tabPress → native stack + useScrollToTop). No haptic:
 * this is ordinary navigation.
 *
 * Create (`.mtb-create`) is an ink tile on a lilac offset shadow. Pressed, the face slides
 * 1.5px onto its shadow; while its choices are out (~/shell/CreateMenu) the + turns a
 * quarter-and-a-half into an ×, and another tap puts them away. Hold it (190ms) or pull up
 * from it and the same finger slides to a choice and lets go: one move, no second tap. One
 * light tap haptic as it opens, a selection tick on each choice crossed. When something has
 * been added it shows a tick for a second (~/shell/Landing), and the tab the thing went to
 * gives one pop.
 *
 * Reduced motion: the active tile fades in at full size; Create's face doesn't travel, its
 * + cross-fades to the × in place, and tabs don't pop.
 */
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, useLongPressGesture, usePanGesture, useSimultaneousGestures } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { localDay } from "~/data/home";
import { useTasks } from "~/data/tasks";
import { useEntryOf } from "~/entry/EntryContext";
import { Icon, type IconName } from "~/icons/Icon";
import { haptics } from "~/motion/haptics";
import { navLabel, overdueMine, showsMembers } from "~/more/model";
import { viewerOf } from "~/tasks/model";
import { hard } from "~/theme/shadow";
import { useFontScale, useMotion, useTheme } from "~/theme/PaperProvider";
import { T } from "~/ui/T";
import { setChrome } from "./chrome";
import { slipAt, useCreateControl, type CreateControl } from "./CreateMenu";
import { CreateSheet } from "./CreateSheet";
import { landed, setTabSpots, tabPop } from "./Landing";
import { toast } from "./toast";

export const TAB_ICONS: Record<string, IconName> = { today: "home", timeline: "timeline", members: "people", more: "menu" };

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { c } = useTheme();
  const me = useEntryOf("ready")?.me ?? null;
  const [creating, setCreating] = useState(false);
  const tasksOn = !!me?.org?.enabledWorkflows.includes("tasks");
  const tasks = useTasks(tasksOn);
  const viewer = useMemo(() => (me ? viewerOf(me) : null), [me]);
  useEffect(() => () => setChrome({ tabBar: 0 }), []);

  const today = localDay();
  const overdue = me ? overdueMine(me, tasks.data, viewer, today) : 0;
  // Join requests waiting (server-zeroed without MANAGE_BROTHERS), as the web sidebar badges it.
  const joins = me?.org?.pendingJoinRequestCount ?? 0;
  const routes = state.routes.filter(r => r.name !== "members" || showsMembers(me));
  const { width } = useWindowDimensions();
  const [barH, setBarH] = useState(0);
  const ctl = useCreateControl();
  const added = landed.use();
  // Which tab is inked, on the UI thread. A press sets it before navigating, so the tile
  // pops on the tap itself instead of after the next tab's screen has rendered; the
  // navigator's state then confirms it (or moves it, for programmatic navigation).
  const focusedKey = state.routes[state.index]?.key ?? "";
  const active = useSharedValue(focusedKey);
  useEffect(() => { active.value = focusedKey; }, [focusedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const labelOf = (name: string, fallback: string) =>
    name === "members" && me ? navLabel(me, "Brotherhood") : fallback;

  const tabs = routes.map((route, i) => {
    const focused = state.routes[state.index]?.key === route.key;
    const title = descriptors[route.key]?.options.title ?? route.name;
    const label = labelOf(route.name, title);
    const onPress = () => {
      setCreating(false);
      const ev = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (!focused && !ev.defaultPrevented) {
        active.value = route.key;
        navigateToTab(route.key);
      }
    };
    const badge = route.name === "more" ? overdue : route.name === "members" ? joins : 0;
    const badgeLabel = !badge ? undefined
      : route.name === "members" ? `${badge} join ${badge === 1 ? "request" : "requests"}`
      : `${badge} overdue ${badge === 1 ? "task" : "tasks"}`;
    return (
      <Tab key={route.key} tabKey={route.key} spot={route.name} active={active} label={label} icon={TAB_ICONS[route.name] ?? "star"} focused={focused} onPress={onPress}
        badge={badge} badgeLabel={badgeLabel}
        position={`${i + 1} of ${routes.length}`} />
    );
  });
  // Create sits after Timeline, as on the web.
  const at = Math.min(2, tabs.length);
  // Where things are, from the bar's own layout: every tab is an equal share of what Create leaves.
  const share = (width - BAR_SIDE * 2 - CREATE_W) / Math.max(1, tabs.length);
  const origin = useMemo(() => ({ x: BAR_SIDE + share * at + CREATE_W / 2, up: barH - BAR_EDGE - BAR_TOP - CREATE_CY }), [share, at, barH]);
  const names = routes.map(r => r.name).join();
  useEffect(() => {
    setTabSpots(Object.fromEntries(names.split(",").map((name, i) => [name, { x: BAR_SIDE + share * (i + 0.5) + (i >= at ? CREATE_W : 0), up: barH - BAR_EDGE - BAR_TOP - 19 }])));
  }, [names, share, at, barH]);
  const show = () => { toast.clear(); setCreating(true); };

  return (
    <View
      onLayout={e => { setChrome({ tabBar: e.nativeEvent.layout.height }); setBarH(e.nativeEvent.layout.height); }}
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: c.paper, borderTopColor: c.line }]}
    >
      <View accessibilityRole="tablist" style={[styles.half, { flex: at }]}>{tabs.slice(0, at)}</View>
      <CreateButton open={creating} ctl={ctl} added={added} onOpen={show} onClose={() => setCreating(false)} />
      <View accessibilityRole="tablist" style={[styles.half, { flex: Math.max(1, tabs.length - at) }]}>{tabs.slice(at)}</View>
      <CreateSheet open={creating} onOpen={show} onClose={() => setCreating(false)} ctl={ctl} bottom={barH} origin={origin} />
    </View>
  );
}

/* ── a tab ────────────────────────────────────────────────────────────────────── */

export function Tab({ tabKey, spot, active, label, icon, focused, badge, badgeLabel, onPress, position }: {
  tabKey: string;
  /** Its route name, for things that land on it. */
  spot?: string;
  active: SharedValue<string>;
  label: string; icon: IconName; focused: boolean; badge: number; badgeLabel?: string; onPress: () => void; position: string;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const scale = Math.min(useFontScale(), 1.2);
  const on = useSharedValue(focused ? 1 : 0);
  const press = useSharedValue(0);

  // Configs built on the JS side (worklets can't call m.timing()); plain values only.
  const reduced = m.reduced;
  const cfg = useMemo(() => ({
    fadeIn: m.timing(180, "out"), pop: m.spring("pop"), off: m.timing(140, "out"),
  }), [m]);
  useAnimatedReaction(() => active.value === tabKey, (isOn, was) => {
    if (isOn === was) return;
    if (reduced) on.value = withTiming(isOn ? 1 : 0, cfg.fadeIn);
    else on.value = isOn ? withSpring(1, cfg.pop) : withTiming(0, cfg.off);
  }, [tabKey, reduced, cfg]);

  const tile = useAnimatedStyle(() => ({
    opacity: Math.min(1, on.value),
    transform: [
      { translateX: press.value }, { translateY: press.value },
      { scale: reduced ? 1 : 0.72 + 0.28 * on.value },
    ],
  }));
  const glyph = useAnimatedStyle(() => ({ transform: [{ translateX: press.value }, { translateY: press.value }] }));
  // something you added has just landed here
  const bump = useSharedValue(1);
  const bumpCfg = useMemo(() => ({ up: m.timing(70, "out"), back: m.spring("pop") }), [m]);
  useAnimatedReaction(() => tabPop.value, (v, was) => {
    if (was && v.n !== was.n && v.to === spot && !reduced) bump.value = withSequence(withTiming(1.26, bumpCfg.up), withSpring(1, bumpCfg.back));
  }, [spot, reduced, bumpCfg]);
  const well = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => { press.value = withTiming(1, m.timing(70, "out")); }}
      onPressOut={() => { press.value = withTiming(0, m.timing(m.reduced ? 90 : 220, "spring")); }}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={`${label}${badgeLabel ? `, ${badgeLabel}` : ""}, tab, ${position}`}
      style={styles.tab}
    >
      <Animated.View style={[styles.well, well]}>
        <Animated.View style={[styles.tile, { backgroundColor: c.card, borderColor: c.ink }, hard(c.note.fill.butter, 2), tile]} />
        <Animated.View style={glyph}>
          <Icon name={icon} size={21} color={focused ? c.ink : c.ink3} />
        </Animated.View>
        {badge ? <Badge n={badge} /> : null}
      </Animated.View>
      <T v="tab" color={focused ? c.ink : c.ink3} numberOfLines={1} style={{ fontSize: 10.5 * scale }}>{label}</T>
    </Pressable>
  );
}

function Badge({ n }: { n: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: c.note.fill.rose, borderColor: c.paper }]}>
      <T v="mono" color={c.note.ink} style={styles.badgeT}>{n > 9 ? "9+" : String(n)}</T>
    </View>
  );
}

/* ── Create ───────────────────────────────────────────────────────────────────── */

export function CreateButton({ open, ctl, added = 0, onOpen, onClose }: {
  open: boolean;
  ctl: CreateControl;
  /** Goes up each time something has been added: the + shows a tick for a moment. */
  added?: number;
  onOpen: () => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const press = useSharedValue(0);
  const turn = useSharedValue(open ? 1 : 0);
  const done = useSharedValue(0);

  useEffect(() => {
    turn.value = m.reduced ? withTiming(open ? 1 : 0, m.timing(160, "out")) : withSpring(open ? 1 : 0, m.spring("settle"));
    if (open) done.value = withTiming(0, m.timing(120, "out"));
  }, [open, m]); // eslint-disable-line react-hooks/exhaustive-deps
  const seen = useRef(added);
  useEffect(() => {
    if (added === seen.current) return;
    seen.current = added;
    done.value = withSequence(withTiming(1, m.timing(160, "out")), withDelay(m.t(1000), withTiming(0, m.timing(200, "out"))));
  }, [added]); // eslint-disable-line react-hooks/exhaustive-deps

  const reduced = m.reduced;
  const face = useAnimatedStyle(() => ({
    transform: [{ translateX: reduced ? 0 : 1.5 * press.value }, { translateY: reduced ? 0 : 1.5 * press.value }],
  }));
  const plus = useAnimatedStyle(() => ({
    opacity: (reduced ? 1 - turn.value : 1) * (1 - done.value),
    transform: [{ rotate: `${reduced ? 0 : 135 * turn.value}deg` }],
  }));
  const cross = useAnimatedStyle(() => ({ opacity: reduced ? turn.value : 0 }));
  const tick = useAnimatedStyle(() => ({ opacity: done.value, transform: [{ scale: reduced ? 1 : 0.7 + 0.3 * done.value }] }));

  // One touch is a tap (the Pressable, which is also what VoiceOver presses), or a hold or an
  // upward pull (the gestures). `held` keeps a hold's release from counting as a tap as well.
  const held = useRef(false);
  const slid = useRef(false);
  const wasOpen = useRef(false);
  const openNow = () => { if (!open) { haptics.tap(); onOpen(); } };
  const holdStart = () => { held.current = true; wasOpen.current = open; openNow(); };
  const holdEnd = () => { if (wasOpen.current && !slid.current) onClose(); };
  const slideStart = () => { held.current = true; slid.current = true; openNow(); };
  const over = () => { setTimeout(() => { held.current = false; slid.current = false; }, 60); };
  const hotNow = (k: string) => ctl.js.hot(k);
  const pickNow = (k: string) => ctl.js.choose(k);

  const { rects, top, hot, sliding } = ctl;
  const quick = useMemo(() => m.timing(120, "out"), [m]);
  const pan = usePanGesture({
    activeOffsetY: [-12, 100_000],
    shouldCancelWhenOutside: false,
    onActivate: () => { "worklet"; sliding.value = withTiming(1, quick); scheduleOnRN(slideStart); },
    onUpdate: e => {
      "worklet";
      const k = slipAt(rects.value, e.x - CREATE_W / 2, e.y - CREATE_CY);
      if (k !== hot.value) { hot.value = k; scheduleOnRN(hotNow, k); }
    },
    onDeactivate: e => {
      "worklet";
      const k = hot.value;
      hot.value = "";
      sliding.value = withTiming(0, quick);
      scheduleOnRN(hotNow, "");
      if (e.canceled) return;
      if (k) scheduleOnRN(pickNow, k);
      else if (e.y - CREATE_CY < top.value - 24) scheduleOnRN(onClose);
    },
    onFinalize: () => { "worklet"; scheduleOnRN(over); },
  });
  const hold = useLongPressGesture({
    minDuration: 190,
    maxDistance: 1000,
    shouldCancelWhenOutside: false,
    onActivate: () => { "worklet"; scheduleOnRN(holdStart); },
    onDeactivate: e => { "worklet"; if (!e.canceled) scheduleOnRN(holdEnd); },
    onFinalize: () => { "worklet"; scheduleOnRN(over); },
  });
  const touch = useSimultaneousGestures(hold, pan);

  return (
    <GestureDetector gesture={touch}>
      <Pressable
        onPress={() => { if (held.current) return; if (open) onClose(); else openNow(); }}
        onPressIn={() => { press.value = withTiming(1, m.timing(70, "out")); }}
        onPressOut={() => { press.value = withTiming(0, m.timing(m.reduced ? 90 : 260, "spring")); }}
        accessibilityRole="button"
        accessibilityLabel={open ? "Close Create" : "Create"}
        accessibilityHint={open ? undefined : "Opens the things you can add"}
        accessibilityState={{ expanded: open }}
        hitSlop={4}
        style={styles.create}
      >
        <View style={[styles.createShadow, { backgroundColor: c.note.fill.lilac }]} />
        <Animated.View style={[styles.createFace, { backgroundColor: c.ink, borderColor: c.ink }, face]}>
          <Animated.View style={plus}><Icon name="plus" size={22} color={c.paper} /></Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, cross]}><Icon name="x" size={20} color={c.paper} /></Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, tick]}><Icon name="check" size={20} color={c.paper} /></Animated.View>
        </Animated.View>
      </Pressable>
    </GestureDetector>
  );
}

/** The bar's measurements, which also say where Create and each tab are on the screen. */
const BAR_SIDE = 8, BAR_TOP = 6, BAR_EDGE = 1.5;
export const CREATE_W = 64;
/** The + 's centre, down from the top of its button. */
export const CREATE_CY = 22;

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "flex-start", paddingTop: BAR_TOP, paddingHorizontal: BAR_SIDE, borderTopWidth: BAR_EDGE },
  half: { flexDirection: "row" },
  tab: { flex: 1, alignItems: "center", gap: 2, paddingTop: 4, minHeight: 48 },
  well: { width: 44, height: 30, alignItems: "center", justifyContent: "center" },
  tile: { position: "absolute", top: 0, left: 0, width: 44, height: 30, borderRadius: 10, borderWidth: 1.5 },
  badge: { position: "absolute", top: -5, right: 0, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  badgeT: { fontSize: 9.5, lineHeight: 12, fontWeight: "700" },
  create: { width: CREATE_W, alignItems: "center", paddingTop: 1 },
  createShadow: { position: "absolute", top: 3.5, left: 9.5, width: 50, height: 42, borderRadius: 14 },
  createFace: { width: 50, height: 42, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", justifyContent: "center" },
});
