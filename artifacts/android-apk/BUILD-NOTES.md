# Mythfel MVP Android APK — local stub

- **File:** `mythfel-mvp-debug.apk` · versionName **0.1.4-local-www** · versionCode **5**
- **applicationId:** `com.mythfel.game` · minSdk 24 · targetSdk 35 · **arm64-v8a only**
- **HUD:** Capacitor local `www` (no `server.url`) — fixes «Не удалось открыть веб-страницу»
- **API:** in-APK Go `apkhost` on `127.0.0.1:18765` (battle / liveops / dev stubs)
- **PvE:** real battle sim · **PvP:** bots only
- **UI:** phone density (`D-068`) · no white ActionBar «Мифиус»
- **Download:** https://raw.githubusercontent.com/idrosha/mifius_cats/cursor/mvp-android-apk-a3be/artifacts/android-apk/mythfel-mvp-debug.apk

```bash
adb install -r artifacts/android-apk/mythfel-mvp-debug.apk
```
