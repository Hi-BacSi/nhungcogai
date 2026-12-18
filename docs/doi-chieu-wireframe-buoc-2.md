# Đối chiếu Wireframe với Giao diện hiện tại (`SCR-05`, `SCR-06`, `SCR-07`)

| | |
|---|---|
| **Ngày đối chiếu** | 2026-12-18 |
| **Nhánh Git** | `feat/uc09-orders` |
| **Bản wireframe gốc** | [docs/wireframe/index.html](wireframe/index.html) |
| **Tệp UI được đối chiếu** | [layout.tsx](../src/web/app/(admin)/layout.tsx) · [don-hang/page.tsx](../src/web/app/(admin)/don-hang/page.tsx) · [OrderForm.tsx](../src/web/components/orders/OrderForm.tsx) · [don-hang/[id]/page.tsx](../src/web/app/(admin)/don-hang/[id]/page.tsx) |
| **Trạng thái** | Chỉ báo cáo — **chưa sửa mã nguồn**, chờ Chủ dự án duyệt kế hoạch & chốt 2 điểm ở Mục 3 |

---

## 1. Bảng so sánh hiện tại vs Wireframe

### 1.1 Khung điều hướng chung (`AdminLayout` vs `renderSidebar()`)

| Hạng mục | Wireframe (`docs/wireframe/index.html`) | UI hiện tại | Loại sai khác |
|---|---|---|---|
| Bố cục khung | **Sidebar bên trái** gồm logo ảnh (`logo.jpg`), tên + *"Vận hành Nội bộ · Bản đầu (8 UC)"*, menu các phân hệ kèm badge, box người dùng + phạm vi chi nhánh ở đáy | **Top header ngang** chỉ có 2 link (*Đơn hàng*, *Tạo đơn mới*) + tên user + nút *Đăng xuất* | **Chưa khớp bố cục** |
| Mục menu chưa tới đợt | Liệt kê các phân hệ BẢN ĐẦU (`SCR-02`, `SCR-03`, `SCR-04`, `SCR-08`, `SCR-09`, `SCR-10`) theo vai trò | Ẩn toàn bộ, chỉ hiện 2 link của Bước 2 | **Chưa khớp** (có thể giữ ở sidebar dạng mục *Sắp mở* hoặc chỉ hiện mục đã làm) |

### 1.2 `SCR-05` — Danh sách Đơn hàng (`don-hang/page.tsx` vs `renderSCR05()`)

| Hạng mục | Wireframe | UI hiện tại | Loại sai khác |
|---|---|---|---|
| Bộ lọc trạng thái | **Hàng chip bấm trực tiếp** (*Tất cả*, *Chờ soạn*, *Chờ mẻ mới*, *Sẵn sàng giao*, *Đang giao*, *Hoàn tất*, *Đã hủy*) nằm ngay trên ô tìm kiếm trong cùng 1 card với bảng | Dropdown `<select>` nằm trong 1 card bộ lọc riêng, phải bấm nút *"Lọc đơn hàng"* mới chạy | **Chưa khớp** |
| Bộ lọc ngày & chi nhánh | Không vẽ bộ lọc `Từ ngày / Đến ngày` và dropdown `Chi nhánh` | Tự thêm 2 ô `Từ ngày / Đến ngày`, dropdown `Chi nhánh`, nút *"Đặt lại 7 ngày qua"* | **Tự suy ra thêm** (nhưng khớp tham số `from/to/branch_id` của API) |
| Cột bảng (8 cột) | `Mã đơn` · `Khách & SĐT` (kèm badge *Freeship đơn đầu*) · `CN / Phương thức` · `Sản phẩm & SL` (thực xuất X hộp) · `Tổng thu` (kèm trạng thái thanh toán) · `Người soạn` · `Trạng thái` · `Thao tác` | `Mã đơn` · `Chi nhánh` · `Khách hàng` · `Giao nhận` (kèm địa chỉ) · `Trạng thái` · `Thu tiền` · `Tổng tiền` · `Thao tác` | **Chưa khớp cột** (*thiếu cột `Sản phẩm & SL`, thiếu cột `Người soạn`, tách `Chi nhánh` & `Giao nhận`, tách `Thu tiền` & `Tổng tiền`, chưa hiện badge Freeship ở cột Khách*) |
| Nút ở cột Thao tác | Nút **Xem**, nút **Sửa** (với đơn chưa Hoàn tất/Đã hủy), nút **Nấu bù** (với đơn *Chờ mẻ mới*) | Chỉ có 1 link chữ *"Xem chi tiết"* | **Chưa khớp** |

