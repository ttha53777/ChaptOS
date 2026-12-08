"use client";

/**
 * The five stops of the first-day welcome tour
 * (_design/First Day Walkthrough Mock.html): what each one lights up on the
 * real page, its one line, and its picture.
 *
 * Every stop is resolved against the live DOM. A stop whose anchor isn't on the
 * page (a card put away in Arrange, a page turned off, a sidebar folded into a
 * drawer) is skipped rather than spotlighting empty space.
 */

import type { ReactNode } from "react";
import { PaperIcon, type PaperIconName, type PaperTone } from "../paper/PaperIcon";

/** `?tour=1` on the dashboard replays the tour (Help's "Take the tour again"). */
export const REPLAY_PARAM = "tour";

export type StopId = "pages" | "week" | "yours" | "people" | "settings";

/** Where the page's navigation is right now. */
export type ShellMode = "desk" | "tablet" | "phone";

export interface Stop {
  id: StopId;
  tone: PaperTone;
  title: string;
  line: string;
  /** Elements to light, re-read every frame. Empty = not on the page. */
  anchors: () => HTMLElement[];
  /** Corner radius of the lit hole. */
  radius: number;
  picture: ReactNode;
  enter?: () => void;
  leave?: () => void;
}

/** On screen: laid out, not hidden in a closed drawer off the left edge. */
export function shown(el: Element | null): el is HTMLElement {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1 && r.right > 1 && r.left < window.innerWidth - 1;
}

const one = (sel: string): HTMLElement[] => {
  const el = document.querySelector(sel);
  return shown(el) ? [el] : [];
};
const some = (...sels: string[]): HTMLElement[] => sels.flatMap(one);

/**
 * Light several cards only when they fit on screen together. On stacked
 * layouts the grid interleaves the columns, so cards that sit side by side on
 * desktop can end up a screen apart; then only the first (the one the line is
 * really about) is lit, instead of a second hole off the bottom edge.
 */
const together = (...sels: string[]): HTMLElement[] => {
  const els = some(...sels);
  if (els.length < 2) return els;
  const rs = els.map(e => e.getBoundingClientRect());
  const span = Math.max(...rs.map(r => r.bottom)) - Math.min(...rs.map(r => r.top));
  return span <= window.innerHeight * 0.85 ? els : [els[0]!];
};

/** The dashboard cards by their grid id (not Arrange's tray tiles). */
const card = (id: string) => `div[data-w="${id}"]`;

export function shellMode(): ShellMode {
  if (shown(document.querySelector('[data-tour="nav"]'))) return "desk";
  if (shown(document.querySelector('[data-tour="tabbar"]'))) return "phone";
  return "tablet";
}

export interface StopInput {
  mode: ShellMode;
  /** The org's visible pages, in sidebar order: display name + glyph + group tone. */
  pages: { label: string; icon: PaperIconName; tone: PaperTone }[];
  canInvite: boolean;
  /** Who's on the roster, for the invite picture. */
  me: string;
  /** Profile menu open/close: the Settings stop shows the real menu. */
  setProfileMenu: (open: boolean) => void;
  /** "member": a just-approved member's three stops (pages, week, yours). */
  variant?: "full" | "member";
  orgName?: string;
}

