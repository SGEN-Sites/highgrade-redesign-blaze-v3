#!/usr/bin/env bash
# publish.sh - the V3 publish gate: export the committed workspace to V3's public repo (branch main) and its noindex
# GitHub Pages preview (branch gh-pages). Never pushes the workspace repo itself.
#   [KEYS_DIR=<folder outside the project holding fal.key>] [FAL_KEY_SCAN=<the fal key>] [HF_KEY=<the Higgsfield key>] \
#   [WAIVE_V12_LIST=1] [PUBLISH_NO_PUSH=1] bash tools/publish.sh "<commit message>"
#
# Environment:
#   KEYS_DIR         a folder OUTSIDE the project holding fal.key; the copies are scanned for that key (--keys)
#   FAL_KEY_SCAN     the fal key itself, for a machine without the key file (--env-key FAL_KEY_SCAN)
#                    One of KEYS_DIR and FAL_KEY_SCAN is required (both may be set): with neither the script stops.
#   HF_KEY           the Higgsfield key; scanned for when set, otherwise one line says it was not scanned
#   WAIVE_V12_LIST   =1 lets the run go on without the V1/V2 residue list (tmp/residue.json), with a loud waiver line:
#                    the operator must then have read the new words against the previous version's public copies
#   PUBLISH_NO_PUSH  =1 does everything up to and including both commits, then prints what it would push and stops
#
# Every gate runs before anything is committed, and fails closed:
#   1. the workspace is clean; the key sources and residue lists are in place
#   2. the commit message (as committed, trailer included) is written to a fresh folder under tmp/ and scanned with
#      the same key and residue lists as the public copies
#   3. build (dist/, with its storefront guard), link check (no broken link), and v3-check's static groups
#      (unit, setup, chrome, home, contact) on dist/
#   4. both public copies: the repo copy (git archive HEAD, so export-ignore paths stay out) and the preview copy
#      (tools/make-pages-preview.mjs, paths under the project prefix); each refuses a clone of another repo
#   5. secret scan and residue scans of both copies: V3's list tmp/v3/residue.json with its allow list
#      tmp/v3/residue-allow.json (both required), and the V1/V2 list tmp/residue.json (see WAIVE_V12_LIST)
#   6. the preview stays out of search engines: every page carries the robots noindex meta, robots.txt disallows all
# Then both copies are committed, as the author of the workspace's last commit with only the Co-Authored-By trailer,
# and pushed (unless PUBLISH_NO_PUSH=1). The residue lists live in tmp/ (gitignored, never exported), so this file
# names no word from them.
set -euo pipefail
cd "$(dirname "$0")/.."
# V3 (8 Dec 2026): this source publishes to its own repo and link. V1 keeps SGEN-Sites/highgrade-redesign-blaze (local
# clones publish/repo and preview/), V2 keeps SGEN-Sites/highgrade-redesign-blaze-v2 (publish/v2-repo, publish/v2-pages);
# V3's clones are separate, so publishing V3 can never write to V1 or V2.
REPO_URL="https://github.com/SGEN-Sites/highgrade-redesign-blaze-v3.git"
PREFIX="/highgrade-redesign-blaze-v3"
SRC_DIR="publish/v3-repo"
PAGES_DIR="publish/v3-pages"
V3_LIST="tmp/v3/residue.json"
V3_ALLOW="tmp/v3/residue-allow.json"
V12_LIST="tmp/residue.json"
NOINDEX='<meta name="robots" content="noindex, nofollow">'
MSG="${1:-Update}"
GIT_NAME="$(git log -1 --format=%an)"; GIT_EMAIL="$(git log -1 --format=%ae)"
TRAILER=$'\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
WAIVER=""

# ---- 1. preconditions: a clean workspace, the key sources, the residue lists ----
[ -z "$(git status --porcelain)" ] || { echo "workspace not clean: commit first"; exit 1; }

