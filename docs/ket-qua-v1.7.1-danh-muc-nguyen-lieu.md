# Kết quả triển khai Bước 3 (Code) — Bản vá `v1.7.1` Danh mục nguyên liệu

> **Kế hoạch gốc:** `docs/ke-hoach-v1.7.1-danh-muc-nguyen-lieu.md`  
> **Nhánh:** `fix/v1.7.1-danh-muc-nguyen-lieu` (cắt từ `main` `df56fda` sau `git pull --ff-only origin main`, có trọn mã `v1.7`)  
> **Trạng thái Git:** Chưa `git commit`, chưa `git push` — chờ Chủ dự án duyệt trước khi sang Verify (`5.0b`) & `/soat-chat-luong`  
> **Ngày:** 2026-12-26

---

## 1. Tệp thêm mới (5 tệp)

| Tệp | Mô tả |
|---|---|
| `src/web/components/features/ingredients/ingredient-catalog-validation.ts` | Chuẩn hóa & validate `code`/`name`/`unit` khớp 100% rule Backend (`CODE_REGEX = /^[A-Z0-9_]{2,40}$/`, tên ≤ 150, ĐVT ≤ 30; trả `VAL-001` tiếng Việt). Thuần, không import `@/` để unit test import trực tiếp. |
| `src/web/components/features/ingredients/IngredientCatalogForm.tsx` | Form thêm/sửa nguyên liệu dùng `Input`/`Select`/`Button`/`Alert` từ `components/ui/`, gắn `noValidate`, khóa `code` khi sửa, đổi trạng thái `Đang dùng` / `Ngưng dùng`. Component `<= 60` dòng. |
| `src/web/components/features/ingredients/IngredientCatalogSection.tsx` | Khối **Danh mục nguyên liệu** (`+ Thêm nguyên liệu`, bảng Mã/Tên/ĐVT/Badge trạng thái/nút `Sửa`, thông báo rỗng tiếng Việt). `IngredientCatalogTable` và `IngredientCatalogSection` đều `<= 60` dòng. |
| `tests/unit/v1-7-1-ingredient-catalog.test.js` | 4 test unit cho `normalizeIngredientCode` & `validateCatalogInput` (chế độ tạo/sửa, `VAL-001`, độ dài, định dạng mã). |
| `tests/e2e/v1-7-1-ingredient-catalog.spec.js` | 5 kịch bản E2E Playwright theo Mục 3.2 kế hoạch: tạo mới + đồng bộ ô chọn Nhập kho, `noValidate` + `BIZ-025`, sửa tên/ĐVT + `Ngưng dùng`, ẩn với `BRANCH_OPS`/`ACCOUNTANT`, trạng thái `0` dòng có gợi ý tiếng Việt theo vai trò. |

---

## 2. Tệp chỉnh sửa (5 tệp)

| Tệp | Thay đổi |
|---|---|
| `src/web/hooks/use-ingredients.ts` | Expose thêm `isAdmin = roleSet.has("ADMIN")`; giữ nguyên các actions có sẵn. |
| `src/web/app/(admin)/kho-nguyen-lieu/page.tsx` | Render `IngredientCatalogSection` chỉ khi `me && isAdmin` (đặt phía trên form Nhập kho); truyền `isAdmin` xuống `IngredientReceiptForm` và `IngredientAdjustForm`. |
| `src/web/components/features/ingredients/IngredientReceiptForm.tsx` | Thêm `noValidate` trên `<form>`, prop `isAdmin`; khi `0` nguyên liệu đang dùng hiển thị option `"Chưa có nguyên liệu nào"` và dòng gợi ý tiếng Việt theo vai trò (`ADMIN` vs `BRANCH_OPS`). |
| `src/web/components/features/ingredients/IngredientAdjustForm.tsx` | Thêm `noValidate` trên `<form>`, prop `isAdmin`; hiển thị cùng gợi ý tiếng Việt khi danh mục `0` nguyên liệu đang dùng. |
| `docs/man-hinh.md` | Cập nhật tóm tắt và bảng nút `SCR-19` cho khối **Danh mục nguyên liệu** (`+ Thêm nguyên liệu`, `Sửa` — chỉ `ADMIN`) cùng `POST /api/ingredients`, `PATCH /api/ingredients/:id`. |

---

## 3. Kiểm tra quy ước

- Không sửa CSDL, không tạo migration mới, không sửa backend API (dùng lại `POST /api/ingredients`, `PATCH /api/ingredients/:id` và hook `useIngredients`).
- Tái sử dụng `components/ui/` (`Input`, `Select`, `Button`, `Badge`, `Alert`), gắn `noValidate` trên toàn bộ `<form>`.
- 100% tiếng Việt trên giao diện.
- Mọi hàm/component mới `<= 60` dòng (`IngredientCatalogForm` 36 dòng, `CatalogFields` 24 dòng, `IngredientCatalogTable` 36 dòng, `IngredientCatalogSection` 41 dòng).
- Quyền: Backend vẫn là nơi kiểm quyền duy nhất (`ADMIN_ONLY_ROLES`); giao diện ẩn khối/nút tạo-sửa danh mục với `BRANCH_OPS` và `ACCOUNTANT`.

---

## 4. Kết quả kiểm tra nhanh

| Lệnh | Kết quả |
|---|---|
| `npm run lint` | Exit 0 — không lỗi ESLint |
| `npm run typecheck` | Exit 0 — `tsc --noEmit` sạch |
| `npx vitest run tests/unit/v1-7-1-ingredient-catalog.test.js` | Exit 0 — **1/1 file · 4/4 test xanh** |

---

## 5. `git diff --stat`

```text
 docs/man-hinh.md                                   |  7 +++++-
 src/web/app/(admin)/kho-nguyen-lieu/page.tsx       | 17 ++++++++++++--
 .../features/ingredients/IngredientAdjustForm.tsx  | 27 +++++++++++++++-------
 .../features/ingredients/IngredientReceiptForm.tsx | 23 +++++++++++++-----
 src/web/hooks/use-ingredients.ts                   |  5 ++--
 5 files changed, 60 insertions(+), 19 deletions(-)
```

*(Cộng thêm 5 tệp mới chưa track ở Mục 1.)*

---

## 6. Bước tiếp theo

- Chờ Chủ dự án soát `git diff` / `git status` và duyệt để chuyển sang **Verify (`5.0b`)** (chạy đủ `npm test`, `npx playwright test`, `npm run build`) & **`/soat-chat-luong`**.
