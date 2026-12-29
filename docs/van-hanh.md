# Vận hành

> Cách đưa phần mềm lên chạy thật, cách giữ nó chạy, và cách ứng cứu khi hỏng.
> Viết để **người khác làm theo mà không cần hỏi bạn**.

| | |
|---|---|
| **Phiên bản** | 0.7 |
| **Cập nhật lần cuối** | 2026-12-29 |
| **Phạm vi đợt này** | Staging chạy đủ **3 container** (`web` + `api` + `postgres`) qua CI/CD; **Production** chạy cả **`https://app.nhungcogai.com`** (quản trị nội bộ) và **`https://nhungcogai.com`** (Landing Page v7 công khai + nút đặt hàng gửi Telegram Bot Mức 2 `PUB-01`, `www.nhungcogai.com` → `301` về `nhungcogai.com`) tại `/srv/nhungcogai-prod` (`docker-compose.prod.yml`, mạng `prod_internal`, cổng `127.0.0.1:3101` API / `127.0.0.1:3103` Web, tắt `/docs` ở OpenResty, user DB `app` 4 quyền). Reverse proxy do **Traefik v3.6** + **1Panel OpenResty** có sẵn trên VPS đảm nhiệm (`traefik` → `1panel-traefik-bridge` → OpenResty `:8088` → staging: `/api/` & `/docs` tới `127.0.0.1:3001` (trừ ngoại lệ `location = /api/public/landing-orders` → `127.0.0.1:3003`), `/` tới `127.0.0.1:3003`; production `app.nhungcogai.com`: `/api/` tới `127.0.0.1:3101`, `/` tới `127.0.0.1:3103`, không mở `/docs`; production `nhungcogai.com`: router Traefik `site-nhungcogai-landing` trong `/opt/1panel/traefik-bridge/docker-compose.yml` + tệp `/opt/1panel/apps/openresty/openresty/conf/conf.d/nhungcogai.com.conf`, `www` → `301`, ngoại lệ `location = /api/public/landing-orders` → `127.0.0.1:3103`, giữ nguyên chặn phần `/api/` còn lại & `/docs` trả `404`, `/` tới `127.0.0.1:3103` — **lưu ý không tạo trùng site `nhungcogai.com` trên UI 1Panel** kẻo ghi đè tệp `conf.d/`; container `web` cần `NODE_OPTIONS="--dns-result-order=ipv4first --no-network-family-autoselection"` để tránh `ETIMEDOUT` IPv6 khi gọi Telegram API từ Docker bridge) |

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
| `TELEGRAM_` | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Chỉ truyền vào container `web` (không gắn `env_file: .env` cho `web` để giữ tách biệt `DATABASE_URL`/`JWT_SECRET`); không dùng `NEXT_PUBLIC_`; `chat_id` là số âm (`-100...`), tách riêng giữa group test (`dev`/`staging`) và group làm việc thật (`production`) |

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
npm run dev:web               # Web :3000

# Staging — tự động
#   merge vào `main` (hoặc Actions → Deploy staging → Run workflow)
#   .github/workflows/deploy-staging.yml:
#     docker build --platform linux/arm64 → GHCR (owner viết thường):
#       - ghcr.io/<owner-lowercase>/nhungcogai-api:<git-sha>
#       - ghcr.io/<owner-lowercase>/nhungcogai-web:<git-sha>
#     → runner vào Tailscale (tag:ci-deploy) → SSH qua Tailscale IP
#     → đồng bộ docker-compose.staging.yml đúng commit lên VPS → lưu PREVIOUS_TAG
#     → pull cả api & web → docker compose -f docker-compose.staging.yml up -d api web
#     → health check 2 tầng (sleep 2 + curl --retry 8 --retry-delay 2 --retry-all-errors):
#         1) http://127.0.0.1:3001/api/health        (container api sống?)
#            http://127.0.0.1:3003/login             (container web sống?)
#         2) https://<staging-domain>/api/health     (trọn tuyến Traefik → OpenResty?)

# Staging — chạy tay trên VPS (cổng 22 bị iptables chặn, chỉ vào qua Tailscale SSH)
cd /srv/nhungcogai-staging
docker pull ghcr.io/<owner-lowercase>/nhungcogai-api:<git-sha>
docker pull ghcr.io/<owner-lowercase>/nhungcogai-web:<git-sha>
GITHUB_REPOSITORY_OWNER=<owner-lowercase> IMAGE_TAG=<git-sha> docker compose -f docker-compose.staging.yml up -d api web
curl -fsS http://127.0.0.1:3001/api/health        # container api sống?
curl -fsS http://127.0.0.1:3003/login             # container web sống?
curl -fsS https://<staging-domain>/api/health     # trọn tuyến proxy?

