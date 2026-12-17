# Kết quả — Khởi tạo khung mã nguồn tối thiểu (Bước 4.2)

| | |
|---|---|
| **Ngày thực hiện** | 2026-12-17 |
| **Nhánh** | `feat/khoi-tao-khung` |
| **Căn cứ** | [Kế hoạch Bước 4.2](ke-hoach-khoi-tao-khung.md) (đã được Chủ dự án duyệt) · [ADR 001](adr/001-chon-cong-nghe.md) `Accepted` · [kien-truc.md](kien-truc.md) · [api.md](api.md) · [bang-ma-loi.md](bang-ma-loi.md) v1.2 · [quy-uoc-giao-dien.md](quy-uoc-giao-dien.md) |
| **Trạng thái** | `Đã hoàn thành — kiểm chứng xanh` |
| **Commit** | **Chưa commit** (chờ `/soat-truoc-khi-day`), chưa `git push` |

---

## 1. Các tệp đã tạo / cập nhật

### A. Gốc dự án & tài liệu

| Tệp | Hành động | Nội dung chính |
|---|---|---|
| [package.json](../package.json) | Tạo mới | npm workspaces (`src/api`, `src/web`); 9 script `dev:api`, `start:api`, `dev:web`, `build`, `test`, `test:unit`, `test:integration`, `test:e2e`, `test:all`; devDependencies `vitest`, `supertest`, `@playwright/test`. |
| [vitest.config.mjs](../vitest.config.mjs) | Tạo mới | Bộ kiểm thử nhanh: `tests/unit/**/*.test.js` + `tests/integration/**/*.test.js`, môi trường `node`. |
| [playwright.config.mjs](../playwright.config.mjs) | Tạo mới | Bộ kiểm thử chậm: `tests/e2e/**/*.spec.js`, `baseURL` từ `E2E_BASE_URL`. |
| [.env.example](../.env.example) | Cập nhật | Đồng bộ ADR 001: `PORT=3001`, `DATABASE_URL` PostgreSQL 16, `SESSION_SECRET`, `API_URL`, `NEXT_PUBLIC_API_URL`, `E2E_BASE_URL`, `PAGE_SIZE_*`. **Không đụng tệp `.env`.** |
| [AGENTS.md](../AGENTS.md) | Cập nhật | Mục 1 chốt bộ kiểm thử 3 tầng; Mục 3 điền đủ lệnh Cài đặt/Chạy dev/Test/Build; Mục 4 thêm ranh giới 3 lớp; Mục 5 thêm điều cấm cài thư viện test lạ; Mục 6 cập nhật trạng thái. **44 dòng < 45.** |
| [README.md](../README.md) | Cập nhật | Hướng dẫn cài đặt từ máy trắng (Node.js 22 LTS, `npm install`, `npm run dev:api`, `npm run dev:web`); bảng kiểm thử tách lệnh nhanh `npm test` / chậm `npm run test:e2e` / toàn bộ `npm run test:all`; ghi URL tài liệu API. |

### B. Backend `src/api/` — Express 4.21+, ESM, 3 lớp + OpenAPI

