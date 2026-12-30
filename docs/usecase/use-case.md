# Danh mục & đặc tả Use Case: Những Cô Gái

> **Nguồn:** tổng hợp từ [nghiep-vu.md](nghiep-vu.md) (Hồ sơ nghiệp vụ) và
> [so-do-use-case.puml](so-do-use-case.puml) (Sơ đồ Use Case tổng thể).
> Mỗi use case gồm 6 phần chuẩn: **Mã** — **Tên** — **Vai trò** — **Luồng chính** —
> **Luồng ngoại lệ** — **Tiêu chí chấp nhận** (viết theo mẫu *Khi [điều kiện] thì
> [kết quả quan sát được]*).
>
> **Mô hình phân quyền (chốt 2026-12-12):** bỏ phân quyền chéo giữa 5 founder. Quyền
> chạy trên **2 trục độc lập** — **Chức vụ (Role)** quyết định *được thao tác nghiệp vụ
> nào*, **Phạm vi chi nhánh (Branch Scope)** quyết định *được xem dữ liệu chi nhánh
> nào*. 5 chức vụ cốt lõi: **Chủ shop (Admin)**, **Sale & CSKH**, **Vận hành chi nhánh
> (Bếp & Kho)**, **Giao hàng (Shipper nội bộ)**, **Kế toán**. Cả 5 founder đều mang
> chức vụ `Chủ shop (Admin)` ngang quyền trên **toàn hệ thống** (gộp + tách riêng từng
> chi nhánh). Một tài khoản được gán **nhiều chức vụ cùng lúc (multi-role)**.
>
> **Quy ước phạm vi:** Mỗi mục **Vai trò** luôn ghi đủ 2 vế — **Được phép** (kèm phạm vi
> chi nhánh/khách hàng) và **Từ chối** (liệt kê rõ các chức vụ còn lại bị chặn). Mỗi mục
> ngoại lệ luôn ghi rõ **bước xảy ra** theo mẫu `Tại bước X`. Mọi vi phạm phân quyền đều
> hiển thị thông báo `Không đủ quyền theo chức vụ và phạm vi chi nhánh` kèm mã nghiệp vụ
> **`AUTH-002`**, không trả về dữ liệu và được ghi vào nhật ký truy cập bị từ chối
> (xem `UC-34`).

---

## 1. Bảng mục lục tổng quan

| Mã | Tên Use Case | Phân hệ | Vai trò chính | Trạng thái |
|---|---|---|---|---|
| UC-01 | Đăng nhập hệ thống | Xác thực & Danh mục | 5 chức vụ (Chủ shop/Admin · Sale & CSKH · Vận hành chi nhánh · Giao hàng · Kế toán) | Đã kiểm thử |
| UC-02 | Thiết lập và cập nhật sản phẩm, cấu hình combo | Xác thực & Danh mục | Chủ shop (Admin); Sale & CSKH chỉ xem giá bán; Kế toán chỉ xem (gồm giá vốn) | Đã kiểm thử |
| UC-03 | Cập nhật thông tin và trạng thái hoạt động chi nhánh | Xác thực & Danh mục | Chủ shop (Admin) | Đã duyệt |
| UC-33 | Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ | Xác thực & Danh mục | Chủ shop (Admin); Kế toán bắt buộc 1 chi nhánh (v1.6) | Đã đóng |
| UC-34 | Xem nhật ký thao tác nhạy cảm | Xác thực & Danh mục | Chủ shop (Admin) — chỉ xem | Đã duyệt |
| UC-04 | Ghi nhận mẻ nấu và nhập kho theo lô | Sản xuất & Tồn kho tủ lạnh | Vận hành chi nhánh (Bếp & Kho) — 1 chi nhánh; Chủ shop (Admin); Kế toán chỉ xem (1 chi nhánh — v1.6) | Đã kiểm thử |
| UC-06 | Theo dõi tồn kho tủ lạnh theo lô | Sản xuất & Tồn kho tủ lạnh | Vận hành chi nhánh (Bếp & Kho); Sale & CSKH chỉ xem số lượng; Kế toán chỉ xem/đối soát (1 chi nhánh — v1.6) | Đã kiểm thử |
| UC-07 | Ghi nhận hao hụt và xuất không thu tiền | Sản xuất & Tồn kho tủ lạnh | Vận hành chi nhánh (Bếp & Kho) — 1 chi nhánh; Chủ shop (Admin) | Đã duyệt |
| UC-08 | Cảnh báo lô hàng sắp hoặc đã quá hạn | Sản xuất & Tồn kho tủ lạnh | Hệ thống Thời gian → Vận hành chi nhánh (Bếp & Kho) | Đã duyệt |
| UC-38 | Nhập kho & tồn kho nguyên liệu theo chi nhánh | Sản xuất & Tồn kho tủ lạnh | Vận hành chi nhánh (Bếp & Kho) đúng 1 chi nhánh; Chủ shop (Admin) toàn quyền; Kế toán chỉ xem/đối soát 1 chi nhánh | Đã duyệt |
| UC-39 | Định mức công thức mẻ nấu theo chi nhánh | Sản xuất & Tồn kho tủ lạnh | Chủ shop (Admin) tạo/sửa; Vận hành áp định mức khi nấu; Kế toán chỉ xem 1 chi nhánh | Đã duyệt |
| UC-09 | Tạo, cập nhật và hủy đơn hàng | Đơn hàng & Giao hàng | Sale & CSKH; Chủ shop (Admin) toàn quyền | Đã kiểm thử |
| UC-12 | Áp dụng và duyệt giảm giá ngoại lệ cho người quen | Đơn hàng & Giao hàng | Chủ shop (Admin) duyệt; Sale & CSKH đề xuất; Kế toán chỉ xem | Đã duyệt |
| UC-14 | Soạn và giao đơn hàng | Đơn hàng & Giao hàng | Vận hành chi nhánh (Bếp & Kho) bước 1–4; Giao hàng (Shipper nội bộ) bước 5 | Đã kiểm thử |
| UC-16 | Thu tiền đơn hàng | Đơn hàng & Giao hàng | Giao hàng (Shipper nội bộ); Vận hành chi nhánh khi khách ghé lấy | Đã kiểm thử |
| UC-37 | Nhập tay đơn hàng lịch sử | Đơn hàng & Giao hàng | Chủ shop (Admin) | Đã đóng |
| UC-18 | Điều phối giao qua đơn vị vận chuyển ngoài | Đơn hàng & Giao hàng | Sale & CSKH tạo vận đơn; Vận hành chi nhánh bàn giao; Đơn vị vận chuyển ngoài | Đã duyệt |
| UC-19 | Đăng ký gói tháng cho khách | Gói tháng định kỳ | Sale & CSKH; Chủ shop (Admin) toàn quyền | Đã duyệt |
| UC-21 | Tra cứu tiến độ và thêm hộp lẻ cho gói tháng | Gói tháng định kỳ | Sale & CSKH; Chủ shop (Admin) toàn quyền | Đã duyệt |
| UC-22 | Dời lịch giao sang kỳ kế tiếp | Gói tháng định kỳ | Sale & CSKH; Chủ shop (Admin) toàn quyền | Đã duyệt |
| UC-23 | Bảo lưu và kích hoạt lại gói tháng | Gói tháng định kỳ | Sale & CSKH; Chủ shop (Admin) toàn quyền | Đã duyệt |
| UC-24 | Nhắc lịch giao và gia hạn gói tháng | Gói tháng định kỳ | Hệ thống Thời gian → Sale & CSKH + Vận hành chi nhánh + Chủ shop (Admin) | Đã duyệt |
| UC-25 | Nhắc gọi khách hàng mua lại | Chăm sóc khách hàng | Hệ thống Thời gian → Sale & CSKH phụ trách khách | Đã duyệt |
| UC-26 | Cập nhật kết quả chăm sóc khách hàng | Chăm sóc khách hàng | Sale & CSKH phụ trách khách; Chủ shop (Admin) | Đã duyệt |
| UC-35 | Quản lý hồ sơ và danh sách khách hàng | Chăm sóc khách hàng | Chủ shop (Admin) toàn quyền; Sale & CSKH xem trong chi nhánh & sửa khách mình phụ trách | Đã đóng |
| UC-36 | Nhập danh sách khách hàng sẵn có và ẩn danh khách hàng (Cách A) | Chăm sóc khách hàng | Chủ shop (Admin) toàn quyền (ẩn danh chỉ Admin); Sale & CSKH nhập danh sách trong chi nhánh | Đã đóng |
| UC-29 | Ghi nhận chi phí vận hành chi nhánh | Tài chính & Báo cáo | Vận hành chi nhánh lập phiếu chi; Kế toán duyệt (1 chi nhánh — v1.6) | Đã duyệt |
| UC-30 | Ghi nhận chi phí marketing theo chi nhánh | Tài chính & Báo cáo | Kế toán (1 chi nhánh đơn — v1.6); Chủ shop (Admin) toàn quyền (kể cả đa chi nhánh) | Đã duyệt |
| UC-31 | Theo dõi thu chi quỹ chi nhánh | Tài chính & Báo cáo | Kế toán đối soát (1 chi nhánh — v1.6); Vận hành chi nhánh (1 chi nhánh); Giao hàng nộp tiền thu hộ | Đã duyệt |
| UC-32 | Xem báo cáo lãi lỗ theo chi nhánh và tổng | Tài chính & Báo cáo | Chủ shop (Admin); Kế toán chỉ xem & xuất 1 chi nhánh (chặn khối Tổng hợp — v1.6) | Đã kiểm thử |

> **Trạng thái:** Nháp → Đã duyệt → Đã triển khai → Đã kiểm thử
>
> `UC-33` và `UC-34` nằm trong **Phân hệ 1: Xác thực & Danh mục** trên sơ đồ
> `so-do-use-case.puml`, nên được đặc tả ngay sau `UC-03` ở mục 2.
>
> **Lịch sử gộp (rà soát tester 2026-12-12) — tra cứu mã cũ:** `UC-05` → gộp vào
> `UC-04`; `UC-10`, `UC-11`, `UC-13`, `UC-17` → gộp vào `UC-09`; `UC-15` → gộp vào
> `UC-14`; `UC-20` → gộp vào `UC-19`; `UC-27`, `UC-28` → gộp vào `UC-26`. Các mã cũ
> **không còn là Use Case độc lập** và không được dùng lại cho mục đích khác.

---

## 2. Đặc tả chi tiết

### Phân hệ 1: Xác thực & Danh mục

#### UC-01 — Đăng nhập hệ thống

- **Mã:** `UC-01`
- **Tên:** Đăng nhập hệ thống
- **Vai trò:**
  - **Được phép:** cả 5 chức vụ — `Chủ shop (Admin)`, `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán`. Một tài khoản có thể mang nhiều chức vụ cùng lúc (multi-role) kèm phạm vi chi nhánh (`Toàn hệ thống` hoặc `Chỉ chi nhánh được gán`: Sài Gòn / Bảo Lộc).
  - **Từ chối:** không áp dụng cho chức vụ — nhưng tài khoản **chưa được gán chức vụ nào** hoặc **thiếu phạm vi chi nhánh bắt buộc** bị từ chối cấp phiên.
- **Luồng chính:**
  1. Nhân sự mở hệ thống và nhập thông tin đăng nhập (tài khoản và mật khẩu).
  2. Hệ thống xác thực thông tin, nạp danh sách chức vụ được gán và phạm vi chi nhánh của từng chức vụ (hỗ trợ kiêm nhiệm: ví dụ một founder vừa `Chủ shop (Admin)` vừa `Vận hành chi nhánh Sài Gòn` vừa `Giao hàng`).
  3. Hệ thống tổng hợp quyền của tất cả chức vụ được gán thành một bộ quyền duy nhất cho phiên làm việc, mỗi quyền chỉ có hiệu lực trong phạm vi chi nhánh của chức vụ được gán.
  4. Hệ thống mở màn hình làm việc theo đúng bộ quyền đó: menu và dữ liệu của chi nhánh được phép xem hiển thị, các phân hệ không có quyền bị ẩn.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Bỏ trống tài khoản hoặc mật khẩu):** Hệ thống hiển thị thông báo yêu cầu nhập đủ thông tin đăng nhập và không gửi yêu cầu xác thực.
  - **E2 (Tại bước 2 — Sai tài khoản hoặc mật khẩu):** Hệ thống từ chối đăng nhập, hiển thị thông báo lỗi chung (không cho biết sai ở trường nào) và không cấp phiên làm việc.
  - **E3 (Tại bước 2 — Nhập sai mật khẩu 5 lần liên tiếp cho cùng tài khoản):** Hệ thống tạm khóa đăng nhập tài khoản đó 15 phút và hiển thị thời điểm được thử lại.
  - **E4 (Tại bước 3 — Tài khoản bị khóa hoặc ngưng hoạt động):** Hệ thống từ chối cấp phiên và hướng dẫn liên hệ `Chủ shop (Admin)` để mở lại tại `UC-33`.
  - **E5 (Tại bước 3 — Tài khoản chưa được gán chức vụ nào hoặc thiếu phạm vi chi nhánh bắt buộc):** Hệ thống từ chối cấp phiên, hiển thị thông báo tài khoản chưa được phân quyền và hướng dẫn liên hệ `Chủ shop (Admin)`.
  - **E6 (Tại bước 4 — Truy cập trái phạm vi chức vụ hoặc chi nhánh):** Nhân sự cố mở phân hệ/chi nhánh nằm ngoài bộ quyền của mình (ví dụ `Vận hành chi nhánh Sài Gòn` mở tủ lạnh Bảo Lộc, `Sale & CSKH` mở Báo cáo lãi lỗ) → hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002`, không trả về dữ liệu và ghi nhận lần truy cập bị từ chối vào nhật ký.
  - **E7 (Tại bước 4 — Phiên làm việc hết hạn giữa lúc đang thao tác):** Hệ thống không thực hiện thao tác đang dở, thử làm mới phiên; nếu thất bại thì đưa nhân sự về `/login?reason=expired` kèm thông báo phiên đã hết hạn (`AUTH-001`).
  - **E8 (Tại bước 1 — Mở lại màn hình đăng nhập khi đã có phiên hợp lệ):** Hệ thống kiểm tra phiên hiện tại (ẩn biểu mẫu đăng nhập trong lúc kiểm tra) và tự động chuyển hướng về màn hình làm việc mặc định theo vai trò, không yêu cầu đăng nhập lại.
  - **E9 (Trước bước 1 — Mở trực tiếp đường dẫn nội bộ khi chưa đăng nhập):** Hệ thống ẩn khung trang nội bộ trong lúc kiểm tra (không nháy lộ giao diện và không tải dữ liệu nghiệp vụ), sau đó chuyển về màn hình đăng nhập `/login` sạch (không hiển thị cảnh báo hết phiên `AUTH-001`).
- **Tiêu chí chấp nhận:**
  - **TC-01:** Khi tài khoản chỉ có chức vụ `Vận hành chi nhánh (Bếp & Kho)` với phạm vi `Sài Gòn` đăng nhập hợp lệ thì menu hiển thị mẻ nấu, tồn kho, soạn đơn và quỹ của chi nhánh Sài Gòn; mục tủ lạnh Bảo Lộc, Báo cáo lãi lỗ và Quản lý tài khoản không xuất hiện.
  - **TC-02:** Khi một founder mang đồng thời `Chủ shop (Admin)` + `Vận hành chi nhánh Sài Gòn` + `Giao hàng` đăng nhập hợp lệ thì menu hiển thị đủ quyền nhập mẻ nấu tại Sài Gòn, đơn được phân công giao, và Báo cáo lãi lỗ tách riêng Sài Gòn/Bảo Lộc cùng báo cáo tổng.
  - **TC-03:** Khi tài khoản `Sale & CSKH` mở trực tiếp đường dẫn Báo cáo lãi lỗ thì màn hình hiển thị thông báo không đủ quyền kèm mã `AUTH-002` và không có bất kỳ số liệu lợi nhuận nào; danh sách nhật ký truy cập bị từ chối có thêm 1 dòng ghi lần truy cập đó.
  - **TC-04:** Khi một tài khoản nhập sai mật khẩu 5 lần liên tiếp thì lần đăng nhập thứ 6 hiển thị thông báo tài khoản bị tạm khóa kèm thời điểm được thử lại sau đúng 15 phút.
  - **TC-05:** Khi `Chủ shop (Admin)` tạo một tài khoản mới nhưng chưa gán chức vụ nào và tài khoản đó thử đăng nhập thì hệ thống không vào được màn hình làm việc, hiển thị thông báo tài khoản chưa được phân quyền.
  - **TC-06:** Khi nhân sự đã đăng nhập hợp lệ mà mở lại `/login` thì không thấy biểu mẫu đăng nhập (chỉ hiện trạng thái đang kiểm tra trong chốc lát) và được tự động chuyển về màn hình làm việc mặc định theo vai trò.
  - **TC-07:** Khi người dùng chưa đăng nhập mở trực tiếp đường dẫn nội bộ (ví dụ `/don-hang`) thì không bị nháy lộ khung trang nội bộ và được chuyển về `/login` sạch (không hiện cảnh báo `AUTH-001`); ngược lại, khi phiên hết hạn giữa lúc đang thao tác thì chuyển về `/login?reason=expired` kèm cảnh báo `AUTH-001`.

---

#### UC-02 — Thiết lập và cập nhật sản phẩm, cấu hình combo

- **Mã:** `UC-02`
- **Tên:** Thiết lập và cập nhật sản phẩm, cấu hình combo
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — toàn quyền, toàn hệ thống. `Sale & CSKH` — chỉ xem giá bán. `Kế toán` — chỉ xem, bao gồm giá vốn.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)` và `Giao hàng (Shipper nội bộ)` — không thấy menu, không truy cập.
- **Luồng chính:**
  1. `Chủ shop (Admin)` mở màn hình Danh mục sản phẩm & Combo.
  2. Thêm mới hoặc chỉnh sửa sản phẩm với các thuộc tính: tên sản phẩm (hiện tại: Sữa chua nếp cẩm), hạn sử dụng chuẩn theo ngày (9 ngày), giá bán lẻ/hộp (9.000 VND), giá vốn tham chiếu/hộp (4.500 VND, cho phép cập nhật khi mua sỉ).
  3. Thiết lập/chỉnh sửa cấu hình combo: số hộp mua, giá bán combo, số hộp tặng kèm (hiện tại: Combo 5 = 45.000 VND tặng 0; Combo 10 = 90.000 VND tặng 1; Combo 20 = 180.000 VND tặng 3).
  4. Hệ thống lưu cấu hình và áp dụng cho các đơn hàng, mẻ nấu phát sinh từ thời điểm đó trở đi; mỗi lần thay đổi giá vốn, giá bán hoặc cấu hình hộp tặng đều tự động ghi vào nhật ký thao tác nhạy cảm (`UC-34`) theo nội dung: người thao tác, thời điểm, giá trị trước và giá trị sau.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2 — Tên sản phẩm để trống hoặc trùng sản phẩm đã có):** Hệ thống chặn lưu và hiển thị lỗi ngay tại trường tên sản phẩm.
  - **E2 (Tại bước 2 — Giá bán hoặc giá vốn nhỏ hơn hoặc bằng 0):** Hệ thống chặn lưu và hiển thị lỗi tại trường giá bán hoặc giá vốn vừa nhập và không lưu sản phẩm.
  - **E3 (Tại bước 3 — Combo thiếu số hộp/giá bán, hạn sử dụng ≤ 0 ngày, hoặc số hộp tặng < 0):** Hệ thống chặn lưu, bắt buộc nhập hạn sử dụng lớn hơn 0 ngày và xác nhận số hộp tặng kèm (≥ 0) để không bị sót giá vốn hộp tặng.
  - **E4 (Tại bước 2 — Xóa sản phẩm đang được dùng trong đơn hàng hoặc gói tháng đang hoạt động):** Hệ thống chặn xóa và chỉ cho phép chuyển sản phẩm sang trạng thái `Ngưng bán`.
  - **E5 (Tại bước 2 — Cập nhật giá vốn/giá bán làm lệch lịch sử):** Hệ thống chỉ áp dụng giá mới cho mẻ và đơn phát sinh sau thời điểm cập nhật; đơn và mẻ đã chốt trước đó giữ nguyên giá trị cũ, giá trị cũ vẫn tra được trong nhật ký thao tác nhạy cảm.
  - **E6 (Tại bước 2–3 — Chức vụ không có quyền thao tác):** `Sale & CSKH`, `Kế toán`, `Vận hành chi nhánh (Bếp & Kho)` hoặc `Giao hàng (Shipper nội bộ)` cố thêm/sửa/xóa sản phẩm, bảng giá hoặc giá vốn → hệ thống từ chối thao tác kèm mã `AUTH-002`; `Sale & CSKH` và `Kế toán` vẫn xem được ở chế độ chỉ đọc.
- **Tiêu chí chấp nhận:**
  - **TC-06:** Khi `Chủ shop (Admin)` tạo sản phẩm mới có hạn sử dụng riêng (khác 9 ngày) và lưu thành công thì sản phẩm đó xuất hiện ngay trong danh sách chọn của màn hình Ghi nhận mẻ nấu (`UC-04`), Tạo đơn hàng (`UC-09`) và Đăng ký gói tháng (`UC-19`).
  - **TC-07:** Khi `Chủ shop (Admin)` đổi giá vốn tham chiếu từ 4.500 VND xuống 4.000 VND thì báo cáo lãi lỗ của đơn đã hoàn tất trước đó vẫn hiển thị giá vốn cũ 4.500 VND, và danh sách nhật ký thao tác nhạy cảm xuất hiện 1 dòng mới có giá trị `4.500 → 4.000` kèm người thực hiện và thời điểm.
  - **TC-08:** Khi tài khoản `Sale & CSKH` mở màn hình danh mục sản phẩm thì bảng hiển thị giá bán và không hiển thị giá vốn; khi tài khoản này bấm sửa giá thì hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002`, và giá trên màn hình không thay đổi.
  - **TC-09:** Khi `Chủ shop (Admin)` tạo sản phẩm có tên trùng với sản phẩm đã có và bấm lưu thì hệ thống hiển thị lỗi tại trường tên và danh sách sản phẩm không tăng thêm dòng nào.
  - **TC-10:** Khi `Chủ shop (Admin)` bấm xóa một sản phẩm đang có đơn hàng `Chờ soạn` thì hệ thống hiển thị thông báo không thể xóa, danh sách chỉ còn tùy chọn `Ngưng bán`, và sản phẩm vẫn hiển thị trong đơn đó.

---

#### UC-03 — Cập nhật thông tin và trạng thái hoạt động chi nhánh

- **Mã:** `UC-03`
- **Tên:** Cập nhật thông tin và trạng thái hoạt động chi nhánh
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — toàn quyền, phạm vi `Toàn hệ thống`.
  - **Từ chối:** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` — không mở được màn hình này. `Vận hành chi nhánh (Bếp & Kho)` chỉ thấy đúng chi nhánh được gán khi đọc dữ liệu ở các màn hình khác.
  - **Không thuộc UC này:** việc gán nhân sự và phạm vi chi nhánh **chỉ thực hiện tại `UC-33`**; `UC-03` chỉ kiểm tra điều kiện đã có nhân sự phù hợp.
- **Luồng chính:**
  1. `Chủ shop (Admin)` mở màn hình Chi nhánh.
  2. Xem danh sách chi nhánh hiện có (Sài Gòn — đang hoạt động; Bảo Lộc — chưa khai trương) và cập nhật thông tin chi nhánh (tên, địa chỉ) cùng trạng thái hoạt động: `Chưa khai trương` / `Đang hoạt động` / `Tạm ngưng`.
  3. Khi chuyển một chi nhánh từ `Chưa khai trương` sang `Đang hoạt động`, hệ thống kiểm tra chi nhánh đó đã có ít nhất 1 tài khoản mang chức vụ `Vận hành chi nhánh (Bếp & Kho)` với phạm vi đúng chi nhánh này (được gán trước ở `UC-33`).
  4. Hệ thống lưu thay đổi; chi nhánh `Đang hoạt động` có kho, quỹ và nhận đơn độc lập, các tùy chọn chọn chi nhánh ở màn hình khác được cập nhật ngay.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2 — Tên chi nhánh để trống hoặc trùng chi nhánh đã có):** Hệ thống chặn lưu và hiển thị lỗi tại trường tên chi nhánh.
  - **E2 (Tại bước 2 — Tạm ngưng chi nhánh còn đơn `Chờ soạn`, đơn `Chờ mẻ mới` hoặc gói tháng `Đang hoạt động`):** Hệ thống hiển thị danh sách đơn và gói còn tồn đọng của chi nhánh và chặn việc tạm ngưng cho đến khi các mục đó được xử lý.
  - **E3 (Tại bước 3 — Kích hoạt chi nhánh nhưng chưa có tài khoản `Vận hành chi nhánh (Bếp & Kho)` phạm vi chi nhánh đó):** Hệ thống chặn chuyển sang `Đang hoạt động` và hiển thị hướng dẫn gán nhân sự tại `UC-33`.
  - **E4 (Tại bước 1–2 — Chọn chi nhánh `Chưa khai trương` khi tạo đơn hoặc nhập mẻ):** Hệ thống hiển thị chi nhánh đó với nhãn `Chưa khai trương` và vô hiệu hóa tùy chọn chọn chi nhánh này.
  - **E5 (Tại bước 1 — Chức vụ không có quyền):** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố mở màn hình chi nhánh → hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002` và trạng thái chi nhánh không bị thay đổi.
- **Tiêu chí chấp nhận:**
  - **TC-11:** Khi chi nhánh Bảo Lộc ở trạng thái `Chưa khai trương` thì dòng Bảo Lộc trong danh sách chi nhánh hiển thị nhãn `Chưa khai trương`, và trong màn hình Tạo đơn hàng (`UC-09`) tùy chọn chọn Bảo Lộc bị vô hiệu hóa.
  - **TC-12:** Khi `Chủ shop (Admin)` chuyển Bảo Lộc sang `Đang hoạt động` sau khi đã gán phạm vi Bảo Lộc cho một tài khoản `Vận hành chi nhánh (Bếp & Kho)` tại `UC-33`, tài khoản đó đăng nhập vào thấy tủ lạnh và quỹ Bảo Lộc; cùng lúc tồn kho và số dư quỹ Sài Gòn không xuất hiện trong màn hình của tài khoản này.
  - **TC-13:** Khi tài khoản `Kế toán` cố mở màn hình chi nhánh thì hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002`, và trạng thái các chi nhánh trên màn hình danh sách không thay đổi.
  - **TC-14:** Khi `Chủ shop (Admin)` bấm chuyển Bảo Lộc sang `Đang hoạt động` trong lúc chưa có tài khoản nào mang chức vụ `Vận hành chi nhánh` phạm vi Bảo Lộc thì hệ thống chặn thao tác, trạng thái Bảo Lộc vẫn là `Chưa khai trương` và màn hình hiển thị hướng dẫn gán nhân sự tại `UC-33`.
  - **TC-15:** Khi `Chủ shop (Admin)` bấm tạm ngưng chi nhánh Sài Gòn trong lúc chi nhánh còn 2 đơn `Chờ soạn` thì hệ thống hiển thị danh sách đúng 2 đơn đó và trạng thái Sài Gòn vẫn là `Đang hoạt động`.

---

#### UC-33 — Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ

> **Chốt thiết kế v1.5 (2026-12-23):** (1) Sidebar dùng nhóm accordion thứ 4 `Hệ thống` chỉ hiển thị với `ADMIN`; (2) Mật khẩu `Admin` nhập tay tối thiểu 8 ký tự kèm nút *Tạo ngẫu nhiên* + *Sao chép* (chưa làm tự đổi mật khẩu cá nhân ở v1.5); (3) Thu hồi phiên `user_sessions`: tự thu hồi ngay khi khóa tài khoản hoặc đặt lại mật khẩu + nút phụ *Thu hồi mọi phiên*, còn đổi chức vụ/phạm vi áp dụng ở request kế tiếp; (4) Tự thao tác của `Admin`: chặn tự khóa chính mình + chặn gỡ/khóa `Admin` cuối cùng (`BIZ-022`), cho sửa thông tin/kiêm nhiệm nhưng bắt buộc ghi `audit_logs` (`E8`).

