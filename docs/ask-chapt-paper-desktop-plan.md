# Ask Chapt: paper restyle into the real app (desktop only)

Paste this whole file into a new chat. Work through it phase by phase.

## Goal

Bring the **desktop** Ask Chapt spotlight in line with the mock
`_design/Ask Chapt Paper.html`. That mock is the source of truth for look and
motion: open it and read its CSS and JS before each phase.

### In scope (desktop spotlight chrome)

- The panel and its top bar.
- The welcome screen and the composer.
- Sent user messages.
- The answer footing: follow-ups, sources and feedback.
- The Approvals view styling.
- The welcome → first-message animation.

### Out of scope

- **Answer types and bodies.** Don't touch the shapes (`chat/shapes/*`), the dues/attendance/week/minutes bodies, the rows, the verdict styling, `WritCard` or the working line. They keep rendering exactly as they do now.
- **Web mobile stays the same.** At `max-width: 767px` (`PHONE_QUERY` in `app/components/chat/usePhoneSheet.ts`) nothing may change, including `PhoneLanding`, `chat-phone.css`, the phone `STARTERS`, and the keyword marks in the phone user bubble. Screenshots at 390px must look identical before and after.
- **The native app (`mobile/`)**: not touched.
- **No new capabilities.** Restyle what exists (memory: mocks show only real capabilities). The mock has three things the real app lacks, so leave them out:
  - **An Approvals count badge.** The real Approvals view is a record, not a queue, so there is no pending count.
  - **A butter "draft" variant for sent messages and follow-ups.** A real follow is only `{label, ask}`, with no draft flag.
  - **The mock's fake dashboard shell.**

## Decisions the user already made (don't re-ask, don't revisit)

- **Welcome:**
  - The headline is exactly "Where should we *start*?", with a lilac highlighter on *start*.
  - No greeting line, subtitle or eyebrow.
  - Only the headline, the composer inline under it, and three question rows.
- **Desktop starters** must suit any org, not only ones with dues:
  1. "What's due for me this week?" (flag tile, butter)
  2. "What's happening this week?" (calendar tile, sky)
  3. "What did we decide at the last meeting?" (minutes tile, peach)
- **One composer everywhere** (welcome, thread, Approvals), with no box inside a box. The dock is just a fade, with no strip, border or background panel.
- **Sent message:**
  - An inked card: card background, 1.5px ink border, radius 18/18/6/18, a 3px sky offset shadow, and a lift-in animation.
  - Plain text: no keyword highlighting, and no time/who line under it.
  - **Rejected:** the sticky note and the ticket. Never bring them back.
- **No "Ask Chapt" who-label** above answers on desktop.
- **Follow-ups** are full-width rows with a small lilac tile, not pills.
- **Sources and feedback** sit on one hairline row: "✓ From Roster, Treasury · dues" on the left, the thumbs on the right.
- **Commits:** never add a `Co-Authored-By` trailer.

## Current real app (what you're changing)

- **`app/components/ChatWidget.tsx`** holds all of the spotlight.
  - Scenes: `"briefing" | "thread" | "approvals"`.
  - `phone` comes from `usePhoneSheet`.
  - The desktop welcome is `.cs-welcome`, with an h2 "What do you want to know?", a paragraph and `STARTERS` pills.
  - The composer is `<form className="composer">`, inside `.cs-dock` at the bottom.
  - User messages render `<MarkedQuestion>`.
  - The bar has `.tick`, `.title`, `.apprchip` and `.newq`, plus `.cs-close`, which is a phone-only chevron.
- **`app/components/chat/AnswerBlock.tsx`**: the footing is `.footing`, holding `SourcesRow` and `FeedbackRow`, then `.follows` with `.chip.next` buttons.
- **`app/components/chat/ApprovalsView.tsx`**: `.cs-inbox`, `.audit-filters` with `.fchip`, and `.appr-row` rows.
- **Styles:**
  - `app/paper-chat.css`, whose selectors start `html[data-aesthetic="paper"] .chat-root …`.
  - `app/components/chat-phone.css`: phone only, inside `@media (max-width: 767px)`, with selectors `html[data-aesthetic] body .chat-root …` that outrank paper-chat.
- **Fonts:** in paper, `--font-fraunces` already resolves to Bricolage Grotesque, so the mock's display font maps onto the existing var. Use the existing `--pp-*` tokens (`--pp-lilac`, `--pp-sky`, `--pp-butter`, `--pp-peach`, `-soft`, `-ink`, `-bd`, `--pp-mark-op`). Don't add new colour values.

