# Kế hoạch Bước 1 — Lát Xác thực & Phân quyền (`auth` — `UC-01`)

| | |
|---|---|
| **Ngày lập** | 2026-12-18 |
| **Trạng thái** | Chờ duyệt |
| **Tài liệu đối chiếu** | [AGENTS.md](../AGENTS.md) · [phan-quyen.md](phan-quyen.md) · [api.md](api.md) · [use-case.md](usecase/use-case.md) · [so-do.md](database/so-do.md) · [bang-ma-loi.md](bang-ma-loi.md) · [man-hinh.md](man-hinh.md) · [quy-uoc-giao-dien.md](quy-uoc-giao-dien.md) · [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md) |

> **Lộ trình tổng thể 3 bước:**
> **Bước 1 (kế hoạch này):** Lát `auth` (`UC-01` + RBAC 2 trục + `SCR-01`) → **Bước 2:** Lát dọc `UC-09` (Đơn hàng) → **Bước 3:** Sau khi cả 2 lát đạt Definition of Done và chạy xanh trên staging, trích xuất cấu trúc mã nguồn chuẩn vào `.agents/skills/them-man-hinh/templates/` để dùng làm khuôn cho các UC sau.

---

## 0. Chuẩn bị nhánh & thư viện (ARM64-safe)

- Đồng bộ nhánh cục bộ về `main` (`git switch main && git pull origin main`), tạo nhánh làm việc mới `feat/uc01-auth-rbac`.
- Chỉ cài **3 thư viện sản xuất thuần JS** vào `src/api/package.json` (tương thích 100% `node:22-alpine` trên `linux/arm64`, không cần toolchain C++ khi build Docker):
  - `bcryptjs` — băm mật khẩu chuẩn bcrypt (cost factor `12`, kèm muối ngẫu nhiên).
  - `jose` — ký & xác thực Access JWT HS256 (ESM-native, đúng [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md)).
  - `express-rate-limit` — giới hạn tần suất theo IP và theo tài khoản cho `POST /api/auth/login`.
- Giữ nguyên bộ kiểm thử chuẩn: **Vitest + Supertest + Playwright** (không tự cài thêm thư viện test lạ).

---

## 1. Cơ sở dữ liệu: Migration (`UP`/`DOWN`), `/soat-schema` & `seed/`

- **Tạo runner migration gọn** tại `src/api/db/migrate.js` (theo dõi phiên bản trong bảng `schema_migrations`, hỗ trợ lệnh `up` / `down` từng bước; chỉ chạy trên PostgreSQL cục bộ).
- **Viết migration đầu tiên cho 6 bảng lõi của `UC-01` + log nền `UC-34`** tại `src/api/db/migrations/`:
  - `001_init_auth_and_audit.up.sql` và `001_init_auth_and_audit.down.sql` gồm đúng 6 bảng khớp 100% [so-do.md](database/so-do.md):
    1. `branches` (`pk_branches`, `ck_*`, `uq_branches_code_active`, `uq_branches_name_active`)
    2. `roles` (`pk_roles`, `ck_*`, `uq_roles_code_active`, `uq_roles_name_active`)
    3. `users` (`pk_users`, `ck_*`, `uq_users_username_active`, `uq_users_phone_active`)
    4. `user_branch_roles` (`pk_user_branch_roles`, 3 `fk_* ON DELETE RESTRICT`, `ck_*`, `idx_user_branch_roles_user_id`, `uq_user_branch_roles_assignment_active`)
    5. `user_sessions` (`pk_user_sessions`, `fk_user_sessions_user_id`, `uq_user_sessions_token_hash`, `ck_*`, `idx_user_sessions_user_id`)
    6. `audit_logs` (`pk_audit_logs`, 2 `fk_* ON DELETE RESTRICT`, `ck_audit_logs_not_soft_deleted` append-only, `ck_audit_logs_action_type` đủ 12 mã)