SCAN=()
if [ -n "${KEYS_DIR:-}" ]; then
  [ -f "$KEYS_DIR/fal.key" ] || { echo "KEYS_DIR is set, but it holds no fal.key"; exit 1; }
  SCAN+=(--keys "$KEYS_DIR/fal.key")
fi
[ -z "${FAL_KEY_SCAN:-}" ] || SCAN+=(--env-key FAL_KEY_SCAN)
[ "${#SCAN[@]}" -gt 0 ] || { echo "no fal key to scan for: set KEYS_DIR (a folder outside the project holding fal.key) or FAL_KEY_SCAN (the key)"; exit 1; }
if [ -n "${HF_KEY:-}" ]; then SCAN+=(--env-key HF_KEY); else echo "HF_KEY is not set: the Higgsfield key is not scanned for (no key to scan for)"; fi

for f in "$V3_LIST" "$V3_ALLOW"; do
  [ -f "$f" ] || { echo "missing $f: V3's residue list ($V3_LIST) and its allow list ($V3_ALLOW) are both required"; exit 1; }
done
if [ -f "$V12_LIST" ]; then
  V12=1
elif [ "${WAIVE_V12_LIST:-}" = "1" ]; then
  V12=0
  WAIVER="==== WAIVER (WAIVE_V12_LIST=1): the V1/V2 residue list $V12_LIST is missing and was NOT scanned. The operator must have read the new words against the previous version's public copies. ===="
  echo "$WAIVER"
else
  echo "missing $V12_LIST (the V1/V2 residue list): put it back, or set WAIVE_V12_LIST=1 once you have read the new words against the previous version's public copies"
  exit 1
fi

# every residue list over one folder; any hit or a broken setup stops the run
residue() {
  node tools/residue-scan.mjs --dir "$1" --patterns "$V3_LIST" --allow "$V3_ALLOW" || { echo "residue scan failed (V3 list): $1"; exit 1; }
  if [ "$V12" = "1" ]; then
    node tools/residue-scan.mjs --dir "$1" --patterns "$V12_LIST" || { echo "residue scan failed (V1/V2 list): $1"; exit 1; }
  fi
}

# ---- 2. the commit messages, exactly as committed, scanned in a fresh folder under tmp/ ----
mkdir -p tmp
MSG_DIR="$(mktemp -d tmp/publish-msg.XXXXXX)"
trap 'rm -rf "$MSG_DIR"' EXIT
printf '%s\n' "$MSG$TRAILER" > "$MSG_DIR/commit-message.txt"
printf '%s\n' "Preview: $MSG$TRAILER" > "$MSG_DIR/preview-commit-message.txt"
node tools/secret-scan.mjs --dir "$MSG_DIR" "${SCAN[@]}" || { echo "secret scan failed: the commit message"; exit 1; }
residue "$MSG_DIR"

# ---- 3. build, link check, V3's static checks ----
MSYS_NO_PATHCONV=1 node src/build.mjs
node tools/link-check.mjs --dir dist > tmp/link-check.log 2>&1 || { tail -30 tmp/link-check.log; echo "link check failed"; exit 1; }
grep -E "^files|broken" tmp/link-check.log | head -3 || true
node tools/v3-check.mjs --dir dist --only unit,setup,chrome,home,contact > tmp/v3-check.log 2>&1 || { grep -E -A2 "^FAIL" tmp/v3-check.log | head -40 || true; tail -3 tmp/v3-check.log; echo "v3-check failed"; exit 1; }
tail -1 tmp/v3-check.log

