# Kickoff · редизайн MVP с нуля по Axie Infinity Origin

**Статус:** рабочий промпт (`D-069`).  
**Бренд в UI:** Мифиус (не «Axie»).  
**Эталон UI/архитектуры:** Axie Infinity **Origin mobile** — layout, chrome, цвета UI, dock, экраны.  
**Эталон арта существ:** cel `tank-fire-v3`.

## Два этапа (locked · Andrew)

| Этап | Что делаем | Чего НЕ делаем |
|---|---|---|
| **1 — как у Axie** | С нуля собираем mobile игру по архитектуре Origin: home/inventory, team, adventure/arena (наши practice·PvE·PvP), shop, pass-аналог, fight HUD. UI-цвета/chrome = Origin. Внутрь — только наши cel-арты и имена котов. | Не тащим Mythfel Stitch дизайн/цвета/top-tabs. Не пихаем сразу News/Codex/«наши лишние» кнопки. |
| **2 — наше сверху** | Добавляем пункты нашего MVP-меню (News, Codex, Друзья…) и подгоняем их под уже готовый Origin-каркас. | Не откатываемся к старому Mythfel desk. |

**Сейчас агент делает только Этап 1**, пока Andrew явно не скажет «этап 2».

---

## Полный промпт (копипаст · Этап 1)

```
Роль: web-hud + art
SSOT механики: docs/FULL-SPEC.md §1.1 · бой сервер-авторитетен
Скиллы: docs/skills/web-hud-mobile.md · docs/skills/art-cel-mvp.md
Промпт: docs/prompts/mvp-axie-origin-redesign.md
Шлюз: antifailure 0–7 · ponytail · D-069

════════════════════════════════════
ЭТАП 1 ONLY — «как у Axie Origin»
════════════════════════════════════

Цель: создать mobile HUD С НУЛЯ по архитектуре Axie Infinity Origin.
Наш старый дизайн Mythfel/Stitch = НЕ ИСТОЧНИК. Забыть цвета, top-tabs,
12-col desk, metallic cards.

Делаем 1:1 по структуре Origin mobile (имена в UI — Мифиус, не Axie):
  • Top bar: avatar · IGN/level · resource pills · settings
  • Bottom dock (типичный Origin набор, замапленный на наши routes):
      Коты (inventory) · Отряд (team) · Бой (Adventure/Arena sheet) ·
      Лавка (shop) · Пасс (pass)
  • Home / inventory-detail: name banner → LARGE hero center →
      round unit thumbs → 2×3 part cards → CTA into battle
  • Team / collection screen (Origin Team analogue)
  • Battle modes sheet: Practice | Mythmir PvE | PvP
    (= Origin Practice / Adventure / Arena — без их бренда)
  • Live fight: hand bottom, end-turn, cel cutouts; client NOT SoT damage
  • Shop + Pass screens in Origin pastoral chrome

От нас на Этапе 1 берём ТОЛЬКО:
  • имена/лор Мифиус (Рыжик / Барсик / Мурка…)
  • механику FULL-SPEC / stubs (practice · PvE · PvP)
  • НОВЫЕ cel-арты (bible ниже) — не painterly SoT

НЕ делаем на Этапе 1:
  • кнопки «нашего» расширенного меню (News, Codex, Друзья, гильдии…)
  • перенос Mythfel цветов/Stitch layouts
  • копирование Axie IP (бренд, арты, NFT/крипта, классы, blob)

STYLE BIBLE (арт существ/карт/монстров):
Clean mobile-game cel-shaded anthropomorphic cat. Thick even dark-brown outlines,
flat color blocks, two or three hard-edged shadow shapes, no painterly brush,
no fur strands, no photorealism, no chibi, no thin anime lineart, no 3D render.
Large head, adult body, big eyes with white sclera, colored iris and one catchlight.
Rounded cat paws with toe beans, no human fingers. Readable costume shapes.
Solid dark navy background (#0b1220), small ground shadow. Facing right.
Etalon: stitch-assets/cat-heroes/rigs/tank-fire-v3/
Preview: /hero-preview.html?hero=tank-fire-v3

Арт replace in place (список: docs/skills/art-cel-mvp.md inventory):
  3 starters portrait+battle · 18 attack cards · 3 dummies · Mythmir ch1–5 cutouts
  + cache-bust в app.js

UI chrome Origin (не Mythfel):
  pastoral sky/grass · cream panels #fff8ea · amber borders ·
  blue CTA #2f6fd6 · amber secondary · dark text on light

DoD Этапа 1:
  1) Phone 390×844 / APK: Origin topbar+dock; Mythfel #appNav скрыт
  2) Экраны Origin-набора работают на stubs (home/team/fight×3/shop/pass)
  3) Cel-арты на месте, без 404
  4) Никаких «наших доп. кнопок» меню ещё нет — это Этап 2
  5) Smoke + cd client/android-apk && npm run build:apk

Порядок: art cel → Origin shell+home → team → battle lobbies+fight →
shop/pass → APK.
```

---

## Этап 2 (позже · не смешивать с Этапом 1)

```
Только после приёмки Этапа 1 Andrew:

Добавить в уже готовый Origin-каркас пункты нашего MVP-меню:
  News · Codex/База знаний · Друзья (и др. из D-067 mvp_beta),
через overflow «Ещё» / sheet / доп. dock slot.

Подогнать ИХ визуал под Origin (кремовые панели, pills) —
НЕ возвращать Stitch/gold tabs.

DoD: все нужные наши разделы доступны; chrome всё ещё Origin.
```

---

## Оркестратор

| Этап | Роль | Результат |
|---|---|---|
| 1a | `art` | cel 3 героя + 18 карт + dummies + Mythmir cutouts |
| 1b | `web-hud` | чистый Origin shell + home/team/fight/shop/pass |
| 1c | `web-hud` | APK stubs smoke |
| 2 | `web-hud` | наши доп. кнопки меню в Origin-каркас |

Ссылки: `D-069` · `docs/skills/art-cel-mvp.md` · `docs/skills/web-hud-mobile.md`.
