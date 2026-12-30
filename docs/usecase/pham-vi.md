# Phạm vi dự án

> Ranh giới rõ ràng là cách rẻ nhất để tránh phình dự án. Khi một yêu cầu mới
> xuất hiện, câu hỏi đầu tiên luôn là: **nó nằm trong hay ngoài phạm vi?**

> **Nguồn:** chia nhóm từ [use-case.md](use-case.md) (25 use case đã duyệt) và
> [nghiep-vu.md](nghiep-vu.md) (Hồ sơ nghiệp vụ).
> **Ngày chốt:** 2026-12-12 — Chủ dự án đã duyệt phân nhóm **Must / Should-Could / Won't**.
>
> **Quy ước nhóm:**
>
> | Nhóm | Ý nghĩa | Mã gốc |
> |---|---|---|
> | **BẢN ĐẦU (Must)** | Bắt buộc có ở phiên bản đầu, chạy trọn một vòng nghiệp vụ từ đầu tới cuối | **8 / 8** |
> | **ĐỢT NÂNG CẤP v1.1 (Should)** | Chuyển từ Bản sau vào đợt v1.1 để hoàn thiện hạch toán hao hụt, sổ quỹ và chi phí vận hành/marketing | **4** |
> | **ĐỢT NÂNG CẤP v1.2 (Should)** | Chuyển `UC-25` và `UC-26` vào đợt v1.2 để hoàn thiện chăm sóc khách hàng và nhắc mua lại | **2** |
> | **ĐỢT NÂNG CẤP v1.3 (Should)** | Bổ sung `UC-35` và `UC-36` vào đợt v1.3 để hoàn thiện phân hệ Quản lý khách hàng (hồ sơ mở rộng, nhập danh sách sẵn có, ẩn danh Cách A) | **2** |
> | **ĐỢT NÂNG CẤP v1.4 (Should)** | Bổ sung `UC-37` vào đợt v1.4 để nhập tay đơn hàng lịch sử Notion (~2 tuần gần đây) vào lưu vết tra cứu khách, báo cáo lãi lỗ `UC-32` đúng ngày quá khứ và thẻ tích điểm | **1** |
> | **ĐỢT NÂNG CẤP v1.5 (Could → v1.5)** | Chuyển `UC-33` vào đợt v1.5 để cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ (multi-role × chi nhánh) | **1** |
> | **ĐỢT NÂNG CẤP v1.6 (Thu hẹp tài chính)** | Thu hẹp phân hệ tài chính & đối soát theo đúng 1 chi nhánh cho `ACCOUNTANT` (`1B–6A`), chỉ `ADMIN` xem tổng thể nhiều chi nhánh & khối `Tổng hợp` | **Không thêm UC mới (xuyên 11 UC hiện có)** |
> | **ĐỢT NÂNG CẤP v1.7 (Kho nguyên liệu & Định mức)** | Bổ sung `UC-38` và `UC-39` để quản lý kho nguyên liệu theo chi nhánh (nhập lô FIFO, kiểm kê) và định mức công thức mẻ nấu | **2** |
> | **BẢN SAU còn lại (Should / Could)** | Làm sau v1.7, xếp theo thứ tự ưu tiên | **9** |
> | **KHÔNG LÀM (Won't)** | Không làm trong phạm vi hiện tại, có điều kiện xem lại | **1** |
>
> Toàn bộ use case ở **BẢN SAU còn lại** và **KHÔNG LÀM** được theo dõi chi tiết, kèm thứ tự
> ưu tiên và điều kiện đóng, tại [danh-sach-no.md](danh-sach-no.md).

---

## 1. Trong phạm vi — BẢN ĐẦU (Must, tối đa 8 use case)

8 use case dưới đây khép kín một vòng nghiệp vụ thực tế tại chi nhánh Sài Gòn:
**Đăng nhập → Cấu hình sản phẩm/combo → Nấu & nhập lô → Xem tồn tủ lạnh → Lên đơn →
Soạn & giao FEFO → Thu tiền → Xem báo cáo lãi lỗ.**

| # | Mã | Hạng mục | Lý do thuộc BẢN ĐẦU |
|---|---|---|---|
| 1 | `UC-01` | Đăng nhập hệ thống | Bắt buộc có đầu tiên để xác thực 5 founder và áp phân quyền 2 trục (chức vụ + phạm vi chi nhánh) cho toàn bộ các chức năng phía sau. |
| 2 | `UC-02` | Thiết lập và cập nhật sản phẩm, cấu hình combo | Là dữ liệu nền tảng quản trị (hạn 9 ngày, giá bán 9.000đ, giá vốn 4.500đ, combo 10 tặng 1 / combo 20 tặng 3) mà `UC-04`, `UC-09`, `UC-32` phải đọc để vận hành. |
| 3 | `UC-04` | Ghi nhận mẻ nấu và nhập kho theo lô | Thay giấy note mua nguyên liệu (3–4 mẻ/tuần, 250.000đ/mẻ, 63–64 hộp/mẻ), tạo lô kèm ngày hết hạn 9 ngày và ghi nhận chi phí nguyên liệu gốc. |
| 4 | `UC-06` | Theo dõi tồn kho tủ lạnh theo lô | Trị trực tiếp điểm đau tủ lạnh chồng hàng 2–3 ngày nấu trước không rõ tồn khả dụng; xếp FEFO và tự loại lô quá hạn 9 ngày khỏi tồn bán được. |
| 5 | `UC-09` | Tạo, cập nhật và hủy đơn hàng | Thay 2 nhóm Zalo/Telegram thành một nguồn sự thật duy nhất, tự cộng hộp tặng kèm combo, kiểm tra tồn khả dụng đúng chi nhánh, gắn freeship đơn đầu và hẹn `Chờ mẻ mới`. Kiêm **Thẻ tích điểm**: tra cứu SĐT hiện lịch sử mua hàng & tiến độ `x/5 lần`, khách đang `4/5` mua ≥ 5 hũ trả tiền thì **tự động** tặng **2 hũ** (đơn thứ 5) và thẻ về `0/5` khi thu tiền. (xem thêm màn `SCR-10` cho nhánh bán tại quầy).
| 6 | `UC-14` | Soạn và giao đơn hàng | Chống soạn trùng đơn, tự động xuất kho theo lô FEFO (gồm cả hộp tặng kèm combo và **2 hũ tặng Thẻ tích điểm**) để lưu vết giá vốn thực tế và hoàn tất giao bằng xe máy nội bộ / khách ghé lấy. |
| 7 | `UC-16` | Thu tiền đơn hàng | Khép vòng giao dịch bằng số tiền thực thu (tiền mặt/chuyển khoản) ngay khi giao hoặc ghé lấy, làm đầu vào doanh thu thực tế cho báo cáo lãi lỗ. Đồng thời **chốt 1 lần tích** cho khách khi đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền; **đơn thứ 5** chốt cặp `+1`/`-5` trong cùng transaction để thẻ `4/5` về `0/5`. |
| 8 | `UC-32` | Xem báo cáo lãi lỗ theo chi nhánh và tổng | Trị điểm đau tài chính lớn nhất: tự động tổng hợp doanh thu thực thu trừ giá vốn/nguyên liệu (tính đủ hộp tặng kèm combo và **hộp tặng Thẻ tích điểm**) tách riêng Sài Gòn, Bảo Lộc và Tổng để 5 founder chia lợi nhuận. |

### Ràng buộc cắt gọn (để BẢN ĐẦU không phụ thuộc BẢN SAU / KHÔNG LÀM)

1. **Dữ liệu khởi tạo (seed):** 5 tài khoản founder (gắn sẵn `Chủ shop (Admin)` + chức vụ
   kiêm nhiệm thực tế) và 2 chi nhánh (`Sài Gòn — Đang hoạt động`,
   `Bảo Lộc — Chưa khai trương`) được seed sẵn → `UC-01` **không** phụ thuộc `UC-33` và `UC-03`.
2. **Phương thức giao ở `UC-14`:** Bản đầu chỉ bật 2 phương thức đang chạy thật
   (`Nhân viên đi xe máy giao`, `Khách tự ghé lấy`) → **không** phụ thuộc `UC-18`.
   **3 màn hình giao diện cho 3 tình huống bán khác nhau, không phình Use Case:**
   `SCR-06` cho đơn đặt trước/giao ship, `SCR-08` cho shipper giao & thu tiền, và
   **`SCR-10: Bán tại quầy (POS gọn)`** cho khách **đứng mua trực tiếp tại quầy** — vẫn thuộc
   `UC-09` + `UC-14` + `UC-16`, **không** phát sinh Use Case mới.
3. **Bán trực tiếp tại quầy (`SCR-10`) — POS gọn:** Bản đầu chỉ làm **POS gọn** (chọn món 1 chạm
   + tra cứu SĐT/khách vãng lai + **auto tặng 2 hũ ở đơn thứ 5** + `Tiền mặt`/`Chuyển khoản` + 1 nút
   `Thu tiền & Xuất tủ ngay`). **Không làm ở v1.0:** in hóa đơn bill nhiệt, quản lý mở/đóng ca két
   tiền, quét mã vạch, chiết khấu tay, tính tiền thối. Khách **vãng lai không SĐT** được phép mua
   (đơn `SELF_PICKUP`, `customer_id = NULL`) — không tích điểm, không ảnh hưởng `Freeship đơn đầu`.
4. **`Freeship đơn đầu`:** chỉ xét các đơn `Hoàn tất` có **giao tận nơi** (`INTERNAL_BIKE`); đơn
   `SELF_PICKUP` (mua tại quầy hoặc ghé lấy) **không** làm mất quyền freeship đơn giao đầu tiên.
5. **Công thức ở `UC-32`:** Bản đầu tính từ
   `Doanh thu thực thu (UC-16) − Giá vốn & nguyên liệu (UC-04, UC-09, UC-14)`; các khoản
   hao hụt (`UC-07`), vận hành (`UC-29`), marketing (`UC-30`) và gói tháng (`UC-19`)
   mặc định bằng `0` và hiển thị cảnh báo thiếu chi phí theo đúng ngoại lệ `E4` của `UC-32`.

---

## 1B. Phạm vi v1.1 — Hao hụt, Sổ quỹ & Chi phí vận hành / Marketing (4 Use Case)

> **Chốt phạm vi:** 2026-12-21 — Chủ dự án chọn triển khai cuốn chiếu cụm 4 Use Case từ
> [danh-sach-no.md](danh-sach-no.md) sau khi `v1.0.0` ổn định trên Production, sau cùng cập nhật
> công thức `UC-32` để đóng nợ `TD-002`.

| Thứ tự | Mã | Hạng mục | Màn hình | Lý do vào đợt v1.1 |
|---|---|---|---|---|
| 1 | `UC-07` | Ghi nhận hao hụt và xuất không thu tiền | `SCR-11` (`/hao-hut`) | Khớp tồn kho tủ lạnh thực tế và đưa thiệt hại (giá vốn lô) vào lãi lỗ `UC-32`. |
| 2 | `UC-31` | Theo dõi thu chi quỹ chi nhánh | `SCR-12` (`/quy-chi-nhanh`) | Gom dòng tiền vào/ra (đơn thu, nguyên liệu, phiếu chi, marketing) và đối soát nộp tiền thu hộ của Shipper; làm nền cho `UC-29`; nâng cấp Mức 2 (2026-12-29): `Admin` nhập nhiều lần số dư đầu kỳ / bù trừ `OPENING_BALANCE` (`IN`/`OUT`, bắt buộc lý do, chặn sửa tay `E7`, không tính vào `UC-32`, Migration `012`). |
| 3 | `UC-29` | Ghi nhận chi phí vận hành chi nhánh | `SCR-13` (`/chi-phi`) | Lập phiếu chi vận hành (xăng ship, điện tủ lạnh, vật tư phụ) và duyệt/từ chối trừ quỹ chi nhánh. |
| 4 | `UC-30` | Ghi nhận chi phí marketing theo chi nhánh | `SCR-14` (`/chi-phi-marketing`) | Phân bổ chi phí quảng cáo, tem nhãn, bao bì cho từng chi nhánh vào lãi lỗ `UC-32`. |
| Sau cùng | `UC-32` | Cập nhật công thức báo cáo lãi lỗ | `SCR-09` (`/bao-cao`) | Đưa hao hụt (`UC-07`), vận hành (`UC-29`), marketing (`UC-30`) vào công thức lãi ròng và đóng `TD-002`. |

- **Chốt `OQ-002` cho v1.1 (2026-12-21):** giữ nguyên quyền nhập `UC-30` mặc định chỉ cho `Admin` và `Kế toán` (chưa tách vai trò phụ Marketing ngoài; mở lại khi có nhân sự thật).
- **Bảng phụ thuộc cụm v1.1:**

| Mã | Phải xong trước (phụ thuộc cứng) | Ghi chú |
|---|---|---|
| `UC-07` | `UC-04`, `UC-06` (đã có ở v1.0) | Trừ tồn lô theo `production_batches.remaining_quantity` + ghi nhật ký `audit_logs`. |
| `UC-31` | `UC-04`, `UC-16` (đã có ở v1.0) | Gom dòng tiền từ mẻ nấu, thu đơn và bổ sung phiếu nộp thu hộ của Shipper. |
| `UC-29` | `UC-31` | Duyệt phiếu chi từ quỹ chi nhánh sẽ ghi dòng chi vào sổ quỹ. |
| `UC-30` | `UC-31`, `UC-32` | Phân bổ chi phí marketing theo chi nhánh để `UC-32` tổng hợp. |
| `UC-32` | `UC-07`, `UC-29`, `UC-30` | Cập nhật công thức lãi ròng sau khi 3 nguồn chi phí đã chạy. |

---

## 1C. Phạm vi v1.2 — Chăm sóc khách hàng (`UC-25`, `UC-26`)

> **Chốt phạm vi:** 2026-12-21 — Chủ dự án duyệt triển khai cuốn chiếu cụm Chăm sóc khách hàng sau khi hoàn tất đợt dọn nợ kỹ thuật `PR #34`.

| Thứ tự | Mã | Hạng mục | Màn hình | Lý do vào đợt v1.2 |
|---|---|---|---|---|
| 1 | `UC-25` | Nhắc gọi khách hàng mua lại | `SCR-15` (`/cham-soc-khach-hang`) | Tự động tính mốc nhắc theo 5 bậc số hộp khách mua và gán đúng `Sale & CSKH` phụ trách, tránh gọi trùng hoặc sót khách. |
| 2 | `UC-26` | Cập nhật kết quả chăm sóc khách hàng | `SCR-15` (`/cham-soc-khach-hang`) | Đóng nhắc việc sau khi gọi, ghi lịch sử chăm sóc và bật/tắt `Tạm dừng nhắc` cho khách phản hồi khẩu vị. |

- **Bảng phụ thuộc cụm v1.2:**

| Mã | Phải xong trước (phụ thuộc cứng) | Ghi chú |
|---|---|---|
| `UC-25` | `UC-14`, `UC-16` (đã có ở v1.0) | Kích hoạt trong cùng transaction hoàn tất đơn, tự đóng nhắc cũ khi có đơn mới (`E1`), bỏ qua gói tháng hoặc `Tạm dừng nhắc` (`E2`). |
| `UC-26` | `UC-25` | Bổ sung cập nhật kết quả chăm sóc trên từng nhắc việc và chuyển sang `Tạm dừng nhắc` khi cần. |

---

## 1D. Phạm vi v1.3 — Quản lý khách hàng (`UC-35`, `UC-36`)

> **Chốt phạm vi:** 2026-12-22 — Chủ dự án phê duyệt **Mức 3 (Phân hệ mới lớn)** cho phân hệ Quản lý khách hàng sau khi hoàn tất `v1.2` (PR `#36` đã merge vào `main`).

| Thứ tự | Mã | Hạng mục | Màn hình | Lý do vào đợt v1.3 |
|---|---|---|---|---|
| 1 | `UC-35` | Quản lý hồ sơ & danh sách khách hàng | `SCR-16` (`/khach-hang`, `/khach-hang/[id]`) | Cho phép tạo/cập nhật hồ sơ khách sẵn có, theo dõi nguồn khách, nhãn (kèm danh mục nhãn dùng chung `customer_tags`), ghi chú hồ sơ, chỉ số đơn hàng động và xem Hồ sơ khách 360° gộp đơn hàng – thẻ tích điểm – lịch sử chăm sóc. |
| 2 | `UC-36` | Nhập danh sách khách hàng sẵn có & Ẩn danh khách (Cách A) | `SCR-16` (`/khach-hang`) | Nạp hàng loạt khách sẵn có từ CSV/Excel (xem trước, kiểm lỗi từng dòng, chọn `SKIP`/`FILL_EMPTY` khi trùng SĐT) và triển khai quyền ẩn danh khách Cách A theo NĐ 13/2023/NĐ-CP (chỉ `ADMIN`). |

- **Bảng phụ thuộc cụm v1.3:**

| Mã | Phải xong trước (phụ thuộc cứng) | Ghi chú |
|---|---|---|
| `UC-35` | `UC-01`, `UC-09`, `UC-16`, `UC-25`, `UC-26` (đã có) | Mở rộng bảng `customers` + `customer_loyalty_ledgers` (`OPENING_BALANCE`) + `care_reminders` (nhắc đầu tiên `source_order_id = NULL`) + thêm bảng danh mục nhãn dùng chung `customer_tags` *(cập nhật 2026-12-29)*; giữ nguyên 100% ngoại lệ NĐ 13/2023 cho `GET /api/customers?q=...` của `UC-09`. |
| `UC-36` | `UC-35` | Dùng chung bảng `customers` mở rộng và ghi nhận nhật ký `CUSTOMER_IMPORTED`, `CUSTOMER_ANONYMIZED`. |

- **Ràng buộc cắt gọn v1.3:** chưa bổ sung `email`/`ngày sinh` khách; cập nhật 2026-12-29 (Mức 2): quản lý danh mục nhãn dùng chung (`customer_tags`, tối đa 5 nhãn/khách; chỉ `ADMIN` tạo/sửa tên/bật-tắt `Ngưng dùng`, `SALE_CSKH` xem và chọn nhãn `Đang dùng`); không thay đổi hành vi `GET /api/customers?q=...` của `UC-09` (danh bạ phân trang tách riêng sang `GET /api/customers/directory`).

---

## 1E. Phạm vi v1.4 — Nhập tay đơn hàng lịch sử (`UC-37`)

> **Chốt phạm vi:** 2026-12-22 — Chủ dự án phê duyệt **Mức 3 (mở rộng xuyên phân hệ)** cho luồng chuyển đổi ~2 tuần đơn cũ trên Notion vào hệ thống (Production đang trống); chốt **chỉ nhập tay (`1A`)**, giá vốn mặc định theo tham chiếu kèm sửa tay (`2B`), không đụng tồn kho FEFO và không ghi sổ quỹ `UC-31` (`3`), cho phép cộng điểm từ đơn lịch sử có kiểm soát chống trùng `OPENING_BALANCE` (`4B`), chỉ `Admin` (`5`).

| Thứ tự | Mã | Hạng mục | Màn hình | Lý do vào đợt v1.4 |
|---|---|---|---|---|
| 1 | `UC-37` | Nhập tay đơn hàng lịch sử | `SCR-17` (`/don-hang/lich-su/tao`) + nút lối vào trên `SCR-05`/`SCR-16` | Đưa đơn hàng ~2 tuần đã bán trên Notion vào lưu vết tra cứu cho từng khách, tính đúng doanh thu & giá vốn vào báo cáo `UC-32` theo ngày quá khứ và theo dõi thẻ tích điểm mà không làm lệch tồn kho FEFO hay sổ quỹ hiện tại. |

- **Bảng phụ thuộc cụm v1.4:**

| Mã | Phải xong trước (phụ thuộc cứng) | Ghi chú |
|---|---|---|
| `UC-37` | `UC-01`, `UC-02`, `UC-09`, `UC-16`, `UC-32`, `UC-35` (đã có) | Dùng `orders` bổ sung 2 cột `is_historical`, `historical_cogs_vnd` (Migration `007`), ghi `order_payments` theo ngày quá khứ để `UC-32` tự cộng doanh thu kỳ quá khứ và cộng `historical_cogs_vnd` vào CTE `cogs`; không tạo `batch_allocations`/`cashbook_entries`; tự tạo khách hoặc liên kết khách hiện có; chặn cộng điểm nếu khách đã có `OPENING_BALANCE`. |

- **Ràng buộc cắt gọn v1.4:** chỉ nhập tay từng đơn (chưa làm nhập CSV/Excel từ Notion); chỉ `ADMIN` được nhập và hủy đơn lịch sử; không đụng tồn kho FEFO, không ghi `cashbook_entries`/`cod_remittances`, không tự sinh nhắc `care_reminders` quá hạn (mặc định `create_care_reminder = false`).

---

## 1F. Phạm vi v1.5 — Quản trị tài khoản nhân sự (`UC-33`)

> **Chốt phạm vi:** 2026-12-23 — Chủ dự án duyệt triển khai riêng `UC-33` thành đợt **v1.5** trên nền `v1.4.1` ổn định trên Production (chưa làm `UC-03` và chưa làm màn hình `UC-34`).

| Thứ tự | Mã | Hạng mục | Màn hình | Lý do vào đợt v1.5 |
|---|---|---|---|---|
| 1 | `UC-33` | Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ | `SCR-18` (`/tai-khoan`) | Cho phép `Chủ shop (Admin)` cấp mới/khóa/mở khóa tài khoản nhân sự, đặt lại mật khẩu, thu hồi phiên và gán multi-role × phạm vi chi nhánh (`GLOBAL` hoặc `BRANCH`), ghi log nền `audit_logs` cho mọi thay đổi quyền (`UC-34`). |

- **Bảng phụ thuộc cụm v1.5:**

| Mã | Phải xong trước (phụ thuộc cứng) | Ghi chú |
|---|---|---|
| `UC-33` | `UC-01` (đã có ở v1.0) | Dùng bảng sẵn có `users`, `roles`, `user_branch_roles`, `user_sessions` và mở rộng `ck_audit_logs_action_type` (Migration `008`) để ghi log nền `UC-34`; chưa làm thêm bảng/cột mới. |

- **Ràng buộc cắt gọn v1.5:** chỉ triển khai `UC-33` (`SCR-18`); chưa làm `UC-03` (cập nhật bật/tắt chi nhánh) và chưa làm màn hình tra cứu nhật ký `UC-34` (vẫn ghi log nền `audit_logs` cho mọi thao tác quản trị tài khoản).
- **Trạng thái `UC-33`:** **Đã đóng** (2026-12-23 — đã sửa 3 điểm review `#1`–`#3`, ghi nợ còn lại sang `TD-033`; `npm run lint`, `npm run typecheck`, `npm run build` `20/20` trang, `npm test` **457/457** xanh, `npx playwright test` **42/42** xanh trên PostgreSQL 16 thật).

---

## 1G. Phạm vi v1.6 — Thu hẹp phân hệ tài chính & đối soát theo chi nhánh

> **Chốt phạm vi:** 2026-12-23 — Chủ dự án duyệt **Mức 3 (Thay đổi lớn / Xuyên phân hệ)** với bộ quyết định `1B, 2A, 3A, 4A, 5A, 6A` (Câu 7 tự động khóa cứng 1 chi nhánh theo `1B`). Không thêm Use Case hay màn hình mới; cập nhật nối tiếp 10 tệp `docs/` và tạo Migration `009` tương thích ngược.

| Hạng mục | Quyết định đã chốt | Phạm vi ảnh hưởng |
|---|---|---|
| **1B — Phạm vi `ACCOUNTANT`** | Bắt buộc **đúng 1 chi nhánh** (`scope_type = 'BRANCH'`, `is_global_scope_required = false`, `is_single_branch_required = true`) | `UC-33` / `SCR-18` (radio 1 chi nhánh), `roles`/`user_branch_roles` |
| **2A — `SCR-09` (`UC-32`) & xuất CSV/PDF** | Chặn hoàn toàn khối `Tổng hợp` (`total: null`), chỉ trả đúng 1 chi nhánh được gán; cảnh báo `E4` lọc theo chi nhánh; chỉ `ADMIN` thấy nhiều chi nhánh + `Tổng hợp` | `UC-32`, `SCR-09` |
| **3A — `UC-30` Marketing đa chi nhánh** | `ACCOUNTANT` chỉ xem/ghi khoản chi phân bổ 100% vào chi nhánh mình; phân bổ đa chi nhánh giao riêng `ADMIN`; không lộ `total_amount_vnd` gốc của khoản chi đa chi nhánh | `UC-30`, `SCR-14` |
| **4A — 6 màn hình đối soát & `/api/branches`** | Thu hẹp đồng bộ 100% theo đúng 1 chi nhánh được gán | `SCR-03`, `SCR-04`, `SCR-05`, `SCR-07`, `SCR-08`, `SCR-11`, `GET /api/branches`, `UC-01`, `UC-04`, `UC-06`, `UC-07`, `UC-09`, `UC-14` |
| **5A — `UC-02` Danh mục SP** | Giữ `ACCOUNTANT` chỉ xem `GET /api/products` & `GET /api/products/options` (kèm giá vốn tham chiếu) | `UC-02`, `SCR-02` |
| **6A — Chuyển đổi dữ liệu cũ** | Migration `009` chuyển dòng `ACCOUNTANT / GLOBAL` đang hoạt động sang `BRANCH / SG` (idempotent Staging & Production); cập nhật `seed/001_auth_seed.js` | `009_v1_6_accountant_branch_scope.{up,down}.sql`, `seed/` |

- **Ràng buộc cắt gọn v1.6:** chỉ thu hẹp quyền tài chính/đối soát cho `ACCOUNTANT`; giữ nguyên `ADMIN` toàn quyền và 3 vai trò vận hành khác; không sửa migration `001`–`008`; không thêm bảng/cột/cột lỗi mới; giữ nguyên `ADR 001`, `ADR 002` và `kien-truc.md`.

---

## 1H. Phạm vi v1.7 — Kho nguyên liệu & Định mức công thức theo chi nhánh

> **Chốt phạm vi:** 2026-12-24 — Chủ dự án duyệt **Mức 3 (Thêm phân hệ / Thay đổi lớn xuyên phân hệ)** theo bộ 8 quyết định `1B–8A`; không sửa `ADR 001`/`002`, tạo Migration `010` thuần bổ sung tương thích ngược.

| Thứ tự | Mã | Hạng mục | Màn hình | Lý do vào đợt v1.7 |
|---|---|---|---|---|
| 1 | `UC-38` | Nhập kho & tồn kho nguyên liệu theo chi nhánh | `SCR-19` (`/kho-nguyen-lieu`) | Quản lý nhập kho nguyên liệu đầu vào theo từng chi nhánh, lô nhập FIFO (`1B`), kiểm kê điều chỉnh có lý do (`2A`), ghi sổ quỹ 1 lần lúc nhập (`3A`), không quản lý hạn dùng nguyên liệu (`8A`). |
| 2 | `UC-39` | Định mức công thức theo chi nhánh | `SCR-20` (`/dinh-muc-cong-thuc`) | Khai báo định mức tiêu hao cho 1 mẻ chuẩn 63 hũ theo chi nhánh + sản phẩm; sửa trực tiếp định mức kèm snapshot mẻ (`5A`). |
| 3 | `UC-04` (mở rộng) | Ghi nhận mẻ nấu theo định mức kho | `SCR-03` (`/me-nau`) | Tự nhân tỷ lệ số hộp thực tế (`6A`), kiểm đủ tồn rồi trừ FIFO và tính giá vốn mẻ; chặn khi thiếu tồn (`7A`); dùng `INGREDIENT_STOCK` không kiểm số dư quỹ `E4`, không ghi trùng sổ quỹ (`3A`). |

- **Bảng phụ thuộc cụm v1.7:**

| Mã | Phải xong trước (phụ thuộc cứng) | Ghi chú |
|---|---|---|
| `UC-38` | `UC-01`, `UC-31` (đã có) | Tạo 6 bảng mới + mở rộng `cashbook_entries`, `production_batches`, `audit_logs`. |
| `UC-39` | `UC-02`, `UC-38` | Định mức gắn chi nhánh + sản phẩm, tham chiếu danh mục nguyên liệu. |
| `UC-04` (mở rộng) | `UC-04`, `UC-38`, `UC-39` | Chỉ dùng chế độ `RECIPE` khi chi nhánh có định mức active; mẻ `MANUAL` giữ nguyên. |

- **Ràng buộc cắt gọn v1.7:** không quản lý lô hạn dùng nguyên liệu (`8A`); không đổi ADR/stack; không sửa migration `001`–`009`; không tự chạy migration trên CSDL thật.

---

## 2. Ngoài phạm vi BẢN ĐẦU — BẢN SAU còn lại (Should / Could)

Toàn bộ 9 use case còn lại dưới đây (sau khi chuyển `UC-07`, `UC-29`, `UC-30`, `UC-31` sang
**Phạm vi v1.1** ở Mục 1B, `UC-25`, `UC-26` sang **Phạm vi v1.2** ở Mục 1C, `UC-35`, `UC-36` vào **Phạm vi v1.3** ở Mục 1D, `UC-37` vào **Phạm vi v1.4** ở Mục 1E, `UC-33` vào **Phạm vi v1.5** ở Mục 1F và thu hẹp tài chính vào **Phạm vi v1.6** ở Mục 1G) đã được chuyển sang [danh-sach-no.md](danh-sach-no.md) để theo dõi
theo đúng thứ tự ưu tiên.

### 2.1 BẢN SAU — Should còn lại (4 UC, ưu tiên 1–4)

| Ưu tiên | Mã | Hạng mục | Lý do nằm ở BẢN SAU |
|---|---|---|---|
| 1 | `UC-19` | Đăng ký gói tháng cho khách | Là luồng bán định kỳ 4 tuần thu trước 1 cục tách biệt với đơn lẻ; tách sang Bản sau để giữ Bản đầu gọn ≤ 8 UC và tập trung xử lý đơn lẻ đang chiếm đa số. |
| 2 | `UC-21` | Tra cứu tiến độ và thêm hộp lẻ cho gói tháng | Phụ thuộc trực tiếp vào `UC-19` để theo dõi 4/4 tuần giao và tính tiền lẻ mua thêm lúc giao, nên triển khai trọn cụm gói tháng ở Bản sau. |
| 3 | `UC-22` | Dời lịch giao sang kỳ kế tiếp | Xử lý ngoại lệ dời lịch +7 ngày thay giấy note tay trên gói tháng; phụ thuộc `UC-19` nên đi cùng cụm gói tháng ở Bản sau. |
| 4 | `UC-24` | Nhắc lịch giao và gia hạn gói tháng | Trị điểm đau phải tự note giấy lịch giao tuần và nhắc xin gia hạn trước tuần 4; phụ thuộc `UC-19` và cần tác vụ quét định kỳ nên xếp ở Bản sau. |

### 2.2 BẢN SAU — Could (5 UC, ưu tiên 7–11)

| Ưu tiên | Mã | Hạng mục | Lý do nằm ở BẢN SAU |
|---|---|---|---|
| 7 | `UC-08` | Cảnh báo lô hàng sắp hoặc đã quá hạn | Ở Bản đầu `UC-06` đã tự xếp FEFO và chặn bán lô quá hạn 9 ngày trên màn hình tồn kho; tác vụ quét cảnh báo tự động đầu ngày là lớp tiện ích bổ sung cho Bản sau. |
| 8 | `UC-23` | Bảo lưu và kích hoạt lại gói tháng | Là ngoại lệ ít gặp hơn của gói tháng (khách dừng giữa chừng rồi quay lại) và phụ thuộc `UC-19`, có thể triển khai sau khi luồng gói tháng chuẩn đã chạy. |
| 9 | `UC-12` | Áp dụng và duyệt giảm giá ngoại lệ cho người quen | Chỉ phát sinh "đôi lúc bạn của founder thì tự giảm một ít", không chặn vòng đơn hàng chuẩn của Bản đầu; bổ sung sau để minh bạch số tiền giảm khi chia lợi nhuận. |
| 10 | `UC-34` | Xem nhật ký thao tác nhạy cảm | Phục vụ 5 founder đối chiếu chéo các sửa đổi nhạy cảm khi chia lợi nhuận; Bản đầu nhóm nhỏ thân quen chưa cần màn hình tra cứu ngay (vẫn ghi log nền ở tầng dữ liệu để sẵn sàng). |
| 11 | `UC-03` | Cập nhật thông tin và trạng thái hoạt động chi nhánh | Hiện chỉ có Sài Gòn đang chạy và Bảo Lộc chưa khai trương (seed sẵn trạng thái); chỉ cần màn hình quản trị bật/tắt chi nhánh khi Bảo Lộc chuẩn bị khai trương. |

## 3. Ngoài phạm vi hiện tại — KHÔNG LÀM (Won't)

| Ưu tiên | Mã | Hạng mục | Lý do KHÔNG LÀM | Điều kiện xem lại |
|---|---|---|---|---|
| 17 | `UC-18` | Điều phối giao qua đơn vị vận chuyển ngoài | Thực tế hiện tại 100% đơn giao bằng xe máy nội bộ hoặc khách ghé lấy, chưa chọn đối tác vận chuyển ngoài (dự kiến "vài tháng tới") và chưa từng phát sinh ca COD/bom hàng/vỡ hàng bên thứ 3 — làm sớm sẽ thừa và dễ sai spec khi chốt đối tác thật. | Khi chốt được đối tác vận chuyển ngoài và bắt đầu có đơn giao qua bên thứ 3 (hoặc có đơn COD cần thu hộ). |

---

## 4. Bảng phụ thuộc giữa các use case BẢN ĐẦU

| Mã | Phải xong trước (phụ thuộc cứng) | Nếu làm ngược thứ tự thì kẹt ở đâu? |
|---|---|---|
| `UC-01` | Không có *(dùng seed 5 founder & 2 chi nhánh)* | Làm sau thì mọi màn hình khác không có ngữ cảnh người dùng, chức vụ và phạm vi chi nhánh để kiểm tra quyền `AUTH-002`, phải sửa lại toàn bộ API và giao diện. |
| `UC-02` | `UC-01` | Làm `UC-04` hay `UC-09` trước `UC-02` sẽ kẹt vì không có danh mục sản phẩm, hạn dùng chuẩn (9 ngày), giá vốn tham chiếu và cấu hình hộp tặng kèm combo 10/20 để chọn và tính toán. |
| `UC-04` | `UC-01`, `UC-02` | Làm `UC-06`, `UC-09` hay `UC-14` trước `UC-04` sẽ kẹt vì tủ lạnh trống, không có mã lô/hạn dùng/giá vốn thực tế để hiển thị tồn kho hay kiểm tra đủ hàng và xuất kho FEFO. |
| `UC-06` | `UC-01`, `UC-02`, `UC-04` | Làm `UC-09` trước `UC-06` sẽ thiếu logic tính `Tồn khả dụng để bán` (chỉ đếm lô còn hạn của đúng chi nhánh) và không kiểm chứng được việc tách lô quá hạn 9 ngày. |
| `UC-09` | `UC-01`, `UC-02`, `UC-04`, `UC-06` | Làm `UC-14` hay `UC-16` trước `UC-09` sẽ kẹt vì không có đơn hàng `Chờ soạn`, tổng số hộp thực xuất (gồm hộp tặng) và số tiền phải thu để soạn, giao và thu tiền. |
| `UC-14` | `UC-01`, `UC-04`, `UC-09` | Làm `UC-16` hay `UC-32` trước `UC-14` sẽ kẹt vì đơn chưa được xuất kho theo lô FEFO, chưa có lịch sử xuất từng lô để tính đúng giá vốn thực tế và chưa chuyển sang trạng thái giao. |
| `UC-16` | `UC-01`, `UC-09`, `UC-14` | Làm `UC-32` trước `UC-16` sẽ kẹt vì không có dữ liệu `Đã thanh toán` và số tiền thực thu theo từng đơn/chi nhánh để tổng hợp doanh thu thực tế. |
| `UC-32` | `UC-01`, `UC-04`, `UC-09`, `UC-14`, `UC-16` | Làm trước khi các nguồn thu (`UC-16`) và giá vốn/nguyên liệu (`UC-04`, `UC-09`, `UC-14`) chạy xong sẽ không có dữ liệu đầu vào hợp lệ để tính và đối chiếu lãi lỗ theo chi nhánh. |

> **Kiểm tra chéo:** không có mũi tên phụ thuộc nào đi từ BẢN ĐẦU sang BẢN SAU hoặc KHÔNG LÀM.

```mermaid
flowchart LR
    UC01["UC-01: Đăng nhập & phân quyền"]
    UC02["UC-02: Sản phẩm & Combo"]
    UC04["UC-04: Mẻ nấu & Nhập lô"]
    UC06["UC-06: Tồn kho tủ lạnh FEFO"]
    UC09["UC-09: Tạo/cập nhật/hủy đơn"]
    UC14["UC-14: Soạn & giao đơn"]
    UC16["UC-16: Thu tiền đơn hàng"]
    UC32["UC-32: Báo cáo lãi lỗ"]

    UC01 --> UC02
    UC01 --> UC04
    UC01 --> UC06
    UC01 --> UC09
    UC01 --> UC14
    UC01 --> UC16
    UC01 --> UC32

    UC02 --> UC04
    UC02 --> UC09

    UC04 --> UC06
    UC04 --> UC14
    UC04 --> UC32

    UC06 --> UC09
    UC09 --> UC14
    UC09 --> UC32
    UC14 --> UC16
    UC14 --> UC32
    UC16 --> UC32
```

---

## 5. Thứ tự triển khai BẢN ĐẦU (đề xuất)

| Đợt | Thứ tự use case | Lý do chọn thứ tự này |
|---|---|---|
| **Đợt 1 — Nền tảng** | `UC-01` → `UC-02` | Dựng khung xác thực & phân quyền 2 trục (Role + Branch Scope) cùng seed 5 founder và 2 chi nhánh trước để mọi API/màn hình sau kế thừa ngay kiểm tra quyền `AUTH-002`; sau đó mở danh mục sản phẩm & combo để khóa cấu trúc giá bán, giá vốn và hộp tặng. |
| **Đợt 2 — Sản xuất & Tủ lạnh** | `UC-04` → `UC-06` | Cho phép bếp Sài Gòn nhập mẻ nấu thật kèm chi phí nguyên liệu và hạn 9 ngày trước, rồi hiển thị ngay bảng tồn kho theo lô FEFO để kiểm chứng logic tách lô còn hạn / quá hạn. |
| **Đợt 3 — Đơn hàng & Giao thu** *(5 màn hình: `SCR-05`, `SCR-06`, `SCR-07`, `SCR-08`, `SCR-10`)* | `UC-09` → `UC-14` → `UC-16` | Đi đúng dòng chảy vật lý của một đơn hàng: tạo đơn kiểm tra tồn khả dụng (`UC-09`) → nhận soạn chống trùng & trừ tồn theo lô FEFO (`UC-14`) → thu tiền mặt/chuyển khoản để chốt `Hoàn tất` (`UC-16`). Xong đợt này là Sài Gòn đã bỏ được Zalo/Telegram và giấy note đơn lẻ. |
| **Đợt 4 — Báo cáo chốt vòng** | `UC-32` | Đặt cuối cùng khi toàn bộ dữ liệu thật từ mẻ nấu, xuất kho gồm hộp tặng và tiền thực thu đã chảy thông suốt, giúp kiểm thử chính xác con số lãi lỗ tách riêng Sài Gòn / Bảo Lộc / Tổng. |

---

## 6. Phân kỳ giai đoạn

| Giai đoạn | Mục tiêu | Hạng mục chính | Điều kiện kết thúc |
|---|---|---|---|
| 1 — Khung nền tảng | Có tài liệu & quy trình | Cấu trúc thư mục, PRD, ADR 001 | Tài liệu đủ để chốt stack |
| 2 — Nghiệp vụ | Hiểu rõ bài toán | Phỏng vấn, use case, phạm vi | Use case và phạm vi 3 nhóm được duyệt |
| 3 — Thiết kế | Có bản thiết kế để code | Kiến trúc, DB, UI cho 8 use case Bản đầu | Thiết kế được duyệt |
| 4 — Triển khai Bản đầu | Có phần mềm chạy trọn vòng nghiệp vụ | `UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32` | **Đạt (v1.0.0 — 2026-12-21):** test xanh, chạy ổn định trên Production `https://app.nhungcogai.com` |
| 5 — Bản sau | Bổ sung chi phí, sổ quỹ, gói tháng, chăm sóc khách, quản lý khách hàng, quản trị | **Đợt v1.1:** `UC-07`, `UC-31`, `UC-29`, `UC-30` + cập nhật `UC-32` (đóng `TD-002`); **Đợt v1.2:** `UC-25`, `UC-26` (đã phát hành PR `#36`); **Đợt v1.3:** `UC-35`, `UC-36` (đã phát hành Production); **Đợt v1.4:** `UC-37` (đã phát hành Production `v1.4.0`/`v1.4.1`); **Đợt v1.5:** `UC-33` (đã đóng 2026-12-23, `npm test` 457/457, Playwright 42/42); **Đợt v1.6:** Thu hẹp phân hệ tài chính & đối soát theo chi nhánh cho `ACCOUNTANT` (`1B–6A`, Migration `009`); **Bản sau còn lại:** 9 UC theo [danh-sach-no.md](danh-sach-no.md) | Từng use case đóng nợ khi có bằng chứng (commit, test) |
| 6 — Vận hành | Chạy ổn định | Deploy, giám sát, sao lưu | _..._ |

---

## 7. Giả định & ràng buộc

- **Landing Page công khai Hướng 1 (`nhungcogai.com`, bổ sung 2026-12-26; nâng cấp Mức 2 ngày 2026-12-29):** phục vụ khách B2C xem thông tin 9 phần và chốt đơn qua Zalo `0911 682 786` / Hotline; nâng cấp Mức 2 gửi thông báo đơn mới về **Telegram group đang làm việc** của shop qua Route Handler nội bộ phía server Next.js (`src/web`), **không** gọi `src/api` và **không** ghi DB nên không làm tăng phạm vi Use Case hệ thống nội bộ. Nhân sự xem tin trên nhóm Telegram **phải nhập tay đơn ngay vào `SCR-05` / `UC-09`** để làm một nguồn sự thật duy nhất (tránh soạn trùng và giữ đúng tồn kho FEFO), đồng thời vẫn giữ khung dự phòng Zalo/Hotline khi Telegram lỗi. Luồng B2C tự đặt hàng vào hệ thống nội bộ vẫn để ở pha sau.

- **Người dùng duy nhất ở phiên bản đầu:** 5 founder ngang quyền `Chủ shop (Admin)`; chưa
  có nhân sự thuê ngoài → chưa cần giao diện quản trị tài khoản (`UC-33`).
- **Số chi nhánh:** tối đa 2 (Sài Gòn đang chạy, Bảo Lộc chưa khai trương); tồn kho và quỹ
  hai chi nhánh **độc lập hoàn toàn**, không chuyển hàng giữa hai chi nhánh.
- **Giá vốn đang là giá mua lẻ** (chưa mua sỉ) nên mọi con số lãi ở phiên bản đầu là lãi
  theo giá vốn cao nhất; giá vốn thay đổi chỉ áp dụng cho mẻ/đơn phát sinh sau.
- **Nền tảng:** đã chốt Mức 3 (Next.js 15 + Express 4.21 + PostgreSQL 16, `linux/arm64`) theo [ADR 001](../adr/001-chon-cong-nghe.md) (`Accepted`).
- **Mọi kiểm tra phân quyền** phải làm ở tầng máy chủ theo cặp *(chức vụ, phạm vi chi nhánh)*,
  không chỉ ẩn menu; vi phạm trả mã `AUTH-002`.
- **Nhật ký thao tác nhạy cảm:** Bản đầu luôn ghi log nền ở tầng dữ liệu (dù chưa có màn
  hình xem `UC-34`) để không mất vết đối chiếu khi chia lợi nhuận.

---

## 8. Dấu hiệu phạm vi đang bị phình

- [ ] Yêu cầu mới không ánh xạ được vào use case nào
- [ ] Số hạng mục BẢN ĐẦU vượt quá 8 use case
- [ ] Một use case BẢN ĐẦU phát sinh phụ thuộc vào use case BẢN SAU hoặc KHÔNG LÀM
- [ ] Số hạng mục in-scope tăng mà không có hạng mục bị loại tương ứng (không chuyển sang `danh-sach-no.md`)
- [ ] Giai đoạn hiện tại bị kéo dài quá _N_ ngày
