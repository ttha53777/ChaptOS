// S5 (0:19–0:25). "Here's the workspace I'd build for Robotics Club." — the charter, signed. It flips
// over into the real sign-in ticket (sign in comes last), Terms ticked, Continue with Google. The build
// checklist ticks through provisionOrg's real steps, and Pip and Bo ride a rubber stamp down onto the
// sheet: CHARTERED.
import React from "react";
import { C } from "../lib/theme";
import { M } from "../lib/timeline.js";
import { E, boing, clamp, lerp, noise1, pop, prog, sp, wobble } from "../lib/motion";
import { Person } from "../doodle/Person";
import { Cursor, HandText, Ic, Place, Spark, Stroke } from "../doodle/kit";
import { HiMark } from "../doodle/Super";
import { CH_W, Charter } from "../ui/Charter";
import { CHX, CHY_UP, KIND_AT, PAGES, TERM_AT } from "./S4Talk";

type Pose = { x: number; y: number; s: number };
const P0: Pose = { x: CHX, y: CHY_UP, s: 2.0 };
const P1: Pose = { x: (1080 - CH_W * 1.65) / 2, y: 630, s: 1.65 };
export const P2: Pose = { x: (1080 - CH_W * 1.45) / 2, y: 930, s: 1.45 };
const TK_S = 1.85, TK_X = (1080 - 460 * TK_S) / 2, TK_Y = 470;
const mixPose = (a: Pose, b: Pose, t: number): Pose => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t) });

const LINES = [
  "reserving chaptos.com/org/robotics-club",
  "creating your workspace + config",
  "starting Fall 2026 — active",
  "seeding roles — President (you), Treasurer, Secretary",
  "linking you as founder — full authority",
  "opening your workspace",
];
const LINE_AT = (i: number) => M.build + 8 + i * 8;

export const STAMP_PT: [number, number] = [P2.x + (CH_W - 26 - 92) * P2.s, P2.y + 152 * P2.s];

const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
);

/** The rubber stamp the crew rides: knob, neck, block, rubber. (sx, sy) = bottom centre of the rubber. */
const StampTool: React.FC<{ f: number; sx: number; sy: number; rot: number; sq: number }> = ({ f, sx, sy, rot, sq }) => (
  <g transform={`translate(${sx} ${sy}) rotate(${rot}) scale(${1 / Math.sqrt(sq)} ${sq})`}>
    <rect x={-150} y={-22} width={300} height={22} rx={6} fill={C.roseInk} stroke={C.ink} strokeWidth={5} />
    <rect x={-138} y={-96} width={276} height={76} rx={14} fill={C.rose} stroke={C.ink} strokeWidth={5.5} />
    <path d="M-110 -70 L-60 -70" stroke={C.card} strokeWidth={6} strokeLinecap="round" opacity={0.7} />
    <path d={`M-30 -96 C-34 -140 -26 -170 -22 -190 L22 -190 C26 -170 34 -140 30 -96Z`} fill={C.butter} stroke={C.ink} strokeWidth={5.5} strokeLinejoin="round" />
    <ellipse cx={0} cy={-232} rx={62} ry={52} fill={C.butter} stroke={C.ink} strokeWidth={5.5} />
    <path d="M-30 -254 q12 -14 30 -14" stroke={C.card} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.8} />
    <text x={0} y={-4} textAnchor="middle" style={{ font: "700 13px 'IBM Plex Mono'", fill: C.card, letterSpacing: 3 }} opacity={0.0}>{f}</text>
  </g>
);

