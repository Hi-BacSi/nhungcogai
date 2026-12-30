# PRD — Những Cô Gái (v1.7)

> **Cập nhật:** 2026-12-29 · **Trạng thái:** Đã duyệt phạm vi BẢN ĐẦU (v1.0.0), Phạm vi v1.1, Phạm vi v1.2, Phạm vi v1.3, Phạm vi v1.4, Phạm vi v1.5, Phạm vi v1.6 & Phạm vi v1.7 · **Nguồn:** [nghiep-vu.md](usecase/nghiep-vu.md) · [use-case.md](usecase/use-case.md) · [pham-vi.md](usecase/pham-vi.md) · [danh-sach-no.md](usecase/danh-sach-no.md) · [yeu-cau.md](yeu-cau.md) · [man-hinh.md](man-hinh.md)

## 1. Mục tiêu sản phẩm & Danh sách vai trò (Actor)

**Mục tiêu:** Xây dựng một nguồn sự thật duy nhất cho vận hành sữa chua nếp cẩm **Những Cô Gái** (đa sản phẩm, 2 chi nhánh độc lập: Sài Gòn đang chạy, Bảo Lộc chưa khai trương), thay thế 2 nhóm Zalo/Telegram và giấy note tay; khép kín vòng sản xuất – tồn tủ lạnh FEFO – đơn hàng – thu tiền – lãi lỗ tách chi nhánh cho 5 founder chia lợi nhuận. Vận hành trên iOS/laptop (4G/5G, không máy in), VPS Oracle miễn phí (1 người vận hành, gián đoạn ≤ 15–30p), tuân thủ NĐ 13/2023/NĐ-CP, hạn v1.0 ~1 tuần.

**Phân quyền 2 trục:** `Chức vụ (Role)` × `Phạm vi chi nhánh` (multi-role, kiểm tra máy chủ `AUTH-002`; actor phụ Bản sau: *Hệ thống Thời gian*; Không làm: *Đơn vị vận chuyển ngoài*):

| Vai trò (Actor) | Phạm vi chi nhánh | Nhiệm vụ cốt lõi |
|---|---|---|
| **Chủ shop (Admin)** *(5 founder)* | Toàn hệ thống (gộp + tách) | Toàn quyền SP/giá/combo, phân quyền, duyệt ngoại lệ, xem lãi lỗ & nhật ký nhạy cảm. |
| **Sale & CSKH** | Chi nhánh gán / Toàn hệ thống | Tạo/sửa/hủy đơn, quản lý gói tháng, nhắc mua lại; chỉ xem tồn khả dụng & giá bán. |
| **Vận hành chi nhánh (Bếp & Kho)** | Bắt buộc 1 chi nhánh | Nhập mẻ nấu, xem tủ lạnh FEFO, ghi hao hụt, nhận soạn đơn, lập phiếu chi; ẩn SĐT/địa chỉ đầy đủ khách. |
| **Giao hàng (Shipper nội bộ)** | Đơn được giao tại chi nhánh | Giao xe máy (cập nhật 4G/5G trên iOS), cập nhật trạng thái giao, xác nhận thu tiền mặt/CK nộp quỹ. |
| **Kế toán** | Bắt buộc 1 chi nhánh | Đối soát doanh thu/quỹ/hao hụt và 6 màn hình đối soát đúng chi nhánh được gán, duyệt chi phí vận hành và xem/ghi chi phí Marketing đơn chi nhánh, xem/xuất lãi lỗ đúng chi nhánh (chặn khối `Tổng hợp`, chỉ `Admin` xem tổng thể). |

## 2. Ba điểm đau cốt lõi (kèm số liệu thực tế)

