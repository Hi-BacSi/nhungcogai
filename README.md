# Những Cô Gái

Hệ thống quản lý vận hành đa sản phẩm sữa chua nếp cẩm cho 2 chi nhánh độc lập
(**Sài Gòn** & **Bảo Lộc**): sản xuất/nhập lô, tồn kho FEFO, đơn hàng & bán tại
quầy, giao hàng thu tiền, báo cáo lãi lỗ — phục vụ đội ngũ vận hành nội bộ (5 vai
trò) và 5 founder.

> **Trạng thái: Bản đầu `v1.0.0` — Hoàn thành 8/8 Use Case Must**
> (`UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32`).
> Đã bổ sung bảo mật Bước 6.B (vá lỗ hổng log SĐT, phân quyền Shipper, rate limit,
> CSP & khóa production), bộ script sao lưu/khôi phục (`scripts/sao-luu.sh`,
> `scripts/khoi-phuc.sh`), tài liệu vận hành (`docs/van-hanh.md`) và bộ kịch bản
> UAT (`docs/uat-v1.md`).

---

## 1. Phạm vi Bản đầu `v1.0.0` — 8 Use Case, Màn hình & 5 Vai trò

| Use Case | Màn hình (`SCR`) | Đường dẫn thực tế | Vai trò dùng chính |
|---|---|---|---|
| `UC-01` Đăng nhập & phiên làm việc | `SCR-01` | `/login` | Cả 5 vai trò |
| `UC-02` Sản phẩm & Combo | `SCR-02` | `/san-pham` | Admin (toàn quyền), Kế toán (xem giá vốn), Sale (ẩn giá vốn) |
| `UC-04` Ghi nhận mẻ nấu & nhập lô | `SCR-03` | `/me-nau` | Admin, Vận hành chi nhánh (đúng 1 CN), Kế toán (chỉ xem) |
| `UC-06` Tồn kho Tủ lạnh FEFO | `SCR-04` | `/ton-kho` | Admin, Vận hành, Sale (ẩn giá vốn), Kế toán |
| `UC-09` Tạo / sửa / hủy đơn & Bán tại quầy POS | `SCR-05`, `SCR-06`, `SCR-07`, `SCR-10` | `/don-hang`, `/don-hang/tao`, `/don-hang/:id`, `/don-hang/:id/sua`, `/ban-tai-quay` | Admin, Sale & CSKH; POS cần kiêm Sale + Vận hành |
| `UC-14` Soạn & giao đơn hàng | `SCR-05`, `SCR-07`, `SCR-08` | `/don-hang`, `/don-hang/:id`, `/giao-hang` | Admin, Vận hành (soạn/xuất FEFO/hoàn tủ), Shipper (giao) |
| `UC-16` Thu tiền đơn hàng | `SCR-07`, `SCR-08`, `SCR-10` | `/giao-hang`, `/don-hang/:id` | Admin, Shipper (đơn phân công), Vận hành (đơn ghé lấy) |
| `UC-32` Báo cáo Lãi lỗ | `SCR-09` | `/bao-cao` | Admin, Kế toán (xem & xuất CSV/PDF) |

**5 vai trò & phạm vi (chi tiết đầy đủ tại [docs/phan-quyen.md](docs/phan-quyen.md)):**

| Vai trò | Phạm vi chi nhánh | Tóm tắt quyền |
|---|---|---|
| **Chủ shop (Admin)** | Toàn hệ thống (`GLOBAL`) | Toàn quyền; hủy đơn đã thu tiền; duyệt Freeship đơn đầu; quản lý SP/combo; báo cáo P&L |
| **Sale & CSKH** | Chi nhánh được gán (VD Sài Gòn) | Tạo/sửa/hủy đơn **chưa thu tiền**; tra cứu khách & thẻ tích điểm; xem SP/tồn khả dụng **ẩn giá vốn** |
| **Vận hành chi nhánh (Bếp & Kho)** | Đúng 1 chi nhánh (`BRANCH`) | Tạo mẻ nấu; xem tồn lô FEFO + giá vốn CN mình; nhận soạn, xuất kho FEFO, phân công Shipper, hoàn tủ; thu tiền đơn `SELF_PICKUP` |
| **Giao hàng (Shipper nội bộ)** | Chi nhánh được gán | Chỉ thấy/thao tác đơn được phân công cho mình (`/giao-hang`); bắt đầu giao, thu tiền hoàn tất, báo giao thất bại có lý do |
| **Kế toán** | Toàn hệ thống (`GLOBAL`), chỉ đọc | Xem mọi dữ liệu kèm đầy đủ giá vốn và chi tiết đơn; xuất báo cáo lãi lỗ; mọi thao tác ghi bị chặn `AUTH-002` |

