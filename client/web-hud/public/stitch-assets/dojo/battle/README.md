# Practice dummies — battle cutouts (D-037)

Transparent full-body mannequins for **live practice fight only**.

| File | Role | SFX/anim kit |
|---|---|---|
| `dummy-oak-knight.png` (+ `.webp`) | tank | `SoundFX.playTank` + idle/aura/hit/block |
| `dummy-straw-berserk.png` (+ `.webp`) | fighter | `SoundFX.playFighter` + idle/aura/hit/block |
| `dummy-stone-totem.png` (+ `.webp`) | support | `SoundFX.playSupport` + idle/aura/hit/block |

HUD primary path is **PNG** (`?v=dummyfix1`); WebP is an onerror fallback. Masters in `_src/`.
Lobby / practice-load keep studio JPGs under `../dummy-*.jpg`.
Wired via `CAT_HERO_BATTLE_ART` → `bot_practice_*` in `app.js`.

## Cat dummies (current, ?v=cat1)

Burlap / iron / stone cat mannequins authored facing **LEFT** (listed in DUMMY_NATIVE_FACE_LEFT). PNG only (no WebP encoder was available); old oak/straw/stone WebP stay as onerror fallbacks.

| File | Role | Material |
|---|---|---|
| `dummy-cat-tank.png` | tank | burlap + oak plates, shield, mallet |
| `dummy-cat-fighter.png` | fighter | riveted iron knight, training sword |
| `dummy-cat-support.png` | support | carved stone, crystal staff |
