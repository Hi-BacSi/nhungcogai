# Đặc tả Màn hình & Wireframe Mức thấp — Những Cô Gái (v1.0 + v1.1 + v1.2 + v1.3 + v1.4 + v1.5 + v1.7)

> **Phạm vi tài liệu:** Đặc tả **8 Use Case thuộc nhóm BẢN ĐẦU (Must)** (`SCR-01`..`SCR-10`) theo [pham-vi.md](usecase/pham-vi.md) và [use-case.md](usecase/use-case.md): `UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32`, **4 Use Case thuộc Phạm vi v1.1** (`SCR-11`..`SCR-14`): `UC-07`, `UC-31`, `UC-29`, `UC-30`, **2 Use Case thuộc Phạm vi v1.2** (`SCR-15` + hồ sơ chăm sóc khách): `UC-25`, `UC-26`, **2 Use Case thuộc Phạm vi v1.3** (`SCR-16` + Hồ sơ khách 360°): `UC-35`, `UC-36`, **1 Use Case thuộc Phạm vi v1.4** (`SCR-17`): `UC-37`, **1 Use Case thuộc Phạm vi v1.5** (`SCR-18`): `UC-33`, và **2 Use Case thuộc Phạm vi v1.7** (`SCR-19` `/kho-nguyen-lieu`, `SCR-20` `/dinh-muc-cong-thuc`): `UC-38`, `UC-39` (tổng **20 UC / 20 màn hình chính** + trang Hồ sơ khách 360° `/khach-hang/[id]`).
>
> **5 ràng buộc cắt gọn đã áp dụng (theo `pham-vi.md`):**
> 1. **Seed sẵn (`UC-01`):** 5 tài khoản founder/vai trò và 2 chi nhánh (`Sài Gòn — Đang hoạt động`, `Bảo Lộc — Chưa khai trương`) được khởi tạo sẵn từ Bản đầu; từ v1.5 đã bổ sung màn hình quản trị tài khoản nhân sự `SCR-18` (`/tai-khoan`) cho `UC-33`, vẫn **chưa** tạo màn hình bật/tắt chi nhánh (`UC-03`) hay xem nhật ký (`UC-34`).
> 2. **Phương thức giao (`UC-14`):** Bản đầu chỉ hỗ trợ `Nhân viên đi xe máy giao` và `Khách tự ghé lấy` — **không** có màn hình/luồng đơn vị vận chuyển ngoài (`UC-18`).
> 3. **Công thức lãi lỗ (`UC-32`):** Tính `Doanh thu thực thu (UC-16) − Giá vốn & nguyên liệu (UC-04, UC-09, UC-14)`; các khoản hao hụt (`UC-07`), vận hành (`UC-29`), marketing (`UC-30`) và gói tháng (`UC-19`) mặc định bằng `0` kèm cảnh báo thiếu chi phí (`E4`).
> 4. **Bán trực tiếp tại quầy (`SCR-10`) — POS gọn:** chọn món 1 chạm + tra cứu SĐT/khách vãng lai + **auto tặng 2 hũ ở đơn thứ 5** + `Tiền mặt`/`Chuyển khoản` + 1 nút `Thu tiền & Xuất tủ ngay`; **chưa** in bill nhiệt, **chưa** quản lý két ca; khách vãng lai không SĐT được phép mua (không tích điểm).
> 5. **`Freeship đơn đầu`:** chỉ xét đơn `Hoàn tất` giao tận nơi (`INTERNAL_BIKE`); đơn `SELF_PICKUP` (mua tại quầy / ghé lấy) **không** làm mất quyền freeship.
>
> **Lưu ý kiến trúc:** Toàn bộ 20 màn hình nội bộ (`SCR-01`..`SCR-20`) đã nối `src/api` + PostgreSQL và vận hành trên Production (cùng Landing Page công khai `PUB-01` trên `nhungcogai.com`). Mọi kiểm tra quyền `AUTH-002` và giao dịch FEFO chỉ đặt ở `src/api` + PostgreSQL; UI chỉ trình bày, ẩn menu theo vai trò và xử lý 4 trạng thái chuẩn theo [quy-uoc-giao-dien.md](quy-uoc-giao-dien.md) và [bang-ma-loi.md](bang-ma-loi.md).

---

## 1. Bảng nối 2 chiều (Use Case ↔ Màn hình ↔ Vai trò ↔ 4 UI States ↔ API)

