# Мифиус — игровая вики (правила и механики)

**Статус:** LOCKED draft для MF-59 (Andrew) · бренд **Мифиус: Мифические котики**  
**SSOT ядра боя/скоупа:** `docs/FULL-SPEC.md` · эта вики = единый player-facing свод чисел и петель  
**Крипта / NFT / blockchain:** **запрещены** (бренд + prefs). «Мифиус»-монета = **внутриигровой soft currency**.

---

## Оглавление

1. [Скиллы и пассивы 12 героев](#1-скиллы-и-пассивы-12-героев) · [§1.0 портреты](#10-портреты-героев-batch-1) · [§1.4 арты карт batch 1–5](#14-арты-карт-атак-batch-1-5)
2. [Двор — добыча ресурсов](#2-двор--добыча-ресурсов)
3. [HP по классам](#3-hp-по-классам)
4. [Атака и бой](#4-атака-и-бой) · [§4.2 боевые баночки](#42-боевые-баночки-pve--pvp)
5. [Уровни и статы](#5-уровни-и-статы)
6. [Алхимия и крафт](#6-алхимия-и-крафт)
7. [Скрещивание](#7-скрещивание)
8. [Экономика — таблицы](#8-экономика--таблицы)
9. [PvP 3v3 Колизей](#9-pvp-3v3-колизей)
9b. [Походы и война гильдий](#9b-походы-и-война-гильдий)
10. [Мем-коин «Мифиус»](#10-мем-коин-мифиус)
11. [Закреплённые prefs (кратко)](#11-закреплённые-prefs-кратко)
12. [Ссылки](#12-ссылки)

---

## 1. Скиллы и пассивы 12 героев

Источник вариантов: `docs/class-variants-balance.md` / shop 6×2.  
Части: **глаза / уши / морда / убор / спина / хвост** = по 1 активной карте → колода **N=6** (12 героев × 6 = **72** shop attack cards).  
Статусы MVP: `stun`, `poison`, `bleed`, `sleep`, `weak`, `vuln`, `fragile`, `taunt`, `stealth`, `ruffle`, `mint`, `cleanser` (FULL-SPEC §3.5).

### 1.0 Портреты героев (batch 1)

Полноростовые портреты: `docs/cat-heroes/` (HUD: `/stitch-assets/cat-heroes/`). На всех вкладках котик без фона (`D-115`).  
Экраны: **Кодекс героев** (`heroes`), **Коллекция** (`collection`), **Персонаж** (`/hero` · `home`).

| # | Герой | templateId | Файл | Статус |
|---|---|---|---|---|
| 1 | Танк A «Щит-утёс» | `shop_tank_stone_a` | [`tank-a.png`](cat-heroes/tank-a.png) | ready — щит-лев + булава |
| 2 | Танк B «Пробой» | `shop_tank_stone_b` | [`tank-b.png`](cat-heroes/tank-b.png) | ready — molten hammer+щит |
| 3 | Боец A «Парные когти» | `shop_fighter_fire_a` | [`fighter-a.png`](cat-heroes/fighter-a.png) | ready |
| 4 | Боец B «Двуручный» | `shop_fighter_fire_b` | [`fighter-b.png`](cat-heroes/fighter-b.png) | ready |
| 5 | Ассасин A «Тень» | `shop_assassin_bolt_a` | [`assassin-a.png`](cat-heroes/assassin-a.png) | ready |
| 6 | Ассасин B «Охотник тыла» | `shop_assassin_bolt_b` | [`assassin-b.png`](cat-heroes/assassin-b.png) | ready — сиам, bolt-кинжалы |
| 7 | Стрелок A «Охотник» | `shop_ranger_grass_a` | [`ranger-a.png`](cat-heroes/ranger-a.png) | ready — рысь, зелёный лук |
| 8 | Стрелок B «Град стрел» | `shop_ranger_grass_b` | [`ranger-b.png`](cat-heroes/ranger-b.png) | ready — леопард, AoE-лук |
| 9 | Маг A «Огонь» | `shop_mage_fire_a` | [`mage-a.png`](cat-heroes/mage-a.png) | ready |
| 10 | Маг B «Лёд» | `shop_mage_ice_b` | [`mage-b.png`](cat-heroes/mage-b.png) | ready |
| 11 | Саппорт A «Чистый родник» | `shop_support_water_a` | [`support-a.png`](cat-heroes/support-a.png) | ready — вода/heal |
| 12 | Саппорт B «Прилив силы» | `shop_support_water_b` | [`support-b.png`](cat-heroes/support-b.png) | ready — sun/buff |

![Щит-утёс](cat-heroes/tank-a.png)
![Пробой](cat-heroes/tank-b.png)
![Парные когти](cat-heroes/fighter-a.png)
![Двуручный](cat-heroes/fighter-b.png)
![Тень](cat-heroes/assassin-a.png)
![Охотник тыла](cat-heroes/assassin-b.png)
![Охотник](cat-heroes/ranger-a.png)
![Град стрел](cat-heroes/ranger-b.png)
![Огонь](cat-heroes/mage-a.png)
![Лёд](cat-heroes/mage-b.png)
![Чистый родник](cat-heroes/support-a.png)
![Прилив силы](cat-heroes/support-b.png)

### 1.1 Общая сетка

Глаза / уши = **активные карты** (N=6, D-026), не пассивы.

| # | Герой | Роль / стиль | Глаза (карта) | Уши (карта) | Карточный кит (кратко) |
|---|---|---|---|---|---|
| 1 | **Танк A** «Щит-утёс» | tank · hard-def | **Каменный взор** — self shield 6 | **Уши валуна** — ally shield 4 | shield + taunt + bash/poke (`D-035`) |
| 2 | **Танк B** «Пробой» | tank · pierce | **Трещина взора** — atk 5 pierce · fragile 1 | **Чуткость бреши** — atk 5 pierce | pierce/fragile; backline pierce cost 1 (`D-035`) |
| 3 | **Боец A** «Парные когти» | fighter · dual+crit | **Искрящий взгляд** — atk 3 ×2 · bleed 2 | **Боевой слух** — atk 4 crit · bleed 1 · ruffle | dual wield + crit; cost 1–2 |
| 4 | **Боец B** «Двуручный» | fighter · two-hand | **Яростный взор** — atk 8 · bleed 2 | **Рёв стали** — atk 5 · fragile 1 · bleed 1 | heavy single (7–11); 1 backline smash; Молот жара cost 2 |
| 5 | **Ассасин A** «Тень» | assassin · stealth+crit | **Глаза мглы** — atk 3 · stun 1 | **Шёпот ветра** — atk 4 · poison 2 | crit + stealth evade |
| 6 | **Ассасин B** «Охотник тыла» | assassin · backline | **Прицел в спину** — backline atk 4 crit · poison 2 | **Слух поддержки** — backline atk 3 · stun 1 | all backline + crit |
| 7 | **Стрелок A** «Охотник» | ranger · lowest_hp | **Глаз добычи** — lowest_hp atk 4 ambush · weak 1 | **Уши засады** — nearest atk 4 ambush · bleed 2 | hunter any-target + crit |
| 8 | **Стрелок B** «Град стрел» | ranger · AoE | **Широкий взор** — all_enemies atk 2 · weak 1 | **Дальний слух** — lowest_hp atk 4 · bleed 1 | heavy arrows `all_enemies` (art gem 1) |
| 9 | **Маг A** «Огонь» | mage · fire AoE | **Пламенный зрачок** — atk 4 · vuln 1 | **Треск искр** — atk 3 crit · weak 1 | fire AoE + crit + debuff |
| 10 | **Маг B** «Лёд» | mage · ice control | **Ледяной взор** — atk 3 · stun 1 (cost 2) | **Холодный слух** — atk 3 · weak 2 | ice AoE; freeze=`stun`1 + weak |
| 11 | **Саппорт A** «Чистый родник» | support · heal/cleanse | **Целительный взгляд** — heal 5 ally_lowest_hp | **Уши очищения** — heal 3 · cleanse | heal + cleanse + 1 smite (`D-035`) |
| 12 | **Саппорт B** «Прилив силы» | support · heal/buff | **Вдохновляющий взор** — ATK buff +2 / 3 хода | **Шёпот слабости** — atk 3 · weak 2 | heal + buff + finish lowest_hp (`D-035`) |

Числа карт — playable (FULL-SPEC / content); имена LOCKED для вики.

### 1.2 Хвостовые пассивы мификов (заготовка)

Мифик (`rarity: mythic`, nursery) несёт **N=6** сильнейшие карты родителей (Phase 6). Предустановки по роли мифика:

| Роль мифика | Id пассива хвоста | Эффект |
|---|---|---|
| tank | `mythic_tail_aegis` | 1/бой: при падении <30% HP — щит 20% maxHP + `taunt` 1 |
| fighter | `mythic_tail_cleave` | Крит: splash 25% hit ближайшему врагу (не полный AoE) |
| assassin | `mythic_tail_venom` | Крит в тыл: `poison` 3 хода |
| ranger | `mythic_tail_mark` | Раз в 2 хода: пометить цель — союзники +10% vs неё |
| mage | `mythic_tail_echo` | После AoE: 30% шанс повторить 50% урона по самой раненой |
| support | `mythic_tail_tide` | После хила: снять `stun` **или** `sleep` с цели (1/ход) |

Смешанная роль мифика (resolve Phase 6): берётся пассив **доминирующей** роли родителей; tie → tank > fighter > assassin > ranger > mage > support.

### 1.3 Статусы (шпаргалка)

| Статус | Суть | В бою на карточке |
|---|---|---|
| `stun` / freeze | Пропуск действия 1 ход | Иконка + ходы; карты юнита серые / неактивны |
| `poison` / `bleed` | DoT в конце раунда | Иконка дебаффа (видят все) |
| `sleep` | Как stun; сбивается уроном | Как стан; сброс при уроне |
| `weak` / `vuln` | −ATK / +входящий урон | Иконка дебаффа |
| `fragile` | Урон игнорит shield (с `pierce`) | Иконка дебаффа |
| `taunt` / `stealth` | Принуд. цель / скрытие от nearest | Иконка баффа (видят все) |
| `ruffle` → claw | 10 стаков → Claw Mode (FULL-SPEC §3.4) | Иконка + стаки |
| `mint` / `cleanser` | Самоочищение / блок 1 дебаффа | Иконка баффа; при снятии — вспышка «−» |
| `shield` (не статус) | Временный щит от карт танка | **Отдельная синяя шкала** рядом с HP; в PvP враг шкалу не видит (`D-032`) |

**Смерть:** портрет затемняется, поверх красный текст в стиле fatality: котик → **«котик отдыхает»**; манекен → **«манекен отдыхает»**; монстр PvE/данжа/рейда → **«пёс / волк / зомби / призрак отдыхает»** по фракции (`D-041`).  
**Очищение (support cleanse):** все видят, какие дебаффы сняты (сервер шлёт `events` `statusOp:clear`).

### 1.4 Арты карт атак (batch 1–5)

Каталог файлов: `docs/attack-cards/` (в Project store зеркало: `media/attack-cards/`).  
Папка на героя; имя файла = `attack_{templateId}_{part}.png`.

| # | Герой | templateId | Папка | Есть арт |
|---|---|---|---|---|
| 1 | Танк A «Щит-утёс» | `shop_tank_stone_a` | [`01-tank-a-shit-utes`](attack-cards/01-tank-a-shit-utes/) | muzzle · headwear · back · tail |
| 2 | Танк B «Пробой» | `shop_tank_stone_b` | [`02-tank-b-proboy`](attack-cards/02-tank-b-proboy/) | muzzle · headwear · back · tail |
| 3 | Боец A «Парные когти» | `shop_fighter_fire_a` | [`03-fighter-a-parnye-kogti`](attack-cards/03-fighter-a-parnye-kogti/) | muzzle · headwear · back · tail |
| 4 | Боец B «Двуручный» | `shop_fighter_fire_b` | [`04-fighter-b-dvuruchnyy`](attack-cards/04-fighter-b-dvuruchnyy/) | eyes · ears · muzzle · headwear · back · tail |
| 5 | Ассасин A «Тень» | `shop_assassin_bolt_a` | [`05-assassin-a-ten`](attack-cards/05-assassin-a-ten/) | eyes · ears · muzzle · headwear · back · tail |
| 6 | Ассасин B «Охотник тыла» | `shop_assassin_bolt_b` | [`06-assassin-b-ohotnik-tyla`](attack-cards/06-assassin-b-ohotnik-tyla/) | eyes · ears · muzzle · headwear · back · tail |
| 7 | Стрелок A «Охотник» | `shop_ranger_grass_a` | [`07-ranger-a-ohotnik`](attack-cards/07-ranger-a-ohotnik/) | eyes · ears · muzzle · headwear · back · tail |
| 8 | Стрелок B «Град стрел» | `shop_ranger_grass_b` | [`08-ranger-b-grad-strel`](attack-cards/08-ranger-b-grad-strel/) | eyes · ears · muzzle · headwear · back · tail |
| 9 | Маг A «Огонь» | `shop_mage_fire_a` | [`09-mage-a-ogon`](attack-cards/09-mage-a-ogon/) | eyes · ears · muzzle · headwear · back · tail |
| 10 | Маг B «Лёд» | `shop_mage_ice_b` | [`10-mage-b-led`](attack-cards/10-mage-b-led/) | eyes · ears · muzzle · headwear · back · tail |
| 11 | Саппорт A «Чистый родник» | `shop_support_water_a` | [`11-support-a-chistyy-rodnik`](attack-cards/11-support-a-chistyy-rodnik/) | eyes · ears · muzzle · headwear · back · tail |
| 12 | Саппорт B «Прилив силы» | `shop_support_water_b` | [`12-support-b-priliv-sily`](attack-cards/12-support-b-priliv-sily/) | eyes · ears · muzzle · headwear · back · tail |

**Аудит N=6:** у всех 12 героев кит **6 карт** в content/battle. Арт **72/72** (gaps6: Танк A/B + Боец A eyes/ears).

Текст на артах = playable numbers (масштаб HP §3). Eyes/ears → active: `docs/stitch-prompts-eyes-ears-active.md` (LOCKED via D-026 / FULL-SPEC §2.3).

#### Танк A «Щит-утёс»

Playable SoT = content (`D-035`); арт может показывать старые цифры.

| Part | Карта | cost | Эффект (playable) |
|---|---|---|---|
| eyes | Каменный взор | 1 | self shield **6** |
| ears | Уши валуна | 1 | ally shield **4** |
| muzzle | Каменный оскал | 1 | shield 8 · таунт 2 |
| headwear | Галька-шлем | 1 | shield **8** |
| back | Щит-валун | 1 | **atk 4 + shield 5** nearest · таунт *(bash)* |
| tail | Хвост-утёс | 1 | **atk 6** nearest · хрупкость 1 |

![Каменный взор](attack-cards/01-tank-a-shit-utes/attack_shop_tank_stone_a_eyes.png)

![Уши валуна](attack-cards/01-tank-a-shit-utes/attack_shop_tank_stone_a_ears.png)

![Каменный оскал](attack-cards/01-tank-a-shit-utes/attack_shop_tank_stone_a_muzzle.png)

![Галька-шлем](attack-cards/01-tank-a-shit-utes/attack_shop_tank_stone_a_headwear.png)

![Щит-валун](attack-cards/01-tank-a-shit-utes/attack_shop_tank_stone_a_back.png)

![Хвост-утёс](attack-cards/01-tank-a-shit-utes/attack_shop_tank_stone_a_tail.png)

#### Танк B «Пробой»

Playable SoT = content (`D-035`); арт может показывать старые цифры.

| Part | Карта | cost | Эффект (playable) |
|---|---|---|---|
| eyes | Трещина взора | 1 | **atk 5** nearest · пробой · хрупкость 1 |
| ears | Чуткость бреши | 1 | atk 5 nearest · пробой |
| muzzle | Пробой когтем | 1 | atk 5 nearest · хрупкость 2 · пробой |
| headwear | Щит-осколок | 1 | shield **5** · таунт 2 |
| back | Бронелом | 1 | **atk 7** nearest · пробой |
| tail | Хвост-пробой | **1** | atk 5 тыл · пробой · хрупкость 1 |

![Трещина взора](attack-cards/02-tank-b-proboy/attack_shop_tank_stone_b_eyes.png)

![Чуткость бреши](attack-cards/02-tank-b-proboy/attack_shop_tank_stone_b_ears.png)

![Пробой когтем](attack-cards/02-tank-b-proboy/attack_shop_tank_stone_b_muzzle.png)

![Щит-осколок](attack-cards/02-tank-b-proboy/attack_shop_tank_stone_b_headwear.png)

![Бронелом](attack-cards/02-tank-b-proboy/attack_shop_tank_stone_b_back.png)

![Хвост-пробой](attack-cards/02-tank-b-proboy/attack_shop_tank_stone_b_tail.png)

#### Боец A «Парные когти»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Искрящий взгляд | 1 | 3 ×2 · кровотечение 2 *(gaps6)* |
| ears | Боевой слух | 1 | 4 nearest · крит · кровотечение 1 · взъерошить *(gaps6)* |
| muzzle | Парный укус | 1 | 3 ×2 · крит · взъерошить |
| headwear | Искры-когти | 1 | 3 ×2 · взъерошить |
| back | Критовсечь | 1 | 4 nearest · крит · взъерошить |
| tail | Двойной хлыст | 1 | 3 ×2 тыл · крит |

![Искрящий взгляд](attack-cards/03-fighter-a-parnye-kogti/attack_shop_fighter_fire_a_eyes.png)

![Боевой слух](attack-cards/03-fighter-a-parnye-kogti/attack_shop_fighter_fire_a_ears.png)

![Парный укус](attack-cards/03-fighter-a-parnye-kogti/attack_shop_fighter_fire_a_muzzle.png)

![Искры-когти](attack-cards/03-fighter-a-parnye-kogti/attack_shop_fighter_fire_a_headwear.png)

![Критовсечь](attack-cards/03-fighter-a-parnye-kogti/attack_shop_fighter_fire_a_back.png)

![Двойной хлыст](attack-cards/03-fighter-a-parnye-kogti/attack_shop_fighter_fire_a_tail.png)

#### Боец B «Двуручный»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Яростный взор | 1 | 8 nearest · кровотечение 2 · Порез |
| ears | Рёв стали | 1 | 5 nearest · хрупкость 1 · кровотечение 1 · Увечье/Порез |
| muzzle | Двуручный удар | 1 | 9 nearest · взъерошить *(batch 4)* |
| headwear | Тяжёлый оскал | 1 | 7 nearest · взъерошить ×2 *(batch 4)* |
| back | Молот жара | 2 | 11 nearest *(batch 4)* |
| tail | Тяжёлый хлыст | 1 | 8 тыл · взъерошить *(batch 4)* |

![Яростный взор](attack-cards/04-fighter-b-dvuruchnyy/attack_shop_fighter_fire_b_eyes.png)

![Рёв стали](attack-cards/04-fighter-b-dvuruchnyy/attack_shop_fighter_fire_b_ears.png)

![Двуручный удар](attack-cards/04-fighter-b-dvuruchnyy/attack_shop_fighter_fire_b_muzzle.png)

![Тяжёлый оскал](attack-cards/04-fighter-b-dvuruchnyy/attack_shop_fighter_fire_b_headwear.png)

![Молот жара](attack-cards/04-fighter-b-dvuruchnyy/attack_shop_fighter_fire_b_back.png)

![Тяжёлый хлыст](attack-cards/04-fighter-b-dvuruchnyy/attack_shop_fighter_fire_b_tail.png)

#### Ассасин A «Тень»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Глаза мглы | 1 | 3 nearest · стан 1 |
| ears | Шёпот ветра | 1 | 4 nearest · яд 2 |
| muzzle | Теневой укус | 1 | 3 nearest · крит *(batch 4)* |
| headwear | Ускользнуть | 1 | стелс 1 на себя *(batch 4)* |
| back | Крит из тени | 1 | 6 nearest · крит *(batch 4)* |
| tail | Исчезновение | 2 | 5 nearest · крит · стелс 1 *(batch 4)* |

![Глаза мглы](attack-cards/05-assassin-a-ten/attack_shop_assassin_bolt_a_eyes.png)

![Шёпот ветра](attack-cards/05-assassin-a-ten/attack_shop_assassin_bolt_a_ears.png)

![Теневой укус](attack-cards/05-assassin-a-ten/attack_shop_assassin_bolt_a_muzzle.png)

![Ускользнуть](attack-cards/05-assassin-a-ten/attack_shop_assassin_bolt_a_headwear.png)

![Крит из тени](attack-cards/05-assassin-a-ten/attack_shop_assassin_bolt_a_back.png)

![Исчезновение](attack-cards/05-assassin-a-ten/attack_shop_assassin_bolt_a_tail.png)

#### Ассасин B «Охотник тыла»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Прицел в спину | 1 | 4 тыл · крит · яд 2 |
| ears | Слух поддержки | 1 | 3 тыл · стан 1 |
| muzzle | Укол в тыл | 1 | 5 тыл · крит *(batch 4)* |
| headwear | Тихий разряд | 1 | 4 тыл · крит *(batch 4)* |
| back | Пронзить тыл | 1 | 6 тыл *(batch 4)* |
| tail | Казнь сзади | 2 | 7 тыл · крит *(batch 4)* |

![Прицел в спину](attack-cards/06-assassin-b-ohotnik-tyla/attack_shop_assassin_bolt_b_eyes.png)

![Слух поддержки](attack-cards/06-assassin-b-ohotnik-tyla/attack_shop_assassin_bolt_b_ears.png)

![Укол в тыл](attack-cards/06-assassin-b-ohotnik-tyla/attack_shop_assassin_bolt_b_muzzle.png)

![Тихий разряд](attack-cards/06-assassin-b-ohotnik-tyla/attack_shop_assassin_bolt_b_headwear.png)

![Пронзить тыл](attack-cards/06-assassin-b-ohotnik-tyla/attack_shop_assassin_bolt_b_back.png)

![Казнь сзади](attack-cards/06-assassin-b-ohotnik-tyla/attack_shop_assassin_bolt_b_tail.png)

#### Стрелок A «Охотник»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Глаз добычи | 1 | 4 lowest_hp · засада · слабость 1 |
| ears | Уши засады | 1 | 4 nearest · засада · кровотечение 2 · Порез |
| muzzle | Метка охотника | 1 | 6 lowest_hp · засада · крит *(batch 3)* |
| headwear | Прицельный укус | 1 | 5 lowest_hp · засада *(batch 3)* |
| back | Стрела в тыл | 1 | 5 тыл *(batch 3)* |
| tail | Крит-засада | 1 | 6 nearest · засада · крит *(batch 3)* |

![Глаз добычи](attack-cards/07-ranger-a-ohotnik/attack_shop_ranger_grass_a_eyes.png)

![Уши засады](attack-cards/07-ranger-a-ohotnik/attack_shop_ranger_grass_a_ears.png)

![Метка охотника](attack-cards/07-ranger-a-ohotnik/attack_shop_ranger_grass_a_muzzle.png)

![Прицельный укус](attack-cards/07-ranger-a-ohotnik/attack_shop_ranger_grass_a_headwear.png)

![Стрела в тыл](attack-cards/07-ranger-a-ohotnik/attack_shop_ranger_grass_a_back.png)

![Крит-засада](attack-cards/07-ranger-a-ohotnik/attack_shop_ranger_grass_a_tail.png)

#### Стрелок B «Град стрел»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Широкий взор | 1 | 2 всем · слабость 1 · AoE *(batch 2)* |
| ears | Дальний слух | 1 | 4 lowest_hp · кровотечение 1 · Порез *(batch 2)* |
| muzzle | Град стрел | 1 | 4 всем · засада · AoE |
| headwear | Тяжёлые стрелы | 1 | 3 всем · AoE |
| back | Метка слабого | 1 | 5 lowest_hp · засада |
| tail | Залп по площади | 1 | 4 всем · засада · тыл |

![Широкий взор](attack-cards/08-ranger-b-grad-strel/attack_shop_ranger_grass_b_eyes.png)

![Дальний слух](attack-cards/08-ranger-b-grad-strel/attack_shop_ranger_grass_b_ears.png)

![Град стрел](attack-cards/08-ranger-b-grad-strel/attack_shop_ranger_grass_b_muzzle.png)

![Тяжёлые стрелы](attack-cards/08-ranger-b-grad-strel/attack_shop_ranger_grass_b_headwear.png)

![Метка слабого](attack-cards/08-ranger-b-grad-strel/attack_shop_ranger_grass_b_back.png)

![Залп по площади](attack-cards/08-ranger-b-grad-strel/attack_shop_ranger_grass_b_tail.png)

#### Маг A «Огонь»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Пламенный зрачок | 1 | 4 nearest · уязвимость 1 |
| ears | Треск искр | 1 | 5 nearest · крит · слабость 1 |
| muzzle | Огненный круг | 1 | 3 всем · слабость 1 · AoE *(batch 5)* |
| headwear | Искра-крит | 1 | 4 nearest · крит |
| back | Волна жара | 1 | 3 всем · крит · AoE |
| tail | Ожог тыла | 1 | 5 тыл · уязвимость 1 |

![Пламенный зрачок](attack-cards/09-mage-a-ogon/attack_shop_mage_fire_a_eyes.png)

![Треск искр](attack-cards/09-mage-a-ogon/attack_shop_mage_fire_a_ears.png)

![Огненный круг](attack-cards/09-mage-a-ogon/attack_shop_mage_fire_a_muzzle.png)

![Искра-крит](attack-cards/09-mage-a-ogon/attack_shop_mage_fire_a_headwear.png)

![Волна жара](attack-cards/09-mage-a-ogon/attack_shop_mage_fire_a_back.png)

![Ожог тыла](attack-cards/09-mage-a-ogon/attack_shop_mage_fire_a_tail.png)

#### Маг B «Лёд»

| Part | Карта | cost | Эффект на арте |
|---|---|---|---|
| eyes | Ледяной взор | 2 | 5 nearest · стан 1 *(batch 3)* |
| ears | Холодный слух | 1 | 5 nearest · слабость 2 *(batch 3)* |
| muzzle | Ледяная буря | 1 | 3 всем · AoE |
| headwear | Морозный укус | 1 | 4 nearest · стан 1 |
| back | Холодный фронт | 1 | 3 всем · AoE |
| tail | Заморозка тыла | 1 | 4 тыл · слабость 1 |

![Ледяной взор](attack-cards/10-mage-b-led/attack_shop_mage_ice_b_eyes.png)

![Холодный слух](attack-cards/10-mage-b-led/attack_shop_mage_ice_b_ears.png)

![Ледяная буря](attack-cards/10-mage-b-led/attack_shop_mage_ice_b_muzzle.png)

![Морозный укус](attack-cards/10-mage-b-led/attack_shop_mage_ice_b_headwear.png)

![Холодный фронт](attack-cards/10-mage-b-led/attack_shop_mage_ice_b_back.png)

![Заморозка тыла](attack-cards/10-mage-b-led/attack_shop_mage_ice_b_tail.png)

#### Саппорт A «Чистый родник»

Playable SoT = content (`D-035`); арт может показывать старые цифры. 5/6 — heal; `tail` — smite.

| Part | Карта | cost | Эффект (playable) |
|---|---|---|---|
| eyes | Целительный взгляд | 1 | heal **5** ally_lowest_hp |
| ears | Уши очищения | 1 | heal 3 ally_lowest_hp · очищение ×2 |
| muzzle | Капля жизни | 1 | heal **4** слабейшему союзнику |
| headwear | Чистый родник | 1 | heal 4 · снимает 1 дебафф |
| back | Волна опеки | 2 | heal **2** всем союзникам |
| tail | Очищение | 1 | **atk 4** nearest · heal 2 self *(smite)* |

![Целительный взгляд](attack-cards/11-support-a-chistyy-rodnik/attack_shop_support_water_a_eyes.png)

![Уши очищения](attack-cards/11-support-a-chistyy-rodnik/attack_shop_support_water_a_ears.png)

![Капля жизни](attack-cards/11-support-a-chistyy-rodnik/attack_shop_support_water_a_muzzle.png)

![Чистый родник](attack-cards/11-support-a-chistyy-rodnik/attack_shop_support_water_a_headwear.png)

![Волна опеки](attack-cards/11-support-a-chistyy-rodnik/attack_shop_support_water_a_back.png)

![Очищение](attack-cards/11-support-a-chistyy-rodnik/attack_shop_support_water_a_tail.png)

#### Саппорт B «Прилив силы»

Playable SoT = content (`D-035`); арт может показывать старые цифры.

| Part | Карта | cost | Эффект (playable) |
|---|---|---|---|
| eyes | Вдохновляющий взор | 1 | ATK +2 союзнику на 3 хода |
| ears | Шёпот слабости | 1 | **atk 3** nearest · слабость 2 |
| muzzle | Лёгкий хил | 1 | heal **3** раненому союзнику |
| headwear | Боевой настрой | 1 | ATK +2 союзнику на 2 хода |
| back | Прилив силы | 2 | heal **2** всем · щит 2 · бафф ATK +1 |
| tail | Ослабить врага | 1 | **atk 5** · lowest_hp · слабость 1 *(finish)* |

![Вдохновляющий взор](attack-cards/12-support-b-priliv-sily/attack_shop_support_water_b_eyes.png)

![Шёпот слабости](attack-cards/12-support-b-priliv-sily/attack_shop_support_water_b_ears.png)

![Лёгкий хил](attack-cards/12-support-b-priliv-sily/attack_shop_support_water_b_muzzle.png)

![Боевой настрой](attack-cards/12-support-b-priliv-sily/attack_shop_support_water_b_headwear.png)

![Прилив силы](attack-cards/12-support-b-priliv-sily/attack_shop_support_water_b_back.png)

![Ослабить врага](attack-cards/12-support-b-priliv-sily/attack_shop_support_water_b_tail.png)

---

## 2. Двор — добыча ресурсов

**Анти-затоваривание (LOCKED числа day-1):** дневные минимумы сбора на активного игрока (сервер soft-cap выше; free без пасса не фармит бесконечно).

| Ресурс | Дневной min (гарант при визите) | Зачем |
|---|---|---|
| Дерево | **2–3** | крафт / кузня |
| Железо | **2** | кузня / tools repair |
| Овощи | **~1 ведро** | 1 зелье «еда»-линейки |
| Фрукты | **~1 ведро** | 1 зелье |
| Травы | **~1 ведро** | 1 зелье / алхимия |
| Рыба (hunger кота) | **3 / день** | сытость ферм-котов / питомца |

Правила двора:

1. **Износ инструментов** — лопата / топор / кирка: полный износ **~1 неделя** активного использования (≈7 дней тиков); ремонт на Рынке или scrap. Иконки склада: `/barn-icons/tool-shovel.png` · `tool-axe.png` · `tool-pick.png` (+ удочка `tool-rod.png` для заводи).
2. **Внешние культуры** (сад/поле вне укрытия) — могут быть **убиты** ивентом/погодой (LiveOps); не оставлять без сбора.
3. **Порча** — несобранный урожай портится за **~2 дня**.
4. Зоны: грядки · сад · рыбная заводя · лесопилка · рудник · карьер · кузня · склад алхимика (FULL-SPEC §4.4).
5. Pass ACTIVE → autofarm toggles (семена/bait/tools с Рынка) — FULL-SPEC §5.
6. Soft launch: HUD stub / tip; live loop = Phase 6. Каталог иконок сырья/tools на Складе: `client/web-hud/design/stitch-ref/home-keeper/sklad/DESIGN.md` (MF-153) — арт OK, live farm UI нет.

---

## 3. HP по классам

База **уровня 1**, без брони (LOCKED вики). Танк = якорь **50**; далее лестница вниз.  
Масштаб **один** с картами: ATK / shield / heal = те же единицы, что HP (не «поинты» с множителем).  
Типичный удар shop-кита (`D-071`): cost-1 ≈ **8–12** (mean ~10), cost-2 ≈ **12–14**, multi-hit суммарно ~10; heal/shield в том же банде.  
Цель длины боя 3v3: **≤5 мин** (обычно ~3.5–4.5 мин / 4–5 раундов при ходе ~20–25 с).

| Класс | Base HP | Доля от танка |
|---|---|---|
| **tank** | **50** | 100% |
| **fighter** | **43** | 85% |
| **assassin** | **38** | 75% |
| **ranger** | **35** | 70% |
| **mage** | **30** | 60% |
| **support** | **28** | 55% |

Стартер (tank + fighter + support) ≈ **121** HP суммарно.  
Вариант B внутри класса: ±5% HP (танк B ≈ **48**, саппорт B ≈ **29**) — LiveOps.  
Рост HP от ранга — §5 (плоские +10/+20 были под старый якорь 1000; под масштаб 50 нужен отдельный LiveOps-ретьюн).  
Экип (броня → DEF/HP, оружие → ATK): скромные плоские плюсы; полный сет брони R1 ≈ **+6 DEF / +8 HP**, оружие класса ≈ **+2…+4 ATK** (не перекрывает карточный hit ~10, `D-071`).

---

## 4. Атака и бой

Одно ядро PvP/PvE (prefs). Формация критична: **танк → боец → стрелок → саппорт** (lane 0 фронт → lane 2 тыл; в середине также ассасин, в тылу также маг) — store `docs/formation-targeting.md`, FULL-SPEC §2.1 / §3.4.

Выбранные карты атаки получают номер порядка: первая = **1**, следующая = **2**. **ЗАВЕРШИТЬ ХОД** играет их в этом порядке (`D-135`).

**Обычные удары** (`nearest`) бьют **фронт** вражеского строя. **Часть карт** бьёт **тыл / поддержку** (`targetRule: backline`, тег `backline` / тыл / rear).

| `targetRule` | Кто | Критерий |
|---|---|---|
| `ally_lowest_hp` | Союзник | **Макс. missing HP** (`MaxHP − HP`); tie → меньший lane → id. Не absolute HP. |
| `lowest_hp` | Враг | **Absolute current HP** asc (охотник / finish); stealth/taunt/ambush как у nearest. |

### 4.1 UX атаки в тыл (LOCKED)

Когда дроп/добор даёт карту, которая **может бить дальних (тыловых) врагов**, игрок **обязан вытянуть эту карту из руки и навести её на выбранного героя**. Так работают **все** атаки с доступом к тылу: лучники, маги, ассасины с прыжком/ударом, любые карты с тегом backline / тыл / rear / support targeting. Без вытягивания и прицела карта в тыл не играет.

| Правило | Значение |
|---|---|
| Базовая атака (ориентир hit) | **~5–6** урона (типичная cost-1 карта) по незащищённой цели равного ранга; тяжёлые cost-2 ≈ **8–11** |
| Crit | Тег карты и крит экипа: **×2**. Пассивка бойца: **×1.5** |
| AoE | Вторичные цели = **50%** hit основной |
| Life drain / HP refresh **в бою** | **Запрещены** (короткие PvP; хил саппорта = карты heal, не вампиризм). Исключение: боец **9+** ранга на успешном броске пассивки лечит **50%** HP, снятого этим ударом |
| Post-fight HP | Только **молоко на льду** в Таверне (не ranked-бафф) |
| Milk pre-buff | Только PvE + данжи; **не** ranked Колизей |
| Зелья (баночки) | ≤1 / `potionId` на бой; три слота: **HP** · **энергия** · **очищение** → склад / рынок / магазин / пасс · см. [§4.2](#42-боевые-баночки-pve--pvp) |
| Броня DEF | Физический hit смягчается на **Def/2** (минимум 1 урона); pierce / fragile игнорируют DEF. Стрелок всегда пробивает **50%** этой брони. Магический hit DEF не режет |
| Щит танка | Один общий запас против физического и магического удара. Физический удар сначала снимает броню, потом щит, потом HP. Маг всегда пробивает **50%** этого щита. Второй брони щит не добавляет |
| Оружие ATK | Плоский бонус к card hit (`GearAtk`), не вместо карты |
| Три кота одной стихии (`D-151`) | Если сторона выставила трёх котов одной стихии, урон их карт **+10%**. Щит этот бонус не получает. Бонус держится до конца боя, даже если один кот пал. Складывается с родством карты и таблицей стихий |
| Пассивка класса (`D-136`) | Работает в каждом бою. Шанс только от ранга: **5%** на 1 ранге, **+1%** за ранги 2–9, **15%** на 10. Это примерно 1 успех на 6–7 ударов. Каждый удар кидает шанс отдельно. Успех включает одну пассивку класса; следующие успехи идут по кругу. Танк **блок**, убийца **уворот** — удар снимается целиком. Боец **крит ×1.5**. Стрелок и маг всегда пробивают половину своей защиты. Саппорт раз за свой ход может снять **1** дебафф. Слой мифика открывается только у мифика с ранга **8**, слой максимального мифика — с ранга **9**. Обычный кот этот слой не получает. Монстры эту пассивку не кидают |

| Класс | Всегда / шанс | Мифик, ранг 8+ | Мифик, ранг 9+ |
|---|---|---|---|
| Танк | блок снимает удар | — | — |
| Боец | крит ×1.5 | кровотечение 1 на 2 хода | лечит 50% HP этого удара |
| Убийца | уворот | яд 1 на своём ударе | яд 1 атакующему, если удар снял HP |
| Стрелок | 50% брони | удар без брони | удар без щита |
| Маг | 50% щита | удар без щита | повтор 30% того же удара |
| Саппорт | 1 дебафф за ход | после хила второй союзник получает 50% | все живые союзники получают 30%, слой 8 остаётся |

### 4.2 Боевые баночки (PvE + PvP)

Три расходника на боевом трее. Хранятся на **складе** (`barnMats`), покупаются на **Рынке** / в **Магазине**, варятся **алхимией**, падают с **боевого пасса**.

| Баночка | Цвет | `id` | Эффект | Арт |
|---|---|---|---|---|
| **Зелье жизни** | зелёная | `potion_heal` | Восстановление HP союзнику | `/barn-icons/potion-nature.png` |
| **Эликсир энергии** | золотая | `potion_energy` | **+1 энергия (AP)** на ход | `/barn-icons/potion-energy.png` |
| **Отвар очищения** | голубая | `potion_cleanse` | Снять **1 дебафф** с союзника | `/barn-icons/potion-cleanse.png` |

Правила:

1. В одном бою — не больше **1** штуки каждого `potionId` (и PvE, и PvP). Склад может хранить больше — в бой берут максимум 1/id (`D-052`).
2. Голубая баночка — **очищение**, не «мана». Маны в игре нет; энергия хода = AP.
3. Трей читает qty со склада; расход списывает mat.
4. В **Таверне** боевых зелий нет — только молоко на льду (post-fight HP).
5. `potion_ember` (мятный отвар) — utility / алхимия, **не** слот боевого трея.

Каналы получения: склад · рынок (~40–55 fish ×1) · магазин (паки ×3) · пасс (`D-123` / `D-125`: 30 дней, free 1 банка/день, финал **3 000 золота** · elite трио жизнь+энергия+очищение, 8 сундуков брони, руны заточки, дни 10 и 20 по **1 500 золота**) · крафт (§8.3).

Кодекс HUD: тема `potions` («Боевые баночки»).

### 4.3 PvE / данжи / рейды — единое HP врагов, сложность от экипа (LOCKED)

**HP монстров и боссов фиксировано** в stage JSON (одинаковое для всех игроков и пати). Нет скалирования HP под «силу отряда».

Сложность прохождения = **броня + оружие** игрока (и пати):

| Экип | Ожидание |
|---|---|
| Без экипа / почти голый | Очень тяжело; Мифмир питбоссы — только тактикой |
| **Общий сет R1–R7 (PvE)** | Данж **проходим**, но с трудом (мало DEF/HP, слабое оружие) |
| Сет ранга 8 | Заметно проще: больше DEF (меньше входящий), больше HP, выше weapon ATK |
| Сет ранга 9–10 | Комфортный clear; ошибки прощаются чаще |

Формула в бою (battle-core):

- Враг: `MaxHP` / `HP` = content baseline (без множителей от gear).
- Игрок: `+HP` / `+DEF` / weapon `+GearAtk` с **PvE-ленты** экипа → `CreatePvE.teamGear`.
- Mitigation: `dealt = max(1, hit − Def/2)` до щита (если не pierce).

#### Разделение шмоток PvE ↔ PvP

| Лента | Источник | Где работает |
|---|---|---|
| **PvP** | **Магазин** (fish / battle_coin), пасс-боксы арены | Колизей / дуэли · отдельный loadout |
| **PvE** | **Только дроп** данжей и рейдов (+ стартовый PvE грант «Стальной Коготь») | Мифмир / данжи / рейды · отдельный loadout |

Нельзя купить PvE-броню в магазине. Нельзя надеть PvP-сет в данж (и наоборот) — в Доме Хранителя переключатель ленты **PvE | PvP**.

Данж-дроп и рейд-дроп сетов (ориентир SL): части сета текущего ранга (`D-172`).  
Редметы боссов (`dungeon_rares.json`) всегда `lane: pve`.

**Колода атак:** несыгранные карты в конце хода уходят в сброс; на старте хода — добор из колоды; пустая колода → сброс тасуется обратно (Keep удерживает карту в руке на свой следующий ход). Одинаково во всех режимах. FULL-SPEC §3.3.

**Ход противника (UI):** во время хода соперника игрок видит сброс **шести** карт **обложкой** (рубашка атаки); после хода карты пропадают. Без подглядывания в руку. Все режимы боя.

Прочее ядро: энергия E1→E3; добор на юнита по числу живых союзников (3→D2 / 2→D3 / 1→D4), Milk Burst, Keep, Mouse Hour, Last Meow — FULL-SPEC §3.3.

### 4.2 Мифмир (PvE кампания) — LOCKED `D-039` · питбосс-волны `D-042`

Карта + список миссий. Кампания: **10 глав × 3 уровня** (солдаты → солдаты → **питбосс-волна**). Третья страница лобби — новогодний эвент, 5 уровней (`D-167`). Cost: **1 bowl / уровень**. Route `yard`. SSOT: FULL-SPEC §4.1 (`D-118`).

| Глава | Фракция | Локация | Питбосс |
|---|---|---|---|
| 1 | Обычные псы | Железная Цитадель | Барон Гав |
| 2 | Северные волки | Ледяные Пещеры | Лютый Клык |
| 3 | Красные псы | Алая Псарня | Алый Вожак |
| 4 | Зомби | Чумные Склепы | Некропёс Мор |
| 5 | Призраки | Призрачный Чертог | Фантом Гул |
| 6 | Грозовые волки | Грозовые Шпили | Громовой Клык |
| 7 | Пепельные волки | Пепельный Кряж | Угольный Клык |
| 8 | Каменные псы | Гранитный Карьер | Валунный Вожак |
| 9 | Приливные псы | Приливные Топи | Приливный Вожак |
| 10 | Терновые волки | Терновый Бор | Шипастый Альфа |

Новогодний эвент (третья страница, не главы кампании): 1 Снежный Двор / Король Снегов · 2 Оленья Тропа / Рогатый Альфа · 3 Пряничная Пекарня / Имбирный Король · 4 Ледяная Башня / Иней-Великан · 5 Чертог Щелкунчика / Маршал Щелкун. Шахматы как у глав 1–5 (`D-167`).

**Третий уровень (питбосс) — шахматы, не «танк в лоб»**

Строй для прохождения без шмоток: **танк · DPS с ударом в тыл (`backline`) · хил**. Без тактики — ожидаемое поражение.

| Гл. | Что на поле | Как бить |
|---|---|---|
| 1 | Один босс в **центре** (без солдат). **Пробитие брони** (pierce). Солдаты f1/f2 живучие + танки с щитом; с гл.3–4 бьют сильнее | Держать **танк+хил**; без них волны выгрызают отряд |
| 2 | Босс **спереди** (прыгает в **тыл**), за ним **два хила** | Сначала снести хилов; танк/taunt закрывает прыжки — иначе босс убивает саппорт |
| 3 | Босс **между двумя танками** (taunt) | Убить одного танка, чтобы открыть дорогу к боссу |
| 4 | Спереди **два убийцы** (бьют **случайных**, каждый удар — яд), в тылу **некромант** | Яд **не спадает**, только копится (+1 урона/ход). Пока убийцы живы — некро хиляет; когда пали — бьёт в **тыл**. Чистить яд / рвать некро |
| 5 | Спереди танк, в центре **Фантом Гул** (рубит в **тыл** + AoE, толстый), сзади хил | Снять хил / держать танк·taunt — иначе Гул вырезает саппорт |

**Прохождение главы**
1. Между уровнями одной главы живые котики входят с **полным HP**; мёртвые **не воскресают** до конца главы.
2. Между главами отряд снова полный.
3. Рекомендуемый строй без шмоток/допов: **танк · DPS (backline) · саппорт** (sim lane 0→2). Питбоссы проходимы на стартерах **при правильной тактике** (`D-042`).
4. После **любого** исхода боя котики **устают**: молоко на льду в Таверне или ожидание **5–10 мин** (`pve_fatigue_sec`, дефолт 420). На SL — **stub** (tip есть, жёсткий блок можно выкл. `pve_fatigue_stub`).

Stage ids: `mythmir_{глава}_f{1..3}`. Сложность растёт от гл.1 к гл.10. Главы 6–10 повторяют шахматы волн 1–5 без новых пассивов (`D-118`).

В лобби главы одна строка: задача **убить босса**, призы **золото** и **сундук** с предметом сета главы. Это витрина, не серверный итог.

---

## 5. Уровни и статы

| Событие | Эффект |
|---|---|
| Каждый **ранг** брони / player rank (R1→R10) | **+10** ко **всем** статам (`hp` scale, `atk`, `skill`, `charm`). Шанс пассивки растёт отдельно, по кривой ранга в §4 |
| Ранг кота (`D-136`) | Обычный до **8**, мифик до **9**, смесь двух мификов до **10**. Свободные очки в слот пассивки шанс боя не меняют |
| Тот же ранг | **+20** к **primary** статам класса |

Primary по классу:

| Класс | Primary |
|---|---|
| tank | HP (+scale), charm |
| fighter | ATK, крит |
| assassin | ATK, уворот |
| ranger | ATK, пробой |
| mage | Skill, ATK |
| support | Skill, charm |

Уровень кота (cat level) и rank unlock — раздельные оси: сет брони по **рангу игрока** (`D-172`: общий R1–R7, свои R8 / R9 / R10), не по уровню кота.

---

## 6. Алхимия и крафт

1. **Рецепты** продаются / открываются на **Рынке** (не в Таверне).
2. Успешный крафт **и** успешная алхимия дают **отдельные XP-треки** (`craft_xp`, `alchemy_xp`) — не смешиваются с rank XP боя.
3. Алхимия: травы/овощи/фрукты/молоко → боевые баночки (`potion_heal` / `potion_energy` / `potion_cleanse`) и utility (`potion_ember`).
4. Крафт: дерево/железо/scrap → tools, части кузни, расходники.
5. Pass autofarm_alchemy / autofarm_blacksmith — QoL, не ranked power buy.
6. Ошибка крафта / крит-крафт — LiveOps; вики фиксирует только «XP за успех».

Черновик XP:

| Действие | XP трека |
|---|---|
| Успешный craft 1 предмета | +10 `craft_xp` |
| Успешное зелье | +12 `alchemy_xp` |
| Рецепт редкости green+ | ×1.5 |

---

## 7. Скрещивание

Core fantasy: обычные → **мифические** (`docs/FULL-SPEC.md` §4.4.1; подробная спецификация: `docs/BREEDING-GENETICS.md`).

| Правило | Значение |
|---|---|
| Порог по рангу (одна стихия) | **8+ ранг** у обоих родителей |
| Порог по рангу (разные стихии) | **9+ ранг** у обоих родителей. Обычный кот доходит только до 8, поэтому кросс-стихия — у мификов и смеси мификов |
| Старт ранга | Все коты на **1 ранге** (`D-132`). Дальше ранг растёт кнопкой **Повысить ранг** |
| Прокачка ранга | При каждом ранге: **+10 ко всем статам** (`ATK/HP/DEF`) + **10 свободных очков**. Шанс пассивки берётся из ранга, не из свободных очков. Потолок: обычный **8**, мифик **9**, смесь мификов **10**. Коты → **Древо**: ранг и свободные очки, без силуэта (`D-127`). Под текстом героя — что даёт статус мифика и стихия в бою, включая +10% урона, если сторона выставила трёх котов одной стихии. Ряд — одна плашка без шапки: знак и имя, текущее значение, прирост следующего ранга и свои очки разделены внутри, как в таблице. Колонки одной ширины на всех рядах. На последнем ранге в ячейке прироста написано «Макс» (`D-144`, `D-148`). У силы, здоровья и защиты прирост ранга `+10`, в последней части только кнопка `+5`. `+5` сначала меняет число на Древе, а записывает очки кнопка **Сохранить** справа от **Повысить ранг** (`D-145`, `D-147`, `D-149`). Уже вложенные очки входят в текущее число стата. У шанса и пассивок кнопок нет: следующий ранг даёт `+1%`, на 10 ранге `+2%`. Свободные очки шанс не поднимают. Отдельный ряд «Команда» показывает бонус: три кота одной стихии дают стороне +10% урона карт (`D-151`). Древо это правило называет и урон не считает. Следующий ранг показывает `+1%` к шансу пассивки на самой ячейке шанса, на 10 ранге `+2%` (`D-137`, `D-138`). Кнопка **Сбросить ранг** стоит **500** золота, возвращает базовый ранг и снимает очки; прошлые траты не возвращаются (`D-128`, `D-130`). Рядом бежевая **Повысить ранг** без цены (`D-131`) |
| Генетика и перекос | Вкладывать свободные очки нужно сбалансированно (до 35% в один стат — чистота 100%). Перекос в один стат ухудшает гены (до 25%) и снижает шанс скрещивания |
| Шанс удачного скрещивания | Минимальный даже при 100% генах: база **15%** (одна стихия) / **10%** (разные стихии), +1% за ранг выше 8-го (макс. +5%, потолок **20%**), умножается на среднюю чистоту генов (мин. **2%**). Жетон из лавки этот шанс не поднимает |
| Красная руна скрещивания | `breed_rune_knot` · **+25** п.п. к шансу успеха · дроп данж/рейд · списывается с попыткой (`D-117`) |
| Синяя руна скрещивания | `breed_rune_bond` · **+35** п.п. · вместе с красной **+60**, итог не выше **80%** · дроп данж/рейд |
| Шанс мифика | При успехе: база **5%** (одна стихия) / **10%** (разные стихии), умножается на чистоту генов (1%–15%) |
| **Талисман удачи** | IAP (yarn) / shop: **+20%** к шансу мифика на **1** попытку (post-SL) |
| Оплата | Soft (`fish`, 200 / 350 за ритуал) · IAP / yarn — не crypto |
| Мифик · карты | Пул ≤12 → **N=6** сильнейшие (сервер) |
| Мифик · хвост | Пассив из §1.2 |
| Мифик · вид (`D-153`) | Стойка и слоты брони как у обычного класса. Сет другого цвета и богаче. По телу свечение стихии. 8 ранг: пума / дымчатый леопард / снежный барс. 9 ранг: тигр / чёрная пантера / белый лев |

Ингредиенты (канон draft SKU — shop/HUD stub те же id):

1. `breed_milk_essence` — эссенция молока  
2. `breed_moon_whisker` — лунный ус  
3. `breed_stone_purr` — каменный мур  
4. `breed_spark_pollen` — искрящая пыльца  
5. `breed_tide_scale` — чешуя прилива  
6. `talisman_mythic_luck` — талисман +20% (IAP, расходник)

---

## 8. Экономика — таблицы

Каналы LOCKED: `docs/shops-channels.md`. Soft: **fish** (и бренд-имя «Мифиус» как skin §10). Premium: **yarn**. Gear spend: **battle_coin / medals**. Craft: **scrap**.

### 8.1 Рынок — семена и инструменты (buy)

| SKU | Цена fish | Примечание |
|---|---|---|
| `seed_veg_bag` | 25 | 1 грядка овощей |
| `seed_fruit_bag` | 30 | фрукты |
| `seed_herb_bag` | 35 | травы / алхимия |
| `tool_shovel` | 80 | износ ~7 дней |
| `tool_axe` | 90 | дерево |
| `tool_pick` | 100 | железо |
| `tool_repair_kit` | 40 | полный ремонт 1 tool |
| `bait_basic` | 15 | рыбная заводя ×5 забросов |

### 8.2 Рынок — sell / quick sell (NPC)

| Ресурс | Sell fish |
|---|---|
| Дерево ×1 | 4 |
| Железо ×1 | 6 |
| Ведро овощей | 12 |
| Ведро фруктов | 14 |
| Ведро трав | 16 |
| Рыба ×1 | 5 |
| Зелье common | 40 |
| Scrap ×5 | 10 |

Quick sell = те же ставки, без аукциона.

### 8.3 Крафт / алхимия — costs (draft)

| Рецепт | Вход | Выход |
|---|---|---|
| `potion_life` → `potion_heal` | травы×1 + фрукты×1 | зелье жизни (HP, зелёная) |
| `potion_energy_brew` → `potion_energy` | травы×1 + молоко×1 | эликсир энергии (+1 AP, золотая) |
| `potion_cleanse` → `potion_cleanse` | травы×2 + овощи×1 | отвар очищения (−1 дебафф, голубая) |
| `potion_mint` → `potion_ember` | мята/травы×2 + рыба×1 | мятный отвар (utility) |
| Repair shovel | железо×1 + дерево×1 | durability full |
| Bow string (scrap gear) | scrap×10 + железо×2 | bow mat |

### 8.4 Магазин — коты / **PvP-броня** / breeding

| SKU | fish / yarn | Источник |
|---|---|---|
| 12 common cats | 800–950 fish | `shop-common-cats.md` |
| **PvP** стартовый сет R1–R7 | 150–250 fish / slot | только PvP-лента; для Колизея |
| **PvP** сет текущего ранга | fish / battle_coin | общий R1–R7 на SL |
| Breeding mats | 60–120 fish | shop |
| `talisman_mythic_luck` | **yarn** IAP pack | +20% breed |
| Pass season | yarn IAP | ×2 XP + autofarm |
| Fish packs | yarn → fish | shop |

**PvE-броня и оружие в магазине не продаются** — только дроп данжей/рейдов (вики §4.3).  
Battle_coin gear: **PvP**-лента, power band стартового сета на SL (`D-172`).

### 8.5 Броня: 4 сета (`D-172`)

| Ранг | Сет | Заточка | Цвет |
|---|---|---|---|
| 1–7 | Стальной Коготь (общий) | +1 за каждый ранг (R1 +1 … R7 +7) | без смены |
| 8 | Лунный Страж | до +10 | руна смены цвета |
| 9 | Пламя Бездны | до +10 | руна смены цвета |
| 10 | Небесный Лев | до +10 | руна смены цвета |

Состав брони: шлем, кираса, наручи, пояс, сапоги, кольцо. У каждого сета своё оружие и оффхенд для всех 6 классов.
Палитра руны цвета (`D-175`): красная, оранжевая, золотая, салатовая, зелёная, бирюзовая, синяя, индиго, фиолетовая, розовая. В HUD выбор цвета пока не показывается (`D-177`).

**Разбор (`D-176`):** на вкладке «Броня» у Котов (кнопка «Разбор») или на Складе лишнюю броню или оружие можно разобрать — одна вещь даёт одну руну заточки своего ранга. Руна ранга 3 точит только вещи ранга 3, руна ранга 8 — только вещи ранга 8, и так далее. Ранг вещи общего сета равен текущему рангу ваших котов (1–7). Надетую вещь сначала снимите. Обычная руна заточки подходит к любому рангу.

Пасс / сезон: полный сет текущего ранга. Темп: ~1 год до high ranks **с** пассом; без ≈2× медленнее.

### 8.6 Скрещивание — costs

| Попытка | Cost |
|---|---|
| Base attempt | 2 parents cooldown + mats ×1 set (~200–400 fish equiv.) |
| Talisman | yarn (IAP), +20% mythic chance once |

### 8.7 PvE / PvP earnings (draft / день free)

| Источник | fish | scrap | medals | прочее |
|---|---|---|---|---|
| Мифмир узел (win) | 25–60 | 2–6 | 1–3 | jar key rare |
| Данж first-clear | 100–180 | 10–20 | 8–15 | |
| Дуэль win | 15–30 | 1–3 | 2–5 | |
| Колизей win | 40–70 | 3–8 | 5–12 | +10 rating (§9) |
| Колизей lose | 10–20 | 1 | 1–3 | −3 rating |
| Двор daily min | mats (§2) | — | — | 3 fish hunger |

Pass: ×2 bowls/tickets и ×2 rank XP.

### 8.8 Стартовый грант

См. `docs/starter-pack.md`: tank+fighter+support equal decks; зелья×1; 1 farm-cat; без экипа; fish=200, scrap=20, bowls=3, tickets=5.

---

## 9. PvP 3v3 Колизей

| Правило | Значение |
|---|---|
| Формат | **3v3**, одно боевое ядро |
| ММ | Баланс по **рейтингу текущего armor rank** + soft MMR; кросс-плей mobile/web/Steam |
| Победа | **+10** rating |
| Поражение | **−3** rating |
| Рейтинг | **Отдельный** на каждый armor rank (R1…R10, `D-172`) |
| Бафф-молоко | Запрещено |
| Life drain в бою | Запрещён (§4) |
| Анти-P2W | soft-cap сета, pass=pace, potions cap — FULL-SPEC §5 · `D-172` |

Сезон арены ~28 дней (FULL-SPEC §4.3); ladder decay soft между сезонами.

Дружеский бой: один игрок жмёт **Создать** и видит код комнаты; второй вводит этот код и жмёт **Войти**. **Начать бой** доступна после входа второго игрока. Рейтинг не меняется. Инвайт/ссылка — FULL-SPEC §1.1.

---

## 10. Мем-коин «Мифиус»

**Не** blockchain / NFT / токен. Это **бренд-имя soft currency** (отображение поверх `fish` или alias wallet `mifius`).

### 10.1 Earn (faucets)

1. Победы Мифмир / Колизей / дуэли  
2. Daily двор (сдача лишних mats с капом)  
3. Успешный craft / alchemy (малый drip)  
4. Pass free track  
5. Tutorial / first-clear  
6. «Добыча Мифиуса» — **игровой** sink/faucet мини-loop на Дворе (см. ниже), не mining crypto

### 10.2 Spend (sinks)

1. Рынок: семена, tools, bait  
2. Магазин: common cats, стартовый сет R1–R7, breeding mats  
3. Listing fee аукциона  
4. Repair tools  
5. Попытки скрещивания (часть mats в soft)  
6. Cosmetic rename / hub flair (post-SL)

### 10.3 «Майнинг» = геймплей

| Loop | Описание |
|---|---|
| Двор-сборы | Ежедневный cap → излишек **не** копится бесконечно (sell/craft или rot) |
| Крафт-сжигание | Рецепты жрут mats + soft |
| Колизей tickets | Билеты = sink времени/ресурса |
| Repair tax | Еженедельный износ tools |
| Auction tax | Комиссия лотов |

Premium **yarn** остаётся IAP; «Мифиус» не покупается за реальные деньги напрямую как crypto — только через fish packs / earn.

---

## 11. Закреплённые prefs (кратко)

1. PvP и PvE — одно ядро боя.  
2. UI: Axie-painted 2D vibe; тёплая сказка; **без крипты/NFT**.  
3. Строй критичен (танк→боец→стрелок→саппорт); обычные удары — фронт; часть карт бьёт в тыл — **вытянуть карту и навести на героя** (§4.1).  
4. Таверна = молоко; зелья у крафтеров.  
5. Каналы: Магазин / Таверна / Рынок / Аукцион — без пересечения.  
6. Броня: 4 сета (`D-172`, R1–R7 общий, R8 / R9 / R10 свои); пасс ×2 XP; гарантии боксов.  
7. Кроссплатформа: общий ММ.  
8. Навигация: Двор (route `farm`); PvE map = Мифмир (`yard`); База знаний ← сеты/карточки/кодексы.  
9. Стартовый набор equal decks.  
10. Цель: ordinary → mythic через скрещивание.

---

## 9b. Походы и война гильдий

С хаба **Бои** (вторая страница) открываются **Данжи**, **Рейды** и **Война гильдий** (`D-116`).

- **Данж:** хаб Бои → Данжи. Слева выбор склепа, справа расстановка **9** котиков. Пати: **3 по 9 котов**. Места игрока 2 и 3 закрывает тумблер **Бот**. Снизу **Выбор отряда** и **Готов**. В бою вы ведёте своё крыло **3v3**. После первого отряда — голос короткий/длинный путь.
- **Рейд:** хаб Бои → Рейды. Та же форма: слева выбор рейда, справа расстановка 9. Пати: **3 по 9 котов**. **Готов** ведёт в крыло 3v3 против босса.
- **Война гильдий:** с «Бои» открываются три вкладки с картинками **3×3 / 6×6 / 9×9**. Вкладка ведёт в лобби как у арены, без Ranked / Unranked / Дружеский и без кнопок формата. **3×3** открывается баннером мификов гильдии. «Выбрать отряд» показывает отряды со страницы «Отряд». На **6×6** и **9×9** в блоке отрядов девять ячеек **3×3**: котики союзных отрядов ставятся в выбранные клетки. Добавленный отряд виден классами в слотах. На **6×6** и **9×9** над слотами вкладки «Игрок N подключился» с обеих сторон, кнопка **Готов**; когда готовы все, идёт отсчёт 3 секунды и бой стартует сам (`D-163`). Один игрок ведёт одну команду. Место игрока 2 и, на **9×9**, игрока 3 занимает другой игрок либо бот: рядом с вкладкой тумблер **Бот**. Без этих мест бой не начинается. Бот ставит свою команду и играет за это место (`D-165`). Старт боя открывает загрузку как у арены: герои против героев. **3×3** ведёт demo-бой выбранного отряда. **6×6** после расстановки открывает арену, **9×9** — осаду замка: карты в короткой нижней полосе, герои меньше и стоят рядами, расстановка соперника зависит от добавленных отрядов (`D-164`). Сам бой 6 и 9 закрыт подсказкой «поднимите ранг». Лог боёв остаётся на «Гильдии → Война».

Цифры наград в HUD — витрина, не серверный итог.

## 12. Ссылки

| Док | Путь |
|---|---|
| SSOT | `docs/FULL-SPEC.md` |
| Эта вики (репо) | `docs/game-wiki.md` |
| Class variants | store `docs/class-variants-balance.md` |
| Shops | store `docs/shops-channels.md` |
| Armor / pass | FULL-SPEC §5 · `D-172` |
| Breeding | FULL-SPEC §4.4.1 · SL stub `D-030` |
| Formation | store `docs/formation-targeting.md` |
| Starter | store `docs/starter-pack.md` |
| Prefs | store `preferences.md` |
| Арты карт (batch 1–5) | `docs/attack-cards/` · store `media/attack-cards/` |

База знаний (HUD `codex`): статья «Полная вики правил» → этот файл.
