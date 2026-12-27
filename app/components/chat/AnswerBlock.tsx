"use client";

// The hybrid answer — a serif verdict sentence carrying the headline number,
// then tappable result rows, the server-derived Sources chips, follow-up
// chips, and the Helpful? feedback pair. Everything the model wrote renders
// as escaped text (React text nodes); the only markup honored is the single
// *emphasis* span in the verdict, parsed here — never injected as HTML.

import { useState, type CSSProperties } from "react";

import { IcArrow, IcChev, IcAsk, IcPlus, IcThumbDown, IcThumbUp, KindGlyph } from "./icons";
import { ShapeBlock, isKnownShape } from "./shapes";
import { PlanBlock, isPlanRows } from "./shapes/Plan";
import { DrawerBlock, isDrawerRows } from "./shapes/Drawers";
import { CitationChips } from "./CitationChips";
import { GuideLink } from "./GuideLink";
import type { ChatGuide } from "@/lib/api-types";
import { answerTone } from "./tone";
import { AREA_TILE, AreaGlyph } from "./area-glyphs";
import { initialsOf, rowAction, type AnswerCitation, type AnswerData, type AnswerRow, type AskBack, type AskBackQuestion, type LedgerStep } from "./types";
import { EventStub, TurnoutStrip, eventState, titleWithoutDate } from "./EventBits";

/**
 * Words fade in one after another into the space the working line's placeholder
 * was holding. Still React text — the delay is the only thing added.
 */
function Words({ text, from }: { text: string; from: number }) {
  return (
    <>
      {text.split(/(\s+)/).map((w, i) => (!w || /^\s+$/.test(w)
        ? w
        : <span key={i} className="vw" style={{ animationDelay: `${Math.min(from + i, 40) * 14}ms` }}>{w}</span>))}
    </>
  );
}

/**
 * The verdict sentence. `settle`: it is already on screen as the streamed draft
 * (see DraftVerdict), so it doesn't fade in word by word a second time — it
 * only firms up from the draft's muted ink.
 */
export function Verdict({ text, settle }: { text: string; settle?: boolean }) {
  const m = /\*([^*]+)\*/.exec(text);
  if (settle) {
    return (
      <p className="verdict settle">
        {m && m.index !== undefined
          ? <>{text.slice(0, m.index)}<em>{m[1]}</em>{text.slice(m.index + m[0].length).replace(/\*/g, "")}</>
          : text.replace(/\*/g, "")}
      </p>
    );
  }
  if (!m || m.index === undefined) return <p className="verdict"><Words text={text.replace(/\*/g, "")} from={0} /></p>;
  const before = text.slice(0, m.index);
  const after = text.slice(m.index + m[0].length).replace(/\*/g, "");
  const n = (t: string) => t.split(/(\s+)/).length;
  return (
    <p className="verdict">
      <Words text={before} from={0} /><em><Words text={m[1]} from={n(before)} /></em><Words text={after} from={n(before) + n(m[1])} />
    </p>
  );
}

/**
 * The glyph key for a row: its screen label when it has one (advisory rows
 * carry a destination but no meaningful `kind`), else its kind. Lowercased
 * because KindGlyph's cases are the lowercase screen names.
 */
function glyphKind(row: AnswerRow): string {
  if (row.screen && row.kind === "generic") return row.screen.label.toLowerCase();
  return row.kind;
}

const COUNTS_ONLY = /^[\s\d·•,|/%-]*(attended|present|absent|excused|logged|of)[\s\w·•,|/%-]*$/i;