1. **Mất thời gian, dữ liệu phân tán:** Riêng Sài Gòn nấu **3–4 mẻ/tuần** (**63–64 hộp/mẻ**, mua lắt nhắt Bách Hóa Xanh **250.000đ/mẻ**); đầu ngày dò đơn trên **2 nhóm** (Zalo, Telegram); hóa đơn nguyên liệu và lịch gói tháng **4 tuần** ghi giấy note tay (~**40 bản ghi cũ** cần nhập tay; *chưa đo số phút/ngày*).
2. **Hay sai / hay quên vận hành:** Tủ lạnh Sài Gòn nạp **189–256 hộp/tuần** chồng **2–3 ngày nấu trước**, hạn **9 ngày** nhưng không quản lý lô và chưa ghi nhận hộp quá hạn/tặng thử/người nhà ăn; lịch gói tháng **4 tuần** (dời tuần/thêm hộp) không có nhắc tự động; nhắc mua lại chia **3 mốc** (**4–5 / 7 / 2–3 ngày**) rải rác ở **5 founder** dễ sót hoặc gọi trùng.
3. **Mù lãi lỗ & thất thoát tiền thật:** Nguyên liệu Sài Gòn tốn **750.000–1.000.000đ/tuần** (rút thẳng từ tiền bán/quỹ chi nhánh) nhưng **chưa từng** gom sổ cuối tuần/tháng để chia lợi nhuận; hộp tặng combo (**4.500đ/hộp** giá vốn: combo 10 tặng 1 = **4.500đ**, combo 20 tặng 3 = **13.500đ**), hao hụt (**4.500đ/hộp**), xăng ship, điện tủ lạnh và chi phí marketing chưa được hạch toán.

## 3. Phạm vi BẢN ĐẦU v1.0 & Nhóm đẩy sang `danh-sach-no.md`

**BẢN ĐẦU v1.0 (Must — 8 UC / 10 màn hình `SCR-01`..`SCR-10`, 4 đợt phụ thuộc cứng;** *seed 5 founder + 2 chi nhánh SG/BL, giao nội bộ/ghé lấy/bán tại quầy, ghi log nền `UC-34`, **Thẻ tích điểm + POS gọn `SCR-10` tích hợp trong Đợt 3** — không thêm UC* **):**

| Đợt | Thứ tự Use Case | Nội dung khép vòng & Màn hình |
|---|---|---|
| **Đợt 1 — Nền tảng** | `UC-01` → `UC-02` | Đăng nhập phân quyền 2 trục (`SCR-01`) → Danh mục SP (hạn 9 ngày, bán 9.000đ, vốn 4.500đ) & combo 5/10/20 (`SCR-02`). |
| **Đợt 2 — Bếp & Tủ lạnh** | `UC-04` → `UC-06` | Nhập mẻ nấu kèm chi phí nguyên liệu, tạo lô +9 ngày (`SCR-03`) → Xem tồn tủ lạnh FEFO, loại lô quá hạn (`SCR-04`). |
| **Đợt 3 — Đơn & Giao thu** | `UC-09` → `UC-14` → `UC-16` | Tạo/sửa/hủy đơn tự cộng hộp tặng, freeship đơn đầu (`SCR-05..07`) → Soạn chống trùng, xuất FEFO → Thu tiền (`SCR-07..08`). Kiêm **Thẻ tích điểm**: tra cứu SĐT hiện lịch sử mua & tiến độ `x/5 lần`, khách đang `4/5` mua ≥ 5 hũ trả tiền thì **tự động** tặng **2 hũ** (đơn thứ 5, thẻ về `0/5` khi thu tiền), cộng `+1` lần khi thu tiền đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền. Thêm **`SCR-10` Bán tại quầy (POS gọn)** cho khách đứng mua trực tiếp: chọn món 1 chạm + tra cứu SĐT hoặc *khách vãng lai không SĐT* + **auto tặng 2 hũ ở đơn thứ 5** + `Tiền mặt`/`Chuyển khoản` + 1 nút `Thu tiền & Xuất tủ ngay` (**chưa in bill nhiệt, chưa quản lý két ca**). |
| **Đợt 4 — Báo cáo** | `UC-32` | Báo cáo lãi lỗ tách riêng Sài Gòn / Bảo Lộc / Tổng cho 5 founder đối chiếu chia lợi nhuận (`SCR-09`). |

### Đợt nâng cấp v1.1 — Hao hụt, Sổ quỹ & Chi phí vận hành / Marketing (4 UC + cập nhật `UC-32` đóng `TD-002`)

> **Chốt ngày 2026-12-21:** Triển khai cuốn chiếu sau khi `v1.0.0` ổn định trên Production; thêm 4 màn hình `SCR-11`..`SCR-14`; sau cùng cập nhật công thức `UC-32` (`SCR-09`) để bỏ giá trị mặc định `0` và đóng `TD-002`. **Quyết định `OQ-002`:** giữ nguyên quyền nhập `UC-30` mặc định chỉ cho `Admin` và `Kế toán` ở v1.1 (chưa tách vai trò phụ Marketing ngoài; mở lại khi có nhân sự thật).