### 1.3 `SCR-06` — Tạo / Sửa Đơn hàng (`OrderForm.tsx` vs `renderSCR06()`)

| Hạng mục | Wireframe | UI hiện tại | Loại sai khác |
|---|---|---|---|
| Khối 1: Thông tin khách & Chi nhánh | Gồm: `Chi nhánh` + **`Phương thức giao`** (cùng hàng), `SĐT` + `Tên khách`, **Card Thẻ tích điểm** (hiện khi đủ 10 số: tiến độ `x/5`, lịch sử mua gần nhất, box *ĐƠN THỨ 5 · TỰ ĐỘNG*), **`Địa chỉ giao`**, **`Giờ giao dự kiến`** + **`Người phụ trách CSKH`**, cảnh báo trùng đơn `[BIZ-011]` | `Phương thức giao`, `Địa chỉ giao`, `Thời gian hẹn` bị đẩy xuống Khối 3; không có card Thẻ tích điểm chi tiết (chỉ có badge nhỏ trong ô Tên + alert khi đủ 4/5); không có trường `Người phụ trách CSKH` | **Chưa khớp vị trí & thiếu khối** |
| Chế độ POS nhanh | Là màn riêng `SCR-10` trên sidebar | Card *"Chế độ Bán tại quầy (POS nhanh)"* đặt ngay đầu `SCR-06` | **Tự suy ra thêm** *(theo chốt mục 1(a) ở Bước 2)* |
| Khối 2: Chọn Sản phẩm / Combo | Mỗi dòng 1 hàng gọn: dropdown chọn Combo/SP + ô số lượng + chữ `→ Thực xuất: X hộp` + nút `Xóa` | Tách thành 2 dropdown (`Sản phẩm` + `Hình thức mua`) + ô số lượng + nút `Xóa`, thiếu nhãn `→ Thực xuất: X hộp` ngay trên từng dòng | **Chưa khớp bố cục dòng** |
| Khối 3: Đối chiếu tồn kho & Freeship | Tên khối *"3. Đối chiếu tồn kho & Freeship đơn đầu"*: hiển thị **Tồn khả dụng chi nhánh** (`ĐỦ HÀNG` / `KHÔNG ĐỦ HÀNG`), badge **Freeship đơn đầu**, 1 dòng tóm tắt hộp (`Hũ tính tiền · Tặng combo · Tặng tích điểm · Tổng thực xuất`), 1 dòng tổng tiền, hộp cảnh báo `Hẹn giao ngày sau` (chỉ bật khi thiếu tồn), hàng nút `Hủy bỏ` + `Lưu đơn hàng` | Tên khối *"3. Giao nhận & tổng kết đơn hàng"*; chưa hiển thị tồn khả dụng & badge Freeship; checkbox *"Hẹn giao ngày sau"* luôn hiện; ô tổng kết dạng lưới 4 cột + thêm ô *"Ghi chú đơn hàng"* | **Chưa khớp nội dung khối 3** (ô *Ghi chú* là **tự suy ra thêm** theo API `note`) |

### 1.4 `SCR-07` — Chi tiết Đơn hàng (`don-hang/[id]/page.tsx` vs `renderSCR07()`)

