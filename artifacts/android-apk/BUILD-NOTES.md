# Mythfel MVP Android APK — local stub

- **File:** `mythfel-mvp-debug.apk` · versionName **0.1.9-breed-d086** · versionCode **10**
- **applicationId:** `com.mythfel.game` · minSdk 24 · targetSdk 35 · **arm64-v8a only**
- **HUD:** Capacitor local `www` (Origin shells · D-086 breeding Soon layout · D-085 bright cats / ch2 cel)
- **API:** Go `apkhost` on `127.0.0.1:18765` · `extractNativeLibs` + CapacitorHttp + cleartext
- **Boot:** waits for apkhost; falls back to packaged `apk-stub/*.json` if API still down
- **PvE:** real battle sim · **PvP:** bots only
- **Download:** https://raw.githubusercontent.com/idrosha/mifius_cats/cursor/origin-shells-strip-stitch-a3be/artifacts/android-apk/mythfel-mvp-debug.apk

```bash
adb uninstall com.mythfel.game
adb install artifacts/android-apk/mythfel-mvp-debug.apk
```
