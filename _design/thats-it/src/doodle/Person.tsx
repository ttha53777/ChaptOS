// A hand-drawn character, rigged procedurally: two-bone IK noodle limbs, volume-preserving
// squash/stretch, boiling ink lines (re-inked on threes), and a small face vocabulary.
// Everything is a pure function of the props — scenes pose it per frame.
import React from "react";
import { C } from "../lib/theme";
import { blobPath, boil, noise1, smoothPath } from "../lib/motion";

export type Expr = "nervous" | "calm" | "smile" | "happy" | "joy" | "o" | "wow" | "flat" | "sly";
export type Hair = "bun" | "curly" | "short" | "beanie" | "tuft" | "pony" | "bob";
type P = [number, number];

export type PersonProps = {
  f: number;
  x: number;
  y: number;
  s?: number;
  face?: 1 | -1;
  rot?: number;          // whole-body lean around the feet, degrees
  squash?: number;       // 1 = rest, <1 squashed, >1 stretched (volume kept)
  lift?: number;         // body raised off the ground (jumps)
  hip?: P;               // hip position relative to feet root (default stand)
  torsoRot?: number;     // upper-body lean around the hip
  headTilt?: number;
  look?: P;              // eye direction, -1..1
  blink?: number;        // 0 open .. 1 shut
  expr?: Expr;
  armL?: P;              // hand targets relative to the shoulder, unscaled
  armR?: P;
  legL?: P;              // foot targets relative to root
  legR?: P;
  kneeOut?: number;      // +1 knees bend forward, -1 backward
  sweat?: number;
  tremble?: number;
  seed?: number;
  top?: string;          // shirt colour
  hair?: Hair;
  hairColor?: string;
  hat?: string;
  hold?: React.ReactNode; // drawn in the right hand
  opacity?: number;
};

const INK = C.ink;

function ik(a: P, t: P, l1: number, l2: number, bend: number): P {
  let dx = t[0] - a[0], dy = t[1] - a[1];
  let d = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 0.5;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  if (d < 1) d = 1;
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const base = Math.atan2(dy, dx);
  const ang = base + A * bend;
  return [a[0] + Math.cos(ang) * l1, a[1] + Math.sin(ang) * l1];
}

/** A limb drawn as a smooth noodle through the joint (bends read as soft, not hinged). */
function noodle(a: P, k: P, b: P, f: number, seed: number): string {
  const j = (i: number) => boil(f, seed, i, 0.9);
  const m1: P = [(a[0] + k[0]) / 2 + j(1), (a[1] + k[1]) / 2 + j(2)];
  const m2: P = [(k[0] + b[0]) / 2 + j(3), (k[1] + b[1]) / 2 + j(4)];
  return smoothPath([a, m1, [k[0] + j(5), k[1] + j(6)], m2, b]);
}

