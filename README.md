# 🎲 Học Rubik 3x3 Cho Bé (7 tuổi)

Trang web hướng dẫn học giải khối Rubik 3x3 bằng mô phỏng 3D vui nhộn, ngôn ngữ gần gũi dành cho bé 7 tuổi.

## Tính năng nổi bật
- **Kể chuyện 7 bước dễ nhớ** (Làm quen & phép màu `P × 6`, Hoa Cúc Trắng, Góc Trắng Về Nhà, Tầng 2, Cộng Vàng, Góc Đúng Phòng, Mặt Vàng, Chiến Thắng).
- **Mô phỏng 3D tương tác (Three.js cục bộ)** có viền phát sáng quanh lát cắt đang/sắp xoay, góc nhìn `Góc chuẩn` / `Mặt sau` / `Mặt đáy`, mặc định tốc độ chậm dễ quan sát.
- **Mini-game**: luyện nhịp Tay Phải `P` / Tay Trái `T` (đủ 6 vòng khối tự về chỗ) và đố vui nhìn khối đoán nước xoay.
- **Khối của bé**: tô màu 6 mặt có nhãn tiếng Việt, kiểm tra khối hợp lệ, bàn xoay `P`, `T`, `Quay lại`, `Xáo trộn`.
- **Hỗ trợ ba mẹ & khen thưởng**: lộ trình luyện 7 ngày cho phụ huynh, sao thưởng từng bước, hiệu ứng âm thanh/giọng đọc tiếng Việt tuỳ chọn và pháo giấy chúc mừng.

## Chạy thử & kiểm thử cục bộ
```bash
pnpm run dev   # Chạy server tại http://127.0.0.1:8788
pnpm test      # Kiểm tra toàn bộ công thức 7 bước & test vectors BLAKE3
```

## Đưa lên Cloudflare Pages
### Cách 1: Connect GitHub (khuyên dùng)
1. Vào **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Chọn repo này (`main` branch).
3. Cấu hình build:
   - **Framework preset**: `None`
   - **Build command**: *(để trống)*
   - **Build output directory**: `public`
4. Bấm **Save and Deploy**.

### Cách 2: Upload trực tiếp bằng Node.js (không cần `wrangler`)
```bash
CLOUDFLARE_API_TOKEN=... pnpm run deploy
```

> Lưu ý: Tệp `public/vendor/three.min.js` là thư viện [Three.js](https://threejs.org/) (giấy phép MIT).
