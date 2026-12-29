// Luật cờ tỷ phú. Phần mạng (phòng, kết nối) do server.js ở thư mục gốc lo.
const crypto = require('crypto');

module.exports = function createGame(kit) {
const { setTimeout, clearTimeout, broadcast } = kit;
const isOnline = (p) => p.token.startsWith('bot-') || kit.isOnline(p.token); // máy luôn online
const CARD_MS = 3000;
const DEFAULTS = { startMoney: 1500, salary: 200, jailFine: 50, autoEnd: 2, auction: false };
const LIMITS = { startMoney: [500, 10000], salary: [0, 1000], jailFine: [0, 500], autoEnd: [0, 10] };
const COLORS = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00897b', '#d81b60', '#6d4c41'];
const ICONS = ['🛵', '⛵', '🐃', '🛺', '🐉', '🚲', '🐯', '🐱', '🐶', '🦁', '🚗', '🚀', '👑', '🌸', '🍜', '👒'];

// Từ 1000tr trở lên đọc thành tỷ: 1240 -> "1 tỷ 240tr"
const money = (n) => {
  const a = Math.abs(n), ty = Math.floor(a / 1000), tr = a % 1000;
  return (n < 0 ? '-' : '') + (ty ? `${ty} tỷ${tr ? ` ${tr}tr` : ''}` : `${tr}tr`);
};

// ---------- Bàn cờ ----------
const P = (name, group, price, house, rent, lat, lon) => ({ type: 'street', name, group, price, house, rent, lat, lon });
const R = (name, lat, lon) => ({ type: 'station', name, price: 200, lat, lon });
const U = (name) => ({ type: 'utility', name, price: 150 });
const X = (type, name, amount) => ({ type, name, amount });
const BOARD = [
  X('go', 'Xuất phát'),
  P('Hà Giang', 0, 60, 50, [2, 10, 30, 90, 160, 250], 22.8, 105.0),
  X('chest', 'Khí vận'),
  P('Cao Bằng', 0, 60, 50, [4, 20, 60, 180, 320, 450], 22.65, 106.25),
  P('Điện Biên', 0, 80, 50, [4, 20, 60, 180, 320, 450], 21.4, 103.0),
  X('tax', 'Thuế thu nhập', 200),
  R('Ga Hà Nội', 21.3, 105.4),
  P('Lạng Sơn', 1, 100, 50, [6, 30, 90, 270, 400, 550], 21.85, 106.75),
  X('chance', 'Cơ hội'),
  P('Sa Pa', 1, 100, 50, [6, 30, 90, 270, 400, 550], 22.3, 103.85),
  P('Hải Phòng', 1, 120, 50, [8, 40, 100, 300, 450, 600], 20.85, 106.68),
  P('Hạ Long', 1, 120, 50, [8, 40, 100, 300, 450, 600], 20.95, 107.05),
  P('Ninh Bình', 2, 140, 100, [10, 50, 150, 450, 625, 750], 20.25, 105.95),
  U('Điện lực'),
  P('Thanh Hóa', 2, 140, 100, [10, 50, 150, 450, 625, 750], 19.8, 105.75),
  P('Vinh', 2, 160, 100, [12, 60, 180, 500, 700, 900], 18.7, 105.65),
  X('jail', 'Nhà tù'),
  R('Ga Vinh', 19.1, 104.8),
  P('Phong Nha', 3, 180, 100, [14, 70, 200, 550, 750, 950], 17.55, 106.3),
  X('chest', 'Khí vận'),
  P('Quảng Trị', 3, 180, 100, [14, 70, 200, 550, 750, 950], 16.8, 107.0),
  P('Huế', 3, 180, 100, [14, 70, 200, 550, 750, 950], 16.45, 107.55),
  U('Viễn thông'),
  P('Hội An', 3, 200, 100, [16, 80, 220, 600, 800, 1000], 15.75, 108.35),
  X('parking', 'Bãi đỗ xe'),
  P('Đà Nẵng', 4, 220, 150, [18, 90, 250, 700, 875, 1050], 16.15, 108.2),
  X('chance', 'Cơ hội'),
  P('Quy Nhơn', 4, 220, 150, [18, 90, 250, 700, 875, 1050], 13.8, 109.2),
  P('Pleiku', 4, 240, 150, [20, 100, 300, 750, 925, 1100], 13.98, 108.0),
  P('Buôn Ma Thuột', 4, 240, 150, [20, 100, 300, 750, 925, 1100], 12.7, 108.05),
  R('Ga Đà Nẵng', 15.5, 107.7),
  P('Đà Lạt', 5, 260, 150, [22, 110, 330, 800, 975, 1150], 11.95, 108.45),
  X('chest', 'Khí vận'),
  P('Nha Trang', 5, 260, 150, [22, 110, 330, 800, 975, 1150], 12.25, 109.15),
  U('Cấp nước'),
  P('Phan Thiết', 5, 280, 150, [24, 120, 360, 850, 1025, 1200], 10.95, 108.1),
  X('chance', 'Cơ hội'),
  P('Vũng Tàu', 6, 300, 200, [26, 130, 390, 900, 1100, 1275], 10.4, 107.15),
  P('Cần Thơ', 6, 300, 200, [26, 130, 390, 900, 1100, 1275], 10.05, 105.75),
  P('Cà Mau', 6, 320, 200, [28, 150, 450, 1000, 1200, 1400], 9.18, 105.15),
  X('gotojail', 'Vào tù'),
  X('chest', 'Khí vận'),
  P('Phú Quốc', 6, 320, 200, [28, 150, 450, 1000, 1200, 1400], 10.2, 104.0),
  R('Ga Sài Gòn', 11.3, 106.3),
  X('chance', 'Cơ hội'),
  P('Hà Nội', 7, 350, 200, [35, 175, 500, 1100, 1300, 1500], 21.03, 105.85),
  X('tax', 'Thuế xa xỉ', 100),
  P('TP. Hồ Chí Minh', 7, 400, 200, [50, 200, 600, 1400, 1700, 2000], 10.8, 106.65),
];

// ---------- Thẻ bài: [nội dung, hành động, giá trị] ----------
const CARDS = {
  chance: [
    ['Đi thẳng đến Xuất phát, nhận lương', 'goto', 'Xuất phát'],
    ['Du lịch Đà Nẵng', 'goto', 'Đà Nẵng'],
    ['Bay vào TP. Hồ Chí Minh công tác', 'goto', 'TP. Hồ Chí Minh'],
    ['Về quê ở Vinh', 'goto', 'Vinh'],
    ['Đến ga gần nhất phía trước', 'station'],
    ['Đi lùi 3 ô', 'back', 3],
    ['Vượt đèn đỏ! Vào tù', 'jail'],
    ['Trúng vé số, nhận 150tr', 'money', 150],
    ['Bị phạt không đội mũ bảo hiểm, nộp 15tr', 'money', -15],
    ['Sửa chữa nhà cửa: 25tr mỗi nhà, 100tr mỗi khách sạn', 'repair'],
    ['Thẻ ra tù miễn phí', 'jailcard'],
    ['Khao cả làng: trả mỗi người 50tr', 'payeach', 50],
    ['Săn mây Đà Lạt', 'goto', 'Đà Lạt'],
    ['Dự hội nghị ở Hà Nội', 'goto', 'Hà Nội'],
    ['Nghỉ dưỡng Phú Quốc', 'goto', 'Phú Quốc'],
    ['Ra Ga Hà Nội đón người thân', 'goto', 'Ga Hà Nội'],
    ['Đường thông hè thoáng: đi tới 3 ô', 'forward', 3],
    ['Quên ví, quay lại 2 ô', 'back', 2],
    ['Đến ô điện nước / viễn thông gần nhất phía trước', 'utility'],
    ['Lái xe mỏi quá, ghé Bãi đỗ xe nghỉ', 'goto', 'Bãi đỗ xe'],
    ['Bán được mảnh vườn ở quê, nhận 200tr', 'money', 200],
    ['Đầu tư chứng khoán thua lỗ, nộp 120tr', 'money', -120],
    ['Video của bạn lên xu hướng, nhận 80tr', 'money', 80],
    ['Bị phạt vượt quá tốc độ, nộp 40tr', 'money', -40],
    ['Trúng thầu dự án: mỗi người góp vốn 30tr cho bạn', 'collecteach', 30],
    ['Thua kèo bóng đá, trả mỗi người 20tr', 'payeach', 20],
  ],
  chest: [
    ['Lì xì Tết: mỗi người mừng bạn 20tr', 'collecteach', 20],
    ['Ngân hàng tính nhầm, bạn được 200tr', 'money', 200],
    ['Tiền khám bệnh, nộp 50tr', 'money', -50],
    ['Bán quán phở lãi to, nhận 100tr', 'money', 100],
    ['Đóng học phí, nộp 100tr', 'money', -100],
    ['Được thưởng Tết 100tr', 'money', 100],
    ['Hoàn thuế, nhận 20tr', 'money', 20],
    ['Đám cưới bạn thân, mừng 50tr', 'money', -50],
    ['Thắng giải nấu ăn, nhận 25tr', 'money', 25],
    ['Gây rối trật tự! Vào tù', 'jail'],
    ['Thẻ ra tù miễn phí', 'jailcard'],
    ['Về Xuất phát', 'goto', 'Xuất phát'],
    ['Lễ hội pháo hoa: đến Đà Nẵng', 'goto', 'Đà Nẵng'],
    ['Festival Huế mời bạn tham dự', 'goto', 'Huế'],
    ['Đi biển Nha Trang cùng cơ quan', 'goto', 'Nha Trang'],
    ['Du thuyền trên vịnh Hạ Long', 'goto', 'Hạ Long'],
    ['Được bạn chở đi nhờ: tiến 2 ô', 'forward', 2],
    ['Tắc đường, lùi 3 ô', 'back', 3],
    ['Bán cà phê sữa đá đắt khách, nhận 60tr', 'money', 60],
    ['Được mùa lúa, nhận 150tr', 'money', 150],
    ['Nhận kiều hối, nhận 120tr', 'money', 120],
    ['Xe máy hỏng, sửa hết 30tr', 'money', -30],
    ['Đóng tiền điện nước, nộp 40tr', 'money', -40],
    ['Ủng hộ đồng bào vùng lũ 60tr', 'money', -60],
    ['Sinh nhật bạn: mỗi người tặng 30tr', 'collecteach', 30],
    ['Mời cả bàn trà sữa: trả mỗi người 10tr', 'payeach', 10],
    ['Bảo dưỡng nhà: 40tr mỗi nhà, 115tr mỗi khách sạn', 'repair', [40, 115]],
    ['Nhặt được thẻ ra tù miễn phí', 'jailcard'],
  ],
};

const SIZE = BOARD.length;
const JAIL = BOARD.findIndex((t) => t.type === 'jail');
const STATIONS = BOARD.map((t, i) => (t.type === 'station' ? i : -1)).filter((i) => i >= 0);

// ---------- Trạng thái ----------
let S, decks;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function newGame(players = [], settings = { ...DEFAULTS }) {
  S = {
    started: false, settings, players, turn: 0, phase: 'roll', dice: [1, 1], rolls: 0, doubles: 0,
    props: {}, auction: null, host: null, pendingCard: null, debts: [], pendingMove: null, trade: null,
    order: null, winReason: '', warn: {}, log: [], logN: 0, fx: [], fxN: 0, gid: crypto.randomInt(1e9), chat: [], winner: null, card: null, ranking: null, outN: 0,
  };
  decks = { chance: shuffle([...CARDS.chance]), chest: shuffle([...CARDS.chest]) };
}
newGame();

const log = (m) => { S.log.push(m); S.logN++; if (S.log.length > 80) S.log.shift(); };
// Sự kiện để máy khách diễn hoạt: tiền bay, vào tù. Ngân hàng là null.
const fx = (e) => { S.fx.push({ ...e, n: ++S.fxN }); if (S.fx.length > 40) S.fx.shift(); };
function pay(from, to, amount) {
  if (amount <= 0) return;
  if (from) from.money -= amount;
  if (to) to.money += amount;
  fx({ kind: 'money', from: from ? from.id : null, to: to ? to.id : null, amount });
}
const cur = () => S.players[S.turn];
const byId = (id) => S.players.find((p) => p.id === id);
const alive = () => S.players.filter((p) => !p.bankrupt);
const owned = (id) => Object.keys(S.props).map(Number).filter((i) => S.props[i].owner === id);

function rentOf(i, diceSum) {
  const t = BOARD[i], o = S.props[i];
  if (!o || o.mortgaged) return 0;
  const sameType = owned(o.owner).filter((k) => BOARD[k].type === t.type).length;
  if (t.type === 'station') return 25 * 2 ** (sameType - 1);
  if (t.type === 'utility') return diceSum * [4, 10, 20][sameType - 1];
  return Math.round(t.rent[o.level] * (1 + 0.25 * (o.boost || 0))); // Bãi đỗ xe: +25% mỗi lần
}
const boostable = (id) => owned(id).filter((i) => BOARD[i].type === 'street' && (S.props[i].boost || 0) < 2);

// Trả tiền; nếu thiếu thì ghi nợ để người chơi bán nhà / thế chấp
function charge(p, amount, to, reason) {
  if (amount <= 0 || p.bankrupt) return;
  if (p.money >= amount && !S.debts.some((d) => d.from === p.id)) {
    pay(p, to === null ? null : byId(to), amount);
    log(`${p.name} trả ${money(amount)} ${reason}`);
  } else {
    S.debts.push({ from: p.id, to, amount, reason });
    log(`${p.name} đang nợ ${money(amount)} ${reason}`);
  }
}

function sendToJail(p) {
  p.pos = JAIL; p.jail = 1; S.doubles = 0; S.phase = 'end';
  fx({ kind: 'jail', who: p.id });
  log(`🚔 ${p.name} bị vào tù`);
}

function moveTo(p, pos, passGo = true) {
  if (passGo && pos <= p.pos) { pay(null, p, S.settings.salary); log(`${p.name} qua Xuất phát, nhận ${money(S.settings.salary)}`); }
  p.pos = pos;
}

function land(p, diceSum) {
  const i = p.pos, t = BOARD[i];
  S.phase = 'end';
  log(`${p.name} đến ${t.name}`);
  if (['street', 'station', 'utility'].includes(t.type)) {
    const o = S.props[i];
    if (!o) S.phase = 'buy';
    else if (o.owner === p.id) {
      // Quay lại đất của mình thì được xây thêm 1 nhà (không cần đủ nhóm màu)
      if (t.type === 'street' && !o.mortgaged && o.level < 5) S.phase = 'build';
    } else {
      const rent = rentOf(i, diceSum);
      if (rent) charge(p, rent, o.owner, `tiền thuê ${t.name} cho ${byId(o.owner).name}`);
    }
  } else if (t.type === 'parking') { if (boostable(p.id).length) S.phase = 'boost'; }
  else if (t.type === 'tax') charge(p, t.amount, null, t.name);
  else if (t.type === 'gotojail') sendToJail(p);
  else if (t.type === 'chance' || t.type === 'chest') drawCard(p, t.type, diceSum);
}

function drawCard(p, kind, diceSum) {
  const card = decks[kind].shift();
  decks[kind].push(card);
  const [text, act, v] = card;
  S.card = { title: kind === 'chance' ? 'Cơ hội' : 'Khí vận', text, who: p.name, n: (S.card ? S.card.n : 0) + 1 };
  log(`🃏 ${p.name}: ${text}`);
  S.phase = 'card';
  const pending = S.pendingCard = { pid: p.id, act, v, diceSum };
  const gid = S.gid;
  // chờ máy khách chạy xúc xắc, đi quân rồi cho xem thẻ đủ 3 giây
  setTimeout(() => {
    if (S.gid !== gid || S.pendingCard !== pending) return;
    S.pendingCard = null; S.phase = 'end';
    applyCard(p, pending); checkWin(); schedule(); broadcast();
  }, CARD_MS + 1000 + diceSum * 150);
}

function applyCard(p, { act, v, diceSum }) {
  const others = alive().filter((x) => x !== p);
  if (act === 'money') { if (v > 0) pay(null, p, v); else charge(p, -v, null, '(thẻ bài)'); }
  else if (act === 'goto') { moveTo(p, BOARD.findIndex((t) => t.name === v)); land(p, diceSum); }
  else if (act === 'back') { moveTo(p, (p.pos - v + SIZE) % SIZE, false); land(p, diceSum); }
  else if (act === 'forward') { moveTo(p, (p.pos + v) % SIZE); land(p, diceSum); }
  else if (act === 'utility') {
    const list = BOARD.map((t, i) => (t.type === 'utility' ? i : -1)).filter((i) => i >= 0);
    moveTo(p, list.find((i) => i > p.pos) ?? list[0]); land(p, diceSum);
  }
  else if (act === 'station') { moveTo(p, STATIONS.find((s) => s > p.pos) ?? STATIONS[0]); land(p, diceSum); }
  else if (act === 'jail') sendToJail(p);
  else if (act === 'jailcard') p.jailCards++;
  else if (act === 'payeach') others.forEach((x) => charge(p, v, x.id, `cho ${x.name}`));
  else if (act === 'collecteach') others.forEach((x) => charge(x, v, p.id, `mừng ${p.name}`));
  else if (act === 'repair') {
    const [house, hotel] = v || [25, 100];
    const total = owned(p.id).reduce((n, i) => n + (S.props[i].level === 5 ? hotel : house * S.props[i].level), 0);
    charge(p, total, null, 'sửa nhà');
  }
}

function roll(p) {
  const d = [1 + crypto.randomInt(6), 1 + crypto.randomInt(6)];
  const sum = d[0] + d[1], dbl = d[0] === d[1];
  S.dice = d;
  S.rolls++;
  log(`🎲 ${p.name} đổ ${d[0]} + ${d[1]}`);
  if (p.jail) {
    if (dbl) { p.jail = 0; log(`${p.name} đổ đôi, ra tù`); }
    else if (p.jail < 3) { p.jail++; S.phase = 'end'; return; }
    else {
      p.jail = 0;
      charge(p, S.settings.jailFine, null, 'tiền ra tù');
      if (S.debts.length) { S.pendingMove = sum; S.phase = 'end'; return; }
    }
    S.doubles = 0; // ra tù thì không được đổ thêm
  } else if (dbl) {
    if (++S.doubles === 3) { sendToJail(p); return; }
  } else S.doubles = 0;
  moveTo(p, (p.pos + sum) % SIZE);
  land(p, sum);
}

// Đổ xúc xắc giành lượt: cao điểm đi trước, ai bằng điểm thì đổ lại với nhau
function rollOrder(p) {
  const d = [1 + crypto.randomInt(6), 1 + crypto.randomInt(6)];
  S.dice = d; S.rolls++;
  S.order.scores[p.id].push(d[0] + d[1]);
  S.order.pending = S.order.pending.filter((id) => id !== p.id);
  log(`🎲 ${p.name} giành lượt: ${d[0] + d[1]} điểm`);
  resolveOrder();
}
function resolveOrder() {
  const o = S.order;
  if (o.pending.length) return;
  const key = (p) => o.scores[p.id].join();
  const tied = alive().filter((p) => alive().some((q) => q !== p && key(q) === key(p)));
  if (tied.length) {
    o.pending = tied.map((p) => p.id);
    log(`Bằng điểm! ${tied.map((p) => p.name).join(', ')} đổ lại`);
    return;
  }
  const cmp = (a, b) => {
    if (a.bankrupt || b.bankrupt) return a.bankrupt - b.bankrupt;
    const x = o.scores[a.id], y = o.scores[b.id];
    for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return y[i] - x[i];
    return 0;
  };
  S.players.sort(cmp);
  S.turn = 0; S.phase = 'roll'; S.order = null;
  log(`Thứ tự đi: ${alive().map((p) => p.name).join(' → ')}`);
}

// Luật thắng ngay (ga + điện / nước / viễn thông): 4 ga, hoặc 3 ga + 2 tiện ích, hoặc 2 ga + 3 tiện ích
const WIN_SETS = [[4, 0], [3, 2], [2, 3]];
const countType = (id, type) => owned(id).filter((i) => BOARD[i].type === type).length;
// Còn thiếu đúng 1 ô là thắng: thiếu loại nào
function oneShort(id) {
  const have = [countType(id, 'station'), countType(id, 'utility')];
  const short = WIN_SETS.map(([g, t]) => [Math.max(0, g - have[0]), Math.max(0, t - have[1])]).filter(([g, t]) => g + t === 1);
  return [short.some(([g]) => g) && '1 ga', short.some(([, t]) => t) && '1 ô điện nước viễn thông'].filter(Boolean).join(' hoặc ');
}
function checkWarn() {
  for (const p of S.players) {
    const need = p.bankrupt ? '' : oneShort(p.id);
    if (need && S.warn[p.id] !== need) {
      fx({ kind: 'warn', who: p.id, need });
      log(`⚠️ Cảnh báo: ${p.name} chỉ còn thiếu ${need} là thắng!`);
    }
    if (need) S.warn[p.id] = need; else delete S.warn[p.id];
  }
}
function checkWin() {
  if (!S.started || S.phase === 'over') return;
  for (const w of alive()) {
    const ga = countType(w.id, 'station'), ti = countType(w.id, 'utility');
    if (WIN_SETS.some(([g, t]) => ga >= g && ti >= t)) return finish(w.id, `${w.name} thắng với ${ga} ga và ${ti} ô điện nước viễn thông`);
  }
  checkWarn();
}

function nextTurn() {
  S.doubles = 0;
  do S.turn = (S.turn + 1) % S.players.length; while (cur().bankrupt);
  S.phase = 'roll';
  log(`— Lượt của ${cur().name} —`);
}

function startAuction(i) {
  S.auction = { tile: i, start: 0, bid: 0, leader: null, passed: [] };
  S.phase = 'auction';
  log(`🔨 Đấu giá ${BOARD[i].name}`);
}
const itemName = (a) => (a.card ? 'thẻ ra tù' : BOARD[a.tile].name);
function sellAuction() {
  const a = S.auction, w = byId(a.leader);
  const seller = a.seller === undefined ? null : byId(a.seller);
  pay(w, seller, a.bid);
  if (a.card) { seller.jailCards--; w.jailCards++; }
  else if (seller) S.props[a.tile].owner = w.id;
  else S.props[a.tile] = { owner: w.id, level: 0, mortgaged: false };
  log(`${w.name} thắng đấu giá ${itemName(a)} với ${money(a.bid)}`);
  closeAuction();
}
function closeAuction() {
  // đấu giá đất của ngân hàng thì xong lượt đi; đấu giá giữa người chơi thì giữ nguyên lượt
  if (S.auction.seller === undefined) S.phase = 'end';
  S.auction = null;
}
function checkAuction() {
  const a = S.auction;
  if (!a) return;
  const left = alive().filter((p) => p.id !== a.seller && !a.passed.includes(p.id));
  if (a.leader !== null && left.every((p) => p.id === a.leader)) sellAuction();
  else if (left.length === 0) { log(`Không ai mua ${itemName(a)}`); closeAuction(); }
}

// Tổng tài sản = tiền mặt + đất (thế chấp chỉ tính nửa giá) + nhà theo giá xây - nợ + khoản người khác nợ mình
function assets(p) {
  const lands = owned(p.id);
  const cash = p.money;
  const land = lands.reduce((n, i) => n + (S.props[i].mortgaged ? BOARD[i].price / 2 : BOARD[i].price), 0);
  const house = lands.reduce((n, i) => n + S.props[i].level * (BOARD[i].house || 0), 0);
  const debt = S.debts.reduce((n, d) => n + (d.from === p.id ? d.amount : 0) - (d.to === p.id ? d.amount : 0), 0);
  return { cash, land, house, debt, total: cash + land + house - debt };
}
function finish(winner = null, reason = '') {
  const list = S.players.map((p) => ({ id: p.id, name: p.name, icon: p.icon, color: p.color, kicked: !!p.kicked, bankrupt: p.bankrupt, out: p.out || 0, ...assets(p) }));
  // người phá sản luôn đứng sau, ai phá sản muộn hơn thì xếp trên
  const cmp = (a, b) => (b.id === winner) - (a.id === winner) || a.bankrupt - b.bankrupt || (a.bankrupt ? b.out - a.out : b.total - a.total);
  list.sort(cmp);
  list.forEach((r, i) => { r.rank = i && cmp(list[i - 1], r) === 0 ? list[i - 1].rank : i + 1; });
  S.ranking = list; S.winner = list[0].id; S.phase = 'over'; S.winReason = reason; S.order = null;
  S.debts = []; S.auction = null; S.trade = null; S.pendingCard = null; S.pendingMove = null;
  if (reason) log(`⭐ ${reason}`);
  log(`🏆 ${list.filter((r) => r.rank === 1).map((r) => r.name).join(', ')} chiến thắng!`);
}

function bankrupt(p, to) {
  const creditor = to === null || to === undefined ? null : byId(to);
  if (S.auction && S.auction.seller === p.id) S.auction = null;
  if (S.pendingCard && S.pendingCard.pid === p.id) S.pendingCard = null;
  // Bán hết cho ngân hàng (đất và nhà tính đủ giá; ô đã thế chấp chỉ còn nửa giá), rồi trả tiền mặt cho chủ nợ
  let sold = 0;
  for (const i of owned(p.id)) {
    const o = S.props[i], t = BOARD[i];
    sold += (o.mortgaged ? t.price / 2 : t.price) + o.level * (t.house || 0); // thế chấp: đã lấy nửa giá, còn lại nửa
    delete S.props[i];
  }
  pay(null, p, sold);
  if (sold) log(`${p.name} bán hết tài sản cho ngân hàng, thu ${money(sold)}`);
  if (creditor && p.money > 0) log(`${creditor.name} nhận ${money(p.money)} tiền mặt từ ${p.name}`);
  pay(p, creditor, p.money);
  const wasTurn = S.phase !== 'order' && cur() === p;
  p.money = 0; p.jailCards = 0; p.bankrupt = true; p.out = ++S.outN;
  log(`💥 ${p.name} đã phá sản`);
  S.debts = S.debts.filter((d) => d.from !== p.id);
  S.debts.forEach((d) => { if (d.to === p.id) d.to = null; });
  if (S.trade && (S.trade.from === p.id || S.trade.to === p.id)) S.trade = null;
  if (S.auction) {
    S.auction.passed.push(p.id);
    if (S.auction.leader === p.id) { S.auction.leader = null; S.auction.bid = S.auction.start; S.auction.passed = [p.id]; }
  }
  if (alive().length === 1) {
    finish();
    return;
  }
  if (S.phase === 'order') {
    S.order.pending = S.order.pending.filter((id) => id !== p.id);
    resolveOrder();
  }
  if (wasTurn) {
    S.pendingMove = null;
    if (S.auction && S.auction.seller === undefined) S.auction = null;
    nextTurn();
  }
  checkAuction();
}

// ---------- Nhà, thế chấp, giao dịch ----------
function property(p, type, i) {
  const t = BOARD[i], o = S.props[i];
  if (!o || o.owner !== p.id) throw 'Đây không phải đất của bạn';
  const inDebt = S.debts.some((d) => d.from === p.id);
  if (type === 'build') {
    if (inDebt) throw 'Trả nợ trước khi xây';
    if (cur() !== p || S.phase !== 'build' || p.pos !== i) throw 'Chỉ xây được khi vừa đi vào đất của mình';
    if (o.mortgaged) throw 'Đất đang thế chấp';
    if (p.money < t.house) throw 'Không đủ tiền';
    pay(p, null, t.house); o.level++; S.phase = 'end';
    log(`🏠 ${p.name} xây ${o.level === 5 ? 'khách sạn' : 'nhà'} ở ${t.name} (${money(t.house)})`);
  } else if (type === 'sell') {
    if (!o.level) throw 'Không có nhà để bán';
    o.level--; pay(null, p, t.house / 2);
    log(`${p.name} bán nhà ở ${t.name}`);
  } else if (type === 'mortgage') {
    if (o.mortgaged) throw 'Đã thế chấp rồi';
    if (o.level) throw 'Phải bán hết nhà ở ô này trước';
    o.mortgaged = true; pay(null, p, t.price / 2);
    log(`${p.name} thế chấp ${t.name}`);
  } else {
    if (!o.mortgaged) throw 'Chưa thế chấp';
    if (inDebt) throw 'Trả nợ trước';
    const cost = Math.ceil((t.price / 2) * 1.1);
    if (p.money < cost) throw 'Không đủ tiền';
    o.mortgaged = false; pay(p, null, cost);
    log(`${p.name} chuộc ${t.name}`);
  }
}

function tradeValid(tr) {
  const a = byId(tr.from), b = byId(tr.to);
  if (!a || !b || a === b || a.bankrupt || b.bankrupt) return false;
  const okProps = (list, id) => list.every((i) => S.props[i] && S.props[i].owner === id && !S.props[i].level);
  return okProps(tr.give, a.id) && okProps(tr.take, b.id) && a.money >= tr.giveMoney && b.money >= tr.takeMoney &&
    a.jailCards >= tr.giveCards && b.jailCards >= tr.takeCards;
}

// ---------- Xử lý hành động ----------
const int = (v, max = 1e6) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);

