# Bảng mã lỗi chuẩn — Những Cô Gái (v1.7)

> **Tài liệu nguồn duy nhất về lỗi:** mã lỗi, mã HTTP và câu tiếng Việt hiển thị cho người dùng đều phải tra ở tệp này. Không nơi nào khác được tự định nghĩa lại.

---

## Quy tắc chung

- **Không tự chế thông báo lỗi trong code** — cấm `alert(...)` và cấm các chuỗi chung chung kiểu `"Có lỗi xảy ra"`. Mọi câu hiển thị phải lấy đúng từ `message` của bảng dưới.
- **Thêm trước, dùng sau:** phát sinh lỗi mới phải bổ sung một dòng vào đúng bảng (Phần 1 hoặc Phần 2) rồi mới được dùng trong code.
- **Khuôn JSON thống nhất:** backend (`src/api`) trả lỗi theo cấu trúc phẳng `{ code, message, details }`:

  ```json
  {
    "code": "VAL-002",
    "message": "Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ).",
    "details": [{ "field": "customer_phone", "issue": "SAI_DINH_DANG" }]
  }
  ```

  - `code` — mã lỗi trong bảng (CHỮ_HOA, dạng `<NHÓM>-<SỐ>`).
  - `message` — câu tiếng Việt **đúng nguyên văn** cột “Thông báo hiện cho người dùng”.
  - `details` — mảng chi tiết theo trường; `[]` khi lỗi không gắn trường cụ thể.
- **Không lộ chi tiết kỹ thuật:** stack trace, tên bảng, câu SQL, thông điệp lỗi nội bộ của thư viện **tuyệt đối không** ra giao diện/API. Chi tiết kỹ thuật và `traceId` chỉ ghi vào nhật ký hệ thống (khi cần đối chiếu, gửi kèm qua header `X-Trace-Id`).
- **Phía giao diện (`src/web`):** hiển thị `message` theo `code`; mất kết nối mạng hiện `APP-001`; `code` không có trong bảng hiện `APP-000`; lỗi nhập liệu (`VAL-*`) gắn ngay dưới ô tương ứng dựa theo `details[].field`.

---

## Phần 1 · Mã lỗi nền tảng (Chốt ở Giai đoạn 3)

Áp dụng cho mọi màn hình và mọi lời gọi API — dùng chung, không phụ thuộc use case.

| Mã lỗi | HTTP | Khi nào xảy ra | Thông báo hiện cho người dùng |
| --- | --- | --- | --- |
| `AUTH-001` | `401` | Chưa đăng nhập hoặc phiên làm việc đã hết hạn | Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại để tiếp tục. |
| `AUTH-002` | `403` | Vi phạm phân quyền 2 trục (sai chức vụ, sai chi nhánh, shipper mở đơn người khác, hoặc cố sửa/xóa bản ghi chỉ đọc) | Không đủ quyền theo chức vụ và phạm vi chi nhánh. |
| `APP-000` | `500` | Lỗi hệ thống chưa phân loại hoặc mất phản hồi ngoài dự kiến | Máy chủ đang trục trặc, vui lòng thử lại sau một chút. |
| `APP-001` | `—` | Mất kết nối mạng giữa trình duyệt và máy chủ khi đang gửi biểu mẫu (không có phản hồi HTTP) | Mất kết nối mạng. Dữ liệu bạn vừa nhập vẫn được giữ lại, vui lòng thử lại. |
| `APP-002` | `404` | Không tìm thấy tài nguyên hoặc bản ghi theo `id`: mã không tồn tại hoặc bản ghi đã bị xóa mềm (`deleted_at IS NOT NULL`) | Không tìm thấy dữ liệu yêu cầu, vui lòng tải lại trang hoặc kiểm tra lại đường dẫn. |
| `APP-003` | `429` | Vượt ngưỡng tốc độ gọi API trong một phút (ví dụ: tra cứu khách hàng `GET /api/customers` theo NĐ 13/2023) | Bạn đang thao tác quá nhanh, vui lòng chờ một lát rồi thử lại. |
| `DB-001` | `500` | Lỗi kết nối hoặc quá thời gian chờ PostgreSQL | Hệ thống đang bận, vui lòng thử lại sau vài giây. |

