/**
 * Create's choices, dealt out above the thumb. A short panel rises from behind the tab bar
 * (the bar, and the + that opened it, stay in reach) with the choices as paper slips in
 * two columns, and the one thing you probably came for nearest the bar.
 *
 *   tap +           the panel lifts and the slips leave the button for their places,
 *                   nearest first (11ms apart, ~340ms). Tap +, the page behind, or drag the
 *                   panel down and it all goes back
 *   hold + , slide  the slip under the finger inks in with a tick; let go on it and it's
 *                   chosen, let go above the panel and it closes (CreateButton in ~/shell/TabBar
 *                   reads the finger; the hit test is here, against the slips' places at rest)
 *   choose          the slip's drawing travels to the form's heading (~/shell/sheets `from`)
 *                   and comes back to its slip if you back out
 *
 * Everything per-frame is transform and opacity on the UI thread; every move is a spring
 * that starts from wherever things are, so it can be reversed mid-way.
 * Reduced motion: the panel and slips fade in where they belong; the drag still follows.
 *
 * The panel is drawn by <CreateLayer/> inside the app canvas (under the sheets, over the
 * screens), so it recedes with the app when a form opens on top.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { makeMutable, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { Icon } from "~/icons/Icon";
import { haptics } from "~/motion/haptics";
import { DUR } from "~/motion/motion";
import { PaperArt, type ArtName } from "~/paper/PaperArt";
import { createStore } from "~/state/store";
import { alpha, type Tone } from "~/theme/palette";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { hard, soft } from "~/theme/shadow";
import { T } from "~/ui/T";
import type { ArtFrom } from "./sheets";

export interface CreateItem {
  key: string;
  art: ArtName;
  tone: Tone;
  label: string;
  sub?: string;
  /** Something typed earlier is waiting in this one (takes the sub line). */
  draft?: boolean;
}
export interface CreateGroup { label?: string; items: CreateItem[] }

/* ── what the + and the panel share ───────────────────────────────────────────── */

/** A slip at rest, measured from the centre of the +. */
interface Rect { x: number; y: number; w: number; h: number }

export interface CreateControl {
  rects: SharedValue<Record<string, Rect>>;
  /** The panel's top edge at rest, from the centre of the +. */
  top: SharedValue<number>;
  /** The slip under a sliding finger ("" for none). */
  hot: SharedValue<string>;
  /** 0 → 1 while a finger is sliding. */
  sliding: SharedValue<number>;
  /** The chosen slip, and whether its drawing is away in a form's heading. */
  chosen: SharedValue<string>;
  out: SharedValue<number>;
  /** JS side, filled in by the panel. */
  js: { choose: (key: string) => void; hot: (key: string) => void };
}

export function useCreateControl(): CreateControl {
  const [ctl] = useState<CreateControl>(() => ({
    rects: makeMutable<Record<string, Rect>>({}), top: makeMutable(0), hot: makeMutable(""), sliding: makeMutable(0),
    chosen: makeMutable(""), out: makeMutable(0),
    js: { choose: () => {}, hot: () => {} },
  }));
  return ctl;
}

/** Which slip is at this point (from the centre of the +). A few points of grace all round. */
export function slipAt(rects: Record<string, Rect>, x: number, y: number): string {
  "worklet";
  for (const k in rects) {
    const r = rects[k]!;
    if (x > r.x - 4 && x < r.x + r.w + 4 && y > r.y - 4 && y < r.y + r.h + 4) return k;
  }
  return "";
}

/* ── the layer ────────────────────────────────────────────────────────────────── */

const layer = createStore<ReactNode>(null);

/** Draws its children in the app canvas, wherever it's rendered from. */
export function InCreateLayer({ children }: { children: ReactNode }) {
  useLayoutEffect(() => { layer.set(children); });
  useEffect(() => () => layer.set(null), []);
  return null;
}
export function CreateLayer() {
  return <>{layer.use()}</>;
}

/* ── the panel ────────────────────────────────────────────────────────────────── */

const GAP = 8, SIDE = 14, ART = 40, SLIP_PAD = 8, HERO_PAD = 13, EDGE = 1.5;
/** How each slip lies as it leaves the button; it straightens on the way. */
const LEAN = [-9, 8, -6, 10, -8, 7, -10, 9, -3];
type Ref = ComponentRef<typeof View>;

