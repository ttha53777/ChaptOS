# First-day walkthrough: build plan

> **Status 2026-12-05:** Phases 1–2 BUILT (uncommitted). Deviations from the plan below: no new route —
> `PATCH /api/orgs/config { completeOnboarding: true }` already existed and is what the tour calls;
> touching holes (profile row + menu) merge into one spotlight; tablet (768–1023px) points stops 1 and 5
> at the toolbar's menu button. Driver: `scripts/_welcome-tour-shot.ts` (read-only on :3000; fakes
> `onboardingComplete:false` + terms accepted in /me, stubs the PATCH; `ONLY=desk,tablet,phone`, `THEME=ivory`).
> **2026-12-07:** Phase 3 done (focus return added). Phase 4 replay BUILT (`?tour=1`, Help link). Member tour is
> a mock only (`_design/First Day Walkthrough Member Mock.html`); its per-person storage is still undecided.
> **Later 2026-12-07:** member tour BUILT. `Membership.welcomeTourSeenAt` (migration `20261207000001_membership_welcome_tour`,
> applied; existing rows backfilled as seen), `/me.memberTour`, `POST /api/auth/welcome-tour`. Driver: `MEMBER=1`.

Mock: `_design/First Day Walkthrough Mock.html` (v1, the chosen direction; the
Chapt-character v2–v4 files are explorations, not this plan).

## Why this matters

