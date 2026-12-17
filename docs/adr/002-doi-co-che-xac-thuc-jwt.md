# ADR 002 — Đổi cơ chế xác thực sang JWT

| | |
|---|---|
| **Trạng thái** | `Accepted` |
| **Ngày đề xuất** | 2026-12-17 |
| **Người đề xuất** | Chủ dự án (1 người tự vibe code, nền JavaScript/HTML/CSS cơ bản) |
| **Liên quan** | [ADR 001](001-chon-cong-nghe.md) · [kien-truc.md](../kien-truc.md) · [api.md](../api.md) · [phan-quyen.md](../phan-quyen.md) · [database/so-do.md](../database/so-do.md) · [ke-hoach-ci-cd-staging.md](../ke-hoach-ci-cd-staging.md) |
| **Quan hệ với ADR 001** | **Bổ sung và thay thế riêng phần cơ chế xác thực** (session cookie `SESSION_SECRET`). **Không sửa nội dung [ADR 001](001-chon-cong-nghe.md)** — ADR 001 vẫn còn hiệu lực cho toàn bộ stack Mức 3 (Next.js 15 + Express 4.21+ + PostgreSQL 16 + Caddy + `linux/arm64`) |

> Trạng thái hợp lệ: `Proposed` → `Accepted` / `Rejected` / `Superseded by ADR-xxx`.
> **Không sửa nội dung một ADR đã `Accepted`** — tạo ADR mới để thay thế.

## 1. Bối cảnh

[ADR 001](001-chon-cong-nghe.md) chốt xác thực bằng **session cookie phía máy chủ**: bảng `user_sessions` lưu hash token, cookie `HttpOnly` mang token, biến môi trường `SESSION_SECRET`. Cách đó chạy đúng, nhưng có 2 điểm cần đổi: mỗi request phải mở CSDL để tra phiên, và toàn bộ ngữ cảnh người dùng phải lấy lại từ bảng `user_sessions` trước khi vào nghiệp vụ.

Chủ dự án quyết định chuyển sang **JWT (`JWT_SECRET`)**, nhưng **hai ràng buộc nghiệp vụ của Bản đầu v1.0 không được nới**:

| Ràng buộc | Hệ quả kỹ thuật |
|---|---|
| **Chống đánh cắp token qua XSS** — nhân sự dùng iOS/laptop trên 4G/5G, mở hệ thống qua trình duyệt | Token **không** được lưu ở chỗ JavaScript đọc được ⇒ vẫn phải đi qua cookie `HttpOnly`, không dùng `localStorage` |
| **Thu hồi phiên tức thì khi khóa/ngưng tài khoản** (`UC-01` E4, `UC-33` E9) | JWT stateless thuần không thu hồi được ⇒ phải có **Refresh Token dài hạn lưu CSDL** để vô hiệu hoá tức thì |

Đây là quyết định một chiều với toàn bộ middleware AuthN, hợp đồng `UC-01` ở [api.md](../api.md), cơ chế lưu phiên ở [database/so-do.md](../database/so-do.md) và bước kiểm tra biến môi trường lúc khởi động ở [ke-hoach-ci-cd-staging.md](../ke-hoach-ci-cd-staging.md), nên phải ghi thành ADR.

## 2. Các phương án đã cân nhắc

### Phương án A — Giữ Session cookie như ADR 001

- **Mô tả:** cookie `ncg_session` mang token ngẫu nhiên; mỗi request tra `user_sessions.token_hash`.
- **Ưu điểm:** đơn giản nhất; thu hồi tức thì đã sẵn có; không có khái niệm token hết hạn phía client.
- **Nhược điểm:** mỗi API call đều phải `SELECT` trên `user_sessions`; không mang được ngữ cảnh phiên trong token; trái với quyết định của Chủ dự án ngày 2026-12-17.
- **Kết luận:** **Loại** — giữ làm đối chứng.

### Phương án B — JWT stateless thuần qua `Authorization: Bearer`

- **Mô tả:** `POST /api/auth/login` trả `access_token`; frontend gắn `Authorization: Bearer <token>`; không lưu gì phía máy chủ.
- **Ưu điểm:** đúng kiểu JWT "kinh điển"; không cần bảng phiên; dễ mở App Mobile sau này.
- **Nhược điểm:** **phá cả 2 ràng buộc** — token phải lưu ở chỗ JS đọc được (XSS ăn trọn token) và **không thu hồi được** khi khóa tài khoản (`UC-01` E4, `UC-33` E9) trừ khi chờ hết hạn.
- **Kết luận:** **Loại** ở v1.0 — chỉ mở lại khi có App Mobile và chấp nhận thời gian token rất ngắn (khi đó cần ADR mới).

### Phương án C — Access JWT ngắn hạn + Refresh Token lưu `user_sessions`, truyền qua Cookie `HttpOnly`