> `APP-001` là lỗi phía trình duyệt (không có phản hồi từ máy chủ nên không có mã HTTP) — frontend tự hiển thị, không chờ backend.
>
> `APP-002` là mã `404` **dùng chung cho mọi endpoint có `:id`** ở [api.md](api.md): `id` không tồn tại trong bảng, hoặc bản ghi đã bị xóa mềm. Không dùng `409` cho trường hợp này — `409` chỉ dành cho xung đột dữ liệu/trạng thái.

---

## Phần 2 · Mã lỗi nghiệp vụ (Bổ sung dần ở Giai đoạn 5 theo từng Use Case)

### Đăng nhập & tài khoản (`UC-01`)

| Mã lỗi | HTTP | Khi nào xảy ra | Thông báo hiện cho người dùng |
| --- | --- | --- | --- |
| `AUTH-003` | `401` | Sai tên đăng nhập hoặc mật khẩu tại `UC-01` | Tài khoản hoặc mật khẩu không đúng. |
| `AUTH-004` | `429` | Nhập sai mật khẩu 5 lần liên tiếp (`UC-01` E3) | Bạn đã nhập sai quá nhiều lần. Tài khoản tạm khóa 15 phút, vui lòng thử lại sau mốc thời gian hiển thị. |
| `AUTH-005` | `403` | Tài khoản đang bị khóa hoặc ngưng hoạt động (`UC-01` E4) | Tài khoản đã bị khóa. Vui lòng liên hệ Chủ shop (Admin) để mở lại. |
| `AUTH-006` | `403` | Tài khoản chưa được gán chức vụ nào hoặc thiếu phạm vi chi nhánh bắt buộc (`UC-01` E5) | Tài khoản chưa được phân quyền. Vui lòng liên hệ Chủ shop (Admin). |

### Dữ liệu nhập liệu (`VAL`)

| Mã lỗi | HTTP | Khi nào xảy ra | Thông báo hiện cho người dùng |
| --- | --- | --- | --- |
| `VAL-001` | `400` | Dữ liệu đầu vào thiếu hoặc sai kiểu tổng quát | Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu. |
| `VAL-002` | `400` | Số điện thoại khách hàng sai định dạng (`UC-09` E2) | Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ). |
| `VAL-003` | `422` | Số lượng, hạn sử dụng, giá bán, giá vốn hoặc chi phí nguyên liệu ≤ 0 (trường hợp rỗng/thiếu trường quy về `VAL-001` HTTP `400`) | Giá trị số lượng hoặc số tiền phải lớn hơn 0. |
| `VAL-004` | `422` | Ngày nấu nằm trong tương lai hoặc ngày hẹn giao nằm trong quá khứ | Ngày đã chọn không hợp lệ, vui lòng chọn lại mốc thời gian phù hợp. |
| `VAL-005` | `422` | Khoảng thời gian lọc/báo cáo có ngày bắt đầu sau ngày kết thúc (`UC-32` E2) hoặc vượt quá 366 ngày | Khoảng thời gian không hợp lệ: ngày bắt đầu không được sau ngày kết thúc và tối đa 366 ngày. |
| `VAL-006` | `400` | Thiếu tham số tìm kiếm `q` hoặc độ dài `q < 3` ký tự khi tra cứu khách hàng (`GET /api/customers`) | Vui lòng nhập ít nhất 3 ký tự (số điện thoại hoặc tên khách) để tra cứu. |



### Nghiệp vụ sản phẩm · tồn kho · đơn hàng · thu tiền (`BIZ`)

