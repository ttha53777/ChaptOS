/**
 * What the Timeline mobile mock (_design/Timeline Mobile Mock.html) draws differently from
 * the app-wide palette, kept to the Timeline so no other screen moves:
 *
 *   ink3     #786D60 by day, #A39784 by night (the app's is a touch lighter / darker)
 *   markOp   highlighters at full strength by day, .38 by night
 *   service  its own teal ink (--svc-i) on the mint fill
 *   tape     striped washi tape with torn ends (`.tape`), in any tint
 */
import type { CalEventType } from "@/lib/api-types";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, Path, Pattern, Rect, ClipPath } from "react-native-svg";
import { catOf } from "~/dash/UpNextCard";
import type { Palette } from "~/theme/palette";
import { useTheme } from "~/theme/PaperProvider";

export interface Look { ink3: string; markOp: number; tape: string; night: boolean }

export function useLook(): Look {
  const { c } = useTheme();
  const night = c.scheme === "dark";
  return { ink3: night ? "#A39784" : "#786D60", markOp: night ? 0.38 : 1, tape: night ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.75)", night };
}

export type Cat = { ink: string; fill: string; soft: string; bd: string };

/** The category's ink / fill / soft / border, as the mock's `.t-*` classes set them. */
export function catFor(slug: string, type: CalEventType | undefined, c: Palette): Cat {
  const base = catOf(slug, type, c);
  return slug === "service" ? { ...base, ink: c.cat.service } : base;
}

/** `.tape`: 45° stripes of the tint at 92% / 70%, torn ends, a faint drop. */
export function Tape({ width = 62, height = 18, tint, rotate = 0, style }: { width?: number; height?: number; tint: string; rotate?: number; style?: StyleProp<ViewStyle> }) {
  const id = `t${width}${height}${tint.replace(/[^a-z0-9]/gi, "")}`;
  const pts = `M${0.03 * width} 0 L${0.97 * width} ${0.04 * height} L${width} ${0.5 * height} L${0.96 * width} ${height} L${0.02 * width} ${0.96 * height} L0 ${0.5 * height} Z`;
  return (
    <View pointerEvents="none" style={[{ width, height, opacity: 0.9, transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <Svg width={width} height={height}>
        <Defs>
          <Pattern id={`${id}p`} width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <Rect width={6} height={12} fill={tint} fillOpacity={0.92} />
            <Rect x={6} width={6} height={12} fill={tint} fillOpacity={0.7} />
          </Pattern>
          <ClipPath id={`${id}c`}><Path d={pts} /></ClipPath>
        </Defs>
        <Path d={pts} fill={`url(#${id}p)`} clipPath={`url(#${id}c)`} />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.drop]} />
    </View>
  );
}

const styles = StyleSheet.create({
  drop: { top: undefined, height: 1, bottom: -1, backgroundColor: "rgba(38,33,27,0.08)", left: "2%", right: "4%" },
});

/** The mock's `--sh1` card lift (same values as the palette's, kept here for the Timeline). */
export const SH1 = (night: boolean) => night ? "0 1px 2px rgba(0,0,0,0.35), 0 3px 10px rgba(0,0,0,0.25)" : "0 1px 2px rgba(38,33,27,0.05), 0 3px 10px rgba(38,33,27,0.045)";
