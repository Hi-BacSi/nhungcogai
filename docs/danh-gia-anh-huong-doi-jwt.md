# Đánh giá ảnh hưởng — Đổi cơ chế xác thực từ Session sang JWT

> **Loại tài liệu:** báo cáo rà soát (chưa triển khai).
> **Mục tiêu:** liệt kê **mọi** nơi trong dự án đang nhắc tới `SESSION_SECRET`, `session` hoặc
> `cookie HttpOnly` để chuẩn bị đổi sang **JWT (`JWT_SECRET`)** — Mức 4: Đổi kiến trúc xác thực.
> **Ràng buộc:** tài liệu này **chỉ báo cáo**, chưa sửa bất kỳ tệp nào khác trong dự án.

| | |
|---|---|
| **Ngày rà soát** | 2026-12-17 |
| **Trạng thái** | **Chờ Chủ dự án duyệt — chưa sửa tệp nào** |
| **Căn cứ** | [AGENTS.md](../AGENTS.md) · [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) (`Accepted`) · [kien-truc.md](kien-truc.md) · [api.md](api.md) · [phan-quyen.md](phan-quyen.md) · [database/so-do.md](database/so-do.md) · [ke-hoach-ci-cd-staging.md](ke-hoach-ci-cd-staging.md) · [.env.example](../.env.example) |
| **Phạm vi quét** | Toàn bộ kho mã, loại trừ `.git/`, `node_modules/`, `.next/`, `.env` (không đọc tệp bí mật) |

---

## 0. Ghi chú đối chiếu trước khi sửa

- **Hai tệp được yêu cầu đọc nhưng không có dòng nào bị ảnh hưởng trực tiếp:**
  - [PRD.md](PRD.md): **0 dòng** nhắc `SESSION_SECRET` / `session` / `cookie HttpOnly`
    (chỉ liên kết `ADR 001` ở dòng 57).
  - [van-hanh.md](van-hanh.md): **0 dòng** nhắc trực tiếp (Mục 2 dòng 21 trỏ sang
    `.env.example`; Mục 6 dòng 69 đã ghi *"Không log dữ liệu cá nhân, mật khẩu, token"*).
    Tuy vậy, phần deploy/rollback của tài liệu này sẽ **được kế hoạch**
    [ke-hoach-ci-cd-staging.md](ke-hoach-ci-cd-staging.md) Mục 4.4 cập nhật kèm đợt CI/CD.
- **Các tệp lịch sử — TUYỆT ĐỐI KHÔNG sửa đè:**
  - [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) (dòng 76, 126, 134, 141) —
    giữ nguyên nguyên văn theo quy tắc ADR; chỉ **dẫn chiếu** từ ADR mới.
  - `nhat-ky/2026-12-13.md` … `nhat-ky/2026-12-17.md` — nhật ký đã ghi, không viết lại.
  - [ket-qua-khoi-tao-khung.md](ket-qua-khoi-tao-khung.md) — biên bản mốc Bước 4.2 đã qua.

---

## 1. Danh sách mọi tệp bị ảnh hưởng (kèm số dòng cụ thể)

### Nhóm A — Tài liệu thiết kế & ADR

