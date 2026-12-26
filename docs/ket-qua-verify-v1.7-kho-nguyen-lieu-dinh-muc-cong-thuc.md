# Kết quả Bước 4 — Verify (Bước 5.0b) đợt `v1.7` — Kho nguyên liệu & Định mức công thức

- **Nhánh:** `feat/v1.7-kho-nguyen-lieu-dinh-muc-cong-thuc` (dựa trên `main` `8804ef7`, chưa commit/push)
- **Ngày chạy:** 2026-12-26
- **Quy tắc tuân thủ:** Không sửa `src/`, không sửa test để ép xanh, không `git commit`/`git push`. Mọi phát hiện thật đều được ghi nhận trung thực dưới đây.

---

## 1. Phát hiện thật trong `src/` (CHƯA tự sửa)

### [Mức TRUNG BÌNH — Thiếu đồng bộ bộ lọc/nhãn `INGREDIENT_RECEIPT` ở `UC-31`]
- **Vị trí:**
  - `src/api/routes/cashbook.route.js` (`entriesQuerySchema.source_type`)
  - `src/api/docs/openapi.js` (`CashbookEntry.source_type`)
  - `src/web/api/cashbook.ts`
  - `src/web/components/features/cashbook/cashbook-utils.ts` (`SOURCE_TYPE_LABEL`)
- **Hành vi thực tế:** Migration `010` và `ingredient.service.js` đã ghi đúng `cashbook_entries.source_type = 'INGREDIENT_RECEIPT'` khi nhập kho từ `BRANCH_FUND`, nhưng schema lọc ở API/OpenAPI và bản đồ nhãn/bộ lọc ở Frontend chưa bổ sung `"INGREDIENT_RECEIPT"`. Các dòng sổ quỹ vẫn hiển thị được nhờ fallback `SOURCE_TYPE_LABEL[entry.source_type] ?? entry.source_type` (hiện mã thô), nhưng nếu lọc `GET /api/cashbook/entries?source_type=INGREDIENT_RECEIPT` sẽ nhận `400 VAL-001`.
- **Đề xuất sửa (chờ Chủ dự án duyệt):** Bổ sung `"INGREDIENT_RECEIPT"` vào enum `source_type` ở `cashbook.route.js`, `openapi.js`, `src/web/api/cashbook.ts` và nhãn tiếng Việt trong `cashbook-utils.ts`.

### [Mức THẤP — Hiệu năng / Số lượng API calls khi reload vượt ngưỡng `1–3`]
Kết quả đếm request khi reload màn hình ở Pha 1:
- **`SCR-19` (`/kho-nguyen-lieu`):** **7 API calls** khi reload (`ADMIN`, `BRANCH_OPS SG`, `ACCOUNTANT SG`).
- **`SCR-20` (`/dinh-muc-cong-thuc`):** **7–8 API calls** khi reload (`ADMIN`: 7 calls; `BRANCH_OPS SG` / `ACCOUNTANT SG`: 8 calls).
- **`SCR-03` (`/me-nau`):** **5 API calls** khi reload.
- **`SCR-09` (`/bao-cao`):** **3 API calls** khi reload (đạt ngưỡng `1–3`).

### [Mức THẤP — Ghi chú biên ngày lọc ở `ingredient.service.js`]
- `normalizeDateRange` trong `src/api/services/ingredient.service.js` dùng trực tiếp `toDate` làm `toExclusiveIso` trên trường `created_at`, khác với kỳ vọng lọc theo `received_date` bao gồm trọn ngày cuối khi kiểm thử bộ lọc ngày/rỗng trên `SCR-19`.

---

## 2. Tổng hợp bộ test tự động 3 tầng (`describe('Checklist v1.7 — Kho nguyên liệu & Định mức')`)

Đã viết mới 3 tệp test tự dựng & tự dọn dữ liệu (dùng DB tạm riêng cho tầng Integration/E2E trên PostgreSQL 16 thật):