- **Mã:** `UC-33`
- **Tên:** Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — toàn quyền, phạm vi `Toàn hệ thống` (cả 5 founder ngang quyền, ai cũng cấp/thu hồi quyền được nhưng mọi thay đổi đều được ghi nhật ký).
  - **Từ chối:** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` — không truy cập; riêng từng người chỉ xem được hồ sơ và quyền của chính mình ở chế độ chỉ đọc.
- **Luồng chính:**
  1. `Chủ shop (Admin)` mở màn hình Tài khoản nhân sự.
  2. Tạo tài khoản mới hoặc chọn một tài khoản đang có, nhập thông tin định danh (họ tên, số điện thoại/email đăng nhập, trạng thái hoạt động).
  3. Gán một hoặc nhiều chức vụ cho tài khoản (multi-role): `Chủ shop (Admin)`, `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán`.
  4. Với từng chức vụ đã gán, chọn phạm vi chi nhánh: `Toàn hệ thống` (mặc định và bắt buộc với `Chủ shop (Admin)`) hoặc `Chỉ chi nhánh được gán` — Sài Gòn / Bảo Lộc. Chức vụ `Vận hành chi nhánh (Bếp & Kho)` và `Kế toán` (v1.6 — `1B`) bắt buộc **đúng 1 chi nhánh** (`BRANCH`, cấm `GLOBAL` hoặc nhiều chi nhánh); `Giao hàng (Shipper nội bộ)` gán theo chi nhánh làm việc.
  5. Hệ thống kiểm tra ràng buộc, lưu cấu hình quyền và áp dụng ngay cho phiên đăng nhập kế tiếp của tài khoản bị ảnh hưởng.
  6. Hệ thống tự động ghi vào nhật ký thao tác nhạy cảm (`UC-34`) cho mỗi thay đổi quyền: người thao tác, thời điểm, tài khoản bị tác động, chức vụ/phạm vi trước và sau.
  7. Khi nhân sự nghỉ hoặc đổi việc, `Chủ shop (Admin)` thu hồi chức vụ hoặc khóa tài khoản; dữ liệu nghiệp vụ do tài khoản đó tạo ra (đơn, mẻ nấu, phiếu chi) vẫn giữ nguyên để bảo toàn sổ sách.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Chức vụ không có quyền truy cập):** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố mở màn hình này → hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002`, không hiển thị danh sách tài khoản hay bảng quyền, và ghi nhận lần truy cập bị từ chối vào nhật ký.
  - **E2 (Tại bước 2 — Thiếu họ tên hoặc thông tin đăng nhập):** Hệ thống chặn lưu và hiển thị lỗi tại từng trường còn trống.
  - **E3 (Tại bước 2 — Số điện thoại hoặc email đăng nhập sai định dạng):** Hệ thống chặn lưu và hiển thị lỗi định dạng tại trường số điện thoại hoặc email đăng nhập vừa nhập.
  - **E4 (Tại bước 3 — Không chọn chức vụ nào):** Hệ thống chặn lưu và hiển thị yêu cầu chọn ít nhất 1 chức vụ.
  - **E5 (Tại bước 4 — Gán `Vận hành chi nhánh` hoặc `Kế toán` mà bỏ trống, chọn `Toàn hệ thống` hay gán nhiều hơn 1 chi nhánh):** Hệ thống báo lỗi ràng buộc (`422 BIZ-021`) `"Chức vụ ... phải thuộc đúng 1 chi nhánh"` và không cho lưu, tránh việc một người vận hành hoặc kế toán nhìn được dữ liệu của chi nhánh khác.
  - **E6 (Tại bước 4 — Gỡ chức vụ `Chủ shop (Admin)` cuối cùng của hệ thống):** Hệ thống chặn thao tác và hiển thị cảnh báo `"Phải còn ít nhất 1 Chủ shop (Admin)"` để không tự khóa quyền quản trị của toàn hệ thống.
  - **E7 (Tại bước 2 — Trùng tài khoản/số điện thoại đăng nhập):** Hệ thống báo lỗi trùng định danh và yêu cầu dùng thông tin đăng nhập khác.
  - **E8 (Tại bước 6 — Tự nâng quyền cho chính mình ngoài ý muốn):** Mọi thay đổi quyền, kể cả của chính `Chủ shop (Admin)` đang thao tác, đều bắt buộc ghi nhật ký thao tác nhạy cảm và không thể sửa hoặc xóa, để các founder còn lại đối chiếu khi chia lợi nhuận.
  - **E9 (Tại bước 7 — Khóa tài khoản đang có phiên đăng nhập):** Hệ thống thu hồi phiên làm việc hiện tại; ở lần thao tác kế tiếp, tài khoản đó bị đưa về màn hình đăng nhập kèm thông báo tài khoản đã bị khóa.
- **Tiêu chí chấp nhận:**
  - **TC-16:** Khi `Chủ shop (Admin)` gán cho một tài khoản đồng thời `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn và `Giao hàng (Shipper nội bộ)` phạm vi Sài Gòn, thì sau khi đăng nhập lại tài khoản đó thấy menu nhập mẻ nấu/tồn kho Sài Gòn và danh sách đơn được phân công giao tại Sài Gòn, nhưng không thấy dữ liệu Bảo Lộc, không thấy Báo cáo lãi lỗ và không thấy menu Tài khoản nhân sự.
  - **TC-17:** Khi `Chủ shop (Admin)` cố lưu cấu hình `Vận hành chi nhánh (Bếp & Kho)` với phạm vi `Toàn hệ thống` hoặc gán 2 chi nhánh thì hệ thống từ chối lưu và hiển thị câu ràng buộc; đồng thời khi tài khoản `Sale & CSKH` cố mở màn hình này thì nhận thông báo không đủ quyền kèm mã `AUTH-002`. Mỗi thay đổi quyền thành công đều xuất hiện trong `UC-34` với đủ người thao tác, thời điểm và giá trị trước/sau.
  - **TC-18:** Khi `Chủ shop (Admin)` bấm lưu tài khoản mới khi đã bỏ trống họ tên thì hệ thống hiển thị lỗi tại trường họ tên và danh sách tài khoản không tăng thêm dòng nào.
  - **TC-19:** Khi `Chủ shop (Admin)` bỏ chọn toàn bộ chức vụ của một tài khoản và bấm lưu thì hệ thống hiển thị yêu cầu chọn ít nhất 1 chức vụ và cấu hình quyền cũ của tài khoản đó không thay đổi.
  - **TC-20:** Khi `Chủ shop (Admin)` khóa một tài khoản đang đăng nhập thì ở thao tác kế tiếp trên máy của tài khoản đó, màn hình chuyển về trang đăng nhập kèm thông báo tài khoản đã bị khóa.

---

#### UC-34 — Xem nhật ký thao tác nhạy cảm

- **Mã:** `UC-34`
- **Tên:** Xem nhật ký thao tác nhạy cảm
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — **chỉ xem**, phạm vi `Toàn hệ thống` (cả 5 founder ngang quyền nên cần đối chiếu chéo khi chia lợi nhuận).
  - **Từ chối:** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` — không truy cập.
- **Luồng chính:**
  1. `Chủ shop (Admin)` mở màn hình Nhật ký thao tác nhạy cảm.
  2. Hệ thống hiển thị danh sách bản ghi **chỉ ghi thêm** (không có chức năng sửa hoặc xóa), mới nhất ở trên, mỗi dòng gồm: thời điểm, người thao tác (tài khoản + chức vụ đang dùng), chi nhánh phát sinh, loại thao tác nhạy cảm, đối tượng bị tác động, giá trị trước và giá trị sau, lý do/ghi chú (nếu có).
  3. Các loại thao tác nhạy cảm bắt buộc ghi nhận: sửa giá vốn/giá bán/cấu hình combo (`UC-02`), áp dụng giảm giá ngoại lệ cho người quen (`UC-12`), hủy đơn đã thu tiền (`UC-09`), ghi hoặc điều chỉnh hao hụt/tồn kho (`UC-07`, `UC-14`), điều chỉnh phiếu chi hoặc số dư quỹ (`UC-29`, `UC-31`), thay đổi tài khoản và phân quyền chức vụ (`UC-33`).
  4. `Chủ shop (Admin)` lọc theo khoảng thời gian, người thao tác, chi nhánh và loại thao tác; danh sách kết quả cập nhật theo bộ lọc.
  5. `Chủ shop (Admin)` mở chi tiết một bản ghi để đối chiếu với nghiệp vụ gốc khi chốt chia lợi nhuận giữa 5 founder.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Chức vụ không có quyền xem):** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố mở màn hình này → hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002`, không trả về bản ghi nào và ghi nhận lần truy cập bị từ chối vào nhật ký.
  - **E2 (Tại bước 5 — Cố sửa hoặc xóa bản ghi nhật ký):** Màn hình không có nút sửa/xóa; nếu có yêu cầu chỉnh sửa gửi tới thì hệ thống từ chối kèm mã `AUTH-002` và bản ghi gốc giữ nguyên, kể cả với `Chủ shop (Admin)`.
  - **E3 (Tại bước 4 — Khoảng lọc không có bản ghi):** Hệ thống hiển thị danh sách rỗng kèm thông báo `"Không có thao tác nhạy cảm trong khoảng thời gian đã chọn"`, không báo lỗi.
  - **E4 (Tại bước 4 — Khoảng thời gian không hợp lệ, ngày bắt đầu sau ngày kết thúc):** Hệ thống báo lỗi và yêu cầu chọn lại khoảng thời gian hợp lệ.
- **Tiêu chí chấp nhận:**
  - **TC-21:** Khi một `Chủ shop (Admin)` sửa giá vốn một hộp từ 4.500 VND xuống 4.000 VND tại chi nhánh Sài Gòn thì màn hình nhật ký có ngay 1 bản ghi mới nêu rõ người thao tác, thời điểm, chi nhánh Sài Gòn, tên sản phẩm, giá trị `4.500 → 4.000`; khi lọc theo loại thao tác `Sửa giá vốn` thì danh sách chỉ còn bản ghi này.
  - **TC-22:** Khi tài khoản `Kế toán` (hoặc `Sale & CSKH`, `Vận hành chi nhánh`, `Giao hàng`) cố mở nhật ký thì hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002` và màn hình không có bản ghi nào; mọi nỗ lực sửa/xóa một bản ghi đã có đều bị từ chối và nội dung bản ghi gốc hiển thị y nguyên.

---

### Phân hệ 2: Sản xuất & Tồn kho tủ lạnh

#### UC-04 — Ghi nhận mẻ nấu và nhập kho theo lô

- **Mã:** `UC-04`
- **Tên:** Ghi nhận mẻ nấu và nhập kho theo lô
- **Vai trò:**
  - **Được phép:** `Vận hành chi nhánh (Bếp & Kho)` — phạm vi bắt buộc 1 chi nhánh (Sài Gòn hoặc Bảo Lộc khi khai trương). `Chủ shop (Admin)` — toàn quyền mọi chi nhánh. `Kế toán` — chỉ xem/đối soát giá vốn mẻ **của đúng 1 chi nhánh được gán** (v1.6 — `1B`/`4A`), không tạo.
  - **Từ chối:** `Sale & CSKH`, `Giao hàng (Shipper nội bộ)` — không tạo mẻ nấu, không truy cập.
- **Luồng chính:**
  1. Sau khi nấu xong một mẻ (hiện Sài Gòn nấu 3–4 mẻ/tuần, mỗi mẻ 63–64 hộp), người mang chức vụ `Vận hành chi nhánh (Bếp & Kho)` chọn sản phẩm, nhập ngày nấu, số lượng hộp thành phẩm thực tế và chọn nguồn chi phí nguyên liệu: `Nhập tay (MANUAL)` — nhập tổng số tiền mua nguyên liệu của mẻ (hiện mua lắt nhắt ở Bách Hóa Xanh khoảng 250.000 VND/mẻ), nguồn tiền chi và ghi chú nơi mua; hoặc `Theo định mức kho (RECIPE)` (v1.7) — chọn định mức active theo `(chi nhánh, sản phẩm)`, hệ thống nhân tỷ lệ `số hộp thực tế / standard_output_quantity` cho mọi nguyên liệu, hiển thị bảng lượng đề xuất cho phép sửa trước khi lưu (`6A`).
  2. Hệ thống lấy chi nhánh theo phạm vi chức vụ của người thao tác (không cho chọn tay chi nhánh khác), tạo mã lô và tính ngày hết hạn (`ngày nấu + hạn dùng sản phẩm`, mặc định +9 ngày với sữa chua nếp cẩm).
  3. Hệ thống tính giá vốn thực tế trên mỗi hộp của lô (`chi phí nguyên liệu mẻ ÷ số hộp thành phẩm`) và cộng số hộp vào tồn kho tủ lạnh của đúng chi nhánh đang thao tác theo lô mới tạo. Với chế độ `RECIPE`: kiểm tra tổng tồn từng nguyên liệu trước khi lưu (thiếu bất kỳ nguyên liệu nào → chặn toàn bộ mẻ, trả `BIZ-024`, không trừ kho, không tạo lô — `7A`); đủ tồn thì trong 1 transaction khóa lô theo FIFO `FOR UPDATE` (`received_date ASC, created_at ASC, id ASC` — `1B`), trừ lần lượt từ lô cũ nhất, ghi snapshot `production_batch_ingredients` theo từng lô và sổ `ingredient_stock_movements` loại `ISSUE_BATCH`; tổng thành tiền các lô là `ingredient_cost_vnd` của mẻ, lưu `recipe_id`, `ingredient_cost_source = 'RECIPE'`, `funding_source = 'INGREDIENT_STOCK'`.
  4. Với chế độ `MANUAL`: hệ thống ghi nhận một khoản chi nguyên liệu vào sổ quỹ của chi nhánh (`UC-31`, `source_type = BATCH_INGREDIENT`) và kiểm tra số dư quỹ (`E4`). Với chế độ `RECIPE` (`INGREDIENT_STOCK`): hệ thống **không ghi lại `cashbook_entries`** và **không kiểm số dư quỹ `E4`** — dòng tiền nguyên liệu đã ghi một lần lúc nhập kho (`UC-38`, `INGREDIENT_RECEIPT`); mẻ nấu chỉ đưa giá vốn nguyên liệu xuất FIFO vào `UC-32` để tách bạch dòng tiền với giá vốn (`3A`).
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Chưa chọn sản phẩm hoặc bỏ trống ngày nấu):** Hệ thống chặn lưu và hiển thị lỗi tại trường còn trống.
  - **E2 (Tại bước 1 — Số hộp thành phẩm nhỏ hơn hoặc bằng 0, hoặc ngày nấu nằm trong tương lai):** Hệ thống báo lỗi dữ liệu không hợp lệ và yêu cầu nhập lại.
  - **E3 (Tại bước 1 — Bỏ trống chi phí nguyên liệu hoặc nhập 0 VND):** Hệ thống không cho lưu mẻ, hiển thị yêu cầu nhập chi phí nguyên liệu để không bị lệch sổ lãi lỗ.
  - **E4 (Tại bước 1 — Số tiền chi vượt quá số dư quỹ hiện tại của chi nhánh — chỉ với chế độ `MANUAL`):** Hệ thống hiển thị cảnh báo số dư quỹ không đủ và yêu cầu chọn nguồn tiền khác hoặc xác nhận ghi nhận khoản chi riêng ngoài quỹ. Với chế độ `RECIPE` (`INGREDIENT_STOCK`), mẻ nấu **không kiểm số dư quỹ `E4`** và không ghi lại `cashbook_entries` vì tiền nguyên liệu đã được ghi 1 lần ở phiếu nhập kho (`UC-38`, `INGREDIENT_RECEIPT`).
  - **E5 (Tại bước 1 — Số tiền lớn bất thường so với định mức tham chiếu 4.500 VND/hộp):** Hệ thống hiển thị cảnh báo xác nhận để tránh gõ dư số 0 hoặc nhập nhầm chi phí nhiều mẻ vào 1 mẻ.
  - **E6 (Tại bước 1 — Chức vụ hoặc phạm vi không hợp lệ):** `Sale & CSKH`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` gọi chức năng ghi mẻ nấu → hệ thống từ chối kèm mã `AUTH-002`; tài khoản `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn cố tạo mẻ cho Bảo Lộc hoặc `Kế toán` chi nhánh Sài Gòn cố xem mẻ nấu Bảo Lộc → cùng mã `AUTH-002` + `audit_logs.AUTH_DENIED` và dữ liệu không thay đổi.
  - **E7 (Tại bước 3 — Tồn kho nguyên liệu không đủ khi chọn định mức kho — v1.7):** Hệ thống chặn toàn bộ mẻ, báo thiếu từng nguyên liệu kèm tồn khả dụng và số cần (`BIZ-024`), không trừ kho và không tạo lô thành phẩm (`7A`).
  - **E8 (Tại bước 1 — Chi nhánh/sản phẩm chưa có định mức active — v1.7):** Chế độ `RECIPE` báo lỗi `BIZ-026`; người vận hành chuyển sang chế độ `MANUAL` hoặc báo `Admin` tạo định mức tại `UC-39`.
- **Tiêu chí chấp nhận:**
  - **TC-23:** Khi `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn ghi nhận mẻ 64 hộp sữa chua nếp cẩm ngày 12/12 kèm chi phí nguyên liệu 250.000 VND thì hệ thống tạo lô mới có hạn dùng 21/12, cộng 64 hộp vào tủ lạnh Sài Gòn, chi tiết lô hiển thị giá vốn `3.906 VND/hộp`, và quỹ Sài Gòn phát sinh 1 dòng chi 250.000 VND.
  - **TC-24:** Khi `Vận hành chi nhánh (Bếp & Kho)` bỏ trống chi phí nguyên liệu khi lưu mẻ nấu thì hệ thống không tạo lô, hiển thị yêu cầu nhập chi phí nguyên liệu và tủ lạnh Sài Gòn vẫn giữ nguyên số hộp trước đó.
  - **TC-25:** Khi tài khoản `Kế toán` cố tạo mẻ nấu, hoặc tài khoản `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn cố tạo mẻ cho chi nhánh Bảo Lộc thì hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002` và tồn kho cả hai chi nhánh giữ nguyên.
  - **TC-26:** Khi quỹ Sài Gòn còn 100.000 VND và người vận hành nhập chi phí nguyên liệu 250.000 VND rút từ quỹ thì hệ thống hiển thị cảnh báo số dư quỹ không đủ trước khi cho lưu.
  - **TC-27:** Khi người vận hành nhập số hộp thành phẩm bằng 0 và bấm lưu thì hệ thống hiển thị lỗi dữ liệu không hợp lệ và không tạo lô mới.
  - **TC-27a (v1.7):** Khi `Vận hành chi nhánh` phạm vi Sài Gòn tạo mẻ `RECIPE` 64 hộp theo định mức chuẩn 63 hũ (hệ số `64/63`) và tồn kho đủ thì hệ thống trừ FIFO các lô cũ nhất, lưu snapshot `production_batch_ingredients`, tính `ingredient_cost_vnd` / `unit_actual_cost_vnd` từ tổng thành tiền các lô, **không** phát sinh thêm `cashbook_entries` và **không** bị chặn bởi `E4` kể cả khi quỹ chi nhánh còn thấp.
  - **TC-27b (v1.7):** Khi tồn một nguyên liệu trong định mức không đủ, hệ thống trả `409 BIZ-024`, không tạo lô thành phẩm và không trừ bất kỳ nguyên liệu nào (`7A`).
  - **TC-27c (v1.7):** Khi chi nhánh chưa có định mức active mà gửi `RECIPE`, hệ thống trả `422 BIZ-026`; chuyển lại `MANUAL` vẫn lưu mẻ bình thường như trước.

---

#### UC-06 — Theo dõi tồn kho tủ lạnh theo lô

- **Mã:** `UC-06`
- **Tên:** Theo dõi tồn kho tủ lạnh theo lô
- **Vai trò:**
  - **Được phép:** `Vận hành chi nhánh (Bếp & Kho)` — thao tác đầy đủ trên tủ lạnh đúng 1 chi nhánh. `Chủ shop (Admin)` — toàn quyền, xem gộp và tách riêng cả hai chi nhánh. `Sale & CSKH` — chỉ xem tổng số hộp khả dụng. `Kế toán` — chỉ xem/đối soát tồn kho và hao hụt theo giá vốn **trên đúng 1 chi nhánh được gán** (v1.6 — `4A`).
  - **Từ chối:** `Giao hàng (Shipper nội bộ)` — không truy cập. `Sale & CSKH`, `Kế toán` bị chặn mọi thao tác chỉnh sửa.
- **Luồng chính:**
  1. `Vận hành chi nhánh (Bếp & Kho)`, `Sale & CSKH`, `Kế toán` hoặc `Chủ shop (Admin)` mở màn hình Tồn kho tủ lạnh; hệ thống giới hạn dữ liệu theo phạm vi chi nhánh của chức vụ đang dùng.
  2. Hệ thống hiển thị tổng số hộp đang còn và danh sách chi tiết từng lô đang chồng trong tủ (hàng của 2–3 ngày nấu trước), sắp xếp theo thứ tự hạn dùng gần nhất trước (FEFO).
  3. Mỗi lô hiển thị: mã lô, sản phẩm, ngày nấu, ngày hết hạn, số ngày còn lại, số hộp nhập ban đầu, số hộp còn lại và trạng thái hạn dùng (`Còn hạn` / `Sắp hết hạn` / `Đã quá hạn`).
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Tồn thực tế trong tủ lệch với hệ thống do quên báo hộp lấy ăn/tặng/hỏng):** Hệ thống hiển thị nút chuyển nhanh sang `UC-07` (chỉ hiện với `Vận hành chi nhánh (Bếp & Kho)` và `Chủ shop (Admin)`) để đối chiếu và cân bằng lại tủ.
  - **E2 (Tại bước 3 — Tủ lạnh chứa lô đã quá hạn 9 ngày chưa tiêu hủy):** Hệ thống gắn nhãn trạng thái `Đã quá hạn` cho lô đó và loại toàn bộ số hộp của lô khỏi chỉ số `Tồn khả dụng để bán` nhằm ngăn bán nhầm hàng quá hạn cho khách.
  - **E3 (Tại bước 1 — Vượt phạm vi chi nhánh hoặc cố chỉnh sửa khi không có quyền):** `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn cố mở tủ lạnh Bảo Lộc, hoặc `Sale & CSKH`/`Kế toán` cố đổi số lượng tồn kho → hệ thống từ chối kèm mã `AUTH-002` và giữ nguyên số liệu.
  - **E4 (Tại bước 2 — Tủ lạnh chưa có lô nào):** Hệ thống hiển thị danh sách rỗng kèm thông báo `"Tủ lạnh chưa có lô nào"` và tổng khả dụng bằng 0.
- **Tiêu chí chấp nhận:**
  - **TC-28:** Khi tủ lạnh Sài Gòn có lô L01 hết hạn 10/12 (5 hộp, đã quá hạn), L02 hết hạn 15/12 (10 hộp) và L03 hết hạn 18/12 (20 hộp) thì danh sách tồn kho xếp theo thứ tự L01, L02, L03 và ô `Tồn khả dụng để bán` hiển thị đúng `30 hộp`.
  - **TC-29:** Khi `Vận hành chi nhánh (Bếp & Kho)` phạm vi Bảo Lộc mở màn hình tồn kho thì danh sách chỉ có các lô của tủ lạnh Bảo Lộc, không có mã lô nào của Sài Gòn.
  - **TC-30:** Khi tài khoản `Sale & CSKH` mở tồn kho thì chỉ thấy tổng số hộp khả dụng và không thấy giá vốn từng lô; khi tài khoản `Kế toán` mở tồn kho thì thấy giá vốn và giá trị hao hụt nhưng không có nút chỉnh sửa; nếu `Sale & CSKH` cố chỉnh số lượng thì hệ thống từ chối kèm mã `AUTH-002`.
  - **TC-31:** Khi một chi nhánh chưa nhập mẻ nào thì màn hình tồn kho hiển thị thông báo `"Tủ lạnh chưa có lô nào"` và `Tồn khả dụng để bán` bằng `0 hộp`.

---

#### UC-07 — Ghi nhận hao hụt và xuất không thu tiền

- **Mã:** `UC-07`
- **Tên:** Ghi nhận hao hụt và xuất không thu tiền
- **Vai trò:**
  - **Được phép:** `Vận hành chi nhánh (Bếp & Kho)` — đúng 1 chi nhánh. `Chủ shop (Admin)` — toàn quyền. `Kế toán` — chỉ xem/đối soát giá trị hao hụt **trên đúng 1 chi nhánh được gán** (v1.6 — `4A`), cố xem/ghi hao hụt chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED`.
  - **Từ chối:** `Sale & CSKH`, `Giao hàng (Shipper nội bộ)` — không truy cập. `Kế toán` bị chặn mọi thao tác ghi.
- **Luồng chính:**
  1. Khi có hộp rời tủ mà không bán thu tiền, `Vận hành chi nhánh (Bếp & Kho)` chọn lô hàng cần xuất và nhập số lượng hộp.
  2. Chọn lý do xuất cụ thể: `Hết hạn quá 9 ngày phải bỏ`, `Tặng khách dùng thử`, `Người nhà / Chủ shop lấy ăn`, hoặc `Hỏng / vỡ trong quá trình bảo quản & vận chuyển`.
  3. Hệ thống trừ số hộp khỏi lô đã chọn và ghi nhận giá trị thiệt hại theo giá vốn của lô (hiện tham chiếu 4.500 VND/hộp) vào dữ liệu tính lãi lỗ chi nhánh, không ghi tăng doanh thu.
  4. Hệ thống tự động ghi nhật ký thao tác nhạy cảm (`UC-34`) cho mỗi lần xuất hao hụt: người ghi, chi nhánh, mã lô, số hộp, lý do.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Số lượng hộp để trống hoặc nhỏ hơn hoặc bằng 0):** Hệ thống chặn lưu và hiển thị lỗi tại trường số lượng.
  - **E2 (Tại bước 1 — Số lượng xuất vượt quá số hộp còn lại của lô):** Hệ thống chặn thao tác và hiển thị số hộp tối đa hiện có trong lô đó.
  - **E3 (Tại bước 1 — Chọn lô đã có số hộp còn lại bằng 0):** Hệ thống không cho chọn lô đó để xuất và hiển thị thông báo lô đã hết hàng.
  - **E4 (Tại bước 2 — Bỏ trống lý do xuất):** Hệ thống bắt buộc chọn 1 trong các lý do chuẩn để báo cáo lãi lỗ phân tách được hàng hủy quá hạn, hàng tặng thử và hàng nội bộ tiêu dùng.
  - **E5 (Tại bước 3 — Cố sửa lại một bản ghi hao hụt đã chốt):** Hệ thống không cho sửa đè; `Vận hành chi nhánh (Bếp & Kho)` phải tạo bút toán điều chỉnh mới, và cả bản ghi gốc lẫn bản điều chỉnh đều lưu trong nhật ký để các founder đối chiếu.
  - **E6 (Tại bước 1–2 — Chức vụ hoặc phạm vi không hợp lệ):** `Kế toán`, `Sale & CSKH` hoặc `Giao hàng (Shipper nội bộ)` cố ghi hao hụt → hệ thống từ chối kèm mã `AUTH-002`; người vận hành thao tác lô của chi nhánh khác cũng bị chặn với cùng mã lỗi.
- **Tiêu chí chấp nhận:**
  - **TC-32:** Khi `Vận hành chi nhánh (Bếp & Kho)` ghi nhận xuất 2 hộp từ lô L01 (giá vốn 4.500 VND/hộp) với lý do `Người nhà / Chủ shop lấy ăn` thì tồn kho lô L01 giảm đúng 2 hộp, tổng doanh thu không đổi và mục chi phí hao hụt tăng thêm 9.000 VND.
  - **TC-33:** Khi người vận hành nhập số lượng xuất không thu tiền lớn hơn số hộp còn lại của lô thì hệ thống hiển thị lỗi kèm số hộp tối đa của lô và tồn kho lô giữ nguyên.
  - **TC-34:** Khi tài khoản `Kế toán` cố ghi nhận hao hụt thì hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002` và tồn kho không đổi; mỗi lần ghi hao hụt hợp lệ đều xuất hiện trong nhật ký thao tác nhạy cảm với đủ người ghi, mã lô, số hộp và lý do.
  - **TC-35:** Khi người vận hành bấm lưu mà chưa chọn lý do xuất thì hệ thống hiển thị lỗi tại trường lý do và tồn kho lô không thay đổi.

