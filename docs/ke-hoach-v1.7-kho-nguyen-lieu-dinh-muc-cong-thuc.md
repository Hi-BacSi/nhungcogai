# Kế hoạch — Kho nguyên liệu & Định mức công thức theo chi nhánh (v1.7)

> **Ngày lập:** 2026-12-24 · **Trạng thái:** Chờ phê duyệt (chưa sửa bất kỳ tệp nào) · **Phân loại:** **Mức 3 — Thêm phân hệ / Thay đổi lớn xuyên phân hệ**

---

## 1. Yêu cầu tóm tắt

- Nhập kho nguyên liệu đầu vào theo từng chi nhánh (ví dụ: đường, muối, sữa đặc, sữa tươi, hũ đựng, nếp cẩm).
- Khai báo định mức tiêu hao cho 1 mẻ nấu (ví dụ 63 hũ tốn: 63 hũ đựng, 2 hộp sữa tươi, 2 hộp sữa đặc, 0,5kg nếp cẩm…) để tự động trừ tồn kho nguyên liệu và tính giá vốn mẻ nấu ở `UC-04` (`SCR-03`).

---

## 2. Bộ quyết định nghiệp vụ đã chốt

| Câu hỏi | Lựa chọn | Quy tắc áp dụng |
|---|---|---|
| 1. Đơn giá xuất nguyên liệu | **1B** | Xuất theo **đúng lô nhập** (FIFO từng phiếu nhập). Mỗi phiếu nhập lưu số lượng còn lại và đơn giá nhập; xuất lô cũ nhất trước, hết lô mới sang lô kế tiếp. |
| 2. Gia vị nhỏ khó cân đong | **2A** | Vẫn quản lý tồn kho theo đơn vị nhập (kg/bao/lọ), trừ theo định mức mỗi mẻ; cho phép **kiểm kê điều chỉnh** có lý do để khớp tồn thực tế. |
| 3. Ghi sổ quỹ khi nhập kho | **3A** | Ghi giảm quỹ **1 lần lúc nhập kho** nếu nguồn tiền là `BRANCH_FUND`; khi lưu mẻ nấu từ kho **không ghi lại** dòng chi quỹ, chỉ tính giá vốn mẻ cho `UC-32`. |
| 4. Phân quyền | **4A** | `ADMIN` toàn quyền + tạo/sửa định mức; `BRANCH_OPS` đúng 1 chi nhánh: nhập kho, kiểm kê, xem tồn, áp định mức khi nấu; `ACCOUNTANT` đúng 1 chi nhánh: chỉ xem/đối soát; `SALE_CSKH`, `SHIPPER`: chặn `AUTH-002`. |
| 5. Sửa định mức | **5A** | Sửa trực tiếp định mức đang dùng; mẻ đã lưu giữ snapshot nguyên liệu; mẻ mới áp định mức mới. |
| 6. Mẻ khác chuẩn 63 hũ | **6A** | Tự nhân tỷ lệ `số hộp thực tế / standard_output_quantity` cho mọi nguyên liệu; hiển thị bảng lượng đề xuất cho phép sửa trước khi lưu. |
| 7. Tồn nguyên liệu không đủ | **7A** | Chặn lưu mẻ, báo thiếu từng nguyên liệu (kèm tồn khả dụng), không trừ kho, không tạo lô thành phẩm. |
| 8. Lô/hạn dùng & kiểm kê | **8A** | Lưu lô theo **phiếu nhập** để tính giá FIFO, **không quản lý hạn sử dụng nguyên liệu**; tồn hiển thị theo `(chi nhánh, nguyên liệu)`; cho phép kiểm kê điều chỉnh có lý do. |

**Diễn giải thống nhất 1B + 8A:** có lưu từng phiếu nhập như một lớp lô để tính giá xuất FIFO (`received_date ASC, created_at ASC, id ASC`), nhưng **không** có trường hạn dùng nguyên liệu và không dùng FEFO. Tồn kho của chi nhánh + nguyên liệu bằng tổng `remaining_quantity` của các lô nhập.

---

## 3. Phân loại mức độ thay đổi

**Mức 3 — Thêm phân hệ / Thay đổi lớn xuyên phân hệ.**

