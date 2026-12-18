# Rà soát dữ liệu seed BẢN ĐẦU & đề xuất bổ sung `seed/003_full_mvp_seed.js`

| | |
|---|---|
| **Ngày rà soát** | 2026-12-18 |
| **Nhánh Git** | `feat/uc09-orders` |
| **Tệp được rà** | [seed/001_auth_seed.js](../seed/001_auth_seed.js), [seed/002_orders_seed.js](../seed/002_orders_seed.js) |
| **Đối chiếu với** | [so-do.md](database/so-do.md) · [pham-vi.md](usecase/pham-vi.md) (BẢN ĐẦU) · [phan-quyen.md](phan-quyen.md) |
| **Trạng thái** | Chỉ báo cáo — **chưa sửa tệp, chưa chạy lệnh DB**, chờ Chủ dự án duyệt |

---

## 1. Hiện trạng 16 bảng cốt lõi của BẢN ĐẦU

| # | Bảng | Hiện trạng | Khoảng trống đối với `UC-02`, `UC-04`, `UC-06`, `UC-14`, `UC-16`, `UC-32` |
|---|---|---|---|
| 1 | `branches` | 2 dòng (`SG`, `BL`) | Đủ |
| 2 | `roles` | 5 dòng | Đủ |
| 3 | `users` | 8 dòng | Thiếu 1 tài khoản **không phải ADMIN** kiêm đúng `SALE_CSKH + BRANCH_OPS` tại `SG` (để test quyền kép POS `SCR-10` thật, không bị bypass bởi ADMIN) và 1 tài khoản phạm vi `BL` (test chặn chéo chi nhánh SG ↔ BL) |
| 4 | `user_branch_roles` | 9 dòng | Tương ứng thiếu 2 phân quyền của mục trên |
| 5 | `user_sessions` | **Trống (0 dòng)** | **Hợp lý** — sinh động khi đăng nhập (`POST /api/auth/login`), không nên seed token tĩnh |
| 6 | `audit_logs` | **Trống (0 dòng)** | Thiếu bản ghi mẫu (`FREESHIP_OVERRIDDEN`, `INVENTORY_ALLOCATED`, `PRODUCT_PRICE_CHANGED`) để đối chiếu log nền `UC-34` |
| 7 | `products` | 1 dòng (`ACTIVE`, `is_loyalty_eligible=true`) | Thiếu cho `UC-02`: chưa có sản phẩm thứ 2 (`is_loyalty_eligible=false`), chưa có sản phẩm `DISCONTINUED` (Ngưng bán) |
| 8 | `product_combos` | 3 dòng (`is_active=true`) | Thiếu cho `UC-02`: chưa có combo `is_active=false` (tạm ẩn) |
| 9 | `production_batches` | 3 dòng (`BRANCH_FUND`, còn tồn) | Thiếu cho `UC-04`/`UC-06`/`UC-32`: chưa có lô đã hết (`remaining_quantity=0`), chưa có lô `funding_source='FOUNDER_ADVANCE'`, chưa có lô tháng này gắn với đơn `COMPLETED` |
| 10 | `customers` | 4 dòng (tên ngắn 7–9 ký tự) | Thiếu khách có tên & địa chỉ rất dài (test tràn dòng UI) |
| 11 | `orders` | 6 dòng (`COMPLETED`×2, `WAITING_PREP`, `WAITING_NEXT_BATCH`, `READY_FOR_DELIVERY`, `CANCELLED`) | Thiếu cho `UC-14`/`UC-16`/`UC-32`: chưa có đơn `PREPARING`, `DELIVERING`, `DELIVERY_FAILED`; chưa có đơn `COMPLETED + PAID` **trong tháng hiện tại** (nên `UC-32` mặc định đầu tháng → hôm nay sẽ ra `0 đ`); chưa có đơn khách **vãng lai** (`SELF_PICKUP`, `customer_id=NULL`) |
| 12 | `order_items` | 6 dòng (1 dòng/đơn) | Thiếu đơn nhiều dòng hàng (combo + lẻ) và dòng có `loyalty_bonus_quantity=2` (đơn thứ 5 đã đổi thưởng) |
| 13 | `order_status_histories` | 6 dòng (1 bước/đơn) | Thiếu chuỗi lịch sử nhiều bước (`WAITING_PREP → PREPARING → READY_FOR_DELIVERY → DELIVERING`) cho `SCR-07` |
| 14 | `batch_allocations` | 1 dòng (`OUTBOUND`) | Thiếu `OUTBOUND` cho đơn `COMPLETED` (để `UC-32` có giá vốn thực tế) và thiếu `RETURN_RESTOCK` (hoàn kho `UC-14`) |
| 15 | `order_payments` | 2 dòng (2025 & tháng trước) | Thiếu chứng từ thu tiền **trong tháng hiện tại** cho `UC-32` |
| 16 | `customer_loyalty_ledgers` | 1 dòng (`EARN +1`) | Thiếu cặp `EARN (+1)` + `REDEEM (-5)` của đơn thứ 5 (`UC-16`) |

---

## 2. Kiểm tra tên rất dài (tràn dòng UI) và CCCD có số `0` đứng đầu

