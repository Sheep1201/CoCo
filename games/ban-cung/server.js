// Đấu cung người que: máy chủ tính đường bay và sát thương
const crypto = require('crypto');
module.exports = function createGame(kit) {
const STEP = 20, G = 600, DT = 1 / 120;
const DMG = { head: 55, body: 30, legs: 18 }; // đầu 2 phát, thân 4 phát, chân 6 phát
const MAX = 8;
const MAPS = {
  hills: (x, p) => 590 + 100 * Math.sin(x / 190 + p) + 55 * Math.sin(x / 83 + p * 2),
  valley: (x, p, w) => 440 + 270 * Math.sin((Math.PI * x) / w) + 45 * Math.sin(x / 110 + p),
  mountain: (x, p) => 700 - 290 * Math.exp(-((((x % 1600) - 800) / 210) ** 2)) + 40 * Math.sin(x / 90 + p),
};
const COLORS = ['#1565c0', '#c62828', '#2e7d32', '#6a1b9a', '#ef6c00', '#00838f', '#ad1457', '#4e342e'];
const rnd = () => crypto.randomInt(1e6) / 1e6;
let S;
const fresh = (players = [], host = null, map = 'random', level = 1) =>
  ({ players, host, map, level, started: false, turn: 0, phase: 'aim', wind: 0, ground: [], shot: null, shots: 0, winner: null, gid: crypto.randomInt(1e9) });
S = fresh();
const ground = (x) => { const i = Math.max(0, Math.min(S.ground.length - 2, Math.floor(x / STEP))), f = Math.max(0, Math.min(1, x / STEP - i)); return S.ground[i] * (1 - f) + S.ground[i + 1] * f; };
const cur = () => S.players[S.turn];

function part(p, x, y) {
  const dy = y - ground(p.x), dx = Math.abs(x - p.x);
  if (Math.hypot(dx, dy + 78) <= 13) return 'head';
  if (dx <= 12 && dy > -66 && dy <= -30) return 'body';
  if (dx <= 12 && dy > -30 && dy <= 0) return 'legs';
  return null;
}
function fly(p, angle, power) {
  const v = 250 + power * 1150, path = [];
  let x = p.x, y = ground(p.x) - 58, vx = Math.cos(angle) * v, vy = -Math.sin(angle) * v;
  for (let i = 0; i < 1200; i++) {
    vx += S.wind * DT; vy += G * DT; x += vx * DT; y += vy * DT;
    if (i % 4 === 0) path.push([Math.round(x), Math.round(y)]);
    for (const q of S.players) {
      if (q.hp <= 0 || (q === p && i < 40)) continue;
      const hit = part(q, x, y);
      if (hit) { path.push([Math.round(x), Math.round(y)]); return { path, x, y, hit: q.id, part: hit }; }
    }
    if (x < -100 || x > S.w + 100 || (x >= 0 && x <= S.w && y >= ground(x))) break;
  }
  path.push([Math.round(x), Math.round(y)]);
  return { path, x, y, hit: null };
}

function startTurn() {
  S.phase = 'aim'; S.wind = Math.round(rnd() * 300 - 150); cur().stamina = 100;
  if (cur().bot) kit.setTimeout(guard(botTurn), 1200);
}
const guard = (fn) => { const gid = S.gid; return () => { if (gid !== S.gid || !S.started || S.winner !== null) return; fn(); kit.broadcast(); }; };
function nextTurn() {
  const alive = S.players.filter((p) => p.hp > 0);
  if (alive.length <= 1) { S.winner = alive[0] ? alive[0].id : -1; return; }
  do S.turn = (S.turn + 1) % S.players.length; while (cur().hp <= 0);
  startTurn();
}
function shoot(p, angle, power) {
  const r = fly(p, angle, power), ms = r.path.length * 1000 / 30;
  S.phase = 'fly'; p.last = { angle, power, end: r.path[r.path.length - 1] };
  S.shot = { n: ++S.shots, by: p.id, path: r.path, hit: r.hit, part: r.part || null, dmg: r.part ? DMG[r.part] : 0 };
  kit.setTimeout(guard(() => {
    const q = S.players.find((x) => x.id === r.hit);
    if (q) q.hp = Math.max(0, q.hp - DMG[r.part]);
    kit.setTimeout(guard(nextTurn), 1100);
  }), ms);
}
// Máy thử nhiều đường bắn, chọn đường gần địch nhất rồi cố ý lệch tay theo độ khó
function botTurn() {
  const p = cur(), foes = S.players.filter((q) => q !== p && q.hp > 0);
  if (rnd() < 0.4) { const d = rnd() < 0.5 ? -1 : 1; if (rnd() < 0.4) jump(p, d); for (let i = 0; i < 5; i++) move(p, d); }
  const t = foes.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  let best = null;
  for (let a = 5; a <= 175; a += 3) for (let pw = 0.2; pw <= 1; pw += 0.025) {
    const r = fly(p, (a * Math.PI) / 180, pw);
    const score = r.hit === p.id ? 1e6 : r.hit === t.id ? -1000 + rnd() * 100 : Math.hypot(r.x - t.x, r.y - (ground(t.x) - 45));
    if (!best || score < best.score) best = { score, a: (a * Math.PI) / 180, pw };
  }
  const err = [0.09, 0.05, 0.022][S.level], noise = () => (rnd() + rnd() + rnd() - 1.5) * 2 * err;
  shoot(p, best.a + noise(), Math.max(0.05, Math.min(1, best.pw + noise())));
}
function move(p, dir) {
  return go(p, p.x + dir * 20, 8, 30); // dốc đứng quá thì không đi bộ lên được, phải nhảy
}
const jump = (p, dir) => [120, 100, 80, 60].some((d) => go(p, p.x + dir * d, 30, 160));
function go(p, x, cost, climb) {
  if (p.stamina < cost || x < 40 || x > S.w - 40 || ground(p.x) - ground(x) > climb || S.players.some((q) => q !== p && q.hp > 0 && Math.abs(q.x - x) < 30)) return false;
  p.x = x; p.stamina -= cost; return true;
}

function action(token, m) {
  const me = S.players.find((p) => p.token === token);
  const isHost = S.host && S.host.token === token;
  const need = (ok, msg = 'Chưa làm được lúc này') => { if (!ok) throw msg; };
  const add = (name, tk, bot) => {
    need(S.players.length < MAX, `Phòng đã đủ ${MAX} người`);
    const id = COLORS.map((_, k) => k).find((i) => !S.players.some((p) => p.id === i));
    S.players.push({ id, name, token: tk, bot, color: COLORS[id], hp: 100, x: 0, stamina: 100 });
  };
  if (m.type === 'join') {
    const name = String(m.name || '').trim().slice(0, 14);
    need(name, 'Hãy nhập tên');
    const old = S.players.find((p) => !p.bot && p.name.toLowerCase() === name.toLowerCase());
    if (old) {
      need(!kit.isOnline(old.token), 'Tên này đang được dùng');
      if (S.host && S.host.token === old.token) S.host.token = token;
      old.token = token; return;
    }
    need(!me, 'Bạn đã vào phòng'); need(!S.started, 'Trận đã bắt đầu');
    add(name, token, false);
    if (!S.host) S.host = { token };
    return;
  }
  need(me || isHost, 'Bạn chưa vào phòng');
  if (['addbot', 'kickbot', 'map', 'level', 'start', 'reset', 'skip'].includes(m.type)) {
    need(isHost, 'Chỉ chủ phòng được làm việc này');
    if (m.type === 'reset') { S = fresh(S.players.map((p) => ({ ...p, hp: 100, stamina: 100 })), S.host, S.map, S.level); return; }
    if (m.type === 'skip') { need(S.started && S.winner === null && S.phase === 'aim' && !cur().bot); nextTurn(); return; }
    need(!S.started);
    if (m.type === 'addbot') { let k = 1; while (S.players.some((p) => p.name === `Máy ${k}`)) k++; add(`Máy ${k}`, `bot-${crypto.randomInt(1e12)}`, true); }
    else if (m.type === 'kickbot') { const i = S.players.map((p) => p.bot).lastIndexOf(true); if (i >= 0) S.players.splice(i, 1); }
    else if (m.type === 'map') { if (m.value === 'random' || Object.hasOwn(MAPS, m.value)) S.map = m.value; }
    else if (m.type === 'level') { if ([0, 1, 2].includes(m.value)) S.level = m.value; }
    else {
      need(S.players.length >= 2, 'Cần ít nhất 2 người (thêm máy)');
      const keys = Object.keys(MAPS), shape = MAPS[S.map] || MAPS[keys[crypto.randomInt(keys.length)]], phase = rnd() * 6, n = S.players.length;
      S.w = 1600 + (n - 2) * 500; // thêm người thì map rộng ra
      let bump = 0; // gồ ghề ngẫu nhiên, thỉnh thoảng có bậc đá
      S.ground = Array.from({ length: S.w / STEP + 1 }, (_, i) => {
        if (i % 6 === 0) bump = rnd() * 110 - 55;
        return Math.round(Math.max(320, Math.min(780, shape(i * STEP, phase, S.w) + bump + rnd() * 16 - 8)));
      });
      S.players.forEach((p, i) => { p.x = Math.round((160 + (i * (S.w - 320)) / (n - 1)) / 20) * 20; p.hp = 100; delete p.last; });
      S.started = true; S.turn = crypto.randomInt(n); startTurn();
    }
    return;
  }
  need(S.started && S.winner === null && S.phase === 'aim' && me && cur() === me, 'Chưa tới lượt bạn');
  if (m.type === 'jump') need(jump(me, m.dir < 0 ? -1 : 1), 'Không nhảy được (thiếu thể lực hoặc vách quá cao)');
  else if (m.type === 'move') need(move(me, m.dir < 0 ? -1 : 1), 'Hết thể lực hoặc bị chặn');
  else if (m.type === 'shoot') {
    need(Number.isFinite(m.angle) && Number.isFinite(m.power));
    shoot(me, m.angle, Math.max(0.05, Math.min(1, m.power)));
  } else throw 'Hành động không hợp lệ';
}
function view(token) {
  const me = S.players.find((p) => p.token === token);
  const { players, host, ...rest } = S;
  return { ...rest, players: players.map(({ token: _, ...p }) => p), me: me ? me.id : null, isHost: !!host && host.token === token };
}
return { view, action };
};
