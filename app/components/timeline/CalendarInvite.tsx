"use client";
import { useEffect, useState } from "react";
import { requestJson } from "../../lib/api";
import { AddToCalendarDialog, AppleGlyph, GoogleGlyph, prefetchSubscription, readAdded, useMemberSubscription, type PreviewEntry, type Provider } from "./CalendarSubscription";
import "./calendar-invite.css";
import { orgSlugFromPath } from "@/lib/org-paths";

/** The org segment of the current URL (`/<slug>/…`). */
function currentSlug() { return typeof window === "undefined" ? "" : orgSlugFromPath(window.location.pathname) ?? ""; }
const dismissedKey = (slug: string) => `chaptos:calendar-invite-dismissed:${slug}`;
function readDismissed(slug: string) { try { return localStorage.getItem(dismissedKey(slug)) !== null; } catch { return false; } }

/** Whether members can subscribe right now. `null` while unknown; never the URL. */
export function useCalendarLive(enabled = true) {
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    requestJson<{ live: boolean }>("/api/calendar/subscription?summary=1")
      .then(r => { if (!cancelled) setLive(r.live); })
      .catch(() => { if (!cancelled) setLive(false); });
    return () => { cancelled = true; };
  }, [enabled]);
  return live;
}

/**
 * Dashboard invite: "Get chapter events in your own calendar". Shown once the
 * feed is live, to anyone who hasn't marked it added or said "Not now" in this
 * browser. It sits near the top, so it's also what a newly approved member sees
 * on their first visit, without a second wall after SemesterGate's.
 */
export function CalendarInviteCard() {
  const [slug, setSlug] = useState("");
  const [eligible, setEligible] = useState(false);
  const [open, setOpen] = useState<Provider | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const s = currentSlug();
    setSlug(s);
    setEligible(Boolean(s) && !readAdded(s) && !readDismissed(s));
  }, []);
  const live = useCalendarLive(eligible);
  useEffect(() => { if (live) void prefetchSubscription().catch(() => {}); }, [live]);
  if (!eligible || !live) return null;

  function dismiss() {
    try { localStorage.setItem(dismissedKey(slug), new Date().toISOString()); } catch { /* hide for this visit anyway */ }
    // Fade, then close the gap (calendar-invite.css), then unmount.
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still) { setEligible(false); return; }
    setLeaving(true);
    window.setTimeout(() => setEligible(false), 560);
  }
  return (
    <>
      <div className={`cal-invite-wrap${leaving ? " leaving" : ""}`}>
        <section className="cal-invite" aria-labelledby="cal-invite-title">
          <InviteWeek />
          <div className="cal-invite-copy">
            <h3 id="cal-invite-title">Get chapter events in your own calendar</h3>
            <p>Meetings and deadlines show up in Google or Apple Calendar and stay up to date on their own. It takes about a minute.</p>
            <div className="cal-invite-actions">
              <button type="button" className="cal-invite-go" onClick={() => setOpen("google")}><GoogleGlyph />Google Calendar</button>
              <button type="button" className="cal-invite-go apple" onClick={() => setOpen("apple")}><AppleGlyph />Apple Calendar</button>
              <button type="button" className="cal-invite-later" onClick={dismiss}>Not now</button>
            </div>
          </div>
        </section>
      </div>
      {open && <AddToCalendarDialog provider={open} onClose={() => { setOpen(null); if (readAdded(slug)) setEligible(false); }} />}
    </>
  );
}

// ── The picture: a week of "your calendar" with the chapter's events in it ───
// Grey blocks stand in for the member's own week (decoration, never data). The
// coloured ones are the feed's real next entries, so the card can't promise an
// event the calendar won't get. With no preview yet they draw unlabelled.

const WEEK_DAYS = 6;
/** Fixed stand-ins for "your stuff", as [top%, bottom%] per column. */
const YOURS: [number, number][][] = [[[8, 26], [52, 70]], [[18, 44]], [[10, 30]], [[26, 48], [66, 82]], [[38, 58]], [[70, 86]]];
const TONES = ["sky", "mint", "lilac"] as const;
const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromKey = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };

type Block = { day: number; top: number; height: number; tone: string; title: string; when: string };

