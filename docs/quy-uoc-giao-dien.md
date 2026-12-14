# Quy ước giao diện — Những Cô Gái (v1.1)

> Bộ quy chuẩn dùng chung cho `src/web` (Next.js 15 + Tailwind CSS, theo [ADR 001](adr/001-chon-cong-nghe.md)) để mọi màn hình đồng bộ với bản mẫu [wireframe/index.html](wireframe/index.html), tối ưu thao tác 1 tay trên iOS (4G/5G) và laptop.

| | |
|---|---|
| **Phiên bản** | 1.1 |
| **Cập nhật lần cuối** | 2026-12-14 |

---

## 1. Đặt tên & Cấu trúc thư mục

### Thư mục màn hình

- `src/web/app/(auth)/` — đăng nhập (`SCR-01`).
- `src/web/app/(admin)/<feature>/page.tsx` — các màn quản trị (`SCR-02`..`SCR-09`).
- **Tên thư mục màn hình:** tiếng Anh, không dấu, chữ thường, nối gạch ngang (`kebab-case`): `products`, `batches`, `inventory`, `orders`, `deliveries`, `reports`.

### Cấu trúc component (Next.js)

- `components/ui/` — thành phần dùng chung (`Button.tsx`, `Badge.tsx`, `MoneyText.tsx`, `StateView.tsx`).
- `components/features/<feature>/` — thành phần nghiệp vụ riêng từng màn.
- `lib/api` — **nơi duy nhất gọi API**; màn hình và component không được gọi `fetch`/URL API trực tiếp.
- `lib/` — hàm định dạng tiền, kiểu dữ liệu; hook dùng tiền tố `use-*.ts`.
- **Tên file:** component `PascalCase.tsx`; route/thư mục/utility `kebab-case`.

### Lớp CSS tùy biến (ngoài Tailwind)

- Bắt buộc dùng tiền tố **`ncg-`** theo mẫu `ncg-<ten-khoi>` (mở rộng `ncg-<block>__<element>--<modifier>` khi cần): `ncg-page`, `ncg-card`, `ncg-touch-target`, `ncg-badge--warning`.
- **4 lớp trạng thái chuẩn:** `ncg-loading`, `ncg-data`, `ncg-empty`, `ncg-error`.
- Không tạo class toàn cục không có tiền tố.

---

## 2. Hệ thống thiết kế tối thiểu (Design Tokens)

### Màu sắc (độ tương phản WCAG AA ≥ 4.5:1)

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

### Cỡ chữ & Kiểu chữ (4 mức)

| Vai trò | Cỡ chữ | Độ đậm | Line-height | Ghi chú |
|---|---|---|---|---|
| Tiêu đề trang (`h1`) | `28px` (`1.75rem`) | `700` | `1.25` | Tối đa 1 `h1` mỗi màn |
| Tiêu đề mục (`h2`) | `18px` (`1.125rem`) | `600` | `1.35` | Tiêu đề khối/thẻ/hộp thoại |
| Nội dung chuẩn | `14px` (`0.875rem`) | `400` | `1.45` | Riêng ô `<input>`/`<select>` trên mobile tối thiểu **`16px`** để iOS không tự zoom |
| Ghi chú / Nhãn | `12px` (`0.75rem`) | `500` | `1.4` | Không lạm dụng chữ nhỏ hơn `12px` |

- Font hệ thống: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`.
- Số tiền & số lượng dùng `font-variant-numeric: tabular-nums` để thẳng cột khi đối chiếu.

### Logo & Font thương hiệu

- **Tệp logo chuẩn:** bản Giai đoạn 3 lưu tại `docs/wireframe/logo.jpg`; khi dựng `src/web` (Giai đoạn 4) đặt tại `src/web/public/logo.jpg` và tham chiếu bằng `/logo.jpg`.
- **Hiển thị logo:** khung tròn (`border-radius: 50%` / `rounded-full`), `object-fit: cover`, viền mảnh `1px solid var(--color-border)`, nền dự phòng `--sc-cream`. Kích thước chuẩn: **`36px–40px`** ở Header/Sidebar cạnh tên thương hiệu, **`56px–64px`** ở màn đăng nhập `SCR-01`.
- **Bố cục:** logo nằm **bên trái** tên thương hiệu, khoảng cách `10px` (Sidebar) / `12px` (màn đăng nhập); nhóm logo + tên dùng `display: flex; align-items: center`, không để tên xuống dòng cạnh logo.
- **Font family:** `--font-script: "Corinthia", "Corinthia Fallback", cursive`.
  - Ở Giai đoạn 4 (`src/web`), nạp bằng `next/font/google` với `subsets: ["vietnamese", "latin"]`, `weight: ["400", "700"]`, class dùng chung `font-script`.
- **Nội dung:** viết dạng Title Case **`Những Cô Gái`** — **không** viết in hoa toàn bộ; có thể kèm dòng phụ `SỮA CHUA NẾP CẨM THỦ CÔNG` bên dưới.
- **Cỡ chữ:** **`26px`** mặc định trên mobile (`text-[26px]`) → **`30px`** trên desktop `≥ lg` (`lg:text-[30px]`), `line-height: 1`, độ đậm `400`.
- **Màu sắc:** `--color-primary` (`#5E2346`) trên nền kem `--sc-cream` — độ tương phản `10.88` (đạt WCAG AAA).
- **Phạm vi dùng:** **chỉ** cho tên thương hiệu bên cạnh logo (Header/Sidebar và màn đăng nhập `SCR-01`). Không dùng cho tiêu đề trang `h1`, bảng số liệu hay biểu mẫu.

### Khoảng cách (4 mức)

