# Kế hoạch triển khai bản vá `v1.7.1` — Danh mục nguyên liệu trên `SCR-19`

> **Nhánh dự kiến:** `fix/v1.7.1-danh-muc-nguyen-lieu` (cắt từ `main`)  
> **Mức độ:** Mức 1–2 (chỉ bổ sung giao diện quản trị danh mục nguyên liệu trên `SCR-19` `/kho-nguyen-lieu` + cập nhật tài liệu màn hình + test)  
> **Ngày lập kế hoạch:** 2026-12-26  
> **Trạng thái:** Chờ Chủ dự án duyệt trước khi triển khai mã nguồn

---

## 0. Bối cảnh & phạm vi

- Trên Staging/Production, bảng `ingredients` đang có `0` dòng và giao diện `SCR-19` (`/kho-nguyen-lieu`) chưa có chỗ cho `ADMIN` tự thêm/sửa danh mục nguyên liệu.
- **Không sửa CSDL, không tạo migration mới, không sửa backend API:** dùng lại các endpoint đã có `GET /api/ingredients`, `POST /api/ingredients`, `PATCH /api/ingredients/:id` (đã chặn `ADMIN_ONLY_ROLES` ở backend — `BRANCH_OPS` và `ACCOUNTANT` nhận `403 AUTH-002` nếu gọi trực tiếp) cùng hook `useIngredients`.
- **Nguyên tắc bảo mật & phân quyền:** Backend vẫn là nơi kiểm quyền duy nhất; trên giao diện chỉ hiển thị khối **Danh mục nguyên liệu** (`+ Thêm nguyên liệu`, sửa tên/ĐVT/trạng thái) cho `ADMIN`; `BRANCH_OPS` và `ACCOUNTANT` bị ẩn hoàn toàn nút tạo/sửa.

---

## 1. Điều kiện đầu vào về nhánh Git

Hiện repo cục bộ đang đứng ở `feat/v1.7-kho-nguyen-lieu-dinh-muc-cong-thuc` (`1018fa6`), còn `main` cục bộ đang ở `8804ef7`. Sau khi Chủ dự án duyệt kế hoạch:

1. Chuyển sang `main`, cập nhật từ `origin/main` (`git pull --ff-only origin main`) để đảm bảo `main` đã có trọn mã `v1.7`.
2. Cắt nhánh mới `fix/v1.7.1-danh-muc-nguyen-lieu` từ `main`.
   - *(Nếu `v1.7` chưa merge vào `origin/main`, dừng lại báo Chủ dự án trước khi cắt nhánh.)*

---

## 2. Thiết kế thay đổi theo từng tệp

### 2.1. Tệp thêm mới (3 tệp)

1. **`src/web/components/features/ingredients/ingredient-catalog-validation.ts`** *(mới)*
   - Tách hàm thuần `normalizeIngredientCode(raw)` và `validateCatalogInput(mode, input)` (dưới 40 dòng) để kiểm tra trước khi gọi API và dùng trực tiếp cho unit test:
     - `mode = "create"`: bắt buộc `code`, `name`, `unit`; `code` chuẩn hóa `.trim().toUpperCase()` và khớp `/^[A-Z0-9_]{2,40}$/` (trả `VAL-001` kèm thông báo tiếng Việt rõ ràng nếu sai).
     - `mode = "edit"`: bắt buộc `name`, `unit` (không sửa `code`), cho phép đổi `is_active`.
2. **`src/web/components/features/ingredients/IngredientCatalogForm.tsx`** *(mới)*
   - Form thêm / sửa nguyên liệu dùng `Input`, `Select`, `Button`, `Alert` từ `src/web/components/ui/`, gắn `noValidate` trên `<form>`, mỗi hàm/component `<= 60` dòng, 100% tiếng Việt trên giao diện.
   - Chế độ **Thêm mới**: nhập `Mã nguyên liệu *` (placeholder `VD: SUA_TUOI`), `Tên nguyên liệu *`, `Đơn vị tính *` (placeholder `VD: kg, hộp, hũ`).
   - Chế độ **Chỉnh sửa**: hiển thị `Mã nguyên liệu` ở trạng thái chỉ đọc (`disabled`), cho sửa `Tên nguyên liệu *`, `Đơn vị tính *` và `Trạng thái` (`Đang dùng` / `Ngưng dùng`).
   - Hiển thị lỗi server (`409 BIZ-025` trùng mã/tên, `403 AUTH-002`, v.v.) qua `Alert`.
3. **`src/web/components/features/ingredients/IngredientCatalogSection.tsx`** *(mới)*
   - Khối **Danh mục nguyên liệu** chỉ render cho `ADMIN` (tách `IngredientCatalogTable` và `IngredientCatalogSection`, mỗi component `<= 60` dòng).
   - Header gồm tiêu đề `"Danh mục nguyên liệu"` và nút `+ Thêm nguyên liệu` (`Button` variant `primary`).
   - Bảng hiển thị: `Mã` · `Tên nguyên liệu` · `ĐVT` · `Trạng thái` (`Badge` `Đang dùng` / `Ngưng dùng`) · `Thao tác` (nút `Sửa`).
   - Khi danh mục đang `0` dòng: hiển thị thông báo tiếng Việt rõ ràng `"Chưa có nguyên liệu nào. Bấm «+ Thêm nguyên liệu» để tạo nguyên liệu đầu tiên."`
   - Khi lưu thành công: đóng form, gọi `onSuccess` hiện thông báo thành công; hook `useIngredients` tự gọi `reloadReference()` nên ô chọn `Nguyên liệu *` bên dưới cập nhật ngay lập tức.

