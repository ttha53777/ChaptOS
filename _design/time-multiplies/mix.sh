set -e
python studio/score.py
ffmpeg -loglevel error -y -i /tmp/tmx/premix.wav -af 'loudnorm=I=-14.5:LRA=9:TP=-1.7' -ar 48000 -c:a pcm_s24le audio/mix.wav
