/** Dump the gear catalog seed (PvP + PvE lanes) into public/gear-stub.json */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildGearCatalogSeed } from "../public/gear-catalog-seed.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dirname, "../public/gear-stub.json");
const pvp = buildGearCatalogSeed().map((g) => ({ ...g, lane: "pvp", pveOnly: false }));
const pve = pvp.map((g) => ({ ...g, id: `pve_${g.id}`, name: `PvE · ${g.name}`, lane: "pve", pveOnly: true }));
const items = [...pvp, ...pve];
const payload = {
  stub: true,
  cap: 256,
  note: "D-028 HUD stub; battle ignores client gear; Nakama inventory later",
  items,
};
fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n");
console.log(`wrote ${items.length} items → ${outPath}`);
