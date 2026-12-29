// Máy chủ online: một trang chủ, nhiều phòng chơi. Mỗi phòng chạy một bản game riêng.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const MAX_ROOMS = 100;
const IDLE_MS = Number(process.env.IDLE_MS) || 30 * 60e3; // phòng không còn ai sau 30 phút thì đóng
const file = (f) => fs.readFileSync(path.join(__dirname, f));

const GAMES = {
  ngua: { title: '🐎 Cờ cá ngựa 3D', note: '2–8 người', server: 'ngua.server.js', page: 'ngua.html' },
  typhu: { title: '🎩 Cờ tỷ phú Việt Nam', note: 'Mua đất, xây nhà, đấu giá', server: 'typhu.server.js', page: 'typhu.html' },
};
for (const g of Object.values(GAMES)) {
  g.run = new Function('require', 'process', '__dirname', 'setTimeout', 'clearTimeout', 'setInterval', file(g.server).toString());
}

const rooms = new Map();
function createRoom(gameId) {
  const timers = new Set();
  let handler;
  const safe = (fn) => () => { try { fn(); } catch (e) { console.error(e); } };
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); safe(fn)(); }, ms); timers.add(t); return t; };
  const every = (fn, ms) => { const t = setInterval(safe(fn), ms); timers.add(t); return t; };
  const cancel = (t) => { clearTimeout(t); timers.delete(t); };
  const fakeHttp = { createServer: (h) => { handler = h; return { on() {}, listen() {} }; } };
  const req = (name) => (name === 'http' ? fakeHttp : name === 'os' ? { networkInterfaces: () => ({}) } : require(name));
  GAMES[gameId].run(req, { env: {}, exit() {} }, __dirname, later, cancel, every);

  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from({ length: 4 }, () => abc[crypto.randomInt(abc.length)]).join(''); while (rooms.has(code));
  const room = { code, gameId, handler, timers, clients: 0, seen: Date.now() };
  rooms.set(code, room);
  return room;
}
function closeRoom(room) {
  room.timers.forEach((t) => clearTimeout(t));
  rooms.delete(room.code);
}
setInterval(() => {
  for (const r of rooms.values()) if (!r.clients && Date.now() - r.seen > IDLE_MS) closeRoom(r);
}, Math.min(60e3, IDLE_MS));

const cache = new Map();
function sendFile(req, res, name, type) {
  if (!cache.has(name)) { const raw = file(name); cache.set(name, { raw, gz: zlib.gzipSync(raw) }); }
  const { raw, gz } = cache.get(name), zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', ...(zip && { 'Content-Encoding': 'gzip' }) });
  res.end(zip ? gz : raw);
}
const page = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chơi cờ cùng nhau</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at top,#2e7d5b,#10382c);font:16px system-ui;color:#14233b}
main{width:min(420px,92vw);background:#fffaf0;border-radius:18px;padding:22px;box-shadow:0 12px 40px #0006;text-align:center}
button,input{font:inherit;border-radius:12px;padding:13px;border:2px solid #c9b98a;box-sizing:border-box}
button{width:100%;margin-top:10px;background:#1f9d55;color:#fff;border:0;font-weight:800;cursor:pointer}
button small{display:block;font-weight:500;opacity:.85}
.join{display:flex;gap:8px;margin-top:18px}.join input{flex:1;min-width:0;text-transform:uppercase;text-align:center;letter-spacing:4px;font-weight:800}.join button{width:auto;margin:0;background:#1e6fd0}
a{color:#1e6fd0;font-weight:700}
</style><main>${body}</main></html>`);
};
const home = (res, message = '', status = 200) => page(res, status, `<h2>🎲 Chơi cờ cùng nhau</h2>${message && `<p><b>${message}</b></p>`}
<form method="post" action="/new">${Object.entries(GAMES).map(([id, g]) => `<button name="game" value="${id}">Tạo phòng ${g.title}<small>${g.note}</small></button>`).join('')}</form>
<form class="join" action="/go"><input name="code" maxlength="4" required placeholder="MÃ PHÒNG" autocomplete="off"><button>Vào</button></form>`);
const go = (res, to) => { res.writeHead(303, { Location: to }); res.end(); };

http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end(); }
  if (req.method === 'GET' && url.pathname === '/') return home(res);
  if (req.method === 'GET' && url.pathname === '/go') return go(res, `/r/${encodeURIComponent((url.searchParams.get('code') || '').trim().toUpperCase())}/`);
  if (req.method === 'POST' && url.pathname === '/new') {
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 200) req.destroy(); });
    return req.on('end', () => {
      const game = new URLSearchParams(body).get('game');
      if (!Object.hasOwn(GAMES, game)) return home(res, 'Không có trò này', 400);
      if (rooms.size >= MAX_ROOMS) {
        const empty = [...rooms.values()].filter((r) => !r.clients).sort((a, b) => a.seen - b.seen)[0];
        if (!empty) return home(res, 'Máy chủ đang đầy, thử lại sau', 503);
        closeRoom(empty);
      }
      go(res, `/r/${createRoom(game).code}/`);
    });
  }
  const m = url.pathname.match(/^\/r\/([A-Z0-9]{4})(\/.*)?$/);
  const room = m && rooms.get(m[1]);
  if (!room) return home(res, url.pathname.startsWith('/r/') ? 'Phòng này không còn nữa. Hãy tạo phòng mới.' : '', 404);
  if (!m[2]) return go(res, `/r/${room.code}/`);
  room.seen = Date.now();
  const sub = m[2];
  if (req.method === 'GET' && sub === '/') return sendFile(req, res, GAMES[room.gameId].page, 'text/html; charset=utf-8');
  if (room.gameId === 'ngua' && ['/scene.js', '/three.module.min.js', '/three.core.min.js'].includes(sub)) return sendFile(req, res, sub.slice(1), 'text/javascript; charset=utf-8');
  if (sub === '/ping') { res.writeHead(204); return res.end(); }
  if (sub === '/events') {
    room.clients++;
    req.on('close', () => { room.clients--; room.seen = Date.now(); });
    res.setHeader('X-Accel-Buffering', 'no');
  }
  req.url = sub + url.search;
  room.handler(req, res);
}).listen(PORT, '0.0.0.0', () => console.log(`Đang chạy tại http://localhost:${PORT}`));
