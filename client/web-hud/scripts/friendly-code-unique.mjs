import assert from "node:assert/strict";
import { allocateFriendlyCode } from "../pvp-mm-dev-api.mjs";

const taken = new Set(["AAAAAA"]);
let n = 0;
const code = allocateFriendlyCode(
  (c) => taken.has(c),
  () => (n++ === 0 ? "AAAAAA" : "BBBBBB"),
);
assert.equal(code, "BBBBBB");
assert.equal(
  allocateFriendlyCode(() => true, () => "AAAAAA"),
  "",
);
console.log("friendly code unique ok");
