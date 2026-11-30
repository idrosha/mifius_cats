# Mythfel MVP Android APK — build notes

- **APK:** `mythfel-mvp-debug.apk`
- **applicationId:** `com.mythfel.game`
- **minSdk / targetSdk:** 24 / 35
- **Shell:** Capacitor 7 WebView, HTTPS only, `fullSensor` orientation, immersive System UI
- **Baked `server.url` (this artifact):** ephemeral Cloudflare quick tunnel used for packaging smoke while Amvera `WEB_APP_URL` was not in the agent prompt. **Rebuild with the live Amvera HTTPS URL before any player install.**

```bash
cd client/android-apk
WEB_APP_URL='https://YOUR-LIVE-HUD.amvera.io/' npm run build:apk
```

- **Mobile-fit proof:** `mobile-fit/` (360×740, 390×844, 430×932, 844×390) — portrait overflowX=0, touch ≥40px after PHONE PORTRAIT bump (`styles.css?v=phoneportrait7`).
