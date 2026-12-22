# PvE monster heroes — battle cutouts (MF-152 / D-037)

Transparent full-body monsters for **live PvE fight HUD only** (`#viewBattle`).
Lobby / yard map keep non-cutout art. Anim + SFX reuse cat **role** kits via `battle-fx.js`.

| Role | Files | Soft-launch stages |
|---|---|---|
| tank | `tank-a`…`tank-d` | mythmir `*_dummy_tank_*` |
| fighter | `fighter-a`…`fighter-h` | `*_dummy_fighter_*`, pitboss center |
| support | `support-a`…`support-c` | `*_dummy_support_*` |
| assassin | `assassin-a`…`b` | reserved (role pool) |
| ranger | `ranger-a`…`b` | reserved |
| mage | `mage-a` | reserved |

Wiring: `monsterBattleArt` / `battleUnitArt` in `app.js` — **faction pools** (`MONSTER_BATTLE_BY_FACTION`, D-039) then role fallback; stable pick by `templateId` hash.
Ch1 dogs → grey armored cutouts (`tank-b` / `fighter-h` / `ranger-a`, pitboss `tank-d`).
`fighter-h` = обычный пёс (dual clubs), pixel-authored facing **left** + `MONSTER_NATIVE_FACE_LEFT` (locked). Do not map ch1 to `fighter-b` — that red dual-axe plate is ch3.
Ch2 wolves → RGBA `wolf-*-cutout.webp` (tank/fighter/support/pitboss). Do not reintroduce RGB studio plates.
`wolf-support-cutout` (Шаман инея) pixel-authored facing **left** + `MONSTER_NATIVE_FACE_LEFT` (locked).
Ch3 red dogs → RGBA `redd-*-cutout.webp` (shield tank / dual-axe fighter / flaming-sickle support / flaming-sword pitboss). All four listed in `MONSTER_NATIVE_FACE_LEFT`. `redd-tank` / `redd-fighter` / `redd-pitboss` (Алый Вожак) re-baked pixel-LEFT; support already left.
Ch4 zombies → RGBA `zombie-*-cutout.webp` (axe tank / cleaver fighter / dagger support / scythe pitboss).
Ch5 ghosts → RGBA `ghost-*-cutout.webp` (flail-shield tank / scimitar fighter / shaman support / banner-sword pitboss).
Raid factions (`docs/raids`, 2026-11-22) → PNG cutouts + JPG masters:
- `solar_lions` — cel3 `raid-solar-*` (see table below); old `solar-lion-*` / `myaurra-pitboss-cutout` kept only for legacy stitch placeholders
- `deep_lynxes` — cel3 `raid-deep-*` (see table below); old `deep-lynx-*` / `talass-pitboss-cutout` no longer wired
- `kitsune_ash` — cel3 `raid-ash-*` (see table below); old `kitsune-*` / `vulcan-pitboss-cutout` no longer wired
Template hints: `pitboss_myaurra` / `bot_solar_*`, `pitboss_talass` / `bot_lynx_*`, `pitboss_vulcan` / `bot_kitsune_*`.
Load/fight backdrops: `pve-load/chapter-2-frost.webp` + `pve-fight/ch2-{entrance,tunnel,boss}.webp` (order locked).
See `manifest.json` for source UUID → file map (Mythmir pool); raid PNGs wired in `MONSTER_BATTLE_BY_FACTION`.

Coop dungeon bosses (`docs/dungeons-coop-3.md`): alias cutouts `dungeon-{scarlet,howl,whisper}-boss-cutout*`. Wired by `DUNGEON_BOSS_BATTLE_ART` when templateId contains `dungeon_scarlet|howl|whisper`.

## cel3 — own factions for coop dungeons and raids

Each dungeon/raid gets its own faction (not PvE monsters) with all six classes + boss, in the chapter cel2 look
(bright cel shading, thick dark outline, cartoon face), authored facing **LEFT** (listed in `MONSTER_NATIVE_FACE_LEFT`).
Masters: `_src/cel3/*.jpg` (gitignored, local only).
Bake: `scripts/cutout-white-png.ps1` (edge flood-fill → RGBA PNG, 900px tall) then `node scripts/png-to-webp.mjs in.png out.webp`.

Dungeon stages are cloned from Mythmir and keep PvE templateIds, so `DUNGEON_MONSTER_FACTION` re-skins the live dungeon
fight by unit role (`dungeonMonsterFaction` / `unitMonsterFaction` in `app.js`); class names live in `MONSTER_ROLE_NAME_RU`,
boss names in `DUNGEON_BOSS_NAME_RU`. Local preview: `/stitch-assets/monsters/prototypes/dungeon-raid-cel3.html`.

| Faction | Where | Files | Status |
|---|---|---|---|
| `scarlet_ring` | dungeon scarlet | `dungeon-scarlet-{tank,fighter,assassin,ranger,mage,support,boss}-cutout-faceleft.webp` | ✅ |
| `howl_glacier` | dungeon howl | `dungeon-howl-{tank,fighter,assassin,ranger,mage,support,boss}-cutout-faceleft.webp` | ✅ |
| `whisper_crypt` | dungeon whisper | `dungeon-whisper-{tank,fighter,assassin,ranger,mage,support,boss}-cutout-faceleft.webp` | ✅ |
| `solar_lions` | raid myaurra | `raid-solar-{tank,fighter,assassin,ranger,mage,support,boss}-cutout-faceleft.webp` | ✅ |
| `deep_lynxes` | raid talass | `raid-deep-{tank,fighter,assassin,ranger,mage,support,boss}-cutout-faceleft.webp` | ✅ |
| `kitsune_ash` | raid vulcan | `raid-ash-{tank,fighter,assassin,ranger,mage,support,boss}-cutout-faceleft.webp` | ✅ |

