# Danh sách nợ

> Ba loại nợ: **kỹ thuật** (code/thiết kế chưa tốt), **nghiệp vụ** (hiểu chưa
> đủ), **câu hỏi mở** (chưa có câu trả lời). Mỗi mục phải có người chịu trách
> nhiệm và điều kiện đóng.

> **Nguồn:** toàn bộ use case không nằm ở BẢN ĐẦU, chuyển từ
> [pham-vi.md](pham-vi.md) — phân nhóm **Must / Should-Could / Won't** đã duyệt
> ngày **2026-12-12**.
> **Thứ tự ưu tiên:** số nhỏ làm trước; đề xuất thứ tự làm ngay sau Bản đầu đã ghi
> kèm ở mục *Phụ thuộc*.

---

## 1. Use Case dời sang BẢN SAU & KHÔNG LÀM (theo thứ tự ưu tiên)

### 1.1 BẢN SAU — Should còn lại (6 UC, ưu tiên 1–6)

> **Ghi chú (2026-12-21):** 4 UC `UC-07`, `UC-29`, `UC-30`, `UC-31` đã chuyển sang **Phạm vi v1.1** tại [pham-vi.md](pham-vi.md) (triển khai cuốn chiếu `UC-07 → UC-31 → UC-29 → UC-30` và cập nhật `UC-32` để đóng `TD-002`).

| Thứ tự ưu tiên | Mã | Tên Use Case | Nhóm | Lý do | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| 1 | `UC-19` | Đăng ký gói tháng cho khách | Bản sau — Should | Luồng bán định kỳ 4 tuần thu trước 1 cục tách biệt với đơn lẻ; tách sang Bản sau để giữ Bản đầu gọn ≤ 8 UC và tập trung xử lý đơn lẻ đang chiếm đa số. | `UC-02`, `UC-09` (đã có ở Bản đầu) | Mở — Bản sau |
| 2 | `UC-21` | Tra cứu tiến độ và thêm hộp lẻ cho gói tháng | Bản sau — Should | Phụ thuộc trực tiếp `UC-19` để theo dõi 4/4 tuần giao và tính tiền lẻ mua thêm lúc giao, nên triển khai trọn cụm gói tháng. | `UC-19` | Mở — Bản sau |
| 3 | `UC-22` | Dời lịch giao sang kỳ kế tiếp | Bản sau — Should | Xử lý ngoại lệ dời lịch +7 ngày thay giấy note tay trên gói tháng; phụ thuộc `UC-19` nên đi cùng cụm gói tháng. | `UC-19`, `UC-21` | Mở — Bản sau |
| 4 | `UC-24` | Nhắc lịch giao và gia hạn gói tháng | Bản sau — Should | Trị điểm đau tự note giấy lịch giao tuần và nhắc gia hạn trước tuần 4; phụ thuộc `UC-19` và cần tác vụ quét định kỳ. | `UC-19`, `UC-22` | Mở — Bản sau |
| 5 | `UC-25` | Nhắc gọi khách hàng mua lại | Bản sau — Should | Trị điểm đau quên mốc chăm sóc 3 nhịp (4–5 / 7 / 2–3 ngày) phân tán theo từng founder; là tối ưu doanh thu quay lại nên làm sau khi có lịch sử đơn hoàn tất ổn định. | `UC-14`, `UC-16` (đã có ở Bản đầu) | Mở — Bản sau |
| 6 | `UC-26` | Cập nhật kết quả chăm sóc khách hàng | Bản sau — Should | Đi cặp với `UC-25` để đóng nhắc việc (tránh gọi trùng) và tạm dừng nhắc khách chê `chua quá`/`ngọt quá`, không ảnh hưởng vòng bán hàng cốt lõi. | `UC-25` | Mở — Bản sau |

### 1.2 BẢN SAU — Could (ưu tiên 11–16)

