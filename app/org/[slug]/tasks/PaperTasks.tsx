"use client";

/**
 * The Tasks page: _design/Tasks Page Redesign Mock.html, on real data.
 *
 *   Yours            your tasks as notes taped to the page, late ones peach, plus
 *                    a ballot for every vote you haven't answered
 *   Everyone else's  rows: calendar page, title, who has it
 *   Votes            the ones you've answered or can only watch, with results
 *   Finished         the latest few, Reopen on each
 *
 * A section with nothing in it isn't drawn; the digest says it in words, and it
 * never says you're clear while a vote is waiting. Motion is task-motion.ts, and
 * every mutation goes through the page's own handlers.
 *
 * Also here: the ballot sheet, which the page mounts inside its <Modal>. The
 * task and poll sheets (create/edit) are TaskSheets.tsx; the task spotlight is
 * TaskSpotlight.tsx.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { PaperIcon, type PaperIconName } from "../../../components/paper/PaperIcon";
import { flyingTask, takeTaskFlight } from "./task-fly";
import { burst, goodbye, holdNext, lift, listenForSwipes, settle, snap, type Snap } from "./task-motion";
import type { Brother, Poll, Task } from "../../../data";
import {
  avTone, ballotSub, ballotWho, closesTxt, first, initials, isLate, lateCount, leaderOf, localDayOf, longD, names, pendingLine, plural,
  stubOf, voteCardOf, votesOf, whenLine, yoursAndRest, type Me,
} from "@/lib/tasks/list";
import { avatarDisplayUrl } from "@/lib/avatar";
import "./tasks-paper.css";

// ── date + copy helpers: the shared rules (@/lib/tasks/list) ─────────────────
export { isoOf, plusDays, dateOf, dFrom, first, MON } from "@/lib/tasks/list";
export type { Me } from "@/lib/tasks/list";

// ── small pieces ─────────────────────────────────────────────────────────────

/** The mock's pastel initial disc, or the member's photo when they have one. */
export function PAvatar({ id, name, url, size = "md" }: { id: number; name: string; url?: string | null; size?: "xs" | "sm" | "md" | "lg" }) {
  const src = avatarDisplayUrl(url ?? null, 0);
  const tone = avTone(id);
  return src
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className={`ptk-av ${size}`} src={src} alt="" referrerPolicy="no-referrer" />
    : <span className={`ptk-av ${size}`} style={{ ["--av" as string]: `var(--pp-${tone})` }} aria-hidden>{initials(name)}</span>;
}

export function Ic({ name }: { name: PaperIconName }) { return <PaperIcon name={name} className="ptk-ic" />; }

/** The calendar page Service and Meetings use: peach once it's late, butter today. */
function Stub({ dueDate, today }: { dueDate: string | null; today: Date }) {
  const st = stubOf(dueDate, today);
  if (!st) return <span className="tks-stub none" aria-hidden><small>ANY</small><b>—</b></span>;
  return <span className={`tks-stub${isLate({ dueDate }, today) ? " late" : st.today ? " today" : ""}`} aria-hidden><small>{st.mon}</small><b>{st.day}</b></span>;
}
const SwipeStrip = () => <span className="tks-swipe" aria-hidden><Ic name="check" />Done</span>;
const NoteMark = () => <span className="tks-has-note" title="Has a note"><Ic name="doc" /></span>;

type Face = { id: number; name: string; avatarUrl?: string | null };
const Faces = ({ of, size }: { of: Face[]; size: "xs" | "md" }) => <>{of.slice(0, 3).map(b => <PAvatar key={b.id} id={b.id} name={b.name} url={b.avatarUrl} size={size} />)}</>;

/** The people behind some assignments: the named ones, and whoever holds a named role. */
function facesOf(assignments: Task["assignments"], brothers: Brother[]): Face[] {
  const m = new Map<number, Face>();
  for (const a of assignments) {
    if (a.brother) m.set(a.brother.id, a.brother);
    else if (a.role) for (const b of brothers) if (b.roles?.some(r => r.id === a.role!.id)) m.set(b.id, b);
  }
  return [...m.values()];
}

