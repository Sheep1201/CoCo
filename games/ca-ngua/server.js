// Luật cờ cá ngựa. Phần mạng (phòng, kết nối) do server.js ở thư mục gốc lo.
const crypto = require('crypto');
const CARDS = require('./cards');

module.exports = function createGame(kit) {
const { setTimeout, clearTimeout, isOnline, broadcast } = kit;
const SPEED = Number(process.env.SPEED) || 1; // < 1 để máy đi nhanh khi chạy thử
const PER_ARM = 13;          // số ô đường đua mỗi cánh
const MAX_PLAYERS = 8;
const STYLES = ['chem', 'ban', 'da', 'cung', 'daibac', 'thuong', 'set', 'luudan', 'giam', 'xoay', 'lua', 'thienthach', 'ufo', 'bang', 'rong', 'bua'];
const NAMES = ['Đỏ', 'Xanh dương', 'Vàng', 'Xanh lá', 'Tím', 'Cam', 'Hồng', 'Ngọc'];
const DEFAULTS = { arms: 0, horses: 4, dice: 1, block: true, autoMove: true, fly: false, cards: false, pass: false }; // arms 0 = theo số người

let S;
let timer = null;

function newGame(players = [], settings = DEFAULTS, host = null) {
  clearTimeout(timer);
  S = {
    settings: { ...settings }, players, host, started: false, phase: 'lobby', turn: 0, arms: 4,
    dice: [6], rolls: 0, moves: [], streak: 0, horses: {}, ranking: null, winner: null,
    order: {}, pending: [], anim: 0, cells: [], card: null, shield: {}, frozen: {}, lastStyle: '', log: [], logN: 0, fx: [], fxN: 0, chat: [], gid: crypto.randomInt(1e9),
  };
}
newGame();

const log = (m) => { S.log.push(m); S.logN++; if (S.log.length > 60) S.log.shift(); };
const fx = (e) => { S.fx.push({ ...e, n: ++S.fxN }); if (S.fx.length > 80) S.fx.shift(); };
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
  const seat = freeSeat(n), used = S.players.map((p) => p.nation);
  const nation = used.includes(seat) ? [0, 1, 2, 3, 4, 5, 6, 7].find((i) => !used.includes(i)) : seat;
  S.players.push({ id, seat, nation, name, token, bot, kicked: false });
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
      if (o && (o.p === p || shielded(o))) return;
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
        if (!blocked && !(o && (o.p === p || shielded(o)))) moves.push({ h, to, kind: 'walk', kick: o ? o.p.id : null });
      }
      // Luật bay: đổ được 1, bay tới ô lên chuồng ⌂ gần nhất phía trước của đối thủ / chuồng trống; quân địch đứng ở ô đó bị đá, quân ở giữa đường thì cản
      if (S.settings.fly && dice.includes(1)) {
        const to = (Math.floor((pos + 1) / PER_ARM) + 1) * PER_ARM - 1; // cửa chuồng cách ô xuất quân 13k - 1 ô
        if (to < gate && to - pos > 1) {
          let clear = true;
          for (let i = pos + 1; i < to; i++) if (occupant(cellOf(p.seat, i))) clear = false;
          const o = occupant(cellOf(p.seat, to));
          if (clear && !(o && (o.p === p || shielded(o)))) moves.push({ h, to, kind: 'fly', kick: o ? o.p.id : null });
        }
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

// ---------- Ô thẻ bài ----------
const CARD_STEPS = PER_ARM; // j = 6 cửa chuồng, j = 7 mũi
const hkey = (id, h) => `${id}:${h}`;
const shielded = (o) => !!S.shield[hkey(o.p.id, o.h)];
const maxCards = () => Math.max(3, S.arms);
function spawnCard(extra = false) {
  if (S.cells.length >= maxCards() + (extra ? 4 : 0)) return;
  const free = [];
  for (let c = 0; c < trackLen(); c++) if (c % CARD_STEPS !== 6 && c % CARD_STEPS !== 7 && !S.cells.includes(c) && !occupant(c)) free.push(c);
  if (free.length) S.cells.push(free[crypto.randomInt(free.length)]);
}
// Đi từ -> đến trên đường đua có hợp lệ không (không vượt cửa chuồng, không bị cản, không đè quân mình)
function reachable(p, from, to) {
  if (to < 0 || to > trackLen() - 1 || to === from) return null;
  if (S.settings.block) for (let i = Math.min(from, to) + 1; i < Math.max(from, to); i++) if (occupant(cellOf(p.seat, i))) return null;
  const o = occupant(cellOf(p.seat, to));
  if (o && (o.p === p || shielded(o))) return null;
  return { to, victim: o };
}
// Bộ thẻ nằm trong cards.js. Ở đây chỉ rút thẻ và cung cấp công cụ cho từng thẻ.
function cardTools(p, h) {
  const L = trackLen(), pos = S.horses[p.id][h], here = cellOf(p.seat, pos);
  const onTrack = (q, i) => S.horses[q.id][i] >= 0 && S.horses[q.id][i] < L;
  const all = () => active().flatMap((q) => S.horses[q.id].map((x, i) => ({ p: q, h: i, x })).filter((o) => onTrack(q, o.h)));
  const free = (o) => !S.shield[hkey(o.p.id, o.h)];
  return {
    S, p, h, pos, L, here, all, free,
    rand: (n) => crypto.randomInt(n),
    mineFree: () => all().filter((o) => o.p === p),
    foes: () => all().filter((o) => o.p !== p && free(o)).map((o) => {
      const cell = cellOf(o.p.seat, o.x), gap = (cell - here + L) % L;
      return { ...o, cell, gap, dist: Math.min(gap, L - gap) };
    }),
    at: (id, i) => all().find((o) => o.p.id === id && o.h === i),
    player: (id) => S.players.find((q) => q.id === id),
    cellOf, startCell, occupant, reachable, shielded,
    posAt: (seat, cell) => (cell - startCell(seat) + L * 2) % L, // đổi ô trên bàn thành vị trí của một màu
    who: (o) => `${o.p.name} (ngựa ${o.h + 1})`,
    active,
    capture: (victim, vh) => capture(p, h, victim, vh),
    // đặt quân vào vị trí mới; jump = nhảy thẳng tới, không đi từng bước
    move(q, i, to, jump = true) {
      const from = S.horses[q.id][i];
      S.horses[q.id][i] = to;
      if (jump) { fx({ type: 'jump', by: q.id, h: i }); S.anim = Math.max(S.anim, 1500); }
      else S.anim += Math.abs(to - from) * 170;
    },
    spawn: (n) => { for (let k = 0; k < n; k++) spawnCard(true); },
    shield: (i) => { S.shield[hkey(p.id, i)] = true; },
    freeze: (id) => { S.frozen[id] = true; },
    // báo kết quả cho mọi người (nhật ký + bảng thông báo)
    announce(icon, text) { log(`${icon} ${p.name}: ${text}`); fx({ type: 'cardplay', by: p.id, icon, text }); },
  };
}
function cardOptions(p, h) {
  const g = cardTools(p, h);
  const pool = CARDS.map((card) => { const o = card.offer(g); return o && { ...o, kind: card.id, icon: card.icon, weight: card.weight }; }).filter(Boolean);
  // rút 3 thẻ khác nhau, thẻ có trọng số cao ra nhiều hơn
  const picked = [];
  while (picked.length < 3 && pool.length) {
    let r = crypto.randomInt(pool.reduce((a, c) => a + c.weight, 0));
    const i = pool.findIndex((c) => (r -= c.weight) < 0);
    picked.push(...pool.splice(i, 1));
  }
  return [...picked, { kind: 'skip', icon: '✋', label: 'Bỏ qua' }];
}
function capture(p, h, victim, vh) {
  S.horses[victim.id][vh] = -1;
  let style; do { style = STYLES[crypto.randomInt(STYLES.length)]; } while (style === S.lastStyle);
  S.lastStyle = style; S.anim += 4600;
  fx({ type: 'kick', by: p.id, victim: victim.id, h, vh, style });
  log(`💥 ${p.name} hạ ngựa của ${victim.name}`);
}
function playCard(k) {
  const p = cur(), { h } = S.card, c = S.card.options[k];
  const from = S.horses[p.id][h];
  S.card = null; S.anim = 600;
  const card = CARDS.find((x) => x.id === c.kind);
  if (card) {
    log(`🃏 ${p.name}: ${c.label}`);
    fx({ type: 'cardplay', by: p.id, icon: c.icon, text: c.label });
    const result = card.play(cardTools(p, h), c);
    if (result && result.pick) { // thẻ cần chọn thêm quân và ô đích
      S.card = { h, n: S.fxN, options: [{ kind: 'skip', icon: '✋', label: 'Bỏ qua' }], pick: result.pick };
      S.phase = 'card'; return;
    }
    if (hasWon(p)) return finish(p.id);
    // thẻ đưa ngựa tới một ô thẻ bài khác thì được bốc tiếp
    if (S.horses[p.id][h] !== from && openCard(p, h)) return;
    if (result === 'reroll') { S.phase = 'roll'; S.moves = []; S.streak = Math.max(0, S.streak - 1); return; }
  }
  endMove();
}

// Thẻ cực hiếm: kéo quân đối thủ khỏi ô chiến thắng ra một ô đường bất kỳ còn trống
function dragOut(t, cell) {
  const p = cur(), { horses, cells } = S.card.pick, target = horses[t];
  if (!target || !cells.includes(cell) || occupant(cell)) throw 'Không kéo tới ô này được';
  const q = S.players.find((x) => x.id === target.id);
  S.card = null; S.anim = 2000;
  S.horses[q.id][target.h] = (cell - startCell(q.seat) + trackLen()) % trackLen();
  fx({ type: 'jump', by: q.id, h: target.h });
  const text = `Kéo ngựa ${target.h + 1} của ${q.name} từ ô chiến thắng ra đường!`;
  log(`🪝 ${p.name}: ${text}`); fx({ type: 'cardplay', by: p.id, icon: '🪝', text });
  endMove();
}
// Máy kéo quân leo cao nhất, thả ngay trước mũi một quân của mình (để còn đá), không thì về sát mũi của chủ quân
function botDrag() {
  const p = cur(), { horses, cells } = S.card.pick, owner = S.players.find((x) => x.id === horses[0].id);
  const mineCells = S.horses[p.id].filter((x) => x >= 0 && x < trackLen()).map((x) => cellOf(p.seat, x));
  const ahead = mineCells.flatMap((c) => [3, 2, 4, 1, 5, 6].map((d) => (c + d) % trackLen())).find((c) => cells.includes(c));
  dragOut(0, ahead ?? cells.find((c) => c === startCell(owner.seat)) ?? cells[0]);
}

// ---------- Đổ xúc xắc giành thứ tự đi ----------
const cmpRolls = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (b[i] || 0) - (a[i] || 0); if (d) return d; } return 0; };
function orderTurn() {
  if (!S.pending.length) { // ai bằng điểm nhau thì đổ lại
    const keys = active().map((p) => (S.order[p.id] || []).join(','));
    const tied = active().filter((p, i) => keys.indexOf(keys[i]) !== keys.lastIndexOf(keys[i]));
    if (tied.length) { S.pending = tied.map((p) => p.id); log(`Bằng điểm, đổ lại: ${tied.map((p) => p.name).join(', ')}`); }
  }
  if (S.pending.length) { S.turn = S.players.findIndex((p) => p.id === S.pending[0]); S.phase = 'order'; return; }
  S.players.sort((a, b) => a.kicked - b.kicked || cmpRolls(S.order[a.id] || [], S.order[b.id] || []));
  S.turn = 0; S.phase = 'roll'; S.streak = 0;
  const names = active().map((p, i) => `${i + 1}. ${p.name}`).join(' → ');
  log(`Thứ tự đi: ${names}`);
  fx({ type: 'order', text: names, by: cur().id });
}
function orderRoll() {
  const p = cur();
  S.dice = Array.from({ length: S.settings.dice }, () => 1 + crypto.randomInt(6));
  S.rolls++;
  const sum = S.dice.reduce((a, b) => a + b, 0);
  (S.order[p.id] ||= []).push(sum);
  log(`🎲 ${p.name} đổ giành lượt: ${sum}`);
  S.pending = S.pending.filter((id) => id !== p.id);
  orderTurn();
}