| Mã UC | Tên màn hình | Vai trò được dùng | 4 UI states (loading, empty, error, success) | API cần (đã chốt theo docs/api.md) |
|---|---|---|---|---|
| `UC-01` | **SCR-01: Đăng nhập** (`/login`) | Cả 5 chức vụ (`Chủ shop (Admin)`, `Sale & CSKH`, `Vận hành chi nhánh`, `Giao hàng`, `Kế toán`), hỗ trợ multi-role; từ chối tài khoản bị khóa hoặc chưa gán chức vụ/phạm vi. | **Loading:** Khi mở `/login` để dò phiên hiện tại, ẩn hoàn toàn form và chỉ hiển thị chỉ báo *"Đang kiểm tra phiên đăng nhập..."* để không chớp form; khi bấm `Đăng nhập`, nút hiển thị spinner & khóa double-submit.<br>**Empty:** Form trống sạch (không hiện cảnh báo lỗi) khi chưa đăng nhập mở `/login` hoặc bị `AdminLayout` chuyển về do chưa có phiên; nếu bỏ trống tài khoản/mật khẩu, báo `VAL-001` dưới từng ô trước khi gửi.<br>**Error:** Sai tài khoản/MK hiển thị lỗi chung (không lộ sai ô nào); sai 5 lần khóa 15 phút kèm giờ mở khóa; chưa phân quyền/bị khóa hiện thông báo liên hệ Admin; chỉ hiện `AUTH-001` khi hết phiên giữa lúc đang thao tác (chuyển về `/login?reason=expired`), không hiện `AUTH-001` khi chưa đăng nhập.<br>**Success:** Nếu mở `/login` khi đã có phiên JWT `HttpOnly` hợp lệ thì tự chuyển hướng thẳng tới màn hình mặc định theo vai trò; khi đăng nhập mới thành công, nạp bộ quyền 2 trục (Chức vụ × Chi nhánh) và chuyển tới màn hình làm việc mặc định theo vai trò. | `POST /api/auth/login` · `POST /api/auth/refresh` · `GET /api/auth/me` · `POST /api/auth/logout` · `GET /api/branches` |
| `UC-02` | **SCR-02: Danh mục Sản phẩm & Combo** (`/san-pham`) | `Chủ shop (Admin)`: toàn quyền thêm/sửa/ngưng bán.<br>`Kế toán`: chỉ xem (kèm giá vốn tham chiếu).<br>`Sale & CSKH`: chỉ xem giá bán (ẩn cột giá vốn).<br>`Vận hành`, `Giao hàng`: chặn `AUTH-002`. | **Loading:** Skeleton bảng sản phẩm + bảng combo.<br>**Empty:** `"Chưa có sản phẩm nào"` + nút `Thêm sản phẩm` (chỉ Admin thấy).<br>**Error:** `VAL-001` dưới trường khi tên trống, `BIZ-001` khi tên trùng, `VAL-003` khi giá bán/giá vốn ≤ 0, hạn ≤ 0, hộp tặng < 0; `BIZ-002` khi xóa SP đang có đơn `Chờ soạn` (chỉ cho `Ngưng bán`); `AUTH-002` nếu không phải Admin cố lưu/sửa; `APP-000` + nút `Thử lại`.<br>**Success:** Hiển thị bảng SP & cấu hình Combo 5/10/20 đúng theo quyền xem giá vốn; cập nhật mới áp dụng từ thời điểm lưu và ghi log nền `UC-34`. | `GET /api/products` · `POST /api/products` · `PATCH /api/products/:id` · `PATCH /api/products/:id/status` · `POST /api/products/:id/combos` · `PATCH /api/combos/:id` |
| `UC-04` | **SCR-03: Ghi nhận Mẻ nấu & Nhập lô** (`/me-nau`) | `Vận hành chi nhánh (Bếp & Kho)`: tạo & xem mẻ tại đúng 1 chi nhánh được gán (khóa cứng chi nhánh).<br>`Chủ shop (Admin)`: toàn quyền mọi chi nhánh đang hoạt động.<br>`Kế toán`: chỉ xem/đối soát giá vốn mẻ **trên đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6).<br>`Sale & CSKH`, `Giao hàng`: chặn `AUTH-002`. | **Loading:** Skeleton danh sách mẻ gần đây + khóa nút `Lưu mẻ nấu` khi đang gửi.<br>**Empty:** `"Chưa có mẻ nấu nào trong kỳ"` + gợi ý nhập mẻ đầu tiên (nếu có quyền tạo).<br>**Error:** `VAL-001` khi thiếu SP/ngày nấu; `VAL-003` khi số hộp ≤ 0 hoặc bỏ trống/nhập `0` chi phí nguyên liệu (chế độ `MANUAL`); `VAL-004` khi ngày nấu ở tương lai; cảnh báo xác nhận khi chi phí bất thường so với định mức 4.500đ/hộp; `BIZ-024` (`409`) khi tồn nguyên liệu không đủ ở chế độ `RECIPE` (báo thiếu từng nguyên liệu); `BIZ-026` (`422`) khi chưa có định mức active; `AUTH-002` khi sai chức vụ/khác chi nhánh.<br>**Success:** Chọn `Nhập tay (MANUAL)` hoặc `Theo định mức kho (RECIPE)` (v1.7); ở `RECIPE` nhân tỷ lệ `số hộp thực tế / standard_output_quantity` (`6A`), hiển thị bảng lượng đề xuất cho sửa trước khi lưu, kiểm đủ tồn rồi trừ FIFO từng lô (`1B`) và ghi snapshot nguyên liệu; **không kiểm số dư quỹ `E4`** và **không ghi lại `cashbook_entries`** khi dùng `INGREDIENT_STOCK` (`3A`). Tự tính `Ngày hết hạn = ngày nấu + hạn SP` (+9 ngày), `Giá vốn/hộp = chi phí ÷ số hộp`, tạo mã lô mới và cộng tồn vào `SCR-04`. | `GET /api/branches` · `GET /api/products/options` · `GET /api/batches` · `POST /api/batches` · `POST /api/batches/recipe-preview` · `GET /api/recipes` |
| `UC-06` | **SCR-04: Tồn kho Tủ lạnh (FEFO)** (`/ton-kho`) | `Vận hành chi nhánh`: xem & thao tác trong 1 chi nhánh được gán.<br>`Chủ shop (Admin)`: xem gộp và lọc tách Sài Gòn / Bảo Lộc.<br>`Sale & CSKH`: chỉ xem `Tồn khả dụng để bán` (ẩn giá vốn lô).<br>`Kế toán`: chỉ xem/đối soát tồn & giá vốn **trên đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6).<br>`Giao hàng`: chặn `AUTH-002`. | **Loading:** Skeleton 3 thẻ tóm tắt + bảng lô FEFO.<br>**Empty:** `"Tủ lạnh chưa có lô nào"` và `Tồn khả dụng để bán = 0 hộp` + nút `Ghi nhận mẻ nấu` (ẩn với Sale/Kế toán).<br>**Error:** `AUTH-002` nếu xem chi nhánh ngoài phạm vi hoặc cố chỉnh sửa khi không có quyền; `APP-000`/`DB-001` kèm nút `Tải lại`.<br>**Success:** Sắp xếp lô theo hạn dùng gần nhất trước (FEFO); gắn nhãn `Còn hạn` / `Sắp hết hạn` (≤ 2 ngày) / `Đã quá hạn` (> 9 ngày) và **tự loại lô quá hạn khỏi `Tồn khả dụng để bán`**. | `GET /api/branches` · `GET /api/inventory/batches` |
| `UC-09`, `UC-14` | **SCR-05: Danh sách Đơn hàng** (`/don-hang`) | `Sale & CSKH`: xem, lọc, tạo/sửa/hủy đơn trong phạm vi chi nhánh.<br>`Chủ shop (Admin)`: toàn quyền (kể cả hủy đơn đã thu tiền và nút `+ Nhập đơn lịch sử` sang `SCR-17`).<br>`Vận hành chi nhánh`: xem đơn `Chờ soạn`, `Chờ mẻ mới`, `Sẵn sàng giao` tại chi nhánh để nhận soạn.<br>`Kế toán`: chỉ xem đơn **trên đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6).<br>`Giao hàng`: bị chặn ở danh sách chung (dùng `SCR-08`). | **Loading:** Skeleton bộ lọc chip trạng thái + bảng đơn hàng.<br>**Empty:** `"Chưa có đơn hàng phù hợp bộ lọc"` + nút `Tạo đơn mới` (hiện với Sale/Admin) hoặc `Xóa bộ lọc`.<br>**Error:** `AUTH-002` khi xem chi nhánh ngoài phạm vi hoặc Shipper mở danh sách chung; `APP-000` + `Thử lại`.<br>**Success:** Danh sách đơn rõ mã đơn, khách, sản phẩm/combo, tổng hộp thực xuất (gồm hộp tặng), nhãn `Freeship đơn đầu`, nhãn `Đơn lịch sử` (khi `is_historical = true`), chi nhánh, người đang soạn, trạng thái (`Chờ mẻ mới` / `Chờ soạn` / `Sẵn sàng giao` / `Đang giao` / `Hoàn tất` / `Đã hủy`). | `GET /api/branches` · `GET /api/orders` |
| `UC-09` | **SCR-06: Tạo / Sửa Đơn hàng** (`/don-hang/tao`, `/don-hang/:id/sua`) | `Sale & CSKH` (trong phạm vi chi nhánh) và `Chủ shop (Admin)` (toàn quyền).<br>`Vận hành`, `Giao hàng`, `Kế toán`: chặn `AUTH-002`. | **Loading:** Khóa nút `Lưu đơn hàng` + spinner khi kiểm tra tồn & lưu.<br>**Empty:** Form mặc định chi nhánh đang hoạt động (vô hiệu hóa `Bảo Lộc — Chưa khai trương`), 1 dòng sản phẩm trống.<br>**Error:** `VAL-001` khi thiếu tên/địa chỉ giao tận nơi/ngày hẹn giao; `VAL-002` khi sai định dạng SĐT; `VAL-003` khi SL ≤ 0; `VAL-004` khi ngày hẹn quá khứ; `BIZ-012` khi gửi đổi 5 lần tích → 2 hũ mà khách **không ở `4/5`** hoặc khách đã có một đơn đang mở mang hộp tặng tích điểm; `BIZ-013` khi đơn chưa đủ 5 hũ *Sữa chua nếp cẩm* **trả tiền**; `VAL-006` khi gõ tìm khách dưới 3 ký tự; `APP-003` khi tra cứu khách quá nhanh vượt ngưỡng; `BIZ-011` khi SĐT đã có đơn `Chờ soạn` trong cùng ngày tại cùng chi nhánh (chặn lưu); `BIZ-004` khi không đủ tồn khả dụng (kể cả thiếu hộp tặng kèm/hàng quá hạn); `BIZ-007` khi sửa đơn `Hoàn tất`; `AUTH-002` khi thao tác ngoài chi nhánh.<br>**Success:** Ô **Số điện thoại\*** đứng **trước** ô **Tên khách hàng\*** và dùng `inputmode="tel"` để bàn phím số tự bật; SĐT dán vào được **tự làm sạch** (bỏ khoảng trắng/dấu chấm/gạch nối, `+84`/`84` → `0`) và điền ngay khi đủ 10 số. Khi gõ **≥ 3 ký tự** (đầu số, 4 số cuối hoặc tên có/không dấu) hiện **hộp gợi ý tối đa 5 khách** ngay dưới ô SĐT, mỗi dòng `Tên · SĐT · x/5 lần` (kèm badge `Đủ tặng 2 hũ khi mua ≥ 5 hũ` khi `4/5`); bấm 1 dòng là điền trọn tên + SĐT + địa chỉ + thẻ tích điểm. Tự tra cứu Thẻ tích điểm theo SĐT (khách mới → badge `Khách mới (0/5 lần)` + bắt nhập tên; khách cũ → hiện tên, **lịch sử mua hàng gần nhất** và tiến độ `x/5 lần`), cho **tự động** gắn `Đơn thứ 5 → Tặng 2 hũ` khi khách đang `4/5` và đơn có ≥ 5 hũ *Sữa chua nếp cẩm* **trả tiền**; tự cộng hộp tặng kèm combo và hộp tặng tích điểm (hiện tách `Hộp tính tiền` / `Hộp tặng combo 0đ` / `Hộp tặng tích điểm 0đ` / `Tổng thực xuất`), tự gắn `Freeship đơn đầu` nếu SĐT chưa có đơn `Hoàn tất` **giao tận nơi** (`INTERNAL_BIKE`; đơn `SELF_PICKUP`/mua tại quầy không làm mất quyền freeship), lưu đơn sang `Chờ soạn` (đủ hàng) hoặc `Chờ mẻ mới` (hẹn ngày sau); **lưu đơn KHÔNG đổi số dư thẻ** (vẫn `4/5`) — điểm chỉ chốt khi `SCR-08`/`UC-16` thu tiền hoàn tất (đơn thứ 5 ghi cặp `EARN +1` + `REDEEM -5` để thẻ về `0/5`). | `GET /api/branches` · `GET /api/products/options` · `GET /api/inventory/batches` · `GET /api/customers` · `GET /api/orders/:id` · `POST /api/orders` · `PATCH /api/orders/:id` |
| `UC-09`, `UC-14`, `UC-16` | **SCR-07: Chi tiết & Soạn / Giao đơn hàng** (`/don-hang/:id`) | `Chủ shop (Admin)`: toàn quyền.<br>`Vận hành chi nhánh`: nhận soạn, xuất kho FEFO, chuyển `Sẵn sàng giao`, phân công Shipper, thu tiền nếu `Khách tự ghé lấy`.<br>`Sale & CSKH`: xem, sửa/hủy khi chưa thu tiền.<br>`Kế toán`: chỉ xem đơn **trên đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6).<br>`Giao hàng`: chỉ xem đơn được phân công cho mình. | **Loading:** Skeleton khối thông tin đơn, bảng đề xuất lô FEFO & lịch sử xuất.<br>**Empty:** Khối `Lịch sử xuất lô` hiển thị `"Chưa xuất kho — bấm Nhận soạn để giữ đơn"` khi đơn ở `Chờ soạn`/`Chờ mẻ mới`.<br>**Error:** `BIZ-006` khi người khác đã bấm `Nhận soạn` trước (hiện tên người đang soạn); `BIZ-004`/`BIZ-005` khi tồn khả dụng vừa thay đổi hoặc lô vừa quá hạn không đủ xuất FEFO; `BIZ-007` khi cố sửa/hủy đơn `Hoàn tất`; `AUTH-002` khi Sale hủy đơn đã thu tiền hoặc Shipper mở đơn không được giao.<br>**Success:** Khóa soạn đơn chống trùng; tự trừ tồn nhiều lô theo FEFO (bỏ qua lô quá hạn, trừ đủ cả hộp tặng combo và **2 hộp tặng tích điểm**); chọn `Nhân viên đi xe máy giao` hoặc `Khách tự ghé lấy`; chuyển `Sẵn sàng giao` / thu tiền ghé lấy / hủy đơn có lý do (hủy đơn đã thu tiền sẽ tự thu hồi `-1` lần tích và hoàn `+5` nếu đơn có đổi thưởng). | `GET /api/orders/:id` · `POST /api/orders/:id/override-freeship` · `POST /api/orders/:id/cancel` · `POST /api/orders/:id/claim-prep` · `POST /api/orders/:id/allocate-fefo` · `POST /api/orders/:id/restock` · `POST /api/orders/:id/payments` |
| `UC-14`, `UC-16` | **SCR-08: Đơn giao & Thu tiền (Shipper / Ghé lấy)** (`/giao-hang`) | `Giao hàng (Shipper nội bộ)`: chỉ thấy và thao tác đơn được phân công tại chi nhánh mình.<br>`Vận hành chi nhánh`: chỉ thấy & thu tiền đơn `Khách tự ghé lấy` tại chi nhánh mình.<br>`Chủ shop (Admin)`: xem & thao tác toàn bộ.<br>`Sale & CSKH`, `Kế toán`: chặn thu tiền (`AUTH-002`, Kế toán chỉ xem đối soát đúng 1 chi nhánh được gán — v1.6). | **Loading:** Skeleton danh sách thẻ đơn cần giao/thu tiền (mobile-first).<br>**Empty:** `"Không có đơn nào cần giao hoặc chờ thu tiền"` + nút chuyển sang `SCR-05` (nếu có quyền).<br>**Error:** `VAL-001` khi chưa chọn `Tiền mặt` / `Chuyển khoản`; `VAL-003` khi số tiền thực thu trống hoặc < 0; `BIZ-008` khi xác nhận thu đơn đã `Đã thanh toán`; `BIZ-007` khi chuyển ngược đơn `Hoàn tất`; `AUTH-002` khi Shipper mở/thu đơn của người khác hoặc Bếp bấm `Đang giao` cho đơn ship tận nơi.<br>**Success:** Chuyển `Sẵn sàng giao` → `Đang giao` → xác nhận thực thu (`Tiền mặt`/`Chuyển khoản`) → chốt `Đã thanh toán` & `Hoàn tất` (hoặc `Giao thất bại` + xử lý hoàn tủ/hủy); cập nhật ngay doanh thu sang `SCR-09`; **tự chốt lần tích Thẻ tích điểm** khi đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền (tối đa 1 lần/đơn): đơn thường → `+1` lần (số dư tối đa `4/5`); **đơn thứ 5** (`o.loyaltyRedeemed = true`, có 2 hũ tặng) → ghi cặp `EARN +1` + `REDEEM -5` để thẻ về `0/5`, báo toast `Đã tặng 2 hũ · thẻ về 0/5`. | `GET /api/deliveries` · `POST /api/orders/:id/start-delivery` · `POST /api/orders/:id/fail-delivery` · `POST /api/orders/:id/payments` |
| `UC-32` | **SCR-09: Báo cáo Lãi lỗ** (`/bao-cao`) | `Chủ shop (Admin)`: xem & xuất báo cáo 3 phần (`Sài Gòn`, `Bảo Lộc`, `Tổng hợp`).<br>`Kế toán`: chỉ xem & xuất báo cáo đúng 1 chi nhánh được gán (khóa cứng chi nhánh — v1.6 `1B`/`2A`), **chặn hoàn toàn khối `Tổng hợp`** (`total: null`), không thấy chi nhánh khác, cảnh báo `E4` chỉ tính trên chi nhánh đó (chặn mọi sửa số liệu).<br>`Sale & CSKH`, `Vận hành`, `Giao hàng`: chặn hoàn toàn `AUTH-002`, ẩn menu. | **Loading:** Skeleton số thẻ chi nhánh theo quyền (3 thẻ với `Admin`, 1 thẻ với `Kế toán`) + bảng bóc tách cấu phần lãi lỗ.<br>**Empty:** Kỳ báo cáo không có giao dịch → hiển thị các chỉ tiêu bằng `0 VND` kèm thông báo `"Kỳ báo cáo chưa có giao dịch"`.<br>**Error:** `VAL-005` khi `Từ ngày > Đến ngày`; `AUTH-002` khi vai trò không được phép truy cập, `Kế toán` cố xem chi nhánh khác (`+ AUTH_DENIED`) hoặc cố sửa số liệu; `APP-000` khi xuất tệp lỗi (giữ nguyên số liệu đang xem).<br>**Success:** `Admin` thấy 3 khối tách biệt `Sài Gòn`, `Bảo Lộc`, `Tổng hợp`; `Kế toán` chỉ thấy 1 khối chi nhánh được gán (ẩn hoàn toàn khối `Tổng hợp`, file Excel/CSV/PDF cũng không có cột/dòng `Tổng hợp`) (`Doanh thu thực thu − Giá vốn & nguyên liệu gồm hộp tặng` và đủ chi phí vận hành/marketing/hao hụt), kèm banner cảnh báo ngoại lệ `E4` (lọc theo chi nhánh với `Kế toán`) và nút Xuất báo cáo. | `GET /api/reports/pnl` · `GET /api/reports/pnl/exports` |
| `UC-09`, `UC-14`, `UC-16` | **SCR-10: Bán tại quầy (POS gọn)** (`/ban-tai-quay`) | `Chủ shop (Admin)`: toàn quyền.<br>Tài khoản **kiêm đồng thời** `Sale & CSKH` + `Vận hành chi nhánh` tại đúng chi nhánh: được bán.<br>`Sale & CSKH` hoặc `Vận hành` **đơn lẻ**, `Giao hàng`, `Kế toán`: chặn `AUTH-002` (ẩn menu). | **Loading:** Khóa nút `Thu tiền & Xuất tủ ngay` + spinner trong lúc trừ kho FEFO và chốt thu tiền (1 giao dịch).<br>**Empty:** `Giỏ hàng trống` + nút chọn món 1 chạm kèm số hộp còn khả dụng của tủ lạnh; chi nhánh `Bảo Lộc` bị vô hiệu hóa khi chưa khai trương.<br>**Error:** `VAL-002` khi ô SĐT không phải 10 số (bắt đầu bằng `0`); `VAL-001` khi khách mới chưa nhập tên; `VAL-003` khi giỏ trống hoặc số lượng ≤ 0; `BIZ-012` khi khách **không ở `4/5`** hoặc khách đã có đơn đang mở mang hộp tặng; `BIZ-013` khi đơn chưa đủ 5 hũ *Sữa chua nếp cẩm* trả tiền; `VAL-006` khi gõ tìm khách dưới 3 ký tự; `APP-003` khi tra cứu khách vượt ngưỡng; `BIZ-004` khi tồn khả dụng không đủ (kể cả thiếu hộp tặng); `AUTH-002` khi thiếu 1 trong 2 vai trò hoặc khác chi nhánh.<br>**Success:** Chọn món/combo 1 chạm (tồn tủ hiện ngay trên nút) → gạt `Khách vãng lai (không SĐT · không tích điểm)` **hoặc** nhập SĐT (gợi ý tối đa 5 khách theo đầu số / 4 số cuối / tên không dấu, tối thiểu 3 ký tự) → hiện tên + tiến độ `x/5 lần`, **tự động** bật `Đơn thứ 5 → Tặng 2 hũ` khi khách đang `4/5` và giỏ có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền (đủ điều kiện nhưng chưa đủ 5 hũ thì hiện gợi ý mua thêm) → chọn `Tiền mặt` / `Chuyển khoản` → bấm **`Thu tiền & Xuất tủ ngay`**: trong **1 giao dịch** tạo đơn `SELF_PICKUP`, trừ kho FEFO (gồm hộp tặng combo + 2 hũ tặng thẻ), chốt `Đã thanh toán` & `Hoàn tất`, chốt lần tích nếu có SĐT và ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền (đơn thường `+1` lần tối đa `4/5`; **đơn thứ 5** ghi `EARN +1` + `REDEEM -5` để thẻ về `0/5`); sau đó hiện banner mã đơn + tiến độ `x/5` và link sang `SCR-07`, tự xóa trắng giỏ để đón khách kế tiếp. Khách vãng lai lưu `customer_id = NULL`, `'Khách vãng lai'`, **không** tích điểm và **không** ảnh hưởng `Freeship đơn đầu`. *v1.0 chưa in hóa đơn bill nhiệt, chưa quản lý mở/đóng két ca.* | `GET /api/branches` · `GET /api/products/options` · `GET /api/inventory/batches` · `GET /api/customers` · `POST /api/orders/counter-sales` |
| `UC-07` | **SCR-11: Hao hụt & Xuất không thu tiền** (`/hao-hut`) *(v1.1)* | `Vận hành chi nhánh (Bếp & Kho)`: tạo hao hụt & điều chỉnh tại đúng 1 chi nhánh được gán (khóa cứng chi nhánh).<br>`Chủ shop (Admin)`: toàn quyền mọi chi nhánh.<br>`Kế toán`: chỉ xem/đối soát giá trị hao hụt **trên đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6; chặn mọi thao tác ghi).<br>`Sale & CSKH`, `Giao hàng`: chặn `AUTH-002`. | **Loading:** Skeleton khu vực chọn lô + bảng lịch sử hao hụt.<br>**Empty:** `"Chưa có bản ghi hao hụt nào trong kỳ"` (với quyền tạo thì hiện gợi ý chọn lô để ghi nhận).<br>**Error:** `VAL-001` khi thiếu lô/lý do; `VAL-003` khi số lượng trống hoặc ≤ 0; `BIZ-014` khi lô đã hết hàng (`remaining_quantity = 0`) hoặc số lượng vượt tồn lô (hiển thị số hộp tối đa); `BIZ-010` khi thiếu ghi chú/lý do điều chỉnh; `AUTH-002` khi sai vai trò/chi nhánh hoặc `Kế toán` cố ghi.<br>**Success:** Trừ đúng số hộp khỏi lô (`SELECT ... FOR UPDATE`), tính thiệt hại theo `unit_actual_cost_vnd` của lô (hiển thị tham chiếu 4.500 đ/hộp), không ghi tăng doanh thu, ghi `audit_logs` (`INVENTORY_LOSS_RECORDED` / `INVENTORY_LOSS_ADJUSTED`). Bản ghi gốc bất biến — cần sửa thì tạo bút toán điều chỉnh mới (`POST .../adjustments`). | `GET /api/branches` · `GET /api/inventory/batches` · `GET /api/inventory/losses` · `POST /api/inventory/losses` · `POST /api/inventory/losses/:id/adjustments` |
| `UC-31` | **SCR-12: Sổ quỹ & Nộp tiền thu hộ** (`/quy-chi-nhanh`) *(v1.1)* | `Chủ shop (Admin)`: xem & đối soát toàn hệ thống (tách từng chi nhánh), duy nhất có nút `+ Nhập số dư đầu kỳ` (`OPENING_BALANCE`, Mức 2).<br>`Kế toán`: chỉ xem & đối soát **đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6 `1B`/`4A`), cố xem chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED`.<br>`Vận hành chi nhánh`: xem quỹ đúng 1 chi nhánh mình.<br>`Giao hàng (Shipper)`: chỉ xem khoản thu hộ của chính mình & tạo phiếu nộp tiền thu hộ; bị chặn xem số dư quỹ/chi phí/thu hộ người khác (`AUTH-002`).<br>`Sale & CSKH`: chặn `AUTH-002`. | **Loading:** Skeleton 2 thẻ số dư Tiền mặt / Chuyển khoản + bảng dòng tiền.<br>**Empty:** `"Không có giao dịch trong khoảng thời gian đã chọn"` (không báo lỗi).<br>**Error:** `VAL-005` khi `Từ ngày > Đến ngày`; `VAL-001` khi thiếu trường; `VAL-003` khi số tiền nộp/số dư đầu kỳ ≤ 0; `VAL-004` khi ngày ghi nhận số dư đầu kỳ ở tương lai; `BIZ-010` khi số tiền nộp lệch tổng đã thu hoặc nhập số dư đầu kỳ mà bỏ trống lý do; `BIZ-015` khi bù trừ `OUT` vượt quá số dư kênh hiện tại hoặc gửi trùng chống bấm đúp; `AUTH-002` khi sai vai trò/chi nhánh (kể cả `Kế toán` xem chi nhánh khác hoặc vai trò khác `ADMIN` cố nhập số dư đầu kỳ) hoặc Shipper xem quỹ/sang chi nhánh khác.<br>**Success:** Hiển thị số dư quỹ tách `Tiền mặt` / `Chuyển khoản`, danh sách dòng tiền gom từ thu đơn (`UC-16`), nguyên liệu (`UC-04`), vận hành (`UC-29`), marketing (`UC-30`), bù trừ `OPENING_BALANCE` và nộp thu hộ; Shipper thấy chênh lệch (`Thực tế − Sổ quỹ`) trước khi xác nhận nộp, mọi nộp tiền ghi `audit_logs` `COD_REMITTANCE_RECORDED`; `ADMIN` có nút `+ Nhập số dư đầu kỳ` mở Modal (khóa nút chống bấm đúp, giữ nguyên dữ liệu khi lỗi, ghi `audit_logs.CASHBOOK_OPENING_BALANCE`). | `GET /api/branches` · `GET /api/cashbook/summary` · `GET /api/cashbook/entries` · `POST /api/cashbook/opening-balances` · `GET /api/cod-remittances` · `POST /api/cod-remittances` |
| `UC-29` | **SCR-13: Chi phí Vận hành chi nhánh** (`/chi-phi`) *(v1.1, Mức 2 Admin sửa/xóa)* | `Vận hành chi nhánh (Bếp & Kho)`: lập phiếu chi trong đúng 1 chi nhánh (`Chờ duyệt`); bị chặn duyệt/từ chối/sửa/xóa (`AUTH-002`, ẩn nút `Sửa`/`Xóa`).<br>`Kế toán`: duyệt hoặc từ chối phiếu chi **trên đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6 `1B`/`4A`); cố duyệt/từ chối/sửa/xóa phiếu chi → `403 AUTH-002` + `AUTH_DENIED` (ẩn nút `Sửa`/`Xóa`).<br>`Chủ shop (Admin)`: toàn quyền, duy nhất có nút `Sửa` và `Xóa` trên bảng Danh sách phiếu chi ở mọi trạng thái, không giới hạn thời gian.<br>`Sale & CSKH`, `Giao hàng`: chặn `AUTH-002`. | **Loading:** Skeleton danh sách phiếu chi + khóa nút lưu/duyệt/sửa/xóa khi đang gửi (`Đang lưu...` / `Đang xóa...`).<br>**Empty:** `"Chưa có phiếu chi vận hành nào trong kỳ"` + nút `+ Tạo phiếu chi` (ẩn với Kế toán).<br>**Error:** `VAL-001` khi thiếu danh mục/nguồn tiền; `VAL-003` khi số tiền ≤ 0; `VAL-004` khi ngày chi ở tương lai; `BIZ-010` khi từ chối phiếu mà bỏ trống lý do; `BIZ-015` khi số tiền vượt số dư quỹ hiện tại (chi từ quỹ), phiếu đã xử lý, hoặc sửa phiếu `APPROVED` làm phát sinh `OUT` mới vượt số dư kênh quỹ; `AUTH-002` khi sai vai trò/chi nhánh (kể cả `Kế toán` duyệt phiếu chi nhánh khác hoặc `Vận hành`/`Kế toán`/`Sale`/`Giao hàng` cố sửa/xóa phiếu chi).<br>**Success:** Phiếu mới lưu `Chờ duyệt`; khi `Kế toán`/`Admin` duyệt → phiếu `Approved` và trừ quỹ chi nhánh nếu `BRANCH_FUND`, cộng chi phí vận hành vào `UC-32`; `Admin` sửa/xóa mềm phiếu ở mọi trạng thái (phiếu `APPROVED` dùng `BRANCH_FUND` ghi bù trừ `OPERATING_EXPENSE_REVERSAL` `source_id = NULL`, cập nhật `UC-32`); nếu chưa có phiếu `Tiền điện tủ lạnh` hoặc `Tiền xăng tự đi ship` trong tháng thì hiện banner cảnh báo `"Tháng này chưa ghi nhận chi phí điện/xăng"` (`E7`); mọi thao tác ghi `audit_logs`. | `GET /api/branches` · `GET /api/operating-expenses` · `POST /api/operating-expenses` · `POST /api/operating-expenses/:id/approve` · `POST /api/operating-expenses/:id/reject` · `PATCH /api/operating-expenses/:id` · `DELETE /api/operating-expenses/:id` |
| `UC-30` | **SCR-14: Chi phí Marketing** (`/chi-phi-marketing`) *(v1.1)* | `Chủ shop (Admin)`: ghi nhận, duyệt & phân bổ chi phí marketing mọi chi nhánh (kể cả phân bổ đa chi nhánh — `Admin` là người nhập khoản phân bổ đa chi nhánh).<br>`Kế toán`: chỉ xem & ghi nhận khoản chi phân bổ **100% vào đúng 1 chi nhánh được gán** (khóa cứng chi nhánh — v1.6 `1B`/`3A`); khi xem chỉ nhận và cộng tổng theo phần phân bổ thuộc chi nhánh mình, **tuyệt đối không lộ `total_amount_vnd` gốc của khoản chi đa chi nhánh** (Bẫy 2).<br>`Sale & CSKH`, `Vận hành chi nhánh`, `Giao hàng`: chặn `AUTH-002` (ẩn menu). | **Loading:** Skeleton danh sách chi phí marketing + khóa nút lưu khi đang gửi.<br>**Empty:** `"Chưa có chi phí marketing nào trong kỳ"` + nút `+ Ghi nhận chi phí`.<br>**Error:** `VAL-001` khi thiếu hạng mục; `VAL-003` khi số tiền ≤ 0; `VAL-004` khi ngày chi ở tương lai; `BIZ-016` khi chưa chọn chi nhánh phân bổ hoặc tổng phân bổ ≠ tổng khoản chi (hiển thị số tiền còn thiếu); `AUTH-002` khi vai trò không có quyền hoặc `Kế toán` gửi phân bổ chứa chi nhánh ngoài phạm vi (`+ AUTH_DENIED`).<br>**Success:** `Admin` lưu khoản chi và bản phân bổ theo từng chi nhánh (hỗ trợ phân bổ dùng chung); `Kế toán` chỉ lưu được khoản chi 100% cho chi nhánh mình và chỉ thấy phần phân bổ chi nhánh mình trên danh sách/tổng; cộng vào chi phí marketing đúng chi nhánh trên `UC-32` và ghi `audit_logs` `MARKETING_EXPENSE_RECORDED`. | `GET /api/branches` · `GET /api/marketing-expenses` · `POST /api/marketing-expenses` |
| `UC-25`, `UC-26` | **SCR-15: Nhắc chăm sóc, mua lại & cập nhật kết quả chăm sóc** (`/cham-soc-khach-hang`, `/cham-soc-khach-hang/khach-hang/[id]`) *(v1.2)* | `Sale & CSKH`: chỉ xem nhắc mua lại của khách thuộc đúng mình phụ trách và trong phạm vi chi nhánh được gán.<br>`Chủ shop (Admin)`: toàn quyền, xem và lọc toàn bộ chi nhánh / nhân sự<br>`Vận hành`, `Giao hàng`, `Kế toán`: chặn `AUTH-002` (ẩn menu). | **Loading:** Skeleton bộ lọc chip + danh sách nhắc gọi mua lại.<br>**Empty:** `"Hôm nay không có khách cần nhắc mua lại"` (hoặc thông báo rỗng theo chip lọc đang chọn).<br>**Error:** `AUTH-002` khi vai trò không đủ quyền hoặc `Sale & CSKH` gọi chi tiết nhắc của người khác; `VAL-005` khi khoảng ngày không hợp lệ; `APP-000` kèm nút `Thử lại`.<br>**Success:** Danh sách khách cần gọi theo ngày hẹn (mặc định hôm nay) kèm SĐT bấm gọi, lịch sử đơn gần nhất, người phụ trách, nhãn `Chờ gọi` / `Quá hạn chăm sóc`; đọc phân trang từ `meta`, nút mở lịch sử đơn và nút tạo đơn nhanh. | `GET /api/auth/me` · `GET /api/branches` · `GET /api/care-reminders` · `GET /api/care-reminders/:id` · `POST /api/care-reminders/:id/outcomes` · `GET /api/customers/:id/care-history` · `POST /api/customers/:id/care-notes` · `POST /api/customers/:id/resume-care` |
| `UC-35`, `UC-36` | **SCR-16: Quản lý Khách hàng & Hồ sơ 360°** (`/khach-hang`, `/khach-hang/[id]`) *(v1.3)* | `Chủ shop (Admin)`: toàn quyền mọi chi nhánh (tạo/sửa, chọn/đổi Người phụ trách & chi nhánh chính trong modal tạo/sửa trên cả `/khach-hang` và `/khach-hang/[id]`, lọc theo Người phụ trách, khởi tạo số lần tích `0..4`, nhập CSV/Excel, Ẩn danh Cách A, nút `+ Nhập đơn lịch sử`, nút/modal **Quản lý danh mục nhãn**).<br>`Sale & CSKH`: xem khách trong phạm vi chi nhánh, tạo mới & nạp CSV trong chi nhánh, chỉ sửa khách mình phụ trách (`care_owner_user_id = mình`); ẩn nút **Quản lý danh mục nhãn**, chỉ nạp danh mục nhãn để xem/chọn nhãn `Đang dùng` và lọc cả nhãn `Ngưng dùng` của khách cũ.<br>`Vận hành`, `Giao hàng`, `Kế toán`: chặn `AUTH-002` (ẩn menu). | **Loading:** Skeleton thanh lọc + bảng danh sách khách hàng (hoặc 3 tab trên `/khach-hang/[id]`); nạp danh sách nhãn từ `GET /api/customer-tags` cho bộ lọc và form tạo/sửa khách.<br>**Empty:** `"Chưa có khách hàng phù hợp bộ lọc"` + nút `+ Thêm khách hàng` và `Nhập từ CSV/Excel` (hoặc `Xóa bộ lọc`); modal Quản lý danh mục nhãn rỗng hiển thị `"Chưa có nhãn nào"` + ô thêm nhãn.<br>**Error:** `VAL-001`/`VAL-002` dưới từng ô form (kể cả vượt quá 5 nhãn/khách, tên nhãn rỗng hoặc > 50 ký tự, gắn mới nhãn `Ngưng dùng`); `BIZ-018` khi trùng SĐT, khách đã ẩn danh hoặc trùng tên nhãn không phân biệt hoa/thường & khoảng trắng; `BIZ-019` khi file import > 500 dòng hoặc không có dòng hợp lệ; `BIZ-010` khi ẩn danh thiếu lý do; `AUTH-002` khi sai chức vụ/chi nhánh, `Sale & CSKH` cố sửa khách không phụ trách hoặc cố thao tác danh mục nhãn; `APP-002` khi sửa nhãn không tồn tại; `APP-000` + `Thử lại`.<br>**Success:** Danh sách khách phân trang kèm bộ lọc (`chi nhánh`, `người phụ trách` — dành cho `Admin`, `nguồn khách`, `nhãn` — nạp từ API gồm cả nhãn `Đang dùng` và nhãn `Ngưng dùng (Ngưng dùng)` của khách cũ, `trạng thái chăm sóc`, `lâu chưa mua`), 4 chỉ số động (`Tổng đơn`, `Tổng hộp`, `Tổng chi tiêu`, `Ngày mua gần nhất`), luồng xem trước & lưu CSV/Excel; form tạo/sửa khách nạp nhãn `Đang dùng` từ `GET /api/customer-tags` (tối đa 5 nhãn; khách cũ đang mang nhãn `Ngưng dùng` giữ nguyên được hoặc gỡ bỏ, không chọn gắn mới được); modal **Quản lý danh mục nhãn** (chỉ `Admin`) cho tạo nhãn mới, sửa tên (tự đồng bộ sang hồ sơ khách cũ) và bật/tắt `Ngưng dùng` không xóa cứng; modal tạo/sửa của `Admin` có ô chọn `Người phụ trách` từ toàn bộ `ADMIN`/`SALE_CSKH` đang hoạt động (gán từng khách; khi đổi tự chuyển lịch nhắc `PENDING` hiện có sang người mới); trang `/khach-hang/[id]` hiển thị Hồ sơ 360° gồm 3 tab `Đơn hàng` (bấm sang `SCR-07`, có badge `Đơn lịch sử`), `Thẻ tích điểm`, `Lịch sử chăm sóc` (`UC-26`), nút tạo đơn nhanh (`SCR-06`), nút `+ Nhập đơn lịch sử` (chỉ `Admin`, rẽ sang `SCR-17`) và nút `Ẩn danh khách` (chỉ `Admin`). | `GET /api/auth/me` · `GET /api/branches` · `GET /api/customers/directory` · `GET /api/customers/care-owners` · `GET /api/customer-tags` · `POST /api/customer-tags` · `PATCH /api/customer-tags/:id` · `POST /api/customers` · `GET /api/customers/:id` · `PATCH /api/customers/:id` · `POST /api/customers/:id/anonymize` · `GET /api/customers/import-template` · `POST /api/customers/imports` · `GET /api/customers/:id/care-history` · `POST /api/customers/:id/care-notes` · `POST /api/customers/:id/resume-care` |
| `UC-37` | **SCR-17: Nhập tay Đơn hàng lịch sử** (`/don-hang/lich-su/tao`) *(v1.4)* | `Chủ shop (Admin)`: toàn quyền mọi chi nhánh (nhập đơn lịch sử, sửa giá vốn tham chiếu, bật/tắt `apply_loyalty`, hủy đơn lịch sử).<br>`Sale & CSKH`, `Vận hành`, `Giao hàng`, `Kế toán`: chặn `AUTH-002` (ẩn nút `+ Nhập đơn lịch sử`). | **Loading:** Khóa nút `Lưu đơn lịch sử` + spinner khi đang tra khách/tính giá vốn/lưu.<br>**Empty:** Form trống sạch với `paid_date` mặc định hôm qua, chi nhánh hoạt động đầu tiên và 1 dòng sản phẩm trống.<br>**Error:** `VAL-001`/`VAL-002` dưới từng ô (SĐT sai, thiếu ngày bán/sản phẩm); `VAL-003` khi số lượng ≤ 0 hoặc giá vốn < 0; `VAL-004` khi ngày bán ở tương lai; `BIZ-003` khi chi nhánh `NOT_OPENED`/`PAUSED`; `BIZ-020` khi khách đã có `OPENING_BALANCE` mà vẫn bật `apply_loyalty`; `BIZ-012`/`BIZ-013` khi sai luật đổi thưởng; `AUTH-002` khi không phải `Admin`; `APP-000` + `Thử lại`.<br>**Success:** Tạo đơn `COMPLETED`/`PAID` có cờ `is_historical = true` & `historical_cogs_vnd` (mặc định theo giá vốn tham chiếu gồm hộp tặng, Admin sửa tay được), ghi `order_payments.paid_at` đúng ngày quá khứ để cộng vào `UC-32` kỳ quá khứ, tự tạo khách mới nếu SĐT chưa có (`has_prior_delivery_history` theo phương thức giao), cộng điểm có kiểm soát (`OPENING_BALANCE` guard), không trừ kho FEFO và không ghi sổ quỹ `UC-31`; hiển thị nhãn `Đơn lịch sử` trên `SCR-05`/`SCR-07`/`SCR-16`. | `GET /api/auth/me` · `GET /api/branches` · `GET /api/products/options` · `GET /api/customers` · `POST /api/orders/historical` |
| `UC-33` | **SCR-18: Tài khoản nhân sự & Phân quyền** (`/tai-khoan`) *(v1.5)* | `Chủ shop (Admin)`: toàn quyền mọi chi nhánh (tạo/cập nhật/khóa-mở khóa tài khoản nhân sự, đặt lại mật khẩu, thu hồi phiên `user_sessions`, gán multi-role kèm phạm vi chi nhánh `GLOBAL` hoặc `BRANCH`; `Kế toán` bắt buộc chọn **radio đúng 1 chi nhánh** (`BRANCH`), bỏ khóa `Toàn hệ thống` — v1.6 `1B`).<br>`Sale & CSKH`, `Vận hành`, `Giao hàng`, `Kế toán`: chặn `AUTH-002` (ẩn menu). | **Loading:** Skeleton bảng danh sách tài khoản nhân sự + khóa nút lưu trong modal khi đang gửi.<br>**Empty:** `"Chưa có tài khoản nhân sự nào phù hợp bộ lọc"` + nút `+ Tạo tài khoản` (chỉ Admin thấy).<br>**Error:** `VAL-001` khi thiếu họ tên/tên đăng nhập/mật khẩu; `VAL-002` khi SĐT sai định dạng (10 số); `BIZ-021` khi chưa chọn chức vụ nào hoặc gán `Vận hành chi nhánh` / `Kế toán` sai phạm vi (bắt buộc đúng 1 chi nhánh, cấm `GLOBAL`); `BIZ-022` khi gỡ/khóa `Admin` cuối cùng hoặc tự khóa chính mình (`E6`); `BIZ-023` khi trùng tên đăng nhập/SĐT (`E7`); `AUTH-002` khi không phải `Admin`; `APP-002` khi không tìm thấy tài khoản; `APP-000` + `Thử lại`.<br>**Success:** Hiển thị danh sách tài khoản kèm trạng thái `Đang hoạt động`/`Đã khóa`, các chức vụ & phạm vi chi nhánh, số phiên đang mở; modal tạo/cập nhật nhân sự chọn multi-role × chi nhánh (`Admin` khóa `Toàn hệ thống`; `Kế toán` và `Vận hành chi nhánh` bắt buộc chọn radio đúng 1 chi nhánh — v1.6 `1B`); nút khóa/mở khóa, đặt lại mật khẩu, thu hồi mọi phiên; mọi thay đổi ghi log nền `audit_logs` (`USER_CREATED`, `USER_UPDATED`, `USER_STATUS_CHANGED`, `USER_PASSWORD_RESET`, `USER_SESSIONS_REVOKED`); khóa tài khoản/đặt lại mật khẩu thu hồi ngay phiên đang mở (`user_sessions`). | `GET /api/auth/me` · `GET /api/branches` · `GET /api/users` · `GET /api/users/roles` · `POST /api/users` · `GET /api/users/:id` · `PATCH /api/users/:id` · `PATCH /api/users/:id/status` · `POST /api/users/:id/reset-password` · `POST /api/users/:id/revoke-sessions` |
| `UC-38` | **SCR-19: Kho nguyên liệu** (`/kho-nguyen-lieu`) *(v1.7, v1.7.1, Mức 2 sửa/xóa 60 phút)* | `Vận hành chi nhánh (Bếp & Kho)`: nhập kho, kiểm kê điều chỉnh, sửa/xóa mềm phiếu nhập trong 60 phút đầu (sau 60 phút chỉ sửa `Ghi chú`), xem tồn/lô tại đúng 1 chi nhánh được gán (ẩn khối Danh mục nguyên liệu).<br>`Chủ shop (Admin)`: toàn quyền mọi chi nhánh + sửa/xóa phiếu nhập theo quy tắc 60 phút + quản lý khối **Danh mục nguyên liệu** (`+ Thêm nguyên liệu`, `Sửa` — v1.7.1).<br>`Kế toán`: chỉ xem/đối soát trên đúng 1 chi nhánh được gán (ẩn khối Danh mục nguyên liệu, ẩn nút `Sửa`/`Xóa` phiếu nhập).<br>`Sale & CSKH`, `Giao hàng`: chặn `AUTH-002`. | **Loading:** Skeleton bảng tồn nguyên liệu + danh sách lô FIFO; khóa nút lưu/xóa (`Đang lưu...`/`Đang xóa...`) khi đang gửi.<br>**Empty:** `"Kho nguyên liệu chưa có phiếu nhập nào"` + nút `+ Nhập kho` (hiện với Vận hành/Admin); danh mục rỗng hiện nhắc `"Chưa có nguyên liệu nào..."` và ô chọn Nguyên liệu hiện gợi ý tiếng Việt theo vai trò.<br>**Error:** `VAL-001`/`VAL-003` khi thiếu/sai số lượng, đơn giá hoặc mã/tên/ĐVT nguyên liệu; `VAL-004` khi ngày nhập tương lai; `BIZ-010` khi thiếu lý do kiểm kê; `BIZ-015` khi sửa phiếu nhập làm khoản chi `OUT` mới vượt số dư kênh quỹ; `BIZ-025` khi trùng mã phiếu nhập/mã hoặc tên nguyên liệu; `BIZ-027` khi điều chỉnh giảm vượt tồn/lô đã hết hoặc xóa/giảm dưới phần đã xuất/đổi trường khóa trên lô đã xuất dùng; `BIZ-028` khi xóa hoặc sửa trường số liệu/nguyên liệu sau quá 60 phút (chỉ cho sửa Ghi chú); `AUTH-002` khi sai vai trò/chi nhánh hoặc Kế toán/Vận hành cố ghi danh mục.<br>**Success:** Tồn tổng theo `(chi nhánh, nguyên liệu)` = tổng `remaining_quantity` của lô nhập FIFO (không quản lý hạn dùng `8A`); phiếu nhập từ `BRANCH_FUND` ghi đúng 1 dòng `cashbook_entries` `INGREDIENT_RECEIPT`; kiểm kê điều chỉnh có lý do; sửa phiếu trong 60 phút ghi bù trừ append-only `cashbook_entries` `INGREDIENT_RECEIPT_REVERSAL` (`source_id = NULL`) và `ingredient_stock_movements` `ADJUSTMENT` (`RECEIPT_UPDATED`); xóa mềm trong 60 phút khi chưa xuất dùng giữ dòng cũ (`deleted_at = NOW()`, `remaining_quantity = 0`), hoàn kho `RECEIPT_DELETED` và hoàn quỹ `IN` nếu `BRANCH_FUND`; sau 60 phút khóa `Xóa` và chỉ mở `Ghi chú` trên form `Sửa`; ghi `audit_logs` `INGREDIENT_RECEIPT_RECORDED` / `INGREDIENT_STOCK_ADJUSTED` / `INGREDIENT_RECEIPT_UPDATED` / `INGREDIENT_RECEIPT_DELETED`; khối Danh mục nguyên liệu (`ADMIN` only — v1.7.1) cho tạo/cập nhật tên, ĐVT, trạng thái và tự làm mới ô chọn `Nguyên liệu *`. | `GET /api/branches` · `GET /api/ingredients` · `POST /api/ingredients` · `PATCH /api/ingredients/:id` · `GET /api/ingredient-receipts` · `POST /api/ingredient-receipts` · `PATCH /api/ingredient-receipts/:id` · `DELETE /api/ingredient-receipts/:id` · `GET /api/ingredient-stock` · `POST /api/ingredient-stock/adjustments` |
| `UC-39` | **SCR-20: Định mức công thức** (`/dinh-muc-cong-thuc`) *(v1.7)* | `Chủ shop (Admin)`: tạo, sửa trực tiếp định mức đang dùng mọi chi nhánh.<br>`Vận hành chi nhánh`: chỉ xem định mức đúng 1 chi nhánh, áp định mức khi lưu mẻ ở `SCR-03`; không sửa.<br>`Kế toán`: chỉ xem trên đúng 1 chi nhánh được gán.<br>`Sale & CSKH`, `Giao hàng`: chặn `AUTH-002`. | **Loading:** Skeleton danh sách định mức + bảng dòng nguyên liệu.<br>**Empty:** `"Chưa có định mức nào cho chi nhánh này"` + nút `+ Tạo định mức` (chỉ Admin).<br>**Error:** `VAL-001`/`VAL-003` khi thiếu sản phẩm/chuẩn ≤ 0/lượng nguyên liệu ≤ 0; `BIZ-025` khi trùng định mức active/tên; `BIZ-026` khi định mức không hợp lệ; `AUTH-002` khi vai trò không phải Admin cố sửa hoặc sai chi nhánh.<br>**Success:** Định mức theo `(chi nhánh, sản phẩm)` với số hộp chuẩn (mặc định 63) và dòng nguyên liệu; seed Sài Gòn gồm 63 hũ đựng, 2 sữa tươi, 2 sữa đặc, 0,5 kg nếp cẩm, 0,8 kg đường, 0,02 kg muối; sửa định mức áp cho mẻ mới, mẻ cũ giữ snapshot `production_batch_ingredients` (`5A`); ghi `audit_logs` `RECIPE_CREATED` / `RECIPE_UPDATED`. | `GET /api/branches` · `GET /api/products/options` · `GET /api/ingredients` · `GET /api/recipes` · `POST /api/recipes` · `GET /api/recipes/:id` · `PATCH /api/recipes/:id` |

---

## 2. Sơ đồ điều hướng (Sitemap) & Ma trận Menu theo vai trò

### 2.1 Sơ đồ điều hướng (Mermaid)

```mermaid
flowchart TD
    SCR01["SCR-01: Đăng nhập (/login)"]
    MENU{"Phân luồng theo Chức vụ x Chi nhánh"}
    AUTH["Chặn truy cập: Thông báo AUTH-002"]

    SCR05["SCR-05: Danh sách Đơn hàng (/don-hang)"]
    SCR06["SCR-06: Tạo / Sửa Đơn hàng (/don-hang/tao)"]
    SCR07["SCR-07: Chi tiết & Soạn / Giao (/don-hang/:id)"]
    SCR04["SCR-04: Tồn kho Tủ lạnh FEFO (/ton-kho)"]
    SCR03["SCR-03: Mẻ nấu & Nhập lô (/me-nau)"]
    SCR08["SCR-08: Đơn giao & Thu tiền (/giao-hang)"]
    SCR02["SCR-02: Sản phẩm & Combo (/san-pham)"]
    SCR09["SCR-09: Báo cáo Lãi lỗ (/bao-cao)"]
    SCR10["SCR-10: Bán tại quầy POS (/ban-tai-quay)"]
    SCR11["SCR-11: Hao hụt & Xuất không thu tiền (/hao-hut)"]
    SCR12["SCR-12: Sổ quỹ & Nộp tiền thu hộ (/quy-chi-nhanh)"]
    SCR13["SCR-13: Chi phí Vận hành chi nhánh (/chi-phi)"]
    SCR14["SCR-14: Chi phí Marketing (/chi-phi-marketing)"]
    SCR15["SCR-15: Nhắc chăm sóc & mua lại (/cham-soc-khach-hang)"]
    SCR16["SCR-16: Quản lý Khách hàng & Hồ sơ 360° (/khach-hang)"]
    SCR17["SCR-17: Nhập tay Đơn hàng lịch sử (/don-hang/lich-su/tao)"]
    SCR18["SCR-18: Tài khoản nhân sự (/tai-khoan)"]
    SCR19["SCR-19: Kho nguyên liệu (/kho-nguyen-lieu)"]
    SCR20["SCR-20: Định mức công thức (/dinh-muc-cong-thuc)"]

    SCR01 -->|"Xác thực thành công"| MENU

    MENU -->|"Admin / Sale / Bếp / Kế toán"| SCR05
    MENU -->|"Admin / Bếp / Sale / Kế toán"| SCR04
    MENU -->|"Admin / Bếp / Kế toán"| SCR03
    MENU -->|"Shipper / Bếp (ghé lấy) / Admin"| SCR08
    MENU -->|"Admin / Sale / Kế toán"| SCR02
    MENU -->|"Admin / Kế toán"| SCR09
    MENU -->|"Admin / Quầy (Sale + Bếp)"| SCR10
    MENU -->|"Admin / Bếp / Kế toán"| SCR11
    MENU -->|"Admin / Kế toán / Bếp / Shipper"| SCR12
    MENU -->|"Admin / Bếp / Kế toán"| SCR13
    MENU -->|"Admin / Kế toán"| SCR14
    MENU -->|"Admin / Sale & CSKH"| SCR15
    MENU -->|"Admin / Sale & CSKH"| SCR16
    MENU -->|"Chỉ Admin (từ SCR-05 / SCR-16)"| SCR17
    MENU -->|"Chỉ Admin"| SCR18
    MENU -->|"Admin / Bếp / Kế toán"| SCR19
    MENU -->|"Admin / Bếp / Kế toán (xem)"| SCR20
    SCR19 -->|"Chọn định mức khi nấu mẻ"| SCR03
    SCR15 -->|"Mở lịch sử / Tạo đơn mới"| SCR06
    SCR15 -->|"Mở Hồ sơ khách 360°"| SCR16
    SCR16 -->|"Tạo đơn mới (prefill SĐT)"| SCR06
    SCR16 -->|"Xem chi tiết đơn hàng"| SCR07
    SCR16 -->|"Nhập đơn lịch sử (Admin)"| SCR17
    SCR10 -->|"Xem chi tiết đơn vừa bán"| SCR07
    SCR04 -->|"Ghi nhận hao hụt / quá hạn"| SCR11
    SCR12 -->|"Xem/duyệt phiếu chi"| SCR13
    MENU -.->|"Truy cập trái quyền hoặc sai chi nhánh"| AUTH

    SCR05 -->|"Bấm Tạo đơn mới / Sửa"| SCR06
    SCR05 -->|"Nhập đơn lịch sử (Admin)"| SCR17
    SCR06 -->|"Lưu thành công / Hủy"| SCR05
    SCR06 -->|"Lưu xong mở chi tiết"| SCR07
    SCR17 -->|"Lưu xong mở chi tiết / về danh sách"| SCR05
    SCR05 -->|"Bấm vào 1 dòng đơn"| SCR07
    SCR07 -->|"Chỉnh sửa đơn chưa thu tiền"| SCR06
    SCR07 -->|"Hết hàng / Cần kiểm tra lô"| SCR04
    SCR07 -->|"Sẵn sàng giao -> mở luồng giao"| SCR08
    SCR08 -->|"Xem chi tiết đơn giao"| SCR07
    SCR04 -->|"Bấm Nhập mẻ nấu mới"| SCR03
    SCR03 -->|"Lưu mẻ mới -> xem lô trong tủ"| SCR04
    SCR05 -->|"Đơn Chờ mẻ mới -> bếp nấu bù"| SCR03
