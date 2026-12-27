#!/bin/sh
# Installs the last version of Songbird on macOS or Linux, in ~/.local/bin.
set -eu

case "$(uname -s)" in
  Darwin) system=darwin ;;
  Linux) system=linux ;;
  *) echo "Songbird has no version for $(uname -s)." >&2; exit 1 ;;
esac
case "$(uname -m)" in
  arm64 | aarch64) machine=arm64 ;;
  x86_64 | amd64) machine=x64 ;;
  *) echo "Songbird has no version for $(uname -m)." >&2; exit 1 ;;
esac

file="songbird-$system-$machine.tar.gz"
from="https://github.com/luiz0451/songbird/releases/latest/download"
folder="${SONGBIRD_BIN:-$HOME/.local/bin}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "Downloading $file"
curl -fsSL "$from/$file" -o "$work/$file"
curl -fsSL "$from/checksums.txt" -o "$work/checksums.txt"
cd "$work"
grep " $file\$" checksums.txt > checksum.txt
if command -v sha256sum > /dev/null; then
  sha256sum -c checksum.txt > /dev/null
else
  shasum -a 256 -c checksum.txt > /dev/null
fi
tar -xzf "$file" songbird
mkdir -p "$folder"
mv songbird "$folder/songbird"

echo "Songbird $("$folder/songbird" --version) is in $folder"
case ":$PATH:" in
  *":$folder:"*) ;;
  *) echo "Add $folder to your PATH to run it as songbird." ;;
esac
