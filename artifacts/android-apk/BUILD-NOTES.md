# Mythfel MVP Android APK — local stub

- **File:** `mythfel-mvp-debug.apk` · versionName **0.1.5-hostfix** · versionCode **6**
- **applicationId:** `com.mythfel.game` · minSdk 24 · targetSdk 35 · **arm64-v8a only**
- **HUD:** Capacitor local `www` (no `server.url`)
- **API:** Go `apkhost` on `127.0.0.1:18765` · `extractNativeLibs` + CapacitorHttp + cleartext
- **Boot:** waits for apkhost; falls back to packaged `apk-stub/*.json` if API still down
- **PvE:** real battle sim · **PvP:** bots only
- **Download:** https://raw.githubusercontent.com/idrosha/mifius_cats/cursor/mvp-android-apk-a3be/artifacts/android-apk/mythfel-mvp-debug.apk

```bash
adb uninstall com.mythfel.game
adb install artifacts/android-apk/mythfel-mvp-debug.apk
```