| Tầng | Tệp | Số test | Phạm vi kiểm chứng chính |
|---|---|---:|---|
| **Unit** | `tests/unit/v1-7-ingredient-recipe.test.js` | 4 | Tính tay FIFO nhiều lô `126` hũ (Lô 1 `3×10.000` + Lô 2 `1×12.000` = `42.000 đ`, Lô 1 còn `0`, Lô 2 còn `4`, tổng mẻ `282.000 đ`, `0` dòng `cashbook_entries`); tỷ lệ `64/63`; thiếu tồn `BIZ-024` không trừ lô nào; phân quyền `BRANCH_OPS` / `SALE_CSKH` / `SHIPPER` / `ACCOUNTANT` |
| **Integration** | `tests/integration/v1-7-checklist.test.js` | 6 | PostgreSQL 16 Docker tạm `ncg-pg16-v17-int` (`55434`, tự tạo ở `beforeAll` & xóa ở `afterAll`): FIFO `126` hũ (`UNNEST` 7 dòng `ISSUE_BATCH`, `0` cashbook mới); `BRANCH_FUND` ghi đúng `1` dòng `cashbook_entries` `OUT` (`INGREDIENT_RECEIPT`) vs `EXTERNAL_OUT_OF_POCKET` không trừ quỹ; mẻ `64/63` cộng đúng giá vốn vào `UC-32` (`cogs_vnd = 5 × 1318 = 6.590 đ`); thiếu tồn `409 BIZ-024` rollback nguyên vẹn & chưa có định mức `422 BIZ-026`; phân quyền RBAC + `audit_logs.AUTH_DENIED`; 4 hướng tiêu cực gồm `Promise.all` chống âm tồn bằng `FOR UPDATE` |
| **Playwright E2E** | `tests/e2e/v1-7-ingredient-recipe.spec.js` | 4 | Trên PostgreSQL 16 thật qua `e2e-harness.js`: FIFO `126` hũ trên giao diện `SCR-03` + đối chiếu API không ghi thêm sổ quỹ; `BRANCH_FUND` vs `EXTERNAL_OUT_OF_POCKET`; mẻ `64/63` + `UC-32` (`SCR-09`) + `BIZ-024` rollback; phân quyền UI/API (`BRANCH_OPS` chặn sửa định mức, `ACCOUNTANT` chỉ `SG`, `SALE_CSKH`/`SHIPPER` `403`) |

- **Ngoài ra:** đã có sẵn các tệp test chặng trước/Chặng 4: `tests/unit/ingredient.service.test.js` (5), `tests/unit/recipe.service.test.js` (7), `tests/unit/batch.service.test.js` (+4 mới = 15), `tests/integration/ingredients.test.js` (4), `tests/integration/recipes.test.js` (4), `tests/integration/batches-recipe.test.js` (4).

---

## 3. Bảng kiểm thử tiêu cực 4 hướng

| Thao tác | Mã trạng thái nhận được | Có phải lỗi không | Mức nghiêm trọng |
|---|---|---|---|
| **Hướng 1 — Thiếu/lỗi dữ liệu** | | | |
| `POST /api/ingredient-receipts` thiếu trường bắt buộc (chỉ gửi `ingredient_id`) | `400 VAL-001` | Không (đúng thiết kế) | — |
| `POST /api/ingredient-stock/adjustments` kiểm kê thiếu lý do (`reason: ""`) | `422 BIZ-010` | Không (đúng thiết kế) | — |
| `POST /api/ingredient-receipts` với `quantity_received: 0` (`<= 0`) | `422 VAL-003` | Không (đúng thiết kế) | — |
| **Hướng 2 — Ranh giới hành vi & nghiệp vụ** | | | |
| `POST /api/ingredient-receipts` ngày nhập tương lai (`2099-01-01`) | `422 VAL-004` | Không (đúng thiết kế) | — |
| `POST /api/ingredient-receipts` ghi chú dài `500` ký tự | `201 Created` (đúng giới hạn tối đa 500 ký tự) | Không (đúng thiết kế) | — |
| `POST /api/ingredient-receipts` ghi chú dài `501` ký tự | `400 VAL-001` | Không (đúng thiết kế) | — |
| `POST /api/batches` (`RECIPE`) thiếu 1 nguyên liệu (`cần 2`, tồn `1`) | `409 BIZ-024` + rollback toàn bộ (số mẻ và tồn lô giữ nguyên) | Không (đúng thiết kế) | — |
| `POST /api/batches` (`RECIPE`) sản phẩm chưa có định mức active | `422 BIZ-026` | Không (đúng thiết kế) | — |
| `BRANCH_OPS (SG)` gọi `POST /api/recipes` hoặc `PATCH /api/recipes/:id` | `403 AUTH-002` + ghi `audit_logs.AUTH_DENIED` | Không (đúng phân quyền) | — |
| `ACCOUNTANT (SG)` xem `GET /api/recipes` | `200` — chỉ trả định mức thuộc chi nhánh `SG` | Không (đúng quyết định `4A`) | — |
| `ACCOUNTANT (SG)` gọi chéo chi nhánh `GET /api/recipes?branch_id=<BL>` | `403 AUTH-002` + ghi `audit_logs.AUTH_DENIED` | Không (đúng quyết định `4A`) | — |
| `SALE_CSKH` / `SHIPPER` gọi `/api/ingredients`, `/api/recipes`, `/api/ingredient-receipts` | `403 AUTH-002` | Không (đúng phân quyền) | — |
| **Hướng 3 — Gửi đúp đồng thời (`Promise.all`)** | | | |
| `Promise.all` 2 `POST /api/batches` (`RECIPE`, `63` hũ) cùng rút cạn `1` lô `63` hũ | `1×201` + `1×409 BIZ-024`; tồn lô còn đúng `0` (không âm — chứng minh `SELECT ... FOR UPDATE`) | Không (đúng chống đúp) | — |
| **Hướng 4 — Xác thực & phân quyền chéo** | | | |
| Chưa đăng nhập gọi `GET /api/ingredient-stock`, `GET /api/recipes`, `POST /api/batches` | `401 AUTH-001` | Không (đúng thiết kế) | — |
| `BRANCH_OPS (SG)` gửi `POST /api/ingredient-receipts` với `branch_id = BL` | `403 AUTH-002` + ghi `audit_logs.AUTH_DENIED` | Không (đúng quyết định `4A`) | — |

