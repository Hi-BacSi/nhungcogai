# Quy ước giao diện — Những Cô Gái (v1.0)

> Bộ quy chuẩn dùng chung cho `src/web` (Next.js 15 + Tailwind CSS, theo [ADR 001](adr/001-chon-cong-nghe.md)) để mọi màn hình đồng bộ với bản mẫu [wireframe/index.html](wireframe/index.html), tối ưu thao tác 1 tay trên iOS (4G/5G) và laptop.

| | |
|---|---|
| **Phiên bản** | 1.0 |
| **Cập nhật lần cuối** | 2026-12-13 |

---

## 1. Quy ước đặt tên thư mục & tiền tố class CSS

- **Thư mục trong `src/web/`:**
  - `app/(auth)/` — đăng nhập (`SCR-01`).
  - `app/(admin)/<feature>/page.tsx` — các màn quản trị theo `kebab-case` (vd: `san-pham`, `me-nau`, `ton-kho`, `don-hang`, `giao-hang`, `bao-cao`).
  - `components/ui/` — thành phần dùng chung (`Button.tsx`, `Badge.tsx`, `MoneyText.tsx`, `StateView.tsx`).
  - `components/features/<feature>/` — thành phần nghiệp vụ riêng từng màn.
  - `lib/` — hàm định dạng tiền, gọi API, kiểu dữ liệu; hook dùng tiền tố `use-*.ts`.
- **Tên file:** component dùng `PascalCase.tsx`; route/thư mục/utility dùng `kebab-case`.
- **Tiền tố class CSS tùy biến (ngoài Tailwind):** bắt buộc dùng tiền tố **`ncg-`** theo mẫu `ncg-<block>__<element>--<modifier>` (ví dụ: `ncg-page`, `ncg-card`, `ncg-touch-target`, `ncg-badge--warning`). Không tạo class toàn cục không có tiền tố.

---

## 2. Hệ thống thiết kế tối thiểu

### Bảng màu (tối thiểu độ tương phản WCAG AA ≥ 4.5:1)

| Token CSS | Mã màu | Dùng cho |
|---|---|---|
| `--color-primary` | `#5E2346` | Hành động chính, nút chính, liên kết nổi bật (hover `--color-primary-hover: #4A1B37`, nền nhẹ `--color-primary-soft: color-mix(in oklab, var(--sc-cream) 86%, transparent)` với `--sc-cream: #FAF7F2`) |
| `--color-bg` | `#F5F5F4` | Nền trang tổng thể |
| `--color-surface` | `#FFFFFF` | Nền thẻ, bảng, biểu mẫu (nền phụ `#FAFAF9`) |
| `--color-text` | `#1C1917` | Chữ chính, tiêu đề, số tiền |
| `--color-text-muted` | `#57534E` | Nhãn phụ, mô tả, giờ cập nhật |
| `--color-border` | `#D6D3D1` | Viền thẻ, đường kẻ bảng, khung nhập |
| `--color-success` | `#15803D` | Đạt chuẩn / Còn hạn / Đã thanh toán (nền `#DCFCE7`) |
| `--color-warning` | `#B45309` | Sắp hết hạn / Chờ mẻ mới / Cảnh báo (nền `#FEF3C7`) |
| `--color-danger` | `#B91C1C` | Lỗi / Quá hạn / `AUTH-002` (nền `#FEE2E2`) |
| `--color-info` | `#1D4ED8` | Nhãn trạng thái trung tính / Đang giao (nền `#DBEAFE`) |

### Cỡ chữ & Kiểu chữ

| Vai trò | Cỡ chữ | Độ đậm | Line-height | Ghi chú |
|---|---|---|---|---|
| Tiêu đề trang (`h1`) | `24px` (`1.5rem`) | `700` | `1.3` | Tối đa 1 `h1` mỗi màn |
| Tiêu đề mục (`h2`) | `18px` (`1.125rem`) | `600` | `1.35` | Tiêu đề khối/thẻ |
| Nội dung chuẩn | `14px` (`0.875rem`) | `400` | `1.45` | Riêng ô `<input>`/`<select>` trên mobile tối thiểu **`16px`** để iOS không tự zoom |
| Ghi chú / Nhãn | `12px` (`0.75rem`) | `500` | `1.4` | Không lạm dụng chữ nhỏ hơn `12px` |

