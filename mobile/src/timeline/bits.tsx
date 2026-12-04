/**
 * The Timeline mobile mock's small sheet parts, drawn once:
 *
 *   Lbl     a section label: a 14×2 bar in the sheet's colour, then mono caps (`.lbl`)
 *   Btn     the mock's buttons (`.b`): ink-bordered pills with a 2pt ink offset, filled
 *           butter / mint / rose; `ghost` (no offset) and `sky` (washed, no offset);
 *           `block` for a footer. Pressing sinks 1pt into the shadow.
 *   Box     a card row (`.box`), optionally tinted
 *   Dash    a dashed row (`.dash`)
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "~/theme/PaperProvider";
import { hard } from "~/theme/shadow";
import { T } from "~/ui/T";
import { useLook } from "./look";

export function Lbl({ children, ink }: { children: string; ink?: string }) {
  const { c } = useTheme();
  const look = useLook();
  return (
    <View style={styles.lbl} accessibilityRole="header">
      <View style={[styles.lblBar, { backgroundColor: ink ?? look.ink3 }]} />
      <T v="kicker" size={10.5} lh={1} ls={1.2 / 10.5} color={look.ink3}>{children}</T>
    </View>
  );
}

export type BtnKind = "butter" | "mint" | "rose" | "ghost" | "sky" | "card";
export type BtnIcon = "check" | "plus" | "cal" | "copy" | "refresh" | "trash";

const ICON: Record<BtnIcon, string> = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  cal: "M3.5 10h17M8 3v4M16 3v4M6.5 5h11a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z",
  copy: "M8 8h9.5A2.5 2.5 0 0 1 20 10.5V20H10.5A2.5 2.5 0 0 1 8 17.5V8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  refresh: "M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
};

export function Btn({ label, kind = "card", icon, block, onPress, style, a11y }: {
  label: string; kind?: BtnKind; icon?: BtnIcon; block?: boolean; onPress: () => void; style?: StyleProp<ViewStyle>; a11y?: string;
}) {
  const { c } = useTheme();
  const flat = kind === "ghost" || kind === "sky";
  const bg = kind === "butter" ? c.pastel.butter.fill : kind === "mint" ? c.pastel.mint.fill : kind === "rose" ? c.pastel.rose.fill : kind === "sky" ? c.pastel.sky.soft : c.card;
  const border = kind === "ghost" ? c.line2 : kind === "sky" ? c.pastel.sky.border : c.ink;
  const fg = kind === "sky" ? c.pastel.sky.ink : kind === "ghost" ? c.ink : "#26211B";
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? label}
      style={({ pressed }) => [styles.b, block && styles.block, { backgroundColor: bg, borderColor: border }, !flat && !pressed && hard(c.ink, 2), pressed && styles.sunk, style]}>
      {icon ? (
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={fg} strokeWidth={icon === "check" || icon === "plus" ? 2.6 : 2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d={ICON[icon]} />
        </Svg>
      ) : null}
      <T v="bodyStrong" size={block ? 15 : 14} lh={1.2} color={fg}>{label}</T>
    </Pressable>
  );
}

export function Box({ children, tint, style }: { children: ReactNode; tint?: { bg: string; bd: string }; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[styles.box, { backgroundColor: tint?.bg ?? c.card, borderColor: tint?.bd ?? c.line }, style]}>{children}</View>;
}

export function Dash({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={[styles.dash, { borderColor: c.line2 }]}>{children}</View>;
}

const styles = StyleSheet.create({
  lbl: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 9 },
  lblBar: { width: 14, height: 2, borderRadius: 2 },
  b: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, borderWidth: 1.5, paddingVertical: 9, paddingHorizontal: 16, minHeight: 40 },
  block: { flex: 1, minHeight: 50 },
  sunk: { transform: [{ translateX: 1 }, { translateY: 1 }] },
  box: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingRight: 12, paddingLeft: 14, borderWidth: 1.5, borderRadius: 16 },
  dash: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1.5, borderStyle: "dashed", borderRadius: 16 },
});