function nextTurn() {
  S.streak = 0; S.moves = []; S.card = null;
  for (;;) {
    do { S.turn = (S.turn + 1) % S.players.length; } while (cur().kicked);
    for (const k of Object.keys(S.shield)) if (k.startsWith(`${cur().id}:`)) delete S.shield[k]; // khiên hết hạn
    if (!S.frozen[cur().id]) break;
    delete S.frozen[cur().id];
    log(`❄️ ${cur().name} bị đóng băng, mất lượt`);
  }
  if (S.settings.cards && crypto.randomInt(100) < 40) spawnCard();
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
  const p = cur(), m = S.moves[k], from = S.horses[p.id][m.h];
  S.anim = m.kind === 'walk' ? (m.to - from) * 170 : 400;
  if (m.kick !== null) { const o = occupant(cellOf(p.seat, m.to)); capture(p, m.h, o.p, o.h); }
  if (m.kind === 'fly') { fx({ type: 'fly', by: p.id, h: m.h }); S.anim = 1500 + (m.kick !== null ? 4600 : 0); log(`🕊️ ${p.name} bay ngựa ${m.h + 1}`); }
  S.horses[p.id][m.h] = m.to;
  if (m.kind === 'exit') log(`🐎 ${p.name} xuất quân`);
  if (m.kind === 'climb') { fx({ type: 'climb', by: p.id, rank: m.to - trackLen() + 1 }); log(`⭐ ${p.name} lên chuồng bậc ${m.to - trackLen() + 1}`); }
  if (hasWon(p)) return finish(p.id);
  if (openCard(p, m.h)) return;
  endMove();
}
// Ngựa đang đứng trên ô thẻ bài thì mở thẻ
function openCard(p, h) {
  const pos = S.horses[p.id][h];
  const at = S.settings.cards && pos >= 0 && pos < trackLen() ? S.cells.indexOf(cellOf(p.seat, pos)) : -1;
  if (at < 0) return false;
  S.cells.splice(at, 1);
  fx({ type: 'card', by: p.id });
  S.card = { h, n: S.fxN, options: cardOptions(p, h) }; S.phase = 'card'; S.moves = [];
  log(`🃏 ${p.name} mở được thẻ bài`);
  return true;
}