```

### 2.2 Ma trận Menu hiển thị theo 5 vai trò (hỗ trợ kiêm nhiệm Multi-role)

> Với tài khoản **multi-role** (ví dụ Founder mang `Chủ shop (Admin)` + `Vận hành chi nhánh Sài Gòn` + `Giao hàng`), hệ thống hợp nhất quyền theo phép **OR** cho từng phân hệ, nhưng **mỗi thao tác vẫn ràng buộc đúng phạm vi chi nhánh** của chức vụ tương ứng.

| Mục menu & Đường dẫn | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|
| **Sản phẩm & Combo** (`SCR-02`) | Toàn quyền | Chỉ xem giá bán *(ẩn giá vốn)* | Ẩn | Ẩn | Chỉ xem *(gồm giá vốn)* |
| **Mẻ nấu & Nhập lô** (`SCR-03`) | Toàn quyền *(mọi chi nhánh)* | Ẩn | Tạo & xem *(đúng 1 chi nhánh)* | Ẩn | Chỉ xem đối soát |
| **Tồn kho Tủ lạnh** (`SCR-04`) | Toàn quyền *(gộp + tách)* | Chỉ xem tổng khả dụng *(ẩn giá vốn)* | Xem chi tiết lô *(1 chi nhánh)* | Ẩn | Chỉ xem & đối soát giá vốn |
| **Đơn hàng** (`SCR-05`, `SCR-06`, `SCR-07`) | Toàn quyền *(kể cả hủy đơn đã thu)* | Tạo/Sửa/Hủy trước thu tiền | Xem & nhận soạn, xuất FEFO *(1 chi nhánh)* | Ẩn menu chung *(chỉ mở đơn của mình)* | Chỉ xem |
| **Giao & Thu tiền** (`SCR-08`) | Toàn quyền | Ẩn | Xem & thu đơn `Khách tự ghé lấy` *(1 chi nhánh)* | Giao & thu tiền đơn được phân công | Chỉ xem đối soát *(không bấm thu)* |
| **Báo cáo Lãi lỗ** (`SCR-09`) | Xem & Xuất *(3 khối SG/BL/Tổng)* | Ẩn | Ẩn | Ẩn | Xem & Xuất *(chỉ đọc)* |
| **Bán tại quầy (POS)** (`SCR-10`) | Toàn quyền | Hiện khi **kiêm thêm** `Vận hành` *(1 chi nhánh)* | Hiện khi **kiêm thêm** `Sale & CSKH` *(1 chi nhánh)* | Ẩn | Ẩn |
| **Hao hụt & Xuất không thu tiền** (`SCR-11`) *(v1.1)* | Toàn quyền *(mọi chi nhánh)* | Ẩn | Tạo hao hụt & điều chỉnh *(1 chi nhánh)* | Ẩn | Chỉ xem đối soát |
| **Sổ quỹ chi nhánh** (`SCR-12`) *(v1.1)* | Toàn quyền *(mọi chi nhánh)* | Ẩn | Chỉ xem quỹ *(1 chi nhánh)* | Chỉ nộp thu hộ & xem khoản của mình | Xem & đối soát *(mọi chi nhánh)* |
| **Chi phí Vận hành** (`SCR-13`) *(v1.1)* | Toàn quyền *(mọi chi nhánh)* | Ẩn | Lập phiếu chi *(1 chi nhánh)* | Ẩn | Duyệt / Từ chối *(mọi chi nhánh)* |
| **Chi phí Marketing** (`SCR-14`) *(v1.1)* | Toàn quyền | Ẩn | Ẩn | Ẩn | Ghi nhận & phân bổ *(mọi chi nhánh)* |
| **Chăm sóc khách hàng** (`SCR-15`) *(v1.2)* | Toàn quyền *(mọi chi nhánh)* | Xem nhắc của khách mình phụ trách *(phạm vi CN)* | Ẩn | Ẩn | Ẩn |
| **Khách hàng** (`SCR-16`) *(v1.3)* | Toàn quyền *(mọi chi nhánh, đổi phụ trách, ẩn danh)* | Xem trong chi nhánh, tạo/nhập CSV, sửa khách mình phụ trách | Ẩn | Ẩn | Ẩn |
| **Nhập tay Đơn hàng lịch sử** (`SCR-17`, nút trên `SCR-05`/`SCR-16`) *(v1.4)* | Toàn quyền *(mọi chi nhánh)* | Ẩn | Ẩn | Ẩn | Ẩn |
| **Tài khoản nhân sự** (`SCR-18`) *(v1.5)* | Toàn quyền *(mọi chi nhánh)* | Ẩn | Ẩn | Ẩn | Ẩn |
| **Kho nguyên liệu** (`SCR-19`) *(v1.7)* | Toàn quyền *(mọi chi nhánh)* | Ẩn | Nhập kho, kiểm kê, xem tồn *(1 chi nhánh)* | Ẩn | Chỉ xem đối soát *(1 chi nhánh)* |
| **Định mức công thức** (`SCR-20`) *(v1.7)* | Toàn quyền *(tạo/sửa mọi chi nhánh)* | Ẩn | Chỉ xem & áp định mức *(1 chi nhánh)* | Ẩn | Chỉ xem *(1 chi nhánh)* |

> **Ghi chú điều hướng Sidebar (v1.1, v1.2, v1.3 & v1.4):** Sidebar trái chia **3 nhóm** accordion (`Bán hàng`, `Kho & Sản xuất`, `Tài chính`), trong đó `SCR-13` (`/chi-phi`) và `SCR-14` (`/chi-phi-marketing`) gộp dưới mục **Chi phí** kèm thanh tab chuyển đổi và hỗ trợ thu gọn sidebar trên desktop; từ v1.2 bổ sung `SCR-15` (`Chăm sóc khách hàng`) và từ v1.3 bổ sung `SCR-16` (`Khách hàng`) vào nhóm **Bán hàng** (hiển thị cho `ADMIN` và `SALE_CSKH`); từ v1.4 bổ sung nút `+ Nhập đơn lịch sử` (rẽ sang `SCR-17`) trên `SCR-05` và `SCR-16` (chỉ hiển thị cho `ADMIN`); từ v1.5 bổ sung mục `SCR-18` (`Tài khoản nhân sự` — `/tai-khoan`) chỉ hiển thị cho `ADMIN` (vị trí nhóm menu sẽ chốt cùng Chủ dự án khi duyệt kế hoạch); từ v1.7 bổ sung `SCR-19` (`Kho nguyên liệu` — `/kho-nguyen-lieu`) và `SCR-20` (`Định mức công thức` — `/dinh-muc-cong-thuc`) vào nhóm **Kho & Sản xuất**.

---

## 3. Kiểm tra chéo (Cross-check)

### 3.1 Kiểm tra Use Case → Màn hình
- **BẢN ĐẦU v1.0 (8 UC Must):**
  - `UC-01` (Đăng nhập hệ thống) → `SCR-01` ✅
  - `UC-02` (Thiết lập & cập nhật sản phẩm, combo) → `SCR-02` ✅
  - `UC-04` (Ghi nhận mẻ nấu & nhập kho theo lô) → `SCR-03` ✅
  - `UC-06` (Theo dõi tồn kho tủ lạnh theo lô) → `SCR-04` ✅
  - `UC-09` (Tạo, cập nhật và hủy đơn hàng) → `SCR-05`, `SCR-06`, `SCR-07`, `SCR-10` ✅
  - `UC-14` (Soạn và giao đơn hàng) → `SCR-05`, `SCR-07`, `SCR-08`, `SCR-10` ✅
  - `UC-16` (Thu tiền đơn hàng) → `SCR-07`, `SCR-08`, `SCR-10` ✅
  - `UC-32` (Xem báo cáo lãi lỗ theo chi nhánh và tổng) → `SCR-09` ✅
  → **Kết quả:** **8 / 8 Use Case Must đều đã có màn hình phủ đủ luồng chính và ngoại lệ.**
- **PHẠM VI v1.1 (4 UC mới):**
  - `UC-07` (Ghi nhận hao hụt và xuất không thu tiền) → `SCR-11` ✅
  - `UC-31` (Theo dõi thu chi quỹ chi nhánh) → `SCR-12` ✅
  - `UC-29` (Ghi nhận chi phí vận hành chi nhánh) → `SCR-13` ✅
  - `UC-30` (Ghi nhận chi phí marketing theo chi nhánh) → `SCR-14` ✅
  → **Kết quả:** **4 / 4 Use Case v1.1 đều đã có màn hình phủ đủ luồng chính và ngoại lệ.**
- **PHẠM VI v1.2:**
  - `UC-25` (Nhắc gọi khách hàng mua lại) → `SCR-15` ✅
  - `UC-26` (Cập nhật kết quả chăm sóc khách hàng) → `SCR-15` (kèm trang hồ sơ `/cham-soc-khach-hang/khach-hang/[id]`) ✅
  → **Kết quả:** **2 / 2 Use Case v1.2 đã có màn hình phủ đủ luồng chính và ngoại lệ.**
- **PHẠM VI v1.3:**
  - `UC-35` (Quản lý hồ sơ & danh sách khách hàng) → `SCR-16` (`/khach-hang`, `/khach-hang/[id]`) ✅
  - `UC-36` (Nhập danh sách khách hàng sẵn có & Ẩn danh Cách A) → `SCR-16` ✅
  → **Kết quả:** **2 / 2 Use Case v1.3 đã có màn hình phủ đủ luồng chính và ngoại lệ.**
- **PHẠM VI v1.4:**
  - `UC-37` (Nhập tay đơn hàng lịch sử) → `SCR-17` (`/don-hang/lich-su/tao`) + lối vào trên `SCR-05`/`SCR-16` ✅
  → **Kết quả:** **1 / 1 Use Case v1.4 đã có màn hình phủ đủ luồng chính và ngoại lệ.**
- **PHẠM VI v1.5:**
  - `UC-33` (Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ) → `SCR-18` (`/tai-khoan`) ✅
  → **Kết quả:** **1 / 1 Use Case v1.5 đã có màn hình phủ đủ luồng chính và ngoại lệ.**
- **PHẠM VI v1.7:**
  - `UC-38` (Nhập kho & tồn kho nguyên liệu theo chi nhánh) → `SCR-19` (`/kho-nguyen-lieu`) ✅
  - `UC-39` (Định mức công thức mẻ nấu theo chi nhánh) → `SCR-20` (`/dinh-muc-cong-thuc`) ✅
  → **Kết quả:** **2 / 2 Use Case v1.7 đã có màn hình phủ đủ luồng chính và ngoại lệ.**

### 3.2 Kiểm tra Màn hình → Use Case
- `SCR-01` → `UC-01` ✅
- `SCR-02` → `UC-02` ✅
- `SCR-03` → `UC-04` ✅
- `SCR-04` → `UC-06` ✅
- `SCR-05` → `UC-09`, `UC-14` ✅
- `SCR-06` → `UC-09` ✅
- `SCR-07` → `UC-09`, `UC-14`, `UC-16` ✅
- `SCR-08` → `UC-14`, `UC-16` ✅
- `SCR-09` → `UC-32` ✅
- `SCR-10` → `UC-09`, `UC-14`, `UC-16` ✅
- `SCR-11` → `UC-07` ✅
- `SCR-12` → `UC-31` ✅
- `SCR-13` → `UC-29` ✅
- `SCR-14` → `UC-30` ✅
- `SCR-15` → `UC-25`, `UC-26` ✅
- `SCR-16` → `UC-35`, `UC-36` ✅
- `SCR-17` → `UC-37` ✅
- `SCR-18` → `UC-33` ✅
- `SCR-19` → `UC-38` ✅
- `SCR-20` → `UC-39` ✅
→ **Kết quả:** **0 màn hình mồ côi** (mọi màn hình `SCR-01`..`SCR-20` đều ánh xạ vào 20 UC thuộc phạm vi v1.0 + v1.1 + v1.2 + v1.3 + v1.4 + v1.5 + v1.7).

### 3.3 Kiểm tra rò rỉ phạm vi (Bản sau / Won't)
- **Không** có màn hình cho `UC-03` (Quản lý chi nhánh), `UC-08` (Cảnh báo hạn cron), `UC-12` (Giảm giá người quen), `UC-18` (Đơn vị vận chuyển ngoài), `UC-19..24` (Gói tháng), `UC-34` (Màn hình xem nhật ký nhạy cảm).
- Các dữ liệu nền (`seed` 5 founder + 2 chi nhánh SG/BL, `log nền UC-34`) không lộ thành màn hình riêng.

---

## 4. Wireframe mức thấp (Low-fidelity) & Đánh số từng nút bấm

> **Quy ước ký hiệu:** Mỗi màn hình có đúng **1 nút chính (`Chính`)**, các nút còn lại là **nút phụ (`Phụ`)** hoặc **nút nguy hiểm (`Nguy hiểm`)**. Số hiệu `[1]`, `[2]`, `[3]`... khớp 1-1 với bản mẫu HTML tại [docs/wireframe/index.html](wireframe/index.html).

---

### SCR-01: Đăng nhập (`/login`) — `UC-01`

```text
+------------------------------------------------------------------+
|  NHỮNG CÔ GÁI — Hệ thống vận hành nội bộ                        |
+------------------------------------------------------------------+
|                                                                  |
|    +--------------------------------------------------------+    |
|    |  ĐĂNG NHẬP HỆ THỐNG                                    |    |
|    |                                                        |    |
|    |  Tài khoản / SĐT / Email *                             |    |
|    |  [__________________________________________________]  |    |
|    |                                                        |    |
|    |  Mật khẩu *                                            |    |
|    |  [____________________________________]  ([1] Hiện MK) |    |
|    |                                                        |    |
|    |  [Vùng báo lỗi: VAL-001 / Sai thông tin / Khóa 15p]    |    |
|    |                                                        |    |
|    |  [ [2] Đăng nhập ]                                     |    |
|    +--------------------------------------------------------+    |
|                                                                  |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Hiện / Ẩn mật khẩu | Phụ | Tất cả | Bật/tắt hiển thị ký tự mật khẩu ở ô nhập |
| `[2]` | Đăng nhập | Chính | Tất cả | Kiểm tra rỗng (`VAL-001`) → xác thực (`UC-01`) → chuyển về màn hình mặc định của vai trò |