- **Tên khách / tên sản phẩm rất dài:** **Chưa có.** Hiện tên sản phẩm dài nhất là `"Sữa chua nếp cẩm"` (16 ký tự), tên khách dài nhất là `"Chị Hương"` (9 ký tự), tên nhân sự dài nhất là `"Nguyễn Minh Anh"` (15 ký tự).
- **CCCD có số `0` đứng đầu (`0790...`):** **Không có cột CCCD trong sơ đồ CSDL** ([so-do.md](database/so-do.md), migration `001` & `002`) — hệ thống không thu thập CCCD theo nguyên tắc tối thiểu hóa PII (NĐ 13/2023). Không nên thêm cột CCCD trái sơ đồ. Riêng **SĐT có số `0` đứng đầu** (`090...`) đã được lưu dạng `TEXT` kèm ràng buộc `^0[0-9]{9}$` trên cả `users`, `customers`, `orders`.

---

## 3. Đề xuất bổ sung: `seed/003_full_mvp_seed.js`

Giữ nguyên `seed/001_auth_seed.js` và `seed/002_orders_seed.js`, bổ sung tệp **`seed/003_full_mvp_seed.js`** (chạy sau `001` → `002`, idempotent 100% theo natural key `username` / `LOWER(name)` / `batch_code` / `phone` / `order_code` + kiểm tra tồn tại trước khi chèn bảng append-only):

1. **Tài khoản bổ sung (`users` + `user_branch_roles`):**
   - `pos.sg@nhungcogai.local` (*Trương Quỳnh Như*, `0901000009`): kiêm đúng `SALE_CSKH` + `BRANCH_OPS` tại `SG` (không có `ADMIN`) để test quyền kép `SCR-10`.
   - `sale.bl@nhungcogai.local` (*Lâm Hoàng Nam*, `0901000010`): `SALE_CSKH` chi nhánh `BL` để test chặn truy cập chéo chi nhánh SG ↔ BL.
2. **Sản phẩm & Combo bổ sung (`UC-02` + test tràn dòng UI):**
   - Sản phẩm tên dài (`ACTIVE`, `is_loyalty_eligible = false`): *"Sữa chua nếp cẩm vị lá dứa hạt chia mật ong rừng Tây Nguyên phiên bản hộp lớn đặc biệt"* (giá bán `12.000 đ`, giá vốn `6.000 đ`) kèm 1 combo đang mở và 1 combo tạm ẩn (`is_active = false`).
   - Sản phẩm ngưng bán (`DISCONTINUED`): *"Sữa chua nếp cẩm vị dâu tằm Đà Lạt (ngưng mùa)"*.
3. **Lô FEFO bổ sung (`UC-04`, `UC-06`, `UC-32`):**
   - 1 lô `FOUNDER_ADVANCE` mới nấu trong tháng hiện tại (dùng cho đơn hoàn tất trong tháng).
   - 1 lô đã bán hết (`remaining_quantity = 0`) để test màn tồn kho `UC-06`.
4. **Khách hàng tên & địa chỉ rất dài (test tràn dòng UI):**
   - *Nguyễn Thị Phương Thảo Quỳnh Anh — Văn phòng Công ty TNHH Thương mại Dịch vụ Thực phẩm Sạch Sài Gòn* (`0907888999`, địa chỉ dài 3 tầng, `loyalty_stamp_count = 0`).
5. **Đơn hàng phủ đủ trạng thái còn thiếu (`UC-14`, `UC-16`, `UC-32`):**
   - 1 đơn `PREPARING` (có `assigned_picker_user_id`, chưa xuất FEFO) → test `allocate-fefo` & chống `claim-prep` trùng.
   - 1 đơn `DELIVERING` (đã xuất FEFO `OUTBOUND`, có `assigned_shipper_user_id`, chưa thu tiền) → test `UC-16` thu tiền, `fail-delivery`, khóa sửa `BIZ-007`.
   - 1 đơn `DELIVERY_FAILED` (đã xuất FEFO `OUTBOUND`, có lịch sử nhiều bước) → test `POST /api/orders/:id/restock`.
   - 1 đơn `COMPLETED` + `PAID` **trong tháng hiện tại** của khách tên dài, gồm 2 dòng hàng + `loyalty_bonus_quantity = 2` + `batch_allocations (OUTBOUND)` + `order_payments` + cặp `customer_loyalty_ledgers (EARN +1, REDEEM -5)` → để `UC-32` mở mặc định tháng này có ngay doanh thu & giá vốn thật (gồm cả hộp tặng).
   - 1 đơn bán tại quầy **khách vãng lai** (`SELF_PICKUP`, `customer_id = NULL`, `COMPLETED`, `PAID`, `OUTBOUND`, `CASH`) trong tháng hiện tại.
   - 1 đơn `CANCELLED` có dòng `RETURN_RESTOCK` trong `batch_allocations`.
   - 2 dòng `audit_logs` mẫu (`INVENTORY_ALLOCATED`, `FREESHIP_OVERRIDDEN`) chèn có kiểm tra trùng theo `(action_type, entity_type, entity_id, reason)`.

---

## 4. Điều kiện nghiệm thu đề xuất này

- Chạy `001 → 002 → 003` **hai lần liên tiếp** trên container PostgreSQL 16 cục bộ tạm (`127.0.0.1`, không chạm staging).
- Lần 1 và lần 2 phải cho cùng số dòng ở **cả 16 bảng** (không nhân đôi bảng append-only), kèm bảng đếm trước/sau để đối chiếu.
- `npm run lint` · `npm run typecheck` · `npm test` · `npm run build` vẫn xanh sau khi thêm tệp seed (seed không nằm trong đường dẫn build, nhưng chạy lại để chắc chắn).
