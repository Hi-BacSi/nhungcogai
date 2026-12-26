# Báo cáo Bước 5 & Bước 6 — Soát chất lượng, Kiểm truy vấn & Review đợt `v1.7` — Kho nguyên liệu & Định mức công thức

- **Nhánh:** `feat/v1.7-kho-nguyen-lieu-dinh-muc-cong-thuc` (dựa trên `main` `8804ef7`, chưa commit/push)
- **Ngày chạy:** 2026-12-26
- **Tham chiếu Verify trước:** [ket-qua-verify-v1.7-kho-nguyen-lieu-dinh-muc-cong-thuc.md](ket-qua-verify-v1.7-kho-nguyen-lieu-dinh-muc-cong-thuc.md)
- **Quy tắc tuân thủ:** **Chỉ báo cáo, tuyệt đối không tự sửa bất kỳ tệp nào** trong `src/`/`tests/`; không `git commit`/`git push`. Chờ Chủ dự án chọn tối đa 3 điểm để sửa.

---

## 1. Kết quả `/soat-chat-luong` — Bảng 6 điểm (`Đạt` / `Chưa đạt`)

| # | Bước kiểm tra | Kết quả | Chi tiết phát hiện |
|---|---|---|---|
| 1 | Chạy toàn bộ kiểm thử theo lệnh trong `AGENTS.md` | **Đạt** | Theo bằng chứng thật từ `docs/ket-qua-verify-v1.7-kho-nguyen-lieu-dinh-muc-cong-thuc.md`: `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npm run build` (22/22 trang), `npm test` **51/51 file · 515/515 pass** (0 fail, 0 skip), `npx playwright test` **47/47 pass**. |
| 2 | Vi phạm quy ước trong `AGENTS.md` | **Chưa đạt** | Ranh giới quyền `AUTH-002`, tiền tệ `INTEGER` VND, đặt tên CSDL Migration `010`, không sửa migration `001`–`009` đều đạt. **1 vi phạm nhỏ ở Frontend:** `src/web/app/(admin)/kho-nguyen-lieu/page.tsx:86-98` dùng thẻ `<select id="flt-branch">` thô thay vì `Select` trong `components/ui/`. |
| 3 | Hàm > 60 dòng hoặc lồng ≥ 4 tầng | **Chưa đạt** | Trong phạm vi `v1.7`, các component/hook vượt ngưỡng 60 dòng thân hàm (không tính factory `create*Repository`/`create*Service`): `BatchFormCard.tsx:71-313` (`BatchFormCard`, 211 dòng), `dinh-muc-cong-thuc/page.tsx:19-143` (`RecipesPage`, 111 dòng), `kho-nguyen-lieu/page.tsx:20-125` (`IngredientsPage`, 98 dòng), `use-batch-recipe-preview.ts:22-111` (`useBatchRecipePreview`, 75 dòng), `IngredientReceiptForm.tsx:38-116` (`IngredientReceiptForm`, 70 dòng), `IngredientAdjustForm.tsx:40-108` (`IngredientAdjustForm`, ~62 dòng). |
| 4 | Gọi CSDL trong vòng lặp (N+1) | **Chưa đạt** | `src/api/services/batch.service.js:131-135`: `consumeRecipeInventory` gọi `await batchRepository.findReceiptsForUpdate(...)` trong vòng `for (const line of lines)` (khoảng `6` truy vấn tuần tự cho 1 mẻ 6 nguyên liệu; các bước ghi đã dùng `UNNEST` nên không N+1). Có thể gom 1 truy vấn `WHERE ingredient_id = ANY($2::bigint[]) ORDER BY ingredient_id ASC, received_date ASC, created_at ASC, id ASC FOR UPDATE` để vừa bỏ vòng lặp DB vừa triệt nguy cơ deadlock. |
| 5 | Bí mật còn sót trong mã nguồn | **Đạt** | `git ls-files` không có `.env`/`.pem`/`.key`/`id_rsa` (chỉ có `.env.example`); quét `secret/password/token/api_key` và URI `postgres://...` trong toàn bộ `src/` của `v1.7` ra **0 phát hiện**. |
| 6 | Việc đang dở trong nhật ký gần nhất | **Chưa đạt** | Nhật ký gần nhất là `docs/nhat-ky/2026-12-24.md` (Phiên 3, dòng 96–100) và `AGENTS.md` Mục 6 vẫn đang dừng ở cuối Chặng 3b (`497/497` test), chưa cập nhật mốc xong Chặng 4 + Bước 4 Verify (`515/515` test, `47/47` E2E) và chưa đóng/commit đợt `v1.7`. |