function ResultRow({ row, selected, onAsk, onPeek, onNav, onIdea }: {
  row: AnswerRow;
  selected: boolean;
  onAsk: (q: string) => void;
  onPeek: (row: AnswerRow) => void;
  onNav: (row: AnswerRow) => void;
  onIdea: (row: AnswerRow) => void;
}) {
  // A row the server could identify opens its record; a suggested event opens
  // the idea panel that can schedule it; one that names a screen navigates
  // there; one that's none of those falls back to the model's follow-up
  // question. The affordance says which — a chevron opens a record on the spot,
  // a plus drafts the event here, an arrow leaves for a screen, the spark spends
  // a turn asking — and a row that resolved to none of them (an ambiguous name,
  // say) renders inert rather than looking identical to its neighbours and then
  // swallowing the tap.
  const action = rowAction(row);
  const ev = row.kind === "event" || row.ref?.type === "event" ? row.event : undefined;
  const state = ev ? eventState(ev.date, ev.turnout) : null;
  const t = ev?.turnout;
  const turnoutTotal = t ? t.attended + t.absent + t.excused : 0;
  const title = ev ? titleWithoutDate(row.title) : row.title;
  // The strip already says what "8 attended · 1 absent" says; any other subtitle stays.
  const restates = row.subtitle && (
    (state === "logged" && COUNTS_ONLY.test(row.subtitle)) ||
    ((state === "unlogged" || state === "upcoming") && /no attendance|not (been )?logged|nothing logged|upcoming/i.test(row.subtitle))
  );
  const subtitle = restates ? undefined : row.subtitle;
  return (
    <button
      type="button"
      className={`res${selected ? " sel" : ""}${action ? "" : " inert"}${action === "idea" ? " idea" : ""}${ev ? " ev-row" : ""}`}
      disabled={!action}
      onClick={() => {
        if (action === "peek") onPeek(row);
        else if (action === "idea") onIdea(row);
        else if (action === "nav") onNav(row);
        else if (action === "ask") onAsk(row.ask!);
      }}
    >
      {ev && state
        ? <EventStub date={ev.date} state={state} />
        : row.kind === "person"
        ? <span className="av">{initialsOf(row.title)}</span>
        // An advisory row's glyph comes from the screen it points at, not its
        // kind — the model has no reason to pick a kind for a recommendation,
        // so keying off it leaves a column of identical dots. KindGlyph already
        // understands screen-ish names (treasury, roster, timeline).
        : <span className="glyph" data-kind={glyphKind(row)}><KindGlyph kind={glyphKind(row)} /></span>}
      <span className="rb">
        <span className="t">{title}</span>
        {state === "logged" && t && <TurnoutStrip t={t} />}
        {state === "unlogged" && <span className="ev-note missing">No attendance logged</span>}
        {state === "upcoming" && <span className="ev-note soon">Coming up</span>}
        {subtitle && <span className="s">{subtitle}</span>}
      </span>
      {state === "logged" && t && row.value === String(t.attended)
        ? <span className="val ev-val">{t.attended}<small>/{turnoutTotal}</small></span>
        : state === "unlogged" || state === "upcoming"
        // A figure the model wrote for a meeting with nothing logged is noise
        // ("No attendance logged yet" as a value); the note above says it.
        ? null
        : row.value && <span className="val">{row.value}</span>}
      <span className={`chev${action === "ask" ? " ask" : ""}${action === "idea" ? " plus" : ""}`}>
        {action === "peek" && <IcChev />}
        {action === "idea" && <IcPlus />}
        {action === "nav" && <IcArrow />}
        {action === "ask" && <IcAsk size={14} />}
      </span>
    </button>
  );
}

/** Selected chips per question, keyed by the question's index in the block. */
type AskBackPicks = Record<number, string[]>;

/**
 * Fold the staged picks into one reply. Questions the user left alone are
 * omitted entirely rather than sent empty — an unanswered question is not the
 * same claim as "no constraints", and the model should be free to work without
 * it. Each answered question carries its own text so a two-question reply can't
 * arrive as a bare list of chips with nothing saying which asked what.
 */
function composeReply(questions: AskBackQuestion[], picks: AskBackPicks): string {
  return questions
    .map((q, i) => {
      const chosen = picks[i] ?? [];
      return chosen.length > 0 ? `${q.question} ${chosen.join(", ")}` : "";
    })
    .filter(Boolean)
    .join(" ");
}

/**
 * The answer's questions back to the user, with likely replies as chips.
 *
 * The unit of a reply is the BLOCK, not the question. When the model asks two
 * things ("optimize for what?" AND "what constraints?") they are one request,
 * so a tap on the first must not fire a turn that throws the second away
 * unanswered — the user gets to answer both and send once. Within a question,
 * `select` decides what a tap means: "one" swaps the choice (they're
 * alternatives), "many" toggles it (they stack).
 *
 * The exception is a lone question, which still sends on the first tap: with
 * nothing else to answer, a Continue would be pure ceremony, and that single
 * tap is the common case this surface was built around.
 */