Lý do:
- Thêm bảng/schema và Migration `010` mới.
- Luồng dữ liệu xuyên phân hệ: Kho nguyên liệu & Định mức → `UC-04` (`SCR-03`) → `UC-31` (sổ quỹ) → `UC-32` (lãi lỗ).
- Thêm màn hình, API, ma trận phân quyền theo chi nhánh và log kiểm toán.
- **Không phải Mức 4:** vẫn dùng PostgreSQL 16, Express, Next.js, `INTEGER VND`, không thêm Queue/Cache; không cần ADR mới và không sửa `ADR-001`, `ADR-002`.

---

## 4. Thiết kế dữ liệu — Migration `010_v1_7_ingredient_inventory_recipes`

**Nguyên tắc tương thích ngược:** không sửa `001`–`009`; chỉ bổ sung bảng/cột có mặc định hoặc mở rộng `CHECK` theo chiều bao trên tập cũ. Mã nguồn `v1.6.1` vẫn chạy được trên schema mới.

### 4.1. Bảng mới (6 bảng)

| Bảng | Vai trò | Cột chính |
|---|---|---|
| `ingredients` | Danh mục nguyên liệu | `id`, `code`, `name`, `unit`, `is_active`, 4 cột kiểm toán; unique active theo `code` và `LOWER(name)` |
| `ingredient_receipts` | Phiếu nhập = lô nhập FIFO | `branch_id`, `ingredient_id`, `receipt_code`, `received_date`, `quantity_received NUMERIC(12,3)`, `remaining_quantity NUMERIC(12,3)`, `unit_cost_vnd INTEGER`, `total_cost_vnd INTEGER`, `funding_source`, `payment_channel`, `note`, `created_by_user_id`; CHECK `0 <= remaining <= received`; index FIFO `(branch_id, ingredient_id, received_date ASC, created_at ASC, id ASC) WHERE remaining_quantity > 0 AND deleted_at IS NULL` |
| `ingredient_stock_movements` | Sổ xuất/nhập/điều chỉnh (append-only) | `branch_id`, `ingredient_id`, `ingredient_receipt_id`, `production_batch_id`, `movement_type` (`RECEIPT`/`ISSUE_BATCH`/`ADJUSTMENT`), `quantity_delta NUMERIC(12,3) <> 0`, `unit_cost_vnd`, `total_value_vnd`, `reason_code`, `note`, `occurred_at`, `created_by_user_id`; CHECK `deleted_at IS NULL`; unique chống ghi trùng xuất theo `(production_batch_id, ingredient_receipt_id, movement_type)` |
| `product_recipes` | Định mức theo chi nhánh + sản phẩm | `branch_id`, `product_id`, `name`, `standard_output_quantity INTEGER > 0` (mặc định 63), `is_active`, `created_by_user_id`; unique active `(branch_id, product_id)` |
| `recipe_items` | Dòng nguyên liệu định mức | `recipe_id`, `ingredient_id`, `quantity_per_batch NUMERIC(12,3) > 0`; unique active `(recipe_id, ingredient_id)` |
| `production_batch_ingredients` | Snapshot nguyên liệu/lô đã xuất của mẻ (append-only) | `production_batch_id`, `ingredient_id`, `ingredient_receipt_id`, `recipe_id` nullable, `quantity_used NUMERIC(12,3)`, `unit_cost_vnd INTEGER`, `total_cost_vnd INTEGER`; unique active `(production_batch_id, ingredient_receipt_id)` |

Không cần bảng cache tồn riêng: tổng tồn = `SUM(remaining_quantity)` theo chi nhánh + nguyên liệu; khi trừ kho khóa các dòng lô bằng `SELECT ... FOR UPDATE`.

### 4.2. Bảng cũ cập nhật thuần bổ sung

- `production_batches`:
  - thêm `recipe_id BIGINT NULL` (FK `product_recipes`),
  - thêm `ingredient_cost_source TEXT NOT NULL DEFAULT 'MANUAL' CHECK IN ('MANUAL','RECIPE')`,
  - mở rộng `ck_production_batches_funding_source` thêm `'INGREDIENT_STOCK'`,
  - mẻ cũ giữ `MANUAL`, `BRANCH_FUND`/`EXTERNAL_OUT_OF_POCKET` như hiện tại; mẻ recipe dùng `RECIPE` + `INGREDIENT_STOCK`, tính `ingredient_cost_vnd` và `unit_actual_cost_vnd` từ tổng các dòng `production_batch_ingredients` để `UC-32` giữ nguyên công thức giá vốn.
