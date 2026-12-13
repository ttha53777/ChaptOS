#!/bin/bash
set -euo pipefail
stem=out/ChaptOS-Twelve-Seconds
ffmpeg -y -v error -i "$stem-master.mp4" -map 0:v -map 0:a -vf setsar=1 -c:v libx264 -pix_fmt yuv420p -preset medium -threads 6 -crf 19 -maxrate 16M -bufsize 20M -g 48 -profile:v high -level:v 4.1 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a copy -movflags +faststart "$stem-1080p.mp4"
ffmpeg -v error -ss 41 -i "$stem-1080p.mp4" -frames:v 1 -q:v 1 -y "$stem-cover.jpg"