function AskBackBlock({ askback, onAsk }: { askback: AskBack; onAsk: (q: string) => void }) {
  const [picks, setPicks] = useState<AskBackPicks>({});
  const questions = askback.questions;
  // One question with no second thing to answer stays a single tap.
  const instant = questions.length === 1 && questions[0].select !== "many";
  const staged = Object.values(picks).some(v => v.length > 0);

  const tap = (qi: number, q: AskBackQuestion, chip: string) => {
    if (instant) { onAsk(`${q.question} ${chip}`); return; }
    setPicks(prev => {
      const cur = prev[qi] ?? [];
      if (q.select === "many") {
        return { ...prev, [qi]: cur.includes(chip) ? cur.filter(c => c !== chip) : [...cur, chip] };
      }
      // Exclusive: a second pick replaces the first, and re-tapping the
      // current one clears it, so a mis-tap is recoverable without a reload.
      return { ...prev, [qi]: cur[0] === chip ? [] : [chip] };
    });
  };

  return (
    <div className="askback in in-4">
      {askback.lead && <p className="ab-lead">{askback.lead}</p>}
      {questions.map((q, qi) => (
        <div className="ab-q" key={`${q.question}-${qi}`}>
          <span className="ab-qt">{q.question}{q.people && instant && <small>Tap to ask</small>}</span>
          {q.areas && q.areas.length === q.chips.length && !q.people ? (
            // Every chip is an area of the chapter: a tile each, showing what
            // picking it gets back. The tap sends the chip's own text.
            <div className="ab-areas">
              {q.areas.map((area, ai) => {
                const chip = q.chips[ai];
                const on = !instant && (picks[qi] ?? []).includes(chip);
                const tile = AREA_TILE[area];
                return (
                  <button
                    key={`${area}-${ai}`}
                    type="button"
                    className={`ab-area${on ? " on" : ""}`}
                    style={{ ["--c" as string]: tile.tone, ["--ci" as string]: tile.ink } as CSSProperties}
                    aria-pressed={instant ? undefined : on}
                    onClick={() => tap(qi, q, chip)}
                  >
                    <span className="g"><AreaGlyph area={area} /></span>
                    <b>{chip}</b>
                    <span className="ln">{tile.line}</span>
                    <svg className="sk" viewBox="0 0 80 26" preserveAspectRatio="xMinYMid meet" aria-hidden>{tile.sketch}</svg>
                  </button>
                );
              })}
            </div>
          ) : q.people && q.people.length === q.chips.length ? (
            // Every chip is a member: draw who each one is. The tap still sends
            // the chip's own text, exactly as the plain chip would.
            <div className="ab-people">
              {q.people.map((p, pi) => {
                const chip = q.chips[pi];
                const on = !instant && (picks[qi] ?? []).includes(chip);
                return (
                  <button
                    key={`${p.ref.id}`}
                    type="button"
                    className={`ab-who${on ? " on" : ""}`}
                    aria-pressed={instant ? undefined : on}
                    onClick={() => tap(qi, q, chip)}
                  >
                    <span className="av">{initialsOf(p.name)}</span>
                    <span className="nm">{p.name}</span>
                    <span className="rl">{p.role || "Member"}</span>
                    <span className="facts">
                      {p.facts.map(f => <span key={f.label} className={f.diff ? "diff" : undefined}>{f.label}</span>)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
          <div className="chiprow">
            {q.chips.map(c => {
              const on = !instant && (picks[qi] ?? []).includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  className={`chip${on ? " on" : ""}`}
                  aria-pressed={instant ? undefined : on}
                  onClick={() => tap(qi, q, c)}
                >
                  {c}
                </button>
              );
            })}
          </div>
          )}
        </div>
      ))}
      {/* One send for the whole block, and only once there's something to send —
          so an untouched ask-back still reads as chips, not as a form. */}
      {!instant && staged && (
        <div className="ab-send">
          <button type="button" className="chip send" onClick={() => onAsk(composeReply(questions, picks))}>
            Continue<IcArrow />
          </button>
        </div>
      )}
    </div>
  );
}

export function SourcesRow({ sources }: { sources: string[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="sources">
      <span className="lbl">From</span>
      {sources.map(s => <span key={s} className="src"><i />{s}</span>)}
    </div>
  );
}

export function FeedbackRow({ value, onFeedback }: {
  value?: "up" | "down";
  onFeedback: (v: "up" | "down") => void;
}) {
  return (
    <div className="feedback">
      <button type="button" className={`fbtn${value === "up" ? " on" : ""}`} aria-label="Helpful" onClick={() => onFeedback("up")}>
        <IcThumbUp />
      </button>
      <button type="button" className={`fbtn${value === "down" ? " on" : ""}`} aria-label="Not helpful" onClick={() => onFeedback("down")}>
        <IcThumbDown />
      </button>
    </div>
  );
}

/**
 * The verdict streamed ahead of the rows (`verdict_draft`), in the spot the
 * answer's verdict will take, muted because the server hasn't confirmed it.
 * The rows' placeholder stays beneath it.
 */
export function DraftVerdict({ text }: { text: string }) {
  return (
    <div className="answer t-now draft" aria-busy="true">
      <Verdict text={text} />
    </div>
  );
}

export function AnswerBlock({ answer, steps, selectedRow, feedback, settleVerdict, onAsk, onPeek, onNav, onIdea, onFeedback, onCite, guide }: {
  answer: AnswerData;
  /** The verdict was already shown as the draft: don't animate it in again. */
  settleVerdict?: boolean;
  steps: LedgerStep[];
  /** Index of the keyboard-selected row, or -1. */
  selectedRow: number;
  feedback?: "up" | "down";
  onAsk: (q: string) => void;
  onPeek: (row: AnswerRow) => void;
  onNav: (row: AnswerRow) => void;
  onIdea: (row: AnswerRow) => void;
  onFeedback: (v: "up" | "down") => void;
  /** Open the passage behind a citation chip. */
  onCite: (c: AnswerCitation) => void;
  /** The help article behind a how-to, linked above the footing. */
  guide?: ChatGuide;
}) {
  // A cited row carries its file passages on a line of their own beneath it —
  // a sibling, because the row itself is a button. Uncited rows render exactly
  // as before, so shapes and the row list keep their structure.
  const renderRow = (r: AnswerRow, i: number) => {
    const row = <ResultRow key={`${r.title}-${i}`} row={r} selected={i === selectedRow} onAsk={onAsk} onPeek={onPeek} onNav={onNav} onIdea={onIdea} />;
    if (!r.citations?.length) return row;
    return (
      <div key={`${r.title}-${i}`} className="res-wrap">
        {row}
        <CitationChips citations={r.citations} onOpen={onCite} className="row-cites" />
      </div>
    );
  };
  // One dispatcher for anything a shape draws over a row — the same precedence
  // a ResultRow's own click uses.
  const act = (row: AnswerRow) => {
    const action = rowAction(row);
    if (action === "peek") onPeek(row);
    else if (action === "idea") onIdea(row);
    else if (action === "nav") onNav(row);
    else if (action === "ask") onAsk(row.ask!);
  };
  const shape = isKnownShape(answer.shape) ? answer.shape : null;
  const cited = answer.rows.some(r => r.citations?.length);
  const consulted = new Set(steps.filter(s => !s.provisional && s.status === "done").map(s => s.source ?? s.verb));
  return (
    <div className={`answer t-${answerTone(answer)}`}>
      <Verdict text={answer.verdict} settle={settleVerdict} />
      <CitationChips citations={answer.citations} onOpen={onCite} className="verdict-cites in in-2" />
      {shape && <ShapeBlock shape={shape} rows={answer.rows} h={{ selectedRow, act, onPeek, onAsk, onIdea }} renderRow={renderRow} />}
      {/* No server shape: two forms are decided here, from rows that already
          arrive — tiered advice as a game plan, mixed kinds filed by drawer.
          Rows carrying file citations keep the plain list (and their chips). */}
      {!shape && !cited && isPlanRows(answer.rows) && <PlanBlock rows={answer.rows} h={{ selectedRow, act, onPeek }} />}
      {!shape && !cited && !isPlanRows(answer.rows) && isDrawerRows(answer.rows) && <DrawerBlock rows={answer.rows} renderRow={renderRow} />}
      {!shape && (cited || (!isPlanRows(answer.rows) && !isDrawerRows(answer.rows))) && answer.rows.length > 0 && (
        <div className="reslist in in-3">
          {answer.rows.map(renderRow)}
        </div>
      )}
      {answer.askback && <AskBackBlock askback={answer.askback} onAsk={onAsk} />}
      {/* The footing: where it came from, was it useful, what to ask next —
          the same strip under every answer, whatever its body. */}
      <div className="in in-4 foot">
        {guide && <GuideLink guide={guide} />}
        <div className="footing">
          {/* The working line's chips already name what was read; the
              server's list earns its row only when it adds to them (a file
              the answer quotes, say). */}
          {answer.sources.some(s => !consulted.has(s)) && <SourcesRow sources={answer.sources} />}
          <FeedbackRow value={feedback} onFeedback={onFeedback} />
        </div>
        {!answer.askback && answer.follows.length > 0 && (
          <div className="follows">
            {answer.follows.map(f => (
              <button key={f.label} type="button" className="chip next" onClick={() => onAsk(f.ask)}>
                {/* The tile is desktop-only (chat/spotlight-desk.css); the phone keeps the arrow chip. */}
                <span className="tile" aria-hidden><IcAsk /></span>
                <IcArrow />{f.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
