// Cờ cá ngựa chơi qua mạng LAN. Chạy: node server.js (không cần cài thêm thư viện)
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3001;
const SPEED = Number(process.env.SPEED) || 1; // < 1 để máy đi nhanh khi chạy thử
const PER_ARM = 13;          // số ô đường đua mỗi cánh
const MAX_PLAYERS = 8;
const NAMES = ['Đỏ', 'Xanh dương', 'Vàng', 'Xanh lá', 'Tím', 'Cam', 'Hồng', 'Ngọc'];
const DEFAULTS = { arms: 0, horses: 4, dice: 1, block: true, autoMove: true }; // arms 0 = theo số người

let S;
let timer = null;
const clients = new Set();

function newGame(players = [], settings = DEFAULTS, host = null) {
  clearTimeout(timer);
  S = {
    settings: { ...settings }, players, host, started: false, phase: 'lobby', turn: 0, arms: 4,
    dice: [6], rolls: 0, moves: [], streak: 0, horses: {}, ranking: null, winner: null,
    log: [], logN: 0, fx: [], fxN: 0, chat: [], gid: crypto.randomInt(1e9),
  };
}
newGame();

const log = (m) => { S.log.push(m); S.logN++; if (S.log.length > 60) S.log.shift(); };
const fx = (e) => { S.fx.push({ ...e, n: ++S.fxN }); if (S.fx.length > 30) S.fx.shift(); };
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
const cur = () => S.players[S.turn];
const active = () => S.players.filter((p) => !p.kicked);
const arms = () => (S.started ? S.arms : Math.max(4, S.settings.arms || 0, S.players.length));
const trackLen = () => S.arms * PER_ARM;
const startCell = (seat) => seat * PER_ARM + 7;                 // ô xuất quân
const cellOf = (seat, pos) => (startCell(seat) + pos) % trackLen();

