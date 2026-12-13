#!/bin/bash
set -euo pipefail
fps=${FPS:-60}
node render.mjs movie "$1" "$2" "$fps" | ffmpeg -nostdin -loglevel error -y -f rawvideo -pix_fmt rgba -s 1920x1080 -r "$fps" -i - -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:v libx264 -threads 5 -preset veryfast -crf 15 -g 120 -bf 2 "/tmp/tmx/s$1.mp4"