| Đợt | Thứ tự Use Case | Nội dung khép vòng & Màn hình |
|---|---|---|
| **v1.1 — Bước 1** | `UC-07` | Ghi nhận hao hụt / xuất không thu tiền theo lô (`SCR-11` `/hao-hut`), trừ tồn lô + ghi nhật ký thao tác nhạy cảm. |
| **v1.1 — Bước 2** | `UC-31` | Sổ quỹ thu chi chi nhánh (tách Tiền mặt / Chuyển khoản), gom dòng tiền tự động và nộp tiền thu hộ của Shipper (`SCR-12` `/quy-chi-nhanh`); nâng cấp Mức 2 (2026-12-29): `Admin` nhập nhiều lần số dư đầu kỳ / bù trừ `OPENING_BALANCE` (`IN`/`OUT`, bắt buộc lý do, chặn sửa tay `E7`, không tính vào `UC-32`, Migration `012`). |
| **v1.1 — Bước 3** | `UC-29` | Lập phiếu chi vận hành chi nhánh (`Vận hành`), duyệt/từ chối (`Kế toán`/`Admin`), trừ quỹ khi duyệt (`SCR-13` `/chi-phi`). |
| **v1.1 — Bước 4** | `UC-30` | Ghi nhận & phân bổ chi phí marketing theo chi nhánh (`Admin`/`Kế toán`, `SCR-14` `/chi-phi-marketing`). |
| **v1.1 — Đóng nợ** | `UC-32` | Cập nhật công thức lãi lỗ (`SCR-09`) gồm hao hụt + vận hành + marketing thực tế, đóng `TD-002`. |

### Đợt nâng cấp v1.2 — Chăm sóc khách hàng (`UC-25` → `UC-26`, màn hình `SCR-15`)

> **Chốt ngày 2026-12-21:** Triển khai cuốn chiếu sau khi hoàn tất đợt dọn nợ kỹ thuật (`PR #34`); thêm màn hình `SCR-15` `/cham-soc-khach-hang` cho `Sale & CSKH` phụ trách và `Admin` toàn quyền.

| Đợt | Thứ tự Use Case | Nội dung khép vòng & Màn hình |
|---|---|---|
| **v1.2 — Bước 1** | `UC-25` | Tự động lên lịch nhắc gọi khách mua lại theo 5 mốc số hộp trả tiền khi đơn hoàn tất, tự đóng nhắc cũ khi khách mua đơn mới, bỏ qua khách gói tháng hoặc `Tạm dừng nhắc` (`SCR-15` `/cham-soc-khach-hang`). |
| **v1.2 — Bước 2** | `UC-26` | Cập nhật kết quả chăm sóc khách hàng sau khi gọi, đóng nhắc việc và ghi lịch sử chăm sóc (`SCR-15`). |

### Đợt nâng cấp v1.3 — Quản lý khách hàng (`UC-35` → `UC-36`, màn hình `SCR-16`)

> **Chốt ngày 2026-12-22:** Phân loại **Mức 3 (Phân hệ mới lớn)**; triển khai sau khi `v1.2` (PR `#36`) merge vào `main`. Giữ nguyên ngoại lệ NĐ 13/2023 cho tra cứu nhanh `GET /api/customers?q=...` của `UC-09`, tách danh bạ quản trị sang `GET /api/customers/directory` và thêm màn hình `SCR-16` (`/khach-hang`, `/khach-hang/[id]`).

| Đợt | Thứ tự Use Case | Nội dung khép vòng & Màn hình |
|---|---|---|
| **v1.3 — Bước 1** | `UC-35` | Quản lý hồ sơ & danh sách khách hàng: tạo/cập nhật hồ sơ khách sẵn có (chi nhánh chính, nguồn khách, nhãn, ghi chú hồ sơ, cờ đã từng mua giao hàng, khởi tạo thẻ tích điểm `0..4` cho `Admin`, ngày hẹn gọi đầu tiên), quản lý danh mục nhãn khách hàng dùng chung (`customer_tags`: chỉ `Admin` tạo/sửa tên/bật-tắt `Ngưng dùng`, `SALE_CSKH` được xem và chọn nhãn `Đang dùng`, tối đa 5 nhãn/khách — cập nhật 2026-12-29, Mức 2), xem danh sách phân trang kèm 4 chỉ số đơn hàng động và Hồ sơ khách 360° (`SCR-16` `/khach-hang`, `/khach-hang/[id]`). |
| **v1.3 — Bước 2** | `UC-36` | Nhập danh sách khách hàng sẵn có bằng CSV/Excel (xem trước, kiểm lỗi từng dòng, chọn `SKIP`/`FILL_EMPTY` khi trùng SĐT) và Ẩn danh khách Cách A theo NĐ 13/2023/NĐ-CP (riêng `Admin`, bắt buộc lý do, ghi `audit_logs`, giữ nguyên đơn hàng & số tiền báo cáo `UC-32`). |

