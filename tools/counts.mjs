// Prints the six numbers the cover banner claims, read from the source constants
// themselves (never typed by hand). Run: node tools/counts.mjs
import { SCENES, ITEMS, PUZZLES, NPCS, ENDINGS } from "../game/src/world.js";

const rooms = Object.keys(SCENES).length;
const hotspots = Object.values(SCENES).reduce((n, s) => n + s.hotspots.length, 0);
const items = Object.keys(ITEMS).length;
const puzzles = PUZZLES.length;
const npcs = NPCS.filter((n) => n.remembers && n.npc !== false).length;
const endings = ENDINGS.length;

const rows = [
  ["rooms", rooms],
  ["hotspots", hotspots],
  ["items", items],
  ["puzzles", puzzles],
  ["NPCs who remember", npcs],
  ["endings", endings],
];

for (const [k, v] of rows) console.log(`${k.padEnd(18)} ${v}`);
console.log("");
console.log(`banner line 1: ${npcs} NPC WHO REMEMBERS WHAT YOU DID`);
console.log(`banner line 2: ${puzzles} STORY PUZZLES · ${endings} ENDINGS`);

// per-scene breakdown, so a mismatch can be traced to one room
for (const [id, s] of Object.entries(SCENES)) {
  console.log(`  ${id}: ${s.hotspots.length} hotspots`);
}
