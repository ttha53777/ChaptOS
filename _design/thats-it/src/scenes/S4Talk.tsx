// S4 (0:11–0:19). The real interview, at tap speed: "Takes about two minutes." → A club or
// student org → a normal month (four tiles) → money → files → Fall 2026 → "You'll land in a working
// semester, not a setup screen." Each answer leaves as a stream of dots and lands on the charter
// below as the page it turns on; the crew perches on the sheet and cheers each arrival.
import React from "react";
import { C } from "../lib/theme";
import { M } from "../lib/timeline.js";
import { E, boing, clamp, glide, lerp, noise1, pop, prog, sp } from "../lib/motion";
import { Person } from "../doodle/Person";
import { Cursor, Dots, Ic, Place } from "../doodle/kit";
import { HiMark } from "../doodle/Super";
import { Charter, PageChip, chipTarget } from "../ui/Charter";
import { OPT_H, flow, optW } from "../ui/layout";
import { exitS3 } from "./S3Name";

const TS = 2.4, TX = 72, TY = 170, TW = 390, IND = 43;
export const CHX = 100, CHY = 1150, CHS = 2.0;
export const CHY_UP = 950;
const DOT_DUR = 22;

export const PAGES: PageChip[] = [
  { id: "dashboard", label: "Dashboard", icon: "home", lock: true, at: -1 },
  { id: "timeline", label: "Timeline", icon: "timeline", lock: true, at: -1 },
  { id: "members", label: "Members", icon: "people", lock: true, at: -1 },
  { id: "meetings", label: "Meetings", icon: "gavel", tone: "sky", at: M.tiles[0] + DOT_DUR },
  { id: "events", label: "Programming", icon: "board", tone: "lilac", at: M.tiles[1] + DOT_DUR },
  { id: "fundraisers", label: "Fundraisers", icon: "jar", tone: "butter", at: M.tiles[2] + DOT_DUR },
  { id: "tasks", label: "Tasks", icon: "box", tone: "peach", at: M.tiles[3] + DOT_DUR },
  { id: "finance", label: "Treasury", icon: "wallet", tone: "mint", at: M.tapMoney + DOT_DUR },
  { id: "docs", label: "Docs", icon: "folder", tone: "sky", at: M.tapDocs + DOT_DUR },
];
export const KIND_AT = M.tapClub + 14;
export const TERM_AT = M.tapTerm + 14;

const KINDS = ["A fraternity", "A sorority", "A club or student org", "A sports team", "A service org", "An honor society", "A performing-arts group", "Something else"];
const TILES = [
  { id: "meetings", l: "Regular meetings", p: "Meetings", icon: "gavel", tone: "sky" },
  { id: "socials", l: "Ticketed events", p: "Parties", icon: "note", tone: "rose" },
  { id: "service", l: "Service or volunteering", p: "Service", icon: "heart", tone: "mint" },
  { id: "programs", l: "Programs or workshops", p: "Programming", icon: "board", tone: "lilac" },
  { id: "fundraisers", l: "Fundraisers", p: "Fundraisers", icon: "jar", tone: "butter" },
  { id: "tasks", l: "Handing out tasks & deadlines", p: "Tasks", icon: "box", tone: "peach" },
  { id: "online", l: "Posting content online", p: "Media", icon: "camera", tone: "rose" },
];
const PICK: Record<string, number> = { meetings: M.tiles[0], programs: M.tiles[1], fundraisers: M.tiles[2], tasks: M.tiles[3] };
const PICK_PAGE: Record<string, string> = { meetings: "meetings", programs: "events", fundraisers: "fundraisers", tasks: "tasks" };
const TILE_W = (TW - 10) / 2, TILE_H = 60;
const tileBox = (i: number) => ({ x: (i % 2) * (TILE_W + 10), y: 466 + Math.floor(i / 2) * (TILE_H + 10) });

const Y = { intro: 0, maya: 124, q1: 180, c1: 244, r1: 296, q2: 380, go: 756, me2: 462, q3: 560, c3: 646, q4: 704, c4: 790, q5: 848, c5: 906, r5: 960 };
const SCROLL: [number, number][] = [[0, 0], [M.q1, 160], [M.q2, 368], [M.q3, 540], [M.q4, 684], [M.q5, 826]];