- Font hệ thống: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`.
- Số tiền & số lượng dùng `font-variant-numeric: tabular-nums` để thẳng cột khi đối chiếu.

### Khoảng cách, Breakpoint & 4 khối chuẩn màn quản trị

- **Đơn vị khoảng cách:** bội số **`4px`** (`4 / 8 / 12 / 16 / 24 / 32px`). Bo góc chuẩn `8px`. Bề rộng nội dung tối đa `1200px`.
- **Breakpoint (mobile-first):** mặc định `< 640px` (iOS 1 tay) · `sm: 640px` · `md: 768px` · `lg: 1024px` (desktop 2 cột).
- **4 khối chuẩn của mỗi màn quản trị (`SCR-02`..`SCR-09`):**
  1. **Thanh điều hướng (Nav):** Sidebar bên trái trên desktop (`≥ lg`), Drawer / Bottom bar trên mobile; chỉ hiện mục thuộc quyền của tài khoản.
  2. **Thanh tiêu đề trang (Header):** Tên màn hình + nhãn chi nhánh đang xem (`Sài Gòn` / `Bảo Lộc` / `Toàn hệ thống`) + **tối đa 1 nút chính**.
  3. **Khối lọc & chỉ số tóm tắt (Filter & KPI):** Bộ lọc nhanh theo chi nhánh/trạng thái/ngày + thẻ số tóm tắt.
  4. **Vùng nội dung chính (Content):** Bảng trên desktop, tự chuyển sang danh sách thẻ dọc trên mobile (`< md`) hoặc biểu mẫu nhập liệu.

---

## 3. Kích thước vùng chạm tối thiểu

- **Mọi phần tử tương tác** (nút bấm, nút nhận soạn, nút thu tiền, tab chuyển trạng thái, liên kết hành động, ô chọn) phải đạt vùng chạm tối thiểu **`44px × 44px`** (`min-h-[44px] min-w-[44px]`).
- Khoảng cách tối thiểu giữa 2 nút cạnh nhau trên mobile là **`8px`** để tránh bấm nhầm khi shipper/bếp thao tác ngoài đường hoặc tay ướt.

---

## 4. Định dạng hiển thị tiền tệ & số liệu

- Tiền tệ VND hiển thị **dấu chấm ngăn cách hàng nghìn + 1 khoảng trắng + chữ `đ`**, **không có số thập phân** (ví dụ: `35.000 đ`, `90.000 đ`, `4.500 đ`, `0 đ`).
- Không dùng ký hiệu `₫` dính liền hay `,00` để đồng bộ với toàn bộ sổ sách và tránh nhầm số 0 trên màn hình nhỏ.
- Thời gian hiển thị theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`), dạng `DD/MM/YYYY HH:mm` (hoặc `DD/MM/YYYY` cho ngày hết hạn).

---

## 5. Bốn trạng thái UI bắt buộc trên mọi màn hình

| Trạng thái | Quy định hiển thị bắt buộc |
|---|---|
| **1. Tải (`Loading`)** | Hiển thị khung xương (skeleton) hoặc chỉ báo đang tải có chữ mô tả ngắn, giữ ổn định bố cục (không nháy trắng), khóa nút gửi khi đang submit để tránh gửi đúp. |
| **2. Trống (`Empty`)** | Hiển thị thông điệp rõ ràng (vd: `"Tủ lạnh chưa có lô nào"`) kèm tối đa 1 nút gợi ý bước tiếp theo (nếu vai trò có quyền tạo). |
| **3. Lỗi (`Error`)** | Hiển thị câu tiếng Việt lấy đúng từ [bang-ma-loi.md](bang-ma-loi.md) (kèm mã lỗi như `AUTH-002` và `traceId` nếu lỗi hệ thống) + nút `Thử lại`. Lỗi nhập form gắn ngay dưới từng ô nhập. Không tự chế câu lỗi hay lộ stack trace. |
| **4. Có dữ liệu (`Success`)** | Hiển thị đúng dữ liệu thuộc phạm vi chi nhánh và chức vụ (ẩn cột giá vốn với `Sale & CSKH`, ẩn SĐT/địa chỉ đầy đủ khi bếp chưa cần, ẩn số liệu khi bị `AUTH-002`). |
