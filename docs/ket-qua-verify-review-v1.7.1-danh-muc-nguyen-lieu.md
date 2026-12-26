# Kết quả Bước 4 (Verify 5.0b) & Bước 5 (`/soat-chat-luong` + Review có phạm vi) — Bản vá `v1.7.1`

- **Nhánh:** `fix/v1.7.1-danh-muc-nguyen-lieu` (cắt từ `main` `df56fda`)
- **Ngày chạy:** 2026-12-26
- **Quy tắc tuân thủ:** **Chỉ báo cáo**, không sửa tệp nào trong `src/`/`tests/`/`docs/` khác; không `git commit`/`git push`.

---

## 1. `/doi-bang-chung` — Lệnh kiểm chứng & output thật

| Lệnh | Exit code | Kết quả thật |
|---|---|---|
| `npm run lint` | `0` | `eslint src tests` sạch, 0 lỗi |
| `npm run typecheck` | `0` | `tsc --noEmit` sạch |
| `npm run build` | `0` | `Compiled successfully`, **22/22 trang** |
| `npm test` *(ngoài sandbox)* | `0` | **52/52 file · 521/521 test xanh** (0 fail, 0 skip) |
| `npx playwright test` *(ngoài sandbox, PG16 thật)* | `1` | **47 passed · 2 failed · 3 did not run** (6.2m) — chưa sạch |

### Chi tiết 2 test E2E đỏ (lỗi test, không phải lỗi sản phẩm)

1. **`tests/e2e/v1-7-1-ingredient-catalog.spec.js:86-95`** (test 4 — BRANCH_OPS và ACCOUNTANT):
   - `Test timeout of 180000ms exceeded` tại `loginUi` dòng 16 chờ `#login-username`.
   - Nguyên nhân: `mode: "serial"` dùng chung `page` với test 3 (đang giữ cookie phiên `ADMIN`); vòng lặp test 4 gọi `loginUi(page, BEP_USERNAME)` rồi `loginUi(page, KETOAN_USERNAME)` **không `clearCookies()`** → mở lại `/login` khi còn cookie hợp lệ khiến `LoginPage` gọi `loadMe()` và `router.replace(...)`, không render `#login-username`.
   - Thêm nữa dòng 91 `expect(page.getByRole("heading", { name: "Kho nguyên liệu" })).toBeVisible()` thiếu `exact: true`, sẽ vướng strict mode violation khi `me` tải xong.
2. **`tests/e2e/v1-7-ingredient-recipe.spec.js:135` (dòng 153)** (test 2 — Nhập kho BRANCH_FUND):
   - `strict mode violation: getByRole('heading', { name: 'Kho nguyên liệu' }) resolved to 2 elements`: khớp cả `<h1>Kho nguyên liệu</h1>` và `<h2>Nhập kho nguyên liệu</h2>` của `IngredientReceiptForm` do thiếu `exact: true`.
3. Do chạy `serial`, **3 test không chạy**: test 5 của `v1-7-1-ingredient-catalog.spec.js` và 2 test cuối của `v1-7-ingredient-recipe.spec.js`.

- **Dọn môi trường:** `docker ps -a --filter name=ncg-pg16` → rỗng; không còn tiến trình `next start`/API sót lại.

---

## 2. Kiểm tra giao diện thật 2 pha trên `/kho-nguyen-lieu`

Môi trường tạm: Web `next start :3000` (dùng bản build vừa tạo) + API `:3001` + PG16 tạm `ncg-pg16-verify-v171` ở cổng `55434` (nạp `migrate.js up` + `seed/001`–`003`, tự dọn sạch sau khi chạy).

### Pha 1 (`ADMIN`, `BRANCH_OPS SG`, `ACCOUNTANT SG`)