> **Hành vi bảo vệ phiên (`SCR-01` & `AdminLayout`):**
> - **Đã có phiên hợp lệ mở `/login`:** ẩn form trong lúc dò phiên (*"Đang kiểm tra phiên đăng nhập..."*) → tự chuyển hướng về màn hình làm việc mặc định theo vai trò.
> - **Chưa đăng nhập mở trực tiếp trang nội bộ (`/don-hang`, ...):** `AdminLayout` ẩn khung trang nội bộ trong lúc kiểm tra (không nháy giao diện, không gọi API trang con) → chuyển về `/login` **sạch** (không gắn `?reason=expired`, không hiện `AUTH-001`).
> - **Hết phiên khi đang thao tác trên trang nội bộ (refresh token thất bại):** chuyển về `/login?reason=expired` kèm thông báo `AUTH-001`.

---

### SCR-02: Danh mục Sản phẩm & Combo (`/san-pham`) — `UC-02`

```text
+------------------------------------------------------------------+
| [Menu bên trái] | DANH MỤC SẢN PHẨM & COMBO      [ [1] + Thêm SP ]|
|                 |------------------------------------------------|
|                 | Bảng 1: Sản phẩm                               |
|                 | Mã | Tên SP | Hạn | Giá bán | Giá vốn* | TT |  |
|                 | SP01| Sữa chua nếp cẩm| 9d | 9.000đ | 4.500đ | |
|                 |      Đang bán         | [2] Sửa | [3] Ngưng bán |
|                 |------------------------------------------------|
|                 | Bảng 2: Cấu hình Combo        [ [4] + Thêm Combo ]|
|                 | Tên combo | Số hộp mua | Giá bán | Hộp tặng |  |
|                 | Combo 5   | 5 hộp      | 45.000đ | 0 hộp    |  |
|                 | Combo 10  | 10 hộp     | 90.000đ | 1 hộp    |  |
|                 | Combo 20  | 20 hộp     |180.000đ | 3 hộp    |  |
|                 |           |            |         | [5] Sửa  |  |
|                 |------------------------------------------------|
|                 | Modal Thêm/Sửa SP hoặc Combo: [ [6] Lưu ] [7] Hủy|
+------------------------------------------------------------------+
* Cột Giá vốn ẩn hoàn toàn với Sale & CSKH; nút [1][2][3][4][5] chỉ hiện với Admin.
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Thêm sản phẩm | Chính | `Chủ shop (Admin)` | Mở form tạo mới sản phẩm (`VAL-001` khi tên trống/sai kiểu, `BIZ-001` khi tên trùng, `VAL-003` khi giá ≤ 0) |
| `[2]` | Sửa (trên dòng SP) | Phụ | `Chủ shop (Admin)` | Mở form chỉnh sửa tên, hạn dùng, giá bán, giá vốn |
| `[3]` | Ngưng bán / Xóa | Nguy hiểm | `Chủ shop (Admin)` | Nếu SP đang có đơn `Chờ soạn` → chặn xóa (`BIZ-002`), chuyển `Ngưng bán` |
| `[4]` | + Thêm Combo | Phụ | `Chủ shop (Admin)` | Mở form tạo combo mới (số hộp mua, giá bán, số hộp tặng ≥ 0) |
| `[5]` | Sửa (trên dòng Combo) | Phụ | `Chủ shop (Admin)` | Sửa cấu hình số hộp, giá combo, số hộp tặng kèm |
| `[6]` | Lưu cấu hình | Chính (trong modal) | `Chủ shop (Admin)` | Lưu thay đổi (áp dụng cho mẻ/đơn sau) và ghi log nền `UC-34` |
| `[7]` | Hủy / Đóng | Phụ (trong modal) | `Chủ shop (Admin)` | Đóng modal không lưu thay đổi |

---

### SCR-03: Ghi nhận Mẻ nấu & Nhập lô (`/me-nau`) — `UC-04`

```text
+------------------------------------------------------------------+
| [Menu] | GHI NHẬN MẺ NẤU & NHẬP LÔ                              |
|        |---------------------------------------------------------|
|        | FORM NHẬP MẺ MỚI (Vận hành khóa 1 chi nhánh; Admin chọn)|
|        | Chi nhánh: [ Sài Gòn (khóa nếu là Bếp SG) ]             |
|        | Sản phẩm * : [ Sữa chua nếp cẩm (hạn 9 ngày) v ]        |
|        | Ngày nấu * : [ 2026-12-13 ]   Số hộp thành phẩm * : [64]|
|        | Chi phí NL*: [ 250000 ] VND   Nguồn chi: [Quỹ CN v]     |
|        | Nơi mua / Ghi chú: [ Bách Hóa Xanh ...                ] |
|        | -> Dự kiến: Hạn 22/12/2026 · Giá vốn: 3.906 đ/hộp       |
|        | [ [1] Lưu mẻ nấu & Nhập tủ ]   [ [2] Làm mới form ]     |
|        |---------------------------------------------------------|
|        | LỊCH SỬ MẺ NẤU GẦN ĐÂY     [ [3] Xem tủ lạnh FEFO -> ]  |
|        | Mã lô | CN | SP | Ngày nấu | Hạn dùng | SL | Chi phí |GV/hộp|
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Lưu mẻ nấu & Nhập tủ | Chính | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Validate `VAL-001` (thiếu SP/ngày nấu), `VAL-003` (số hộp > 0, chi phí > 0), `VAL-004` (ngày ≤ hôm nay), cảnh báo nếu chi phí lệch định mức 4.500đ/hộp → tạo lô mới & cộng vào `SCR-04` |
| `[2]` | Làm mới form | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Xóa các trường vừa nhập về mặc định |
| `[3]` | Xem tủ lạnh FEFO → | Phụ | `Vận hành`, `Admin`, `Kế toán` | Chuyển sang `SCR-04` để kiểm tra lô vừa nhập |

