// 3 painted rooms · 16 hotspots · 8 items · 7 puzzles · 1 NPC who remembers · 3 endings
// Every visible thing: the header (title, place, memory bar), the counts banner, the three scenes,
// the dialogue line, the inventory strip and the letter. Drawing is pure: (ctx, state) -> pixels.

import { LINES } from './lines.js';
import { SCENES, ITEMS, names } from './world.js';

export const W = 1024;
export const H = 640;
export const HEADER = 104;     // title + the two memory bars + counts banner
export const SCENE_TOP = 104;
export const SCENE_H = 416;    // scene is drawn in 0..480 design space, scaled to 416
export const DESIGN_H = 480;
export const DIALOGUE_TOP = 514;
export const INVENTORY_TOP = 586;

const C = {
  night: '#0a0f14',
  wall: '#16222d',
  wall2: '#1d2d3a',
  floor: '#243440',
  counter: '#3a2f26',
  counterTop: '#514030',
  metal: '#9fb3bd',
  metal2: '#6f8592',
  glass: '#1b3846',
  glassLit: '#2f5f74',
  warm: '#e8b04a',
  warm2: '#f4c766',
  amber: '#d4761e',
  boiler: '#241108',
  boiler2: '#3a1a0a',
  skin: '#c79a7b',
  hair: '#2b2b2f',
  coat: '#4d5f6b',
  coatDark: '#37454f',
  text: '#e8f0f4',
  dim: '#93a7b3',
  pill: 'rgba(8,14,20,0.78)',
  pillLine: '#7b96a4',
  accent: '#5fb0c9',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function box(ctx, x, y, w, h, fill, stroke, lw) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
}
function text(ctx, str, x, y, font, color, align) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function gradient(ctx, x, y, w, h, a, b) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

// The counts banner reads its numbers from the data, so cutting a hotspot rewrites it.
export function counts() {
  const rooms = Object.keys(SCENES).length;
  let hotspots = 0;
  for (const s of Object.values(SCENES)) hotspots += s.hotspots.length;
  const items = Object.keys(ITEMS).length;
  return { rooms, hotspots, items, puzzles: 7, remember: 1, endings: 3 };
}
export function bannerLines() {
  const c = counts();
  return [
    `${c.remember} NPC WHO REMEMBERS WHAT YOU DID`,
    `${c.puzzles} STORY PUZZLES · ${c.endings} ENDINGS`,
  ];
}
function memoryString(st) {
  const m = st.mem;
  const bits = [];
  if (m.pried) bits.push('you pried the coin box');
  if (m.knows31) bits.push('you read the ledger');
  if (m.take) bits.push('you took the coat');
  if (m.hang) bits.push('you hung it back');
  if (m.peek) bits.push('you read the letter');
  if (st.flags.sawWindow) bits.push('you watched the street');
  const last = bits.slice(-3);
  return 'ODA REMEMBERS: ' + (last.length ? last.join(' · ') : '—');
}

export function memoryText(st) { return memoryString(st); }