- `cashbook_entries`: mở rộng `ck_cashbook_entries_source_type` thêm `'INGREDIENT_RECEIPT'`.
- `audit_logs`: mở rộng `ck_audit_logs_action_type` thêm:
  - `INGREDIENT_CREATED`, `INGREDIENT_RECEIPT_RECORDED`, `INGREDIENT_STOCK_ADJUSTED`, `RECIPE_CREATED`, `RECIPE_UPDATED`.
- `010_...down.sql`: khôi phục CHECK cũ và DROP bảng theo thứ tự ngược.

**Quy ước số liệu:** tiền vẫn `INTEGER VND` theo ADR 001; số lượng nguyên liệu dùng `NUMERIC(12,3)` (không phải tiền tệ), đơn giá nhập lưu `INTEGER VND/đơn vị`; thành tiền dòng tính làm tròn về `INTEGER`, tổng giá vốn mẻ = tổng thành tiền các dòng.

### 4.3. Seed mẫu

- Danh mục: đường, muối, sữa đặc, sữa tươi, hũ đựng, nếp cẩm.
- Định mức mẫu cho Sài Gòn / Sữa chua nếp cẩm, chuẩn 63 hũ: 63 hũ đựng, 2 hộp sữa tươi, 2 hộp sữa đặc, 0,5 kg nếp cẩm, đường/muối theo định lượng chờ xác nhận khi làm seed.

---

## 5. Quy tắc xử lý nghiệp vụ

### 5.1. Nhập kho nguyên liệu
- `BRANCH_OPS` chỉ nhập cho chi nhánh được gán; `ADMIN` chọn được mọi chi nhánh đang hoạt động.
- Lưu phiếu nhập + tăng `remaining_quantity` của lô mới.
- Nếu `funding_source = 'BRANCH_FUND'`: ghi 1 dòng `cashbook_entries` `OUT`, `source_type = 'INGREDIENT_RECEIPT'`, `source_id = receipt.id`; nếu `EXTERNAL_OUT_OF_POCKET`: không ghi quỹ.
- Ghi `ingredient_stock_movements` loại `RECEIPT` và `audit_logs.INGREDIENT_RECEIPT_RECORDED`.

### 5.2. Định mức & lưu mẻ nấu tại `UC-04` (`SCR-03`)
- Chọn nguồn chi phí: `Nhập tay` (luồng hiện tại, `MANUAL`) hoặc `Theo định mức kho` (`RECIPE`).
- Khi theo định mức:
  1. Lấy định mức active theo `(branch_id, product_id)`.
  2. Tính hệ số `actual_boxes / standard_output_quantity`; đề xuất lượng từng nguyên liệu, cho phép người dùng sửa.
  3. Kiểm tra tổng tồn từng nguyên liệu; thiếu bất kỳ nguyên liệu nào → chặn toàn bộ, trả `BIZ-024` kèm chi tiết.
  4. Trong 1 transaction: khóa các lô theo FIFO `FOR UPDATE`, trừ dần từ lô cũ nhất sang lô mới; ghi `production_batch_ingredients` theo từng lô và `ingredient_stock_movements` `ISSUE_BATCH`.
  5. Cộng thành tiền các dòng để ghi `production_batches.ingredient_cost_vnd`, `unit_actual_cost_vnd`; lưu `recipe_id`, `ingredient_cost_source = 'RECIPE'`, `funding_source = 'INGREDIENT_STOCK'`; **không ghi `cashbook_entries`** (tránh trùng với lúc nhập kho).
- Nếu chi nhánh chưa có định mức active: chỉ dùng được `MANUAL` hoặc báo thiếu định mức `BIZ-026`.