function act(token, m) {
  const isHost = () => S.host !== null && S.host.token === token;
  const addPlayer = (name, tk, bot = false) => {
    if (S.players.length >= 6) throw 'Phòng đã đủ 6 người';
    const id = S.players.length ? Math.max(...S.players.map((p) => p.id)) + 1 : 0;
    const color = COLORS.find((c) => !S.players.some((p) => p.color === c));
    const icon = ICONS.find((c) => !S.players.some((p) => p.icon === c));
    S.players.push({ id, token: tk, name, color, icon, money: S.settings.startMoney, pos: 0, jail: 0, jailCards: 0, bankrupt: false, bot });
  };
  if (m.type === 'join') {
    const name = clean(m.name, 16);
    if (!name) throw 'Hãy nhập tên';
    const same = S.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same) {
      if (same.bot) throw 'Tên này là của máy';
      if (same.kicked) throw 'Bạn đã bị chủ phòng loại khỏi ván này';
      if (isOnline(same)) throw 'Tên này đang được dùng';
      if (S.host && S.host.token === same.token) S.host.token = token;
      same.token = token; return; // vào lại ghế cũ
    }
    if (S.host && S.host.name.toLowerCase() === name.toLowerCase()) {
      if (isOnline(S.host)) throw 'Tên này đang được dùng';
      S.host.token = token; return; // chủ phòng không chơi vào lại
    }
    if (S.started) throw 'Ván đã bắt đầu. Nhập đúng tên cũ để vào lại.';
    if (isHost() || S.players.some((p) => p.token === token)) throw 'Bạn đã vào phòng';
    addPlayer(name, token);
    if (!S.host) S.host = { token, name };
    log(`${name} vào phòng`);
    return;
  }
  const p = S.players.find((x) => x.token === token);
  if (!p && !isHost()) throw 'Bạn chưa vào phòng';

  if (m.type === 'chat') {
    const text = clean(m.text, 200);
    const who = p || { name: `${S.host.name} (chủ phòng)`, color: '#14233b' };
    if (text) { S.chat.push({ name: who.name, color: who.color, text }); if (S.chat.length > 50) S.chat.shift(); }
    return;
  }
  if (m.type === 'addbot') {
    if (!isHost() || S.started) throw 'Chỉ chủ phòng được thêm máy trước khi bắt đầu';
    let k = 1;
    while (S.players.some((x) => x.name === `Máy ${k}`)) k++;
    addPlayer(`Máy ${k}`, `bot-${crypto.randomInt(1e12)}`, true);
    log(`🤖 Máy ${k} vào phòng`);
    return;
  }
  if (m.type === 'role') {
    if (!isHost() || S.started) throw 'Chỉ chủ phòng được chọn trước khi bắt đầu';
    if (m.play && !p) addPlayer(S.host.name, token);
    else if (!m.play && p) S.players = S.players.filter((x) => x !== p);
    log(`Chủ phòng ${m.play ? 'tham gia chơi' : 'chỉ làm chủ, không chơi'}`);
    return;
  }
  if (m.type === 'look') {
    if (!p) throw 'Bạn không tham gia chơi';
    if (S.started) throw 'Chỉ đổi được ở phòng chờ';
    if (ICONS.includes(m.icon)) p.icon = m.icon;
    if (COLORS.includes(m.color)) {
      if (S.players.some((x) => x !== p && x.color === m.color)) throw 'Màu này đã có người chọn';
      p.color = m.color;
    }
    return;
  }
  if (m.type === 'settings') {
    if (!isHost() || S.started) throw 'Chỉ chủ phòng được chỉnh trước khi bắt đầu';
    for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
      if (m[k] !== undefined) S.settings[k] = Math.max(lo, int(m[k], hi));
    }
    if (typeof m.auction === 'boolean') S.settings.auction = m.auction;
    S.players.forEach((x) => { x.money = S.settings.startMoney; });
    return;
  }
  if (m.type === 'start') {
    if (!isHost()) throw 'Chỉ chủ phòng được bắt đầu';
    if (S.players.length < 2) throw 'Cần ít nhất 2 người';
    if (S.started) return;
    S.started = true; S.phase = 'order';
    S.order = { pending: S.players.map((x) => x.id), scores: Object.fromEntries(S.players.map((x) => [x.id, []])) };
    log('Bắt đầu! Đổ xúc xắc giành lượt đi trước');
    return;
  }
  if (m.type === 'reset') {
    if (!isHost()) throw 'Chỉ chủ phòng được tạo ván mới';
    const host = S.host;
    newGame(S.players.filter((x) => !x.kicked).map((x) => ({ ...x, money: S.settings.startMoney, pos: 0, jail: 0, jailCards: 0, bankrupt: false, out: 0 })), S.settings);
    S.host = host;
    return;
  }
  if (m.type === 'endgame') {
    if (!isHost()) throw 'Chỉ chủ phòng được kết thúc ván';
    if (!S.started || S.phase === 'over') throw 'Ván chưa diễn ra';
    log('⏹ Chủ phòng kết thúc ván, tính tổng tài sản');
    finish();
    return;
  }
  if (m.type === 'kick') {
    const x = byId(m.id);
    if (!isHost() || !x || x === p || x.kicked) throw 'Không thể loại';
    if (!S.started) {
      S.players = S.players.filter((y) => y !== x);
      log(`Chủ phòng đã mời ${x.name} ra khỏi phòng`);
      return;
    }
    if (x.bankrupt || S.phase === 'over') throw 'Không thể loại';
    log(`Chủ phòng đã loại ${x.name} khỏi ván`);
    x.kicked = true; x.token = `kicked-${x.id}-${crypto.randomInt(1e9)}`;
    bankrupt(x, null);
    return;
  }
  if (!S.started || S.phase === 'over') throw 'Ván chưa diễn ra';
  if (!p) throw 'Bạn chỉ làm chủ phòng, không tham gia chơi';
  if (p.bankrupt) throw 'Bạn đã phá sản';

  const myTurn = cur() === p;
  const need = (ok, msg = 'Chưa thể làm việc này') => { if (!ok) throw msg; };
  const debt = S.debts.find((d) => d.from === p.id);

  if (S.auction && ['roll', 'jailpay', 'jailcard', 'buy', 'auction', 'skip', 'end', 'paydebt', 'boost'].includes(m.type)) throw 'Đang đấu giá, chờ xong đã';

  if (S.phase === 'order') {
    need(m.type === 'roll' && S.order.pending.includes(p.id), 'Đang đổ xúc xắc giành lượt');
    rollOrder(p);
    return;
  }

  switch (m.type) {
    case 'roll': need(myTurn && S.phase === 'roll' && !S.debts.length); roll(p); break;
    case 'jailpay':
      need(myTurn && S.phase === 'roll' && p.jail && p.money >= S.settings.jailFine);
      pay(p, null, S.settings.jailFine); p.jail = 0; log(`${p.name} nộp ${money(S.settings.jailFine)} để ra tù`); break;
    case 'jailcard':
      need(myTurn && S.phase === 'roll' && p.jail && p.jailCards > 0);
      p.jailCards--; p.jail = 0; log(`${p.name} dùng thẻ ra tù`); break;
    case 'buy': {
      need(myTurn && S.phase === 'buy');
      const t = BOARD[p.pos];
      need(p.money >= t.price, 'Không đủ tiền (có thể thế chấp đất khác trước)');
      pay(p, null, t.price); S.props[p.pos] = { owner: p.id, level: 0, mortgaged: false };
      S.phase = 'end'; log(`${p.name} mua ${t.name} giá ${money(t.price)}`); break;
    }
    case 'auction': need(myTurn && S.phase === 'buy' && S.settings.auction); startAuction(p.pos); break;
    case 'skip':
      need(myTurn && (S.phase === 'build' || S.phase === 'boost' || (S.phase === 'buy' && !S.settings.auction)));
      log(S.phase === 'boost' ? `${p.name} không tăng giá đất` : `${p.name} ${S.phase === 'build' ? 'chưa xây nhà ở' : 'không mua'} ${BOARD[p.pos].name}`); S.phase = 'end'; break;
    case 'boost': {
      const i = int(m.tile, SIZE - 1);
      need(myTurn && S.phase === 'boost' && boostable(p.id).includes(i), 'Không tăng được ô này');
      const o = S.props[i];
      o.boost = (o.boost || 0) + 1; S.phase = 'end';
      log(`📈 ${p.name} tăng tiền thuê ${BOARD[i].name} lên +${o.boost * 25}%`); break;
    }
    case 'sellauction': {
      need(!S.auction && !S.trade && S.phase !== 'card' && S.phase !== 'auction', 'Chưa mở đấu giá được lúc này');
      const card = m.card === true, i = int(m.tile, SIZE - 1), start = int(m.start);
      if (card) need(p.jailCards > 0, 'Bạn không có thẻ ra tù');
      else need(S.props[i] && S.props[i].owner === p.id && !S.props[i].level, 'Chỉ đấu giá được đất của bạn và chưa có nhà');
      need(start >= 1, 'Hãy đặt giá khởi điểm');
      S.auction = { seller: p.id, card, tile: card ? null : i, start, bid: start, leader: null, passed: [] };
      log(`🔨 ${p.name} đấu giá ${itemName(S.auction)}, khởi điểm ${money(start)}`); break;
    }
    case 'closeauction': {
      const a = S.auction;
      need(a && a.seller === p.id);
      if (a.leader !== null) sellAuction();
      else { log(`${p.name} hủy đấu giá ${itemName(a)}`); closeAuction(); }
      break;
    }
    case 'bid': {
      const a = S.auction;
      need(a && a.seller !== p.id && !a.passed.includes(p.id) && a.leader !== p.id);
      const amount = int(m.amount), step = int(m.step);
      // chưa ai trả giá thì được mua đúng giá khởi điểm
      const min = a.leader === null ? Math.max(1, a.start) : a.bid + 1;
      const bid = amount || Math.max(min, a.bid + step);
      need(bid >= min, `Giá phải từ ${money(min)}`);
      need(bid <= p.money, 'Không đủ tiền');
      a.bid = bid; a.leader = p.id; log(`${p.name} trả giá ${money(bid)}`); checkAuction(); break;
    }
    case 'pass': {
      const a = S.auction;
      need(a && a.seller !== p.id && !a.passed.includes(p.id) && a.leader !== p.id);
      a.passed.push(p.id); checkAuction(); break;
    }
    case 'end': {
      need(myTurn && S.phase === 'end' && !S.debts.length);
      if (S.doubles > 0 && !p.jail) { S.phase = 'roll'; log(`${p.name} được đổ tiếp (đổ đôi)`); }
      else nextTurn();
      break;
    }
    case 'paydebt': {
      need(debt && p.money >= debt.amount, 'Chưa đủ tiền trả nợ');
      pay(p, debt.to === null ? null : byId(debt.to), debt.amount);
      log(`${p.name} đã trả nợ ${money(debt.amount)}`);
      S.debts.splice(S.debts.indexOf(debt), 1);
      if (!S.debts.length && S.pendingMove) {
        const sum = S.pendingMove, c = cur();
        S.pendingMove = null; moveTo(c, (c.pos + sum) % SIZE); land(c, sum);
      }
      break;
    }
    case 'bankrupt': bankrupt(p, debt ? debt.to : null); break;
    case 'build': case 'sell': case 'mortgage': case 'unmortgage':
      need(!S.auction); property(p, m.type, int(m.tile, SIZE - 1)); break;
    case 'offer': {
      need(!S.trade && !S.auction, 'Đang có giao dịch hoặc đấu giá khác');
      const list = (v) => [...new Set(Array.isArray(v) ? v.map((x) => int(x, SIZE - 1)) : [])];
      const tr = {
        from: p.id, to: Number(m.to), give: list(m.give), take: list(m.take),
        giveMoney: int(m.giveMoney), takeMoney: int(m.takeMoney), giveCards: int(m.giveCards, 4), takeCards: int(m.takeCards, 4),
      };
      need(tradeValid(tr), 'Đề nghị không hợp lệ (đủ tiền? đất còn nhà?)');
      S.trade = tr; log(`🤝 ${p.name} đề nghị giao dịch với ${byId(tr.to).name}`); break;
    }
    case 'tradeyes': {
      const tr = S.trade;
      need(tr && tr.to === p.id && !S.auction);
      if (!tradeValid(tr)) { S.trade = null; log('Giao dịch không còn hợp lệ nên đã hủy'); break; }
      const a = byId(tr.from);
      tr.give.forEach((i) => { S.props[i].owner = p.id; });
      tr.take.forEach((i) => { S.props[i].owner = a.id; });
      const net = tr.giveMoney - tr.takeMoney; // > 0: người đề nghị trả
      if (net > 0) pay(a, p, net); else pay(p, a, -net);
      a.jailCards += tr.takeCards - tr.giveCards; p.jailCards += tr.giveCards - tr.takeCards;
      S.trade = null; log(`✅ ${a.name} và ${p.name} đã giao dịch`); break;
    }
    case 'tradeno':
      need(S.trade && (S.trade.to === p.id || S.trade.from === p.id));
      S.trade = null; log('Giao dịch bị hủy'); break;
    default: throw 'Hành động không hợp lệ';
  }
}