---

### SCR-04: Tồn kho Tủ lạnh (FEFO) (`/ton-kho`) — `UC-06`

```text
+------------------------------------------------------------------+
| [Menu] | TỒN KHO TỦ LẠNH (FEFO)        [ [1] + Ghi nhận mẻ nấu ] |
|        |---------------------------------------------------------|
|        | Lọc chi nhánh (Admin): [ Tất cả v ]   [ [2] Tải lại ]   |
|        |---------------------------------------------------------|
|        | +-----------------+ +-----------------+ +--------------+ |
|        | | TỒN KHẢ DỤNG*   | | SẮP HẾT HẠN ≤2d | | ĐÃ QUÁ HẠN   | |
|        | |     58 hộp      | |     12 hộp      | |   5 hộp (ẩn) | |
|        | +-----------------+ +-----------------+ +--------------+ |
|        | * Tồn khả dụng chỉ tính lô Còn hạn + Sắp hết hạn.       |
|        |---------------------------------------------------------|
|        | BẢNG CHI TIẾT LÔ (Sắp xếp hạn dùng gần nhất trước)      |
|        | Mã lô | SP | Ngày nấu | Hết hạn | Còn lại | Nhập | Còn | Trạng thái | Giá vốn** |
|        | L01 | SCNC | 03/12 | 12/12 | Quá 1d | 64 | 5 | [Đã quá hạn] | 4.500đ |
|        | L02 | SCNC | 05/12 | 14/12 | Còn 1d | 63 |12 | [Sắp hết hạn]| 3.968đ |
|        | L03 | SCNC | 11/12 | 20/12 | Còn 7d | 64 |46 | [Còn hạn]    | 3.906đ |
+------------------------------------------------------------------+
** Sale & CSKH chỉ thấy thẻ Tồn khả dụng & số hộp, ẩn cột Giá vốn và nút [1].
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Ghi nhận mẻ nấu | Chính | `Vận hành`, `Chủ shop (Admin)` | Chuyển sang `SCR-03` để nấu/nhập thêm lô mới |
| `[2]` | Tải lại | Phụ | `Vận hành`, `Admin`, `Sale`, `Kế toán` | Làm mới dữ liệu tồn kho theo lô và tính lại ngày hết hạn |

---

### SCR-05: Danh sách Đơn hàng (`/don-hang`) — `UC-09`, `UC-14`

```text
+------------------------------------------------------------------+
| [Menu] | DANH SÁCH ĐƠN HÀNG            [ [1] + Tạo đơn mới ]     |
|        |---------------------------------------------------------|
|        | Chip trạng thái:                                        |
|        | [2]Tất cả | Chờ soạn | Chờ mẻ mới | Sẵn sàng | Đang giao| Hoàn tất | Đã hủy |
|        | Tìm SĐT / Tên / Mã đơn: [____________] CN: [Sài Gòn v]  |
|        |---------------------------------------------------------|
|        | Mã đơn | Khách & SĐT | CN | Sản phẩm | Tổng xuất | Freeship | Người soạn | Trạng thái | Hành động |
|        | DH-010 | Lan · 0901..| SG | Combo 10 | 11 hộp | [Freeship đầu] | Chưa có | Chờ soạn | [3] Xem / [4] Sửa |
|        | DH-011 | Minh · 098..| SG | Combo 20 | 23 hộp | — | — | Chờ mẻ mới | [3] Xem / [5] Nấu bù |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Tạo đơn mới | Chính | `Sale & CSKH`, `Chủ shop (Admin)` | Mở `SCR-06` tạo đơn hàng mới |
| `[2]` | Chip lọc trạng thái | Phụ | `Admin`, `Sale`, `Vận hành`, `Kế toán` | Lọc bảng đơn theo trạng thái (`Tất cả`, `Chờ soạn`, `Chờ mẻ mới`, `Sẵn sàng giao`, `Đang giao`, `Hoàn tất`, `Đã hủy`) |
| `[3]` | Xem chi tiết | Phụ | `Admin`, `Sale`, `Vận hành`, `Kế toán` | Mở `SCR-07` chi tiết đơn hàng |
| `[4]` | Sửa đơn | Phụ | `Sale & CSKH`, `Chủ shop (Admin)` | Mở `SCR-06` ở chế độ sửa (khóa nếu đơn đã `Hoàn tất` / `Đã hủy`) |
| `[5]` | Nấu bù → Mẻ nấu | Phụ | `Vận hành`, `Chủ shop (Admin)` | Chuyển nhanh sang `SCR-03` khi thấy đơn `Chờ mẻ mới` |

> **Ghi chú hiển thị ngày ở cột `Mã đơn` (`SCR-05`):** Đơn lịch sử (`is_historical = true`) hiển thị `Ngày mua: dd/MM/yyyy` (lấy từ `paid_at`, bỏ giờ `12:00` mặc định); đơn thường giữ `HH:mm dd/MM/yyyy` (lấy từ `created_at`).

---

### SCR-06: Tạo / Sửa Đơn hàng (`/don-hang/tao`, `/don-hang/:id/sua`) — `UC-09`