| Hạng mục | Wireframe | UI hiện tại | Loại sai khác |
|---|---|---|---|
| Header trang | Tiêu đề `Đơn hàng #...` gắn sẵn các badge (`Trạng thái`, `Freeship đơn đầu`, `Đổi thẻ: +2 hũ`, `Đã tích 1 lần`); bên phải đặt cụm 3 nút **`← Danh sách` · `Sửa đơn` · `Hủy đơn`** | Header chỉ có tiêu đề + link `← Quay lại danh sách đơn`; badge và các nút thao tác bị tách thành 1 card riêng bên dưới | **Chưa khớp bố cục header** |
| Nút *Duyệt miễn phí ship* | Không có nút riêng trên wireframe `SCR-07` | Tự thêm nút *"Duyệt miễn phí ship"* (Admin) + dialog nhập lý do | **Tự suy ra thêm** (khớp API `PATCH /override-freeship` của UC-09) |
| Khối A: Thông tin đơn & Khách | 1 card 2 cột: Trái (*Khách hàng · SĐT, Địa chỉ, Phương thức giao + giờ*); Phải (*Chi tiết hộp tách rõ, Cần thu + ship, Thanh toán + badge*) | Tách thành 2 card riêng (*Thông tin khách & giao nhận* và *Tổng kết thanh toán*) + 1 card bảng *Chi tiết sản phẩm* riêng | **Chưa khớp cấu trúc khối** |
| Khối B: Soạn đơn & Đề xuất FEFO | Card riêng *"Khối B: Soạn đơn chống trùng & Đề xuất xuất kho FEFO"* (người đang soạn, nút *Nhận soạn đơn*, đề xuất lô FEFO, chọn Shipper, nút *Xác nhận xuất FEFO*) | **Chưa có** (vì `UC-14` thuộc đợt sau, chưa có endpoint backend) | **Chưa khớp** (nên hiển thị thông tin người soạn hiện có và trạng thái chờ đợt `UC-14`) |
| Khối C: Lịch sử xuất lô & Thu tiền | **Bảng** (`Mã lô đã xuất`, `Số hộp xuất`, `Giá vốn lô/hộp`, `Thành tiền vốn`) + nút *Thu tiền tại quầy* / *Mở màn hình Giao & Thu tiền* | 2 card danh sách `<ul>` cạnh nhau (*Lịch sử trạng thái đơn* + *Phân bổ lô FEFO*); lịch sử trạng thái hiện mã tiếng Anh (`WAITING_PREP → PREPARING`) | **Chưa khớp** (danh sách *Lịch sử trạng thái* là **tự suy ra thêm** theo API, và cần Việt hóa mã trạng thái) |

---

## 2. Kế hoạch chỉnh sửa đề xuất (theo đúng thứ tự khối từ trên xuống dưới của wireframe)

Toàn bộ chỉnh sửa sẽ **giữ nguyên** tầng `src/web/api/client.ts`, các hook `use-orders` / `use-order-detail` / `use-order-form`, phân trang từ `meta`, đủ 4 UI states qua `StateView`, dùng lại component `src/web/components/ui/` + token `globals.css`, 100% tiếng Việt:

1. **Khung ứng dụng (`src/web/app/(admin)/layout.tsx`):**
   - Chuyển sang bố cục **Sidebar trái + nội dung phải** khớp wireframe (chép `docs/wireframe/logo.jpg` vào `src/web/public/logo.jpg`, cụm menu phân hệ theo vai trò, box thông tin nhân sự + phạm vi chi nhánh + nút *Đăng xuất* ở đáy; thu gọn thành thanh trên ở mobile).