- **Kiểm chứng schema trước khi seed:**
  - Chạy `/soat-schema` đối chiếu chéo migration với [so-do.md](database/so-do.md) (đạt 4/4 tiêu chí).
  - Thử trên DB PostgreSQL trống cục bộ: `migrate up` → `migrate down` (lùi 1 bước, kiểm tra sạch bảng) → `migrate up` lại.
- **Tạo dữ liệu mẫu giả lập** tại `seed/001_auth_seed.js` (idempotent, tuyệt đối không dùng dữ liệu thật):
  - 2 chi nhánh: `SG` (`Sài Gòn`, `ACTIVE`) và `BL` (`Bảo Lộc`, `NOT_OPENED`).
  - 5 chức vụ chuẩn: `ADMIN`, `SALE_CSKH`, `BRANCH_OPS`, `SHIPPER`, `ACCOUNTANT`.
  - Bộ tài khoản giả lập (mật khẩu băm bằng `bcryptjs`): 1 `ADMIN` (`GLOBAL`), 1 `SALE_CSKH` (`SG`), 1 `BRANCH_OPS` (`SG`), 1 `SHIPPER` (`SG`), 1 `ACCOUNTANT` (`GLOBAL`), 1 tài khoản multi-role (`ADMIN` + `BRANCH_OPS SG` + `SHIPPER SG`), 1 tài khoản bị khóa (`is_active = false`), và 1 tài khoản chưa gán quyền (phục vụ test `UC-01` E4/E5).

---

## 2. Backend API (`src/api`) — Ranh giới 3 lớp chuẩn

### 2.1 Tầng cấu hình & tiện ích bảo mật
- `src/api/config/roles.js` — **nguồn duy nhất** định nghĩa 5 mã vai trò (`ADMIN`, `SALE_CSKH`, `BRANCH_OPS`, `SHIPPER`, `ACCOUNTANT`), ràng buộc phạm vi (`GLOBAL` vs `BRANCH`), và hằng số hành động `audit_logs`.
- `src/api/lib/password.js` — bọc `bcryptjs` (`hashPassword`, `verifyPassword`) kèm dummy hash để chạy compare hằng thời gian khi không tìm thấy `username` (chống dò tài khoản qua timing attack).
- `src/api/lib/jwt.js` — ký/xác thực Access JWT (`HS256`, payload tối giản `{ sub, sid, iat, exp }`, hạn `JWT_EXPIRES_IN=15m`) bằng `jose`; sinh Refresh Token ngẫu nhiên 32 byte + băm `SHA-256`; tính mốc trượt `7d` và trần tuyệt đối `30d`.
  - *Cơ chế đổi khóa ký khẩn cấp:* đổi `JWT_SECRET` sẽ vô hiệu hóa ngay mọi Access JWT cũ; kết hợp hàm `revokeAllSessions()` để thu hồi toàn bộ Refresh Token trong `user_sessions` khi nghi lộ token.
- `src/api/lib/scope.js` — bộ hàm kiểm phạm vi dữ liệu row-level & field-level theo [phan-quyen.md](phan-quyen.md) Mục 1 & 3:
  - Hợp nhất multi-role = **OR**, phạm vi chi nhánh của từng chức vụ = **AND**.
  - `resolveAllowedBranchIds(authUser, requiredRoles)` (trả `{ isGlobal, branchIds }`).
  - `assertBranchAccess(authUser, requiredRoles, targetBranchId)` → vi phạm ném `AppError("AUTH-002")`.
  - `assertAllRolesOnBranch(authUser, [ROLES.SALE_CSKH, ROLES.BRANCH_OPS], targetBranchId)` (dùng sẵn cho `SCR-10` POS).
  - `assertOwnerAccess(authUser, ownerUserId)` (dùng cho phiên của chính mình và Shipper `assigned_shipper_user_id`).

