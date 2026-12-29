// Đấu cung người que: máy chủ tính đường bay và sát thương
const crypto = require('crypto');
module.exports = function createGame(kit) {
const STEP = 20, G = 600, DT = 1 / 120;
const SKILLS = ['heal', 'shield', 'run', 'triple', 'bomb', 'power', 'rain', 'tele'];
const INSTANT = ['heal', 'shield', 'run'];
const DMG = { head: 55, body: 30, legs: 18 }; // đầu 2 phát, thân 4 phát, chân 6 phát
const MAX = 8;
const MAPS = {
  hills: (x, p) => 590 + 100 * Math.sin(x / 190 + p) + 55 * Math.sin(x / 83 + p * 2),
  valley: (x, p, w) => 440 + 270 * Math.sin((Math.PI * x) / w) + 45 * Math.sin(x / 110 + p),
  mountain: (x, p) => 700 - 290 * Math.exp(-((((x % 1600) - 800) / 210) ** 2)) + 40 * Math.sin(x / 90 + p),
};
const COLORS = ['#1565c0', '#c62828', '#2e7d32', '#6a1b9a', '#ef6c00', '#00838f', '#ad1457', '#4e342e'];
const rnd = () => crypto.randomInt(1e6) / 1e6;
// Hai đội: 0 = Xanh (bên trái), 1 = Đỏ (bên phải); mỗi người trong đội một sắc độ
const SHADES = [['#1565c0', '#00838f', '#3949ab', '#0277bd', '#00695c', '#283593', '#0097a7'], ['#c62828', '#ef6c00', '#ad1457', '#d84315', '#b71c1c', '#e65100', '#880e4f']];
const CRATES = ['heal', 'heal', 'shield', 'shield', 'skill', 'skill', 'skill', 'heal', 'shield', 'team']; // lặp lại = tỉ lệ rơi
let S;
const fresh = (players = [], host = null, map = 'random', level = 1, squad = 0, count = 3, teams = true) =>
  ({ players, host, map, level, squad, count, teams, crates: [], got: [], turns: 0, nextDrop: 3, side: 0, ptr: [0, 0], seats: [], si: 0, rev: 0, started: false, turn: 0, phase: 'aim', wind: 0, ground: [], shot: null, shots: 0, winner: null, gid: crypto.randomInt(1e9) });
S = fresh();
const ground = (x) => { const i = Math.max(0, Math.min(S.ground.length - 2, Math.floor(x / STEP))), f = Math.max(0, Math.min(1, x / STEP - i)); return S.ground[i] * (1 - f) + S.ground[i + 1] * f; };
const cur = () => S.players[S.turn];
const foe = (a, b) => (S.teams ? a.team !== b.team : a.own !== b.own);
const mate = (a, b) => S.teams && a !== b && a.team === b.team; // đồng đội: tên bay xuyên qua
const crateAt = (x, y) => S.crates.find((c) => Math.abs(x - c.x) <= 22 && y >= ground(c.x) - 44 && y <= ground(c.x) + 4);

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
      if (q.hp <= 0 || (q === p && i < 40) || mate(p, q)) continue;
      const hit = part(q, x, y);
      if (hit) { path.push([Math.round(x), Math.round(y)]); return { path, x, y, hit: q.id, part: hit }; }
    }
    const c = crateAt(x, y);
    if (c) { path.push([Math.round(x), Math.round(y)]); return { path, x, y, hit: null, crate: c.id }; }
    if (x < -100 || x > S.w + 100 || (x >= 0 && x <= S.w && y >= ground(x))) break;
  }
  path.push([Math.round(x), Math.round(y)]);
  return { path, x, y, hit: null };
}

