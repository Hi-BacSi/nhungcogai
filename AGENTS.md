# AGENTS.md — Những Cô Gái

## 0. Bối cảnh dự án
- **Những Cô Gái**: dự án mới, đang ở giai đoạn khởi tạo khung nền tảng (chưa có code nghiệp vụ, `src/` còn trống).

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
- Đọc trước khi sửa: `docs/PRD.md`, `docs/kien-truc.md`, mọi ADR `Accepted`, `docs/usecase/use-case.md`.
- Cấm tự ý đổi cơ sở dữ liệu trái với ADR; mọi thay đổi phải có ADR mới.
- Cấm sửa đè ADR cũ — chỉ tạo ADR mới để thay thế.
- Mọi kiểm tra phân quyền (`AUTH-002`) và mọi giao dịch tồn kho (FEFO) chỉ được đặt trong `src/api` + PostgreSQL; frontend không truy cập CSDL trực tiếp.

## 5. Điều cấm
- Cấm sửa migration đã chạy; cấm sửa test để lách luật; cấm commit `.env` hoặc xóa dữ liệu thật.

## 6. Trạng thái hiện tại
- **Đang dừng ở đâu:** Đã hoàn thiện `docs/PRD.md` (58 dòng, đồng bộ `yeu-cau.md` & `man-hinh.md`), `docs/yeu-cau.md`, `docs/kien-truc.md`, [ADR 001](docs/adr/001-chon-cong-nghe.md) (`Accepted`), `docs/man-hinh.md` và `docs/wireframe/index.html` cho 8 UC Must.
- **Việc tiếp theo:** Chốt phản hồi wireframe `docs/wireframe/index.html`, rồi thiết kế `docs/database/so-do.md`, `docs/phan-quyen.md`, `docs/api.md` và điền cột API vào `docs/man-hinh.md` (tiếp GĐ 3).
- **Lưu ý nóng:** `src/` còn trống; `docs/PRD.md` chưa commit; `docs/yeu-cau.md` còn 2 ý `[CẦN HỎI KHÁCH]` (giờ cao điểm & 3 mốc chi nhánh); cấm phình khỏi 8 UC Must; mọi image hỗ trợ `linux/arm64`.
