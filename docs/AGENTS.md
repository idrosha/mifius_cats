# Мифиус / Mythfel — агенты: роли, скиллы, экономия токенов

**Цель:** собрать приложение по `FULL-SPEC.md` без расползания контекста.  
**Бренд (player-facing):** Мифиус: Мифические котики · **код/репо:** Mythfel · в FULL-SPEC ещё встречается «Мифоус» — не плодить третье имя без `design`-задачи.  
**Портативный каталог брифов:** `docs/agents-export.md` (копия для переноса в другой Cursor Project).  
**Правило №1:** агент читает **только** свой § из FULL-SPEC + этот файл (секцию своей роли).  
**Правило №2:** не копировать FULL-SPEC в чат/промпт целиком. Ссылка: `docs/FULL-SPEC.md` §N.  
**Правило №3:** не плодить новые правила/доки без дыры в SSOT. Правки → патч FULL-SPEC.  
**Запуск:** корневой `ЗАПУСК.md`.

Скиллы: `docs/skills/<role>.md`.  
**Ponytail** (lazy senior / минимальный дифф): always-on правило `.cursor/rules/ponytail.mdc` (`D-044`). Не отменяет Mythfel SSOT / шлюз antifailure / роли.  
**Не** подключать остальные marketing skill-паки (`seo` / `brand` / `page-copy` и т.п.), пока задача не про сайт/маркетинг.

---

## Маршрутизатор (Orchestrator)

| | |
|---|---|
| **Делает** | Режет задачу → 1 роль; указывает §; проверяет DoD |
| **Читает** | `AGENTS.md` + оглавление FULL-SPEC (§0–§1, §14) |
| **Не читает** | Каталоги карт, старые v0.1–v0.3 целиком, Axie-вики |
| **Не делает** | Код «за всех», рефактор вне задачи |
| **Скилл** | `docs/skills/orchestrator.md` |

---

## Ростер (только нужные)

### 1. `battle` — симулятор боя
- **Читает:** §2, §3, §7.2–7.3, §8.2, §13 пункты про бой  
- **Пишет:** `mythfel-battle` (Go), card effect DSL, golden replays  
- **Скилл:** `docs/skills/battle.md`  
- **Не трогает:** UI Unity, магазин, гача UI

### 2. `client` — Unity клиент
- **Читает:** §6, §9, §2–§3 (только презентация), §12 UI-часть; §0 платформы/кросс-плей  
- **Пишет:** `mythfel-client` presenter/UI/net stubs (mobile / web / PC·Steam из одного проекта)  
- **Скилл:** `docs/skills/client.md`  
- **Не трогает:** формулу урона на клиенте как source of truth; выдуманные Steamworks/store API без задачи; soft-launch **browser** HUD (это роль `web-hud`)

### 2b. `web-hud` — тонкий browser HUD (soft-launch тест)
- **Читает:** `client/web-hud/`, `docs/nav-ia.md`, prefs UI/Stitch; §6 только как IA  
- **Пишет:** `client/web-hud/**`; smoke-заметки в Project `internal/`  
- **Скилл:** `docs/skills/web-hud.md` · мобилка/APK → `docs/skills/web-hud-mobile.md` (`D-068`/`D-069`: **Origin UI с нуля + Mythfel arts**, не Stitch) · cel MVP art → `docs/skills/art-cel-mvp.md` · полный kickoff редизайна → `docs/prompts/mvp-axie-origin-redesign.md` · design-load → `docs/skills/hud-design-load.md`  
- **Не трогает:** Unity; меню/subtabs IA (`D-025`) без задачи; не поднимает HUD без явной команды Andrew; не делает полный Stitch-реимпорт (роль `stitch`)

### 3. `backend` — Nakama + economy RPC
- **Читает:** §5, §7.5, §8.1, §8.3, §4, §11; §0 кросс-плей  
- **Пишет:** auth, inventory, limits, IAP validate, jars/pity, pass; матчмейкинг **общий пул** (не сегментировать по платформе)  
- **Скилл:** `docs/skills/backend.md`  
- **Не трогает:** VFX, арт

### 4. `liveops` — конфиги
- **Читает:** §7.4, §5, §14  
- **Пишет:** `mythfel-liveops` JSON + schema + CI validate  
- **Скилл:** `docs/skills/liveops.md`

