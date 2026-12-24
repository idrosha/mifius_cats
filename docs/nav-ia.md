# Nav IA (Web HUD)

Канон кнопок: `NAV` + `fillNav` в `client/web-hud/public/app.js`.  
Chrome: только `#appNav` / `#appSubTabs` (не Stitch-headers экранов).

**LOCKED `D-033`:** порядок primary/subtabs ниже — не менять без Andrew + новый `D-0xx` + патч этого файла и FULL-SPEC §6.

Синонимы URL → route: alias-map в том же `app.js`.

## Primary → subtabs

| Primary | Label | Default route | Subtabs (порядок) |
|---|---|---|---|
| `pass` | Боевой пропуск | `pass` | _(нет)_ |
| `character` | Дом Хранителя | `home` | `farm` (Двор · Soon), `craft`, `home` (Персонаж), **`gear` (Склад)**, `collection`, `breeding` |
| `trade` | Торговля | `trade_hub` | `trade_hub` (Хаб торговли Площадь), `tavern`, `shop`, `market`, `auction` |
| `combat` | Бои | `battle_hub` | `battle_hub` (Хаб боев Мифмир), `practice`, `pve` (= yard), `pvp`, `boss_dungeon` (**Походы** · данж+рейд, `D-062`), `guild_battle` |
| `guilds` | Гильдии | `guild_hub` | `guild_hub`, `guild` (Моя гильдия), `chat_guild` |
| `ratings` | Рейтинги | `rating_players` | `rating_players` (ПВП), `rating_dungeon`, `rating_raid`, `rating_guilds` |
| `friends` | Друзья | `chat_friends` | `chat_friends` (Список Друзей), `chat_global` (Чаты) |
| `knowledge` | База знаний | `codex` | _(нет)_ |

`formation` — inline перед боем, **не** вкладка Бои.  
Atlas (`armor_sets` / `class_sets` / `equip_cards` / `heroes`) — из кодекса, не primary subtabs.

## Склад

- Route: `gear` · UI: **Склад** (канон) = амбар игрока
- Parent: `character` (Дом Хранителя)
- Не путать: «склад алхимика» / craft «Склад Сырья» — ферма Phase 6, **не** этот route
- Alias: `sklad` → `gear` (legacy stitch paths)
- SL: HUD stub (`D-028` Accepted); бой не считает статы экипа с клиента как SoT

## MVP Beta slice (`D-067`, флаг `feature_flags.mvp_beta = true`)

При активном флаге `mvp_beta` (`D-066` / `FULL-SPEC §1.1`) `#appNav` / `#appSubTabs` режут `NAV` до MVP-среза без изменения Full/SL структуры:

| Primary | Label | Default route | Subtabs (порядок) |
|---|---|---|---|
| `pass` | Боевой пропуск | `pass` | _(нет)_ |
| `character` | Дом Хранителя | `home` | `home` (Персонаж), `collection` (Команды) |
| `trade` | Магазин | `shop` | _(нет)_ |
| `combat` | Бои | `pve` | `practice`, `pve` (Мифмир), `pvp` (Арена: Ranked · Unranked · Friendly) |
| `guilds` | Гильдии | `guild_hub` | `guild_hub`, `guild`, `chat_guild` (`D-108`) |
| `ratings` | Рейтинги | `rating_players` | `rating_players`, `rating_dungeon`, `rating_raid`, `rating_guilds` (`D-108`) |
| `friends` | Друзья | `chat_friends` | `chat_friends` (Друзья), `chat_global` (Общий чат) |
| `knowledge` | База знаний | `codex` | _(нет; только MVP-темы)_ |
| `news` | Новости | `news` (`/news`) | _(нет; Этап 2 / Full roadmap + закреп TG)_ |

Скрытые в MVP маршруты (`farm`, `craft`, `gear`, `trade_hub`, `tavern`, `market`, `auction`, `soon_clan`) перенаправляются в `news`. Guild/rating routes unlocked for Origin dock (`D-108`). Данж/рейд/война гильдий unlocked с Origin «Бои» стр. 2 (`D-116`). Данжи и Рейды: слева выбор, справа расстановка 9, пати «3 по 9 котов» (`D-166`). «Война гильдий» с «Бои» открывает вкладки 3×3 / 6×6 / 9×9 и лобби боя (`D-120`, `D-154`, `D-155`); лобби 3×3 — баннер мификов, как арена без выбора режима (`D-157`); «Выбрать отряд» — сохранённые отряды страницы «Отряд» (`D-158`); на 6×6 и 9×9 добавленный отряд виден классами в слотах, над слотами вкладки игроков и кнопка «Готов» с отсчётом 3 секунды (`D-161`, `D-163`); один игрок ведёт одну команду, места 2 и 3 закрывает напарник или тумблер бота, без них бой не стартует (`D-165`); на 6×6 и 9×9 в лобби расстановка 3×3, после неё доска боя с короткой рукой и мелкими героями (`D-156`); доска 6×6 — арена, доска 9×9 — осада замка (`D-164`); старт боя показывает героев против героев, расстановка соперника зависит от отрядов (`D-162`); лог остаётся на «Гильдии → Война». MVP subtabs Бои (`practice`/`pve`/`pvp`) не расширяем.

**Origin dock (не `#appNav`, `D-108` / `D-117`):** Коты · Отряд · Скрещивание · Бои · **Гильдии** · **Рейтинги** · Лавка · Пасс. Unlocks: `battle_hub` (`D-070`), `breeding` (`D-082`), `guild_hub`+subs / `rating_*` (`D-108`). Full/SL `NAV` primary/subtabs не трогаем (`D-033`).

## Правила правок IA

1. Менять структуру только в `NAV` (+ этот файл + SCREEN-MAP при новых routes) **и только с новым D-0xx** (`D-033` locked).
2. `tabs: []` только у single-route primary (`pass`, `knowledge`).
3. Не возвращать второе меню из вёрстки экрана.
4. Hub: только shared `#appNav` / `#appSubTabs` (`D-029`); Stitch hub-bar / dock не навигируют.
