# Kế hoạch điều chỉnh cấu hình staging theo hạ tầng VPS thật

> Kế hoạch **chỉnh sửa cấu hình Chặng A** cho khớp VPS Oracle Cloud ARM64 thật đã khảo sát
> ngày `2026-12-17`. **Chưa sửa tệp nào** — tài liệu này để Chủ dự án duyệt trước khi thực thi.

| | |
|---|---|
| **Phiên bản** | 0.1 |
| **Ngày lập** | 2026-12-17 |
| **Trạng thái** | ⏳ **Chờ duyệt** (chưa sửa tệp nào) |
| **Căn cứ** | [AGENTS.md](../AGENTS.md) · [ADR 001](adr/001-chon-cong-nghe.md) `Accepted` · [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md) `Accepted` · [vps-staging-survey-2026-12-17.md](vps-staging-survey-2026-12-17.md) · [docker-compose.staging.yml](../docker-compose.staging.yml) · [Caddyfile.staging](../Caddyfile.staging) · [deploy-staging.yml](../.github/workflows/deploy-staging.yml) · [van-hanh.md](van-hanh.md) v0.2 · [ket-qua-ci-cd-staging.md](ket-qua-ci-cd-staging.md) v1.0 |
| **Ràng buộc giữ nguyên** | `linux/arm64` · `AUTH-002`/FEFO chỉ ở `src/api` · **không** sửa ADR đã `Accepted` · **không** ghi giá trị bí mật thật · **không** chạm CSDL thật |

---

## 0. Bối cảnh: VPS thật khác cấu hình mặc định ban đầu

Chặng A đã chốt một stack **tự chứa** (`api` + `postgres` + `caddy`) giả định VPS trống. Khảo sát
read-only ngày `2026-12-17` cho thấy VPS **không trống** — có 4 điểm lệch phải xử lý trước khi
`deploy-staging.yml` chạy được thật.

### 0.1 Bốn phát hiện trên VPS

| # | Hiện trạng thật | Hệ quả với kế hoạch cũ |
|---|---|---|
| 1 | **Cổng `80`/`443` đã có chủ:** `traefik:v3.6` (network `openclaw`) giữ trực tiếp `0.0.0.0:80`/`0.0.0.0:443`. `1Panel-openresty-4Rof` chạy `network_mode: host` ở cổng `8088`, nhận traffic từ `traefik` qua `1panel-traefik-bridge`. `127.0.0.1:3001` và `5432` (nội bộ Docker) **đang trống**. | Container `caddy` trong `docker-compose.staging.yml` **không thể bind** `80`/`443` ⇒ phải bỏ `caddy`. |
| 2 | **SSH `22` bị `iptables` chặn từ Internet** — chỉ vào được qua Tailscale (`ts-input`). | `appleboy/ssh-action` từ GitHub Actions **không SSH được** tới IP công cộng ⇒ cần đường vào qua Tailscale. |
| 3 | **Không cài `ufw`**; dùng `iptables` + `netfilter-persistent` (+ `fail2ban`). `/srv` **trống hoàn toàn**; `/opt` có sẵn `1panel/` và `nhungcogai/` (`ubuntu:docker`). | Không cài `ufw` (xung đột). Chọn thư mục app sạch, không lẫn `/opt/1panel`. |
| 4 | **Tài nguyên:** `aarch64`, 4 vCPU, `15Gi` RAM available, `44G` đĩa trống (OS Ubuntu 24.04.4 LTS). | Đủ chỗ cho staging; giữ ràng buộc image `linux/arm64`. |

> Ghi chú thêm: 1Panel **đã có sẵn** site `nhungcogai.hibacsi.com` và `/opt/nhungcogai` (quyền
> `ubuntu:docker`). Cần đối chiếu xem domain staging sẽ dùng tên nào trước khi cấu hình proxy.

### 0.2 Ba lựa chọn Chủ dự án đã chốt