### 5. `content` — карты/части/зелья (данные)
- **Читает:** §2, §10, §7.2–7.3  
- **Пишет:** card/part/potion JSON, name_keys RU/EN  
- **Скилл:** `docs/skills/content.md`  
- **Не балансит** числа без пометки в LiveOps change log

### 6. `qa` — приёмка геймплея
- **Читает:** §1, §13, §11  
- **Пишет:** чеклисты, баг-репорты с seed/replay id  
- **Скилл:** `docs/skills/qa.md`  
- **Не пилит** фичи; pixel/Stitch accept → `qa-ui` (тот же скилл + etalon media)

### 7. `design` — SSOT / locked design docs
- **Читает:** целевые § FULL-SPEC + связанные `docs/*` notes + prefs  
- **Пишет:** патч FULL-SPEC или locked design note; player wiki только как роль `wiki` (бриф в `agents-export.md`)  
- **Скилл:** `docs/skills/design.md`  
- **Не пилит** фичи «заодно»

### 8. `stitch` — промпты Stitch и импорт HTML
- **Читает:** `docs/stitch-*.md`, inventory; нужен **публичный** share / zip (private Google login агент не откроет)  
- **Пишет:** prompt docs и/или импорт в `client/web-hud/`  
- **Скилл:** `docs/skills/stitch.md`  
- **Не** параллелит второй пак на те же экраны; не рестартит HUD без команды

### 9. `merge-ci` — merge ready PR
- **Читает:** PR + CI  
- **Делает:** merge в `main` при зелёном CI (prefs)  
- **Скилл:** `docs/skills/merge-ci.md`  
- **Не** переписывает фичу; один merge-агент на PR

### Опционально (не спавнить на SL без задачи)
| Роль | Когда | Читает |
|---|---|---|
| `clan` | фаза 5 | §4.4, §0 North Star |
| `farm` | фаза 6 | §4.4 ферма/питомник |
| `art` | нужны ассеты / cel MVP | §2 роли/стихии; skill `docs/skills/art-cel-mvp.md` (`D-069`) |
| `marketing` | лендинг/сторы | только бриф, не FULL-SPEC бой |

---

## Как ставить задачу агенту (шаблон)

```
Роль: <battle|client|web-hud|backend|liveops|content|qa|design|stitch|merge-ci>
SSOT: docs/FULL-SPEC.md
Секции: §...
Скилл: docs/skills/<role>.md
  (design-load экранов: + docs/skills/hud-design-load.md; D-025 меню; D-036 phone landscape → MF-145)
Сделать: <1 результат>
Не делать: <границы + anti-overlap из docs/agents-export.md>
DoD: <проверка из §13 или тест>
```

Один агент = один результат. Параллель только по непересекающимся репо/папкам.  
Не спавнить второго HUD/Stitch/wiki worker на ту же тему, пока IDLE-пир ещё владеет задачей.

---

## Анти-waste (обязательно)

1. Не прикладывать скрины/логи &gt;50 строк — путь к файлу.  
2. Не пересказывать SSOT в ответе — только дифф/решение.  
3. Не предлагать крипту, 9 axie-классов, одновременные ходы Classic.  
4. Не расширять скоуп SL (§1 MUST NOT).  
5. Спор правил → патч FULL-SPEC, не «временное исключение» в коде.  
6. Всё вне `docs/FULL-SPEC.md` — не SSOT (архивы в `/agent/artifacts` не читать без нужды).  
7. Кросс-плей locked (§0): не предлагать раздельные PvP-пулы mobile/web/Steam.  
8. Steam = целевой PC-канал; не выдумывать store API в SSOT/коде без отдельной задачи.

---

## Порядок работ для оркестратора

```
Phase1 battle(+content минимальный) 
 → client presenter к бою 
 → backend limits/inventory 
 → liveops schemas 
 → client hub/shop 
 → qa §13 
 → soft launch
```

Не начинать клан-босс/ферму до закрытия Phase 4.

Soft launch: UI mobile-first; матчмейкинг и бой — кросс-платформенные (общий сервер). Steam входит в целевые PC-билды наряду с mobile/web (§0, §14).
