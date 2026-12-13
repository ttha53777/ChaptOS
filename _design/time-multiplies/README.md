# ChaptOS · Time Multiplies

[Play the 45-second film](out/ChaptOS-Time-Multiplies.mp4) · [Smaller playback copy](out/ChaptOS-Time-Multiplies-720p.mp4) · [Captions](out/ChaptOS-Time-Multiplies.en.srt) · [Source credits and release review](out/ChaptOS-Time-Multiplies-credits.md)

The 1080p master runs at 60 fps with 48 kHz stereo AAC and optional English captions. The 720p copy runs at 30 fps. Both run for 45 seconds. The final mix measured −14.3 LUFS integrated with a −4.2 dBTP peak after encoding.

## The edit

| Seconds | Picture | Sound |
|---|---|---|
| 0–7 | One minute breaks into 600 photo dots. The dots assemble into ten hours. | A single clap becomes a group pulse. |
| 7–14 | A drum, a familiar sound, a step, a dance, and new friends. | Melodic response over a syncopated hand drum. |
| 14–25 | The calendar, budget, rehearsal and twelve repeated questions crowd the frame. | Ticks and keystrokes take over the beat. |
| 25–35 | The student society shares the work in ChaptOS. Ask Chapt retrieves the rehearsal details. | The acoustic arrangement returns, then drops away. |
| 35–42 | A clap opens into a celebration. The photographs assemble into the title. | The room joins the rhythm. |
| 42–45 | The dots become the ChaptOS smile. | Three notes and a final clap. |

## Render the project

This is a standalone motion project. Keep the media, live clips, audio and subtitle files together. Run the following from this folder with Node 20 or newer, npm and FFmpeg with libx264. The working cache is in `/tmp/tmx`. Allow one render at a time.

```sh
npm ci
npm run preview
npm run render
npm run web
```

The preview creates `/tmp/tmx/sheet.jpg`. The render script writes the 1080p master and cover to `out`. The web script makes the smaller file. The project includes prepared fonts, alpha cutouts, seven live-action inserts and the final stereo mix. Re-rendering video needs no model, API key or remote assets.

## Change the animation

The timeline lives in [render.mjs](render.mjs). The functions opening, humanity, admin, release and finale use absolute seconds. The files array near the end lists the plates each section needs. The photo atlas reuses 197 images across the 600 animated dots. These portray collective time, with no specific savings claim. All interface data is fictional.

After the preview has prepared the live-action frames, review a timestamp or a set of shots like this.

```sh
node render.mjs still 35.48
node render.mjs sheet '1.95,4.4,11.2,13.3,24.2,30.48,32.9,35.47,39.5,40.5,42.9,44'
```

The resulting still is `/tmp/tmx/still.jpg`. A targeted section can be re-rendered with `bash chunk.sh 25 35` and reassembled with `bash export.sh join` after a full render has built the other sections.

## Rebuild the audio

The 19 spoken takes and their cue times are in `audio`. The score uses the project's reusable sample playback routines and a new 120 BPM arrangement. To regenerate it, activate a Python 3.12 environment with NumPy, SciPy, soundfile and kokoro-onnx. Run `bash fetch.sh` to cache the samples and voice model, then the following commands.

```sh
python studio/narrate.py
python studio/captions.py
bash mix.sh
```

The narration uses the Heart and Bella voices in Kokoro. The stereo mix can also be replaced directly in `audio/mix.wav` with a 45-second, 48 kHz WAV. The source list for the instruments and effects is in `studio/audio-sources.json`. Keep the project files for internal editing. See the credits for footage and photo permissions before public distribution.
