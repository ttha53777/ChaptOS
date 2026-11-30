/**
 * First load splash: what counts as a "hard load".
 *
 * The splash (app/components/first-load-splash/) is server-rendered into every
 * /org/[slug] response but stays display:none until FLS_BOOT stamps
 * html[data-fls]. FLS_BOOT is an inline <script> placed just before that markup,
 * and the browser only executes inline scripts while it parses an HTML document.
 * React never runs a script it inserts during a client navigation (the driver
 * renders it as type="text/plain" on the client, per Next's "preventing flash
 * before hydration" guide). So "hard load" means exactly "this /org/[slug] page
 * came from a fresh HTML document": a typed URL, a bookmark, a reload, a new tab,
 * or a sign-in redirect. A <Link>/router.push never qualifies, and public, auth,
 * /create and /join pages never render the markup at all.
 *
 * Hard load is necessary but not sufficient: the splash is for *entering* the
 * app, so FLS_BOOT also skips every hard load that happens while you're already
 * in it:
 *   - back/forward (Navigation Timing type "back_forward"), e.g. coming back
 *     from Stripe Checkout with the back button;
 *   - any document whose same-origin referrer is an /org/ page (a cmd-click into
 *     a new tab, a plain <a>, Stripe's return_url after a redirect chain that
 *     kept the referrer);
 *   - any hard load in a tab that has already been inside the app this session
 *     (FLS_SEEN_KEY, sessionStorage), which catches Stripe returns that drop
 *     the referrer;
 *   - the org switcher and leaving an org (both `location.assign`), which call
 *     skipNextSplash() first. The flag carries a timestamp and is only
 *     honoured for 15s, so a navigation that never happened can't swallow a
 *     real splash later.
 * Arriving from /join or /create (a new membership, a new org) always counts as
 * entering, even in a tab that has seen the app. /login clears FLS_SEEN_KEY, so
 * signing out and back in plays it again.
 *
 * A reload is the one in-app hard load that still shows it, as "cached": no
 * draw, it opens on the finished ChaptOS mark and says "Picking up where you
 * left off" instead of "Signing you in" while /api/auth/me comes back.
 *
 * Pure strings and one tiny storage write: imported by client components, so no
 * server-only imports here (see the lib/ client-bundle boundary).
 */

export const FLS_SKIP_KEY = "chaptos:fls-skip";
export const FLS_SEEN_KEY = "chaptos:fls-seen";

/** Call right before a deliberate full-document hop between orgs. */
export function skipNextSplash(): void {
  try { sessionStorage.setItem(FLS_SKIP_KEY, String(Date.now())); } catch { /* storage blocked: the splash just plays */ }
}

/** Mark this tab as inside the app, so later hard loads skip the splash. */
export function markSplashSeen(): void {
  try { sessionStorage.setItem(FLS_SEEN_KEY, "1"); } catch { /* ignore */ }
}

/** Signed out (or bounced to /login): the next arrival is an entrance again. */
export function forgetSplashSeen(): void {
  try { sessionStorage.removeItem(FLS_SEEN_KEY); } catch { /* ignore */ }
}

/** Runs synchronously during HTML parse, before the splash markup and before
 *  first paint. Stamps html[data-fls]="on" on an entrance, "cached" on a reload,
 *  nothing otherwise. */
export const FLS_BOOT = `(function(){var d=document.documentElement;try{var s=sessionStorage,t=+(s.getItem(${JSON.stringify(FLS_SKIP_KEY)})||0);s.removeItem(${JSON.stringify(FLS_SKIP_KEY)});if(t&&Date.now()-t<15e3)return;var n=performance.getEntriesByType?performance.getEntriesByType("navigation")[0]:null;if(n&&n.type==="reload"){d.setAttribute("data-fls","cached");return}var r="";try{var u=new URL(document.referrer);if(u.origin===location.origin)r=u.pathname}catch(e){}if(!/^\\/(join|create)(\\/|$)/.test(r)){if(n&&n.type!=="navigate")return;if(s.getItem(${JSON.stringify(FLS_SEEN_KEY)})||/^\\/org\\//.test(r))return}d.setAttribute("data-fls","on")}catch(e){d.setAttribute("data-fls","on")}})()`;
