#!/bin/zsh
# strip.sh name cols frames...  -> out/<name>.png, frames at 1/4 scale tiled
name=$1; cols=$2; shift 2
SCALE=${SCALE:-0.25} node scripts/sheet.mjs "$@" > /dev/null || exit 1
args=(); for fr in "$@"; do args+=(-i out/frames/f$fr.png); done
n=$#; rows=$(( (n + cols - 1) / cols ))
ffmpeg -y -loglevel error "${args[@]}" -filter_complex "$(for i in $(seq 0 $((n-1))); do printf "[$i]pad=iw+4:ih+4:2:2:0xD8D0C4[p$i];"; done)$(for i in $(seq 0 $((n-1))); do printf "[p$i]"; done)xstack=inputs=${n}:layout=$(python3 -c "
c=$cols;n=$n
print('|'.join(f'{\"+\".join([\"w0\"]*(i%c)) or 0}_{\"+\".join([\"h0\"]*(i//c)) or 0}' for i in range(n)))"):fill=white" out/$name.png && echo out/$name.png
