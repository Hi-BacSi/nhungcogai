# Kết quả — Đưa bản rỗng (walking skeleton) qua CI/CD lên staging

> Biên bản **Chặng A** (phần làm được trong repo) của
> [ke-hoach-ci-cd-staging.md](ke-hoach-ci-cd-staging.md) v0.2. Chặng B (nối hạ tầng thật
> GitHub + VPS + Sentry) **chưa thực hiện** vì chưa gắn remote.

| | |
|---|---|
| **Phiên bản** | 1.0 |
| **Cập nhật lần cuối** | 2026-12-17 |
| **Trạng thái** | ✅ Xong **Chặng A** — ⏳ chờ nối **Chặng B** (hạ tầng) |
| **Căn cứ** | [AGENTS.md](../AGENTS.md) · [ADR 001](adr/001-chon-cong-nghe.md) `Accepted` · [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md) `Accepted` · [ke-hoach-ci-cd-staging.md](ke-hoach-ci-cd-staging.md) v0.2 · [van-hanh.md](van-hanh.md) v0.2 |
| **Ràng buộc đã giữ** | `linux/arm64` · tiền `INTEGER` VND · `AUTH-002`/FEFO chỉ ở `src/api` · **không** ghi giá trị bí mật thật · **không** commit/push · **không** đụng CSDL thật |

---

## 1. Kết quả kiểm chứng (output thật)

| # | Lệnh | Kết quả thật | Đạt |
|---|---|---|---|
| 1 | `npm run lint` | exit `0` — `eslint src tests` không báo lỗi | ✅ |
| 2 | `npm run typecheck` | exit `0` — `tsc --noEmit` sạch (`@nhungcogai/web`) | ✅ |
| 3 | `npm test` *(ngoài sandbox)* | `Test Files 4 passed (4)` · **`Tests 42 passed (42)`** — `env.test.js` 14 · `loi.test.js` 12 · `debug.test.js` 7 · `health.test.js` 9 | ✅ |
| 4 | Fail-fast thiếu `DATABASE_URL` | `[api] Cấu hình biến môi trường chưa hợp lệ…` / `- DATABASE_URL: không được để trống` / `- DATABASE_URL: phải bắt đầu bằng postgres:// hoặc postgresql://` → `EXIT_CODE=1` | ✅ |
| 5 | Fail-fast thiếu `JWT_SECRET` | `- JWT_SECRET: không được để trống` → `EXIT_CODE=1` | ✅ |
| 6 | `npm run build` | `✓ Compiled successfully in 937ms` · `✓ Generating static pages (4/4)` | ✅ |
| 7 | `wc -l AGENTS.md` | `44` (< 45) | ✅ |
| 8 | Parse YAML 3 tệp hạ tầng | `docker-compose.staging.yml OK -> x-logging, x-restart, services, volumes` · `ci.yml OK -> name, on, permissions, concurrency, jobs` · `deploy-staging.yml OK -> name, on, permissions, concurrency, env, jobs` | ✅ |
| 9 | `docker info` | `ServerVersion=29.9.3 OSType=linux Architecture=aarch64` | ✅ |
| 10 | `docker images nhungcogai-api:bench` | `DISK USAGE 385MB` · `CONTENT SIZE 86.9MB` | ✅ |
| 11 | `docker run --rm --entrypoint id` | `uid=100(appuser) gid=101(appgroup)` — không phải root | ✅ |
| 12 | `docker exec ncg-api-check ps -o pid,user,group,comm` | `1 appuser appgroup node` | ✅ |
| 13 | `curl http://127.0.0.1:13001/api/health` (trong container) | `HTTP/1.1 200 OK` · `{"status":"ok","database":"down",…}` | ✅ |

**Quét bí mật:** `.env.example` chỉ có tên biến + chú thích, giá trị bí mật để trống
(`JWT_SECRET=`, `DATABASE_URL=`, `SENTRY_DSN=`, `STAGING_DEBUG_TOKEN=`,
`POSTGRES_PASSWORD` chỉ xuất hiện dưới dạng `${POSTGRES_PASSWORD:?...}` trong compose,
không có giá trị). Không đọc/in tệp `.env`.

**Lệnh kiểm chứng nhanh cho phiên sau:**

