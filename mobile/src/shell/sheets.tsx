/**
 * Stacked bottom sheets (the mock's `openSheet`), declared where they're used:
 *
 *   <Sheet open={open} onClose={() => setOpen(false)} title="File an excuse" tone="butter">
 *     …
 *   </Sheet>
 *
 * The <Sheet> renders nothing in place. It registers its props with the SheetHost at
 * the root on every render (so its children stay live, closures stay fresh), and the
 * host draws every sheet above the app canvas:
 *
 *   - the canvas scales back behind the first sheet (mock `.screen.stacked .app`:
 *     translateY(sat − 10) scale(.92), 28 radius, black behind, status bar goes light)
 *   - each sheet under another steps back (`.sheet.behind`: −12px, scale .94)
 *   - grabber + header drag to dismiss; past the top detent it rubber-bands at 1/6;
 *     release dismisses past 130pt, or on a flick (> 600pt/s after 30pt), as in the mock.
 *     Either way the sheet carries on at the finger's speed (a spring with its velocity)
 *   - sizes: `fit` (content, capped at full height), `tall` (full height), and `half`
 *     (opens at 56%, drags up to tall: two detents)
 *   - scrim tap and Android back close the top sheet
 *   - the keyboard: the sheet rises only as far as there's room above it, so its header
 *     never leaves the screen (a tall sheet stays put). What the rise can't cover, the
 *     footer makes up by riding the keyboard (transform), and the body gets that much
 *     extra scroll and brings the focused field into view. Closing drops the keyboard too
 *
 * `art` + `from`: the drawing in the heading is one element for the sheet's whole life. It
 * starts where you tapped (Create's slip) and rides the sheet's own progress into the
 * heading, so a drag down or a cancel carries it back the way it came.
 *
 * Everything per-frame is transform/opacity on the UI thread; a drag can catch a sheet
 * mid-flight. Reduced motion: sheets and the canvas don't travel; the sheet cross-fades
 * in place over the scrim (180ms). Dragging still follows the finger.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ComponentRef, type ReactNode } from "react";
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  makeMutable, useAnimatedKeyboard, useAnimatedReaction, useAnimatedStyle, withSpring, withTiming, type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { Icon, type IconName } from "~/icons/Icon";
import { DUR } from "~/motion/motion";
import { Tile } from "~/paper/bits";
import type { Tone } from "~/theme/palette";
import { useMotion, useTheme, type Motion } from "~/theme/PaperProvider";
import { T } from "~/ui/T";
import { setChrome } from "./chrome";
import { useKeyboardRoom } from "./keyboard-room";
import { pressedDim } from "~/motion/press";

export type SheetSize = "fit" | "tall" | "half";

/** Where a heading's drawing comes from: its left edge, its top edge up from the bottom of
 *  the screen, and its size there. `out` is set while it's away, so the place it left can
 *  stop drawing its own. */
export interface ArtFrom { x: number; up: number; size: number; out: SharedValue<number> }

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  kicker?: string;
  icon?: IconName;
  /** A drawing (~/paper/PaperArt, 40 × 40) in the heading instead of the icon tile. */
  art?: ReactNode;
  /** The drawing travels here from this spot as the sheet comes up, and back as it goes. */
  from?: ArtFrom | null;
  /** The header tile's tone (the edge above the sheet is always butter, as on the web). */
  tone?: Tone;
  size?: SheetSize;
  /** Pinned under the body on a paper-2 band (primary actions). */
  footer?: ReactNode;
  /** Header actions left of the close button. */
  actions?: ReactNode;
  /** Body without the default padding/scroll (for screens that bring their own list). */
  bare?: boolean;
  /** Can't be dragged or tapped away (a step that must be answered). */
  locked?: boolean;
  /** Untitled sheet whose body draws its own CloseX (a tinted header would hide the floating one). */
  ownClose?: boolean;
  children?: ReactNode;
  accessibilityLabel?: string;
  /** "paper": the Timeline mobile mock's sheet (`.sheet`, `.sh-h`, `.sh-b`, `.sh-f`): the
   *  page's paper with no ink border or butter edge, 28pt corners, a dot + mono kicker in
   *  the tone's ink (or `ink`), a flat paper-3 close, and the title (if any) as a 24pt
   *  display head at the top of the body. */
  look?: "paper";
  /** Paper look: the kicker's ink when it isn't one of the tones (a custom event type). */
  ink?: string;
}

