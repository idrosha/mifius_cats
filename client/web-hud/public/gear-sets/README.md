# Gear sets (4 sets · D-172)

Канон: `docs/FULL-SPEC.md` §5 · wiki §8.5 · `.cursor/rules/armor-four-sets.mdc`.

Всего **4** сета брони и оружия:

| Ранг | Сет | Заточка | Цвет |
|---|---|---|---|
| 1–7 | общий | +1 за каждый ранг (R1 +1 … R7 +7) | без смены |
| 8 | свой | до +10 | новая руна |
| 9 | свой | до +10 | новая руна |
| 10 | свой | до +10 | новая руна |

Slot model: **helm · armor · bracers · belt · boots · ring** + class **weapon** / tank **shield** (`D-109`: no cloak).

Папки `pvp|pve/{grey,green,blue,yellow,purple,red,solar,or}` — старый HUD stub. Это не канон и не источник правила.

**Lanes:** PvP (shop) и PvE (`pve_` copies) остаются до отдельной задачи внедрения.
**Earn:** battle pass grants one full set for a cat; PvE / dungeons / raids drop pieces + runes.
**Enhance:** forge with runes — fail consumes rune, never burns the item. Caps: `D-172`.
Combat: monster HP is fixed; higher DEF makes PvE easier (wiki §4.3).

Seed builder: `client/web-hud/public/gear-catalog-seed.js`.