### Đợt nâng cấp v1.4 — Nhập tay đơn hàng lịch sử (`UC-37`, màn hình `SCR-17`)

> **Chốt ngày 2026-12-22:** Phân loại **Mức 3 (mở rộng xuyên phân hệ)**; triển khai nhập tay đơn hàng lịch sử đã bán trước đó trên Notion (~2 tuần gần đây, Production chưa có dữ liệu) để lưu vết tra cứu cho từng khách, cộng doanh thu & giá vốn vào báo cáo lãi lỗ `UC-32` đúng ngày quá khứ, và cộng điểm thẻ tích điểm có kiểm soát (`apply_loyalty`) để tránh trùng `OPENING_BALANCE`. Không đụng tồn kho FEFO và không ghi sổ quỹ `UC-31`.

| Đợt | Thứ tự Use Case | Nội dung khép vòng & Màn hình |
|---|---|---|
| **v1.4 — Bước 1** | `UC-37` | Nhập tay đơn hàng lịch sử (`SCR-17` `/don-hang/lich-su/tao` + nút `+ Nhập đơn lịch sử` trên `SCR-05`/`SCR-16`, riêng `Admin`): tạo đơn `COMPLETED`/`PAID` tại ngày quá khứ, lưu `orders.is_historical = true` và `orders.historical_cogs_vnd` (mặc định theo giá vốn tham chiếu, cho phép sửa tay) để `UC-32` cộng đúng kỳ quá khứ; tự tạo khách mới nếu SĐT chưa có (`has_prior_delivery_history` theo phương thức giao); hỗ trợ `apply_loyalty` (`EARN`/`REDEEM`) nhưng chặn `409 BIZ-020` nếu khách đã có `OPENING_BALANCE`; không trừ kho FEFO, không ghi `cashbook_entries`, không tự sinh `care_reminders` quá hạn; cho hủy đơn lịch sử kèm lý do để nhập lại.

### Đợt nâng cấp v1.5 — Quản trị tài khoản nhân sự (`UC-33`, màn hình `SCR-18`)

> **Chốt ngày 2026-12-23:** Triển khai riêng `UC-33` sau khi `v1.4.1` ổn định trên Production; thêm màn hình `SCR-18` `/tai-khoan` chỉ dành cho `Chủ shop (Admin)`. Chưa làm `UC-03` và chưa làm màn hình xem nhật ký `UC-34` (vẫn ghi log nền `audit_logs`).

| Đợt | Thứ tự Use Case | Nội dung khép vòng & Màn hình |
|---|---|---|
| **v1.5 — Bước 1** | `UC-33` | Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ (`SCR-18` `/tai-khoan`, riêng `Admin`): tạo/cập nhật/khóa-mở khóa tài khoản nhân sự, đặt lại mật khẩu, thu hồi phiên `user_sessions`, gán nhiều chức vụ kèm phạm vi chi nhánh (`GLOBAL` hoặc `BRANCH`, bắt buộc đúng 1 chi nhánh cho `Vận hành chi nhánh`), chặn gỡ/khóa `Admin` cuối cùng (`BIZ-022`), ghi log nền `audit_logs` cho mọi thay đổi quyền (`UC-34`). |

### Đợt nâng cấp v1.6 — Thu hẹp phân hệ tài chính & đối soát theo chi nhánh (2026-12-23)

