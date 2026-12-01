# Kickoff · полный редизайн MVP «с нуля» по Axie Infinity Origin

**Статус:** рабочий промпт для агента (`D-069`).  
**Бренд в UI:** Мифиус / Mythfel.  
**Эталон UX/UI-каркаса:** Axie Infinity **Origin mobile** (layout, chrome, плотность, цвета/материалы UI).  
**Эталон арта существ:** cel `tank-fire-v3` (ниже bible).

---

## Полный промпт (копипаст агенту)

```
Роль: web-hud + art (+ stitch только если нужны новые HTML-экраны)
SSOT механики: docs/FULL-SPEC.md §1.1 (MVP Beta) · бой сервер-авторитетен
Скиллы:
  docs/skills/web-hud-mobile.md
  docs/skills/art-cel-mvp.md
  docs/prompts/mvp-axie-origin-redesign.md  (этот файл)
  antifailure шлюз 0–7 · ponytail · D-069
Решения: D-066 (MVP scope) · D-067 (nav slice) · D-068/D-069 (phone) · D-025 (NAV ids можно мапить, визуальный chrome — новый)

═══════════════════════════════════════════════════════════════
ГЛАВНОЕ ПРАВИЛО (Andrew · hard)
═══════════════════════════════════════════════════════════════

1) ЗАБЫТЬ текущий дизайн Mythfel / Stitch полностью:
   - не «ужимать» desktop desk;
   - не переносить тёмно-угольную палитру, золотые top-tabs, 12-col panels,
     metallic card chrome Mythfel, Stitch headers.
2) СДЕЛАТЬ UI С НУЛЯ по аналогу Axie Infinity Origin MOBILE:
   - pastoral / soft fantasy chrome Origin (светлый верх, тёплые панели,
     синие CTA-баннеры, круглые resource pills, нижний dock);
   - полноэкранный phone portrait HUD;
   - крупные touch targets (~44px+);
   - inventory-detail: баннер имени → КРУПНЫЙ герой по центру → круглые thumbs
     отряда → 2×3 карты частей → CTA «В бой».
3) ОТ НАС в визуал берём ТОЛЬКО:
   - имена/лор Мифиус;
   - механику FULL-SPEC / LiveOps;
   - НОВЫЕ арты в cel-стиле (ниже) — старые painterly/photoreal НЕ тащить как SoT.
4) ЗАПРЕЩЕНО копировать: бренд «Axie», арты Axie, NFT/крипту, Ronin/SLP/AXS,
   9 axie-классов, blob-существ вместо котов, Axie-имена в UI.

═══════════════════════════════════════════════════════════════
ЭТАЛОН АРТА (style bible · locked)
═══════════════════════════════════════════════════════════════

Clean mobile-game cel-shaded anthropomorphic cat. Thick even dark-brown outlines,
flat color blocks, two or three hard-edged shadow shapes, no painterly brush,
no fur strands, no photorealism, no chibi, no thin anime lineart, no 3D render.
Large head, adult body, big eyes with white sclera, colored iris and one catchlight.
Rounded cat paws with toe beans, no human fingers. Readable costume shapes.
Solid dark navy background (#0b1220), small ground shadow. Facing right.

Etalon: client/web-hud/public/stitch-assets/cat-heroes/rigs/tank-fire-v3/
Preview: /hero-preview.html?hero=tank-fire-v3

Монстры / dummies — тот же cel язык (readable silhouette, flat+hard shadow,
thick outline), не photoreal.

═══════════════════════════════════════════════════════════════
ЧТО ПЕРЕРИСОВАТЬ (арт-pass, inventory уже в art-cel-mvp.md)
═══════════════════════════════════════════════════════════════

A) 3 стартовых героя (портрет lobby + battle cutout без фона D-037):
   - starter_tank_stone  → Рыжик Огненный   (tank / fire)
   - starter_fighter_fire → Барсик Громовержец (fighter / fire)
   - starter_support_water → Мурка Водная   (support / water)
   Replace in place:
     stitch-assets/cat-heroes/{tank-fire|fighter-fire|support-water}.webp
     stitch-assets/cat-heroes/battle/{...}.webp

B) 18 карт атак (по 6 частей eyes→tail) — illust + live plate:
   attack-cards/{tank-fire|fighter-fire|support-water}/attack_shop_*_{part}.webp
   (+ art-raw/... при необходимости)
   Compose chrome: attack-card-chrome.mdc (одна рамка; не Mythfel metallic plates).

C) Practice dummies (3):
   dojo/battle/dummy-oak-knight.webp
   dojo/battle/dummy-straw-berserk.webp
   dojo/battle/dummy-stone-totem.webp

D) Mythmir PvE cutouts ch1–5 (19 файлов) — список в docs/skills/art-cel-mvp.md §Inventory.
   Путь: stitch-assets/monsters/battle/*

После файлов: cache-bust ?v= в CAT_HERO_ART / CAT_HERO_BATTLE_ART / monster maps в app.js.

═══════════════════════════════════════════════════════════════
UI С НУЛЯ · каркас Origin + наши пункты меню
═══════════════════════════════════════════════════════════════

Фаза 1 — shell (обязательно до полировки экранов):
  html.mf-origin-mobile
  #mfOriginTop   — avatar · IGN/ур · energy/gold pills · settings
  #mfOriginDock  — нижний dock (thumb zone)
  #appNav / mythfel top-tabs — СКРЫТЫ на phone/APK (не SoT chrome)

Базовый dock Origin-аналог (5 слотов):
  1. Коты      → home / inventory-detail героя
  2. Отряд     → collection (пресеты PvE/PvP…)
  3. Бой       → sheet: Практика | Mythmir PvE | PvP
  4. Лавка     → shop (MVP: коты + pass offer; без gacha jars)
  5. Пасс      → battle pass

Фаза 2 — ДОБАВИТЬ в меню кнопки из нашего MVP NAV (D-067), потом под них
подогнать Origin-дизайн (не наоборот «наш desk»):
  Обязательные доп. пункты MVP Beta:
    - Новости (news)
    - База знаний / кодекс (knowledge/codex) — только MVP-темы
    - Друзья / чат (если в mvp_beta slice)
    - Настройки (уже в topbar)
  Как встроить:
    - overflow «Ещё» в dock ИЛИ второй ряд / sheet из центральной кнопки;
    - визуально — те же Origin pills/panels, НЕ Mythfel gold tabs.
  Не тащить Stage-2 (ферма, питомник, гильдии live, аукцион…) — tip/Soon или News.

Фаза 3 — экраны (каждый = новый Origin layout, Mythfel arts inside):
  1. Home / Коты (inventory-detail) — уже каркас #mfAxHome; довести 1:1 Origin density
  2. Отряд / Collection — сетка котов + 2×2 пресеты как Origin Team
  3. Бой lobbies: Practice · Mythmir PvE · PvP — mode cards как Adventure/Arena
  4. Live fight HUD — Origin-like hand снизу, end-turn справа (D-052/D-053),
     cutouts cel; клиент НЕ SoT урона
  5. Shop · Pass · News · Codex — светлые Origin panels
  6. APK local stub: practice + Mythmir PvE + PvP рабочие на заглушках

Цвета/материалы UI (ориентир Origin, не Mythfel):
  - небо/трава pastoral фон;
  - кремовые панели #fff8ea, дерево/янтарь бордеры;
  - primary CTA синий #2f6fd6 + белая обводка;
  - secondary CTA янтарь #e67e22;
  - текст тёмный на светлом (#2b241c), не cream-on-charcoal.

═══════════════════════════════════════════════════════════════
НЕ ДЕЛАТЬ
═══════════════════════════════════════════════════════════════

- Чинить / ресайзить Stitch 12-col desk как «мобилку»
- Копировать Axie IP (имена, арты, крипта, классы)
- Выдумывать механику вне FULL-SPEC
- Client SoT боя / награды
- Ферма / питомник / clan-boss live (нет задачи Phase 5+)
- Параллельный второй NAV массив без маппинга на navigate()
- Половина экранов в старом стиле, половина в Origin

═══════════════════════════════════════════════════════════════
DoD
═══════════════════════════════════════════════════════════════

1) На phone 390×844 / APK: нет Mythfel top-tabs; есть Origin topbar+dock.
2) Home: герой целиком виден + thumbs + 2×3 карты + CTA; не «только карты».
3) 3 стартера + 18 карт + dummies + Mythmir ch1–5 cutouts в cel bible; 0×404.
4) Режимы practice · Mythmir PvE · PvP открываются с dock и играют на stubs.
5) Доп. кнопки нашего меню (News/Codex/…) есть и выглядят Origin, не Stitch.
6) Smoke: mobile-fit-smoke.mjs + скрины artifacts/android-apk/mobile-fit/
7) APK rebuild: cd client/android-apk && npm run build:apk

Порядок работ: (1) art inventory replace → (2) Origin shell+dock+home →
(3) lobbies/fight → (4) shop/pass/news → (5) доп. меню → (6) APK.
Один экран = один результат; не рефакторить весь app.js «для красоты».
```

---

## Короткий оркестратор-бриф

| Шаг | Роль | Результат |
|---|---|---|
| 1 | `art` | 3 героя + 18 карт + dummies + Mythmir cutouts cel |
| 2 | `web-hud` | Origin shell (top/dock/home) без Mythfel chrome |
| 3 | `web-hud` | Practice / PvE / PvP lobbies+fight под Origin |
| 4 | `web-hud` | Shop / Pass / News + доп. кнопки нашего меню |
| 5 | `web-hud` | APK  stubs build + smoke |

Ссылки: `D-069` · `docs/skills/art-cel-mvp.md` (inventory) · `docs/skills/web-hud-mobile.md` · `docs/nav-ia.md` (ids только).
