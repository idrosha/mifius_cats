# Skill: web-hud-mobile (телефон / APK)

Мобильная плотность soft-launch HUD + Capacitor APK.  
Роль: `web-hud` (+ android packaging). SSOT механики — `docs/FULL-SPEC.md`; IA меню — `D-025` / `D-033` / `D-067`.  
Арт MVP — `docs/skills/art-cel-mvp.md` (`D-069`).  
Ориентация — **landscape-first** (`D-070`).  
Визуал chrome — **Plum Hearth** (`D-112` / `D-113` / `D-114`; supersedes frost `D-101`; top bar бежевый под stage; CTA какао, не терракота).  
Live fight board — ink arena / tray, no foot pedestals (`D-093`); load/victory plates transparent + fit cutouts (`D-094`).

## Architecture (locked · D-069 / D-070 / D-092)

**Не брать** Mythfel Stitch/desktop UI (тёмное золото, top-tabs, 12-col desk) — даже «ужатый».  
**Брать** свой mobile shell: top resource bar + dock + inventory-detail (имя → герой → thumbs → 2×3 part cards → CTA).  
Палитра chrome: `--mf-shell-*` Plum Hearth (`D-112` / `D-113` / `D-114`) — персик stage, бежевая top-планка, какао CTA / латунь; не sky-blue и не cream/mint конкурентов.  
**Внутрь** — только арты/имена/карты Mythfel.

Soft-launch chrome (`D-088` / `D-092` / `D-108`): `html.mf-shell-mobile` · `#mfShellTop` · `#mfShellDock` · `#mfShellHome` / `#mfShell*` на **web fullscreen + phone/APK**.  
`#appNav` / `#appSubTabs` **скрыты** (IA ids в `NAV` не ломаем — dock зовёт те же `navigate()`).

**Viewport (locked · D-070 / D-072):** **landscape-first** — `html.mf-shell-land`, full-bleed stage, **верхнее меню** (`#mfShellDock` top) + resource bar, `100dvh`, **без скролла страницы**. Portrait → `#orientGate`. Android APK: `sensorLandscape`.  
Скролл: лавка / пасс (**горизонтальный** трек) / длинный roster. Home · team · «Бои» · practice · PvE · PvP · **Гильдии** · **Рейтинги** = Mythfel shells.

**Dock order (`D-108` / `D-117`):** Коты · Отряд · Скрещивание · Бои · **Гильдии** · **Рейтинги** · Лавка · Пасс (8 buttons).

**«Бои» hub (`battle_hub` / `#mfShellBattles`):** Practice · Mythmir PvE · PvP. Dock и Home CTA → сюда.  
**«Гильдии» (`guild_hub` / `#mfShellGuilds`):** 3 плашки с артом как Бои — **Гильдии** (топ-20 + заявка) · **Моя гильдия** (если нет гильдии — empty + **Создать гильдию**; иначе участники по рейтингу, лидер, kick; лидер: **Заявки** меняет список на желающих вступить, у ника **Добавить** / **Отменить запрос**, stub) · **Война** (статистика боёв).  
**«Рейтинги» (`rating_*` / `#mfShellRatings`):** chips **ПВП · Гильдии · Данжи · Рейды**; топ-20; если игрок вне топа — его строка с номером снизу (stub).  
**Practice:** выбор из **18** commons, без отдельного блока «Отряд». **Team:** слева отряды, справа 18. **Home:** thumbs сверху, nameplate на арте, full-body + карты. **Древо:** ранг и свободные очки, без силуэта (`D-127`); кнопка **Сбросить ранг** за 500 золота (`D-130`) и рядом бежевая **Повысить ранг** без цены (`D-131`). **Сумка / Броня:** ячейки меньше, в панели видны 3 ряда. **PvE / PvP:** «Выбор отряда» открывает список отрядов над кнопкой. **Дружеский:** Создать · длинное поле кода слева · Войти; после создания подпись ожидания стоит в шапке «Поиск команды», нижняя кнопка — **Начать бой**, доступна когда второй вошёл. Код комнаты не повторяется.

**Запрещено копировать:** чужие бренды/арты/крипту/NFT/классы/копирайт.  
**Брендтекст:** Мифиус / Mythfel.

## Эталон плотности

Mobile UX: крупные touch-targets (~44px), без pinch-zoom как основного чтения UI, без «уменьшенного десктопа».

## Куда писать CSS / DOM

| Режим | Куда |
|---|---|
| Soft-launch web + Phone/APK shell (`D-088`/`D-092`) | `html.mf-shell-mobile` (+ `.mf-shell-land`) в конце `styles.css` |
| APK local stub | `html.apk-local` / `body.apk-local` |
| Legacy Stitch desk | off while `D-088` holds (`wantsMythfelShell()` always true) |

Не менять массив `NAV` / `#appNav` / `#appSubTabs` IA (`D-025`), пока Andrew не даст задачу на «отличить меню».

## DoD «мобилка?»

- Primary: ~844×390 / 915×412 landscape (side dock + full stage)
- Portrait: только rotate gate (не второй UI)
- Home: hero + thumbs + deck 2×3 + «В бой»
- «Бои»: 3 mode cards → practice / pve / pvp
- Dock: 8 items incl. Гильдии + Рейтинги (`D-108`); Origin panels, not raw Stitch
- нет ActionBar «Мифиус»
- Smoke: `client/android-apk/scripts/mobile-fit-smoke.mjs` + скрины `artifacts/android-apk/mobile-fit/`

## Порядок работы агента

1. Шлюз 0–7 + этот скилл + `web-hud.md` (+ `art-cel-mvp.md` если арт).
2. **Не** чинить кривой desktop desk под phone media — строить/кормить Mythfel shell.
3. Экраны: home → **Бои hub** → practice/PvE/PvP fight → shop/pass/collection.
4. APK: `cd client/android-apk && npm run build:apk` (после команды Andrew / cloud DoD).
5. Клиент не SoT боя. Ферма / питомник / clan-boss live — вне MVP.

## APK packaging

`client/android-apk/README.md` · `docs/mvp-beta-release.md` §3.  
Local stub: `battle/cmd/apkhost` → `127.0.0.1:18765` + `apk-stub/*.json`.
