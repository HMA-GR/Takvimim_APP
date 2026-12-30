#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
: "${sdk:?Set ANDROID_SDK_ROOT to the Android SDK directory.}"
: "${TAKVIM_ANDROID_KEYSTORE:?Set TAKVIM_ANDROID_KEYSTORE to the release keystore path.}"
: "${TAKVIM_ANDROID_KS_PASSWORD_FILE:?Set TAKVIM_ANDROID_KS_PASSWORD_FILE to the password file path.}"
alias_name="${TAKVIM_ANDROID_KEY_ALIAS:-takvimim}"
export PATH="${JAVA_HOME:+$JAVA_HOME/bin:}$PATH"

build_tools="${ANDROID_BUILD_TOOLS:-$sdk/build-tools/36.0.0}"
platform="$sdk/platforms/android-36/android.jar"
test -f "$platform"
for executable in aapt2 d8 zipalign apksigner; do test -x "$build_tools/$executable"; done

work="$root/build/android"
version="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' "$root/android/AndroidManifest.xml")"
: "${version:?Set android:versionName in AndroidManifest.xml.}"
output="$root/dist/Takvimim-$version-android.apk"
mkdir -p "$work"/{assets/web,java,classes,dex} "$root/dist"
cp "$root/tasarim/"{index.html,app.js,calendar-data.js,platform.js,turkiye-tatilleri.js,voice-command.js} "$work/assets/web/"
cp -R "$root/tasarim/fonts" "$work/assets/web/"
"$build_tools/aapt2" compile --dir "$root/android/res" -o "$work/compiled.zip"
"$build_tools/aapt2" link -I "$platform" --manifest "$root/android/AndroidManifest.xml" \
  --java "$work/java" -A "$work/assets" -o "$work/resources.apk" "$work/compiled.zip"
mapfile -d '' -t sources < <(find "$root/android/src" "$work/java" -name '*.java' -print0)
javac --release 8 -encoding UTF-8 -classpath "$platform" -d "$work/classes" "${sources[@]}"
jar --create --file "$work/classes.jar" -C "$work/classes" .
"$build_tools/d8" --release --lib "$platform" --min-api 26 --output "$work/dex" "$work/classes.jar"
cp "$work/resources.apk" "$work/unsigned.apk"
(cd "$work/dex" && zip -q -X "$work/unsigned.apk" classes.dex)
"$build_tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"
"$build_tools/apksigner" sign --ks "$TAKVIM_ANDROID_KEYSTORE" --ks-key-alias "$alias_name" \
  --ks-pass "file:$TAKVIM_ANDROID_KS_PASSWORD_FILE" --v4-signing-enabled false --out "$output" "$work/aligned.apk"
"$build_tools/zipalign" -c 4 "$output"
"$build_tools/apksigner" verify --verbose --print-certs "$output"
