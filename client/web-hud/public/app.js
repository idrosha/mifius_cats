/**
 * Mythfel Web HUD — battle/devapi + LiveOps wire logic + Stitch packs 0268/64d5/e608/4da7/18c7/ba17/17eb.
 * Formation is inline (no Бои subtab). Home = cat + equip + inventory (no portals).
 * Pack 18c7: practice fight + guild hall. Pack ba17: pass + chats×3.
 * Pack 17eb: tavern/shop/market/auction + ratings×2. No combat authority on client (§3.6 / §8.2).
 */

import {
  bindBattleFxGestureUnlock,
  decorateBattleUnitIdle,
  findBattleUnitEl,
  playCombatEvents,
  skipCombatFx,
  setFxSpeed,
  getFxSpeed,
  SoundFX,
} from "./battle-fx.js?v=combatfx3";

/** Debug / settings: `MythfelBattleFx.setFxSpeed(1.5)`, `.skipCombatFx()`. */
window.MythfelBattleFx = {
  skipCombatFx,
  setFxSpeed,
  getFxSpeed,
  SoundFX,
  playCombatEvents,
  findBattleUnitEl,
};
/** Side-effect: fills window.CODEX_TOPICS / CODEX_FILTERS (survives stitch HTML rebakes). */
import "./codex-topics.js";
import {
  GEAR_STUB_VERSION,
  GEAR_HERO_STOCK,
  PVE_SET_IDS as PVE_SET_IDS_SEED,
  HOME_SET_RU as HOME_SET_RU_SEED,
  SET_BONUS_3,
  PASS_GUARANTEED_SET_ID,
  buildGearCatalogSeed,
} from "./gear-catalog-seed.js";

const STARTERS = [
  "starter_tank_stone",
  "starter_fighter_fire",
  "starter_support_water",
];
const YARD_STAGE = "mythmir_1_f1"; // default first fight; campaign selects others
/** Raid / legion hard party size (docs/raids · qa G6). */
const RAID_PARTY_SIZE = 12;
const minRaidPlayers = 12;
/** Таймер хода: PvE/PvP — 30 с; рейд/данж/практика и пр. — 60 с (docs/raids/COMPOSITION.md). */
const BATTLE_TURN_TIMER_SEC = 60;
const BATTLE_TURN_TIMER_PVE_PVP_SEC = 30;
/** Канон состава легиона 12: 3T / 3S / 6DPS. */
const RAID_COMP = {
  tank: 3,
  support: 3,
  dps: 6,
  tankSubs: { aggro: 2, armorBreak: 1 },
  supportSubs: { heal: 2, buffer: 1 },
  dpsSubs: { ranged: 3, melee: 3 }, // mage|ranger · assassin|fighter
};
/**
 * Pre-battle board top→bottom: supports → rangers/mages → assassins/fighters → tanks (D-063).
 */
const RAID_FORMATION_ROWS = [
  { row: 3, lane: "rear", roles: ["support", "support", "support"], label_ru: "Саппорты" },
  { row: 2, lane: "ranged", roles: ["mage|ranger", "mage|ranger", "mage|ranger"], label_ru: "Стрелки / маги" },
  { row: 1, lane: "melee", roles: ["assassin|fighter", "assassin|fighter", "assassin|fighter"], label_ru: "Убийцы / бойцы" },
  { row: 0, lane: "front", roles: ["tank", "tank", "tank"], label_ru: "Танки" },
];
/** Roster sort / lane stack: top support … bottom tank. */
const FORMATION_ROLE_ORDER = ["support", "ranger", "mage", "assassin", "fighter", "tank"];
const RAID_BOSS_UI = {
  myaurra: {
    art: "/stitch-assets/monsters/battle/myaurra-pitboss-cutout.webp?v=raid1",
    place_ru: "Небесный Двор",
    mech_ru: "Удар стаи",
    phase_ru: "Пса-Бури",
  },
  talass: {
    art: "/stitch-assets/monsters/battle/talass-pitboss-cutout.webp?v=raid1",
    place_ru: "Бездна Усов",
    mech_ru: "Шёпот глубин",
    phase_ru: "Прилив",
  },
  vulcan: {
    art: "/stitch-assets/monsters/battle/vulcan-pitboss-cutout.webp?v=raid1",
    place_ru: "Пепельный Трон",
    mech_ru: "Девять хвостов",
    phase_ru: "Пепел",
  },
};
const PRACTICE_STAGE = "practice_dummy_1";
const TUTORIAL_BUDGET_MS = 10 * 60 * 1000;
const CLIENT_REGION = (new URLSearchParams(location.search).get("region") || "RU").toUpperCase();
const GATE_TIP = "Подними ранг в боях";
const PVE_UNLOCK_N = 3;

/** Stitch header data-path → app tab */
const PATH_TO_TAB = {
  "главный-хаб": "hub",
  "glavnyy-khab": "hub",
  "glavnyj-khab": "hub",
  "main-hub": "hub",
  "бой-3v3": "formation", // 3v3 строй = PvE formation (не рейд)
  "rejd-na-doga": "boss_raid", // легион 12 / рейд на босса
  "рейд-на-дога": "boss_raid",
  "двор-усадьбы": "yard",
  мифмир: "yard",
  "mythworld-pve": "yard",
  коллекция: "collection",
  "kollektsiya-pitomtsev": "collection",
  "pet-collection": "collection",
  "лавка-и-маркет": "shop",
  лавка: "shop",
  маркетплейс: "market",
  рынок: "market",
  marketplace: "shop",
  аукцион: "auction",
  "trade-hub": "trade_hub",
  "khab-torgovli-glavnaya": "trade_hub",
  "khab-torgovli-karta": "trade_hub",
  "tavern-bar": "tavern",
  "trade-tavern-bar": "tavern",
  "shop-donate": "shop",
  "trade-shop": "shop",
  "market-resources": "market",
  "trade-market": "market",
  "player-auctions": "auction",
  "trade-auction": "auction",
  "character-home": "home",
  equipment: "gear",
  farmlands: "farm",
  "pve-expedition": "yard",
  "arena-battles": "battle_hub",
  "rejting-igrokov-sezon-4": "rating_players",
  "rejting-gildiy": "rating_guilds",
  "rating-guilds": "rating_guilds",
  "rating-players": "rating_players",
  rating_players: "rating_players",
  rating_dungeon: "rating_dungeon",
  rating_raid: "rating_raid",
  rating_guilds: "rating_guilds",
  "rating-dungeon": "rating_dungeon",
  "rating-raid": "rating_raid",
  "rejting-danzhey": "rating_dungeon",
  "rejting-reyda": "rating_raid",
  "pvp-арена": "pvp",
  "pvp-arena": "pvp",
  "arena-bitv": "pvp",
  "battle-arena": "pvp",
  "battle-pass": "pass",
  "tavern-pass": "pass",
  sezon: "pass",
  mifmir: "yard",
  "dom-khranitelya": "farm",
  gildiya: "guild",
  гильдия: "guild",
  guilds: "guild",
  gildii: "guild",
  "бой-гильдий": "guild_battle",
  "guild-war": "guild_battle",
  "voyna-gildiy": "guild_battle",
  gvg: "guild_battle",
  guild_battle: "guild_battle",
  boss_raid: "boss_raid",
  chat_guild: "chat_guild",
  yard: "yard",
  бой: "yard",
  boi: "yard",
  battles: "battle_hub",
  расстановка: "formation",
  таверна: "tavern",
  пасс: "pass",
  pass: "pass",
  pvp: "pvp",
  двор: "farm",
  ферма: "farm",
  ferma: "farm",
  "tavern-farm": "farm",
  питомник: "breeding",
  скрещивание: "breeding",
  "skreshchivanie": "breeding",
  "cat-breeding": "breeding",
  крафт: "craft",
  kraft: "craft",
  crafting: "craft",
  "crafting-forge": "craft",
  данжи: "boss_dungeon",
  подземелья: "boss_dungeon",
  podzemelya: "boss_dungeon",
  dungeons: "boss_dungeon",
  "dungeons-and-raids": "boss_dungeon",
  "danzhi-i-reydy": "boss_dungeon",
  походы: "boss_dungeon",
  pohody: "boss_dungeon",
  expeditions: "boss_dungeon",
  boss_dungeon: "boss_dungeon",
  рейтинги: "rating_players",
  leaderboards: "rating_players",
  rejtingi: "rating_players",
  reytingi: "rating_players",
  чат: "chat_global",
  chaty: "chat_global",
  chats: "chat_global",
  "obshchiy-chat": "chat_global",
  "guild-chat": "chat_guild",
  "chat-gildii": "chat_guild",
  "lichnye-soobshcheniya": "chat_friends",
  "friends-chat": "chat_friends",
  "season-pass": "pass",
  "boevoj-pass": "pass",
  тренировка: "practice",
  "тренировочный-лагерь": "practice",
  "training-dojo": "practice",
  trenirovka: "practice",
  "trenirovka-dodzyo": "practice",
  "zal-gildii": "guild",
  guild: "guild",
  guild_hub: "guild_hub",
  guild_members: "guild_members",
  guild_tech: "guild_tech",
  guild_treasury: "guild_treasury",
  "uchastniki-i-sostav": "guild_members",
  "razvitie-i-tehnologii": "guild_tech",
  "kazna-i-zadaniya": "guild_treasury",
  "mifmir-pve": "yard",
  "pve-load": "pve_load",
  "загрузка-pve": "pve_load",
  glavnaya: "hub",
  "glavnyj-hab": "hub",
  "kotiki-otryad": "collection",
  "kollektsiya-kart": "collection",
  "lavka-traktirschika": "shop",
  "klan-murr": "guild",
  torgovlya: "tavern",
  "torgovlya-hub": "tavern",
  кодекс: "codex",
  "кодекс-мифмира": "codex",
  "kodeks-mifmira": "codex",
  "mythworld-codex": "codex",
  "world-codex": "codex",
  вход: "login",
  регистрация: "login",
  "kodeks-geroev": "heroes",
  "heroes-codex": "heroes",
  "кодекс-героев": "heroes",
  "personazh": "home",
  character: "home",
  "guardian-character": "home",
  "guardian-house": "home",
  oruzheynaya: "gear",
  armory: "gear",
  "ekipirovka-sumka": "gear",
  "equipment-bag": "gear",
  inventory: "gear",
  sklad: "gear",
  "sety-broni": "armor_sets",
  "sets-broni": "armor_sets",
  "armor-sets": "armor_sets",
  "klassovye-sety": "class_sets",
  "class-sets": "class_sets",
  "weapon-sets": "class_sets",
  "kartochki-ekipirovki": "equip_cards",
  "equipment-cards": "equip_cards",
  "gear-cards": "equip_cards",
  kuznitsa: "craft",
  blacksmith: "craft",
  taverna: "tavern",
  "дом-хранителя": "home",
  усадьба: "home",
};

/**
 * Primary tabs + adaptive subtabs (game HUD IA).
 * Route ids stay stable (yard = Мифмир PvE map).
 * formation is NOT a combat subtab — open inline via CTA / wire dock.
 */
/** Knowledge atlas screens stay reachable; not primary subtabs (D-033). */
const KNOWLEDGE_TABS = [
  { id: "armor_sets", key: "nav.sub.armor_sets", gated: true },
  { id: "class_sets", key: "nav.sub.class_sets", gated: true },
  { id: "equip_cards", key: "nav.sub.equip_cards", gated: true },
  { id: "heroes", key: "nav.sub.heroes" },
  { id: "codex", key: "nav.sub.codex" },
];

/**
 * Locked IA (D-033; combat subtabs patched D-062). Do not change without Andrew + new D-0xx.
 * Primary: pass → character → trade → combat → guilds → ratings → friends → knowledge.
 */
const NAV = [
  {
    id: "pass",
    key: "nav.primary.pass",
    label: "Боевой пропуск",
    route: "pass",
    tabs: [],
  },
  {
    id: "character",
    key: "nav.primary.character",
    label: "Дом Хранителя",
    route: "home",
    tabs: [
      { id: "farm", key: "nav.sub.farm", soon: "farm", gated: true },
      { id: "craft", key: "nav.sub.craft", gated: true },
      { id: "home", key: "nav.sub.home" },
      { id: "gear", key: "nav.sub.gear" },
      { id: "collection", key: "nav.sub.collection" },
      { id: "breeding", key: "nav.sub.breeding", gated: true },
    ],
  },
  {
    id: "trade",
    key: "nav.primary.trade",
    label: "Торговля",
    route: "trade_hub",
    tabs: [
      { id: "trade_hub", key: "nav.sub.trade_hub" },
      { id: "tavern", key: "nav.sub.tavern" },
      { id: "shop", key: "nav.sub.shop" },
      { id: "market", key: "nav.sub.market" },
      { id: "auction", key: "nav.sub.auction" },
    ],
  },
  {
    id: "combat",
    key: "nav.primary.combat",
    label: "Бои",
    route: "battle_hub",
    tabs: [
      { id: "battle_hub", key: "nav.sub.mythmir" },
      { id: "practice", key: "nav.sub.practice" },
      { id: "pve", key: "nav.sub.pve" },
      { id: "pvp", key: "nav.sub.pvp", gated: "pvp" },
      /** Unified dungeon+raid lobby (D-062). Label «Походы»; boss_raid = alias only. */
      { id: "boss_dungeon", key: "nav.sub.boss_dungeon" },
      { id: "guild_battle", key: "nav.sub.guild_battle", gated: true },
    ],
  },
  {
    id: "guilds",
    key: "nav.primary.guilds",
    label: "Гильдии",
    route: "guild_hub",
    tabs: [
      { id: "guild_hub", key: "nav.sub.guild_hub" },
      { id: "guild", key: "nav.sub.guild" },
      { id: "chat_guild", key: "nav.sub.chat_guild" },
    ],
  },
  {
    id: "ratings",
    key: "nav.primary.ratings",
    label: "Рейтинги",
    route: "rating_players",
    tabs: [
      { id: "rating_players", key: "nav.sub.rating_players", label: "Игроки" },
      { id: "rating_dungeon", key: "nav.sub.rating_dungeon", label: "Данжи" },
      { id: "rating_raid", key: "nav.sub.rating_raid", label: "Рейд" },
      { id: "rating_guilds", key: "nav.sub.rating_guilds", label: "Гильдии" },
    ],
  },
  {
    id: "friends",
    key: "nav.primary.chats",
    label: "Друзья",
    route: "chat_friends",
    tabs: [
      { id: "chat_friends", key: "nav.sub.chat_friends" },
      { id: "chat_global", key: "nav.sub.chat_global" },
    ],
  },
  {
    id: "knowledge",
    key: "nav.primary.knowledge",
    label: "База знаний",
    route: "codex",
    tabs: [],
  },
];

/** Flat list kept for verify-nav id: "…" probes (includes База знаний children) */
const TABS = NAV.flatMap((g) =>
  g.tabs.flatMap((t) => {
    const self = { ...t, group: g.id };
    if (Array.isArray(t.tabs) && t.tabs.length) {
      return [self, ...t.tabs.map((c) => ({ ...c, group: g.id, parent: t.id }))];
    }
    return [self];
  }),
).concat(
  [
    { id: "hub", key: "hub.tab.hub", group: "hub" },
    { id: "login", key: "nav.sub.login", group: "auth" },
    { id: "pass", key: "nav.sub.pass", group: "pass" },
    { id: "knowledge", key: "nav.sub.knowledge", group: "knowledge" },
    { id: "soon_clan", key: "nav.sub.soon_clan", group: "guilds", soon: "clan_boss" },
    { id: "yard", key: "nav.sub.pve", group: "combat" },
  ],
  KNOWLEDGE_TABS.map((t) => ({ ...t, group: "knowledge" })),
);

function findNavForTab(tabId) {
  for (const g of NAV) {
    if (g.route === tabId) return g;
    for (const t of g.tabs) {
      if (t.id === tabId) return g;
      if (Array.isArray(t.tabs) && t.tabs.some((c) => c.id === tabId)) return g;
    }
  }
  if (tabId === "knowledge" || KNOWLEDGE_TABS.some((t) => t.id === tabId)) {
    return NAV.find((g) => g.id === "knowledge") || null;
  }
  if (
    tabId === "soon_clan" ||
    tabId === "guild_members" ||
    tabId === "guild_tech" ||
    tabId === "guild_treasury"
  ) {
    return NAV.find((g) => g.id === "guilds") || null;
  }
  if (
    tabId === "yard" ||
    tabId === "battle_hub" ||
    tabId === "practice" ||
    tabId === "pve" ||
    tabId === "pvp" ||
    tabId === "boss_dungeon" ||
    tabId === "boss_raid" ||
    tabId === "guild_battle"
  ) {
    return NAV.find((g) => g.id === "combat") || null;
  }
  if (tabId === "rating_dungeon" || tabId === "rating_raid" || tabId === "rating_players" || tabId === "rating_guilds") {
    return NAV.find((g) => g.id === "ratings") || null;
  }
  if (tabId === "chat_friends" || tabId === "chat_global") {
    return NAV.find((g) => g.id === "friends") || null;
  }
  return null;
}

function findNavTabMeta(tabId) {
  for (const g of NAV) {
    if (g.route === tabId) return { group: g, tab: { id: tabId, key: g.key }, parent: null };
    for (const t of g.tabs) {
      if (t.id === tabId) return { group: g, tab: t, parent: null };
      if (Array.isArray(t.tabs)) {
        const child = t.tabs.find((c) => c.id === tabId);
        if (child) return { group: g, tab: child, parent: t };
      }
    }
  }
  const knowledge = KNOWLEDGE_TABS.find((t) => t.id === tabId);
  if (knowledge || tabId === "knowledge") {
    return {
      group: NAV.find((g) => g.id === "knowledge") || null,
      tab: knowledge || { id: "codex", key: "nav.sub.codex" },
      parent: null,
    };
  }
  if (tabId === "soon_clan") {
    return {
      group: NAV.find((g) => g.id === "guilds") || null,
      tab: { id: "soon_clan", key: "nav.sub.soon_clan", soon: "clan_boss" },
      parent: null,
    };
  }
  if (tabId === "yard") {
    return {
      group: NAV.find((g) => g.id === "combat") || null,
      tab: { id: "pve", key: "nav.sub.pve" },
      parent: null,
    };
  }
  return null;
}

/** Tavern milks — restore ready; buff milks gated (PvE/dungeon only, never ranked PvP). */
const DRINKS = [
  {
    id: "milk_on_ice",
    nameKey: "tavern.drink.milk_on_ice",
    effectKey: "tavern.drink.milk_on_ice.fx",
    price: 20,
    kind: "restore",
    gated: false,
    iconSrc: "/stitch-assets/tavern/milk-on-ice.jpg",
  },
  {
    id: "cream_whisk",
    nameKey: "tavern.drink.cream_whisk",
    effectKey: "tavern.drink.cream_whisk.fx",
    price: 35,
    kind: "buff",
    gated: true,
  },
  {
    id: "moon_milk",
    nameKey: "tavern.drink.moon_milk",
    effectKey: "tavern.drink.moon_milk.fx",
    price: 40,
    kind: "buff",
    gated: true,
  },
  {
    id: "spice_milk",
    nameKey: "tavern.drink.spice_milk",
    effectKey: "tavern.drink.spice_milk.fx",
    price: 40,
    kind: "buff",
    gated: true,
  },
  {
    id: "herbal_milk",
    nameKey: "tavern.drink.herbal_milk",
    effectKey: "tavern.drink.herbal_milk.fx",
    price: 45,
    kind: "buff",
    gated: true,
  },
];

const POTIONS = [
  { id: "stone_skin", nameKey: "tavern.potion.stone", effectKey: "tavern.potion.stone.fx", price: 45 },
  { id: "spark_claw", nameKey: "tavern.potion.spark", effectKey: "tavern.potion.spark.fx", price: 60 },
  { id: "nine_lives", nameKey: "tavern.potion.nine", effectKey: "tavern.potion.nine.fx", price: 80 },
  { id: "cleanse", nameKey: "tavern.potion.cleanse", effectKey: "tavern.potion.cleanse.fx", price: 35 },
];

/** Local warehouse mats / tools / potions — HUD smoke (MF-153 icons). Not server SoT. */
const BARN_MATS_SEED = [
  { id: "seeds", name: "Семена Урожая", kind: "farm", rarity: "common", qty: 10, tag: "Двор · посев", desc: "Грядки и сад. Покупка на Рынке.", iconSrc: "/barn-icons/seeds.png" },
  { id: "wood", name: "Дубовые брёвна", kind: "farm", rarity: "common", qty: 8, tag: "Лесопилка", desc: "Кузня / крафт / ремонт tools.", iconSrc: "/barn-icons/wood.png" },
  { id: "iron", name: "Железо / слитки", kind: "farm", rarity: "common", qty: 6, tag: "Рудник", desc: "Кузня и ремонт инструментов.", iconSrc: "/barn-icons/iron.png" },
  { id: "stone", name: "Мшистый гранит", kind: "farm", rarity: "common", qty: 6, tag: "Карьер", desc: "Камень для кузни.", iconSrc: "/barn-icons/stone.png" },
  { id: "veggies", name: "Корзина урожая", kind: "farm", rarity: "common", qty: 12, tag: "Грядки", desc: "Алхимия «еда».", iconSrc: "/barn-icons/veggies.png" },
  { id: "fruit", name: "Свежие плоды", kind: "farm", rarity: "common", qty: 10, tag: "Сад", desc: "Алхимия / зелья.", iconSrc: "/barn-icons/fruit.png" },
  { id: "herbs", name: "Пучок трав", kind: "farm", rarity: "common", qty: 14, tag: "Аптека", desc: "Базовый реагент алхимии.", iconSrc: "/barn-icons/herbs.png" },
  { id: "fish", name: "Связка рыбы", kind: "farm", rarity: "common", qty: 8, tag: "Заводя", desc: "Сытость и крафт.", iconSrc: "/barn-icons/fish.png" },
  { id: "milk", name: "Молоко Очага", kind: "farm", rarity: "rare", qty: 4, tag: "Таверна", desc: "Post-fight HP (не ranked buff).", iconSrc: "/barn-icons/milk.png" },
  { id: "bait", name: "Наживка", kind: "farm", rarity: "common", qty: 8, tag: "Заводя", desc: "5 забросов на рыбную заводя.", iconSrc: "/barn-icons/fish.png" },
  { id: "tool_shovel", name: "Лопата", kind: "tool", rarity: "common", qty: 1, tag: "Инструмент", desc: "Грядки / сад · износ ~7д.", iconSrc: "/barn-icons/tool-shovel.png", durability: 7, durabilityMax: 7 },
  { id: "tool_axe", name: "Топор", kind: "tool", rarity: "common", qty: 1, tag: "Инструмент", desc: "Лесопилка · износ ~7д.", iconSrc: "/barn-icons/tool-axe.png", durability: 7, durabilityMax: 7 },
  { id: "tool_pick", name: "Кирка", kind: "tool", rarity: "common", qty: 1, tag: "Инструмент", desc: "Рудник / карьер · износ ~7д.", iconSrc: "/barn-icons/tool-pick.png", durability: 7, durabilityMax: 7 },
  { id: "tool_rod", name: "Удочка", kind: "tool", rarity: "common", qty: 1, tag: "Инструмент", desc: "Рыбная заводя (+ наживка).", iconSrc: "/barn-icons/tool-rod.png", durability: 7, durabilityMax: 7 },
  { id: "potion_heal", name: "Зелье жизни", kind: "potion", rarity: "rare", qty: 2, tag: "Бой · HP", desc: "PvE/PvP: восстановить HP союзнику. Зелёная баночка.", iconSrc: "/barn-icons/potion-nature.png" },
  { id: "potion_energy", name: "Эликсир энергии", kind: "potion", rarity: "rare", qty: 1, tag: "Бой · энергия", desc: "PvE/PvP: +1 энергия (AP) на ход. Золотая баночка.", iconSrc: "/barn-icons/potion-energy.png" },
  { id: "potion_cleanse", name: "Отвар очищения", kind: "potion", rarity: "rare", qty: 2, tag: "Бой · очищение", desc: "PvE/PvP: снять 1 дебафф с союзника. Голубая баночка.", iconSrc: "/barn-icons/potion-cleanse.png" },
  { id: "potion_ember", name: "Мятный отвар", kind: "potion", rarity: "rare", qty: 0, tag: "Алхимия", desc: "Utility / классовый бафф · не боевой слот.", iconSrc: "/barn-icons/potion-ember.png" },
  { id: "rune_shard", name: "Осколок руны", kind: "rune", rarity: "common", qty: 2, tag: "Заточка", desc: "Слабая руна точки · +5% шанс. Шмотка не сгорает при фейле.", iconSrc: "/stitch-assets/kb-v3/items/item-1.webp" },
  { id: "rune_mark", name: "Руна Метки", kind: "rune", rarity: "rare", qty: 1, tag: "Заточка", desc: "Средняя руна точки · +15% шанс. При провале вещь остаётся.", iconSrc: "/stitch-assets/kb-v3/items/item-2.webp" },
  { id: "rune_crest", name: "Гребень руны", kind: "rune", rarity: "epic", qty: 0, tag: "Заточка", desc: "Сильная руна точки · +28% шанс. Дроп из данжей/рейдов.", iconSrc: "/stitch-assets/kb-v3/items/item-3.webp" },
  { id: "blade_iron", name: "Булатный клинок", kind: "craft", rarity: "rare", qty: 0, tag: "Кузница", desc: "Заготовка оружия · кузня Очага.", iconSrc: "/barn-icons/dagger.png" },
  { id: "plate_hearth", name: "Кираса Горна", kind: "craft", rarity: "epic", qty: 0, tag: "Кузница", desc: "Доспех из кузни · smoke craft.", iconSrc: "/barn-icons/chest.png" },
  { id: "scroll_spark", name: "Свиток Искры", kind: "scroll", rarity: "rare", qty: 0, tag: "Свитки", desc: "Боевой свиток · вспышка на 1 ход.", iconSrc: "/stitch-assets/kb-v3/items/item-4.webp" },
  { id: "scroll_ward", name: "Свиток Оберега", kind: "scroll", rarity: "rare", qty: 0, tag: "Свитки", desc: "Боевой свиток · щит союзнику.", iconSrc: "/stitch-assets/kb-v3/items/item-5.webp" },
  { id: "fertilizer", name: "Лунная подкормка", kind: "farm", rarity: "common", qty: 0, tag: "Ферма", desc: "Ускоряет созревание грядок.", iconSrc: "/barn-icons/seeds.png" },
  { id: "breed_milk_essence", name: "Эссенция молока", kind: "breed", rarity: "rare", qty: 0, tag: "Питомник", desc: "Реагент скрещивания.", iconSrc: "/barn-icons/milk.png" },
  { id: "breed_moon_whisker", name: "Лунный ус", kind: "breed", rarity: "rare", qty: 0, tag: "Питомник", desc: "Реагент скрещивания.", iconSrc: "/stitch-assets/kb-v3/items/item-2.webp" },
  { id: "breed_stone_purr", name: "Каменный мур", kind: "breed", rarity: "rare", qty: 0, tag: "Питомник", desc: "Реагент скрещивания.", iconSrc: "/barn-icons/stone.png" },
  { id: "breed_spark_pollen", name: "Искрящая пыльца", kind: "breed", rarity: "rare", qty: 0, tag: "Питомник", desc: "Реагент скрещивания.", iconSrc: "/barn-icons/herbs.png" },
  { id: "breed_tide_scale", name: "Чешуя прилива", kind: "breed", rarity: "rare", qty: 0, tag: "Питомник", desc: "Реагент скрещивания.", iconSrc: "/barn-icons/fish.png" },
  { id: "talisman_mythic_luck", name: "Амулет удачи", kind: "breed", rarity: "epic", qty: 0, tag: "Питомник", desc: "+20% mythic при скрещивании.", iconSrc: "/stitch-assets/kb-v3/items/item-3.webp" },
  { id: "rename_token", name: "Жетон переименования", kind: "consumable", rarity: "rare", qty: 0, tag: "Утилита", desc: "Сменить имя котика или отряда.", iconSrc: "/stitch-assets/kb-v3/items/item-4.webp" },
];

/** Category chrome for craft studio tabs (screen 2). */
const CRAFT_CATEGORY_META = {
  all: {
    tag: "Мастерская Очага",
    banner: "/stitch-ref/home-keeper/craft/art-4.png",
    label: "Все рецепты",
  },
  alchemy: {
    tag: "Алхимический Горн",
    banner: "/stitch-ref/home-keeper/craft/art-4.png",
    label: "Алхимия и Зелья",
    activeLabel: "Алхимия и Зелья (Активно)",
    icon: "science",
  },
  forge: {
    tag: "Кузница Горна",
    banner: "/stitch-ref/home-keeper/craft/art-5.png",
    label: "Кузница и Оружие",
    icon: "hardware",
  },
  scrolls: {
    tag: "Скрипторий Свитков",
    banner: "/stitch-ref/home-keeper/craft/art-2.png",
    label: "Боевые Свитки",
    icon: "auto_stories",
  },
  runes: {
    tag: "Инкрустация Рун",
    banner: "/stitch-ref/home-keeper/craft/art-1.png",
    label: "Инкрустация Рун",
    icon: "diamond",
  },
  farm: {
    tag: "Садовый Стол",
    banner: "/stitch-ref/home-keeper/craft/art-3.png",
    label: "Все для фермы",
    icon: "agriculture",
  },
};

/** Smoke craft recipes (wiki §6 / §8.3 + category pages). */
const CRAFT_RECIPES = [
  {
    id: "potion_life",
    category: "alchemy",
    name: "Зелье жизни",
    outId: "potion_heal",
    outQty: 1,
    costGold: 50,
    energy: 1,
    timeSec: 30,
    rank: "II",
    rankLabel: "Ранг II Зелёное",
    blurb: "В бою: восстановить HP союзнику. Зелёная баночка алхимии.",
    action: "Сварить",
    ingredients: [
      { id: "herbs", qty: 1 },
      { id: "fruit", qty: 1 },
    ],
  },
  {
    id: "potion_energy_brew",
    category: "alchemy",
    name: "Эликсир энергии",
    outId: "potion_energy",
    outQty: 1,
    costGold: 55,
    energy: 1,
    timeSec: 45,
    rank: "III",
    rankLabel: "Ранг III Золотое",
    blurb: "В бою: +1 энергия (AP) на ход. Золотая баночка.",
    action: "Сварить",
    ingredients: [
      { id: "herbs", qty: 1 },
      { id: "milk", qty: 1 },
    ],
  },
  {
    id: "potion_cleanse",
    category: "alchemy",
    name: "Отвар очищения",
    outId: "potion_cleanse",
    outQty: 1,
    costGold: 40,
    energy: 1,
    timeSec: 40,
    rank: "II",
    rankLabel: "Ранг II Голубое",
    blurb: "В бою: снять 1 дебафф с союзника.",
    action: "Сварить",
    ingredients: [
      { id: "herbs", qty: 2 },
      { id: "veggies", qty: 1 },
    ],
  },
  {
    id: "potion_mint",
    category: "alchemy",
    name: "Мятный отвар",
    outId: "potion_ember",
    outQty: 1,
    costGold: 45,
    energy: 1,
    timeSec: 35,
    rank: "II",
    rankLabel: "Ранг II Utility",
    blurb: "Utility / классовый бафф · не боевой слот трея.",
    action: "Сварить",
    ingredients: [
      { id: "herbs", qty: 2 },
      { id: "fish", qty: 1 },
    ],
  },
  {
    id: "forge_blade",
    category: "forge",
    name: "Булатный клинок",
    outId: "blade_iron",
    outQty: 1,
    costGold: 80,
    energy: 2,
    timeSec: 120,
    rank: "IV",
    rankLabel: "Ранг IV Оружие",
    blurb: "Кузница: клинок из железа и дуба для дальнейшей сборки.",
    action: "Ковать",
    ingredients: [
      { id: "iron", qty: 3 },
      { id: "wood", qty: 2 },
    ],
  },
  {
    id: "forge_plate",
    category: "forge",
    name: "Кираса Горна",
    outId: "plate_hearth",
    outQty: 1,
    costGold: 120,
    energy: 2,
    timeSec: 180,
    rank: "V",
    rankLabel: "Ранг V Доспех",
    blurb: "Тяжёлая кираса из слитков и гранита Очага.",
    action: "Ковать",
    ingredients: [
      { id: "iron", qty: 4 },
      { id: "stone", qty: 3 },
    ],
  },
  {
    id: "repair_shovel",
    category: "forge",
    name: "Ремонт лопаты",
    outId: "tool_shovel",
    outQty: 0,
    repairToolId: "tool_shovel",
    costGold: 25,
    energy: 1,
    timeSec: 20,
    rank: "I",
    rankLabel: "Ремонт · tool",
    blurb: "Полный ремонт лопаты: железо + дерево (wiki §8.3).",
    action: "Чинить",
    ingredients: [
      { id: "iron", qty: 1 },
      { id: "wood", qty: 1 },
    ],
  },
  {
    id: "scroll_spark_craft",
    category: "scrolls",
    name: "Свиток Искры",
    outId: "scroll_spark",
    outQty: 1,
    costGold: 60,
    energy: 2,
    timeSec: 90,
    rank: "III",
    rankLabel: "Свиток · урон",
    blurb: "Боевой свиток: вспышка урона в начале хода.",
    action: "Начертать",
    ingredients: [
      { id: "herbs", qty: 2 },
      { id: "wood", qty: 1 },
      { id: "milk", qty: 1 },
    ],
  },
  {
    id: "scroll_ward_craft",
    category: "scrolls",
    name: "Свиток Оберега",
    outId: "scroll_ward",
    outQty: 1,
    costGold: 65,
    energy: 2,
    timeSec: 90,
    rank: "III",
    rankLabel: "Свиток · щит",
    blurb: "Боевой свиток: временный щит союзнику.",
    action: "Начертать",
    ingredients: [
      { id: "herbs", qty: 1 },
      { id: "fish", qty: 2 },
      { id: "stone", qty: 1 },
    ],
  },
  {
    id: "rune_fuse",
    category: "runes",
    name: "Сплав осколка",
    outId: "rune_shard",
    outQty: 1,
    costGold: 35,
    energy: 1,
    timeSec: 60,
    rank: "I",
    rankLabel: "Руна · common",
    blurb: "Сплавить железо и гранит в осколок руны точки.",
    action: "Инкрустировать",
    ingredients: [
      { id: "iron", qty: 1 },
      { id: "stone", qty: 2 },
    ],
  },
  {
    id: "rune_mark_craft",
    category: "runes",
    name: "Руна Метки",
    outId: "rune_mark",
    outQty: 1,
    costGold: 90,
    energy: 2,
    timeSec: 120,
    rank: "III",
    rankLabel: "Руна · rare",
    blurb: "Два осколка + молоко Очага → Руна Метки (+15% точки).",
    action: "Инкрустировать",
    ingredients: [
      { id: "rune_shard", qty: 2 },
      { id: "milk", qty: 1 },
    ],
  },
  {
    id: "farm_fertilizer",
    category: "farm",
    name: "Лунная подкормка",
    outId: "fertilizer",
    outQty: 1,
    costGold: 20,
    energy: 1,
    timeSec: 45,
    rank: "II",
    rankLabel: "Ферма · удобрение",
    blurb: "Подкормка саженцев: ускоряет созревание грядок.",
    action: "Создать",
    ingredients: [
      { id: "veggies", qty: 2 },
      { id: "herbs", qty: 1 },
    ],
  },
  {
    id: "farm_bait",
    category: "farm",
    name: "Наживка ×3",
    outId: "bait",
    outQty: 3,
    costGold: 15,
    energy: 1,
    timeSec: 25,
    rank: "I",
    rankLabel: "Ферма · рыбалка",
    blurb: "Связка наживки для рыбной заводи (×3).",
    action: "Создать",
    ingredients: [
      { id: "fish", qty: 1 },
      { id: "veggies", qty: 1 },
    ],
  },
];

/** Zone id → harvested mat id (farm smoke). */
const FARM_ZONE_LOOT = {
  wheat: "veggies",
  herbs: "herbs",
  garden: "herbs",
  orchard: "fruit",
  fishing: "fish",
  wood: "wood",
  mine: "iron",
  stone: "stone",
  forge: "iron",
  alchemist: "herbs",
};

/** Wiki §2 daily mins — qty per successful harvest action. */
const FARM_HARVEST_QTY = {
  wood: 3,
  iron: 2,
  stone: 2,
  veggies: 1,
  fruit: 1,
  herbs: 1,
  fish: 3,
};

/** Zone → required tool (null = craft post, no field tool). */
const FARM_ZONE_TOOL = {
  wheat: "tool_shovel",
  herbs: "tool_shovel",
  garden: "tool_shovel",
  orchard: "tool_shovel",
  fishing: "tool_rod",
  wood: "tool_axe",
  mine: "tool_pick",
  stone: "tool_pick",
  forge: null,
  alchemist: null,
};

const TOOL_DURABILITY_MAX = 7;
const FARM_TOOL_IDS = ["tool_shovel", "tool_axe", "tool_pick", "tool_rod"];

/** Stitch map pin → zone id(s). Matched by pin card text. */
const FARM_MAP_PIN_MATCHERS = [
  { zoneIds: ["mine"], re: /Железная Штольня/i, filter: "mines" },
  { zoneIds: ["stone"], re: /Каменоломня/i, filter: "mines" },
  { zoneIds: ["wood"], re: /Дубовая Лесопилка/i, filter: "mines" },
  { zoneIds: ["forge", "alchemist"], re: /Мастерские Очага|Дом Хранителя/i, filter: "craft" },
  { zoneIds: ["wheat", "herbs", "garden", "orchard"], re: /Сады, Овощи/i, filter: "crops" },
  { zoneIds: ["fishing"], re: /Рыбацкий Стан/i, filter: "fish" },
];

const FARM_STOCK_CAPS = {
  cropBundle: 500,
  wood: 2500,
  stone: 1500,
  iron: 1000,
  fish: 4000,
};

const MARKET_STOCK = [
  { id: "seed_wheat", name: "Семена пшеницы", price: 15, kind: "seed", gated: false, matId: "seeds", buyQty: 5, iconSrc: "/barn-icons/seeds.png" },
  { id: "seed_herb", name: "Семена трав", price: 20, kind: "seed", gated: false, matId: "seeds", buyQty: 5, iconSrc: "/barn-icons/seeds.png" },
  { id: "seed_mint", name: "Семена мяты", price: 25, kind: "seed", gated: false, matId: "seeds", buyQty: 5, iconSrc: "/barn-icons/seeds.png" },
  { id: "tool_shovel", name: "Лопата", price: 50, kind: "tool", gated: false, matId: "tool_shovel", buyQty: 1, iconSrc: "/barn-icons/tool-shovel.png" },
  { id: "tool_axe", name: "Топор", price: 55, kind: "tool", gated: false, matId: "tool_axe", buyQty: 1, iconSrc: "/barn-icons/tool-axe.png" },
  { id: "tool_pick", name: "Кирка", price: 60, kind: "tool", gated: false, matId: "tool_pick", buyQty: 1, iconSrc: "/barn-icons/tool-pick.png" },
  { id: "tool_rod", name: "Удочка", price: 70, kind: "tool", gated: false, matId: "tool_rod", buyQty: 1, iconSrc: "/barn-icons/tool-rod.png" },
  { id: "bait_worm", name: "Наживка · червяк", price: 12, kind: "bait", gated: false, matId: "bait", buyQty: 5, iconSrc: "/barn-icons/fish.png" },
  { id: "bait_shiny", name: "Наживка · блесна", price: 28, kind: "bait", gated: false, matId: "bait", buyQty: 5, iconSrc: "/barn-icons/fish.png" },
  { id: "res_wood", name: "Бревно", price: 8, kind: "resource", gated: false, matId: "wood", buyQty: 1, iconSrc: "/barn-icons/wood.png" },
  { id: "res_ore", name: "Руда", price: 12, kind: "resource", gated: false, matId: "iron", buyQty: 1, iconSrc: "/barn-icons/iron.png" },
  { id: "craft_herb_bundle", name: "Пучок трав (крафт)", price: 18, kind: "ingredient", gated: false, matId: "herbs", buyQty: 3, iconSrc: "/barn-icons/herbs.png" },
  { id: "potion_heal", name: "Зелье жизни", price: 40, kind: "potion", gated: false, matId: "potion_heal", buyQty: 1, iconSrc: "/barn-icons/potion-nature.png" },
  { id: "potion_energy", name: "Эликсир энергии", price: 55, kind: "potion", gated: false, matId: "potion_energy", buyQty: 1, iconSrc: "/barn-icons/potion-energy.png" },
  { id: "potion_cleanse", name: "Отвар очищения", price: 45, kind: "potion", gated: false, matId: "potion_cleanse", buyQty: 1, iconSrc: "/barn-icons/potion-cleanse.png" },
];

/** Farm Soon zones — map pins + dock list (Phase 6 / SL stub). */
const FARM_ZONES = [
  { id: "wheat", label: "Пшеничные грядки", kind: "crop", role: "farmer" },
  { id: "herbs", label: "Аптекарские грядки", kind: "crop", role: "farmer" },
  { id: "garden", label: "Бахча & мята", kind: "crop", role: "farmer" },
  { id: "orchard", label: "Яблоневый сад", kind: "crop", role: "farmer" },
  { id: "fishing", label: "Рыбная заводя", kind: "water", role: "fisher" },
  { id: "wood", label: "Дубовая лесопилка", kind: "gather", role: "woodcutter" },
  { id: "mine", label: "Рудник", kind: "gather", role: "miner" },
  { id: "stone", label: "Гранитный карьер", kind: "gather", role: "stonemason" },
  { id: "forge", label: "Кузня", kind: "craft", role: "blacksmith" },
  { id: "alchemist", label: "Склад алхимика", kind: "craft", role: "alchemist" },
];

/** Pass ACTIVE autofarm toggles — UI only; server ticks later. */
const AUTOFARM_TOGGLES = [
  {
    id: "autofarm_crops",
    label: "Фермеры: сбор + посев",
    detail: "нужны seeds с Рынка",
  },
  {
    id: "autofarm_alchemy",
    label: "Mats → алхимик → зелья",
    detail: "auto-craft potions",
  },
  {
    id: "autofarm_gather",
    label: "Дровосек / шахтёр / каменотёс → кузнец",
    detail: "auto-gather",
  },
  {
    id: "autofarm_blacksmith",
    label: "Кузнец: auto-craft выбранных",
    detail: "item id list stub",
  },
  {
    id: "autofarm_fish",
    label: "Рыбная заводя: auto-cast",
    detail: "нужна наживка",
  },
];
const PASS_ACTIVE_TIP = "Активируй боевой пасс";

const SHOP_STUB_ROWS = [
  { id: "iap_yarn", label: "IAP · пряжа / донат", detail: "yarn packs", gated: false },
  { id: "pass_buy", label: "Боевой пасс (сет + герой)", detail: "гарант сет · финал герой", gated: false },
  { id: "fish_pack_s", label: "Пак рыбок S · 500", detail: "fish coins", gated: false },
  { id: "fish_pack_m", label: "Пак рыбок M · 2000", detail: "fish coins", gated: false },
  { id: "breed_milk_essence", label: "Эссенция молока", detail: "nursery mat · Soon", gated: true },
  { id: "breed_moon_whisker", label: "Лунный ус", detail: "nursery mat · Soon", gated: true },
  { id: "breed_stone_purr", label: "Каменный мур", detail: "nursery mat · Soon", gated: true },
  { id: "breed_spark_pollen", label: "Искрящая пыльца", detail: "nursery mat · Soon", gated: true },
  { id: "breed_tide_scale", label: "Чешуя прилива", detail: "nursery mat · Soon", gated: true },
  { id: "talisman_mythic_luck", label: "Талисман удачи (+20%)", detail: "IAP yarn · Phase 6", gated: true },
  { id: "armor_grey_plate", label: "PvP броня · grey R1 plate", detail: "PvP shop · Rank 1", gated: false },
  { id: "armor_grey_pendant", label: "PvP кулон · grey R1", detail: "PvP shop · Rank 1", gated: false },
  { id: "pvp_set_green", label: "PvP сет · green R2", detail: "PvP shop · Rank 2", gated: false },
  { id: "battle_coin_gear", label: "PvP gear за battle coins", detail: "medals → PvP shop", gated: true },
  { id: "potion_heal_pack", label: "Зелье жизни ×10", detail: "бой · +HP · green", gated: false, matId: "potion_heal", buyQty: 10, price: 110, iconSrc: "/barn-icons/potion-nature.png" },
  { id: "potion_energy_pack", label: "Эликсир энергии ×10", detail: "бой · +1 AP · gold", gated: false, matId: "potion_energy", buyQty: 10, price: 150, iconSrc: "/barn-icons/potion-energy.png" },
  { id: "potion_cleanse_pack", label: "Отвар очищения ×10", detail: "бой · −1 дебафф · blue", gated: false, matId: "potion_cleanse", buyQty: 10, price: 120, iconSrc: "/barn-icons/potion-cleanse.png" },
];

/** Codex knowledge base — titles/bodies from docs/game-wiki.md where possible. */
// CODEX_FILTERS / CODEX_TOPICS live in /codex-topics.js


const PASS_REWARDS = [
  { lvl: 1, free: "pass.reward.fish_50", gold: "pass.reward.yarn_10" },
  { lvl: 2, free: "pass.reward.scrap", gold: "pass.reward.box_r1" },
  { lvl: 3, free: "pass.reward.bowl", gold: "pass.reward.box_rank" },
  { lvl: 4, free: "pass.reward.ticket", gold: "pass.reward.armor_piece" },
];

const PASS_SEASON_DAYS = 30;
/** Soft-launch Origin pass strip — 15 columns (finale at 15). */
const ORIGIN_PASS_DAYS = 15;
const PASS_XP_PER_LEVEL = 3000;
const PASS_ICON = {
  gold: "/stitch-assets/pass-icons/gold.webp",
  fish: "/barn-icons/fish.webp",
  herbs: "/barn-icons/herbs.webp",
  veggies: "/barn-icons/veggies.webp",
  fruit: "/barn-icons/fruit.webp",
  milk: "/barn-icons/milk.webp",
  potions: "/barn-icons/potions.webp",
  potionHeal: "/stitch-assets/pass-icons/potion-heal.webp?v=cut4",
  potionEnergy: "/stitch-assets/pass-icons/potion-energy.webp?v=cut4",
  potionCleanse: "/stitch-assets/pass-icons/potion-cleanse.webp?v=cut4",
  potionHealX3: "/stitch-assets/pass-icons/potion-heal-x3.webp?v=cut4",
  potionEnergyX3: "/stitch-assets/pass-icons/potion-energy-x3.webp?v=cut4",
  potionCleanseX3: "/stitch-assets/pass-icons/potion-cleanse-x3.webp?v=cut4",
  potionTrio: "/stitch-assets/pass-icons/potion-trio.webp?v=cut4",
  ring: "/barn-icons/ring.webp",
  chest: "/barn-icons/chest.webp",
  catBox: "/stitch-assets/pass-icons/cat-box.webp",
  seeds: "/barn-icons/seeds.webp",
  wood: "/barn-icons/wood.webp",
  iron: "/barn-icons/iron.webp",
  stone: "/barn-icons/stone.webp",
  scroll: "/barn-icons/seal-paw.webp",
  tome: "/barn-icons/seal-warehouse.webp",
  amulet: "/barn-icons/ring.webp",
  collar: "/barn-icons/collar.webp",
  cloak: "/barn-icons/chest.webp",
  belt: "/barn-icons/collar.webp",
  helm: "/barn-icons/helmet.webp",
  boots: "/barn-icons/boots.webp",
  panzer: "/barn-icons/guard.webp",
  gloves: "/barn-icons/dagger.webp",
  dragonSet: "/barn-icons/guard.webp",
  sunBars: "/stitch-assets/pass-icons/cat-box.webp",
  freeBox: "/barn-icons/chest.webp",
  rune: "/barn-icons/seal-paw.webp",
  set: "/barn-icons/guard.webp",
  weapon: "/barn-icons/dagger.webp",
};

/** Low-chance PvE gear / rune tables — gear is the CP key for dungeons / raids / sieges. */
const PVE_LOOT_CHANCE = {
  campaign: { gear: 0.07, rune: 0.2, setByChapter: { 1: "grey", 2: "green", 3: "blue", 4: "yellow", 5: "purple" } },
  dungeonBoss: { gear: 0.12, rune: 0.32 },
  dungeonNode: { gear: 0.03, rune: 0.12 },
  raidBoss: { gear: 0.18, rune: 0.4 },
  raidNode: { gear: 0.05, rune: 0.18 },
};

const RUNE_DROP_WEIGHTS = [
  { id: "rune_shard", w: 65 },
  { id: "rune_mark", w: 28 },
  { id: "rune_crest", w: 7 },
];

const RUNE_ENHANCE = {
  rune_shard: { bonus: 0.05, label: "Осколок" },
  rune_mark: { bonus: 0.15, label: "Метка" },
  rune_crest: { bonus: 0.28, label: "Гребень" },
};

/** Elven-18 combat heroes — season finale chest picks one you do not own. */
const HERO_CHEST_POOL = [
  "shop_tank_fire",
  "shop_tank_water",
  "shop_tank_wind",
  "shop_fighter_fire",
  "shop_fighter_water",
  "shop_fighter_wind",
  "shop_assassin_fire",
  "shop_assassin_water",
  "shop_assassin_wind",
  "shop_ranger_fire",
  "shop_ranger_water",
  "shop_ranger_wind",
  "shop_mage_fire",
  "shop_mage_water",
  "shop_mage_wind",
  "shop_support_fire",
  "shop_support_water",
  "shop_support_wind",
];

/** Soft-launch pass: free = 1 jar/day (G→B→Y), elite = RGB trio/day; finales at 15. */
const PASS_SEASON_TRACK = (() => {
  // Green → blue → yellow (user order).
  const freeCycle = [
    { name: "Зелье жизни ×1", img: PASS_ICON.potionHeal, grant: { type: "mat", id: "potion_heal", amount: 1 } },
    { name: "Отвар очищения ×1", img: PASS_ICON.potionCleanse, grant: { type: "mat", id: "potion_cleanse", amount: 1 } },
    { name: "Эликсир энергии ×1", img: PASS_ICON.potionEnergy, grant: { type: "mat", id: "potion_energy", amount: 1 } },
  ];
  const eliteDaily = {
    name: "Связка зелий ×3",
    img: PASS_ICON.potionTrio,
    grant: { type: "potion_trio", amount: 1 },
  };
  const rows = [];
  for (let day = 1; day <= PASS_SEASON_DAYS; day++) {
    const free =
      day === ORIGIN_PASS_DAYS || day === PASS_SEASON_DAYS
        ? { name: day === ORIGIN_PASS_DAYS ? "3,000 рыбок" : "10,000 рыбок", img: PASS_ICON.gold, grant: { type: "fish", amount: day === ORIGIN_PASS_DAYS ? 3000 : 10000 } }
        : freeCycle[(day - 1) % freeCycle.length];
    const elite =
      day === ORIGIN_PASS_DAYS || day === PASS_SEASON_DAYS
        ? { name: "Коробка с котиком", img: PASS_ICON.catBox, tag: "ФИНАЛ", grant: { type: "hero_chest" } }
        : eliteDaily;
    rows.push({ day, free, elite });
  }
  return rows;
})();

const state = {
  locale: "ru",
  loc: {},
  liveOps: null,
  liveOpsMeta: {},
  tab: "hub",
  primary: "combat",
  soon: null,
  battle: null,
  lastBattleFxKey: null,
  lastResult: null,
  selectedKeep: null,
  tutorial: null,
  logLines: [],
  shopTab: "offers",
  marketTab: "buy",
  wallet: { gold: 0, milk: 0, energy: "0/0", gems: 0 },
  profile: null, // GrantStarterKit smoke (§5.1)
  ownedPotions: [],
  /** Soft-launch QA social (login1–4) — friends + DM peer. */
  friends: [],
  chatPeer: null,
  chatChannel: "dm",
  chatMessages: [],
  marketLots: [
    { id: "lot_1", name: "craft_herb_bundle", bid: 40, side: "npc", kind: "ingredient" },
    { id: "lot_2", name: "scrap_pile", bid: 25, side: "npc", kind: "resource" },
    { id: "lot_3", name: "res_wood×5", bid: 30, side: "npc", kind: "resource" },
    { id: "lot_4", name: "res_ore×3", bid: 28, side: "npc", kind: "resource" },
    { id: "lot_5", name: "potion_spark_claw", bid: 55, side: "npc", kind: "potion" },
  ],
  auctionLots: [
    { id: "auc_1", name: "shop_tank_fire", bid: 900, kind: "cat" },
    { id: "auc_2", name: "shop_fighter_water", bid: 850, kind: "cat" },
    { id: "auc_3", name: "shop_mage_water", bid: 980, kind: "cat" },
    { id: "auc_4", name: "armor_grey_plate", bid: 150, kind: "armor" },
    { id: "auc_5", name: "armor_grey_pendant", bid: 120, kind: "armor" },
    { id: "auc_6", name: "weapon_wood_claw", bid: 200, kind: "weapon" },
    { id: "auc_7", name: "weapon_flint_bow", bid: 260, kind: "weapon" },
    { id: "auc_8", name: "craft_mint_bundle", bid: 70, kind: "ingredient" },
  ],
  auctionQuery: "",
  auctionCat: "all",
  auctionRank: "all",
  codexEntryId: "class_sets",
  codexFilter: "all",
  codexQuery: "",
  codexRead: {},
  codexRankFocus: 6,
  guildBattleSize: 3,
  passActiveStub: false,
  /** True after purchasing season battle pass (grants guaranteed gear set). */
  passOwned: false,
  passSetGranted: false,
  passLevel: 14,
  passXp: 1800,
  passClaimed: { free: {}, elite: {} },
  passTrackCentered: false,
  /** Last rune id used for forge enhance. */
  enhanceRuneId: "rune_shard",
  autofarm: {
    autofarm_crops: false,
    autofarm_alchemy: false,
    autofarm_gather: false,
    autofarm_blacksmith: false,
    autofarm_fish: false,
  },
  /**
   * Local HUD gear catalog — R1–R8 armor (PvP+PvE) + class weapons.
   * Armor/trinket: all roles. Weapons/offhand: `roles` gate.
   * Identical pieces stack via `qty` (GEAR_HERO_STOCK = 18).
   */
  gearCatalog: buildGearCatalogSeed(),
  /** Derived from gearCatalog + barnMats (D-028 + MF-153 smoke). */
  barnCatalog: [],
  /** Local farm/tool/potion stock — HUD smoke, not server SoT. */
  barnMats: JSON.parse(JSON.stringify(BARN_MATS_SEED)),
  barnCatFilter: "all",
  barnRarityFilter: "all",
  barnSearch: "",
  barnFocus: null,
  barnCapMax: 256,
  craftRecipeId: "potion_life",
  craftCategory: "alchemy",
  craftAuto: false,
  /** Local stub persist on; set false to prefer GET /api/dev/gear (Wave B). */
  gearStubLocal: true,
  /** D-030 breeding HUD stub (GET /api/dev/breeding when loaded). */
  breedingStub: null,
  breedFatherId: null,
  breedMotherId: null,
  breedPickSlot: null,
  /** D-031 collection HUD stub. */
  collectionStub: null,
  colRoleFilter: "all",
  colSearch: "",
  colSelectedId: null,
  colPresetIndex: 0,
  colDrag: null,
  /** Active equip lane in HUD: pve | pvp (separate loadouts). */
  equipLane: "pve",
  /** catId → slot → item id (legacy alias → equippedPveByCat). */
  equippedByCat: {},
  equippedPveByCat: {},
  equippedPvpByCat: {},
  homeBagFilter: "all",
  homeRarityFilter: "all",
  homeRoleFilter: "all",
  /** Origin Отряд «Все котики» role chip (OX_TEAM_ROLE_FILTERS). */
  oxTeamRoleFilter: "all",
  homeBagFocus: null,
  selectedCatId: null,
  /** Farm zones: farmer hired + crop cycle (local stub). */
  farmState: {},
  farmBag: [],
  clan: null, // { name, members: string[], createdAt }
  wireMode: "hub",
  loggedIn: false,
  selectedStageId: YARD_STAGE,
  battleMode: "pve", // pve | practice | boss | dungeon | guild_demo | pvp
  dungeonCoop: null, // content/dungeons_coop_v1.json
  dungeonRewards: null, // content/dungeon_rewards_v1.json
  dungeonRares: null, // content/dungeon_rares.json
  selectedDungeonId: "scarlet",
  /** Unified lobby catalog: all | dungeon | raid (replaces open/heroic chips). */
  dungeonCatalogFilter: "all",
  /** Selected catalog card kind on shared dungeon/raid lobby. */
  dungeonLobbyKind: "dungeon",
  dungeonPath: "short", // short | long — голосование после 1-го отряда
  dungeonPathLocked: false,
  dungeonPathVoteOpen: false,
  dungeonPathVotes: { short: 0, long: 0, myVote: null, botsDone: false },
  dungeonFork: "left", // long F2: left | right
  dungeonNodeIndex: 0,
  dungeonPartyCode: null,
  dungeonPartyPollTimer: null,
  dungeonParty: [
    { slot: 0, name: "Вы", ready: true, local: true },
    { slot: 1, name: "Слот 2", ready: false },
    { slot: 2, name: "Слот 3", ready: false },
    { slot: 3, name: "Слот 4", ready: false },
  ],
  /** Solo QA stub: one player fills party + picks 3 heroes, full dungeon run. */
  dungeonSoloStub: false,
  /** Collection preset index for dungeon 3v3 wing (0=PvE … 2=Данж). */
  dungeonSquadId: "2",
  /** Practice dojo selected squad — templateIds, max 3; starts empty. */
  practiceSquad: [],
  practiceFilterRole: "",
  practiceFilterEl: "",
  /** Practice load overlay progress (0–100) + timer handle. */
  practiceLoadPct: 0,
  raidLoadPct: 0,
  raidLoadTimer: null,
  practiceLoadTimer: null,
  /** PvP arena: preset id, active 3-cat squad (front→mid→rear), MM stub foe. */
  pvpArenaMode: "ranked",
  pvpArenaSquadId: "1",
  pvpSquad: ["shop_tank_fire", "shop_fighter_fire", "shop_support_water"],
  pvpOpponentTeam: null,
  pvpOpponentName: "",
  /** D-057: bot-MM stub on by default; off → /api/dev/pvp/mm real queue. */
  pvpBotMmStub: true,
  /** D-061: live MM seat 0|1, shared matchId, ordered teams, poll handle. */
  pvpSeat: 0,
  pvpMatchId: "",
  pvpLiveHuman: false,
  pvpTeam1: null,
  pvpTeam2: null,
  pvpPollTimer: null,
  pvpSearching: false,
  pvpSearchTimer: null,
  pvpSearchTick: null,
  pvpSearchPoll: null,
  pvpSearchStartedAt: 0,
  pvpLoadPct: 0,
  pvpLoadTimer: null,
  pvpStarting: false,
  /** PvE campaign (MF-151): chapter 1–5, stage entrance|tunnel|boss. */
  pveChapter: 1,
  pveChapterPage: 0,
  pveStage: "entrance",
  pveLoadPct: 0,
  pveLoadTimer: null,
  /** D-039 · carryAlive across chapter levels; living restored at MaxHP next CreatePvE. */
  pveCarryAlive: [true, true, true],
  /** True while auto-starting next Mythmir wave after f1/f2 win. */
  pveAdvancingWave: false,
  /** D-039 · post-fight fatigue until ts (ms); SL stub via liveops pve_fatigue_stub. */
  pveFatigueUntil: 0,
  /** True while opponent 6-card face-down discard throw VFX is playing. */
  oppThrowPlaying: false,
  /** True while SubmitAction is in flight (blocks double-tap). */
  actionBusy: false,
  /** Space must be pressed twice within window to end turn (accidental-tap guard). */
  endTurnArmed: false,
  /** D-053 · selected hand cards this turn (tap = toggle; ЗАВЕРШИТЬ ХОД commits). */
  handSelection: [],
  /** True while playing selected cards then endTurn. */
  turnCommitPlaying: false,
  /** In-fight auto-battle toggle (client AI loop; PvP + practice/PvE HUD). */
  pvpAutoBattle: false,
  /** Local fight potion tray qty (HUD smoke — Phase 1 sim rejects ActionPotion). */
  pvpFightPots: { heal: 1, energy: 1, cleanse: 1 },
  bossWaveIndex: 0,
  campaign: null,
  bossFirst: null,
  /** Raid legion lobby (docs/raids · content/campaign/raids_sl.json). */
  raidsCatalog: null,
  raidId: "myaurra",
  raidPath: "short", // short | long — фиксируется голосованием после 1-го отряда
  raidPathLocked: false,
  raidPathNodeIndex: 0,
  raidPathVoteOpen: false,
  raidPathVotes: { short: 0, long: 0, myVote: null, botsDone: false },
  raidLegionCount: 0,
  /** 12-slot legion roster: { row, col, role, sub, templateId, name_ru } */
  raidLegion: [],
  raidAttemptsLeft: 3,
  raidWeeklyLocked: false,
  /** When «Строй» from raid → viewFormation shows 12-cat legion editor. */
  formationMode: "",
  /** Preview 4×3 board before CreatePvE (final fight art comes later). */
  raidBattlePreview: false,
  /** Solo QA stub: one player owns all 12 legion slots for full raid smoke. */
  raidSoloStub: false,
  /** Lobby party 12 (hard size · qa G6) — ready statuses before deploy modal. */
  raidPartyCode: null,
  raidParty: Array.from({ length: RAID_PARTY_SIZE }, (_, i) => ({
    slot: i,
    name: i === 0 ? "Вы" : `Слот ${i + 1}`,
    ready: false,
    local: i === 0,
    empty: i !== 0,
  })),
  /** Center «Состав легиона» modal after all Ready. */
  raidDeployOpen: false,
  raidDeployConfirmed: false,
  /** Center 4×3 (12) after Ready in dungeon lobby — same board as raid (D-064). */
  dungeonDeployOpen: false,
  dungeonDeployConfirmed: false,
  /** CatIds allowed in center deploy — snapshot of right-side team (D-064). */
  dungeonDeployPoolIds: [],
  raidLastLoot: null,
  /** Live turn countdown (mode-aware via battleTurnTimerSec). */
  battleTurnLeft: BATTLE_TURN_TIMER_SEC,
  battleTurnTimer: null,
  battleTurnKey: "",
  progress: {
    pveWins: 0,
    practiceWins: 0,
    pvpWins: 0,
    clearedFights: {}, // stageId -> true
    dungeon: {
      keys: {},
      firstClear: {},
      rares: [],
      mats: {},
      runs: 0,
      keysSeeded: false,
    },
    raidLootClaimed: false,
  },
};

/** Seed for warehouse stub reset / API mirror (D-028). */
const GEAR_CATALOG_SEED = JSON.parse(JSON.stringify(state.gearCatalog));

/** Armor/weapon sets that drop as PvE-only copies (shop sells PvP lane only). */
const PVE_SET_IDS = PVE_SET_IDS_SEED;
/** Dungeon → typical PvE set rank drop (boss). Higher = easier clears vs fixed monster HP. */
const DUNGEON_PVE_SET_DROP = {
  scarlet: "grey",
  howl: "green",
  whisper: "blue",
};
const RAID_PVE_SET_DROP = {
  myaurra: "yellow",
  talass: "purple",
  vulcan: "red",
};

function withGearLane(item, lane) {
  const next = {
    ...item,
    lane,
    qty: Number(item.qty) > 0 ? Number(item.qty) : GEAR_HERO_STOCK,
    enhance: item.enhance || 0,
    enhanceCap: item.enhanceCap || Math.max(5, (item.rank || 1) * 2),
  };
  if (lane === "pve") {
    next.pveOnly = true;
    next.id = item.id.startsWith("pve_") ? item.id : `pve_${item.id}`;
    next.name = item.name?.startsWith("PvE ·") ? item.name : `PvE · ${item.name}`;
  } else {
    next.pveOnly = false;
    if (!next.name?.startsWith("PvP ·") && !item.id.startsWith("pve_")) {
      next.name = item.name;
    }
  }
  return next;
}

function buildPveGearSeedFromPvp(pvpItems) {
  const out = [];
  for (const item of pvpItems) {
    if (item.lane === "pve" || item.pveOnly) continue;
    const isSet = item.set && PVE_SET_IDS.includes(item.set);
    const isWeapon = item.slot === "weapon" || item.slot === "shield";
    if (!isSet && !isWeapon) continue;
    out.push(withGearLane(item, "pve"));
  }
  return out;
}

/** Normalize seed: shop/catalog defaults to PvP; dungeon rares stay PvE. Smoke stock ×18. */
(function seedGearLanes() {
  for (const g of state.gearCatalog) {
    if (g.pveOnly || g.lane === "pve") {
      g.lane = "pve";
      g.pveOnly = true;
    } else {
      g.lane = "pvp";
      g.pveOnly = false;
    }
    if (g.qty == null || g.qty < GEAR_HERO_STOCK) g.qty = GEAR_HERO_STOCK;
    if (g.enhance == null) g.enhance = 0;
    if (g.enhanceCap == null) g.enhanceCap = Math.max(5, (g.rank || 1) * 2);
  }
  const pveSeed = buildPveGearSeedFromPvp(state.gearCatalog);
  const have = new Set(state.gearCatalog.map((g) => g.id));
  for (const g of pveSeed) {
    if (!have.has(g.id)) {
      state.gearCatalog.push(g);
      have.add(g.id);
    }
  }
  GEAR_CATALOG_SEED.length = 0;
  for (const g of state.gearCatalog) GEAR_CATALOG_SEED.push(JSON.parse(JSON.stringify(g)));
})();

function equipMapForLane(lane = state.equipLane) {
  if (lane === "pvp") {
    if (!state.equippedPvpByCat) state.equippedPvpByCat = {};
    return state.equippedPvpByCat;
  }
  if (!state.equippedPveByCat) state.equippedPveByCat = {};
  return state.equippedPveByCat;
}

function syncEquippedAlias() {
  state.equippedByCat = equipMapForLane(state.equipLane || "pve");
}

function gearLaneOf(item) {
  if (!item) return "pvp";
  if (item.lane === "pve" || item.pveOnly) return "pve";
  return item.lane === "pvp" ? "pvp" : "pvp";
}

/** How many copies of this gear id are currently worn (lane-scoped). */
function gearWornCount(gearId, lane = state.equipLane || "pve") {
  if (!gearId) return 0;
  const map = equipMapForLane(lane);
  let n = 0;
  for (const eq of Object.values(map || {})) {
    for (const id of Object.values(eq || {})) {
      if (id === gearId) n += 1;
    }
  }
  return n;
}

function gearOwnedQty(item) {
  if (!item) return 0;
  return Math.max(0, Number(item.qty) || 0);
}

/** Free copies left in bag/barn for this stack. */
function gearAvailableQty(item, lane = state.equipLane || "pve") {
  if (!item) return 0;
  return Math.max(0, gearOwnedQty(item) - gearWornCount(item.id, lane));
}

const $ = (id) => document.getElementById(id);

/** Drop FOUC splash once a real screen (or boot error) is painted under it. */
function dismissBootSplash() {
  const splash = $("mfBootSplash");
  document.body.classList.add("is-hud-ready");
  if (!splash || splash.hidden) return;
  splash.setAttribute("aria-busy", "false");
  splash.classList.add("is-leaving");
  const done = () => {
    splash.hidden = true;
    splash.classList.remove("is-leaving");
  };
  splash.addEventListener("transitionend", done, { once: true });
  window.setTimeout(done, 450);
}

function t(key, fallback = key) {
  const entry = state.loc[key];
  if (!entry) return fallback;
  return entry[state.locale] || entry.ru || entry.en || fallback;
}

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), 2200);
}

function unlockN() {
  const n = state.liveOps?.limits?.pve_unlock_n;
  return typeof n === "number" ? n : PVE_UNLOCK_N;
}

function totalUnlockWins() {
  return (state.progress.pveWins || 0) + (state.progress.practiceWins || 0);
}

function pvpUnlocked() {
  return totalUnlockWins() >= unlockN();
}

function hideGateTip() {
  const banner = $("gateTipBanner");
  if (banner) banner.classList.add("hidden");
  clearTimeout(hideGateTip._t);
}

function showGateTip(custom) {
  const msg = custom || t("gate.tip.rank", GATE_TIP);
  toast(msg);
  const banner = $("gateTipBanner");
  if (banner) {
    banner.textContent = msg;
    banner.classList.remove("hidden");
    clearTimeout(hideGateTip._t);
    // Never leave an orphan tip button floating on Tavern/Home after a gated click.
    hideGateTip._t = setTimeout(() => hideGateTip(), 2400);
  }
}

function ensureDungeonProgress() {
  if (!state.progress.dungeon || typeof state.progress.dungeon !== "object") {
    state.progress.dungeon = {
      keys: {},
      firstClear: {},
      rares: [],
      mats: {},
      runs: 0,
      keysSeeded: false,
    };
  }
  const d = state.progress.dungeon;
  if (!d.keys || typeof d.keys !== "object") d.keys = {};
  if (!d.firstClear || typeof d.firstClear !== "object") d.firstClear = {};
  if (!Array.isArray(d.rares)) d.rares = [];
  if (!d.mats || typeof d.mats !== "object") d.mats = {};
  if (typeof d.runs !== "number") d.runs = 0;
  return d;
}

function seedDungeonKeysIfNeeded() {
  const d = ensureDungeonProgress();
  if (d.keysSeeded || !state.dungeonCoop?.starterKeys) return;
  for (const [id, n] of Object.entries(state.dungeonCoop.starterKeys)) {
    if (typeof d.keys[id] !== "number") d.keys[id] = Number(n) || 0;
  }
  d.keysSeeded = true;
  persistProgress();
}

function persistProgress() {
  try {
    ensureDungeonProgress();
    localStorage.setItem("mythfel_sl_progress", JSON.stringify(state.progress));
  } catch (_) {}
}

function gearStorageKey() {
  const uid = state.session?.userId || state.profile?.userId;
  return uid ? `mythfel_sl_gear_${uid}` : "mythfel_sl_gear";
}

function persistGearStub() {
  try {
    syncEquippedAlias();
    localStorage.setItem(
      gearStorageKey(),
      JSON.stringify({
        version: GEAR_STUB_VERSION,
        gearCatalog: state.gearCatalog,
        equipLane: state.equipLane || "pve",
        equippedByCat: state.equippedByCat,
        equippedPveByCat: state.equippedPveByCat,
        equippedPvpByCat: state.equippedPvpByCat,
        barnCapMax: state.barnCapMax,
        barnMats: state.barnMats,
      }),
    );
  } catch (_) {}
}

function loadProgress() {
  try {
    const raw = localStorage.getItem("mythfel_sl_progress");
    if (raw) {
      const parsed = JSON.parse(raw);
      state.progress = {
        pveWins: parsed.pveWins || 0,
        practiceWins: parsed.practiceWins || 0,
        pvpWins: parsed.pvpWins || 0,
        clearedFights: parsed.clearedFights || {},
        dungeon: parsed.dungeon || {
          keys: {},
          firstClear: {},
          rares: [],
          mats: {},
          runs: 0,
          keysSeeded: false,
        },
      };
    }
  } catch (_) {}
  ensureDungeonProgress();
}

/** Append seed items missing from persisted catalog (e.g. new rings). */
function mergeGearCatalogSeed() {
  const byId = new Map((state.gearCatalog || []).map((g) => [g.id, g]));
  for (const seed of GEAR_CATALOG_SEED) {
    const have = byId.get(seed.id);
    if (!have) {
      const copy = JSON.parse(JSON.stringify(seed));
      state.gearCatalog.push(copy);
      byId.set(seed.id, copy);
      continue;
    }
    // Canon piece stats (R7/R8 totals). Keep the player's qty and enhance.
    have.atk = seed.atk || 0;
    have.hp = seed.hp || 0;
    have.def = seed.def || 0;
    have.spd = seed.spd || 0;
    have.crit = seed.crit || 0;
    if (seed.set) have.set = seed.set;
    if (seed.slot) have.slot = seed.slot;
  }
}

function mergeBarnMatsSeed() {
  if (!Array.isArray(state.barnMats)) state.barnMats = [];
  const rename = {
    potion_mana: "potion_cleanse",
    potion_nature: "potion_heal",
  };
  for (const m of state.barnMats) {
    const next = rename[m.id];
    if (!next) continue;
    const existing = state.barnMats.find((x) => x.id === next);
    if (existing) {
      existing.qty = (existing.qty || 0) + (m.qty || 0);
      m.qty = 0;
      m.id = `__retired_${m.id}`;
    } else {
      const seed = BARN_MATS_SEED.find((s) => s.id === next);
      m.id = next;
      if (seed) {
        m.name = seed.name;
        m.desc = seed.desc;
        m.tag = seed.tag;
        m.iconSrc = seed.iconSrc;
      }
    }
  }
  state.barnMats = state.barnMats.filter((m) => !String(m.id || "").startsWith("__retired_"));
  const have = new Set(state.barnMats.map((m) => m.id));
  for (const seed of BARN_MATS_SEED) {
    if (have.has(seed.id)) continue;
    state.barnMats.push(JSON.parse(JSON.stringify(seed)));
  }
  for (const m of state.barnMats) {
    if (m.kind === "tool" || String(m.id || "").startsWith("tool_")) ensureToolDurability(m);
  }
}

function loadGearStub() {
  try {
    const raw = localStorage.getItem(gearStorageKey()) || localStorage.getItem("mythfel_sl_gear");
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const stale = Number(parsed.version || 0) < GEAR_STUB_VERSION;
    if (stale) {
      // Drop old turquoise / pre-R7–R8 catalogs; reseed from GEAR_CATALOG_SEED.
      state.gearCatalog = JSON.parse(JSON.stringify(GEAR_CATALOG_SEED));
      state.equippedPveByCat = {};
      state.equippedPvpByCat = {};
      state.equippedByCat = {};
      state.barnCapMax = Math.max(256, Number(parsed.barnCapMax) || 256);
      if (Array.isArray(parsed.barnMats) && parsed.barnMats.length) {
        state.barnMats = parsed.barnMats;
        mergeBarnMatsSeed();
      }
      syncEquippedAlias();
      persistGearStub();
      return;
    }
    if (Array.isArray(parsed.gearCatalog) && parsed.gearCatalog.length) {
      state.gearCatalog = parsed.gearCatalog;
      mergeGearCatalogSeed();
      for (const g of state.gearCatalog) {
        if (!g.lane) g.lane = g.pveOnly ? "pve" : "pvp";
        if (g.qty == null) g.qty = GEAR_HERO_STOCK;
        if (g.enhance == null) g.enhance = 0;
        if (g.enhanceCap == null) g.enhanceCap = Math.max(5, (g.rank || 1) * 2);
        if (g.set === "turquoise") g.set = "blue";
        if (String(g.id || "").includes("turquoise_")) {
          g.id = String(g.id).replace(/turquoise_/g, "blue_");
        }
      }
    }
    if (parsed.equipLane === "pve" || parsed.equipLane === "pvp") {
      state.equipLane = parsed.equipLane;
    }
    if (parsed.equippedPveByCat && typeof parsed.equippedPveByCat === "object") {
      state.equippedPveByCat = parsed.equippedPveByCat;
    }
    if (parsed.equippedPvpByCat && typeof parsed.equippedPvpByCat === "object") {
      state.equippedPvpByCat = parsed.equippedPvpByCat;
    }
    if (parsed.equippedByCat && typeof parsed.equippedByCat === "object") {
      if (!Object.keys(state.equippedPveByCat || {}).length) {
        state.equippedPveByCat = JSON.parse(JSON.stringify(parsed.equippedByCat));
      }
      if (!Object.keys(state.equippedPvpByCat || {}).length) {
        state.equippedPvpByCat = JSON.parse(JSON.stringify(parsed.equippedByCat));
      }
    }
    syncEquippedAlias();
    if (typeof parsed.barnCapMax === "number" && parsed.barnCapMax > 0) {
      state.barnCapMax = Math.max(parsed.barnCapMax, 256);
    }
    if (Array.isArray(parsed.barnMats) && parsed.barnMats.length) {
      state.barnMats = parsed.barnMats;
      mergeBarnMatsSeed();
    }
  } catch (_) {}
}

/** Wave B: optional GET /api/dev/gear when gearStubLocal=false; else keep local seed/persist. */
async function bootGearCatalog() {
  if (state.gearStubLocal !== false) {
    syncBarnFromGear();
    return;
  }
  try {
    const { data } = await api("/api/dev/gear");
    if (Array.isArray(data?.items) && data.items.length) {
      state.gearCatalog = data.items;
      if (typeof data.cap === "number") state.barnCapMax = data.cap;
      persistGearStub();
    }
  } catch (_) {
    state.gearCatalog = JSON.parse(JSON.stringify(GEAR_CATALOG_SEED));
  }
  syncBarnFromGear();
}

/** D-030: load breeding stub JSON (not live breed). */
async function bootBreedingStub() {
  try {
    const { data } = await api("/api/dev/breeding");
    if (data && typeof data === "object") state.breedingStub = data;
  } catch (_) {
    try {
      const res = await fetch("/breeding-stub.json", { cache: "no-store" });
      if (res.ok) state.breedingStub = await res.json();
    } catch (__) {
      state.breedingStub = {
        stub: true,
        mythicChanceLabel: "малый",
        ctaLabel: "СКОРО · ПОДНИМИ РАНГ",
        mats: [],
        incubator: { used: 0, max: 4, slots: [] },
      };
    }
  }
}

function log(msg, which = "battle") {
  const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
  state.logLines.unshift(line);
  if (state.logLines.length > 40) state.logLines.length = 40;
  const el = which === "pvp" ? $("pvpLog") : $("battleLog");
  if (el) el.textContent = state.logLines.slice(0, 12).join("\n");
}

const _apiInflight = new Map();
const _apiStaticCache = new Map();
const STATIC_API_RE = /^\/(?:content\/[\w.-]+\.json|loc\.json|api\/dev\/(?:gear|breeding|collection))$/;

async function api(path, opts = {}) {
  const method = String(opts.method || "GET").toUpperCase();
  const isStaticGet = method === "GET" && STATIC_API_RE.test(path);
  if (isStaticGet && _apiStaticCache.has(path)) {
    return _apiStaticCache.get(path);
  }
  if (isStaticGet && _apiInflight.has(path)) {
    return _apiInflight.get(path);
  }
  const run = (async () => {
    const res = await fetch(apiUrl(path), {
      ...opts,
      headers: {
        Accept: "application/json",
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(opts.headers || {}),
      },
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      const err = new Error(
        typeof data === "string" ? data : data?.error || data?.raw || text || res.statusText,
      );
      err.status = res.status;
      err.data = data;
      throw err;
    }
    const out = { data, headers: res.headers };
    if (isStaticGet) _apiStaticCache.set(path, out);
    return out;
  })();
  if (isStaticGet) {
    _apiInflight.set(path, run);
    run.finally(() => _apiInflight.delete(path));
  }
  return run;
}

async function loadLoc() {
  const { data } = await api("/loc.json");
  state.loc = data || {};
}

async function bootLiveOps() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const { data, headers } = await api(`/api/liveops/v1/liveops.json`, {
      headers: { "X-Client-Region": CLIENT_REGION },
      signal: ctrl.signal,
    });
    state.liveOps = data;
    syncMvpBetaBodyClass();
    state.liveOpsMeta = {
      version: headers.get("X-LiveOps-Version") || data?.version || "?",
      sig: headers.get("X-LiveOps-Signature") || "",
      alg: headers.get("X-LiveOps-Signature-Alg") || "",
    };
  } catch (err) {
    if (!isApkLocal()) throw err;
    // Packaged fixture — HUD boots even if apkhost is still down.
    const data = await fetchApkStubJson("liveops.json");
    state.liveOps = data;
    syncMvpBetaBodyClass();
    state.liveOpsMeta = { version: data?.version || "apk-stub", sig: "stub", alg: "" };
    console.warn("bootLiveOps fallback apk-stub", err?.message || err);
  } finally {
    clearTimeout(timer);
  }
}

async function checkBattle() {
  const { data } = await api("/api/battle/healthz");
  return data?.ok === true;
}

function featureFlags() {
  return state.liveOps?.feature_flags || {};
}

/** MVP Beta feature flag (D-066 / D-067 · FULL-SPEC §1.1). */
function isMvpBeta() {
  try {
    const q = new URLSearchParams(location.search).get("mvp_beta");
    if (q === "0" || q === "false") return false;
    if (q === "1" || q === "true") return true;
  } catch (_) {}
  if (state.liveOps?.feature_flags && "mvp_beta" in state.liveOps.feature_flags) {
    return !!state.liveOps.feature_flags.mvp_beta;
  }
  return true;
}

function syncMvpBetaBodyClass() {
  document.body?.classList?.toggle("mvp-beta", isMvpBeta());
}

const MVP_HIDDEN_TABS = new Set([
  "farm",
  "craft",
  "gear",
  "breeding",
  "trade_hub",
  "tavern",
  "market",
  "auction",
  // battle_hub unlocked for Origin «Бои» modes (D-070) — practice · Mythmir PvE · PvP
  "boss_dungeon",
  "boss_raid",
  "raid_battle",
  "guild_battle",
  "guild_hub",
  "guild",
  "guild_members",
  "guild_tech",
  "guild_treasury",
  "chat_guild",
  "soon_clan",
  "rating_dungeon",
  "rating_raid",
  "rating_guilds",
  "armor_sets",
  "class_sets",
  "equip_cards",
]);

const MVP_CODEX_IDS = new Set([
  "battle_core",
  "heroes_atlas",
  "heroes_skills",
  "hp_classes",
  "levels_stats",
  "elements",
  "formation",
  "practice",
  "mythmir_pve",
  "pvp_modes",
  "ratings",
  "tickets_energy",
  "potions",
  "collection",
  "shop",
  "pass",
  "mifius_coin",
  "currencies",
  "starter",
  "crossplay",
]);

/** Nav projection: Full/SL = locked D-033 NAV; mvp_beta = narrow D-067 slice. */
function visibleNav() {
  if (!isMvpBeta()) return NAV;
  return [
    { id: "pass", key: "nav.primary.pass", label: "Боевой пропуск", route: "pass", tabs: [] },
    {
      id: "character",
      key: "nav.primary.character",
      label: "Дом Хранителя",
      route: "home",
      tabs: [
        { id: "home", key: "nav.sub.home" },
        { id: "collection", key: "nav.sub.collection" },
      ],
    },
    { id: "trade", key: "nav.primary.shop", label: "Магазин", route: "shop", tabs: [] },
    {
      id: "combat",
      key: "nav.primary.combat",
      label: "Бои",
      route: "pve",
      tabs: [
        { id: "practice", key: "nav.sub.practice" },
        { id: "pve", key: "nav.sub.pve" },
        { id: "pvp", key: "nav.sub.pvp", gated: "pvp" },
      ],
    },
    { id: "ratings", key: "nav.primary.ratings", label: "Рейтинги", route: "rating_players", tabs: [] },
    {
      id: "friends",
      key: "nav.primary.chats",
      label: "Друзья",
      route: "chat_friends",
      tabs: [
        { id: "chat_friends", key: "nav.sub.chat_friends" },
        { id: "chat_global", key: "nav.sub.chat_global" },
      ],
    },
    { id: "knowledge", key: "nav.primary.knowledge", label: "База знаний", route: "codex", tabs: [] },
    { id: "news", key: "nav.primary.news", label: "Новости", route: "news", tabs: [] },
  ];
}

function clientPlatform() {
  if (window.Telegram?.WebApp?.initData) return "telegram";
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  return "web";
}

async function syncMvpStateFromServer() {
  const uid = state.session?.userId || state.profile?.userId;
  if (!uid) return null;
  try {
    const { data } = await api(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`);
    if (!data?.ok) return null;
    state.mvpState = data;
    if (data.profile) {
      // presets are local SL stub (D-054) — don't let mvp/state wipe squads 1–3.
      const keepPresets = state.profile?.presets;
      const keepAutopicked = state._colAutopicked;
      state.profile = { ...(state.profile || {}), ...data.profile };
      if (Array.isArray(keepPresets) && keepPresets.length) state.profile.presets = keepPresets;
      if (keepAutopicked) state._colAutopicked = keepAutopicked;
      state.passOwned = !!data.pass?.owned;
      state.passActiveStub = !!data.pass?.active;
      state.passLevel = Number(data.pass?.level || state.passLevel || 1);
      state.passXp = Number(data.pass?.xp || 0);
      if (data.linkedEmail) {
        const s = loadSettingsState();
        s.email = data.linkedEmail;
        saveSettingsState();
      }
    }
    renderCurrency();
    return data;
  } catch {
    return null;
  }
}

/** Smoke / stub: pass ACTIVE until real passActiveUntil from profile. */
function passActive() {
  const until = state.profile?.passActiveUntil;
  if (until) {
    const ts = typeof until === "number" ? until : Date.parse(until);
    if (Number.isFinite(ts) && ts > Date.now()) return true;
  }
  if (state.mvpState?.pass) return !!state.mvpState.pass.active;
  if (state.passActiveStub) return true;
  return false;
}

function showPassGateTip() {
  showGateTip(t("gate.tip.pass", PASS_ACTIVE_TIP));
}

function logicalViewId() {
  if (state.battle && !state.battle.result) {
    // PvE live fight reuses practice HUD (cutouts + hand + FX). Painted #viewPveFight is stub chrome only.
    if (state.battleMode === "boss") {
      return "viewRaidBattle";
    }
    if (
      state.battleMode === "practice" ||
      state.battleMode === "pve" ||
      state.battleMode === "dungeon"
    ) {
      return "viewPracticeFight";
    }
    if (state.battleMode === "pvp") return "viewPvpFight";
    return "viewBattle";
  }
  if (state.raidBattlePreview) return "viewRaidBattle";
  // Mid-chapter / mid-dungeon wave clear / in-flight next CreatePvE: keep fight HUD (no victory).
  if (
    (state.battleMode === "pve" &&
      (state.pveAdvancingWave ||
        (state.battle?.result === "p1_win" && !state.lastResult))) ||
    (state.battleMode === "dungeon" &&
      (state.dungeonAdvancing ||
        (state.battle?.result === "p1_win" && !state.lastResult)))
  ) {
    return "viewPracticeFight";
  }
  if (state.battle?.result && state.lastResult) {
    // Win and lose share the painted victory form; render* swaps title + winner squad.
    if (state.battleMode === "practice") return "viewVictoryHall";
    if (state.battleMode === "pve") return "viewPveVictory";
    if (state.battleMode === "pvp") return "viewPvpVictory";
    if (state.lastResult.result === "p1_win" && state.battleMode === "boss") {
      return "viewResultWin";
    }
    return state.lastResult.result === "p1_win" ? "viewResultWin" : "viewResultLose";
  }
  if (state.soon === "clan_boss" && (state.tab === "guild" || state.tab === "clans")) {
    return "viewSoonClan";
  }
  if (state.soon === "farm" && state.tab === "farm") return "viewSoonFarm";
  if (state.soon === "nursery" && state.tab === "breeding") return "viewSoon";

  const map = {
    hub: "viewHub",
    login: "viewLogin",
    settings: "viewSettings",
    practice: "viewPractice",
    codex: "viewCodex",
    yard: "viewYard",
    pve: "viewYard",
    battle_hub: "viewBattleHub",
    formation: "viewFormation",
    boss_dungeon: "viewBossDungeon",
    /** Raid shares dungeon lobby (4×3 пати · filter Рейд · center deploy). */
    boss_raid: "viewBossDungeon",
    raid_battle: "viewRaidBattle",
    battle: "viewBattle",
    pvp: "viewPvp",
    pve_load: "viewPveLoad",
    pve_fight: "viewPveFight",
    pve_victory: "viewPveVictory",
    pvp_load: "viewPvpLoad",
    pvp_fight: "viewPvpFight",
    pvp_victory: "viewPvpVictory",
    collection: "viewCollection",
    trade_hub: "viewTradeHub",
    shop: "viewShop",
    market: "viewMarket",
    tavern: "viewTavern",
    pass: "viewPass",
    gear: "viewGear",
    home: "viewHome",
    heroes: "viewHeroes",
    armor_sets: "viewCodex",
    class_sets: "viewCodex",
    equip_cards: "viewEquipCards",
    craft: "viewCraft",
    breeding: "viewBreeding",
    farm: "viewSoonFarm",
    soon_clan: "viewSoonClan",
    auction: "viewAuction",
    guild: "viewGuild",
    guild_hub: "viewGuildHub",
    guild_members: "viewGuildMembers",
    guild_tech: "viewGuildTech",
    guild_treasury: "viewGuildTreasury",
    guild_battle: "viewGuildBattle",
    chat_global: "viewChatGlobal",
    chat_guild: "viewChatGuild",
    chat_friends: "viewChatFriends",
    rating_players: "viewRatingPlayers",
    rating_dungeon: "viewRatingDungeon",
    rating_raid: "viewRatingRaid",
    rating_guilds: "viewRatingGuilds",
    news: "viewNews",
  };
  return map[state.tab] || "viewHub";
}

function wireModeFor(viewId) {
  if (
    viewId === "viewVictoryHall" ||
    viewId === "viewPveVictory" ||
    viewId === "viewPvpVictory" ||
    viewId === "viewResultWin" ||
    viewId === "viewResultLose" ||
    viewId === "viewResult"
  ) {
    return "result";
  }
  if (viewId === "viewSoonFarm" || viewId === "viewSoonClan" || viewId === "viewSoon") {
    return "soon";
  }
  const special = {
    viewBossDungeon: "boss_dungeon",
    viewBossRaid: "boss_dungeon",
    viewGuildBattle: "guild_battle",
    viewChatGlobal: "chat_global",
    viewChatGuild: "chat_guild",
    viewChatFriends: "chat_friends",
    viewRatingPlayers: "rating_players",
    viewRatingDungeon: "rating_dungeon",
    viewRatingRaid: "rating_raid",
    viewRatingGuilds: "rating_guilds",
  };
  if (special[viewId]) return special[viewId];
  return viewId.replace(/^view/, "").toLowerCase();
}

/** Old 12-archetype plates (tank-a … support-b) → elven-18 role×element art. */
const LEGACY_HERO_ART = {
  "tank-a": "tank-fire",
  "tank-b": "tank-water",
  "fighter-a": "fighter-fire",
  "fighter-b": "fighter-water",
  "assassin-a": "assassin-fire",
  "assassin-b": "assassin-water",
  "ranger-a": "ranger-fire",
  "ranger-b": "ranger-water",
  "mage-a": "mage-fire",
  "mage-b": "mage-water",
  "support-a": "support-water",
  "support-b": "support-wind",
};

function rewriteLegacyHeroArt(src) {
  if (!src || typeof src !== "string") return src;
  const m = src.match(/\/cat-heroes\/(tank|fighter|assassin|ranger|mage|support)-([ab])\.webp/);
  if (!m) return src;
  const next = LEGACY_HERO_ART[`${m[1]}-${m[2]}`];
  if (!next) return src;
  return src
    .replace(/\/cat-heroes\/[^/?]+\.webp/, `/cat-heroes/${next}.webp`)
    .replace(/\?v=[^&]*/, "?v=gear18c");
}

function hydrateViewImages(root) {
  if (!root) return;
  root.querySelectorAll("img[data-mf-src]").forEach((img) => {
    const src = rewriteLegacyHeroArt(String(img.getAttribute("data-mf-src") || "").trim());
    if (!src) {
      img.removeAttribute("data-mf-src");
      img.removeAttribute("src");
      return;
    }
    if (img.getAttribute("src") === src) {
      img.removeAttribute("data-mf-src");
      return;
    }
    img.decoding = "async";
    if (!img.dataset.mfErrBound) {
      img.dataset.mfErrBound = "1";
      img.addEventListener("error", () => {
        if (img.dataset.mfErrSrc === img.getAttribute("src")) return;
        img.dataset.mfErrSrc = img.getAttribute("src") || "";
        img.removeAttribute("src");
      });
    }
    img.setAttribute("src", src);
    img.removeAttribute("data-mf-src");
  });
  root.querySelectorAll("[data-mf-bg]").forEach((el) => {
    const url = String(el.getAttribute("data-mf-bg") || "").trim();
    if (!url) {
      el.removeAttribute("data-mf-bg");
      return;
    }
    el.style.backgroundImage = `url("${url}")`;
    el.removeAttribute("data-mf-bg");
  });
}

let lastShownViewId = null;
const BATTLE_VIEW_IDS = new Set([
  "viewPracticeFight",
  "viewPvpFight",
  "viewRaidBattle",
  "viewBattle",
]);

function showView(id) {
  if (lastShownViewId && lastShownViewId !== id && BATTLE_VIEW_IDS.has(lastShownViewId)) {
    skipCombatFx();
  }
  lastShownViewId = id;
  // D-074: Origin chrome off during live fight — full-bleed Axie board.
  const liveFight = BATTLE_VIEW_IDS.has(id);
  document.documentElement.classList.toggle("mf-in-live-fight", liveFight);
  document.body?.classList?.toggle("mf-in-live-fight", liveFight);
  // #app > section: hide EVERY direct child section, including wireframe pads
  // (section.wf-block with empty id). Filtering to [id^=view] left those pads
  // visible and blanked Training/hubs after #137 (same symptom class as #135).
  for (const el of document.querySelectorAll("#app > section")) {
    el.classList.toggle("hidden", el.id !== id);
  }
  // Soft-launch HTML also ejects stitch stages to body>section when nested
  // wireframe </main> closes #app early (practice/yard/pvp/…). Toggle those too.
  for (const el of document.querySelectorAll("body > section[id^='view']")) {
    el.classList.toggle("hidden", el.id !== id);
  }
  // Orphan wireframe pads that landed as body siblings — never stage hosts.
  for (const el of document.querySelectorAll("body > section.wf-block")) {
    el.classList.add("hidden");
  }
  // When the active stage is a body sibling, collapse #app so an empty shell
  // does not reserve a blank band above Training/yard/guild (D-025 nav stays).
  const active = document.getElementById(id);
  const ejected = !!(active && active.parentElement === document.body);
  $("app")?.classList.toggle("hidden", ejected);
  hydrateViewImages(active);
  // Keep logical aliases present for verify-nav probes
  if (id === "viewResultWin" || id === "viewResultLose") {
    $("viewResult")?.classList.add("hidden");
  }
  // Warm current + next-likely screen art (not every chapter / every pack).
  if (id === "viewLogin") preloadScreenBgs("login", "yard");
  else if (id === "viewYard") preloadScreenBgs("yard", "dojoLoad", "dojo");
  else if (id === "viewBossRaid") preloadScreenBgs("raidLoad");
  else if (id === "viewPractice" || id === "viewPracticeLoad") {
    preloadScreenBgs("dojoLoad", "dojo");
    prefetchSquadCardArt(combatSquadForPrefetch());
  } else if (id === "viewPracticeFight") {
    preloadScreenBgs("dojo", "pveVictory", "victoryHall", "resultWin");
    prefetchSquadCardArt(combatSquadForPrefetch());
  } else if (id === "viewPvpLoad") preloadScreenBgs("pvpLoad", "pvpLoadTeams", "arenaInterior");
  else if (id === "viewPvpFight") preloadScreenBgs("arenaInterior", "pvpVictory");
  else if (id === "viewPveVictory" || id === "viewVictoryHall" || id === "viewPvpVictory") {
    preloadScreenBgs("pveVictory", "victoryHall", "pvpVictory", "yard");
  } else if (id === "viewResultWin") {
    preloadScreenBgs("resultWin");
  }
  state.wireMode = wireModeFor(id);
  updateWireDock();
}

function updateWireDock() {
  const mode = state.wireMode;
  // Soft-launch Stitch screens: no wire footer (D-029). Dock keeps legacy viewBattle hand/board only.
  const dock = $("wireDock");
  const suppress = mode !== "battle";
  document.body.classList.toggle("mythfel-farm", state.tab === "farm");
  if (dock) dock.classList.toggle("wire-dock-suppressed", suppress);
  if (suppress) $("resultBanner")?.classList.add("hidden");
  for (const el of document.querySelectorAll("#wireDock [data-for]")) {
    const match = el.getAttribute("data-for") === mode;
    el.classList.toggle("wire-hidden", !match);
  }
}

function normalizedPath() {
  const path = location.pathname.replace(/\/+$/, "");
  return path || "/";
}

function passAddressOpen() {
  return normalizedPath() === "/pass";
}

function craftAddressOpen() {
  return normalizedPath() === "/craft";
}

function heroAddressOpen() {
  return normalizedPath() === "/hero";
}

function barnAddressOpen() {
  return normalizedPath() === "/barn";
}

function breedingAddressOpen() {
  return normalizedPath() === "/breeding";
}

function squareAddressOpen() {
  return normalizedPath() === "/square";
}

function frontsAddressOpen() {
  return normalizedPath() === "/fronts";
}

function pveAddressOpen() {
  return normalizedPath() === "/pve";
}

function pvpLoadAddressOpen() {
  return normalizedPath() === "/pvp-load";
}

function pveLoadAddressOpen() {
  return normalizedPath() === "/pve-load";
}

function codexAddressOpen() {
  return normalizedPath() === "/codex";
}

function newsAddressOpen() {
  return normalizedPath() === "/news";
}

function loginAddressOpen() {
  return normalizedPath() === "/home";
}

function screenAddressFor(tab) {
  if (tab === "pass") return "/pass";
  if (tab === "craft") return "/craft";
  if (tab === "home") return "/hero";
  if (tab === "gear") return "/barn";
  if (tab === "breeding") return "/breeding";
  if (tab === "trade_hub") return "/square";
  if (tab === "battle_hub") return "/fronts";
  if (tab === "yard" || tab === "pve") return "/pve";
  if (tab === "pve_load") return "/pve-load";
  if (tab === "pvp_load") return "/pvp-load";
  if (tab === "codex" || tab === "knowledge") return "/codex";
  if (tab === "news") return "/news";
  if (tab === "settings") return "/settings";
  if (tab === "login") return "/home";
  return "/";
}

function settingsAddressOpen() {
  return normalizedPath() === "/settings";
}

function syncScreenAddress(tab) {
  const path = screenAddressFor(tab);
  if (normalizedPath() === path) return;
  history.pushState({ tab }, "", path + location.search + location.hash);
}

function navigate(tab, { soon = null, clearBattle = true, primary = null, fromGate = false } = {}) {
  if (clearBattle) {
    state.battle = null;
    state.selectedKeep = null;
  }
  // legacy aliases
  if (tab === "clans") tab = "guild";
  if (tab === "more") {
    tab = "farm";
    soon = soon || "farm";
  }
  if (tab === "soon") {
    tab = "farm";
    soon = "farm";
  }
  if (tab === "battle") tab = "formation";
  // Sets / armor atlas → live KB arsenal sheet (etalon), not old encyclopedia hosts
  if (tab === "class_sets" || tab === "armor_sets") {
    state.codexEntryId = "class_sets";
    tab = "codex";
    primary = primary || "character";
  }
  // Heroes atlas → База знаний shell + left topic list (nav-ia: atlas from codex)
  if (tab === "heroes") {
    state.codexEntryId = "heroes_atlas";
    tab = "codex";
    primary = primary || "knowledge";
  }
  // База знаний primary (D-033) — open the codex
  if (tab === "knowledge") {
    tab = "codex";
    primary = primary || "knowledge";
  }
  if (tab === "mythmir") {
    tab = isMvpBeta() ? "yard" : "battle_hub";
    primary = primary || "combat";
  }
  // MVP Beta (D-066 / D-067): redirect hidden Stage-2 tabs to News roadmap.
  if (isMvpBeta() && MVP_HIDDEN_TABS.has(tab)) {
    tab = "news";
    primary = "news";
    soon = null;
    toast(
      t(
        "news.redirect_tip",
        "Этот раздел выйдет в Большом обновлении (Этап 2). Подробности в Новостях!",
      ),
    );
  }
  // Inline formation: keep combat primary highlighted even though it is not a subtab.
  if (tab === "formation" && primary == null) primary = "combat";
  // Shared lobby (D-062): one nav tab «Походы». boss_raid = deep-link → raid filter, then collapse.
  if (tab === "boss_raid") {
    state.dungeonCatalogFilter = "raid";
    state.dungeonLobbyKind = "raid";
    tab = "boss_dungeon";
  } else if (tab === "boss_dungeon") {
    state.dungeonCatalogFilter = "all";
    state.dungeonLobbyKind = "dungeon";
    state.raidDeployOpen = false;
  }

  // Day-1: all forms present. Gated tabs still open, but tip on entry for meta gates.
  const navTab = findNavTabMeta(tab)?.tab || TABS.find((x) => x.id === tab);
  let tipShown = false;
  if (tab === "breeding") {
    showGateTip(
      t(
        "gate.tip.breeding",
        "Питомник: обычные → мифики (малый шанс). Пока — подними ранг в боях",
      ),
    );
    tipShown = true;
  } else if (navTab?.gated && tab !== "pvp") {
    showGateTip();
    tipShown = true;
  }
  if ((tab === "pvp" || tab === "pvp_load") && !pvpUnlocked()) {
    showGateTip(t("gate.tip.pvp", "PvP откроется после 3 побед в Мифмире или тренировке"));
    tipShown = true;
  }
  if (!tipShown) hideGateTip();

  if (tab === "settings" && state.tab && state.tab !== "settings" && state.tab !== "login") {
    state.prevTab = state.tab;
  }
  state.tab = tab;
  state.soon = soon;
  // Farm still has Soon art sheet, but form is present (not hidden).
  if (tab === "farm") state.soon = "farm";
  if (tab === "soon_clan") state.soon = "clan_boss";
  if (tab === "breeding" && !state.soon) state.soon = null;
  if (tab === "guild_battle" && soon == null) state.soon = null;
  if (tab === "guild" && soon == null) state.soon = null;

  const group = findNavForTab(tab);
  state.primary = primary || group?.id || state.primary || "combat";
  // Login chrome: hide nav while on login
  document.body.classList.toggle("mythfel-login", tab === "login");
  syncScreenAddress(tab);
  renderAll();
}

function renderLocale() {
  const box = $("localeSwitch");
  box.innerHTML = "";
  for (const code of ["ru", "en"]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = code.toUpperCase();
    b.classList.toggle("active", state.locale === code);
    b.addEventListener("click", () => {
      state.locale = code;
      renderAll();
    });
    box.appendChild(b);
  }
}

function renderCurrency() {
  const set = (id, v) => {
    const el = $(id);
    if (el) el.textContent = String(v);
  };
  const p = state.profile;
  const mvp = isMvpBeta();
  const bowlsCap = state.mvpState?.limits?.bowlsCap ?? (passActive() ? (mvp ? 4 : 6) : 3);
  const pvpCap = state.mvpState?.limits?.pvpTicketsCap ?? (passActive() ? 10 : 5);
  // Prefer §5.1 grant currencies when profile loaded (soft brand = Мифиус / MIFOUS)
  const gold = p ? p.fish : state.wallet.gold;
  const milk = p ? `${p.bowls}/${bowlsCap}` : state.wallet.milk;
  const energy = p ? `${p.pvpTickets}/${pvpCap}` : state.wallet.energy;
  const gems = p ? p.yarn : state.wallet.gems;
  set("curGold", gold);
  set("curMilk", milk);
  set("curEnergy", energy);
  set("curGems", gems);
  set("navGold", gold);
  set("navMilk", milk);
  set("navEnergy", energy);
  set("navGems", gems);
  const rank = mvp
    ? t("mvp.badge", "MVP Beta")
    : state.locale === "ru"
      ? "Ур. 1 · Soft Launch"
      : "Lv. 1 · Soft Launch";
  set("brandSub", rank);
  set("navRank", rank);
}

/** Apply GrantStarterKit payload (§5.1) — client never invents rewards. */
function applyStarterGrant(profile) {
  state.profile = profile;
  state.ownedPotions = (profile.potions || []).map((x) => x.potionId || x.id);
  state.wallet = {
    gold: profile.fish,
    milk: profile.bowls,
    energy: `${profile.pvpTickets}/5`,
    gems: profile.yarn,
  };
  const cats = profile?.cats || [];
  if (!state.selectedCatId && cats.length) {
    state.selectedCatId =
      cats.find((c) => c.templateId === "starter_fighter_fire")?.catId ||
      cats.find((c) => c.templateId === "shop_fighter_fire")?.catId ||
      cats.find((c) => c.role !== "farm")?.catId ||
      cats[0].catId;
  }
  for (const lane of ["pve", "pvp"]) {
    const map = equipMapForLane(lane);
    for (const c of cats) {
      if (!map[c.catId]) {
        map[c.catId] = emptyEquipSlots();
      } else {
        for (const slot of HOME_SLOT_ORDER) {
          if (!(slot in map[c.catId])) map[c.catId][slot] = null;
        }
      }
    }
  }
  syncEquippedAlias();
  if (!profile?.qaFullKit) ensureStarterPveGrey();
  for (const z of FARM_ZONES) {
    if (!state.farmState[z.id]) {
      state.farmState[z.id] = {
        farmer: null,
        planted: false,
        ready: false,
        crop: z.kind === "crop" ? "seed_wheat" : z.id === "fishing" ? "bait" : null,
      };
    }
  }
  // Grant ships only presets[0]. Restore local 4-squad edits (D-054); seed after elven roster when possible.
  if (typeof ensureOriginElvenRosterOwned === "function") ensureOriginElvenRosterOwned();
  if (typeof loadCollectionPresetsLocal === "function") loadCollectionPresetsLocal();
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
}

/**
 * QA equal kit (login1–4): full gear catalog ×18, all sets dressable,
 * battle potions ×999, each combat cat wears best gear both lanes.
 */
function applyQaFullKit(profile) {
  if (!profile?.qaFullKit) return;
  state.gearCatalog = JSON.parse(JSON.stringify(GEAR_CATALOG_SEED));
  for (const g of state.gearCatalog) {
    g.qty = GEAR_HERO_STOCK;
  }
  ensureBarnMats();
  for (const id of ["potion_heal", "potion_energy", "potion_cleanse"]) {
    const seed = BARN_MATS_SEED.find((m) => m.id === id);
    let mat = state.barnMats.find((m) => m.id === id);
    if (!mat && seed) {
      mat = JSON.parse(JSON.stringify(seed));
      state.barnMats.push(mat);
    }
    if (mat) {
      const fromProfile = (profile.potions || []).find(
        (p) => (p.potionId || p.id) === id,
      );
      mat.qty = Number(fromProfile?.count ?? 999) || 999;
    }
  }
  state.ownedPotions = ["potion_heal", "potion_energy", "potion_cleanse"];
  const prevLane = state.equipLane;
  const cats = (profile.cats || []).filter((c) => c.role !== "farm");
  // Catalog already stocks every armor/weapon set ×GEAR_HERO_STOCK (one copy per cat).
  // Quiet-equip best loadout per cat on both lanes (no toast spam).
  for (const lane of ["pve", "pvp"]) {
    state.equipLane = lane;
    const map = equipMapForLane(lane);
    for (const c of cats) {
      if (!map[c.catId]) map[c.catId] = emptyEquipSlots();
      for (const slot of HOME_SLOT_ORDER) {
        const candidates = state.gearCatalog
          .filter((item) => item.slot === slot && canEquipItem(c.catId, item))
          .sort(
            (a, b) =>
              b.atk + b.hp + b.def + b.spd - (a.atk + a.hp + a.def + a.spd),
          );
        map[c.catId][slot] = null;
        const best = candidates.find((item) => gearAvailableQty(item) > 0);
        map[c.catId][slot] = best ? best.id : null;
      }
    }
  }
  state.equipLane = prevLane || "pve";
  syncEquippedAlias();
  syncBarnFromGear();
  persistGearStub();
}

/** LVL1 baseStats from content/cats — sheet ATK is catalog only (hit = card.Atk). DEF only from gear. */
const CONTENT_CAT_BASE = {
  starter_tank_stone: { atk: 4, hp: 50, spd: 3, skill: 2, charm: 4 },
  starter_fighter_fire: { atk: 8, hp: 43, spd: 6, skill: 3, charm: 3 },
  starter_support_water: { atk: 2, hp: 28, spd: 5, skill: 7, charm: 6 },
  shop_tank_fire: { atk: 4, hp: 50, spd: 3, skill: 2, charm: 4 },
  shop_tank_water: { atk: 6, hp: 48, spd: 3, skill: 2, charm: 4 },
  shop_tank_wind: { atk: 4, hp: 50, spd: 4, skill: 3, charm: 4 },
  shop_fighter_fire: { atk: 8, hp: 43, spd: 7, skill: 3, charm: 3 },
  shop_fighter_water: { atk: 10, hp: 45, spd: 5, skill: 3, charm: 3 },
  shop_fighter_wind: { atk: 8, hp: 42, spd: 7, skill: 4, charm: 3 },
  shop_assassin_fire: { atk: 8, hp: 38, spd: 9, skill: 4, charm: 4 },
  shop_assassin_water: { atk: 8, hp: 36, spd: 8, skill: 4, charm: 4 },
  shop_assassin_wind: { atk: 7, hp: 37, spd: 9, skill: 5, charm: 4 },
  shop_ranger_fire: { atk: 7, hp: 35, spd: 8, skill: 4, charm: 3 },
  shop_ranger_water: { atk: 7, hp: 37, spd: 7, skill: 5, charm: 3 },
  shop_ranger_wind: { atk: 7, hp: 35, spd: 8, skill: 5, charm: 3 },
  shop_mage_fire: { atk: 5, hp: 30, spd: 5, skill: 8, charm: 3 },
  shop_mage_water: { atk: 5, hp: 29, spd: 5, skill: 8, charm: 3 },
  shop_mage_wind: { atk: 5, hp: 30, spd: 6, skill: 8, charm: 3 },
  shop_support_fire: { atk: 3, hp: 28, spd: 5, skill: 7, charm: 6 },
  shop_support_water: { atk: 2, hp: 28, spd: 5, skill: 7, charm: 6 },
  shop_support_wind: { atk: 3, hp: 29, spd: 5, skill: 7, charm: 6 },
};
const ROLE_CAT_BASE = {
  tank: { atk: 4, hp: 50, spd: 3, skill: 2, charm: 4 },
  fighter: { atk: 8, hp: 43, spd: 6, skill: 3, charm: 3 },
  assassin: { atk: 8, hp: 38, spd: 9, skill: 4, charm: 4 },
  ranger: { atk: 7, hp: 35, spd: 8, skill: 4, charm: 3 },
  mage: { atk: 5, hp: 30, spd: 5, skill: 8, charm: 3 },
  support: { atk: 2, hp: 28, spd: 5, skill: 7, charm: 6 },
  farm: { atk: 1, hp: 20, spd: 3, skill: 1, charm: 1 },
};

const CAT_MAX_RANK = 15;
const CAT_RANK_AUTO_BONUS = 10;
const CAT_RANK_FREE_POINTS = 10;
const CAT_STAT_KEYS = ["atk", "hp", "def", "spd"];
const CAT_STAT_LABELS_RU = {
  atk: "Сила",
  hp: "Здоровье",
  def: "Защита",
  spd: "Скорость",
};

function catProgStorageKey() {
  const uid = state.session?.userId || state.profile?.userId;
  return uid ? `mythfel_cat_prog_${uid}` : "mythfel_cat_prog";
}

function loadCatProgression() {
  if (state.catProgression && state.breedingState) return;
  try {
    const raw = localStorage.getItem(catProgStorageKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      state.catProgression = parsed.cats && typeof parsed.cats === "object" ? parsed.cats : {};
      state.breedingState = parsed.breeding && typeof parsed.breeding === "object" ? parsed.breeding : null;
      if (Array.isArray(parsed.bredCats) && state.profile && Array.isArray(state.profile.cats)) {
        const have = new Set(state.profile.cats.map((c) => c.catId));
        for (const bc of parsed.bredCats) {
          if (bc && bc.catId && !have.has(bc.catId)) {
            state.profile.cats.push(bc);
            have.add(bc.catId);
          }
        }
      }
    }
  } catch (_) {}
  if (!state.catProgression) state.catProgression = {};
  if (!state.breedingState) {
    state.breedingState = {
      slots: [
        { id: "1", status: "empty", egg: null },
        { id: "2", status: "empty", egg: null },
        { id: "3", status: "empty", egg: null },
        { id: "4", status: "locked", unlockGold: 500, egg: null },
      ],
      bredCats: [],
    };
  }
}

function persistCatProgression() {
  try {
    loadCatProgression();
    const bredCats = (state.profile?.cats || []).filter((c) => c.isBred);
    state.breedingState.bredCats = bredCats;
    localStorage.setItem(
      catProgStorageKey(),
      JSON.stringify({
        cats: state.catProgression,
        breeding: state.breedingState,
        bredCats,
      }),
    );
  } catch (_) {}
}

function getCatProg(catOrId) {
  loadCatProgression();
  const catId = typeof catOrId === "string" ? catOrId : catOrId?.catId;
  if (!catId) {
    return { rank: 1, unspentPoints: 0, allocated: { atk: 0, hp: 0, def: 0, spd: 0 }, generation: 1, mythic: false };
  }
  if (!state.catProgression[catId]) {
    const cat = typeof catOrId === "object" ? catOrId : (state.profile?.cats || []).find((c) => c.catId === catId);
    state.catProgression[catId] = {
      rank: Math.max(1, Number(cat?.rank) || 1),
      unspentPoints: 0,
      allocated: { atk: 0, hp: 0, def: 0, spd: 0 },
      generation: Math.max(1, Number(cat?.generation) || 1),
      mythic: Boolean(cat?.mythic),
    };
  }
  return state.catProgression[catId];
}

function catGeneInfo(catOrId) {
  const prog = getCatProg(catOrId);
  const a = prog.allocated || { atk: 0, hp: 0, def: 0, spd: 0 };
  const vals = CAT_STAT_KEYS.map((k) => ({ key: k, val: Math.max(0, Number(a[k]) || 0) }));
  const total = vals.reduce((s, x) => s + x.val, 0);
  if (total <= 0) {
    return {
      quality: 100,
      status: "Чистые гены",
      tone: "text-secondary",
      barColor: "#34d399",
      dominantKey: null,
      maxShare: 0.25,
      totalAllocated: 0,
    };
  }
  vals.sort((x, y) => y.val - x.val);
  const top = vals[0];
  const maxShare = top.val / total;
  let penalty = 0;
  if (maxShare > 0.35) {
    const ramp = Math.min(1, total / 20);
    penalty = Math.round(((maxShare - 0.35) / 0.65) * 65 * ramp);
  }
  const quality = Math.max(25, Math.min(100, 100 - penalty));
  let status = "Чистые гены";
  let tone = "text-secondary";
  let barColor = "#34d399";
  if (quality < 60) {
    status = "Деградация генов";
    tone = "text-error";
    barColor = "#f87171";
  } else if (quality < 85) {
    status = "Перекос генов";
    tone = "text-primary";
    barColor = "#fbbf24";
  }
  return {
    quality,
    status,
    tone,
    barColor,
    dominantKey: top.key,
    maxShare,
    totalAllocated: total,
  };
}

function catRankUpCost(rank) {
  return Math.max(50, Math.round(rank * 50));
}

function rankUpCat(catId) {
  const prog = getCatProg(catId);
  if (prog.rank >= CAT_MAX_RANK) {
    toast(`Максимальный ранг (${CAT_MAX_RANK}) достигнут`);
    return false;
  }
  const cost = catRankUpCost(prog.rank);
  const gold = state.profile ? Number(state.profile.fish) || 0 : Number(state.wallet?.gold) || 0;
  if (gold < cost) {
    toast(`Нужно ${cost} рыбок для повышения ранга (сейчас ${gold})`);
    return false;
  }
  if (state.profile) state.profile.fish = gold - cost;
  if (state.wallet) state.wallet.gold = gold - cost;
  prog.rank += 1;
  prog.unspentPoints += CAT_RANK_FREE_POINTS;
  persistCatProgression();
  toast(
    `Ранг ${prog.rank}! Все статы +${CAT_RANK_AUTO_BONUS} и +${CAT_RANK_FREE_POINTS} своб. очков`,
  );
  renderTopbar();
  renderHome();
  renderBreeding();
  return true;
}

function allocateCatStat(catId, statKey, amount = 1) {
  if (!CAT_STAT_KEYS.includes(statKey)) return false;
  const prog = getCatProg(catId);
  const n = Math.min(Math.max(1, Number(amount) || 1), prog.unspentPoints);
  if (n <= 0) {
    toast("Нет свободных очков характеристик");
    return false;
  }
  prog.unspentPoints -= n;
  prog.allocated[statKey] = (prog.allocated[statKey] || 0) + n;
  persistCatProgression();
  const gene = catGeneInfo(catId);
  if (gene.quality < 85 && gene.dominantKey === statKey) {
    toast(
      `${CAT_STAT_LABELS_RU[statKey]} +${n} · Внимание: ${gene.status.toLowerCase()} (${gene.quality}%)`,
    );
  }
  renderHome();
  renderBreeding();
  return true;
}

function baseStatsForCat(cat) {
  const tid = cat?.templateId;
  const raw = (tid && CONTENT_CAT_BASE[tid]) || ROLE_CAT_BASE[cat?.role] || ROLE_CAT_BASE.fighter;
  const prog = cat?.catId ? getCatProg(cat) : null;
  const rankBonus = prog ? Math.max(0, prog.rank - 1) * CAT_RANK_AUTO_BONUS : 0;
  const alloc = prog?.allocated || { atk: 0, hp: 0, def: 0, spd: 0 };
  const mythicMul = prog?.mythic || cat?.mythic ? 1.15 : 1;
  const inheritBonus = cat?.inheritBonus || 0;
  return {
    atk: Math.round((raw.atk + rankBonus + (alloc.atk || 0) + inheritBonus) * mythicMul),
    hp: Math.round((raw.hp + rankBonus + (alloc.hp || 0) + inheritBonus) * mythicMul),
    def: Math.round((0 + rankBonus + (alloc.def || 0) + inheritBonus) * mythicMul),
    spd: Math.round((raw.spd + rankBonus + (alloc.spd || 0) + inheritBonus) * mythicMul),
    skill: raw.skill,
    charm: raw.charm,
  };
}

function gearEnhanceFlat(item) {
  const n = Math.max(0, Number(item?.enhance) || 0);
  if (!n) return { atk: 0, hp: 0, def: 0, spd: 0 };
  const per = Math.max(1, Math.ceil((item.rank || 1) / 2));
  if (item.slot === "weapon") return { atk: n * per, hp: 0, def: 0, spd: Math.floor(n / 3) };
  if (item.slot === "shield") return { atk: 0, hp: Math.floor(n * per * 0.5), def: n * per, spd: 0 };
  return { atk: Math.floor(n / 4), hp: n * per, def: Math.ceil((n * per) / 2), spd: Math.floor(n / 5) };
}

const ARMOR_SET_SLOTS = ["helm", "armor", "cloak", "belt", "boots"];
const DOLL_SLOT_ORDER = ["cloak", "boots", "armor", "belt", "helm", "ring", "weapon", "shield"];

function gearBonusForCat(catId, lane = state.equipLane || "pve") {
  const eq = equipMapForLane(lane)[catId] || {};
  const bonus = { atk: 0, hp: 0, def: 0, spd: 0, crit: 0 };
  const setCounts = {};
  for (const slot of HOME_SLOT_ORDER) {
    const id = eq[slot];
    if (!id) continue;
    const item = state.gearCatalog.find((g) => g.id === id);
    if (!item) continue;
    if (gearLaneOf(item) !== lane) continue;
    const enh = gearEnhanceFlat(item);
    bonus.atk += (item.atk || 0) + enh.atk;
    bonus.hp += (item.hp || 0) + enh.hp;
    bonus.def += (item.def || 0) + enh.def;
    bonus.spd += (item.spd || 0) + enh.spd;
    bonus.crit += item.crit || 0;
    if (ARMOR_SET_SLOTS.includes(slot) && item.set) {
      setCounts[item.set] = (setCounts[item.set] || 0) + 1;
    }
  }
  for (const [setId, n] of Object.entries(setCounts)) {
    if (n < 3) continue;
    const extra = SET_BONUS_3[setId];
    if (!extra) continue;
    bonus.atk += extra.atk || 0;
    bonus.hp += extra.hp || 0;
    bonus.def += extra.def || 0;
    bonus.spd += extra.spd || 0;
    bonus.crit += extra.crit || 0;
  }
  return bonus;
}

function gearDollSrc(item) {
  if (!item?.slot) return "";
  const lane = gearLaneOf(item);
  if (item.set && ["helm", "armor", "cloak", "belt", "boots", "ring"].includes(item.slot)) {
    return `/gear-sets/${lane}/${item.set}/${item.slot}.png`;
  }
  if (item.slot === "weapon" || item.slot === "shield") return item.iconSrc || "";
  return "";
}

function gearDollLayers(catId, lane = "pve") {
  if (!catId) return [];
  const eq = equipMapForLane(lane)[catId] || {};
  const layers = [];
  for (const slot of DOLL_SLOT_ORDER) {
    const id = eq[slot];
    if (!id) continue;
    const item = (state.gearCatalog || []).find((g) => g.id === id);
    if (!item || gearLaneOf(item) !== lane) continue;
    const src = gearDollSrc(item);
    if (!src) continue;
    layers.push({ slot, src });
  }
  return layers;
}

function gearDollHtml(catId, lane = "pve") {
  // Gear-set / weapon PNGs are tavern plates with opaque backgrounds — stacking them
  // on hero cutouts creates the "extra items" clutter on roster / yard / collection.
  // Loadout stays in side slots; do not paint doll layers onto portraits.
  void catId;
  void lane;
  return "";
}

function mountGearDoll(host, catId, lane = "pve", desiredFace = "right") {
  if (!host) return;
  void catId;
  void lane;
  void desiredFace;
  host.querySelector(":scope > .gear-doll")?.remove();
}

/** Starter PvE grey — one armor copy for onboarding; higher sets only from drops/pass. */
function ensureStarterPveGrey() {
  const have = new Set((state.gearCatalog || []).map((g) => g.id));
  let added = 0;
  for (const seed of GEAR_CATALOG_SEED) {
    if (seed.lane !== "pve" || seed.set !== "grey") continue;
    if (have.has(seed.id)) continue;
    const copy = JSON.parse(JSON.stringify(seed));
    if (copy.qty == null) copy.qty = GEAR_HERO_STOCK;
    if (copy.enhance == null) copy.enhance = 0;
    state.gearCatalog.push(copy);
    have.add(seed.id);
    added++;
  }
  const combatN = Math.max(
    3,
    (state.profile?.cats || []).filter((c) => c.role !== "farm").length,
  );
  for (const slot of ["helm", "armor", "cloak", "belt", "boots", "ring"]) {
    const piece = state.gearCatalog.find((g) => g.lane === "pve" && g.set === "grey" && g.slot === slot);
    if (piece) piece.qty = Math.max(gearOwnedQty(piece), Math.min(GEAR_HERO_STOCK, combatN));
  }
  const cats = (state.profile?.cats || []).filter((c) => c.role !== "farm");
  const map = equipMapForLane("pve");
  for (const cat of cats) {
    if (!map[cat.catId]) map[cat.catId] = emptyEquipSlots();
    const eq = map[cat.catId];
    const empty = HOME_SLOT_ORDER.every((s) => !eq[s]);
    if (!empty) continue;
    for (const slot of HOME_SLOT_ORDER) {
      const piece = state.gearCatalog.find(
        (g) => g.lane === "pve" && g.set === "grey" && g.slot === slot && canEquipItemForLane(cat.catId, g, "pve"),
      );
      if (!piece) continue;
      eq[slot] = null;
      if (gearAvailableQty(piece, "pve") > 0) eq[slot] = piece.id;
    }
  }
  syncEquippedAlias();
  if (added) persistGearStub();
}

function canEquipItemForLane(catOrId, item, lane) {
  if (!item) return false;
  if (gearLaneOf(item) !== lane) return false;
  if (!item.roles || item.roles.length === 0) return true;
  const role = catRoleOf(catOrId);
  return !!role && item.roles.includes(role);
}

function setEquipLane(lane) {
  state.equipLane = lane === "pvp" ? "pvp" : "pve";
  syncEquippedAlias();
  persistGearStub();
  if (typeof renderHome === "function") {
    try {
      renderHome();
    } catch (_) {}
  }
  toast(state.equipLane === "pvp" ? "Экип: PvP (магазин)" : "Экип: PvE (данжи/рейды)");
}

function grantShopPvpGear(offerId) {
  const raw = String(offerId || "");
  let setId = "grey";
  if (raw.startsWith("set_")) setId = raw.slice(4);
  else if (raw.startsWith("pvp_set_")) setId = raw.slice(8);
  else if (/\bgreen\b|_green|green_/.test(raw)) setId = "green";
  else if (/blue|turquoise/.test(raw)) setId = "blue";
  else if (/yellow/.test(raw)) setId = "yellow";
  else if (/purple/.test(raw)) setId = "purple";
  else if (/_red|red_|\bred\b/.test(raw)) setId = "red";
  else if (/solar/.test(raw)) setId = "solar";
  else if (/^or$|_or$|set_or|pvp_set_or/.test(raw)) setId = "or";
  return grantShopArmorSet(setId);
}

function grantPveSetPiece(setId, preferredSlot = null, { silent = false } = {}) {
  const pool = (state.gearCatalog || []).filter((g) => g.lane === "pve" && g.set === setId);
  if (!pool.length) return null;
  let piece = preferredSlot ? pool.find((g) => g.slot === preferredSlot) : null;
  if (!piece) {
    const armorPool = pool.filter((g) => ["helm", "armor", "cloak", "belt", "boots", "ring", "weapon", "shield"].includes(g.slot));
    const bag = armorPool.length ? armorPool : pool;
    piece = bag[Math.floor(Math.random() * bag.length)];
  }
  const existing = state.gearCatalog.find((g) => g.id === piece.id);
  if (existing) {
    existing.qty = Math.min(GEAR_HERO_STOCK, Number(existing.qty || 0) + 1);
    if (existing.enhance == null) existing.enhance = 0;
  }
  if (!silent) toast(`PvE дроп: ${piece.name}`);
  persistGearStub();
  return piece;
}

function pickWeightedRuneId() {
  const total = RUNE_DROP_WEIGHTS.reduce((s, r) => s + r.w, 0);
  let roll = Math.random() * total;
  for (const r of RUNE_DROP_WEIGHTS) {
    roll -= r.w;
    if (roll <= 0) return r.id;
  }
  return RUNE_DROP_WEIGHTS[0].id;
}

function grantRuneDrop({ silent = false } = {}) {
  const id = pickWeightedRuneId();
  const mat = barnMatAdd(id, 1);
  if (!silent) toast(`Руна: ${mat?.name || id}`);
  return mat;
}

/** Roll scarce PvE gear + runes. Returns { gear, rune }. */
function rollPveModeLoot(modeKey, setId) {
  const table = PVE_LOOT_CHANCE[modeKey] || PVE_LOOT_CHANCE.campaign;
  const out = { gear: null, rune: null };
  if (setId && Math.random() < (table.gear || 0)) {
    out.gear = grantPveSetPiece(setId, null, { silent: true });
  }
  if (Math.random() < (table.rune || 0)) {
    out.rune = grantRuneDrop({ silent: true });
  }
  return out;
}

function toastPveLoot(prefix, loot) {
  const parts = [];
  if (loot?.gear) parts.push(loot.gear.name);
  if (loot?.rune) parts.push(loot.rune.name || "руна");
  if (parts.length) toast(`${prefix}: ${parts.join(" · ")}`);
  else toast(`${prefix}: без редкого дропа`);
}

function grantFullPveSetForCat(cat, setId = PASS_GUARANTEED_SET_ID, { equip = true } = {}) {
  if (!cat?.catId) return { pieces: [], setId };
  const armorSlots = ["helm", "armor", "cloak", "belt", "boots", "ring"];
  const pieces = [];
  for (const slot of armorSlots) {
    const piece = grantPveSetPiece(setId, slot, { silent: true });
    if (piece) pieces.push(piece);
  }
  const role = catRoleOf(cat);
  if (role) {
    const pickClassPiece = (slot) => {
      const pool = (state.gearCatalog || []).filter(
        (g) => g.lane === "pve" && g.slot === slot && (g.roles || []).includes(role),
      );
      return pool.find((g) => g.set === setId) || pool.find((g) => !g.set) || pool[0] || null;
    };
    const weapon = pickClassPiece("weapon");
    if (weapon) {
      weapon.qty = Math.min(GEAR_HERO_STOCK, Number(weapon.qty || 0) + 1);
      pieces.push(weapon);
    }
    if (role === "tank") {
      const shield = pickClassPiece("shield");
      if (shield) {
        shield.qty = Math.min(GEAR_HERO_STOCK, Number(shield.qty || 0) + 1);
        pieces.push(shield);
      }
    }
  }
  if (equip) {
    const prevLane = state.equipLane;
    state.equipLane = "pve";
    syncEquippedAlias();
    for (const p of pieces) {
      if (canEquipItem(cat.catId, p)) {
        const map = equipMapForLane("pve");
        if (!map[cat.catId]) map[cat.catId] = emptyEquipSlots();
        map[cat.catId][p.slot] = p.id;
      }
    }
    state.equipLane = prevLane;
    syncEquippedAlias();
  }
  persistGearStub();
  return { pieces, setId };
}

function grantPassGuaranteedSet() {
  const cats = (state.profile?.cats || []).filter((c) => c.role !== "farm");
  const cat =
    cats.find((c) => c.catId === state.selectedCatId) ||
    cats.find((c) => c.templateId === "starter_fighter_fire") ||
    cats[0];
  if (!cat) {
    toast("Нет котика для сета пасса");
    return null;
  }
  const { pieces, setId } = grantFullPveSetForCat(cat, PASS_GUARANTEED_SET_ID, { equip: true });
  state.passSetGranted = true;
  state.selectedCatId = cat.catId;
  const label = HOME_SET_RU[setId]?.name || setId;
  toast(`Пасс: сет «${label}» + оружие → ${catSheetName(cat)} (${pieces.length} шт.)`);
  return { cat, pieces, setId };
}

function missingHeroTemplates() {
  const owned = new Set((state.profile?.cats || []).map((c) => c.templateId));
  return HERO_CHEST_POOL.filter((id) => !owned.has(id));
}

function grantHeroFromChest({ silent = false } = {}) {
  if (!state.profile) {
    if (!silent) toast("Нет профиля — сундук героя недоступен");
    return null;
  }
  const pool = missingHeroTemplates();
  if (!pool.length) {
    state.wallet.gems = (state.wallet.gems || 0) + 50;
    if (state.profile) state.profile.yarn = (state.profile.yarn || 0) + 50;
    renderCurrency();
    if (!silent) toast("Все герои уже есть · +50 пряжи");
    return null;
  }
  const templateId = pool[Math.floor(Math.random() * pool.length)];
  const parts = String(templateId).split("_");
  const role = parts[1] || "fighter";
  const element = parts[2] || "fire";
  const cat = {
    catId: `${state.profile.userId || "local"}_pass_${Date.now().toString(36)}`,
    templateId,
    role,
    element,
    level: 1,
    rarity: "rare",
    origin: "pass_chest",
    pendantId: "",
    bowByPart: {},
  };
  state.profile.cats.push(cat);
  const mapPve = equipMapForLane("pve");
  const mapPvp = equipMapForLane("pvp");
  mapPve[cat.catId] = emptyEquipSlots();
  mapPvp[cat.catId] = emptyEquipSlots();
  syncEquippedAlias();
  if (!silent) toast(`Герой сезона: ${catSheetName(cat)} (${CAT_ROLE_RU[role] || role})`);
  return cat;
}

function applyPassGrant(grant) {
  if (!grant || !grant.type) return;
  if (grant.type === "fish") {
    grantDungeonFish(grant.amount || 0);
    return;
  }
  if (grant.type === "mat") {
    barnMatAdd(grant.id, grant.amount || 1);
    return;
  }
  if (grant.type === "potion_trio") {
    const n = Math.max(1, Number(grant.amount) || 1);
    barnMatAdd("potion_heal", n);
    barnMatAdd("potion_cleanse", n);
    barnMatAdd("potion_energy", n);
    return;
  }
  if (grant.type === "pass_xp") {
    state.passXp = (state.passXp || 0) + (grant.amount || 0);
    while (state.passXp >= PASS_XP_PER_LEVEL && state.passLevel < PASS_SEASON_DAYS) {
      state.passXp -= PASS_XP_PER_LEVEL;
      state.passLevel += 1;
    }
    return;
  }
  if (grant.type === "pve_piece") {
    grantPveSetPiece(grant.set || "green", grant.slot || null, { silent: true });
    return;
  }
  if (grant.type === "hero_chest") {
    grantHeroFromChest({ silent: false });
    return;
  }
  if (grant.type === "pass_set_note") {
    if (!state.passSetGranted) grantPassGuaranteedSet();
    return;
  }
}

async function buyBattlePass() {
  const uid = state.session?.userId || state.profile?.userId;
  if (isMvpBeta() && uid) {
    try {
      const { data } = await api("/api/dev/shop/buy-pass", {
        method: "POST",
        body: JSON.stringify({ userId: uid }),
      });
      if (data?.ok) {
        await syncMvpStateFromServer();
        toast(
          state.locale === "ru"
            ? "Боевой пасс активирован · лимиты 4 PvE / 10 PvP · ×2 XP котам · финал: случайный кот"
            : "Battle Pass ACTIVE · limits 4 PvE / 10 PvP · 2× Cat XP · Finale: random cat",
        );
        renderPass();
        renderShop();
        return true;
      }
    } catch (err) {
      toast(err?.message || "Не удалось активировать пасс");
    }
  }
  if (state.passOwned && state.passSetGranted) {
    state.passActiveStub = true;
    toast("Боевой пасс уже куплен · элита ACTIVE");
    persistPassStub();
    renderPass();
    return true;
  }
  state.passOwned = true;
  state.passActiveStub = true;
  if (!state.passSetGranted) grantPassGuaranteedSet();
  persistPassStub();
  toast(
    isMvpBeta()
      ? "Боевой пасс активирован · 4 PvE / 10 PvP · ×2 XP котам"
      : "Боевой пасс куплен · ×2 XP · сет на котика · финал: Герой",
  );
  renderPass();
  renderShop();
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
  if (!$("viewHome")?.classList.contains("hidden")) renderHome();
  return true;
}

function persistPassStub() {
  try {
    localStorage.setItem(
      "mythfel_sl_pass",
      JSON.stringify({
        passOwned: !!state.passOwned,
        passSetGranted: !!state.passSetGranted,
        passActiveStub: !!state.passActiveStub,
        passLevel: state.passLevel,
        passXp: state.passXp,
        passClaimed: state.passClaimed,
        enhanceRuneId: state.enhanceRuneId,
      }),
    );
  } catch (_) {}
}

function loadPassStub() {
  try {
    const raw = localStorage.getItem("mythfel_sl_pass");
    if (!raw) return;
    const p = JSON.parse(raw);
    if (typeof p.passOwned === "boolean") state.passOwned = p.passOwned;
    if (typeof p.passSetGranted === "boolean") state.passSetGranted = p.passSetGranted;
    if (typeof p.passActiveStub === "boolean") state.passActiveStub = p.passActiveStub;
    if (Number.isFinite(p.passLevel)) state.passLevel = p.passLevel;
    if (Number.isFinite(p.passXp)) state.passXp = p.passXp;
    if (p.passClaimed && typeof p.passClaimed === "object") state.passClaimed = p.passClaimed;
    if (p.enhanceRuneId) state.enhanceRuneId = p.enhanceRuneId;
  } catch (_) {}
}

function enhanceSuccessChance(item, runeId) {
  const lvl = Math.max(0, Number(item?.enhance) || 0);
  const cap = Math.max(1, Number(item?.enhanceCap) || 10);
  if (lvl >= cap) return 0;
  const base = 0.88 - lvl * 0.055;
  const bonus = RUNE_ENHANCE[runeId]?.bonus || 0;
  return Math.max(0.08, Math.min(0.95, base + bonus));
}

function tryEnhanceGear(gearId, runeId = state.enhanceRuneId) {
  const item = (state.gearCatalog || []).find((g) => g.id === gearId);
  if (!item) {
    toast("Предмет не найден");
    return false;
  }
  if (gearOwnedQty(item) <= 0 && gearWornCount(item.id) <= 0) {
    toast("Нет копии для точки");
    return false;
  }
  const cap = item.enhanceCap || Math.max(5, (item.rank || 1) * 2);
  if ((item.enhance || 0) >= cap) {
    toast(`Максимум точки +${cap}`);
    return false;
  }
  const rid = runeId || "rune_shard";
  if (barnMatQty(rid) < 1) {
    toast(`Нужна руна: ${barnMatGet(rid)?.name || rid}`);
    return false;
  }
  const chance = enhanceSuccessChance(item, rid);
  barnMatSpend(rid, 1);
  const ok = Math.random() < chance;
  if (ok) {
    item.enhance = (item.enhance || 0) + 1;
    toast(`Заточка успех: ${item.name} +${item.enhance} (${Math.round(chance * 100)}%)`);
  } else {
    toast(`Заточка провал · шмотка цела · −1 руна (${Math.round(chance * 100)}%)`);
  }
  persistGearStub();
  persistPassStub();
  return ok;
}

/** Team gear payload for CreatePvE / CreatePvP — len 3, matches squad template order. */
function teamGearForTemplates(templateIds, lane = "pve") {
  const cats = state.profile?.cats || [];
  const used = new Set();
  const out = [];
  for (const tid of templateIds || []) {
    const cat = cats.find((c) => c.templateId === tid && !used.has(c.catId));
    if (cat) used.add(cat.catId);
    const bonus = cat ? gearBonusForCat(cat.catId, lane) : { atk: 0, hp: 0, def: 0, spd: 0 };
    out.push({
      hp: bonus.hp || 0,
      atk: bonus.atk || 0,
      def: bonus.def || 0,
      spd: bonus.spd || 0,
      crit: bonus.crit || 0,
    });
  }
  while (out.length < 3) out.push({ hp: 0, atk: 0, def: 0, spd: 0, crit: 0 });
  return out.slice(0, 3);
}

function statsForCat(cat) {
  const base = baseStatsForCat(cat);
  const bonus = gearBonusForCat(cat.catId);
  return {
    atk: base.atk + bonus.atk,
    hp: base.hp + bonus.hp,
    def: base.def + bonus.def,
    spd: base.spd + bonus.spd,
    bonus,
    base,
  };
}

function catRoleOf(catOrId) {
  const cat =
    typeof catOrId === "string"
      ? (state.profile?.cats || []).find((c) => c.catId === catOrId)
      : catOrId;
  if (!cat) return null;
  return cat.role || starterMeta(cat.templateId)?.role || null;
}

/** Armor/ring (roles null/[]) → all heroes. Weapons/shield → only listed roles. Lane must match equipLane. */
function canEquipItem(catOrId, item) {
  if (!item) return false;
  if (gearLaneOf(item) !== (state.equipLane || "pve")) return false;
  if (!item.roles || item.roles.length === 0) return true;
  const role = catRoleOf(catOrId);
  return !!role && item.roles.includes(role);
}

function equipDenyToast(item, catOrId) {
  const role = catRoleOf(catOrId);
  const need = (item.roles || []).map((r) => CAT_ROLE_RU[r] || r).join("/");
  const have = CAT_ROLE_RU[role] || role || "—";
  toast(`${item.name}: только для ${need} (сейчас ${have})`);
}

function equipItem(catId, itemId) {
  const item = state.gearCatalog.find((g) => g.id === itemId);
  if (!item || !catId) return;
  if (!canEquipItem(catId, item)) {
    if (gearLaneOf(item) !== (state.equipLane || "pve")) {
      toast(`${item.name}: слот ${gearLaneOf(item) === "pve" ? "PvE" : "PvP"} — переключи ленту экипа`);
      return;
    }
    equipDenyToast(item, catId);
    return;
  }
  const map = equipMapForLane();
  if (!map[catId]) map[catId] = emptyEquipSlots();
  const eq = map[catId];
  const prev = eq[item.slot];
  // Free own slot first so stack availability counts correctly.
  eq[item.slot] = null;
  if (gearAvailableQty(item) <= 0) {
    eq[item.slot] = prev;
    toast(`${item.name}: нет свободных копий (×${gearOwnedQty(item)})`);
    return;
  }
  eq[item.slot] = itemId;
  syncEquippedAlias();
  toast(`${item.name} → надето (${state.equipLane === "pvp" ? "PvP" : "PvE"}) · остаток ×${gearAvailableQty(item)}`);
  persistGearStub();
  renderHome();
  renderEquipCards();
  renderAll();
}

function unequipSlot(catId, slot) {
  if (!state.equippedByCat[catId]) return;
  const id = state.equippedByCat[catId][slot];
  state.equippedByCat[catId][slot] = null;
  const item = state.gearCatalog.find((g) => g.id === id);
  toast(item ? `${item.name} → снято` : "Слот пуст");
  persistGearStub();
  renderHome();
  renderEquipCards();
  renderAll();
}

function ensureHudPanel(viewId, panelId, html) {
  const view = $(viewId);
  if (!view) return null;
  let panel = view.querySelector(`#${panelId}`);
  if (!panel) {
    panel = document.createElement("div");
    panel.id = panelId;
    panel.className = "mythfel-hud-panel";
    view.appendChild(panel);
  }
  if (html != null) panel.innerHTML = html;
  return panel;
}

function openPrimary(group) {
  if (!group) return;
  if (group.route) {
    const routed = group.tabs?.find((t) => t.id === group.route);
    navigate(group.route, {
      soon: routed?.soon || null,
      primary: group.id,
    });
    return;
  }
  const first = group.tabs[0];
  if (!first) return;
  const target = Array.isArray(first.tabs) && first.tabs[0] ? first.tabs[0] : first;
  navigate(target.id, {
    soon: target.soon || first.soon || null,
    primary: group.id,
  });
}

function fillNav(primaryEl, subEl, activeGroup, battleActive, activeClass) {
  if (!primaryEl || !subEl || !activeGroup) return;
  const navList = visibleNav();
  const shownPrimary = state.tab === "hub" ? "character" : state.primary;
  primaryEl.innerHTML = "";
  subEl.innerHTML = "";
  subEl.setAttribute("aria-label", t(activeGroup.key, activeGroup.id));

  for (const group of navList) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t(group.key, group.label || group.id);
    b.dataset.primary = group.id;
    b.classList.toggle(activeClass, !battleActive && group.id === shownPrimary);
    b.addEventListener("click", () => openPrimary(group));
    primaryEl.appendChild(b);
  }

  for (const tab of activeGroup.tabs) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t(tab.key, tab.label || tab.id);
    b.dataset.tab = tab.id;
    if (tab.stub) b.classList.add("stub");
    if (tab.soon) b.classList.add("soon");
    if (tab.gated) b.classList.add("gated");
    if (tab.id === "pvp" && !pvpUnlocked()) b.classList.add("locked");
    const tabOn =
      state.tab === tab.id ||
      (tab.id === "pve" && state.tab === "yard") ||
      (tab.id === "guild" &&
        (state.tab === "guild_members" || state.tab === "guild_tech" || state.tab === "guild_treasury"));
    b.classList.toggle(activeClass, !battleActive && tabOn);
    b.addEventListener("click", () => {
      navigate(tab.id, { soon: tab.soon || null, primary: activeGroup.id });
    });
    subEl.appendChild(b);
  }
}

function renderTabs() {
  const hubTabs = $("hubTabs");
  if (hubTabs) hubTabs.innerHTML = "";

  const navList = visibleNav();
  const battleActive = !!state.battle && !state.battle.result;
  const matchInVisible = (tabId) => {
    if (tabId === "news") return navList.find((g) => g.id === "news");
    if (tabId === "shop") return navList.find((g) => g.id === "trade");
    if (tabId === "yard" || tabId === "pve") return navList.find((g) => g.id === "combat");
    return navList.find((g) => g.route === tabId || g.tabs.some((x) => x.id === tabId));
  };
  const activeGroup =
    (state.tab === "hub" ? navList.find((g) => g.id === "character") : matchInVisible(state.tab) || findNavForTab(state.tab)) ||
    navList.find((g) => g.id === state.primary) ||
    navList[0];
  if (state.tab !== "hub" && activeGroup) state.primary = activeGroup.id;

  fillNav($("appTabs"), $("appSubTabs"), activeGroup, battleActive, "active");
  $("btnSettings")?.classList.toggle("active", state.tab === "settings");
  if (typeof ensureOriginMobileChrome === "function") {
    ensureOriginMobileChrome();
    syncOriginDockActive();
  }
}

function starterMeta(id) {
  const map = {
    starter_tank_stone: { role: "tank", element: "fire", lane: "vanguard" },
    starter_fighter_fire: { role: "fighter", element: "fire", lane: "center" },
    starter_support_water: { role: "support", element: "water", lane: "rear" },
    shop_tank_fire: { role: "tank", element: "fire", lane: "vanguard" },
    shop_tank_water: { role: "tank", element: "water", lane: "vanguard" },
    shop_tank_wind: { role: "tank", element: "wind", lane: "vanguard" },
    shop_fighter_fire: { role: "fighter", element: "fire", lane: "center" },
    shop_fighter_water: { role: "fighter", element: "water", lane: "center" },
    shop_fighter_wind: { role: "fighter", element: "wind", lane: "center" },
    shop_assassin_fire: { role: "assassin", element: "fire", lane: "center" },
    shop_assassin_water: { role: "assassin", element: "water", lane: "center" },
    shop_assassin_wind: { role: "assassin", element: "wind", lane: "center" },
    shop_ranger_fire: { role: "ranger", element: "fire", lane: "rear" },
    shop_ranger_water: { role: "ranger", element: "water", lane: "rear" },
    shop_ranger_wind: { role: "ranger", element: "wind", lane: "rear" },
    shop_mage_fire: { role: "mage", element: "fire", lane: "rear" },
    shop_mage_water: { role: "mage", element: "water", lane: "rear" },
    shop_mage_wind: { role: "mage", element: "wind", lane: "rear" },
    shop_support_fire: { role: "support", element: "fire", lane: "rear" },
    shop_support_water: { role: "support", element: "water", lane: "rear" },
    shop_support_wind: { role: "support", element: "wind", lane: "rear" },
    starter_farm_grass: { role: "farm", element: "grass", lane: "inventory" },
  };
  return map[id] || { role: "?", element: "?", lane: "?" };
}

function combatStarterIds() {
  const cats = state.profile?.cats || [];
  const combat = cats
    .filter((c) => c.origin === "starter" || STARTERS.includes(c.templateId))
    .map((c) => c.templateId);
  return combat.length ? combat : STARTERS;
}

/**
 * Collection preset → combat templateIds (sim front→mid→rear).
 * Collection UI stores [тыл, центр, авангард]; battle wants [авангард, центр, тыл].
 */
function collectionPresetTemplateIds(pi = state.colPresetIndex || 0) {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const preset = state.profile?.presets?.[pi];
  if (!preset || !Array.isArray(preset.catIds)) return null;
  const visual = [0, 1, 2].map((i) => collectionCatById(preset.catIds[i])).filter(Boolean);
  if (visual.length !== 3) return null;
  return [visual[2], visual[1], visual[0]].map((c) => c.templateId).filter(Boolean);
}

/** Active 3-cat team: PvP / practice / collection preset / starters (B5). */
function combatSquadIds() {
  if (state.battleMode === "pvp" && Array.isArray(state.pvpSquad) && state.pvpSquad.length === 3) {
    return [...state.pvpSquad];
  }
  if (state.battleMode === "practice" && Array.isArray(state.practiceSquad) && state.practiceSquad.length === 3) {
    return [...state.practiceSquad];
  }
  const fromCol = collectionPresetTemplateIds();
  if (fromCol && fromCol.length === 3) return fromCol;
  if (Array.isArray(state.practiceSquad) && state.practiceSquad.length === 3) {
    return [...state.practiceSquad];
  }
  const starters = combatStarterIds();
  return starters.length === 3 ? [...starters] : [...STARTERS];
}

/** PvP lobby squad (front tank → mid DPS → rear support). */
function pvpSquadIds() {
  if (Array.isArray(state.pvpSquad) && state.pvpSquad.length === 3) {
    return [...state.pvpSquad];
  }
  const fromCol = collectionPresetTemplateIds(pvpArenaPresetIndex());
  if (fromCol && fromCol.length === 3) return fromCol;
  return ["shop_tank_fire", "shop_fighter_fire", "shop_support_water"];
}

/** mythmir_{ch}_f{1|2|3} → { chapter, stage: entrance|tunnel|boss } or null. */
function parseMythmirStageId(stageId) {
  const m = String(stageId || "").match(/^mythmir_([1-5])_f([123])$/);
  if (!m) return null;
  const fight = Number(m[2]);
  return {
    chapter: Number(m[1]),
    stage: fight === 2 ? "tunnel" : fight === 3 ? "boss" : "entrance",
    fight,
  };
}

/** Keep pveChapter / pveStage / selectedStageId aligned with Mythmir SSOT (D-039 / D-051). */
function syncPveFromStageId(stageId = state.selectedStageId) {
  const parsed = parseMythmirStageId(stageId);
  if (!parsed) return false;
  state.pveChapter = parsed.chapter;
  state.pveStage = parsed.stage;
  state.selectedStageId = `mythmir_${parsed.chapter}_f${parsed.fight}`;
  return true;
}

/** Co-op dungeon catalog helpers (docs/dungeons-coop-3.md). */
function dungeonById(id = state.selectedDungeonId) {
  const list = state.dungeonCoop?.dungeons || [];
  return list.find((d) => d.id === id) || list[0] || null;
}

function dungeonPathNodes(dungeonId = state.selectedDungeonId, path = state.dungeonPath, fork = state.dungeonFork) {
  const d = dungeonById(dungeonId);
  const route = d?.paths?.[path];
  if (!route || !Array.isArray(route.nodes)) return [];
  if (path !== "long" || !route.forkF2) return route.nodes.slice();
  const side = fork === "right" ? "right" : "left";
  const forkNodes = route.forkF2[side];
  if (!Array.isArray(forkNodes) || !forkNodes.length) return route.nodes.slice();
  const forkIds = new Set([...(route.forkF2.left || []), ...(route.forkF2.right || [])]);
  const prefix = [];
  for (const sid of route.nodes) {
    if (forkIds.has(sid)) break;
    prefix.push(sid);
  }
  return prefix.concat(forkNodes);
}

function dungeonKeyCount(id = state.selectedDungeonId) {
  const d = ensureDungeonProgress();
  return Number(d.keys[id] || 0);
}

async function spendDungeonKey(id = state.selectedDungeonId) {
  const d = ensureDungeonProgress();
  const n = Number(d.keys[id] || 0);
  if (n <= 0) return false;
  const userId = state.profile?.userId || state.session?.userId || "local_smoke";
  try {
    const { data } = await api("/api/dev/dungeon/keys/spend", {
      method: "POST",
      body: JSON.stringify({ userId, dungeonId: id }),
    });
    if (data?.ok && data.keys) {
      d.keys = { ...data.keys };
      persistProgress();
      return true;
    }
  } catch (_) {
    /* local fallback */
  }
  d.keys[id] = n - 1;
  persistProgress();
  return true;
}

async function syncDungeonStateFromServer() {
  try {
    const userId = state.profile?.userId || state.session?.userId || "local_smoke";
    const { data } = await api(`/api/dev/dungeon/state?userId=${encodeURIComponent(userId)}`);
    if (!data?.keys) return false;
    const d = ensureDungeonProgress();
    d.keys = { ...data.keys };
    d.firstClear = { ...(data.firstClear || {}) };
    d.rares = Array.isArray(data.rares) ? data.rares.slice() : d.rares;
    d.mats = { ...(data.mats || {}) };
    d.runs = Number(data.runs || 0);
    d.keysSeeded = true;
    if (typeof data.fish === "number") {
      if (state.profile) state.profile.fish = data.fish;
      state.wallet.gold = data.fish;
    }
    if (data.party?.members) {
      state.dungeonParty = data.party.members.map((m, i) => ({
        slot: m.slot ?? i,
        name: m.name || m.userId,
        ready: !!m.ready,
        bot: !!m.bot,
        local: i === 0,
      }));
      state.dungeonPartyCode = data.party.code;
    }
    persistProgress();
    renderCurrency();
    renderDungeonLobby();
    return true;
  } catch (_) {
    return false;
  }
}

async function buyDungeonKey(id = state.selectedDungeonId) {
  const dung = dungeonById(id);
  if (!dung) return false;
  const cost = Number(dung.keyFishCost) || 80;
  const userId = state.profile?.userId || state.session?.userId || "local_smoke";
  try {
    const { data } = await api("/api/dev/dungeon/keys/buy", {
      method: "POST",
      body: JSON.stringify({ userId, dungeonId: id }),
    });
    if (data?.ok) {
      const d = ensureDungeonProgress();
      d.keys = { ...data.keys };
      if (typeof data.fish === "number") {
        if (state.profile) state.profile.fish = data.fish;
        state.wallet.gold = data.fish;
      }
      persistProgress();
      renderCurrency();
      renderDungeonLobby();
      toast(`Ключ +1 · ${dung.title_ru} (−${cost} рыбы · server)`);
      return true;
    }
  } catch (_) {
    /* local fallback */
  }
  const fish = state.profile?.fish ?? state.wallet?.gold ?? 0;
  if (fish < cost) {
    toast(`Нужно ${cost} рыбы на ключ`);
    return false;
  }
  if (state.profile && typeof state.profile.fish === "number") {
    state.profile.fish -= cost;
    state.wallet.gold = state.profile.fish;
  } else {
    state.wallet.gold = Math.max(0, (state.wallet.gold || 0) - cost);
  }
  const d = ensureDungeonProgress();
  d.keys[id] = Number(d.keys[id] || 0) + 1;
  persistProgress();
  renderCurrency();
  renderDungeonLobby();
  toast(`Ключ +1 · ${dung.title_ru} (−${cost} рыбы)`);
  return true;
}

function grantDungeonFish(amount) {
  const n = Math.max(0, Number(amount) || 0);
  if (!n) return;
  if (state.profile && typeof state.profile.fish === "number") {
    state.profile.fish += n;
    state.wallet.gold = state.profile.fish;
  } else {
    state.wallet.gold = (state.wallet.gold || 0) + n;
  }
  renderCurrency();
}

function grantDungeonMat(matId, qty = 1) {
  const d = ensureDungeonProgress();
  d.mats[matId] = Number(d.mats[matId] || 0) + qty;
  const barn = (state.barnMats || []).find((m) => m.id === matId);
  if (barn) barn.qty = Number(barn.qty || 0) + qty;
  else {
    if (!Array.isArray(state.barnMats)) state.barnMats = [];
    state.barnMats.push({
      id: matId,
      name: matId,
      kind: "dungeon",
      rarity: "rare",
      qty,
      tag: "Данж",
      desc: "Материал кооп-данжа",
    });
  }
  persistGearStub();
}

function upsertDungeonRareGear(rare) {
  if (!rare?.id) return;
  const def = (state.dungeonRares?.items || []).find((x) => x.id === rare.id) || rare;
  const existing = (state.gearCatalog || []).find((g) => g.id === def.id);
  if (existing) {
    existing.qty = Number(existing.qty || 1) + 1;
    return existing;
  }
  const item = {
    id: def.id,
    slot: def.slot || "ring",
    name: def.title_ru || def.id,
    atk: def.atk || 0,
    hp: def.hp || 0,
    def: def.def || 0,
    spd: def.spd || 0,
    crit: def.crit || 0,
    rank: 3,
    rarity: def.rarity || "rare",
    enhance: 0,
    set: "dungeon_rare",
    roles: null,
    qty: 1,
    pveOnly: true,
    lane: "pve",
    effect: def.effect_ru || "",
    iconSrc: "/barn-icons/fish.png",
  };
  state.gearCatalog.push(item);
  persistGearStub();
  return item;
}

function grantDungeonBossLoot() {
  const dung = dungeonById();
  if (!dung) return;
  const prog = ensureDungeonProgress();
  const path = state.dungeonPath === "long" ? "long" : "short";
  const bossTable = state.dungeonRewards?.bossLoot?.[path] || { fish: 80, rareChance: 0.55 };
  const first = !prog.firstClear[dung.id];
  grantDungeonFish(bossTable.fish || 80);

  if (path === "long") {
    const mats = state.dungeonRewards?.matsByDungeon?.[dung.id]?.long || dung.paths?.long?.uniqueMats || [];
    for (const mat of mats) grantDungeonMat(mat, 1);
  }

  const rares = dung.rareItems || [];
  let awarded = null;
  if (rares.length) {
    if (first && state.dungeonRewards?.firstClear?.guaranteeRare) {
      awarded = rares[0];
      prog.firstClear[dung.id] = true;
      grantDungeonFish(state.dungeonRewards?.firstClear?.fish || 150);
    } else {
      let chance = Number(bossTable.rareChance) || 0.55;
      if (path === "long") chance += Number(bossTable.pityBonus) || 0;
      if (Math.random() <= chance) {
        awarded = rares[Math.floor(Math.random() * rares.length)];
      }
    }
  }
  const setDrop = DUNGEON_PVE_SET_DROP[dung.id] || "grey";
  const modeLoot = rollPveModeLoot("dungeonBoss", setDrop);
  toastPveLoot("Данж-босс", modeLoot);

  if (awarded) {
    upsertDungeonRareGear(awarded);
    prog.rares.push({ id: awarded.id, dungeonId: dung.id, at: Date.now(), path });
    toast(`Редмет: ${awarded.title_ru || awarded.id}${first ? " · first-clear" : ""}`);
  } else if (!modeLoot.gear && !modeLoot.rune) {
    toast(`Босс сражён · +${bossTable.fish || 80} рыбы`);
  }
  prog.runs = Number(prog.runs || 0) + 1;
  persistProgress();
  const userId = state.profile?.userId || state.session?.userId || "local_smoke";
  const mats =
    path === "long"
      ? state.dungeonRewards?.matsByDungeon?.[dung.id]?.long || dung.paths?.long?.uniqueMats || []
      : [];
  api("/api/dev/dungeon/clear", {
    method: "POST",
    body: JSON.stringify({
      userId,
      dungeonId: dung.id,
      rareId: awarded?.id || null,
      mats,
      fish: bossTable.fish || 80,
    }),
  }).catch(() => {});
  renderDungeonLobby();
}

function grantDungeonNodeLoot() {
  const path = state.dungeonPath === "long" ? "long" : "short";
  const table = state.dungeonRewards?.nodeLoot?.[path] || { fish: 25 };
  grantDungeonFish(table.fish || 25);
  const setDrop = DUNGEON_PVE_SET_DROP[state.selectedDungeonId] || "grey";
  const loot = rollPveModeLoot("dungeonNode", setDrop);
  if (loot.gear || loot.rune) toastPveLoot("Узел данжа", loot);
}

function applyDungeonPartySnapshot(party, userId) {
  if (!party?.members) return;
  state.dungeonPartyCode = party.code;
  state.dungeonParty = party.members.map((m, i) => ({
    slot: m.slot ?? i,
    name: m.name || m.userId,
    ready: !!m.ready,
    bot: !!m.bot,
    local: m.userId === userId,
  }));
  if (party.dungeonId) state.selectedDungeonId = party.dungeonId;
  if (party.path) state.dungeonPath = party.path === "long" ? "long" : "short";
  if (party.fork) state.dungeonFork = party.fork === "right" ? "right" : "left";
  renderDungeonLobby();
}

function stopDungeonPartyPoll() {
  if (state.dungeonPartyPollTimer) {
    clearInterval(state.dungeonPartyPollTimer);
    state.dungeonPartyPollTimer = null;
  }
}

function startDungeonPartyPoll() {
  stopDungeonPartyPoll();
  if (!state.dungeonPartyCode) return;
  state.dungeonPartyPollTimer = setInterval(() => {
    pollDungeonParty().catch(() => {});
  }, 2500);
}

async function pollDungeonParty() {
  const code = state.dungeonPartyCode;
  if (!code) return;
  const userId = state.profile?.userId || state.session?.userId || "local_smoke";
  try {
    const { data } = await api(`/api/dev/dungeon/party?code=${encodeURIComponent(code)}`);
    if (data?.ok && data.party) applyDungeonPartySnapshot(data.party, userId);
  } catch (_) {
    /* ignore */
  }
}

async function createDungeonParty() {
  const userId = state.profile?.userId || state.session?.userId || "local_smoke";
  try {
    const { data } = await api("/api/dev/dungeon/party/create", {
      method: "POST",
      body: JSON.stringify({
        userId,
        name: "Вы",
        dungeonId: state.selectedDungeonId,
        path: state.dungeonPath,
        fork: state.dungeonFork,
      }),
    });
    if (data?.ok && data.party) {
      applyDungeonPartySnapshot(data.party, userId);
      startDungeonPartyPoll();
      toast(`Лобби создано · код ${data.party.code}`);
      return;
    }
  } catch (err) {
    toast(`Пати API: ${err.message || "offline"}`);
  }
}

async function joinDungeonParty() {
  const root = $("viewBossDungeon");
  const input = root?.querySelector("[data-dungeon-party-join-input]");
  const code = String(input?.value || state.dungeonPartyCode || "")
    .trim()
    .toUpperCase();
  if (!code) {
    toast("Введите код пати");
    return;
  }
  const userId = state.profile?.userId || state.session?.userId || `guest_${Date.now().toString(36)}`;
  try {
    const { data } = await api("/api/dev/dungeon/party/join", {
      method: "POST",
      body: JSON.stringify({ userId, code, name: "Игрок" }),
    });
    if (data?.ok && data.party) {
      applyDungeonPartySnapshot(data.party, userId);
      startDungeonPartyPoll();
      toast(`Вы в пати ${data.party.code} · ${data.party.readyCount}/${data.party.size}`);
      return;
    }
    toast(data?.error || "Не удалось войти");
  } catch (err) {
    toast(`Join: ${err.message || "offline"}`);
  }
}

async function toggleDungeonPartyReady() {
  const userId = state.profile?.userId || state.session?.userId || "local_smoke";
  if (!state.dungeonPartyCode) {
    toast("Сначала создайте или войдите в пати");
    return;
  }
  const me = (state.dungeonParty || []).find((p) => p.local);
  const nextReady = !(me?.ready);
  try {
    const { data } = await api("/api/dev/dungeon/party/ready", {
      method: "POST",
      body: JSON.stringify({
        userId,
        code: state.dungeonPartyCode,
        ready: nextReady,
        dungeonId: state.selectedDungeonId,
        path: state.dungeonPath,
        fork: state.dungeonFork,
      }),
    });
    if (data?.ok && data.party) {
      applyDungeonPartySnapshot(data.party, userId);
      if (!nextReady) {
        state.raidDeployConfirmed = false;
        state.raidDeployOpen = false;
        state.dungeonDeployConfirmed = false;
        state.dungeonDeployOpen = false;
      }
      toast(nextReady ? "Готов ✓" : "Готов снято");
      maybeOpenLobbyDeployAfterReady();
      return;
    }
  } catch (_) {
    /* local fallback */
  }
  if (me) me.ready = nextReady;
  if (!nextReady) {
    state.raidDeployConfirmed = false;
    state.raidDeployOpen = false;
    state.dungeonDeployConfirmed = false;
    state.dungeonDeployOpen = false;
  }
  renderDungeonLobby();
  toast(nextReady ? "Готов ✓" : "Готов снято");
  maybeOpenLobbyDeployAfterReady();
}

async function fillDungeonPartyBots() {
  const userId = state.profile?.userId || state.session?.userId || "local_smoke";
  try {
    const { data } = await api("/api/dev/dungeon/party/fill-bots", {
      method: "POST",
      body: JSON.stringify({
        userId,
        name: "Вы",
        dungeonId: state.selectedDungeonId,
        path: state.dungeonPath,
        fork: state.dungeonFork,
      }),
    });
    if (data?.ok && data.party?.members) {
      applyDungeonPartySnapshot(data.party, userId);
      startDungeonPartyPoll();
      toast(`Пати ${data.party.readyCount}/4 · код ${data.party.code}`);
      maybeOpenLobbyDeployAfterReady();
      return;
    }
  } catch (_) {
    /* local fallback */
  }
  state.dungeonParty = [
    { slot: 0, name: "Вы", ready: true, local: true },
    { slot: 1, name: "Бот·Танк", ready: true, bot: true },
    { slot: 2, name: "Бот·DPS", ready: true, bot: true },
    { slot: 3, name: "Бот·Хил", ready: true, bot: true },
  ];
  renderDungeonLobby();
  toast("Пати 4/4 готовы · расстановка 4×3 в центре");
  maybeOpenLobbyDeployAfterReady();
}

/** Collection preset index for dungeon lobby (default «Данж»). */
function dungeonPresetIndex() {
  const n = Number(state.dungeonSquadId);
  if (Number.isFinite(n) && n >= 0 && n < COL_SQUADS) return n;
  return Math.min(2, Math.max(0, COL_SQUADS - 1));
}

/** Combat order templateIds from the selected collection preset (fallback starters). */
function ensureDungeonTestSquad() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  let pi = dungeonPresetIndex();
  let tids = collectionPresetTemplateIds(pi);
  if (!tids || tids.length !== 3) {
    for (let i = 0; i < COL_SQUADS; i++) {
      const alt = collectionPresetTemplateIds(i);
      if (alt && alt.length === 3) {
        pi = i;
        tids = alt;
        break;
      }
    }
  }
  state.dungeonSquadId = String(pi);
  if (tids && tids.length === 3) {
    state.practiceSquad = tids;
  } else if (!Array.isArray(state.practiceSquad) || state.practiceSquad.length !== 3) {
    state.practiceSquad = ["shop_tank_fire", "shop_fighter_fire", "shop_support_water"];
  }
  return [...state.practiceSquad];
}

/** Party has bot members (solo+bots fill empties after the player places). */
function lobbyPartyHasBots() {
  return (state.dungeonParty || []).some((p) => p.bot);
}

/** Right-side team cats (тыл·центр·авангард) — deploy pool source (D-064). */
function playerLobbySquadCats() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const poolIds = state.dungeonDeployPoolIds || [];
  if (poolIds.length) {
    return poolIds.map((id) => collectionCatById(id)).filter(Boolean);
  }
  ensureDungeonTestSquad();
  return dungeonVisualCats().filter(Boolean);
}

function applyDungeonSquad(id) {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = Math.max(0, Math.min(COL_SQUADS - 1, Number(id)));
  if (!Number.isFinite(Number(id))) return false;
  const preset = state.profile?.presets?.[pi];
  const filled = (preset?.catIds || []).filter(Boolean).length;
  if (filled < 3) {
    toast("В этом отряде меньше 3 котиков — доберите в Коллекции");
    return false;
  }
  state.dungeonSquadId = String(pi);
  const tids = collectionPresetTemplateIds(pi);
  if (tids && tids.length === 3) state.practiceSquad = tids;
  return true;
}

function dungeonActiveSquadName() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = dungeonPresetIndex();
  const preset = state.profile?.presets?.[pi];
  return preset?.name || COL_SQUAD_NAMES[pi] || "Данж";
}

/** Visual L→R cats: тыл · центр · авангард (collection slot order). */
function dungeonVisualCats() {
  ensureDungeonTestSquad();
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = dungeonPresetIndex();
  const preset = state.profile?.presets?.[pi];
  const ids = Array.isArray(preset?.catIds) ? preset.catIds : [];
  const cats = [0, 1, 2].map((i) => collectionCatById(ids[i]) || null);
  if (cats.filter(Boolean).length === 3) return cats;
  const combat = state.practiceSquad || [];
  const visualTids = [combat[2], combat[1], combat[0]];
  return [0, 1, 2].map((i) => {
    if (cats[i]) return cats[i];
    const tid = visualTids[i];
    if (!tid) return null;
    const fromProfile = (state.profile?.cats || []).find((c) => c.templateId === tid);
    return fromProfile || { templateId: tid, level: 1 };
  });
}

/** @deprecated name kept for swap toast — visual cat names L→R. */
function dungeonVisualRoster() {
  return dungeonVisualCats().map((c, i) => ({
    tid: c?.templateId,
    name: c ? (typeof catSheetName === "function" ? catSheetName(c) : c.templateId) : "—",
    lane: PVE_YARD_LANES[i],
  }));
}

function closeDungeonTeamPicker() {
  const picker = $("dungeonTeamPicker");
  if (!picker) return;
  picker.classList.add("hidden");
  picker.setAttribute("aria-hidden", "true");
  const btn = document.querySelector('#viewBossDungeon [data-hud-action="dungeon-formation"]');
  if (btn) btn.setAttribute("aria-expanded", "false");
}

function openDungeonTeamPicker() {
  const picker = $("dungeonTeamPicker");
  if (!picker) return;
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  renderDungeonTeamPicker();
  picker.classList.remove("hidden");
  picker.setAttribute("aria-hidden", "false");
  const btn = document.querySelector('#viewBossDungeon [data-hud-action="dungeon-formation"]');
  if (btn) btn.setAttribute("aria-expanded", "true");
}

function toggleDungeonTeamPicker() {
  const picker = $("dungeonTeamPicker");
  if (!picker || picker.classList.contains("hidden")) openDungeonTeamPicker();
  else closeDungeonTeamPicker();
}

function renderDungeonTeamPicker() {
  const list = document.querySelector("#viewBossDungeon [data-dungeon-team-list]");
  if (!list) return;
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const active = dungeonPresetIndex();
  list.innerHTML = Array.from({ length: COL_SQUADS }, (_, pi) => {
    const preset = state.profile?.presets?.[pi] || { name: COL_SQUAD_NAMES[pi], catIds: [] };
    const slotCats = [0, 1, 2].map((i) => collectionCatById(preset.catIds?.[i]) || null);
    const filled = slotCats.filter(Boolean).length;
    const on = pi === active;
    const title = preset.name || COL_SQUAD_NAMES[pi];
    const thumbs = slotCats
      .map((c) => {
        if (!c) return `<span class="w-[1.55rem] h-[1.55rem] rounded bg-[#120f0d] border border-outline-variant/40 flex-shrink-0"></span>`;
        const art =
          (typeof catHeroArt === "function" && catHeroArt(c.templateId)) ||
          `/stitch-assets/cat-heroes/fighter-fire.webp?v=cel14`;
        return `<img alt="" src="${art}"/>`;
      })
      .join("");
    return `<button type="button" class="dungeon-team-picker__row${on ? " is-on" : ""}" data-dungeon-team-pick="${pi}" role="option" aria-selected="${on ? "true" : "false"}">
      ${thumbs}
      <b>${title}</b>
      <span>${on ? "активна" : `${filled}/3`}</span>
    </button>`;
  }).join("");
}

function swapDungeonFrontRear() {
  const pi = dungeonPresetIndex();
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const preset = state.profile?.presets?.[pi];
  const filled = (preset?.catIds || []).filter(Boolean).length;
  if (filled >= 2) {
    if (!swapCollectionPresetFrontRear(pi)) return false;
  } else {
    ensureDungeonTestSquad();
    const s = state.practiceSquad;
    if (!Array.isArray(s) || s.length !== 3) {
      toast("Сначала выберите команду");
      return false;
    }
    const tmp = s[0];
    s[0] = s[2];
    s[2] = tmp;
  }
  ensureDungeonTestSquad();
  renderDungeonSquadStrip();
  renderDungeonTeamPicker();
  const names = dungeonVisualRoster().map((r) => r.name);
  toast(`Порядок: ${names[0]} · ${names[1]} · ${names[2]}`);
  return true;
}

/**
 * Solo QA stub: one player «owns» the whole party, picks 3 heroes, full dungeon path test.
 * Skips real MM; keeps combat as your 3v3 wing.
 */
function enableDungeonSoloTestStub() {
  state.dungeonSoloStub = true;
  state.dungeonParty = [
    { slot: 0, name: "Вы (соло-тест)", ready: true, local: true, solo: true },
    { slot: 1, name: "Слот·Вы·2", ready: true, local: true, solo: true },
    { slot: 2, name: "Слот·Вы·3", ready: true, local: true, solo: true },
    { slot: 3, name: "Слот·Вы·4", ready: true, local: true, solo: true },
  ];
  state.dungeonPartyCode = "SOLO";
  ensureDungeonTestSquad();
  seedDungeonKeysIfNeeded();
  // Extra keys so a full short+long smoke does not block on empty wallet.
  const prog = ensureDungeonProgress();
  const id = state.selectedDungeonId || "scarlet";
  prog.keys[id] = Math.max(prog.keys[id] | 0, 5);
  persistProgress();
  state.battleMode = isRaidLobby() ? "boss" : "dungeon";
  renderDungeonLobby();
  toast(
    isRaidLobby()
      ? "Соло-тест рейда: пати 4/4 · расставьте легион 4×3 · затем «В путь»"
      : "Соло-тест: пати 4/4 · расставьте 4×3 · затем «В путь»",
  );
  maybeOpenLobbyDeployAfterReady();
}

function dungeonPartyReadyForStart() {
  if (state.dungeonSoloStub) return true;
  const readyN = (state.dungeonParty || []).filter((p) => p.ready).length;
  const sizeN = (state.dungeonParty || []).length;
  return sizeN >= 4 && readyN >= 4;
}

function renderDungeonSquadStrip() {
  const root = $("viewBossDungeon");
  if (!root) return;
  const host = root.querySelector("[data-dungeon-squad-strip]");
  if (!host) return;
  const cats = dungeonVisualCats();
  const roleBadge = (role) => {
    if (role === "tank") return "ТАНК";
    if (role === "support") return "ХИЛ";
    return "ДПС";
  };
  const toneCls = {
    secondary: {
      card: "border-secondary/40 hover:border-secondary/60",
      label: "text-secondary",
      art: "border-secondary/40",
      badge: "bg-secondary text-on-secondary",
    },
    tertiary: {
      card: "border-tertiary/40 hover:border-tertiary/60",
      label: "text-tertiary",
      art: "border-tertiary/40",
      badge: "bg-tertiary text-on-tertiary",
    },
    primary: {
      card: "border-primary/40 hover:border-primary/60",
      label: "text-primary",
      art: "border-primary/40",
      badge: "bg-primary text-on-primary",
    },
  };
  const nameEl = root.querySelector("[data-dungeon-squad-name]");
  if (nameEl) nameEl.textContent = dungeonActiveSquadName();
  // Same card chrome as PvE yard; 3-col strip (не вертикальный стек).
  host.innerHTML = PVE_YARD_LANES.map((lane, i) => {
    const c = cats[i];
    const role = c && typeof homeCatRole === "function" ? homeCatRole(c) : "";
    const art = c
      ? (typeof catHeroArt === "function" && catHeroArt(c.templateId)) ||
        `/stitch-assets/cat-heroes/fighter-fire.webp?v=cel14`
      : "";
    const name = c && typeof catSheetName === "function" ? catSheetName(c) : c?.templateId || "Пусто";
    const lvl = c?.level != null ? c.level : "—";
    const stats = c && typeof statsForCat === "function" ? statsForCat(c) : null;
    const hp = stats && typeof formatSheetNum === "function" ? formatSheetNum(stats.hp) : "—";
    const atk = stats && typeof formatSheetNum === "function" ? formatSheetNum(stats.atk) : "—";
    const tc = toneCls[lane.tone] || toneCls.primary;
    const badge = role ? roleBadge(role) : lane.badge;
    if (!c) {
      return `<div class="bg-surface-container rounded-xl p-1.5 border border-dashed border-outline-variant/50 flex flex-col justify-center items-center min-h-[7.5rem] text-on-surface-variant">
        <span class="text-[10px] font-label-sm font-bold uppercase tracking-wider">${lane.label}</span>
        <span class="material-symbols-outlined text-2xl mt-1">add</span>
      </div>`;
    }
    return `<div class="bg-surface-container rounded-xl p-1.5 border ${tc.card} flex flex-col justify-between transition-all shadow-md group relative overflow-hidden min-w-0">
      <div class="flex items-center justify-between mb-1 z-10 relative gap-0.5">
        <span class="text-[10px] font-label-sm ${tc.label} font-bold uppercase tracking-wider truncate">${lane.label}</span>
        <span class="text-[10px] font-stat-numeral text-primary font-bold bg-primary/10 px-1 py-0.5 rounded shrink-0">Ур. ${lvl}</span>
      </div>
      <div class="dungeon-squad-hero-art w-full rounded-lg overflow-hidden relative bg-surface-container-highest border ${tc.art} shadow-inner">
        <img class="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300" alt="${String(name).replace(/"/g, "&quot;")}" src="${art}"/>
        <div class="absolute inset-0 bg-gradient-to-t from-surface-container via-transparent to-transparent opacity-80 pointer-events-none"></div>
        <span class="absolute bottom-1 left-1 ${tc.badge} text-[9px] font-bold px-1 py-0.5 rounded leading-tight shadow-sm">${badge}</span>
      </div>
      <div class="flex flex-col min-w-0 mt-1.5 z-10 relative">
        <span class="font-label-md text-[11px] text-on-surface font-bold truncate leading-tight">${name}</span>
        <div class="flex items-center justify-between gap-0.5 mt-1">
          <span class="text-secondary text-[10px] font-stat-numeral flex items-center gap-0.5 font-bold leading-none"><span class="material-symbols-outlined text-[12px]">favorite</span>${hp}</span>
          <span class="text-primary text-[10px] font-stat-numeral flex items-center gap-0.5 font-bold leading-none"><span class="material-symbols-outlined text-[12px]">swords</span>${atk}</span>
        </div>
      </div>
    </div>`;
  }).join("");
}

function selectDungeon(id, path = state.dungeonPath, fork = state.dungeonFork) {
  const d = dungeonById(id);
  if (!d) {
    toast("Данж не найден в catalog");
    return;
  }
  state.selectedDungeonId = d.id;
  // Path is chosen in-battle by vote; keep provisional short for entry node only.
  state.dungeonPath = "short";
  state.dungeonPathLocked = false;
  state.dungeonPathVoteOpen = false;
  state.dungeonFork = fork === "right" ? "right" : "left";
  state.dungeonNodeIndex = 0;
  state.selectedStageId = dungeonEntryStageId(d.id) || state.selectedStageId;
  void path;
  renderDungeonLobby();
}

function isRaidLobby() {
  return state.dungeonLobbyKind === "raid";
}

function ensureRaidCatalogPicks(root) {
  const catalog = root.querySelector("[data-dungeon-catalog]");
  if (!catalog) return;
  let host = catalog.querySelector("[data-raid-catalog-picks]");
  if (!host) {
    host = document.createElement("div");
    host.setAttribute("data-raid-catalog-picks", "1");
    host.className = "flex flex-col gap-1.5";
    catalog.appendChild(host);
  }
  const raids = state.raidsCatalog?.raids || [];
  const blurb = {
    myaurra: "Солнечные львы · Мяурра · пати 4×3",
    talass: "Глубинные рыси · Таласс · пати 4×3",
    vulcan: "Пепельные кицунэ · Вулкан · пати 4×3",
  };
  host.innerHTML = raids
    .map((r) => {
      const on = isRaidLobby() && r.raidId === state.raidId;
      return `<article class="dungeon-pick${on ? " is-on" : ""} rounded-lg border ${
        on ? "border-primary/55 bg-[#1a1613]" : "border-outline-variant/40 bg-[#1a1613] hover:border-primary/45"
      } p-2 cursor-pointer" data-catalog-kind="raid" data-raid-id="${r.raidId}" tabindex="0">
        <header class="flex items-center justify-between gap-1 mb-1">
          <span class="text-[11px] font-bold ${on ? "text-primary" : "text-on-surface"} truncate">${r.title_ru}</span>
          <span class="text-[9px] px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary border border-tertiary/35 font-bold">эпос</span>
        </header>
        <p class="text-[10px] text-on-surface-variant leading-snug">${blurb[r.raidId] || "Рейд · легион 12 котов"}</p>
        <div class="flex items-center justify-between mt-1.5 text-[9px]">
          <span class="text-outline">Кооп 4×3</span>
          <span class="${on ? "text-primary" : "text-on-surface-variant"} font-bold">короткий / длинный</span>
        </div>
      </article>`;
    })
    .join("");
}

function syncDungeonCenterPanels() {
  const root = $("viewBossDungeon");
  if (!root) return;
  // Center = stage until Ready 4/4; then shared 4×3 (12) board for dungeon AND raid (D-064).
  if (!dungeonPartyReadyForStart()) {
    if (isRaidLobby()) state.raidDeployOpen = false;
    else state.dungeonDeployOpen = false;
  }
  const raidDeploy = !!(state.raidDeployOpen && isRaidLobby() && dungeonPartyReadyForStart());
  const dungDeploy = !!(state.dungeonDeployOpen && !isRaidLobby() && dungeonPartyReadyForStart());
  const deploy = raidDeploy || dungDeploy;
  root.querySelector("[data-dungeon-stage-panel]")?.classList.toggle("hidden", deploy);
  root.querySelector("[data-dungeon-deploy-panel]")?.classList.toggle("hidden", !deploy);
  // Legacy 3-slot «Доступные Герои» — superseded; both modes use 12 cells.
  root.querySelector("[data-dungeon-form-panel]")?.classList.add("hidden");
  root.querySelector("[data-dungeon-rewards-row]")?.classList.toggle("hidden", deploy);
  const title = root.querySelector("[data-dungeon-deploy-panel] .font-headline-md");
  if (title) title.textContent = isRaidLobby() ? "Состав легиона" : "Расстановка пати 4×3";
  if (deploy) renderRaidLegionBoard();
}

/** Only call after party hits Ready 4/4 in raid mode. */
function maybeOpenRaidDeployAfterReady() {
  if (!isRaidLobby()) return;
  if (!dungeonPartyReadyForStart()) return;
  if (state.raidDeployConfirmed && state.raidDeployOpen) return;
  // D-064: always open empty — player places first, bots fill later.
  showRaidDeployCenter({ autoFill: false });
}

/** After Ready 4/4 in dungeon — same 12-cell 4×3 board as raid (D-064). */
function maybeOpenDungeonDeployAfterReady() {
  if (isRaidLobby()) return;
  if (!dungeonPartyReadyForStart()) return;
  if (state.dungeonDeployConfirmed && state.dungeonDeployOpen) return;
  showDungeonDeployCenter({ autoFill: false });
}

function maybeOpenLobbyDeployAfterReady() {
  if (isRaidLobby()) maybeOpenRaidDeployAfterReady();
  else maybeOpenDungeonDeployAfterReady();
}

function renderDungeonLobby() {
  const root = $("viewBossDungeon");
  if (!root || !state.dungeonCoop) return;
  closeDungeonTeamPicker();
  seedDungeonKeysIfNeeded();
  ensureRaidCatalogPicks(root);

  const filter = state.dungeonCatalogFilter || "all";
  root.querySelectorAll("[data-dungeon-filter]").forEach((el) => {
    el.classList.toggle("is-on", el.getAttribute("data-dungeon-filter") === filter);
  });
  root.querySelectorAll("[data-catalog-kind='dungeon']").forEach((el) => {
    el.classList.toggle("hidden", filter === "raid");
  });
  const raidPicks = root.querySelector("[data-raid-catalog-picks]");
  if (raidPicks) raidPicks.classList.toggle("hidden", filter === "dungeon");

  const catalogTitle = root.querySelector("[data-dungeon-catalog-title]");
  if (catalogTitle) {
    catalogTitle.textContent =
      filter === "raid" ? "Каталог рейдов" : filter === "dungeon" ? "Каталог склепов" : "Каталог походов";
  }
  const catalogCount = root.querySelector("[data-dungeon-catalog-count]");
  if (catalogCount) {
    catalogCount.textContent =
      filter === "raid" ? "3 босса" : filter === "dungeon" ? "5 зон" : "данж+рейд";
  }

  const raid = isRaidLobby();
  const crumbEm = root.querySelector(".dojo-crumb em");
  if (crumbEm) crumbEm.textContent = "Походы";
  const modeLine = root.querySelector(".dojo-mode");
  if (modeLine) {
    modeLine.textContent = raid
      ? "Рейд легиона 12 · пати 4×3 · путь short/long голосованием после 1-го отряда"
      : "Данжи 3v3 и рейды 12 · фильтр Все / Данж / Рейд · ключи склепа";
  }
  if (raid) {
    state.dungeonDeployOpen = false;
    syncRaidLimitsFromLiveOps();
    ensureRaidLegion();
    const rdef = raidDef();
    const ui = RAID_BOSS_UI[rdef?.raidId] || RAID_BOSS_UI.myaurra;
    root.querySelectorAll(".dungeon-pick[data-dungeon]").forEach((el) => el.classList.remove("is-on"));
    root.querySelectorAll(".dungeon-pick[data-raid-id]").forEach((el) => {
      el.classList.toggle("is-on", el.getAttribute("data-raid-id") === state.raidId);
    });
    const label = root.querySelector("[data-dungeon-active-label]");
    if (label) label.textContent = "Активный рейд";
    const title = root.querySelector("[data-dungeon-active-title]");
    if (title) title.textContent = rdef?.title_ru || state.raidId;
    const sub = root.querySelector("[data-dungeon-active-sub]");
    if (sub) sub.textContent = `${ui.place_ru} · пати 4×3 · легион 12 · путь голосованием`;
    const pathHint = root.querySelector("[data-dungeon-path-hint]");
    if (pathHint) {
      pathHint.textContent = state.raidDeployOpen
        ? "Расставьте легион 4×3 из команды справа · «Готово» запускает бой · путь short/long — голосование в бою."
        : "Пока пати не «Готов» 4/4 — здесь сцена рейда. После «Готов» всех центр сменится на расстановку.";
    }
    const timeEl = root.querySelector("[data-dungeon-time]");
    if (timeEl) {
      const short = rdef?.paths?.short?.etaMin;
      const long = rdef?.paths?.long?.etaMin;
      const a = Array.isArray(short) ? short[0] : 18;
      const b = Array.isArray(long) ? long[1] : 30;
      timeEl.textContent = `≤${a}–${b} мин`;
    }
    const loot = root.querySelector("[data-dungeon-loot-chip]");
    if (loot) loot.textContent = "PvE-сеты";
    const mode = root.querySelector("[data-dungeon-mode-chip]");
    if (mode) mode.textContent = "легион 12";
    const cost = root.querySelector("[data-dungeon-entry-cost]");
    if (cost) cost.textContent = "1 попытка / вход";
    const fcEl = root.querySelector("[data-dungeon-first-clear]");
    if (fcEl) {
      fcEl.innerHTML = `<span class="material-symbols-outlined text-[12px]">swords</span> ЭПОС`;
      fcEl.classList.add("text-tertiary");
    }
    const rewardsLabel = root.querySelector("[data-dungeon-rewards-label]");
    if (rewardsLabel) rewardsLabel.textContent = "Награды рейда";
    const bg = root.querySelector("[data-dungeon-stage-bg]");
    if (bg) {
      const rid = rdef?.raidId || state.raidId;
      bg.src = rid ? `/stitch-assets/modes/raid-${rid}-bg.webp?v=loc1` : "/stitch-assets/modes/raid-lair-bg.webp";
    }
    // Keep stage bg only — no pitboss cutout over the lair (lobby reads as place, not portrait).
    root.querySelector("[data-dungeon-boss-art]")?.classList.add("hidden");
    root.querySelector("[data-dungeon-fork-wrap]")?.classList.add("hidden");
  } else {
    const d = dungeonById();
    if (!d) return;
    const nodes = dungeonPathNodes();
    const path = d.paths?.[state.dungeonPath];
    root.querySelectorAll(".dungeon-pick[data-dungeon]").forEach((el) => {
      const id = el.getAttribute("data-dungeon");
      el.classList.toggle("is-on", id === d.id);
    });
    root.querySelectorAll(".dungeon-pick[data-raid-id]").forEach((el) => el.classList.remove("is-on"));
    root.querySelectorAll("[data-dungeon-path]").forEach((el) => el.classList.add("hidden"));
    root.querySelectorAll("[data-dungeon-fork]").forEach((el) => {
      el.classList.toggle("is-on", el.getAttribute("data-dungeon-fork") === state.dungeonFork);
      el.classList.toggle(
        "hidden",
        !state.dungeonPathLocked || state.dungeonPath !== "long" || !path?.forkF2,
      );
    });
    const forkWrap = root.querySelector("[data-dungeon-fork-wrap]");
    if (forkWrap) {
      forkWrap.classList.toggle(
        "hidden",
        !state.dungeonPathLocked || state.dungeonPath !== "long" || !path?.forkF2,
      );
    }
    if (path?.forkF2) {
      const leftBtn = root.querySelector('[data-dungeon-fork="left"]');
      const rightBtn = root.querySelector('[data-dungeon-fork="right"]');
      if (leftBtn) leftBtn.textContent = path.forkF2.left_ru || "Налево";
      if (rightBtn) rightBtn.textContent = path.forkF2.right_ru || "Направо";
    }
    const pathHint = root.querySelector("[data-dungeon-path-hint]");
    if (pathHint) {
      if (state.dungeonDeployOpen) {
        pathHint.textContent =
          "Расставьте пати 4×3 из команды справа · каждый — своих 3 · «Готово» запускает бой · путь short/long — голосование в бою.";
      } else if (state.dungeonPathLocked) {
        pathHint.textContent = `Путь зафиксирован: ${state.dungeonPath === "long" ? "длинный" : "короткий"}`;
      } else {
        pathHint.textContent =
          "Пока пати не «Готов» 4/4 — здесь сцена склепа. После «Готов» всех центр сменится на расстановку 4×3.";
      }
    }
    const label = root.querySelector("[data-dungeon-active-label]");
    if (label) label.textContent = "Активный данж";
    const title = root.querySelector("[data-dungeon-active-title]");
    if (title) title.textContent = d.title_ru || d.id;
    const sub = root.querySelector("[data-dungeon-active-sub]");
    if (sub) {
      if (!state.dungeonPathLocked) {
        sub.textContent = `Входной отряд · путь позже голосованием · 3v3`;
      } else {
        const tmax =
          state.dungeonPath === "short"
            ? state.dungeonCoop.timing?.shortMaxMin
            : state.dungeonCoop.timing?.longMaxMin;
        const forkHint =
          state.dungeonPath === "long" && path?.forkF2
            ? ` · F2 ${state.dungeonFork === "right" ? path.forkF2.right_ru || "право" : path.forkF2.left_ru || "лево"}`
            : "";
        sub.textContent = `${path?.label_ru || state.dungeonPath}${forkHint} · ${nodes.length} узлов · ≤${tmax || "?"} мин · 3v3`;
      }
    }
    const timeEl = root.querySelector("[data-dungeon-time]");
    if (timeEl) {
      timeEl.textContent = state.dungeonPathLocked
        ? state.dungeonPath === "short"
          ? `≤${state.dungeonCoop.timing?.shortMaxMin || 10} мин`
          : `≤${state.dungeonCoop.timing?.longMaxMin || 15} мин`
        : `≤${state.dungeonCoop.timing?.shortMaxMin || 10}–${state.dungeonCoop.timing?.longMaxMin || 15} мин`;
    }
    const loot = root.querySelector("[data-dungeon-loot-chip]");
    if (loot) loot.textContent = "редметы с босса";
    const mode = root.querySelector("[data-dungeon-mode-chip]");
    if (mode) mode.textContent = "3v3";
    const cost = root.querySelector("[data-dungeon-entry-cost]");
    if (cost) cost.textContent = "Ключ ×1 / вход";
    const keysEl = root.querySelector("[data-dungeon-keys]");
    if (keysEl) keysEl.textContent = String(dungeonKeyCount(d.id));
    const runsEl = root.querySelector("[data-dungeon-runs]");
    if (runsEl) runsEl.textContent = String(ensureDungeonProgress().runs || 0);
    const raresEl = root.querySelector("[data-dungeon-rares-count]");
    if (raresEl) raresEl.textContent = String((ensureDungeonProgress().rares || []).length);
    const fcEl = root.querySelector("[data-dungeon-first-clear]");
    if (fcEl) {
      const done = !!ensureDungeonProgress().firstClear[d.id];
      fcEl.innerHTML = `<span class="material-symbols-outlined text-[12px]">verified</span> ${
        done ? "First-clear ✓" : "First-clear бонус"
      }`;
      fcEl.classList.toggle("text-secondary", done);
      fcEl.classList.remove("text-tertiary");
    }
    const rewardsLabel = root.querySelector("[data-dungeon-rewards-label]");
    if (rewardsLabel) rewardsLabel.textContent = "Награды склепа";
    const bg = root.querySelector("[data-dungeon-stage-bg]");
    if (bg) {
      bg.src = d?.id ? `/stitch-assets/modes/dungeon-${d.id}-bg.webp?v=loc1` : "/stitch-assets/modes/dungeon-crypt-bg.webp";
    }
    root.querySelector("[data-dungeon-boss-art]")?.classList.add("hidden");
    state.raidDeployOpen = false;
    // Keep dungeon deploy flags when re-rendering dungeon lobby.
  }

  const partyBox = root.querySelector("[data-dungeon-party]");
  if (partyBox) {
    partyBox.innerHTML = "";
    for (const p of state.dungeonParty || []) {
      const row = document.createElement("div");
      row.className =
        "rounded-md border px-2 py-1 text-[10px] flex justify-between " +
        (p.ready ? "border-primary/40 bg-primary/10" : "border-outline-variant/30 bg-[#1a1613]");
      row.innerHTML = `<span>${p.name}</span><b>${p.ready ? "готов" : "…"}</b>`;
      partyBox.appendChild(row);
    }
  }
  const codeEl = root.querySelector("[data-dungeon-party-code]");
  if (codeEl) {
    if (state.dungeonPartyCode) {
      codeEl.textContent = `Код: ${state.dungeonPartyCode}`;
      codeEl.classList.remove("hidden");
    } else {
      codeEl.textContent = "";
      codeEl.classList.add("hidden");
    }
  }
  const readyN = (state.dungeonParty || []).filter((p) => p.ready).length;
  const sizeN = (state.dungeonParty || []).length;
  const partyHint = root.querySelector("[data-dungeon-party-hint]");
  if (partyHint) {
    if (state.dungeonSoloStub) {
      partyHint.textContent = "Соло-тест · пати 4/4 · после «Готов» — расстановка 4×3";
    } else if (readyN < 4) {
      partyHint.textContent = `Пати ${readyN}/${Math.max(4, sizeN)} готов · или «Соло-тест»`;
    } else if (raid && !state.raidDeployConfirmed) {
      partyHint.textContent = "Пати 4/4 готовы · расставьте легион 4×3 в центре";
    } else if (raid) {
      partyHint.textContent = "Пати 4/4 · строй принят · можно в путь";
    } else if (!state.dungeonDeployConfirmed) {
      partyHint.textContent = "Пати 4/4 готовы · расставьте пати 4×3 в центре";
    } else {
      partyHint.textContent = "Пати 4/4 · строй принят · можно в путь";
    }
  }
  const soloChip = root.querySelector("[data-dungeon-solo-chip]");
  if (soloChip) soloChip.classList.toggle("hidden", !state.dungeonSoloStub);

  const startBtn = root.querySelector('[data-hud-action="dungeon-start"]');
  if (startBtn) {
    const label = startBtn.querySelector("span:not(.material-symbols-outlined):not(.px-2)");
    const chip = startBtn.querySelector(".px-2");
    if (raid) {
      if (label) label.textContent = "В путь · легион 12";
      if (chip) chip.textContent = "1 попытка";
      const icon = startBtn.querySelector(".material-symbols-outlined");
      if (icon) icon.textContent = "skull";
      const can =
        !state.raidWeeklyLocked &&
        state.raidAttemptsLeft > 0 &&
        ((dungeonPartyReadyForStart() && state.raidDeployConfirmed && validateRaidComposition().ok) ||
          dungeonVisualCats().filter(Boolean).length >= 3);
      startBtn.disabled = !can;
      startBtn.classList.toggle("opacity-45", !can);
    } else {
      if (label) label.textContent = "В путь · 3v3";
      if (chip) chip.textContent = "1 ключ";
      const icon = startBtn.querySelector(".material-symbols-outlined");
      if (icon) icon.textContent = "fort";
      const can = dungeonVisualCats().filter(Boolean).length >= 3;
      startBtn.disabled = !can;
      startBtn.classList.toggle("opacity-45", !can);
    }
  }

  const formBtn = root.querySelector('[data-hud-action="dungeon-formation"]');
  if (formBtn) {
    const formLabel = formBtn.querySelector("span:not(.material-symbols-outlined)");
    if (formLabel) formLabel.textContent = "Выбор команды";
    const formIcon = formBtn.querySelector(".material-symbols-outlined");
    if (formIcon) formIcon.textContent = "group";
  }

  syncDungeonCenterPanels();
  renderDungeonSquadStrip();
}

function dungeonEntryStageId(dungeonId = state.selectedDungeonId) {
  const d = dungeonById(dungeonId);
  return d?.paths?.short?.nodes?.[0] || d?.paths?.long?.nodes?.[0] || null;
}

function resetDungeonPathVote() {
  state.dungeonPathLocked = false;
  state.dungeonPathVoteOpen = false;
  state.dungeonPathVotes = { short: 0, long: 0, myVote: null, botsDone: false };
  state.dungeonPath = "short";
  state.dungeonNodeIndex = 0;
}

function openDungeonPathVote() {
  state.dungeonPathVoteOpen = true;
  state.dungeonAdvancing = false;
  state.battle = null;
  state.lastResult = null;
  state.dungeonPathVotes = { short: 0, long: 0, myVote: null, botsDone: false };
  // Solo stub: skip bot tally — one click locks.
  renderDungeonPathVotePanel();
  toast(
    state.dungeonSoloStub
      ? "Соло-тест: выберите короткий или длинный путь"
      : "Отряд сражён · голосуйте за путь",
  );
}

function renderDungeonPathVotePanel() {
  let panel = document.querySelector("[data-dungeon-path-vote]");
  if (!state.dungeonPathVoteOpen) {
    if (panel) panel.classList.add("hidden");
    return;
  }
  if (!panel) {
    panel = document.createElement("div");
    panel.setAttribute("data-dungeon-path-vote", "1");
    panel.className = "raid-path-vote";
    document.body.appendChild(panel);
  }
  panel.classList.remove("hidden");
  const d = dungeonById();
  const shortL = d?.paths?.short?.label_ru || "Короткий";
  const longL = d?.paths?.long?.label_ru || "Длинный";
  const v = state.dungeonPathVotes;
  const solo = !!state.dungeonSoloStub;
  panel.innerHTML = `
    <div class="raid-path-vote-card">
      <header>
        <span class="material-symbols-outlined text-primary">fork_right</span>
        <div>
          <strong>Выбор пути данжа</strong>
          <p>${solo ? "Соло-тест · ваш голос = решение" : "Голосование пати после 1-го отряда"}</p>
        </div>
      </header>
      <div class="raid-path-vote-opts">
        <button type="button" class="raid-path-vote-opt${v.myVote === "short" ? " is-on" : ""}" data-dungeon-vote="short">
          <b>Короткий</b><span>${shortL}</span>
        </button>
        <button type="button" class="raid-path-vote-opt${v.myVote === "long" ? " is-on" : ""}" data-dungeon-vote="long">
          <b>Длинный</b><span>${longL}</span>
        </button>
      </div>
      <footer>
        ${solo ? "" : `<button type="button" class="wire-btn" data-hud-action="dungeon-path-bots">Добор голосов</button>`}
        <button type="button" class="mode-cta" data-hud-action="dungeon-path-lock"${v.myVote ? "" : " disabled"}>Зафиксировать и дальше</button>
      </footer>
    </div>
  `;
  if (!panel.dataset.bound) {
    panel.dataset.bound = "1";
    panel.addEventListener("click", (ev) => {
      const vote = ev.target.closest("[data-dungeon-vote]");
      if (vote) {
        state.dungeonPathVotes.myVote = vote.getAttribute("data-dungeon-vote") === "long" ? "long" : "short";
        if (state.dungeonSoloStub) {
          state.dungeonPathVotes.short = state.dungeonPathVotes.myVote === "short" ? 1 : 0;
          state.dungeonPathVotes.long = state.dungeonPathVotes.myVote === "long" ? 1 : 0;
          state.dungeonPathVotes.botsDone = true;
        }
        renderDungeonPathVotePanel();
        return;
      }
      const act = ev.target.closest("[data-hud-action]");
      if (!act) return;
      const a = act.getAttribute("data-hud-action");
      if (a === "dungeon-path-bots") {
        state.dungeonPathVotes.botsDone = true;
        const lean = state.dungeonPathVotes.myVote || "short";
        state.dungeonPathVotes.short = lean === "short" ? 3 : 1;
        state.dungeonPathVotes.long = lean === "long" ? 3 : 1;
        renderDungeonPathVotePanel();
      }
      if (a === "dungeon-path-lock") {
        const my = state.dungeonPathVotes.myVote;
        if (!my) {
          toast("Сначала выберите путь");
          return;
        }
        const v2 = state.dungeonPathVotes;
        const win =
          state.dungeonSoloStub || v2.long === v2.short
            ? my
            : v2.long > v2.short
              ? "long"
              : "short";
        state.dungeonPath = win;
        state.dungeonPathLocked = true;
        state.dungeonPathVoteOpen = false;
        state.dungeonNodeIndex = 1;
        const nodes = dungeonPathNodes();
        state.selectedStageId = nodes[1] || nodes[0];
        renderDungeonPathVotePanel();
        toast(`Путь: ${win === "long" ? "длинный" : "короткий"} · дальше`);
        startYard(false);
      }
    });
  }
}

async function startDungeonRun() {
  if (isRaidLobby()) {
    viewRaidFight({ autoPlay: false });
    return;
  }
  const entry = dungeonEntryStageId();
  if (!entry) {
    toast("Нет узлов пути — проверьте dungeons_coop_v1.json");
    return;
  }
  const dung = dungeonById();
  if (dungeonKeyCount(dung?.id) <= 0) {
    toast("Нет ключа — купите за рыбу или «Соло-тест»");
    return;
  }
  if (dungeonVisualCats().filter(Boolean).length < 3) {
    ensureDungeonTestSquad();
  }
  if (dungeonVisualCats().filter(Boolean).length < 3) {
    openDungeonTeamPicker();
    showGateTip(t("dungeon.gate.squad", "Выберите команду из 3 котиков."));
    return;
  }
  if (!dungeonPartyReadyForStart()) {
    state.dungeonSoloStub = true;
    state.dungeonParty = [
      { id: "self", name: "Вы", ready: true },
      { id: "bot1", name: "Бот-танк", ready: true },
      { id: "bot2", name: "Бот-дпс", ready: true },
      { id: "bot3", name: "Бот-хил", ready: true },
    ];
  }
  state.dungeonDeployConfirmed = true;
  syncDungeonCombatSquadFromPlayer();
  renderDungeonLobby();
  showDungeonLoad(true, { autoPlay: false });
}

async function advanceDungeonNodeAfterWin() {
  skipCombatFx();
  const idx = Math.max(0, Number(state.dungeonNodeIndex) || 0);
  grantDungeonNodeLoot();
  if (!state.dungeonPathLocked && idx === 0) {
    openDungeonPathVote();
    return true;
  }
  const nodes = dungeonPathNodes();
  if (idx >= nodes.length - 1) {
    state.dungeonAdvancing = false;
    grantDungeonBossLoot();
    return false;
  }
  state.dungeonAdvancing = true;
  state.dungeonNodeIndex = idx + 1;
  state.selectedStageId = nodes[state.dungeonNodeIndex];
  state.battle = null;
  state.lastResult = null;
  toast(`Узел ${state.dungeonNodeIndex + 1}/${nodes.length} · +рыба`);
  try {
    const diff = await createPvE({
      autoPlay: false,
      stageId: state.selectedStageId,
      carryAlive: null,
    });
    await applyDiff(diff, `CreatePvE dungeon ${state.selectedStageId}`);
    return true;
  } catch (err) {
    log(`dungeon advance fail: ${err.message}`);
    alert(err.message);
    return false;
  } finally {
    state.dungeonAdvancing = false;
  }
}

/**
 * Resolve stage + player team for the active battle mode.
 * Prevents practice dummies / stale mythmir waves / wrong-chapter soldiers leaking across modes.
 */
function resolveBattlePlan(mode = state.battleMode) {
  const m = String(mode || "pve");
  if (m === "practice") {
    return {
      mode: "practice",
      stageId: PRACTICE_STAGE,
      team: combatSquadIds(),
      carryAlive: null,
    };
  }
  if (m === "boss") {
    // Legion raid path takes priority over legacy boss_first waves.
    const raidStage = raidCurrentStageId();
    const usingRaid =
      !!raidDef() &&
      (state.formationMode === "raid" ||
        !!state.raidBattlePreview ||
        String(state.selectedStageId || "").startsWith("raid_") ||
        String(raidStage || "").startsWith("raid_"));
    if (usingRaid) {
      return {
        mode: "boss",
        stageId: raidStage || state.selectedStageId,
        team: raidCombatWingIds(),
        carryAlive: null,
      };
    }
    const waves = state.bossFirst?.waves || [];
    const idx = Math.max(0, Number(state.bossWaveIndex) || 0);
    const stageId = waves[idx]?.stageId || state.selectedStageId || "boss_first_w1";
    return { mode: "boss", stageId, team: combatSquadIds(), carryAlive: null };
  }
  if (m === "dungeon") {
    const nodes = dungeonPathNodes();
    const idx = Math.max(0, Math.min(nodes.length - 1, Number(state.dungeonNodeIndex) || 0));
    const stageId =
      !state.dungeonPathLocked && idx === 0
        ? dungeonEntryStageId() || nodes[0] || state.selectedStageId
        : nodes[idx] || state.selectedStageId;
    return { mode: "dungeon", stageId, team: ensureDungeonTestSquad(), carryAlive: null };
  }
  if (m === "pvp") {
    return { mode: "pvp", stageId: null, team: pvpSquadIds(), carryAlive: null };
  }
  // PvE / guild_demo / default → Mythmir chapter wave
  const ch = Math.max(1, Math.min(5, Number(state.pveChapter) || 1));
  const parsed = parseMythmirStageId(state.selectedStageId);
  if (!parsed || parsed.chapter !== ch) {
    // Stale practice/boss/other-chapter id → start this chapter at wave 1 soldiers.
    state.pveChapter = ch;
    state.pveStage = "entrance";
    state.selectedStageId = pveStageId(ch, "entrance");
    resetPveCarryAlive();
  } else {
    syncPveFromStageId(state.selectedStageId);
  }
  return {
    mode: "pve",
    stageId: state.selectedStageId,
    team: combatSquadIds(),
    carryAlive: state.pveCarryAlive,
  };
}

/**
 * SL stub spend — HUD/profile only until economy-service (D1).
 * DEV: bowl gate off — PvE entry does not consume/block on bowls.
 * Flip FREE_PVE_BOWLS to false when daily limits return.
 */
const FREE_PVE_BOWLS = true;

function spendBowlStub() {
  if (FREE_PVE_BOWLS) return true;
  if (state.profile && typeof state.profile.bowls === "number") {
    if (state.profile.bowls <= 0) {
      toast(t("limits.bowl.empty", "Миски на сегодня кончились (stub)"));
      return false;
    }
    state.profile.bowls -= 1;
    state.wallet.milk = state.profile.bowls;
    renderCurrency();
    toast(`Миска −1 · осталось ${state.profile.bowls} (stub)`);
  }
  return true;
}

function spendTicketStub() {
  if (state.profile && typeof state.profile.pvpTickets === "number") {
    if (state.profile.pvpTickets <= 0) {
      toast(t("limits.ticket.empty", "Билеты PvP на сегодня кончились (stub)"));
      return false;
    }
    state.profile.pvpTickets -= 1;
    state.wallet.energy = `${state.profile.pvpTickets}/5`;
    renderCurrency();
    toast(`Билет −1 · осталось ${state.profile.pvpTickets} (stub)`);
  }
  return true;
}

function renderStarters(intoId) {
  const box = $(intoId);
  if (!box) return;
  box.innerHTML = "";
  const cats = state.profile?.cats || [];
  if (cats.length) {
    for (const c of cats) {
      const m = starterMeta(c.templateId);
      const role = c.role || m.role;
      const element = c.element || m.element;
      const d = document.createElement("div");
      d.className = "tile";
      const origin = c.origin || "?";
      const extra =
        role === "farm"
          ? "farm · inventory · SL no crop"
          : `${role} · ${element} · ${origin}${c.variant ? ` · ${c.variant}` : ""}`;
      d.innerHTML = `<strong>${c.templateId}</strong><div class="meta">${extra}</div>`;
      box.appendChild(d);
    }
    return;
  }
  const ids = combatStarterIds();
  for (const id of ids) {
    const m = starterMeta(id);
    const d = document.createElement("div");
    d.className = "tile";
    d.innerHTML = `<strong>${id}</strong><div class="meta">${m.role} · ${m.element} · ${m.lane}</div>`;
    box.appendChild(d);
  }
}

function softNavigateFromLabel(_label) {
  // Old stitch menu/submenu soft-links are off while every screen is rebuilt from new art.
  // Needle list below stays for verify-nav; it is not executed.
  return false;
}

const SOFT_NAV_LEGACY = [
    ["в поход", () => navigate("formation")],
    ["в бой pvp", () => navigate("pvp")],
    ["вступить в дуэль", () => navigate("formation")],
    ["выступить легионом", () => navigate("formation")],
    ["штурмовать данж", () => navigate("formation")],
    ["штурмовать башн", () => startGuildBattle()],
    ["штурмовать врата", () => navigate("guild_battle")],
    ["штурмовать", () => navigate("formation")],
    ["вступить в рейд", () => navigate("boss_raid")],
    ["вступить в группу", () => navigate("boss_dungeon")],
    ["в бой", () => navigate("formation")],
    ["остановить тест", () => navigate("hub")],
    ["дуэль", () => navigate("formation")],
    ["забрать всё", () => navigate("pass")],
    ["в лс", () => navigate("chat_friends")],
    ["следующий узел", () => navigate("yard")],
    ["данж", () => navigate("boss_dungeon")],
    ["подземел", () => navigate("boss_dungeon")],
    ["к рейду", () => navigate("boss_raid")],
    ["к осаде", () => navigate("guild_battle")],
    ["рейд", () => navigate("boss_raid")],
    ["легион", () => navigate("boss_raid")],
    ["война гильдий", () => navigate("guild_battle")],
    ["зал гильдии", () => navigate("guild")],
    ["главный хаб", () => navigate("hub")],
    ["мифмир", () => navigate("yard")],
    ["двор", () => navigate("farm", { soon: "farm" })],
    ["коллекция", () => navigate("collection")],
    ["хаб торговли", () => navigate("trade_hub")],
    ["войти в бар", () => navigate("tavern")],
    ["в магазин", () => navigate("shop")],
    ["на рынок", () => navigate("market")],
    ["в зал аукциона", () => navigate("auction")],
    ["выставить лот", () => navigate("auction")],
    ["рейтинг гильдий", () => navigate("rating_guilds")],
    ["рейтинг игроков", () => navigate("rating_players")],
    ["рейтинг данж", () => navigate("rating_dungeon")],
    ["рейтинг рейд", () => navigate("rating_raid")],
    ["лавка славы", () => navigate("shop")],
    ["лавка", () => navigate("shop")],
    ["маркет", () => navigate("market")],
    ["аукцион", () => navigate("auction")],
    ["таверна", () => navigate("tavern")],
    ["pvp", () => navigate("pvp")],
    ["арена", () => navigate("pvp")],
    ["пасс", () => navigate("pass")],
    ["расстанов", () => navigate("formation")],
    ["сменить отряд", () => navigate("formation")],
    ["строй", () => navigate("formation")],
    ["бой гильдий", () => navigate("guild_battle")],
    ["гильдия", () => navigate("guild")],
    ["клан", () => navigate("guild")],
    ["ферма", () => navigate("farm", { soon: "farm" })],
    ["питомник", () => navigate("breeding")],
    ["скрещиван", () => navigate("breeding")],
    ["крафт", () => navigate("craft")],
    ["кузниц", () => navigate("craft")],
    ["карточки экип", () => navigate("equip_cards")],
    ["сеты брони", () => navigate("armor_sets")],
    ["атлас сетов", () => navigate("armor_sets")],
    ["оружейные сет", () => navigate("class_sets")],
    ["арсенал класс", () => navigate("class_sets")],
    ["классовых сет", () => navigate("class_sets")],
    ["кодекс геро", () => navigate("heroes")],
    ["фолиант", () => navigate("heroes")],
    ["экипиров", () => navigate("gear")],
    ["оружейн", () => navigate("gear")],
    ["дом хран", () => navigate("farm", { soon: "farm" })],
    ["усадьб", () => navigate("farm", { soon: "farm" })],
    ["персонаж", () => navigate("home")],
    ["войти в таверн", () => navigate(bootTabAfterLogin())],
    ["войти", () => navigate(bootTabAfterLogin())],
    ["чат", () => navigate("chat_global")],
    ["рейтинг", () => navigate("rating_players")],
    ["тренир", () => navigate("practice")],
    ["манекен", () => navigate("practice")],
    ["додзё", () => navigate("practice")],
    ["кодекс", () => navigate("codex")],
    ["вход", () => navigate("login")],
    ["войти", () => { stubLogin({ login: "soft_nav", password: "" }); }],
    ["регистрац", () => { stubLogin({ login: "soft_reg", password: "" }); }],
    ["начать тренир", () => startPractice(false)],
    ["тренировка (манекен)", () => startPractice(false)],
    ["карта", () => navigate("yard")],
    ["мифмир", () => navigate("yard")],
    ["в поход", () => navigate("yard")],
    ["бой 3v3", () => navigate("pvp")],
    ["рейд на дога", () => navigate("boss_raid")],
    ["двор усадьб", () => navigate("farm", { soon: "farm" })],
    ["коллекция котик", () => navigate("collection")],
    ["лавка и маркет", () => navigate("shop")],
    ["тренировочн", () => navigate("practice")],
    ["гильдия когтя", () => navigate("guild")],
    ["открыть боевой пасс", () => navigate("pass")],
    ["боевой пасс", () => navigate("pass")],
    ["повтор", () => navigate("formation")],
];
void SOFT_NAV_LEGACY;

function bindStitchNav(root) {
  if (!root || root.dataset.navBound === "1") return;
  root.dataset.navBound = "1";
  root.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-path], a[href='#'], button[data-path], [data-path].front-pin");
    if (!a || !root.contains(a)) return;
    e.preventDefault();
    // D-029: Stitch header chrome never navigates — only #appNav / #appSubTabs.
    // In-content CTAs live under <main> (trade hub cards, guild subnav, etc.).
    if (a.closest("header") && !a.closest("main")) return;
    const raw = (a.getAttribute("data-path") || "").trim();
    if (!raw) return;
    const tab = PATH_TO_TAB[raw] || PATH_TO_TAB[raw.toLowerCase()];
    if (tab) navigate(tab);
  });
}

function bindHubPortals() {
  const root = $("viewHub");
  if (!root || root.dataset.hubPortalsBound === "1") return;
  root.dataset.hubPortalsBound = "1";
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-hub-go]");
    if (!btn) return;
    e.preventDefault();
    const tab = btn.getAttribute("data-hub-go");
    if (!tab || tab === "hub") {
      navigate("hub");
      return;
    }
    navigate(tab);
  });
}

function renderHub() {
  $("hubEyebrow").textContent = t("hub.tab.hub", "Главный Хаб");
  $("hubTitle").textContent = t("hub.home.title", "Мифиус");
  $("hubLead").textContent = t("hub.home.lead", "Stitch hub screen");
  const box = $("hubPortals");
  if (box) box.innerHTML = "";
  renderUnlockProgress();
}

function campaignNode(chapter) {
  const ch = Math.max(1, Math.min(5, Number(chapter) || 1));
  const nodes = state.campaign?.nodes || [];
  return nodes.find((n) => Number(n.stageIndex) === ch) || nodes[ch - 1] || null;
}

function isChapterUnlocked(chapter) {
  const ch = Math.max(1, Math.min(5, Number(chapter) || 1));
  if (ch <= 1) return true;
  return isChapterCleared(ch - 1);
}

function isChapterCleared(chapter) {
  const node = campaignNode(chapter);
  const last = node?.fights?.[node.fights.length - 1]?.stageId;
  return !!(last && state.progress.clearedFights[last]);
}

/** Next uncleared fight in chapter, else f1. Sets pveStage entrance|tunnel|boss. */
function pickChapterFight(chapter) {
  const node = campaignNode(chapter);
  const fights = node?.fights || [];
  let fight = fights[0] || null;
  let stage = "entrance";
  for (let i = 0; i < fights.length; i++) {
    const f = fights[i];
    if (!state.progress.clearedFights[f.stageId]) {
      fight = f;
      stage = i === 0 ? "entrance" : i === 1 ? "tunnel" : "boss";
      break;
    }
    if (i === fights.length - 1) {
      fight = f;
      stage = "boss";
    }
  }
  return { fight, stage };
}

function selectPveChapter(chapter, { toastPick = true, requireUnlock = false } = {}) {
  const ch = Math.max(1, Math.min(5, Number(chapter) || 1));
  const unlocked = isChapterUnlocked(ch);
  // Map/chips: always allow switching the selected chapter (preview). Fight start can require unlock.
  if (requireUnlock && !unlocked) {
    showGateTip(t("yard.chapter.locked", "Глава ещё закрыта · зачисти предыдущую"));
    return false;
  }
  state.battleMode = "pve";
  state.pveChapter = ch;
  // D-039 · every map launch is a full 3-wave run (soldiers → soldiers → pitboss).
  // Do not resume mid-chapter via clearedFights — that skipped wave 2 and put the boss on "wave 2".
  state.pveStage = "entrance";
  state.selectedStageId = pveStageId(ch, "entrance");
  resetPveCarryAlive();
  if (toastPick) {
    const node = campaignNode(ch);
    const title = node?.title_ru || pveChapterData(ch).title || `Глава ${ch}`;
    toast(
      unlocked
        ? t("yard.chapter.pick", `Глава ${ch}: ${title}`)
        : t("yard.chapter.preview", `Глава ${ch}: ${title} · пока закрыта`),
    );
  }
  renderPveYardChapter();
  return true;
}

function renderPveYardChapter() {
  const ch = Math.max(1, Math.min(5, Number(state.pveChapter) || 1));
  const node = campaignNode(ch);
  const data = pveChapterData(ch);
  const title = node?.title_ru || data.title || `Глава ${ch}`;
  const faction = node?.faction_ru || data.faction || "";
  const boss = node?.boss_ru || data.bossName || "";
  const setText = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  setText("pveYardChapterEyebrow", `Глава ${ch}${faction ? ` · ${faction}` : ""}`);
  setText("pveYardThreatPill", data.threatStars || `Ур. ${ch}`);
  setText("pveYardChapterTitle", title);
  setText(
    "pveYardChapterLore",
    data.description ||
      `Три уровня: солдаты → солдаты → питбосс «${boss}». Строй танк · DPS · саппорт.`,
  );
  setText("pveYardTip", `Совет Сэнсэя: ${data.tip || "Держите танка в авангарде."}`);
  setText("pveYardZoneStatus", `Глава ${ch} / 5 · ${state.selectedStageId || ""}`);

  // Wave cards: soldiers / soldiers / pitboss — art = this chapter's fight BGs (not fixed portraits).
  const grid = $("pveYardWaveGrid");
  if (grid) {
    const cards = grid.querySelectorAll(":scope > div");
    const waves = [
      { label: "Волна 1", stage: "entrance", name: "Волна 1", sub: `${faction || "Враги"} · солдаты` },
      { label: "Волна 2", stage: "tunnel", name: "Волна 2", sub: `${faction || "Враги"} · солдаты` },      { label: "Босс", stage: "boss", name: boss || "Питбосс", sub: "Питбосс-волна" },
    ];
    waves.forEach((w, i) => {
      const card = cards[i];
      if (!card) return;
      const nameEl = card.querySelector(".font-label-md");
      const subEl = card.querySelector(".font-body-sm");
      if (nameEl) nameEl.textContent = w.name;
      if (subEl) subEl.textContent = w.sub;
      const badge =
        card.querySelector(".font-label-sm") ||
        card.querySelector("[class*='error-container']");
      if (badge) {
        // Keep skull icon on boss pill if present.
        const icon = badge.querySelector(".material-symbols-outlined");
        badge.textContent = "";
        if (icon) badge.appendChild(icon);
        badge.append(document.createTextNode(icon ? ` ${w.label}` : w.label));
      }
      const img = card.querySelector("img");
      if (img) {
        const art = pveStageArt(ch, w.stage);
        if (img.getAttribute("src") !== art) img.src = art;
        img.alt = `${title} · ${w.label}`;
        img.classList.add("object-cover", "object-center");
        img.classList.remove("object-top");
      }
    });
  }

  // Map nodes + chips
  document.querySelectorAll("#viewYard .pve-yard-node[data-pve-chapter]").forEach((pin) => {
    const n = Number(pin.getAttribute("data-pve-chapter") || 0);
    const unlocked = isChapterUnlocked(n);
    const cleared = isChapterCleared(n);
    const active = n === ch;
    pin.classList.toggle("is-active", active);
    pin.classList.toggle("is-cleared", cleared && !active);
    pin.classList.toggle("is-locked", !unlocked);
    pin.classList.toggle("cursor-pointer", unlocked);
    pin.classList.toggle("cursor-not-allowed", !unlocked);
    pin.setAttribute("aria-pressed", active ? "true" : "false");
    const short = (campaignNode(n)?.title_ru || pveChapterData(n).title || `Глава ${n}`).split(" ")[0];
    const label = pin.querySelector(":scope > span.font-label-sm, :scope > span.font-label-md, :scope > span.mt-1\\.5, :scope > span.mt-2");
    // Prefer direct child label span (map pin caption)
    const caps = [...pin.children].filter((el) => el.tagName === "SPAN");
    if (caps[0]) {
      const full = campaignNode(n)?.title_ru || pveChapterData(n).title || `Глава ${n}`;
      // Short map label: last meaningful word or full if short
      const parts = full.split(/\s+/);
      caps[0].textContent = parts.length <= 2 ? full : parts[parts.length - 1];
      if (active) {
        caps[0].classList.add("text-primary");
        caps[0].classList.remove("text-on-surface", "text-on-surface-variant");
      }
    }
    // Active badge (one per selected chapter)
    let badge = pin.querySelector(":scope > .pve-yard-active-badge");
    if (active) {
      if (!badge) {
        badge = document.createElement("div");
        badge.className =
          "pve-yard-active-badge absolute -top-6 bg-primary text-on-primary font-label-sm text-[9px] uppercase font-bold px-2 py-0.5 rounded-full shadow-md whitespace-nowrap border border-primary/40 z-20";
        badge.textContent = "АКТИВНЫЙ УЗЕЛ";
        pin.prepend(badge);
      }
      badge.hidden = false;
      badge.style.display = "";
    } else if (badge) {
      badge.hidden = true;
      badge.style.display = "none";
    }
    // Icon state
    const icon = pin.querySelector(".material-symbols-outlined");
    if (icon && !icon.closest(".pve-yard-active-badge")) {
      if (!unlocked) icon.textContent = "lock";
      else if (cleared && !active) icon.textContent = "check_circle";
      else if (active) icon.textContent = "swords";
      else icon.textContent = "radio_button_unchecked";
    }
  });

  document.querySelectorAll("#pveYardChapterChips [data-pve-chapter], #viewYard #pveYardChapterChips button[data-pve-chapter]").forEach((btn) => {
    const n = Number(btn.getAttribute("data-pve-chapter") || 0);
    const unlocked = isChapterUnlocked(n);
    const cleared = isChapterCleared(n);
    const active = n === ch;
    const nodeTitle = campaignNode(n)?.title_ru || pveChapterData(n).title || "";
    const short = nodeTitle ? nodeTitle.split(/\s+/).slice(-1)[0] : String(n);
    btn.disabled = false;
    btn.classList.toggle("opacity-70", !unlocked && !active);
    if (active) {
      btn.innerHTML = `<span class="material-symbols-outlined text-[15px]">swords</span> ${n}. ${short}`;
      btn.className =
        "px-3.5 py-1.5 rounded-lg text-body-sm font-label-md bg-primary-container text-on-primary font-bold shadow-md flex items-center gap-1.5 border border-primary/40";
    } else if (!unlocked) {
      btn.innerHTML = `<span class="material-symbols-outlined text-[15px]">lock</span> ${n}`;
      btn.className =
        "px-3.5 py-1.5 rounded-lg text-body-sm font-label-md font-bold bg-surface-container/60 text-outline flex items-center gap-1.5 opacity-70 border border-outline-variant/30 shadow-sm";
    } else if (cleared) {
      btn.innerHTML = `<span class="material-symbols-outlined text-[15px]">check_circle</span> ${n}`;
      btn.className =
        "px-3.5 py-1.5 rounded-lg text-body-sm font-label-md font-bold bg-surface-container text-secondary flex items-center gap-1.5 hover:bg-surface-container-high transition-all border border-secondary/30 shadow-sm";
    } else {
      btn.innerHTML = `<span class="material-symbols-outlined text-[15px]">radio_button_unchecked</span> ${n}`;
      btn.className =
        "px-3.5 py-1.5 rounded-lg text-body-sm font-label-md font-bold bg-surface-container text-on-surface flex items-center gap-1.5 hover:bg-surface-container-high transition-all border border-outline-variant/40 shadow-sm";
    }
  });
}

function renderYard() {
  ensureOriginMobileChrome();
  if (originShellReady()) {
    syncOriginPveShell();
    return;
  }
  const eyebrow = $("yardEyebrow");
  const title = $("yardTitle");
  const lead = $("yardLead");
  if (eyebrow) eyebrow.textContent = t("hub.tab.yard");
  if (title) title.textContent = t("hub.tab.yard");
  if (lead) lead.textContent = `${t("mythmir.mission_list", "Список миссий")} · ${state.selectedStageId}`;
  renderStarters("starterCards");
  renderMythmirMissions();
  renderUnlockProgress();
  renderPveYardChapter();
  renderPveYardSquad();
  syncOriginDockActive();
  const banner = $("tutorialBanner");
  if (!banner) return;
  if (state.tutorial) {
    banner.classList.remove("hidden");
    const stepKey =
      state.tutorial.step === "starters"
        ? "tutorial.step.starters"
        : state.tutorial.step === "yard_battle"
          ? "tutorial.step.yard_battle"
          : state.tutorial.step === "victory"
            ? "tutorial.step.victory"
            : "tutorial.step.overtime";
    const elapsed = Math.round((Date.now() - state.tutorial.startedAt) / 1000);
    banner.textContent = `${t(stepKey)} · ${elapsed}s / 600s · ${state.tutorial.complete ? "OK" : ""}`;
    banner.className = `banner ${state.tutorial.complete ? "win" : state.tutorial.failed ? "lose" : "warn"}`;
  } else {
    banner.classList.add("hidden");
  }
}

/** Visual L→R lanes on PvE yard: тыл · центр · авангард (collection slot order). */
const PVE_YARD_LANES = [
  { key: "rear", label: "Тыл", badge: "ХИЛ", tone: "secondary" },
  { key: "center", label: "Центр", badge: "ДПС", tone: "tertiary" },
  { key: "vanguard", label: "Авангард", badge: "ТАНК", tone: "primary" },
];

function pveYardActiveCats() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = state.colPresetIndex || 0;
  const preset = state.profile?.presets?.[pi];
  const ids = Array.isArray(preset?.catIds) ? preset.catIds : [];
  const cats = [0, 1, 2].map((i) => collectionCatById(ids[i]) || null);
  if (cats.filter(Boolean).length === 3) return cats;
  // Fallback display: starters in visual order тыл · центр · авангард
  const starters = combatStarterIds();
  const visualTids = [starters[2] || starters[0], starters[1] || starters[0], starters[0]].filter(Boolean);
  return [0, 1, 2].map((i) => {
    if (cats[i]) return cats[i];
    const tid = visualTids[i] || STARTERS[Math.min(i, STARTERS.length - 1)];
    const fromProfile = (state.profile?.cats || []).find((c) => c.templateId === tid);
    return fromProfile || { templateId: tid, level: 1 };
  });
}

function renderPveYardSquad() {
  const host = $("pveYardSquadSlots");
  if (!host) return;
  const cats = pveYardActiveCats();
  const roleBadge = (role) => {
    if (role === "tank") return "ТАНК";
    if (role === "support") return "ХИЛ";
    return "ДПС";
  };
  const toneCls = {
    secondary: {
      card: "border-secondary/40 hover:border-secondary/60",
      label: "text-secondary",
      art: "border-secondary/40",
      badge: "bg-secondary text-on-secondary",
    },
    tertiary: {
      card: "border-tertiary/40 hover:border-tertiary/60",
      label: "text-tertiary",
      art: "border-tertiary/40",
      badge: "bg-tertiary text-on-tertiary",
    },
    primary: {
      card: "border-primary/40 hover:border-primary/60",
      label: "text-primary",
      art: "border-primary/40",
      badge: "bg-primary text-on-primary",
    },
  };
  host.innerHTML = PVE_YARD_LANES.map((lane, i) => {
    const c = cats[i];
    const role = c ? homeCatRole(c) : "";
    const art = c ? catHeroArt(c.templateId) || "/stitch-assets/cat-heroes/fighter-fire.webp?v=cel14" : "";
    const name = c ? catSheetName(c) : "Пусто";
    const lvl = c?.level != null ? c.level : "—";
    const stats = c ? statsForCat(c) : null;
    const hp = stats ? formatSheetNum(stats.hp) : "—";
    const atk = stats ? formatSheetNum(stats.atk) : "—";
    const tc = toneCls[lane.tone] || toneCls.primary;
    const badge = role ? roleBadge(role) : lane.badge;
    if (!c) {
      return `<div class="bg-surface-container rounded-xl p-2.5 border border-dashed border-outline-variant/50 flex flex-col justify-center items-center min-h-[12rem] text-on-surface-variant">
        <span class="text-[11px] font-label-sm font-bold uppercase tracking-wider">${lane.label}</span>
        <span class="material-symbols-outlined text-3xl mt-2">add</span>
        <span class="text-[11px] mt-1">Выберите команду</span>
      </div>`;
    }
    return `<div class="bg-surface-container rounded-xl p-2.5 border ${tc.card} flex flex-col justify-between transition-all shadow-md group relative overflow-hidden">
      <div class="flex items-center justify-between mb-1.5 z-10 relative">
        <span class="text-[11px] font-label-sm ${tc.label} font-bold uppercase tracking-wider">${lane.label}</span>
        <span class="text-[11px] font-stat-numeral text-primary font-bold bg-primary/10 px-1.5 py-0.5 rounded">Ур. ${lvl}</span>
      </div>
      <div class="pve-yard-hero-art w-full h-44 rounded-lg overflow-hidden relative bg-surface-container-highest border ${tc.art} shadow-inner flex items-center justify-center">
        <img class="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300" alt="${name.replace(/"/g, "&quot;")}" src="${art}"/>
        <div class="absolute inset-0 bg-gradient-to-t from-surface-container via-transparent to-transparent opacity-80 pointer-events-none"></div>
        <span class="absolute bottom-1.5 left-1.5 ${tc.badge} text-[10px] font-bold px-1.5 py-0.5 rounded leading-tight shadow-sm">${badge}</span>
      </div>
      <div class="flex flex-col min-w-0 mt-2 z-10 relative">
        <span class="font-label-md text-[13px] text-on-surface font-bold truncate leading-tight">${name}</span>
        <div class="flex items-center justify-between gap-1 mt-1.5">
          <span class="text-secondary text-[11px] font-stat-numeral flex items-center gap-0.5 font-bold leading-none"><span class="material-symbols-outlined text-[13px]">favorite</span>${hp}</span>
          <span class="text-primary text-[11px] font-stat-numeral flex items-center gap-0.5 font-bold leading-none"><span class="material-symbols-outlined text-[13px]">swords</span>${atk}</span>
        </div>
      </div>
    </div>`;
  }).join("");
}

function closePveYardTeamPicker() {
  const picker = $("pveYardTeamPicker");
  if (!picker) return;
  picker.classList.add("hidden");
  picker.setAttribute("aria-hidden", "true");
  const btn = $("btnYardTeamPreset");
  if (btn) btn.setAttribute("aria-expanded", "false");
}

function openPveYardTeamPicker() {
  const picker = $("pveYardTeamPicker");
  if (!picker) return;
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  renderPveYardTeamPicker();
  picker.classList.remove("hidden");
  picker.setAttribute("aria-hidden", "false");
  const btn = $("btnYardTeamPreset");
  if (btn) btn.setAttribute("aria-expanded", "true");
}

function togglePveYardTeamPicker() {
  const picker = $("pveYardTeamPicker");
  if (!picker || picker.classList.contains("hidden")) openPveYardTeamPicker();
  else closePveYardTeamPicker();
}

function renderPveYardTeamPicker() {
  const list = $("pveYardTeamPickerList");
  if (!list) return;
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const active = state.colPresetIndex || 0;
  list.innerHTML = Array.from({ length: COL_SQUADS }, (_, pi) => {
    const preset = state.profile?.presets?.[pi] || { name: COL_SQUAD_NAMES[pi], catIds: [] };
    const slotCats = [0, 1, 2].map((i) => collectionCatById(preset.catIds?.[i]) || null);
    const filled = slotCats.filter(Boolean).length;
    const on = pi === active;
    const title = preset.name || COL_SQUAD_NAMES[pi];
    const thumbs = slotCats
      .map((c) => {
        if (!c) {
          return `<span class="w-[1.55rem] h-[1.55rem] rounded bg-[#120f0d] border border-outline-variant/40 flex-shrink-0"></span>`;
        }
        const art =
          (typeof catHeroArt === "function" && catHeroArt(c.templateId)) ||
          `/stitch-assets/cat-heroes/fighter-fire.webp?v=cel14`;
        return `<img alt="" src="${art}"/>`;
      })
      .join("");
    return `<button type="button" class="dungeon-team-picker__row${on ? " is-on" : ""}" data-yard-team-pick="${pi}" role="option" aria-selected="${on ? "true" : "false"}">
      ${thumbs}
      <b>${title}</b>
      <span>${on ? "активна" : `${filled}/3`}</span>
    </button>`;
  }).join("");
}

function applyPveYardTeamPreset(pi) {
  const idx = Math.max(0, Math.min(COL_SQUADS - 1, Number(pi) || 0));
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const preset = state.profile?.presets?.[idx];
  const filled = (preset?.catIds || []).filter(Boolean).length;
  if (filled < 3) {
    toast("В этом отряде меньше 3 котиков — доберите в Коллекции");
    return false;
  }
  state.colPresetIndex = idx;
  if (typeof persistCollectionStub === "function") persistCollectionStub();
  renderPveYardSquad();
  renderPveYardTeamPicker();
  closePveYardTeamPicker();
  const name = preset?.name || `Команда ${idx + 1}`;
  toast(`Отряд «${name}» выбран для ПВЕ`);
  return true;
}

/**
 * Swap visual тыл ↔ авангард (catIds[0] ↔ [2]) on a collection preset.
 * Stays on the current screen — does not open the broken formation form.
 */
function swapCollectionPresetFrontRear(pi) {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const idx = Math.max(0, Math.min(COL_SQUADS - 1, Number(pi) || 0));
  const preset = state.profile?.presets?.[idx];
  if (!preset) {
    toast("Сначала выберите команду");
    return null;
  }
  if (!Array.isArray(preset.catIds)) preset.catIds = [];
  while (preset.catIds.length < 3) preset.catIds.push(null);
  const a = preset.catIds[0];
  const b = preset.catIds[2];
  if (!a && !b) {
    toast("Пустые слоты тыл/авангард — соберите отряд в Коллекции");
    return null;
  }
  preset.catIds[0] = b;
  preset.catIds[2] = a;
  if (typeof persistCollectionStub === "function") persistCollectionStub();
  return true;
}

/** PvE yard «Поменять порядок». CreatePvE still reads sim order via collectionPresetTemplateIds. */
function swapPveYardFrontRear() {
  if (!swapCollectionPresetFrontRear(state.colPresetIndex || 0)) return false;
  renderPveYardSquad();
  renderPveYardTeamPicker();
  const names = pveYardActiveCats().map((c) => (c ? catSheetName(c) : "—"));
  toast(`Порядок: ${names[0]} · ${names[1]} · ${names[2]}`);
  return true;
}

/** PvP arena «Поменять порядок» on the active arena preset. */
function swapPvpArenaFrontRear() {
  if (!swapCollectionPresetFrontRear(pvpArenaPresetIndex())) return false;
  ensurePvpSquad();
  renderPvpArena();
  const names = pvpVisualRoster(state.pvpSquad).map((c) => c.name || "—");
  toast(`Порядок: ${names[0]} · ${names[1]} · ${names[2]}`);
  return true;
}

/** Painted PvE campaign hub (viewYard) — D-025: no menu chrome; CTAs only. */
function bindYardForm() {
  const start = $("btnYardStartBattle");
  if (start && !start.dataset.bound) {
    start.dataset.bound = "1";
    start.addEventListener("click", () => {
      state.battleMode = "pve";
      // Fight requires unlock; map selection itself does not.
      if (!selectPveChapter(state.pveChapter || 1, { toastPick: false, requireUnlock: false })) return;
      openPveLoad();
    });
  }
  // Chapter chips + map nodes → select Mythmir chapter (D-039)
  document.querySelectorAll("#viewYard [data-pve-chapter]").forEach((el) => {
    if (el.dataset.boundChapter) return;
    el.dataset.boundChapter = "1";
    const activate = () => selectPveChapter(el.getAttribute("data-pve-chapter"));
    el.addEventListener("click", activate);
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        activate();
      }
    });
  });
  const toForm = $("btnYardToFormationPainted");
  if (toForm && !toForm.dataset.bound) {
    toForm.dataset.bound = "1";
    toForm.addEventListener("click", (ev) => {
      ev.preventDefault();
      swapPveYardFrontRear();
    });
  }
  const team = $("btnYardTeamPreset");
  if (team && !team.dataset.bound) {
    team.dataset.bound = "1";
    team.addEventListener("click", (ev) => {
      ev.preventDefault();
      togglePveYardTeamPicker();
    });
  }
  const picker = $("pveYardTeamPicker");
  if (picker && !picker.dataset.bound) {
    picker.dataset.bound = "1";
    picker.addEventListener("click", (ev) => {
      const goCol = ev.target.closest('[data-hud-action="yard-open-collection"]');
      if (goCol && picker.contains(goCol)) {
        ev.preventDefault();
        closePveYardTeamPicker();
        navigate("collection", { primary: "character" });
        return;
      }
      const pick = ev.target.closest("[data-yard-team-pick]");
      if (pick && picker.contains(pick)) {
        ev.preventDefault();
        applyPveYardTeamPreset(pick.getAttribute("data-yard-team-pick"));
      }
    });
    document.addEventListener("click", (ev) => {
      if (picker.classList.contains("hidden")) return;
      if (ev.target.closest("#pveYardTeamPicker") || ev.target.closest("#btnYardTeamPreset")) return;
      closePveYardTeamPicker();
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (!picker.classList.contains("hidden")) closePveYardTeamPicker();
    });
  }
  const diffN = $("btnYardDiffNormal");
  const diffH = $("btnYardDiffHeroic");
  if (diffN && diffH && !diffN.dataset.bound) {
    diffN.dataset.bound = "1";
    diffH.dataset.bound = "1";
    const paint = (heroic) => {
      diffN.className = heroic
        ? "px-space-md py-1 rounded font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all flex items-center gap-1"
        : "px-space-md py-1 rounded font-label-md text-label-md bg-primary-container text-on-primary font-bold shadow-sm flex items-center gap-1";
      diffH.className = heroic
        ? "px-space-md py-1 rounded font-label-md text-label-md bg-tertiary-container text-on-tertiary shadow-sm font-bold flex items-center gap-1 transition-all"
        : "px-space-md py-1 rounded font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all flex items-center gap-1";
    };
    diffN.addEventListener("click", () => {
      paint(false);
      toast(t("yard.diff.normal", "Обычный режим"));
    });
    diffH.addEventListener("click", () => {
      paint(true);
      toast(t("yard.diff.heroic", "Героический · Soon (stub)"));
    });
  }
}

function renderUnlockProgress() {
  const el = $("unlockProgress");
  if (!el) return;
  const n = unlockN();
  const wins = totalUnlockWins();
  el.textContent = state.locale === "ru"
    ? `К PvP: ${wins}/${n} побед (Мифмир ${state.progress.pveWins} + тренировка ${state.progress.practiceWins})`
    : `PvP unlock: ${wins}/${n} wins (Mythmir ${state.progress.pveWins} + practice ${state.progress.practiceWins})`;
}

function isFightUnlocked(stageIndex, fightIndex) {
  if (stageIndex === 1 && fightIndex === 1) return true;
  const nodes = state.campaign?.nodes || [];
  // sequential: previous fight in same stage, or last fight of previous stage
  if (fightIndex > 1) {
    const prevId = nodes[stageIndex - 1]?.fights?.[fightIndex - 2]?.stageId;
    return !!(prevId && state.progress.clearedFights[prevId]);
  }
  if (stageIndex > 1) {
    const prevStage = nodes[stageIndex - 2];
    const last = prevStage?.fights?.[prevStage.fights.length - 1]?.stageId;
    return !!(last && state.progress.clearedFights[last]);
  }
  return true;
}

function renderMythmirMissions() {
  const box = $("mythmirMissionList");
  if (!box) return;
  box.innerHTML = "";
  const nodes = state.campaign?.nodes || [];
  for (const node of nodes) {
    const head = document.createElement("div");
    head.className = "mission-stage";
    head.innerHTML = `<strong>${node.stageIndex}. ${t(node.title_key, node.title_ru)}</strong>`;
    box.appendChild(head);
    for (const fight of node.fights) {
      const unlocked = isFightUnlocked(node.stageIndex, fight.fightIndex);
      const cleared = !!state.progress.clearedFights[fight.stageId];
      const row = document.createElement("button");
      row.type = "button";
      row.className = "mission-fight" + (fight.stageId === state.selectedStageId ? " active" : "") + (unlocked ? "" : " locked");
      row.textContent = `${node.stageIndex}-${fight.fightIndex} ${fight.label_ru}${cleared ? " ✓" : ""}${unlocked ? "" : " 🔒"}`;
      row.addEventListener("click", () => {
        if (!unlocked) {
          showGateTip();
          return;
        }
        state.pveChapter = Number(node.stageIndex) || 1;
        state.pveStage =
          fight.fightIndex === 2 ? "tunnel" : fight.fightIndex === 3 ? "boss" : "entrance";
        state.selectedStageId = fight.stageId;
        state.battleMode = "pve";
        toast(`${t(fight.label_key, fight.label_ru)}`);
        renderYard();
      });
      box.appendChild(row);
    }
  }
}

function raidDef(raidId = state.raidId) {
  const list = state.raidsCatalog?.raids || [];
  return list.find((r) => r.raidId === raidId) || list[0] || null;
}

function raidPathDef(raidId = state.raidId, pathKey = state.raidPath) {
  const raid = raidDef(raidId);
  return raid?.paths?.[pathKey] || raid?.paths?.short || null;
}

/** Shared first node of short/long (vote happens after this squad). */
function raidEntryStageId(raidId = state.raidId) {
  const raid = raidDef(raidId);
  const short0 = raid?.paths?.short?.nodes?.[0];
  const long0 = raid?.paths?.long?.nodes?.[0];
  return short0 || long0 || raid?.bossStageId || "raid_myaurra_a";
}

function raidCurrentStageId() {
  if (!state.raidPathLocked && (state.raidPathNodeIndex | 0) === 0) {
    return raidEntryStageId();
  }
  const path = raidPathDef();
  const nodes = path?.nodes || [];
  const i = Math.max(0, Math.min(nodes.length - 1, state.raidPathNodeIndex | 0));
  return nodes[i] || raidDef()?.bossStageId || "raid_myaurra_boss";
}

function resetRaidPathVote() {
  state.raidPathLocked = false;
  state.raidPathVoteOpen = false;
  state.raidPathVotes = { short: 0, long: 0, myVote: null, botsDone: false };
  state.raidPath = "short";
  state.raidPathNodeIndex = 0;
}

function raidPathVoteLabels() {
  const raid = raidDef();
  return {
    short: raid?.paths?.short?.label_ru || "Короткий путь",
    long: raid?.paths?.long?.label_ru || "Длинный путь",
    shortEta: raid?.paths?.short?.etaMin
      ? `${raid.paths.short.etaMin[0]}–${raid.paths.short.etaMin[1]} мин`
      : "",
    longEta: raid?.paths?.long?.etaMin
      ? `${raid.paths.long.etaMin[0]}–${raid.paths.long.etaMin[1]} мин`
      : "",
  };
}

function recountRaidPathVotes() {
  const my = state.raidPathVotes.myVote;
  let shortN = my === "short" ? 1 : 0;
  let longN = my === "long" ? 1 : 0;
  if (state.raidPathVotes.botsDone) {
    // 3 bots: 2 follow leader (or short), 1 opposite
    const lean = my || "short";
    if (lean === "long") {
      longN += 2;
      shortN += 1;
    } else {
      shortN += 2;
      longN += 1;
    }
  }
  state.raidPathVotes.short = shortN;
  state.raidPathVotes.long = longN;
}

function castRaidPathVote(choice) {
  state.raidPathVotes.myVote = choice === "long" ? "long" : "short";
  recountRaidPathVotes();
  renderRaidPathVotePanel();
}

function fillRaidPathBotVotes() {
  state.raidPathVotes.botsDone = true;
  recountRaidPathVotes();
  renderRaidPathVotePanel();
  toast(`Голоса пати: короткий ${state.raidPathVotes.short} · длинный ${state.raidPathVotes.long}`);
}

function resolveRaidPathVote() {
  const v = state.raidPathVotes;
  if (!v.myVote) {
    toast("Сначала отдайте свой голос");
    return false;
  }
  if (!v.botsDone) fillRaidPathBotVotes();
  const win =
    v.long > v.short ? "long" : v.short > v.long ? "short" : v.myVote; // tie → leader
  state.raidPath = win;
  state.raidPathLocked = true;
  state.raidPathVoteOpen = false;
  // After entry squad: continue at node 1 of chosen path
  state.raidPathNodeIndex = 1;
  const nodes = raidPathDef()?.nodes || [];
  state.selectedStageId = nodes[1] || nodes[0] || raidEntryStageId();
  toast(`Путь выбран голосованием: ${win === "long" ? "длинный" : "короткий"} · ${v.short}:${v.long}`);
  renderRaidBattleStub();
  return true;
}

function openRaidPathVote() {
  state.raidPathVoteOpen = true;
  state.raidBattlePreview = true;
  state.battle = null;
  state.lastResult = null;
  state.raidPathVotes = { short: 0, long: 0, myVote: null, botsDone: false };
  navigate("raid_battle", { primary: "combat" });
  renderRaidBattleStub();
  toast("Отряд сражён · голосуйте за короткий или длинный путь");
}

function renderRaidPathVotePanel() {
  const root = $("viewRaidBattle");
  if (!root) return;
  const host =
    root.querySelector("[data-raid-battle-root]") ||
    root.querySelector("main.raid-battle-12-stage") ||
    root.querySelector("main") ||
    root;
  let panel = root.querySelector("[data-raid-path-vote]");
  if (!state.raidPathVoteOpen) {
    if (panel) panel.classList.add("hidden");
    return;
  }
  if (!panel) {
    panel = document.createElement("div");
    panel.setAttribute("data-raid-path-vote", "1");
    panel.className = "raid-path-vote";
    host.appendChild(panel);
  } else if (panel.parentElement !== host) {
    host.appendChild(panel);
  }
  panel.classList.remove("hidden");
  const labels = raidPathVoteLabels();
  const v = state.raidPathVotes;
  const total = Math.max(1, (v.short | 0) + (v.long | 0));
  panel.innerHTML = `
    <div class="raid-path-vote-card" role="dialog" aria-label="Голосование пути рейда">
      <header>
        <span class="material-symbols-outlined text-primary">fork_right</span>
        <div>
          <strong>Выбор пути</strong>
          <p>Отряд сражён · голосует пати · большинство фиксирует короткий или длинный путь</p>
        </div>
      </header>
      <div class="raid-path-vote-opts">
        <button type="button" class="raid-path-vote-opt${v.myVote === "short" ? " is-on" : ""}" data-raid-vote="short">
          <b>Короткий</b>
          <span>${labels.short}</span>
          <em>${labels.shortEta || "быстрее · сложнее босс"}</em>
          <strong class="raid-path-vote-tally">${v.short | 0} голос.</strong>
        </button>
        <button type="button" class="raid-path-vote-opt${v.myVote === "long" ? " is-on" : ""}" data-raid-vote="long">
          <b>Длинный</b>
          <span>${labels.long}</span>
          <em>${labels.longEta || "дольше · path-only лут"}</em>
          <strong class="raid-path-vote-tally">${v.long | 0} голос.</strong>
        </button>
      </div>
      <div class="raid-path-vote-bar" aria-hidden="true">
        <i style="width:${Math.round((100 * (v.short | 0)) / total)}%"></i>
      </div>
      <footer>
        <button type="button" class="wire-btn" data-hud-action="raid-path-bots">Добор голосов ботов</button>
        <button type="button" class="mode-cta" data-hud-action="raid-path-lock"${v.myVote ? "" : " disabled"}>Зафиксировать путь</button>
      </footer>
    </div>
  `;
}

function syncRaidLimitsFromLiveOps() {
  const lim = state.liveOps?.limits || state.liveops?.limits || {};
  if (Number.isFinite(Number(lim.raid_attempts_weekly))) {
    state.raidAttemptsLeft = Number(lim.raid_attempts_weekly);
  }
  if (typeof lim.raid_weekly_lock === "boolean") {
    state.raidWeeklyLocked = !!lim.raid_weekly_lock && !!state.progress?.raidLootClaimed;
  }
}

/** Canonical 12-cat fill: 2 aggro tanks + 1 pierce; 2 heal + 1 buffer; 3 ranged + 3 melee DPS. */
function buildRaidLegionRoster() {
  const plan = [
    // row 3 rear — supports (L→R)
    { row: 3, col: 0, role: "support", sub: "heal", templateId: "shop_support_water", name_ru: "Хил A" },
    { row: 3, col: 1, role: "support", sub: "heal", templateId: "shop_support_water", name_ru: "Хил A′" },
    { row: 3, col: 2, role: "support", sub: "buffer", templateId: "shop_support_wind", name_ru: "Баффер B" },
    // row 2 ranged DPS
    { row: 2, col: 0, role: "mage", sub: "ranged", templateId: "shop_mage_fire", name_ru: "Маг A" },
    { row: 2, col: 1, role: "ranger", sub: "ranged", templateId: "shop_ranger_fire", name_ru: "Лучник A" },
    { row: 2, col: 2, role: "mage", sub: "ranged", templateId: "shop_mage_water", name_ru: "Маг B" },
    // row 1 melee DPS
    { row: 1, col: 0, role: "assassin", sub: "melee", templateId: "shop_assassin_fire", name_ru: "Убийца A" },
    { row: 1, col: 1, role: "fighter", sub: "melee", templateId: "shop_fighter_fire", name_ru: "Воин A" },
    { row: 1, col: 2, role: "assassin", sub: "melee", templateId: "shop_assassin_water", name_ru: "Убийца B" },
    // row 0 front — tanks
    { row: 0, col: 0, role: "tank", sub: "aggro", templateId: "shop_tank_fire", name_ru: "Танк-агр A" },
    { row: 0, col: 1, role: "tank", sub: "aggro", templateId: "shop_tank_fire", name_ru: "Танк-агр A′" },
    { row: 0, col: 2, role: "tank", sub: "armorBreak", templateId: "shop_tank_water", name_ru: "Танк-пробой B" },
  ];
  return plan.map((s, i) => ({ ...s, slot: i, filled: true }));
}

function raidCompCounts(roster = state.raidLegion) {
  const list = Array.isArray(roster) ? roster.filter((s) => s?.filled) : [];
  const roleOf = (s) => {
    if (s.role === "tank") return "tank";
    if (s.role === "support") return "support";
    return "dps";
  };
  const tanks = list.filter((s) => roleOf(s) === "tank");
  const supports = list.filter((s) => roleOf(s) === "support");
  const dps = list.filter((s) => roleOf(s) === "dps");
  return {
    tank: tanks.length,
    support: supports.length,
    dps: dps.length,
    aggro: tanks.filter((s) => s.sub === "aggro").length,
    armorBreak: tanks.filter((s) => s.sub === "armorBreak").length,
    heal: supports.filter((s) => s.sub === "heal").length,
    buffer: supports.filter((s) => s.sub === "buffer").length,
    ranged: dps.filter((s) => s.sub === "ranged").length,
    melee: dps.filter((s) => s.sub === "melee").length,
    total: list.length,
  };
}

function validateRaidComposition(roster = state.raidLegion) {
  const c = raidCompCounts(roster);
  const ok =
    c.total === RAID_PARTY_SIZE &&
    c.tank === RAID_COMP.tank &&
    c.support === RAID_COMP.support &&
    c.dps === RAID_COMP.dps &&
    c.aggro >= RAID_COMP.tankSubs.aggro &&
    c.armorBreak >= RAID_COMP.tankSubs.armorBreak &&
    c.heal >= RAID_COMP.supportSubs.heal &&
    c.buffer >= RAID_COMP.supportSubs.buffer &&
    c.ranged >= RAID_COMP.dpsSubs.ranged &&
    c.melee >= RAID_COMP.dpsSubs.melee;
  return { ok, counts: c };
}

/** Active 3v3 wing from legion until full-12 sim exists: player's right-team cats (D-064). */
function raidCombatWingIds(roster = state.raidLegion) {
  // Player controls their own 3 cats from the right-side team; bots play the rest of the legion.
  const mine = playerLobbySquadCats()
    .map((c) => c?.templateId)
    .filter(Boolean);
  if (mine.length === 3) return mine.slice(0, 3);
  const list = (Array.isArray(roster) ? roster : []).filter((s) => s?.filled && s.templateId);
  const yours = list.filter((s) => s.owner === "you");
  const pool = yours.length ? yours : list;
  const pick = (pred) => pool.find(pred)?.templateId || list.find(pred)?.templateId;
  const tank = pick((s) => s.role === "tank" && s.sub === "aggro") || pick((s) => s.role === "tank");
  const dps =
    pick((s) => s.sub === "melee") ||
    pick((s) => s.sub === "ranged") ||
    pick((s) => !["tank", "support"].includes(s.role));
  const support = pick((s) => s.role === "support" && s.sub === "heal") || pick((s) => s.role === "support");
  const wing = [tank, dps, support].filter(Boolean);
  return wing.length === 3 ? wing : combatSquadIds();
}

/** Snapshot for battle design handoff (rows · slots · timer · stage). */
function raidFormationSnapshot() {
  ensureRaidLegion();
  return {
    version: 1,
    partySize: RAID_PARTY_SIZE,
    turnSec: battleTurnTimerSec(),
    raidId: state.raidId,
    path: state.raidPath,
    stageId: raidCurrentStageId(),
    nodeIndex: state.raidPathNodeIndex | 0,
    rows: RAID_FORMATION_ROWS.map((r) => ({
      row: r.row,
      lane: r.lane,
      label_ru: r.label_ru,
      slots: [0, 1, 2].map((col) => {
        const s = state.raidLegion.find((x) => x.row === r.row && x.col === col);
        if (!s?.filled) return { col, empty: true };
        return {
          col,
          role: s.role,
          sub: s.sub,
          templateId: s.templateId,
          name_ru: s.name_ru,
          art: (typeof CAT_HERO_ART !== "undefined" && CAT_HERO_ART[s.templateId]) || "",
        };
      }),
    })),
    comp: raidCompCounts(),
    wing3v3: raidCombatWingIds(),
  };
}

function emptyRaidParty() {
  return Array.from({ length: RAID_PARTY_SIZE }, (_, i) => ({
    slot: i,
    name: i === 0 ? "Вы" : `Слот ${i + 1}`,
    ready: false,
    local: i === 0,
    empty: i !== 0,
  }));
}

function ensureRaidParty() {
  if (!Array.isArray(state.raidParty) || state.raidParty.length !== RAID_PARTY_SIZE) {
    state.raidParty = emptyRaidParty();
  }
}

function raidPartyReadyCount() {
  ensureRaidParty();
  return (state.raidParty || []).filter((p) => p.ready && !p.empty).length;
}

function raidPartyReadyForDeploy() {
  if (state.raidSoloStub) return true;
  ensureRaidParty();
  const readyN = raidPartyReadyCount();
  const filled = (state.raidParty || []).filter((p) => !p.empty).length;
  return filled >= RAID_PARTY_SIZE && readyN >= RAID_PARTY_SIZE;
}

function paintRaidLobbyBoss() {
  const root = $("viewBossRaid");
  if (!root) return;
  const raid = raidDef();
  const ui = RAID_BOSS_UI[raid?.raidId] || RAID_BOSS_UI.myaurra;
  const title = root.querySelector("[data-raid-boss-title]");
  if (title) title.textContent = raid?.title_ru || "Рейд";
  const place = root.querySelector("[data-raid-boss-place]");
  if (place) place.textContent = `${ui.place_ru} · легион ${RAID_PARTY_SIZE}`;
  const img = root.querySelector("[data-raid-boss-art]");
  if (img && ui.art) {
    img.src = ui.art;
    img.alt = raid?.title_ru || "Босс";
  }
  const mech = root.querySelector("[data-raid-boss-mech]");
  if (mech) mech.textContent = ui.mech_ru;
  const rageTip = root.querySelector("[data-raid-rage-tip]");
  if (rageTip) {
    rageTip.textContent = `Шкала ярости · фаза «${ui.phase_ru}»`;
  }
  const timeEl = root.querySelector("[data-raid-time]");
  if (timeEl) {
    const short = raid?.paths?.short?.etaMin;
    const long = raid?.paths?.long?.etaMin;
    const a = Array.isArray(short) ? short[0] : 18;
    const b = Array.isArray(long) ? long[1] : 30;
    timeEl.textContent = `≤${a}–${b} мин`;
  }
}

function ensureRaidLegion() {
  if (!Array.isArray(state.raidLegion) || state.raidLegion.length !== RAID_PARTY_SIZE) {
    state.raidLegion = buildRaidLegionRoster().map((s) => ({ ...s, filled: false }));
    state.raidLegionCount = 0;
  }
}

function fillRaidLegionSlots(n = RAID_PARTY_SIZE) {
  ensureRaidLegion();
  const full = buildRaidLegionRoster();
  const target = Math.max(0, Math.min(RAID_PARTY_SIZE, n | 0));
  // Fill in formation order: front tanks → melee → ranged → supports (or reverse from empty?)
  // Product: fill by rows front→rear so tanks arrive first visually when inviting.
  const order = [...full].sort((a, b) => a.row - b.row || a.col - b.col);
  state.raidLegion = full.map((slot) => {
    const idx = order.findIndex((o) => o.row === slot.row && o.col === slot.col);
    return {
      ...slot,
      filled: idx >= 0 && idx < target,
      owner: state.raidSoloStub ? "you" : slot.owner || "",
      solo: !!state.raidSoloStub,
    };
  });
  state.raidLegionCount = state.raidLegion.filter((s) => s.filled).length;
  return state.raidLegionCount;
}

/**
 * Solo QA stub for raid on the shared dungeon lobby (пати 4×3 → center deploy).
 */
function enableRaidSoloTestStub() {
  state.dungeonCatalogFilter = "raid";
  state.dungeonLobbyKind = "raid";
  state.raidSoloStub = true;
  resetRaidPathVote();
  syncRaidLimitsFromLiveOps();
  state.raidWeeklyLocked = false;
  state.raidAttemptsLeft = Math.max(state.raidAttemptsLeft | 0, 3);
  state.raidDeployConfirmed = false;
  fillRaidLegionSlots(0);
  enableDungeonSoloTestStub();
}

function createRaidParty() {
  ensureRaidParty();
  const code = `R${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  state.raidPartyCode = code;
  state.raidSoloStub = false;
  state.raidDeployConfirmed = false;
  state.raidParty = emptyRaidParty();
  state.raidParty[0] = { slot: 0, name: "Вы", ready: false, local: true, empty: false };
  fillRaidLegionSlots(0);
  renderRaidPath();
  toast(`Лобби рейда · код ${code}`);
}

function joinRaidParty() {
  const root = $("viewBossRaid");
  const input = root?.querySelector("[data-raid-party-join-input]");
  const code = String(input?.value || state.raidPartyCode || "")
    .trim()
    .toUpperCase();
  if (!code) {
    toast("Введите код пати");
    return;
  }
  state.raidPartyCode = code;
  state.raidSoloStub = false;
  state.raidDeployConfirmed = false;
  ensureRaidParty();
  const me = state.raidParty.find((p) => p.local) || state.raidParty[0];
  if (me) {
    me.empty = false;
    me.name = "Вы";
    me.local = true;
  }
  renderRaidPath();
  toast(`Вы в пати ${code} (локальный stub)`);
}

function toggleRaidPartyReady() {
  ensureRaidParty();
  if (!state.raidPartyCode && !state.raidSoloStub) {
    toast("Сначала создайте или войдите в пати");
    return;
  }
  const me = (state.raidParty || []).find((p) => p.local);
  if (!me || me.empty) {
    toast("Нет слота в пати");
    return;
  }
  me.ready = !me.ready;
  me.empty = false;
  state.raidDeployConfirmed = false;
  renderRaidPath();
  if (me.ready && raidPartyReadyForDeploy()) {
    openRaidDeployModal({ autoFill: false });
    toast("Все готовы · расстановка легиона");
  } else {
    toast(me.ready ? "Готов ✓" : "Готов снято");
  }
}

function fillRaidPartyBots() {
  ensureRaidParty();
  if (!state.raidPartyCode) state.raidPartyCode = "BOTS";
  state.raidSoloStub = false;
  state.raidDeployConfirmed = false;
  state.raidParty = Array.from({ length: RAID_PARTY_SIZE }, (_, i) => ({
    slot: i,
    name: i === 0 ? "Вы" : `Бот·${i + 1}`,
    ready: true,
    local: i === 0,
    bot: i !== 0,
    empty: false,
  }));
  fillRaidLegionSlots(0);
  renderRaidPath();
  openRaidDeployModal({ autoFill: true });
  toast(`Пати ${RAID_PARTY_SIZE}/${RAID_PARTY_SIZE} готовы · расстановка`);
}

/** Practice/dungeon-style role chrome for formation bust cards. */
function formationRoleMeta(role) {
  const map = {
    tank: { roleRu: "ТАНК", roleIcon: "shield", accent: "primary" },
    fighter: { roleRu: "БОЕЦ", roleIcon: "swords", accent: "tertiary" },
    assassin: { roleRu: "АССАСИН", roleIcon: "flash_on", accent: "primary" },
    ranger: { roleRu: "СТРЕЛОК", roleIcon: "adjust", accent: "secondary" },
    mage: { roleRu: "МАГ", roleIcon: "auto_fix_high", accent: "secondary" },
    support: { roleRu: "САППОРТ", roleIcon: "healing", accent: "secondary" },
  };
  return map[role] || { roleRu: String(role || "—").toUpperCase(), roleIcon: "pets", accent: "primary" };
}

function formationAccentTone(accent) {
  if (accent === "tertiary") {
    return {
      hover: "hover:border-tertiary",
      chip: "border-tertiary/40 text-tertiary",
      stat: "text-tertiary",
      btn: "text-tertiary border-tertiary/40",
      border: "border-tertiary/55",
    };
  }
  if (accent === "secondary") {
    return {
      hover: "hover:border-secondary",
      chip: "border-secondary/40 text-secondary",
      stat: "text-secondary",
      btn: "text-secondary border-secondary/40",
      border: "border-secondary/55",
    };
  }
  return {
    hover: "hover:border-primary",
    chip: "border-primary/40 text-primary",
    stat: "text-primary",
    btn: "text-primary border-primary/40",
    border: "border-primary/55",
  };
}

function formationDisplayForTemplate(tid, fallbackName) {
  const hero = typeof practiceHeroByTemplate === "function" ? practiceHeroByTemplate(tid) : null;
  const meta = typeof starterMeta === "function" ? starterMeta(tid) : {};
  const role = hero?.role || meta.role || "fighter";
  const roleMeta = formationRoleMeta(role);
  const base = (typeof CONTENT_CAT_BASE !== "undefined" && CONTENT_CAT_BASE[tid]) || {};
  const art =
    (typeof catHeroArt === "function" && catHeroArt(tid)) ||
    (typeof CAT_HERO_ART !== "undefined" && CAT_HERO_ART[tid]) ||
    `/stitch-assets/cat-heroes/tank-fire.webp?v=cel14`;
  return {
    name: hero?.short || fallbackName || tid,
    role,
    roleRu: hero?.roleRu || roleMeta.roleRu,
    roleIcon: hero?.roleIcon || roleMeta.roleIcon,
    accent: hero?.accent || roleMeta.accent,
    element: meta.element || hero?.element || "",
    hp: base.hp ?? hero?.hp ?? "—",
    art,
  };
}

/** Bust card chrome shared by dungeon roster + raid legion (role · element · HP). */
function formationBustCardHtml({
  art,
  name,
  roleRu,
  roleIcon,
  accent,
  element,
  hp,
  ctaHtml = "",
  attrs = "",
  extraClass = "",
  picked = false,
}) {
  const tone = formationAccentTone(accent);
  return `<div ${attrs} class="formation-bust-card relative bg-[#1a1613] rounded-lg border border-outline-variant/40 ${tone.hover} ${tone.border} transition-all overflow-hidden flex flex-col shadow-md group ${picked ? "is-picked" : ""} ${extraClass}" tabindex="0" role="button" aria-pressed="${picked ? "true" : "false"}">
<div class="absolute inset-0 z-0 pointer-events-none">
${art ? `<img alt="${String(name).replace(/"/g, "&quot;")}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 mf-hero-portrait" style="object-position:center 12%" src="${art}" decoding="async">` : ""}
<div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent"></div>
</div>
<div class="relative z-10 flex items-center justify-between p-1 pointer-events-none">
<div class="bg-black/75 px-1.5 py-0.5 rounded border ${tone.chip} text-[9px] font-bold flex items-center gap-0.5"><span class="material-symbols-outlined text-[10px]">${roleIcon}</span> ${roleRu}</div>
<div class="bg-black/75 px-1 py-0.5 rounded border border-outline-variant/40 text-[10px]">${typeof dojoElIcon === "function" ? dojoElIcon(element) : "·"}</div>
</div>
<div class="relative z-10 mt-auto p-1.5 flex flex-col justify-end bg-gradient-to-t from-black/80 to-transparent pointer-events-none">
<div class="font-bold text-[11px] text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">${name}</div>
<div class="flex items-center justify-between mt-1 gap-1">
<span class="${tone.stat} font-bold text-[10px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">${hp} HP</span>
${ctaHtml}
</div>
</div>
</div>`;
}

function renderRaidLegionBoard() {
  const root = $("viewBossDungeon") || $("viewBossRaid");
  if (!root) return;
  ensureRaidLegion();
  const board = root.querySelector("[data-raid-legion-board]");
  if (!board) return;
  const laneShort = { rear: "Сап", ranged: "Даль", melee: "Мили", front: "Танк" };
  const rows = [...RAID_FORMATION_ROWS]; // top supports → bottom tanks
  board.innerHTML = rows
    .map((rowDef) => {
      const slots = [0, 1, 2].map((col) => {
        const s = state.raidLegion.find((x) => x.row === rowDef.row && x.col === col);
        if (!s?.filled) {
          return `<button type="button" class="raid-slot raid-slot--empty rounded-lg border border-dashed border-outline-variant/50 bg-[#14110f] flex flex-col items-center justify-center gap-0.5 text-outline" data-raid-form-row="${rowDef.row}" data-raid-form-col="${col}">
            <span class="material-symbols-outlined text-[20px]">add</span>
            <span class="text-[9px] font-bold">${laneShort[rowDef.lane] || rowDef.label_ru}</span>
          </button>`;
        }
        const d = formationDisplayForTemplate(s.templateId, s.name_ru);
        const tone = formationAccentTone(d.accent);
        // Same bust chrome as dungeon: role · element · name · HP (D-063).
        return `<button type="button" class="raid-slot is-filled formation-bust-card relative overflow-hidden rounded-lg border ${tone.border} bg-[#1a1613] text-left group" data-raid-form-row="${rowDef.row}" data-raid-form-col="${col}">
          <img alt="" class="absolute inset-0 w-full h-full object-cover mf-hero-portrait group-hover:scale-105 transition-transform duration-300 pointer-events-none" style="object-position:center 12%" src="${d.art}" decoding="async"/>
          <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none"></div>
          <div class="relative z-10 flex items-center justify-between p-1 pointer-events-none">
            <div class="bg-black/75 px-1.5 py-0.5 rounded border ${tone.chip} text-[9px] font-bold flex items-center gap-0.5"><span class="material-symbols-outlined text-[10px]">${d.roleIcon}</span> ${d.roleRu}</div>
            <div class="bg-black/75 px-1 py-0.5 rounded border border-outline-variant/40 text-[10px]">${dojoElIcon(d.element)}</div>
          </div>
          <div class="relative z-10 mt-auto p-1.5 flex flex-col justify-end pointer-events-none">
            <span class="text-[11px] font-bold truncate text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">${d.name}</span>
            <span class="${tone.stat} font-bold text-[10px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">${d.hp} HP</span>
          </div>
        </button>`;
      });
      return `<div class="flex flex-col gap-0.5">
        <div class="text-[9px] text-outline font-bold uppercase tracking-wide px-0.5">${rowDef.label_ru}</div>
        <div class="grid grid-cols-3 gap-1.5">${slots.join("")}</div>
      </div>`;
    })
    .join("");
  board.querySelectorAll("img.mf-hero-portrait").forEach((img) => {
    applySpriteFacing(img, {
      artSrc: img.getAttribute("src") || "",
      desiredFace: "right",
    });
  });
  const c = raidCompCounts();
  const chips = root.querySelector("[data-raid-role-chips]");
  if (chips) {
    chips.innerHTML = `
      <span class="px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/30 font-bold">Танк ${c.tank}/${RAID_COMP.tank} · агр ${c.aggro}/${RAID_COMP.tankSubs.aggro} · пробитие ${c.armorBreak}/${RAID_COMP.tankSubs.armorBreak}</span>
      <span class="px-1.5 py-0.5 rounded bg-secondary/15 text-secondary border border-secondary/30 font-bold">Сап ${c.support}/${RAID_COMP.support} · хил ${c.heal}/${RAID_COMP.supportSubs.heal} · бафф ${c.buffer}/${RAID_COMP.supportSubs.buffer}</span>
      <span class="px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary border border-tertiary/30 font-bold">DPS ${c.dps}/${RAID_COMP.dps} · даль ${c.ranged} · мили ${c.melee}</span>
      <span class="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant border border-outline-variant/30 font-bold">Ход ${formatBattleTimer(battleTurnTimerSec())}</span>
    `;
  }
  const sizeChip = root.querySelector("[data-raid-size-chip]");
  if (sizeChip) sizeChip.textContent = `${c.total}/${RAID_PARTY_SIZE}`;
  const deploySize = root.querySelector("[data-raid-deploy-size]");
  if (deploySize) deploySize.textContent = `${c.total}/${RAID_PARTY_SIZE}`;
}

/**
 * Snapshot right-side team as the only cats placeable in center deploy (D-064).
 * Does not place them — slots stay empty until the player clicks.
 */
function snapshotDungeonDeployPool() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = dungeonPresetIndex();
  state.colPresetIndex = pi;
  const preset = state.profile?.presets?.[pi];
  let ids = (preset?.catIds || []).filter(Boolean);
  if (ids.length < 3 && typeof collectionAutopickSquad === "function") {
    ids = collectionAutopickSquad(state.profile?.cats || [], new Set()).slice(0, 3);
  }
  state.dungeonDeployPoolIds = ids.slice(0, 3);
  return state.dungeonDeployPoolIds;
}

/** Fill empty dungeon slots from the deploy pool (bots / confirm). */
function fillDungeonDeployFromPool() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = dungeonPresetIndex();
  const preset = state.profile?.presets?.[pi];
  if (!preset) return;
  if (!Array.isArray(preset.catIds)) preset.catIds = [null, null, null];
  while (preset.catIds.length < 3) preset.catIds.push(null);
  const pool = state.dungeonDeployPoolIds?.length
    ? state.dungeonDeployPoolIds
    : typeof collectionAutopickSquad === "function"
      ? collectionAutopickSquad(state.profile?.cats || [], new Set())
      : [];
  for (const id of pool) {
    if (!id || preset.catIds.includes(id)) continue;
    const empty = preset.catIds.findIndex((x) => !x);
    if (empty < 0) break;
    preset.catIds[empty] = id;
  }
  if (preset.catIds.filter(Boolean).length < 3 && typeof collectionAutopickSquad === "function") {
    const used = new Set(preset.catIds.filter(Boolean));
    for (const id of collectionAutopickSquad(state.profile?.cats || [], used)) {
      const empty = preset.catIds.findIndex((x) => !x);
      if (empty < 0) break;
      preset.catIds[empty] = id;
    }
  }
  if (typeof persistCollectionStub === "function") persistCollectionStub();
  ensureDungeonTestSquad();
}

/** Bots fill remaining empty raid legion slots with canonical role heroes (D-064). */
function fillRaidEmptySlotsWithBots() {
  ensureRaidLegion();
  const full = buildRaidLegionRoster();
  for (const slot of state.raidLegion) {
    if (slot?.filled) continue;
    const proto = full.find((x) => x.row === slot.row && x.col === slot.col);
    if (!proto) continue;
    Object.assign(slot, proto, { filled: true, owner: "bot", bot: true });
  }
  state.raidLegionCount = state.raidLegion.filter((s) => s.filled).length;
  return state.raidLegionCount;
}

/**
 * Swap center stage → «Состав легиона». Hard-gated on Ready 4/4 (not a button/modal shortcut).
 * D-064: opens with empty cells; player places from right team; bots fill on confirm.
 */
function showRaidDeployCenter({ autoFill = false } = {}) {
  if (!isRaidLobby()) return false;
  if (!dungeonPartyReadyForStart()) {
    state.raidDeployOpen = false;
    toast("Сначала «Готов» всех 4 игроков — тогда центр сменится на расстановку");
    return false;
  }
  ensureRaidLegion();
  // Keep right-side team visible as the placeable pool (D-064).
  snapshotDungeonDeployPool();
  fillDungeonDeployFromPool();
  ensureDungeonTestSquad();
  if (autoFill) fillRaidLegionSlots(RAID_PARTY_SIZE);
  else fillRaidLegionSlots(0);
  state.raidDeployOpen = true;
  state.raidDeployConfirmed = false;
  state.dungeonDeployOpen = false;
  renderDungeonLobby();
  toast("Все готовы · центр: пустая расстановка 4×3");
  return true;
}

/** @deprecated name kept for call sites — use showRaidDeployCenter */
function openRaidDeployModal(opts) {
  return showRaidDeployCenter(opts);
}

function closeRaidDeployModal() {
  state.raidDeployOpen = false;
  renderDungeonLobby();
}

/** Keep dungeon combat wing (= player's 3) in sync with the right-side team. */
function syncDungeonCombatSquadFromPlayer() {
  const cats = playerLobbySquadCats();
  if (cats.length < 3) return false;
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = dungeonPresetIndex();
  const preset = state.profile?.presets?.[pi];
  if (preset) {
    preset.catIds = cats.slice(0, 3).map((c) => c.catId);
    if (typeof persistCollectionStub === "function") persistCollectionStub();
  }
  state.practiceSquad = cats.slice(0, 3).map((c) => c.templateId);
  return true;
}

/**
 * Dungeon after Ready — same empty 12-cell 4×3 board as raid (D-064).
 * Each of 4 players places their own 3 cats from the right-side team.
 */
function showDungeonDeployCenter({ autoFill = false } = {}) {
  if (isRaidLobby()) return false;
  if (!dungeonPartyReadyForStart()) {
    state.dungeonDeployOpen = false;
    toast("Сначала «Готов» всех 4 игроков — тогда центр сменится на расстановку 4×3");
    return false;
  }
  closeDungeonTeamPicker();
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  state.colPresetIndex = dungeonPresetIndex();
  snapshotDungeonDeployPool();
  fillDungeonDeployFromPool();
  ensureDungeonTestSquad();
  ensureRaidLegion();
  if (autoFill) fillRaidLegionSlots(RAID_PARTY_SIZE);
  else fillRaidLegionSlots(0);
  state.dungeonDeployOpen = true;
  state.dungeonDeployConfirmed = false;
  state.raidDeployOpen = false;
  renderDungeonLobby();
  toast("Все готовы · центр: пустая расстановка 4×3");
  return true;
}

function closeDungeonDeployCenter() {
  state.dungeonDeployOpen = false;
  renderDungeonLobby();
}

function confirmDungeonDeploy() {
  // Same 12-board confirm path as raid (panel buttons are raid-deploy-*).
  return confirmRaidDeploy();
}

function clearDungeonDeploySquad() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = dungeonPresetIndex();
  const preset = state.profile?.presets?.[pi];
  if (preset) {
    preset.catIds = [null, null, null];
    if (typeof persistCollectionStub === "function") persistCollectionStub();
  }
  state.practiceSquad = [];
  state.dungeonDeployConfirmed = false;
  renderDungeonFormationBoard();
  renderDungeonSquadStrip();
}

function fillDungeonDeploySquad() {
  if (!(state.dungeonDeployPoolIds || []).length) snapshotDungeonDeployPool();
  fillDungeonDeployFromPool();
  state.dungeonDeployConfirmed = false;
  renderDungeonFormationBoard();
  renderDungeonSquadStrip();
}

function dungeonToggleCatInDeploy(catId) {
  if (!catId) return;
  const pool = state.dungeonDeployPoolIds || [];
  if (pool.length && !pool.includes(catId)) {
    toast("Только герои из команды справа");
    return "blocked";
  }
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  state.colPresetIndex = dungeonPresetIndex();
  const result = collectionToggleCatInActive(catId);
  ensureDungeonTestSquad();
  state.dungeonDeployConfirmed = false;
  renderDungeonFormationBoard();
  renderDungeonSquadStrip();
  if (result === "full") toast("Отряд полный · снимите слот или котика");
  return result;
}

/** Practice-style portrait cards for dungeon center formation (D-063 / D-064). */
function renderDungeonFormationBoard() {
  const root = $("viewBossDungeon");
  if (!root) return;
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  ensureDungeonTestSquad();
  const pi = dungeonPresetIndex();
  state.colPresetIndex = pi;
  const preset = state.profile?.presets?.[pi] || { catIds: [] };
  const slots = Array.isArray(preset.catIds) ? preset.catIds : [];
  const activeIds = slots.filter(Boolean);
  const rosterHost = root.querySelector("[data-dungeon-form-roster]");
  const sizeEl = root.querySelector("[data-dungeon-form-size]");
  const countEl = root.querySelector("[data-dungeon-form-count]");
  const nameEl = root.querySelector("[data-dungeon-form-squad-name]");
  if (sizeEl) sizeEl.textContent = `${activeIds.length}/3`;
  if (nameEl) nameEl.textContent = dungeonActiveSquadName();

  // D-064: only heroes from the right-side team (deploy pool).
  const pool = state.dungeonDeployPoolIds || [];
  let cats = pool.length
    ? pool.map((id) => collectionCatById(id)).filter(Boolean)
    : [...(state.profile?.cats || [])];
  cats = [...cats].sort((a, b) => {
    const ra = FORMATION_ROLE_ORDER.indexOf(homeCatRole(a) || starterMeta(a.templateId)?.role);
    const rb = FORMATION_ROLE_ORDER.indexOf(homeCatRole(b) || starterMeta(b.templateId)?.role);
    return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
  });
  if (countEl) countEl.textContent = pool.length ? `(команда ${cats.length})` : `(${cats.length} героев)`;
  if (rosterHost) {
    if (!cats.length) {
      rosterHost.innerHTML = `<div class="col-span-3 p-3 rounded-lg border border-dashed border-outline-variant/40 text-outline text-center text-xs">Нет котиков в команде справа — выберите отряд</div>`;
    } else {
      rosterHost.innerHTML = cats
        .map((c) => {
          const d = formationDisplayForTemplate(c.templateId, catSheetName(c));
          const on = activeIds.includes(c.catId);
          const slotIdx = on ? slots.indexOf(c.catId) : -1;
          const tone = formationAccentTone(d.accent);
          const cta = on ? `Слот ${slotIdx + 1}` : "+ В отряд";
          return formationBustCardHtml({
            art: d.art,
            name: d.name,
            roleRu: d.roleRu,
            roleIcon: d.roleIcon,
            accent: d.accent,
            element: d.element || c.element || "",
            hp: d.hp,
            picked: on,
            extraClass: "dungeon-form-card cursor-pointer",
            attrs: `data-dungeon-form-cat="${c.catId}"`,
            ctaHtml: `<span data-dungeon-form-cta class="bg-black/60 backdrop-blur-sm ${tone.btn} border text-[9px] font-bold px-1.5 py-0.5 rounded shadow-sm truncate max-w-[55%]">${cta}</span>`,
          });
        })
        .join("");
    }
    rosterHost.querySelectorAll("img.mf-hero-portrait").forEach((img) => {
      applySpriteFacing(img, {
        artSrc: img.getAttribute("src") || "",
        desiredFace: "right",
      });
    });
  }
}

function confirmRaidDeploy() {
  ensureRaidLegion();
  // D-064: player placed first; bots (or solo stub) fill remaining empty cells.
  if (lobbyPartyHasBots() || state.dungeonSoloStub || state.raidSoloStub) {
    fillRaidEmptySlotsWithBots();
  }
  const v = validateRaidComposition();
  if (!v.ok) {
    showGateTip(
      t(
        "raid.gate.comp",
        `Состав: нужно ${RAID_COMP.tank}T (2 агр + 1 пробитие), ${RAID_COMP.support}S (2 хил + 1 бафф), ${RAID_COMP.dps} DPS. Сейчас T${v.counts.tank}/S${v.counts.support}/D${v.counts.dps}.`,
      ),
    );
    return false;
  }
  if (isRaidLobby()) {
    state.raidDeployConfirmed = true;
    state.raidDeployOpen = true;
  } else {
    if (!syncDungeonCombatSquadFromPlayer()) {
      showGateTip(t("dungeon.gate.squad", "Нужны 3 котика в команде справа."));
      return false;
    }
    state.dungeonDeployConfirmed = true;
    state.dungeonDeployOpen = true;
  }
  renderDungeonLobby();
  toast("Расстановка принята · в бой");
  startDungeonRun();
  return true;
}

function toggleRaidDeploySlot(row, col) {
  ensureRaidLegion();
  const full = buildRaidLegionRoster();
  const proto = full.find((x) => x.row === row && x.col === col);
  const cur = state.raidLegion.find((x) => x.row === row && x.col === col);
  if (!proto || !cur) return;
  if (cur.filled) {
    Object.assign(cur, proto, { filled: false, owner: "", bot: false, fromSquad: false });
  } else {
    const myPlaced = state.raidLegion.filter((s) => s.filled && s.owner === "you").length;
    if (myPlaced >= 3 && !state.dungeonSoloStub && !state.raidSoloStub) {
      toast("Ваши 3 героя уже расставлены · «Готово» — боты займут пустые");
      return;
    }
    const squad = playerLobbySquadCats();
    const used = new Set(
      state.raidLegion.filter((s) => s.filled && s.owner === "you").map((s) => s.templateId),
    );
    const roleOf = (c) => (typeof homeCatRole === "function" ? homeCatRole(c) : "") || "";
    const matchRole = (c) => {
      const role = roleOf(c);
      if (proto.role === "tank") return role === "tank";
      if (proto.role === "support") return role === "support";
      return role && role !== "tank" && role !== "support";
    };
    const pick =
      squad.find((c) => c?.templateId && !used.has(c.templateId) && matchRole(c)) ||
      squad.find((c) => c?.templateId && !used.has(c.templateId));
    if (pick) {
      Object.assign(cur, proto, {
        filled: true,
        templateId: pick.templateId,
        name_ru:
          (typeof catSheetName === "function" && catSheetName(pick)) || pick.templateId || proto.name_ru,
        owner: "you",
        fromSquad: true,
        bot: false,
        solo: !!state.raidSoloStub || !!state.dungeonSoloStub,
      });
    } else if (state.dungeonSoloStub || state.raidSoloStub) {
      Object.assign(cur, proto, {
        filled: true,
        owner: "you",
        solo: true,
        bot: false,
      });
    } else {
      toast("Нет свободных героев в команде справа");
      return;
    }
  }
  state.raidLegionCount = state.raidLegion.filter((s) => s.filled).length;
  state.raidDeployConfirmed = false;
  renderRaidLegionBoard();
  renderDungeonLobby();
}

/** Legacy entry → shared dungeon lobby in raid filter. */
function renderRaidPath() {
  state.dungeonCatalogFilter = "raid";
  state.dungeonLobbyKind = "raid";
  syncRaidLimitsFromLiveOps();
  ensureRaidLegion();
  renderDungeonLobby();
}

function raidPathIsBossNode(stageId = raidCurrentStageId()) {
  return /_boss$/i.test(String(stageId || "")) || String(stageId) === raidDef()?.bossStageId;
}

function grantRaidLootStub() {
  const raid = raidDef();
  const path = raidPathDef();
  const loot = {
    raidId: raid?.raidId || state.raidId,
    path: state.raidPath,
    pathOnly: path?.pathOnlyLoot || [],
    rares: [
      { id: `${raid?.raidId || "raid"}_rare_1`, label_ru: "Рейдовый редмет · слот 1" },
      { id: `${raid?.raidId || "raid"}_rare_2`, label_ru: "Рейдовый редмет · слот 2" },
    ],
    fish: state.raidPath === "long" ? 220 : 140,
    claimedAt: Date.now(),
  };
  state.raidLastLoot = loot;
  state.progress.raidLootClaimed = true;
  const lim = state.liveOps?.limits || state.liveops?.limits || {};
  if (lim.raid_weekly_lock !== false) {
    state.raidWeeklyLocked = true;
  }
  state.raidAttemptsLeft = Math.max(0, (state.raidAttemptsLeft | 0) - 1);
  const setDrop = RAID_PVE_SET_DROP[raid?.raidId || state.raidId] || "yellow";
  const modeLoot = rollPveModeLoot("raidBoss", setDrop);
  if (modeLoot.gear) loot.pveSetPiece = modeLoot.gear.id;
  if (modeLoot.rune) loot.rune = modeLoot.rune.id;
  persistProgress();
  toast(
    `Лут рейда: +${loot.fish} рыбок` +
      (modeLoot.gear ? ` · ${modeLoot.gear.name}` : " · сет не выпал") +
      (modeLoot.rune ? ` · ${modeLoot.rune.name}` : "") +
      (loot.pathOnly.length ? ` · path-only: ${loot.pathOnly.join(", ")}` : "") +
      " · weekly lock",
  );
  return loot;
}

async function advanceRaidNodeAfterWin() {
  skipCombatFx();
  const i = state.raidPathNodeIndex | 0;
  // After entry squad — path vote on the same battle form (no lobby pick).
  if (!state.raidPathLocked && i === 0) {
    openRaidPathVote();
    return true;
  }
  const path = raidPathDef();
  const nodes = path?.nodes || [];
  if (i >= nodes.length - 1) {
    grantRaidLootStub();
    state.raidBattlePreview = false;
    return false;
  }
  state.raidPathNodeIndex = i + 1;
  state.selectedStageId = nodes[state.raidPathNodeIndex];
  state.battle = null;
  state.lastResult = null;
  state.raidBattlePreview = true;
  state.formationMode = "raid";
  navigate("raid_battle", { primary: "combat" });
  renderRaidBattleStub();
  toast(`Узел ${state.raidPathNodeIndex + 1}/${nodes.length} · строй 12 · ${state.selectedStageId}`);
  return true;
}

/** Soft-launch gates before raid load / formation preview. Tips on fail. */
function raidFightGatesOk() {
  ensureRaidLegion();
  if (!dungeonPartyReadyForStart()) {
    const readyN = (state.dungeonParty || []).filter((p) => p.ready).length;
    showGateTip(
      t("raid.gate.party", `Рейд: пати Ready ${readyN}/4. «Соло-тест» или «Боты».`),
    );
    return false;
  }
  if (!state.raidDeployConfirmed) {
    showRaidDeployCenter({ autoFill: false });
    showGateTip(t("raid.gate.deploy", "Сначала расставьте легион 4×3 в центре и нажмите «Готово»."));
    return false;
  }
  if ((state.raidLegionCount | 0) < minRaidPlayers) {
    showGateTip(
      t(
        "raid.gate.party",
        `Легион ${state.raidLegionCount}/${RAID_PARTY_SIZE}. Доберите котов в центре.`,
      ),
    );
    showRaidDeployCenter({ autoFill: false });
    return false;
  }
  const comp = validateRaidComposition();
  if (!comp.ok) {
    showGateTip(
      t(
        "raid.gate.comp",
        `Состав: нужно ${RAID_COMP.tank}T (2 агр + 1 пробитие), ${RAID_COMP.support}S (2 хил + 1 бафф), ${RAID_COMP.dps} DPS. Сейчас T${comp.counts.tank}/S${comp.counts.support}/D${comp.counts.dps}.`,
      ),
    );
    showRaidDeployCenter({ autoFill: false });
    return false;
  }
  if (state.raidWeeklyLocked) {
    showGateTip(t("raid.gate.weekly", "Weekly lock рейдового лута — ждите сброса."));
    return false;
  }
  if (state.raidAttemptsLeft <= 0) {
    showGateTip(t("raid.gate.attempts", "Попытки рейда на неделю закончились."));
    return false;
  }
  return true;
}

function clearRaidLoadTimer() {
  clearInterval(state.raidLoadTimer);
  state.raidLoadTimer = null;
}

/** Shared dungeon/raid lobby hosts the load overlay (legacy viewBossRaid stays hidden). */
function raidLoadHost() {
  return $("viewBossDungeon") || $("viewBossRaid");
}

/** Move .raid-load onto the visible shared lobby once (chrome used to live on viewBossRaid). */
function ensureRaidLoadOverlay() {
  const host = raidLoadHost();
  if (!host) return { root: null, load: null };
  let load = host.querySelector(":scope > .raid-load");
  if (!load) {
    const legacy = $("viewBossRaid")?.querySelector(".raid-load");
    if (legacy && legacy.parentElement !== host) host.appendChild(legacy);
    load = host.querySelector(":scope > .raid-load");
  }
  return { root: host, load: load || null };
}

/** Load bar is active on Походы lobby while loading dungeon or raid. */
function raidLoadTabActive() {
  return (
    (state.tab === "boss_dungeon" || state.tab === "boss_raid") &&
    (isRaidLobby() || raidLoadHost()?.dataset.raidLoading === "1")
  );
}

function fillRaidLoadInfo(kind = state._raidLoadKind || "raid") {
  const set = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  const art = $("raidLoadArt");
  const matchup = $("raidLoadMatchup");
  const tip = $("raidLoadTip");
  const ping = $("raidLoadPing");
  if (ping) ping.textContent = `${14 + Math.floor(Math.random() * 18)} ms`;

  if (kind === "dungeon") {
    const dung = dungeonById();
    const title = dung?.title_ru || "Подземелье";
    const boss = dung?.boss_ru || title;
    if (art) {
      const src = dung?.id
        ? `/stitch-assets/modes/dungeon-${dung.id}-bg.webp?v=loc1`
        : "/stitch-assets/modes/dungeon-crypt-bg.webp";
      art.src = src;
      art.setAttribute("data-mf-src", src);
    }
    set("raidLoadSyncLabel", "Синхронизация данжа");
    set("raidLoadTitle", title);
    if (matchup) matchup.innerHTML = `Отряд Хранителя против <em id="raidLoadBoss">${boss}</em>`;
    else set("raidLoadBoss", boss);
    set("raidLoadPlace", "Подземелье · Кооп 4×3");
    set("raidLoadMech", "Ключ ×1");
    set("raidLoadPhase", "· 3v3");
    set("raidLoadRule", "Отряд 3v3 · короткий/длинный путь выбирается после 1-го отряда");
    if (tip) {
      tip.innerHTML =
        `<strong>Совет Сэнсэя:</strong> «Танк держит удар в авангарде, саппорт лечит тыл — после 1-го отряда выберите короткий или длинный путь.»`;
    }
    return;
  }

  const raid = raidDef();
  const ui = RAID_BOSS_UI[raid?.raidId] || RAID_BOSS_UI.myaurra;
  const title = raid?.title_ru || "Рейд легиона";
  if (art) {
    const src = raid?.raidId
      ? `/stitch-assets/modes/raid-${raid.raidId}-bg.webp?v=loc1`
      : "/stitch-assets/modes/raid-lair-bg.webp";
    art.src = src;
    art.setAttribute("data-mf-src", src);
  }
  set("raidLoadSyncLabel", "Синхронизация легиона");
  set("raidLoadTitle", title);
  if (matchup) matchup.innerHTML = `Легион Хранителя против <em id="raidLoadBoss">${title}</em>`;
  else set("raidLoadBoss", title);
  set("raidLoadPlace", `${ui.place_ru} · Эпос`);
  set("raidLoadMech", ui.mech_ru || "—");
  set("raidLoadPhase", ui.phase_ru ? `· фаза «${ui.phase_ru}»` : "");
  set("raidLoadRule", "Строй 12: 3T · 3S · 6DPS · путь short/long после 1-го отряда");
  if (tip) {
    tip.innerHTML = `<strong>Совет легиона:</strong> «Держите 2 хила и танков на фронте — ярость «${
      ui.phase_ru || "босса"
    }» бьёт по всему крылу.»`;
  }
}

function setRaidLoadProgress(pct) {
  const n = Math.max(0, Math.min(100, Math.round(pct)));
  const bar = $("raidLoadBar");
  const label = $("raidLoadPct");
  const status = $("raidLoadStatus");
  const track = bar?.parentElement;
  const isDung = state._raidLoadKind === "dungeon";
  if (bar) bar.style.width = `${n}%`;
  if (label) label.textContent = `${n}%`;
  if (track?.getAttribute("role") === "progressbar") track.setAttribute("aria-valuenow", String(n));
  if (status) {
    status.textContent = isDung
      ? n >= 100
        ? "Отряд готов · вход в подземелье…"
        : "Подготовка склепа и синхронизация отряда…"
      : n >= 100
        ? "Легион синхронизирован · вход в строй рейда…"
        : "Подготовка рейдовой арены и синхронизация легиона…";
  }
  state.raidLoadPct = n;
}

function startRaidLoadSync() {
  clearRaidLoadTimer();
  setRaidLoadProgress(0);
  preloadScreenBgs("raidLoad");
  let pct = 0;
  state.raidLoadTimer = setInterval(() => {
    const root = raidLoadHost();
    if (!root || root.dataset.raidLoading !== "1" || !raidLoadTabActive()) {
      clearRaidLoadTimer();
      return;
    }
    pct = Math.min(100, pct + 5 + Math.floor(Math.random() * 8));
    setRaidLoadProgress(pct);
    if (pct >= 100) {
      clearRaidLoadTimer();
      // No confirm — load to 100% then enter dungeon fight or raid formation preview.
      finishDungeonOrRaidLoad();
    }
  }, 110);
}

function finishDungeonOrRaidLoad() {
  if (state._raidLoadKind === "dungeon") {
    return enterDungeonBattleFromLoad({ autoPlay: !!state._raidAutoPlay });
  }
  return enterRaidBattleFromLoad({ autoPlay: !!state._raidAutoPlay });
}

/** Finish dungeon load overlay → spend key and enter 3v3 dungeon fight (no lobby flash). */
async function enterDungeonBattleFromLoad({ autoPlay = false } = {}) {
  clearRaidLoadTimer();
  const entry = dungeonEntryStageId();
  const dung = dungeonById();
  if (!entry || !dung) {
    showRaidLoad(false);
    toast("Нет узлов пути — проверьте dungeons_coop_v1.json");
    return false;
  }
  if (!(await spendDungeonKey(dung.id))) {
    showRaidLoad(false);
    toast("Не удалось списать ключ");
    return false;
  }
  resetDungeonPathVote();
  state.battleMode = "dungeon";
  state.dungeonNodeIndex = 0;
  state.selectedStageId = entry;
  state.battle = null;
  state.lastResult = null;
  toast(
    `${dung?.title_ru || "Данж"} · вход · ${state.dungeonSoloStub ? "соло-тест" : "пати"} · ключ −1`,
  );
  try {
    await startYard(autoPlay);
  } finally {
    showRaidLoad(false);
  }
  return true;
}

/** Finish load overlay → raid_battle formation (gates already passed). */
function enterRaidBattleFromLoad({ autoPlay = false } = {}) {
  showRaidLoad(false);
  resetRaidPathVote();
  const stageId = raidEntryStageId();
  state.battleMode = "boss";
  state.selectedStageId = stageId;
  state.raidPathNodeIndex = 0;
  state.formationMode = "raid";
  state.raidBattlePreview = true;
  state._raidAutoPlay = !!autoPlay;
  navigate("raid_battle", { primary: "combat" });
  renderRaidBattleStub();
  toast(`Строй 12 · входной отряд · путь выберете после победы`);
  return true;
}

/**
 * Shared dungeon/raid load sheet (crypt/lair bg + info, no hero cards) — practice dojo-load analog.
 * At 100% → dungeon 3v3 fight or raid 4×3 formation preview.
 */
function showRaidLoad(on, { autoPlay = false, kind = "raid" } = {}) {
  const { root, load } = ensureRaidLoadOverlay();
  if (!root) return false;
  if (!load) {
    clearRaidLoadTimer();
    root.dataset.raidLoading = "0";
    if (on) {
      state._raidLoadKind = kind;
      return finishDungeonOrRaidLoad();
    }
    return false;
  }
  if (on) {
    if (kind === "raid" && !raidFightGatesOk()) return false;
    state._raidLoadKind = kind;
    state._raidAutoPlay = !!autoPlay;
    fillRaidLoadInfo(kind);
    load.hidden = false;
    // Use data-raid-loading — not data-raid-load (that attr is for cancel/go buttons).
    root.dataset.raidLoading = "1";
    hydrateViewImages(load);
    startRaidLoadSync();
    return true;
  }
  clearRaidLoadTimer();
  load.hidden = true;
  root.dataset.raidLoading = "0";
  setRaidLoadProgress(0);
  return true;
}

function showDungeonLoad(on, { autoPlay = false } = {}) {
  return showRaidLoad(on, { autoPlay, kind: "dungeon" });
}

/** Validate legion (auto-ready solo/canon on direct launch) → load sheet → 4×3 preview before sim fight. */
function viewRaidFight({ autoPlay = false } = {}) {
  ensureRaidLegion();
  if (state.raidWeeklyLocked) {
    showGateTip(t("raid.gate.weekly", "Weekly lock рейдового лута — ждите сброса."));
    return false;
  }
  if (state.raidAttemptsLeft <= 0) {
    showGateTip(t("raid.gate.attempts", "Попытки рейда на неделю закончились."));
    return false;
  }
  if (!dungeonPartyReadyForStart()) {
    state.dungeonSoloStub = true;
    state.dungeonParty = [
      { id: "self", name: "Вы", ready: true },
      { id: "bot1", name: "Бот-танк", ready: true },
      { id: "bot2", name: "Бот-дпс", ready: true },
      { id: "bot3", name: "Бот-хил", ready: true },
    ];
  }
  if (
    !state.raidDeployConfirmed ||
    (state.raidLegionCount | 0) < minRaidPlayers ||
    !validateRaidComposition().ok
  ) {
    fillRaidLegionSlots(RAID_PARTY_SIZE);
    state.raidDeployConfirmed = true;
  }
  renderDungeonLobby();
  return showRaidLoad(true, { autoPlay, kind: "raid" });
}

/** Actually start CreatePvE for current raid node (3v3 stub until full 12 sim). */
async function startRaidNodeFight({ autoPlay = false } = {}) {
  state.raidBattlePreview = false;
  state.battleMode = "boss";
  state.selectedStageId = raidCurrentStageId();
  await startYard(autoPlay || !!state._raidAutoPlay);
  state._raidAutoPlay = false;
}

function raidBattleRoleBadge(s) {
  if (!s) return { label: "—", tone: "bg-surface-container-high text-on-surface-variant" };
  if (s.role === "tank" && s.sub === "armorBreak")
    return { label: "Пробой", tone: "bg-primary-container text-on-primary" };
  if (s.role === "tank") return { label: "Танк", tone: "bg-primary text-on-primary" };
  if (s.role === "support" && s.sub === "buffer")
    return { label: "Буфер", tone: "bg-secondary-container text-on-secondary" };
  if (s.role === "support") return { label: "Хил", tone: "bg-secondary-container text-on-secondary" };
  if (s.role === "mage") return { label: "Маг", tone: "bg-tertiary-container text-on-tertiary" };
  if (s.role === "ranger") return { label: "Лук", tone: "bg-primary-container text-on-primary" };
  if (s.role === "assassin") return { label: "Убийца", tone: "bg-surface-container-highest text-tertiary" };
  if (s.role === "fighter") return { label: "Штурм", tone: "bg-tertiary-container text-on-tertiary" };
  return { label: s.role, tone: "bg-surface-container-high text-on-surface" };
}

function raidBattleCatArt(tid) {
  if (typeof CAT_HERO_BATTLE_ART !== "undefined" && CAT_HERO_BATTLE_ART[tid]) return CAT_HERO_BATTLE_ART[tid];
  if (typeof CAT_HERO_ART !== "undefined" && CAT_HERO_ART[tid]) return CAT_HERO_ART[tid];
  return "/stitch-assets/cat-heroes/tank-fire.webp?v=cel14";
}

/** Stitch legion-12 battle board: columns L→R = тыл → даль → штурм → авангард. */
function renderRaidBattleStub() {
  ensureRaidLegion();
  const root = $("viewRaidBattle");
  if (!root) return;
  const snap = raidFormationSnapshot();
  const raid = raidDef();
  const path = raidPathDef();
  const nodes = path?.nodes || [];
  const ui = RAID_BOSS_UI[raid?.raidId] || RAID_BOSS_UI.myaurra;
  const stageId = snap.stageId;
  const nodeN = (snap.nodeIndex | 0) + 1;
  const nodeMax = nodes.length || 1;
  root.dataset.raidFormationJson = JSON.stringify(snap);

  const setTxt = (sel, text) => {
    const el = root.querySelector(sel);
    if (el) el.textContent = text;
  };
  setTxt(
    "[data-raid-battle-sector]",
    `${(raid?.title_ru || "Рейд").toUpperCase()} · ${
      state.raidPathLocked
        ? state.raidPath === "long"
          ? "ДЛИННЫЙ"
          : "КОРОТКИЙ"
        : state.raidPathVoteOpen
          ? "ГОЛОСОВАНИЕ"
          : "ВХОД · ПУТЬ ПОЗЖЕ"
    }`,
  );
  setTxt("[data-raid-battle-round]", `УЗЕЛ ${nodeN}/${nodeMax}`);
  const mine = state.battle ? state.battle.active === 0 && !state.battle.result : true;
  setTxt(
    "[data-raid-battle-phase]",
    state.battle && !state.battle.result ? (mine ? "/ ХОД ИГРОКА" : "/ ХОД БОТА") : "/ ПРЕВЬЮ СТРОЯ",
  );
  setTxt("[data-raid-battle-timer]", formatBattleTimer(snap.turnSec));
  setTxt("[data-raid-battle-boss-name]", raid?.title_ru || "Босс рейда");
  setTxt("[data-raid-battle-boss-sub]", `${ui.place_ru} · ${ui.mech_ru}`);
  setTxt("[data-raid-battle-boss-hp]", "— / —");
  setTxt("[data-raid-battle-rage]", `Фаза «${ui.phase_ru}» · строй 4×3`);
  setTxt(
    "[data-raid-battle-meta]",
    `${stageId} · ход ${formatBattleTimer(snap.turnSec)}`,
  );
  setTxt(
    "[data-raid-battle-wing]",
    `Крыло 3v3: ${snap.wing3v3.map((id) => String(id).replace(/^shop_/, "")).join(" · ")}`,
  );
  setTxt(
    "[data-raid-battle-note]",
    "Stitch · построение в бою: саппорты → маги/лучники → убийцы/воины → танки. «В бой» — симулятор узла.",
  );

  const bossArt = ui.art;
  const bossImg = root.querySelector("[data-raid-enemy-boss]");
  if (bossImg) {
    bossImg.src = bossArt;
    bossImg.alt = raid?.title_ru || "Босс";
  }
  const bossIcon = root.querySelector("[data-raid-battle-boss-icon]");
  if (bossIcon) bossIcon.src = bossArt;
  const bar = root.querySelector("[data-raid-battle-boss-bar]");
  if (bar) bar.style.width = "100%";

  // Legion board = cutouts + vitals like practice/PvP (D-037 / D-048); tray stays D-052.
  paintRaidLegionCutouts(root);
  paintRaidLiveEnemies(root);

  paintRaidFightTray(snap);
  const note = root.querySelector("[data-raid-battle-note]");
  if (note) {
    note.textContent = state.raidPathVoteOpen
      ? "Голосование пути на форме боя · большинство пати · затем следующий узел"
      : state.raidPathLocked
        ? `Путь зафиксирован: ${state.raidPath === "long" ? "длинный" : "короткий"} · строй 4×3`
        : "Сначала входной отряд · короткий/длинный путь — голосованием после победы";
  }
  paintBattleTurnTimer(snap.turnSec);
  renderRaidPathVotePanel();
}

/** Bind live raid battle enemies (side === 1) to the 3 .raid-foe slots so FX & vitals target them. */
function paintRaidLiveEnemies(root) {
  const enemiesBox = root?.querySelector?.("[data-raid-enemies]");
  if (!enemiesBox) return;
  const add1 = enemiesBox.querySelector('[data-raid-add="1"]');
  const bossWrap = enemiesBox.querySelector('[data-raid-boss-wrap="1"]');
  const add2 = enemiesBox.querySelector('[data-raid-add="2"]');
  const slotEls = [add1, bossWrap, add2].filter(Boolean);
  const live = !!(state.battle && state.battleMode === "boss");
  if (!live) {
    slotEls.forEach((el) => {
      el.hidden = false;
      el.classList.remove("hidden", "mf-unit-dead");
      delete el.dataset.unitId;
      delete el.dataset.role;
      delete el.dataset.element;
    });
    return;
  }
  const foes = (state.battle.units || [])
    .filter((u) => (u.side | 0) === 1 && !String(unitTemplateId(u) || "").includes("empty_lane"))
    .sort((a, b) => (a.lane | 0) - (b.lane | 0));

  // Center boss slot gets the boss/front-or-highest-HP enemy; remaining foes fill add1 & add2.
  let bossUnit =
    foes.find((u) => /boss|pitboss/i.test(`${u.id || ""} ${unitTemplateId(u) || ""}`)) ||
    foes.slice().sort((a, b) => (b.maxHp || 0) - (a.maxHp || 0))[0] ||
    null;
  const adds = foes.filter((u) => u !== bossUnit);
  const mapping = [
    [add1, adds[0] || null],
    [bossWrap, bossUnit],
    [add2, adds[1] || null],
  ];

  for (const [el, u] of mapping) {
    if (!el) continue;
    if (!u) {
      el.hidden = true;
      el.classList.add("hidden");
      delete el.dataset.unitId;
      delete el.dataset.role;
      delete el.dataset.element;
      continue;
    }
    el.hidden = false;
    el.classList.remove("hidden");
    const hpEl = el.querySelector(".raid-foe-hp");
    const hpBar = el.querySelector(".mf-bar--hp i");
    const shBar = el.querySelector(".mf-bar--shield i");
    const hp = Math.max(0, Number(u.hp) || 0);
    const maxHp = Math.max(1, Number(u.maxHp) || hp || 1);
    const sh = Math.max(0, Number(u.shield) || 0);
    if (hpEl) hpEl.textContent = sh > 0 ? `${hp} / ${maxHp} +${sh}` : `${hp} / ${maxHp}`;
    if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)))}%`;
    if (shBar) shBar.style.width = `${Math.max(0, Math.min(100, Math.round((sh / maxHp) * 100)))}%`;
    const img = el.querySelector("img");
    if (img) img.classList.toggle("mf-unit-dim", !u.alive);
    decorateBattleUnitIdle(el, u, u.lane ?? 0);
  }

  if (bossUnit) {
    const hp = Math.max(0, Number(bossUnit.hp) || 0);
    const maxHp = Math.max(1, Number(bossUnit.maxHp) || hp || 1);
    const bossHpTxt = root.querySelector("[data-raid-battle-boss-hp]");
    if (bossHpTxt) bossHpTxt.textContent = `${hp} / ${maxHp}`;
    const bar = root.querySelector("[data-raid-battle-boss-bar]");
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)))}%`;
  }
}

/** Map live wing units by templateId (raid sim is still 3v3 stub). */
function raidLiveUnitsByTemplate() {
  const map = new Map();
  if (!(state.battle && !state.battle.result && state.battleMode === "boss")) return map;
  for (const u of state.battle.units || []) {
    if (u.side !== 0) continue;
    const tid = unitTemplateId(u);
    if (tid && !map.has(tid)) map.set(tid, u);
  }
  return map;
}

/** Preview/live unit for a legion slot — HP/shield from battle when this cat is in the wing. */
function raidSlotBattleUnit(slot, liveByTemplate) {
  const live = slot?.templateId ? liveByTemplate.get(slot.templateId) : null;
  if (live) return live;
  return {
    id: `raid_${slot.row}_${slot.col}`,
    side: 0,
    role: slot.role,
    alive: true,
    hp: 100,
    maxHp: 100,
    shield: 0,
    statuses: [],
    lane: slot.row,
    templateId: slot.templateId,
  };
}

/** One legion cutout: no card plate — sprite + name/HP + shield bar when buffed (shared vitals). */
function raidUnitCutoutEl(slot, u) {
  const el = document.createElement("div");
  const role = u.role || slot.role || "";
  el.className = `raid-unit mf-battle-unit--cutout${u.alive ? "" : " mf-unit-dead"}`;
  el.dataset.role = role;
  el.dataset.row = String(slot.row);
  el.dataset.col = String(slot.col);
  el.dataset.sub = slot.sub || "";
  el.dataset.template = slot.templateId || "";
  const art = raidBattleCatArt(slot.templateId);
  const name =
    slot.name_ru ||
    catSheetName({ templateId: slot.templateId, catId: u.id }) ||
    role;
  const cutout = art
    ? spriteFaceHtml(
        `<img alt="" src="${art}" class="mf-battle-cutout${u.alive ? "" : " mf-unit-dim"}" decoding="async" loading="lazy"/>`,
        { artSrc: art, desiredFace: "right" },
      )
    : "";
  el.innerHTML = `<figure class="mf-unit-frame">${cutout}<div class="mf-status-row" hidden></div><div class="mf-fatality" hidden><span></span></div></figure>${unitVitalsFooterHtml(u, { name })}`;
  paintCombatUnitCard(el, u);
  decorateBattleUnitIdle(el, u, slot.col | 0);
  return el;
}

/** 4×3 cutout grid: rear → ranged → melee → front tanks. */
function paintRaidLegionCutouts(root) {
  const board = root?.querySelector?.("[data-raid-battle-board]");
  if (!board) return;
  const cols = [
    { row: 3, head: "РЯД 4: САППОРТ", headClass: "is-support" },
    { row: 2, head: "РЯД 3: МАГИ/ЛУК", headClass: "is-ranged" },
    { row: 1, head: "РЯД 2: ШТУРМ", headClass: "is-melee" },
    { row: 0, head: "РЯД 1: ТАНКИ", headClass: "is-tank" },
  ];
  const liveByTemplate = raidLiveUnitsByTemplate();
  const liveAllies =
    state.battle && !state.battle.result && state.battleMode === "boss"
      ? (state.battle.units || []).filter((u) => (u.side | 0) === 0)
      : [];
  const usedLiveIds = new Set();
  const roleRow = (r) => {
    const k = String(r || "").toLowerCase();
    if (k === "tank") return 0;
    if (k === "fighter" || k === "assassin") return 1;
    if (k === "mage" || k === "ranger") return 2;
    return 3;
  };
  board.replaceChildren();
  board.classList.add("raid-legion-board");
  for (const col of cols) {
    const colEl = document.createElement("div");
    colEl.className = "raid-hero-col";
    colEl.dataset.raidColRow = String(col.row);
    const head = document.createElement("div");
    head.className = `raid-hero-col-head ${col.headClass}`;
    head.textContent = col.head;
    colEl.appendChild(head);
    for (let slotCol = 0; slotCol < 3; slotCol += 1) {
      const s = state.raidLegion.find((x) => x.row === col.row && x.col === slotCol);
      if (!s?.filled) {
        const fallbackLive = liveAllies.find((u) => !usedLiveIds.has(u.id) && roleRow(u.role) === col.row) || null;
        if (fallbackLive) {
          usedLiveIds.add(fallbackLive.id);
          const syntheticSlot = {
            row: col.row,
            col: slotCol,
            role: fallbackLive.role || "fighter",
            templateId: unitTemplateId(fallbackLive),
            sub: "",
          };
          colEl.appendChild(raidUnitCutoutEl(syntheticSlot, fallbackLive));
          continue;
        }
        const empty = document.createElement("div");
        empty.className = "raid-unit is-empty";
        empty.dataset.row = String(col.row);
        empty.dataset.col = String(slotCol);
        empty.textContent = "пусто";
        colEl.appendChild(empty);
        continue;
      }
      let liveU = s.templateId ? liveByTemplate.get(s.templateId) : null;
      if (liveU && usedLiveIds.has(liveU.id)) liveU = null;
      if (!liveU && liveAllies.length) {
        liveU = liveAllies.find((u) => !usedLiveIds.has(u.id) && u.role === s.role) || null;
      }
      if (liveU) usedLiveIds.add(liveU.id);
      colEl.appendChild(raidUnitCutoutEl(s, liveU || raidSlotBattleUnit(s, new Map())));
    }
    board.appendChild(colEl);
  }
}

/** Preview plates when raid fight is not live yet (same tray chrome as PvP / practice). */
const RAID_PREVIEW_HAND = [
  { cardId: "shop_tank_fire_muzzle", title: "Каменный оскал", cost: 1 },
  { cardId: "shop_fighter_fire_muzzle", title: "Огненный укус", cost: 1 },
  { cardId: "shop_assassin_fire_tail", title: "Двойной хлыст", cost: 1 },
  { cardId: "shop_mage_fire_muzzle", title: "Огненный круг", cost: 2 },
  { cardId: "shop_ranger_fire_muzzle", title: "Град стрел", cost: 1 },
  { cardId: "shop_support_water_back", title: "Прилив силы", cost: 2 },
];

/** Shared D-052 tray: attack hand + right act (AP · end turn · auto · pots). */
function paintRaidFightTray(snap) {
  const hand = $("rbHand");
  const endBtn = $("raidEndTurnBtn");
  const sub = $("rbEndSub");
  const apNum = $("rbApNum");
  const apMax = $("rbApMax");
  const apPips = $("rbApPips");
  const live = !!(state.battle && !state.battle.result && state.battleMode === "boss");
  const voting = !!state.raidPathVoteOpen;
  const diff = live ? state.battle : null;
  const mine = !!(diff && diff.active === 0 && !diff.result);
  if (diff) pruneHandSelection(diff);

  if (hand) {
    hand.classList.add("mf-attack-hand", "pv-hand");
    hand.innerHTML = "";
    if (live && diff) {
      const liveCards = sortHandByVisualLanes(diff.hand || [], diff.units || []);
      if (!mine && !diff.result) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mf-atk-card mf-atk-card--text pf-card";
        b.disabled = true;
        b.innerHTML = `<b class="mf-atk-card__meta">Обложка</b><span class="mf-atk-card__sub">ход противника</span>`;
        hand.appendChild(b);
      } else if (!liveCards.length) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mf-atk-card mf-atk-card--text pf-card";
        b.disabled = true;
        b.innerHTML = `<b class="mf-atk-card__meta">Колода</b><span class="mf-atk-card__sub">ждёт раздачу</span>`;
        hand.appendChild(b);
      } else {
        for (const c of liveCards) {
          hand.appendChild(makeAttackHandButton(c, diff, "mf-atk-card"));
        }
      }
    } else {
      for (const c of RAID_PREVIEW_HAND) {
        const art = attackCardArtUrl(c.cardId);
        const b = document.createElement("button");
        b.type = "button";
        b.className = art
          ? "mf-atk-card mf-atk-card--art pf-card pf-card-art"
          : "mf-atk-card mf-atk-card--text pf-card";
        b.disabled = true;
        b.title = `${c.title} · ${c.cost} AP · превью строя`;
        if (art) {
          b.innerHTML = `<img alt="${c.title}" src="${art}" draggable="false"/><b class="mf-atk-card__meta">${c.title}</b><span class="mf-atk-card__sub">${c.cost} AP</span>`;
        } else {
          b.innerHTML = `<b class="mf-atk-card__meta">${c.title}</b><span class="mf-atk-card__sub">${c.cost} AP</span>`;
        }
        hand.appendChild(b);
      }
    }
  }

  const energy = live ? (diff.p1?.energy ?? 0) : 3;
  const reserved = live && mine ? handSelectionReservedAp() : 0;
  const shown = Math.max(0, energy - reserved);
  const energyCap = live ? Math.max(energyTurnCap(diff.turn, true), energy) : 3;
  if (apNum) apNum.textContent = String(shown);
  if (apMax) apMax.textContent = String(energyCap);
  if (apPips) {
    apPips.innerHTML = Array.from({ length: energyCap }, (_, i) =>
      `<i class="${i < shown ? "is-on" : ""}"></i>`,
    ).join("");
  }

  if (endBtn) {
    const label = endBtn.querySelector(".pv-end-label");
    if (label) {
      label.textContent = voting ? "ГОЛОСОВАНИЕ" : live ? "ЗАВЕРШИТЬ ХОД" : "В БОЙ";
    }
    if (sub) {
      if (voting) sub.textContent = "Выберите короткий или длинный путь";
      else if (live) sub.textContent = mine ? handSelectionCommitLabel(true) : "бот…";
      else if (state.raidPathLocked) {
        const nodeN = ((snap?.nodeIndex | 0) + 1) || 1;
        sub.textContent = `Строй 12 · узел ${nodeN}`;
      } else sub.textContent = "Входной отряд · путь после победы";
    }
    endBtn.disabled =
      voting ||
      (live &&
        (!diff.canEndTurn ||
          !!diff.result ||
          diff.active !== 0 ||
          state.oppThrowPlaying ||
          state.actionBusy ||
          state.turnCommitPlaying ||
          state.pvpAutoBattle));
    endBtn.classList.toggle("opacity-50", !!endBtn.disabled);
  }

  const autoBtn = $("rbAutoBattle");
  if (autoBtn) {
    autoBtn.disabled = !live || !!diff?.result || state.oppThrowPlaying;
    autoBtn.setAttribute("aria-pressed", state.pvpAutoBattle ? "true" : "false");
    autoBtn.classList.toggle("is-on", !!state.pvpAutoBattle);
    const st = $("rbAutoStatus");
    if (st) st.textContent = state.pvpAutoBattle ? "ВКЛ" : "ВЫКЛ";
  }
  if (live) {
    if (!state.pvpFightPots) resetPvpFightPots();
    const pots = state.pvpFightPots || {};
    const qtyIds = { heal: "rbPotHealQty", energy: "rbPotEnergyQty", cleanse: "rbPotCleanseQty" };
    for (const key of Object.keys(qtyIds)) {
      const el = $(qtyIds[key]);
      if (el) el.textContent = String(pots[key] ?? 0);
    }
  }
}

function renderBossFirst() {
  const box = $("bossFirstPanel");
  if (!box) return;
  box.innerHTML = "";
  const waves = state.bossFirst?.waves || [
    { wave: 1, stageId: "boss_first_w1", theme: "wave_small_6" },
    { wave: 2, stageId: "boss_first_w2", theme: "wave_pets_10" },
    { wave: 3, stageId: "boss_first_w3", theme: "wave_boss_plus_4" },
  ];
  const hints = ["~6 мелких", "~10 питомцев", "босс + 4"];
  waves.forEach((w, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mission-fight";
    b.textContent = `${t("boss.first.wave", "Волна")} ${w.wave}: ${hints[i] || w.theme}`;
    b.addEventListener("click", () => {
      state.selectedStageId = w.stageId;
      state.battleMode = "boss";
      state.bossWaveIndex = i;
      startYard(false);
    });
    box.appendChild(b);
  });
}

function renderRaidFormationEditor() {
  ensureRaidLegion();
  $("formEyebrow").textContent = t("raid.form.eyebrow", "Рейд · легион 12");
  $("formTitle").textContent = t("raid.form.title", "Строй легиона 4×3");
  $("formLead").textContent = t(
    "raid.form.lead",
    "Тыл саппорты → даль (маги/лучники) → мили (убийцы/воины) → фронт танки (2 агр + 1 пробитие).",
  );
  const lanes = $("formationLanes");
  if (!lanes) return;
  const v = validateRaidComposition();
  const artFor = (tid) =>
    (typeof CAT_HERO_ART !== "undefined" && CAT_HERO_ART[tid]) ||
    `/stitch-assets/cat-heroes/tank-fire.webp?v=cel14`;
  lanes.innerHTML = "";
  const tip = document.createElement("p");
  tip.className = "meta formation-tip";
  tip.id = "formationRoleTip";
  tip.textContent = v.ok
    ? `Состав OK · ${RAID_PARTY_SIZE}/12 · ход ${formatBattleTimer(battleTurnTimerSec())}`
    : `Нужно: 3T (2 агр+1 пробитие), 3S (2 хил+1 бафф), 6 DPS · сейчас T${v.counts.tank}/S${v.counts.support}/D${v.counts.dps}`;
  lanes.appendChild(tip);
  const board = document.createElement("div");
  board.className = "raid-form-board";
  board.innerHTML = [...RAID_FORMATION_ROWS]
    .map((rowDef) => {
      const slots = [0, 1, 2]
        .map((col) => {
          const s = state.raidLegion.find((x) => x.row === rowDef.row && x.col === col);
          const filled = !!s?.filled;
          return `<button type="button" class="raid-form-slot${filled ? " is-on" : ""}" data-raid-form-row="${rowDef.row}" data-raid-form-col="${col}">
            ${
              filled
                ? `<img alt="" src="${artFor(s.templateId)}"/><b>${s.name_ru}</b><em>${s.sub}</em>`
                : `<span class="material-symbols-outlined">add</span><em>${rowDef.label_ru}</em>`
            }
          </button>`;
        })
        .join("");
      return `<div class="raid-form-row"><div class="raid-form-row-label">${rowDef.label_ru}</div><div class="raid-form-row-slots">${slots}</div></div>`;
    })
    .join("");
  lanes.appendChild(board);
  const actions = document.createElement("div");
  actions.className = "raid-form-actions";
  actions.innerHTML = `
    <button type="button" class="wire-btn" data-raid-form-fill="12">Заполнить 12 (канон)</button>
    <button type="button" class="wire-btn" data-raid-form-fill="0">Очистить</button>
    <button type="button" class="wire-btn" data-hud-action="raid-form-back">К лобби рейда</button>
    <button type="button" class="wire-btn primary" data-hud-action="raid-form-go"${v.ok ? "" : " disabled"}>К доске боя</button>
  `;
  lanes.appendChild(actions);
  if (!lanes.dataset.raidFormBound) {
    lanes.dataset.raidFormBound = "1";
    lanes.addEventListener("click", (ev) => {
      const fill = ev.target.closest("[data-raid-form-fill]");
      if (fill) {
        fillRaidLegionSlots(Number(fill.getAttribute("data-raid-form-fill")) || 0);
        renderRaidFormationEditor();
        return;
      }
      if (ev.target.closest("[data-hud-action='raid-form-back']")) {
        state.formationMode = "";
        navigate("boss_raid", { primary: "combat" });
        return;
      }
      if (ev.target.closest("[data-hud-action='raid-form-go']")) {
        viewRaidFight({ autoPlay: false });
        return;
      }
      const slot = ev.target.closest("[data-raid-form-row]");
      if (!slot) return;
      const row = Number(slot.getAttribute("data-raid-form-row"));
      const col = Number(slot.getAttribute("data-raid-form-col"));
      const full = buildRaidLegionRoster();
      const proto = full.find((x) => x.row === row && x.col === col);
      const cur = state.raidLegion.find((x) => x.row === row && x.col === col);
      if (!proto || !cur) return;
      Object.assign(cur, proto, { filled: !cur.filled });
      state.raidLegionCount = state.raidLegion.filter((s) => s.filled).length;
      renderRaidFormationEditor();
    });
  }
  const tray = $("formationPotions");
  if (tray) {
    tray.innerHTML = `<p class="meta">Рейд: зелья легиона · Soon. Таймер хода ${formatBattleTimer(battleTurnTimerSec())}.</p>`;
  }
}

function renderFormation() {
  if (state.formationMode === "raid" || state.battleMode === "boss") {
    renderRaidFormationEditor();
    return;
  }
  $("formEyebrow").textContent = t("hub.tab.formation", "Расстановка");
  $("formTitle").textContent = t("formation.title", "Строй отряда 3v3");
  $("formLead").textContent = t(
    "formation.lead",
    "Авангард → Центр → Тыл. Не ставь саппорта/стрелка/мага вперёд — фронт для танка (и мили).",
  );
  const lanes = $("formationLanes");
  if (!lanes) return;
  lanes.innerHTML = "";
  delete lanes.dataset.raidFormBound;
  const tip = document.createElement("p");
  tip.className = "meta formation-tip";
  tip.id = "formationRoleTip";
  tip.textContent = t(
    "formation.tip.roles",
    "Подсказка: саппорт и стрелок бьют с любого ряда — береги их в тылу.",
  );
  lanes.appendChild(tip);
  const labels = [
    t("formation.lane.vanguard", "Авангард"),
    t("formation.lane.center", "Центр"),
    t("formation.lane.rear", "Тыл"),
  ];
  STARTERS.forEach((id, i) => {
    const m = starterMeta(id);
    const d = document.createElement("div");
    d.className = "lane-card";
    const art = catHeroArt(id);
    d.innerHTML = `
      <div class="lane-label">${labels[i]}</div>
      <div class="formation-doll">
        ${art ? `<img alt="" class="formation-doll-art" src="${art}"/>` : ""}
      </div>
      <h3>${id}</h3>
      <div class="meta">${m.role} · ${m.element}</div>
    `;
    lanes.appendChild(d);
  });
  const tray = $("formationPotions");
  tray.innerHTML = "";
  // A4: potions not playable in Phase 1 sim — show inventory as Soon, do not promise in-fight use.
  const note = document.createElement("p");
  note.className = "text-xs text-on-surface-variant mb-1";
  note.textContent = t(
    "formation.potions.soon",
    "Боевые зелья · Soon (каталог есть; play в бою — следующая фаза)",
  );
  tray.appendChild(note);
  for (const pid of state.ownedPotions) {
    const def = POTIONS.find((p) => p.id === pid);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "potion-chip";
    chip.textContent = `${t(def?.nameKey || pid, pid)} · Soon`;
    chip.addEventListener("click", () =>
      showGateTip(t("formation.potions.gate", "Зелья в бою ещё не подключены (Phase 1)")),
    );
    tray.appendChild(chip);
  }
  if (!state.ownedPotions.length) {
    const empty = document.createElement("span");
    empty.textContent = t("formation.no_potions", "Нет зелий — рынок у крафтеров");
    tray.appendChild(empty);
  }
}

const SHOP_CAT_ACTIVE =
  "shop-cat-btn w-full flex items-center justify-between px-space-sm py-2 rounded-lg bg-primary-container text-on-primary-container font-bold shadow-[0_0_10px_rgba(217,155,38,0.25)] transition-all text-left";
const SHOP_CAT_IDLE =
  "shop-cat-btn w-full flex items-center justify-between px-space-sm py-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all text-left";

/** @type {Map<string, {sku:string,name:string,blurb:string,price:number,currency:string,qty:number,art:string}>} */
const shopCart = new Map();

function shopParsePrice(el) {
  if (!el) return 0;
  const raw = el.getAttribute?.("data-price") ?? el.dataset?.price ?? "0";
  return Number(String(raw).replace(/[^\d.]/g, "")) || 0;
}

function sortShopSectionCards(section) {
  if (!section) return;
  const id = section.getAttribute("data-shop-section") || "";
  // Featured / pass keep authored order.
  if (id === "featured" || id === "pass") return;
  const grids = section.querySelectorAll(".shop-offers-grid, .grid, .shop-section-body");
  for (const grid of grids) {
    const cards = [...grid.children].filter((n) => n.matches?.("article[data-sku], article[data-price]"));
    if (cards.length < 2) continue;
    cards.sort((a, b) => {
      const pa = shopParsePrice(a);
      const pb = shopParsePrice(b);
      if (pa !== pb) return pa - pb;
      const na = (a.querySelector(".font-label-md, .font-label-lg, h2, h3")?.textContent || "").trim();
      const nb = (b.querySelector(".font-label-md, .font-label-lg, h2, h3")?.textContent || "").trim();
      return na.localeCompare(nb, "ru");
    });
    for (const card of cards) grid.appendChild(card);
  }
}

function shopCardTitle(card) {
  return (
    card?.querySelector("h2, h3, .font-label-lg, .font-label-md")?.textContent ||
    card?.getAttribute("data-sku") ||
    ""
  ).trim();
}

function shopCardBlurb(card) {
  return (card?.querySelector("p, .font-body-sm")?.textContent || "").trim();
}

function shopCardArt(card) {
  const img = card?.querySelector("img");
  return img?.getAttribute("src") || img?.getAttribute("data-mf-src") || "";
}

function shopAddToCart(card) {
  if (!card) return;
  const sku = card.getAttribute("data-sku") || "";
  if (!sku) return;
  const price = shopParsePrice(card);
  const currency = card.getAttribute("data-currency") || "yarn";
  const prev = shopCart.get(sku);
  const qty = Math.min(99, (prev?.qty || 0) + 1);
  shopCart.set(sku, {
    sku,
    name: shopCardTitle(card) || sku,
    blurb: shopCardBlurb(card),
    price,
    currency,
    qty,
    art: shopCardArt(card) || prev?.art || "",
  });
  renderShopCart();
  toast(state.locale === "ru" ? `В корзине: ${shopCardTitle(card) || sku}` : `Cart: ${sku}`);
}

function shopCartSetQty(sku, qty) {
  const row = shopCart.get(sku);
  if (!row) return;
  const next = Math.max(0, Math.min(99, Math.floor(Number(qty) || 0)));
  if (!next) shopCart.delete(sku);
  else {
    row.qty = next;
    shopCart.set(sku, row);
  }
  renderShopCart();
}

function shopCartClear() {
  shopCart.clear();
  renderShopCart();
}

function renderShopCart() {
  const list = $("shop-cart-list");
  const countEl = $("shop-cart-count");
  const yarnEl = $("shop-cart-total-yarn");
  const iapEl = $("shop-cart-total-iap");
  if (!list) return;
  const rows = [...shopCart.values()];
  let yarn = 0;
  let iap = 0;
  let count = 0;
  for (const row of rows) {
    count += row.qty;
    if (row.currency === "iap") iap += row.price * row.qty;
    else yarn += row.price * row.qty;
  }
  if (countEl) countEl.textContent = state.locale === "ru" ? `В корзине: ${count}` : `Cart: ${count}`;
  if (yarnEl) yarnEl.textContent = String(yarn);
  if (iapEl) iapEl.textContent = String(iap);
  if (!rows.length) {
    list.innerHTML =
      '<div id="shop-cart-empty" class="text-[11px] text-on-surface-variant text-center py-6 px-2">Корзина пуста — добавьте товары из витрины.</div>';
    return;
  }
  list.innerHTML = rows
    .map((row) => {
      const art = row.art
        ? `<img alt="${row.name}" class="w-full h-full object-cover" decoding="async" src="${row.art}">`
        : `<span class="material-symbols-outlined text-outline text-[20px] absolute inset-0 m-auto w-fit h-fit">shopping_bag</span>`;
      const curIcon = row.currency === "iap" ? "diamond" : "diamond";
      const priceLabel = row.currency === "iap" ? `${row.price} ₽` : String(row.price);
      return `<div class="bg-surface-container p-2 rounded-xl flex items-center justify-between gap-2 shadow-inner border border-outline-variant/20" data-cart-sku="${row.sku}">
<div class="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-surface-container-lowest border border-outline-variant/40 relative flex items-center justify-center">${art}</div>
<div class="flex-1 min-w-0">
<h4 class="font-headline-md text-[13px] text-on-surface truncate font-bold leading-tight">${row.name}</h4>
<p class="font-body-sm text-[10px] text-on-surface-variant truncate">${row.blurb || ""}</p>
<div class="text-primary-fixed font-bold font-stat-numeral text-label-sm flex items-center gap-1 mt-0.5">
<span class="material-symbols-outlined text-[14px] text-primary-fixed-dim">${curIcon}</span> ${priceLabel}
</div>
</div>
<div class="flex items-center gap-1.5 bg-surface-container-lowest p-1 rounded-lg shrink-0">
<button type="button" class="shop-cart-qty w-5 h-5 rounded bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-on-surface" data-delta="-1">−</button>
<span class="font-stat-numeral text-label-sm px-1">${row.qty}</span>
<button type="button" class="shop-cart-qty w-5 h-5 rounded bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-on-surface" data-delta="1">+</button>
</div>
</div>`;
    })
    .join("");
}

function shopCheckoutCart() {
  if (!shopCart.size) {
    toast(state.locale === "ru" ? "Корзина пуста" : "Cart empty");
    return;
  }
  const root = $("viewShop");
  const entries = [...shopCart.values()];
  let ok = 0;
  for (const row of entries) {
    for (let i = 0; i < row.qty; i++) {
      const card = root?.querySelector(`article[data-sku="${row.sku}"]`);
      if (purchaseShopSku(row.sku, row.price, card || undefined)) ok += 1;
      else break;
    }
  }
  shopCartClear();
  hydrateShopOfferUi(root);
  if (ok) toast(state.locale === "ru" ? `Куплено позиций: ${ok}` : `Bought ×${ok}`);
}

function updateShopCartBar() {
  renderShopCart();
}

function setShopCurrencyFilter(cur) {
  const root = $("viewShop");
  if (!root) return;
  const active = cur || root.dataset.shopCurrency || "all";
  root.dataset.shopCurrency = active;
  for (const btn of root.querySelectorAll("[data-shop-currency]")) {
    const on = btn.getAttribute("data-shop-currency") === active;
    btn.className = on
      ? "shop-currency-btn px-2.5 py-1 rounded-lg text-label-sm font-bold bg-primary-container text-on-primary-container shadow-inner"
      : "shop-currency-btn px-2.5 py-1 rounded-lg text-label-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-all";
  }
  const section = root.querySelector("[data-shop-section]:not([hidden])");
  if (!section) return;
  for (const card of section.querySelectorAll("article[data-sku]")) {
    const c = card.getAttribute("data-currency") || "yarn";
    card.hidden = active !== "all" && c !== active;
  }
}

const SHOP_ARMOR_SET_META = {
  grey: { name: "Серый сет Льва", rank: "R1", price: 150, blurb: "Common · стартовый комплект", thumb: "/gear-sets/thumbs/grey-armor.png" },
  green: { name: "Зелёный сет Рыси", rank: "R2", price: 320, blurb: "Rare · листва и скорость", thumb: "/gear-sets/thumbs/green-armor.png" },
  blue: { name: "Синий сет Короны", rank: "R3", price: 480, blurb: "Rare · королевский синий", thumb: "/gear-sets/thumbs/blue-armor.png" },
  yellow: { name: "Жёлтый сет Солнца", rank: "R4", price: 720, blurb: "Epic · маг / солнце", thumb: "/gear-sets/thumbs/yellow-armor.png" },
  purple: { name: "Фиолетовый сет Пантеры", rank: "R5", price: 980, blurb: "Epic · ассасин / крит", thumb: "/gear-sets/thumbs/purple-armor.png" },
  red: { name: "Красный сет Дракона", rank: "R6", price: 1450, blurb: "Legendary · боец / танк", thumb: "/gear-sets/thumbs/red-armor.png" },
  solar: { name: "Солнечный сет Пламени", rank: "R7", price: 2100, blurb: "Legendary · R7", thumb: "/gear-sets/thumbs/solar-armor.png" },
  or: { name: "Мифик сет OR", rank: "R8", price: 3200, blurb: "Mythic · финал сезона", thumb: "/gear-sets/thumbs/or-armor.png" },
};

const SHOP_HERO_PRICE = {
  tank: 80,
  fighter: 90,
  assassin: 90,
  ranger: 85,
  mage: 92,
  support: 88,
};

function yarnBalance() {
  if (state.profile && Number.isFinite(state.profile.yarn)) return Number(state.profile.yarn) || 0;
  return Number(state.wallet?.gems) || 0;
}

function syncShopYarnUi() {
  const y = yarnBalance();
  const el = $("yarn-balance");
  if (el) el.textContent = String(y);
  const nav = $("navGems") || $("curGems");
  if (nav) nav.textContent = String(y);
}

function spendYarn(amount) {
  const cost = Math.max(0, Math.floor(Number(amount) || 0));
  if (!cost) return true;
  const have = yarnBalance();
  if (have < cost) {
    toast(state.locale === "ru" ? `Недостаточно пряжи (нужно ${cost})` : `Need ${cost} yarn`);
    return false;
  }
  const next = have - cost;
  if (state.profile) state.profile.yarn = next;
  state.wallet.gems = next;
  renderCurrency();
  syncShopYarnUi();
  return true;
}

function fishBalance() {
  if (state.profile && Number.isFinite(state.profile.fish)) return Number(state.profile.fish) || 0;
  return Number(state.wallet?.gold) || 0;
}

/** Soft currency spend — player-facing «рыбки» (= profile.fish / wallet.gold). */
function spendFish(amount) {
  const cost = Math.max(0, Math.floor(Number(amount) || 0));
  if (!cost) return true;
  const have = fishBalance();
  if (have < cost) {
    toast(state.locale === "ru" ? `Недостаточно рыбок (нужно ${cost})` : `Need ${cost} fish`);
    return false;
  }
  const next = have - cost;
  if (state.profile) state.profile.fish = next;
  if (state.wallet) state.wallet.gold = next;
  renderCurrency();
  syncOriginTopbar();
  return true;
}

function grantShopHero(templateId, { silent = false } = {}) {
  if (!state.profile) {
    if (!silent) toast(state.locale === "ru" ? "Нет профиля" : "No profile");
    return false;
  }
  if (!HERO_CHEST_POOL.includes(templateId)) {
    if (!silent) toast(state.locale === "ru" ? "Неизвестный герой" : "Unknown hero");
    return false;
  }
  const owned = (state.profile.cats || []).some((c) => c.templateId === templateId);
  if (owned) {
    if (!silent) toast(state.locale === "ru" ? "Герой уже куплен" : "Hero already owned");
    return false;
  }
  const parts = String(templateId).split("_");
  const role = parts[1] || "fighter";
  const element = parts[2] || "fire";
  const cat = {
    catId: `${state.profile.userId || "local"}_shop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    templateId,
    role,
    element,
    level: 1,
    rarity: "common",
    origin: "shop",
    pendantId: "",
    bowByPart: {},
  };
  if (!Array.isArray(state.profile.cats)) state.profile.cats = [];
  state.profile.cats.push(cat);
  const mapPve = equipMapForLane("pve");
  const mapPvp = equipMapForLane("pvp");
  mapPve[cat.catId] = emptyEquipSlots();
  mapPvp[cat.catId] = emptyEquipSlots();
  syncEquippedAlias();
  if (!silent) {
    toast(
      state.locale === "ru"
        ? `Куплено: ${catSheetName(cat)} (${CAT_ROLE_RU[role] || role})`
        : `Bought: ${catSheetName(cat)}`,
    );
  }
  return true;
}

/** Shop chests sell a PvP piece. PvE armor stays dungeon/raid drop only. */
function grantShopPvpPiece(setId) {
  const slots = ["helm", "armor", "cloak", "belt", "boots", "ring"];
  const pool = (state.gearCatalog || []).filter(
    (g) => g.lane === "pvp" && g.set === setId && slots.includes(g.slot),
  );
  if (!pool.length) {
    toast(state.locale === "ru" ? `PvP «${setId}» нет в каталоге` : `PvP ${setId} missing`);
    return null;
  }
  const piece = pool[Math.floor(Math.random() * pool.length)];
  piece.qty = Math.min(GEAR_HERO_STOCK, Number(piece.qty || 0) + 1);
  persistGearStub();
  toast(state.locale === "ru" ? `PvP: ${piece.name}` : `PvP: ${piece.name}`);
  return piece;
}

function grantShopArmorSet(setId) {
  const sid = String(setId || "").replace(/^set_/, "").replace(/^pvp_set_/, "");
  const pieces = (state.gearCatalog || []).filter(
    (g) =>
      g.lane === "pvp" &&
      g.set === sid &&
      ["helm", "armor", "cloak", "belt", "boots", "ring"].includes(g.slot),
  );
  if (!pieces.length) {
    toast(state.locale === "ru" ? `Сет «${sid}» не найден` : `Set ${sid} missing`);
    return false;
  }
  for (const p of pieces) p.qty = Math.min(GEAR_HERO_STOCK, Number(p.qty || 0) + 1);
  persistGearStub();
  const label = SHOP_ARMOR_SET_META[sid]?.name || HOME_SET_RU[sid]?.name || sid;
  toast(state.locale === "ru" ? `Куплено: ${label} (${pieces.length} частей)` : `Bought set ${label}`);
  return true;
}

function grantShopWeapon(sku) {
  const id = String(sku || "");
  let item = (state.gearCatalog || []).find((g) => g.id === id);
  if (!item) item = (state.gearCatalog || []).find((g) => g.id === `pvp_${id}` || g.id === `pve_${id}`);
  if (!item) {
    toast(state.locale === "ru" ? "Оружие не найдено в каталоге" : "Weapon not in catalog");
    return false;
  }
  item.qty = Math.min(GEAR_HERO_STOCK, Number(item.qty || 0) + 1);
  persistGearStub();
  toast(state.locale === "ru" ? `Куплено: ${item.name || id}` : `Bought: ${item.name || id}`);
  return true;
}

function grantShopMatBySku(sku, qty = 1) {
  let mat = barnMatAdd(sku, qty);
  if (!mat) {
    ensureBarnMats();
    mat = {
      id: sku,
      name: sku,
      kind: "consumable",
      rarity: "rare",
      qty: Math.max(1, Number(qty) || 1),
      tag: "Магазин",
      desc: "Куплено в лавке",
      iconSrc: "/stitch-assets/kb-v3/items/item-1.webp",
    };
    state.barnMats.push(mat);
    persistGearStub();
  }
  toast(state.locale === "ru" ? `Куплено: ${mat.name || sku} ×${qty}` : `Bought: ${sku} ×${qty}`);
  return true;
}

function purchaseShopSku(sku, price, card) {
  const id = String(sku || "");
  const cost = shopParsePrice(card) || Number(price) || 0;

  if (id === "pass_buy") {
    if (state.passOwned && state.passSetGranted) {
      buyBattlePass();
      return true;
    }
    if (!spendYarn(cost || 499)) return false;
    return buyBattlePass();
  }
  if (id === "pass_levels_5") {
    if (!spendYarn(cost || 120)) return false;
    state.passLevel = Math.min(PASS_SEASON_DAYS, (state.passLevel || 1) + 5);
    persistPassStub();
    toast(state.locale === "ru" ? "+5 уровней пасса" : "+5 pass levels");
    renderPass();
    return true;
  }
  if (id.startsWith("shop_") && HERO_CHEST_POOL.includes(id)) {
    if ((state.profile?.cats || []).some((c) => c.templateId === id)) {
      toast(state.locale === "ru" ? "Герой уже куплен" : "Already owned");
      return false;
    }
    if (!spendFish(cost)) return false;
    const uid = state.session?.userId || state.profile?.userId;
    if (isMvpBeta() && uid) {
      api("/api/dev/shop/buy-cat", {
        method: "POST",
        body: JSON.stringify({ userId: uid, templateId: id, currency: "yarn", price: cost || 299 }),
      })
        .then(() => syncMvpStateFromServer())
        .catch(() => {});
    }
    return grantShopHero(id);
  }
  if (isMvpBeta() && (id.startsWith("chest_") || id === "gacha_jar")) {
    toast(state.locale === "ru" ? "Банки-гача отключены в MVP Beta (D-066)" : "Shop gacha disabled in MVP Beta");
    return false;
  }
  if (id.startsWith("set_") || id.startsWith("pvp_set_") || id.startsWith("armor_")) {
    const setId =
      id.startsWith("set_") ? id.slice(4) : id.startsWith("pvp_set_") ? id.slice(8) : id.includes("green") ? "green" : "grey";
    if (!spendYarn(cost || SHOP_ARMOR_SET_META[setId]?.price || 0)) return false;
    return grantShopArmorSet(setId);
  }
  if (
    /^(tank_|fighter_|assassin_|green_|yellow_|blue_|support_)/.test(id) ||
    ["tank_mace", "tank_spear", "tank_shield_large", "fighter_greatsword", "fighter_axe_a", "assassin_dagger_a", "green_bow", "green_crossbow", "yellow_staff", "yellow_wand", "blue_staff", "support_scroll"].includes(id)
  ) {
    if (!spendYarn(cost)) return false;
    return grantShopWeapon(id);
  }
  if (id === "talisman_mythic_luck" || id.startsWith("breed_")) {
    if (!spendYarn(cost)) return false;
    return grantShopMatBySku(id, 1);
  }
  if (id === "chest_common") {
    if (!spendYarn(cost || 40)) return false;
    grantShopPvpPiece("grey");
    return true;
  }
  if (id === "chest_rare") {
    if (!spendYarn(cost || 120)) return false;
    const sets = ["green", "blue"];
    grantShopPvpPiece(sets[Math.floor(Math.random() * sets.length)]);
    return true;
  }
  if (id === "seed_elements") {
    if (!spendYarn(cost || 55)) return false;
    barnMatAdd("seeds", 3);
    toast(state.locale === "ru" ? "Семя Стихий ×3 → склад" : "Element seeds ×3");
    return true;
  }
  if (id === "energy_refill") {
    if (!spendYarn(cost || 35)) return false;
    if (state.profile) state.profile.pvpTickets = 5;
    state.wallet.energy = "5/5";
    renderCurrency();
    toast(state.locale === "ru" ? "Энергия восстановлена" : "Energy refilled");
    return true;
  }
  if (id === "fish_pack_s") {
    if (!spendFish(cost || 50)) return false;
    if (state.profile) state.profile.fish = (state.profile.fish || 0) + 500;
    state.wallet.gold = (state.wallet.gold || 0) + 500;
    renderCurrency();
    syncOriginTopbar();
    toast(state.locale === "ru" ? "+500 рыбок" : "+500 fish");
    return true;
  }
  if (id === "fish_pack_m") {
    if (!spendFish(cost || 180)) return false;
    if (state.profile) state.profile.fish = (state.profile.fish || 0) + 2000;
    state.wallet.gold = (state.wallet.gold || 0) + 2000;
    renderCurrency();
    syncOriginTopbar();
    toast(state.locale === "ru" ? "+2 000 рыбок" : "+2000 fish");
    return true;
  }
  {
    const pot = ORIGIN_POTION_OFFERS.find((p) => p.id === id);
    if (pot) {
      if (!spendFish(cost || pot.price)) return false;
      const mat = barnMatAdd(pot.matId, pot.qty);
      toast(
        state.locale === "ru"
          ? `Куплено: ${pot.name}${mat ? ` · на складе ${mat.qty}` : ""}`
          : `Bought: ${pot.name}`,
      );
      return true;
    }
  }
  if (id === "rename_token") {
    if (!spendYarn(cost || 25)) return false;
    return grantShopMatBySku("rename_token", 1);
  }
  if (id === "iap_yarn_s" || id === "iap_yarn_m" || id === "iap_yarn_l" || id === "iap_yarn") {
    const add = id.endsWith("_l") ? 1200 : id.endsWith("_m") ? 400 : 120;
    const bonus = id.endsWith("_l") ? 200 : id.endsWith("_m") ? 40 : 0;
    const gained = add + bonus;
    if (state.profile) state.profile.yarn = yarnBalance() + gained;
    state.wallet.gems = yarnBalance();
    renderCurrency();
    syncShopYarnUi();
    toast(state.locale === "ru" ? `+${gained} пряжи` : `+${gained} yarn`);
    return true;
  }
  toast(state.locale === "ru" ? `SKU «${id}» пока без выдачи` : `SKU ${id} not wired`);
  return false;
}

function stripShopCartUi(root) {
  if (!root) return;
  for (const box of root.querySelectorAll(".shop-select")) {
    const label = box.closest("label");
    if (label) label.remove();
    else box.remove();
  }
  for (const el of root.querySelectorAll("#selected-count, #total-bm-price, #buy-all-btn")) {
    el.closest(".flex.items-center")?.remove();
    el.remove();
  }
}

function shopBuyBtnHtml(price) {
  return `<button type="button" class="shop-cart-add w-full h-5 rounded bg-surface-container-highest hover:bg-primary-container text-on-surface hover:text-on-primary-container font-label-sm text-[10px] font-bold transition-colors flex items-center justify-center gap-1 shrink-0 mt-1"><span class="material-symbols-outlined text-[11px]">add_shopping_cart</span> В корзину</button>`;
}

function ensureShopCardBuyButton(card) {
  if (!card || card.querySelector(".shop-cart-add, .shop-buy-btn")) return;
  if (/Куплено|owned/i.test(card.textContent || "")) return;
  const price = shopParsePrice(card);
  const existing = [...card.querySelectorAll("button")].find((b) => /Купить|Пасс|амулет|корзин/i.test(b.textContent || ""));
  if (existing) {
    existing.classList.add("shop-cart-add");
    return;
  }
  card.insertAdjacentHTML("beforeend", shopBuyBtnHtml(price));
}

function fillShopCardArt(card) {
  if (!card) return;
  const sku = card.getAttribute("data-sku") || "";
  let art = "";
  if (HERO_CHEST_POOL.includes(sku)) art = catHeroThumb(sku) || catHeroArt(sku) || "";
  else if (sku.startsWith("set_")) {
    const sid = sku.slice(4);
    art = SHOP_ARMOR_SET_META[sid]?.thumb || `/gear-sets/thumbs/${sid}-armor.png`;
  } else {
    const gear = (state.gearCatalog || []).find((g) => g.id === sku);
    if (gear?.iconSrc) art = gear.iconSrc;
  }
  if (!art) return;
  let img = card.querySelector("img");
  if (!img) {
    const host =
      card.querySelector(".aspect-square, .relative.aspect-square, .w-16, .w-14, .w-12") ||
      card.querySelector(".rounded-lg.overflow-hidden, .rounded-xl");
    if (host) {
      host.querySelectorAll("span.material-symbols-outlined").forEach((s) => s.remove());
      host.classList.remove("flex", "items-center", "justify-center");
      img = document.createElement("img");
      img.alt = card.querySelector(".font-label-md, .font-label-lg, h2, h3")?.textContent?.trim() || sku;
      img.className = "w-full h-full object-cover object-top";
      img.decoding = "async";
      img.loading = "lazy";
      host.prepend(img);
    }
  }
  if (img) {
    img.src = art;
    img.removeAttribute("data-mf-src");
    img.classList.add("object-cover");
  }
}

const SHOP_HERO_ELEMENT_ORDER = ["fire", "water", "wind"];
const SHOP_HERO_ELEMENT_META = {
  fire: { label: "Огонь", icon: "local_fire_department", accent: "text-tertiary" },
  water: { label: "Вода", icon: "water_drop", accent: "text-secondary" },
  wind: { label: "Ветер", icon: "air", accent: "text-primary" },
};

function shopHeroCardHtml(tid) {
  const meta = starterMeta(tid) || {};
  const role = meta.role || String(tid).split("_")[1] || "";
  const el = meta.element || String(tid).split("_")[2] || "";
  const name = CAT_SHEET_NAMES[tid] || tid;
  const art = catHeroThumb(tid) || "";
  const price = SHOP_HERO_PRICE[role] || 90;
  const owned = (state.profile?.cats || []).some((c) => c.templateId === tid);
  const artHtml = art
    ? `<img alt="${name}" class="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200" decoding="async" loading="lazy" src="${art}">`
    : `<span class="material-symbols-outlined text-outline text-[22px] absolute inset-0 m-auto w-fit h-fit">pets</span>`;
  return `<article class="shop-offer market-cell group bg-surface-container hover:bg-surface-container-high rounded-lg p-1.5 flex flex-col justify-between transition-all duration-150 border border-outline-variant/20 shadow-sm" data-sku="${tid}" data-price="${price}" data-currency="yarn" data-element="${el}">
<div class="flex items-center justify-between shrink-0 mb-1">
<span class="font-label-sm text-[9px] px-1 py-0.5 rounded bg-surface-container-lowest/90 font-label-sm text-outline uppercase font-bold tracking-wider">${CAT_ROLE_RU[role] || role}</span>
<span class="font-label-sm text-[9px] text-primary">${CAT_ELEMENT_RU[el] || el}</span>
</div>
<div class="flex items-center gap-1.5 my-1 min-h-0">
<div class="w-11 h-11 rounded overflow-hidden bg-surface-container-lowest shrink-0 shadow-inner border border-outline-variant/30 relative flex items-center justify-center">${artHtml}</div>
<div class="flex-1 min-w-0">
<h3 class="font-headline-md text-[11px] text-on-surface truncate font-bold leading-tight">${name}</h3>
<p class="font-body-sm text-[9px] text-on-surface-variant truncate">${CAT_ELEMENT_RU[el] || el} · ${CAT_ROLE_RU[role] || role}</p>
<div class="flex items-center gap-1 text-primary-fixed font-bold font-stat-numeral text-[10px] mt-0.5">
<span class="material-symbols-outlined text-[12px] text-primary-fixed-dim">diamond</span> ${price}
</div>
</div>
</div>
${owned ? `<span class="font-label-sm text-[10px] text-secondary text-center py-1">Куплено</span>` : shopBuyBtnHtml(price)}
</article>`;
}

function renderShopHeroesGrid() {
  const section = $("viewShop")?.querySelector('[data-shop-section="heroes"]');
  if (!section) return;
  const body = section.querySelector(".shop-section-body");
  if (!body) return;
  const title = section.querySelector("h2");
  if (title) title.textContent = `Герои-котики · ${HERO_CHEST_POOL.length} common`;
  const sub = section.querySelector(".font-label-sm.text-outline");
  if (sub) sub.textContent = "по стихиям · огонь / вода / ветер";
  body.className = "shop-section-body shop-heroes-by-element flex flex-col gap-space-md";

  const byElement = {};
  for (const tid of HERO_CHEST_POOL) {
    const el = starterMeta(tid)?.element || String(tid).split("_")[2] || "fire";
    if (!byElement[el]) byElement[el] = [];
    byElement[el].push(tid);
  }
  const order = [
    ...SHOP_HERO_ELEMENT_ORDER.filter((el) => byElement[el]?.length),
    ...Object.keys(byElement).filter((el) => !SHOP_HERO_ELEMENT_ORDER.includes(el)),
  ];

  body.innerHTML = order
    .map((el) => {
      const meta = SHOP_HERO_ELEMENT_META[el] || {
        label: CAT_ELEMENT_RU[el] || el,
        icon: "auto_awesome",
        accent: "text-primary",
      };
      const cards = byElement[el].map(shopHeroCardHtml).join("");
      return `<div class="shop-element-group flex flex-col gap-space-sm shrink-0" data-element-group="${el}">
<div class="flex items-center gap-space-sm sticky top-0 z-[1] py-1 bg-surface-container-low/95 backdrop-blur-sm">
<span class="material-symbols-outlined ${meta.accent} text-[18px]" style="font-variation-settings:'FILL' 1">${meta.icon}</span>
<h3 class="font-headline-md text-label-md ${meta.accent}">Стихия · ${meta.label}</h3>
<span class="font-label-sm text-label-sm text-outline">${byElement[el].length}</span>
</div>
<div class="shop-offers-grid">${cards}</div>
</div>`;
    })
    .join("");
}
function renderShopArmorGrid() {
  const section = $("viewShop")?.querySelector('[data-shop-section="armor"]');
  if (!section) return;
  const body = section.querySelector(".shop-section-body");
  if (!body) return;
  body.classList.add("shop-offers-grid");
  body.innerHTML = Object.entries(SHOP_ARMOR_SET_META)
    .map(([sid, meta]) => {
      const border =
        sid === "red"
          ? "border-tertiary/40"
          : ["yellow", "purple", "solar", "or"].includes(sid)
            ? "border-primary/25"
            : "border-outline-variant/20";
      return `<article class="shop-offer market-cell group bg-surface-container hover:bg-surface-container-high rounded-lg p-1.5 flex flex-col justify-between transition-all duration-150 border ${border} shadow-sm" data-sku="set_${sid}" data-price="${meta.price}" data-currency="yarn">
<div class="flex items-center justify-between shrink-0 mb-1">
<span class="font-label-sm text-[9px] px-1 py-0.5 rounded bg-surface-container-highest text-outline uppercase font-bold tracking-wider">Сет</span>
<span class="font-label-sm text-[9px] text-outline">${meta.rank}</span>
</div>
<div class="flex items-center gap-1.5 my-1 min-h-0">
<div class="w-11 h-11 rounded overflow-hidden bg-surface-container-lowest shrink-0 shadow-inner border border-outline-variant/30 relative flex items-center justify-center">
<img alt="${meta.name}" class="w-full h-full object-contain p-0.5 group-hover:scale-105 transition-transform" decoding="async" loading="lazy" src="${meta.thumb}">
</div>
<div class="flex-1 min-w-0">
<h3 class="font-headline-md text-[11px] text-on-surface truncate font-bold leading-tight">${meta.name}</h3>
<p class="font-body-sm text-[9px] text-on-surface-variant truncate">${meta.blurb}</p>
<div class="flex items-center gap-1 text-primary-fixed font-bold font-stat-numeral text-[10px] mt-0.5">
<span class="material-symbols-outlined text-[12px] text-primary-fixed-dim">diamond</span> ${meta.price}
</div>
</div>
</div>
${shopBuyBtnHtml(meta.price)}
</article>`;
    })
    .join("");
}

function hydrateShopOfferUi(root) {
  if (!root) return;
  stripShopCartUi(root);
  renderShopHeroesGrid();
  renderShopArmorGrid();
  for (const card of root.querySelectorAll("article[data-sku]")) {
    fillShopCardArt(card);
    ensureShopCardBuyButton(card);
  }
  hydrateViewImages(root);
  syncShopYarnUi();
}

function setShopCategory(cat) {
  const root = $("viewShop");
  if (!root) return;
  const active = cat || root.dataset.shopCat || "featured";
  root.dataset.shopCat = active;
  for (const btn of root.querySelectorAll("[data-shop-cat]")) {
    const on = btn.getAttribute("data-shop-cat") === active;
    btn.className = on ? SHOP_CAT_ACTIVE : SHOP_CAT_IDLE;
  }
  for (const section of root.querySelectorAll("[data-shop-section]")) {
    const id = section.getAttribute("data-shop-section");
    section.hidden = id !== active;
  }
  const catalog = $("shop-catalog-grid");
  if (catalog) catalog.scrollTop = 0;
  const shown = root.querySelector(`[data-shop-section="${active}"]`);
  if (shown) {
    const body = shown.querySelector(".shop-section-body");
    if (body) body.scrollTop = 0;
  }
  const title = $("shopTitle");
  const titles = {
    featured: "Горячие спецпредложения & Лавка",
    pass: "Боевой Пасс & Сезон",
    breed: "Скрещивание & Питомник",
    armor: "Доспехи & Сеты",
    chests: "Ларцы & Ресурсы",
    weapons: "Оружие & Арсенал",
    heroes: "Контракты Котиков",
    packs: "Самоцветы & Ресурсы",
  };
  if (title) title.textContent = titles[active] || t("hub.tab.shop");
  setShopCurrencyFilter(root.dataset.shopCurrency || "all");
}

function bindShopPassBuyOnce() {
  const root = $("viewShop");
  if (!root || root.dataset.passBuyBound === "1") return;
  root.dataset.passBuyBound = "1";
  root.addEventListener("click", (ev) => {
    const qtyBtn = ev.target.closest(".shop-cart-qty");
    if (qtyBtn) {
      const row = qtyBtn.closest("[data-cart-sku]");
      const sku = row?.getAttribute("data-cart-sku") || "";
      const delta = Number(qtyBtn.getAttribute("data-delta") || 0);
      const cur = shopCart.get(sku)?.qty || 0;
      if (sku) shopCartSetQty(sku, cur + delta);
      return;
    }
    if (ev.target.closest("#shop-cart-clear")) {
      ev.preventDefault();
      shopCartClear();
      return;
    }
    if (ev.target.closest("#shop-buy-selected")) {
      ev.preventDefault();
      shopCheckoutCart();
      return;
    }
    const curBtn = ev.target.closest("button[data-shop-currency]");
    if (curBtn && root.contains(curBtn)) {
      ev.preventDefault();
      setShopCurrencyFilter(curBtn.getAttribute("data-shop-currency"));
      return;
    }
    const card = ev.target.closest("article[data-sku]");
    if (!card || !root.contains(card)) return;
    const addBtn = ev.target.closest(".shop-cart-add, .shop-buy-btn");
    if (addBtn && card.contains(addBtn)) {
      ev.preventDefault();
      shopAddToCart(card);
    }
  });
}

function bindShopCatalogOnce() {
  const root = $("viewShop");
  if (!root || root.dataset.shopCatalogBound === "1") return;
  root.dataset.shopCatalogBound = "1";

  hydrateShopOfferUi(root);
  for (const section of root.querySelectorAll("[data-shop-section]")) {
    if (section.getAttribute("data-shop-section") === "heroes" || section.getAttribute("data-shop-section") === "armor") continue;
    sortShopSectionCards(section);
  }

  root.querySelector("#shop-category-nav")?.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-shop-cat]");
    if (!btn || !root.contains(btn)) return;
    ev.preventDefault();
    setShopCategory(btn.getAttribute("data-shop-cat"));
  });

  setShopCategory(root.dataset.shopCat || "featured");
  renderShopCart();
}

function renderShop() {
  ensureOriginMobileChrome();
  if (originShellReady()) {
    syncOriginShopShell();
    return;
  }
  const eyebrow = $("shopEyebrow");
  if (eyebrow) eyebrow.textContent = t("hub.tab.shop");
  const lead = $("shopLead");
  if (lead) {
    lead.textContent = isMvpBeta()
      ? t("shop.mvp.lead", "Прямая покупка котиков и Боевого пропуска · без shop-гачи и рекламы")
      : t(
          "shop.lead_channels",
          "IAP · пасс (сет+герой) · рыбки · breeding · PvP броня · PvE сеты — редкий дроп данжей/рейдов",
        );
  }
  bindShopPassBuyOnce();
  bindShopCatalogOnce();
  hydrateShopOfferUi($("viewShop"));
  const defaultShopCat = isMvpBeta() ? "heroes" : "featured";
  const curCat = $("viewShop")?.dataset.shopCat || defaultShopCat;
  const blockedMvpCats = new Set(["breed", "armor", "chests", "weapons"]);
  setShopCategory(isMvpBeta() && blockedMvpCats.has(curCat) ? "heroes" : curCat);
  syncOriginDockActive();
  const passCard = $("viewShop")?.querySelector('[data-sku="pass_buy"]');
  if (passCard && state.passOwned) {
    for (const btn of passCard.querySelectorAll(".shop-cart-add, .shop-buy-btn")) {
      btn.textContent = "Пасс куплен";
      btn.disabled = true;
    }
  }
  renderShopCart();
  const list = $("offerList");
  if (list) {
    list.innerHTML = "";
    for (const row of SHOP_STUB_ROWS) {
      const li = document.createElement("li");
      li.textContent = `${row.label}${row.gated ? " · gated" : ""}`;
      li.style.cursor = "pointer";
      li.addEventListener("click", () => {
        if (row.gated) showGateTip();
        else if (row.id === "pass_buy") buyBattlePass();
        else if (row.id.startsWith("armor_") || row.id.startsWith("pvp_set_")) grantShopPvpGear(row.id);
        else if (row.matId) buyShopMatPack(row);
        else toast(state.locale === "ru" ? `${row.label} — stub (сервер)` : `${row.label} — stub`);
      });
      list.appendChild(li);
    }
    const offers = (state.liveOps?.shop?.offers || []).filter((o) => o.kind !== "common_cat");
    for (const o of offers) {
      const li = document.createElement("li");
      li.textContent = `${o.offer_id || o.offerId || "?"} · ${o.kind || "?"}`;
      list.appendChild(li);
    }
  }
  const stubHost = $("shopStubRows");
  if (stubHost) {
    stubHost.innerHTML = "";
    for (const row of SHOP_STUB_ROWS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mission-fight";
      btn.innerHTML = `<strong>${row.label}</strong><div class="meta">${row.detail || ""} · ${row.gated ? "gated" : "stub"}</div>`;
      btn.addEventListener("click", () => {
        if (row.gated) showGateTip();
        else if (row.id === "pass_buy") buyBattlePass();
        else if (row.id.startsWith("armor_") || row.id.startsWith("pvp_set_")) grantShopPvpGear(row.id);
        else if (row.matId) buyShopMatPack(row);
        else toast(state.locale === "ru" ? `${row.label} — stub` : `${row.label} — stub`);
      });
      stubHost.appendChild(btn);
    }
  }
  const cats = $("shopCommonCats");
  if (!cats) return;
  cats.innerHTML = "";
  const common = (state.liveOps?.shop?.offers || []).filter((o) => o.kind === "common_cat");
  const title = document.createElement("div");
  title.className = "mission-stage";
  title.textContent = t("shop.common_cats", "Обычные коты");
  cats.appendChild(title);
  for (const o of common) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "mission-fight";
    const name = t(`shop.offer.${o.offer_id}`, o.offer_id);
    const deck = (o.deck || []).slice(0, 4).join(", ");
    row.innerHTML = `<strong>${name}</strong><div class="meta">${o.role} · ${o.variant} · ${o.price_fish || "?"} 🐟</div><div class="meta">${deck}</div>`;
    row.addEventListener("click", () => {
      toast(state.locale === "ru" ? `Купить ${name} — stub (сервер авторитетен)` : `Buy ${name} — stub`);
    });
    cats.appendChild(row);
  }
  if (!common.length) {
    const empty = document.createElement("div");
    empty.textContent = state.locale === "ru" ? "Нет common_cat в LiveOps" : "No common_cat offers";
    cats.appendChild(empty);
  }
}

function buyShopMatPack(row) {
  const price = Math.max(0, Number(row.price) || 0);
  const qty = Math.max(1, Number(row.buyQty) || 1);
  if (price && (state.wallet.gold || 0) < price) {
    toast(state.locale === "ru" ? `Недостаточно рыбок (нужно ${price})` : `Need ${price} fish`);
    return;
  }
  if (price) state.wallet.gold -= price;
  const mat = barnMatAdd(row.matId, qty);
  renderCurrency();
  toast(
    state.locale === "ru"
      ? `Куплено: ${row.label}${mat ? ` · на складе ${mat.qty}` : ""}`
      : `Bought: ${row.label}`,
  );
  renderShop();
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
}

function buyMarketItem(item) {
  if (!item) return;
  if (item.gated) {
    showGateTip();
    return;
  }
  const price = item.price || 0;
  if ((state.wallet.gold || 0) < price) {
    toast(`Недостаточно рыбок (нужно ${price})`);
    return;
  }
  const matId = item.matId || item.id;
  const qty = item.buyQty || 1;
  if (!barnMatGet(matId) && !BARN_MATS_SEED.some((m) => m.id === matId)) {
    toast("SKU без склада (stub)");
    return;
  }
  state.wallet.gold -= price;
  const mat = barnMatAdd(matId, qty);
  if (mat && (item.kind === "tool" || String(matId).startsWith("tool_"))) {
    const seed = BARN_MATS_SEED.find((m) => m.id === matId);
    if (seed?.name) mat.name = seed.name;
    if (seed?.iconSrc) mat.iconSrc = seed.iconSrc;
    mat.kind = "tool";
    ensureToolDurability(mat);
    mat.durability = mat.durabilityMax || TOOL_DURABILITY_MAX;
    persistGearStub();
  }
  renderCurrency();
  toast(`Куплено: ${mat?.name || item.name} ×${qty} → склад`);
  renderMarket();
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
}

function bindMarketStitchOnce(root) {
  if (!root || root.dataset.marketMatsBound === "1") return;
  root.dataset.marketMatsBound = "1";
  const map = [
    { re: /Кирка/i, sku: "tool_pick" },
    { re: /Топор/i, sku: "tool_axe" },
    { re: /Лопата/i, sku: "tool_shovel" },
    { re: /Удочка/i, sku: "tool_rod" },
    { re: /Семена/i, sku: "seed_wheat" },
  ];
  for (const card of root.querySelectorAll(".bg-surface-container.rounded-xl")) {
    const title = card.querySelector(".font-label-lg, .font-headline-md")?.textContent || "";
    const hit = map.find((m) => m.re.test(title));
    if (!hit) continue;
    const sku = MARKET_STOCK.find((s) => s.id === hit.sku);
    if (!sku) continue;
    const iconBox = card.querySelector(".w-12.h-12, .w-32, .shrink-0");
    if (iconBox && sku.iconSrc) {
      iconBox.innerHTML = `<img alt="" class="w-full h-full object-contain p-1" src="${sku.iconSrc}"/>`;
    }
    const buyBtn = [...card.querySelectorAll("button")].find((b) => /Купить/i.test(b.textContent || ""));
    if (buyBtn) {
      buyBtn.setAttribute("data-market-sku", sku.id);
      buyBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        buyMarketItem(sku);
      });
    }
  }
}

function renderMarket() {
  const eyebrow = $("marketEyebrow");
  if (eyebrow) eyebrow.textContent = t("hub.tab.market", "Рынок");
  const title = $("marketTitle");
  if (title) title.textContent = t("market.title", "Рынок Усадьбы");
  const lead = $("marketLead");
  if (lead) {
    lead.textContent = t(
      "market.lead",
      "Семена · инструменты · ингредиенты/ресурсы · quick sell. Покупка → склад.",
    );
  }
  const stitch = $("viewMarket");
  if (stitch) bindMarketStitchOnce(stitch);

  const list = $("marketList");
  if (list) {
    list.innerHTML = "";
    for (const item of MARKET_STOCK) {
      const li = document.createElement("li");
      const icon = item.iconSrc
        ? `<img alt="" src="${item.iconSrc}" style="width:28px;height:28px;object-fit:contain;vertical-align:middle;margin-right:6px"/>`
        : "";
      li.innerHTML = `<span>${icon}${item.name} · ${item.kind} · ${item.price} 🐟${item.gated ? " · gated" : ""}</span>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wire-btn";
      btn.textContent = t("market.buy", "Купить");
      btn.addEventListener("click", () => buyMarketItem(item));
      li.appendChild(btn);
      list.appendChild(li);
    }
    for (const lot of state.marketLots) {
      const li = document.createElement("li");
      li.innerHTML = `<span>NPC sell · ${lot.name} · ${lot.kind} · ${lot.bid} 🐟</span>`;
      list.appendChild(li);
    }
  }
  const catalog = $("marketCatalog");
  if (catalog) {
    catalog.innerHTML = "";
    const buyTitle = document.createElement("div");
    buyTitle.className = "mission-stage";
    buyTitle.textContent = t("market.catalog.buy", "Купить");
    catalog.appendChild(buyTitle);
    for (const item of MARKET_STOCK) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "mission-fight";
      const icon = item.iconSrc
        ? `<img alt="" src="${item.iconSrc}" style="width:32px;height:32px;object-fit:contain;float:left;margin-right:8px"/>`
        : "";
      row.innerHTML = `${icon}<strong>${item.name}</strong><div class="meta">${item.kind} · ${item.price} 🐟 · на склад ×${item.buyQty || 1}</div>`;
      row.addEventListener("click", () => buyMarketItem(item));
      catalog.appendChild(row);
    }
    const sellTitle = document.createElement("div");
    sellTitle.className = "mission-stage";
    sellTitle.textContent = t("market.catalog.sell", "Сбыт крафта / ресурсов (NPC)");
    catalog.appendChild(sellTitle);
    for (const lot of state.marketLots) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "mission-fight";
      row.innerHTML = `<strong>${lot.name}</strong><div class="meta">${lot.kind} · sell ${lot.bid} 🐟 · stub</div>`;
      row.addEventListener("click", () => toast(t("market.listed", "Продано NPC (stub)")));
      catalog.appendChild(row);
    }
  }
  const qs = $("marketQuickSell");
  if (qs) {
    qs.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mission-fight";
    btn.innerHTML = `<strong>${t("market.quick_sell", "Quick sell лута")}</strong><div class="meta">gated · серверная цена · без аукциона</div>`;
    btn.addEventListener("click", () => showGateTip(t("market.quick_sell.tip", "Quick sell — подними ранг в боях")));
    qs.appendChild(btn);
  }
}

function fillDrinkHosts(hosts) {
  for (const el of hosts) {
    if (!el) continue;
    el.innerHTML = "";
    for (const d of DRINKS) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile mission-fight";
      const label = t(d.nameKey, d.id === "milk_on_ice" ? "Молоко на льду" : d.id);
      const fx =
        d.kind === "restore"
          ? t("tavern.drink.restore", "post-fight HP")
          : t("tavern.drink.buff", "PvE/dungeon buff · не ranked PvP");
      const icon = d.iconSrc
        ? `<img alt="" src="${d.iconSrc}" style="width:28px;height:28px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:6px"/>`
        : "";
      tile.innerHTML = `${icon}<strong>${label}</strong><div class="meta">${fx}${d.gated ? " · gated" : ""} · ${d.price} 🐟</div>`;
      tile.addEventListener("click", () => {
        if (d.gated) {
          showGateTip();
          return;
        }
        if (d.kind === "restore") {
          clearPveFatigueStub();
          return;
        }
        toast(
          state.locale === "ru"
            ? "Молоко на льду — HP восстановлены (stub)"
            : "Milk on ice — HP restored (stub)",
        );
      });
      el.appendChild(tile);
    }
  }
}

/** Painted trade screens are live in HUD; remaining map pins stay tip-only. */
const TRADE_ZONE_OPEN = new Set(["tavern", "shop", "market", "auction"]);
const TRADE_ZONE_TIP = {
  farm: "Угодья: портал пока закрыт (SL)",
  pass: "Боевой пасс: открой из верхнего меню",
};

function tradeTip(zone) {
  toast(TRADE_ZONE_TIP[zone] || "Зона площади: скоро");
}

function openTradeZone(zone) {
  if (TRADE_ZONE_OPEN.has(zone)) {
    navigate(zone);
    return true;
  }
  tradeTip(zone);
  return false;
}

function setTradeZoneOpen(root, zone) {
  state.tradeZone = zone || "";
  for (const wrap of root.querySelectorAll(".trade-zone[data-zone]")) {
    const id = wrap.getAttribute("data-zone");
    const open = !!zone && id === zone;
    wrap.classList.toggle("is-open", open);
    const pin = wrap.querySelector("[data-trade-pin]");
    const card = wrap.querySelector(".trade-card");
    if (pin) pin.setAttribute("aria-expanded", open ? "true" : "false");
    if (card) {
      if (open) card.removeAttribute("hidden");
      else card.setAttribute("hidden", "");
    }
  }
}

function renderTradeHub() {
  const root = $("viewTradeHub");
  if (!root || root.classList.contains("hidden")) return;

  if (state.tradeFairLeft == null) state.tradeFairLeft = 4 * 3600 + 18 * 60 + 19;
  if (state.tradeFairActive == null) state.tradeFairActive = true;
  // No default open card — pins only until hover / tap.

  const p = state.profile;
  const gold = p ? p.fish : state.wallet?.gold || 0;
  const fish = p ? p.bowls : state.wallet?.milk || 0;
  const scrolls = p ? p.medals || 3450 : 3450;
  const wallet = $("tradeWallet");
  if (wallet) {
    wallet.innerHTML = `
      <div class="trade-wallet-head"><span>Кошелёк Хранителя</span><em>Синхронизировано</em></div>
      <div class="trade-wallet-row">
        <div><span>Золото</span><b>${formatSheetNum(gold)}</b></div>
        <div><span>Рыбки</span><b>${formatSheetNum(fish)}</b></div>
        <div><span>Свитки</span><b>${formatSheetNum(scrolls)}</b></div>
      </div>`;
  }

  const fair = $("tradeFair");
  if (fair) {
    const left = Math.max(0, state.tradeFairLeft | 0);
    const h = String(Math.floor(left / 3600)).padStart(2, "0");
    const m = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
    const s = String(left % 60).padStart(2, "0");
    fair.innerHTML = `
      <div class="trade-fair-head"><span>Ежедневная Ярмарка</span><em class="trade-timer" id="tradeFairTimer">${h}:${m}:${s}</em></div>
      <div class="trade-fair-row">
        <div>
          <strong>Оптовый бонус на травы: +10%</strong>
          <p>Скупщик Альфред платит двойной тариф</p>
        </div>
        <button type="button" id="tradeFairActive" class="${state.tradeFairActive ? "" : "is-off"}">${state.tradeFairActive ? "АКТИВЕН" : "ВЫКЛ"}</button>
      </div>`;
    fair.querySelector("#tradeFairActive")?.addEventListener("click", () => {
      state.tradeFairActive = !state.tradeFairActive;
      toast(state.tradeFairActive ? "Ярмарка активна" : "Ярмарка выключена");
      renderTradeHub();
    });
  }

  if (!state.tradeFairTimerArmed) {
    state.tradeFairTimerArmed = true;
    setInterval(() => {
      if (state.tradeFairLeft > 0) state.tradeFairLeft -= 1;
      const el = $("tradeFairTimer");
      if (!el) return;
      const left = Math.max(0, state.tradeFairLeft | 0);
      const h = String(Math.floor(left / 3600)).padStart(2, "0");
      const m = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
      const s = String(left % 60).padStart(2, "0");
      el.textContent = `${h}:${m}:${s}`;
    }, 1000);
  }

  setTradeZoneOpen(root, state.tradeZone || "");

  if (root.dataset.tradePinsBound !== "1") {
    root.dataset.tradePinsBound = "1";
    root.addEventListener("pointerover", (e) => {
      const zone = e.target.closest(".trade-zone[data-zone]");
      if (!zone || !root.contains(zone)) return;
      if (e.pointerType === "touch") return;
      setTradeZoneOpen(root, zone.getAttribute("data-zone"));
    });
    root.addEventListener("pointerout", (e) => {
      const zone = e.target.closest(".trade-zone[data-zone]");
      if (!zone || !root.contains(zone)) return;
      if (e.pointerType === "touch") return;
      const to = e.relatedTarget;
      if (to && zone.contains(to)) return;
      if (state.tradePinned === zone.getAttribute("data-zone")) return;
      setTradeZoneOpen(root, state.tradePinned || "");
    });
    root.addEventListener("click", (e) => {
      const pin = e.target.closest("[data-trade-pin]");
      if (pin && root.contains(pin)) {
        e.preventDefault();
        const zone = pin.getAttribute("data-trade-pin");
        const next = state.tradePinned === zone ? "" : zone;
        state.tradePinned = next;
        setTradeZoneOpen(root, next);
        return;
      }
      const go = e.target.closest("[data-trade-go]");
      if (go && root.contains(go)) {
        e.preventDefault();
        const zone = go.getAttribute("data-trade-go");
        state.tradePinned = zone;
        setTradeZoneOpen(root, zone);
        openTradeZone(zone);
        return;
      }
      if (!e.target.closest(".trade-zone")) {
        state.tradePinned = "";
        setTradeZoneOpen(root, "");
      }
    });
  }

  const compass = $("tradeCompass");
  if (compass && compass.dataset.bound !== "1") {
    compass.dataset.bound = "1";
    compass.addEventListener("click", () => toast("Торговый перекрёсток · 4 пути открыты"));
  }
}

function renderTavern() {
  const eyebrow = $("tavernEyebrow");
  if (eyebrow) eyebrow.textContent = t("hub.tab.tavern", "Таверна");
  const title = $("tavernTitle");
  if (title) title.textContent = t("tavern.title", "Таверна «Усатый Хмель»");
  const lead = $("tavernLead");
  if (lead) {
    lead.textContent = t(
      "tavern.lead_milk",
      "Молоко на льду = HP после боя. Бафф-молоко — только PvE/данжи. Зелья → рынок/аукцион.",
    );
  }
  const banner = $("tavernMilkBanner");
  if (banner) {
    banner.innerHTML = `<strong class="text-primary">${t("tavern.milk_bar", "Молочный бар")}</strong>
      <span class="text-on-surface-variant text-sm"> — ${t(
        "tavern.milk_bar.lead",
        "лёд = restore; другие молока = PvE/dungeon buff (не ranked). Зелья у крафтеров.",
      )}</span>`;
  }
  fillDrinkHosts([$("drinkList"), $("tavernMilkList")]);
  const pots = $("potionList");
  if (pots) {
    pots.innerHTML = "";
    const tip = document.createElement("div");
    tip.className = "tile";
    tip.textContent = state.locale === "ru" ? "Зелья → Рынок / Аукцион" : "Potions → Market / Auction";
    tip.addEventListener("click", () => navigate("market"));
    pots.appendChild(tip);
  }
}

/** Painted Stitch lots in `#lots-container` — category/rank meta for HUD filters (stub). */
const AUCTION_LOT_META = {
  1: { cat: "armor", rank: 8 },
  2: { cat: "weapon", rank: 6 },
  3: { cat: "cats", rank: 0 },
  4: { cat: "gems", rank: 0 },
  5: { cat: "weapon", rank: 5 },
  6: { cat: "armor", rank: 8 },
  7: { cat: "armor", rank: 8 },
  8: { cat: "armor", rank: 8 },
  9: { cat: "gems", rank: 0 },
  10: { cat: "resources", rank: 0 },
  11: { cat: "resources", rank: 0 },
};

const AUCTION_CAT_ON = ["bg-surface-container-highest", "text-primary"];
const AUCTION_CAT_OFF = [
  "bg-surface-container",
  "text-on-surface-variant",
  "bg-primary-container/20",
  "text-primary-fixed-dim",
];
const AUCTION_RANK_ON = ["bg-surface-container-highest", "text-primary", "shadow-inner"];
const AUCTION_RANK_OFF = [
  "bg-surface-container",
  "text-on-surface-variant",
  "text-tertiary-fixed",
  "shadow-inner",
];

function auctionRankMatches(rank, band) {
  if (!band || band === "all") return true;
  const n = Number(rank) || 0;
  if (!n) return false;
  if (band === "1-3") return n >= 1 && n <= 3;
  if (band === "4-6") return n >= 4 && n <= 6;
  if (band === "7-8") return n >= 7 && n <= 8;
  return true;
}

/** Substring + short RU stem so «Багровый» hits «Багровые». */
function auctionTextMatch(hay, q) {
  if (!q) return true;
  if (hay.includes(q)) return true;
  if (q.length >= 5 && hay.includes(q.slice(0, -2))) return true;
  return false;
}

function applyAuctionLotFilters() {
  const root = $("viewAuction");
  if (!root) return;
  const host = root.querySelector("#lots-container");
  if (!host) return;
  if (state.auctionQuery == null) state.auctionQuery = "";
  if (!state.auctionCat) state.auctionCat = "all";
  if (!state.auctionRank) state.auctionRank = "all";
  const q = String(state.auctionQuery || "")
    .trim()
    .toLowerCase();
  const cat = state.auctionCat || "all";
  const rankBand = state.auctionRank || "all";
  let visible = 0;
  host.querySelectorAll(".lot-card").forEach((card) => {
    const id = card.getAttribute("data-lot-id") || "";
    const meta = AUCTION_LOT_META[id] || {};
    if (!card.getAttribute("data-auction-cat") && meta.cat) {
      card.setAttribute("data-auction-cat", meta.cat);
    }
    if (!card.hasAttribute("data-auction-rank") && meta.rank != null) {
      card.setAttribute("data-auction-rank", String(meta.rank));
    }
    const lotCat = card.getAttribute("data-auction-cat") || meta.cat || "";
    const lotRank = Number(card.getAttribute("data-auction-rank") || meta.rank || 0);
    const hay = (card.textContent || "").toLowerCase();
    const okCat = cat === "all" || lotCat === cat;
    const okRank = auctionRankMatches(lotRank, rankBand);
    const okQuery = auctionTextMatch(hay, q);
    const show = okCat && okRank && okQuery;
    card.style.display = show ? "flex" : "none";
    if (show) visible += 1;
  });
  const countEl = root.querySelector("#auctionLotCount");
  if (countEl) countEl.textContent = String(visible);

  root.querySelectorAll(".auction-cat-chip").forEach((btn) => {
    const on = (btn.getAttribute("data-auction-cat") || "all") === cat;
    AUCTION_CAT_OFF.forEach((c) => btn.classList.remove(c));
    AUCTION_CAT_ON.forEach((c) => btn.classList.toggle(c, on));
    if (!on) {
      btn.classList.add("bg-surface-container", "text-on-surface-variant");
    }
  });
  root.querySelectorAll(".auction-rank-chip").forEach((btn) => {
    const on = (btn.getAttribute("data-auction-rank") || "all") === rankBand;
    AUCTION_RANK_OFF.forEach((c) => btn.classList.remove(c));
    AUCTION_RANK_ON.forEach((c) => btn.classList.toggle(c, on));
    if (!on) {
      btn.classList.add("bg-surface-container", "text-on-surface-variant");
    }
  });
}

function bindAuctionFilters(root) {
  if (!root || root.dataset.auctionFilterBound === "1") return;
  root.dataset.auctionFilterBound = "1";
  const search = root.querySelector("#auctionSearch");
  if (search) {
    search.value = state.auctionQuery || "";
    search.addEventListener("input", () => {
      state.auctionQuery = search.value || "";
      applyAuctionLotFilters();
    });
  }
  root.addEventListener("click", (ev) => {
    const catBtn = ev.target.closest(".auction-cat-chip");
    if (catBtn && root.contains(catBtn)) {
      ev.preventDefault();
      state.auctionCat = catBtn.getAttribute("data-auction-cat") || "all";
      applyAuctionLotFilters();
      return;
    }
    const rankBtn = ev.target.closest(".auction-rank-chip");
    if (rankBtn && root.contains(rankBtn)) {
      ev.preventDefault();
      state.auctionRank = rankBtn.getAttribute("data-auction-rank") || "all";
      applyAuctionLotFilters();
    }
  });
}

function renderAuction() {
  const eyebrow = $("auctionEyebrow");
  if (eyebrow) eyebrow.textContent = t("hub.tab.auction", "Аукцион");
  const title = $("auctionTitle");
  if (title) title.textContent = t("auction.title", "Аукцион игроков");
  const lead = $("auctionLead");
  if (lead) {
    lead.textContent = t(
      "auction.lead",
      "Коты · оружие/броня · ингредиенты по своей цене (без крипты).",
    );
  }
  const list = $("auctionList");
  const host = $("auctionListingHost");
  const targets = [list, host].filter(Boolean);
  for (const el of targets) {
    el.innerHTML = "";
    for (const lot of state.auctionLots) {
      if (el.tagName === "UL") {
        const row = document.createElement("li");
        row.innerHTML = `<span>${lot.name} · ${lot.kind} · ${lot.bid} 🐟</span>`;
        row.style.cursor = "pointer";
        row.addEventListener("click", () =>
          toast(state.locale === "ru" ? `Ставка ${lot.name} — stub` : `Bid ${lot.name} — stub`),
        );
        el.appendChild(row);
      } else {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "mission-fight";
        row.innerHTML = `<strong>${lot.name}</strong><div class="meta">${lot.kind} · ${lot.bid} 🐟 · sample stub</div>`;
        row.addEventListener("click", () =>
          toast(state.locale === "ru" ? `Ставка ${lot.name} — stub` : `Bid ${lot.name} — stub`),
        );
        el.appendChild(row);
      }
    }
    if (el.tagName === "UL") {
      const listBtn = document.createElement("li");
      listBtn.style.cursor = "pointer";
      listBtn.innerHTML = `<span>${t("auction.list_stub", "Выставить лот")} · gated</span>`;
      listBtn.addEventListener("click", () => showGateTip());
      el.appendChild(listBtn);
    } else {
      const listBtn = document.createElement("button");
      listBtn.type = "button";
      listBtn.className = "mission-fight";
      listBtn.innerHTML = `<strong>${t("auction.list_stub", "Выставить лот")}</strong><div class="meta">gated · своя цена</div>`;
      listBtn.addEventListener("click", () => showGateTip());
      el.appendChild(listBtn);
    }
  }
  const stitch = $("viewAuction");
  if (stitch) {
    bindAuctionFilters(stitch);
    applyAuctionLotFilters();
  }
}


window.KB_TIER_ARMOR = {
  1: "/stitch-assets/kb-v3/armor/r1-steel.webp",
  2: "/stitch-assets/kb-v3/armor/r2-ranger.webp",
  3: "/stitch-assets/kb-v3/armor/r3-blue.webp",
  4: "/stitch-assets/kb-v3/armor/r4-lion.webp",
  5: "/stitch-assets/kb-v3/armor/r5-purple.webp",
  6: "/stitch-assets/kb-v3/armor/r6-dragon.webp",
  7: "/stitch-assets/kb-v3/armor/r7-solar.webp",
  8: "/stitch-assets/kb-v3/armor/r8-or-fullplate.webp",
};

/** Stitch v3 inspectTier — swaps center mannequin armor by rank. */
function inspectTier(rankNumber) {
  const n = Number(rankNumber) || 6;
  const centerImg = document.getElementById("mannequin-armor-img");
  const src = window.KB_TIER_ARMOR[n];
  if (centerImg && src) {
    centerImg.style.transition = "opacity 0.2s ease-in-out";
    centerImg.style.opacity = "0.6";
    setTimeout(() => {
      centerImg.src = src;
      centerImg.style.opacity = "1";
    }, 150);
  }
  const root = $("viewCodex") || document;
  root.querySelectorAll('button[onclick^="inspectTier"]').forEach((btn) => {
    const m = (btn.getAttribute("onclick") || "").match(/inspectTier\((\d+)\)/);
    const rank = m ? Number(m[1]) : 0;
    const on = rank === n;
    btn.classList.toggle("bg-primary-container/20", on);
    btn.classList.toggle("ring-1", on);
    btn.classList.toggle("ring-primary", on);
    if (!on) btn.classList.add("bg-surface-container");
    else btn.classList.remove("bg-surface-container");
  });
}
window.inspectTier = inspectTier;


function codexTopics() {
  const all = window.CODEX_TOPICS || [];
  if (!isMvpBeta()) return all;
  return all.filter((x) => MVP_CODEX_IDS.has(x.id));
}

function codexFilters() {
  const all = window.CODEX_FILTERS || [];
  if (!isMvpBeta()) return all;
  return all.filter((f) => f.id !== "yard" && f.id !== "gear");
}

/**
 * Stitch rebakes can wipe #codexSearch / #codexTopicList / #codexDetailHost.
 * Re-attach mounts from the painted База знаний column so every topic opens.
 */
function ensureCodexMounts(root) {
  if (!root || root.dataset.kbMounts === "1") return;
  const grid = root.querySelector(".grid.grid-cols-12");
  if (!grid) return;

  const asides = [...grid.querySelectorAll(":scope > aside")];
  const leftAside =
    asides.find((a) => (a.textContent || "").includes("База Знаний")) || asides[0];
  if (!leftAside) return;

  const search =
    leftAside.querySelector("#codexSearch") ||
    leftAside.querySelector('input[placeholder*="Кодекс"], input[type="search"], input[type="text"]');
  if (search) {
    search.id = "codexSearch";
    search.type = "search";
    search.setAttribute("autocomplete", "off");
  }

  let filters = leftAside.querySelector("#codexFilters");
  if (!filters) {
    filters =
      leftAside.querySelector(".overflow-x-auto") ||
      leftAside.querySelector('[role="tablist"]');
  }
  if (filters) {
    filters.id = "codexFilters";
    filters.setAttribute("role", "tablist");
    filters.setAttribute("aria-label", "Фильтры кодекса");
    filters.innerHTML = "";
  }

  leftAside.classList.add("min-h-0", "overflow-hidden");
  leftAside.style.justifyContent = "flex-start";

  let body = leftAside.querySelector(":scope > .flex.flex-col.gap-1");
  if (!body) {
    body = [...leftAside.children].find(
      (el) => el !== leftAside.firstElementChild && el.classList?.contains("flex"),
    );
  }
  if (body) {
    body.classList.add("flex-1", "min-h-0", "overflow-hidden");
    body.style.justifyContent = "flex-start";

    let progress =
      body.querySelector("#codexProgress") ||
      [...body.children].find((el) => (el.textContent || "").includes("Прогресс Кодекса"));
    if (progress) {
      progress.id = "codexProgress";
      progress.classList.add("flex-shrink-0");
    }

    let topicList = body.querySelector("#codexTopicList");
    if (!topicList) {
      topicList = document.createElement("div");
      topicList.id = "codexTopicList";
      topicList.className = "flex flex-col gap-1 flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-1";
      [...body.children].forEach((ch) => {
        if (ch !== progress) ch.remove();
      });
      body.insertBefore(topicList, progress || null);
    } else {
      topicList.classList.add("flex-1", "min-h-0", "overflow-y-auto", "overflow-x-hidden");
    }
  }

  let host = root.querySelector("#codexDetailHost");
  if (!host) {
    const col2 = grid.querySelector(":scope > section");
    const col3 = asides.find((a) => a !== leftAside);
    if (col2 && col3) {
      host = document.createElement("div");
      host.id = "codexDetailHost";
      host.className = "contents";
      host.dataset.armorDefault = "1";
      grid.insertBefore(host, col2);
      host.appendChild(col2);
      host.appendChild(col3);
    }
  }

  root.dataset.kbMounts = "1";
}

function codexEsc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function codexBlockHtml(block) {
  if (!block) return "";
  if (block.type === "stats") {
    const rows = (block.rows || [])
      .map(
        ([k, v]) =>
          `<div class="flex flex-col items-center bg-surface-container-lowest/80 p-space-xs rounded-xl shadow-inner text-center min-w-0">
            <span class="font-label-sm text-[10px] text-outline uppercase">${codexEsc(k)}</span>
            <span class="font-stat-numeral text-sm text-primary mt-0.5">${codexEsc(v)}</span>
          </div>`,
      )
      .join("");
    return `<div class="bg-surface-container-low/95 rounded-xl p-space-md shadow-xl flex flex-col gap-space-xs">
      <span class="font-label-sm text-label-sm text-outline uppercase tracking-wider">${codexEsc(block.title || "")}</span>
      <div class="grid grid-cols-2 gap-space-xs">${rows}</div>
    </div>`;
  }
  if (block.type === "rules") {
    const items = (block.items || [])
      .map(
        (t) =>
          `<li class="flex items-start gap-1.5 text-[12px] text-on-surface-variant leading-snug"><span class="material-symbols-outlined text-primary text-[14px] mt-0.5 shrink-0">check</span><span>${codexEsc(t)}</span></li>`,
      )
      .join("");
    return `<div class="bg-surface-container-low/95 rounded-xl p-space-md shadow-xl flex flex-col gap-space-xs">
      <span class="font-headline-md text-sm text-on-surface">${codexEsc(block.title || "")}</span>
      <ul class="flex flex-col gap-1.5 m-0 p-0 list-none">${items}</ul>
    </div>`;
  }
  if (block.type === "table") {
    const headers = block.headers || [];
    const head = headers
      .map((h) => `<th class="text-left font-label-sm text-[10px] text-outline uppercase px-1.5 py-1">${codexEsc(h)}</th>`)
      .join("");
    const body = (block.rows || [])
      .map((row) => {
        const cells = row
          .map((c) => `<td class="font-body-sm text-[11px] text-on-surface px-1.5 py-1 border-t border-surface-container-highest/60">${codexEsc(c)}</td>`)
          .join("");
        return `<tr>${cells}</tr>`;
      })
      .join("");
    return `<div class="bg-surface-container-low/95 rounded-xl p-space-md shadow-xl flex flex-col gap-space-xs overflow-auto">
      <span class="font-label-sm text-label-sm text-outline uppercase tracking-wider">${codexEsc(block.title || "")}</span>
      <table class="w-full border-collapse"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
    </div>`;
  }
  if (block.type === "note") {
    return `<div class="bg-surface-container-highest/40 rounded-xl p-space-sm text-[11px] text-on-surface-variant border border-outline-variant/40">
      <span class="material-symbols-outlined text-primary text-[14px] align-middle mr-1">info</span>${codexEsc(block.text || "")}
    </div>`;
  }
  if (block.type === "media") {
    const h = block.height || "7rem";
    const icons = block.icons || [];
    const src = block.src;
    const cover = block.fit === "cover";
    if (src || icons.length) {
      const grid =
        icons.length > 0
          ? `<div class="grid grid-cols-3 sm:grid-cols-4 gap-2 w-full p-space-sm">${icons
              .map(
                (ic) =>
                  `<div class="flex flex-col items-center gap-1">
                    <div class="w-14 h-14 rounded-lg bg-surface-container-lowest border border-outline-variant/40 flex items-center justify-center overflow-hidden">
                      <img alt="${codexEsc(ic.label || "")}" class="max-w-full max-h-full object-contain p-1" src="${codexEsc(ic.src)}"/>
                    </div>
                    <span class="font-label-sm text-[9px] text-on-surface-variant text-center leading-tight">${codexEsc(ic.label || "")}</span>
                  </div>`,
              )
              .join("")}</div>`
          : cover
            ? `<div class="w-full overflow-hidden bg-surface-container-lowest" style="height:${codexEsc(h)}"><img alt="${codexEsc(block.label || "")}" class="w-full h-full object-cover object-top" src="${codexEsc(src)}"/></div>`
            : `<img alt="${codexEsc(block.label || "")}" class="w-full h-full object-contain p-2" src="${codexEsc(src)}" style="max-height:14rem"/>`;
      return `<div class="rounded-xl border border-outline-variant/50 bg-surface-container-lowest/50 flex flex-col items-stretch gap-1 overflow-hidden" style="min-height:${codexEsc(h)}">
        <div class="px-space-sm pt-space-xs flex items-center justify-between gap-2">
          <span class="font-label-sm text-[10px] text-outline uppercase tracking-wider">${codexEsc(block.label || "Иллюстрация")}</span>
          ${block.caption ? `<span class="font-body-sm text-[10px] text-on-surface-variant truncate">${codexEsc(block.caption)}</span>` : ""}
        </div>
        ${grid}
      </div>`;
    }
    return `<div class="rounded-xl border border-dashed border-outline-variant/70 bg-surface-container-lowest/50 flex flex-col items-center justify-center gap-1 text-center px-space-sm" style="min-height:${codexEsc(h)}">
      <span class="material-symbols-outlined text-outline text-[28px]">image</span>
      <span class="font-label-sm text-[10px] text-outline uppercase tracking-wider">${codexEsc(block.label || "Иллюстрация")}</span>
      <span class="font-body-sm text-[11px] text-on-surface-variant max-w-[20rem]">${codexEsc(block.caption || "Пустой блок под картинку — арт добавим позже")}</span>
    </div>`;
  }
  if (block.type === "go") {
    return codexGoHtml(block.links || []);
  }
  return "";
}

/** CTA buttons from a knowledge article into live game screens. */
function codexGoHtml(links) {
  if (!Array.isArray(links) || !links.length) return "";
  const btns = links
    .map((l) => {
      if (!l || !l.tab) return "";
      const soon = l.soon ? ` data-kb-soon="${codexEsc(l.soon)}"` : "";
      const primary = l.primary ? ` data-kb-primary="${codexEsc(l.primary)}"` : "";
      return `<button type="button" data-kb-go="${codexEsc(l.tab)}"${soon}${primary} class="px-3 py-2 rounded-lg bg-primary text-on-primary font-label-md text-[12px] font-bold hover:brightness-110 transition-all cursor-pointer flex items-center gap-1.5 shadow-[0_2px_8px_rgba(253,186,69,0.25)]">
        <span class="material-symbols-outlined text-[16px]">${codexEsc(l.icon || "arrow_forward")}</span>
        <span>${codexEsc(l.label || l.tab)}</span>
      </button>`;
    })
    .filter(Boolean)
    .join("");
  if (!btns) return "";
  return `<div class="bg-surface-container-low/95 rounded-xl p-space-md shadow-xl flex flex-col gap-space-xs border border-primary/25">
    <span class="font-label-sm text-label-sm text-primary uppercase tracking-wider font-bold">Открыть в игре</span>
    <div class="flex flex-wrap gap-2">${btns}</div>
  </div>`;
}

function codexRenderArticle(topic) {
  const blocks = (topic.blocks || []).map(codexBlockHtml).join("");
  const goSide = codexGoHtml(topic.go || []);
  const sideBlocks = (topic.side || []).map(codexBlockHtml).join("");
  const side =
    sideBlocks || goSide
      ? `${sideBlocks}${goSide}`
      : `<div class="bg-surface-container-low/95 rounded-xl p-space-md shadow-xl text-[12px] text-on-surface-variant">Источник: ${codexEsc(topic.source || "wiki")}</div>`;
  const leadExtra = topic.detail
    ? `<p class="font-body-sm text-[13px] text-on-surface-variant/90 leading-relaxed z-10">${codexEsc(topic.detail)}</p>`
    : "";
  return `
<section class="col-span-12 lg:col-span-5 flex flex-col gap-space-sm bg-surface-container/90 rounded-2xl p-space-md shadow-2xl relative overflow-hidden min-h-0 h-full max-h-full">
  <div class="absolute -top-20 -left-20 w-80 h-80 rounded-full bg-primary/10 blur-3xl pointer-events-none"></div>
  <div class="flex items-center justify-between z-10 bg-surface-container-lowest/80 backdrop-blur-md px-space-md py-space-xs rounded-xl shadow-md gap-space-sm">
    <div class="flex items-center gap-space-sm min-w-0">
      <span class="material-symbols-outlined text-primary text-xl">${codexEsc(topic.icon || "menu_book")}</span>
      <div class="flex flex-col min-w-0">
        <span class="font-label-lg text-label-lg text-primary uppercase font-bold tracking-wide truncate">${codexEsc(topic.headline || topic.title)}</span>
        <span class="font-body-sm text-body-sm text-on-surface-variant truncate">${codexEsc(topic.blurb || "")}</span>
      </div>
    </div>
    <span class="px-space-xs py-1 rounded bg-surface-container-highest text-primary font-label-sm text-[10px] whitespace-nowrap">${codexEsc(topic.tag || "")}</span>
  </div>
  <p class="font-body-md text-body-md text-on-surface leading-relaxed z-10">${codexEsc(topic.lead || "")}</p>
  ${leadExtra}
  <div class="flex flex-col gap-space-sm z-10 overflow-auto flex-1 min-h-0">${blocks}</div>
  <div class="text-[10px] text-outline z-10 pt-1">Источник: ${codexEsc(topic.source || "")}</div>
</section>
<aside class="col-span-12 lg:col-span-4 flex flex-col justify-between gap-space-sm min-h-0 overflow-auto h-full max-h-full">
  ${side}
</aside>`;
}

/** Return heroes atlas panel to #viewHeroes before wiping #codexDetailHost. */
function unmountCodexHeroes() {
  const mount = $("codexHeroesMount");
  const home = window.__heroesCodexHome;
  if (!mount) return;
  const source = mount.firstElementChild;
  if (source && home?.parent) {
    if (home.next && home.next.parentNode === home.parent) {
      home.parent.insertBefore(source, home.next);
    } else {
      home.parent.appendChild(source);
    }
    source.classList.add("max-w-7xl", "mx-auto");
    source.classList.remove("max-w-none");
  }
  mount.remove();
  window.__heroesCodexHome = null;
}

/** Embed Stitch heroes atlas into the KB detail column (keeps left topic list). */
function mountCodexHeroes(host) {
  if (!host) return;
  let mount = $("codexHeroesMount");
  if (mount && host.contains(mount)) {
    renderHeroesCodex();
    const goHtml = codexGoHtml(
      (codexTopics().find((t) => t.id === "heroes_atlas") || {}).go || [],
    );
    let strip = mount.querySelector("[data-kb-heroes-go]");
    if (goHtml) {
      if (!strip) {
        strip = document.createElement("div");
        strip.dataset.kbHeroesGo = "1";
        strip.className = "flex flex-col gap-space-sm px-space-xs pb-space-sm flex-shrink-0";
        mount.appendChild(strip);
      }
      strip.innerHTML = goHtml;
    } else if (strip) {
      strip.remove();
    }
    return;
  }
  unmountCodexHeroes();
  if (!window.__codexArmorHTML && host.querySelector("#mannequin-armor-img")) {
    window.__codexArmorHTML = host.innerHTML;
  }
  host.innerHTML = "";
  mount = document.createElement("div");
  mount.id = "codexHeroesMount";
  mount.className =
    "col-span-12 lg:col-span-9 flex flex-col gap-space-md min-h-0 overflow-auto h-full max-h-full";
  host.appendChild(mount);
  const view = $("viewHeroes");
  const source =
    view?.querySelector("main > .flex.flex-col.w-full > .w-full.max-w-7xl") ||
    view?.querySelector("#archetypes-grid")?.closest(".w-full.max-w-7xl") ||
    view?.querySelector("main .max-w-7xl.mx-auto");
  if (!source) {
    mount.innerHTML =
      '<div class="p-space-md text-on-surface-variant font-body-sm">Кодекс героев недоступен</div>';
    return;
  }
  window.__heroesCodexHome = { parent: source.parentElement, next: source.nextSibling };
  source.classList.remove("max-w-7xl", "mx-auto");
  source.classList.add("max-w-none", "w-full");
  mount.appendChild(source);
  renderHeroesCodex();
  const goHtml = codexGoHtml(
    (codexTopics().find((t) => t.id === "heroes_atlas") || {}).go || [],
  );
  if (goHtml) {
    const strip = document.createElement("div");
    strip.dataset.kbHeroesGo = "1";
    strip.className = "flex flex-col gap-space-sm px-space-xs pb-space-sm flex-shrink-0";
    strip.innerHTML = goHtml;
    mount.appendChild(strip);
  }
}

function renderCodex() {
  const root = $("viewCodex");
  if (!root || root.classList.contains("hidden")) return;
  ensureCodexMounts(root);
  const topics = codexTopics();
  if (!topics.length) return;
  const main = root.querySelector("main");
  if (main && main.scrollTop) main.scrollTop = 0;

  if (!state.codexEntryId || !topics.some((x) => x.id === state.codexEntryId)) {
    state.codexEntryId = isMvpBeta() ? topics[0]?.id || "battle_core" : "class_sets";
  }
  if (!state.codexFilter) state.codexFilter = "all";
  if (state.codexQuery == null) state.codexQuery = "";
  if (!state.codexRead) state.codexRead = {};

  const host = $("codexDetailHost");
  if (host && !window.__codexArmorHTML) {
    window.__codexArmorHTML = host.innerHTML;
  }

  const filters = $("codexFilters");
  if (filters) {
    const total = topics.length;
    filters.innerHTML = codexFilters()
      .map((f) => {
        const count =
          f.id === "all" ? total : topics.filter((t) => t.filter === f.id).length;
        const label = f.id === "all" ? `${f.label} (${count})` : f.label;
        const on = state.codexFilter === f.id;
        return `<button type="button" data-kb-filter="${f.id}" class="px-2 py-0.5 rounded font-label-sm text-[10px] whitespace-nowrap transition-colors ${
          on
            ? "bg-primary text-on-primary shadow-sm"
            : "bg-surface-container-highest text-on-surface-variant hover:text-on-surface hover:bg-surface-bright"
        }">${codexEsc(label)}</button>`;
      })
      .join("");
    if (filters.dataset.bound !== "1") {
      filters.dataset.bound = "1";
      filters.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-kb-filter]");
        if (!btn) return;
        state.codexFilter = btn.getAttribute("data-kb-filter") || "all";
        renderCodex();
      });
    }
  }

  const search = $("codexSearch");
  if (search && search.dataset.bound !== "1") {
    search.dataset.bound = "1";
    search.value = state.codexQuery || "";
    search.addEventListener("input", () => {
      state.codexQuery = search.value || "";
      renderCodex();
    });
  }

  const q = (state.codexQuery || "").trim().toLowerCase();
  const list = topics.filter((t) => {
    if (state.codexFilter && state.codexFilter !== "all" && t.filter !== state.codexFilter) return false;
    if (!q) return true;
    const blockText = [...(t.blocks || []), ...(t.side || [])]
      .flatMap((b) => [
        b.title,
        b.text,
        b.label,
        b.caption,
        ...(b.items || []),
        ...(b.headers || []),
        ...((b.rows || []).flat()),
      ])
      .filter(Boolean)
      .join(" ");
    const goText = (t.go || []).map((g) => [g.label, g.tab].filter(Boolean).join(" ")).join(" ");
    const hay = [t.title, t.blurb, t.tag, t.headline, t.lead, t.detail, t.source, blockText, goText]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
  if (!list.some((t) => t.id === state.codexEntryId)) {
    state.codexEntryId = list[0]?.id || topics[0].id;
  }

  const nav = $("codexTopicList");
  if (nav) {
    nav.innerHTML = list
      .map((t) => {
        const on = t.id === state.codexEntryId;
        const status = t.status
          ? `<span class="px-1 py-0.2 rounded bg-primary text-on-primary font-label-sm text-[9px]">${codexEsc(t.status)}</span>`
          : `<span class="px-1 py-0.2 rounded bg-surface-container-highest text-on-surface-variant font-label-sm text-[9px]">${codexEsc(t.tag || "")}</span>`;
        return `<button type="button" data-kb-topic="${codexEsc(t.id)}" class="w-full text-left p-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-space-xs ${
          on
            ? "bg-surface-container-high ring-1 ring-primary shadow-sm"
            : "bg-surface-container/70 hover:bg-surface-container-high"
        }">
          <div class="w-8 h-8 rounded-lg ${on ? "bg-primary-container/30 text-primary ring-1 ring-primary/40" : "bg-surface-container-lowest text-on-surface-variant ring-1 ring-outline-variant"} flex items-center justify-center flex-shrink-0">
            <span class="material-symbols-outlined text-base">${codexEsc(t.icon || "menu_book")}</span>
          </div>
          <div class="flex flex-col min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <span class="font-label-sm text-[11px] ${on ? "text-primary" : "text-on-surface"} font-bold truncate">${codexEsc(t.title)}</span>
              ${status}
            </div>
            <div class="flex items-center gap-1 text-[10px] text-on-surface-variant">
              <span class="truncate">${codexEsc(t.blurb || t.tag || "")}</span>
            </div>
          </div>
        </button>`;
      })
      .join("");
    if (nav.dataset.bound !== "1") {
      nav.dataset.bound = "1";
      nav.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-kb-topic]");
        if (!btn) return;
        state.codexEntryId = btn.getAttribute("data-kb-topic") || "class_sets";
        state.codexRead[state.codexEntryId] = true;
        renderCodex();
      });
    }
  }

  state.codexRead[state.codexEntryId] = true;
  const readN = Math.min(topics.length, Math.max(Object.keys(state.codexRead).length, 1));
  const progress = $("codexProgress");
  if (progress) {
    const pct = Math.round((readN / topics.length) * 100);
    progress.innerHTML = `
      <div class="flex items-center justify-between text-[11px]"><span class="font-label-sm text-on-surface">Прогресс Кодекса</span><span class="font-stat-numeral text-primary font-bold">${readN}/${topics.length} (${pct}%)</span></div>
      <div class="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden"><div class="h-full rounded-full bg-gradient-to-r from-primary to-primary-container" style="width:${pct}%"></div></div>
      <div class="flex items-center justify-between pt-0.5"><span class="text-[10px] text-outline">+${Math.max(0, readN - 1)} глав открыто</span><span class="px-2 py-0.5 rounded bg-primary/20 text-primary text-[10px] font-bold">wiki SSOT</span></div>`;
  }

  const topic = topics.find((t) => t.id === state.codexEntryId) || topics[0];
  if (host) {
    if (topic.mode === "heroes") {
      mountCodexHeroes(host);
    } else {
      unmountCodexHeroes();
      if (topic.mode === "arsenal" && window.__codexArmorHTML) {
        host.innerHTML = window.__codexArmorHTML;
        // Restored markup may still carry data-mf-src (empty src) after topic switches.
        hydrateViewImages(host);
        const goHtml = codexGoHtml(topic.go || []);
        if (goHtml) {
          const strip = document.createElement("div");
          strip.className =
            "col-span-12 flex flex-col gap-space-sm px-space-md pb-space-md";
          strip.innerHTML = goHtml;
          host.appendChild(strip);
        }
        inspectTier(state.codexRankFocus || 6);
      } else {
        host.innerHTML = codexRenderArticle(topic);
      }
    }
  }

  if (root.dataset.kbWired !== "1") {
    root.dataset.kbWired = "1";
    root.addEventListener("click", (e) => {
      const goBtn = e.target.closest("[data-kb-go]");
      if (goBtn && root.contains(goBtn)) {
        e.preventDefault();
        const tab = goBtn.getAttribute("data-kb-go");
        if (!tab) return;
        navigate(tab, {
          soon: goBtn.getAttribute("data-kb-soon") || null,
          primary: goBtn.getAttribute("data-kb-primary") || null,
        });
        return;
      }
      const btn = e.target.closest("button");
      if (!btn || !root.contains(btn)) return;
      const label = (btn.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (label.includes("экипировать набор на барсика") || label.includes("equip set on barsik")) {
        e.preventDefault();
        toast(state.locale === "ru" ? "Набор экипирован на Барсика" : "Set equipped on Barsik");
      }
    });
  }
}

function renderClanPanel() {
  const summary = $("clanSummary");
  const list = $("clanMemberList");
  if (summary) {
    summary.textContent = state.clan
      ? `Клан «${state.clan.name}» · ${state.clan.members.length} уч.`
      : "Клана нет — создай ниже.";
  }
  if (list) {
    list.innerHTML = "";
    if (!state.clan) {
      list.innerHTML = `<div class="meta">Нет участников</div>`;
    } else {
      for (const name of state.clan.members) {
        const row = document.createElement("div");
        row.className = "mythfel-panel-card";
        row.innerHTML = `<strong>${name}</strong>`;
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "wire-btn";
        rm.textContent = "Убрать";
        rm.addEventListener("click", () => {
          state.clan.members = state.clan.members.filter((m) => m !== name);
          toast(`Убран: ${name}`);
          renderClanPanel();
          renderGuild();
        });
        row.appendChild(rm);
        list.appendChild(row);
      }
    }
  }
  const createBtn = $("btnClanCreate");
  if (createBtn && !createBtn.dataset.bound) {
    createBtn.dataset.bound = "1";
    createBtn.addEventListener("click", () => {
      const name = ($("clanNameInput")?.value || "").trim() || "Лапка Очага";
      state.clan = {
        name,
        members: [state.session?.userId || "local_smoke"],
        createdAt: Date.now(),
      };
      toast(`Клан «${name}» создан`);
      renderClanPanel();
      renderGuild();
    });
  }
  const disband = $("btnClanDisband");
  if (disband && !disband.dataset.bound) {
    disband.dataset.bound = "1";
    disband.addEventListener("click", () => {
      state.clan = null;
      toast("Клан распущен");
      renderClanPanel();
      renderGuild();
    });
  }
  const addBtn = $("btnClanAddMember");
  if (addBtn && !addBtn.dataset.bound) {
    addBtn.dataset.bound = "1";
    addBtn.addEventListener("click", () => {
      if (!state.clan) {
        toast("Сначала создай клан");
        return;
      }
      const name = ($("clanMemberInput")?.value || "").trim();
      if (!name) {
        toast("Введи ник");
        return;
      }
      if (state.clan.members.includes(name)) {
        toast("Уже в клане");
        return;
      }
      state.clan.members.push(name);
      if ($("clanMemberInput")) $("clanMemberInput").value = "";
      toast(`Добавлен: ${name}`);
      renderClanPanel();
      renderGuild();
    });
  }
}

function renderGuild() {
  ensureHudPanel(
    "viewGuild",
    "guildClanQuick",
    `<div class="mythfel-panel-head"><strong>Клан</strong><span class="meta" id="guildClanMeta"></span></div>
     <div class="mythfel-panel-actions">
       <button type="button" class="wire-btn" id="btnGuildCreateClan">Создать клан</button>
       <button type="button" class="wire-btn" id="btnGuildAddMember">+ Участник</button>
       <button type="button" class="wire-btn" id="btnGuildRemoveMember">− Участник</button>
       <button type="button" class="wire-btn" data-path="soon_clan" id="btnGuildOpenClan">Карточка клана</button>
     </div>
     <div id="guildMemberPreview" class="meta"></div>`,
  );
  const meta = $("guildClanMeta");
  if (meta) {
    meta.textContent = state.clan
      ? `«${state.clan.name}» · ${state.clan.members.length}`
      : "нет клана";
  }
  const preview = $("guildMemberPreview");
  if (preview) {
    preview.textContent = state.clan ? state.clan.members.join(", ") : "—";
  }
  const mk = (id, fn) => {
    const el = $(id);
    if (el && !el.dataset.bound) {
      el.dataset.bound = "1";
      el.addEventListener("click", fn);
    }
  };
  mk("btnGuildCreateClan", () => {
    if (state.clan) {
      toast(`Уже есть «${state.clan.name}»`);
      return;
    }
    state.clan = {
      name: "Лапка Очага",
      members: [state.session?.userId || "local_smoke"],
      createdAt: Date.now(),
    };
    toast("Клан создан");
    renderGuild();
  });
  mk("btnGuildAddMember", () => {
    if (!state.clan) {
      toast("Сначала создай клан");
      return;
    }
    const name = `Участник-${state.clan.members.length + 1}`;
    state.clan.members.push(name);
    toast(`Добавлен: ${name}`);
    renderGuild();
  });
  mk("btnGuildRemoveMember", () => {
    if (!state.clan || state.clan.members.length <= 1) {
      toast("Некого убирать (остался лидер)");
      return;
    }
    const removed = state.clan.members.pop();
    toast(`Убран: ${removed}`);
    renderGuild();
  });
  mk("btnGuildOpenClan", () => navigate("soon_clan", { soon: "clan_boss" }));

  const host = $("guildBattleHost");
  if (!host) return;
  host.innerHTML = "";
  const title = document.createElement("div");
  title.className = "mission-stage";
  title.textContent = t("guild.battle.title", "Бой гильдий (GvG)");
  host.appendChild(title);
  const lead = document.createElement("p");
  lead.className = "meta mb-2";
  lead.textContent = t(
    "guild.battle.lead",
    "3–12 котов на сторону. Матчмейкинг gated; размер 3 → демо 3v3 на ядре боя.",
  );
  host.appendChild(lead);
  const sizes = document.createElement("div");
  sizes.className = "grid grid-cols-3 gap-2 mb-2";
  for (const n of [3, 6, 12]) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mission-fight";
    if (state.guildBattleSize === n) b.classList.add("ring-1", "ring-primary");
    b.innerHTML = `<strong>${n}</strong><div class="meta">${n === 3 ? "core OK" : "gated"}</div>`;
    b.addEventListener("click", () => {
      state.guildBattleSize = n;
      renderGuild();
    });
    sizes.appendChild(b);
  }
  host.appendChild(sizes);
  const go = document.createElement("button");
  go.type = "button";
  go.className = "mission-fight";
  go.id = "btnGuildBattleStart";
  go.innerHTML = `<strong>${t("guild.battle.start", "В бой гильдий")}</strong><div class="meta">${
    state.guildBattleSize === 3 ? "demo 3v3 · CreatePvE" : "matchmaking gated"
  }</div>`;
  go.addEventListener("click", () => startGuildBattle());
  host.appendChild(go);
  const tip = document.createElement("button");
  tip.type = "button";
  tip.className = "mission-fight";
  tip.innerHTML = `<strong>${t("guild.clan_boss", "Клан-босс")}</strong><div class="meta">Soon · не GvG</div>`;
  tip.addEventListener("click", () => navigate("soon_clan", { soon: "clan_boss" }));
  host.appendChild(tip);
}

/** Soft-launch hearth names (display only — combat stays server-side). */
const CAT_SHEET_NAMES = {
  starter_tank_stone: "Рыжик Огненный",
  starter_fighter_fire: "Барсик Громовержец",
  starter_support_water: "Мурка Водная",
  shop_tank_fire: "Щит-жара",
  shop_tank_water: "Пробой-прилив",
  shop_tank_wind: "Щит-вихрь",
  shop_fighter_fire: "Парные когти",
  shop_fighter_water: "Молот прилива",
  shop_fighter_wind: "Ветряной размах",
  shop_assassin_fire: "Тень-жар",
  shop_assassin_water: "Охотник тыла",
  shop_assassin_wind: "Ядовитый порыв",
  shop_ranger_fire: "Охотник",
  shop_ranger_water: "Град капель",
  shop_ranger_wind: "Метка ветра",
  shop_mage_fire: "Огненный шар",
  shop_mage_water: "Ледяной взор",
  shop_mage_wind: "Цепной порыв",
  shop_support_fire: "Целительный жар",
  shop_support_water: "Чистый родник",
  shop_support_wind: "Попутный шквал",
  bot_practice_tank_a: "Дубовый",
  bot_practice_fighter_a: "Берсерк",
  bot_practice_support_a: "Тотем",
};

/**
 * Full-body lobby portraits — elven 18 (6 roles × fire/water/wind).
 * Studio cutout + shared tavern hearth (`bg/tavern-shared.webp`). Breed map: fire→fire, water→ice, wind→stone.
 */
const CAT_HERO_ART = {
  shop_tank_fire: "/stitch-assets/cat-heroes/tank-fire.webp?v=cel14",
  shop_tank_water: "/stitch-assets/cat-heroes/tank-water.webp?v=cel14",
  shop_tank_wind: "/stitch-assets/cat-heroes/tank-wind.webp?v=cel14",
  shop_fighter_fire: "/stitch-assets/cat-heroes/fighter-fire.webp?v=cel14",
  shop_fighter_water: "/stitch-assets/cat-heroes/fighter-water.webp?v=cel14",
  shop_fighter_wind: "/stitch-assets/cat-heroes/fighter-wind.webp?v=cel14",
  shop_assassin_fire: "/stitch-assets/cat-heroes/assassin-fire.webp?v=cel28",
  shop_assassin_water: "/stitch-assets/cat-heroes/assassin-water.webp?v=cel14",
  shop_assassin_wind: "/stitch-assets/cat-heroes/assassin-wind.webp?v=cel14",
  shop_ranger_fire: "/stitch-assets/cat-heroes/ranger-fire.webp?v=cel14",
  shop_ranger_water: "/stitch-assets/cat-heroes/ranger-water.webp?v=cel14",
  shop_ranger_wind: "/stitch-assets/cat-heroes/ranger-wind.webp?v=cel14",
  shop_mage_fire: "/stitch-assets/cat-heroes/mage-fire.webp?v=cel28",
  shop_mage_water: "/stitch-assets/cat-heroes/mage-water.webp?v=cel14",
  shop_mage_wind: "/stitch-assets/cat-heroes/mage-wind.webp?v=cel14",
  shop_support_fire: "/stitch-assets/cat-heroes/support-fire.webp?v=cel14",
  shop_support_water: "/stitch-assets/cat-heroes/support-water.webp?v=cel28",
  shop_support_wind: "/stitch-assets/cat-heroes/support-wind.webp?v=cel14",
  starter_tank_stone: "/stitch-assets/cat-heroes/tank-fire.webp?v=cel14",
  starter_fighter_fire: "/stitch-assets/cat-heroes/fighter-fire.webp?v=cel14",
  starter_support_water: "/stitch-assets/cat-heroes/support-water.webp?v=cel28",
};

/** Fight board art — studio cutouts without tavern (D-037; RGBA cutouts). */
const CAT_HERO_BATTLE_ART = {
  shop_tank_fire: "/stitch-assets/cat-heroes/battle/tank-fire.webp?v=cel14",
  shop_tank_water: "/stitch-assets/cat-heroes/battle/tank-water.webp?v=cel14",
  shop_tank_wind: "/stitch-assets/cat-heroes/battle/tank-wind.webp?v=cel14",
  shop_fighter_fire: "/stitch-assets/cat-heroes/battle/fighter-fire.webp?v=cel14",
  shop_fighter_water: "/stitch-assets/cat-heroes/battle/fighter-water.webp?v=cel14",
  shop_fighter_wind: "/stitch-assets/cat-heroes/battle/fighter-wind.webp?v=cel14",
  shop_assassin_fire: "/stitch-assets/cat-heroes/battle/assassin-fire.webp?v=cel28",
  shop_assassin_water: "/stitch-assets/cat-heroes/battle/assassin-water.webp?v=cel14",
  shop_assassin_wind: "/stitch-assets/cat-heroes/battle/assassin-wind.webp?v=cel14",
  shop_ranger_fire: "/stitch-assets/cat-heroes/battle/ranger-fire.webp?v=cel14",
  shop_ranger_water: "/stitch-assets/cat-heroes/battle/ranger-water.webp?v=cel14",
  shop_ranger_wind: "/stitch-assets/cat-heroes/battle/ranger-wind.webp?v=cel14",
  shop_mage_fire: "/stitch-assets/cat-heroes/battle/mage-fire.webp?v=cel28",
  shop_mage_water: "/stitch-assets/cat-heroes/battle/mage-water.webp?v=cel14",
  shop_mage_wind: "/stitch-assets/cat-heroes/battle/mage-wind.webp?v=cel14",
  shop_support_fire: "/stitch-assets/cat-heroes/battle/support-fire.webp?v=cel14",
  shop_support_water: "/stitch-assets/cat-heroes/battle/support-water.webp?v=cel28",
  shop_support_wind: "/stitch-assets/cat-heroes/battle/support-wind.webp?v=cel14",
  starter_tank_stone: "/stitch-assets/cat-heroes/battle/tank-fire.webp?v=cel14",
  starter_fighter_fire: "/stitch-assets/cat-heroes/battle/fighter-fire.webp?v=cel14",
  starter_support_water: "/stitch-assets/cat-heroes/battle/support-water.webp?v=cel28",
  // Practice dummies — dedicated no-bg mannequins (D-037 fight-only).
  bot_practice_tank_a: "/stitch-assets/dojo/battle/dummy-oak-knight.webp?v=cut2",
  bot_practice_fighter_a: "/stitch-assets/dojo/battle/dummy-straw-berserk.webp?v=cut2",
  bot_practice_support_a: "/stitch-assets/dojo/battle/dummy-stone-totem.webp?v=cut2",
};

/** Lobby JPG + battle WebP fallbacks when primary cutout 404s. */
const PRACTICE_DUMMY_ART_FALLBACKS = {
  bot_practice_tank_a: [
    "/stitch-assets/dojo/battle/dummy-oak-knight.webp?v=cut2",
    "/stitch-assets/dojo/dummy-oak-knight.webp",
  ],
  bot_practice_fighter_a: [
    "/stitch-assets/dojo/battle/dummy-straw-berserk.webp?v=cut2",
    "/stitch-assets/dojo/dummy-straw-berserk.webp",
  ],
  bot_practice_support_a: [
    "/stitch-assets/dojo/battle/dummy-stone-totem.webp?v=cut2",
    "/stitch-assets/dojo/dummy-stone-totem.webp",
  ],
};

/** Set fight portrait src; on error walk fallbacks (practice dummies / missing cutouts). */
function bindBattleUnitImg(img, primarySrc, fallbackSrcs = []) {
  if (!img || !primarySrc) return;
  const chain = [primarySrc, ...fallbackSrcs].filter(Boolean);
  let i = 0;
  const apply = () => {
    if (i >= chain.length) return;
    img.onerror =
      i < chain.length - 1
        ? () => {
            i += 1;
            apply();
          }
        : null;
    img.src = chain[i];
  };
  apply();
}

const CAT_HERO_BLURB = {
  shop_tank_fire: "Танк · огонь: taunt + poke. Карты «Оскал жара» / «Удар щита-жара» (N=6).",
  shop_tank_water: "Танк · вода: pierce/fragile. Карты «Трещина волны» / «Хвост-пробой» (N=6).",
  shop_tank_wind: "Танк · ветер: taunt + reflect. Карты «Рёв ветра» / «Щит-вихрь» (N=6).",
  shop_fighter_fire: "Боец · огонь: burst crit. Карты «Искрящий взгляд» / «Двойной удар» (N=6).",
  shop_fighter_water: "Боец · вода: heavy smash. Карты «Молот прилива» / «Двуручный шквал» (N=6).",
  shop_fighter_wind: "Боец · ветер: hybrid cleave. Карты «Слух строя» / «Ветряной размах» (N=6).",
  shop_assassin_fire: "Ассасин · огонь: stealth crit. Карты «Теневой укус» / «Удар из тени» (N=6).",
  shop_assassin_water: "Ассасин · вода: backline execute. Карты «Прицел в спину» / «Казнь сзади» (N=6).",
  shop_assassin_wind: "Ассасин · ветер: poison spread. Карты «Глаза сквозняка» / «Шквал яда» (N=6).",
  shop_ranger_fire: "Стрелок · огонь: hunter lowest_hp. Карты «Глаз добычи» / «Огненная стрела» (N=6).",
  shop_ranger_water: "Стрелок · вода: mass volley. Карты «Град капель» / «Волна стрел» (N=6).",
  shop_ranger_wind: "Стрелок · ветер: mark + pierce. Карты «Метка ветра» / «Стрела-шквал» (N=6).",
  shop_mage_fire: "Маг · огонь: AoE + vuln. Карты «Огненный шар» / «Волна жара» (N=6).",
  shop_mage_water: "Маг · вода: freeze control. Карты «Ледяной взор» / «Буря льда» (N=6).",
  shop_mage_wind: "Маг · ветер: hybrid bolt. Карты «Разряд» / «Цепной порыв» (N=6).",
  shop_support_fire: "Саппорт · огонь: heal + smite. Карты «Целительный жар» / «Праведный ожог» (N=6).",
  shop_support_water: "Саппорт · вода: heal + cleanse. Карты «Целительный взгляд» / «Уши очищения» (N=6).",
  shop_support_wind: "Саппорт · ветер: heal + ATK buff. Карты «Вдохновляющий взор» / «Попутный шквал» (N=6).",
};

function catHeroArt(templateId) {
  return CAT_HERO_ART[templateId] || null;
}

/** Lightweight 320px WebP thumbnail for hero lists, cards, rosters, and grids. */
function catHeroThumb(templateId) {
  const full = catHeroArt(templateId);
  if (!full) return null;
  // thumbs/ regenerated from cel plates — bust stale tavern icons
  return full
    .replace("/cat-heroes/", "/cat-heroes/thumbs/")
    .replace(/\?v=[^&]*/, "?v=cel28");
}

/** No-background sprite for live battle boards only (D-037). */
function catHeroBattleArt(templateId) {
  return CAT_HERO_BATTLE_ART[templateId] || catHeroArt(templateId);
}

/** PvE monster cutouts by role (MF-152). Fallback when faction unknown. */
const MONSTER_BATTLE_BY_ROLE = {
  tank: [
    "/stitch-assets/monsters/battle/tank-a.webp",
    "/stitch-assets/monsters/battle/tank-b.webp",
    "/stitch-assets/monsters/battle/tank-c.webp",
    "/stitch-assets/monsters/battle/tank-d.webp",
  ],
  fighter: [
    "/stitch-assets/monsters/battle/fighter-a.webp",
    "/stitch-assets/monsters/battle/fighter-b.webp",
    "/stitch-assets/monsters/battle/fighter-c.webp",
    "/stitch-assets/monsters/battle/fighter-d.webp",
    "/stitch-assets/monsters/battle/fighter-e.webp",
    "/stitch-assets/monsters/battle/fighter-f.webp",
    "/stitch-assets/monsters/battle/fighter-g.webp",
    "/stitch-assets/monsters/battle/fighter-h.webp",
  ],
  support: [
    "/stitch-assets/monsters/battle/support-a.webp",
    "/stitch-assets/monsters/battle/support-b.webp",
    "/stitch-assets/monsters/battle/support-c.webp",
  ],
  assassin: [
    "/stitch-assets/monsters/battle/assassin-a.webp",
    "/stitch-assets/monsters/battle/assassin-b.webp",
  ],
  ranger: [
    "/stitch-assets/monsters/battle/ranger-a.webp",
    "/stitch-assets/monsters/battle/ranger-b.webp",
  ],
  mage: ["/stitch-assets/monsters/battle/mage-a.webp"],
};

/**
 * D-039 faction → role cutouts. Ch1 = обычные/серые псы (not red/zombie/ghost).
 * Pitboss key overrides role pool when templateId includes pitboss.
 */
const MONSTER_BATTLE_BY_FACTION = {
  dogs: {
    // D-076: ordinary iron dogs (no toxic slime — that look is ch4). Facing via applySpriteFacing.
    tank: ["/stitch-assets/monsters/battle/tank-b.webp?v=df2"],
    // Grey dual-club fighter-h (обычный пёс). Do NOT use fighter-b — that dual-axe red plate
    // is the ch3 red-dog look (Andrew: ch1 showed «красный пёс»).
    fighter: ["/stitch-assets/monsters/battle/fighter-h.webp?v=df2"],
    // Ch1 dog archers: grey canine only. Never ranger-b (frost wolf = ch2 Ледяные Пещеры).
    ranger: ["/stitch-assets/monsters/battle/ranger-a.webp?v=df2"],
    // No dog support in PvE roster (Andrew plan).
    pitboss: ["/stitch-assets/monsters/battle/tank-d.webp?v=df2"],
  },
  wolves: {
    // Ice wolves — dark-fantasy redraw (not cartoon cel). Facing via faceleft plates.
    tank: ["/stitch-assets/monsters/battle/wolf-tank-cutout-faceleft.webp?v=df1"],
    ranger: ["/stitch-assets/monsters/battle/wolf-fighter-cutout-faceleft.webp?v=df1"],
    support: ["/stitch-assets/monsters/battle/wolf-support-cutout-faceleft.webp?v=df1"],
    pitboss: ["/stitch-assets/monsters/battle/wolf-pitboss-cutout-faceleft.webp?v=df1"],
  },
  red_dogs: {
    // Ch3: scarlet kennel — crimson armor / fire blades (distinct from ch1 iron dogs).
    tank: ["/stitch-assets/monsters/battle/redd-tank-cutout-faceleft.webp?v=df2"],
    fighter: ["/stitch-assets/monsters/battle/redd-fighter-cutout-faceleft.webp?v=df2"],
    assassin: ["/stitch-assets/monsters/battle/redd-support-cutout-faceleft.webp?v=df2"],
    pitboss: ["/stitch-assets/monsters/battle/redd-pitboss-cutout-faceleft.webp?v=df2"],
  },
  zombies: {
    // Ch4 plague undead — toxic green / rotting (must not look like ch1 iron dogs).
    tank: ["/stitch-assets/monsters/battle/zombie-tank-cutout.webp?v=df2"],
    fighter: ["/stitch-assets/monsters/battle/zombie-fighter-cutout.webp?v=df2"],
    assassin: ["/stitch-assets/monsters/battle/zombie-support-cutout.webp?v=df2"],
    support: ["/stitch-assets/monsters/battle/zombie-support-cutout.webp?v=df2"],
    pitboss: ["/stitch-assets/monsters/battle/zombie-pitboss-cutout-faceleft.webp?v=df2"],
  },
  ghosts: {
    // Ch5 spectral cyan/purple — distinct from living dogs and zombies.
    tank: ["/stitch-assets/monsters/battle/ghost-tank-cutout.webp?v=df2"],
    fighter: ["/stitch-assets/monsters/battle/ghost-fighter-cutout.webp?v=df2"],
    support: ["/stitch-assets/monsters/battle/ghost-support-cutout.webp?v=df2"],
    pitboss: ["/stitch-assets/monsters/battle/ghost-pitboss-cutout.webp?v=df2"],
  },
  // Raid factions (docs/raids) — PNG cutouts 2026-11-22 + missing role cutouts
  solar_lions: {
    tank: ["/stitch-assets/monsters/battle/solar-lion-tank-cutout.webp?v=raid1"],
    fighter: ["/stitch-assets/monsters/battle/solar-lion-fighter-cutout.webp?v=raid1"],
    support: ["/stitch-assets/monsters/battle/solar-lion-support-cutout.webp?v=raid2"],
    pitboss: ["/stitch-assets/monsters/battle/myaurra-pitboss-cutout.webp?v=raid1"],
  },
  deep_lynxes: {
    tank: ["/stitch-assets/monsters/battle/deep-lynx-tank-cutout.webp?v=raid1"],
    fighter: ["/stitch-assets/monsters/battle/deep-lynx-fighter-cutout.webp?v=raid2"],
    support: ["/stitch-assets/monsters/battle/deep-lynx-support-cutout.webp?v=raid1"],
    pitboss: ["/stitch-assets/monsters/battle/talass-pitboss-cutout.webp?v=raid1"],
  },
  kitsune_ash: {
    tank: ["/stitch-assets/monsters/battle/kitsune-tank-cutout.webp?v=raid2"],
    fighter: ["/stitch-assets/monsters/battle/kitsune-fighter-cutout.webp?v=raid1"],
    support: ["/stitch-assets/monsters/battle/kitsune-support-cutout.webp?v=raid1"],
    pitboss: ["/stitch-assets/monsters/battle/vulcan-pitboss-cutout.webp?v=raid1"],
  },
};

const MONSTER_FACTION_BY_CHAPTER = ["dogs", "wolves", "red_dogs", "zombies", "ghosts"];

function monsterFactionFromTid(tid) {
  const s = String(tid || "");
  if (s.includes("bot_dog") || s.includes("pitboss_dog")) return "dogs";
  if (s.includes("bot_wolf") || s.includes("pitboss_wolf")) return "wolves";
  if (s.includes("bot_redd") || s.includes("pitboss_redd")) return "red_dogs";
  if (s.includes("bot_zomb") || s.includes("pitboss_zomb")) return "zombies";
  if (s.includes("bot_ghost") || s.includes("pitboss_ghost")) return "ghosts";
  if (
    s.includes("bot_solar") ||
    s.includes("pitboss_myaurra") ||
    s.includes("pitboss_solar") ||
    s.includes("myaurra")
  ) {
    return "solar_lions";
  }
  if (
    s.includes("bot_lynx") ||
    s.includes("pitboss_talass") ||
    s.includes("pitboss_lynx") ||
    s.includes("talass")
  ) {
    return "deep_lynxes";
  }
  if (
    s.includes("bot_kitsune") ||
    s.includes("pitboss_vulcan") ||
    s.includes("pitboss_kitsune") ||
    s.includes("vulcan")
  ) {
    return "kitsune_ash";
  }
  const ch = Math.max(1, Math.min(5, Number(state.pveChapter) || 1));
  return MONSTER_FACTION_BY_CHAPTER[ch - 1] || "dogs";
}

/** Species noun for death overlay (CSS uppercases). Dummies / PvE·dungeon·raid bots. */
const MONSTER_SPECIES_RU = {
  dogs: "пёс",
  wolves: "волк",
  red_dogs: "пёс",
  zombies: "зомби",
  ghosts: "призрак",
  solar_lions: "лев",
  deep_lynxes: "рысь",
  kitsune_ash: "кицунэ",
};

/** Fatality line over a dead unit: манекен / species / котик. */
function unitFatalityLabel(u) {
  const tid = String(unitTemplateId(u) || "");
  const id = String(u?.id || "");
  if (tid.includes("bot_practice") || id.includes("bot_practice")) {
    return "манекен отдыхает";
  }
  if (tid.startsWith("bot_") || id.startsWith("bot_") || tid.includes("pitboss")) {
    const species = MONSTER_SPECIES_RU[monsterFactionFromTid(tid)] || "монстр";
    return `${species} отдыхает`;
  }
  return "котик отдыхает";
}

function hashPickArt(key, pool) {
  if (!pool?.length) return null;
  const s = String(key || "");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // >>>0: Math.imul is signed; negative `%` would yield undefined slots.
  return pool[(h >>> 0) % pool.length];
}

/** Coop-dungeon boss cutout aliases (unique stage ids → named files). */
const DUNGEON_BOSS_BATTLE_ART = {
  dungeon_scarlet: ["/stitch-assets/monsters/battle/dungeon-scarlet-boss-cutout-faceleft.webp?v=df1"],
  dungeon_howl: ["/stitch-assets/monsters/battle/dungeon-howl-boss-cutout-faceleft.webp?v=df1"],
  dungeon_whisper: [
    "/stitch-assets/monsters/battle/dungeon-whisper-boss-cutout-faceleft.webp?v=df1",
    "/stitch-assets/monsters/battle/dungeon-whisper-echo-boss-cutout-faceleft.webp?v=df1",
  ],
};

function dungeonBossArtPool(tid) {
  const s = String(tid || "");
  if (s.includes("dungeon_scarlet")) return DUNGEON_BOSS_BATTLE_ART.dungeon_scarlet;
  if (s.includes("dungeon_howl")) return DUNGEON_BOSS_BATTLE_ART.dungeon_howl;
  if (s.includes("dungeon_whisper")) return DUNGEON_BOSS_BATTLE_ART.dungeon_whisper;
  return null;
}

function monsterBattleArt(unit) {
  const role = String(unit?.role || "").toLowerCase();
  const tid = unitTemplateId(unit);
  const dungeonPool = dungeonBossArtPool(tid);
  if (dungeonPool?.length) return hashPickArt(tid || unit?.id || role, dungeonPool);
  const faction = monsterFactionFromTid(tid);
  const byFaction = MONSTER_BATTLE_BY_FACTION[faction];
  const isPitboss = String(tid || "").includes("pitboss");
  const pool =
    (isPitboss && byFaction?.pitboss) ||
    byFaction?.[role] ||
    MONSTER_BATTLE_BY_ROLE[role] ||
    MONSTER_BATTLE_BY_ROLE.fighter;
  return hashPickArt(tid || unit?.id || role, pool);
}

/** Live-fight art: explicit map → PvE bot monsters by role → cat cutouts. D-037. */
function battleUnitArt(unit) {
  if (!unit) return null;
  const tid = unitTemplateId(unit);
  if (tid && Object.prototype.hasOwnProperty.call(CAT_HERO_BATTLE_ART, tid)) {
    return CAT_HERO_BATTLE_ART[tid];
  }
  if (String(tid).startsWith("bot_") || String(unit.id || "").startsWith("bot_")) {
    return monsterBattleArt(unit);
  }
  return catHeroBattleArt(tid);
}

/**
 * Sprite facing (D-047 · supersedes board part of D-040 / MF-170):
 * Live board: LEFT column → face RIGHT; RIGHT column → face LEFT (toward center).
 * Non-board forms: cats → right; dummies/monsters → left (type default).
 * Flip via `.mf-sprite-face.is-flipped` only when native art ≠ desired.
 * New assets: add slug to *_NATIVE_FACE_LEFT only if the file is authored facing left.
 */
/**
 * Authored-left cat battle/portrait slugs. Default native = RIGHT.
 * Locked (D-076): ally column must face RIGHT — list only files whose opaque-mass bias is left
 * so applySpriteFacing flips them toward the enemy. Do not list native-right tanks / ranger-fire / etc.
 */
const CAT_NATIVE_FACE_LEFT = new Set([
  "tank-a", // legacy shield plate
  "fighter-b", // tiger plate, three-quarter left
  // Elven-18 cel10 remakes authored facing RIGHT — do not list (D-047 ally face-right)
]);
/**
 * Practice dummy battle cutouts (cut2) are authored facing LEFT (lobby shows them unflipped).
 * List so board-right foes keep face-left toward allies — empty set wrongly flipped them away.
 */
const DUMMY_NATIVE_FACE_LEFT = new Set([
  "dummy-oak-knight",
  "dummy-straw-berserk",
  "dummy-stone-totem",
]);
/**
 * Authored-left monster cutouts. Default native = RIGHT → flip for board-right (face left).
 * 2026-11-22: roster faces left toward cats. Native-left originals + *-faceleft rebakes
 * (flopped right-authored files) — all listed so CSS does not flip them away from center.
 */
const MONSTER_NATIVE_FACE_LEFT = new Set([
  // Originals already facing left
  "assassin-b",
  "fighter-a",
  "fighter-f",
  "ranger-b",
  "support-a",
  "wolf-support-cutout",
  "wolf-pitboss-cutout",
  "redd-fighter-cutout",
  "redd-tank-cutout",
  "redd-support-cutout",
  "redd-pitboss-cutout",
  "zombie-pitboss-cutout",
  "dungeon-scarlet-boss-cutout",
  "dungeon-scarlet-boss-cutout-faceleft",
  "dungeon-howl-boss-cutout",
  "dungeon-howl-boss-cutout-faceleft",
  "dungeon-whisper-boss-cutout",
  "dungeon-whisper-boss-cutout-faceleft",
  "dungeon-whisper-echo-boss-cutout-faceleft",
  // Raid cutouts (authored left / three-quarter left · 2026-11-22)
  "myaurra-pitboss-cutout",
  "talass-pitboss-cutout",
  "vulcan-pitboss-cutout",
  "solar-lion-tank-cutout",
  "solar-lion-fighter-cutout",
  "solar-lion-support-cutout",
  "deep-lynx-tank-cutout",
  "deep-lynx-fighter-cutout",
  "deep-lynx-support-cutout",
  "kitsune-tank-cutout",
  "kitsune-fighter-cutout",
  "kitsune-support-cutout",
  // Ch1 grey dogs — cel9 opaque navy-cut; authored facing LEFT
  "fighter-h",
  "ranger-a",
  "tank-b",
  "tank-d",
  "tank-b-faceleft",
  "tank-d-faceleft",
  "fighter-h-faceleft",
  "ranger-a-faceleft",
  "wolf-fighter-cutout-faceleft",
  "wolf-tank-cutout-faceleft",
  "wolf-support-cutout-faceleft",
  "wolf-pitboss-cutout-faceleft",
  "assassin-a-faceleft",
  "zombie-fighter-cutout-faceleft",
  "zombie-tank-cutout-faceleft",
  "zombie-support-cutout-faceleft",
  "zombie-pitboss-cutout-faceleft",
  "ghost-tank-cutout-faceleft",
  "ghost-fighter-cutout-faceleft",
  "ghost-support-cutout-faceleft",
  "ghost-pitboss-cutout-faceleft",
  "redd-tank-cutout-faceleft",
  "redd-fighter-cutout-faceleft",
  "redd-support-cutout-faceleft",
  "redd-pitboss-cutout-faceleft",
]);

function artSlugFromSrc(src) {
  const base = String(src || "")
    .split("?")[0]
    .split("/")
    .pop() || "";
  return base.replace(/\.(png|jpe?g|webp)$/i, "");
}

function isFoeSpriteUnit(unitOrTid) {
  if (unitOrTid == null) return false;
  if (typeof unitOrTid === "string") {
    const tid = unitOrTid;
    return tid.startsWith("bot_") || tid.includes("/dojo/") || tid.includes("/monsters/");
  }
  const tid = String(unitTemplateId(unitOrTid) || unitOrTid.templateId || "");
  const id = String(unitOrTid.id || "");
  if (tid.startsWith("bot_") || id.startsWith("bot_")) return true;
  const art = battleUnitArt(unitOrTid) || "";
  return art.includes("/dojo/") || art.includes("/monsters/");
}

/**
 * Desired face for a unit.
 * @param {object|string} unitOrKind unit | 'ally'|'foe'|'board-left'|'board-right'
 * @returns {'left'|'right'}
 */
function desiredSpriteFace(unitOrKind) {
  if (unitOrKind === "board-right" || unitOrKind === "enemy" || unitOrKind === "foe") return "left";
  if (unitOrKind === "board-left" || unitOrKind === "ally" || unitOrKind === "hero") return "right";
  // Live unit: side 0 = left column (face right), side 1 = right column (face left).
  if (unitOrKind && typeof unitOrKind === "object" && (unitOrKind.side === 0 || unitOrKind.side === 1)) {
    return unitOrKind.side === 0 ? "right" : "left";
  }
  return isFoeSpriteUnit(unitOrKind) ? "left" : "right";
}

function artNativeFace(src) {
  const path = String(src || "").split("?")[0];
  const slug = artSlugFromSrc(path);
  if (path.includes("/monsters/")) {
    return MONSTER_NATIVE_FACE_LEFT.has(slug) ? "left" : "right";
  }
  if (path.includes("/dojo/")) {
    return DUMMY_NATIVE_FACE_LEFT.has(slug) ? "left" : "right";
  }
  // cat-heroes framed + battle cutouts
  return CAT_NATIVE_FACE_LEFT.has(slug) ? "left" : "right";
}

function spriteNeedsFaceFlip(artSrc, desiredFace) {
  return artNativeFace(artSrc) !== desiredFace;
}

/** Ensure img sits in `.mf-sprite-face` wrapper; toggle `.is-flipped` for scaleX(-1). */
function applySpriteFacing(imgOrRoot, { artSrc, desiredFace, unit } = {}) {
  if (!imgOrRoot) return null;
  const img =
    imgOrRoot.tagName === "IMG"
      ? imgOrRoot
      : imgOrRoot.querySelector?.("img.mf-battle-cutout, img.mf-hero-sprite, .mf-sprite-face img, img");
  if (!img) return null;
  const src = artSrc || img.getAttribute("src") || "";
  const desired = desiredFace || desiredSpriteFace(unit);
  let face = img.closest?.(".mf-sprite-face");
  if (!face) {
    face = document.createElement("span");
    face.className = "mf-sprite-face";
    img.replaceWith(face);
    face.appendChild(img);
  }
  const flip = spriteNeedsFaceFlip(src, desired);
  face.classList.toggle("is-flipped", flip);
  face.dataset.face = desired;
  // Inline backup: some Tailwind `transform` utilities can otherwise win the cascade.
  face.style.transform = flip ? "scaleX(-1)" : "";
  return face;
}

function spriteFaceHtml(imgHtml, { artSrc, desiredFace }) {
  const flip = spriteNeedsFaceFlip(artSrc, desiredFace) ? " is-flipped" : "";
  return `<span class="mf-sprite-face${flip}" data-face="${desiredFace}">${imgHtml}</span>`;
}

const HOME_SLOT_PIN = {
  helm: "is-tl",
  armor: "is-ml",
  cloak: "is-bl",
  boots: "is-bc",
  weapon: "is-tr",
  shield: "is-mr",
  belt: "is-br",
  ring: "is-br2",
};
const CAT_ROLE_RU = {
  tank: "Страж",
  fighter: "Боец",
  assassin: "Убийца",
  ranger: "Следопыт",
  mage: "Чародей",
  support: "Поддержка",
  farm: "Двор",
};
const CAT_ELEMENT_RU = {
  stone: "Камень",
  fire: "Огонь",
  water: "Вода",
  wind: "Ветер",
  bolt: "Молния",
  grass: "Трава",
  ice: "Лёд",
};
const CAT_ELEMENT_GEN = {
  stone: "камня",
  fire: "огня",
  water: "воды",
  wind: "ветра",
  bolt: "молнии",
  grass: "травы",
  ice: "льда",
};
const HOME_SLOT_ORDER = ["helm", "armor", "cloak", "boots", "weapon", "shield", "belt", "ring"];
const HOME_SLOT_LEFT = ["helm", "armor", "cloak", "boots"];
const HOME_SLOT_RIGHT = ["weapon", "shield", "belt", "ring"];
const HOME_SLOT_RU = {
  helm: "Шлем",
  armor: "Доспех",
  cloak: "Плащ",
  boots: "Сапоги",
  weapon: "Оружие",
  shield: "Щит",
  belt: "Пояс",
  ring: "Кольцо",
};
const HOME_RARITY_RU = { mythic: "Миф", epic: "Эпик", rare: "Редк", common: "Обыч" };
/** Color armor sets: piece totals + 3-piece set bonus (flat, combat scale). */
const HOME_SET_RU = HOME_SET_RU_SEED;

function formatGearBonuses(item) {
  if (!item) return "";
  const enh = gearEnhanceFlat(item);
  const parts = [];
  const atk = (item.atk || 0) + enh.atk;
  const def = (item.def || 0) + enh.def;
  const hp = (item.hp || 0) + enh.hp;
  const spd = (item.spd || 0) + enh.spd;
  if (atk) parts.push(`+${atk} ATK`);
  if (def) parts.push(`+${def} DEF`);
  if (hp) parts.push(`+${hp} HP`);
  if (spd) parts.push(`+${spd} SPD`);
  if (item.crit) parts.push(`+${item.crit} crit`);
  if (item.enhance) parts.push(`+${item.enhance}`);
  return parts.join(" · ");
}

function armorSetTotals(setId) {
  const lane = state.equipLane || "pve";
  const pieces = (state.gearCatalog || []).filter(
    (g) =>
      g.set === setId &&
      gearLaneOf(g) === lane &&
      ["helm", "armor", "cloak", "belt", "boots"].includes(g.slot),
  );
  const tot = { atk: 0, def: 0, hp: 0, spd: 0 };
  for (const p of pieces) {
    tot.atk += p.atk || 0;
    tot.def += p.def || 0;
    tot.hp += p.hp || 0;
    tot.spd += p.spd || 0;
  }
  return tot;
}

function emptyEquipSlots() {
  return Object.fromEntries(HOME_SLOT_ORDER.map((slot) => [slot, null]));
}

function catSheetName(cat) {
  if (CAT_SHEET_NAMES[cat.templateId]) return CAT_SHEET_NAMES[cat.templateId];
  const parts = String(cat.templateId || "").split("_");
  const role = parts.find((part) => CAT_ROLE_RU[part]);
  const element = parts.find((part) => CAT_ELEMENT_RU[part]);
  if (role && element) return `${CAT_ROLE_RU[role]} ${CAT_ELEMENT_GEN[element] || CAT_ELEMENT_RU[element].toLowerCase()}`;
  return cat.templateId || cat.catId;
}

function sheetPower(stats) {
  // HP/DEF/SPD matter on sheet; ATK is catalog (sim hit = card.Atk, not unit.Atk).
  return stats.hp * 4 + stats.atk * 1 + stats.def * 5 + stats.spd * 3;
}

function formatSheetNum(n) {
  return String(n ?? "—").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function equipBest(catId) {
  if (!catId) return;
  const map = equipMapForLane();
  if (!map[catId]) map[catId] = emptyEquipSlots();
  for (const slot of HOME_SLOT_ORDER) {
    const candidates = state.gearCatalog
      .filter((item) => item.slot === slot && canEquipItem(catId, item))
      .sort((a, b) => b.atk + b.hp + b.def + b.spd - (a.atk + a.hp + a.def + a.spd));
    const prev = map[catId][slot];
    map[catId][slot] = null;
    const best = candidates.find((item) => gearAvailableQty(item) > 0);
    map[catId][slot] = best ? best.id : prev;
  }
  syncEquippedAlias();
  toast("Лучшее надето (с учётом класса · стеки)");
  persistGearStub();
  renderAll();
}

/** Dress full color armor set (helm/armor/cloak/belt/boots). Weapons stay class-gated separately. */
function equipArmorSet(catId, setId) {
  if (!catId || !setId) return false;
  const map = equipMapForLane();
  if (!map[catId]) map[catId] = emptyEquipSlots();
  const armorSlots = ["helm", "armor", "cloak", "belt", "boots"];
  let worn = 0;
  for (const slot of armorSlots) {
    const piece = state.gearCatalog.find(
      (g) => g.set === setId && g.slot === slot && canEquipItem(catId, g),
    );
    if (!piece) continue;
    const prev = map[catId][slot];
    map[catId][slot] = null;
    if (gearAvailableQty(piece) <= 0) {
      map[catId][slot] = prev;
      continue;
    }
    map[catId][slot] = piece.id;
    worn += 1;
  }
  syncEquippedAlias();
  const meta = HOME_SET_RU[setId];
  const label = meta?.name || setId;
  const tot = armorSetTotals(setId);
  const armorLine = meta?.armor || `+${tot.def} DEF · +${tot.hp} HP`;
  const bonusNote = worn >= 3 && meta?.bonus ? ` · ${meta.bonus}` : "";
  toast(worn ? `${label}: ${worn}/5 · ${armorLine}${bonusNote}` : `${label}: нет свободных частей`);
  persistGearStub();
  renderHome();
  renderEquipCards();
  renderAll();
  return worn > 0;
}

function unequipAll(catId) {
  const eq = state.equippedByCat[catId];
  if (!eq) return;
  for (const slot of HOME_SLOT_ORDER) eq[slot] = null;
  toast("Слоты сняты");
  persistGearStub();
  renderAll();
}

function salvageItem(itemId) {
  const item = state.gearCatalog.find((g) => g.id === itemId);
  if (!item) return;
  for (const eq of Object.values(state.equippedByCat)) {
    for (const slot of Object.keys(eq)) {
      if (eq[slot] === itemId) eq[slot] = null;
    }
  }
  state.gearCatalog = state.gearCatalog.filter((g) => g.id !== itemId);
  if (state.homeBagFocus === itemId) state.homeBagFocus = null;
  if (state.barnFocus === itemId) state.barnFocus = null;
  toast(`${item.name} переплавлен`);
  persistGearStub();
  renderAll();
}

function itemPower(item) {
  if (!item) return 0;
  return (item.atk || 0) + (item.hp || 0) + (item.def || 0) * 2 + (item.spd || 0) * 3;
}

const BARN_SOON_KINDS = new Set(["blueprint"]);
const BARN_RARITIES = [
  { id: "all", label: "Все" },
  { id: "mythic", label: "Мифик" },
  { id: "legendary", label: "Легенда" },
  { id: "epic", label: "Эпик" },
  { id: "rare", label: "Редк" },
  { id: "common", label: "Обычн" },
];
const BARN_RARITY_RU = {
  mythic: "Миф",
  legendary: "Легенда",
  epic: "Эпик",
  rare: "Редк",
  common: "Обычн",
};
const BARN_KIND_RU = {
  armor: "Броня",
  weapon: "Оружие",
  farm: "Добыча / ферма",
  tool: "Инструмент",
  potion: "Зелье",
  rune: "Руна точки",
  blueprint: "Чертёж",
};

function gearBarnKind(g) {
  return g.slot === "weapon" || g.slot === "shield" ? "weapon" : "armor";
}

function ensureBarnMats() {
  if (!Array.isArray(state.barnMats) || !state.barnMats.length) {
    state.barnMats = JSON.parse(JSON.stringify(BARN_MATS_SEED));
  } else {
    mergeBarnMatsSeed();
  }
}

function barnMatGet(id) {
  ensureBarnMats();
  return (state.barnMats || []).find((m) => m.id === id) || null;
}

function barnMatQty(id) {
  return barnMatGet(id)?.qty || 0;
}

function barnMatAdd(id, qty = 1) {
  ensureBarnMats();
  const n = Math.max(0, Number(qty) || 0);
  if (!n) return barnMatGet(id);
  let mat = barnMatGet(id);
  if (!mat) {
    const seed = BARN_MATS_SEED.find((m) => m.id === id);
    if (!seed) return null;
    mat = JSON.parse(JSON.stringify(seed));
    mat.qty = 0;
    state.barnMats.push(mat);
  }
  mat.qty = (mat.qty || 0) + n;
  persistGearStub();
  return mat;
}

function barnMatSpend(id, qty = 1) {
  const mat = barnMatGet(id);
  const n = Math.max(0, Number(qty) || 0);
  if (!mat || (mat.qty || 0) < n) return false;
  mat.qty -= n;
  persistGearStub();
  return true;
}

/** Rebuild barn rows from gearCatalog + barnMats (D-028 / MF-153 smoke). */
function syncBarnFromGear() {
  ensureBarnMats();
  const gearRows = (state.gearCatalog || [])
    .filter((g) => gearAvailableQty(g, gearLaneOf(g)) > 0 || gearWornCount(g.id, gearLaneOf(g)) > 0)
    .map((g) => {
      const avail = gearAvailableQty(g, gearLaneOf(g));
      return {
        id: g.id,
        name: g.name,
        kind: gearBarnKind(g),
        rarity: g.rarity,
        tag: `${g.set || "class"} · ${g.slot} · ${gearLaneOf(g)}`,
        enhance: g.enhance || 0,
        qty: avail,
        owned: gearOwnedQty(g),
        gearId: g.id,
        iconSrc: g.iconSrc,
      };
    });
  const matRows = (state.barnMats || [])
    .filter((m) => (m.qty || 0) > 0 || m.kind === "tool" || m.kind === "rune")
    .map((m) => ({
      id: `mat_${m.id}`,
      matId: m.id,
      name: m.name,
      kind: m.kind === "tool" ? "farm" : m.kind,
      matKind: m.kind,
      rarity: m.rarity || "common",
      tag: m.tag || m.kind,
      desc: m.desc || "",
      enhance: 0,
      qty: m.qty || 0,
      iconSrc: m.iconSrc,
    }));
  state.barnCatalog = [...gearRows, ...matRows];
}

function barnStockUsed() {
  ensureBarnMats();
  const gearN = (state.gearCatalog || []).length;
  const matN = (state.barnMats || []).filter((m) => (m.qty || 0) > 0 || m.kind === "tool").length;
  return gearN + matN;
}

function barnFilteredItems() {
  syncBarnFromGear();
  const q = (state.barnSearch || "").trim().toLowerCase();
  const cat = state.barnCatFilter || "all";
  if (BARN_SOON_KINDS.has(cat)) return [];
  return (state.barnCatalog || []).filter((item) => {
    if (cat === "equip") {
      if (item.kind !== "armor" && item.kind !== "weapon") return false;
    } else if (cat === "farm") {
      if (item.kind !== "farm" && item.matKind !== "tool") return false;
    } else if (cat !== "all" && item.kind !== cat) {
      return false;
    }
    if (state.barnRarityFilter && state.barnRarityFilter !== "all" && item.rarity !== state.barnRarityFilter) {
      return false;
    }
    if (q && !`${item.name} ${item.tag} ${item.desc || ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function barnKindCount(kind) {
  syncBarnFromGear();
  if (BARN_SOON_KINDS.has(kind)) return 0;
  return (state.barnCatalog || []).filter((item) => {
    if (kind === "all") return true;
    if (kind === "equip") return item.kind === "armor" || item.kind === "weapon";
    if (kind === "farm") return item.kind === "farm" || item.matKind === "tool";
    return item.kind === kind;
  }).length;
}

function barnGearForItem(item) {
  if (!item) return null;
  const id = item.gearId || item.id;
  return state.gearCatalog.find((g) => g.id === id) || null;
}

function barnItemWorn(gearId) {
  if (!gearId) return false;
  const maps = [state.equippedPveByCat, state.equippedPvpByCat, state.equippedByCat];
  return maps.some((map) =>
    Object.values(map || {}).some((eq) => Object.values(eq || {}).includes(gearId)),
  );
}

function barnRarityBorder(rarity) {
  if (rarity === "mythic" || rarity === "legendary") return "border-primary/60";
  if (rarity === "epic") return "border-tertiary/50";
  if (rarity === "rare") return "border-secondary/50";
  return "border-surface-container-highest/40";
}

function setBarnInspectOpen(open) {
  const root = $("viewGear");
  const panel = $("barnInspector") || root?.querySelector("[data-gear-inspect]");
  if (!root || !panel) return;
  if (open) {
    panel.dataset.open = "1";
    panel.removeAttribute("hidden");
    root.dataset.inspectOpen = "1";
  } else {
    panel.dataset.open = "0";
    panel.setAttribute("hidden", "");
    root.dataset.inspectOpen = "0";
  }
}

/** One cell chrome for every category filter. */
function barnItemCellHtml(item) {
  const on = item.id === state.barnFocus;
  const gear = barnGearForItem(item);
  const avail = item.matId ? item.qty || 0 : gear ? gearAvailableQty(gear, gearLaneOf(gear)) : item.qty || 0;
  const wornN = gear ? gearWornCount(gear.id, gearLaneOf(gear)) : 0;
  const fullyWorn = gear && avail <= 0 && wornN > 0;
  const border = barnRarityBorder(item.rarity);
  const qtyBadge = avail > 1 || (gear && gearOwnedQty(gear) > 1) ? `×${avail}` : "";
  const enhanceBadge = !qtyBadge && item.enhance > 0 ? `+${item.enhance}` : "";
  const badge = qtyBadge || enhanceBadge;
  return `<button type="button" data-barn-item="${item.id}" class="rounded-xl bg-surface-container-lowest p-1 border ${border} ${on ? "ring-2 ring-primary" : "hover:border-primary/40"}${fullyWorn ? " opacity-50" : ""}" title="${item.name}${wornN ? ` · надето ${wornN}` : ""}${avail ? ` · склад ×${avail}` : ""}">
    <img alt="" src="${item.iconSrc}"/>
    ${badge ? `<span class="barn-cell-badge absolute top-0.5 right-0.5 px-1 rounded bg-surface-container-lowest/90 font-stat-numeral text-[9px] text-primary font-bold">${badge}</span>` : ""}
    ${wornN && !fullyWorn ? `<span class="barn-cell-worn px-1 rounded bg-primary/90 text-on-primary font-label-sm text-[8px]">${wornN} on</span>` : ""}
    ${fullyWorn ? `<span class="barn-cell-worn px-1 rounded bg-primary/90 text-on-primary font-label-sm text-[8px]">on</span>` : ""}
    <span class="barn-cell-name px-0.5 py-0.5 bg-surface-container-lowest/90 font-label-sm text-[8px] text-on-surface truncate text-center">${item.name}</span>
  </button>`;
}

/** Square rows from column width; run after layout (inspect open changes width). */
function layoutBarnGrid(grid) {
  if (!grid || grid.id !== "barnGrid") return;
  const run = () => {
    if (!grid.isConnected) return;
    const styles = getComputedStyle(grid);
    const gap = parseFloat(styles.columnGap || styles.gap) || 4;
    const colW = Math.max(48, Math.floor((grid.clientWidth - gap * 5) / 6));
    grid.style.gridAutoRows = `${colW}px`;
  };
  run();
  requestAnimationFrame(run);
}

function ensureBarnGridShell(grid) {
  if (!grid || grid.dataset.barnShell === "1") return grid;
  grid.id = "barnGrid";
  grid.classList.remove("flex-1", "overflow-y-auto", "content-start");
  grid.style.height = "auto";
  let shell = grid.parentElement;
  if (!shell || shell.id !== "barnGridScroll") {
    shell = document.createElement("div");
    shell.id = "barnGridScroll";
    grid.replaceWith(shell);
    shell.appendChild(grid);
  }
  grid.dataset.barnShell = "1";
  if (shell.dataset.barnRo !== "1") {
    shell.dataset.barnRo = "1";
    const ro = new ResizeObserver(() => layoutBarnGrid(grid));
    ro.observe(shell);
  }
  return grid;
}

/** Hook Stitch gear DOM once — ids for grid/search/inspector. */
function ensureBarnDom(root) {
  if (!root || root.dataset.barnDom === "1") return;
  const grid = [...root.querySelectorAll(".grid.grid-cols-6")].find((g) =>
    /overflow-y-auto|content-start/.test(g.className),
  );
  if (grid) ensureBarnGridShell(grid);
  const search = root.querySelector('input[placeholder*="Поиск"]');
  if (search) search.id = "barnSearch";
  const rarityRow = search?.closest(".flex.items-center.justify-between")?.querySelector(".flex.items-center.gap-1");
  if (rarityRow) rarityRow.id = "barnRarityTabs";
  const leftCol = root.querySelector(".col-span-3.flex.flex-col");
  const lowCards = [...(leftCol?.querySelectorAll(":scope > .bg-surface-container-low") || [])];
  if (lowCards[0]) lowCards[0].id = "barnCapBlock";
  const catBox =
    lowCards[1]?.querySelector(".flex.flex-col.flex-1.justify-between") || lowCards[1];
  if (catBox) catBox.id = "barnCatTabs";
  const inspector = root.querySelector("[data-gear-inspect]") || [...root.querySelectorAll(".col-span-3")].find((el) => el.querySelector("h2"));
  if (inspector) inspector.id = "barnInspector";
  const toolCard = lowCards[2];
  const toolRow = toolCard?.querySelector(".flex.gap-1") || toolCard;
  if (toolRow) {
    toolRow.id = "barnTools";
    const btns = toolRow.querySelectorAll("button");
    if (btns[0]) btns[0].setAttribute("data-barn-tool", "sort");
    if (btns[1]) btns[1].setAttribute("data-barn-tool", "smelt");
  }
  const expandBtn = [...(toolCard?.querySelectorAll("button") || leftCol?.querySelectorAll("button") || [])].find((b) =>
    /мест|\+50|\+200/i.test(b.textContent || ""),
  );
  if (expandBtn) {
    expandBtn.setAttribute("data-barn-tool", "expand");
    expandBtn.id = "barnExpandBtn";
  }
  const tune = [...root.querySelectorAll("button")].find((b) =>
    /tune/i.test(b.querySelector(".material-symbols-outlined")?.textContent || ""),
  );
  if (tune) tune.setAttribute("data-barn-tool", "tune");
  const routes = root.querySelector(".bg-surface-container-low.px-space-md");
  if (routes && /Маршруты со склада/i.test(routes.textContent || "")) {
    routes.id = "barnRoutes";
    const routeBtns = routes.querySelectorAll("button");
    const routeIds = ["craft", "craft", "market", "farm"];
    routeBtns.forEach((btn, i) => {
      btn.setAttribute("data-barn-route", routeIds[i] || "farm");
    });
  }
    // In-page character-section tabs under main → live routes.
  const sectionTitle = [...root.querySelectorAll("span")].find((el) =>
    /Склад Усадьбы/i.test(el.textContent || ""),
  );
  const sectionBar = sectionTitle?.closest(".flex.items-center.justify-between");
  const sectionRow =
    sectionBar?.querySelector(".flex.items-center.gap-space-sm.overflow-x-auto") ||
    sectionTitle?.parentElement?.parentElement;
  if (sectionRow) {
    sectionRow.id = "barnSectionTabs";
    const navMap = [
      [/Персонаж|Ростер/i, "home"],
      [/inventory_2|\\bСклад\\b/i, "gear"],
      [/Коллекция/i, "collection"],
      [/Сеты брони/i, "armor_sets"],
      [/Крафт|Алхимия/i, "craft"],
      [/Скрещивание/i, "breeding"],
    ];
    for (const btn of sectionRow.querySelectorAll("button")) {
      const label = `${btn.textContent || ""} ${btn.querySelector(".material-symbols-outlined")?.textContent || ""}`;
      const hit = navMap.find(([re]) => re.test(label));
      if (!hit) continue;
      btn.type = "button";
      btn.setAttribute("data-barn-nav", hit[1]);
      if (!btn.getAttribute("data-path")) btn.setAttribute("data-path", hit[1]);
    }
  }
root.dataset.barnDom = "1";
}

function bindBarnOnce(root) {
  if (!root || root.dataset.barnBound === "1") return;
  root.dataset.barnBound = "1";
  if (root.dataset.barnSectionNavBound !== "1") {
    root.dataset.barnSectionNavBound = "1";
    root.addEventListener(
      "click",
      (e) => {
        const sectionBtn = e.target.closest("[data-barn-nav]");
        if (!sectionBtn || !root.contains(sectionBtn)) return;
        const dest = sectionBtn.getAttribute("data-barn-nav");
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!dest || dest === "gear") return;
        navigate(dest);
      },
      true,
    );
  }
  root.addEventListener("click", (e) => {
    const closeBtn = e.target.closest("[data-gear-inspect-close]");
    if (closeBtn && root.contains(closeBtn)) {
      setBarnInspectOpen(false);
      return;
    }
const catBtn = e.target.closest("[data-barn-cat]");
    if (catBtn && root.contains(catBtn)) {
      const next = catBtn.getAttribute("data-barn-cat") || "all";
      state.barnCatFilter = next;
      if (BARN_SOON_KINDS.has(next)) {
        showGateTip("Чертежи — Phase 6 (Soon). Сырьё и зелья уже на складе (smoke).");
      }
      setBarnInspectOpen(false);
      renderBarn();
      return;
    }
    const rarityBtn = e.target.closest("[data-barn-rarity]");
    if (rarityBtn && root.contains(rarityBtn)) {
      state.barnRarityFilter = rarityBtn.getAttribute("data-barn-rarity") || "all";
      renderBarn();
      return;
    }
    const itemBtn = e.target.closest("[data-barn-item]");
    if (itemBtn && root.contains(itemBtn)) {
      state.barnFocus = itemBtn.getAttribute("data-barn-item");
      setBarnInspectOpen(true);
      renderBarn();
      return;
    }
    const routeBtn = e.target.closest("[data-barn-route]");
    if (routeBtn && root.contains(routeBtn)) {
      const dest = routeBtn.getAttribute("data-barn-route");
      if (dest === "craft" || dest === "market" || dest === "farm") {
        showGateTip(dest === "farm" ? "Ферма — Soon (Phase 6)" : "Маршрут скоро; склад = stub экипа");
        if (dest === "market") navigate("market");
        else if (dest === "craft") navigate("craft", { soon: "craft" });
        else navigate("farm", { soon: "farm" });
      }
      return;
    }
    const tool = e.target.closest("[data-barn-tool]");
    if (tool && root.contains(tool)) {
      const act = tool.getAttribute("data-barn-tool");
      if (act === "tune") {
        showGateTip("Расширенные фильтры — скоро");
        return;
      }
      if (act === "sort") {
        state.gearCatalog = [...state.gearCatalog].sort((a, b) => a.name.localeCompare(b.name, "ru"));
        persistGearStub();
        toast("Склад отсортирован");
        renderBarn();
        return;
      }
      if (act === "smelt") {
        const focus = (state.barnCatalog || []).find((x) => x.id === state.barnFocus);
        if (focus?.matId) {
          toast("Сырьё / зелья нельзя переплавить");
          return;
        }
        const gear = barnGearForItem(focus);
        if (!gear) {
          toast("Выберите броню/оружие для переплавки");
          return;
        }
        salvageItem(gear.id);
        return;
      }
      if (act === "expand") {
        state.barnCapMax = (state.barnCapMax || 96) + 200;
        persistGearStub();
        toast("Слоты склада +200");
        renderBarn();
        return;
      }
    }
    const equipBtn = e.target.closest("[data-barn-equip]");
    if (equipBtn && root.contains(equipBtn)) {
      const item = (state.barnCatalog || []).find((x) => x.id === state.barnFocus);
      const gear = barnGearForItem(item);
      const cat = homeActiveCat();
      const catId = cat?.catId;
      if (!catId) {
        toast("Выберите героя на экране Персонаж");
        return;
      }
      if (gear) {
        equipItem(catId, gear.id);
        persistGearStub();
        renderBarn();
        return;
      }
      toast(item ? `${item.name}: нельзя надеть` : "Выберите предмет");
      return;
    }
    const enhanceBtn = e.target.closest("[data-barn-enhance]");
    if (enhanceBtn && root.contains(enhanceBtn)) {
      const item = (state.barnCatalog || []).find((x) => x.id === state.barnFocus);
      const gear = barnGearForItem(item);
      if (!gear) {
        toast("Выберите броню или оружие");
        return;
      }
      tryEnhanceGear(gear.id, state.enhanceRuneId);
      renderBarn();
      if (!$("viewHome")?.classList.contains("hidden")) renderHome();
      return;
    }
  });
  root.addEventListener("change", (e) => {
    const runeSel = e.target.closest("[data-barn-rune]");
    if (runeSel && root.contains(runeSel)) {
      state.enhanceRuneId = runeSel.value || "rune_shard";
      persistPassStub();
      renderBarn();
    }
  });
  const search = $("barnSearch");
  if (search && search.dataset.bound !== "1") {
    search.dataset.bound = "1";
    search.addEventListener("input", () => {
      state.barnSearch = search.value;
      renderBarn();
    });
  }
}

function renderBarnInspector(focus) {
  const panel = $("barnInspector");
  if (!panel) return;
  const closeHtml = `<button type="button" data-gear-inspect-close class="absolute top-2 right-2 z-10 w-7 h-7 rounded-lg bg-surface-container-highest/90 text-on-surface-variant hover:text-primary border border-outline-variant/30 flex items-center justify-center" title="Закрыть" aria-label="Закрыть"><span class="material-symbols-outlined text-[18px]">close</span></button>`;
  if (!focus) {
    panel.innerHTML = `${closeHtml}<div class="flex-1 flex items-center justify-center text-on-surface-variant text-sm">Выберите ячейку склада</div>`;
    return;
  }
  const isMat = !!focus.matId;
  const gear = isMat ? null : barnGearForItem(focus);
  const bonuses = isMat ? "—" : formatGearBonuses(gear) || "—";
  const rarity = BARN_RARITY_RU[focus?.rarity] || "—";
  const kind = BARN_KIND_RU[focus?.matKind || focus?.kind] || focus?.kind || "—";
  const enhance = focus?.enhance ? `+${focus.enhance}` : isMat ? `×${focus?.qty || 0}` : "—";
  const canEquip = !!(gear && (focus?.kind === "armor" || focus?.kind === "weapon"));
  const canEnhance = !!(gear && (focus?.kind === "armor" || focus?.kind === "weapon"));
  const cat = homeActiveCat();
  const catName = cat ? catSheetName(cat) : "—";
  const worn = barnItemWorn(gear?.id);
  const runeId = state.enhanceRuneId || "rune_shard";
  const chancePct = canEnhance ? Math.round(enhanceSuccessChance(gear, runeId) * 100) : 0;
  const runeOpts = Object.keys(RUNE_ENHANCE)
    .map((id) => {
      const mat = barnMatGet(id);
      const sel = id === runeId ? "selected" : "";
      return `<option value="${id}" ${sel}>${mat?.name || id} ×${barnMatQty(id)}</option>`;
    })
    .join("");
  const detail = isMat
    ? `<div class="text-[11px] text-on-surface-variant">${focus.desc || "Сырьё двора / крафт (HUD smoke)"}</div>
        <div class="text-[11px] text-on-surface-variant">На складе: <span class="text-primary font-bold">×${formatSheetNum(focus.qty || 0)}</span></div>`
    : `<div class="text-[11px] text-on-surface-variant">${gear ? `Слот: ${HOME_SLOT_RU[gear.slot] || gear.slot}${gear.roles?.length ? ` · ${gear.roles.map((r) => CAT_ROLE_RU[r] || r).join("/")}` : " · все классы"}` : "Не экипируется"}</div>
        <div class="text-[11px] text-on-surface-variant">Герой: <span class="text-primary font-bold">${catName}</span></div>
        <div class="text-[11px] text-on-surface-variant">Заточка: <span class="text-primary font-bold">+${gear?.enhance || 0}/${gear?.enhanceCap || "—"}</span> · фейл не сжигает шмотку</div>`;
  panel.innerHTML = `
    ${closeHtml}
    <div class="flex flex-col gap-space-xs overflow-y-auto pr-0.5 flex-1 min-h-0">
      <div class="flex items-start justify-between flex-shrink-0 pr-8">
        <div>
          <div class="flex items-center gap-1.5">
            <span class="px-2 py-0.5 rounded bg-primary-container/20 text-primary font-label-sm text-label-sm uppercase tracking-wider font-bold">${rarity}</span>
            <span class="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-sm text-[10px]">${kind}</span>
          </div>
          <h2 class="font-headline-md text-headline-md text-primary mt-0.5 leading-tight">${focus?.name || "Пусто"}</h2>
          <span class="font-body-sm text-[12px] text-on-surface-variant">${focus?.tag || ""}${worn ? " · надето" : ""}</span>
        </div>
        <div class="flex flex-col items-end gap-0.5 flex-shrink-0">
          <span class="px-2 py-1 rounded-lg bg-surface-container-high font-stat-numeral text-stat-numeral text-primary border border-surface-container-highest/40">${enhance}</span>
          <span class="font-label-sm text-[10px] text-secondary">×${formatSheetNum(focus?.qty || 0)}</span>
        </div>
      </div>
      <div class="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-surface-container-highest shadow-inner flex-shrink-0 flex items-center justify-center">
        ${focus?.iconSrc ? `<img alt="" class="max-h-full max-w-full object-contain p-3" src="${focus.iconSrc}"/>` : ""}
      </div>
      <div class="bg-surface-container p-space-sm rounded-xl flex flex-col gap-1">
        <div class="flex items-center justify-between font-label-md text-[13px]">
          <span class="text-on-surface-variant">${isMat ? "Назначение" : "Бонусы экипа"}</span>
          <span class="font-stat-numeral text-primary text-[14px]">${isMat ? kind : bonuses}</span>
        </div>
        ${detail}
      </div>
    </div>
    <div class="flex flex-col gap-1.5 pt-space-xs border-t border-surface-container-highest/40 flex-shrink-0">
      <button type="button" data-barn-equip="1" class="py-1.5 rounded-lg ${canEquip ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"} font-label-md text-label-md flex items-center justify-center gap-1 font-bold" ${canEquip ? "" : "disabled"}>
        <span class="material-symbols-outlined text-[16px]">shield_with_heart</span> ${canEquip ? `Надеть на ${catName}` : "Нельзя надеть"}
      </button>
      ${
        canEnhance
          ? `<div class="flex gap-1 items-center">
        <select data-barn-rune class="flex-1 py-1 px-1.5 rounded-lg bg-surface-container-high text-[11px] border border-outline-variant/30">${runeOpts}</select>
        <button type="button" data-barn-enhance="1" class="py-1.5 px-2 rounded-lg bg-secondary text-on-secondary font-label-md text-[11px] font-bold whitespace-nowrap">Точить ${chancePct}%</button>
      </div>`
          : ""
      }
    </div>`;
}

function renderBarn() {
  const root = $("viewGear");
  if (!root || root.classList.contains("hidden")) return;
  ensureBarnDom(root);
  bindBarnOnce(root);
  syncBarnFromGear();

  const used = barnStockUsed();
  const cap = state.barnCapMax || 96;
  const free = Math.max(0, cap - used);
  const pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));

  const capBlock = $("barnCapBlock");
  if (capBlock) {
    // Full rewrite — Stitch placeholder numbers (1420/2500/1080/102) must not leak.
    const w = barnKindCount("weapon");
    const a = barnKindCount("armor");
    const farmN = barnKindCount("farm");
    const potionN = barnKindCount("potion");
    capBlock.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-label-md text-label-md text-on-surface flex items-center gap-1">
          <span class="material-symbols-outlined text-primary text-[16px]">inventory</span> Вместимость
        </span>
        <span class="font-stat-numeral text-[16px] text-primary">${formatSheetNum(used)} <span class="text-on-surface-variant text-[12px] font-normal">/ ${formatSheetNum(cap)}</span></span>
      </div>
      <div class="w-full h-2 bg-surface-container-lowest rounded-full overflow-hidden p-0.5 shadow-inner">
        <div class="h-full bg-gradient-to-r from-primary to-primary-container rounded-full transition-all" style="width:${pct}%"></div>
      </div>
      <div class="flex justify-between items-center text-on-surface-variant font-label-sm text-[10px]">
        <span>Занято ${pct}%</span>
        <span class="text-secondary">Свободно ${formatSheetNum(free)} мест</span>
      </div>
      <div class="grid grid-cols-2 gap-1 mt-0.5">
        <div class="bg-surface-container px-2 py-0.5 rounded flex items-center justify-between">
          <span class="font-body-sm text-[11px] text-on-surface-variant flex items-center gap-1"><span class="material-symbols-outlined text-tertiary text-[12px]">swords</span> Оружие</span>
          <span class="font-stat-numeral text-on-surface text-[11px]">${formatSheetNum(w)}</span>
        </div>
        <div class="bg-surface-container px-2 py-0.5 rounded flex items-center justify-between">
          <span class="font-body-sm text-[11px] text-on-surface-variant flex items-center gap-1"><span class="material-symbols-outlined text-primary text-[12px]">shield</span> Броня</span>
          <span class="font-stat-numeral text-on-surface text-[11px]">${formatSheetNum(a)}</span>
        </div>
        <div class="bg-surface-container px-2 py-0.5 rounded flex items-center justify-between">
          <span class="font-body-sm text-[11px] text-on-surface-variant flex items-center gap-1"><span class="material-symbols-outlined text-secondary text-[12px]">spa</span> Сырьё</span>
          <span class="font-stat-numeral text-on-surface text-[11px]">${formatSheetNum(farmN)}</span>
        </div>
        <div class="bg-surface-container px-2 py-0.5 rounded flex items-center justify-between">
          <span class="font-body-sm text-[11px] text-on-surface-variant flex items-center gap-1"><span class="material-symbols-outlined text-tertiary-container text-[12px]">science</span> Зелья</span>
          <span class="font-stat-numeral text-on-surface text-[11px]">${formatSheetNum(potionN)}</span>
        </div>
      </div>`;
  }

  const expandBtn = $("barnExpandBtn");
  if (expandBtn) {
    expandBtn.innerHTML = `<span class="material-symbols-outlined text-[16px]">add_box</span> +200 мест (сейчас ${formatSheetNum(cap)})`;
  }

  const catTabs = $("barnCatTabs");
  if (catTabs) {
    const tabs = [
      { id: "all", label: "Все предметы", icon: "all_inclusive" },
      { id: "equip", label: "Экипировка и оружие", icon: "swords" },
      { id: "weapon", label: "Оружие", icon: "swords" },
      { id: "armor", label: "Броня и латы", icon: "shield" },
      { id: "farm", label: "Сырьё и инструменты", icon: "forest" },
      { id: "potion", label: "Зелья", icon: "sanitizer" },
      { id: "blueprint", label: "Чертежи · Soon", icon: "token" },
    ];
    catTabs.innerHTML = tabs
      .map((tab) => {
        const on = state.barnCatFilter === tab.id;
        const count = barnKindCount(tab.id);
        const countLabel = BARN_SOON_KINDS.has(tab.id) ? "Soon" : formatSheetNum(count);
        return `<button type="button" data-barn-cat="${tab.id}" class="w-full flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-lg ${on ? "bg-primary-container text-on-primary-container shadow-sm" : "bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface"} font-label-md text-label-md transition-colors"><span class="flex items-center gap-2 truncate"><span class="material-symbols-outlined text-[18px]">${tab.icon}</span><span class="truncate ${on ? "font-bold" : ""}">${tab.label}</span></span><span class="px-2 py-0.5 ${on ? "bg-on-primary-container/20" : "bg-surface-container-highest"} rounded-md font-stat-numeral text-[12px] flex-shrink-0">${countLabel}</span></button>`;
      })
      .join("");
  }

  const rarityTabs = $("barnRarityTabs");
  if (rarityTabs) {
    rarityTabs.innerHTML = BARN_RARITIES.map((tab) => {
      const on = state.barnRarityFilter === tab.id;
      return `<button type="button" data-barn-rarity="${tab.id}" class="px-2.5 py-1 rounded-lg ${on ? "bg-surface-container-highest text-primary" : "bg-surface-container hover:bg-surface-container-high text-on-surface-variant"} font-label-sm text-label-sm">${tab.label}</button>`;
    }).join("");
  }

  const search = $("barnSearch");
  if (search && document.activeElement !== search) search.value = state.barnSearch || "";

  const filtered = barnFilteredItems();
  const soonEmpty = BARN_SOON_KINDS.has(state.barnCatFilter);
  if (!soonEmpty && (!state.barnFocus || !filtered.some((x) => x.id === state.barnFocus))) {
    state.barnFocus = filtered[0]?.id || null;
  }
  const focus = soonEmpty
    ? null
    : (state.barnCatalog.find((x) => x.id === state.barnFocus) || filtered[0] || null);

  let grid = $("barnGrid");
  if (grid) {
    grid = ensureBarnGridShell(grid);
    if (soonEmpty) {
      grid.style.gridAutoRows = "";
      grid.innerHTML = `<div class="col-span-6 p-4 rounded-xl border border-dashed border-outline-variant/40 text-center text-on-surface-variant text-sm">Phase 6 · Soon — не live loop на SL</div>`;
    } else {
      grid.innerHTML = filtered.map(barnItemCellHtml).join("");
      layoutBarnGrid(grid);
    }
  }

  if (root.dataset.inspectOpen === "1" && focus) {
    renderBarnInspector(focus);
  } else if (root.dataset.inspectOpen === "1") {
    renderBarnInspector(null);
  }
}


/** Visual order on Stitch mannequin: left 4, then right 4. */
const HOME_SLOT_VISUAL = ["weapon", "cloak", "belt", "ring", "helm", "armor", "shield", "boots"];

const HOME_SLOT_LABEL = {};

/** Home / collection roster = elven-18 shop commons. Starters are combat twins, not extra rows. */
function homeRosterCats() {
  const all = (state.profile?.cats || []).filter((c) => c.role !== "farm");
  const shop = all.filter((c) => String(c.templateId || "").startsWith("shop_"));
  return shop.length ? shop : all;
}

const HOME_ROLE_FILTERS = [
  { id: "all", label: "Все" },
  { id: "tank", label: "Танк" },
  { id: "fighter", label: "Бойцы" },
  { id: "assassin", label: "Убийцы" },
  { id: "ranger", label: "Стрелки" },
  { id: "mage", label: "Маги" },
  { id: "support", label: "Саппорт" },
];

function homeCatRole(c) {
  return c.role || starterMeta(c.templateId)?.role || "";
}

function homeRosterByRole(cats, filter) {
  if (!filter || filter === "all") return cats;
  return cats.filter((c) => homeCatRole(c) === filter);
}

function homeActiveCat() {
  const roster = homeRosterCats();
  const all = (state.profile?.cats || []).filter((c) => c.role !== "farm");
  const pool = roster.length ? roster : all;
  let cat = pool.find((c) => c.catId === state.selectedCatId);
  if (!cat && state.selectedCatId) {
    const selected = all.find((c) => c.catId === state.selectedCatId);
    const twin = selected && STARTER_DECK_TEMPLATE[selected.templateId];
    if (twin) cat = pool.find((c) => c.templateId === twin);
  }
  if (!cat) {
    cat =
      pool.find((c) => c.templateId === "shop_fighter_fire") ||
      pool.find((c) => c.templateId === "starter_fighter_fire") ||
      pool[0];
  }
  if (cat) state.selectedCatId = cat.catId;
  return cat || null;
}

function migrateHomeEquipSlots(eq) {
  if (!eq || typeof eq !== "object") return eq;
  if (eq.amulet != null && eq.cloak == null) eq.cloak = eq.amulet;
  if (eq.gloves != null && eq.cloak == null) eq.cloak = eq.gloves;
  if (eq.offhand != null && eq.shield == null) eq.shield = eq.offhand;
  delete eq.amulet;
  delete eq.gloves;
  delete eq.offhand;
  for (const slot of HOME_SLOT_ORDER) {
    if (!(slot in eq)) eq[slot] = null;
  }
  return eq;
}

function ensureHomeStitchLoadout(catId) {
  if (!catId) return;
  if (!state.equippedByCat[catId]) state.equippedByCat[catId] = emptyEquipSlots();
  const eq = migrateHomeEquipSlots(state.equippedByCat[catId]);
  state.equippedByCat[catId] = eq;
  for (const slot of HOME_SLOT_ORDER) {
    const id = eq[slot];
    if (!id) continue;
    const item = state.gearCatalog.find((g) => g.id === id);
    if (!item || !canEquipItem(catId, item)) eq[slot] = null;
  }
}

function homeRarityTone(rarity) {
  if (rarity === "mythic" || rarity === "legendary") {
    return { border: "border-primary/40", glow: "shadow-[0_0_18px_rgba(253,186,69,0.45)]", tag: "text-primary", pill: "bg-primary text-on-primary", label: rarity === "mythic" ? "Миф" : "Лег" };
  }
  if (rarity === "epic") return { border: "border-tertiary/40", glow: "shadow-[0_0_14px_rgba(255,180,166,0.35)]", tag: "text-tertiary", pill: "bg-tertiary-container text-on-tertiary-container", label: "Эпик" };
  if (rarity === "rare") return { border: "border-secondary/40", glow: "shadow-[0_0_14px_rgba(137,217,140,0.35)]", tag: "text-secondary", pill: "bg-secondary-container text-on-secondary-container", label: "Редк" };
  return { border: "border-outline-variant/40", glow: "", tag: "text-on-surface-variant", pill: "bg-surface-container-highest text-on-surface", label: "Обыч" };
}

/** Wire Stitch home: bag grid, 8 equip slots, roster, hero art. */
function ensureHomeDom(root) {
  if (!root || root.dataset.homeDom === "1") return;
  const bagGrid = [...root.querySelectorAll(".grid.grid-cols-4")].find((g) =>
    /overflow-y-auto/.test(g.className),
  );
  if (bagGrid) bagGrid.id = "homeBagGrid";
  const leftCol = root.querySelector(".col-span-3");
  const rosterEl =
    leftCol &&
    [...leftCol.querySelectorAll("div")].find(
      (el) => /overflow-y-auto/.test(el.className) && el.children.length >= 3,
    );
  if (rosterEl) rosterEl.id = "homeRoster";
  if (leftCol) {
    const filterRow = [...leftCol.querySelectorAll(".flex.items-center.gap-1")].find((row) =>
      [...row.querySelectorAll("button")].some((b) =>
        b.hasAttribute("data-home-role-filter") || /^(Все|Танк)$/i.test((b.textContent || "").trim()),
      ),
    );
    if (filterRow) {
      filterRow.id = "homeRoleFilters";
      filterRow.className =
        "home-role-filters flex flex-wrap items-center gap-1 text-[10px] font-headline font-bold pt-0.5 min-w-0 w-full";
      const active = state.homeRoleFilter || "all";
      filterRow.innerHTML = HOME_ROLE_FILTERS.map((it) => {
        const on = it.id === active;
        return `<button type="button" data-home-role-filter="${it.id}" class="px-2 py-0.5 rounded shrink-0 border border-outline-variant/20 transition-colors ${on ? "bg-primary text-on-primary shadow font-black" : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"}">${it.label}</button>`;
      }).join("");
    }
  }
  const stage =
    root.querySelector(".home-hero-stage-inner") ||
    root.querySelector(".relative.w-full.h-full.flex.items-stretch.justify-between") ||
    root.querySelector(".relative.w-full.h-full.flex.items-start.justify-between");
  if (stage) {
    const cols = [...stage.children].filter((el) => el.classList?.contains("flex") && el.classList?.contains("flex-col"));
    const leftSlots = cols[0]?.querySelectorAll(":scope > .group.relative.cursor-pointer") || [];
    const rightSlots = cols[1]?.querySelectorAll(":scope > .group.relative.cursor-pointer") || [];
    const slots = [...leftSlots, ...rightSlots];
    HOME_SLOT_VISUAL.forEach((slot, i) => {
      const el = slots[i];
      if (!el) return;
      el.classList.add("home-equip-slot");
      el.setAttribute("data-home-slot", slot);
      el.setAttribute("role", "button");
      el.tabIndex = 0;
      const box = el.querySelector(".w-14.h-14") || el.querySelector("div.rounded-lg");
      if (box) {
        box.classList.add("home-equip-ico");
        if (!box.querySelector("img.home-equip-img")) {
          box.innerHTML = `<img class="home-equip-img w-full h-full object-contain rounded opacity-30" alt="${HOME_SLOT_RU[slot] || slot}"/><span class="home-equip-plus absolute top-0.5 right-0.5 px-0.5 rounded bg-primary text-on-primary font-stat-numeral text-[8px] hidden"></span><span class="home-equip-tag absolute bottom-0.5 left-0.5 px-0.5 rounded bg-surface-container-lowest font-label-sm text-[7px] text-primary uppercase hidden"></span><span class="home-equip-empty material-symbols-outlined text-outline-variant text-xl absolute inset-0 flex items-center justify-center">add</span>`;
        }
      }
      ensureHomeSlotCaption(el, slot);
    });
    const stageShell = stage.closest(".home-hero-stage") || stage.parentElement;
    if (stageShell) stageShell.classList.add("home-hero-stage");
    stage.classList.add("home-hero-stage-inner");
    const center =
      stage.querySelector(".home-hero-center") ||
      stage.querySelector(".relative.flex-1.h-full.flex.items-center.justify-center");
    if (center) center.classList.add("home-hero-center");
    const artWrap =
      center?.querySelector(".home-hero-art-wrap") ||
      center?.querySelector(".relative.w-full.h-full.rounded-2xl");
    if (artWrap) {
      artWrap.classList.add("home-hero-art-wrap");
      if (!artWrap.querySelector("#homeHeroArt")) {
        const img = document.createElement("img");
        img.id = "homeHeroArt";
        img.className = "relative z-10 home-hero-art drop-shadow-2xl";
        img.alt = "";
        artWrap.appendChild(img);
      } else {
        artWrap.querySelector("#homeHeroArt")?.classList.add("home-hero-art");
      }
    }
  }
  const title = [...root.querySelectorAll("span")].find((el) =>
    /ЭКИПИРОВКА ГЕРОЯ/i.test(el.textContent || ""),
  );
  if (title) title.id = "homeHeroTitle";
  const countStrong = [...root.querySelectorAll("strong")].find((el) =>
    /\/\s*8/.test(el.textContent || ""),
  );
  if (countStrong) countStrong.id = "homeEquipCount";
  // bag filters
  const bagHeader = $("homeBagGrid")?.previousElementSibling;
  if (bagHeader) {
    const typeRow = bagHeader.querySelector(".flex.items-center.gap-1.overflow-x-auto");
    if (typeRow) {
      const map = ["all", "weapon", "armor", "helm", "armor", "trinket", "boots", "trinket", "all"];
      [...typeRow.querySelectorAll("button")].forEach((btn, i) => {
        btn.setAttribute("data-home-bag-filter", map[i] || "all");
      });
    }
    const rarityLabel = [...bagHeader.querySelectorAll("span")].find((el) => /Редкость/i.test(el.textContent || ""));
    const rarityRow = rarityLabel?.parentElement;
    if (rarityRow) {
      const rmap = ["all", "mythic", "epic", "rare"];
      [...rarityRow.querySelectorAll("button")].forEach((btn, i) => {
        if (rmap[i]) btn.setAttribute("data-home-bag-rarity", rmap[i]);
      });
    }
  }
  const deckTitle = [...root.querySelectorAll("h3")].find((el) =>
    /БОЕВАЯ КОЛОДА/i.test(el.textContent || ""),
  );
  if (deckTitle) {
    const nameSpan = deckTitle.querySelector("span");
    if (nameSpan) nameSpan.id = "homeDeckHeroName";
    const wrap = deckTitle.closest(".bg-surface-container-low");
    if (wrap) wrap.classList.add("home-attack-deck-panel");
    const grid = wrap?.querySelector(".grid.grid-cols-6");
    if (grid) {
      grid.id = "homeDeckGrid";
      grid.classList.add("home-attack-deck");
    }
    const costEl = wrap && [...wrap.querySelectorAll("span")].find((el) => /Стоимость цикла/i.test(el.textContent || ""));
    if (costEl) costEl.id = "homeDeckCycleCost";
  }
  root.dataset.homeDom = "1";
}

/** Caption under mannequin slot cell (Шлем, Сапоги, …). */
function ensureHomeSlotCaption(btn, slot) {
  if (!btn || !slot) return;
  let cap = btn.querySelector(":scope > .home-equip-slot-name");
  if (!cap) {
    cap = document.createElement("span");
    cap.className = "home-equip-slot-name";
    btn.appendChild(cap);
  }
  cap.textContent = HOME_SLOT_RU[slot] || slot;
}

function syncHomeEquipDom(catId) {
  const root = $("viewHome");
  if (!root) return;
  const eq = state.equippedByCat[catId] || emptyEquipSlots();
  let worn = 0;
  root.querySelectorAll(".home-equip-slot").forEach((btn) => {
    const slot = btn.getAttribute("data-home-slot");
    ensureHomeSlotCaption(btn, slot);
    const itemId = eq[slot] || null;
    const ico = btn.querySelector(".home-equip-ico");
    const img = ico?.querySelector("img.home-equip-img") || ico?.querySelector("img");
    const plus = ico?.querySelector(".home-equip-plus");
    const tag = ico?.querySelector(".home-equip-tag");
    const empty = ico?.querySelector(".home-equip-empty");
    if (!itemId) {
      btn.classList.add("is-empty");
      btn.removeAttribute("data-item-id");
      btn.title = `${HOME_SLOT_RU[slot] || slot}: пусто`;
      if (img) {
        img.removeAttribute("src");
        img.classList.add("opacity-30", "hidden");
      }
      if (plus) plus.classList.add("hidden");
      if (tag) tag.classList.add("hidden");
      if (empty) empty.classList.remove("hidden");
      return;
    }
    worn += 1;
    const item = state.gearCatalog.find((g) => g.id === itemId);
    const tone = homeRarityTone(item?.rarity || "common");
    const label = HOME_SLOT_LABEL[itemId] || item?.name || itemId;
    btn.classList.remove("is-empty");
    btn.setAttribute("data-item-id", itemId);
    btn.title = `${label} · снять`;
    if (img) {
      img.src = item?.iconSrc || "/barn-icons/dagger.png";
      img.alt = label;
      img.classList.remove("opacity-30", "hidden");
    }
    if (plus) {
      if (item?.enhance) {
        plus.classList.remove("hidden");
        plus.textContent = `+${item.enhance}`;
      } else plus.classList.add("hidden");
    }
    if (tag) {
      tag.classList.remove("hidden");
      tag.textContent = tone.label;
    }
    if (empty) empty.classList.add("hidden");
  });
  const countEl = $("homeEquipCount");
  if (countEl) countEl.textContent = `${worn} / 8`;
  const gearBar = Array.from(root.querySelectorAll("span")).find((el) =>
    /Вид Снаряжения/i.test(el.textContent || ""),
  );
  if (gearBar) gearBar.textContent = `Вид Снаряжения: ${worn}/8 Надето`;
  root.querySelectorAll("[data-home-bag-item]").forEach((cell) => {
    const id = cell.getAttribute("data-home-bag-item");
    const on = Object.values(eq).includes(id);
    cell.classList.toggle("is-worn", on);
    cell.classList.toggle("opacity-50", on);
    cell.title = on ? "Уже надето" : "Надеть";
  });
}

function bindHomeEquipClicks() {
  const root = $("viewHome");
  if (!root || root.dataset.equipBound === "1") return;
  root.dataset.equipBound = "1";
  root.addEventListener("click", (event) => {
    const lockedPick = event.target.closest("[data-home-locked]");
    if (lockedPick && root.contains(lockedPick)) {
      const tid = lockedPick.getAttribute("data-home-locked");
      ensureOriginElvenRosterOwned();
      const owned =
        (state.profile?.cats || []).find((c) => c.templateId === tid) ||
        (state.profile?.cats || []).find((c) => deckShopTemplate(c.templateId) === tid);
      if (owned) state.selectedCatId = owned.catId;
      renderHome();
      return;
    }
    const catPick = event.target.closest("[data-home-cat]");
    if (catPick && root.contains(catPick)) {
      state.selectedCatId = catPick.getAttribute("data-home-cat");
      renderHome();
      return;
    }
    const roleFilter = event.target.closest("[data-home-role-filter]");
    if (roleFilter && root.contains(roleFilter)) {
      state.homeRoleFilter = roleFilter.getAttribute("data-home-role-filter") || "all";
      root.querySelectorAll("[data-home-role-filter]").forEach((btn) => {
        const on = btn.getAttribute("data-home-role-filter") === state.homeRoleFilter;
        btn.classList.toggle("is-on", on);
        btn.classList.toggle("bg-primary", on);
        btn.classList.toggle("text-on-primary", on);
        btn.classList.toggle("font-black", on);
        btn.classList.toggle("shadow", on);
        btn.classList.toggle("bg-surface-container-high", !on);
        btn.classList.toggle("text-on-surface-variant", !on);
      });
      renderHomeRoster(homeActiveCat());
      return;
    }
    const cat = homeActiveCat();
    if (!cat) return;
    const bagFilter = event.target.closest("[data-home-bag-filter]");
    if (bagFilter && root.contains(bagFilter)) {
      state.homeBagFilter = bagFilter.getAttribute("data-home-bag-filter") || "all";
      root.querySelectorAll("[data-home-bag-filter]").forEach((btn) => {
        const on = btn.getAttribute("data-home-bag-filter") === state.homeBagFilter;
        btn.classList.toggle("bg-primary", on);
        btn.classList.toggle("text-on-primary", on);
        btn.classList.toggle("font-black", on);
        btn.classList.toggle("bg-surface-container-high", !on);
        btn.classList.toggle("text-on-surface-variant", !on);
      });
      renderHomeBag(cat);
      syncHomeEquipDom(cat.catId);
      return;
    }
    const rarityChip = event.target.closest("[data-home-bag-rarity]");
    if (rarityChip && root.contains(rarityChip)) {
      state.homeRarityFilter = rarityChip.getAttribute("data-home-bag-rarity") || "all";
      root.querySelectorAll("[data-home-bag-rarity]").forEach((chip) => {
        const on = chip.getAttribute("data-home-bag-rarity") === state.homeRarityFilter;
        chip.classList.toggle("bg-surface-container-highest", on);
        chip.classList.toggle("text-primary", on);
        chip.classList.toggle("font-bold", on);
      });
      renderHomeBag(cat);
      syncHomeEquipDom(cat.catId);
      return;
    }
    const slotBtn = event.target.closest(".home-equip-slot");
    if (slotBtn && root.contains(slotBtn)) {
      const slot = slotBtn.getAttribute("data-home-slot");
      const wornId = state.equippedByCat[cat.catId]?.[slot];
      if (!wornId) {
        toast(`${HOME_SLOT_RU[slot] || slot}: пусто`);
        return;
      }
      unequipSlot(cat.catId, slot);
      return;
    }
    const bag = event.target.closest("[data-home-bag-item]");
    if (bag && root.contains(bag)) {
      const itemId = bag.getAttribute("data-home-bag-item");
      const item = state.gearCatalog.find((g) => g.id === itemId);
      if (!item) {
        toast("Предмет не найден в каталоге");
        return;
      }
      if (!canEquipItem(cat, item)) {
        equipDenyToast(item, cat);
        return;
      }
      const worn = state.equippedByCat[cat.catId]?.[item.slot];
      if (worn === itemId) {
        unequipSlot(cat.catId, item.slot);
        return;
      }
      equipItem(cat.catId, itemId);
      return;
    }
    const auto = event.target.closest("button");
    if (auto && /Авто-подбор/i.test(auto.textContent || "")) {
      equipBest(cat.catId);
    }
  });
}

function homeBagTone(item) {
  const rarity = item?.rarity || "common";
  if (rarity === "legendary" || rarity === "mythic") {
    return { border: "border-primary/50", glow: "shadow-[0_0_10px_rgba(253,186,69,0.35)]", pill: "bg-primary text-on-primary", tag: "text-primary", label: rarity === "mythic" ? "Миф" : "Лег" };
  }
  if (rarity === "epic") {
    return { border: "border-tertiary/50", glow: "shadow-[0_0_10px_rgba(255,180,166,0.35)]", pill: "bg-tertiary-container text-on-tertiary", tag: "text-tertiary", label: "Эпик" };
  }
  if (rarity === "rare") {
    return { border: "border-secondary/50", glow: "shadow-[0_0_10px_rgba(137,217,140,0.35)]", pill: "bg-secondary-container text-on-secondary-container", tag: "text-secondary", label: "Редк" };
  }
  return { border: "border-outline-variant/40", glow: "", pill: "bg-surface-container-highest text-on-surface", tag: "text-on-surface-variant", label: "Обыч" };
}

function renderHomeBag(cat) {
  const grid = $("homeBagGrid");
  if (!grid) return;
  const filter = state.homeBagFilter || "all";
  const rarity = state.homeRarityFilter || "all";
  const lane = state.equipLane || "pve";
  const items = state.gearCatalog.filter((item) => {
    if (gearLaneOf(item) !== lane) return false;
    // Stacked: hide only when zero free copies remain.
    if (gearAvailableQty(item, lane) <= 0) return false;
    if (filter === "weapon" && item.slot !== "weapon" && item.slot !== "shield") return false;
    if (filter === "helm" && item.slot !== "helm") return false;
    if (filter === "armor" && item.slot !== "armor" && item.slot !== "cloak") return false;
    if (filter === "boots" && item.slot !== "boots") return false;
    if (filter === "trinket" && item.slot !== "belt" && item.slot !== "ring") return false;
    if (rarity === "mythic" && item.rarity !== "mythic" && item.rarity !== "legendary") return false;
    else if (rarity !== "all" && rarity !== "mythic" && item.rarity !== rarity) return false;
    return true;
  });
  grid.innerHTML = items
    .map((item) => {
      const tone = homeBagTone(item);
      const locked = !canEquipItem(cat, item);
      const avail = gearAvailableQty(item, lane);
      const roleHint = item.roles?.length
        ? item.roles.map((r) => CAT_ROLE_RU[r] || r).join("/")
        : "";
      const qtyBadge =
        avail > 1
          ? `<span class="absolute top-0.5 right-0.5 min-w-[14px] px-0.5 rounded ${tone.pill} font-stat-numeral text-[9px] leading-none font-bold text-center">${avail}</span>`
          : item.enhance
            ? `<span class="absolute top-0.5 right-0.5 px-0.5 rounded ${tone.pill} font-stat-numeral text-[8px] leading-none font-bold">+${item.enhance}</span>`
            : "";
      const lock = locked
        ? `<span class="absolute inset-0 rounded bg-black/45 flex items-center justify-center text-[9px] font-label-sm text-on-surface uppercase tracking-wide">${roleHint || "класс"}</span>`
        : "";
      const bonuses = formatGearBonuses(item);
      return `<div data-home-bag-item="${item.id}" role="button" tabindex="0" title="${item.name}${bonuses ? ` · ${bonuses}` : ""} · ×${avail}${roleHint ? ` · ${roleHint}` : " · все классы"}${locked ? " · недоступно" : ""}" class="aspect-square rounded-lg bg-surface-container-high p-0.5 relative cursor-pointer border ${tone.border} ${tone.glow} hover:scale-105 transition-transform flex items-center justify-center group${locked ? " is-locked" : ""}"><img alt="${item.name}" class="w-full h-full object-cover rounded" src="${item.iconSrc}"><span class="absolute bottom-0.5 left-0.5 px-0.5 rounded bg-surface-container-lowest font-label-sm text-[7px] ${tone.tag} uppercase">${tone.label}</span>${qtyBadge}${lock}</div>`;
    })
    .join("");
  const label = [...(grid.closest(".col-span-3")?.querySelectorAll("span") || [])].find((el) =>
    /Склад:/i.test(el.textContent || ""),
  );
  if (label) {
    const used = barnStockUsed();
    const cap = state.barnCapMax || 256;
    label.innerHTML = `Склад: <span class="text-primary font-stat font-bold">${used}</span>/${formatSheetNum(cap)}`;
  }
}

function wantsAxieHomeShell() {
  if (document.documentElement.classList.contains("apk-local")) return true;
  if (document.body.classList.contains("apk-local")) return true;
  try {
    // D-070: landscape-first. Portrait phone still gets Origin; desk-wide stays Stitch.
    return matchMedia("(max-width: 1024px)").matches;
  } catch {
    return false;
  }
}

function syncOriginOrientationClass() {
  let land = false;
  try {
    land = matchMedia("(orientation: landscape)").matches || window.innerWidth > window.innerHeight;
  } catch {
    land = window.innerWidth > window.innerHeight;
  }
  document.documentElement.classList.toggle("mf-origin-land", land);
  document.body?.classList?.toggle("mf-origin-land", land);
}

/** Origin-like phone chrome (D-069/D-070): top bar + dock — landscape-first, not Mythfel Stitch nav. */
function ensureOriginMobileChrome() {
  const on = wantsAxieHomeShell();
  document.documentElement.classList.toggle("mf-origin-mobile", on);
  document.body?.classList?.toggle("mf-origin-mobile", on);
  if (!on) {
    document.documentElement.classList.remove("mf-origin-land");
    document.body?.classList?.remove("mf-origin-land");
    syncOrientGate();
    return;
  }
  syncOriginOrientationClass();
  syncOrientGate();
  if (!window.__mfOriginOrientBound) {
    window.__mfOriginOrientBound = true;
    const bump = () => {
      if (!wantsAxieHomeShell()) return;
      syncOriginOrientationClass();
      syncOrientGate();
      // Re-sync visible Origin shells after rotate.
      const tab = String(state.tab || "");
      if (tab === "home") renderHome();
      else if (tab === "collection") renderCollection();
      else if (tab === "shop") renderShop();
      else if (tab === "pass") renderPass();
      else if (tab === "practice") renderPracticeSquad();
      else if (tab === "battle_hub" || tab === "yard" || tab === "pve" || tab === "pvp") {
        if (typeof syncOriginBattlesShell === "function") syncOriginBattlesShell();
      }
    };
    window.addEventListener("orientationchange", () => setTimeout(bump, 120));
    window.addEventListener("resize", () => {
      clearTimeout(window.__mfOriginOrientT);
      window.__mfOriginOrientT = setTimeout(bump, 160);
    });
  }

  // D-073: one chrome row — profile (hub) + nav + wallet. Drop legacy dual bars.
  const legacyTop = $("mfOriginTop");
  if (legacyTop && legacyTop.dataset.v !== "3") {
    $("mfOriginDock")?.remove();
    legacyTop.remove();
  }
  if (!$("mfOriginTop")) {
    const top = document.createElement("header");
    top.id = "mfOriginTop";
    top.className = "mf-origin-top mf-origin-chrome";
    top.dataset.v = "3";
    top.innerHTML = `
      <button type="button" class="mf-origin-top__profile" id="mfOriginHubBtn" title="Главный хаб" aria-label="Главный хаб">
        <span class="mf-origin-top__avatar" aria-hidden="true">🐾</span>
        <div class="mf-origin-top__who">
          <strong id="mfOriginIgn">Хранитель</strong>
          <span id="mfOriginLvl">Ур. 1</span>
        </div>
      </button>
      <nav id="mfOriginDock" class="mf-origin-dock" aria-label="Mobile dock">
        ${[
          ["home", "pets", "Коты"],
          ["collection", "groups", "Отряд"],
          ["battle", "swords", "Бои"],
          ["shop", "storefront", "Лавка"],
          ["pass", "military_tech", "Пасс"],
        ]
          .map(
            ([id, icon, label]) =>
              `<button type="button" class="mf-origin-dock__btn" data-origin-nav="${id}"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span><em>${label}</em></button>`,
          )
          .join("")}
      </nav>
      <div class="mf-origin-top__wallet">
        <span class="mf-origin-pill" id="mfOriginEnergy">⚡ —</span>
        <span class="mf-origin-pill" id="mfOriginGold">🪙 —</span>
      </div>
      <button type="button" class="mf-origin-ico" id="mfOriginSettings" aria-label="Настройки">⚙</button>
    `;
    document.body.insertBefore(top, document.body.firstChild);
    top.querySelector("#mfOriginHubBtn")?.addEventListener("click", () => {
      toggleOriginBattleSheet(false);
      navigate("news", { primary: "news" });
      syncOriginDockActive();
    });
    top.querySelector("#mfOriginSettings")?.addEventListener("click", () => {
      $("btnSettings")?.click();
    });
    top.querySelector("#mfOriginDock")?.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-origin-nav]");
      if (!btn) return;
      const id = btn.getAttribute("data-origin-nav");
      toggleOriginBattleSheet(false);
      if (id === "home") navigate("home", { primary: "character" });
      else if (id === "collection") navigate("collection", { primary: "character" });
      else if (id === "battle") navigate("battle_hub", { primary: "combat" });
      else if (id === "shop") navigate("shop", { primary: "trade" });
      else if (id === "pass") navigate("pass", { primary: "pass" });
      syncOriginDockActive();
    });
  }

  // Keep sheet markup for «В бой» shortcut, but primary path is Бои page (D-070).
  if (!$("mfOriginBattleSheet")) {
    const sheet = document.createElement("div");
    sheet.id = "mfOriginBattleSheet";
    sheet.className = "mf-origin-sheet";
    sheet.hidden = true;
    sheet.innerHTML = `
      <button type="button" class="mf-origin-sheet__backdrop" data-origin-sheet-close="1" aria-label="Закрыть"></button>
      <div class="mf-origin-sheet__card" role="dialog" aria-label="Режимы боя">
        <h3>Бой</h3>
        <button type="button" data-origin-mode="practice">Практика</button>
        <button type="button" data-origin-mode="pve">Мифмир</button>
        <button type="button" data-origin-mode="pvp">Арена</button>
        <button type="button" class="mf-origin-sheet__cancel" data-origin-sheet-close="1">Отмена</button>
      </div>
    `;
    document.body.appendChild(sheet);
    sheet.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-origin-sheet-close]")) {
        toggleOriginBattleSheet(false);
        return;
      }
      const mode = ev.target.closest("[data-origin-mode]")?.getAttribute("data-origin-mode");
      if (!mode) return;
      toggleOriginBattleSheet(false);
      if (mode === "practice") navigate("practice", { primary: "combat" });
      else if (mode === "pve") navigate("pve", { primary: "combat" });
      else if (mode === "pvp") navigate("pvp", { primary: "combat" });
      syncOriginDockActive();
    });
  }

  syncOriginTopbar();
  syncOriginDockActive();
}

function toggleOriginBattleSheet(open) {
  const sheet = $("mfOriginBattleSheet");
  if (!sheet) return;
  sheet.hidden = !open;
  document.body.classList.toggle("mf-origin-sheet-open", !!open);
}

function syncOriginTopbar() {
  const ign = $("mfOriginIgn");
  const lvl = $("mfOriginLvl");
  const energy = $("mfOriginEnergy");
  const gold = $("mfOriginGold");
  const count = (state.profile?.cats || []).length;
  if (ign) ign.textContent = "Хранитель";
  if (lvl) lvl.textContent = `Ур. ${state.profile?.level || 1} · ${count} кот`;
  const w = state.wallet || {};
  if (energy) energy.textContent = `⚡ ${formatSheetNum(w.energy ?? "—")}`;
  if (gold) gold.textContent = `🪙 ${formatSheetNum(w.gold ?? "—")}`;
}

function syncOriginDockActive() {
  const tab = String(state.tab || "");
  const map = {
    home: "home",
    collection: "collection",
    shop: "shop",
    pass: "pass",
    practice: "battle",
    pve: "battle",
    pvp: "battle",
    battle_hub: "battle",
    yard: "battle",
    news: "", // hub via «Хранитель» — no dock highlight
  };
  const active = map[tab] || "";
  document.querySelectorAll("#mfOriginDock [data-origin-nav]").forEach((btn) => {
    btn.classList.toggle("is-on", btn.getAttribute("data-origin-nav") === active);
  });
}

/** Origin inventory-detail Home (D-069). Legacy Stitch desk stays for desktop only. */
function ensureAxieHomeShell(root) {
  if (!root) return null;
  let shell = $("mfAxHome");
  if (shell) return shell;
  const main = root.querySelector(":scope > main");
  if (!main) return null;
  shell = document.createElement("div");
  shell.id = "mfAxHome";
  shell.className = "mf-ax-home";
  shell.innerHTML = `
    <div class="mf-ax-home__world">
      <div id="mfAxHomeRoster" class="mf-ax-home__thumbs" role="listbox" aria-label="Котики"></div>
      <div class="mf-ax-home__stage">
        <div class="mf-ax-home__ground" aria-hidden="true"></div>
        <img id="mfAxHomeArt" class="mf-ax-home__art" alt="" draggable="false"/>
        <div id="mfAxHomeStats" class="mf-ax-home__bubbles"></div>
        <div class="mf-ax-home__nameplate">
          <strong id="mfAxHomeName"></strong>
          <span id="mfAxHomeMeta"></span>
        </div>
      </div>
      <section class="mf-ax-home__parts">
        <div class="mf-ax-home__parts-head">
          <span>Карты атак</span>
          <span id="mfAxHomeDeckCost"></span>
        </div>
        <div id="mfAxHomeDeck" class="mf-ax-home__deck"></div>
      </section>
      <button type="button" class="mf-ax-home__play" id="mfAxHomePlay">В бой</button>
    </div>
  `;
  main.insertBefore(shell, main.firstChild);
  root.classList.add("mf-has-ax-home");
  shell.querySelector("#mfAxHomePlay")?.addEventListener("click", () => navigate("battle_hub", { primary: "combat" }));
  return shell;
}

function syncAxieHomeShell(cat) {
  ensureOriginMobileChrome();
  const shell = ensureAxieHomeShell($("viewHome"));
  if (!shell || !cat) return;
  const name = catSheetName(cat);
  // Origin home stage: transparent battle cutout (no baked plate / black square).
  const art = catHeroBattleArt(cat.templateId) || catHeroArt(cat.templateId);
  const m = starterMeta(cat.templateId);
  const role = CAT_ROLE_RU[cat.role || m.role] || cat.role || m.role || "—";
  const el = CAT_ELEMENT_RU[cat.element || m.element] || cat.element || m.element || "—";
  const nameEl = $("mfAxHomeName");
  const metaEl = $("mfAxHomeMeta");
  const artEl = $("mfAxHomeArt");
  if (nameEl) nameEl.textContent = `${name} — ${el} • ${role}`;
  if (metaEl) {
    metaEl.textContent = "";
    metaEl.hidden = true;
  }
  if (artEl && art) {
    artEl.src = art;
    artEl.alt = name;
    applySpriteFacing(artEl, { artSrc: art, desiredFace: "right" });
  }
  const s = statsForCat(cat);
  const statsEl = $("mfAxHomeStats");
  if (statsEl) {
    statsEl.innerHTML = [
      ["АТК", s.atk, "atk"],
      ["HP", s.hp, "hp"],
      ["ЗАЩ", s.def, "def"],
      ["СКР", s.spd, "spd"],
    ]
      .map(([k, v, cls]) => `<span class="mf-ax-bubble mf-ax-bubble--${cls}"><em>${k}</em><b>${formatSheetNum(v)}</b></span>`)
      .join("");
  }
  const cards = typeof heroDeckCards === "function" ? heroDeckCards(cat.templateId) : [];
  const cycle = cards.reduce((sum, c) => sum + (c.cost || 0), 0);
  const costEl = $("mfAxHomeDeckCost");
  if (costEl) costEl.textContent = cycle ? `${cycle} AP` : "—";
  const deck = $("mfAxHomeDeck");
  if (deck) {
    if (!Object.keys(cardEffectCatalog).length) bootCardEffects();
    if (!cards.length) {
      deck.innerHTML = Array.from({ length: 6 })
        .map(() => `<div class="mf-ax-card is-empty">+</div>`)
        .join("");
    } else {
      deck.innerHTML = cards
        .map((c) => {
          const title = t(c.name_key, c.stem);
          const def = cardEffectDef(c.cardId);
          const liveTitle = escapeCardHtml(def?.title_ru || title);
          const liveEffect = def?.effect_ru ? escapeCardHtml(def.effect_ru) : "";
          const tip = escapeCardHtml(attackCardTooltip(c.cardId, title, c.cost));
          if (c.art) {
            // New illust + live bottom desc (D-078) — Origin Коты uses this deck, not #homeDeckGrid.
            return `<div class="mf-ax-card mf-atk-card--live-desc" title="${tip}"><img alt="${liveTitle}" src="${c.art}"/><span class="mf-ax-card__cost">${c.cost}</span><div class="mf-atk-card__live" aria-hidden="true"><b class="mf-atk-card__live-title">${liveTitle}</b>${
              liveEffect ? `<span class="mf-atk-card__live-effect">${liveEffect}</span>` : ""
            }</div></div>`;
          }
          return `<div class="mf-ax-card mf-ax-card--text" title="${tip}"><b>${liveTitle}</b><span>${c.cost} AP</span>${
            liveEffect ? `<em>${liveEffect}</em>` : ""
          }</div>`;
        })
        .join("");
    }
  }
  syncOriginTopbar();
}

/** Origin Phase-1: replace Stitch guts with pastoral shells (D-069). Paint-over was not enough. */
function mountOriginShell(viewId, shellId, html) {
  const root = $(viewId);
  if (!root) return null;
  let shell = $(shellId);
  if (shell) return shell;
  const main = root.querySelector(":scope > main") || root;
  shell = document.createElement("div");
  shell.id = shellId;
  shell.className = "mf-origin-shell";
  shell.innerHTML = html;
  main.insertBefore(shell, main.firstChild);
  root.classList.add("mf-has-origin-shell");
  return shell;
}

function originShellReady() {
  return document.documentElement.classList.contains("mf-origin-mobile");
}

/** All 18 elven shop commons — same order as dojo (defined later as DOJO_ROSTER_KEYS). */
const ORIGIN_PRACTICE_KEYS = [
  "barsik", "titan", "vortex",
  "ryzhik", "grom", "gale",
  "shadow", "bagheera", "venom",
  "lynx", "leo", "squall",
  "ignius", "frostia", "storm",
  "ember", "murka", "aurelia",
];
const ORIGIN_PRACTICE_DUMMIES = [
  { tid: "bot_practice_tank_a", name: "Дубовый", role: "Танк", hp: "100k" },
  { tid: "bot_practice_fighter_a", name: "Берсерк", role: "Боец", hp: "50k" },
  { tid: "bot_practice_support_a", name: "Тотем", role: "Саппорт", hp: "80k" },
];

/** Origin «Все котики» role chips — labels match roster role strip (CAT_ROLE_RU). */
const OX_TEAM_ROLE_FILTERS = [
  { id: "all", label: "Все" },
  { id: "tank", label: "Страж" },
  { id: "fighter", label: "Боец" },
  { id: "assassin", label: "Убийца" },
  { id: "ranger", label: "Следопыт" },
  { id: "mage", label: "Чародей" },
  { id: "support", label: "Поддержка" },
];

const ORIGIN_TEAM_V = "6";
function ensureOriginTeamShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginTeam");
  if (shell && shell.dataset.teamV !== ORIGIN_TEAM_V) {
    shell.remove();
    shell = null;
    $("viewCollection")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewCollection",
    "mfOriginTeam",
    `
    <div class="mf-ox-world">
      <header class="mf-ox-banner mf-ox-banner--team">
        <div class="mf-ox-banner__left">
          <label class="mf-ox-team-name" for="mfOxTeamName">
            <span class="mf-ox-team-name__lbl">Отряд</span>
            <input id="mfOxTeamName" type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Название команды" />
          </label>
          <div id="mfOxTeamPresets" class="mf-ox-presets"></div>
        </div>
        <span id="mfOxTeamMeta">3 / 24</span>
      </header>
      <div class="mf-ox-team-split">
        <div class="mf-ox-team-left">
          <section class="mf-ox-panel">
            <div class="mf-ox-panel__head"><span>Состав</span><span id="mfOxTeamFill">0 / 3</span></div>
            <div id="mfOxTeamSlots" class="mf-ox-slots"></div>
            <div class="mf-ox-row mf-ox-row--team-actions">
              <button type="button" class="mf-ox-btn mf-ox-btn--amber" data-ox-team="autopick">Авто</button>
              <button type="button" class="mf-ox-btn" data-ox-team="apply">Сохранить</button>
              <button type="button" class="mf-ox-btn mf-ox-btn--ghost" data-ox-team="reorder" title="Тыл ↔ Авангард">Изменить порядок</button>
            </div>
          </section>
        </div>
        <div class="mf-ox-team-right">
          <section class="mf-ox-panel" style="flex:1;min-height:0;overflow:hidden">
            <div class="mf-ox-panel__head mf-ox-panel__head--roster">
              <span>Все котики</span>
              <div id="mfOxTeamRoleFilters" class="mf-ox-role-filters" role="group" aria-label="Фильтр по роли"></div>
              <span id="mfOxTeamRosterCount">18</span>
            </div>
            <div id="mfOxTeamRoster" class="mf-ox-roster"></div>
          </section>
        </div>
      </div>
    </div>`,
  );
  if (shell) shell.dataset.teamV = ORIGIN_TEAM_V;
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    const commitTeamName = (persist = false) => {
      collectionEnsurePresets();
      const pi = state.colPresetIndex || 0;
      const inp = $("mfOxTeamName");
      const raw = String(inp?.value || "").trim().slice(0, 24);
      const name = raw || COL_SQUAD_NAMES[pi] || `Команда ${pi + 1}`;
      if (state.profile?.presets?.[pi]) state.profile.presets[pi].name = name;
      if (inp && raw !== name) inp.value = name;
      const presets = $("mfOxTeamPresets");
      if (presets) {
        const p = state.profile?.presets?.[pi] || { name, catIds: [] };
        const n = (p.catIds || []).filter(Boolean).length;
        const chip = presets.querySelector(`[data-ox-preset="${pi}"]`);
        if (chip) chip.textContent = `${name} · ${n}/3`;
      }
      if (persist) persistCollectionStub();
    };
    shell.addEventListener("input", (ev) => {
      if (ev.target?.id === "mfOxTeamName") commitTeamName(false);
    });
    shell.addEventListener("change", (ev) => {
      if (ev.target?.id === "mfOxTeamName") commitTeamName(true);
    });
    shell.addEventListener("keydown", (ev) => {
      if (ev.target?.id === "mfOxTeamName" && ev.key === "Enter") {
        ev.preventDefault();
        commitTeamName(true);
        ev.target.blur();
      }
    });
    shell.addEventListener("click", (ev) => {
      if (ev.target.closest("#mfOxTeamName") || ev.target.closest(".mf-ox-team-name")) return;
      const act = ev.target.closest("[data-ox-team]")?.getAttribute("data-ox-team");
      if (act === "autopick") {
        const roster = collectionRosterCats();
        collectionEnsurePresets();
        const idx = state.colPresetIndex || 0;
        // Prefer cats not already used in other squads when roster is large enough.
        const used = new Set();
        for (let p = 0; p < COL_SQUADS; p++) {
          if (p === idx) continue;
          for (const id of state.profile.presets[p]?.catIds || []) if (id) used.add(id);
        }
        state.profile.presets[idx].catIds = collectionAutopickSquad(roster, used);
        collectionMarkAutopicked(idx);
        persistCollectionStub();
        syncOriginTeamShell();
        toast(`Авто · ${state.profile.presets[idx]?.name || COL_SQUAD_NAMES[idx] || `команда ${idx + 1}`}`);
        return;
      }
      if (act === "apply") {
        persistCollectionStub();
        toast("Отряды сохранены");
        return;
      }
      if (act === "reorder") {
        const { slots } = collectionActiveSquadSlots();
        // D-034 visual: [0]=тыл · [2]=авангард (танк) — swap ends.
        const tmp = slots[0];
        slots[0] = slots[2];
        slots[2] = tmp;
        persistCollectionStub();
        syncOriginTeamShell();
        toast("Тыл ↔ Авангард");
        return;
      }
      const roleChip = ev.target.closest("[data-ox-team-role]");
      if (roleChip) {
        state.oxTeamRoleFilter = roleChip.getAttribute("data-ox-team-role") || "all";
        syncOriginTeamShell();
        return;
      }
      const preset = ev.target.closest("[data-ox-preset]");
      if (preset) {
        const pi = Number(preset.getAttribute("data-ox-preset"));
        if (pi >= 0 && pi < COL_SQUADS) {
          state.colPresetIndex = pi;
          persistCollectionStub();
        }
        syncOriginTeamShell();
        return;
      }
      const slot = ev.target.closest("[data-ox-slot]");
      if (slot) {
        const i = Number(slot.getAttribute("data-ox-slot"));
        const pi = state.colPresetIndex || 0;
        state.oxTeamFocusSlot = i;
        const occupied = slot.getAttribute("data-ox-slot-cat");
        if (occupied) {
          collectionClearSlot(pi, i);
          syncOriginTeamShell();
          toast("Слот очищен");
        }
        return;
      }
      const catBtn = ev.target.closest("[data-ox-cat], [data-ox-tid]");
      if (catBtn) {
        let catId = catBtn.getAttribute("data-ox-cat");
        const tid = catBtn.getAttribute("data-ox-tid");
        // Soft-launch: locked elven-18 tap grants that shop hero, then adds to Состав.
        if (!catId && tid) {
          if (typeof grantShopHero === "function") grantShopHero(tid, { silent: true });
          const owned =
            (state.profile?.cats || []).find((c) => c.templateId === tid) ||
            (state.profile?.cats || []).find((c) => deckShopTemplate(c.templateId) === tid);
          catId = owned?.catId || "";
        }
        if (!catId) return;
        const cat = collectionCatById(catId);
        const name = catSheetName(cat || {});
        const { pi } = collectionActiveSquadSlots();
        const squadName =
          state.profile?.presets?.[pi]?.name || COL_SQUAD_NAMES[pi] || "отряд";
        const result = collectionToggleCatInActive(catId);
        if (result === "full") {
          syncOriginTeamShell();
          toast("Отряд полон · тапни слот слева, чтобы очистить");
        } else if (result === "removed") {
          syncOriginTeamShell();
          toast(`${name} убран`);
        } else if (result === "replaced") {
          syncOriginTeamShell();
          toast(`${name} ↔ ${squadName}`);
        } else if (result === "added") {
          syncOriginTeamShell();
          toast(`${name} → ${squadName}`);
        } else if (result === "missing") {
          toast("Котик недоступен");
        }
      }
    });
  }
  return shell;
}

/**
 * MVP Beta test roster (D-077 / FULL-SPEC §1.1): all 18 shop commons are owned.
 * Client grant only — not economy SoT; shop UI still shows «Куплено».
 */
function ensureOriginElvenRosterOwned() {
  if (!state.profile) return;
  if (!Array.isArray(state.profile.cats)) state.profile.cats = [];
  for (const tid of HERO_CHEST_POOL) {
    // Exact shop_* only — starter_* twins must not block the 18 commons (D-077).
    const have = state.profile.cats.some((c) => c.templateId === tid);
    if (!have) grantShopHero(tid, { silent: true });
  }
}

function syncOriginTeamShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginTeamShell();
  if (!shell) return;
  ensureOriginElvenRosterOwned();
  collectionEnsurePresets();
  const cats = collectionRosterCats();
  const cap = state.collectionStub?.slotCap || 24;
  const meta = $("mfOxTeamMeta");
  if (meta) meta.textContent = `${cats.length} / ${cap}`;
  const { pi, slots } = collectionActiveSquadSlots();
  const nameIn = $("mfOxTeamName");
  if (nameIn && document.activeElement !== nameIn) {
    const p = state.profile?.presets?.[pi];
    nameIn.value = p?.name || COL_SQUAD_NAMES[pi] || "";
  }
  const presets = $("mfOxTeamPresets");
  if (presets) {
    presets.innerHTML = Array.from({ length: COL_SQUADS }, (_, i) => {
      const p = state.profile?.presets?.[i] || { name: COL_SQUAD_NAMES[i], catIds: [] };
      const n = (p.catIds || []).filter(Boolean).length;
      const on = pi === i;
      return `<button type="button" class="mf-ox-chip${on ? " is-on" : ""}" data-ox-preset="${i}">${p.name || COL_SQUAD_NAMES[i]} · ${n}/3</button>`;
    }).join("");
  }
  const fill = $("mfOxTeamFill");
  if (fill) fill.textContent = `${slots.filter(Boolean).length} / 3`;
  const slotHost = $("mfOxTeamSlots");
  if (slotHost) {
    slotHost.innerHTML = [0, 1, 2]
      .map((i) => {
        const id = slots[i];
        const cat = collectionCatById(id);
        if (!cat) {
          return `<button type="button" class="mf-ox-slot is-empty" data-ox-slot="${i}"><span>+</span><em>Слот</em></button>`;
        }
        const tid = typeof deckShopTemplate === "function" ? deckShopTemplate(cat.templateId) : cat.templateId;
        // Cel cutouts (no navy studio plate) — same plates as live fight / Origin home.
        const art =
          catHeroBattleArt(tid) ||
          catHeroBattleArt(cat.templateId) ||
          catHeroThumb(tid) ||
          catHeroArt(tid) ||
          "";
        const name = catSheetName(cat);
        const m = starterMeta(tid || cat.templateId);
        const role = CAT_ROLE_RU[cat.role || m.role] || "—";
        const lane = COL_LANE_LABEL[i] || "";
        return `<button type="button" class="mf-ox-slot" data-ox-slot="${i}" data-ox-slot-cat="${id}" title="Убрать">
          ${art ? `<img alt="" src="${art}"/>` : `<span>🐾</span>`}
          <em>${name}</em><small>${lane}${role ? ` · ${role}` : ""}</small>
        </button>`;
      })
      .join("");
  }
  const roleFilter = state.oxTeamRoleFilter || "all";
  const roleFilters = $("mfOxTeamRoleFilters");
  if (roleFilters) {
    roleFilters.innerHTML = OX_TEAM_ROLE_FILTERS.map((it) => {
      const on = it.id === roleFilter;
      return `<button type="button" class="mf-ox-role-chip${on ? " is-on" : ""}" data-ox-team-role="${it.id}">${it.label}</button>`;
    }).join("");
  }
  const roster = $("mfOxTeamRoster");
  if (roster) {
    const active = new Set(slots.filter(Boolean));
    // Starters are combat twins of shop_* — index both so elven-18 grid unlocks owned cats.
    const byTpl = new Map();
    for (const c of cats) {
      if (!c?.templateId) continue;
      byTpl.set(c.templateId, c);
      const shopTid = typeof deckShopTemplate === "function" ? deckShopTemplate(c.templateId) : c.templateId;
      if (shopTid) byTpl.set(shopTid, c);
    }
    const pool = HERO_CHEST_POOL.filter((tid) => {
      if (roleFilter === "all") return true;
      const c = byTpl.get(tid);
      const role = c?.role || starterMeta(tid)?.role || "";
      return role === roleFilter;
    });
    const countEl = $("mfOxTeamRosterCount");
    if (countEl) countEl.textContent = String(pool.length);
    roster.innerHTML = pool.map((tid) => {
      const c = byTpl.get(tid);
      const art = catHeroBattleArt(tid) || catHeroThumb(tid) || catHeroArt(tid) || "";
      const name = (c && catSheetName(c)) || CAT_SHEET_NAMES[tid] || tid;
      const m = starterMeta(tid);
      const role = CAT_ROLE_RU[c?.role || m.role] || "—";
      if (!c) {
        // D-077 should have granted; tap still grants then adds to Состав.
        return `<button type="button" class="mf-ox-thumb" data-ox-tid="${tid}" title="Добавить в состав">
          ${art ? `<img alt="" src="${art}"/>` : `<span>🐾</span>`}
          <em>${name}</em><small>${role}</small>
        </button>`;
      }
      const on = active.has(c.catId);
      return `<button type="button" class="mf-ox-thumb${on ? " is-on" : ""}" data-ox-cat="${c.catId}">
        ${art ? `<img alt="" src="${art}"/>` : `<span>🐾</span>`}
        <em>${name}</em><small>${role}</small>
      </button>`;
    }).join("");
  }
  // Cel10 elven-18 authored face-right — no applySpriteFacing wrap (collapses slot thumbs).
  syncOriginDockActive();
  syncOriginTopbar();
}

const ORIGIN_PRACTICE_V = "4";
function ensureOriginPracticeShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginPractice");
  if (shell && shell.dataset.pracV !== ORIGIN_PRACTICE_V) {
    shell.remove();
    shell = null;
    $("viewPractice")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewPractice",
    "mfOriginPractice",
    `
    <div class="mf-ox-world mf-ox-world--practice">
      <section class="mf-ox-panel mf-ox-vs mf-ox-vs--row">
        <div id="mfOxPracAllies" class="mf-ox-vs__side mf-ox-vs__side--row"></div>
        <div class="mf-ox-vs__mid"><b>VS</b><em>3v3</em></div>
        <div id="mfOxPracFoes" class="mf-ox-vs__side mf-ox-vs__side--row"></div>
      </section>
      <section class="mf-ox-panel mf-ox-panel--roster">
        <div id="mfOxPracRoster" class="mf-ox-roster" aria-label="Котики"></div>
      </section>
      <div class="mf-ox-cta-row">
        <button type="button" class="mf-ox-btn mf-ox-btn--amber" data-ox-prac="autopick">Автоподбор</button>
        <span id="mfOxPracFill" class="mf-ox-prac-fill">0 / 3</span>
        <button type="button" class="mf-ox-btn" id="mfOxPracStart">Начать бой</button>
      </div>
    </div>`,
  );
  if (shell) shell.dataset.pracV = ORIGIN_PRACTICE_V;
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    shell.addEventListener("click", (ev) => {
      if (ev.target.closest("#mfOxPracStart")) {
        ensurePracticeSquadState();
        if (!Array.isArray(state.practiceSquad) || state.practiceSquad.length !== 3) {
          toast("Выберите 3 котиков");
          return;
        }
        startPractice(false);
        return;
      }
      if (ev.target.closest('[data-ox-prac="autopick"]')) {
        state.practiceSquad = ["shop_tank_fire", "shop_fighter_fire", "shop_support_water"];
        syncOriginPracticeShell();
        toast("Автоподбор · Барсик · Рыжик · Мурка");
        return;
      }
      const ally = ev.target.closest("#mfOxPracAllies [data-ox-prac-slot]");
      if (ally) {
        const tid = ally.getAttribute("data-ox-prac-slot");
        if (tid) removePracticeHero(tid);
        return;
      }
      const hero = ev.target.closest("[data-ox-prac-hero]");
      if (hero) {
        const key = hero.getAttribute("data-ox-prac-hero");
        const h = practiceHeroByKey(key);
        if (h && state.practiceSquad.includes(h.templateId)) removePracticeHero(h.templateId);
        else addPracticeHero(key);
      }
    });
  }
  return shell;
}

function syncOriginPracticeShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginPracticeShell();
  if (!shell) return;
  ensurePracticeSquadState();
  const squad = state.practiceSquad || [];
  const heroes = squad.map((id) => practiceHeroByTemplate(id)).filter(Boolean);
  const fill = $("mfOxPracFill");
  if (fill) fill.textContent = `${heroes.length} / 3`;
  const start = $("mfOxPracStart");
  if (start) {
    const ready = heroes.length === 3;
    start.disabled = !ready;
    start.classList.toggle("is-disabled", !ready);
  }
  const allies = $("mfOxPracAllies");
  if (allies) {
    allies.innerHTML = PRACTICE_VISUAL_LANES.map((laneIdx) => {
      const h = heroes[laneIdx];
      if (!h) {
        return `<button type="button" class="mf-ox-mini is-empty" data-ox-prac-slot=""><span>+</span><em>${PRACTICE_LANE_LABEL[laneIdx] || "Пусто"}</em></button>`;
      }
      const art = catHeroBattleArt(h.templateId) || catHeroArt(h.templateId) || catHeroThumb(h.templateId) || "";
      return `<button type="button" class="mf-ox-mini" data-ox-prac-slot="${h.templateId}" title="Убрать">${art ? `<img alt="" src="${art}" decoding="async"/>` : ""}<em>${h.short}</em></button>`;
    }).join("");
  }
  const foes = $("mfOxPracFoes");
  if (foes) {
    foes.innerHTML = ORIGIN_PRACTICE_DUMMIES.map((d) => {
      const art = (PRACTICE_DUMMY_ART_FALLBACKS[d.tid] || [])[0] || "";
      return `<div class="mf-ox-mini mf-ox-mini--foe">${art ? `<img alt="" src="${art}" decoding="async"/>` : ""}<em>${d.name}</em><small>${d.role} · ${d.hp}</small></div>`;
    }).join("");
  }
  const roster = $("mfOxPracRoster");
  if (roster) {
    roster.innerHTML = ORIGIN_PRACTICE_KEYS.map((key) => {
      const h = practiceHeroByKey(key);
      if (!h) return "";
      const on = squad.includes(h.templateId);
      // Cel cutouts (no studio black plate) — same as Team / live fight.
      const art =
        catHeroBattleArt(h.templateId) || catHeroThumb(h.templateId) || catHeroArt(h.templateId) || "";
      return `<button type="button" class="mf-ox-thumb mf-ox-thumb--avatar${on ? " is-on" : ""}" data-ox-prac-hero="${key}">
        ${art ? `<img alt="" src="${art}" decoding="async"/>` : ""}<em>${h.short}</em><small>${h.roleRu}</small>
      </button>`;
    }).join("");
  }
  syncOriginDockActive();
  syncOriginTopbar();
}

const ORIGIN_SHOP_V = "4";
const ORIGIN_COIN_BAGS = [
  {
    id: "fish_pack_s",
    name: "Маленький мешок",
    detail: "+500 рыбок",
    amount: 500,
    price: 50,
    img: "/stitch-assets/shop-icons/coin-bag-s.webp?v=bag1",
  },
  {
    id: "fish_pack_m",
    name: "Большой мешок",
    detail: "+2 000 рыбок",
    amount: 2000,
    price: 180,
    img: "/stitch-assets/shop-icons/coin-bag-l.webp?v=bag1",
  },
];
/** Soft-launch battle potions (§5 shop consumables) — after coin bags. */
const ORIGIN_POTION_OFFERS = [
  {
    id: "potion_heal_pack",
    name: "Зелье жизни ×10",
    detail: "Бой · +HP",
    matId: "potion_heal",
    qty: 10,
    price: 110,
    img: "/stitch-assets/pass-icons/potion-heal.webp?v=cut4",
  },
  {
    id: "potion_cleanse_pack",
    name: "Отвар очищения ×10",
    detail: "Бой · −1 дебафф",
    matId: "potion_cleanse",
    qty: 10,
    price: 120,
    img: "/stitch-assets/pass-icons/potion-cleanse.webp?v=cut4",
  },
  {
    id: "potion_energy_pack",
    name: "Эликсир энергии ×10",
    detail: "Бой · +1 AP",
    matId: "potion_energy",
    qty: 10,
    price: 150,
    img: "/stitch-assets/pass-icons/potion-energy.webp?v=cut4",
  },
];

function ensureOriginShopShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginShop");
  if (shell && shell.dataset.shopV !== ORIGIN_SHOP_V) {
    shell.remove();
    shell = null;
  }
  shell = mountOriginShell(
    "viewShop",
    "mfOriginShop",
    `
    <div class="mf-ox-world">
      <div id="mfOxShopList" class="mf-ox-shop-list"></div>
    </div>`,
  );
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    shell.addEventListener("click", (ev) => {
      const buy = ev.target.closest("[data-ox-shop-buy]");
      if (!buy) return;
      const id = buy.getAttribute("data-ox-shop-buy");
      const price = Number(buy.getAttribute("data-ox-price") || 0);
      if (id === "pass_buy") {
        buyBattlePass().then(() => {
          syncOriginShopShell();
          syncOriginPassShell();
        });
        return;
      }
      purchaseShopSku(id, price);
      syncOriginShopShell();
      syncOriginTopbar();
    });
  }
  if (shell) shell.dataset.shopV = ORIGIN_SHOP_V;
  return shell;
}

function syncOriginShopShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginShopShell();
  if (!shell) return;
  const list = $("mfOxShopList");
  if (!list) return;
  const rows = [];
  const passOwned = !!state.passOwned || passActive();
  rows.push(`
    <article class="mf-ox-offer">
      <div class="mf-ox-offer__ico">🏅</div>
      <div class="mf-ox-offer__body">
        <strong>Боевой пасс</strong>
        <span>4 PvE / 10 PvP · ×2 XP · финал: кот</span>
      </div>
      ${
        passOwned
          ? `<span class="mf-ox-owned">Активен</span>`
          : `<button type="button" class="mf-ox-btn" data-ox-shop-buy="pass_buy" data-ox-price="0">Купить</button>`
      }
    </article>`);
  for (const bag of ORIGIN_COIN_BAGS) {
    rows.push(`
      <article class="mf-ox-offer mf-ox-offer--coins">
        <div class="mf-ox-offer__ico"><img alt="" src="${bag.img}" decoding="async"/></div>
        <div class="mf-ox-offer__body">
          <strong>${bag.name}</strong>
          <span>${bag.detail} · ${bag.price} рыбки</span>
        </div>
        <button type="button" class="mf-ox-btn" data-ox-shop-buy="${bag.id}" data-ox-price="${bag.price}">Купить</button>
      </article>`);
  }
  for (const pot of ORIGIN_POTION_OFFERS) {
    rows.push(`
      <article class="mf-ox-offer mf-ox-offer--coins">
        <div class="mf-ox-offer__ico"><img alt="" src="${pot.img}" decoding="async"/></div>
        <div class="mf-ox-offer__body">
          <strong>${pot.name}</strong>
          <span>${pot.detail} · ${pot.price} рыбки</span>
        </div>
        <button type="button" class="mf-ox-btn" data-ox-shop-buy="${pot.id}" data-ox-price="${pot.price}">Купить</button>
      </article>`);
  }
  for (const tid of HERO_CHEST_POOL) {
    const meta = starterMeta(tid) || {};
    const role = meta.role || "";
    const name = CAT_SHEET_NAMES[tid] || tid;
    const art = catHeroThumb(tid) || catHeroArt(tid) || "";
    const price = SHOP_HERO_PRICE[role] || 90;
    const owned = (state.profile?.cats || []).some((c) => c.templateId === tid);
    rows.push(`
      <article class="mf-ox-offer">
        <div class="mf-ox-offer__ico">${art ? `<img alt="" src="${art}"/>` : "🐾"}</div>
        <div class="mf-ox-offer__body">
          <strong>${name}</strong>
          <span>${CAT_ELEMENT_RU[meta.element] || "—"} · ${CAT_ROLE_RU[role] || role} · ${price} рыбки</span>
        </div>
        ${
          owned
            ? `<span class="mf-ox-owned">Куплено</span>`
            : `<button type="button" class="mf-ox-btn" data-ox-shop-buy="${tid}" data-ox-price="${price}">Купить</button>`
        }
      </article>`);
  }
  list.innerHTML = rows.join("");
  syncOriginDockActive();
  syncOriginTopbar();
}

const ORIGIN_PASS_V = "4";
function syncOriginPassScrollArrows() {
  const track = $("mfOxPassTrack");
  const left = $("mfOxPassScrollLeft");
  const right = $("mfOxPassScrollRight") || $("mfOxPassScroll");
  if (!track) return;
  const max = Math.max(0, track.scrollWidth - track.clientWidth);
  const x = track.scrollLeft;
  // Snap/spacers can leave a few px residual; treat near-edges as edges.
  const eps = 12;
  if (left) left.hidden = x <= eps;
  if (right) right.hidden = max - x <= eps || max <= eps;
}

function ensureOriginPassShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginPass");
  if (shell && shell.dataset.passV !== ORIGIN_PASS_V) {
    shell.remove();
    shell = null;
    $("viewPass")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewPass",
    "mfOriginPass",
    `
    <div class="mf-ox-world mf-ox-world--pass">
      <section class="mf-ox-pass-xpbar" aria-label="Уровень пасса">
        <strong id="mfOxPassLvl">Ур. 1</strong>
        <div class="mf-ox-xp"><i id="mfOxPassXpBar"></i></div>
        <em id="mfOxPassXpLabel">0 XP</em>
        <span id="mfOxPassElite">Элита выкл</span>
        <span id="mfOxPassSeason" class="mf-ox-pass-xpbar__season">1 / ${ORIGIN_PASS_DAYS}</span>
      </section>
      <section class="mf-ox-panel mf-ox-panel--grow mf-ox-panel--pass-track">
        <div class="mf-ox-panel__head">
          <span>Награды</span>
          <span class="mf-ox-pass-rails"><i>бесплатно</i><i>с пассом</i></span>
          <span id="mfOxPassHint" class="mf-ox-hint">${ORIGIN_PASS_DAYS} ур.</span>
        </div>
        <div class="mf-ox-pass-track-wrap">
          <button type="button" class="mf-ox-pass-arrow mf-ox-pass-arrow--left" id="mfOxPassScrollLeft" aria-label="Назад" hidden>
            <span class="material-symbols-outlined">chevron_left</span>
          </button>
          <div id="mfOxPassTrack" class="mf-ox-pass-track" role="region" aria-label="Трек боевого пропуска"></div>
          <button type="button" class="mf-ox-pass-arrow mf-ox-pass-arrow--right" id="mfOxPassScrollRight" aria-label="Дальше">
            <span class="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      </section>
      <div class="mf-ox-pass-claimbar">
        <button type="button" class="mf-ox-btn mf-ox-btn--wide" id="mfOxPassBuy">Активировать пасс</button>
        <button type="button" class="mf-ox-btn mf-ox-btn--amber mf-ox-btn--wide" id="mfOxPassClaimAll">Забрать награды</button>
      </div>
    </div>`,
  );
  if (shell) shell.dataset.passV = ORIGIN_PASS_V;
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    shell.addEventListener("click", (ev) => {
      if (ev.target.closest("#mfOxPassBuy")) {
        buyBattlePass().then(() => syncOriginPassShell());
        return;
      }
      if (ev.target.closest("#mfOxPassClaimAll")) {
        if (typeof passClaimAllAvailable === "function") passClaimAllAvailable();
        syncOriginPassShell();
        return;
      }
      const track = $("mfOxPassTrack");
      const step = () => Math.max(220, (track?.clientWidth || 0) * 0.7);
      if (ev.target.closest("#mfOxPassScrollRight") || ev.target.closest("#mfOxPassScroll")) {
        track?.scrollBy({ left: step(), behavior: "smooth" });
        return;
      }
      if (ev.target.closest("#mfOxPassScrollLeft")) {
        track?.scrollBy({ left: -step(), behavior: "smooth" });
        return;
      }
      const claim = ev.target.closest("[data-ox-pass-claim]");
      if (claim) {
        const kind = claim.getAttribute("data-ox-pass-claim");
        const day = Number(claim.getAttribute("data-ox-pass-day"));
        if (kind && day) {
          passClaimReward(kind, day);
          syncOriginPassShell();
        }
      }
    });
    const track = () => $("mfOxPassTrack");
    const bindScroll = () => {
      const el = track();
      if (!el || el.dataset.arrowBound === "1") return;
      el.dataset.arrowBound = "1";
      el.addEventListener("scroll", () => syncOriginPassScrollArrows(), { passive: true });
    };
    bindScroll();
  }
  return shell;
}

function originPassCellHtml(track, day, reward, { current, locked, claimed, canClaim, needsElite }) {
  const r = reward || {};
  const elite = track === "elite";
  const gated = !!needsElite;
  const status = claimed
    ? `<span class="mf-ox-owned">✓</span>`
    : canClaim && !gated
      ? `<button type="button" class="mf-ox-btn mf-ox-btn--tiny" data-ox-pass-claim="${track}" data-ox-pass-day="${day}">Забрать</button>`
      : `<span class="mf-ox-lock">${gated ? "★" : "🔒"}</span>`;
  return `<div class="mf-ox-pass-cell${elite ? " is-elite" : ""}${current ? " is-on" : ""}${locked || gated ? " is-locked" : ""}" data-ox-pass-day="${day}" data-ox-pass-track="${track}">
    <div class="mf-ox-pass-cell__art">${r.img ? `<img alt="" src="${r.img}" decoding="async"/>` : `<span class="mf-ox-pass-cell__ico">🎁</span>`}</div>
    <div class="mf-ox-pass-cell__meta"><em>${r.name || "Награда"}</em>${status}</div>
  </div>`;
}

/** Origin «Бои» hub — live page + Soon page (dungeon/raid/guild) (D-070). */
const ORIGIN_BATTLES_V = "11";
const ORIGIN_BATTLES_PAGES = [
  [
    {
      id: "practice",
      title: "Практика",
      body: "3 манекена · без энергии",
      art: "/stitch-assets/mode-banners/practice.webp?v=cel24",
    },
    {
      id: "pve",
      title: "Мифмир",
      body: "Поход 3×3 · узлы Мифмира",
      art: "/stitch-assets/mode-banners/pve.webp?v=cel23",
    },
    {
      id: "pvp",
      title: "Арена",
      body: "Бой 3×3 · рейтинг / без рейтинга",
      art: "/stitch-assets/mode-banners/pvp.webp?v=cel29",
    },
  ],
  [
    {
      id: "dungeon",
      title: "Данжи",
      body: "Пати 4×12 · этажи и боссы",
      art: "/stitch-assets/mode-banners/dungeon.webp?v=cel2",
      soon: true,
    },
    {
      id: "raid",
      title: "Рейды",
      body: "Пати 4×12 · этажи и боссы",
      art: "/stitch-assets/mode-banners/raid.webp?v=cel2",
      soon: true,
    },
    {
      id: "guild",
      title: "Война гильдий",
      body: "Клан vs клан · осада",
      art: "/stitch-assets/mode-banners/guild.webp?v=cel2",
      soon: true,
    },
  ],
];

function ensureOriginBattlesShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginBattles");
  if (shell && shell.dataset.battlesV !== ORIGIN_BATTLES_V) {
    shell.remove();
    shell = null;
    $("viewBattleHub")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewBattleHub",
    "mfOriginBattles",
    `
    <div class="mf-ox-world mf-ox-battles">
      <button type="button" class="mf-ox-battles-arrow mf-ox-battles-arrow--prev" id="mfOxBattlesPrev" data-ox-battles-page="-1" aria-label="Рабочие режимы" hidden>
        <span class="material-symbols-outlined">chevron_left</span>
      </button>
      <div class="mf-ox-modes" id="mfOxModes"></div>
      <button type="button" class="mf-ox-battles-arrow mf-ox-battles-arrow--next" id="mfOxBattlesNext" data-ox-battles-page="1" aria-label="Скоро">
        <span class="material-symbols-outlined">chevron_right</span>
      </button>
    </div>`,
  );
  if (shell) shell.dataset.battlesV = ORIGIN_BATTLES_V;
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    shell.addEventListener("click", (ev) => {
      const pageBtn = ev.target.closest("[data-ox-battles-page]");
      if (pageBtn) {
        const delta = Number(pageBtn.getAttribute("data-ox-battles-page")) || 0;
        const max = ORIGIN_BATTLES_PAGES.length - 1;
        state.oxBattlesPage = Math.max(0, Math.min(max, (state.oxBattlesPage || 0) + delta));
        syncOriginBattlesShell();
        return;
      }
      const modeBtn = ev.target.closest("[data-ox-mode]");
      if (!modeBtn || modeBtn.classList.contains("is-soon")) {
        if (modeBtn?.classList.contains("is-soon")) toast("Скоро");
        return;
      }
      const mode = modeBtn.getAttribute("data-ox-mode");
      if (mode === "practice") navigate("practice", { primary: "combat" });
      else if (mode === "pve") navigate("pve", { primary: "combat" });
      else if (mode === "pvp") navigate("pvp", { primary: "combat" });
    });
  }
  return shell;
}

function syncOriginBattlesShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginBattlesShell();
  if (!shell) return;
  const page = Math.max(0, Math.min(ORIGIN_BATTLES_PAGES.length - 1, state.oxBattlesPage || 0));
  state.oxBattlesPage = page;
  const modes = $("mfOxModes");
  if (modes) {
    modes.innerHTML = (ORIGIN_BATTLES_PAGES[page] || [])
      .map((m) => {
        const soon = m.soon ? " is-soon" : "";
        const soonMark = m.soon ? `<span class="mf-ox-mode__soon">Скоро</span>` : "";
        return `<button type="button" class="mf-ox-mode${soon}" data-ox-mode="${m.id}"${m.soon ? ' aria-disabled="true"' : ""}>
          <span class="mf-ox-mode__art-wrap">
            <img class="mf-ox-mode__art" alt="" src="${m.art}" decoding="async"/>
            ${soonMark}
          </span>
          <strong>${m.title}</strong>
          <em>${m.body}</em>
        </button>`;
      })
      .join("");
  }
  const prev = $("mfOxBattlesPrev");
  const next = $("mfOxBattlesNext");
  if (prev) prev.hidden = page <= 0;
  if (next) next.hidden = page >= ORIGIN_BATTLES_PAGES.length - 1;
  syncOriginDockActive();
  syncOriginTopbar();
}

/** Main hub via «Хранитель» — news row + portal row (D-073). */
const ORIGIN_HUB_V = "11";
const ORIGIN_HUB_TILES = [
  {
    id: "news_dungeons",
    title: "Данжи и Рейды",
    body: "Пати 4×12 · этажи и боссы",
    art: "/stitch-assets/mode-banners/hub-update.webp?v=cel2",
    news: true,
  },
  {
    id: "news_guild",
    title: "Война гильдий",
    body: "Новые PvP · клан против клана",
    art: "/stitch-assets/mode-banners/hub-season.webp?v=cel2",
    news: true,
  },
  {
    id: "news_autobattle",
    title: "Автобой",
    body: "Бонус за боевой пасс",
    art: "/stitch-assets/mode-banners/hub-content.webp?v=cel3",
    news: true,
  },
  {
    id: "pvp",
    title: "PvP Арена",
    body: "Ranked · unranked · дружеский",
    art: "/stitch-assets/mode-banners/pvp.webp?v=cel29",
  },
  {
    id: "pve",
    title: "Mythmir PvE",
    body: "Поход 3v3 · узлы Мифмира",
    art: "/stitch-assets/mode-banners/pve.webp?v=cel23",
  },
  {
    id: "pass",
    title: "Боевой пасс",
    body: "Магазин · купить elite",
    art: "/stitch-assets/mode-banners/pass.webp?v=cel7",
  },
];

function ensureOriginHubShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginHub");
  if (shell && shell.dataset.hubV !== ORIGIN_HUB_V) {
    shell.remove();
    shell = null;
    $("viewNews")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewNews",
    "mfOriginHub",
    `
    <div class="mf-ox-world mf-ox-hub">
      <header class="mf-ox-banner"><strong>Главный хаб</strong><span>Новости · порталы</span></header>
      <div class="mf-ox-hub-portals" id="mfOxHubTiles"></div>
    </div>`,
  );
  if (shell) shell.dataset.hubV = ORIGIN_HUB_V;
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    shell.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-ox-hub]");
      if (!btn) return;
      if (btn.classList.contains("is-news") || btn.getAttribute("data-ox-hub-news") === "1") {
        toast("Новости · скоро");
        return;
      }
      const go = btn.getAttribute("data-ox-hub");
      if (go === "pve") navigate("pve", { primary: "combat" });
      else if (go === "pvp") navigate("pvp", { primary: "combat" });
      else if (go === "pass") navigate("pass", { primary: "pass" });
      else if (go === "battles") navigate("battle_hub", { primary: "combat" });
      else if (go === "home") navigate("home", { primary: "character" });
    });
  }
  return shell;
}

function syncOriginHubShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginHubShell();
  if (!shell) return;
  const tiles = $("mfOxHubTiles");
  if (tiles) {
    tiles.innerHTML = ORIGIN_HUB_TILES.map((t) => {
      const news = !!t.news;
      return `<button type="button" class="mf-ox-mode${news ? " is-news" : ""}" data-ox-hub="${t.id}"${news ? ' data-ox-hub-news="1" aria-disabled="true"' : ""}>
        <span class="mf-ox-mode__art-wrap">
          <img class="mf-ox-mode__art" alt="" src="${t.art}" decoding="async"/>
          ${news ? `<span class="mf-ox-mode__news">NEWS</span>` : ""}
        </span>
        <strong>${t.title}</strong>
        <em>${t.body}</em>
      </button>`;
    }).join("");
  }
  syncOriginDockActive();
  syncOriginTopbar();
}

/** Origin Mythmir PvE lobby (D-072) — replaces Stitch yard desk. */
const ORIGIN_PVE_V = "4";
const PVE_SOON_NODE_BG = "/stitch-assets/pve-fight/soon-stub.webp?v=cel30";

function ensureOriginPveShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginPve");
  if (shell && shell.dataset.pveV !== ORIGIN_PVE_V) {
    shell.remove();
    shell = null;
    $("viewYard")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewYard",
    "mfOriginPve",
    `
    <div class="mf-ox-world mf-ox-world--pve">
      <div class="mf-ox-chapters-row">
        <button type="button" class="mf-ox-chapter-arrow" id="mfOxPvePagePrev" data-ox-pve-page="-1" aria-label="Главы 1–5" hidden>
          <span class="material-symbols-outlined">chevron_left</span>
        </button>
        <div id="mfOxPveChapters" class="mf-ox-chapters"></div>
        <button type="button" class="mf-ox-chapter-arrow" id="mfOxPvePageNext" data-ox-pve-page="1" aria-label="Главы 6–10">
          <span class="material-symbols-outlined">chevron_right</span>
        </button>
      </div>
      <section class="mf-ox-panel mf-ox-panel--grow">
        <div class="mf-ox-panel__head"><span>Узлы главы</span><span id="mfOxPveChapterLabel">1</span></div>
        <div id="mfOxPveNodes" class="mf-ox-nodes"></div>
      </section>
      <div class="mf-ox-cta-row mf-ox-cta-row--pve">
        <button type="button" class="mf-ox-btn mf-ox-btn--amber" id="mfOxPveSquad">Выбор отряда</button>
        <button type="button" class="mf-ox-btn" id="mfOxPveStart">В бой</button>
      </div>
      <div id="mfOxPveSquadSheet" class="mf-ox-pve-squad-sheet hidden" role="dialog" aria-label="Выбор отряда"></div>
    </div>`,
  );
  if (shell) shell.dataset.pveV = ORIGIN_PVE_V;
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    shell.addEventListener("click", (ev) => {
      const pageBtn = ev.target.closest("[data-ox-pve-page]");
      if (pageBtn) {
        const delta = Number(pageBtn.getAttribute("data-ox-pve-page")) || 0;
        const page = Math.max(0, Math.min(1, (Number(state.pveChapterPage) || 0) + delta));
        state.pveChapterPage = page;
        // Jump to first chapter of the page when paging.
        state.pveChapter = page === 0 ? 1 : 6;
        syncOriginPveShell();
        return;
      }
      const ch = ev.target.closest("[data-ox-pve-ch]");
      if (ch) {
        state.pveChapter = Number(ch.getAttribute("data-ox-pve-ch")) || 1;
        state.pveChapterPage = state.pveChapter >= 6 ? 1 : 0;
        syncOriginPveShell();
        return;
      }
      const node = ev.target.closest("[data-ox-pve-node]");
      if (node) {
        if (node.classList.contains("is-soon")) {
          toast("Скоро · главы 6–10");
          return;
        }
        state.selectedStageId = node.getAttribute("data-ox-pve-node") || state.selectedStageId;
        syncOriginPveShell();
        return;
      }
      if (ev.target.closest("#mfOxPveSquad")) {
        const sheet = $("mfOxPveSquadSheet");
        if (sheet) {
          const open = sheet.classList.toggle("hidden") === false;
          if (open) fillOriginPveSquadSheet();
        }
        return;
      }
      const pick = ev.target.closest("[data-ox-pve-squad]");
      if (pick) {
        const pi = Number(pick.getAttribute("data-ox-pve-squad"));
        if (pi >= 0 && pi < COL_SQUADS) {
          state.colPresetIndex = pi;
          collectionEnsurePresets();
          toast(`${COL_SQUAD_NAMES[pi] || "Отряд"} выбран`);
        }
        $("mfOxPveSquadSheet")?.classList.add("hidden");
        syncOriginPveShell();
        return;
      }
      if (ev.target.closest("#mfOxPveStart")) {
        const chNow = Math.max(1, Math.min(10, Number(state.pveChapter) || 1));
        if (chNow >= 6) {
          toast("Скоро · главы 6–10");
          return;
        }
        if (typeof startYard === "function") startYard();
        else toast("Старт PvE…");
      }
    });
  }
  return shell;
}

function fillOriginPveSquadSheet() {
  const sheet = $("mfOxPveSquadSheet");
  if (!sheet) return;
  collectionEnsurePresets();
  const active = state.colPresetIndex || 0;
  sheet.innerHTML = `<div class="mf-ox-pve-squad-sheet__card">
    <div class="mf-ox-panel__head"><span>Выбор отряда</span><button type="button" class="mf-ox-chip" data-ox-pve-squad-close="1">Закрыть</button></div>
    <div class="mf-ox-pve-squad-sheet__list">${Array.from({ length: COL_SQUADS }, (_, pi) => {
      const p = state.profile?.presets?.[pi] || { name: COL_SQUAD_NAMES[pi], catIds: [] };
      const n = (p.catIds || []).filter(Boolean).length;
      const on = active === pi;
      return `<button type="button" class="mf-ox-pve-squad-pick${on ? " is-on" : ""}" data-ox-pve-squad="${pi}">
        <strong>${p.name || COL_SQUAD_NAMES[pi]}</strong><em>${n} / 3</em>
      </button>`;
    }).join("")}</div>
  </div>`;
  sheet.querySelector("[data-ox-pve-squad-close]")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    sheet.classList.add("hidden");
  });
}

function syncOriginPveShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginPveShell();
  if (!shell) return;
  const ch = Math.max(1, Math.min(10, Number(state.pveChapter) || 1));
  state.pveChapter = ch;
  // Page follows selected chapter; pager buttons set both page + chapter.
  const pageNow = ch >= 6 ? 1 : 0;
  state.pveChapterPage = pageNow;
  const chapterNums = pageNow === 0 ? [1, 2, 3, 4, 5] : [6, 7, 8, 9, 10];
  const prev = $("mfOxPvePagePrev");
  const next = $("mfOxPvePageNext");
  if (prev) prev.hidden = pageNow === 0;
  if (next) next.hidden = pageNow === 1;
  const chapters = $("mfOxPveChapters");
  if (chapters) {
    chapters.innerHTML = chapterNums
      .map((n) => {
        const soon = n >= 6;
        const full = soon ? `Глава ${n} · Скоро` : pveChapterData(n).title || `Глава ${n}`;
        const short =
          soon
            ? "Скоро"
            : String(pveChapterData(n).shortTitle || full)
                .replace(/^Глава\s+\d+\s*[·:.]?\s*/i, "")
                .trim() || full;
        return `<button type="button" class="mf-ox-chapter${n === ch ? " is-on" : ""}${soon ? " is-soon" : ""}" data-ox-pve-ch="${n}" title="${full}">
          <span class="mf-ox-chapter__num"><strong>${n}</strong><em>${short}</em></span>
        </button>`;
      })
      .join("");
  }
  const label = $("mfOxPveChapterLabel");
  if (label) {
    label.textContent =
      ch >= 6 ? `Глава ${ch} · Скоро` : `Глава ${ch} · ${pveChapterData(ch).title || ""}`;
  }
  const nodes = $("mfOxPveNodes");
  const soon = ch >= 6;
  const stages = soon
    ? [
        { id: `soon_${ch}_f1`, name: "Скоро", tip: "заглушка", soon: true },
        { id: `soon_${ch}_f2`, name: "Скоро", tip: "заглушка", soon: true },
        { id: `soon_${ch}_f3`, name: "Скоро", tip: "заглушка", soon: true },
      ]
    : [
        { id: `mythmir_${ch}_f1`, name: "Солдаты I", tip: "1 энергия" },
        { id: `mythmir_${ch}_f2`, name: "Солдаты II", tip: "1 энергия" },
        { id: `mythmir_${ch}_f3`, name: "Питбосс", tip: "1 энергия · босс" },
      ];
  if (!soon) {
    if (!state.selectedStageId || !String(state.selectedStageId).startsWith(`mythmir_${ch}_`)) {
      state.selectedStageId = stages[0].id;
    }
  }
  if (nodes) {
    const stageKey = ["entrance", "tunnel", "boss"];
    const data = soon ? null : pveChapterData(ch);
    nodes.innerHTML = stages
      .map((s, i) => {
        const on = !soon && state.selectedStageId === s.id;
        const sk = stageKey[i] || "entrance";
        const bg = soon
          ? PVE_SOON_NODE_BG
          : data?.stages?.[sk]?.art || `/stitch-assets/pve-fight/ch${ch}-${sk}.webp?v=cel25`;
        return `<button type="button" class="mf-ox-node${on ? " is-on" : ""}${i === 2 && !soon ? " is-boss" : ""}${soon ? " is-soon" : ""}" data-ox-pve-node="${s.id}" style="--mf-ox-node-bg:url('${bg}')">
          <span class="mf-ox-node__badge">${i + 1}</span>
          <span class="mf-ox-node__txt"><strong>${s.name}</strong><em>${s.tip}</em></span>
        </button>`;
      })
      .join("");
  }
  const squadBtn = $("mfOxPveSquad");
  if (squadBtn) {
    collectionEnsurePresets();
    const pi = state.colPresetIndex || 0;
    const p = state.profile?.presets?.[pi];
    const n = (p?.catIds || []).filter(Boolean).length;
    squadBtn.textContent = `Выбор отряда · ${p?.name || COL_SQUAD_NAMES[pi] || "PvE"} (${n}/3)`;
  }
  syncOriginDockActive();
  syncOriginTopbar();
}

/** Origin PvP arena lobby (D-072). */
const ORIGIN_PVP_V = "6";
function ensureOriginPvpShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOriginPvp");
  if (shell && shell.dataset.pvpV !== ORIGIN_PVP_V) {
    shell.remove();
    shell = null;
    $("viewPvp")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewPvp",
    "mfOriginPvp",
    `
    <div class="mf-ox-world mf-ox-world--pvp">
      <div class="mf-ox-pvp-hero" aria-hidden="true">
        <img class="mf-ox-pvp-hero__bg" alt="" src="/stitch-assets/mode-banners/pvp.webp?v=cel29" decoding="async"/>
        <div class="mf-ox-pvp-hero__shade"></div>
        <div class="mf-ox-pvp-hero__copy"><strong>PvP Арена</strong><em>3v3 · кросс-плей</em></div>
      </div>
      <div id="mfOxPvpModes" class="mf-ox-arena-modes mf-ox-arena-modes--full">
        <button type="button" class="mf-ox-chip mf-ox-chip--inline" data-ox-pvp-mode="ranked">Ranked <em>(MMR)</em></button>
        <button type="button" class="mf-ox-chip mf-ox-chip--inline" data-ox-pvp-mode="unranked">Unranked <em>(без рейтинга)</em></button>
        <button type="button" class="mf-ox-chip mf-ox-chip--inline" data-ox-pvp-mode="friendly">Дружеский <em>(код комнаты)</em></button>
      </div>
      <section class="mf-ox-panel mf-ox-panel--pvp-squad">
        <div class="mf-ox-pvp-split">
          <div class="mf-ox-pvp-split__team">
            <div class="mf-ox-panel__head"><span>Отряд</span><span id="mfOxPvpFill">0 / 3</span></div>
            <div id="mfOxPvpSlots" class="mf-ox-slots mf-ox-slots--pvp"></div>
          </div>
          <div class="mf-ox-pvp-split__search">
            <div class="mf-ox-panel__head"><span>Поиск команды</span><span id="mfOxPvpSearchBadge">—</span></div>
            <div id="mfOxPvpFoeSlots" class="mf-ox-slots mf-ox-slots--pvp"></div>
            <div id="mfOxPvpRoomRow" class="mf-ox-pvp-room hidden">
              <input id="mfOxPvpRoomCode" class="mf-ox-pvp-room__input" type="text" maxlength="8" placeholder="AB12CD" autocomplete="off" />
              <button type="button" class="mf-ox-btn mf-ox-btn--amber" data-ox-pvp-room-join="1">Войти</button>
            </div>
          </div>
        </div>
      </section>
      <div class="mf-ox-cta-row mf-ox-cta-row--pvp">
        <button type="button" class="mf-ox-btn mf-ox-btn--amber" id="mfOxPvpSquad">Выбор отряда</button>
        <button type="button" class="mf-ox-btn" id="mfOxPvpSearch">Искать бой</button>
      </div>
      <div id="mfOxPvpSquadSheet" class="mf-ox-pve-squad-sheet hidden" role="dialog" aria-label="Выбор отряда"></div>
    </div>`,
  );
  if (shell) shell.dataset.pvpV = ORIGIN_PVP_V;
  if (shell && shell.dataset.bound !== "1") {
    shell.dataset.bound = "1";
    shell.addEventListener("click", (ev) => {
      const mode = ev.target.closest("[data-ox-pvp-mode]")?.getAttribute("data-ox-pvp-mode");
      if (mode) {
        state.pvpArenaMode = mode;
        syncOriginPvpShell();
        return;
      }
      if (ev.target.closest("#mfOxPvpSquad")) {
        const sheet = $("mfOxPvpSquadSheet");
        if (sheet) {
          const open = sheet.classList.toggle("hidden") === false;
          if (open) fillOriginPvpSquadSheet();
        }
        return;
      }
      const pick = ev.target.closest("[data-ox-pvp-squad]");
      if (pick) {
        const pi = Number(pick.getAttribute("data-ox-pvp-squad"));
        if (applyPvpArenaSquad(pi)) {
          state.colPresetIndex = pi;
          toast(`${COL_SQUAD_NAMES[pi] || "Отряд"} выбран`);
        }
        $("mfOxPvpSquadSheet")?.classList.add("hidden");
        syncOriginPvpShell();
        return;
      }
      if (ev.target.closest("[data-ox-pvp-squad-close]")) {
        $("mfOxPvpSquadSheet")?.classList.add("hidden");
        return;
      }
      if (ev.target.closest("#mfOxPvpSearch")) {
        if (state.pvpSearching) {
          if (typeof clearPvpSearchTimer === "function") clearPvpSearchTimer();
          else state.pvpSearching = false;
          syncOriginPvpShell();
          toast("Поиск отменён");
          return;
        }
        const btn = document.querySelector("#viewPvp #btnArenaSearch, #btnArenaSearch");
        if (btn) btn.click();
        else if (typeof startPvpSearch === "function") startPvpSearch();
        else toast("Поиск PvP…");
        window.setTimeout(() => syncOriginPvpShell(), 120);
        return;
      }
      if (ev.target.closest("[data-ox-pvp-room-join]")) {
        const input = $("mfOxPvpRoomCode");
        const code = String(input?.value || "").trim();
        if (!code) {
          toast("Введите код комнаты");
          return;
        }
        toast(`Комната ${code} · stub`);
      }
    });
  }
  return shell;
}

function fillOriginPvpSquadSheet() {
  const sheet = $("mfOxPvpSquadSheet");
  if (!sheet) return;
  collectionEnsurePresets();
  const active = pvpArenaPresetIndex();
  sheet.innerHTML = `<div class="mf-ox-pve-squad-sheet__card">
    <div class="mf-ox-panel__head"><span>Выбор отряда</span><button type="button" class="mf-ox-chip" data-ox-pvp-squad-close="1">Закрыть</button></div>
    <div class="mf-ox-pve-squad-sheet__list">${Array.from({ length: COL_SQUADS }, (_, pi) => {
      const p = state.profile?.presets?.[pi] || { name: COL_SQUAD_NAMES[pi], catIds: [] };
      const n = (p.catIds || []).filter(Boolean).length;
      const on = active === pi;
      return `<button type="button" class="mf-ox-pve-squad-pick${on ? " is-on" : ""}" data-ox-pvp-squad="${pi}">
        <strong>${p.name || COL_SQUAD_NAMES[pi]}</strong><em>${n} / 3</em>
      </button>`;
    }).join("")}</div>
  </div>`;
}

function originPvpMysterySlotHtml(searching) {
  return `<div class="mf-ox-slot is-empty is-mystery${searching ? " is-searching" : ""}"><span>?</span><em>${searching ? "…" : "—"}</em></div>`;
}

function originPvpFilledSlotHtml(tid) {
  if (!tid) return originPvpMysterySlotHtml(false);
  // Full-body plate (not thumbs bust) so tall slots show the whole cat.
  const art = catHeroArt(tid) || catHeroThumb(tid) || "";
  const name = CAT_SHEET_NAMES[tid] || tid;
  return `<div class="mf-ox-slot">${art ? `<img alt="" src="${art}" decoding="async"/>` : ""}<em>${name}</em></div>`;
}

function syncOriginPvpSearchPane() {
  const slots = $("mfOxPvpFoeSlots") || $("mfOxPvpSearchPane");
  const badge = $("mfOxPvpSearchBadge");
  const room = $("mfOxPvpRoomRow");
  if (!slots) return;
  const mode = state.pvpArenaMode || "ranked";
  const searching = !!state.pvpSearching;
  const found = Array.isArray(state.pvpOpponentTeam) && state.pvpOpponentTeam.length === 3;
  if (badge) {
    if (searching) {
      const elapsed = Date.now() - (state.pvpSearchStartedAt || Date.now());
      badge.textContent = formatPvpSearchElapsed(elapsed);
    } else if (found) {
      badge.textContent = "найдено";
    } else {
      badge.textContent = mode === "friendly" ? "комната" : "ожидание";
    }
  }
  if (room) room.classList.toggle("hidden", mode !== "friendly" || searching || found);
  const phase = searching ? "searching" : found ? "found" : "idle";
  if (slots.dataset.phase === phase && phase !== "found") return;
  slots.dataset.phase = phase;
  slots.classList.remove("is-mystery-pane");
  if (found) {
    const team = state.pvpOpponentTeam || [];
    slots.innerHTML = [0, 1, 2].map((i) => originPvpFilledSlotHtml(team[i])).join("");
    return;
  }
  slots.innerHTML = [0, 1, 2].map(() => originPvpMysterySlotHtml(searching)).join("");
}

function schedulePvpLoadAfterFound(delayMs = 1800) {
  window.setTimeout(() => {
    if (typeof openPvpLoad === "function") openPvpLoad();
  }, delayMs);
}

function syncOriginPvpShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginPvpShell();
  if (!shell) return;
  ensurePvpSquad();
  const mode = state.pvpArenaMode || "ranked";
  shell.querySelectorAll("[data-ox-pvp-mode]").forEach((btn) => {
    btn.classList.toggle("is-on", btn.getAttribute("data-ox-pvp-mode") === mode);
  });
  const squad = state.pvpSquad || [];
  const fill = $("mfOxPvpFill");
  if (fill) fill.textContent = `${squad.filter(Boolean).length} / 3`;
  const slots = $("mfOxPvpSlots");
  if (slots) {
    slots.innerHTML = [0, 1, 2]
      .map((i) => {
        const tid = squad[i];
        if (!tid) return `<div class="mf-ox-slot is-empty"><span>+</span><em>Слот</em></div>`;
        return originPvpFilledSlotHtml(tid);
      })
      .join("");
  }
  const squadBtn = $("mfOxPvpSquad");
  if (squadBtn) {
    const pi = pvpArenaPresetIndex();
    const p = state.profile?.presets?.[pi];
    const n = (p?.catIds || []).filter(Boolean).length;
    squadBtn.textContent = `Выбор отряда · ${p?.name || COL_SQUAD_NAMES[pi] || "PvP"} (${n}/3)`;
  }
  const searchBtn = $("mfOxPvpSearch");
  if (searchBtn) searchBtn.textContent = state.pvpSearching ? "Отмена" : "Искать бой";
  syncOriginPvpSearchPane();
  syncOriginDockActive();
  syncOriginTopbar();
}

function syncOriginPassShell() {
  if (!originShellReady()) return;
  ensureOriginMobileChrome();
  const shell = ensureOriginPassShell();
  if (!shell) return;
  ensurePassClaimState();
  const lvl = state.passLevel || 1;
  const xp = state.passXp || 0;
  const active = passActive();
  const season = $("mfOxPassSeason");
  if (season) season.textContent = `${Math.min(lvl, ORIGIN_PASS_DAYS)} / ${ORIGIN_PASS_DAYS}`;
  const lvlEl = $("mfOxPassLvl");
  if (lvlEl) lvlEl.textContent = `Ур. ${lvl}`;
  const bar = $("mfOxPassXpBar");
  if (bar) bar.style.width = `${Math.min(100, Math.round((xp / PASS_XP_PER_LEVEL) * 100))}%`;
  const xpLabel = $("mfOxPassXpLabel");
  if (xpLabel) xpLabel.textContent = `${xp.toLocaleString("ru-RU")} / ${PASS_XP_PER_LEVEL.toLocaleString("ru-RU")} XP`;
  const elite = $("mfOxPassElite");
  if (elite) elite.textContent = active ? "Элита вкл" : "Элита выкл";
  const buy = $("mfOxPassBuy");
  if (buy) {
    buy.textContent = active || state.passOwned ? "Пасс активен" : "Активировать пасс";
    buy.disabled = !!(active || state.passOwned);
  }
  const track = $("mfOxPassTrack");
  if (track) {
    const rows = PASS_SEASON_TRACK.slice(0, ORIGIN_PASS_DAYS);
    track.innerHTML = rows
      .map((row) => {
        const current = row.day === lvl;
        const freeClaimed = passRewardClaimed("free", row.day);
        const eliteClaimed = passRewardClaimed("elite", row.day);
        const freeCan = passCanClaim("free", row.day);
        const eliteCan = passCanClaim("elite", row.day);
        const freeLocked = !freeClaimed && !freeCan;
        const eliteLocked = !eliteClaimed && !eliteCan;
        const needsElite = !active && !eliteClaimed;
        return `<div class="mf-ox-pass-col${current ? " is-on" : ""}${row.day === ORIGIN_PASS_DAYS ? " is-finale" : ""}" data-ox-pass-col="${row.day}">
          ${originPassCellHtml("free", row.day, row.free, { current, locked: freeLocked, claimed: freeClaimed, canClaim: freeCan, needsElite: false })}
          <b class="mf-ox-pass-col__day">${row.day}</b>
          ${originPassCellHtml("elite", row.day, row.elite, { current, locked: eliteLocked, claimed: eliteClaimed, canClaim: eliteCan, needsElite })}
        </div>`;
      })
      .join("");
  }
  const trackEl = $("mfOxPassTrack");
  if (trackEl) {
    if (trackEl.dataset.arrowBound !== "1") {
      trackEl.dataset.arrowBound = "1";
      trackEl.addEventListener("scroll", () => syncOriginPassScrollArrows(), { passive: true });
    }
    // Rebuild resets intent to start; keep arrows honest after layout.
    trackEl.scrollLeft = 0;
    window.requestAnimationFrame(() => syncOriginPassScrollArrows());
  }
  syncOriginPassScrollArrows();
  syncOriginDockActive();
  syncOriginTopbar();
}

function renderHomeRoster(cat) {
  const list = $("homeRoster");
  const axList = $("mfAxHomeRoster");
  ensureOriginElvenRosterOwned(); // D-077 MVP: all 18 available
  const cats = homeRosterCats();
  const shown = homeRosterByRole(cats, state.homeRoleFilter || "all");
  const emptyHtml = `<div class="p-2 rounded-xl border border-dashed border-outline-variant/40 text-outline-variant text-center text-xs">Нет героев</div>`;
  const deskHtml = (c) => {
    const on = c.catId === cat?.catId;
    const name = catSheetName(c);
    const m = starterMeta(c.templateId);
    const role = CAT_ROLE_RU[c.role || m.role] || c.role || "—";
    const el = CAT_ELEMENT_RU[c.element || m.element] || c.element || m.element || "—";
    const art = catHeroThumb(c.templateId);
    const s = statsForCat(c);
    const power = sheetPower(s);
    return `<button type="button" data-home-cat="${c.catId}" class="home-roster-row p-2 rounded-xl flex items-center gap-2 shrink-0 text-left border transition-colors ${on ? "bg-surface-container-highest border-primary/50 shadow" : "bg-surface-container-lowest/40 border-outline-variant/40 hover:border-primary/40"}">
        ${art ? `<img alt="" src="${art}" class="home-roster-avatar w-12 h-12 object-contain object-top rounded bg-surface-container-lowest shrink-0"/>` : `<span class="material-symbols-outlined text-primary">pets</span>`}
        <span class="home-roster-meta flex flex-col min-w-0 flex-1 gap-0.5">
          <span class="font-label-sm text-label-sm text-on-surface truncate font-bold">${name}</span>
          <span class="text-[10px] text-on-surface-variant truncate">${role} · ${el}</span>
          <span class="home-roster-stats flex items-center gap-2 text-[9px] font-stat text-on-surface-variant">
            <span>АТК <b class="text-primary">${formatSheetNum(s.atk)}</b></span>
            <span>HP <b class="text-secondary">${formatSheetNum(s.hp)}</b></span>
            <span>⚡ <b class="text-primary">${formatSheetNum(power)}</b></span>
          </span>
        </span>
      </button>`;
  };
  const thumbHtml = (c) => {
    const on = c.catId === cat?.catId;
    const name = catSheetName(c);
    const art = catHeroThumb(c.templateId);
    return `<button type="button" data-home-cat="${c.catId}" class="mf-ax-thumb${on ? " is-on" : ""}" title="${name}">
      ${art ? `<img alt="" src="${art}"/>` : `<span>🐾</span>`}
    </button>`;
  };
  if (list) {
    list.innerHTML = !cats.length ? emptyHtml : shown.map(deskHtml).join("");
    const count = list.closest(".col-span-3")?.querySelector(".font-stat.font-bold");
    if (count && /Герои/i.test(count.parentElement?.textContent || "")) count.textContent = String(cats.length);
  }
  // Origin thumbs: all 18 elven heroes (D-077 owned) — don't collapse to 3 starters.
  if (axList) {
    const ownedByTpl = new Map();
    for (const c of cats) {
      const tid = deckShopTemplate(c.templateId);
      if (!ownedByTpl.has(tid)) ownedByTpl.set(tid, c);
      ownedByTpl.set(c.templateId, c);
    }
    const activeTid = cat ? deckShopTemplate(cat.templateId) : "";
    axList.innerHTML = HERO_CHEST_POOL.map((tid) => {
      const owned = ownedByTpl.get(tid);
      const art = catHeroThumb(tid) || catHeroArt(tid) || "";
      const name = (owned && catSheetName(owned)) || CAT_SHEET_NAMES[tid] || tid;
      const on = !!(owned && (owned.catId === cat?.catId || tid === activeTid));
      if (!owned) {
        // Fallback if grant missed — tap still unlocks (not disabled).
        return `<button type="button" class="mf-ax-thumb" data-home-locked="${tid}" title="${name}">
          ${art ? `<img alt="" src="${art}"/>` : `<span>🐾</span>`}
        </button>`;
      }
      return `<button type="button" data-home-cat="${owned.catId}" class="mf-ax-thumb${on ? " is-on" : ""}" title="${name}">
        ${art ? `<img alt="" src="${art}"/>` : `<span>🐾</span>`}
      </button>`;
    }).join("");
  }
}

function renderHome() {
  const root = $("viewHome");
  if (!root) return;
  ensureOriginMobileChrome();
  ensureHomeDom(root);
  ensureAxieHomeShell(root);
  const wallet = $("homeWallet");
  if (wallet) {
    const w = state.wallet || {};
    wallet.innerHTML = [
      ["рыбки", w.gold],
      ["молоко", w.milk],
      ["энергия", w.energy],
      ["пряжа", w.gems],
    ]
      .map(([label, value]) => `<li><em>${label}</em><b>${formatSheetNum(value)}</b></li>`)
      .join("");
  }
  const user = $("homeUser");
  if (user) {
    const count = (state.profile?.cats || []).length;
    user.innerHTML = `<b>Хранитель</b><span>${count} котов</span>`;
  }
  const cat = homeActiveCat();
  if (!cat) return;
  const art = catHeroArt(cat.templateId);
  const name = catSheetName(cat);
  const title = $("homeHeroTitle");
  if (title) title.textContent = `ЭКИПИРОВКА ГЕРОЯ: ${name.toUpperCase()}`;
  {
    const oldTop = $("homeEquipLaneBar");
    if (oldTop && !$("btn-upgrade")?.parentElement?.contains(oldTop)) oldTop.remove();
    const forgeRow = $("btn-upgrade")?.parentElement;
    if (forgeRow) {
      let laneBar = $("homeEquipLaneBar");
      if (!laneBar) {
        laneBar = document.createElement("div");
        laneBar.id = "homeEquipLaneBar";
        laneBar.className = "home-equip-lane flex items-center gap-1 shrink-0";
        forgeRow.insertBefore(laneBar, forgeRow.firstChild);
      } else if (!forgeRow.contains(laneBar)) {
        forgeRow.insertBefore(laneBar, forgeRow.firstChild);
      }
      const lane = state.equipLane || "pve";
      const chip = (id, label) => {
        const on = lane === id;
        return `<button type="button" data-equip-lane="${id}" class="px-2 py-1 rounded font-headline text-[10px] font-black border transition-all ${on ? "bg-primary text-on-primary border-primary shadow" : "bg-surface-container-high text-on-surface-variant border-outline-variant/30 hover:text-on-surface"}">${label}</button>`;
      };
      laneBar.innerHTML = `${chip("pve", "PvE · данжи/рейды")} ${chip("pvp", "PvP · магазин")}`;
      laneBar.querySelectorAll("[data-equip-lane]").forEach((btn) => {
        btn.addEventListener("click", () => setEquipLane(btn.getAttribute("data-equip-lane")));
      });
    }
  }
  const nameEl = $("homeHeroName");
  const metaEl = $("homeHeroMeta");
  const artEl = $("homeHeroArt");
  if (nameEl) nameEl.textContent = name;
  if (metaEl) {
    const m = starterMeta(cat.templateId);
    const role = CAT_ROLE_RU[cat.role || m.role] || cat.role || m.role;
    const el = CAT_ELEMENT_RU[cat.element || m.element] || cat.element || m.element;
    metaEl.innerHTML = `<span class="material-symbols-outlined text-[13px] text-primary">pets</span> ${el} • ${role} · ${cat.templateId}`;
  }
  if (artEl && art) {
    artEl.src = art;
    artEl.alt = name;
    const face = applySpriteFacing(artEl, { artSrc: art, desiredFace: "right" }) || artEl.parentElement;
    // Side slots already show loadout — inventory icons are not wearable cutouts.
    face?.querySelector?.(":scope > .gear-doll")?.remove();
  }
  ensureHomeStitchLoadout(cat.catId);
  bindHomeEquipClicks();
  renderHomeRoster(cat);
  renderHomeBag(cat);
  renderHomeDeck(cat);
  syncHomeEquipDom(cat.catId);
  syncHomeSheetStats(cat);
  if (wantsAxieHomeShell()) syncAxieHomeShell(cat);
}

/** Push combat-scale ATK/HP/DEF/SPD (+ gear) into the Stitch home sheet. */
function syncHomeSheetStats(cat) {
  const root = $("viewHome");
  if (!root || !cat) return;
  const s = statsForCat(cat);
  const power = sheetPower(s);
  const map = [
    ["АТАКА", s.atk, s.bonus.atk],
    ["ЗДОРОВЬЕ", s.hp, s.bonus.hp],
    ["ЗАЩИТА", s.def, s.bonus.def],
    ["СКОРОСТЬ", s.spd, s.bonus.spd],
  ];
  for (const [label, total, plus] of map) {
    const lab = [...root.querySelectorAll("span")].find(
      (el) => el.textContent?.trim().toUpperCase() === label,
    );
    const num = lab?.parentElement?.querySelector(".font-stat, .font-stat-numeral, .font-black");
    if (!num) continue;
    const extra = Number(plus) || 0;
    num.innerHTML = extra
      ? `${formatSheetNum(total)}<span class="home-gear-plus">+${extra}</span>`
      : formatSheetNum(total);
  }
  const selected = [...root.querySelectorAll("span")].find((el) => /Выбрано:/i.test(el.textContent || ""));
  if (selected) {
    const eq = state.equippedByCat[cat.catId] || {};
    const focusId = state.homeBagFocus || eq.weapon || eq.armor || Object.values(eq).find(Boolean);
    const item = state.gearCatalog.find((g) => g.id === focusId);
    selected.innerHTML = item
      ? `Выбрано: <b class="text-primary font-headline">${item.name}${item.enhance ? ` +${item.enhance}` : ""}</b> (${formatGearBonuses(item) || "без бонусов"})`
      : `Выбрано: <b class="text-primary font-headline">—</b> · сила ${formatSheetNum(power)}`;
  }
  renderHomeRankGenetics(root, cat);
}

function renderHomeRankGenetics(root, cat) {
  if (!root || !cat) return;
  const prog = getCatProg(cat);
  const gene = catGeneInfo(cat);
  const cost = catRankUpCost(prog.rank);
  const maxRank = prog.rank >= CAT_MAX_RANK;
  let panel = $("homeRankGeneticsPanel");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "homeRankGeneticsPanel";
    panel.className =
      "mt-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col gap-2 text-xs";
    const anchor =
      root.querySelector("#homeHeroMeta")?.closest(".rounded-xl, .rounded-2xl, section, div") ||
      root.querySelector("main") ||
      root;
    anchor.appendChild(panel);
  }
  const warnText =
    gene.quality < 85 && gene.dominantKey
      ? `Перекос в «${CAT_STAT_LABELS_RU[gene.dominantKey]}» (${Math.round(gene.maxShare * 100)}%) — гены ухудшаются, шанс скрещивания падает!`
      : prog.rank < 8
        ? `Скрещивание одной стихии откроется на 8 ранге, разных стихий — на 9 ранге.`
        : prog.rank === 8
          ? `Доступно скрещивание одной стихии. На 9 ранге откроются разные стихии.`
          : `Доступно скрещивание любых стихий (9+ ранг)!`;

  panel.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="px-2 py-0.5 rounded bg-primary/20 text-primary font-headline font-bold">Ранг ${prog.rank}${prog.mythic ? " · МИФИК" : ""}</span>
        <span class="text-on-surface-variant">Gen ${prog.generation || 1}</span>
        <span class="font-bold ${gene.tone}">Гены: ${gene.quality}% (${gene.status})</span>
      </div>
      <button type="button" data-cat-rankup="${cat.catId}" ${maxRank ? "disabled" : ""} class="px-2.5 py-1 rounded-lg font-headline font-bold text-[11px] bg-primary text-on-primary hover:brightness-110 disabled:opacity-40 transition-all">
        ${maxRank ? "МАКС. РАНГ" : `Повысить ранг (+10 ко всем +10 очк.) · ${cost} 🐟`}
      </button>
    </div>
    <div class="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
      <div style="width:${gene.quality}%;background:${gene.barColor};height:100%;transition:width .25s ease"></div>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="text-on-surface-variant">Свободные очки: <b class="text-primary">${prog.unspentPoints}</b></span>
      <div class="flex flex-wrap items-center gap-1.5">
        ${CAT_STAT_KEYS.map((k) => {
          const v = prog.allocated?.[k] || 0;
          const dis = prog.unspentPoints <= 0 ? "disabled" : "";
          return `<div class="flex items-center gap-1 bg-surface-container-high px-1.5 py-0.5 rounded border border-outline-variant/20">
            <span class="text-on-surface">${CAT_STAT_LABELS_RU[k]} <b>+${v}</b></span>
            <button type="button" data-cat-alloc="${k}" data-cat-alloc-amt="1" ${dis} class="px-1.5 py-0.5 rounded bg-primary/20 text-primary font-bold hover:bg-primary/30 disabled:opacity-35">+1</button>
            <button type="button" data-cat-alloc="${k}" data-cat-alloc-amt="5" ${prog.unspentPoints < 5 ? "disabled" : ""} class="px-1.5 py-0.5 rounded bg-primary/20 text-primary font-bold hover:bg-primary/30 disabled:opacity-35">+5</button>
          </div>`;
        }).join("")}
      </div>
    </div>
    <div class="text-[11px] ${gene.quality < 85 ? "text-error" : "text-on-surface-variant"}">${warnText}</div>
  `;

  panel.querySelector("[data-cat-rankup]")?.addEventListener("click", () => {
    rankUpCat(cat.catId);
  });
  panel.querySelectorAll("[data-cat-alloc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-cat-alloc");
      const amt = Number(btn.getAttribute("data-cat-alloc-amt")) || 1;
      allocateCatStat(cat.catId, k, amt);
    });
  });
}


/** Codex heroes grid — elven 18 from HERO_CHEST_POOL (not stale stitch 12×a/b cards). */
function renderHeroesCodex() {
  const mount = $("codexHeroesMount");
  const view = $("viewHeroes");
  const root = mount || view;
  if (!root) return;
  if (!mount && view?.classList.contains("hidden")) return;
  const grid = root.querySelector("#archetypes-grid");
  if (!grid) return;

  const pool = HERO_CHEST_POOL;
  const roleCounts = {};
  for (const tid of pool) {
    const role = starterMeta(tid)?.role || String(tid).split("_")[1] || "";
    roleCounts[role] = (roleCounts[role] || 0) + 1;
  }
  const n = pool.length;

  const openStat = [...root.querySelectorAll(".font-stat-numeral")].find((el) =>
    /\d+\s*\/\s*\d+/.test(el.textContent || ""),
  );
  if (openStat && /Открыто героев/i.test(openStat.previousElementSibling?.textContent || openStat.parentElement?.textContent || "")) {
    openStat.textContent = `${n} / ${n} (100%)`;
  }
  const lead = root.querySelector("header p.font-body-sm");
  if (lead && /Архетип/i.test(lead.textContent || "")) {
    lead.textContent = `${n} героев: 6 классов × огонь / вода / ветер · пассивки, синергии и роль в отряде`;
  }
  const badge = [...root.querySelectorAll("span")].find((el) => /Том I/i.test(el.textContent || ""));
  if (badge) badge.textContent = `Том I • ${n} героев`;

  const filters = root.querySelectorAll("#role-filters .filter-btn, .filter-btn");
  const filterLabels = {
    all: `Все архетипы (${n})`,
    tank: `Танки (${roleCounts.tank || 0})`,
    fighter: `Бойцы (${roleCounts.fighter || 0})`,
    assassin: `Ассасины (${roleCounts.assassin || 0})`,
    ranger: `Стрелки (${roleCounts.ranger || 0})`,
    archer: `Стрелки (${roleCounts.ranger || 0})`,
    mage: `Маги (${roleCounts.mage || 0})`,
    support: `Поддержка (${roleCounts.support || 0})`,
  };
  filters.forEach((btn) => {
    let role = btn.getAttribute("data-filter") || "all";
    if (role === "archer") {
      role = "ranger";
      btn.setAttribute("data-filter", "ranger");
    }
    if (filterLabels[role]) btn.textContent = filterLabels[role];
  });

  const activeFilter = state.heroesRoleFilter || "all";
  grid.innerHTML = pool
    .map((tid, i) => {
      const meta = starterMeta(tid) || {};
      const role = meta.role || String(tid).split("_")[1] || "";
      const el = meta.element || String(tid).split("_")[2] || "";
      const name = CAT_SHEET_NAMES[tid] || tid;
      const art = catHeroThumb(tid) || "";
      const blurb = CAT_HERO_BLURB[tid] || `${CAT_ROLE_RU[role] || role} · ${CAT_ELEMENT_RU[el] || el}`;
      const on = (state.heroesFocusId || pool[0]) === tid;
      return `<article class="archetype-card cursor-pointer rounded-lg p-space-sm transition-all duration-200 ${
        on ? "bg-surface-container-highest shadow-md" : "bg-surface-container-low hover:bg-surface-container-high shadow"
      } relative group flex flex-col gap-2" data-id="${tid}" data-template="${tid}" data-role="${role}"${
        on ? ' style="box-shadow: 0 0 12px rgba(217, 155, 38, 0.4);"' : ""
      }>
        <div class="flex items-center justify-between gap-1">
          <span class="font-label-sm text-label-sm ${on ? "text-primary" : "text-on-surface-variant"} uppercase tracking-wider truncate">${CAT_ROLE_RU[role] || role}</span>
          <span class="px-1.5 py-0.5 rounded bg-surface-container-highest text-secondary font-label-sm text-label-sm shrink-0">${CAT_ELEMENT_RU[el] || el}</span>
        </div>
        <div class="archetype-card-art w-full rounded-lg bg-surface-container-lowest overflow-hidden relative shadow-inner">
          ${art ? `<img class="w-full h-full object-contain object-bottom group-hover:scale-105 transition-transform duration-300" alt="${name}" src="${art}" decoding="async" loading="lazy"/>` : `<span class="material-symbols-outlined text-primary absolute inset-0 m-auto text-[32px] w-fit h-fit">pets</span>`}
          <span class="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-primary flex items-center justify-center text-[10px] text-on-primary font-bold shadow">${i + 1}</span>
        </div>
        <div class="flex flex-col min-w-0">
          <h2 class="font-headline-md text-body-lg text-on-surface truncate group-hover:text-primary">${name}</h2>
          <p class="font-body-sm text-body-sm text-on-surface-variant truncate">${blurb}</p>
        </div>
      </article>`;
    })
    .join("");

  const focusTpl = state.heroesFocusId && pool.includes(state.heroesFocusId) ? state.heroesFocusId : pool[0];
  state.heroesFocusId = focusTpl;
  const focusCard = (card) => {
    const cards = grid.querySelectorAll(".archetype-card");
    cards.forEach((c) => {
      c.classList.remove("bg-surface-container-highest");
      c.classList.add("bg-surface-container-low");
      c.style.boxShadow = "none";
    });
    card.classList.add("bg-surface-container-highest");
    card.classList.remove("bg-surface-container-low");
    card.style.boxShadow = "0 0 12px rgba(217, 155, 38, 0.4)";
    const tpl = card.getAttribute("data-template") || "";
    state.heroesFocusId = tpl;
    const title = card.querySelector("h2")?.textContent?.trim() || tpl;
    const art = tpl ? catHeroArt(tpl) : null;
    const artEl = $("heroInspectorArt");
    const nameEl = $("heroInspectorName");
    const blurbEl = $("heroInspectorBlurb");
    const classEl = $("heroInspectorClass");
    if (artEl && art) {
      artEl.src = art;
      artEl.alt = title;
    }
    if (nameEl) nameEl.textContent = title;
    if (blurbEl) blurbEl.textContent = (tpl && CAT_HERO_BLURB[tpl]) || card.querySelector("p")?.textContent?.trim() || "";
    if (classEl) {
      const role = card.getAttribute("data-role") || "";
      classEl.textContent = `Архи-Класс: ${title} (${CAT_ROLE_RU[role] || role || "—"}) · ${tpl || "—"}`;
    }
  };

  const applyFilter = (role) => {
    state.heroesRoleFilter = role || "all";
    const want = state.heroesRoleFilter;
    grid.querySelectorAll(".archetype-card").forEach((card) => {
      const r = card.getAttribute("data-role");
      card.style.display = want === "all" || r === want ? "flex" : "none";
    });
    filters.forEach((b) => {
      const on = (b.getAttribute("data-filter") || "all") === want;
      b.classList.toggle("bg-primary-container", on);
      b.classList.toggle("text-on-primary-container", on);
      b.classList.toggle("bg-surface-container", !on);
      b.classList.toggle("text-on-surface-variant", !on);
    });
  };

  // Bind on the panel that reparents between #viewHeroes and #codexHeroesMount.
  const panel = grid.closest("[data-heroes-panel]") || grid.closest(".w-full") || root;
  panel.dataset.heroesPanel = "1";
  if (panel.dataset.heroesBound !== "1") {
    panel.dataset.heroesBound = "1";
    panel.addEventListener("click", (ev) => {
      const btn = ev.target.closest(".filter-btn");
      if (btn && panel.contains(btn)) {
        ev.preventDefault();
        applyFilter(btn.getAttribute("data-filter") || "all");
        return;
      }
      const card = ev.target.closest(".archetype-card");
      if (card && grid.contains(card)) {
        ev.preventDefault();
        focusCard(card);
      }
    });
  }

  applyFilter(activeFilter);
  const initial =
    grid.querySelector(`.archetype-card[data-template="${focusTpl}"]`) ||
    grid.querySelector(".archetype-card");
  if (initial) focusCard(initial);
}

function bindHeroesCodex() {
  renderHeroesCodex();
}


function renderEquipCards() {
  const cats = (state.profile?.cats || []).filter((c) => c.role !== "farm");
  const cat = cats.find((c) => c.catId === state.selectedCatId) || cats[0];
  if (!cat) return;
  state.selectedCatId = cat.catId;
  const list = $("equipCardsCatList");
  if (list) {
    list.innerHTML = "";
    for (const c of cats) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wire-btn" + (c.catId === cat.catId ? " active" : "");
      b.style.width = "100%";
      b.style.textAlign = "left";
      b.innerHTML = `<strong>${c.templateId}</strong><div class="meta">${c.role} · ${c.element}</div>`;
      b.addEventListener("click", () => {
        state.selectedCatId = c.catId;
        renderEquipCards();
      });
      list.appendChild(b);
    }
  }
  const items = $("equipCardsItemList");
  const eq = state.equippedByCat[cat.catId] || {};
  if (items) {
    items.innerHTML = "";
    for (const item of state.gearCatalog) {
      const onThis = eq[item.slot] === item.id;
      const allowed = canEquipItem(cat, item);
      const roleHint = item.roles?.length
        ? item.roles.map((r) => CAT_ROLE_RU[r] || r).join("/")
        : "все классы";
      const card = document.createElement("div");
      card.className = "mythfel-panel-card";
      const bonuses = formatGearBonuses(item);
      card.innerHTML = `<strong>${item.name}</strong><div class="meta">R${item.rank} · ${item.slot} · ${item.set || "—"} · ${roleHint}${bonuses ? ` · ${bonuses}` : ""}</div>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wire-btn";
      if (onThis) {
        btn.textContent = "Снять";
      } else if (!allowed) {
        btn.textContent = `Только ${roleHint}`;
        btn.classList.add("gated");
      } else {
        btn.textContent = "Надеть";
      }
      btn.addEventListener("click", () => {
        if (onThis) unequipSlot(cat.catId, item.slot);
        else equipItem(cat.catId, item.id);
      });
      card.appendChild(btn);
      items.appendChild(card);
    }
  }
  const statsEl = $("equipCardsStats");
  if (statsEl) {
    const s = statsForCat(cat);
    statsEl.innerHTML = `
      <div>ATK <strong>${s.atk}</strong> <span class="meta">(+${s.bonus.atk})</span></div>
      <div>HP <strong>${s.hp}</strong> <span class="meta">(+${s.bonus.hp})</span></div>
      <div>DEF <strong>${s.def}</strong> <span class="meta">(+${s.bonus.def})</span></div>
      <div>SPD <strong>${s.spd}</strong> <span class="meta">(+${s.bonus.spd})</span></div>
      <div>CRIT <strong>${s.bonus.crit || 0}</strong> <span class="meta">(+${s.bonus.crit || 0}%)</span></div>
      <div class="meta mt-2">Слоты: W=${eq.weapon || "—"} A=${eq.armor || "—"} H=${eq.helm || "—"} B=${eq.boots || "—"}</div>`;
  }
}

function startGuildBattle() {
  const n = state.guildBattleSize || 3;
  if (n !== 3) {
    showGateTip(t("guild.battle.gate", "Бой гильдий 4–12 — подними ранг в боях"));
    return;
  }
  // Reuse 3v3 battle core as GvG size-3 demo (FULL-SPEC §4.5).
  state.battleMode = "guild_demo";
  state.selectedStageId = PRACTICE_STAGE;
  toast(t("guild.battle.demo", "GvG demo 3v3 — ядро боя; матчмейкинг не live"));
  startYard(false);
}

function renderAutofarmToggles(hostListId, { compact = false } = {}) {
  const list = $(hostListId);
  if (!list) return;
  list.innerHTML = "";
  const active = passActive();
  for (const row of AUTOFARM_TOGGLES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "wire-btn";
    const on = !!state.autofarm[row.id];
    const mark = on ? "ON" : "OFF";
    btn.innerHTML = compact
      ? `<strong>${row.label}</strong><div class="meta">${mark}${active ? "" : " · pass gated"}</div>`
      : `<strong>${row.label}</strong><div class="meta">${row.detail} · ${mark}${active ? "" : " · pass gated"}</div>`;
    if (!active) btn.classList.add("gated");
    btn.addEventListener("click", () => {
      if (!passActive()) {
        showPassGateTip();
        return;
      }
      state.autofarm[row.id] = !state.autofarm[row.id];
      toast(
        state.autofarm[row.id]
          ? t("farm.autofarm.on", "Автоферма ON · stub (сервер later)")
          : t("farm.autofarm.off", "Автоферма OFF"),
      );
      renderFarm();
      renderPass();
    });
    list.appendChild(btn);
  }
}

function farmCatCandidates() {
  return (state.profile?.cats || []).filter((c) => c.role === "farm" || c.origin === "farm");
}

function farmEnsureZone(zoneId) {
  if (!state.farmState[zoneId]) {
    state.farmState[zoneId] = { farmer: null, planted: false, ready: false, crop: null };
  }
  return state.farmState[zoneId];
}

function farmHiredCount() {
  return FARM_ZONES.filter((z) => state.farmState[z.id]?.farmer).length;
}

function farmReadyZones(zoneIds = null) {
  const ids = zoneIds || FARM_ZONES.map((z) => z.id);
  return ids
    .map((id) => FARM_ZONES.find((z) => z.id === id))
    .filter((z) => z && state.farmState[z.id]?.ready);
}

function farmHarvestQtyFor(matId) {
  return FARM_HARVEST_QTY[matId] || 1;
}

function farmZoneToolId(zoneId) {
  return Object.prototype.hasOwnProperty.call(FARM_ZONE_TOOL, zoneId) ? FARM_ZONE_TOOL[zoneId] : "tool_shovel";
}

function ensureToolDurability(mat) {
  if (!mat || (mat.kind !== "tool" && !String(mat.id || "").startsWith("tool_"))) return mat;
  const max = mat.durabilityMax || TOOL_DURABILITY_MAX;
  mat.durabilityMax = max;
  if (typeof mat.durability !== "number" || mat.durability < 0) mat.durability = max;
  return mat;
}

function farmToolWorking(toolId) {
  if (!toolId) return true;
  const mat = barnMatGet(toolId);
  if (!mat || (mat.qty || 0) <= 0) return false;
  ensureToolDurability(mat);
  return (mat.durability || 0) > 0;
}

function farmToolDisplayName(toolId, mat = null) {
  const seed = BARN_MATS_SEED.find((m) => m.id === toolId);
  const stock = MARKET_STOCK.find((s) => s.matId === toolId || s.id === toolId);
  return seed?.name || stock?.name || mat?.name || toolId;
}

function farmRequireTool(zoneId, { silent = false } = {}) {
  const toolId = farmZoneToolId(zoneId);
  if (!toolId) return { ok: true, toolId: null };
  const mat = barnMatGet(toolId);
  const name = farmToolDisplayName(toolId, mat);
  if (!mat || (mat.qty || 0) <= 0) {
    if (!silent) toast(`Нужна «${name}» на складе — купи на Рынке и выдай фермеру`);
    return { ok: false, toolId, name };
  }
  ensureToolDurability(mat);
  if ((mat.durability || 0) <= 0) {
    if (!silent) {
      toast(`«${name}» сломана (износ 0/${mat.durabilityMax || TOOL_DURABILITY_MAX}) — почини или купи новую`);
    }
    return { ok: false, toolId, name, broken: true };
  }
  return { ok: true, toolId, name, mat };
}

function farmWearTool(toolId) {
  if (!toolId) return { worn: false };
  const mat = barnMatGet(toolId);
  if (!mat || (mat.qty || 0) <= 0) return { worn: false };
  ensureToolDurability(mat);
  mat.durability = Math.max(0, (mat.durability || 0) - 1);
  let broke = false;
  if (mat.durability <= 0) {
    mat.qty = Math.max(0, (mat.qty || 1) - 1);
    broke = true;
    if (mat.qty > 0) mat.durability = mat.durabilityMax || TOOL_DURABILITY_MAX;
    else mat.durability = 0;
  }
  persistGearStub();
  return {
    worn: true,
    broke,
    left: mat.durability,
    max: mat.durabilityMax || TOOL_DURABILITY_MAX,
    name: mat.name,
  };
}

function hireFarmer(zoneId) {
  const z = FARM_ZONES.find((x) => x.id === zoneId);
  if (!z) return false;
  const fs = farmEnsureZone(zoneId);
  if (fs.farmer) {
    toast("Фермер уже на зоне");
    return false;
  }
  const cost = 25;
  if ((state.wallet.gold || 0) < cost) {
    toast("Недостаточно рыбок (нужно 25)");
    return false;
  }
  const farmCats = farmCatCandidates();
  const cat = farmCats[0] || (state.profile?.cats || [])[0];
  if (!cat) {
    toast("Нет кота для найма");
    return false;
  }
  const toolCheck = farmRequireTool(zoneId, { silent: true });
  if (!toolCheck.ok) {
    toast(`Без «${toolCheck.name}» фермер на «${z.label}» работать не будет — купи на Рынке`);
  }
  state.wallet.gold -= cost;
  fs.farmer = cat.catId;
  toast(`Фермер нанят на «${z.label}» (−${cost} 🐟)`);
  renderCurrency();
  renderFarm();
  return true;
}

function fireFarmer(zoneId) {
  const z = FARM_ZONES.find((x) => x.id === zoneId);
  if (!z) return false;
  const fs = state.farmState[zoneId];
  if (!fs?.farmer) {
    toast("На зоне нет фермера");
    return false;
  }
  fs.farmer = null;
  fs.planted = false;
  fs.ready = false;
  fs.crop = null;
  toast(`Фермер снят с «${z.label}»`);
  renderFarm();
  return true;
}

function fireAnyFarmer() {
  const occupied = [...FARM_ZONES].reverse().find((z) => state.farmState[z.id]?.farmer);
  if (!occupied) {
    toast("Нет фермеров на постах");
    return false;
  }
  return fireFarmer(occupied.id);
}

function farmZoneNeedsSeeds(z) {
  return z?.kind === "crop";
}

function farmZoneNeedsBait(z) {
  return z?.kind === "water" || z?.id === "fishing";
}

function plantZone(zoneId) {
  const z = FARM_ZONES.find((x) => x.id === zoneId);
  const fs = farmEnsureZone(zoneId);
  if (!z || !fs) return false;
  if (!fs.farmer) {
    toast("Сначала найми фермера на зону");
    return false;
  }
  if (fs.planted && !fs.ready) {
    toast("Уже посажено — жди / собери");
    return false;
  }
  if (fs.ready) {
    toast("Урожай готов — сначала собери");
    return false;
  }
  const tool = farmRequireTool(zoneId);
  if (!tool.ok) return false;
  if (farmZoneNeedsSeeds(z)) {
    if (!barnMatSpend("seeds", 1)) {
      toast("Нужны семена на складе (купи на Рынке)");
      return false;
    }
  } else if (farmZoneNeedsBait(z)) {
    if (!barnMatSpend("bait", 1)) {
      toast("Нужна наживка на складе (Рынок)");
      return false;
    }
  }
  fs.planted = true;
  fs.ready = true;
  fs.crop = FARM_ZONE_LOOT[z.id] || "veggies";
  const costHint = farmZoneNeedsSeeds(z)
    ? "−1 семена"
    : farmZoneNeedsBait(z)
      ? "−1 наживка"
      : "сбор";
  const toolHint =
    tool.name && tool.mat
      ? ` · ${tool.name} ${tool.mat.durability}/${tool.mat.durabilityMax || TOOL_DURABILITY_MAX}`
      : "";
  toast(`Посажено на «${z.label}» (${costHint}) · готово к сбору${toolHint}`);
  renderFarm();
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
  return true;
}

function pushFarmLootToBarn(zoneId, cropId) {
  const z = FARM_ZONES.find((x) => x.id === zoneId);
  const matId = cropId || FARM_ZONE_LOOT[zoneId] || "veggies";
  const qty = farmHarvestQtyFor(matId);
  const mat = barnMatAdd(matId, qty);
  const unitBid = z?.id === "fishing" ? 18 : 12;
  const loot = {
    id: `farm_${zoneId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: mat?.name || matId,
    matId,
    kind: z?.id === "fishing" ? "fish" : "crop",
    bid: unitBid * qty,
    qty,
  };
  state.farmBag.push(loot);
  return { mat, qty, matId };
}

function harvestZone(zoneId, { quiet = false } = {}) {
  const z = FARM_ZONES.find((x) => x.id === zoneId);
  const fs = state.farmState[zoneId];
  if (!z || !fs?.ready) {
    if (!quiet) toast("Нечего собирать");
    return null;
  }
  const tool = farmRequireTool(zoneId);
  if (!tool.ok) return null;
  const { mat, qty } = pushFarmLootToBarn(zoneId, fs.crop);
  const wear = farmWearTool(tool.toolId);
  fs.planted = false;
  fs.ready = false;
  if (!quiet) {
    const wearHint = wear.broke
      ? ` · ${wear.name} сломалась!`
      : wear.worn
        ? ` · ${wear.name} ${wear.left}/${wear.max}`
        : "";
    toast(`Собрано: ${mat?.name || fs.crop} ×${qty} → склад${wearHint}`);
  }
  renderFarm();
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
  return { mat, qty };
}

function harvestZonesList(zoneIds, { label = null } = {}) {
  const ready = farmReadyZones(zoneIds);
  if (!ready.length) {
    toast("Нечего собирать");
    return 0;
  }
  let totalUnits = 0;
  let harvested = 0;
  for (const z of ready) {
    const tool = farmRequireTool(z.id, { silent: harvested > 0 });
    if (!tool.ok) {
      if (harvested === 0) return 0;
      break;
    }
    const fs = state.farmState[z.id];
    const { qty } = pushFarmLootToBarn(z.id, fs.crop);
    farmWearTool(tool.toolId);
    fs.planted = false;
    fs.ready = false;
    totalUnits += qty;
    harvested += 1;
  }
  if (!harvested) return 0;
  toast(
    label
      ? `${label}: ${harvested} зон · ${totalUnits} ед. → склад`
      : `Собрано с ${harvested} зон · ${totalUnits} ед. → склад`,
  );
  renderFarm();
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
  return harvested;
}

function harvestAllReadyZones() {
  const ready = farmReadyZones();
  if (!ready.length) {
    toast("Нет готовых зон — посади урожай");
    return 0;
  }
  return harvestZonesList(
    ready.map((z) => z.id),
    { label: "Сбор со всех узлов" },
  );
}

function interactFarmPin(zoneIds) {
  const ids = zoneIds || [];
  if (!ids.length) return;
  const ready = farmReadyZones(ids);
  if (ready.length) {
    if (ids.length === 1) harvestZone(ids[0]);
    else harvestZonesList(ids);
    return;
  }
  const plantable = ids.find((id) => state.farmState[id]?.farmer && !state.farmState[id]?.ready);
  if (plantable) {
    plantZone(plantable);
    return;
  }
  const empty = ids.find((id) => !state.farmState[id]?.farmer);
  if (empty) {
    hireFarmer(empty);
    return;
  }
  toast("Зоны заняты — собери урожай или сними фермера");
}

function distributeYardWorkers() {
  const empty = FARM_ZONES.filter((z) => !state.farmState[z.id]?.farmer);
  if (!empty.length) {
    toast("Авто-распределение · все посты заняты");
    return;
  }
  hireFarmer(empty[0].id);
  toast(
    `Авто-распределение · слот «${empty[0].label}»${empty.length > 1 ? ` · ещё пусто: ${empty.length - 1}` : ""}`,
  );
}

function repairYardConsumables() {
  const tools = FARM_TOOL_IDS.map((id) => barnMatGet(id)).filter((m) => m && (m.qty || 0) > 0);
  if (!tools.length) {
    toast("Нет инструментов на складе — купи на Рынке");
    return;
  }
  const needRepair = tools.filter((m) => {
    ensureToolDurability(m);
    return (m.durability || 0) < (m.durabilityMax || TOOL_DURABILITY_MAX);
  });
  if (!needRepair.length) {
    toast("Все инструменты целы");
    return;
  }
  if (barnMatQty("iron") < 1 || barnMatQty("wood") < 1) {
    toast(
      `Для ремонта нужно железо×1 + дерево×1 (износ: ${needRepair
        .map((m) => `${m.name} ${m.durability}/${m.durabilityMax}`)
        .join(", ")})`,
    );
    return;
  }
  barnMatSpend("iron", 1);
  barnMatSpend("wood", 1);
  for (const m of needRepair) {
    m.durability = m.durabilityMax || TOOL_DURABILITY_MAX;
  }
  persistGearStub();
  toast(`Починка: ${needRepair.map((m) => m.name).join(", ")} (−1 железо, −1 дерево)`);
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
  renderFarm();
}

function toggleYardAutofarm() {
  if (!passActive()) {
    showGateTip(t("farm.autofarm.lead.locked", "Нужен ACTIVE пасс · иначе tip «Активируй боевой пасс»"));
    return;
  }
  const key = "autofarm_crops";
  state.autofarm[key] = !state.autofarm[key];
  toast(
    state.autofarm[key]
      ? t("farm.autofarm.on", "Автоферма ON · stub (сервер later)")
      : t("farm.autofarm.off", "Автоферма OFF"),
  );
  renderFarm();
}

function bindFarmSideActions() {
  const host = $("farmSideActions");
  if (!host || host.dataset.mythfelBound) return;
  host.dataset.mythfelBound = "1";
  host.addEventListener(
    "click",
    (ev) => {
      const btn = ev.target.closest?.("[data-farm-action]");
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const action = btn.getAttribute("data-farm-action");
      const first = FARM_ZONES[0];
      const empty = FARM_ZONES.find((z) => !state.farmState[z.id]?.farmer) || first;
      const plantable =
        FARM_ZONES.find((z) => state.farmState[z.id]?.farmer && !state.farmState[z.id]?.ready) || empty;
      switch (action) {
        case "hire":
          hireFarmer(empty.id);
          break;
        case "fire":
          fireAnyFarmer();
          break;
        case "plant":
          if (!state.farmState[plantable.id]?.farmer) hireFarmer(plantable.id);
          plantZone(plantable.id);
          break;
        case "repair":
          repairYardConsumables();
          break;
        case "collect":
          harvestAllReadyZones();
          break;
        case "distribute":
          distributeYardWorkers();
          break;
        case "autofarm":
          toggleYardAutofarm();
          break;
        case "sell":
          sellFarmLoot("market");
          break;
        case "market":
          navigate("market");
          break;
        default:
          break;
      }
    },
    true,
  );

  const topCollect = $("btn-collect-all");
  if (topCollect && !topCollect.dataset.mythfelBound) {
    topCollect.dataset.mythfelBound = "1";
    topCollect.addEventListener(
      "click",
      (ev) => {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        harvestAllReadyZones();
      },
      true,
    );
  }
  const topDist = $("btn-distribute");
  if (topDist && !topDist.dataset.mythfelBound) {
    topDist.dataset.mythfelBound = "1";
    topDist.addEventListener(
      "click",
      (ev) => {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        distributeYardWorkers();
      },
      true,
    );
  }
}

function bindFarmMapPins() {
  const root = $("viewSoonFarm");
  if (!root || root.dataset.farmPinsBound === "1") return;
  root.dataset.farmPinsBound = "1";

  const pins = [...root.querySelectorAll(".group.cursor-pointer")];
  for (const pin of pins) {
    const text = pin.textContent || "";
    if (/СКОРО|Коровник/i.test(text) && /lock|cottage/i.test(pin.innerHTML || "")) {
      pin.dataset.farmSoon = "1";
      continue;
    }
    const hit = FARM_MAP_PIN_MATCHERS.find((m) => m.re.test(text));
    if (!hit) continue;
    pin.dataset.farmZones = hit.zoneIds.join(",");
    pin.dataset.farmFilter = hit.filter || "all";
    for (const btn of pin.querySelectorAll("button")) {
      const bt = btn.textContent || "";
      if (/Собрать/i.test(bt)) {
        btn.dataset.farmCollect = "1";
        btn.dataset.farmZones = hit.zoneIds.join(",");
      } else if (/Войти в цех/i.test(bt)) {
        btn.dataset.farmCraft = "1";
      }
    }
  }

  root.addEventListener(
    "click",
    (ev) => {
      const soon = ev.target.closest?.("[data-farm-soon]");
      if (soon) {
        ev.preventDefault();
        toast("Коровник · Скоро");
        return;
      }
      const craftBtn = ev.target.closest?.("[data-farm-craft]");
      if (craftBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        navigate("craft");
        return;
      }
      const collectBtn = ev.target.closest?.("[data-farm-collect]");
      if (collectBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const ids = (collectBtn.dataset.farmZones || "").split(",").filter(Boolean);
        if (ids.length === 1) harvestZone(ids[0]);
        else harvestZonesList(ids);
        return;
      }
      const pin = ev.target.closest?.("[data-farm-zones]");
      if (pin && root.contains(pin)) {
        ev.preventDefault();
        const ids = (pin.dataset.farmZones || "").split(",").filter(Boolean);
        interactFarmPin(ids);
      }
    },
    true,
  );

  const filterHost =
    [...root.querySelectorAll("button")].find((b) => /Все секторы/i.test(b.textContent || ""))?.parentElement ||
    null;
  if (filterHost && filterHost.dataset.farmFilterBound !== "1") {
    filterHost.dataset.farmFilterBound = "1";
    filterHost.addEventListener("click", (ev) => {
      const btn = ev.target.closest?.("button");
      if (!btn || !filterHost.contains(btn)) return;
      ev.preventDefault();
      const label = btn.textContent || "";
      let filter = "all";
      if (/Лес и Шахты/i.test(label)) filter = "mines";
      else if (/Сады/i.test(label)) filter = "crops";
      else if (/Рыбалка/i.test(label)) filter = "fish";
      else if (/Мастерские/i.test(label)) filter = "craft";
      else if (/Коровник/i.test(label)) {
        toast("Коровник · Скоро");
        return;
      }
      for (const b of filterHost.querySelectorAll("button")) {
        const active = b === btn;
        if (/Коровник/i.test(b.textContent || "")) continue;
        b.classList.toggle("bg-primary", active);
        b.classList.toggle("text-on-primary", active);
        b.classList.toggle("font-bold", active);
        b.classList.toggle("shadow-sm", active);
        b.classList.toggle("bg-surface-container-high", !active);
        b.classList.toggle("text-on-surface-variant", !active);
      }
      for (const pin of root.querySelectorAll("[data-farm-zones], [data-farm-soon]")) {
        const pinFilter = pin.dataset.farmFilter || (pin.dataset.farmSoon ? "soon" : "all");
        const show = filter === "all" || pinFilter === filter;
        pin.style.display = show ? "" : "none";
      }
    });
  }
}

function syncFarmHud() {
  const root = $("viewSoonFarm");
  if (!root) return;
  const wood = barnMatQty("wood");
  const stone = barnMatQty("stone");
  const iron = barnMatQty("iron");
  const fish = barnMatQty("fish");
  const crops = barnMatQty("veggies") + barnMatQty("herbs") + barnMatQty("fruit");
  const hired = farmHiredCount();
  const readyN = farmReadyZones().length;
  const readyUnits = farmReadyZones().reduce((sum, z) => {
    const matId = state.farmState[z.id]?.crop || FARM_ZONE_LOOT[z.id] || "veggies";
    return sum + farmHarvestQtyFor(matId);
  }, 0);

  const fmt = (n) => Number(n || 0).toLocaleString("ru-RU");
  const pct = (n, cap) => Math.max(0, Math.min(100, Math.round(((n || 0) / cap) * 100)));

  const patchBadge = (re, text) => {
    for (const el of root.querySelectorAll(".font-bold")) {
      if (re.test(el.textContent || "") && (el.textContent || "").length < 48) {
        el.textContent = text;
      }
    }
  };
  patchBadge(/\/\s*1k\s*руды/i, `${fmt(iron)} / 1k руды`);
  patchBadge(/\/\s*1\.5k/i, `${fmt(stone)} / 1.5k`);
  patchBadge(/\/\s*2\.5k/i, `${fmt(wood)} / 2.5k`);
  patchBadge(/рыбки/i, `${fmt(fish)} рыбки 🐟`);

  const strip = root.querySelector(".farm-thin-strip");
  if (strip) {
    const map = [
      [/Травы/i, `Травы ${pct(crops, FARM_STOCK_CAPS.cropBundle)}%`],
      [/Дерево/i, `Дерево ${pct(wood, FARM_STOCK_CAPS.wood)}%`],
      [/Камень/i, `Камень ${pct(stone, FARM_STOCK_CAPS.stone)}%`],
      [/Руда/i, `Руда ${pct(iron, FARM_STOCK_CAPS.iron)}%`],
      [/Рыба/i, `Рыба ${pct(fish, FARM_STOCK_CAPS.fish)}%`],
    ];
    for (const span of strip.querySelectorAll("span.inline-flex")) {
      for (const [re, label] of map) {
        if (!re.test(span.textContent || "")) continue;
        const icon = span.querySelector(".material-symbols-outlined");
        span.textContent = "";
        if (icon) span.appendChild(icon);
        span.appendChild(document.createTextNode(` ${label}`));
        break;
      }
    }
  }

  const topCollect = $("btn-collect-all");
  if (topCollect) {
    const label = topCollect.querySelector("span:last-child") || topCollect;
    label.textContent = readyN > 0 ? `Собрать со всех узлов (+${fmt(readyUnits)} ед.)` : "Собрать со всех узлов";
  }

  for (const el of root.querySelectorAll(".font-stat-numeral, strong")) {
    const parent = el.parentElement?.textContent || "";
    if (/Котики на сменах|на постах/i.test(parent) && /^\d+\s*\/\s*\d+/.test((el.textContent || "").trim())) {
      el.textContent = `${hired} / ${FARM_ZONES.length}`;
    }
  }
  for (const el of root.querySelectorAll("span, div")) {
    if (/Готово к сбору:/i.test(el.textContent || "") && (el.textContent || "").length < 60 && el.children.length <= 2) {
      el.innerHTML = `Готово к сбору: <strong class="text-secondary font-bold">${readyN} зон</strong>`;
    }
  }

  const barnHud = [...root.querySelectorAll("div")].find(
    (el) =>
      el.children.length > 2 &&
      /Амбар Усадьбы/i.test(el.textContent || "") &&
      (el.textContent || "").length < 420,
  );
  if (barnHud) {
    const rows = [
      [/Травы/i, `${fmt(crops)}`],
      [/Древесина/i, `${fmt(wood)}`],
      [/Камень/i, `${fmt(stone)}`],
      [/Сталь|Руда/i, `${fmt(iron)}`],
      [/Рыбка/i, `${fmt(fish)}`],
    ];
    for (const row of barnHud.querySelectorAll(".flex.items-center.justify-between")) {
      const label = row.textContent || "";
      for (const [re, val] of rows) {
        if (!re.test(label)) continue;
        const bold = row.querySelector(".font-bold");
        if (!bold) continue;
        const rate = bold.querySelector("span");
        bold.textContent = "";
        bold.appendChild(document.createTextNode(`${val} `));
        if (rate) bold.appendChild(rate);
        break;
      }
    }
  }
}

function sellFarmLoot(channel = "market") {
  if (!state.farmBag.length) {
    toast("Сумка двора пуста — посади и собери");
    return;
  }
  const item = state.farmBag.shift();
  const price = item.bid || 10;
  if (channel === "auction") {
    state.auctionLots.unshift({
      id: `auc_farm_${Date.now()}`,
      name: item.name,
      bid: price * 2,
      kind: item.kind || "crop",
    });
    toast(`Лот на аукционе: ${item.name} @ ${price * 2} 🐟`);
    renderAuction();
  } else {
    state.wallet.gold = (state.wallet.gold || 0) + price;
    toast(`Продано на рынке: ${item.name}${item.qty > 1 ? ` ×${item.qty}` : ""} +${price} 🐟`);
    renderCurrency();
    renderMarket();
  }
  renderFarm();
}

function renderFarm() {
  document.getElementById("farmLivePanel")?.remove();

  const zones = $("farmZonesList");
  if (zones) {
    zones.innerHTML = "";
    for (const z of FARM_ZONES) {
      const fs = state.farmState[z.id] || {};
      const toolId = farmZoneToolId(z.id);
      const toolOk = farmToolWorking(toolId);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wire-btn";
      const toolHint = toolId ? (toolOk ? " · tool OK" : " · нет tool") : "";
      btn.innerHTML = `<strong>${z.label}</strong><div class="meta">${z.kind} · ${
        fs.farmer ? "фермер" : "без фермера"
      }${fs.ready ? " · ready" : ""}${toolHint}</div>`;
      btn.addEventListener("click", () => {
        if (!fs.farmer) hireFarmer(z.id);
        else if (!fs.ready) plantZone(z.id);
        else harvestZone(z.id);
      });
      btn.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        if (fs.farmer) fireFarmer(z.id);
      });
      zones.appendChild(btn);
    }
  }
  const lead = $("farmAutofarmLead");
  if (lead) {
    lead.textContent = passActive()
      ? t("farm.autofarm.lead.active", "Пасс ACTIVE · тумблеры stub · seeds/bait с Рынка")
      : t("farm.autofarm.lead.locked", "Нужен ACTIVE пасс · иначе tip «Активируй боевой пасс»");
  }
  renderAutofarmToggles("farmAutofarmList", { compact: true });

  const collectAll = $("collect-all-btn");
  if (collectAll && !collectAll.dataset.mythfelBound) {
    collectAll.dataset.mythfelBound = "1";
    collectAll.addEventListener(
      "click",
      (ev) => {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        harvestAllReadyZones();
      },
      true,
    );
  }
  const nodeCollect = $("node-collect-btn");
  if (nodeCollect && !nodeCollect.dataset.mythfelBound) {
    nodeCollect.dataset.mythfelBound = "1";
    nodeCollect.addEventListener(
      "click",
      (ev) => {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        harvestAllReadyZones();
      },
      true,
    );
  }
  bindFarmSideActions();
  bindFarmMapPins();
  syncFarmHud();
}

function ensurePassClaimState() {
  if (!state.passClaimed || typeof state.passClaimed !== "object") {
    state.passClaimed = { free: {}, elite: {} };
  }
  if (!state.passClaimed.free) state.passClaimed.free = {};
  if (!state.passClaimed.elite) state.passClaimed.elite = {};
  if (!Number.isFinite(state.passLevel)) state.passLevel = 1;
  if (!Number.isFinite(state.passXp)) state.passXp = 0;
  state.passLevel = Math.max(1, Math.min(PASS_SEASON_DAYS, state.passLevel));
  state.passXp = Math.max(0, Math.min(PASS_XP_PER_LEVEL - 1, state.passXp));
}

function passRewardClaimed(track, day) {
  ensurePassClaimState();
  return !!state.passClaimed[track]?.[day];
}

function passFreeFinaleReady() {
  ensurePassClaimState();
  for (let d = 1; d < ORIGIN_PASS_DAYS; d++) {
    if (!passRewardClaimed("free", d)) return false;
  }
  return true;
}

function passCanClaim(track, day) {
  ensurePassClaimState();
  if (passRewardClaimed(track, day)) return false;
  if (track === "elite") {
    if (!passActive()) return false;
    // Paid catch-up: any soft-launch day is claimable with an active pass.
    if (day > ORIGIN_PASS_DAYS && day > state.passLevel) return false;
    if (day <= ORIGIN_PASS_DAYS) return true;
    return day <= state.passLevel;
  }
  if (day > state.passLevel) return false;
  if (track === "free" && day === ORIGIN_PASS_DAYS && !passFreeFinaleReady()) return false;
  return true;
}

function passClaimReward(track, day, { silent = false } = {}) {
  ensurePassClaimState();
  const row = PASS_SEASON_TRACK.find((r) => r.day === day);
  if (!row) return false;
  if (track === "elite") {
    if (!passActive()) {
      if (!silent) showPassGateTip();
      return false;
    }
    if (day > ORIGIN_PASS_DAYS && day > state.passLevel) {
      if (!silent) toast(`День ${day} ещё закрыт`);
      return false;
    }
  } else if (day > state.passLevel) {
    if (!silent) toast(`День ${day} ещё закрыт`);
    return false;
  }
  if (track === "free" && day === ORIGIN_PASS_DAYS && !passFreeFinaleReady()) {
    if (!silent) toast("Сначала заберите бесплатные награды за дни 1–14");
    return false;
  }
  if (passRewardClaimed(track, day)) {
    if (!silent) toast("Уже получено");
    return false;
  }
  state.passClaimed[track][day] = true;
  const reward = track === "free" ? row.free : row.elite;
  applyPassGrant(reward.grant);
  persistPassStub();
  if (!silent) {
    toast(
      track === "elite"
        ? `Элита · день ${day}: ${reward.name}`
        : `Обычный · день ${day}: ${reward.name}`,
    );
  }
  return true;
}

function passClaimAllAvailable() {
  let n = 0;
  for (const row of PASS_SEASON_TRACK) {
    if (passCanClaim("free", row.day) && passClaimReward("free", row.day, { silent: true })) n += 1;
    if (passCanClaim("elite", row.day) && passClaimReward("elite", row.day, { silent: true })) n += 1;
  }
  if (n === 0) {
    toast(
      passActive()
        ? "Нет доступных наград"
        : "Свободный трек пуст · элита требует боевой пасс",
    );
  } else {
    toast(`Получено наград: ${n}`);
  }
  renderPass();
}

function passBuyLevels(count = 5) {
  ensurePassClaimState();
  const before = state.passLevel;
  state.passLevel = Math.min(PASS_SEASON_DAYS, state.passLevel + count);
  state.passXp = 0;
  const gained = state.passLevel - before;
  toast(gained > 0 ? `+${gained} ур. пропуска → день ${state.passLevel}` : "Уже максимум сезона");
  state.passTrackCentered = false;
  renderPass();
}

function passRewardStatusHtml(track, day) {
  if (passRewardClaimed(track, day)) {
    return `<span class="font-label-sm text-[10px] text-secondary flex items-center gap-0.5"><span class="material-symbols-outlined text-[13px]">check_circle</span>Получено</span>`;
  }
  if (day > state.passLevel) {
    return `<span class="font-label-sm text-[10px] text-outline flex items-center gap-0.5"><span class="material-symbols-outlined text-[13px]">lock</span>Заперто</span>`;
  }
  if (track === "elite" && !passActive()) {
    return `<span class="font-label-sm text-[10px] text-outline flex items-center gap-0.5"><span class="material-symbols-outlined text-[13px]">lock</span>Нужен пасс</span>`;
  }
  return `<button type="button" class="claim-btn pass-claim-btn w-full bg-gradient-to-r from-primary via-primary-container to-primary text-on-primary font-label-sm text-[10px] py-0.5 rounded shadow hover:brightness-110 active:scale-95 transition-transform font-bold uppercase mt-0.5" data-pass-claim="${track}" data-pass-day="${day}">Забрать</button>`;
}

function passTrackCardHtml(track, day, reward, { current = false } = {}) {
  const claimed = passRewardClaimed(track, day);
  const locked = day > state.passLevel || (track === "elite" && !passActive() && !claimed);
  const elite = track === "elite";
  const tag = reward.tag
    ? `<span class="absolute top-0.5 left-0.5 bg-primary text-on-primary text-[8px] font-bold px-1 rounded shadow">${reward.tag}</span>`
    : "";
  const cardClass = elite
    ? `w-full h-full bg-gradient-to-b from-primary-container/20 via-surface-container-lowest/95 to-surface-container-lowest border ${
        current ? "border-2 border-primary ring-2 ring-primary/60 shadow-[0_0_24px_rgba(253,186,69,0.5)]" : "border-primary/40 shadow-[0_4px_16px_rgba(217,155,38,0.2)]"
      } rounded-xl p-1.5 flex flex-col items-center justify-between transition-all ${locked && !claimed ? "opacity-75" : ""}`
    : `w-full h-full bg-surface-container-lowest/90 border ${
        current ? "border-2 border-primary ring-2 ring-primary/40 shadow-xl" : "border-outline-variant/30"
      } rounded-xl p-1 flex flex-col items-center justify-between transition-opacity ${locked && !claimed ? "opacity-75" : ""}`;
  return `<div class="${cardClass}" data-pass-track="${track}" data-pass-day="${day}">
    <div class="w-14 h-14 rounded-lg overflow-hidden border ${elite ? "border-primary/40 ring-1 ring-primary/20" : "border-outline-variant/50"} shadow-inner bg-surface-container-high relative flex-shrink-0">
      <img src="${reward.img}" alt="${reward.name}" class="w-full h-full object-cover" loading="lazy" width="56" height="56">
      ${tag}
    </div>
    <div class="w-full flex flex-col items-center mt-0.5 min-w-0">
      <span class="font-label-sm text-[10px] ${elite ? "text-primary-fixed" : "text-on-surface"} font-bold text-center leading-tight truncate max-w-[100px]">${reward.name}</span>
      ${passRewardStatusHtml(track, day)}
    </div>
  </div>`;
}

function renderPassTrack() {
  const host = $("passTrackLevels");
  if (!host) return;
  ensurePassClaimState();
  const lvl = state.passLevel;
  host.innerHTML = PASS_SEASON_TRACK.map((row) => {
    const current = row.day === lvl;
    const done = row.day < lvl;
    const midClass = current
      ? "w-8 h-8 rounded-full bg-primary text-surface-container-lowest font-stat-numeral text-[14px] font-bold flex items-center justify-center shadow-[0_0_16px_rgba(253,186,69,0.9)] ring-2 ring-primary-fixed border border-primary"
      : done
        ? "w-7 h-7 rounded-full bg-secondary text-on-secondary font-stat-numeral text-label-md flex items-center justify-center shadow-md font-bold"
        : "w-7 h-7 rounded-full bg-surface-container-highest text-on-surface-variant font-stat-numeral text-label-md flex items-center justify-center font-bold";
    const colScale = current || row.day === PASS_SEASON_DAYS ? "scale-[1.03] relative z-20" : "";
    const finale =
      row.day === PASS_SEASON_DAYS
        ? `<span class="font-label-sm text-[7px] text-primary-fixed font-bold uppercase tracking-wider bg-surface-container-lowest px-1 rounded shadow leading-none">ФИНАЛ</span>`
        : current
          ? `<span class="font-label-sm text-[8px] text-primary font-bold uppercase tracking-wider bg-surface-container-lowest/90 px-1 rounded shadow leading-none">ТЕКУЩИЙ</span>`
          : "";
    return `<div class="pass-track-col ${colScale}" data-pass-col="${row.day}">
      ${passTrackCardHtml("free", row.day, row.free, { current })}
      <div class="pass-day-node">
        <div class="${midClass}">${row.day}</div>
        ${finale}
      </div>
      ${passTrackCardHtml("elite", row.day, row.elite, { current })}
    </div>`;
  }).join("");
}

function bindPassInteractions() {
  const root = $("viewPass");
  if (!root || root.dataset.passBound === "1") return;
  root.dataset.passBound = "1";

  root.addEventListener("click", (ev) => {
    const claim = ev.target.closest("[data-pass-claim]");
    if (claim && root.contains(claim)) {
      ev.preventDefault();
      const track = claim.getAttribute("data-pass-claim");
      const day = Number(claim.getAttribute("data-pass-day"));
      if (track && day) {
        passClaimReward(track, day);
        renderPass();
      }
      return;
    }

    const seasonGo = ev.target.closest(".pass-season-go");
    if (seasonGo && root.contains(seasonGo)) {
      ev.preventDefault();
      const minLvl = Number(seasonGo.getAttribute("data-pass-min-level") || 0);
      const needsElite = seasonGo.getAttribute("data-pass-gate") === "elite";
      if (needsElite && !passActive()) {
        showPassGateTip();
        return;
      }
      if (minLvl && state.passLevel < minLvl) {
        toast(`Нужен уровень пропуска ${minLvl}+`);
        return;
      }
      const tab = seasonGo.getAttribute("data-pass-go");
      // Pass portals: PvE → dungeon → raid (left→right).
      const PASS_SEASON_TABS = new Set(["pve", "boss_dungeon", "boss_raid", "raid_battle"]);
      if (!tab || !PASS_SEASON_TABS.has(tab)) {
        toast("Маршрут сезона недоступен");
        return;
      }
      navigate(tab, { primary: "combat" });
    }
  });

  const scroll = $("passTrackScroll");
  const left = $("passScrollLeft");
  const right = $("passScrollRight");
  if (left && scroll) {
    left.addEventListener("click", () => scroll.scrollBy({ left: -320, behavior: "smooth" }));
  }
  if (right && scroll) {
    right.addEventListener("click", () => scroll.scrollBy({ left: 320, behavior: "smooth" }));
  }

  const claimAll = $("claimAllBtn");
  if (claimAll) {
    claimAll.addEventListener("click", (ev) => {
      ev.preventDefault();
      passClaimAllAvailable();
    });
  }

  const buy = $("buyLevelsBtn");
  if (buy) {
    buy.addEventListener("click", (ev) => {
      ev.preventDefault();
      passBuyLevels(5);
    });
  }

  const stubBtn = $("btnPassActiveStub");
  if (stubBtn) {
    stubBtn.addEventListener("click", () => {
      if (!state.passOwned) {
        buyBattlePass();
        renderFarm();
        return;
      }
      state.passActiveStub = !state.passActiveStub;
      persistPassStub();
      toast(
        state.passActiveStub
          ? t("pass.active.stub.on", "Элитный пасс ACTIVE")
          : t("pass.active.stub.off", "Элитный пасс выключен"),
      );
      renderPass();
      renderFarm();
    });
  }
}

function centerPassTrackOnCurrent() {
  const scroll = $("passTrackScroll");
  const col = scroll?.querySelector(`[data-pass-col="${state.passLevel}"]`);
  if (!scroll || !col) return;
  const left = col.offsetLeft - scroll.clientWidth / 2 + col.offsetWidth / 2;
  scroll.scrollTo({ left: Math.max(0, left), behavior: state.passTrackCentered ? "auto" : "smooth" });
  state.passTrackCentered = true;
}

function renderPass() {
  ensureOriginMobileChrome();
  ensurePassClaimState();
  if (originShellReady()) {
    syncOriginPassShell();
    return;
  }
  bindPassInteractions();
  syncOriginDockActive();

  // Painted Stitch form has no wireframe hosts — skip when absent.
  const eyebrow = $("passEyebrow");
  if (eyebrow) eyebrow.textContent = t("hub.tab.pass", "Пасс");
  const title = $("passTitle");
  if (title) title.textContent = t("pass.title", "Зов Тёплого Очага");
  const lead = $("passLead");
  if (lead) {
    lead.textContent = t(
      "pass.lead",
      "Покупка: сет брони+оружие на 1 котика · финал: +1 Герой · руны/сеты редко из PvE · точка без сжигания.",
    );
  }
  const list = $("passList");
  if (list) {
    list.innerHTML = "";
    for (const row of PASS_REWARDS) {
      const li = document.createElement("li");
      li.textContent = `Lv ${row.lvl}: ${t(row.free, row.free)} / ★ ${t(row.gold, row.gold)}`;
      list.appendChild(li);
    }
  }

  const status = $("passAutofarmStatus");
  if (status) {
    status.innerHTML = passActive()
      ? `<span class="meta">Статус: <strong>ACTIVE</strong> (stub)</span>`
      : `<span class="meta">Статус: inactive · autofarm gated</span>`;
  }
  const passLeadHost = $("passAutofarmLead");
  if (passLeadHost) {
    passLeadHost.textContent = passActive()
      ? t(
          "pass.autofarm.lead.active",
          "ACTIVE: фермеры / алхимик / gather→кузнец / auto-craft",
        )
      : t(
          "pass.autofarm.lead.locked",
          "Без ACTIVE пасса автоферма недоступна",
        );
  }
  renderAutofarmToggles("passAutofarmList");

  const badge = $("passCurrentLevelBadge");
  if (badge) badge.textContent = `УР. ${state.passLevel}`;
  const xpLabel = $("passXpLabel");
  if (xpLabel) {
    xpLabel.textContent = `${state.passXp.toLocaleString("ru-RU")} / ${PASS_XP_PER_LEVEL.toLocaleString("ru-RU")} XP`;
  }
  const xpBar = $("passXpBar");
  if (xpBar) {
    xpBar.style.width = `${Math.round((state.passXp / PASS_XP_PER_LEVEL) * 1000) / 10}%`;
  }
  const eliteLabel = $("passEliteStatusLabel");
  if (eliteLabel) eliteLabel.textContent = passActive() ? "АКТИВЕН" : "ВЫКЛ";
  const booster = $("passBoosterState");
  if (booster) booster.textContent = passActive() ? "АКТИВЕН" : "НЕТ";
  const range = $("passLevelRange");
  if (range) range.textContent = `1 — ${PASS_SEASON_DAYS}`;
  const bossHint = $("passBossLevelHint");
  if (bossHint) bossHint.textContent = `Ур. 28+ (Ваш Ур: ${state.passLevel})`;

  renderPassTrack();
  renderMvpPassPanel();
  requestAnimationFrame(() => centerPassTrackOnCurrent());
}

/** MVP Beta Pass summary (Pack C: 4/10 + ×2 cat XP + server-RNG finale cat) + Daily Quests (D-066). */
function renderMvpPassPanel() {
  if (!isMvpBeta()) return;
  const panel = $("mvpPassPanel");
  if (!panel) return;
  const ru = state.locale === "ru";
  const active = passActive();
  const st = state.mvpState;
  const lim = st?.limits || { bowls: state.profile?.bowls ?? 3, bowlsCap: active ? 4 : 3, pvpTickets: state.profile?.pvpTickets ?? 5, pvpTicketsCap: active ? 10 : 5 };
  const passInfo = st?.pass || { level: state.passLevel || 1, maxLevel: 28, finaleReady: false, finaleClaimed: false };

  const titleEl = $("mvpPassTitle");
  if (titleEl) titleEl.textContent = ru ? "Боевой пасс · MVP Beta (Пакет C)" : "Battle Pass · MVP Beta (Pack C)";
  const chip = $("mvpPassStatusChip");
  if (chip) {
    chip.textContent = active ? "PASS ACTIVE" : "FREE";
    chip.className = `px-2 py-0.5 rounded text-[10px] font-bold ${active ? "bg-secondary/20 text-secondary" : "bg-surface-container-highest text-on-surface-variant"}`;
  }
  const pveCap = $("mvpPassPveCap");
  if (pveCap) pveCap.textContent = `${lim.bowls}/${lim.bowlsCap} (Pass: 4)`;
  const pvpCap = $("mvpPassPvpCap");
  if (pvpCap) pvpCap.textContent = `${lim.pvpTickets}/${lim.pvpTicketsCap} (Pass: 10)`;
  const xpMult = $("mvpPassXpMult");
  if (xpMult) xpMult.textContent = active ? "2.0× ACTIVE" : "1.0× (Pass: 2.0×)";

  const buyBtn = $("btnMvpBuyPass");
  if (buyBtn) {
    buyBtn.textContent = active
      ? (ru ? "Пасс активен" : "Pass Active")
      : (ru ? "Активировать Пасс" : "Activate Pass");
    buyBtn.disabled = active;
    if (buyBtn.dataset.bound !== "1") {
      buyBtn.dataset.bound = "1";
      buyBtn.addEventListener("click", () => buyBattlePass());
    }
  }

  const finBtn = $("btnPassFinaleCat");
  if (finBtn) {
    finBtn.textContent = passInfo.finaleClaimed
      ? (ru ? "Финальный кот получен" : "Finale Cat Claimed")
      : passInfo.finaleReady
        ? (ru ? "Забрать случайного кота (RNG)" : "Claim Random Cat (RNG)")
        : (ru ? `Финал Ур. ${passInfo.level}/${passInfo.maxLevel}` : `Finale Lv ${passInfo.level}/${passInfo.maxLevel}`);
    finBtn.disabled = !!passInfo.finaleClaimed;
    if (finBtn.dataset.bound !== "1") {
      finBtn.dataset.bound = "1";
      finBtn.addEventListener("click", async () => {
        const uid = state.session?.userId || state.profile?.userId;
        if (!uid) return;
        try {
          const { data } = await api("/api/dev/pass/complete", {
            method: "POST",
            body: JSON.stringify({ userId: uid }),
          });
          if (data?.ok) {
            await syncMvpStateFromServer();
            toast(
              state.locale === "ru"
                ? `Финал пасса! Получен котик: ${data.cat?.templateId} (server RNG)`
                : `Pass Complete! Received cat: ${data.cat?.templateId} (server RNG)`,
            );
            renderPass();
          }
        } catch (err) {
          toast(
            state.locale === "ru"
              ? "Достигните уровня 28 пропуска, чтобы забрать случайного котика"
              : err?.message || "Reach Pass Lv 28 to claim random cat",
          );
        }
      });
    }
  }

  const tutBtn = $("btnMvpTutorialStart");
  if (tutBtn) {
    const showTut = st && !st.tutorialDone;
    tutBtn.classList.toggle("hidden", !showTut);
    tutBtn.textContent = t("tutorial.mvp.cta", "Пройти обучение (первый бой)");
    if (tutBtn.dataset.bound !== "1") {
      tutBtn.dataset.bound = "1";
      tutBtn.addEventListener("click", () => startTutorial());
    }
  }

  const qTitle = $("mvpQuestsTitle");
  if (qTitle) qTitle.textContent = t("quests.title", "Ежедневные задания");
  const qList = $("mvpDailyQuestsList");
  if (qList) {
    const quests = st?.quests || [];
    if (!quests.length) {
      qList.innerHTML = `<div class="text-[11px] text-outline">${ru ? "Войдите в аккаунт для ежедневных заданий" : "Sign in for daily quests"}</div>`;
    } else {
      qList.innerHTML = quests
        .map((q) => {
          const label = ru ? q.title_ru : q.title_en;
          const btn = q.claimed
            ? `<span class="text-[10px] text-secondary font-bold">${t("quests.claimed", "Получено")}</span>`
            : q.ready
              ? `<button type="button" data-quest-claim="${q.quest_id}" class="px-2.5 py-1 rounded bg-secondary text-on-secondary text-[10px] font-bold">${t("quests.claim", "Забрать")}</button>`
              : `<span class="text-[10px] text-outline">${q.progress}/${q.target}</span>`;
          return `<div class="mvp-quest-row">
            <div class="min-w-0">
              <div class="font-bold text-on-surface truncate">${label}</div>
              <div class="text-[10px] text-outline">+${q.reward_fish} MIFOUS · +${q.reward_pass_xp} Pass XP</div>
            </div>
            <div class="shrink-0">${btn}</div>
          </div>`;
        })
        .join("");
    }
    if (qList.dataset.bound !== "1") {
      qList.dataset.bound = "1";
      qList.addEventListener("click", async (ev) => {
        const b = ev.target.closest("[data-quest-claim]");
        if (!b) return;
        const questId = b.getAttribute("data-quest-claim");
        const uid = state.session?.userId || state.profile?.userId;
        if (!uid || !questId) return;
        try {
          const { data } = await api("/api/dev/quests/claim", {
            method: "POST",
            body: JSON.stringify({ userId: uid, questId }),
          });
          if (data?.ok) {
            await syncMvpStateFromServer();
            toast(`+${data.reward?.fish || 0} MIFOUS · +${data.reward?.passXp || 0} Pass XP`);
            renderPass();
          }
        } catch (err) {
          toast(err?.message || "Quest claim failed");
        }
      });
    }
  }
}

/** News screen (D-066 / D-067): MVP Beta live scope, Stage 2 Full update roadmap, TG channel pin copy. */
const NEWS_TG_PIN_RU = `🐾 МИФИУС: МИФИЧЕСКИЕ КОТИКИ — СТАРТ MVP BETA!
Карточные пошаговые бои 3v3 с общим кросс-плеем: Telegram Mini App · Web · Android · iOS.

🔥 Уже в MVP Beta:
• Обучение + стартовый отряд 3 котика (равные колоды)
• Тренировка 3v3 и PvE Мифмир (30 узлов)
• PvP: Рейтинг (сезоны 28д + призы), Свободный и Дружеская дуэль по ссылке
• Прокачка котов R1–R8, пресеты 3v3, боевые зелья (≤1/вид)
• Ежедневные задания, реплеи последних 10 боёв, друзья и чат
• Магазин котиков и Боевой пасс (4 PvE / 10 PvP, ×2 XP котам, финал = случайный кот)
• Без рекламы, без shop-гачи, анти-P2W

🚀 Большое обновление (Этап 2 / Full):
Ферма и автоферма · Питомник и скрещивание мификов · Гильдии и Клан-босс · Кооп-данжи и Рейды 12 героев · Таверна, Рынок, Аукцион · Лавки-банки · Steam/PC · Расширенный Кодекс.`;

const NEWS_TG_PIN_EN = `🐾 MYTHFEL — MVP BETA IS LIVE!
3v3 turn-based cat card battles with single-pool cross-play: Telegram Mini App · Web · Android · iOS.

🔥 Live in MVP Beta:
• Tutorial + 3 starter cats (equal decks)
• 3v3 Practice & Mythmir PvE (30 nodes)
• PvP: Ranked (28d seasons + prizes), Unranked & Friendly Duel links
• Cat rank progression R1–R8, 3v3 presets, battle potions (≤1/type)
• Daily quests, last 10 battle replays, friends & global chat
• Direct Cat Shop & Battle Pass (4 PvE / 10 PvP, 2× cat XP, server-RNG random cat finale)
• Zero ads, zero shop gacha jars, anti-P2W

🚀 Coming in the Full Update (Stage 2):
Farm & autofarm · Mythic Nursery/Breeding · Guilds & Clan Boss · Co-op Dungeons & 12-Hero Raids · Tavern, Market & Auction · Steam/PC · Extended Codex.`;

function renderNews() {
  ensureOriginMobileChrome();
  if (originShellReady()) {
    syncOriginHubShell();
    return;
  }
  const host = $("newsRoot");
  if (!host) return;
  const ru = state.locale === "ru";
  const pinText = ru ? NEWS_TG_PIN_RU : NEWS_TG_PIN_EN;
  host.innerHTML = `
    <div class="mf-news-hero">
      <div class="flex flex-col gap-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="mf-news-badge">MVP Beta · D-066</span>
          <span class="text-[11px] text-secondary font-bold">${ru ? "Кросс-плей: TG · Web · Android · iOS" : "Cross-play: TG · Web · Android · iOS"}</span>
        </div>
        <h1 class="font-headline-md text-[19px] text-primary font-extrabold m-0">${t("news.title", "Новости · MVP Beta → Большое обновление")}</h1>
        <p class="text-[12px] text-on-surface-variant m-0">${ru ? "Всё, что работает в текущей бете, и что войдёт в Большое обновление (Этап 2 / Full)." : "What is live in MVP Beta today and what arrives in the Full Update (Stage 2)."}</p>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" id="btnNewsGoCombat" class="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-[11px] font-bold">${ru ? "В Мифмир (PvE)" : "Play PvE"}</button>
        <button type="button" id="btnNewsGoPvp" class="px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface border border-outline-variant/40 text-[11px] font-bold">${ru ? "На Арену (PvP)" : "PvP Arena"}</button>
      </div>
    </div>

    <div class="mf-news-grid">
      <article class="mf-news-card">
        <h3>${ru ? "Этап 1 · Доступно в MVP Beta" : "Stage 1 · Live in MVP Beta"}</h3>
        <ul class="mf-news-list">
          <li>${ru ? "Обучение + стартовый грант: 3 котика с равными колодами (танк → боец → саппорт)" : "Tutorial + starter grant: 3 cats with equal decks (tank → fighter → support)"}</li>
          <li>${ru ? "Тренировка 3v3, Мифмир PvE (30 узлов, 10 глав), PvP Рейтинг / Свободный / Дружеская дуэль" : "3v3 Practice, Mythmir PvE (30 nodes, 10 chapters), PvP Ranked / Unranked / Friendly Duel"}</li>
          <li>${ru ? "Прокачка котиков R1–R8, пресеты команд 3v3, боевые зелья (≤1 каждого вида)" : "Cat rank progression R1–R8, 3v3 squad presets, battle potions (≤1 per type)"}</li>
          <li>${ru ? "Боевой пасс (Пакет C): 4 PvE / 10 PvP в день, ×2 XP котам, финал — 1 случайный кот (server RNG)" : "Battle Pass (Pack C): 4 PvE / 10 PvP daily, 2× cat XP, finale = 1 server-RNG random cat"}</li>
          <li>${ru ? "Ежедневные задания, сезоны 28 дней с призами (анти-P2W + soft decay MMR), реплеи ≤10" : "Daily quests, 28-day ranked seasons with prizes (anti-P2W + soft MMR decay), replays ≤10"}</li>
          <li>${ru ? "Мягкая валюта Мифиус (MIFOUS) и Пряжа (Yarn), друзья/чат, привязка Email, RU + EN, без рекламы и shop-гачи" : "Soft currency MIFOUS & premium Yarn, friends/chat, Email linking, RU+EN, zero ads & zero shop gacha"}</li>
        </ul>
      </article>

      <article class="mf-news-card">
        <h3>${ru ? "Этап 2 · Большое обновление (Full post-beta)" : "Stage 2 · Full Update (Post-Beta Roadmap)"}</h3>
        <ul class="mf-news-list">
          <li>${ru ? "🌾 Ферма и автоферма для владельцев Боевого пропуска" : "🌾 Farm zones & Battle Pass autofarm"}</li>
          <li>${ru ? "🧬 Питомник и скрещивание обычных котиков в мифических" : "🧬 Mythic Nursery & Cat Breeding"}</li>
          <li>${ru ? "🏰 Гильдии, Зал Ордена, Гильдейский чат и Клан-босс" : "🏰 Guilds, Guild Chat, GvG & Clan Boss"}</li>
          <li>${ru ? "⚔️ Кооперативные Данжи и Рейды на 12 героев" : "⚔️ Co-op Dungeons & 12-Hero Legion Raids"}</li>
          <li>${ru ? "🍺 Таверна (молоко/баффы), Рынок ресурсов и Аукцион игроков" : "🍺 Tavern, Resource Market & Player Auction"}</li>
          <li>${ru ? "🏺 Расширенный Магазин (банки/pity), расширенный Кодекс и Steam/PC-версия" : "🏺 Extended Shop, Full Codex & Steam/PC build"}</li>
        </ul>
      </article>
    </div>

    <div class="mf-news-tg-box">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <strong class="text-[12px] text-primary">${ru ? "Закреп для Telegram-канала (дубль анонса)" : "Telegram Channel Pin Copy"}</strong>
        <button type="button" id="btnNewsCopyTg" class="px-3 py-1 rounded-lg bg-primary/20 text-primary border border-primary/40 text-[11px] font-bold">${t("news.copy_tg", "Скопировать закреп для TG-канала")}</button>
      </div>
      <pre id="newsTgPinText" class="mf-news-tg-pre"></pre>
    </div>
  `;
  const pre = $("newsTgPinText");
  if (pre) pre.textContent = pinText;
  $("btnNewsGoCombat")?.addEventListener("click", () => navigate("yard", { primary: "combat" }));
  $("btnNewsGoPvp")?.addEventListener("click", () => navigate("pvp", { primary: "combat" }));
  $("btnNewsCopyTg")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard?.writeText(pinText);
      toast(ru ? "Текст закрепа скопирован для TG-канала" : "Telegram pin copy copied");
    } catch {
      toast(ru ? "Выделите текст выше и скопируйте" : "Select and copy text above");
    }
  });
}

/** Live 28-day season ratings & prize table in MVP Beta (/api/dev/season). */
async function renderMvpSeasonRatings() {
  if (!isMvpBeta()) return;
  const uid = state.session?.userId || state.profile?.userId || "";
  try {
    const { data } = await api(`/api/dev/season?userId=${encodeURIComponent(uid)}`);
    if (!data?.ok) return;
    const ru = state.locale === "ru";
    const body = $("ratingPlayersLiveBody");
    if (body && Array.isArray(data.leaderboard) && data.leaderboard.length) {
      body.innerHTML = data.leaderboard
        .map((r) => {
          const isMe = uid && (r.userId === uid || r.login === uid);
          return `<div class="grid grid-cols-12 items-center px-2 py-1.5 rounded-lg ${isMe ? "bg-[#2e2926] border border-primary/60" : "bg-[#1a1613] border border-outline-variant/25"}">
            <div class="col-span-1 text-center font-extrabold text-[11px] ${r.rank <= 3 ? "text-primary" : "text-outline"}">${r.rank}</div>
            <div class="col-span-4 truncate font-bold text-[11px] ${isMe ? "text-primary" : "text-on-surface"}">${r.login}${isMe ? " (Вы)" : ""}</div>
            <div class="col-span-2 text-right text-[10px] text-outline">${r.cats} ${ru ? "кот." : "cats"}</div>
            <div class="col-span-2 text-right font-bold text-[11px] text-primary">${r.mmr}</div>
            <div class="col-span-1 text-center text-[9px] text-secondary font-bold">${r.winRate}%</div>
            <div class="col-span-2 text-center text-[9px] text-on-surface-variant">${r.wins}W/${r.losses}L</div>
          </div>`;
        })
        .join("");
    }
    const prizesHost = $("mvpSeasonPrizesList");
    if (prizesHost && Array.isArray(data.season?.prizes)) {
      prizesHost.innerHTML = data.season.prizes
        .map((p) => `<div class="mvp-prize-row">
          <div class="flex items-center justify-between gap-1">
            <b class="text-primary">${ru ? p.title_ru : p.title_en}</b>
            <span class="text-[9px] text-secondary">${p.fish ? `${p.fish} MIFOUS` : ""}${p.yarn ? ` · ${p.yarn} Yarn` : ""}</span>
          </div>
          <span class="text-on-surface-variant leading-tight">${ru ? p.reward_ru : p.reward_en}</span>
        </div>`)
        .join("");
    }
    const decayBadge = $("mvpSeasonDecayBadge");
    if (decayBadge && data.season) {
      const pct = Math.round((data.season.softDecayFactor || 0.25) * 100);
      decayBadge.textContent = ru ? `${data.season.durationDays}д · Decay −${pct}%` : `${data.season.durationDays}d · Decay −${pct}%`;
    }
  } catch {
    /* keep fallback layout */
  }
}

function breedingGateTip() {
  showGateTip(
    t(
      "gate.tip.breeding",
      "Питомник: обычные → мифики (малый шанс). Пока — подними ранг в боях",
    ),
  );
}

/** Ritual reagent icons (barn + item pack). */
const BREED_MAT_ART = {
  breed_milk_essence: "/barn-icons/milk.webp",
  breed_moon_whisker: "/barn-icons/herbs.webp",
  breed_stone_purr: "/barn-icons/stone.webp",
  breed_spark_pollen: "/barn-icons/seeds.webp",
  breed_tide_scale: "/barn-icons/fish.webp",
  milk: "/barn-icons/milk.webp",
  fish: "/barn-icons/fish.webp",
  "hearth-runes": "/barn-icons/stone.webp",
  "breed-token": "/stitch-assets/kb-v3/items/item-4.webp",
  "synth-potion": "/barn-icons/potions.webp",
};

/** Incubator cradle panel backgrounds. */
const BREED_CRIB_BG = {
  empty: "/stitch-assets/nursery/cribs/crib-empty.jpg",
  incubating: "/stitch-assets/nursery/cribs/crib-incubating.jpg",
  ready: "/stitch-assets/nursery/cribs/crib-incubating.jpg",
  locked: "/stitch-assets/nursery/cribs/crib-locked.jpg",
};

function breedMatArt(id) {
  return BREED_MAT_ART[id] || "/barn-icons/potions.webp";
}

function breedCribBg(status) {
  return BREED_CRIB_BG[status] || BREED_CRIB_BG.empty;
}

function breedCatById(catId) {
  if (!catId) return null;
  return (state.profile?.cats || []).find((c) => c.catId === catId) || null;
}

function breedEnsureParents() {
  const cats = homeRosterCats();
  if (!cats.length) return;
  if (!state.breedFatherId || !breedCatById(state.breedFatherId)) {
    state.breedFatherId = cats[0].catId;
  }
  if (!state.breedMotherId || !breedCatById(state.breedMotherId)) {
    state.breedMotherId = (cats[1] || cats[0]).catId;
  }
  if (state.breedFatherId === state.breedMotherId && cats.length > 1) {
    state.breedMotherId =
      cats.find((c) => c.catId !== state.breedFatherId)?.catId || state.breedMotherId;
  }
}

function breedGeneRow(icon, label, value, tone = "text-primary") {
  return `<div class="bg-surface-container-high p-2 rounded-lg flex items-center justify-between gap-1">
    <div class="flex items-center gap-1.5 min-w-0">
      <span class="material-symbols-outlined ${tone} text-[16px] shrink-0">${icon}</span>
      <span class="font-body-sm text-body-sm text-on-surface truncate">${label}</span>
    </div>
    <span class="font-label-sm text-label-sm ${tone} shrink-0">${value}</span>
  </div>`;
}

function catElementOf(cat) {
  if (!cat) return "";
  const m = starterMeta(cat.templateId);
  return cat.element || m.element || "";
}

function evaluateBreedingPair(father, mother) {
  if (!father || !mother) {
    return {
      canBreed: false,
      reason: "Выбери обоих родителей",
      modeLabel: "Нет пары",
      successChance: 0,
      mythicChance: 0,
      avgGene: 0,
      costGold: 200,
    };
  }
  if (father.catId === mother.catId) {
    return {
      canBreed: false,
      reason: "Нужны два разных котика",
      modeLabel: "Ошибка пары",
      successChance: 0,
      mythicChance: 0,
      avgGene: 0,
      costGold: 200,
    };
  }
  const fProg = getCatProg(father);
  const mProg = getCatProg(mother);
  const fGene = catGeneInfo(father);
  const mGene = catGeneInfo(mother);
  const fEl = catElementOf(father);
  const mEl = catElementOf(mother);
  const sameElement = Boolean(fEl && mEl && fEl === mEl);
  const minRank = Math.min(fProg.rank, mProg.rank);
  const avgGene = Math.round((fGene.quality + mGene.quality) / 2);
  const geneFactor = avgGene / 100;
  const rankBonus = Math.min(5, Math.max(0, minRank - 8) * 1);
  const baseSuccess = sameElement ? 15 : 10;
  const baseMythic = sameElement ? 5 : 10;
  const successChance = Math.max(2, Math.min(20, Math.round((baseSuccess + rankBonus) * geneFactor)));
  const mythicChance = Math.max(1, Math.min(15, Math.round(baseMythic * geneFactor)));
  const costGold = sameElement ? 200 : 350;

  if (minRank < 8) {
    return {
      canBreed: false,
      reason: `Нужен минимум 8 ранг у обоих (сейчас ${fProg.rank} и ${mProg.rank})`,
      modeLabel: "Ранг < 8",
      sameElement,
      successChance,
      mythicChance,
      avgGene,
      costGold,
    };
  }
  if (!sameElement && minRank < 9) {
    return {
      canBreed: false,
      reason: `Разные стихии доступны с 9 ранга у обоих (сейчас ${fProg.rank} и ${mProg.rank})`,
      modeLabel: "Нужен 9 ранг",
      sameElement,
      successChance,
      mythicChance,
      avgGene,
      costGold,
    };
  }
  return {
    canBreed: true,
    reason: sameElement
      ? `Одна стихия (8+ ранг) · гены ${avgGene}%`
      : `Кросс-стихия (9+ ранг) · гены ${avgGene}%`,
    modeLabel: sameElement ? "Одна стихия · 8+" : "Разные стихии · 9+",
    sameElement,
    successChance,
    mythicChance,
    avgGene,
    costGold,
  };
}

function breedSyncTimers() {
  loadCatProgression();
  const now = Date.now();
  let changed = false;
  for (const s of state.breedingState.slots) {
    if (s.status === "incubating" && s.egg && now >= s.egg.endsAt) {
      s.status = "ready";
      changed = true;
    }
  }
  if (changed) persistCatProgression();
}

function breedStartRitual() {
  loadCatProgression();
  breedSyncTimers();
  const father = breedCatById(state.breedFatherId);
  const mother = breedCatById(state.breedMotherId);
  const ev = evaluateBreedingPair(father, mother);
  if (!ev.canBreed) {
    toast(ev.reason);
    return;
  }
  const freeSlot = state.breedingState.slots.find((s) => s.status === "empty");
  if (!freeSlot) {
    toast("Нет свободных гнёзд в инкубаторе");
    return;
  }
  const gold = state.profile ? Number(state.profile.fish) || 0 : Number(state.wallet?.gold) || 0;
  if (gold < ev.costGold) {
    toast(`Нужно ${ev.costGold} рыбок для ритуала (сейчас ${gold})`);
    return;
  }
  if (state.profile) state.profile.fish = gold - ev.costGold;
  if (state.wallet) state.wallet.gold = gold - ev.costGold;
  const fProg = getCatProg(father);
  const mProg = getCatProg(mother);
  const durMs = 30_000;
  freeSlot.status = "incubating";
  freeSlot.egg = {
    fatherId: father.catId,
    motherId: mother.catId,
    fatherName: catSheetName(father),
    motherName: catSheetName(mother),
    fatherEl: catElementOf(father),
    motherEl: catElementOf(mother),
    fatherRole: father.role || starterMeta(father.templateId)?.role || "fighter",
    motherRole: mother.role || starterMeta(mother.templateId)?.role || "fighter",
    fatherTemplate: father.templateId,
    motherTemplate: mother.templateId,
    gen: Math.max(fProg.generation || 1, mProg.generation || 1) + 1,
    successChance: ev.successChance,
    mythicChance: ev.mythicChance,
    avgGene: ev.avgGene,
    sameElement: ev.sameElement,
    startedAt: Date.now(),
    endsAt: Date.now() + durMs,
  };
  persistCatProgression();
  toast(`Ритуал начат! Шанс успеха: ${ev.successChance}% · созревание 30с`);
  renderTopbar();
  renderBreeding();
}

function breedBoostSlot(slotId) {
  loadCatProgression();
  const slot = state.breedingState.slots.find((s) => String(s.id) === String(slotId));
  if (!slot || slot.status !== "incubating") return;
  const cost = 10;
  const gold = state.profile ? Number(state.profile.fish) || 0 : Number(state.wallet?.gold) || 0;
  if (gold < cost) {
    toast(`Нужно ${cost} рыбок для ускорения`);
    return;
  }
  if (state.profile) state.profile.fish = gold - cost;
  if (state.wallet) state.wallet.gold = gold - cost;
  slot.status = "ready";
  if (slot.egg) slot.egg.endsAt = Date.now();
  persistCatProgression();
  toast("Инкубация завершена! Можно забрать котёнка.");
  renderTopbar();
  renderBreeding();
}

function breedClaimSlot(slotId) {
  loadCatProgression();
  breedSyncTimers();
  const slot = state.breedingState.slots.find((s) => String(s.id) === String(slotId));
  if (!slot || slot.status !== "ready" || !slot.egg) return;
  const egg = slot.egg;
  slot.status = "empty";
  slot.egg = null;

  const roll = Math.random() * 100;
  if (roll > egg.successChance) {
    persistCatProgression();
    toast(
      `Скрещивание не удалось (шанс был ${egg.successChance}%, гены ${egg.avgGene}%). Выравнивайте статы родителей!`,
    );
    renderBreeding();
    return;
  }

  const isMythic = Math.random() * 100 < egg.mythicChance;
  const pickFather = Math.random() < 0.5;
  const childEl = pickFather ? egg.fatherEl : egg.motherEl;
  const childRole = pickFather ? egg.fatherRole : egg.motherRole;
  const childTemplate = pickFather ? egg.fatherTemplate : egg.motherTemplate;
  const elLabel = CAT_ELEMENT_RU[childEl] || childEl || "Стихия";
  const catId = `bred_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
  const inheritBonus = Math.max(2, Math.round(egg.avgGene / 15));
  const newCat = {
    catId,
    templateId: childTemplate || "starter_fighter_fire",
    name: `${isMythic ? "Мифик " : ""}Котёнок Gen ${egg.gen} (${elLabel})`,
    role: childRole,
    element: childEl,
    level: 1,
    rank: 1,
    generation: egg.gen,
    mythic: isMythic,
    inheritBonus,
    isBred: true,
  };
  if (state.profile && Array.isArray(state.profile.cats)) {
    state.profile.cats.push(newCat);
  }
  state.catProgression[catId] = {
    rank: 1,
    unspentPoints: 0,
    allocated: { atk: 0, hp: 0, def: 0, spd: 0 },
    generation: egg.gen,
    mythic: isMythic,
  };
  persistCatProgression();
  toast(
    isMythic
      ? `МИФИК! Родился ${newCat.name} (+${inheritBonus} к статам, ×1.15 мифик)!`
      : `Успех! Родился ${newCat.name} (+${inheritBonus} к базовым статам)!`,
  );
  renderHome();
  renderBreeding();
}

function breedUnlockSlot(slotId) {
  loadCatProgression();
  const slot = state.breedingState.slots.find((s) => String(s.id) === String(slotId));
  if (!slot || slot.status !== "locked") return;
  const cost = slot.unlockGold || 500;
  const gold = state.profile ? Number(state.profile.fish) || 0 : Number(state.wallet?.gold) || 0;
  if (gold < cost) {
    toast(`Нужно ${cost} рыбок для открытия гнезда`);
    return;
  }
  if (state.profile) state.profile.fish = gold - cost;
  if (state.wallet) state.wallet.gold = gold - cost;
  slot.status = "empty";
  persistCatProgression();
  toast("Новое гнездо инкубатора открыто!");
  renderTopbar();
  renderBreeding();
}

/** Stitch under-cat block: БМ+Gen overlay, «Доминантные гены», Чистота — live genetics. */
function breedFillParentCard(root, slot, cat) {
  const card = root.querySelector(`#parent-${slot}`);
  if (!card) return;
  const name = cat ? catSheetName(cat) : "—";
  const m = cat ? starterMeta(cat.templateId) : {};
  const role = cat ? CAT_ROLE_RU[cat.role || m.role] || cat.role || "—" : "—";
  const el = cat ? CAT_ELEMENT_RU[cat.element || m.element] || cat.element || "—" : "—";
  const art = cat ? catHeroArt(cat.templateId) : "";
  const prog = cat ? getCatProg(cat) : null;
  const gene = cat ? catGeneInfo(cat) : null;
  const power = cat ? sheetPower(statsForCat(cat)) : null;
  card.dataset.parentId = cat?.catId || "";
  card.dataset.purity = gene ? String(gene.quality) : "";
  const set = (field, text) => {
    const eln = card.querySelector(`[data-field="${field}"]`);
    if (eln) eln.textContent = text;
  };
  set("name", name);
  set(
    "meta",
    cat
      ? `${prog?.mythic ? "Мифик" : "Обычный"} · ${role} · Ранг ${prog?.rank || 1}`
      : "Выбери кота из ростера",
  );
  set("bm", power != null ? `БМ ${formatSheetNum(power)}` : "БМ —");
  set("gen", prog ? `Gen ${prog.generation || 1} · Ранг ${prog.rank}` : "Генетика");
  set("purity", gene ? `${gene.quality}% · ${gene.status}` : "—");
  const elField = card.querySelector('[data-field="element"]');
  if (elField) {
    const textSpan = [...elField.querySelectorAll("span")].find(
      (s) => !s.classList.contains("material-symbols-outlined"),
    );
    if (textSpan) textSpan.textContent = el;
  }
  const portrait = card.querySelector('[data-field="portrait"]');
  if (portrait) {
    const wrap = portrait.closest(".relative");
    wrap?.classList.add("breed-parent-art");
    if (art) {
      portrait.src = art;
      portrait.alt = name;
      portrait.removeAttribute("data-mf-src");
      portrait.classList.remove("hidden");
      portrait.style.display = "";
    }
  }
  const swapBtn = card.querySelector(`[data-action="swap-${slot}"]`);
  if (swapBtn) {
    swapBtn.classList.remove("hidden");
    swapBtn.style.display = "";
    const lab = swapBtn.querySelector("span.truncate, span:not(.material-symbols-outlined)");
    if (lab && !/Сменить/.test(lab.textContent || "")) lab.textContent = "Сменить";
  }
  const bar = card.querySelector('[data-field="purity-bar"]');
  if (bar && gene) {
    bar.style.width = `${gene.quality}%`;
    bar.style.background = gene.barColor;
  }
  const genes = card.querySelector(`#${slot === "father" ? "father" : "mother"}-genes`);
  if (genes) {
    genes.innerHTML = cat && prog && gene
      ? [
          breedGeneRow("pets", "Стихия", el, slot === "mother" ? "text-secondary" : "text-primary"),
          breedGeneRow("military_tech", "Ранг кота", `Ранг ${prog.rank}`, prog.rank >= 8 ? "text-secondary" : "text-error"),
          breedGeneRow("biotech", "Чистота генов", `${gene.quality}%`, gene.tone),
        ].join("")
      : breedGeneRow("info", "Нет родителя", "выбери кота", "text-on-surface-variant");
  }
}

function breedClosePicker() {
  state.breedPickSlot = null;
  $("breedParentPicker")?.remove();
}

function breedOpenPicker(slot) {
  const root = $("viewBreeding");
  if (!root) return;
  breedClosePicker();
  state.breedPickSlot = slot;
  const cats = homeRosterCats();
  const panel = document.createElement("div");
  panel.id = "breedParentPicker";
  panel.className = "breed-parent-picker";
  panel.innerHTML = `
    <div class="breed-parent-picker__card">
      <header>
        <strong>${slot === "father" ? "Отец" : "Мать"}</strong>
        <button type="button" data-breed-pick-close aria-label="Закрыть">close</button>
      </header>
      <p>8+ ранг: одна стихия · 9+ ранг: разные стихии · чистые гены повышают шанс</p>
      <ul>
        ${cats
          .map((c) => {
            const on =
              (slot === "father" && c.catId === state.breedFatherId) ||
              (slot === "mother" && c.catId === state.breedMotherId);
            const other = slot === "father" ? state.breedMotherId : state.breedFatherId;
            const disabled = c.catId === other;
            const prog = getCatProg(c);
            const gene = catGeneInfo(c);
            const el = CAT_ELEMENT_RU[catElementOf(c)] || "—";
            return `<li><button type="button" data-breed-pick="${c.catId}" ${disabled ? "disabled" : ""} class="${on ? "is-on" : ""}">${catSheetName(c)} · Ранг ${prog.rank} · ${el} · Гены ${gene.quality}%</button></li>`;
          })
          .join("")}
      </ul>
    </div>`;
  root.appendChild(panel);
}

function bindNursery() {
  const root = $("viewBreeding");
  if (!root || root.dataset.nurseryBound === "1") return;
  root.dataset.nurseryBound = "1";
  root.addEventListener("click", (ev) => {
    const close = ev.target.closest("[data-breed-pick-close]");
    if (close) {
      ev.preventDefault();
      breedClosePicker();
      return;
    }
    const pick = ev.target.closest("[data-breed-pick]");
    if (pick) {
      ev.preventDefault();
      const id = pick.getAttribute("data-breed-pick");
      if (state.breedPickSlot === "father") state.breedFatherId = id;
      if (state.breedPickSlot === "mother") state.breedMotherId = id;
      breedClosePicker();
      renderBreeding();
      return;
    }
    const actEl = ev.target.closest("[data-action]") || ev.target.closest("[data-nursery]");
    const act = actEl?.getAttribute("data-action") || actEl?.getAttribute("data-nursery");
    if (!act) return;
    ev.preventDefault();
    if (act === "swap-father" || act === "pick-father") {
      breedOpenPicker("father");
      return;
    }
    if (act === "swap-mother" || act === "pick-mother") {
      breedOpenPicker("mother");
      return;
    }
    if (act === "start-breed") {
      breedStartRitual();
      return;
    }
    const cribId = ev.target.closest("[data-crib-id]")?.getAttribute("data-crib-id");
    if (act === "boost" && cribId) {
      breedBoostSlot(cribId);
      return;
    }
    if (act === "claim" && cribId) {
      breedClaimSlot(cribId);
      return;
    }
    if (act === "unlock" && cribId) {
      breedUnlockSlot(cribId);
      return;
    }
    if (act === "assign") {
      breedStartRitual();
      return;
    }
    breedingGateTip();
  });
}

function renderBreeding() {
  const host = $("viewBreeding");
  if (!host) return;
  host.querySelector("[data-breeding-shell]")?.remove();
  bindNursery();
  if (!host.querySelector("main") && !host.querySelector(".nursery-hall")) {
    let card = host.querySelector("[data-breeding-shell]");
    if (!card) {
      card = document.createElement("div");
      card.className = "boot-card";
      card.dataset.breedingShell = "1";
      card.innerHTML = `
        <p class="eyebrow" data-breeding-eyebrow></p>
        <h2 data-breeding-title></h2>
        <p class="meta" data-breeding-lead></p>
        <p class="meta" data-breeding-tip></p>
      `;
      host.prepend(card);
    }
    const eyebrow = card.querySelector("[data-breeding-eyebrow]");
    const title = card.querySelector("[data-breeding-title]");
    const lead = card.querySelector("[data-breeding-lead]");
    const tip = card.querySelector("[data-breeding-tip]");
    if (eyebrow) eyebrow.textContent = t("hub.soon.nursery.title", "Питомник");
    if (title) title.textContent = t("breeding.title", "Скрещивание");
    if (lead) {
      lead.textContent = t(
        "breeding.lead",
        "Цель Мифиус: из обычных котов — мифические. Малый шанс мифика; у мифика набор из N=6 сильнейших карт обоих родителей.",
      );
    }
    if (tip) {
      tip.textContent = t(
        "breeding.tip",
        "Питомник скоро · мифик = редкий шанс · N=6 карт родителей · подними ранг в боях",
      );
    }
    return;
  }

  loadCatProgression();
  breedSyncTimers();
  const stub = state.breedingStub || {};
  breedEnsureParents();
  const father = breedCatById(state.breedFatherId);
  const mother = breedCatById(state.breedMotherId);
  breedFillParentCard(host, "father", father);
  breedFillParentCard(host, "mother", mother);
  const ev = evaluateBreedingPair(father, mother);
  const slots = state.breedingState?.slots || [];
  const usedSlots = slots.filter((s) => s.status === "incubating" || s.status === "ready").length;
  const unlockedSlots = slots.filter((s) => s.status !== "locked").length;

  const altarBadge = host.querySelector("#altar-level-badge");
  if (altarBadge) altarBadge.textContent = ev.canBreed ? `Шанс ${ev.successChance}%` : ev.modeLabel;
  const metricsLead = host.querySelector("#altar-metrics p.font-body-sm");
  if (metricsLead) {
    metricsLead.textContent = "8+ ранг: одна стихия · 9+ ранг: разные стихии · перекос статов снижает шанс";
  }
  const hearth = host.querySelector("#metrics-hearth");
  if (hearth) {
    hearth.dataset.value = String(ev.successChance);
    hearth.innerHTML = `${ev.successChance}% <span class="text-on-surface-variant text-body-sm font-body-sm">успех · гены ${ev.avgGene}%</span>`;
  }
  const incubMetric = host.querySelector("#metrics-incubator");
  if (incubMetric) {
    incubMetric.dataset.used = String(usedSlots);
    incubMetric.dataset.max = String(unlockedSlots);
    incubMetric.innerHTML = `${usedSlots} <span class="text-on-surface-variant text-body-sm font-body-sm">/ ${unlockedSlots} гнёзд</span>`;
  }
  const mythic = host.querySelector("#metrics-mythic");
  if (mythic) {
    mythic.dataset.chance = String(ev.mythicChance);
    mythic.textContent = `${ev.mythicChance}%`;
  }

  const resonance = host.querySelector("#resonance-label");
  if (resonance) resonance.textContent = ev.reason;
  const compat = host.querySelector("#compat-badge");
  if (compat) {
    compat.textContent = ev.canBreed
      ? `Успех ${ev.successChance}% · Мифик ${ev.mythicChance}%`
      : ev.modeLabel;
  }
  const inheritBox = host.querySelector("#altar .my-space-xs .font-body-sm.text-on-surface");
  if (inheritBox) {
    inheritBox.innerHTML = ev.canBreed
      ? `Шанс удачного скрещивания: <span class="text-primary font-bold">${ev.successChance}%</span> (средняя чистота генов ${ev.avgGene}%). Шанс мифика: <span class="text-secondary font-bold">${ev.mythicChance}%</span>.`
      : `<span class="text-error font-bold">${ev.reason}</span>. Повышай ранг в карточке котика (+10 ко всем статам и +10 свободных очков каждый ранг).`;
  }

  const altarArt = host.querySelector("#breeding-altar-art");
  if (altarArt) {
    const altarSrc = "/stitch-assets/nursery/altar.webp";
    altarArt.src = altarSrc;
    altarArt.removeAttribute("data-mf-src");
    altarArt.classList.remove("hidden");
    altarArt.style.display = "";
  }

  const reagents = host.querySelector("#reagent-slots");
  const mats = Array.isArray(stub.mats) ? stub.mats : [];
  if (reagents) {
    const list =
      mats.length > 0
        ? mats
        : [
            { id: "breed_milk_essence", name: "Эссенция молока", have: 0, need: 1, soon: true },
            { id: "breed_moon_whisker", name: "Лунный ус", have: 0, need: 1, soon: true },
            { id: "breed_stone_purr", name: "Каменный мур", have: 0, need: 1, soon: true },
            { id: "breed_spark_pollen", name: "Искрящая пыльца", have: 0, need: 1, soon: true },
            { id: "breed_tide_scale", name: "Чешуя прилива", have: 0, need: 1, soon: true },
          ];
    reagents.innerHTML = list
      .map((m) => {
        const qty = m.soon ? `Soon · 0/${m.need || 1}` : `${m.have || 0}/${m.need || 1}`;
        const art = breedMatArt(m.id);
        return `<div class="flex flex-col items-center text-center group" data-item-id="${m.id}" data-ready="false" data-have="${m.have || 0}" data-need="${m.need || 1}">
          <div class="w-full aspect-square rounded-lg overflow-hidden bg-surface-container-high shadow-sm relative border-2 border-surface-container-highest group-hover:border-primary/40 transition-colors">
            <img width="96" height="96" loading="lazy" decoding="async" alt="${m.name}" class="w-full h-full object-cover" src="${art}">
            <div class="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/95 via-transparent to-transparent pointer-events-none"></div>
          </div>
          <div class="mt-1 flex flex-col items-center w-full min-w-0">
            <span class="font-label-sm text-label-sm text-on-surface font-semibold truncate w-full" data-field="name">${m.name}</span>
            <span class="font-body-sm text-[10px] text-on-surface-variant truncate w-full" data-field="qty">${qty}</span>
          </div>
        </div>`;
      })
      .join("");
  }
  const reagentsStatus = host.querySelector("#reagents-status");
  if (reagentsStatus) {
    reagentsStatus.dataset.ready = "false";
    const st = reagentsStatus.querySelector('[data-field="status-text"]');
    if (st) st.textContent = "Ингредиенты · Soon";
    reagentsStatus.classList.remove("text-secondary");
    reagentsStatus.classList.add("text-on-surface-variant");
  }

  const costs = {
    gold: String(ev.costGold),
    fish: String(ev.costGold),
    energy: "0",
    bonus: `${ev.mythicChance}%`,
  };
  host.querySelectorAll("[data-cost]").forEach((el) => {
    const key = el.getAttribute("data-cost");
    if (key && costs[key] != null) el.textContent = String(costs[key]);
  });

  const ctaLabel = ev.canBreed
    ? `СКРЕСТИТЬ · ${ev.successChance}% · ${ev.costGold} 🐟`
    : ev.modeLabel.toUpperCase();
  host.querySelectorAll("#btn-start-breed, #btn-start-breed-desktop").forEach((btn) => {
    btn.dataset.canStart = ev.canBreed ? "true" : "false";
    btn.classList.remove("hidden");
    btn.style.display = "flex";
    const lab = btn.querySelector('[data-field="label"]');
    if (lab) lab.textContent = ctaLabel;
  });
  const ctaBar = host.querySelector("#breed-cta-bar");
  if (ctaBar) {
    ctaBar.classList.remove("hidden");
    ctaBar.style.display = "";
  }
  const costsBlock = host.querySelector("#breed-costs")?.parentElement;
  if (costsBlock) {
    costsBlock.classList.remove("hidden");
    costsBlock.style.display = "";
  }

  const slotsHost = host.querySelector("#incubator-slots");
  const nowMs = Date.now();
  const cribSlots = slots.map((s) => {
    if (s.status === "incubating" && s.egg) {
      const rem = Math.max(0, Math.ceil((s.egg.endsAt - nowMs) / 1000));
      return {
        id: s.id,
        status: rem <= 0 ? "ready" : "incubating",
        name: `Gen ${s.egg.gen} · шанс ${s.egg.successChance}%`,
        timer: rem <= 0 ? "Готово к вылуплению!" : `Осталось ${rem}с · гены ${s.egg.avgGene}%`,
      };
    }
    if (s.status === "ready" && s.egg) {
      return {
        id: s.id,
        status: "ready",
        name: `Gen ${s.egg.gen} · шанс ${s.egg.successChance}%`,
        timer: "Готово! Нажми «Забрать котёнка»",
      };
    }
    if (s.status === "locked") {
      return {
        id: s.id,
        status: "locked",
        name: "Закрытое гнездо",
        timer: `Открыть за ${s.unlockGold || 500} 🐟`,
      };
    }
    return { id: s.id, status: "empty", name: "Пустое гнездо", timer: "Готово к ритуалу" };
  });
  if (slotsHost && cribSlots.length) {
    slotsHost.innerHTML = cribSlots
      .map((s) => {
        const status = s.status || "empty";
        const locked = status === "locked";
        const bg = breedCribBg(status);
        const action = locked ? "unlock" : status === "ready" ? "claim" : status === "incubating" ? "boost" : "assign";
        const actionLabel = locked
          ? "Открыть · 500 🐟"
          : status === "ready"
            ? "Забрать котёнка"
            : status === "incubating"
              ? "Ускорить · 10 🐟"
              : "Назначить";
        const actionIcon = locked
          ? "lock"
          : status === "ready"
            ? "celebration"
            : status === "incubating"
              ? "set_meal"
              : "add";
        const badge = locked ? "Закрыто" : status === "ready" ? "ГОТОВО!" : status === "incubating" ? "Созревание" : "Свободно";
        return `<article class="breed-crib min-w-[280px] w-[280px] snap-center shrink-0 lg:min-w-0 lg:w-auto rounded-lg p-space-sm flex flex-col justify-between shadow-sm relative overflow-hidden ${locked ? "opacity-90" : ""}" data-crib-id="${s.id}" data-status="${status}">
          <img class="breed-crib__bg" alt="" aria-hidden="true" decoding="async" src="${bg}">
          <div class="breed-crib__veil" aria-hidden="true"></div>
          <div class="breed-crib__content relative z-[1] flex flex-col justify-between gap-2 h-full min-h-[9.5rem]">
            <div class="flex items-center justify-between gap-1">
              <span class="font-label-sm text-label-sm text-primary uppercase font-bold drop-shadow">Колыбель #${s.id}</span>
              <span class="px-2 py-0.5 rounded bg-surface-container-lowest/85 backdrop-blur-md font-label-sm text-label-sm text-on-surface-variant shrink-0">${badge}</span>
            </div>
            <div class="py-1 flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 rounded-lg bg-surface-container-lowest/80 backdrop-blur-md flex items-center justify-center shrink-0 text-outline border border-outline-variant/40">
                <span class="material-symbols-outlined text-[28px]">${locked ? "lock" : status === "ready" ? "auto_awesome" : status === "incubating" ? "egg" : "nest_cam_wired_stand"}</span>
              </div>
              <div class="min-w-0">
                <div class="font-label-md text-label-md text-on-surface font-medium truncate drop-shadow">${s.name || "Пусто"}</div>
                <div class="font-body-sm text-body-sm text-on-surface-variant">${s.timer || "Soon"}</div>
              </div>
            </div>
            <button type="button" class="breed-crib__btn w-full py-2 px-2 rounded font-label-sm text-label-sm flex items-center justify-center gap-1.5 transition-colors ${locked ? "bg-surface-container-highest/90 text-primary" : status === "ready" ? "bg-gradient-to-b from-[#E5A835] to-[#C48419] text-[#1A1308] font-bold" : "bg-surface-container-lowest/90 hover:bg-surface-bright text-on-surface"}" data-action="${action}">
              <span class="material-symbols-outlined text-[14px]">${actionIcon}</span>
              <span>${actionLabel}</span>
            </button>
          </div>
        </article>`;
      })
      .join("");
  } else if (slotsHost) {
    slotsHost.querySelectorAll("article[data-crib-id]").forEach((art) => {
      const status = art.getAttribute("data-status") || "empty";
      if (art.querySelector(".breed-crib__bg")) return;
      art.classList.add("breed-crib");
      const bg = document.createElement("img");
      bg.className = "breed-crib__bg";
      bg.alt = "";
      bg.setAttribute("aria-hidden", "true");
      bg.decoding = "async";
      bg.src = breedCribBg(status);
      const veil = document.createElement("div");
      veil.className = "breed-crib__veil";
      veil.setAttribute("aria-hidden", "true");
      art.prepend(veil);
      art.prepend(bg);
      art.querySelectorAll(":scope > :not(.breed-crib__bg):not(.breed-crib__veil)").forEach((el) => {
        el.classList.add("relative", "z-[1]");
      });
    });
  }
  const incubSec = host.querySelector("#incubator");
  if (incubSec) {
    incubSec.dataset.used = String(stub.incubator?.used ?? 0);
    incubSec.dataset.max = String(stub.incubator?.max ?? 4);
    const subEl = [...incubSec.querySelectorAll("span")].find((el) =>
      /Котята|готовы|stub|Phase 6|Инкубатор ·/i.test(el.textContent || ""),
    );
    if (subEl && !/Колыбель|headline/i.test(subEl.className || "")) {
      if (/Котята|готовы|Инкубатор ·|stub/i.test(subEl.textContent || "")) {
        subEl.textContent = "Инкубатор · SL stub · live = Phase 6";
      }
    }
  }

  hydrateViewImages(host);
}

function craftRecipeById(id) {
  return CRAFT_RECIPES.find((r) => r.id === id) || CRAFT_RECIPES[0];
}

function craftRecipesForCategory(cat) {
  const c = cat || state.craftCategory || "all";
  if (c === "all") return CRAFT_RECIPES.slice();
  return CRAFT_RECIPES.filter((r) => r.category === c);
}

function craftFormatTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function craftCanAfford(recipe) {
  if (!recipe) return false;
  if ((state.wallet.gold || 0) < (recipe.costGold || 0)) return false;
  return (recipe.ingredients || []).every((ing) => barnMatQty(ing.id) >= ing.qty);
}

function craftIngredientReady(recipe) {
  if (!recipe) return { ready: 0, need: 0 };
  const need = (recipe.ingredients || []).length;
  const ready = (recipe.ingredients || []).filter((ing) => barnMatQty(ing.id) >= ing.qty).length;
  return { ready, need };
}

function runCraftRecipe(recipeId) {
  const recipe = craftRecipeById(recipeId || state.craftRecipeId);
  if (!recipe) {
    toast("Рецепт не найден");
    return false;
  }
  if ((state.wallet.gold || 0) < (recipe.costGold || 0)) {
    toast(`Нужно ${recipe.costGold} 🐟`);
    return false;
  }
  for (const ing of recipe.ingredients || []) {
    if (barnMatQty(ing.id) < ing.qty) {
      toast(`Не хватает: ${barnMatGet(ing.id)?.name || ing.id} ×${ing.qty}`);
      return false;
    }
  }
  for (const ing of recipe.ingredients || []) barnMatSpend(ing.id, ing.qty);
  state.wallet.gold -= recipe.costGold || 0;

  if (recipe.repairToolId) {
    const tool = barnMatGet(recipe.repairToolId);
    if (tool) {
      const max = tool.durabilityMax || TOOL_DURABILITY_MAX;
      tool.durability = max;
      tool.durabilityMax = max;
      if ((tool.qty || 0) < 1) tool.qty = 1;
    }
    renderCurrency();
    toast(`Отремонтировано: ${tool?.name || recipe.name}`);
    renderCraftStock();
    if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
    return true;
  }

  const qty = recipe.outQty || 1;
  const out = barnMatAdd(recipe.outId, qty);
  renderCurrency();
  toast(`Скрафчено: ${out?.name || recipe.name} ×${qty}`);
  renderCraftStock();
  if (!$("viewGear")?.classList.contains("hidden")) renderBarn();
  return true;
}

function runCraftAutoLoop() {
  if (!state.craftAuto) return;
  const recipe = craftRecipeById(state.craftRecipeId);
  if (!craftCanAfford(recipe)) {
    state.craftAuto = false;
    toast("Автокрафт остановлен — нет сырья или золота");
    renderCraftStock();
    return;
  }
  const ok = runCraftRecipe(state.craftRecipeId);
  if (!ok || !state.craftAuto) return;
  window.setTimeout(runCraftAutoLoop, 450);
}

function renderCraftReagents(root, recipe) {
  const host =
    root.querySelector("#craftReagentGrid") ||
    [...root.querySelectorAll(".grid")].find((g) => /Душистая|Реагент|Мята|Рыбк|Слот/i.test(g.textContent || ""));
  if (!host || !recipe) return;
  const slots = (recipe.ingredients || []).slice(0, 4);
  while (slots.length < 4) slots.push(null);
  host.innerHTML = slots
    .map((ing) => {
      if (!ing) {
        return `<div class="p-space-sm rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col items-center text-center opacity-40">
          <div class="w-full h-28 rounded-lg bg-surface-container-lowest flex items-center justify-center text-outline-variant"><span class="material-symbols-outlined text-3xl">add</span></div>
          <span class="font-label-sm text-[11px] text-on-surface-variant mt-1">Слот</span>
        </div>`;
      }
      const mat = barnMatGet(ing.id);
      const have = barnMatQty(ing.id);
      const ok = have >= ing.qty;
      return `<div class="p-space-sm rounded-xl bg-surface-container border ${ok ? "border-secondary/40" : "border-tertiary/50"} shadow-md flex flex-col items-center text-center">
        <div class="w-full h-28 rounded-lg bg-surface-container-lowest overflow-hidden mb-1 border border-outline-variant/30 flex items-center justify-center">
          <img alt="" class="max-h-full max-w-full object-contain p-1" src="${mat?.iconSrc || "/barn-icons/herbs.png"}"/>
        </div>
        <span class="font-label-sm text-label-sm text-on-surface line-clamp-1 font-bold">${mat?.name || ing.id}</span>
        <span class="font-body-sm text-body-sm ${ok ? "text-secondary" : "text-tertiary"} font-bold mt-0.5">${have} / ${ing.qty}</span>
      </div>`;
    })
    .join("");

  const status = [...root.querySelectorAll("span")].find((el) =>
    /Все компоненты|Не хватает компонент/i.test(el.textContent || ""),
  );
  if (status) {
    const { ready, need } = craftIngredientReady(recipe);
    const allOk = ready >= need && need > 0;
    status.innerHTML = allOk
      ? `<span class="material-symbols-outlined text-[14px]">check_circle</span> Все компоненты в наличии`
      : `<span class="material-symbols-outlined text-[14px]">warning</span> Реагенты ${ready}/${need}`;
    status.classList.toggle("text-secondary", allOk);
    status.classList.toggle("text-tertiary", !allOk);
  }
}

function renderCraftRecipeList(root, recipes, selectedId) {
  const list = root.querySelector("#craftRecipeList");
  if (!list) return;
  const badge = root.querySelector("#recipe-count-badge");
  if (badge) badge.textContent = `· Доступно: ${recipes.length}`;

  if (!recipes.length) {
    list.innerHTML = `<div class="p-space-md rounded-lg border border-dashed border-outline-variant/40 text-on-surface-variant text-sm text-center">В этой категории пока нет рецептов</div>`;
    return;
  }

  list.innerHTML = recipes
    .map((r) => {
      const on = r.id === selectedId;
      const out = barnMatGet(r.outId) || BARN_MATS_SEED.find((m) => m.id === r.outId);
      const art = out?.iconSrc || "/barn-icons/potions.png";
      const { ready, need } = craftIngredientReady(r);
      const readyLabel = need ? `${ready}/${need}` : "—";
      return `<div data-craft-recipe="${r.id}" data-cat="${r.category}" class="recipe-card p-space-sm rounded-lg ${
        on
          ? "bg-surface-container-highest shadow-md border border-primary/60 active-recipe"
          : "bg-surface-container hover:bg-surface-container-high shadow border border-outline-variant/20 hover:border-secondary/50"
      } transition-all cursor-pointer relative overflow-hidden flex items-stretch gap-space-sm">
        ${on ? '<div class="absolute left-0 top-0 bottom-0 w-1 bg-primary"></div>' : ""}
        <div class="flex flex-col min-w-0 flex-1 justify-between py-0.5 z-10 pl-1.5">
          <div class="flex items-start justify-between gap-1.5">
            <span class="font-label-md text-label-md ${on ? "text-primary" : "text-on-surface"} font-bold leading-tight truncate">${r.name}</span>
            <span class="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-label-sm text-[10px] shrink-0 font-bold border border-secondary/40 shadow-sm">${readyLabel}</span>
          </div>
          <div class="flex items-center gap-2 mt-1">
            <span class="px-2 py-0.5 rounded bg-surface-container-high border border-outline-variant/40 text-on-surface-variant font-label-sm text-[10px] font-bold">${r.rankLabel || r.rank || ""}</span>
            <span class="font-body-sm text-[11px] text-on-surface-variant flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-outline">schedule</span>${craftFormatTime(r.timeSec)}</span>
          </div>
          <div class="mt-1.5 pt-1 border-t border-outline-variant/20 flex items-center justify-between">
            <span class="font-body-sm text-[11px] text-on-surface-variant font-medium">Расход: ${r.energy || 1} ⚡</span>
            ${
              on
                ? '<span class="px-2.5 py-0.5 rounded bg-gradient-to-r from-primary to-primary-container text-on-primary font-label-sm text-[10px] font-bold shadow-sm border border-primary-fixed/40">Выбрано</span>'
                : `<span class="px-2.5 py-0.5 rounded bg-surface-container-highest text-on-surface font-label-sm text-[10px] font-bold">${r.action || "Крафт"}</span>`
            }
          </div>
        </div>
        <div class="w-16 h-16 self-center rounded-lg bg-surface-container-lowest shrink-0 overflow-hidden border ${
          on ? "border-primary/60 shadow-[0_0_12px_rgba(253,186,69,0.25)]" : "border-outline-variant/40"
        } relative flex items-center justify-center">
          <img alt="" src="${art}" class="w-full h-full object-contain p-1"/>
          <span class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-surface-container-lowest/95 text-primary text-[10px] font-bold font-stat-numeral border border-primary/40 shadow-sm leading-none">${r.rank || ""}</span>
        </div>
      </div>`;
    })
    .join("");
}

function renderCraftCategoryTabs(root) {
  const tabs = root.querySelectorAll(".craft-cat-tab");
  const cat = state.craftCategory || "alchemy";
  tabs.forEach((btn) => {
    const id = btn.getAttribute("data-category") || "all";
    const on = id === cat;
    const meta = CRAFT_CATEGORY_META[id];
    btn.classList.toggle("bg-primary-container", on);
    btn.classList.toggle("text-on-primary-container", on);
    btn.classList.toggle("font-bold", on);
    btn.classList.toggle("shadow-sm", on);
    btn.classList.toggle("bg-surface-container", !on);
    btn.classList.toggle("text-on-surface-variant", !on);
    if (id === "alchemy" && meta) {
      const iconHtml = `<span class="material-symbols-outlined text-[16px]">${meta.icon || "science"}</span>`;
      const label = on ? meta.activeLabel || meta.label : meta.label;
      btn.innerHTML = `${iconHtml}${label}`;
      btn.classList.add("flex", "items-center", "gap-1.5", "whitespace-nowrap");
    }
  });
}

function renderCraftBanner(root, recipe) {
  if (!recipe) return;
  const cat =
    state.craftCategory === "all"
      ? "all"
      : recipe.category || state.craftCategory || "alchemy";
  const meta = CRAFT_CATEGORY_META[cat] || CRAFT_CATEGORY_META.alchemy;
  const bg = root.querySelector("#craftBannerBg");
  if (bg) {
    bg.style.backgroundImage = `url("${meta.banner}")`;
    bg.style.backgroundSize = "cover";
    bg.style.backgroundPosition = "center";
  }
  const tag = root.querySelector("#craftBannerTag");
  if (tag) tag.textContent = meta.tag || "Мастерская";
  const title = root.querySelector("#craftBannerTitle");
  if (title) title.textContent = recipe.name;
  const blurb = root.querySelector("#craftBannerBlurb");
  if (blurb) blurb.textContent = recipe.blurb || "";
  const time = root.querySelector("#craftBannerTime");
  if (time) time.textContent = craftFormatTime(recipe.timeSec);
  const energy = root.querySelector("#craftStatEnergy");
  if (energy) energy.textContent = `${recipe.energy || 1} ⚡`;
}

function renderCraftAutoButton(root) {
  const btn = root.querySelector("#btn-craft-auto");
  if (!btn) return;
  const on = !!state.craftAuto;
  btn.classList.toggle("ring-2", on);
  btn.classList.toggle("ring-secondary", on);
  btn.innerHTML = `<span class="material-symbols-outlined text-[20px] text-secondary ${on ? "animate-spin" : ""} group-hover:scale-105 transition-transform">autorenew</span><span class="text-[16px] text-secondary-fixed">${on ? "Стоп" : "Автокрафт"}</span>`;
}

/** Craft studio — stock, recipes, category pages, reagents. */
function renderCraftStock() {
  const root = $("viewCraft");
  if (!root) return;
  ensureBarnMats();
  if (!state.craftCategory) state.craftCategory = "alchemy";

  let recipes = craftRecipesForCategory(state.craftCategory);
  if (!state.craftRecipeId || !recipes.some((r) => r.id === state.craftRecipeId)) {
    state.craftRecipeId = recipes[0]?.id || CRAFT_RECIPES[0]?.id;
  }
  if (!recipes.some((r) => r.id === state.craftRecipeId)) {
    recipes = CRAFT_RECIPES.slice();
    state.craftCategory = "all";
    state.craftRecipeId = recipes[0]?.id;
  }

  const head = [...root.querySelectorAll("span")].find((el) => /Склад Сырья/i.test(el.textContent || ""));
  const card = head?.closest(".p-space-md, .rounded-xl");
  if (card) {
    const used = (state.barnMats || []).filter((m) => (m.qty || 0) > 0).length;
    const capLabel = [...card.querySelectorAll("span")].find(
      (el) => /\d+\s*\/\s*\d+|Soon|smoke/i.test(el.textContent || "") && el !== head,
    );
    if (capLabel) capLabel.textContent = `${used} / ${state.barnMats?.length || 0}`;
    const list = card.querySelector(".flex.flex-col.gap-space-xs");
    if (list) {
      const rows = (state.barnMats || [])
        .filter((m) => m.kind === "farm" || m.kind === "potion" || m.kind === "craft" || m.kind === "scroll" || m.kind === "rune" || (m.qty || 0) > 0)
        .slice(0, 8)
        .map((m) => {
          const pct = Math.min(100, Math.round(((m.qty || 0) / 40) * 100));
          return `<div class="p-space-xs rounded-lg bg-surface-container flex flex-col gap-1">
            <div class="flex items-center justify-between gap-1">
              <span class="flex items-center gap-1.5 min-w-0">
                <img alt="" src="${m.iconSrc}" class="w-5 h-5 object-contain shrink-0"/>
                <span class="font-label-sm text-label-sm text-on-surface truncate">${m.name}</span>
              </span>
              <span class="font-stat-numeral text-[11px] text-primary shrink-0">×${m.qty || 0}</span>
            </div>
            <div class="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden">
              <div class="h-full bg-secondary rounded-full" style="width:${pct}%"></div>
            </div>
          </div>`;
        })
        .join("");
      list.innerHTML =
        rows ||
        `<div class="p-space-sm rounded-lg border border-dashed border-outline-variant/40 text-on-surface-variant text-sm text-center">Склад пуст — купи на Рынке или собери на Дворе</div>`;
    }
  }

  const recipe = craftRecipeById(state.craftRecipeId);
  renderCraftCategoryTabs(root);
  renderCraftRecipeList(root, recipes, state.craftRecipeId);
  renderCraftBanner(root, recipe);
  renderCraftReagents(root, recipe);
  renderCraftAutoButton(root);

  const smokePicker = root.querySelector("#craftSmokeRecipes");
  if (smokePicker) smokePicker.remove();

  if (root.dataset.craftBound !== "1") {
    root.dataset.craftBound = "1";
    root.addEventListener("click", (e) => {
      const tab = e.target.closest(".craft-cat-tab");
      if (tab && root.contains(tab)) {
        e.preventDefault();
        state.craftCategory = tab.getAttribute("data-category") || "all";
        state.craftAuto = false;
        const next = craftRecipesForCategory(state.craftCategory);
        state.craftRecipeId = next[0]?.id || state.craftRecipeId;
        renderCraftStock();
        return;
      }
      const recipeBtn = e.target.closest("[data-craft-recipe]");
      if (recipeBtn && root.contains(recipeBtn)) {
        state.craftRecipeId = recipeBtn.getAttribute("data-craft-recipe");
        state.craftAuto = false;
        const picked = craftRecipeById(state.craftRecipeId);
        if (picked?.category) state.craftCategory = picked.category;
        renderCraftStock();
        return;
      }
      const autoBtn = e.target.closest("#btn-craft-auto");
      if (autoBtn && root.contains(autoBtn)) {
        e.preventDefault();
        state.craftAuto = !state.craftAuto;
        if (state.craftAuto) {
          toast("Автокрафт включён");
          renderCraftAutoButton(root);
          runCraftAutoLoop();
        } else {
          toast("Автокрафт выключен");
          renderCraftAutoButton(root);
        }
        return;
      }
      const craftBtn = e.target.closest("#btn-craft-potion");
      if (craftBtn && root.contains(craftBtn)) {
        e.preventDefault();
        state.craftAuto = false;
        runCraftRecipe(state.craftRecipeId);
      }
    });
  }

  const cta = root.querySelector("#btn-craft-potion");
  if (cta && recipe) {
    const ok = craftCanAfford(recipe);
    const verb = recipe.action || "Скрафтить";
    cta.innerHTML = `<span class="material-symbols-outlined text-[24px] ${ok ? "animate-pulse" : ""} text-on-primary">local_fire_department</span><span class="tracking-wide">${verb} ${recipe.name} · ${recipe.costGold} 🐟</span>`;
    cta.classList.toggle("opacity-60", !ok);
  }
}

function renderSoon() {
  const sheet = state.soon || "farm";
  const titleKey =
    sheet === "clan_boss"
      ? "hub.soon.clan_boss.title"
      : sheet === "nursery"
        ? "hub.soon.nursery.title"
        : "hub.soon.farm.title";
  $("soonTitle").textContent = t(titleKey);
  $("soonBody").textContent =
    sheet === "nursery"
      ? t(
          "hub.soon.nursery.body",
          "Скоро: скрещивание обычных котов. Малый шанс мифика — N=6 сильнейших карт из смеси родителей. Без безлимитного breeding.",
        )
      : t("hub.soon.body");
  const links = $("soonLinks");
  if (!links) return;
  links.innerHTML = "";
  const flags = featureFlags();
  const options = [
    ["clan_boss", "hub.soon.clan_boss.title", !flags.clan_boss_gameplay],
    ["farm", "hub.soon.farm.title", !flags.farm_gameplay],
    ["nursery", "hub.soon.nursery.title", !flags.nursery_gameplay],
  ];
  for (const [id, key, show] of options) {
    if (!show) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t(key);
    b.addEventListener("click", () => {
      state.soon = id;
      state.tab = id === "clan_boss" ? "clans" : "more";
      renderAll();
    });
    links.appendChild(b);
  }
}

function ruRounds(n) {
  const k = n % 100;
  const d = n % 10;
  const word = k >= 11 && k <= 14 ? "раундов" : d === 1 ? "раунд" : d >= 2 && d <= 4 ? "раунда" : "раундов";
  return `${n} ${word}`;
}

/** Dojo dummy masters for victory showcase (L→R авангард · центр · тыл). */
const VICTORY_DUMMIES = [
  {
    id: "dummy_oak_knight",
    name: "Дубовый Рыцарь",
    roleRu: "ТАНК",
    roleIcon: "shield",
    accent: "primary",
    lvl: 1,
    art: "/stitch-assets/dojo/dummy-oak-knight.webp",
    archetype: "Тяжёлый автоматон",
    stats: [
      { label: "Щит", value: "18", tone: "outline" },
      { label: "Урон", value: "8", tone: "outline" },
      { label: "Принято", value: "42", tone: "tertiary" },
    ],
    foot: "Рыцарь Додзё · Т1 · 50 HP",
  },
  {
    id: "dummy_straw_berserk",
    name: "Соломенный Берсерк",
    roleRu: "БОЕЦ · MVP",
    roleIcon: "swords",
    accent: "primary",
    lvl: 1,
    art: "/stitch-assets/dojo/dummy-straw-berserk.webp",
    archetype: "Спарринг-чучело · Ярость",
    stats: [
      { label: "Урон", value: "32", tone: "primary" },
      { label: "Крит", value: "×2", tone: "tertiary" },
      { label: "Опыт", value: "+0", tone: "outline" },
    ],
    foot: "MVP манекенов · 43 HP",
    mvp: true,
  },
  {
    id: "dummy_stone_totem",
    name: "Каменный Тотем",
    roleRu: "САППОРТ",
    roleIcon: "water_drop",
    accent: "secondary",
    lvl: 1,
    art: "/stitch-assets/dojo/dummy-stone-totem.webp",
    archetype: "Магический оберег",
    stats: [
      { label: "Урон", value: "4", tone: "outline" },
      { label: "Лечение", value: "18", tone: "secondary" },
      { label: "Получено", value: "12", tone: "tertiary" },
    ],
    foot: "Тотем Додзё · Т1 · 28 HP",
  },
];

/** Victory cards L→R = lobby paint (тыл · центр · авангард). D-034 */
const VICTORY_SLOT_META = [
  { key: "support", badge: "СЛОТ: ТЫЛ · САППОРТ", icon: "water_drop", accent: "secondary" },
  { key: "fighter", badge: "СЛОТ: ЦЕНТР · БОЕЦ (MVP)", icon: "crown", accent: "primary", mvp: true },
  { key: "tank", badge: "СЛОТ: АВАНГАРД · ТАНК", icon: "shield", accent: "primary" },
];

function victoryStarterFallback(templateId) {
  const table = {
    starter_tank_stone: {
      templateId,
      name: "Барсик Щит-утёс",
      role: "tank",
      roleRu: "ТАНК",
      roleIcon: "shield",
      accent: "primary",
      lvl: 1,
      dmg: 4,
      shield: 8,
      hp: 50,
    },
    starter_fighter_fire: {
      templateId,
      name: "Рыжик Когти",
      role: "fighter",
      roleRu: "БОЕЦ",
      roleIcon: "swords",
      accent: "tertiary",
      lvl: 1,
      dmg: 8,
      shield: 3,
      hp: 43,
    },
    starter_support_water: {
      templateId,
      name: "Мурка Родник",
      role: "support",
      roleRu: "САППОРТ",
      roleIcon: "healing",
      accent: "secondary",
      lvl: 1,
      dmg: 2,
      shield: 4,
      hp: 28,
    },
  };
  return table[templateId] || null;
}

/** Sim-order templateIds from a battle side (0 allies / 1 foes). Empty if board incomplete. */
function victorySideTemplateIds(side) {
  const fromBattle = (state.battle?.units || [])
    .filter((u) => u.side === side && !String(unitTemplateId(u) || "").includes("empty_lane"))
    .slice()
    .sort((a, b) => (a.lane ?? 0) - (b.lane ?? 0));
  if (fromBattle.length !== 3) return null;
  const tids = fromBattle.map((u) => unitTemplateId(u)).filter(Boolean);
  return tids.length === 3 ? tids : null;
}

/** Sim-order templateIds for ally victory showcase: fought → combatSquad → practice → starters. */
function victoryAllyTemplateIds() {
  const fromBattle = victorySideTemplateIds(0);
  if (fromBattle) return fromBattle;
  if (typeof combatSquadIds === "function") {
    try {
      const ids = combatSquadIds();
      if (Array.isArray(ids) && ids.length === 3) return [...ids];
    } catch {
      /* ignore */
    }
  }
  if (Array.isArray(state.practiceSquad) && state.practiceSquad.length === 3) {
    return [...state.practiceSquad];
  }
  return [...STARTERS];
}

/** Winner squad on defeat / foe showcase: fought side-1 → explicit fallback (never own squad). */
function victoryFoeTemplateIds(fallbackIds) {
  const fromBattle = victorySideTemplateIds(1);
  if (fromBattle) return fromBattle;
  if (Array.isArray(fallbackIds) && fallbackIds.length === 3) return [...fallbackIds];
  return null;
}

function victoryCatCards() {
  const ids = victoryAllyTemplateIds();
  return PRACTICE_VISUAL_LANES.map((laneIdx, visualPos) => {
    const templateId = ids[laneIdx] || STARTERS[laneIdx] || STARTERS[0];
    const hero =
      practiceHeroByTemplate(templateId) || victoryStarterFallback(templateId) || {
        templateId,
        name: templateId,
        roleRu: "ГЕРОЙ",
        roleIcon: "pets",
        accent: "primary",
        lvl: 1,
        dmg: 4,
        shield: 2,
        hp: 30,
        role: "fighter",
      };
    const meta = VICTORY_SLOT_META[visualPos];
    const isMvp = !!meta?.mvp;
    const art =
      catHeroBattleArt(hero.templateId) ||
      catHeroArt(hero.templateId) ||
      "/stitch-assets/cat-heroes/battle/fighter-fire.webp?v=cel14";
    const dmg = Math.round((hero.dmg || 4) * (isMvp ? 520 : 280));
    const heal = hero.role === "support" || hero.role === "mage" ? Math.round((hero.shield || 3) * 420) : 0;
    const taken = Math.round((hero.hp || 30) * (hero.role === "tank" ? 85 : 40));
    const stats =
      visualPos === 0
        ? [
            { label: "Урон", value: String(dmg), tone: "outline" },
            { label: "Лечение", value: heal.toLocaleString("ru-RU"), tone: "secondary" },
            { label: "Получено", value: taken.toLocaleString("ru-RU"), tone: "tertiary" },
          ]
        : visualPos === 1
          ? [
              { label: "Урон", value: dmg.toLocaleString("ru-RU"), tone: "primary" },
              { label: "Крит", value: `${12 + (hero.dmg || 4)}%`, tone: "tertiary" },
              { label: "Опыт", value: "+150", tone: "outline" },
            ]
          : [
              { label: "Блок", value: String(Math.round((hero.shield || 4) * 260)), tone: "outline" },
              { label: "Урон", value: String(Math.round((hero.dmg || 4) * 180)), tone: "outline" },
              { label: "Принято", value: taken.toLocaleString("ru-RU"), tone: "tertiary" },
            ];
    return {
      id: hero.templateId,
      name: hero.name,
      role: hero.role || "fighter",
      roleRu: isMvp ? `${hero.roleRu} · MVP` : hero.roleRu,
      roleIcon: isMvp ? "crown" : hero.roleIcon,
      accent: hero.accent || meta.accent,
      lvl: hero.lvl || 1,
      art,
      archetype: CAT_HERO_BLURB[hero.templateId]?.split("·")[0]?.trim() || hero.roleRu,
      stats,
      foot: isMvp ? "MVP боя ×1.5" : "Победитель спарринга",
      mvp: isMvp,
    };
  });
}

function victoryToneClass(tone) {
  if (tone === "secondary") return "text-secondary";
  if (tone === "tertiary") return "text-tertiary";
  if (tone === "primary") return "text-primary";
  return "text-outline";
}

function victoryHeroCardHtml(card, meta) {
  const mvp = !!(card.mvp || meta.mvp);
  const stats = (card.stats || [])
    .map(
      (s) =>
        `<div><span>${s.label}</span><b class="${victoryToneClass(s.tone)}">${s.value}</b></div>`,
    )
    .join("");
  // Plain cutout (no spriteFace wrapper) so Origin victory tabs can size full-body art.
  const face = `<img alt="${card.name}" class="mf-battle-cutout" src="${card.art}" decoding="async"/>`;
  const lane = String(meta?.badge || "")
    .replace(/^СЛОТ:\s*/i, "")
    .split("·")[0]
    ?.trim() || "СЛОТ";
  return `<article class="mf-vic-card${mvp ? " is-mvp" : ""}" data-vic-card="${card.id}" data-mvp="${mvp ? "1" : "0"}">
${mvp ? `<div class="mf-vic-mvp">MVP</div>` : ""}
<div class="mf-vic-card__thumb">${face}<b>${card.name}</b></div>
<div class="mf-vic-card__body">
<div class="mf-vic-card__top"><strong>${lane}</strong><em>${card.roleRu || ""}</em></div>
<div class="mf-vic-card__stats">${stats}</div>
</div>
</article>`;
}

/** Winner showcase cards for defeat screens (side 1 / bots). Visual L→R = тыл · центр · авангард. */
function victoryEnemyShowcaseCards() {
  const enemies = (state.battle?.units || [])
    .filter((u) => u.side === 1 && !String(unitTemplateId(u) || "").includes("empty_lane"))
    .slice()
    .sort((a, b) => (a.lane ?? 0) - (b.lane ?? 0));
  return PRACTICE_VISUAL_LANES.map((laneIdx, visualPos) => {
    const u = enemies.find((e) => e.lane === laneIdx) || null;
    if (!u) return null;
    const tid = unitTemplateId(u);
    const meta = VICTORY_SLOT_META[visualPos];
    const isMvp = !!meta?.mvp;
    const hero = practiceHeroByTemplate(tid);
    const name =
      hero?.name ||
      CAT_SHEET_NAMES[tid] ||
      pveBotDisplayName(tid, u.role) ||
      tid;
    const art =
      catHeroArt(tid) ||
      (PRACTICE_DUMMY_ART_FALLBACKS[tid] || [])[0] ||
      battleUnitArt(u) ||
      "/stitch-assets/cat-heroes/fighter-fire.webp?v=cel14";
    const roleRu = CAT_ROLE_RU[u.role] || u.role || "ГЕРОЙ";
    return {
      id: tid || u.id,
      name,
      art,
      role: u.role || "fighter",
      roleRu: isMvp ? `${roleRu} · MVP` : roleRu,
      roleIcon: isMvp ? "crown" : hero?.roleIcon || "swords",
      accent: hero?.accent || meta?.accent || "primary",
      lvl: hero?.lvl || 1,
      archetype: CAT_HERO_BLURB[tid]?.split("·")[0]?.trim() || roleRu,
      stats: [
        { label: "Урон", value: "—", tone: "outline" },
        { label: "Щит", value: "—", tone: "outline" },
        { label: "Итог", value: "Победа", tone: "primary" },
      ],
      foot: isMvp ? "MVP боя" : "Победитель",
      mvp: isMvp,
    };
  });
}

/** Practice/dojo defeat: fought bots first, else painted dummy masters. */
function victoryHallFoeCards() {
  const fought = victoryEnemyShowcaseCards().filter(Boolean);
  return fought.length === 3 ? fought : VICTORY_DUMMIES;
}

function renderVictorySlots(squad) {
  const root = $("viewVictoryHall");
  const grid = $("vicSlots") || root?.querySelector("[data-vic-slots]");
  if (!grid) return;
  const cards = squad === "dummies" ? victoryHallFoeCards() : victoryCatCards();
  grid.innerHTML = cards
    .map((card, i) => victoryHeroCardHtml(card, VICTORY_SLOT_META[i] || VICTORY_SLOT_META[0]))
    .join("");
  const btnCats = $("btnVicCats");
  const btnDummies = $("btnVicDummies");
  if (btnCats) btnCats.classList.toggle("is-on", squad === "cats");
  if (btnDummies) btnDummies.classList.toggle("is-on", squad === "dummies");
  // Never set data-vic-squad on the hall root — it steals [data-win] clicks via closest().
  if (root) root.dataset.vicActive = squad;
}

/** MF-151 · PvE expedition victory / defeat — same form; losers see winner squad. */
function renderPveVictory() {
  const win = state.lastResult?.result === "p1_win";
  const chapter = Math.max(1, Math.min(5, Number(state.pveChapter) || 1));
  const data = pveChapterData(chapter);
  const turn = state.battle?.turn || state.battle?.round || state.lastResult?.turn || 5;
  const sec = Math.max(48, Math.min(240, (turn || 5) * 28));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  const setText = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  const waveN = pveFightNum(state.selectedStageId);
  if (win) {
    setText("pveVicBadge", `ЭКСПЕДИЦИЯ ЗАВЕРШЕНА · 3/3 ВОЛНЫ ЗАЧИЩЕНО`);
    setText("pveVicTitle", "СЛАВНАЯ ПОБЕДА!");
    setText(
      "pveVicLead",
      `Пит-Босс «${data.bossName}» повержен! Ваши герои стяжали славу и сокровища Очага.`,
    );
    setText("pveVicLosses", "0 Потерь");
    setText("pveVicMvp", "MVP: Центр");
    setText("pveVicGold", "+2,400");
    setText("pveVicGems", "+480");
    setText("pveVicDust", "+1,200");
  } else {
    setText("pveVicBadge", `ЭКСПЕДИЦИЯ ПРЕРВАНА · ВОЛНА ${waveN}/3`);
    setText("pveVicTitle", "ПОРАЖЕНИЕ В БОЮ");
    setText(
      "pveVicLead",
      `Стая «${data.faction || "врагов"}» удержала Очаг. На экране — команда победителя.`,
    );
    setText("pveVicLosses", "Отряд пал");
    setText("pveVicMvp", "MVP: враг");
    setText("pveVicGold", "0");
    setText("pveVicGems", "0");
    setText("pveVicDust", "0");
  }
  setText("pveVicTime", `${mm}:${ss}`);
  setText("pveVicRounds", `${turn || 5} Раундов`);
  const vicSlots = document.querySelectorAll("#pveVicSlots article");
  const vicCards = win ? victoryCatCards() : victoryEnemyShowcaseCards();
  // Visual L→R = тыл · центр · авангард (D-034); slot chrome stays positional.
  const lanePaint = ["ТЫЛ", "ЦЕНТР", "АВАНГАРД"];
  const roleEm = {
    tank: { label: "Таунт", cls: "is-tank" },
    fighter: { label: "Крит DPS", cls: "is-dps" },
    assassin: { label: "Крит DPS", cls: "is-dps" },
    ranger: { label: "Крит DPS", cls: "is-dps" },
    mage: { label: "Каст", cls: "is-dps" },
    support: { label: "Хил", cls: "is-heal" },
  };
  vicSlots.forEach((article, i) => {
    const card = vicCards[i];
    article.hidden = !card;
    article.classList.toggle("hidden", !card);
    if (!card) return;
    const img = article.querySelector(".pve-vic-art img, img");
    if (img && card.art) {
      img.src = card.art;
      img.alt = card.name;
      img.removeAttribute("data-mf-src");
      img.classList.add("mf-battle-cutout");
      // Victory portraits face right (same lock as ally column · D-076).
      applySpriteFacing(img, { artSrc: card.art, desiredFace: "right" });
    }
    const nameEl = article.querySelector(".pve-vic-art b, .mf-vic-card__thumb b, b");
    if (nameEl) nameEl.textContent = card.name;
    const role = card.role || (card.roleRu || "").toLowerCase();
    const paint = roleEm[role] || { label: card.roleRu || "Герой", cls: "is-dps" };
    const laneEl = article.querySelector(".pve-vic-card-top strong, .mf-vic-card__top strong");
    if (laneEl) {
      const roleWord = (CAT_ROLE_RU[role] || card.roleRu || paint.label || "").toUpperCase();
      laneEl.textContent = `${lanePaint[i] || "СЛОТ"} / ${roleWord}`;
    }
    const em = article.querySelector(".pve-vic-card-top em, .mf-vic-card__top em");
    if (em) {
      em.className = paint.cls;
      em.textContent = paint.label;
    }
    // Per-hero combat strip (урон / польза) under the cat — was hidden by D-079 art-first CSS.
    const statsRoot = article.querySelector(".mf-vic-card__stats, .pve-vic-stats");
    if (statsRoot && Array.isArray(card.stats) && card.stats.length) {
      const accentIdx =
        role === "support" || role === "mage"
          ? card.stats.findIndex((s) => /леч|хил|heal/i.test(s.label))
          : role === "tank"
            ? card.stats.findIndex((s) => /блок|щит|принят/i.test(s.label))
            : card.stats.findIndex((s) => /урон|dmg/i.test(s.label));
      statsRoot.innerHTML = card.stats
        .map((s, si) => {
          const accent = si === (accentIdx >= 0 ? accentIdx : 0) ? " class=\"is-accent\"" : "";
          return `<div${accent}><span>${String(s.label || "").toUpperCase()}</span><b>${s.value}</b></div>`;
        })
        .join("");
    }
    article.dataset.role = role || article.dataset.role || "";
    article.classList.toggle("is-dps", paint.cls === "is-dps");
    article.classList.toggle("is-mvp", i === 1 && win);
  });
  const bg = document.querySelector("#viewPveVictory .pve-vic-bg, #viewPveVictory .mf-vic__bg img");
  if (bg) {
    bg.setAttribute("src", `/stitch-assets/victory/hall-cel.webp?v=${STITCH_ASSET_V}`);
    bg.removeAttribute("data-mf-src");
  }
  bindPveVictory();
}

function bindPveVictory() {
  const root = $("viewPveVictory");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  const clearBattle = () => {
    state.battle = null;
    state.lastResult = null;
  };
  $("pveVicAgain")?.addEventListener("click", () => {
    clearBattle();
    state.battleMode = "pve";
    state.pveStage = "entrance";
    state.selectedStageId = pveStageId(state.pveChapter, "entrance");
    resetPveCarryAlive();
    openPveLoad();
  });
  $("pveVicHub")?.addEventListener("click", () => {
    clearBattle();
    state.battleMode = "";
    navigate("battle_hub", { primary: "combat" });
  });
  $("pveVicNext")?.addEventListener("click", () => {
    clearBattle();
    // After pitboss: back to Mythmir map — not the next fight/chapter load.
    state.battleMode = "pve";
    state.pveStage = "entrance";
    state.selectedStageId = pveStageId(state.pveChapter, "entrance");
    resetPveCarryAlive();
    navigate("yard", { primary: "combat" });
  });
  document.addEventListener("keydown", (ev) => {
    if (logicalViewId() !== "viewPveVictory") return;
    if (ev.target.closest?.("input, textarea")) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      $("pveVicNext")?.click();
    } else if (ev.code === "Escape") {
      ev.preventDefault();
      $("pveVicHub")?.click();
    } else if (ev.code === "KeyR") {
      ev.preventDefault();
      $("pveVicAgain")?.click();
    }
  });
}

function renderVictoryHall() {
  const mode = state.battleMode;
  const win = state.lastResult?.result === "p1_win";
  const turn = state.battle?.turn || state.battle?.round || 0;
  const copy = win
    ? {
        practice: ["Арена Сэнсэя · Триумф", "Славная победа!", "Награды за спарринг:"],
        pve: ["Мифмир · Триумф", "Славная победа!", "Трофеи похода:"],
        pvp: ["Арена · Триумф", "Славная победа!", "Трофеи арены:"],
      }[mode] || ["Бой · Триумф", "Славная победа!", "Награды:"]
    : {
        practice: ["Арена Сэнсэя · Итог", "Поражение в бою", "Поражение · без наград"],
        pve: ["Мифмир · Итог", "Поражение в бою", "Поражение · без наград"],
        pvp: ["Арена · Итог", "Поражение в бою", "Поражение · без наград"],
      }[mode] || ["Бой · Итог", "Поражение в бою", "Поражение · без наград"];
  if ($("vicKicker")) $("vicKicker").textContent = copy[0];
  if ($("vicTitle")) $("vicTitle").textContent = copy[1];
  if ($("vicLoot")) $("vicLoot").textContent = copy[2];
  if ($("vicRounds")) $("vicRounds").textContent = turn ? `Раундов: ${turn}` : "Раундов: —";
  if ($("vicTime")) {
    const sec = Math.max(48, Math.min(240, (turn || 3) * 28));
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    $("vicTime").textContent = `Время боя: ${mm}:${ss}`;
  }
  // Soft hide stub reward chips on defeat (form stays; numbers are win-only chrome).
  const footLoot = $("vicLoot")?.parentElement?.nextElementSibling;
  if (footLoot) footLoot.classList.toggle("hidden", !win);
  // Defeat defaults to winner squad (dummies); win defaults to cats. Toggle still swaps.
  const winners = win ? "cats" : "dummies";
  renderVictorySlots(winners);
  bindVictoryHall();
}

function bindVictoryHall() {
  const root = $("viewVictoryHall");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.addEventListener("click", (ev) => {
    const squadBtn = ev.target.closest("button[data-vic-squad], .vic-squad-btn[data-vic-squad]");
    if (squadBtn && root.contains(squadBtn)) {
      ev.preventDefault();
      ev.stopPropagation();
      renderVictorySlots(squadBtn.getAttribute("data-vic-squad") || "cats");
      return;
    }
    const actBtn = ev.target.closest("[data-win]");
    const act = actBtn?.getAttribute("data-win");
    if (!act || !root.contains(actBtn)) return;
    ev.preventDefault();
    ev.stopPropagation();
    const mode = state.battleMode;
    const battleId = state.battle?.battleId || state.lastResult?.battleId || "";
    if (act === "log") {
      toast(battleId ? `Бой ${battleId}` : "Лог боя на сервере");
      return;
    }
    if (act === "again") {
      state.battle = null;
      state.lastResult = null;
      if (mode === "practice") {
        state.battleMode = "practice";
        Promise.resolve(startPractice(false)).then(() => {
          if (!state.battle) renderAll();
        });
        return;
      }
      state.battleMode = "";
      if (mode === "pvp") pvpStart();
      else startYard(false);
      return;
    }
    state.battle = null;
    state.lastResult = null;
    state.battleMode = "";
    // Practice: dojo + next-fight both return to the training hall (no T2 bots yet).
    if (act === "dojo" || (act === "hub" && mode === "practice")) {
      navigate("practice");
      return;
    }
    if (act === "dojo") {
      navigate(mode === "pve" ? "yard" : "battle_hub");
      return;
    }
    navigate("battle_hub");
  });
  document.addEventListener("keydown", (ev) => {
    if (root.classList.contains("hidden")) return;
    if (ev.target.closest("input, textarea")) return;
    if (ev.code === "KeyR") {
      ev.preventDefault();
      root.querySelector('[data-win="again"]')?.click();
      return;
    }
    if (ev.code === "Escape") {
      ev.preventDefault();
      root.querySelector('[data-win="dojo"]')?.click();
      return;
    }
    if (ev.code === "Space") {
      ev.preventDefault();
      root.querySelector('[data-win="hub"]')?.click();
    }
  });
}

function ruWins(n) {
  const k = n % 100;
  const d = n % 10;
  const word = k >= 11 && k <= 14 ? "побед" : d === 1 ? "победа" : d >= 2 && d <= 4 ? "победы" : "побед";
  return `${n} ${word}`;
}

function renderPvpVictory() {
  const win = pvpIWon(state.lastResult || state.battle);
  const turn = state.battle?.turn || state.battle?.round || 0;
  const streak = state.progress.pvpWins || 0;
  const root = $("viewPvpVictory");
  const titleEl = $("colTitle") || root?.querySelector("h1");
  if (titleEl) titleEl.textContent = win ? "Славная победа в Колизее!" : "Поражение в бою";
  if ($("colStreak")) {
    $("colStreak").textContent = win
      ? `Серия: ${ruWins(Math.max(1, streak))}`
      : `Соперник: ${state.pvpOpponentName || "Свора гладиаторов"}`;
  }
  if ($("colLead")) {
    const when = turn ? ` за ${ruRounds(turn)}` : "";
    $("colLead").textContent = win
      ? `Арена рукоплещет отряду Хранителя${when}.`
      : `Поражение${when}. На форме — команда победителя.`;
  }
  const list = root?.querySelector(".col-cats, #colVicSlots, .mf-vic__squad");
  if (list) {
    const squad = win
      ? victorySideTemplateIds(0) || pvpSquadIds()
      : victoryFoeTemplateIds(state.pvpOpponentTeam) || [];
    const visual = PRACTICE_VISUAL_LANES.map((i) => squad[i]).filter(Boolean);
    const lanes = ["ТЫЛ", "ЦЕНТР", "АВАНГАРД"];
    list.innerHTML = visual
      .map((tid, idx) => {
        const hero = practiceHeroByTemplate(tid);
        const role = hero?.role || starterMeta(tid).role;
        const name = hero?.name || catSheetName({ templateId: tid });
        const art =
          catHeroBattleArt(tid) ||
          catHeroArt(tid) ||
          "/stitch-assets/cat-heroes/battle/fighter-fire.webp?v=cel14";
        const mvp = idx === 1;
        const roleRu = hero?.roleRu || CAT_ROLE_RU[role] || role;
        return `<li class="mf-vic-card${mvp ? " is-mvp" : ""}" data-vic-tid="${tid}">
${mvp ? `<div class="mf-vic-mvp">MVP</div>` : ""}
<div class="mf-vic-card__thumb"><img alt="" src="${art}" class="mf-battle-cutout"/><b>${name}</b></div>
<div class="mf-vic-card__body">
<div class="mf-vic-card__top"><strong>${lanes[idx] || "СЛОТ"}</strong><em>${roleRu}</em></div>
<div class="mf-vic-card__stats">
<div><span>РОЛЬ</span><b>${roleRu}</b></div>
<div><span>ИТОГ</span><b>${win ? "Победа" : "Победа врага"}</b></div>
<div><span>ХОДЫ</span><b>${turn || "—"}</b></div>
</div>
</div>
</li>`;
      })
      .join("");
  }
  bindPvpVictory();
}

function bindPvpVictory() {
  const root = $("viewPvpVictory");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.addEventListener(
    "click",
    (ev) => {
      const act = ev.target.closest("[data-col]")?.getAttribute("data-col");
      if (!act) return;
      ev.preventDefault();
      ev.stopPropagation();
      const battleId = state.battle?.battleId || state.lastResult?.battleId || "";
      if (act === "log") {
        toast(battleId ? `Бой ${battleId}` : "Лог боя на сервере");
        return;
      }
      if (act === "cards") {
        const cards = state.battle?.hand || [];
        toast(cards.length ? cards.map((c) => t(c.name_key, c.cardId)).join(" · ") : "Карты этого боя уже сыграны");
        return;
      }
      state.battle = null;
      state.lastResult = null;
      state.battleMode = "";
      state.pvpOpponentTeam = null;
      state.pvpLiveHuman = false;
      state.pvpMatchId = "";
      stopPvpLivePoll();
      if (act === "again") {
        navigate("pvp", { primary: "combat" });
        window.setTimeout(() => startPvpSearch(), 80);
        return;
      }
      navigate("pvp", { primary: "combat" });
    },
    true,
  );
  document.addEventListener("keydown", (ev) => {
    if (logicalViewId() !== "viewPvpVictory") return;
    if (ev.target.closest("input, textarea")) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      root.querySelector('[data-col="again"]')?.click();
    } else if (ev.code === "Escape") {
      ev.preventDefault();
      root.querySelector('[data-col="lobby"]')?.click();
    } else if (ev.code === "KeyR") {
      ev.preventDefault();
      const cards = state.battle?.hand || [];
      toast(cards.length ? cards.map((c) => t(c.name_key, c.cardId)).join(" · ") : "Карты этого боя уже сыграны");
    }
  });
}

/** Painted `#viewResultWin` chrome — dungeon/raid victory (Stitch result_win). */
function paintResultWinForm() {
  const root = $("viewResultWin");
  if (!root || root.querySelector("[data-purpose='wireframe']")) return;
  const mode = state.battleMode;
  const turn = state.battle?.turn || state.battle?.round || state.lastResult?.turn || 6;
  const sec = Math.max(48, Math.min(360, (turn || 6) * 28));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  const dung = typeof dungeonById === "function" ? dungeonById() : null;
  const raid = typeof raidDef === "function" ? raidDef() : null;
  const setText = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  if (mode === "dungeon") {
    setText("rwTitle", "Славная победа в данже!");
    setText("rwCrumbMode", dung?.title_ru || "Рунические склепы");
    setText("rwBoss", dung?.boss_ru || dung?.title_ru || "Босс склепа");
    setText("rwXp", "+1,200 XP");
  } else if (mode === "boss") {
    const ui = RAID_BOSS_UI[raid?.raidId] || RAID_BOSS_UI.myaurra;
    setText("rwTitle", "Славная Победа Легиона!");
    setText("rwCrumbMode", raid?.title_ru || "Рейд Легиона 12");
    setText("rwBoss", raid?.title_ru || ui?.place_ru || "Пит-босс");
    setText("rwXp", "+4,850 XP");
  } else {
    setText("rwTitle", "Славная победа!");
    setText("rwCrumbMode", "Итог боя");
    setText("rwBoss", "Противник");
    setText("rwXp", "+850 XP");
  }
  setText("rwRounds", `${turn} раундов`);
  setText("rwTime", `${mm}:${ss}`);

  // Prefer legion roster arts/names when present; for dungeon paint player's 3 cats into first wing.
  const roster =
    mode === "boss" && Array.isArray(state.raidLegion) && state.raidLegion.some((s) => s?.filled)
      ? [...state.raidLegion].filter((s) => s?.filled).sort((a, b) => a.row - b.row || a.col - b.col)
      : null;
  if (roster?.length) {
    // Visual wings: front→rear = row 0→3 (matches Stitch I…IV).
    const byWing = [0, 1, 2, 3].flatMap((row) => roster.filter((s) => s.row === row).slice(0, 3));
    byWing.forEach((slot, i) => {
      const img = root.querySelector(`img[data-rw-slot="${i}"]`);
      const nameEl = root.querySelector(`[data-rw-name="${i}"]`);
      const tid = slot.templateId;
      const art = (tid && typeof catHeroArt === "function" && catHeroArt(tid)) || "";
      if (img && art) {
        img.src = art;
        img.setAttribute("data-rw-tid", tid);
      }
      if (nameEl) {
        const hero = typeof practiceHeroByTemplate === "function" ? practiceHeroByTemplate(tid) : null;
        nameEl.textContent = hero?.name || slot.name_ru || tid || nameEl.textContent;
      }
    });
  } else if (mode === "dungeon") {
    const squad =
      (typeof victorySideTemplateIds === "function" && victorySideTemplateIds(0)) ||
      (typeof dungeonVisualCats === "function" && dungeonVisualCats().filter(Boolean)) ||
      [];
    squad.slice(0, 3).forEach((tid, i) => {
      const img = root.querySelector(`img[data-rw-slot="${i}"]`);
      const nameEl = root.querySelector(`[data-rw-name="${i}"]`);
      const art = (tid && typeof catHeroArt === "function" && catHeroArt(tid)) || "";
      if (img && art) {
        img.src = art;
        img.setAttribute("data-rw-tid", tid);
      }
      if (nameEl) {
        const hero = typeof practiceHeroByTemplate === "function" ? practiceHeroByTemplate(tid) : null;
        nameEl.textContent = hero?.name || tid || nameEl.textContent;
      }
    });
  }
  const retrySpan = root.querySelector("#rwBtnRetry span:not(.material-symbols-outlined)");
  if (retrySpan) {
    retrySpan.textContent =
      mode === "dungeon" ? "Повторить данж" : mode === "boss" ? "Повторить рейд" : "Повторить";
  }
}

function renderResult() {
  const r = state.lastResult;
  const win = r?.result === "p1_win";
  const modeRu =
    {
      practice: "Тренировка",
      pve: "Мифмир",
      pvp: "PvP арена",
      boss: "Рейд",
      dungeon: "Данж",
    }[state.battleMode] ||
    state.battleMode ||
    "бой";
  if ($("resultEyebrow")) $("resultEyebrow").textContent = t("result.eyebrow", "Итог боя");
  if ($("resultTitle")) {
    $("resultTitle").textContent = win
      ? t("result.win", "Блестящая победа!")
      : t("result.lose", "Поражение в бою");
  }
  if ($("resultLead")) $("resultLead").textContent = `${r?.battleId || "?"} · ${r?.result || "?"} · ${modeRu}`;
  if (!win) {
    const dung = typeof dungeonById === "function" ? dungeonById() : null;
    const raid = typeof raidDef === "function" ? raidDef() : null;
    const loseEyebrow = $("resultLoseEyebrow");
    const loseTitle = $("resultLoseTitle");
    const loseLead = $("resultLoseLead");
    if (loseEyebrow) {
      loseEyebrow.textContent =
        state.battleMode === "dungeon"
          ? `Данж · ${dung?.title_ru || "Подземелье"} · поражение`
          : state.battleMode === "boss"
            ? `Рейд · ${raid?.title_ru || "Легион 12"} · поражение`
            : "Итог боя · поражение";
    }
    if (loseTitle) {
      loseTitle.textContent =
        state.battleMode === "dungeon"
          ? "Поражение в данже"
          : state.battleMode === "boss"
            ? "Поражение легиона"
            : "Поражение в бою";
    }
    if (loseLead) {
      loseLead.textContent =
        state.battleMode === "pvp"
          ? `Арена: поражение против «${state.pvpOpponentName || "соперника"}». Вернись в лобби или сразу начни новый поиск.`
          : state.battleMode === "dungeon"
            ? `«${dung?.boss_ru || dung?.title_ru || "Склеп"}» удержал проход. Пересобери команду, зайди в таверну за молоком и попробуй снова.`
            : state.battleMode === "boss"
              ? `«${raid?.title_ru || "Пит-босс"}» отбросил легион. Проверь баланс 3T/3S/6DPS, зайди в таверну и повтори штурм.`
              : `${modeRu}: поражение. Пересобери строй, зайди в таверну за молоком и попробуй снова.`;
    }
  }
  const pvpLobbyBtn = document.querySelector('#viewResultLose [data-hud-action="result-pvp-lobby"]');
  if (pvpLobbyBtn) pvpLobbyBtn.hidden = state.battleMode !== "pvp";
  const loseFormBtn = document.querySelector('#viewResultLose [data-hud-action="result-formation"]');
  if (loseFormBtn) {
    loseFormBtn.textContent =
      state.battleMode === "dungeon" || state.battleMode === "boss" ? "Коллекция" : "Расстановка";
  }
  if (win) paintResultWinForm();
  // Wire painted win / lose CTAs once (scoped — avoid double-binding whole document).
  const roots = [$("viewResultWin"), $("viewResultLose")].filter(Boolean);
  for (const root of roots) {
    root.querySelectorAll("[data-hud-action]").forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-hud-action");
        const mode = state.battleMode;
        if (act === "result-stats") {
          toast("Статистика DPS/HPS — скоро (серверный лог боя)");
          return;
        }
        state.battle = null;
        state.lastResult = null;
        if (act === "result-retry") {
          if (mode === "pvp") {
            state.battleMode = "";
            state.pvpOpponentTeam = null;
            navigate("pvp", { primary: "combat" });
            window.setTimeout(() => startPvpSearch(), 80);
          } else if (mode === "practice") startPractice(false);
          else if (mode === "dungeon") {
            state.battleMode = "dungeon";
            state.dungeonLobbyKind = "dungeon";
            navigate("boss_dungeon", { primary: "combat" });
          } else if (mode === "boss") {
            state.battleMode = "boss";
            state.dungeonLobbyKind = "raid";
            navigate("boss_dungeon", { primary: "combat" });
          } else startYard(false);
        } else if (act === "result-formation") {
          if (mode === "dungeon" || mode === "boss") {
            state.battleMode = "";
            navigate("collection", { primary: "character" });
          } else {
            navigate("formation");
          }
        } else if (act === "result-tavern") navigate("tavern");
        else if (act === "result-hub") {
          state.battleMode = "";
          navigate("hub");
        } else if (act === "result-yard") {
          state.battleMode = "";
          state.pvpOpponentTeam = null;
          navigate(mode === "pvp" ? "pvp" : mode === "practice" ? "practice" : "yard");
        } else if (act === "result-pvp-lobby") {
          state.battleMode = "";
          state.pvpOpponentTeam = null;
          navigate("pvp", { primary: "combat" });
        }
      });
    });
  }
  if (!$("viewResultWin")?.dataset.rwKeys) {
    const winRoot = $("viewResultWin");
    if (winRoot) winRoot.dataset.rwKeys = "1";
    document.addEventListener("keydown", (ev) => {
      const view = logicalViewId();
      if (view !== "viewResultWin" && view !== "viewResultLose") return;
      if (ev.target.closest?.("input, textarea")) return;
      if (view === "viewResultWin") {
        if (ev.code === "Space") {
          ev.preventDefault();
          $("rwBtnHub")?.click();
        } else if (ev.code === "KeyR") {
          ev.preventDefault();
          $("rwBtnRetry")?.click();
        } else if (ev.code === "Tab") {
          ev.preventDefault();
          $("rwBtnStats")?.click();
        }
      } else {
        if (ev.code === "KeyR") {
          ev.preventDefault();
          document.querySelector('#viewResultLose [data-hud-action="result-retry"]')?.click();
        } else if (ev.code === "Escape" || ev.code === "Space") {
          ev.preventDefault();
          document.querySelector('#viewResultLose [data-hud-action="result-hub"]')?.click();
        }
      }
    });
  }
}

function cleansedByUnitFromEvents(events) {
  const map = {};
  for (const ev of events || []) {
    if (ev.kind !== "status" || ev.statusOp !== "clear" || !ev.targetId || !ev.status) continue;
    (map[ev.targetId] ||= []).push(ev.status);
  }
  return map;
}

/** Cleanse «−» flash: play once per event batch, then drop (do not linger until next action). */
const CLEANSE_FLASH_MS = 1300;
const _cleanseFlash = { sig: "", byUnit: {}, shownAt: 0, timer: 0 };

function activeCleanseFlashes(events, battleKey = "") {
  const map = cleansedByUnitFromEvents(events);
  const ids = Object.keys(map);
  if (!ids.length) return {};
  const sig = `${battleKey}|${ids
    .sort()
    .map((id) => `${id}:${(map[id] || []).join(",")}`)
    .join(";")}`;
  const now = Date.now();
  if (sig !== _cleanseFlash.sig) {
    _cleanseFlash.sig = sig;
    _cleanseFlash.byUnit = map;
    _cleanseFlash.shownAt = now;
    clearTimeout(_cleanseFlash.timer);
    _cleanseFlash.timer = setTimeout(() => {
      if (_cleanseFlash.sig !== sig) return;
      _cleanseFlash.byUnit = {};
      if (!state.battle) return;
      if (state.battleMode === "pvp") renderPvpFight();
      else if (state.battleMode === "practice" || state.battleMode === "pve") renderPracticeFight();
    }, CLEANSE_FLASH_MS);
  }
  if (now - _cleanseFlash.shownAt >= CLEANSE_FLASH_MS) return {};
  return _cleanseFlash.byUnit;
}

function mountBattleGearDoll(root, u) {
  if (!root || !u) return;
  const face = root.classList?.contains("mf-sprite-face")
    ? root
    : root.querySelector?.(".mf-sprite-face");
  if (!face) return;
  // Gear-set PNGs still ship with tavern plates; overlaying them on RGBA cutouts
  // recreates opaque square "backgrounds" on the live board. Skip until true cutouts.
  const stale = face.querySelector(":scope > .gear-doll");
  if (stale) stale.remove();
  void u;
}

function unitCard(u, side) {
  const d = document.createElement("div");
  d.className = `unit ${side}${u.alive ? "" : " dead mf-unit-dead"} mf-battle-unit--cutout`;
  const icons = statusIconsHtml(unitStatusList(u));
  const art = battleUnitArt(u);
  const roleRu = CAT_ROLE_RU[u.role] || u.role || "";
  const elRu = CAT_ELEMENT_RU[u.element] || u.element || "";
  const desiredFace = desiredSpriteFace(u);
  const tidArt = unitTemplateId(u);
  const artFallback = (PRACTICE_DUMMY_ART_FALLBACKS[tidArt] || [])[0] || art;
  const cutout = art
    ? spriteFaceHtml(
        `<img alt="" class="mf-battle-cutout${u.alive ? "" : " mf-unit-dim"}" src="${art}" onerror="this.onerror=null;this.src='${artFallback}'"/>`,
        { artSrc: art, desiredFace }
      )
    : "";
  const rest = unitFatalityLabel(u);
  const name = catSheetName({ templateId: tidArt, catId: u.id }) || roleRu || tidArt;
  d.innerHTML = `
    <figure class="mf-unit-frame">${cutout}<div class="mf-status-row">${icons}</div><div class="mf-fatality" ${u.alive ? "hidden" : ""}><span>${rest}</span></div></figure>
    <div class="meta">${roleRu}${elRu ? ` · ${elRu}` : ""} · L${u.lane}</div>
    ${unitVitalsFooterHtml(u, { name })}
  `;
  d.classList.toggle("is-stunned", !!(u.alive && (u.statuses || []).some((s) => s.id === "stun" || s.id === "sleep")));
  // MF-152: idle/aura + hit FX target via data-unit-id (same kits as cats by role).
  decorateBattleUnitIdle(d, u, u.lane ?? 0);
  mountBattleGearDoll(d, u);
  return d;
}

/** Card effect catalog — tooltips + home-deck live bottom overlay (D-078; D-038 superseded). */
let cardEffectCatalog = {};

async function bootCardEffects() {
  try {
    const res = await fetch("/data/card-effects.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`card-effects ${res.status}`);
    cardEffectCatalog = (await res.json()) || {};
  } catch (err) {
    console.warn("card-effects catalog", err);
    cardEffectCatalog = {};
  }
  // warmSecondary finishes after first home paint — refresh live desc (D-078).
  const home = $("viewHome");
  if (home && !home.classList.contains("hidden")) {
    const cat = typeof homeActiveCat === "function" ? homeActiveCat() : null;
    if (cat) {
      renderHomeDeck(cat);
      if (typeof syncAxieHomeShell === "function") syncAxieHomeShell(cat);
    }
  }
}

function cardEffectDef(cardId) {
  if (!cardId) return null;
  return cardEffectCatalog[cardId] || cardEffectCatalog[`card_${String(cardId).replace(/^card_/, "")}`] || null;
}

function escapeCardHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function attackCardTooltip(cardId, title, cost) {
  const def = cardEffectDef(cardId);
  const effect = def?.effect_ru ? ` · ${def.effect_ru}` : "";
  return `${title} · ${cost} AP${effect}`;
}

/** Attack-card art — elven 18 heroes (role-element) under stitch-assets. */
const ATTACK_CARD_ART_FOLDER = {
  shop_tank_fire: "tank-fire",
  shop_tank_water: "tank-water",
  shop_tank_wind: "tank-wind",
  shop_fighter_fire: "fighter-fire",
  shop_fighter_water: "fighter-water",
  shop_fighter_wind: "fighter-wind",
  shop_assassin_fire: "assassin-fire",
  shop_assassin_water: "assassin-water",
  shop_assassin_wind: "assassin-wind",
  shop_ranger_fire: "ranger-fire",
  shop_ranger_water: "ranger-water",
  shop_ranger_wind: "ranger-wind",
  shop_mage_fire: "mage-fire",
  shop_mage_water: "mage-water",
  shop_mage_wind: "mage-wind",
  shop_support_fire: "support-fire",
  shop_support_water: "support-water",
  shop_support_wind: "support-wind",
};

/** N=6 part order — FULL-SPEC §2.3 (eyes/ears + 4 actives). */
const DECK_PARTS = ["eyes", "ears", "muzzle", "headwear", "back", "tail"];
const STARTER_DECK_TEMPLATE = {
  starter_tank_stone: "shop_tank_fire",
  starter_fighter_fire: "shop_fighter_fire",
  starter_support_water: "shop_support_water",
};
/** cost≠1 overrides from content/cards (default 1). Art gem = playable cost. */
const ATTACK_CARD_COST2 = new Set([
  "card_shop_assassin_water_back",
  "card_shop_assassin_wind_back",
  "card_shop_fighter_fire_back",
  "card_shop_fighter_water_muzzle",
  "card_shop_fighter_wind_back",
  "card_shop_mage_fire_back",
  "card_shop_mage_fire_muzzle",
  "card_shop_mage_water_back",
  "card_shop_mage_water_eyes",
  "card_shop_mage_wind_back",
  "card_shop_ranger_water_back",
  "card_shop_ranger_water_muzzle",
  "card_shop_support_fire_back",
  "card_shop_support_water_back",
  "card_shop_support_wind_back",
]);

function deckShopTemplate(templateId) {
  return STARTER_DECK_TEMPLATE[templateId] || templateId;
}

/** Unique N=6 attack cards for a cat template (no alt/dup stems). */
function heroDeckCards(templateId) {
  const shop = deckShopTemplate(templateId);
  if (!ATTACK_CARD_ART_FOLDER[shop]) return [];
  const seen = new Set();
  const out = [];
  for (const part of DECK_PARTS) {
    const stem = `${shop}_${part}`;
    const cardId = `card_${stem}`;
    if (seen.has(cardId)) continue;
    seen.add(cardId);
    out.push({
      cardId,
      part,
      stem,
      name_key: `card.${stem}`,
      cost: ATTACK_CARD_COST2.has(cardId) ? 2 : 1,
      art: attackCardArtUrl(cardId),
    });
  }
  return out;
}

function renderHomeDeck(cat) {
  const grid = $("homeDeckGrid");
  if (!grid || !cat) return;
  const name = catSheetName(cat);
  const nameEl = $("homeDeckHeroName");
  if (nameEl) nameEl.textContent = name;
  const cards = heroDeckCards(cat.templateId);
  const cycle = cards.reduce((s, c) => s + c.cost, 0);
  const costEl = $("homeDeckCycleCost");
  if (costEl) {
    costEl.innerHTML = `Стоимость цикла: <strong>${cycle || "—"} AP</strong> / ход`;
  }
  if (!cards.length) {
    grid.innerHTML = DECK_PARTS.map(
      () =>
        `<div class="group relative rounded-lg bg-surface-container-lowest/40 border border-dashed border-outline-variant/40 flex flex-col items-center justify-center text-outline-variant h-full min-h-0"><span class="material-symbols-outlined text-2xl">add</span><span class="text-[9px] font-label-sm mt-1">Пусто</span></div>`,
    ).join("");
    return;
  }
  if (!Object.keys(cardEffectCatalog).length) bootCardEffects();
  grid.innerHTML = cards
    .map((c) => {
      const title = t(c.name_key, c.stem);
      const def = cardEffectDef(c.cardId);
      const liveTitle = escapeCardHtml(def?.title_ru || title);
      const liveEffect = def?.effect_ru ? escapeCardHtml(def.effect_ru) : "";
      const tip = escapeCardHtml(attackCardTooltip(c.cardId, title, c.cost) + ` · ${c.part}`);
      if (c.art) {
        const live = `<div class="mf-atk-card__live" aria-hidden="true"><b class="mf-atk-card__live-title">${liveTitle}</b>${
          liveEffect ? `<span class="mf-atk-card__live-effect">${liveEffect}</span>` : ""
        }</div>`;
        return `<div class="group relative rounded-lg bg-surface-container-lowest border border-outline-variant/40 overflow-hidden shadow mf-atk-card mf-atk-card--art mf-atk-card--live-desc h-full min-h-0" title="${tip}"><img alt="${title}" class="w-full h-full" src="${c.art}"/>${live}</div>`;
      }
      const effect = liveEffect
        ? `<span class="text-[8px] text-on-surface-variant mt-0.5 leading-tight px-0.5">${liveEffect}</span>`
        : "";
      return `<div class="group relative rounded-lg bg-surface-container-lowest border border-outline-variant/40 flex flex-col items-center justify-center p-1 text-center h-full min-h-0" title="${tip}"><span class="text-[10px] font-label-sm text-on-surface">${liveTitle}</span><span class="text-[9px] text-on-surface-variant mt-1">${c.cost} AP · ${c.part}</span>${effect}</div>`;
    })
    .join("");
}

/** Extract cat templateId from battle unit id (`p1_0_shop_tank_fire`). */
function unitTemplateId(unitOrId) {
  const id = typeof unitOrId === "string" ? unitOrId : unitOrId?.id || "";
  const m = String(id).match(/^(?:p1|p2|bot)_\d+_(.+)$/);
  return m ? m[1] : id;
}

/** Practice lobby roster: data-hero → combat template + display meta. */
const PRACTICE_HEROES = {
  barsik: {
    templateId: "shop_tank_fire",
    name: "Барсик Щит-утёс",
    short: "Барсик",
    role: "tank",
    roleRu: "ТАНК",
    roleIcon: "shield",
    accent: "primary",
    lvl: 1,
    bm: 4820,
    hp: 50,
    shield: 8,
    dmg: 4,
  },
  titan: {
    templateId: "shop_tank_water",
    name: "Титан Пробой",
    short: "Титан",
    role: "tank",
    roleRu: "ТАНК",
    roleIcon: "shield",
    accent: "primary",
    lvl: 1,
    bm: 4680,
    hp: 48,
    shield: 6,
    dmg: 6,
  },
  ryzhik: {
    templateId: "shop_fighter_fire",
    name: "Рыжик Когти",
    short: "Рыжик",
    role: "fighter",
    roleRu: "БОЕЦ",
    roleIcon: "swords",
    accent: "tertiary",
    lvl: 1,
    bm: 5140,
    hp: 43,
    shield: 3,
    dmg: 8,
  },
  grom: {
    templateId: "shop_fighter_water",
    name: "Гром Клинок",
    short: "Гром",
    role: "fighter",
    roleRu: "БОЕЦ",
    roleIcon: "swords",
    accent: "tertiary",
    lvl: 1,
    bm: 5020,
    hp: 45,
    shield: 4,
    dmg: 10,
  },
  shadow: {
    templateId: "shop_assassin_fire",
    name: "Тень Скрытный",
    short: "Тень",
    role: "assassin",
    roleRu: "АССАСИН",
    roleIcon: "flash_on",
    accent: "primary",
    lvl: 1,
    bm: 4910,
    hp: 38,
    shield: 2,
    dmg: 8,
  },
  bagheera: {
    templateId: "shop_assassin_water",
    name: "Багира Тень",
    short: "Багира",
    role: "assassin",
    roleRu: "АССАСИН",
    roleIcon: "flash_on",
    accent: "primary",
    lvl: 1,
    bm: 4790,
    hp: 36,
    shield: 2,
    dmg: 8,
  },
  lynx: {
    templateId: "shop_ranger_fire",
    name: "Рыселап Лук",
    short: "Рыселап",
    role: "ranger",
    roleRu: "СТРЕЛОК",
    roleIcon: "adjust",
    accent: "secondary",
    lvl: 1,
    bm: 4850,
    hp: 35,
    shield: 2,
    dmg: 7,
  },
  leo: {
    templateId: "shop_ranger_water",
    name: "Лео Лучник",
    short: "Лео",
    role: "ranger",
    roleRu: "СТРЕЛОК",
    roleIcon: "adjust",
    accent: "secondary",
    lvl: 1,
    bm: 4960,
    hp: 37,
    shield: 2,
    dmg: 7,
  },
  ignius: {
    templateId: "shop_mage_fire",
    name: "Игниус Пламя",
    short: "Игниус",
    role: "mage",
    roleRu: "МАГ",
    roleIcon: "auto_fix_high",
    accent: "tertiary",
    lvl: 1,
    bm: 5300,
    hp: 30,
    shield: 2,
    dmg: 5,
  },
  frostia: {
    templateId: "shop_mage_water",
    name: "Фростия Лёд",
    short: "Фростия",
    role: "mage",
    roleRu: "МАГ",
    roleIcon: "auto_fix_high",
    accent: "secondary",
    lvl: 1,
    bm: 5120,
    hp: 29,
    shield: 3,
    dmg: 5,
  },
  murka: {
    templateId: "shop_support_water",
    name: "Мурка Родник",
    short: "Мурка",
    role: "support",
    roleRu: "САППОРТ",
    roleIcon: "healing",
    accent: "secondary",
    lvl: 1,
    bm: 4750,
    hp: 28,
    shield: 4,
    dmg: 2,
  },
  aurelia: {
    templateId: "shop_support_wind",
    name: "Аурелия Клирик",
    short: "Аурелия",
    role: "support",
    roleRu: "САППОРТ",
    roleIcon: "healing",
    accent: "primary",
    lvl: 1,
    bm: 4890,
    hp: 29,
    shield: 3,
    dmg: 3,
  },
  vortex: {
    templateId: "shop_tank_wind",
    name: "Щит-вихрь",
    short: "Вихрь",
    role: "tank",
    roleRu: "ТАНК",
    roleIcon: "shield",
    accent: "primary",
    lvl: 1,
    bm: 4760,
    hp: 50,
    shield: 7,
    dmg: 4,
  },
  gale: {
    templateId: "shop_fighter_wind",
    name: "Ветряной размах",
    short: "Размах",
    role: "fighter",
    roleRu: "БОЕЦ",
    roleIcon: "swords",
    accent: "tertiary",
    lvl: 1,
    bm: 5080,
    hp: 42,
    shield: 3,
    dmg: 8,
  },
  venom: {
    templateId: "shop_assassin_wind",
    name: "Ядовитый порыв",
    short: "Порыв",
    role: "assassin",
    roleRu: "АССАСИН",
    roleIcon: "flash_on",
    accent: "primary",
    lvl: 1,
    bm: 4860,
    hp: 37,
    shield: 2,
    dmg: 7,
  },
  squall: {
    templateId: "shop_ranger_wind",
    name: "Метка ветра",
    short: "Метка",
    role: "ranger",
    roleRu: "СТРЕЛОК",
    roleIcon: "adjust",
    accent: "secondary",
    lvl: 1,
    bm: 4920,
    hp: 35,
    shield: 2,
    dmg: 7,
  },
  storm: {
    templateId: "shop_mage_wind",
    name: "Цепной порыв",
    short: "Цепь",
    role: "mage",
    roleRu: "МАГ",
    roleIcon: "auto_fix_high",
    accent: "tertiary",
    lvl: 1,
    bm: 5210,
    hp: 30,
    shield: 2,
    dmg: 5,
  },
  ember: {
    templateId: "shop_support_fire",
    name: "Целительный жар",
    short: "Жар",
    role: "support",
    roleRu: "САППОРТ",
    roleIcon: "healing",
    accent: "secondary",
    lvl: 1,
    bm: 4710,
    hp: 28,
    shield: 3,
    dmg: 3,
  },
};

/** Dojo roster order: 6 roles × fire / water / wind. */
const DOJO_ROSTER_KEYS = [
  "barsik",
  "titan",
  "vortex",
  "ryzhik",
  "grom",
  "gale",
  "shadow",
  "bagheera",
  "venom",
  "lynx",
  "leo",
  "squall",
  "ignius",
  "frostia",
  "storm",
  "ember",
  "murka",
  "aurelia",
];

/**
 * Sim / CreatePvE: index 0 = front (авангард) … 2 = rear (тыл). FULL-SPEC §2.1.
 * Lobby + victory paint L→R: тыл · центр · авангард (танк справа). LOCKED D-034 — do not flip.
 */
const PRACTICE_LANE_LABEL = ["Авангард", "Центр", "Тыл"];
const PRACTICE_VISUAL_LANES = [2, 1, 0];
const PRACTICE_EMPTY_SLOT_META = [
  {
    accent: "secondary",
    icon: "auto_awesome",
    badge: "Тыл",
    tip: "Саппорт / маг / стрелок",
    tags: ["Саппорт", "Маг", "Стрелок"],
  },
  {
    accent: "tertiary",
    icon: "swords",
    badge: "Центр",
    tip: "Боец / ассасин / стрелок",
    tags: ["Боец", "Ассасин", "Стрелок"],
  },
  {
    accent: "primary",
    icon: "shield",
    badge: "Фронт",
    tip: "Танк / боец",
    tags: ["Танк", "Боец"],
  },
];

function practiceElementOf(hero) {
  const m = String(hero?.templateId || "").match(/_(fire|water|wind|grass|bolt|stone|ice)$/);
  return m ? m[1] : "";
}

const DOJO_FILTER_ROLES = [
  { id: "", label: "Все" },
  { id: "tank", label: "Танк" },
  { id: "fighter", label: "Боец" },
  { id: "assassin", label: "Асс." },
  { id: "ranger", label: "Лук" },
  { id: "mage", label: "Маг" },
  { id: "support", label: "Сап." },
];
const DOJO_FILTER_ELS = [
  { id: "", label: "·" },
  { id: "fire", label: "🔥" },
  { id: "water", label: "💧" },
  { id: "wind", label: "💨" },
];

function ensureDojoRosterFilters(root) {
  const box = root?.querySelector("#dojoRosterFilters");
  if (!box || box.dataset.ready === "1") return box;
  box.dataset.ready = "1";
  const mk = (group, items, active) =>
    items
      .map(
        (it) =>
          `<button type="button" class="dojo-filter-chip${active === it.id ? " is-on" : ""}" data-dojo-filter="${group}" data-filter-id="${it.id}" title="${it.label}">${it.label}</button>`
      )
      .join("");
  box.innerHTML = `${mk("role", DOJO_FILTER_ROLES, state.practiceFilterRole || "")}${mk("el", DOJO_FILTER_ELS, state.practiceFilterEl || "")}`;
  return box;
}

function applyDojoRosterFilter(root) {
  ensureDojoRosterFilters(root);
  const role = state.practiceFilterRole || "";
  const el = state.practiceFilterEl || "";
  let shown = 0;
  root.querySelectorAll("[data-hero]").forEach((card) => {
    const hero = practiceHeroByKey(card.getAttribute("data-hero"));
    if (!hero) {
      card.hidden = true;
      return;
    }
    card.dataset.role = hero.role || "";
    card.dataset.el = practiceElementOf(hero);
    card.classList.add("dojo-roster-card");
    const okRole = !role || hero.role === role;
    const okEl = !el || practiceElementOf(hero) === el;
    const show = okRole && okEl;
    card.hidden = !show;
    if (show) shown += 1;
  });
  const count = root.querySelector("#dojoRosterCount");
  if (count) count.textContent = String(shown);
  root.querySelectorAll("#dojoRosterFilters [data-dojo-filter]").forEach((btn) => {
    const group = btn.getAttribute("data-dojo-filter");
    const id = btn.getAttribute("data-filter-id") || "";
    const on = group === "role" ? id === (state.practiceFilterRole || "") : id === (state.practiceFilterEl || "");
    btn.classList.toggle("is-on", on);
  });
}

function practiceHeroByKey(key) {
  return PRACTICE_HEROES[key] || null;
}

function practiceHeroByTemplate(templateId) {
  return Object.values(PRACTICE_HEROES).find((h) => h.templateId === templateId) || null;
}

function practiceHeroKeyByTemplate(templateId) {
  return Object.keys(PRACTICE_HEROES).find((k) => PRACTICE_HEROES[k].templateId === templateId) || null;
}
const ATTACK_CARD_ART_ALIAS = {
  card_tank_stone_eyes: "shop_tank_fire_eyes",
  card_tank_stone_ears: "shop_tank_fire_ears",
  card_tank_stone_muzzle: "shop_tank_fire_muzzle",
  card_tank_stone_headwear: "shop_tank_fire_headwear",
  card_tank_stone_back: "shop_tank_fire_back",
  card_tank_stone_tail: "shop_tank_fire_tail",
  card_fighter_fire_eyes: "shop_fighter_fire_eyes",
  card_fighter_fire_ears: "shop_fighter_fire_ears",
  card_fighter_fire_muzzle: "shop_fighter_fire_muzzle",
  card_fighter_fire_headwear: "shop_fighter_fire_headwear",
  card_fighter_fire_back: "shop_fighter_fire_back",
  card_fighter_fire_tail: "shop_fighter_fire_tail",
  card_support_water_eyes: "shop_support_water_eyes",
  card_support_water_ears: "shop_support_water_ears",
  card_support_water_muzzle: "shop_support_water_muzzle",
  card_support_water_headwear: "shop_support_water_headwear",
  card_support_water_back: "shop_support_water_back",
  card_support_water_tail: "shop_support_water_tail",
};

/** Bust Amvera/browser max-age after in-place rebakes. */
const STITCH_ASSET_V = "cel31";

function attackCardArtUrl(cardId) {
  if (!cardId) return "";
  const raw = ATTACK_CARD_ART_ALIAS[cardId] || String(cardId).replace(/^card_/, "");
  // shop_tank_fire_muzzle → shop_tank_fire | muzzle
  let folderKey = "";
  let fileStem = raw;
  if (raw.startsWith("shop_")) {
    const m = raw.match(/^(shop_[a-z]+_[a-z]+)_(eyes|ears|muzzle|headwear|back|tail)$/);
    if (m) {
      folderKey = m[1];
      fileStem = raw;
    }
  }
  const folder = ATTACK_CARD_ART_FOLDER[folderKey];
  if (!folder) return "";
  return `/stitch-assets/attack-cards/${folder}/attack_${fileStem}.webp?v=${STITCH_ASSET_V}`;
}

function unitCrowdControlled(diff, unitId) {
  const u = (diff?.units || []).find((x) => x.id === unitId);
  if (!u?.alive) return true;
  return (u.statuses || []).some((s) => s.id === "stun" || s.id === "sleep");
}

/** Fan-hover: focus card enlarges; neighbors shrink and slide away (practice / PvP / wire). */
function bindBattleHandHover() {
  if (window.__mfHandHoverBound) return;
  window.__mfHandHoverBound = true;
  const handSel =
    ".mf-attack-hand, .pv-hand, #viewPracticeFight #pfHand, #viewBattle #hand.mythfel-hand";
  const cardSel = ".mf-atk-card, .pf-card";
  const clear = (hand) => {
    if (!hand) return;
    hand.classList.remove("mf-hand--fan");
    for (const el of hand.querySelectorAll(cardSel)) {
      el.classList.remove("mf-hand-card--focus", "mf-hand-card--away");
      el.style.removeProperty("--mf-hand-push");
    }
  };
  const apply = (hand, focus) => {
    const cards = [...hand.querySelectorAll(cardSel)].filter(
      (el) => el.parentElement === hand || el.closest(handSel) === hand,
    );
    if (!cards.length) return;
    const fi = cards.indexOf(focus);
    if (fi < 0) return;
    hand.classList.add("mf-hand--fan");
    for (let i = 0; i < cards.length; i++) {
      const el = cards[i];
      el.classList.remove("mf-hand-card--focus", "mf-hand-card--away");
      el.style.removeProperty("--mf-hand-push");
      if (i === fi) {
        el.classList.add("mf-hand-card--focus");
        continue;
      }
      const d = i - fi;
      el.classList.add("mf-hand-card--away");
      // Push neighbors outward; farther cards move a bit more.
      const push = Math.sign(d) * (0.35 + Math.min(2, Math.abs(d)) * 0.28);
      el.style.setProperty("--mf-hand-push", `${push}rem`);
    }
  };
  document.addEventListener(
    "pointerover",
    (ev) => {
      if (ev.pointerType === "touch") return;
      const card = ev.target?.closest?.(cardSel);
      if (!card) return;
      const hand = card.closest(handSel);
      if (!hand) return;
      apply(hand, card);
    },
    true,
  );
  document.addEventListener(
    "pointerout",
    (ev) => {
      const hand = ev.target?.closest?.(handSel);
      if (!hand) return;
      const to = ev.relatedTarget;
      if (to && hand.contains(to)) {
        const next = to.closest?.(cardSel);
        if (next && hand.contains(next)) {
          apply(hand, next);
          return;
        }
        if (hand.contains(to)) return;
      }
      clear(hand);
    },
    true,
  );
}
bindBattleHandHover();
/** D-053 · stable key for a hand card while the player turn has not committed yet. */
function handSelKey(c) {
  return `${c.unitId}|${c.handIndex}|${c.cardId}`;
}

function clearHandSelection() {
  state.handSelection = [];
}

/** Drop stale picks when hand/turn/side changes; clear entirely off the player turn. */
function pruneHandSelection(diff) {
  if (!Array.isArray(state.handSelection)) state.handSelection = [];
  if (!diff || diff.result || diff.active !== 0) {
    state.handSelection = [];
    return;
  }
  const hand = diff.hand || [];
  state.handSelection = state.handSelection.filter((sel) =>
    hand.some(
      (c) =>
        c.unitId === sel.unitId &&
        c.handIndex === sel.handIndex &&
        c.cardId === sel.cardId,
    ),
  );
}

function handSelectionReservedAp() {
  return (state.handSelection || []).reduce((n, s) => n + (Number(s.cost) || 0), 0);
}

function isHandCardSelected(c) {
  const key = handSelKey(c);
  return (state.handSelection || []).some((s) => handSelKey(s) === key);
}

function handSelectionCommitLabel(ru = state.locale === "ru") {
  const n = (state.handSelection || []).length;
  const ap = handSelectionReservedAp();
  return ru ? `ВЫБРАНО: ${n} · ${ap} AP` : `SELECTED: ${n} · ${ap} AP`;
}

/** Tap toggles selection; cards stay in hand until ЗАВЕРШИТЬ ХОД (D-053). */
function toggleHandCardSelection(c, diff) {
  if (!diff || diff.result || diff.active !== 0) return;
  if (state.actionBusy || state.oppThrowPlaying || state.turnCommitPlaying) return;
  if (state.pvpAutoBattle) return;
  if (!c?.playable || unitCrowdControlled(diff, c.unitId)) return;
  if (!Array.isArray(state.handSelection)) state.handSelection = [];
  const key = handSelKey(c);
  const idx = state.handSelection.findIndex((s) => handSelKey(s) === key);
  if (idx >= 0) {
    state.handSelection.splice(idx, 1);
  } else {
    const energy = diff.p1?.energy ?? 0;
    const cost = Number(c.cost) || 0;
    if (handSelectionReservedAp() + cost > energy) {
      toast(state.locale === "ru" ? "Не хватает AP" : "Not enough AP");
      return;
    }
    state.handSelection.push({
      unitId: c.unitId,
      handIndex: c.handIndex,
      cardId: c.cardId,
      cost,
    });
  }
  try {
    renderPracticeFight();
    renderPvpFight();
    renderRaidBattleStub();
    renderBattle();
  } catch {
    /* ignore */
  }
}

function resolveQueuedHandCard(sel) {
  const hand = state.battle?.hand || [];
  const exact = hand.find(
    (c) =>
      c.unitId === sel.unitId &&
      c.handIndex === sel.handIndex &&
      c.cardId === sel.cardId,
  );
  if (exact) return exact;
  // Indices shift after earlier plays in the same commit — match unit + cardId.
  return hand.find((c) => c.unitId === sel.unitId && c.cardId === sel.cardId) || null;
}

/**
 * D-053 · play selected cards in order (server playCard + FX), then endTurn.
 * Enemy turn timer / opp throw start after endTurn as before.
 */
async function commitHandSelectionAndEndTurn() {
  if (state.actionBusy || state.oppThrowPlaying || state.turnCommitPlaying) return;
  const seat = pvpMySeat();
  if (!state.battle?.canEndTurn || state.battle?.result || (state.battle?.active | 0) !== seat) {
    return;
  }
  const queue = [...(state.handSelection || [])];
  clearHandSelection();
  state.selectedKeep = null;
  state.endTurnArmed = false;
  state.turnCommitPlaying = true;
  clearBattleTurnTimer();
  let endTurnApplied = false;
  try {
    for (const sel of queue) {
      if (!state.battle || state.battle.result || (state.battle.active | 0) !== seat) break;
      const c = resolveQueuedHandCard(sel);
      if (!c || c.playable === false) continue;
      if (unitCrowdControlled(state.battle, c.unitId)) continue;
      await submitAction({
        kind: "playCard",
        unitId: c.unitId,
        handIndex: c.handIndex,
        targetId: "",
      });
      // Let hit/heal floats show between selected cards.
      await new Promise((r) => setTimeout(r, 420));
    }
    // Drop commit lock before endTurn: enemy phase is gated by actionBusy /
    // oppThrowPlaying. If turnCommitPlaying stays true through submitAction's
    // final paint, hand keeps disabled+is-busy-wait on the next player turn
    // (D-053; #231 re-render alone was easy to miss / race).
    state.turnCommitPlaying = false;
    if (
      state.battle &&
      !state.battle.result &&
      (state.battle.active | 0) === seat &&
      state.battle.canEndTurn
    ) {
      await submitAction({ kind: "endTurn" });
      endTurnApplied = true;
    }
  } finally {
    state.turnCommitPlaying = false;
    // Only repaint the active view if endTurn did not already trigger applyDiff -> renderAll.
    // Repainting all views here previously destroyed PvP/viewBattle DOM nodes mid-FX and
    // populated hidden #viewPracticeFight slots with stale unit IDs.
    if (state.battle && !endTurnApplied) {
      const vid = logicalViewId();
      try {
        if (vid === "viewPracticeFight") renderPracticeFight();
        else if (vid === "viewPvpFight") renderPvpFight();
        else if (vid === "viewRaidBattle") renderRaidBattleStub();
        else if (vid === "viewBattle") renderBattle();
      } catch {
        /* ignore */
      }
    }
  }
}

/** Portrait attack-card button for practice / PvP / wire battle hands. */
function makeAttackHandButton(c, diff, classNames = "mf-atk-card") {
  const b = document.createElement("button");
  b.type = "button";
  const art = attackCardArtUrl(c.cardId);
  const title = t(c.name_key, c.cardId);
  const cost = c.cost ?? "?";
  const cc = unitCrowdControlled(diff, c.unitId);
  const busy =
    !!state.oppThrowPlaying ||
    !!state.actionBusy ||
    !!state.pvpAutoBattle ||
    !!state.turnCommitPlaying;
  const selected = isHandCardSelected(c);
  b.className = art
    ? `${classNames} mf-atk-card--art pf-card pf-card-art`
    : `${classNames} mf-atk-card--text pf-card`;
  if (cc) b.classList.add("mf-atk-card--stunned");
  if (busy) b.classList.add("is-busy-wait");
  if (selected) b.classList.add("is-selected");
  b.disabled =
    !c.playable || cc || !!diff.result || (diff.active | 0) !== pvpMySeat() || busy;
  b.dataset.cardId = c.cardId || "";
  b.dataset.targetRule = c.targetRule || "";
  b.dataset.handIndex = String(c.handIndex ?? "");
  b.dataset.unitId = c.unitId || "";
  b.setAttribute("aria-pressed", selected ? "true" : "false");
  b.title = cc
    ? `${title} · стан/сон — пропуск хода`
    : selected
      ? `${attackCardTooltip(c.cardId, title, cost)} · выбрана`
      : attackCardTooltip(c.cardId, title, cost);
  const def = cardEffectDef(c.cardId);
  const liveTitle = escapeCardHtml(def?.title_ru || title);
  const liveEffect = def?.effect_ru ? escapeCardHtml(def.effect_ru) : "";
  if (art) {
    // New-style illust plates (no baked chrome) — live bottom desc (D-078).
    b.classList.add("mf-atk-card--live-desc");
    const live = `<div class="mf-atk-card__live" aria-hidden="true"><b class="mf-atk-card__live-title">${liveTitle}</b>${
      liveEffect ? `<span class="mf-atk-card__live-effect">${liveEffect}</span>` : ""
    }</div>`;
    b.innerHTML = `<img alt="${title}" src="${art}" draggable="false"/>${live}<b class="mf-atk-card__meta">${title}</b><span class="mf-atk-card__sub">${cost} AP</span>`;
    const img = b.querySelector("img");
    img?.addEventListener("error", () => {
      // Missing/broken plate → text card instead of empty black tile.
      b.classList.remove("mf-atk-card--art", "pf-card-art", "mf-atk-card--live-desc");
      b.classList.add("mf-atk-card--text");
      img.remove();
      const effect = liveEffect ? `<span class="mf-atk-card__sub">${liveEffect}</span>` : "";
      b.innerHTML = `<b class="mf-atk-card__meta">${liveTitle}</b><span class="mf-atk-card__sub">${cost} AP</span>${effect}`;
    });
  } else {
    const effect = liveEffect ? `<span class="mf-atk-card__sub">${liveEffect}</span>` : "";
    b.innerHTML = `<b class="mf-atk-card__meta">${liveTitle}</b><span class="mf-atk-card__sub">${cost} AP</span>${effect}`;
  }

  b.addEventListener("click", () => {
    if (b.disabled) return;
    const live = state.battle;
    if (state.selectedKeep?.mode) {
      state.selectedKeep = null;
      submitAction({ kind: "keep", unitId: c.unitId, handIndex: c.handIndex });
      return;
    }
    // D-053: select/deselect — play happens on ЗАВЕРШИТЬ ХОД (server still SoT).
    // Use live battle state (not the render-time diff closure).
    toggleHandCardSelection(c, live);
  });
  return b;
}

/** Shared attack-card reverse used for opponent discard throw (all modes). */
const OPP_CARD_BACK_URL = `/stitch-assets/attack-cards/card-back.webp?v=${STITCH_ASSET_V}`;
const OPP_THROW_COUNT = 6;
let oppThrowToken = 0;
let oppThrowSkip = null;

function ensureOppThrowOverlay() {
  let el = $("mfOppThrow");
  if (el) return el;
  el = document.createElement("div");
  el.id = "mfOppThrow";
  el.className = "mf-opp-throw";
  el.hidden = true;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<p class="mf-opp-throw__label"></p><p class="mf-opp-throw__hint"></p><div class="mf-opp-throw__fan" role="presentation"></div>`;
  const fan = el.querySelector(".mf-opp-throw__fan");
  for (let i = 0; i < OPP_THROW_COUNT; i++) {
    const img = document.createElement("img");
    img.className = "mf-opp-throw__card";
    img.src = OPP_CARD_BACK_URL;
    img.alt = "";
    img.decoding = "async";
    img.style.setProperty("--i", String(i));
    fan.appendChild(img);
  }
  el.addEventListener("pointerdown", (ev) => {
    if (!state.oppThrowPlaying) return;
    ev.preventDefault();
    if (typeof oppThrowSkip === "function") oppThrowSkip();
  });
  document.body.appendChild(el);
  return el;
}

function hideOppThrow() {
  const el = $("mfOppThrow");
  if (!el) return;
  el.classList.remove("is-on", "is-in", "is-hold", "is-out");
  el.hidden = true;
  el.setAttribute("aria-hidden", "true");
}

function showOppThrowHold(label) {
  const el = ensureOppThrowOverlay();
  const p = el.querySelector(".mf-opp-throw__label");
  if (p) {
    p.textContent =
      label ||
      (state.locale === "ru" ? "Ход противника · сброс карт" : "Opponent turn · discard");
  }
  const hint = el.querySelector(".mf-opp-throw__hint");
  if (hint) hint.textContent = "";
  el.hidden = false;
  el.setAttribute("aria-hidden", "false");
  el.classList.add("is-on", "is-hold");
  el.classList.remove("is-in", "is-out");
}

/** Axie-style: 6 face-down backs thrown toward the player, then cleared. Tap to skip. */
function playOpponentDiscardThrow({ holdMs = 280 } = {}) {
  const el = ensureOppThrowOverlay();
  const token = ++oppThrowToken;
  state.oppThrowPlaying = true;
  const p = el.querySelector(".mf-opp-throw__label");
  if (p) {
    p.textContent =
      state.locale === "ru" ? "Ход противника · сброс карт" : "Opponent turn · discard";
  }
  const hint = el.querySelector(".mf-opp-throw__hint");
  if (hint) {
    hint.textContent =
      state.locale === "ru" ? "тап — пропустить" : "tap to skip";
  }
  el.hidden = false;
  el.setAttribute("aria-hidden", "false");
  el.classList.remove("is-out", "is-hold");
  el.classList.add("is-on", "is-in");
  el.querySelectorAll(".mf-opp-throw__card").forEach((card) => {
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "";
  });
  const inMs = 420;
  const outMs = 300;
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled || token !== oppThrowToken) return;
      settled = true;
      oppThrowSkip = null;
      hideOppThrow();
      state.oppThrowPlaying = false;
      resolve();
    };
    const goOut = () => {
      if (token !== oppThrowToken || settled) return;
      el.classList.remove("is-in", "is-hold");
      el.classList.add("is-out");
      window.setTimeout(finish, outMs);
    };
    oppThrowSkip = () => {
      skipCombatFx();
      goOut();
    };
    window.setTimeout(() => {
      if (token !== oppThrowToken || settled) return;
      el.classList.add("is-hold");
      window.setTimeout(goOut, holdMs);
    }, inMs);
  });
}

/** Keep face-down throw visible while server reports opponent active (no hand peek). */
function syncOppThrowFromBattle(diff) {
  if (state.oppThrowPlaying) return;
  if (!diff || diff.result || diff.active === 0) {
    hideOppThrow();
    return;
  }
  showOppThrowHold();
}

/** Combat status chips (FULL-SPEC §3.5). kind: debuff = red; buff = teal. */
const STATUS_META = {
  taunt: { label: "Провокация", icon: "campaign", kind: "buff" },
  stealth: { label: "Стелс", icon: "visibility_off", kind: "buff" },
  bleed: { label: "Кровотечение", icon: "bloodtype", kind: "debuff" },
  poison: { label: "Яд", icon: "skull", kind: "debuff" },
  // freeze = same stun id (ice mage / pitboss taunt); player-facing RU = Заморозка
  stun: { label: "Заморозка", icon: "ac_unit", kind: "debuff" },
  dodge: { label: "Уворот", icon: "speed", kind: "buff" },
  sleep: { label: "Сон", icon: "bedtime", kind: "debuff" },
  weak: { label: "Слабость", icon: "trending_down", kind: "debuff" },
  vuln: { label: "Уязвимость", icon: "crisis_alert", kind: "debuff" },
  fragile: { label: "Хрупкость", icon: "heart_broken", kind: "debuff" },
  ruffle: { label: "Ёршь", icon: "waves", kind: "buff" },
  claw_mode: { label: "Когти", icon: "pets", kind: "buff" },
  mint: { label: "Мята", icon: "spa", kind: "buff" },
  cleanser: { label: "Чистота", icon: "auto_fix", kind: "buff" },
  last_meow: { label: "Последний мяу", icon: "favorite", kind: "buff" },
  atk_up: { label: "Сила", icon: "swords", kind: "buff" },
};
/** Stable chip order: debuffs first, then buffs (within kind — this list). */
const STATUS_SORT_IDS = [
  "stun",
  "sleep",
  "poison",
  "bleed",
  "weak",
  "vuln",
  "fragile",
  "taunt",
  "stealth",
  "dodge",
  "ruffle",
  "claw_mode",
  "mint",
  "cleanser",
  "last_meow",
  "atk_up",
];
const STATUS_SORT_INDEX = Object.fromEntries(STATUS_SORT_IDS.map((id, i) => [id, i]));
const STATUS_CHIP_SOFT_CAP = 8;
const STATUS_LABEL_RU = Object.fromEntries(
  Object.entries(STATUS_META).map(([id, m]) => [id, m.label]),
);

function statusMetaFor(id) {
  return (
    STATUS_META[id] || {
      label: String(id || "?"),
      icon: "help",
      kind: "debuff",
    }
  );
}

function statusTurnsRu(n) {
  const v = Math.abs(Number(n) || 0);
  const mod100 = v % 100;
  const mod10 = v % 10;
  let word = "ходов";
  if (mod100 < 11 || mod100 > 14) {
    if (mod10 === 1) word = "ход";
    else if (mod10 >= 2 && mod10 <= 4) word = "хода";
  }
  return `${v} ${word}`;
}

/** Escape attribute text for title= tooltips. */
function escAttr(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

/** PvP: shield bar only for allies (D-032). Practice/PvE: both sides visible for training. */
function canSeeUnitShield(u) {
  if (!u) return false;
  if (u.side === 0) return true;
  return state.battleMode !== "pvp";
}

/** Bottom vitals: name | HP · HP bar · shield bar — same footer as PvE/practice. */
function unitVitalsFooterHtml(u, { name = "" } = {}) {
  const pct = u.maxHp > 0 ? Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100)) : 0;
  const seeSh = canSeeUnitShield(u);
  const rest = unitFatalityLabel(u);
  const hpLine = u.alive
    ? seeSh && u.shield > 0
      ? `${u.hp} / ${u.maxHp} +${u.shield}`
      : `${u.hp} / ${u.maxHp}`
    : rest;
  const shieldBar =
    seeSh && u.shield > 0 && u.alive
      ? `<div class="mf-bar mf-bar--shield" title="Щит ${u.shield}"><i style="width:${Math.min(100, (u.shield / Math.max(u.maxHp, 1)) * 100)}%"></i></div>`
      : `<div class="mf-bar mf-bar--shield" title="Щит" hidden><i></i></div>`;
  return `<div class="mf-unit-vitals"><div class="mf-unit-vitals__row"><b class="mf-unit-vitals__name">${name}</b><em class="mf-unit-vitals__hp${u.alive ? "" : " mf-fatality-inline"}">${hpLine}</em></div><div class="mf-bars"><div class="mf-bar mf-bar--hp" title="HP"><i style="width:${pct}%"></i></div>${shieldBar}</div></div>`;
}

function unitStatusList(u) {
  const out = [];
  const seen = new Set();
  for (const s of u?.statuses || []) {
    const id = s?.id;
    if (!id || id === "shield") continue; // shield = HP bar only, never a chip
    seen.add(id);
    out.push({
      id,
      stacks: Math.max(1, Number(s.stacks) || 1),
      duration: Math.max(0, Number(s.duration) || 0),
      meta: statusMetaFor(id),
    });
  }
  if (u?.atkBuff > 0 && !seen.has("atk_up")) {
    out.push({
      id: "atk_up",
      stacks: Math.max(1, Number(u.atkBuff) || 1),
      duration: Math.max(0, Number(u.atkBuffDur) || 0),
      meta: STATUS_META.atk_up,
    });
  }
  out.sort((a, b) => {
    const ka = a.meta.kind === "debuff" ? 0 : 1;
    const kb = b.meta.kind === "debuff" ? 0 : 1;
    if (ka !== kb) return ka - kb;
    const ia = STATUS_SORT_INDEX[a.id] ?? 900;
    const ib = STATUS_SORT_INDEX[b.id] ?? 900;
    if (ia !== ib) return ia - ib;
    return String(a.id).localeCompare(String(b.id));
  });
  return out;
}

function statusChipTitle(s) {
  const label = s.meta?.label || s.id;
  if (s.id === "poison") {
    return `${label} · ×${s.stacks || 1} · до очищения`;
  }
  const parts = [label];
  if (s.stacks > 1 || s.id === "ruffle") parts.push(`×${s.stacks || 1}`);
  if (s.duration > 0) parts.push(statusTurnsRu(s.duration));
  return parts.join(" · ");
}

function statusChipHtml(s) {
  const kind = s.meta?.kind === "buff" ? "buff" : "debuff";
  const isPoison = s.id === "poison";
  const showStacks = isPoison || s.id === "ruffle" || s.stacks > 1;
  const showTurns = !isPoison && s.duration > 0;
  const stacks = showStacks ? `<b class="mf-status__stacks">×${s.stacks || 1}</b>` : "";
  const turns = showTurns ? `<em>${s.duration}</em>` : "";
  const tip = escAttr(statusChipTitle(s));
  const icon = s.meta?.icon || "help";
  return `<span class="mf-status mf-status--${kind}" data-status="${escAttr(s.id)}" title="${tip}"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span>${stacks}${turns}</span>`;
}

function statusIconsHtml(list, { cleansed = [] } = {}) {
  const items = Array.isArray(list) ? list.slice() : [];
  let overflowTip = "";
  let visible = items;
  if (items.length > STATUS_CHIP_SOFT_CAP) {
    const keep = STATUS_CHIP_SOFT_CAP - 1;
    const hidden = items.slice(keep);
    visible = items.slice(0, keep);
    overflowTip = escAttr(hidden.map((s) => statusChipTitle(s)).join("; "));
    visible.push({
      _overflow: true,
      count: hidden.length,
      tip: overflowTip,
    });
  }
  const chips = visible
    .map((s) => {
      if (s._overflow) {
        return `<span class="mf-status mf-status--more" title="${s.tip}"><b>+${s.count}</b></span>`;
      }
      return statusChipHtml(s);
    })
    .join("");
  const gone = (cleansed || [])
    .map((id) => {
      const m = statusMetaFor(id);
      return `<span class="mf-status mf-status--cleared" data-status="${escAttr(id)}" title="${escAttr(`Снято: ${m.label}`)}"><span class="material-symbols-outlined" aria-hidden="true">${m.icon}</span><b>−</b></span>`;
    })
    .join("");
  return chips + gone;
}

/** Display-only energy cap from FULL-SPEC §3.3 (P1 = first actor). */
function energyTurnCap(turn, isFirstActor = true) {
  const t = Math.max(1, Number(turn) || 1);
  if (t <= 1) return isFirstActor ? 1 : 2;
  if (t <= 3) return isFirstActor ? 2 : 3;
  return 3;
}

/** Ensure portrait mount has HP + shield bars, status row, death overlay. */
function ensureCombatPortraitMounts(card) {
  const frame = card.querySelector(".relative.w-full, figure, .mf-unit-frame") || card;
  if (!frame.classList.contains("mf-unit-frame")) frame.classList.add("mf-unit-frame");
  let statusRow = frame.querySelector(".mf-status-row");
  if (!statusRow) {
    statusRow = document.createElement("div");
    frame.appendChild(statusRow);
  }
  // Unified class for practice / PvE / PvP (position + size in CSS).
  statusRow.className = "mf-status-row";
  if (!frame.querySelector(".mf-fatality")) {
    const fat = document.createElement("div");
    fat.className = "mf-fatality";
    fat.hidden = true;
    fat.innerHTML = `<span></span>`;
    frame.appendChild(fat);
  }
  let bars = card.querySelector(".mf-bars");
  if (!bars) {
    // Match the HP track itself — do NOT use parentElement on `.w-full.h-2.5`
    // (that parent is the whole unit card and would wipe the portrait/img).
    const hpWrap =
      card.querySelector(".w-full.h-2\\.5, .hp-bar") ||
      card.querySelector("i[style*='--hp']")?.parentElement;
    bars = document.createElement("div");
    bars.className = "mf-bars flex flex-col gap-0.5 w-full";
    bars.innerHTML = `<div class="mf-bar mf-bar--hp" title="HP"><i></i></div><div class="mf-bar mf-bar--shield" title="Щит" hidden><i></i></div>`;
    if (hpWrap && hpWrap.parentElement) {
      hpWrap.replaceWith(bars);
    } else {
      card.appendChild(bars);
    }
  }
  return {
    frame,
    statusRow: frame.querySelector(".mf-status-row"),
    fatality: frame.querySelector(".mf-fatality"),
    hpBar: bars.querySelector(".mf-bar--hp i"),
    shieldBar: bars.querySelector(".mf-bar--shield"),
    shieldFill: bars.querySelector(".mf-bar--shield i"),
  };
}

function paintCombatUnitCard(card, u, { foe = false, cleansedIds = [] } = {}) {
  if (!card || !u) return;
  const mounts = ensureCombatPortraitMounts(card);
  const pct = u.maxHp > 0 ? Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100)) : 0;
  const showShield = canSeeUnitShield(u) && u.shield > 0 && u.alive;
  card.classList.toggle("mf-unit-dead", !u.alive);
  card.classList.toggle("is-stunned", !!(u.alive && (u.statuses || []).some((s) => s.id === "stun" || s.id === "sleep")));
  if (mounts.hpBar) {
    mounts.hpBar.style.width = `${pct}%`;
    mounts.hpBar.style.setProperty("--hp", `${pct}%`);
  }
  const legacyBar = card.querySelector("i[style*='--hp'], .hp-bar i");
  if (legacyBar && legacyBar !== mounts.hpBar) legacyBar.style.setProperty("--hp", `${pct}%`);
  if (mounts.shieldBar && mounts.shieldFill) {
    mounts.shieldBar.hidden = !showShield;
    if (showShield) {
      const shPct = Math.max(8, Math.min(100, (u.shield / Math.max(u.maxHp, 1)) * 100));
      mounts.shieldFill.style.width = `${shPct}%`;
      mounts.shieldBar.title = `Щит ${u.shield}`;
    }
  }
  if (mounts.fatality) {
    mounts.fatality.hidden = !!u.alive;
    const span = mounts.fatality.querySelector("span") || mounts.fatality;
    span.textContent = unitFatalityLabel(u);
  }
  if (mounts.statusRow) {
    const list = u.alive ? unitStatusList(u) : [];
    // Debuffs always; buffs always (shield bar alone is fogged in PvP).
    mounts.statusRow.innerHTML = statusIconsHtml(list, { cleansed: cleansedIds });
    mounts.statusRow.hidden = !list.length && !cleansedIds.length;
  }
  const img = card.querySelector("img");
  if (img) img.classList.toggle("mf-unit-dim", !u.alive);
}

/** PvE bot display name from templateId (stage meta not in battle payload). D-051 roles. */
function pveBotDisplayName(templateId, role) {
  const tid = String(templateId || "");
  const roleRu = CAT_ROLE_RU[role] || role || "";
  if (tid.includes("empty_lane")) return "";
  if (tid.includes("pitboss_dog") || tid.includes("baron")) return "Барон Гав";
  if (tid.includes("pitboss_wolf") || tid.includes("alpha_m2")) return "Лютый Клык";
  if (tid.includes("pitboss_redd") || tid.includes("alpha_m3")) return "Алый Вожак";
  if (tid.includes("pitboss_zomb") || tid.includes("necro")) return "Некропёс Мор";
  if (tid.includes("pitboss_ghost") || tid.includes("_gul")) return "Фантом Гул";
  // Longer / more specific prefixes first (ranger before generic faction).
  const table = [
    ["bot_dog_ranger", "Пёс-лучник"],
    ["bot_dog_tank", "Пёс-щитоносец"],
    ["bot_dog_fighter", "Пёс-задира"],
    ["bot_wolf_ranger", "Волк-лучник"],
    ["bot_wolf_tank", "Северный страж"],
    ["bot_wolf_fighter", "Волк-лучник"],
    ["bot_wolf_support", "Шаман инея"],
    ["bot_redd_assassin", "Пёс-искромёт"],
    ["bot_redd_tank", "Алый щитоносец"],
    ["bot_redd_fighter", "Пёс-углежуй"],
    ["bot_redd_support", "Пёс-искромёт"],
    ["bot_zomb_assassin", "Ядовитый коготь"],
    ["bot_zomb_tank", "Гнилой страж"],
    ["bot_zomb_fighter", "Трупный мясник"],
    ["bot_zomb_support", "Носитель гнили"],
    ["bot_ghost_tank", "Могильный страж"],
    ["bot_ghost_fighter", "Клинок душ"],
    ["bot_ghost_support", "Блуждающий огонёк"],
    ["bot_practice_tank", "Дубовый"],
    ["bot_practice_fighter", "Берсерк"],
    ["bot_practice_support", "Тотем"],
  ];
  for (const [pfx, name] of table) {
    if (tid.includes(pfx)) return name;
  }
  return roleRu || tid || "Враг";
}

/** Warm fight art into browser cache (webp cutouts + chapter BG). */
const _pveArtPreload = new Set();
function preloadImages(urls = []) {
  for (const raw of urls) {
    const u = String(raw || "");
    if (!u || _pveArtPreload.has(u)) continue;
    _pveArtPreload.add(u);
    const img = new Image();
    img.decoding = "async";
    img.src = u;
  }
}

/** Critical screen backdrops — current + next-likely (not every chapter). */
const SCREEN_BG = {
  login: `/stitch-assets/login-bg.webp?v=${STITCH_ASSET_V}`,
  yard: `/stitch-assets/yard/meowkara-mines-bg.webp?v=${STITCH_ASSET_V}`,
  dojo: `/stitch-assets/fight-arenas/practice.webp?v=dojo1`,
  dojoLoad: `/stitch-assets/dojo/practice-load-arena.webp?v=${STITCH_ASSET_V}`,
  raidLoad: `/stitch-assets/modes/raid-lair-bg.webp?v=${STITCH_ASSET_V}`,
  pvpLoad: `/stitch-assets/pvp-battles/load-bg.webp?v=${STITCH_ASSET_V}`,
  pvpLoadTeams: `/stitch-assets/pvp-battles/teams-bg.webp?v=${STITCH_ASSET_V}`,
  pveVictory: `/stitch-assets/victory/hall-cel.webp?v=${STITCH_ASSET_V}`,
  victoryHall: `/stitch-assets/victory/hall-cel.webp?v=${STITCH_ASSET_V}`,
  arenaInterior: `/stitch-assets/fight-arenas/pvp.webp?v=cel29`,
  pvpVictory: `/stitch-assets/victory/hall-cel.webp?v=${STITCH_ASSET_V}`,
  resultWin: `/stitch-assets/result-win/bg.webp?v=${STITCH_ASSET_V}`,
};

function preloadScreenBgs(...keys) {
  preloadImages(keys.map((k) => SCREEN_BG[k]).filter(Boolean));
}

/** Prefetch N=6 attack plates for each squad template (not only visible hand). */
function prefetchSquadCardArt(templateIds) {
  const urls = [];
  for (const tid of templateIds || []) {
    for (const c of heroDeckCards(tid)) {
      if (c.art) urls.push(c.art);
    }
  }
  if (urls.length) preloadImages(urls);
  preloadImages([OPP_CARD_BACK_URL]);
}

function combatSquadForPrefetch() {
  if (state.battleMode === "pvp" || state.tab === "pvp_load" || state.tab === "pvp") {
    const mine = pvpSquadIds();
    const foe = Array.isArray(state.pvpOpponentTeam) ? state.pvpOpponentTeam : [];
    return [...mine, ...foe];
  }
  if (Array.isArray(state.practiceSquad) && state.practiceSquad.length) {
    return state.practiceSquad;
  }
  if (typeof combatSquadIds === "function") {
    try {
      const ids = combatSquadIds();
      if (Array.isArray(ids) && ids.length) return ids;
    } catch {
      /* ignore */
    }
  }
  return typeof STARTERS !== "undefined"
    ? STARTERS
    : ["starter_tank_stone", "starter_fighter_fire", "starter_support_water"];
}

/** Prefetch current chapter arena + starters + faction monsters before «В бой». */
function preloadPveFightAssets(chapter = state.pveChapter) {
  const n = Math.max(1, Math.min(5, Number(chapter) || 1));
  const data = pveChapterData(n);
  const urls = [];
  for (const st of ["entrance", "tunnel", "boss"]) {
    const art = data.stages?.[st]?.art;
    if (art) urls.push(art);
  }
  const squad = combatSquadForPrefetch();
  for (const tid of squad) {
    const art = catHeroBattleArt(tid);
    if (art) urls.push(art);
  }
  const faction = MONSTER_FACTION_BY_CHAPTER[n - 1];
  const byFaction = MONSTER_BATTLE_BY_FACTION[faction];
  if (byFaction) {
    for (const pool of Object.values(byFaction)) {
      for (const u of pool || []) urls.push(u);
    }
  }
  preloadImages(urls);
  prefetchSquadCardArt(squad);
}

function battleTurnTimerSec() {
  const mode = String(state.battleMode || "");
  // PvE / PvP: fixed 30s (do not let global LiveOps 60 floor raise them).
  if (mode === "pve" || mode === "pvp") return BATTLE_TURN_TIMER_PVE_PVP_SEC;
  // Raid / dungeon / practice / guild / other: 1 min; LiveOps may raise, never lower below 60.
  const n = Number(state.liveOps?.limits?.battle_turn_sec ?? state.liveops?.limits?.battle_turn_sec);
  const fromOps = Number.isFinite(n) && n > 0 ? Math.floor(n) : BATTLE_TURN_TIMER_SEC;
  return Math.max(BATTLE_TURN_TIMER_SEC, fromOps);
}

function formatBattleTimer(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const mm = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function paintBattleTurnTimer(sec = state.battleTurnLeft) {
  const label = formatBattleTimer(sec);
  const el = $("battle-timer");
  if (el) el.textContent = label;
  const pve = $("pveFightTimer");
  if (pve) pve.textContent = label;
  const pv = $("pvTimer");
  if (pv) pv.textContent = label;
  const raidT = $("raidBattleTimer");
  if (raidT) raidT.textContent = label;
  document.querySelectorAll("[data-raid-battle-timer]").forEach((n) => {
    n.textContent = label;
  });
}

function clearBattleTurnTimer() {
  if (state.battleTurnTimer) {
    clearInterval(state.battleTurnTimer);
    state.battleTurnTimer = null;
  }
}

/** Soft-launch seat for live MM (0 = P1). Bot-smoke / PvE always 0. */
function pvpMySeat() {
  return state.pvpLiveHuman ? state.pvpSeat | 0 : 0;
}

function pvpIWon(diff = state.battle) {
  if (!diff?.result) return false;
  const seat = pvpMySeat();
  if (diff.result === "p1_win") return seat === 0;
  if (diff.result === "p2_win") return seat === 1;
  return false;
}

/** Player-turn countdown (30s PvE/PvP, 60s otherwise); on 0 auto endTurn. */
function syncBattleTurnTimer({ mine = false, turn = 0, battleId = "", activeSide = 0 } = {}) {
  // Prefer server deadline when present (live PvP D-061).
  const serverLeft = Number(state.battle?.turnLeftSec);
  if (Number.isFinite(serverLeft) && serverLeft >= 0 && state.battle?.turnDeadlineUnix) {
    state.battleTurnLeft = serverLeft;
  }
  paintBattleTurnTimer(state.battleTurnLeft);
  if (!mine || state.battle?.result) {
    clearBattleTurnTimer();
    state.battleTurnKey = "";
    return;
  }
  const key = `${battleId || state.battle?.battleId || "b"}:${turn || state.battle?.turn || 0}:${activeSide}`;
  if (state.battleTurnKey === key && state.battleTurnTimer) {
    paintBattleTurnTimer(state.battleTurnLeft);
    return;
  }
  clearBattleTurnTimer();
  state.battleTurnKey = key;
  if (!(Number.isFinite(serverLeft) && state.battle?.turnDeadlineUnix)) {
    state.battleTurnLeft = battleTurnTimerSec();
  }
  paintBattleTurnTimer(state.battleTurnLeft);
  state.battleTurnTimer = setInterval(() => {
    if (!state.battle || state.battle.result) {
      clearBattleTurnTimer();
      return;
    }
    const mySide = pvpMySeat();
    if ((state.battle.active | 0) !== mySide) {
      clearBattleTurnTimer();
      return;
    }
    // Live human: server enforces deadline on GetBattle poll; client only paints.
    if (state.pvpLiveHuman && state.battle.turnDeadlineUnix) {
      const left = Math.max(
        0,
        (state.battle.turnDeadlineUnix | 0) - Math.floor(Date.now() / 1000),
      );
      state.battleTurnLeft = left;
      paintBattleTurnTimer(left);
      if (left <= 0) {
        clearBattleTurnTimer();
        toast(t("battle.turn.timeout", "Время хода вышло · ход передан"));
        void commitHandSelectionAndEndTurn();
      }
      return;
    }
    state.battleTurnLeft = Math.max(0, (state.battleTurnLeft | 0) - 1);
    paintBattleTurnTimer(state.battleTurnLeft);
    if (state.battleTurnLeft <= 0) {
      clearBattleTurnTimer();
      toast(t("battle.turn.timeout", "Время хода вышло · ход передан"));
      void commitHandSelectionAndEndTurn();
    }
  }, 1000);
}

function applyPracticeFightBackdrop() {
  const bg = document.querySelector("#viewPracticeFight .pf-arena > .absolute.inset-0.bg-cover");
  const stage = document.querySelector("#viewPracticeFight .pf-stage");
  // D-076b: one full-bleed plate on .pf-stage; .pf-top floats inside .pf-arena (no second crop strip).
  const url =
    state.battleMode === "pve"
      ? pveStageArt(state.pveChapter, state.pveStage)
      : "/stitch-assets/fight-arenas/practice.webp?v=dojo1";
  if (state.battleMode === "pve") preloadImages([url]);
  if (stage) {
    stage.style.backgroundImage = `url('${url}')`;
    stage.style.backgroundSize = "cover";
    stage.style.backgroundPosition = "center";
    stage.dataset.mfStageBg = "1";
  }
  if (bg) {
    bg.style.backgroundImage = "none";
    bg.style.opacity = "0";
    if (state.battleMode === "pve") bg.dataset.pveBg = "1";
    else delete bg.dataset.pveBg;
  }
}

function renderPracticeFight() {
  const diff = state.battle;
  if (!diff) return;
  pruneHandSelection(diff);
  const local = diff.p1 || {};
  const energy = local.energy ?? 0;
  const mine = diff.active === 0 && !diff.result;
  const reserved = mine ? handSelectionReservedAp() : 0;
  const shownEnergy = Math.max(0, energy - reserved);
  const isPve = state.battleMode === "pve";
  if (isPve) syncPveFromStageId(state.selectedStageId);
  applyPracticeFightBackdrop();
  // Allies D-034: L→R = тыл · центр · авангард (tank right, nearest VS). Sim lanes stay 0=front…2=rear.
  // Enemies face left: L→R = авангард · центр · тыл (tank left, nearest VS) — do NOT reuse PRACTICE_VISUAL_LANES.
  const listBySide = (side) => (diff.units || []).filter((u) => u.side === side);
  const allies = PRACTICE_VISUAL_LANES.map((lane) => listBySide(0).find((u) => u.lane === lane)).filter(Boolean);
  const enemies = listBySide(1).slice().sort((a, b) => a.lane - b.lane);
  const drawCount = allies.reduce((n, u) => n + (u.drawCount || 0), 0);
  const discardCount = allies.reduce((n, u) => n + (u.discardCount || 0), 0);
  const energyMax = Math.max(energyTurnCap(diff.turn, true), energy);
  if ($("pfRound")) {
    $("pfRound").textContent = `РАУНД ${diff.turn || 1} • ${mine ? "ХОД ИГРОКА" : diff.result ? "ИТОГ" : "ХОД БОТА"}`;
  }
  if ($("pfEnergy")) {
    if (isPve) {
      const data = pveChapterData(state.pveChapter);
      const waveN = pveFightNum(state.selectedStageId);
      $("pfEnergy").textContent = `МИФМИР · ${data.title || "Глава"} · Волна ${waveN}/3 · Энергия ${energy}`;
    } else if (state.battleMode === "boss") {
      $("pfEnergy").textContent = `РЕЙД · ход ${formatBattleTimer(battleTurnTimerSec())} · Энергия ${energy}`;
    } else {
      $("pfEnergy").textContent = `ДОДЗЁ СПАРРИНГ · Энергия хода ${energy}`;
    }
  }
  syncBattleTurnTimer({
    mine,
    turn: diff.turn || 1,
    battleId: diff.battleId || "",
    activeSide: diff.active | 0,
  });
  const waveStrip = $("pfPveWaveStrip");
  if (waveStrip) {
    waveStrip.classList.toggle("hidden", !isPve);
    if (isPve) {
      const waveN = pveFightNum(state.selectedStageId);
      waveStrip.querySelectorAll(".pf-pve-wave").forEach((el) => {
        const n = Number(el.getAttribute("data-wave") || 0);
        el.classList.toggle("is-active", n === waveN);
        el.classList.toggle("is-done", n < waveN);
      });
    }
  }
  // Enemy header strip (desktop): PvE faction vs dojo dummies.
  const headTier = document.querySelector("#viewPracticeFight .font-headline-md.text-label-lg.text-tertiary");
  const headSub = headTier?.parentElement?.querySelector(".font-body-sm");
  if (headTier) {
    if (isPve) {
      const data = pveChapterData(state.pveChapter);
      headTier.textContent = (data.faction || "ВРАГИ").toUpperCase();
      if (headSub) headSub.textContent = `${data.bossName || "Питбосс"} · ${data.threatStars || ""}`;
    } else {
      headTier.textContent = "КОМАНДА МАНЕКЕНОВ";
      if (headSub) headSub.textContent = "Угроза: Уровень 44 • Тренировочные идолы";
    }
  }
  if ($("pfOrbs")) $("pfOrbs").textContent = `Орбы энергии ${shownEnergy}`;
  if ($("pfOrbsNum")) $("pfOrbsNum").textContent = String(shownEnergy);
  if ($("pfOrbsMax")) $("pfOrbsMax").textContent = String(energyMax);
  if ($("pfDrawCount")) $("pfDrawCount").textContent = String(drawCount);
  if ($("pfDiscardCount")) $("pfDiscardCount").textContent = String(discardCount);
  const pips = $("pfOrbPips");
  if (pips) {
    pips.innerHTML = "";
    for (let i = 0; i < energyMax; i++) {
      const pip = document.createElement("span");
      pip.className =
        i < shownEnergy
          ? "w-2 h-2 rounded-full bg-primary shadow-[0_0_6px_rgba(253,186,69,0.8)]"
          : "w-2 h-2 rounded-full bg-surface-container-highest border border-outline-variant/40";
      pips.appendChild(pip);
    }
  }
  const clearedByUnit = activeCleanseFlashes(
    diff.events,
    `${diff.battleId || ""}:${diff.seq ?? ""}`,
  );
  const paintSlots = (rootSel, units) => {
    const root = document.querySelector(`#viewPracticeFight ${rootSel}`);
    if (!root) return;
    // D-047: column side → face toward center (not type).
    const boardFace = /enem/i.test(rootSel) ? "left" : "right";
    const slots = [...root.querySelectorAll("[data-slot]")];
    slots.forEach((card, i) => {
      const u = units[i];
      const em = card.querySelector("em");
      // Prefer the portrait cutout (not status/UI icons).
      const img =
        card.querySelector("img.mf-battle-cutout") ||
        card.querySelector(".relative.w-full img, .mf-unit-frame img, img");
      const nameEl = card.querySelector(".font-headline-md, b, h4");
      const laneBadge = card.querySelector(".font-label-sm.text-label-sm");
      const fxWrap = card.querySelector(".absolute.bottom-2");
      const tidEarly = u ? unitTemplateId(u) : "";
      // D-042: empty_lane placeholders stay in sim 3v3 but never paint (solo boss center).
      // Must use class `.hidden` (display:none !important) — Tailwind `flex` overrides the HTML [hidden] attr,
      // so f2 dogs otherwise linger as «пёс отдыхает» on ch1 f3 after wave advance.
      const emptyLane = !!tidEarly && String(tidEarly).includes("empty_lane");
      const hideSlot = !u || emptyLane;
      card.hidden = hideSlot;
      card.classList.toggle("hidden", hideSlot);
      if (hideSlot) {
        delete card.dataset.unitId;
        delete card.dataset.fxDx;
        delete card.dataset.fxDy;
        card.classList.remove("mf-fx-motion", "mf-fx-dash", "mf-fx-jump", "mf-fx-windup", "mf-fx-cast");
        card.style.transform = "";
        card.style.animation = "";
        card.style.transition = "";
        card.style.zIndex = "";
        card.style.opacity = "";
        card.style.removeProperty("--fx-dx");
        card.style.removeProperty("--fx-dy");
        card.style.removeProperty("--fx-arc");
        card.style.removeProperty("--fx-dir");
        return;
      }
      const tid = tidEarly;
      const hero = practiceHeroByTemplate(tid);
      const art = battleUnitArt(u) || catHeroBattleArt(tid);
      const isBot = String(tid).startsWith("bot_") || String(u.id || "").startsWith("bot_");
      const display =
        hero?.short ||
        CAT_SHEET_NAMES[tid] ||
        (isBot ? pveBotDisplayName(tid, u.role) : null) ||
        tid;
      if (img && art) {
        img.decoding = "async";
        img.loading = "eager";
        img.alt = hero?.name || display;
        const dummyFallbacks = PRACTICE_DUMMY_ART_FALLBACKS[tid] || [];
        bindBattleUnitImg(img, art, dummyFallbacks);
        const cutout = !!isBot || !!art.includes("/battle/");
        img.classList.toggle("object-contain", cutout);
        img.classList.toggle("object-cover", !cutout);
        img.classList.toggle("object-top", !cutout);
      }
      if (img) {
        img.classList.add("mf-battle-cutout");
        card.classList.add("mf-battle-unit--cutout");
        const face = applySpriteFacing(img, {
          artSrc: art || img.getAttribute("src"),
          desiredFace: boardFace,
          unit: u,
        });
        mountBattleGearDoll(face || card, u);
      }
      if (nameEl) nameEl.textContent = display;
      // MF-171 / MF-173: drop portrait corner chips (Ур. N / Т1 / role).
      // Lane pill above already shows «Тыл • Роль».
      const tierEl = card.querySelector(".absolute.top-2.left-2");
      if (tierEl) {
        tierEl.remove();
      }
      const seeSh = canSeeUnitShield(u);
      if (em) {
        em.textContent =
          seeSh && u.shield > 0 ? `${u.hp} / ${u.maxHp} +${u.shield}` : `${u.hp} / ${u.maxHp}`;
      }
      // D-075: no lane/role pills above heads on Axie board.
      if (laneBadge) {
        const pill = laneBadge.closest(".flex.items-center.gap-1") || laneBadge;
        pill.hidden = true;
        pill.classList.add("hidden");
      }
      // Status icons replace legacy text strip on portrait.
      if (fxWrap) fxWrap.hidden = true;
      paintCombatUnitCard(card, u, { cleansedIds: clearedByUnit[u.id] || [] });
      // MF-149: idle breathe + elemental aura (cutouts stay fight-only, D-037).
      decorateBattleUnitIdle(card, u, u.lane ?? i);
    });
  };
  paintSlots("#pfAllies", allies);
  paintSlots("#pfEnemies", enemies);
  syncOppThrowFromBattle(diff);
  const hand = document.querySelector("#viewPracticeFight #pfHand");
  // Display order = visual hero order (тыл→авангард), not sim lane 0→2.
  const liveCards = sortHandByVisualLanes(diff.hand || [], diff.units || []);
  if (hand) {
    hand.removeAttribute("data-pf-hand-static");
    hand.classList.add("mf-attack-hand");
    // D-074: size from CSS (--mf-hand-h on .pf-console-row); don't force desktop 16.75rem.
    hand.style.removeProperty("--mf-hand-h");
    hand.style.removeProperty("height");
    hand.style.removeProperty("min-height");
    hand.innerHTML = "";
    if (!mine && !diff.result) {
      // Opponent turn: never reveal their hand — face-down throw overlay is the cue.
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mf-atk-card mf-atk-card--text pf-card";
      b.disabled = true;
      b.innerHTML = `<b class="mf-atk-card__meta">Обложка</b><span class="mf-atk-card__sub">ход противника</span>`;
      hand.appendChild(b);
    } else if (!liveCards.length) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mf-atk-card mf-atk-card--text pf-card";
      b.disabled = true;
      b.innerHTML = `<b class="mf-atk-card__meta">Колода</b><span class="mf-atk-card__sub">ждёт раздачу</span>`;
      hand.appendChild(b);
    } else {
      for (const c of liveCards) {
        hand.appendChild(makeAttackHandButton(c, diff, "mf-atk-card"));
      }
    }
  }
  // Keep control removed from soft-launch tray (D-052).
  state.selectedKeep = null;
  const end = document.querySelector("#viewPracticeFight #pfEndTurn");
  if (end) {
    end.disabled =
      !diff.canEndTurn ||
      !!diff.result ||
      diff.active !== 0 ||
      state.oppThrowPlaying ||
      state.actionBusy ||
      state.turnCommitPlaying ||
      state.pvpAutoBattle;
    const hint = end.querySelector(".pv-end-sub, :scope > span:last-of-type");
    if (hint) {
      hint.textContent = mine
        ? handSelectionCommitLabel(true)
        : diff.result
          ? String(diff.result)
          : "бот…";
    }
  }
  const autoBtn = $("pfAutoBattle");
  if (autoBtn) {
    autoBtn.disabled = !!diff.result || state.oppThrowPlaying;
    syncPvpAutoBattleUi();
  }
  if (!state.pvpFightPots) resetPvpFightPots();
  renderPvpFightPots(mine && !state.pvpAutoBattle);
  if (
    state.pvpAutoBattle &&
    mine &&
    !diff.result &&
    !state.actionBusy &&
    !state.oppThrowPlaying &&
    !state.turnCommitPlaying
  ) {
    queuePvpAutoBattleStep();
  }
  if (diff.result && state.pvpAutoBattle) setPvpAutoBattle(false, { silent: true });
}

function leaveLiveFightHud() {
  setPvpAutoBattle(false, { silent: true });
  clearTimeout(_pvpAutoStepTimer);
  if (typeof clearBattleTurnTimer === "function") clearBattleTurnTimer();
  clearHandSelection();
  state.turnCommitPlaying = false;
  state.oppThrowPlaying = false;
  state.actionBusy = false;
  hideOppThrow();
  const mode = state.battleMode;
  const live = state.battle && !state.battle.result;
  // Ignore late SubmitAction/applyDiff for this battleId (re-open practice fight bug).
  if (state.battle?.battleId) state._abandonedBattleId = state.battle.battleId;
  // Practice mid-fight exit → finished defeat screen (not a dangling live battle).
  if (mode === "practice" && live) {
    const turn = state.battle.turn || state.battle.round || 1;
    const battleId = state.battle.battleId || "";
    state.battle = { ...state.battle, result: "p2_win", active: -1 };
    state.lastResult = { result: "p2_win", battleId, turn };
    state.battleMode = "practice";
    renderAll();
    return;
  }
  state.battle = null;
  state.lastResult = null;
  if (mode === "pve") navigate("yard", { primary: "combat" });
  else navigate("practice");
}

function bindPracticeFight() {
  const root = $("viewPracticeFight");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    const potKey = btn.getAttribute("data-pf-pot");
    if (potKey) {
      void usePvpFightPotion(potKey);
      return;
    }
    const id = btn.id;
    if (id === "pfAutoBattle") {
      togglePvpAutoBattle();
      return;
    }
    if (id === "pfEndTurn") {
      if (state.pvpAutoBattle) return;
      void commitHandSelectionAndEndTurn();
      return;
    }
    if (id === "pfBack") leaveLiveFightHud();
  });
  document.addEventListener("keydown", (ev) => {
    if (logicalViewId() !== "viewPracticeFight") return;
    if (ev.target.closest("input, textarea")) return;
    if (ev.code === "Escape") {
      ev.preventDefault();
      leaveLiveFightHud();
      return;
    }
    if (ev.code === "Space") {
      ev.preventDefault();
      if (state.pvpAutoBattle) return;
      requestEndTurn();
      return;
    }
    const digit = /^Digit([1-6])$/.exec(ev.code);
    if (digit) {
      ev.preventDefault();
      if (state.pvpAutoBattle) return;
      playHandCardByHotkey(Number(digit[1]) - 1);
    }
  });
}

function requestEndTurn() {
  if (state.actionBusy || state.oppThrowPlaying || state.turnCommitPlaying) return;
  if (
    !state.battle?.canEndTurn ||
    state.battle?.result ||
    (state.battle?.active | 0) !== pvpMySeat()
  ) {
    return;
  }
  if (!state.endTurnArmed) {
    state.endTurnArmed = true;
    toast(state.locale === "ru" ? "Ещё раз Space — завершить ход" : "Press Space again to end turn");
    clearTimeout(requestEndTurn._t);
    requestEndTurn._t = setTimeout(() => {
      state.endTurnArmed = false;
    }, 1400);
    return;
  }
  state.endTurnArmed = false;
  void commitHandSelectionAndEndTurn();
}

/** Hotkeys 1–6: toggle select visible hand card (D-053); commit on ЗАВЕРШИТЬ ХОД / Space. */
function playHandCardByHotkey(slotIndex) {
  if (state.actionBusy || state.oppThrowPlaying || state.turnCommitPlaying) return;
  const diff = state.battle;
  if (!diff || diff.result || (diff.active | 0) !== pvpMySeat()) return;
  const cards = sortHandByVisualLanes(diff.hand || [], diff.units || []);
  const c = cards[slotIndex];
  if (!c || !c.playable) return;
  if (unitCrowdControlled(diff, c.unitId)) return;
  if (state.selectedKeep?.mode) {
    state.selectedKeep = null;
    submitAction({ kind: "keep", unitId: c.unitId, handIndex: c.handIndex });
    return;
  }
  toggleHandCardSelection(c, diff);
}

function pvpUnitCard(u, foe, cleansedIds = []) {
  const li = document.createElement("li");
  const role = CAT_ROLE_RU[u.role] || u.role || "";
  const name = catSheetName({ templateId: unitTemplateId(u), catId: u.id });
  const art = catHeroBattleArt(unitTemplateId(u)) || catHeroBattleArt(u.id);
  const rest = unitFatalityLabel(u);
  li.className = (u.alive ? "" : "mf-unit-dead") + " mf-battle-unit--cutout";
  li.classList.toggle("is-stunned", !!(u.alive && (u.statuses || []).some((s) => s.id === "stun" || s.id === "sleep")));
  // D-047: board side → toward center (PvP foe cats face left when on the right column).
  const desiredFace = foe ? "left" : "right";
  const cutout = art
    ? spriteFaceHtml(
        `<img alt="" src="${art}" class="mf-battle-cutout ${u.alive ? "" : "mf-unit-dim"}"/>`,
        { artSrc: art, desiredFace }
      )
    : "";
  const statusHtml = statusIconsHtml(u.alive ? unitStatusList(u) : [], { cleansed: cleansedIds });
  // D-075: no lane/role pills above heads — vitals under feet only.
  li.innerHTML = `${
    art
      ? `<figure class="mf-unit-frame">${cutout}<div class="mf-status-row">${statusHtml}</div><div class="mf-fatality" ${u.alive ? "hidden" : ""}><span>${rest}</span></div></figure>`
      : ""
  }${unitVitalsFooterHtml(u, { name })}`;
  if (foe) li.dataset.foe = "1";
  decorateBattleUnitIdle(li, u, u.lane ?? 0);
  mountBattleGearDoll(li, u);
  return li;
}

/** Battle loadout cap — FULL-SPEC §3.4 / §2.5: ≤1 per potionId into a fight (inventory may hold more). */
const BATTLE_POTION_LOADOUT_CAP = 1;

const PVP_FIGHT_POT_META = {
  heal: {
    potionId: "potion_heal",
    matId: "potion_heal",
    name: "Зелье жизни",
    fx: "Восстановление HP (stub)",
    qtyIds: ["pvPotHealQty", "pfPotHealQty"],
    btnIds: ["pvPotHeal", "pfPotHeal"],
  },
  energy: {
    potionId: "potion_energy",
    matId: "potion_energy",
    name: "Эликсир энергии",
    fx: "+1 энергия (AP)",
    qtyIds: ["pvPotEnergyQty", "pfPotEnergyQty"],
    btnIds: ["pvPotEnergy", "pfPotEnergy"],
  },
  cleanse: {
    potionId: "potion_cleanse",
    matId: "potion_cleanse",
    name: "Отвар очищения",
    fx: "Снять 1 дебафф",
    qtyIds: ["pvPotCleanseQty", "pfPotCleanseQty"],
    btnIds: ["pvPotCleanse", "pfPotCleanse"],
  },
};

function battlePotionLoadoutQty(matId) {
  return Math.min(BATTLE_POTION_LOADOUT_CAP, Math.max(0, barnMatQty(matId)));
}

function resetPvpFightPots() {
  // Cap at 1/id even if warehouse has more — do not take stacks into a fight.
  state.pvpFightPots = {
    heal: battlePotionLoadoutQty("potion_heal"),
    energy: battlePotionLoadoutQty("potion_energy"),
    cleanse: battlePotionLoadoutQty("potion_cleanse"),
  };
}

function syncPvpAutoBattleUi() {
  const on = !!state.pvpAutoBattle;
  for (const [btnId, statusId] of [
    ["pvAutoBattle", "pvAutoStatus"],
    ["pfAutoBattle", "pfAutoStatus"],
  ]) {
    const btn = $(btnId);
    if (!btn) continue;
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    const status = $(statusId);
    if (status) status.textContent = on ? "ВКЛ" : "ВЫКЛ";
  }
}

function renderPvpApPips(energy, energyMax) {
  const pips = $("pvApPips");
  const num = $("pvApNum");
  const row = $("pvApRow");
  if (num) num.textContent = String(energy);
  if (row) {
    const em = row.querySelector(".pv-ap-num em");
    if (em) em.textContent = `/${energyMax} AP`;
  }
  if (!pips) return;
  const max = Math.max(1, Math.min(6, energyMax || 4));
  pips.innerHTML = "";
  for (let i = 0; i < max; i++) {
    const pip = document.createElement("i");
    pip.className = i < energy ? "is-on" : "";
    pip.textContent = "⚡";
    pips.appendChild(pip);
  }
}

function renderPvpFightPots(mine) {
  if (!state.pvpFightPots) resetPvpFightPots();
  for (const [key, meta] of Object.entries(PVP_FIGHT_POT_META)) {
    const qty = Math.min(
      BATTLE_POTION_LOADOUT_CAP,
      Math.max(0, Number(state.pvpFightPots[key]) || 0),
    );
    state.pvpFightPots[key] = qty;
    for (const qtyId of meta.qtyIds || []) {
      const qtyEl = $(qtyId);
      if (qtyEl) qtyEl.textContent = String(qty);
    }
    for (const btnId of meta.btnIds || []) {
      const btn = $(btnId);
      if (!btn) continue;
      btn.classList.toggle("is-empty", qty <= 0);
      btn.disabled = !mine || qty <= 0 || !!state.battle?.result || state.oppThrowPlaying || state.actionBusy;
    }
  }
}

function renderPvpFight() {
  const diff = state.battle;
  if (!diff) return;
  pruneHandSelection(diff);
  const seat = pvpMySeat();
  const energy =
    seat === 0 ? (diff.p1?.energy ?? 0) : (diff.p2?.energy ?? 0);
  const mine = (diff.active | 0) === seat && !diff.result;
  const reserved = mine ? handSelectionReservedAp() : 0;
  const shownEnergy = Math.max(0, energy - reserved);
  const oppLabel = state.pvpLiveHuman
    ? "Ход соперника"
    : "Ход AI (smoke)";
  if ($("pvRound")) {
    $("pvRound").textContent = `Раунд ${diff.turn || 1} · ${
      mine ? "Ход игрока" : diff.result ? "Итог" : oppLabel
    }`;
  }
  const energyMax = Math.max(energyTurnCap(diff.turn, true), energy);
  if ($("pvEnergy")) $("pvEnergy").textContent = `Энергия ${shownEnergy}/${energyMax}`;
  renderPvpApPips(shownEnergy, energyMax);
  syncBattleTurnTimer({
    mine,
    turn: diff.turn || 1,
    battleId: diff.battleId || "",
    activeSide: diff.active | 0,
  });
  const root = $("viewPvpFight");
  const allyTitle = root?.querySelector(".pv-side.is-ally h2");
  const foeTitle = root?.querySelector(".pv-side.is-enemy h2");
  if (allyTitle) allyTitle.textContent = `Отряд «${pvpActiveSquadName()}»`;
  if (foeTitle) foeTitle.textContent = state.pvpOpponentName || "Свора гладиаторов";
  // D-034: allies L→R = тыл · центр · авангард (tank right, nearest VS). Sim lanes stay 0=front…2=rear.
  // Enemies face left: L→R = авангард · центр · тыл — same as renderPracticeFight.
  // Live seat1: own units are sim side 1 — still paint left as allies (D-061).
  const listBySide = (side) => (diff.units || []).filter((u) => (u.side | 0) === side);
  const mySide = seat;
  const foeSide = seat === 0 ? 1 : 0;
  const allies = PRACTICE_VISUAL_LANES.map((lane) =>
    listBySide(mySide).find((u) => u.lane === lane),
  ).filter(Boolean);
  const enemies = listBySide(foeSide).slice().sort((a, b) => a.lane - b.lane);
  const allyBox = $("pvAllies");
  const foeBox = $("pvEnemies");
  const clearedByUnit = activeCleanseFlashes(
    diff.events,
    `${diff.battleId || ""}:${diff.seq ?? ""}`,
  );
  if (allyBox) {
    allyBox.innerHTML = "";
    allies.forEach((u) => allyBox.appendChild(pvpUnitCard(u, false, clearedByUnit[u.id] || [])));
  }
  if (foeBox) {
    foeBox.innerHTML = "";
    enemies.forEach((u) => foeBox.appendChild(pvpUnitCard(u, true, clearedByUnit[u.id] || [])));
  }
  syncOppThrowFromBattle(diff);
  let cards = [];
  const hand = $("pvHand");
  if (hand) {
    hand.classList.add("mf-attack-hand");
    hand.innerHTML = "";
    cards = sortHandByVisualLanes(diff.hand || [], allies);
    if ($("pvOrbs")) {
      $("pvOrbs").textContent = mine || diff.result ? `${cards.length} карт` : "6 обложек";
    }
    if (!mine && !diff.result) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mf-atk-card mf-atk-card--text";
      b.disabled = true;
      b.innerHTML = `<b class="mf-atk-card__meta">Обложка</b><span class="mf-atk-card__sub">ход соперника</span>`;
      hand.appendChild(b);
    } else if (!cards.length) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mf-atk-card mf-atk-card--text";
      b.disabled = true;
      b.innerHTML = `<b class="mf-atk-card__meta">Колода</b><span class="mf-atk-card__sub">ждёт раздачу</span>`;
      hand.appendChild(b);
    } else {
      if (diff.seq === 0 || diff.seq === 1) verifyPvpHandCards(diff);
      for (const c of cards) {
        hand.appendChild(makeAttackHandButton(c, diff, "mf-atk-card"));
      }
    }
  }
  // Keep control removed from soft-launch tray (D-052).
  state.selectedKeep = null;
  const end = $("pvEndTurn");
  if (end) {
    end.disabled =
      !diff.canEndTurn ||
      !!diff.result ||
      (diff.active | 0) !== seat ||
      state.oppThrowPlaying ||
      state.actionBusy ||
      state.turnCommitPlaying ||
      state.pvpAutoBattle;
    const sub = $("pvEndSub");
    if (sub) {
      sub.textContent = mine
        ? handSelectionCommitLabel(true)
        : diff.result
          ? String(diff.result)
          : "ход соперника…";
    }
  }
  const autoBtn = $("pvAutoBattle");
  if (autoBtn) {
    autoBtn.disabled = !!diff.result || state.oppThrowPlaying;
    syncPvpAutoBattleUi();
  }
  renderPvpFightPots(mine && !state.pvpAutoBattle);
  if (
    state.pvpAutoBattle &&
    mine &&
    !diff.result &&
    !state.actionBusy &&
    !state.oppThrowPlaying &&
    !state.turnCommitPlaying
  ) {
    queuePvpAutoBattleStep();
  }
  if (diff.result && state.pvpAutoBattle) setPvpAutoBattle(false, { silent: true });
}

function setPvpAutoBattle(on, { silent = false } = {}) {
  const next = !!on;
  const changed = state.pvpAutoBattle !== next;
  state.pvpAutoBattle = next;
  syncPvpAutoBattleUi();
  if (!changed) return;
  if (state.pvpAutoBattle) {
    clearHandSelection();
    if (!silent) toast(state.locale === "ru" ? "Авто-бой включён" : "Auto-battle ON");
    queuePvpAutoBattleStep();
  } else if (!silent) {
    toast(state.locale === "ru" ? "Авто-бой выключен" : "Auto-battle OFF");
  }
}

function togglePvpAutoBattle() {
  if (state.battle?.result) return;
  setPvpAutoBattle(!state.pvpAutoBattle);
}

let _pvpAutoStepTimer = 0;
function queuePvpAutoBattleStep() {
  clearTimeout(_pvpAutoStepTimer);
  _pvpAutoStepTimer = setTimeout(() => {
    void runPvpAutoBattleStep();
  }, 220);
}

async function runPvpAutoBattleStep() {
  if (!state.pvpAutoBattle) return;
  const view = logicalViewId();
  if (view !== "viewPvpFight" && view !== "viewPracticeFight") {
    setPvpAutoBattle(false, { silent: true });
    return;
  }
  const diff = state.battle;
  if (!diff || diff.result) {
    setPvpAutoBattle(false, { silent: true });
    return;
  }
  const seat = pvpMySeat();
  if (state.actionBusy || state.oppThrowPlaying || state.turnCommitPlaying || (diff.active | 0) !== seat) {
    queuePvpAutoBattleStep();
    return;
  }
  const allies = (diff.units || []).filter((u) => (u.side | 0) === seat);
  const cards = sortHandByVisualLanes(diff.hand || [], allies)
    .filter((c) => c.playable && !unitCrowdControlled(diff, c.unitId))
    .sort((a, b) => (a.cost ?? 1) - (b.cost ?? 1));
  if (cards.length) {
    const c = cards[0];
    // Auto still plays immediately (no manual select queue).
    await submitAction({ kind: "playCard", unitId: c.unitId, handIndex: c.handIndex, targetId: "" });
    if (state.pvpAutoBattle) queuePvpAutoBattleStep();
    return;
  }
  if (diff.canEndTurn) {
    await submitAction({ kind: "endTurn" });
    if (state.pvpAutoBattle) queuePvpAutoBattleStep();
    return;
  }
  if (state.pvpAutoBattle) queuePvpAutoBattleStep();
}

async function usePvpFightPotion(slotKey) {
  const meta = PVP_FIGHT_POT_META[slotKey];
  if (!meta || !state.battle || state.battle.result) return;
  if (
    (state.battle.active | 0) !== pvpMySeat() ||
    state.actionBusy ||
    state.oppThrowPlaying ||
    state.pvpAutoBattle
  ) {
    return;
  }
  if (!state.pvpFightPots) resetPvpFightPots();
  const qty = Math.max(0, Number(state.pvpFightPots[slotKey]) || 0);
  if (qty <= 0) {
    toast(state.locale === "ru" ? "Баночка пуста" : "Potion empty");
    return;
  }
  // Phase 1 sim rejects ActionPotion — apply local tray smoke so the HUD tray works.
  if (meta.matId && !barnMatSpend(meta.matId, 1)) {
    toast(state.locale === "ru" ? "Нет баночки на складе" : "No potion in warehouse");
    return;
  }
  state.pvpFightPots[slotKey] = qty - 1;
  renderPvpFightPots(true);
  toast(
    state.locale === "ru"
      ? `${meta.name}: ${meta.fx}`
      : `${meta.name}: ${meta.fx}`,
  );
  log(`pvp potion ${slotKey} → ${state.pvpFightPots[slotKey]} left (HUD stub)`, "pvp");
}

function leavePvpFight() {
  state.pvpAutoBattle = false;
  clearTimeout(_pvpAutoStepTimer);
  clearHandSelection();
  state.turnCommitPlaying = false;
  state.battle = null;
  state.lastResult = null;
  state.battleMode = "";
  state.pvpOpponentTeam = null;
  state.oppThrowPlaying = false;
  state.actionBusy = false;
  hideOppThrow();
  navigate("pvp", { primary: "combat" });
}

function bindPvpFight() {
  const root = $("viewPvpFight");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    const id = btn.id;
    const potKey = btn.getAttribute("data-pv-pot");
    if (potKey) {
      void usePvpFightPotion(potKey);
      return;
    }
    if (id === "pvAutoBattle") {
      togglePvpAutoBattle();
      return;
    }
    if (id === "pvEndTurn") {
      if (state.pvpAutoBattle) return;
      void commitHandSelectionAndEndTurn();
      return;
    }
    if (id === "pvSurrender") {
      setPvpAutoBattle(false);
      submitAction({ kind: "surrender" });
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (logicalViewId() !== "viewPvpFight") return;
    if (ev.target.closest("input, textarea")) return;
    if (ev.code === "Escape") {
      ev.preventDefault();
      leavePvpFight();
      return;
    }
    if (ev.code === "Space") {
      ev.preventDefault();
      if (state.pvpAutoBattle) return;
      requestEndTurn();
      return;
    }
    const digit = /^Digit([1-6])$/.exec(ev.code);
    if (digit) {
      ev.preventDefault();
      if (state.pvpAutoBattle) return;
      playHandCardByHotkey(Number(digit[1]) - 1);
    }
  });
}

function renderBattle() {
  const diff = state.battle;
  if (!diff) return;
  pruneHandSelection(diff);
  const local = diff.p1 || {};
  const mine = diff.active === 0 && !diff.result;
  const energyNow = local.energy ?? 0;
  const reserved = mine ? handSelectionReservedAp() : 0;
  const shownEnergy = Math.max(0, energyNow - reserved);
  $("battleHeading").textContent = `${diff.battleId || "?"} · T${diff.turn} · seq ${diff.seq}`;
  const energyMax = Math.max(energyTurnCap(diff.turn, true), energyNow);
  $("battleStats").innerHTML = `
    <span>⚡ <b>${shownEnergy}/${energyMax}</b>${reserved ? ` · выбр. ${reserved}` : ""}</span>
    <span>🥛 <b>${local.milkDrops ?? 0}</b> / bursts ${local.milkBursts ?? 0}</span>
    <span>active <b>P${(diff.active ?? 0) + 1}</b></span>
  `;

  const allies = (diff.units || []).filter((u) => u.side === 0).sort((a, b) => a.lane - b.lane);
  const enemies = (diff.units || []).filter((u) => u.side === 1).sort((a, b) => a.lane - b.lane);
  const ab = $("allyBoard");
  const eb = $("enemyBoard");
  ab.innerHTML = "";
  eb.innerHTML = "";
  for (const u of allies) ab.appendChild(unitCard(u, "ally"));
  for (const u of enemies) eb.appendChild(unitCard(u, "enemy"));

  syncOppThrowFromBattle(diff);
  const hand = $("hand");
  hand.classList.add("mf-attack-hand");
  hand.innerHTML = "";
  if (!mine && !diff.result) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mf-atk-card mf-atk-card--text";
    b.disabled = true;
    b.innerHTML = `<b class="mf-atk-card__meta">Обложка</b><span class="mf-atk-card__sub">ход противника · 6 рубашек</span>`;
    hand.appendChild(b);
  } else {
    for (const c of diff.hand || []) {
      hand.appendChild(makeAttackHandButton(c, diff, "mf-atk-card"));
    }
  }

  $("btnEndTurn").disabled =
    !diff.canEndTurn ||
    !!diff.result ||
    diff.active !== 0 ||
    state.oppThrowPlaying ||
    state.actionBusy ||
    state.turnCommitPlaying;
  // Keep soft-launch control removed (D-052); sim Keep stays §3.4.
  state.selectedKeep = null;
  $("btnSurrender").disabled =
    !!diff.result || state.oppThrowPlaying || state.actionBusy || state.turnCommitPlaying;

  const banner = $("resultBanner");
  if (diff.result) {
    banner.classList.remove("hidden");
    const win = diff.result === "p1_win";
    banner.className = `banner ${win ? "win" : "lose"}`;
    banner.textContent = `${diff.result}${win && state.tutorial ? " · " + t("tutorial.step.victory") : ""}`;
  } else {
    banner.classList.add("hidden");
  }
}

/** mythmir_{ch}_f{1|2|3} → 1..3 (source of truth for wave advance). */
function pveFightNum(stageId = state.selectedStageId) {
  const m = String(stageId || "").match(/_f([123])$/);
  return m ? Number(m[1]) : 1;
}

/** D-039 · after f1/f2 win, CreatePvE next wave with carryAlive (no victory screen). */
async function advancePveWaveAfterWin() {
  skipCombatFx();
  const f = pveFightNum(state.selectedStageId);
  if (f >= 3) {
    state.pveAdvancingWave = false;
    return false;
  }
  state.pveAdvancingWave = true;
  const ch = Math.max(1, Math.min(5, Number(state.pveChapter) || 1));
  const nextF = f + 1;
  const next = nextF === 2 ? "tunnel" : "boss";
  state.pveChapter = ch;
  state.pveStage = next;
  state.selectedStageId = `mythmir_${ch}_f${nextF}`;
  state.battle = null;
  state.lastResult = null;
  const waveLabel = PVE_STAGE_META[next]?.wave || next;
  toast(t("pve.wave.next", `Волна зачищена · ${waveLabel}`));
  log(`pve_wave_advance → ${state.selectedStageId}`);
  preloadImages([pveStageArt(ch, next)]);
  try {
    const diff = await createPvE({
      autoPlay: false,
      stageId: state.selectedStageId,
      carryAlive: state.pveCarryAlive,
    });
    await applyDiff(diff, `CreatePvE wave ${next}`);
    return true;
  } catch (err) {
    log(`wave advance fail: ${err.message}`);
    alert(err.message);
    return false;
  } finally {
    state.pveAdvancingWave = false;
  }
}

function prefetchHandCardArt(hand) {
  const urls = (hand || []).map((c) => attackCardArtUrl(c.cardId)).filter(Boolean);
  if (urls.length) preloadImages(urls);
  // Also warm the rest of the current squad decks so draws/reshuffles stay instant.
  prefetchSquadCardArt(combatSquadForPrefetch());
}

async function applyDiff(diff, note = "") {
  // Quit mid-fight: never revive an abandoned live battle (practice reopen bug).
  if (state._abandonedBattleId && diff?.battleId === state._abandonedBattleId) {
    return;
  }
  if (diff?.battleId && diff.battleId !== state._abandonedBattleId) {
    state._abandonedBattleId = "";
  }
  state.battle = diff;
  state.lastResult = null;
  prefetchHandCardArt(diff?.hand);
  if (diff?.result || diff?.active === 0) {
    if (!state.oppThrowPlaying) hideOppThrow();
  }
  if (note) log(note);
  if (state.tutorial && state.tutorial.step !== "victory") {
    state.tutorial.battleId = diff.battleId;
    state.tutorial.step = "yard_battle";
    if (diff.result === "p1_win") {
      const elapsed = Date.now() - state.tutorial.startedAt;
      if (elapsed > TUTORIAL_BUDGET_MS) {
        state.tutorial.failed = true;
        state.tutorial.step = "overtime";
      } else {
        state.tutorial.complete = true;
        state.tutorial.step = "victory";
        log(`tutorial_step=victory (${Math.round(elapsed / 1000)}s)`);
      }
    }
  }
  const midChapterPveWin =
    !!diff?.result &&
    diff.result === "p1_win" &&
    state.battleMode === "pve" &&
    pveFightNum(state.selectedStageId) < 3;
  const midDungeonWin =
    !!diff?.result &&
    diff.result === "p1_win" &&
    state.battleMode === "dungeon" &&
    Number(state.dungeonNodeIndex) < dungeonPathNodes().length - 1;
  const midRaidWin =
    !!diff?.result &&
    diff.result === "p1_win" &&
    state.battleMode === "boss" &&
    !raidPathIsBossNode(state.selectedStageId);
  if (diff.result) {
    if (state.battleMode === "pvp") stopPvpLivePoll();
    // Mid-chapter / mid-dungeon / mid-raid wins skip victory view until final boss node.
    if (!midChapterPveWin && !midDungeonWin && !midRaidWin) {
      state.lastResult = { battleId: diff.battleId, result: diff.result };
    }
    if (state.battleMode === "pve") {
      syncPveCarryFromBattle(diff);
      // Fatigue after chapter boss clear or any defeat — not between f1→f2→f3.
      if (!midChapterPveWin) markPveFatigue();
    }
    const won =
      state.battleMode === "pvp" ? pvpIWon(diff) : diff.result === "p1_win";
    if (won) {
      if (state.battleMode === "practice") {
        state.progress.practiceWins += 1;
      } else if (state.battleMode === "pvp") {
        state.progress.pvpWins = (state.progress.pvpWins || 0) + 1;
      } else if (state.battleMode === "boss" || state.battleMode === "dungeon") {
        state.progress.pveWins += 1;
        state.progress.clearedFights[state.selectedStageId] = true;
      } else {
        state.progress.pveWins += 1;
        state.progress.clearedFights[state.selectedStageId] = true;
      }
      persistProgress();
      log(`unlock wins=${totalUnlockWins()}/${unlockN()} mode=${state.battleMode}`);
    }
  }
  const fxKey = `${diff.battleId || ""}:${diff.seq ?? ""}`;
  const shouldFx =
    Array.isArray(diff.events) &&
    diff.events.length > 0 &&
    fxKey !== state.lastBattleFxKey;
  renderAll();
  if (shouldFx) {
    state.lastBattleFxKey = fxKey;
    // After DOM paint — hit/heal/block from server events only (no client SoT numbers).
    playCombatEvents(diff);
  }
  if (midChapterPveWin) {
    if (diff?.result === "p1_win") {
      const ch = state.pveChapter || 1;
      const setId = PVE_LOOT_CHANCE.campaign.setByChapter[ch] || "grey";
      const loot = rollPveModeLoot("dungeonNode", setId);
      if (loot.gear || loot.rune) toastPveLoot("PvE узел", loot);
    }
    state.pveAdvancingWave = true;
    await advancePveWaveAfterWin();
  } else if (midDungeonWin) {
    if (diff?.result === "p1_win") grantDungeonNodeLoot();
    state.dungeonAdvancing = true;
    await advanceDungeonNodeAfterWin();
  } else if (midRaidWin) {
    if (diff?.result === "p1_win") {
      const setDrop = RAID_PVE_SET_DROP[state.raidId] || "yellow";
      const loot = rollPveModeLoot("raidNode", setDrop);
      if (loot.gear || loot.rune) toastPveLoot("Рейд-узел", loot);
    }
    await advanceRaidNodeAfterWin();
  } else if (
    diff?.result === "p1_win" &&
    state.battleMode === "pve" &&
    pveFightNum(state.selectedStageId) >= 3
  ) {
    const ch = state.pveChapter || 1;
    const setId = PVE_LOOT_CHANCE.campaign.setByChapter[ch] || "grey";
    toastPveLoot(`Мифмир гл.${ch}`, rollPveModeLoot("campaign", setId));
  } else if (
    diff?.result === "p1_win" &&
    state.battleMode === "dungeon" &&
    Number(state.dungeonNodeIndex) >= dungeonPathNodes().length - 1
  ) {
    grantDungeonNodeLoot();
    grantDungeonBossLoot();
  } else if (
    diff?.result === "p1_win" &&
    state.battleMode === "boss" &&
    raidPathIsBossNode(state.selectedStageId)
  ) {
    grantRaidLootStub();
  }
}

async function createPvE({ autoPlay = false, seed = 0, stageId = null, team = null, carryAlive = null } = {}) {
  const plan = resolveBattlePlan(state.battleMode || "pve");
  // Explicit args win; otherwise mode plan (never leak practice_dummy into Mythmir, etc.).
  const sid = stageId || plan.stageId || state.selectedStageId || YARD_STAGE;
  if (parseMythmirStageId(sid)) {
    state.selectedStageId = sid;
    syncPveFromStageId(sid);
  } else if (plan.mode === "practice" || plan.mode === "boss" || plan.mode === "dungeon") {
    state.selectedStageId = sid;
  }
  const squad = Array.isArray(team) && team.length === 3 ? team : plan.team;
  const carry =
    Array.isArray(carryAlive) && carryAlive.length === 3
      ? carryAlive
      : plan.mode === "pve"
        ? plan.carryAlive
        : null;
  const body = {
    stageId: sid,
    team: squad,
    potions: [],
    seed,
    autoPlay,
    teamGear: teamGearForTemplates(squad, "pve"),
  };
  if (Array.isArray(carry) && carry.length === 3) body.carryAlive = carry.map(Boolean);
  const { data } = await api("/api/battle/v1/CreatePvE", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return data;
}

async function submitAction(action) {
  if (!state.battle?.battleId) return;
  if (state.oppThrowPlaying || state.actionBusy) return;
  // Outside commit loop, end/surrender/keep drop any leftover picks.
  if (
    !state.turnCommitPlaying &&
    (action.kind === "endTurn" || action.kind === "surrender" || action.kind === "keep")
  ) {
    clearHandSelection();
  }
  state.actionBusy = true;
  try {
    const prevActive = state.battle.active | 0;
    const prevTurn = state.battle.turn;
    const seat = pvpMySeat();
    const body = {
      battleId: state.battle.battleId,
      action: {
        kind: action.kind,
        unitId: action.unitId || "",
        handIndex: action.handIndex ?? 0,
        targetId: action.targetId || "",
        potionId: action.potionId || "",
      },
    };
    if (state.pvpLiveHuman) body.seat = seat;
    const { data } = await api("/api/battle/v1/SubmitAction", {
      method: "POST",
      body: JSON.stringify(body),
    });
    // Quit mid-fight: drop stale server paint so practice HUD does not reopen.
    if (
      state._abandonedBattleId &&
      (data?.battleId === state._abandonedBattleId || body.battleId === state._abandonedBattleId)
    ) {
      return;
    }
    // After own endTurn: PvE/bot-smoke resolve AI on server; live human waits for poll.
    // Paint stateDiff FIRST (HP/floats), then face-down throw overlay for AI only.
    const shouldThrow =
      action.kind === "endTurn" &&
      prevActive === seat &&
      !state.pvpLiveHuman &&
      state.battle &&
      !state.battle.result;
    // Lock hand before paint so mid-throw taps cannot double-submit.
    if (shouldThrow) state.oppThrowPlaying = true;
    await applyDiff(data, `${action.kind}${action.unitId ? " " + action.unitId : ""}`);
    if (shouldThrow) {
      if ($("pfRound")) $("pfRound").textContent = `РАУНД ${prevTurn || 1} • ХОД БОТА`;
      if ($("pvRound")) $("pvRound").textContent = `Раунд ${prevTurn || 1} · Ход AI (smoke)`;
      await playOpponentDiscardThrow({ holdMs: data?.result ? 160 : 280 });
      // Re-sync labels after throw (applyDiff already painted player-active state).
      if (state.battle && !state.battle.result) {
        if ($("pfRound")) {
          $("pfRound").textContent = `РАУНД ${state.battle.turn || 1} • ХОД ИГРОКА`;
        }
        if ($("pvRound")) {
          $("pvRound").textContent = `Раунд ${state.battle.turn || 1} · Ход игрока`;
        }
      }
    } else if (state.pvpLiveHuman) {
      ensurePvpLivePoll();
    }
  } catch (err) {
    state.oppThrowPlaying = false;
    hideOppThrow();
    log(`reject ${err.status || ""}: ${err.message}`);
    const msg = String(err.message || "reject");
    const clawRuffle = /claw_mode:\s*no ruffle/i.test(msg);
    toast(
      state.locale === "ru"
        ? (clawRuffle
            ? "Режим когтей: карты со «Взъерошить» нельзя в этот ход"
            : `Не удалось: ${msg}`
          ).slice(0, 120)
        : (clawRuffle
            ? "Claw Mode: ruffle cards blocked this turn"
            : `Rejected: ${msg}`
          ).slice(0, 120),
    );
    // Soft resync — re-render last known state so UI is not stuck disabled.
    if (state.battle) {
      try {
        renderPracticeFight();
        renderPvpFight();
        renderBattle();
      } catch {
        /* ignore */
      }
    }
  } finally {
    state.actionBusy = false;
    if (state.battle) {
      try {
        renderPracticeFight();
        renderPvpFight();
        renderBattle();
      } catch {
        /* ignore */
      }
    }
  }
}

async function startYard(autoPlay = false) {
  try {
    // New CreatePvE — allow applyDiff again (clears mid-fight quit guard).
    state._abandonedBattleId = "";
    if (!state.battleMode) state.battleMode = "pve";
    const plan = resolveBattlePlan(state.battleMode);
    if (plan.mode === "pve" || plan.mode === "boss" || plan.mode === "dungeon") {
      if (!spendBowlStub()) return;
    }
    if (plan.mode === "practice" && (!Array.isArray(plan.team) || plan.team.length !== 3)) {
      toast("Выберите 3 котиков в боевой отряд");
      return;
    }
    const diff = await createPvE({
      autoPlay,
      seed: autoPlay ? 20261104 : 0,
      stageId: plan.stageId,
      team: plan.team,
      carryAlive: plan.carryAlive,
    });
    state.pvpAutoBattle = false;
    syncPvpAutoBattleUi();
    resetPvpFightPots();
    await applyDiff(diff, autoPlay ? "CreatePvE autoPlay" : `CreatePvE ${plan.stageId}`);
  } catch (err) {
    log(`CreatePvE fail: ${err.message}`);
    alert(err.message);
  }
}

async function startPractice(autoPlay = false) {
  if (!Array.isArray(state.practiceSquad) || state.practiceSquad.length !== 3) {
    showPracticeLoad(false);
    toast("Выберите 3 котиков в боевой отряд");
    return;
  }
  // Keep dojo-load overlay up through CreatePvE; hiding early flashes the lobby (FR flash).
  clearPracticeLoadTimer();
  state.battleMode = "practice";
  state.selectedStageId = PRACTICE_STAGE;
  try {
    await startYard(autoPlay);
  } finally {
    showPracticeLoad(false);
  }
}

async function startTutorial() {
  state.tutorial = {
    startedAt: Date.now(),
    step: "starters",
    complete: false,
    failed: false,
    battleId: null,
  };
  log("tutorial_step=starters");
  try {
    const diff = await createPvE({ autoPlay: false });
    state.tutorial.step = "yard_battle";
    log("tutorial_step=yard_battle");
    await applyDiff(diff, "tutorial CreatePvE");
  } catch (err) {
    alert(err.message);
  }
}

async function refreshReplays() {
  try {
    const { data } = await api("/api/battle/v1/ListReplays?userId=local_smoke");
    const list = $("replayList");
    if (!list) return;
    list.innerHTML = "";
    for (const item of data || []) {
      const li = document.createElement("li");
      li.innerHTML = `<span>${item.battleId} · ${item.result || "?"} · frames ${item.frameCount ?? "?"}</span>`;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wire-btn";
      b.textContent = state.locale === "ru" ? "Открыть" : "Open";
      b.addEventListener("click", async () => {
        const { data: frames } = await api(
          `/api/battle/v1/GetReplay?battleId=${encodeURIComponent(item.battleId)}`,
        );
        const n = (frames || []).length;
        const last = n ? frames[n - 1] : null;
        const summary = last
          ? `T${last.turn ?? "?"} · ${last.result || item.result || "?"} · ${n} frames`
          : `${n} frames`;
        log(`replay ${item.battleId}: ${summary}`, "pvp");
        toast(`Реплей ${item.battleId}: ${summary}`);
      });
      li.appendChild(b);
      list.appendChild(li);
    }
    if (!(data || []).length) {
      const li = document.createElement("li");
      li.textContent =
        state.locale === "ru" ? "Реплеев нет — запусти автобой PvP" : "No replays — run PvP auto";
      list.appendChild(li);
    }
  } catch (err) {
    log(`replays: ${err.message}`, "pvp");
  }
}

async function pvpAuto() {
  if (!pvpUnlocked()) {
    showGateTip(t("gate.tip.pvp", "PvP откроется после 3 побед в Мифмире или тренировке"));
    return;
  }
  try {
    state.battleMode = "pvp";
    ensurePvpSquad();
    const team1 = [...state.pvpSquad];
    const team2 = rollPvpOpponentTeam(team1);
    state.pvpOpponentTeam = team2;
    const { data } = await api("/api/battle/v1/CreatePvP", {
      method: "POST",
      body: JSON.stringify({
        matchId: `web_${Date.now()}`,
        team1,
        team2,
        seed: 20261104,
        autoPlay: true,
        teamGear1: teamGearForTemplates(team1, "pvp"),
        teamGear2: teamGearForTemplates(team2, "pvp"),
      }),
    });
    log(`PvP auto ${data.battleId} → ${data.result}`, "pvp");
    await applyDiff(data, `PvP autoPlay ${data.result}`);
    await refreshReplays();
  } catch (err) {
    log(`PvP fail: ${err.message}`, "pvp");
    alert(err.message);
  }
}

/** MF-151 · each chapter = 3 PvE fights: entrance → tunnel → boss hall. */
const PVE_STAGES = ["entrance", "tunnel", "boss"];
const PVE_STAGE_META = {
  entrance: { label: "Волна 1", wave: "Волна 1", short: "1" },
  tunnel: { label: "Волна 2", wave: "Волна 2", short: "2" },
  boss: { label: "Волна 3", wave: "Волна 3 · Босс", short: "3" },
};

/** MF-151 · PvE campaign chapters → load lore + fight stage arts. */
const PVE_LOAD_CHAPTERS = {
  1: {
    title: "Железная Цитадель",
    shortTitle: "Цитадель",
    bossName: "Барон Гав",
    bossRole: "Железный Варлорд и Молотобоец Цитадели",
    faction: "Обычные псы",
    levelPill: "Уровень Кампании: 1",
    threatStars: "★★★☆☆",
    description:
      "Барон Гав — соло-питбосс Цитадели. Держите танк·DPS·саппорт; щиты не спасают от pierce.",
    tip: "Держите танка впереди — между волнами живые котики восстанавливают HP, мёртвые не воскресают (D-039).",
    affixes: [
      { icon: "🛡", title: "Лай-щит", desc: "Солдаты кастуют shield" },
      { icon: "🐕", title: "Укус Стаи", desc: "Ближний урон по фронту" },
      { icon: "💥", title: "Ярость Барона", desc: "Питбосс бьёт сильнее солдат" },
      { icon: "⚡", title: "Тычок", desc: "Лёгкий добивающий удар" },
    ],
    stages: {
      // Enemy names = D-051 wave layouts (must match content/stages/mythmir_*).
      entrance: {
        art: "/stitch-assets/pve-fight/ch1-entrance.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 1/3 (СОЛДАТЫ)",
        enemies: ["Пёс-задира", "Пёс-задира", "Пёс-задира"],
        tip: "Этап 1/3 · Три бойца Железной Цитадели",
      },
      tunnel: {
        art: "/stitch-assets/pve-fight/ch1-tunnel.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 2/3 (СОЛДАТЫ)",
        enemies: ["Пёс-щитоносец", "Пёс-лучник", "Пёс-лучник"],
        tip: "Этап 2/3 · Танк + два лучника",
      },
      boss: {
        art: "/stitch-assets/pve-fight/ch1-boss.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 3/3 (ПИТБОСС СОЛО)",
        enemies: ["Барон Гав"],
        tip: "Этап 3/3 · Соло Барон Гав · пробитие брони (D-042)",
      },
    },
  },
  2: {
    title: "Ледяные Пещеры",
    shortTitle: "Пещеры",
    bossName: "Лютый Клык",
    bossRole: "Альфа северных волков",
    faction: "Северные волки",
    levelPill: "Уровень Кампании: 2",
    threatStars: "★★★★☆",
    description:
      "Лютый Клык прыгает в тыл; за ним два хила. Снеси хилов, танком закрывай прыжки.",
    tip: "Между уровнями HP живых восстанавливается полностью; не теряйте саппорт до питбосса.",
    affixes: [
      { icon: "❄", title: "Иней", desc: "Короткий weak вместо жёсткого stun" },
      { icon: "🐺", title: "Ледяной Коготь", desc: "Урон по фронту" },
      { icon: "🗡", title: "Вой Инея", desc: "Щит / давление" },
      { icon: "💎", title: "Шаман", desc: "Хил союзникам-врагам" },
    ],
    stages: {
      entrance: {
        art: "/stitch-assets/pve-fight/ch2-entrance.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 1/3 (СОЛДАТЫ)",
        enemies: ["Волк-лучник", "Шаман инея", "Волк-лучник"],
        tip: "Этап 1/3 · Лучник · хил · лучник",
      },
      tunnel: {
        art: "/stitch-assets/pve-fight/ch2-tunnel.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 2/3 (СОЛДАТЫ)",
        enemies: ["Волк-лучник", "Волк-лучник", "Волк-лучник"],
        tip: "Этап 2/3 · Три лучника (center + taunt)",
      },
      boss: {
        art: "/stitch-assets/pve-fight/ch2-boss.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 3/3 (ХИЛ · БОСС · ХИЛ)",
        enemies: ["Шаман инея", "Лютый Клык", "Шаман инея"],
        tip: "Этап 3/3 · Босс прыгает в тыл · сначала хилы, танк держит (D-042)",
      },
    },
  },
  3: {
    title: "Алая Псарня",
    shortTitle: "Псарня",
    bossName: "Алый Вожак",
    bossRole: "Вожак Алой Стаи и Углежор",
    faction: "Красные псы",
    levelPill: "Уровень Кампании: 3",
    threatStars: "★★★★☆",
    description:
      "Яростный вожак в багровых латах. Ведёт углежуев и искромётов Алой Псарни; удары прожигают щиты и давят тыл.",
    tip: "Держите танка впереди и лечите саппортом — Алый Вожак бьёт сильно, но проходим на стартерах без шмоток (D-039).",
    affixes: [
      { icon: "🔥", title: "Алый Рык", desc: "Давление по фронту" },
      { icon: "🦴", title: "Угольный Коготь", desc: "Сильный одиночный удар" },
      { icon: "🛡", title: "Щит Стаи", desc: "Солдаты прикрывают вожака" },
      { icon: "⚡", title: "Искра", desc: "Лёгкий добивающий тычок" },
    ],
    stages: {
      entrance: {
        art: "/stitch-assets/pve-fight/ch3-entrance.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 1/3 (СОЛДАТЫ)",
        enemies: ["Пёс-углежуй", "Алый щитоносец", "Пёс-углежуй"],
        tip: "Этап 1/3 · Боец · танк · боец",
      },
      tunnel: {
        art: "/stitch-assets/pve-fight/ch3-tunnel.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 2/3 (СОЛДАТЫ)",
        enemies: ["Пёс-искромёт", "Алый щитоносец", "Пёс-искромёт"],
        tip: "Этап 2/3 · Убийца · танк · убийца",
      },
      boss: {
        art: "/stitch-assets/pve-fight/ch3-boss.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 3/3 (ТАНК · БОСС · ТАНК)",
        enemies: ["Алый щитоносец", "Алый Вожак", "Алый щитоносец"],
        tip: "Этап 3/3 · Снимите одного танка, чтобы добраться до вожака (D-042)",
      },
    },
  },
  4: {
    title: "Чумные Склепы",
    shortTitle: "Склепы",
    bossName: "Некропёс Мор",
    bossRole: "Владыка Гнили",
    faction: "Зомби",
    levelPill: "Уровень Кампании: 4",
    threatStars: "★★★★★",
    description:
      "Убийцы травят случайных; яд только копится. Некро хилит, пока они живы — потом бьёт в тыл.",
    tip: "Не теряйте танка до питбосса — мёртвые котики не воскресают до конца главы (D-039).",
    affixes: [
      { icon: "🧪", title: "Гниль", desc: "Давление DoT-тематикой (баланс soft)" },
      { icon: "💀", title: "Трупный Удар", desc: "Сильный центр" },
      { icon: "🛡", title: "Гнилой Страж", desc: "Фронт держит" },
      { icon: "🥩", title: "Носитель", desc: "Хил союзникам-врагам" },
    ],
    stages: {
      entrance: {
        art: "/stitch-assets/pve-fight/ch4-entrance.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 1/3 (СОЛДАТЫ)",
        enemies: ["Трупный мясник", "Ядовитый коготь", "Трупный мясник"],
        tip: "Этап 1/3 · Боец · убийца · боец",
      },
      tunnel: {
        art: "/stitch-assets/pve-fight/ch4-tunnel.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 2/3 (СОЛДАТЫ)",
        enemies: ["Трупный мясник", "Ядовитый коготь", "Трупный мясник"],
        tip: "Этап 2/3 · Боец · убийца · боец (сильнее)",
      },
      boss: {
        art: "/stitch-assets/pve-fight/ch4-boss.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 3/3 (УБИЙЦЫ + НЕКРО)",
        enemies: ["Ядовитый коготь", "Некропёс Мор", "Ядовитый коготь"],
        tip: "Этап 3/3 · Яд стекается · после убийц некро бьёт тыл (D-043)",
      },
    },
  },
  5: {
    title: "Призрачный Чертог",
    shortTitle: "Чертог",
    bossName: "Фантом Гул",
    bossRole: "Лорд Бестелесных Душ",
    faction: "Призраки",
    levelPill: "Уровень Кампании: 5 (ФИНАЛ)",
    threatStars: "★★★★★",
    description:
      "Фантом Гул рубит тыл + AoE. Снимите хил или закройте танком — иначе вырежет саппорт.",
    tip: "После боя котики устают: Таверна или 5–10 мин ожидания (stub D-039).",
    affixes: [
      { icon: "👻", title: "Фаза", desc: "Эфирные удары" },
      { icon: "⚔", title: "Клинок Душ", desc: "Сильный центр" },
      { icon: "⛓", title: "Цепь Склепа", desc: "Давление по фронту" },
      { icon: "🌌", title: "Слабость", desc: "Короткий weak" },
    ],
    stages: {
      // Andrew order: graveyard → ghost gallery → spectral crypt (cel remakes).
      entrance: {
        art: "/stitch-assets/pve-fight/ch5-entrance.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 1/3 (СОЛДАТЫ)",
        enemies: ["Могильный страж", "Клинок душ", "Блуждающий огонёк"],
        tip: "Этап 1/3 · Танк · боец · хил",
      },
      tunnel: {
        art: "/stitch-assets/pve-fight/ch5-tunnel.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 2/3 (СОЛДАТЫ)",
        enemies: ["Клинок душ", "Блуждающий огонёк", "Клинок душ"],
        tip: "Этап 2/3 · Боец · хил · боец",
      },
      boss: {
        art: "/stitch-assets/pve-fight/ch5-boss.webp?v=cel25",
        enemyTitle: "СТАЯ · ВОЛНА 3/3 (ТАНК · БОСС · ХИЛ)",
        enemies: ["Могильный страж", "Фантом Гул", "Блуждающий огонёк"],
        tip: "Этап 3/3 · Танк спереди, рубящий босс, хил сзади (D-042)",
      },
    },
  },
};

function pveChapterData(chapter = state.pveChapter) {
  const n = Math.max(1, Math.min(5, Number(chapter) || 1));
  return PVE_LOAD_CHAPTERS[n] || PVE_LOAD_CHAPTERS[1];
}

function pveNormalizeStage(stage) {
  const s = String(stage || "entrance");
  return PVE_STAGES.includes(s) ? s : "entrance";
}

/** Map PvE UI stage → mythmir_{ch}_f{1..3} (D-039). */
function pveStageId(chapter = state.pveChapter, stage = state.pveStage) {
  const ch = Math.max(1, Math.min(5, Number(chapter) || 1));
  const st = pveNormalizeStage(stage);
  const f = st === "tunnel" ? 2 : st === "boss" ? 3 : 1;
  return `mythmir_${ch}_f${f}`;
}

function resetPveCarryAlive() {
  state.pveCarryAlive = [true, true, true];
}

function syncPveCarryFromBattle(battle) {
  if (!battle?.units) return;
  // Prefer numeric side===0 (devapi statediff); fall back to id prefix.
  const p1 = battle.units.filter(
    (u) => u.side === 0 || u.side === "p1" || String(u.id || "").startsWith("p1_"),
  );
  const next = [false, false, false];
  for (let j = 0; j < 3; j++) {
    const u = p1[j];
    next[j] = !!(u && u.alive);
  }
  state.pveCarryAlive = next;
}

function pveFatigueSec() {
  const n = Number(state.liveOps?.limits?.pve_fatigue_sec);
  return Number.isFinite(n) && n > 0 ? n : 420;
}

function pveFatigueStub() {
  const v = state.liveOps?.limits?.pve_fatigue_stub;
  return v !== false; // default stub on
}

function markPveFatigue() {
  state.pveFatigueUntil = Date.now() + pveFatigueSec() * 1000;
  toast(t("pve.fatigue.tip", "Котики устали после боя · молоко в Таверне или подождите 5–10 мин (stub)"));
}

function clearPveFatigueStub() {
  state.pveFatigueUntil = 0;
  toast(t("pve.fatigue.cleared", "Усталость снята молоком на льду (stub)"));
}

function pveFatigueActive() {
  return Number(state.pveFatigueUntil || 0) > Date.now();
}

function pveStageArt(chapter = state.pveChapter, stage = state.pveStage) {
  const data = pveChapterData(chapter);
  const st = pveNormalizeStage(stage);
  const art =
    data.stages?.[st]?.art ||
    `/stitch-assets/pve-fight/ch${Math.max(1, Math.min(5, Number(chapter) || 1))}-entrance.webp?v=cel25`;
  // Cel remakes of Andrew chapter plates — bust immutable CDN/browser cache.
  return String(art).replace(/\?v=[^&]*/, "") + "?v=cel6";
}

/** Open PvE campaign load sheet (chapter backdrop), then CreatePvE from «В бой». */
function openPveLoad() {
  state.battleMode = "pve";
  const n = Math.max(1, Math.min(5, Number(state.pveChapter) || 1));
  state.pveChapter = n;
  navigate("pve_load", { primary: "combat" });
  preloadPveFightAssets(n);
}

function setPveLoadProgress(pct) {
  const n = Math.max(0, Math.min(100, Math.round(pct)));
  const bar = $("pveLoadBar");
  const pctText = $("pveLoadPctText");
  const sync = $("pveLoadSyncPct");
  const stage = $("pveLoadStageText");
  if (bar) bar.style.width = `${n}%`;
  if (pctText) pctText.textContent = `${n}%`;
  if (sync) sync.textContent = `${n}%`;
  if (stage) {
    stage.textContent =
      n >= 100
        ? "Врата распахнуты! Бой готов."
        : "Подготовка арены и бросков инициативы…";
  }
  state.pveLoadPct = n;
}

function applyPveLoadChapter(chapter) {
  const n = Math.max(1, Math.min(5, Number(chapter) || 1));
  if (n !== Number(state.pveChapter)) {
    state.pveStage = "entrance";
    resetPveCarryAlive();
  }
  state.pveChapter = n;
  if (!state.pveStage) state.pveStage = "entrance";
  state.selectedStageId = pveStageId(n, state.pveStage);
  const data = pveChapterData(n);
  document.querySelectorAll("#viewPveLoad .pve-load-bg").forEach((img) => {
    const ch = Number(img.getAttribute("data-chapter") || 0);
    const on = ch === n;
    img.classList.toggle("is-active", on);
    // Only the active chapter sheet is eager; others stay lazy (perf).
    if (on) {
      img.loading = "eager";
      img.fetchPriority = "high";
      preloadPveFightAssets(n);
    } else {
      img.loading = "lazy";
      img.fetchPriority = "low";
    }
  });
  document.querySelectorAll("#viewPveLoad .pve-load-chapter-btn").forEach((btn) => {
    const ch = Number(btn.getAttribute("data-pve-chapter") || 0);
    btn.classList.toggle("is-active", ch === n);
  });
  const setText = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  setText("pveLoadLevelPill", data.levelPill);
  setText("pveLoadFactionPill", `Фракция: ${data.faction}`);
  setText("pveLoadThreat", data.threatStars);
  setText("pveLoadArenaTitle", data.title);
  setText("pveLoadBossRole", data.bossRole);
  setText("pveLoadBossName", data.bossName);
  setText("pveLoadBossDesc", data.description);
  setText("pveLoadBossTab", `Пит-Босс ${data.bossName}`);
  // Wave strip = 3 fights per chapter (entrance / tunnel / boss)
  const waves = document.querySelectorAll("#viewPveLoad .pve-load-waves > span:not(.pve-load-wave-arrow)");
  if (waves.length >= 3) {
    waves[0].textContent = "Волна 1";
    waves[1].textContent = "Волна 2";
    waves[2].textContent = `Волна 3 · ${data.bossName}`;
    waves[2].id = "pveLoadBossTab";
  }
  const tip = $("pveLoadTip");
  if (tip) tip.innerHTML = `<strong>Совет Сэнсэя:</strong> ${data.tip}`;
  const grid = $("pveLoadAffixes");
  if (grid) {
    grid.innerHTML = (data.affixes || [])
      .map(
        (a) => `<div class="pve-load-affix"><span aria-hidden="true">${a.icon}</span><div><strong>${a.title}</strong><em>${a.desc}</em></div></div>`
      )
      .join("");
  }
  const card = $("pveLoadBossCard");
  if (card) {
    card.style.opacity = "0";
    card.style.transform = "translateY(8px)";
    requestAnimationFrame(() => {
      card.style.opacity = "1";
      card.style.transform = "translateY(0)";
    });
  }
}

function startPveLoadSync() {
  clearInterval(state.pveLoadTimer);
  setPveLoadProgress(0);
  let pct = 0;
  state.pveLoadTimer = setInterval(() => {
    if (state.tab !== "pve_load") {
      clearInterval(state.pveLoadTimer);
      state.pveLoadTimer = null;
      return;
    }
    pct = Math.min(100, pct + 4 + Math.floor(Math.random() * 6));
    setPveLoadProgress(pct);
    if (pct >= 100) {
      clearInterval(state.pveLoadTimer);
      state.pveLoadTimer = null;
      toast("Арена готова · синхронизация колод 100%");
    }
  }, 120);
}

function bindPveLoad() {
  const root = $("viewPveLoad");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.querySelectorAll("[data-pve-chapter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyPveLoadChapter(btn.getAttribute("data-pve-chapter"));
    });
  });
  $("pveLoadGo")?.addEventListener("click", () => pveLoadStart());
  $("pveLoadBack")?.addEventListener("click", () => {
    clearInterval(state.pveLoadTimer);
    state.pveLoadTimer = null;
    navigate("yard", { primary: "combat" });
  });
  document.addEventListener("keydown", (ev) => {
    if (state.tab !== "pve_load") return;
    if (ev.target.closest?.("input, textarea")) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      pveLoadStart();
    } else if (ev.code === "Escape") {
      ev.preventDefault();
      $("pveLoadBack")?.click();
    } else if (ev.code === "Tab") {
      ev.preventDefault();
      const next = (Number(state.pveChapter) || 1) + 1;
      applyPveLoadChapter(next > 5 ? 1 : next);
    }
  });
}

function renderPveLoad() {
  applyPveLoadChapter(state.pveChapter || 1);
  bindPveLoad();
  if (!state.pveLoadTimer) startPveLoadSync();
}

async function pveLoadStart() {
  if (state.tab === "pve_load" && (state.pveLoadPct || 0) < 100) {
    setPveLoadProgress(100);
    clearInterval(state.pveLoadTimer);
    state.pveLoadTimer = null;
  }
  clearInterval(state.pveLoadTimer);
  state.pveLoadTimer = null;
  state.battleMode = "pve";
  // Always wave 1 from load CTA; f2/f3 only via in-fight auto-advance (pitboss = f3 only).
  state.pveStage = "entrance";
  state.selectedStageId = pveStageId(state.pveChapter, "entrance");
  resetPveCarryAlive();
  if (pveFatigueActive()) {
    // SL stub: tip only — do not hard-block when pve_fatigue_stub=true (D-039).
    toast(t("pve.fatigue.active", "Отряд устал (stub) · можно идти в бой; LiveOps pve_fatigue_stub"));
    if (!pveFatigueStub()) {
      toast(t("pve.fatigue.tip", "Котики устали после боя · молоко в Таверне или подождите 5–10 мин (stub)"));
      const goBlocked = $("pveLoadGo");
      if (goBlocked) goBlocked.textContent = "В БОЙ";
      return;
    }
  }
  const go = $("pveLoadGo");
  if (go) go.textContent = "ВХОД В БОЙ…";
  await startYard(false);
}

function applyPveFightStage(stage) {
  const st = pveNormalizeStage(stage);
  state.pveStage = st;
  const chapter = Math.max(1, Math.min(5, Number(state.pveChapter) || 1));
  const data = pveChapterData(chapter);
  const stageData = data.stages?.[st] || data.stages.entrance;
  const bg = $("pveFightBg");
  if (bg) {
    bg.src = stageData.art || pveStageArt(chapter, st);
    bg.setAttribute("data-stage", st);
    bg.setAttribute("data-chapter", String(chapter));
  }
  document.querySelectorAll("#viewPveFight .pve-fight-stage-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-pve-stage") === st);
  });
  const setText = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  setText("pveFightCampaignTitle", `Уровень ${chapter} · ${data.title}`);
  setText("pveFightBossBadge", st === "boss" ? `ВОЛНА 3 · ${data.bossName}` : `ВОЛНА ${PVE_STAGE_META[st].short}`);
  setText("pveFightEnemyTitle", stageData.enemyTitle || `СТАЯ · ВОЛНА`);
  setText("pveFightEnemy1", stageData.enemies?.[0] || "Враг");
  setText("pveFightEnemy2", stageData.enemies?.[1] || "Враг");
  setText("pveFightEnemy3", stageData.enemies?.[2] || "Враг");
  setText("pveFightStageTip", stageData.tip || PVE_STAGE_META[st].label);
}

function bindPveFight() {
  const root = $("viewPveFight");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.querySelectorAll("[data-pve-stage]").forEach((btn) => {
    btn.addEventListener("click", () => applyPveFightStage(btn.getAttribute("data-pve-stage")));
  });
  root.querySelectorAll(".pve-fight-card").forEach((card) => {
    card.addEventListener("click", () => card.classList.toggle("is-selected"));
  });
  $("pveFightEndTurn")?.addEventListener("click", () => {
    toast(t("pve.fight.end", "Ход подтверждён · очередь карт (paint)"));
  });
  $("pveFightSurrender")?.addEventListener("click", () => {
    state.battle = null;
    navigate("yard", { primary: "combat" });
  });
  document.addEventListener("keydown", (ev) => {
    if (logicalViewId() !== "viewPveFight") return;
    if (ev.target.closest?.("input, textarea")) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      $("pveFightEndTurn")?.click();
    } else if (ev.code === "Escape") {
      ev.preventDefault();
      $("pveFightSurrender")?.click();
    } else if (ev.code === "Digit1") {
      applyPveFightStage("entrance");
    } else if (ev.code === "Digit2") {
      applyPveFightStage("tunnel");
    } else if (ev.code === "Digit3") {
      applyPveFightStage("boss");
    }
  });
}

function renderPveFight() {
  applyPveFightStage(state.pveStage || "entrance");
  bindPveFight();
  // C4: stub chrome only — do not dual-paint wire battle; tip if opened live.
  const tipEl = $("pveFightStageTip");
  if (tipEl) {
    tipEl.textContent = state.battle
      ? "Live Мифмир идёт в HUD тренировки (practice_fight). Этот экран — chrome stub."
      : tipEl.textContent;
  }
}

/** Arena squads = collection presets (COL_SQUADS: PvE · PvP · Данж · Рейд). */
const PVP_DPS_ROLES = new Set(["fighter", "assassin", "ranger", "mage"]);
const PVP_FOE_NAMES = ["Свора Гладиаторов", "Клык Арены", "Тень Колизея", "Рёв Трибун", "Лапы Судьбы"];

function pickRandomItem(list) {
  if (!list?.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}

/** Collection preset index selected for PvP lobby (0=PvE, 1=PvP). */
function pvpArenaPresetIndex() {
  const n = Number(state.pvpArenaSquadId);
  if (Number.isFinite(n) && n >= 0 && n < COL_SQUADS) return n;
  return Math.min(1, Math.max(0, COL_SQUADS - 1));
}

/** MM stub: random tank + DPS + support from all shop cats. */
function rollPvpOpponentTeam(excludeIds = []) {
  const exclude = new Set(excludeIds || []);
  const pool = Object.values(PRACTICE_HEROES);
  const byRole = (pred) => {
    const all = pool.filter(pred);
    const fresh = all.filter((h) => !exclude.has(h.templateId));
    return fresh.length ? fresh : all;
  };
  const tank = pickRandomItem(byRole((h) => h.role === "tank"));
  const dps = pickRandomItem(byRole((h) => PVP_DPS_ROLES.has(h.role)));
  const support = pickRandomItem(byRole((h) => h.role === "support"));
  return [tank, dps, support].map((h) => h?.templateId).filter(Boolean);
}

function ensurePvpSquad() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  let pi = pvpArenaPresetIndex();
  let tids = collectionPresetTemplateIds(pi);
  if (!tids || tids.length !== 3) {
    for (let i = 0; i < COL_SQUADS; i++) {
      const alt = collectionPresetTemplateIds(i);
      if (alt && alt.length === 3) {
        pi = i;
        tids = alt;
        break;
      }
    }
  }
  state.pvpArenaSquadId = String(pi);
  if (tids && tids.length === 3) {
    state.pvpSquad = tids;
  } else if (!Array.isArray(state.pvpSquad) || state.pvpSquad.length !== 3) {
    const starters = typeof combatStarterIds === "function" ? combatStarterIds() : STARTERS;
    state.pvpSquad =
      starters.length === 3
        ? [...starters]
        : ["shop_tank_fire", "shop_fighter_fire", "shop_support_water"];
  }
  return state.pvpSquad;
}

function applyPvpArenaSquad(id) {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = Math.max(0, Math.min(COL_SQUADS - 1, Number(id)));
  if (!Number.isFinite(Number(id))) return false;
  const preset = state.profile?.presets?.[pi];
  const filled = (preset?.catIds || []).filter(Boolean).length;
  if (filled < 3) {
    toast("В этом отряде меньше 3 котиков — доберите в Коллекции");
    return false;
  }
  state.pvpArenaSquadId = String(pi);
  const tids = collectionPresetTemplateIds(pi);
  if (tids && tids.length === 3) state.pvpSquad = tids;
  state.pvpOpponentTeam = null;
  state.pvpOpponentName = "";
  return true;
}

function pvpRosterEntry(templateId) {
  const hero = practiceHeroByTemplate(templateId);
  const meta = starterMeta(templateId);
  const role = hero?.role || meta.role || "?";
  const el = practiceElementOf(hero || { templateId }) || meta.element || "";
  const roleRu = hero?.roleRu || CAT_ROLE_RU[role] || role;
  const elRu = CAT_ELEMENT_RU[el] || el;
  const hp = Number(hero?.hp) || 30;
  return {
    templateId,
    name: hero?.short || hero?.name || catSheetName({ templateId }),
    fullName: hero?.name || catSheetName({ templateId }),
    role: elRu ? `${roleRu} · ${elRu}` : roleRu,
    roleRu,
    roleKey: role,
    lvl: hero?.lvl || 1,
    hp,
    hpLabel: `${hp} HP`,
    art: catHeroBattleArt(templateId) || catHeroArt(templateId) || "/stitch-assets/cat-heroes/battle/fighter-fire.webp?v=cel28",
    bm: hero?.bm || 4500,
  };
}

/** Visual L→R тыл · центр · авангард from sim [front, mid, rear]. */
function pvpVisualRoster(teamIds) {
  const ids = Array.isArray(teamIds) ? teamIds : [];
  return PRACTICE_VISUAL_LANES.map((i) => ids[i])
    .filter(Boolean)
    .map(pvpRosterEntry);
}

/** Enemy load/fight L→R = авангард · центр · тыл (tank nearest VS) — raw sim, no PRACTICE_VISUAL_LANES. */
function pvpFoeRoster(teamIds) {
  return (Array.isArray(teamIds) ? teamIds : []).filter(Boolean).map(pvpRosterEntry);
}

function pvpActiveSquadName() {
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const pi = pvpArenaPresetIndex();
  const preset = state.profile?.presets?.[pi];
  return preset?.name || COL_SQUAD_NAMES[pi] || "PvP";
}

/** Open ranked duel load sheet after MM stub finds a foe. */
function openPvpLoad() {
  if (!pvpUnlocked()) {
    showGateTip(t("gate.tip.pvp", "PvP откроется после 3 побед в Мифмире или тренировке"));
    return;
  }
  ensurePvpSquad();
  if (!Array.isArray(state.pvpOpponentTeam) || state.pvpOpponentTeam.length !== 3) {
    state.pvpOpponentTeam = rollPvpOpponentTeam(state.pvpSquad);
    state.pvpOpponentName = pickRandomItem(PVP_FOE_NAMES) || "Свора Гладиаторов";
  }
  state.pvpStarting = false;
  navigate("pvp_load", { primary: "combat" });
}

function setPvpLoadProgress(pct) {
  const n = Math.max(0, Math.min(100, Math.round(pct)));
  const bar = $("pvpLoadBar");
  const label = $("pvpLoadBarLabel");
  const arena = $("pvpLoadArenaPct");
  if (bar) bar.style.width = `${n}%`;
  if (label) label.textContent = `Синхронизация колод: ${n}%`;
  if (arena) arena.textContent = `${n}%`;
  state.pvpLoadPct = n;
}

/** Desired face from art path (D-040): cats → right; dojo/monsters → left. */
function desiredFaceFromArtSrc(src) {
  const path = String(src || "");
  if (path.includes("/dojo/") || path.includes("/monsters/")) return "left";
  return "right";
}

function pvpLoadRosters() {
  ensurePvpSquad();
  if (!Array.isArray(state.pvpOpponentTeam) || state.pvpOpponentTeam.length !== 3) {
    state.pvpOpponentTeam = rollPvpOpponentTeam(state.pvpSquad);
  }
  if (!state.pvpOpponentName) {
    state.pvpOpponentName = pickRandomItem(PVP_FOE_NAMES) || "Свора Гладиаторов";
  }
  return {
    ally: pvpVisualRoster(state.pvpSquad),
    foe: pvpFoeRoster(state.pvpOpponentTeam),
  };
}

/** Stitch pvp_versus_3v3 card plate (framed portrait + role + HP). D-037: load uses studio art. */
function pvpLoadCardHtml(c, desiredFace = "right") {
  const safeName = String(c.fullName || c.name || "").replace(/"/g, "&quot;");
  const role = String(c.roleRu || c.role || "").replace(/</g, "");
  const src = c.art || "";
  const lvl = c.lvl || 1;
  const hp = Number(c.hp) || 0;
  // D-047: load roster side → toward center (ally right, foe left).
  const face = spriteFaceHtml(`<img alt="${safeName}" src="${src}"/>`, {
    artSrc: src,
    desiredFace,
  });
  return `<li>
<figure>
${face}
<span class="pvp-load-role">${role}</span>
<span class="pvp-load-lvl">${lvl}</span>
</figure>
<b title="${safeName}">${c.name || safeName}</b>
<div class="pvp-load-hp"><span>HP</span><em>${formatSheetNum(hp)}</em></div>
<div class="pvp-load-hp-bar" aria-hidden="true"><i></i></div>
</li>`;
}

function renderPvpLoad() {
  const ally = $("pvpLoadAllyList");
  const enemy = $("pvpLoadEnemyList");
  const { ally: allyRoster, foe: foeRoster } = pvpLoadRosters();
  if (ally) ally.innerHTML = allyRoster.map((c) => pvpLoadCardHtml(c, "right")).join("");
  if (enemy) enemy.innerHTML = foeRoster.map((c) => pvpLoadCardHtml(c, "left")).join("");
  const sumBm = (rows) => rows.reduce((n, c) => n + (c.bm || 0), 0);
  const allyName = `«${pvpActiveSquadName()}»`;
  const foeName = `«${state.pvpOpponentName || "Свора Гладиаторов"}»`;
  const allyBmTxt = `${formatSheetNum(sumBm(allyRoster))} БМ`;
  const foeBmTxt = `${formatSheetNum(sumBm(foeRoster))} БМ`;
  const setText = (id, text) => {
    const el = $(id);
    if (el) el.textContent = text;
  };
  setText("pvpLoadAllyName", allyName);
  setText("pvpLoadEnemyName", foeName);
  setText("pvpLoadAllyBm", allyBmTxt);
  setText("pvpLoadEnemyBm", foeBmTxt);
  bindPvpLoad();
  if (!state.pvpLoadTimer) startPvpLoadSync();
}
function startPvpLoadSync() {
  clearInterval(state.pvpLoadTimer);
  setPvpLoadProgress(0);
  state.battleMode = "pvp";
  preloadScreenBgs("pvpLoad", "pvpLoadTeams", "arenaInterior");
  prefetchSquadCardArt(combatSquadForPrefetch());
  let pct = 0;
  state.pvpLoadTimer = setInterval(() => {
    if (state.tab !== "pvp_load") {
      clearInterval(state.pvpLoadTimer);
      state.pvpLoadTimer = null;
      return;
    }
    pct = Math.min(100, pct + 4 + Math.floor(Math.random() * 6));
    setPvpLoadProgress(pct);
    if (pct >= 100) {
      clearInterval(state.pvpLoadTimer);
      state.pvpLoadTimer = null;
      toast("Арена готова · синхронизация колод 100%");
      pvpStart();
    }
  }, 120);
}

function bindPvpLoad() {
  const root = $("viewPvpLoad");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  $("pvpLoadGo")?.addEventListener("click", () => pvpStart());
  $("pvpLoadBack")?.addEventListener("click", () => {
    clearInterval(state.pvpLoadTimer);
    state.pvpLoadTimer = null;
    state.pvpStarting = false;
    state.pvpOpponentTeam = null;
    navigate("pvp", { primary: "combat" });
  });
  document.addEventListener("keydown", (ev) => {
    if (state.tab !== "pvp_load") return;
    if (ev.target.closest("input, textarea")) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      pvpStart();
    } else if (ev.code === "Escape") {
      ev.preventDefault();
      $("pvpLoadBack")?.click();
    }
  });
}

/** Hand cards must belong to that unit's N=6 deck (shop template). */
function verifyPvpHandCards(diff) {
  if (!diff?.hand?.length) return true;
  let ok = true;
  for (const c of diff.hand) {
    const tid = unitTemplateId(c.unitId);
    const shop = deckShopTemplate(tid);
    const stem = String(c.cardId || "").replace(/^card_/, "");
    if (shop && stem && !stem.startsWith(shop)) {
      ok = false;
      log(`PvP card mismatch: ${c.cardId} ∉ deck ${shop} (${tid})`, "pvp");
    }
  }
  if (ok) log(`PvP hand ok · ${diff.hand.length} карт под героев`, "pvp");
  return ok;
}

function stopPvpLivePoll() {
  if (state.pvpPollTimer) {
    clearInterval(state.pvpPollTimer);
    state.pvpPollTimer = null;
  }
}

function ensurePvpLivePoll() {
  if (!state.pvpLiveHuman || !state.battle?.battleId || state.battle.result) {
    stopPvpLivePoll();
    return;
  }
  if (state.pvpPollTimer) return;
  state.pvpPollTimer = setInterval(() => {
    void pollPvpLiveOnce();
  }, 700);
}

async function pollPvpLiveOnce() {
  if (!state.pvpLiveHuman || !state.battle?.battleId || state.actionBusy || state.turnCommitPlaying) {
    return;
  }
  if (state.battle.result) {
    stopPvpLivePoll();
    return;
  }
  try {
    const seat = pvpMySeat();
    const { data } = await api(
      `/api/battle/v1/GetBattle?battleId=${encodeURIComponent(state.battle.battleId)}&seat=${seat}`,
    );
    if (!data?.battleId) return;
    const prevSeq = state.battle.seq ?? 0;
    const prevActive = state.battle.active | 0;
    const changed =
      (data.seq ?? 0) !== prevSeq ||
      (data.active | 0) !== prevActive ||
      data.result !== state.battle.result ||
      (data.turnLeftSec | 0) !== (state.battle.turnLeftSec | 0);
    if (!changed) return;
    const becameMine = prevActive !== seat && (data.active | 0) === seat && !data.result;
    await applyDiff(data, "GetBattle poll");
    if (becameMine) {
      toast(t("pvp.your_turn", "Ваш ход"));
    }
    if (data.result) stopPvpLivePoll();
  } catch (err) {
    console.warn("pvp live poll", err);
  }
}

/** Interactive PvP: bot-smoke (AI P2) or live MM shared battle (D-061). */
async function pvpStart() {
  if (state.pvpStarting) return;
  if (!pvpUnlocked()) {
    showGateTip(t("gate.tip.pvp", "PvP откроется после 3 побед в Мифмире или тренировке"));
    return;
  }
  if (!spendTicketStub()) return;
  state.pvpStarting = true;
  if (state.tab === "pvp_load" && (state.pvpLoadPct || 0) < 100) {
    setPvpLoadProgress(100);
    clearInterval(state.pvpLoadTimer);
    state.pvpLoadTimer = null;
  }
  try {
    clearInterval(state.pvpLoadTimer);
    state.pvpLoadTimer = null;
    state.battleMode = "pvp";
    ensurePvpSquad();
    const live = !!state.pvpLiveHuman && !!state.pvpMatchId;
    let team1;
    let team2;
    let matchId;
    let seat = 0;
    if (live) {
      team1 = Array.isArray(state.pvpTeam1) ? [...state.pvpTeam1] : [...state.pvpSquad];
      team2 = Array.isArray(state.pvpTeam2) ? [...state.pvpTeam2] : [...(state.pvpOpponentTeam || [])];
      matchId = state.pvpMatchId;
      seat = pvpMySeat();
      if (team1.length !== 3 || team2.length !== 3) {
        throw new Error("live PvP teams incomplete");
      }
      toast(t("pvp.live.sync", "PvP · общий бой · ходы по очереди"));
    } else {
      state.pvpLiveHuman = false;
      state.pvpSeat = 0;
      state.pvpMatchId = "";
      team1 = [...state.pvpSquad];
      team2 =
        Array.isArray(state.pvpOpponentTeam) && state.pvpOpponentTeam.length === 3
          ? [...state.pvpOpponentTeam]
          : rollPvpOpponentTeam(team1);
      state.pvpOpponentTeam = team2;
      matchId = `web_${Date.now()}`;
      toast(
        t(
          "pvp.smoke.ai",
          "PvP smoke: соперник — скриптовый AI (общий MM позже)",
        ),
      );
    }
    // Seed from matchId so both seats request the same create (idempotent join).
    let seed = Date.now() % 1e9;
    if (live) {
      seed = 0;
      for (let i = 0; i < matchId.length; i++) seed = (seed * 31 + matchId.charCodeAt(i)) >>> 0;
      if (!seed) seed = 20261104;
    }
    const createBody = {
      matchId,
      team1,
      team2,
      seed,
      autoPlay: false,
      humanP2: live,
      turnTimerSec: live ? BATTLE_TURN_TIMER_PVE_PVP_SEC : 0,
      teamGear1: teamGearForTemplates(team1, "pvp"),
      teamGear2: teamGearForTemplates(team2, "pvp"),
    };
    if (live) createBody.seat = seat;
    const { data } = await api("/api/battle/v1/CreatePvP", {
      method: "POST",
      body: JSON.stringify(createBody),
    });
    if ((data.active | 0) === seat) verifyPvpHandCards(data);
    state.pvpAutoBattle = false;
    resetPvpFightPots();
    await applyDiff(data, live ? "CreatePvP live" : "CreatePvP");
    if (live) ensurePvpLivePoll();
  } catch (err) {
    log(`PvP fail: ${err.message}`, "pvp");
    alert(err.message);
  } finally {
    state.pvpStarting = false;
  }
}

function renderAll() {
  syncMvpBetaBodyClass();
  renderLocale();
  renderCurrency();
  renderTabs();

  const lo = $("liveopsPill");
  if (lo && state.liveOps) {
    lo.textContent = `LiveOps v${state.liveOpsMeta.version} · ${state.liveOpsMeta.alg || "?"} · ${CLIENT_REGION}`;
    lo.className = "status-pill mythfel-debug-pill ok";
  }

  const viewId = logicalViewId();
  showView(viewId);
  bindStitchNav($(viewId));

  if (viewId === "viewBossDungeon") {
    renderDungeonLobby();
  }

  if (viewId === "viewPracticeFight" && state.battle && !state.battle.result) {
    // C3: stitch fight is SoT paint — skip dual wire renderBattle.
    renderPracticeFight();
    bindPracticeFight();
    return;
  }
  if (viewId === "viewPvpFight" && state.battle && !state.battle.result) {
    renderPvpFight();
    bindPvpFight();
    return;
  }
  if (viewId === "viewRaidBattle") {
    // Preview or live boss wing — same 12-legion board + D-052 tray (no #appNav).
    if (!(state.battle && !state.battle.result && state.battleMode === "boss")) {
      state.raidBattlePreview = true;
    }
    renderRaidBattleStub();
    bindRaidBattleStub();
    return;
  }
  if (viewId === "viewBattle" && state.battle && !state.battle.result) {
    renderBattle();
    return;
  }
  if (viewId === "viewPveLoad") {
    renderPveLoad();
    return;
  }
  if (viewId === "viewPveFight") {
    // C4: painted PvE fight is stub chrome — live Mythmir uses practice HUD.
    renderPveFight();
    return;
  }
  if (viewId === "viewPvpLoad") {
    renderPvpLoad();
    return;
  }
  if (viewId === "viewPvpVictory") {
    renderPvpVictory();
    return;
  }
  if (viewId === "viewPveVictory") {
    renderPveVictory();
    return;
  }
  if (viewId === "viewVictoryHall") {
    renderVictoryHall();
    return;
  }
  if (viewId === "viewResultWin" || viewId === "viewResultLose") {
    renderResult();
    return;
  }
  if (viewId === "viewSoonFarm") {
    renderSoon();
    renderFarm();
    return;
  }
  if (viewId === "viewSoonClan") {
    renderClanPanel();
    return;
  }
  if (viewId === "viewSoon") {
    renderSoon();
    return;
  }

  switch (state.tab) {
    case "hub":
      renderHub();
      bindHubPortals();
      break;
    case "login":
      break;
    case "settings":
      renderSettings();
      break;
    case "home":
      renderHome();
      break;
    case "heroes":
      bindHeroesCodex();
      break;
    case "gear":
      renderBarn();
      break;
    case "craft":
      renderCraftStock();
      break;
    case "equip_cards":
      renderEquipCards();
      break;
    case "practice":
      renderUnlockProgress();
      bindPracticeFightCtas();
      break;
    case "battle_hub":
      bindBattleHub();
      renderBattleHub();
      break;
    case "codex":
      renderCodex();
      break;
    case "breeding":
      renderBreeding();
      break;
    case "yard":
    case "pve":
      renderYard();
      bindYardForm();
      break;
    case "formation":
      renderFormation();
      break;
    case "boss_dungeon":
    case "boss_raid":
      state.raidBattlePreview = false;
      // Keep overlay if load bar is running; otherwise scrub leftover state.
      if (!state.raidLoadTimer) showRaidLoad(false);
      renderBossFirst();
      bindBattleModeLobbies();
      break;
    case "raid_battle":
      state.raidBattlePreview = true;
      renderRaidBattleStub();
      bindRaidBattleStub();
      break;
    case "pvp":
      if ($("pvpEyebrow")) $("pvpEyebrow").textContent = t("hub.tab.pvp");
      if ($("pvpTitle")) $("pvpTitle").textContent = t("hub.tab.pvp");
      renderUnlockProgress();
      bindPvpArena();
      renderPvpArena();
      break;
    case "collection":
      if ($("colEyebrow")) $("colEyebrow").textContent = t("hub.tab.collection");
      if ($("colTitle")) $("colTitle").textContent = t("hub.tab.collection");
      {
        const n = collectionRosterCats().length;
        const cap = state.collectionStub?.slotCap || 24;
        if ($("colLead")) {
          $("colLead").textContent =
            state.locale === "ru"
              ? `Коллекция: ${n} боевых / cap ${cap} (D-031 stub). Пресет local · не SoT боя.`
              : `Collection: ${n} combat / cap ${cap} (D-031 stub). Local preset · not battle SoT.`;
        }
      }
      renderCollection();
      renderStarters("collectionCards");
      break;
    case "trade_hub":
      renderTradeHub();
      break;
    case "shop":
      renderShop();
      break;
    case "market":
      renderMarket();
      break;
    case "tavern":
      renderTavern();
      break;
    case "auction":
      renderAuction();
      break;
    case "pass":
      renderPass();
      bindHubPortals();
      break;
    case "farm":
      state.soon = "farm";
      renderSoon();
      renderFarm();
      break;
    case "guild":
    case "guild_hub":
    case "guild_members":
    case "guild_tech":
    case "guild_treasury":
      renderGuild();
      bindGuildHalls();
      break;
    case "guild_battle":
      renderGuild();
      bindBattleModeLobbies();
      break;
    case "chat_friends":
      renderFriendsSocial();
      break;
    case "chat_global":
      renderChatSocial();
      break;
    case "rating_players":
      renderMvpSeasonRatings();
      break;
    case "news":
      renderNews();
      break;
    case "soon_clan":
      renderClanPanel();
      break;
    default:
      break;
  }
}

/** D-031 / D-054 collection HUD stub — roster from profile, local preset persist. */
/** SL editable squads: PvE · PvP · Данж · Рейд (of presets[5] cap). */
const COL_SQUADS = 4;
const COL_SQUAD_NAMES = ["PvE", "PvP", "Данж", "Рейд"];
const COL_SQUAD_OLD_NAMES = [
  "Основной",
  "Второй эшелон",
  "Резерв",
  "Отряд 3",
  "Отряд 4",
  "Стартовый 3v3",
  "Starter 3v3",
];

function collectionRosterCats() {
  return homeRosterCats();
}

function collectionCatById(catId) {
  if (!catId) return null;
  return (state.profile?.cats || []).find((c) => c.catId === catId) || null;
}

/** Starter_* combat twins → shop_* so Origin team grid / presets match elven-18. */
function collectionMigrateStarterCatsToShop() {
  if (!state.profile || !Array.isArray(state.profile.cats)) return;
  for (const c of state.profile.cats) {
    if (!c?.templateId) continue;
    const shop = STARTER_DECK_TEMPLATE[c.templateId];
    if (!shop) continue;
    const haveShop = state.profile.cats.some((x) => x !== c && x.templateId === shop);
    if (!haveShop) c.templateId = shop;
  }
}

function collectionEnsurePresets() {
  if (!state.profile) return;
  if (!Array.isArray(state.profile.presets)) state.profile.presets = [];
  collectionMigrateStarterCatsToShop();
  const roster = collectionRosterCats();
  const ids = new Set(roster.map((c) => c.catId));
  const twinId = (catId) => {
    const cat = collectionCatById(catId);
    if (!cat) return null;
    if (ids.has(cat.catId)) return cat.catId;
    const twinTpl = STARTER_DECK_TEMPLATE[cat.templateId] || deckShopTemplate(cat.templateId);
    const twin = twinTpl && roster.find((c) => c.templateId === twinTpl || deckShopTemplate(c.templateId) === twinTpl);
    // Prefer shop twin when roster is shop-filtered; never drop an owned cat to null.
    return twin?.catId || cat.catId;
  };
  let p0 = state.profile.presets[0];
  if (!p0 || typeof p0 !== "object") {
    p0 = { name: "starter", catIds: [] };
    state.profile.presets[0] = p0;
  }
  if (!Array.isArray(p0.catIds)) p0.catIds = [];
  while (state.profile.presets.length < 5) {
    state.profile.presets.push({ name: `preset_${state.profile.presets.length + 1}`, catIds: [] });
  }
  // Map starters → shop twins on every editable squad (not only preset 0).
  for (let pi = 0; pi < COL_SQUADS; pi++) {
    const p = state.profile.presets[pi];
    if (!p || typeof p !== "object") {
      state.profile.presets[pi] = { name: COL_SQUAD_NAMES[pi], catIds: [] };
      continue;
    }
    if (!Array.isArray(p.catIds)) p.catIds = [];
    p.catIds = p.catIds.map((id) => twinId(id)).filter(Boolean);
    const uniq = [];
    for (const id of p.catIds) if (!uniq.includes(id)) uniq.push(id);
    p.catIds = uniq;
  }
  p0 = state.profile.presets[0];
  // One-shot in-session: old grant sim seed (no localStorage yet) → visual slots.
  if (!state._colVisualMigrated && collectionSlotsAreLegacySimSeed(p0.catIds)) {
    p0.catIds = [p0.catIds[2], p0.catIds[1], p0.catIds[0]];
    state._colVisualMigrated = true;
  }
  // Empty squads get one successful autopick until marked. User clears stay empty (D-056).
  if (!state._colAutopicked) state._colAutopicked = [];
  if (p0.catIds.filter(Boolean).length === 0 && roster.length && !state._colAutopicked[0]) {
    const ids = collectionAutopickSquad(roster, new Set());
    if (ids.length) {
      p0.catIds = ids;
      collectionMarkAutopicked(0);
    }
  } else if (
    p0.catIds.filter(Boolean).length === 0 &&
    roster.length &&
    state._colAutopicked[0] &&
    !(state.profile.presets || []).slice(1, COL_SQUADS).some((p) => (p?.catIds || []).filter(Boolean).length)
  ) {
    // Heal: all squads empty but marked — reseed (mvp wipe / bad twin pass).
    state._colAutopicked = [];
    const ids = collectionAutopickSquad(roster, new Set());
    if (ids.length) {
      p0.catIds = ids;
      collectionMarkAutopicked(0);
    }
  }
  for (let pi = 0; pi < COL_SQUADS; pi++) {
    const p = state.profile.presets[pi];
    if (
      !p.name ||
      p.name === "starter" ||
      /^preset_/.test(p.name) ||
      COL_SQUAD_OLD_NAMES.includes(p.name)
    ) {
      p.name = COL_SQUAD_NAMES[pi];
    }
    if (!Array.isArray(p.catIds)) p.catIds = [];
    if (pi > 0 && p.catIds.filter(Boolean).length === 0 && roster.length && !state._colAutopicked[pi]) {
      const used = new Set();
      for (let pJ = 0; pJ < pi; pJ++) {
        for (const id of state.profile.presets[pJ]?.catIds || []) if (id) used.add(id);
      }
      const ids = collectionAutopickSquad(roster, used);
      if (ids.length) {
        p.catIds = ids;
        collectionMarkAutopicked(pi);
      }
    }
  }
  // Legacy sessions: filled squads count as already seeded so clears won't refill.
  for (let pi = 0; pi < COL_SQUADS; pi++) {
    const n = (state.profile.presets[pi]?.catIds || []).filter(Boolean).length;
    if (n > 0) collectionMarkAutopicked(pi);
  }
}

/** Legacy grant seeded sim [tank,fighter,support] into visual collection slots — fingerprint after twin. */
function collectionSlotsAreLegacySimSeed(catIds) {
  if (!Array.isArray(catIds) || catIds.filter(Boolean).length !== 3) return false;
  const tids = catIds.map((id) => collectionCatById(id)?.templateId);
  return (
    (tids[0] === "shop_tank_fire" &&
      tids[1] === "shop_fighter_fire" &&
      tids[2] === "shop_support_water") ||
    (tids[0] === "starter_tank_stone" &&
      tids[1] === "starter_fighter_fire" &&
      tids[2] === "starter_support_water")
  );
}

function persistCollectionStub() {
  try {
    const payload = {
      activePresetIndex: state.colPresetIndex || 0,
      presets: (state.profile?.presets || []).slice(0, 5),
      // Which squads already received first autopick / user edit (D-056: clears stay empty).
      autopicked: Array.from({ length: COL_SQUADS }, (_, i) => !!state._colAutopicked?.[i]),
      // v1 = slots are visual тыл·центр·авангард (D-034); migrates legacy sim seed once.
      visualOrderV: 1,
    };
    localStorage.setItem("mythfel_sl_collection", JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

function collectionMarkAutopicked(pi) {
  if (!state._colAutopicked) state._colAutopicked = [];
  if (pi >= 0 && pi < COL_SQUADS) state._colAutopicked[pi] = true;
}

function loadCollectionPresetsLocal() {
  try {
    const raw = localStorage.getItem("mythfel_sl_collection");
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.activePresetIndex === "number") {
      state.colPresetIndex = Math.max(0, Math.min(COL_SQUADS - 1, data.activePresetIndex));
    }
    if (Array.isArray(data.autopicked)) {
      state._colAutopicked = Array.from({ length: COL_SQUADS }, (_, i) => !!data.autopicked[i]);
      // Heal botched seed: mvp sync wiped cats but left autopicked marks on all empty side squads.
      const sideEmpty = [1, 2, 3].every(
        (i) => !((data.presets?.[i]?.catIds || []).filter(Boolean).length),
      );
      if (sideEmpty) {
        for (const i of [1, 2, 3]) state._colAutopicked[i] = false;
      }
    }
    if (Array.isArray(data.presets) && state.profile) {
      state.profile.presets = data.presets;
      // One-shot: old grant wrote sim order into visual slots → flip before CreatePvP remap.
      if (data.visualOrderV !== 1) {
        for (const p of state.profile.presets) {
          if (!p || !Array.isArray(p.catIds)) continue;
          if (collectionSlotsAreLegacySimSeed(p.catIds)) {
            p.catIds = [p.catIds[2], p.catIds[1], p.catIds[0]];
          }
        }
        persistCollectionStub();
      }
    }
  } catch {
    /* ignore */
  }
}

async function bootCollectionStub() {
  try {
    const { data } = await api("/api/dev/collection");
    if (data && typeof data === "object") state.collectionStub = data;
  } catch {
    try {
      const res = await fetch("/collection-stub.json", { cache: "no-store" });
      if (res.ok) state.collectionStub = await res.json();
    } catch {
      state.collectionStub = { stub: true, slotCap: 24, presetSlots: 5 };
    }
  }
  loadCollectionPresetsLocal();
  collectionEnsurePresets();
}

function ensureCollectionDom(root) {
  if (!root || root.dataset.colDom === "1") return;
  root.dataset.colDom = "1";
  const roster = root.querySelector(".collection-roster");
  if (roster) roster.id = "colRoster";

  const search = root.querySelector('input[placeholder*="Поиск"], input[type="text"]');
  if (search) {
    search.id = "colSearch";
    search.classList.add("roster-search");
  }

  const roleBtns = [...root.querySelectorAll("button")].filter((b) =>
    /Все котики|Танки|Бойцы|Ассасины|Стрелки|Маги|Саппорты/.test(b.textContent || ""),
  );
  const roleMap = [
    ["all", /Все/],
    ["tank", /Танк/],
    ["fighter", /Бойц/],
    ["assassin", /Ассасин/],
    ["ranger", /Стрелк/],
    ["mage", /Маг/],
    ["support", /Саппорт/],
  ];
  for (const btn of roleBtns) {
    const t = btn.textContent || "";
    const hit = roleMap.find(([, re]) => re.test(t));
    if (hit) btn.setAttribute("data-col-role", hit[0]);
  }

  const right = [...root.querySelectorAll(".collection-stage > section")].find((s) =>
    /\bcol-span-8\b/.test(s.className),
  );
  let teamsHost = right?.querySelector("#colTeams");
  if (!teamsHost && right) {
    teamsHost = [...right.querySelectorAll(":scope > div")].find((d) =>
      /\bcollection-teams\b/.test(d.className),
    );
  }
  if (teamsHost) {
    teamsHost.id = "colTeams";
    teamsHost.classList.add("collection-teams");
    teamsHost.classList.remove("overflow-y-auto");
  } else if (right) {
    const box = document.createElement("div");
    box.id = "colTeams";
    box.className = "collection-teams flex flex-col gap-space-sm flex-1 min-h-0";
    right.appendChild(box);
  }

  // Honest summary: strip invented pride / BM / resonance copy once.
  const badge = [...root.querySelectorAll("span")].find((el) => /Открыто\s+\d+\s*\/\s*\d+/i.test(el.textContent || ""));
  if (badge) badge.id = "colOpenBadge";
  const metaRow = [...root.querySelectorAll(".flex.items-center.gap-space-md.text-on-surface-variant")].find((el) =>
    /Ранг|Прайд|БМ|стихи/i.test(el.textContent || ""),
  );
  if (metaRow) {
    metaRow.id = "colMetaRow";
    metaRow.innerHTML = `<span class="font-label-md text-label-md text-on-surface-variant">SL stub · пресет 3v3 local · не SoT боя</span>`;
  }
  const elCounters = [...root.querySelectorAll("div")].find(
    (el) => el.className.includes("2xl:flex") && el.className.includes("gap-space-xs") && el.querySelector(".material-symbols-outlined"),
  );
  if (elCounters) elCounters.id = "colElCounters";
}

function collectionElementIcon(el) {
  return (
    {
      bolt: "bolt",
      fire: "local_fire_department",
      water: "water_drop",
      wind: "air",
      grass: "eco",
      stone: "landscape",
      ice: "ac_unit",
    }[el] || "pets"
  );
}

function renderCollectionSummary(root, cats, shown) {
  const badge = $("colOpenBadge") || root.querySelector("#colOpenBadge");
  const cap = state.collectionStub?.slotCap || 24;
  if (badge) badge.textContent = `Открыто ${cats.length} / ${cap}`;
  const titleRoster = [...root.querySelectorAll("span")].find((el) => /Боевой Ростер/i.test(el.textContent || ""));
  if (titleRoster) titleRoster.textContent = `Боевой Ростер (${shown.length})`;
  const foot = [...root.querySelectorAll("span")].find((el) => /Собрано\s+\d+\s*\/\s*\d+/i.test(el.textContent || ""));
  if (foot) foot.textContent = `Собрано ${cats.length} / ${cap}`;

  for (const btn of root.querySelectorAll("[data-col-role]")) {
    const role = btn.getAttribute("data-col-role");
    const n = role === "all" ? cats.length : cats.filter((c) => homeCatRole(c) === role).length;
    const label =
      {
        all: `Все котики (${n})`,
        tank: `Танки (${n})`,
        fighter: `Бойцы (${n})`,
        assassin: `Ассасины (${n})`,
        ranger: `Стрелки (${n})`,
        mage: `Маги (${n})`,
        support: `Саппорты (${n})`,
      }[role] || btn.textContent;
    const icon = btn.querySelector(".material-symbols-outlined");
    const iconHtml = icon ? icon.outerHTML : "";
    btn.innerHTML = `${iconHtml}<span>${label}</span>`;
    const on = (state.colRoleFilter || "all") === role;
    btn.classList.toggle("bg-primary", on);
    btn.classList.toggle("text-on-primary", on);
    btn.classList.toggle("bg-surface-container-high", !on);
    btn.classList.toggle("text-on-surface", !on);
  }

  const counters = $("colElCounters");
  if (counters) {
    const counts = {};
    for (const c of cats) {
      const el = c.element || starterMeta(c.templateId)?.element || "";
      if (!el) continue;
      counts[el] = (counts[el] || 0) + 1;
    }
    const order = ["fire", "water", "wind"];
    counters.innerHTML = order
      .map((el) => {
        const n = counts[el] || 0;
        return `<div class="flex items-center gap-1 px-1.5 py-0.5 text-on-surface" title="${CAT_ELEMENT_RU[el] || el}">
          <span class="material-symbols-outlined text-[16px]">${collectionElementIcon(el)}</span>
          <span class="font-stat-numeral text-label-sm">${n}</span>
        </div>`;
      })
      .join("");
  }

  const used = new Set();
  for (let pi = 0; pi < COL_SQUADS; pi++) {
    for (const id of state.profile?.presets?.[pi]?.catIds || []) if (id) used.add(id);
  }
  const inSquad = used.size;
  const reserve = Math.max(0, cats.length - inSquad);
  const row = [...root.querySelectorAll("div")].find(
    (el) => el.className.includes("lg:flex") && /В строю/i.test(el.textContent || ""),
  );
  if (row) {
    row.innerHTML = `<span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-secondary"></span> ${inSquad} В строю</span>
      <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-outline"></span> ${reserve} В резерве</span>`;
  }
}

function renderCollectionRosterCards(cats) {
  const list = $("colRoster");
  if (!list) return;
  list.classList.remove("grid-cols-2");
  list.classList.add("grid-cols-3");
  const q = (state.colSearch || "").trim().toLowerCase();
  const filter = state.colRoleFilter || "all";
  let shown = homeRosterByRole(cats, filter);
  if (q) {
    shown = shown.filter((c) => {
      const name = catSheetName(c).toLowerCase();
      const tid = String(c.templateId || "").toLowerCase();
      return name.includes(q) || tid.includes(q);
    });
  }
  const squadMarks = {};
  for (let pi = 0; pi < COL_SQUADS; pi++) {
    for (const id of state.profile?.presets?.[pi]?.catIds || []) {
      if (!id) continue;
      if (!squadMarks[id]) squadMarks[id] = [];
      squadMarks[id].push(COL_SQUAD_NAMES[pi] || `К${pi + 1}`);
    }
  }
  // D-056: highlight cats in the *active* team (practice-like), not a pending pick.
  const activeSlots = state.profile?.presets?.[state.colPresetIndex || 0]?.catIds || [];
  const activeIds = new Set(activeSlots.filter(Boolean));
  if (!shown.length) {
    list.innerHTML = `<div class="col-span-3 p-3 rounded-lg border border-dashed border-outline-variant/40 text-outline-variant text-center text-xs">Нет котиков — grant / login</div>`;
    return shown;
  }
  // Origin phone Team grid (D-069): round thumbs — same data/bindings as desk cards.
  if (document.documentElement.classList.contains("mf-origin-mobile")) {
    list.innerHTML = shown
      .map((c) => {
        const hero = arenaHeroForCat(c) || {};
        const name = hero.short || catSheetName(c);
        const roleRu = hero.roleRu || CAT_ROLE_RU[homeCatRole(c)] || homeCatRole(c) || "—";
        const art = catHeroThumb(c.templateId) || "";
        const on = activeIds.has(c.catId);
        const slotIdx = on ? activeSlots.indexOf(c.catId) : -1;
        const marks = squadMarks[c.catId];
        const tip = on ? `Слот ${slotIdx + 1}` : marks ? marks.join(" · ") : "+ В отряд";
        return `<button type="button" draggable="true" data-col-cat="${c.catId}" class="mf-origin-cat-thumb${on ? " is-on" : ""}" title="${name} · ${tip}" aria-pressed="${on ? "true" : "false"}">
          <span class="mf-origin-cat-thumb__art">${art ? `<img alt="" src="${art}" class="mf-hero-portrait" draggable="false" decoding="async"/>` : `<span class="material-symbols-outlined">pets</span>`}</span>
          <em>${name}</em>
          <span>${roleRu}</span>
        </button>`;
      })
      .join("");
    list.querySelectorAll(".mf-origin-cat-thumb img.mf-hero-portrait").forEach((img) => {
      applySpriteFacing(img, {
        artSrc: img.getAttribute("src") || "",
        desiredFace: "right",
      });
    });
    return shown;
  }
  // Portrait 3-col grid — same skin as practice dojo roster.
  list.innerHTML = shown
    .map((c) => {
      const hero = arenaHeroForCat(c) || {};
      const name = hero.short || catSheetName(c);
      const roleRu = hero.roleRu || CAT_ROLE_RU[homeCatRole(c)] || homeCatRole(c) || "—";
      const roleIcon = hero.roleIcon || "pets";
      const elKey = c.element || starterMeta(c.templateId)?.element || "";
      const art = catHeroThumb(c.templateId) || "";
      const on = activeIds.has(c.catId);
      const slotIdx = on ? activeSlots.indexOf(c.catId) : -1;
      const marks = squadMarks[c.catId];
      const markLabel = marks ? marks.join(" · ") : "";
      const accent =
        hero.accent === "tertiary" ? "tertiary" : hero.accent === "secondary" ? "secondary" : "primary";
      const tone =
        accent === "tertiary"
          ? {
              hover: "hover:border-tertiary",
              chip: "border-tertiary/40 text-tertiary",
              stat: "text-tertiary",
              btn: "text-tertiary border-tertiary/40",
            }
          : accent === "secondary"
            ? {
                hover: "hover:border-secondary",
                chip: "border-secondary/40 text-secondary",
                stat: "text-secondary",
                btn: "text-secondary border-secondary/40",
              }
            : {
                hover: "hover:border-primary",
                chip: "border-primary/40 text-primary",
                stat: "text-primary",
                btn: "text-primary border-primary/40",
              };
      const base = CONTENT_CAT_BASE[c.templateId] || {};
      const hp = base.hp ?? hero.hp ?? "—";
      const cta = on ? `Слот ${slotIdx + 1}` : markLabel || "+ В отряд";
      return `<div draggable="true" data-col-cat="${c.catId}" tabindex="0" role="button" aria-pressed="${on ? "true" : "false"}" class="col-roster-card relative bg-[#1a1613] rounded-lg border border-outline-variant/40 ${tone.hover} transition-all overflow-hidden flex flex-col shadow-md group cursor-pointer active:cursor-grabbing h-36 ${on ? "is-picked" : ""}">
<div class="absolute inset-0 z-0 pointer-events-none">
${art ? `<img alt="${name}" draggable="false" class="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300 mf-hero-portrait" src="${art}" decoding="async">` : `<span class="material-symbols-outlined text-primary text-[36px] absolute inset-0 m-auto w-9 h-9">pets</span>`}
<div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent"></div>
</div>
<div class="relative z-10 flex items-center justify-between p-1 pointer-events-none">
<div class="bg-black/75 px-1.5 py-0.5 rounded border ${tone.chip} text-[9px] font-bold flex items-center gap-0.5"><span class="material-symbols-outlined text-[10px]">${roleIcon}</span> ${roleRu}</div>
<div class="bg-black/75 px-1 py-0.5 rounded border border-outline-variant/40 text-[10px]">${dojoElIcon(elKey)}</div>
</div>
<div class="relative z-10 mt-auto p-1.5 flex flex-col justify-end bg-gradient-to-t from-black/80 to-transparent pointer-events-none">
<div class="font-bold text-[11px] text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">${name}</div>
<div class="flex items-center justify-between mt-1 gap-1">
<span class="${tone.stat} font-bold text-[10px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">${hp} HP</span>
<span class="col-roster-cta bg-black/60 backdrop-blur-sm ${tone.btn} border text-[9px] font-bold px-1.5 py-0.5 rounded shadow-sm truncate max-w-[55%]">${cta}</span>
</div>
</div>
</div>`;
    })
    .join("");
  // D-040: framed roster cats always face right.
  list.querySelectorAll(".col-roster-card img.mf-hero-portrait").forEach((img) => {
    applySpriteFacing(img, {
      artSrc: img.getAttribute("src") || "",
      desiredFace: "right",
    });
  });
  return shown;
}

/** Place cat into squad slot; swap if moving from another slot. */
function collectionPlaceCat(pi, slot, catId, fromPi, fromSlot) {
  collectionEnsurePresets();
  if (pi < 0 || pi >= COL_SQUADS || slot < 0 || slot > 2 || !catId) return false;
  for (let p = 0; p < COL_SQUADS; p++) {
    const pr = state.profile.presets[p];
    if (!Array.isArray(pr.catIds)) pr.catIds = [];
    while (pr.catIds.length < 3) pr.catIds.push(null);
  }
  const dest = state.profile.presets[pi];
  const same = fromPi === pi && fromSlot === slot;
  if (same) return false;
  const displaced = dest.catIds[slot] || null;
  if (fromPi != null && fromSlot != null && fromPi >= 0 && fromSlot >= 0) {
    const src = state.profile.presets[fromPi];
    dest.catIds[slot] = catId;
    src.catIds[fromSlot] = displaced;
    for (let j = 0; j < 3; j++) {
      if (j !== slot && dest.catIds[j] === catId) dest.catIds[j] = null;
    }
  } else {
    for (let j = 0; j < 3; j++) {
      dest.catIds[j] = j === slot ? catId : dest.catIds[j] === catId ? null : dest.catIds[j];
    }
  }
  state.colPresetIndex = pi;
  state.colSelectedId = catId;
  persistCollectionStub();
  return true;
}

function collectionClearSlot(pi, slot) {
  collectionEnsurePresets();
  if (pi < 0 || pi >= COL_SQUADS || slot < 0 || slot > 2) return;
  const p = state.profile.presets[pi];
  if (!Array.isArray(p.catIds)) p.catIds = [];
  while (p.catIds.length < 3) p.catIds.push(null);
  p.catIds[slot] = null;
  collectionMarkAutopicked(pi);
  persistCollectionStub();
}

const COL_LANE_LABEL = ["Тыл", "Центр", "Авангард"];

/** Active squad slots (тыл·центр·авангард), length 3, null = empty. */
function collectionActiveSquadSlots() {
  collectionEnsurePresets();
  const pi = Math.max(0, Math.min(COL_SQUADS - 1, state.colPresetIndex || 0));
  state.colPresetIndex = pi;
  const p = state.profile.presets[pi];
  if (!Array.isArray(p.catIds)) p.catIds = [];
  while (p.catIds.length < 3) p.catIds.push(null);
  return { pi, preset: p, slots: p.catIds };
}

/**
 * Practice-like pick into the active team (D-056):
 * already in squad → remove; else first empty slot;
 * full → replace focused lane (default центр) so presets 1–3 stay editable at 3/3.
 * @returns {"added"|"removed"|"replaced"|"full"|"missing"}
 */
function collectionToggleCatInActive(catId) {
  if (!catId || !collectionCatById(catId)) return "missing";
  const { preset, slots } = collectionActiveSquadSlots();
  const at = slots.indexOf(catId);
  if (at >= 0) {
    slots[at] = null;
    state.oxTeamFocusSlot = at;
    collectionMarkAutopicked(state.colPresetIndex || 0);
    persistCollectionStub();
    return "removed";
  }
  let empty = slots.findIndex((id) => !id);
  let replaced = false;
  if (empty < 0) {
    // Full: swap into focused lane instead of no-op (felt like «only first squad editable»).
    const focus = Number(state.oxTeamFocusSlot);
    empty = Number.isFinite(focus) ? Math.max(0, Math.min(2, focus)) : 1;
    replaced = true;
  }
  for (let j = 0; j < 3; j++) {
    if (slots[j] === catId) slots[j] = null;
  }
  slots[empty] = catId;
  preset.catIds = slots;
  state.colSelectedId = catId;
  state.oxTeamFocusSlot = empty;
  collectionMarkAutopicked(state.colPresetIndex || 0);
  persistCollectionStub();
  return replaced ? "replaced" : "added";
}

function collectionParseDrag(ev) {
  try {
    const raw = ev.dataTransfer?.getData("application/x-mythfel-cat") || ev.dataTransfer?.getData("text/plain");
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.catId) return null;
    return data;
  } catch {
    return null;
  }
}

/** Visual L→R catIds: тыл · центр · авангард (D-034). Sim flips via collectionPresetTemplateIds. */
function collectionAutopickSquad(roster, usedIds) {
  const used = usedIds || new Set();
  const pick = [];
  const take = (role, skipUsed) => {
    const c = roster.find(
      (x) =>
        homeCatRole(x) === role &&
        !pick.includes(x.catId) &&
        (!skipUsed || !used.has(x.catId)),
    );
    if (c) pick.push(c.catId);
  };
  const fill = (skipUsed) => {
    take("support", skipUsed);
    take("fighter", skipUsed);
    take("tank", skipUsed);
    for (const c of roster) {
      if (pick.length >= 3) break;
      if (!pick.includes(c.catId) && (!skipUsed || !used.has(c.catId))) pick.push(c.catId);
    }
  };
  // Prefer cats not used in other squads; if roster too small, reuse.
  fill(true);
  if (pick.length < 3) fill(false);
  return pick.slice(0, 3);
}

function renderCollectionTeams(cats) {
  const host = $("colTeams");
  if (!host) return;
  collectionEnsurePresets();
  if (state.colPresetIndex == null || state.colPresetIndex < 0 || state.colPresetIndex >= COL_SQUADS) {
    state.colPresetIndex = 0;
  }
  const active = state.colPresetIndex || 0;
  const lanes = [
    { key: "rear", label: "1. Тыл", tip: "Саппорт / стрелок" },
    { key: "center", label: "2. Центр", tip: "DPS / удар" },
    { key: "vanguard", label: "3. Авангард", tip: "Танк / блок" },
  ];

  const headerTitle = host.closest("section")?.querySelector("h2");
  if (headerTitle) {
    headerTitle.textContent = "Боевые Связки · PvE · PvP · Данж · Рейд (4 команды)";
  }
  const headerSub = headerTitle?.parentElement?.querySelector("p");
  if (headerSub) {
    headerSub.textContent = "Сначала команда справа → трое слева · PvE · PvP · Данж · Рейд";
  }

  const slotHtml = (pi, i, slotCats) => {
    const c = slotCats[i];
    const lane = lanes[i];
    const base =
      "col-slot rounded-lg cursor-pointer transition-colors h-full min-h-0";
    if (!c) {
      return `<button type="button" data-col-preset="${pi}" data-col-slot="${i}" data-col-drop="1" class="${base} is-empty flex flex-col items-stretch justify-start gap-0.5 p-1.5 bg-surface-container-lowest/40 border border-dashed border-outline-variant/40 text-outline-variant hover:border-primary/50">
        <span class="col-slot-lane text-[9px] font-bold uppercase self-start opacity-70">${lane.label}</span>
        <span class="flex-1 flex flex-col items-center justify-center gap-0.5 min-h-0">
          <span class="material-symbols-outlined text-2xl">add</span>
          <span class="font-label-sm text-[10px]">${lane.tip}</span>
        </span>
      </button>`;
    }
    const art = catHeroArt(c.templateId);
    const name = catSheetName(c);
    const role = CAT_ROLE_RU[homeCatRole(c)] || "";
    return `<button type="button" draggable="true" data-col-preset="${pi}" data-col-slot="${i}" data-col-slot-cat="${c.catId}" data-col-drop="1" class="${base} is-filled relative overflow-hidden border border-primary/30 cursor-grab active:cursor-grabbing hover:border-primary/60 bg-surface-container-high/60">
      <span class="col-slot-lane">${lane.label}</span>
      ${art ? `<img alt="" src="${art}" draggable="false" class="col-slot-avatar"/>` : `<span class="col-slot-avatar-fallback material-symbols-outlined text-3xl text-primary">pets</span>`}
      <span class="col-slot-caption">
        <span class="col-slot-name">${name}</span>
        <span class="col-slot-role">${role}</span>
      </span>
    </button>`;
  };

  const teamCard = (pi) => {
    const preset = state.profile.presets[pi] || { name: COL_SQUAD_NAMES[pi], catIds: [] };
    const slotCats = [0, 1, 2].map((i) => collectionCatById(preset.catIds?.[i]) || null);
    const filled = slotCats.filter(Boolean).length;
    const on = pi === active;
    const title = preset.name || COL_SQUAD_NAMES[pi];
    return `<div class="col-team bg-surface-container rounded-lg p-space-sm border cursor-pointer ${on ? "border-primary/50 shadow-[0_4px_14px_rgba(0,0,0,0.5)] is-active" : "border-surface-container-highest/60"} flex flex-col gap-1 min-h-0" data-col-team="${pi}" title="Выбрать команду">
      <div class="col-team-head flex items-center gap-1.5 min-w-0">
        <button type="button" data-col-preset-select="${pi}" class="col-team-label shrink-0 font-stat-numeral text-[11px] font-bold uppercase cursor-pointer ${on ? "text-primary" : "text-on-surface-variant"}">Команда ${pi + 1}:</button>
        <input type="text" data-col-rename="${pi}" maxlength="32" value="${String(title).replace(/"/g, "&quot;")}"
          class="col-team-name flex-1 min-w-0 bg-surface-container-lowest rounded-md px-2 py-0.5 font-label-md text-[12px] ${on ? "text-primary" : "text-on-surface"} font-bold border border-surface-container-highest/60 focus:outline-none focus:ring-1 focus:ring-primary"
          placeholder="Название команды" aria-label="Название команды ${pi + 1}" />
        <span class="text-[11px] text-on-surface-variant shrink-0">${filled}/3</span>
      </div>
      <div class="col-team-slots grid grid-cols-3 gap-1.5 flex-1 min-h-0 items-stretch">${slotHtml(pi, 0, slotCats)}${slotHtml(pi, 1, slotCats)}${slotHtml(pi, 2, slotCats)}</div>
    </div>`;
  };

  host.classList.add("collection-teams");
  host.classList.remove("overflow-y-auto");
  host.innerHTML = `
    <div class="collection-teams-list">
      ${Array.from({ length: COL_SQUADS }, (_, pi) => teamCard(pi)).join("")}
    </div>
    <div class="flex gap-2 pt-1 border-t border-surface-container-highest/40 flex-shrink-0 flex-wrap">
      <button type="button" data-col-act="apply" class="flex-1 py-1.5 rounded bg-primary text-on-primary font-label-sm text-[11px] font-bold">Сохранить 4 отряда</button>
      <button type="button" data-col-act="autopick" class="py-1.5 px-3 rounded bg-surface-container-high text-primary border border-primary/40 font-label-sm text-[11px] font-bold">Авто · активный</button>
      <button type="button" data-col-act="autopick-all" class="py-1.5 px-3 rounded bg-surface-container-high text-primary border border-primary/40 font-label-sm text-[11px] font-bold">Авто · все 4</button>
      <button type="button" data-col-act="codex" class="py-1.5 px-3 rounded bg-surface-container-high text-on-surface font-label-sm text-[11px] font-bold">Кодекс</button>
    </div>
    <p class="text-[10px] text-on-surface-variant m-0">D-056 · команда справа → котики слева · local stub · не SoT боя</p>`;
}

function renderCollection() {
  const root = $("viewCollection");
  if (!root || root.classList.contains("hidden")) return;
  ensureOriginMobileChrome();
  if (originShellReady()) {
    syncOriginTeamShell();
    return;
  }
  ensureCollectionDom(root);
  collectionEnsurePresets();
  const cats = collectionRosterCats();
  const shown = renderCollectionRosterCards(cats) || [];
  renderCollectionSummary(root, cats, shown.length ? shown : cats);
  renderCollectionTeams(cats);
  bindCollectionRoster();
  syncOriginDockActive();
}

function bindCollectionRoster() {
  const root = $("viewCollection");
  if (!root) return;
  if (root.dataset.rosterBound === "1") return;
  root.dataset.rosterBound = "1";

  root.addEventListener("click", (ev) => {
    const roleBtn = ev.target.closest("[data-col-role]");
    if (roleBtn && root.contains(roleBtn)) {
      ev.preventDefault();
      state.colRoleFilter = roleBtn.getAttribute("data-col-role") || "all";
      renderCollection();
      return;
    }
    // D-056: slot click selects that team; filled slot removes (practice-like).
    const slot = ev.target.closest("[data-col-slot]");
    if (slot && root.contains(slot)) {
      ev.preventDefault();
      const pi = Number(slot.getAttribute("data-col-preset"));
      const i = Number(slot.getAttribute("data-col-slot"));
      collectionEnsurePresets();
      if (pi >= 0 && pi < COL_SQUADS) state.colPresetIndex = pi;
      const occupied = slot.getAttribute("data-col-slot-cat");
      if (occupied) {
        collectionClearSlot(pi, i);
        renderCollection();
        toast(`${COL_SQUAD_NAMES[pi] || `К${pi + 1}`}: слот очищен`);
        return;
      }
      renderCollection();
      toast(`${COL_SQUAD_NAMES[pi] || `К${pi + 1}`}: выбрана · тапни котиков слева`);
      return;
    }
    const selectTeam = ev.target.closest("[data-col-preset-select], [data-col-team]");
    if (
      selectTeam &&
      root.contains(selectTeam) &&
      !ev.target.closest("[data-col-rename], [data-col-act], [data-col-cat]")
    ) {
      ev.preventDefault();
      const pi = Number(
        selectTeam.getAttribute("data-col-preset-select") ?? selectTeam.getAttribute("data-col-team"),
      );
      if (pi >= 0 && pi < COL_SQUADS) state.colPresetIndex = pi;
      renderCollection();
      toast(`${COL_SQUAD_NAMES[pi] || `К${pi + 1}`}: выбрана · тапни котиков слева`);
      return;
    }
    // D-056: roster tap fills / toggles the active team (no «pick then slot»).
    const card = ev.target.closest("[data-col-cat]");
    if (card && root.contains(card)) {
      ev.preventDefault();
      const catId = card.getAttribute("data-col-cat");
      const cat = collectionCatById(catId);
      const name = catSheetName(cat || {});
      const { pi, slots } = collectionActiveSquadSlots();
      const result = collectionToggleCatInActive(catId);
      if (result === "full") {
        toast("Отряд полон · уберите котика справа или тапните его в ростере");
        return;
      }
      if (result === "removed") {
        renderCollection();
        toast(`${COL_SQUAD_NAMES[pi] || `К${pi + 1}`}: ${name} убран`);
        return;
      }
      if (result === "replaced" || result === "added") {
        const lane = COL_LANE_LABEL[slots.indexOf(catId)] || "строй";
        renderCollection();
        toast(
          `${name} ${result === "replaced" ? "↔" : "→"} ${COL_SQUAD_NAMES[pi] || `К${pi + 1}`} · ${lane}`,
        );
        return;
      }
      return;
    }
    const act = ev.target.closest("[data-col-act]")?.getAttribute("data-col-act");
    if (act) {
      ev.preventDefault();
      if (act === "codex") {
        navigate("heroes");
        return;
      }
      if (act === "autopick") {
        const roster = collectionRosterCats();
        collectionEnsurePresets();
        const idx = state.colPresetIndex || 0;
        // Режимы независимы: один котик может стоять в нескольких командах.
        state.profile.presets[idx].catIds = collectionAutopickSquad(roster, new Set());
        if (!state.profile.presets[idx].name || /^preset_|^squad_/.test(state.profile.presets[idx].name)) {
          state.profile.presets[idx].name = COL_SQUAD_NAMES[idx];
        }
        persistCollectionStub();
        renderCollection();
        toast(`Авто · ${COL_SQUAD_NAMES[idx] || `команда ${idx + 1}`}`);
        return;
      }
      if (act === "autopick-all") {
        const roster = collectionRosterCats();
        collectionEnsurePresets();
        for (let pi = 0; pi < COL_SQUADS; pi++) {
          state.profile.presets[pi].catIds = collectionAutopickSquad(roster, new Set());
          if (
            !state.profile.presets[pi].name ||
            /^preset_|^squad_/.test(state.profile.presets[pi].name) ||
            COL_SQUAD_OLD_NAMES.includes(state.profile.presets[pi].name)
          ) {
            state.profile.presets[pi].name = COL_SQUAD_NAMES[pi];
          }
        }
        persistCollectionStub();
        renderCollection();
        toast("Авто · 4 отряда · PvE · PvP · Данж · Рейд (local stub)");
        return;
      }
      if (act === "apply") {
        persistCollectionStub();
        toast("4 отряда сохранены · PvE · PvP · Данж · Рейд (local · не SoT боя)");
        return;
      }
    }
    const label = (ev.target.closest("button")?.textContent || "").toLowerCase();
    if (label.includes("авто-подбор") || label.includes("автоподбор")) {
      ev.preventDefault();
      root.querySelector("[data-col-act='autopick-all']")?.click();
      return;
    }
    if (
      label.includes("применить все") ||
      label.includes("применить расстановку") ||
      label.includes("сохранить 2") ||
      label.includes("сохранить 3") ||
      label.includes("сохранить 4") ||
      /сохранить \d/.test(label)
    ) {
      ev.preventDefault();
      persistCollectionStub();
      toast("4 отряда сохранены · PvE · PvP · Данж · Рейд (local · не SoT боя)");
      return;
    }
    if (label.includes("база знаний") || label.includes("кодекс")) {
      ev.preventDefault();
      navigate("heroes");
    }
  });

  const search = $("colSearch");
  search?.addEventListener("input", () => {
    state.colSearch = search.value || "";
    renderCollection();
  });

  root.addEventListener("focusin", (ev) => {
    const input = ev.target.closest?.("[data-col-rename]");
    if (!input || !root.contains(input)) return;
    const pi = Number(input.getAttribute("data-col-rename"));
    if (pi < 0 || pi >= COL_SQUADS) return;
    if (state.colPresetIndex !== pi) {
      state.colPresetIndex = pi;
      root.querySelectorAll("[data-col-team]").forEach((el) => {
        const on = Number(el.getAttribute("data-col-team")) === pi;
        el.classList.toggle("border-primary/50", on);
        el.classList.toggle("shadow-[0_4px_14px_rgba(0,0,0,0.5)]", on);
        el.classList.toggle("border-surface-container-highest/60", !on);
        const lab = el.querySelector(".col-team-label");
        if (lab) {
          lab.classList.toggle("text-primary", on);
          lab.classList.toggle("text-on-surface-variant", !on);
        }
        const nameInp = el.querySelector("[data-col-rename]");
        if (nameInp) {
          nameInp.classList.toggle("text-primary", on);
          nameInp.classList.toggle("text-on-surface", !on);
        }
      });
    }
  });
  root.addEventListener("change", (ev) => {
    const input = ev.target.closest("[data-col-rename]");
    if (!input || !root.contains(input)) return;
    const pi = Number(input.getAttribute("data-col-rename"));
    if (pi < 0 || pi >= COL_SQUADS) return;
    collectionEnsurePresets();
    const name = String(input.value || "").trim().slice(0, 32) || COL_SQUAD_NAMES[pi];
    state.profile.presets[pi].name = name;
    input.value = name;
    state.colPresetIndex = pi;
    persistCollectionStub();
    toast(`Отряд «${name}»`);
  });
  root.addEventListener("keydown", (ev) => {
    const input = ev.target.closest?.("[data-col-rename]");
    if (!input || !root.contains(input)) return;
    if (ev.key === "Enter") {
      ev.preventDefault();
      input.blur();
    }
  });

  root.addEventListener("dragstart", (ev) => {
    if (ev.target.closest("[data-col-rename], input, textarea")) return;
    const slot = ev.target.closest("[data-col-slot-cat]");
    const card = ev.target.closest("[data-col-cat]");
    let payload = null;
    if (slot && root.contains(slot)) {
      payload = {
        catId: slot.getAttribute("data-col-slot-cat"),
        fromPi: Number(slot.getAttribute("data-col-preset")),
        fromSlot: Number(slot.getAttribute("data-col-slot")),
      };
      slot.classList.add("opacity-50");
    } else if (card && root.contains(card)) {
      payload = { catId: card.getAttribute("data-col-cat"), fromPi: null, fromSlot: null };
      card.classList.add("opacity-50");
      state.colSelectedId = payload.catId;
    }
    if (!payload?.catId || !ev.dataTransfer) return;
    state.colDrag = payload;
    ev.dataTransfer.effectAllowed = "move";
    const raw = JSON.stringify(payload);
    ev.dataTransfer.setData("application/x-mythfel-cat", raw);
    ev.dataTransfer.setData("text/plain", raw);
  });
  root.addEventListener("dragend", () => {
    state.colDrag = null;
    root.querySelectorAll(".opacity-50").forEach((el) => el.classList.remove("opacity-50"));
    root.querySelectorAll(".col-slot.is-drop-target").forEach((el) =>
      el.classList.remove("is-drop-target", "ring-2", "ring-primary"),
    );
  });
  root.addEventListener("dragover", (ev) => {
    const drop = ev.target.closest("[data-col-drop]");
    const roster = ev.target.closest("#colRoster");
    if (drop && root.contains(drop)) {
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
      drop.classList.add("is-drop-target", "ring-2", "ring-primary");
    } else if (roster && root.contains(roster) && state.colDrag?.fromPi != null) {
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
    }
  });
  root.addEventListener("dragleave", (ev) => {
    const drop = ev.target.closest("[data-col-drop]");
    if (drop && !drop.contains(ev.relatedTarget)) {
      drop.classList.remove("is-drop-target", "ring-2", "ring-primary");
    }
  });
  root.addEventListener("drop", (ev) => {
    const drop = ev.target.closest("[data-col-drop]");
    const roster = ev.target.closest("#colRoster");
    const data = collectionParseDrag(ev) || state.colDrag;
    state.colDrag = null;
    root.querySelectorAll(".col-slot.is-drop-target").forEach((el) =>
      el.classList.remove("is-drop-target", "ring-2", "ring-primary"),
    );
    if (!data?.catId) return;
    if (drop && root.contains(drop)) {
      ev.preventDefault();
      const pi = Number(drop.getAttribute("data-col-preset"));
      const slot = Number(drop.getAttribute("data-col-slot"));
      if (collectionPlaceCat(pi, slot, data.catId, data.fromPi, data.fromSlot)) {
        renderCollection();
        toast(`DnD → ${COL_SQUAD_NAMES[pi] || `К${pi + 1}`}`);
      }
      return;
    }
    if (roster && root.contains(roster) && data.fromPi != null && data.fromSlot != null) {
      ev.preventDefault();
      collectionClearSlot(data.fromPi, data.fromSlot);
      renderCollection();
      toast(`${COL_SQUAD_NAMES[data.fromPi] || `К${data.fromPi + 1}`}: убран в резерв`);
    }
  });
}


function setFrontZoneOpen(root, front) {
  state.frontFocus = front || "";
  for (const wrap of root.querySelectorAll(".front-zone[data-front]")) {
    const id = wrap.getAttribute("data-front");
    const open = !!front && id === front;
    wrap.classList.toggle("is-open", open);
    const pin = wrap.querySelector("[data-front-pin]");
    const card = wrap.querySelector(".front-card");
    if (pin) pin.setAttribute("aria-expanded", open ? "true" : "false");
    if (card) {
      if (open) card.removeAttribute("hidden");
      else card.setAttribute("hidden", "");
    }
  }
}

function renderBattleHub() {
  const root = $("viewBattleHub");
  if (!root || root.classList.contains("hidden")) return;
  ensureOriginMobileChrome();
  if (originShellReady()) {
    syncOriginBattlesShell();
    return;
  }

  if (!state.frontFilter) state.frontFilter = "all";
  // No default open card — pins only until hover / tap.

  const tickets = Math.max(0, Number(state.profile?.pvpTickets ?? 5));
  const ticketCap = 5;
  const res = $("frontRes");
  if (res) {
    res.innerHTML = `
      <span>⚡ 85/100</span>
      <span>🔑 3/3</span>
      <span>🎟 ${tickets}/${ticketCap}</span>
      <span>☠ 2/2</span>`;
  }

  const squad = $("frontSquad");
  if (squad) {
    // Soft-launch fronts sheet: design trio names (live roster later).
    squad.innerHTML =
      `АКТИВНЫЙ ОТРЯД: <b>Тройка №1</b> (Барсик, Рыжик, Мурка) <strong>18,450 БМ</strong>`;
  }

  root.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.classList.toggle("is-on", btn.getAttribute("data-filter") === state.frontFilter);
  });
  root.querySelectorAll(".front-zone[data-mode]").forEach((zone) => {
    const mode = zone.getAttribute("data-mode");
    zone.classList.toggle("is-off", state.frontFilter !== "all" && mode !== state.frontFilter);
  });

  const focusOk =
    state.frontFocus &&
    !root.querySelector(`.front-zone[data-front="${state.frontFocus}"]`)?.classList.contains("is-off");
  setFrontZoneOpen(root, focusOk ? state.frontFocus : state.frontPinned || "");
}

function bindBattleHub() {
  const root = $("viewBattleHub");
  if (!root) return;
  renderBattleHub();
  if (root.dataset.bound === "1") return;
  root.dataset.bound = "1";

  root.addEventListener("pointerover", (ev) => {
    const zone = ev.target.closest(".front-zone[data-front]");
    if (!zone || !root.contains(zone) || zone.classList.contains("is-off")) return;
    if (ev.pointerType === "touch") return;
    setFrontZoneOpen(root, zone.getAttribute("data-front"));
  });
  root.addEventListener("pointerout", (ev) => {
    const zone = ev.target.closest(".front-zone[data-front]");
    if (!zone || !root.contains(zone)) return;
    if (ev.pointerType === "touch") return;
    const to = ev.relatedTarget;
    if (to && zone.contains(to)) return;
    if (state.frontPinned === zone.getAttribute("data-front")) return;
    setFrontZoneOpen(root, state.frontPinned || "");
  });

  root.addEventListener("click", (ev) => {
    const filter = ev.target.closest("[data-filter]");
    if (filter && root.contains(filter)) {
      state.frontFilter = filter.getAttribute("data-filter") || "all";
      state.frontPinned = "";
      state.frontFocus = "";
      renderBattleHub();
      return;
    }
    const pin = ev.target.closest("[data-front-pin]");
    if (pin && root.contains(pin)) {
      ev.preventDefault();
      const front = pin.getAttribute("data-front-pin");
      const next = state.frontPinned === front ? "" : front;
      state.frontPinned = next;
      setFrontZoneOpen(root, next);
      return;
    }
    const go = ev.target.closest("[data-front-go]");
    if (go && root.contains(go)) {
      const tab = go.getAttribute("data-front-go");
      if (tab !== "journal" && tab !== "formation" && tab !== "gear") {
        state.frontPinned = tab;
        state.frontFocus = tab;
        setFrontZoneOpen(root, tab);
      }
      if (tab === "journal") {
        toast("Журнал побед: скоро");
        return;
      }
      if (tab === "formation") {
        navigate("formation", { primary: "combat" });
        return;
      }
      if (tab === "gear") {
        navigate("gear");
        return;
      }
      if (tab === "pvp") {
        navigate("pvp", { primary: "combat" });
        return;
      }
      if (tab === "practice" || tab === "yard" || tab === "boss_dungeon") {
        navigate(tab, { primary: "combat" });
        return;
      }
      if (tab === "boss_raid" || tab === "guild_battle") {
        navigate(tab, { primary: "combat" });
        return;
      }
      return;
    }
    if (!ev.target.closest(".front-zone") && !ev.target.closest(".front-filters")) {
      state.frontPinned = "";
      setFrontZoneOpen(root, "");
    }
  });
}

function clearPracticeLoadTimer() {
  clearInterval(state.practiceLoadTimer);
  state.practiceLoadTimer = null;
}

function setPracticeLoadProgress(pct) {
  const n = Math.max(0, Math.min(100, Math.round(pct)));
  const bar = $("dojoLoadBar");
  const label = $("dojoLoadPct");
  const status = $("dojoLoadStatus");
  const track = bar?.parentElement;
  if (bar) bar.style.width = `${n}%`;
  if (label) label.textContent = `${n}%`;
  if (track?.getAttribute("role") === "progressbar") track.setAttribute("aria-valuenow", String(n));
  if (status) {
    status.textContent =
      n >= 100
        ? "Арена готова · запуск тренировочного боя…"
        : "Подготовка симуляции боя и расчёт стихийных формул Додзё…";
  }
  state.practiceLoadPct = n;
}

function startPracticeLoadSync() {
  clearPracticeLoadTimer();
  setPracticeLoadProgress(0);
  // Prefetch fight backdrop + full squad card decks during the load bar.
  preloadScreenBgs("dojoLoad", "dojo");
  prefetchSquadCardArt(combatSquadForPrefetch());
  let pct = 0;
  state.practiceLoadTimer = setInterval(() => {
    const root = $("viewPractice");
    if (!root || root.dataset.practiceLoad !== "1" || state.tab !== "practice") {
      clearPracticeLoadTimer();
      return;
    }
    pct = Math.min(100, pct + 5 + Math.floor(Math.random() * 8));
    setPracticeLoadProgress(pct);
    if (pct >= 100) {
      clearPracticeLoadTimer();
      // No confirm — load to 100% then enter the fight.
      startPractice(false);
    }
  }, 110);
}

/**
 * Hand L→R follows lobby hero paint: тыл · центр · авангард (D-034 / MF-158).
 * Sim hand order stays front→rear; this is display-only (playCard still uses unitId+handIndex).
 */
function sortHandByVisualLanes(cards, units) {
  const laneByUnit = new Map((units || []).map((u) => [u.id, u.lane]));
  const visualRank = (unitId) => {
    const lane = laneByUnit.get(unitId);
    if (lane == null) return 99;
    const idx = PRACTICE_VISUAL_LANES.indexOf(lane);
    return idx >= 0 ? idx : lane;
  };
  return [...(cards || [])].sort((a, b) => {
    const d = visualRank(a.unitId) - visualRank(b.unitId);
    return d !== 0 ? d : (a.handIndex || 0) - (b.handIndex || 0);
  });
}

/** MF-161: strip any leftover load roster/figures so only arena art + HUD remain. */
function scrubPracticeLoadOverlays(loadRoot) {
  if (!loadRoot) return;
  loadRoot.querySelectorAll(".battle-load-roster, .battle-load-figure, #dojoLoadAllies, #dojoLoadEnemies").forEach((el) => {
    el.remove();
  });
}

function showPracticeLoad(on) {
  const root = $("viewPractice");
  const load = root?.querySelector(".dojo-load");
  if (!root) return;
  // If the load lobby markup is missing, open still must start the fight.
  if (!load) {
    clearPracticeLoadTimer();
    root.dataset.practiceLoad = "0";
    if (on) startPractice(false);
    return;
  }
  if (on && (!Array.isArray(state.practiceSquad) || state.practiceSquad.length !== 3)) {
    toast("Выберите 3 котиков в боевой отряд");
    nudgeDojoNeedSquad();
    return;
  }
  if (on) {
    scrubPracticeLoadOverlays(load);
    load.hidden = false;
    root.dataset.practiceLoad = "1";
    startPracticeLoadSync();
    return;
  }
  clearPracticeLoadTimer();
  load.hidden = true;
  root.dataset.practiceLoad = "0";
  setPracticeLoadProgress(0);
}

function ensurePracticeSquadState() {
  if (!Array.isArray(state.practiceSquad)) state.practiceSquad = [];
  state.practiceSquad = state.practiceSquad.filter((id) => !!practiceHeroByTemplate(id)).slice(0, 3);
}

function addPracticeHero(heroKey) {
  ensurePracticeSquadState();
  const hero = practiceHeroByKey(heroKey);
  if (!hero) return;
  if (state.practiceSquad.includes(hero.templateId)) {
    toast(`${hero.short} уже в отряде`);
    return;
  }
  if (state.practiceSquad.length >= 3) {
    toast("Отряд полон · уберите котика для замены");
    return;
  }
  state.practiceSquad.push(hero.templateId);
  renderPracticeSquad();
  const lane = PRACTICE_LANE_LABEL[state.practiceSquad.length - 1] || "строй";
  toast(`${hero.short} → ${lane}`);
}

function removePracticeHero(templateId) {
  ensurePracticeSquadState();
  const hero = practiceHeroByTemplate(templateId);
  const next = state.practiceSquad.filter((id) => id !== templateId);
  if (next.length === state.practiceSquad.length) return;
  state.practiceSquad = next;
  renderPracticeSquad();
  toast(hero ? `${hero.short} убран из отряда` : "Котик убран из отряда");
}

function practiceSquadEmptySlot(visualPos) {
  const laneIdx = PRACTICE_VISUAL_LANES[visualPos] ?? visualPos;
  const lane = PRACTICE_LANE_LABEL[laneIdx] || "";
  const meta = PRACTICE_EMPTY_SLOT_META[visualPos] || PRACTICE_EMPTY_SLOT_META[0];
  const accent = meta.accent || "primary";
  const accentText = practiceAccentTextClass(accent);
  const border =
    accent === "secondary"
      ? "border-secondary/40 hover:border-secondary"
      : accent === "tertiary"
        ? "border-tertiary/40 hover:border-tertiary"
        : "border-primary/40 hover:border-primary";
  const tipBorder =
    accent === "secondary"
      ? "border-secondary/30"
      : accent === "tertiary"
        ? "border-tertiary/30"
        : "border-primary/30";
  const badgeBg =
    accent === "secondary"
      ? "bg-secondary/10 text-secondary border-secondary/30"
      : accent === "tertiary"
        ? "bg-tertiary/20 text-tertiary border-tertiary/40"
        : "bg-primary/20 text-primary border-primary/40";
  const tags = (meta.tags || [])
    .map(
      (tag) =>
        `<span class="px-1.5 py-0.5 rounded bg-surface-container border border-outline-variant/30 text-[9px] ${accentText} font-bold">${tag}</span>`
    )
    .join("");
  return `<div class="dojo-squad-slot is-empty relative bg-[#1a1613]/80 rounded-xl border-2 border-dashed ${border} transition-all flex flex-col justify-center p-3 group cursor-pointer shadow-lg overflow-hidden min-h-0 gap-2" data-slot-empty="${visualPos + 1}" data-lane="${laneIdx}" aria-label="Пустой слот · ${lane}">
<div class="flex items-center justify-between"><div class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px] ${accentText}">${meta.icon}</span><span class="font-bold text-[12px] ${accentText} uppercase tracking-wider">${lane}</span></div><span class="text-[9px] px-1.5 py-0.5 rounded ${badgeBg} border font-bold">${meta.badge}</span></div>
<div class="flex flex-col items-center text-center py-3"><div class="w-11 h-11 rounded-full bg-surface-container flex items-center justify-center border ${tipBorder} group-hover:scale-105 transition-transform"><span class="material-symbols-outlined text-[22px] ${accentText}">add</span></div><span class="text-[11px] text-on-surface mt-2 font-bold">${meta.tip}</span></div>
<div class="flex items-center gap-1 flex-wrap justify-center">${tags}</div>
</div>`;
}

function practiceAccentTextClass(accent) {
  if (accent === "tertiary") return "text-tertiary";
  if (accent === "secondary") return "text-secondary";
  return "text-primary";
}

function practiceSquadFilledSlot(hero, visualPos, opts = {}) {
  const interactive = opts.interactive !== false;
  const compact = !!opts.compact;
  const dense = !!opts.dense;
  const showStats = opts.showStats !== false && !dense;
  const tip =
    opts.tip === undefined ? (interactive ? "Нажмите, чтобы убрать" : "") : opts.tip || "";
  const laneIdx = PRACTICE_VISUAL_LANES[visualPos] ?? visualPos;
  const accent = hero.accent || "primary";
  const accentText = practiceAccentTextClass(accent);
  const art = catHeroArt(hero.templateId) || "";
  const laneFull = PRACTICE_LANE_LABEL[laneIdx] || "";
  const lane = dense ? (laneFull === "Авангард" ? "Аванг" : laneFull) : laneFull;
  const hpPct = Math.min(100, Math.round((hero.hp / 50) * 100));
  const shPct = Math.min(100, Math.round((hero.shield / 10) * 100));
  const dmgPct = Math.min(100, Math.round((hero.dmg / 10) * 100));
  const midLabel = hero.role === "fighter" || hero.role === "assassin" ? "Атака" : "Щит";
  const midVal = hero.role === "fighter" || hero.role === "assassin" ? hero.dmg : hero.shield;
  const midPct = hero.role === "fighter" || hero.role === "assassin" ? dmgPct : shPct;
  const midBar = accent === "tertiary" ? "bg-tertiary" : accent === "secondary" ? "bg-secondary" : "bg-primary";
  const pad = dense ? "p-0.5" : compact ? "p-1" : "p-2";
  const nameSz = dense ? "text-[10px]" : compact ? "text-[11px]" : "text-[13px]";
  const barH = compact || dense ? "h-1" : "h-1.5";
  const labelSz = dense ? "text-[8px]" : compact ? "text-[9px]" : "text-[10px]";
  const heroFace = spriteFaceHtml(
    `<img alt="${hero.name}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 pointer-events-none mf-hero-portrait" src="${art}"/>`,
    { artSrc: art, desiredFace: "right" }
  );
  const shellClass = `dojo-squad-slot is-filled group relative rounded-xl bg-[#1a1613] border shadow-lg overflow-hidden flex flex-col justify-between min-h-0 h-full text-left ${
    interactive
      ? "cursor-pointer hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      : "pointer-events-none"
  }${showStats ? "" : " is-stats-off"}${dense ? " is-dense" : ""}`;
  const open = interactive
    ? `<button type="button" class="${shellClass}" data-accent="${accent}" data-squad-hero="${hero.templateId}" data-lane="${laneIdx}" title="Убрать из отряда">`
    : `<div class="${shellClass}" data-accent="${accent}" data-lane="${laneIdx}" title="${hero.roleRu || ""} · ${laneFull}">`;
  const close = interactive ? `</button>` : `</div>`;
  const statsHtml = showStats
    ? `<div class="flex flex-col gap-0.5"><div class="flex justify-between ${labelSz}"><span class="text-outline">HP</span><span class="text-secondary font-bold">${hero.hp}</span></div>
<div class="w-full bg-[#231f1c] ${barH} rounded-full overflow-hidden"><div class="bg-secondary h-full rounded-full" style="width:${hpPct}%"></div></div></div>
<div class="flex flex-col gap-0.5"><div class="flex justify-between ${labelSz}"><span class="text-outline">${midLabel}</span><span class="${accentText} font-bold">${midVal}</span></div>
<div class="w-full bg-[#231f1c] ${barH} rounded-full overflow-hidden"><div class="${midBar} h-full rounded-full" style="width:${midPct}%"></div></div></div>
<div class="flex flex-col gap-0.5"><div class="flex justify-between ${labelSz}"><span class="text-outline">Урон</span><span class="text-on-surface font-bold">${hero.dmg}</span></div>
<div class="w-full bg-[#231f1c] ${barH} rounded-full overflow-hidden"><div class="bg-on-surface/60 h-full rounded-full" style="width:${dmgPct}%"></div></div></div>`
    : "";
  const roleBadge = dense
    ? `<span class="px-1 py-0.5 rounded bg-black/80 backdrop-blur border border-outline-variant/40 ${accentText} flex items-center shrink-0" title="${hero.roleRu || ""}"><span class="material-symbols-outlined text-[11px]">${hero.roleIcon || "pets"}</span></span>`
    : `<span class="px-1.5 py-0.5 rounded bg-black/80 backdrop-blur border border-outline-variant/40 ${accentText} text-[8px] font-bold flex items-center gap-0.5 min-w-0"><span class="material-symbols-outlined text-[10px] shrink-0">${hero.roleIcon || "pets"}</span><span class="truncate">${hero.roleRu}</span></span>`;
  const laneBadge = `<span class="px-1 py-0.5 rounded bg-black/80 backdrop-blur border border-outline-variant/40 ${accentText} ${dense ? "text-[8px]" : "text-[9px]"} font-bold shrink-0">${lane}</span>`;
  const footMeta = dense
    ? `<div class="flex flex-col gap-0 min-w-0"><h4 class="font-bold ${nameSz} text-white truncate leading-tight">${hero.name}</h4><span class="${accentText} text-[8px] font-bold whitespace-nowrap">${formatSheetNum(hero.bm || 0)} БМ</span></div>`
    : `<div class="flex items-center justify-between gap-1"><h4 class="font-bold ${nameSz} text-white truncate">${hero.name}</h4>${
        compact
          ? `<span class="${accentText} text-[9px] font-bold whitespace-nowrap">${formatSheetNum(hero.bm || 0)} БМ</span>`
          : `<span class="${accentText} text-[10px] font-bold whitespace-nowrap">Слот ${visualPos + 1}</span>`
      }</div>`;
  return `${open}
<div class="absolute inset-0 z-0">
${heroFace}
<div class="absolute inset-0 bg-gradient-to-t from-[#110d0b] via-[#110d0b]/75 to-transparent"></div>
</div>
<div class="relative z-10 ${pad} flex items-center justify-between gap-0.5">
${roleBadge}
${laneBadge}
</div>
<div class="relative z-10 ${pad} flex flex-col gap-0.5 bg-gradient-to-t from-[#110d0b] via-[#110d0b]/95 to-transparent mt-auto">
${footMeta}
${statsHtml}
${tip ? `<span class="text-[9px] text-outline/80 font-bold mt-0.5">${tip}</span>` : ""}
</div>
${close}`;
}

/** Resolve practice-shaped hero for arena/collection cat (fallback if not in PRACTICE_HEROES). */
function arenaHeroForCat(cat) {
  if (!cat) return null;
  const known = practiceHeroByTemplate(cat.templateId);
  if (known) return known;
  const entry = pvpRosterEntry(cat.templateId);
  const role = entry.roleKey || "fighter";
  const roleIcon =
    role === "tank"
      ? "shield"
      : role === "support"
        ? "healing"
        : role === "ranger"
          ? "adjust"
          : role === "mage"
            ? "auto_awesome"
            : role === "assassin"
              ? "flash_on"
              : "swords";
  const accent =
    role === "support" || role === "ranger"
      ? "secondary"
      : role === "fighter" || role === "mage"
        ? "tertiary"
        : "primary";
  return {
    templateId: cat.templateId,
    name: entry.fullName || entry.name,
    short: entry.name,
    role,
    roleRu: entry.roleRu,
    roleIcon,
    accent,
    hp: entry.hp || 30,
    shield: Math.max(1, Math.round((entry.hp || 30) / 5)),
    dmg: Math.max(1, Math.round((entry.bm || 4500) / 500)),
    bm: entry.bm || 4500,
  };
}

function arenaSquadEmptyCard(visualPos) {
  const laneIdx = PRACTICE_VISUAL_LANES[visualPos] ?? visualPos;
  const lane = PRACTICE_LANE_LABEL[laneIdx] || "";
  const meta = PRACTICE_EMPTY_SLOT_META[visualPos] || PRACTICE_EMPTY_SLOT_META[0];
  const accent = meta.accent || "primary";
  const accentText = practiceAccentTextClass(accent);
  return `<div class="dojo-squad-slot is-empty relative rounded-xl border-2 border-dashed border-outline-variant/40 bg-[#1a1613]/80 flex flex-col items-center justify-center gap-1 min-h-0 h-full pointer-events-none px-1" data-lane="${laneIdx}">
<span class="text-[9px] font-bold ${accentText} uppercase">${lane}</span>
<span class="material-symbols-outlined text-[18px] text-outline">add</span>
<span class="text-[8px] text-outline text-center leading-tight">Пусто</span>
</div>`;
}

function practiceMatchAllyCard(hero, accentFallback) {
  if (!hero) {
    return `<div class="flex flex-col items-center opacity-60">
<div class="dojo-match-card w-16 h-28 rounded-lg bg-[#1a1613] overflow-hidden relative border border-dashed border-outline-variant/50 flex flex-col items-center justify-center gap-1 text-outline">
<span class="material-symbols-outlined text-[20px]">person_off</span>
<span class="text-[8px] font-bold">Слот</span>
</div>
<span class="text-[10px] text-outline mt-1 font-bold">Пусто</span>
</div>`;
  }
  const accent = hero.accent || accentFallback || "primary";
  const accentText = practiceAccentTextClass(accent);
  const art = catHeroArt(hero.templateId) || "";
  const face = spriteFaceHtml(
    `<img alt="${hero.short}" class="w-full h-full object-cover object-top mf-hero-portrait" src="${art}"/>`,
    { artSrc: art, desiredFace: "right" }
  );
  return `<div class="flex flex-col items-center">
<div class="dojo-match-card w-16 h-28 rounded-lg bg-[#1a1613] overflow-hidden relative shadow-[0_0_12px_rgba(253,186,69,0.35)] border-2" data-accent="${accent}">
${face}
<div class="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent"></div>
<div class="absolute bottom-1 inset-x-0 text-center"><span class="text-[9px] ${accentText} font-bold truncate block px-1">${hero.short}</span></div>
</div>
<span class="text-[10px] ${accentText} mt-1 font-bold">Готов!</span>
</div>`;
}

function dojoElIcon(el) {
  if (el === "fire") return "🔥";
  if (el === "water") return "💧";
  if (el === "wind") return "💨";
  return "·";
}

function dojoRosterCardHtml(key) {
  const hero = PRACTICE_HEROES[key];
  if (!hero) return "";
  const el = practiceElementOf(hero);
  const art = catHeroThumb(hero.templateId) || "";
  const accent = hero.accent === "tertiary" ? "tertiary" : hero.accent === "secondary" ? "secondary" : "primary";
  const base = CONTENT_CAT_BASE[hero.templateId] || {};
  const hp = base.hp ?? hero.hp;
  const tone =
    accent === "tertiary"
      ? {
          hover: "hover:border-tertiary",
          chip: "border-tertiary/40 text-tertiary",
          stat: "text-tertiary",
          btn: "text-tertiary border-tertiary/40 hover:bg-tertiary hover:text-on-tertiary",
        }
      : accent === "secondary"
        ? {
            hover: "hover:border-secondary",
            chip: "border-secondary/40 text-secondary",
            stat: "text-secondary",
            btn: "text-secondary border-secondary/40 hover:bg-secondary hover:text-on-secondary",
          }
        : {
            hover: "hover:border-primary",
            chip: "border-primary/40 text-primary",
            stat: "text-primary",
            btn: "text-primary border-primary/40 hover:bg-primary hover:text-on-primary",
          };
  return `<div class="relative bg-[#1a1613] rounded-lg border border-outline-variant/40 ${tone.hover} transition-all overflow-hidden flex flex-col shadow-md group cursor-pointer h-36 dojo-roster-card" data-hero="${key}" data-role="${hero.role}" data-el="${el}" tabindex="0">
<div class="absolute inset-0 z-0">
<img alt="${hero.name}" class="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300 mf-hero-portrait" src="${art}" decoding="async">
<div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent"></div>
</div>
<div class="relative z-10 flex items-center justify-between p-1">
<div class="bg-black/75 px-1.5 py-0.5 rounded border ${tone.chip} text-[9px] font-bold flex items-center gap-0.5"><span class="material-symbols-outlined text-[10px]">${hero.roleIcon}</span> ${hero.roleRu}</div>
<div class="bg-black/75 px-1 py-0.5 rounded border border-outline-variant/40 text-[10px]">${dojoElIcon(el)}</div>
</div>
<div class="relative z-10 mt-auto p-1.5 flex flex-col justify-end bg-gradient-to-t from-black/80 to-transparent">
<div class="font-bold text-[11px] text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">${hero.short}</div>
<div class="flex items-center justify-between mt-1">
<span class="${tone.stat} font-bold text-[10px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" data-dojo-bm="1">${hp} HP</span>
<button type="button" class="bg-black/60 backdrop-blur-sm ${tone.btn} border text-[9px] font-bold px-1.5 py-0.5 rounded transition-colors shadow-sm">+ В отряд</button>
</div>
</div>
</div>`;
}

/** Replace the stitch 12-archetype grid with the elven 18. */
function renderDojoRoster(root) {
  if (!root) return;
  let grid = root.querySelector("[data-dojo-roster]");
  if (!grid) {
    grid = root.querySelector("[data-hero]")?.parentElement || null;
    if (grid) grid.setAttribute("data-dojo-roster", "1");
  }
  if (!grid) return;
  grid.innerHTML = DOJO_ROSTER_KEYS.map(dojoRosterCardHtml).join("");
  root.querySelectorAll("span").forEach((span) => {
    if ((span.textContent || "").includes("Архетип")) span.textContent = "(18 героев)";
  });
}

function renderPracticeSquad() {
  const root = $("viewPractice");
  if (!root) return;
  ensureOriginMobileChrome();
  if (originShellReady()) {
    syncOriginPracticeShell();
    return;
  }
  ensurePracticeSquadState();
  renderDojoRoster(root);
  applyDojoRosterFilter(root);
  syncOriginDockActive();
  const squad = state.practiceSquad;
  const heroes = squad.map((id) => practiceHeroByTemplate(id)).filter(Boolean);
  const n = heroes.length;
  const hpPool = heroes.reduce((s, h) => {
    const base = CONTENT_CAT_BASE[h.templateId];
    return s + (base?.hp ?? h.hp ?? 0);
  }, 0);
  const countEl = $("dojoSquadCount");
  const readyEl = $("dojoSquadReady");
  const powerEl = $("dojoSquadPower");
  const synEl = $("dojoSquadSynergy");
  if (countEl) {
    countEl.textContent = n === 0 ? "0 / 3" : n === 3 ? "Готов · 3 / 3" : `${n} / 3`;
    countEl.className =
      n === 3
        ? "px-2 py-0.5 rounded-full bg-secondary/10 border border-secondary/30 text-secondary text-[10px] font-bold"
        : "px-2 py-0.5 rounded-full bg-surface-container-high border border-outline-variant/40 text-outline text-[10px] font-bold";
  }
  if (readyEl) {
    readyEl.textContent = n === 3 ? "Можно начинать" : "Нужно 3 кота";
    readyEl.className = n === 3 ? "text-secondary" : "text-outline";
  }
  if (powerEl) powerEl.textContent = `${hpPool} HP`;
  if (synEl) synEl.classList.add("hidden");

  // Hide soft-launch debug chrome on dojo.
  root.querySelectorAll("[data-toggle]").forEach((el) => {
    el.hidden = true;
  });
  root.querySelectorAll("[data-preset]").forEach((btn) => {
    const id = btn.getAttribute("data-preset");
    if (id && id !== "t1") btn.hidden = true;
  });

  const grid = $("dojoSelectedSquad") || root.querySelector("[data-dojo-selected-squad]");
  if (grid) {
    // Visual L→R = тыл · центр · танк (sim lanes via PRACTICE_VISUAL_LANES). CreatePvE keeps sim order.
    const cells = [];
    for (let visualPos = 0; visualPos < 3; visualPos++) {
      const laneIdx = PRACTICE_VISUAL_LANES[visualPos];
      const hero = heroes[laneIdx] || null;
      cells.push(hero ? practiceSquadFilledSlot(hero, visualPos) : practiceSquadEmptySlot(visualPos));
    }
    grid.innerHTML = cells.join("");
  }

  const match = $("dojoMatchAllies") || root.querySelector("[data-dojo-match-allies]");
  if (match) {
    const accents = ["secondary", "tertiary", "primary"];
    match.innerHTML = PRACTICE_VISUAL_LANES.map((laneIdx, visualPos) =>
      practiceMatchAllyCard(heroes[laneIdx] || null, accents[visualPos])
    ).join("");
  }

  root.querySelectorAll("[data-hero]").forEach((card) => {
    const key = card.getAttribute("data-hero");
    const hero = practiceHeroByKey(key);
    const on = !!(hero && squad.includes(hero.templateId));
    const slotIdx = on ? squad.indexOf(hero.templateId) : -1;
    card.classList.toggle("is-picked", on);
    card.setAttribute("aria-pressed", on ? "true" : "false");
    const portrait = card.querySelector("img");
    if (portrait) {
      // D-040: framed roster cats always face right.
      applySpriteFacing(portrait, {
        artSrc: portrait.getAttribute("src") || (hero ? catHeroArt(hero.templateId) : ""),
        desiredFace: "right",
      });
    }
    const btn = card.querySelector("button");
    if (btn) {
      btn.textContent = on ? `Слот ${slotIdx + 1}` : "+ В отряд";
    }
    if (hero) {
      const base = CONTENT_CAT_BASE[hero.templateId];
      const hpLabel = `${base?.hp ?? hero.hp} HP`;
      for (const span of card.querySelectorAll("span")) {
        const t = span.textContent || "";
        if (/\d[\d\s,]*\s*БМ/.test(t) || span.hasAttribute("data-dojo-bm")) {
          span.setAttribute("data-dojo-bm", "1");
          span.textContent = hpLabel;
          break;
        }
      }
    }
  });

  // D-040: lobby dummy / monster previews always face left (not arena backdrops).
  root.querySelectorAll("img[src*='/dojo/'], img[src*='/monsters/']").forEach((img) => {
    const src = img.getAttribute("src") || "";
    if (/arena|backdrop|bg-|background|load-arena/i.test(src)) return;
    if (!/dummy-|battle\/|monsters\//i.test(src)) return;
    applySpriteFacing(img, { artSrc: src, desiredFace: "left" });
  });

  const startBtn = root.querySelector("#btnDojoStart, .dojo-start");
  if (startBtn) {
    const ready = n === 3;
    startBtn.classList.toggle("is-disabled", !ready);
    startBtn.classList.toggle("dojo-cta-ready", ready);
    startBtn.disabled = !ready;
    startBtn.setAttribute("aria-disabled", ready ? "false" : "true");
    startBtn.style.opacity = ready ? "" : "0.45";
    startBtn.style.pointerEvents = ready ? "" : "none";
  }
}

function nudgeDojoNeedSquad() {
  const grid = $("dojoSelectedSquad");
  if (!grid) return;
  grid.classList.remove("dojo-need-squad");
  void grid.offsetWidth;
  grid.classList.add("dojo-need-squad");
  window.setTimeout(() => grid.classList.remove("dojo-need-squad"), 450);
}

function formatPvpSearchElapsed(ms) {
  const s = Math.max(0, Math.floor(Number(ms) / 1000) || 0);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function stopPvpSearchTick() {
  if (state.pvpSearchTick) {
    clearInterval(state.pvpSearchTick);
    state.pvpSearchTick = null;
  }
  if (state.pvpSearchPoll) {
    clearInterval(state.pvpSearchPoll);
    state.pvpSearchPoll = null;
  }
  state.pvpSearchStartedAt = 0;
}

/** Android APK local stub — Capacitor www + loopback apkhost for /api (PvP bots only). */
function isApkLocal() {
  try {
    if (window.MYTHFEL_SHELL?.mode === "local_stub") return true;
    const q = new URLSearchParams(location.search);
    if (q.get("apk_local") === "1" || q.get("apk_local") === "true") return true;
    if (location.hostname === "127.0.0.1" && String(location.port) === "18765") return true;
  } catch (_) {}
  return false;
}

/** Loopback origin for battle/liveops/dev when HUD is served by Capacitor (not apkhost). */
function apkApiOrigin() {
  try {
    const fromShell = window.MYTHFEL_SHELL?.apiOrigin;
    if (fromShell) return String(fromShell).replace(/\/$/, "");
  } catch (_) {}
  return "http://127.0.0.1:18765";
}

function apiUrl(path) {
  if (!isApkLocal() || typeof path !== "string") return path;
  if (path.startsWith("/api/")) return apkApiOrigin() + path;
  return path;
}

/** Wait until loopback apkhost answers (MainActivity starts it in parallel). */
async function waitForApkApi(ms = 20000) {
  if (!isApkLocal()) return true;
  const origin = apkApiOrigin();
  const deadline = Date.now() + ms;
  let lastErr = "";
  while (Date.now() < deadline) {
    try {
      const r = await fetch(origin + "/healthz", { cache: "no-store" });
      if (r.ok) return true;
      lastErr = "HTTP " + r.status;
    } catch (e) {
      lastErr = e?.message || String(e);
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  console.warn("waitForApkApi timeout", origin, lastErr);
  return false;
}

async function fetchApkStubJson(name) {
  const res = await fetch("./apk-stub/" + name, { cache: "no-store" });
  if (!res.ok) throw new Error("apk-stub " + name + " " + res.status);
  return res.json();
}

/** Phone/APK chrome hook for CSS (D-068 · web-hud-mobile). */
function applyApkLocalChrome() {
  if (!isApkLocal()) return;
  document.documentElement.classList.add("apk-local");
  document.body?.classList?.add("apk-local");
  ensureOriginMobileChrome();
}

function loadPvpBotMmStub() {
  if (isApkLocal()) {
    state.pvpBotMmStub = true;
    persistPvpBotMmStub();
    return;
  }
  try {
    const raw = localStorage.getItem("mythfel_sl_pvp_bot_mm");
    if (raw === "0" || raw === "false") state.pvpBotMmStub = false;
    else if (raw === "1" || raw === "true") state.pvpBotMmStub = true;
  } catch {
    /* keep default */
  }
}

function persistPvpBotMmStub() {
  try {
    localStorage.setItem("mythfel_sl_pvp_bot_mm", state.pvpBotMmStub ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function syncPvpBotMmToggleUi() {
  const btn = $("arenaBotMmToggle");
  if (!btn) return;
  const on = !!state.pvpBotMmStub;
  btn.textContent = on ? "Боты: вкл" : "Боты: выкл";
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  btn.classList.toggle("bg-secondary/15", on);
  btn.classList.toggle("text-secondary", on);
  btn.classList.toggle("border-secondary/30", on);
  btn.classList.toggle("bg-surface-container-high", !on);
  btn.classList.toggle("text-on-surface-variant", !on);
  btn.classList.toggle("border-outline-variant/40", !on);
}

function syncPvpSearchCtaUi() {
  const cta = $("btnArenaSearch");
  if (!cta) return;
  const icon = $("arenaSearchCtaIcon");
  const label = $("arenaSearchCtaLabel");
  if (state.pvpSearching) {
    cta.classList.add("is-searching");
    cta.disabled = false;
    if (icon) icon.textContent = "close";
    if (label) label.textContent = "Отмена";
  } else {
    cta.classList.remove("is-searching");
    cta.disabled = false;
    if (icon) icon.textContent = "swords";
    if (label) label.textContent = "Начать поиск";
  }
  const oxSearch = $("mfOxPvpSearch");
  if (oxSearch) oxSearch.textContent = state.pvpSearching ? "Отмена" : "Искать бой";
  if (($("mfOxPvpFoeSlots") || $("mfOxPvpSearchPane")) && typeof syncOriginPvpSearchPane === "function") {
    syncOriginPvpSearchPane();
  }
}

function syncPvpSearchStatusUi() {
  const status = $("arenaSearchStatus");
  const icon = $("arenaSearchIcon");
  const timer = $("arenaSearchTimer");
  const row = $("arenaSearchStatusRow");
  if (!status) return;
  if (state.pvpSearching) {
    const elapsed = Date.now() - (state.pvpSearchStartedAt || Date.now());
    status.textContent = "Идёт поиск";
    if (icon) {
      icon.textContent = "search";
      icon.classList.remove("hidden");
    }
    if (timer) {
      timer.textContent = formatPvpSearchElapsed(elapsed);
      timer.classList.remove("hidden");
      timer.setAttribute("aria-hidden", "false");
    }
    if (row) row.dataset.state = "searching";
    syncPvpSearchCtaUi();
    return;
  }
  if (state.pvpOpponentTeam?.length === 3) {
    status.textContent = "Соперник найден";
    if (icon) {
      icon.textContent = "person_check";
      icon.classList.remove("hidden");
    }
    if (timer) {
      timer.classList.add("hidden");
      timer.setAttribute("aria-hidden", "true");
    }
    if (row) row.dataset.state = "found";
    syncPvpSearchCtaUi();
    return;
  }
  status.textContent = "";
  if (icon) icon.classList.add("hidden");
  if (timer) {
    timer.classList.add("hidden");
    timer.setAttribute("aria-hidden", "true");
  }
  if (row) row.dataset.state = "idle";
  syncPvpSearchCtaUi();
}

function clearPvpSearchTimer() {
  if (state.pvpSearchTimer) {
    clearTimeout(state.pvpSearchTimer);
    state.pvpSearchTimer = null;
  }
  stopPvpSearchTick();
  state.pvpSearching = false;
  syncPvpSearchCtaUi();
}

function pvpMmUserId() {
  return state.session?.userId || state.profile?.userId || state.profile?.login || "local_smoke";
}

function pvpMmDisplayName() {
  return (
    state.profile?.login ||
    state.session?.userId ||
    state.profile?.userId ||
    "Игрок"
  );
}

async function leavePvpMmQueue() {
  try {
    await api("/api/dev/pvp/mm/leave", {
      method: "POST",
      body: JSON.stringify({ userId: pvpMmUserId() }),
    });
  } catch (err) {
    console.warn("pvp mm leave", err);
  }
}

async function cancelPvpSearch() {
  if (!state.pvpSearching) return;
  const wasBot = !!state.pvpBotMmStub;
  clearPvpSearchTimer();
  if (!wasBot) await leavePvpMmQueue();
  syncPvpSearchStatusUi();
  toast("Поиск отменён");
}

function togglePvpBotMmStub() {
  if (isApkLocal()) {
    state.pvpBotMmStub = true;
    persistPvpBotMmStub();
    syncPvpBotMmToggleUi();
    toast("APK local: PvP только с ботами");
    return;
  }
  state.pvpBotMmStub = !state.pvpBotMmStub;
  persistPvpBotMmStub();
  syncPvpBotMmToggleUi();
  if (state.pvpSearching) {
    // Mode flip mid-search: cancel and restart on next CTA.
    cancelPvpSearch();
  }
  toast(state.pvpBotMmStub ? "Заглушка ботов: вкл" : "Заглушка ботов: выкл · пул игроков");
}

function applyPvpMmMatch(snap) {
  const opp = snap?.opponent;
  const team = normalizeTeamLike(opp?.team);
  if (team.length !== 3) return false;
  const team1 = normalizeTeamLike(snap?.team1);
  const team2 = normalizeTeamLike(snap?.team2);
  if (team1.length !== 3 || team2.length !== 3) return false;
  const seat = Number(snap?.seat);
  if (seat !== 0 && seat !== 1) return false;
  const matchId = String(snap?.matchId || "");
  if (!matchId) return false;
  clearPvpSearchTimer();
  state.pvpOpponentTeam = team;
  state.pvpOpponentName = String(opp?.name || opp?.userId || "Соперник");
  state.pvpMatchId = matchId;
  state.pvpSeat = seat;
  state.pvpTeam1 = team1;
  state.pvpTeam2 = team2;
  state.pvpLiveHuman = true;
  leavePvpMmQueue();
  syncPvpSearchStatusUi();
  const names = team.map((id) => pvpRosterEntry(id).name).join(" · ");
  toast(`Найден игрок: ${state.pvpOpponentName} · место ${seat + 1} · ${names}`);
  schedulePvpLoadAfterFound(1800);
  return true;
}

function normalizeTeamLike(team) {
  if (!Array.isArray(team)) return [];
  return team.map((id) => String(id || "")).filter(Boolean).slice(0, 3);
}

async function pollPvpMmOnce() {
  if (!state.pvpSearching || state.pvpBotMmStub) return;
  try {
    const { data } = await api(`/api/dev/pvp/mm?userId=${encodeURIComponent(pvpMmUserId())}`);
    if (data?.status === "matched") applyPvpMmMatch(data);
  } catch (err) {
    console.warn("pvp mm poll", err);
  }
}

function renderPvpArenaSquadList() {
  const host = $("arenaSquadList");
  if (!host) return;
  if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
  const active = String(pvpArenaPresetIndex());
  const count = $("arenaSquadCount");
  if (count) count.textContent = `${COL_SQUADS} команды`;
  // Content-sized rows + scroll (Practice roster pattern) — not stretch-to-fill,
  // so 3-up tiles stay portrait like dojo-roster-card instead of landscape slabs.
  host.style.gridTemplateRows = "";
  host.innerHTML = Array.from({ length: COL_SQUADS }, (_, pi) => {
    const preset = state.profile?.presets?.[pi] || { name: COL_SQUAD_NAMES[pi], catIds: [] };
    // Collection slots are visual тыл · центр · авангард (same L→R as dojo).
    const slotCats = [0, 1, 2].map((i) => collectionCatById(preset.catIds?.[i]) || null);
    const filled = slotCats.filter(Boolean).length;
    const on = String(pi) === active;
    const title = preset.name || COL_SQUAD_NAMES[pi];
    const cards = slotCats
      .map((cat, visualPos) => {
        const hero = arenaHeroForCat(cat);
        if (!hero) return arenaSquadEmptyCard(visualPos);
        return practiceSquadFilledSlot(hero, visualPos, {
          interactive: false,
          compact: true,
          dense: true,
          tip: "",
          showStats: false,
        });
      })
      .join("");
    return `<article data-arena-squad="${pi}" class="arena-squad${on ? " is-on" : ""} flex flex-col rounded-lg border ${on ? "border-primary/60" : "border-outline-variant/40"} bg-[#1a1613] px-1 py-0.5 cursor-pointer hover:border-primary/50 transition-colors" tabindex="0">
<header class="flex items-center justify-between gap-1 mb-0.5 flex-shrink-0"><b class="text-[10px] ${on ? "text-primary" : "text-on-surface-variant"} font-bold truncate">${title}</b>${on ? `<i class="text-[8px] text-secondary not-italic font-bold shrink-0">Активен</i>` : filled < 3 ? `<span class="text-[8px] text-outline shrink-0">${filled}/3</span>` : ""}</header>
<div class="grid grid-cols-3 gap-0.5">${cards}</div>
</article>`;
  }).join("");
}

function renderPvpArena() {
  const root = $("viewPvp");
  if (!root) return;
  ensureOriginMobileChrome();
  if (originShellReady()) {
    syncOriginPvpShell();
    return;
  }
  ensurePvpSquad();
  renderPvpArenaSquadList();
  const mode = state.pvpArenaMode || "ranked";
  root.querySelectorAll("[data-arena-mode]").forEach((btn) => {
    const on = btn.getAttribute("data-arena-mode") === mode;
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
  });
  const friendlyPanel = $("pvpFriendlyPanel");
  if (friendlyPanel) {
    friendlyPanel.classList.toggle("hidden", mode !== "friendly");
  }
  const crossChip = $("pvpCrossplayChip");
  if (crossChip) {
    crossChip.textContent = t("pvp.crossplay.badge", "Кросс-плей: TG · Web · Android · iOS (общий пул)");
  }
  syncPvpBotMmToggleUi();
  syncPvpSearchStatusUi();
  renderMvpPvpReplays();
  syncOriginDockActive();
}

async function renderMvpPvpReplays() {
  const ul = $("pvpReplaysList");
  const uid = state.session?.userId || state.profile?.userId;
  if (!ul || !uid || !isMvpBeta()) return;
  try {
    const { data } = await api(`/api/dev/replays?userId=${encodeURIComponent(uid)}`);
    if (!data?.ok) return;
    const countEl = $("pvpReplaysCount");
    if (countEl) countEl.textContent = `${data.replays.length}/${data.max || 10}`;
    if (!data.replays.length) {
      ul.innerHTML = `<li class="text-[10px] text-outline px-2 py-2">${state.locale === "ru" ? "Пока нет завершённых дуэлей" : "No finished battles yet"}</li>`;
      return;
    }
    ul.innerHTML = data.replays
      .map((r) => {
        const win = r.result === "p1_win";
        return `<li class="flex items-center gap-2 rounded-lg bg-[#1a1613] border ${win ? "border-secondary/25" : "border-tertiary/25"} px-2 py-1.5">
          <span class="w-10 text-center text-[9px] font-extrabold ${win ? "text-secondary bg-secondary/15" : "text-tertiary bg-tertiary/15"} rounded py-0.5">${win ? "WIN" : "LOSS"}</span>
          <span class="flex-1 min-w-0"><b class="truncate block">vs ${r.opponent || "?"}</b><span class="text-[9px] text-outline">${r.mode || "ranked"} · ${r.frameCount || 1}f</span></span>
          <button type="button" data-replay-open="${r.battleId}" class="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[9px] font-bold">Смотреть</button>
        </li>`;
      })
      .join("");
    if (ul.dataset.replayBound !== "1") {
      ul.dataset.replayBound = "1";
      ul.addEventListener("click", async (ev) => {
        const btn = ev.target.closest("[data-replay-open]");
        if (!btn) return;
        const bid = btn.getAttribute("data-replay-open");
        const curUid = state.session?.userId || state.profile?.userId;
        if (!bid || !curUid) return;
        try {
          const { data: rep } = await api(`/api/dev/replays/get?userId=${encodeURIComponent(curUid)}&battleId=${encodeURIComponent(bid)}`);
          const r = rep?.replay;
          toast(`Реплей ${bid}: ${r?.mode || "pvp"} · ${r?.result || "?"} · ${(r?.frames || []).length} кадров`);
        } catch {
          toast("Реплей недоступен");
        }
      });
    }
  } catch {
    /* keep fallback */
  }
}

function startPvpSearch() {
  if (!pvpUnlocked()) {
    showGateTip(t("gate.tip.pvp", "PvP откроется после 3 побед в Мифмире или тренировке"));
    return;
  }
  if (state.pvpSearching) {
    cancelPvpSearch();
    return;
  }
  ensurePvpSquad();
  clearPvpSearchTimer();
  state.pvpSearching = true;
  state.pvpOpponentTeam = null;
  state.pvpOpponentName = "";
  state.pvpSearchStartedAt = Date.now();
  syncPvpSearchStatusUi();
  state.pvpSearchTick = setInterval(() => {
    if (!state.pvpSearching) return;
    const elapsed = Date.now() - state.pvpSearchStartedAt;
    const timer = $("arenaSearchTimer");
    if (timer) timer.textContent = formatPvpSearchElapsed(elapsed);
    const badge = $("mfOxPvpSearchBadge");
    if (badge) badge.textContent = formatPvpSearchElapsed(elapsed);
  }, 250);

  if (state.pvpBotMmStub) {
    toast("Поиск · заглушка ботов…");
    state.pvpLiveHuman = false;
    state.pvpMatchId = "";
    state.pvpSeat = 0;
    state.pvpTeam1 = null;
    state.pvpTeam2 = null;
    stopPvpLivePoll();
    const delay = 1200 + Math.floor(Math.random() * 1400);
    state.pvpSearchTimer = setTimeout(() => {
      state.pvpSearchTimer = null;
      stopPvpSearchTick();
      state.pvpSearching = false;
      state.pvpOpponentTeam = rollPvpOpponentTeam(state.pvpSquad);
      state.pvpOpponentName = pickRandomItem(PVP_FOE_NAMES) || "Свора Гладиаторов";
      syncPvpSearchStatusUi();
      const names = state.pvpOpponentTeam.map((id) => pvpRosterEntry(id).name).join(" · ");
      toast(`Найден отряд: ${names}`);
      schedulePvpLoadAfterFound(1800);
    }, delay);
    return;
  }

  toast("Поиск игроков…");
  const enqueue = async () => {
    try {
      const { data } = await api("/api/dev/pvp/mm/enqueue", {
        method: "POST",
        body: JSON.stringify({
          userId: pvpMmUserId(),
          name: pvpMmDisplayName(),
          team: [...(state.pvpSquad || [])],
          mode: state.pvpArenaMode === "casual" ? "unranked" : "ranked",
          platform: clientPlatform(),
        }),
      });
      if (!state.pvpSearching) return;
      if (data?.status === "matched") {
        applyPvpMmMatch(data);
        return;
      }
    } catch (err) {
      console.warn("pvp mm enqueue", err);
      if (!state.pvpSearching) return;
      clearPvpSearchTimer();
      syncPvpSearchStatusUi();
      toast("Очередь MM недоступна");
      return;
    }
    state.pvpSearchPoll = setInterval(() => {
      pollPvpMmOnce();
    }, 800);
  };
  enqueue();
}

/** Painted guild hall / hub / members / tech / treasury — local CTAs + tips. */
function bindGuildHalls() {
  const ids = ["viewGuild", "viewGuildHub", "viewGuildMembers", "viewGuildTech", "viewGuildTreasury"];
  for (const id of ids) {
    const root = $(id);
    if (!root || root.dataset.guildHallBound === "1") continue;
    root.dataset.guildHallBound = "1";
    root.addEventListener("click", (ev) => {
      const tip = ev.target.closest("[data-hud-action]");
      if (tip && root.contains(tip)) {
        const act = tip.getAttribute("data-hud-action");
        ev.preventDefault();
        if (act === "guild-claim" || act === "guild-donate" || act === "guild-research") {
          toast("Скоро · награда / вклад ордена");
          return;
        }
        if (act === "guild-officers") {
          toast("Совет офицеров: скоро");
          return;
        }
        if (act === "guild-leave") {
          toast("Покинуть орден: скоро");
          return;
        }
        if (act === "guild-hearth") {
          toast("Дрова для очага: скоро");
        }
      }
    });
  }
}

function bindRaidBattleStub() {
  const root = $("viewRaidBattle");
  if (!root || root.dataset.raidBattleBound === "1") return;
  root.dataset.raidBattleBound = "1";
  root.addEventListener("click", (ev) => {
    const voteBtn = ev.target.closest("[data-raid-vote]");
    if (voteBtn && root.contains(voteBtn) && state.raidPathVoteOpen) {
      ev.preventDefault();
      castRaidPathVote(voteBtn.getAttribute("data-raid-vote"));
      return;
    }
    const potKey = ev.target.closest("[data-rb-pot]")?.getAttribute("data-rb-pot");
    if (potKey && root.contains(ev.target.closest("[data-rb-pot]"))) {
      ev.preventDefault();
      if (state.battle && !state.battle.result && state.battleMode === "boss") {
        void usePvpFightPotion(potKey);
      }
      return;
    }
    if (ev.target.closest("#rbAutoBattle") && root.contains(ev.target.closest("#rbAutoBattle"))) {
      ev.preventDefault();
      if (state.battle && !state.battle.result && state.battleMode === "boss") {
        togglePvpAutoBattle();
        paintRaidFightTray(raidFormationSnapshot());
      }
      return;
    }
    const btn = ev.target.closest("[data-hud-action]");
    if (!btn || !root.contains(btn)) return;
    const act = btn.getAttribute("data-hud-action");
    ev.preventDefault();
    if (act === "raid-path-bots") {
      fillRaidPathBotVotes();
      return;
    }
    if (act === "raid-path-lock") {
      if (resolveRaidPathVote()) {
        toast("Путь зафиксирован · жмите «В бой» на следующий узел");
      }
      return;
    }
    if (act === "raid-battle-start") {
      if (state.raidPathVoteOpen) {
        toast("Сначала выберите путь голосованием");
        return;
      }
      if (state.battle && !state.battle.result && state.battleMode === "boss") {
        if (state.pvpAutoBattle) return;
        void commitHandSelectionAndEndTurn();
        return;
      }
      startRaidNodeFight({ autoPlay: false });
      return;
    }
    if (act === "raid-battle-back") {
      if (state.battle && !state.battle.result && state.battleMode === "boss") {
        setPvpAutoBattle(false, { silent: true });
        clearHandSelection();
        state.turnCommitPlaying = false;
        state.battle = null;
        state.lastResult = null;
        state.oppThrowPlaying = false;
        state.actionBusy = false;
        hideOppThrow();
      }
      state.raidBattlePreview = false;
      state.raidPathVoteOpen = false;
      navigate("boss_raid", { primary: "combat" });
      return;
    }
    if (act === "raid-battle-form") {
      state.raidBattlePreview = false;
      state.formationMode = "raid";
      state.battleMode = "boss";
      navigate("formation", { primary: "combat" });
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (logicalViewId() !== "viewRaidBattle") return;
    if (ev.target.closest?.("input, textarea")) return;
    if (ev.code === "Escape") {
      ev.preventDefault();
      const back = root.querySelector('[data-hud-action="raid-battle-back"]');
      back?.click();
      return;
    }
    if (!(state.battle && !state.battle.result && state.battleMode === "boss")) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      if (state.pvpAutoBattle) return;
      requestEndTurn();
      return;
    }
    const digit = /^Digit([1-6])$/.exec(ev.code);
    if (digit) {
      ev.preventDefault();
      if (state.pvpAutoBattle) return;
      playHandCardByHotkey(Number(digit[1]) - 1);
    }
  });
}

/** Dense painted lobbies: dungeon / raid / guild war CTAs + local selection. */
function bindRaidLoadControls() {
  // Overlay may still sit on legacy viewBossRaid until first showRaidLoad adopts it.
  const root = raidLoadHost() || $("viewBossRaid");
  if (!root || root.dataset.raidLoadBound === "1") return;
  root.dataset.raidLoadBound = "1";
  const onLoadClick = (ev) => {
    // Only cancel/go on the load overlay — never match lobby CTAs.
    const actEl = ev.target.closest(".raid-load [data-raid-load]");
    const host = raidLoadHost() || root;
    if (!actEl || !host.contains(actEl)) return;
    const act = actEl.getAttribute("data-raid-load");
    ev.preventDefault();
    ev.stopPropagation();
    if (act === "close") showRaidLoad(false);
    else if (act === "go") {
      clearRaidLoadTimer();
      setRaidLoadProgress(100);
      finishDungeonOrRaidLoad();
    }
  };
  root.addEventListener("click", onLoadClick, true);
  // Legacy host may still hold the node until adopt — listen there too once.
  const legacy = $("viewBossRaid");
  if (legacy && legacy !== root && legacy.dataset.raidLoadBound !== "1") {
    legacy.dataset.raidLoadBound = "1";
    legacy.addEventListener("click", onLoadClick, true);
  }
  document.addEventListener("keydown", (ev) => {
    if (!raidLoadTabActive()) return;
    if (ev.target.closest?.("input, textarea")) return;
    const host = raidLoadHost() || root;
    const loading = host.dataset.raidLoading === "1";
    if (!loading) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      clearRaidLoadTimer();
      setRaidLoadProgress(100);
      finishDungeonOrRaidLoad();
    } else if (ev.code === "Escape") {
      ev.preventDefault();
      showRaidLoad(false);
    }
  });
}

function bindBattleModeLobbies() {
  bindRaidLoadControls();
  for (const id of ["viewBossDungeon", "viewBossRaid", "viewGuildBattle"]) {
    const root = $(id);
    if (!root || root.dataset.modeLobbyBound === "1") continue;
    root.dataset.modeLobbyBound = "1";
    root.addEventListener("click", (ev) => {
      if (id === "viewBossDungeon" || root.id === "viewBossDungeon") {
        const formCat = ev.target.closest("[data-dungeon-form-cat]");
        if (formCat && root.contains(formCat) && state.dungeonDeployOpen) {
          ev.preventDefault();
          dungeonToggleCatInDeploy(formCat.getAttribute("data-dungeon-form-cat"));
          return;
        }
        const formSlot = ev.target.closest("[data-dungeon-form-slot]");
        if (formSlot && root.contains(formSlot) && state.dungeonDeployOpen) {
          ev.preventDefault();
          const slot = Number(formSlot.getAttribute("data-dungeon-form-slot"));
          if (Number.isFinite(slot)) {
            collectionClearSlot(dungeonPresetIndex(), slot);
            ensureDungeonTestSquad();
            state.dungeonDeployConfirmed = false;
            renderDungeonFormationBoard();
            renderDungeonSquadStrip();
          }
          return;
        }
        const teamPick = ev.target.closest("[data-dungeon-team-pick]");
        if (teamPick && root.contains(teamPick)) {
          ev.preventDefault();
          const teamId = teamPick.getAttribute("data-dungeon-team-pick");
          if (!applyDungeonSquad(teamId)) return;
          state.dungeonDeployConfirmed = false;
          renderDungeonSquadStrip();
          renderDungeonTeamPicker();
          closeDungeonTeamPicker();
          if (state.dungeonDeployOpen) renderDungeonFormationBoard();
          toast(`Отряд «${dungeonActiveSquadName()}» выбран для данжа`);
          return;
        }
        const picker = $("dungeonTeamPicker");
        if (
          picker &&
          !picker.classList.contains("hidden") &&
          !ev.target.closest("#dungeonTeamPicker") &&
          !ev.target.closest('[data-hud-action="dungeon-formation"]')
        ) {
          closeDungeonTeamPicker();
        }
      }
      const pick = ev.target.closest(".dungeon-pick[data-dungeon]");
      if (pick && root.contains(pick) && !pick.classList.contains("is-locked")) {
        const dungId = pick.getAttribute("data-dungeon");
        if (dungId === "loot") return;
        state.dungeonLobbyKind = "dungeon";
        state.raidDeployOpen = false;
        state.raidDeployConfirmed = false;
        state.dungeonDeployConfirmed = false;
        if (!dungeonPartyReadyForStart()) state.dungeonDeployOpen = false;
        if (state.dungeonCatalogFilter === "raid") state.dungeonCatalogFilter = "all";
        selectDungeon(dungId, state.dungeonPath);
        toast(`Данж: ${dungeonById()?.title_ru || dungId}`);
        return;
      }
      const raidPick = ev.target.closest(".dungeon-pick[data-raid-id], [data-raid-id]");
      if (raidPick && root.contains(raidPick) && raidPick.getAttribute("data-raid-id")) {
        state.raidId = raidPick.getAttribute("data-raid-id") || state.raidId;
        state.dungeonLobbyKind = "raid";
        state.dungeonCatalogFilter =
          state.dungeonCatalogFilter === "dungeon" ? "all" : state.dungeonCatalogFilter;
        state.raidDeployConfirmed = false;
        state.dungeonDeployOpen = false;
        state.dungeonDeployConfirmed = false;
        if (!dungeonPartyReadyForStart()) state.raidDeployOpen = false;
        resetRaidPathVote();
        renderDungeonLobby();
        toast(raidDef()?.title_ru || state.raidId);
        return;
      }
      const formSlot = ev.target.closest("[data-raid-form-row]");
      if (
        formSlot &&
        root.contains(formSlot) &&
        (state.raidDeployOpen || state.dungeonDeployOpen)
      ) {
        const row = Number(formSlot.getAttribute("data-raid-form-row"));
        const col = Number(formSlot.getAttribute("data-raid-form-col"));
        toggleRaidDeploySlot(row, col);
        return;
      }
      // Path short/long is voted in-battle after entry squad — ignore lobby picks.
      if (ev.target.closest("[data-dungeon-path]")) return;
      const forkBtn = ev.target.closest("[data-dungeon-fork]");
      if (forkBtn && root.contains(forkBtn)) {
        selectDungeon(state.selectedDungeonId, "long", forkBtn.getAttribute("data-dungeon-fork"));
        toast(`Развилка F2: ${forkBtn.textContent.trim()}`);
        return;
      }
      const filter = ev.target.closest("[data-dungeon-filter]");
      if (filter && root.contains(filter)) {
        const next = filter.getAttribute("data-dungeon-filter") || "all";
        state.dungeonCatalogFilter = next;
        if (next === "raid") {
          state.dungeonLobbyKind = "raid";
          state.dungeonDeployOpen = false;
          state.dungeonDeployConfirmed = false;
        } else if (next === "dungeon") {
          state.dungeonLobbyKind = "dungeon";
          state.raidDeployOpen = false;
          state.raidDeployConfirmed = false;
        }
        renderDungeonLobby();
        return;
      }
      const sizeBtn = ev.target.closest("[data-gvg-size]");
      if (sizeBtn && root.contains(sizeBtn)) {
        const n = Number(sizeBtn.getAttribute("data-gvg-size")) || 3;
        state.guildBattleSize = n;
        root.querySelectorAll("[data-gvg-size]").forEach((el) => el.classList.toggle("is-on", el === sizeBtn));
        toast(`Формат GvG: ${n}v${n}`);
        return;
      }
      const actBtn = ev.target.closest("[data-hud-action]");
      if (!actBtn || !root.contains(actBtn)) return;
      const act = actBtn.getAttribute("data-hud-action");
      ev.preventDefault();
      if (act === "dungeon-start") {
        startDungeonRun();
        return;
      }
      if (act === "dungeon-buy-key") {
        buyDungeonKey(state.selectedDungeonId);
        return;
      }
      if (act === "dungeon-fill-party") {
        fillDungeonPartyBots();
        return;
      }
      if (act === "dungeon-solo-test") {
        enableDungeonSoloTestStub();
        return;
      }
      if (act === "dungeon-party-create") {
        createDungeonParty();
        return;
      }
      if (act === "dungeon-party-join") {
        joinDungeonParty();
        return;
      }
      if (act === "dungeon-party-ready") {
        toggleDungeonPartyReady();
        return;
      }
      if (act === "raid-start") {
        viewRaidFight({ autoPlay: false });
        return;
      }
      if (act === "dungeon-swap-order") {
        swapDungeonFrontRear();
        return;
      }
      if (act === "dungeon-open-collection") {
        closeDungeonTeamPicker();
        state.colPresetIndex = dungeonPresetIndex();
        navigate("collection", { primary: "character" });
        return;
      }
      if (act === "dungeon-formation" || act === "raid-formation" || act === "gvg-formation") {
        if (id === "viewBossDungeon" || root.id === "viewBossDungeon") {
          toggleDungeonTeamPicker();
          return;
        }
        if (id === "viewBossRaid" || root.id === "viewBossRaid") {
          navigate("boss_raid", { primary: "combat" });
          return;
        }
        navigate("formation", { primary: "combat" });
        return;
      }
      if (act === "dungeon-raid") {
        // Legacy CTA — keep for stitch copies; live lobby uses dungeon-swap-order.
        navigate("boss_raid", { primary: "combat" });
        return;
      }
      if (act === "raid-solo-test") {
        enableRaidSoloTestStub();
        return;
      }
      if (act === "raid-party-create") {
        createDungeonParty();
        return;
      }
      if (act === "raid-party-join") {
        joinDungeonParty();
        return;
      }
      if (act === "raid-party-ready") {
        toggleDungeonPartyReady();
        return;
      }
      if (act === "raid-fill-party") {
        fillDungeonPartyBots();
        return;
      }
      if (act === "raid-deploy-fill") {
        fillRaidLegionSlots(RAID_PARTY_SIZE);
        if (isRaidLobby()) {
          state.raidDeployConfirmed = false;
          state.raidDeployOpen = true;
        } else {
          state.dungeonDeployConfirmed = false;
          state.dungeonDeployOpen = true;
        }
        renderDungeonLobby();
        return;
      }
      if (act === "raid-deploy-clear") {
        fillRaidLegionSlots(0);
        if (isRaidLobby()) {
          state.raidDeployConfirmed = false;
          state.raidDeployOpen = true;
        } else {
          state.dungeonDeployConfirmed = false;
          state.dungeonDeployOpen = true;
        }
        renderDungeonLobby();
        return;
      }
      if (act === "raid-deploy-cancel") {
        closeRaidDeployModal();
        return;
      }
      if (act === "raid-deploy-confirm") {
        confirmRaidDeploy();
        return;
      }
      if (act === "dungeon-deploy-fill") {
        fillDungeonDeploySquad();
        return;
      }
      if (act === "dungeon-deploy-clear") {
        clearDungeonDeploySquad();
        return;
      }
      if (act === "dungeon-deploy-confirm") {
        confirmDungeonDeploy();
        return;
      }
      if (act === "raid-invite") {
        fillDungeonPartyBots();
        return;
      }
      if (act === "gvg-search") {
        startGuildBattle();
        return;
      }
      if (act === "gvg-hub") {
        navigate("hub");
      }
    });
  }
}

/** PvP Arena lobby: team presets, mode tabs, find-match → load sheet. */
function bindPvpArena() {
  const root = $("viewPvp");
  if (!root) return;
  renderPvpArena();
  if (root.dataset.arenaBound === "1") return;
  root.dataset.arenaBound = "1";

  root.addEventListener("click", (ev) => {
    const squad = ev.target.closest("[data-arena-squad]");
    if (squad && root.contains(squad)) {
      ev.preventDefault();
      const id = squad.getAttribute("data-arena-squad");
      if (!applyPvpArenaSquad(id)) return;
      renderPvpArena();
      toast(`Отряд «${pvpActiveSquadName()}» выбран для арены`);
      return;
    }
    const modeBtn = ev.target.closest("[data-arena-mode]");
    if (modeBtn && root.contains(modeBtn)) {
      ev.preventDefault();
      const mode = modeBtn.getAttribute("data-arena-mode");
      state.pvpArenaMode = mode;
      renderPvpArena();
      const labels = { ranked: "Рейтинг", casual: "Свободный (Unranked)", friendly: "Дружеская дуэль", gauntlet: "Гонтлет" };
      toast(`Режим: ${labels[mode] || mode}`);
      return;
    }
    if (ev.target.closest("#btnFriendlyCreate")) {
      ev.preventDefault();
      ensurePvpSquad();
      api("/api/dev/pvp/friendly/create", {
        method: "POST",
        body: JSON.stringify({
          userId: pvpMmUserId(),
          name: pvpMmDisplayName(),
          team: [...(state.pvpSquad || [])],
          platform: clientPlatform(),
        }),
      })
        .then(({ data }) => {
          if (!data?.ok) return;
          const url = `${location.origin}${data.webPath}`;
          const out = $("friendlyCodeOut");
          const txt = $("friendlyCodeText");
          if (txt) txt.textContent = `${data.inviteCode} · ${url}`;
          if (out) out.classList.remove("hidden");
          state.friendlyInviteUrl = url;
          state.friendlyInviteCode = data.inviteCode;
          toast(`Инвайт создан: ${data.inviteCode}`);
        })
        .catch(() => toast("Не удалось создать дружескую дуэль"));
      return;
    }
    if (ev.target.closest("#btnFriendlyCopy")) {
      ev.preventDefault();
      const link = state.friendlyInviteUrl || state.friendlyInviteCode || "";
      if (link) {
        navigator.clipboard?.writeText(link).catch(() => {});
        toast(`Скопировано: ${link}`);
      }
      return;
    }
    if (ev.target.closest("#btnFriendlyJoin")) {
      ev.preventDefault();
      const code = ($("friendlyCodeInput")?.value || "").trim().toUpperCase();
      if (!code) {
        toast("Введите код дружеской дуэли");
        return;
      }
      ensurePvpSquad();
      api("/api/dev/pvp/friendly/join", {
        method: "POST",
        body: JSON.stringify({
          inviteCode: code,
          userId: pvpMmUserId(),
          name: pvpMmDisplayName(),
          team: [...(state.pvpSquad || [])],
          platform: clientPlatform(),
        }),
      })
        .then(({ data }) => {
          if (data?.status === "matched") {
            applyPvpMmMatch(data);
          }
        })
        .catch((err) => toast(err?.message || "Инвайт не найден"));
      return;
    }
    const arenaTip = ev.target.closest("[data-arena]");
    if (arenaTip && root.contains(arenaTip)) {
      const tip = arenaTip.getAttribute("data-arena");
      if (tip === "rewards") {
        toast("Сезонные награды арены: скоро");
        return;
      }
    }
    const actBtn = ev.target.closest("[data-hud-action]");
    if (!actBtn || !root.contains(actBtn)) return;
    const act = actBtn.getAttribute("data-hud-action");
    ev.preventDefault();
    if (act === "pvp-search") {
      startPvpSearch();
      return;
    }
    if (act === "pvp-bot-mm-toggle") {
      togglePvpBotMmStub();
      return;
    }
    if (act === "pvp-formation") {
      swapPvpArenaFrontRear();
      return;
    }
    if (act === "pvp-replace-team") {
      state.colPresetIndex = pvpArenaPresetIndex();
      navigate("collection", { primary: "character" });
      return;
    }
    if (act === "pvp-rating") {
      navigate("rating_players");
    }
  });
}

function bindPracticeFightCtas() {
  const root = $("viewPractice");
  if (!root) return;
  renderPracticeSquad();
  if (root.dataset.practiceBound === "1") return;
  root.dataset.practiceBound = "1";
  const selectSquad = (id) => {
    root.querySelectorAll("[data-squad]").forEach((card) => {
      const on = card.getAttribute("data-squad") === id;
      card.classList.toggle("is-on", on);
      const badge = card.querySelector("header i");
      if (on && !badge) {
        const mark = document.createElement("i");
        mark.textContent = "Выбран";
        card.querySelector("header")?.appendChild(mark);
      } else if (!on && badge) badge.remove();
    });
  };
  root.addEventListener("click", (ev) => {
    const act = ev.target.closest("[data-load]")?.getAttribute("data-load");
    if (!act) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (act === "open") {
      if (!Array.isArray(state.practiceSquad) || state.practiceSquad.length !== 3) {
        toast("Выберите 3 котиков в боевой отряд");
        nudgeDojoNeedSquad();
        return;
      }
      showPracticeLoad(true);
    } else if (act === "close") showPracticeLoad(false);
    else if (act === "go") {
      clearPracticeLoadTimer();
      setPracticeLoadProgress(100);
      startPractice(false);
    }
  }, true);
  root.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-load]")) return;
    const removeBtn = ev.target.closest("[data-squad-hero]");
    if (removeBtn) {
      ev.preventDefault();
      removePracticeHero(removeBtn.getAttribute("data-squad-hero"));
      return;
    }
    const heroCard = ev.target.closest("[data-hero]");
    if (heroCard && root.contains(heroCard)) {
      ev.preventDefault();
      const key = heroCard.getAttribute("data-hero");
      const hero = practiceHeroByKey(key);
      if (hero && state.practiceSquad.includes(hero.templateId)) {
        removePracticeHero(hero.templateId);
      } else {
        addPracticeHero(key);
      }
      return;
    }
    const squad = ev.target.closest("[data-squad]");
    if (squad) {
      ev.preventDefault();
      selectSquad(squad.getAttribute("data-squad"));
      toast(`Отряд №${squad.getAttribute("data-squad")} выбран`);
      return;
    }
    const filterBtn = ev.target.closest("[data-dojo-filter]");
    if (filterBtn) {
      ev.preventDefault();
      const group = filterBtn.getAttribute("data-dojo-filter");
      const id = filterBtn.getAttribute("data-filter-id") || "";
      if (group === "role") {
        state.practiceFilterRole = state.practiceFilterRole === id ? "" : id;
      } else if (group === "el") {
        state.practiceFilterEl = state.practiceFilterEl === id ? "" : id;
      }
      renderPracticeSquad();
      return;
    }
    const toggle = ev.target.closest("[data-toggle]");
    if (toggle) {
      ev.preventDefault();
      return;
    }
    const preset = ev.target.closest("[data-preset]");
    if (preset) {
      ev.preventDefault();
      root.querySelectorAll("[data-preset]").forEach((btn) => {
        btn.classList.toggle("is-on", btn === preset);
      });
      toast(`Пресет: ${preset.textContent.trim()}`);
      return;
    }
    const dojo = ev.target.closest("[data-dojo]")?.getAttribute("data-dojo");
    if (dojo) {
      ev.preventDefault();
      if (dojo === "codex-toggle") {
        const panel = ev.target.closest(".dojo-tactical-codex") || $("dojoTacticalCodex");
        const head = panel?.querySelector("[data-dojo='codex-toggle']");
        if (!panel || !head) return;
        const open = panel.classList.toggle("is-collapsed") === false;
        head.setAttribute("aria-expanded", open ? "true" : "false");
        return;
      }
      if (dojo === "quick") {
        startPractice(true);
        return;
      }
      if (dojo === "autopick") {
        state.practiceSquad = [
          "shop_tank_fire",
          "shop_fighter_fire",
          "shop_support_water",
        ];
        renderPracticeSquad();
        toast("Авто-подбор 3v3 · Барсик · Рыжик · Мурка");
        return;
      }
      const tips = {
        reset: "Статистика додзё сброшена (локально)",
        roster: "Выберите котиков слева → отряд справа",
        guide: "Гайд додзё — soft launch stub",
        params: "Параметры симулятора — soft launch stub",
      };
      toast(tips[dojo] || "Додзё · stub");
      return;
    }
    const label = (ev.target.closest("button, a")?.textContent || "").toLowerCase();
    if (label.includes("назад")) {
      ev.preventDefault();
      navigate("yard");
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (state.tab !== "practice") return;
    if (ev.target.closest?.("input, textarea")) return;
    if (state.battle && !state.battle.result && state.battleMode === "practice") return;
    const loading = root.dataset.practiceLoad === "1";
    if (ev.code === "Space") {
      ev.preventDefault();
      if (loading) {
        clearPracticeLoadTimer();
        setPracticeLoadProgress(100);
        startPractice(false);
      } else {
        showPracticeLoad(true);
      }
    } else if (ev.code === "Escape") {
      if (loading) showPracticeLoad(false);
      else navigate("yard");
    }
  });
}

function qaSessionLogin() {
  return state.session?.userId || state.profile?.userId || state.profile?.login || "";
}

/** Normalize friends from login (strings) or /api/dev/friends (objects). */
function normalizeFriends(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((f) => {
      if (typeof f === "string") return { login: f, userId: f, online: true, cats: 18 };
      const login = f?.login || f?.userId || "";
      if (!login) return null;
      return {
        login,
        userId: f.userId || login,
        online: f.online !== false,
        cats: Number(f.cats) || 18,
      };
    })
    .filter(Boolean);
}

function friendLogin(f) {
  if (!f) return "";
  if (typeof f === "string") return f;
  return f.login || f.userId || "";
}

function formatChatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Moscow",
    });
  } catch {
    return "";
  }
}

async function loadFriendsSocial() {
  const login = qaSessionLogin();
  if (!login) {
    state.friends = [];
    return;
  }
  try {
    const { data } = await api(`/api/dev/friends?login=${encodeURIComponent(login)}`);
    state.friends = normalizeFriends(data?.friends);
  } catch (err) {
    console.warn("friends load", err);
  }
}

async function loadChatMessages({ peer = state.chatPeer, channel = state.chatChannel } = {}) {
  const login = qaSessionLogin();
  if (!login) {
    state.chatMessages = [];
    return;
  }
  try {
    const q =
      channel === "global" || !peer
        ? `/api/dev/chat?channel=global&login=${encodeURIComponent(login)}`
        : `/api/dev/chat?login=${encodeURIComponent(login)}&peer=${encodeURIComponent(peer)}`;
    const { data } = await api(q);
    state.chatMessages = Array.isArray(data?.messages) ? data.messages : [];
    state.chatChannel = data?.channel || channel;
    if (data?.peer) state.chatPeer = data.peer;
  } catch (err) {
    console.warn("chat load", err);
    state.chatMessages = [];
  }
}

async function sendChatMessage(text) {
  const login = qaSessionLogin();
  const body = String(text || "").trim();
  if (!login || !body) return false;
  const peer = state.chatPeer;
  const channel = peer ? "dm" : state.chatChannel || "global";
  try {
    await api("/api/dev/chat", {
      method: "POST",
      body: JSON.stringify({ login, peer: peer || undefined, channel, text: body }),
    });
    await loadChatMessages({ peer, channel });
    paintChatStream();
    return true;
  } catch (err) {
    toast(state.locale === "ru" ? `Чат: ${err.message || "ошибка"}` : `Chat: ${err.message}`);
    return false;
  }
}

function paintChatStream() {
  const stream = $("chatStream");
  if (!stream) return;
  const me = qaSessionLogin();
  const msgs = state.chatMessages || [];
  if (!msgs.length) {
    stream.innerHTML = `<div class="p-3 text-center text-[11px] text-outline-variant">Нет сообщений — напишите другу</div>`;
    return;
  }
  stream.innerHTML = msgs
    .map((m) => {
      const mine = m.from === me;
      const time = formatChatTime(m.ts);
      if (mine) {
        return `<div class="flex items-start gap-2 flex-row-reverse">
<span class="relative shrink-0"><span class="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-on-primary"><span class="material-symbols-outlined text-[18px]">pets</span></span></span>
<div class="min-w-0 flex-1 flex flex-col items-end">
<div class="flex items-center gap-1.5 mb-0.5"><span class="text-[9px] text-outline">${time}</span><span class="text-[8px] px-1 py-0.5 rounded bg-secondary/20 text-secondary font-bold">Вы</span><b class="text-[11px]">${escapeHtml(me)}</b></div>
<div class="rounded-xl rounded-tr-sm bg-primary-container text-on-primary-container px-2.5 py-2 text-[11px] font-semibold leading-snug max-w-[90%]">${escapeHtml(m.text)}</div>
</div></div>`;
      }
      return `<div class="flex items-start gap-2">
<span class="relative shrink-0"><span class="w-9 h-9 rounded-xl bg-[#2e2926] flex items-center justify-center text-primary"><span class="material-symbols-outlined text-[20px]">cruelty_free</span></span></span>
<div class="min-w-0 flex-1">
<div class="flex items-center gap-1.5 mb-0.5 flex-wrap"><b class="text-[11px] text-primary">${escapeHtml(m.from)}</b><span class="text-[9px] text-outline">${time}</span></div>
<div class="rounded-xl rounded-tl-sm bg-[#1a1613] border border-outline-variant/25 px-2.5 py-2 text-[11px] text-on-surface leading-snug">${escapeHtml(m.text)}</div>
</div></div>`;
    })
    .join("");
  stream.scrollTop = stream.scrollHeight;
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function findDmListHost() {
  return (
    $("dmPeerList") ||
    document.querySelector("#viewChatGlobal #dmPeerList") ||
    null
  );
}

function paintDmPeerList() {
  const dmBox = findDmListHost();
  if (!dmBox) return;
  const friends = state.friends || [];
  if (!friends.length) {
    dmBox.innerHTML = `<div class="p-2 text-[10px] text-outline">Нет друзей</div>`;
    return;
  }
  dmBox.innerHTML = friends
    .map((f) => {
      const id = friendLogin(f);
      const on = state.chatPeer === id;
      return `<button type="button" data-dm-peer="${escapeHtml(id)}" class="flex items-center justify-between p-1.5 rounded-lg ${on ? "bg-[#2e2926] border border-primary/45" : "hover:bg-[#1a1613] border border-transparent"} cursor-pointer text-left w-full">
<div class="flex items-center gap-2 min-w-0">
<span class="relative shrink-0"><span class="w-7 h-7 rounded-full bg-[#393430] flex items-center justify-center text-[10px] text-primary font-bold">${escapeHtml(String(id).slice(0, 2).toUpperCase())}</span><i class="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-secondary ring-1 ring-[#161310]"></i></span>
<div class="min-w-0"><b class="text-[11px] truncate block">${escapeHtml(id)}</b><span class="text-[9px] text-outline truncate block">ЛС</span></div>
</div>
</button>`;
    })
    .join("");
  dmBox.querySelectorAll("[data-dm-peer]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.chatPeer = btn.getAttribute("data-dm-peer");
      state.chatChannel = "dm";
      await loadChatMessages({ peer: state.chatPeer, channel: "dm" });
      paintDmPeerList();
      paintChatStream();
      updateChatHeader();
    });
  });
}

function updateChatHeader() {
  const root = $("viewChatGlobal");
  const title = root?.querySelector(".col-span-12.lg\\:col-span-5 b.text-\\[13px\\]");
  const lead = root?.querySelector(".col-span-12.lg\\:col-span-5 p.text-\\[9px\\].text-outline");
  const badge = root?.querySelector(".col-span-12.lg\\:col-span-5 .rounded-full");
  if (state.chatPeer) {
    if (title) title.textContent = `ЛС · ${state.chatPeer}`;
    if (lead) lead.textContent = "Личные сообщения";
    if (badge) badge.innerHTML = `<i class="w-1.5 h-1.5 rounded-full bg-secondary"></i>2`;
  } else {
    if (title) title.textContent = "Общий чат";
    if (lead) lead.textContent = "Пустой канал — пишите друзьям в ЛС";
    if (badge) badge.innerHTML = `<i class="w-1.5 h-1.5 rounded-full bg-secondary"></i>0`;
  }
  const mode = root?.querySelector(".dojo-mode");
  if (mode) mode.textContent = state.chatPeer ? `ЛС · ${state.chatPeer}` : "Общий чат QA";
  const input = $("chatInput");
  if (input) {
    input.placeholder = state.chatPeer
      ? `Написать ${state.chatPeer}…`
      : "Написать в общий…";
  }
}

function clearLoungeJunk() {
  const lounge = $("loungeList");
  if (!lounge) return;
  const friends = state.friends || [];
  const me = qaSessionLogin();
  lounge.innerHTML = [
    me
      ? `<div class="flex items-center justify-between p-1.5 rounded-lg bg-[#2e2926]/60 border border-primary/20"><div class="flex items-center gap-2 min-w-0"><span class="w-8 h-8 rounded-xl bg-primary flex items-center justify-center text-on-primary"><span class="material-symbols-outlined text-[18px]">pets</span></span><div class="min-w-0"><b class="text-[11px] text-primary truncate block">${escapeHtml(me)} <span class="text-[8px] px-1 rounded bg-secondary/20 text-secondary">Вы</span></b><span class="text-[9px] text-secondary truncate block">В таверне</span></div></div></div>`
      : "",
    ...friends.map((f) => {
      const id = friendLogin(f);
      return `<button type="button" data-dm-peer="${escapeHtml(id)}" class="flex items-center justify-between p-1.5 rounded-lg hover:bg-[#1a1613] cursor-pointer text-left w-full"><div class="flex items-center gap-2 min-w-0"><span class="w-8 h-8 rounded-xl bg-[#393430] flex items-center justify-center text-primary"><span class="material-symbols-outlined text-[18px]">cruelty_free</span></span><div class="min-w-0"><b class="text-[11px] truncate block">${escapeHtml(id)}</b><span class="text-[9px] text-outline truncate block">друг · онлайн</span></div></div></button>`;
    }),
  ].join("");
  lounge.querySelectorAll("[data-dm-peer]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.chatPeer = btn.getAttribute("data-dm-peer");
      state.chatChannel = "dm";
      await loadChatMessages({ peer: state.chatPeer, channel: "dm" });
      paintDmPeerList();
      paintChatStream();
      updateChatHeader();
    });
  });
}

function scrubFriendsChrome() {
  const root = $("viewChatFriends");
  if (!root) return;
  const n = (state.friends || []).length;
  const peer = state.chatPeer || friendLogin(state.friends[0]) || "—";
  root.querySelectorAll("b.text-primary.text-\\[16px\\], b.text-secondary.text-\\[16px\\], b.text-tertiary.text-\\[16px\\]").forEach((el, i) => {
    if (i === 0) el.textContent = String(n);
    else if (i === 1) el.textContent = String(n);
    else if (i === 2) el.textContent = "0";
  });
  const filterBtns = root.querySelectorAll("aside .grid.grid-cols-2 button");
  if (filterBtns[0]) filterBtns[0].textContent = `Все (${n})`;
  if (filterBtns[1]) filterBtns[1].textContent = `Онлайн (${n})`;
  if (filterBtns[2]) filterBtns[2].textContent = "В бою (0)";
  if (filterBtns[3]) filterBtns[3].textContent = "Заявки (0)";
  root.querySelectorAll("aside .mt-auto").forEach((box) => {
    box.innerHTML = `<div class="flex items-center justify-between"><span class="text-[11px] font-bold flex items-center gap-1"><span class="material-symbols-outlined text-tertiary text-[16px]">person_add</span>Входящие</span><span class="text-[9px] px-1.5 py-0.5 rounded-full bg-tertiary/30 text-tertiary font-bold">0</span></div><p class="text-[10px] text-outline">Заявок нет</p>`;
  });
  root.querySelectorAll(".flex.items-center.justify-between.pt-1.text-\\[10px\\]").forEach((el) => {
    el.innerHTML = `<span>Показано ${n} из ${n}</span><span class="text-primary font-bold">QA друзья</span>`;
  });
  const dossier = root.querySelector(".mode-grid > aside.col-span-12.lg\\:col-span-4");
  if (dossier) {
    dossier.innerHTML = `<div class="flex items-center justify-between flex-shrink-0 px-0.5 mb-2"><div class="flex items-center gap-1"><span class="material-symbols-outlined text-primary text-[18px]">badge</span><span class="font-bold text-[12px]">Досье друга</span></div><span class="text-[9px] px-1.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/30 font-bold">Онлайн</span></div>
<div class="flex gap-2 bg-[#161310] rounded-xl border border-outline-variant/40 p-2 flex-shrink-0">
<span class="w-16 h-16 rounded-xl bg-primary/20 border-2 border-primary/50 flex items-center justify-center flex-shrink-0"><span class="material-symbols-outlined text-primary text-[28px]">cruelty_free</span></span>
<div class="min-w-0 flex-1"><b class="text-primary text-[13px] truncate block">${escapeHtml(peer)}</b><p class="text-[10px] text-on-surface-variant mt-1">QA аккаунт · 18 котов · полный кит</p></div>
</div>
<button type="button" class="mt-2 w-full py-2 rounded-xl bg-primary text-on-primary text-[11px] font-bold" data-path="chat_global" data-dm-peer="${escapeHtml(peer)}">Написать ЛС</button>`;
    dossier.querySelector("[data-dm-peer]")?.addEventListener("click", () => {
      state.chatPeer = peer;
      state.chatChannel = "dm";
      navigate("chat_global");
    });
  }
  const headerOnline = root.querySelector("nav .hidden.md\\:flex");
  if (headerOnline) {
    headerOnline.innerHTML = `<span class="material-symbols-outlined text-secondary text-[14px]">circle</span><span class="text-on-surface font-bold">${n} онлайн</span><span class="text-outline">·</span><span class="text-primary font-bold">${n} в круге</span><span class="text-outline">·</span><span class="text-tertiary font-bold">0 заявок</span>`;
  }
  root.querySelectorAll("span").forEach((s) => {
    if (/в сети|в бою/i.test(s.textContent || "")) {
      s.textContent = `${n} в сети · 0 в бою`;
    }
  });
}

function scrubChatChrome() {
  const root = $("viewChatGlobal");
  if (!root) return;
  // Hide static town channels (Общий/Клан/Торговля/LFG) — keep DM list live.
  root.querySelectorAll("aside .flex.flex-col.flex-1.min-h-0").forEach((col) => {
    col.querySelectorAll(":scope > .flex.items-center.justify-between").forEach((row) => {
      if (!row.hasAttribute("data-dm-peer")) row.classList.add("hidden");
    });
  });
  root.querySelectorAll("aside .rounded-xl.bg-\\[\\#1a1613\\].border.border-primary\\/30").forEach((el) => {
    el.classList.add("hidden");
  });
  root.querySelectorAll("aside .rounded-lg.bg-\\[\\#1a1613\\].border.border-primary\\/25").forEach((el) => {
    el.classList.add("hidden");
  });
  const insp = $("inspectorPanel");
  if (insp) {
    const peer = state.chatPeer || "—";
    insp.innerHTML = `<div class="flex items-center justify-between mb-1.5"><span class="text-[9px] text-outline uppercase font-bold tracking-wide">Собеседник</span><span class="text-[9px] px-1.5 py-0.5 rounded bg-secondary/15 text-secondary font-bold">Онлайн</span></div>
<div class="flex items-center gap-2 mb-2">
<span class="w-11 h-11 rounded-xl bg-[#2e2926] flex items-center justify-center text-primary shrink-0"><span class="material-symbols-outlined text-[24px]">cruelty_free</span></span>
<div class="min-w-0"><b class="text-[12px] text-on-surface truncate block">${escapeHtml(peer)}</b><p class="text-[10px] text-primary font-bold">QA · 18 котов</p></div>
</div>`;
  }
  root.querySelectorAll("aside .flex.items-center.justify-between.pb-1\\.5").forEach((el) => {
    if (/очаге/i.test(el.textContent || "")) {
      const n = (state.friends || []).length + 1;
      el.querySelector("span") && (el.querySelector("span").textContent = `В круге (${n})`);
    }
  });
  const headerOnline = root.querySelector("nav .hidden.md\\:flex");
  if (headerOnline) {
    const n = (state.friends || []).length + 1;
    headerOnline.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse"></span><span class="text-on-surface font-bold">QA</span><span class="text-outline">·</span><span class="text-secondary font-bold">${n} в круге</span>`;
  }
}

async function renderFriendsSocial() {
  await loadFriendsSocial();
  const list = $("friends-list");
  if (list) {
    const friends = state.friends || [];
    if (!friends.length) {
      list.innerHTML = `<div class="p-3 text-center text-[11px] text-outline-variant">Нет друзей — войдите как login1…login4</div>`;
    } else {
      list.innerHTML = friends
        .map((f) => {
          const id = friendLogin(f);
          return `<button type="button" data-dm-peer="${escapeHtml(id)}" class="friend-card grid grid-cols-12 items-center px-2 py-1.5 rounded-lg bg-[#1a1613] border border-outline-variant/25 hover:border-primary/40 text-left w-full">
<div class="col-span-6 flex items-center gap-1.5 min-w-0">
<span class="relative w-8 h-8 rounded-lg bg-primary/15 border border-primary/35 flex items-center justify-center flex-shrink-0"><span class="material-symbols-outlined text-primary text-[16px]">cruelty_free</span><i class="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-secondary ring-1 ring-[#161310]"></i></span>
<div class="min-w-0"><b class="text-[11px] truncate block">${escapeHtml(id)}</b><p class="text-[9px] text-on-surface-variant truncate">QA · ${Number(f.cats) || 18} котов</p></div>
</div>
<div class="col-span-3 text-right"><b class="text-[11px]">—</b></div>
<div class="col-span-2 text-right"><span class="text-[9px] text-secondary font-bold">Онлайн</span></div>
<div class="col-span-1 flex justify-center"><span class="material-symbols-outlined text-[14px] text-outline">mail</span></div>
</button>`;
        })
        .join("");
      list.querySelectorAll("[data-dm-peer]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.chatPeer = btn.getAttribute("data-dm-peer");
          state.chatChannel = "dm";
          navigate("chat_global");
        });
      });
    }
  }
  scrubFriendsChrome();
  wireChatComposer();
}

async function renderChatSocial() {
  await loadFriendsSocial();
  if (!state.chatPeer && (state.friends || []).length) {
    state.chatPeer = friendLogin(state.friends[0]);
    state.chatChannel = "dm";
  }
  await loadChatMessages({ peer: state.chatPeer, channel: state.chatPeer ? "dm" : "global" });
  scrubChatChrome();
  paintDmPeerList();
  clearLoungeJunk();
  paintChatStream();
  updateChatHeader();
  wireChatComposer();
}

function wireChatComposer() {
  const form = $("chatForm");
  if (!form || form.dataset.qaBound === "1") return;
  form.dataset.qaBound = "1";
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const input = $("chatInput");
    const text = input?.value || "";
    if (!text.trim()) return;
    const ok = await sendChatMessage(text);
    if (ok && input) input.value = "";
  });
}

/** Telegram Mini App: signed initData from the SDK, or "" outside Telegram. */
function telegramInitData() {
  const init = window.Telegram?.WebApp?.initData;
  return typeof init === "string" ? init : "";
}

/** Soft-launch auth — QA accounts validate password; others free smoke. Telegram: signed initData. */
async function stubLogin({ login = "", password = "", register = false, tgInitData = "" } = {}) {
  const btn = $("submitBtn");
  const originalHtml = btn?.innerHTML;
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="material-symbols-outlined animate-spin text-lg">progress_activity</span> <span>Открытие портала...</span>`;
  }
  try {
    const { data } = tgInitData
      ? await api("/api/tg/login", {
          method: "POST",
          body: JSON.stringify({ initData: tgInitData }),
        })
      : await api("/api/dev/login", {
          method: "POST",
          body: JSON.stringify({ login, password, register: !!register }),
        });
    state.session = data?.session || { userId: data?.profile?.userId || "guest_smoke" };
    state.friends = normalizeFriends(data?.friends);
    state.chatPeer = friendLogin(state.friends[0]) || null;
    state.chatChannel = "dm";
    state.chatMessages = [];
    state.selectedCatId = null;
    if (data?.profile) {
      applyStarterGrant(data.profile);
      if (data.profile.qaFullKit) applyQaFullKit(data.profile);
      else loadGearStub();
    }
    state.loggedIn = true;
    await syncMvpStateFromServer();
    // After MVP state sync (it replaces profile.cats) — D-077: all 18 shop commons owned.
    ensureOriginElvenRosterOwned();
    if (typeof loadCollectionPresetsLocal === "function") loadCollectionPresetsLocal();
    if (typeof collectionEnsurePresets === "function") collectionEnsurePresets();
    log(
      `stubAuth ok user=${state.session.userId} cats=${(state.profile?.cats || data?.profile?.cats || []).length} friends=${state.friends.length}`,
    );
    toast(
      data?.message === "qa account"
        ? state.locale === "ru"
          ? `Вход ${login} · ${data.profile?.cats?.length || 0} котов`
          : `Signed in ${login}`
        : state.locale === "ru"
          ? "Вход выполнен"
          : "Signed in",
    );
    // Friendly duel deep-link (?duel=CODE or TG start_param=duel_CODE)
    const duelParam =
      new URLSearchParams(location.search).get("duel") ||
      (window.Telegram?.WebApp?.initDataUnsafe?.start_param || "").replace(/^duel_/i, "");
    if (duelParam && /^[A-Za-z0-9]{4,16}$/.test(duelParam)) {
      state.pvpArenaMode = "friendly";
      navigate("pvp", { primary: "combat" });
      const inp = $("friendlyCodeInput");
      if (inp) inp.value = duelParam.toUpperCase();
      toast(`Код дружеской дуэли: ${duelParam.toUpperCase()}`);
      return true;
    }
    navigate(bootTabAfterLogin());
    return true;
  } catch (err) {
    if (err.status === 401 || err.status === 409) {
      toast(
        state.locale === "ru"
          ? err.status === 409
            ? "Аккаунт уже есть"
            : "Неверный пароль"
          : err.message || "auth failed",
      );
      return false;
    }
    if (tgInitData) {
      // Telegram login must not fall back to a guest session.
      console.warn("telegram login", err);
      toast(state.locale === "ru" ? "Не удалось войти через Telegram" : "Telegram sign-in failed");
      return false;
    }
    console.warn("stub login", err);
    state.loggedIn = true;
    navigate(bootTabAfterLogin());
  } finally {
    if (btn && originalHtml) {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
  }
}

function wireLoginForm() {
  window.mythfelStubLogin = (e) => {
    e?.preventDefault?.();
    const register = $("viewLogin")?.dataset.auth === "register";
    const login = register
      ? $("registerNameInput")?.value || $("registerEmailInput")?.value || ""
      : $("loginUserInput")?.value || "";
    const password = register
      ? $("registerPasswordInput")?.value || ""
      : $("passwordInput")?.value || "";
    stubLogin({ login, password, register });
  };
  // Stitch inline scripts are stripped at build — restore tab / password UI helpers.
  window.switchTab = (mode) => {
    const loginTab = $("tabLogin");
    const registerTab = $("tabRegister");
    const view = $("viewLogin");
    const active =
      "py-2 rounded-lg font-label-lg text-xs font-extrabold transition-all duration-200 bg-gradient-to-b from-amber-500 to-amber-600 text-black shadow-md flex items-center justify-center gap-1.5 uppercase tracking-wide";
    const idle =
      "py-2 rounded-lg font-label-lg text-xs font-bold text-amber-200/70 hover:text-amber-100 transition-all duration-200 flex items-center justify-center gap-1.5 uppercase tracking-wide";
    if (!loginTab || !registerTab) return;
    if (mode === "register") {
      registerTab.className = active;
      loginTab.className = idle;
      if (view) view.dataset.auth = "register";
    } else {
      loginTab.className = active;
      registerTab.className = idle;
      if (view) delete view.dataset.auth;
    }
  };
  if (new URLSearchParams(location.search).get("auth") === "register") {
    window.switchTab("register");
  }
  window.togglePassword = () => {
    const pass = $("passwordInput");
    const eyeIcon = $("eyeIcon");
    if (!pass) return;
    if (pass.type === "password") {
      pass.type = "text";
      if (eyeIcon) eyeIcon.textContent = "visibility_off";
    } else {
      pass.type = "password";
      if (eyeIcon) eyeIcon.textContent = "visibility";
    }
  };
  // Social stubs also free-enter
  const root = $("viewLogin");
  if (root && root.dataset.stubSocial !== "1") {
    root.dataset.stubSocial = "1";
    root.addEventListener("click", (ev) => {
      const role = ev.target.closest("[data-role]");
      if (role && root.contains(role)) {
        root.querySelectorAll("[data-role]").forEach((el) => el.classList.toggle("is-selected", el === role));
        return;
      }
      const guild = ev.target.closest("[data-guild]");
      if (guild && root.contains(guild)) {
        root.querySelectorAll("[data-guild]").forEach((el) => el.classList.toggle("is-selected", el === guild));
        return;
      }
      const btn = ev.target.closest("button");
      if (!btn || btn.id === "submitBtn" || btn.id === "tabLogin" || btn.id === "tabRegister") return;
      const label = (btn.textContent || "").toLowerCase();
      const provider = label.includes("telegram")
        ? "telegram"
        : label.includes("vk")
          ? "vk"
          : label.includes("google")
            ? "google"
            : label.includes("steam")
              ? "steam"
              : "";
      if (provider) {
        ev.preventDefault();
        const tgInitData = provider === "telegram" ? telegramInitData() : "";
        if (provider === "telegram" && !tgInitData) {
          // Opened in a regular browser: Telegram login needs the Mini App.
          toast(state.locale === "ru" ? "Откройте игру через бота Telegram" : "Open the game via the Telegram bot");
          return;
        }
        stubLogin({ login: `social_${provider}`, password: "", tgInitData });
      }
    });
  }
}

function stubLogout() {
  state.loggedIn = false;
  state.battle = null;
  state.tab = "login";
  state.primary = "combat";
  document.body.classList.add("mythfel-login");
  navigate("login");
  toast(t("auth.logout", "Вы вышли (stub)"));
}

const SETTINGS_STORAGE_KEY = "mythfel_settings_v1";
const SETTINGS_AVATARS = [
  "/stitch-assets/cat-heroes/tank-fire.webp",
  "/stitch-assets/cat-heroes/fighter-fire.webp",
  "/stitch-assets/cat-heroes/support-water.webp",
  "/stitch-assets/cat-heroes/mage-fire.webp",
  "/stitch-assets/cat-heroes/assassin-wind.webp",
  "/stitch-assets/cat-heroes/ranger-water.webp",
];
const DEFAULT_SETTINGS = {
  nickname: "",
  avatarIdx: 0,
  email: "keeper.m***@mifius.realm",
  runeGlow: true,
  hearthParticles: true,
  musicVol: 65,
  sfxVol: 90,
  notifyFarm: true,
  notifyColosseum: true,
  twoFactor: true,
  showHallOfFame: true,
  allowFriendDuels: true,
  hideTavernStats: false,
  activeSection: "profile",
};

function loadSettingsState() {
  if (state.settings) return state.settings;
  let saved = {};
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) saved = JSON.parse(raw) || {};
  } catch {
    saved = {};
  }
  state.settings = { ...DEFAULT_SETTINGS, ...saved };
  return state.settings;
}

function saveSettingsState() {
  const s = loadSettingsState();
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* ignore storage quota */
  }
}

const ORIGIN_SETTINGS_V = "2";

function ensureOriginSettingsShell() {
  if (!originShellReady()) return null;
  let shell = $("mfOxSettingsShell");
  if (shell && shell.dataset.settingsV !== ORIGIN_SETTINGS_V) {
    shell.remove();
    shell = null;
    $("viewSettings")?.classList.remove("mf-has-origin-shell");
  }
  shell = mountOriginShell(
    "viewSettings",
    "mfOxSettingsShell",
    `
    <div class="mf-ox-world mf-ox-world--settings">
      <section class="mf-ox-settings" aria-label="Настройки">
        <header class="mf-ox-settings__head">
          <button type="button" class="mf-ox-settings__avatar" id="mfOxSetAvatar" title="Сменить аватар">
            <img id="mfOxSetAvatarImg" alt="" decoding="async"/>
          </button>
          <div class="mf-ox-settings__who">
            <strong id="mfOxSetName">Хранитель</strong>
            <em id="mfOxSetTag">#—</em>
            <div class="mf-ox-settings__nick" id="mfOxSetNickRow" hidden>
              <input id="mfOxSetNickInput" type="text" maxlength="24" placeholder="Никнейм" />
              <button type="button" class="mf-ox-btn mf-ox-btn--tiny" id="mfOxSetNickSave">OK</button>
            </div>
          </div>
          <div class="mf-ox-settings__lang" role="group" aria-label="Язык">
            <button type="button" class="mf-ox-chip mf-ox-chip--inline" data-ox-set-lang="ru">RU</button>
            <button type="button" class="mf-ox-chip mf-ox-chip--inline" data-ox-set-lang="en">EN</button>
          </div>
        </header>

        <div class="mf-ox-settings__scroll">
          <div class="mf-ox-settings__rows">
            <label class="mf-ox-settings__row">
              <span>Музыка</span>
              <input id="mfOxSetMusic" type="range" min="0" max="100" step="1" />
              <em id="mfOxSetMusicVal">65%</em>
            </label>
            <label class="mf-ox-settings__row">
              <span>Звуки</span>
              <input id="mfOxSetSfx" type="range" min="0" max="100" step="1" />
              <em id="mfOxSetSfxVal">90%</em>
            </label>
            <button type="button" class="mf-ox-settings__row mf-ox-settings__toggle" data-ox-set-toggle="runeGlow">
              <span>Свечение рун</span>
              <i class="mf-ox-switch" aria-hidden="true"></i>
            </button>
            <button type="button" class="mf-ox-settings__row mf-ox-settings__toggle" data-ox-set-toggle="hearthParticles">
              <span>Частицы очага</span>
              <i class="mf-ox-switch" aria-hidden="true"></i>
            </button>
            <button type="button" class="mf-ox-settings__row mf-ox-settings__toggle" data-ox-set-toggle="notifyColosseum">
              <span>Уведомления арены</span>
              <i class="mf-ox-switch" aria-hidden="true"></i>
            </button>
          </div>

          <div class="mf-ox-settings__account">
            <div class="mf-ox-settings__email">
              <span>Email</span>
              <strong id="mfOxSetEmail">—</strong>
            </div>
            <div class="mf-ox-settings__email-edit">
              <input id="mfOxSetEmailInput" type="email" placeholder="новый email…" autocomplete="email" />
              <button type="button" class="mf-ox-btn mf-ox-btn--tiny" id="mfOxSetEmailSave">Привязать</button>
            </div>
          </div>
        </div>

        <footer class="mf-ox-settings__foot">
          <button type="button" class="mf-ox-btn mf-ox-btn--amber" id="mfOxSetNick">Никнейм</button>
          <button type="button" class="mf-ox-btn" id="mfOxSetDone">Готово</button>
          <button type="button" class="mf-ox-btn mf-ox-btn--ghost" id="mfOxSetLogout">Выйти</button>
        </footer>
      </section>
    </div>`,
  );
  if (shell) shell.dataset.settingsV = ORIGIN_SETTINGS_V;
  return shell;
}

function renderSettings() {
  const s = loadSettingsState();
  const root = $("viewSettings");
  if (!root) return;
  if (originShellReady()) {
    ensureOriginMobileChrome();
    ensureOriginSettingsShell();
  }
  const shell = $("mfOxSettingsShell");
  if (!shell) return;

  const fallbackName = state.profile?.name || state.login || "Хранитель";
  const nameEl = $("mfOxSetName");
  if (nameEl) nameEl.textContent = s.nickname || fallbackName;
  const tagEl = $("mfOxSetTag");
  if (tagEl) {
    const pid = state.profile?.playerId || state.session?.userId || "";
    tagEl.textContent = pid ? `#${String(pid).slice(0, 8).toUpperCase()}` : "#LOCAL";
  }
  const avatarEl = $("mfOxSetAvatarImg");
  if (avatarEl) avatarEl.src = SETTINGS_AVATARS[s.avatarIdx % SETTINGS_AVATARS.length];

  const linkedEmail = state.profile?.linkedEmail || "";
  const emailEl = $("mfOxSetEmail");
  if (emailEl) {
    emailEl.textContent =
      linkedEmail ||
      s.email ||
      (state.locale === "ru" ? "Не привязан" : "Not linked");
  }

  const musicEl = $("mfOxSetMusic");
  const sfxEl = $("mfOxSetSfx");
  if (musicEl) musicEl.value = String(s.musicVol);
  if (sfxEl) sfxEl.value = String(s.sfxVol);
  const musicVal = $("mfOxSetMusicVal");
  const sfxVal = $("mfOxSetSfxVal");
  if (musicVal) musicVal.textContent = `${s.musicVol}%`;
  if (sfxVal) sfxVal.textContent = `${s.sfxVol}%`;

  shell.querySelectorAll("[data-ox-set-toggle]").forEach((btn) => {
    const key = btn.getAttribute("data-ox-set-toggle");
    btn.classList.toggle("is-on", !!s[key]);
    btn.setAttribute("aria-pressed", s[key] ? "true" : "false");
  });
  shell.querySelectorAll("[data-ox-set-lang]").forEach((btn) => {
    btn.classList.toggle("is-on", btn.getAttribute("data-ox-set-lang") === state.locale);
  });
  syncOriginTopbar();
}

function wireSettings() {
  const root = $("viewSettings");
  if (!root || root.dataset.wired === "1") return;
  root.dataset.wired = "1";

  root.addEventListener("click", (e) => {
    if (!originShellReady()) return;
    const shell = ensureOriginSettingsShell();
    if (!shell || !shell.contains(e.target)) return;

    if (e.target.closest("#mfOxSetAvatar")) {
      const s = loadSettingsState();
      s.avatarIdx = (s.avatarIdx + 1) % SETTINGS_AVATARS.length;
      saveSettingsState();
      renderSettings();
      toast(state.locale === "ru" ? "Аватар обновлён" : "Avatar updated");
      return;
    }
    const lang = e.target.closest("[data-ox-set-lang]")?.getAttribute("data-ox-set-lang");
    if (lang) {
      state.locale = lang;
      renderAll();
      return;
    }
    const toggle = e.target.closest("[data-ox-set-toggle]")?.getAttribute("data-ox-set-toggle");
    if (toggle) {
      const s = loadSettingsState();
      s[toggle] = !s[toggle];
      saveSettingsState();
      renderSettings();
      return;
    }
    if (e.target.closest("#mfOxSetNick")) {
      const row = $("mfOxSetNickRow");
      const inp = $("mfOxSetNickInput");
      if (!row || !inp) return;
      const show = row.hasAttribute("hidden");
      if (show) {
        row.removeAttribute("hidden");
        inp.value = $("mfOxSetName")?.textContent || "";
        inp.focus();
      } else {
        row.setAttribute("hidden", "");
      }
      return;
    }
    if (e.target.closest("#mfOxSetNickSave")) {
      const val = ($("mfOxSetNickInput")?.value || "").trim();
      if (!val) {
        toast(state.locale === "ru" ? "Введите никнейм" : "Enter nickname");
        return;
      }
      const s = loadSettingsState();
      s.nickname = val;
      saveSettingsState();
      $("mfOxSetNickRow")?.setAttribute("hidden", "");
      renderSettings();
      toast(state.locale === "ru" ? `Никнейм: ${val}` : `Nickname: ${val}`);
      return;
    }
    if (e.target.closest("#mfOxSetEmailSave")) {
      const inp = $("mfOxSetEmailInput");
      const email = (inp?.value || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        toast(state.locale === "ru" ? "Укажите корректный email" : "Enter a valid email");
        return;
      }
      const uid = state.session?.userId || state.profile?.userId;
      if (uid) {
        api("/api/dev/account/email", {
          method: "POST",
          body: JSON.stringify({ userId: uid, email }),
        })
          .then(({ data }) => {
            if (data?.ok && state.profile) state.profile.linkedEmail = data.linkedEmail;
          })
          .catch(() => {});
      }
      const s = loadSettingsState();
      s.email = email;
      saveSettingsState();
      if (inp) inp.value = "";
      renderSettings();
      toast(state.locale === "ru" ? `Email ${email} привязан` : `Email ${email} linked`);
      return;
    }
    if (e.target.closest("#mfOxSetDone")) {
      saveSettingsState();
      navigate(state.prevTab || "hub");
      return;
    }
    if (e.target.closest("#mfOxSetLogout")) {
      stubLogout();
    }
  });

  root.addEventListener("input", (e) => {
    if (e.target?.id === "mfOxSetMusic" || e.target?.id === "mfOxSetSfx") {
      const s = loadSettingsState();
      s.musicVol = Number($("mfOxSetMusic")?.value ?? 65);
      s.sfxVol = Number($("mfOxSetSfx")?.value ?? 90);
      saveSettingsState();
      renderSettings();
    }
  });
}

function wireButtons() {
  $("btnBrandHub")?.addEventListener("click", () => navigate("hub"));
  $("btnSettings")?.addEventListener("click", () => navigate("settings"));
  $("btnLogout")?.addEventListener("click", () => stubLogout());
  wireSettings();
  $("btnLoginEnter")?.addEventListener("click", () => {
    stubLogin({
      login: $("loginUserInput")?.value || "wire_dock",
      password: $("passwordInput")?.value || "",
    });
  });
  wireLoginForm();
  $("btnPracticeBattle")?.addEventListener("click", () => startPractice(false));
  $("btnPracticeHub")?.addEventListener("click", () => navigate("hub"));
  $("btnCodexHub")?.addEventListener("click", () => navigate("hub"));
  $("btnBossFirstWave")?.addEventListener("click", () => {
    state.battleMode = "boss";
    state.selectedStageId = state.bossFirst?.waves?.[state.bossWaveIndex]?.stageId || "boss_first_w1";
    startYard(false);
  });
  $("btnTutorial").addEventListener("click", () => {
    state.battleMode = "pve";
    state.selectedStageId = YARD_STAGE;
    startTutorial();
  });
  $("btnYardBattle").addEventListener("click", () => {
    state.battleMode = "pve";
    // Full chapter run from wave 1 soldiers (same as pveLoadStart).
    state.pveStage = "entrance";
    state.selectedStageId = pveStageId(state.pveChapter, "entrance");
    resetPveCarryAlive();
    startYard(false);
  });
  $("btnYardAuto").addEventListener("click", () => {
    state.battleMode = "pve";
    state.pveStage = "entrance";
    state.selectedStageId = pveStageId(state.pveChapter, "entrance");
    resetPveCarryAlive();
    startYard(true);
  });
  $("btnYardToFormation").addEventListener("click", () => navigate("formation"));
  bindYardForm();
  $("btnFormationBattle").addEventListener("click", () => {
    // Formation «В бой» → current Mythmir chapter soldiers (not practice dummies).
    state.battleMode = "pve";
    state.pveStage = "entrance";
    state.selectedStageId = pveStageId(state.pveChapter, "entrance");
    resetPveCarryAlive();
    startYard(false);
  });
  $("btnFormationYard").addEventListener("click", () => navigate("yard"));
  $("btnFormationTavern").addEventListener("click", () => navigate("tavern"));
  $("btnBossDungeonRaid")?.addEventListener("click", () => navigate("boss_raid"));
  $("btnBossDungeonHub")?.addEventListener("click", () => navigate("hub"));
  $("btnBossRaidHub")?.addEventListener("click", () => navigate("hub"));
  $("btnBossRaidFormation")?.addEventListener("click", () => navigate("formation"));
  $("btnBossRaidDungeon")?.addEventListener("click", () => navigate("boss_dungeon"));
  $("btnEndTurn").addEventListener("click", () => {
    void commitHandSelectionAndEndTurn();
  });
  $("btnSurrender").addEventListener("click", () => submitAction({ kind: "surrender" }));
  $("btnBackHub").addEventListener("click", () => {
    clearHandSelection();
    state.turnCommitPlaying = false;
    state.battle = null;
    state.lastResult = null;
    state.selectedKeep = null;
    navigate("hub");
  });
  $("btnResultHub").addEventListener("click", () => {
    clearHandSelection();
    state.battle = null;
    state.lastResult = null;
    navigate("hub");
  });
  $("btnResultYard").addEventListener("click", () => {
    state.battle = null;
    state.lastResult = null;
    navigate("yard");
  });
  $("btnResultRetry").addEventListener("click", () => {
    state.battle = null;
    state.lastResult = null;
    startYard(false);
  });
  $("btnResultFormation").addEventListener("click", () => {
    state.battle = null;
    state.lastResult = null;
    navigate("formation");
  });
  $("btnPvpAuto").addEventListener("click", () => pvpAuto());
  $("btnPvpFormation").addEventListener("click", () => navigate("formation"));
  $("btnRefreshReplays").addEventListener("click", () => refreshReplays());
  $("btnHomeEquipDemo")?.addEventListener("click", () => {
    navigate("home");
    const catId = state.selectedCatId || state.profile?.cats?.[0]?.catId;
    const item = state.gearCatalog[0];
    if (catId && item) equipItem(catId, item.id);
  });
  $("btnFarmHireDemo")?.addEventListener("click", () => {
    navigate("farm", { soon: "farm" });
    const z = FARM_ZONES[0];
    hireFarmer(z.id);
    plantZone(z.id);
  });
  $("btnGuildClanDemo")?.addEventListener("click", () => {
    navigate("guild");
    if (!state.clan) {
      state.clan = { name: "Лапка Очага", members: ["local_smoke"], createdAt: Date.now() };
    }
    state.clan.members.push(`Участник-${state.clan.members.length + 1}`);
    renderGuild();
    toast("Клан demo: создан + участник");
  });
  $("btnClanPanelOpen")?.addEventListener("click", () => navigate("soon_clan", { soon: "clan_boss" }));
  $("btnColFormation").addEventListener("click", () => navigate("formation"));
  $("btnColForge").addEventListener("click", () => navigate("farm", { soon: "farm" }));
  $("btnGacha1").addEventListener("click", () => toast(t("shop.gacha.stub", "Гача stub")));
  $("btnGacha10").addEventListener("click", () => toast(t("shop.gacha.stub", "Гача stub")));
  $("btnShopToTavern").addEventListener("click", () => navigate("tavern"));
  $("btnSellStarter").addEventListener("click", () => sellFarmLoot("market"));
  $("btnMarketQuickSell")?.addEventListener("click", () => sellFarmLoot("market"));
  $("btnAuctionList")?.addEventListener("click", () => {
    if (state.farmBag.length) sellFarmLoot("auction");
    else showGateTip(t("auction.list.tip", "Нет лута — собери во дворе или подними ранг"));
  });
  $("btnPvpStart")?.addEventListener("click", () => startPvpSearch());
  $("btnMarketToShop").addEventListener("click", () => navigate("shop"));
  $("btnMarketToAuction")?.addEventListener("click", () => navigate("auction"));
  $("btnAuctionToMarket")?.addEventListener("click", () => navigate("market"));
  $("btnTavernFormation").addEventListener("click", () => navigate("formation"));
  $("btnTavernHub").addEventListener("click", () => navigate("hub"));
  $("btnPassShop").addEventListener("click", () => navigate("shop"));
  $("btnPassHub").addEventListener("click", () => navigate("hub"));
  $("btnGuildBattle")?.addEventListener("click", () => navigate("guild_battle"));
  $("btnGuildHub")?.addEventListener("click", () => navigate("hub"));
  $("btnGuildBattleFormation")?.addEventListener("click", () => navigate("formation"));
  $("btnGuildBattleHub")?.addEventListener("click", () => navigate("hub"));
  $("btnGuildBattleStartWire")?.addEventListener("click", () => {
    state.guildBattleSize = 3;
    startGuildBattle();
  });
  $("btnSoonHub").addEventListener("click", () => navigate("hub"));
}

async function bootStarterGrant() {
  let data;
  try {
    ({ data } = await api("/api/dev/starter", {
      method: "POST",
      body: JSON.stringify({ userId: "local_smoke", testRoster: true }),
    }));
  } catch (err) {
    if (!isApkLocal()) throw err;
    data = await fetchApkStubJson("starter.json");
    console.warn("bootStarterGrant fallback apk-stub", err?.message || err);
  }
  applyStarterGrant(data);
  log(
    `GrantStarterKit ok cats=${(data.cats || []).length} potions=${(data.potions || []).length} fish=${data.fish} testRoster=${!!data.softLaunchTestRoster}`,
  );
}

async function loadCampaign() {
  try {
    const { data } = await api("/content/mythmir_sl.json");
    state.campaign = data;
  } catch (err) {
    console.warn("campaign load", err);
    state.campaign = { nodes: [] };
  }
  try {
    const { data } = await api("/content/boss_first_sl.json");
    state.bossFirst = data;
  } catch (err) {
    state.bossFirst = null;
  }
  try {
    const { data } = await api("/content/dungeons_coop_v1.json");
    state.dungeonCoop = data;
    if (!state.selectedDungeonId && data?.dungeons?.[0]?.id) {
      state.selectedDungeonId = data.dungeons[0].id;
    }
    seedDungeonKeysIfNeeded();
  } catch (err) {
    console.warn("dungeon coop catalog", err);
    state.dungeonCoop = null;
  }
  try {
    const { data } = await api("/content/dungeon_rewards_v1.json");
    state.dungeonRewards = data;
  } catch (err) {
    state.dungeonRewards = null;
  }
  try {
    const { data } = await api("/content/dungeon_rares.json");
    state.dungeonRares = data;
  } catch (err) {
    state.dungeonRares = null;
  }
  await syncDungeonStateFromServer();
  try {
    const { data } = await api("/content/raids_sl.json");
    state.raidsCatalog = data;
    if (data?.partySize) {
      /* RAID_PARTY_SIZE const is source of truth; catalog mirrors it */
    }
    if (data?.raids?.[0]?.raidId && !data.raids.some((r) => r.raidId === state.raidId)) {
      state.raidId = data.raids[0].raidId;
    }
    syncRaidLimitsFromLiveOps();
  } catch (err) {
    console.warn("raids catalog", err);
    state.raidsCatalog = null;
  }
}

function bootTabAfterLogin() {
  if (passAddressOpen()) return "pass";
  if (craftAddressOpen()) return "craft";
  if (heroAddressOpen()) return "home";
  if (barnAddressOpen()) return "gear";
  if (breedingAddressOpen()) return "breeding";
  if (squareAddressOpen()) return "trade_hub";
  if (frontsAddressOpen()) return "battle_hub";
  if (pveAddressOpen()) return "yard";
  if (pveLoadAddressOpen()) return "pve_load";
  if (pvpLoadAddressOpen()) return "pvp_load";
  if (codexAddressOpen()) return "codex";
  if (newsAddressOpen()) return "news";
  if (settingsAddressOpen()) return "settings";
  return "pass";
}

window.addEventListener("popstate", () => {
  if (loginAddressOpen()) {
    state.loggedIn = false;
    state.tab = "login";
    state.primary = "combat";
    document.body.classList.add("mythfel-login");
    navigate("login");
    return;
  }
  if (!state.loggedIn) return;
  const tab = bootTabAfterLogin();
  if (state.tab !== tab) navigate(tab);
});

/** D-070: Origin/APK is landscape-first — portrait shows rotate gate. */
function syncOrientGate() {
  const gate = $("orientGate");
  if (!gate) return;
  const wantLand = wantsAxieHomeShell() || isApkLocal();
  let land = false;
  try {
    land = matchMedia("(orientation: landscape)").matches || window.innerWidth > window.innerHeight;
  } catch {
    land = window.innerWidth > window.innerHeight;
  }
  const show = wantLand && !land;
  gate.setAttribute("aria-hidden", show ? "false" : "true");
  gate.style.display = show ? "flex" : "none";
  document.body.classList.toggle("mythfel-phone-portrait", show);
}

async function main() {
  applyApkLocalChrome();
  ensureOriginMobileChrome();
  window.addEventListener("resize", () => ensureOriginMobileChrome());
  window.addEventListener("orientationchange", () => ensureOriginMobileChrome());
  window.mythfelNavigate = navigate;
  window.mythfelStartYard = startYard;
  window.mythfelStartPractice = startPractice;
  window.mythfelSoundFX = SoundFX;
  window.mythfelUnitFatalityLabel = unitFatalityLabel;
  /** Design handoff: 4×3 legion snapshot (rows/slots/timer/stage/wing3v3). */
  window.mythfelRaidFormation = raidFormationSnapshot;
  window.mythfelViewRaidBattle = () => {
    state.raidBattlePreview = true;
    navigate("raid_battle", { primary: "combat" });
    renderRaidBattleStub();
    return raidFormationSnapshot();
  };
  /** QA: CreatePvE for stage + mode, then paint live fight HUD. */
  window.mythfelDebugStartStage = async (stageId, mode = "pve") => {
    state.battle = null;
    state.lastResult = null;
    state.battleMode = mode;
    state.selectedStageId = stageId || (mode === "practice" ? PRACTICE_STAGE : YARD_STAGE);
    if (mode === "pve") {
      if (!syncPveFromStageId(stageId || state.selectedStageId)) {
        state.pveChapter = 1;
        state.pveStage = "entrance";
        state.selectedStageId = stageId || YARD_STAGE;
      }
    }
    if (mode === "practice") {
      state.practiceSquad = [
        "shop_tank_fire",
        "shop_fighter_fire",
        "shop_support_water",
      ];
    }
    await startYard(false);
    return { ok: !!state.battle, battleId: state.battle?.battleId, mode: state.battleMode, stageId: state.selectedStageId, chapter: state.pveChapter };
  };
  /** QA: force post-battle result screen (win/lose share painted victory forms). */
  window.mythfelDebugForceBattleResult = ({
    result = "p2_win",
    mode = "practice",
    units = null,
    extra = null,
  } = {}) => {
    if (extra && typeof extra === "object") Object.assign(state, extra);
    state.battleMode = mode;
    state.battle = {
      ...(state.battle || {}),
      result,
      turn: state.battle?.turn || 4,
      battleId: state.battle?.battleId || `debug_${mode}`,
      units: units || state.battle?.units || [],
      hand: state.battle?.hand || [],
      active: 0,
    };
    state.lastResult = { result, battleId: state.battle.battleId, turn: state.battle.turn };
    renderAll();
    return { view: logicalViewId(), result, mode };
  };
  /** QA: mark foe lane dead + re-paint; returns label + DOM text (D-041). */
  window.mythfelDebugSetFoeDead = (lane = 0) => {
    const diff = state.battle;
    if (!diff) return { ok: false, reason: "no battle" };
    const foes = (diff.units || []).filter((u) => u.side === 1).sort((a, b) => a.lane - b.lane);
    const u = foes[lane] || foes[0];
    if (!u) return { ok: false, reason: "no foe" };
    u.hp = 0;
    u.alive = false;
    if (state.battleMode === "practice" || state.battleMode === "pve") renderPracticeFight();
    else if (state.battleMode === "pvp") renderPvpFight();
    else renderBattle();
    const fat = document.querySelector(
      "#pfEnemies .mf-fatality:not([hidden]) span, #enemyBoard .mf-fatality:not([hidden]) span",
    );
    return { ok: true, id: u.id, label: unitFatalityLabel(u), dom: fat?.textContent || null };
  };
  bindBattleFxGestureUnlock();
  syncOrientGate();
  window.addEventListener("orientationchange", syncOrientGate);
  window.addEventListener("resize", syncOrientGate);
  wireButtons();
  showView("viewBoot");
  // Telegram Mini App: fill the Telegram viewport (no-op in a regular browser).
  try {
    window.Telegram?.WebApp?.ready?.();
    window.Telegram?.WebApp?.expand?.();
  } catch {
    /* old or missing Telegram SDK */
  }
  $("bootMsg").textContent = isApkLocal() ? "Boot → local stub…" : "Boot → LiveOps fetch…";
  try {
    loadProgress();
    loadGearStub();
    loadPassStub();
    loadPvpBotMmStub();
    if (isApkLocal()) {
      $("bootMsg").textContent = "Boot → apkhost…";
      const ok = await waitForApkApi(18000);
      $("bootMsg").textContent = ok ? "Boot → LiveOps…" : "Boot → stub fixtures…";
    }
    // Critical boot path in parallel — paint first screen ASAP without waiting on secondary catalogs.
    await Promise.all([loadLoc(), bootLiveOps(), bootStarterGrant()]);
    const warmSecondary = () => {
      Promise.allSettled([
        loadCampaign(),
        bootGearCatalog(),
        bootBreedingStub(),
        bootCollectionStub(),
        bootCardEffects(),
        checkBattle().then((battleOk) => {
          const bp = $("battlePill");
          if (bp) {
            bp.textContent = battleOk ? "Battle :8081 OK" : "Battle DOWN";
            bp.className = `status-pill mythfel-debug-pill ${battleOk ? "ok" : "bad"}`;
          }
        }),
      ]).catch(() => {});
    };
    // Opened from the Telegram bot: sign in with the verified Telegram identity, no guest session.
    const tgInit = telegramInitData();
    if (tgInit) {
      state.loggedIn = false;
      state.tab = "login";
      document.body.classList.add("mythfel-login");
      const signedIn = await stubLogin({ tgInitData: tgInit });
      if (!signedIn) navigate("login");
      dismissBootSplash();
      setTimeout(warmSecondary, 50);
      return;
    }
    // /home = login/register desk. Root (and Amvera) open the main hub with portals — no login hop.
    if (loginAddressOpen()) {
      state.loggedIn = false;
      state.tab = "login";
      state.primary = "combat";
      document.body.classList.add("mythfel-login");
      renderAll();
      dismissBootSplash();
      return;
    }
    state.loggedIn = true;
    if (!state.session) state.session = { userId: "local_smoke" };
    document.body.classList.remove("mythfel-login");
    navigate(bootTabAfterLogin());
    dismissBootSplash();
    setTimeout(warmSecondary, 50);
    if (isMvpBeta()) {
      syncMvpStateFromServer().then(() => {
        if (state.tab === "pass") renderMvpPassPanel();
        if (state.tab === "settings") renderSettings();
      });
    }
  } catch (err) {
    const hint = isApkLocal()
      ? "Переустанови APK 0.1.5+ (arm64). apkhost/API не ответил."
      : "Подними CDN :8090 и battle :8081 (см. README).";
    $("bootMsg").textContent = `Boot fail: ${err.message}. ${hint}`;
    const loFail = $("liveopsPill");
    if (loFail) {
      loFail.textContent = "LiveOps FAIL";
      loFail.className = "status-pill mythfel-debug-pill bad";
    }
    console.error(err);
    dismissBootSplash();
  }
}

main();