| Mã lỗi | HTTP | Khi nào xảy ra | Thông báo hiện cho người dùng |
| --- | --- | --- | --- |
| `BIZ-001` | `409` | Tên sản phẩm hoặc cấu hình combo bị trùng (`UC-02` E1) | Tên sản phẩm hoặc cấu hình combo đã tồn tại, vui lòng chọn tên khác. |
| `BIZ-002` | `409` | Xóa sản phẩm đang có đơn hàng sử dụng (`UC-02` E4) | Sản phẩm đang được dùng trong đơn hàng, chỉ có thể chuyển sang trạng thái Ngưng bán. |
| `BIZ-003` | `409` | Chi nhánh được chọn đang ở trạng thái Chưa khai trương hoặc Tạm ngưng | Chi nhánh này chưa mở hoạt động nên chưa thể tạo mẻ nấu hoặc đơn hàng. |
| `BIZ-004` | `409` | Tồn kho khả dụng (lô còn hạn) của chi nhánh không đủ để lên đơn hoặc xuất kho (`UC-09` E4/E5, `UC-14` E2) | Tồn kho khả dụng của chi nhánh không đủ (đã trừ hàng quá hạn và tính đủ hộp tặng). Vui lòng hẹn giao ngày sau. |
| `BIZ-005` | `409` | Xung đột đồng thời khi 2 đơn xuất cùng lô cuối (`UC-14` E4) | Tồn kho lô vừa thay đổi bởi thao tác khác, vui lòng tải lại và kiểm tra lại số tồn. |
| `BIZ-006` | `409` | Hai người cùng nhận soạn 1 đơn tại chi nhánh (`UC-14` E1) | Đơn hàng này đã có người khác nhận soạn, không thể nhận trùng. |
| `BIZ-007` | `409` | Sửa/hủy đơn đã hoàn tất hoặc cố thao tác sai trình tự trạng thái đơn (`UC-09` E8, `UC-14` E7) | Đơn hàng đã ở trạng thái khóa, không thể sửa đổi trực tiếp. |
| `BIZ-008` | `409` | Xác nhận thu tiền cho đơn đã thanh toán (`UC-16` E3) | Đơn hàng này đã được thu tiền trước đó. |
| `BIZ-009` | `409` | Giao hàng nội bộ khi chi nhánh chưa có tài khoản Shipper hoạt động (`UC-14` E5); trường hợp vận hành không kiêm Shipper tự chốt giao tận nơi (`UC-14` E9) trả `403 AUTH-002` | Chi nhánh hiện chưa có nhân sự Giao hàng cho đơn giao tận nơi. |
| `BIZ-010` | `422` | Thiếu lý do bắt buộc theo điều kiện nghiệp vụ (hủy đơn đã thu tiền `UC-09` E9, duyệt ghi đè freeship `UC-09` E10, báo giao thất bại `UC-14`, hoặc nhập số dư đầu kỳ / bù trừ sổ quỹ `UC-31` E9) | Vui lòng nhập lý do để lưu vào nhật ký đối chiếu. |
| `BIZ-011` | `409` | Tạo đơn mới cho SĐT đã có đơn `Chờ soạn` trong cùng ngày tại cùng chi nhánh (`UC-09` E7) | Số điện thoại này đã có đơn đang chờ soạn trong hôm nay tại chi nhánh. Vui lòng kiểm tra hoặc gộp vào đơn hiện có. |
| `BIZ-012` | `409` | Trạng thái Thẻ tích điểm của khách không hợp lệ để đổi thưởng: khách **không ở `4/5`** lần tích, hoặc khách đã có **một đơn đang mở** mang hộp tặng tích điểm (`UC-09` E13) | Khách chưa đến lượt đổi (chưa đủ 4/5 lần tích) hoặc đã có đơn đang mở gắn ưu đãi tích điểm. |
| `BIZ-013` | `422` | Đơn hàng không đủ điều kiện luật đổi thưởng Thẻ tích điểm: không có dòng *Sữa chua nếp cẩm* đạt ≥ 5 hũ trả tiền, hoặc cố đổi nhiều hơn 1 lần trong cùng đơn (`UC-09` E13) | Đơn chưa đủ 5 hũ *Sữa chua nếp cẩm* trả tiền hoặc chỉ được đổi tối đa 1 lần trên mỗi đơn. |
| `BIZ-014` | `409` | Lô hàng đã hết tồn (`remaining_quantity = 0`) hoặc số lượng hao hụt / điều chỉnh vượt quá số hộp còn lại của lô (`UC-07` E2/E3) | Lô hàng đã hết hoặc không đủ số hộp còn lại để xuất hao hụt. Vui lòng kiểm tra số hộp tối đa của lô. |
| `BIZ-015` | `409` | Số dư quỹ chi nhánh không đủ để chi từ `BRANCH_FUND` (kể cả khi sửa phiếu nhập `UC-38` hoặc sửa phiếu chi `APPROVED` `UC-29` làm tăng khoản chi/đổi kênh/chuyển sang `BRANCH_FUND` phát sinh `OUT` mới), bù trừ `OUT` vượt số dư kênh sổ quỹ, hoặc giao dịch/phiếu chi đã được xử lý trùng trong cửa sổ ngắn (`UC-29` E3/E9, `UC-31`, `UC-38` E9) | Số dư quỹ chi nhánh không đủ cho khoản chi/bù trừ này hoặc giao dịch đã được xử lý trước đó. Vui lòng kiểm tra lại số dư hoặc giao dịch. |
| `BIZ-016` | `422` | Chưa chọn chi nhánh phân bổ hoặc tổng số tiền phân bổ marketing cho các chi nhánh không bằng tổng khoản chi (`UC-30` E3) | Tổng số tiền phân bổ cho các chi nhánh phải bằng tổng khoản chi marketing. |
| `BIZ-017` | `409` | Nhắc việc đã đóng hoặc khách đang tạm dừng nhắc, không thể cập nhật kết quả hay tạo nhắc mới (`UC-26` E4/E5) | Nhắc việc đã đóng hoặc khách đang tạm dừng nhắc, không thể cập nhật kết quả hay tạo nhắc mới. |
| `BIZ-018` | `409` | Số điện thoại khách hàng đã tồn tại, hồ sơ khách đã bị ẩn danh không thể chỉnh sửa, hoặc tên nhãn khách hàng đã tồn tại trong danh mục (`customer_tags`, không phân biệt hoa/thường & khoảng trắng) (`UC-35`, `UC-36`) | Số điện thoại này đã thuộc về một hồ sơ khách hàng khác, hồ sơ khách đã được ẩn danh nên không thể chỉnh sửa, hoặc tên nhãn khách hàng đã tồn tại trong danh mục. |
| `BIZ-019` | `422` | Dữ liệu hoặc tệp nhập danh sách khách hàng không hợp lệ, vượt quá 500 dòng hoặc không có dòng hợp lệ nào để lưu (`UC-36`) | Dữ liệu nhập khách hàng không hợp lệ, vượt quá 500 dòng hoặc không có dòng hợp lệ nào để lưu. Vui lòng kiểm tra lại tệp và thử lại. |
| `BIZ-020` | `409` | Khách hàng đã có bút toán `OPENING_BALANCE` nhưng vẫn bật `apply_loyalty = true` khi nhập đơn hàng lịch sử (`UC-37` E3) | Khách hàng này đã được chốt số dư thẻ tích điểm ban đầu nên không thể tự cộng điểm từ đơn lịch sử. Vui lòng tắt tùy chọn cộng điểm tích lũy. |
| `BIZ-021` | `422` | Cấu hình chức vụ / phạm vi chi nhánh không hợp lệ khi cấp hoặc cập nhật tài khoản nhân sự: chưa chọn chức vụ nào, `Vận hành chi nhánh` không gắn đúng 1 chi nhánh, hoặc `Admin`/`Kế toán` không phải `GLOBAL` (`UC-33` E4/E5) | Cấu hình chức vụ chưa hợp lệ: cần chọn ít nhất 1 chức vụ và Vận hành chi nhánh phải thuộc đúng 1 chi nhánh. |
| `BIZ-022` | `409` | Gỡ chức vụ `Admin` cuối cùng, khóa tài khoản `Admin` đang hoạt động cuối cùng hoặc tự khóa chính mình (`UC-33` E6) | Phải còn ít nhất 1 Chủ shop (Admin) đang hoạt động trong hệ thống. |
| `BIZ-023` | `409` | Trùng tên đăng nhập (`username`) hoặc số điện thoại nhân sự (`UC-33` E7) | Tên đăng nhập hoặc số điện thoại nhân sự đã tồn tại, vui lòng dùng thông tin khác. |
| `BIZ-024` | `409` | Tồn kho nguyên liệu không đủ khi lưu mẻ nấu theo định mức kho (`UC-04` E7/v1.7, `7A`) | Tồn kho nguyên liệu không đủ để nấu mẻ này. Vui lòng nhập kho bổ sung trước. |
| `BIZ-025` | `409` | Trùng mã/tên nguyên liệu, trùng mã phiếu nhập hoặc trùng định mức active cùng `(chi nhánh, sản phẩm)` (`UC-38`, `UC-39`) | Mã hoặc tên nguyên liệu/phiếu nhập/định mức đã tồn tại, vui lòng kiểm tra lại. |
| `BIZ-026` | `422` | Định mức công thức không hợp lệ hoặc chưa có định mức active cho `(chi nhánh, sản phẩm)` (`UC-04` E8, `UC-39` E1) | Chưa có định mức hợp lệ cho chi nhánh và sản phẩm này, vui lòng khai báo định mức trước hoặc chọn nhập tay. |
| `BIZ-027` | `409` | Điều chỉnh giảm vượt tồn kho hoặc lô nhập đã hết/không đủ để trừ kho (`UC-38` E4); hoặc lô nhập đã phát sinh xuất dùng/kiểm kê mà vẫn cố xóa mềm, giảm `quantity_received` nhỏ hơn phần đã xuất, hay sửa `ingredient_id`/`unit_cost_vnd`/`received_date` (`UC-38` E8) | Lô nguyên liệu không đủ tồn để điều chỉnh/xuất hoặc đã phát sinh xuất dùng nên không thể xóa/giảm dưới phần đã xuất hay đổi nguyên liệu, đơn giá, ngày nhập. Vui lòng kiểm tra lại số lượng thực tế. |
| `BIZ-028` | `409` | Phiếu nhập kho đã quá 60 phút kể từ lúc tạo (`NOW() - created_at > 60 phút`) nên bị khóa xóa mềm hoặc cố sửa các trường số liệu/nguyên liệu/ngày nhập/nguồn tiền/kênh tiền (`UC-38` E7) | Phiếu nhập kho đã quá 60 phút, không thể xóa hoặc sửa số liệu; bạn chỉ có thể sửa Ghi chú. |

