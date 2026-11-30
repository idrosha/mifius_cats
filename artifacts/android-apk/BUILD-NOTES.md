# Mythfel MVP Android APK — local stub

- **File:** `mythfel-mvp-debug.apk` · versionName **0.1.3-mobile** · versionCode **4**
- **applicationId:** `com.mythfel.game` · minSdk 24 · targetSdk 35 · **arm64-v8a only**
- **Mode:** in-APK Go `apkhost` on `127.0.0.1:18765` (no Amvera / tunnel)
- **PvE:** real battle sim (`CreatePvE` / `SubmitAction`)
- **PvP:** bots only (`apk_local=1`, human MM stub disabled)
- **UI:** phone density (`D-068` / `docs/skills/web-hud-mobile.md`); no white ActionBar «Мифиус» strip
- **Download:** https://raw.githubusercontent.com/idrosha/mifius_cats/cursor/mvp-android-apk-a3be/artifacts/android-apk/mythfel-mvp-debug.apk

```bash
adb install -r artifacts/android-apk/mythfel-mvp-debug.apk
```
