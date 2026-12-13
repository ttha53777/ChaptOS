// S3 (0:06–0:11). The straight line is now /create's name field — the real step 1:
// "Let's set up your chapter — what's it called?" + "no account needed yet". "Robotics Club" is
// typed; the caret nudges Maya along the underline; the address checks out; R and C fly into the
// org's mark (drawn from the letters, as the product does); Maya jumps onto Continue and presses it.
import React from "react";
import { C, F, measure } from "../lib/theme";
import { KEYS, M, NAME } from "../lib/timeline.js";
import { E, boing, caretOn, clamp, glide, lerp, pop, prog, sp, wobble } from "../lib/motion";
import { Person } from "../doodle/Person";
import { HandText, Ic, Place, Spark, Stroke, scribbleCircle } from "../doodle/kit";
import { HiMark } from "../doodle/Super";
import { LINE_X0, LINE_X1, LINE_Y } from "./S1Tangle";

const S = 2.4;                     // app px -> film px
const NAME_SIZE = 2.9 * 16 * S;    // .namein font-size
const NAME_TOP = LINE_Y - 12 * S - NAME_SIZE * 1.15;
const BTN: [number, number] = [LINE_X0, 1500];

export const exitS3 = (f: number) => E.inOutCubic(prog(f, M.contPress + 14, M.contPress + 50));