```bash
npm run lint && npm run typecheck && npm test && npm run build
DATABASE_URL="" JWT_SECRET="local-dev-secret-placeholder" node src/api/index.js; echo "EXIT_CODE=$?"
DATABASE_URL="postgresql://ncg:placeholder@localhost:5432/ncg" JWT_SECRET="" node src/api/index.js; echo "EXIT_CODE=$?"
wc -l AGENTS.md
```

> `npm test` **phải** chạy ngoài sandbox (Supertest cần bind loopback — bẫy đã ghi ở
> [nhat-ky/2026-12-17.md](nhat-ky/2026-12-17.md) Phiên 3).

---

## 2. Tệp đã tạo mới

| Tệp | Nội dung chính |
|---|---|
| [src/api/config/env.js](../src/api/config/env.js) | `validateEnv()` + `loadEnvOrExit()` bằng `zod`: bắt buộc `DATABASE_URL` (`postgres://`/`postgresql://`) và `JWT_SECRET`; ở `staging`/`production` `JWT_SECRET` ≥ 32 ký tự và cấm chuỗi mẫu; `PORT`, `LOG_LEVEL`, `DATABASE_POOL_MAX` (fallback `PG_POOL_MAX`) có kiểu + mặc định. Sai ⇒ in **tên biến** ra `stderr` rồi `exit(1)`, **không in giá trị** |
| [src/api/config/logger.js](../src/api/config/logger.js) | Logger `pino` JSON: `service`, `env`, `level`; `redact` che `cookie`, `authorization`, `password`, `token`, `secret` → `[REDACTED]` |
| [src/api/config/sentry.js](../src/api/config/sentry.js) | `initSentry()` chỉ bật khi có `SENTRY_DSN`; `captureApiException()` gắn tag `traceId`/`errorCode`/`http.method`; `beforeSend` xoá cookie & header xác thực; `flushSentry()` khi tắt máy |
| [src/api/middlewares/request-logger.js](../src/api/middlewares/request-logger.js) | 1 dòng JSON / request khi `finish`: `traceId`, `method`, `path`, `statusCode`, `durationMs` |
| [src/api/routes/debug.route.js](../src/api/routes/debug.route.js) | `POST /api/debug/sentry-test` — chỉ mount khi `APP_ENV=staging` **và** có `STAGING_DEBUG_TOKEN`; sai/thiếu `X-Debug-Token` → `403 AUTH-002` (so sánh `timingSafeEqual`); khớp → ném lỗi có chủ đích → `500 APP-000` + gửi Sentry. `production` luôn `404 APP-002` |
| [src/api/Dockerfile](../src/api/Dockerfile) | Multi-stage `node:22-alpine` (`linux/arm64`), non-root `appuser`, `HEALTHCHECK` bằng `node -e fetch` (không dùng `curl`) |
| [docker-compose.staging.yml](../docker-compose.staging.yml) | `api` + `postgres:16-alpine` + `caddy:2-alpine`; anchor `x-logging` (`json-file`, `max-size: 10m`, `max-file: 3`) **cho mọi service**; `postgres` có `pg_isready` healthcheck; bí mật nạp bằng `env_file: .env` |
| [Caddyfile.staging](../Caddyfile.staging) | `/api/*`, `/docs*`, `/docs.json` → `api:3001`; TLS tự động theo `STAGING_DOMAIN` |
| [.github/workflows/ci.yml](../.github/workflows/ci.yml) | PR + push vào `main`: `npm ci` → `lint` → `typecheck` → `test` → `build` → `docker build` → `gitleaks` → `npm audit` (`continue-on-error`) |
| [.github/workflows/deploy-staging.yml](../.github/workflows/deploy-staging.yml) | Build `linux/arm64` (QEMU + buildx) → GHCR tag `<git-sha>` + `staging-latest` → SSH VPS: lưu `PREVIOUS_TAG` → `compose up -d api` → `curl /api/health`; lỗi thì in lệnh quay lui |
| [eslint.config.mjs](../eslint.config.mjs) | Flat config: JS cho `src/api`/`tests`, TS/TSX cho `src/web`; ignore `.next`, `next-env.d.ts`, build outputs |
| [tests/unit/env.test.js](../tests/unit/env.test.js) | 14 test: bộ hợp lệ, mặc định, alias `PG_POOL_MAX`, thiếu từng biến bắt buộc, sai giao thức, sai `PORT`, `JWT_SECRET` yếu/giá trị mẫu, và `loadEnvOrExit` chỉ in **tên** biến |
| [tests/integration/debug.test.js](../tests/integration/debug.test.js) | 7 test: `production`/`development`/token rỗng → `404`; thiếu & sai token → `403`; đúng token → `500 APP-000` không lộ stack; `/api/health` không đổi hợp đồng |