export const Person: React.FC<PersonProps> = (p) => {
  const {
    f, x, y, s = 1, face = 1, rot = 0, squash = 1, lift = 0, torsoRot = 0, headTilt = 0,
    look = [0, 0], blink = 0, expr = "calm", sweat = 0, tremble = 0, seed = 1,
    top = C.peach, hair = "short", hairColor = INK, hat, kneeOut = 1, opacity = 1,
  } = p;
  const hip: P = p.hip ?? [0, -92];
  const sy = squash, sx = 1 / Math.sqrt(squash);
  const tx = tremble ? noise1(seed + 3, f * 1.9) * tremble : 0;
  const ty = tremble ? noise1(seed + 9, f * 2.3) * tremble * 0.6 : 0;

  // upper body in hip-local coords (y up negative)
  const neck: P = [0, -78];
  const shL: P = [-25, -68], shR: P = [25, -68];
  const head: P = [0, -128];
  const armL = p.armL ?? [-14, 52];
  const armR = p.armR ?? [14, 52];
  const hL: P = [shL[0] + armL[0], shL[1] + armL[1]];
  const hR: P = [shR[0] + armR[0], shR[1] + armR[1]];
  const eL = ik(shL, hL, 44, 42, -1);
  const eR = ik(shR, hR, 44, 42, 1);

  // legs in root coords
  const hipL: P = [hip[0] - 16, hip[1]], hipR: P = [hip[0] + 16, hip[1]];
  const fL = p.legL ?? [-20, 0], fR = p.legR ?? [20, 0];
  const kL = ik(hipL, fL, 50, 48, -kneeOut), kR = ik(hipR, fR, 50, 48, kneeOut);

  const j = (i: number, a = 1) => boil(f, seed, i, a);
  const torso = smoothPath([
    [-24 + j(11), -76 + j(12)], [-30 + j(13), -40], [-35 + j(14), -4 + j(15)], [0, 3 + j(16)],
    [35 + j(17), -4 + j(18)], [30 + j(19), -40], [24 + j(20), -76 + j(21)], [0, -82 + j(22)],
  ], true);

  const lx = look[0] * 6, ly = look[1] * 5;
  const eyeH = 6.5 * (1 - blink * 0.88);

  const brow = () => {
    const y0 = -17;
    switch (expr) {
      case "nervous": return [`M-25 ${y0 + 1} L-9 ${y0 - 6}`, `M25 ${y0 + 1} L9 ${y0 - 6}`];
      case "wow": case "o": return [`M-25 ${y0 - 7} Q-17 ${y0 - 13} -9 ${y0 - 8}`, `M25 ${y0 - 7} Q17 ${y0 - 13} 9 ${y0 - 8}`];
      case "happy": case "joy": return [`M-25 ${y0 - 3} Q-17 ${y0 - 9} -9 ${y0 - 4}`, `M25 ${y0 - 3} Q17 ${y0 - 9} 9 ${y0 - 4}`];
      case "sly": return [`M-25 ${y0 - 2} L-9 ${y0}`, `M25 ${y0 - 6} Q17 ${y0 - 9} 9 ${y0 - 5}`];
      default: return [`M-24 ${y0 - 1} Q-17 ${y0 - 4} -10 ${y0 - 2}`, `M24 ${y0 - 1} Q17 ${y0 - 4} 10 ${y0 - 2}`];
    }
  };
  const mouth = () => {
    switch (expr) {
      case "nervous": return <path d="M-11 21 q2.75 -4 5.5 0 t5.5 0 t5.5 0 t5.5 0" fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />;
      case "smile": case "sly": return <path d="M-11 15 Q0 26 11 15" fill="none" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />;
      case "happy": return <path d="M-13 13 Q0 33 13 13 Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
      case "joy": return <path d="M-14 12 Q0 36 14 12 Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
      case "o": return <ellipse cx={0} cy={19} rx={5} ry={6.5} fill={INK} />;
      case "wow": return <ellipse cx={0} cy={20} rx={7} ry={9} fill={INK} />;
      case "flat": return <path d="M-8 19 L8 19" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />;
      default: return <path d="M-8 17 Q0 22 8 17" fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />;
    }
  };
  const joyEyes = expr === "joy";

  const hairShape = () => {
    const hc = hairColor;
    const R = 48;
    switch (hair) {
      case "bun":
        return (
          <g>
            <path d={blobPath(10, -50, 17, 16, f, seed + 40, 0.8)} fill={hc} stroke={INK} strokeWidth={3} />
            <path d={`M${-R - 2} 4 C${-R - 4} -40 -20 ${-R - 8} 6 ${-R - 6} C34 ${-R - 6} ${R + 4} -30 ${R + 2} 2 C36 -14 20 -22 2 -24 C-14 -22 -30 -14 ${-R - 2} 4Z`} fill={hc} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <path d={`M-18 -26 q-6 10 -14 14`} fill="none" stroke={C.paper} strokeWidth={2.4} strokeLinecap="round" opacity={0.5} />
          </g>
        );
      case "curly":
        return (
          <g fill={hc} stroke={INK} strokeWidth={3}>
            {[[-38, -18, 16], [-26, -38, 17], [-4, -48, 18], [20, -42, 17], [38, -24, 16], [44, -4, 12], [-44, -2, 12]].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx + j(60 + i, 0.6)} cy={cy + j(70 + i, 0.6)} r={r} />
            ))}
          </g>
        );
      case "short":
        return <path d={`M${-R} 0 C${-R - 2} -42 -16 ${-R - 6} 8 ${-R - 4} C36 ${-R - 2} ${R + 2} -26 ${R} -2 C40 -20 18 -26 -2 -22 C-12 -30 -30 -22 ${-R} 0Z`} fill={hc} stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
      case "bob":
        return <path d={`M${-R - 4} 26 C${-R - 10} -44 -14 ${-R - 8} 4 ${-R - 6} C34 ${-R - 6} ${R + 10} -34 ${R + 4} 26 C${R - 4} 8 ${R - 8} -14 30 -22 C14 -14 -10 -20 -26 -24 C-38 -12 -42 8 ${-R - 4} 26Z`} fill={hc} stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
      case "pony": {
        const sw = noise1(seed + 77, f * 0.05) * 10;
        return (
          <g>
            <path d={`M30 -30 C${62 + sw} -30 ${70 + sw} 6 ${56 + sw * 1.4} 34 C${54 + sw} 10 46 -10 30 -16Z`} fill={hc} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <path d={`M${-R} 0 C${-R - 2} -42 -16 ${-R - 6} 8 ${-R - 4} C36 ${-R - 2} ${R + 2} -26 ${R} -2 C40 -20 18 -26 -2 -22 C-12 -30 -30 -22 ${-R} 0Z`} fill={hc} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          </g>
        );
      }
      case "tuft":
        return <path d={`M-4 ${-R + 2} C-10 ${-R - 20} 8 ${-R - 30} 14 ${-R - 16} C18 ${-R - 6} 6 ${-R - 4} 4 ${-R - 12}`} fill="none" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />;
      case "beanie":
        return (
          <g>
            <path d={`M${-R - 2} -6 C${-R - 4} -46 -18 ${-R - 12} 4 ${-R - 12} C30 ${-R - 12} ${R + 4} -46 ${R + 2} -6 Z`} fill={hat ?? C.mint} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <path d={`M${-R - 4} -10 Q0 -2 ${R + 4} -10 L${R + 4} -2 Q0 6 ${-R - 4} -2Z`} fill={hat ?? C.mint} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <circle cx={6} cy={-R - 16} r={9} fill={C.card} stroke={INK} strokeWidth={3} />
          </g>
        );
    }
  };

  const shoe = (q: P, k: number) => (
    <ellipse cx={q[0] + 7 * face * 0} cy={q[1] - 6} rx={14} ry={7.5} fill={INK} transform={`rotate(${k} ${q[0]} ${q[1] - 6})`} />
  );

  return (
    <g opacity={opacity} transform={`translate(${x + tx} ${y + ty}) scale(${s * face} ${s}) rotate(${rot})`}>
      {/* legs */}
      <g>
        <path d={noodle(hipL, kL, fL, f, seed + 100)} fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" transform={`translate(0 ${-lift})`} />
        <path d={noodle(hipR, kR, fR, f, seed + 110)} fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" transform={`translate(0 ${-lift})`} />
        <g transform={`translate(0 ${-lift})`}>{shoe(fL, -4)}{shoe(fR, 4)}</g>
      </g>
      {/* upper body around the hip */}
      <g transform={`translate(${hip[0]} ${hip[1] - lift}) rotate(${torsoRot}) scale(${sx} ${sy})`}>
        {/* back arm */}
        <path d={noodle(shL, eL, hL, f, seed + 200)} fill="none" stroke={INK} strokeWidth={7.5} strokeLinecap="round" />
        <circle cx={hL[0]} cy={hL[1]} r={8.5} fill={C.card} stroke={INK} strokeWidth={3.4} />
        {/* torso */}
        <path d={torso} fill={top} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <path d={`M-10 ${-74 + j(30)} Q0 ${-66 + j(31)} 10 ${-74 + j(32)}`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        {/* front arm */}
        <path d={noodle(shR, eR, hR, f, seed + 210)} fill="none" stroke={INK} strokeWidth={7.5} strokeLinecap="round" />
        {p.hold ? <g transform={`translate(${hR[0]} ${hR[1]})`}>{p.hold}</g> : null}
        <circle cx={hR[0]} cy={hR[1]} r={8.5} fill={C.card} stroke={INK} strokeWidth={3.4} />
        {/* head */}
        <g transform={`translate(${head[0]} ${head[1]}) rotate(${headTilt})`}>
          {hair === "pony" || hair === "bun" ? null : null}
          <path d={blobPath(0, 0, 48, 46, f, seed + 300, 1.1)} fill={C.card} stroke={INK} strokeWidth={4} />
          {hairShape()}
          <g transform={`translate(${lx} ${ly + 6})`}>
            {joyEyes ? (
              <>
                <path d="M-21 2 Q-15 -6 -9 2" fill="none" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
                <path d="M21 2 Q15 -6 9 2" fill="none" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx={-15} cy={0} rx={4.6} ry={eyeH} fill={INK} />
                <ellipse cx={15} cy={0} rx={4.6} ry={eyeH} fill={INK} />
              </>
            )}
            {brow().map((d, i) => <path key={i} d={d} fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />)}
            {mouth()}
          </g>
          {sweat > 0 ? (
            <path d="M42 -22 C47 -14 50 -9 50 -5 A6 6 0 0 1 38 -5 C38 -9 40 -14 42 -22Z" fill={C.sky} stroke={INK} strokeWidth={2.6}
              transform={`translate(0 ${(1 - sweat) * -6})`} opacity={Math.min(1, sweat * 1.4)} />
          ) : null}
        </g>
      </g>
    </g>
  );
};

/** Preset poses. */
export const STAND = { hip: [0, -92] as P, armL: [-12, 52] as P, armR: [12, 52] as P };