| Hạng mục | Lựa chọn | Ghi chú |
|---|---|---|
| **Đường nối HTTPS** | **Phương án 2** — bỏ `caddy`, bind `127.0.0.1:3001:3001`, đi qua OpenResty của 1Panel giống `scnc-app` (`traefik` → `1panel-traefik-bridge` → OpenResty `:8088` → `127.0.0.1:3001`) | Không tranh cổng, tận dụng proxy sẵn có |
| **SSH cho `deploy-staging.yml`** | **Tailscale GitHub Action** (kết nối `ts-input`) | GitHub-hosted runner tham gia tailnet tạm thời |
| **`STAGING_APP_DIR`** | ⏳ **Chờ chốt:** `/srv/nhungcogai-staging` *(khuyến nghị — `/srv` trống, chuẩn FHS)* hoặc `/opt/nhungcogai-staging` | Xem Mục 5 |

---

## 1. Chỉnh sửa `docker-compose.staging.yml`

### 1.1 Bảng thay đổi theo vị trí

| Vị trí (dòng hiện tại) | Nội dung hiện tại | Thay đổi | Lý do |
|---|---|---|---|
| **L4** (chú thích đầu tệp) | `api + postgres + caddy (reverse proxy)` | → `api + postgres`; ghi rõ reverse proxy nằm **ngoài** compose: `traefik → OpenResty 1Panel :8088 → 127.0.0.1:3001` | Tài liệu khớp hạ tầng thật |
| **L9–10** (khối "Dùng:") | `curl -f https://<domain>/api/health` | Bổ sung lệnh kiểm tra nội bộ `curl -fsS http://127.0.0.1:3001/api/health` | Phân biệt lỗi container vs lỗi proxy |
| **`services.api` L38–39** | `expose: - "3001"` | → `ports: - "127.0.0.1:3001:3001"` | OpenResty chạy host-network gọi `127.0.0.1:3001`; **không** bind `0.0.0.0` để tránh lộ cổng ra Internet |
| **`services.api`** (mới) | *(không có)* | Thêm `networks: [staging_internal]` | Cô lập khỏi `openclaw` / `1panel-network` / `nhungcogai_internal` |
| **`services.api`** (giữ nguyên) | `env_file: [.env]`, `APP_ENV`, `NODE_ENV`, `PORT`, `depends_on` healthcheck, `logging: *default-logging`, `restart: unless-stopped` | **Không đổi** | Bí mật vẫn chỉ nạp lúc chạy; log xoay vòng `max-size: 10m` / `max-file: 3` giữ nguyên |
| **`services.postgres` L56–57** | `expose: - "5432"` | **Giữ `expose`, tuyệt đối không thêm `ports:`** | Không publish `5432` ra host: Docker tự chèn rule `DOCKER-USER` vượt `iptables INPUT REJECT` ⇒ lộ DB ra Internet |
| **`services.postgres`** (mới) | *(không có)* | Thêm `networks: [staging_internal]` | Chỉ `api` thấy DB |
| **`services.postgres`** (giữ nguyên) | `POSTGRES_*`, `TZ: Asia/Ho_Chi_Minh`, `volume postgres_staging_data`, `healthcheck pg_isready`, `logging` | **Không đổi** | Giữ nguyên dữ liệu & cơ chế chờ DB sẵn sàng |
| **`services.caddy` L70–84** | Toàn bộ service `caddy` (`ports: 80/443`, mount `Caddyfile.staging`) | **Xoá toàn bộ** | Tranh cổng với `traefik`; proxy đã có sẵn ở 1Panel |
| **`networks:`** (mới, sau `services`) | *(không có)* | Thêm `staging_internal: driver: bridge` — **không** đặt `internal: true` | Vẫn cô lập khỏi network khác, nhưng giữ đường ra HTTPS để `api` gửi lỗi lên `sentry.io` |
| **`volumes:` L86–89** | `postgres_staging_data`, `caddy_staging_data`, `caddy_staging_config` | Giữ `postgres_staging_data`; **xoá** 2 volume `caddy_*` | Bỏ tài nguyên thừa sau khi gỡ `caddy` |

### 1.2 Hình dạng sau khi sửa (khung, không phải nội dung cuối)