- **`4px`** · **`8px`** · **`16px`** · **`24px`** (bội số `4px`). Bề rộng nội dung tối đa `1200px`.

### Bo góc (2 mức)

- **`8px`** — ô nhập, nút bấm.
- **`12px`** — thẻ, hộp thoại.

### Đổ bóng (2 mức)

- Nhẹ (thẻ): `--shadow-card: 0 1px 3px rgba(28, 25, 23, 0.08), 0 1px 2px rgba(28, 25, 23, 0.04)`.
- Đậm (hộp thoại): `--shadow-dialog: 0 12px 32px rgba(28, 25, 23, 0.18), 0 4px 12px rgba(28, 25, 23, 0.08)`.

### Breakpoint (mobile-first)

- Mặc định `< 640px` (iOS 1 tay) · `sm: 640px` · `md: 768px` · `lg: 1024px` (desktop 2 cột).

---

## 3. Bốn thành phần chuẩn của màn hình quản trị

> **Khung ngoài (dùng chung `SCR-02`..`SCR-09`):** Sidebar bên trái trên desktop (`≥ lg`), Drawer / Bottom bar trên mobile; chỉ hiện mục thuộc quyền của tài khoản.

Mỗi màn quản trị gồm đúng **4 thành phần**:

1. **Thanh tiêu đề:** Tên màn hình + nhãn chi nhánh đang xem (`Sài Gòn` / `Bảo Lộc` / `Toàn hệ thống`) + **tối đa 1 nút chính**.
2. **Hàng tìm kiếm và lọc:** Ô tìm kiếm nhanh + bộ lọc theo chi nhánh/trạng thái/ngày (có thể kèm thẻ chỉ số tóm tắt KPI).
3. **Bảng dữ liệu có phân trang:** Bảng hiển thị dữ liệu kèm điều khiển phân trang rõ ràng (trên màn nhỏ cuộn ngang được, hoặc chuyển danh sách thẻ dọc khi mật độ phù hợp).
4. **Hộp thoại thêm/sửa:** Modal/drawer dùng chung cho thêm mới và chỉnh sửa bản ghi (bo góc `12px`, `--shadow-dialog`), tự khóa nút lưu khi đang gửi.

---

## 4. Bốn trạng thái bắt buộc của màn hình gọi API

| Trạng thái | Lớp chuẩn | Quy định hiển thị bắt buộc |
|---|---|---|
| **1. Đang tải (`Loading`)** | `ncg-loading` | Khung xương (skeleton) hoặc chỉ báo đang tải có chữ mô tả ngắn, giữ ổn định bố cục (không nháy trắng), khóa nút gửi khi đang submit để tránh gửi đúp. |
| **2. Có dữ liệu (`Success`)** | `ncg-data` | Hiển thị đúng dữ liệu thuộc phạm vi chi nhánh và chức vụ (ẩn cột giá vốn với `Sale & CSKH`, ẩn SĐT/địa chỉ đầy đủ khi bếp chưa cần, ẩn số liệu khi bị `AUTH-002`). |
| **3. Rỗng (`Empty`)** | `ncg-empty` | Thông điệp rõ ràng (vd: `"Tủ lạnh chưa có lô nào"`) kèm tối đa 1 nút gợi ý bước tiếp theo (nếu vai trò có quyền tạo). |
| **4. Lỗi (`Error`)** | `ncg-error` | Câu tiếng Việt lấy đúng từ [bang-ma-loi.md](bang-ma-loi.md) (kèm mã lỗi như `AUTH-002` và `traceId` nếu lỗi hệ thống) + nút `Thử lại`. **Cấm dùng `alert()` hay tự chế câu lỗi**, không lộ stack trace. Lỗi nhập form gắn ngay dưới từng ô nhập. |

---

## 5. Thiết bị thật & Định dạng hiển thị

### Thiết bị thật (iOS 1 tay, 4G/5G & laptop)

- **Vùng chạm:** mọi phần tử tương tác (nút bấm, nút nhận soạn, nút thu tiền, tab chuyển trạng thái, liên kết hành động, ô chọn) đạt tối thiểu **`44px × 44px`** (`min-h-[44px] min-w-[44px]`); khoảng cách giữa 2 nút cạnh nhau trên mobile tối thiểu **`8px`** để tránh bấm nhầm khi tay ướt hoặc thao tác ngoài đường.
- **Cỡ chữ:** nội dung tối thiểu **`14px`**; riêng ô `<input>`/`<select>` trên mobile tối thiểu **`16px`** để iOS không tự zoom.
- **Luồng chính ≤ 3 lần bấm** để bếp và shipper thao tác nhanh.
- **Bảng cuộn ngang được trên màn nhỏ** (`overflow-x-auto`), hoặc chuyển sang danh sách thẻ dọc ở `< md`.
- **Chống bấm 2 lần khi mạng chậm:** khóa nút (`disabled`) và hiện trạng thái đang xử lý ngay khi submit.
- **Hỏi xác nhận với thao tác rủi ro:** bắt buộc hiện hộp thoại xác nhận trước thao tác khó hoàn tác (hủy đơn, ngừng bán/xóa, chốt thu tiền, điều chỉnh tồn kho).

### Định dạng hiển thị

- **Tiền tệ:** hiển thị dạng **`35.000 đ`** — dấu chấm ngăn cách hàng nghìn + 1 khoảng trắng + chữ `đ`, **không số thập phân**; không viết liền `35000`, không dùng `₫` dính liền hay `,00`.
- **Thời gian:** múi giờ Việt Nam (`Asia/Ho_Chi_Minh`), dạng `DD/MM/YYYY HH:mm` (hoặc `DD/MM/YYYY` cho ngày hết hạn).
