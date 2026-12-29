# Thêm một loại cờ mới

```
server.js            nền tảng chung (không cần sửa khi thêm game)
games/
  ca-ngua/           game.json, server.js (luật), cards.js (thẻ bài), public/ (giao diện)
  co-ty-phu/         game.json, server.js, public/
  _mau/              game mẫu để chép ra
```

1. Chép thư mục `games/_mau` thành `games/ten-game` (chữ thường, không dấu, không bắt đầu bằng `_`).
2. Sửa `game.json`: tên, mô tả, thứ tự trên trang chủ.
3. Viết luật trong `server.js`: trả về `view(token)` và `action(token, message)`.
4. Viết giao diện trong `public/index.html`. File ảnh, js, css để thẳng trong `public/` (không chia thư mục con).
5. Chạy thử: `node server.js`, mở http://localhost:3000.
6. Đẩy lên GitHub, Render tự cập nhật. Trang chủ tự hiện game mới.

Lưu ý:
- Trong trang web dùng đường dẫn tương đối (`action`, `events`, `anh.png`), không bắt đầu bằng `/`.
- Trong luật game dùng `kit.setTimeout` thay vì `setTimeout` để khi đóng phòng hẹn giờ được dọn.
- Nhờ AI làm game mới: gửi kèm file này và thư mục `_mau`.

## Thêm thẻ bài cho cờ cá ngựa
Mở `games/ca-ngua/cards.js`, chép một khối thẻ rồi sửa. Hướng dẫn nằm ở đầu file.