```yaml
services:
  api:
    image: ghcr.io/${GITHUB_REPOSITORY_OWNER:-local}/nhungcogai-api:${IMAGE_TAG:-local}
    ports:
      - "127.0.0.1:3001:3001"      # OpenResty 1Panel gọi vào đây
    networks: [staging_internal]

  postgres:
    image: postgres:16-alpine
    expose:
      - "5432"                      # chỉ trong mạng nội bộ — KHÔNG ports:
    networks: [staging_internal]
    volumes: [postgres_staging_data:/var/lib/postgresql/data]

networks:
  staging_internal:
    driver: bridge                  # KHÔNG internal: true (api cần ra Sentry)

volumes:
  postgres_staging_data:
```

### 1.3 Điều **không** đổi (giữ đúng Chặng A)

- Anchor `x-logging` (`json-file`, `max-size: 10m`, `max-file: 3`) áp cho **cả `api` và `postgres`**.
- `restart: unless-stopped`, `env_file: .env`, `POSTGRES_PASSWORD` dùng `${POSTGRES_PASSWORD:?...}`.
- Non-root `appuser` đặt ở `src/api/Dockerfile` — **không** thêm `user:` trong compose.
- Không có giá trị bí mật nào trong tệp này.

---

## 2. Chỉnh sửa `.github/workflows/deploy-staging.yml`

| Vị trí (dòng hiện tại) | Thay đổi | Lý do |
|---|---|---|
| **L18–20 `env:`** | Bỏ biến thừa `APP_DIR: ${{ secrets.STAGING_APP_DIR }}` (bước SSH đã dùng trực tiếp secret) | Tránh hai nguồn cấu hình lệch nhau |
| **`jobs.deploy.steps` — chèn trước L64** | Thêm bước **`Tailscale`**: `tailscale/github-action@v3` với `oauth-client-id: ${{ secrets.TS_OAUTH_CLIENT_ID }}`, `oauth-secret: ${{ secrets.TS_OAUTH_SECRET }}`, `tags: tag:ci-deploy`, `ping: ${{ secrets.STAGING_HOST }}` | Runner phải vào tailnet mới chạm được `22`; OAuth client **ephemeral** (node tự dọn, không như auth key tĩnh 90 ngày) |
| **L65–72 `appleboy/ssh-action@v1.2.0`** | Giữ nguyên `host: ${{ secrets.STAGING_HOST }}` nhưng **đổi ý nghĩa giá trị** sang **Tailscale IP `100.x.y.z`**; giữ `username`, `key`, `script_stop`, `envs` | `STAGING_HOST` không còn là IP công cộng |
| **L76–91 (script: tag & pull)** | **Giữ nguyên** `PREVIOUS_TAG`/`CURRENT_TAG` → `.previous_image_tag`/`.current_image_tag`, `docker pull`, `IMAGE_TAG=… docker compose -f docker-compose.staging.yml up -d api` | Đường lùi rollback theo image tag đã nghiệm thu ở Chặng A |
| **L93–104 (health check)** | Thay `sleep 6` bằng 2 tầng có retry: (1) `curl -fsS --retry 5 --retry-delay 2 --retry-connrefused http://127.0.0.1:3001/api/health` — container sống?; (2) `curl -fsS --retry 5 --retry-delay 2 https://${{ secrets.STAGING_DOMAIN }}/api/health` — trọn tuyến `traefik → OpenResty → api` chạy? Lỗi tầng nào thì in rõ tầng đó + lệnh quay lui về `PREVIOUS_TAG` rồi `exit 1` | Tách bệnh container với bệnh proxy/TLS; giảm báo động giả khi container vừa lên |
| **Sau deploy thành công** | Giữ `echo "$IMAGE_TAG" > .current_image_tag` | Giữ hợp đồng rollback |

> Ghi chú thiết kế: nếu **tầng 1 xanh mà tầng 2 đỏ**, job vẫn **fail** (vì với người dùng cuối hệ
> thống chưa dùng được) nhưng thông điệp lỗi chỉ đúng việc cần làm trên Traefik/1Panel.

---

## 3. Cập nhật tài liệu

### 3.1 `docs/van-hanh.md` → **v0.3**