```text
+------------------------------------------------------------------+
| [Menu] | [ [1] <- Quay lại ]  TẠO ĐƠN HÀNG MỚI                   |
|        |---------------------------------------------------------|
|        | 1. THÔNG TIN KHÁCH & CHI NHÁNH PHỤC VỤ                  |
|        | Chi nhánh*: [ Sài Gòn v ] (Bảo Lộc: Chưa khai trương)   |
|        | SĐT*: [0903111222______]  (gõ >=3 số hoặc tên để gợi ý) |
|        |   +-- GỢI Ý KHÁCH (tối đa 5, bấm 1 dòng để điền) ------+ |
|        |   | Chị Thảo  · 0903111222 · 4/5 lần · Đủ tặng 2 hũ | |
|        |   | Chị Lan   · 0901234567 · 1/5 lần                 | |
|        |   +--------------------------------------------------+ |
|        | Tên khách*: [ Chị Thảo______ ]  (tự điền khi chọn SĐT) |
|        |--- THẺ TÍCH ĐIỂM (tự tra cứu khi đủ 10 số SĐT) ---------|
|        | [ KHÁCH MỚI: 0/5 lần ] -> bắt buộc nhập tên để tạo hồ sơ |
|        |  (hoặc) Chị Thảo - 0903111222 · THẺ: 4/5 lần tích        |
|        |  Lịch sử mua gần nhất:                                  |
|        |   - ORD-SG-20261201 (10 hũ, Hoàn tất)                   |
|        |   - ORD-SG-20261207 ( 5 hũ, Hoàn tất)                   |
|        |  [[ĐƠN THỨ 5 · TỰ ĐỘNG]]                                |
|        |  Đơn có ≥ 5 hũ trả tiền → hệ thống tự tặng 2 hũ         |
|        |  (thẻ vẫn 4/5, chỉ về 0/5 khi thu tiền hoàn tất)        |
|        | Phương thức: (o) Giao xe máy   ( ) Khách tự ghé lấy     |
|        | Địa chỉ*: [___________________________________________] |
|        | Giờ giao: [___________]  Người phụ trách: [__________]  |
|        |---------------------------------------------------------|
|        | 2. CHỌN SẢN PHẨM / COMBO        [ [2] + Thêm dòng SP ]  |
|        | [ Combo 10 (90.000đ, tặng 1) v ] SL:[1] -> 10+1=11 hộp  |
|        |---------------------------------------------------------|
|        | 3. ĐỐI CHIẾU TỒN KHO & FREESHIP                         |
|        | - Tồn khả dụng Sài Gòn: 58 hộp -> [ ĐỦ HÀNG ]           |
|        |   (Nếu thiếu: hiện box chọn [x] Hẹn giao ngày sau + Ngày)|
|        | - Freeship đơn đầu: [ Có - SĐT chưa có đơn Hoàn tất ]   |
|        | - Tổng cộng: Tính tiền 10 · Tặng combo 1 · Tặng thẻ 2   |
|        |   Thực xuất: 13 hộp · Thành tiền: 90.000đ · Ship: 0đ    |
|        |---------------------------------------------------------|
|        | [ [3] Hủy bỏ ]                  [ [4] Lưu đơn hàng ]    |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | ← Quay lại | Phụ | `Sale & CSKH`, `Chủ shop (Admin)` | Trở về `SCR-05` |
| `[2]` | + Thêm dòng sản phẩm | Phụ | `Sale & CSKH`, `Chủ shop (Admin)` | Thêm dòng chọn SP/Combo (hoặc nút xóa dòng) |
| `[3]` | Hủy bỏ | Phụ | `Sale & CSKH`, `Chủ shop (Admin)` | Hủy thao tác nhập, quay về `SCR-05` |
| `[4]` | Lưu đơn hàng | Chính | `Sale & CSKH`, `Chủ shop (Admin)` | Validate `VAL-001`..`VAL-004` (theo bảng mã lỗi) + kiểm tra trùng SĐT trong ngày (`BIZ-011`) + kiểm tra đổi thưởng (`BIZ-012`, `BIZ-013`) + kiểm tra tồn khả dụng CN (`BIZ-004`, đã tính đủ 2 hũ tặng tích điểm) → lưu `Chờ soạn` hoặc `Chờ mẻ mới` và mở `SCR-07` |
| `[5]` | Khối `ĐƠN THỨ 5 · TỰ ĐỘNG` | Chỉ hiển thị | — | **Không có nút tick tay.** Hiện khi `loyalty_stamp_count = 4` **và** đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền **và** khách chưa có đơn đang mở mang hộp tặng; hệ thống gắn `loyalty_bonus_quantity = 2` khi lưu đơn nhưng **không** đổi `loyalty_stamp_count` (vẫn `4/5`). Chưa đủ điều kiện mà vẫn gửi lên → không ở `4/5` hoặc đã có đơn mở mang hộp tặng: `BIZ-012`; chưa đủ 5 hũ *Sữa chua nếp cẩm* trả tiền: `BIZ-013` |

---

### SCR-07: Chi tiết & Soạn / Giao đơn hàng (`/don-hang/:id`) — `UC-09`, `UC-14`, `UC-16`

```text
+------------------------------------------------------------------+
| [Menu] | [ [1] <- Danh sách ]  ĐƠN #DH-010  [Chờ soạn] [Freeship]|
|        |---------------------------------------------------------|
|        | KHỐI A: Thông tin đơn & Khách hàng                      |
|        | Khách: Chị Lan (0901234567) · CN: Sài Gòn · Giao xe máy |
|        | Hộp tính tiền: 10 · Tặng combo: 1 · Tặng tích điểm: 2  |
|        | Tổng thực xuất: 13 hộp                                  |
|        | Tổng thu: 90.000đ · Thanh toán: Chưa thanh toán         |
|        | [ [2] Sửa đơn ]  [ [3] Hủy đơn ]                        |
|        |---------------------------------------------------------|
|        | KHỐI B: Soạn đơn & Xuất kho FEFO (chống soạn trùng)     |
|        | Người đang soạn: (Chưa có) -> [ [4] Nhận soạn đơn ]     |
|        | Đề xuất xuất FEFO (bỏ qua lô quá hạn):                  |
|        |   - L02 (hạn 14/12): xuất 5 hộp                         |
|        |   - L03 (hạn 20/12): xuất 6 hộp                         |
|        | Phương thức giao: [ Nhân viên đi xe máy giao v ]        |
|        | Phân công Shipper: [ Anh Tuấn (Shipper SG) v ]          |
|        | [ [5] Xác nhận xuất FEFO & Sẵn sàng giao ]              |
|        |---------------------------------------------------------|
|        | KHỐI C: Lịch sử xuất lô & Giao nhận                     |
|        | (Chỉ hiện nếu đơn Khách tự ghé lấy ở Sẵn sàng giao:     |
|        |  [ [6] Thu tiền tại quầy & Hoàn tất ] )                 |
|        | (Hoặc link [ [7] Mở màn hình Giao & Thu tiền -> ] )     |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | ← Danh sách | Phụ | Tất cả vai trò xem được đơn | Quay lại `SCR-05` (hoặc `SCR-08` nếu vào từ shipper) |
| `[2]` | Sửa đơn | Phụ | `Sale & CSKH`, `Chủ shop (Admin)` | Mở `SCR-06` sửa đơn (khóa khi đơn đã `Hoàn tất` / `Đã hủy`) |
| `[3]` | Hủy đơn | Nguy hiểm | `Sale` (chưa thu tiền), `Admin` (mọi đơn chưa hoàn tất, kể cả đã thu) | Mở ô nhập lý do hủy; nếu Sale hủy đơn đã thu tiền → trả `AUTH-002` |
| `[4]` | Nhận soạn đơn | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Khóa đơn cho đích danh người bấm để chống soạn trùng (`BIZ-006` nếu người khác đã nhận) |
| `[5]` | Xác nhận xuất FEFO & Sẵn sàng giao | Chính | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Trừ tồn kho các lô còn hạn theo FEFO (gồm hộp tặng), ghi lịch sử xuất lô và chuyển đơn sang `Sẵn sàng giao` |
| `[6]` | Thu tiền tại quầy & Hoàn tất | Phụ (hiện khi `Khách tự ghé lấy`) | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Xác nhận hình thức thanh toán (`Tiền mặt` / `Chuyển khoản`) + số thực thu → chốt `Đã thanh toán` & `Hoàn tất` |
| `[7]` | Mở màn hình Giao & Thu tiền | Phụ | `Giao hàng`, `Vận hành`, `Admin` | Chuyển sang `SCR-08` |

---

### SCR-08: Đơn giao & Thu tiền (Shipper / Ghé lấy) (`/giao-hang`) — `UC-14`, `UC-16`

```text
+------------------------------------------------------------------+
| [Menu] | ĐƠN GIAO & THU TIỀN (Mobile-first)                      |
|        |---------------------------------------------------------|
|        | Tab: [1] Chờ giao / Đang giao  |  Đã hoàn tất hôm nay   |
|        |---------------------------------------------------------|
|        | +-----------------------------------------------------+ |
|        | | #DH-012 · Sẵn sàng giao · Xe máy giao (Anh Tuấn)   | |
|        | | Khách: Anh Hùng · 0909888777 · Q.3, TP.HCM         | |
|        | | SL: 11 hộp (10+1 tặng) · Freeship đơn đầu          | |
|        | | Cần thu: 90.000đ · Chưa thanh toán                 | |
|        | | [ [2] Bắt đầu giao ]  [ [3] Xem chi tiết ]         | |
|        | +-----------------------------------------------------+ |
|        | +-----------------------------------------------------+ |
|        | | #DH-009 · Đang giao · Xe máy giao (Anh Tuấn)       | |
|        | | Cần thu: 180.000đ                                  | |
|        | | Hình thức: (o) Tiền mặt  ( ) Chuyển khoản          | |
|        | | Thực thu (VND): [ 180000 ]  Ghi chú: [__________]  | |
|        | | [ [4] Xác nhận thu tiền & Hoàn tất ] [ [5] Giao thất bại ]|
|        | +-----------------------------------------------------+ |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Tab lọc (Chờ giao / Hoàn tất) | Phụ | `Giao hàng`, `Vận hành`, `Admin`, `Kế toán` | Chuyển đổi danh sách đơn đang cần xử lý và đơn đã chốt hôm nay |
| `[2]` | Bắt đầu giao | Phụ | `Giao hàng` (đơn của mình), `Admin` | Chuyển đơn `Sẵn sàng giao` → `Đang giao` (chặn `AUTH-002` nếu Bếp không kiêm Shipper bấm cho đơn ship tận nơi) |
| `[3]` | Xem chi tiết | Phụ | `Giao hàng` (đơn của mình), `Vận hành`, `Admin`, `Kế toán` | Mở `SCR-07` để xem lịch sử xuất lô và thông tin đơn |
| `[4]` | Xác nhận thu tiền & Hoàn tất | Chính | `Giao hàng` (đơn của mình), `Vận hành` (ghé lấy), `Admin` | Validate số tiền ≥ 0 & hình thức `Tiền mặt`/`Chuyển khoản` → chốt `Đã thanh toán` & `Hoàn tất` (nếu đã thu trước đó → chặn `BIZ-008`) |
| `[5]` | Giao thất bại | Nguy hiểm | `Giao hàng` (đơn của mình), `Admin` | Chuyển trạng thái `Giao thất bại` và ghi hướng xử lý (nhập hoàn lại tủ / chuyển bếp hủy) |

---

### SCR-09: Báo cáo Lãi lỗ (`/bao-cao`) — `UC-32`

```text
+------------------------------------------------------------------+
| [Menu] | BÁO CÁO LÃI LỖ THEO CHI NHÁNH        [ [1] Xuất báo cáo ]|
|        |---------------------------------------------------------|
|        | Kỳ báo cáo: [Tháng này v] Từ [2026-12-01] Đến [2026-12-31] [ [2] Xem ]|
|        |---------------------------------------------------------|
|        | [!] CẢNH BÁO (E4): Các khoản chi phí Bản sau (Hao hụt   |
|        | UC-07, Vận hành UC-29, Marketing UC-30) hiện mặc định 0đ|
|        |---------------------------------------------------------|
|        | +--------------------+ +----------------+ +------------+ |
|        | | CHI NHÁNH SÀI GÒN  | | CHI NHÁNH B.LỘC| | TỔNG HỢP   | |
|        | | DT thực thu: 540k  | | Chưa khai trương| | DT:  540k  | |
|        | | Giá vốn (+tặng):270k| | Mọi chỉ số: 0đ | | GV:  270k  | |
|        | | CP Bản sau:    0đ  | |                | | CP:    0đ  | |
|        | | LÃI RÒNG:    270k  | | LÃI RÒNG:  0đ  | | LÃI: 270k  | |
|        | +--------------------+ +----------------+ +------------+ |
|        |---------------------------------------------------------|
|        | BẢNG BÓC TÁCH CHI TIẾT CẤU PHẦN (Chỉ đọc — 5 founder)  |
|        | Chỉ tiêu | Sài Gòn | Bảo Lộc | Tổng hợp                 |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Xuất báo cáo (CSV/PDF) | Phụ | `Chủ shop (Admin)`, `Kế toán` | Tải tệp báo cáo theo kỳ đang chọn và ghi nhận người xuất + thời điểm |
| `[2]` | Xem báo cáo | Chính | `Chủ shop (Admin)`, `Kế toán` | Kiểm tra `Từ ngày ≤ Đến ngày` (`VAL-005`) → tổng hợp 3 khối `Sài Gòn`, `Bảo Lộc`, `Tổng hợp` |

---

### SCR-10: Bán tại quầy — POS gọn (`/ban-tai-quay`) — `UC-09`, `UC-14`, `UC-16`

```text
+------------------------------------------------------------------+
| [Menu] | BÁN TẠI QUẦY (POS GỌN)                 [ [1] Đơn hôm nay ]|
|        |---------------------------------------------------------|
|        | Chi nhánh: [ Sài Gòn v ]  Tồn khả dụng tủ: 42 hộp       |
|        |---------------------------------------------------------|
|        | CHỌN MÓN (1 CHẠM)        | KHÁCH HÀNG                    |
|        | [2] 1 hũ lẻ  · 9.000đ    | [ ] Khách vãng lai (không SĐT)|
|        | [3] Combo 5 · 45.000đ    | SĐT*: [_______________]       |
|        | [4] Combo 10 (+1)·90.000đ|   +-- GỢI Ý (tối đa 5) ------+|
|        | [5] Combo 20 (+3)·180.000|   | Chị Thảo ·0903111222 ·4/5||
|        |--------------------------|   | Chị Lan  ·0901234567 ·1/5||
|        | GIỎ ĐANG CHỌN            |   +-------------------------+|
|        | Combo 10   x1  [-][+][x] | Tên khách: [ Chị Thảo____ ]   |
|        |                          | THẺ: 4/5 lần                  |
|        |                          | [[ĐƠN THỨ 5 · TỰ ĐỘNG]]       |
|        |                          | Giỏ ≥ 5 hũ trả tiền → tặng 2 |
|        |                          | (thẻ 0/5 sau khi thu tiền)    |
|        |                          |-------------------------------|
|        |                          | Hộp tính tiền:            10  |
|        |                          | Hộp tặng combo (0đ):       1  |
|        |                          | Hộp tặng thẻ (0đ):         2  |
|        |                          | Tổng xuất tủ:             13  |
|        |                          | TỔNG THU:          90.000 đ   |
|        |                          | (o) Tiền mặt  ( ) Chuyển khoản|
|        |                          | [6] THU TIỀN & XUẤT TỦ NGAY   |
|        |                          | v1.0: chưa in bill nhiệt,      |
|        |                          | chưa quản lý mở/đóng két ca   |
|        |---------------------------------------------------------|
|        | [OK] ORD-SG-20261214-008 · Đã thu 90.000đ · Thẻ 1/5 lần |
|        |      -> [7] Xem chi tiết đơn vừa bán                     |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Đơn hôm nay | Phụ | `Chủ shop (Admin)`, quầy kiêm 2 vai trò | Mở `SCR-05` lọc sẵn đơn `SELF_PICKUP` của chi nhánh trong hôm nay |
| `[2]`–`[5]` | 1 hũ lẻ / Combo 5 / Combo 10 / Combo 20 | Chính | `Chủ shop (Admin)`, quầy kiêm 2 vai trò | Cộng 1 dòng vào giỏ POS theo combo tương ứng; nút hiện tồn khả dụng, tự khóa khi tủ không đủ `Hộp tính tiền + Hộp tặng` |
| `[6]` | **Thu tiền & Xuất tủ ngay** | Chính | `Chủ shop (Admin)`, quầy kiêm 2 vai trò | Chạy **1 giao dịch**: tạo đơn `SELF_PICKUP` → trừ kho FEFO (gồm hộp tặng combo & thẻ) → chốt `Đã thanh toán` & `Hoàn tất` → cộng `+1` lần tích nếu có SĐT và ≥ 5 hũ trả tiền; lỗi giữa đường hoàn nguyên toàn bộ |
| `[7]` | Xem chi tiết đơn vừa bán | Phụ | Như `[6]` | Mở `SCR-07` của đơn vừa chốt để in/kiểm tra lại |

> **Khác biệt cốt lõi so với `SCR-06`:** `SCR-06` dành cho đơn **đặt trước/giao ship** (có địa chỉ, giờ giao, phân công shipper, chạy qua `Chờ soạn` → `Chờ mẻ mới`). `SCR-10` dành cho khách **đứng trước mặt**: mọi thứ gói trong 1 nút, không có trạng thái trung gian, không có địa chỉ giao, không in hóa đơn.

---

### SCR-11: Hao hụt & Xuất không thu tiền (`/hao-hut`) — `UC-07` *(v1.1)*

```text
+------------------------------------------------------------------+
| [Menu] | HAO HỤT & XUẤT KHÔNG THU TIỀN                         |
|        |---------------------------------------------------------|
|        | Chi nhánh: [ Sài Gòn (khóa nếu là Bếp SG) ]             |
|        | FORM GHI NHẬN HAO HỤT (Bếp/Admin)                       |
|        | Chọn lô * : [ L03 · SCNC · hạn 20/12 · còn 46 hộp  v ]   |
|        | Số lượng hộp * : [ 2 ]  (tối đa: 46 hộp)                |
|        | Lý do xuất * : [ Người nhà / Chủ shop lấy ăn       v ]   |
|        | Ghi chú: [ _________________________________________ ]   |
|        | -> Thiệt hại ước tính: 9.000 VND (4.500 đ/hộp)          |
|        | [ [1] Lưu hao hụt ]   [ [2] Làm mới ]                   |
|        |---------------------------------------------------------|
|        | LỊCH SỬ HAO HỤT           [ [3] ← Tủ lạnh FEFO ]        |
|        | Mã | Lô | Số hộp | Lý do | Thiệt hại | Người ghi |    |
|        |    |    |        |       |           | [4] Điều chỉnh |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Lưu hao hụt | Chính | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Validate `VAL-001` (thiếu lô/lý do), `VAL-003` (SL ≤ 0), `BIZ-014` (lô hết hàng hoặc vượt tồn) → trừ tồn lô FEFO `FOR UPDATE`, tính thiệt hại theo giá vốn lô, ghi `audit_logs`; không tăng doanh thu |
| `[2]` | Làm mới | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Xóa các trường nhập về mặc định |
| `[3]` | ← Tủ lạnh FEFO | Phụ | `Vận hành`, `Admin`, `Kế toán` | Quay về `SCR-04` |
| `[4]` | Điều chỉnh | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Tạo bút toán điều chỉnh mới cho bản ghi gốc (không sửa đè bản ghi đã chốt — `E5`), bắt buộc ghi lý do (`BIZ-010`) |

---

### SCR-12: Sổ quỹ & Nộp tiền thu hộ (`/quy-chi-nhanh`) — `UC-31` *(v1.1)*