### 2.2 Tầng Middleware (`AuthN → AuthZ → RateLimit → Validate`)
- `src/api/middlewares/rate-limit.js` — giới hạn tần suất cho `POST /api/auth/login`:
  - Theo **IP** (ví dụ 20 lần / 15 phút / IP → trả `429 APP-003` theo khuôn lỗi chuẩn, cấu hình `app.set("trust proxy", 1)` để đọc đúng IP sau Traefik/OpenResty).
  - Theo **tài khoản (`username`)** (ví dụ 10 lần / 15 phút / `username` → trả `429 APP-003`), song song với cơ chế khóa mềm 5 lần sai → 15 phút (`429 AUTH-004`) lưu bền trong bảng `users`.
- `src/api/middlewares/authn.js` — đọc cookie `ncg_access`, xác thực chữ ký & hạn JWT, tra `sid` trong `user_sessions` + `users` + `user_branch_roles`:
  - Thiếu cookie / JWT hỏng / hết hạn / phiên đã `revoked_at` → `401 AUTH-001`.
  - Tài khoản `is_active = false` → `403 AUTH-005` (phiên đang mở mất hiệu lực ngay lập tức).
  - Tài khoản không còn chức vụ/phạm vi hợp lệ → `403 AUTH-006`.
  - Gắn `req.user` (đã loại sạch `password_hash`, `token_hash`, `deleted_at`) và `req.sessionId`.
- `src/api/middlewares/authz.js` — guard gắn thẳng trên từng route:
  - `requireRoles(allowedRoles, options)` (và `requireAllRoles(...)` cho quyền kép).
  - Kiểm tra vai trò + (nếu có `branch_id` từ query/params/body) kiểm phạm vi chi nhánh.
  - Khi từ chối: **ghi 1 dòng `audit_logs` (`action_type = 'AUTH_DENIED'`)** rồi chuyển `AppError("AUTH-002")` sang `loi.js` → luôn trả **`403`** (không bao giờ `404` hay `500`).
- `src/api/middlewares/validate.js` — middleware dùng chung cho Zod DTO (`validateBody`, `validateQuery`, `validateParams`), lỗi hình thức chuyển qua `fromZodError` → `400 VAL-001` kèm `details: [{ field, issue }]`.

### 2.3 Tầng Repository → Service → Route (đủ 5 endpoint `UC-01`)
- **Repositories:**
  - `src/api/repositories/auth.repository.js` — truy vấn `users` theo `username`/`id`, cập nhật `failed_login_attempts`/`locked_until_at`, đọc `user_branch_roles` JOIN `roles` + `branches`, CRUD `user_sessions` (`createSession`, `findActiveSessionById`, `findSessionByTokenHash`, `touchSession`, `revokeSessionById`, `revokeAllSessionsByUserId`, `revokeAllSessions`).
  - `src/api/repositories/branch.repository.js` — truy vấn danh sách `branches` có lọc `status`, `allowedBranchIds`, `sort` whitelist, phân trang `page`/`limit`.
  - `src/api/repositories/audit-log.repository.js` — ghi append-only `audit_logs` (`INSERT` duy nhất, không có `UPDATE`/`DELETE`).