Today a founder finishes `/create` and lands on `/org/<slug>/onboarding`
(`WelcomeFrame.tsx`): a separate page that is a step checklist ("Describe your
org ✓ · Set the term ✓ · Bring your people in · Schedule your first meeting ·
Set dues"). It isn't the dashboard they'll actually use, and it's the
checklist-style onboarding we've decided against.

The walkthrough replaces it. The founder lands on their real dashboard, gets a
warm welcome card and five short spotlight stops showing where things live, then
the tour gets out of the way for good.

Honest scope: this only touches each founder's first session. That session
decides whether they invite anyone, though, and an empty org is the most common
way an org dies.

## What the founder sees

1. `/create` finishes → hard load into `/org/<slug>` → the first-load splash
   plays (it already shows the org name) → the day-one dashboard settles → the
   welcome card lands.
2. Welcome card: "<Org> is open." · "Built from your answers" (term + end date,
   page count, role count) · **Show me around** / **I'll look around myself**.
3. Five stops. The page dims, a ring spotlights the real element, and a taped
   note has one line and a looping picture:

| # | Spotlight (real anchor) | Title | Line |
|---|---|---|---|
| 1 | Sidebar nav (phone: tab bar) | Your pages | Everything you picked lives here. |
| 2 | `next` + `week` cards | Your week | Easily see everything going on this week. |
| 3 | `needs` + `activity` cards | Yours, and what's new | Your tasks on top. Updates below. |
| 4 | `members` card | Invite your people | Share one link. You approve who joins. |
| 5 | Profile row + its open menu (phone: More) | Make it yours | Click your name, then Settings. |

4. **Done**, **Skip**, Esc and "I'll look around myself" all end it for good,
   and a toast points at ⌘K / Ask Chapt.

## Decisions

### 1. It lives on the dashboard; the checklist page goes away
- `BuildStep.tsx` navigates to `orgHref(slug, "/")`, not `/onboarding`.
- `app/org/[slug]/onboarding/page.tsx` becomes a redirect to the dashboard, so
  old links still work. Delete `WelcomeFrame.tsx` and `welcome.css`.
- `SemesterGate`'s `/onboarding` skip becomes dead. Leave it or drop it.
- Nothing is lost by deleting it. The dashboard's shipped day-one empty states
  already ask for the first event and invite; the dues nudge in WelcomeFrame was
  a checklist item.

### 2. Who sees it, and how it remembers (no migration)
Reuse dead wiring instead of adding a column:
- `OrganizationConfig.onboardingCompletedAt` is stamped at creation in
  `provisionOrg` (`lib/services/org-service.ts` step 2), so every gate on it is a
  no-op today. Stop stamping it there.
- `/api/auth/me` already sends `org.onboardingComplete` (in `lib/api-types/me.ts`),
  and ChapterContext defaults it to `true` when missing. That is our signal, with
  **no wire change**.
- `completeOnboarding()` (org-config-service) and the `org.onboarding.completed`
  action already exist, are idempotent, and nothing calls them. Add a thin route,
  `POST /api/orgs/onboarding`: `buildContext` → `completeOnboarding` →
  `toResponse`. Gate it on org admin.
- Show the tour when `onboardingComplete === false` **and** the viewer is an org
  admin. Every existing org was stamped at creation, so none of them ever sees it.
- If they close the tab mid-tour, it isn't complete, so the welcome card offers
  again next visit. That's intended.
- Update the stale comment in `me/route.ts` (it still mentions a "finish setting
  up checklist").

Known limitation: the flag is per org, not per person. That's fine for a
founder-only tour. A co-admin added before the founder finishes would also see
it, which is harmless. A member version needs a per-person flag (Phase 4).

### 3. The first frame plays in order, not on timers
- The welcome card waits for the splash to end (`html[data-fls]` removed; see
  `FirstLoadSplashDriver.tsx`), then for the dashboard sections it needs
  (`loadedSections` brothers, plus the term and roles), then a short beat.
- It also defers while any global gate modal is up. SemesterGate won't fire
  (the term is seeded at creation) and TermsGate won't (terms are accepted in
  `/create`), but check anyway rather than stack two dialogs.

### 4. Stops come from what's really on the page
- Anchor cards by their existing `data-w` id (`DashGrid.tsx`): `next`, `week`,
  `needs`, `activity`, `members`. Anchor the sidebar nav and the profile row by
  new `data-tour` hooks.
- **Skip any stop whose anchor isn't rendered**: hidden by Arrange, workflow
  off, or no permission. Never spotlight empty space. The bars and "n of N"
  count the stops that survive.
- **Multi-hole spotlight.** The default layout is
  `main: next, week, activity` / `rail: needs, members, …`, so On your plate and
  Activity are *not* next to each other the way they were in the mock. Draw the
  scrim as one SVG mask with a hole per anchor, so stop 3 lights both cards
  wherever they sit (and stop 2 works if an admin splits next/week later).
- Words come from the org: `useVocab()` for page names (Members vs Brotherhood
  and so on) and `isNavVisible` for which page tiles stop 1's picture shows.
- Stop 4: if an active invite link exists (`useActiveInvites`), the button is
  **Copy invite link**. If not, it's **Create invite link**, and creating happens
  only on that explicit click (the standing rule: never mint a credential on
  open). The stop needs `MANAGE_SETTINGS`; otherwise it's skipped.
- Stop 5 opens the **real** profile menu. `SidebarProfile` gets a controlled
  `open` (or a window event) so the tour opens it and closes it on leave. No
  fake menu.

### 5. The welcome card never shows placeholders
"Built from your answers" renders only after the term (`useSemesters`), the
visible page count and the roles count have loaded. That's WelcomeFrame's
existing rule: a half-loaded card would say "6 pages" before it has checked.

## Build

New `app/components/welcome-tour/`:
- `WelcomeTour.tsx`: the gate (admin + `onboardingComplete === false` + splash
  done + data loaded), the welcome card, the stop machine, keyboard handling.
  It's mounted once in the dashboard page.
- `Spotlight.tsx`: the SVG mask scrim with N rounded holes, tracking its anchors
  every frame while open (scroll/resize/fonts), plus the ring.
- `stops.ts`: the stop definitions (anchor resolver, title, line, picture,
  optional action, required permission).
- `TourPictures.tsx`: the five looping pictures from the mock, built from real
  nav, vocab and data.
- `welcome-tour.css`: in a component CSS file, not `globals.css`, because the
  dev server has served stale globals before.
- Overlays portal to `body`, because `.main-route-transition` has `will-change`,
  which traps `position: fixed`. Same lesson as Arrange.

Server:
- `lib/services/org-service.ts`: drop the `onboardingCompletedAt` stamp.
- `app/api/orgs/onboarding/route.ts`: thin POST over `completeOnboarding`; check
  that the service enforces org admin, and add the check if it doesn't.
- `app/create/_components/BuildStep.tsx`: land on the dashboard.
- `app/org/[slug]/onboarding/page.tsx`: redirect; delete WelcomeFrame + CSS.

Accessibility and motion:
- The note is `role="dialog"` labelled by its title. Focus goes to the primary
  button and returns to the page after. Esc skips; ←/→ move between stops.
- The scrim blocks page clicks; scrolling still works and the spotlight follows.
- `prefers-reduced-motion`: no glide, instant moves, pictures show their end
  frame.

Phones (web):
- The note docks as a bottom sheet, or at the top when the anchor is the tab bar.
- Check that the phone dashboard (`phone-dash.css`, `PhoneGlances`) still renders
  the same `data-w` anchors; where it doesn't, that stop is skipped by rule 4.
- Stop 5 points at More, which opens the sidebar drawer where the profile row
  lives.

Native app: out of scope. Founders create orgs on the web (app v1 is members
only). The flag is server-side, so a native tour could read it later.

## Phases

1. **Signal + landing.** Stop stamping, add the route, land on the dashboard,
   redirect `/onboarding`. Ship together with Phase 2, since Phase 1 alone just
   drops founders on a plain dashboard.
2. **Tour.** Welcome card, five stops, multi-hole spotlight, real profile menu,
   invite copy/create, vocab-aware words, anchor-skipping.
3. **Polish.** Phone sheet, reduced motion, a11y pass, the dark (dusk) theme.
4. **Later, optional.** A three-stop member version (pages, week, yours) for
   people approved into an org, which needs a per-person flag (a Membership
   column, so a migration on the shared DB). Plus a quiet "Replay the welcome
   tour" link in /help.

## Verification

- Gates: `tsc --noEmit` + scripts/ checks (there's no lint script).
- Service test: `completeOnboarding` is idempotent, admin-only and org-scoped
  (add to `tests/tenancy/` if it touches a new path).
- Visual driver `scripts/_welcome-tour-shot.ts`. For read-only runs on :3000,
  stub `/api/auth/me` with `onboardingComplete:false` and stub the POST. For the
  end-to-end new-org flow (`/create` → splash → tour → Done → reload shows no
  tour), use the **isolated :3100 worktree + throwaway PG**: it writes, and
  dev and prod share one DB.
- Sweep: desktop 1440/1280/1024, phone 390, dusk + ivory, with a hidden card
  (Arrange) and with Meetings/Treasury workflows off, to prove stops skip
  cleanly.