### 5.3. Kiểm kê điều chỉnh nguyên liệu
- Màn hình kho hiển thị tồn tổng và các lô FIFO còn lại.
- Người dùng nhập số lượng thực tế + lý do bắt buộc.
- Giảm tồn: trừ từ lô cũ nhất trước (hoặc chọn lô cụ thể nếu cần); tăng tồn: tạo lô điều chỉnh với đơn giá nhập tay bắt buộc.
- Ghi `ingredient_stock_movements` `ADJUSTMENT` + `audit_logs.INGREDIENT_STOCK_ADJUSTED`.

### 5.4. Phân quyền và bảo mật
- `ADMIN`: toàn quyền mọi chi nhánh; tạo/sửa danh mục nguyên liệu, định mức, nhập kho, kiểm kê.
- `BRANCH_OPS`: đúng 1 chi nhánh được gán — nhập kho, kiểm kê, xem tồn/lô, áp định mức khi tạo mẻ; **không** sửa định mức.
- `ACCOUNTANT`: đúng 1 chi nhánh được gán — chỉ xem/đối soát tồn, phiếu nhập, giá vốn; không ghi.
- `SALE_CSKH`, `SHIPPER`: chặn hoàn toàn `403 AUTH-002` + `audit_logs.AUTH_DENIED`.
- Mọi kiểm tra quyền và giao dịch trừ kho đặt tại `src/api` + PostgreSQL.

---

## 6. API, màn hình và mã lỗi dự kiến

### 6.1. API mới/bổ sung

| Nhóm | Endpoint |
|---|---|
| Danh mục nguyên liệu | `GET/POST /api/ingredients`, `PATCH /api/ingredients/:id` |
| Nhập kho & tồn | `GET/POST /api/ingredient-receipts`, `GET /api/ingredient-stock`, `POST /api/ingredient-stock/adjustments` |
| Định mức | `GET/POST /api/recipes`, `GET/PATCH /api/recipes/:id` |
| Xem trước mẻ nấu | `POST /api/batches/recipe-preview` |
| `POST /api/batches` mở rộng | nhận `recipe_id?`, `ingredient_usage?`; trả kèm snapshot nguyên liệu/lô đã xuất |

### 6.2. Màn hình
- **`SCR-19` — Kho nguyên liệu** (`/kho-nguyen-lieu`): tồn theo chi nhánh, danh sách lô nhập FIFO, nhập kho, kiểm kê điều chỉnh, lịch sử xuất/nhập.
- **`SCR-20` — Định mức công thức** (`/dinh-muc-cong-thuc`): chọn chi nhánh + sản phẩm, nhập chuẩn 63 hũ và các dòng nguyên liệu; chỉ `ADMIN` được sửa.
- **`SCR-03` cập nhật**: thêm lựa chọn `Nhập tay` / `Theo định mức kho`, bảng nguyên liệu đề xuất theo tỷ lệ, cảnh báo thiếu tồn, hiển thị snapshot nguyên liệu + lô đã xuất ở chi tiết mẻ.

### 6.3. Mã lỗi mới dự kiến trong `bang-ma-loi.md`
- `BIZ-024` (`409`): không đủ tồn kho nguyên liệu (kèm tên nguyên liệu thiếu, tồn khả dụng, số cần).
- `BIZ-025` (`409`): trùng mã/tên nguyên liệu hoặc trùng mã phiếu nhập/định mức.
- `BIZ-026` (`422`): định mức không hợp lệ hoặc chưa có định mức cho chi nhánh/sản phẩm.
- `BIZ-027` (`409`): lô nhập đã hết/không đủ để điều chỉnh hoặc trừ kho.
- Tái sử dụng `VAL-003` cho số lượng ≤ 0, `VAL-004` cho ngày nhập trong tương lai, `BIZ-010` cho thiếu lý do điều chỉnh.

---

## 7. Tài liệu cần cập nhật (nối tiếp, không phá phần cũ)

1. `docs/usecase/bien-ban-phong-van.md`: thêm mục chốt 8 quyết định (1B, 2A, 3A, 4A, 5A, 6A, 7A, 8A).
2. `docs/yeu-cau.md`, `docs/usecase/nghiep-vu.md`.
3. `docs/PRD.md`, `docs/usecase/pham-vi.md`, `docs/usecase/use-case.md`:
   - thêm `UC-38` (Nhập kho & tồn kho nguyên liệu) và `UC-39` (Định mức công thức theo chi nhánh);
   - cập nhật `UC-04` (tùy chọn `Theo định mức kho`), `UC-31` (nguồn chi `INGREDIENT_RECEIPT`), `UC-32` (giá vốn mẻ từ snapshot nguyên liệu, không cộng trùng chi quỹ);
   - cập nhật `so-do-use-case.puml`.
