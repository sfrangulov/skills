#!/usr/bin/env bash
# Create a post-charts project from the template, or relink an existing one.
#
#   bash scripts/new.sh DIR
#
# DIR missing or holding only the post's own files: copies template/ into it without
# overwriting anything. DIR already a project (has src/timeline.json): only relinks it.
# Either way DIR/node_modules becomes a symlink to the shared runtime from setup.sh, so nothing
# is downloaded and the project weighs a few KB. Never run npm install or npm ci inside DIR.
# Exit 0 ready, 2 an error.
set -euo pipefail
source "$(dirname "$0")/env.sh"

[ $# -eq 1 ] || die "usage: bash scripts/new.sh DIR"
dir=$1

runtime_ready || die "the shared Remotion runtime is not set up" "bash $SKILL_DIR/scripts/setup.sh (clones an existing install, or downloads about 800 MB once: tell the user first)"

if [ -f "$dir/src/timeline.json" ]; then
  say "◐ $dir is already a project: relinking it"
elif [ -e "$dir/package.json" ] || [ -e "$dir/src" ]; then
  die "$dir already holds another project (package.json or src/)" "pick a new folder"
else
  mkdir -p "$dir"
  cp -Rn "$TEMPLATE/." "$dir/"
  rm -rf "$dir/package-lock.json" "$dir/node_modules" "$dir/out"
  # The sample's facts would let its numbers pass in your story: start the table empty.
  sed -n '1,/^|---/p' "$TEMPLATE/facts.md" > "$dir/facts.md"
fi

cd "$dir"
if [ -e node_modules ] && [ ! -L node_modules ]; then
  die "$dir/node_modules is a real folder" "remove it (it is only installed packages), then run new.sh again"
fi
ln -sfn "$RUNTIME/node_modules" node_modules
npx --no-install tsc --noEmit || die "the project does not type-check (errors above)"

say "● ready: $(pwd)"
say "→ the sample is the post about my: replace src/scenes.tsx and src/timeline.json with your story (src/data/ belongs to the sample: delete it or put your own material there); facts.md starts empty (the sample's own numbers will fail the check until you do)"