// ---------------------------------------------------------------- header
function drawHeader(ctx, st) {
  box(ctx, 0, 0, W, HEADER, '#070b0f');
  box(ctx, 0, HEADER - 2, W, 2, '#24343f');
  text(ctx, names.game, 24, 40, '700 30px Georgia, serif', C.text);
  text(ctx, `${names.place} · 3:07 a.m.`, 24, 66, '17px Georgia, serif', C.dim);

  // counts banner, two right-aligned lines at 22px so it cannot run into the title
  const lines = bannerLines();
  const bw = Math.max(...lines.map((l) => (ctx.font = '700 24px Georgia, serif', ctx.measureText(l).width)));
  box(ctx, W - bw - 40, 8, bw + 28, 64, 'rgba(232,176,74,0.10)');
  lines.forEach((l, i) => text(ctx, l, W - 26, 36 + i * 28, '700 24px Georgia, serif', C.warm, 'right'));

  // memory bars, second row: two bars that must both fit inside the width
  let fs = 19;
  let mem = memoryString(st);
  let cm = null;
  const room = W - 48;
  const measure = (a, b) => {
    ctx.font = `${fs}px Georgia, serif`;
    return ctx.measureText(a).width + (b ? 34 + ctx.measureText(b).width : 0);
  };
  // the cat gets its own bar only when there is room for both
  if (st.flags.catFed && st.scene === 'washer') {
    cm = 'THE CAT REMEMBERS: you fed it' + (st.flags.ventSearched ? ' · the paper was warm' : '');
    while (fs > 14 && measure(mem, cm) > room) fs -= 1;
    if (measure(mem, cm) > room) cm = 'THE CAT REMEMBERS: fed';
  }
  while (fs > 14 && measure(mem, cm) > room) fs -= 1;
  ctx.font = `${fs}px Georgia, serif`;
  const mw = ctx.measureText(mem).width;
  let x = 24;
  rr(ctx, x, 74, mw + 20, 30, 6);
  ctx.fillStyle = 'rgba(95,176,201,0.10)'; ctx.fill();
  ctx.strokeStyle = 'rgba(95,176,201,0.55)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, mem, x + 10, 96, `${fs}px Georgia, serif`, C.accent);
  if (cm) {
    x += mw + 34;
    const cw2 = ctx.measureText(cm).width;
    rr(ctx, x, 74, cw2 + 20, 30, 6);
    ctx.fillStyle = 'rgba(232,176,74,0.10)'; ctx.fill();
    ctx.strokeStyle = 'rgba(232,176,74,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, cm, x + 10, 96, `${fs}px Georgia, serif`, C.warm);
  }
}