**Stack:** Node.js 22 LTS · Express 4.21+ (`src/api`, REST API, OpenAPI `/docs`, pino, Sentry) · Next.js 15 App Router (`src/web`) · PostgreSQL 16 (`postgres:16-alpine`, `linux/arm64`) · Xác thực JWT qua Cookie `HttpOnly` ([ADR 001](docs/adr/001-chon-cong-nghe.md), [ADR 002](docs/adr/002-doi-co-che-xac-thuc-jwt.md)).

---

## 2. Vai trò từng thư mục

| Thư mục | Vai trò |
|---|---|
| `.agents/` | Cấu hình cho Google Antigravity: `rules/` (quy tắc luôn bật), `workflows/` (lệnh mở/đóng phiên, đòi bằng chứng, soát trước khi push), `skills/` (kỹ năng tái sử dụng). |
| `docs/` | Bộ nhớ dài hạn: `PRD.md`, `usecase/` (phỏng vấn, nghiệp vụ, use case, phạm vi, nợ), `adr/` (quyết định kiến trúc), `database/` (sơ đồ, truy vấn), `van-hanh.md`, `uat-v1.md`, `nhat-ky/` (nhật ký phiên), `templates/` (mẫu chuẩn). |
| `src/api/` | Backend Express 4.21 — `routes/` (Controller) → `services/` (nghiệp vụ) → `repositories/` (CSDL), `middlewares/`, `db/`, `loi.js` (dịch mã lỗi tập trung), `docs/openapi.js` (tài liệu API tự sinh). |
| `src/web/` | Frontend Next.js 15 App Router: `app/`, `components/`, `api/client.ts`, `hooks/`, `lib/`. |
| `tests/` | Kiểm thử tự động: `unit/` (Vitest), `integration/` (Vitest + Supertest), `e2e/` (Playwright). |
| `data/` | Cơ sở dữ liệu cục bộ khi chạy dev (không commit dữ liệu thật). |
| `seed/` | Dữ liệu mẫu để nạp vào môi trường dev (`001_auth_seed.js`, `002_orders_seed.js`, `003_full_mvp_seed.js`). |
| `scripts/` | Script vận hành: `sao-luu.sh` (sao lưu `pg_dump` nén + đẩy ngoài VPS), `khoi-phuc.sh` (khôi phục có xác nhận + bấm giờ). |

---

## 3. Cài đặt & chạy lại từ máy trắng

**Yêu cầu trước:** đã có `git`, **Node.js 22 LTS** (`node -v` ≥ `v22`, theo [ADR 001](docs/adr/001-chon-cong-nghe.md)) và **Docker** (để chạy PostgreSQL 16 cục bộ). Bộ kiểm thử `npm test` chạy được khi **chưa** bật PostgreSQL.

```bash
# 1. Lấy mã nguồn
git clone <URL_REPO> nhungcogai-final
cd nhungcogai-final

# 2. Tạo tệp biến môi trường từ mẫu (KHÔNG commit tệp .env)
cp .env.example .env
#    → mở .env, điền tối thiểu 2 biến bắt buộc:
#      DATABASE_URL=postgresql://nhungcogai:mat_khau_cuc_bo@127.0.0.1:5432/nhungcogai
#      JWT_SECRET=<chuỗi >= 32 ký tự, sinh bằng: openssl rand -hex 32>

# 3. Cài phụ thuộc (gói cho root + src/api + src/web)
npm install

# 4. Khởi chạy PostgreSQL 16 cục bộ bằng Docker (bind loopback, giờ VN)
docker run -d --name ncg-pg16-dev \
  -e POSTGRES_DB=nhungcogai \
  -e POSTGRES_USER=nhungcogai \
  -e POSTGRES_PASSWORD=mat_khau_cuc_bo \
  -e TZ=Asia/Ho_Chi_Minh \
  -p 127.0.0.1:5432:5432 \
  postgres:16-alpine

# 5. Chạy migration & nạp dữ liệu mẫu (đọc DATABASE_URL từ biến môi trường)
export DATABASE_URL="postgresql://nhungcogai:mat_khau_cuc_bo@127.0.0.1:5432/nhungcogai"
node src/api/db/migrate.js up
node seed/001_auth_seed.js
node seed/002_orders_seed.js
node seed/003_full_mvp_seed.js

# 6. Chạy ứng dụng (mở 2 terminal, nạp DATABASE_URL + JWT_SECRET từ .env)
npm run dev:api    # API → http://localhost:3001/api/health · Tài liệu API → http://localhost:3001/docs
npm run dev:web    # Web → http://localhost:3000/login
```

**Tài khoản mẫu sau khi nạp 3 seed** (mật khẩu seed nằm ở tài liệu nội bộ, không ghi vào repo):