- **Tóm tắt:** **2/6 Đạt**, **4/6 Chưa đạt** (không có lỗi bảo mật/bí mật hay test đỏ).

---

## 2. Kết quả `/kiem-truy-van` (chạy thật trên PostgreSQL 16 tạm nạp `seed/001`–`004`, đã xóa container sau kiểm chứng)

| Câu hỏi | Số trả về | Số đếm tay | Lệch bao nhiêu |
|---|---|---|---|
| Danh mục nguyên liệu mẫu (`seed/004`) | `6` nguyên liệu (`DUONG`, `MUOI`, `SUA_DAC`, `SUA_TUOI`, `HU_DUNG`, `NEP_CAM`) | `6` | `0` |
| Định mức mẫu & số dòng nguyên liệu (`seed/004`) | `1` định mức (`Mẻ chuẩn 63 hũ`, chuẩn `63`, `6` dòng `recipe_items`) | `1` định mức, `6` dòng | `0` |
| Tồn kho theo `(chi nhánh × nguyên liệu)` (`ingredient.repository.js` `listStockRows`) | `12` dòng (`6` SG + `6` BL), `0` dòng có tồn > 0 (do `seed/004` không nạp phiếu nhập) | `2 × 6 = 12` dòng, `0` tồn | `0` |
| Cộng dồn tồn nhiều lô FIFO (`SUM(remaining_quantity)` với 2 lô `3` + `5` cùng chi nhánh/nguyên liệu) | `8` (không bị nhân dòng khi `CROSS JOIN branches × ingredients` rồi `LEFT JOIN ingredient_receipts`) | `3 + 5 = 8` | `0` |
| **Lọc lịch sử phiếu nhập trong kỳ mặc định `2026-12-01` → `2026-12-26`** (`listReceipts` + `normalizeDateRange`) | **`0` / `2` phiếu** (cả 2 phiếu tạo ngày `2026-12-26`, gồm 1 phiếu `received_date = 2026-12-20` và 1 phiếu `2026-12-26`, đều bị loại) | **`2`** | **`-2` (LỖI THẬT)** |
| **Lọc lịch sử phiếu nhập trong cùng 1 ngày `2026-12-26` → `2026-12-26`** (`listReceipts` + `normalizeDateRange`) | **`0` / `1` phiếu** (`created_at >= T00:00` AND `created_at < T00:00` luôn rỗng) | **`1`** | **`-1` (LỖI THẬT)** |
| `UC-32` (`report.repository.js` `findBranchPnlRows`) — kỳ `Q-003` (`2026-11-01` → `2026-11-30`) | SG `rev = 45.000 đ`, `cogs = 0 đ`; BL `0 đ / 0 đ` | SG `45.000 đ / 0 đ`; BL `0 đ / 0 đ` | `0` |
| `UC-32` (`report.repository.js` `findBranchPnlRows`) — kỳ rỗng `Q-004` (`2024-01-01` → `2024-01-31`) | SG `0 đ / 0 đ`; BL `0 đ / 0 đ` | SG `0 đ / 0 đ`; BL `0 đ / 0 đ` | `0` |
| `UC-32` với mẻ `RECIPE` (`INGREDIENT_STOCK`) & dòng tiền `INGREDIENT_RECEIPT` | `cogs` chỉ cộng `batch_allocations.unit_actual_cost_vnd` (không JOIN `cashbook_entries`, không cộng trùng `INGREDIENT_RECEIPT`); `countUncostedBatches` loại mẻ `RECIPE` vì `ingredient_cost_vnd > 0` | Khớp thiết kế `3A` & test Integration `64/63` (`6.590 đ`) | `0` |