---

#### UC-08 — Cảnh báo lô hàng sắp hoặc đã quá hạn

- **Mã:** `UC-08`
- **Tên:** Cảnh báo lô hàng sắp hoặc đã quá hạn
- **Vai trò:**
  - **Được phép nhận cảnh báo:** Hệ thống Thời gian kích hoạt tự động → `Vận hành chi nhánh (Bếp & Kho)` đúng chi nhánh quản lý lô. `Chủ shop (Admin)` nhận bản sao toàn hệ thống.
  - **Từ chối:** `Sale & CSKH`, `Giao hàng (Shipper nội bộ)`, `Kế toán` — không nhận cảnh báo vận hành này và không mở được lô quá hạn để xuất/hủy.
- **Luồng chính:**
  1. Định kỳ mỗi đầu ngày, Hệ thống Thời gian quét toàn bộ các lô còn tồn lớn hơn 0 tại từng chi nhánh.
  2. Với các lô gần chạm mốc hết hạn 9 ngày (ngưỡng sắp hết hạn, ví dụ còn ≤ 2 ngày), hệ thống tạo cảnh báo `Sắp hết hạn` gửi tới tài khoản `Vận hành chi nhánh (Bếp & Kho)` có phạm vi đúng chi nhánh đó để ưu tiên xuất trước.
  3. Với các lô đã vượt quá hạn 9 ngày mà vẫn còn tồn lớn hơn 0, hệ thống chuyển trạng thái lô sang `Đã quá hạn`, khóa không cho xuất bán và gửi cảnh báo yêu cầu xử lý qua `UC-07`.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 3 — Người vận hành bỏ qua cảnh báo lô quá hạn nhiều ngày):** Cảnh báo tiếp tục giữ ở vị trí ưu tiên đầu tiên trong danh sách cảnh báo mỗi ngày cho đến khi số tồn của lô quá hạn được xử lý về 0 qua `UC-07`.
  - **E2 (Tại bước 2 — Lô đã hết hàng, tồn bằng 0 trước ngày hết hạn):** Hệ thống không phát cảnh báo cho lô đã bán hết để tránh làm nhiễu người vận hành.
  - **E3 (Tại bước 3 — Chức vụ không có quyền xử lý):** `Sale & CSKH`, `Kế toán`, `Giao hàng (Shipper nội bộ)` cố mở lô quá hạn để xuất/hủy → hệ thống từ chối kèm mã `AUTH-002`.
  - **E4 (Tại bước 1 — Tác vụ quét định kỳ gặp lỗi):** Hệ thống ghi nhận lỗi vào nhật ký vận hành, chạy lại sau 30 phút và giữ nguyên cảnh báo của ngày gần nhất.
  - **E5 (Tại bước 2 — Chi nhánh chưa có tài khoản `Vận hành chi nhánh (Bếp & Kho)` nhận cảnh báo):** Hệ thống giữ cảnh báo trong danh sách của `Chủ shop (Admin)` và hiển thị thông báo chi nhánh chưa có nhân sự nhận cảnh báo để gán tại `UC-33`.
- **Tiêu chí chấp nhận:**
  - **TC-36:** Khi một lô sữa chua nếp cẩm nấu từ 10 ngày trước vẫn còn 5 hộp trong tủ lạnh Sài Gòn thì lô đó hiển thị trạng thái `Đã quá hạn`, số hộp của lô không được cộng vào `Tồn khả dụng để bán`, và danh sách cảnh báo của tài khoản `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn có 1 mục cho lô này.
  - **TC-37:** Khi người vận hành đã ghi nhận hủy hết 5 hộp quá hạn đó qua `UC-07` thì mục cảnh báo của lô đó không còn xuất hiện trong danh sách cảnh báo ngày hôm sau.
  - **TC-38:** Khi một lô đã bán hết (tồn bằng 0) trước ngày hết hạn thì danh sách cảnh báo không có mục nào cho lô đó.

---

#### UC-38 — Nhập kho và tồn kho nguyên liệu theo chi nhánh *(v1.7, Mức 2 sửa/xóa 60 phút)*

- **Mã:** `UC-38`
- **Tên:** Nhập kho và tồn kho nguyên liệu theo chi nhánh
- **Vai trò:**
  - **Được phép:** `Vận hành chi nhánh (Bếp & Kho)` — đúng 1 chi nhánh được gán: nhập kho, kiểm kê điều chỉnh, xem tồn/lô/phiếu nhập, và **sửa/xóa mềm phiếu nhập kho trong vòng 60 phút đầu** (sau 60 phút chỉ được sửa `note`). `Chủ shop (Admin)` — toàn quyền mọi chi nhánh (gồm tạo/sửa danh mục nguyên liệu và sửa/xóa phiếu nhập trong 60 phút đầu / sửa `note` sau 60 phút). `Kế toán` — chỉ xem/đối soát tồn kho, phiếu nhập, giá vốn **trên đúng 1 chi nhánh được gán** (`4A`), không ghi.
  - **Từ chối:** `Sale & CSKH`, `Giao hàng (Shipper nội bộ)` — chặn hoàn toàn `403 AUTH-002` + `audit_logs.AUTH_DENIED`.
- **Luồng chính:**
  1. Mở `SCR-19` (`/kho-nguyen-lieu`), xem tồn tổng theo `(chi nhánh, nguyên liệu)` = tổng `remaining_quantity` của các lô nhập còn hàng và danh sách lô nhập sắp theo FIFO (`received_date ASC, created_at ASC, id ASC`). Không quản lý hạn sử dụng nguyên liệu (`8A`).
  2. Tạo phiếu nhập kho mới: chọn nguyên liệu, ngày nhập (`received_date`), số lượng nhập (`quantity_received`), đơn giá nhập `unit_cost_vnd` (VND/đơn vị), nguồn tiền (`BRANCH_FUND` / `EXTERNAL_OUT_OF_POCKET`), kênh tiền (`CASH`/`BANK_TRANSFER`), ghi chú. Phiếu nhập chính là một lô FIFO (`remaining_quantity = quantity_received`, `total_cost_vnd = ROUND(quantity_received * unit_cost_vnd)`).
  3. Nếu `funding_source = 'BRANCH_FUND'`: ghi **đúng 1 lần** dòng `cashbook_entries` `OUT`, `source_type = 'INGREDIENT_RECEIPT'`, `source_id = receipt.id`; nếu `EXTERNAL_OUT_OF_POCKET`: không ghi quỹ. Ghi sổ `ingredient_stock_movements` loại `RECEIPT` và `audit_logs.INGREDIENT_RECEIPT_RECORDED`.
  4. Kiểm kê điều chỉnh (`POST /api/ingredient-stock/adjustments`): nhập số lượng thực tế + lý do bắt buộc; giảm tồn trừ FIFO từ lô cũ nhất (hoặc lô chỉ định), tăng tồn tạo lô điều chỉnh cần đơn giá nhập tay bắt buộc; ghi `ingredient_stock_movements` `ADJUSTMENT` và `audit_logs.INGREDIENT_STOCK_ADJUSTED`.
  5. **Sửa phiếu nhập kho trong vòng 60 phút (`PATCH /api/ingredient-receipts/:id`):**
     - **Cửa sổ 60 phút theo giờ máy chủ DB (`NOW()`):** `NOW() - created_at <= INTERVAL '60 minutes'` (tính cả mốc đúng `60 phút 00 giây`) → `ADMIN` và `BRANCH_OPS` đúng chi nhánh được sửa các trường `ingredient_id`, `received_date`, `quantity_received`, `unit_cost_vnd`, `funding_source`, `payment_channel`, `note` (không cho phép đổi `branch_id`; muốn đổi chi nhánh thì xóa mềm rồi nhập lại).
     - **Sau 60 phút (`NOW() - created_at > INTERVAL '60 minutes'`, từ `60 phút 01 giây`):** khóa toàn bộ trường số liệu/nguyên liệu/ngày nhập/nguồn tiền/kênh tiền, **chỉ cho phép sửa `note`** (`Ghi chú`); nếu `PATCH` gửi bất kỳ trường bị khóa nào (khác `note`) → từ chối `409 BIZ-028` (không bỏ qua âm thầm).
     - **Bảo vệ lô đã phát sinh xuất dùng (`remaining_quantity < quantity_received` hoặc đã có bản ghi `production_batch_ingredients` / `ingredient_stock_movements` loại `ISSUE_BATCH` / `ADJUSTMENT` trỏ tới lô):** trong 60 phút, khóa `ingredient_id`, `unit_cost_vnd`, `received_date` (gửi khác giá trị hiện tại → `409 BIZ-027`) để không làm lệch giá vốn mẻ nấu (`UC-32`); cấm giảm `quantity_received` nhỏ hơn phần đã xuất (`new_quantity_received < quantity_received - remaining_quantity` → `409 BIZ-027`), chỉ cho tăng hoặc giảm phần còn tồn (`new_remaining_quantity = remaining_quantity + (new_quantity_received - old_quantity_received)`). Vẫn cho sửa `funding_source`, `payment_channel`, `note` (vì dòng tiền quỹ `UC-31` tách bạch với giá vốn `UC-32` theo `3A`).
     - **Ghi bù trừ append-only trong cùng `withTransaction` (`SELECT ... FOR UPDATE` dòng phiếu nhập):**
       - **Sổ kho (`ingredient_stock_movements`):** đổi `ingredient_id` (chỉ khi lô chưa xuất) ghi 2 dòng `ADJUSTMENT` (`-old_qty` cho nguyên liệu cũ, `+new_qty` cho nguyên liệu mới, `reason_code = 'RECEIPT_UPDATED'`, `total_value_vnd > 0`); đổi `quantity_received` cùng nguyên liệu ghi 1 dòng `ADJUSTMENT` với `quantity_delta = new_qty - old_qty` (`<> 0`), `unit_cost_vnd = new_unit_cost_vnd`, `total_value_vnd = Math.max(1, Math.round(Math.abs(delta) * new_unit_cost_vnd))`, `reason_code = 'RECEIPT_UPDATED'`; nếu chỉ đổi `unit_cost_vnd`/`received_date`/`funding_source`/`payment_channel`/`note` mà `quantity_delta = 0` thì không ghi dòng sổ kho mới.
       - **Sổ quỹ (`cashbook_entries`):** mọi bút toán điều chỉnh chênh lệch khi sửa phiếu nhập dùng `source_type = 'INGREDIENT_RECEIPT_REVERSAL'` với **`source_id = NULL`** (ghi rõ mã phiếu & `#id` trong `note`) để tránh đụng `uq_cashbook_entries_source (source_type, source_id) WHERE source_id IS NOT NULL` dù sửa nhiều lần. Cụ thể: `EXTERNAL_OUT_OF_POCKET → BRANCH_FUND` ghi `OUT` `new_total_cost_vnd` (kiểm số dư kênh → `409 BIZ-015`); `BRANCH_FUND → EXTERNAL_OUT_OF_POCKET` ghi `IN` `old_total_cost_vnd`; cùng `BRANCH_FUND` đổi kênh `CASH ↔ BANK_TRANSFER` ghi cặp `IN old_total_cost_vnd` (kênh cũ) + `OUT new_total_cost_vnd` (kênh mới, kiểm số dư kênh đích → `409 BIZ-015`); cùng kênh tăng tiền ghi `OUT (new_total - old_total)` (kiểm số dư → `409 BIZ-015`), giảm tiền ghi `IN (old_total - new_total)`.
       - **Nhật ký:** ghi `audit_logs.INGREDIENT_RECEIPT_UPDATED` với `before_value`/`after_value`.
  6. **Xóa mềm phiếu nhập kho trong vòng 60 phút (`DELETE /api/ingredient-receipts/:id`):**
     - Chỉ cho phép khi `NOW() - created_at <= INTERVAL '60 minutes'`, lô **chưa phát sinh xuất dùng / kiểm kê** (`remaining_quantity = quantity_received` và không có `production_batch_ingredients` / `ISSUE_BATCH` / `ADJUSTMENT` trỏ tới lô) và chi nhánh đang `ACTIVE`.
     - Trong cùng `withTransaction` (`SELECT ... FOR UPDATE`): đặt `deleted_at = NOW(), remaining_quantity = 0, updated_at = NOW()` (giữ nguyên dòng cũ); ghi 1 dòng `ingredient_stock_movements` `ADJUSTMENT` với `quantity_delta = -quantity_received`, `unit_cost_vnd = receipt.unit_cost_vnd`, `total_value_vnd = receipt.total_cost_vnd`, `reason_code = 'RECEIPT_DELETED'`; nếu phiếu gốc dùng `BRANCH_FUND`, ghi thêm 1 dòng `cashbook_entries` `IN`, `source_type = 'INGREDIENT_RECEIPT_REVERSAL'`, `source_id = NULL`, `amount_vnd = total_cost_vnd`, `payment_channel = receipt.payment_channel` (ghi mã phiếu & `#id` trong `note`) và **không chặn `BIZ-015`** vì chỉ phát sinh dòng `IN`; ghi `audit_logs.INGREDIENT_RECEIPT_DELETED`.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2 — Thiếu nguyên liệu/số lượng/đơn giá hoặc ≤ 0):** chặn lưu (`VAL-001` / `VAL-003`).
  - **E2 (Tại bước 2 — Ngày nhập trong tương lai):** chặn lưu (`VAL-004`).
  - **E3 (Tại bước 2 — Trùng mã phiếu nhập):** chặn `409 BIZ-025`.
  - **E4 (Tại bước 4 — Điều chỉnh giảm vượt tồn hoặc lô đã hết):** chặn `409 BIZ-027`; thiếu lý do điều chỉnh → `422 BIZ-010`.
  - **E5 (Tại bước 1–4 — Sai chức vụ hoặc vượt phạm vi chi nhánh, kể cả `Kế toán` cố ghi):** `403 AUTH-002` (+ `AUDIT_DENIED` với `Kế toán`); dữ liệu không thay đổi.
  - **E6 (Tại bước 2 — Trùng tên/mã danh mục nguyên liệu):** `409 BIZ-025`.
  - **E7 (Tại bước 5–6 — Phiếu nhập đã quá 60 phút so với giờ máy chủ DB):** quá 60 phút (`NOW() - created_at > INTERVAL '60 minutes'`, từ `60 phút 01 giây`) → `DELETE` bị chặn `409 BIZ-028`; `PATCH` chỉ được gửi `note` (nếu gửi bất kỳ trường số liệu/nguyên liệu/ngày nhập/nguồn tiền/kênh tiền nào → `409 BIZ-028`).
  - **E8 (Tại bước 5–6 — Lô nhập đã phát sinh xuất dùng hoặc kiểm kê):** `remaining_quantity < quantity_received` hoặc đã có `production_batch_ingredients` / `ISSUE_BATCH` / `ADJUSTMENT` tham chiếu lô → chặn xóa `409 BIZ-027`; chặn giảm `quantity_received` nhỏ hơn phần đã xuất hoặc sửa `ingredient_id`, `unit_cost_vnd`, `received_date` → `409 BIZ-027`.
  - **E9 (Tại bước 5 — Sửa phiếu làm phát sinh khoản chi `OUT` mới vượt số dư kênh sổ quỹ):** khóa `branches FOR UPDATE`, số dư kênh đích không đủ cho `OUT` phát sinh → chặn `409 BIZ-015`, không thay đổi dữ liệu. Ngược lại khi xóa mềm / giảm chi / đổi sang chi ngoài quỹ (chỉ sinh `IN` hoàn quỹ) thì không chặn `BIZ-015`.
- **Tiêu chí chấp nhận:**
  - **TC-150:** Khi `Vận hành chi nhánh` phạm vi Sài Gòn nhập 5 kg đường đơn giá 25.000đ/kg từ `BRANCH_FUND` thì tồn đường Sài Gòn tăng 5 kg, `cashbook_entries` có đúng 1 dòng `OUT` `INGREDIENT_RECEIPT` 125.000đ, `audit_logs` ghi `INGREDIENT_RECEIPT_RECORDED`.
  - **TC-151:** Khi nhập 2 lô sữa đặc giá khác nhau và kiểm kê điều chỉnh giảm 1 đơn vị, hệ thống trừ lô nhập cũ trước (FIFO theo `1B`), ghi `INGREDIENT_STOCK_ADJUSTED` và trả tồn tổng đúng sau điều chỉnh.
  - **TC-152:** Khi `Sale & CSKH`, `Giao hàng` hoặc `Kế toán` cố nhập kho/điều chỉnh, hoặc `Vận hành` cố thao tác chi nhánh khác → `403 AUTH-002`, tồn kho không đổi.
  - **TC-152a:** Khi sửa/xóa phiếu nhập trong vòng 60 phút chưa xuất dùng (`59 phút 59 giây`): `PATCH` cập nhật phiếu và ghi bút toán `INGREDIENT_RECEIPT_REVERSAL` (`source_id = NULL`) / `ADJUSTMENT` nếu có chênh lệch; `DELETE` giữ dòng cũ (`deleted_at NOT NULL`, `remaining_quantity = 0`), hoàn kho `-quantity_received` và nếu `BRANCH_FUND` ghi `IN` hoàn quỹ mà không chạm `uq_cashbook_entries_source`.
  - **TC-152b:** Khi phiếu nhập đã quá 60 phút (`60 phút 01 giây`): `DELETE` trả `409 BIZ-028`; `PATCH` chỉ `{ note }` trả `200`, còn gửi kèm bất kỳ trường số liệu/nguyên liệu nào trả `409 BIZ-028`.
  - **TC-152c:** Khi lô đã xuất dùng một phần (`remaining_quantity < quantity_received`): `DELETE` trả `409 BIZ-027`; `PATCH` giảm `quantity_received < phần đã xuất` hoặc đổi `ingredient_id`/`unit_cost_vnd`/`received_date` trả `409 BIZ-027`.

---

#### UC-39 — Định mức công thức mẻ nấu theo chi nhánh *(v1.7)*

- **Mã:** `UC-39`
- **Tên:** Định mức công thức mẻ nấu theo chi nhánh
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — tạo, sửa (sửa trực tiếp định mức đang dùng — `5A`), ngưng định mức mọi chi nhánh. `Vận hành chi nhánh (Bếp & Kho)` — chỉ xem định mức và áp định mức khi lưu mẻ nấu (`UC-04`), không sửa. `Kế toán` — chỉ xem định mức trên đúng 1 chi nhánh được gán.
  - **Từ chối:** `Sale & CSKH`, `Giao hàng (Shipper nội bộ)` — chặn hoàn toàn `403 AUTH-002`.
- **Luồng chính:**
  1. `Admin` mở `SCR-20` (`/dinh-muc-cong-thuc`), chọn chi nhánh + sản phẩm, nhập tên định mức và số hộp chuẩn `standard_output_quantity` (mặc định 63).
  2. Thêm các dòng nguyên liệu (`ingredient_id`, `quantity_per_batch > 0`), mỗi nguyên liệu tối đa 1 dòng trong cùng định mức active.
  3. Lưu định mức active theo `(branch_id, product_id)`; ghi `audit_logs` `RECIPE_CREATED` / `RECIPE_UPDATED`.
  4. Seed mẫu Sài Gòn / Sữa chua nếp cẩm (63 hũ): 63 hũ đựng, 2 hộp sữa tươi, 2 hộp sữa đặc, 0,5 kg nếp cẩm, 0,8 kg đường, 0,02 kg muối.
  5. Khi sửa định mức: áp dụng cho mẻ mới; mẻ đã lưu giữ snapshot `production_batch_ingredients` (`5A`).
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1–2 — Thiếu sản phẩm/chi nhánh, chuẩn ≤ 0, lượng nguyên liệu ≤ 0 hoặc trùng nguyên liệu):** chặn lưu (`VAL-001` / `VAL-003` / `BIZ-026`).
  - **E2 (Tại bước 3 — Trùng định mức active cùng `(branch_id, product_id)` hoặc trùng tên):** chặn `409 BIZ-025`.
  - **E3 (Tại bước 1–4 — Không phải `Admin` cố tạo/sửa, hoặc sai chi nhánh):** `403 AUTH-002` (+ `AUDIT_DENIED`); định mức không đổi.
- **Tiêu chí chấp nhận:**
  - **TC-153:** Khi `Admin` lưu định mức 63 hũ Sài Gòn với 63 hũ đựng, 2 sữa tươi, 2 sữa đặc, 0,5 kg nếp cẩm, 0,8 kg đường, 0,02 kg muối thì `GET /api/recipes?branch_id=SG&product_id=...` trả đủ 6 dòng và `UC-04` hiển thị đề xuất đúng tỷ lệ khi nhập 64 hũ (`6A`).
  - **TC-154:** Khi `Admin` sửa lượng đường từ 0,8 kg xuống 0,7 kg, mẻ cũ vẫn giữ snapshot 0,8 kg trong `production_batch_ingredients`, mẻ mới dùng 0,7 kg (`5A`), ghi `audit_logs.RECIPE_UPDATED`.
  - **TC-155:** Khi `Vận hành` hoặc `Kế toán` cố sửa định mức → `403 AUTH-002`; `Sale & CSKH`, `Giao hàng` mở màn hình → `403 AUTH-002` + `AUDIT_DENIED`.

---

### Phân hệ 3: Đơn hàng & Giao hàng

#### UC-09 — Tạo, cập nhật và hủy đơn hàng

- **Mã:** `UC-09`
- **Tên:** Tạo, cập nhật và hủy đơn hàng
- **Vai trò:**
  - **Được phép:** `Sale & CSKH` — tạo/sửa/hủy đơn trong phạm vi chi nhánh được gán, hoặc toàn hệ thống nếu trực Zalo/Page chung. `Chủ shop (Admin)` — toàn quyền, và là **chức vụ duy nhất** được hủy đơn đã thu tiền và duyệt ghi đè freeship đơn đầu. `Vận hành chi nhánh (Bếp & Kho)` — chỉ xem và nhận soạn. `Giao hàng (Shipper nội bộ)` — chỉ xem đơn được phân công. `Kế toán` — chỉ xem đơn **trên đúng 1 chi nhánh được gán** (v1.6 — `4A`), cố xem đơn chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED`.
    - **Riêng nhánh bán tại quầy (`SCR-10`):** chỉ `Chủ shop (Admin)` hoặc tài khoản **kiêm đồng thời** `Sale & CSKH` + `Vận hành chi nhánh (Bếp & Kho)` tại đúng chi nhánh đang mở mới được dùng màn hình này; thiếu 1 trong 2 vai trò → chặn `AUTH-002`. Lý do: `Thu tiền & Xuất tủ ngay` vừa bán vừa xuất kho FEFO.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` bị chặn tạo/sửa/hủy đơn; `Sale & CSKH` bị chặn khi chọn chi nhánh ngoài phạm vi.
- **Luồng chính:**
  1. `Sale & CSKH` chọn tạo đơn mới và nhập thông tin khách hàng: tên, SĐT, địa chỉ, giờ giao, ghi chú, chi nhánh phục vụ (chỉ chọn được chi nhánh nằm trong phạm vi chức vụ) và người phụ trách khách (để chăm sóc lại sau). **Ngay khi nhập đủ 10 số SĐT, hệ thống tự tra cứu hồ sơ khách (Thẻ tích điểm):** nếu SĐT **chưa từng mua** → hiện nhãn `Khách mới` và bắt buộc nhập tên để tạo hồ sơ khách mới bắt đầu tích điểm (`0/5 lần`); nếu SĐT **đã đăng ký** → hiện tên khách đã lưu, **lịch sử mua hàng trước đó** (các đơn gần nhất) và **tiến độ thẻ tích điểm `x/5 lần`** để nhân viên đọc cho khách nghe.
  2. Chọn sản phẩm và số lượng (bán lẻ theo hộp hoặc combo 5/10/20 hộp; hỗ trợ gộp nhiều sản phẩm trong 1 đơn khi mở rộng danh mục). Với combo 10 hoặc 20, hệ thống tự cộng số hộp tặng kèm theo cấu hình ở `UC-02` và hiển thị tách thành `Hộp tính tiền`, `Hộp tặng kèm combo (0 VND)`, `Hộp tặng tích điểm (0 VND)` và `Tổng số hộp thực xuất`. **Đổi thưởng Thẻ tích điểm (tự động ở đơn thứ 5):** khi hồ sơ khách đang `4/5 lần` và đơn có **≥ 5 hũ** *Sữa chua nếp cẩm* khách **trả tiền**, hệ thống **tự bật** (không cần tick) ưu đãi `Đổi 5 lần tích → Tặng 2 hũ`, tự cộng `loyalty_bonus_quantity = 2` vào dòng *Sữa chua nếp cẩm* và hiển thị `Hộp tặng tích điểm: 2`. Lúc **lưu đơn chưa trừ lần tích nào** — số dư vẫn `4/5` cho tới khi thanh toán hoàn tất ở `UC-16` (đơn thứ 5 chốt `0/5`, không cộng dồn thành `1/5`). Mỗi khách chỉ được **1 đơn đang mở** mang hộp tặng tích điểm; khách không ở `4/5`, đơn dưới 5 hũ trả tiền, đơn không có *Sữa chua nếp cẩm*, hoặc đã có đơn đang mở gắn ưu đãi → tùy chọn bị khóa (`BIZ-012` nếu vẫn cố gửi lên).
  3. Hệ thống kiểm tra tồn kho chi nhánh phục vụ: tính tổng số hộp thực tế cần xuất (số hộp mua + số hộp tặng kèm combo + **số hộp tặng tích điểm**), đối chiếu với tổng số hộp còn hạn của **riêng chi nhánh đó** (không cộng gộp tồn kho chi nhánh còn lại) và trả kết quả `Đủ hàng` hoặc `Không đủ hàng (kèm số hộp còn khả dụng)`.
  4. Nếu SĐT khách chưa có đơn nào **giao tận nơi** ở trạng thái `Hoàn tất` (tức chưa có đơn `Hoàn tất` nào mang `delivery_method = 'INTERNAL_BIKE'`; đơn `Đã hủy` và đơn `SELF_PICKUP — Khách tự ghé lấy` **không tính**), hệ thống gắn nhãn `Freeship đơn đầu` với phí giao hàng thu của khách bằng 0 VND cho cả hai chi nhánh; nếu shop phải trả phí ship thực tế, hệ thống ghi riêng phần phí shop chịu vào chi phí chi nhánh. **Hệ quả:** khách từng mua trực tiếp tại quầy hoặc từng ghé lấy hàng, hôm nay đặt giao xe máy lần đầu → **vẫn được `Freeship đơn đầu`**.
  5. Nếu không đủ hàng, `Sale & CSKH` thỏa thuận với khách và chọn `Hẹn giao ngày sau`, nhập ngày/giờ giao dự kiến; hệ thống lưu đơn nguyên số lượng ở trạng thái `Chờ mẻ mới` (không tách đơn, không chuyển hàng từ chi nhánh kia) và chưa trừ tồn kho. Đơn xuất hiện trong danh sách đơn hẹn ngày sau để `Vận hành chi nhánh (Bếp & Kho)` biết số lượng cần nấu.
  6. Hệ thống lưu đơn ở trạng thái `Chờ soạn` (hoặc `Chờ mẻ mới`); `Sale & CSKH` xem danh sách, lọc theo trạng thái và cập nhật/hủy đơn trước khi giao.
