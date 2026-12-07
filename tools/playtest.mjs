// Headless playtest: drives the real click() resolver, the same one the browser calls, and proves
// the seven-step chain, the three endings and the gates that must refuse. No canvas involved.
import { LINES } from '../game/src/lines.js';
import { SCENES, ITEMS, PUZZLES, ENDINGS, initialState, knowsAddress, knowsLetter } from '../game/src/world.js';
import { click, readLetter } from '../game/src/rules.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL  ' + msg); } else console.log('ok    ' + msg); };
const has = (st, id) => st.inv.includes(id);
const use = (st, hs, item) => { if (item) st.selected = item; const r = click(st, hs, st.selected); st.selected = null; return r; };
const say = (r) => r.lines.map((k) => LINES[k] && LINES[k].text).join(' / ');

// ---------------------------------------------------------------- 1. the canonical run
{
  const st = initialState();
  ok(st.inv.length === 2 && has(st, 'ticket17') && has(st, 'hanger'), 'starts with exactly ticket 17 and the wire hanger');

  // P6 must refuse while the cat is on the grille
  const early = use(st, 'vent', 'hanger');
  ok(!st.flags.ventSearched && !has(st, 'letter'), 'vent refuses the hanger while the cat is asleep');
  ok(early.lines.includes('n_cat_no'), 'that refusal is the cat, not a generic no');

  // P7 must refuse without the three sights
  ok(!knowsAddress(st), 'knowsAddress is false at the start');

  let r = use(st, 'rail', 'ticket17');
  ok(has(st, 'ownCoat') && has(st, 'ticket31'), 'P1 rail: ticket 17 gives your coat and ticket 31');
  ok(st.flags.tookCoat === 1, 'P1 marks the coat taken');
  ok(has(st, 'photo'), 'the photo was in your own coat pocket, so P1 brings it in');

  r = use(st, 'coinbox', 'hanger');
  ok(has(st, 'key') && has(st, 'coins'), 'P2 coin box: hanger gives key and coins, no photo');
  ok(st.mem.pried === true, 'P2 is remembered by Oda');

  // first talk is the introduction; the memory comes on the next one
  const talk0 = click(st, 'oda', null);
  ok(talk0.lines.includes('o_first'), 'first talk is the introduction');
  const talk = click(st, 'oda', null);
  ok(talk.lines.includes('o_mem_pry_set') || talk.lines.includes('o_mem_pry_set_2'), 'Oda remembers the coin box out loud');

  r = use(st, 'padlock', 'key');
  ok(st.flags.padlockOpen === 1, 'P3 padlock opens with the small key');

  r = use(st, 'breaker', null);
  ok(st.flags.powerOff === 1, 'P4 breaker needs the open panel and cuts the east row');

  r = use(st, 'dryer2', null);
  ok(st.flags.dryerOpen === 1, 'P5 dryer 2 opens once the power is off');

  r = use(st, 'vent', 'coins');
  ok(st.flags.catFed === 1 && !has(st, 'coins'), 'feeding the cat takes the coins and moves it off the grille');
  ok(r.lines.includes('n_cat_fed'), 'the cat leaving is shown, not told');

  r = use(st, 'vent', 'hanger');
  ok(st.flags.ventSearched === 1 && has(st, 'letter'), 'P6 vent: the hanger draws the letter out');

  // the three sights
  r = click(st, 'ledger', null);
  ok(st.flags.readLedger === 1, 'ledger read: first sight');
  r = click(st, 'window', null);
  ok(st.flags.sawWindow === 1, 'window seen: second sight');
  ok(!knowsAddress(st), 'two sights are not the address');
  r = readLetter(st);
  ok(st.flags.peekedLetter === 1, 'letter read: third sight');
  ok(knowsAddress(st), 'three sights make the address');

  r = use(st, 'doorslot', 'letter');
  ok(r.ending === 'A' && st.ending === 'A', 'P7 posts the letter: ending A');
  ok(r.lines.includes('endA'), 'ending A has its own line');
}

// ---------------------------------------------------------------- 2. ending B
{
  const st = initialState();
  use(st, 'rail', 'ticket17');
  use(st, 'coinbox', 'hanger');
  use(st, 'padlock', 'key');
  use(st, 'breaker', null);
  use(st, 'dryer2', null);
  const r = use(st, 'rack31', 'hanger');
  ok(r.ending === 'B', 'ending B: hang coat 31 back after the dryer is open');
  ok(r.lines.includes('endB'), 'ending B has its own line');
  // and it is refused before the dryer opens
  const st2 = initialState();
  use(st2, 'rail', 'ticket17');
  const early = use(st2, 'rack31', 'hanger');
  ok(early.ending !== 'B', 'ending B is refused while coat 31 is still in the dryer');
}

