# AskChaptShowcase

A 9:16 motion segment (1080×1920, 30fps, ~26.9s) for the middle of the 55-second ad.
It opens mid-flood on the 2am phone and ends on a full-frame golden glow, ready to dissolve into the morning shot.
The Ask Chapt UI is rebuilt from the real paper skin: `app/paper-chat.css`, `paper-chat-kit.css`, `chat/working-line.css`, `WritCard.tsx`, `lib/ai-tools.ts` TOOL_UI / PROPOSAL_META, and `lib/chat/working-status.ts`.

```bash
npm install            # or reuse ../ask-chapt-ad/node_modules (this folder symlinks it)
npx remotion studio    # preview
npx remotion render AskChaptShowcase out/showcase.mp4
npm run stills         # QA stills → qa/  (node tools/stills.mjs 120 400 → specific frames)
npm run sfx            # re-synthesize public/audio/sfx.wav from the cue list
```

## Files

| file | what's in it |
|---|---|
| `src/config/timing.ts` | every cue, in seconds. Beats chain (each `start` = the previous beat's end), so retiming one beat shifts everything after it |
| `src/config/content.ts` | all copy and data (fictional) |
| `src/config/theme.ts` | colours, fonts, radii, type sizes, sheet geometry (real CSS × `FILM_SCALE` 2.4) |
| `src/config/sound.ts` | `SOUND_CUES`, built from timing.ts (frame, kind, description) |
| `src/scenes/*` | Collapse · Title · Showcase (four beats + the reveal grid) · Handoff |

## Handoff frame
Drop the last frame of the 2am clip at `public/handoff-in.png` (1080×1920). The collapse then opens over it, blurring and dimming it under the banners.
Without the file, it opens on a dark, blurred phone glow.

## Audio
`public/audio/sfx.wav` is a synthesized placeholder track: sines and noise only, with no samples or copyrighted audio. It's generated from `SOUND_CUES`, so run `npm run sfx` after any retime.
`public/audio/cues.json` is the same list for a sound designer. Add `public/audio/music.wav` for a bed (it plays at 0.8 volume).
A missing file is skipped, so you can delete either file and the film renders without it.

## Retiming
Change `cps` (typing speed), the gaps, or a beat's `hold` in `timing.ts`. `checkRules()` warns in the Studio console if a change breaks either readability rule:
a prompt must stay readable ≥ 0.8s after typing ends, and each card must hold ≥ 1.5s before the next cut.