export function buildStops({ mode, pages, canInvite, me, setProfileMenu, variant = "full", orgName = "" }: StopInput): Stop[] {
  const stops: Stop[] = [];
  const member = variant === "member";

  // 1 · Your pages
  stops.push({
    id: "pages",
    tone: "butter",
    title: "Your pages",
    line: mode === "desk"
      ? member && orgName ? `Everything ${orgName} uses lives here.` : "Everything you picked lives here."
      : mode === "phone"
        ? "Your main pages sit down here. More has the rest."
        : member && orgName ? `Everything ${orgName} uses lives behind this menu.` : "Everything you picked lives behind this menu.",
    anchors: () => mode === "desk" ? one('[data-tour="nav"]') : mode === "phone" ? one('[data-tour="tabbar"]') : one('[data-tour="menu"]'),
    radius: mode === "desk" ? 18 : 16,
    picture: (
      <div className="wt-ill-pages">
        {pages.slice(0, 6).map((p, i) => (
          <span key={p.label} className="pg" style={{ "--i": i } as React.CSSProperties}>
            <span className={`tile pp-t-${p.tone}`}><PaperIcon name={p.icon} /></span>
            <small>{p.label}</small>
          </span>
        ))}
      </div>
    ),
  });

  // 2 · Your week
  stops.push({
    id: "week",
    tone: "sky",
    title: "Your week",
    line: "Easily see everything going on this week.",
    // This week first: "everything going on this week" is that card.
    anchors: () => together(card("week"), card("next")),
    radius: 26,
    picture: (
      <div className="wt-ill-week">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className={`d${i === 3 ? " hit" : ""}`}>{d}{i === 3 && <span className="pip" />}</span>
        ))}
        <span className="tk"><span className="tile pp-t-sky"><PaperIcon name="cal" /></span>First meetup</span>
      </div>
    ),
  });

  // 3 · Yours, and what's new. Two cards that the default layout puts in
  // different columns, so both get their own hole.
  const hasNeeds = shown(document.querySelector(card("needs")));
  const hasActivity = shown(document.querySelector(card("activity")));
  stops.push({
    id: "yours",
    tone: "peach",
    title: hasNeeds && hasActivity ? "Yours, and what's new" : hasNeeds ? "Yours" : "What's new",
    line: hasNeeds && hasActivity
      ? "Tasks and votes for you, and what's new."
      : hasNeeds ? "Tasks and votes waiting on you land here." : "Everything new in the org shows up here.",
    anchors: () => together(card("needs"), card("activity")),
    radius: 26,
    picture: (
      <div className="wt-ill-side">
        {hasNeeds && <span className="row r1"><span className="box"><PaperIcon name="check" /></span>Book a room for Thursday<small>YOURS</small></span>}
        {hasActivity && <span className="row r2"><span className="tile pp-t-peach"><PaperIcon name="spark" /></span>Someone joined your org<small>NOW</small></span>}
      </div>
    ),
  });

  // 4 · Invite your people. Only for someone who can make invite links, and
  // not on a new member's tour.
  if (canInvite && !member) {
    stops.push({
      id: "people",
      tone: "mint",
      title: "Invite your people",
      line: "Share one link. You approve who joins.",
      anchors: () => one(card("members")),
      radius: 26,
      picture: (
        <>
          <div className="wt-ill-inv">
            <span className="chip"><PaperIcon name="link" />Invite link</span>
            <span className="path"><PaperIcon name="envelope" className="env pp-ic" /></span>
            <span className="row">
              <span className="av pp-t-lilac">{me}</span>
              <span className="av pp-t-peach new">+<span className="ok"><PaperIcon name="check" /></span></span>
            </span>
          </div>
          <span className="wt-ill-cap">LINK · REQUEST · YOU APPROVE</span>
        </>
      ),
    });
  }

  // 5 · Make it yours: Settings lives in the menu under your name. A new
  // member has nothing of the org's to set up, so their tour ends at 3.
  if (!member) stops.push({
    id: "settings",
    tone: "lilac",
    title: "Make it yours",
    line: mode === "desk"
      ? "Click your name, then Settings."
      : mode === "phone"
        ? "Tap More, then your name, then Settings."
        : "Open the menu, then your name, then Settings.",
    anchors: () => mode === "desk"
      ? some('[data-tour="profile-row"]', ".sb-pop-me")
      : mode === "phone" ? one('[data-tour="more"]') : one('[data-tour="menu"]'),
    radius: mode === "desk" ? 16 : 18,
    enter: mode === "desk" ? () => setProfileMenu(true) : undefined,
    leave: mode === "desk" ? () => setProfileMenu(false) : undefined,
    picture: (
      <div className="wt-ill-set">
        {([["Identity", "flag", "butter"], ["Membership", "people", "sky"], ["Operations", "gear", "mint"], ["System", "lock", "lilac"]] as const).map(([l, ic, t], i) => (
          <span key={l} className={`dv pp-t-${t}${i === 0 ? " lift" : ""}`} style={{ "--i": i } as React.CSSProperties}>
            <PaperIcon name={ic} />{l}
          </span>
        ))}
      </div>
    ),
  });

  // Skip what isn't on this page. The Settings stop's menu half only appears
  // once the stop opens it, so its row alone is enough here.
  return stops.filter(s => s.anchors().length > 0);
}