| Tệp | Tầng / vai trò | Nội dung chính |
|---|---|---|
| [src/api/package.json](../src/api/package.json) | Cấu hình | `"type": "module"`; phụ thuộc `express`, `pg`, `zod`, `cookie-parser`, `helmet`, `swagger-ui-express`, `dotenv`; script `dev`/`start`. |
| [src/api/loi.js](../src/api/loi.js) | **Tập trung lỗi — nơi duy nhất dịch mã lỗi sang HTTP** | `ERROR_CATALOG` đủ **30 mã** (AUTH 6 · VAL 6 · BIZ 13 · APP 4 · DB 1) chép nguyên văn `message` từ `bang-ma-loi.md` v1.2; lớp `AppError(code, details)` (service ném, không biết HTTP); `fromZodError`; `translateError` (AppError / ZodError / JSON hỏng / lỗi `pg` / còn lại → `APP-000`); `notFoundHandler` (`404 APP-002`); `errorHandler` trả khuôn phẳng `{ code, message, details }` + header `X-Trace-Id`, không lộ stack/SQL. |
| [src/api/middlewares/trace-id.js](../src/api/middlewares/trace-id.js) | Middleware | Gắn `req.traceId` và header `X-Trace-Id` cho mọi phản hồi. |
| [src/api/db/pool.js](../src/api/db/pool.js) | Hạ tầng CSDL | Pool `pg` khởi tạo **lazy** từ `DATABASE_URL`; trả `null` khi chưa cấu hình (không sập tiến trình khi test không có PostgreSQL); `closePool()`. |
| `src/api/db/migrations/.gitkeep` | Thư mục | Giữ chỗ migration PostgreSQL 16 (chưa tạo migration; tác vụ DB chỉ báo cáo). |
| [src/api/repositories/health.repository.js](../src/api/repositories/health.repository.js) | **Repository** | Chỉ đọc CSDL (`SELECT 1 AS ok`). Không luật nghiệp vụ, không `AppError`, không HTTP. Có `createHealthRepository(deps)` để tiêm bản giả khi test. |
| [src/api/services/health.service.js](../src/api/services/health.service.js) | **Service** | `createHealthService({ healthRepository })`; hỗ trợ `{ checkDb }`: DB sập/chưa cấu hình + `checkDb = true` → ném `AppError('DB-001')`; ngược lại trả `{ status, database: 'up'|'down'|'skipped', checked_at }`. Không đọc `req`, không đặt mã HTTP. |
| [src/api/routes/health.route.js](../src/api/routes/health.route.js) | **Route / Controller** | Validate DTO query `check_db` (`'true'|'false'`, `strict`) bằng zod → sai thì `next(fromZodError(...))`; gọi service; trả `200`. Không SQL, không luật nghiệp vụ. |
| [src/api/routes/index.js](../src/api/routes/index.js) | Router | Gắn `/health` dưới tiền tố `/api`. |
| [src/api/docs/openapi.js](../src/api/docs/openapi.js) | **Tài liệu tự sinh** | OpenAPI 3.0.3 tiếng Việt: mô tả `GET /api/health`, vai trò `Công khai`, tham số `check_db`, ví dụ vào/ra, schema `ErrorResponse` phẳng, danh sách mã lỗi theo `bang-ma-loi.md`, khai sẵn `cookieAuth`. |
| [src/api/app.js](../src/api/app.js) | Khởi tạo app | `createApp({ healthRepository })` (DI): `helmet`, `express.json`, `cookieParser`, `traceId`, `GET /docs.json`, `GET /docs` (Swagger UI), `/api`, `notFoundHandler`, `errorHandler`. |
| [src/api/index.js](../src/api/index.js) | Điểm khởi động | `listen(PORT ?? 3001)`, in rõ URL `/api/health`, `/docs`, `/docs.json`; tắt êm `SIGINT`/`SIGTERM`. |

### C. Frontend khung tối thiểu `src/web/` — Next.js 15 App Router

| Tệp | Nội dung chính |
|---|---|
| [src/web/package.json](../src/web/package.json) | `next` 15, `react`/`react-dom` 19, `tailwindcss` 4 + `@tailwindcss/postcss`, `typescript`, `@types/*`; script `dev`/`build`/`start`. |
| [src/web/next.config.mjs](../src/web/next.config.mjs) | Rewrite `/api/:path*` → `API_URL` (chạy dev cục bộ); production dùng Caddy chung domain. |
| [src/web/postcss.config.mjs](../src/web/postcss.config.mjs) | Plugin `@tailwindcss/postcss`. |
| [src/web/tsconfig.json](../src/web/tsconfig.json) | TypeScript strict, alias `@/*`, plugin Next. |
| [src/web/app/globals.css](../src/web/app/globals.css) | `@import "tailwindcss"` + **chép nguyên văn khối `:root`** Design Tokens từ `quy-uoc-giao-dien.md`. |
| [src/web/app/layout.tsx](../src/web/app/layout.tsx) | Layout gốc `lang="vi"`, metadata tiếng Việt. |
| [src/web/app/page.tsx](../src/web/app/page.tsx) | Trang khung tối thiểu (chưa có nghiệp vụ). |
| [src/web/api/client.ts](../src/web/api/client.ts) | Lớp gọi HTTP duy nhất: `credentials: 'include'`, chuẩn hóa lỗi mạng `APP-001`, `401` → `AUTH-001` + chuyển `/login`, ném `ApiError` theo khuôn lỗi chung. |
| `src/web/components/ui/.gitkeep` · `components/features/.gitkeep` · `hooks/.gitkeep` · `lib/.gitkeep` | Khung thư mục theo `quy-uoc-giao-dien.md`. |

