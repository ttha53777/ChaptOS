import React from "react";
import type { ActivityEntry } from "../../../data";
import type { ActivityCategory } from "@/lib/activity-category";
import { useVocab } from "../../../hooks/useVocab";
import type { PaperTone } from "../../paper/PaperIcon";
import { CardHeading } from "../../paper/PaperArt";
import { SectionError } from "./SectionError";
import { PaperTile } from "../../paper/PaperIcon";

const DOT: Record<ActivityEntry["type"], string> = {
  success: "bg-sage",
  warning: "bg-gold",
  info: "", // violet via inline style below
};

type Vocab = ReturnType<typeof useVocab>;

/** Category pill label + Paper tone. Labels run through vocab where the org
 *  can rename the concept. Shared with the Activity spotlight. */
export const ACTIVITY_CATEGORY: Record<ActivityCategory, { label: (v: Vocab) => string; tone: PaperTone }> = {
  attendance:   { label: () => "Attendance",           tone: "mint" },
  dues:         { label: v => v("Dues"),               tone: "butter" },
  treasury:     { label: v => v("Treasury"),           tone: "butter" },
  request:      { label: () => "Request",              tone: "sky" },
  announcement: { label: v => v("Announcement"),       tone: "lilac" },
  programming:  { label: () => "Programming",          tone: "mint" },
  calendar:     { label: () => "Calendar",             tone: "sky" },
  members:      { label: v => v("Member", true),       tone: "lilac" },
  service:      { label: v => v("Service"),            tone: "rose" },
  parties:      { label: () => "Parties",              tone: "rose" },
  fundraisers:  { label: () => "Fundraisers",          tone: "butter" },
  tasks:        { label: () => "Tasks",                tone: "peach" },
  docs:         { label: v => v("Doc", true),          tone: "sky" },
  instagram:    { label: () => "Media",                tone: "rose" },
  metrics:      { label: () => "Metrics",              tone: "lilac" },
  settings:     { label: () => "Settings",             tone: "peach" },
};

/**
 * Activity rail — recent feed entries with a status dot. Replaces the cold
 * ActivityFeed card on the desktop pane; clicking it opens the Activity
 * spotlight, which grows out of the card's rect (passed to `onAll`).
 */
export function ActivityRail({
  entries,
  onAll,
  loading = false,
  error = false,
  onRetry,
}: {
  entries: ActivityEntry[];
  onAll?: (origin: DOMRect) => void;
  /** The activity section hasn't landed. "Nothing yet" is a claim about the
   *  chapter's whole history — never make it from an unfetched empty array. */
  loading?: boolean;
  /** The activity fetch failed. Takes precedence over `loading`, which stays
   *  true for a failed section (it never joins `loadedSections`). */
  error?: boolean;
  onRetry?: () => void;
}) {
  const v = useVocab();
  const inert = loading || error;
  const open = onAll && !inert ? (el: HTMLElement) => onAll(el.getBoundingClientRect()) : undefined;
  return (
    <section
      className={`card${open ? " cursor-pointer" : ""}`}
      aria-label="Activity"
      onClick={open ? e => open(e.currentTarget) : undefined}
      role={open ? "button" : undefined}
      tabIndex={open ? 0 : undefined}
      aria-haspopup={open ? "dialog" : undefined}
      onKeyDown={open ? e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(e.currentTarget); } } : undefined}
    >
      <div className="card-h">
        <CardHeading art="news" tone="rose">Activity</CardHeading>
        <div className="right">
          <span className="sub">Recent</span>
        </div>
      </div>
      {error ? (
        <SectionError what="recent activity" onRetry={onRetry} />
      ) : loading ? (
        <div className="rail-skel rows" aria-busy="true" aria-label="Loading activity">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="skel-row">
              <i className="skel dot" />
              <i className="skel line" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        // "No recent activity" reads as a lull to an org that has one; on day
        // one the feed has never had anything in it, and saying so is the more
        // useful sentence for both.
        <div className="rail-empty">Nothing yet — activity appears here as your chapter uses the app.</div>
      ) : (
        entries.slice(0, 6).map((e) => (
          <div key={e.id} className="act-row">
            <span className={`dot ${DOT[e.type]}`} style={e.type === "info" ? { background: "var(--vio)" } : undefined} />
            <p>
              {e.message}
              {/* Paper only: what the row is about, as on the mock's feed. */}
              {e.category && ACTIVITY_CATEGORY[e.category] && (
                <span className={`act-tag pp-t-${ACTIVITY_CATEGORY[e.category].tone}`}>{ACTIVITY_CATEGORY[e.category].label(v)}</span>
              )}
            </p>
            <time>{e.timestamp.replace(/\s*ago$/, "")}</time>
          </div>
        ))
      )}
    </section>
  );
}