| Tệp | Các dòng bị ảnh hưởng | Nội dung hiện tại |
|---|---|---|
| `docs/adr/002-doi-co-che-xac-thuc-jwt.md` | *(Tạo mới)* | Chưa có — bắt buộc lập ADR mới thay vì sửa đè `ADR 001`. |
| [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) | L76, L126, L134, L141 | **Không sửa đè** — giữ nguyên nguyên văn; chỉ dẫn chiếu từ `ADR 002`. |
| [kien-truc.md](kien-truc.md) | L5, L12, L14, L34, L65, L113, L139–140, L153–154, L165–166, L181–183, L270, L297, L329, L352–355 | Tham chiếu `ADR 001`; mô tả cookie phiên `HttpOnly`; sơ đồ Mermaid (`Cookie HttpOnly`); AuthN đọc cookie tra `user_sessions`; bảng cắt tầng *"Redis Cache / Session Store phân tán"*; ngưỡng cảnh báo #10; mục chốt sliding 7 ngày / tối đa 30 ngày. |
| [api.md](api.md) | L17, L29, L83, L172–174, L263 | Mục 1.1 ghi *"Cookie phiên `HttpOnly` … **không** dùng `Authorization: Bearer` ở v1.0"*; Mục 1.4 (`401`); Mục 2.1 (`POST /api/auth/login` trả `Set-Cookie: sid`, `POST /api/auth/logout`, `GET /api/auth/me`); Mục 3.2 giải thích đường dẫn `auth`. |
| [phan-quyen.md](phan-quyen.md) | L24, L151 | L24: AuthN xác thực phiên cookie `HttpOnly`; L151: lọc `user_sessions.user_id = req.user.id` cho `/api/auth/logout`, `/api/auth/me`. |
| [database/so-do.md](database/so-do.md) | L25, L43, L156–172, L456, L504–505, L538 | Bảng #5 `user_sessions`; cột `token_hash` = *Hash SHA-256 của session token trong cookie `HttpOnly`*; quan hệ ERD `users \|\|--o{ user_sessions`; 2 index `uq_user_sessions_token_hash` + `idx_user_sessions_user_id`; Quyết định #2 *"Cơ chế lưu phiên … `user_sessions` + cookie `HttpOnly`"*. **Tác vụ DB: chỉ báo cáo, chỉ sửa sau khi Chủ dự án duyệt.** |
| 7 sơ đồ tuần tự trong `docs/so-do/`: [tao-don-hang.md](so-do/tao-don-hang.md), [cap-nhat-don-hang.md](so-do/cap-nhat-don-hang.md), [huy-don-hang.md](so-do/huy-don-hang.md), [xuat-kho-fefo.md](so-do/xuat-kho-fefo.md), [nhap-hoan-kho-fefo.md](so-do/nhap-hoan-kho-fefo.md), [thu-tien-don-hang.md](so-do/thu-tien-don-hang.md), [ban-tai-quay-pos.md](so-do/ban-tai-quay-pos.md) | Mỗi tệp: **L21** và **L24** | L21: `Browser->>API: … (Cookie sid · JSON body)`; L24: `API->>DB: Kiểm tra user_sessions (token_hash)`. |

### Nhóm B — Kế hoạch & cấu hình

| Tệp | Các dòng bị ảnh hưởng | Nội dung hiện tại |
|---|---|---|
| [ke-hoach-ci-cd-staging.md](ke-hoach-ci-cd-staging.md) | L13, L36, L38–41, L47, L57, L73, L85, L190, L203, L231–232 | Đang giữ `SESSION_SECRET` theo `kien-truc.md` Mục 5; kiểm tra fail-fast `SESSION_SECRET` (≥ 32 ký tự ở staging/production); test `env.test.js`; `redact` cookie/authorization; **Câu hỏi xác nhận #1** ở Mục 6. |
| [.env.example](../.env.example) | L19 | `SESSION_SECRET=change-me-to-a-long-random-string` |
| [AGENTS.md](../AGENTS.md) | L7, L42–44 | Hiện chưa nhắc `SESSION_SECRET`, nhưng Mục 1 (L7) chỉ trích dẫn `ADR 001` — cần dẫn thêm `ADR 002` (vẫn giữ tổng số dòng < 45). |

### Nhóm C — Mã nguồn & test

| Tệp | Các dòng bị ảnh hưởng | Nội dung hiện tại |
|---|---|---|
| [../src/api/docs/openapi.js](../src/api/docs/openapi.js) | L39–45, L157 | `securitySchemes.cookieAuth` (`in: "cookie"`, `name: "ncg_session"`) + mô tả cookie phiên; mô tả `/api/health` nhắc *"không cần cookie phiên"*. |
| [../src/api/app.js](../src/api/app.js) | L3, L31 | `import cookieParser from "cookie-parser"` và `app.use(cookieParser())`. |
| [../src/api/package.json](../src/api/package.json) | L13 | `"cookie-parser": "^1.4.7"` (chưa có thư viện ký/xác thực JWT như `jsonwebtoken` hoặc `jose`). |
| [../src/web/api/client.ts](../src/web/api/client.ts) | L42, L62, L79 | `credentials: "include"` (L62); hằng `SESSION_EXPIRED` (L42, L79) — mã lỗi `AUTH-001` vẫn giữ nguyên theo [bang-ma-loi.md](bang-ma-loi.md). |
| `tests/` | *(0 dòng)* | Hiện **chưa có** test nào nhắc `SESSION_SECRET`, `session` hay `cookie`. |

---

## 2. Đề xuất nội dung sẽ đổi ở từng tệp

