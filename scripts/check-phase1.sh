#!/bin/sh
set -eu

root=$(git rev-parse --show-toplevel)
cd "$root"
baseline=${1:-final}
revision=$(git rev-parse --verify "refs/tags/$baseline^{commit}")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/baseline" "$work/session"
git archive -o "$work/baseline.tar" "$revision"
tar -xf "$work/baseline.tar" -C "$work/baseline"
(cd "$work/baseline" && npm ci --no-audit --no-fund && npm run build)
npm run build

old="$work/baseline/dist/src/main.js"
if [ ! -f "$old" ]; then old="$work/baseline/dist/cli/main.js"; fi
new="$root/dist/src/main.js"
cd "$work/session"
cp "$root/doc/transcript/other.svg" .
printf 'help\n' > "$work/help.txt"
for input in "$work/help.txt" "$root/doc/transcript/cli-1.txt"; do
  node "$old" < "$input" > "$work/before.out" 2> "$work/before.err"
  if [ -f demo.svg ]; then mv demo.svg "$work/before.svg"; fi
  node "$new" --builtin-only < "$input" > "$work/after.out" 2> "$work/after.err"
  diff -u "$work/before.out" "$work/after.out"
  diff -u "$work/before.err" "$work/after.err"
  if [ "$input" = "$root/doc/transcript/cli-1.txt" ]; then cmp "$work/before.svg" demo.svg; fi
done
printf 'PASS: %s (%s), help and basic session output, saved SVG\n' "$baseline" "$revision"
