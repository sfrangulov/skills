# Sourced by setup.sh, new.sh, setup-blood.sh and shot.mjs: where the shared runtimes live.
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

# Bloodshot, the second engine (3D shots): a source checkout of one pinned release with its compiler,
# denoiser and build cache, 1 to 2 GB, all inside BLOOD_HOME. Only setup-blood.sh fills it.
BLOOD_VERSION=0.1.2
BLOOD_COMMIT=51d990d40acee1a1f05b
BLOOD_HOME="${POST_CHARTS_HOME:-$HOME/.cache/post-charts}/bloodshot-$BLOOD_VERSION"
export BLOODSHOT_OIDN_PREFIX="$BLOOD_HOME/oidn" BLOOD_CACHE_DIR="$BLOOD_HOME/cache"
export BLOODSHOT_OIDN_LIB="$BLOOD_HOME/oidn/oidn/lib/libOpenImageDenoise.dylib"

blood_ready() {
  [ -x "$BLOOD_HOME/engine/scripts/bloodshot" ] && [ -e "$BLOODSHOT_OIDN_LIB" ] &&
    [ "$(cat "$BLOOD_HOME/.ready" 2>/dev/null)" = "$BLOOD_COMMIT" ]
}

say() { printf '%s\n' "$*"; }
die() {
  say "post-charts: $1" >&2
  [ -n "${2:-}" ] && say "→ $2" >&2
  exit 2
}
