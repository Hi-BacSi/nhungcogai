# AGENTS.md — Những Cô Gái

## 0. Bối cảnh dự án
- **Những Cô Gái**: hệ thống quản lý vận hành đa sản phẩm sữa chua nếp cẩm cho 2 chi nhánh độc lập (Sài Gòn & Bảo Lộc) — sản xuất/nhập lô, tồn kho FEFO, đơn hàng & bán tại quầy, giao hàng thu tiền, báo cáo lãi lỗ — phục vụ đội ngũ vận hành nội bộ (5 vai trò) và 5 founder.

## 1. Stack và phiên bản
- **Đã chốt theo [ADR 001](docs/adr/001-chon-cong-nghe.md) — trạng thái `Accepted` (Mức 3: tách Frontend & Backend qua REST API).**
- **Runtime:** Node.js 22 LTS (image `linux/arm64`).
- **Backend API:** Express 4.21+ — REST API thuần JSON; nơi duy nhất chứa nghiệp vụ và kiểm tra quyền `AUTH-002`. Tài liệu tự sinh OpenAPI/Swagger tại `/docs`.
- **Frontend:** Next.js 15 (App Router, React 19, Tailwind CSS) — SSR/ISR + SPA.
- **Cơ sở dữ liệu:** PostgreSQL 16 (`postgres:16-alpine`, `linux/arm64`). Số tiền lưu `INTEGER` VND.
- **Đóng gói:** Docker Compose 3 container (`web` + `api` + `postgres`) + Caddy/Nginx reverse proxy chung domain (`/api/*` → `api`, còn lại → `web`).
- **Kiểm thử:** Unit · Vitest — Integration/API · Vitest + Supertest — E2E · Playwright (cấm tự cài thêm thư viện test ngoài bộ này).
- **Ràng buộc phần cứng:** mọi image/binary phải hỗ trợ `linux/arm64` (VPS Oracle Cloud 4 Core ARM64 – 24GB RAM).

## 2. Cấu trúc thư mục
- `.agents/` — rules, workflows, skills cho Google Antigravity.
- `docs/` — bộ nhớ dài hạn: PRD, use case, kiến trúc, ADR, DB, nhật ký.
- `src/` — `src/api/` (`routes/`, `services/`, `repositories/`, `middlewares/`, `db/migrations/`, `docs/`, `loi.js`, `app.js`, `index.js`), `src/web/` (`app/`, `api/`, `components/`, `hooks/`, `lib/`). *(Chưa có `docker-compose.yml`.)*
- `tests/` — `unit/`, `integration/`, `e2e/`. `data/` — dữ liệu cục bộ khi dev (volume PostgreSQL). `seed/` — dữ liệu mẫu. `scripts/` — script tiện ích.

## 3. Các lệnh thường dùng
| Việc | Lệnh |
|---|---|
| Cài đặt | `npm install` |
| Chạy dev | `npm run dev:api` (API :3001 + `/docs`) · `npm run dev:web` (Web :3000) |
| Test | Nhanh (Unit+Int): `npm test` · Chậm (E2E): `npm run test:e2e` · Tất cả: `npm run test:all` |
| Build | `npm run build` |

## 4. Quy tắc bắt buộc khi code
- Đọc trước khi sửa: `docs/PRD.md`, `docs/usecase/use-case.md`, `docs/kien-truc.md`, `docs/api.md`, `docs/phan-quyen.md`, `docs/bang-ma-loi.md`, `docs/man-hinh.md`, `docs/quy-uoc-giao-dien.md`, `docs/database/so-do.md`, mọi ADR `Accepted`.
- Đặt tên DB tiếng Anh `snake_case`, không bắt đầu bằng số, không trùng từ khóa SQL: bảng số nhiều (`orders`), PK `id`, FK `<bảng_số_ít>_id`, cột mốc thời gian đuôi `_at`, cột đúng/sai `is_`/`has_`, ràng buộc `pk_`/`fk_`/`uq_`/`ck_`, chỉ mục `idx_`.
- Cấm tự ý đổi cơ sở dữ liệu trái với ADR; mọi thay đổi phải có ADR mới.
- Cấm sửa đè ADR cũ — chỉ tạo ADR mới để thay thế.
- Mọi kiểm tra phân quyền (`AUTH-002`) và mọi giao dịch tồn kho (FEFO) chỉ được đặt trong `src/api` + PostgreSQL; frontend không truy cập CSDL trực tiếp.
- Ranh giới 3 lớp: `routes/` chỉ validate DTO + gọi service; `services/` ném `AppError` (không biết HTTP); `repositories/` chỉ đọc/ghi CSDL. Chỉ `loi.js` dịch mã lỗi sang HTTP.

## 5. Điều cấm
- Cấm sửa migration đã chạy; cấm sửa test để lách luật; cấm commit `.env` hoặc xóa dữ liệu thật; cấm tự cài thêm thư viện test lạ (Jest/Mocha/Cypress...).

## 6. Trạng thái hiện tại
- **Đang dừng ở đâu:** Xong Bước 4.2 — đã dựng khung `src/api` (3 lớp + `loi.js` + OpenAPI `/docs`) và `src/web` (App Router + `globals.css` chép `:root` + `api/client.ts`), có `GET /api/health` và test mẫu Unit + Integration (`npm test` xanh, không cần PostgreSQL).
- **Việc tiếp theo:** Giai đoạn 5 Đợt 1 — `UC-01` (đăng nhập, phân quyền 2 trục `AUTH-002`) → `UC-02` (danh mục SP + combo 5/10/20), thêm middleware AuthN/AuthZ, migration đầu tiên từ `docs/database/so-do.md`, `docker-compose.yml` (`linux/arm64`), `seed/`.
- **Lưu ý nóng:** `git remote -v` trống — cần tạo repo GitHub & đẩy `main` mới bật được Branch Protection; thiếu `--color-surface`/`--color-warning`/`--color-info`; [truy-van.md](docs/database/truy-van.md) chưa có số đếm tay & `seed/` trống; `docs/yeu-cau.md` còn 2 ý `[CẦN HỎI KHÁCH]`; **tác vụ DB & `/soat-chat-luong` chỉ báo cáo**.
