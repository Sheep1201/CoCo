// Đánh bài: Tiến lên miền Nam, Phỏm, Poker Texas Hold'em. Máy chủ giữ bài, mỗi người chỉ thấy bài mình.
const crypto = require('crypto');
module.exports = function createGame(kit) {
// Lá bài = hạng*4 + chất. Hạng 0..12 = 3,4,...,K,A,2 ; chất 0..3 = ♠ ♣ ♦ ♥ (đúng thứ tự mạnh yếu của Tiến lên)
const rank = (c) => c >> 2, suit = (c) => c & 3;
const low = (c) => (rank(c) === 12 ? 2 : rank(c) === 11 ? 1 : rank(c) + 3); // Phỏm: A=1 ... K=13
const high = (c) => (rank(c) === 12 ? 2 : rank(c) + 3);                     // Poker: 2 ... A=14
const GAMES = { tlmn: { min: 2, max: 4 }, phom: { min: 2, max: 4 }, poker: { min: 2, max: 8 } };
const byNum = (a, b) => a - b;
function deck() {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = crypto.randomInt(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
const fresh = (seats = [], host = null, cfg = { game: 'tlmn', n: 4, chips: 1000, unit: 10 }) =>
  ({ gid: crypto.randomInt(1e9), seats, host, cfg, phase: 'lobby', turn: -1, step: 0, hands: 0, lead: -1, dealer: -1, g: null, log: [], result: null });
let S = fresh();

const say = (t) => { S.log = [...S.log.slice(-5), t]; };
const nm = (i) => S.seats[i].name;
const after = (i, ok) => { for (let k = 1; k <= S.seats.length; k++) { const j = (i + k) % S.seats.length; if (ok(j)) return j; } return -1; };
function pay(from, to, amount) {
  const a = Math.min(amount, S.seats[from].chips);
  S.seats[from].chips -= a; S.seats[to].chips += a;
  return a;
}
function later(ms, fn) {
  const { gid, step, hands } = S;
  kit.setTimeout(() => { if (S.gid === gid && S.step === step && S.hands === hands && S.phase === 'play') { fn(); kit.broadcast(); } }, ms);
}
function setTurn(i) {
  S.turn = i; S.step++;
  if (S.seats[i].bot) later(900 + crypto.randomInt(600), () => G[S.cfg.game].bot(i));
}
function finish(title, rows) {
  S.phase = 'end'; S.turn = -1; S.step++;
  S.result = { title, rows: S.seats.map((p, i) => ({ seat: i, delta: p.chips - S.g.start[i], note: '', cards: [], ...rows[i] })).filter((r) => S.g.in[r.seat]) };
}

// ======================= TIẾN LÊN MIỀN NAM =======================
function combo(cards) {
  const c = [...cards].sort(byNum), n = c.length, r = c.map(rank), top = c[n - 1];
  if (!n) return null;
  if (r.every((x) => x === r[0]) && n <= 4) return { type: ['single', 'pair', 'triple', 'quad'][n - 1], n, top };
  if (r[n - 1] === 12) return null; // sảnh và đôi thông không được chứa heo
  if (n >= 3 && r.every((x, i) => x === r[0] + i)) return { type: 'straight', n, top };
  if (n >= 6 && n % 2 === 0 && r.every((x, i) => x === r[0] + (i >> 1))) return { type: 'pairs', n, top };
  return null;
}
function beats(a, t) {
  if (!t) return true;
  if (a.type === t.type && a.n === t.n) return a.top > t.top;
  const quad = a.type === 'quad', p4 = a.type === 'pairs' && a.n >= 8, p3 = a.type === 'pairs' && a.n === 6;
  if (rank(t.top) === 12 && t.type === 'single') return quad || p3 || p4;
  if (rank(t.top) === 12 && t.type === 'pair') return quad || p4;
  if (t.type === 'pairs' && t.n === 6) return quad || p4;
  if (t.type === 'quad') return p4;
  return false;
}
// giá phạt khi bộ này bị chặt (hoặc bị thối)
function worth(c) {
  const u = S.cfg.unit;
  if ((c.type === 'single' || c.type === 'pair') && rank(c.top) === 12) return c.cards.reduce((s, x) => s + (suit(x) >= 2 ? 2 : 1) * u, 0);
  return 3 * u;
}
function allCombos(hand) {
  const out = [], by = Array.from({ length: 13 }, () => []);
  [...hand].sort(byNum).forEach((c) => by[rank(c)].push(c));
  const add = (cards) => out.push({ ...combo(cards), cards });
  by.forEach((g) => {
    g.forEach((a, i) => { add([a]); g.slice(i + 1).forEach((b, j) => { add([a, b]); g.slice(i + j + 2).forEach((c) => add([a, b, c])); }); });
    if (g.length === 4) add([...g]);
  });
  for (let s = 0; s < 12; s++) {
    for (let e = s, body = []; e < 12 && by[e].length; e++) { if (e - s >= 2) by[e].forEach((top) => add([...body, top])); body.push(by[e][0]); }
    for (let e = s, body = []; e < 12 && by[e].length >= 2; e++) {
      if (e - s >= 2) by[e].forEach((a, i) => by[e].slice(i + 1).forEach((b) => add([...body, a, b])));
      body.push(by[e][0], by[e][1]);
    }
  }
  return out;
}
// Máy (và nút Gợi ý): chọn bộ để đánh, trả về null nếu nên bỏ lượt
function tlChoose(i) {
  const g = S.g, hand = g.hands[i], by = Array(13).fill(0);
  hand.forEach((c) => by[rank(c)]++);
  let list = allCombos(hand).filter((m) => beats(m, g.table));
  if (g.must !== null) list = list.filter((m) => m.cards.includes(g.must));
  if (!list.length) return null;
  const all = list.find((m) => m.cards.length === hand.length);
  if (all) return all.cards;
  const danger = g.hands.some((h, j) => j !== i && h.length && h.length <= 3);
  // càng thấp càng nên đánh: phạt việc xé bộ, xài heo, xài hàng
  const cost = (m) => {
    let v = m.top / 4;
    const used = {};
    m.cards.forEach((c) => { used[rank(c)] = (used[rank(c)] || 0) + 1; });
    for (const [r, k] of Object.entries(used)) if (k < by[r]) v += by[r] === 4 ? 20 : 4;
    if (rank(m.top) === 12) v += danger ? 2 : 14;
    if (m.type === 'quad' || (m.type === 'pairs')) v += g.table ? 6 : 12;
    if (!g.table) v += -m.cards.length * 3 + Math.min(...m.cards.map(rank)) * 1.5; // dẫn bài: tống bộ dài, lá nhỏ
    return v;
  };
  const best = list.sort((a, b) => cost(a) - cost(b))[0];
  const chopping = g.table && rank(g.table.top) === 12;
  if (g.table && !chopping && !danger && hand.length > 5 && cost(best) > 15) return null;
  return best.cards;
}
function tlPlay(i, cards) {
  const g = S.g, hand = g.hands[i];
  if (!Array.isArray(cards) || !cards.length || new Set(cards).size !== cards.length || !cards.every((c) => hand.includes(c))) throw 'Bài không hợp lệ';
  const m = combo(cards);
  if (!m) throw 'Không thành bộ (rác, đôi, ba, tứ quý, sảnh, đôi thông)';
  if (g.must !== null && !cards.includes(g.must)) throw 'Ván đầu phải đánh kèm lá nhỏ nhất của bạn';
  if (!beats(m, g.table)) throw 'Không chặn được bài trên bàn';
  m.cards = [...cards].sort(byNum); m.by = i;
  if (g.table && (m.type !== g.table.type || m.n !== g.table.n || (g.table.type === 'quad' || g.table.type === 'pairs'))) {
    const paid = pay(g.table.by, i, worth(g.table));
    say(`💥 ${nm(i)} chặt ${nm(g.table.by)}: +${paid}`);
  }
  g.hands[i] = hand.filter((c) => !cards.includes(c)); g.table = m; g.must = null; g.played[i] = true;
  if (!g.hands[i].length) { g.done.push(i); say(`🏁 ${nm(i)} về ${['nhất', 'nhì', 'ba'][g.done.length - 1]}`); }
  const left = g.hands.map((h, j) => (h.length ? j : -1)).filter((j) => j >= 0);
  if (left.length <= 1) return tlEnd(left[0]);
  tlNext(i);
}
function tlNext(i) {
  const g = S.g, j = after(i, (k) => g.hands[k].length && !g.passed[k] && k !== g.table.by);
  if (j >= 0) return setTurn(j);
  const lead = g.hands[g.table.by].length ? g.table.by : after(g.table.by, (k) => g.hands[k].length);
  g.table = null; g.passed = g.passed.map(() => false);
  setTurn(lead);
}
function tlEnd(loser) {
  const g = S.g, order = [...g.done, loser], u = S.cfg.unit, notes = {};
  const prize = { 2: [[1, 0, 1]], 3: [[2, 0, 1]], 4: [[3, 0, 2], [2, 1, 1]] }[order.length]; // [người thua, người thắng, hệ số]
  prize.forEach(([l, w, k]) => pay(order[l], order[w], k * u));
  const rest = g.hands[loser], penalty = rest.filter((c) => rank(c) === 12).reduce((s, c) => s + (suit(c) >= 2 ? 2 : 1) * u, 0);
  if (penalty) { pay(loser, order[order.length - 2], penalty); notes[loser] = 'thối heo'; }
  S.lead = order[0];
  finish(`${nm(order[0])} về nhất`, Object.fromEntries(order.map((i, k) => [i, { note: `Hạng ${k + 1}${notes[i] ? ' · ' + notes[i] : ''}`, cards: g.hands[i] }])));
}
const tlmn = {
  deal(d, players) {
    const g = S.g;
    g.hands = S.seats.map(() => []); players.forEach((i) => { g.hands[i] = d.splice(0, 13).sort(byNum); });
    Object.assign(g, { table: null, passed: S.seats.map(() => false), played: S.seats.map(() => false), done: [], must: null });
    for (const i of players) { // tới trắng
      const count = Array(13).fill(0); g.hands[i].forEach((c) => count[rank(c)]++);
      const why = count.slice(0, 12).every(Boolean) ? 'sảnh rồng' : count[12] === 4 ? 'tứ quý heo' : count.reduce((s, k) => s + (k >> 1), 0) >= 6 ? 'sáu đôi' : null;
      if (why) {
        players.forEach((j) => j !== i && pay(j, i, 3 * S.cfg.unit));
        S.lead = i;
        return finish(`${nm(i)} tới trắng (${why})`, Object.fromEntries(players.map((j) => [j, { cards: g.hands[j], note: j === i ? 'Tới trắng' : '' }])));
      }
    }
    if (players.includes(S.lead)) return setTurn(S.lead);
    g.must = Math.min(...players.flatMap((i) => g.hands[i]));
    setTurn(players.find((i) => g.hands[i].includes(g.must)));
  },
  act(i, m) {
    const g = S.g;
    if (m.type === 'play') return tlPlay(i, m.cards);
    if (m.type === 'pass') { if (!g.table) throw 'Bạn đang được đi đầu, không bỏ lượt được'; g.passed[i] = true; return tlNext(i); }
    throw 'Hành động không hợp lệ';
  },
  bot(i) { const c = tlChoose(i); c ? tlPlay(i, c) : tlmn.act(i, { type: 'pass' }); },
  auto(i) { S.g.table ? tlmn.act(i, { type: 'pass' }) : tlmn.bot(i); },
  view(i) {
    const g = S.g;
    return { count: g.hands.map((h) => h.length), hand: g.hands[i] || [], table: g.table && { cards: g.table.cards, by: g.table.by }, passed: g.passed, done: g.done, must: g.must,
      hint: i === S.turn && S.phase === 'play' ? tlChoose(i) : null };
  },
};

// ============================ PHỎM ============================
function isMeld(c) {
  if (c.length < 3) return false;
  if (c.every((x) => low(x) === low(c[0]))) return true;
  const v = c.map(low).sort(byNum);
  return c.every((x) => suit(x) === suit(c[0])) && v.every((x, i) => x === v[0] + i);
}
// Xếp phỏm sao cho điểm bài lẻ thấp nhất; lá đã ăn phải nằm trong phỏm, mỗi phỏm chỉ chứa 1 lá ăn. null = không xếp được
function arrange(hand, eaten = []) {
  const n = hand.length, melds = [];
  for (let m = 1; m < 1 << n; m++) {
    const c = hand.filter((_, k) => (m >> k) & 1);
    if (c.length >= 3 && isMeld(c) && c.filter((x) => eaten.includes(x)).length <= 1) melds.push([m, c]);
  }
  const memo = new Map();
  const solve = (free) => {
    if (!free) return { pts: 0, melds: [] };
    let r = memo.get(free);
    if (r !== undefined) return r;
    const k = 31 - Math.clz32(free & -free), card = hand[k];
    r = null;
    if (!eaten.includes(card)) { const s = solve(free & ~(1 << k)); if (s) r = { pts: s.pts + low(card), melds: s.melds }; }
    for (const [m, c] of melds) {
      if (!((m >> k) & 1) || (m & free) !== m) continue;
      const s = solve(free & ~m);
      if (s && (!r || s.pts < r.pts || (s.pts === r.pts && !r.melds.length))) r = { pts: s.pts, melds: [c, ...s.melds] };
    }
    memo.set(free, r);
    return r;
  };
  const res = solve((1 << n) - 1);
  if (res) res.dead = hand.filter((c) => !res.melds.some((m) => m.includes(c)));
  return res;
}
const phCanEat = (i) => S.g.open !== null && !!arrange([...S.g.hands[i], S.g.open], [...S.g.eaten[i], S.g.open]);
const phCanDrop = (i, c) => !S.g.eaten[i].includes(c) && !!arrange(S.g.hands[i].filter((x) => x !== c), S.g.eaten[i]);
function phCheckU(i) {
  const g = S.g, h = g.hands[i];
  const full = (cards) => { const a = arrange(cards, g.eaten[i]); return a && !a.dead.length; };
  if (!(full(h) || (h.length === 10 && h.some((c) => !g.eaten[i].includes(c) && full(h.filter((x) => x !== c)))))) return false;
  g.players.forEach((j) => j !== i && pay(j, i, 5 * S.cfg.unit));
  S.lead = i;
  finish(`${nm(i)} Ù!`, Object.fromEntries(g.players.map((j) => [j, { cards: g.hands[j], note: j === i ? 'Ù' : '' }])));
  return true;
}
function phTake(i, eat) {
  const g = S.g;
  if (g.stage !== 'take') throw 'Bạn đã có bài, hãy đánh 1 lá';
  if (eat) {
    if (!phCanEat(i)) throw 'Lá này không tạo được phỏm';
    const last = g.turns[i] === 3, paid = pay(g.openBy, i, (last ? 4 : 1) * S.cfg.unit);
    g.drops[g.openBy].pop();
    g.hands[i].push(g.open); g.eaten[i].push(g.open);
    say(`🍽️ ${nm(i)} ăn ${last ? 'cây chốt ' : ''}của ${nm(g.openBy)}: +${paid}`);
  } else g.hands[i].push(g.pile.pop());
  g.hands[i].sort((a, b) => low(a) - low(b) || suit(a) - suit(b));
  g.open = null; g.stage = 'drop';
  if (!phCheckU(i)) setTurn(i);
}
function phDrop(i, c) {
  const g = S.g;
  if (g.stage !== 'drop') throw 'Hãy bốc hoặc ăn trước';
  if (!g.hands[i].includes(c)) throw 'Chọn 1 lá để đánh';
  if (!phCanDrop(i, c)) throw 'Không được đánh lá đã ăn hoặc lá đang giữ phỏm ăn';
  g.hands[i] = g.hands[i].filter((x) => x !== c);
  g.drops[i].push(c); g.open = c; g.openBy = i; g.stage = 'take';
  // mỗi người đánh đủ 4 lá (kể cả lá bị ăn) thì hạ bài
  g.turns[i]++;
  if (g.players.every((j) => g.turns[j] >= 4)) return phEnd(i);
  setTurn(after(i, (j) => g.in[j]));
}
function phEnd(lastBy) {
  const g = S.g, u = S.cfg.unit;
  const order = [];
  for (let j = after(lastBy, (k) => g.in[k]); order.length < g.players.length; j = after(j, (k) => g.in[k])) order.push(j);
  const res = order.map((i) => ({ i, ...arrange(g.hands[i], g.eaten[i]) }));
  const table = res.flatMap((r) => r.melds.map((m) => [...m]));
  res.filter((r) => r.melds.length).forEach((r) => { // gửi bài lẻ vào phỏm đã hạ (móm không được gửi)
    for (let again = true; again;) {
      again = false;
      for (const c of [...r.dead]) {
        const m = table.find((t) => isMeld([...t, c]));
        if (m) { m.push(c); r.dead = r.dead.filter((x) => x !== c); r.pts -= low(c); r.sent = (r.sent || 0) + 1; again = true; }
      }
    }
  });
  const ranked = [...res].sort((a, b) => !a.melds.length - !b.melds.length || a.pts - b.pts);
  ranked.slice(1).forEach((r, k) => pay(r.i, ranked[0].i, (r.melds.length ? k + 1 : 4) * u));
  S.lead = ranked[0].i;
  finish(`${nm(ranked[0].i)} thắng`, Object.fromEntries(ranked.map((r, k) => [r.i, { cards: g.hands[r.i], note: (r.melds.length ? `Hạng ${k + 1} · ${r.pts} điểm` : 'Móm') + (r.sent ? ` · gửi ${r.sent}` : '') }])));
}
function phBot(i) {
  const g = S.g;
  if (g.stage === 'take') {
    const better = phCanEat(i) && arrange([...g.hands[i], g.open], [...g.eaten[i], g.open]).pts <= arrange(g.hands[i], g.eaten[i]).pts;
    return phTake(i, better);
  }
  const h = g.hands[i];
  const score = (c) => { // càng cao càng nên đánh
    const rest = h.filter((x) => x !== c), a = arrange(rest, g.eaten[i]);
    const near = rest.filter((x) => low(x) === low(c) || (suit(x) === suit(c) && Math.abs(low(x) - low(c)) <= 2)).length;
    return -a.pts * 3 - near * 6 + low(c);
  };
  phDrop(i, h.filter((c) => phCanDrop(i, c)).sort((a, b) => score(b) - score(a))[0]);
}
const phom = {
  deal(d, players) {
    const g = S.g, first = players.includes(S.lead) ? S.lead : players[crypto.randomInt(players.length)];
    g.players = players;
    g.hands = S.seats.map(() => []);
    players.forEach((i) => { g.hands[i] = d.splice(0, i === first ? 10 : 9).sort((a, b) => low(a) - low(b) || suit(a) - suit(b)); });
    Object.assign(g, { pile: d, eaten: S.seats.map(() => []), drops: S.seats.map(() => []), turns: S.seats.map(() => 0), open: null, openBy: -1, stage: 'drop' });
    S.turn = first;
    if (!phCheckU(first)) setTurn(first);
  },
  act(i, m) {
    if (m.type === 'draw') return phTake(i, false);
    if (m.type === 'eat') return phTake(i, true);
    if (m.type === 'drop') return phDrop(i, m.card);
    throw 'Hành động không hợp lệ';
  },
  bot: phBot,
  auto: phBot,
  view(i) {
    const g = S.g, mine = g.hands[i] || [], a = mine.length ? arrange(mine, g.eaten[i]) : null;
    return { count: g.hands.map((h) => h.length), hand: mine, eaten: g.eaten, drops: g.drops, open: g.open, openBy: g.openBy, pile: g.pile.length, stage: g.stage,
      melds: a ? a.melds : [], points: a ? a.pts : 0, canEat: i === S.turn && S.phase === 'play' && g.stage === 'take' && phCanEat(i) };
  },
};

// ========================= POKER HOLD'EM =========================
const HANDS = ['Mậu thầu', 'Đôi', 'Hai đôi', 'Sám cô', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh'];
function straightTop(vals) { // vals: giá trị 2..14
  const has = new Set(vals); if (has.has(14)) has.add(1);
  for (let t = 14; t >= 5; t--) if ([0, 1, 2, 3, 4].every((k) => has.has(t - k))) return t;
  return 0;
}
function rate(cards) {
  const count = Array(15).fill(0), suits = [[], [], [], []];
  for (const c of cards) { count[high(c)]++; suits[suit(c)].push(high(c)); }
  const score = (cat, list) => list.concat([0, 0, 0, 0, 0]).slice(0, 5).reduce((s, v) => s * 15 + v, cat);
  const flush = suits.find((s) => s.length >= 5);
  if (flush) { const t = straightTop(flush); if (t) return score(8, [t]); }
  const g = [[], [], [], [], []];
  for (let v = 14; v >= 2; v--) if (count[v]) g[count[v]].push(v);
  const kick = (used, k) => { const out = []; for (let v = 14; v >= 2 && out.length < k; v--) if (count[v] && !used.includes(v)) out.push(v); return out; };
  if (g[4].length) return score(7, [g[4][0], ...kick([g[4][0]], 1)]);
  if (g[3].length && (g[3].length > 1 || g[2].length)) return score(6, [g[3][0], Math.max(g[3][1] || 0, g[2][0] || 0)]);
  if (flush) return score(5, flush.sort((a, b) => b - a));
  const st = straightTop(cards.map(high));
  if (st) return score(4, [st]);
  if (g[3].length) return score(3, [g[3][0], ...kick([g[3][0]], 2)]);
  if (g[2].length >= 2) return score(2, [g[2][0], g[2][1], ...kick(g[2].slice(0, 2), 1)]);
  if (g[2].length) return score(1, [g[2][0], ...kick([g[2][0]], 3)]);
  return score(0, kick([], 5));
}
const handName = (v) => HANDS[Math.floor(v / 15 ** 5)];
const live = (i) => S.g.in[i] && !S.g.folded[i];
const canAct = (i) => live(i) && S.seats[i].chips > 0;
const toCall = (i) => S.g.bet - S.g.put[i];
function chipIn(i, amount) {
  const a = Math.min(amount, S.seats[i].chips);
  S.seats[i].chips -= a; S.g.put[i] += a; S.g.total[i] += a;
}
function pkAct(i, m) {
  const g = S.g, need = toCall(i);
  if (m.type === 'fold') { g.folded[i] = true; g.say[i] = 'Bỏ bài'; }
  else if (m.type === 'call') { chipIn(i, need); g.say[i] = !need ? 'Xem' : S.seats[i].chips ? 'Theo' : 'All-in'; }
  else if (m.type === 'raise') {
    const max = g.put[i] + S.seats[i].chips; // m.to = tổng cược của vòng này
    let to = Math.floor(Number(m.to));
    if (g.acted[i]) throw 'Chỉ được theo hoặc bỏ';
    if (!Number.isFinite(to)) throw 'Số chip không hợp lệ';
    to = Math.min(to, max);
    if (to <= g.bet) throw 'Phải tố cao hơn mức hiện tại';
    if (to < g.bet + g.minRaise && to < max) throw `Tố tối thiểu lên ${g.bet + g.minRaise}`;
    if (to - g.bet >= g.minRaise) { g.minRaise = to - g.bet; g.acted = g.acted.map(() => false); } // tố đủ mức mới mở lại quyền tố
    g.bet = to; chipIn(i, to - g.put[i]); g.say[i] = S.seats[i].chips ? `Tố ${to}` : 'All-in';
  } else throw 'Hành động không hợp lệ';
  g.acted[i] = true;
  pkNext(i);
}
function pkNext(i) {
  const g = S.g;
  if (S.seats.filter((_, k) => live(k)).length === 1) return pkEnd();
  const able = S.seats.map((_, k) => k).filter(canAct);
  const open = (k) => canAct(k) && (toCall(k) > 0 || (!g.acted[k] && able.length > 1));
  const j = after(i, open);
  if (j >= 0) return setTurn(j);
  // hết vòng cược
  if (g.board.length === 5) return pkEnd();
  g.put = g.put.map(() => 0); g.bet = 0; g.minRaise = S.cfg.unit; g.acted = g.acted.map(() => false); g.say = g.say.map((s, k) => (live(k) && s !== 'All-in' ? '' : s));
  g.board.push(...g.deck.splice(0, g.board.length ? 1 : 3));
  if (able.length > 1) return setTurn(after(S.dealer, canAct));
  S.turn = -1; S.step++; later(1100, () => pkNext(S.dealer)); // mọi người all-in: lật dần từng lá
}
function pkEnd() {
  const g = S.g, alive = S.seats.map((_, k) => k).filter(live), show = alive.length > 1;
  const val = {}; if (show) alive.forEach((i) => { val[i] = rate([...g.hands[i], ...g.board]); });
  const levels = [...new Set(alive.map((i) => g.total[i]))].sort(byNum), won = {};
  let prev = 0, carry = 0;
  levels.forEach((lv, k) => { // chia từng hũ phụ
    let pot = g.total.reduce((s, t) => s + Math.max(0, Math.min(t, k === levels.length - 1 ? Infinity : lv) - prev), 0) + carry;
    prev = lv; carry = 0;
    const able = alive.filter((i) => g.total[i] >= lv), best = Math.max(...able.map((i) => val[i] || 0));
    const winners = able.filter((i) => (val[i] || 0) === best);
    const order = []; for (let j = after(S.dealer, (x) => winners.includes(x)); order.length < winners.length; j = after(j, (x) => winners.includes(x))) order.push(j);
    order.forEach((i, n) => { const a = Math.floor(pot / order.length) + (n < pot % order.length ? 1 : 0); S.seats[i].chips += a; won[i] = (won[i] || 0) + a; });
  });
  const names = Object.keys(won).filter((i) => S.seats[i].chips > g.start[i]).map((i) => nm(i));
  finish(names.length ? `${names.join(', ')} thắng${show ? ' · ' + handName(Math.max(...alive.map((i) => val[i]))) : ''}` : 'Hòa vốn',
    Object.fromEntries(S.seats.map((_, i) => [i, { cards: show && live(i) ? g.hands[i] : [], note: show && live(i) ? handName(val[i]) : g.folded[i] ? 'Bỏ bài' : '' }])));
}
// Máy ước lượng tỉ lệ thắng bằng cách chia thử nhiều lần (chỉ dùng bài của nó và bài chung)
function equity(i) {
  const g = S.g, mine = g.hands[i], foes = S.seats.filter((_, k) => k !== i && live(k)).length;
  const unseen = Array.from({ length: 52 }, (_, c) => c).filter((c) => !mine.includes(c) && !g.board.includes(c));
  let win = 0; const N = 250;
  for (let t = 0; t < N; t++) {
    const need = 5 - g.board.length + foes * 2, d = unseen.slice();
    for (let k = 0; k < need; k++) { const j = k + Math.floor(Math.random() * (d.length - k)); [d[k], d[j]] = [d[j], d[k]]; }
    const board = g.board.concat(d.slice(0, 5 - g.board.length)), me = rate(mine.concat(board));
    let at = 5 - g.board.length, best = 0;
    for (let f = 0; f < foes; f++, at += 2) best = Math.max(best, rate([d[at], d[at + 1], ...board]));
    win += me > best ? 1 : me === best ? 0.5 : 0;
  }
  return { win: win / N, foes };
}
function pkBot(i) {
  const g = S.g, need = toCall(i), { win, foes } = equity(i), pot = g.total.reduce((a, b) => a + b, 0), chips = S.seats[i].chips;
  const strong = win * (foes + 1); // 1 = trung bình
  const odds = need / (pot + need || 1), r = Math.random();
  const max = g.put[i] + chips, to = Math.min(max, g.bet + Math.max(g.minRaise, Math.round(pot * (0.4 + Math.random() * 0.6))));
  if (!g.acted[i] && max > g.bet && ((strong > 1.6 && r < 0.6 && need < chips * 0.5) || (!need && r < 0.06))) return pkAct(i, { type: 'raise', to });
  if (!need) return pkAct(i, { type: 'call' });
  const big = need > chips * 0.3;
  if ((win >= odds && (!big || strong > 1.5)) || (need <= S.cfg.unit && r < 0.6)) return pkAct(i, { type: 'call' });
  pkAct(i, { type: 'fold' });
}
const poker = {
  deal(d, players) {
    const g = S.g, n = S.seats.length, inn = (k) => g.in[k];
    S.dealer = after(S.dealer, inn);
    g.hands = S.seats.map(() => []); players.forEach((i) => { g.hands[i] = d.splice(0, 2); });
    Object.assign(g, { deck: d, board: [], put: Array(n).fill(0), total: Array(n).fill(0), folded: Array(n).fill(false), acted: Array(n).fill(false), say: Array(n).fill(''), bet: S.cfg.unit, minRaise: S.cfg.unit });
    const sb = players.length === 2 ? S.dealer : after(S.dealer, inn), bb = after(sb, inn);
    chipIn(sb, Math.max(1, Math.floor(S.cfg.unit / 2))); chipIn(bb, S.cfg.unit);
    g.say[sb] = 'Mù nhỏ'; g.say[bb] = 'Mù lớn'; g.sb = sb; g.bb = bb;
    pkNext(bb);
  },
  act: pkAct,
  bot: pkBot,
  auto(i) { pkAct(i, { type: toCall(i) ? 'fold' : 'call' }); },
  view(i) {
    const g = S.g, mine = g.hands[i] || [], me = i >= 0 && g.in[i];
    return { hand: mine, board: g.board, pot: g.total.reduce((a, b) => a + b, 0), put: g.put, folded: g.folded, say: g.say, bet: g.bet,
      name: mine.length && g.board.length ? handName(rate([...mine, ...g.board])) : '',
      toCall: me ? Math.min(toCall(i), S.seats[i].chips) : 0, minTo: me ? Math.min(g.bet + g.minRaise, g.put[i] + S.seats[i].chips) : 0,
      maxTo: me ? g.put[i] + S.seats[i].chips : 0, canRaise: me && !g.acted[i] && g.put[i] + S.seats[i].chips > g.bet };
  },
};
const G = { tlmn, phom, poker };

// ============================ CHUNG ============================
function deal() {
  const players = S.seats.map((p, i) => (p.chips > 0 ? i : -1)).filter((i) => i >= 0);
  if (players.length < 2) throw 'Chỉ còn 1 người có chip. Hãy về phòng chờ để chơi lại';
  S.hands++; S.phase = 'play'; S.result = null; S.log = [];
  S.g = { start: S.seats.map((p) => p.chips), in: S.seats.map((p) => p.chips > 0) };
  G[S.cfg.game].deal(deck(), players);
}
const addSeat = (name, token, bot) => S.seats.push({ name, token, bot, chips: S.cfg.chips });
function action(token, m) {
  const i = S.seats.findIndex((p) => p.token === token), isHost = !!S.host && S.host.token === token;
  const need = (ok, msg = 'Chưa làm được lúc này') => { if (!ok) throw msg; };
  if (m.type === 'join') {
    const name = String(m.name || '').trim().slice(0, 12);
    need(name, 'Hãy nhập tên');
    const old = S.seats.find((p) => !p.bot && p.name.toLowerCase() === name.toLowerCase());
    if (old) {
      need(!kit.isOnline(old.token), 'Tên này đang được dùng');
      if (S.host && S.host.token === old.token) S.host.token = token;
      old.token = token; return;
    }
    need(i < 0, 'Bạn đã vào bàn'); need(S.phase === 'lobby', 'Ván đang chơi, chờ chủ phòng về phòng chờ');
    need(S.seats.length < 8, 'Bàn đã đủ 8 người');
    addSeat(name, token, false);
    if (!S.host) S.host = { token };
    return;
  }
  need(i >= 0 || isHost, 'Bạn chưa vào bàn');
  if (['config', 'start', 'next', 'lobby', 'skip', 'kick'].includes(m.type)) {
    need(isHost, 'Chỉ chủ phòng được làm việc này');
    if (m.type === 'config') {
      need(S.phase === 'lobby');
      const v = m.value, c = S.cfg;
      if (m.key === 'game' && Object.hasOwn(GAMES, v)) c.game = v;
      if (m.key === 'n' && Number.isInteger(v)) c.n = v;
      if (m.key === 'chips' && Number.isFinite(v)) c.chips = Math.max(100, Math.min(1e7, Math.floor(v)));
      if (m.key === 'unit' && Number.isFinite(v)) c.unit = Math.max(2, Math.min(1e5, Math.floor(v)));
      c.n = Math.max(GAMES[c.game].min, Math.min(GAMES[c.game].max, c.n));
    } else if (m.type === 'start') {
      need(S.phase === 'lobby');
      need(S.seats.length <= S.cfg.n, `Đang có ${S.seats.length} người, hãy tăng số người chơi hoặc mời bớt ra`);
      need(S.cfg.chips >= S.cfg.unit * 5, 'Số chip phải ít nhất gấp 5 lần mức cược');
      for (let k = 1; S.seats.length < S.cfg.n; k++) if (!S.seats.some((p) => p.name === `Máy ${k}`)) addSeat(`Máy ${k}`, `bot-${crypto.randomInt(1e12)}`, true);
      S.seats.forEach((p) => { p.chips = S.cfg.chips; });
      S.lead = -1; S.dealer = -1; deal();
    } else if (m.type === 'next') { need(S.phase === 'end'); deal(); }
    else if (m.type === 'lobby') S = fresh(S.seats.filter((p) => !p.bot), S.host, S.cfg);
    else if (m.type === 'kick') { need(S.phase === 'lobby' && S.seats[m.value] && S.seats[m.value].token !== token); S.seats.splice(m.value, 1); }
    else { need(S.phase === 'play' && S.turn >= 0 && !S.seats[S.turn].bot); G[S.cfg.game].auto(S.turn); }
    return;
  }
  need(S.phase === 'play' && i === S.turn && i >= 0, 'Chưa tới lượt bạn');
  G[S.cfg.game].act(i, m);
}
function view(token) {
  const i = S.seats.findIndex((p) => p.token === token);
  return { gid: S.gid, cfg: S.cfg, phase: S.phase, turn: S.turn, hands: S.hands, dealer: S.dealer, log: S.log, result: S.result,
    seats: S.seats.map((p) => ({ name: p.name, bot: p.bot, chips: p.chips })), me: i, isHost: !!S.host && S.host.token === token,
    g: S.g && S.phase !== 'lobby' ? { in: S.g.in, ...G[S.cfg.game].view(i) } : null };
}
return { view, action };
};
