// 3 painted rooms · 17 hotspots · 8 items · 7 puzzles · 1 NPC who remembers · 3 endings
// The whole game as data: rooms and their hotspots, the seven-step puzzle chain, the three endings
// and the one derived condition the player has to work out for themselves (knowsAddress).
// Rules are a literal table so a reader can count the chain; no rule hides inside a click handler.

export const names = {
  game: 'THE LAST SPIN',
  place: 'Crescent Self-Service Laundry',
  keeper: 'Oda',
  absent: 'Emil Rook',
  neighbor: 'Nell',
  street: '4 Brannock Street',
  ticketA: '17',
  ticketB: '31',
};

// 8 items. Two of them (ticket17, hanger) are in the coat pocket at 3:07 a.m.
export const ITEMS = {
  ticket17: { name: 'Ticket 17', look: 'n_ticket17' },
  hanger: { name: 'Wire hanger', look: 'n_hanger' },
  ownCoat: { name: 'Your coat', look: 'n_owncoat' },
  ticket31: { name: 'Ticket 31', look: 'n_ticket31' },
  key: { name: 'Small key', look: 'n_key' },
  letter: { name: 'Wet letter', look: 'letter' },
  coins: { name: 'Two coins', look: 'n_coins' },
  photo: { name: 'Photograph', look: 'n_photo' },
};

// Rooms, their exits, and every hotspot with the rectangle a player clicks and the words a
// pill label shows. key:true marks the ones the cover lights up as usable.
export const SCENES = {
  front: {
    name: 'Front desk',
    exits: [{ to: 'washer', rect: [8, 186, 84, 240], label: 'LAUNDRY' }],
    hotspots: [
      { id: 'rail', rect: [350, 92, 210, 120], label: 'Coat rail', key: true, pill: [350, 52] },
      { id: 'coinbox', rect: [430, 340, 130, 90], label: 'Coin box', key: true, pill: [430, 302] },
      { id: 'ledger', rect: [230, 336, 130, 74], label: 'Ledger', key: true, pill: [230, 298] },
      { id: 'oda', rect: [712, 110, 104, 360], label: 'Oda', key: true, pill: [706, 24] },
      { id: 'headset', rect: [244, 286, 46, 26], label: 'Headset' },
      { id: 'window', rect: [110, 96, 220, 224], label: 'Street window' },
      { id: 'doorslot', rect: [870, 306, 96, 30], label: 'Door slot' },
      { id: 'rack31', rect: [604, 118, 66, 146], label: 'Coat 31 - E. Rook', key: true, pill: [598, 84] },
    ],
  },
  washer: {
    name: 'Laundry room',
    exits: [
      { to: 'front', rect: [10, 190, 84, 300], label: 'FRONT' },
      { to: 'boiler', rect: [944, 190, 70, 300], label: 'BOILER' },
    ],
    hotspots: [
      { id: 'dryer2', rect: [726, 140, 92, 220], label: 'Dryer 2', key: true, pill: [700, 100] },
      { id: 'vent', rect: [800, 366, 110, 94], label: 'Vent grille', key: true, pill: [806, 356] },
      { id: 'washerRow', rect: [116, 140, 486, 220], label: 'Washers', key: true, pill: [200, 100] },
      { id: 'dryer1', rect: [630, 140, 84, 220], label: 'Dryer 1' },
    ],
  },
  boiler: {
    name: 'Boiler room',
    exits: [{ to: 'washer', rect: [10, 190, 84, 300], label: 'LAUNDRY' }],
    hotspots: [
      { id: 'boiler', rect: [116, 150, 210, 260], label: 'Boiler', key: true, pill: [116, 110] },
      { id: 'padlock', rect: [528, 250, 58, 64], label: 'Padlock', key: true, pill: [492, 206] },
      { id: 'breaker', rect: [594, 306, 54, 74], label: 'Breaker', key: true, pill: [592, 268] },
      { id: 'pipes', rect: [350, 64, 180, 74], label: 'Pipes' },
    ],
  },
};

// The two who remember. Each one changes the world when it remembers: Oda says it out loud,
// the cat moves off the grille and lets the letter out of the vent.
export const NPCS = [
  {
    id: 'oda',
    name: 'Oda',
    role: 'the night clerk behind the counter',
    remembers: ['coinBoxPried', 'readLedger', 'tookCoat', 'hungCoat', 'peekedLetter'],
    effect: 'she speaks the memory back to you the next time you talk to her',
    shown: 'ODA REMEMBERS:',
  },
  {
    id: 'cat',
    name: 'The cat',
    role: 'sleeps across the vent grille in the laundry room',
    remembers: ['fed'],
    effect: 'fed, it steps off the grille and the letter in the vent can be reached',
    gates: ['P6'],
    shown: 'THE CAT REMEMBERS:',
  },
];

// 7 puzzles, in order. need: flags that must be true (or items held) before the step exists.
// give: items that enter the inventory. set: flags. mem: what Oda takes note of.
export const PUZZLES = [
  { id: 'P1', at: 'rail', item: 'ticket17', need: [], give: ['ownCoat', 'ticket31'], set: { tookCoat: 1 }, say: 'p1_rail' },
  { id: 'P2', at: 'coinbox', item: 'hanger', need: [], give: ['key', 'coins', 'photo'], set: { coinBoxPried: 1 }, mem: 'pried', say: 'p2_coinbox' },
  { id: 'P3', at: 'padlock', item: 'key', need: [], set: { padlockOpen: 1 }, say: 'p3_padlock' },
  { id: 'P4', at: 'breaker', item: null, need: ['padlockOpen'], set: { powerOff: 1 }, say: 'p4_breaker' },
  { id: 'P5', at: 'dryer2', item: null, need: ['powerOff'], set: { dryerOpen: 1 }, say: 'p5_dryer' },
  { id: 'P6', at: 'vent', item: 'hanger', need: ['catFed'], give: ['letter'], set: { ventSearched: 1 }, say: 'p6_vent' },
  { id: 'P7', at: 'doorslot', item: 'letter', need: ['knowsAddress'], ending: 'A', say: 'endA' },
];

// A letter used on your own coat leaves with you; the hanger hangs coat 31 back after the dryer is open.
export const ENDING_USES = [
  { a: 'letter', b: 'ownCoat', ending: 'C' },
];
export const ENDING_HOTSPOTS = [
  { at: 'rack31', item: 'hanger', need: ['dryerOpen'], ending: 'B' },
];
export const ENDINGS = [
  { id: 'A', name: 'Post the letter', say: 'endA' },
  { id: 'B', name: 'Hang the coat back', say: 'endB' },
  { id: 'C', name: 'Carry it away', say: 'endC' },
];

// The only derived condition in the game: three separate sights, joined by the player, never by a line.
export function knowsLetter(st) {
  return !!(st.flags.peekedLetter || st.flags.heardFromOda);
}
export function knowsAddress(st) {
  return !!(st.flags.readLedger && st.flags.sawWindow && knowsLetter(st));
}

export function initialState() {
  return {
    scene: 'front',
    inv: ['ticket17', 'hanger'],
    selected: null,
    flags: { peekedLetter: 0, heardFromOda: 0, tookCoat: 0, coinBoxPried: 0, padlockOpen: 0, powerOff: 0, dryerOpen: 0, ventSearched: 0, readLedger: 0, sawWindow: 0, hungCoat: 0 },
    mem: { met: false, pried: false, knows31: false, hang: false, take: false, peek: false },
    says: 0,
    ending: null,
    letterOpen: false,
  };
}
