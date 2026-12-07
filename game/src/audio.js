// All sound is synthesized here with WebAudio at the moment it happens: no audio files are loaded,
// the game keeps its own sounds. Eight short ones, each a few oscillators and a decay.
let ac = null;
function ctx() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  return ac;
}
function tone(freq, dur, type, gain, when) {
  const a = ctx();
  const t0 = a.currentTime + (when || 0);
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain || 0.08, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
function noise(dur, gain, filterHz) {
  const a = ctx();
  const n = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterHz || 900;
  const g = a.createGain();
  g.gain.value = gain || 0.05;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}
// 8 sounds: rain bed, machine rumble, click, prying clank, latch thunk, drum, paper, slot.
export const sfx = {
  rain() { noise(2.6, 0.03, 600); },
  washer() { tone(58, 2.2, 'triangle', 0.05); tone(116, 2.2, 'sine', 0.02); },
  click() { tone(880, 0.06, 'square', 0.05); },
  clank() { tone(190, 0.22, 'square', 0.09); tone(950, 0.1, 'square', 0.04, 0.02); noise(0.18, 0.05, 2500); },
  thunk() { tone(90, 0.3, 'sine', 0.11); noise(0.1, 0.04, 300); },
  drum() { tone(140, 0.5, 'triangle', 0.06); tone(180, 0.4, 'triangle', 0.04, 0.08); },
  paper() { noise(0.32, 0.05, 5200); },
  slot() { tone(300, 0.1, 'square', 0.07); tone(150, 0.18, 'sine', 0.09, 0.07); },
};
export function play(name) {
  try { if (sfx[name]) sfx[name](); } catch (e) { /* sound is best-effort */ }
}
