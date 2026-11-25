#!/usr/bin/env bash
set -euo pipefail
# Render script for Linux / macOS (requires RicksClips-Engine 3.0.1 plugin installed)
# Usage: ./render_now.sh /path/to/ricksclips-engine-3.0.1 [1080p|2k]
PLUGIN="${1:-$HOME/RicksClips/plugin}"
QUALITY="${2:-2k}"
SHORT_DIR="$(cd "$(dirname "$0")" && pwd)"

if [ ! -f "$PLUGIN/scripts/render.mjs" ]; then
  echo "ERROR: Could not find $PLUGIN/scripts/render.mjs"
  echo "Pass the path to your extracted ricksclips-engine-3.0.1 folder:"
  echo "  ./render_now.sh /path/to/ricksclips-engine-3.0.1 2k"
  exit 1
fi

# Ensure quality setting matches your machine (2k or 1080p)
node "$PLUGIN/scripts/project.mjs" quality "$SHORT_DIR" "$QUALITY"
# Render QA stills first at key beats (0.8s, 10.2s, 14.0s, 27.0s, 34.8s, 45.0s, 61.0s)
node "$PLUGIN/scripts/render.mjs" stills "$SHORT_DIR" --at 0.8,10.2,14.0,27.0,34.8,45.0,61.0
# Render final.mp4
node "$PLUGIN/scripts/render.mjs" video "$SHORT_DIR"
echo "Done! Output saved at: $SHORT_DIR/final.mp4"
