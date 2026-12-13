// S6 (0:24–0:29). The org's mark lifts off the stamped charter and lands in the seal of the real
// day-one welcome card: "Robotics Club is open." Built from your answers — Fall 2026, 9 pages,
// You're President. The crew peeks over the card's edge, climbs up, celebrates. "Show me around"
// opens onto the app's sidebar, every page they answered for in place.
import React from "react";
import { C } from "../lib/theme";
import { M } from "../lib/timeline.js";
import { E, boing, clamp, glide, lerp, noise1, pop, prog, sp, wobble } from "../lib/motion";
import { Person } from "../doodle/Person";
import { Cursor, Ic, Place, Spark } from "../doodle/kit";
import { HiMark } from "../doodle/Super";
import { CH_W, Charter } from "../ui/Charter";
import { KIND_AT, PAGES, TERM_AT } from "./S4Talk";
import { P2 } from "./S5File";

const CS = 1.85, CW = 510, CX = (1080 - CW * CS) / 2, CY = 470;
const SEAL: [number, number] = [CX + 255 * CS, CY + 73 * CS];
const FROM: [number, number] = [P2.x + 81 * P2.s, P2.y + 66 * P2.s];
export const SB = { x: 120, y: 470, s: 2.45 };

const SIDEBAR: ([string] | [string, string, boolean?])[] = [
  ["OVERVIEW"], ["Dashboard", "home", true], ["Timeline", "timeline"],
  ["MEMBERS"], ["Members", "people"], ["Tasks", "box"], ["Meetings", "gavel"],
  ["OPERATIONS"], ["Docs", "folder"], ["Programming", "board"], ["Fundraisers", "jar"], ["Treasury", "wallet"],
];

export const Sidebar: React.FC<{ f: number; at: number }> = ({ f, at }) => (
  <div className="sb">
    <div className="sb-org" style={{ opacity: Math.min(1, pop(f, at) * 2) }}>
      <span className="mark" style={{ ["--mk" as string]: "var(--rose)", ["--mks" as string]: "var(--butter)", transform: "rotate(-4deg)", fontSize: ".85rem" }}>RC</span>
      <div><b>Robotics Club</b><small>Fall 2026</small></div>
    </div>
    {SIDEBAR.map((row, i) => {
      const k = pop(f, at + 6 + i * 2.2);
      const st: React.CSSProperties = { opacity: Math.min(1, k * 2), transform: `translateX(${(1 - k) * -30}px)` };
      if (row.length === 1) return <div key={i} className="sb-h" style={st}>{row[0]}</div>;
      return <div key={i} className={`sb-i${row[2] ? " on" : ""}`} style={st}><Ic name={row[1]!} />{row[0]}</div>;
    })}
  </div>
);