> **Chốt ngày 2026-12-23:** Phân loại **Mức 3 (Thay đổi lớn / Xuyên phân hệ)**; thu hẹp phân hệ tài chính (`UC-32`, `UC-31`, `UC-29`, `UC-30`) và các màn hình đối soát (`SCR-03`, `SCR-04`, `SCR-05`, `SCR-07`, `SCR-08`, `SCR-11`, `GET /api/branches`) phân quyền theo đúng 1 chi nhánh được gán cho `Kế toán (ACCOUNTANT)` (`1B`, `4A`). Chỉ duy nhất `Chủ shop (Admin)` xem số liệu tổng thể nhiều chi nhánh và khối `Tổng hợp` (`2A`); `Kế toán` xem/ghi chi phí Marketing đơn chi nhánh (phân bổ đa chi nhánh giao riêng `Admin`, không lộ `total_amount_vnd` gốc — `3A`); vẫn chỉ xem danh mục SP `UC-02` (`5A`); Migration `009` chuyển các dòng `ACCOUNTANT / GLOBAL` cũ sang `BRANCH / SG` (`6A`).

| Đợt | Thứ tự | Nội dung khép vòng & Màn hình |
|---|---|---|
| **v1.6 — Thu hẹp tài chính** | `UC-01`, `UC-32`, `UC-31`, `UC-29`, `UC-30`, `UC-33` + đối soát `UC-04/06/07/09/14` | Đổi quy tắc phạm vi `ACCOUNTANT` sang bắt buộc 1 chi nhánh (radio 1 chi nhánh trên `SCR-18`, Migration `009` + cập nhật seed); ẩn khối/cột `Tổng hợp` và lọc đúng 1 chi nhánh trên `SCR-09` cùng file xuất CSV/PDF; thu hẹp `SCR-12`, `SCR-13`, `SCR-14` và 6 màn hình đối soát theo chi nhánh; chặn vượt phạm vi bằng `403 AUTH-002` + `audit_logs.AUTH_DENIED`. |

### Đợt nâng cấp v1.7 — Kho nguyên liệu & Định mức công thức theo chi nhánh (2026-12-24)

> **Chốt ngày 2026-12-24:** Phân loại **Mức 3 (Thêm phân hệ / Thay đổi lớn xuyên phân hệ)** với bộ 8 quyết định `1B–8A`: xuất nguyên liệu FIFO theo từng lô nhập (`1B`), vẫn quản lý tồn gia vị nhỏ + kiểm kê điều chỉnh có lý do (`2A`), ghi sổ quỹ `UC-31` 1 lần lúc nhập kho (`INGREDIENT_RECEIPT`) và không kiểm số dư quỹ `E4` khi mẻ nấu dùng kho (`INGREDIENT_STOCK`) để không trùng chi phí với `UC-32` (`3A`), phân quyền nhập kho theo chi nhánh (`4A`), sửa trực tiếp định mức kèm snapshot mẻ (`5A`), nhân tỷ lệ số hộp thực tế so với chuẩn 63 hũ (`6A`), chặn mẻ khi thiếu tồn nguyên liệu (`7A`), không quản lý hạn dùng nguyên liệu (`8A`). Thêm 2 Use Case `UC-38` (`SCR-19` `/kho-nguyen-lieu`), `UC-39` (`SCR-20` `/dinh-muc-cong-thuc`), cập nhật `UC-04` (`SCR-03`), `UC-31`, `UC-32` và Migration `010`.

| Đợt | Thứ tự | Nội dung khép vòng & Màn hình |
|---|---|---|
| **v1.7 — Bước 1** | `UC-38` | Nhập kho & tồn kho nguyên liệu theo chi nhánh (`SCR-19` `/kho-nguyen-lieu`): danh mục nguyên liệu, phiếu nhập = lô FIFO, tồn theo `(chi nhánh, nguyên liệu)`, kiểm kê điều chỉnh có lý do, ghi `cashbook_entries` `INGREDIENT_RECEIPT` một lần khi nhập từ `BRANCH_FUND`. |
| **v1.7 — Bước 2** | `UC-39` | Định mức công thức theo chi nhánh (`SCR-20` `/dinh-muc-cong-thuc`, chỉ `ADMIN` sửa): chuẩn 63 hũ và dòng nguyên liệu; seed sẵn Sài Gòn / Sữa chua nếp cẩm gồm 63 hũ đựng, 2 hộp sữa tươi, 2 hộp sữa đặc, 0,5 kg nếp cẩm, 0,8 kg đường, 0,02 kg muối. |
| **v1.7 — Bước 3** | `UC-04` (mở rộng) | Tại `SCR-03`: chọn `Nhập tay (MANUAL)` hoặc `Theo định mức kho (RECIPE)`; nhân tỷ lệ số hộp thực tế, kiểm đủ tồn từng nguyên liệu (`BIZ-024`), trừ FIFO trong 1 transaction `FOR UPDATE`, ghi snapshot `production_batch_ingredients`, tính `ingredient_cost_vnd` / `unit_actual_cost_vnd`; **không kiểm số dư quỹ `E4`** và **không ghi lại `cashbook_entries`** khi dùng `INGREDIENT_STOCK`. |

