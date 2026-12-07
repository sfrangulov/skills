#!/usr/bin/env bash
# One-time setup of the shared Remotion runtime that every post-charts project links to.
#
#   bash scripts/setup.sh
#
# If a runtime with the same pinned lockfile already exists (an earlier skill or another
# machine path), it is cloned: on APFS that takes no time and no space. Otherwise the first
# run downloads about 340 MB of pinned npm packages and Remotion's Chrome Headless Shell
# (about 460 MB): tell the user before running it. Later runs check and exit.
# Exit 0 ready, 2 an error.
set -euo pipefail
source "$(dirname "$0")/env.sh"

command -v node >/dev/null || die "node is not on PATH" "Remotion needs Node 20.19+, 22.13+ or 24+"
command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null || die "ffmpeg or ffprobe is not on PATH" "contact sheets and file checks need them"

if runtime_ready; then
  say "● runtime ready: $RUNTIME"
  exit 0
fi

# The same lockfile installed elsewhere (for example ~/.cache/post-animation): clone it.
for other in "$HOME"/.cache/*/"remotion-$REMOTION_VERSION-$LOCK_SHA"; do
  [ -d "$other" ] && [ "$other" != "$RUNTIME" ] && [ "$(cat "$other/.ready" 2>/dev/null)" = "$LOCK_SHA" ] || continue
  mkdir -p "$(dirname "$RUNTIME")"
  say "◐ cloning the runtime from $other"
  cp -cR "$other" "$RUNTIME" 2>/dev/null || cp -R "$other" "$RUNTIME"
  runtime_ready && { say "● runtime ready: $RUNTIME"; exit 0; }
done

mkdir -p "$RUNTIME"
cp "$TEMPLATE/package.json" "$TEMPLATE/package-lock.json" "$RUNTIME/"
cd "$RUNTIME"
say "◐ npm ci: Remotion $REMOTION_VERSION, exact versions from package-lock.json"
npm ci --loglevel=error --no-audit --no-fund >/dev/null || die "npm ci failed in $RUNTIME" "read the npm error above; do not switch to npm install or create-video: the versions are pinned on purpose"
say "◐ Chrome Headless Shell for rendering"
npx --no-install remotion browser ensure >/dev/null || die "could not get Chrome Headless Shell" "check the network, then run this script again"
printf '%s' "$LOCK_SHA" > .ready
say "● runtime ready: $RUNTIME ($(du -sh node_modules | cut -f1))"
