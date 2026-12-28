/**
 * Gear catalog seed — HUD stub. 4 sets (D-172, D-175) · gear-sets/README.md
 * HUD smoke stocks ×GEAR_HERO_STOCK so sets show on склад; live economy grants still stack here.
 */
export const GEAR_STUB_VERSION = 11;
/** Soft cap / smoke stock for identical stack size (18 combat heroes). */
export const GEAR_HERO_STOCK = 18;

/** `gloves` is the legacy slot id for bracers (наручи). Cloak stays out (D-109). */
export const GEAR_ARMOR_SLOTS = ["helm", "armor", "gloves", "belt", "boots", "ring"];

const ARMOR_SLOT_RU = {
  helm: "Шлем",
  armor: "Кираса",
  gloves: "Наручи",
  belt: "Пояс",
  boots: "Сапоги",
  ring: "Кольцо",
};

/** Base armor stats [atk, hp, def, spd, crit] for the common set; higher sets scale them. */
const ARMOR_BASE = {
  helm: [0, 2, 2, 0, 0],
  armor: [1, 3, 3, 0, 0],
  gloves: [0, 2, 2, 0, 0],
  belt: [0, 2, 1, 0, 0],
  boots: [0, 2, 1, 1, 0],
  ring: [0, 2, 1, 0, 0],
};

/** Class weapons and offhands — same order as the weapon sheet. */
const WEAPON_DEFS = [
  { key: "mace", slot: "weapon", role: "tank", name: "Булава", st: [2, 1, 1, 0, 0] },
  { key: "spear", slot: "weapon", role: "tank", name: "Копьё", st: [2, 0, 0, 1, 1] },
  { key: "shield-large", slot: "shield", role: "tank", name: "Большой щит", st: [0, 3, 4, 0, 0] },
  { key: "shield-small", slot: "shield", role: "tank", name: "Малый щит", st: [0, 2, 3, 0, 0] },
  { key: "sword", slot: "weapon", role: "fighter", name: "Двуручный меч", st: [3, 0, 0, 0, 1] },
  { key: "axe", slot: "weapon", role: "fighter", name: "Топор", st: [2, 0, 0, 0, 1] },
  { key: "axe-off", art: "axe", slot: "shield", role: "fighter", name: "Топор (левая рука)", st: [2, 0, 0, 0, 1] },
  { key: "dagger", slot: "weapon", role: "assassin", name: "Кинжал", st: [2, 0, 0, 1, 2] },
  { key: "dagger-off", art: "dagger", slot: "shield", role: "assassin", name: "Кинжал (левая рука)", st: [2, 0, 0, 1, 2] },
  { key: "bow", slot: "weapon", role: "ranger", name: "Лук", st: [2, 0, 0, 1, 1] },
  { key: "crossbow", slot: "weapon", role: "ranger", name: "Арбалет", st: [2, 0, 0, 0, 1] },
  { key: "quiver", slot: "shield", role: "ranger", name: "Колчан", st: [1, 0, 0, 0, 0] },
  { key: "staff", slot: "weapon", role: "mage", name: "Посох мага", st: [3, 0, 0, 0, 1] },
  { key: "wand", slot: "weapon", role: "mage", name: "Жезл мага", st: [2, 0, 0, 1, 0] },
  { key: "book", slot: "shield", role: "mage", name: "Книга мага", st: [1, 1, 1, 0, 1] },
  { key: "scepter", slot: "weapon", role: "support", name: "Посох поддержки", st: [2, 0, 0, 0, 0] },
  { key: "scroll", slot: "shield", role: "support", name: "Свиток поддержки", st: [0, 2, 1, 0, 0] },
];

export const GEAR_SETS = {
  steel: { name: "Стальной Коготь", rank: 1, rankLabel: "R1–R7", rarity: "rare", scale: 1, price: 150, bonus: { def: 1 } },
  moon: { name: "Лунный Страж", rank: 8, rankLabel: "R8", rarity: "epic", scale: 1.6, price: 1450, bonus: { def: 2 } },
  abyss: { name: "Пламя Бездны", rank: 9, rankLabel: "R9", rarity: "legendary", scale: 1.9, price: 2100, bonus: { atk: 2 } },
  celestial: { name: "Небесный Лев", rank: 10, rankLabel: "R10", rarity: "mythic", scale: 2.2, price: 3200, bonus: { atk: 2, def: 2 } },
};

export const PVE_SET_IDS = Object.keys(GEAR_SETS);
export const GEAR_COMMON_SET_ID = "steel";
/** First rank with its own set and a color rune. */
export const GEAR_COLOR_RANK = 8;
export const GEAR_MAX_RANK = 10;

/** Color-rune palette for R8–R10 sets (D-175). */
export const GEAR_COLORS = [
  { id: "red", name: "Красная", hex: "#e0343f" },
  { id: "orange", name: "Оранжевая", hex: "#ee7d2a" },
  { id: "gold", name: "Золотая", hex: "#e8bd3c" },
  { id: "lime", name: "Салатовая", hex: "#9ad43a" },
  { id: "green", name: "Зелёная", hex: "#3fbf62" },
  { id: "cyan", name: "Бирюзовая", hex: "#2fc4c4" },
  { id: "blue", name: "Синяя", hex: "#3d8fe0" },
  { id: "indigo", name: "Индиго", hex: "#5a4fe0" },
  { id: "purple", name: "Фиолетовая", hex: "#9b5de5" },
  { id: "pink", name: "Розовая", hex: "#e255a8" },
];