## 3. Tệp đã chỉnh sửa

| Tệp | Thay đổi |
|---|---|
| [.env.example](../.env.example) | Viết lại gom nhóm tiền tố `APP_`/`DATABASE_`/`JWT_`/`LOG_`/`SENTRY_`/`STAGING_` + `API_URL`/`NEXT_PUBLIC_API_URL`/`E2E_BASE_URL`; bỏ biến thừa `APP_NAME`, `PAGE_SIZE_DEFAULT`, `PAGE_SIZE_MAX`; giá trị bí mật để trống |
| [.dockerignore](../.dockerignore) | Thêm `seed/`, `*.dump`, `*.sql.gz`, `src/web/next-env.d.ts`, `vitest.config.mjs`, `playwright.config.mjs` |
| [src/api/index.js](../src/api/index.js) | `loadEnvOrExit()` → `initSentry()` → `createApp()` → `listen(env.PORT)`; `console.log` → `logger.info`; tắt máy thì `flushSentry()` rồi `closePool()` |
| [src/api/app.js](../src/api/app.js) | Gắn `requestLoggerMiddleware` sau `traceIdMiddleware`; truyền `appEnv`/`stagingDebugToken` xuống router; **không** gọi `loadEnvOrExit()` (để test không bị chặn) |
| [src/api/loi.js](../src/api/loi.js) | `console.error/warn` → `logger.error/warn`; lỗi `≥ 500` gọi `captureApiException(err, { traceId, code, method, path })` |
| [src/api/db/pool.js](../src/api/db/pool.js) | Đọc `DATABASE_POOL_MAX` (fallback `PG_POOL_MAX`), giữ pool lazy, log lỗi nhàn rỗi bằng `logger` |
| [src/api/routes/index.js](../src/api/routes/index.js) | Gắn thêm `createDebugRouter(...)` dưới `/api/debug` |
| [package.json](../package.json) | Thêm `"lint": "eslint src tests"`, `"typecheck": "npm --workspace src/web run typecheck"`; devDependencies `eslint`, `@eslint/js`, `globals`, `typescript-eslint` |
| [src/api/package.json](../src/api/package.json) | Thêm `pino` `^10.4.0`, `@sentry/node` `^11.27.0` |
| [src/web/package.json](../src/web/package.json) | Thêm `"typecheck": "tsc --noEmit"` |
| [AGENTS.md](../AGENTS.md) | Mục 1 (log/Sentry/fail-fast, compose staging), Mục 2 (`.github/workflows`, `config/`, `Dockerfile`), Mục 3 (`lint`, `typecheck`), Mục 4 (quy ước tên biến môi trường), Mục 5 (cấm chép bí mật vào image / chạy `root`), Mục 6 — **44 dòng** |
| [docs/van-hanh.md](van-hanh.md) | v0.2: bảng 3 môi trường (khóa riêng + dữ liệu mẫu/ẩn danh/thật có sao lưu), bảng biến theo tiền tố, deploy staging + Mục 3.1 nối hạ tầng Chặng B, health check `GET /api/health`, log JSON + Sentry + lệnh bắn lỗi mẫu, rollback theo `IMAGE_TAG` < 2 phút |

---

## 4. Giải trình cơ chế `src/api/Dockerfile`

### 4.0 Số đo thực nghiệm build cache (đo thật ngày 2026-12-17)

Môi trường: Docker `29.9.3`, `linux/arm64`. Lệnh đo: `/usr/bin/time -p docker build …`.

| Lần | Thao tác | Thời gian thật (`real`) | Hành vi cache quan sát được |
|---|---|---|---|
| 1 | Build sạch `--no-cache` | **`11.78s`** | `RUN npm ci` chạy mới: `added 135 packages, and audited 137 packages in 3s` (`DONE 3.4s`) |
| 2 | Build lại ngay, không sửa gì | **`0.82s`** | Toàn bộ 17 bước `CACHED`, kể cả `COPY … src/api ./src/api` |
| 3 | Sửa 1 dòng comment trong `src/api/app.js` | **`0.84s`** | `RUN npm ci` vẫn `CACHED`; **chỉ** `#16 COPY … src/api ./src/api` chạy lại (`DONE 0.0s`) rồi export image |
| 4 | Thêm thư viện `ms` vào `src/api/package.json` | **`7.27s`** | Cache gãy từ `COPY package*.json`: `RUN npm ci` chạy lại (`DONE 3.2s`, `added 135 packages`) + export layer `2.7s` |