**Nhóm đẩy sang [danh-sach-no.md](usecase/danh-sach-no.md) (10 Use Case còn lại ngoài v1.0, v1.1, v1.2, v1.3, v1.4, v1.5, v1.6 & v1.7):**
- **BẢN SAU — Should còn lại (4 UC, ưu tiên 1–4):** cụm Gói tháng 4 tuần (`UC-19`, `UC-21`, `UC-22`, `UC-24`).
- **BẢN SAU — Could (5 UC, ưu tiên 7–11):** Cảnh báo hạn tự động (`UC-08`), bảo lưu gói (`UC-23`), giảm giá người quen (`UC-12`), xem nhật ký nhạy cảm (`UC-34`), bật/tắt chi nhánh (`UC-03`).
- **KHÔNG LÀM — Won't (1 UC, ưu tiên 13):** `UC-18` (Đơn vị vận chuyển ngoài — mở lại khi chốt đối tác thứ 3 hoặc có COD).

> **Bổ sung ngoài Use Case nội bộ (2026-12-26) — Landing Page công khai Hướng 1 (`nhungcogai.com`):** triển khai trang giới thiệu & bán hàng công khai 9 phần theo Next.js App Router SSR/ISR (`PUB-01`) cho khách B2C chốt đơn trực tiếp qua Zalo `0911 682 786` / Hotline (không gọi API backend, không sửa DB). Luồng B2C tự đặt hàng trực tuyến vào hệ thống nội bộ (`app.nhungcogai.com`) vẫn thuộc pha sau.
> **Nâng cấp Mức 2 `PUB-01` (2026-12-29) — Thông báo đơn mới qua Telegram Bot:** khi khách bấm đặt hàng trên Landing Page, form gửi về Route Handler nội bộ phía server Next.js (`src/web`) để bắn thông báo đơn mới qua Telegram Bot vào **Telegram group đang làm việc** của shop (vẫn **chưa** ghi vào DB `orders` của `app.nhungcogai.com` và **không** sửa `src/api/`), đồng thời giữ khung dự phòng Zalo `0911 682 786` / Hotline khi mạng Telegram trục trặc. Nhân sự thấy tin trên nhóm Telegram **phải nhập tay đơn ngay sang `SCR-05` / `UC-09`** để giữ một nguồn sự thật duy nhất (tránh soạn trùng đơn và đảm bảo trừ tồn kho FEFO chính xác).

## 4. Luồng vận hành tổng thể của BẢN ĐẦU (End-to-End)

