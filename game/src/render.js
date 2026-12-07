// 3 painted rooms · 16 hotspots · 8 items · 7 puzzles · 1 NPC who remembers · 3 endings
// Every visible thing: the header (title, place, memory bar), the counts banner, the three scenes,
// the dialogue line, the inventory strip and the letter. Drawing is pure: (ctx, state) -> pixels.

import { LINES } from './lines.js';
import { SCENES, ITEMS, names, knowsAddress } from './world.js';

export const W = 1024;
export const H = 640;
export const HEADER = 104;     // title + counts banner + the clue panel
export const SCENE_TOP = 108;
export const SCENE_H = 406;    // scene is drawn in 0..480 design space, scaled to 406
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

// The clue line: the address is three pieces, and the game shows which two you hold.
// It is state-driven — it appears the moment you read the ledger and disappears once
// you know the address — so the cover is a frame from the game, not a caption.
// It lives inside the header's state panel, never over the scene: a clue that hides the
// ledger it points at is worse than no clue.
export function clueLine(st) {
  if (!st.flags.readLedger || knowsAddress(st)) return null;
  return 'CLUES · ledger "B▮▮▮▮ ST" · plate 4 · the letter is still missing';
}

// ---------------------------------------------------------------- header
function drawHeader(ctx, st, compact) {
  // the two room shots carry no header at all: at 382px a repeated title and banner is
  // mush that steals a sixth of the cell, so the room simply runs to the top edge.
  if (compact) return;
  box(ctx, 0, 0, W, HEADER, '#070b0f');
  box(ctx, 0, HEADER - 2, W, 2, '#24343f');
  text(ctx, names.game, 24, 32, '700 28px Georgia, serif', C.text);

  // counts banner, two right-aligned lines at 24px so it cannot run into the title
  const lines = bannerLines();
  const bw = Math.max(...lines.map((l) => (ctx.font = '700 24px Georgia, serif', ctx.measureText(l).width)));
  box(ctx, W - bw - 40, 4, bw + 28, 60, 'rgba(232,176,74,0.10)');
  lines.forEach((l, i) => text(ctx, l, W - 26, 34 + i * 28, '700 24px Georgia, serif', C.warm, 'right'));

  // one clue panel. The memory itself is not a bar any more: it is a chip worn by the
  // person who remembers, drawn over the scene next to her name (see drawChips).
  const clues = clueLine(st);
  if (!clues) return;
  let fs = 19;
  ctx.font = `${fs}px Georgia, serif`;
  while (fs > 15 && ctx.measureText(clues).width > W - 80) { fs -= 1; ctx.font = `${fs}px Georgia, serif`; }
  rr(ctx, 24, 68, W - 48, 34, 6);
  ctx.fillStyle = 'rgba(95,176,201,0.09)'; ctx.fill();
  ctx.strokeStyle = 'rgba(95,176,201,0.50)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, clues, 38, 91, `${fs}px Georgia, serif`, C.warm);
}