Kích thước image: `docker images` → **DISK USAGE `385MB`**, **CONTENT SIZE `86.9MB`**;
`docker image inspect` → `Size=385474446 bytes | Arch=arm64 | OS=linux | ConfigUser=appuser`.

> Đối chứng tỉ lệ: sửa mã nguồn `0.84s` ≈ **14%** so với thêm thư viện `7.27s` ≈ **62%** của
> build sạch `11.78s` — đúng mục tiêu “tầng nặng đặt trên, tầng hay đổi đặt dưới”.


### 4.1 Thứ tự dòng & build cache

```text
FROM node:22-alpine AS deps                      ← ít đổi (base image)
WORKDIR /app
COPY package.json package-lock.json ./           ← chỉ đổi khi thêm/bớt thư viện
COPY src/api/package.json ./src/api/package.json
RUN npm ci --workspace src/api --omit=dev        ← TẦNG NẶNG NHẤT (giữ cache ở đây là lãi nhất)
────────────── ranh giới cache ──────────────
FROM node:22-alpine AS runner
RUN addgroup/adduser … (appuser non-root)
COPY --from=deps …/node_modules ./node_modules
COPY --chown=appuser:appgroup src/api ./src/api  ← HAY ĐỔI NHẤT — đặt cuối
USER appuser → EXPOSE 3001 → HEALTHCHECK → CMD
```

- **Sửa một dòng mã nguồn** trong `src/api/` → Docker dùng lại cache tới hết `RUN npm ci`,
  **chỉ chạy lại từ `COPY … src/api ./src/api` trở xuống** (vài trăm ms thay vì cài lại
  toàn bộ `node_modules`).
- **Sửa `package.json`/`package-lock.json`** → cache gãy từ `COPY package*.json`, buộc chạy
  lại `npm ci`.
- `--omit=dev` giữ `eslint`/`vitest`/`playwright` ngoài image sản xuất (image nhỏ, ít bề mặt
  tấn công).

### 4.2 Vì sao tuyệt đối không chép bí mật vào image

Mỗi lệnh `COPY`/`RUN` tạo một **layer bất biến** lưu trong image. Chép `.env` rồi `rm .env`
ở dòng sau **không** xoá được dữ liệu khỏi layer cũ — bất kỳ ai `docker pull` đều đọc lại
được. Vì vậy: **bí mật chỉ nạp lúc chạy** (`env_file: .env` trong compose, `--env-file` khi
chạy tay, hoặc GitHub Secrets trên VPS). `.dockerignore` (`.env`, `.env.*`, `**/.env*`,
`*.pem`, `*.key`) là hàng rào thứ hai — nếu lỡ `COPY . .` thì bí mật cũng không vào context.

### 4.3 An toàn & sức khoẻ container

- **Non-root:** `addgroup -S appgroup && adduser -S appuser -G appgroup` + `USER appuser`.
  Nếu tiến trình bị chiếm quyền, kẻ tấn công không có quyền `root` trong container.
- **`HEALTHCHECK` không dùng `curl`:** alpine không cài `curl`/`wget`; dùng `fetch` có sẵn
  của Node 22:
  `node -e "fetch('http://127.0.0.1:3001/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"`
  (`--interval=30s --timeout=5s --start-period=15s --retries=3`).
- **Log không đầy đĩa:** `docker-compose.staging.yml` đặt `driver: json-file` với
  `max-size: "10m"`, `max-file: "3"` cho **cả `api`, `postgres`, `caddy`** (≤ ~30 MB/service).

---

## 5. Lưu ý & nợ kỹ thuật còn mở

> [!WARNING]
> **`npm audit` báo 6 lỗ hổng có sẵn từ trước** (không phát sinh trong đợt này):
> `vitest`/`tinypool` (critical), `postcss`/`next` (high), `zod` (high).
> Mọi bản sửa đều là **nâng MAJOR** (`vitest` 5, `next` 16, `zod` 4) ⇒ ngoài phạm vi Chặng A.
> Bước audit trong `ci.yml` đã đặt `continue-on-error: true` để báo cảnh báo trên PR mà không
> chặn nhầm; cần xử lý ở phiên riêng rồi bỏ cờ này.

