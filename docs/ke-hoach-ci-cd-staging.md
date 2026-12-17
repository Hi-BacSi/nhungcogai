# Kế hoạch — Đưa bản rỗng (walking skeleton) qua CI/CD lên staging

> **Loại tài liệu:** kế hoạch (chưa triển khai) — chờ Chủ dự án duyệt trước khi sửa tệp.
> **Mục tiêu:** đưa khung `src/` + `GET /api/health` (đã xanh ở local) qua **CI** (mỗi Pull
> Request vào `main`) và **CD** lên **staging**, kèm kiểm tra biến môi trường lúc khởi động,
> Dockerfile sản xuất, log có cấu trúc, Sentry và một lần rollback thử trên staging.

| | |
|---|---|
| **Phiên bản** | 0.2 (nháp — chưa duyệt) |
| **Cập nhật lần cuối** | 2026-12-17 |
| **Trạng thái** | Chờ Chủ dự án duyệt (đang ở chế độ Planning, **chưa sửa tệp nào**) |
| **Căn cứ** | [AGENTS.md](../AGENTS.md) · [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) (`Accepted`) · [adr/002-doi-co-che-xac-thuc-jwt.md](adr/002-doi-co-che-xac-thuc-jwt.md) (`Accepted`) · [kien-truc.md](kien-truc.md) · [van-hanh.md](van-hanh.md) · [nhat-ky/NHIP-LAM-VIEC.md](nhat-ky/NHIP-LAM-VIEC.md) |
| **Ràng buộc** | `linux/arm64` (VPS Oracle Cloud 4 Core – 24GB RAM) · tiền `INTEGER` VND · `AUTH-002`/FEFO chỉ ở `src/api` · **không ghi giá trị bí mật thật vào repo** · tác vụ DB mặc định **chỉ báo cáo** |

---

## 1. Quét biến môi trường, đối chiếu `.env.example` và bảng 3 môi trường

### 1.1 Kết quả quét toàn bộ mã nguồn (`src/`, `tests/`, cấu hình gốc)

Lệnh đã chạy (chỉ đọc): `grep -rnE 'process\.env|import\.meta\.env' src/ tests/
package.json vitest.config.mjs playwright.config.mjs --exclude-dir=node_modules --exclude-dir=.next`