| Username | Vai trò | Chi nhánh |
|---|---|---|
| `admin@nhungcogai.local` | Chủ shop (Admin) | Toàn hệ thống |
| `sale.sg@nhungcogai.local` | Sale & CSKH | Sài Gòn |
| `bep.sg@nhungcogai.local` | Vận hành chi nhánh (Bếp & Kho) | Sài Gòn |
| `shipper.sg@nhungcogai.local` | Giao hàng (Shipper) | Sài Gòn |
| `ketoan@nhungcogai.local` | Kế toán (chỉ đọc) | Toàn hệ thống |
| `pos.sg@nhungcogai.local` | Sale + Vận hành (kiêm nhiệm) | Sài Gòn |
| `sale.bl@nhungcogai.local` | Sale & CSKH | Bảo Lộc |

---

## 4. Kiểm tra chất lượng & Kiểm thử

| Việc | Công cụ | Lệnh | Ghi chú |
|---|---|---|---|
| Lint | ESLint | `npm run lint` | `eslint src tests` |
| Kiểm tra kiểu | TypeScript (`src/web`) | `npm run typecheck` | `tsc --noEmit` |
| Build | Next.js 15 | `npm run build` | Build production 12 trang |
| Unit | Vitest | `npm run test:unit` | Không cần PostgreSQL |
| Integration / API | Vitest + Supertest | `npm run test:integration` | Repository tiêm giả (DI), không cần PostgreSQL |
| **Nhanh (Unit + Integration)** | Vitest | **`npm test`** | Sau mỗi lần sửa mã |
| E2E | Playwright | `npm run test:e2e` | Tự dựng container `ncg-pg16-e2e` tạm + API `:3101` + Web `:3100` (cần Docker) |
| **Toàn bộ** | Vitest + Playwright | **`npm run test:all`** | `npm test && npm run test:e2e` |

> Cấm tự cài thêm thư viện test ngoài bộ đã chốt (`Jest`, `Mocha`, `Chai`, `Cypress`, `Puppeteer`…).

---

## 5. Sao lưu, khôi phục & Vận hành

- **Vận hành & ứng cứu:** [docs/van-hanh.md](docs/van-hanh.md) — gồm sao lưu `pg_dump` hằng đêm (`rclone` đẩy ra ngoài VPS), chỉ tiêu **RPO 24 giờ** / **RTO < 5 phút**, phân quyền tài khoản DB `app` chỉ 4 quyền `SELECT, INSERT, UPDATE, DELETE` (không dùng `postgres`), 5 bước xử lý khi sự cố CSDL, rollback theo image tag (`< 2 phút`) và lịch bảo trì.
- **Script sao lưu & khôi phục:** [scripts/sao-luu.sh](scripts/sao-luu.sh) · [scripts/khoi-phuc.sh](scripts/khoi-phuc.sh).
- **Kịch bản UAT `v1.0.0`:** [docs/uat-v1.md](docs/uat-v1.md) — 57 test case phủ đủ 8 Use Case Must + hướng dẫn theo từng vai trò.

---

## 6. Quy ước tên & Đóng gói Docker

- Thư mục và tệp kỹ thuật: tiếng Anh, không dấu, chữ thường, nối bằng `-`.
- Tài liệu nghiệp vụ: tiếng Việt có dấu (nội dung), tên tệp không dấu.
- Biến môi trường: xem [.env.example](.env.example). Không bao giờ commit `.env`.

```bash
# Build image API sản xuất (multi-stage, node:22-alpine, chạy bằng appuser)
docker build -f src/api/Dockerfile -t nhungcogai-api:local .

# Chạy thử (bí mật nạp lúc chạy, KHÔNG nằm trong image)
docker run --rm -p 3001:3001 --env-file .env nhungcogai-api:local

# Stack staging (api + web + postgres; reverse proxy nằm ngoài compose)
docker compose -f docker-compose.staging.yml up -d
```

| Số đo (đo thật ngày 2026-12-17) | Giá trị |
|---|---|
| Kích thước image — `docker images` (DISK USAGE) | **385 MB** |
| Kích thước image — CONTENT SIZE | **86.9 MB** |
| Kích thước image — `docker image inspect` → `Size` | `385474446` bytes |
| Kiến trúc | `arm64` / `linux` (Apple Silicon; `node:22-alpine` cũng có `amd64`) |
| User trong image | `appuser` (`uid=100`) · nhóm `appgroup` (`gid=101`) — **không phải `root`** |
| Build sạch (`--no-cache`) | `11.78s` |
| Build lại không sửa gì | `0.82s` (toàn bộ tầng `CACHED`) |
| Sửa 1 dòng mã nguồn `src/api/` | `0.84s` (`npm ci` vẫn `CACHED`) |
| Thêm 1 thư viện vào `src/api/package.json` | `7.27s` (`npm ci` chạy lại) |

> Chi tiết cơ chế build cache và bằng chứng: [docs/ket-qua-ci-cd-staging.md](docs/ket-qua-ci-cd-staging.md) Mục 1 và Mục 4.