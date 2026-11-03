#!/usr/bin/env bash
# Renders preview.mp4, the Catalog's look at the drawing: the real
# thermostat.riv heating, easing into cooling, and back. Each frame is one
# headless render by Rive's CLI, at 15 frames a second; ffmpeg joins them
# into a short silent H.264 video, which every browser plays and which keeps
# the glows smooth. RIVE names the CLI to run, as for build.sh.
set -euo pipefail
cd "$(dirname "$0")/rive"
RIVE="${RIVE:-rive}"
frames=$(mktemp -d)
trap 'rm -rf "$frames"' EXIT
n=0
shot() {
	"$RIVE" . --screenshot="$frames/$(printf %04d "$n").png" --viewport=480x480 --fit=contain "$@" >/dev/null 2>&1
	n=$((n + 1))
}
heat=(--data=heating=true --data=cooling=false --data=temperature=67 --data=target=70)
cool=(--data=heating=false --data=cooling=true --data=temperature=74 --data=target=71)
# Heating, one whole loop, once it has settled.
for k in $(seq 0 4 140); do shot "${heat[@]}" --advance=$((40 + k)); done
# A change of mind: it eases into cooling, and its loop plays.
for k in $(seq 1 4 180); do shot "${heat[@]}" --advance=184 "${cool[@]}" --advance="$k"; done
# And back.
for k in $(seq 1 4 60); do shot "${cool[@]}" --advance=184 "${heat[@]}" --advance="$k"; done
ffmpeg -loglevel error -y -framerate 15 -i "$frames/%04d.png" \
	-c:v libx264 -profile:v high -pix_fmt yuv420p -crf 20 -movflags +faststart -an ../preview.mp4
echo "preview.mp4: $n frames, $(wc -c < ../preview.mp4) bytes"