# Production — app.nhungcogai.com (/srv/nhungcogai-prod, image ghim theo release; v1.0.0 = 2f03c48)
cd /srv/nhungcogai-prod
IMAGE_TAG=2f03c48 docker compose -f docker-compose.prod.yml up -d api web
curl -fsS 'http://127.0.0.1:3101/api/health?check_db=true'  # container API + DB sống?
curl -fsS http://127.0.0.1:3103/login                      # container Web sống?
curl -fsS 'https://app.nhungcogai.com/api/health?check_db=true'  # trọn tuyến proxy HTTPS?
curl -fsS -o /dev/null -w '%{http_code}\n' https://nhungcogai.com/       # Landing Page công khai (200)?
curl -fsS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://www.nhungcogai.com/  # 301 → nhungcogai.com/?
```

**Thứ tự an toàn:** sao lưu → migration → triển khai → kiểm tra → nếu lỗi thì quay lui (Mục 7).

### 3.1 Nối hạ tầng Chặng B (làm một lần, khi repo chưa gắn remote)

1. **GitHub**
   ```bash
   git remote add origin git@github.com:<owner>/<repo>.git
   git push -u origin main
   ```
   Bật Branch Protection cho `main`: bắt buộc PR + status check `CI`, `Required approvals = 0`
   (dự án 1 người), tắt force push & delete.

2. **Tailscale — ACL + OAuth client cho CI**
   - Admin console → **Access controls**: khai báo `tagOwners` cho `tag:ci-deploy`
     (ví dụ `"tag:ci-deploy": ["autogroup:admin"]`) và tag của VPS.
   - ACL **chỉ** cho `tag:ci-deploy` đi tới VPS ở cổng `22`, không mở cổng khác:
     ```json
     { "action": "accept", "src": ["tag:ci-deploy"], "dst": ["tag:staging-vps:22"] }
     ```
   - Settings → **Trust credentials** → tạo credential loại **OAuth**, chọn **Custom scopes**
     → **Keys → Auth Keys → Write**, gắn `tag:ci-deploy`. Node CI là **ephemeral**: tự dọn
     sau khi job xong (khác auth key tĩnh phải thu hồi tay sau 90 ngày). *(Lưu ý: nếu VPS bật
     Tailscale SSH, bổ sung rule `"ssh"` cho `autogroup:member` và `tag:ci-deploy` tới
     `tag:staging-vps` trước khi chuyển VPS sang tagged machine.)*

3. **GitHub Secrets** (Settings → Secrets and variables → Actions) — **7 secret**:

   | Secret | Giá trị |
   |---|---|
   | `STAGING_HOST` | **Tailscale IP** của VPS (`100.x.y.z`) — **không** phải IP công cộng |
   | `STAGING_USER` | `ubuntu` |
   | `STAGING_SSH_KEY` | khóa riêng dạng PEM |
   | `STAGING_DOMAIN` | tên miền staging (dùng cho health check tầng 2) |
   | `STAGING_APP_DIR` | `/srv/nhungcogai-staging` |
   | `TS_OAUTH_CLIENT_ID` | OAuth client ID ở bước 2 |
   | `TS_OAUTH_SECRET` | OAuth client secret ở bước 2 |

4. **VPS Oracle Cloud ARM64** (Ubuntu 24.04, `aarch64`, 4 vCPU · `15Gi` RAM trống · `44G` đĩa)

   ```bash
   sudo mkdir -p /srv/nhungcogai-staging && sudo chown ubuntu:docker /srv/nhungcogai-staging
   git clone <repo> /srv/nhungcogai-staging && cd /srv/nhungcogai-staging
   docker login ghcr.io          # chỉ khi package GHCR là private
   chmod 600 .env                # tạo .env rồi điền các biến liệt kê dưới đây
   docker compose -f docker-compose.staging.yml up -d
   ```

   - `.env` trên máy chủ (quyền `600`) gồm: `POSTGRES_DB`, `POSTGRES_USER`,
     `POSTGRES_PASSWORD`, `DATABASE_URL` (host = `postgres`), `JWT_SECRET`
     (`openssl rand -hex 32`, ≥ 32 ký tự), `SENTRY_DSN`, `SENTRY_ENVIRONMENT=staging`,
     `SENTRY_RELEASE`, `STAGING_DEBUG_TOKEN` (`openssl rand -hex 24`).
     **Không cần** `STAGING_DOMAIN` trong `.env` (chỉ dùng ở GitHub Secrets và proxy).
   - **Tường lửa:** VPS dùng `iptables` + `netfilter-persistent` (+ `fail2ban`), **không cài
     `ufw`** (sẽ xung đột). `INPUT` mặc định `REJECT`; **không mở** `22`, `3001`, `3003`, `5432` ra
     Internet — `22` chỉ vào qua `ts-input`, `3001` và `3003` chỉ bind loopback (`127.0.0.1`), `5432`
     chỉ trong network `staging_internal`.
   - Kiểm chứng cô lập:
     ```bash
     ss -tlnp | grep -E ':(3001|3003|5432)'
     # Kỳ vọng: chỉ có tcp 127.0.0.1:3001 và 127.0.0.1:3003 (docker-proxy); KHÔNG có dòng 5432
     ```

5. **Reverse proxy: `traefik` v3.6 → 1Panel OpenResty `:8088` → `127.0.0.1:3001` (`api`) & `127.0.0.1:3003` (`web`)**
   - Trỏ bản ghi DNS `<STAGING_DOMAIN>` về IP công cộng của VPS.
   - **Traefik** (`traefik:v3.6`, network `openclaw`): thêm router HTTPS cho `<STAGING_DOMAIN>`
     chuyển tiếp về `1panel-traefik-bridge` → `1Panel-openresty-4Rof:8088` (cùng mô hình đang
     chạy cho `scnc-app`). Không đụng router của site khác.
   - **1Panel OpenResty** (host network, cổng `8088`): panel → Websites → tạo site Reverse proxy
     cho `<STAGING_DOMAIN>`, định tuyến `/api/` và `/docs` sang upstream `http://127.0.0.1:3001`,
     còn lại `/` sang `http://127.0.0.1:3003`, bật TLS.
     Giữ đủ header: `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto $http_x_forwarded_proto`
     (vì OpenResty nhận HTTP nội bộ từ Traefik), `Set-Cookie`, `X-Trace-Id`, `X-Debug-Token`.
     **Không đổi tên cookie** `ncg_access` / `ncg_refresh` (ADR 002 phụ thuộc `Path`).

