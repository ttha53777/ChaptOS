// The /create CHARTER (app/create/_components/Charter.tsx), rebuilt as a frame-driven object: a
// punched loose-leaf sheet whose sections fill in as answers land. Page chips reflow on springs
// exactly as the real flex-wrap would place them.
import React from "react";
import { C, F } from "../lib/theme";
import { E, clamp, lerp, pop, prog, sp } from "../lib/motion";
import { Ic } from "../doodle/kit";
import { CHIP_H, chipW, flow } from "./layout";

export type PageChip = { id: string; label: string; icon: string; tone?: string; lock?: boolean; at: number };
// The real sidebar order (paper.tsx pageRows) — chips always sit in this order.
export const PAGE_ORDER = ["dashboard", "timeline", "members", "meetings", "tasks", "docs", "communications", "events", "service", "parties", "fundraisers", "finance"];
export const CH_W = 440;
export const PAGES_INNER = CH_W - 58 - 18;

export function pagesAt(f: number, adds: PageChip[]): { list: PageChip[]; boxes: Map<string, { x: number; y: number; w: number }>; rows: number } {
  const sorted = (xs: PageChip[]) => [...xs].sort((a, b) => PAGE_ORDER.indexOf(a.id) - PAGE_ORDER.indexOf(b.id));
  const live = adds.filter((a) => a.at <= f);
  const lay = (xs: PageChip[]) => {
    const s = sorted(xs);
    const bx = flow(s.map((c) => chipW(c.label)), PAGES_INNER, 6, CHIP_H, 6);
    const m = new Map<string, { x: number; y: number; w: number }>();
    s.forEach((c, i) => m.set(c.id, bx[i]));
    return { m, rows: bx.length ? Math.round(bx[bx.length - 1].y / (CHIP_H + 6)) + 1 : 1 };
  };
  const cur = lay(live);
  const last = live.filter((a) => a.at >= 0).sort((a, b) => b.at - a.at)[0];
  if (!last) return { list: sorted(live), boxes: cur.m, rows: cur.rows };
  const prev = lay(live.filter((a) => a !== last));
  const t = sp(f, last.at, { k: 200, d: 20 });
  const boxes = new Map<string, { x: number; y: number; w: number }>();
  for (const [id, b] of cur.m) {
    const p = prev.m.get(id);
    boxes.set(id, p ? { x: lerp(p.x, b.x, t), y: lerp(p.y, b.y, t), w: b.w } : b);
  }
  return { list: sorted(live), boxes, rows: lerp(prev.rows, cur.rows, t) };
}

/** Where a page chip will land, in charter-local app px (for dots / doodles). */
export function chipTarget(id: string, adds: PageChip[], at: number): [number, number] {
  const { boxes } = pagesAt(at + 400, adds.filter((a) => a.at <= at));
  const b = boxes.get(id);
  return b ? [58 + b.x + b.w / 2, PAGES_TOP + 28 + b.y + CHIP_H / 2] : [200, PAGES_TOP + 40];
}
export const PAGES_TOP = 104;

const Sec: React.FC<{ title: string; count?: string | number | null; flashAt?: number; f: number; children: React.ReactNode; pending?: string | null; minH?: number }> = ({ title, count, flashAt, f, children, pending, minH }) => {
  const fl = flashAt !== undefined ? prog(f, flashAt, flashAt + 14) : 0;
  const flOut = flashAt !== undefined ? 1 - prog(f, flashAt + 40, flashAt + 60) : 0;
  return (
    <div className="ch-sec" style={{ minHeight: minH }}>
      <h6>
        <span>{fl > 0 && flOut > 0 ? <u style={{ transform: `rotate(-1deg) scaleX(${E.outCubic(fl)})`, opacity: flOut }} /> : null}{title}</span>
        {count != null && <i>{count}</i>}
      </h6>
      {pending ? (
        <>
          <span style={{ display: "block", height: 8, width: "72%", borderRadius: 6, background: "var(--paper-3)", marginTop: 4 }} />
          <span style={{ display: "block", height: 8, width: "48%", borderRadius: 6, background: "var(--paper-3)", marginTop: 7 }} />
          <p style={{ fontSize: ".76rem", color: "var(--ink-3)", fontStyle: "italic", marginTop: 8 }}>{pending}</p>
        </>
      ) : children}
    </div>
  );
};

export type CharterProps = {
  f: number;
  pages: PageChip[];
  kindAt: number;
  termAt: number;
  sigP?: number;
  filed?: boolean;
  stampAt?: number | null;
  showTracking?: boolean;
  markHidden?: boolean;
};

