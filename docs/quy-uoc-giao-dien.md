# Quy ước giao diện — Những Cô Gái (v1.1)

> Bộ quy chuẩn dùng chung cho `src/web` (Next.js 15 + Tailwind CSS, theo [ADR 001](adr/001-chon-cong-nghe.md)) để mọi màn hình đồng bộ với bản mẫu [wireframe/index.html](wireframe/index.html), tối ưu thao tác 1 tay trên iOS (4G/5G) và laptop.

| | |
|---|---|
| **Phiên bản** | 1.1 |
| **Cập nhật lần cuối** | 2026-12-19 |

---

## 1. Đặt tên & Cấu trúc thư mục

### Thư mục màn hình (`app/`)

- `src/web/app/(auth)/login/page.tsx` — đăng nhập (`SCR-01`).
- `src/web/app/(admin)/<man-hinh>/page.tsx` — các màn quản trị (`SCR-02`..`SCR-10`).
- **Tên thư mục màn hình:** giữ **tiếng Việt không dấu, chữ thường, nối gạch ngang (`kebab-case`)**, **trùng URL ở [man-hinh.md](man-hinh.md)**: `san-pham`, `me-nau`, `ton-kho`, `don-hang`, `giao-hang`, `bao-cao`, `ban-tai-quay` (đăng nhập: `login`).
- **Tên thư mục/tệp kỹ thuật** trong `components/`, `api/`, `hooks/`, `lib/`: **tiếng Anh không dấu, chữ thường, nối gạch ngang (`kebab-case`)**.

### Cấu trúc component, lớp gọi API & hooks (Next.js)

- `src/web/app/` — định tuyến và trang (`page.tsx`, `layout.tsx`); chỉ ghép component và lấy dữ liệu **qua `hooks/`**.
- `src/web/components/ui/` — thành phần dùng chung thuần giao diện (`Button.tsx`, `Badge.tsx`, `MoneyText.tsx`, `StateView.tsx`).
- `src/web/components/features/<feature>/` — thành phần nghiệp vụ riêng từng màn (`<feature>` tiếng Anh không dấu, `kebab-case`).
- `src/web/api/` — **mỗi nhóm endpoint một tệp** (`auth.ts`, `products.ts`, `orders.ts`...), **chỉ chứa hàm gọi HTTP**; mọi request đi qua lớp gọi API dùng chung `api/client.ts`; **không** chứa logic hiển thị, không giữ state React.
- `src/web/hooks/` — tầng kết nối dữ liệu (`use-<ten>.ts`): lo **cache**, **chống gọi trùng (deduplication)** và quản lý **3 trạng thái: tải (`loading`) – lỗi (`error`) – dữ liệu (`data`)**.
- `src/web/lib/` — hàm tiện ích thuần: định dạng tiền/ngày giờ, kiểm tra dữ liệu, kiểu TypeScript.
- **Bắt buộc gọi qua `hooks/`:** mọi component và màn hình chỉ lấy dữ liệu qua `hooks/`; **tuyệt đối không gọi `fetch` trực tiếp rải rác** hay hardcode URL API trong component/màn hình.
- **Xử lý lỗi tập trung trong `api/client.ts`** — một chỗ duy nhất, **không lặp lại ở từng màn hình**:
  - **Lỗi mạng (mất mạng/timeout):** chuẩn hóa thành một dạng lỗi thống nhất để UI hiện đúng câu tiếng Việt từ [bang-ma-loi.md](bang-ma-loi.md) kèm nút `Thử lại`.
  - **Lỗi `401` (hết phiên/chưa đăng nhập) khi đang thao tác trên trang nội bộ:** tự làm mới token/phiên rồi thử lại request; nếu không làm mới được thì tự chuyển về `/login?reason=expired` kèm mã `AUTH-001`.
  - **Lỗi `401` (chưa đăng nhập / dò phiên ban đầu) trong `AdminLayout`:** ẩn giao diện trong lúc kiểm tra (không nháy lộ khung trang và không bắn thừa API của trang con); nếu `401` (chưa đăng nhập) thì chuyển về `/login` **sạch** (không gắn `?reason=expired`, không hiện mã `AUTH-001`).
- **Tên file:** component `PascalCase.tsx`; hook `use-<ten>.ts`; thư mục, route, tệp trong `api/` và `lib/` dùng `kebab-case`.

### Lớp CSS tùy biến (ngoài Tailwind)

- Bắt buộc dùng tiền tố **`ncg-`** theo mẫu `ncg-<ten-khoi>` (mở rộng `ncg-<block>__<element>--<modifier>` khi cần): `ncg-page`, `ncg-card`, `ncg-touch-target`, `ncg-badge--warning`.
- **4 lớp trạng thái chuẩn:** `ncg-loading`, `ncg-data`, `ncg-empty`, `ncg-error`.
- Không tạo class toàn cục không có tiền tố.

---

## 2. Hệ thống thiết kế tối thiểu (Design Tokens)