- **Services (chỉ ném `AppError`, không biết HTTP, có chú thích tiếng Việt cho logic phức tạp):**
  - `src/api/services/auth.service.js`:
    - `login({ username, password })`: kiểm khóa tạm 15 phút (`AUTH-004`, trả `locked_until_at` trong `details`), verify mật khẩu (sai → tăng đếm, chạm 5 lần → khóa 15 phút; luôn trả 1 câu chung `AUTH-003`), kiểm `is_active` (`AUTH-005`), kiểm danh sách role/scope (`AUTH-006`, kể cả ràng buộc `BRANCH_OPS` đúng 1 chi nhánh), reset đếm sai, tạo phiên + cặp Access/Refresh token. **Tuyệt đối không trả `password_hash` hay `token_hash`.**
    - `refresh({ refreshToken })`: tra theo SHA-256 hash, kiểm `revoked_at`, `expires_at`, trần tuyệt đối 30 ngày kể từ `created_at`, kiểm `is_active` (`AUTH-005`) & phân quyền (`AUTH-006`), xoay refresh token mới + trượt hạn `7d` (không vượt `created_at + 30d`), cấp Access JWT mới.
    - `logout({ sessionId, userId })`: thu hồi phiên tại server (`revoked_at = NOW()`).
    - `getMe({ userId, sessionId })`: trả `{ user: { id, username, full_name }, roles, allowed_branches }`.
    - `revokeAllUserSessions(userId)` & `changePassword(...)` helper nền sẵn sàng thu hồi toàn bộ phiên cũ khi đổi mật khẩu hoặc khóa tài khoản (`UC-33`).
  - `src/api/services/branch.service.js`: trả `{ data, meta: { page, limit, total, total_pages } }`, tự động áp `resolveAllowedBranchIds` cho `SALE_CSKH`/`BRANCH_OPS`/`SHIPPER` và chặn `AUTH-002` khi truyền `branch_id` ngoài phạm vi.
- **Routes & DTO (`src/api/routes/`):**
  - `src/api/routes/auth.route.js`:
    - `POST /api/auth/login` (RateLimit IP + Account → DTO Zod `{ username, password }` → `authService.login` → set 2 cookie `HttpOnly; SameSite=Lax`, `Secure` bật ở staging/production).
    - `POST /api/auth/refresh` (đọc cookie `ncg_refresh` → `authService.refresh` → cập nhật `ncg_access` + `ncg_refresh`).
    - `POST /api/auth/logout` (`authn` → `authService.logout` → xóa cả 2 cookie `Max-Age=0`).
    - `GET /api/auth/me` (`authn` → `authService.getMe`).
  - `src/api/routes/branch.route.js`:
    - `GET /api/branches` (`authn` → `requireRoles([ADMIN, ACCOUNTANT, SALE_CSKH, BRANCH_OPS, SHIPPER])` → DTO query Zod kiểm `status`, `sort` whitelist, `page`, `limit <= 100` → `branchService.list`).
  - Cập nhật `src/api/routes/index.js`, `src/api/app.js` (tiêm DI đầy đủ để test không phụ thuộc DB thật khi cần), và `src/api/docs/openapi.js` (mô tả đủ 5 endpoint mới trên `/docs`).

---

## 3. Frontend (`src/web`) — Cơ chế tự refresh `401` & Màn hình `SCR-01` (`/login`)

- **Nâng cấp `src/web/api/client.ts`:** khi gặp `401` (ngoại trừ `/auth/login` và `/auth/refresh`), tự động gọi `POST /api/auth/refresh` (gom 1 promise duy nhất chống gọi trùng nếu nhiều request cùng bị `401`), thành công thì thử lại request gốc 1 lần; thất bại mới chuyển về `/login` kèm `AUTH-001`.
- **Dựng bộ component nền tối thiểu trong `src/web/components/ui/`** (dùng đúng token `:root` trong `src/web/app/globals.css`, tiền tố `ncg-`, vùng chạm `≥ 44px`, input `≥ 16px` chống iOS zoom):
  - `Button.tsx` (hỗ trợ trạng thái `loading` + spinner + chống double-submit), `Input.tsx` (báo lỗi tiếng Việt ngay dưới ô), `Alert.tsx` (khuôn lỗi chuẩn).
- **Lớp gọi API & Hook:**
  - `src/web/api/auth.ts` (`login`, `logout`, `refresh`, `getMe`).
  - `src/web/hooks/use-auth.ts` (quản lý `loading` / `error` / `data`, không gọi `fetch` trực tiếp trong component).
