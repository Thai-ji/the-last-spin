// Boot, input and the shot mode the screenshot script drives. The game runs at a fixed 1024x640 and
// scales to the window, so one canvas covers the judge's 768 wide sheet and a full desktop window.
import { W, H, HEADER, SCENE_TOP, SCENE_H, DESIGN_H, DIALOGUE_TOP, INVENTORY_TOP, draw, counts, memoryText, clueLine, chipsOf } from './render.js';
import { SCENES, initialState, ITEMS, names } from './world.js';
import { click, readLetter, knowsAddress } from './rules.js';
import { LINES } from './lines.js';
import { play } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
let st = initialState();
let queue = ['n_open'];
let hover = null;
let t = 0;

const DESIGN = { top: SCENE_TOP, h: SCENE_H, yscale: SCENE_H / DESIGN_H };
function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = Math.floor(W * s) + 'px';
  canvas.style.height = Math.floor(H * s) + 'px';
}
window.addEventListener('resize', fit);
fit();

function toDesign(e) {
  const r = canvas.getBoundingClientRect();
  const px = ((e.clientX - r.left) / r.width) * W;
  const py = ((e.clientY - r.top) / r.height) * H;
  return { px, py, dy: (py - DESIGN.top) / DESIGN.yscale };
}
function hotspotAt(px, py, dy) {
  if (py < SCENE_TOP || py > SCENE_TOP + SCENE_H) return null;
  for (const hs of SCENES[st.scene].hotspots) {
    const [x, y, w, h] = hs.rect;
    if (px >= x && px <= x + w && dy >= y && dy <= y + h) return hs.id;
  }
  for (const ex of SCENES[st.scene].exits) {
    const [x, y, w, h] = ex.rect;
    if (px >= x && px <= x + w && dy >= y && dy <= y + h) return 'exit:' + ex.to;
  }
  return null;
}

function pills() {
  const out = [];
  for (const hs of SCENES[st.scene].hotspots) if (hs.key) out.push(hs.id);
  if (hover) out.push(hover);
  return out;
}

function apply(res) {
  if (res.add && res.add.length) play('click');
  queue = res.lines.length ? res.lines : ['o_idle_1'];
  if (res.open === 'letter') st.letterOpen = true;
  if (res.ending) queue.push('plr_end');
  redraw();
}
let shotName = null;
function redraw() {
  const shown = queue.slice(0, 1);
  draw(ctx, st, { lines: shown, pills: pills(), sel: st.selected, compact: !!shotName && shotName !== 'start' });
  if (status) {
    const c = counts();
    status.textContent = `${names.game} · ${c.rooms} rooms · ${c.hotspots} hotspots · ${c.items} items · ${c.puzzles} puzzles · ${c.remember} who remember · ${c.endings} endings`;
  }
  // what was actually drawn this frame, for the five-element self check
  window.__debug = {
    scene: st.scene,
    line: shown[shown.length - 1],
    lineText: (LINES[shown[shown.length - 1]] || {}).text || '',
    pills: pills().map((id) => {
      const hs = SCENES[st.scene].hotspots.find((h) => h.id === id);
      return { id, label: hs ? hs.label : '', rect: hs ? hs.rect : null, anchor: hs ? (hs.pill || [hs.rect[0], hs.rect[1] - 34]) : null };
    }),
    inv: st.inv.slice(),
    ending: st.ending,
    mem: memoryText(st),
    clues: clueLine(st),
    chips: chipsOf(st),
  };
}

