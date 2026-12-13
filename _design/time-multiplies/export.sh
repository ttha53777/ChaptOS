#!/bin/bash
# All sections render at 60fps and are concatenated without another lossy encode.
set -euo pipefail
mkdir -p /tmp/tmx out
if [ "${1:-}" != join ]; then
  bash studio/motion.sh
  for pair in '0 7' '7 14' '14 25' '25 35' '35 45'; do
    bash chunk.sh $pair
  done
fi
printf "file 's%s.mp4'\n" 0 7 14 25 35 >/tmp/tmx/edit.txt
ffmpeg -nostdin -y -loglevel error -f concat -safe 0 -i /tmp/tmx/edit.txt -i audio/mix.wav -i out/ChaptOS-Time-Multiplies.en.srt -map 0:v -map 1:a -map 2:s -c:s mov_text -metadata:s:s:0 language=eng -disposition:s:0 0 -c:v copy -c:a aac -b:a 256k -ar 48000 -movflags +faststart -metadata title='ChaptOS — Time Multiplies' -metadata comment='Make time together.' out/ChaptOS-Time-Multiplies.mp4
ffmpeg -y -loglevel error -ss 40.58 -i out/ChaptOS-Time-Multiplies.mp4 -frames:v 1 -q:v 1 out/ChaptOS-Time-Multiplies-cover.jpg