### 2.1 Lập ADR mới — `docs/adr/002-doi-co-che-xac-thuc-jwt.md` *(tạo mới)*

> **Tuyệt đối không sửa đè [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md).**

- **Trạng thái:** `Accepted` — bổ sung / thay thế **riêng phần cơ chế xác thực** trong `ADR 001`;
  giữ nguyên toàn bộ stack Next.js 15 + Express 4.21 + PostgreSQL 16 + `linux/arm64`.
- **Nội dung cần chốt:**
  - Chuyển từ Session (`SESSION_SECRET`) sang **JWT ký bằng `JWT_SECRET`** (HS256;
    tối thiểu 32 ký tự ở `staging`/`production`).
  - **Cấu trúc payload tối giản:** `sub` = `user_id`, `jti`, `iat`, `exp`. Không nhồi danh sách
    quyền cứng quá hạn nếu vẫn cần thu hồi tức thì (`UC-01` E4 khóa tài khoản, `UC-33` E9).
  - **Thời hạn token:** `JWT_EXPIRES_IN` (v.d. `15m` cho Access Token + Refresh Token `7d`–`30d`),
    hoặc single token `7d` nếu chọn mô hình đơn giản.
  - **Cách vận chuyển:** `Authorization: Bearer <token>` hoặc Cookie `HttpOnly` (xem Mục 3.1).
  - **Phương án thu hồi:** cách xử lý `POST /api/auth/logout` và thu hồi phiên ngay khi khóa
    tài khoản (xem Mục 3.2).

### 2.2 Nhóm A — Tài liệu thiết kế

- **[kien-truc.md](kien-truc.md):**
  - Thêm liên kết `ADR 002` ở phần đầu (L5, L12, L14).
  - Cập nhật L34 (cookie phiên), sơ đồ Mermaid (L65, L113), guardrail #2 (L139–140),
    bảng 4 tầng (L153–154), Tầng 1–2 (L165–166, L181–183), ví dụ End-to-End (L270),
    bảng cắt tầng Redis Session Store (L297), ngưỡng #10 (L329) và Mục 5 (L352–355)
    theo đúng cơ chế JWT đã chốt ở `ADR 002`.
- **[api.md](api.md):**
  - Thêm liên kết `ADR 002` (L17).
  - Sửa Mục 1.1 (L29) & Mục 1.4 (L83): bỏ câu *"không dùng `Authorization: Bearer`"*;
    mô tả xác thực JWT (`401 AUTH-001` khi thiếu / hết hạn / chữ ký không hợp lệ).
  - Sửa Mục 2.1 (L172–174):
    - `POST /api/auth/login` → `{ access_token, token_type: "Bearer", expires_in, user, roles, branches }`
      (kèm `refresh_token` hoặc `Set-Cookie` nếu dùng cặp token).
    - `POST /api/auth/logout` & `GET /api/auth/me` → nhận JWT thay cho cookie `sid`.
    - Thêm `POST /api/auth/refresh` nếu chọn mô hình Access + Refresh Token.
  - Cập nhật giải thích ở Mục 3.2 (L263).
- **[phan-quyen.md](phan-quyen.md):**
  - Sửa L24 (AuthN xác thực JWT + kiểm tra trạng thái khóa tài khoản).
  - Sửa L151 (lọc theo `req.user.id`; giữ bảng refresh token nếu có, hoặc bỏ tham chiếu
    `user_sessions` nếu chọn stateless thuần).
- **[database/so-do.md](database/so-do.md)** *(chỉ áp dụng khi Chủ dự án duyệt — tác vụ DB chỉ báo cáo):*
  - **Phương án 1 (khuyến nghị, giữ thu hồi tức thì `UC-01` E4 / `UC-33` E9):**
    đổi mục đích bảng `user_sessions` (hoặc đổi tên thành `refresh_tokens`) để lưu
    **hash SHA-256 của Refresh Token** — cập nhật mô tả L25, L156–172, L504–505,
    Quyết định #2 (L538) dẫn chiếu `ADR 002`.
  - **Phương án 2 (JWT stateless thuần, 1 token):** bỏ hẳn bảng `user_sessions`
    (16 → 15 bảng; bỏ ERD L456 và 2 index L504–505), bổ sung `token_version` hoặc dựa vào
    `users.status` / `users.locked_until_at` để vô hiệu hóa token khi khóa tài khoản.