4. `docs/man-hinh.md`: cập nhật `SCR-03`, thêm `SCR-19`, `SCR-20`, sitemap, ma trận menu.
5. `docs/phan-quyen.md`: ma trận quyền theo chi nhánh cho 3 màn hình và API mới.
6. `docs/api.md`: hợp đồng API mới và thay đổi `POST /api/batches`.
7. `docs/database/so-do.md`: thêm 6 bảng, cập nhật ERD, danh sách index, lịch sử thay đổi, kế hoạch Migration `010`.
8. `docs/database/truy-van.md`, `docs/bang-ma-loi.md`, `docs/kien-truc.md` nếu có thay đổi luồng dữ liệu.
9. Không sửa `ADR-001`, `ADR-002`.

---

## 8. Lộ trình thực hiện từng bước nhỏ

| Bước | Nội dung | Tệp chính | Cách kiểm chứng |
|---|---|---|---|
| 1 | Chốt biên bản nghiệp vụ 8 quyết định | `docs/usecase/bien-ban-phong-van.md` | Đối chiếu đúng 1B, 2A, 3A, 4A–8A |
| 2 | Cập nhật hồ sơ, PRD, phạm vi, use case | `yeu-cau.md`, `nghiep-vu.md`, `PRD.md`, `pham-vi.md`, `use-case.md`, `so-do-use-case.puml` | Rà chéo UC ↔ vai trò ↔ màn hình |
| 3 | Cập nhật thiết kế màn hình, quyền, API, DB, mã lỗi | `man-hinh.md`, `phan-quyen.md`, `api.md`, `so-do.md`, `bang-ma-loi.md` | Không còn mâu thuẫn quyền/FIFO/sổ quỹ |
| 4 | Tạo Migration `010` + seed danh mục/định mức mẫu | `src/api/db/migrations/010_v1_7_ingredient_inventory_recipes.{up,down}.sql`, `seed/` | Chạy `up → down → up` trên PostgreSQL 16 local; đếm bảng/index/CHECK |
| 5 | Backend kho nguyên liệu & định mức | `routes/services/repositories` mới; test unit + integration | `npm test` phần mới xanh, kiểm tra `AUTH-002`, log kiểm toán |
| 6 | Tích hợp `UC-04` theo định mức FIFO + sổ quỹ không trùng | service batch hiện có; test transaction thiếu tồn, nhiều lô, tỷ lệ 64/63 | Test chứng minh không ghi trùng `cashbook_entries`, trừ đúng lô cũ trước |
| 7 | Frontend 3 màn hình | `src/web/app/(...)/kho-nguyen-lieu`, `dinh-muc-cong-thuc`, cập nhật `me-nau` | Đủ 4 UI states, mobile-first, kiểm tra quyền ẩn/hiện |
| 8 | Kiểm chứng toàn bộ & đóng mốc xanh | Cập nhật `AGENTS.md` Mục 6, nhật ký phiên | `npm run lint`, `typecheck`, `build`, `npm test`, `npx playwright test`; soát diff trước khi commit |

---

## 9. Điểm lưu ý trước khi triển khai

- **Không tự chạy migration trên Staging/Production**; chỉ tạo file và kiểm chứng trên PostgreSQL local.
- **Không sửa migration `001`–`009`**; mọi thay đổi nằm trong `010` mới.
- **Không ghi trùng chi phí:** phiếu nhập `BRANCH_FUND` là nơi duy nhất ghi quỹ cho nguyên liệu mua từ kho; mẻ nấu `RECIPE` không ghi `cashbook_entries`.
- **FIFO theo lô nhập nhưng không có hạn dùng:** lô được chọn theo `received_date ASC, created_at ASC, id ASC`.
- **Mẻ nấu `MANUAL` giữ nguyên hành vi cũ** để tương thích ngược và cho chi nhánh chưa khai báo định mức.
- Còn chờ xác nhận khi làm seed: định lượng đường/muối cụ thể cho mẻ 63 hũ.