> [!NOTE]
> - **Docker daemon đã bật & đã nghiệm thu đầy đủ** (2026-12-17): `docker info` → `29.9.3 /
>   linux / arm64`; 4 lần build cache đo thật ở Mục 4.0; image `385 MB` (kiểu đĩa) / `86.9 MB`
>   (kiểu nội dung); container chạy bằng `appuser` (`uid=100`), `curl /api/health` trả `200`.
>   Số đo cũng đã ghi vào [README.md](../README.md) Mục 6.
> - **Docker daemon cục bộ chưa bật** ⇒ chưa `docker build`/`docker run` được ở máy này.
>   Bước build image thật đã nằm trong `ci.yml` (bước "Kiểm tra Dockerfile API", kiến trúc
>   runner) và `deploy-staging.yml` (`linux/arm64` + QEMU).
> - **Sự cố trong phiên (đã khắc phục):** lệnh sửa `src/api/loi.js` ban đầu nhân bản nội dung
>   12 lần → khôi phục bằng `git show HEAD:src/api/loi.js`, patch lại đúng (diff cuối +13/−2).
>   `docs/ket-qua-khoi-tao-khung.md` từng bị xoá nhầm → `git checkout --` phục hồi 182 dòng.
> - **`git remote -v` vẫn trống** ⇒ Branch Protection và toàn bộ Chặng B chưa chạy được.
> - **Bộ token `:root`** vẫn thiếu `--color-surface`, `--color-warning`, `--color-info`.
> - **Tác vụ DB** mặc định **chỉ báo cáo** — đợt này không tạo migration, không chạm dữ liệu.

---

## 6. Checklist nối hạ tầng — Chặng B

Chi tiết lệnh nằm ở [van-hanh.md](van-hanh.md) Mục 3.1, 6 và 7.

- [ ] **1. Gắn remote & bảo vệ nhánh**
  `git remote add origin git@github.com:<owner>/<repo>.git` → `git push -u origin main` →
  Branch Protection cho `main` (bắt buộc PR + status check `CI`, `Required approvals = 0`,
  tắt force push & delete).
- [ ] **2. Khai báo GitHub Secrets:** `STAGING_HOST`, `STAGING_USER`, `STAGING_SSH_KEY` (PEM),
  `STAGING_DOMAIN`, `STAGING_APP_DIR`.
- [ ] **3. Chuẩn bị VPS Oracle Cloud ARM64:** cài Docker + Compose plugin, `git clone` repo vào
  `STAGING_APP_DIR`, tạo `.env` quyền `600` với `POSTGRES_*`, `DATABASE_URL` (host `postgres`),
  `JWT_SECRET` (`openssl rand -hex 32`), `SENTRY_DSN`, `SENTRY_ENVIRONMENT=staging`,
  `SENTRY_RELEASE`, `STAGING_DEBUG_TOKEN` (`openssl rand -hex 24`), `STAGING_DOMAIN`; mở
  cổng 80/443, trỏ DNS về VPS (Caddy tự xin TLS).
- [ ] **4. Deploy `v1` & kiểm tra:** `curl -fsS https://<domain>/api/health` → `200`
  `{"status":"ok",…}`; `docker ps` → `(healthy)`.
- [ ] **5. Kiểm chứng Sentry:** `curl -i -X POST https://<domain>/api/debug/sentry-test
  -H "X-Debug-Token: <STAGING_DEBUG_TOKEN>"` → kỳ vọng `500 APP-000` + issue mới trong Sentry
  (`environment=staging`, tag `traceId` khớp header `X-Trace-Id`); thiếu token → `403 AUTH-002`.
- [ ] **6. Thực hành rollback 1 lần:** deploy `v2` → `PREVIOUS="$(cat .previous_image_tag)"` →
  `IMAGE_TAG="$PREVIOUS" docker compose -f docker-compose.staging.yml up -d api` →
  `curl /api/health` xanh lại → lưu output vào nhật ký phiên làm bằng chứng đường lùi hoạt động.

> **Chưa làm và sẽ hỏi riêng từng lần:** `git push`, tạo `.env` thật trên máy chủ, lưu DSN
> thật, và mọi lệnh ghi/xóa/migrate CSDL thật.