/* ── registry ─────────────────────────────────────────────────────────────────── */
interface Entry {
  key: string;
  props: SheetProps;
  /** Still in the tree; when false the host drops the entry once it has animated out. */
  live: boolean;
  /** 0 closed → 1 open (may overshoot past 1 while rubber-banding). */
  progress: SharedValue<number>;
  seq: number;
}

let entries: Entry[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => { entries = [...entries]; listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => entries;

function upsert(key: string, props: SheetProps) {
  const e = entries.find(x => x.key === key);
  if (!e) {
    if (!props.open) return;
    entries.push({ key, props, live: true, progress: makeMutable(0), seq: ++seq });
    return emit();
  }
  const reopened = props.open && !e.props.open;
  e.props = props;
  e.live = true;
  if (reopened) e.seq = ++seq; // a reopened sheet goes on top of the stack
  entries.sort((a, b) => a.seq - b.seq);
  emit();
}

function release(key: string) {
  const e = entries.find(x => x.key === key);
  if (!e) return;
  e.live = false;
  e.props = { ...e.props, open: false };
  emit();
}

function drop(key: string) {
  const e = entries.find(x => x.key === key);
  if (!e || e.props.open) return; // reopened while closing: keep it
  entries = entries.filter(x => x.key !== key);
  emit();
}

/** Close whichever sheet is on top. Returns false when none was open. */
export function closeTopSheet(): boolean {
  const top = [...entries].reverse().find(e => e.props.open);
  if (!top || top.props.locked) return !!top;
  top.props.onClose();
  return true;
}

/* ── the declaration ──────────────────────────────────────────────────────────── */
export function Sheet(props: SheetProps) {
  const key = useId();
  useLayoutEffect(() => { upsert(key, props); });
  useEffect(() => () => release(key), [key]);
  return null;
}

/* ── the host ─────────────────────────────────────────────────────────────────── */
const CANVAS_SCALE = 0.92;
const CANVAS_RADIUS = 28;
/** A drawing's own size, and its size in a heading. */
const ART = 40, HEAD_ART = 36;

export function SheetHost({ children }: { children: ReactNode }) {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot);
  const { c } = useTheme();
  const m = useMotion();
  const insets = useSafeAreaInsets();
  const anyOpen = list.some(e => e.props.open);

  useEffect(() => { setChrome({ stacked: anyOpen }); }, [anyOpen]);
  useEffect(() => {
    if (!anyOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => closeTopSheet());
    return () => sub.remove();
  }, [anyOpen]);

  const base = list[0]?.progress;
  // worklets capture plain values only: `m` carries functions, which would be re-wrapped
  // for the UI runtime on every render
  const reduced = m.reduced;
  const canvas = useAnimatedStyle(() => {
    const p = base ? Math.min(Math.max(base.value, 0), 1) : 0;
    if (reduced) return { transform: [], borderRadius: 0 };
    const lift = insets.top - 10;
    return {
      borderRadius: p > 0.01 ? CANVAS_RADIUS : 0,
      transform: [{ translateY: lift * p }, { scale: 1 - (1 - CANVAS_SCALE) * p }],
    };
  });
  const scrim = useAnimatedStyle(() => ({ opacity: base ? Math.min(Math.max(base.value, 0), 1) : 0 }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.canvas, { backgroundColor: c.paper }, canvas]}>{children}</Animated.View>
      {list.length > 0 && (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, scrim]} pointerEvents={anyOpen ? "auto" : "none"}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => closeTopSheet()} accessibilityLabel="Close sheet" accessibilityRole="button" />
        </Animated.View>
      )}
      {list.map((e, i) => (
        <SheetFrame key={e.key} entry={e} above={list[i + 1]?.progress} m={m} />
      ))}
    </View>
  );
}