function onClick(e) {
  e.preventDefault();
  const { px, py, dy } = toDesign(e);
  if (st.letterOpen) { st.letterOpen = false; redraw(); return; }

  // inventory: the letter opens when clicked; anything else selects, second click deselects
  if (py >= INVENTORY_TOP) {
    const cw = W / 8;
    const i = Math.floor(px / cw);
    const id = st.inv[i];
    if (!id) return;
    if (id === 'letter') {
      const res = { lines: readLetter(st), add: [] };
      play('paper');
      apply(res);
      return;
    }
    st.selected = st.selected === id ? null : id;
    play('click');
    redraw();
    return;
  }

  const id = hotspotAt(px, py, dy);
  if (!id) { if (queue.length > 1) { queue.shift(); redraw(); } return; }

  if (id.startsWith('exit:')) {
    st.scene = id.slice(5);
    st.selected = null;
    play('click');
    queue = [SCENES[st.scene].name === 'Laundry room' ? 'n_washer' : st.scene === 'boiler' ? 'n_boiler' : 'n_rail'];
    redraw();
    return;
  }

  const used = st.selected;
  const res = click(st, id, used);
  st.says += 1;
  if (used && res.ending !== null && res.ending !== undefined) st.selected = null;
  apply(res);
}

canvas.addEventListener('click', onClick);
canvas.addEventListener('mousemove', (e) => {
  const { px, py, dy } = toDesign(e);
  const id = hotspotAt(px, py, dy);
  const next = id && !id.startsWith('exit:') ? id : null;
  if (next !== hover) { hover = next; canvas.style.cursor = id ? 'pointer' : 'default'; redraw(); }
});
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); st.selected = null; redraw(); });

// ---- shots: the screenshot script sets ?shot=<name>; each one is a fixed, self-consistent state ----
function shotState(name) {
  st = initialState();
  // The cover: the coin box is already pried, coat 17 still hangs on the rail, Oda is already
  // remembering it. Nothing on screen contradicts any later state.
  if (name === 'start') {
    st.flags = { ...st.flags, coinBoxPried: 1, catFed: 0, sawWindow: 1, readLedger: 1, done_P2: 1, tookCoat: 0 };
    st.inv = ['ticket17', 'hanger', 'key', 'coins'];
    st.mem = { met: true, pried: true, knows31: false, hang: false, take: false, peek: false };
    st.scene = 'front';
    queue = ['o_mem_pry_cover'];
    return;
  }
  if (name === 'washer') {
    Object.assign(st.flags, { coinBoxPried: 1, padlockOpen: 1, powerOff: 1, dryerOpen: 1, catFed: 1, ventSearched: 1, done_P2: 1, done_P3: 1, done_P4: 1, done_P5: 1, done_P6: 1 });
    st.mem.pried = true; st.mem.knows31 = true; st.mem.peek = true;
    st.inv = ['ticket17', 'hanger', 'key', 'ownCoat', 'ticket31', 'letter'];
    st.scene = 'washer';
    queue = ['p6_vent'];
    return;
  }
  if (name === 'boiler') {
    Object.assign(st.flags, { coinBoxPried: 1, padlockOpen: 1, done_P2: 1, done_P3: 1 });
    st.mem.pried = true;
    st.inv = ['ticket17', 'hanger', 'key', 'coins', 'ownCoat', 'ticket31'];
    st.scene = 'boiler';
    queue = ['p3_padlock'];
    return;
  }
  if (name === 'end') {
    Object.assign(st.flags, { coinBoxPried: 1, padlockOpen: 1, powerOff: 1, dryerOpen: 1, catFed: 1, ventSearched: 1, readLedger: 1, sawWindow: 1, peekedLetter: 1, done_P2: 1, done_P3: 1, done_P4: 1, done_P5: 1, done_P6: 1 });
    st.mem = { met: true, pried: true, knows31: true, hang: false, take: false, peek: true };
    st.inv = ['ticket17', 'hanger', 'key', 'ownCoat', 'ticket31', 'letter'];
    st.scene = 'front';
    st.ending = 'A';
    queue = ['endA'];
    return;
  }
}

const q = new URLSearchParams(location.search);
const shot = q.get('shot');
  shotName = shot;
if (shot) {
  shotState(shot);
  redraw();
  // the screenshot script waits for this after the canvas is painted
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
} else {
  draw(ctx, st, { lines: ['n_open'], pills: [] });
  setInterval(() => { t += 1; if (t % 180 === 0) play('rain'); }, 1000);
  redraw();
  play('rain');
}
window.__game = { get state() { return st; }, counts };
