"use client";

/**
 * The founder's first frame (_design/First Day Walkthrough Mock.html): a welcome
 * card on their real dashboard, then a few spotlight stops showing where things
 * live. It is not a checklist. Each stop points at the real thing and says one
 * line, and then the tour is gone for good.
 *
 * Who sees it: an org admin whose org hasn't had the tour
 * (`org.onboardingComplete === false`). provisionOrg leaves that unset; orgs from
 * before the tour were stamped at creation, so they never see it. Done, Skip,
 * Esc and "I'll look around myself" all stamp it via PATCH /api/orgs/config
 * `{ completeOnboarding: true }`. Closing the tab mid-tour stamps nothing, so the
 * welcome offers again next visit.
 *
 * The first frame plays in order: the first-load splash lifts, the dashboard's
 * data is in, no other dialog (terms, term setup) is up, then the card lands.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useChapter } from "../../context/ChapterContext";
import { useIsOrgAdmin } from "../../hooks/useIsOrgAdmin";
import { useVocab } from "../../hooks/useVocab";
import { useSemesters } from "../../hooks/useActiveSemester";
import { useToast } from "../dashboard/Toast";
import { OrgLogo } from "../OrgSwitcher";
import { PaperIcon, type PaperIconName, type PaperTone } from "../paper/PaperIcon";
import { PAPER_NAV_ICONS, navDisplayLabel } from "../Sidebar";
import { PROFILE_MENU_EVENT } from "../SidebarProfile";
import { joinUrl, useActiveInvites } from "../members/InviteLinkSheet";
import { NAV_GROUPS, applyNavOrder, isNavVisible } from "@/lib/nav-order";
import { requestJson, apiErrorMessage } from "../../lib/api";
import { REPLAY_PARAM, buildStops, shellMode, shown, type ShellMode, type Stop } from "./stops";
import "./welcome-tour.css";

type TourVariant = "founder" | "member" | "replay";
type Phase = "idle" | "waiting" | "welcome" | "tour" | "closing" | "done";
interface Box { x: number; y: number; w: number; h: number }

const HOLES = 3;
const GROUP_TONES: PaperTone[] = ["peach", "sky", "mint", "lilac", "butter"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtDay = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${MON[Number(m) - 1] ?? ""} ${Number(d)}`;
};

/** Orgs whose tour finished in this tab, so a stale /me can't re-offer it. */
const finishedHere = new Set<string>();
const DONE_KEY = (key: string) => `chapt:welcome-tour-done:${key}`;
function finishedBefore(key: string): boolean {
  if (finishedHere.has(key)) return true;
  try { return sessionStorage.getItem(DONE_KEY(key)) === "1"; } catch { return false; }
}

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isSheet = () => window.innerWidth <= 620;
const initialsOf = (name: string) => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1]![0] ?? "" : "")).toUpperCase() || "?";
};

