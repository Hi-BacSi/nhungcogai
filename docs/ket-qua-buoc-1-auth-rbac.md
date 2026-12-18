# Kết quả & Bằng chứng Bước 1 — Lát Xác thực & Phân quyền (`auth` — `UC-01`)

| | |
|---|---|
| **Ngày báo cáo** | 2026-12-18 |
| **Nhánh Git** | `feat/uc01-auth-rbac` |
| **Kế hoạch gốc** | [ke-hoach-buoc-1-auth-rbac.md](ke-hoach-buoc-1-auth-rbac.md) |
| **Nhật ký phiên** | [2026-12-18.md (Phiên 2)](nhat-ky/2026-12-18.md) |

---

## 1. Tổng hợp thay đổi đã thực hiện

- **Nhánh & Thư viện:** Tạo nhánh `feat/uc01-auth-rbac` từ `main`; cài 3 gói thuần JS vào [src/api/package.json](../src/api/package.json): `bcryptjs`, `jose`, `express-rate-limit`.
- **CSDL, `/soat-schema` & Seed giả lập:**
  - Runner [migrate.js](../src/api/db/migrate.js) + cặp migration [001_init_auth_and_audit.up.sql](../src/api/db/migrations/001_init_auth_and_audit.up.sql) / [001_init_auth_and_audit.down.sql](../src/api/db/migrations/001_init_auth_and_audit.down.sql) (6 bảng `branches`, `roles`, `users`, `user_branch_roles`, `user_sessions`, `audit_logs` chuẩn [so-do.md](database/so-do.md)).
  - Seed idempotent [001_auth_seed.js](../seed/001_auth_seed.js): 2 chi nhánh (`SG`, `BL`), 5 chức vụ chuẩn, 8 tài khoản giả lập tên tiếng Việt có dấu, SĐT `0...`, mật khẩu băm `bcryptjs`.
- **Backend API (`src/api`) — ranh giới 3 lớp:**
  - Vai trò & bảo mật: [roles.js](../src/api/config/roles.js) (nguồn duy nhất), [password.js](../src/api/lib/password.js) (`bcryptjs` + dummy compare chống dò tài khoản), [jwt.js](../src/api/lib/jwt.js) (`jose` HS256 `15m` + SHA-256 Refresh Token trượt `7d` / trần `30d`), [scope.js](../src/api/lib/scope.js) (2 trục Multi-role OR × Branch AND).
  - Middlewares: [authn.js](../src/api/middlewares/authn.js), [authz.js](../src/api/middlewares/authz.js) (từ chối trả `403 AUTH-002` + ghi `audit_logs.AUTH_DENIED`), [rate-limit.js](../src/api/middlewares/rate-limit.js) (giới hạn theo IP & tài khoản → `429 APP-003`), [validate.js](../src/api/middlewares/validate.js) (Zod DTO → `400 VAL-001`).
  - Repositories / Services / Routes: [auth.repository.js](../src/api/repositories/auth.repository.js), [branch.repository.js](../src/api/repositories/branch.repository.js), [audit-log.repository.js](../src/api/repositories/audit-log.repository.js), [auth.service.js](../src/api/services/auth.service.js) (`login`, `refresh`, `logout`, `getMe`, `changePassword` thu hồi phiên cũ, `revokeAllUserSessions`, `revokeAllSessions`), [branch.service.js](../src/api/services/branch.service.js), [auth.route.js](../src/api/routes/auth.route.js), [branch.route.js](../src/api/routes/branch.route.js), [app.js](../src/api/app.js), [routes/index.js](../src/api/routes/index.js), [openapi.js](../src/api/docs/openapi.js).
- **Frontend (`src/web`):**
  - [client.ts](../src/web/api/client.ts): tự gọi `POST /api/auth/refresh` (gom 1 request duy nhất) khi gặp `401` rồi thử lại request gốc.
  - Component nền: [Button.tsx](../src/web/components/ui/Button.tsx), [Input.tsx](../src/web/components/ui/Input.tsx), [Alert.tsx](../src/web/components/ui/Alert.tsx), [globals.css](../src/web/app/globals.css).
  - Lớp API, hook & `SCR-01`: [auth.ts](../src/web/api/auth.ts), [use-auth.ts](../src/web/hooks/use-auth.ts), [login/page.tsx](../src/web/app/(auth)/login/page.tsx) (100% tiếng Việt, đủ 4 UI states).
- **Kiểm thử & Nhật ký:**
  - Unit tests: [password.test.js](../tests/unit/password.test.js), [jwt.test.js](../tests/unit/jwt.test.js), [rbac.test.js](../tests/unit/rbac.test.js), [auth.service.test.js](../tests/unit/auth.service.test.js).
  - Integration tests: [auth.test.js](../tests/integration/auth.test.js), [rbac.test.js](../tests/integration/rbac.test.js).
  - Nhật ký: giữ nguyên [NHIP-LAM-VIEC.md](nhat-ky/NHIP-LAM-VIEC.md), ghi Phiên 2 vào [2026-12-18.md](nhat-ky/2026-12-18.md).