---

## 4. Kết quả kiểm tra giao diện thật 2 pha

> **Ghi chú thực thi trung thực:** Trong phiên chạy Pha 1, Browser Subagent bị treo tiến trình nên đã đóng và chạy lại kịch bản Playwright headless 2 pha trực tiếp trên cụm Web `:3000` + API `:3001` + PostgreSQL 16 Docker tạm `ncg-pg16-v17-browser` (`55435`). Sau khi chạy xong đã tắt server, xóa `test-results/` và container tạm.

### Pha 1 (`ADMIN`, `BRANCH_OPS SG`, `ACCOUNTANT SG` trên `SCR-19`, `SCR-20`, `SCR-03`, `SCR-09`)
- **Console / Network đỏ:** `0` lỗi Console / `0` lỗi Network trên các màn có quyền (`BEP_SG` vào `/bao-cao` nhận `403` đúng phân quyền RBAC).
- **Số API calls khi reload:**
  - `SCR-19` `/kho-nguyen-lieu`: `7` calls (`ADMIN`, `BRANCH_OPS SG`, `ACCOUNTANT SG`) — vượt ngưỡng `1–3`.
  - `SCR-20` `/dinh-muc-cong-thuc`: `7` calls (`ADMIN`) / `8` calls (`BRANCH_OPS SG`, `ACCOUNTANT SG`) — vượt ngưỡng `1–3`.
  - `SCR-03` `/me-nau`: `5` calls — vượt ngưỡng `1–3`.
  - `SCR-09` `/bao-cao`: `3` calls — đạt ngưỡng `1–3`.
- **Phân quyền giao diện:**
  - `BRANCH_OPS SG` trên `SCR-20`: `0` nút `+ Tạo định mức`, hiển thị đúng thông báo chỉ Admin được tạo/sửa.
  - `ACCOUNTANT SG` trên `SCR-20`: chỉ thấy định mức chi nhánh `Sài Gòn`, không có quyền tạo/sửa.
- **Giữ dữ liệu khi form lỗi:** Trên `/me-nau`, gửi lỗi giữ nguyên `64`, `250000`, `ghi-chu-giu-lai` và hiển thị lỗi `VAL-001`.
- **Bấm Lưu đúp nhanh:** Trên `/kho-nguyen-lieu`, bấm Lưu 2 lần thật nhanh chỉ gửi đúng **1** request `POST /api/ingredient-receipts`.

### Pha 2 (tắt API `:3001`, giữ Web `:3000`)
- `/bao-cao`: HTTP `200` (không trắng trang), hiển thị nguyên văn `[APP-000] Máy chủ đang trục trặc, vui lòng thử lại sau một chút.` + nút **Thử lại** (ghi nhận 1 lỗi console network dự kiến cho `/api/auth/me` khi API đã tắt).

