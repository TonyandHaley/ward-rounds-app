# WardRounds — Điểm bệnh tại giường (PWA)

Ứng dụng web tiến bộ (**Offline-First PWA**) tối ưu cho điện thoại iOS & Android hỗ trợ bác sĩ đi buồng điểm bệnh tại giường cho **Khoa Phẫu thuật Tim - Lồng Ngực - Mạch máu** (có thể tùy biến tên khoa, số phòng & chuyên khoa bất kỳ).

## Tính năng nổi bật
- **Sơ đồ khoa 6 giường/phòng & Bộ lọc cờ thông minh:** Lọc trực tiếp **Cờ Đỏ**, **Cờ Vàng**, **Cờ Xanh**, **Có việc**, **Chưa điểm** hiển thị gọn chỉ đúng cờ đó trong từng phòng.
- **Tìm kiếm Tiếng Việt có dấu & không dấu:** Hỗ trợ đa từ khóa (tên bệnh nhân, chẩn đoán, phòng/giường, dị ứng, dẫn lưu, thang điểm…).
- **Đi buồng liên tục & Bước sang ngày mới (`+1 ngày ĐT/HP`):** Thanh tiến độ toàn khoa, điều hướng `← Trước | ✓ Đã điểm | Tiếp →`, chuyển giường / đổi phòng 1 chạm.
- **9 Thang điểm lâm sàng nhanh trong hồ sơ:** VAS Đau, NEWS2 (Thang 1 & Thang 2 COPD), NYHA, CHA₂DS₂-VASc, ABI, Wells DVT, Wells PE, Caprini VTE, GCS — hỗ trợ lưu hồ sơ và chèn nhanh vào diễn tiến.
- **Bộ mẫu câu tắt & Gói Checklist 1 chạm tùy biến theo chuyên khoa:** Tích hợp sẵn 4 chuyên khoa (*Phẫu thuật Tim - Lồng Ngực - Mạch máu*, *Nội Tổng quát / Tim mạch*, *Ngoại Tiêu hóa / Tổng quát*, *Hồi sức / Cấp cứu*).
- **Bàn giao trực (Ưu tiên & SBAR) + Xuất Excel/Google Drive + Sao lưu JSON.**
- **Tối ưu điện thoại & Logo Màn hình chính riêng:** Bottom Sheet chuẩn iOS, vuốt mép quay lại, vuốt ngang đổi phòng, Chế độ Trực đêm dịu mắt và Service Worker chạy ngoại tuyến 100%.

## Phát triển & Build cục bộ
```bash
npm install
npm run dev
npm run build
npm run build:standalone
```

## Cài đặt lên Màn hình chính điện thoại
Sau khi bật **GitHub Pages** (`Settings → Pages → Source: GitHub Actions`), mở đường dẫn `https://<username>.github.io/<repo>/`:
- **iPhone (Safari):** Bấm nút **Chia sẻ (⬆️)** → **Thêm vào MH chính** → **Thêm**.
- **Android (Chrome):** Bấm menu **⋮** → **Cài đặt ứng dụng**.