6. **Sentry**: tạo project Node.js → copy DSN vào `.env` của VPS (không vào repo).

## 4. Kiểm tra sức khoẻ

| Hạng mục | Cách kiểm tra | Ngưỡng cảnh báo |
|---|---|---|
| Ứng dụng sống (API nội bộ) | `curl -fsS http://127.0.0.1:3001/api/health` trên VPS → `200` + `{ status: "ok" }` | Mất 2 lần liên tiếp |
| Web sống (nội bộ) | `curl -fsS http://127.0.0.1:3003/login` trên VPS → `200` | Không trả `200` |
| Ứng dụng sống (qua proxy) | `curl -fsS https://<staging-domain>/api/health` → `200`; đối chiếu header `X-Trace-Id` với log container | Lệch traceId hoặc `502/503` |
| Cơ sở dữ liệu | `GET /api/health?check_db=true` trả `200` (`database: "up"`) hoặc truy vấn `SELECT 1` | Lỗi kết nối |
| Tài liệu API | `GET /docs` trả `200 text/html` | Không mở được |
| Docker health | `docker ps` cột `STATUS` ghi `(healthy)` | Rơi về `unhealthy` |
| Cổng không lộ | `ss -tlnp \| grep -E ':(3001\|3003\|5432)'` trên VPS | Có `0.0.0.0:3001`, `0.0.0.0:3003` hoặc bất kỳ dòng `5432` |
| Dung lượng đĩa | `df -h` | < 15% trống |
| Thời gian phản hồi | log JSON `durationMs` | p95 > 300 ms |

## 5. Sao lưu & phục hồi