*Dọn dẹp:* Đã tắt Web `:3000`, API `:3001`, xóa thư mục `test-results/` và toàn bộ container tạm (`ncg-pg16-v17-int`, `ncg-pg16-v17-browser`, `ncg-pg16-e2e`).

---

## 5. Nguyên văn output thật của 6 lệnh kiểm chứng (`/doi-bang-chung`)

### 5.1 `npm run lint` (exit 0)
```text
> nhungcogai-final@0.1.0 lint
> eslint src tests
```

### 5.2 `npm run typecheck` (exit 0)
```text
> nhungcogai-final@0.1.0 typecheck
> npm --workspace src/web run typecheck


> @nhungcogai/web@0.1.0 typecheck
> tsc --noEmit
```

### 5.3 `npm run build` (exit 0, 22/22 trang)
```text
> nhungcogai-final@0.1.0 build
> npm --workspace src/web run build


> @nhungcogai/web@0.1.0 build
> next build

   ▲ Next.js 15.5.31

   Creating an optimized production build ...
 ✓ Compiled successfully in 1181ms

 ⚠ The Next.js plugin was not detected in your ESLint configuration. See https://nextjs.org/docs/app/api-reference/config/eslint#migrating-existing-config
   Linting and checking validity of types     ✓ Linting and checking validity of types 
   Collecting page data     ✓ Collecting page data 
 ✓ Generating static pages (22/22)
   Collecting build traces     ✓ Collecting build traces 
   Finalizing page optimization     ✓ Finalizing page optimization 

Route (app)                                  Size  First Load JS
┌ ○ /                                       122 B         103 kB
├ ○ /_not-found                             985 B         104 kB
├ ○ /bao-cao                              5.26 kB         111 kB
├ ○ /cham-soc-khach-hang                  7.83 kB         121 kB
├ ƒ /cham-soc-khach-hang/khach-hang/[id]   2.5 kB         116 kB
├ ○ /chi-phi                              8.59 kB         118 kB
├ ○ /chi-phi-marketing                    9.56 kB         116 kB
├ ○ /dinh-muc-cong-thuc                   6.38 kB         113 kB
├ ○ /don-hang                             4.78 kB         114 kB
├ ƒ /don-hang/[id]                        7.82 kB         121 kB
├ ƒ /don-hang/[id]/sua                     1.3 kB         118 kB
├ ○ /don-hang/lich-su/tao                 9.79 kB         116 kB
├ ○ /don-hang/tao                           777 B         118 kB
├ ○ /giao-hang                            5.37 kB         118 kB
├ ○ /hao-hut                              8.28 kB         114 kB
├ ○ /khach-hang                           7.65 kB         123 kB
├ ƒ /khach-hang/[id]                      5.91 kB         121 kB
├ ○ /kho-nguyen-lieu                      9.05 kB         115 kB
├ ○ /login                                4.73 kB         107 kB
├ ○ /me-nau                               10.1 kB         120 kB
├ ○ /quy-chi-nhanh                        8.64 kB         115 kB
├ ○ /san-pham                             6.18 kB         112 kB
├ ○ /tai-khoan                            9.04 kB         115 kB
└ ○ /ton-kho                              6.54 kB         116 kB
+ First Load JS shared by all              103 kB
  ├ chunks/18-82ef1e77762519df.js         46.6 kB
  ├ chunks/87c73c54-24122e7b92478d00.js   54.2 kB
  └ other shared chunks (total)           1.92 kB


○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```

