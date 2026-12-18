# Kết quả triển khai container Web (Next.js 15) lên Staging

| | |
|---|---|
| **Ngày thực hiện** | 2026-12-18 |
| **Nhánh Git** | `chore/staging-web-container` (tách từ `origin/main`) |
| **Kế hoạch gốc** | [ke-hoach-deploy-web-staging.md](ke-hoach-deploy-web-staging.md) |
| **Trạng thái** | Hoàn tất Phần 1 & kiểm chứng cục bộ — chưa `git commit`, chưa `git push` |

---

## 1. Các tệp đã tạo / cập nhật

- [src/web/Dockerfile](../src/web/Dockerfile): multi-stage `node:22-alpine` (`linux/arm64`), non-root `appuser`, copy đầy đủ `public/` (gồm `logo.jpg`), `.next/`, `next.config.mjs`, chạy `./node_modules/.bin/next start src/web -p 3000 -H 0.0.0.0`.
- [docker-compose.staging.yml](../docker-compose.staging.yml): thêm service `web` (`127.0.0.1:3003:3000`, `API_URL="http://api:3001"`, `NEXT_PUBLIC_API_URL="/api"`).
- [.github/workflows/deploy-staging.yml](../.github/workflows/deploy-staging.yml): build & push thêm image `nhungcogai-web` (`linux/arm64`), deploy `api web`, kiểm tra healthcheck Tầng 1 cho cả `:3001/api/health` và `:3003/login`.
- [.github/workflows/ci.yml](../.github/workflows/ci.yml): thêm bước `Kiểm tra Dockerfile Web`.

---

## 2. Kết quả kiểm chứng cục bộ (output thật)

- `docker compose -f docker-compose.staging.yml config -q`: thoát `0`
- `docker build -f src/web/Dockerfile -t nhungcogai-web:local-verify .`: thoát `0` (`32.7s`, đã xóa image tạm)
- `npm run lint`: thoát `0`
- `npm run typecheck`: thoát `0`
- `npm test`: **13/13** tệp test pass, **79/79** tests pass (`765ms`)

---

## 3. Cấu hình chuẩn cho 1Panel OpenResty trên VPS (Phần 2)

Trong cấu hình site `staging.nhungcogai.com` trên **1Panel → OpenResty**, dán 3 khối `location` sau (thay thế khối proxy cũ đang trỏ toàn bộ vào `3001`):

```nginx
location ^~ /api/ {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location ^~ /docs {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location / {
    proxy_pass http://127.0.0.1:3003;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```
