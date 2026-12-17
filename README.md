# Những Cô Gái

Dự án cá nhân được tổ chức theo chuẩn doanh nghiệp ngay từ ngày đầu: tài liệu
là bộ nhớ dài hạn của dự án, code chỉ được viết sau khi đã có PRD, kiến trúc và
ADR tương ứng.

> Trạng thái: **Giai đoạn 4 — dựng khung mã nguồn**. Đã có khung `src/api`
> (Express, 3 lớp, OpenAPI `/docs`) và `src/web` (Next.js 15 App Router).
> Chưa có nghiệp vụ của 8 use case.

---

## 1. Vai trò từng thư mục

| Thư mục | Vai trò |
|---|---|
| `.agents/` | Cấu hình cho Google Antigravity: `rules/` (quy tắc luôn bật), `workflows/` (lệnh mở/đóng phiên, đòi bằng chứng, soát trước khi push), `skills/` (kỹ năng tái sử dụng). |
| `docs/` | Bộ nhớ dài hạn: `PRD.md`, `usecase/` (phỏng vấn, nghiệp vụ, use case, phạm vi, nợ), `adr/` (quyết định kiến trúc), `database/` (sơ đồ, truy vấn), `nhat-ky/` (nhật ký phiên), `templates/` (mẫu chuẩn). |
| `src/api/` | Backend Express 4.21 — `routes/` (Controller) → `services/` (nghiệp vụ) → `repositories/` (CSDL), `db/`, `loi.js` (dịch mã lỗi tập trung), `docs/openapi.js` (tài liệu API tự sinh). |
| `src/web/` | Frontend Next.js 15 App Router: `app/`, `components/`, `api/client.ts`, `hooks/`, `lib/`. |
| `tests/` | Kiểm thử tự động: `unit/` (Vitest), `integration/` (Vitest + Supertest), `e2e/` (Playwright). |
| `data/` | Cơ sở dữ liệu cục bộ khi chạy dev (không commit dữ liệu thật). |
| `seed/` | Dữ liệu mẫu để nạp vào môi trường dev. |
| `scripts/` | Script tiện ích: thiết lập, build, sao lưu, kiểm tra dữ liệu. |

---

## 2. Cài đặt từ máy trắng

Yêu cầu trước: đã có `git` và **Node.js 22 LTS** (`node -v` ≥ `v22`) theo
[ADR 001](docs/adr/001-chon-cong-nghe.md). PostgreSQL chỉ cần khi chạy dữ liệu
thật — bộ kiểm thử chạy được khi **chưa** bật PostgreSQL.

```bash
# 1. Lấy mã nguồn
git clone <URL_REPO> nhungcogai-final
cd nhungcogai-final

# 2. Tạo tệp biến môi trường từ mẫu (KHÔNG commit tệp .env)
cp .env.example .env
#    → mở .env và điền giá trị thật cho môi trường của bạn

# 3. Cài phụ thuộc (gói cho root + src/api + src/web)
npm install

# 4. Chạy ứng dụng (mở 2 terminal)
npm run dev:api    # API  → http://localhost:3001/api/health
                   # Tài liệu API → http://localhost:3001/docs
npm run dev:web    # Web  → http://localhost:3000
```

---

## 3. Kiểm thử

| Tầng | Công cụ | Lệnh |
|---|---|---|
| Unit | Vitest | `npm run test:unit` |
| Integration / API | Vitest + Supertest | `npm run test:integration` |
| **Chạy nhanh (Unit + Integration)** | Vitest + Supertest | **`npm test`** — sau mỗi lần sửa mã |
| E2E | Playwright | `npm run test:e2e` — chậm, trước khi merge/deploy |
| **Toàn bộ bộ kiểm thử** | Vitest + Playwright | **`npm run test:all`** |

> **Người mới clone repo:** chạy `npm install` rồi **`npm run test:all`** là đủ để
> kiểm tra toàn bộ. Chỉ cần `npm test` (nhanh, vài giây) khi đang sửa mã.
> Cấm tự cài thêm thư viện test ngoài bộ đã chốt (`Jest`, `Mocha`, `Chai`,
> `Cypress`, `Puppeteer`…).

---

## 4. Quy ước tên

- Thư mục và tệp kỹ thuật: tiếng Anh, không dấu, chữ thường, nối bằng `-`.
- Tài liệu nghiệp vụ: tiếng Việt có dấu (nội dung), tên tệp không dấu.

---

## 5. Biến môi trường

Xem `.env.example` để biết danh sách biến cần khai báo. Không bao giờ commit `.env`.

---

## 6. Đóng gói Docker (API)

```bash
# Build image sản xuất (multi-stage, node:22-alpine, chạy bằng appuser)
docker build -f src/api/Dockerfile -t nhungcogai-api:local .

# Chạy thử (bí mật nạp lúc chạy, KHÔNG nằm trong image)
docker run --rm -p 3001:3001 --env-file .env nhungcogai-api:local
```

| Số đo (đo thật ngày 2026-12-17) | Giá trị |
|---|---|
| Kích thước image — `docker images` (DISK USAGE) | **385 MB** |
| Kích thước image — CONTENT SIZE | **86.9 MB** |
| `docker image inspect` → `Size` | `385474446` bytes |
| Kiến trúc | `arm64` / `linux` (Apple Silicon; `node:22-alpine` cũng có `amd64`) |
| User trong image | `appuser` (`uid=100`) · nhóm `appgroup` (`gid=101`) — **không phải `root`** |
| Build sạch (`--no-cache`) | `11.78s` |
| Build lại không sửa gì | `0.82s` (toàn bộ tầng `CACHED`) |
| Sửa 1 dòng mã nguồn `src/api/` | `0.84s` (`npm ci` vẫn `CACHED`) |
| Thêm 1 thư viện vào `src/api/package.json` | `7.27s` (`npm ci` chạy lại) |

> Chi tiết cơ chế build cache và bằng chứng: [docs/ket-qua-ci-cd-staging.md](docs/ket-qua-ci-cd-staging.md) Mục 1 và Mục 4.
