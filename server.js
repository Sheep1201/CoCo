// Nền tảng chung: trang chủ, phòng chơi, kết nối. Chạy được trên máy nhà (LAN) và trên Render.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.env.PORT) || 3000;
const MAX_ROOMS = 100;
const IDLE_MS = Number(process.env.IDLE_MS) || 30 * 60e3; // phòng không còn ai sau 30 phút thì đóng

// Mỗi thư mục trong games/ là một loại cờ (thư mục bắt đầu bằng _ bị ẩn). Xem THEM-GAME-MOI.md
const GAMES_DIR = path.join(__dirname, 'games');
const GAMES = Object.fromEntries(fs.readdirSync(GAMES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && (!d.name.startsWith('_') || process.env.SHOW_ALL))
  .filter((d) => d.name !== 'dai-chien') // cmt dòng này để hiện lại game
  .map((d) => {
    try {
      const dir = path.join(GAMES_DIR, d.name), pub = path.join(dir, 'public');
      const info = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
      return [d.name, { ...info, pub, files: new Set(fs.readdirSync(pub)), create: require(path.join(dir, 'server.js')) }];
    } catch (e) { console.error(`Bỏ qua game "${d.name}": ${e.message}`); return null; }
  }).filter(Boolean)
  .sort(([, a], [, b]) => (a.order ?? 99) - (b.order ?? 99)));

// Địa chỉ trong mạng LAN để gửi cho bạn bè (một số máy Android không cho đọc)
const lanUrls = () => {
  if (process.env.RENDER) return [];
  try {
    return Object.values(os.networkInterfaces()).flat()
      .filter((n) => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254'))
      .map((n) => `http://${n.address}:${PORT}`);
  } catch { return []; }
};

const rooms = new Map();
function createRoom(gameId) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from({ length: 4 }, () => abc[crypto.randomInt(abc.length)]).join(''); while (rooms.has(code));
  const room = { code, gameId, clients: new Set(), timers: new Set(), seen: Date.now() };
  room.broadcast = () => {
    try { room.clients.forEach((c) => c.res.write(`data: ${JSON.stringify(room.game.view(c.token))}\n\n`)); } catch (e) { console.error(e); }
  };
  // Công cụ nền tảng đưa cho game
  room.game = GAMES[gameId].create({
    broadcast: room.broadcast,
    isOnline: (token) => [...room.clients].some((c) => c.token === token),
    urls: () => lanUrls().map((u) => `${u}/r/${code}/`),
    setTimeout(fn, ms) {
      const t = setTimeout(() => { room.timers.delete(t); try { fn(); } catch (e) { console.error(e); } }, ms);
      room.timers.add(t);
      return t;
    },
    clearTimeout(t) { clearTimeout(t); room.timers.delete(t); },
  });
  rooms.set(code, room);
  return room;
}
function closeRoom(room) {
  room.timers.forEach((t) => clearTimeout(t));
  rooms.delete(room.code);
}
setInterval(() => {
  for (const r of rooms.values()) if (!r.clients.size && Date.now() - r.seen > IDLE_MS) closeRoom(r);
}, Math.min(60e3, IDLE_MS));
setInterval(() => rooms.forEach((r) => r.clients.forEach((c) => c.res.write(': ping\n\n'))), 20000);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const cache = new Map();
function sendFile(req, res, full) {
  if (!cache.has(full)) { const raw = fs.readFileSync(full); cache.set(full, { raw, gz: zlib.gzipSync(raw) }); }
  const { raw, gz } = cache.get(full), zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...(zip && { 'Content-Encoding': 'gzip' }) });
  res.end(zip ? gz : raw);
}
const page = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>🎲 Cờ cùng các Tuất</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at top,#2e7d5b,#10382c);font:16px system-ui;color:#14233b}
main{width:min(420px,92vw);background:#fffaf0;border-radius:18px;padding:22px;box-shadow:0 12px 40px #0006;text-align:center}
button,input{font:inherit;border-radius:12px;padding:13px;border:2px solid #c9b98a;box-sizing:border-box}
button{width:100%;margin-top:10px;background:#1f9d55;color:#fff;border:0;font-weight:800;cursor:pointer}
button small{display:block;font-weight:500;opacity:.85}
.join{display:flex;gap:8px;margin-top:18px}.join input{flex:1;min-width:0;text-transform:uppercase;text-align:center;letter-spacing:4px;font-weight:800}.join button{width:auto;margin:0;background:#1e6fd0}
a{color:#1e6fd0;font-weight:700}
</style><main>${body}</main></html>`);
};
const home = (res, message = '', status = 200) => page(res, status, `<h2>🎲 Cờ cùng các Tuất</h2>${message && `<p><b>${message}</b></p>`}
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
        const empty = [...rooms.values()].filter((r) => !r.clients.size).sort((a, b) => a.seen - b.seen)[0];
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
  const sub = m[2], g = GAMES[room.gameId], name = sub === '/' ? 'index.html' : sub.slice(1);
  if (req.method === 'GET' && sub === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const c = { res, token: url.searchParams.get('token') };
    room.clients.add(c);
    req.on('close', () => { room.clients.delete(c); room.seen = Date.now(); room.broadcast(); });
    return room.broadcast();
  }
  const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(body); };
  if (req.method === 'POST' && sub === '/action') {
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 1e4) req.destroy(); });
    return req.on('end', () => {
      try {
        const msg = JSON.parse(body);
        if (typeof msg.token !== 'string' || msg.token.length < 8 || msg.token.startsWith('bot-') || msg.token.startsWith('kicked-')) throw 'Phiên không hợp lệ';
        room.game.action(msg.token, msg);
        room.broadcast();
        send(200, '{}');
      } catch (e) {
        if (typeof e !== 'string') console.error(e);
        send(400, JSON.stringify({ error: typeof e === 'string' ? e : 'Lỗi' }));
      }
    });
  }
  if (sub === '/ping') { res.writeHead(204); return res.end(); }
  if (req.method === 'GET' && g.files.has(name)) return sendFile(req, res, path.join(g.pub, name)); // chỉ file có trong public/
  if (req.method === 'GET' && g && room.game.data && Object.hasOwn(room.game.data, name)) return send(200, JSON.stringify(room.game.data[name]()));
  res.writeHead(404); res.end('Not found');
}).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${PORT} đang bận. Đóng cửa sổ game cũ hoặc đổi cổng (PORT).` : e.message);
  process.exit(1);
}).listen(PORT, '0.0.0.0', () => {
  console.log('\n=== CHƠI CỜ CÙNG NHAU đang chạy ===');
  console.log(`Máy này:     http://localhost:${PORT}`);
  lanUrls().forEach((u) => console.log(`Gửi bạn bè:  ${u}`));
  console.log('Giữ cửa sổ này mở trong lúc chơi. Ctrl+C để tắt.\n');
});