> **Quy ước bổ sung mã mới ở Giai đoạn 5:** đặt mã theo nhóm `<NHÓM>-<SỐ>` (`AUTH` · `VAL` · `BIZ` · `APP` · `DB`) và tăng số tiếp theo trong nhóm; ghi rõ mã HTTP (`400` khi thiếu/sai dữ liệu, `404` khi không tìm thấy bản ghi, `409` khi xung đột trạng thái/nghiệp vụ, `422` khi dữ liệu đúng kiểu nhưng vi phạm quy tắc); câu tiếng Việt phải ngắn, nói được người dùng cần làm gì tiếp.

---

## Lịch sử thay đổi

| Ngày | Thay đổi |
| --- | --- |
| 2026-12-13 | Ban hành bảng mã lỗi v1.0 phủ trọn 8 UC BẢN ĐẦU (`AUTH`, `VAL`, `BIZ`, `APP`, `DB`) |
| 2026-12-14 | Bổ sung **`BIZ-012`** (`409`) chặn đổi thưởng Thẻ tích điểm khi chưa đủ 5 lần tích hoặc đơn không có *Sữa chua nếp cẩm* (`UC-09` E13) — tổng **26 mã** |
| 2026-12-14 | Cập nhật điều kiện **`BIZ-012`** theo cơ chế **auto đổi ở đơn thứ 5**: khách chưa `4/5` · đơn < 5 hũ trả tiền · đã có đơn đang mở gắn ưu đãi · cố đổi >1 lần/đơn (vẫn **26 mã**, không thêm mã mới) |
| 2026-12-14 | Tái cấu trúc v1.1: thêm mục **Quy tắc chung**; tách **Phần 1 (mã lỗi nền tảng)** và **Phần 2 (mã lỗi nghiệp vụ)**; bảng chuyển sang **4 cột** (tách riêng cột `HTTP`); chuyển khuôn JSON sang dạng phẳng `{ code, message, details }` (bỏ lớp `error`, `traceId` chuyển sang header `X-Trace-Id`); giữ nguyên toàn bộ 24 mã cũ; bổ sung **`BIZ-011`** (`409`) chặn tạo đơn trùng cùng SĐT trong ngày (`UC-09` E7) — tổng **25 mã** |
| 2026-12-15 | Đồng bộ với [api.md](api.md) Mục 1.4 — quy ước `400` vs `422`: chuyển **`VAL-001`** và **`VAL-002`** từ `422` sang **`400`** (đều là lỗi *hình thức*: thiếu trường/sai định dạng); giữ nguyên `422` cho `VAL-003`, `VAL-004`, `VAL-005`, `BIZ-010`. Bổ sung chính thức **`APP-002`** (`404`) làm mã dùng chung cho "không tìm thấy bản ghi theo `id`" — tổng **27 mã** |
| 2026-12-15 | Tinh chỉnh ranh giới mã lỗi (v1.2): bỏ "hoặc rỗng" khỏi **`VAL-003`** (rỗng/thiếu trường → `VAL-001` `400`); **`VAL-005`** phủ thêm khoảng ngày vượt **366 ngày**; **`BIZ-009`** chỉ còn E5, E9 chuyển sang `403 AUTH-002`; **`BIZ-010`** mô tả theo *điều kiện nghiệp vụ* (thêm `fail-delivery`); **`BIZ-012`** chỉ giữ 2 điều kiện trạng thái. Bổ sung **`APP-003`** (`429` vượt ngưỡng tra cứu khách), **`VAL-006`** (`400` thiếu `q`/< 3 ký tự) và **`BIZ-013`** (`422` sai luật đơn đổi thưởng) — tổng **30 mã** |
| 2026-12-21 | Nâng lên v1.3 cho Phạm vi v1.1: bổ sung **`BIZ-014`** (`409` lô hết/vượt tồn `UC-07`), **`BIZ-015`** (`409` quỹ không đủ/phiếu chi đã xử lý `UC-29`), **`BIZ-016`** (`422` tổng phân bổ marketing lệch `UC-30`) — tổng **33 mã** |
| 2026-12-21 | Nâng lên v1.4 cho Phạm vi v1.2 (`UC-26`): bổ sung **`BIZ-017`** (`409` nhắc việc đã đóng/khách tạm dừng nhắc `E4`/`E5`) — tổng **34 mã** |
| 2026-12-22 | Nâng lên v1.5 cho Phạm vi v1.3 (`UC-35`, `UC-36`): bổ sung **`BIZ-018`** (`409` trùng SĐT hoặc hồ sơ đã ẩn danh) và **`BIZ-019`** (`422` dữ liệu/tệp nhập khách không hợp lệ, vượt 500 dòng hoặc không có dòng hợp lệ) — tổng **36 mã** |
| 2026-12-22 | Nâng lên v1.6 cho Phạm vi v1.4 (`UC-37`): bổ sung **`BIZ-020`** (`409` khách đã có `OPENING_BALANCE` khi bật `apply_loyalty` trên đơn lịch sử) — tổng **37 mã** |
| 2026-12-23 | Nâng lên v1.7 cho Phạm vi v1.5 (`UC-33`): bổ sung **`BIZ-021`** (`422` cấu hình chức vụ/phạm vi chi nhánh không hợp lệ), **`BIZ-022`** (`409` gỡ/khóa `Admin` cuối cùng hoặc tự khóa chính mình) và **`BIZ-023`** (`409` trùng tên đăng nhập/SĐT nhân sự) — tổng **40 mã** |
| 2026-12-24 | Nâng lên v1.8 cho Phạm vi v1.7 (`UC-38`, `UC-39`): bổ sung **`BIZ-024`** (`409` tồn kho nguyên liệu không đủ), **`BIZ-025`** (`409` trùng mã/tên nguyên liệu/phiếu nhập/định mức), **`BIZ-026`** (`422` định mức không hợp lệ hoặc chưa có định mức active), **`BIZ-027`** (`409` điều chỉnh/xuất vượt tồn lô) — tổng **44 mã** |
| 2026-12-29 | Mở rộng phạm vi **`BIZ-018`** (`409`) cho trường hợp trùng tên nhãn khách hàng `customer_tags` không phân biệt hoa/thường & khoảng trắng (`UC-35`, Mức 2) — vẫn tổng **44 mã** |
| 2026-12-29 | Bổ sung `UC-31` `OPENING_BALANCE` vào mô tả **`BIZ-010`**; cập nhật mô tả & câu tiếng Việt **`BIZ-015`** bao quát cả bù trừ `OUT` vượt số dư kênh và chống gửi trùng 10s — vẫn tổng **44 mã** |
| 2026-12-30 | Bổ sung **`BIZ-028`** (`409` phiếu nhập kho quá 60 phút bị khóa xóa/sửa trường số liệu — chỉ sửa Ghi chú `UC-38` E7); mở rộng **`BIZ-027`** (`409` lô đã xuất dùng không thể xóa/giảm dưới phần đã xuất/đổi trường khóa `UC-38` E8) và **`BIZ-015`** (`409` sửa phiếu nhập phát sinh `OUT` mới vượt số dư kênh `UC-38` E9) — tổng **45 mã** |
| 2026-12-30 | Mở rộng mô tả **`BIZ-015`** bao quát cả sửa phiếu chi vận hành `APPROVED` (`UC-29` E9) làm tăng khoản chi/đổi kênh/chuyển sang `BRANCH_FUND` phát sinh `OUT` mới vượt số dư kênh — vẫn tổng **45 mã** |
