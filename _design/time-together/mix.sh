#!/bin/bash
set -e
python score.py
ffmpeg -v error -y -i "${CHAPT_CACHE:-/tmp/chaptos45}/premix.wav" -af "loudnorm=I=-14.5:TP=-1.5:LRA=10" -ar 48000 -c:a pcm_s24le audio/mix.wav