// ---------- Máy chơi ----------
const RESERVE = 100; // tiền máy cố giữ lại sau khi mua đất

// Đất đáng giá bao nhiêu với máy (ga, điện nước quan trọng vì có thể thắng ngay)
function worth(p, i) {
  const t = BOARD[i];
  if (t.type !== 'street') return t.price * (oneShort(p.id) ? 3 : 1.5);
  return t.price * (owned(p.id).some((k) => BOARD[k].group === t.group) ? 1.3 : 1);
}

// Việc tiếp theo của một máy: [máy, hành động] hoặc null nếu đang chờ người
function botStep() {
  if (!S.started || S.phase === 'over') return null;
  const bots = alive().filter((p) => p.bot);
  if (S.phase === 'order') {
    const p = bots.find((x) => S.order.pending.includes(x.id));
    return p ? [p, { type: 'roll' }] : null;
  }
  const a = S.auction;
  if (a) {
    const p = bots.find((x) => x.id !== a.seller && x.id !== a.leader && !a.passed.includes(x.id));
    if (!p) return null;
    const next = a.leader === null ? Math.max(1, a.start) : a.bid + 10;
    const max = Math.min(a.card ? 40 : worth(p, a.tile), p.money - RESERVE);
    return [p, next <= max ? { type: 'bid', amount: next } : { type: 'pass' }];
  }
  const tr = S.trade;
  const partner = tr && bots.find((x) => x.id === tr.to);
  if (partner) {
    const value = (list, cash, cards) => list.reduce((n, i) => n + (S.props[i]?.mortgaged ? BOARD[i].price / 2 : BOARD[i].price), cash + cards * 50);
    const keeps = tr.take.some((i) => BOARD[i].type !== 'street'); // không bán ga, điện nước
    const good = !keeps && value(tr.give, tr.giveMoney, tr.giveCards) >= 1.3 * value(tr.take, tr.takeMoney, tr.takeCards);
    return [partner, { type: good ? 'tradeyes' : 'tradeno' }];
  }
  for (const p of bots) {
    const debt = S.debts.find((d) => d.from === p.id);
    if (!debt) continue;
    if (p.money >= debt.amount) return [p, { type: 'paydebt' }];
    const lands = owned(p.id).sort((x, y) => BOARD[x].price - BOARD[y].price);
    const free = lands.find((i) => !S.props[i].level && !S.props[i].mortgaged);
    if (free !== undefined) return [p, { type: 'mortgage', tile: free }];
    const built = lands.find((i) => S.props[i].level);
    if (built !== undefined) return [p, { type: 'sell', tile: built }];
    return [p, { type: 'bankrupt' }];
  }
  const p = cur();
  if (!p.bot) return null;
  if (S.phase === 'roll' && !S.debts.length) {
    if (p.jail && p.jailCards > 0) return [p, { type: 'jailcard' }];
    if (p.jail && p.money >= S.settings.jailFine + 500) return [p, { type: 'jailpay' }];
    const back = owned(p.id).find((i) => S.props[i].mortgaged && p.money >= BOARD[i].price * 0.55 + 500);
    if (back !== undefined) return [p, { type: 'unmortgage', tile: back }];
    return [p, { type: 'roll' }];
  }
  if (S.phase === 'buy') {
    const t = BOARD[p.pos];
    const buy = p.money >= t.price + (t.type === 'street' ? RESERVE : 0);
    return [p, { type: buy ? 'buy' : S.settings.auction ? 'auction' : 'skip' }];
  }
  if (S.phase === 'build') return [p, { type: p.money >= BOARD[p.pos].house + 2 * RESERVE ? 'build' : 'skip', tile: p.pos }];
  if (S.phase === 'boost') {
    const best = boostable(p.id).sort((x, y) => rentOf(y, 7) - rentOf(x, 7))[0];
    return [p, best === undefined ? { type: 'skip' } : { type: 'boost', tile: best }];
  }
  if (S.phase === 'end' && !S.debts.length) return [p, { type: 'end' }];
  return null;
}