### D. Kiểm thử `tests/`

| Tệp | Tầng | Nội dung |
|---|---|---|
| [tests/unit/loi.test.js](../tests/unit/loi.test.js) | Unit | **12 test**: đủ 30 mã; `AppError` không mang `httpStatus`; chặn mã lạ; `AUTH-002`→403, `VAL-002`→400 + `details[].field`, `BIZ-006`→409, `DB-001`→500; `ZodError`→400 `VAL-001`; lỗi lạ→500 `APP-000` **không lộ** SQL/tên bảng/đường dẫn; lỗi `pg`→`DB-001`. |
| [tests/integration/health.test.js](../tests/integration/health.test.js) | Integration / API | **9 test** (Supertest + mock repository, **không cần PostgreSQL**): `200` + `X-Trace-Id`; giữ `X-Trace-Id` client gửi; DB sập không `check_db` → vẫn `200 database='down'`; `check_db=true` + DB sập → `500 DB-001`; `check_db=true` + DB sống → `200`; `check_db=sai` → `400 VAL-001`; route lạ → `404 APP-002`; `/docs.json` → OpenAPI 3.x có `/api/health`; `/docs/` → `200 text/html`. |
| `tests/e2e/.gitkeep` | E2E | Giữ chỗ Playwright (GĐ 5: `UC-14 → UC-16`). |

---

## 2. Kiến trúc & nguyên tắc đã áp dụng

```text
HTTP request
   │
   ▼
routes/health.route.js        ← Controller: chỉ validate DTO (zod) + gọi service + trả HTTP
   │
   ▼
services/health.service.js    ← Service: luật nghiệp vụ, KHÔNG biết HTTP, ném AppError(code)
   │
   ▼
repositories/health.repository.js  ← Repository: chỉ đọc/ghi CSDL (SELECT 1)
   │
   ▼
PostgreSQL 16 (db/pool.js)

Mọi lỗi → loi.js (errorHandler) → { code, message, details } + X-Trace-Id
```

- **Ranh giới 3 lớp:** route không chứa SQL/luật nghiệp vụ; service không đọc header/không trả mã trạng thái; repository không chứa luật nghiệp vụ.
- **Dịch mã lỗi tập trung:** chỉ `src/api/loi.js` quyết định mã HTTP; đủ **30 mã** theo `bang-ma-loi.md` v1.2.
- **Tài liệu API tự sinh:** OpenAPI 3.0.3 tại **`http://localhost:3001/docs`** (JSON: `/docs.json`); mô tả tiếng Việt, vai trò được gọi, ví dụ vào/ra, danh sách mã lỗi.
- **Bộ công cụ kiểm thử đã chốt:** Unit · **Vitest** — Integration/API · **Vitest + Supertest** — E2E · **Playwright** (cấm cài thêm Jest/Mocha/Chai/Cypress/Puppeteer).

---

## 3. Bằng chứng kiểm chứng (output thực tế)

### 3.1 Cài phụ thuộc

```text
$ npm install
added 215 packages, and audited 218 packages in 15s
50 packages are looking for funding
6 vulnerabilities (2 moderate, 2 high, 2 critical)
```

### 3.2 Kiểm thử nhanh — Unit + Integration (máy chưa bật PostgreSQL)

```text
$ npm test
 ✓ tests/unit/loi.test.js (12 tests) 4ms
 ✓ tests/integration/health.test.js (9 tests) 28ms

 Test Files  2 passed (2)
      Tests  21 passed (21)
   Duration  241ms
```