| Hạng mục | Tần suất | Lưu ở đâu | Thời gian giữ |
|---|---|---|---|
| Cơ sở dữ liệu | Hàng ngày (cron `02:00` giờ VN) | Cục bộ `/srv/nhungcogai-backups/{daily,monthly}` + đẩy ra ngoài VPS bằng `rclone` (Cloudflare R2 / Google Drive · `BACKUP_RCLONE_REMOTE`) | **7 bản ngày + 3 bản tháng** (cục bộ giữ đúng 7/3; remote xoá theo tuổi `--min-age 8d`/`95d`, cảnh báo quá 26 giờ bằng `--check-freshness`) |
| Tệp tải lên | — | Không áp dụng ở v1.0 (chưa có endpoint upload; khi bổ sung ở Bản sau phải bổ sung vào `scripts/sao-luu.sh`) | — |
| Cấu hình `.env`, khóa SSH, PAT GHCR | Mỗi lần đổi | Trình quản lý bí mật của Chủ dự án (Password Manager — không commit, không đưa vào bản dump) | Không giới hạn |

- **Công cụ:** [scripts/sao-luu.sh](../scripts/sao-luu.sh) (`pg_dump` qua `docker compose exec -T postgres`, nén `gzip`, tên `nhungcogai-YYYYMMDD-HHmm.sql.gz`, không ghi đè, kiểm `gzip -t`, thoát mã khác `0` nếu lỗi) và [scripts/khoi-phuc.sh](../scripts/khoi-phuc.sh) (kiểm 4 lớp, bắt buộc gõ chuỗi xác nhận, dừng ngay khi lỗi, in từng bước + tổng thời gian khôi phục).
- **Cron hằng đêm (`02:00`) và cảnh báo quá 26 giờ (`09:00`):** xem hướng dẫn cài trong [ket-qua-sao-luu-khoi-phuc-6b.md](ket-qua-sao-luu-khoi-phuc-6b.md) Phần 3 (`BACKUP_RCLONE_REMOTE=r2:nhungcogai-backups`).
- **Lịch cron đã cài trên `vps-hibacsi` (2026-12-21):**
  - Staging: `02:00` / `09:00` (`TZ=Asia/Ho_Chi_Minh`) → `/srv/nhungcogai-backups` + `gdrive:nhungcogai-backups` (log `/var/log/nhungcogai-sao-luu.log`).
  - Production: `02:15` / `09:15` (`TZ=Asia/Ho_Chi_Minh`, `docker-compose.prod.yml`) → `/srv/nhungcogai-backups-prod` + `gdrive:nhungcogai-backups-prod` (log `/var/log/nhungcogai-prod-sao-luu.log`).
- **Hai chỉ tiêu mục tiêu:**
  - **RPO (mất tối đa bao nhiêu dữ liệu): `24 giờ`** — một bản `pg_dump` hằng đêm lúc `02:00`; job cảnh báo `--check-freshness` lúc `09:00` báo lỗi nếu bản mới nhất đã quá **26 giờ**.
  - **RTO (bao lâu chạy lại được sau sự cố): `< 5 phút`** cho khôi phục CSDL (đo thực tế buổi diễn tập bên dưới: **1 giây** thao tác khôi phục trên dữ liệu seed; khi lên dữ liệu thật còn tính thêm thời gian xác nhận/kiểm chứng thủ công).
- **Kết quả diễn tập khôi phục ngày 2026-12-20** (chạy trên container `postgres:16-alpine` tạm `ncg-pg16-drill-6b`, cổng `127.0.0.1:55435`, không đụng staging/production; container đã dọn sạch sau khi xong):

  | Bước | Kết quả đo |
  |---|---|
  | Dữ liệu nạp | `migrate up` (`001`, `002`) + `seed/001..003` → 17 bảng, `orders` = 12 · `production_batches` = 5 · `order_payments` = 4 |
  | `scripts/sao-luu.sh` (`BACKUP_ALLOW_LOCAL_ONLY=1`) | Tệp `nhungcogai-20261220-2323.sql.gz` — **12 KB** (`9.9K` thực), thời gian **1 giây**, `gzip -t` đạt, `--check-freshness` thoát `0` |
  | Xoá sạch DB (`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`) | `0` bảng trước khi khôi phục |
  | `scripts/khoi-phuc.sh` (truyền chuỗi `TOI DONG Y KHOI PHUC nhungcogai_drill`) | Thoát `0`, in đủ 5 bước + `schema_migrations = 001_init_auth_and_audit, 002_init_orders_and_catalog`, **tổng thời gian khôi phục: 1 giây** |
  | Đối chiếu 3 bảng chính sau khôi phục | `orders` = **12** · `production_batches` = **5** · `order_payments` = **4** — **khớp 100%** trước sao lưu (17 bảng trong `public`) |