/** How a card is opened by a tap anywhere on it. The title is the real button. */
const cardTap = (open: () => void) => (e: React.MouseEvent) => { if (!(e.target as Element).closest("button")) open(); };

// ── yours: a note taped to the page ──────────────────────────────────────────
/** An Everyone task's progress as a row of boxes: one a member in a small org, a share of the row in a big one. */
const PIPS = 14;
function EachPart({ task }: { task: Task }) {
  const n = task.memberCount ?? 0, c = task.doneCount ?? 0;
  const boxes = Math.min(n, PIPS);
  const on = n <= PIPS ? c : c >= n ? boxes : Math.min(boxes - 1, Math.ceil((c / n) * boxes));
  return (
    <>
      {boxes > 0 && <span className="pips" aria-hidden>{Array.from({ length: boxes }, (_, i) => <i key={i} className={i < on ? "on" : ""} />)}</span>}
      Everyone does this.{n > 0 && ` ${c} of ${n} have.`}
    </>
  );
}
function NoteWho({ task, me, brothers }: { task: Task; me: Me; brothers: Brother[] }) {
  if (task.everyone === "each") return <EachPart task={task} />;
  if (task.everyone) return <><Ic name="people" />Anyone can do it</>;
  const others = task.assignments.filter(a => a.brother ? a.brother.id !== me.selfId : a.role ? !me.myRoleIds.has(a.role.id) : false);
  if (others.length) {
    return <><Faces of={facesOf(others, brothers).filter(b => b.id !== me.selfId)} size="xs" />You and {names(others.map(a => a.role?.name ?? first(a.brother!.name)))}</>;
  }
  const role = task.assignments.some(a => a.brother?.id === me.selfId) ? null : task.assignments.find(a => a.role)?.role;
  return <>{role ? `Yours as ${role.name}` : "Just you"}</>;
}

type CardProps = { task: Task; today: Date; i: number; fresh: boolean; brothers: Brother[]; onOpen: () => void; onTick: () => void };
/** A double-click must not finish whatever slides under the pointer next. */
const once = (fn: () => void) => (e: React.MouseEvent) => { if (e.detail < 2) fn(); };

function NoteCard({ task, today, i, fresh, me, brothers, onOpen, onTick }: CardProps & { me: Me }) {
  const w = whenLine(task, today);
  return (
    <li className={`tks-tk nt t${task.id % 4}${isLate(task, today) ? " late" : ""}${fresh ? " fresh" : ""}`} style={{ ["--i" as string]: Math.min(i, 8) }}
      id={`ptk-row-${task.id}`} data-fk={`t${task.id}`} data-task={task.id} onClick={cardTap(onOpen)}>
      <SwipeStrip />
      <div className="nt-top">
        <Stub dueDate={task.dueDate} today={today} />
        <div className="nt-when"><b>{w.lead}</b><span>{w.tail}</span></div>
      </div>
      <button type="button" className="tks-t" onClick={onOpen}>{task.title}</button>
      <div className="nt-with"><NoteWho task={task} me={me} brothers={brothers} />{task.notes && <NoteMark />}</div>
      <button type="button" className="nt-go" data-tick aria-label={`Mark “${task.title}” done`} onClick={once(onTick)}>
        <span className="o"><Ic name="check" /></span><span className="lb">{task.everyone === "each" ? "Mark my part done" : "Mark done"}</span>
      </button>
      <span className="tks-stamp" aria-hidden>DONE</span>
    </li>
  );
}

/** A vote you haven't answered is one of your to-dos: a ballot, answered in one tap. */
function BallotCard({ poll, today, i, onVote, onOpen }: { poll: Poll; today: Date; i: number; onVote: (optionId: number, el: HTMLElement) => void; onOpen: () => void }) {
  return (
    <div className="tks-ballot" style={{ ["--i" as string]: i }} data-fk={`ask${poll.id}`}>
      <div className="tb-q">
        <span className="tb-tag"><Ic name="bars" />Needs your vote</span>
        <button type="button" className="q" onClick={onOpen}>{poll.question}</button>
        <span className="tb-s">{closesTxt(poll, today)} · {poll.totalVotes} of {poll.assigneeCount} voted · anonymous</span>
      </div>
      <div className="tb-o" role="group" aria-label={poll.question}>
        {poll.options.map(o => (
          <button key={o.id} type="button" onClick={e => { if (e.detail < 2) onVote(o.id, e.currentTarget); }}>
            <span className="bx"><Ic name="check" /></span>{o.label}
          </button>
        ))}
      </div>
      <span className="tks-stamp" aria-hidden>VOTED</span>
    </div>
  );
}

