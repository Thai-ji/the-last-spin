// The rules: one resolver that answers what a click means. Every branch reads the literal PUZZLES
// table first, then the few interactions that are not steps of the chain (looking, exits, talk).
import { LINES } from './lines.js';
import { ITEMS, PUZZLES, ENDING_USES, ENDING_HOTSPOTS, knowsAddress, knowsLetter } from './world.js';

const has = (st, id) => st.inv.includes(id);
const flag = (st, k) => !!st.flags[k];

function addItems(st, ids) {
  const gained = [];
  for (const id of ids) {
    if (ITEMS[id] && !has(st, id)) {
      st.inv.push(id);
      gained.push(id);
    }
  }
  return gained;
}

// A step exists only when its `need` conditions hold and, if it names an item, that item is the one
// used. `knowsAddress` is derived from three separate sights, not a flag the game can set anywhere.
function condition(st, k) {
  if (k === 'knowsAddress') return knowsAddress(st);
  if (k === 'knowsLetter') return knowsLetter(st);
  return flag(st, k);
}
function stepFor(st, hotspot, used) {
  return PUZZLES.find((p) => p.at === hotspot && !flag(st, 'done_' + p.id) && (p.item === used || (p.item === null && used === null)) && p.need.every((k) => condition(st, k)));
}

export function say(id) {
  return id ? LINES[id] : null;
}

// Talking to Oda: memory first, then the first meeting, then a hint for where the player is, then idle.
// The memory bar shows what she holds; these flags say which memory she has already spoken out loud,
// so a thing she remembers is never silently skipped.
function odaLine(st) {
  if (!st.mem.met) {
    st.mem.met = true;
    return ['o_first', 'o_first_2', 'o_first_3'];
  }
  if (st.mem.pried && !st.mem.saidPried) {
    st.mem.saidPried = true;
    return ['o_mem_pry_set', 'o_mem_pry_set_2'];
  }
  if (st.mem.pried && flag(st, 'padlockOpen') && !st.mem.saidPryRecall) {
    st.mem.saidPryRecall = true;
    return ['o_mem_pry_recall'];
  }
  if (flag(st, 'readLedger') && !st.mem.said31) {
    st.mem.knows31 = true;
    st.mem.said31 = true;
    return ['o_mem_31_set'];
  }
  if (st.mem.knows31 && !knowsAddress(st) && !st.mem.saidAddr) {
    st.mem.saidAddr = true;
    return ['o_mem_31_recall'];
  }
  if (flag(st, 'hungCoat') && !st.mem.saidHang) {
    st.mem.saidHang = true;
    st.mem.hang = true;
    return ['o_mem_hang', 'o_mem_hang_2'];
  }
  if (has(st, 'letter') && flag(st, 'dryerOpen') && !knowsAddress(st) && !st.mem.saidTake) {
    st.mem.saidTake = true;
    st.mem.take = true;
    return ['o_mem_take', 'o_mem_take_2'];
  }
  if (!flag(st, 'coinBoxPried') && st.flags.triedCoinbox > 1) return [st.flags.triedCoinbox > 2 ? 'o_hint_2b' : 'o_hint_2a'];
  if (!flag(st, 'padlockOpen') && st.flags.triedPadlock > 0) return [st.flags.triedPadlock > 2 ? 'o_hint_3b' : 'o_hint_3'];
  if (flag(st, 'padlockOpen') && !flag(st, 'powerOff')) return ['o_hint_4'];
  if (flag(st, 'powerOff') && !flag(st, 'dryerOpen')) return ['o_hint_5'];
  if (flag(st, 'dryerOpen') && !flag(st, 'ventSearched')) return ['o_hint_6'];
  if (knowsLetter(st) && !knowsAddress(st)) return [st.flags.odaP7 > 2 ? 'o_hint_7b' : 'o_hint_7'];
  const idle = ['o_idle_1', 'o_idle_2', 'o_idle_3', 'o_idle_4'];
  return [idle[st.says % idle.length]];
}

// The cat: coins get it off the vent grille, and that is the only way P6 opens.
function catClick(st, used) {
  if (st.flags.catFed) return ['n_cat_fed_again'];
  if (used === 'coins') {
    st.flags.catFed = 1;
    st.inv = st.inv.filter((x) => x !== 'coins');
    st.selected = null;
    return ['n_cat_fed'];
  }
  if (used) return ['n_cat_no'];
  return ['n_cat', 'n_cat_hungry'];
}