const seatOf = (p) => S.seats.find((q) => q.id === p.own);
function startTurn() {
  S.phase = 'aim'; cur().armed = null; S.wind = Math.round(rnd() * 300 - 150); cur().stamina = 100;
  let dropped = false;
  if (++S.turns >= S.nextDrop && S.crates.length < 3 && (dropped = airdrop())) S.nextDrop = S.turns + 2 + crypto.randomInt(3);
  if (cur().bot) kit.setTimeout(guard(botTurn), dropped ? 3800 : 1200);
}
// Thùng đồ thả dù: thỉnh thoảng rơi xuống, ưu tiên khoảng giữa hai phe
function airdrop() {
  const alive = S.players.filter((p) => p.hp > 0), xs = alive.map((p) => p.x);
  let lo = Math.min(...xs), hi = Math.max(...xs);
  if (rnd() < 0.5) { const q = (hi - lo) / 4; lo += q; hi -= q; }
  for (let i = 0; i < 40; i++) {
    const x = Math.round(Math.max(60, Math.min(S.w - 60, lo - 100 + rnd() * (hi - lo + 200))) / 20) * 20;
    if (alive.some((p) => Math.abs(p.x - x) < 60) || S.crates.some((c) => Math.abs(c.x - x) < 80)) continue;
    S.crates.push({ id: ++S.drops, x, kind: CRATES[crypto.randomInt(CRATES.length)], born: S.turns });
    return true;
  }
  return false;
}
function claim(p, id) {
  const c = S.crates.find((q) => q.id === id);
  if (!c) return;
  S.crates = S.crates.filter((q) => q !== c);
  const heal = (q, n) => { if (q.hp > 0) q.hp = Math.min(100, q.hp + n); };
  let skill = null;
  if (c.kind === 'heal') heal(p, 40);
  else if (c.kind === 'shield') { if (p.hp > 0) p.shield = true; }
  else if (c.kind === 'skill') { skill = SKILLS[crypto.randomInt(SKILLS.length)]; seatOf(p).skills.push(skill); }
  else S.players.filter((q) => !foe(p, q)).forEach((q) => heal(q, 15));
  S.got = [...S.got.slice(-5), { n: ++S.gots, unit: p.id, kind: c.kind, skill, crate: c.id, x: c.x }];
}
const guard = (fn) => { const gid = S.gid; return () => { if (gid !== S.gid || !S.started || S.winner !== null) return; fn(); kit.broadcast(); }; };
// Luân phiên theo người chơi, mỗi người lần lượt dùng từng người que còn sống
function nextTurn() {
  const alive = S.players.filter((p) => p.hp > 0);
  if (new Set(alive.map((p) => (S.teams ? p.team : p.own))).size <= 1) { S.winner = alive[0] ? alive[0].id : -1; return; }
  let seat, team;
  if (S.teams) { // hai đội bắn xen kẽ, trong đội thì xoay vòng từng người
    S.side = 1 - S.side;
    const seats = S.seats.filter((q) => q.team === S.side);
    do { S.ptr[S.side] = (S.ptr[S.side] + 1) % seats.length; seat = seats[S.ptr[S.side]]; team = alive.filter((p) => p.own === seat.id); } while (!team.length);
  } else do { S.si = (S.si + 1) % S.seats.length; seat = S.seats[S.si]; team = alive.filter((p) => p.own === seat.id); } while (!team.length);
  const next = team.find((p) => p.nth > seat.last) || team[0];
  seat.last = next.nth; S.turn = S.players.indexOf(next);
  startTurn();
}
function shoot(p, angle, power) {
  const skill = p.armed, seat = seatOf(p); p.armed = null;
  if (skill) seat.skills.splice(seat.skills.indexOf(skill), 1);
  const main = fly(p, angle, power);
  let list = skill === 'triple' ? [main, fly(p, angle - 0.07, power), fly(p, angle + 0.07, power)] : [main];
  if (skill === 'rain') for (let k = -2; k <= 2; k++) list.push(drop(p, Math.max(10, Math.min(S.w - 10, main.x + k * 45)), main.path.length + Math.abs(k) * 4));
  const total = {};
  const hurt = (id, d) => { const q = S.players[id]; d = Math.round(q.shield ? d / 2 : d); total[id] = (total[id] || 0) + d; return d; };
  let boom = null;
  if (skill === 'bomb') {
    boom = { x: Math.round(main.x), y: Math.round(main.y), r: 100, at: main.path.length };
    S.players.forEach((q) => { const d = Math.hypot(q.x - main.x, ground(q.x) - 40 - main.y); if (q.hp > 0 && d < 130 && !mate(p, q)) hurt(q.id, 55 - d * 0.3); });
  }
  const arrows = list.map((r, i) => {
    let dmg = 0;
    if (r.hit !== null && skill !== 'bomb' && skill !== 'tele' && !(skill === 'rain' && i === 0)) dmg = hurt(r.hit, DMG[r.part] * (skill === 'power' ? 1.6 : skill === 'rain' ? 0.6 : 1));
    return { path: r.path, part: r.part || null, dmg, crate: r.crate || null };
  });
  p.last = { angle, power, end: main.path[main.path.length - 1] };
  S.phase = 'fly';
  S.shot = { n: ++S.shots, skill, arrows, boom };
  const ms = Math.max(...arrows.map((a) => a.path.length)) * 1000 / 30;
  kit.setTimeout(guard(() => {
    for (const [id, d] of Object.entries(total)) { const q = S.players[id]; q.hp = Math.max(0, q.hp - d); q.shield = false; }
    if (boom) {
      S.ground = S.ground.map((y, i) => { const dx = i * STEP - boom.x; if (Math.abs(dx) >= boom.r) return y;
        const deep = boom.y + Math.sqrt(boom.r ** 2 - dx * dx); return Math.round(Math.max(y, Math.min(deep, y + 110, 860))); });
      S.rev++;
    }
    if (skill === 'tele') p.x = Math.max(40, Math.min(S.w - 40, Math.round(main.x)));
    list.forEach((r) => r.crate && claim(p, r.crate)); // bắn trúng thùng = nhặt từ xa
    kit.setTimeout(guard(nextTurn), 1100);
  }), ms);
}
// Mưa tên: tên rơi thẳng từ trời xuống
function drop(p, x, wait) {
  const path = Array(wait).fill([Math.round(x), -900]);
  for (let y = -100; y < 1000; y += 28) {
    path.push([Math.round(x), Math.round(y)]);
    for (const q of S.players) { const hit = q.hp > 0 && !mate(p, q) && part(q, x, y); if (hit) return { path, x, y, hit: q.id, part: hit }; }
    const c = crateAt(x, y);
    if (c) return { path, x, y, hit: null, crate: c.id };
    if (y >= ground(x)) break;
  }
  return { path, x, hit: null };
}
function useSkill(p, k) {
  const seat = seatOf(p), i = seat.skills.indexOf(k);
  if (i < 0) throw 'Bạn không còn skill này';
  if (!INSTANT.includes(k)) { p.armed = p.armed === k ? null : k; return; }
  if (k === 'heal') { if (p.hp >= 100) throw 'Máu đang đầy'; p.hp = Math.min(100, p.hp + 35); }
  else if (k === 'shield') p.shield = true;
  else p.stamina = 220;
  seat.skills.splice(i, 1);
}
// Máy thử nhiều đường bắn, chọn đường gần địch nhất rồi cố ý lệch tay theo độ khó
function botTurn() {
  const p = cur(), foes = S.players.filter((q) => foe(p, q) && q.hp > 0);
  const has = seatOf(p).skills;
  if (p.hp < 60 && has.includes('heal')) useSkill(p, 'heal');
  const extra = has.filter((k) => ['triple', 'bomb', 'power', 'rain'].includes(k));
  if (extra.length && rnd() < 0.45) p.armed = extra[crypto.randomInt(extra.length)];
  if (rnd() < 0.4) { const d = rnd() < 0.5 ? -1 : 1; if (rnd() < 0.4) jump(p, d); for (let i = 0; i < 5; i++) move(p, d); }
  const t = foes.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  // thỉnh thoảng máy bỏ địch để giành thùng đồ
  const box = S.crates.length && rnd() < 0.35 ? [...S.crates].sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0] : null;
  if (box) p.armed = null;
  let best = null;
  for (let a = 5; a <= 175; a += 3) for (let pw = 0.2; pw <= 1; pw += 0.03) {
    const r = fly(p, (a * Math.PI) / 180, pw);
    const score = r.hit !== null && !foe(p, S.players[r.hit]) ? 1e6 : box ? (r.crate === box.id ? -1000 + rnd() * 100 : Math.hypot(r.x - box.x, r.y - (ground(box.x) - 20))) : r.hit === t.id ? -1000 + rnd() * 100 : Math.hypot(r.x - t.x, r.y - (ground(t.x) - 45));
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
  p.x = x; p.stamina -= cost;
  S.crates.filter((c) => Math.abs(c.x - x) < 30).forEach((c) => claim(p, c.id)); // đi/nhảy tới thùng là nhặt
  return true;
}

