---
description: Quy trình chuẩn triển khai một lát dọc (vertical slice) hoàn chỉnh từ DB -> API -> Web -> Test -> Docs dựa trên bộ khuôn trong .agents/skills/them-man-hinh/templates/.
---

# /lat-doc — Triển khai lát dọc (Vertical Slice)

## Điều kiện tiên quyết

1. Đã có Use Case trong `docs/usecase/use-case.md`, hợp đồng API trong `docs/api.md`, ma trận quyền trong `docs/phan-quyen.md`, mã lỗi trong `docs/bang-ma-loi.md` và màn hình trong `docs/man-hinh.md`.
2. Đọc `.agents/skills/them-man-hinh/SKILL.md` và dùng các mẫu trong `.agents/skills/them-man-hinh/templates/`.

## Thứ tự triển khai 5 bước

1. **DB & Migration** (`templates/backend/migration.*.template.sql`):
   - Đặt tên `snake_case`, tiền tệ `INTEGER` VND, đủ `pk_`/`fk_`/`uq_`/`ck_`/`idx_`.
2. **Backend 3 lớp + OpenAPI** (`templates/backend/`):
   - `repository`: `withTransaction`, chèn nhiều dòng bằng `UNNEST` / multi-row `INSERT` (không query trong vòng lặp).
   - `service`: toàn bộ nghiệp vụ & `scope.js`, chỉ ném `AppError`, hàm `<= 60` dòng.
   - `route`: `authn` → `authz.requireRoles` → Zod `.strict()` → `service` → `{ data, meta }`.
   - `src/api/docs/openapi.js`: đồng bộ `responses` và `x-error-codes` với `docs/api.md`.
3. **Frontend** (`templates/frontend/`):
   - `src/web/api/<domain>.ts` (qua `apiRequest` ở `@/api/client`) → `src/web/hooks/use-<domain>.ts` → `page.tsx` đủ 4 UI states (`StateView`), dùng `components/ui/`, giữ trang `<= 200–300` dòng (tách component con vào `components/features/<domain>/` dùng alias `@/`).
4. **Kiểm thử** (`templates/tests/`):
   - Unit test (`tests/unit/`), Integration test (`tests/integration/`, bắt buộc có `401`, `403`, `422`), E2E Playwright (`tests/e2e/`) cho luồng sống còn.
5. **Kiểm chứng & Báo cáo** (`/doi-bang-chung` + `/soat-truoc-khi-day`):
   - Chạy `npm run lint && npm run typecheck && npm run build`, và `npm test && npm run test:e2e` (ngoài sandbox).
   - Cập nhật trạng thái trong `docs/usecase/use-case.md`, đối chiếu `docs/api.md`, và ghi nhận vào nhật ký phiên `docs/nhat-ky/YYYY-MM-DD.md`.
   - **Cấm:** Không tự ý `git commit` hoặc `git push` khi chưa có xác nhận rõ ràng của người dùng.