- **Phân quyền tài khoản DB vận hành (`app`) — chỉ 4 quyền, không dùng `postgres` trong `.env` thực tế:**
  ```sql
  CREATE ROLE app LOGIN PASSWORD '<mật_khẩu_mạnh>';
  REVOKE CREATE ON SCHEMA public FROM PUBLIC;
  GRANT CONNECT ON DATABASE nhungcogai TO app;
  GRANT USAGE ON SCHEMA public TO app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO app;
  ```
  - Kiểm chứng trên container tạm: `SELECT count(*) FROM orders;` bằng `app` trả đúng `12`; **`DROP TABLE orders;` bị PostgreSQL từ chối (`ERROR: must be owner of table orders`, mã thoát 1)**; `CREATE TABLE hack_test (id int);` bị từ chối (`ERROR: permission denied for schema public`); bảng `orders` vẫn còn nguyên `12` dòng.
  - Khi triển khai lên staging/production: chạy khối SQL trên bằng user quản trị rồi đổi `DATABASE_URL` trong `.env` sang user `app` (nhớ lưu mật khẩu vào Password Manager).

- **Lịch bảo trì:**

  | Tần suất | Việc cần làm | Ngưỡng / Bằng chứng |
  |---|---|---|
  | **Hằng ngày** | Kiểm log cron sao lưu (`/var/log/nhungcogai-sao-luu.log`), xác nhận `--check-freshness` thoát `0` và tệp mới trên remote `rclone` | Có ≥ 1 bản `.sql.gz` < 26 giờ |
  | **Hằng tuần** | Rà `docker ps` (healthy), `df -h` (> 15% trống), `ss -tlnp` không lộ `5432`/`3001`/`3003` ra `0.0.0.0`, xem Sentry/5xx | Không có sự cố mở |
  | **Hằng tháng** | Khôi phục thử 1 bản `.sql.gz` vào container tạm bằng `scripts/khoi-phuc.sh`, đối chiếu số dòng 3 bảng chính, ghi kết quả + RTO vào nhật ký; kiểm tra bản tháng | Bản sao lưu chưa kiểm tra phục hồi thì **không tính là sao lưu** |
  | **Hằng quý** | Xoay mật khẩu DB `app` + `JWT_SECRET`, rà PAT GHCR hạn 90 ngày, kiểm tra `npm audit`/cập nhật bảo mật, xác nhận `.env` + khóa SSH còn trong Password Manager | Không có bí mật quá hạn |

## 6. Nhật ký & giám sát

- **Log có cấu trúc (JSON)** bằng `pino` — mỗi dòng một JSON, gồm `traceId`, `method`, `path`,
  `statusCode`, `durationMs`. Xem log API bằng `docker compose -f docker-compose.staging.yml logs -f api`
  và log Web bằng `docker compose -f docker-compose.staging.yml logs -f web`.
- **Log xoay vòng**: cả `api`, `web` và `postgres` đặt `max-size: "10m"`, `max-file: "3"` (tối đa ~30 MB
  mỗi service).
- **Log TLS / truy cập của proxy** nằm ở **Traefik** và **1Panel OpenResty**, **không** trong
  compose — tra ở panel 1Panel (Websites → Logs) hoặc `docker logs traefik`.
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
| `127.0.0.1:3001` / `:3003` xanh nhưng `https://…` đỏ | Router Traefik hoặc upstream OpenResty sai | Kiểm 1Panel → site Reverse proxy (upstream `127.0.0.1:3001` cho `/api/`, `/docs` và `127.0.0.1:3003` cho `/`) và router Traefik cho domain |
| 502/503 | Ứng dụng chết hoặc quá tải | Xem log, khởi động lại |
| Dữ liệu sai | Migration lỗi / bug nghiệp vụ | **Dừng lại**, không tự sửa dữ liệu thật, báo người phụ trách |
| Chậm bất thường | Truy vấn nặng | Xem [database/truy-van.md](database/truy-van.md) |

### Xử lý sự cố CSDL — 5 bước chuẩn

