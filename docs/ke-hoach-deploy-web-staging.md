# Kế hoạch bổ sung container Web (Next.js 15) lên Staging

| | |
|---|---|
| **Ngày lập** | 2026-12-18 |
| **Vấn đề** | `https://staging.nhungcogai.com/api/orders` trả đúng `401 AUTH-001`, nhưng `https://staging.nhungcogai.com/` trả `404 APP-002` |
| **Trạng thái** | Chờ Chủ dự án duyệt để triển khai Phần 1 (PR trên repo) |

---

## 1. Hiện trạng `src/web` trên staging

- **Chưa chạy container/service `web`:** Trong repo hiện chỉ có [src/api/Dockerfile](../src/api/Dockerfile); chưa có `src/web/Dockerfile`.
- [docker-compose.staging.yml](../docker-compose.staging.yml) và [deploy-staging.yml](../.github/workflows/deploy-staging.yml) hiện chỉ build & chạy **2 service: `api` (`127.0.0.1:3001`) + `postgres`**.
- Toàn bộ request vào `https://staging.nhungcogai.com/*` đang đi thẳng tới `127.0.0.1:3001`, nên Express xử lý `/api/*` và `/docs`, còn `/` trả JSON `404 APP-002`.

---

## 2. Đề xuất phương án sửa (tránh cổng `3000`, `3001`, `3002`, `3010`)

Theo bảng cổng đang dùng trên VPS ([vps-staging-survey-2026-12-17.md](vps-staging-survey-2026-12-17.md)), các cổng `127.0.0.1:3000` (`obsidian-web`), `3001` (`api`), `3002` (`skillcapped-downloader`), `3010` (`scnc-app`) đang bận → **chọn cổng trống `127.0.0.1:3003` cho `web`** (map `127.0.0.1:3003:3000`, không lộ ra Internet).

### 2.1 Phần 1 — Trong repo (1 PR nhỏ)

1. **Tạo `src/web/Dockerfile`:**
   - Multi-stage `node:22-alpine`, hỗ trợ `linux/arm64`, chạy non-root `appuser`, `npm run build` + `next start -p 3000`, healthcheck `/login`, không chứa bí mật.
2. **Cập nhật [docker-compose.staging.yml](../docker-compose.staging.yml):** thêm service `web`:
   - `image: ghcr.io/${GITHUB_REPOSITORY_OWNER:-local}/nhungcogai-web:${IMAGE_TAG:-local}`
   - `ports: ["127.0.0.1:3003:3000"]`
   - `environment: { NODE_ENV: production, PORT: "3000", API_URL: "http://api:3001", NEXT_PUBLIC_API_URL: "/api" }`
   - `networks: [staging_internal]`, `depends_on: [api]`, log xoay vòng `10m × 3`.
3. **Cập nhật [deploy-staging.yml](../.github/workflows/deploy-staging.yml):**
   - Build & push thêm image `nhungcogai-web:${GITHUB_SHA}` (platform `linux/arm64`).
   - Khi SSH vào VPS: `docker pull` cả `api` + `web`, `up -d api web`, thêm healthcheck tầng 1 cho `http://127.0.0.1:3003/login` và tầng 2 cho `https://staging.nhungcogai.com/login`.
4. **Cập nhật [ci.yml](../.github/workflows/ci.yml):**
   - Thêm bước `docker build -f src/web/Dockerfile` để CI kiểm tra build ảnh `web` trên mọi PR.

### 2.2 Phần 2 — Cấu hình 1Panel OpenResty trên VPS (giữ nguyên Traefik)

Tách **3 khối `location`** trong site OpenResty của `staging.nhungcogai.com`:
- `location ^~ /api/` → `proxy_pass http://127.0.0.1:3001;` (trỏ thẳng vào Express API, không qua Next.js, giữ nguyên cookie `HttpOnly` & header `Host`/`X-Forwarded-Proto`).
- `location ^~ /docs` → `proxy_pass http://127.0.0.1:3001;` (giữ Swagger UI).
- `location /` → `proxy_pass http://127.0.0.1:3003;` (toàn bộ giao diện Next.js `/`, `/login`, `/don-hang`, `/_next/static/*`).

*(Lưu ý thêm: sau khi `api` + `web` lên, để đăng nhập được trên staging DB cần chạy `migrate up` + `seed/001`..`003` một lần nếu DB staging hiện còn trống — sẽ hỏi duyệt riêng trước khi chạm DB staging.)*
