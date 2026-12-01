# Skill: web-hud-mobile (телефон / APK)

Мобильная плотность soft-launch HUD + Capacitor APK.  
Роль: `web-hud` (+ android packaging). SSOT механики — `docs/FULL-SPEC.md`; IA меню — `D-025` / `D-033` / `D-067`.  
Арт MVP — `docs/skills/art-cel-mvp.md` (`D-069`).

## Architecture (locked · D-069)

**Не брать** Mythfel Stitch/desktop UI (тёмное золото, top-tabs, 12-col desk) — даже «ужатый».  
**Брать UI-каркас Axie Infinity Origin mobile целиком:** pastoral фон, верхний resource bar, **нижний dock**, inventory-detail (баннер имени → крупный герой → круглые thumbs → 2×3 part cards → CTA).  
**Внутрь** — только арты/имена/карты Mythfel.

Phone/APK chrome: `html.mf-origin-mobile` · `#mfOriginTop` · `#mfOriginDock` · `#mfAxHome` / `#mfOrigin*`.  
`#appNav` / `#appSubTabs` на phone/APK **скрыты** (IA ids в `NAV` не ломаем — dock зовёт те же `navigate()`).

**Viewport (locked):** одна телефонная колонка `max-width: 430px`, `100dvh`, **без скролла страницы**.  
Скролл только внутри списков (лавка / пасс / длинный roster). Home · team · practice lobbies = всё в один экран как Axie Origin.

**Запрещено копировать:** имена Axie, арты, крипту/NFT, классы, копирайт, blob вместо котов.  
**Бренд текстов:** Мифиус / Mythfel (не «Axie» в UI).

## Эталон плотности

Axie Infinity **mobile UX only**: крупные touch-targets (~44px), без pinch-zoom как основного чтения UI, без «уменьшенного десктопа».

## Куда писать CSS / DOM

| Режим | Куда |
|---|---|
| Телефон ≤767px portrait | блок **PHONE + APK** в конце `styles.css` + `#mfAxHome` rules |
| APK local stub | `html.apk-local` / `body.apk-local` |
| Десктоп | legacy Stitch desk можно оставить; mobile shell `display:none` |

Не менять массив `NAV` / `#appNav` / `#appSubTabs` IA (`D-025`), пока Andrew не даст задачу на «отличить меню».

## DoD «мобилка?»

- 360×740 · 390×844 · 430×932 portrait; ~844×390 landscape
- Home: видны hero + roster strip + deck 2×3 + rank — не только карты
- нет ActionBar «Мифиус»; APK stubs: practice · Mythmir PvE · PvP
- Smoke: `client/android-apk/scripts/mobile-fit-smoke.mjs` + скрины `artifacts/android-apk/mobile-fit/`

## Порядок работы агента

1. Шлюз 0–7 + этот скилл + `web-hud.md` (+ `art-cel-mvp.md` если арт).
2. **Не** чинить кривой desktop desk под phone media — строить/кормить Axie-shell.
3. Экраны: home → practice/PvE/PvP fight → shop/pass/collection.
4. APK: `cd client/android-apk && npm run build:apk` (после команды Andrew / cloud DoD).
5. Клиент не SoT боя. Ферма / питомник / clan-boss live — вне MVP.

## APK packaging

`client/android-apk/README.md` · `docs/mvp-beta-release.md` §3.  
Local stub: `battle/cmd/apkhost` → `127.0.0.1:18765` + `apk-stub/*.json`.
