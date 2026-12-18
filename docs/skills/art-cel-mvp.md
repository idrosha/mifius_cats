# Skill: art-cel-mvp (cel redraw MVP)

Роль: `art` (+ стык `web-hud` / `stitch` только для подстановки путей).  
Цель: перерисовать **MVP-арт** в locked cel-стиле и скормить его **Axie-архитектуре** mobile HUD.  
Механика / IA меню — не трогать (`FULL-SPEC`, `D-025`).

## Locked style bible (etalon: `tank-fire-v3`)

```
Clean mobile-game cel-shaded anthropomorphic cat. Thick even dark-brown outlines,
flat color blocks, two or three hard-edged shadow shapes, no painterly brush,
no fur strands, no photorealism, no chibi, no thin anime lineart, no 3D render.
Large head, adult body, big eyes with white sclera, colored iris and one catchlight.
Rounded cat paws with toe beans, no human fingers. Readable costume shapes.
Solid dark navy background (#0b1220), small ground shadow. Facing right.
```

Etalon files: `client/web-hud/public/stitch-assets/cat-heroes/rigs/tank-fire-v3/`  
Preview: `/hero-preview.html?hero=tank-fire-v3` (`D-069`).

## Architecture rule (Andrew · hard)

**Не использовать** текущие Stitch/desktop композиции Mythfel как mobile layout — они кривые.  
**Mobile shell** = архитектура **Axie Infinity mobile** (плотность, зоны пальца, hero spotlight, 2×3 cards, bottom actions).  
**Контент** = наши арты / имена / карты Mythfel.  
**Запрещено копировать:** бренд Axie, арты, крипту/NFT, классы, копирайт, blob-существ вместо котов.

См. `docs/skills/web-hud-mobile.md` + `D-069`.

## MVP scope (этот прогон)

| Слой | Что |
|---|---|
| Герои | только 3 стартера: `starter_tank_stone`, `starter_fighter_fire`, `starter_support_water` |
| Карты | 6 карт атак **каждого** стартера (eyes/ears/muzzle/headwear/back/tail) |
| Монстры | cutouts practice dummies + Mythmir PvE, которые реально грузит MVP |
| Страницы | **не** рисовать «наш старый desk» — отдавать ассеты в Axie-shell (`#mfAxHome` и далее) |

Вне скоупа: shop 18 котов, dungeon/raid bosses, ферма/питомник, полный Stitch-реимпорт всех форм.

## Куда класть файлы

| Тип | Путь |
|---|---|
| Портрет (lobby/home) | `client/web-hud/public/stitch-assets/cat-heroes/{role}-{el}.webp` |
| Battle cutout | `.../cat-heroes/battle/{role}-{el}.png` (без фона, `D-115`) |
| Attack card illust / plate | `.../attack-cards/` (compose chrome locked — `attack-card-chrome.mdc`) |
| Monsters | `.../monsters/battle/` · dummies `.../dojo/battle/` |
| Rig parts (если скелет) | `.../cat-heroes/rigs/<slug>/` |

После файлов: обновить `CAT_HERO_ART` / `CAT_HERO_BATTLE_ART` / `monsterBattleArt` в `app.js` (роль `web-hud`).

## Inventory (locked paths · painterly → replace in place)

Paths relative to `client/web-hud/public/`. Live attack URL =  
`/stitch-assets/attack-cards/{folder}/attack_{stem}.webp?v=elven_v4`  
(+ optional `art-raw/{folder}/{part}.webp`). Decks alias starters → `shop_*` via `STARTER_DECK_TEMPLATE`.

### Starters

| templateId | RU | Portrait | Battle |
|---|---|---|---|
| `starter_tank_stone` | Рыжик Огненный | `cat-heroes/tank-fire.webp` | `cat-heroes/battle/tank-fire.webp` |
| `starter_fighter_fire` | Барсик Громовержец | `cat-heroes/fighter-fire.webp` | `cat-heroes/battle/fighter-fire.webp` |
| `starter_support_water` | Мурка Водная | `cat-heroes/support-water.webp` | `cat-heroes/battle/support-water.webp` |

**18 cards** (folder ← role-el; stem ← `shop_{role}_{el}_{part}`):

| Hero folder | parts → RU |
|---|---|
| `attack-cards/tank-fire/` | eyes Жаркий взор · ears Слух горна · muzzle Оскал жара · headwear Шлем углей · back Удар щита-жара · tail Хлыст пламени |
| `attack-cards/fighter-fire/` | eyes Искрящий взгляд · ears Боевой слух · muzzle Парный укус · headwear Корона искр · back Двойной удар · tail Хлыст жара |
| `attack-cards/support-water/` | eyes Целительный взгляд · ears Уши очищения · muzzle Капля жизни · headwear Чистый родник · back Волна опеки · tail Очищающий удар |

cardId pattern: `card_shop_{role}_{el}_{part}`.

### Practice dummies (`dojo/battle/`)

| file | templateId | RU |
|---|---|---|
| `dummy-oak-knight.webp` | `bot_practice_tank_a` | Дубовый |
| `dummy-straw-berserk.webp` | `bot_practice_fighter_a` | Берсерк |
| `dummy-stone-totem.webp` | `bot_practice_support_a` | Тотем |

### Mythmir PvE cutouts loaded (`monsters/battle/` · ch1–5)

| Ch | Faction | files |
|---|---|---|
| 1 dogs | cel2 `tank-b.webp`, `fighter-h.webp`, `ranger-a.webp`, `tank-d.webp` (face LEFT · `?v=cel2`) |
| 2 wolves | cel2 `wolf-*-cutout-faceleft.webp` (`?v=cel2`) |
| 3 red_dogs | cel2 `redd-*-cutout-faceleft.webp` (`?v=cel2`) |
| 4 zombies | cel2 `zombie-*-cutout-faceleft.webp` (`?v=cel2`) |
| 5 ghosts | cel2 `ghost-*-cutout-faceleft.webp` (`?v=cel2`) |
| 6–10 | `stormwolf` (`?v=art6`) · `emberwolf` / `stonedog` / `tidedog` / `thornwolf` (`?v=art710`, `D-118`) |
| NY | `ny-snow` / `ny-deer` / `ny-cookie` / `ny-giant` / `ny-toy` (`?v=ny1`, `D-167`, face LEFT) |

**Cel etalon:** bright `cat-heroes/battle/*?v=cel29` + ch1–5 monster cel2 remakes. Live silhouette: shared `data-role` wells (D-048 / D-085).

## Kickoff prompt (копипаст агенту)

```
Роль: art (+ web-hud только пути арта)
SSOT: docs/FULL-SPEC.md §1.1 / §2
Скилл: docs/skills/art-cel-mvp.md  (inventory уже внутри — не искать заново)
Также: docs/skills/web-hud-mobile.md · D-069
Сделать:
1) Перерисовать inventory-пути в style bible tank-fire-v3 (cel). Replace in place.
2) 3 портрета + 3 battle cutouts + 18 attack plates (+ art-raw) + 3 dummies + 19 Mythmir cutouts.
3) Cache-bust query (?v=) в app.js при смене файлов. Не трогать NAV IA.
Не делать: Axie IP; чинить Stitch-desk; ферма/питомник; shop-18 вне стартеров.
DoD: hero-preview / APK 390×844 — cel; practice·PvE·PvP без 404 арта.
```

## DoD

- Стиль узнаваемо = `tank-fire-v3` (outline / flat / paws / navy).
- 3 стартера + их карты + MVP-монстры без битых `src`.
- Mobile смотрит **Axie-shell**, не 12-col desk.
- Никаких Axie-имён / NFT в UI.