2. **`SCR-05` (`src/web/app/(admin)/don-hang/page.tsx`):**
   - **Header:** Tiêu đề *"Danh sách Đơn hàng"* + mô tả ngắn + nút `+ Tạo đơn mới`.
   - **Card chính (gộp lọc + bảng):** hàng **chip trạng thái** bấm lọc ngay; hàng tìm kiếm gọn kèm bộ lọc `Từ ngày – Đến ngày` & `Chi nhánh`; bảng dữ liệu gom cột khớp wireframe (`Mã đơn`, `Khách & SĐT` kèm badge *Freeship đơn đầu*, `CN / Phương thức`, `Tổng thu` kèm badge thanh toán, `Trạng thái`, `Thao tác` với nút **Xem** + **Sửa**).
   - Giữ nguyên `Pagination` từ `meta` và 4 trạng thái `StateView`.
3. **`SCR-06` (`src/web/components/orders/OrderForm.tsx`):**
   - Giữ card bật/tắt **POS nhanh** (theo quyết định Bước 2) ở dạng gọn đầu trang.
   - **Khối 1 — Thông tin khách hàng & Chi nhánh:** Đưa `Chi nhánh` + `Phương thức giao` lên hàng 1; `SĐT` (kèm gợi ý) + `Tên khách hàng` ở hàng 2; **Card Thẻ tích điểm** (hiện khi nhập đủ 10 số, hiển thị `x/5 lần tích` + box *ĐƠN THỨ 5 · TỰ ĐỘNG*); `Địa chỉ giao` và `Thời gian hẹn giao` ngay trong Khối 1.
   - **Khối 2 — Chọn Sản phẩm / Combo:** Giữ chọn Sản phẩm + Combo/Lẻ + Số lượng trên 1 hàng gọn, bổ sung nhãn `→ Thực xuất: X hộp` ngay trên từng dòng.
   - **Khối 3 — Đối chiếu tồn kho & Tổng kết đơn:** Hiển thị tóm tắt 1 dòng số hộp (`Hũ tính tiền · Tặng combo · Tặng tích điểm · Tổng thực xuất`), dòng tổng tiền nổi bật (`Tiền hàng + Phí ship = Tổng cần thu`), ô `Ghi chú`, checkbox `Hẹn giao ngày sau` trong hộp cảnh báo vàng, và hàng nút `Hủy bỏ` + `Lưu đơn hàng` ở góc phải.
4. **`SCR-07` (`src/web/app/(admin)/don-hang/[id]/page.tsx`):**
   - **Header:** Đưa `OrderStatusBadge`, `PaymentStatusBadge`, badge `Freeship đơn đầu` / `Đổi thẻ: +2 hũ` lên cạnh tiêu đề `Đơn hàng #...`; đưa cụm nút `← Danh sách`, `Sửa đơn`, `Duyệt miễn phí ship` (Admin), `Hủy đơn` về góc phải header.
   - **Khối A — Thông tin đơn & Khách hàng:** Gộp thành 1 card 2 cột theo wireframe + bảng chi tiết sản phẩm bên dưới.
   - **Khối B — Lịch sử trạng thái & Soạn đơn:** Hiển thị người phụ trách soạn (nếu có) và lịch sử trạng thái đã **Việt hóa 100%** (không để mã tiếng Anh `WAITING_PREP`).
   - **Khối C — Phân bổ lô FEFO & Thu tiền:** Chuyển danh sách lô FEFO thành **bảng** (`Mã lô đã xuất`, `Loại`, `Số hộp`, `HSD`, `Thời điểm`) khớp wireframe, kèm thông tin chứng từ thanh toán.

---

## 3. Hai điểm cần Chủ dự án chốt trước khi sửa code

1. Ở **Sidebar**, muốn hiện đầy đủ các mục menu BẢN ĐẦU (các mục chưa làm để trạng thái *Sắp mở* / disabled) hay chỉ hiện các màn đã làm (`Đơn hàng`, `Tạo đơn mới`)?
2. Ở bảng **`SCR-05`**, có muốn bổ sung thêm 2 trường `items_summary` và `picker_name` ở API `GET /api/orders` (`order.repository.js`) để khớp 100% đủ 8 cột như wireframe không, hay giữ nguyên payload API hiện tại?
