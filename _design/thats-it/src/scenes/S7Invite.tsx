// S7 (0:28–0:33). Tour stop 4 of 5, "Invite your people — Share one link. You approve who joins."
// Create invite link -> Copied. Maya catches the link, folds it into a paper plane and throws it
// into the same group chat that was chaos in the hook — now it's just one message. Three people
// pop out of the chat and stand on its edge; the real join band asks; each is approved and the
// row leaves the band, exactly as JoinRequestsPanel does.
import React from "react";
import { C, F } from "../lib/theme";
import { M } from "../lib/timeline.js";
import { E, boing, cbez, lerp, noise1, pop, prog, sp, wobble } from "../lib/motion";
import { Person } from "../doodle/Person";
import { Cursor, HandText, Ic, Place, Spark } from "../doodle/kit";

type P = [number, number];
const NS = 2.4, NX = (1080 - 350 * NS) / 2, NY = 420;
const BS = 2.1, BW = 460, BX = (1080 - BW * BS) / 2, BY = 380;
export const CHAT = { x: 130, y: 1270, w: 820, h: 470 };
export const LINK = "chaptos.com/join/k7m2qx";
const PEOPLE = [
  { n: "Ava Reyes", i: "A", tone: C.rose, x: 330, top: C.rose, hair: "pony" as const, seed: 61 },
  { n: "Jordan Tran", i: "J", tone: C.mint, x: 480, top: C.mint, hair: "curly" as const, seed: 71 },
  { n: "Sam Patel", i: "S", tone: C.butter, x: 630, top: C.butter, hair: "short" as const, seed: 81 },
];
/** Where everyone stands at M.endIn — S8 picks them up from here. */
export const LINEUP = { y: CHAT.y, bo: 190, maya: 790, pip: 920, people: PEOPLE };

const COPY_BTN: P = [NX + 150 * NS, NY + 330 * NS];
const HAND: P = [900, NY - 150];
const LAND: P = [CHAT.x + CHAT.w - 230, CHAT.y + 300];
const plane = (t: number): P => cbez([HAND[0], HAND[1]], [1180, 560], [-160, 1000], LAND, t) as P;

