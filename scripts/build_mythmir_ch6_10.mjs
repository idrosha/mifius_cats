// Rebuild Mythmir chapters 6–10 from locked D-051 layouts of ch 1–5 (D-118).
// Stats scale to chapter-5 lanes, then +8% per chapter past 5. No new passives.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stagesDir = path.join(root, "content", "stages");

const worlds = {
  6: {
    src: 1,
    from: [
      ["pitboss_dog", "pitboss_stormwolf"],
      ["bot_dog", "bot_stormwolf"],
    ],
    faction: "storm_wolves",
    element: "bolt",
    title: "Грозовые Шпили",
    titleEn: "Storm Spires",
    names: {
      fighter: "Грозовой клык",
      tank: "Грозовой страж",
      ranger: "Грозовой стрелок",
      pitboss: "Громовой Клык",
    },
  },
  7: {
    src: 2,
    from: [
      ["pitboss_wolf", "pitboss_emberwolf"],
      ["bot_wolf", "bot_emberwolf"],
    ],
    faction: "ember_wolves",
    element: "fire",
    title: "Пепельный Кряж",
    titleEn: "Ash Ridge",
    names: {
      fighter: "Пепельный клык",
      ranger: "Пепельный стрелок",
      support: "Пепельный шаман",
      pitboss: "Угольный Клык",
    },
  },
  8: {
    src: 3,
    from: [
      ["pitboss_redd", "pitboss_stonedog"],
      ["bot_redd", "bot_stonedog"],
    ],
    faction: "stone_dogs",
    element: "stone",
    title: "Гранитный Карьер",
    titleEn: "Granite Quarry",
    names: {
      fighter: "Гранитный боец",
      tank: "Гранитный щит",
      assassin: "Каменный рык",
      support: "Каменный рык",
      pitboss: "Валунный Вожак",
    },
  },
  9: {
    src: 4,
    from: [
      ["pitboss_zomb", "pitboss_tidedog"],
      ["bot_zomb", "bot_tidedog"],
    ],
    faction: "tide_dogs",
    element: "water",
    title: "Приливные Топи",
    titleEn: "Tide Marshes",
    names: {
      fighter: "Приливный боец",
      assassin: "Приливный коготь",
      support: "Приливный зов",
      pitboss: "Приливный Вожак",
    },
  },
  10: {
    src: 5,
    from: [
      ["pitboss_ghost", "pitboss_thornwolf"],
      ["bot_ghost", "bot_thornwolf"],
    ],
    faction: "thorn_wolves",
    element: "grass",
    title: "Терновый Бор",
    titleEn: "Thornwood",
    names: {
      tank: "Терновый страж",
      fighter: "Терновый клинок",
      support: "Терновый шёпот",
      pitboss: "Шипастый Альфа",
    },
  },
};

function readStage(ch, f) {
  return JSON.parse(fs.readFileSync(path.join(stagesDir, `mythmir_${ch}_f${f}.json`), "utf8"));
}

function rewriteId(id, pairs) {
  let out = String(id);
  for (const [from, to] of pairs) out = out.split(from).join(to);
  return out;
}

function scaleNum(n, factor) {
  const v = Number(n) || 0;
  if (v <= 0) return v;
  return Math.max(1, Math.round(v * factor));
}

function laneFactor(srcLane, refLane, bump) {
  if (srcLane?.meta?.emptyLane || refLane?.meta?.emptyLane) return 1;
  const srcHp = Number(srcLane?.baseStats?.hp) || 1;
  const refHp = Number(refLane?.baseStats?.hp) || srcHp;
  return Math.max(1, refHp / srcHp) * bump;
}

for (const [chRaw, world] of Object.entries(worlds)) {
  const ch = Number(chRaw);
  const bump = 1.08 ** (ch - 5);
  for (const f of [1, 2, 3]) {
    const src = readStage(world.src, f);
    const ref = readStage(5, f);
    const stage = structuredClone(src);
    stage.stageId = `mythmir_${ch}_f${f}`;
    stage.chapter = ch;
    stage.name_key = `stage.${stage.stageId}`;
    stage.meta = {
      ...stage.meta,
      stageIndex: ch,
      fightIndex: f,
      title_ru: world.title,
      title_en: world.titleEn,
      location_ru: world.title,
      location_en: world.titleEn,
      faction: world.faction,
    };
    stage.enemyTeam = stage.enemyTeam.map((unit, i) => {
      const factor = laneFactor(src.enemyTeam[i], ref.enemyTeam[i], bump);
      const next = structuredClone(unit);
      next.templateId = rewriteId(next.templateId, world.from);
      next.element = world.element;
      next.level = ch;
      if (!next.meta?.emptyLane) {
        next.baseStats.hp = scaleNum(next.baseStats.hp, factor);
        next.baseStats.atk = scaleNum(next.baseStats.atk, factor);
      }
      const role = next.meta?.isPitboss ? "pitboss" : next.role;
      if (next.meta) {
        next.meta.faction = world.faction;
        if (!next.meta.emptyLane) next.meta.display_ru = world.names[role] || next.meta.display_ru;
      }
      next.deck = (next.deck || []).map((card) => {
        const c = { ...card, cardId: rewriteId(card.cardId, world.from), element: world.element };
        if (!next.meta?.emptyLane) {
          c.atk = scaleNum(c.atk, factor);
          c.shield = scaleNum(c.shield, factor);
        }
        return c;
      });
      return next;
    });
    const out = path.join(stagesDir, `${stage.stageId}.json`);
    fs.writeFileSync(out, `${JSON.stringify(stage, null, 2)}\n`);
    const hp = stage.enemyTeam.filter((u) => !u.meta?.emptyLane).map((u) => u.baseStats.hp);
    console.log(stage.stageId, world.faction, hp.join("/"));
  }
}
