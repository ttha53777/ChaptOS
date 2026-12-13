# Twelve Seconds

The delivery file is [ChaptOS-Twelve-Seconds-1080p.mp4](out/ChaptOS-Twelve-Seconds-1080p.mp4). Its English subtitle file is separate so the kinetic type stays unobstructed. A higher-bitrate master, cover frame and [credits](out/ChaptOS-Twelve-Seconds-credits.md) are in the same folder.

## The edit

| Time | Story |
| --- | --- |
| 00–07 | A watch hand, a runner and a drumbeat set up the twelve-second question. The cut travels from the Wright Flyer to the Moon and matches a bootprint to a runner’s shoe. |
| 07–18 | “Sit with us.” An invitation becomes a team and an audience. |
| 18–27 | The shutter closes. We find the organizer alone, fielding the same question twelve times. |
| 27–31 | One illustrative Ask Chapt exchange resolves the interruption. |
| 31–39 | The room fills. “Hey! Get in here!” |
| 39–45 | The photo becomes a print. “Be in the moments you make.” |

## Local project

The prepared camera clips, photographs and mark are in the local `media/` folder. The stereo mix and dialogue takes are in `audio/`. Keep these with the project for offline editing. The source media and high-bitrate master are excluded from Git.

Run commands from this directory with Python 3.12 and FFmpeg. The render reads the project fonts in `../../assets/fonts`. The camera list in `cut.py` uses 24 frames per second. The render uses the prepared clips, so it does not require a network connection.

```sh
python -m pip install numpy opencv-python-headless pillow fonttools brotli
python render.py sheet
python render.py film
bash export.sh
```

The optional sound rebuild uses SciPy, SoundFile and Kokoro ONNX. The prepared mix already contains the dialogue. For an instrument or effects remix, run `python fetch.py sound`, then `bash mix.sh`. To regenerate narration, run `python fetch.py voice` and `python voices.py` before mixing. To change clip in-points, use `python fetch.py camera`, move the affected trimmed clips out of `media/`, then run `python cut.py`. Downloads and proofs go to `CHAPT_CACHE`, which defaults to `/tmp/chaptos45`.