> **Giữ nguyên khối biến CSS `:root` dưới đây** làm nguồn sự thật duy nhất cho Design Tokens và **mang nguyên văn sang Giai đoạn 4** (`src/web` — `app/globals.css` hoặc `@theme` của Tailwind). Không tự đổi tên biến, không tự đổi giá trị hex/rem/shadow, không xóa comment — mọi thay đổi phải sửa tại đây trước.

```css
:root {
  /* 1. Màu sắc */
  --color-bg: #ffffff;            /* Nền chính (storefront có thể dùng nền kem ấm #faf7f2) */
  --color-text: #2a2028;          /* Chữ chính */
  --color-text-muted: #7c7080;    /* Chữ phụ */
  --color-border: #e9e1d6;        /* Viền */
  --color-primary: #5e2346;       /* Màu nhấn chính (tím nếp cẩm) */
  --color-success: #1f7a53;       /* Thành công */
  --color-error: #c63d3d;         /* Lỗi */

  /* 2. Khoảng cách (nhỏ · vừa · chuẩn · lớn) */
  --space-sm: 0.25rem;            /* 4px */
  --space-md: 0.5rem;             /* 8px */
  --space-lg: 0.75rem;            /* 12px */
  --space-xl: 1rem;               /* 16px */

  /* 3. Bo góc (input/button · card) */
  --radius-control: 0.625rem;     /* 10px — input, button */
  --radius-card: 0.875rem;        /* 14px — card, dialog */

  /* 4. Font & Cỡ chữ (chữ phụ · chữ thường · tiêu đề nhỏ · tiêu đề trang) */
  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
    "Helvetica Neue", Arial, "Noto Sans", sans-serif, "Apple Color Emoji",
    "Segoe UI Emoji";
  --text-caption: 0.75rem;        /* 12px */
  --text-body: 0.875rem;          /* 14px */
  --text-heading-sm: 1rem;        /* 16px */
  --text-heading-page: 1.5rem;    /* 24px */

  /* 5. Đổ bóng (thẻ · hộp thoại/modal) */
  --shadow-card: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
  --shadow-modal: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
}
```

### Ghi chú kiểu chữ & bố cục

- Tối đa **1 `h1`** mỗi màn, dùng `--text-heading-page`; tiêu đề khối/thẻ dùng `--text-heading-sm`.
- Số tiền & số lượng dùng `font-variant-numeric: tabular-nums` để thẳng cột khi đối chiếu.
- Ô `<input>`/`<select>` trên mobile tối thiểu **`16px`** để iOS không tự zoom (dù `--text-body` là `14px`).
- Bề rộng nội dung tối đa **`1200px`**.
- Màu không có token riêng (cảnh báo, thông tin) dùng sắc độ suy ra từ 7 màu trên — không thêm biến mới khi chưa cập nhật Mục này.

### Font thương hiệu (tên thương hiệu cạnh logo)

- **Font family:** `--font-script: "Corinthia", "Corinthia Fallback", cursive`.
  - Ở Giai đoạn 4 (`src/web`), nạp bằng `next/font/google` với `subsets: ["vietnamese", "latin"]`, `weight: ["400", "700"]`, class dùng chung `font-script`.
- **Nội dung:** viết dạng Title Case **`Những Cô Gái`** — **không** viết in hoa toàn bộ; có thể kèm dòng phụ `SỮA CHUA NẾP CẨM THỦ CÔNG` bên dưới.
- **Cỡ chữ:** **`26px`** mặc định trên mobile (`text-[26px]`) → **`30px`** trên desktop `≥ lg` (`lg:text-[30px]`), `line-height: 1`, độ đậm `400`.
- **Màu sắc:** `--color-primary` (`#5e2346`) trên nền kem ấm `#faf7f2` (dùng cho storefront như ghi chú ở token `--color-bg`) — độ tương phản `10.88` (đạt WCAG AAA).
- **Phạm vi dùng:** **chỉ** cho tên thương hiệu bên cạnh logo (Header/Sidebar và màn đăng nhập `SCR-01`). Không dùng cho tiêu đề trang `h1`, bảng số liệu hay biểu mẫu.

### Breakpoint (mobile-first)

- Mặc định `< 640px` (iOS 1 tay) · `sm: 640px` · `md: 768px` · `lg: 1024px` (desktop 2 cột).

---

## 3. Bốn thành phần chuẩn của màn hình quản trị

> **Khung ngoài (dùng chung `SCR-02`..`SCR-14`):** Sidebar bên trái trên desktop (`≥ lg`, phân nhóm accordion và thu gọn thành cột icon được), Menu xổ gọn trên mobile (`< lg`); chỉ hiện mục thuộc quyền của tài khoản.

Mỗi màn quản trị gồm đúng **4 thành phần**:

1. **Thanh tiêu đề:** Tên màn hình + nhãn chi nhánh đang xem (`Sài Gòn` / `Bảo Lộc` / `Toàn hệ thống`) + **tối đa 1 nút chính**.
2. **Hàng tìm kiếm và lọc:** Ô tìm kiếm nhanh + bộ lọc theo chi nhánh/trạng thái/ngày (có thể kèm thẻ chỉ số tóm tắt KPI).
3. **Bảng dữ liệu có phân trang:** Bảng hiển thị dữ liệu kèm điều khiển phân trang rõ ràng (trên màn nhỏ cuộn ngang được, hoặc chuyển danh sách thẻ dọc khi mật độ phù hợp).
4. **Hộp thoại thêm/sửa:** Modal/drawer dùng chung cho thêm mới và chỉnh sửa bản ghi (bo góc `14px` — `var(--radius-card)`, `var(--shadow-modal)`), tự khóa nút lưu khi đang gửi.