// What a click means. Returns { lines, add, ending, open } and mutates the state it must.
export function click(st, hotspotId, used) {
  const out = { lines: [], add: [], ending: null, open: null };

  if (hotspotId === 'vent' && !st.flags.catFed) {
    out.lines = catClick(st, used);
    return out;
  }
  if (hotspotId === 'oda') {
    out.lines = odaLine(st);
    return out;
  }
  if (hotspotId === 'headset') {
    out.lines = ['n_oda_headset', 'o_flavor_headphones'];
    return out;
  }

  // Endings that a use or a plain click can reach.
  const use = ENDING_USES.find((e) => e.a === used && e.b === hotspotId);
  if (use) {
    st.ending = use.ending;
    out.ending = use.ending;
    out.lines = [use.ending === 'C' ? 'endC' : 'endB'];
    return out;
  }
  const hot = ENDING_HOTSPOTS.find((e) => e.at === hotspotId && (e.item === undefined || e.item === null ? used === null : e.item === used) && e.need.every((k) => flag(st, k)));
  if (hot && !st.ending) {
    st.ending = hot.ending;
    st.flags.hungCoat = 1;
    out.ending = hot.ending;
    out.lines = ['endB'];
    return out;
  }

  // The chain itself.
  const step = stepFor(st, hotspotId, used);
  if (step) {
    st.flags['done_' + step.id] = 1;
    for (const [k, v] of Object.entries(step.set || {})) st.flags[k] = v;
    if (step.give) out.add = addItems(st, step.give);
    if (step.mem) st.mem[step.mem] = true;
    if (step.id === 'P1') st.flags.tookCoat = 1;
    if (step.ending) st.ending = step.ending;
    out.ending = step.ending || null;
    out.lines = [step.say];
    return out;
  }

  // Wrong item on the right thing, and the small counters that let Oda's hints arrive in order.
  if (used && stepFor(st, hotspotId, null)) {
    out.lines = ['n_wrong_item'];
    return out;
  }
  out.lines = look(st, hotspotId, used);
  return out;
}

// Looking at things: no puzzle, but every look has to carry something.
function look(st, id, used) {
  switch (id) {
    case 'rail':
      if (flag(st, 'tookCoat')) return ['n_rail_taken'];
      if (has(st, 'ownCoat') && used === 'ownCoat') {
        st.flags.hungCoat = 1;
        return ['n_hung'];
      }
      return ['n_rail'];
    case 'coinbox':
      st.flags.triedCoinbox = (st.flags.triedCoinbox || 0) + 1;
      return ['n_coinbox'];
    case 'ledger': {
      const seen = st.flags.ledgerSeen;
      st.flags.readLedger = 1;
      st.flags.ledgerSeen = 1;
      return [seen ? 'n_ledger_again' : 'n_ledger'];
    }
    case 'window': {
      const seen = st.flags.windowSeen;
      st.flags.sawWindow = 1;
      st.flags.windowSeen = 1;
      return seen ? ['n_window_again'] : ['n_window', 'o_flavor_rain'];
    }
    case 'doorslot':
      return ['n_doorslot'];
    case 'rack31':
      return ['n_rack31', 'o_flavor_emil'];
    case 'padlock':
      st.flags.triedPadlock = (st.flags.triedPadlock || 0) + 1;
      return [flag(st, 'padlockOpen') ? 'n_padlock_open' : 'n_padlock'];
    case 'breaker':
      return [flag(st, 'padlockOpen') ? 'n_breaker' : 'n_breaker_locked'];
    case 'dryer2':
      return [flag(st, 'powerOff') ? 'n_dryer_open_again' : 'n_dryer_locked'];
    case 'vent':
      return [st.flags.ventSearched ? 'n_vent_empty' : 'n_vent'];
    case 'washerRow':
      return ['n_washer', 'o_flavor_machine'];
    case 'dryer1':
      return ['n_dryer1'];
    case 'boiler':
      return ['n_boiler'];
    case 'pipes':
      return ['n_pipes'];
    default:
      return [];
  }
}

// Reading the letter is its own action: it is how the third sight of the address becomes known.
export function readLetter(st) {
  st.flags.peekedLetter = 1;
  st.mem.peek = true;
  st.letterOpen = true;
  return ['n_letter', 'letter'];
}

export { knowsAddress, knowsLetter };