```text
------------------------------------------------------------------+
| [Menu] | SỔ QUỸ CHI NHÁNH & NỘP TIỀN THU HỘ   [ [3] + Nhập số dư đầu kỳ ]*|
|        |---------------------------------------------------------|
|        | Khoảng thời gian: Từ [2026-12-01] Đến [2026-12-21] [ [1] Xem ]|
|        |---------------------------------------------------------|
|        | +---------------------------+ +---------------------------+|
|        | | SỐ DƯ TIỀN MẶT            | | SỐ DƯ CHUYỂN KHOẢN        ||
|        | | 340.000 đ                 | | 150.000 đ                 ||
|        | +---------------------------+ +---------------------------+|
|        | DÒNG TIỀN TRONG KỲ                                      |
|        | Ngày | Loại | Kênh | Nguồn | Số tiền | Ghi chú        |
|        | 21/12| Thu  | Mặt  | Đơn #ORD-SG-... | +90.000 đ         |
|        | 21/12| Chi  | Mặt  | Mẻ nấu SG-...   | -250.000 đ        |
|        |---------------------------------------------------------|
|        | PHIẾU NỘP TIỀN THU HỘ (Shipper)                         |
|        | Hình thức: (o) Tiền mặt  ( ) Chuyển khoản               |
|        | Số tiền nộp *: [ 300000 ]   Chênh lệch: 50.000 đ        |
|        | Ghi chú giải trình*: [ _____________________________ ]  |
|        | [ [2] Ghi nhận nộp tiền thu hộ ]                        |
------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Xem | Chính | `Admin`, `Kế toán`, `Vận hành (1 CN)` | Kiểm `Từ ngày ≤ Đến ngày` (`VAL-005`) → tải số dư & danh sách dòng tiền; khoảng rỗng hiện `"Không có giao dịch trong khoảng thời gian đã chọn"` |
| `[2]` | Ghi nhận nộp tiền thu hộ | Chính | `Giao hàng (chính mình)`, `Admin` | Validate `VAL-003` (số tiền ≤ 0), `BIZ-010` (lệch tổng đã thu mà thiếu ghi chú), `AUTH-002` (sai chi nhánh) → tạo `cod_remittances` & ghi nhận vào quỹ |
| `[3]` | + Nhập số dư đầu kỳ | Chính | **Chỉ** `Chủ shop (Admin)` | Mở Modal gồm: Chi nhánh, Kênh (`Tiền mặt` / `Chuyển khoản`), Loại bút toán (`Nạp thêm / Đầu kỳ (IN)` · `Bù trừ / Giảm trừ (OUT)`), Số tiền (`> 0`), Ngày ghi nhận (`occurred_at`, mặc định hôm nay, không ở tương lai), Lý do bắt buộc (`note`); khóa nút chống bấm đúp khi gửi, giữ nguyên dữ liệu khi API báo lỗi (`VAL-001`, `VAL-003`, `VAL-004`, `BIZ-010`, `BIZ-015`, `AUTH-002` theo tiếng Việt chuẩn tại `docs/bang-ma-loi.md`), lưu xong tải lại số dư + bảng dòng tiền (kèm nhắc nếu `occurred_at` nằm ngoài khoảng lọc `Từ ngày – Đến ngày` đang xem) |

---

### SCR-13: Chi phí Vận hành chi nhánh (`/chi-phi`) — `UC-29` *(v1.1, Mức 2 Admin sửa/xóa)*

```text
+------------------------------------------------------------------+
| [Menu] | CHI PHÍ VẬN HÀNH CHI NHÁNH        [ [1] + Tạo phiếu chi ]|
|        |---------------------------------------------------------|
|        | [!] Tháng này chưa ghi nhận chi phí điện/xăng (E7)      |
|        |---------------------------------------------------------|
|        | FORM PHIẾU CHI (Vận hành/Admin)                         |
|        | Danh mục*: [ Tiền xăng tự đi ship v ]                   |
|        | Ngày chi*: [ 2026-12-21 ]   Số tiền (VND)*: [ 150000 ]  |
|        | Nguồn tiền*: [ Quỹ chi nhánh v ]  Kênh: (o) Mặt ( ) CK |
|        | Ghi chú: [ _________________________________________ ]   |
|        | [ [2] Lưu phiếu (Chờ duyệt) ]   [ [3] Hủy ]             |
|        |---------------------------------------------------------|
|        | DANH SÁCH PHIẾU CHI                                     |
|        | Mã | Ngày | Danh mục | Số tiền | Nguồn | Trạng thái |   |
|        | PC1| 21/12| Xăng ship | 150.000 | Quỹ   | Chờ duyệt  |   |
|        |    |      |           |         |       | [ [4] Duyệt ] [ [5] Từ chối ] |
|        |    |      |           |         |       | [ [6] Sửa ] [ [7] Xóa ] (chỉ Admin) |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Tạo phiếu chi | Chính | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Mở khối nhập phiếu chi mới |
| `[2]` | Lưu phiếu (Chờ duyệt) | Chính | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Validate `VAL-001`/`VAL-003`/`VAL-004`/`BIZ-015` (vượt số dư quỹ nếu chi từ quỹ) → lưu trạng thái `PENDING_APPROVAL` + `audit_logs` |
| `[3]` | Hủy | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Đóng form không lưu |
| `[4]` | Duyệt | Phụ | `Kế toán`, `Chủ shop (Admin)` | Duyệt phiếu `Chờ duyệt` → `APPROVED`, trừ quỹ (nếu `BRANCH_FUND`), ghi sổ quỹ & `audit_logs` |
| `[5]` | Từ chối | Nguy hiểm | `Kế toán`, `Chủ shop (Admin)` | Bắt buộc nhập lý do (`BIZ-010`) → chuyển `REJECTED` + `audit_logs` |
| `[6]` | Sửa | Phụ | **Chỉ** `Chủ shop (Admin)` (ẩn với `Vận hành`, `Kế toán`) | Mở Modal sửa phiếu chi ở mọi trạng thái: hiển thị chi nhánh chỉ đọc (khóa `branch_id`), sửa `Danh mục`, `Ngày chi`, `Số tiền`, `Nguồn tiền`, `Kênh tiền`, `Ghi chú`; nếu phiếu đang `APPROVED` dùng `Quỹ chi nhánh` hiển thị ghi chú rõ khi lưu sẽ ghi bút toán bù trừ `OPERATING_EXPENSE_REVERSAL` và cập nhật `UC-32`; giữ nguyên dữ liệu khi API báo lỗi (`VAL-001`, `VAL-003`, `VAL-004`, `BIZ-015`); khóa nút `Lưu thay đổi` thành `Đang lưu...` chống bấm đúp |
| `[7]` | Xóa | Nguy hiểm | **Chỉ** `Chủ shop (Admin)` (ẩn với `Vận hành`, `Kế toán`) | Mở hộp thoại xác nhận xóa mềm phiếu chi ở mọi trạng thái; nếu phiếu đang `APPROVED` hiển thị rõ sẽ hoàn quỹ `IN` về đúng kênh tiền (nếu dùng `Quỹ chi nhánh`) và trừ khỏi báo cáo lãi lỗ `UC-32`; khóa nút xác nhận (`Đang xóa...`) chống bấm đúp |

---

### SCR-14: Chi phí Marketing (`/chi-phi-marketing`) — `UC-30` *(v1.1)*

```text
+------------------------------------------------------------------+
| [Menu] | CHI PHÍ MARKETING THEO CHI NHÁNH  [ [1] + Ghi nhận chi phí ]|
|        |---------------------------------------------------------|
|        | FORM GHI NHẬN (Admin/Kế toán — OQ-002 v1.1)             |
|        | Hạng mục*: [ In tem nhãn v ]  Ngày chi*: [ 2026-12-21 ] |
|        | Tổng khoản chi (VND)*: [ 300000 ]                       |
|        | Nguồn tiền*: [ Quỹ chi nhánh v ]                        |
|        | Phân bổ theo chi nhánh:                                 |
|        |   Sài Gòn: [ 300000 ]   Bảo Lộc: [ 0 ]                  |
|        |   Chênh lệch còn thiếu: 0 VND                           |
|        | Ghi chú: [ _________________________________________ ]   |
|        | [ [2] Lưu chi phí marketing ]   [ [3] Hủy ]             |
|        |---------------------------------------------------------|
|        | DANH SÁCH CHI PHÍ MARKETING TRONG KỲ                    |
|        | Ngày | Hạng mục | Tổng tiền | Phân bổ SG | Phân bổ BL | |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Ghi nhận chi phí | Chính | `Kế toán`, `Chủ shop (Admin)` | Mở form nhập chi phí marketing & phân bổ chi nhánh |
| `[2]` | Lưu chi phí marketing | Chính | `Kế toán`, `Chủ shop (Admin)` | Validate `VAL-001`/`VAL-003`/`VAL-004`, `BIZ-016` (chưa phân bổ hoặc tổng phân bổ ≠ tổng chi, hiển thị số còn thiếu) → lưu `marketing_expenses` + `marketing_expense_allocations` + `audit_logs` |
| `[3]` | Hủy | Phụ | `Kế toán`, `Chủ shop (Admin)` | Đóng form không lưu |

---

### SCR-15: Nhắc chăm sóc & mua lại (`/cham-soc-khach-hang`) — `UC-25`, `UC-26` *(v1.2)*

```text
+------------------------------------------------------------------+
| [Menu] | NHẮC CHĂM SÓC & MUA LẠI                              |
|        |---------------------------------------------------------|
|        | [1] Cần gọi hôm nay | Quá hạn chăm sóc | Sắp tới | Tất cả|
|        | Tìm SĐT / Tên / Mã đơn: [_____________]  CN: [Tất cả v] |
|        |---------------------------------------------------------|
|        | Khách & SĐT | Đơn gần nhất | Hẹn gọi | Phụ trách |      |
|        | Chị Lan ·   | Combo 10     | 06/12   | Sale X    |      |
|        | 0901234567  | 10 hộp       | [Chờ gọi]|           |      |
|        | [2] Xem lịch sử  [3] Tạo đơn mới                        |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Chip lọc nhanh (`Cần gọi hôm nay` / `Quá hạn chăm sóc` / `Sắp tới` / `Tất cả`) | Phụ | `Admin`, `Sale & CSKH` | Lọc danh sách nhắc việc theo phạm vi ngày hẹn; mặc định `Cần gọi hôm nay` |
| `[2]` | Xem lịch sử | Phụ | `Admin`, `Sale & CSKH` phụ trách | Mở chi tiết nhắc việc + lịch sử 5 đơn hoàn tất gần nhất (`GET /api/care-reminders/:id`); sai phạm vi trả `AUTH-002` |
| `[3]` | Tạo đơn mới | Chính | `Admin`, `Sale & CSKH` phụ trách | Chuyển sang `SCR-06` tạo đơn hàng mới cho khách (`/don-hang/tao?phone=...` điền sẵn khách) |
| `[4]` | Cập nhật kết quả chăm sóc | Chính | `Admin`, `Sale & CSKH` phụ trách | Chọn 1 trong 4 kết quả (`Khách đặt mua lại` / `Khách báo vẫn còn hàng` / `Khách chê không hợp khẩu vị` / `Chưa liên lạc được`) → `POST /api/care-reminders/:id/outcomes`; đóng nhắc cũ, ghi lịch sử chăm sóc; `REORDERED` hiện nút chuyển nhanh `/don-hang/tao?phone=...` |
| `[5]` | Hồ sơ chăm sóc khách | Phụ | `Admin`, `Sale & CSKH` phụ trách | Mở `/cham-soc-khach-hang/khach-hang/[id]` hiển thị trạng thái `Đang chăm sóc` / `Tạm dừng nhắc`, lịch sử chăm sóc phân trang (`GET /api/customers/:id/care-history`), thêm ghi chú bổ sung (`E4`/`E5`, `POST /api/customers/:id/care-notes`) và nút `Bật lại chăm sóc` (`POST /api/customers/:id/resume-care`) |

---

### SCR-16: Quản lý Khách hàng & Hồ sơ 360° (`/khach-hang`) — `UC-35`, `UC-36` *(v1.3)*

```text
+------------------------------------------------------------------+
| [Menu] | QUẢN LÝ KHÁCH HÀNG   [+ Thêm khách] [Nhập CSV]          |
|        | [Quản lý danh mục nhãn] *(chỉ Admin thấy)*               |
|        |---------------------------------------------------------|
|        | Tìm SĐT/Tên: [_________] CN:[Tất cả v] Nhãn:[Tất cả v]   |
|        | Nguồn:[Tất cả v] Chăm sóc:[Tất cả v] Lâu chưa mua:[v]   |
|        |---------------------------------------------------------|
|        | Khách & SĐT | Nhãn (từ API) | Phụ trách | Tổng chi tiêu|
|        | Chị Lan     | Khách VIP     | Sale X    | 450.000 đ    |
|        | 0901234567  | Thích ít ngọt |           | 3 đơn · 12 hộ|
|        |---------------------------------------------------------|
|        | [Sửa] [Xem 360°] [Ẩn danh khách]*(Admin)*               |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Bộ lọc nhãn (`Nhãn`) & chọn nhãn trong form tạo/sửa khách | Phụ | `Admin`, `Sale & CSKH` | Nạp danh sách nhãn từ `GET /api/customer-tags`: bộ lọc hiển thị cả nhãn `Đang dùng` và nhãn `Ngưng dùng` (kèm hậu tố `(Ngưng dùng)`) để lọc được khách cũ; form tạo/sửa khách chỉ cho chọn gắn mới nhãn `Đang dùng` (tối đa 5 nhãn/khách), giữ nguyên hoặc gỡ bỏ được nhãn `Ngưng dùng` đã có trên khách cũ |
| `[2]` | Quản lý danh mục nhãn | Phụ | **Chỉ `Chủ shop (Admin)`** | Mở modal **Quản lý danh mục nhãn**: xem toàn bộ danh mục, tạo nhãn mới (`POST /api/customer-tags`), sửa tên (`PATCH /api/customer-tags/:id` — tự đồng bộ sang hồ sơ khách cũ) hoặc bật/tắt `Ngưng dùng` (`is_active = false`, không xóa cứng); ẩn nút với `Sale & CSKH` (cố gọi API bị chặn `403 AUTH-002` + `AUDIT_DENIED`) |
| `[3]` | + Thêm khách hàng | Chính | `Admin`, `Sale & CSKH` | Mở form tạo khách mới (`POST /api/customers`) với danh sách nhãn `Đang dùng` nạp từ API; kiểm tra tối đa 5 nhãn/khách (`VAL-001`) và trùng SĐT (`BIZ-018`) |
| `[4]` | Nhập từ CSV/Excel | Phụ | `Admin`, `Sale & CSKH` | Mở luồng xem trước & lưu khách hàng hàng loạt (`UC-36`: `GET /api/customers/import-template`, `POST /api/customers/imports`) |
| `[5]` | Xem 360° / Sửa / Ẩn danh | Phụ / Nguy hiểm | `Admin`, `Sale & CSKH` phụ trách / **Ẩn danh chỉ `Admin`** | Mở `/khach-hang/[id]` xem 3 tab Đơn hàng · Thẻ tích điểm · Lịch sử chăm sóc; sửa hồ sơ (`PATCH /api/customers/:id`) với danh mục nhãn nạp từ API; nút `Ẩn danh khách` chỉ hiển thị với `Admin` (`POST /api/customers/:id/anonymize`) |

---

### SCR-17: Nhập tay Đơn hàng lịch sử (`/don-hang/lich-su/tao`) — `UC-37` *(v1.4)*

```text
+------------------------------------------------------------------+
| [Menu] | NHẬP TAY ĐƠN HÀNG LỊCH SỬ (từ Notion) — Chỉ Admin       |
|        |---------------------------------------------------------|
|        | Chi nhánh*: [ Sài Gòn v ]   Ngày bán*: [ 2026-12-18 ]   |
|        | Hình thức TT*: (•) Tiền mặt  ( ) Chuyển khoản            |
|        | Phương thức*: (•) Khách tự ghé lấy  ( ) Giao xe máy      |
|        | [ ] Khách vãng lai không SĐT (chỉ ghé lấy)               |
|        | SĐT khách*: [ 09xxxxxxxx ]  Tên khách*: [ ___________ ] |
|        | Sản phẩm/Combo & số hộp trả tiền*:                       |
|        |   Sữa chua nếp cẩm · Combo 10 x [ 1 ]   (Tặng combo: 1)  |
|        | [x] Cộng điểm thẻ tích điểm (áp dụng khi >= 5 hũ)       |
|        | Tổng giá vốn (VND): [ 49500 ] (tự điền theo tham chiếu,  |
|        | sửa tay được — không trừ tồn kho & không ghi sổ quỹ)     |
|        | Ghi chú: [ Nhập bù đơn Notion ngày 18/12 ___________ ]   |
|        | [ [1] Lưu đơn lịch sử ]            [ [2] Hủy ]          |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | Lưu đơn lịch sử | Chính | `Chủ shop (Admin)` | Gọi `POST /api/orders/historical`; validate `VAL-001`/`VAL-002`/`VAL-003`/`VAL-004`, `BIZ-003`, `BIZ-012`/`BIZ-013`, `BIZ-018`, `BIZ-020` → tạo đơn `COMPLETED`/`PAID` (`is_historical = true`, `historical_cogs_vnd`), tự tạo khách nếu mới, cộng điểm có kiểm soát `OPENING_BALANCE`, ghi `audit_logs.HISTORICAL_ORDER_CREATED`; chuyển sang chi tiết đơn hoặc danh sách đơn |
| `[2]` | Hủy | Phụ | `Chủ shop (Admin)` | Đóng form và quay về `SCR-05` / `SCR-16` không lưu |

---

### SCR-18: Tài khoản nhân sự & Phân quyền (`/tai-khoan`) — `UC-33` *(v1.5)*