// Oda's nameplate, and under it the chips she wears: each one is an event the player
// actually did, read from st.mem, never drawn for the shot alone.
export function chipsOf(st) {
  const m = st.mem;
  const out = [];
  if (m.pried) out.push('PRIED THE COIN BOX');
  if (m.knows31) out.push('READ THE LEDGER');
  if (m.take) out.push('TOOK THE COAT');
  if (m.hang) out.push('HUNG IT BACK');
  if (m.peek) out.push('READ THE LETTER');
  if (st.flags.sawWindow) out.push('WATCHED THE STREET');
  return out.slice(0, 3);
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
  // neck + head: a rounded skull, not a box, so the silhouette reads as a person
  box(ctx, x - 5 * k, y - 158 * k, 10 * k, 10 * k, '#b0856a');
  ctx.save();
  ctx.fillStyle = C.skin;
  ctx.beginPath();
  ctx.ellipse(x, y - 166 * k, 13 * k, 12 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  // hair: a mass with its own outline, a fringe that cuts across the brow,
  // and two locks that fall past the jaw
  ctx.fillStyle = C.hair;
  ctx.beginPath();
  ctx.ellipse(x, y - 170 * k, 15 * k, 13 * k, 0, Math.PI * 0.98, Math.PI * 2.02);
  ctx.fill();
  ctx.fillRect(x - 15 * k, y - 172 * k, 30 * k, 7 * k);
  ctx.fillRect(x - 16 * k, y - 170 * k, 4.5 * k, 18 * k);
  ctx.fillRect(x + 11.5 * k, y - 170 * k, 4.5 * k, 18 * k);
  // a stray strand over the brow, so the fringe is not a straight edge
  ctx.beginPath();
  ctx.moveTo(x - 6 * k, y - 168 * k);
  ctx.lineTo(x + 2 * k, y - 165 * k);
  ctx.lineTo(x - 2 * k, y - 161 * k);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  box(ctx, x - 8 * k, y - 168 * k, 4 * k, 3 * k, '#3a2a20');      // eyes, two dashes
  box(ctx, x + 4 * k, y - 168 * k, 4 * k, 3 * k, '#3a2a20');
  box(ctx, x - 7.7 * k, y - 167.7 * k, 1 * k, 1 * k, 'rgba(246,238,226,0.55)');   // a catchlight
  box(ctx, x + 4.3 * k, y - 167.7 * k, 1 * k, 1 * k, 'rgba(246,238,226,0.55)');
  box(ctx, x - 3 * k, y - 162 * k, 6 * k, 2 * k, '#a8785f');      // mouth line
  // a folded towel over her forearm: she is at work, and a cloth hanging where the arm
  // is makes the silhouette read as a person doing a job, not a dark shape standing still
  ctx.save();
  ctx.fillStyle = '#9dacb3';
  ctx.beginPath();
  ctx.moveTo(x - 38 * k, y - 95 * k);
  ctx.lineTo(x - 20 * k, y - 97 * k);
  ctx.lineTo(x - 19 * k, y - 50 * k);
  ctx.lineTo(x - 40 * k, y - 47 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x - 38 * k, y - 95 * k);
  ctx.lineTo(x - 20 * k, y - 97 * k);
  ctx.lineTo(x - 20 * k, y - 90 * k);
  ctx.lineTo(x - 38 * k, y - 88 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(30,42,50,0.24)';          // the fold where the cloth bends over the arm
  ctx.fillRect(x - 29 * k, y - 93 * k, 2.5 * k, 44 * k);
  ctx.fillStyle = 'rgba(30,42,50,0.16)';
  ctx.fillRect(x - 40 * k, y - 50 * k, 21 * k, 3 * k);
  // the hand, drawn over the cloth, so she is holding it and not standing behind it
  box(ctx, x - 37 * k, y - 96 * k, 9 * k, 9 * k, C.skin);
  ctx.restore();
  // rim light: warm on the window side, cold along the top of the shoulders
  box(ctx, x - 16.5 * k, y - 174 * k, 2.5 * k, 26 * k, 'rgba(232,163,75,0.55)');
  box(ctx, x - 27 * k, y - 141 * k, 54 * k, 2 * k, 'rgba(217,242,239,0.32)');
  box(ctx, x - 27 * k, y - 140 * k, 3 * k, 56 * k, 'rgba(232,163,75,0.28)');
  // and a colder edge on the side away from the window, so she is lit from one side
  // instead of being a flat dark cut-out
  box(ctx, x + 24 * k, y - 140 * k, 2.5 * k, 54 * k, 'rgba(217,242,239,0.22)');
  box(ctx, x + 8 * k, y - 176 * k, 2 * k, 22 * k, 'rgba(217,242,239,0.18)');
  // headphones, no cable, no light
  box(ctx, x - 19 * k, y - 178 * k, 7 * k, 18 * k, '#101418');
  box(ctx, x + 12 * k, y - 178 * k, 7 * k, 18 * k, '#101418');
  box(ctx, x - 19 * k, y - 180 * k, 38 * k, 5 * k, '#101418');
}

// Soot: a curled cat with a head, two ears, a tail and closed eyes. Drawn from
// shapes, not a stack of rectangles, so she reads as an animal at 768 wide.
function soot(ctx, x, y, s) {
  const k = s || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.strokeStyle = '#6b6257';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();                       // tail, curling round the body
  ctx.moveTo(26, -6);
  ctx.quadraticCurveTo(40, 2, 30, 10);
  ctx.quadraticCurveTo(20, 16, 6, 12);
  ctx.stroke();
  ctx.fillStyle = '#6b6257';
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(125,115,101,0.50)';
  ctx.beginPath(); ctx.ellipse(-6, -5, 20, 8, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b6257';
  ctx.beginPath(); ctx.arc(-28, -6, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-37, -14); ctx.lineTo(-33, -24); ctx.lineTo(-28, -14); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-25, -14); ctx.lineTo(-21, -23); ctx.lineTo(-17, -13); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#141b21';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-32, -6, 3.2, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.beginPath(); ctx.arc(-23, -6, 3.2, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.fillStyle = '#8d8577';
  ctx.beginPath(); ctx.arc(-28, -1, 3.4, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(232,163,75,0.55)';   // warm rim along the back
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -2, 29, 14, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  ctx.restore();
}

function sceneFront(ctx, st) {
  const took = st.flags.tookCoat;
  gradient(ctx, 0, 0, 1024, 480, '#16232e', '#0c141b');
  box(ctx, 0, 0, 1024, 300, '#182633');
  box(ctx, 0, 300, 1024, 26, '#122030');
  box(ctx, 0, 326, 1024, 154, C.floor);
  for (let i = 0; i < 1024; i += 64) box(ctx, i, 326, 2, 154, '#1b2a36');
  fluorescent(ctx, 250, 10, 300);

  // doorway to the laundry room (left): a door, not a hole in the wall
  box(ctx, 8, 186, 84, 240, '#0a1218');
  box(ctx, 8, 186, 84, 240, null, '#3c5566', 3);
  box(ctx, 14, 192, 72, 228, '#131d25');                  // the door itself
  box(ctx, 14, 192, 72, 6, '#24333d');                    // lintel shadow
  box(ctx, 22, 296, 56, 5, '#5d707a');                    // push bar
  box(ctx, 22, 296, 56, 2, 'rgba(217,242,239,0.40)');
  box(ctx, 70, 210, 4, 26, '#3c5566');                    // hinge
  box(ctx, 70, 372, 4, 26, '#3c5566');
  box(ctx, 24, 404, 52, 16, '#1b2731', '#3c5566', 1);     // the sign, screwed to the door
  text(ctx, 'LAUNDRY', 50, 416, '10px Georgia, serif', '#9fb4c0', 'center');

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
  // the claim tag, tied to the hook above the cover, so the name sits on the object
  box(ctx, 634, 112, 2, 12, '#8a7a62');
  box(ctx, 620, 122, 30, 15, '#e6eef2', '#b9c4cc', 1);
  text(ctx, '31', 635, 133, '700 10px Georgia, serif', '#2a3338', 'center');

  // Oda, full figure beside the counter end
  oda(ctx, 770, 470, 2.0);

  // counter
  box(ctx, 200, 330, 500, 110, C.counter);
  box(ctx, 192, 322, 516, 14, C.counterTop);
  box(ctx, 200, 440, 500, 6, '#2a211a');
  // grain and a kick shadow, so the counter has weight instead of being a slab
  for (let i = 0; i < 5; i++) box(ctx, 208, 352 + i * 17, 484, 1, 'rgba(0,0,0,0.16)');
  box(ctx, 200, 330, 500, 3, 'rgba(255,255,255,0.05)');
  box(ctx, 200, 434, 500, 8, 'rgba(0,0,0,0.35)');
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
    soot(ctx, 852, 396, 1.0);                          // the cat, asleep across the grille
    text(ctx, 'Z', 894, 380, '700 14px Georgia, serif', '#8d8577');
  } else {
    soot(ctx, 776, 452, 1.0);                          // the cat, now on the warm floor
  }
  // puddle, lit green by the exit sign
  box(ctx, 596, 436, 190, 60, 'rgba(60,140,110,0.35)');
  box(ctx, 944, 190, 8, 40, '#4fd1a0');
  if (st.flags.catFed && st.scene === 'washer') {
    soot(ctx, 736, 454, 1.0);                          // the cat, now on the warm floor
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
// ---------------------------------------------------------------- light and air
// A soft contact shadow, drawn as an ellipse of low-alpha black that fades out.
// Every standing thing gets one, so nothing looks pasted onto the floor.
function contactShadow(ctx, cx, baseY, rx, ry, a) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, 'rgba(0,0,0,' + a + ')');
  g.addColorStop(0.55, 'rgba(0,0,0,' + a * 0.45 + ')');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Additive warm light, the colour of the one window across the street.
function warmLight(ctx, cx, cy, r, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(cx, cy, r * 0.04, cx, cy, r);
  g.addColorStop(0, 'rgba(232,163,75,' + a + ')');
  g.addColorStop(0.38, 'rgba(232,163,75,' + a * 0.42 + ')');
  g.addColorStop(1, 'rgba(232,163,75,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

// Additive cold light from the fluorescent tubes, pooling on the floor.
function coolPool(ctx, cx, cy, rx, ry, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, 'rgba(217,242,239,' + a + ')');
  g.addColorStop(0.5, 'rgba(217,242,239,' + a * 0.35 + ')');
  g.addColorStop(1, 'rgba(217,242,239,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Low-frequency blotches and wall seams. Big soft shapes only: at 768 a fine
// noise texture turns into JPEG dirt, which reads worse than flat paint.
function grime(ctx, x, y, w, h, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(120,140,150,' + a + ')');
  g.addColorStop(0.5, 'rgba(160,180,190,' + (a * 0.5) + ')');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function vignette(ctx, w, h, a) {
  const g = ctx.createRadialGradient(w / 2, h * 0.44, h * 0.34, w / 2, h * 0.44, h * 0.98);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.72, 'rgba(0,0,0,' + a * 0.35 + ')');
  g.addColorStop(1, 'rgba(0,0,0,' + a + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// ---------------------------------------------------------------- surfaces
// A wall is not one colour and a floor is not one sheen. Damp runs down from the
// ceiling and pools at the skirting; tiles show up only because their seams catch a
// little light; the floor is dry here and wet there. All of it stays low-frequency:
// at 768 wide a fine texture is just JPEG noise, which reads worse than flat paint.
function dampRun(ctx, x, w, y0, y1, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(92,122,140,0)');
  g.addColorStop(0.7, 'rgba(92,122,140,' + a + ')');
  g.addColorStop(1, 'rgba(122,152,168,' + (a * 1.5) + ')');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x + w, y0);
  ctx.lineTo(x + w * 1.5, y1);          // water fans out as it falls
  ctx.lineTo(x - w * 0.2, y1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function tileWall(ctx, y0, y1, a) {
  ctx.save();
  ctx.strokeStyle = 'rgba(198,222,232,' + a + ')';
  ctx.lineWidth = 1;
  const step = 34;
  for (let y = y0; y <= y1; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
  }
  for (let row = 0; y0 + row * step < y1; row++) {
    const top = y0 + row * step;
    const bot = Math.min(top + step, y1);
    for (let x = (row % 2) * 46; x < 1024; x += 92) {
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    }
  }
  ctx.restore();
}

function brickWall(ctx, y0, y1, a) {
  ctx.save();
  ctx.strokeStyle = 'rgba(214,180,150,' + a + ')';
  ctx.lineWidth = 1;
  const step = 24;
  for (let y = y0; y <= y1; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
  }
  for (let row = 0; y0 + row * step < y1; row++) {
    const top = y0 + row * step;
    for (let x = (row % 2) * 23; x < 1024; x += 46) {
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top + step); ctx.stroke();
    }
  }
  ctx.restore();
}

// Dry floor sucks the light out; wet floor gives it back. Painted as soft ellipses so
// the ground has regions instead of one even sheen.
function floorDamp(ctx, patches) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (const p of patches) {
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], p[2]);
    g.addColorStop(0, 'rgba(18,32,42,' + p[3] + ')');
    g.addColorStop(0.6, 'rgba(18,32,42,' + (p[3] * 0.5) + ')');
    g.addColorStop(1, 'rgba(18,32,42,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p[0], p[1], p[2], p[2] * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The mirror of a light source on a wet tile floor: a vertical smear, never a spot.
function wetSheen(ctx, x, y, w, h, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(217,242,239,' + a + ')');
  g.addColorStop(0.45, 'rgba(217,242,239,' + (a * 0.45) + ')');
  g.addColorStop(1, 'rgba(217,242,239,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// Cool from the tubes above and to the left, warm from the window spilling right.
// Without this the room is one temperature and reads as a diagram.
function temperatureFront(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const c = ctx.createLinearGradient(0, 0, 560, 0);
  c.addColorStop(0, 'rgba(104,152,178,0.20)');
  c.addColorStop(1, 'rgba(104,152,178,0)');
  ctx.fillStyle = c; ctx.fillRect(0, 0, 560, 480);
  const t = ctx.createLinearGradient(0, 0, 0, 260);
  t.addColorStop(0, 'rgba(176,214,230,0.10)');
  t.addColorStop(1, 'rgba(176,214,230,0)');
  ctx.fillStyle = t; ctx.fillRect(0, 0, 1024, 260);
  ctx.restore();
  // the window's warmth reaches past the coats, onto the counter and the girl
  warmLight(ctx, 660, 372, 440, 0.055);
  warmLight(ctx, 792, 330, 200, 0.07);
}

// The camera stands behind something: a dark, soft-edged lip along the bottom of the
// frame. It is what makes the room feel deep instead of being a flat wall.
function nearPlane(ctx) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 418, 0, 480);
  g.addColorStop(0, 'rgba(5,9,13,0)');
  g.addColorStop(0.55, 'rgba(5,9,13,0.26)');
  g.addColorStop(1, 'rgba(5,9,13,0.58)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 428);
  ctx.quadraticCurveTo(512, 412, 1024, 432);
  ctx.lineTo(1024, 480); ctx.lineTo(0, 480); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Everything the room is made of, before the light lands on it.
function surface(ctx, st) {
  if (st.scene === 'front') {
    tileWall(ctx, 170, 302, 0.030);
    dampRun(ctx, 96, 24, 24, 302, 0.06);
    dampRun(ctx, 470, 20, 60, 302, 0.045);
    dampRun(ctx, 762, 28, 0, 302, 0.07);
    dampRun(ctx, 900, 18, 120, 302, 0.04);
    floorDamp(ctx, [[300, 402, 150, 0.30], [700, 392, 190, 0.24], [140, 372, 110, 0.26], [930, 446, 130, 0.34]]);
    wetSheen(ctx, 336, 330, 146, 150, 0.045);
    wetSheen(ctx, 628, 332, 84, 118, 0.028);
  } else if (st.scene === 'washer') {
    tileWall(ctx, 154, 332, 0.026);
    dampRun(ctx, 96, 26, 0, 332, 0.075);
    dampRun(ctx, 560, 22, 0, 332, 0.055);
    dampRun(ctx, 880, 20, 90, 332, 0.05);
    floorDamp(ctx, [[260, 400, 190, 0.26], [620, 386, 170, 0.22], [900, 440, 110, 0.3]]);
    wetSheen(ctx, 196, 336, 170, 144, 0.05);
    wetSheen(ctx, 300, 336, 88, 116, 0.035);
    wetSheen(ctx, 700, 340, 110, 120, 0.03);
    // each machine picks the light up on its top and its right edge and drops it on the
    // floor, so the row is a run of volumes and not one flat stripe of boxes
    for (const x of [116, 236, 356, 476]) {
      ctx.fillStyle = 'rgba(230,246,252,0.10)';
      ctx.fillRect(x + 2, 150, 102, 3);
      ctx.fillRect(x + 104, 152, 3, 206);
      ctx.fillStyle = 'rgba(8,18,26,0.22)';
      ctx.fillRect(x, 150, 3, 210);
      wetSheen(ctx, x + 14, 362, 78, 104, 0.05);
    }
    // the two dryers, one of them with its door open onto the dark drum
    ctx.fillStyle = 'rgba(230,246,252,0.10)';
    ctx.fillRect(632, 140, 80, 3);
    ctx.fillRect(714, 142, 3, 216);
    ctx.fillStyle = 'rgba(8,18,26,0.20)';
    ctx.fillRect(630, 140, 3, 220);
    wetSheen(ctx, 640, 372, 70, 96, 0.04);
    // a warm bounce out of the grille, and the mat it lands on
    warmLight(ctx, 850, 452, 120, 0.06);
  } else {
    brickWall(ctx, 150, 330, 0.030);
    // soot rising to the ceiling over the boiler
    ctx.save();
    const s = ctx.createLinearGradient(0, 0, 0, 200);
    s.addColorStop(0, 'rgba(12,9,7,0.55)');
    s.addColorStop(1, 'rgba(12,9,7,0)');
    ctx.fillStyle = s; ctx.fillRect(0, 0, 1024, 200);
    ctx.restore();
    dampRun(ctx, 380, 24, 40, 330, 0.05);
    dampRun(ctx, 700, 18, 0, 330, 0.06);
    floorDamp(ctx, [[240, 410, 170, 0.32], [600, 396, 150, 0.24], [900, 450, 110, 0.3]]);
    wetSheen(ctx, 150, 336, 150, 140, 0.04);
    wetSheen(ctx, 560, 340, 80, 110, 0.025);
    // the boiler mouth throws a shaft that lands on the floor, and the floor gives it
    // back as a long warm smear — the one warm thing in a room lit by one amber bulb
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const mouth = ctx.createRadialGradient(178, 268, 6, 178, 268, 250);
    mouth.addColorStop(0, 'rgba(236,152,58,0.16)');
    mouth.addColorStop(0.5, 'rgba(236,152,58,0.06)');
    mouth.addColorStop(1, 'rgba(236,152,58,0)');
    ctx.fillStyle = mouth;
    ctx.fillRect(-40, 60, 520, 380);
    const pool = ctx.createRadialGradient(232, 404, 0, 232, 404, 132);
    pool.addColorStop(0, 'rgba(236,152,58,0.16)');
    pool.addColorStop(0.55, 'rgba(236,152,58,0.06)');
    pool.addColorStop(1, 'rgba(236,152,58,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(232, 404, 134, 46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // the panel is metal: it takes a cold edge from the bulb, not the fire
    ctx.fillStyle = 'rgba(206,224,238,0.12)';
    ctx.fillRect(500, 160, 180, 3);
    ctx.fillRect(677, 162, 3, 236);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(500, 160, 3, 240);
  }
}

// The whole air of the room: where the light comes from, what it lands on,
// what stands in shadow. Called after the scene, inside the scene clip.
function atmosphere(ctx, st) {
  const sc = st.scene;
  if (sc === 'front') {
    temperatureFront(ctx);
    // the window across the street is the only warm source; it falls off to the right
    warmLight(ctx, 196, 176, 380, 0.11);
    // the tube over the counter throws cold light down onto the floor
    coolPool(ctx, 400, 300, 330, 150, 0.05);
    coolPool(ctx, 400, 402, 300, 92, 0.08);
    // cold spill out of the laundry doorway
    coolPool(ctx, 50, 470, 120, 40, 0.10);
    // the tube in the air: a soft cone of light from the fitting to the floor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(0, 40, 0, 470);
    beam.addColorStop(0, 'rgba(217,242,239,0.06)');
    beam.addColorStop(0.55, 'rgba(217,242,239,0.025)');
    beam.addColorStop(1, 'rgba(217,242,239,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(268, 44); ctx.lineTo(532, 44); ctx.lineTo(600, 470); ctx.lineTo(200, 470); ctx.closePath(); ctx.fill();
    ctx.restore();
    // the wall the tube hangs over catches a little of it
    ctx.save();
    const wall = ctx.createRadialGradient(420, 170, 20, 420, 170, 300);
    wall.addColorStop(0, 'rgba(217,242,239,0.07)');
    wall.addColorStop(1, 'rgba(217,242,239,0)');
    ctx.fillStyle = wall; ctx.fillRect(200, 40, 480, 260);
    ctx.restore();
    // wet floor: a vertical smear of the tube, broken up
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createLinearGradient(0, 326, 0, 480);
    fg.addColorStop(0, 'rgba(217,242,239,0.10)');
    fg.addColorStop(0.55, 'rgba(217,242,239,0.03)');
    fg.addColorStop(1, 'rgba(217,242,239,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(330, 326, 150, 154);
    ctx.fillRect(430, 326, 60, 154);
    ctx.restore();
    // wall seams and two runs of damp
    grime(ctx, 760, 0, 34, 300, 0.05);
    grime(ctx, 812, 0, 16, 300, 0.04);
    grime(ctx, 470, 0, 26, 300, 0.03);
    // contact shadows
    contactShadow(ctx, 450, 446, 270, 22, 0.42);   // the counter
    contactShadow(ctx, 495, 440, 70, 14, 0.40);    // coin box
    contactShadow(ctx, 295, 410, 70, 12, 0.30);    // ledger
    contactShadow(ctx, 770, 470, 46, 13, 0.55);    // Oda
    contactShadow(ctx, 936, 470, 92, 16, 0.45);    // street door
    contactShadow(ctx, 126, 472, 40, 12, 0.45);    // mop bucket
    contactShadow(ctx, 635, 262, 34, 8, 0.30);     // the empty cover on its hook
    vignette(ctx, 1024, 480, 0.42);
  } else if (sc === 'washer') {
    coolPool(ctx, 260, 250, 330, 170, 0.10);
    coolPool(ctx, 300, 410, 330, 90, 0.14);
    coolPool(ctx, 720, 430, 240, 70, 0.10);
    // the grille breathes warm air
    warmLight(ctx, 850, 430, 150, 0.10);
    grime(ctx, 96, 0, 30, 300, 0.09);
    grime(ctx, 560, 0, 22, 300, 0.07);
    contactShadow(ctx, 360, 380, 260, 18, 0.40);
    contactShadow(ctx, 700, 462, 46, 12, 0.50);    // the cat
    contactShadow(ctx, 900, 466, 80, 14, 0.40);
    vignette(ctx, 1024, 480, 0.42);
  } else if (sc === 'boiler') {
    // the boiler mouth is the warm source in this room
    warmLight(ctx, 220, 300, 330, 0.20);
    // the breaker side is lit by a bare bulb: colder, flatter, further away
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const cg = ctx.createLinearGradient(560, 0, 1024, 0);
    cg.addColorStop(0, 'rgba(104,152,178,0)');
    cg.addColorStop(1, 'rgba(104,152,178,0.22)');
    ctx.fillStyle = cg; ctx.fillRect(560, 0, 464, 480);
    ctx.restore();
    coolPool(ctx, 520, 250, 220, 160, 0.09);
    coolPool(ctx, 520, 430, 260, 80, 0.10);
    grime(ctx, 380, 0, 26, 300, 0.09);
    grime(ctx, 700, 0, 18, 300, 0.07);
    contactShadow(ctx, 220, 412, 110, 16, 0.45);
    contactShadow(ctx, 556, 316, 34, 9, 0.40);
    contactShadow(ctx, 620, 382, 34, 9, 0.40);
    vignette(ctx, 1024, 480, 0.42);
  }
}


export function draw(ctx, st, opts) {
  const o = opts || {};
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const compact = !!o.compact;                       // the two room shots: no banner, a slim bar
  const ST = compact ? 0 : SCENE_TOP;
  const SH = DIALOGUE_TOP - ST;
  ctx.fillStyle = C.night; ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, st, compact);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, ST, W, SH); ctx.clip();
  ctx.translate(0, ST);
  ctx.scale(1, SH / DESIGN_H);
  (PAINT[st.scene] || sceneFront)(ctx, st);
  surface(ctx, st);
  atmosphere(ctx, st);
  nearPlane(ctx);
  ctx.restore();

  // hotspot pills: a key label above each usable thing, and the hovered one wherever it is
  const show = o.pills || [];
  ctx.font = '21px Georgia, serif';
  for (const hs of SCENES[st.scene].hotspots) {
    if (!show.includes(hs.id)) continue;
    if (hs.id === 'rack31') continue; // its name is on the tag, not floating above it
    const label = hs.label;
    const tw = ctx.measureText(label).width + 22;
    const anchor = hs.pill || [hs.rect[0], hs.rect[1] - 34];
    const px = Math.min(Math.max(anchor[0], 6), W - tw - 6);
    const py = ST + anchor[1] * (SH / DESIGN_H);
    rr(ctx, px, py, tw, 32, 16);
    ctx.fillStyle = C.pill; ctx.fill();
    ctx.strokeStyle = C.pillLine; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, label, px + 11, py + 23, '21px Georgia, serif', C.text);
  }

  // the chips Oda wears: on the same row as her nameplate, running left from it, so they
  // never sit on her head. Only on the person who hands them out, and only when true.
  if (!compact && show.includes('oda') && st.scene === 'front') {
    const chips = chipsOf(st);
    if (chips.length) {
      const hs = SCENES.front.hotspots.find((x) => x.id === 'oda');
      const anchor = hs.pill || [hs.rect[0], hs.rect[1] - 34];
      const cy = ST + anchor[1] * (SH / DESIGN_H) + 3;
      let cx = anchor[0] - 8;
      for (const c of chips) {
        const w = ctx.measureText(c).width + 26;
        cx -= w;
        if (cx < 8) break;
        rr(ctx, cx, cy, w, 28, 4);
        ctx.fillStyle = 'rgba(232,176,74,0.16)'; ctx.fill();
        ctx.strokeStyle = 'rgba(232,176,74,0.62)'; ctx.lineWidth = 1; ctx.stroke();
        text(ctx, c, cx + 13, cy + 20, '700 19px Georgia, serif', C.warm);
        cx -= 6;
      }
    }
  }

  drawDialogue(ctx, st, o.lines || ['n_open']);
  drawInventory(ctx, st, o.sel);
  if (st.letterOpen) drawLetter(ctx);
}
