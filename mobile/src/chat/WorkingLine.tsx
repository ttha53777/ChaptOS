/**
 * The working line: Ask Chapt's loading state, drawn so nothing on screen has to move
 * to make room for the answer. The phone twin of app/components/chat/WorkingLine.tsx;
 * the words and chip states come from the same shared module (lib/chat/working-status),
 * so both say exactly the same thing.
 *
 * The rule: every part of the turn stays where it is and becomes part of the answer.
 *   • The status line ("Pulling attendance… · 2 of 2", with a timer) settles into the
 *     trace ("Read 2 records in 6.6s").
 *   • Each record is a chip: dashed while only a guess, a sweep while the tool runs
 *     (indeterminate: the row count isn't known until it returns), mint with the
 *     server's finding once it does. It stays as the record of what was read.
 *   • AnswerSkeleton holds the verdict's space, so the answer fills in where the eye
 *     already is and the thread only grows downward.
 *   • Once a turn has shown chips, the row keeps its height even if they all go (a
 *     dropped guess, an interrupted read), so the placeholder below doesn't jump.
 *
 * This replaced the reasoning ledger (a margin rule of steps that swapped out for a
 * folded trace when the answer landed).
 *
 * Reduced motion: no spin, sweep or shimmer; chips and status lines appear with 180ms
 * fades. No haptics: nothing here is a commit.
 */
import { memo, useEffect, useRef, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  cancelAnimation, Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, ReduceMotion, ZoomIn,
  useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { chipsFor, fmtElapsed, statusFor, type Chip, type StatusTone } from "@/lib/chat/working-status";
import { Icon, type IconName } from "~/icons/Icon";
import { alpha } from "~/theme/palette";
import { useMotion, useTheme } from "~/theme/PaperProvider";
import { T } from "~/ui/T";
import { keywordsFor } from "./intent";
import type { LedgerStep } from "./types";

/** Record → the glyph its screen uses. */
const GLYPH: Record<string, IconName> = {
  roster: "people", attendance: "check", events: "cal", timeline: "timeline", treasury: "wallet",
  budget: "wallet", chapter: "note", parties: "cake", programming: "board", service: "heart",
  fundraisers: "jar", media: "camera", roles: "star", activity: "bars", files: "doc",
};
const glyphFor = (label: string): IconName => GLYPH[label.split(/\s/)[0]!.toLowerCase()] ?? "dots";

/* ── status line ──────────────────────────────────────────────────────────────── */

function Spinner({ tone }: { tone: StatusTone }) {
  const { c } = useTheme();
  const m = useMotion();
  const spin = useSharedValue(0);
  useEffect(() => {
    if (m.reduced) return;
    spin.value = withRepeat(withTiming(1, { duration: 800, easing: Easing.linear }), -1);
    return () => cancelAnimation(spin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.reduced]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const ink = tone === "compose" ? c.pastel.butter.ink : c.pastel.lilac.ink;
  return (
    <Animated.View style={st}>
      <Svg width={16} height={16} viewBox="0 0 16 16">
        <Circle cx={8} cy={8} r={6.25} stroke={alpha(ink, 0.2)} strokeWidth={1.75} fill="none" />
        <Path d="M8 1.75 A6.25 6.25 0 0 1 14.25 8" stroke={ink} strokeWidth={1.75} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

function StatusIcon({ tone, failed }: { tone: StatusTone; failed?: boolean }) {
  const { c } = useTheme();
  if (tone === "done") {
    return (
      <View style={[styles.ok, { backgroundColor: c.pastel.mint.fill }]}>
        <Icon name="check" size={10} color={c.pastel.mint.ink} />
      </View>
    );
  }
  if (tone === "halt") return <Icon name={failed ? "alert" : "x"} size={13} color={c.ink3} />;
  return <Spinner tone={tone} />;
}

/** Ticks ten times a second, so it re-renders alone rather than the whole turn. */
const Clock = memo(function Clock({ startedAt }: { startedAt: number }) {
  const { c } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);
  return <T v="mono" color={c.ink3} style={{ fontSize: 11 }} aria-hidden>{fmtElapsed(now - startedAt)}</T>;
});

/**
 * The live status re-derives on the first beat (reading the question → the intent
 * line), which needs a clock; after that only stream events change it.
 */
function useBeat(live: boolean, startedAt?: number) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!live || !startedAt) return;
    const wait = 1500 - (Date.now() - startedAt);
    if (wait <= 0) return;
    const t = setTimeout(() => force(n => n + 1), wait + 20);
    return () => clearTimeout(t);
  }, [live, startedAt]);
}