---

## 4. Bốn trạng thái bắt buộc của màn hình gọi API

| Trạng thái | Lớp chuẩn | Quy định hiển thị bắt buộc |
|---|---|---|
| **1. Đang tải (`Loading`)** | `ncg-loading` | Khung xương (skeleton) hoặc chỉ báo đang tải có chữ mô tả ngắn, giữ ổn định bố cục (không nháy trắng), khóa nút gửi khi đang submit để tránh gửi đúp. |
| **2. Có dữ liệu (`Success`)** | `ncg-data` | Hiển thị đúng dữ liệu thuộc phạm vi chi nhánh và chức vụ (ẩn cột giá vốn với `Sale & CSKH`, ẩn SĐT/địa chỉ đầy đủ khi bếp chưa cần, ẩn số liệu khi bị `AUTH-002`). |
| **3. Rỗng (`Empty`)** | `ncg-empty` | Thông điệp rõ ràng (vd: `"Tủ lạnh chưa có lô nào"`) kèm tối đa 1 nút gợi ý bước tiếp theo (nếu vai trò có quyền tạo). |
| **4. Lỗi (`Error`)** | `ncg-error` | Câu tiếng Việt lấy đúng từ [bang-ma-loi.md](bang-ma-loi.md) (kèm mã lỗi như `AUTH-002`; `traceId` chỉ ghi nhật ký hệ thống và gửi kèm qua header `X-Trace-Id`, không hiển thị trên UI) + nút `Thử lại`. **Cấm dùng `alert()` hay tự chế câu lỗi**, không lộ stack trace. Lỗi nhập form gắn ngay dưới từng ô nhập. |

---

## 5. Thiết bị thật & Định dạng hiển thị

### Thiết bị thật (iOS 1 tay, 4G/5G & laptop)

- **Vùng chạm:** mọi phần tử tương tác (nút bấm, nút nhận soạn, nút thu tiền, tab chuyển trạng thái, liên kết hành động, ô chọn) đạt tối thiểu **`44px × 44px`** (`min-h-[44px] min-w-[44px]`); các nút bấm cách nhau đủ rộng để tránh bấm nhầm (khoảng cách giữa 2 nút cạnh nhau trên mobile tối thiểu **`8px`** khi tay ướt hoặc thao tác ngoài đường).
- **Cỡ chữ:** nội dung tối thiểu **`14px`**; riêng ô `<input>`/`<select>` trên mobile tối thiểu **`16px`** để iOS không tự zoom.
- **Luồng chính ≤ 3 lần bấm** để bếp và shipper thao tác nhanh.
- **Bảng cuộn ngang được trên màn nhỏ** (`overflow-x-auto`), hoặc chuyển sang danh sách thẻ dọc ở `< md`.
- **Chống bấm 2 lần khi mạng chậm:** khóa nút (`disabled`) và hiện trạng thái đang xử lý ngay khi submit.
- **Hỏi xác nhận với thao tác rủi ro:** bắt buộc hiện hộp thoại xác nhận trước thao tác khó hoàn tác (hủy đơn, ngừng bán/xóa, chốt thu tiền, điều chỉnh tồn kho).

### Định dạng hiển thị

- **Tiền tệ:** hiển thị dạng **`35.000 đ`** — dấu chấm ngăn cách hàng nghìn + 1 khoảng trắng + chữ `đ`, **không số thập phân**; không viết liền `35000`, không dùng `₫` dính liền hay `,00`.
- **Thời gian:** múi giờ Việt Nam (`Asia/Ho_Chi_Minh`), dạng `DD/MM/YYYY HH:mm` (hoặc `DD/MM/YYYY` cho ngày hết hạn).

---

## 6. Biểu mẫu (Form) & Kiểm tra dữ liệu 2 tầng

- **Kiểm tra 2 tầng:** Frontend kiểm tra trước khi gửi để người dùng biết sớm (nhưng **không thay thế** kiểm tra DTO ở backend).
- **Báo lỗi đúng chỗ, đúng lúc:** Báo lỗi tiếng Việt **ngay dưới ô sai** (không gom hết lên đầu trang); chỉ báo sau khi **rời ô (blur) hoặc bấm gửi**, không báo khi vừa gõ ký tự đầu tiên.
- **Chống bấm đúp & giữ dữ liệu:** Khóa nút gửi kèm trạng thái *"Đang lưu..."* trong lúc chờ API; **nếu gửi lỗi phải giữ nguyên toàn bộ dữ liệu đã nhập** và hiện đúng `message` từ backend (không xóa trắng form).
- **Sau khi lưu thành công:** Tự động đóng hộp thoại, làm mới danh sách và hiện thông báo ngắn.