// Máy chọn nước: lên chuồng > đá ngựa > xuất quân > đi xa nhất
function botChoice() {
  const weight = (m) => (m.kind === 'climb' ? 4000 : 0) + (m.kick !== null ? 3000 : 0) + (m.kind === 'exit' ? 2000 : 0) + (S.settings.cards && S.cells.includes(cellOf(cur().seat, m.to)) ? 500 : 0) + m.to;
  return S.moves.reduce((best, m, i) => (weight(m) > weight(S.moves[best]) ? i : best), 0);
}
function botCard() {
  const g = cardTools(cur(), S.card.h);
  const val = (c) => { const card = CARDS.find((x) => x.id === c.kind); return card ? card.bot(g, c) : 0; };
  return S.card.options.reduce((b, c, i, all) => (val(c) > val(all[b]) ? i : b), 0);
}
// Hẹn giờ cho máy chơi và những bước tự động
function schedule() {
  clearTimeout(timer);
  if (!S.started || S.phase === 'over') return;
  const p = cur(), gid = S.gid, extra = S.anim; // chờ hoạt cảnh chạy xong
  const later = (ms, fn) => { timer = setTimeout(() => { if (S.gid !== gid) return; S.anim = 0; fn(); schedule(); broadcast(); }, (ms + extra) * SPEED); };
  if (S.phase === 'order' && p.bot) later(1400, orderRoll);
  else if (S.phase === 'roll' && p.bot) later(1600, roll);
  else if (S.phase === 'card' && p.bot) later(2200, () => (S.card.pick ? botDrag() : playCard(botCard())));
  else if (S.phase === 'move') {
    if (!S.moves.length) later(2000, endMove);
    else if (p.bot) later(1600, () => doMove(botChoice()));
    else if (S.settings.autoMove && !S.settings.pass && S.moves.length === 1) later(1600, () => doMove(0));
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
    if (!S.host && m.watch) { S.host = { token, name }; log(`${name} làm chủ phòng (không chơi)`); return; }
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
    case 'hostplay': {
      hostOnly(); lobbyOnly();
      const me = S.players.find((p) => p.token === token && p.name === S.host.name);
      if (m.value && !me) addPlayer(S.host.name, token);
      else if (!m.value && me) { S.players = S.players.filter((p) => p !== me); log(`${me.name} chỉ điều hành, không chơi`); }
      return;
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
    case 'nation': { // chọn nước bất kỳ trong 8 nước, không phụ thuộc số người
      lobbyOnly();
      const p = mine()[0], v = Number(m.nation);
      if (!p || !Number.isInteger(v) || v < 0 || v > 7) throw 'Không chọn được nước này';
      const other = S.players.find((x) => x !== p && x.nation === v);
      if (other && !other.bot) throw `${other.name} đã chọn nước này`;
      if (other) other.nation = p.nation; // máy thì đổi cho người
      p.nation = v; return;
    }
    case 'setting': {
      hostOnly();
      if (m.key === 'fly' || m.key === 'cards' || m.key === 'pass') { // đổi được cả khi đang chơi
        S.settings[m.key] = !!m.value;
        log(`Chủ phòng ${m.value ? 'bật' : 'tắt'} ${{ fly: 'luật bay', cards: 'ô thẻ bài', pass: 'quyền bỏ lượt' }[m.key]}`);
        if (!S.started || S.phase === 'over' || m.key === 'pass') return;
        if (m.key === 'fly') { if (S.phase === 'move') S.moves = legalMoves(cur(), S.dice); }
        else if (m.value) { for (let i = 0; i < S.arms; i++) spawnCard(); }
        else { S.cells = []; S.shield = {}; if (S.phase === 'card') playCard(S.card.options.length - 1); }
        return;
      }
      lobbyOnly();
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
      S.order = {}; S.pending = S.players.map((p) => p.id); S.anim = 0;
      log('Bắt đầu! Mỗi người đổ xúc xắc để giành lượt đi');
      S.cells = []; S.shield = {}; S.frozen = {}; S.card = null;
      if (S.settings.cards) for (let i = 0; i < S.arms; i++) spawnCard();
      orderTurn();
      return;
    }
    case 'pass': // bỏ lượt: không đi quân nào, chuyển luôn sang người sau
      if (!S.settings.pass || !S.started || S.phase !== 'move' || cur().token !== token || m.rolls !== S.rolls || !S.moves.length) throw 'Không bỏ lượt được';
      S.anim = 0; log(`⏭️ ${cur().name} bỏ lượt`); nextTurn(); return;
    case 'card': {
      const k = Number(m.k);
      if (!S.started || S.phase !== 'card' || cur().token !== token || m.rolls !== S.rolls || m.card !== S.card.n || !S.card.options[k]) throw 'Không chọn được thẻ';
      playCard(k); return;
    }
    case 'drag': {
      if (!S.started || S.phase !== 'card' || !S.card.pick || cur().token !== token || m.card !== S.card.n) throw 'Không kéo được';
      S.anim = 0; dragOut(Number(m.t), Number(m.cell)); return;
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
      const ordering = S.phase === 'order';
      S.pending = S.pending.filter((id) => id !== x.id);
      if (active().length === 1) finish(active()[0].id);
      else if (ordering) orderTurn();
      else if (wasTurn) nextTurn();
      else if (S.phase === 'move') S.moves = legalMoves(cur(), S.dice);
      else if (S.phase === 'card') {
        S.card.options = S.card.options.filter((c) => c.target !== x.id);
        if (S.card.pick) {
          S.card.pick.horses = S.card.pick.horses.filter((t) => t.id !== x.id);
          if (!S.card.pick.horses.length) playCard(S.card.options.length - 1);
        }
      }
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
      S.anim = 0;
      if (S.started && S.phase === 'order' && cur().token === token) { orderRoll(); return; }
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

function view(token) {
  return {
    ...S, arms: arms(), seatNames: NAMES, urls: kit.urls(),
    host: S.host && { name: S.host.name },
    isHost: !!S.host && S.host.token === token,
    mine: S.players.filter((p) => p.token === token).map((p) => p.id),
    players: S.players.map(({ token: t, ...p }) => ({ ...p, online: p.bot || isOnline(t) })),
  };
}
return {
  view,
  action(token, m) { act(token, m); if (m.type !== 'chat') schedule(); },
};
};