### 5.4 `npm test` (exit 0 — 51 file / 515 test xanh)
```text
> nhungcogai-final@0.1.0 test
> vitest run


 RUN  v3.2.7 /Users/bsleducduy/nhungcogai-final

[đã lược bớt các dòng thanh tiến độ trung gian của Vitest]

 ✓ tests/integration/reports.test.js (9 tests) 274ms
 ✓ tests/integration/orders.test.js (8 tests) 283ms
 ✓ tests/integration/operating-expenses.test.js (10 tests) 297ms
 ✓ tests/integration/v1-6-accountant-scope.test.js (7 tests) 300ms
 ✓ tests/integration/deliveries.test.js (12 tests) 374ms
 ✓ tests/integration/payments.test.js (21 tests) 375ms
 ✓ tests/integration/care-reminders.test.js (18 tests) 435ms
 ✓ tests/integration/rbac.test.js (3 tests) 466ms
   ✓ RBAC Matrix & Phạm vi dữ liệu — bắt buộc trả 403 AUTH-002 > chặn mọi ô 'Không (trả 403)' của 5 chức vụ trong docs/phan-quyen.md và ghi audit_logs.AUTH_DENIED  437ms
 ✓ tests/integration/products.test.js (20 tests) 502ms
 ✓ tests/integration/customers.test.js (15 tests) 567ms
 ✓ tests/integration/security-hardening.test.js (20 tests) 167ms
 ✓ tests/integration/cashbook.test.js (9 tests) 327ms
 ✓ tests/integration/users.test.js (4 tests) 234ms
 ✓ tests/integration/batches.test.js (6 tests) 258ms
 ✓ tests/integration/inventory.test.js (7 tests) 242ms
 ✓ tests/integration/losses.test.js (8 tests) 180ms
 ✓ tests/integration/auth.test.js (6 tests) 219ms
 ✓ tests/integration/historical-orders.test.js (7 tests) 242ms
 ✓ tests/integration/ingredients.test.js (4 tests) 121ms
 ✓ tests/integration/marketing-expenses.test.js (7 tests) 167ms
 ✓ tests/unit/password.test.js (2 tests) 100ms
 ✓ tests/unit/customer.service.test.js (18 tests) 29ms
 ✓ tests/unit/care-reminder.service.test.js (16 tests) 11ms
 ✓ tests/unit/auth.service.test.js (4 tests) 142ms
 ✓ tests/unit/report.service.test.js (14 tests) 105ms
 ✓ tests/unit/v1-6-accountant-scope.test.js (12 tests) 74ms
 ✓ tests/unit/user.service.test.js (5 tests) 15ms
 ✓ tests/integration/health.test.js (9 tests) 93ms
 ✓ tests/unit/payment.service.test.js (23 tests) 23ms
 ✓ tests/unit/jwt.test.js (4 tests) 7ms
 ✓ tests/unit/delivery.service.test.js (37 tests) 9ms
 ✓ tests/unit/historical-order.service.test.js (8 tests) 8ms
 ✓ tests/integration/debug.test.js (7 tests) 66ms
 ✓ tests/integration/batches-recipe.test.js (4 tests) 106ms
 ✓ tests/unit/cashbook.service.test.js (13 tests) 15ms
 ✓ tests/integration/recipes.test.js (4 tests) 141ms
 ✓ tests/unit/v1-7-ingredient-recipe.test.js (4 tests) 10ms
 ✓ tests/unit/env.test.js (14 tests) 8ms
 ✓ tests/unit/product.service.test.js (13 tests) 9ms
 ✓ tests/unit/batch.service.test.js (15 tests) 7ms
 ✓ tests/unit/operating-expense.service.test.js (10 tests) 13ms
 ✓ tests/unit/loi.test.js (17 tests) 6ms
 ✓ tests/unit/recipe.service.test.js (7 tests) 21ms
 ✓ tests/unit/inventory.service.test.js (12 tests) 6ms
 ✓ tests/unit/ingredient.service.test.js (5 tests) 8ms
 ✓ tests/unit/marketing-expense.service.test.js (11 tests) 7ms
 ✓ tests/unit/loss.service.test.js (7 tests) 8ms
 ✓ tests/unit/order.service.test.js (3 tests) 4ms
 ✓ tests/unit/rbac.test.js (4 tests) 2ms
 ✓ tests/unit/order-pricing.test.js (6 tests) 3ms
 ✓ tests/integration/v1-7-checklist.test.js (6 tests) 4298ms

 Test Files  51 passed (51)
      Tests  515 passed (515)
   Start at  12:26:57
   Duration  5.40s (transform 830ms, setup 0ms, collect 19.48s, tests 11.38s, environment 5ms, prepare 2.68s)
```