- **Lỗi Console / PageError / Network đỏ (`>= 400`) trên cả 3 vai trò:** **`0`** (`consoleErrors: []`, `pageErrors: []`, `badResponses: []`).
- **Số API calls khi tải lại `/kho-nguyen-lieu`:** **`4` calls** cho cả 3 vai trò:
  - `ADMIN`: `GET /api/auth/me`, `GET /api/ingredient-receipts?page=1&limit=20`, `GET /api/ingredients?limit=100`, `GET /api/ingredient-stock`
  - `BRANCH_OPS SG`: `GET /api/auth/me`, `GET /api/ingredient-receipts?page=1&limit=20`, `GET /api/ingredients?limit=100`, `GET /api/ingredient-stock?branch_id=1`
  - `ACCOUNTANT SG`: `GET /api/auth/me`, `GET /api/ingredient-receipts?page=1&limit=20`, `GET /api/ingredients?limit=100`, `GET /api/ingredient-stock?branch_id=1`
- **Form `+ Thêm nguyên liệu` gặp lỗi giữ nguyên dữ liệu đã nhập:**
  - Thiếu ĐVT (`VAL-001`): hiện đúng `Alert` `"Vui lòng nhập đơn vị tính."`; giữ nguyên `code = "TEST_KEEP"`, `name = "Giữ giá trị"`, `unit = ""`.
  - Trùng mã (`BIZ-025`): hiện đúng `Alert` `BIZ-025`; giữ nguyên `code = "V171_DUP"`, `name = "Nguyên liệu trùng lần 2"`, `unit = "kg"`.
- **Bấm đúp thật nhanh nút Lưu nguyên liệu:** chỉ gửi đúng **`1`** request `POST /api/ingredients` (`urls: ["http://127.0.0.1:3000/api/ingredients"]`), lưu thành công (`dblSuccess: true`).

### Pha 2 (tắt API `:3001`, giữ Web `:3000`)

- Vào lại `/kho-nguyen-lieu` không trắng trang: hiển thị **`[APP-000] Máy chủ đang trục trặc, vui lòng thử lại sau một chút.`** + nút **`Thử lại`** (`hasApp000: true`, `hasRetryBtn: true`).

---

## 3. `/soat-chat-luong` — Bảng 6 điểm (`Đạt` / `Chưa đạt`)

| # | Bước kiểm tra | Kết quả | Chi tiết phát hiện |
|---|---|---|---|
| 1 | Chạy toàn bộ kiểm thử theo lệnh trong `AGENTS.md` | **Chưa đạt** | `npm test`: **521/521 pass**, 0 fail, 0 skip. `npx playwright test`: **47 passed · 2 failed · 3 did not run** (`v1-7-1-ingredient-catalog.spec.js:86` thiếu `clearCookies()` và thiếu `exact: true`; `v1-7-ingredient-recipe.spec.js:153` thiếu `exact: true`). |
| 2 | Vi phạm quy ước trong `AGENTS.md` | **Chưa đạt** | Phạm vi mới v1.7.1 đạt (gọi API qua hook/`api/client.ts`, không truy cập DB, 100% tiếng Việt, `noValidate`, `components/ui/`). **1 vi phạm kế thừa trong tệp v1.7.1 có sửa:** `src/web/app/(admin)/kho-nguyen-lieu/page.tsx:107-122` vẫn dùng `<select id="flt-branch">` thô thay vì `Select` từ `components/ui/`. |
| 3 | Hàm > 60 dòng hoặc lồng ≥ 4 tầng | **Chưa đạt** | Các hàm/component **mới tạo của v1.7.1 đều đạt (`<= 60` dòng):** `validateCatalogInput` (17), `CatalogFields` (12), `IngredientCatalogForm` (33), `IngredientCatalogTable` (34), `IngredientCatalogSection` (35), `useIngredients` (54). **2 form được sửa trong v1.7.1 vượt ngưỡng:** `IngredientReceiptForm.tsx:39-127` (`IngredientReceiptForm`, 77 dòng thân), `IngredientAdjustForm.tsx:41-119` (`IngredientAdjustForm`, 66 dòng thân); kế thừa thêm `page.tsx:23-139` (`IngredientsPage`, ~105 dòng thân). |
| 4 | Gọi CSDL trong vòng lặp (N+1) | **Đạt** | Không có thay đổi backend trong v1.7.1. Trên toàn `src/api/`: `batch.service.js:148` đã gom 1 truy vấn `findReceiptsForUpdateByIngredients` (`= ANY` + `ORDER BY ingredient_id`) ngoài vòng lặp; các lệnh gọi DB khác đều nằm ngoài vòng lặp. |
| 5 | Bí mật còn sót trong mã nguồn | **Đạt** | `git ls-files` chỉ có `.env.example`, không có `.env`/`*.pem`/`*.key`/`id_rsa`. Quét 9 tệp v1.7.1: chỉ có `tests/e2e/v1-7-1-ingredient-catalog.spec.js:8` (`PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123"` — giống hệt các spec E2E sẵn có, không có DB URI hay secret thật). |
| 6 | Việc đang dở trong nhật ký gần nhất | **Chưa đạt** | Nhật ký gần nhất `docs/nhat-ky/2026-12-26.md`, nhưng `AGENTS.md` Mục 6 vẫn ghi nhánh `feat/v1.7-...` chưa push (`517/517`) trong khi `v1.7` đã merge vào `main` (`df56fda`). Đợt `v1.7.1` đang dừng sau Bước 3/Bước 4 chờ quyết định sửa E2E và chưa đóng phiên. |