- **Màn hình `SCR-01` tại `src/web/app/(auth)/login/page.tsx`** bám sát [man-hinh.md](man-hinh.md) & [wireframe/index.html](wireframe/index.html):
  - Tên thương hiệu `Những Cô Gái`, ô Tài khoản/SĐT/Email, ô Mật khẩu kèm nút `[1]` Hiện/Ẩn mật khẩu, nút chính `[2]` Đăng nhập.
  - Đủ 4 UI states: **Empty** (báo `VAL-001` dưới ô khi bỏ trống), **Loading** (spinner + khóa nút), **Error** (giữ nguyên dữ liệu đã nhập, hiển thị nguyên văn câu tiếng Việt theo `code` từ backend: `AUTH-003`, `AUTH-004` kèm giờ mở khóa, `AUTH-005`, `AUTH-006`, `AUTH-001`, `APP-001`), **Success** (nạp bộ quyền 2 trục và điều hướng mặc định theo vai trò).

---

## 4. Chiến lược kiểm thử & Tiêu chí hoàn thành (DoD) Bước 1

- **Unit tests (`tests/unit/`):**
  - `password.test.js`: băm/khớp `bcryptjs`, muối khác nhau mỗi lần băm.
  - `jwt.test.js`: ký/xác thực Access JWT, hết hạn, sai chữ ký, đổi `JWT_SECRET` vô hiệu token cũ.
  - `rbac.test.js`: phủ đủ quy tắc `roles.js` + `scope.js` (multi-role OR × branch AND, kiểm phạm vi chi nhánh, kiểm quyền kép `SALE_CSKH + BRANCH_OPS`, kiểm sở hữu bản ghi Shipper).
  - `auth.service.test.js`: đăng nhập thành công, sai MK `AUTH-003`, sai 5 lần khóa 15 phút `AUTH-004`, tài khoản bị khóa `AUTH-005`, chưa phân quyền `AUTH-006`, refresh trượt & trần 30 ngày, thu hồi khi logout / đổi mật khẩu / khóa tài khoản, xác nhận response **không bao giờ chứa `password_hash`/`token_hash`**.
- **Integration tests (`tests/integration/`):**
  - `auth.test.js`:
    - `400 VAL-001` khi thiếu `username`/`password` hoặc sai kiểu (DTO).
    - `401 AUTH-003` câu lỗi chung cho cả tài khoản không tồn tại lẫn sai mật khẩu.
    - `429 AUTH-004` sau 5 lần sai + `429 APP-003` khi vượt rate limit theo IP.
    - Vòng đời `login → me → refresh → logout → me/refresh (401 AUTH-001)`.
    - `401 AUTH-001` khi thiếu cookie, token hỏng, Access JWT hết hạn, hoặc phiên đã bị thu hồi khi khóa tài khoản.
  - `rbac.test.js`:
    - Kiểm thử bắt buộc trả **`403 AUTH-002`** + ghi **`audit_logs.AUTH_DENIED`** cho **từng ô "Không (trả 403)"** trong bảng quyền [phan-quyen.md](phan-quyen.md) và ca cố đổi `branch_id` / `:id` trên URL sang chi nhánh hoặc bản ghi của người khác.
- **Lệnh kiểm chứng xanh (chạy ngoài sandbox):**
  - `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (Web).
  - Thử `migrate up → down → up` + nạp `seed/001_auth_seed.js` trên PostgreSQL cục bộ.

---

## Điểm cần duyệt trước khi thực thi Bước 1

1. **Lựa chọn thư viện:** đồng ý dùng `bcryptjs` + `jose` + `express-rate-limit` (thuần JS, không phát sinh native build trên `node:22-alpine` ARM64)?
2. **Thao tác đồng bộ Git & PostgreSQL cục bộ:** cho phép đồng bộ `main` + tạo nhánh `feat/uc01-auth-rbac` và chạy thử migration/seed trên **PostgreSQL cục bộ** (tuyệt đối không chạm DB staging)?
3. **Mục sự cố ngày `2026-12-18`:** giữ nguyên [NHIP-LAM-VIEC.md](nhat-ky/NHIP-LAM-VIEC.md) hay gộp luôn dòng bài học sự cố hôm qua vào?
