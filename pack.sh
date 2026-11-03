#!/bin/sh
# Packs one extension for the Catalog: dist/<id>-<version>.tar.zst holding its
# extension.json, the files its elements name, its README, and the license
# of anything embedded (any LICENSE* or OFL*.txt under it, kept in licenses/).
# Prints the file, its size and its sha256, which the registry's
# publish-extension workflow takes. Needs node and zstd.
#
#   ./pack.sh hc-thermostat
set -e
dir="${1:?which extension? e.g. ./pack.sh hc-thermostat}"
cd "$(dirname "$0")"
[ -f "$dir/extension.json" ] || { echo "$dir has no extension.json" >&2; exit 1; }

read_json() { node -e "const m=require('./$dir/extension.json');console.log($1)"; }
id=$(read_json 'm.id')
version=$(read_json 'm.version')
[ "$id" = "$dir" ] || { echo "extension.json says $id, but its directory is $dir" >&2; exit 1; }

stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp "$dir/extension.json" "$stage/"
for f in $(read_json 'm.elements.map(e=>e.file).join("\n")'); do
	[ -f "$dir/$f" ] || { echo "$dir/$f is named in extension.json but missing (build it first)" >&2; exit 1; }
	mkdir -p "$stage/$(dirname "$f")"
	cp "$dir/$f" "$stage/$f"
done
[ -f "$dir/README.md" ] && cp "$dir/README.md" "$stage/"
find "$dir" \( -name 'LICENSE*' -o -name 'OFL*.txt' \) -type f | while read -r l; do
	mkdir -p "$stage/licenses"
	cp "$l" "$stage/licenses/"
done

mkdir -p dist
out="dist/$id-$version.tar.zst"
# Sorted, with fixed owners and times, so the same files pack to the same bytes.
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime=@0 -C "$stage" -cf - . | zstd -q -19 -f -o "$out"
echo "$out"
echo "size   $(wc -c < "$out")"
echo "sha256 $(sha256sum "$out" | cut -d' ' -f1)"
