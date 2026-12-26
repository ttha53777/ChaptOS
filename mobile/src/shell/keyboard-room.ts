/**
 * Keeps the field you're typing in visible inside a sheet that can't rise clear of the
 * keyboard (~/shell/sheets). While the keyboard is up the body gets extra scroll at the
 * bottom (a content inset, no layout), and the focused field is scrolled into the part
 * that's still showing: when the keyboard comes up, when focus moves to another field,
 * and when a multi-line field grows.
 *
 * Fields are measured against the scroll content, not the window, so it's right even
 * while the sheet is still travelling (a form that opens with its first field focused).
 */
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Platform, TextInput, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from "react-native";
import { FocusedInputEvents } from "react-native-keyboard-controller";

type Scroller = ComponentRef<typeof ScrollView>;
/** Breathing space kept under (and over) the focused field. */
const AIR = 16;

export function useKeyboardRoom({ active, rises, bottomInset, ms }: {
  /** This sheet is open and on top. */
  active: boolean;
  /** How far the sheet can rise, in points. */
  rises: () => number;
  bottomInset: number;
  /** How long to wait after the keyboard goes before the extra scroll is removed. */
  ms: number;
}) {
  const ref = useRef<Scroller>(null);
  const [pad, setPad] = useState(0);
  const at = useRef({ y: 0, view: 0, content: 0, pad: 0 });
  const risesRef = useRef(rises);
  risesRef.current = rises;

  // Bring the focused field into the visible part. Reads refs only, so it can run late.
  const reveal = useRef(() => {
    const a = at.current;
    const field = TextInput.State.currentlyFocusedInput?.();
    const inner = ref.current?.getInnerViewRef?.();
    if (!a.pad || !field || !inner) return;
    field.measureLayout(inner as never, (_x: number, y: number, _w: number, h: number) => {
      const showing = a.view - a.pad;
      const top = y - AIR, bottom = y + h + AIR;
      let to = a.y;
      if (bottom > a.y + showing) to = bottom - showing;
      // a field taller than the gap shows its first lines, not its last
      if (top < to && h > showing - AIR * 2) to = top;
      else if (top < a.y) to = top;
      to = Math.max(0, to);
      if (Math.abs(to - a.y) > 1) ref.current?.scrollTo({ y: to, animated: true });
    }, () => { /* the field isn't in this sheet */ });
  }).current;

  useEffect(() => {
    if (!active) { at.current.pad = 0; setPad(0); return; }
    let later: ReturnType<typeof setTimeout> | undefined;
    const soon = () => requestAnimationFrame(reveal);
    const up = (height: number) => {
      clearTimeout(later);
      const need = Math.max(0, height - bottomInset);
      const next = Math.max(0, Math.round(need - Math.min(need, risesRef.current())));
      at.current.pad = next;
      setPad(next);
      soon();
    };
    const down = () => {
      const a = at.current;
      a.pad = 0;
      // glide back inside the ordinary range before the extra scroll goes, so nothing jumps
      const max = Math.max(0, a.content - a.view);
      if (a.y > max) ref.current?.scrollTo({ y: max, animated: true });
      clearTimeout(later);
      later = setTimeout(() => setPad(0), ms);
    };
    const ios = Platform.OS === "ios";
    const subs = [
      Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", e => up(e.endCoordinates.height)),
      Keyboard.addListener("keyboardDidShow", soon),
      Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", down),
      FocusedInputEvents.addListener("focusDidSet", soon),
    ];
    return () => { clearTimeout(later); subs.forEach(s => s.remove()); };
  }, [active, bottomInset, ms, reveal]);

  const ios = Platform.OS === "ios";
  return {
    scrollProps: {
      ref,
      contentInset: ios ? { top: 0, left: 0, right: 0, bottom: pad } : undefined,
      scrollIndicatorInsets: ios ? { top: 0, left: 0, right: 0, bottom: pad } : undefined,
      scrollEventThrottle: 16,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => { at.current.y = e.nativeEvent.contentOffset.y; },
      onLayout: (e: LayoutChangeEvent) => { at.current.view = e.nativeEvent.layout.height; if (at.current.pad) requestAnimationFrame(reveal); },
      onContentSizeChange: (_w: number, h: number) => { at.current.content = h; if (at.current.pad) requestAnimationFrame(reveal); },
    },
    /** Android has no content inset: the same room as padding at the end of the body. */
    androidPad: ios ? 0 : pad,
  };
}
