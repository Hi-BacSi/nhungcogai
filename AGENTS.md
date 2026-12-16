# AGENTS.md — Những Cô Gái

## 0. Bối cảnh dự án
- **Những Cô Gái**: hệ thống quản lý vận hành đa sản phẩm sữa chua nếp cẩm cho 2 chi nhánh độc lập (Sài Gòn & Bảo Lộc) — sản xuất/nhập lô, tồn kho FEFO, đơn hàng & bán tại quầy, giao hàng thu tiền, báo cáo lãi lỗ — phục vụ đội ngũ vận hành nội bộ (5 vai trò) và 5 founder.

## 1. Stack và phiên bản
- **Đã chốt theo [ADR 001](docs/adr/001-chon-cong-nghe.md) — trạng thái `Accepted` (Mức 3: tách Frontend & Backend qua REST API).**
- **Runtime:** Node.js 22 LTS (image `linux/arm64`).
- **Backend API:** Express 4.21+ — REST API thuần JSON; nơi duy nhất chứa nghiệp vụ và kiểm tra quyền `AUTH-002`.
- **Frontend:** Next.js 15 (App Router, React 19, Tailwind CSS) — SSR/ISR + SPA.
- **Cơ sở dữ liệu:** PostgreSQL 16 (`postgres:16-alpine`, `linux/arm64`). Số tiền lưu `INTEGER` VND.
- **Đóng gói:** Docker Compose 3 container (`web` + `api` + `postgres`) + Caddy/Nginx reverse proxy chung domain (`/api/*` → `api`, còn lại → `web`).
- **Kiểm thử:** Vitest + Supertest (service/API), Playwright (E2E).
- **Ràng buộc phần cứng:** mọi image/binary phải hỗ trợ `linux/arm64` (VPS Oracle Cloud 4 Core ARM64 – 24GB RAM).

## 2. Cấu trúc thư mục
- `.agents/` — rules, workflows, skills cho Google Antigravity.
- `docs/` — bộ nhớ dài hạn: PRD, use case, kiến trúc, ADR, DB, nhật ký.
- `src/` — mã nguồn ứng dụng (dựng khung ở Giai đoạn 4): `src/web` (Next.js), `src/api` (Express), `docker-compose.yml`.
- `tests/` — kiểm thử tự động. `data/` — dữ liệu cục bộ khi dev (volume PostgreSQL).
- `seed/` — dữ liệu mẫu. `scripts/` — script tiện ích.

## 3. Các lệnh thường dùng
| Việc | Lệnh |
|---|---|
| Cài đặt | _sẽ điền ở GĐ 4 (`docker compose` / npm scripts)_ |
| Chạy dev | _sẽ điền ở GĐ 4 (`docker compose` / npm scripts)_ |
| Test | _sẽ điền ở GĐ 4 (`docker compose` / npm scripts)_ |
| Build | _sẽ điền ở GĐ 4 (`docker compose` / npm scripts)_ |

## 4. Quy tắc bắt buộc khi code
- Đọc trước khi sửa: `docs/PRD.md`, `docs/usecase/use-case.md`, `docs/kien-truc.md`, `docs/api.md`, `docs/phan-quyen.md`, `docs/bang-ma-loi.md`, `docs/man-hinh.md`, `docs/quy-uoc-giao-dien.md`, `docs/database/so-do.md`, mọi ADR `Accepted`.
- Đặt tên DB tiếng Anh `snake_case`, không bắt đầu bằng số, không trùng từ khóa SQL: bảng số nhiều (`orders`), PK `id`, FK `<bảng_số_ít>_id`, cột mốc thời gian đuôi `_at`, cột đúng/sai `is_`/`has_`, ràng buộc `pk_`/`fk_`/`uq_`/`ck_`, chỉ mục `idx_`.
- Cấm tự ý đổi cơ sở dữ liệu trái với ADR; mọi thay đổi phải có ADR mới.
- Cấm sửa đè ADR cũ — chỉ tạo ADR mới để thay thế.
- Mọi kiểm tra phân quyền (`AUTH-002`) và mọi giao dịch tồn kho (FEFO) chỉ được đặt trong `src/api` + PostgreSQL; frontend không truy cập CSDL trực tiếp.

## 5. Điều cấm
- Cấm sửa migration đã chạy; cấm sửa test để lách luật; cấm commit `.env` hoặc xóa dữ liệu thật.

## 6. Trạng thái hiện tại
- **Đang dừng ở đâu:** Xong thiết kế Giai đoạn 3 (7 sơ đồ ở `docs/so-do/`); `docs/quy-uoc-giao-dien.md` đã chốt khối `:root` (Mục 2), Mục 6 Biểu mẫu & kiểm tra 2 tầng, và **Mục 1 mới** — URL màn hình tiếng Việt `kebab-case` dưới `app/`, tệp kỹ thuật tiếng Anh `kebab-case`, tách `api/` (chỉ hàm gọi HTTP) + `hooks/` (cache, chống gọi trùng, 3 trạng thái), lỗi mạng/`401` xử lý tập trung ở `api/client.ts`. `src/` vẫn trống.
- **Việc tiếp theo:** **Bước 4.1** — dựng `src/api` (Express 4.21), `src/web` (Next.js 15, chép nguyên khối `:root` sang `app/globals.css`, tạo sẵn `components/ui`, `components/features`, `api/client.ts`, `hooks`, `lib`), `docker-compose.yml` (`linux/arm64`), migration đầu tiên từ `docs/database/so-do.md`, `seed/`, và điền lệnh vào Mục 3.
- **Lưu ý nóng:** Chưa có `--color-surface`/`--color-warning`/`--color-info` (nền thẻ dùng `--color-bg`, nhãn cảnh báo suy sắc độ) — chờ Chủ dự án chốt; [truy-van.md](docs/database/truy-van.md) chưa có số đếm tay, `seed/` trống nên `/kiem-truy-van` chưa chạy được; `docs/yeu-cau.md` còn 2 ý `[CẦN HỎI KHÁCH]`; đổi URL tiếng Việt sang tiếng Anh phải sửa cả `man-hinh.md` + `docs/api.md`; **tác vụ DB mặc định chỉ báo cáo**.
