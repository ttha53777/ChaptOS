# Ask the Chapter

The 50-second Ask Chapt launch film, built in Remotion. 1920×1080, 60 fps, 3,000 frames, pure white. Scenes are authored in 2,880 source frames; from 0:38 a time warp (`WARP` in timeline.js) eases playback to ~0.83× so the ending breathes, and the score goes through the same mapping.
Treatment and storyboard: https://claude.ai/artifact/QSD9RwwoT2WtsSR3gV9LCL

```
npm install
npm run studio        # scrub it in Remotion Studio
npm run synth         # regenerate public/score.wav (-14 LUFS)
TYPING_ONLY=1 node scripts/synth.mjs   # keystrokes only -> public/score-typing.wav (mux onto the picture for a typing-only cut)
npm run render        # synth + out/ask-the-chapter.mp4 (H.264, CRF 16, yuv420p)
npm run sheet         # contact sheet: one frame per beat -> out/sheet.png
node scripts/sheet.mjs 905 1228        # single frames at full size -> out/frames/
./scripts/strip.sh name 4 760 770 780  # a strip of frames at 1/4 scale -> out/name.png
node scripts/keys-preview.mjs          # audition every keystroke variation -> out/keys-bank.wav
```

## How it's put together

- `src/lib/timeline.js` is the source of truth. It holds scene ranges, every typed line (seeded
  keystroke schedules) and the key moments. It's plain ESM so the picture and `scripts/synth.mjs` read
  the same numbers. Change a typing speed here and the key clicks move with it.
- Every scene is a pure function of the absolute frame. No state is carried between frames and
  randomness is seeded (mulberry32), so any frame renders the same in isolation.
- `src/components/kit.tsx` has the shared pieces: typing and caret, word rise, verdict with highlighter
  or underline, the pencil `Stroke` (constant hand speed, with the pencil riding the tip), the talking
  tile `Mark` (with `morph` to the ChaptOS tile), the question card, source chips, draft card, stamp and
  pointer.
- `src/lib/paths.ts` has the authored pencil paths: lasso, rings, question marks and the "e-board"
  lettering, which is drawn as monoline strokes, not a script font.

| Scenes | File | Frames |
|---|---|---|
| S01 Blink · S02 Chorus · S03 Lasso | `scenes/Opening.tsx` | 0–659 |
| S04 On my plate · S05 Can't make it | `scenes/Member.tsx` | 660–1289 |
| S06 Correction · S07 Who's slipping · S08 Dues · S09 Make it real | `scenes/Officer.tsx` | 1290–2219 |
| S10 Everything else · S11 Ask the Chapter · S12 ChaptOS | `scenes/Finale.tsx` | 2220–2879 |

## Rules the film keeps

- Ink is people, lilac is Chapt. Pastels only carry meaning (butter = draft/to-do, mint = done,
  rose = missed/owed/locked, peach = meetings, sky = your question).
- Nothing crossfades between scenes. Each transition turns one object into the next.
- Only shipped Ask Chapt capabilities appear on screen. The working line names sources without a time
  claim, and there are no reminders, RSVPs or notifications.
- Sound is synthesized in code on the 100 BPM grid (36 frames per beat): additive piano, Karplus-Strong
  plucks, pads, a filtered sine kick, pencil grain and stamps.
- Typing: a bank of 18 key taps plus 5 spacebar, 4 backspace and 3 Enter (30–70 ms each: tiny
  damped click + filtered-noise keycap + warm low-mid body), never the same tap within three presses.
  The rhythm is human (word bursts, think-pauses, a beat before fixing a typo) but rescaled so each
  line's first and last keys keep their frames. `ENTER` in timeline.js presses the card in on send.
