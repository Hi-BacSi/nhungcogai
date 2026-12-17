# Vận hành

> Cách đưa phần mềm lên chạy thật, cách giữ nó chạy, và cách ứng cứu khi hỏng.
> Viết để **người khác làm theo mà không cần hỏi bạn**.

| | |
|---|---|
| **Phiên bản** | 0.2 |
| **Cập nhật lần cuối** | 2026-12-17 |
| **Phạm vi đợt này** | Bản rỗng (walking skeleton): `src/api` + `GET /api/health` lên **staging** qua CI/CD |

## 1. Môi trường

| Môi trường | Mục đích | Khóa & bí mật | Dữ liệu | Ai được truy cập |
|---|---|---|---|---|
| `development` | Máy cá nhân | `.env` cục bộ (không commit); `JWT_SECRET` dùng thử | **Dữ liệu mẫu** (seed/mock) | Người phát triển |
| `staging` | Kiểm thử trước phát hành | **Bộ khóa riêng**: GitHub Secrets + `.env` trên VPS staging; `JWT_SECRET` ≥ 32 ký tự | **Dữ liệu giống thật nhưng ẩn danh** (không SĐT/họ tên/đơn thật) | Chủ dự án / kiểm thử |
| `production` | Người dùng thật | **Bộ khóa riêng biệt tuyệt đối**, không dùng chung với `dev`/`staging` | **Dữ liệu thật** 2 chi nhánh, **có sao lưu `pg_dump` hằng đêm ra ngoài VPS** | Đội vận hành nội bộ |

> Ba môi trường **không** dùng chung bất kỳ `JWT_SECRET`, `DATABASE_URL`, `SENTRY_DSN` hay
> mật khẩu CSDL nào.

## 2. Biến môi trường

Xem [.env.example](../.env.example) — **chỉ tên biến + chú thích, không giá trị thật**.

| Nhóm | Biến | Ghi chú |
|---|---|---|
| `APP_` | `APP_ENV`, `NODE_ENV`, `PORT` | Quyết định độ chặt kiểm tra khi khởi động |
| `DATABASE_` | `DATABASE_URL` (**bắt buộc**), `DATABASE_POOL_MAX` | Chỉ `src/api` được dùng |
| `JWT_` | `JWT_SECRET` (**bắt buộc**, ≥ 32 ký tự ở staging/production), `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | ADR 002 |
| `LOG_` | `LOG_LEVEL` | `debug` (dev) / `info` (staging, production) |
| `SENTRY_` | `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` | Trống `SENTRY_DSN` = **tắt** Sentry |
| `STAGING_` | `STAGING_DEBUG_TOKEN` | Chỉ staging; production luôn tắt endpoint debug |

Nguyên tắc:

- Giá trị thật **chỉ** đặt trong `.env` (không commit) hoặc trong GitHub Secrets / trình quản
  lý bí mật của máy chủ.
- Mọi biến mới phải được thêm vào `.env.example` kèm chú thích.
- **Kiểm tra lúc khởi động (fail-fast):** thiếu `DATABASE_URL` hoặc `JWT_SECRET` thì API **in
  rõ tên biến thiếu** ra `stderr` rồi **dừng ngay** (mã thoát `1`), không chạy nửa vời.

## 3. Triển khai

```bash
# Cục bộ (dev)
cp .env.example .env          # rồi điền giá trị thật, KHÔNG commit
npm install
npm run dev:api               # API :3001 + /docs

# Staging — tự động
#   merge vào `main` (hoặc Actions → Deploy staging → Run workflow)
#   .github/workflows/deploy-staging.yml:
#     docker build --platform linux/arm64 → GHCR (ghcr.io/<owner>/nhungcogai-api:<git-sha>)
#     → SSH VPS → lưu PREVIOUS_TAG → docker compose -f docker-compose.staging.yml up -d api
#     → curl -f https://<staging-domain>/api/health

