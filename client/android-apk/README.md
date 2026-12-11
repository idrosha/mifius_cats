# Mythfel / Мифиус — Android APK (Capacitor WebView)

Default build = **local stub APK**: Capacitor serves the HUD from packaged `www`; Go `apkhost` on `127.0.0.1:18765` is **API-only** (battle / liveops / stubs).  
PvE = real battle/devapi. **PvP = bots only** (`MYTHFEL_SHELL.mode=local_stub`, human MM disabled).

SSOT: `docs/FULL-SPEC.md` §0 · §1.1 · §6 · `docs/mvp-beta-release.md` §3 · `D-012` · `D-065` · `D-066`.

| | |
|---|---|
| **applicationId** | `com.mythfel.game` |
| **minSdk / targetSdk** | 24 / 35 |
| **Orientation** | portrait + landscape |
| **Default content** | local stub host (no Amvera required) |

## Install (device / emulator)

```bash
adb install -r ../../artifacts/android-apk/mythfel-mvp-debug.apk
```

Or download from the PR branch:

https://raw.githubusercontent.com/idrosha/mifius_cats/cursor/origin-shells-strip-stitch-a3be/artifacts/android-apk/mythfel-mvp-debug.apk

Copy to the phone and open it (allow unknown sources).

### «Не удалось открыть веб-страницу»
Fixed in **0.1.4+**: HUD loads from Capacitor assets (no remote/`127.0.0.1` page). Reinstall `0.1.4-local-www` or newer.  
Optional remote HUD: `LOCAL_STUB=0 WEB_APP_URL=https://… npm run build:apk`.

## Rebuild

Needs Node 20+, JDK 17+, Android SDK (`ANDROID_HOME`) with `platforms;android-35` + `build-tools;35.0.0`.

### Local stub (default — works offline on phone)

```bash
cd client/android-apk
npm ci
export ANDROID_HOME=/path/to/android-sdk
npm run build:apk
# → artifacts/android-apk/mythfel-mvp-debug.apk  (versionName 0.1.9-breed-d086)
```

Needs Go 1.22+ on the build machine (`prepare-local-stub` cross-compiles `battle/cmd/apkhost` for arm64 / arm / x86_64).

### Remote Amvera HUD (optional)

```bash
LOCAL_STUB=0 WEB_APP_URL='https://YOUR-LIVE-HUD.amvera.io/' npm run build:apk
```

Mobile-fit smoke (desktop Chrome, no APK):

```bash
# with ./qa/run-web-hud.sh already on :8088
HUD_URL=http://127.0.0.1:8088/ node scripts/mobile-fit-smoke.mjs
```

First-time Android platform (already committed after `cap add`):

```bash
WEB_APP_URL='https://YOUR-LIVE-HUD.example/' npx cap add android
# then apply immersive / SDK patches from scripts if regenerating from scratch
```

## Mobile fit

- Shell: immersive System UI, `viewport-fit=cover`, Capacitor StatusBar overlay.
- HUD: existing phone viewport meta + `PHONE PORTRAIT` CSS (`D-065`). Do **not** redesign web-hud for APK unless WebView shows desktop-zoom; then fix viewport/config first, CSS only in the PHONE PORTRAIT block.

## iPhone solo package (no IPA on Linux)

IPA / TestFlight needs macOS + Xcode. Solo smoke without App Store:

```bash
cd client/android-apk
npm run build:ios-web
# → artifacts/ios-web/mythfel-mvp-ios-web.zip
# → artifacts/mobile-solo/mythfel-iphone-solo-web.zip
```

Also kept next to the APK solo pair:

```text
artifacts/mobile-solo/mythfel-android-solo.apk
artifacts/mobile-solo/mythfel-iphone-solo-web.zip
```

Unzip → serve folder over HTTPS/LAN → Safari → Add to Home Screen (`?apk_local=1` optional).  
Config uses `local_stub` + empty `apiOrigin` (apk-stub fixtures; no loopback host on device).

## Not in this package

Unity · signed iOS IPA · Play Billing / store API · farm / nursery / clan · client SoT battle.