/** Set worn at a given rank: common R1–R7, own set on R8 / R9 / R10. */
export function gearSetForRank(rank) {
  const r = Math.max(1, Math.min(GEAR_MAX_RANK, Math.floor(Number(rank) || 1)));
  if (r < GEAR_COLOR_RANK) return GEAR_COMMON_SET_ID;
  return PVE_SET_IDS.find((id) => GEAR_SETS[id].rank === r) || GEAR_COMMON_SET_ID;
}

/** Enhance cap (D-172): common set = player rank up to +7; R8–R10 sets = +10. */
export function gearEnhanceCap(setId, playerRank = 1) {
  const def = GEAR_SETS[setId];
  if (def && def.rank >= GEAR_COLOR_RANK) return 10;
  return Math.max(1, Math.min(GEAR_COLOR_RANK - 1, Math.floor(Number(playerRank) || 1)));
}

export function gearSetHasColors(setId) {
  return (GEAR_SETS[setId]?.rank || 0) >= GEAR_COLOR_RANK;
}

/** Rank rune from breaking a piece (D-176): common set = player rank 1–7, R8–R10 sets = set rank, other gear = its own rank. */
export function gearBreakRank(setId, itemRank, playerRank = 1) {
  const def = GEAR_SETS[setId];
  if (def) return def.rank >= GEAR_COLOR_RANK ? def.rank : gearEnhanceCap(setId, playerRank);
  return Math.max(1, Math.min(GEAR_MAX_RANK, Math.floor(Number(itemRank) || 1)));
}

export function rankRuneId(rank) {
  return `rune_rank_${rank}`;
}

function gearArtKey(key) {
  return key === "gloves" ? "bracers" : key;
}

function validColor(setId, color) {
  return color && gearSetHasColors(setId) && GEAR_COLORS.some((c) => c.id === color) ? color : "";
}

export function gearIconSrc(setId, artKey, color = "") {
  const c = validColor(setId, color);
  const dir = c ? `colors/${c}` : "thumbs";
  return `/gear-sets/${dir}/${setId}-${gearArtKey(artKey)}.webp?v=g3`;
}

function scaledStats([atk, hp, def, spd, crit], scale) {
  const s = (v) => (v ? Math.round(v * scale) : 0);
  return { atk: s(atk), hp: s(hp), def: s(def), spd: s(spd), crit: s(crit) };
}

function gearRow(setId, key, art, slot, name, st, roles) {
  const def = GEAR_SETS[setId];
  return {
    id: `${setId}_${key.replace(/-/g, "_")}`,
    slot,
    name: `${name} · ${def.name}`,
    ...scaledStats(st, def.scale),
    rank: def.rank,
    rarity: def.rarity,
    enhance: 0,
    enhanceCap: gearEnhanceCap(setId, def.rank),
    set: setId,
    roles,
    qty: GEAR_HERO_STOCK,
    art,
    color: "",
    iconSrc: gearIconSrc(setId, art),
  };
}

export function buildGearCatalogSeed() {
  const out = [];
  for (const setId of PVE_SET_IDS) {
    for (const slot of GEAR_ARMOR_SLOTS) out.push(gearRow(setId, slot, slot, slot, ARMOR_SLOT_RU[slot], ARMOR_BASE[slot], null));
    for (const w of WEAPON_DEFS) out.push(gearRow(setId, w.key, w.art || w.key, w.slot, w.name, w.st, [w.role]));
  }
  return out;
}

export const SET_BONUS_3 = Object.fromEntries(PVE_SET_IDS.map((id) => [id, GEAR_SETS[id].bonus]));

const STAT_RU = { atk: "ATK", hp: "HP", def: "DEF", spd: "SPD", crit: "crit" };
const statLine = (st) => Object.entries(st).filter(([, v]) => v).map(([k, v]) => `+${v} ${STAT_RU[k]}`).join(" · ");

export const HOME_SET_RU = Object.fromEntries(
  PVE_SET_IDS.map((id) => {
    const def = GEAR_SETS[id];
    const sum = { def: 0, hp: 0, atk: 0 };
    for (const slot of GEAR_ARMOR_SLOTS) {
      const st = scaledStats(ARMOR_BASE[slot], def.scale);
      for (const k of Object.keys(sum)) sum[k] += st[k];
    }
    const sword = scaledStats(WEAPON_DEFS.find((w) => w.key === "sword").st, def.scale);
    return [id, { name: def.name, need: 3, armor: statLine(sum), weapon: `меч +${sword.atk} ATK`, bonus: `3+: ${statLine(def.bonus)}` }];
  }),
);

/** Fallback season battle-pass set when no cat rank is known. */
export const PASS_GUARANTEED_SET_ID = GEAR_COMMON_SET_ID;