// ── everyone else's: the row card Service and Meetings use ───────────────────
function RowWho({ task, brothers }: { task: Task; brothers: Brother[] }) {
  const faces = facesOf(task.assignments, brothers);
  const a = task.assignments;
  const role = a.length === 1 ? a[0].role : null;
  const words = !a.length ? "Nobody yet"
    : role ? (faces.length === 1 ? first(faces[0].name) : role.name)
    : names(a.map(x => x.role?.name ?? (x.brother ? first(x.brother.name) : "")).filter(Boolean));
  const small = role ? (faces.length === 1 ? role.name : faces.length ? plural(faces.length, "person", "people") : null) : null;
  return <div className={`rw-who${faces.length ? "" : " bare"}`}><Faces of={faces} size="md" /><span className="nm">{words}{small && <small>{small}</small>}</span></div>;
}

function RowCard({ task, today, i, fresh, brothers, canTick, onOpen, onTick }: CardProps & { canTick: boolean }) {
  const w = whenLine(task, today), late = isLate(task, today);
  return (
    <li className={`tks-tk rw${late ? " late" : ""}${fresh ? " fresh" : ""}`} style={{ ["--i" as string]: Math.min(i, 8) }}
      id={`ptk-row-${task.id}`} data-fk={`t${task.id}`} data-task={task.id} onClick={cardTap(onOpen)}>
      {canTick && <SwipeStrip />}
      <Stub dueDate={task.dueDate} today={today} />
      <div className="tks-m">
        <button type="button" className="tks-t" onClick={onOpen}>{task.title}</button>
        <p className="rw-when">{w.lead}{task.dueDate && <span className="dt">{late ? ", " : " · "}{w.tail}</span>}{task.notes && <NoteMark />}</p>
      </div>
      <RowWho task={task} brothers={brothers} />
      {canTick
        ? <button type="button" className="tks-ck" data-tick title="Mark done" aria-label={`Mark “${task.title}” done`} onClick={once(onTick)}><Ic name="check" /></button>
        : <span />}
    </li>
  );
}

/** A finished task: who and when, and the way back. */
function DoneRow({ task, i, me, brothers, canToggle, onOpen, onReopen }: { task: Task; i: number; me: Me; brothers: Brother[]; canToggle: boolean; onOpen: () => void; onReopen: () => void }) {
  const by = task.completedById == null ? null : task.completedById === me.selfId ? "You" : brothers.find(b => b.id === task.completedById)?.name;
  const who = task.everyone === "each" ? "You did your part" : by ? first(by) : null;
  return (
    <li className="fin" style={{ ["--i" as string]: Math.min(i, 8) }} data-fk={`f${task.id}`}>
      <span className="d"><Ic name="check" /></span>
      <button type="button" className="tks-t" onClick={onOpen}>{task.title}</button>
      <span className="by">{[who, task.completedAt && localDayOf(task.completedAt)].filter(Boolean).join(" · ")}</span>
      {canToggle && <button type="button" className="tks-lk" onClick={onReopen} aria-label={`Reopen “${task.title}”`}>Reopen</button>}
    </li>
  );
}

