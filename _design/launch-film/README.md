# ChaptOS launch film

62 s · 1920×1080 · 60 fps · H.264 + 48 kHz stereo AAC · −14 LUFS.
Built from `_design/Launch Showcase Paper.html` (the mock reel) and chaptos.com (captured to `assets/site/`).
See `STYLE.md` for the style guide and shot list.

## Layout
```
film/            editable source — open film/index.html in Chrome
  index.html       shell (icon sprite lifted from the mock)
  timeline.js      THE cue sheet: scene windows, blur windows, every cue in seconds (120 BPM grid)
  engine.js        pure-function-of-time engine: seek(t), camera, kinetic type, grain, format (F)
  ui.js            product UI builders (mock markup, chaptos.com mark, Hilltop Robotics data)
  mock.css         tokens + plate components lifted verbatim from the mock
  film.css         film layer (all transitions/animations disabled; JS drives every state)
  scenes/01-07     one file per sequence
synth.mjs        score + sound design, synthesized from timeline.js → out/mix.wav, beats.json
tools/render.mjs deterministic renderer (parallel segments, accumulation motion blur, mux)
tools/shots.mjs  stills / contact sheets at given times     tools/probe.mjs  evaluate JS at time t
assets/          fonts (local woff2), site captures
out/             renders + mix
qa/              contact sheets from the review passes
```

## Commands
```sh
node synth.mjs                                   # score → out/mix.wav (re-run after editing cues)
node tools/render.mjs                            # final 16:9 → out/chaptos-launch-16x9.mp4
node tools/render.mjs --preview                  # half-res, no blur, fast
node tools/render.mjs --from 36 --to 50          # one section
node tools/render.mjs --f v                      # 9:16 layout (see below)
node tools/shots.mjs mysheet 0.25:62:0.5 --sheet 10   # one frame per beat
open "film/index.html?t=42.5"                    # park on a frame;  ?play previews with sound
```

## Rules the source follows
- `window.seek(t)` paints frame t from nothing; no transitions, timers, rAF or `Math.random` (seeded `mulberry32` only). Any frame can be rendered in any order, which is what lets four workers render in parallel.
- Picture and sound read the same `timeline.js`, so moving a cue moves its sound. `beats.json` is the beat grid measured back out of the mix.
- Motion blur: `TL.blur` windows give a sub-frame count (averaged by the renderer over a 324° shutter) and a peak smear that fuses the sub-frames into a streak on whips.

## 9:16
Every scene reads `F` (`?f=v` → 1080×1920) for its type positions, sizes and camera framing, so the vertical cut re-frames rather than crops: type stacks above the product, the desk camera centres plates low, the Ask panel and vellum strips stack. The vertical layout has scaffolding in every scene but has not been tuned frame by frame — run `node tools/shots.mjs v 0.25:62:0.5 --f v --sheet 10` and adjust the `F.v ?` branches before rendering it.

## Honesty notes
UI is reconstructed from the mock's components and the public chaptos.com examples (illustrative, not authenticated screens). All names and records are fictional. Every capability shown is one the site or the mock describes: reviewed join requests, the shared Timeline, live check-in, the Treasury ledger, minutes → tasks, role-based access, Ask Chapt checking records and drafting actions that a permitted officer approves.
