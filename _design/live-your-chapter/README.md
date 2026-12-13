# ChaptOS — "Live Your Chapter" (45s, 16:9)

**Idea.** Humanity's biggest moments took almost no time: 12 seconds of flight, a 3:59.4 mile, 8 days to the Moon. None of them happened alone. You get four years (1,461 days) with your people, and the admin eats them. Take them back. *Live your chapter.* ("Chapter" is the org and the season of life.)

| t (s) | Beat | Picture | Sound |
|---|---|---|---|
| 0–2.5 | Hook | "12 seconds." on black → Wright Flyer, 1903 | sub boom, clock tick begins |
| 2.5–5 | | aerial track; stopwatch rolls to 3:59.4; "Trained on his lunch breaks." | stopwatch ticks, bell |
| 5–7.5 | | Apollo 11: "8 days. To the Moon and back." | boom + motif note |
| 7.5–10 | Turn | Earthrise: "None of them did it *alone*."; push into the planet | pad opens, riser |
| 10–12.5 | Match cut | blue Earth → blue pool, water-polo huddle: "You get four years. 1,461 days." | splash, groove enters |
| 12.5–20 | Montage | 12 cuts on the beat: find your *people* / build *something* / *lead* / make it *count* | full groove Bm–G–D–A |
| 20–26.25 | Problem | the photo shrinks into a phone; its clock is "days left", draining as notifications pile up (chasing dues, group-chat archaeology, the spreadsheet again, hunting for the minutes) | groove pulled; clock accelerates; pings |
| 26.25–28.75 | Low point | strobe of the montage, drained: "Managing what you love / instead of *living* it." | grinding chord |
| 28.75–30 | Silence | "Take them back." The counter rolls 0 → 1,461 | true silence, heartbeat, riser |
| 30–35 | Drop | paper world: the ChaptOS mark; the same four notifications land on one timeline and flip into real records; Ask Chapt: "Who still owes dues?" → reminder sent | D major + D–F#–A bell sonic logo |
| 35–41.25 | Climax | full colour, cuts on every beat: Be *there* / Late *nights* / Big *wins* / Long *drives* / Each *other* (the last photo is the one drained in act III) | biggest groove, choir, toms |
| 41.25–45 | End | "Live your *chapter*." + lockup + chaptos.com | sting, sonic logo resolved to the octave |

## Files
- `timeline.js` is the one clock (96 BPM, every cut on a beat), read by both picture and sound.
- `film.html` is the film. `window.seek(t)` paints frame t as a pure function of time, with seeded grain only. Open it for a live preview (click to play with the score, `?t=20` to start there).
- `synth.mjs` writes `out/score.wav`: the score and all SFX, synthesized, two-pass loudnorm to −14 LUFS.
- `render.mjs` has three modes: `sheet [times…]` (contact sheet), `shot t`, and `film [workers]` (1080p60 H.264 CRF16 + AAC, streamed to ffmpeg).
- `tools/commons.mjs` and `tools/fetch.mjs` do the photo sourcing through the Wikimedia Commons API. Licences are filtered to PD/CC0/CC BY.
- `CREDITS.md` lists every photo with its author, licence and source.

```
node synth.mjs && node render.mjs film 5   # ≈2.5 min → out/chaptos-live-your-chapter-16x9.mp4
```

## Before this runs publicly
- **CC BY credits** (track, huddle, hack, bridge) must appear with the film, e.g. in the description. The others are PD/CC0.
- **People in the photos have no model releases.** CC0/PD covers the photographer's copyright, not the subjects' publicity rights. For a paid ad, swap the identifiable-people shots for releases-cleared stock or your own members (with consent). Every shot is one line in `SHOTS` in `film.html`.
- The facts are true as stated. Wright Flyer, 17 Dec 1903: 12 s. Bannister, 6 May 1954: 3:59.4; he was a medical student who trained in lunch breaks, with pacers Brasher and Chataway. Apollo 11, 16–24 Jul 1969: about 8 days. The product figures (34 of 40 paid, 6 still owe) are illustrative UI.
