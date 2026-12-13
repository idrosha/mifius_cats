# Промпт · QA целостность: нельзя дублировать / нельзя сделать

Скопируй блок ниже в чат агента. Не чини фичи: роль `qa` только проверяет и пишет баги.

```
Роль: qa
SSOT: docs/FULL-SPEC.md §1 · §1.1 · §3.4–3.6 · §5 · §5.1 · §8.2–8.3 · §12 · §13
Скилл: docs/skills/qa.md
Сделать: прогнать целостность процессов «один раз / без дубля / отказ на запрете»
Не делать: пилить фичи; поднимать HUD без команды Andrew; выдумывать механику вне SSOT
DoD: smoke ниже зелёный ИЛИ каждый FAIL = баг по qa/BUG_TEMPLATE.md с evidence

Шлюз: antifailure 0–7. Код ≠ SSOT. Конфликт: FULL-SPEC > wiki > код.

## 0. Что читать
1. docs/FULL-SPEC.md — только § выше (не весь файл).
2. docs/game-wiki.md — player-facing числа, если спор HUD vs API.
3. Уже есть автотесты: не переписывать с нуля, прогнать.

Исключения, это НЕ баги:
- D-077: MVP HUD может считать 18 shop commons owned (клиентский грант). Экономика SoT — нет.
- D-087: login1–4 QA refill-on-empty. Не-QA при 0 энергии/билетах должны получать отказ.
- D-080: пока sim reject ActionPotion — HUD применяет зелье локально; сервер SoT после включения sim.
- §1.1 MVP MUST NOT: shop-гача, ads, живые ферма/питомник/гильдии/данжи/рейды/таверна/рынок/аукцион = tip/Soon, не live loop.
- Склад gear HUD = stub (D-028), бой не читает клиентский warehouse.

## 1. Общие правила игры (что нельзя)
Запрет считается нарушенным, если повтор того же действия меняет инвентарь/валюту/лимиты/прогресс.

Один раз / идемпотентно:
- Регистрационный грант §5.1: повтор GrantStarterKit / повторный register того же логина / повторный login не выдаёт второй кит и не сбрасывает валюту вверх.
- Tutorial reward §5.1: второй complete не даёт +50 fish / +1 potion_life ещё раз.
- Daily quest claim: второй claim того же questId за день = отказ, fish не растёт.
- Pass finale сезона: второй claim = отказ, второго кота нет.
- IAP transaction_id: повтор того же tx не начисляет yarn/pass ещё раз.
- Dungeon keys seed: повтор seed не стакает ключи.
- Dungeon first-clear: второй clear того же dungeonId не first-clear.
- CreatePvP по matchId: повтор возвращает тот же бой, не второй (D-061 / §8.2).
- Friendly invite: повторный join после matched = отказ.
- Email: тот же адрес на второй аккаунт = отказ.

Уникальность / кап:
- Shop common SKU: второй buy того же templateId не создаёт второго кота и не списывает валюту (HUD toast «Герой уже куплен»).
- Пресет 3v3: 3 разных owned catId; один кот дважды / чужой кот = отказ.
- Отряд HUD: один templateId (и twin starter_*↔shop_*) не занимает два слота.
- Скрещивание demo: один кот не может быть отцом и матерью сразу.
- Зелья в бой: ≤1 каждого potionId (склад может хранить больше) §3.4 / D-052.
- Реплеи: ≤10 последних; тот же battleId не плодит 11-й слот и не должен повторно фармить ranked-награду.
- Pass ACTIVE повторная покупка, пока пасс уже активен: не доливает bowls/tickets второй раз.
- Ранг кота: потолок R8; skip ранга купить нельзя (§5).
- Лимиты дня: free энергия **6** / пасс **10** (`D-087`); server-side; сверх капа = отказ. Стартовый грант §5.1 ещё может отдать bowls=3 до первого UTC refill — проверяй фактический leftover, не только цифру из старого smoke 3/5.

Сервер SoT, клиент не inventорит:
- Награды, pity, IAP grant, pass finale RNG, урон — сервер (§3.6, §8.3).
- Нелегальный card play / ход не своим seat / stun-sleep playable:false — reject (§8.2, §13.5).
- Клиентский dungeon/clear body (fish/rare/mats) не SoT: повторный вызов не должен бесконечно печатать валюту с клиента.
- Shop gacha / open-jar в MVP = 403.
- Ads / rewarded в MVP нет.

Нельзя купить победу: ranked без P2W; potions capped; tavern milk banned in ranked (§5).

## 2. Автопрогон (обязателен)
Из корня репо, ничего не поднимать вручную. Smoke сам спавнит ephemeral web-hud и гасит его.

```
go test ./backend/internal/economy ./battle ./battle/internal/sim ./battle/internal/replay
cd backend && go test ./internal/economy -count=1
node client/web-hud/scripts/smoke-mvp-beta.mjs
node qa/gate/integrity_no_dupe_smoke.mjs
```

`smoke-mvp-beta.mjs` сейчас ждёт liveops `pve_per_day_free === 3`. Если liveops уже **6** (`D-087`) — это drift смока, не баг дубля. Главный автогейт этого промпта = `integrity_no_dupe_smoke.mjs`.

Если есть battle devapi на :8081 — дополнительно:
```
POST /api/battle CreatePvP тот же matchId дважды → один battleId
SubmitAction нелегальная карта / не тот seat → error, state не ломается
```
Нет сервера — SKIP этот пункт, не «поднять потому что надо».

## 3. Ручной HUD (только если сервер уже запущен; иначе SKIP)
Аккаунт: свежий register, не login1–4 (у QA refill маскирует отказ).
1. Магазин: купить кота, купить ещё раз → toast already owned, золото не минус, в ростере один templateId.
2. Квесты: забрать награду, нажать ещё раз → отказ, fish не +второй раз.
3. Пасс: complete финала, ещё раз → отказ, котов не +1.
4. Пресет/Отряд: поставить одного кота в два слота → блок / dedup.
5. Скрещивание: один кот на оба пада → toast «уже выбран».
6. Практика: в лоадаут зелья одного id больше 1 нельзя; в бою второй экземпляр не уходит.
7. PvE: исчерпать дневной кап, старт ещё раз → отказ, не локальный «бесплатный» бой с наградой.
8. Login тем же логином дважды: ростер/fish как после первого, без второго starter kit.

Phone: landscape; portrait = rotate gate. Меню не чинить.

## 4. Отчёт
Таблица: процесс | ожидание | факт | статус PASS/FAIL/SKIP/STUB.
На каждый FAIL: severity, шаги, expected/actual, userId, endpoint или screen, seed/battleId если бой.
Не предлагать фиксы длиннее одной строки владельцу роли (backend / web-hud / battle). Не чинить самому.
Out-of-scope §1 MUST NOT → STUB/future, не баг.

Готово, когда автопрогон выполнен и нет необъяснённых FAIL.
```

## Файлы проверки

| Что | Где |
|---|---|
| Этот промпт | `docs/prompts/qa-integrity-no-dupe.md` |
| Smoke нельзя-дубль | `node qa/gate/integrity_no_dupe_smoke.mjs` |
| MVP DoD smoke (лимиты, quest/finale dup) | `node client/web-hud/scripts/smoke-mvp-beta.mjs` |
| Economy unit | `backend/internal/economy/*_test.go` |
| Illegal play | `battle/golden_test.go` `TestCreatePvP_SharesCore` |
