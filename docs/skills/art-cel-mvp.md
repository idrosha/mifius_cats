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
| Battle cutout | `.../cat-heroes/battle/{role}-{el}.webp` (без фона, `D-037`) |
| Attack card illust / plate | `.../attack-cards/` (compose chrome locked — `attack-card-chrome.mdc`) |
| Monsters | `.../monsters/battle/` · dummies `.../dojo/battle/` |
| Rig parts (если скелет) | `.../cat-heroes/rigs/<slug>/` |

После файлов: обновить `CAT_HERO_ART` / `CAT_HERO_BATTLE_ART` / `monsterBattleArt` в `app.js` (роль `web-hud`).

## Kickoff prompt (копипаст агенту)

```
Роль: art (+ web-hud только пути арта)
SSOT: docs/FULL-SPEC.md §1.1 / §2 (читаемость ролей)
Скилл: docs/skills/art-cel-mvp.md
Также: docs/skills/web-hud-mobile.md · D-069
Сделать:
1) Inventory фактических путей 3 стартеров + 18 карт + practice/Mythmir cutouts.
2) Перерисовать в style bible (tank-fire-v3). Без painterly/фото.
3) Подставить файлы в CAT_HERO_* / battleUnitArt. Не трогать NAV IA.
Не делать: копировать Axie IP; чинить «кривой» desktop Stitch как mobile;
ферма/питомник/клан; выдумывать механику.
DoD: hero-preview или APK phone 390×844 показывает cel-котов; practice/PvE/PvP
грузятся без 404 арта.
```

## DoD

- Стиль узнаваемо = `tank-fire-v3` (outline / flat / paws / navy).
- 3 стартера + их карты + MVP-монстры без битых `src`.
- Mobile смотрит **Axie-shell**, не 12-col desk.
- Никаких Axie-имён / NFT в UI.