### Kiểm tra `JOIN` thiếu `DISTINCT` & điều kiện lọc ngày
- Không phát hiện truy vấn nào trong `ingredient.repository.js`, `recipe.repository.js`, `batch.repository.js`, `report.repository.js` bị nhân đôi dòng do `JOIN` thiếu `DISTINCT`:
  - `report.repository.js`: mọi CTE (`rev`, `cogs`, `hist_cogs`, `losses`, `opex`, `mkt`) đều gom `GROUP BY branch_id` độc lập trước khi `LEFT JOIN` vào `branches`; `rev`, `cogs`, `mkt` đều có `COUNT(DISTINCT ...)`.
  - `ingredient.repository.js` (`listStockRows`): `branches CROSS JOIN ingredients` cho khóa duy nhất `(b.id, i.id)`, `LEFT JOIN ingredient_receipts` chỉ tính `SUM(r.remaining_quantity)` (không đếm sai, không nhân dòng).
  - `recipe.repository.js` (`listRecipes`): `COUNT(*)` chạy trên bảng đơn `product_recipes r` không JOIN; danh sách dùng `json_agg(...) FILTER (WHERE ri.id IS NOT NULL)` với `GROUP BY r.id, ...`.
  - `batch.repository.js` (`listBatches`): `COUNT(*)` chạy trên `production_batches pb`; snapshot `ingredients` dùng correlated subquery `json_agg` theo `pb.id` nên không nhân dòng `production_batches`.
- **Phát hiện nghiêm trọng về điều kiện lọc ngày:** `src/api/services/ingredient.service.js:104-117` + `src/api/repositories/ingredient.repository.js:194-201` lọc `listReceipts` theo `r.created_at < toDateT00:00:00+07:00` (thiếu `+1 ngày` và lọc sai cột `created_at` thay vì `received_date`), làm **mất toàn bộ phiếu nhập tạo trong ngày hôm nay / ngày `to`**.

---

## 3. Review có phạm vi theo 4 loại vấn đề

1. **Lỗi logic / trường hợp biên:**
   - **Mất toàn bộ phiếu nhập ngày hôm nay (`normalizeDateRange` + `listReceipts`):** đã chứng minh bằng SQL thật ở Mục 2 (`matched = 0/2`).
   - **Bỏ sót `INGREDIENT_RECEIPT` ở `UC-31`:** `cashbook.route.js` không nhận `source_type=INGREDIENT_RECEIPT` (`400 VAL-001`), `openapi.js` + `src/web/api/cashbook.ts` + `cashbook-utils.ts` thiếu enum và nhãn tiếng Việt.
   - **Race condition sinh mã phiếu nhập `PN-...`:** `ingredient.service.js` dùng `COUNT(*) + 1` không có `pg_advisory_xact_lock` → 2 request nhập kho đồng thời trong ngày đụng `uq_ingredient_receipts_code_active` (`23505` → `500`).
   - **Trùng `ingredient_id` trong `payload.ingredient_usage` của `POST /api/batches` (`RECIPE`):** `batch.service.js` không chặn `ingredient_id` lặp lại trong `ingredient_usage`, có thể trừ đúp cùng 1 lô và nổ `23505` trên `uq_production_batch_ingredients_batch_receipt`.
   - **Thứ tự khóa FIFO không sắp theo `ingredient_id`:** nếu client gửi `ingredient_usage` khác thứ tự giữa 2 request song song, khóa `FOR UPDATE` theo thứ tự mảng có nguy cơ deadlock.
   - **Thiếu ánh xạ `sortBy` ở `listReceipts`:** `RECEIPT_SORT_FIELDS` cho phép `created_at`, `remaining_quantity`, nhưng `ingredient.repository.js:208` chỉ ánh xạ `unit_cost_vnd` và rơi hết về `received_date`.
2. **Gọi API / thao tác DB không xử lý lỗi hoặc thiếu transaction:**
   - **`adjustStock` đọc tồn ngoài transaction:** `src/api/services/ingredient.service.js:406-412` gọi `ingredientRepository.listStockRows(...)` bên trong `withTransaction`, nhưng `listStockRows` không nhận `client` (chạy trên `pool` ngoài transaction) và không khóa `FOR UPDATE` trước khi tính `delta = actualQuantity - previous`.
   - **Nuốt lỗi tải tồn kho ở `useIngredients`:** `src/web/hooks/use-ingredients.ts:126-130` `catch {}` bỏ qua lỗi `fetchIngredientStock` mà không hiện thông báo cho người dùng.