| Mục | Việc cần làm |
|---|---|
| **Header** | `Phiên bản 0.3`, `Cập nhật lần cuối 2026-12-17`, phạm vi ghi rõ *"proxy do 1Panel/Traefik đảm nhiệm, compose chỉ có `api` + `postgres`"* |
| **Mục 3 (Triển khai)** | Sửa sơ đồ deploy: bỏ nhánh `caddy`, thêm `127.0.0.1:3001`; bổ sung `docker compose config` để kiểm cú pháp trước khi `up` |
| **Mục 3.1 — viết lại thành 6 bước** | **1) GitHub:** gắn remote, `push`, Branch Protection `main` (bắt buộc PR + status check `CI`, `Required approvals = 0`, tắt force push & delete).<br>**2) Tailscale (admin console):** khai báo `tagOwners` cho `tag:ci-deploy`; ACL chỉ cho `tag:ci-deploy` → `tag:staging-vps` cổng `22`; tạo **OAuth client** scope `Devices: Core: Write` gắn `tag:ci-deploy`.<br>**3) 7 GitHub Secrets:** `STAGING_HOST` (**Tailscale IP `100.x.y.z`**), `STAGING_USER`, `STAGING_SSH_KEY`, `STAGING_DOMAIN`, `STAGING_APP_DIR`, **`TS_OAUTH_CLIENT_ID`**, **`TS_OAUTH_SECRET`**.<br>**4) VPS ARM64:** tạo `STAGING_APP_DIR` (chủ `ubuntu:docker`), `git clone`, `docker login ghcr.io` nếu package private, tạo `.env` quyền `600` (`POSTGRES_*`, `DATABASE_URL` host `postgres`, `JWT_SECRET` `openssl rand -hex 32`, `SENTRY_DSN`, `SENTRY_ENVIRONMENT=staging`, `SENTRY_RELEASE`, `STAGING_DEBUG_TOKEN` `openssl rand -hex 24`). **Không cài `ufw`** — dùng `iptables` + `netfilter-persistent` sẵn có; **không mở** `22`/`3001`/`5432` ra Internet. Kiểm chứng `ss -tlnp \| grep -E ':(3001\|5432)'` → chỉ thấy `127.0.0.1:3001`, **không** có `5432`.<br>**5) Reverse proxy:** trỏ DNS `<STAGING_DOMAIN>` về IP công cộng VPS; thêm router HTTPS trên **`traefik` v3.6** (`openclaw`) cho `<STAGING_DOMAIN>` chuyển về OpenResty `1Panel-openresty-4Rof:8088` qua `1panel-traefik-bridge` (mô hình `scnc-app`); tạo site Reverse Proxy trong **1Panel OpenResty** cho `<STAGING_DOMAIN>`, upstream `http://127.0.0.1:3001`, cấu hình upstream giữ đủ header `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `Set-Cookie`, `X-Trace-Id`, `X-Debug-Token` **và không đổi tên cookie `ncg_access`/`ncg_refresh`** (ADR 002).<br>**6) Sentry:** tạo project Node.js → DSN vào `.env` trên VPS. |
| **Mục 4 (Kiểm tra sức khoẻ)** | Thêm dòng kiểm tra tuyến proxy: `curl -fsS https://<domain>/api/health` và đối chiếu `X-Trace-Id` với log container |
| **Mục 6 (Log & giám sát)** | Đổi `docker compose … logs -f api` — bỏ nhắc `caddy`; ghi rõ log TLS của proxy nằm ở 1Panel, không trong compose |
| **Mục 7 (Rollback)** | Giữ quy trình `< 2 phút`; bổ sung bước kiểm tra **cả** `http://127.0.0.1:3001/api/health` và `https://<domain>/api/health`; ghi rõ *proxy không đổi khi rollback* (chỉ thay container `api`) |

### 3.2 `docs/ket-qua-ci-cd-staging.md`