- **Nhánh bán trực tiếp tại quầy — POS gọn (`SCR-10`, `/ban-tai-quay`):**
  1. Người đứng quầy (`Chủ shop (Admin)`, hoặc tài khoản kiêm đồng thời `Sale & CSKH` + `Vận hành chi nhánh` — thiếu 1 vai trò → `AUTH-002`) mở `SCR-10`, chọn chi nhánh đang mở (Bảo Lộc bị khóa khi chưa khai trương).
  2. Chọn món bằng **nút bấm 1 chạm** theo combo/mức hũ đang mở (kèm số hộp còn khả dụng của tủ lạnh), **hoặc** bật `Khách vãng lai (không SĐT · không tích điểm)` để bỏ qua bước định danh.
  3. Nếu không phải khách vãng lai: nhập SĐT (gợi ý tối đa 5 khách theo đầu số / 4 số cuối / tên không dấu, tối thiểu 3 ký tự) → hiện tên + tiến độ `x/5 lần`. Khách đang `4/5` và giỏ có **≥ 5 hũ** *Sữa chua nếp cẩm* trả tiền thì hệ thống **tự bật** `Đổi 5 lần tích → Tặng 2 hũ` và cộng ngay `2 hũ` vào `Hộp tặng tích điểm` (không cần tick tay); đủ điều kiện nhưng chưa đủ 5 hũ thì hiện gợi ý *mua thêm để nhận 2 hũ*.
  4. Chọn `Tiền mặt` hoặc `Chuyển khoản`, rồi bấm **`Thu tiền & Xuất tủ ngay`** — hệ thống chạy trọn gói trong **1 giao dịch DB**: tạo đơn `SELF_PICKUP` (`UC-09`) → trừ kho FEFO gồm cả hộp tặng (`UC-14`) → chốt `Đã thanh toán` & `Hoàn tất` + ghi sổ tích điểm (`UC-16`): đơn thường có `paid_quantity` *Sữa chua nếp cẩm* ≥ 5 hũ → `EARN (+1)` (số dư tối đa `4/5`); **đơn thứ 5** (khách từ `4/5` + đơn đủ 5 hũ) → ghi cặp `EARN (+1)` + `REDEEM (-5)` và chốt `loyalty_stamp_count = 0`. Lỗi ở bất kỳ bước nào thì hoàn nguyên toàn bộ (không lệch tồn, không lệch điểm).
  5. **Khách vãng lai:** đơn lưu `customer_id = NULL`, `customer_phone_snapshot = NULL`, `customer_name_snapshot = 'Khách vãng lai'`; **không** tạo hồ sơ `customers`, **không** ghi sổ cái tích điểm, **không** ảnh hưởng `Freeship đơn đầu`.
  6. **Không thuộc phạm vi v1.0:** không in hóa đơn bill nhiệt, không quản lý mở/đóng ca két tiền, không quét mã vạch, không chiết khấu tay, không tính tiền thối.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Bỏ trống tên, SĐT hoặc địa chỉ khi chọn giao tận nơi, hoặc bỏ trống chi nhánh):** Hệ thống báo lỗi tại từng trường còn trống và không cho lưu đơn.
  - **E2 (Tại bước 1 — SĐT sai định dạng):** Hệ thống hiển thị lỗi định dạng tại trường SĐT và không cho lưu đơn.
  - **E3 (Tại bước 2 — Chưa chọn sản phẩm hoặc số lượng nhỏ hơn hoặc bằng 0):** Hệ thống chặn lưu và hiển thị lỗi tại dòng sản phẩm.
  - **E4 (Tại bước 3 — Đủ hộp bán nhưng thiếu hộp tặng kèm):** Ví dụ khách mua combo 10 (cần 11 hộp gồm 1 hộp tặng) mà tủ chỉ còn 10 hộp → hệ thống trả `Không đủ hàng` và đề xuất chuyển sang `Hẹn giao ngày sau`.
  - **E5 (Tại bước 3 — Kho có đủ hộp nhưng một phần đã quá hạn 9 ngày):** Hệ thống chỉ đếm số hộp còn hạn; nếu số hộp còn hạn không đủ thì trả `Không đủ hàng`.
  - **E6 (Tại bước 5 — Bỏ trống ngày hẹn giao hoặc chọn ngày trong quá khứ):** Hệ thống chặn lưu đơn và yêu cầu chọn ngày hẹn giao từ hôm nay trở đi.
  - **E7 (Tại bước 6 — Trùng đơn: cùng SĐT đã có đơn `Chờ soạn` trong cùng ngày tại cùng chi nhánh):** Hệ thống chặn lưu đơn mới kèm mã `BIZ-011` (`409`), không tạo đơn trùng và hướng dẫn kiểm tra hoặc gộp vào đơn đang `Chờ soạn` hiện có.
  - **E8 (Tại bước 6 — Sửa hoặc hủy đơn đã `Hoàn tất`):** Hệ thống khóa không cho sửa/xóa thẳng đơn đã giao và thu tiền nhằm bảo toàn sổ quỹ và tồn kho; mọi điều chỉnh phải làm bằng bút toán điều chỉnh.
  - **E9 (Tại bước 6 — Hủy đơn đã thu tiền bởi chức vụ không phải `Chủ shop (Admin)`):** `Sale & CSKH` cố hủy đơn đã thanh toán → hệ thống từ chối kèm mã `AUTH-002` và hướng dẫn chuyển cho `Chủ shop (Admin)`; khi `Chủ shop (Admin)` hủy thành công, hệ thống bắt buộc nhập lý do và tự động ghi vào nhật ký thao tác nhạy cảm (`UC-34`). Nếu đơn đã được cộng **1 lần tích** ở `UC-16`, hệ thống tự động ghi sổ cái `EARN_REVERT` (`-1` lần) và cập nhật lại `customers.loyalty_stamp_count`; nếu đơn có **đổi thưởng** (`loyalty_bonus_quantity > 0`), hệ thống hoàn `+5` lần tích (`REDEEM_REVERT`) để khách không mất phần đã đổi.
  - **E10 (Tại bước 4 — Khách cũ xin ghi đè `Freeship đơn đầu`):** Hệ thống cảnh báo SĐT này đã có đơn hoàn tất trước đó; chỉ `Chủ shop (Admin)` được duyệt ghi đè, bắt buộc nhập lý do ưu đãi và mọi lần ghi đè đều ghi vào nhật ký thao tác nhạy cảm.
  - **E11 (Tại bước 6 — Mất kết nối khi lưu đơn):** Hệ thống không tạo đơn, giữ nguyên dữ liệu đã nhập trên form và hiển thị thông báo yêu cầu thử lại.
  - **E12 (Tại bước 1–6 — Chức vụ hoặc phạm vi không hợp lệ):** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố tạo/sửa đơn → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` cố tạo đơn cho chi nhánh ngoài phạm vi được gán → cùng mã `AUTH-002`.
  - **E13 (Tại bước 2 — Đổi thưởng Thẻ tích điểm không hợp lệ):** Hệ thống chặn lưu đơn kèm mã `BIZ-012` (`409`) khi hồ sơ khách **không ở `4/5`** lần tích, hoặc khi đơn không có dòng *Sữa chua nếp cẩm* (sản phẩm đủ điều kiện) đạt **≥ 5 hũ trả tiền**, hoặc khi khách đã có **một đơn đang mở** mang hộp tặng tích điểm, hoặc khi cùng một đơn cố gửi đổi thưởng nhiều hơn 1 lần; số dư thẻ tích điểm và đơn hàng giữ nguyên.
- **Tiêu chí chấp nhận:**
  - **TC-39:** Khi `Sale & CSKH` tạo đơn 1 combo 10 hộp tại Sài Gòn với đủ tên, SĐT, địa chỉ, giờ giao và kho còn đủ 11 hộp thì đơn được lưu ở trạng thái `Chờ soạn` với `Hộp tính tiền: 10`, `Hộp tặng kèm: 1`, `Tổng số hộp thực xuất: 11` và tổng tiền 90.000 VND.
  - **TC-40:** Khi `Sale & CSKH` tạo đơn thứ hai cho cùng một SĐT trong cùng ngày tại Sài Gòn trong lúc đơn đầu đang `Chờ soạn` thì hệ thống chặn lưu đơn mới kèm mã `BIZ-011` và hướng dẫn kiểm tra hoặc gộp vào đơn hiện có.
  - **TC-41:** Khi `Sale & CSKH` cố hủy một đơn đã ở trạng thái `Đã thanh toán` thì hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002` và đơn giữ nguyên; khi `Chủ shop (Admin)` hủy đơn đó kèm lý do thì đơn chuyển `Đã hủy` và nhật ký có thêm 1 dòng ghi rõ người hủy, thời điểm và lý do.
  - **TC-42:** Khi tủ lạnh Sài Gòn còn 12 hộp còn hạn và Bảo Lộc còn 50 hộp, nếu tạo đơn 20 hộp tại Sài Gòn thì hệ thống báo `Không đủ hàng` kèm `còn 12 hộp` và không cộng dồn tồn kho của Bảo Lộc.
  - **TC-43:** Khi tủ lạnh Sài Gòn còn đúng 10 hộp và khách đặt combo 10 hộp (tặng 1 hộp, tổng cần 11 hộp) thì hệ thống báo `Không đủ hàng` và hiển thị tùy chọn `Hẹn giao ngày sau`.
  - **TC-44:** Khi khách đặt 20 hộp tại Sài Gòn lúc tủ còn 12 hộp và `Sale & CSKH` chọn hẹn giao ngày mai thì đơn được lưu nguyên 20 hộp ở trạng thái `Chờ mẻ mới` và tồn kho Sài Gòn không bị trừ.
  - **TC-45:** Khi `Sale & CSKH` chọn `Hẹn giao ngày sau` nhưng bỏ trống ngày hẹn giao và bấm lưu thì hệ thống hiển thị lỗi tại trường ngày hẹn và không tạo đơn.
  - **TC-46:** Khi khách hàng đặt đơn đầu tiên tại Sài Gòn hoặc Bảo Lộc thì đơn hiển thị nhãn `Freeship đơn đầu` và phí giao hàng thu của khách bằng `0 VND`.
  - **TC-47:** Khi khách hàng đặt đơn thứ hai bằng cùng SĐT thì đơn mới không có nhãn `Freeship đơn đầu` và phí giao hàng hiển thị theo mức thu thông thường.
  - **TC-48:** Khi khách có một đơn trước đó đã ở trạng thái `Đã hủy` và chưa có đơn `Hoàn tất` nào, đơn mới của khách vẫn được gắn nhãn `Freeship đơn đầu`.
  - **TC-49:** Khi khách cũ xin freeship ghi đè, `Sale & CSKH` bị chặn với thông báo không đủ quyền kèm mã `AUTH-002`; còn `Chủ shop (Admin)` duyệt được khi nhập lý do, và nhật ký có thêm 1 dòng ghi đè freeship.
  - **TC-50:** Khi `Sale & CSKH` nhập SĐT `0912345` (thiếu số) và bấm lưu thì hệ thống hiển thị lỗi định dạng tại trường SĐT và không tạo đơn.
  - **TC-51:** Khi tài khoản `Kế toán` cố tạo đơn hàng thì hệ thống từ chối kèm mã `AUTH-002`; khi `Sale & CSKH` phạm vi Sài Gòn cố tạo đơn cho Bảo Lộc thì hệ thống cũng từ chối với cùng mã lỗi và đơn không được tạo.
  - **TC-51a:** Khi `Sale & CSKH` nhập SĐT `0901234567` chưa có hồ sơ khách và bấm ra khỏi ô SĐT thì hệ thống hiển thị nhãn `Khách mới` kèm tiến độ `0/5 lần` và bắt buộc nhập tên trước khi lưu đơn.
  - **TC-51b:** Khi `Sale & CSKH` nhập SĐT của khách đã có hồ sơ thì hệ thống hiển thị tên khách, **lịch sử mua hàng trước đó** (các đơn gần nhất của SĐT đó) và tiến độ thẻ tích điểm hiện tại, không cần mở màn hình khác.
  - **TC-51c:** Khi khách đang có `4/5` lần tích, tạo đơn 5 hũ *Sữa chua nếp cẩm* tại Sài Gòn (tủ còn đủ 7 hộp) thì hệ thống **tự bật** `Đổi 5 lần tích → Tặng 2 hũ`, đơn lưu ở `Chờ soạn` với `Hộp tính tiền: 5`, `Hộp tặng kèm combo: 0`, `Hộp tặng tích điểm: 2`, `Tổng thực xuất: 7`, và **thẻ tích điểm của khách vẫn hiện `4/5`** (chưa cộng, chưa trừ); chỉ khi `UC-16` thanh toán hoàn tất thì thẻ mới về `0/5`. Nếu khách chỉ có `4/5` nhưng đơn dưới 5 hũ trả tiền, hoặc khách đang `0..3/5`, hoặc đơn không có *Sữa chua nếp cẩm* thì hệ thống khóa tùy chọn và trả `BIZ-012` khi vẫn cố gửi lên.
  - **TC-51d:** Khi đơn thứ 5 (`Hộp tặng tích điểm: 2`) **chưa** thu tiền mà bị `Chủ shop (Admin)` hủy kèm lý do thì thẻ tích điểm của khách **giữ nguyên `4/5`** và đơn chuyển `Đã hủy`, không phát sinh dòng nào trong `customer_loyalty_ledgers`. Nếu đơn **đã** thu tiền (thẻ đã về `0/5`) rồi mới bị hủy thì hệ thống ghi `REDEEM_REVERT (+5)` + `EARN_REVERT (-1)` để thẻ trở về `4/5`.
  - **TC-51e:** Khi bán tại quầy (`SCR-10`) cho **khách vãng lai không SĐT** 6 hũ *Sữa chua nếp cẩm* bằng `Tiền mặt` và bấm `Thu tiền & Xuất tủ ngay` thì hệ thống tạo **1 đơn** `delivery_method = 'SELF_PICKUP'`, `status = 'COMPLETED'`, `payment_status = 'PAID'`, `customer_id = NULL`, `customer_phone_snapshot = NULL`, `customer_name_snapshot = 'Khách vãng lai'`; tồn tủ lạnh giảm đúng 6 hộp theo FEFO; **không** phát sinh bản ghi mới trong `customers` và **không** có dòng nào trong `customer_loyalty_ledgers`.
  - **TC-51f:** Khi khách có SĐT đã mua `Hoàn tất` **tại quầy** (`SELF_PICKUP`) 10 hũ, sau đó đặt đơn **giao xe máy** (`INTERNAL_BIKE`) lần đầu thì đơn mới **vẫn được gắn nhãn `Freeship đơn đầu`** với phí giao hàng thu của khách `0 VND`; ngược lại nếu khách đã có 1 đơn `Hoàn tất` giao xe máy trước đó thì đơn mới **không** còn nhãn này.

---

#### UC-12 — Áp dụng và duyệt giảm giá ngoại lệ cho người quen

- **Mã:** `UC-12`
- **Tên:** Áp dụng và duyệt giảm giá ngoại lệ cho người quen
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — **duy nhất** có quyền áp dụng và duyệt giảm giá ngoại lệ (phạm vi toàn hệ thống). `Sale & CSKH` — chỉ được đề xuất giảm giá và chờ duyệt. `Kế toán` — chỉ xem các khoản giảm giá để đối soát lãi lỗ.
  - **Từ chối:** `Sale & CSKH` bị chặn tự áp dụng; `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` — không truy cập.
- **Luồng chính:**
  1. Trong quá trình tạo hoặc cập nhật đơn hàng, `Chủ shop (Admin)` chọn áp dụng `Giảm giá người quen`.
  2. Nhập số tiền giảm (VND) và ghi chú lý do (ví dụ: "Bạn của founder A").
  3. Hệ thống giữ nguyên giá niêm yết gốc, ghi riêng khoản `Giảm giá` và tính `Số tiền thực thu dự kiến = Giá niêm yết - Giảm giá`.
  4. Hệ thống tự động ghi nhật ký thao tác nhạy cảm (`UC-34`): người duyệt giảm giá, đơn nào, số tiền, lý do — để các founder đối chiếu khi chia lợi nhuận.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2 — Số tiền giảm lớn hơn giá trị đơn hàng hoặc là số âm):** Hệ thống báo lỗi và không cho lưu, đảm bảo tiền thực thu không bị âm.
  - **E2 (Tại bước 2 — Bỏ trống lý do giảm giá):** Hệ thống chặn lưu và yêu cầu nhập lý do để lưu vết đối chiếu giữa các founder.
  - **E3 (Tại bước 3 — Giảm giá xuống thấp hơn giá vốn):** Hệ thống hiển thị cảnh báo `"Giá sau giảm thấp hơn giá vốn tham chiếu"` để `Chủ shop (Admin)` xác nhận trước khi lưu, tránh lỗ vô thức.
  - **E4 (Tại bước 1–2 — Chức vụ không có quyền áp dụng):** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố tự nhập giảm giá ngoại lệ → hệ thống từ chối kèm mã `AUTH-002`.
  - **E5 (Tại bước 1 — `Sale & CSKH` đề xuất giảm giá thay vì tự áp dụng):** Đơn chờ ở trạng thái `Chờ duyệt giảm giá` cho tới khi `Chủ shop (Admin)` phê duyệt hoặc từ chối; cả hai quyết định đều ghi vào nhật ký thao tác nhạy cảm, và đơn `Bị từ chối` giữ nguyên giá niêm yết.
- **Tiêu chí chấp nhận:**
  - **TC-52:** Khi `Chủ shop (Admin)` giảm 10.000 VND kèm lý do `Bạn của founder A` cho đơn combo 10 hộp (90.000 VND) thì chi tiết đơn hiển thị `Giá gốc: 90.000 VND`, `Giảm giá: 10.000 VND`, `Thực thu: 80.000 VND`, và nhật ký thao tác nhạy cảm có 1 dòng mới với đủ người duyệt, thời điểm, mã đơn, số tiền và lý do.
  - **TC-53:** Khi `Chủ shop (Admin)` nhập số tiền giảm lớn hơn tổng giá trị đơn hàng thì hệ thống chặn lưu và hiển thị lỗi; khi `Sale & CSKH` cố tự áp dụng giảm giá ngoại lệ thì hệ thống từ chối kèm mã `AUTH-002` và đơn giữ nguyên giá niêm yết.
  - **TC-54:** Khi `Chủ shop (Admin)` nhập số tiền giảm nhưng bỏ trống lý do và bấm lưu thì hệ thống chặn lưu, hiển thị lỗi tại trường lý do và đơn chưa được cập nhật.
  - **TC-55:** Khi `Sale & CSKH` gửi đề xuất giảm giá thì đơn hiển thị trạng thái `Chờ duyệt giảm giá`; khi `Chủ shop (Admin)` bấm từ chối thì đơn chuyển `Bị từ chối`, giá niêm yết trên đơn không đổi và nhật ký có 1 dòng ghi quyết định từ chối.

---

#### UC-14 — Soạn và giao đơn hàng

- **Mã:** `UC-14`
- **Tên:** Soạn và giao đơn hàng
- **Vai trò:**
  - **Được phép:** `Vận hành chi nhánh (Bếp & Kho)` — thực hiện **bước 1–4** (nhận soạn, xuất kho theo lô FEFO, đóng gói, phân công giao) tại đúng 1 chi nhánh. `Giao hàng (Shipper nội bộ)` — thực hiện **bước 5** (nhận đơn được phân công, cập nhật trạng thái giao) tại chi nhánh. `Chủ shop (Admin)` — toàn quyền cả hai phần việc.
  - **Từ chối:** `Sale & CSKH` và `Kế toán` — chỉ xem đơn giao đúng 1 chi nhánh được gán (v1.6 — `4A`), bị chặn bấm `Nhận soạn đơn` và xuất kho; `Giao hàng` bị chặn xem/cập nhật đơn không được phân công; `Vận hành chi nhánh` bị chặn thao tác đơn của chi nhánh khác.
- **Luồng chính:**
  1. `Vận hành chi nhánh (Bếp & Kho)` xem danh sách đơn `Chờ soạn` của chi nhánh mình và bấm `Nhận soạn đơn` (gán đích danh người đang soạn để chống 2 người soạn trùng).
  2. Chuẩn bị đủ số hộp (gồm cả hộp tặng kèm combo và **hộp tặng Thẻ tích điểm**); hệ thống đề xuất trừ tồn theo nguyên tắc hết hạn trước xuất trước (FEFO) từ các lô còn hạn của chi nhánh: lấy lô hết hạn gần nhất trước, nếu lô đó không đủ thì tự động chia xuất tiếp từ lô kế tiếp còn hạn. Hệ thống cập nhật giảm số tồn từng lô và lưu vết lịch sử xuất (đơn nào lấy bao nhiêu hộp từ lô nào) để tính đúng giá vốn thực tế.
  3. Chọn phương thức giao: `Nhân viên đi xe máy giao`, `Khách tự ghé lấy`, hoặc `Đơn vị vận chuyển ngoài` (`UC-18`). Hệ thống hiển thị nhãn `Freeship đơn đầu` nếu đơn đã được chốt ở `UC-09`.
  4. `Vận hành chi nhánh (Bếp & Kho)` chuyển trạng thái sang `Sẵn sàng giao` và phân công đơn cho một tài khoản `Giao hàng (Shipper nội bộ)` tại chi nhánh (hoặc tự giao nếu tài khoản đó mang thêm chức vụ `Giao hàng`).
  5. `Giao hàng (Shipper nội bộ)` nhận đơn được phân công, chuyển trạng thái sang `Đang giao`. Khi khách nhận hàng xong, thực hiện `UC-16: Thu tiền đơn hàng` (nếu đơn chưa trả trước hoặc khách mua thêm hộp) và chuyển đơn sang `Hoàn tất`.
  > **Đơn bán trực tiếp tại quầy (`SCR-10`):** bước 1–4 ở trên **không** chạy riêng lẻ; chúng được gọi **bên trong cùng 1 giao dịch** khi người đứng quầy bấm `Thu tiền & Xuất tủ ngay` (trừ kho FEFO gồm cả hộp tặng combo và hộp tặng tích điểm, rồi chốt thu tiền ngay — xem `UC-16`). Nếu giao dịch lỗi giữa đường thì toàn bộ phần trừ tồn được hoàn nguyên.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Hai người ở cùng chi nhánh cùng mở và soạn một đơn):** Khi người thứ nhất đã bấm `Nhận soạn`, hệ thống khóa nút nhận và hiển thị `"Đang được [Tên người soạn] soạn"` để người thứ hai không soạn trùng.
  - **E2 (Tại bước 2 — Lô được đề xuất vừa quá hạn 9 ngày):** Hệ thống không lấy hàng từ lô đã quá hạn; nếu các lô còn hạn không đủ, hệ thống chặn xuất kho và báo thiếu hàng.
  - **E3 (Tại bước 2 — Lô trong tủ thực tế bị thiếu do hao hụt chưa ghi):** Người vận hành chuyển sang lô còn hạn khác hoặc ghi nhận hao hụt qua `UC-07` trước khi xuất đơn.
  - **E4 (Tại bước 2 — Hai đơn xuất đồng thời trên cùng lô cuối làm tồn khả dụng không còn đủ):** Hệ thống chặn thao tác đến sau, báo tồn kho vừa thay đổi và yêu cầu tải lại số tồn lô hiện tại trước khi thao tác lại.
  - **E5 (Tại bước 4 — Chi nhánh chưa có tài khoản `Giao hàng (Shipper nội bộ)` để phân công):** Hệ thống giữ đơn ở `Sẵn sàng giao` và hiển thị thông báo đề nghị `Chủ shop (Admin)` gán nhân sự tại `UC-33`.
  - **E6 (Tại bước 5 — Giao hàng thất bại: khách không nghe máy, bom hàng, vỡ hàng):** `Giao hàng (Shipper nội bộ)` chọn trạng thái `Giao thất bại` và chọn hướng xử lý hàng: `Nhập hoàn lại tủ` (nếu hàng còn nguyên và còn hạn) hoặc chuyển để `Vận hành chi nhánh (Bếp & Kho)` ghi nhận hủy/vỡ qua `UC-07` (không ghi nhận doanh thu). Nếu đơn **đã thu tiền** và đã được cộng **1 lần tích** ở `UC-16`, hệ thống tự động ghi `EARN_REVERT` (`-1` lần) như trường hợp hủy đơn; nếu đơn có **hộp tặng tích điểm** thì hoàn `+5` lần tích (`REDEEM_REVERT`).
  - **E7 (Tại bước 5 — Chuyển ngược trạng thái một đơn đã `Hoàn tất`):** Hệ thống khóa mọi thay đổi trạng thái của đơn đã hoàn tất; điều chỉnh phải làm bằng bút toán ở nghiệp vụ gốc.
  - **E8 (Tại bước 1–5 — Chức vụ hoặc phạm vi không hợp lệ):** `Sale & CSKH` hoặc `Kế toán` cố bấm `Nhận soạn đơn`/xuất kho → hệ thống từ chối kèm mã `AUTH-002`; `Vận hành chi nhánh` thao tác đơn hoặc lô của chi nhánh khác → cùng mã `AUTH-002`; `Giao hàng` mở đơn của người khác hoặc chi nhánh khác → cùng mã `AUTH-002` và không hiển thị thông tin khách.
  - **E9 (Tại bước 5 — `Vận hành chi nhánh` không kiêm chức vụ `Giao hàng` cố tự cập nhật trạng thái giao tận nơi):** Hệ thống từ chối chuyển sang `Đang giao`/`Hoàn tất` cho đơn giao tận nơi và chỉ cho phép thao tác với đơn `Khách tự ghé lấy`.
