set -euo pipefail
ffmpeg -loglevel error -nostdin -y -i out/ChaptOS-Time-Multiplies.mp4 -map 0 -vf 'fps=30,scale=1280:720:flags=lanczos' -c:v libx264 -pix_fmt yuv420p -threads 4 -preset medium -crf 21 -c:a aac -b:a 160k -c:s copy -disposition:s:0 0 -movflags +faststart out/ChaptOS-Time-Multiplies-720p.mp4