3. **Vi phạm quy ước `AGENTS.md`:**
   - Dùng `<select>` thô ở `src/web/app/(admin)/kho-nguyen-lieu/page.tsx:86-98` thay vì `components/ui/Select`.
   - 6 component/hook vượt 60 dòng (liệt kê ở Bảng `/soat-chat-luong` Bước 3).
   - `findReceiptsForUpdate` nằm trong vòng `for` ở `batch.service.js:131`.
   - Không có tiếng Anh lọt ra UI người dùng cuối (trừ fallback mã thô `INGREDIENT_RECEIPT` trên sổ quỹ `UC-31`).
4. **Mã trùng lặp có thể gom gọn:**
   - `formatQty` lặp lại ở 4 tệp FE (`IngredientTables.tsx`, `RecipeTable.tsx`, `RecipePreviewTable.tsx`, `BatchSnapshotDetail.tsx`).
   - `useActionRunner` + `findLockedBranch` lặp y hệt ở `use-ingredients.ts` và `use-recipes.ts`.
   - `recordAuthDenied` + `assertAccess` lặp ở `ingredient.service.js` và `recipe.service.js`; `withTransaction` / `buildUpdateSet` / `updateReceiptRemainingBatch` lặp ở `ingredient.repository.js`, `recipe.repository.js`, `batch.repository.js`.

---

## 4. Danh sách phân loại 3 mức (`Lỗi chặn` → `Nên sửa` → `Góp ý`)

### A. Lỗi chặn (nên sửa trước khi commit)

| Tệp | Dòng | Mô tả | Mức nghiêm trọng | Đề xuất sửa |
|---|---|---|---|---|
| `src/api/services/ingredient.service.js` & `src/api/repositories/ingredient.repository.js` | `104-117` · `194-201` | `normalizeDateRange` trả `toExclusiveIso = toDateT00:00:00+07:00` (không `+1 ngày`) và `listReceipts` lọc theo `r.created_at < toExclusiveIso` thay vì `r.received_date` → **mất toàn bộ phiếu nhập tạo trong ngày hôm nay / ngày `to`** (đã chứng minh `0/2` phiếu trên PG16 thật). | **Lỗi chặn** | Lọc `listReceipts` theo `r.received_date >= $from::date AND r.received_date <= $to::date` (đồng nhất `batch.repository.js`), hoặc nếu lọc `timestamptz` phải cộng `+1 ngày` cho `toExclusiveIso`. |
| `src/api/routes/cashbook.route.js`, `src/api/docs/openapi.js`, `src/web/api/cashbook.ts`, `src/web/components/features/cashbook/cashbook-utils.ts` | `77-87` · `10-17` · `19-37` | Thiếu `"INGREDIENT_RECEIPT"` trong enum lọc `source_type` của `GET /api/cashbook/entries` (gọi lọc trả `400 VAL-001`), OpenAPI và bảng nhãn/dropdown tiếng Việt trên `SCR-12` (hiện mã thô `INGREDIENT_RECEIPT` thay vì tiếng Việt). | **Lỗi chặn** | Bổ sung `"INGREDIENT_RECEIPT"` vào enum Zod, OpenAPI, type `CashbookSourceType`, `SOURCE_TYPE_OPTIONS` và `SOURCE_TYPE_LABEL` (`"Nhập kho nguyên liệu"`). |

### B. Nên sửa