export const S5File: React.FC<{ f: number }> = ({ f }) => {
  // ---- charter / ticket choreography ----
  const toReview = sp(f, M.fileIn, { k: 110, d: 20 });
  const flipT = E.inOutCubic(prog(f, M.flip, M.flip + 34));
  const buildOut = E.inOutCubic(prog(f, M.build - 6, M.build + 24));
  const toBuild = sp(f, M.build + 4, { k: 120, d: 19 });
  const pose = f < M.build ? mixPose(P0, P1, toReview) : P2;
  const charterY = f < M.build ? pose.y : lerp(1980, P2.y, toBuild);
  const showFront = flipT < 0.5 && f < M.build;
  const showTicket = flipT >= 0.5 && buildOut < 1;
  const angF = flipT * 180;           // front: 0 -> 180
  const angB = flipT * 180 - 180;     // back: -180 -> 0

  // ---- headline ----
  const hk = (i: number) => sp(f, M.fileIn + 8 + i * 4, { k: 200, d: 18 });
  const hOut = E.inCubic(prog(f, M.flip - 6, M.flip + 14));
  const bk = (i: number) => sp(f, M.build + i * 4, { k: 200, d: 18 });

  // ---- stamp ----
  const [tx, ty] = STAMP_PT;
  let sx = tx + 40, sy = -420, srot = 10, ssq = 1;
  if (f >= M.stampUp) {
    const d = E.outCubic(prog(f, M.stampUp, M.stampUp + 28));
    sy = lerp(-420, ty - 170, d); sx = lerp(tx + 120, tx, d); srot = lerp(14, -4, d) + noise1(4, f * 0.1) * 3;
    const up = E.inOutSine(prog(f, M.stamp - 26, M.stamp - 8));
    sy -= up * 90; ssq = 1 + up * 0.08;
    const slam = E.inQuart(prog(f, M.stamp - 8, M.stamp));
    sy = lerp(sy, ty, slam); srot = lerp(srot, 0, slam); ssq = lerp(ssq, 1.12, slam);
    if (f >= M.stamp) {
      const t = f - M.stamp;
      ssq = 1 - 0.2 * Math.exp(-t * 0.25) * Math.cos(t * 0.5);
      const lift = E.inOutCubic(prog(f, M.stamp + 12, M.stamp + 34));
      sy = lerp(ty, ty - 260, lift); srot = lift * 12;
      const away = E.inCubic(prog(f, M.stamp + 34, M.stamp + 60));
      sx += away * 700; sy -= away * 600; srot += away * 30;
    }
  }
  const impact = f >= M.stamp ? Math.exp(-(f - M.stamp) * 0.18) : 0;
  const shake = impact * 10 * Math.sin((f - M.stamp) * 2.1);
  const riders = f >= M.stampUp && f < M.stamp + 62;
  const knob: [number, number] = [sx + Math.sin((srot * Math.PI) / 180) * 232, sy - 232 * ssq];
  const swing = noise1(7, f * 0.12) * 10 + wobble(f, M.stamp, 0.35, 0.1) * 30;

  // ---- Maya ----
  // rides the charter's top edge, hops as it flips, then watches the build from the filed sheet
  const edgeX = (p: Pose) => p.x + CH_W * p.s - 60;
  let mx = edgeX(pose), my = f < M.build ? pose.y : charterY;
  const hop = prog(f, M.flip - 4, M.flip + 30);
  if (f >= M.flip - 4 && f < M.build) { mx = TK_X + 460 * TK_S - 80; my = lerp(pose.y, TK_Y, E.inOutSine(hop)) - Math.sin(Math.PI * hop) * 220; }
  const onTicket = f >= M.flip + 30 && f < M.build;
  if (f >= M.build) { mx = edgeX(P2) - 10; my = charterY - (1 - toBuild) * 0; }
  const mLand = boing(f, M.flip + 30);
  const cheerM = f >= M.stamp + 2 && f < M.stamp + 60;
  const watching = f >= M.stampUp && f < M.stamp;

  // ---- pointer ----
  const agreePt: [number, number] = [TK_X + 52 * TK_S, TK_Y + 318 * TK_S];
  const gPt: [number, number] = [TK_X + 250 * TK_S, TK_Y + 420 * TK_S];
  const c1 = E.inOutCubic(prog(f, M.agree - 20, M.agree));
  const c2 = E.inOutCubic(prog(f, M.google - 10, M.google));
  const cx = f < M.google - 10 ? lerp(1200, agreePt[0], c1) : lerp(agreePt[0], gPt[0], c2);
  const cy = f < M.google - 10 ? lerp(1500, agreePt[1], c1) : lerp(agreePt[1], gPt[1], c2);
  const agreed = f >= M.agree;
  const gPressed = f >= M.google && f < M.google + 8;

  return (
    <div style={{ position: "absolute", inset: 0, transform: `translate(${shake * 0.6}px, ${shake}px)` }}>
      {/* headline over the review */}
      {f < M.flip + 16 && (
        <Place x={72} y={170} s={2.4} w={390} o={1 - hOut}>
          <p className="kick" style={{ opacity: hk(0) }}>Step 5 · Your charter</p>
          <h1 className="q" style={{ width: 390, marginTop: 12 }}>
            {["Here’s", "the", "workspace", "I’d", "build", "for"].map((w, i) => (
              <span key={i} style={{ display: "inline-block", marginRight: "0.24em", opacity: Math.min(1, hk(i + 1) * 1.5), transform: `translateY(${(1 - hk(i + 1)) * 26 - hOut * 30}px)` }}>{w}</span>
            ))}
            <span style={{ display: "inline-block", position: "relative", zIndex: 0, opacity: Math.min(1, hk(7) * 1.5), transform: `translateY(${(1 - hk(7)) * 26 - hOut * 30}px)` }}><HiMark f={f} at={M.fileIn + 40} />Robotics Club.</span>
          </h1>
        </Place>
      )}

      {/* build headline + lines */}
      {f >= M.build - 2 && (
        <>
          <Place x={72} y={170} s={2.4} w={390}>
            <p className="kick" style={{ opacity: bk(0) }}>Filing the charter</p>
            <h1 className="q" style={{ marginTop: 12, opacity: Math.min(1, bk(1) * 1.5), transform: `translateY(${(1 - bk(1)) * 24}px)` }}>
              {f >= M.stamp ? <>Robotics Club is <span style={{ position: "relative", zIndex: 0 }}><HiMark f={f} at={M.stamp + 4} color={C.mint} />chartered.</span></> : <>Building <span style={{ position: "relative", zIndex: 0 }}><HiMark f={f} at={M.build + 10} />Robotics Club</span>…</>}
            </h1>
          </Place>
          <Place x={72} y={460} s={2.05}>
            <div style={{ display: "grid", gap: 11 }}>
              {LINES.map((t, i) => {
                const at = LINE_AT(i);
                if (f < at) return null;
                const k = pop(f, at);
                const done = f >= at + 6;
                return (
                  <div key={i} className={`ln2${done ? " done" : ""}`} style={{ opacity: Math.min(1, k * 2), transform: `translateX(${(1 - k) * -16}px)` }}>
                    <span className="tk" style={{ transform: done ? `scale(${0.7 + 0.3 * pop(f, at + 6)})` : undefined }}><Ic name="check" /></span>
                    <span>{t}</span>
                  </div>
                );
              })}
            </div>
          </Place>
        </>
      )}

      {/* the charter (front) */}
      {(showFront || f >= M.build) && (
        <Place x={pose.x} y={charterY} s={pose.s}>
          <div style={{ transform: `scaleX(${f < M.build ? Math.max(0.001, Math.cos((angF * Math.PI) / 180)) : 1}) skewY(${f < M.build ? Math.sin((angF * Math.PI) / 180) * -6 : 0}deg)`, transformOrigin: `${CH_W / 2}px 0` }}>
            <Charter f={f} pages={PAGES} kindAt={KIND_AT} termAt={TERM_AT} sigP={E.inOutSine(prog(f, M.sign, M.sign + 34))} filed={f >= M.stamp} stampAt={M.stamp} />
          </div>
        </Place>
      )}
      {/* the ticket (back) */}
      {showTicket && (
        <Place x={TK_X} y={TK_Y - buildOut * 1500} s={TK_S}>
          <div style={{ transform: `scaleX(${Math.max(0.001, Math.cos((angB * Math.PI) / 180))}) skewY(${Math.sin((angB * Math.PI) / 180) * -6}deg)`, transformOrigin: "230px 0" }}>
            <div className="ticket">
              <div className="tk-top">
                <span className="mark" style={{ ["--mk" as string]: "var(--rose)", ["--mks" as string]: "var(--butter)", transform: "rotate(-4deg)" }}>RC</span>
                <p className="ch-k">Charter · ready to file</p>
                <h2>Sign in to create Robotics Club</h2>
                <p>Your charter is saved — this just makes it yours.</p>
              </div>
              <div className="perf"><i style={{ left: -31, clipPath: "inset(0 0 0 50%)" }} /><i style={{ right: -31, clipPath: "inset(0 50% 0 0)" }} /></div>
              <div className="tk-b">
                <label className={`agree${agreed ? " on" : ""}`}>
                  <span className="agree-box" style={{ transform: agreed && f < M.agree + 8 ? "scale(.85)" : undefined }}>{agreed ? <Ic name="check" /> : null}</span>
                  <span>I agree to the <u>Terms of Service</u> on behalf of <b>Robotics Club</b>, and I’m authorized to. I’ve read how ChaptOS handles data on the <u>Trust &amp; privacy</u> page.</span>
                </label>
                <div className="gbtn" style={{ opacity: agreed ? 1 : 0.42, boxShadow: agreed ? (gPressed ? "1px 1px 0 var(--sky)" : undefined) : "none", transform: gPressed ? "translate(1px,1px)" : undefined }}>
                  <GoogleLogo />Continue with Google
                </div>
                <p className="fine">One account · one club to start · switch orgs any time</p>
                <div className="price">
                  <div><b>Free</b>while there are 4 or fewer of you</div>
                  <div><b>$25/mo</b>from 5 to 50 · no card today</div>
                </div>
              </div>
            </div>
          </div>
        </Place>
      )}

      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* signature pen nib */}
        {f >= M.sign && f < M.sign + 38 && (() => {
          const p = E.inOutSine(prog(f, M.sign, M.sign + 34));
          const nx = P1.x + (58 + 4 + p * 120) * P1.s, ny = P1.y + 0 * P1.s;
          void ny;
          return null;
        })()}
        {/* "sign in at the very end" */}
        {showTicket && buildOut < 0.2 && (
          <>
            <HandText f={f} text="sign-in comes last" x={150} y={TK_Y - 40} size={62} start={M.flip + 30} dur={20} color={C.lilacInk} rot={-3} />
            <Stroke d={`M${560} ${TK_Y - 32} C 690 ${TK_Y - 20} 760 ${TK_Y + 380} ${gPt[0] + 260} ${gPt[1] - 20}`} p={E.outCubic(prog(f, M.flip + 44, M.flip + 64))} w={4.5} color={C.lilacInk} />
          </>
        )}
        {/* the crew on the stamp */}
        {riders && (
          <>
            <Person f={f} x={knob[0] - 70 + swing} y={knob[1] + 200} s={0.62} rot={swing * 0.6} armL={[40, -150]} armR={[70, -140]} legL={[-26, -8 + Math.sin(f * 0.3) * 8]} legR={[18, -4 - Math.sin(f * 0.3) * 8]}
              expr={f >= M.stamp ? "joy" : f >= M.stamp - 26 ? "wow" : "happy"} look={[0.4, 0.8]} top={C.sky} hair="tuft" seed={41} />
            <Person f={f} x={knob[0] + 72 + swing} y={knob[1] + 196} s={0.66} face={-1} rot={-swing * 0.6} armL={[40, -150]} armR={[70, -140]} legL={[-22, -6 - Math.sin(f * 0.3) * 8]} legR={[20, -2 + Math.sin(f * 0.3) * 8]}
              expr={f >= M.stamp ? "joy" : f >= M.stamp - 26 ? "wow" : "happy"} look={[0.4, 0.8]} top={C.lilac} hair="beanie" hat={C.mint} seed={51} />
          </>
        )}
        {f >= M.stampUp && f < M.stamp + 62 && <StampTool f={f} sx={sx} sy={sy} rot={srot} sq={ssq} />}
        {/* impact: ink ticks around the stamp */}
        {f >= M.stamp && f < M.stamp + 22 && Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2 + 0.3;
          const t = (f - M.stamp) / 22;
          const r0 = 180 + E.outCubic(t) * 90, r1 = r0 + 40 * (1 - t);
          return <line key={i} x1={tx + Math.cos(a) * r0 * 1.2} y1={ty - 40 + Math.sin(a) * r0 * 0.6} x2={tx + Math.cos(a) * r1 * 1.2} y2={ty - 40 + Math.sin(a) * r1 * 0.6} stroke={C.ink} strokeWidth={7} strokeLinecap="round" opacity={1 - t} />;
        })}
        {[0, 1, 2, 3].map((i) => <Spark key={i} x={tx + [-260, 220, -180, 280][i]} y={ty + [-150, -190, 120, 90][i]} r={[26, 20, 16, 22][i]} p={prog(f, M.stamp + 6 + i * 3, M.stamp + 40 + i * 3)} color={[C.roseInk, C.butterInk, C.lilacInk, C.mintInk][i]} />)}
        {/* Maya */}
        <Person f={f} x={mx} y={my} s={1.12}
          squash={onTicket ? 1 - 0.22 * (1 - mLand) : f >= M.stamp && f < M.stamp + 20 ? 1 - impact * 0.25 : 1}
          hip={f >= M.flip - 4 && !onTicket && f < M.build ? [0, -70] : cheerM ? [0, -92] : [0, -8]}
          lift={cheerM ? Math.abs(Math.sin(((f - M.stamp) / 30) * Math.PI)) * 60 : 0}
          legL={f >= M.flip - 4 && !onTicket && f < M.build ? [-30, -8] : cheerM ? [-24, 0] : [-8, 86]}
          legR={f >= M.flip - 4 && !onTicket && f < M.build ? [30, -16] : cheerM ? [24, 0] : [26, 92]}
          armL={cheerM || (f >= M.flip - 4 && !onTicket && f < M.build) ? [-46, -66] : [-30, 40]}
          armR={cheerM || (f >= M.flip - 4 && !onTicket && f < M.build) ? [46, -66] : watching ? [10, -40] : [30, 40]}
          look={watching ? [-0.6, -0.9] : f >= M.agree - 20 && f < M.google + 10 ? [-0.9, 0.7] : [-0.7, 0.2]}
          expr={cheerM ? "joy" : watching ? "o" : f >= M.flip - 4 && f < M.flip + 30 ? "wow" : "smile"}
          blink={f % 140 > 134 ? 1 : 0} top={C.peach} hair="bun" seed={11} />
        {f >= M.agree - 22 && f < M.google + 24 && <Cursor f={f} x={cx} y={cy} press={f >= M.google - 2 ? M.google : M.agree} s={1.1} o={1 - prog(f, M.google + 8, M.google + 22)} />}
      </svg>
    </div>
  );
};

export { clamp };