// Chuồng xa các chuồng đã có người nhất
function freeSeat(n) {
  const taken = S.players.map((p) => p.seat);
  let best = 0, score = -1;
  for (let s = 0; s < n; s++) {
    if (taken.includes(s)) continue;
    const d = Math.min(n, ...taken.map((t) => Math.min((s - t + n) % n, (t - s + n) % n)));
    if (d > score) { score = d; best = s; }
  }
  return best;
}
function addPlayer(name, token, bot = false) {
  if (S.players.length >= MAX_PLAYERS) throw `Tối đa ${MAX_PLAYERS} người chơi`;
  if (S.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw 'Tên này đã có trong phòng';
  const n = Math.max(4, S.settings.arms || 0, S.players.length + 1);
  const id = S.players.length ? Math.max(...S.players.map((p) => p.id)) + 1 : 0;
  S.players.push({ id, seat: freeSeat(n), name, token, bot, kicked: false });
  log(`${name} vào phòng`);
}

// ---------- Luật đi ----------
const isLucky = (d) => (d.length === 1 ? d[0] === 1 || d[0] === 6
  : new Set(d).size < d.length || (d.includes(1) && d.includes(6)));

// Ngựa đang ở ô đường đua nào
function occupant(cell) {
  for (const p of active()) {
    const h = S.horses[p.id].findIndex((x) => x >= 0 && x < trackLen() && cellOf(p.seat, x) === cell);
    if (h >= 0) return { p, h };
  }
  return null;
}

function legalMoves(p, dice) {
  const L = trackLen(), gate = L - 1, hs = S.horses[p.id], moves = [];
  const sum = dice.reduce((a, b) => a + b, 0);
  const rankTaken = (r) => hs.includes(gate + r);
  let exitDone = false;
  hs.forEach((pos, h) => {
    if (pos < 0) {
      if (exitDone || !isLucky(dice)) return;
      const o = occupant(startCell(p.seat));
      if (o && o.p === p) return;
      exitDone = true;
      moves.push({ h, to: 0, kind: 'exit', kick: o ? o.p.id : null });
    } else if (pos < gate) {
      // Đi theo tổng điểm; nếu tổng đi quá cửa chuồng thì được đi theo một viên (để không bị kẹt)
      const steps = pos + sum <= gate ? [sum] : [...new Set(dice)].filter((v) => dice.length > 1 && pos + v <= gate);
      for (const step of steps) {
        const to = pos + step;
        let blocked = false;
        if (S.settings.block) for (let i = pos + 1; i < to; i++) if (occupant(cellOf(p.seat, i))) blocked = true;
        const o = occupant(cellOf(p.seat, to));
        if (!blocked && !(o && o.p === p)) moves.push({ h, to, kind: 'walk', kick: o ? o.p.id : null });
      }
    } else if (pos === gate) {
      for (const v of new Set(dice)) {
        let free = true;
        for (let r = 1; r <= v; r++) if (rankTaken(r)) free = false;
        if (free) moves.push({ h, to: gate + v, kind: 'climb', kick: null });
      }
    } else {
      const r = pos - gate;
      if (r < 6 && dice.includes(r + 1) && !rankTaken(r + 1)) moves.push({ h, to: pos + 1, kind: 'climb', kick: null });
    }
  });
  return moves;
}

// Về đích: các ngựa chiếm đúng những bậc cao nhất
function hasWon(p) {
  const gate = trackLen() - 1;
  return S.horses[p.id].every((x) => x > gate + 6 - S.settings.horses);
}

function score(p) {
  const gate = trackLen() - 1, hs = S.horses[p.id];
  return { climbed: hs.filter((x) => x > gate).length, steps: hs.reduce((a, x) => a + x + 1, 0) };
}
function finish(winnerId) {
  clearTimeout(timer);
  const list = S.players.map((p) => ({ id: p.id, seat: p.seat, name: p.name, kicked: p.kicked, ...score(p) }));
  const cmp = (a, b) => (b.id === winnerId) - (a.id === winnerId) || a.kicked - b.kicked || b.climbed - a.climbed || b.steps - a.steps;
  list.sort(cmp);
  list.forEach((r, i) => { r.rank = i && cmp(list[i - 1], r) === 0 ? list[i - 1].rank : i + 1; });
  S.ranking = list; S.winner = list[0].id; S.phase = 'over'; S.moves = [];
  log(`🏆 ${list.filter((r) => r.rank === 1).map((r) => r.name).join(', ')} thắng!`);
}

function nextTurn() {
  S.streak = 0; S.moves = [];
  do { S.turn = (S.turn + 1) % S.players.length; } while (cur().kicked);
  S.phase = 'roll';
}
function endMove() {
  if (isLucky(S.dice) && S.streak < 3) {
    S.phase = 'roll'; S.moves = [];
    log(`${cur().name} được đổ tiếp`);
  } else nextTurn();
}
function roll() {
  const p = cur();
  S.dice = Array.from({ length: S.settings.dice }, () => 1 + crypto.randomInt(6));
  S.rolls++; S.streak++;
  S.moves = legalMoves(p, S.dice);
  S.phase = 'move';
  log(`🎲 ${p.name} đổ ${S.dice.join(' + ')}${S.moves.length ? '' : ' — không có nước đi'}`);
}
function doMove(k) {
  const p = cur(), m = S.moves[k];
  S.busyMs = 0;
  if (m.kick !== null) {
    const cell = cellOf(p.seat, m.to);
    const o = occupant(cell);
    S.horses[o.p.id][o.h] = -1;
    fx({ type: 'kick', by: p.id, byH: m.h, victim: o.p.id, victimH: o.h, style: crypto.randomInt(4) });
    S.busyMs = 5000; // chờ máy khách diễn xong trận đánh
    log(`💥 ${p.name} đá ngựa của ${o.p.name} về chuồng`);
  }
  S.horses[p.id][m.h] = m.to;
  if (m.kind === 'exit') log(`🐎 ${p.name} xuất quân`);
  if (m.kind === 'climb') { fx({ type: 'climb', by: p.id, rank: m.to - trackLen() + 1 }); log(`⭐ ${p.name} lên chuồng bậc ${m.to - trackLen() + 1}`); }
  if (hasWon(p)) return finish(p.id);
  endMove();
}

// Máy chọn nước: lên chuồng > đá ngựa > xuất quân > đi xa nhất
function botChoice() {
  const weight = (m) => (m.kind === 'climb' ? 4000 : 0) + (m.kick !== null ? 3000 : 0) + (m.kind === 'exit' ? 2000 : 0) + m.to;
  return S.moves.reduce((best, m, i) => (weight(m) > weight(S.moves[best]) ? i : best), 0);
}
// Hẹn giờ cho máy chơi và những bước tự động
function schedule() {
  clearTimeout(timer);
  if (!S.started || S.phase === 'over') return;
  const p = cur(), gid = S.gid;
  const extra = S.busyMs || 0;
  const later = (ms, fn) => { timer = setTimeout(() => { if (S.gid !== gid) return; S.busyMs = 0; fn(); schedule(); broadcast(); }, (ms + extra) * SPEED); };
  if (S.phase === 'roll' && p.bot) later(1600, roll);
  else if (S.phase === 'move') {
    if (!S.moves.length) later(2000, endMove);
    else if (p.bot) later(1600, () => doMove(botChoice()));
    else if (S.settings.autoMove && S.moves.length === 1) later(1600, () => doMove(0));
  }
}

// ---------- Hành động ----------
function act(token, m) {
  const isHost = () => S.host !== null && S.host.token === token;
  const mine = () => S.players.filter((p) => p.token === token);
  const hostOnly = () => { if (!isHost()) throw 'Chỉ chủ phòng được làm việc này'; };
  const lobbyOnly = () => { if (S.started) throw 'Ván đã bắt đầu'; };

  if (m.type === 'join') {
    const name = clean(m.name, 16);
    if (!name) throw 'Hãy nhập tên';
    const same = S.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    const hostName = S.host && S.host.name.toLowerCase() === name.toLowerCase();
    if (same || hostName) { // vào lại chỗ cũ
      if (same && (same.bot || same.kicked)) throw same.bot ? 'Tên này là của máy' : 'Bạn đã bị loại khỏi ván này';
      const old = same ? same.token : S.host.token;
      if (old !== token && isOnline(old)) throw 'Tên này đang được dùng';
      S.players.forEach((p) => { if (p.token === old) p.token = token; });
      if (S.host && S.host.token === old) S.host.token = token;
      return;
    }
    if (S.started) throw 'Ván đã bắt đầu. Nhập đúng tên cũ để vào lại.';
    if (isHost() || mine().length) throw 'Bạn đã vào phòng';
    addPlayer(name, token);
    if (!S.host) S.host = { token, name };
    return;
  }
  if (!isHost() && !mine().length) throw 'Bạn chưa vào phòng';

  switch (m.type) {
    case 'chat': {
      const text = clean(m.text, 150);
      const who = mine()[0] || { name: S.host.name };
      if (text) { S.chat.push({ name: who.name, text }); if (S.chat.length > 30) S.chat.shift(); log(`💬 ${who.name}: ${text}`); }
      return;
    }
    case 'addlocal': { // người thứ hai dùng chung máy
      lobbyOnly();
      const name = clean(m.name, 16);
      if (!name) throw 'Hãy nhập tên';
      addPlayer(name, token); return;
    }
    case 'addbot': {
      hostOnly(); lobbyOnly();
      let k = 1;
      while (S.players.some((p) => p.name === `Máy ${k}`)) k++;
      addPlayer(`Máy ${k}`, `bot-${crypto.randomInt(1e12)}`, true); return;
    }
    case 'seat': {
      lobbyOnly();
      const p = mine()[0], seat = Number(m.seat);
      if (!p || !Number.isInteger(seat) || seat < 0 || seat >= arms() || S.players.some((x) => x.seat === seat)) throw 'Không chọn được chuồng này';
      p.seat = seat; return;
    }
    case 'setting': {
      hostOnly(); lobbyOnly();
      const range = { arms: [0, 8], horses: [1, 6], dice: [1, 3] };
      if (m.key === 'block' || m.key === 'autoMove') S.settings[m.key] = !!m.value;
      else if (range[m.key]) {
        const v = Number(m.value), [lo, hi] = range[m.key];
        if (!Number.isInteger(v) || v < lo || v > hi || (m.key === 'arms' && v && v < 4)) throw 'Giá trị không hợp lệ';
        if (m.key === 'arms' && v && v < S.players.length) throw 'Số chuồng phải đủ cho mọi người chơi';
        S.settings[m.key] = v;
        if (m.key === 'arms') { // dồn ai đang ở chuồng không còn tồn tại
          const out = S.players.filter((p) => p.seat >= arms());
          out.forEach((p) => { p.seat = -1; p.seat = freeSeat(arms()); });
        }
      } else throw 'Không có cài đặt này';
      return;
    }
    case 'start': {
      hostOnly(); lobbyOnly();
      if (S.players.length < 2) throw 'Cần ít nhất 2 người (có thể thêm máy)';
      S.arms = arms(); S.started = true;
      S.players.sort((a, b) => a.seat - b.seat);
      S.players.forEach((p) => { S.horses[p.id] = Array(S.settings.horses).fill(-1); });
      S.turn = crypto.randomInt(S.players.length); S.phase = 'roll';
      log(`Bắt đầu! ${cur().name} đi trước`);
      return;
    }
    case 'kick': {
      hostOnly();
      const x = S.players.find((p) => p.id === m.id);
      if (!x || x.kicked || S.phase === 'over') throw 'Không thể loại';
      log(`Chủ phòng đã loại ${x.name}`);
      if (!S.started) { S.players = S.players.filter((p) => p !== x); return; }
      const wasTurn = cur() === x;
      x.kicked = true; x.token = `kicked-${crypto.randomInt(1e12)}`;
      S.horses[x.id] = S.horses[x.id].map(() => -1);
      if (active().length === 1) finish(active()[0].id);
      else if (wasTurn) nextTurn();
      else if (S.phase === 'move') S.moves = legalMoves(cur(), S.dice);
      return;
    }
    case 'endgame':
      hostOnly();
      if (!S.started || S.phase === 'over') throw 'Ván chưa diễn ra';
      finish(null); return;
    case 'reset':
      hostOnly();
      newGame(S.players.filter((p) => !p.kicked), S.settings, S.host); return;
    case 'roll':
      if (!S.started || S.phase !== 'roll' || cur().token !== token) throw 'Chưa đến lượt bạn';
      roll(); return;
    case 'move': {
      const k = Number(m.k);
      if (!S.started || S.phase !== 'move' || cur().token !== token || m.rolls !== S.rolls || !S.moves[k]) throw 'Nước đi không hợp lệ';
      doMove(k); return;
    }
    default: throw 'Hành động không hợp lệ';
  }
}

// ---------- HTTP + đồng bộ thời gian thực (SSE) ----------
const isOnline = (token) => [...clients].some((c) => c.token === token);
// Một số máy Android không cho đọc địa chỉ mạng: trả về danh sách rỗng thay vì lỗi
const lanUrls = () => {
  try {
    return Object.values(os.networkInterfaces()).flat()
      .filter((n) => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254'))
      .map((n) => `http://${n.address}:${PORT}`);
  } catch { return []; }
};

function view(token) {
  return {
    ...S, arms: arms(), seatNames: NAMES, urls: lanUrls(),
    host: S.host && { name: S.host.name },
    isHost: !!S.host && S.host.token === token,
    mine: S.players.filter((p) => p.token === token).map((p) => p.id),
    players: S.players.map(({ token: t, ...p }) => ({ ...p, online: p.bot || isOnline(t) })),
  };
}
function broadcast() { clients.forEach((c) => c.res.write(`data: ${JSON.stringify(view(c.token))}\n\n`)); }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
  if (req.method === 'GET' && url.pathname === '/') {
    return send(200, 'text/html; charset=utf-8', fs.readFileSync(path.join(__dirname, 'index.html')));
  }
  if (req.method === 'GET' && ['/scene.js', '/three.module.min.js', '/three.core.min.js'].includes(url.pathname)) {
    return send(200, 'text/javascript; charset=utf-8', fs.readFileSync(path.join(__dirname, url.pathname.slice(1))));
  }
  if (req.method === 'GET' && url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    const c = { res, token: url.searchParams.get('token') };
    clients.add(c); broadcast();
    req.on('close', () => { clients.delete(c); broadcast(); });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/action') {
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 1e4) req.destroy(); });
    req.on('end', () => {
      try {
        const m = JSON.parse(body);
        if (typeof m.token !== 'string' || m.token.length < 8 || m.token.startsWith('bot-') || m.token.startsWith('kicked-')) throw 'Phiên không hợp lệ';
        act(m.token, m);
        if (m.type !== 'chat') schedule();
        broadcast();
        send(200, 'application/json', '{}');
      } catch (e) {
        if (typeof e !== 'string') console.error(e);
        send(400, 'application/json', JSON.stringify({ error: typeof e === 'string' ? e : 'Lỗi' }));
      }
    });
    return;
  }
  send(404, 'text/plain', 'Not found');
});

setInterval(() => clients.forEach((c) => c.res.write(': ping\n\n')), 20000).unref();
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${PORT} đang bận. Đóng cửa sổ game cũ hoặc đổi cổng (PORT).` : e.message);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log('\n=== CỜ CÁ NGỰA đang chạy ===');
  console.log(`Máy này:        http://localhost:${PORT}`);
  lanUrls().forEach((u) => console.log(`Gửi bạn bè:     ${u}`));
  console.log('Giữ cửa sổ này mở trong lúc chơi. Ctrl+C để tắt.\n');
});