/* ── chips ────────────────────────────────────────────────────────────────────── */

/** An indeterminate band crossing the chip while its tool runs. */
function Sweep() {
  const { c } = useTheme();
  const m = useMotion();
  const w = useSharedValue(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (m.reduced) return;
    x.value = withRepeat(withTiming(1, { duration: 1250, easing: Easing.inOut(Easing.quad) }), -1);
    return () => cancelAnimation(x);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.reduced]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: -w.value * 0.6 + x.value * w.value * 1.6 }] }));
  const onLayout = (e: LayoutChangeEvent) => { w.value = e.nativeEvent.layout.width; };
  if (m.reduced) return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: alpha(c.pastel.lilac.fill, 0.35) }]} />;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <Animated.View style={[styles.band, { backgroundColor: alpha(c.pastel.lilac.fill, 0.7) }, st]} />
    </View>
  );
}

/** A finding with its figures set heavier, as on the web. */
function Finding({ text }: { text: string }) {
  const { c } = useTheme();
  const parts = text.replace(/\*/g, "").split(/([−-]?\$?[\d,]+(?:\.\d+)?%?)/g);
  return (
    <T v="mono" color={c.ink2} style={{ fontSize: 11.5 }} numberOfLines={1}>
      {parts.map((p, i) => (/^[−-]?\$?[\d,]+(?:\.\d+)?%?$/.test(p) ? <T key={i} v="mono" color={c.ink} style={{ fontSize: 11.5, fontWeight: "700" }}>{p}</T> : p))}
    </T>
  );
}

const ChipView = memo(function ChipView({ chip }: { chip: Chip }) {
  const { c } = useTheme();
  const m = useMotion();
  const enter = (m.reduced ? FadeIn.duration(m.t(180)) : ZoomIn.duration(m.t(240))).reduceMotion(ReduceMotion.Never);
  const exit = FadeOut.duration(m.t(200)).reduceMotion(ReduceMotion.Never);
  const layout = m.reduced ? undefined : LinearTransition.duration(m.t(220)).reduceMotion(ReduceMotion.Never);
  const s = chip.state;
  const look = s === "likely"
    ? { borderColor: c.pastel.lilac.border, borderStyle: "dashed" as const, backgroundColor: "transparent" }
    : s === "reading"
      ? { borderColor: c.pastel.lilac.ink, backgroundColor: c.card }
      : s === "read"
        ? { borderColor: c.pastel.mint.border, backgroundColor: c.pastel.mint.soft }
        : { borderColor: c.line2, backgroundColor: c.card };
  const label = `${chip.label}, ${s === "likely" ? "likely" : s === "read" ? `read${chip.finding ? `, ${chip.finding}` : ""}` : s === "reading" ? "reading" : "next"}`;
  return (
    <Animated.View entering={enter} exiting={exit} layout={layout} style={[styles.chip, look]} accessible accessibilityLabel={label}>
      {s === "reading" ? <Sweep /> : null}
      {s === "read"
        ? <View style={[styles.tk, { backgroundColor: c.pastel.mint.ink }]}><Icon name="check" size={8} color={c.card} /></View>
        : <Icon name={glyphFor(chip.label)} size={12} color={s === "queued" ? c.ink3 : c.pastel.lilac.ink} />}
      <T v="pill" color={s === "likely" ? c.pastel.lilac.ink : s === "queued" ? c.ink2 : c.ink} numberOfLines={1} style={{ flexShrink: 1 }}>{chip.label}</T>
      {s === "likely" ? <T v="label" color={c.pastel.lilac.ink} style={{ fontSize: 8.5 }}>likely</T> : null}
      {chip.finding ? <Animated.View entering={FadeIn.duration(m.t(260)).reduceMotion(ReduceMotion.Never)} style={{ flexShrink: 1 }}><Finding text={chip.finding} /></Animated.View> : null}
      {chip.reads > 1 ? <T v="mono" color={c.ink3} style={{ fontSize: 10.5 }}>×{chip.reads}</T> : null}
    </Animated.View>
  );
});

/* ── the line ─────────────────────────────────────────────────────────────────── */