| Biến đang đọc trong code | Tệp và dòng | Trạng thái so với [.env.example](../.env.example) |
|---|---|---|
| `DATABASE_URL` | [src/api/db/pool.js:17](../src/api/db/pool.js#L17) | Có (dòng 27) |
| `PG_POOL_MAX` | [src/api/db/pool.js:24](../src/api/db/pool.js#L24) | **THIẾU** trong `.env.example` (đề xuất chuẩn hóa thành `DATABASE_POOL_MAX` để gom nhóm `DATABASE_`, giữ fallback `PG_POOL_MAX`) |
| `PORT` | [src/api/index.js:11](../src/api/index.js#L11) | Có (dòng 16) |
| `API_URL` | [src/web/next.config.mjs:11](../src/web/next.config.mjs#L11) | Có (dòng 31) |
| `NEXT_PUBLIC_API_URL` | [src/web/api/client.ts:10](../src/web/api/client.ts#L10) | Có (dòng 33) |
| `E2E_BASE_URL` | [playwright.config.mjs:12](../playwright.config.mjs#L12) | Có (dòng 40) |
| `CI` | [playwright.config.mjs:9](../playwright.config.mjs#L9) | Biến chuẩn do GitHub Actions tự cấp (không cần đặt trong `.env` cục bộ) |

**Kết luận:** mã nguồn hiện tại chỉ đọc **6 biến nghiệp vụ** (`DATABASE_URL`, `PG_POOL_MAX`,
`PORT`, `API_URL`, `NEXT_PUBLIC_API_URL`, `E2E_BASE_URL`) + `CI`. Không có tệp nào trong
`src/`/`tests/` đọc secret trực tiếp ngoài `process.env`; không có giá trị bí mật nào bị
hard-code.

### 1.2 Đối chiếu biến **thừa** và **thiếu** trong `.env.example`

- **Biến thừa** (đang khai báo trong `.env.example` nhưng chưa có dòng code nào đọc):
  `APP_NAME` (dòng 9), `APP_ENV` (dòng 10), `NODE_ENV` (dòng 11), `LOG_LEVEL` (dòng 12),
  `JWT_SECRET` (dòng 20), `JWT_EXPIRES_IN` (dòng 22), `JWT_REFRESH_EXPIRES_IN` (dòng 24),
  `PAGE_SIZE_DEFAULT` (dòng 36), `PAGE_SIZE_MAX` (dòng 37).
  - **Hướng xử lý:**
    - `APP_ENV`, `NODE_ENV`, `LOG_LEVEL`, `JWT_SECRET`, `JWT_EXPIRES_IN`,
      `JWT_REFRESH_EXPIRES_IN` → sẽ được đọc thật ở Bước 2 & Bước 5 (config khởi động,
      logger, cookie JWT). *(Đã chốt theo [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md):
      Access JWT 15 phút + Refresh Token lưu `user_sessions`, truyền qua Cookie `HttpOnly`.)*
    - `APP_NAME`, `PAGE_SIZE_DEFAULT`, `PAGE_SIZE_MAX` → dọn khỏi `.env.example` ở bản rỗng
      (đến GĐ 5 có phân trang thật sẽ thêm lại) để `.env.example` khớp 100% với code.
- **Biến thiếu (cần bổ sung, đặt tên `CHỮ_HOA_GẠCH_DƯỚI`, gom nhóm theo tiền tố):**
  - Nhóm `APP_`: `APP_ENV` (`development` | `staging` | `production`), `NODE_ENV`, `PORT`
    (mặc định `3001`)
  - Nhóm `DATABASE_`: `DATABASE_URL` (**bắt buộc**), `DATABASE_POOL_MAX` (chuẩn hóa từ
    `PG_POOL_MAX`, mặc định `10`)
  - Nhóm `JWT_`: `JWT_SECRET` (**bắt buộc**, tối thiểu 32 ký tự ở `staging`/`production`),
    `JWT_EXPIRES_IN` (`15m`), `JWT_REFRESH_EXPIRES_IN` (`7d` — trượt, tối đa tuyệt đối `30d`)
  - Nhóm `LOG_`: `LOG_LEVEL` (`debug` | `info` | `warn` | `error`)
  - Nhóm `SENTRY_`: `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`
  - Nhóm `STAGING_`: `STAGING_DEBUG_TOKEN` (chỉ dùng ở `staging` để bảo vệ endpoint bắn lỗi
    mẫu cho Sentry; vô hiệu ở `production`)
  - Nhóm `WEB_` / `NEXT_PUBLIC_` / `E2E_`: `API_URL`, `NEXT_PUBLIC_API_URL`, `E2E_BASE_URL`
  - *(Không cần khai báo `CI` trong `.env.example` — GitHub Actions tự cấp.)*

### 1.3 Bảng tách 3 môi trường (`dev · staging · production`)

| Tiêu chí | `dev` (máy cá nhân) | `staging` (tiền phát hành) | `production` (chạy thật) |
|---|---|---|---|
| **Bộ khóa & bí mật** | Bộ khóa cục bộ riêng (`.env` không commit); `JWT_SECRET` dùng thử; `SENTRY_DSN` trống hoặc project dev riêng | **Bộ khóa riêng cho staging** lưu trong GitHub Secrets + `.env` trên máy chủ staging; `JWT_SECRET` riêng ≥ 32 ký tự; `SENTRY_DSN` gắn tag `staging` | **Bộ khóa riêng biệt tuyệt đối**, không dùng chung bất kỳ khóa/mật khẩu nào với `dev`/`staging`; `JWT_SECRET` ≥ 32 ký tự; `SENTRY_DSN` gắn tag `production` |
| **Loại dữ liệu** | **Dữ liệu mẫu** (seed/mock) | **Dữ liệu giống thật nhưng ẩn danh** (không có SĐT/họ tên/đơn hàng thật của khách) | **Dữ liệu thật** của 2 chi nhánh Sài Gòn & Bảo Lộc, **có sao lưu tự động** (`pg_dump` hằng đêm đẩy ra ngoài VPS) |
| **`APP_ENV` / `NODE_ENV`** | `development` / `development` | `staging` / `production` | `production` / `production` |
| **`LOG_LEVEL`** | `debug` | `info` | `info` (hoặc `warn`) |
| **Endpoint thử lỗi Sentry** | Tắt hoặc bật cục bộ | Bật có bảo vệ `STAGING_DEBUG_TOKEN` | **Tắt cứng** (luôn trả `404 APP-002`) |
| **Ai truy cập** | Người phát triển | Chủ dự án / kiểm thử trước phát hành | Đội ngũ vận hành nội bộ (5 vai trò) & 5 founder |

> **Nguyên tắc khóa:** ba môi trường **không dùng chung** bất kỳ `JWT_SECRET`,
> `DATABASE_URL`, `SENTRY_DSN` hay mật khẩu CSDL nào. Rò rỉ ở `staging` không được kéo
> theo quyền ở `production`.

---

## 2. Kiểm tra biến môi trường lúc khởi động (fail-fast) & tự kiểm chứng

- **Tệp tạo mới:** `src/api/config/env.js`
  - Dùng `zod` (đã có trong [src/api/package.json](../src/api/package.json)) định nghĩa schema
    `envSchema` cho toàn bộ biến phía `src/api`.
  - Xuất hàm thuần `validateEnv(rawEnv = process.env)` và `loadEnvOrExit()`:
    - Kiểm tra biến bắt buộc: `DATABASE_URL` (phải bắt đầu bằng `postgres://` hoặc
      `postgresql://`), `JWT_SECRET` (không trống; ở `staging`/`production` bắt buộc
      ≥ 32 ký tự và cấm chuỗi mẫu `change-me`), `JWT_EXPIRES_IN` (`15m`),
      `JWT_REFRESH_EXPIRES_IN` (`7d`).
    - Nếu thiếu hoặc sai định dạng: in rõ **tên từng biến bị thiếu/sai** ra `stderr`
      (tuyệt đối **không in giá trị** biến) rồi dừng ngay bằng `process.exit(1)`.
- **Tệp chỉnh sửa:**
  - [src/api/index.js](../src/api/index.js): gọi `loadEnvOrExit()` ngay sau
    `import "dotenv/config"` — trước khi tạo Express app hay mở cổng.
  - [src/api/db/pool.js](../src/api/db/pool.js): đọc `DATABASE_POOL_MAX` (có fallback
    `PG_POOL_MAX` để không gãy tương thích) và vẫn giữ cơ chế lazy `getPool()` để bộ test
    `npm test` chạy xanh mà không cần bật PostgreSQL.
- **Kiểm chứng:**
  1. Thêm `tests/unit/env.test.js` kiểm tra đủ các ca: thiếu `DATABASE_URL`, thiếu
     `JWT_SECRET`, `JWT_SECRET` yếu ở `production`, sai kiểu `PORT`, và bộ biến hợp lệ.
  2. Chạy thực tế lệnh xóa thử biến bắt buộc — **xóa `DATABASE_URL` rồi chạy lại**:
     `DATABASE_URL="" node src/api/index.js` → chụp output thật xác nhận tiến trình thoát
     ngay mã `1` và in rõ tên biến `DATABASE_URL` bị thiếu. Làm lại lần 2 với
     `JWT_SECRET=""` để xác nhận cùng hành vi (báo đúng tên `JWT_SECRET`).
  3. Chạy lại **không** xóa biến → máy chủ lên bình thường, `GET /api/health` trả `200`
     (chứng minh kiểm tra không chặn nhầm bộ biến hợp lệ).

---

## 3. Tạo `.github/workflows/ci.yml` chạy tự động trên mỗi Pull Request vào `main`

- **Chuẩn bị lệnh chuẩn trong `package.json`** (vì hiện chưa có `lint` và `typecheck`):
  - Cài `eslint` (flat config tối giản) và thêm script `"lint"` cho `src/api` + `src/web`,
    thêm `"typecheck": "tsc --noEmit"` cho `src/web` và gom vào root
    [package.json](../package.json). Cập nhật Mục 3 `AGENTS.md` với 2 lệnh mới.
- **Tệp tạo mới:** `.github/workflows/ci.yml`
  - Trigger: `pull_request` vào `main` (và `push` vào `main`).
  - Quyền tối thiểu: `permissions: contents: read`.
  - Pipeline tuần tự (fail-fast):
    1. `actions/checkout@v4` (`fetch-depth: 0` để quét toàn bộ commit trong PR).
    2. `actions/setup-node@v4` (Node `22`, cache `npm`).
    3. **Cài thư viện:** `npm ci`.
    4. **Lint:** `npm run lint`.
    5. **Kiểm tra kiểu & Test:** `npm run typecheck` → `npm test` (Vitest + Supertest).
    6. **Build:** `npm run build` (build Next.js 15 `src/web`).
    7. **Quét bí mật & phụ thuộc:**
       - Chạy `gitleaks/gitleaks-action@v2` (hoặc CLI `gitleaks detect --redact`) chặn bí mật rò rỉ.
       - Chạy `npm audit --audit-level=high` chặn lỗ hổng phụ thuộc mức cao/nghiêm trọng.
    8. *(Khuyến nghị thêm 1 bước kiểm chứng Dockerfile)*: `docker build -f
       src/api/Dockerfile .` để chắc chắn image không gãy khi mở PR.

---

## 4. `Dockerfile` chuẩn sản xuất, rà `.dockerignore`, giải trình cơ chế & hướng dẫn deploy/rollback

### 4.1 Rà soát `.dockerignore` hiện có

- Hiện tại đã chặn tốt: `.git`, `.github`, `.env`, `.env.*`, `**/.env*`, `*.pem`, `*.key`,
  `docs/`, `tests/`, `data/`, `backup/`, `.agents/`, `.claude/`, `*.md`, `**/node_modules`,
  `**/.next`, `**/dist`, `**/build`, `**/coverage`, `playwright-report/`, `test-results/`.
- **Bổ sung nhỏ cần thêm vào [.dockerignore](../.dockerignore):** `seed/`, `*.dump`,
  `*.sql.gz`, `src/web/next-env.d.ts`, `vitest.config.mjs`, `playwright.config.mjs`
  (đều không cần có mặt trong image sản xuất).

### 4.2 Thiết kế `Dockerfile` multi-stage chuẩn sản xuất (`linux/arm64`)

**Tạo `src/api/Dockerfile`** (bản nền `node:22-alpine` — hỗ trợ `linux/arm64` cho VPS Oracle Cloud):

- **Stage 1 (`deps`) — chỉ cài thư viện, tận dụng cache:**
  1. `FROM node:22-alpine AS deps`
  2. `WORKDIR /app`
  3. `COPY package.json package-lock.json ./` và `COPY src/api/package.json ./src/api/package.json`
  4. `RUN npm ci --workspace src/api --omit=dev`
- **Stage 2 (`runner`) — tầng chạy gọn, không root:**
  1. `FROM node:22-alpine AS runner`
  2. `WORKDIR /app` + `ENV NODE_ENV=production`
  3. Tạo user không phải `root`: `RUN addgroup -S appgroup && adduser -S appuser -G appgroup`
  4. `COPY --from=deps --chown=appuser:appgroup /app/node_modules ./node_modules` và
     `COPY --chown=appuser:appgroup package.json ./` + `src/api/package.json`
  5. `COPY --chown=appuser:appgroup src/api ./src/api` *(đặt cuối cùng vì đổi thường xuyên nhất)*
  6. `USER appuser`, `EXPOSE 3001`
  7. `HEALTHCHECK` gọi `http://127.0.0.1:3001/api/health`
  8. `CMD ["node", "src/api/index.js"]`

*(Tùy chọn theo xác nhận của Chủ dự án)*: dựng luôn `src/web/Dockerfile` (multi-stage
`node:22-alpine` + `output: "standalone"` trong [src/web/next.config.mjs](../src/web/next.config.mjs))
và `docker-compose.staging.yml` (`api` + `postgres:16-alpine` + `caddy:2-alpine` + `web`,
tất cả `linux/arm64`).

### 4.3 Giải trình cơ chế cache & an toàn

- **Thứ tự các dòng — ít đổi lên trên, hay đổi xuống dưới:** `FROM`, `WORKDIR`,
  `COPY package*.json`, `RUN npm ci` ít khi thay đổi (chỉ khi thêm/bớt thư viện) nên đặt
  trên cùng để Docker dùng lại tầng cache nặng nhất (cài `node_modules` mất hàng chục giây
  tới vài phút). Mã nguồn `src/api` thay đổi gần như mọi lần sửa nên đặt dưới cùng.
- **Dòng nào phải chạy lại khi sửa 1 dòng mã nguồn:** sửa bất kỳ tệp trong `src/api/` →
  Docker tái sử dụng cache từ `FROM` đến hết `RUN npm ci`, **chỉ chạy lại từ dòng
  `COPY --chown=appuser:appgroup src/api ./src/api` trở xuống** (vài trăm ms thay vì cài
  lại toàn bộ thư viện). Sửa `package.json`/`package-lock.json` → cache gãy từ dòng
  `COPY package*.json`, phải chạy lại `npm ci`.
- **Không bao giờ chép `.env`/bí mật vào image:** mỗi lệnh `COPY` tạo 1 layer bất biến lưu
  trong image; dù dòng sau có `rm .env` thì layer cũ vẫn chứa nguyên tệp bí mật và bất kỳ
  ai pull image cũng đọc được. Bí mật **chỉ** được nạp lúc chạy container
  (`--env-file` / Docker Compose / GitHub Secrets). `.dockerignore` là hàng rào thứ hai
  (`.env`, `.env.*`, `**/.env*`, `*.pem`, `*.key`).
- **Chạy bằng user riêng `appuser` (không `root`):** nếu tiến trình bị chiếm quyền, kẻ tấn
  công không có quyền ghi vào hệ thống tệp của container; kết hợp `--omit=dev` để image
  không mang theo công cụ build/thư viện test.

### 4.4 Deploy tự động lên staging & cập nhật `docs/van-hanh.md`

- **Tạo `.github/workflows/deploy-staging.yml`:**
  - Chạy khi merge vào `main` (sau khi CI xanh) hoặc chạy tay (`workflow_dispatch`).
  - Build image `linux/arm64` gắn tag theo mã commit ngắn
    (`ghcr.io/<owner>/<repo>-api:<git-sha>`), đẩy lên GitHub Container Registry (GHCR).
  - SSH vào VPS staging → ghi nhận tag đang chạy hiện tại (`PREVIOUS_TAG`) → `docker pull`
    tag mới → `IMAGE_TAG=<git-sha> docker compose -f docker-compose.staging.yml up -d`
    → kiểm tra `curl -f https://<staging-domain>/api/health` trả `200`. Nếu health check
    thất bại → báo lỗi và hướng dẫn/tự chạy lệnh quay lui về `PREVIOUS_TAG`.
- **Cập nhật [docs/van-hanh.md](van-hanh.md):**
  - Điền bảng 3 môi trường (`dev · staging · production`) ở Mục 1.
  - Chuẩn hóa Mục 2 (danh sách biến môi trường theo tiền tố, không ghi giá trị thật).
  - Bổ sung lệnh deploy staging cụ thể (Mục 3), sửa endpoint kiểm tra sức khỏe thành
    `GET /api/health` (Mục 4), bổ sung cấu hình log JSON + Sentry (Mục 6).
  - Viết chi tiết **quy trình rollback theo image tag (`<previous-sha>`)** trong Mục 7 để bất
    kỳ ai cũng quay lui được trong < 2 phút mà không cần build lại.

---

## 5. Giám sát lỗi (Structured Logging + Sentry) & kiểm chứng cổng ra GĐ 4

### 5.1 Ghi log có cấu trúc (`pino`)

- Cài `pino` trong `src/api`.
- Tạo `src/api/config/logger.js`: xuất logger JSON chuẩn có sẵn `service: "api"`, `env`,
  `level: env.LOG_LEVEL`, cấu hình `redact` tự che `req.headers.cookie`,
  `req.headers.authorization`, `*.password`, `*.token`, `*.secret`.
  *(Giữ che cả cookie và header `Authorization`: theo [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md)
  JWT đi trong cookie `HttpOnly`, nhưng vẫn che sẵn đường `Bearer` cho App Mobile sau này.)*
- Tạo `src/api/middlewares/request-logger.js`: ghi 1 dòng JSON cho mỗi request hoàn tất gồm
  `traceId`, `method`, `path`, `statusCode`, `durationMs`.
- Thay `console.log`/`console.warn`/`console.error` trong
  [src/api/index.js](../src/api/index.js), [src/api/loi.js](../src/api/loi.js),
  [src/api/db/pool.js](../src/api/db/pool.js) bằng `logger`.

### 5.2 Tích hợp Sentry (`@sentry/node`)

- Cài `@sentry/node` trong `src/api`.
- Tạo `src/api/config/sentry.js`: chỉ khởi tạo khi `SENTRY_DSN` có giá trị; gắn
  `environment: env.SENTRY_ENVIRONMENT`, `release: env.SENTRY_RELEASE`; dùng `beforeSend`
  xóa cookie/header xác thực.
- Trong [src/api/loi.js](../src/api/loi.js) (`errorHandler`): mọi lỗi `httpStatus >= 500`
  gọi `captureException(err, { traceId, code: body.code, path, method })`.
- Bổ sung route kiểm thử lỗi **chỉ hoạt động ở `staging`**: `POST /api/debug/sentry-test`
  (chỉ mount/cho phép khi `APP_ENV === "staging"` **và** header `X-Debug-Token` khớp
  `STAGING_DEBUG_TOKEN`; ở `production` luôn trả `404 APP-002`) để bắn 1 lỗi mẫu có chủ đích.

### 5.3 Kiểm chứng cổng ra GĐ 4 (chia 2 chặng minh bạch)

- **Chặng A (thực hiện ngay trong repo & kiểm chứng cục bộ sau khi Chủ dự án duyệt):**
  - Tất cả thay đổi ở Mục 1–5 (`.env.example`, `env.js`, `logger.js`, `sentry.js`, `ci.yml`,
    `deploy-staging.yml`, `Dockerfile`, `.dockerignore`, `docs/van-hanh.md`, unit/integration test).
  - Kiểm chứng: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, chạy thử
    thiếu `DATABASE_URL` xác nhận fail-fast, và (nếu máy có Docker) chạy `docker build` +
    kiểm tra chạy bằng user non-root `appuser`.
- **Chặng B (kiểm chứng trực tiếp trên GitHub + Staging + Sentry — cần hạ tầng thật):**
  - Gắn remote GitHub (hiện `git remote -v` đang trống), mở PR vào `main` xác nhận `ci.yml` xanh.
  - Nạp GitHub Secrets + `.env` trên máy chủ staging (VPS Oracle Cloud ARM64) → deploy bản `v1`
    → xác nhận `GET /api/health` trả `200`.
  - Bắn thử `POST /api/debug/sentry-test` trên staging → xác nhận Sentry nhận đủ báo cáo lỗi
    kèm `traceId`, `environment: staging`, `release`.
  - Deploy bản `v2` (ví dụ đổi nhẹ commit tag) rồi **thực hành rollback thử 1 lần về `v1`
    trên staging**, xác nhận `/api/health` xanh lại và lưu bằng chứng vào nhật ký phiên.

---

## 6. Ba điểm cần Chủ dự án xác nhận trước khi bắt tay sửa tệp

1. ✅ **Đã chốt (2026-12-17) theo [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md):** dùng
   `JWT_SECRET` + `JWT_EXPIRES_IN=15m` + `JWT_REFRESH_EXPIRES_IN=7d`; Access JWT và Refresh
   Token đi qua Cookie `HttpOnly; Secure; SameSite=Lax`; Refresh Token lưu hash trong
   `user_sessions`. **Không** còn `SESSION_SECRET`.
2. **Phạm vi Docker cho bản rỗng staging:** Chỉ dựng `src/api/Dockerfile` +
   `docker-compose.staging.yml` (`api` + `postgres` + `caddy`) cho `/api/health`, hay dựng luôn
   cả `src/web/Dockerfile` cùng đợt này?
3. **Hạ tầng cho Chặng B:** Đã có sẵn repo GitHub, VPS Oracle Cloud ARM64 (staging) và tài
   khoản Sentry chưa để căn chỉnh `deploy-staging.yml` khớp đúng đích triển khai?

> **Lưu ý thứ tự:** đợt đổi xác thực sang JWT (**ADR 002 + 14 tệp sửa + 3 tệp mới**) vẫn
> **chưa commit** trên nhánh `feat/khoi-tao-khung`. Nên chạy `/soat-truoc-khi-day` để chốt
> mốc xanh đó **trước** khi triển khai kế hoạch CI/CD này, để mỗi lần commit chỉ chứa một
> chủ đề và dễ rollback.

---

## 7. Danh sách tệp sẽ tạo / sửa (khi được duyệt)

| Loại | Tệp | Ghi chú |
|---|---|---|
| Tạo mới | `src/api/config/env.js` | Fail-fast kiểm tra biến bắt buộc |
| Tạo mới | `src/api/config/logger.js` | `pino` JSON + `redact` |
| Tạo mới | `src/api/config/sentry.js` | Chỉ bật khi có `SENTRY_DSN` |
| Tạo mới | `src/api/middlewares/request-logger.js` | 1 dòng log / request |
| Tạo mới | `src/api/routes/debug.route.js` | `POST /api/debug/sentry-test` (chỉ `staging` + `STAGING_DEBUG_TOKEN`) |
| Tạo mới | `src/api/Dockerfile` | Multi-stage `node:22-alpine`, non-root |
| Tạo mới | `docker-compose.staging.yml` | `api` + `postgres:16-alpine` + `caddy:2-alpine` (`linux/arm64`) |
| Tạo mới | `.github/workflows/ci.yml` | PR vào `main`: npm ci → lint → typecheck/test → build → gitleaks + npm audit |
| Tạo mới | `.github/workflows/deploy-staging.yml` | Build `linux/arm64` → GHCR → staging → health check |
| Tạo mới | `tests/unit/env.test.js` | Ca thiếu biến / biến yếu / hợp lệ |
| Sửa | `.env.example` | Gom nhóm tiền tố, bỏ biến thừa, thêm `DATABASE_POOL_MAX`/`SENTRY_*`/`STAGING_DEBUG_TOKEN` (chỉ tên + chú thích, **không giá trị thật**) |
| Sửa | `.dockerignore` | Thêm `seed/`, `*.dump`, `*.sql.gz`, `next-env.d.ts`, config test |
| Sửa | `src/api/index.js` | `loadEnvOrExit()` trước khi listen |
| Sửa | `src/api/db/pool.js` | Đọc `DATABASE_POOL_MAX` (fallback `PG_POOL_MAX`) |
| Sửa | `src/api/loi.js` | `logger` + `captureException` cho lỗi ≥ 500 |
| Sửa | `package.json` | Script `lint`, `typecheck` |
| Sửa | `docs/van-hanh.md` | Deploy staging, rollback theo image tag, log/Sentry |
| Sửa | `AGENTS.md` (Mục 3, Mục 6) | Bổ sung lệnh `lint`/`typecheck` và trạng thái |

> **Chưa có trong danh sách này:** `.env` thật, bất kỳ khóa/token thật nào, `git push`, và
> bất kỳ lệnh ghi/xóa/migrate CSDL thật. Các bước đó sẽ hỏi riêng từng lần.