const Plane: React.FC<{ x: number; y: number; a: number; s?: number }> = ({ x, y, a, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
    <path d="M58 0 L-46 -34 L-22 0 Z" fill={C.card} stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
    <path d="M58 0 L-22 0 L-40 30 Z" fill={C.butter} stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
    <path d="M58 0 L-22 0" stroke={C.ink} strokeWidth={4} />
  </g>
);

export const S7Invite: React.FC<{ f: number }> = ({ f }) => {
  // tour note
  const nk = sp(f, M.inviteIn, { k: 140, d: 18 });
  const nOut = E.inOutCubic(prog(f, M.band - 22, M.band + 4));
  const making = f >= M.copy && f < M.copy + 9;
  const copied = f >= M.copy + 9;
  // the link chip flies up to Maya, gets folded, thrown
  const chipT = E.outCubic(prog(f, M.copy + 9, M.throwIt - 6));
  const fold = prog(f, M.throwIt - 6, M.throwIt);
  const fly = prog(f, M.throwIt, M.planeLand);
  const flyE = E.inOutSine(fly);
  const pp = plane(flyE), pp2 = plane(Math.min(1, flyE + 0.01));
  const pa = (Math.atan2(pp2[1] - pp[1], pp2[0] - pp[0]) * 180) / Math.PI;
  const posted = f >= M.planeLand;

  // chat card
  const ck = sp(f, M.inviteIn + 10, { k: 120, d: 18 });
  const chatY = CHAT.y + (1 - ck) * 900;
  const thud = posted ? wobble(f, M.planeLand, 0.5, 0.12) : 0;

  // band
  const bk = sp(f, M.band, { k: 150, d: 18 });
  const gone = (i: number) => E.inOutCubic(prog(f, M.approve[i] + 4, M.approve[i] + 18));
  const left = Math.max(1, 3 - [0, 1, 2].filter((i) => f >= M.approve[i] + 10).length);
  const bOut = E.inCubic(prog(f, M.approve[2] + 14, M.approve[2] + 34));
  const btn: P = [BX + (BW - 16 - 150) * BS, BY + (70 + 27) * BS];
  const cIn = E.inOutCubic(prog(f, M.approve[0] - 22, M.approve[0] - 2));

  // Maya: on the note's top edge, catches the chip, throws, then hops down to the chat edge
  const down = prog(f, M.band - 30, M.band - 4);
  const mx = f < M.band - 30 ? 820 : lerp(820, LINEUP.maya, down);
  const my = f < M.band - 30 ? NY + (1 - nk) * 900 : lerp(NY, CHAT.y, E.inQuad(down)) - Math.sin(Math.PI * down) * 180;
  const catching = f >= M.copy + 9 && f < M.throwIt + 8;
  const throwK = prog(f, M.throwIt - 4, M.throwIt + 6);

  // pointer: Create invite link, then three approvals at the top row
  let cur: P = [lerp(1150, COPY_BTN[0] + 10, E.inOutCubic(prog(f, M.copy - 24, M.copy - 2))), lerp(1500, COPY_BTN[1] + 8, E.inOutCubic(prog(f, M.copy - 24, M.copy - 2)))];
  let press: number = M.copy;
  let cO = f >= M.copy - 26 && f < M.copy + 22 ? 1 - prog(f, M.copy + 10, M.copy + 22) : 0;
  if (f >= M.approve[0] - 24) {
    cur = [lerp(1150, btn[0], cIn), lerp(1300, btn[1], cIn)];
    press = f >= M.approve[2] - 4 ? M.approve[2] : f >= M.approve[1] - 4 ? M.approve[1] : M.approve[0];
    cO = 1 - prog(f, M.approve[2] + 10, M.approve[2] + 24);
  }

  const cheerAt = (i: number) => M.approve[i] + 6;

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {/* 4 of 5 · Invite your people */}
      {nOut < 1 && (
        <Place x={NX} y={NY + (1 - nk) * 900 - nOut * 1300} s={NS} rot={(1 - nk) * -6}>
          <div className="wt-card wt-note">
            <span className="wt-tape" />
            <div className="wt-top">
              <span className="wt-count">4 OF 5</span>
              <span className="wt-bars">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i === 3 ? "on" : ""} />)}</span>
              <span className="wt-skip">Skip</span>
            </div>
            <h3>Invite your people</h3>
            <p>Share one link. You approve who joins.</p>
            <div className="wt-ill" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, paddingBottom: 18 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, background: C.card, border: `1.5px solid ${C.ink}`, font: `600 .74rem ${F.ui}`, boxShadow: `2px 2px 0 ${C.mint}` }}>
                <Ic name="link" style={{ width: 13, height: 13 }} />Invite link
              </span>
              <span style={{ width: 44, borderTop: `2px dashed ${C.line2}`, position: "relative" }}>
                <Ic name="envelope" style={{ width: 18, height: 18, position: "absolute", left: 12, top: -10, color: C.ink3, background: C.paper2 }} />
              </span>
              <span style={{ display: "flex" }}>
                <span style={{ width: 32, height: 32, borderRadius: "50%", display: "grid", placeItems: "center", background: C.lilac, border: `1.5px solid ${C.ink}`, font: `700 .78rem ${F.ui}` }}>M</span>
                <span style={{ width: 32, height: 32, marginLeft: -6, borderRadius: "50%", display: "grid", placeItems: "center", background: C.peach, border: `1.5px solid ${C.ink}`, font: `700 .9rem ${F.ui}`, position: "relative" }}>+
                  <span style={{ position: "absolute", right: -5, bottom: -4, width: 15, height: 15, borderRadius: "50%", background: C.mint, border: `1.5px solid ${C.ink}`, display: "grid", placeItems: "center" }}><Ic name="check" style={{ width: 9, height: 9 }} /></span>
                </span>
              </span>
              <span style={{ position: "absolute", bottom: 7, left: 0, right: 0, textAlign: "center", font: `600 .55rem ${F.mono}`, letterSpacing: ".12em", color: C.ink3 }}>LINK · REQUEST · YOU APPROVE</span>
            </div>
            <div className="wt-foot">
              <span className="wt-lnk">Back</span>
              <span className="wt-btn sm" style={{ marginLeft: "auto", transform: f >= M.copy && f < M.copy + 7 ? "translate(1px,1px)" : undefined, background: copied ? C.mintS : undefined, borderColor: copied ? C.mintInk : undefined }}>
                <Ic name={copied ? "check" : "link"} />{copied ? "Copied" : making ? "Making a link…" : "Create invite link"}
              </span>
              <span className="wt-btn solid sm">Next <Ic name="arrow-r" /></span>
            </div>
          </div>
        </Place>
      )}

      {/* join band */}
      {f >= M.band - 2 && bOut < 1 && (
        <Place x={BX} y={BY + (1 - bk) * -900 - bOut * 1200} s={BS} rot={(1 - bk) * 4}>
          <div className="jr-band" style={{ width: BW }}>
            <div className="jr-head">
              <span className="jr-ic"><Ic name="people" /></span>
              <span className="jr-title">{left === 1 ? "1 person wants in" : `${left} people want in`}</span>
              <span className="jr-sub">They opened an invite link. Nothing is created until you approve.</span>
            </div>
            {PEOPLE.map((p, i) => {
              const g = gone(i);
              if (g >= 1) return null;
              const rk = pop(f, M.band + 8 + i * 5);
              return (
                <div key={i} className="jr-row" style={{ height: 55 * (1 - g), paddingTop: 10 * (1 - g), paddingBottom: 10 * (1 - g), overflow: "hidden", opacity: Math.min(1, rk * 2) * (1 - g), transform: `translateX(${g * 120 + (1 - rk) * 30}px)`, borderTopColor: g > 0.5 ? "transparent" : undefined }}>
                  <span className="jr-av" style={{ background: p.tone }}>{p.i}</span>
                  <span><span className="jr-name">{p.n}</span><span className="jr-via"><Ic name="link" />via an invite link</span></span>
                  <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span className="jr-go" style={{ transform: f >= M.approve[i] && f < M.approve[i] + 7 ? "translate(1px,1px)" : undefined, boxShadow: f >= M.approve[i] && f < M.approve[i] + 7 ? "none" : undefined }}><Ic name="check" />Review &amp; approve</span>
                    <span style={{ font: `600 .74rem ${F.ui}`, color: C.ink3 }}>Decline</span>
                  </span>
                </div>
              );
            })}
          </div>
        </Place>
      )}

      {/* the group chat — calm now */}
      {f >= M.inviteIn + 6 && f < M.endIn + 40 && (
        <div style={{ position: "absolute", left: CHAT.x, top: chatY, width: CHAT.w, height: CHAT.h, background: C.card, border: `4px solid ${C.ink}`, borderRadius: 34, boxShadow: `9px 9px 0 ${C.lilac}`, padding: 26,
          transform: `rotate(${-1.5 + thud * 1.5}deg) scale(${1 + thud * 0.01})`, transformOrigin: "50% 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, paddingBottom: 18, borderBottom: `3px solid ${C.line}` }}>
            <div style={{ width: 52, height: 52, borderRadius: 16, background: C.lilac, border: `3px solid ${C.ink}` }} />
            <div style={{ font: `700 30px ${F.ui}`, letterSpacing: "-0.02em" }}>robotics club 🛠</div>
          </div>
          <div style={{ marginTop: 20, width: "52%", padding: "12px 20px", borderRadius: 22, background: C.paper3, font: `500 27px ${F.ui}`, color: C.ink2 }}>who’s in this term?</div>
          {posted && (() => {
            const k = pop(f, M.planeLand);
            return (
              <div style={{ marginTop: 18, marginLeft: "auto", width: "fit-content", padding: "14px 22px", borderRadius: 22, background: C.butter, border: `3px solid ${C.ink}`, boxShadow: `4px 4px 0 ${C.ink}`,
                font: `600 28px ${F.mono}`, color: C.ink, display: "flex", alignItems: "center", gap: 12, transform: `scale(${0.4 + 0.6 * k})`, transformOrigin: "100% 50%", opacity: Math.min(1, k * 2) }}>
                <Ic name="link" style={{ width: 30, height: 30 }} />{LINK}
              </div>
            );
          })()}
          {posted && <div style={{ marginTop: 8, textAlign: "right", font: `500 21px ${F.mono}`, color: C.ink3, opacity: prog(f, M.planeLand + 8, M.planeLand + 18) }}>Maya · just now</div>}
        </div>
      )}

      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* the link chip: out of the button, up to Maya's hand */}
        {copied && f < M.throwIt && (() => {
          const x = lerp(COPY_BTN[0], HAND[0], chipT), y = lerp(COPY_BTN[1] - 40, HAND[1], chipT) - Math.sin(Math.PI * chipT) * 260;
          const sx = 1 - fold * 0.85, w = 420;
          return (
            <g transform={`translate(${x} ${y}) rotate(${(1 - chipT) * -14 + fold * 30}) scale(${sx} ${1 - fold * 0.4})`}>
              <rect x={-w / 2} y={-34} width={w} height={68} rx={34} fill={C.card} stroke={C.ink} strokeWidth={4.5} />
              <text x={0} y={10} textAnchor="middle" style={{ font: `600 26px ${F.mono}`, fill: C.ink }}>{LINK}</text>
            </g>
          );
        })()}
        {f >= M.throwIt - 1 && f < M.planeLand && (
          <>
            {Array.from({ length: 10 }, (_, i) => {
              const t = Math.max(0, flyE - i * 0.03);
              const q = plane(t);
              return <circle key={i} cx={q[0]} cy={q[1]} r={5 - i * 0.35} fill={C.ink} opacity={(1 - i / 10) * 0.5} />;
            })}
            <Plane x={pp[0]} y={pp[1]} a={pa} s={1.15 + Math.sin(Math.PI * fly) * 0.4} />
          </>
        )}
        {posted && [0, 1, 2].map((i) => <Spark key={i} x={LAND[0] + [-200, 210, 60][i]} y={LAND[1] + [-70, -40, 90][i]} r={[22, 26, 16][i]} p={prog(f, M.planeLand + i * 3, M.planeLand + 30 + i * 3)} color={[C.butterInk, C.lilacInk, C.mintInk][i]} />)}
        {f >= M.throwIt + 4 && f < M.planeLand + 30 && <HandText f={f} text="one link" x={120} y={1090} size={70} start={M.throwIt + 6} dur={18} color={C.lilacInk} rot={-4} />}

        {/* Pip and Bo sit on the chat's top edge and watch */}
        {f >= M.inviteIn + 18 && (
          <>
            <Person f={f} x={LINEUP.bo} y={chatY - (f >= cheerAt(0) && f < cheerAt(2) + 30 ? Math.abs(Math.sin(((f - cheerAt(0)) / 22) * Math.PI)) * 40 : 0)} s={0.7}
              hip={[0, -8]} legL={[-8, 86]} legR={[26, 92]} armL={posted ? [-42, -66] : [-30, 40]} armR={posted ? [42, -66] : [30, 40]}
              look={posted ? [0.5, -0.2] : f >= M.throwIt ? [0.4, -0.9] : [0.6, -0.6]} expr={posted ? "joy" : f >= M.throwIt ? "o" : "smile"} top={C.lilac} hair="beanie" hat={C.mint} seed={51} />
            <Person f={f} x={LINEUP.pip} y={chatY - (posted && f < M.planeLand + 30 ? Math.abs(Math.sin(((f - M.planeLand) / 15) * Math.PI)) * 40 : 0)} s={0.7} face={-1}
              hip={[0, -8]} legL={[-8, 86]} legR={[26, 92]} armL={posted ? [-42, -66] : [-30, 40]} armR={posted ? [42, -66] : [30, 40]}
              look={f >= M.throwIt && !posted ? [-0.6, -0.8] : [-0.6, 0]} expr={posted ? "joy" : f >= M.throwIt ? "wow" : "smile"} top={C.sky} hair="tuft" seed={41} />
          </>
        )}
        {/* three people pop out of the chat and stand on its edge */}
        {PEOPLE.map((p, i) => {
          const at = M.pops[i];
          if (f < at) return null;
          const t = prog(f, at, at + 22);
          const y = lerp(chatY + 160, chatY, E.outCubic(t)) - Math.sin(Math.PI * t) * 240;
          const land = boing(f, at + 22);
          const ok = f >= cheerAt(i);
          const hop = ok && f < cheerAt(i) + 48 ? Math.abs(Math.sin(((f - cheerAt(i)) / 24) * Math.PI)) * 70 : 0;
          const lookUp = f >= M.band && !ok;
          return (
            <g key={i}>
              <Person f={f} x={p.x} y={y - hop} s={0.82} face={i === 2 ? -1 : 1} squash={t >= 1 && !hop ? 1 - 0.2 * (1 - land) : 1}
                armL={ok ? [-44, -66] : t < 1 ? [-40, -50] : [-24, 34]} armR={ok ? [44, -66] : t < 1 ? [40, -50] : [24, 34]}
                legL={t < 1 ? [-26, -10] : undefined} legR={t < 1 ? [26, -20] : undefined}
                look={lookUp ? [0, -1] : [noise1(p.seed, f * 0.02) * 0.6, -0.2]} expr={ok ? "joy" : lookUp ? "o" : "smile"} blink={(f + i * 37) % 120 > 115 ? 1 : 0}
                top={p.top} hair={p.hair} seed={p.seed} />
              {ok && (() => {
                const k = pop(f, cheerAt(i));
                const yy = y - hop - 0.82 * 230;
                return (
                  <g transform={`translate(${p.x} ${yy}) scale(${k})`}>
                    <circle r={22} fill={C.mint} stroke={C.ink} strokeWidth={4} />
                    <path d="M-10 1 L-3 8 L11 -7" fill="none" stroke={C.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                );
              })()}
              <Spark x={p.x - 70} y={chatY - 200} r={18} p={prog(f, cheerAt(i), cheerAt(i) + 26)} color={C.mintInk} />
              <Spark x={p.x + 70} y={chatY - 160} r={14} p={prog(f, cheerAt(i) + 3, cheerAt(i) + 29)} color={C.butterInk} />
            </g>
          );
        })}
        {/* Maya */}
        <Person f={f} x={mx} y={my} s={1.12} face={f >= M.band - 30 ? -1 : 1}
          armL={catching ? [-10, -80] : [-26, 36]}
          armR={catching ? (throwK > 0 ? [lerp(10, 60, throwK), lerp(-110, 10, throwK)] : [30, -110]) : f >= M.planeLand && f < M.band - 30 ? [46, -66] : [26, 36]}
          torsoRot={catching ? -throwK * 10 + (1 - throwK) * 6 * prog(f, M.copy + 9, M.throwIt - 6) : 0}
          look={catching && f < M.throwIt ? [0.6, -0.8] : f >= M.throwIt && f < M.planeLand ? [-0.3, 0.9] : f >= M.band && f < M.approve[2] + 20 ? [0, -0.9] : [-0.4, 0.2]}
          expr={f >= M.approve[2] + 6 ? "joy" : f >= M.planeLand ? "happy" : catching ? "wow" : "smile"}
          lift={f >= M.approve[2] + 6 && f < M.approve[2] + 54 ? Math.abs(Math.sin(((f - M.approve[2] - 6) / 24) * Math.PI)) * 50 : 0}
          blink={f % 130 > 124 ? 1 : 0} top={C.peach} hair="bun" seed={11} />
        {cO > 0 && <Cursor f={f} x={cur[0]} y={cur[1]} press={press} s={1.1} o={cO} />}
      </svg>
    </div>
  );
};