export function WelcomeTour({ suspended = false }: { suspended?: boolean }) {
  const { currentUser, hasLoaded, can, brotherList, loadedSections } = useChapter();
  const isOrgAdmin = useIsOrgAdmin();
  const v = useVocab();
  const toast = useToast();
  const org = currentUser?.org ?? null;
  const orgId = currentUser?.orgId ?? null;
  // "Take the tour again" (Help) links here with ?tour=1: anyone, any time,
  // straight into the stops, and nothing is stamped.
  const [replay] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get(REPLAY_PARAM) === "1");
  // The founder's tour (their org has never had one), or a just-approved
  // member's shorter one (/me sends memberTour until they've had it).
  const firstTime = !!org && org.onboardingComplete === false && isOrgAdmin;
  const memberFirst = !firstTime && !!org && currentUser?.memberTour != null;
  const variant: TourVariant = firstTime ? "founder" : memberFirst ? "member" : "replay";
  const eligible = !!org && orgId != null && (firstTime || memberFirst || replay);
  const doneKey = `${variant}:${orgId ?? 0}:${currentUser?.id ?? 0}`;
  const { active: term, loaded: termLoaded } = useSemesters(eligible);
  const canInvite = can("MANAGE_SETTINGS");
  const { links, create } = useActiveInvites(eligible && canInvite);

  const [phase, setPhase] = useState<Phase>("idle");
  const [stops, setStops] = useState<Stop[]>([]);
  const [cur, setCur] = useState(0);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  // Eligible orgs start waiting for their moment; finished ones never do.
  useEffect(() => {
    if (phase === "idle" && eligible && orgId != null && (variant === "replay" || !finishedBefore(doneKey))) setPhase("waiting");
  }, [phase, eligible, orgId, variant, doneKey]);

  // Drop ?tour=1 so a reload or a shared link doesn't replay it again.
  useEffect(() => {
    if (!replay) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(REPLAY_PARAM);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [replay]);

  // Hand focus back to wherever it was when the tour took it.
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (phase === "welcome" || (phase === "tour" && !returnFocus.current)) {
      const a = document.activeElement as HTMLElement | null;
      if (a && !a.closest("[data-welcome-tour]")) returnFocus.current = a;
    }
    if (phase === "done") {
      const el = returnFocus.current;
      returnFocus.current = null;
      if (el?.isConnected) el.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
    }
  }, [phase]);

  // The org's visible pages, as the sidebar shows them.
  const pages = useMemo(() => {
    const wf = org?.enabledWorkflows ?? [];
    const order = org?.navOrder ?? [];
    return NAV_GROUPS.flatMap((g, gi) =>
      applyNavOrder(g.items, order)
        .filter(label => isNavVisible(label, wf))
        .map(label => ({
          label: navDisplayLabel(label, v),
          icon: (PAPER_NAV_ICONS[label] ?? "home") as PaperIconName,
          tone: GROUP_TONES[gi % GROUP_TONES.length]!,
        })));
  }, [org?.enabledWorkflows, org?.navOrder, v]);

  const firstName = (currentUser?.name ?? "").split(/\s+/)[0] || "";
  const myTitle = currentUser?.memberships?.find(m => m.organizationId === currentUser.orgId)?.title ?? currentUser?.role ?? "";

  const setProfileMenu = useCallback((open: boolean) => {
    window.dispatchEvent(new CustomEvent(PROFILE_MENU_EVENT, { detail: { open } }));
  }, []);

  const resolveStops = useCallback((mode: ShellMode) => buildStops({
    mode, pages, canInvite, me: initialsOf(currentUser?.name ?? ""), setProfileMenu,
    variant: variant === "member" ? "member" : "full", orgName: org?.name ?? "",
  }), [pages, canInvite, currentUser?.name, setProfileMenu, variant, org?.name]);

  // ── Waiting: the splash, the data, and nobody else's dialog ─────────────────
  const ready = useRef(false);
  ready.current = eligible && hasLoaded && termLoaded && !suspended;
  useEffect(() => {
    if (phase !== "waiting") return;
    let calm = 0;
    const t = window.setInterval(() => {
      const splash = document.documentElement.hasAttribute("data-fls");
      // BottomSheets keep aria-modal while closed, so only count dialogs on screen.
      const otherDialog = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')]
        .some(el => !el.closest("[data-welcome-tour]") && shown(el) && getComputedStyle(el).visibility !== "hidden" && Number(getComputedStyle(el).opacity) > 0.05);
      const onPage = resolveStops(shellMode()).length > 0;
      calm = ready.current && !splash && !otherDialog && onPage ? calm + 1 : 0;
      // A beat after everything settles, so the card lands on a still page.
      if (calm >= 3) { window.clearInterval(t); if (variant === "replay") startRef.current(); else setPhase("welcome"); }
    }, 200);
    return () => window.clearInterval(t);
  }, [phase, resolveStops, variant]);
  const startRef = useRef<() => void>(() => {});

  // ── Finishing ──────────────────────────────────────────────────────────────
  const finish = useCallback((how: "done" | "skip") => {
    if (orgId == null) return;
    stops[cur]?.leave?.();
    setPhase("closing");
    window.setTimeout(() => setPhase("done"), reduceMotion() ? 0 : 520);
    if (variant === "replay") { if (how === "done") toast.success("That's the tour."); return; }
    finishedHere.add(doneKey);
    try { sessionStorage.setItem(DONE_KEY(doneKey), "1"); } catch { /* private mode */ }
    // Best effort: if it fails, the worst case is the welcome offering again.
    void (variant === "founder"
      ? requestJson("/api/orgs/config", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completeOnboarding: true }),
        })
      : requestJson("/api/auth/welcome-tour", { method: "POST" })
    ).catch(() => {});
    const hasChat = !!document.querySelector(".chat-launcher");
    const name = firstName ? `, ${firstName}` : "";
    const lead = variant === "founder" ? `It's all yours${name}.` : `You're all set${name}.`;
    if (how === "done" || hasChat) {
      const touch = window.matchMedia("(hover: none)").matches;
      toast.success(hasChat ? `${lead} Stuck? ${touch ? "Tap Ask Chapt" : "Press ⌘K"} and ask.` : lead);
    }
  }, [orgId, stops, cur, firstName, toast, variant, doneKey]);

  const start = useCallback(() => {
    const s = resolveStops(shellMode());
    if (!s.length) { finish("skip"); return; }
    setStops(s);
    setCur(0);
    setPhase("tour");
  }, [resolveStops, finish]);
  startRef.current = start;

  const go = useCallback((i: number) => {
    if (i >= stops.length) { finish("done"); return; }
    if (i < 0) return;
    stops[cur]?.leave?.();
    setCopied(false);
    setCur(i);
  }, [stops, cur, finish]);

  // Enter a stop: open what it needs, bring it into view.
  const stop = phase === "tour" ? stops[cur] : undefined;
  useEffect(() => {
    if (!stop) return;
    document.documentElement.dataset.wt = stop.id;
    stop.enter?.();
    const t = window.setTimeout(() => bringIntoView(stop.anchors()), 30);
    return () => { window.clearTimeout(t); delete document.documentElement.dataset.wt; };
  }, [stop]);

  // Leaving the page mid-tour (it unmounts) closes the menu it opened.
  useEffect(() => () => { setProfileMenu(false); delete document.documentElement.dataset.wt; }, [setProfileMenu]);

  async function invite() {
    if (busy) return;
    setBusy(true);
    try {
      const link = links[0] ?? await create();
      await navigator.clipboard.writeText(joinUrl(link.token));
      setCopied(true);
      toast.success("Invite link copied");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Couldn't copy the invite link. Try again from Members."));
    } finally {
      setBusy(false);
    }
  }

  // ── Keyboard: Esc skips, arrows step, Tab stays in the card ─────────────────
  const layerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase !== "welcome" && phase !== "tour") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); finish("skip"); return; }
      if (phase === "tour" && e.key === "ArrowRight") go(cur + 1);
      if (phase === "tour" && e.key === "ArrowLeft") go(cur - 1);
      if (e.key === "Tab") {
        const box = layerRef.current?.querySelector<HTMLElement>(".wt-card");
        const f = box ? [...box.querySelectorAll<HTMLElement>("button:not([disabled])")] : [];
        if (!f.length) return;
        const i = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]!.focus();
      }
    };
    // The page underneath can be scrolled and looked at, not clicked.
    const block = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("[data-welcome-tour]")) return;
      e.stopPropagation();
      if (e.type === "click") e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    const kinds = ["click", "mousedown", "pointerdown", "dblclick", "auxclick"] as const;
    kinds.forEach(k => window.addEventListener(k, block, true));
    return () => {
      window.removeEventListener("keydown", onKey);
      kinds.forEach(k => window.removeEventListener(k, block, true));
    };
  }, [phase, cur, go, finish]);

  // Focus the primary button when a card or stop appears.
  useEffect(() => {
    if (phase !== "welcome" && phase !== "tour") return;
    const t = window.setTimeout(() => layerRef.current?.querySelector<HTMLElement>("[data-primary]")?.focus({ preventScroll: true }), 420);
    return () => window.clearTimeout(t);
  }, [phase, cur]);

  // ── The spotlight + note, placed every frame ───────────────────────────────
  const holeRefs = useRef<(SVGRectElement | null)[]>([]);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const noteRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLSpanElement>(null);
  const stopRef = useRef<Stop | undefined>(undefined);
  stopRef.current = stop;
  const live = phase === "welcome" || phase === "tour" || phase === "closing";

  useEffect(() => {
    if (!live) return;
    const center = (): Box => ({ x: window.innerWidth / 2, y: window.innerHeight / 2, w: 0, h: 0 });
    const boxes: Box[] = Array.from({ length: HOLES }, center);
    let note: { x: number; y: number } | null = null;
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const k = reduceMotion() ? 1 : 1 - Math.exp(-dt / 110);
      const vw = window.innerWidth, vh = window.innerHeight;
      const s = stopRef.current;
      const pad = isSheet() ? 6 : 10;
      const targets: (Box | null)[] = mergeTouching((s ? s.anchors() : []).map(el => {
        const r = el.getBoundingClientRect();
        const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
        return { x, y, w: Math.max(0, Math.min(vw - 4, r.right + pad) - x), h: Math.max(0, Math.min(vh - 4, r.bottom + pad) - y) };
      })).slice(0, HOLES);

      for (let i = 0; i < HOLES; i++) {
        const b = boxes[i]!;
        let t = targets[i] ?? null;
        if (t && b.w < 1) {
          // A hole appearing grows out of the first one (or the middle of its card).
          const from = i > 0 && boxes[0]!.w > 1 ? boxes[0]! : { x: t.x + t.w / 2, y: t.y + t.h / 2, w: 0, h: 0 };
          Object.assign(b, from);
        }
        if (!t) t = { x: b.x + b.w / 2, y: b.y + b.h / 2, w: 0, h: 0 };
        b.x += (t.x - b.x) * k; b.y += (t.y - b.y) * k; b.w += (t.w - b.w) * k; b.h += (t.h - b.h) * k;
        if (b.w < 0.5) b.w = 0;
        const rad = Math.min(s?.radius ?? 20, b.w / 2, b.h / 2);
        const hole = holeRefs.current[i];
        if (hole) {
          hole.setAttribute("x", String(b.x)); hole.setAttribute("y", String(b.y));
          hole.setAttribute("width", String(b.w)); hole.setAttribute("height", String(b.h));
          hole.setAttribute("rx", String(Math.max(0, rad)));
        }
        const ring = ringRefs.current[i];
        if (ring) {
          ring.style.transform = `translate(${b.x}px, ${b.y}px)`;
          ring.style.width = `${b.w}px`; ring.style.height = `${b.h}px`;
          ring.style.borderRadius = `${Math.max(0, rad)}px`;
          ring.style.opacity = b.w > 8 && targets[i] ? "1" : "0";
        }
      }

      placeNote(targets.filter((t): t is Box => !!t));
      raf = requestAnimationFrame(tick);
    };

    const placeNote = (ts: Box[]) => {
      const el = noteRef.current, arrow = arrowRef.current;
      if (!el || !ts.length) { note = null; return; }
      const vw = window.innerWidth, vh = window.innerHeight;
      const u = ts.reduce((a, b) => ({
        x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
        w: Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x),
        h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y),
      }));
      let nx: number, ny: number, side: string;
      if (isSheet()) {
        el.classList.add("sheet");
        const W = vw - 24;
        el.style.width = `${W}px`;
        const nh = el.offsetHeight;
        // The tab bar sits at the bottom, so its note goes up top.
        const low = u.y > vh * 0.62;
        nx = 12; ny = low ? 12 : vh - nh - 12; side = "sheet";
      } else {
        el.classList.remove("sheet");
        const W = Math.min(350, vw - 32);
        el.style.width = `${W}px`;
        const nh = el.offsetHeight, gap = 40, m = 16;
        // Point at the first hole when there are two, so the note sits beside it.
        const a = ts[0]!;
        const cy = Math.min(Math.max(a.y + Math.min(a.h, 220) / 2 - nh / 2 + 20, m), vh - nh - m);
        const clampX = (x: number) => Math.min(Math.max(x, m), vw - W - m);
        const opts: [string, number, number, boolean][] = [
          ["right", a.x + a.w + gap, cy, a.x + a.w + gap + W < vw - m && !overlapsAny(a.x + a.w + gap, cy, W, nh, ts)],
          ["left", a.x - gap - W, cy, a.x - gap - W > m && !overlapsAny(a.x - gap - W, cy, W, nh, ts)],
          ["below", clampX(u.x + u.w / 2 - W / 2), u.y + u.h + gap, u.y + u.h + gap + nh < vh - m],
          ["above", clampX(u.x + u.w / 2 - W / 2), u.y - gap - nh, u.y - gap - nh > m],
        ];
        const pick = opts.find(o => o[3]) ?? ["inside", vw - W - 28, vh - nh - 28, true];
        [side, nx, ny] = pick;
        if (arrow) {
          const A = arrow.style;
          A.display = side === "inside" ? "none" : "block";
          A.left = A.top = A.right = A.bottom = "";
          const ay = Math.min(Math.max(a.y + Math.min(a.h, 220) / 2 - ny, 30), nh - 30);
          const ax = Math.min(Math.max(u.x + u.w / 2 - nx, 40), W - 40);
          if (side === "right") { A.left = "-52px"; A.top = `${ay - 26}px`; A.transform = "none"; }
          if (side === "left") { A.right = "-52px"; A.top = `${ay - 26}px`; A.transform = "scaleX(-1)"; }
          if (side === "below") { A.left = `${ax - 28}px`; A.top = "-46px"; A.transform = "rotate(90deg) scaleY(-1)"; }
          if (side === "above") { A.left = `${ax - 28}px`; A.bottom = "-46px"; A.transform = "rotate(-90deg) scaleY(-1)"; }
        }
      }
      const k = reduceMotion() || !note ? 1 : 0.16;
      note = note ? { x: note.x + (nx - note.x) * k, y: note.y + (ny - note.y) * k } : { x: nx, y: ny };
      el.style.transform = `translate(${note.x}px, ${note.y}px)`;
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  if (!live || typeof document === "undefined") return null;

  const welcomeOpen = phase === "welcome";
  const tagsReady = !!org && termLoaded;

  return createPortal(
    <div ref={layerRef} className={`wt${phase === "closing" ? " out" : ""}`} data-welcome-tour>
      <svg className="wt-scrim" aria-hidden="true">
        <defs>
          <mask id="wt-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {Array.from({ length: HOLES }, (_, i) => (
              <rect key={i} ref={el => { holeRefs.current[i] = el; }} x="0" y="0" width="0" height="0" fill="black" />
            ))}
          </mask>
        </defs>
        <rect className="wt-dim" x="0" y="0" width="100%" height="100%" mask="url(#wt-mask)" />
      </svg>
      {Array.from({ length: HOLES }, (_, i) => (
        <div key={i} ref={el => { ringRefs.current[i] = el; }} className="wt-ring" aria-hidden="true" />
      ))}

      {welcomeOpen && (
        <div className="wt-card wt-welcome" role="dialog" aria-modal="true" aria-labelledby="wt-welcome-title">
          <span className="wt-tape" />
          <div className="wt-seal">
            <OrgLogo name={org?.name ?? ""} logoUrl={org?.logoUrl ?? null} />
            <PaperIcon name="spark" className="pp-ic spk s1" />
            <PaperIcon name="spark" className="pp-ic spk s2" />
            <PaperIcon name="spark" className="pp-ic spk s3" />
          </div>
          {variant === "member" ? (
            <>
              <div className="wt-k">YOU&apos;RE IN</div>
              <h2 id="wt-welcome-title">Welcome to {org?.name}.</h2>
              <p className="wt-p">
                {currentUser?.memberTour?.approvedBy ? `${currentUser.memberTour.approvedBy} approved your request.` : "Your request was approved."}{" "}
                Here&apos;s a quick look around.
              </p>
            </>
          ) : (
            <>
              <div className="wt-k">DAY ONE</div>
              <h2 id="wt-welcome-title">{org?.name} is open.</h2>
              <p className="wt-p">Built from your answers. Here&apos;s a quick look around.</p>
            </>
          )}
          {variant === "member" && tagsReady && loadedSections.has("brothers") && (
            <div className="wt-built">
              <div className="h">WHERE YOU&apos;VE LANDED</div>
              <div className="wt-tags">
                <span className="wt-tag pp-t-mint" style={{ "--i": 0 } as React.CSSProperties}>
                  <span className="tile"><PaperIcon name="people" /></span>{brotherList.length} {brotherList.length === 1 ? v("Member").toLowerCase() : v("Member", true).toLowerCase()}
                </span>
                {term && (
                  <span className="wt-tag pp-t-butter" style={{ "--i": 1 } as React.CSSProperties}>
                    <span className="tile"><PaperIcon name="cal" /></span>{term.label} <small>through {fmtDay(term.endDate)}</small>
                  </span>
                )}
                <span className="wt-tag pp-t-sky" style={{ "--i": 2 } as React.CSSProperties}>
                  <span className="tile"><PaperIcon name="home" /></span>{pages.length} {pages.length === 1 ? "page" : "pages"}
                </span>
              </div>
            </div>
          )}
          {variant !== "member" && tagsReady && (
            <div className="wt-built">
              <div className="h">BUILT FROM YOUR ANSWERS</div>
              <div className="wt-tags">
                {term && (
                  <span className="wt-tag pp-t-butter" style={{ "--i": 0 } as React.CSSProperties}>
                    <span className="tile"><PaperIcon name="cal" /></span>{term.label} <small>through {fmtDay(term.endDate)}</small>
                  </span>
                )}
                <span className="wt-tag pp-t-sky" style={{ "--i": 1 } as React.CSSProperties}>
                  <span className="tile"><PaperIcon name="home" /></span>{pages.length} {pages.length === 1 ? "page" : "pages"}
                </span>
                {myTitle && (
                  <span className="wt-tag pp-t-lilac" style={{ "--i": 2 } as React.CSSProperties}>
                    <span className="tile"><PaperIcon name="key" /></span>You&apos;re {myTitle}
                  </span>
                )}
              </div>
            </div>
          )}
          <div className="wt-go">
            <button type="button" className="wt-btn solid lg" data-primary onClick={start}>
              Show me around <PaperIcon name="arrow-r" />
            </button>
            <button type="button" className="wt-lnk" onClick={() => finish("skip")}>I&apos;ll look around myself</button>
          </div>
        </div>
      )}

      {phase !== "welcome" && stop && (
        <div
          ref={noteRef}
          className="wt-card wt-note"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wt-note-title"
          style={{ "--hs": `var(--pp-${stop.tone})` } as React.CSSProperties}
        >
          <span className="wt-tape" />
          <span ref={arrowRef} className="wt-arrow" aria-hidden="true">
            <svg viewBox="0 0 56 40"><path d="M54 30C38 34 20 28 8 10" /><path d="M5 20 7.5 9 18 12" /></svg>
          </span>
          <div className="wt-swap" key={stop.id}>
            <div className="wt-top">
              <span className="wt-count">{cur + 1} OF {stops.length}</span>
              <span className="wt-bars" aria-hidden="true">{stops.map((s, i) => <i key={s.id} className={i <= cur ? "on" : ""} />)}</span>
              {cur < stops.length - 1 && <button type="button" className="wt-skip" onClick={() => finish("skip")}>Skip</button>}
            </div>
            <h3 id="wt-note-title">{stop.title}</h3>
            <p>{stop.line}</p>
            <div className="wt-ill" aria-hidden="true">{stop.picture}</div>
            <div className="wt-foot">
              <button type="button" className="wt-lnk back" onClick={() => go(cur - 1)} disabled={cur === 0} aria-hidden={cur === 0} style={cur === 0 ? { visibility: "hidden" } : undefined}>Back</button>
              {stop.id === "people" && (
                <button type="button" className="wt-btn sm" onClick={invite} disabled={busy}>
                  <PaperIcon name={copied ? "check" : "link"} />
                  {copied ? "Copied" : links.length ? "Copy invite link" : busy ? "Making a link…" : "Create invite link"}
                </button>
              )}
              {cur === stops.length - 1 ? (
                <button type="button" className="wt-btn solid sm" data-primary onClick={() => finish("done")}>
                  <PaperIcon name="check" /> Done
                </button>
              ) : (
                <button type="button" className="wt-btn solid sm" data-primary onClick={() => go(cur + 1)}>
                  Next <PaperIcon name="arrow-r" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** Holes that touch (the profile row and the menu above it) light as one shape. */
function mergeTouching(boxes: Box[]): Box[] {
  const out = [...boxes];
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) {
      const a = out[i]!, b = out[j]!, g = 12;
      if (a.x - g < b.x + b.w && b.x - g < a.x + a.w && a.y - g < b.y + b.h && b.y - g < a.y + a.h) {
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        out[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
        out.splice(j, 1);
        j = i;
      }
    }
  }
  return out;
}

function overlapsAny(x: number, y: number, w: number, h: number, boxes: { x: number; y: number; w: number; h: number }[]): boolean {
  return boxes.some(b => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y);
}

/** Scroll the dashboard so the lit cards sit in view (above the sheet on phones). */
function bringIntoView(els: HTMLElement[]) {
  const main = els[0]?.closest("main");
  if (!main) return;
  const rs = els.map(e => e.getBoundingClientRect());
  const top = Math.min(...rs.map(r => r.top)), bottom = Math.max(...rs.map(r => r.bottom));
  const mr = main.getBoundingClientRect();
  const avail = isSheet() ? mr.height * 0.48 : mr.height;
  const delta = bottom - top + 48 > avail ? top - mr.top - 24 : (top + bottom) / 2 - (mr.top + avail / 2);
  if (Math.abs(delta) < 4) return;
  main.scrollBy({ top: delta, behavior: reduceMotion() ? "auto" : "smooth" });
}