### 5.5 `npx playwright test` (exit 0 — 47 passed, 2.9m)
```text
Running 47 tests using 1 worker

[migrate:up] applied=["001_init_auth_and_audit","002_init_orders_and_catalog","003_v1_1_losses_cashbook_expenses","004_v1_2_care_reminders","005_v1_2_customer_care_logs","006_v1_3_customer_management","007_v1_4_historical_orders","008_v1_5_user_management","009_v1_6_accountant_branch_scope","010_v1_7_ingredient_inventory_recipes"] reverted=[]
[seed:001_auth] Đã nạp/đồng bộ an toàn: 2 chi nhánh, 5 chức vụ, 8 tài khoản.
[seed:002_orders] Đã nạp/đồng bộ an toàn: 1 sản phẩm, 3 combo, 3 lô, 4 khách, 6 đơn mẫu (nạp mới 6).
[seed:003_full_mvp] Đã nạp/đồng bộ an toàn: 2 tài khoản, 2 sản phẩm, 2 combo, 2 lô, 1 khách, 6 đơn mẫu.
  ✓   1 …-01/UC-32: Kế toán đăng nhập, chốt số liệu P&L mốc trước khi bán (1.5s)
  ✓   2 … Bếp Sài Gòn nhập mẻ nấu 10 hộp / 40.000 đ và lô mới vào tủ FEFO (1.5s)
  ✓   3 …— UC-06: Tồn khả dụng tăng 103 → 113 hộp và lô mới xếp cuối FEFO (1.3s)
  ✓   4 … C — UC-09: Sale tạo đơn Combo 5 cho khách mới, đơn vào Chờ soạn (1.8s)
  ✓   5 …4: Bếp nhận soạn, xuất FEFO 5 hũ, đơn Sẵn sàng giao, tồn 108 hộp (1.6s)
  ✓   6 …C-16: Shipper giao & thu tiền mặt, đơn Hoàn tất/Đã thu tiền, cộng 1 tem (1.4s)
  ✓   7 …L tăng khớp chính xác doanh thu/giá vốn/lãi ròng và xuất được CSV + PDF (1.3s)
  ✓   8 …1 & UC-09 › Mở /login khi chưa đăng nhập: form sạch, không báo AUTH-001 (525ms)
  ✓   9 …ng /don-hang: không lộ giao diện đơn hàng và đẩy về /login sạch (724ms)
  ✓  10 …rang nội bộ mà phiên hết hạn: đẩy về /login?reason=expired kèm AUTH-001 (1.6s)
  ✓  11 …Checklist luồng sống còn UC-01 & UC-09 › Đăng nhập sai mật khẩu (889ms)
  ✓  12 …ống còn UC-01 & UC-09 › Đăng nhập đúng tài khoản SALE_CSKH (SG) (755ms)
  ✓  13 …UC-09 › Đã đăng nhập mà mở lại /login thì tự chuyển về /don-hang (1.0s)
  ✓  14 …o đơn hàng mới hợp lệ (chọn sản phẩm/combo, nhập SĐT khách hàng) (2.5s)
  ✓  15 …9 › Tạo đơn hàng bị lỗi (bỏ trống trường bắt buộc hoặc vượt tồn) (1.4s)
  ✓  16 …Checklist luồng sống còn UC-01 & UC-09 › Hủy đơn hàng vừa tạo từ SCR-07 (1.1s)
  ✓  17 …mbo › Admin tạo sản phẩm, tạo combo, sửa giá và chuyển Ngưng bán (2.0s)
  ✓  18 …Combo › Sale & CSKH chỉ xem giá bán, ẩn cột Giá vốn và mọi nút thao tác (1.1s)
  ✓  19 …g bắt buộc trên form Thêm sản phẩm: modal giữ nguyên và báo lỗi VAL-001 (1.2s)
  ✓  20 … thật: tạo trùng, trùng combo, chuỗi 500 ký tự, SALE xin fields giá vốn (1.4s)
  ✓  21 …64 hộp/250.000đ, thấy 3.906 đ/hộp và dữ liệu còn sau khi tải lại (1.9s)
  ✓  22 …ảnh báo E5: chi phí 600.000đ/64 hộp lệch định mức phải xác nhận mới lưu (1.3s)
  ✓  23 …T chỉ xem lịch sử, không có form tạo mẻ và bị 403 AUTH-002 khi gọi POST (1.4s)
  ✓  24 …n PostgreSQL thật: bỏ trống trường, số hộp 0, gửi đúp và chéo chi nhánh (1.1s)
  ✓  25 …o: KPI 103/10/5 hộp, FEFO đúng và hiện lô hết hàng khi tích chọn (2.1s)
  ✓  26 … lô nhưng không thấy cột Giá vốn, không có nút + Ghi nhận mẻ nấu (1.2s)
  ✓  27 …Lộc: thấy 'Tủ lạnh chưa có lô nào' và Tồn khả dụng 0 hộp (TC-31) (1.0s)
  ✓  28 …R bắt đầu giao, giao thất bại → BRANCH_OPS nhập hoàn tủ (về 103) (5.0s)
  ✓  29 …H-002] không lộ PII; ACCOUNTANT lọc Bảo Lộc thấy trạng thái rỗng (1.9s)
  ✓  30 … 1: Shipper SG thu 65.000 đ đơn ORD-SG-20261218-004 (Chị Hương 2/5→3/5) (1.7s)
  ✓  31 …PS SG thu tại quầy đơn SELF_PICKUP ở READY_FOR_DELIVERY (SCR-07) (2.8s)
  ✓  32 …n thứ 5 của Chị Thảo 4/5 → thông báo 'Đã tặng 2 hũ · thẻ về 0/5' (1.9s)
  ✓  33 … nút thu tiền; API chặn 403 AUTH-002 / 409 BIZ-008 / 422 VAL-003 (2.0s)
  ✓  34 …ển thị trên SCR-15, mở modal lịch sử và kiểm tra trạng thái rỗng (3.4s)
  ✓  35 …c khách hàng và gọi thẳng /api/care-reminders nhận 403 AUTH-002 (960ms)
  ✓  36 …óc, prefill nhanh UC-09, hồ sơ khách, ghi chú & bật lại chăm sóc (5.4s)
  ✓  37 …3 khối SG/BL/Tổng + E4, chặn from>to (VAL-005), kỳ rỗng 0 đ (E3) (1.7s)
  ✓  38 …002); Kế toán xem & xuất CSV/PDF, lỗi xuất E6 giữ nguyên số liệu (3.7s)
  ✓  39 … mật khẩu/khóa nhân sự; SALE không thấy menu và bị chặn AUTH-002 (3.8s)
  ✓  40 …h → Hồ sơ 360° 3 tab → sửa ghi chú → SCR-06 hiển thị ghi chú & Freeship (4.3s)
  ✓  41 …LL_EMPTY) và ẩn danh khách đã có đơn hoàn tất, giữ nguyên đơn cũ (3.0s)
  ✓  42 …05, lưu đơn lịch sử, thấy badge Đơn lịch sử và hủy đơn kèm lý do (3.1s)
  ✓  43 …ANT (SG) chỉ thấy SG, khóa chi nhánh và không lộ số liệu Bảo Lộc (6.6s)
  ✓  44 …6 hũ trên giao diện SCR-03 + đối chiếu API không ghi thêm sổ quỹ (2.0s)
  ✓  45 …H_FUND ghi đúng 1 dòng sổ quỹ OUT; EXTERNAL_OUT_OF_POCKET không trừ quỹ (1.3s)
  ✓  46 …/63 và cộng đúng giá vốn vào UC-32 (SCR-09); thiếu tồn BIZ-024 rollback (3.4s)
  ✓  47 …RANCH_OPS chặn sửa định mức, ACCOUNTANT chỉ SG, SALE/SHIPPER 403 (2.5s)
  47 passed (2.9m)
```