export const Charter: React.FC<CharterProps> = ({ f, pages, kindAt, termAt, sigP = 0, filed = false, stampAt = null, showTracking = true, markHidden = false }) => {
  const kinded = f >= kindAt;
  const { list, boxes, rows } = pagesAt(f, pages);
  const has = (id: string) => list.some((c) => c.id === id);
  const sec = 1 + (has("events") ? 1 : 0) + (has("tasks") || has("docs") ? 1 : 0);
  const tre = has("finance") || has("fundraisers") ? 1 : 0;
  const ab = (n: number) => (n === 1 ? "1 ability" : `${n} abilities`);
  const seats = [
    { t: "President", s: "you · everything", c: C.butter },
    { t: "Treasurer", s: ab(tre), c: C.mint },
    { t: "Secretary", s: ab(sec), c: C.sky },
  ];
  const sigW = clamp(sigP);
  const stampK = stampAt !== null && f >= stampAt ? clamp((f - stampAt) / 30) : -1;
  const slam = stampK >= 0 ? (() => {
    const t = stampK;
    if (t < 0.18) return { s: lerp(2.3, 0.94, E.inQuad(t / 0.18)), r: lerp(-24, -9, t / 0.18), o: lerp(0, 0.95, t / 0.18) };
    const k = (t - 0.18) / 0.82;
    return { s: lerp(0.94, 1, E.outCubic(k)), r: lerp(-9, -11, E.outCubic(k)), o: lerp(0.95, 0.88, k) };
  })() : null;

  return (
    <div className="charter" style={{ width: CH_W }}>
      <div className="holes">{[52, 230, 410].map((y) => <i key={y} style={{ top: y - 6 }} />)}</div>
      <div className="margin" />
      <div className="ch-hd">
        <p className="ch-k">Charter{filed ? <span className="st ok">Filed</span> : <span className="st">Draft · no account yet</span>}</p>
        <div className="ch-org">
          <span className="mark" style={{ ["--mk" as string]: "var(--rose)", ["--mks" as string]: "var(--butter)", transform: "rotate(-4deg)", visibility: markHidden ? "hidden" : "visible" }}>RC</span>
          <div><b>Robotics Club</b><small>chaptos.com/org/robotics-club</small></div>
        </div>
      </div>
      <Sec title="Pages" count={kinded ? list.length : null} f={f} flashAt={pages.filter((p) => p.at >= 0 && p.at <= f).slice(-1)[0]?.at}>
        <div style={{ position: "relative", height: rows * (CHIP_H + 6) - 6 }}>
          {list.map((c) => {
            const b = boxes.get(c.id)!;
            const k = c.at < 0 ? 1 : pop(f, c.at);
            return (
              <span key={c.id} className={`chip ${c.lock ? "lock" : `pin t-${c.tone}`}`} style={{ position: "absolute", left: b.x, top: b.y, transform: `translateY(${(1 - k) * 8}px) scale(${0.6 + 0.4 * k})`, opacity: Math.min(1, k * 2) }}>
                <Ic name={c.icon} />{c.label}
              </span>
            );
          })}
        </div>
      </Sec>
      <Sec title="Your words" f={f} flashAt={termAt <= f ? termAt : kindAt} pending={kinded ? null : "Fills in when you say what kind of org this is."}>
        <p className="words">Your people are <b>Members</b>. You meet as <b>Meetings</b>{has("finance") ? <>. Money owed is <b>Dues</b></> : null}. The year runs in <b>Semesters</b>{f >= termAt ? <> — now <b>Fall 2026</b></> : null}.</p>
      </Sec>
      <Sec title="Leadership" count={kinded ? "3 seats" : null} f={f} flashAt={kindAt} pending={kinded ? null : "A founder seat, plus the offices your kind of org usually elects."}>
        {seats.map((s, i) => {
          const k = pop(f, kindAt + 8 + i * 7);
          return (
            <div key={s.t} className="seatln" style={{ ["--sc" as string]: s.c, opacity: Math.min(1, k * 2), transform: `translateX(${(1 - k) * -14}px)` }}>
              <span className="sw2" /><b>{s.t}</b><small>{s.s}</small>
            </div>
          );
        })}
      </Sec>
      {showTracking && (
        <Sec title="Tracking" count={kinded ? "2 per member" : null} f={f}>
          <div className="chips">
            {["Attendance", ...(has("finance") ? ["Dues owed"] : [])].map((m) => <span key={m} className="chip"><Ic name="bars" />{m}</span>)}
          </div>
        </Sec>
      )}
      <div className="ch-ft">
        <div className="sig">
          <span className="ln" style={{ position: "relative" }}>
            <span style={{ display: "inline-block", clipPath: `inset(-20% ${100 - sigW * 100}% -20% 0)` }}>Maya Okafor</span>
          </span>
          <small>Founder · President</small>
        </div>
        <span className="date">{filed ? "Filed" : "Drafted"} Dec 10, 2026</span>
      </div>
      {slam && (
        <div className="stamp" style={{ right: 26, top: 120, transform: `rotate(${slam.r}deg) scale(${slam.s})`, opacity: slam.o }}>
          <b>Chartered</b><small>chaptos.com/org/robotics-club</small><small>Dec 10 · 2026</small>
        </div>
      )}
    </div>
  );
};

export { F };