/* ── one sheet ────────────────────────────────────────────────────────────────── */
function SheetFrame({ entry, above, m }: { entry: Entry; above?: SharedValue<number>; m: Motion }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const { props, progress } = entry;
  const size = props.size ?? "fit";
  const tone = props.tone ?? "lilac";

  const fullH = screenH - insets.top - 8;
  const halfH = Math.round(screenH * 0.56);
  // measured height of a fit sheet; tall/half use fullH
  const h = useMemo(() => makeMutable(size === "fit" ? 0 : fullH), [size, fullH]);
  // half sheets rest at this progress (the lower detent); 1 = fully up
  const restAt = size === "half" ? halfH / fullH : 1;
  const fade = useMemo(() => makeMutable(m.reduced ? 0 : 1), []); // eslint-disable-line react-hooks/exhaustive-deps

  const dur = m.reduced ? DUR.fade : m.sheetMs;
  // configs built on the JS side: worklets can capture these objects, not call m.timing().
  // Memoized so the pan gesture isn't rebuilt every time the owner re-renders.
  const travelCfg = useMemo(() => m.timing(dur, "sheet"), [m, dur]);
  const fadeCfg = useMemo(() => m.timing(DUR.fade, "out"), [m]);
  const snapSpring = useMemo(() => m.spring("sheet"), [m]);
  const awaySpring = useMemo(() => ({ ...m.spring("away"), overshootClamping: true }), [m]);
  const reduced = m.reduced;
  const key = entry.key;
  const onClose = useRef(props.onClose);
  onClose.current = props.onClose;
  const requestClose = () => onClose.current();
  // Thrown away by hand: the spring already carrying it off must not be replaced by the
  // ordinary close when `open` turns false a moment later.
  const thrown = useRef(false);
  const throwAway = () => { thrown.current = true; onClose.current(); };
  const gone = () => {
    // The owner kept it open (a close it refused): bring it back rather than leave it off screen.
    if (entry.props.open) { thrown.current = false; startOpen(); return; }
    drop(key);
  };

  // open / close driven by the `open` prop. A layout effect, so the travel starts in the
  // same frame the sheet is committed rather than a frame (or a busy JS turn) later.
  // A `fit` sheet that hasn't been measured yet waits for its onLayout: starting blind
  // would run part of the travel invisibly and then pop in partway up.
  const wasOpen = useRef(false);
  const waitingForSize = useRef(false);
  const startOpen = () => {
    waitingForSize.current = false;
    if (m.reduced) {
      progress.value = restAt;
      fade.value = withTiming(1, m.timing(DUR.fade, "out"));
    } else {
      fade.value = 1;
      progress.value = withTiming(restAt, travelCfg);
    }
  };
  useLayoutEffect(() => {
    if (props.open) {
      wasOpen.current = true;
      thrown.current = false;
      if (size === "fit" && !h.value) waitingForSize.current = true;
      else startOpen();
    } else if (wasOpen.current || progress.value > 0) {
      wasOpen.current = false;
      waitingForSize.current = false;
      Keyboard.dismiss();
      if (thrown.current) { thrown.current = false; return; }
      const done = (fin?: boolean) => { "worklet"; if (fin) scheduleOnRN(gone); };
      if (m.reduced) fade.value = withTiming(0, m.timing(DUR.fade, "out"), f => { progress.value = 0; done(f); });
      else progress.value = withTiming(0, travelCfg, done);
    } else {
      drop(key);
    }
  }, [props.open]); // eslint-disable-line react-hooks/exhaustive-deps

  // drag: grabber + header
  const start = useMemo(() => makeMutable(0), []);
  const locked = !!props.locked;
  const pan = usePanGesture({
    enabled: !locked,
    activeOffsetY: [-6, 6],
    onActivate: () => { "worklet"; start.value = progress.value; },
    onUpdate: e => {
      "worklet";
      const H = h.value || fullH;
      let p = start.value - e.translationY / H;
      if (p > 1) p = 1 + (p - 1) / 6; // rubber band past the top detent
      progress.value = p;
    },
    onDeactivate: e => {
      "worklet";
      const H = h.value || fullH;
      const fromRest = (restAt - progress.value) * H; // pt dragged below the lower detent
      const flick = e.velocityY > 600 && fromRest > 30;
      // the finger's speed, in progress per second (damped past the top, as the drag was)
      const v = -e.velocityY / H / (progress.value > 1 ? 6 : 1);
      if (fromRest > 130 || flick) {
        const done = (fin?: boolean) => { "worklet"; if (fin) scheduleOnRN(gone); };
        progress.value = reduced ? withTiming(0, fadeCfg, done) : withSpring(0, { ...awaySpring, velocity: Math.min(0, v) }, done);
        scheduleOnRN(throwAway);
        return;
      }
      // snap to the nearest detent, judged on where the flick would carry it
      const projected = progress.value - (e.velocityY * 0.15) / H;
      const target = size === "half" && Math.abs(projected - 1) < Math.abs(projected - restAt) ? 1 : restAt;
      progress.value = reduced ? withTiming(target, fadeCfg) : withSpring(target, { ...snapSpring, velocity: v });
    },
  });

  const kb = useAnimatedKeyboard();
  const fit = size === "fit";
  const bottomInset = insets.bottom;
  // How much of the keyboard the sheet answers by rising (there's room above it), and how
  // much is left over for the footer and the body. The keyboard covers the safe-area pad.
  const rise = () => {
    "worklet";
    const H = h.value || fullH;
    const room = Math.max(0, fit ? fullH - H : (1 - restAt) * fullH - Math.max(0, progress.value - restAt) * fullH);
    return Math.min(Math.max(0, kb.height.value - bottomInset), room);
  };
  const room = useKeyboardRoom({
    active: props.open && !above && !props.bare,
    rises: () => Math.max(0, fit ? fullH - (h.value || fullH) : (1 - restAt) * fullH),
    bottomInset,
    ms: m.t(240),
  });
  const footLift = useAnimatedStyle(() => ({
    transform: [{ translateY: -(Math.max(0, kb.height.value - bottomInset) - rise()) }],
  }));
  const frame = useAnimatedStyle(() => {
    const H = h.value || fullH;
    // reduced motion: progress jumps to its detent and `fade` carries the change
    const travel = (1 - progress.value) * H;
    const back = above ? Math.min(Math.max(above.value, 0), 1) : 0;
    return {
      opacity: fade.value * (h.value || size !== "fit" ? 1 : 0),
      transform: [
        // a sheet under another doesn't answer the keyboard: it belongs to the one on top
        { translateY: travel - rise() * (1 - back) - 12 * back },
        { scale: 1 - 0.06 * back },
      ],
    };
  });

  // The heading's drawing: laid at the frame's top left, moved to its slot in the head, and
  // while the sheet is on its way, somewhere on the line from `from`.
  const root = useRef<ComponentRef<typeof View>>(null);
  const slot = useRef<ComponentRef<typeof View>>(null);
  const rest = useMemo(() => makeMutable<{ x: number; y: number } | null>(null), []);
  const from = props.from ?? null;
  const fx = from?.x ?? 0, fUp = from?.up ?? 0, fSize = from?.size ?? ART, out = from?.out;
  const flies = !!from && !reduced;
  const artStyle = useAnimatedStyle(() => {
    const r = rest.value;
    if (!r) return { opacity: 0, transform: [] };
    const H = h.value || fullH;
    const u = flies ? Math.min(1, Math.max(0, 1 - progress.value)) : 0;
    return {
      opacity: 1,
      transform: [
        { translateX: r.x + (fx - r.x) * u },
        // the frame is already `u × H` down; the rest is the line between the two places
        { translateY: r.y + u * (H - r.y - fUp) - u * H },
        { scale: (HEAD_ART + (fSize - HEAD_ART) * u) / ART },
      ],
    };
  });
  useAnimatedReaction(() => (flies && progress.value > 0.004 ? 1 : 0), (v, was) => { if (out && v !== was) out.value = v; }, [flies, out]);

  const height = size === "fit" ? undefined : fullH;
  const bottomPad = props.footer ? 0 : insets.bottom;
  const paper = props.look === "paper";
  const kInk = props.ink ?? c.pastel[tone].ink;

  return (
    <Animated.View
      ref={root}
      style={[styles.frame, { height, maxHeight: fullH }, frame]}
      pointerEvents={props.open ? "box-none" : "none"}
      onLayout={size === "fit" ? ev => {
        h.value = ev.nativeEvent.layout.height;
        if (waitingForSize.current) startOpen();
      } : undefined}
      accessibilityViewIsModal
      accessibilityLabel={props.accessibilityLabel ?? props.title}
    >
      {/* web .bsheet: a 3pt pastel edge above the ink border (box-shadow 0 -3px 0) */}
      {paper ? null : <View style={[styles.edge, { backgroundColor: c.pastel.butter.fill }]} />}
      <View style={[styles.inner, { backgroundColor: c.card, borderColor: c.ink }, paper && [styles.pInner, { backgroundColor: c.paper }], size !== "fit" && { flex: 1 }]}>
        <GestureDetector gesture={pan}>
          <View>
            <View style={[styles.grab, paper && styles.pGrab]}><View style={[styles.grabBar, paper && styles.pGrabBar, { backgroundColor: c.line2 }]} /></View>
            {paper ? (
              <View style={styles.pHead}>
                <View style={styles.pKick}>
                  {props.kicker ? <View style={[styles.pDot, { backgroundColor: kInk }]} /> : null}
                  {props.kicker ? <T v="kicker" size={11} ls={1.2 / 11} color={kInk} numberOfLines={1} style={{ flexShrink: 1 }}>{props.kicker}</T> : null}
                </View>
                {props.actions}
                {!locked && <PaperX onPress={requestClose} />}
              </View>
            ) : (props.title || props.kicker) ? (
              <View style={styles.head}>
                {props.art ? (
                  <View ref={slot} collapsable={false} style={styles.slot}
                    onLayout={() => { if (root.current) slot.current?.measureLayout(root.current, (x, y) => { rest.value = { x, y }; }, () => {}); }} />
                ) : props.icon ? <Tile icon={props.icon} tone={tone} size={32} /> : null}
                <View style={{ flex: 1, minWidth: 0 }}>
                  {props.kicker ? <T v="kicker" color={c.ink3}>{props.kicker}</T> : null}
                  {props.title ? <T v="subhead" accessibilityRole="header" numberOfLines={1} style={styles.title}>{props.title}</T> : null}
                </View>
                {props.actions}
                {!locked && <CloseX onPress={requestClose} />}
              </View>
            ) : !locked && !props.ownClose ? <View style={styles.floatX}><CloseX onPress={requestClose} /></View> : null}
          </View>
        </GestureDetector>
        {props.bare ? (
          <View style={[size !== "fit" && { flex: 1 }, { paddingBottom: bottomPad }]}>{props.children}</View>
        ) : (
          <ScrollView
            {...room.scrollProps}
            style={size === "fit" ? styles.fitScroll : { flex: 1 }}
            contentContainerStyle={[styles.body, paper && styles.pBody, { paddingBottom: (paper ? 20 : 18) + bottomPad + (fit ? 0 : room.androidPad) }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {paper && props.title ? <T v="title" size={24} lh={1.15} ls={-0.6 / 24} style={{ fontFamily: "Bricolage-700" }} accessibilityRole="header">{props.title}</T> : null}
            {props.children}
          </ScrollView>
        )}
        {props.footer ? (
          <Animated.View style={[styles.foot, paper && styles.pFoot, { borderTopColor: c.line, backgroundColor: paper ? c.paper : c.paper2, paddingBottom: 12 + insets.bottom }, footLift]}>{props.footer}</Animated.View>
        ) : null}
      </View>
      {props.art ? <Animated.View pointerEvents="none" style={[styles.art, artStyle]}>{props.art}</Animated.View> : null}
    </Animated.View>
  );
}

export function CloseX({ onPress, label = "Close" }: { onPress: () => void; label?: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      style={({ pressed }) => [[styles.x, { backgroundColor: c.paper, borderColor: c.line2 }], pressed && pressedDim]}>
      <Icon name="x" size={15} color={c.ink3} />
    </Pressable>
  );
}

/** The paper look's close: a flat 34pt paper-3 disc (`.x`). */
function PaperX({ onPress }: { onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}
      style={({ pressed }) => [[styles.pX, { backgroundColor: c.paper3 }], pressed && pressedDim]}>
      <Icon name="x" size={14} color={c.ink2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pInner: { borderWidth: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, boxShadow: "0 -8px 30px rgba(0,0,0,0.2)" },
  pGrab: { paddingTop: 8, paddingBottom: 0 },
  pGrabBar: { width: 38 },
  pHead: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 6 },
  pKick: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  pDot: { width: 9, height: 9, borderRadius: 5 },
  pX: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  pBody: { paddingTop: 8, gap: 20 },
  pFoot: { borderTopWidth: 1 },
  root: { flex: 1, backgroundColor: "black" }, // the phone behind the canvas, as in the mock (theme-independent)
  canvas: { flex: 1, overflow: "hidden", transformOrigin: "50% 0%" },
  // web mobile-shell.css .bsheet / .bsheet-grab / .bsheet-h / .bsheet-x / .bsheet-b
  frame: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 3 },
  edge: { position: "absolute", left: 0, right: 0, top: 0, height: 40, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  inner: { borderWidth: 1.5, borderBottomWidth: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden", flexShrink: 1 },
  grab: { paddingTop: 9, paddingBottom: 2, alignItems: "center" },
  grabBar: { width: 40, height: 5, borderRadius: 3 },
  head: { flexDirection: "row", alignItems: "center", gap: 11, paddingTop: 8, paddingHorizontal: 16, paddingBottom: 12 },
  slot: { width: HEAD_ART, height: HEAD_ART },
  art: { position: "absolute", left: 0, top: 0, width: ART, height: ART, transformOrigin: "0% 0%" },
  title: { fontSize: 19, letterSpacing: -0.45 },
  floatX: { position: "absolute", top: 14, right: 14, zIndex: 3 },
  x: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  fitScroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingTop: 0, paddingHorizontal: 16, gap: 16 },
  foot: { flexDirection: "row", gap: 10, alignItems: "center", paddingTop: 12, paddingHorizontal: 16, borderTopWidth: 1.5 },
});