| Mục | Việc cần làm |
|---|---|
| **Mục 2 — bảng tệp** | Sửa mô tả `docker-compose.staging.yml` (bỏ `caddy`, thêm `127.0.0.1:3001`, `networks: staging_internal`); đánh dấu `Caddyfile.staging` theo quyết định ở Mục 5 |
| **Mục 3 / Mục 4.3** | Sửa câu *"cho cả `api`, `postgres`, `caddy`"* → *"cho cả `api` và `postgres`"* |
| **Mục 5 (Lưu ý)** | **Xoá** dòng lỗi thời *"Docker daemon cục bộ chưa bật ⇒ chưa build/run được"* (đã nghiệm thu Docker thật ở Phiên 5); thay bằng ghi chú hạ tầng mới |
| **Mục 6 (Checklist Chặng B)** | Đồng bộ theo `van-hanh.md` v0.3: 7 secrets, Tailscale ACL/OAuth, bước cấu hình Traefik + 1Panel OpenResty, kiểm tra không lộ `5432`/`3001`, deploy `v1`, bắn thử Sentry, diễn tập rollback |

### 3.3 Tệp liên quan

| Tệp | Việc cần làm |
|---|---|
| [`docs/adr/001-chon-cong-nghe.md`](adr/001-chon-cong-nghe.md) | **KHÔNG sửa** — ADR `Accepted` cấm sửa đè. Việc bỏ container `caddy` chỉ áp dụng cho `docker-compose.staging.yml`, không đổi quyết định "một domain qua reverse proxy" |
| [`AGENTS.md`](../AGENTS.md) L12 | *(tuỳ chọn)* cập nhật thành `api` + `postgres`, ghi rõ proxy ngoài compose — phải giữ `< 45` dòng |
| [`Caddyfile.staging`](../Caddyfile.staging) | Giữ hoặc xoá theo quyết định ở Mục 5 |

---

## 4. Cách kiểm chứng sau khi sửa

```bash
# 1) Cú pháp compose + YAML
docker compose -f docker-compose.staging.yml config --no-interpolate > /dev/null && echo "compose OK"

# 2) Không còn caddy, không publish 5432, có bind 127.0.0.1:3001
grep -n "caddy" docker-compose.staging.yml || echo "OK: khong con caddy"
grep -nE '^\s*-\s*"[0-9.]*:?5432' docker-compose.staging.yml || echo "OK: khong publish 5432"
grep -n '127.0.0.1:3001:3001' docker-compose.staging.yml

# 3) Bộ kiểm tra giữ xanh (npm test PHẢI chạy ngoài sandbox)
npm run lint && npm run typecheck && npm test && npm run build

# 4) Quét bí mật trên diff + giới hạn dòng AGENTS.md
git diff --name-only | grep -E '(^|/)\.env($|\.)' || echo "OK: khong co .env"
wc -l AGENTS.md   # kỳ vọng < 45
```

Tiêu chí đạt: cả 4 nhóm lệnh đều xanh, `Tests 42 passed (42)`, diff chỉ chạm các tệp đã liệt kê ở
Mục 1–3.

---

## 5. Hai điểm cần Chủ dự án chốt trước khi thực thi

| # | Câu hỏi | Phương án |
|---|---|---|
| **1** | **`STAGING_APP_DIR` đặt ở đâu?** | **(a) `/srv/nhungcogai-staging`** — *khuyến nghị*: `/srv` trống hoàn toàn, chuẩn FHS cho dữ liệu dịch vụ, tách hẳn `/opt/1panel` và `/opt/nhungcogai`.<br>**(b) `/opt/nhungcogai-staging`** — đồng bộ quy ước với `/opt/nhungcogai` sẵn có (`ubuntu:docker`). |
| **2** | **`Caddyfile.staging` xử lý thế nào?** | **(a) Giữ** làm mẫu cho máy dev chạy độc lập, ghi rõ trong chú thích là *không dùng ở VPS staging*. Cần thì thêm `profiles: ["local"]` cho `caddy` để không bật mặc định.<br>**(b) Xoá hẳn** cùng 2 volume `caddy_*` — gọn hơn, nhưng mất mẫu tham chiếu. |

Kèm câu hỏi phụ: **có cập nhật 1 dòng ở `AGENTS.md` L12** cho khớp (`api` + `postgres`) không?

> Sau khi bạn chốt, mình sẽ thực thi đúng phạm vi Mục 1–3, chạy Mục 4 làm bằng chứng, rồi dừng
> chờ duyệt commit (không tự `git push`, không tạo `.env` thật, không đụng CSDL).
