# ChaptOS — "Pull the Thread" (35s commercial)

**Idea.** An org's life is one tangled scribble: group chats, sticky notes, missed dates, a $40 question mark. Pull its loose end and the scribble straightens into a single line, the ChaptOS timeline. Everything hangs off that line, and at the end it loops around the people, which was the point all along.

| t (s) | Beat | Picture | Sound |
|---|---|---|---|
| 0–2 | Hook | "99+" badge buzzes, bursts into 12 group-chat bubbles | pop + phone buzz, pentatonic pings |
| 2–4 | Problem | "Running an org" / *is a lot.* (hand-drawn), bubbles swept off | stabs, D-minor tick groove |
| 4–8 | Chaos | sticky (crossed out) · calendar (MISSED stamp) · empty sign-in sheet · "$40??" slip, drifting members, one caption at a time | thuds per slam, scribbles |
| 8–9.4 | Tangle | ink scribble swallows the props and balls them up | scribble noise, snare build |
| 9.6–10.5 | Pull | loose end yanked, tangle unravels into one straight line | riser + zip, 80ms silence |
| 10.5–12 | Brand | line drops like a plucked string, logo pops, wordmark rolls out, "Your whole org. One place." | DROP into D major |
| 12–15.75 | Events | line grows week ticks and months, tickets spring up on pins, starred formal | ticks, pops |
| 15.75–19.25 | Tasks | whip pan, to-do card hangs from the line, checks; the chaos sticky returns and becomes a row | whoosh, dings |
| 19.25–22.75 | Meetings | meeting card + attendance wave 0→22/24 | rising pings per check-in |
| 22.75–26.25 | Dues | treasury rolls to $8,420, dues bar, the "$40??" slip lands as a ledger row | counter ticks, coin |
| 26.25–27.25 | System | zoom out: all four on one line, "All connected." | big reverse whoosh |
| 27.25–30.5 | Ask Chapt | "Who still owes dues?" typed, data flows from Dues, answer + "Send a reminder" | breath: filtered, typing |
| 30.5–32.5 | Heart | the people gather, lasso loop, "Less admin. / More together." | half-time G → A |
| 32.5–35 | End | logo, "Run the org, not the paperwork.", chaptos.com | D-major sting, ring-out |

Every chaos object comes back resolved: the sticky note becomes a task, the $40 slip becomes a ledger row, the drifting members end up checked in and then together.

## Files
- `timeline.js`: the one clock (cues in seconds, 120 BPM, bars from 0.5s). Picture and sound both read it.
- `film.html`: the film. `window.seek(t)` paints frame t as a pure function of time (seeded noise only). Open it directly for a live preview; click to play with the score, and add `?t=20` to start at 20s.
- `synth.mjs`: synthesizes score + SFX → `out/score.wav` (two-pass loudnorm to −14 LUFS).
- `render.mjs`: `sheet [times…]` contact sheet · `shot t` single frame · `film [workers]` 1080p60 H.264 CRF16 + AAC. Frames stream into ffmpeg; nothing is written to disk per frame.

```
node synth.mjs && node render.mjs film 5   # ≈ out/chaptos-commercial.mp4
```
