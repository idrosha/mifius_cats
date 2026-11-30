# Mythfel MVP Android APK — build notes

- **APK:** `mythfel-mvp-debug.apk`
- **applicationId:** `com.mythfel.game` · minSdk 24 · targetSdk 35
- **Boot:** local `www/` shell (never silent black) → navigates to `WEB_APP_URL`
- **Current baked URL:** Cloudflare quick tunnel (ephemeral). If the phone shows the error page or still cannot load the game, rebuild with the **Amvera** HTTPS HUD URL.

```bash
cd client/android-apk
WEB_APP_URL='https://YOUR-LIVE-HUD.amvera.io/' npm run build:apk
adb install -r ../../artifacts/android-apk/mythfel-mvp-debug.apk
```

Download (branch): https://raw.githubusercontent.com/idrosha/mifius_cats/cursor/mvp-android-apk-a3be/artifacts/android-apk/mythfel-mvp-debug.apk