- **7 tệp `docs/so-do/*.md`:**
  - L21: `Cookie sid` → `Authorization: Bearer <jwt>` (hoặc cookie chứa JWT theo quyết định Mục 3.1).
  - L24: `Kiểm tra user_sessions (token_hash)` → `Xác thực chữ ký JWT + kiểm tra trạng thái user`.

### 2.3 Nhóm B — Kế hoạch & cấu hình

- **[.env.example](../.env.example):**
  - L19: `SESSION_SECRET=change-me-to-a-long-random-string`
    → `JWT_SECRET=change-me-to-a-long-random-string`.
  - Thêm `JWT_EXPIRES_IN=15m` / `JWT_REFRESH_EXPIRES_IN=7d` nếu chốt mô hình 2 token.
- **[ke-hoach-ci-cd-staging.md](ke-hoach-ci-cd-staging.md):**
  - Dẫn chiếu thêm `ADR 002` (L13).
  - Thay toàn bộ `SESSION_SECRET` → `JWT_SECRET` (nhóm tiền tố `JWT_`) tại
    L36, L38–41, L47, L57, L73, L85.
  - Giữ `redact` cho cả `req.headers.authorization` và `req.headers.cookie` (L190, L203).
  - Đóng **Câu hỏi #1** ở Mục 6 (L231–232) theo quyết định mới.
- **[AGENTS.md](../AGENTS.md):**
  - Dòng 7: bổ sung `[ADR 002](docs/adr/002-doi-co-che-xac-thuc-jwt.md)` cạnh `ADR 001`
    (vẫn đảm bảo `wc -l AGENTS.md` < 45).

### 2.4 Nhóm C — Mã nguồn & test

- **[../src/api/docs/openapi.js](../src/api/docs/openapi.js):**
  - L39–45: thay `cookieAuth` (`ncg_session`) bằng
    `bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT", description: "…" }`
    (hoặc giữ kèm cookie nếu chọn JWT trong cookie).
  - L157: *"không cần cookie phiên"* → *"không cần JWT / đăng nhập"*.
- **[../src/api/app.js](../src/api/app.js) & [../src/api/package.json](../src/api/package.json):**
  - Nếu dùng `Authorization: Bearer` thuần: gỡ `cookie-parser` ở `app.js` (L3, L31)
    và `package.json` (L13).
  - Nếu vẫn lưu JWT / Refresh Token trong Cookie `HttpOnly`: **giữ** `cookie-parser`.
  - Thư viện ký JWT (`jsonwebtoken` hoặc `jose`) cài khi vào GĐ 5 `UC-01` hoặc ngay đợt này
    tùy Chủ dự án chọn.
- **[../src/web/api/client.ts](../src/web/api/client.ts):**
  - Nếu dùng `Authorization: Bearer`: thay/bổ sung header `Authorization` thay cho
    `credentials: "include"` (L62).
  - Giữ nguyên mã lỗi `AUTH-001` ở L42, L79 (không tạo mã lỗi mới).

---

## 3. Hai điểm cần Chủ dự án chốt kèm khi duyệt danh sách

1. **Cách truyền JWT:**
   - (a) Header **`Authorization: Bearer <token>`** thuần;
   - (b) Vẫn đặt JWT (hoặc Refresh Token) trong **Cookie `HttpOnly; Secure; SameSite=Lax`**.
2. **Xử lý bảng `user_sessions`** (bảo đảm `UC-01` E4 và `UC-33` E9 — khóa tài khoản thu hồi ngay):
   - **PA1 (khuyến nghị):** Access JWT ngắn hạn (`15m`) + Refresh Token lưu bảng `user_sessions`
     — chỉ đổi mục đích bảng, vẫn thu hồi tức thì.
   - **PA2:** JWT stateless thuần 1 token, bỏ bảng `user_sessions` (còn 15 bảng),
     kiểm tra trạng thái khóa qua `users` khi xác thực.

---

## 4. Phạm vi chưa làm ở tài liệu này

- **Chưa sửa** bất kỳ tệp nào ở Mục 1 (kể cả `.env.example`, `AGENTS.md`, `src/`).
- **Chưa** tạo `docs/adr/002-doi-co-che-xac-thuc-jwt.md`, **chưa** tạo migration,
  **chưa** chạy lệnh trên CSDL thật, **chưa** `git add`/`commit`/`push`.
- Mọi bước trên chỉ bắt đầu sau khi Chủ dự án duyệt danh sách và chốt 2 điểm ở Mục 3.
