# Kickoff · Mythfel mobile shell (ex-Origin redesign brief)

**Статус:** historical kickoff (`D-069`) · **visual chrome superseded by `D-092`**.  
**Бренд в UI:** Мифиус / Mythfel.  
**Эталон IA:** mobile shell — top bar + dock + home inventory-detail (не копировать чужой pastoral cream UI).  
**Эталон арта существ:** cel `tank-fire-v3`.  
**Палитра chrome:** `--mf-shell-*` ink/ember (`D-092`).

## Два этапа (locked · Andrew)

| Этап | Что делаем | Чего НЕ делаем |
|---|---|---|
| **1 — Mythfel shell** | Mobile HUD: home/inventory, team, adventure/arena (practice·PvE·PvP), shop, pass, fight HUD. Chrome = ink/ember shell. Внутрь — наши cel-арты и имена котов. | Не тащим Stitch desk. Не копируем чужие бренды/арты/цвета pastoral cream. |
| **2 — наше сверху** | News, Codex, Друзья… под уже готовый shell-каркас. | Не откатываемся к старому Mythfel desk. |

> Ранее этап 1 формулировался как «1:1 Origin». Это **отменено** для chrome/палитры (`D-092`). IA dock/home можно сохранять; внешний вид — свой.

## Агентский чеклист

```
Роль: web-hud + art
SSOT: docs/FULL-SPEC.md §1.1 · §0 (не бренд конкурентов)
Скиллы: docs/skills/web-hud-mobile.md · docs/skills/art-cel-mvp.md
D-069 IA · D-092 ink/ember chrome
Шлюз: antifailure 0–7 · ponytail

Цель: Mythfel mobile shell (имена в UI — Мифиус).
  • Top bar: avatar · IGN/level · resource pills · settings
  • Dock: Коты · Скрещивание · Отряд · Бои · Лавка · Пасс
  • Home: name → LARGE hero → thumbs → 2×3 cards → CTA
  • Бои: Practice | Mythmir PvE | PvP
Запрещено: чужие имена/арты/крипта/NFT в UI.
```

Имя файла `mvp-axie-origin-redesign.md` оставлено для старых ссылок; новое содержание — Mythfel shell + `D-092`.
