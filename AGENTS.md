# AGENTS.md — Những Cô Gái

## 0. Bối cảnh dự án
- **Những Cô Gái**: hệ thống quản lý vận hành đa sản phẩm sữa chua nếp cẩm cho 2 chi nhánh độc lập (Sài Gòn & Bảo Lộc) — sản xuất/nhập lô, tồn kho FEFO, đơn hàng & bán tại quầy, giao hàng thu tiền, báo cáo lãi lỗ — phục vụ đội ngũ vận hành nội bộ (5 vai trò) và 5 founder.

## 1. Stack và phiên bản
- **Đã chốt theo [ADR 001](docs/adr/001-chon-cong-nghe.md) & [ADR 002](docs/adr/002-doi-co-che-xac-thuc-jwt.md) — `Accepted` (Mức 3: tách Frontend & Backend qua REST API; xác thực JWT qua Cookie `HttpOnly`).**
- **Runtime:** Node.js 22 LTS (image `linux/arm64`).
- **Backend API:** Express 4.21+ — REST API thuần JSON; nơi duy nhất chứa nghiệp vụ và kiểm tra quyền `AUTH-002`. Tài liệu tự sinh OpenAPI/Swagger tại `/docs`. Log JSON bằng `pino`, lỗi 5xx gửi Sentry (`@sentry/node`), kiểm tra biến môi trường fail-fast khi khởi động.
- **Frontend:** Next.js 15 (App Router, React 19, Tailwind CSS) — SSR/ISR + SPA.
- **Cơ sở dữ liệu:** PostgreSQL 16 (`postgres:16-alpine`, `linux/arm64`). Số tiền lưu `INTEGER` VND.
- **Đóng gói:** Docker Compose 3 container (`web` + `api` + `postgres`) + Caddy chung domain (`/api/*` → `api`, còn lại → `web`). Đợt này mới có [docker-compose.staging.yml](docker-compose.staging.yml) (`api` + `postgres`, bind `127.0.0.1:3001`, proxy ngoài compose) cho bản rỗng.
- **Kiểm thử:** Unit · Vitest — Integration/API · Vitest + Supertest — E2E · Playwright (cấm tự cài thêm thư viện test ngoài bộ này).
- **Ràng buộc phần cứng:** mọi image/binary phải hỗ trợ `linux/arm64` (VPS Oracle Cloud 4 Core ARM64 – 24GB RAM).

## 2. Cấu trúc thư mục
- `.agents/` — rules/workflows/skills · `.github/workflows/` — `ci.yml`, `deploy-staging.yml` · `docs/` — bộ nhớ dài hạn (PRD, use case, kiến trúc, ADR, DB, nhật ký, vận hành).
- `src/` — `src/api/` (`routes/`, `services/`, `repositories/`, `middlewares/`, `config/`, `db/migrations/`, `docs/`, `loi.js`, `app.js`, `index.js`, `Dockerfile`), `src/web/` (`app/`, `api/`, `components/`, `hooks/`, `lib/`).
- `tests/` — `unit/`, `integration/`, `e2e/`. `data/` — dữ liệu cục bộ khi dev. `seed/` — dữ liệu mẫu. `scripts/` — script tiện ích.

## 3. Các lệnh thường dùng
| Việc | Lệnh |
|---|---|
| Cài đặt | `npm install` |
| Chạy dev | `npm run dev:api` (API :3001 + `/docs`) · `npm run dev:web` (Web :3000) |
| Kiểm tra | Lint `npm run lint` · Kiểu `npm run typecheck` |
| Test | Nhanh (Unit+Int): `npm test` · Chậm (E2E): `npm run test:e2e` · Tất cả: `npm run test:all` |
| Build | `npm run build` |

## 4. Quy tắc bắt buộc khi code
- Đọc trước khi sửa: `docs/PRD.md`, `docs/usecase/use-case.md`, `docs/kien-truc.md`, `docs/api.md`, `docs/phan-quyen.md`, `docs/bang-ma-loi.md`, `docs/man-hinh.md`, `docs/quy-uoc-giao-dien.md`, `docs/database/so-do.md`, `docs/van-hanh.md`, mọi ADR `Accepted`.
- Đặt tên DB tiếng Anh `snake_case`, không bắt đầu bằng số, không trùng từ khóa SQL: bảng số nhiều (`orders`), PK `id`, FK `<bảng_số_ít>_id`, cột mốc thời gian đuôi `_at`, cột đúng/sai `is_`/`has_`, ràng buộc `pk_`/`fk_`/`uq_`/`ck_`, chỉ mục `idx_`.
- Cấm tự ý đổi cơ sở dữ liệu trái với ADR (phải có ADR mới, cấm sửa đè ADR cũ); mọi kiểm tra `AUTH-002` và giao dịch tồn kho (FEFO) chỉ đặt trong `src/api` + PostgreSQL, frontend không truy cập CSDL.
- Ranh giới 3 lớp: `routes/` chỉ validate DTO + gọi service; `services/` ném `AppError` (không biết HTTP); `repositories/` chỉ đọc/ghi CSDL. Chỉ `loi.js` dịch mã lỗi sang HTTP.
- Biến môi trường: tên `CHỮ_HOA_GẠCH_DƯỚI`, gom theo tiền tố (`APP_`, `DATABASE_`, `JWT_`, `LOG_`, `SENTRY_`, `STAGING_`); mọi biến mới phải có trong `.env.example` (**chỉ tên, không giá trị thật**).

## 5. Điều cấm
- Cấm sửa migration đã chạy; cấm sửa test để lách luật; cấm commit `.env` hoặc xóa dữ liệu thật; cấm tự cài thêm thư viện test lạ (Jest/Mocha/Cypress...).
- Cấm chép bí mật vào image Docker (layer cũ vẫn giữ tệp dù dòng sau xóa) và cấm chạy container bằng `root`.

## 6. Trạng thái hiện tại
- **Đang dừng ở đâu:** nhánh `feat/uc35-care-owners-ui` = `25777da` (cắt từ `main` `77f6d85`, **chưa push**) đã hoàn tất bổ sung **Mức 2** `GET /api/customers/care-owners` + UI chọn/lọc `Người phụ trách` & đổi `chi nhánh chính` trên `SCR-16` (tự chuyển lịch nhắc `PENDING` khi đổi phụ trách, sửa 3 điểm review `#1`–`#3`, cập nhật `TD-029` & thêm `TD-032`; `npm test` 447/447 xanh, E2E 41/41 xanh, OpenAPI 51 path); Staging & Production (`https://app.nhungcogai.com`) chạy `v1.4.0` (`003727c`, đủ 7 migration `001`–`007`, 25 bảng).
- **Việc tiếp theo:** chờ Chủ dự án xác nhận `git push -u origin feat/uc35-care-owners-ui`, mở PR vào `main`, rồi triển khai & kiểm chứng lên Staging/Production.
- **Lưu ý nóng:** Không `git add .` (giữ untracked `docs/ket-qua-*`, `docs/ke-hoach-*`, `docs/review-*`, `docs/vps-*`); `git push` luôn phải chờ Chủ dự án xác nhận; SSH VPS dùng `ssh vps-hibacsi`; `npm test`/Docker/ghi `.git`/Playwright chạy ngoài sandbox; **không chạy `npm run build` khi `next dev` đang bật**; tránh ghi 40-char SHA trần trong nhật ký; còn 11 nợ `Mở` (`TD-001`, `TD-003`, `TD-017`, `TD-019`, `TD-026`, `TD-027`, `TD-028`, `TD-029`, `TD-030`, `TD-031`, `TD-032`).
