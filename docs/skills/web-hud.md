# Skill: web-hud

Тонкий browser HUD поверх `devapi` для ручного теста Andrew.
- Код: `client/web-hud/**`. Не трогай Unity (`client` роль).
- HUD **не поднимать** без явной команды Andrew (prefs).
- IA/nav: `docs/nav-ia.md`; yard/trade layout — prefs (full-bleed map, hover plaques, trade plaza hub).
- **Меню locked:** при замене форм не менять `#appNav` / `#appSubTabs` / `NAV` (`D-025`, `D-033`, `D-029`).
- **Phone / APK:** портрет и альбом (`D-065`, supersedes `D-036`; density `D-068`). Rotate gate снят. Правила — блок phone/APK в конце `client/web-hud/public/styles.css` + skill `docs/skills/web-hud-mobile.md`. Brand-strip «Мифиус» на телефоне скрыт; NAV IA не менять.
- **Cat art (`D-115`, supersedes `D-037`):** полнорост **без фона** на всех формах. Lobby/home/collection = `/stitch-assets/cat-heroes/{slug}.png` (`catHeroArt`); live fight = `/battle/` (`catHeroBattleArt`). Оба файла — RGBA cutout.
- **Live fight board (`D-074` / `D-075` / `D-093` / `D-094` / `D-095`):** practice/PvE/PvP cutouts; Mythfel ink/ember arena wash + denser lanes + ink hand tray (`D-093`); no foot pedestals/rings; load/victory plates transparent + smaller wells so cutouts fit (`D-094`); buff/debuff chips **above** heads only — never cover hero face/body (`D-095`); no lane pills above heads; shell chrome hidden via `mf-in-live-fight`.
- **Facing (`D-047` / `D-075` / MF-170):** live/load board — слева → вправо, справа → влево (к центру). Вне боя: котики вправо. Один путь: `applySpriteFacing` / `.mf-sprite-face.is-flipped`. Новый арт → `*_NATIVE_FACE_LEFT` только если authored left (practice dummies = right).
- **Silhouette (`D-048`):** live cutouts — `--mf-role-h`/`--mf-role-w` by `data-role`: assassin/mage < ranger < support < fighter < tank; overall bump; cats / PvE monsters / practice dummies share the same role wells on `#pfAllies` + `#pfEnemies`. Lobby portraits — no role scale.
- **Fight FX (`MF-149` / `D-046`):** idle/aura/hit/block + Web Audio в `public/battle-fx.js` — practice / **PvE** / pvp / wire live fight; числа только из server `events`. **Idle breathe обязателен** для каждого живого cutout через `decorateBattleUnitIdle` (breathe+aura **одной** inline `animation` list — иначе aura class перетирает breathe). Ch3/ch4 baked monsters: breathe без aura.
- **Attack cards (`D-050` + §3.4 LOCKED):** цельные webp-плашки; compose chrome всё ещё pause. TargetRule → server (`targetId:""`).
- **Turn commit (`D-053`):** tap/hotkey = **select** (glow), not instant play; **ЗАВЕРШИТЬ ХОД** plays queue then `endTurn` → enemy timer/throw. Auto-battle may still play immediately.
- **Fight tray pin (`D-052`):** end-turn act column stays on the **right** edge of the footer; hand fills leftover space (no center-cluster jump).
- **Practice dummies:** cutouts `stitch-assets/dojo/battle/dummy-*.png` + те же role SFX/anim, что у tank/fighter/support котиков; load/lobby — JPG с фоном.
- **PvE live fight:** active Mythmir battle reuses `#viewPracticeFight` HUD (cutouts + hand + FX); chapter backdrop via `pveStageArt`. Painted `#viewPveFight` = stub chrome only. Wave strip `#pfPveWaveStrip` shows **1·2·3** (`D-051`); highlight via `pveFightNum(selectedStageId)`.
- **PvE monsters (`MF-152`):** cutouts `stitch-assets/monsters/battle/{role}-*.png` via `battleUnitArt` / `monsterBattleArt`; FX = role kits из `battle-fx.js`.
- Загрузка новых дизайнов экранов → скилл `docs/skills/hud-design-load.md`.
- Stitch assets: потребляй уже импортированное; полный реимпорт/zip → роль `stitch`.
- Один bring-up / smoke за раз; не плодить параллельные Acceptance/Soft-launch HUD агенты.
- Доки/скрины smoke → Project `internal/` + `media/`, не копируй FULL-SPEC в ответ.
