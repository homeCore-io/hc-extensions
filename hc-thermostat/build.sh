#!/bin/sh
# Builds thermostat.riv from the Rive project in rive/: writes the scene from
# gen.mjs, checks it, and builds it with Rive's CLI (https://rive.app/cli).
# RIVE names the CLI to run; on NixOS that's a wrapper that supplies its libraries.
set -e
cd "$(dirname "$0")/rive"
RIVE="${RIVE:-rive}"
node gen.mjs
"$RIVE" . --verify
"$RIVE" inspect . --summary | grep -q '"problems": \[\]' || { "$RIVE" inspect . --summary; exit 1; }
"$RIVE" . --once
cp build/thermostat.riv ../thermostat.riv
echo "built thermostat.riv ($(wc -c < ../thermostat.riv) bytes)"
