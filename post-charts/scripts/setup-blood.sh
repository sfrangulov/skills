#!/usr/bin/env bash
# One-time setup of Bloodshot, the engine for 3D shots (references/bloodshot.md).
#
#   bash scripts/setup-blood.sh
#
# Needs a Mac with Apple silicon and the Xcode command line tools. Clones the pinned release,
# checks its commit, lets its own setup fetch the pinned compiler and denoiser (both verified by
# checksum there) and builds the starter film once, so that later builds take 10 to 15 s. 1 to
# 2 GB on disk, all of it in BLOOD_HOME (env.sh): tell the user before the first run. Nothing is
# installed outside that folder. Later runs check and exit.
# Exit 0 ready, 2 an error.
set -euo pipefail
source "$(dirname "$0")/env.sh"

[ "$(uname -sm)" = "Darwin arm64" ] || die "3D shots need a Mac with Apple silicon" "make the scene as a chart in Remotion instead"
xcode-select -p >/dev/null 2>&1 || die "the Xcode command line tools are missing" "xcode-select --install"
command -v ffprobe >/dev/null || die "ffprobe is not on PATH" "brew install ffmpeg"

if blood_ready; then
  say "● Bloodshot $BLOOD_VERSION ready: $BLOOD_HOME"
  exit 0
fi

engine="$BLOOD_HOME/engine"
mkdir -p "$BLOOD_HOME/oidn" "$BLOOD_CACHE_DIR"
chmod 700 "$BLOOD_CACHE_DIR"
if [ ! -d "$engine/.git" ]; then
  say "◐ cloning Bloodshot $BLOOD_VERSION"
  git -c advice.detachedHead=false clone --quiet --depth 1 --branch "v$BLOOD_VERSION" https://github.com/anomalyco/bloodshot.git "$engine"
fi
[[ "$(git -C "$engine" rev-parse HEAD)" == "$BLOOD_COMMIT"* ]] ||
  die "the checkout in $engine is not the pinned commit $BLOOD_COMMIT" "the tag may have moved: look at it before changing BLOOD_COMMIT in env.sh"
say "◐ its pinned compiler and denoiser"
(cd "$engine" && ./scripts/bloodshot setup) >"$BLOOD_HOME/setup.log" 2>&1 || die "Bloodshot's setup failed" "read $BLOOD_HOME/setup.log"
say "◐ first build (about a minute; later ones take 10 to 15 s)"
mkdir -p "$engine/src/examples/posts"
cp "$SKILL_DIR/blood/starter.blood" "$engine/src/examples/posts/starter.blood"
(cd "$engine" && ./scripts/bloodshot build starter) >>"$BLOOD_HOME/setup.log" 2>&1 || die "the starter film did not build" "read $BLOOD_HOME/setup.log"
printf '%s' "$BLOOD_COMMIT" >"$BLOOD_HOME/.ready"
say "● Bloodshot $BLOOD_VERSION ready: $BLOOD_HOME ($(du -sh "$BLOOD_HOME" | cut -f1 | tr -d ' '))"