# ---- 4. both public copies ----
mkdir -p "$SRC_DIR" "$PAGES_DIR"
if [ ! -d "$SRC_DIR/.git" ]; then git -C "$SRC_DIR" init -q -b main; git -C "$SRC_DIR" remote add origin "$REPO_URL"; fi
if [ ! -d "$PAGES_DIR/.git" ]; then git -C "$PAGES_DIR" init -q -b gh-pages; git -C "$PAGES_DIR" remote add origin "$REPO_URL"; fi
for d in "$SRC_DIR" "$PAGES_DIR"; do # never commit or push from a clone of another repo
  [ "$(git -C "$d" remote get-url origin)" = "$REPO_URL" ] || { echo "$d is a clone of $(git -C "$d" remote get-url origin), not $REPO_URL"; exit 1; }
done
find "$SRC_DIR" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
git archive HEAD | tar -x -C "$SRC_DIR"
MSYS_NO_PATHCONV=1 node tools/make-pages-preview.mjs --prefix "$PREFIX" --out "$PAGES_DIR"

# ---- 5. secret and residue scans of both copies ----
for d in "$SRC_DIR" "$PAGES_DIR"; do
  node tools/secret-scan.mjs --dir "$d" "${SCAN[@]}" || { echo "secret scan failed: $d"; exit 1; }
  residue "$d"
done

# ---- 6. the preview is noindex: every page carries the robots meta, robots.txt disallows all ----
grep -qF "$NOINDEX" "$PAGES_DIR/index.html" || { echo "preview: index.html lacks $NOINDEX"; exit 1; }
UNMARKED="$(find "$PAGES_DIR" -name '*.html' -not -path "$PAGES_DIR/.git/*" -exec grep -LF "$NOINDEX" {} + || true)"
[ -z "$UNMARKED" ] || { echo "preview: pages without $NOINDEX:"; echo "$UNMARKED" | head -20; exit 1; }
grep -qx 'Disallow: /' "$PAGES_DIR/robots.txt" || { echo "preview: robots.txt does not say Disallow: /"; exit 1; }

# ---- 7. commit both copies, then push both (or stop here with PUBLISH_NO_PUSH=1) ----
# Only an empty change is skipped. Any other commit failure (a failing hook, an identity error) stops the run (set -e).
# The scanned message file is read on stdin (-F -): git -C would look for a relative -F path inside the copy.
git -C "$SRC_DIR" add -A
if git -C "$SRC_DIR" diff --cached --quiet; then
  echo "repo: nothing to commit"
else
  git -C "$SRC_DIR" -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit -q -F - < "$MSG_DIR/commit-message.txt"
fi
git -C "$PAGES_DIR" add -A
if git -C "$PAGES_DIR" diff --cached --quiet; then
  echo "preview: nothing to commit"
else
  git -C "$PAGES_DIR" -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit -q -F - < "$MSG_DIR/preview-commit-message.txt"
fi
# a copy whose first run had nothing to commit has no HEAD: stop before any push (and before the no-push summary)
for d in "$SRC_DIR" "$PAGES_DIR"; do
  git -C "$d" rev-parse --verify --quiet HEAD > /dev/null || { echo "$d has no commit yet (HEAD does not exist): its first run had nothing to commit, so there is nothing to push. Stopping before any push."; exit 1; }
done
last() { git -C "$1" log -1 --format='%h %s' 2>/dev/null || echo "(no commit)"; }
if [ "${PUBLISH_NO_PUSH:-}" = "1" ]; then
  echo "PUBLISH_NO_PUSH=1: both copies are committed and NOT pushed. A run without it would push:"
  echo "  $SRC_DIR   main     -> $REPO_URL   last commit: $(last "$SRC_DIR")"
  echo "  $PAGES_DIR gh-pages -> $REPO_URL   last commit: $(last "$PAGES_DIR")"
  [ -z "$WAIVER" ] || echo "$WAIVER"
  exit 0
fi
git -C "$SRC_DIR" push -q -u origin main
git -C "$PAGES_DIR" push -q -u origin gh-pages
echo "published: repo $(git -C "$SRC_DIR" rev-parse --short HEAD), preview $(git -C "$PAGES_DIR" rev-parse --short HEAD)"
[ -z "$WAIVER" ] || echo "$WAIVER"