### 2.2. Tệp chỉnh sửa (5 tệp)

4. **`src/web/hooks/use-ingredients.ts`**
   - Expose thêm `isAdmin = roleSet.has("ADMIN")` từ `useIngredients()` (giữ nguyên toàn bộ API/actions hiện có `submitCreateIngredient`, `submitUpdateIngredient`).
5. **`src/web/app/(admin)/kho-nguyen-lieu/page.tsx`**
   - Lấy thêm `isAdmin`, `submitCreateIngredient`, `submitUpdateIngredient` từ `useIngredients()`.
   - Render `<IngredientCatalogSection>` khi `me && isAdmin` (đặt phía trên form Nhập kho để `ADMIN` vào trang rỗng thấy ngay chỗ thêm nguyên liệu; `BRANCH_OPS` và `ACCOUNTANT` hoàn toàn không thấy khối/nút tạo & sửa).
   - Truyền `isAdmin={isAdmin}` xuống `IngredientReceiptForm` và `IngredientAdjustForm`.
6. **`src/web/components/features/ingredients/IngredientReceiptForm.tsx`**
   - Thêm `noValidate` trên `<form>`.
   - Nhận thêm prop `isAdmin?: boolean`.
   - Khi số nguyên liệu `is_active === true` bằng `0`: ô `<Select id="ing-material">` hiển thị tùy chọn mặc định `"Chưa có nguyên liệu nào"` và hiện dòng gợi ý tiếng Việt ngay dưới ô chọn:
     - Với `ADMIN`: `"Chưa có nguyên liệu đang dùng — hãy bấm «+ Thêm nguyên liệu» ở mục Danh mục nguyên liệu phía trên."`
     - Với `BRANCH_OPS`: `"Chưa có nguyên liệu đang dùng — vui lòng liên hệ Chủ shop (Admin) để thêm vào danh mục."`
7. **`src/web/components/features/ingredients/IngredientAdjustForm.tsx`**
   - Thêm `noValidate` trên `<form>`, nhận `isAdmin?: boolean`, và hiển thị cùng gợi ý tiếng Việt rõ ràng ở ô chọn `Nguyên liệu *` khi chưa có nguyên liệu hoạt động.
8. **`docs/man-hinh.md`** *(phần `SCR-19`)*
   - Bổ sung mô tả ngắn khối **Danh mục nguyên liệu** (`+ Thêm nguyên liệu`, nút `Sửa` — chỉ `ADMIN`) và ghi rõ endpoint `POST /api/ingredients`, `PATCH /api/ingredients/:id` trong bảng tóm tắt `SCR-19`.

---

## 3. Kịch bản kiểm thử `v1.7.1`

### 3.1. Unit test — `tests/unit/v1-7-1-ingredient-catalog.test.js` *(mới)*
- Kiểm tra `normalizeIngredientCode` & `validateCatalogInput`:
  - Chế độ tạo: bỏ trống `code` / `name` / `unit` → `VAL-001`; mã chứa dấu tiếng Việt / khoảng trắng / `< 2` ký tự → `VAL-001`; mã chữ thường (`sua_tuoi`) chuẩn hóa thành `SUA_TUOI` và hợp lệ.
  - Chế độ sửa: bỏ trống `name` hoặc `unit` → `VAL-001`; đủ `name` + `unit` + `is_active: false` → hợp lệ.

### 3.2. E2E test (Playwright) — `tests/e2e/v1-7-1-ingredient-catalog.spec.js` *(mới)*
1. **`ADMIN` tạo mới nguyên liệu trên `SCR-19`:** bấm `+ Thêm nguyên liệu` → nhập mã, tên, ĐVT → bấm lưu → hiện thông báo thành công, nguyên liệu xuất hiện trong bảng danh mục **và** xuất hiện ngay trong ô chọn `Nguyên liệu *` của form Nhập kho.
2. **Validate client (`noValidate`) & lỗi nghiệp vụ `BIZ-025`:** bấm lưu khi bỏ trống → hiện `Alert` `VAL-001` tiếng Việt; tạo trùng mã vừa tạo → hiện lỗi `BIZ-025` tiếng Việt.
3. **`ADMIN` sửa tên, ĐVT và chuyển `Ngưng dùng`:** bấm `Sửa` → đổi tên/ĐVT, chuyển sang `Ngưng dùng` → lưu → bảng hiện badge `Ngưng dùng` và nguyên liệu bị loại khỏi ô chọn `Nguyên liệu *` ở form Nhập kho.
4. **Phân quyền giao diện (`BRANCH_OPS` & `ACCOUNTANT`):** đăng nhập `bep.sg@nhungcogai.local` và `ketoan@nhungcogai.local` vào `/kho-nguyen-lieu` → xác nhận **không thấy** khối/nút `+ Thêm nguyên liệu` và không thấy nút `Sửa` danh mục.
5. **Trạng thái danh mục `0` dòng:** mock `GET /api/ingredients` trả mảng rỗng qua `page.route` trên `/kho-nguyen-lieu` → xác nhận ô chọn `Nguyên liệu *` hiển thị `"Chưa có nguyên liệu nào"` và dòng gợi ý tiếng Việt tương ứng cho cả `ADMIN` và `BRANCH_OPS`.

### 3.3. Lệnh kiểm chứng toàn bộ (mốc xanh)
- `npm run lint`
- `npm run typecheck`
- `npm run build`
- `npm test` (chạy toàn bộ Unit + Integration, gồm hồi quy quyền `POST/PATCH /api/ingredients`)
- `npx playwright test tests/e2e/v1-7-1-ingredient-catalog.spec.js tests/e2e/v1-7-ingredient-recipe.spec.js`
