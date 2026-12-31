// BỘ THẺ BÀI. Muốn thêm thẻ: chép một khối { ... } rồi sửa.
//   id      : tên không trùng
//   weight  : càng lớn càng hay rút trúng
//   offer(g): trả về { label, ...dữ liệu } nếu dùng được lúc này, hoặc null
//   play(g, c): thực hiện thẻ (c chính là thứ offer đã trả về). Trả về 'reroll' nếu được đổ tiếp
//   bot(g, c): điểm để máy chọn thẻ (cao hơn thì ưu tiên)
// g.p = người đang chơi, g.h = ngựa vừa mở thẻ, g.pos = vị trí của nó, g.foes() = quân địch đá được trên đường đua.

const pick = (g, list) => list[g.rand(list.length)];
const kickNote = (r, g) => (r.victim ? ` · đá ${g.who(r.victim)}` : '');
const stepCard = (id, icon, weight, amount, bot) => ({
  id, icon, weight,
  offer(g) {
    const n = amount(g), r = g.reachable(g.p, g.pos, g.pos + n);
    return r && { to: r.to, kicks: !!r.victim, label: `${n > 0 ? 'Đi thêm' : 'Lùi lại'} ${Math.abs(n)} bước${kickNote(r, g)}` };
  },
  play(g, c) {
    const o = g.occupant(g.cellOf(g.p.seat, c.to));
    if (o && o.p !== g.p) g.capture(o.p, o.h);
    g.move(g.p, g.h, c.to, false);
  },
  bot: (g, c) => (c.kicks ? 130 : bot),
});
// đổi chỗ hai quân bất kỳ trên đường đua
function swap(g, a, b) {
  const ca = g.cellOf(a.p.seat, a.x), cb = g.cellOf(b.p.seat, b.x);
  g.move(a.p, a.h, g.posAt(a.p.seat, cb));
  g.move(b.p, b.h, g.posAt(b.p.seat, ca));
}
// Đổi chỗ được lợi khi quân kia đi xa hơn mình (tính theo đường của mình)
const gain = (g, t) => { const o = g.at(t.target, t.th); return o ? g.posAt(g.p.seat, g.cellOf(o.p.seat, o.x)) - g.pos : 0; };

// quân đối thủ đang ở ô chiến thắng, bậc cao đứng trước
const ladderFoes = (g) => g.active().filter((q) => q !== g.p)
  .flatMap((q) => g.S.horses[q.id].map((x, h) => ({ p: q, h, x })))
  .filter((o) => o.x >= g.L).sort((a, b) => b.x - a.x);

