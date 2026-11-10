#!/bin/bash
# sheet.sh <prefix> <out.jpg>: contact sheet (2 rows) of out/dancing/stills/<prefix>*.jpg in frame order
cd "${REMOTION_PROJECT:-$(dirname "$0")/../..}/out/dancing/stills"
L=($(ls $1*.jpg | sort -t_ -k2 -n)); n=${#L[@]}; h=$(( (n+1)/2 ))
args=""; fc=""; for i in "${!L[@]}"; do args="$args -i ${L[$i]}"; fc="$fc[$i:v]scale=270:480[s$i];"; done
r1=""; for i in $(seq 0 $((h-1))); do r1="$r1[s$i]"; done
r2=""; for i in $(seq $h $((n-1))); do r2="$r2[s$i]"; done
lay() { for i in $(seq 0 $(($1-1))); do echo -n "$((i*270))_0|"; done | sed 's/|$//'; }
ffmpeg -v error -y $args -filter_complex "${fc}${r1}xstack=inputs=$h:layout=$(lay $h)[a];${r2}xstack=inputs=$((n-h)):layout=$(lay $((n-h))),pad=$((h*270)):480[b];[a][b]vstack[o]" -map "[o]" -frames:v 1 $2