### 5.6 `git diff --stat`
```text
 AGENTS.md                                          |   6 +-
 docs/PRD.md                                        |  18 +-
 docs/api.md                                        |  42 ++-
 docs/bang-ma-loi.md                                |   5 +
 docs/database/so-do.md                             | 187 +++++++++-
 docs/man-hinh.md                                   |  94 ++++-
 docs/nhat-ky/2026-12-24.md                         |  71 ++++
 docs/phan-quyen.md                                 |  16 +
 docs/usecase/bien-ban-phong-van.md                 |  22 ++
 docs/usecase/nghiep-vu.md                          |  14 +
 docs/usecase/pham-vi.md                            |  22 ++
 docs/usecase/so-do-use-case.puml                   |   8 +
 docs/usecase/use-case.md                           |  73 +++-
 docs/yeu-cau.md                                    |   9 +
 src/api/app.js                                     |  17 +
 src/api/config/roles.js                            |   5 +
 src/api/docs/openapi.js                            | 415 ++++++++++++++++++++-
 src/api/loi.js                                     |  22 +-
 src/api/repositories/batch.repository.js           | 216 +++++++++--
 src/api/routes/batch.route.js                      | 134 +++----
 src/api/routes/index.js                            |  44 +++
 src/api/services/batch.service.js                  | 411 +++++++++++++++-------
 src/web/api/batches.ts                             |  60 ++-
 src/web/app/(admin)/me-nau/page.tsx                |   2 +
 .../components/features/batches/BatchFormCard.tsx  | 193 +++++-----
 .../features/batches/BatchFormFields.tsx           | 272 +++++++--------
 .../features/batches/BatchHistoryTable.tsx         |  13 +-
 src/web/components/features/batches/batch-utils.ts |   3 +-
 src/web/components/layout/sidebar-nav.ts           |  14 +
 src/web/hooks/use-batches.ts                       |  10 +
 tests/integration/orders.test.js                   |   6 +-
 tests/unit/batch.service.test.js                   | 147 ++++++++
 tests/unit/loi.test.js                             |  15 +-
 33 files changed, 2036 insertions(+), 550 deletions(-)
```
*(Ngoài ra các tệp mới `v1.7` chưa tracked trong `git status --short`: `docs/ke-hoach-v1.7-kho-nguyen-lieu-dinh-muc-cong-thuc.md`, `seed/004_ingredient_inventory_seed.js`, `src/api/db/migrations/010_v1_7_ingredient_inventory_recipes.{up,down}.sql`, `src/api/repositories/{ingredient,recipe}.repository.js`, `src/api/routes/{ingredient,recipe}.route.js`, `src/api/services/{ingredient,recipe}.service.js`, `src/web/api/{ingredients,recipes}.ts`, `src/web/app/(admin)/dinh-muc-cong-thuc/`, `src/web/app/(admin)/kho-nguyen-lieu/`, `src/web/components/features/batches/{BatchSnapshotDetail,RecipePreviewTable}.tsx`, `src/web/components/features/ingredients/`, `src/web/components/features/recipes/`, `src/web/hooks/{use-batch-recipe-preview,use-ingredients,use-recipes}.ts`, `tests/unit/{ingredient.service,recipe.service,v1-7-ingredient-recipe}.test.js`, `tests/integration/{ingredients,recipes,batches-recipe,v1-7-checklist}.test.js`, `tests/e2e/v1-7-ingredient-recipe.spec.js`.)*

