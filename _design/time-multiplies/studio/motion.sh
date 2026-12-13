set -e
mkdir -p /tmp/tmx/vframes
for i in 24 216 408 495 528 576 804; do
ffmpeg -loglevel error -y -i media/live/c$i.mp4 -vf 'scale=1600:900' -q:v 2 /tmp/tmx/vframes/$i-%02d.jpg
done