/** A vote you've answered (or can only watch): tap another choice to change it; bars once you have. */
function VoteCard({ poll, today, canVote, onVote, onOpen }: {
  poll: Poll; today: Date; canVote: boolean; onVote: (optionId: number) => void; onOpen: () => void;
}) {
  const { closed, mine, reveal, live, lead, pct: pctOf, foot } = voteCardOf(poll, canVote);
  return (
    <div className={`tks-vote${closed ? " closed" : ""}`} id={`ptk-poll-${poll.id}`} data-fk={`v${poll.id}`}>
      <div className="tks-vote-h">
        <button type="button" className="q" onClick={onOpen}>{poll.question}</button>
        <span>{closesTxt(poll, today)} · {poll.totalVotes} of {poll.assigneeCount} voted</span>
      </div>
      <div className="tks-vote-o">
        {poll.options.map(o => {
          const pct = pctOf(o.voteCount);
          return (
            <button key={o.id} type="button" disabled={!live} onClick={() => { if (o.id !== mine) onVote(o.id); }}
              className={`${o.id === mine ? "mine" : ""}${closed && o.id === lead ? " win" : ""}`} aria-pressed={o.id === mine}>
              <i className="fill" style={{ ["--p" as string]: reveal ? pct / 100 : 0 }} />
              <span className="bx"><Ic name="check" /></span>
              <span className="lb">{o.label}</span>
              {reveal && <span className="pct">{pct}%</span>}
            </button>
          );
        })}
      </div>
      <p className="tks-vote-f">{foot}</p>
    </div>
  );
}

// ── motion between two draws of the page ─────────────────────────────────────
/** Measures the page just before React changes it, and slides things into place just after. */
class Settle extends React.Component<{ sig: string; after: () => void; children: React.ReactNode }> {
  getSnapshotBeforeUpdate(prev: { sig: string }): Snap | null { return prev.sig !== this.props.sig ? snap() : null; }
  componentDidUpdate(prev: { sig: string }, _: unknown, was: Snap | null) {
    if (prev.sig === this.props.sig) return;
    this.props.after();
    settle(was, flyingTask());
  }
  render() { return this.props.children; }
}

// ── the page body ────────────────────────────────────────────────────────────
type PageProps = {
  taskList: Task[];
  pollList: Poll[];
  /** False while polls are on their way (or failed): then nothing is claimed about votes. */
  pollsLoaded: boolean;
  brothers: Brother[];
  today: Date;
  me: Me;
  semesterLabel: string | null;
  canManage: boolean;
  canManagePolls: boolean;
  freshId: number | null;
  canVote: (p: Poll) => boolean;
  canComplete: (t: Task) => boolean;
  onNewTask: () => void;
  onNewPoll: () => void;
  onOpenTask: (t: Task) => void;
  onToggleTask: (t: Task) => void;
  onOpenPoll: (p: Poll) => void;
  onVote: (p: Poll, optionId: number) => void;
};

export function PaperTasks({ loading, ...props }: PageProps & {
  /** Tasks, polls or the viewer still on their way: say nothing rather than "nothing yet". */
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="tks-scope" aria-busy="true">
        <div className="tks-wait kick" /><div className="tks-wait greet" /><div className="tks-wait sub" />
        <div className="tks-wait-row"><div className="tks-wait" /><div className="tks-wait" /><div className="tks-wait" /></div>
      </div>
    );
  }
  return props.taskList.length || props.pollList.length ? <TaskList {...props} /> : <DayOne {...props} />;
}

const Greet = () => <h1 className="tks-greet">The <span className="tks-hi" style={{ ["--mark" as string]: "var(--butter)" }}>to-do list.</span></h1>;
const Kick = ({ today, semesterLabel }: Pick<PageProps, "today" | "semesterLabel">) => (
  <span className="tks-kick"><span className="chip">{longD(today).replace(",", " ·")}</span>Tasks{semesterLabel ? ` · ${semesterLabel}` : ""}</span>
);