# Staging — chạy tay trên VPS
cd ~/nhungcogai-final
docker pull ghcr.io/<owner>/nhungcogai-api:<git-sha>
IMAGE_TAG=<git-sha> docker compose -f docker-compose.staging.yml up -d api
curl -fsS https://<staging-domain>/api/health
```

**Thứ tự an toàn:** sao lưu → migration → triển khai → kiểm tra → nếu lỗi thì quay lui (Mục 7).

### 3.1 Nối hạ tầng Chặng B (làm một lần, khi repo chưa gắn remote)

1. **GitHub**
   ```bash
   git remote add origin git@github.com:<owner>/<repo>.git
   git push -u origin main
   ```
   Bật Branch Protection cho `main` (bắt buộc PR + status check `CI`), tắt force push & delete.
2. **GitHub Secrets** (Settings → Secrets and variables → Actions):
   `STAGING_HOST`, `STAGING_USER`, `STAGING_SSH_KEY` (khóa riêng dạng PEM),
   `STAGING_DOMAIN`, `STAGING_APP_DIR` (ví dụ `/home/ubuntu/nhungcogai-final`).
3. **VPS Oracle Cloud ARM64**
   - Cài Docker Engine + Docker Compose plugin.
   - `git clone` repo vào `STAGING_APP_DIR`; `git pull` mỗi lần deploy.
   - Tạo `.env` trên máy chủ (quyền `600`), điền: `POSTGRES_DB`, `POSTGRES_USER`,
     `POSTGRES_PASSWORD`, `DATABASE_URL` (host = `postgres`), `JWT_SECRET` (≥ 32 ký tự,
     `openssl rand -hex 32`), `SENTRY_DSN`, `SENTRY_ENVIRONMENT=staging`, `SENTRY_RELEASE`,
     `STAGING_DEBUG_TOKEN` (`openssl rand -hex 24`), `STAGING_DOMAIN`.
   - Mở cổng 80/443; trỏ DNS `STAGING_DOMAIN` về IP VPS (Caddy tự xin TLS).
4. **Sentry**: tạo project Node.js → copy DSN vào `.env` của VPS (không vào repo).

## 4. Kiểm tra sức khoẻ

| Hạng mục | Cách kiểm tra | Ngưỡng cảnh báo |
|---|---|---|
| Ứng dụng sống | `GET /api/health` trả `200` + `{ status: "ok" }` | Mất 2 lần liên tiếp |
| Cơ sở dữ liệu | `GET /api/health?check_db=true` trả `200` (`database: "up"`) hoặc truy vấn `SELECT 1` | Lỗi kết nối |
| Tài liệu API | `GET /docs` trả `200 text/html` | Không mở được |
| Docker health | `docker ps` cột `STATUS` ghi `(healthy)` | Rơi về `unhealthy` |
| Dung lượng đĩa | `df -h` | < 15% trống |
| Thời gian phản hồi | log JSON `durationMs` | p95 > 300 ms |

## 5. Sao lưu & phục hồi

| Hạng mục | Tần suất | Lưu ở đâu | Thời gian giữ |
|---|---|---|---|
| Cơ sở dữ liệu | Hàng ngày | _..._ (Google Drive / Cloudflare R2 / Telegram) | _N_ ngày |
| Tệp tải lên | Hàng ngày | _..._ | _N_ ngày |
| Cấu hình `.env` | Mỗi lần đổi | Trình quản lý bí mật (không commit) | Không giới hạn |

- **Kiểm tra phục hồi hàng tháng**: khôi phục thử vào môi trường tạm và ghi kết quả.
- Bản sao lưu chưa kiểm tra phục hồi thì **không tính là sao lưu**.

## 6. Nhật ký & giám sát

- **Log có cấu trúc (JSON)** bằng `pino` — mỗi dòng một JSON, gồm `traceId`, `method`, `path`,
  `statusCode`, `durationMs`. Xem bằng `docker compose -f docker-compose.staging.yml logs -f api`.
- **Log xoay vòng**: mọi service đặt `max-size: "10m"`, `max-file: "3"` (tối đa ~30 MB/service).
- **Che dữ liệu nhạy cảm**: `redact` tự thay cookie, header `Authorization`, `password`, `token`,
  `secret` bằng `[REDACTED]`. Không log dữ liệu cá nhân, mật khẩu, token.
- **Sentry**: chỉ bật khi có `SENTRY_DSN`; mọi lỗi `5xx` gửi kèm `traceId`, `environment`,
  `release`; `beforeSend` xoá cookie/header trước khi gửi.
- **Bắn thử lỗi trên staging (xác nhận Sentry nhận báo cáo):**
  ```bash
  curl -i -X POST https://<staging-domain>/api/debug/sentry-test \
    -H "X-Debug-Token: <STAGING_DEBUG_TOKEN>"
  # Kỳ vọng: 500 + {"code":"APP-000",...} và một issue mới trong Sentry
  #          (environment=staging, tag traceId khớp header X-Trace-Id)
  curl -i -X POST https://<staging-domain>/api/debug/sentry-test   # thiếu token → 403 AUTH-002
  ```
  Ở `production` endpoint này **luôn** trả `404 APP-002`.
- Cảnh báo được gửi tới: _..._

## 7. Xử lý sự cố

| Triệu chứng | Nguyên nhân thường gặp | Việc cần làm |
|---|---|---|
| Ứng dụng không lên | Thiếu biến môi trường | Xem log: dòng `- <TÊN_BIẾN>: ...` chỉ đúng biến thiếu rồi đối chiếu `.env.example` |
| 502/503 | Ứng dụng chết hoặc quá tải | Xem log, khởi động lại |
| Dữ liệu sai | Migration lỗi / bug nghiệp vụ | **Dừng lại**, không tự sửa dữ liệu thật, báo người phụ trách |
| Chậm bất thường | Truy vấn nặng | Xem [database/truy-van.md](database/truy-van.md) |

### Quay lui (rollback) theo image tag — < 2 phút, không build lại

Mỗi image được gắn tag **git-sha**, nên quay lui chỉ là bật lại tag cũ:

```bash
cd <STAGING_APP_DIR>