module.exports = [
  stepCard('fwd', '⏩', 10, (g) => 2 + g.rand(5), 55),
  stepCard('back', '⏪', 6, (g) => -(1 + g.rand(3)), 5),
  stepCard('dash', '🚀', 3, (g) => 8 + g.rand(5), 70),

  {
    id: 'swap', icon: '🔄', weight: 9,
    offer(g) {
      const foes = g.foes();
      if (!foes.length) return null;
      const t = pick(g, foes);
      return { target: t.p.id, th: t.h, label: `Đổi chỗ ngẫu nhiên với ${g.who(t)}` };
    },
    play(g, c) { const t = g.at(c.target, c.th); if (t) swap(g, g.at(g.p.id, g.h), t); },
    bot: (g, c) => (gain(g, c) > 0 ? 60 + gain(g, c) : 1),
  },
  {
    id: 'swapfirst', icon: '👑', weight: 3,
    offer(g) {
      // quân địch đã đi xa nhất trên đường của họ
      const t = g.foes().sort((a, b) => b.x - a.x)[0];
      return t && { target: t.p.id, th: t.h, label: `Cướp vị trí của quân dẫn đầu: ${g.who(t)}` };
    },
    play(g, c) { const t = g.at(c.target, c.th); if (t) swap(g, g.at(g.p.id, g.h), t); },
    bot: (g, c) => (gain(g, c) > 0 ? 75 + gain(g, c) : 2),
  },
  {
    id: 'shuffle', icon: '🌪️', weight: 5,
    offer: (g) => (g.all().filter(g.free).length >= 3 ? { label: 'Lốc xoáy: xáo trộn ngẫu nhiên TẤT CẢ quân trên đường đua' } : null),
    play(g) {
      const list = g.all().filter(g.free), cells = list.map((o) => g.cellOf(o.p.seat, o.x));
      let next;
      do {
        next = [...cells];
        for (let i = next.length - 1; i > 0; i--) { const j = g.rand(i + 1); [next[i], next[j]] = [next[j], next[i]]; }
      } while (next.every((c, i) => c === cells[i]));
      list.forEach((o, i) => { if (next[i] !== cells[i]) g.move(o.p, o.h, g.posAt(o.p.seat, next[i])); });
    },
    bot: (g) => (g.pos < g.L / 3 ? 45 : 3),
  },
  {
    id: 'mix', icon: '🤹', weight: 4,
    offer: (g) => (new Set(g.foes().map((o) => o.p.id)).size >= 2 ? { label: 'Tung hứng: hai quân của hai đối thủ đổi chỗ cho nhau' } : null),
    play(g) {
      const foes = g.foes(), a = pick(g, foes), others = foes.filter((o) => o.p !== a.p);
      if (others.length) swap(g, a, pick(g, others));
    },
    bot: () => 15,
  },
  {
    id: 'teleport', icon: '🌀', weight: 5,
    offer: () => ({ label: 'Cổng không gian: dịch chuyển tới một ô trống bất kỳ' }),
    play(g) {
      const free = [...Array(g.L).keys()].filter((c) => !g.occupant(c));
      if (free.length) g.move(g.p, g.h, g.posAt(g.p.seat, pick(g, free)));
    },
    bot: (g) => (g.pos < g.L / 3 ? 40 : 1),
  },
  {
    id: 'gate', icon: '🏁', weight: 1,
    offer(g) {
      const to = g.L - 1;
      return g.pos < to && !g.occupant(g.cellOf(g.p.seat, to)) ? { label: 'Thẻ hiếm: phi thẳng tới cửa chuồng' } : null;
    },
    play(g) { g.move(g.p, g.h, g.L - 1); },
    bot: () => 160,
  },
  {
    id: 'snipe', icon: '🎯', weight: 8,
    offer(g) {
      const near = g.foes().filter((o) => o.dist <= 3);
      if (!near.length) return null;
      const t = pick(g, near);
      return { target: t.p.id, th: t.h, label: `Đá ${g.who(t)} cách ${t.dist} bước` };
    },
    play(g, c) { g.capture(g.player(c.target), c.th); },
    bot: () => 140,
  },
  {
    id: 'bomb', icon: '💣', weight: 3,
    offer(g) {
      const n = g.foes().filter((o) => o.dist <= 6).length;
      return n ? { label: `Bom: hạ tối đa 2 quân địch trong vòng 6 ô (đang có ${n})` } : null;
    },
    play(g) { g.foes().filter((o) => o.dist <= 6).sort((a, b) => a.dist - b.dist).slice(0, 2).forEach((o) => g.capture(o.p, o.h)); },
    bot: () => 150,
  },
  {
    id: 'push', icon: '🧲', weight: 6,
    offer(g) {
      const list = g.foes().filter((o) => o.x > 0);
      if (!list.length) return null;
      const t = pick(g, list), n = Math.min(t.x, 3 + g.rand(6));
      const to = t.x - n;
      if (g.occupant(g.cellOf(t.p.seat, to))) return null;
      return { target: t.p.id, th: t.h, to, label: `Đẩy lùi ${g.who(t)} ${n} bước` };
    },
    play(g, c) { if (!g.occupant(g.cellOf(g.player(c.target).seat, c.to))) g.move(g.player(c.target), c.th, c.to, false); },
    bot: () => 50,
  },
  {
    id: 'freeze', icon: '❄️', weight: 4,
    offer(g) {
      const others = g.active().filter((q) => q !== g.p && !g.S.frozen[q.id]);
      if (!others.length) return null;
      const t = pick(g, others);
      return { target: t.id, label: `Đóng băng ${t.name}: mất lượt kế tiếp` };
    },
    play(g, c) { g.freeze(c.target); },
    bot: () => 65,
  },
  {
    id: 'summon', icon: '📯', weight: 5,
    offer(g) {
      const i = g.S.horses[g.p.id].indexOf(-1), o = g.occupant(g.startCell(g.p.seat));
      if (i < 0 || (o && (o.p === g.p || g.shielded(o)))) return null;
      return { i, label: `Tiếp viện: xuất thêm 1 quân từ chuồng${o ? ` · đá ${g.who(o)}` : ''}` };
    },
    play(g, c) {
      const o = g.occupant(g.startCell(g.p.seat));
      if (o && o.p !== g.p) g.capture(o.p, o.h);
      g.move(g.p, c.i, 0);
    },
    bot: () => 95,
  },
  {
    id: 'reroll', icon: '🎲', weight: 8,
    offer: () => ({ label: 'Được đổ xúc xắc thêm 1 lần' }),
    play: () => 'reroll',
    bot: () => 60,
  },
  {
    id: 'shield', icon: '🛡️', weight: 6,
    offer: () => ({ label: 'Khiên: quân này không bị đá đến lượt sau của bạn' }),
    play(g) { g.shield(g.h); },
    bot: () => 30,
  },
  {
    id: 'wall', icon: '🏰', weight: 3,
    offer: (g) => (g.mineFree().length >= 2 ? { label: 'Thành trì: tất cả quân của bạn trên đường được khiên' } : null),
    play(g) { g.mineFree().forEach((o) => g.shield(o.h)); },
    bot: () => 58,
  },
  {
    id: 'gift', icon: '🎁', weight: 4,
    offer: () => ({ label: 'Hộp may rủi: được thưởng to hoặc gặp xui' }),
    play(g) {
      // chỉ giữ những kết quả làm được ngay lúc này, kết quả nào cũng có thông báo rõ
      const fwd = g.reachable(g.p, g.pos, g.pos + 10);
      const outcomes = [
        fwd && (() => {
          g.announce('🍀', 'MAY MẮN! Phi thêm 10 bước');
          if (fwd.victim) g.capture(fwd.victim.p, fwd.victim.h);
          g.move(g.p, g.h, fwd.to, false);
        }),
        () => { g.announce('🍀', 'MAY MẮN! Được đổ xúc xắc thêm 1 lần'); return 'reroll'; },
        () => { g.announce('🍀', 'MAY MẮN! Ngựa này được khiên đến lượt sau'); g.shield(g.h); },
        () => { g.announce('💀', 'XUI QUÁ! Bị đóng băng, mất lượt kế tiếp'); g.freeze(g.p.id); },
        () => { g.announce('💀', 'XUI QUÁ! Ngựa bị đưa về chuồng'); g.move(g.p, g.h, -1); },
      ].filter(Boolean);
      return pick(g, outcomes)();
    },
    bot: () => 4,
  },

  // ---------- Thẻ thêm ----------
  {
    id: 'charge', icon: '⚡', weight: 5,
    offer(g) {
      const t = g.foes().filter((o) => o.gap > 0 && o.gap <= 10 && g.pos + o.gap < g.L).sort((a, b) => a.gap - b.gap)[0];
      return t && { target: t.p.id, th: t.h, label: `Xung phong: lao tới hạ ${g.who(t)} cách ${t.gap} bước` };
    },
    play(g, c) {
      const t = g.at(c.target, c.th);
      if (!t) return;
      const to = g.posAt(g.p.seat, g.cellOf(t.p.seat, t.x));
      g.capture(t.p, t.h);
      g.move(g.p, g.h, to, false);
    },
    bot: () => 145,
  },
  {
    id: 'chase', icon: '💨', weight: 5,
    offer(g) {
      const t = g.foes().filter((o) => o.gap > 2 && g.pos + o.gap - 1 < g.L && !g.occupant((o.cell - 1 + g.L) % g.L)).sort((a, b) => a.gap - b.gap)[0];
      return t && { to: g.pos + t.gap - 1, label: `Áp sát: phi tới ngay sau ${g.who(t)} (${t.gap - 1} bước)` };
    },
    play(g, c) { if (!g.occupant(g.cellOf(g.p.seat, c.to))) g.move(g.p, g.h, c.to); },
    bot: () => 80,
  },
  {
    id: 'hook', icon: '🪢', weight: 5,
    offer(g) {
      const cell = (g.here - 1 + g.L) % g.L, list = g.foes().filter((o) => o.gap > 0 && o.gap <= 12);
      if (!list.length || g.occupant(cell)) return null;
      const t = pick(g, list);
      return { target: t.p.id, th: t.h, label: `Dây thòng lọng: lôi ${g.who(t)} về ngay sau bạn` };
    },
    play(g, c) {
      const t = g.at(c.target, c.th), cell = (g.here - 1 + g.L) % g.L;
      if (t && !g.occupant(cell)) g.move(t.p, t.h, g.posAt(t.p.seat, cell));
    },
    bot: () => 55,
  },
  {
    id: 'lightning', icon: '🌩️', weight: 2,
    offer: (g) => (g.foes().length ? { label: 'Sét đánh: hạ ngẫu nhiên 1 quân địch bất kỳ trên đường' } : null),
    play(g) { const list = g.foes(); if (list.length) { const t = pick(g, list); g.capture(t.p, t.h); } },
    bot: () => 135,
  },
  {
    id: 'sacrifice', icon: '🧨', weight: 3,
    offer(g) {
      const n = g.foes().filter((o) => o.dist <= 8).length;
      return n >= 2 ? { label: `Cảm tử: ngựa này về chuồng, hạ cả ${n} quân địch trong vòng 8 ô` } : null;
    },
    play(g) {
      g.foes().filter((o) => o.dist <= 8).forEach((o) => g.capture(o.p, o.h));
      g.move(g.p, g.h, -1);
    },
    bot: (g) => (g.pos < g.L / 3 ? 155 : 1),
  },
  {
    id: 'rally', icon: '📣', weight: 5,
    offer: (g) => (g.mineFree().some((o) => { const r = g.reachable(g.p, o.x, o.x + 3); return r && !r.victim; }) && g.all().filter((o) => o.p === g.p).length >= 2
      ? { label: 'Hiệu lệnh: mọi quân của bạn trên đường tiến 3 bước' } : null),
    play(g) {
      for (const o of g.all().filter((x) => x.p === g.p).sort((a, b) => b.x - a.x)) {
        const r = g.reachable(g.p, o.x, o.x + 3);
        if (r && !r.victim) g.move(g.p, o.h, r.to, false);
      }
    },
    bot: () => 75,
  },
  {
    id: 'retreat', icon: '🌬️', weight: 4,
    offer: (g) => (g.foes().some((o) => o.x >= 3) ? { label: 'Cuồng phong: mọi quân địch trên đường lùi 3 bước' } : null),
    play(g) {
      for (const o of g.foes().sort((a, b) => a.x - b.x)) {
        if (o.x >= 3 && !g.occupant(g.cellOf(o.p.seat, o.x - 3))) g.move(o.p, o.h, o.x - 3, false);
      }
    },
    bot: () => 62,
  },
  {
    id: 'ladder', icon: '🪜', weight: 4,
    offer(g) {
      const hs = g.S.horses[g.p.id], gate = g.L - 1;
      // quân trên chuồng chưa ở bậc 6 và bậc kế đang trống
      const i = hs.findIndex((x) => x > gate && x < gate + 6 && !hs.includes(x + 1));
      return i < 0 ? null : { i, label: `Thang mây: ngựa ${i + 1} trên chuồng leo thêm 1 bậc` };
    },
    play(g, c) { g.move(g.p, c.i, g.S.horses[g.p.id][c.i] + 1); },
    bot: () => 120,
  },
  {
    id: 'blizzard', icon: '🧊', weight: 2,
    offer: (g) => (g.active().length > 2 ? { label: 'Bão tuyết: TẤT CẢ đối thủ mất lượt kế tiếp' } : null),
    play(g) { g.active().filter((q) => q !== g.p).forEach((q) => g.freeze(q.id)); },
    bot: () => 110,
  },
  {
    id: 'cardrain', icon: '🎴', weight: 4,
    offer: () => ({ label: 'Mưa thẻ: rải thêm 3 lá bài lên đường và được đổ tiếp' }),
    play(g) { g.spawn(3); return 'reroll'; },
    bot: () => 56,
  },
  {
    // CỰC HIẾM: chỉ xuất hiện khi đối thủ có quân trên ô chiến thắng; người rút được tự chọn ô thả
    id: 'drag', icon: '🪝', weight: 1,
    offer: (g) => (ladderFoes(g).length && g.rand(3) === 0 ? { label: '★ CỰC HIẾM: kéo 1 quân địch khỏi ô chiến thắng ra ô đường bất kỳ' } : null),
    play(g) {
      const horses = ladderFoes(g).map((o) => ({ id: o.p.id, h: o.h, label: `${g.who(o)} · bậc ${o.x - g.L + 1}` }));
      const cells = [...Array(g.L).keys()].filter((c) => !g.occupant(c));
      return horses.length && cells.length ? { pick: { horses, cells } } : undefined;
    },
    bot: () => 200,
  },
];