| Thứ tự ưu tiên | Mã | Tên Use Case | Nhóm | Lý do | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| 11 | `UC-08` | Cảnh báo lô hàng sắp hoặc đã quá hạn | Bản sau — Could | Bản đầu `UC-06` đã xếp FEFO và chặn bán lô quá hạn 9 ngày trên màn hình tồn kho; tác vụ quét cảnh báo đầu ngày là lớp tiện ích bổ sung. | `UC-06`, `UC-07` | Mở — Bản sau |
| 12 | `UC-23` | Bảo lưu và kích hoạt lại gói tháng | Bản sau — Could | Ngoại lệ ít gặp hơn của gói tháng (khách dừng giữa chừng rồi quay lại); triển khai sau khi luồng gói tháng chuẩn đã chạy. | `UC-19`, `UC-22` | Mở — Bản sau |
| 13 | `UC-12` | Áp dụng và duyệt giảm giá ngoại lệ cho người quen | Bản sau — Could | Chỉ phát sinh "đôi lúc bạn của founder thì tự giảm một ít", không chặn vòng đơn hàng chuẩn; bổ sung để minh bạch số tiền giảm khi chia lợi nhuận. | `UC-09`, `UC-32`, `UC-34` | Mở — Bản sau |
| 14 | `UC-34` | Xem nhật ký thao tác nhạy cảm | Bản sau — Could | Phục vụ 5 founder đối chiếu chéo khi chia lợi nhuận; Bản đầu nhóm nhỏ thân quen chưa cần màn hình tra cứu (vẫn ghi log nền ở tầng dữ liệu). | Ghi log nền từ `UC-01`, `UC-02` | Mở — Bản sau |
| 15 | `UC-33` | Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ | Bản sau — Could | Hiện chỉ 5 founder tự vận hành (đã seed tài khoản) và chưa tuyển nhân sự ngoài; chỉ cần giao diện quản trị khi bắt đầu thuê thêm người. | `UC-01` (đã có ở Bản đầu) | Mở — Bản sau |
| 16 | `UC-03` | Cập nhật thông tin và trạng thái hoạt động chi nhánh | Bản sau — Could | Chỉ Sài Gòn đang chạy, Bảo Lộc chưa khai trương (seed sẵn trạng thái); chỉ cần màn hình bật/tắt chi nhánh khi Bảo Lộc chuẩn bị khai trương. | `UC-33` (gán nhân sự chi nhánh) | Mở — Bản sau |

### 1.3 KHÔNG LÀM — Won't (ưu tiên 17)

| Thứ tự ưu tiên | Mã | Tên Use Case | Nhóm | Lý do | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| 17 | `UC-18` | Điều phối giao qua đơn vị vận chuyển ngoài | Không làm — Won't | Hiện 100% đơn giao bằng xe máy nội bộ hoặc khách ghé lấy, chưa chọn đối tác vận chuyển ngoài ("vài tháng tới") và chưa từng phát sinh COD/bom hàng/vỡ hàng bên thứ 3 — làm sớm sẽ thừa và dễ sai spec. | `UC-14`, `UC-09` (đã có ở Bản đầu) | Không làm — Chờ điều kiện |

> **Điều kiện xem lại `UC-18`:** chốt được đối tác vận chuyển ngoài và có đơn thật
> giao qua bên thứ 3 (hoặc có đơn COD cần thu hộ) → mở lại thành Bản sau, cập nhật
> [use-case.md](use-case.md) và [pham-vi.md](pham-vi.md) trước khi code.

---

## 2. Nợ kỹ thuật