export const S3Name: React.FC<{ f: number }> = ({ f }) => {
  const ex = exitS3(f);
  const EXIT = ex * 1500;
  const typed = KEYS.name.filter((k: { f: number }) => k.f <= f).length;
  const lastKey = typed ? KEYS.name[typed - 1].f : null;
  const text = NAME.slice(0, typed);
  const wText = measure(text, "Bricolage Grotesque", NAME_SIZE, 600, -0.035);
  const caretX = LINE_X0 + wText + 6;
  const named = typed > 0;

  // dashes: the solid line breaks into the focused field's dashed border
  const dsh = E.inOutCubic(prog(f, M.dash, M.dash + 22));
  const ring = wobble(f, M.unravel, 0.42, 0.075) * 34;

  // ---- Maya on the underline ----
  const sitX0 = 770;
  const push = Math.max(0, caretX + 92 - sitX0);
  // each key press gives a little shove-hop
  const hopK = lastKey !== null && f - lastKey < 10 ? Math.sin(((f - lastKey) / 10) * Math.PI) : 0;
  const sitX = sitX0 + push;
  const jumpT = prog(f, M.contPress - 26, M.contPress);
  const jumping = f >= M.contPress - 26;
  const btnTop: [number, number] = [BTN[0] + 150, BTN[1] + 2];
  let mx = sitX, my = LINE_Y, msq = 1 - hopK * 0.08, mrot = 0;
  if (jumping) {
    const e = E.inOutSine(jumpT);
    mx = lerp(sitX, btnTop[0], e);
    my = lerp(LINE_Y, btnTop[1], e) - Math.sin(Math.PI * jumpT) * 300;
    mrot = -Math.sin(Math.PI * jumpT) * 20;
    msq = jumpT < 0.15 ? 1 - (jumpT / 0.15) * 0.2 : 1 + Math.sin(Math.PI * jumpT) * 0.14;
  }
  const landed = f >= M.contPress;
  const stomp = landed ? 1 - 0.25 * Math.exp(-(f - M.contPress) * 0.18) * Math.cos((f - M.contPress) * 0.4) : 1;
  if (landed) { msq = stomp; my = btnTop[1] + (1 - boing(f, M.contPress)) * 8; mx = btnTop[0]; }
  const markJoy = f >= M.markLand && f < M.markLand + 30 && !jumping ? Math.sin(((f - M.markLand) / 30) * Math.PI) : 0;

  // ---- mark ----
  const markPos: [number, number] = [LINE_X0, 1300];
  const tileK = pop(f, M.markLand - 8);
  const letterR = { i: 0, ch: "R" }, letterC = { i: 9, ch: "C" };
  const fly = (L: { i: number; ch: string }, k: number) => {
    const x0 = LINE_X0 + measure(NAME.slice(0, L.i), "Bricolage Grotesque", NAME_SIZE, 600, -0.035);
    const t = E.inOutCubic(prog(f, M.markLift + k * 4, M.markLand + k * 2));
    if (t <= 0 || t >= 1) return null;
    const tx = markPos[0] + 66 * S * 0.5 + (k ? 14 : -18) * S, ty = markPos[1] + 66 * S * 0.5;
    const x = lerp(x0, tx, t), y = lerp(NAME_TOP + NAME_SIZE * 0.6, ty, t) - Math.sin(Math.PI * t) * 200;
    const size = lerp(NAME_SIZE, 1.45 * 16 * S, t);
    return (
      <div key={L.ch} style={{ position: "absolute", left: x, top: y, transform: `translate(${t < 0.5 ? 0 : -50}%, -55%) rotate(${Math.sin(Math.PI * t) * (k ? 30 : -30)}deg)`,
        font: `${lerp(600, 700, t)} ${size}px ${F.display}`, letterSpacing: "-0.04em", color: C.ink, opacity: 1 }}>{L.ch}</div>
    );
  };

  // ---- button press ----
  const pressed = f >= M.contPress && f < M.contPress + 12;

  const qK = (i: number) => sp(f, M.qIn + i * 5, { k: 200, d: 18 });
  const slugN = Math.round(clamp((f - M.slug) / 14) * "robotics-club".length);
  const availK = pop(f, M.avail);

  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateY(${-EXIT}px)` }}>
      {/* kicker + question */}
      <Place x={LINE_X0} y={500} s={S} o={qK(0)} style={{ transform: `translate(${LINE_X0}px, ${500 + (1 - qK(0)) * 40}px) scale(${S})` }}>
        <p className="kick">Create your organization <span className="chip">no account needed yet</span></p>
      </Place>
      <Place x={LINE_X0} y={580} s={S} w={390}>
        <h1 className="q" style={{ width: 390 }}>
          {["Let’s", "set", "up", "your"].map((w, i) => (
            <span key={i} style={{ display: "inline-block", marginRight: "0.24em", opacity: Math.min(1, qK(i + 1) * 1.5), transform: `translateY(${(1 - qK(i + 1)) * 30}px)` }}>{w}</span>
          ))}
          <span style={{ display: "inline-block", position: "relative", zIndex: 0, marginRight: "0.24em", opacity: Math.min(1, qK(5) * 1.5), transform: `translateY(${(1 - qK(5)) * 30}px)` }}>
            <HiMark f={f} at={M.hiSweep} />chapter
          </span>
          {["—", "what’s", "it", "called?"].map((w, i) => (
            <span key={i} style={{ display: "inline-block", marginRight: "0.24em", opacity: Math.min(1, qK(i + 6) * 1.5), transform: `translateY(${(1 - qK(i + 6)) * 30}px)` }}>{w}</span>
          ))}
        </h1>
      </Place>

      {/* the name */}
      <div className="ui" style={{ position: "absolute", left: LINE_X0, top: NAME_TOP, transformOrigin: "0 0" }}>
        <div className="namein" style={{ fontSize: NAME_SIZE, display: "flex" }}>
          {text.split("").map((ch, i) => {
            const kf = KEYS.name[i].f;
            const k = sp(f, kf, { k: 420, d: 20 });
            const lifted = (i === letterR.i || i === letterC.i) && f >= M.markLift && f < M.markLand + 4;
            return <span key={i} style={{ display: "inline-block", whiteSpace: "pre", transform: `translateY(${(1 - k) * -26}px) scale(${0.7 + 0.3 * k})`, transformOrigin: "50% 100%", opacity: lifted ? 0.18 : 1 }}>{ch}</span>;
          })}
          {!named && <span style={{ color: C.line2 }}>Oozma Kappa</span>}
        </div>
      </div>
      {/* caret */}
      {f >= M.dash + 10 && caretOn(f, lastKey) && f < M.contPress + 10 && (
        <div style={{ position: "absolute", left: named ? caretX : LINE_X0 + 2, top: NAME_TOP + NAME_SIZE * 0.12, width: 6, height: NAME_SIZE * 0.95, background: C.ink, borderRadius: 3 }} />
      )}

      {/* slug line */}
      {f >= M.slug && (
        <Place x={LINE_X0} y={LINE_Y + 14 * S} s={S}>
          <p className="slugline" style={{ display: "flex", alignItems: "center" }}>
            chaptos.com/org/<b>{"robotics-club".slice(0, slugN)}</b>
            <span className="res" style={{ opacity: availK, transform: `scale(${0.6 + 0.4 * availK})` }}><Ic name="check" />available</span>
          </p>
        </Place>
      )}

      {/* mark row */}
      <Place x={markPos[0]} y={markPos[1]} s={S}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", width: 380 }}>
          <span className="mark" style={{ ["--mk" as string]: "var(--rose)", ["--mks" as string]: "var(--butter)", transform: `rotate(-4deg) scale(${f < M.markLand - 8 ? 1 : 0.6 + 0.4 * tileK})`,
            ...(f < M.markLand - 8 ? { background: "var(--paper-3)", borderStyle: "dashed", borderColor: "var(--line-2)", boxShadow: "none", color: "var(--ink-3)" } : {}) }}>
            {f < M.markLand - 8 ? <Ic name="upload" /> : f >= M.markLand ? "RC" : ""}
          </span>
          <p style={{ fontSize: ".86rem", color: "var(--ink-2)", lineHeight: 1.45 }}><b style={{ color: "var(--ink)" }}>Your mark.</b> We draw one from your letters — or upload your crest now.</p>
        </div>
      </Place>
      {fly(letterR, 0)}
      {fly(letterC, 1)}

      {/* continue */}
      <Place x={BTN[0]} y={BTN[1]} s={S} o={named ? 1 : 0.42}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="btn btn--lg" style={{ transform: pressed ? "translate(1px,1px)" : undefined, boxShadow: pressed ? "1px 1px 0 var(--lilac)" : undefined }}>Continue <Ic name="arrow-r" /></span>
          <span className="note">or press <kbd>Enter</kbd></span>
        </div>
      </Place>

      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* the field's underline */}
        <path d={`M${LINE_X0} ${LINE_Y} L${LINE_X1} ${LINE_Y}`} fill="none" stroke={C.ink} strokeWidth={lerp(6.5, 2 * S, dsh)} strokeLinecap={dsh > 0.5 ? "butt" : "round"}
          strokeDasharray={`${lerp(1400, 6 * S, dsh)} ${lerp(0, 5 * S, dsh)}`} transform={`translate(0 ${f < M.dash + 30 ? ring * 0 : 0})`} />
        {/* the chip gets circled */}
        <Stroke d={scribbleCircle(748, 521, 246, 46, f, 31)} p={E.outCubic(prog(f, M.chipCircle, M.chipCircle + 18))} w={5} color={C.peachInk} />
        <HandText f={f} text="no sign-up first" x={590} y={452} size={58} start={M.chipCircle + 12} dur={18} color={C.peachInk} rot={-4} />
        {/* the check gets a pen tick */}
        {[0, 1, 2].map((i) => <Spark key={i} x={[560, 900, 990][i]} y={[1225, 1210, 1260][i]} r={[16, 20, 12][i]} p={prog(f, M.avail + i * 4, M.avail + 28 + i * 4)} color={C.mintInk} />)}
        {[0, 1].map((i) => <Spark key={i} x={markPos[0] + [190, -10][i]} y={markPos[1] + [-10, 150][i]} r={[22, 14][i]} p={prog(f, M.markLand + i * 5, M.markLand + 30 + i * 5)} color={[C.roseInk, C.butterInk][i]} />)}
        <Person f={f} x={mx} y={my - (jumping ? 0 : hopK * 10) - markJoy * 40} s={1.12} rot={mrot} squash={msq}
          hip={jumping && !landed ? [0, -80] : landed ? [0, -92] : [0, -8]}
          legL={landed ? [-22, 0] : jumping ? [-30, -12] : [-8 + hopK * 6, 86]}
          legR={landed ? [22, 0] : jumping ? [30, -20] : [26, 92 - hopK * 10]}
          armL={markJoy > 0 || jumping ? [-46, -64] : [-30, 40]}
          armR={markJoy > 0 || jumping ? [46, -64] : hopK > 0 ? [34, 20] : [30, 40]}
          look={jumping ? [-0.6, 0.6] : named ? [-0.8, 0.1] : [-0.4, 0.3]}
          headTilt={hopK * -8}
          expr={jumping ? "joy" : markJoy > 0 ? "happy" : hopK > 0 ? "o" : "smile"}
          blink={f % 120 > 114 ? 1 : 0} top={C.peach} hair="bun" seed={11} />
      </svg>
    </div>
  );
};

export { glide };