function scrollAt(f: number) {
  let s = 0;
  for (let i = 0; i < SCROLL.length; i++) {
    const [at, v] = SCROLL[i];
    const prev = i ? SCROLL[i - 1][1] : 0;
    if (f >= at - 6) s = lerp(prev, v, sp(f, at - 6, { k: 120, d: 20 }));
  }
  return s;
}
const toFilm = (lx: number, ly: number, scroll: number): [number, number] => [TX + lx * TS, TY + (ly - scroll) * TS];

const kindBoxes = flow(KINDS.map((k) => optW(k)), TW - IND, 8, OPT_H, 8);
const MONEY = ["Yes — all the time", "Now and then", "No money"];
const moneyBoxes = flow(MONEY.map((k) => optW(k)), TW - IND, 8, OPT_H, 8);
const DOCS = ["Yes", "No, not really"];
const docsBoxes = flow(DOCS.map((k) => optW(k)), TW - IND, 8, OPT_H, 8);
const TERMS = [["Fall 2026", "Aug 24 – Dec 18"], ["Spring 2027", "Jan 12 – May 8"]];
const termBoxes = flow(TERMS.map(([a, b]) => optW(a) + optW(b) * 0.6), TW - IND, 8, OPT_H, 8);

/** A question line, the chips under it, and the chosen chip turning into Maya's answer bubble. */
const Beat: React.FC<{ f: number; y: number; scroll: number; q: React.ReactNode; at: number; chips?: { labels: React.ReactNode[]; boxes: { x: number; y: number; w: number }[]; cy: number; pick: number; tapAt: number; answer: string; soft?: number[] } }> = ({ f, y, scroll, q, at, chips }) => {
  const k = sp(f, at, { k: 190, d: 18 });
  const vis = y - scroll;
  const fade = clamp((vis + 30) / 40);
  if (f < at - 2 || fade <= 0) return null;
  const goneAt = chips ? chips.tapAt + 8 : 0;
  return (
    <>
      <div className="msg q" style={{ position: "absolute", left: 0, top: y, width: TW, opacity: Math.min(1, k * 1.4) * fade, transform: `translateY(${(1 - k) * 22}px)` }}>
        <span className="chapt"><Ic name="spark" /></span>
        <p>{q}</p>
      </div>
      {chips && chips.labels.map((l, i) => {
        const b = chips.boxes[i];
        const ck = pop(f, at + 10 + i * 2.5);
        if (f < at + 10 + i * 2.5) return null;
        const chosen = i === chips.pick;
        const out = f >= goneAt ? E.inCubic(prog(f, goneAt + (chosen ? 0 : i), goneAt + 10 + (chosen ? 0 : i))) : 0;
        if (out >= 1) return null;
        const pressed = chosen && f >= chips.tapAt && f < chips.tapAt + 8;
        const cvis = clamp((chips.cy + b.y - scroll + 30) / 40);
        return (
          <span key={i} className={`opt${chips.soft?.includes(i) ? " soft" : ""}`} style={{ position: "absolute", left: IND + b.x, top: chips.cy + b.y, opacity: Math.min(1, ck * 2) * (1 - out) * cvis,
            transform: `scale(${(0.7 + 0.3 * ck) * (1 - out * 0.3)}) ${pressed ? "translate(1px,1px)" : ""}`, boxShadow: pressed ? "1px 1px 0 var(--lilac)" : undefined,
            background: chosen && f >= chips.tapAt ? "var(--mint-soft)" : undefined }}>{l}</span>
        );
      })}
      {chips && f >= goneAt + 4 && (() => {
        const mk = pop(f, goneAt + 4);
        const mvis = clamp((chips.cy - scroll + 30) / 40);
        return (
          <div className="me" style={{ position: "absolute", left: 0, top: chips.cy, width: TW, opacity: Math.min(1, mk * 2) * mvis, transform: `translateY(${(1 - mk) * 14}px) scale(${0.85 + 0.15 * mk})`, transformOrigin: "100% 50%" }}>
            <p style={{ transform: `rotate(${chips.tapAt % 2 ? 0.9 : -0.7}deg)`, background: chips.tapAt % 3 === 0 ? "var(--sky)" : chips.tapAt % 3 === 1 ? "var(--mint)" : "var(--butter)" }}>{chips.answer}</p>
          </div>
        );
      })()}
    </>
  );
};

