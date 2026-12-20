#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${TOOLS:?Android SDK Build Tools 35.0.0 directory}"
: "${ANDROID_JAR:?Android platform 35 android.jar}"
: "${STORE:?Path to a private signing key}"
: "${STOREPASS:?Supply the keystore password via environment}"
export STOREPASS
mkdir -p build
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes" "$tmp/dex"
java com.sun.tools.javac.Main -source 8 -target 8 -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$tmp/classes" java/Game.java
"$TOOLS/d8" --release --lib "$ANDROID_JAR" --min-api 28 --output "$tmp/dex" "$tmp"/classes/org/finalfade/samuraijack/*.class
"$TOOLS/aapt2" compile --dir res -o "$tmp/res.zip"
"$TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest AndroidManifest.xml "$tmp/res.zip" -A assets -o "$tmp/app.apk"
zip -qj "$tmp/app.apk" "$tmp/dex/classes.dex"
"$TOOLS/zipalign" -f -P 16 4 "$tmp/app.apk" "$tmp/aligned.apk"
out="build/Samurai-Jack-HD-v0.2.1.apk"
"$TOOLS/apksigner" sign --ks "$STORE" --ks-pass env:STOREPASS --out "$out" "$tmp/aligned.apk"
"$TOOLS/apksigner" verify --verbose --print-certs "$out"
"$TOOLS/zipalign" -c -P 16 4 "$out"
"$TOOLS/aapt" dump badging "$out" | head -n 15
sha256sum "$out"