1. **Khởi động & Cấu hình (`UC-01` → `UC-02` · `SCR-01..02`):** Founder đăng nhập tài khoản seed (Admin + vai trò kiêm nhiệm Sài Gòn); xác nhận danh mục SP, giá bán/vốn và quy tắc hộp tặng combo.
2. **Nấu mẻ & Nhập tủ lạnh (`UC-04` → `UC-06` · `SCR-03..04`):** Bếp Sài Gòn nhập mẻ nấu (số hộp, chi phí nguyên liệu) → hệ thống tạo lô hạn +9 ngày, tính giá vốn thực tế và hiển thị tồn tủ lạnh FEFO (tự loại lô quá hạn khỏi tồn khả dụng).
3. **Lên đơn (`UC-09` · `SCR-05..06`):** Sale/Founder tạo đơn tại chi nhánh đang hoạt động → tự tra cứu SĐT (khách mới tạo hồ sơ tích điểm, khách cũ xem lịch sử mua & tiến độ thẻ) → tự cộng hộp tặng combo và **tự bật 2 hũ tặng Thẻ tích điểm khi khách đang `4/5` lần và đơn có ≥ 5 hũ trả tiền** (đơn thứ 5 — lúc lưu đơn thẻ vẫn `4/5`), gắn freeship đơn đầu, kiểm tra tồn khả dụng đúng chi nhánh (đủ → `Chờ soạn`; thiếu → hẹn `Chờ mẻ mới`, không chuyển liên chi nhánh).
4. **Soạn, Giao & Thu tiền (`UC-14` → `UC-16` · `SCR-07..08`):** Bếp nhận soạn (chống soạn trùng), tự trừ kho FEFO gồm cả hộp tặng combo và hộp tặng tích điểm để lưu vết giá vốn → giao xe máy nội bộ hoặc khách ghé lấy → xác nhận thực thu tiền mặt/CK chốt đơn `Hoàn tất` và **chốt lần tích** — đây là thời điểm duy nhất số dư thẻ đổi: đơn thường có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền → `+1` lần (tối đa `4/5`); **đơn thứ 5** → cặp `EARN (+1)` + `REDEEM (-5)` để thẻ về `0/5`.
   > **Nhánh bán trực tiếp tại quầy (`SCR-10`):** khách đứng mua ngay không đi qua chuỗi trên — người đứng quầy bấm **1 nút `Thu tiền & Xuất tủ ngay`** để hệ thống chạy trọn gói trong 1 giao dịch: tạo đơn `SELF_PICKUP` → trừ kho FEFO (gồm hộp tặng) → chốt `Đã thanh toán` & `Hoàn tất` → chốt lần tích nếu có SĐT và ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền (đơn thường `+1` lần; đơn thứ 5 ghi `+1`/`-5` để thẻ về `0/5`, kèm 2 hũ tặng trong đơn). Khách **vãng lai không SĐT** vẫn bán được (`customer_id = NULL`) — không tích điểm, không ảnh hưởng `Freeship đơn đầu`.
   > **`Freeship đơn đầu`:** chỉ xét đơn `Hoàn tất` **giao tận nơi** (`INTERNAL_BIKE`); khách từng mua tại quầy/ghé lấy, hôm nay đặt ship lần đầu **vẫn được freeship**.
5. **Chốt lãi lỗ (`UC-32` · `SCR-09`):** `Admin` mở báo cáo đủ `Sài Gòn / Bảo Lộc / Tổng hợp`; `Kế toán` chỉ xem/xuất đúng 1 chi nhánh được gán (chặn khối `Tổng hợp`) tính `Doanh thu thực thu (UC-16) − Giá vốn & nguyên liệu (UC-04, UC-09, UC-14)` **gồm cả giá vốn hộp tặng combo và hộp tặng Thẻ tích điểm** (kèm cảnh báo chi phí Bản sau đang bằng `0`) để 5 founder chia lợi nhuận.

## 5. Bản đồ liên kết tài liệu dự án

| Tài liệu | Vai trò & Trạng thái |
|---|---|
| [yeu-cau.md](yeu-cau.md) | Yêu cầu phi chức năng (6 hạng mục: tải ~100 user, iOS/laptop, ~40 bản ghi cũ, NĐ 13/2023, VPS Oracle 0đ, hạn v1.0 ~1 tuần) |
| [man-hinh.md](man-hinh.md) | Đặc tả 20 màn hình (`SCR-01`..`SCR-10` cho v1.0 + `SCR-11`..`SCR-14` cho v1.1 + `SCR-15` cho v1.2 + `SCR-16` cho v1.3 + `SCR-17` cho v1.4 + `SCR-18` cho v1.5 + `SCR-19`..`SCR-20` cho v1.7), sơ đồ điều hướng, 4 UI states & wireframe (`wireframe/index.html`) |
| [kien-truc.md](kien-truc.md) · [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) | Kiến trúc hệ thống & ADR 001 (`Accepted`: Mức 3 — Next.js 15 + Express + PostgreSQL 16, `linux/arm64`) |
| [database/so-do.md](database/so-do.md) · [phan-quyen.md](phan-quyen.md) | Sơ đồ CSDL PostgreSQL (FEFO, tiền `INTEGER` VND) & Đặc tả ma trận phân quyền 2 trục `AUTH-002` |
| [api.md](api.md) | Đặc tả hợp đồng REST API thuần JSON giữa `src/web` và `src/api` |
| [quy-uoc-giao-dien.md](quy-uoc-giao-dien.md) · [bang-ma-loi.md](bang-ma-loi.md) | Quy ước giao diện (UI/UX mobile-first) & Bảng mã lỗi nghiệp vụ/hệ thống chuẩn |
