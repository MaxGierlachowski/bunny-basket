#!/usr/bin/env bash
# Store screenshots from the real app in its demo mode, in every store language (as in Agentbox UI).
#   store-screenshots.sh ios <App.app> <out-dir>       iPhone 6.9" simulator (macOS)
#   store-screenshots.sh android <app.apk> <out-dir>   the running emulator (adb)
# Output: <out-dir>/<ios|android>/<locale>/<n>-<screen>.png, the layout of store/screenshots/.
# The screens open through the demo deep link (app/src/app/demo.tsx). 0-welcome is the first start, for checking only.
set -euo pipefail
platform=$1 bin=$2 out=$3
scheme=bunny-basket
locales=(${LOCALES:-de-DE en-US})
screens=(heute plan rezepte rezept liste)
wait_s=${WAIT_S:-8}

ios() {
  local bundle; bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$bin/Info.plist")
  local runtime; runtime=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='iOS' and x['isAvailable']];print(r[-1]['identifier'])")
  local udid=''
  for type in 'iPhone 17 Pro Max' 'iPhone 16 Pro Max'; do udid=$(xcrun simctl create shots "$type" "$runtime" 2>/dev/null) && break; done
  [ -n "$udid" ] || { echo 'no iPhone Pro Max simulator' >&2; exit 1; }
  for locale in "${locales[@]}"; do
    xcrun simctl boot "$udid" 2>/dev/null || true
    xcrun simctl bootstatus "$udid" -b >/dev/null
    xcrun simctl spawn "$udid" defaults write -g AppleLanguages -array "${locale%%-*}"
    xcrun simctl spawn "$udid" defaults write -g AppleLocale "${locale/-/_}"
    xcrun simctl shutdown "$udid"
    xcrun simctl boot "$udid"
    xcrun simctl bootstatus "$udid" -b >/dev/null
    xcrun simctl status_bar "$udid" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 \
      --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
    xcrun simctl ui "$udid" appearance light
    xcrun simctl uninstall "$udid" "$bundle" 2>/dev/null || true
    xcrun simctl install "$udid" "$bin"
    mkdir -p "$out/ios/$locale"
    xcrun simctl launch "$udid" "$bundle" >/dev/null
    sleep "$wait_s"
    xcrun simctl io "$udid" screenshot "$out/ios/$locale/0-welcome.png" >/dev/null
    local n=1
    for s in "${screens[@]}"; do
      xcrun simctl terminate "$udid" "$bundle" 2>/dev/null || true
      xcrun simctl openurl "$udid" "$scheme://demo?screen=$s"
      sleep "$wait_s"
      xcrun simctl io "$udid" screenshot "$out/ios/$locale/$n-$s.png" >/dev/null
      n=$((n + 1))
    done
    xcrun simctl shutdown "$udid"
  done
}

android() {
  local pkg; pkg=$(aapt2 dump packagename "$bin" 2>/dev/null || "$ANDROID_HOME"/build-tools/*/aapt2 dump packagename "$bin")
  adb install -r "$bin"
  adb shell pm grant "$pkg" android.permission.POST_NOTIFICATIONS || true
  adb shell wm density 480
  adb shell settings put global sysui_demo_allowed 1
  demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
  demo enter
  demo clock -e hhmm 0941
  demo battery -e level 100 -e plugged false
  demo network -e wifi show -e level 4 -e mobile show -e datatype none -e level 4
  demo notifications -e visible false
  adb shell cmd uimode night no
  for locale in "${locales[@]}"; do
    adb shell pm clear "$pkg" >/dev/null
    adb shell cmd locale set-app-locales "$pkg" --locales "$locale"
    mkdir -p "$out/android/$locale"
    adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 >/dev/null
    sleep "$wait_s"
    adb exec-out screencap -p > "$out/android/$locale/0-welcome.png"
    local n=1
    for s in "${screens[@]}"; do
      adb shell am force-stop "$pkg"
      adb shell am start -W -a android.intent.action.VIEW -d "'$scheme://demo?screen=$s'" "$pkg" >/dev/null
      sleep "$wait_s"
      adb exec-out screencap -p > "$out/android/$locale/$n-$s.png"
      n=$((n + 1))
    done
  done
}

"$platform"