- **Tóm tắt:** **3/6 Đạt**, **3/6 Chưa đạt** (không có lỗi bảo mật/bí mật; `npm test` 521/521 xanh; E2E đỏ 2 test do chính tệp test thiếu `clearCookies`/`exact: true`).
- **Khuyến nghị ưu tiên:**
  1. Sửa 2 lỗi locator/cookie trong `v1-7-1-ingredient-catalog.spec.js` và `v1-7-ingredient-recipe.spec.js:153` (sau khi Chủ dự án duyệt) rồi chạy lại E2E đủ 52/52.
  2. Tách/giảm thân hàm `IngredientReceiptForm`, `IngredientAdjustForm` về `<= 60` dòng và thay `<select id="flt-branch">` nếu muốn sạch `/soat-chat-luong`.
  3. Cập nhật `AGENTS.md` Mục 6 & ghi nhật ký `2026-12-26.md` khi đóng phiên.

---

## 4. Review có phạm vi (chỉ 10 tệp mới/sửa của `v1.7.1`)

| Tệp · Dòng | Mô tả | Mức nghiêm trọng | Đề xuất sửa |
|---|---|---|---|
| `tests/e2e/v1-7-1-ingredient-catalog.spec.js:88-94` | Vòng lặp `for (username of [BEP_USERNAME, KETOAN_USERNAME])` gọi `loginUi(page, username)` không `clearCookies()` → phiên Bếp còn cookie nên `/login` tự chuyển hướng, timeout 180s. | **Lỗi chặn** | Gọi `await page.context().clearCookies();` đầu mỗi vòng lặp (hoặc dùng `browser.newContext()` riêng cho từng vai trò). |
| `tests/e2e/v1-7-1-ingredient-catalog.spec.js:91` | `getByRole("heading", { name: "Kho nguyên liệu" })` thiếu `exact: true` → khớp cả `<h1>Kho nguyên liệu</h1>` và `<h2>Nhập kho nguyên liệu</h2>` (strict mode violation). | **Lỗi chặn** | Thêm `exact: true`. |
| `tests/e2e/v1-7-ingredient-recipe.spec.js:153` | Cùng lỗi thiếu `exact: true` ở `getByRole("heading", { name: "Kho nguyên liệu" })`, gây đỏ test 2 khi `BEP_USERNAME` tải trang xong `IngredientReceiptForm`. | **Lỗi chặn** | Thêm `exact: true` (hoặc `level: 1`). |
| `src/web/hooks/use-ingredients.ts:47` | `fetchIngredients({ limit: 100 })` cố định 100 dòng, không phân trang/tìm kiếm; nếu danh mục vượt 100 nguyên liệu thì nguyên liệu 101+ không hiện trong bảng Danh mục và ô chọn `Nguyên liệu *`. | **Nên sửa** | Phân trang/ô tìm kiếm trong khối danh mục hoặc tăng giới hạn/tách API list có `q`; ghi nợ nếu chấp nhận cho bản vá Mức 1–2. |
| `src/web/components/features/ingredients/IngredientReceiptForm.tsx:39-127` & `IngredientAdjustForm.tsx:41-119` | Thân hàm 77 / 66 dòng (vượt ngưỡng 60 dòng); chuỗi gợi ý rỗng bị lặp lại ở cả 2 form. | **Nên sửa** | Tách khối `<Select>` + thông báo rỗng thành component nhỏ dùng chung (ví dụ `IngredientSelectWithEmptyHint`) để cả 2 form đều `<= 60` dòng và hết lặp chuỗi. |
| `src/web/components/features/ingredients/IngredientCatalogForm.tsx:77` | Dùng non-null assertion `initial!.id` khi `mode === "edit"`; nếu `initial` null do gọi sai props sẽ crash runtime. | **Nên sửa** | Thêm guard `if (!initial) return;` trước khi gọi `onUpdate(initial.id, ...)`. |
| `src/web/app/(admin)/kho-nguyen-lieu/page.tsx:107-122` | `<select id="flt-branch">` thô thay vì `Select` trong `components/ui/` (kế thừa từ v1.7, nằm trong tệp v1.7.1 sửa). | **Nên sửa** | Thay bằng `<Select id="flt-branch" label="Chi nhánh">` từ `@/components/ui/Select`. |
| `src/web/components/features/ingredients/IngredientCatalogForm.tsx:70-86` + `use-ingredients.ts:80-105` | Cả 3 form trên `SCR-19` dùng chung 1 `submitting` / `submittingRef`: nếu form Nhập kho hoặc Kiểm kê đang gửi request mà bấm Lưu ở form Danh mục, form Danh mục nhận `{ code: "APP-000", message: "Đang xử lý yêu cầu trước đó." }` thay vì khóa nút riêng. | **Góp ý** | Truyền cờ/action riêng hoặc tách `submitting` riêng cho cụm danh mục nếu muốn tránh thông báo `APP-000` giả. |
| `src/web/components/features/ingredients/IngredientCatalogSection.tsx:87-89` | Nút `+ Thêm nguyên liệu` không `disabled={submitting}` và bấm khi đang mở form sẽ reset form đang gõ. | **Góp ý** | `disabled={submitting}` hoặc giữ form và cuộn lên đầu. |
| `src/web/hooks/use-ingredients.ts:173-176` | `submitCreateIngredient`/`submitUpdateIngredient` gọi `reloadReference()` (gọi cả `getMe` + `fetchIngredients` + `loadStock` = 3 calls), gọi thừa `GET /api/auth/me` sau mỗi lần lưu danh mục. | **Góp ý** | Tách hàm reload riêng chỉ gọi `fetchIngredients` (+ `loadStock` khi cần) sau khi tạo/sửa nguyên liệu. |
| `tests/e2e/v1-7-1-ingredient-catalog.spec.js:86-95` | Test 4 kiểm tra thiếu nút `"+ Thêm nguyên liệu"` và heading, nhưng chưa kiểm tra không có nút `"Sửa"` nào trong danh mục (theo yêu cầu gốc ẩn cả tạo & sửa). | **Góp ý** | Bổ sung `await expect(page.getByRole("button", { name: "Sửa", exact: true })).toHaveCount(0);`. |
| `docs/man-hinh.md:820-824` | Sơ đồ ASCII `SCR-19` vẽ khối `DANH MỤC NGUYÊN LIỆU` ở dưới Form Kiểm kê, trong khi UI thực tế đặt phía trên Form Nhập kho. | **Góp ý** | Đưa khối Danh mục lên đầu trong sơ đồ ASCII cho khớp giao diện. |
| `tests/e2e/v1-7-1-ingredient-catalog.spec.js:12` | `uniqueCode = ST_${String(Date.now() % 100000)...}` dùng mô-đun 5 chữ số — rủi ro trùng nếu chạy lại trên DB giữ dữ liệu trong cùng khoảng ngắn. | **Góp ý** | Thêm hậu tố ngẫu nhiên hoặc `Date.now().toString(36).toUpperCase().slice(-5)` (vẫn trong `[A-Z0-9_]`). |

---

## 5. Xác nhận trạng thái sạch

`git status -sb` vẫn giữ đúng 5 tệp sửa (`docs/man-hinh.md`, `kho-nguyen-lieu/page.tsx`, `IngredientAdjustForm.tsx`, `IngredientReceiptForm.tsx`, `use-ingredients.ts`) và 5 tệp mới của `v1.7.1` — không có tệp nào bị sửa thêm trong quá trình Verify/Review.
