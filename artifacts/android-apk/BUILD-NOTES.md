# Mythfel MVP Android APK — local stub

- **File:** `mythfel-mvp-debug.apk` · versionName **0.1.11-pve-d090** · versionCode **12**
- **applicationId:** `com.mythfel.game` · minSdk 24 · targetSdk 35 · **arm64-v8a only**
- **HUD:** Capacitor local `www` (PvE D-090: no node pick · wave strip · edge clears)
- **API:** Go `apkhost` on `127.0.0.1:18765` · `extractNativeLibs` + CapacitorHttp + cleartext
- **Boot:** waits for apkhost; falls back to packaged `apk-stub/*.json` if API still down
- **PvE:** real battle sim · **PvP:** bots only
- **Branch:** `main` @ merge `cursor/pve-nodes-waves-balance-a3be` (`D-090`)

```bash
adb uninstall com.mythfel.game
adb install artifacts/android-apk/mythfel-mvp-debug.apk
```
