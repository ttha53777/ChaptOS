# Everyone Texts Natalie: Ask Chapt film (animatic)

A 56 s, 9:16, no-voiceover film for Ask Chapt. The treatment (shots, copy, cues and pacing) lives in the Claude Doc at https://claude.ai/artifact/Vek2a2Q3LjecDTZd6g62Bo. This package is phase 2 of it: the **animatic**. Every shot is here with the real words and timings, but the product UI is plain boxes, and the music is a rough sketch.

## Commands (Node 22: `nvm use 22`)
```sh
npm run synth                 # score + sfx → out/mix.wav, public/mix.wav, beats.json (-14 LUFS)
npm run studio                # Remotion Studio: scrub every frame
npx remotion render src/index.ts EveryoneTextsNatalie30 out/natalie-animatic-v1.mp4            # 1080×1920, 30 fps
npx remotion render src/index.ts EveryoneTextsNatalie30 out/preview-half.mp4 --scale=0.5        # fast, phone-size
npx remotion still  src/index.ts EveryoneTextsNatalie30 qa/x.png --frame=45 --scale=0.5         # one frame (frame = s × 30)
ffmpeg -i out/preview-half.mp4 -vf "fps=1,scale=180:-1,tile=8x7" -frames:v 1 qa/sheet-1s.png   # contact sheet
```

## Layout
- `src/timeline.ts` is THE cue sheet. It holds every time in seconds on the 120 BPM grid. `synth.mjs` imports the same file, so moving a cue moves its sound.
- `src/Film.tsx` picks the shot by absolute time. Every frame is a pure function of `t`, with no CSS transitions, timers or `Math.random`.
- `src/shots/Pile.tsx` is 01–02. `Story.tsx` is 03, 04, 10, 11, 13 and 14. `Answers.tsx` is the Ask Chapt sheet, the 5 s answer-turn rhythm, 05–09 and 12.
- `src/ui.tsx` holds the paper, the talking tile (the real ChaptMark geometry), chips, kinetic lines, the highlighter and the tap ring.
- `synth.mjs` reuses the launch film's instruments (lines 23–123 of `../launch-film/synth.mjs`) and adds a phone buzz and a tape tear.
- The `slate` prop burns in the shot and timecode for review. Set it to false for the real render.

## Not yet (later phases)
The real paper product plates, the handwriting face for the note, the motion blur, the full score, and the 60 fps master.