```text
+------------------------------------------------------------------+
| [Menu] | TÀI KHOẢN NHÂN SỰ & PHÂN QUYỀN      [ [1] + Tạo tài khoản ]|
|        |---------------------------------------------------------|
|        | Lọc: Tìm tên/username/SĐT: [____________] Chức vụ: [Tất cả v] |
|        |      Trạng thái: [ Đang hoạt động v ]  Chi nhánh: [Tất cả v] |
|        |---------------------------------------------------------|
|        | Tên nhân sự | Tên đăng nhập | Chức vụ & Phạm vi | Phiên | TT |
|        | Nguyễn A    | 0901234567    | Admin (Toàn HT)    | 2     | [Đang HĐ] |
|        | Trần B      | 0912345678    | Vận hành (Sài Gòn) | 1     | [Đang HĐ] |
|        |             |               | [2] Sửa   [3] Khóa / [4] Mở khóa |
|        |             |               | [5] Đặt lại MK  [6] Thu hồi phiên |
|        |---------------------------------------------------------|
|        | Modal Tạo/Sửa nhân sự:                                  |
|        |  Họ tên*: [_______________]  Tên đăng nhập*: [_______] |
|        |  Số điện thoại: [___________]  Mật khẩu*: [_______] [Tạo]|
|        |  Chức vụ & phạm vi chi nhánh (chọn ≥ 1):                |
|        |   [x] Chủ shop (Admin)     — [Toàn hệ thống (khóa)]     |
|        |   [ ] Sale & CSKH          — [ Toàn HT / Chi nhánh v ]   |
|        |   [ ] Vận hành chi nhánh   — [ Chọn đúng 1 chi nhánh v ]|
|        |   [ ] Giao hàng (Shipper)  — [ Toàn HT / Chi nhánh v ]   |
|        |   [ ] Kế toán              — [Toàn hệ thống (khóa)]     |
|        |  [ [7] Lưu tài khoản ]              [ [8] Hủy ]         |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Tạo tài khoản | Chính | `Chủ shop (Admin)` | Mở modal tạo tài khoản nhân sự mới (`VAL-001`, `VAL-002`, `BIZ-021`, `BIZ-023`) |
| `[2]` | Sửa | Phụ | `Chủ shop (Admin)` | Mở modal sửa họ tên, số điện thoại, chức vụ & phạm vi chi nhánh; ghi `audit_logs` (`USER_UPDATED`) |
| `[3]` | Khóa / `[4]` Mở khóa | Nguy hiểm | `Chủ shop (Admin)` | Đổi `is_active` của tài khoản, thu hồi ngay phiên đang mở khi khóa (`E9`/`TC-20`); chặn khóa `Admin` cuối cùng (`BIZ-022`) và ghi `audit_logs` (`USER_STATUS_CHANGED`) |
| `[4]` | Mở khóa | Phụ | `Chủ shop (Admin)` | Bật lại `is_active = true` cho tài khoản đang khóa và ghi `audit_logs` (`USER_STATUS_CHANGED`) |
| `[5]` | Đặt lại mật khẩu | Phụ | `Chủ shop (Admin)` | Mở hộp thoại nhập/tạo mật khẩu mới (`VAL-001`, tối thiểu 8 ký tự) → cập nhật `password_hash`, thu hồi mọi phiên cũ và ghi `audit_logs` (`USER_PASSWORD_RESET`); không trả `password_hash` |
| `[6]` | Thu hồi phiên | Nguy hiểm | `Chủ shop (Admin)` | Thu hồi toàn bộ phiên đang mở của tài khoản (`user_sessions.revoked_at = NOW()`) và ghi `audit_logs` (`USER_SESSIONS_REVOKED`) |
| `[7]` | Lưu tài khoản | Chính | `Chủ shop (Admin)` | Kiểm ràng buộc multi-role/phạm vi (`BIZ-021`), trùng định danh (`BIZ-023`), chặn gỡ `Admin` cuối cùng (`BIZ-022`) → lưu và ghi `audit_logs` (`USER_CREATED` / `USER_UPDATED`, kể cả khi tự sửa quyền theo `E8`) |
| `[8]` | Hủy | Phụ | `Chủ shop (Admin)` | Đóng modal không lưu thay đổi |


---

### SCR-19: Kho nguyên liệu (`/kho-nguyen-lieu`) — `UC-38` *(v1.7, Mức 2 sửa/xóa 60 phút)*

```text
+------------------------------------------------------------------+
| [Menu] | KHO NGUYÊN LIỆU          [ [1] + Nhập kho ] [ [2] Kiểm kê ]|
|        |---------------------------------------------------------|
|        | Chi nhánh: [ Sài Gòn (khóa nếu là Bếp SG) v ]  [Tải lại] |
|        |---------------------------------------------------------|
|        | TỒN NGUYÊN LIỆU (tổng các lô nhập còn hàng — FIFO 1B)  |
|        | Nguyên liệu | ĐVT | Tồn hiện tại | Lô còn hàng (số HS) |
|        | Đường       | kg  | 12,500 kg    | 3 lô                |
|        | Muối        | kg  | 0,900 kg     | 2 lô                |
|        | Sữa đặc     | hộp | 18 hộp       | 2 lô                |
|        | Sữa tươi     | hộp | 12 hộp       | 1 lô                |
|        | Hũ đựng     | hũ  | 300 hũ       | 1 lô                |
|        | Nếp cẩm     | kg  | 8,000 kg     | 2 lô                |
|        |---------------------------------------------------------|
|        | LỊCH SỬ LÔ NHẬP (FIFO) — không quản lý hạn dùng (8A)   |
|        | Mã phiếu | Ngày nhập | SL nhập | Còn lại | Đơn giá | Nguồn | Thao tác |
|        | PN-SG-01 | 24/12     | 5,0 kg  | 5,0 kg  | 25.000  | Quỹ   | Sửa · Xóa |
|        | PN-SG-02 | 24/12     | 3,0 kg  | 3,0 kg  | 24.000  | Quỹ   | Sửa (khóa Xóa — Quá 60 phút) |
|        | (ADMIN & BRANCH_OPS đúng CN thấy cột Thao tác; ACCOUNTANT ẩn)|
|        |---------------------------------------------------------|
|        | Form Nhập kho: Nguyên liệu*, Ngày*, SL*, Đơn giá*,     |
|        | Nguồn tiền (Quỹ CN/Chi riêng)*, Kênh (TM/CK), Ghi chú  |
|        | [ [3] Lưu phiếu nhập ]             [ [4] Hủy ]          |
|        | Form Sửa phiếu nhập (modal):                           |
|        |  - Quá 60 phút: khóa Nguyên liệu/Ngày/SL/Đơn giá/Nguồn/ |
|        |    Kênh (chỉ đọc), chỉ mở Ghi chú; nhãn "Quá 60 phút —  |
|        |    chỉ sửa Ghi chú"                                     |
|        |  - Lô đã xuất dùng: khóa Nguyên liệu/Ngày/Đơn giá,      |
|        |    SL nhập tối thiểu = phần đã xuất; ẩn/khóa Xóa        |
|        | Hộp thoại xác nhận Xóa phiếu nhập (nêu rõ hoàn kho &   |
|        | hoàn quỹ nếu dùng BRANCH_FUND; khóa nút "Đang xóa...") |
|        | Form Kiểm kê: Nguyên liệu*, SL thực tế*, Lý do*         |
|        |---------------------------------------------------------|
|        | DANH MỤC NGUYÊN LIỆU (chỉ ADMIN — v1.7.1) [ + Thêm NL ]|
|        | Mã | Tên nguyên liệu | ĐVT | Trạng thái | [ Sửa ]   |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Nhập kho | Chính | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Mở form phiếu nhập = lô FIFO; validate `VAL-001`/`VAL-003`/`VAL-004`, `BIZ-025`; nếu `BRANCH_FUND` ghi 1 lần `cashbook_entries` `INGREDIENT_RECEIPT` (`3A`); ghi `audit_logs.INGREDIENT_RECEIPT_RECORDED` |
| `[2]` | Kiểm kê | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Mở form điều chỉnh tồn có lý do bắt buộc (`BIZ-010`); trừ FIFO hoặc tạo lô điều chỉnh; chặn vượt tồn `BIZ-027`; ghi `INGREDIENT_STOCK_ADJUSTED` |
| `[3]` | Lưu phiếu nhập | Chính | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Gọi `POST /api/ingredient-receipts`, cập nhật tồn và lịch sử lô |
| `[4]` | Hủy | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` | Đóng form không lưu; khi lỗi giữ nguyên dữ liệu đã nhập |
| `[5]` | + Thêm nguyên liệu | Chính | `Chủ shop (Admin)` | Mở form tạo danh mục nguyên liệu mới (mã, tên, ĐVT); gọi `POST /api/ingredients`, validate `VAL-001`, `BIZ-025`; tự làm mới ô chọn `Nguyên liệu *` (ẩn với `Vận hành` và `Kế toán`) |
| `[6]` | Sửa | Phụ | `Chủ shop (Admin)` | Mở form sửa tên, ĐVT, trạng thái `Đang dùng`/`Ngưng dùng` (mã khóa đọc); gọi `PATCH /api/ingredients/:id`; tự làm mới ô chọn `Nguyên liệu *` (ẩn với `Vận hành` và `Kế toán`) |
| `[7]` | Sửa (trên dòng Lịch sử lô nhập) | Phụ | `Vận hành (1 CN)`, `Chủ shop (Admin)` (**ẩn với `Kế toán`**) | Mở form sửa phiếu nhập (modal): trong 60 phút mở toàn bộ trường (trừ lô đã xuất dùng khóa `Nguyên liệu`/`Đơn giá`/`Ngày nhập` và `SL nhập ≥ phần đã xuất`); quá 60 phút khóa toàn bộ trường số liệu/nguồn/kênh chỉ mở `Ghi chú` kèm nhãn `"Quá 60 phút — chỉ sửa Ghi chú"`; gọi `PATCH /api/ingredient-receipts/:id`, khóa nút `Đang lưu...` chống bấm đúp, giữ nguyên dữ liệu khi lỗi (`BIZ-015`/`BIZ-027`/`BIZ-028`) |
| `[8]` | Xóa (trên dòng Lịch sử lô nhập) | Nguy hiểm | `Vận hành (1 CN)`, `Chủ shop (Admin)` (**ẩn với `Kế toán`**) | Mở hộp thoại xác nhận trước khi xóa (nêu rõ lô sẽ bị xóa mềm, hoàn kho và hoàn quỹ `IN` nếu dùng `BRANCH_FUND`); nút **Xóa** bị khóa/vô hiệu hóa kèm gợi ý khi quá 60 phút hoặc lô đã phát sinh xuất dùng; bấm xác nhận gọi `DELETE /api/ingredient-receipts/:id`, khóa nút `Đang xóa...` chống bấm đúp, hiện lỗi `BIZ-027`/`BIZ-028` an toàn |

---

### SCR-20: Định mức công thức (`/dinh-muc-cong-thuc`) — `UC-39` *(v1.7)*

```text
+------------------------------------------------------------------+
| [Menu] | ĐỊNH MỨC CÔNG THỨC            [ [1] + Tạo định mức ]     |
|        |---------------------------------------------------------|
|        | Chi nhánh*: [ Sài Gòn v ]   Sản phẩm*: [ Sữa chua nếp cẩm v ]|
|        | Tên định mức: [ Mẻ chuẩn 63 hũ ]  Số hộp chuẩn*: [ 63 ]  |
|        |---------------------------------------------------------|
|        | DÒNG NGUYÊN LIỆU (tiêu hao / 1 mẻ chuẩn — 5A, 6A)     |
|        | Nguyên liệu   | Lượng / mẻ | ĐVT  | Ghi chú            |
|        | Hũ đựng       | 63         | hũ   |                    |
|        | Sữa tươi       | 2          | hộp  |                    |
|        | Sữa đặc       | 2          | hộp  |                    |
|        | Nếp cẩm       | 0,5        | kg   |                    |
|        | Đường         | 0,8        | kg   |                    |
|        | Muối          | 0,02       | kg   |                    |
|        | [ [2] Thêm dòng ]  [ [3] Lưu định mức ]  [ [4] Hủy ]  |
+------------------------------------------------------------------+
```

| Số nút | Nhãn nút | Loại | Ai bấm được | Hành động / Đích |
|---|---|---|---|---|
| `[1]` | + Tạo định mức | Chính | `Chủ shop (Admin)` | Mở form định mức active cho `(chi nhánh, sản phẩm)`; validate `VAL-001`/`VAL-003`, `BIZ-025`, `BIZ-026`; ghi `RECIPE_CREATED` |
| `[2]` | Thêm dòng | Phụ | `Chủ shop (Admin)` | Thêm dòng nguyên liệu (mỗi nguyên liệu tối đa 1 dòng trong định mức active) |
| `[3]` | Lưu định mức | Chính | `Chủ shop (Admin)` | Gọi `POST/PATCH /api/recipes`; mẻ cũ giữ snapshot, mẻ mới dùng định mức mới (`5A`); ghi `RECIPE_UPDATED` |
| `[4]` | Hủy | Phụ | `Chủ shop (Admin)` | Đóng form không lưu |
| `[5]` | Xem (chỉ đọc) | Phụ | `Vận hành (1 CN)`, `Kế toán (1 CN)` | Xem định mức theo chi nhánh; không hiện nút lưu (`AUTH-002` nếu cố ghi) |

---

### PUB-01: Landing Page công khai (`nhungcogai.com` · `/` và `/trang-chu`) — Hướng 1 *(2026-12-26)*

- **Mục đích:** Trang bán hàng công khai cho khách B2C lướt qua điện thoại/laptop, chốt đơn trực tiếp qua **Zalo `0911 682 786`** / Hotline (**chưa** gọi API backend đặt hàng vào hệ thống nội bộ).
- **Định tuyến theo `Host`:** `app.nhungcogai.com` (hoặc host bắt đầu `app.`) vào `/` vẫn `redirect("/login")` như cũ; host công khai (`nhungcogai.com`, `www.nhungcogai.com`, `localhost`) render Landing Page SSR/ISR; đồng thời luôn có route độc lập `/trang-chu` (`revalidate = 3600`).
- **Bố cục 9 phần + Modal Zalo (cập nhật `v7` / NerdWallet ngày 2026-12-28):** (1) Header tối giản 2 điểm neo (logo + `ĐẶT HÀNG NGAY`) & Hero full-bleed tím nếp cẩm đậm (`<h1>` *"ĂN NGON SẠCH LÀNH — CHỦ ĐỘNG SỐNG KHỎE MỖI NGÀY"*, ảnh thật + khay nổi 3 ô `✓`); (2) Nỗi đau; (3) Đề xuất giá trị 2 cột; (4) Người dẫn đường + **Cam kết 3 Không** (`KHÔNG hàng tồn quá hạn`) + 2 đánh giá; (5) Bảng giá 4 gói trong khung gradient (`9.000 đ`, `45.000 đ`, `90.000 đ` thành 11 hũ, `180.000 đ` thành 23 hũ) + banner *"Freeship từ 10 hũ trong bán kính 2km • Thẻ thành viên Zalo: Tích đủ 5 lần mua — Tặng thêm 2 hũ miễn phí"*; (6) Lộ trình 3 bước có mũi tên; (7) Đoạn giải thích + FAQ `Đọc thêm` (hạn 9 ngày / ngon nhất 5 ngày đầu ở 2–4°C); (8) Video quy trình `16:9` + Banner/Pop-up Cẩm nang PDF tặng mã `KHACHMOI`; (9) Footer 2 tầng đủ 2 quầy (`209 Đường số 8, Phường 11, Gò Vấp, TPHCM` & `40 Phan Đăng Lưu, Phường 1, Bảo Lộc`), Hotline/Zalo `0911 682 786`, kèm SEO/GEO (`canonical`, `robots.ts`, `sitemap.ts`, JSON-LD, `/llms.txt`). Mọi nút CTA chính dùng duy nhất **`ĐẶT HÀNG NGAY`**; Modal cho chọn giao lạnh hoặc nhận tại quầy, validate `noValidate` khi `blur`/submit, mở `zalo.me/0911682786` đồng bộ trước khi copy clipboard và hiện khung dự phòng.
- **Bổ sung 10 ảnh minh họa 1:1 (2026-12-28, PR #55):** gắn đủ **15 ảnh `.jpg` tối ưu** (5 ảnh gốc + 10 ảnh mới `1200×1200` ~1,7 MB) dùng `next/image` khung `aspect-square` kèm `alt` tiếng Việt cho 3 khối Vấn đề (`StakesSection`), Bảng giá 4 gói (`PricingSection`) và Lộ trình 3 bước (`PlanSection`).
- **Nâng cấp tạm thời Mức 2 — Gửi đơn qua Telegram Bot (2026-12-29):** luồng nút gửi đơn của `ZaloOrderForm` (trong `QuickOrderModal`): (1) sau khi qua validate `noValidate` (`blur`/submit), form gọi Route Handler nội bộ phía server Next.js `POST /api/public/landing-orders` để gọi Telegram Bot `sendMessage` vào Telegram group đang làm việc của shop (chưa ghi vào DB `orders`); (2) **khóa nút chống bấm đúp** (`disabled` + trạng thái `"Đang gửi đơn..."` + chặn submit đồng thời) để tránh gửi trùng tin; (3) khi gặp lỗi (mạng, timeout, `429`, `5xx`), **giữ nguyên toàn bộ dữ liệu khách đã nhập** trong form và hiện thông báo lỗi tiếng Việt dễ hiểu; (4) luôn hiển thị khung dự phòng `ZaloFallbackBox` (kèm nội dung đơn gợi ý, nút sao chép, mở Zalo `0911 682 786` / Hotline) **cả khi gửi Telegram thành công lẫn khi lỗi**. `ZaloLeadForm` (nhận Cẩm Nang PDF) **không thay đổi** trong đợt này.
