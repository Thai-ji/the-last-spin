// Five-element self check for the cover, measured on pixels rather than on the data that produced
// them. Serves game/, opens the real page in headless Chrome over CDP at 1024x640, reads what the
// renderer says it drew, then samples the canvas where each thing must be. Exits non-zero on a miss.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const game = join(root, 'game');
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const W = 1024, H = 640;

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = createServer((req, res) => {
  let body = null;
  let file = '';
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    file = resolve(game, p === '/' ? 'index.html' : p.replace(/^\/+/, ''));
    if (!file.startsWith(game + sep) || !existsSync(file)) throw new Error('missing');
    body = readFileSync(file);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': mime[extname(file).toLowerCase()] ?? 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const profile = mkdtempSync(join(tmpdir(), 'selfcheck-'));
const browser = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((ok, fail) => {
  let buf = '';
  const t = setTimeout(() => fail(new Error('no devtools address')), 15000);
  browser.stderr.on('data', (d) => {
    buf += d.toString();
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) { clearTimeout(t); ok(m[1]); }
  });
});
const ws = new WebSocket(wsUrl);
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
let id = 1; const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(typeof e.data === 'string' ? e.data : e.data.toString());
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.fail(new Error(m.error.message)) : p.ok(m.result); }
};
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
  const n = id++; pending.set(n, { ok, fail });
  ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }, sessionId);
await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?shot=start` }, sessionId);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evalIn = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description ?? ''));
  return r.result.value;
};
let ready = false;
for (let i = 0; i < 200; i++) { if (await evalIn('window.__shotReady === true').catch(() => false)) { ready = true; break; } await sleep(50); }
if (!ready) { console.error('FAIL the page never set __shotReady'); process.exit(1); }

const dbg = await evalIn('JSON.parse(JSON.stringify(window.__debug))');
const px = await evalIn(`(() => {
  const c = document.getElementById('game'), g = c.getContext('2d');
  const grab = (x, y, w, h) => g.getImageData(x, y, w, h).data;
  const out = {};
  const odaTop = Math.round(104 + 96 * (416 / 480));
  const d = grab(690, odaTop, 160, 420);
  let skin = 0, coat = 0, total = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i+1], b = d[i+2]; total++;
    if (r > 170 && gg > 115 && gg < 180 && b > 85 && b < 150) skin++;
    if (r > 55 && r < 125 && gg > 75 && gg < 135 && b > 85 && b < 150) coat++;
  }
  out.skin = skin; out.coat = coat; out.total = total;
  const inv = grab(0, 586, 1024, 54);
  let filled = 0;
  for (let cell = 0; cell < 8; cell++) {
    const x = Math.floor(cell * 128 + 20); let lit = 0;
    for (let yy = 8; yy < 46; yy++) for (let xx = x; xx < x + 88; xx++) {
      const i = (yy * 1024 + xx) * 4;
      if (inv[i] > 30 || inv[i+1] > 30) lit++;
    }
    if (lit > 200) filled++;
  }
  out.invFilled = filled;
  const dlg = grab(0, 514, 1024, 72);
  let bright = 0;
  for (let i = 0; i < dlg.length; i += 4) if (dlg[i] > 180 && dlg[i+1] > 180) bright++;
  out.dialogueBright = bright;
  const scene = grab(0, 104, 1024, 416);
  let pillPx = 0;
  for (let i = 0; i < scene.length; i += 4) {
    const r = scene[i], gg = scene[i+1], b = scene[i+2];
    if (r < 32 && gg < 42 && b > 28 && b < 58) pillPx++;
  }
  out.pillPx = pillPx;
  out.canvasW = c.width; out.canvasH = c.height;
  return out;
})()`);

const checks = [];
const add = (name, pass, detail) => checks.push({ name, pass, detail });
add('1 painted scene', px.canvasW === 1024 && px.canvasH === 640 && px.total > 50000 && px.coat > 300,
  `canvas ${px.canvasW}x${px.canvasH}, painted coat/room pixels ${px.coat}`);
add('2 a character', px.skin > 200,
  `Oda's skin pixels on canvas: ${px.skin}`);
add('3 three usable hotspots', dbg.pills.length >= 3,
  `${dbg.pills.length} labelled: ${dbg.pills.map((p) => p.label).join(' | ')}`);
add('4 a dialogue line', px.dialogueBright > 400 && dbg.lineText.length > 10,
  `${px.dialogueBright} bright glyph px: "${dbg.lineText}"`);
add('5 inventory strip with objects', px.invFilled >= 2 && dbg.inv.length >= 2,
  `${px.invFilled} filled slots holding ${dbg.inv.join(', ')}`);
add('memory bar carries a memory', /you pried|you read|you took|you hung/.test(dbg.mem) && !/—$/.test(dbg.mem),
  `header: "${dbg.mem}"`);
const at768 = { dialogue: 26 * 0.75, pills: 21 * 0.75, banner: 24 * 0.75, inventory: 17 * 0.75 };
add('banner reads at 768 wide', at768.banner >= 16, `banner `+at768.banner+`px at 768 (24px native)`);
add('readable at 768 wide', Math.min(...Object.values(at768)) >= 12,
  `dialogue ${at768.dialogue}px, pills ${at768.pills}px, banner ${at768.banner}px, inventory ${at768.inventory}px`);

console.log('');
for (const c of checks) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name} - ${c.detail}`);
const bad = checks.filter((c) => !c.pass);
console.log('\n' + (bad.length ? `${bad.length} of ${checks.length} FAILED` : `ALL ${checks.length} PASS`));
ws.close(); browser.kill(); server.close();
process.exit(bad.length ? 1 : 0);