## Phase 0: prep

1. **Check what's already changed.** Run `git status` and `git diff app/components/ChatWidget.tsx app/components/chat/WorkingLine.tsx`. Other work may have left uncommitted changes there. Build on top of them, never revert them, and commit only your own hunks (memory: commit around a concurrent session).
2. **Take a phone baseline.** Before any edit, screenshot the phone at 390px (welcome, a thread with a stubbed answer, Approvals) in light and dark. Base the script on `scripts/_chat-phone-shot.ts`. Memory notes on verifying the chat widget UI explain stubbing the `/api/ai/chat` SSE stream, and `npm run screenshot` does the dev_impersonate cookie. These shots are the "web mobile unchanged" acceptance check.
3. **Take a desktop baseline** at 1440 the same way, for comparison.

## Phase 1: a desktop-only stylesheet

- Create `app/components/chat/spotlight-desk.css` and import it from `ChatWidget.tsx`, next to the `chat-phone.css` import.
- Put every rule inside `@media (min-width: 768px)`, with selectors starting `html[data-aesthetic="paper"] body .chat-root …` so they outrank `paper-chat.css`.
- That media query is how phone stays untouched: no desktop rule can reach the phone.
- Any markup added for desktop gets `display:none` outside the query, or renders only when `!phone`.

## Phase 2: panel and bar

- **Panel (`.cs-spot`):**
  - `width: min(760px, 100%)`, card background, 1.5px ink border, radius 22px.
  - Shadow: `6px 6px 0 var(--pp-lilac)` plus the existing soft shadow.
  - `min-height: 444px`, the same in every scene, so the panel never jumps between welcome and thread.
- **Bar:**
  - Replace the diamond `.tick` on desktop with the mock's lilac mark tile (a sparkle on a lilac rounded square). Render it when `!phone`, or render both and hide one per breakpoint.
  - "Ask Chapt" title, no wrap.
  - Approvals pill (no count) and the New pill. New stays hidden on the welcome, as today.
  - A close × button on desktop that calls `closeSpotlight`. The existing `.cs-close` chevron stays phone-only.

## Phase 3: the composer, one component

- **Make one `composer` element.** Pull the existing `<form className="composer">…</form>` JSX into a local const so it can render in two places. Keep everything it does now: attachments, dictation, the stop state, and paste.
  - When `scene === "briefing" && !phone`, render it inside the welcome, under the headline.
  - Otherwise, render it inside `.cs-dock` as now. On a phone it always stays in the dock.
  - `textareaRef` re-attaches on remount. Make sure the existing focus effect re-runs on scene change, so the field keeps focus.
- **Desktop composer style:**
  - Card background, 1.5px ink border, radius 18, padding `7px 7px 7px 18px`.
  - Shadow `4px 4px 0 var(--pp-lilac)`.
  - 16px textarea, 40px send button.
  - The send stays ink when enabled, and the stop state stays as it is.
- **Dock:** no background, border or strip. The thread scrolls under a top fade instead. The mock's `.dock` is `margin-top:-28px; padding:28px 18px 16px 14px; background: linear-gradient(to bottom, transparent, var(--card) 26px)`. Give the thread and Approvals ~36px of bottom padding so the last line clears the fade.
- **Placeholders:**
  - "Ask about your chapter…" on the welcome.
  - "Ask a follow-up…" in a thread.
  - Approvals keeps "Ask about an approval…".

## Phase 4: welcome (desktop)

- **New starters.** Add `DESK_STARTERS` with the three questions above, each with a tile colour and an icon from `chat/icons.tsx`: flag, calendar, and a minutes/doc glyph. Don't add new SVGs if one exists.
  - Leave `STARTERS` and `PhoneLanding` alone, since the phone keeps them.
  - Before wiring them up, check each question gets a good real answer. Ask it in the dev app or run it through `scripts/eval-ask-the-chapter.ts`. If one routes badly, tell the user rather than inventing a fix in the answer pipeline.
- **Desktop `.cs-welcome` markup** becomes:
  ```
  <div class="brief"><h2>Where should we <em>start</em>?</h2>
    {composer}
    <div class="tries"> 3× <button class="try"><span class="tile">{icon}</span>{question}<svg class="go"/></button></div>
  </div>
  ```
  The existing `h2 em::before` highlighter style can stay. Copy the `.brief`, `.tries`, `.try`, `.tile` and `.go` styles from the mock.
- **Delete the paragraph** and the pills from the desktop branch.

## Phase 5: sent message and thread (desktop)