export const S6Open: React.FC<{ f: number }> = ({ f }) => {
  // charter + build lines leave
  const drop = E.inCubic(prog(f, M.openIn, M.openIn + 30));
  // mark flight
  const mt = E.inOutCubic(prog(f, M.markFly, M.markFly + 40));
  const landed = f >= M.markFly + 40;
  const mpos: [number, number] = [lerp(FROM[0], SEAL[0], mt), lerp(FROM[1], SEAL[1], mt) - Math.sin(Math.PI * mt) * 380];
  const msize = lerp(46 * P2.s, 66 * CS, mt);
  const mrot = lerp(-4, -4, mt) + Math.sin(Math.PI * mt) * 360;
  // card
  const ck = glide(f, M.cardIn);
  const leave = E.inOutCubic(prog(f, M.showMe + 10, M.showMe + 36));
  const cardY = lerp(-1100, CY, ck) - leave * 1500;
  const cardRot = (1 - ck) * 8 + wobble(f, M.cardIn + 30, 0.3, 0.08) * 1.5;
  const sealK = landed ? 1 - 0.18 * Math.exp(-(f - M.markFly - 40) * 0.2) * Math.cos((f - M.markFly - 40) * 0.6) : 0;

  // crew peeks over the top edge, climbs, cheers on the beat
  const top = cardY;
  const peekK = sp(f, M.peek, { k: 140, d: 16 });
  const climb = prog(f, M.jump - 22, M.jump - 4);
  const up = f >= M.jump - 4;
  const jumpK = f >= M.jump ? Math.abs(Math.sin(((f - M.jump) / 24) * Math.PI)) * (f < M.jump + 48 ? 1 : 0) : 0;
  const peekY = (x: number) => top + lerp(170, 26, peekK) + (up ? 0 : 0) - E.inOutSine(climb) * 26;
  const pressAt = M.showMe;
  const btnPt: [number, number] = [CX + 255 * CS, CY + 372 * CS];
  const cin = E.inOutCubic(prog(f, M.showMe - 26, M.showMe));
  const cur: [number, number] = [lerp(1180, btnPt[0] + 20, cin), lerp(1700, btnPt[1], cin)];

  // sidebar after "Show me around"
  const sbK = sp(f, M.sidebar, { k: 150, d: 20 });
  const sbOut = E.inOutCubic(prog(f, M.inviteIn - 8, M.inviteIn + 22));

  const Crew = ({ front }: { front: boolean }) => {
    // behind the card while peeking, in front once they've climbed up
    if (front !== up) return null;
    const lift = up ? -jumpK * 70 : 0;
    const yMaya = up ? top : peekY(780);
    const yBo = up ? top : peekY(300) + 14;
    return (
      <>
        <Person f={f} x={780} y={yMaya + (up ? 0 : 120) + lift} s={1.12} hip={up ? [0, -92] : [0, -92]}
          armL={up ? (jumpK > 0 || f >= M.jump ? [-46, -66] : [-20, 30]) : [-16, -40]} armR={up ? (f >= M.jump ? [46, -66] : [20, 30]) : [16, -40]}
          squash={up && f < M.jump ? 1 - 0.2 * (1 - boing(f, M.jump - 4)) : 1 + jumpK * 0.08}
          look={up ? [-0.3, 0.2] : [-0.5, 0.6]} expr={up ? (f >= M.jump ? "joy" : "happy") : "o"} blink={f % 110 > 104 ? 1 : 0} top={C.peach} hair="bun" seed={11} />
        <Person f={f} x={300} y={yBo + (up ? 0 : 120) + (up ? -Math.abs(Math.sin(((f - M.jump - 6) / 24) * Math.PI)) * 60 * (f >= M.jump + 6 && f < M.jump + 54 ? 1 : 0) : 0)} s={0.7}
          armL={up ? [-42, -66] : [-16, -40]} armR={up ? [42, -66] : [16, -40]} look={up ? [0.4, 0.2] : [0.5, 0.6]} expr={up ? "joy" : "o"} top={C.lilac} hair="beanie" hat={C.mint} seed={51} />
      </>
    );
  };

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {/* the filed charter falls away */}
      {f < M.openIn + 32 && (
        <Place x={P2.x} y={P2.y + drop * 1200} s={P2.s} rot={drop * 8}>
          <Charter f={f} pages={PAGES} kindAt={KIND_AT} termAt={TERM_AT} sigP={1} filed stampAt={M.stamp} markHidden={f >= M.markFly} />
        </Place>
      )}
      {f < M.openIn + 32 && (
        <Place x={72} y={170 - drop * 600} s={2.4} w={390} o={1 - drop}>
          <p className="kick">Filing the charter</p>
          <h1 className="q" style={{ marginTop: 12 }}>Robotics Club is <span style={{ position: "relative", zIndex: 0 }}><HiMark f={f} at={0} color={C.mint} />chartered.</span></h1>
        </Place>
      )}

      {/* sidebar (the app, day one) */}
      {f >= M.sidebar && (
        <>
          <Place x={72} y={200 - sbOut * 400} s={2.4} o={Math.min(1, sbK * 1.5) * (1 - sbOut)}>
            <p className="kick">Thu · Dec 10 · Week of Dec 7–13</p>
            <h1 className="q" style={{ marginTop: 10, fontSize: "2.3rem" }}>Good morning, <span style={{ position: "relative", zIndex: 0 }}><HiMark f={f} at={M.sidebar + 16} />Maya</span>.</h1>
          </Place>
          <Place x={SB.x - sbOut * 900} y={SB.y + (1 - sbK) * 120} s={SB.s} o={Math.min(1, sbK * 1.5)}>
            <Sidebar f={f} at={M.sidebar} />
          </Place>
        </>
      )}

      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}><Crew front={false} /></svg>

      {/* the welcome card */}
      {f >= M.cardIn - 2 && leave < 1 && (
        <Place x={CX} y={cardY} s={CS} rot={cardRot} origin="255px 0">
          <div className="wt-card wt-welcome">
            <span className="wt-tape" />
            <div className="wt-seal">
              <span className="mark" style={{ width: 66, height: 66, borderRadius: 20, fontSize: "1.35rem", ["--mk" as string]: "var(--rose)", ["--mks" as string]: "var(--peach)", boxShadow: "4px 4px 0 var(--peach)",
                transform: `rotate(-4deg) scale(${sealK})`, visibility: landed ? "visible" : "hidden" }}>RC</span>
            </div>
            <div className="wt-k">DAY ONE</div>
            <h2>Robotics Club is open.</h2>
            <p className="wt-p">Built from your answers. Here’s a quick look around.</p>
            <div className="wt-built">
              <div className="h">BUILT FROM YOUR ANSWERS</div>
              <div className="wt-tags">
                {[
                  { t: "t-butter", i: "cal", l: <>Fall 2026 <small>through Dec 18</small></> },
                  { t: "t-sky", i: "home", l: <>9 pages</> },
                  { t: "t-lilac", i: "key", l: <>You’re President</> },
                ].map((g, i) => {
                  const k = pop(f, M.tags[i]);
                  return <span key={i} className={`wt-tag ${g.t}`} style={{ opacity: Math.min(1, k * 2), transform: `scale(${0.6 + 0.4 * k})` }}><span className="tile"><Ic name={g.i} /></span>{g.l}</span>;
                })}
              </div>
            </div>
            <div className="wt-go">
              <span className="wt-btn solid lg" style={{ transform: f >= pressAt && f < pressAt + 8 ? "translate(1px,1px)" : undefined }}>Show me around <Ic name="arrow-r" /></span>
              <span className="wt-lnk">I’ll look around myself</span>
            </div>
          </div>
        </Place>
      )}

      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <Crew front={true} />
        {f < M.openIn + 32 && (
          <Person f={f} x={P2.x + CH_W * P2.s - 70} y={P2.y + drop * 1200} s={1.12} rot={drop * 30} hip={[0, -8]} legL={[-8, 86]} legR={[26, 92]}
            armL={drop > 0 ? [-46, -66] : [-30, 40]} armR={drop > 0 ? [46, -66] : [30, 40]} expr={drop > 0 ? "wow" : "joy"} look={[-0.4, -0.6]} top={C.peach} hair="bun" seed={11} />
        )}
        {/* Pip swings from the tape */}
        {f >= M.cardIn + 18 && leave < 0.6 && (() => {
          const sw = Math.sin((f - M.cardIn) * 0.12) * 18 * Math.exp(-(f - M.cardIn - 18) * 0.004);
          const tx = 540 + Math.sin((cardRot * Math.PI) / 180) * 0, ty = cardY - 8;
          const k = pop(f, M.cardIn + 18);
          return (
            <g transform={`rotate(${sw} ${tx} ${ty})`}>
              <Person f={f} x={tx} y={ty + 300 * 0.62 * k + 18} s={0.62} armL={[30, -150]} armR={[-6, -152]} legL={[-24, -6]} legR={[20, -14]} kneeOut={-1}
                expr={f >= M.jump ? "joy" : "happy"} look={[0, 0.6]} top={C.sky} hair="tuft" seed={41} />
            </g>
          );
        })()}
        {/* the flying mark */}
        {f >= M.markFly && !landed && (
          <foreignObject x={mpos[0] - msize / 2 - 10} y={mpos[1] - msize / 2 - 10} width={msize + 20} height={msize + 20} style={{ overflow: "visible" }}>
            <div className="ui" style={{ width: msize + 20, height: msize + 20, display: "grid", placeItems: "center" }}>
              <span className="mark" style={{ width: msize, height: msize, borderRadius: msize * 0.3, fontSize: msize * 0.33, ["--mk" as string]: "var(--rose)", ["--mks" as string]: "var(--butter)", transform: `rotate(${mrot}deg)` }}>RC</span>
            </div>
          </foreignObject>
        )}
        {[0, 1, 2, 3].map((i) => <Spark key={i} x={SEAL[0] + [-110, 120, -80, 96][i]} y={SEAL[1] + [-50, -70, 60, 50][i]} r={[22, 26, 14, 16][i]} p={prog(f, M.markFly + 40 + i * 3, M.markFly + 72 + i * 3)} color={[C.butterInk, C.peachInk, C.lilacInk, C.roseInk][i]} />)}
        {[0, 1, 2, 3, 4].map((i) => <Spark key={`j${i}`} x={[180, 880, 120, 960, 540][i]} y={top + [-120, -150, 300, 360, -220][i]} r={[24, 30, 16, 20, 18][i]} p={prog(f, M.jump + i * 4, M.jump + 36 + i * 4)} color={[C.mintInk, C.butterInk, C.roseInk, C.skyInk, C.lilacInk][i]} />)}
        {f >= M.showMe - 28 && f < M.showMe + 20 && <Cursor f={f} x={cur[0]} y={cur[1]} press={pressAt} s={1.1} o={1 - prog(f, M.showMe + 6, M.showMe + 18)} />}
      </svg>
    </div>
  );
};

export { CH_W, clamp, noise1 };