- **Mô tả:** hai token cùng đi qua cookie `HttpOnly`:
  - **Access JWT** `15m`, ký HS256 bằng `JWT_SECRET`, payload tối giản `{ sub, sid, iat, exp }`, cookie `ncg_access` (`Path=/api`).
  - **Refresh Token** ngẫu nhiên, lưu **hash SHA-256** trong `user_sessions.token_hash`, trượt `7d` / tối đa tuyệt đối `30d`, cookie `ncg_refresh` (`Path=/api/auth`).
- **Ưu điểm:**
  - **Không đổi bảng:** vẫn **16 bảng / 16 `pk_` / 30 `fk_` / 72 `ck_` / 32 index** ở [database/so-do.md](../database/so-do.md).
  - **Giữ thu hồi tức thì:** khóa tài khoản / đăng xuất ⇒ `user_sessions.revoked_at = NOW()`; AuthN kiểm tra `sid` chưa bị thu hồi nên hiệu lực ngay, không phải chờ 15 phút.
  - **Chống XSS:** cả 2 token nằm trong cookie `HttpOnly` — JavaScript không đọc được; cùng domain qua Caddy nên không vướng CORS, `SameSite=Lax` chặn gửi chéo site.
  - **Đường nâng cấp sạch:** khi mở App Mobile/B2C chỉ cần thêm cách đọc `Authorization: Bearer` trỏ cùng một `JWT_SECRET` — không phải viết lại tầng nghiệp vụ.
- **Nhược điểm:**
  - Phải xử lý ca "Access JWT hết hạn giữa lúc đang thao tác": frontend cần gọi `POST /api/auth/refresh` rồi phát lại request (client đã có 1 chỗ duy nhất là `src/web/api/client.ts`).
  - Có thêm 1 endpoint (`refresh`) và 1 khái niệm (cặp token) người mới phải nắm.
  - Cookie `ncg_access` chỉ `Path=/api` nên Server Component của Next.js phải chuyển tiếp cookie sang `api` (đã nằm trong cùng domain qua Caddy).
- **Rủi ro chính:** làm sai `Path`/`Max-Age`/`SameSite` ⇒ hoặc không gửi được cookie, hoặc lộ token ra route công khai.
- **Kết luận:** **Chọn.**

## 3. Tiêu chí so sánh

| Tiêu chí | Trọng số | A — Session cookie | B — Bearer stateless | C — JWT + Refresh Token qua cookie |
|---|---|---|---|---|
| Chống XSS (token JS không đọc được) | Cao | ⭐⭐⭐⭐⭐ | ⭐ (localStorage) | ⭐⭐⭐⭐⭐ |
| Thu hồi tức thì khi khóa tài khoản (`UC-01` E4, `UC-33` E9) | Cao | ⭐⭐⭐⭐⭐ | ⭐ (phải chờ hết hạn) | ⭐⭐⭐⭐⭐ (`revoked_at`) |
| Số bảng CSDL thay đổi | Trung bình | 0 | −1 bảng | **0** (đổi mục đích `token_hash`) |
| Chi phí mỗi request | Trung bình | 1 `SELECT`/request | Không | Xác thực chữ ký + 1 `SELECT` kiểm `sid` |
| Đường mở App Mobile/B2C sau này | Thấp *(nhưng có trong PRD)* | Viết lại | Sẵn | Thêm `Authorization` trỏ cùng `JWT_SECRET` |
| Khớp quyết định của Chủ dự án 2026-12-17 | — | Không | Không | **Khớp** |

## 4. Quyết định

**Chọn Phương án C.** Giữ nguyên cookie `HttpOnly` làm đường truyền (đúng [ADR 001](001-chon-cong-nghe.md) về "một domain qua reverse proxy") nhưng thay nội dung token: **Access JWT 15 phút ký bằng `JWT_SECRET`** + **Refresh Token lưu hash trong `user_sessions`**. Nhờ vậy vừa có lợi ích của JWT (ngữ cảnh phiên nằm trong token, không phải tra lại quyền mỗi request), vừa giữ được ràng buộc "khóa tài khoản là mất quyền ngay" — thứ mà JWT stateless không làm được.

```text
Kiểu ký              : HS256, khoá JWT_SECRET (>= 32 ký tự ở staging/production)
Payload Access JWT   : { sub: users.id, sid: user_sessions.id, iat, exp }
Thời hạn Access      : JWT_EXPIRES_IN=15m  — cookie ncg_access (Path=/api)
Refresh Token        : chuỗi ngẫu nhiên — hash SHA-256 lưu user_sessions.token_hash
Thời hạn Refresh     : JWT_REFRESH_EXPIRES_IN=7d, trượt, tối đa tuyệt đối 30d
                       — cookie ncg_refresh (Path=/api/auth)
Thuộc tính cookie    : HttpOnly; Secure; SameSite=Lax
Thu hồi              : user_sessions.revoked_at = NOW() khi logout/khóa tài khoản
Gia hạn              : POST /api/auth/refresh  (đọc cookie ncg_refresh)
Biến môi trường      : JWT_SECRET, JWT_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN
                       (thay SESSION_SECRET của ADR 001)
```

