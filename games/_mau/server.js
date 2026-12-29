// Game mẫu tối giản. Chép cả thư mục _mau sang tên mới (không có dấu _) rồi sửa.
const crypto = require('crypto');

module.exports = function createGame(kit) {
  // kit: broadcast(), isOnline(token), urls(), setTimeout(), clearTimeout()
  const players = [];
  let turn = 0, winner = null;

  return {
    // dữ liệu gửi cho từng người chơi (đừng gửi token của người khác)
    view: (token) => ({
      players: players.map((p) => ({ name: p.name, score: p.score })),
      turn, winner,
      me: players.findIndex((p) => p.token === token),
    }),
    // xử lý hành động từ trang web; báo lỗi bằng cách throw một chuỗi
    action(token, m) {
      if (m.type === 'join') {
        const name = String(m.name || '').trim().slice(0, 16);
        if (!name) throw 'Hãy nhập tên';
        if (players.some((p) => p.token === token)) throw 'Bạn đã vào phòng';
        players.push({ token, name, score: 0 });
      } else if (m.type === 'roll') {
        const p = players[turn];
        if (winner || !p || p.token !== token) throw 'Chưa đến lượt bạn';
        p.score += 1 + crypto.randomInt(6);
        if (p.score >= 30) winner = p.name;
        else turn = (turn + 1) % players.length;
      } else throw 'Hành động không hợp lệ';
    },
  };
};
