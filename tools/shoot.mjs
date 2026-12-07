// Take the entry's screenshots with headless Chrome, from the game's own files.
//
// The gate wants 3 or 4 real browser renders, long side <=1280, short side >=480,
// at most 256 KiB each, the first by name the cover. This script serves game/ on a
// loopback port, opens each shots.json entry as index.html?<query> in headless
// Chrome over CDP at an exact viewport, waits for the page to set
// `window.__shotReady === true` (draw once, synchronously, then set it), and writes
// Chrome's own JPEG or PNG bytes.
//
//   node tools/shoot.mjs --game <repo>/game --shots <repo>/shots.json --out <repo>/screenshots \
//        --width 960 --height 480 [--chrome <path>] [--ext jpg|png] [--timeout 8000]
//
// Why 960x480: the judge sees the cover fitted inside 768x480. A 960x480 cover
// scales by 752/960 = 0.783, a 1280x720 cover by 752/1280 = 0.5875: at the same
// CSS pixel size, text is 33% larger on the sheet. The game must lay out at the
// capture size (fixed logical resolution, CSS-scaled), not scale a 1280 canvas down.

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const args = new Map();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) args.set(a.slice(2), process.argv[i + 1] ?? 'true');
}
const need = (k) => {
  const v = args.get(k);
  if (v === undefined) throw new Error(`missing --${k}`);
  return v;
};
const game = resolve(need('game'));
const shotsPath = resolve(need('shots'));
const out = resolve(need('out'));
const width = Number(args.get('width') ?? 960);
const height = Number(args.get('height') ?? 480);
const timeout = Number(args.get('timeout') ?? 8000);
const ext = (args.get('ext') ?? 'jpg').replace(/^\./, '');
const chrome = args.get('chrome') ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

if (!existsSync(chrome)) throw new Error(`chrome not found at ${chrome}; pass --chrome`);
if (!existsSync(join(game, 'index.html'))) throw new Error(`no index.html under ${game}`);
mkdirSync(out, { recursive: true });

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm',
  '.glsl': 'text/plain; charset=utf-8', '.vert': 'text/plain; charset=utf-8',
  '.frag': 'text/plain; charset=utf-8', '.wgsl': 'text/plain; charset=utf-8',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const rel = path === '/' ? 'index.html' : path.replace(/^\/+/, '');
    const file = resolve(game, rel);
    if (!file.startsWith(game + sep) && file !== game) throw new Error('outside game/');
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': mime[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const shots = JSON.parse(readFileSync(shotsPath, 'utf8'));
if (!Array.isArray(shots) || shots.length < 3 || shots.length > 4) {
  throw new Error(`shots.json must list 3 or 4 shots, has ${Array.isArray(shots) ? shots.length : 'none'}`);
}

// ---- headless Chrome over CDP: wait for the page to say it has drawn, then capture the viewport ----

const profile = mkdtempSync(join(tmpdir(), 'shoot-'));
const browser = spawn(chrome, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

const wsUrl = await new Promise((ok, fail) => {
  let buf = '';
  const timer = setTimeout(() => fail(new Error('chrome did not print a DevTools address')), 15000);
  browser.stderr.on('data', (d) => {
    buf += d.toString();
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) { clearTimeout(timer); ok(m[1]); }
  });
  browser.on('exit', (c) => { clearTimeout(timer); fail(new Error(`chrome exited ${c} before DevTools`)); });
});

const ws = new WebSocket(wsUrl);
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });

let nextId = 1;
const pending = new Map();
ws.onmessage = (e) => {
  const msg = JSON.parse(typeof e.data === 'string' ? e.data : e.data.toString());
  if (msg.id && pending.has(msg.id)) {
    const { ok, fail } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) fail(new Error(`${msg.error.message} (${msg.error.code})`));
    else ok(msg.result);
  }
};
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
  const id = nextId++;
  pending.set(id, { ok, fail });
  ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);

function dimensions(file) {
  const b = readFileSync(file);
  if (b[0] === 0x89 && b[1] === 0x50) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  let i = 2;
  while (i < b.length - 9) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xd8 || m === 0xd9 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    }
    i += 2 + len;
  }
  throw new Error(`cannot read dimensions of ${file}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
for (const shot of shots) {
  const file = join(out, shot.name.replace(/\.[^.]+$/, '') + '.' + ext);
  const url = `http://127.0.0.1:${port}/index.html${shot.query ?? ''}`;
  await send('Page.navigate', { url }, sessionId);

  const started = Date.now();
  let ready = false;
  while (Date.now() - started < timeout) {
    const r = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true }, sessionId).catch(() => null);
    if (r?.result?.value === true) { ready = true; break; }
    await sleep(50);
  }
  if (!ready) {
    console.error(`FAIL ${shot.name}: window.__shotReady never became true in ${timeout} ms`);
    failed = true;
    continue;
  }
  await sleep(80); // one compositor frame after the last draw
  const { data } = await send('Page.captureScreenshot', {
    format: ext === 'png' ? 'png' : 'jpeg',
    ...(ext === 'png' ? {} : { quality: 92 }),
    fromSurface: true,
    captureBeyondViewport: false,
  }, sessionId);
  writeFileSync(file, Buffer.from(data, 'base64'));
  const [w, h] = dimensions(file);
  const bytes = statSync(file).size;
  const over = bytes > 262144 || Math.max(w, h) > 1280 || Math.min(w, h) < 480;
  console.log(`${over ? 'FAIL' : 'ok  '} ${file.split(/[\\/]/).pop()}  ${w}x${h}  ${(bytes / 1024).toFixed(1)} KiB  ${url}`);
  if (over) failed = true;
}

await send('Browser.close').catch(() => {});
ws.close();
server.close();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
if (failed) process.exit(1);
console.log(`\n${shots.length} screenshots at ${width}x${height} in ${out}`);