export function CreateMenu({ open, covered, groups, hero, ctl, bottom, origin, onClose, onPick }: {
  open: boolean;
  /** A form is open over it. */
  covered?: boolean;
  groups: CreateGroup[];
  hero: CreateItem | null;
  ctl: CreateControl;
  /** What it stands on: the height of the tab bar. */
  bottom: number;
  /** The centre of the +: from the left, and up from the bottom. */
  origin: { x: number; up: number };
  onClose: () => void;
  onPick: (key: string, from: ArtFrom) => void;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const [ready, setReady] = useState(false);
  const [hot, setHot] = useState("");
  const [tall, setTall] = useState(false);
  const p = useSharedValue(0);       // 0 away → 1 up
  const fade = useSharedValue(0);    // carries it all in reduced motion
  const h = useSharedValue(0);
  const start = useSharedValue(0);
  const thrown = useRef(false);
  /** Closed by the finger throwing the panel: the slips ride down on it. */
  const gather = useRef(true);
  const panel = useRef<Ref>(null);
  const slips = useRef(new Map<string, Ref>());
  const geo = useRef<{ rects: Record<string, Rect>; order: Record<string, number>; h: number; scrolled: number }>({ rects: {}, order: {}, h: 0, scrolled: 0 });

  const items = useMemo(() => [...groups.flatMap(g => g.items), ...(hero ? [hero] : [])], [groups, hero]);
  const labels = useMemo(() => Object.fromEntries(items.map(i => [i.key, i.label])), [items]);
  const below = bottom - origin.up;  // the + sits this far under the panel's foot
  const room = screenH - bottom - insets.top - 24;

  // Where every slip rests. Measured against the panel (layout, not transforms), so it's
  // right even while the panel is moving. Read again whenever the content changes size.
  const measure = useRef(() => {});
  measure.current = () => {
    const root = panel.current;
    const H = geo.current.h;
    if (!root || !H) return;
    const rects: Record<string, Rect> = {};
    const live = items.filter(i => slips.current.has(i.key));
    let left = live.length;
    if (!left) return;
    for (const i of live) {
      slips.current.get(i.key)!.measureLayout(root, (x, y, w, sh) => {
        rects[i.key] = { x: x - origin.x, y: y - geo.current.scrolled - H - below, w, h: sh };
        if (--left) return;
        const far = (k: string) => { const r = rects[k]!; return Math.hypot(r.x + r.w / 2, r.y + r.h / 2); };
        geo.current.rects = rects;
        geo.current.order = Object.fromEntries(Object.keys(rects).sort((a, b) => far(a) - far(b)).map((k, n) => [k, n]));
        ctl.rects.value = rects;
        ctl.top.value = -H - below;
        setReady(true);
      }, () => {});
    }
  };
  useEffect(() => { const f = requestAnimationFrame(() => measure.current()); return () => cancelAnimationFrame(f); }, [items, origin.x, below]);

  const reduced = m.reduced;
  const sheet = useMemo(() => m.spring("sheet"), [m]);
  const away = useMemo(() => ({ ...m.spring("away"), overshootClamping: true }), [m]);
  const settle = useMemo(() => m.spring("settle"), [m]);
  const fadeCfg = useMemo(() => m.timing(DUR.fade, "out"), [m]);

  useEffect(() => {
    if (open) {
      if (!ready) return;
      thrown.current = false;
      gather.current = true;
      fade.value = reduced ? withTiming(1, fadeCfg) : 1;
      p.value = reduced ? 1 : withSpring(1, sheet);
      return;
    }
    setHot("");
    if (thrown.current) { thrown.current = false; if (reduced) fade.value = withTiming(0, fadeCfg); return; }
    if (reduced) fade.value = withTiming(0, fadeCfg);
    else p.value = withSpring(0, away);
  }, [open, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || covered) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { onClose(); return true; });
    return () => sub.remove();
  }, [open, covered, onClose]);

  const throwAway = () => { thrown.current = true; gather.current = false; onClose(); };
  const pan = usePanGesture({
    enabled: open && !covered && !tall,
    activeOffsetY: [-8, 8],
    failOffsetX: [-24, 24],
    onActivate: () => { "worklet"; start.value = p.value; },
    onUpdate: e => {
      "worklet";
      const v = start.value - e.translationY / Math.max(1, h.value);
      p.value = v > 1 ? 1 + (v - 1) * 0.16 : v;
    },
    onDeactivate: e => {
      "worklet";
      const H = Math.max(1, h.value);
      const v = -e.velocityY / H / (p.value > 1 ? 6 : 1);
      if (!e.canceled && (1 - p.value) * H + e.velocityY * 0.13 > 100) {
        p.value = withSpring(0, { ...away, velocity: Math.min(0, v) });
        scheduleOnRN(throwAway);
      } else p.value = withSpring(1, { ...settle, velocity: v });
    },
  });

  const choose = (key: string) => {
    const r = geo.current.rects[key];
    if (!r || !open || covered) return;
    ctl.chosen.value = key;
    const pad = EDGE + (hero?.key === key ? HERO_PAD : SLIP_PAD);
    onPick(key, { x: origin.x + r.x + pad, up: origin.up - (r.y + r.h / 2 - ART / 2), size: ART, out: ctl.out });
  };
  ctl.js.choose = choose;
  ctl.js.hot = key => { setHot(key); if (key) haptics.select(); };
  const pick = useRef(choose);
  pick.current = choose;
  const onSlip = useRef((key: string) => pick.current(key)).current;
  const register = useRef((key: string, v: Ref | null) => { if (v) slips.current.set(key, v); else slips.current.delete(key); }).current;

  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.value)) * fade.value }));
  const board = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateY: (1 - p.value) * (h.value + 6) }] }));
  const heads = useAnimatedStyle(() => ({ opacity: reduced ? 1 : Math.min(1, Math.max(0, p.value * 1.3 - 0.3)) }));

  let n = 0;
  const slip = (it: CreateItem, isHero?: boolean) => (
    <Slip key={it.key} it={it} hero={isHero} i={n++} go={open && ready} gather={gather} geo={geo} ctl={ctl} p={p} h={h} onPress={onSlip} register={register} />
  );

  return (
    <View style={[styles.layer, { bottom }]} pointerEvents={open ? "box-none" : "none"}
      accessibilityViewIsModal={open && !covered} accessibilityElementsHidden={!open} importantForAccessibility={open ? "auto" : "no-hide-descendants"} aria-hidden={!open}
      onAccessibilityEscape={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close Create" />
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.board, { maxHeight: room, backgroundColor: c.paper, borderColor: c.line }, soft(c.sh3), board]}>
          {/* more of the same paper under the foot, for when it's pulled up past its place */}
          <View style={[styles.tail, { backgroundColor: c.paper }]} />
          <ScrollView scrollEnabled={tall} bounces={false} showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }}
            onScroll={e => { geo.current.scrolled = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32}
            onScrollEndDrag={() => measure.current()} onMomentumScrollEnd={() => measure.current()}
            onContentSizeChange={(_w, ch) => {
              setTall(ch > room);
              geo.current.h = Math.min(ch + EDGE, room);
              h.value = geo.current.h;
              requestAnimationFrame(() => measure.current());
            }}>
            <View ref={panel} collapsable={false} style={styles.pad}>
              <View style={[styles.grab, { backgroundColor: c.line2 }]} />
              <Animated.View style={[styles.head, heads]}>
                <T v="title" size={22} lh={1.1} accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{(hot && labels[hot]) || "Create"}</T>
                <T v="meta" color={c.ink3} accessibilityElementsHidden importantForAccessibility="no">{hot ? "Let go to choose" : "Hold + to slide"}</T>
              </Animated.View>
              {groups.map((g, gi) => (
                <View key={g.label ?? gi}>
                  {g.label ? <Animated.View style={heads}><T v="meta" color={c.ink3} accessibilityRole="header" style={styles.group}>{g.label}</T></Animated.View> : <View style={{ height: 8 }} />}
                  <View style={styles.grid}>
                    {g.items.map(it => slip(it))}
                    {g.items.length % 2 && g.items.length > 1 ? <View style={styles.cell} /> : null}
                  </View>
                </View>
              ))}
              {hero ? <View style={{ marginTop: 12 }}>{slip(hero, true)}</View> : null}
            </View>
          </ScrollView>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/* ── a slip ───────────────────────────────────────────────────────────────────── */

const Slip = memo(function Slip({ it, hero, i, go, gather, geo, ctl, p, h, onPress, register }: {
  it: CreateItem; hero?: boolean; i: number;
  go: boolean;
  gather: RefObject<boolean>;
  geo: RefObject<{ order: Record<string, number> }>;
  ctl: CreateControl; p: SharedValue<number>; h: SharedValue<number>;
  onPress: (key: string) => void;
  register: (key: string, v: Ref | null) => void;
}) {
  const { c } = useTheme();
  const m = useMotion();
  const d = useSharedValue(0);     // 0 in the button → 1 in its place
  const heat = useSharedValue(0);  // the finger is on it
  const key = it.key;
  const lean = LEAN[i % LEAN.length]!;
  const reduced = m.reduced;
  const { rects, hot, sliding, chosen, out } = ctl;

  useEffect(() => {
    if (reduced) { d.value = 1; return; }
    if (go) {
      if (p.value < 0.02) d.value = 0;
      d.value = withDelay(m.t((geo.current.order[key] ?? 0) * 11), withSpring(1, m.spring("deal")));
    } else if (gather.current) d.value = withSpring(0, m.spring("away"));
  }, [go, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  const warm = useMemo(() => m.timing(110, "out"), [m]);
  useAnimatedReaction(() => hot.value === key, (on, was) => {
    if (on !== was && was !== null) heat.value = withTiming(on ? 1 : 0, warm);
  }, [key, warm]);

  const place = useAnimatedStyle(() => {
    const r = rects.value[key];
    if (reduced) return { opacity: 1, transform: [] };
    if (!r) return { opacity: 0, transform: [] };
    const t = d.value, u = 1 - t;
    // back to the +, which stays put while the panel (and this slip with it) is still low
    const sunk = (1 - p.value) * (h.value + 6);
    return {
      opacity: Math.min(1, Math.max(0, t * 3)) * (1 - 0.45 * sliding.value * (1 - heat.value)),
      transform: [
        { translateX: -(r.x + r.w / 2) * u }, { translateY: (-(r.y + r.h / 2) - sunk) * u },
        { rotate: `${lean * u}deg` }, { scale: 0.35 + 0.65 * t },
      ],
    };
  });
  const ring = useAnimatedStyle(() => ({ opacity: heat.value }));
  const art = useAnimatedStyle(() => ({
    opacity: out.value && chosen.value === key ? 0 : 1,
    transform: reduced ? [] : [{ rotate: `${-7 * heat.value}deg` }, { scale: 1 + 0.12 * heat.value }],
  }));

  const fg = hero ? c.paper : c.ink;
  return (
    <View ref={v => register(key, v)} collapsable={false} style={hero ? undefined : styles.cell}>
      <Animated.View style={place}>
        <Pressable
          onPress={() => onPress(key)}
          onPressIn={() => { heat.value = withTiming(1, m.timing(70, "out")); }}
          onPressOut={() => { heat.value = withTiming(0, m.timing(180, "out")); }}
          accessibilityRole="button"
          accessibilityLabel={it.label}
          accessibilityHint={it.draft ? "What you typed earlier is still here" : it.sub}
          style={[styles.slip, hero
            ? [styles.hero, { backgroundColor: c.ink, borderColor: c.ink }, hard(c.note.fill[it.tone])]
            : [{ backgroundColor: c.card, borderColor: c.line }, soft(c.sh1)]]}
        >
          <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: c.ink }, hard(c.note.fill[it.tone], hero ? 5 : 3), ring]} />
          <Animated.View style={art}><PaperArt name={it.art} tone={it.tone} size={ART} /></Animated.View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v={hero ? "subhead" : "callout"} size={hero ? undefined : 14} ls={hero ? undefined : -0.015} color={fg} numberOfLines={hero ? 2 : 1} adjustsFontSizeToFit={!hero} minimumFontScale={0.85} style={hero ? undefined : styles.label}>{it.label}</T>
            {it.draft || it.sub ? (
              <T v="meta" size={12} color={hero ? alpha(c.paper, 0.72) : it.draft ? c.pastel.butter.ink : c.ink3} numberOfLines={1}
                style={it.draft && !hero ? styles.label : undefined}>{it.draft ? "Draft kept" : it.sub}</T>
            ) : null}
          </View>
          {hero ? <Icon name="arrow-r" size={16} color={alpha(c.paper, 0.7)} /> : null}
        </Pressable>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  layer: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" },
  board: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: EDGE, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  tail: { position: "absolute", left: 0, right: 0, top: "100%", height: 120, marginTop: -1 },
  pad: { paddingTop: 8, paddingHorizontal: SIDE, paddingBottom: 16 },
  grab: { alignSelf: "center", width: 38, height: 4.5, borderRadius: 3 },
  head: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 34, marginTop: 6, marginHorizontal: 4 },
  group: { fontFamily: "Inter-600", marginTop: 11, marginBottom: 7, marginHorizontal: 5 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  cell: { flexBasis: "45%", flexGrow: 1 },
  slip: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 62, paddingVertical: 10, paddingHorizontal: SLIP_PAD, borderWidth: EDGE, borderRadius: 16 },
  hero: { gap: 12, minHeight: 66, paddingHorizontal: HERO_PAD },
  ring: { position: "absolute", left: -EDGE, right: -EDGE, top: -EDGE, bottom: -EDGE, borderWidth: EDGE, borderRadius: 16 },
  label: { fontFamily: "Inter-600" },
});