1. **Dừng `api` khoanh vùng:** `cd /srv/nhungcogai-staging && docker compose -f docker-compose.staging.yml stop api` (khoá luồng ghi mới; nếu web vẫn gọi thì proxy sẽ trả `502/503` có chủ đích để tránh ghi bẩn).
2. **Chụp hiện trạng / sao lưu khẩn cấp (nếu CSDL còn đọc được):** `docker compose -f docker-compose.staging.yml logs --tail=200 api postgres > /tmp/su-co-db.log 2>&1`; nếu `postgres` vẫn chạy và còn đọc được thì chạy ngay `BACKUP_ALLOW_LOCAL_ONLY=1 ./scripts/sao-luu.sh` để lưu bản trước khi sửa, tránh mất dấu vết.
3. **Đối chiếu log & chọn bản sao lưu sạch gần nhất:** kiểm `schema_migrations` (`SELECT version FROM schema_migrations ORDER BY version;`), xem `/var/log/nhungcogai-sao-luu.log` và thư mục `/srv/nhungcogai-backups/daily/` (hoặc remote `rclone ls BACKUP_RCLONE_REMOTE:daily`). Ghi lại tên tệp `.sql.gz` hợp lệ gần nhất **trước thời điểm hỏng**.
4. **Khôi phục bằng script có xác nhận:** chạy `./scripts/khoi-phuc.sh /srv/nhungcogai-backups/daily/nhungcogai-YYYYMMDD-HHmm.sql.gz` và **gõ đúng** chuỗi `TOI DONG Y KHOI PHUC <POSTGRES_DB>`. Script tự dừng ngay (`set -e` + `ON_ERROR_STOP=1`) nếu có lỗi; sau đó kiểm: `curl -fsS 'http://127.0.0.1:3001/api/health?check_db=true'` trả `200` (`database: "up"`) và đếm dòng 3 bảng chính (`orders`, `production_batches`, `order_payments`).
5. **Bật lại dịch vụ, kiểm nghiệp vụ lõi và ghi biên bản:** script đã `start api`; kiểm `curl -fsS http://127.0.0.1:3003/login` + 1 màn hình đọc (VD `/api/reports/pnl`) rồi thông báo nội bộ. Ghi biên bản theo **Mục 8** (thời điểm phát hiện, ảnh hưởng, nguyên nhân gốc, tệp sao lưu đã khôi phục, thời gian khôi phục thực tế, biện pháp phòng ngừa).

### Quay lui (rollback) theo image tag — < 2 phút, không build lại

Mỗi image được gắn tag **git-sha**, nên quay lui chỉ là bật lại tag cũ:

```bash
cd /srv/nhungcogai-staging

# 1) Xem tag đang chạy và tag trước đó
cat .current_image_tag .previous_image_tag

# 2) Quay lui về tag trước (image đã có sẵn ở GHCR, chỉ cần pull)
PREVIOUS="$(cat .previous_image_tag)"
docker pull ghcr.io/<owner-lowercase>/nhungcogai-api:$PREVIOUS
docker pull ghcr.io/<owner-lowercase>/nhungcogai-web:$PREVIOUS
GITHUB_REPOSITORY_OWNER=<owner-lowercase> IMAGE_TAG="$PREVIOUS" docker compose -f docker-compose.staging.yml up -d api web

# 3) Kiểm chứng đã lùi đúng — cả 2 tầng
curl -fsS http://127.0.0.1:3001/api/health
curl -fsS http://127.0.0.1:3003/login
curl -fsS https://<staging-domain>/api/health
echo "$PREVIOUS" > .current_image_tag
```

- Rollback **không** đụng CSDL: `docker compose ... up -d api web` chỉ thay container API và Web,
  volume `postgres_staging_data` giữ nguyên.
- Rollback **không** đụng proxy: router Traefik và site OpenResty giữ nguyên, chỉ đổi image.
- Chỉ quay lui migration **khi có kế hoạch đã viết và bản sao lưu mới nhất**.
- **Thực hành rollback 1 lần trên staging** (làm ngay khi Chặng B sẵn sàng):
  deploy `v1` → `curl /api/health` xanh → deploy `v2` → chạy 3 lệnh trên về `v1` →
  `curl /api/health` xanh lại → lưu output vào nhật ký phiên làm bằng chứng đường lùi hoạt động.
- Ghi biên bản sự cố ngay sau khi ổn định.

## 8. Biên bản sự cố

Mỗi sự cố production ghi lại: thời điểm phát hiện, ảnh hưởng, nguyên nhân gốc,
cách khắc phục, việc phòng ngừa tái diễn. Lưu cùng nhật ký ngày xảy ra sự cố.
