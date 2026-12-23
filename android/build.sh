#!/usr/bin/env bash
# 안드로이드 설치 파일(APK)을 만든다. Gradle 없이 SDK 기본 도구만 쓴다.
#   KEYSTORE=서명키 경로  KEYSTORE_PASS_FILE=암호 파일  android/build.sh [출력.apk]
# 우분투 준비물: apt install openjdk-21-jdk-headless aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# 업데이트가 덮어 설치되려면 항상 같은 서명키를 써야 한다. 서명키는 저장소에 올리지 않는다.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEYSTORE:?서명키 경로가 필요합니다}" "${KEYSTORE_PASS_FILE:?암호 파일이 필요합니다}"
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
OUT=$(realpath -m "${1:-dist/hodu-screws.apk}")
WORK=dist/android
rm -rf "$WORK"; mkdir -p "$WORK/classes" "$(dirname "$OUT")"

node tools/build-web.js
aapt2 compile --dir android/app/res -o "$WORK/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest android/app/AndroidManifest.xml -A dist/web -o "$WORK/raw.apk" "$WORK/res.zip"
javac -nowarn -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -encoding UTF-8 -d "$WORK/classes" $(find android/app/src -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$WORK/classes.dex" "$WORK/classes"
(cd "$WORK" && zip -q raw.apk classes.dex)
zipalign -f 4 "$WORK/raw.apk" "$WORK/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYSTORE_PASS_FILE" --out "$OUT" "$WORK/aligned.apk"
echo "$OUT"
