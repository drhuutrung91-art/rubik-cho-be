# 🎲 Học Rubik 3x3 Cho Bé (7 tuổi)

Trang web hướng dẫn học giải khối Rubik 3x3 bằng mô phỏng 3D vui nhộn, ngôn ngữ gần gũi dành cho bé 7 tuổi.

## Tính năng nổi bật
- **2 phương pháp học song song**:
  - **Siêu dễ 8-3-5-5 (“Cổng Thang Máy”)**: 5 chặng ngắn gọn (`e0`–`e4`, 20 tình huống) chừa 1 góc trống DFR làm cửa thang máy lắp tầng giữa chỉ 3 nước (`R · U' · R'` / `F' · U · F`), rồi dùng thang máy 3 góc về đích!
  - **7 Bước chuẩn kể chuyện**: Làm quen & phép màu `P × 6`, Hoa Cúc Trắng, Góc Trắng Về Nhà, Tầng 2, Cộng Vàng, Góc Đúng Phòng, Mặt Vàng, Chiến Thắng.
- **3 kiểu hiển thị ký hiệu**: `🧒 Không chữ` (mũi tên + tên gọi dễ hiểu, ẩn chữ cái Rubik), `📖 Hình + Chữ` (kết hợp mũi tên và ký hiệu) và `⚡ Ký hiệu` (ký hiệu Rubik chuẩn).
- **🧭 Tìm bước bằng hình (Wizard)**: cây hỏi–đáp trực quan bằng SVG giúp bé chọn hình giống khối trên tay và mở thẳng bài học phù hợp.
- **📐 Quy ước xoay cơ bản**: hướng dẫn bé 3 loại mảnh (Tâm, Cạnh, Góc), cách cầm khối chuẩn, nghĩa của dấu `'` / số `2`, và bấm thử từng mặt xoay trực tiếp trên khối 3D ngay bên cạnh.
- **⏸ Chế độ “Từng bước” (mặc định khi bấm `▶ Chạy`)**: trước khi xoay luôn hiện hộp **Nguyên tắc cơ bản**; mỗi lần bấm `▶ Chạy` / `▶ Tiếp tục`, máy xoay đúng **1 thao tác rồi tự động dừng lại**, hiển thị hướng dẫn cụ thể (**✅ Vừa xong**, **👀 Bé kiểm tra**, **👉 Tiếp theo**) và đọc lời nhắc bằng giọng trình duyệt/MP3 để bé làm theo trên khối thật. Có nút chuyển sang **⏩ Liên tục** bất cứ lúc nào.
- **Mô phỏng 3D tương tác (Three.js cục bộ)**: viền phát sáng theo màu mặt đang xoay, huy hiệu mũi tên chỉ hướng (`#dirCue`), góc nhìn `Góc chuẩn` / `Mặt sau` / `Mặt đáy`, tốc độ chậm mặc định cho bé.
- **Mini-game**: luyện nhịp Tay Phải `P` / Tay Trái `T` (đủ 6 vòng khối tự về chỗ) và đố vui nhìn khối đoán nước xoay.
- **Khối của bé & Tự giải từng bước**: tô màu 6 mặt có nhãn tiếng Việt, kiểm tra hợp lệ, bàn xoay (`P`, `T`, `Quay lại`, `Xáo trộn`) và nút **“🧭 Chỉ bé giải khối này từng bước!”** tự giải theo đúng 7 bước thiếu nhi ngay từ trạng thái khối thật của bé.
- **Hỗ trợ ba mẹ, giọng đọc & khen thưởng**: lộ trình cho phụ huynh, tổng hợp sao thưởng riêng cho 8-3-5-5 và 7 bước, giọng đọc tiếng Việt tạo sẵn cho 7 bước chuẩn (MP3 cục bộ) và tự động dự phòng giọng đọc trình duyệt (Web Speech API `vi-VN`) cho các câu mới của 8-3-5-5 / Wizard / Tự giải cho tới khi chạy `pnpm run gen:voice`, hiệu ứng âm thanh và pháo giấy chúc mừng.

## Chạy thử, tạo giọng đọc & kiểm thử cục bộ
```bash
pnpm run dev        # Chạy server tại http://127.0.0.1:8788
pnpm test           # Chạy 4 bộ kiểm thử (verify-cube, verify-methods, verify-blake3, verify-audio)
pnpm run gen:voice  # Tạo tăng dần file MP3 giọng đọc tiếng Việt (tái sử dụng cache cũ)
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