## 5. Hệ quả

### Tích cực

- **Không đổi CSDL:** `user_sessions` giữ nguyên cấu trúc, chỉ đổi ý nghĩa `token_hash` (từ session token sang **Refresh Token**). Vẫn **16 bảng / 16 `pk_` / 30 `fk_` / 72 `ck_` / 32 index** — không cần ADR cho schema.
- **Thu hồi tức thì vẫn đúng hợp đồng:** middleware AuthN so `sid` trong JWT với `user_sessions` còn hiệu lực, nên khóa tài khoản có hiệu lực ngay cả khi Access JWT còn 14 phút.
- **An toàn XSS giữ nguyên:** không có token nào rời khỏi cookie `HttpOnly`; `SameSite=Lax` + cùng domain qua Caddy chặn gửi chéo site.
- **Nâng cấp B2C/App Mobile không phải viết lại:** thêm cách đọc `Authorization: Bearer` dùng chung `JWT_SECRET` là xong.

### Đánh đổi

- **Thêm 1 endpoint và 1 khái niệm:** `POST /api/auth/refresh` + cặp Access/Refresh. Frontend phải có đúng 1 chỗ xử lý `401` để refresh rồi phát lại request — đã có sẵn `src/web/api/client.ts`.
- **Mỗi request vẫn 1 `SELECT` nhẹ** trên `user_sessions` theo `id` (`pk_`) để kiểm `revoked_at` và trạng thái tài khoản; đây chính là giá phải trả để giữ thu hồi tức thì.
- **Rò rỉ `JWT_SECRET` = giả được Access JWT** trong 15 phút ⇒ phải là bí mật riêng từng môi trường, ≥ 32 ký tự, không dùng chung dev/staging/production.
- **Cần kiểm tra cấu hình lúc khởi động:** thiếu `JWT_SECRET` phải dừng ngay (`process.exit(1)`) — bước này nằm trong [ke-hoach-ci-cd-staging.md](../ke-hoach-ci-cd-staging.md) Mục 2.

### Việc cần làm theo

1. **[kien-truc.md](../kien-truc.md):** Tầng 2 AuthN mô tả lại theo Access JWT + `sid`; Mục 5 cập nhật mục chốt "thời hạn phiên & cookie".
2. **[api.md](../api.md):** Mục 1.1 (xác thực), 1.4 (`401`), 2.1 `UC-01` (thêm `POST /api/auth/refresh`, đổi `Set-Cookie`), 3.2 (giải thích động từ `auth`).
3. **[phan-quyen.md](../phan-quyen.md):** Mục 1 nguyên tắc AuthN và Mục 3.1 (`user_sessions.user_id = req.user.id` áp cho `refresh`/`logout`/`me`).
4. **[database/so-do.md](../database/so-do.md):** mục đích bảng `user_sessions`, mô tả `token_hash`, index `uq_user_sessions_token_hash`, Quyết định #2 và lịch sử thay đổi.
5. **7 sơ đồ `docs/so-do/*.md`:** vai trò AuthN đổi từ "kiểm tra `user_sessions`" sang "xác thực JWT + kiểm phiên".
6. **[.env.example](../.env.example), [ke-hoach-ci-cd-staging.md](../ke-hoach-ci-cd-staging.md), `AGENTS.md`:** thay `SESSION_SECRET` bằng `JWT_SECRET` + `JWT_EXPIRES_IN` + `JWT_REFRESH_EXPIRES_IN`; dẫn chiếu ADR 002.
7. **`src/api/docs/openapi.js`:** `securitySchemes.cookieAuth` trỏ `ncg_access` và mô tả theo ADR này.
8. **Giai đoạn 5 (`UC-01`):** cài thư viện ký JWT (`jose` hoặc `jsonwebtoken`), dựng `middlewares/authn.js`, `POST /api/auth/refresh`, `POST /api/auth/logout`, và test `JWT_SECRET` thiếu/yếu/yếu ở `production`.

## 6. Liên kết

- [ADR 001 — Chọn công nghệ nền tảng](001-chon-cong-nghe.md) (**giữ nguyên**, vẫn `Accepted`)
- [kien-truc.md — Kiến trúc hệ thống](../kien-truc.md)
- [api.md — Hợp đồng API REST](../api.md)
- [database/so-do.md — Sơ đồ CSDL](../database/so-do.md)
- [danh-gia-anh-huong-doi-jwt.md — Báo cáo rà soát ảnh hưởng](../danh-gia-anh-huong-doi-jwt.md)