export const S4Talk: React.FC<{ f: number }> = ({ f }) => {
  const enter = exitS3(f);            // rides the same scroll as S3 leaving
  const ENTER = (1 - enter) * 1500;
  const exitK = E.inOutCubic(prog(f, M.fileIn - 10, M.fileIn + 26));
  const scroll = scrollAt(f);

  // ---- charter ----
  const chK = glide(f, M.talkIn);
  const chY = lerp(CHY, CHY_UP, sp(f, M.q3 - 10, { k: 90, d: 20 })) + (1 - chK) * 900;
  const chFilm = (lx: number, ly: number): [number, number] => [CHX + lx * CHS, chY + ly * CHS];

  // ---- pointer keyframes ----
  const kp = (lx: number, ly: number, at: number) => toFilm(lx, ly, scrollAt(at));
  const keys: [number, [number, number]][] = [
    [M.q1 + 4, [1150, 1300]],
    [M.tapClub, kp(IND + kindBoxes[2].x + kindBoxes[2].w * 0.5, Y.c1 + kindBoxes[2].y + 22, M.tapClub)],
    ...TILES.map((t, i) => [PICK[t.id], kp(tileBox(i).x + TILE_W * 0.55, tileBox(i).y + 34, PICK[t.id])] as [number, [number, number]]).filter(([at]) => at !== undefined),
    [M.monthGo, kp(IND + 70, Y.go + 22, M.monthGo)],
    [M.tapMoney, kp(IND + moneyBoxes[1].x + moneyBoxes[1].w * 0.5, Y.c3 + 22, M.tapMoney)],
    [M.tapDocs, kp(IND + docsBoxes[0].x + docsBoxes[0].w * 0.5, Y.c4 + 22, M.tapDocs)],
    [M.tapTerm, kp(IND + termBoxes[0].x + termBoxes[0].w * 0.5, Y.c5 + 22, M.tapTerm)],
    [M.tapTerm + 60, [1180, 1250]],
  ].sort((a, b) => (a[0] as number) - (b[0] as number)) as [number, [number, number]][];
  let cur: [number, number] = keys[0][1];
  let press: number | null = null;
  for (let i = 1; i < keys.length; i++) {
    const [a, pa] = keys[i - 1], [b, pb] = keys[i];
    if (f >= a) {
      const t = E.inOutCubic(prog(f, Math.max(a + 2, b - 14), b));
      cur = [lerp(pa[0], pb[0], t), lerp(pa[1], pb[1], t)];
      if (f >= b - 2 && f < b + 16 && i < keys.length - 1) press = b;
    }
  }

  // ---- tile picks fly as dots ----
  const tileDots = TILES.map((t, i) => {
    if (PICK[t.id] === undefined) return null;
    const at = PICK[t.id];
    const from = toFilm(tileBox(i).x + 30, tileBox(i).y + 30, scrollAt(at));
    const tgt = chipTarget(PICK_PAGE[t.id], PAGES, at + DOT_DUR);
    return <Dots key={t.id} f={f} start={at + 2} from={from} to={chFilm(tgt[0], tgt[1])} n={20} seed={i + 3} dur={DOT_DUR} color={C.ink} color2={(C as Record<string, string>)[`${t.tone}Ink`]} bend={90} size={13} />;
  });
  const moneyFrom = toFilm(IND + moneyBoxes[1].x + 40, Y.c3 + 20, scrollAt(M.tapMoney));
  const docsFrom = toFilm(IND + docsBoxes[0].x + 20, Y.c4 + 20, scrollAt(M.tapDocs));
  const tFin = chipTarget("finance", PAGES, M.tapMoney + DOT_DUR), tDoc = chipTarget("docs", PAGES, M.tapDocs + DOT_DUR);

  // ---- the crew ----
  const lands = PAGES.filter((p) => p.at > 0).map((p) => p.at);
  const cheer = (at0: number) => Math.max(0, ...lands.map((a) => (f >= a && f < a + 18 ? Math.sin(((f - a) / 18) * Math.PI) : 0))) * (f > at0 ? 1 : 0);
  const ch = cheer(0);
  // Maya drops in from the page above and lands on the sheet's top edge
  const mFall = prog(f, 664, 694);
  const mLand = 694;
  const mx = 900, my = f < mLand ? lerp(-300, chY, E.inQuad(mFall)) : chY;
  const mSq = f < mLand ? 1 + mFall * 0.15 : 1 - 0.22 * Math.exp(-(f - mLand) * 0.16) * Math.cos((f - mLand) * 0.45);
  const wowM = f >= M.twoMin + 6 && f < M.twoMin + 50;
  // Pip climbs the right edge, then perches
  const pClimb = prog(f, 690, 780);
  const pipOnTop = f >= 780;
  const pipX = pipOnTop ? 720 : 990;
  const pipY = pipOnTop ? chY : lerp(1960, chY + 30, E.inOutSine(pClimb));
  const climbPh = Math.sin(f * 0.5);
  const pipLand = boing(f, 780);
  // Bo slides out from behind the sheet's left edge for the money beat
  const boK = sp(f, 944, { k: 160, d: 14 });
  const boX = lerp(40, 260, boK);
  const off = prog(f, M.fileIn - 34, M.fileIn - 6);   // Pip and Bo hop out of frame

  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateY(${ENTER}px)` }}>
      {/* thread */}
      <Place x={TX} y={TY - scroll * TS - exitK * 1400} s={TS} w={TW} o={1 - exitK}>
        <div style={{ position: "relative", width: TW }}>
          {/* typing dots, then the hello */}
          {f >= M.talkIn && f < M.hello && (
            <div className="msg" style={{ position: "absolute", top: 0 }}>
              <span className="chapt"><Ic name="spark" /></span>
              <div style={{ display: "inline-flex", gap: 4, padding: "12px 14px", borderRadius: 12, background: "var(--card)", border: "1.5px solid var(--line)", width: "max-content" }}>
                {[0, 1, 2].map((i) => <i key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--ink-3)", transform: `translateY(${Math.sin((f - i * 5) * 0.35) * -3}px)`, opacity: 0.5 + 0.5 * Math.max(0, Math.sin((f - i * 5) * 0.35)) }} />)}
              </div>
            </div>
          )}
          <Beat f={f} y={Y.intro} scroll={scroll} at={M.hello}
            q={<>Hi — I’ll get <em>Robotics Club</em> set up while we talk. <span style={{ position: "relative", zIndex: 0, whiteSpace: "nowrap" }}><HiMark f={f} at={M.twoMin} color={C.lilac} />Takes about two minutes.</span> First, who am I talking to?</>} />
          {f >= M.hello + 46 && (() => {
            const k = pop(f, M.hello + 46);
            return <div className="me" style={{ position: "absolute", top: Y.maya, width: TW, opacity: Math.min(1, k * 2) * clamp((Y.maya - scroll + 30) / 40), transform: `scale(${0.85 + 0.15 * k})`, transformOrigin: "100% 50%" }}><p style={{ transform: "rotate(.9deg)" }}>Maya</p></div>;
          })()}
          <Beat f={f} y={Y.q1} scroll={scroll} at={M.q1} q={<>So what is <em>Robotics Club</em>? What kind of group are we setting up?</>}
            chips={{ labels: KINDS, boxes: kindBoxes, cy: Y.c1, pick: 2, tapAt: M.tapClub, answer: "A club or student org" }} />
          {f >= M.seats - 6 && (
            <div className="msg bot" style={{ position: "absolute", top: Y.r1, width: TW, opacity: Math.min(1, pop(f, M.seats - 6) * 2) * clamp((Y.r1 - scroll + 30) / 40) }}>
              <span /><p>A club. I’ll start you with the offices clubs like yours usually elect: <b>Treasurer</b> and <b>Secretary</b>.</p>
            </div>
          )}
          <Beat f={f} y={Y.q2} scroll={scroll} at={M.q2} q={<>Picture a normal month at <em>Robotics Club</em>. Which of these actually happen?</>} />
          {f >= M.q2 + 8 && f < M.monthGo + 26 && TILES.map((t, i) => {
            const b = tileBox(i);
            const k = pop(f, M.q2 + 8 + i * 2);
            const on = PICK[t.id] !== undefined && f >= PICK[t.id];
            const press = on && f < PICK[t.id] + 6;
            const out = E.inCubic(prog(f, M.monthGo + 8 + i, M.monthGo + 20 + i));
            return (
              <div key={t.id} className={`act t-${t.tone}${on ? " on" : ""}`} style={{ position: "absolute", left: b.x, top: b.y, width: TILE_W, height: TILE_H, padding: "8px 10px",
                gridTemplateColumns: "32px minmax(0,1fr) 20px", gap: 9, opacity: Math.min(1, k * 2) * (1 - out), transform: `scale(${(0.8 + 0.2 * k) * (1 - out * 0.2)}) ${on && !press ? "translate(-1.5px,-1.5px)" : press ? "translate(1px,1px)" : ""}` }}>
                <span className="tile" style={{ width: 32, height: 32 }}><Ic name={t.icon} /></span>
                <span style={{ fontSize: ".8rem", lineHeight: 1.2 }}>{t.l}<br /><span className="to"><Ic name="arrow-r" />{t.p} page</span></span>
                <span className="bx"><Ic name="check" /></span>
              </div>
            );
          })}
          {f >= M.q2 + 30 && f < M.monthGo + 24 && (
            <div style={{ position: "absolute", left: IND, top: Y.go, display: "flex", alignItems: "center", gap: 12, opacity: 1 - prog(f, M.monthGo + 8, M.monthGo + 20) }}>
              <span className="btn" style={{ transform: f >= M.monthGo && f < M.monthGo + 8 ? "translate(1px,1px)" : undefined }}>That’s our month <Ic name="arrow-r" /></span>
              <span className="note"><b style={{ fontFamily: "'IBM Plex Mono'", color: "var(--ink)" }}>+{Object.values(PICK).filter((a) => a <= f).length} pages</b></span>
            </div>
          )}
          {f >= M.monthGo + 12 && (() => {
            const k = pop(f, M.monthGo + 12);
            return <div className="me" style={{ position: "absolute", top: Y.me2, width: TW, opacity: Math.min(1, k * 2) * clamp((Y.me2 - scroll + 40) / 40), transform: `scale(${0.85 + 0.15 * k})`, transformOrigin: "100% 50%" }}>
              <p style={{ transform: "rotate(-.7deg)", background: "var(--sky)" }}>Regular meetings, Programs or workshops, Fundraisers, Handing out tasks &amp; deadlines</p></div>;
          })()}
          <Beat f={f} y={Y.q3} scroll={scroll} at={M.q3} q={<>Does <em>Robotics Club</em> handle any money — dues, event fees, paying people back?</>}
            chips={{ labels: MONEY, boxes: moneyBoxes, cy: Y.c3, pick: 1, tapAt: M.tapMoney, answer: "Now and then" }} />
          <Beat f={f} y={Y.q4} scroll={scroll} at={M.q4} q={<>Are there files or links everyone at <em>Robotics Club</em> needs to be able to find?</>}
            chips={{ labels: DOCS, boxes: docsBoxes, cy: Y.c4, pick: 0, tapAt: M.tapDocs, answer: "Yes" }} />
          <Beat f={f} y={Y.q5} scroll={scroll} at={M.q5} q={<>Last one — what term are you in right now?</>}
            chips={{ labels: TERMS.map(([a, b]) => <>{a} <small className="tsm">{b}</small></>), boxes: termBoxes, cy: Y.c5, pick: 0, tapAt: M.tapTerm, answer: "Fall 2026" }} />
          {f >= M.reply && (() => {
            const k = pop(f, M.reply);
            const words = "You’ll land in a working semester, not a setup screen.".split(" ");
            return (
              <div className="msg bot" style={{ position: "absolute", top: Y.r5, width: TW, opacity: Math.min(1, k * 2) }}>
                <span />
                <p style={{ fontSize: "1.02rem" }}><b>Fall 2026</b>, Aug 24 – Dec 18.{" "}
                  {words.map((w, i) => {
                    const wk = sp(f, M.reply + 10 + i * 3, { k: 220, d: 18 });
                    const strong = i >= 4 && i <= 5;
                    return <span key={i} style={{ display: "inline-block", marginRight: "0.26em", opacity: Math.min(1, wk * 1.5), transform: `translateY(${(1 - wk) * 10}px)`, color: "var(--ink)", fontWeight: strong ? 650 : 500, position: "relative", zIndex: 0 }}>
                      {strong && i === 4 ? <HiMark f={f} at={M.reply + 34} color={C.butter} /> : null}{strong && i === 5 ? <HiMark f={f} at={M.reply + 38} color={C.butter} /> : null}{w}</span>;
                  })}
                </p>
              </div>
            );
          })()}
        </div>
      </Place>

      {/* charter */}
      {f < M.fileIn && <Place x={CHX} y={chY} s={CHS} rot={(1 - chK) * -3}>
        <Charter f={f} pages={PAGES} kindAt={KIND_AT} termAt={TERM_AT} showTracking />
      </Place>}

      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {tileDots}
        <Dots f={f} start={M.tapMoney + 2} from={moneyFrom} to={chFilm(tFin[0], tFin[1])} n={20} seed={21} dur={DOT_DUR} color={C.ink} color2={C.mintInk} bend={-110} size={13} />
        <Dots f={f} start={M.tapDocs + 2} from={docsFrom} to={chFilm(tDoc[0], tDoc[1])} n={20} seed={22} dur={DOT_DUR} color={C.ink} color2={C.skyInk} bend={110} size={13} />
        {/* Pip */}
        {f >= 690 && off < 1 && (
          <Person f={f} x={pipX + off * 500} y={pipY - (pipOnTop ? cheer(0) * 40 : 0) - Math.sin(Math.PI * off) * 260 + off * off * 300} s={0.62} face={-1} squash={pipOnTop ? 1 - 0.2 * (1 - pipLand) : 1}
            hip={pipOnTop ? [0, -92] : [0, -92]}
            armL={pipOnTop ? (ch > 0 ? [-40, -70] : [-12, 52]) : [-6, -90 + climbPh * 26]} armR={pipOnTop ? (ch > 0 ? [40, -70] : [12, 52]) : [10, -90 - climbPh * 26]}
            legL={pipOnTop ? [-20, 0] : [-14, -20 + climbPh * 20]} legR={pipOnTop ? [20, 0] : [16, -20 - climbPh * 20]}
            look={pipOnTop ? [0.6, -0.8] : [-1, -0.6]} expr={ch > 0 ? "joy" : pipOnTop ? "smile" : "flat"} top={C.sky} hair="tuft" seed={41} />
        )}
        {/* Bo */}
        {f >= 944 && off < 1 && (
          <Person f={f} x={boX - off * 500} y={chY - cheer(950) * 34 - Math.sin(Math.PI * off) * 260 + off * off * 300} s={0.66} squash={1 - 0.15 * (1 - boK)} armL={cheer(950) > 0 ? [-42, -66] : [-12, 52]} armR={cheer(950) > 0 ? [42, -66] : [30, -30]}
            look={[0.5, -0.8]} expr={cheer(950) > 0 ? "joy" : "smile"} top={C.lilac} hair="beanie" hat={C.mint} seed={51} />
        )}
        {/* Maya on the top edge */}
        {f < M.fileIn && <Person f={f} x={mx} y={my - (f >= mLand ? ch * 22 : 0)} s={1.12} squash={mSq} rot={f < mLand ? noise1(3, f * 0.2) * 8 : 0}
          hip={f < mLand ? [0, -60] : [0, -8]} legL={f < mLand ? [-24, -6] : [-8, 86]} legR={f < mLand ? [24, -10] : [26, 92]}
          armL={f < mLand ? [-44, -60] : ch > 0 ? [-44, -64] : [-30, 40]} armR={f < mLand ? [44, -60] : ch > 0 ? [44, -64] : [30, 40]}
          look={wowM ? [-0.7, -0.9] : [-0.8, -0.7]} headTilt={wowM ? -8 : 0}
          expr={f < mLand ? "wow" : wowM ? "wow" : ch > 0 ? "happy" : "smile"} blink={f % 130 > 124 ? 1 : 0} top={C.peach} hair="bun" seed={11} />}
        <Cursor f={f} x={cur[0]} y={cur[1]} press={press} s={1.1} o={f < M.q1 + 4 ? 0 : 1 - exitK} />
      </svg>
    </div>
  );
};
