# Gear sets (4 sets · D-172 · D-175 · D-177)

Канон: `docs/FULL-SPEC.md` §5 · wiki §8.5 · `.cursor/rules/armor-four-sets.mdc`.

| Ранг | id | Сет | Заточка | Цвет |
|---|---|---|---|---|
| 1–7 | `steel` | Стальной Коготь | +1 за каждый ранг (R1 +1 … R7 +7) | без смены |
| 8 | `moon` | Лунный Страж | до +10 | руна цвета |
| 9 | `abyss` | Пламя Бездны | до +10 | руна цвета |
| 10 | `celestial` | Небесный Лев | до +10 | руна цвета |

- `thumbs/<set>-<item>.webp` — базовые иконки с прозрачным фоном и непрозрачным телом (`D-179`).
- `colors/<color>/<set>-<item>.webp` — варианты цвета для `moon`, `abyss`, `celestial` (арт сохранён; HUD-выбор цвета снят в `D-177`).

Armor: **helm · armor · bracers · belt · boots · ring** (`D-109`: no cloak).
Weapons: mace, spear, shield-large, shield-small (tank) · sword, axe (fighter) · dagger (assassin) · bow, crossbow, quiver (ranger) · staff, wand, book (mage) · scepter, scroll (support).

**Lanes:** PvP (shop) и PvE (`pve_` copies).
**Earn:** pass chests and PvE drops grant the set of the current rank.
**Enhance:** forge with runes — fail consumes rune, never burns the item.

Seed builder: `client/web-hud/public/gear-catalog-seed.js`.