| Mã | Mô tả | Ảnh hưởng nếu để lâu | Điều kiện đóng | Trạng thái |
|---|---|---|---|---|
| TD-001 | Nhật ký thao tác nhạy cảm (`UC-34`) chưa có màn hình xem ở Bản đầu | Không có chỗ đối chiếu "ai sửa gì" khi chia lợi nhuận; nếu không ghi log ngay từ Bản đầu thì dữ liệu cũ mất vĩnh viễn | Ghi log nền cho các thao tác nhạy cảm ở Bản đầu (`UC-02`, `UC-09`) + màn hình xem khi làm `UC-34` | Mở |
| TD-002 | Báo cáo lãi lỗ (`UC-32`) Bản đầu chưa có hao hụt/chi phí vận hành/marketing | Số lãi ròng tạm tính cao hơn thực tế | Có `UC-07`, `UC-29`, `UC-30` và bỏ giá trị mặc định `0` trong công thức | Đang làm (đợt v1.1 — đóng khi hoàn tất `UC-07`, `UC-29`, `UC-30` và cập nhật công thức `UC-32`) |
| TD-003 | POS gọn `SCR-10` chưa có **in hóa đơn bill nhiệt** và **quản lý mở/đóng ca két tiền** (đã chốt hoãn ở v1.0 ngày 2026-12-14). Cũng chưa có quét mã vạch, chiết khấu tay, tính tiền thối | Không có chứng từ giấy cho khách; cuối ngày khó đối soát tiền mặt tại quầy với doanh thu hệ thống, dễ lệch khi có nhiều người trực quầy | Mở lại khi **lượng khách đến quầy tăng** (cần chứng từ) hoặc **thuê thu ngân ngoài** (đối soát nhiều người trực) — cập nhật `SCR-10` + [use-case.md](use-case.md) `UC-09`/`UC-16` trước khi code | Mở |
| TD-004 | `BatchFormCard.tsx` (`resetForm`) chưa xóa `pendingPayload` và chưa khôi phục `branchId` mặc định của `ADMIN` nếu người dùng đã chọn rỗng (`UC-04`) | Nếu mở hộp thoại E5 rồi bấm "Làm mới form", payload chờ vẫn còn trong state; ô chi nhánh của `ADMIN` có thể trống sau khi làm mới | Bổ sung `setPendingPayload(null)` và khôi phục chi nhánh `ACTIVE` đầu tiên cho `ADMIN` trong `resetForm` | Mở |
| TD-005 | `batch.repository.js` hàm `listBatches` dài ~75 dòng (vượt ngưỡng 60 dòng) do gộp dựng mệnh đề `WHERE` và 2 câu SQL (`UC-04`) | Khó đọc, khó kiểm thử riêng phần lọc; rủi ro khi thêm bộ lọc mới | Tách helper thuần `buildBatchWhereClause(...)` (~25 dòng) đưa `listBatches` xuống dưới 55 dòng | Mở |
| TD-006 | Mã trùng lặp giao diện/lỗi trên `UC-04`: `selectStyle` & khung `<label>+<select>` lặp giữa `BatchFormFields.tsx` và `BatchHistoryTable.tsx`; `mapBatchApiError` (`batch-utils.ts`) trùng logic `mapProductApiError` (`product-error.ts`) | Sửa một chỗ dễ quên chỗ kia, lệch style hoặc lệch cách map mã lỗi giữa các màn hình | Gom `Select` dùng chung trong `components/ui/` và gom `mapApiError` vào `src/web/lib/api-error.ts` ở đợt dọn nợ kỹ thuật | Mở |
| TD-007 | Mã dư & đồng bộ ô tìm kiếm `UC-06` (`SCR-04`): `use-inventory.ts` trả `scopeType` nhưng không nơi nào dùng (page tự tính `canPickBranch` từ `roleCodes`); `inventory-utils.ts` lặp lại `formatTodayVnYmd` & `addDaysToYmd` của `batch-utils.ts` và cả hai đều không được gọi; `InventoryFilterBar.tsx` không đồng bộ `draftQ` khi `filters.q` bị thay đổi từ bên ngoài (bấm `Tải lại` không áp dụng chữ vừa gõ) | Ba bản sao hàm ngày giờ dễ lệch logic khi sửa một chỗ; ô tìm kiếm có thể gửi từ khóa cũ, gây kết quả lọc khó hiểu | Xóa `scopeType` khỏi hook; xóa 2 hàm trùng trong `inventory-utils.ts` (hoặc tách `src/web/lib/date-vn.ts` dùng chung); thêm `useEffect` đồng bộ `draftQ` theo `filters.q` | Mở |
| TD-008 | Hàm > 60 dòng & lặp biểu thức SQL trên `UC-06`: `inventory.repository.js` `listInventoryBatches` 77 dòng và `buildStatusClause` chép biểu thức `AT TIME ZONE 'Asia/Ho_Chi_Minh'` 4 lần; `use-inventory.ts` `useInventory` 118 dòng; `InventoryFilterBar.tsx` 157 dòng; `InventoryBatchTable.tsx` 100 dòng; `InventorySummaryCards.tsx` 78 dòng; `ton-kho/page.tsx` `InventoryPage` 91 dòng (độ lồng sâu nhất 3 tầng — đạt ngưỡng) | Khó đọc/khó kiểm thử riêng phần lọc; sửa múi giờ phải sửa 4 chỗ dễ sót; `InventoryFilterBar` gộp 6 khối UI nên mọi thay đổi giao diện đều chạm một tệp lớn | Tách `buildSummaryQuery`/`buildCountQuery`/`buildListQuery` + hằng `DAY_DIFF_SQL` dùng chung; tách `InventoryStatusChips.tsx`, `InventoryBatchRow.tsx`, `KpiCard.tsx`; đưa `loadReferenceData` sang hook con `useInventoryReference` | Mở |
| TD-009 | UX khi đổi bộ lọc `SCR-04` (`UC-06`): `use-inventory.ts` đặt `loading = true` cho mọi lượt tải lại, nên bảng bị thay bằng khung xương và mất dữ liệu cũ trong lúc chờ API | Người dùng đổi chip trạng thái liên tiếp thấy bảng nhấp nháy/trống, khó so sánh trước–sau khi lọc | Giữ dữ liệu cũ khi `items.length > 0`, chỉ hiện `aria-busy` + làm mờ nhẹ; chỉ hiện khung xương ở lượt tải đầu tiên | Mở |
| TD-010 | Hàm > 60 dòng còn lại của `UC-14` (đã tách 3 điểm nặng nhất trong Phiên 7): `delivery.service.js` `allocateFefo` 134 dòng, `restock` 111, `planFefoAllocations` 88, `listDeliveries` 63, factory `createDeliveryService` 550; `delivery.route.js` `createDeliveryActionRouter` 100; `order.service.js` `getOrderDetail` 75. Thêm `delivery.repository.js` `updateOrderRow` trả `null` khi `patch` rỗng (service gọi `.id` trên kết quả → tiềm ẩn `TypeError` nếu sau này có patch rỗng) | Khó đọc, khó kiểm thử riêng từng nhánh; sửa một luật nghiệp vụ phải đọc cả khối lớn; rủi ro `TypeError` âm thầm khi mở rộng `updateOrderRow` | Tách `assertFefoPreconditions`/`persistAllocations`/`recordAllocateAudit`; `assertRestockable`/`assertBatchesNotExpired`/`buildRestockRows`; `registerPrepRoutes`/`registerDeliveryRoutes`; module `delivery-prep.service.js` + `delivery-ship.service.js`; đổi `updateOrderRow` ném `AppError("APP-000")` thay vì trả `null` | Mở |
| TD-011 | Frontend `UC-14` phình to: `OrderPrepSection.tsx` 390 dòng gánh 5 khối UI + 3 handler; `useEffect` chỉ reset `deliveryMethod` mà không reset `shipperId` khi `available_shippers` đổi | Mọi thay đổi giao diện `SCR-07` đều chạm một tệp lớn; `shipperId` cũ có thể trỏ Shipper không còn hoạt động, gây `409 BIZ-009` khó hiểu | Tách `PrepFefoPreview.tsx`, `PrepDeliveryForm.tsx`, `PrepStatusHistory.tsx`; thêm hiệu ứng reset `shipperId` khi danh sách Shipper thay đổi | Mở |
| TD-012 | Chi tiết UX nhỏ trên `UC-14`: `OrderAllocationHistory.tsx` hiển thị câu rỗng `"Chưa xuất kho — bấm Nhận soạn để giữ đơn"` cả khi đơn đã ở `PREPARING` (đã nhận soạn, cần bấm `Xác nhận xuất FEFO`); `giao-hang/page.tsx` `handleStart` đặt thêm `startError` cứng mã `APP-000` song song với `actionError` từ API nên có thể hiện 2 băng lỗi mâu thuẫn | Người soạn đọc hướng dẫn sai tại Khối C; khi `start-delivery` lỗi, người dùng thấy 2 thông báo khác mã, khó biết lỗi thật | Truyền `status` vào `OrderAllocationHistory` để chọn câu theo trạng thái (`PREPARING` → `"Chưa xuất kho — bấm Xác nhận xuất FEFO"`); bỏ `startError` local ở `giao-hang/page.tsx`, chỉ dựa vào `actionError` | Mở |
| TD-013 | 3 hàm > 60 dòng trong `payment.service.js` (`UC-16`): `planLoyaltySettlement` 73 dòng (dòng 39–117), `settleOrderLoyalty` 63 dòng (dòng 237–303), `collectPayment` 68 dòng (dòng 310–385) | Khó đọc, khó kiểm thử riêng từng nhánh; sửa một luật tích điểm/đổi tem phải đọc cả khối lớn | Tách helper thuần `buildRedeemPair`, `applyLoyaltyToCustomer`, `assertAmountPaid` | Mở |
| TD-014 | 4 góp ý dọn mã còn lại của `UC-16`: (1) `DeliveryCard.tsx` (dòng 24–25, 34–48) hardcode chuỗi role/`delivery_type` thay vì dùng hằng chung; (2) `OrderPrepSection.tsx` 450 dòng gánh thêm khối thanh toán mới (tiếp nối `TD-011`); (3) `payment.service.js` `logE8Warning` (dòng 213–216) dùng `LOYALTY_REVERT_CLAMPED` cho nhánh `< 5` hũ dù không kẹp tem; (4) `payment.service.js` `settleOrderLoyalty` (dòng 238–244) trả chung `{ stamp_count: 0, redeemed: false }` cho khách vãng lai và nhánh không tìm thấy customer | Dễ lệch chuỗi role/phương thức giao khi đổi mã; `OrderPrepSection` phình to; tên mã audit gây hiểu nhầm ngữ nghĩa; khó phân biệt khách vãng lai với thiếu dữ liệu khách | Gom hằng `ROLES`/`DELIVERY_METHODS`; tách `PrepPaymentAction.tsx` + chuyển `formatPaymentSuccessNotice` sang `order-utils.ts`; cân nhắc mã `LOYALTY_E8_SKIPPED` ở đợt migration sau; tách rõ nhánh khách vãng lai | Mở |
| TD-015 | `PnlFilterBar.tsx` (`UC-32` · `SCR-09`) khối JSX ~116 dòng; nút `Xem báo cáo` không chặn bấm thêm khi đang tải (gửi thêm request dù `requestIdRef` chống race) | Khó đọc, mọi thay đổi bộ chọn kỳ / nút xuất đều chạm 1 tệp lớn; bấm đúp tăng request thừa | Tách sub-component `PnlPresetSwitch.tsx` và `PnlExportButtons.tsx`; chặn click `Xem báo cáo` khi `isLoading` | Mở |
| TD-016 | 6 góp ý dọn mã còn lại của `UC-32` (Mục 11.3): (1) nhãn cấu phần CSV (`report.service.js` `CSV_METRIC_ROWS`) lặp với `PnlBreakdownTable.tsx`; (2) `use-pnl-report.ts` `initialRangeRef` chốt 1 lần khi mount nên SPA qua nửa đêm không tự nhảy ngày mới; (3) hardcode `"NOT_OPENED"` và mã màu cảnh báo `#fef3c7`/`#fcd34d`/`#92400e` ở `PnlBranchCards.tsx`/`PnlBreakdownTable.tsx`/`bao-cao/page.tsx`; (4) `bao-cao/page.tsx` có 2 vùng `role="alert"` (`exportError` và `StateView`); (5) `report.service.js` `drawPdfSummaryCards`/`drawPdfBreakdownTable` hardcode tọa độ pixel dễ tràn/cắt chữ nếu dữ liệu dài; (6) `reports.ts` `exportPnlReport` chưa kiểm `blob.size > 0` trước khi tải tệp | Dễ lệch nhãn/trạng thái/màu giữa backend và web; PDF có thể tràn khi thêm cột hoặc tên dài; tải tệp 0 byte khi backend trả rỗng | Gom hằng nhãn/trạng thái/biến màu dùng chung; tính tọa độ PDF từ `doc.y`/`doc.page.width`; kiểm `blob.size > 0` ném `APP-000`; gộp vùng thông báo lỗi nếu cần | Mở |
| TD-017 | Hiệu năng còn nợ từ Bước 6.A (`docs/hieu-nang.md` Mục 4 — chưa sửa sau 2 chặng `C1`, `A1`): (1) `A2` — `authenticateAccessToken` chạy 3 câu SQL tuần tự trên mọi request + Web gọi `GET /api/auth/me` 2 lần/màn; (2) `A3` — N+1 trong `insertOrderItems`, POS `createCounterOrder`, `cancelOrder`; (3) `B1`–`B4` — thiếu index cho `production_batches(cooked_date)`, `orders(created_at)`/`delivery_scheduled_at`, tìm `q ILIKE '%...%'` trên `orders`/`production_batches`, `LIKE 'prefix%'` không có `text_pattern_ops`, `customer_loyalty_ledgers(order_id)`, `production_batches(expires_at)` không kèm `branch_id`; `LATERAL item_agg` tính cho toàn bộ đơn trước `LIMIT 20`; (4) `C2` — over-fetching API nhỏ lẻ trên danh sách `batches`, `inventory/batches`, `deliveries` (3 alias trùng), `products` | Ở 1.000 đơn chưa vượt 100ms nhưng khi lên ~500 đơn/ngày (`~15.000 đơn/tháng`) các `Seq Scan` + `LATERAL` (`/api/orders` 2,322 ms, `orders?q=...` 3,776 ms) sẽ vượt 100ms; 3 câu AuthN nhân 100% traffic API | Chọn từng điểm trong `docs/hieu-nang.md` Mục 4 để sửa + đo lại khi sản lượng bắt đầu tăng (mốc ≥ 500 đơn/ngày hoặc khi bổ sung cache/migration index mới): gộp AuthN, chuyển `insertOrderItems`/POS/`cancelOrder` sang `UNNEST`, tạo migration index partial/GIN + `text_pattern_ops`, tách `LATERAL` sau `LIMIT`, cắt trường dư API danh sách | Mở |
| TD-018 | Xét quyền field-level theo tập vai trò **toàn cục** thay vì theo `branch_id` từng dòng: `inventory.service.js` `canViewCost` và `shouldMaskCustomerPii` (`order.service.js`, `delivery.service.js`) chỉ nhìn `authUser.assignments`, nên tài khoản kiêm nhiều vai trò **chéo chi nhánh** (VD `BRANCH_OPS` Sài Gòn + `SALE_CSKH` Bảo Lộc) đọc được giá vốn / SĐT–địa chỉ của chi nhánh mà vai trò đang dùng không được cấp quyền xem (ghi nhận Bước 6.B — mục `T5`) | Rò rỉ dữ liệu tài chính và dữ liệu cá nhân khách giữa hai chi nhánh độc lập khi một người kiêm nhiệm vai trò khác nhau ở hai chi nhánh (Nghị định 13/2023/NĐ-CP) | Xét quyền theo `row.branch_id`: dùng `resolveAllowedBranchIds` với đúng cặp vai trò × chi nhánh của dòng để quyết định che `unit_actual_cost_vnd`/`ingredient_cost_vnd` và `customer_phone_snapshot`/`delivery_address_snapshot`; thêm test đa vai trò chéo chi nhánh | Mở |
| TD-019 | `express-rate-limit` đang dùng store mặc định **in-memory trong tiến trình API** (`src/api/middlewares/rate-limit.js` cho `/login`, `/refresh`, `/customers`, `/reports/pnl/exports`) (ghi nhận Bước 6.B — mục `T6`) | Bộ đếm không chia sẻ giữa các replica: chạy nhiều container/instance thì ngưỡng thực tế nhân lên theo số bản sao, làm yếu lớp chống dò mật khẩu và chống spam xuất báo cáo | Chuyển sang store dùng chung (`rate-limit-redis` + Redis) hoặc giới hạn tại OpenResty/Caddy trước khi mở rộng ngang | Mở |
| TD-020 | Nợ dọn mã từ review `UC-07` (`docs/review-uc07.md` mục #3, #5, #6, #7): (1) câu lỗi client trong `LossFormCard.tsx`/`LossAdjustModal.tsx` viết lại lệch câu chuẩn `docs/bang-ma-loi.md`; (2) hàm > 60 dòng (`adjustLoss` 79 dòng, `listLosses` 61 dòng, `LossFormCard` 164 dòng); (3) bỏ qua kết quả `updateBatchRemaining` ở `loss.service.js` (chưa kiểm `null` → `BIZ-005`); (4) `LOSS_REASON_OPTIONS` và `LOSS_REASON_LABEL` lặp tay và lệch nhãn `DAMAGED_STORAGE_TRANSIT`, helper `isValidCalendarYmd`/`parseSort`/`createRequirePool`/`filterFields` lặp lại, import tương đối `./loss-utils` thay vì `@/` | Có thể hiển thị câu lỗi lệch chuẩn; khó bảo trì khi mở rộng `UC-29`/`UC-30`/`UC-31` dùng chung helper | Dọn ở đợt dọn nợ kỹ thuật chung cùng `TD-006`/`TD-007`: gom hằng câu lỗi, tách helper > 60 dòng, suy nhãn từ 1 nguồn, đổi import `@/` | Mở |

## 3. Nợ nghiệp vụ

| Mã | Mô tả | Điều kiện đóng | Trạng thái |
|---|---|---|---|
| BD-001 | Chưa có số liệu thời gian mất mỗi ngày/tuần và số lần nhầm/quên thực tế để đo hiệu quả Bản đầu | Chủ dự án trả lời hoặc đo được trong 1 tuần vận hành thật | Mở |
| BD-002 | Chưa chốt đối tác vận chuyển ngoài, thời điểm dùng và mức phí ship (điều kiện mở lại `UC-18`) | Có tên đối tác, phí ship và mốc thời gian chuyển sang giao ngoài | Mở |

## 4. Câu hỏi mở

| Mã | Câu hỏi | Cần hỏi ai | Hạn chót | Trạng thái |
|---|---|---|---|---|
| OQ-001 | Bảo Lộc khai trương khi nào để biết lúc nào cần `UC-03` và `UC-33`? | Chủ dự án | Chưa đặt | Mở |
| OQ-002 | Khi thuê nhân sự marketing ngoài, có tách chức vụ phụ chỉ nhập chi phí marketing và xem chỉ số đơn/khách mới (không xem lãi lỗ tổng) không? | Chủ dự án | Trước khi làm `UC-30` | Đã chốt cho v1.1 (2026-12-21): giữ nguyên quyền nhập `UC-30` mặc định chỉ cho `Admin` và `Kế toán`; mở lại tách vai trò phụ Marketing khi có nhân sự thật |
| OQ-003 | Mức trần giảm giá ngoại lệ cho người quen (nếu có) khi làm `UC-12`? | Chủ dự án | Trước khi làm `UC-12` | Mở |

## 5. Quy ước

- `Mở` → `Đang làm` → `Đã đóng (ngày, bằng chứng)`
- Use case ở mục 1 dùng trạng thái `Mở — Bản sau` / `Không làm — Chờ điều kiện`;
  chuyển sang `Đang làm` khi bắt đầu triển khai đợt tương ứng.
- Đóng nợ phải kèm bằng chứng: commit, test, hoặc câu trả lời bằng văn bản.
- Nợ kỹ thuật quá 2 giai đoạn chưa đóng: đưa lên đầu phiên làm việc.
- Chuyển một use case từ Bản sau sang Bản đầu phải cập nhật cả [pham-vi.md](pham-vi.md)
  và kiểm tra lại bảng phụ thuộc (không được tạo phụ thuộc vào Bản sau/Không làm).
