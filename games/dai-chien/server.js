// Đại chiến thời đại: máy chủ tính toàn bộ trận đánh, máy khách chỉ vẽ
const crypto = require('crypto');
module.exports = function createGame(kit) {
const LEN = 1200, TOWER = 110, SPAWN = 40;
const MULT = [1, 2.3, 4.8, 10], COST = [1, 2.4, 5.2, 11], INCOME = [6, 11, 20, 36], XP_NEED = [250, 900, 2800];
// cận chiến, đánh xa, hạng nặng
const UNIT = [
  { cost: 15, hp: 60, dmg: 12, range: 24, spd: 44, rate: 1, train: 1.5 },
  { cost: 25, hp: 40, dmg: 9, range: 140, spd: 40, rate: 1.1, train: 2 },
  { cost: 90, hp: 210, dmg: 30, range: 34, spd: 34, rate: 1.4, train: 4 },
];
let S, timer = null, botClock = 0;
const fresh = (seats = [], size = 2, speed = 1, host = null) => ({
  started: false, size, speed, host, seats, winner: null, units: [], shots: [], n: 0, gid: crypto.randomInt(1e9),
  base: [0, 1].map(() => ({ hp: 1500, max: 1500, turrets: [] })),
});
S = fresh();
const dirOf = (t) => (t ? -1 : 1);
const towerX = (t) => (t ? LEN - TOWER : TOWER);
const unitCost = (p, k) => Math.round(UNIT[k].cost * COST[p.age]);
const turretCost = (p) => Math.round(100 * COST[p.age]);
const newSeat = (team, slot, name, token, bot) => ({ team, slot, name, token, bot, gold: 120, xp: 0, age: 0, queue: [], train: 0, cool: 30 });
const seatAt = (team, slot) => S.seats.find((p) => p.team === team && p.slot === slot);
const shot = (s) => { S.shots.push({ ...s, id: ++S.n }); if (S.shots.length > 40) S.shots.shift(); };

function doAct(p, m) {
  const need = (ok, msg) => { if (!ok) throw msg; };
  const b = S.base[p.team];
  if (m.type === 'unit') {
    const k = [0, 1, 2].indexOf(m.kind);
    need(k >= 0, 'Không có lính này'); need(p.queue.length < 5, 'Hàng chờ đầy');
    need(p.gold >= unitCost(p, k), 'Không đủ vàng');
    p.gold -= unitCost(p, k); p.queue.push({ k, age: p.age });
  } else if (m.type === 'turret') {
    need(b.turrets.length < 3, 'Hết chỗ đặt pháo, hãy bán bớt'); need(p.gold >= turretCost(p), 'Không đủ vàng');
    p.gold -= turretCost(p); b.turrets.push({ age: p.age, cd: 0, cost: turretCost(p), owner: p.slot });
  } else if (m.type === 'sell') {
    const i = b.turrets.findIndex((t) => t.owner === p.slot);
    need(i >= 0, 'Bạn chưa có pháo'); p.gold += b.turrets[i].cost / 2; b.turrets.splice(i, 1);
  } else if (m.type === 'evolve') {
    need(p.age < 3, 'Đã ở đời cao nhất'); need(p.xp >= XP_NEED[p.age], 'Chưa đủ kinh nghiệm');
    p.xp -= XP_NEED[p.age]; p.age++; b.max += 500; b.hp += 500;
  } else if (m.type === 'special') {
    need(p.cool <= 0, 'Chiêu đang hồi'); p.cool = 60;
    S.units.forEach((u) => { if (u.team !== p.team) { u.hp -= 45 * MULT[p.age]; u.by = p; } });
    shot({ kind: 'special', team: p.team, age: p.age });
  } else if (m.type === 'gift') {
    const mate = S.seats.find((x) => x.team === p.team && x !== p);
    need(mate, 'Không có đồng đội'); need(p.gold >= 50, 'Cần 50 vàng'); p.gold -= 50; mate.gold += 50;
  } else throw 'Hành động không hợp lệ';
}

function bot(p) {
  const b = S.base[p.team], enemies = S.units.filter((u) => u.team !== p.team);
  const go = (m) => { try { doAct(p, m); } catch {} };
  if (p.age < 3 && p.xp >= XP_NEED[p.age]) go({ type: 'evolve' });
  if (p.cool <= 0 && enemies.length >= 5) go({ type: 'special' });
  if (b.turrets.length < 2 && p.gold > turretCost(p) * 1.4) go({ type: 'turret' });
  const old = b.turrets.find((t) => t.owner === p.slot && t.age < p.age);
  if (old && p.gold > turretCost(p)) go({ type: 'sell' });
  const k = [0, 0, 1, 1, 2][crypto.randomInt(5)];
  if (p.queue.length < 2 && p.gold >= unitCost(p, k)) go({ type: 'unit', kind: k });
}

function hurt(u, dmg, by) { u.hp -= dmg; u.by = by; }
function step(dt) {
  // hiệp phụ: sau 10 phút hai tháp tự mất máu, trận nào cũng có hồi kết
  if ((S.t = (S.t || 0) + dt) > 600) S.base.forEach((b) => { b.hp -= 15 * dt; });
  for (const p of S.seats) {
    p.gold += INCOME[p.age] * dt; p.xp += 3 * (p.age + 1) * dt; p.cool = Math.max(0, p.cool - dt);
    if (p.queue.length) {
      const q = p.queue[0];
      if ((p.train += dt) >= UNIT[q.k].train) {
        p.train = 0; p.queue.shift();
        const hp = UNIT[q.k].hp * MULT[q.age];
        S.units.push({ id: ++S.n, team: p.team, slot: p.slot, k: q.k, age: q.age, x: towerX(p.team) - dirOf(p.team) * SPAWN, hp, max: hp, cd: 0, act: 0 });
      }
    }
  }
  for (const u of S.units) {
    const d = dirOf(u.team), s = UNIT[u.k], dmg = s.dmg * MULT[u.age], owner = seatAt(u.team, u.slot);
    u.cd -= dt;
    let foe = null, best = 1e9;
    for (const e of S.units) if (e.team !== u.team && e.hp > 0) { const g = Math.abs(e.x - u.x); if (g < best) { best = g; foe = e; } }
    const baseGap = Math.abs(towerX(1 - u.team) - u.x) - 30;
    const hitUnit = foe && best <= s.range, hitBase = !hitUnit && baseGap <= s.range;
    u.act = hitUnit || hitBase ? 1 : 0;
    if (u.act) {
      if (u.cd <= 0) {
        u.cd = s.rate;
        if (hitUnit) hurt(foe, dmg, owner); else S.base[1 - u.team].hp -= dmg;
        if (u.k === 1 || (u.k === 2 && u.age >= 2)) shot({ kind: 'u', team: u.team, age: u.age, from: u.x, to: hitUnit ? foe.x : towerX(1 - u.team) });
      }
    } else {
      // không vượt đồng đội đi trước
      const blocked = S.units.some((f) => f !== u && f.team === u.team && (f.x - u.x) * d > 0 && (f.x - u.x) * d < 12 && UNIT[f.k].range <= s.range); // cận chiến được lách qua lính bắn xa
      const enemyClose = foe && best < 22;
      if (!blocked && !enemyClose) u.x += d * s.spd * dt; else u.act = 2;
    }
  }
  S.base.forEach((b, team) => b.turrets.forEach((t) => {
    if ((t.cd -= dt) > 0) return;
    const e = S.units.find((u) => u.team !== team && u.hp > 0 && Math.abs(u.x - towerX(team)) < 270);
    if (!e) return;
    t.cd = 1.2; hurt(e, 11 * MULT[t.age], seatAt(team, t.owner));
    shot({ kind: 't', team, age: t.age, from: towerX(team), to: e.x, slot: b.turrets.indexOf(t) });
  }));
  S.units = S.units.filter((u) => {
    if (u.hp > 0) return true;
    const c = UNIT[u.k].cost * COST[u.age];
    for (const p of S.seats) {
      if (p.team !== u.team) { const mine = p === u.by; p.gold += c * (mine ? 1.1 : .25); p.xp += c * (mine ? 2 : 1); }
      else p.xp += c * .4;
    }
    return false;
  });
  const lost = S.base.findIndex((b) => b.hp <= 0);
  if (lost >= 0) { S.base[lost].hp = 0; S.winner = 1 - lost; }
}

function loop() {
  timer = null;
  if (!S.started || S.winner !== null) return;
  // không còn người nào online thì tạm dừng
  if (S.seats.some((p) => !p.bot && kit.isOnline(p.token)) || (S.host && kit.isOnline(S.host.token))) {
    step(0.1 * S.speed);
    if ((botClock += 0.1 * S.speed) >= 0.8) { botClock = 0; S.seats.filter((p) => p.bot).forEach(bot); }
    kit.broadcast();
  }
  timer = kit.setTimeout(loop, 100);
}

function action(token, m) {
  const me = S.seats.find((p) => p.token === token);
  const isHost = S.host && S.host.token === token;
  if (m.type === 'join') {
    const name = String(m.name || '').trim().slice(0, 14);
    if (!name) throw 'Hãy nhập tên';
    const old = S.seats.find((p) => !p.bot && p.name.toLowerCase() === name.toLowerCase());
    const hostName = S.host && S.host.name.toLowerCase() === name.toLowerCase();
    if (old || hostName) {
      const prev = old ? old.token : S.host.token;
      if (kit.isOnline(prev)) throw 'Tên này đang được dùng';
      if (old) old.token = token;
      if (S.host && S.host.token === prev) S.host.token = token;
      return;
    }
    if (me) throw 'Bạn đã vào phòng';
    if (S.started) throw 'Trận đã bắt đầu, nhập đúng tên cũ để vào lại';
    const free = [[0, 0], [1, 0], [0, 1], [1, 1]].find(([t, s]) => s < S.size && !seatAt(t, s));
    if (!free) throw 'Phòng đã đầy';
    S.seats.push(newSeat(...free, name, token, false));
    if (!S.host) S.host = { token, name };
    return;
  }
  if (!me && !isHost) throw 'Bạn chưa vào phòng';
  if (['speed', 'size', 'start', 'reset'].includes(m.type)) {
    if (!isHost) throw 'Chỉ chủ phòng được làm việc này';
    if (m.type === 'speed') { if ([1, 1.5, 2, 3].includes(m.value)) S.speed = m.value; return; }
    if (m.type === 'reset') { S = fresh(S.seats.filter((p) => !p.bot).map((p) => newSeat(p.team, p.slot, p.name, p.token, false)), S.size, S.speed, S.host); return; }
    if (S.started) throw 'Trận đã bắt đầu';
    if (m.type === 'size') { if (m.value === 1 || m.value === 2) { S.size = m.value; S.seats = S.seats.filter((p) => p.slot < m.value); } return; }
    for (const t of [0, 1]) for (let s = 0; s < S.size; s++) if (!seatAt(t, s)) S.seats.push(newSeat(t, s, `Máy ${t * 2 + s + 1}`, `bot-${crypto.randomInt(1e12)}`, true));
    S.started = true;
    if (!timer) timer = kit.setTimeout(loop, 100);
    return;
  }
  if (!me) throw 'Bạn không tham gia chơi';
  if (m.type === 'sit') {
    const t = m.team === 1 ? 1 : 0, s = m.slot === 1 ? 1 : 0;
    if (S.started || s >= S.size || seatAt(t, s)) throw 'Không ngồi được chỗ này';
    me.team = t; me.slot = s; return;
  }
  if (!S.started || S.winner !== null) throw 'Trận chưa diễn ra';
  doAct(me, m);
}

function view(token) {
  const me = S.seats.find((p) => p.token === token);
  return {
    gid: S.gid, started: S.started, winner: S.winner, size: S.size, speed: S.speed,
    isHost: !!S.host && S.host.token === token,
    seats: S.seats.map((p) => ({ team: p.team, slot: p.slot, name: p.name, bot: p.bot, age: p.age })),
    base: S.base.map((b) => ({ hp: Math.ceil(b.hp), max: b.max, turrets: b.turrets.map((t) => t.age) })),
    units: S.units.map((u) => [u.id, u.team, u.slot, u.k, u.age, Math.round(u.x), Math.max(0, u.hp / u.max), u.act]),
    shots: S.shots.slice(-20),
    me: me && { team: me.team, slot: me.slot, gold: Math.floor(me.gold), xp: Math.floor(me.xp), need: XP_NEED[me.age] || 0, age: me.age,
      queue: me.queue.length, cool: Math.ceil(me.cool), costs: [0, 1, 2].map((k) => unitCost(me, k)), turret: turretCost(me) },
  };
}
return { view, action };
};