let botTimer = null;
function schedule() {
  const step = botStep();
  if (!step || botTimer) return;
  // chờ máy khách diễn xong xúc xắc, đi quân rồi mới làm tiếp
  const type = step[1].type;
  const delay = type === 'end' || type === 'buy' || type === 'skip' || type === 'build' ? 2500 : 1500;
  botTimer = setTimeout(() => {
    botTimer = null;
    const next = botStep(); // tính lại vì người chơi có thể vừa thay đổi ván
    if (!next) return;
    try { act(next[0].token, next[1]); checkWin(); } catch (e) { console.error('Máy:', e); }
    schedule();
    broadcast();
  }, delay);
}

function view(token) {
  const me = S.players.find((p) => p.token === token);
  return {
    ...S,
    host: S.host && { name: S.host.name, online: isOnline(S.host), playing: S.players.some((p) => p.token === S.host.token), id: S.players.find((p) => p.token === S.host.token)?.id ?? null },
    isHost: !!S.host && S.host.token === token,
    colors: COLORS, icons: ICONS,
    players: S.players.map(({ token: _, ...p }) => ({ ...p, online: isOnline({ token: _ }) })),
    me: me ? me.id : null,
    urls: kit.urls(),
    rents: Object.fromEntries(Object.keys(S.props).map((i) => [i, rentOf(Number(i), 7)])),
  };
}
return {
  view,
  action(token, m) { act(token, m); checkWin(); schedule(); },
  data: { board: () => BOARD }, // các dữ liệu trang web tải thêm
};
};