- **Tiêu chí chấp nhận:**
  - **TC-56:** Khi tài khoản A (`Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn) bấm `Nhận soạn` cho đơn #01 thì trên màn hình của tài khoản B (cùng chức vụ, cùng chi nhánh), đơn #01 hiển thị người phụ trách là A và nút `Nhận soạn` bị khóa.
  - **TC-57:** Khi đơn hàng chuyển sang `Hoàn tất` thì tồn kho chi nhánh đã giảm đúng tổng số hộp thực xuất (gồm hộp tặng combo và **hộp tặng tích điểm**) và trạng thái thanh toán của đơn hiển thị `Đã thanh toán`.
  - **TC-58:** Khi tài khoản `Giao hàng (Shipper nội bộ)` mở một đơn không được phân công cho mình thì hệ thống hiển thị thông báo không đủ quyền kèm mã `AUTH-002` và tên, SĐT, địa chỉ khách của đơn đó không hiển thị.
  - **TC-59:** Khi tủ lạnh Sài Gòn có lô L01 (còn 5 hộp, hạn 15/12) và lô L02 (còn 60 hộp, hạn 18/12), nếu xuất đơn 11 hộp (combo 10 + 1 tặng) thì lô L01 giảm đúng 5 hộp, lô L02 giảm đúng 6 hộp và lịch sử xuất ghi đúng 2 dòng, mỗi dòng ghi một mã lô (`L01` và `L02`).
  - **TC-60:** Khi lô L01 đã quá hạn 9 ngày thì hệ thống bỏ qua L01 và chỉ trừ tồn từ các lô còn hạn.
  - **TC-60a:** Khi xuất kho FEFO cho đơn có `Hộp tặng tích điểm: 2` (ví dụ đơn 5 hũ trả tiền + 2 hũ tặng thẻ) thì lịch sử xuất lô ghi đủ **7 hộp** chia theo các lô còn hạn, không bỏ sót 2 hũ tặng.
  - **TC-61:** Khi `Vận hành chi nhánh (Bếp & Kho)` không mang kèm chức vụ `Giao hàng` cố chuyển một đơn giao tận nơi sang `Đang giao` thì hệ thống từ chối và trạng thái đơn vẫn là `Sẵn sàng giao`.
  - **TC-62:** Khi `Vận hành chi nhánh` phạm vi Sài Gòn cố xuất kho một lô thuộc tủ lạnh Bảo Lộc thì hệ thống từ chối kèm mã `AUTH-002` và tồn kho hai chi nhánh giữ nguyên.
  - **TC-63:** Khi hai đơn cùng được xác nhận xuất trên lô cuối cùng chỉ còn đủ cho 1 đơn thì đơn xác nhận sau hiển thị thông báo tồn kho vừa thay đổi và không bị trừ tồn.
  - **TC-64:** Khi đơn đã sẵn sàng giao trong lúc chi nhánh chưa có tài khoản `Giao hàng (Shipper nội bộ)` nào thì màn hình hiển thị thông báo cần gán nhân sự tại `UC-33` và trạng thái đơn vẫn là `Sẵn sàng giao`.

---

#### UC-16 — Thu tiền đơn hàng

- **Mã:** `UC-16`
- **Tên:** Thu tiền đơn hàng
- **Vai trò:**
  - **Được phép:** `Giao hàng (Shipper nội bộ)` — thu tiền các đơn được phân công (gồm tiền lẻ mua thêm hộp của gói tháng). `Vận hành chi nhánh (Bếp & Kho)` — thu tiền khi khách tự ghé lấy tại đúng chi nhánh mình. `Chủ shop (Admin)` — toàn quyền. `Kế toán` — chỉ xem/đối soát.
  - **Từ chối:** `Sale & CSKH`, `Kế toán` bị chặn xác nhận thu tiền; `Giao hàng` bị chặn thu đơn không được phân công; `Vận hành chi nhánh` bị chặn thu đơn của chi nhánh khác.
- **Luồng chính:**
  1. Khi giao hàng (hoặc khi khách tự ghé lấy), người thu xác nhận số tiền thực thu từ khách (tiền đơn lẻ, hoặc tiền lẻ mua thêm hộp phát sinh trong tuần giao gói tháng).
  2. Chọn hình thức thanh toán: `Tiền mặt` hoặc `Chuyển khoản`.
  3. Hệ thống ghi nhận trạng thái `Đã thanh toán` cho đơn, tự động cộng số tiền thực thu vào sổ quỹ của đúng chi nhánh đó (`UC-31`) và ghi nhận nghĩa vụ nộp tiền thu hộ của `Giao hàng (Shipper nội bộ)` để `Kế toán` đối soát. **Đồng thời chốt Thẻ tích điểm — đây là thời điểm duy nhất số dư thẻ thay đổi:** nếu tổng `paid_quantity` của *Sữa chua nếp cẩm* trong đơn **≥ 5 hũ** (không tính hũ tặng combo, không tính hũ tặng tích điểm) thì hệ thống ghi sổ cái `EARN` (`+1` lần), **tối đa 1 lần/đơn**, cộng dồn với hộp tặng combo, **dùng chung toàn hệ thống** và **không hết hạn**. **Đơn thứ 5** (khách đang `4/5` và đơn có ≥ 5 hũ trả tiền, đã được gắn `loyalty_bonus_quantity = 2` từ `UC-09`) → ghi **cặp bút toán `EARN (+1)` + `REDEEM (-5)` trong cùng transaction** và chốt `customers.loyalty_stamp_count = 0`; **không** cộng dồn thành `1/5` (số dư luôn trong `0..4`).
  > **Đơn bán trực tiếp tại quầy (`SCR-10`):** bước 1–3 chạy ngay trong giao dịch `Thu tiền & Xuất tủ ngay`, cùng lúc với `UC-09` (tạo đơn `SELF_PICKUP`) và `UC-14` (xuất kho FEFO). Đơn của **khách vãng lai** (`customer_id = NULL`) **không** ghi `EARN`; đơn có SĐT và `paid_quantity` của *Sữa chua nếp cẩm* ≥ 5 hũ thì **chốt ngay trong transaction**: đơn thường → `+1` lần (tối đa `4/5`); **đơn thứ 5** → cặp `EARN (+1)` + `REDEEM (-5)` để thẻ về `0/5`, kèm toast `Đã tặng 2 hũ · thẻ về 0/5` cho nhân viên đọc với khách.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Số tiền thực thu để trống hoặc nhỏ hơn 0):** Hệ thống chặn lưu và hiển thị lỗi tại trường số tiền.
  - **E2 (Tại bước 2 — Chưa chọn hình thức thanh toán):** Hệ thống chặn xác nhận và hiển thị yêu cầu chọn hình thức thanh toán.
  - **E3 (Tại bước 1 — Xác nhận thu tiền cho đơn đã ở trạng thái `Đã thanh toán`):** Hệ thống chặn thao tác, hiển thị thông báo đơn đã được thu tiền và số dư quỹ không thay đổi.
  - **E4 (Tại bước 1 — Số tiền khách trả khác số tiền dự kiến, ví dụ khách mua thêm hộp ngay lúc giao):** Người thu nhập số hộp mua thêm (tồn kho do `Vận hành chi nhánh (Bếp & Kho)` xác nhận nếu cần) và số tiền thực thu mới kèm ghi chú; hệ thống chỉ cộng đúng số thực thu vào quỹ chi nhánh.
  - **E5 (Tại bước 1 — Đơn thuộc gói tháng đã trả trước 1 cục và khách không mua thêm hộp):** Hệ thống hiển thị `Cần thu: 0 VND (Đã trả trước gói tháng)` để tránh thu trùng tiền của khách.
  - **E6 (Tại bước 1–2 — Chức vụ hoặc phạm vi không hợp lệ):** `Giao hàng (Shipper nội bộ)` xác nhận thu tiền cho đơn của người khác → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` hoặc `Kế toán` cố xác nhận thu tiền → cùng mã `AUTH-002`; `Vận hành chi nhánh` thu đơn khách ghé lấy của chi nhánh khác → cùng mã `AUTH-002`.
  - **E7 (Tại bước 3 — Đơn không đủ điều kiện tích điểm):** Đơn không có *Sữa chua nếp cẩm* hoặc tổng `paid_quantity` của sản phẩm đó `< 5` hũ → hệ thống vẫn chốt thu tiền bình thường nhưng **không** ghi `EARN`, thẻ tích điểm của khách không đổi (kể cả khách đang `4/5`).
  - **E8 (Tại bước 3 — Đơn thứ 5 mất điều kiện đổi thưởng ngay lúc chốt):** Đơn đã được gắn `loyalty_bonus_quantity = 2` nhưng khi chốt khách đã có **đơn khác hoàn tất trước** làm thẻ rời khỏi `4/5`, hoặc đơn bị sửa xuống dưới 5 hũ trả tiền → hệ thống **không** ghi cặp `EARN` + `REDEEM`, chỉ cộng `EARN (+1)` nếu đơn còn đủ 5 hũ trả tiền; phần hộp tặng coi như hàng tặng không tính điểm và ghi cảnh báo vào nhật ký thao tác nhạy cảm (`UC-34`).
- **Tiêu chí chấp nhận:**
  - **TC-65:** Khi `Giao hàng (Shipper nội bộ)` xác nhận thu 90.000 VND bằng `Chuyển khoản` cho đơn #05 được phân công tại Sài Gòn thì đơn chuyển trạng thái `Đã thanh toán` và số dư quỹ chi nhánh Sài Gòn tăng đúng 90.000 VND.
  - **TC-66:** Khi giao một đợt thuộc gói tháng đã trả trước và khách mua thêm 2 hộp lẻ (18.000 VND) thì hệ thống chỉ ghi nhận thu thêm 18.000 VND và không tính lại tiền các hộp đã trả trước.
  - **TC-67:** Khi `Giao hàng (Shipper nội bộ)` cố thu tiền cho đơn của người khác thì hệ thống từ chối kèm mã `AUTH-002`; khi `Sale & CSKH` hoặc `Kế toán` cố xác nhận thu tiền thì hệ thống cũng từ chối với cùng mã lỗi và số dư quỹ không đổi.
  - **TC-68:** Khi `Giao hàng (Shipper nội bộ)` bấm xác nhận thu tiền cho một đơn đã ở trạng thái `Đã thanh toán` thì hệ thống hiển thị thông báo đơn đã được thu tiền và số dư quỹ Sài Gòn không tăng thêm.
  - **TC-69:** Khi `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn cố thu tiền một đơn khách ghé lấy thuộc chi nhánh Bảo Lộc thì hệ thống từ chối kèm mã `AUTH-002` và đơn giữ nguyên trạng thái chưa thanh toán.
  - **TC-69a:** Khi thu tiền hoàn tất một đơn có **5 hũ trả tiền** *Sữa chua nếp cẩm* của khách đang có `3/5` lần tích thì thẻ tích điểm của khách tăng lên `4/5` lần và sổ cái ghi đúng 1 dòng `EARN` (`+1`).
  - **TC-69b:** Khi thu tiền hoàn tất một đơn **combo 20 hũ** (20 hũ trả tiền + 3 hũ tặng combo) của khách đang có `0/5` lần tích thì thẻ tích điểm của khách chỉ tăng **1 lần** (thành `1/5`), không tăng 4 lần; đơn 4 hũ trả tiền thì không tăng lần nào.
  - **TC-69c:** Khi thu tiền hoàn tất đơn có 5 hũ trả tiền đã được chốt `EARN`, sau đó `Chủ shop (Admin)` hủy đơn đó kèm lý do thì thẻ tích điểm của khách bị trừ lại `1` lần (sổ cái ghi `EARN_REVERT`) và không bao giờ xuống dưới `0` lần.
  - **TC-69d:** Khi thu tiền hoàn tất **đơn thứ 5** (khách đang `4/5`, đơn 5 hũ trả tiền + 2 hũ tặng tích điểm) thì sổ cái có đúng **2 dòng trong cùng transaction**: `EARN (+1)` và `REDEEM (-5)`; `customers.loyalty_stamp_count` chốt `0` (không phải `1`); `paid_quantity` của đơn vẫn ghi `5`, không cộng `2` hũ tặng.
  - **TC-69e:** Khi `Chủ shop (Admin)` hủy đơn thứ 5 **sau** khi đã thu tiền (thẻ đang `0/5`) thì hệ thống ghi thêm `REDEEM_REVERT (+5)` và `EARN_REVERT (-1)`, đưa `loyalty_stamp_count` về đúng `4`; còn nếu hủy **trước** khi thu tiền thì thẻ vẫn `4/5` và không có dòng nào trong sổ cái.

---

#### UC-18 — Điều phối giao qua đơn vị vận chuyển ngoài

- **Mã:** `UC-18`
- **Tên:** Điều phối giao qua đơn vị vận chuyển ngoài
- **Vai trò:**
  - **Được phép:** `Sale & CSKH` — tạo vận đơn và nhập mã vận đơn/phí ship trên đơn. `Vận hành chi nhánh (Bếp & Kho)` — bàn giao kiện hàng cho đơn vị vận chuyển tại đúng chi nhánh. `Chủ shop (Admin)` — toàn quyền. `Kế toán` — chỉ xem phí ship. Đơn vị vận chuyển ngoài — cập nhật trạng thái giao.
  - **Từ chối:** `Giao hàng (Shipper nội bộ)` và `Kế toán` bị chặn tạo/sửa vận đơn; `Vận hành chi nhánh` bị chặn bàn giao đơn của chi nhánh khác.
  - *(Chuẩn bị sẵn cho kế hoạch dùng bên vận chuyển ngoài trong vài tháng tới.)*
- **Luồng chính:**
  1. Khi không tự đi xe máy giao, `Sale & CSKH` chọn phương thức `Đơn vị vận chuyển ngoài`.
  2. Nhập tên đơn vị vận chuyển, mã vận đơn, phí ship thực tế, phần phí khách trả / shop bù chênh (nếu có), và số tiền thu hộ (COD) nếu đơn chưa thanh toán.
  3. `Vận hành chi nhánh (Bếp & Kho)` xác nhận bàn giao kiện hàng; hệ thống ghi nhận trạng thái `Đã bàn giao shipper`.
  4. Trạng thái giao từ bên vận chuyển (`Đang giao`, `Giao thành công`, `Giao thất bại / Hoàn hàng`) được cập nhật để theo dõi xuyên suốt.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2 — Bỏ trống tên đơn vị vận chuyển hoặc phí ship thực tế):** Hệ thống cảnh báo và yêu cầu nhập đủ để không thất lạc đơn và tính đúng chi phí giao hàng.
  - **E2 (Tại bước 2 — Mã vận đơn trùng với vận đơn đã có):** Hệ thống chặn lưu và hiển thị mã vận đơn đang bị trùng.
  - **E3 (Tại bước 2 — Phí ship hoặc số tiền COD nhỏ hơn 0):** Hệ thống chặn lưu và hiển thị lỗi tại trường số tiền.
  - **E4 (Tại bước 4 — Mất kết nối khi đồng bộ trạng thái từ đơn vị vận chuyển):** Hệ thống giữ nguyên trạng thái gần nhất đã nhận, hiển thị cảnh báo chưa đồng bộ được và cho phép thử đồng bộ lại; trong thời gian đó `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)` hoặc `Chủ shop (Admin)` được cập nhật trạng thái thủ công.
  - **E5 (Tại bước 4 — Đơn vị vận chuyển làm vỡ hàng hoặc giao chậm gây hỏng sữa chua):** `Sale & CSKH` chuyển trạng thái sự cố vận chuyển; `Vận hành chi nhánh (Bếp & Kho)` ghi nhận số hộp hỏng qua `UC-07` và ghi chú khoản bồi thường/chi phí phát sinh (nếu có).
  - **E6 (Tại bước 1–4 — Chức vụ hoặc phạm vi không hợp lệ):** `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố tạo/sửa vận đơn → hệ thống từ chối kèm mã `AUTH-002`; người vận hành bàn giao đơn của chi nhánh khác → cùng mã `AUTH-002`.
- **Tiêu chí chấp nhận:**
  - **TC-70:** Khi `Sale & CSKH` tạo vận đơn với mã `VD123` và phí ship 25.000 VND cho đơn freeship đơn đầu (shop chịu phí) thì đơn lưu đầy đủ thông tin vận chuyển và khoản 25.000 VND được hạch toán vào chi phí chi nhánh.
  - **TC-71:** Khi đơn vận chuyển ngoài bị báo `Giao thất bại` do vỡ hàng thì hệ thống không cộng doanh thu và danh sách việc cần làm của `Vận hành chi nhánh (Bếp & Kho)` có 1 mục nhắc ghi nhận số hộp hỏng vào `UC-07`.
  - **TC-72:** Khi `Sale & CSKH` nhập mã vận đơn trùng với vận đơn đã có và bấm lưu thì hệ thống chặn lưu và hiển thị lỗi kèm mã vận đơn bị trùng.
  - **TC-73:** Khi việc đồng bộ trạng thái từ đơn vị vận chuyển bị mất kết nối thì đơn giữ nguyên trạng thái gần nhất, màn hình hiển thị cảnh báo chưa đồng bộ được và nút thử đồng bộ lại.
  - **TC-74:** Khi tài khoản `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố tạo vận đơn thì hệ thống từ chối kèm mã `AUTH-002`; khi `Vận hành chi nhánh` phạm vi Sài Gòn cố bàn giao đơn của Bảo Lộc thì hệ thống cũng từ chối với cùng mã lỗi.

---

### Phân hệ 4: Gói tháng định kỳ

#### UC-19 — Đăng ký gói tháng cho khách

- **Mã:** `UC-19`
- **Tên:** Đăng ký gói tháng cho khách
- **Vai trò:**
  - **Được phép:** `Sale & CSKH` — thao tác chính (phạm vi chi nhánh được gán hoặc toàn hệ thống khi trực kênh chung). `Chủ shop (Admin)` — toàn quyền. `Vận hành chi nhánh (Bếp & Kho)` — chỉ xem lịch giao. `Kế toán` — chỉ xem/đối soát phần thu trước.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` bị chặn tạo gói tháng; `Sale & CSKH` bị chặn khi chọn chi nhánh ngoài phạm vi.
- **Luồng chính:**
  1. `Sale & CSKH` chọn tạo `Gói tháng mới` và nhập thông tin khách hàng (tên, SĐT, địa chỉ giao, chi nhánh phục vụ trong phạm vi được gán, người phụ trách).
  2. Chọn sản phẩm/combo giao mỗi tuần (hỗ trợ nhiều sản phẩm khi mở rộng), số kỳ chuẩn (**4 tuần**), ngày bắt đầu giao tuần 1 và khung giờ giao cố định.
  3. Ghi nhận khách thanh toán trước cả tháng 1 cục (tiền mặt hoặc chuyển khoản) vào quỹ chi nhánh (`UC-31`).
  4. Hệ thống tự sinh sẵn 4 đợt giao cách nhau đúng 7 ngày (Tuần 1, Tuần 2, Tuần 3, Tuần 4); mỗi đợt ghi rõ ngày giao dự kiến, số hộp (gồm hộp tặng kèm nếu gói dùng combo 10/20), trạng thái `Chờ giao` và số tiền cần thu `0 VND (Đã trả trước)`.
  5. Hệ thống đặt mốc nhắc gia hạn gói mới trước tuần thứ 4 (cho `UC-24`) và nhắc giao hằng tuần tới `Vận hành chi nhánh (Bếp & Kho)` của chi nhánh phụ trách.
  6. Hệ thống lưu gói ở trạng thái `Đang hoạt động`.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Bỏ trống tên, SĐT, địa chỉ giao hoặc chi nhánh phục vụ):** Hệ thống chặn lưu và hiển thị lỗi tại từng trường còn trống.
  - **E2 (Tại bước 1 — SĐT sai định dạng):** Hệ thống hiển thị lỗi định dạng tại trường SĐT và không cho lưu.
  - **E3 (Tại bước 2 — Bỏ trống ngày giao tuần 1 hoặc số lượng mỗi tuần):** Hệ thống không cho lưu gói vì không thể sinh lịch giao tự động.
  - **E4 (Tại bước 2 — Chọn ngày giao tuần 1 trong quá khứ):** Hệ thống báo lỗi và yêu cầu chọn ngày từ hôm nay trở đi.
  - **E5 (Tại bước 1 — Khách đã có gói tháng `Đang hoạt động`):** Hệ thống hiển thị cảnh báo khách đang có gói hoạt động và yêu cầu xác nhận trước khi tạo gói mới.
  - **E6 (Tại bước 3 — Khách chưa thanh toán trước):** Hệ thống đánh dấu trạng thái thanh toán `Chưa thu tiền gói` và hiển thị cảnh báo theo quy tắc chuẩn gói tháng là trả trước 1 cục.
  - **E7 (Tại bước 1–6 — Chức vụ hoặc phạm vi không hợp lệ):** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` cố tạo gói tháng → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` chọn chi nhánh ngoài phạm vi → cùng mã `AUTH-002`.
- **Tiêu chí chấp nhận:**
  - **TC-75:** Khi `Sale & CSKH` đăng ký gói tháng 4 tuần cho khách (mỗi tuần 1 combo 10 hộp, trả trước 360.000 VND chuyển khoản) thì gói được tạo ở trạng thái `Đang hoạt động`, số dư quỹ chi nhánh tăng đúng 360.000 VND và danh sách lịch giao có đúng 4 đợt.
  - **TC-76:** Khi `Sale & CSKH` bỏ trống ngày giao tuần 1 lúc đăng ký gói tháng thì hệ thống hiển thị lỗi tại trường ngày giao tuần 1 và không tạo gói.
  - **TC-77:** Khi `Sale & CSKH` chọn ngày giao tuần 1 là một ngày đã qua và bấm lưu thì hệ thống báo lỗi và không tạo gói.
  - **TC-78:** Khi gói tháng 4 tuần bắt đầu giao vào Thứ Hai ngày 07/12 thì danh sách lịch giao có đúng 4 đợt vào các ngày 07/12, 14/12, 21/12 và 28/12.
  - **TC-79:** Khi mở chi tiết một đợt giao của gói tháng đã trả trước thì màn hình hiển thị trạng thái thanh toán `Đã trả trước`, ô `Cần thu: 0 VND` và đúng số hộp của đợt (gồm hộp mua và hộp tặng).
  - **TC-80:** Khi `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố tạo gói tháng thì hệ thống từ chối kèm mã `AUTH-002`; khi `Sale & CSKH` phạm vi Sài Gòn chọn Bảo Lộc thì hệ thống cũng từ chối với cùng mã lỗi và gói không được tạo.

---

#### UC-21 — Tra cứu tiến độ và thêm hộp lẻ cho gói tháng

- **Mã:** `UC-21`
- **Tên:** Tra cứu tiến độ và thêm hộp lẻ cho gói tháng
- **Vai trò:**
  - **Được phép:** `Sale & CSKH` — thao tác chính trong phạm vi chi nhánh được gán (thay thế việc ghi giấy note tay). `Chủ shop (Admin)` — toàn quyền. `Vận hành chi nhánh (Bếp & Kho)` — chỉ xem lịch giao chi nhánh mình. `Giao hàng (Shipper nội bộ)` — chỉ xem phần thu lẻ của đơn được phân công. `Kế toán` — chỉ xem/đối soát.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` bị chặn thêm hộp lẻ hoặc chỉnh sửa gói; `Sale & CSKH` bị chặn thao tác trên gói ngoài phạm vi chi nhánh.
- **Luồng chính:**
  1. `Sale & CSKH` mở danh sách gói tháng, lọc theo chi nhánh trong phạm vi và trạng thái (`Đang hoạt động` / `Đang bảo lưu` / `Hoàn thành`).
  2. Xem tiến độ từng gói: đã giao mấy trên 4 tuần, còn lại mấy tuần, ngày giao kế tiếp.
  3. Từ màn hình chi tiết gói, `Sale & CSKH` tạo/mở đơn giao cho đợt sắp tới hoặc ghi nhận khách xin thêm hộp lẻ cho đợt giao: hệ thống tách riêng phần `Hộp mua thêm` và tính `Tiền lẻ cần thu khi giao` theo giá bán lẻ/combo áp dụng, không cộng gộp vào gói đã trả trước.
  4. `Sale & CSKH` chuyển sang dời lịch giao (`UC-22`) hoặc bảo lưu gói (`UC-23`) khi khách yêu cầu.
  5. Khi cả 4/4 tuần của gói đã giao xong, hệ thống tự chuyển trạng thái gói sang `Hoàn thành`.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 3 — Số hộp lẻ để trống hoặc nhỏ hơn hoặc bằng 0):** Hệ thống chặn lưu và hiển thị lỗi tại trường số hộp mua thêm.
  - **E2 (Tại bước 3 — Thêm hộp vào gói đang `Hoàn thành` hoặc `Đang bảo lưu`):** Hệ thống chặn thao tác và hướng dẫn kích hoạt lại gói ở `UC-23` trước khi thêm hộp.
  - **E3 (Tại bước 3 — Chỉnh sửa đợt đã giao xong):** Hệ thống khóa chỉnh sửa ngày giao và số lượng của các tuần đã hoàn tất giao.
  - **E4 (Tại bước 1–3 — Chức vụ hoặc phạm vi không hợp lệ):** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` cố dời lịch/bảo lưu/thêm hộp → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` mở gói của chi nhánh ngoài phạm vi → cùng mã `AUTH-002`.
- **Tiêu chí chấp nhận:**
  - **TC-81:** Khi `Sale & CSKH` thêm 2 hộp lẻ vào Tuần 2 của một gói tháng đã trả trước thì chi tiết Tuần 2 hiển thị 2 dòng tách biệt `Hộp theo gói` và `Hộp mua thêm: 2 hộp`, cùng ô `Cần thu khi giao: 18.000 VND`.
  - **TC-82:** Khi cả 4/4 tuần của gói tháng đều đã giao xong thì trạng thái gói tự chuyển sang `Hoàn thành`.
  - **TC-83:** Khi `Sale & CSKH` nhập số hộp mua thêm bằng 0 và bấm lưu thì hệ thống hiển thị lỗi tại trường số hộp mua thêm và đợt giao không thay đổi.
  - **TC-84:** Khi `Sale & CSKH` cố thêm hộp lẻ vào một gói đang ở trạng thái `Hoàn thành` thì hệ thống chặn thao tác và hiển thị hướng dẫn kích hoạt lại gói tại `UC-23`.
  - **TC-85:** Khi `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố thêm hộp lẻ hoặc dời lịch thì hệ thống từ chối kèm mã `AUTH-002`; khi `Sale & CSKH` phạm vi Sài Gòn mở gói của Bảo Lộc thì hệ thống cũng từ chối với cùng mã lỗi và không hiển thị số liệu gói đó.

---

#### UC-22 — Dời lịch giao sang kỳ kế tiếp

- **Mã:** `UC-22`
- **Tên:** Dời lịch giao sang kỳ kế tiếp
- **Vai trò:**
  - **Được phép:** `Sale & CSKH` — dời lịch khi khách yêu cầu, trong phạm vi chi nhánh được gán. `Chủ shop (Admin)` — toàn quyền.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` bị chặn dời lịch; `Sale & CSKH` bị chặn trên gói ngoài phạm vi chi nhánh.
- **Luồng chính:**
  1. Trên chi tiết gói tháng, `Sale & CSKH` chọn đợt sắp tới khách xin dời và bấm `Dời lịch giao`.
  2. Nhập lý do ngắn (nếu có) và xác nhận.
  3. Hệ thống tự động đẩy lùi đợt giao đó và toàn bộ các đợt chưa giao phía sau thêm 1 tuần (7 ngày), đồng thời cập nhật lại ngày nhắc gia hạn trước tuần thứ 4.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Dời một đợt đã giao xong hoặc đang trên đường giao):** Hệ thống chặn thao tác dời tuần cho đợt `Đã giao`/`Đang giao` để tránh lệch kho và lịch sử.
  - **E2 (Tại bước 1 — Dời lịch trên gói đang `Đang bảo lưu` hoặc `Hoàn thành`):** Hệ thống chặn thao tác và hướng dẫn kích hoạt lại gói tại `UC-23` hoặc tạo gói mới.
  - **E3 (Tại bước 2 — Khách dời nhiều tuần liên tiếp):** Hệ thống lưu lại lịch sử từng lần dời (ngày cũ → ngày mới) để cả team tra cứu, không cần ghi giấy.
  - **E4 (Tại bước 1–2 — Chức vụ hoặc phạm vi không hợp lệ):** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` cố dời lịch giao → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` thao tác trên gói ngoài phạm vi chi nhánh → cùng mã `AUTH-002`.
- **Tiêu chí chấp nhận:**
  - **TC-86:** Khi gói tháng có lịch giao Tuần 2 (14/12), Tuần 3 (21/12), Tuần 4 (28/12) và `Sale & CSKH` dời Tuần 2 sang tuần kế tiếp thì lịch 3 đợt chưa giao được cập nhật thành 21/12, 28/12 và 04/01.
  - **TC-87:** Khi `Sale & CSKH` cố dời lịch một tuần đã ở trạng thái `Đã giao` thì hệ thống từ chối và hiển thị thông báo không thể dời đợt đã hoàn tất.
  - **TC-88:** Khi cùng một gói được dời lịch 2 lần liên tiếp thì lịch sử gói hiển thị 2 dòng, mỗi dòng có ngày cũ và ngày mới của một lần dời lịch.
  - **TC-89:** Khi `Vận hành chi nhánh (Bếp & Kho)` cố dời lịch giao thì hệ thống từ chối kèm mã `AUTH-002`; khi `Sale & CSKH` phạm vi Sài Gòn cố dời lịch gói của Bảo Lộc thì hệ thống cũng từ chối với cùng mã lỗi và lịch giao không thay đổi.

---

#### UC-23 — Bảo lưu và kích hoạt lại gói tháng

