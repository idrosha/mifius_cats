# Mythfel / Мифиус — Android APK (Capacitor WebView)

Thin HTTPS WebView shell over the live web-hud (`WEB_APP_URL`).  
SSOT: `docs/FULL-SPEC.md` §0 · §1.1 · §6 · `docs/mvp-beta-release.md` §3 · `D-012` · `D-065` · `D-066`.

| | |
|---|---|
| **applicationId** | `com.mythfel.game` |
| **minSdk / targetSdk** | 24 / 35 |
| **Orientation** | portrait + landscape |
| **Content** | remote HTTPS HUD only (no bundled game UI) |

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

`WEB_APP_URL` must be the **live Amvera / prod HTTPS HUD** (same as Telegram Mini App). Debug APKs built against ephemeral tunnels die when the tunnel dies — always rebuild with the real URL before distributing.

```bash
cd client/android-apk
npm ci
export ANDROID_HOME=/path/to/android-sdk
export WEB_APP_URL='https://YOUR-LIVE-HUD.amvera.io/'   # HTTPS only, trailing slash ok
npm run build:apk
# → artifacts/android-apk/mythfel-mvp-debug.apk
```

Mobile-fit smoke (local HUD, no APK install required):

```bash
# with ./qa/run-web-hud.sh already on :8088
HUD_URL=http://127.0.0.1:8088/ node scripts/mobile-fit-smoke.mjs
# → artifacts/android-apk/mobile-fit/{p360,p390,p430,l844}.png + report.json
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