/** Day one: the page in three pictures and one button, like Fundraising's. */
function DayOne({ today, semesterLabel, canManage, canManagePolls, onNewTask, onNewPoll }: PageProps) {
  const face = (t: string, c: string) => <span className="ptk-av" style={{ ["--av" as string]: `var(--pp-${c})` }}>{t}</span>;
  return (
    <div className="tks-scope">
      <header className="tks-brief">
        <div>
          <Kick today={today} semesterLabel={semesterLabel} />
          <Greet />
          <p className="tks-digest">{canManage
            ? "Write down what needs doing and who’s doing it. It stays here until somebody ticks it off."
            : "Nothing here yet. When an officer gives you something to do, it’s pinned right here."}</p>
        </div>
      </header>
      <section className="tks-d1" aria-label="How tasks work">
        <div><div className="pic" aria-hidden><div className="pn">Book the room</div></div><h2>1 · Write it down</h2><p>What needs doing, and by when.</p></div>
        <div><div className="pic" aria-hidden><div className="hand">{face("AR", "peach")}{face("JP", "sky")}{face("SO", "mint")}</div></div><h2>2 · Hand it to someone</h2><p>One person, a role, or everyone.</p></div>
        <div><div className="pic" aria-hidden><div className="pn b"><span>Book the room</span><i className="tks-stamp">DONE</i></div></div><h2>3 · They tick it off</h2><p>And it leaves the list.</p></div>
      </section>
      {canManage
        ? <div className="tks-d1-go"><button type="button" className="tks-btn" onClick={onNewTask}><Ic name="plus" />Add your first task</button></div>
        : canManagePolls && <div className="tks-d1-go"><button type="button" className="tks-btn" onClick={onNewPoll}><Ic name="bars" />Ask everyone something</button></div>}
    </div>
  );
}

const Sec = ({ k, title, children }: { k: string; title: string; children: React.ReactNode }) => (
  <div className="tks-sec" data-fk={`s-${k}`}><h2 id={`tks-h-${k}`}>{title}</h2><span className="rule" />{children}</div>
);
const Tally = ({ n, late }: { n: number; late: number }) => <>{n} to do{late > 0 && <> · <span className="late">{late} late</span></>}</>;

/** Notes shown before "Show all", and finished tasks likewise. */
const NOTES_SHOWN = 4, FIN_SHOWN = 3;