- **Mã:** `UC-23`
- **Tên:** Bảo lưu và kích hoạt lại gói tháng
- **Vai trò:**
  - **Được phép:** `Sale & CSKH` — bảo lưu và kích hoạt lại khi khách dừng/quay lại giữa chừng, trong phạm vi chi nhánh được gán. `Chủ shop (Admin)` — toàn quyền.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` bị chặn bảo lưu/kích hoạt lại; `Sale & CSKH` bị chặn trên gói ngoài phạm vi chi nhánh.
- **Luồng chính:**
  1. Khi khách báo tạm dừng gói tháng giữa chừng, `Sale & CSKH` chọn `Bảo lưu gói`.
  2. Hệ thống tính số tuần/số hộp chưa giao còn lại, chuyển trạng thái gói sang `Đang bảo lưu (còn N tuần)` và tạm dừng toàn bộ lịch giao cùng thông báo nhắc giao hằng tuần của gói đó.
  3. Khi khách quay lại dùng tiếp, `Sale & CSKH` chọn `Kích hoạt lại gói` và nhập ngày giao kế tiếp; hệ thống tự sinh lại lịch cho đúng số tuần còn bảo lưu với số tiền cần thu bằng 0 VND.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Gói không còn tuần nào chưa giao, hoặc gói đang `Đang bảo lưu`):** Hệ thống chặn thao tác bảo lưu và hiển thị lý do (gói đã giao đủ 4/4 tuần hoặc đã ở trạng thái bảo lưu).
  - **E2 (Tại bước 3 — Bỏ trống ngày giao mới hoặc chọn ngày trong quá khứ):** Hệ thống chặn kích hoạt lại và yêu cầu chọn ngày từ hôm nay trở đi.
  - **E3 (Tại bước 3 — Khách quay lại sau thời gian dài):** Hệ thống hiển thị nguyên vẹn số tuần còn bảo lưu và số tiền đã thu ban đầu, không thu tiền lại khi kích hoạt tiếp.
  - **E4 (Tại bước 1–3 — Chức vụ hoặc phạm vi không hợp lệ):** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` cố bảo lưu/kích hoạt lại gói → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` thao tác trên gói ngoài phạm vi chi nhánh → cùng mã `AUTH-002`.
- **Tiêu chí chấp nhận:**
  - **TC-90:** Khi khách đã nhận 2/4 tuần và `Sale & CSKH` chọn `Bảo lưu gói` thì gói chuyển sang `Đang bảo lưu (còn 2 tuần)` và danh sách nhắc giao hằng tuần không còn mục nào cho gói này.
  - **TC-91:** Khi `Sale & CSKH` kích hoạt lại gói đang bảo lưu (còn 2 tuần) với ngày giao mới là 10/01 thì lịch giao có đúng 2 đợt vào 10/01 và 17/01, mỗi đợt hiển thị `Cần thu: 0 VND`.
  - **TC-92:** Khi `Sale & CSKH` cố bảo lưu một gói đã giao đủ 4/4 tuần thì hệ thống chặn thao tác và hiển thị thông báo gói đã hoàn thành.
  - **TC-93:** Khi `Sale & CSKH` bấm `Kích hoạt lại gói` mà bỏ trống ngày giao mới thì hệ thống hiển thị lỗi tại trường ngày giao và gói vẫn ở trạng thái `Đang bảo lưu`.
  - **TC-94:** Khi `Vận hành chi nhánh (Bếp & Kho)` cố bảo lưu gói thì hệ thống từ chối kèm mã `AUTH-002`; khi `Sale & CSKH` phạm vi Sài Gòn cố bảo lưu gói của Bảo Lộc thì hệ thống cũng từ chối với cùng mã lỗi và trạng thái gói không thay đổi.

---

#### UC-24 — Nhắc lịch giao và gia hạn gói tháng

- **Mã:** `UC-24`
- **Tên:** Nhắc lịch giao và gia hạn gói tháng
- **Vai trò:**
  - **Nhánh A — Nhắc giao hằng tuần:** Hệ thống Thời gian kích hoạt tự động → gửi tới `Vận hành chi nhánh (Bếp & Kho)` của chi nhánh phụ trách.
  - **Nhánh B — Nhắc gia hạn gói mới:** Hệ thống Thời gian kích hoạt tự động → gửi tới `Sale & CSKH` phụ trách khách đó.
  - **Bản sao:** `Chủ shop (Admin)` nhận bản sao toàn hệ thống.
  - **Từ chối:** `Giao hàng (Shipper nội bộ)` và `Kế toán` không nhận thông báo và không mở được danh sách nhắc việc gói tháng; `Vận hành chi nhánh` không thấy nhắc giao của chi nhánh khác.
- **Luồng chính:**
  1. Định kỳ mỗi ngày, Hệ thống Thời gian quét tất cả các gói tháng đang ở trạng thái `Đang hoạt động`.
  2. **Nhánh A:** Với các gói có đợt giao trong hôm nay hoặc ngày mai, hệ thống tạo thông báo `Nhắc giao gói tháng` cho `Vận hành chi nhánh (Bếp & Kho)` của chi nhánh phụ trách để chuẩn bị mẻ nấu và soạn đơn (thay cho giấy note).
  3. **Nhánh B:** Trước đợt giao tuần thứ 4 từ 1–2 ngày, hệ thống gửi thông báo `Nhắc xin gia hạn gói tháng mới` tới đúng `Sale & CSKH` phụ trách khách đó.
- **Luồng ngoại lệ:**
  - **E1 (Tại nhánh A — Gói đang `Đang bảo lưu` hoặc đã dời tuần):** Hệ thống căn cứ theo lịch mới nhất, không nhắc giao nhầm vào tuần đã dời và không nhắc cho gói đang bảo lưu.
  - **E2 (Tại nhánh B — Khách đã gia hạn gói mới sớm):** Khi hệ thống ghi nhận gói kế tiếp đã được tạo cho khách, thông báo nhắc gia hạn của gói cũ tự động đóng lại.
  - **E3 (Tại bước 1 — Tác vụ quét định kỳ gặp lỗi):** Hệ thống ghi nhận lỗi vào nhật ký vận hành, chạy lại sau 30 phút và giữ nguyên danh sách nhắc của ngày gần nhất.
  - **E4 (Tại nhánh B — Khách chưa có `Sale & CSKH` phụ trách):** Hệ thống đưa thông báo nhắc gia hạn vào danh sách `Chờ phân công người phụ trách` của `Chủ shop (Admin)` và hiển thị thông báo cần gán người phụ trách.
  - **E5 (Tại bước 1–3 — Chức vụ hoặc phạm vi không hợp lệ):** `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố mở danh sách nhắc việc gói tháng → hệ thống từ chối kèm mã `AUTH-002`; `Vận hành chi nhánh` phạm vi Sài Gòn cố mở nhắc giao của Bảo Lộc → cùng mã `AUTH-002`.
- **Tiêu chí chấp nhận:**
  - **TC-95:** Khi một gói tháng đang hoạt động có đợt giao vào ngày mai thì danh sách việc cần làm của `Vận hành chi nhánh (Bếp & Kho)` phụ trách chi nhánh đó có đúng 1 mục `Nhắc giao gói tháng` cho đợt giao đó.
  - **TC-96:** Khi gói tháng bước sang giai đoạn trước đợt giao Tuần 4 đúng 2 ngày thì danh sách việc cần làm của đúng `Sale & CSKH` phụ trách khách có 1 mục `Xin gia hạn gói tháng`.
  - **TC-97:** Khi một gói đang ở trạng thái `Đang bảo lưu` thì danh sách nhắc giao không có mục nào cho gói đó.
  - **TC-98:** Khi `Sale & CSKH` đã tạo gói kế tiếp cho khách thì mục `Xin gia hạn gói tháng` của gói cũ không còn xuất hiện trong danh sách việc cần làm.
  - **TC-99:** Khi tài khoản `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn mở danh sách nhắc giao thì chỉ thấy các mục của chi nhánh Sài Gòn, không có mục nào của Bảo Lộc.
  - **TC-100:** Khi `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố mở danh sách nhắc việc gói tháng thì hệ thống từ chối kèm mã `AUTH-002` và danh sách không hiển thị mục nào.

---

### Phân hệ 5: Khách hàng & Chăm sóc khách hàng

#### UC-25 — Nhắc gọi khách hàng mua lại

- **Mã:** `UC-25`
- **Tên:** Nhắc gọi khách hàng mua lại
- **Vai trò:**
  - **Được phép:** Hệ thống Thời gian kích hoạt tự động → `Sale & CSKH` đúng người phụ trách khách (nguyên tắc "bạn của ai thì người đó gọi"). `Chủ shop (Admin)` — toàn quyền.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` không nhận danh sách nhắc mua lại; `Sale & CSKH` không phụ trách khách đó cũng không xem được nhắc việc của khách.
- **Luồng chính:**
  1. Sau khi một đơn hàng lẻ hoàn tất giao (`UC-14`), Hệ thống Thời gian tự động tính mốc nhắc mua lại theo số lượng hộp khách mua:
     - Dưới 5 hộp → nhắc sau **3 ngày**.
     - Đúng 5 hộp → nhắc sau **4 ngày**.
     - Từ 6 đến 10 hộp → nhắc sau **5 ngày**.
     - Từ 11 đến 19 hộp → nhắc sau **6 ngày**.
     - Từ 20 hộp trở lên → nhắc sau **7 ngày**.
  2. Đến ngày hẹn, hệ thống hiển thị danh sách khách cần nhắn/gọi hôm nay cho đúng `Sale & CSKH` phụ trách của khách đó, kèm lịch sử đơn gần nhất.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Khách đã tự nhắn mua đơn mới trước khi tới ngày nhắc):** Hệ thống tự động đóng lịch nhắc cũ và tính lại mốc nhắc mới theo đơn mới nhất, tránh gọi hỏi mua lại khi khách vừa mới nhận hàng.
  - **E2 (Tại bước 1 — Khách đang dùng gói tháng hoặc đang bị tạm dừng nhắc):** Hệ thống không tạo nhắc mua lại lẻ cho khách đang có gói tháng `Đang hoạt động` hoặc đang ở trạng thái `Tạm dừng nhắc`.
  - **E3 (Tại bước 2 — Tránh hai người cùng gọi một khách):** Mỗi khách hàng và mỗi nhắc việc chăm sóc chỉ gán 1 `Sale & CSKH` phụ trách chính; khi đã có người ghi nhận kết quả (`UC-26`), nhắc việc tự động đóng trên toàn hệ thống.
  - **E4 (Tại bước 2 — Chức vụ hoặc phạm vi khách không hợp lệ):** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` cố mở danh sách nhắc mua lại → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` không phụ trách khách đó → cùng mã `AUTH-002` và không thấy nhắc việc của khách đó.
- **Tiêu chí chấp nhận:**
  - **TC-101:** Khi khách A hoàn tất đơn combo 10 hộp vào ngày 01/12 (do `Sale & CSKH` X phụ trách) thì hệ thống tạo đúng 1 lịch nhắc mua lại vào ngày 06/12 và gán cho X.
  - **TC-102:** Khi khách B hoàn tất đơn combo 20 hộp vào ngày 01/12 thì hệ thống tạo lịch nhắc mua lại vào ngày 08/12.
  - **TC-103:** Khi khách C hoàn tất đơn 2 hộp vào ngày 01/12 thì hệ thống tạo lịch nhắc mua lại vào ngày 04/12.
  - **TC-104:** Khi khách A (đã có lịch nhắc ngày 06/12) tự đặt và hoàn tất một đơn combo 10 hộp mới vào ngày 03/12 thì lịch nhắc cũ không còn hiển thị và danh sách có lịch nhắc mới vào ngày 08/12.
  - **TC-105:** Khi khách đang có gói tháng `Đang hoạt động` thì danh sách nhắc mua lại không có mục nào cho khách đó.
  - **TC-106:** Khi `Sale & CSKH` Y mở danh sách nhắc mua lại của khách do X phụ trách thì hệ thống không hiển thị nhắc việc đó; khi Y gọi trực tiếp đường dẫn của nhắc việc thì hệ thống từ chối kèm mã `AUTH-002`.

---

#### UC-26 — Cập nhật kết quả chăm sóc khách hàng

- **Mã:** `UC-26`
- **Tên:** Cập nhật kết quả chăm sóc khách hàng
- **Vai trò:**
  - **Được phép:** `Sale & CSKH` — thao tác trên khách mình phụ trách. `Chủ shop (Admin)` — toàn quyền.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` không cập nhật được; `Sale & CSKH` không phụ trách khách đó cũng bị chặn.
- **Luồng chính:**
  1. Sau khi nhắn tin hoặc gọi điện cho khách theo danh sách nhắc (`UC-25`), người phụ trách mở nhắc việc đó và chọn 1 trong 4 kết quả chăm sóc:
     - `Khách đặt mua lại` → hệ thống hiển thị nút chuyển nhanh sang `UC-09` với thông tin khách đã điền sẵn.
     - `Khách báo vẫn còn hàng` → hệ thống gợi ý ngày gọi lại mặc định là hôm nay + 2 ngày; người phụ trách xác nhận hoặc chỉnh ngày, hệ thống tạo lịch nhắc mới cho đúng `Sale & CSKH` phụ trách.
     - `Khách chê không hợp khẩu vị (chua quá / ngọt quá)` → người phụ trách chọn hoặc nhập lý do khẩu vị, hệ thống chuyển trạng thái chăm sóc của khách sang `Tạm dừng nhắc`, ngừng toàn bộ nhắc gọi tự động cho đến khi team chủ động bật lại chăm sóc.
     - `Chưa liên lạc được` → hệ thống giữ hoặc dời nhắc sang hôm sau.
  2. Người phụ trách nhập ghi chú phản hồi của khách và lưu; hệ thống đóng nhắc việc hiện tại và lưu vào lịch sử chăm sóc của khách.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Chưa chọn kết quả chăm sóc):** Hệ thống chặn lưu và hiển thị yêu cầu chọn kết quả chăm sóc.
  - **E2 (Tại bước 1 — Chọn `Khách báo vẫn còn hàng` nhưng bỏ trống ngày gọi lại hoặc chọn ngày trong quá khứ):** Hệ thống chặn lưu và yêu cầu chọn ngày lớn hơn ngày hiện tại.
  - **E3 (Tại bước 1 — Chọn lý do không hợp khẩu vị nhưng bỏ trống lý do):** Hệ thống chặn lưu và yêu cầu chọn/nhập lý do (`chua quá`, `ngọt quá`, khác) để sau này team lọc được danh sách khách cần mời thử công thức mới.
  - **E4 (Tại bước 1 — Khách đang ở trạng thái `Tạm dừng nhắc`):** Hệ thống thông báo khách đã tạm dừng nhắc, chỉ cho cập nhật ghi chú hoặc bật lại chăm sóc chứ không ghi nhận thêm nhắc mua lại mới.
  - **E5 (Tại bước 2 — Mở lại nhắc việc đã đóng để sửa kết quả):** Hệ thống chỉ cho xem, không cho sửa kết quả đã lưu; nếu cần điều chỉnh thì phải tạo ghi chú mới trong lịch sử chăm sóc.
  - **E6 (Tại bước 2 — Nhắc việc quá ngày hẹn chưa được cập nhật):** Nhắc việc chuyển sang nhãn `Quá hạn chăm sóc` để tránh bỏ quên khách và giúp những người cùng phân công biết rõ ai đã gọi, ai chưa.
  - **E7 (Tại bước 1–2 — Chức vụ hoặc phạm vi khách không hợp lệ):** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` hoặc `Kế toán` cố ghi kết quả chăm sóc → hệ thống từ chối kèm mã `AUTH-002`; `Sale & CSKH` không phụ trách khách đó → cùng mã `AUTH-002`.
- **Tiêu chí chấp nhận:**
  - **TC-107:** Khi `Sale & CSKH` cập nhật kết quả chăm sóc là `Khách đặt mua lại` thì nhắc việc hiện tại chuyển trạng thái `Đã hoàn thành` và màn hình hiển thị nút tạo đơn mới với thông tin khách đã điền sẵn.
  - **TC-108:** Khi `Sale & CSKH` (phụ trách khách) hoặc `Chủ shop (Admin)` mở hồ sơ một khách hàng thì màn hình hiển thị đầy đủ lịch sử các lần chăm sóc: ngày gọi, người gọi, kết quả và ghi chú.
  - **TC-109:** Khi `Sale & CSKH` ghi nhận khách báo còn hàng vào ngày 10/12 và giữ nguyên gợi ý mặc định thì nhắc việc cũ chuyển `Đã hoàn thành` và danh sách có nhắc việc mới vào ngày 12/12.
  - **TC-110:** Khi `Sale & CSKH` chọn `Khách báo vẫn còn hàng` nhưng bỏ trống ngày gọi lại và bấm lưu thì hệ thống hiển thị lỗi tại trường ngày gọi lại và không tạo lịch nhắc mới.
  - **TC-111:** Khi `Sale & CSKH` đánh dấu khách C là không hợp khẩu vị với lý do `chua quá` thì hồ sơ khách C hiển thị trạng thái `Tạm dừng nhắc`, và danh sách nhắc mua lại không còn tạo mục nào cho khách C.
  - **TC-112:** Khi `Sale & CSKH` chọn lý do không hợp khẩu vị nhưng bỏ trống trường lý do và bấm lưu thì hệ thống chặn lưu, hiển thị yêu cầu chọn/nhập lý do và trạng thái khách không đổi.
  - **TC-113:** Khi tài khoản `Vận hành chi nhánh (Bếp & Kho)` cố ghi kết quả chăm sóc thì hệ thống từ chối kèm mã `AUTH-002`; khi `Sale & CSKH` không phụ trách khách đó cố ghi kết quả thì hệ thống cũng từ chối với cùng mã lỗi và lịch sử chăm sóc của khách không thay đổi.
  - **TC-114:** Khi một nhắc việc đã quá ngày hẹn mà chưa được cập nhật kết quả thì nhắc việc đó hiển thị nhãn `Quá hạn chăm sóc` trong danh sách.

---

#### UC-35 — Quản lý hồ sơ và danh sách khách hàng

- **Mã:** `UC-35`
- **Tên:** Quản lý hồ sơ và danh sách khách hàng
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — toàn quyền trên mọi chi nhánh (tạo mới, cập nhật mọi trường kể cả đổi `Người phụ trách` và cờ `Đã từng mua giao hàng trước đây`, khởi tạo số lần tích `0..4`, đặt ngày hẹn gọi đầu tiên, quản lý danh mục nhãn dùng chung `customer_tags`: tạo/sửa tên/bật-tắt `Ngưng dùng`). `Sale & CSKH` — xem danh sách & hồ sơ 360° của khách thuộc phạm vi chi nhánh được gán; tạo khách mới trong phạm vi chi nhánh; chỉ cập nhật hồ sơ khách do chính mình phụ trách (`care_owner_user_id = req.user.id`), không được đổi `Người phụ trách` hay cờ `has_prior_delivery_history`; được xem danh mục nhãn (`GET /api/customer-tags`) và chọn nhãn `Đang dùng` khi tạo/sửa khách, không được tạo/sửa/ngưng dùng danh mục nhãn.
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` — chặn hoàn toàn cả danh sách khách hàng lẫn danh mục nhãn (`403 AUTH-002`, ghi `audit_logs.AUTH_DENIED`, ẩn menu). `Sale & CSKH` cố sửa khách ngoài chi nhánh hoặc không phụ trách → `403 AUTH-002` + `AUDIT_DENIED`; `Sale & CSKH` cố tạo/sửa/ngưng dùng danh mục nhãn → `403 AUTH-002` + `AUDIT_DENIED`.
- **Luồng chính:**
  1. `Chủ shop (Admin)` hoặc `Sale & CSKH` mở `SCR-16` (`/khach-hang`), nạp danh mục nhãn dùng chung qua `GET /api/customer-tags` cho bộ lọc và form tạo/sửa khách, xem danh sách khách hàng phân trang qua `GET /api/customers/directory` với bộ lọc `branch_id`, `care_owner_user_id`, `source_channel`, `tag` (lọc được cả nhãn `Đang dùng` lẫn nhãn `Ngưng dùng` của khách cũ), `care_status`, `inactive_days` và tìm kiếm `q` (SĐT hoặc tên bỏ dấu); `Admin` lấy danh sách nhân sự `ADMIN`/`SALE_CSKH` đang hoạt động qua `GET /api/customers/care-owners` để lọc và chọn gán từng khách; mỗi dòng hiển thị tên, SĐT, nhãn, người phụ trách, trạng thái chăm sóc, thẻ tích điểm và **4 chỉ số đơn hàng động** (`Tổng đơn`, `Tổng hộp`, `Tổng chi tiêu`, `Ngày mua gần nhất`).
  2. Tạo hồ sơ khách mới qua `POST /api/customers` với các trường: `phone`, `full_name`, `default_address?`, `primary_branch_id?` (mặc định theo chi nhánh đang thao tác), `care_owner_user_id?`, `source_channel?` (`ZALO`/`FACEBOOK`/`TIKTOK`/`REFERRAL`/`WALK_IN`/`OTHER`), `tags?` (tối đa 5 nhãn chọn từ danh mục nhãn `Đang dùng`), `note?` (tối đa 500 ký tự), `has_prior_delivery_history?`, `opening_loyalty_stamps?` + `opening_loyalty_reason?` (chỉ `ADMIN`), `initial_care_due_date?` (tùy chọn đặt ngày gọi đầu tiên vào `SCR-15`).
  3. Cập nhật hồ sơ khách qua `PATCH /api/customers/:id` (ghi `audit_logs.CUSTOMER_UPDATED`, đổi người phụ trách ghi `CUSTOMER_OWNER_CHANGED` và tự động chuyển `care_reminders.assigned_sale_user_id` của lịch nhắc `PENDING` hiện có (nếu có) sang người phụ trách mới trong cùng transaction); khi đặt `opening_loyalty_stamps` trong khoảng `1..4` kèm lý do bắt buộc, hệ thống ghi `customer_loyalty_ledgers` (`event_type = 'OPENING_BALANCE'`) và đồng bộ `customers.loyalty_stamp_count` trong cùng transaction + ghi `LOYALTY_OPENING_BALANCE`. Đối với nhãn `Ngưng dùng` khi sửa khách: giữ nguyên nhãn `Ngưng dùng` đã có trên hồ sơ là hợp lệ, bỏ ra thì gỡ thành công, còn thêm mới nhãn `Ngưng dùng` mà trước đó khách không có thì chặn `400 VAL-001`.
  4. Mở Hồ sơ khách 360° (`/khach-hang/[id]` → `GET /api/customers/:id`) hiển thị đủ thông tin hồ sơ, 4 chỉ số tổng hợp, món/combo hay mua nhất, hình thức mua quen, trạng thái `Freeship đơn đầu` và 3 tab: **Đơn hàng** (bấm mã đơn sang `SCR-07`), **Thẻ tích điểm** (tiến độ `x/5` + sổ cái), **Lịch sử chăm sóc** (nối trực tiếp `UC-26`, có nút tạo đơn prefill `UC-09`).
  5. Khi lên đơn tại `SCR-06` (`UC-09`), nếu khách có `note` thì hiển thị dòng ghi chú hồ sơ ngay dưới tên khách; nếu `has_prior_delivery_history = true` thì **không** tự cấp `Freeship đơn đầu`; tra cứu nhanh vẫn dùng nguyên vẹn `GET /api/customers?q=...` (ngoại lệ NĐ 13/2023, tối đa 5 kết quả, `q ≥ 3` ký tự).
  6. **Quản lý danh mục nhãn dùng chung (riêng `ADMIN`):** trên `SCR-16`, `Admin` mở modal **Quản lý danh mục nhãn** để tạo nhãn mới (`POST /api/customer-tags`), sửa tên nhãn (`PATCH /api/customer-tags/:id` — đồng bộ `array_replace` kèm khử trùng `DISTINCT` sang `customers.tags` của khách chưa ẩn danh đang gắn nhãn trong cùng transaction, trả `updated_customers_count` là số hồ sơ thực tế có thay đổi mảng `tags`) hoặc bật/tắt `Ngưng dùng` (`is_active = false`, không xóa cứng; nhãn `Ngưng dùng` giữ nguyên trên hồ sơ khách cũ và vẫn lọc được nhưng ẩn khỏi lựa chọn gắn mới); chuẩn hóa tên nhãn theo `Unicode NFC + trim + gộp nhiều khoảng trắng liên tiếp thành 1 khoảng trắng` (`1..50` ký tự) và chặn trùng tên không phân biệt hoa/thường & khoảng trắng (kể cả với nhãn đang `Ngưng dùng`); `GET /api/customer-tags` trả theo thứ tự `is_active DESC, LOWER(name) ASC, id ASC`; mọi thao tác ghi `audit_logs` (`CUSTOMER_TAG_CREATED`, `CUSTOMER_TAG_UPDATED`).
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2–3 — Thiếu SĐT/tên hoặc sai định dạng SĐT/nhãn > 5 nhãn/khách/ghi chú > 500 ký tự/tên nhãn rỗng hoặc > 50 ký tự):** Hệ thống chặn lưu và trả lỗi tại từng trường (`VAL-001`, `VAL-002`).
  - **E2 (Tại bước 2 — Trùng SĐT với khách đang hoạt động):** Hệ thống chặn tạo mới và trả `409 BIZ-018` kèm gợi ý mở hồ sơ khách hiện có để cập nhật.
  - **E3 (Tại bước 2–3 — `Sale & CSKH` nhập `opening_loyalty_stamps` hoặc cố đổi `care_owner_user_id`/`has_prior_delivery_history`):** Hệ thống từ chối `403 AUTH-002` và ghi `audit_logs.AUTH_DENIED`; chỉ `ADMIN` được thực hiện.
  - **E4 (Tại bước 1–3 — `Sale & CSKH` mở danh sách chi nhánh ngoài phạm vi hoặc sửa khách người khác phụ trách; 3 vai trò khác truy cập):** Hệ thống từ chối `403 AUTH-002` + ghi `audit_logs.AUTH_DENIED`, không trả dữ liệu khách.
  - **E5 (Tại bước 3 — Khách đã bị ẩn danh):** Hệ thống chặn mọi chỉnh sửa thường và trả `409 BIZ-018`.
  - **E6 (Tại bước 2–3 — Đặt `initial_care_due_date` khi khách đang `care_status = 'PAUSED'` hoặc đã có nhắc `PENDING`):** Hệ thống chặn tạo nhắc thủ công và trả `409 BIZ-017`.
  - **E7 (Tại bước 6 — Tạo/sửa nhãn trùng tên không phân biệt hoa/thường & khoảng trắng đầu/cuối, hoặc sửa nhãn không tồn tại):** Trùng tên nhãn sau chuẩn hóa `NFC + trim + gộp khoảng trắng` (kể cả với nhãn đang `Ngưng dùng`) → `409 BIZ-018`; nhãn không tồn tại theo `:id` → `404 APP-002`; tên rỗng, > 50 ký tự hoặc body rỗng → `400 VAL-001`.
  - **E8 (Tại bước 2–3, 6 — Phân quyền danh mục nhãn và gắn mới nhãn `Ngưng dùng`):** `Sale & CSKH` hoặc 3 vai trò khác cố gọi `POST /api/customer-tags` hoặc `PATCH /api/customer-tags/:id` → `403 AUTH-002` + `audit_logs.AUTH_DENIED`; gửi gắn mới nhãn đang `Ngưng dùng` (hoặc nhãn không tồn tại trong `customer_tags`) cho hồ sơ khách chưa có nhãn đó → `400 VAL-001`.