| Tệp | Dòng | Mô tả | Mức nghiêm trọng | Đề xuất sửa |
|---|---|---|---|---|
| `src/api/services/ingredient.service.js` & `src/api/repositories/ingredient.repository.js` | `343-346`, `451-452` · `221-228` | Sinh mã phiếu nhập `PN-...` bằng `COUNT(*) + 1` không có `pg_advisory_xact_lock` → gửi 2 phiếu nhập đồng thời trong cùng chi nhánh/ngày dễ đụng `uq_ingredient_receipts_code_active` (`500`). | **Nên sửa** | Áp dụng `pg_advisory_xact_lock` + `MAX(seq)` tương tự `generateBatchCode` ở `batch.repository.js:206-218`. |
| `src/api/services/batch.service.js` | `103-167` | (1) `buildRecipeLinesFromPayload` chưa chặn trùng `ingredient_id` trong `ingredient_usage`; (2) `consumeRecipeInventory` chạy `findReceiptsForUpdate` trong vòng `for` và không sắp `lines` theo `ingredientId` (nguy cơ N+1 + deadlock khi 2 mẻ khóa ngược thứ tự). | **Nên sửa** | Chặn trùng `ingredient_id` (`422 BIZ-026`/`VAL-001`); gom khóa 1 truy vấn `WHERE ingredient_id = ANY($2::bigint[]) ORDER BY ingredient_id ASC, received_date ASC, created_at ASC, id ASC FOR UPDATE`. |
| `src/api/services/ingredient.service.js` | `406-412` | `adjustStock` gọi `listStockRows` không truyền `client` (đọc ngoài transaction, không khóa `FOR UPDATE`) trước khi tính `delta`, dễ lệch khi kiểm kê song song với nấu mẻ. | **Nên sửa** | Khóa lô bằng `findReceiptsForUpdate` trong cùng `client` trước khi tính `previous` và `delta`. |
| `src/web/hooks/use-ingredients.ts` & `src/web/hooks/use-recipes.ts` | `59-152` · `112-144` | Reload `SCR-19` (`7` calls) và `SCR-20` (`7–8` calls) vượt ngưỡng `1–3` vì tải danh sách trước khi `me` hoàn tất rồi tải lại lần 2 khi khóa chi nhánh; `loadStock` trong `use-ingredients.ts:126` nuốt lỗi trong `catch {}`. | **Nên sửa** | Chờ `me` sẵn sàng trước khi gọi list lần đầu và hiện lỗi `loadStock` qua state lỗi. |

### C. Góp ý

| Tệp | Dòng | Mô tả | Mức nghiêm trọng | Đề xuất sửa |
|---|---|---|---|---|
| `src/web/app/(admin)/kho-nguyen-lieu/page.tsx` | `86-98` | Dùng thẻ `<select id="flt-branch">` thô thay vì `Select` trong `components/ui/`. | **Góp ý** | Thay bằng `Select` từ `@/components/ui/Select`. |
| `src/api/repositories/ingredient.repository.js` | `208` | `sortCol` chỉ kiểm tra `unit_cost_vnd`, bỏ qua `created_at` và `remaining_quantity` dù đã khai báo trong `RECEIPT_SORT_FIELDS`. | **Góp ý** | Dùng map đủ 4 cột trong `RECEIPT_SORT_FIELDS`. |
| `BatchFormCard.tsx`, `dinh-muc-cong-thuc/page.tsx`, `kho-nguyen-lieu/page.tsx` | — | Một số component/hook > 60 dòng; lặp `formatQty`, `useActionRunner`, `findLockedBranch`, `recordAuthDenied`/`assertAccess`; `dinh-muc-cong-thuc/page.tsx:37-38` dùng dynamic `import("@/api/recipes")` thay vì import trực tiếp. | **Góp ý** | Tách nhỏ component/helper dùng chung khi dọn nợ kỹ thuật; bỏ dynamic `import` thừa ở `RecipesPage`. |
| `IngredientReceiptForm.tsx` & `IngredientAdjustForm.tsx` | `85` · `78` | `<form>` chưa có `noValidate`, nên lỗi rỗng/số âm có thể bị trình duyệt chặn bằng tooltip tiếng Anh thay vì `Alert` tiếng Việt của app. | **Góp ý** | Thêm `noValidate` lên 2 thẻ `<form>`. |

---

## 5. Trạng thái chờ duyệt

Đã dừng lại sau khi lập báo cáo — chưa sửa bất kỳ tệp nào trong `src/` hay `tests/`. Chờ Chủ dự án chọn **tối đa 3 điểm** trong danh sách trên để tiến hành sửa và kiểm chứng lại trước khi commit đợt `v1.7`.