function action(token, m) {
  const me = S.players.find((p) => p.token === token);
  const isHost = S.host && S.host.token === token;
  const need = (ok, msg = 'Chưa làm được lúc này') => { if (!ok) throw msg; };
  const add = (name, tk, bot) => {
    need(S.players.length < MAX, `Phòng đã đủ ${MAX} người`);
    const id = COLORS.map((_, k) => k).find((i) => !S.players.some((p) => p.id === i));
    const team = S.players.filter((p) => p.team === 0).length > S.players.filter((p) => p.team === 1).length ? 1 : 0; // vào đội ít người hơn
    S.players.push({ id, name, token: tk, bot, team, color: COLORS[id], hp: 100, x: 0, stamina: 100, skills: [] });
  };
  if (m.type === 'join') {
    const name = String(m.name || '').trim().slice(0, 14);
    need(name, 'Hãy nhập tên');
    const old = (S.started ? S.seats : S.players).find((p) => !p.bot && p.name.toLowerCase() === name.toLowerCase());
    if (old) {
      const prev = old.token;
      need(!kit.isOnline(prev), 'Tên này đang được dùng');
      if (S.host && S.host.token === prev) S.host.token = token;
      [...S.players, ...S.seats].forEach((p) => { if (p.token === prev) p.token = token; });
      return;
    }
    need(!me, 'Bạn đã vào phòng'); need(!S.started, 'Trận đã bắt đầu');
    add(name, token, false);
    if (!S.host) S.host = { token };
    return;
  }
  need(me || isHost, 'Bạn chưa vào phòng');
  if (m.type === 'team') {
    need(!S.started);
    const p = S.players.find((q) => q.id === m.value);
    need(p && (isHost || p === me), 'Chỉ đổi được đội của mình');
    p.team = 1 - p.team; return;
  }
  if (['mode', 'addbot', 'kickbot', 'map', 'level', 'squad', 'count', 'start', 'reset', 'skip'].includes(m.type)) {
    need(isHost, 'Chỉ chủ phòng được làm việc này');
    if (m.type === 'reset') { S = fresh(S.started ? S.seats.map((p) => ({ ...p, skills: [...p.picked] })) : S.players, S.host, S.map, S.level, S.squad, S.count, S.teams); return; }
    if (m.type === 'skip') { need(S.started && S.winner === null && S.phase === 'aim' && !cur().bot); nextTurn(); return; }
    need(!S.started);
    if (m.type === 'mode') S.teams = !!m.value;
    else if (m.type === 'addbot') { let k = 1; while (S.players.some((p) => p.name === `Máy ${k}`)) k++; add(`Máy ${k}`, `bot-${crypto.randomInt(1e12)}`, true); }
    else if (m.type === 'kickbot') { const i = S.players.map((p) => p.bot).lastIndexOf(true); if (i >= 0) S.players.splice(i, 1); }
    else if (m.type === 'map') { if (m.value === 'random' || Object.hasOwn(MAPS, m.value)) S.map = m.value; }
    else if (m.type === 'squad') { if ([0, 1, 2, 3, 4].includes(m.value)) S.squad = m.value; }
    else if (m.type === 'count') { if ([3, 5, 8].includes(m.value)) { S.count = m.value; S.players.forEach((p) => p.skills.splice(m.value)); } }
    else if (m.type === 'level') { if ([0, 1, 2].includes(m.value)) S.level = m.value; }
    else {
      need(S.players.length >= 2, 'Cần ít nhất 2 người (thêm máy)');
      const keys = Object.keys(MAPS), shape = MAPS[S.map] || MAPS[keys[crypto.randomInt(keys.length)]], phase = rnd() * 6, seats = S.players, squad = S.squad || (seats.length <= 3 ? 3 : seats.length <= 5 ? 2 : 1);
      const size = [0, 1].map((t) => seats.filter((p) => p.team === t).length);
      need(!S.teams || (size[0] && size[1]), 'Mỗi đội cần ít nhất 1 người');
      // Đội + "Tự động": hai bên bằng số người que dù số người chơi lệch nhau
      const each = Math.max(3, Math.max(...size) * squad), counts = seats.map((p) => squad);
      if (S.teams && !S.squad) { const at = [0, 0]; seats.forEach((p, i) => { const t = p.team, k = at[t]++; counts[i] = Math.floor(each / size[t]) + (k < each % size[t] ? 1 : 0); }); }
      const n = counts.reduce((a, b) => a + b, 0);
      // đông người que thì map rộng ra; chế độ đội giữ hai phe trong tầm bắn của nhau
      const zone = Math.min(900, Math.max(...[0, 1].map((t) => counts.reduce((a, c, i) => a + (seats[i].team === t ? c : 0), 0))) * 110);
      S.w = S.teams ? Math.max(1600, Math.round((2 * zone + 840) / 20) * 20) : Math.min(4800, 1600 + (n - 2) * 320);
      const off = S.teams && shape === MAPS.mountain ? 800 - S.w / 2 : 0; // núi nằm đúng giữa hai đội
      // chưa chọn đủ skill thì bốc ngẫu nhiên cho đủ
      seats.forEach((p) => { const rest = SKILLS.filter((k) => !p.skills.includes(k)); while (p.skills.length < S.count && rest.length) p.skills.push(rest.splice(crypto.randomInt(rest.length), 1)[0]); p.picked = [...p.skills]; p.last = 0; });
      S.seats = seats; S.players = [];
      const shade = [0, 0], colors = seats.map((p) => (S.teams ? SHADES[p.team][shade[p.team]++ % SHADES[p.team].length] : p.color));
      for (let k = 0; k < Math.max(...counts); k++) seats.forEach((p, i) => { if (k >= counts[i]) return; const id = S.players.length; S.players.push({ id, own: p.id, team: p.team, nth: k, name: counts[i] > 1 ? `${p.name} ${k + 1}` : p.name, token: p.token, bot: p.bot, color: colors[i], hp: 100, x: 0, stamina: 100 }); });
      seats.forEach((p) => { p.last = -1; });
      Object.assign(S, { crates: [], got: [], gots: 0, drops: 0, turns: 0, nextDrop: 3 });
      let bump = 0; // gồ ghề ngẫu nhiên, thỉnh thoảng có bậc đá
      S.ground = Array.from({ length: S.w / STEP + 1 }, (_, i) => {
        if (i % 6 === 0) bump = rnd() * 110 - 55;
        return Math.round(Math.max(320, Math.min(780, shape(i * STEP + off, phase, S.w) + bump + rnd() * 16 - 8)));
      });
      const shuffled = [...S.players].sort(() => rnd() - 0.5);
      const line = (list, from, to) => list.forEach((p, i) => { p.x = Math.round((list.length > 1 ? from + (i * (to - from)) / (list.length - 1) : (from + to) / 2) / 20) * 20; p.hp = 100; delete p.last; });
      if (S.teams) { line(shuffled.filter((p) => p.team === 0), 120, 120 + zone); line(shuffled.filter((p) => p.team === 1), S.w - 120 - zone, S.w - 120); }
      else line(shuffled, 160, S.w - 160);
      S.started = true; S.si = crypto.randomInt(seats.length); S.side = crypto.randomInt(2); S.ptr = [-1, -1]; nextTurn();
    }
    return;
  }
  if (m.type === 'pick') {
    need(!S.started && me && SKILLS.includes(m.value));
    const i = me.skills.indexOf(m.value);
    if (i >= 0) me.skills.splice(i, 1); else { need(me.skills.length < S.count, `Chỉ được chọn ${S.count} skill`); me.skills.push(m.value); }
    return;
  }
  need(S.started && S.winner === null && S.phase === 'aim' && cur().token === token, 'Chưa tới lượt bạn');
  const unit = cur();
  if (m.type === 'skill') { useSkill(unit, m.value); return; }
  if (m.type === 'jump') need(jump(unit, m.dir < 0 ? -1 : 1), 'Không nhảy được (thiếu thể lực hoặc vách quá cao)');
  else if (m.type === 'move') need(move(unit, m.dir < 0 ? -1 : 1), 'Hết thể lực hoặc bị chặn');
  else if (m.type === 'shoot') {
    need(Number.isFinite(m.angle) && Number.isFinite(m.power));
    shoot(unit, m.angle, Math.max(0.05, Math.min(1, m.power)));
  } else throw 'Hành động không hợp lệ';
}
function view(token) {
  const turn = S.started && cur(), me = turn && turn.token === token ? turn : S.players.find((p) => p.token === token);
  const seat = S.seats.find((p) => p.token === token);
  const { players, seats, host, ...rest } = S;
  return { ...rest, players: players.map(({ token: _, ...p }) => p), me: me ? me.id : null, mySkills: seat ? seat.skills : [], isHost: !!host && host.token === token };
}
return { view, action };
};