- **Tiêu chí chấp nhận:**
  - **TC-134:** Khi `Admin` hoặc `Sale & CSKH` mở `SCR-16`, danh sách hiển thị phân trang theo `meta` cùng 4 chỉ số động (`Tổng đơn`, `Tổng hộp`, `Tổng chi tiêu`, `Ngày mua gần nhất`) tính từ đơn `COMPLETED`; tra cứu nhanh `GET /api/customers?q=...` của `UC-09` vẫn giữ nguyên giới hạn tối đa 5 kết quả và `q ≥ 3` ký tự.
  - **TC-135:** Khi `Sale & CSKH` phạm vi Sài Gòn tạo hồ sơ khách mới không nhập `primary_branch_id`, hệ thống tự gán chi nhánh Sài Gòn, lưu nguồn khách, nhãn (≤ 5, chọn từ danh mục `Đang dùng`) và ghi chú (≤ 500 ký tự), ghi `audit_logs.CUSTOMER_CREATED`.
  - **TC-136:** Khi tạo hồ sơ khách với SĐT đã tồn tại ở khách khác, hệ thống từ chối `409 BIZ-018` và không tạo bản ghi trùng.
  - **TC-137:** Khi `Admin` tạo khách nhập sẵn với `has_prior_delivery_history = true`, khách đó đặt đơn giao xe máy (`INTERNAL_BIKE`) lần đầu sẽ **không** được tự động gắn `Freeship đơn đầu`; khi `has_prior_delivery_history = false` thì vẫn được gắn freeship đơn đầu như bình thường.
  - **TC-138:** Khi `Admin` tạo khách với `opening_loyalty_stamps = 3` và lý do hợp lệ, hệ thống lưu `loyalty_stamp_count = 3` và ghi đúng 1 dòng `customer_loyalty_ledgers` (`event_type = 'OPENING_BALANCE'`, `delta_stamps = 3`) cùng `audit_logs.LOYALTY_OPENING_BALANCE`; nếu `Sale & CSKH` gửi trường này thì bị từ chối `403 AUTH-002` + `AUDIT_DENIED`.
  - **TC-139:** Khi `Admin` tạo khách với `initial_care_due_date` hợp lệ, hệ thống tạo nhắc gọi đầu tiên (`source_order_id = NULL`) hiển thị trên `SCR-15` cho đúng người phụ trách.
  - **TC-140:** Khi `Sale & CSKH` X mở Hồ sơ 360° của khách do mình phụ trách, 3 tab Đơn hàng / Thẻ tích điểm / Lịch sử chăm sóc hiển thị đầy đủ; khi Y (không phụ trách) hoặc `Sale & CSKH` khác chi nhánh gọi `PATCH /api/customers/:id` thì bị từ chối `403 AUTH-002` + `AUDIT_DENIED`.
  - **TC-140a:** Khi `Admin` tạo nhãn mới qua `POST /api/customer-tags` hoặc sửa tên qua `PATCH /api/customer-tags/:id`, hệ thống chuẩn hóa `Unicode NFC + trim + gộp nhiều khoảng trắng -> 1 khoảng trắng` (`1..50` ký tự), ghi `audit_logs.CUSTOMER_TAG_CREATED`/`CUSTOMER_TAG_UPDATED`, và khi sửa tên (`A → B`) thì đồng bộ `array_replace` kèm khử trùng (`DISTINCT`) sang `customers.tags` của các khách chưa ẩn danh đang gắn nhãn `A` trong cùng transaction, trả `updated_customers_count` đúng số hồ sơ thực tế thay đổi; nếu gửi trùng tên không phân biệt hoa/thường & khoảng trắng (kể cả với nhãn đang `Ngưng dùng`) → `409 BIZ-018`; tên rỗng hoặc > 50 ký tự → `400 VAL-001`; nhãn không tồn tại → `404 APP-002`; `GET /api/customer-tags` trả theo thứ tự `is_active DESC, LOWER(name) ASC, id ASC`.
  - **TC-140b:** Khi `Admin` tắt `Ngưng dùng` (`is_active = false`) một nhãn đang gắn trên khách cũ, bản ghi trong `customer_tags` không bị xóa cứng (`deleted_at IS NULL`), nhãn vẫn giữ nguyên trên hồ sơ khách cũ và vẫn lọc được qua `GET /api/customers/directory?tag=...`; form tạo/sửa khách ẩn nhãn `Ngưng dùng` khỏi lựa chọn gắn mới (cố gửi gắn mới → `400 VAL-001`, giữ nguyên nhãn `Ngưng dùng` đã có trên khách cũ khi `PATCH` thì hợp lệ, bỏ ra thì gỡ thành công), và gửi > 5 nhãn/khách bị chặn `400 VAL-001`.
  - **TC-140c:** `Sale & CSKH` gọi `GET /api/customer-tags` trả `200` (thấy cả nhãn `Đang dùng` để chọn và nhãn `Ngưng dùng` để lọc) nhưng gọi `POST /api/customer-tags` hoặc `PATCH /api/customer-tags/:id` bị từ chối `403 AUTH-002` + `AUDIT_DENIED`; `Vận hành chi nhánh`, `Giao hàng`, `Kế toán` gọi bất kỳ endpoint `/api/customer-tags*` nào đều bị từ chối `403 AUTH-002` + `AUDIT_DENIED`.

---

#### UC-36 — Nhập danh sách khách hàng sẵn có và ẩn danh khách hàng (Cách A)

- **Mã:** `UC-36`
- **Tên:** Nhập danh sách khách hàng sẵn có và ẩn danh khách hàng (Cách A)
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — toàn quyền, bao gồm **Ẩn danh khách Cách A** và cột `opening_loyalty_stamps` khi import. `Sale & CSKH` — được tải file mẫu và chạy nạp CSV/Excel trong phạm vi chi nhánh được gán (chỉ được nhập các cột cơ bản, không được dùng `opening_loyalty_stamps`).
  - **Từ chối:** `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` — chặn hoàn toàn (`403 AUTH-002`, ghi `audit_logs.AUTH_DENIED`). `Sale & CSKH` cố gọi `POST /api/customers/:id/anonymize` → `403 AUTH-002` + `AUDIT_DENIED`.
- **Luồng chính:**
  1. Người dùng tải file mẫu CSV UTF-8 BOM từ `GET /api/customers/import-template` (cột: `phone`, `full_name`, `default_address`, `primary_branch_id`, `care_owner_username`, `source_channel`, `tags`, `note`, `has_prior_delivery_history`, `opening_loyalty_stamps`, `opening_loyalty_reason`).
  2. Gửi danh sách dòng tối đa 500 dòng tới `POST /api/customers/imports` với `mode = 'PREVIEW'` để xem trước: hệ thống chuẩn hóa SĐT, kiểm lỗi từng dòng (SĐT sai, thiếu tên, nguồn khách lỗi, nhãn không tồn tại trong `customer_tags` hoặc đang `Ngưng dùng` → báo lỗi dòng `TAG_NOT_FOUND`/`TAG_INACTIVE`, tuyệt đối không tự tạo nhãn rác, vượt 500 dòng) và báo cáo số dòng hợp lệ / trùng SĐT / lỗi.
  3. Người dùng chọn `duplicate_strategy`: `SKIP` (bỏ qua dòng trùng SĐT) hoặc `FILL_EMPTY` (chỉ điền bổ sung các trường đang trống của khách đã có — tuyệt đối không ghi đè đơn hàng, điểm tích hay trạng thái chăm sóc) rồi gửi lại `mode = 'COMMIT'`; hệ thống chạy trong 1 transaction, ghi `audit_logs.CUSTOMER_IMPORTED`.
  4. **Ẩn danh khách Cách A (riêng `Admin`):** trên Hồ sơ khách 360°, `Admin` bấm `Ẩn danh khách`, nhập lý do bắt buộc (`reason`) → gọi `POST /api/customers/:id/anonymize`. Hệ thống chạy 1 transaction: xóa/ẩn danh tên (`"Khách đã ẩn danh"`), SĐT (`NULL`), địa chỉ, ghi chú, nhãn; đặt `is_anonymized = true`, `anonymized_at = NOW()`, `anonymized_reason`; đóng mọi `care_reminders` đang `PENDING`; ghi `audit_logs.CUSTOMER_ANONYMIZED`; **giữ nguyên** toàn bộ `orders` và `order_payments` để báo cáo `UC-32` không bị lệch.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2 — Tệp/danh sách > 500 dòng, rỗng hoặc sai cột):** Hệ thống chặn và trả `422 BIZ-019` (hoặc `400 VAL-001` nếu thiếu cấu trúc bắt buộc).
  - **E2 (Tại bước 3 — Chế độ `COMMIT` nhưng không có dòng hợp lệ nào để lưu):** Hệ thống chặn và trả `422 BIZ-019`, không tạo bản ghi nào.
  - **E3 (Tại bước 3 — `Sale & CSKH` gửi cột `opening_loyalty_stamps`):** Hệ thống từ chối `403 AUTH-002` + `AUDIT_DENIED`.
  - **E4 (Tại bước 4 — Thiếu lý do khi ẩn danh):** Hệ thống chặn và trả `422 BIZ-010`.
  - **E5 (Tại bước 4 — Khách đã bị ẩn danh trước đó hoặc chức vụ không phải `Admin`):** Đã ẩn danh → `409 BIZ-018`; chức vụ khác `Admin` → `403 AUTH-002` + `AUDIT_DENIED`.
- **Tiêu chí chấp nhận:**
  - **TC-141:** Khi `Admin` import tệp CSV gồm 3 dòng hợp lệ và 1 dòng trùng SĐT với `duplicate_strategy = 'FILL_EMPTY'`, hệ thống tạo đúng 3 khách mới, chỉ điền bổ sung các trường đang trống của khách trùng SĐT, không ghi đè đơn hàng/điểm tích, và ghi `audit_logs.CUSTOMER_IMPORTED`; nếu tệp chứa nhãn không tồn tại trong `customer_tags` hoặc đang `Ngưng dùng` thì dòng đó bị báo lỗi (`TAG_NOT_FOUND`/`TAG_INACTIVE`, không tự tạo nhãn rác) và khi `COMMIT` không còn dòng hợp lệ nào (hoặc tệp rỗng) → trả `422 BIZ-019`.
  - **TC-142:** Khi `Admin` ẩn danh một khách đã có 2 đơn hoàn tất kèm lý do hợp lệ, hồ sơ đổi tên thành `"Khách đã ẩn danh"`, SĐT/địa chỉ/ghi chú/nhãn bị xóa, `is_anonymized = true`, mọi nhắc `PENDING` bị đóng, ghi `audit_logs.CUSTOMER_ANONYMIZED`, 2 đơn cũ và tổng doanh thu `UC-32` không đổi; nếu thiếu lý do → `422 BIZ-010`; nếu `Sale & CSKH` cố gọi → `403 AUTH-002` + `AUDIT_DENIED`.

---

#### UC-37 — Nhập tay đơn hàng lịch sử

- **Mã:** `UC-37`
- **Tên:** Nhập tay đơn hàng lịch sử
- **Vai trò:**
  - **Được phép:** Chỉ `Chủ shop (Admin)` — toàn quyền trên mọi chi nhánh (`Toàn hệ thống`).
  - **Từ chối:** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)`, `Kế toán` — chặn hoàn toàn (`403 AUTH-002`, ghi `audit_logs.AUTH_DENIED`, ẩn nút `+ Nhập đơn lịch sử`).
- **Luồng chính:**
  1. `Chủ shop (Admin)` mở màn hình `SCR-17` (`/don-hang/lich-su/tao`) từ nút `+ Nhập đơn lịch sử` trên `SCR-05` hoặc `SCR-16`, chọn chi nhánh đang hoạt động (`ACTIVE`), ngày bán quá khứ (`paid_date`), hình thức thanh toán (`CASH` / `BANK_TRANSFER`) và phương thức mua (`INTERNAL_BIKE` / `SELF_PICKUP`, mặc định `SELF_PICKUP`).
  2. Nhập SĐT khách (hoặc gạt `Khách vãng lai không SĐT` khi `SELF_PICKUP`): nếu SĐT chưa có trong hệ thống, hệ thống tự tạo hồ sơ khách mới với `primary_branch_id = branch_id`, `care_owner_user_id = input.care_owner_user_id ?? req.user.id`, `full_name` lấy từ ô nhập, `default_address` nếu có và `has_prior_delivery_history = (delivery_method === 'INTERNAL_BIKE')`; nếu SĐT đã có thì liên kết khách hiện có.
  3. Chọn sản phẩm/combo (`items` gồm `product_id`, `product_combo_id?`, `paid_quantity`): hệ thống tự cộng `bonus_quantity` theo cấu hình combo (nếu có) và tự tính `loyalty_bonus_quantity = 2` khi `apply_loyalty = true`, khách đang `4/5` và đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền. Hệ thống tự điền sẵn `historical_cogs_vnd = SUM(total_quantity * unit_ref_cost_vnd)` (gồm cả hộp tặng combo và hộp tặng tích điểm) nhưng cho phép `Admin` nhập đè tổng giá vốn tay (`>= 0`).
  4. `Admin` bấm **`Lưu đơn lịch sử`** → gọi `POST /api/orders/historical` (1 giao dịch DB): tạo `orders` (`status = 'COMPLETED'`, `payment_status = 'PAID'`, `is_historical = true`, `historical_cogs_vnd`, `order_code` của đơn lịch sử nhập mới dùng `YYYYMMDD` theo `paid_date` — các đơn cũ giữ nguyên mã, `created_at` giữ thời điểm nhập nhưng `order_payments.paid_at` và `delivery_scheduled_at` lấy đúng `paid_date` quá khứ theo giờ `UTC+7`), `order_items`, `order_status_histories`, `order_payments`, tự tạo khách nếu mới và ghi `audit_logs.HISTORICAL_ORDER_CREATED`. **Tuyệt đối không** kiểm tra tồn, **không** trừ `production_batches`, **không** tạo `batch_allocations`, **không** ghi `cashbook_entries`/`cod_remittances`, **không** tự tạo `care_reminders` (trừ khi bật tùy chọn `create_care_reminder = true` và `due_date >= hôm nay`).
  5. Khi `apply_loyalty = true` và khách không vãng lai: chạy luồng chốt tích điểm theo đúng luật `UC-16` (khách `0..3` → `EARN (+1)` tối đa `4/5`; khách `4/5` → cặp `EARN (+1)` + `REDEEM (-5)` về `0/5`). Hệ thống chặn cộng điểm nếu khách đã có bút toán `OPENING_BALANCE` (`409 BIZ-020`). Đơn lịch sử hiển thị nhãn `Đơn lịch sử` trên `SCR-05`/`SCR-07`/`SCR-16` (trên `SCR-05`, dòng dưới mã đơn, bộ lọc `Từ ngày – Đến ngày` và sắp xếp của `GET /api/orders` dùng `paid_at`) và tự động cộng vào doanh thu (`order_payments.paid_at`) và giá vốn (`orders.historical_cogs_vnd`) trên `UC-32` đúng kỳ quá khứ.
  6. Nhập nhầm chỉ hủy được bởi `Admin` qua `POST /api/orders/:id/cancel` kèm lý do bắt buộc (`BIZ-010`): chuyển `CANCELLED`, ghi `audit_logs.ORDER_PAID_CANCELLED`, hoàn điểm (`EARN_REVERT`/`REDEEM_REVERT`) nếu đơn từng ghi sổ tích điểm, tự loại khỏi `UC-32` & chỉ số khách, không hoàn kho FEFO và không ghi bút toán đảo sổ quỹ.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1–2 — Thiếu trường bắt buộc, SĐT sai định dạng `VAL-002`, hoặc khách vãng lai không phải `SELF_PICKUP`):** Hệ thống chặn lưu và trả `400 VAL-001`/`VAL-002` hoặc `422 VAL-003`.
  - **E2 (Tại bước 1 — Chi nhánh `NOT_OPENED`/`PAUSED`, ngày bán ở tương lai hoặc chi nhánh không tồn tại):** Hệ thống chặn và trả `409 BIZ-003`, `422 VAL-004` hoặc `404 APP-002`.
  - **E3 (Tại bước 4–5 — Khách đã có `OPENING_BALANCE` nhưng gửi `apply_loyalty = true`):** Hệ thống từ chối `409 BIZ-020` và hướng dẫn tắt `apply_loyalty` để tránh cộng trùng điểm.
  - **E4 (Tại bước 3–5 — Đơn có `loyalty_bonus_quantity > 0` sai luật tích điểm):** Trả `422 BIZ-013` hoặc `409 BIZ-012` đúng theo luật `UC-09`.
  - **E5 (Tại bước 4 — Khách đã bị ẩn danh hoặc khách không hợp lệ):** Trả `409 BIZ-018` (không cho gắn đơn vào khách đã ẩn danh).
  - **E6 (Mọi bước — Vai trò không phải `Admin` gọi API hoặc cố hủy đơn lịch sử):** Trả `403 AUTH-002` và ghi `audit_logs.AUTH_DENIED`.
- **Tiêu chí chấp nhận:**
  - **TC-143:** Khi `Admin` nhập đơn lịch sử có ngày bán quá khứ hợp lệ, hệ thống tạo đơn `COMPLETED`/`PAID` với `is_historical = true`, `order_payments.paid_at` đúng ngày quá khứ, doanh thu và giá vốn xuất hiện đúng kỳ trên `UC-32`, đồng thời `production_batches`/`batch_allocations`/`cashbook_entries`/`cod_remittances` không thay đổi.
  - **TC-144:** Khi bỏ trống `historical_cogs_vnd`, hệ thống tự tính theo giá vốn tham chiếu (`SUM(total_quantity * unit_ref_cost_vnd)` gồm cả hộp tặng combo & tích điểm); khi `Admin` nhập tay `historical_cogs_vnd >= 0`, hệ thống lưu và dùng đúng số nhập.
  - **TC-145:** Khi `apply_loyalty = true` với đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền: khách `0..3` được ghi `EARN (+1)` (tối đa `4/5`); khách đang `4/5` được gắn `loyalty_bonus_quantity = 2` và ghi cặp `EARN (+1)` + `REDEEM (-5)` đưa thẻ về `0/5`; đơn dưới 5 hũ hoặc `apply_loyalty = false` không ghi sổ tích điểm.
  - **TC-146:** Khi khách đã có bút toán `OPENING_BALANCE` mà gửi `apply_loyalty = true`, hệ thống trả `409 BIZ-020` và không tạo đơn; tắt `apply_loyalty = false` thì lưu thành công.
  - **TC-147:** Khi nhập đơn có SĐT mới, hệ thống tự tạo hồ sơ khách (`primary_branch_id = branch_id`, `care_owner_user_id = input.care_owner_user_id ?? req.user.id`, `has_prior_delivery_history = true` nếu `INTERNAL_BIKE` và `false` nếu `SELF_PICKUP`); mặc định không tạo `care_reminders`; khi bật `create_care_reminder = true` chỉ tạo nhắc nếu `due_date >= hôm nay (UTC+7)`.
  - **TC-148:** Khi `Admin` hủy đơn lịch sử kèm lý do bắt buộc, đơn chuyển `CANCELLED`, ghi `audit_logs.ORDER_PAID_CANCELLED`, tự thu hồi điểm (`EARN_REVERT`/`REDEEM_REVERT`) nếu từng tích điểm, loại khỏi `UC-32` & chỉ số khách, không hoàn kho FEFO và không ghi bút toán đảo sổ quỹ; thiếu lý do → `422 BIZ-010`.
  - **TC-149:** Khi `Sale & CSKH`, `Vận hành`, `Giao hàng` hoặc `Kế toán` gọi `POST /api/orders/historical` → `403 AUTH-002` + `audit_logs.AUTH_DENIED`; ngày bán ở tương lai → `422 VAL-004`; chi nhánh `NOT_OPENED`/`PAUSED` → `409 BIZ-003`.

---

### Phân hệ 6: Tài chính & Báo cáo

#### UC-29 — Ghi nhận chi phí vận hành chi nhánh *(v1.1, Mức 2 Admin sửa/xóa)*

- **Mã:** `UC-29`
- **Tên:** Ghi nhận chi phí vận hành chi nhánh
- **Vai trò:**
  - **Được phép:** `Vận hành chi nhánh (Bếp & Kho)` — lập phiếu chi trong đúng 1 chi nhánh (nguyên liệu, xăng ship, điện tủ lạnh...). `Kế toán` — duyệt và từ chối phiếu chi **trên đúng 1 chi nhánh được gán** (v1.6 — `1B`/`4A`); cố duyệt/từ chối/xem phiếu chi của chi nhánh khác → `403 AUTH-002` + `audit_logs.AUTH_DENIED`. `Chủ shop (Admin)` — toàn quyền, duyệt/từ chối mọi chi nhánh, và **duy nhất được Sửa / Xóa mềm phiếu chi vận hành ở mọi trạng thái (`PENDING_APPROVAL`, `APPROVED`, `REJECTED`), không giới hạn thời gian**.
  - **Từ chối:** `Sale & CSKH`, `Giao hàng (Shipper nội bộ)` — không truy cập; `Vận hành chi nhánh (Bếp & Kho)` bị chặn duyệt/từ chối phiếu chi; `Vận hành chi nhánh` bị chặn lập phiếu chi cho chi nhánh khác; **4 vai trò còn lại (`Vận hành chi nhánh`, `Kế toán`, `Sale & CSKH`, `Giao hàng`) bị chặn Sửa / Xóa mềm phiếu chi vận hành** (`403 AUTH-002` + `audit_logs.AUTH_DENIED`).
- **Luồng chính:**
  1. `Vận hành chi nhánh (Bếp & Kho)` mở màn hình Chi phí chi nhánh và tạo khoản chi mới (phiếu chi).
  2. Chọn danh mục chi phí vận hành: `Tiền xăng tự đi ship`, `Tiền điện tủ lạnh`, `Vật tư phụ / hộp / muỗng`, hoặc `Chi phí vận hành khác`.
  3. Nhập ngày chi, số tiền (VND), nguồn tiền (quỹ chi nhánh hoặc chi riêng), ghi chú và lưu ở trạng thái `Chờ duyệt`.
  4. `Kế toán` duyệt hoặc từ chối phiếu chi. Khi được duyệt, hệ thống ghi nhận khoản chi vào chi phí của đúng chi nhánh đó và trừ quỹ chi nhánh (nếu chi từ quỹ). Mọi thao tác tạo/duyệt/từ chối đều ghi nhật ký thao tác nhạy cảm.
  5. **Sửa phiếu chi bởi `Chủ shop (Admin)` (`PATCH /api/operating-expenses/:id`):**
     - **Không giới hạn thời gian** — `Admin` được sửa phiếu chi ở mọi trạng thái (`PENDING_APPROVAL`, `APPROVED`, `REJECTED`). Trường cho phép sửa: `category`, `expense_date`, `amount_vnd`, `funding_source`, `payment_channel`, `note` (tối thiểu 1 trường; khóa `branch_id` — muốn đổi chi nhánh thì xóa mềm rồi tạo mới; **không thay đổi** `status`, `reviewed_by_user_id`, `reviewed_at`, `rejection_reason` để giữ nguyên trạng thái `REJECTED`/`APPROVED`/`PENDING_APPROVAL` và bảo toàn `ck_operating_expenses_reviewed_consistent`, `ck_operating_expenses_rejected_requires_reason`).
     - **Phiếu `PENDING_APPROVAL` hoặc `REJECTED`:** cập nhật trực tiếp trên `operating_expenses`, **không tác động `cashbook_entries`**.
     - **Phiếu `APPROVED`:** giữ nguyên dòng `OPERATING_EXPENSE` cũ (`cashbook_entries` append-only); mọi bút toán điều chỉnh chênh lệch dùng `source_type = 'OPERATING_EXPENSE_REVERSAL'` với **`source_id = NULL`** (ghi rõ mã phiếu & `#id` trong `note`) để sửa nhiều lần không đụng `uq_cashbook_entries_source`:
       - `EXTERNAL_OUT_OF_POCKET → BRANCH_FUND`: khóa `branches FOR UPDATE`, kiểm số dư kênh đích (`409 BIZ-015`), ghi `OUT new_amount_vnd`.
       - `BRANCH_FUND → EXTERNAL_OUT_OF_POCKET`: ghi `IN old_amount_vnd` (không chặn `BIZ-015`).
       - Cùng `BRANCH_FUND`, đổi kênh `CASH ↔ BANK_TRANSFER`: khóa `branches FOR UPDATE`, kiểm số dư kênh đích (`409 BIZ-015`), ghi cặp `IN old_amount_vnd` (kênh cũ) + `OUT new_amount_vnd` (kênh mới).
       - Cùng `BRANCH_FUND` & cùng kênh, tăng số tiền: khóa `branches FOR UPDATE`, kiểm số dư (`409 BIZ-015`), ghi `OUT (new_amount_vnd - old_amount_vnd)`.
       - Cùng `BRANCH_FUND` & cùng kênh, giảm số tiền: ghi `IN (old_amount_vnd - new_amount_vnd)` (không chặn `BIZ-015`).
       - Không đổi số tiền/nguồn tiền/kênh tiền hoặc cả cũ & mới đều `EXTERNAL_OUT_OF_POCKET`: không ghi dòng sổ quỹ mới.
     - Báo cáo lãi lỗ `UC-32` tổng hợp từ `operating_expenses` (`status = 'APPROVED' AND deleted_at IS NULL`) nên tự cập nhật. Ghi `audit_logs.OPERATING_EXPENSE_UPDATED` (`before_value`/`after_value`).
  6. **Xóa mềm phiếu chi bởi `Chủ shop (Admin)` (`DELETE /api/operating-expenses/:id`):**
     - **Không giới hạn thời gian**; bọc trong `withTransaction`, khóa dòng phiếu `WHERE id = $1 AND deleted_at IS NULL FOR UPDATE` (chống bấm đúp `DELETE`: yêu cầu sau thấy 0 dòng → `404 APP-002`, không hoàn quỹ 2 lần), đặt `deleted_at = NOW(), updated_at = NOW()` (không đổi `status`/`reviewed_by_user_id`/`reviewed_at`/`rejection_reason`).
     - **Phiếu `PENDING_APPROVAL` / `REJECTED`:** chỉ đặt `deleted_at = NOW()` và ghi `audit_logs.OPERATING_EXPENSE_DELETED`, **không tác động `cashbook_entries`**.
     - **Phiếu `APPROVED` dùng `BRANCH_FUND`:** giữ nguyên dòng `OPERATING_EXPENSE` gốc, ghi thêm 1 dòng hoàn quỹ `IN` (`source_type = 'OPERATING_EXPENSE_REVERSAL'`, `source_id = NULL`, `amount_vnd = expense.amount_vnd`, `payment_channel = expense.payment_channel`, ghi mã phiếu & `#id` trong `note`) và **không chặn `BIZ-015`** vì chỉ phát sinh dòng `IN`.
     - Báo cáo `UC-32` tự trừ khoản chi đã xóa mềm; ghi `audit_logs.OPERATING_EXPENSE_DELETED`.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 3 — Số tiền nhỏ hơn hoặc bằng 0, để trống, hoặc chưa chọn danh mục chi):** Hệ thống báo lỗi tại từng trường thiếu và không cho lưu, để không làm sai báo cáo lãi lỗ (`400 VAL-001`, `422 VAL-003`, `422 VAL-004`).
  - **E2 (Tại bước 3 — Ngày chi để trống hoặc nằm trong tương lai):** Hệ thống báo lỗi và yêu cầu chọn ngày chi không vượt quá hôm nay (`400 VAL-001` / `422 VAL-004`).
  - **E3 (Tại bước 3 — Số tiền chi vượt quá số dư quỹ hiện tại của chi nhánh):** Hệ thống hiển thị cảnh báo số dư quỹ không đủ và yêu cầu chọn nguồn tiền khác trước khi lưu (`409 BIZ-015`).
  - **E4 (Tại bước 4 — `Kế toán` từ chối phiếu chi nhưng bỏ trống lý do):** Hệ thống chặn xác nhận từ chối và yêu cầu nhập lý do (`422 BIZ-010`).
  - **E5 (Tại bước 1 — `Vận hành chi nhánh (Bếp & Kho)` lập phiếu chi cho chi nhánh ngoài phạm vi):** Hệ thống từ chối kèm mã `AUTH-002` và phiếu chi không được tạo.
  - **E6 (Tại bước 4 — Duyệt/từ chối phiếu chi bởi chức vụ không có quyền hoặc sai chi nhánh):** `Vận hành chi nhánh (Bếp & Kho)`, `Sale & CSKH`, `Giao hàng (Shipper nội bộ)` cố duyệt/từ chối, hoặc `Kế toán` chi nhánh Sài Gòn cố duyệt/từ chối phiếu chi Bảo Lộc → hệ thống từ chối kèm mã `AUTH-002` + `audit_logs.AUTH_DENIED`; chỉ `Kế toán` (đúng chi nhánh) và `Chủ shop (Admin)` được duyệt.
  - **E7 (Tại bước 1 — Cuối tháng, chi nhánh chưa có phiếu chi nào thuộc danh mục `Tiền điện tủ lạnh` hoặc `Tiền xăng tự đi ship`):** Đầu màn hình Chi phí chi nhánh hiển thị thông báo cảnh báo `Tháng này chưa ghi nhận chi phí điện/xăng`.
  - **E8 (Tại bước 5–6 — Không phải `Admin` cố Sửa/Xóa phiếu chi):** `BRANCH_OPS`, `ACCOUNTANT`, `SALE_CSKH`, `SHIPPER` → `403 AUTH-002` + `audit_logs.AUTH_DENIED`, dữ liệu không đổi.
  - **E9 (Tại bước 5–6 — Sửa phiếu `APPROVED` phát sinh `OUT` mới vượt số dư kênh quỹ, hoặc bấm đúp `DELETE`):** khóa `branches FOR UPDATE`; số dư kênh đích không đủ cho `OUT` phát sinh → `409 BIZ-015`, không thay đổi dữ liệu (riêng xóa mềm / giảm chi / đổi sang chi ngoài quỹ chỉ sinh `IN` không chặn `BIZ-015`); nếu gửi đồng thời 2 yêu cầu `DELETE` (`Promise.all`), yêu cầu sau thấy `deleted_at IS NOT NULL` → `404 APP-002`, không hoàn quỹ 2 lần.