> Ghi chú: Supertest cần bind cổng loopback nên trong sandbox bị chặn (`connect EPERM 127.0.0.1:PORT`); chạy ngoài sandbox thì xanh. Không phải lỗi mã nguồn.

### 3.3 Chạy máy chủ thật

```text
$ node src/api/index.js
─────────────────────────────────────────────
Những Cô Gái — API đang chạy
  Kiểm tra sống : http://localhost:3001/api/health
  Tài liệu API  : http://localhost:3001/docs
  OpenAPI JSON  : http://localhost:3001/docs.json
─────────────────────────────────────────────
```

| Phép thử | Lệnh | Kết quả thực tế |
|---|---|---|
| Health check | `curl -i http://localhost:3001/api/health` | `HTTP/1.1 200 OK` · `X-Trace-Id: e1f14002-…` · `{"status":"ok","database":"down","checked_at":"2026-12-17T09:48:26.967Z"}` |
| Trang tài liệu | `curl -o /dev/null -w '%{http_code} %{content_type}' http://localhost:3001/docs/` | `200 text/html; charset=utf-8` |
| OpenAPI JSON | `curl http://localhost:3001/docs.json` | `{"openapi":"3.0.3","info":{"title":"Những Cô Gái — API nội bộ","version":"0.1.0",…}` |
| Route không tồn tại | `curl -i http://localhost:3001/api/khong-ton-tai` | `404` · `{"code":"APP-002","message":"Không tìm thấy dữ liệu yêu cầu, vui lòng tải lại trang hoặc kiểm tra lại đường dẫn.","details":[]}` |

*(Tiến trình máy chủ đã được tắt sau khi kiểm chứng.)*

### 3.4 Ràng buộc dự án

| Kiểm tra | Lệnh | Kết quả |
|---|---|---|
| `AGENTS.md` dưới 45 dòng | `wc -l AGENTS.md` | `44` ✅ |
| Không đụng `.env` | `git diff --name-only` | Chỉ `.env.example`, `AGENTS.md`, `README.md`, `docs/nhat-ky/2026-12-17.md` ✅ |
| Chưa commit / push | `git status --short` | Toàn bộ là `M`/`??` — chưa commit ✅ |

---

## 4. Trạng thái Git & bước tiếp theo

### 4.1 Trạng thái hiện tại (`git status --short`)

```text
 M .env.example
 M AGENTS.md
 M README.md
 M docs/nhat-ky/2026-12-17.md
?? docs/ke-hoach-khoi-tao-khung.md
?? docs/ket-qua-khoi-tao-khung.md
?? package-lock.json
?? package.json
?? playwright.config.mjs
?? vitest.config.mjs
?? src/api/
?? src/web/
?? tests/e2e/
?? tests/integration/
?? tests/unit/
```

### 4.2 Lỗi đã gặp và đã sửa trong phiên

1. `src/api/docs/openapi.js`: chuỗi nhiều dòng thiếu dấu phẩy trong mảng → tách thành 3 phần tử riêng (Vite báo *invalid JS syntax*).
2. `npm install` trong sandbox bị `E403` (chặn mạng) → chạy lại với quyền mạng.
3. `npm test` trong sandbox lỗi `connect EPERM 127.0.0.1:PORT` (Supertest bind loopback) → chạy ngoài sandbox xanh.

### 4.3 Việc tiếp theo

- `/soat-truoc-khi-day`: soát diff, quét bí mật staged, rồi commit mốc xanh (chưa `git push`).
- `/dong-phien`: chạy test, ghi nhật ký `docs/nhat-ky/2026-12-17.md` (Phiên 3), cập nhật Mục 6 `AGENTS.md`.
- Giai đoạn 5 Đợt 1: `UC-01` (đăng nhập + `AUTH-002` 2 trục) → `UC-02` (danh mục SP + combo 5/10/20), middleware AuthN/AuthZ, migration đầu tiên từ [database/so-do.md](database/so-do.md), `docker-compose.yml` (`linux/arm64`), `seed/`.
