#!/bin/sh
# ⲭⲏⲙⲓ Coptic Khmi — Mac installer / مثبّت تطبيق ⲭⲏⲙⲓ على الماك
# Downloads the latest version and opens it. Files fetched with curl carry no
# Gatekeeper quarantine, so the app opens directly with no "Not Opened" dialog.
set -e

ARCH=$(uname -m)
if [ "$ARCH" = "arm64" ]; then S=arm64; else S=x64; fi

echo "ⲭⲏⲙⲓ — جاري تحميل أحدث نسخة للماك ($S) ... / Downloading the latest Mac version..."

FEED=$(curl -fsSL "https://raw.githubusercontent.com/abr429701-oss/coptic-khmi-updates/main/latest-macos.json")
URL=$(printf '%s\n' "$FEED" | grep "\"$S\"" | grep -o 'https://[^"]*' | head -1)
SHA=$(printf '%s\n' "$FEED" | grep "\"$S\"" | grep -o '[0-9a-f]\{64\}' | head -1)
[ -n "$URL" ] || { echo "تعذر معرفة رابط التحميل / could not resolve the download URL"; exit 1; }

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

curl -fSL "$URL" -o "$TMP/khmi.zip"
if [ -n "$SHA" ]; then
  GOT=$(shasum -a 256 "$TMP/khmi.zip" | awk '{print $1}')
  [ "$GOT" = "$SHA" ] || { echo "الملف نزل ناقص، جرب تاني / download checksum mismatch, please retry"; exit 1; }
fi

DEST=/Applications
if [ ! -w /Applications ]; then DEST="$HOME/Applications"; mkdir -p "$DEST"; fi

ditto -x -k "$TMP/khmi.zip" "$TMP/x"
rm -rf "$DEST/Coptic Khmi.app"
mv "$TMP/x/Coptic Khmi.app" "$DEST/"
xattr -dr com.apple.quarantine "$DEST/Coptic Khmi.app" 2>/dev/null || true

echo "تم التثبيت في $DEST / installed. جاري الفتح / opening..."
open "$DEST/Coptic Khmi.app"
echo "خلاص! التطبيق اتفتح. المرات الجاية افتحه من Launchpad عادي. / Done — launch it from Launchpad next time."