function TaskList({
  taskList, pollList, pollsLoaded, brothers, today, me, semesterLabel, canManage, canManagePolls, freshId,
  canVote, canComplete, onNewTask, onNewPoll, onOpenTask, onToggleTask, onOpenPoll, onVote,
}: PageProps) {
  const [allMine, setAllMine] = useState(false);
  const [allDone, setAllDone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const { mine, rest, done } = useMemo(() => yoursAndRest(taskList, me), [taskList, me]);
  const { asks, rest: votes } = useMemo(() => votesOf(pollList, canManagePolls, me), [pollList, canManagePolls, me]);
  const lateMine = lateCount(mine, today), lateRest = lateCount(rest, today);

  // The notes' width only ever settles narrower, so finishing one never resizes the others.
  const want = Math.min(4, Math.max(3, mine.length));
  const [cols, setCols] = useState(want);
  if (want > cols) setCols(want);

  // A task just saved must be on show, even past the fold of "Show all".
  if (freshId != null && !allMine && mine.findIndex(t => t.id === freshId) >= NOTES_SHOWN) setAllMine(true);
  const shown = allMine ? mine : mine.slice(0, NOTES_SHOWN);
  const fins = allDone ? done : done.slice(0, FIN_SHOWN);

  // Ticking by keyboard takes the button away; put focus on the next one along.
  const focusNext = useRef<string[]>([]);
  function refocus() {
    const ids = focusNext.current;
    focusNext.current = [];
    if (!ids.length || (document.activeElement && document.activeElement !== document.body)) return;
    for (const id of ids) {
      const b = document.getElementById(id)?.querySelector<HTMLElement>("[data-tick]");
      if (b) { b.focus({ preventScroll: true }); return; }
    }
  }

  function tick(t: Task, swiped = false) {
    const li = document.getElementById(`ptk-row-${t.id}`);
    const copy = li && lift(li);
    if (li?.contains(document.activeElement)) focusNext.current = [li.nextElementSibling?.id, li.previousElementSibling?.id].filter((x): x is string => !!x);
    holdNext(!copy ? 0 : swiped ? 60 : li.classList.contains("nt") ? 480 : 240);
    onToggleTask(t);
    goodbye(copy, swiped);
  }
  function cast(p: Poll, optionId: number, el: HTMLElement) {
    const card = el.closest<HTMLElement>(".tks-ballot");
    el.classList.add("picked");
    const copy = card && lift(card);
    holdNext(copy ? 480 : 0);
    onVote(p, optionId);
    goodbye(copy);
  }

  const swipeTick = useRef<(id: number) => void>(() => {});
  useEffect(() => { swipeTick.current = id => { const t = taskList.find(x => x.id === id); if (t && t.status !== "done") tick(t, true); }; });
  useEffect(() => rootRef.current ? listenForSwipes(rootRef.current, id => swipeTick.current(id)) : undefined, []);

  // A task just added from the sheet flies to its place (task-fly.ts); any other
  // freshly saved one is brought into view and ringed once.
  useEffect(() => {
    if (freshId == null) return;
    const raf = window.requestAnimationFrame(() => {
      const li = document.getElementById(`ptk-row-${freshId}`);
      if (takeTaskFlight(freshId, li)) return;
      li?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [freshId]);

  // Anything that moves things on the page: which cards there are, in what order.
  const sig = [cols, shown.map(t => t.id), asks.map(p => `a${p.id}`), rest.map(t => t.id), votes.map(p => p.id), fins.map(t => t.id), mine.length, done.length > 0].join("|");

  const openVotes = votes.filter(p => p.status === "open").length;
  const card = (t: Task, i: number) => ({
    task: t, today, i, brothers, fresh: freshId === t.id, onOpen: () => onOpenTask(t), onTick: () => tick(t),
  });

  return (
    <Settle sig={sig} after={refocus}>
      <div className="tks-scope" id="tks-list" ref={rootRef}
        // A double-click on a tick lands its second press on whatever slid in; don't select its words.
        onMouseDown={e => { if (e.detail > 1) e.preventDefault(); }}>
        <header className="tks-brief">
          <div>
            <Kick today={today} semesterLabel={semesterLabel} />
            <Greet />
            <div className="tks-digest">
              <span className="aichip"><Ic name="spark" />Digest</span>
              <p data-fk="digest" aria-live="polite">
                {mine.length ? (
                  <><b>{plural(mine.length, "task")} {mine.length === 1 ? "is" : "are"} yours</b>{lateMine > 0 && <>, <b className="late">{lateMine} late</b></>}
                    {asks.length > 0 && <>, and <b className="ask">{asks.length === 1 ? "one vote needs" : `${asks.length} votes need`} you</b></>}.</>
                ) : asks.length ? (
                  <><b className="ask">{asks.length === 1 ? "One vote is" : `${asks.length} votes are`} waiting on you</b>. No tasks besides that.</>
                ) : <b>{pollsLoaded ? "Nothing needs you right now." : "No tasks are waiting on you."}</b>}
                {rest.length > 0
                  ? <>{" "}Everyone else has <b>{rest.length}</b>{lateRest > 0 ? <>, <b className="late">{lateRest} late</b></> : ", all on time"}.</>
                  : done.some(t => t.completedById !== me.selfId && t.everyone !== "each") ? " Everyone else’s tasks are done." : null}
              </p>
            </div>
          </div>
          {(canManage || canManagePolls) && (
            <div className="tks-head-btns">
              {canManage && <button type="button" className="tks-btn" onClick={onNewTask}><Ic name="plus" />New task</button>}
              {canManagePolls && <button type="button" className="tks-btn ghost" onClick={onNewPoll}><Ic name="bars" />New poll</button>}
            </div>
          )}
        </header>

        {(mine.length > 0 || asks.length > 0) && (
          <>
            <Sec k="yours" title="Yours">
              {mine.length > NOTES_SHOWN
                ? <button type="button" className="tks-lk" aria-expanded={allMine} onClick={() => setAllMine(!allMine)}>{allMine ? "Show fewer" : `Show all ${mine.length}`}</button>
                : <span className="cnt">{mine.length > 0 && <Tally n={mine.length} late={lateMine} />}{asks.length > 0 && <>{mine.length > 0 && " · "}<span className="ask">{plural(asks.length, "vote")}</span></>}</span>}
            </Sec>
            <div className="tks-yours">
              {mine.length > 0 && (
                <ul className="tks-notes" aria-labelledby="tks-h-yours" style={{ ["--cols" as string]: cols }}>
                  {shown.map((t, i) => <NoteCard key={t.id} {...card(t, i)} me={me} />)}
                </ul>
              )}
              {asks.map((p, i) => <BallotCard key={p.id} poll={p} today={today} i={shown.length + i} onVote={(id, el) => cast(p, id, el)} onOpen={() => onOpenPoll(p)} />)}
            </div>
          </>
        )}

        {rest.length > 0 && (
          <>
            <Sec k="rest" title="Everyone else’s"><span className="cnt"><Tally n={rest.length} late={lateRest} /></span></Sec>
            <ul className="tks-rows" aria-labelledby="tks-h-rest">
              {rest.map((t, i) => <RowCard key={t.id} {...card(t, i)} canTick={canComplete(t)} />)}
            </ul>
          </>
        )}

        {votes.length > 0 && (
          <>
            <Sec k="votes" title="Votes"><span className="cnt">{openVotes ? `${openVotes} open` : "Decided"}</span></Sec>
            <div className="tks-votes">
              {votes.map(p => <VoteCard key={p.id} poll={p} today={today} canVote={canVote(p)} onVote={id => onVote(p, id)} onOpen={() => onOpenPoll(p)} />)}
            </div>
          </>
        )}

        {done.length > 0 && (
          <>
            <Sec k="done" title="Finished">
              {done.length > FIN_SHOWN
                ? <button type="button" className="tks-lk" aria-expanded={allDone} onClick={() => setAllDone(!allDone)}>{allDone ? "Show fewer" : `Show all ${done.length}`}</button>
                : <span className="cnt">{done.length} done</span>}
            </Sec>
            <ul className="tks-fins" aria-labelledby="tks-h-done" data-fk="fins">
              {fins.map((t, i) => <DoneRow key={t.id} task={t} i={i} me={me} brothers={brothers} canToggle={canComplete(t)} onOpen={() => onOpenTask(t)} onReopen={() => onToggleTask(t)} />)}
            </ul>
          </>
        )}
      </div>
    </Settle>
  );
}

// ── ballot sheet ─────────────────────────────────────────────────────────────
export function PaperBallot({ poll, today, brothers, canManage, canVote, onVote, onClosePoll, onReopen, onEdit, onDelete, onDone }: {
  poll: Poll;
  today: Date;
  brothers: Brother[];
  canManage: boolean;
  canVote: boolean;
  onVote: (optionId: number) => Promise<void>;
  onClosePoll: () => void;
  onReopen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  const closed = poll.status === "closed";
  const mv = poll.myVoteOptionId;
  const tot = poll.totalVotes;
  const [pick, setPick] = useState<number | null>(mv);
  const [peek, setPeek] = useState(false);
  const [change, setChange] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [casting, setCasting] = useState(false);
  const castRef = useRef<HTMLButtonElement>(null);

  const ballot = !closed && canVote && (mv == null || change) && !peek;
  const counted = poll.options.every(o => o.voteCount != null);
  const lead = leaderOf(poll);

  const whoLabel = ballotWho(poll, brothers.length);

  async function cast() {
    if (pick == null || casting) return;
    setCasting(true);
    const r = castRef.current?.getBoundingClientRect();
    try {
      await onVote(pick);
      if (r) burst(r.left + r.width / 2, r.top);
      setChange(false); setPeek(false);
    } catch { /* the page surfaces the error */ }
    setCasting(false);
  }

  const pending = poll.pendingVoters ?? [];
  return (
    <div className="ptk-pl-wrap">
      <div className="ptk-pl">
        {closed && <span className="ptk-rubber">Decided</span>}
        <p className="ptk-kick">{closed ? "Final results" : "Ballot"} · {whoLabel} · anonymous</p>
        <h3 className="ptk-pl-q">{poll.question}</h3>
        <p className="ptk-pl-sub">{ballotSub(poll, today)}</p>

        {ballot ? (
          <>
            <div className="ptk-pl-opts" role="radiogroup" aria-label="Your vote">
              {poll.options.map(o => (
                <label key={o.id} className="ptk-pl-o">
                  <input type="radio" name="ptk-pick" checked={pick === o.id} onChange={() => setPick(o.id)} />
                  <span className="bx"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg></span>
                  <span className="nm">{o.label}</span><span />
                </label>
              ))}
            </div>
            <div className="ptk-seal">
              <Ic name="lock" />
              <span>{mv == null
                ? `${tot} sealed so far. Counts open up to you once you vote — nobody sees who picked what.`
                : "Changing your vote replaces the old one."}</span>
              {mv == null && canManage && counted && <button type="button" className="ptk-link" onClick={() => setPeek(true)}>Peek <Ic name="arrow-r" /></button>}
            </div>
          </>
        ) : counted ? (
          <>
            <div className="ptk-pl-opts">
              {poll.options.map(o => {
                const c = o.voteCount ?? 0;
                const w = tot ? (c / tot) * 100 : 0;
                return (
                  <div key={o.id} className={`ptk-pl-o res${o.id === lead ? " win" : ""}`} style={{ ["--w" as string]: w }}>
                    <span className="nm">{o.label}
                      {o.id === mv && <span className="tg mv">your vote</span>}
                      {o.id === lead && <span className="tg ld">{closed ? "won" : "leading"}</span>}
                    </span>
                    <span className="v"><b>{c}</b>{Math.round(w)}%</span>
                  </div>
                );
              })}
            </div>
            {peek && mv == null && !closed && (
              <div className="ptk-seal"><Ic name="lock" /><span>You’re peeking as an officer — voters still see a sealed ballot.</span>
                {canVote && <button type="button" className="ptk-link" onClick={() => setPeek(false)}>Back to the ballot</button>}
              </div>
            )}
          </>
        ) : (
          <div className="ptk-seal"><Ic name="lock" /><span>{canVote ? "Your vote is in. Counting it now." : "You’re not on this ballot — results open up when it closes."}</span></div>
        )}

        {!closed && canManage && pending.length > 0 && (
          <div className="ptk-pl-who">
            <p className="k">Not voted yet</p>
            <div className="row2">
              <span className="stk">{pending.slice(0, 5).map(v => <PAvatar key={v.brotherId} id={v.brotherId} name={v.name} url={v.avatarUrl} size="sm" />)}</span>
              <span>{pendingLine(pending)}</span>
            </div>
          </div>
        )}
      </div>

      <div className="ptk-foot">
        {confirm ? (
          <div className="ptk-confirm">Close now? Voting stops and the results become final.
            <span className="sp">
              <button type="button" className="ptk-btn soft sm" onClick={() => setConfirm(false)}>Keep open</button>
              <button type="button" className="ptk-btn sm" onClick={() => { setConfirm(false); onClosePoll(); }}>Close poll</button>
            </span>
          </div>
        ) : (
          <>
            {canManage ? (
              <span className="ptk-mgmt">
                {closed
                  ? <button type="button" className="ptk-btn soft sm" onClick={onReopen}>Reopen</button>
                  : <button type="button" className="ptk-btn soft sm" onClick={() => setConfirm(true)}>Close poll</button>}
                <button type="button" className="ptk-ib" aria-label="Edit poll" title="Edit poll" onClick={onEdit}><Ic name="pencil" /></button>
                <button type="button" className="ptk-ib del" aria-label="Delete poll" title="Delete poll" onClick={onDelete}><Ic name="trash" /></button>
              </span>
            ) : <span />}
            <span className="sp">
              {ballot ? (
                <button type="button" ref={castRef} className="ptk-btn" disabled={pick == null || casting} onClick={cast}>
                  <Ic name="check" />{casting ? "Casting…" : mv == null ? "Cast ballot" : "Change vote"}
                </button>
              ) : (
                <>
                  {!closed && canVote && mv != null && <button type="button" className="ptk-btn soft" onClick={() => { setPick(mv); setChange(true); setPeek(false); }}>Change vote</button>}
                  <button type="button" className="ptk-btn" onClick={onDone}>Done</button>
                </>
              )}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