export function WorkingLine({ steps, intent, composing, live, startedAt, elapsedMs, stopped, failed, answered }: {
  steps: LedgerStep[];
  intent: string;
  composing?: boolean;
  live: boolean;
  startedAt?: number;
  elapsedMs?: number;
  stopped?: boolean;
  failed?: boolean;
  answered: boolean;
}) {
  const { c } = useTheme();
  const m = useMotion();
  useBeat(live, startedAt);
  const elapsed = live ? (startedAt ? Date.now() - startedAt : undefined) : elapsedMs;
  const status = statusFor({ steps, intent, composing, live, elapsedMs: elapsed, stopped, failed, answered });
  // A settled turn shows only what was actually read.
  const chips = chipsFor(steps).filter(ch => live || ch.state === "read");
  const hadChips = useRef(false);
  if (chips.length) hadChips.current = true;
  if (!status && !chips.length) return null;

  const settled = status?.tone === "done" || status?.tone === "halt";
  const rise = (m.reduced ? FadeIn.duration(m.t(180)) : FadeInDown.duration(m.t(260))).reduceMotion(ReduceMotion.Never);
  return (
    <View style={{ gap: 8 }}>
      {status ? (
        <View style={styles.status} accessibilityLiveRegion="polite" accessibilityLabel={status.text}>
          <View style={styles.ic}><StatusIcon tone={status.tone} failed={failed} /></View>
          {/* Keyed by the text: each new line rises into place. Only the first
              line of a turn born settled (history) skips the rise. */}
          <Animated.View key={status.text} entering={live || !hadChips.current ? rise : undefined} style={{ flex: 1 }}>
            <T v={settled ? "meta" : "callout"} color={settled ? c.ink3 : c.ink} numberOfLines={1} style={settled ? undefined : { fontWeight: "600" }}>{status.text}</T>
          </Animated.View>
          {live && startedAt ? <Clock startedAt={startedAt} /> : null}
        </View>
      ) : null}
      {chips.length || hadChips.current ? (
        <View style={[styles.chips, { minHeight: 28 }]}>
          {chips.map(ch => <ChipView key={ch.key} chip={ch} />)}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The verdict's space, held from the moment the question goes. Still while records
 * are read; it starts to breathe once the model is writing.
 */
export function AnswerSkeleton({ writing }: { writing: boolean }) {
  const { c } = useTheme();
  const m = useMotion();
  const o = useSharedValue(0.6);
  useEffect(() => {
    if (!writing || m.reduced) { cancelAnimation(o); o.value = withTiming(writing ? 1 : 0.6, { duration: m.t(200) }); return; }
    o.value = withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0.55, { duration: 650 })), -1);
    return () => cancelAnimation(o);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writing, m.reduced]);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[styles.skel, st]} aria-hidden>
      <View style={[styles.bar, { width: "84%", backgroundColor: c.lineSoft }]} />
      <View style={[styles.bar, { width: "52%", backgroundColor: c.lineSoft }]} />
    </Animated.View>
  );
}

/**
 * The question as typed, with the words the guess keyed on marked while its reply is
 * live. Nested Text can't animate, so the marks simply come and go with the turn.
 */
export function MarkedQuestion({ text, live }: { text: string; live: boolean }) {
  const { c } = useTheme();
  const spans = live ? keywordsFor(text) : [];
  if (!spans.length) return <T v="body">{text}</T>;
  const out: Array<string | React.ReactElement> = [];
  let at = 0;
  spans.forEach(([s, e], i) => {
    if (s > at) out.push(text.slice(at, s));
    out.push(<T key={i} v="body" style={{ backgroundColor: alpha(c.pastel.butter.fill, 0.85), color: c.note.ink }}>{text.slice(s, e)}</T>);
    at = e;
  });
  if (at < text.length) out.push(text.slice(at));
  return <T v="body">{out}</T>;
}

const styles = StyleSheet.create({
  status: { flexDirection: "row", alignItems: "center", gap: 9, minHeight: 22 },
  ic: { width: 16, height: 16, alignItems: "center", justifyContent: "center" },
  ok: { width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingLeft: 25 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 28, paddingLeft: 9, paddingRight: 11, borderRadius: 999, borderWidth: 1.5, overflow: "hidden", maxWidth: "100%" },
  tk: { width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  band: { position: "absolute", top: 0, bottom: 0, left: 0, width: "60%", borderRadius: 999 },
  skel: { gap: 11, paddingTop: 6, paddingBottom: 4 },
  bar: { height: 14, borderRadius: 6 },
});
