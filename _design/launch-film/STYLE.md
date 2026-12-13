# ChaptOS launch film — style guide & shot list

Source of truth: chaptos.com (captured in `assets/site/`, 2026-10-08) + `_design/Launch Showcase Paper.html` (the mock reel; its tokens and plate components are lifted verbatim into `film/mock.css`).

## Identity (from the live site)
- **Paper**: cream `#FFFCF6`, four soft pastel washes; brown-black ink `#26211B`, never pure black.
- **Mark**: butter `#FFE5A0` rounded square, 2.4px ink stroke, two dot eyes + a smile. Wordmark "ChaptOS" in Bricolage Grotesque.
- **Type**: Bricolage Grotesque (display, opsz 96, 700–800, −0.03 to −0.045em) · Inter (UI) · IBM Plex Mono (kickers, figures, paths).
- **Signature moves**: hard offset shadows in a pastel (`6px 6px 0 var(--lilac)`), highlighter swipe behind one word, taped sticky notes rotated ±3°, eyebrow = coloured dash + tracked caps, rubber stamps, ticket notches.
- **Accent discipline**: ink + butter carry the film. Module pastels appear only inside product UI, the way the app uses them. Ask Chapt = lilac.
- **Copy**: lines are the site's own ("Open one page. It already knows what today needs.", "Nothing sends without your OK.", "Ask your org a question."), or the mock's plate headlines. No invented capabilities.

## Banned
Centered title on gradient · opacity fade-ins as the default entrance · glow on UI · particles · floating glass cards · frame borders / corner labels · repeated push-ins.

## Motion language
- Everything is a pure function of `t` (`window.seek(t)`); seeded noise only.
- Paper is physical: things *land* (overshoot + shadow tightening), *stamp* (scale 1.6→1 + camera kick), *peel*, *slide under tape*. Shadows lengthen with height.
- Camera lives in a real CSS 3D world (the desk). Whips get true accumulation motion blur (renderer averages sub-frames).
- 120 BPM. Bar = 2 s. Every entrance sits on a 16th.

## Sound
Original cue synthesized in `synth.mjs` from the same `timeline.js` the picture reads. D minor → D major resolution at the lockup. Paper slaps, keycaps, stamps, whooshes panned with motion. Sonic logo: three-note mallet rise (D–F♯–A) over a sub thump — heard at the first logo stamp (6.0 s) and resolved at the end.

## Shot list (16:9, 62 s)
| # | t | Shot | Music |
|---|---|------|-------|
| 1 | 0–3 | **Chaos macro.** Hard open on a scrap ("dues_FALL_v4_FINAL.xlsx"); camera whips scrap-to-scrap on beats, then 8ths, then 16ths — the site's own pain quotes. | kick + paper slap per scrap, accelerating |
| 2 | 3–6 | **Pull-out.** Reveal the whole messy desk. "Your org is everywhere." Then every scrap is sucked into one point (speed-ramp, motion blur). | riser |
| 3 | 6–8 | **Logo stamp.** The butter mark slams down, eyes pop, smile draws, wordmark slides out of the mark. | sonic logo #1 |
| 4 | 8–10 | **Match cut.** The mark's rounded rect grows into the app window; the dashboard assembles. | groove in |
| 5 | 10–16 | **Exploded dashboard.** The briefing tilts into 3D and separates into layers. "Open one page. / It already knows / what today needs." | |
| 6 | 16–34 | **Six plates on the desk**, one per 1.5 bars, whip-panned: join requests → Timeline → live check-in → Treasury → minutes→tasks → roles. One continuous Hilltop Robotics story. | full groove |
| 7 | 34–36 | **Overhead.** Camera cranes up: every plate on one desk, ink threads connecting the story. "All of it. One place." | fill |
| 8 | 36–48 | **Ask Chapt.** Lights drop. ⌘ and K keycaps press. Spotlight unfolds. Question types. The ledger checks real records: Treasury and Attendance sheets fly back in as vellum strips and overlap — three faces on both lists. Verdict, rows, drafted reminder: "Waiting on you". | breakdown → tension |
| 9 | 48–50 | **Approve.** Click → SENT stamp, light floods back. | drop |
| 10 | 50–54 | "Ask your org anything." → every kind of org. | |
| 11 | 54–62 | **Resolve.** Plates square up into one stack, fold into the mark. "Your whole org. Under control." Lockup + CTA + chaptos.com. | sonic logo resolved, D major |

Reconstructed UI is illustrative, built from the mock's components and the site's public examples; all names and records are fictional.