- **Tiêu chí chấp nhận:**
  - **TC-115:** Khi `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn lập phiếu chi `Tiền xăng tự đi ship` 150.000 VND và `Kế toán` duyệt thì số dư quỹ Sài Gòn giảm đúng 150.000 VND và tổng chi phí vận hành Sài Gòn tăng đúng 150.000 VND.
  - **TC-116:** Khi `Vận hành chi nhánh (Bếp & Kho)` nhập số tiền chi phí bằng 0 hoặc số âm thì hệ thống từ chối lưu; khi `Sale & CSKH` cố duyệt một phiếu chi thì hệ thống từ chối kèm mã `AUTH-002` và phiếu vẫn ở trạng thái `Chờ duyệt`.
  - **TC-117:** Khi `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn cố lập phiếu chi cho Bảo Lộc thì hệ thống từ chối kèm mã `AUTH-002` và phiếu chi không được tạo.
  - **TC-118:** Khi `Kế toán` bấm từ chối một phiếu chi mà bỏ trống lý do thì hệ thống chặn xác nhận, hiển thị lỗi tại trường lý do và phiếu vẫn ở trạng thái `Chờ duyệt`.
  - **TC-119:** Khi bước sang ngày cuối tháng mà chi nhánh chưa có phiếu chi nào thuộc danh mục `Tiền điện tủ lạnh` hoặc `Tiền xăng tự đi ship` trong tháng thì màn hình Chi phí chi nhánh hiển thị thông báo cảnh báo `Tháng này chưa ghi nhận chi phí điện/xăng`.
  - **TC-119a:** Khi `Admin` sửa/xóa mềm phiếu `APPROVED` dùng `BRANCH_FUND` (kể cả sửa nhiều lần, đổi `BRANCH_FUND ↔ EXTERNAL_OUT_OF_POCKET`, đổi kênh `CASH ↔ BANK_TRANSFER`, hoặc xóa mềm): dòng `OPERATING_EXPENSE` cũ giữ nguyên, bút toán bù trừ/hoàn quỹ dùng `OPERATING_EXPENSE_REVERSAL` (`source_id = NULL`), `UC-32` tự cập nhật, ghi `OPERATING_EXPENSE_UPDATED` / `OPERATING_EXPENSE_DELETED`; sửa làm tăng chi/đổi kênh vượt số dư quỹ trả `409 BIZ-015`; bấm đúp `DELETE` chỉ hoàn quỹ 1 lần và yêu cầu thứ 2 trả `404 APP-002`.
  - **TC-119b:** Khi `Admin` sửa/xóa mềm phiếu `PENDING_APPROVAL` hoặc `REJECTED` (không giới hạn thời gian) không tạo dòng `cashbook_entries`, phiếu `REJECTED` sau sửa vẫn giữ nguyên trạng thái `REJECTED`; 4 vai trò `BRANCH_OPS`, `ACCOUNTANT`, `SALE_CSKH`, `SHIPPER` gọi `PATCH`/`DELETE` trả `403 AUTH-002` + `audit_logs.AUTH_DENIED`.

---

#### UC-30 — Ghi nhận chi phí marketing theo chi nhánh

- **Mã:** `UC-30`
- **Tên:** Ghi nhận chi phí marketing theo chi nhánh
- **Vai trò:**
  - **Được phép:** `Kế toán` — xem và ghi nhận chi phí marketing **trên đúng 1 chi nhánh được gán** (v1.6 — `1B`/`3A`): chỉ tạo khoản chi phân bổ **100% vào chi nhánh mình**; khi xem danh sách chỉ thấy và cộng tổng theo phần phân bổ thuộc chi nhánh mình, **tuyệt đối không lộ `total_amount_vnd` gốc của khoản chi đa chi nhánh** (Bẫy 2). `Chủ shop (Admin)` — toàn quyền, là người nhập các khoản chi phân bổ đa chi nhánh hoặc chứa chi nhánh ngoài phạm vi `Kế toán`.
  - **Từ chối:** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` — không truy cập.
  - *(Ghi chú tương lai: nếu thuê nhân sự Marketing ngoài nhóm founder, có thể bổ sung chức vụ phụ chỉ được nhập chi phí marketing theo chi nhánh và xem chỉ số đơn hàng/khách mới — không xem lãi lỗ tổng.)*
- **Luồng chính:**
  1. `Kế toán` (chỉ 1 chi nhánh được gán) hoặc `Chủ shop (Admin)` mở màn hình Chi phí Marketing và tạo khoản chi mới. Khi `Kế toán` tạo khoản chi có bất kỳ phân bổ nào sang chi nhánh ngoài phạm vi (kể cả phân bổ đa chi nhánh) → `403 AUTH-002` + `audit_logs.AUTH_DENIED`.
  2. Chọn hạng mục: `Chạy quảng cáo`, `In tem nhãn`, `Làm bao bì`, `Chụp ảnh sản phẩm`, hoặc `Marketing khác`.
  3. Chọn chi nhánh chịu chi phí (nhập trực tiếp vào Sài Gòn hoặc Bảo Lộc; nếu là chi phí dùng chung thì nhập số tiền phân bổ cho từng chi nhánh), nhập ngày chi, số tiền và lưu.
  4. Hệ thống cộng khoản chi vào chi phí marketing của đúng chi nhánh đã chọn ở bước 3 để tính lãi lỗ thực tế và ghi nhật ký thao tác nhạy cảm cho khoản chi.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 2 — Chưa chọn hạng mục chi phí):** Hệ thống chặn lưu và hiển thị lỗi tại trường hạng mục.
  - **E2 (Tại bước 3 — Số tiền để trống, bằng 0 hoặc số âm):** Hệ thống chặn lưu và hiển thị lỗi tại trường số tiền.
  - **E3 (Tại bước 3 — Chưa chọn chi nhánh phân bổ, hoặc tổng số tiền phân bổ cho các chi nhánh không bằng tổng khoản chi):** Hệ thống chặn lưu và hiển thị số tiền chênh lệch cần phân bổ đủ để báo cáo lãi lỗ riêng từng chi nhánh không bị thiếu chi phí marketing.
  - **E4a (Tại bước 1 — `Kế toán` gửi phân bổ chứa chi nhánh ngoài phạm vi):** Kế toán chi nhánh Sài Gòn cố tạo khoản chi có phân bổ sang Bảo Lộc hoặc tạo khoản chi đa chi nhánh → hệ thống từ chối kèm mã `AUTH-002` + `audit_logs.AUTH_DENIED` và không lưu khoản chi; khi `Kế toán` gọi danh sách `GET /api/marketing-expenses` chỉ nhận phần phân bổ thuộc chi nhánh mình (không lộ `total_amount_vnd` gốc của khoản chi đa chi nhánh do `Admin` nhập).
  - **E4 (Tại bước 1 — Chức vụ không có quyền):** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)` hoặc `Giao hàng (Shipper nội bộ)` cố mở chức năng này → hệ thống từ chối kèm mã `AUTH-002` và menu không hiển thị.
- **Tiêu chí chấp nhận:**
  - **TC-120:** Khi `Kế toán` nhập khoản `In tem nhãn` 300.000 VND cho chi nhánh Sài Gòn thì tổng chi phí marketing của báo cáo lãi lỗ Sài Gòn tăng đúng 300.000 VND, còn số liệu Bảo Lộc không thay đổi.
  - **TC-121:** Khi người nhập khoản chi phí marketing mà không chọn chi nhánh phân bổ và bấm lưu thì hệ thống báo lỗi và không lưu; khi `Vận hành chi nhánh (Bếp & Kho)` cố mở chức năng này thì nhận thông báo không đủ quyền kèm mã `AUTH-002`.
  - **TC-122:** Khi `Kế toán` nhập khoản chi dùng chung 300.000 VND và phân bổ 200.000 VND cho Sài Gòn, 0 VND cho Bảo Lộc và bấm lưu thì hệ thống chặn lưu và hiển thị số tiền còn thiếu `100.000 VND`.

---

#### UC-31 — Theo dõi thu chi quỹ chi nhánh

- **Mã:** `UC-31`
- **Tên:** Theo dõi thu chi quỹ chi nhánh
- **Vai trò:**
  - **Được phép:** `Kế toán` — xem và đối soát quỹ **trên đúng 1 chi nhánh được gán** (v1.6 — `1B`/`4A`), cố mở/xem quỹ hay nộp thu hộ của chi nhánh khác → `403 AUTH-002` + `audit_logs.AUTH_DENIED`. `Chủ shop (Admin)` — toàn quyền (mọi chi nhánh). `Vận hành chi nhánh (Bếp & Kho)` — xem quỹ của đúng chi nhánh mình. `Giao hàng (Shipper nội bộ)` — chỉ tạo phiếu nộp tiền thu hộ và xem các khoản thu hộ của chính mình.
  - **Từ chối:** `Sale & CSKH` — không truy cập. `Giao hàng (Shipper nội bộ)` bị chặn xem tổng số dư quỹ, chi phí chi nhánh và khoản thu hộ của shipper khác. Việc duyệt phiếu chi **không thuộc UC này** mà chỉ thực hiện tại `UC-29`.
- **Luồng chính:**
  1. `Kế toán`, `Vận hành chi nhánh (Bếp & Kho)` hoặc `Chủ shop (Admin)` mở màn hình Quỹ chi nhánh và chọn khoảng thời gian (ngày / tuần / tháng).
  2. Hệ thống hiển thị số dư quỹ hiện tại (tách biệt Tiền mặt và Chuyển khoản) cùng danh sách dòng tiền vào/ra tự động gom từ:
     - **Thu:** thu tiền đơn lẻ (`UC-16`), thu tiền trước gói tháng (`UC-19`).
     - **Chi:** chi phí nguyên liệu mẻ nấu nhập tay (`UC-04` chế độ `MANUAL`, `source_type = BATCH_INGREDIENT`), tiền mua nguyên liệu nhập kho (`UC-38`, `source_type = INGREDIENT_RECEIPT` — ghi 1 lần lúc nhập khi nguồn tiền `BRANCH_FUND`), chi phí vận hành rút từ quỹ (`UC-29`), chi phí marketing phân bổ (`UC-30`). Mẻ nấu dùng định mức kho (`INGREDIENT_STOCK`) **không ghi lại** dòng chi quỹ để tránh trùng với `INGREDIENT_RECEIPT` (`3A`).
  3. `Giao hàng (Shipper nội bộ)` ghi nhận nộp tiền thu hộ (tiền mặt/chuyển khoản) cho chi nhánh; hệ thống đối chiếu với tổng tiền các đơn đã thu và hiển thị giá trị chênh lệch.
  4. `Kế toán` đối chiếu số dư sổ quỹ với số tiền thực tế và xem giá trị chênh lệch (`Thực tế - Sổ quỹ`).
  5. **Nhập số dư đầu kỳ / bù trừ (`OPENING_BALANCE`, nâng cấp Mức 2):** `Chủ shop (Admin)` có thể nhập **nhiều lần** trên màn hình Quỹ chi nhánh — chọn Chi nhánh, Kênh (`Tiền mặt` / `Chuyển khoản`), Loại bút toán (`IN` — Nạp thêm / Đầu kỳ hoặc `OUT` — Bù trừ / Giảm trừ, do `cashbook_entries.amount_vnd > 0`), Số tiền (`> 0`), Ngày ghi nhận (`occurred_at`, mặc định hôm nay theo `Asia/Ho_Chi_Minh`, không ở tương lai) và **Lý do bắt buộc (`note`)**; hệ thống ghi `cashbook_entries` (`source_type = 'OPENING_BALANCE'`, `source_id = NULL`) và `audit_logs.CASHBOOK_OPENING_BALANCE` trong cùng 1 transaction (`withTransaction`), chặn bấm đúp lúc gửi; bút toán `OPENING_BALANCE` chỉ tác động số dư quỹ `UC-31`, **không** tính vào doanh thu/chi phí báo cáo lãi lỗ `UC-32`.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Khoảng thời gian không hợp lệ, ngày bắt đầu sau ngày kết thúc):** Hệ thống báo lỗi và yêu cầu chọn lại khoảng thời gian hợp lệ.
  - **E2 (Tại bước 2 — Khoảng thời gian đã chọn không có giao dịch):** Hệ thống hiển thị danh sách rỗng kèm thông báo `"Không có giao dịch trong khoảng thời gian đã chọn"`, không báo lỗi.
  - **E3 (Tại bước 3 — Số tiền nộp để trống, bằng 0 hoặc số âm):** Hệ thống chặn lưu và hiển thị lỗi tại trường số tiền nộp.
  - **E4 (Tại bước 3 — Số tiền nộp lệch so với tổng tiền các đơn đã thu):** Hệ thống hiển thị giá trị chênh lệch và yêu cầu nhập ghi chú giải trình trước khi ghi nhận.
  - **E5 (Tại bước 3 — `Giao hàng (Shipper nội bộ)` nộp tiền cho chi nhánh không phải chi nhánh làm việc):** Hệ thống từ chối kèm mã `AUTH-002` và số dư quỹ không thay đổi.
  - **E6 (Tại bước 1–2 — Vượt phạm vi chi nhánh hoặc chức vụ không có quyền):** `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn cố mở quỹ Bảo Lộc, `Kế toán` chi nhánh Sài Gòn cố mở quỹ Bảo Lộc, hoặc `Sale & CSKH` cố mở sổ quỹ → hệ thống từ chối kèm mã `AUTH-002` (+ `audit_logs.AUTH_DENIED` với `Kế toán`).
  - **E7 (Tại bước 1 — Cố sửa tay số dư quỹ):** Màn hình không có chức năng sửa trực tiếp số dư; mọi điều chỉnh phải qua bút toán có chứng từ (`UC-04`, `UC-38`, `UC-29`, `UC-30`) hoặc bút toán `OPENING_BALANCE` của `Admin` (bước 5) và đều được ghi vào nhật ký thao tác nhạy cảm; mọi yêu cầu sửa trực tiếp trên `POST/PUT/PATCH/DELETE /api/cashbook/summary` và `/api/cashbook/entries` bị từ chối kèm mã `AUTH-002` + `audit_logs.AUTH_DENIED`.
  - **E8 (Tại bước 2 — `Giao hàng (Shipper nội bộ)` cố xem tổng số dư quỹ, chi phí chi nhánh hoặc khoản thu hộ của shipper khác):** Hệ thống không hiển thị các thông tin đó và trả thông báo không đủ quyền kèm mã `AUTH-002`.
  - **E9 (Tại bước 5 — Nhập số dư đầu kỳ / bù trừ `OPENING_BALANCE` không hợp lệ hoặc không đủ quyền):** Vai trò khác `ADMIN` (`Kế toán`, `Vận hành chi nhánh`, `Giao hàng`, `Sale & CSKH`) gọi `POST /api/cashbook/opening-balances` → `403 AUTH-002` + `audit_logs.AUTH_DENIED`; thiếu lý do (`note` trống hoặc toàn khoảng trắng) → `422 BIZ-010`; số tiền ≤ 0 → `422 VAL-003`; ngày `occurred_at` ở tương lai → `422 VAL-004`; chi nhánh không tồn tại → `404 APP-002`; chọn `OUT` (Bù trừ / Giảm trừ) vượt quá số dư quỹ hiện tại của kênh tương ứng hoặc gửi trùng trong cửa sổ chống bấm đúp → `409 BIZ-015`.
- **Tiêu chí chấp nhận:**
  - **TC-123:** Khi quỹ Sài Gòn ban đầu có số dư 500.000 VND, phát sinh thu 90.000 VND từ đơn hàng (`UC-16`) và chi 250.000 VND nguyên liệu (`UC-04`) thì danh sách giao dịch hiển thị đủ 2 dòng và số dư cuối kỳ hiển thị đúng 340.000 VND.
  - **TC-124:** Khi `Vận hành chi nhánh (Bếp & Kho)` phạm vi Sài Gòn mở sổ quỹ thì chỉ có giao dịch của Sài Gòn; nếu cố mở quỹ Bảo Lộc hoặc `Sale & CSKH` cố mở sổ quỹ thì hệ thống từ chối kèm mã `AUTH-002`.
  - **TC-125:** Khi `Giao hàng (Shipper nội bộ)` mở màn hình quỹ thì chỉ thấy danh sách khoản thu hộ của chính mình và nút nộp tiền thu hộ; tổng số dư quỹ, các khoản chi phí và khoản thu hộ của shipper khác không hiển thị. Nếu shipper cố mở trực tiếp đường dẫn xem số dư quỹ thì hệ thống từ chối kèm mã `AUTH-002`.
  - **TC-126:** Khi `Giao hàng (Shipper nội bộ)` nhập nộp 300.000 VND trong khi tổng tiền các đơn đã thu của mình là 350.000 VND thì hệ thống hiển thị chênh lệch `50.000 VND` và yêu cầu nhập ghi chú giải trình trước khi ghi nhận.
  - **TC-127:** Khi chọn khoảng thời gian có ngày bắt đầu sau ngày kết thúc thì hệ thống hiển thị lỗi và không tải danh sách giao dịch.
  - **TC-128:** Khi chọn một khoảng thời gian không có giao dịch nào thì màn hình hiển thị danh sách rỗng kèm thông báo `"Không có giao dịch trong khoảng thời gian đã chọn"` và không hiển thị thông báo lỗi.
  - **TC-128a:** Khi `Chủ shop (Admin)` nhập `IN` số dư đầu kỳ và `OUT` bù trừ nhiều lần kèm lý do trên `SCR-12` thì số dư kênh tương ứng cộng/trừ đúng theo từng bút toán `OPENING_BALANCE`, mỗi lần đều ghi `audit_logs.CASHBOOK_OPENING_BALANCE` và không làm thay đổi báo cáo lãi lỗ `UC-32`.
  - **TC-128b:** Khi `Kế toán`/`Vận hành chi nhánh`/`Giao hàng`/`Sale & CSKH` gọi `POST /api/cashbook/opening-balances`, hoặc bất kỳ ai sửa tay `/api/cashbook/summary` & `/api/cashbook/entries` → `403 AUTH-002` + `audit_logs.AUTH_DENIED`; khi `Admin` bỏ trống hoặc nhập toàn khoảng trắng `note` → `422 BIZ-010`; khi chọn `OUT` vượt số dư quỹ hiện tại → `409 BIZ-015`; khi chọn ngày `occurred_at` ở tương lai → `422 VAL-004`.

---

#### UC-32 — Xem báo cáo lãi lỗ theo chi nhánh và tổng

- **Mã:** `UC-32`
- **Tên:** Xem báo cáo lãi lỗ theo chi nhánh và tổng
- **Vai trò:**
  - **Được phép:** `Chủ shop (Admin)` — toàn quyền, phạm vi `Toàn hệ thống`: cả 5 founder ngang quyền đều xem được báo cáo lãi lỗ tách riêng Sài Gòn/Bảo Lộc và `Tổng hợp` toàn hệ thống, làm cơ sở chia lợi nhuận. `Kế toán` — chỉ xem và xuất báo cáo (không sửa số liệu) **trên đúng 1 chi nhánh được gán** (v1.6 — `1B`/`2A`); **chặn hoàn toàn khối `Tổng hợp`** (`total: null` ở JSON và bỏ cột/dòng `Tổng hợp` trong CSV/PDF), truyền/xem chi nhánh khác → `403 AUTH-002` + `audit_logs.AUTH_DENIED`; cảnh báo `E4` chỉ tính trên đúng chi nhánh đó.
  - **Từ chối:** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)`, `Giao hàng (Shipper nội bộ)` — không truy cập.
- **Luồng chính:**
  1. `Chủ shop (Admin)` hoặc `Kế toán` mở màn hình Báo cáo Lãi Lỗ và chọn kỳ báo cáo (tuần / tháng / khoảng ngày tùy chọn).
  2. Hệ thống tự động tổng hợp và hiển thị 3 phần số liệu tách biệt với `Chủ shop (Admin)`: `Chi nhánh Sài Gòn`, `Chi nhánh Bảo Lộc` và `Tổng hợp toàn hệ thống`. Với `Kế toán`, hệ thống chỉ hiển thị khối `Chi nhánh` được gán duy nhất (ẩn hoàn toàn khối `Tổng hợp` và chi nhánh khác).
  3. Mỗi phần số liệu bóc tách rõ ràng các cấu phần:
     - **Doanh thu thực thu** (đơn lẻ sau giảm giá người quen + doanh thu gói tháng; bao gồm cả đơn hàng lịch sử `UC-37` ghi nhận theo `order_payments.paid_at` đúng ngày quá khứ).
     - **Chi phí nguyên liệu / Giá vốn hàng bán** (bao gồm giá vốn hộp tặng kèm combo ghi nhận từ `UC-09`, **giá vốn hộp tặng Thẻ tích điểm** ghi nhận trên `orders`/`order_items` tại `UC-09` — tính theo chi nhánh xuất hàng — hộp hao hụt/xuất không thu tiền `UC-07`, và giá vốn đơn hàng lịch sử lấy từ `orders.historical_cogs_vnd` nếu có). **Tách bạch với dòng tiền nhập kho (`3A`):** giá vốn mẻ nấu (`production_batches.ingredient_cost_vnd`, gồm mẻ `MANUAL` và mẻ `RECIPE` lấy từ tổng thành tiền các lô nguyên liệu xuất FIFO) được ghi nhận theo kỳ tiêu hao; phiếu nhập nguyên liệu `UC-38` (`cashbook_entries.source_type = 'INGREDIENT_RECEIPT'`) chỉ là dòng tiền quỹ `UC-31` và **không** được cộng thêm lần nữa vào chi phí nguyên liệu/giá vốn `UC-32`.
     - **Chi phí vận hành** (xăng ship, điện tủ lạnh, phí ship shop chịu — `UC-29`, `UC-18`).
     - **Chi phí marketing** phân bổ cho chi nhánh (`UC-30`).
     - **Lợi nhuận ròng** (`Doanh thu - Tổng chi phí`) làm cơ sở chia lợi nhuận cho 5 founder.
  4. `Kế toán` có thể xuất báo cáo (tệp bảng tính/PDF) **chỉ chứa đúng chi nhánh được gán, không có cột/dòng `Tổng hợp`** để lưu trữ và đối chiếu; mọi lần xuất báo cáo đều ghi nhận người xuất và thời điểm.
- **Luồng ngoại lệ:**
  - **E1 (Tại bước 1 — Chức vụ không có quyền truy cập):** `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)` hoặc `Giao hàng (Shipper nội bộ)` cố mở màn hình báo cáo → hệ thống từ chối kèm mã `AUTH-002`, ẩn hoàn toàn menu và không trả về bất kỳ số liệu lợi nhuận nào.
  - **E2 (Tại bước 1 — Khoảng ngày không hợp lệ, ngày bắt đầu sau ngày kết thúc):** Hệ thống báo lỗi và yêu cầu chọn lại kỳ báo cáo hợp lệ.
  - **E3 (Tại bước 2 — Kỳ báo cáo không có giao dịch nào):** Hệ thống hiển thị số liệu bằng 0 kèm thông báo `"Kỳ báo cáo chưa có giao dịch"`, không báo lỗi.
  - **E4 (Tại bước 3 — Trong kỳ còn mẻ nấu chưa nhập chi phí hoặc chưa ghi chi phí xăng/điện):** Báo cáo vẫn hiển thị số liệu kèm thông báo cảnh báo `"Có dữ liệu chi phí có thể chưa đủ trong kỳ"` để `Kế toán` và `Chủ shop (Admin)` kiểm tra lại trước khi chốt chia lợi nhuận. (Mẻ `RECIPE` luôn có `ingredient_cost_vnd` từ các lô xuất kho nên không bị cảnh báo thiếu chi phí nguyên liệu.)
  - **E5 (Tại bước 4 — `Kế toán` cố sửa số liệu từ màn hình báo cáo):** Báo cáo là chỉ đọc; mọi điều chỉnh phải thực hiện ở nghiệp vụ gốc (`UC-04`, `UC-07`, `UC-29`, `UC-30`) và có chứng từ. Yêu cầu sửa trực tiếp bị từ chối kèm mã `AUTH-002` và số liệu không thay đổi.
  - **E6 (Tại bước 4 — Xuất báo cáo gặp lỗi):** Hệ thống hiển thị thông báo xuất báo cáo thất bại, đề nghị thử lại và giữ nguyên số liệu trên màn hình.
- **Tiêu chí chấp nhận:**
  - **TC-129:** Khi `Chủ shop (Admin)` chọn xem báo cáo tháng 12 thì màn hình hiển thị 3 phần số liệu tách biệt cho `Sài Gòn`, `Bảo Lộc` và `Tổng hợp`, trong đó giá trị `Lợi nhuận ròng` ở mỗi phần bằng `Doanh thu thực thu - (Giá vốn hàng bán gồm hộp tặng + Hao hụt + Chi phí vận hành + Chi phí marketing)`.
  - **TC-130:** Khi `Sale & CSKH`, `Vận hành chi nhánh (Bếp & Kho)` hoặc `Giao hàng (Shipper nội bộ)` cố mở trực tiếp đường dẫn Báo cáo lãi lỗ thì hệ thống từ chối kèm mã `AUTH-002` và không hiển thị số liệu lợi nhuận nào; `Chủ shop (Admin)` xem và xuất được đầy đủ 3 phần số liệu; `Kế toán` chỉ xem/xuất được đúng 1 chi nhánh được gán với `total: null` (không có khối/cột `Tổng hợp`); nếu `Kế toán` cố đọc số liệu chi nhánh khác → `403 AUTH-002` + `audit_logs.AUTH_DENIED`.
  - **TC-131:** Khi chọn kỳ báo cáo có ngày bắt đầu sau ngày kết thúc thì hệ thống hiển thị lỗi và không tải báo cáo.
  - **TC-132:** Khi chọn một kỳ báo cáo không có giao dịch nào thì màn hình hiển thị các chỉ tiêu bằng `0` kèm thông báo `"Kỳ báo cáo chưa có giao dịch"`.
  - **TC-133:** Khi `Kế toán` bấm xuất báo cáo nhưng tác vụ xuất gặp lỗi thì màn hình hiển thị thông báo xuất thất bại, đề nghị thử lại và số liệu trên màn hình không thay đổi.

---

## 3. Ghi chú

- Use case chưa có mã thì **không được code** — xem skill `them-man-hinh`.
- Khi phát hiện tình huống mới trong lúc code: cập nhật use case trước, code sau.
- Mọi kiểm tra phân quyền phải thực hiện ở **tầng máy chủ** theo cặp *(chức vụ, phạm vi chi nhánh)* — không chỉ ẩn menu ở giao diện; vi phạm trả mã nghiệp vụ `AUTH-002` (chi tiết kỹ thuật xem `bang-ma-loi.md`, `kien-truc.md`).
- Các mã `UC-05`, `UC-10`, `UC-11`, `UC-13`, `UC-15`, `UC-17`, `UC-20`, `UC-27`, `UC-28` đã gộp (xem mục *Lịch sử gộp* ở phần 1) và **không** được dùng lại.