- **User message:**
  - When `!phone`, render plain `{m.content}` instead of `<MarkedQuestion>`. The phone keeps `MarkedQuestion`.
  - Restyle `.msg.user` on desktop to the inked card: radius `18px 18px 6px 18px`, `box-shadow: 3px 3px 0 var(--pp-sky)`, 14.5px/500, padding `9px 16px 10px`.
  - Add the mock's `lift` keyframe (translateY 14px, shadow grows from 0).
  - Keep the `.msg-files` attachment line.
- **Who-label:** hide `.msg.ai .who` on desktop.

## Phase 6: footing (desktop)

The footing is shared chrome under every answer. It is not an answer type.

- **Follow-ups:**
  - In `AnswerBlock.tsx`, add a `<span className="tile">` holding the arrow or sparkle icon inside each `.chip.next`. Hide it outside the desktop media query, so the phone renders exactly as before.
  - On desktop, restyle `.follows` into a column of `.try`-style rows: lilac tile, the question text, and a hover arrow.
- **Sources and feedback:** restyle `.footing` on desktop into one hairline row, with sources on the left as "✓ From A, B" and the feedback thumbs on the right.
  - On desktop, the follows sit above that row. Use CSS `order` or a flex column, not a DOM reorder, so the phone is unaffected.
  - The existing rule that hides `SourcesRow` when the working line already named everything stays. When it's hidden, the row is just the thumbs on the right.

## Phase 7: Approvals view (desktop)

- Restyle only what `ApprovalsView` already renders, using the mock's look:
  - Filter chips (`.fchip`) as the mock's filter pills.
  - Rows (`.appr-row`) as tinted rows rather than bordered cards.
  - The day label in mono caps.
- No new data or filters, and no count.

## Phase 8: welcome → first-message animation (desktop only)

Port the mock's `leaveWelcome` and `landFirst` functions, which use WAAPI. What the user sees:

1. The headline and rows lift 8px and fade, staggered 18ms apart over 170ms.
2. The composer FLIPs from its welcome position to the dock (a translate plus a width change, 560ms, `cubic-bezier(.16,.9,.3,1.02)`).
3. The new user card flies from its origin to its place in the thread, 620ms. It starts as bare text, and its border, fill and shadow fade in from 45% of the way. The origin is the composer text if the user typed, or the tapped row's question text (row left + 51px, vertical centre).
4. The first turn (the working line) fades in 6px, with a 300ms delay.

**Rule: the animation must never delay the answer.**

- Call `sendMessage` (the fetch) at once on submit or tap, before any animation.
- Keep `scene === "briefing"` mounted for the ~150ms fade, then switch to `"thread"`. The stream is already filling `messages` meanwhile, so nothing is lost.
- Capture the rects (composer, and the origin point) in a ref before the switch.
- Run the FLIP in a `useLayoutEffect` keyed on the thread's first mount, targeting `.cs-dock .composer` and the last `.msg.user`.
- **Fast answers** (`tryFastPath` replies can land in under 600ms): if an `answer` arrives while the flight is still running, speed the running animations up (`anim.updatePlaybackRate(3)`) or `finish()` them, rather than holding the answer back.
- **Skip all of it** when `phone` is true or `prefers-reduced-motion: reduce` matches. Then it's an instant switch.
- **New mid-stream:** `handleNew` already calls `stopStreaming()`. Confirm the send button is back to the arrow (not stop) on the welcome after New is pressed mid-answer. The mock had that bug.

## Verification

- **Type-check:** `npx tsc --noEmit` passes. There is no lint script (memory: verification gates).
- **Tests:** run the chat tests touched by the change: `tests/ai/chat-working-line.test.ts`, plus any that reference `MarkedQuestion`, the starters or `AnswerBlock`.
- **Desktop screenshots** at 1440, light and dark, with stubbed SSE:
  - the welcome
  - a typed question mid-flight (use CDP `Animation.setPlaybackRate(0.12)` to grab frames)
  - a thread with an answer and follow-ups
  - Approvals
  - New mid-stream
- **Phone at 390px:** repeat the Phase 0 phone shots. They must look identical. Any difference is a leak, so fix it inside the media query.
- **Overflow:** no horizontal overflow at 768px (the breakpoint edge) or at 1440.
- **Report back** with the screenshots described plainly, and list any starter question that answered poorly.

## Commit

- Commit only your own hunks, on a branch if you're on `main`.
- Message style: `feat(ask-chapt): paper spotlight chrome on desktop — welcome, composer, messages, footing`.
- No `Co-Authored-By` trailer.