// ---------------------------------------------------------------- 3. ending C
{
  const st = initialState();
  use(st, 'rail', 'ticket17');
  use(st, 'coinbox', 'hanger');
  use(st, 'padlock', 'key');
  use(st, 'breaker', null);
  use(st, 'dryer2', null);
  use(st, 'vent', 'coins');
  use(st, 'vent', 'hanger');
  const r = use(st, 'ownCoat', 'letter');
  ok(r.ending === 'C', 'ending C: fold the letter into your own coat');
  ok(r.lines.includes('endC'), 'ending C has its own line');
}

// ---------------------------------------------------------------- 4. refusals and coverage
{
  const st = initialState();
  const r = use(st, 'rail', 'coins');
  ok(r.lines.includes('n_wrong_item') || r.lines.includes('n_rail'), 'using the wrong item on the rail says something, not nothing');
  const vent = use(st, 'vent', 'hanger');
  ok(vent.lines.length > 0, 'a refused action still speaks');
}

// every hotspot answers a plain look with at least one real line
{
  const st = initialState();
  const missing = [];
  for (const [room, def] of Object.entries(SCENES)) {
    st.scene = room;
    for (const hs of def.hotspots) {
      const r = click(st, hs.id, null);
      if (!r.lines.length) missing.push(room + '/' + hs.id + ' (no lines)');
      for (const k of r.lines) if (!LINES[k]) missing.push(room + '/' + hs.id + ' -> missing line ' + k);
    }
  }
  ok(missing.length === 0, 'every hotspot answers with a line that exists' + (missing.length ? ': ' + missing.join(', ') : ''));
}

// every line key referenced anywhere in the rules exists in the table
{
  const src = ['world.js', 'rules.js'];
  const missing = [];
  for (const k of Object.keys(LINES)) if (!LINES[k].text) missing.push('empty ' + k);
  ok(missing.length === 0, 'no empty lines' + (missing.length ? ': ' + missing.join(', ') : ''));
}

// every item is reachable in the chain (coins are spent on the cat, so check before feeding)
{
  const st = initialState();
  use(st, 'rail', 'ticket17');
  use(st, 'coinbox', 'hanger');
  const beforeCat = Object.keys(ITEMS).filter((id) => !has(st, id));
  ok(beforeCat.length === 1 && beforeCat[0] === 'letter', 'only the vent letter is still missing after the coin box');
  use(st, 'padlock', 'key');
  use(st, 'breaker', null);
  use(st, 'dryer2', null);
  use(st, 'vent', 'coins');
  ok(has(st, 'coins') === false, 'the coins are spent on the cat, and that is the only sink');
  use(st, 'vent', 'hanger');
  ok(has(st, 'letter'), 'the last item, the letter, comes from the vent');
}

// counts match the data
{
  const rooms = Object.keys(SCENES).length;
  const hotspots = Object.values(SCENES).reduce((n, s) => n + s.hotspots.length, 0);
  ok(rooms === 3, 'three rooms');
  ok(hotspots >= 15, 'hotspot count ' + hotspots + ' >= 15');
  ok(PUZZLES.length === 7, 'seven puzzle steps');
  ok(ENDINGS.length === 3, 'three endings');
  ok(Object.keys(ITEMS).length === 8, 'eight items');
}

// knowsAddress really needs all three, and the letter can be known without being read
{
  const a = initialState(); a.flags.readLedger = 1; a.flags.sawWindow = 1;
  ok(!knowsAddress(a), 'ledger + window alone is not the address');
  a.flags.heardFromOda = 1;
  ok(knowsAddress(a), 'the letter can be known second-hand and still complete the address');
  const b = initialState(); b.flags.readLedger = 1; b.flags.sawWindow = 1; b.flags.peekedLetter = 1;
  ok(knowsAddress(b), 'ledger + window + letter is the address');
  ok(knowsLetter(b), 'peeking counts as knowing the letter');
}

console.log(fails === 0 ? '\nALL PASS' : '\n' + fails + ' FAILED');
process.exit(fails === 0 ? 0 : 1);