/** Lay preview entries onto a six-day window: from today, or from the first entry when it's further out. */
function layout(preview: PreviewEntry[], today: Date): { start: Date; blocks: Block[] } {
  const dayOf = (e: PreviewEntry) => e.schedule.kind === "allDay" ? e.schedule.start : localKey(new Date(e.schedule.start));
  const todayKey = localKey(today);
  const first = preview.map(dayOf).sort()[0];
  const startKey = first && fromKey(first).getTime() - fromKey(todayKey).getTime() >= WEEK_DAYS * 864e5 ? first : todayKey;
  const start = fromKey(startKey);
  let tone = 0;
  const blocks = preview.flatMap((e): Block[] => {
    const day = Math.round((fromKey(dayOf(e)).getTime() - start.getTime()) / 864e5);
    if (day < 0 || day >= WEEK_DAYS) return [];
    if (e.schedule.kind === "allDay" || e.deadline) {
      return [{ day, top: 2, height: 28, tone: "peach", title: e.title, when: e.deadline ? "Due" : "All day" }];
    }
    const at = new Date(e.schedule.start);
    // 7am–10pm fills the column; anything outside clamps to its ends.
    const top = Math.min(54, Math.max(4, ((at.getHours() + at.getMinutes() / 60 - 7) / 15) * 100));
    const when = e.timeUnconfirmed ? "" : at.toLocaleTimeString(undefined, { hour: "numeric", minute: at.getMinutes() ? "2-digit" : undefined });
    return [{ day, top, height: 44, tone: TONES[tone++ % TONES.length], title: e.title, when }];
  });
  return { start, blocks };
}

function InviteWeek() {
  const { data } = useMemberSubscription();
  const today = new Date();
  const { start, blocks } = layout(data?.preview ?? [], today);
  const todayKey = localKey(today);
  let drop = 0;
  return (
    <div className="cal-invite-art" aria-hidden>
      <div className="cal-wk">
        <span className="tape" />
        <div className="cal-wk-h">
          <b>Your calendar</b>
          <span className="cal-wk-key"><span className="c"><i />Chapter</span><span className="y"><i />Yours</span></span>
        </div>
        <div className="cal-wk-g">
          {Array.from({ length: WEEK_DAYS }, (_, i) => {
            const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
            return (
              <div key={i}>
                <div className={`cal-wk-d${localKey(d) === todayKey ? " today" : ""}`}>
                  <i>{d.toLocaleDateString(undefined, { weekday: "short" })}</i><b>{d.getDate()}</b>
                </div>
                <div className="cal-wk-t">
                  {YOURS[i].map(([t, b], j) => <span key={j} className="y" style={{ top: `${t}%`, height: `${b - t}%` }} />)}
                  {blocks.filter(x => x.day === i).map((x, j) => (
                    <span key={`${data ? "d" : "s"}${j}`} className={`c ${x.tone}`} style={{ top: `${x.top}%`, height: `${x.height}%`, animationDelay: `${0.3 + drop++ * 0.18}s` }}>
                      <b>{x.title}</b>{x.when && <s>{x.when}</s>}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Event sheet: a one-off copy of this event, for people who won't subscribe or
 * are on a phone with Google (which can't subscribe there). Both links are
 * served by /api/calendar/<id>/export from the feed's own published fields.
 */
export function AddThisEvent({ eventId, onSubscribe }: { eventId: number; onSubscribe?: () => void }) {
  const [slug, setSlug] = useState("");
  useEffect(() => { setSlug(currentSlug()); }, []);
  const href = (to: "google" | "ics") => `/api/calendar/${eventId}/export?to=${to}${slug ? `&org=${encodeURIComponent(slug)}` : ""}`;
  return (
    <div className="cal-one">
      <span className="lab">Add this event</span>
      <div className="cal-one-links">
        <a className="cal-one-link" href={href("google")} target="_blank" rel="noopener noreferrer">Google Calendar</a>
        <a className="cal-one-link" href={href("ics")} download>Apple &amp; others</a>
      </div>
      <p className="cal-one-note">
        A one-time copy: it won&apos;t change if this event does.
        {onSubscribe && <> <button type="button" onClick={onSubscribe}>Get every event, kept up to date</button></>}
      </p>
    </div>
  );
}