// ---------------------------------------------------------------- scenes
function rain(ctx, x, y, w, h) {
  ctx.strokeStyle = 'rgba(160,200,220,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 70; i++) {
    const rx = x + ((i * 97) % w);
    const ry = y + ((i * 53) % h);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 22); ctx.stroke();
  }
}
function fluorescent(ctx, x, y, w) {
  box(ctx, x, y, w, 8, '#dff0f5');
  const g = ctx.createRadialGradient(x + w / 2, y + 4, 10, x + w / 2, y + 4, 260);
  g.addColorStop(0, 'rgba(210,235,245,0.30)');
  g.addColorStop(1, 'rgba(210,235,245,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 200, y, w + 400, 460);
}
function oda(ctx, x, footY, s) {
  const k = s || 1;
  const y = footY;
  // legs
  box(ctx, x - 20 * k, y - 92 * k, 16 * k, 92 * k, '#2b3640');
  box(ctx, x + 4 * k, y - 92 * k, 16 * k, 92 * k, '#2b3640');
  box(ctx, x - 22 * k, y - 6 * k, 20 * k, 6 * k, '#141b21');
  box(ctx, x + 2 * k, y - 6 * k, 20 * k, 6 * k, '#141b21');
  // torso with a shoulder taper, then the apron over it
  box(ctx, x - 30 * k, y - 150 * k, 60 * k, 10 * k, C.coatDark);
  box(ctx, x - 27 * k, y - 140 * k, 54 * k, 58 * k, C.coat);
  box(ctx, x - 22 * k, y - 132 * k, 44 * k, 50 * k, '#46586a');   // apron
  box(ctx, x - 22 * k, y - 90 * k, 44 * k, 4 * k, '#33424f');
  // arms, one hand resting on the counter edge
  box(ctx, x - 36 * k, y - 138 * k, 10 * k, 46 * k, C.coatDark);
  box(ctx, x + 26 * k, y - 138 * k, 10 * k, 46 * k, C.coatDark);
  box(ctx, x - 36 * k, y - 94 * k, 10 * k, 8 * k, C.skin);
  box(ctx, x + 26 * k, y - 94 * k, 10 * k, 8 * k, C.skin);
  // neck + head
  box(ctx, x - 5 * k, y - 158 * k, 10 * k, 10 * k, '#b0856a');
  box(ctx, x - 13 * k, y - 176 * k, 26 * k, 20 * k, C.skin);
  box(ctx, x - 15 * k, y - 180 * k, 30 * k, 8 * k, C.hair);      // hair, flat fringe
  box(ctx, x - 16 * k, y - 172 * k, 4 * k, 14 * k, C.hair);
  box(ctx, x + 12 * k, y - 172 * k, 4 * k, 14 * k, C.hair);
  box(ctx, x - 8 * k, y - 168 * k, 4 * k, 3 * k, '#3a2a20');      // eyes, two dashes
  box(ctx, x + 4 * k, y - 168 * k, 4 * k, 3 * k, '#3a2a20');
  box(ctx, x - 3 * k, y - 162 * k, 6 * k, 2 * k, '#a8785f');      // mouth line
  // headphones, no cable, no light
  box(ctx, x - 19 * k, y - 178 * k, 7 * k, 18 * k, '#101418');
  box(ctx, x + 12 * k, y - 178 * k, 7 * k, 18 * k, '#101418');
  box(ctx, x - 19 * k, y - 180 * k, 38 * k, 5 * k, '#101418');
}

function sceneFront(ctx, st) {
  const took = st.flags.tookCoat;
  gradient(ctx, 0, 0, 1024, 480, '#16232e', '#0c141b');
  box(ctx, 0, 0, 1024, 300, '#182633');
  box(ctx, 0, 300, 1024, 26, '#122030');
  box(ctx, 0, 326, 1024, 154, C.floor);
  for (let i = 0; i < 1024; i += 64) box(ctx, i, 326, 2, 154, '#1b2a36');
  fluorescent(ctx, 250, 10, 300);

  // doorway to the laundry room (left)
  box(ctx, 8, 186, 84, 240, '#0a1218');
  box(ctx, 8, 186, 84, 240, null, '#3c5566', 3);
  text(ctx, 'LAUNDRY', 50, 416, '13px Georgia, serif', C.dim, 'center');

  // street window: the only warm thing
  box(ctx, 110, 96, 220, 224, C.glass, '#46606f', 4);
  box(ctx, 218, 96, 4, 224, '#46606f');
  box(ctx, 110, 204, 220, 4, '#46606f');
  box(ctx, 124, 112, 74, 58, C.warm);                   // lit window across, the one that stays on
  box(ctx, 124, 112, 74, 58, null, C.warm2, 2);
  box(ctx, 138, 122, 16, 38, 'rgba(0,0,0,0.35)');      // curtain shape
  box(ctx, 150, 122, 10, 34, 'rgba(0,0,0,0.22)');      // a shape behind the curtain
  box(ctx, 124, 176, 50, 40, '#3a2a18');               // the door across the street
  box(ctx, 124, 176, 50, 40, null, '#6b4a2a', 2);
  box(ctx, 138, 186, 22, 15, '#c9a227');               // brass plate
  text(ctx, '4', 149, 199, '700 13px Georgia, serif', '#241708', 'center');
  rain(ctx, 110, 96, 220, 224);

  // coat rail: fourteen coats on wooden shoulders, the loose one with the paper tag is seventeen
  box(ctx, 344, 92, 232, 7, C.metal2);
  for (let i = 0; i < 7; i++) {
    const hx = 360 + i * 32;
    box(ctx, hx - 2, 96, 4, 26, '#5a6f7b');                        // the hanger hook
    if (i === 3 && took) continue;
    const cw = i === 3 ? 36 : 28;
    const ch = i === 3 ? 92 : 74;
    const tone = i === 3 ? C.coat : ['#3e4f5a', '#465663', '#3a4a55', '#455360', '#41505b', '#3b4b57'][i % 6];
    box(ctx, hx - cw / 2, 122, cw, ch - 22, tone);                 // body
    box(ctx, hx - cw / 2 - 6, 116, 10, 16, tone);                  // left shoulder
    box(ctx, hx + cw / 2 - 4, 116, 10, 16, tone);                  // right shoulder
    box(ctx, hx - cw / 2, 122, cw, 9, '#2e3b44');                  // collar band
    box(ctx, hx - cw / 2 + 3, 132, 4, ch - 30, 'rgba(0,0,0,0.2)'); // fold shadow
    if (i === 3) {
      box(ctx, hx - 8, 186, 17, 11, '#e6eef2');                    // the paper tag, folded twice
      box(ctx, hx - 8, 186, 17, 3, '#b9c4cc');
    }
  }

  // standing rack with coat 31's empty cover, hung on a wall hook
  box(ctx, 632, 118, 6, 10, '#5a6f7b');
  box(ctx, 604, 126, 62, 6, '#5a6f7b');
  box(ctx, 612, 132, 46, 128, '#7a8a92', '#4a5c67', 2);
  text(ctx, '31', 635, 176, '700 15px Georgia, serif', '#2a3338', 'center');
  text(ctx, 'E. ROOK', 635, 196, '10px Georgia, serif', '#31404a', 'center');

  // Oda, full figure beside the counter end
  oda(ctx, 770, 470, 2.0);

  // counter
  box(ctx, 200, 330, 500, 110, C.counter);
  box(ctx, 192, 322, 516, 14, C.counterTop);
  box(ctx, 200, 440, 500, 6, '#2a211a');
  // headset on the counter
  box(ctx, 246, 300, 34, 10, '#14181c');
  box(ctx, 244, 288, 8, 18, '#14181c');
  box(ctx, 274, 288, 8, 18, '#14181c');
  // ledger, open, coffee stain drying
  box(ctx, 230, 336, 130, 74, '#d8cfb6', '#8d8264', 2);
  box(ctx, 294, 336, 2, 74, '#a99c78');
  for (let i = 0; i < 5; i++) { box(ctx, 240, 348 + i * 7, 50, 1, '#a99c78'); box(ctx, 302, 348 + i * 7, 50, 1, '#a99c78'); }
  box(ctx, 320, 360, 26, 26, 'rgba(122,86,50,0.35)');
  // coin box: iron drawer under the lip, pried open at one corner
  box(ctx, 430, 340, 130, 100, '#4a4038', '#2b2521', 3);
  box(ctx, 442, 352, 106, 10, '#2b2521');
  box(ctx, 484, 374, 20, 6, '#8a7a62');
  box(ctx, 492, 376, 4, 22, '#8a7a62');
  // bell
  box(ctx, 560, 356, 36, 12, C.metal);

  // door to the street (right) with the mail slot
  box(ctx, 856, 120, 160, 350, '#2a1f18', '#5d4636', 4);
  box(ctx, 870, 306, 96, 30, '#120c08', '#6b5240', 2);
  // the shop's own street plate: this is the "B" the ledger blurs
  box(ctx, 884, 428, 104, 40, '#241a13', '#6b5240', 2);
  text(ctx, 'BRANNOCK', 936, 446, '13px Georgia, serif', C.warm, 'center');
  text(ctx, 'ST', 936, 462, '12px Georgia, serif', C.dim, 'center');

  // mop and bucket by the laundry door
  box(ctx, 104, 452, 44, 20, '#4a5a63', '#2f3a42', 2);
  box(ctx, 108, 444, 36, 10, '#5d707a');
  box(ctx, 150, 380, 5, 96, '#6b5a44');
  box(ctx, 138, 366, 30, 16, '#7d6a50');
}

function sceneWasher(ctx, st) {
  gradient(ctx, 0, 0, 1024, 480, '#12293c', '#08121b');
  box(ctx, 0, 0, 1024, 330, '#173a52');
  box(ctx, 0, 330, 1024, 150, '#1d2f3d');
  for (let i = 0; i < 1024; i += 72) box(ctx, i, 330, 2, 150, '#16232e');
  fluorescent(ctx, 120, 12, 240);
  fluorescent(ctx, 620, 12, 240);
  // dead east row sign
  box(ctx, 620, 70, 240, 30, 'rgba(0,0,0,0.35)');
  text(ctx, 'EAST ROW', 740, 92, '16px Georgia, serif', '#7fa6ba', 'center');

  // exits
  box(ctx, 10, 190, 84, 240, '#081018', '#3c5566', 3);
  text(ctx, 'FRONT', 52, 420, '14px Georgia, serif', C.dim, 'center');
  box(ctx, 944, 190, 70, 240, '#120a05', '#6b4a2a', 3);
  text(ctx, 'BOILER', 979, 420, '13px Georgia, serif', C.dim, 'center');

  // washer row (west, still lit)
  const wx = [116, 236, 356, 476];
  wx.forEach((x) => {
    box(ctx, x, 150, 106, 210, '#c9d6dd', '#8fa3ad', 3);
    box(ctx, x + 12, 168, 82, 82, '#31556b', '#7f97a2', 3);
    box(ctx, x + 12, 258, 82, 18, '#5d7079');
    box(ctx, x + 20, 286, 60, 10, '#2b3940');
  });
  // the full one, grey water
  box(ctx, 356 + 12, 168, 82, 82, '#3a4a44');

  // dryer 1 + dryer 2 (east, dead)
  box(ctx, 630, 140, 84, 220, '#b9c6cd', '#7e929c', 3);
  box(ctx, 642, 158, 60, 60, '#2a3b46', '#6c8089', 3);
  box(ctx, 726, 140, 92, 220, '#b9c6cd', '#7e929c', 3);
  if (st.flags.dryerOpen) {
    box(ctx, 738, 158, 68, 150, '#0d1418');                       // open drum
    box(ctx, 748, 196, 48, 100, '#6d8290');                       // coat 31, sleeves rolled
    box(ctx, 748, 196, 48, 12, '#55697a');
    box(ctx, 748, 286, 14, 10, '#55697a');                        // rolled cuff
    box(ctx, 782, 286, 14, 10, '#55697a');
    box(ctx, 748, 220, 48, 3, 'rgba(0,0,0,0.18)');
  } else {
    box(ctx, 738, 158, 68, 150, '#2a3b46', '#6c8089', 3);
    box(ctx, 748, 250, 48, 12, '#e7d98a');                         // yellow E-BANK sticker
    text(ctx, 'E-BANK', 772, 260, '700 11px Georgia, serif', '#4a3d10', 'center');
  }
  // vent grille; the cat sleeps across it until it is fed, then it steps down and the paper comes free
  box(ctx, 800, 404, 110, 56, '#3c4a52', '#7f939d', 2);
  for (let i = 0; i < 7; i++) box(ctx, 806, 410 + i * 7, 98, 2, '#1c252b');
  if (st.flags.dryerOpen && !st.flags.ventSearched) box(ctx, 834, 418, 8, 30, '#e7d98a'); // glint
  if (!st.flags.catFed) {
    box(ctx, 812, 372, 74, 34, '#6b6257');              // the cat, asleep on the warm grille
    box(ctx, 812, 372, 74, 10, '#7d7365');
    box(ctx, 876, 376, 12, 12, '#6b6257');
    box(ctx, 826, 384, 7, 4, '#111'); box(ctx, 848, 384, 7, 4, '#111');
    text(ctx, 'Z', 894, 380, '700 14px Georgia, serif', '#8d8577');
  } else {
    box(ctx, 740, 438, 66, 30, '#6b6257');              // the cat, now on the warm floor
    box(ctx, 740, 438, 66, 9, '#7d7365');
    box(ctx, 796, 442, 11, 11, '#6b6257');
    box(ctx, 752, 448, 7, 4, '#111'); box(ctx, 772, 448, 7, 4, '#111');
  }
  // puddle, lit green by the exit sign
  box(ctx, 596, 436, 190, 60, 'rgba(60,140,110,0.35)');
  box(ctx, 944, 190, 8, 40, '#4fd1a0');
  if (st.flags.catFed && st.scene === 'washer') {
    box(ctx, 700, 440, 66, 30, '#6b6257');              // the cat, now on the warm floor
    box(ctx, 700, 440, 66, 9, '#7d7365');
    box(ctx, 756, 444, 11, 11, '#6b6257');
    box(ctx, 712, 450, 7, 4, '#111'); box(ctx, 732, 450, 7, 4, '#111');
  }
  rain(ctx, 116, 100, 244, 200);
}

function sceneBoiler(ctx, st) {
  gradient(ctx, 0, 0, 1024, 480, '#2a1408', '#120804');
  box(ctx, 0, 0, 1024, 340, '#31170a');
  box(ctx, 0, 340, 1024, 140, '#241108');
  // emergency amber light
  const g = ctx.createRadialGradient(520, 60, 8, 520, 60, 420);
  g.addColorStop(0, 'rgba(212,118,30,0.34)');
  g.addColorStop(1, 'rgba(212,118,30,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 480);
  box(ctx, 500, 34, 40, 20, C.amber);
  box(ctx, 512, 54, 16, 6, '#5a3a1a');

  // exit back to the laundry
  box(ctx, 10, 190, 84, 240, '#0d0603', '#6b4a2a', 3);
  text(ctx, 'LAUNDRY', 52, 420, '13px Georgia, serif', C.dim, 'center');

  // boiler
  box(ctx, 116, 150, 210, 260, '#5a3020', '#8a4a2a', 3);
  box(ctx, 136, 176, 80, 80, '#2a1208', '#7a3a1a', 3);
  box(ctx, 150, 268, 60, 30, '#3a1a0c');
  box(ctx, 136, 420, 170, 10, '#1a0c05');
  // cat relocates here when fed (warm spot)
  if (st.flags.catFed && st.scene === 'washer') {
    box(ctx, 150, 250, 54, 26, '#6b6257');
    box(ctx, 150, 250, 54, 8, '#7d7365');
  }
  // pipes
  box(ctx, 350, 64, 180, 74, '#6b4030', '#8a5a40', 2);
  box(ctx, 350, 96, 180, 4, '#3a1a0c');
  box(ctx, 470, 64, 6, 300, '#6b4030');
  // breaker panel, behind the padlock
  box(ctx, 500, 160, 180, 240, '#3a3f45', '#7c848c', 3);
  box(ctx, 594, 306, 54, 74, '#20262b', '#8a9096', 2);
  if (st.flags.powerOff) box(ctx, 610, 356, 22, 18, '#e7d98a');   // handle thrown
  else box(ctx, 610, 312, 22, 18, '#9aa2a8');
  text(ctx, 'MAIN', 621, 300, '12px Georgia, serif', '#9aa2a8', 'center');
  // padlock on the panel door
  if (!st.flags.padlockOpen) {
    box(ctx, 540, 250, 34, 40, '#8a9096', '#c2c8cc', 2);
    ctx.strokeStyle = '#c2c8cc'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(557, 250, 12, Math.PI, 0); ctx.stroke();
  } else {
    box(ctx, 540, 250, 34, 12, '#8a9096', '#c2c8cc', 2);
    box(ctx, 528, 262, 10, 40, '#8a9096');   // hanging open
  }
  box(ctx, 500, 160, 180, 240, null, 'rgba(0,0,0,0.35)', 6);
}

const PAINT = { front: sceneFront, washer: sceneWasher, boiler: sceneBoiler };

// ---------------------------------------------------------------- chrome
function drawDialogue(ctx, st, lines) {
  box(ctx, 0, DIALOGUE_TOP, W, INVENTORY_TOP - DIALOGUE_TOP, '#060a0e');
  box(ctx, 0, DIALOGUE_TOP, W, 2, '#2b3d49');
  const line = LINES[lines[lines.length - 1]];
  if (!line) return;
  const tag = line.who === 'oda' ? names.keeper : line.who === 'emil' ? names.absent : '';
  let x = 24;
  if (tag) {
    ctx.font = '700 22px Georgia, serif';
    const tw = ctx.measureText(tag.toUpperCase() + '  ').width;
    box(ctx, 24, DIALOGUE_TOP + 14, tw, 30, 'rgba(95,176,201,0.16)');
    text(ctx, tag.toUpperCase(), 32, DIALOGUE_TOP + 37, '700 22px Georgia, serif', C.accent);
    x = 24 + tw + 12;
  }
  // wrap to at most two lines, shrinking a step if a long line still will not fit
  const avail = W - x - 24;
  let fs = 26;
  let parts = wrap(ctx, line.text.replace(/\n/g, '  '), avail, fs);
  if (parts.length > 2) { fs = 22; parts = wrap(ctx, line.text.replace(/\n/g, '  '), avail, fs); }
  const base = parts.length > 1 ? DIALOGUE_TOP + 32 : DIALOGUE_TOP + 37;
  parts.slice(0, 2).forEach((p, i) => text(ctx, p, x, base + i * (fs + 4), `${fs}px Georgia, serif`, C.text));
}
function wrap(ctx, str, width, fs) {
  ctx.font = `${fs}px Georgia, serif`;
  const words = str.split(' ');
  const out = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > width && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}
function drawInventory(ctx, st, sel) {
  box(ctx, 0, INVENTORY_TOP, W, H - INVENTORY_TOP, '#05080b');
  box(ctx, 0, INVENTORY_TOP, W, 2, '#24343f');
  const slots = 8;
  const cw = W / slots;
  for (let i = 0; i < slots; i++) {
    const id = st.inv[i];
    box(ctx, i * cw + 4, INVENTORY_TOP + 6, cw - 8, H - INVENTORY_TOP - 12, id ? 'rgba(232,176,74,0.06)' : null, id ? '#4a5f6b' : '#1d2a33', 1);
    if (id) {
      text(ctx, ITEMS[id].name, i * cw + cw / 2, INVENTORY_TOP + 30, '17px Georgia, serif', C.text, 'center');
      text(ctx, sel === id ? 'in hand' : '', i * cw + cw / 2, INVENTORY_TOP + 46, '13px Georgia, serif', C.warm, 'center');
    }
  }
}
function drawLetter(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
  const x = 172, y = 150, w = 680, h = 360;
  box(ctx, x, y, w, h, '#ddd6c2', '#8d8264', 2);
  text(ctx, 'THE LETTER', x + 28, y + 40, '700 24px Georgia, serif', '#4a4030');
  const body = LINES.letter.text.split('\n');
  body.forEach((l, i) => text(ctx, l, x + 28, y + 92 + i * 44, '24px Georgia, serif', '#2f2a20'));
  text(ctx, '— read', x + w - 120, y + h - 24, '18px Georgia, serif', '#6d6248', 'right');
}

// ---------------------------------------------------------------- root
// pills: labels for hotspots the player can use. In shot mode we light the three key ones.
export function draw(ctx, st, opts) {
  const o = opts || {};
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.night; ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, st);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, SCENE_TOP, W, SCENE_H); ctx.clip();
  ctx.translate(0, SCENE_TOP);
  ctx.scale(1, SCENE_H / DESIGN_H);
  (PAINT[st.scene] || sceneFront)(ctx, st);
  ctx.restore();

  // hotspot pills: a key label above each usable thing, and the hovered one wherever it is
  const show = o.pills || [];
  ctx.font = '21px Georgia, serif';
  for (const hs of SCENES[st.scene].hotspots) {
    if (!show.includes(hs.id)) continue;
    const label = hs.label;
    const tw = ctx.measureText(label).width + 22;
    const anchor = hs.pill || [hs.rect[0], hs.rect[1] - 34];
    const px = Math.min(Math.max(anchor[0], 6), W - tw - 6);
    const py = SCENE_TOP + anchor[1] * (SCENE_H / DESIGN_H);
    rr(ctx, px, py, tw, 32, 16);
    ctx.fillStyle = C.pill; ctx.fill();
    ctx.strokeStyle = C.pillLine; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, label, px + 11, py + 23, '21px Georgia, serif', C.text);
  }

  drawDialogue(ctx, st, o.lines || ['n_open']);
  drawInventory(ctx, st, o.sel);
  if (st.letterOpen) drawLetter(ctx);
}