---

## 6. Kết luận & bước tiếp theo chờ Chủ dự án duyệt

- **Đạt toàn bộ cổng tự động (không có blocker mức Cao):**
  - `npm run lint`: exit 0.
  - `npm run typecheck`: exit 0.
  - `npm run build`: exit 0, **22/22 trang** (có `/kho-nguyen-lieu`, `/dinh-muc-cong-thuc`, `/me-nau`).
  - `npm test`: **51/51 file · 515/515 test xanh** (gồm Unit, Integration và bộ `v1-7-checklist.test.js` chạy trên PostgreSQL 16 thật).
  - `npx playwright test`: **47/47 E2E xanh** (bao gồm 4 kịch bản `v1-7-ingredient-recipe.spec.js` trên PostgreSQL 16 thật).
  - Kiểm tra giao diện thật 2 pha: `0` lỗi Console/Network trên màn hợp lệ, chặn RBAC đúng vai trò, giữ dữ liệu khi form lỗi, chống đúp Lưu chỉ `1` request, fallback `[APP-000]` + **Thử lại** khi mất backend.
- **Phát hiện chưa tự sửa (chờ Chủ dự án quyết định):**
  1. **[Trung bình — `UC-31`]:** Bổ sung `"INGREDIENT_RECEIPT"` vào enum bộ lọc `source_type` (`cashbook.route.js`, `openapi.js`, `cashbook.ts`) và nhãn tiếng Việt (`cashbook-utils.ts`).
  2. **[Thấp — Hiệu năng/UX]:** Tối ưu số lượng API calls khi reload `SCR-19` (`7`), `SCR-20` (`7–8`), `SCR-03` (`5`) về ngưỡng `1–3` nếu muốn siết chuẩn; rà lại biên ngày lọc `normalizeDateRange` trong `ingredient.service.js`.

Đề xuất bước tiếp theo: Chủ dự án xem xét sửa phát hiện mức Trung bình (và/hoặc mức Thấp), sau đó chạy `/soat-chat-luong` + `/kiem-truy-van` và xác nhận commit/push theo quy trình.
