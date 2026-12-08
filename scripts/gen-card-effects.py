#!/usr/bin/env python3
"""Generate HUD card effect catalog from content/cards + i18n titles.

Output: client/web-hud/public/data/card-effects.json
Run after changing card numbers (D-035+) so overlay text stays SoT-synced.

Icons (baked chrome legend): buff, debuff, x2, crit, pierce, heal, shield.
Emits bilingual title/effect/chips (ru + en) for locale switch.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CARDS = ROOT / "content" / "cards"
I18N = ROOT / "content" / "i18n" / "ru_en.json"
OUT = ROOT / "client" / "web-hud" / "public" / "data" / "card-effects.json"

TARGET = {
    "nearest": "ближайшему врагу",
    "backline": "врагу в тылу",
    "lowest_hp": "врагу с наименьшим HP",
    "ally_lowest_hp": "слабейшему союзнику",
    "ally_all": "всем союзникам",
    "self": "себе",
    "ally": "союзнику",
    "all_enemies": "всем врагам",
    "random_enemy": "случайному врагу",
}
TARGET_EN = {
    "nearest": "the nearest enemy",
    "backline": "a backline enemy",
    "lowest_hp": "the lowest-HP enemy",
    "ally_lowest_hp": "the weakest ally",
    "ally_all": "all allies",
    "self": "yourself",
    "ally": "an ally",
    "all_enemies": "all enemies",
    "random_enemy": "a random enemy",
}
CHIP_ORDER = [
    "Атака",
    "Пробой",
    "Щит",
    "Таунт",
    "Хил",
    "Очищение",
    "Бафф",
    "Дебафф",
    "Тыл",
    "Крит",
    "AoE",
    "Засада",
    "Стелс",
    "Хрупкость",
    "Слабость",
    "Уязвимость",
    "Стан",
    "Кровотечение",
    "Яд",
    "Взъерошить",
]
CHIP_ORDER_EN = [
    "Attack",
    "Pierce",
    "Shield",
    "Taunt",
    "Heal",
    "Cleanse",
    "Buff",
    "Debuff",
    "Backline",
    "Crit",
    "AoE",
    "Ambush",
    "Stealth",
    "Fragile",
    "Weak",
    "Vulnerable",
    "Stun",
    "Bleed",
    "Poison",
    "Ruffle",
]
CHIP = {
    "taunt": "Таунт",
    "pierce": "Пробой",
    "attack": "Атака",
    "shield": "Щит",
    "heal": "Хил",
    "cleanse": "Очищение",
    "buff": "Бафф",
    "debuff": "Дебафф",
    "backline": "Тыл",
    "crit": "Крит",
    "aoe": "AoE",
    "ambush": "Засада",
    "ruffle": "Взъерошить",
    "stealth": "Стелс",
}
CHIP_EN = {
    "taunt": "Taunt",
    "pierce": "Pierce",
    "attack": "Attack",
    "shield": "Shield",
    "heal": "Heal",
    "cleanse": "Cleanse",
    "buff": "Buff",
    "debuff": "Debuff",
    "backline": "Backline",
    "crit": "Crit",
    "aoe": "AoE",
    "ambush": "Ambush",
    "ruffle": "Ruffle",
    "stealth": "Stealth",
}
STATUS = {
    "taunt": "Таунт",
    "fragile": "Хрупкость",
    "weak": "Слабость",
    "stun": "Стан",
    "bleed": "Кровотечение",
    "poison": "Яд",
    "vuln": "Уязвимость",
    "stealth": "Стелс",
    "sleep": "Сон",
}
STATUS_EN = {
    "taunt": "Taunt",
    "fragile": "Fragile",
    "weak": "Weak",
    "stun": "Stun",
    "bleed": "Bleed",
    "poison": "Poison",
    "vuln": "Vulnerable",
    "stealth": "Stealth",
    "sleep": "Sleep",
}
DEBUFF_STATUSES = frozenset({"bleed", "poison", "stun", "weak", "vuln", "fragile", "sleep"})
BUFF_STATUSES = frozenset({"taunt", "stealth", "ruffle", "dodge", "atk_up", "mint", "cleanser"})
ICON_KEYS = ("buff", "debuff", "x2", "crit", "pierce", "heal", "shield")


def fmt(card: dict, *, lang: str) -> tuple[str, list[str], dict[str, bool]]:
    en = lang == "en"
    target = TARGET_EN if en else TARGET
    chip_map = CHIP_EN if en else CHIP
    status_map = STATUS_EN if en else STATUS
    chip_order = CHIP_ORDER_EN if en else CHIP_ORDER

    parts: list[str] = []
    atk = int(card.get("atk") or 0)
    sh = int(card.get("shield") or 0)
    hits = int(card.get("hits") or (1 if atk else 0))
    rule = card.get("targetRule") or "nearest"
    tgt = target.get(rule, rule)
    tags = list(card.get("tags") or [])
    ops = list(card.get("effectOps") or [])

    if atk > 0:
        if en:
            s = f"Deal {atk} damage ×{hits} to {tgt}." if hits > 1 else f"Deal {atk} damage to {tgt}."
            if "pierce" in tags:
                s = s.rstrip(".") + ". Pierce."
        else:
            s = f"Наносит {atk} урона ×{hits} {tgt}." if hits > 1 else f"Наносит {atk} урона {tgt}."
            if "pierce" in tags:
                s = s.rstrip(".") + ". Пробой."
        parts.append(s)

    if sh > 0:
        if en:
            if atk > 0 and rule not in ("self", "ally_lowest_hp", "ally_all", "ally"):
                parts.append(f"Gain {sh} shield.")
            elif rule == "ally_all":
                parts.append(f"Give {sh} shield to all allies.")
            elif rule in ("ally_lowest_hp", "ally"):
                parts.append(f"Give {sh} shield to {tgt}.")
            else:
                parts.append(f"Gain {sh} shield.")
        else:
            if atk > 0 and rule not in ("self", "ally_lowest_hp", "ally_all", "ally"):
                parts.append(f"Даёт {sh} щита себе.")
            elif rule == "ally_all":
                parts.append(f"Даёт {sh} щита всем союзникам.")
            elif rule in ("ally_lowest_hp", "ally"):
                parts.append(f"Даёт {sh} щита {tgt}.")
            else:
                parts.append(f"Даёт {sh} щита себе.")

    for op in ops:
        name = op.get("op")
        if name == "heal":
            amt = op.get("amount", 0)
            if en:
                if op.get("target") == "self":
                    parts.append(f"Restore {amt} HP to yourself.")
                elif rule == "ally_all":
                    parts.append(f"Restore {amt} HP to all allies.")
                else:
                    parts.append(f"Restore {amt} HP to {target.get(rule, 'the target')}.")
            else:
                if op.get("target") == "self":
                    parts.append(f"Восстанавливает {amt} HP себе.")
                elif rule == "ally_all":
                    parts.append(f"Восстанавливает {amt} HP всем союзникам.")
                else:
                    parts.append(f"Восстанавливает {amt} HP {TARGET.get(rule, 'цели')}.")
        elif name == "apply_status":
            st = op.get("status")
            stacks = op.get("stacks", 1)
            label = status_map.get(st, st)
            if st == "taunt":
                parts.append("Taunt." if en else "Таунт.")
            elif st == "weak":
                parts.append(f"{label}" + (f" ×{stacks}." if stacks > 1 else "."))
            elif st in status_map:
                parts.append(f"{label}.")
        elif name == "buff" and op.get("stat") == "atk":
            dur = op.get("duration", 1)
            amt = op.get("amount", 0)
            if en:
                parts.append(f"Buff ATK +{amt} ({dur} turn{'s' if dur != 1 else ''}).")
            else:
                parts.append(f"Бафф ATK +{amt} ({dur} ход.).")

    n_cleanse = sum(1 for o in ops if o.get("op") == "cleanse")
    if n_cleanse == 1:
        parts.append("Cleanse 1 debuff." if en else "Снимает 1 дебафф.")
    elif n_cleanse > 1:
        parts.append(
            f"Cleanse {n_cleanse} debuffs." if en else f"Снимает {n_cleanse} дебаффа."
        )

    effect = " ".join(parts)
    taunt_mark = "Taunt" if en else "Таунт"
    if "taunt" in tags and taunt_mark not in effect:
        effect = (effect + f" {taunt_mark}.").strip()
    effect = effect.replace("..", ".").strip()

    chips: list[str] = []
    for t in tags:
        lab = chip_map.get(t)
        if lab and lab not in chips:
            chips.append(lab)
    for op in ops:
        if op.get("op") == "apply_status":
            lab = status_map.get(op.get("status"))
            if lab and lab not in chips:
                chips.append(lab)
        elif op.get("op") == "heal":
            heal_lab = "Heal" if en else "Хил"
            if heal_lab not in chips:
                chips.append(heal_lab)
        elif op.get("op") == "buff":
            buff_lab = "Buff" if en else "Бафф"
            if buff_lab not in chips:
                chips.append(buff_lab)
        elif op.get("op") == "cleanse":
            clean_lab = "Cleanse" if en else "Очищение"
            if clean_lab not in chips:
                chips.append(clean_lab)
    pierce_lab = "Pierce" if en else "Пробой"
    atk_lab = "Attack" if en else "Атака"
    if pierce_lab in chips and atk_lab in chips:
        chips.remove(atk_lab)
    chips = sorted(chips, key=lambda c: chip_order.index(c) if c in chip_order else 99)

    statuses = [o.get("status") for o in ops if o.get("op") == "apply_status"]
    has_heal = "heal" in tags or any(o.get("op") == "heal" for o in ops)
    has_buff = (
        "buff" in tags
        or any(o.get("op") == "buff" for o in ops)
        or any(s in BUFF_STATUSES for s in statuses)
        or "ruffle" in tags
    )
    has_debuff = "debuff" in tags or any(s in DEBUFF_STATUSES for s in statuses)
    icons = {
        "buff": bool(has_buff),
        "debuff": bool(has_debuff),
        "x2": hits > 1,
        "crit": "crit" in tags,
        "pierce": "pierce" in tags,
        "heal": bool(has_heal),
        "shield": sh > 0 or "shield" in tags,
    }
    icons = {k: icons[k] for k in ICON_KEYS}
    return effect, chips, icons


def main() -> None:
    i18n = json.loads(I18N.read_text(encoding="utf-8"))
    out: dict = {}
    for p in sorted(CARDS.glob("*.json")):
        card = json.loads(p.read_text(encoding="utf-8"))
        cid = card["cardId"]
        nk = card.get("name_key") or f"card.{p.stem}"
        entry = i18n.get(nk) or {}
        title_ru = entry.get("ru") or p.stem
        title_en = entry.get("en") or title_ru
        effect_ru, chips_ru, icons = fmt(card, lang="ru")
        effect_en, chips_en, _ = fmt(card, lang="en")
        out[cid] = {
            "name_key": nk,
            "title_ru": title_ru,
            "title_en": title_en,
            "effect_ru": effect_ru,
            "effect_en": effect_en,
            "chips": chips_ru,
            "chips_en": chips_en,
            "icons": icons,
            "cost": card.get("cost", 1),
            "atk": int(card.get("atk") or 0),
            "hits": int(card.get("hits") or 0),
            "shield": int(card.get("shield") or 0),
        }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT} ({len(out)} cards)")


if __name__ == "__main__":
    main()
