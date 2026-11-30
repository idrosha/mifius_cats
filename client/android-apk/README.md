# Mythfel / Мифиус — Android APK (Capacitor WebView)

Default build = **local stub APK**: in-process Go `apkhost` on `127.0.0.1:18765` serves the HUD + battle sim + fixtures.  
PvE = real battle/devapi. **PvP = bots only** (`apk_local=1`, human MM disabled).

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

https://raw.githubusercontent.com/idrosha/mifius_cats/cursor/mvp-android-apk-a3be/artifacts/android-apk/mythfel-mvp-debug.apk

Copy to the phone and open it (allow unknown sources).

### Black screen / «Не удалось открыть сервер»
APK first boots a **local** shell (not silent black), then opens `WEB_APP_URL`. If you still see a black game or the error page, the phone cannot reach the baked HTTPS HUD (dead tunnel / blocked host). Rebuild with the live **Amvera** URL and reinstall.

## Rebuild

Needs Node 20+, JDK 17+, Android SDK (`ANDROID_HOME`) with `platforms;android-35` + `build-tools;35.0.0`.

### Local stub (default — works offline on phone)

```bash
cd client/android-apk
npm ci
export ANDROID_HOME=/path/to/android-sdk
npm run build:apk
# → artifacts/android-apk/mythfel-mvp-debug.apk  (versionName 0.1.2-local-stub)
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

## Not in this package

Unity · iOS · Play Billing / store API · farm / nursery / clan · client SoT battle.
