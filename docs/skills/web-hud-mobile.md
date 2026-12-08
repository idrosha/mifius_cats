# Skill: web-hud-mobile (телефон / APK)

Мобильная плотность soft-launch HUD + Capacitor APK.  
Роль: `web-hud` (+ android packaging). SSOT механики — `docs/FULL-SPEC.md`; IA меню — `D-025` / `D-033` / `D-067`.  
Арт MVP — `docs/skills/art-cel-mvp.md` (`D-069`).  
Ориентация — **landscape-first** (`D-070`).

## Architecture (locked · D-069 / D-070)

**Не брать** Mythfel Stitch/desktop UI (тёмное золото, top-tabs, 12-col desk) — даже «ужатый».  
**Брать UI-каркас Axie Infinity Origin mobile целиком:** pastoral фон, верхний resource bar, dock, inventory-detail (баннер имени → крупный герой → круглые thumbs → 2×3 part cards → CTA).  
**Внутрь** — только арты/имена/карты Mythfel.

Soft-launch chrome (`D-088`): `html.mf-origin-mobile` · `#mfOriginTop` · `#mfOriginDock` · `#mfAxHome` / `#mfOrigin*` на **web fullscreen + phone/APK**.  
`#appNav` / `#appSubTabs` **скрыты** (IA ids в `NAV` не ломаем — dock зовёт те же `navigate()`).

**Viewport (locked · D-070 / D-072):** **landscape-first** — `html.mf-origin-land`, full-bleed stage, **верхнее меню** (`#mfOriginDock` top) + resource bar, `100dvh`, **без скролла страницы**. Portrait → `#orientGate`. Android APK: `sensorLandscape`.  
Скролл: лавка / пасс (**горизонтальный** трек) / длинный roster. Home · team · «Бои» · practice · PvE · PvP = Origin shells.

**«Бои» hub (`battle_hub` / `#mfOriginBattles`):** Practice · Mythmir PvE · PvP. Dock и Home CTA → сюда.  
**Practice:** выбор из **18** commons, без отдельного блока «Отряд». **Team:** слева отряды, справа 18. **Home:** thumbs сверху, nameplate на арте, full-body + карты.

**Запрещено копировать:** имена Axie, арты, крипту/NFT, классы, копирайт, blob вместо котов.  
**Брендтекст:** Мифиус / Mythfel (не «Axie» в UI).

## Эталон плотности

Axie Infinity **mobile UX only**: крупные touch-targets (~44px), без pinch-zoom как основного чтения UI, без «уменьшенного десктопа».

## Куда писать CSS / DOM

| Режим | Куда |
|---|---|
| Soft-launch web + Phone/APK Origin (`D-088`) | `html.mf-origin-mobile` (+ `.mf-origin-land`) в конце `styles.css` |
| APK local stub | `html.apk-local` / `body.apk-local` |
| Legacy Stitch desk | off while `D-088` holds (`wantsAxieHomeShell()` always true) |

Не менять массив `NAV` / `#appNav` / `#appSubTabs` IA (`D-025`), пока Andrew не даст задачу на «отличить меню».

## DoD «мобилка?»

- Primary: ~844×390 / 915×412 landscape (side dock + full stage)
- Portrait: только rotate gate (не второй UI)
- Home: hero + thumbs + deck 2×3 + «В бой»
- «Бои»: 3 mode cards → practice / pve / pvp
- нет ActionBar «Мифиус»
- Smoke: `client/android-apk/scripts/mobile-fit-smoke.mjs` + скрины `artifacts/android-apk/mobile-fit/`

## Порядок работы агента

1. Шлюз 0–7 + этот скилл + `web-hud.md` (+ `art-cel-mvp.md` если арт).
2. **Не** чинить кривой desktop desk под phone media — строить/кормить Axie-shell.
3. Экраны: home → **Бои hub** → practice/PvE/PvP fight → shop/pass/collection.
4. APK: `cd client/android-apk && npm run build:apk` (после команды Andrew / cloud DoD).
5. Клиент не SoT боя. Ферма / питомник / clan-boss live — вне MVP.

## APK packaging

`client/android-apk/README.md` · `docs/mvp-beta-release.md` §3.  
Local stub: `battle/cmd/apkhost` → `127.0.0.1:18765` + `apk-stub/*.json`.