# 1) Xem tag đang chạy và tag trước đó
cat .current_image_tag .previous_image_tag

# 2) Quay lui về tag trước (image đã có sẵn ở GHCR, chỉ cần pull)
PREVIOUS="$(cat .previous_image_tag)"
docker pull ghcr.io/<owner>/nhungcogai-api:$PREVIOUS
IMAGE_TAG="$PREVIOUS" docker compose -f docker-compose.staging.yml up -d api

# 3) Kiểm chứng đã lùi đúng
curl -fsS https://<staging-domain>/api/health
echo "$PREVIOUS" > .current_image_tag
```

- Rollback **không** đụng CSDL: `docker compose ... up -d api` chỉ thay container API,
  volume `postgres_staging_data` giữ nguyên.
- Chỉ quay lui migration **khi có kế hoạch đã viết và bản sao lưu mới nhất**.
- **Thực hành rollback 1 lần trên staging** (làm ngay khi Chặng B sẵn sàng):
  deploy `v1` → `curl /api/health` xanh → deploy `v2` → chạy 3 lệnh trên về `v1` →
  `curl /api/health` xanh lại → lưu output vào nhật ký phiên làm bằng chứng đường lùi hoạt động.
- Ghi biên bản sự cố ngay sau khi ổn định.

## 8. Biên bản sự cố

Mỗi sự cố production ghi lại: thời điểm phát hiện, ảnh hưởng, nguyên nhân gốc,
cách khắc phục, việc phòng ngừa tái diễn. Lưu cùng nhật ký ngày xảy ra sự cố.