---

## 2. Kết quả `/soat-schema` (trước khi chạy `seed/`)

| # | Tiêu chí kiểm tra | Kết quả | Chi tiết phát hiện |
|---|---|---|---|
| 1 | Bảng thiếu `id`, `created_at`, `updated_at` hoặc `deleted_at` | `Đạt` | Cả 6 bảng đều có đủ 4 cột; `audit_logs` có `ck_audit_logs_not_soft_deleted` (`deleted_at IS NULL`) |
| 2 | Quan hệ thiếu khóa ngoại | `Đạt` | Đủ 6 `FOREIGN KEY` (`user_branch_roles` ×3, `user_sessions` ×1, `audit_logs` ×2), đều `ON DELETE RESTRICT` |
| 3 | Index chưa ghi lý do gắn với truy vấn thật | `Đạt` | Toàn bộ 10 index (`uq_*`, `idx_*`) đều có chú thích truy vấn/UC khớp `so-do.md` Mục 5 |
| 4 | Cột chuỗi nhét cả một danh sách | `Đạt` | Không phát hiện; vai trò/chi nhánh tách bảng `user_branch_roles`, các enum dùng `CHECK` |

---

## 3. Bằng chứng thực thi (PostgreSQL cục bộ + Bộ kiểm tra)

### Migration `up → down → up` & `seed/001_auth_seed.js` (chạy 2 lần trên container tạm `postgres:16-alpine`, đã dọn sau khi thử)

```text
[migrate:up] applied=["001_init_auth_and_audit"] reverted=[]
[migrate:down] applied=[] reverted=["001_init_auth_and_audit"]
              List of relations
 Schema |       Name        | Type  |  Owner  
--------+-------------------+-------+---------
 public | schema_migrations | table | ncg_dev
(1 row)

[migrate:up] applied=["001_init_auth_and_audit"] reverted=[]
[seed:001_auth] Đã nạp/đồng bộ an toàn: 2 chi nhánh, 5 chức vụ, 8 tài khoản.
[seed:001_auth] Đã nạp/đồng bộ an toàn: 2 chi nhánh, 5 chức vụ, 8 tài khoản.
 branches | roles | users | assignments 
----------+-------+-------+-------------
        2 |     5 |     8 |           9
```

### `npm run lint && npm run typecheck && npm run build`

```text
> nhungcogai-final@0.1.0 lint
> eslint src tests

> nhungcogai-final@0.1.0 typecheck
> tsc --noEmit

> nhungcogai-final@0.1.0 build
> next build
 ✓ Compiled successfully in 706ms
 ✓ Linting and checking validity of types
 ✓ Generating static pages (5/5)
Route (app)                                 Size  First Load JS
┌ ○ /                                      122 B         103 kB
├ ○ /_not-found                            985 B         104 kB
└ ○ /login                               3.69 kB         106 kB
```

### `npm test` (chạy ngoài sandbox)

```text
 ✓ tests/unit/env.test.js (14 tests)
 ✓ tests/unit/jwt.test.js (4 tests)
 ✓ tests/unit/password.test.js (2 tests)
 ✓ tests/unit/loi.test.js (12 tests)
 ✓ tests/unit/rbac.test.js (4 tests)
 ✓ tests/unit/auth.service.test.js (4 tests)
 ✓ tests/integration/debug.test.js (7 tests)
 ✓ tests/integration/health.test.js (9 tests)
 ✓ tests/integration/auth.test.js (6 tests)
 ✓ tests/integration/rbac.test.js (3 tests)

 Test Files  10 passed (10)
      Tests  65 passed (65)
```

### `git diff --stat` (tệp đã chỉnh sửa, ngoài các tệp mới)

```text
 AGENTS.md                  |   6 +--
 docs/nhat-ky/2026-12-17.md |  38 ++++++++++++++++
 docs/usecase/pham-vi.md    |  20 ++++-----
 docs/usecase/use-case.md   |  54 +++++++++++------------
 package-lock.json          |  50 ++++++++++++++++++++-
 src/api/app.js             |  76 +++++++++++++++++++++++++++-----
 src/api/docs/openapi.js    | 105 +++++++++++++++++++++++++++++++++++++++++++++
 src/api/package.json       |   3 ++
 src/api/routes/index.js    |  37 +++++++++++++++-
 src/web/api/client.ts      |  69 +++++++++++++++++++++--------
 src/web/app/globals.css    |  25 +++++++++++
 11 files changed, 411 insertions(+), 72 deletions(-)
```
