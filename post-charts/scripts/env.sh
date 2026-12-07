# Sourced by setup.sh and new.sh: where the shared Remotion runtime lives.
#
# One install serves every post: the pinned packages (about 340 MB) and Remotion's Chrome
# Headless Shell (about 460 MB) sit in RUNTIME/node_modules, and each project's node_modules is a
# symlink to it. Override the parent folder with POST_CHARTS_HOME.

SKILL_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
TEMPLATE="$SKILL_DIR/template"
REMOTION_VERSION=$(sed -n 's/.*"remotion": "\([0-9.]*\)".*/\1/p' "$TEMPLATE/package.json")
LOCK_SHA=$(shasum -a 256 "$TEMPLATE/package-lock.json" | cut -c1-16)
RUNTIME="${POST_CHARTS_HOME:-$HOME/.cache/post-charts}/remotion-$REMOTION_VERSION-$LOCK_SHA"

runtime_ready() {
  [ -x "$RUNTIME/node_modules/.bin/remotion" ] &&
    [ -d "$RUNTIME/node_modules/.remotion/chrome-headless-shell" ] &&
    [ "$(cat "$RUNTIME/.ready" 2>/dev/null)" = "$LOCK_SHA" ]
}

say() { printf '%s\n' "$*"; }
die() {
  say "post-charts: $1" >&2
  [ -n "${2:-}" ] && say "→ $2" >&2
  exit 2
}
