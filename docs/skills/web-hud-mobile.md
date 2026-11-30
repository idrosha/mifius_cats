# Skill: web-hud-mobile (телефон / APK)

Мобильная плотность soft-launch HUD + Capacitor APK.  
Роль: `web-hud` (+ android packaging). SSOT механики — `docs/FULL-SPEC.md`; IA меню — `D-025` / `D-033` / `D-067`.

## Эталон плотности (только UX, не бренд)

Ориентир: **Axie Infinity mobile** — полноэкранный game HUD под ширину телефона, крупные touch-targets, рука/кнопки внизу в бою, без «уменьшенного десктопа», без pinch-zoom как основного чтения UI.

**Запрещено копировать:** имена Axie, арты, крипту/NFT, классы, копирайт.  
**Бренд:** Мифиус / Mythfel.

## Куда писать CSS

| Режим | Куда |
|---|---|
| Телефон ≤767px | Только блок **PHONE PORTRAIT** / phone media в конце `client/web-hud/public/styles.css` (`D-065`) |
| APK local stub | ещё `body.apk-local` (класс ставит `app.js` при `?apk_local=1`) |
| Десктоп / широкий альбом | не трогать «заодно» |

Не менять массив `NAV` / `#appNav` / `#appSubTabs` IA (`D-025`). Можно: скрыть brand-ряд, компактные табы, scale type/padding, stack сеток.

## DoD «мобилка?»

Проверять в Chrome device mode **и** в APK WebView:

- 360×740 · 390×844 · 430×932 (portrait)
- ~844×390 (landscape) — без обрезанных primary CTA
- нет белой системной/ActionBar полосы с «Мифиус»
- палец закрывает ≤ разумной доли кнопки; primary CTA видна без охоты скроллом
- бой / коллекция / магазин / pass / nav — не desktop page в WebView

Smoke: `client/android-apk/scripts/mobile-fit-smoke.mjs` + скрины в `artifacts/android-apk/mobile-fit/`.

## Порядок работы агента

1. Шлюз 0–7 (`antifailure-dev`) + этот скилл + `docs/skills/web-hud.md`.
2. Сначала viewport / APK theme / `body.apk-local` — без редизайна всех экранов.
3. Потом PHONE PORTRAIT: chrome → общие grid/type → экран за экраном (pass, home, practice, pve, pvp, shop).
4. Не поднимать HUD без команды Andrew; APK rebuild: `cd client/android-apk && npm run build:apk`.
5. Клиент не SoT боя. Ферма / питомник / клан live — вне скоупа.

## APK packaging

См. `client/android-apk/README.md` · `docs/mvp-beta-release.md` §3.  
Local stub: Go `battle/cmd/apkhost` на `127.0.0.1:18765`, PvP bots only.
