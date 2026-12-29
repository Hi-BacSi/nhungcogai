# Hồ sơ nghiệp vụ: Những Cô Gái

> **Nguồn duy nhất:** [bien-ban-phong-van.md](bien-ban-phong-van.md) — Buổi #01, Buổi #02,
> phần "Chi tiết đã chốt sau buổi #02", phần "Bổ sung số liệu sau hồ sơ nghiệp vụ",
> phần "Điều chỉnh mô hình phân quyền theo chức vụ — 2026-12-12" và phần
> **"Bổ sung nghiệp vụ Thẻ tích điểm — 2026-12-14"** (phần phân quyền **thay thế** quy tắc
> phân quyền cũ của Buổi #02 Câu 5; các nội dung khác giữ nguyên).
> Mọi ý trong hồ sơ này đều kèm câu trích dẫn nguyên văn để đối chiếu. Chỗ nào biên bản
> không có con số, ghi rõ `[Chưa có số liệu - cần hỏi thêm]` — **không tự suy diễn**.

---

## 1. Ai dùng? (Danh sách vai trò & công việc hằng ngày)

### 1.0 Mô hình phân quyền theo chức vụ (đã chốt — 2026-12-12)

**Nguyên tắc:** bỏ kiểu *phân quyền chéo giữa 5 founder* (mỗi người chỉ thấy phần của
mình; chỉ 2 bạn marketing được xem lợi nhuận tổng). Thay vào đó:

- **Cả 5 founder đều có quyền ngang nhau**, cùng chức vụ **Chủ shop (Admin)** — xem dữ
  liệu mọi chi nhánh (gộp + tách riêng) và xem báo cáo lãi lỗ để chia lợi nhuận.
- Quyền hạn phân cấp theo **chức vụ** (sale & CSKH, vận hành, giao hàng, kế toán): tuyển
  thêm người chỉ cần gán chức vụ, không phải tạo thêm tài khoản founder.
- Phân quyền chạy trên **2 trục độc lập**:

  | Trục | Quyết định điều gì | Giá trị |
  |---|---|---|
  | **Chức vụ (Role)** | Được thao tác những nghiệp vụ nào | 5 chức vụ cốt lõi bên dưới |
  | **Phạm vi chi nhánh (Branch Scope)** | Được xem dữ liệu chi nhánh nào | `Toàn hệ thống` hoặc `Chỉ chi nhánh được gán` (Sài Gòn / Bảo Lộc) |

- **Kiêm nhiệm nhiều chức vụ (multi-role):** 1 tài khoản gán được nhiều chức vụ — khớp
  thực tế hiện tại (2 bạn Sài Gòn vừa nấu vừa đi ship; founder marketing cũng kiêm vận
  hành Sài Gòn).
- **Nhật ký thao tác (Audit Log):** vì cả 5 founder ngang quyền Admin, mọi thao tác nhạy
  cảm (sửa giá vốn, giảm giá cho bạn, hủy đơn đã thu tiền, sửa số liệu quỹ/hao hụt) phải
  tự động ghi *ai làm — khi nào — từ gì sang gì*.

**5 chức vụ cốt lõi:**

| # | Chức vụ | Phạm vi chi nhánh | Nhiệm vụ chính |
|---|---|---|---|
| 1 | **Chủ shop (Admin)** — cả 5 founder | Toàn hệ thống (gộp + tách từng chi nhánh) | Toàn quyền: cấu hình sản phẩm, bảng giá, giá vốn (khi chuyển mua sỉ), quy tắc combo/hộp tặng; quản lý chi nhánh & phân quyền nhân sự; duyệt giảm giá ngoại lệ cho bạn của founder; xem toàn bộ lãi lỗ để chia lợi nhuận. |
| 2 | **Sale & CSKH** | Theo chi nhánh được gán (hoặc toàn hệ thống nếu trực Zalo/Page chung) | Lên đơn combo 5/10/20 (freeship đơn đầu); quản lý gói tháng 4 tuần (dời tuần, thêm hộp, bảo lưu); nhắc mua lại theo 3 mốc (4–5 ngày / 7 ngày / 2–3 ngày); ghi nhận phản hồi `chua quá` / `ngọt quá`; nhắc gia hạn trước tuần thứ 4. Chỉ **xem** tồn kho khả dụng để biết có đủ hàng hẹn giao. |
| 3 | **Vận hành chi nhánh (Bếp & Kho)** | **Bắt buộc 1 chi nhánh** (SG chỉ thấy SG, BL chỉ thấy BL) | Nhập mẻ nấu mới (số hộp, hạn 9 ngày); ghi nhận xuất hao hụt (quá hạn 9 ngày, tặng thử, nội bộ ăn); nhận soạn đơn (chống soạn trùng); báo sẵn sàng giao / khách tự ghé lấy; lập phiếu chi mua nguyên liệu (Bách Hóa Xanh) từ quỹ chi nhánh. |
| 4 | **Giao hàng (Shipper nội bộ)** | Chỉ các đơn được phân công tại chi nhánh | Xem thông tin giao nhận (tên, SĐT, địa chỉ, giờ giao, ghi chú, số tiền cần thu gồm cả tiền lẻ thêm hộp gói tháng); cập nhật trạng thái giao; xác nhận đã thu tiền mặt/chuyển khoản để nộp quỹ. |
| 5 | **Kế toán** | **Bắt buộc 1 chi nhánh** *(chốt 2026-12-23 — `1B`)* | Đối soát doanh thu (tiền mặt/CK, tiền thu trước gói tháng); duyệt & phân bổ chi phí (nguyên liệu, xăng ship, điện tủ lạnh, chi phí marketing phân bổ theo chi nhánh — phân bổ đa chi nhánh giao riêng `Admin`); đối chiếu hao hụt & hộp tặng theo giá vốn; xem và xuất báo cáo lãi lỗ **đúng 1 chi nhánh được gán** (chặn khối `Tổng hợp` ở `UC-32`, chỉ `Admin` xem tổng thể nhiều chi nhánh); giữ chỉ xem danh mục SP `UC-02`. |

> **Nếu sau này thuê nhân sự Marketing ngoài nhóm founder:** bổ sung vai trò phụ — chỉ
> được nhập chi phí marketing theo chi nhánh và xem chỉ số đơn hàng/khách mới, **không**
> xem lãi lỗ tổng.

### 1.1 Ma trận phân quyền đề xuất (đã chốt)

*Ký hiệu: **Toàn quyền** (Xem/Thêm/Sửa/Xóa) · **Thao tác** (Xem/Thêm/Cập nhật trong
phạm vi việc) · **Chỉ xem** · **—** (Không truy cập)*

| Phân hệ nghiệp vụ | Chủ shop (Admin) | Sale & CSKH | Vận hành (Bếp/Kho) | Giao hàng | Kế toán |
|---|:---:|:---:|:---:|:---:|:---:|
| **Đơn hàng** (tạo, sửa, hủy) | Toàn quyền | Thao tác | Chỉ xem + Nhận soạn | Chỉ xem đơn được giao | Chỉ xem |
| **Giảm giá ngoại lệ** *(bạn của founder)* | Được phép | — *(hoặc giới hạn trần)* | — | — | Chỉ xem |
| **Gói tháng 4 tuần** *(dời tuần, thêm hộp, bảo lưu)* | Toàn quyền | Thao tác | Chỉ xem lịch giao | Chỉ xem phần thu lẻ | Chỉ xem / Đối soát |
| **Khách hàng & Lịch nhắc mua lại** | Toàn quyền | Toàn quyền | — | Chỉ xem thông tin giao | — |
| **Tồn kho tủ lạnh, Mẻ nấu & Hao hụt** | Toàn quyền | Chỉ xem số lượng | Thao tác *(1 chi nhánh)* | — | Chỉ xem / Đối soát *(1 chi nhánh)* |
| **Giao nhận & Mã vận đơn** | Toàn quyền | Thao tác *(tạo vận đơn)* | Thao tác *(bàn giao)* | Thao tác *(cập nhật giao/thu)* | Chỉ xem *(phí ship, 1 chi nhánh)* |
| **Quỹ chi nhánh & Phiếu chi** *(nguyên liệu, xăng, điện, MKT)* | Toàn quyền | — | Tạo phiếu chi *(1 chi nhánh)* | Nộp tiền thu hộ | Duyệt / Đối soát *(1 chi nhánh)* |
| **Báo cáo doanh thu & Lãi lỗ** *(SG / BL / Tổng)* | Toàn quyền | — | — | — | Chỉ xem & Xuất *(1 chi nhánh, không có Tổng hợp)* |
| **Sản phẩm, Bảng giá, Giá vốn & Combo** | Toàn quyền | Chỉ xem giá bán | — | — | Chỉ xem *(gồm giá vốn)* |
| **Quản lý chi nhánh & Tài khoản/Phân quyền** | Toàn quyền | — | — | — | — |

> Ma trận phân quyền **chi tiết theo từng endpoint** (Bản đầu v1.0, gồm cả `SCR-10` Bán tại quầy — POS gọn)
> nằm ở [phan-quyen.md](../phan-quyen.md); bảng trên chỉ là bản tóm tắt theo phân hệ nghiệp vụ.

### 1.2 Phân công thực tế hiện tại trong nhóm 5 founder

> Đây là **công việc thật đang làm**, không phải quyền trên hệ thống: trên hệ thống cả
> 5 người đều được cấp chức vụ `Chủ shop (Admin)` ngang nhau.

- **Chủ dự án (thành viên team founder — 5 người; kiêm 2 vai: marketing + vận hành Sài
  Gòn):** Đầu ngày mở zalo nhóm, telegram nhóm xem trước có đơn nào nhắn vào; đơn mới
  được đăng vào nhóm để "mọi người trong team founder biết"; với khách là bạn của mình
  thì tự nhắn hoặc gọi, và "đôi lúc bạn của founder thì founder sẽ tự giảm 1 ít tiền";
  muốn biết riêng Sài Gòn lời bao nhiêu, Bảo Lộc lời bao nhiêu.
  *(Trích dẫn: "đầu ngày tôi mở zalo nhóm, telegram nhóm lên xem trước có đơn hàng nào nhắn vào đó hay không"; "đôi lúc bạn của founder thì founder sẽ tự giảm 1 ít tiền"; "muốn biết riêng Sài Gòn lời bao nhiêu, Bảo Lộc lời bao nhiêu"; "tôi thuộc nhóm 2 bạn marketing và vận hành Sài Gòn luôn")*

- **Founder vận hành chi nhánh Sài Gòn (2 người, ở chung 1 nhà — chi nhánh DUY NHẤT
  đang vận hành):** Xem đơn, nấu sữa chua nếp cẩm **3–4 mẻ/tuần**, đi mua nguyên vật
  liệu ở Bách Hóa Xanh, đi xe máy giao hàng, trực tiếp nhận tiền mặt và chuyển khoản
  của khách, rồi rút thẳng từ tiền bán hàng/quỹ riêng của chi nhánh để mua nguyên liệu
  mẻ mới.
  *(Trích dẫn: "Ở SG thì có 2 bạn đảm nhiệm nấu và xem đơn"; "Chi nhánh SG nấu 3-4 mẻ/ tuần"; "hiện tại cả 2 bạn đều ở chung 1 nhà nên sẽ biết sắp xếp để không soạn trùng"; "do 2 bạn ở SG chạy xe đi ship"; "tiền đó do 2 bạn ở SG nhận"; "các bạn rút thẳng từ tiền bán hàng / quỹ riêng của chi nhánh"; "chi nhánh nào chỉ thao tác/xem đơn và tủ lạnh của chi nhánh đó")*
  → *Theo mô hình chức vụ:* mỗi bạn giữ `Vận hành chi nhánh (Bếp & Kho)` +
  `Giao hàng` cho chi nhánh Sài Gòn, **cộng thêm** `Chủ shop (Admin)` vì đều là founder.
  Câu "chỉ thao tác/xem chi nhánh mình" nay là **phạm vi mặc định của chức vụ vận hành**,
  không còn là giới hạn áp lên quyền Admin của founder.

- **Founder vận hành chi nhánh Bảo Lộc (1 người — CHƯA KHAI TRƯƠNG):** Đã có người đảm
  nhiệm (xem đơn, nấu sữa chua nếp cẩm, mua nguyên vật liệu ở Bách Hóa Xanh, nhận tiền
  mặt và chuyển khoản, rút thẳng từ quỹ riêng của chi nhánh), nhưng **chi nhánh Bảo Lộc
  chưa khai trương**. Khi chạy sẽ **đi xe máy giao, có freeship đơn đầu**.
  *(Trích dẫn: "bảo lộc thì có 1 bạn đảm nhiệm nấu và xem đơn"; "ở Bảo Lộc thì do 1 bạn đi mua ở bách hóa xanh"; "ở Bảo Lộc thì do 1 đi mua hàng lúc nãy nhận luôn"; "còn bảo lộc thì chưa khai trương"; "đi xe máy giao, có freeship đơn đầu")*

- **Founder phụ trách Marketing (2 người — trước đây là nhóm DUY NHẤT được xem báo cáo
  lợi nhuận tổng):** Lo chuyện marketing; chi phí marketing (chạy quảng cáo, in tem nhãn,
  làm bao bì, chụp ảnh sản phẩm…) có phát sinh và được nhập trực tiếp vào từng chi nhánh.
  *(Trích dẫn: "Trong team founder có 5 người, còn lại 2 bạn thì lo chuyện marketing"; "có phát sinh"; "phân bổ vào từng chi nhánh"; "ưu tiên 2 bạn founder đảm nhiệm marketing")*
  → ⚠️ **Đã thay đổi ngày 2026-12-12:** bỏ quy tắc "ngoài 2 bạn marketing không còn ai
  được xem báo cáo lợi nhuận tổng". Cả 5 founder đều là `Chủ shop (Admin)` và đều xem
  được báo cáo lợi nhuận tách riêng từng chi nhánh lẫn tổng. Khi tuyển nhân sự marketing
  ngoài, họ chỉ nhận vai trò phụ *nhập chi phí marketing theo chi nhánh*, không xem lãi lỗ tổng.
  *(Trích dẫn cũ giữ để đối chiếu: "ngoài 2 bạn marketing, ai được xem báo cáo lợi nhuận tổng: không còn ai" — **đã bị thay thế**)*

- **Bên vận chuyển ngoài (chưa dùng — dự kiến trong vài tháng tới):** Hiện giao hàng
  bằng xe máy của nhân viên hoặc khách tự ghé lấy; "trong vài tháng tới sẽ dùng những
  bên vận chuyển khác".
  *(Trích dẫn: "Nhưng trong vài tháng tới sẽ dùng những bên vận chuyển khác"; "đi xe máy giao, có freeship đơn đầu")*

---

## 2. Đang làm bằng gì? (Hiện trạng quy trình & giấy tờ/công cụ)

### Công cụ & giấy tờ đang dùng

- **Nhóm Zalo + nhóm Telegram của team founder:** vừa là nơi nhận đơn, vừa là nơi lưu
  đơn.
  *(Trích dẫn: "thông tin đơn hàng đó được đăng vào nhóm zalo, telegram để cho mọi người trong team founder biết và được lưu trên zalo,telegram đó luôn")*
- **Giấy note (viết tay):** ghi hóa đơn mua nguyên liệu; ghi lịch giao gói tháng; ghi
  chuyện dời tuần / thêm hộp.
  *(Trích dẫn: "hóa đơn mua nguyên liệu thì do các bạn đi mua rồi ghi lại trong giấy note"; "Mỗi tuần tới hẹn giao phải note bằng giấy lại chứ không ai nhắc cả")*
- **Không có** công cụ/sổ sách nào để tổng kết lãi lỗ.
  *(Trích dẫn: "cuối tuần hoặc cuối tháng, vẫn chưa gom số liệu để biết tháng đó lời hay lỗ")*

### Các trường dữ liệu có sẵn trên giấy tờ / tin nhắn

- Trên tin nhắn Zalo/Telegram: **tên, SĐT, địa chỉ, giờ giao, ghi chú…**, có phân biệt
  chi nhánh (Sài Gòn / Bảo Lộc) và mức combo 5 / 10 / 20 hộp.
  *(Trích dẫn: "khi đăng lên nhóm Zalo/Telegram hiện tên, SĐT, địa chỉ, giờ giao, ghi chú…"; "thông tin đơn hàng đó được đăng vào nhóm zalo, telegram"; "Tôi chỉ bán 5,10,20 hộp")*
- Trên giấy note: tiền mua nguyên vật liệu; lịch giao gói tháng; ngoại lệ dời tuần /
  thêm hộp.
  *(Trích dẫn: "đang ghi nhớ bằng note ra giấy thôi và chưa biết cách tính tiền bù trừ như thế nào")*
- **Chưa có (bất kỳ đâu):** số tiền thực thu theo từng đơn, số hộp còn trong tủ theo lô,
  tổng chi phí – lãi lỗ theo tuần/tháng.
  *(Trích dẫn: "cuối tuần hoặc cuối tháng, vẫn chưa gom số liệu để biết tháng đó lời hay lỗ")*

### Bảng giá & giá vốn đang áp dụng (chỉ có ở Sài Gòn)

| Hạng mục | Con số | Ghi chú |
|---|---|---|
| Giá vốn 1 hộp | **4.500 VND** | "do tôi chưa mua nguyên liệu được số lượng sỉ"; "Nếu sau này mua nguyên liệu được số lượng sỉ thì giá vốn sẽ thấp hơn" |
| Giá bán 1 hộp | **9.000 VND** | |
| Combo 5 hộp | **45.000 VND** | không tặng hộp |
| Combo 10 hộp | **90.000 VND** | tặng thêm **1** hộp |
| Combo 20 hộp | **180.000 VND** | tặng thêm **3** hộp |
| Chi phí nguyên liệu 1 mẻ | **250.000 VND** | mỗi mẻ ra **63–64 hộp** |
| Số mẻ/tuần (SG) | **3–4 mẻ** | Bảo Lộc "chưa khai trương" |

*(Trích dẫn: "giá vốn một hộp là 4500 VND, mỗi hộp giá bán 9000VND, combo 5 hộp giá bán 45000VND, combo 10 hộp giá bán 90000VND, combo 20 hộp giá bán 180000VND"; "Một mẻ 63–64 hộp tốn 250000VND"; "Chi nhánh SG nấu 3-4 mẻ/ tuần còn bảo lộc thì chưa khai trương"; "combo 5 thì không tặng, combo 10 tặng 1, combo 20 tặng 3")*

### Thẻ tích điểm giữ chân khách hàng (đã chốt — 2026-12-14)

> Bổ sung theo phần **"Bổ sung nghiệp vụ Thẻ tích điểm — 2026-12-14"** của
> [bien-ban-phong-van.md](bien-ban-phong-van.md). Áp dụng ngay trong **Bản đầu v1.0**.

| # | Luật | Giá trị đã chốt |
|---|---|---|
| 1 | Định danh khách | SĐT chuẩn hóa 10 số là khóa duy nhất của hồ sơ khách; SĐT mới → tạo hồ sơ kèm tên; SĐT cũ → hiện lịch sử mua hàng & số lần tích |
| 2 | Ngưỡng tính điểm | Tổng `paid_quantity` (hũ khách **trả tiền**) của *Sữa chua nếp cẩm* **≥ 5 hũ** → **1 lần tích**; hũ tặng combo không tính |
| 3 | Số lần tích mỗi đơn | Tối đa **1 lần/đơn** (đơn 10, 20 hũ vẫn 1 lần), **cộng dồn** với combo tặng hộp |
| 4 | Thời điểm cộng điểm | Chỉ cộng **khi thanh toán hoàn tất** đơn (`UC-16`); lập đơn chưa đổi số dư. Hủy đơn/giao thất bại **trước** thu tiền → thẻ không đổi; **sau** khi đã thu tiền → hoàn nguyên (`-1` lần) |
| 5 | Đổi thưởng (auto ở đơn thứ 5) | Khách đang **`4/5`** và đơn có **≥ 5 hũ trả tiền** → hệ thống **tự động** tặng **2 hũ** *Sữa chua nếp cẩm* kèm trong chính đơn thứ 5 (không tạo đơn 0đ), rồi **reset về `0/5`** khi thanh toán hoàn tất. Không cộng dồn thành `1/5`; số dư hồ sơ luôn trong `0..4`. Mỗi khách chỉ 1 đơn đang mở được gắn hộp tặng tích điểm |
| 6 | Hạn dùng & phạm vi | Điểm tích **không hết hạn**, **dùng chung toàn hệ thống** (Sài Gòn + Bảo Lộc); chỉ áp dụng *Sữa chua nếp cẩm*, sản phẩm mới về sau không tự áp dụng |
| 7 | Tồn kho & lãi lỗ | 2 hũ tặng trừ tồn **FEFO** (`UC-14`) và tính vào **giá vốn chi nhánh xuất hàng** (`UC-32`) giống hũ tặng combo (~4.500 VND/hộp) |
| 8 | Ghi sổ cái | Thanh toán hoàn tất đơn thường → 1 dòng `EARN (+1)`. Đơn thứ 5 → cặp `EARN (+1)` + `REDEEM (-5)` trong **cùng transaction**, chốt `loyalty_stamp_count = 0`. Hủy sau hoàn tất → `EARN_REVERT (-1)`; đơn thứ 5 → thêm `REDEEM_REVERT (+5)` để về `4` |

*(Trích dẫn: "nhân viên bán hàng sẽ xin hỏi số điện thoại của khách hàng để lưu thông tin tích điểm"; "nếu số điện thoại đó chưa mua bao giờ thì tạo hồ sơ khách hàng mới (kèm tên)"; "còn nếu số đó đã đăng ký trước đó rồi thì sẽ hiện cho nhân viên lịch sử mua hàng trước đó"; "từ 5 hũ trở lên và Tính theo hũ khách trả tiền"; "Mỗi đơn đạt ngưỡng chỉ tích tối đa 1 lần VÀ có cộng dồn với khuyến mãi Combo 10 tặng 1 / Combo 20 tặng 3"; "khi tích đủ 5 lần mua thì sẽ được tặng 2 hũ"; "Cộng khi thu tiền hoàn tất đơn; Nếu hủy đơn hoặc giao thất bại thì hệ thống tự trừ lại 1 lần tích"; "Tặng kèm vào đơn mua hàng"; "Thẻ tích điểm dùng chung toàn hệ thống"; "Điểm tích không hết hạn; Khi mở thêm sản phẩm mới thì chỉ tính riêng Sữa chua nếp cẩm"; "Hũ tặng tích điểm (~4.500đ giá vốn) vẫn trừ tồn FEFO và tính vào giá vốn của chi nhánh xuất hàng giống hũ tặng combo")*

### Bán hàng trực tiếp tại quầy — POS gọn `SCR-10` (đã chốt — 2026-12-14)

> Bổ sung theo phần **"Bổ sung nghiệp vụ Bán trực tiếp tại quầy (POS gọn `SCR-10`) — 2026-12-14"**
> của [bien-ban-phong-van.md](bien-ban-phong-van.md). Khách ghé trực tiếp quầy mua **thường xuyên**.

| # | Luật | Giá trị đã chốt |
|---|---|---|
| 1 | Màn hình riêng | `SCR-10: Bán tại quầy (POS gọn)` (`/ban-tai-quay`) — khách đứng trước mặt dùng màn này, đơn đặt trước/giao ship vẫn dùng `SCR-06` |
| 2 | Phạm vi v1.0 | POS gọn: chọn món 1 chạm (kèm tồn tủ) + tra cứu SĐT thông minh **hoặc** *Khách vãng lai* + **auto tặng 2 hũ ở đơn thứ 5** (khách `4/5` + ≥ 5 hũ trả tiền) + `Tiền mặt`/`Chuyển khoản` + 1 nút `Thu tiền & Xuất tủ ngay` |
| 3 | Không làm ở v1.0 | **Không in hóa đơn bill nhiệt**, **không quản lý mở/đóng ca két tiền** (kể cả tính tiền thối, quét mã vạch, chiết khấu tay) |
| 4 | Khách vãng lai | Được bán **không lưu SĐT**: đơn `SELF_PICKUP`, `customer_id = NULL`, tên ghi `Khách vãng lai`; **không tích điểm**, **không đổi thưởng**, **không ảnh hưởng Freeship** |
| 5 | Freeship đơn đầu | Chỉ xét đơn `COMPLETED` **giao tận nơi** (`INTERNAL_BIKE`); đơn `SELF_PICKUP` (mua tại quầy hoặc ghé lấy) **không** làm mất quyền Freeship đơn giao đầu tiên |
| Ghi chú kênh Landing Page | Phân biệt rõ: kênh Landing Page công khai (`nhungcogai.com`) dùng chính sách marketing *Freeship từ 10 hũ trong bán kính 2km* / mã `KHACHMOI` tặng 1 hũ đơn đầu (chốt thủ công qua Zalo), độc lập với quy tắc tự động *Freeship đơn đầu* (`INTERNAL_BIKE`) của hệ thống nội bộ (`app.nhungcogai.com`) |
| 6 | Một giao dịch | `Thu tiền & Xuất tủ ngay` = tạo đơn + trừ kho FEFO + thu tiền + ghi sổ tích điểm (`+1` lần, hoặc `+1` rồi `-5` để **reset `0/5`** nếu là đơn thứ 5) trong **1 transaction**; lỗi giữa đường thì hoàn nguyên toàn bộ |
| 7 | Quyền | `Admin` toàn quyền **hoặc** tài khoản kiêm `Sale & CSKH` + `Vận hành chi nhánh` tại đúng chi nhánh; thiếu 1 vai trò → `AUTH-002` |

*(Trích dẫn: "tỷ lệ khách ghé trực tiếp quầy mua thường xuyên"; "Chọn Mức 3 (POS gọn SCR-10 ngay ở v1.0)"; "chưa làm in bill nhiệt & quản lý két ca ở v1.0, và cho phép khách vãng lai không SĐT (không tích điểm, không ảnh hưởng Freeship)"; "vẫn được freeship")*


### Quy trình hiện tại

1. **Mua nguyên liệu & nấu theo mẻ:** cả 2 chi nhánh tự mua lắt nhắt ở Bách Hóa Xanh
   theo từng mẻ; mỗi mẻ ra 63–64 hộp với **250.000 VND** nguyên liệu, cất tủ lạnh, và
   trong tủ luôn có hàng của 2–3 ngày nấu trước đó. Hiện **chỉ Sài Gòn nấu, 3–4
   mẻ/tuần**; Bảo Lộc chưa khai trương.
   *(Trích dẫn: "Cả 2 chi nhánh đều mua lắt nhắt theo từng mẻ nấu"; "mẻ đó ra được từ 63-64 hộp, và tủ cũng cs hàng của 2-3 ngày nấu trước đó"; "Một mẻ 63–64 hộp tốn 250000VND"; "Chi nhánh SG nấu 3-4 mẻ/ tuần còn bảo lộc thì chưa khai trương")*
2. **Đầu ngày / trong ngày: xem và đăng đơn trên nhóm chat:** mở zalo nhóm, telegram
   nhóm xem có đơn; khi có khách nhắn/gọi đặt thì đăng đơn vào nhóm (tên, SĐT, địa chỉ,
   giờ giao, ghi chú) và đơn được lưu luôn trên đó.
   *(Trích dẫn: "đầu ngày tôi mở zalo nhóm, telegram nhóm lên xem trước"; "thông tin đơn hàng đó được đăng vào nhóm zalo, telegram"; "khi đăng lên nhóm Zalo/Telegram hiện tên, SĐT, địa chỉ, giờ giao, ghi chú…")*
3. **Chuẩn bị đơn tại chi nhánh:** người vận hành chi nhánh xem và chuẩn bị hàng. Tồn
   kho hai chi nhánh độc lập hoàn toàn — không có chuyển hàng giữa Bảo Lộc và Sài Gòn.
   Nếu khách đặt 20 hộp mà tủ chỉ còn 12 hộp thì hẹn khách qua hôm sau chờ mẻ mới
   (không giao tách). Hàng bán theo combo 5 / 10 / 20 hộp, combo 10 tặng 1 và combo 20
   tặng 3.
   *(Trích dẫn: "sẽ có 2 bạn chuyên bên nấu sữa chua nếp cẩm xem và chuẩn bị"; "hẹn khách qua hôm sau chờ nấu mẻ mới và sẽ không bao giờ có trường hợp gửi hàng giữa Bảo Lộc và Sài Gòn"; "combo 10 tặng 1, combo 20 tặng 3")*
4. **Giao hàng & thu tiền:** nhân viên chi nhánh **đi xe máy giao** (hoặc khách tự ghé
   lấy); **đơn đầu tiên freeship**; khách nhận hàng là trả tiền ngay bằng tiền mặt hoặc
   chuyển khoản cho người ở chi nhánh; chưa có ai mắc nợ; đôi lúc founder tự giảm một
   ít tiền cho bạn của founder.
   *(Trích dẫn: "do 2 bạn ở SG chạy xe đi ship, hoặc tự ghé lấy với đơn đầu tiên thì freeship"; "hiện tại nhận hàng là trả tiền ngay chứ chưa có ai mắc nợ cả"; "đi xe máy giao, có freeship đơn đầu")*
5. **Chăm sóc & nhắc mua lại:** "bạn của ai thì người đó" nhắn hoặc gọi. Khách mua
   5–10 hộp thì khoảng 4–5 ngày gọi lại; mua 20 hộp thì khoảng 7 ngày; khách bảo còn
   hàng thì 2–3 ngày sau gọi lại; khách chê `chua quá`/`ngọt quá` thì tạm dừng nhắc để
   sau này cải tiến công thức mới hỏi lại; với khách gói tháng thì nhắc người phụ trách
   xin gia hạn trước tuần thứ 4.
   *(Trích dẫn: "Hiện tại bạn của người nào thì người đó sẽ nhắn hoặc gọi"; "với những ai mua 5-10 hộp thì tầm 4-5 ngày là gọi hỏi mua lại còn mua 20 hộp thì tầm 7 ngày"; "tầm 2-3 ngày gọi lại tiếp"; "cần nhắc người phụ trách nhắn khách gia hạn gói tháng mới")*
6. **Gói tháng (4 tuần, thu trước 1 cục):** khách trả trước cả tháng, giao mỗi tuần 1
   lần; dời lịch 1 tuần thì tự động đẩy lùi lịch giao sang tuần kế tiếp; xin thêm vài
   hộp trong tuần giao thì thu tiền lẻ thêm ngay lúc giao; dừng gói giữa chừng thì giữ
   bảo lưu.
   *(Trích dẫn: "một gói chuẩn gồm 4 tuần"; "Khi một khách đăng ký gói tháng, họ trả tiền trước cả tháng một cục"; "tự động đẩy lùi lịch giao sang tuần kế tiếp"; "thu tiền lẻ thêm ngay lúc giao"; "giữ bảo lưu")*
7. **Kết thúc ngày / tuần / tháng:** *(biên bản chưa mô tả bước tổng kết nào đang được
   làm)* — "cuối tuần hoặc cuối tháng, vẫn chưa gom số liệu để biết tháng đó lời hay lỗ".
   *(Trích dẫn: "cuối tuần hoặc cuối tháng, vẫn chưa gom số liệu để biết tháng đó lời hay lỗ")*

### Các thói quen vô thức & tình huống ngoại lệ đã phát hiện

- **Hộp rời tủ lạnh mà không thu được tiền, hiện chưa ai báo lại:** hết hạn quá 9 ngày
  phải bỏ, tặng khách dùng thử, người nhà/founder lấy ăn — tần suất hiện tại "lâu lâu
  mới xuất hiện thôi" nên không ai thấy cần ghi.
  *(Trích dẫn: "hết hạn quá 9 ngày phải bỏ, tặng khách dùng thử, người nhà/founder lấy ăn, hiện tại thì chưa có báo lại những hộp đó"; "hiện tại lâu lâu mới xuất hiện thôi")*
- **Combo được "tặng thêm hộp" chứ không giảm giá:** combo 5 không tặng, combo 10 tặng
  1, combo 20 tặng 3 — hộp tặng vẫn là hàng thật rời tủ (**4.500 VND** giá vốn/hộp).
  *(Trích dẫn: "nếu mua combo 5 thì không tặng, combo 10 tặng 1, combo 20 tặng 3")*
- **Chống soạn trùng đơn ở Sài Gòn dựa vào việc ở chung nhà**, không có cơ chế "nhận
  đơn" nào khác.
  *(Trích dẫn: "hiện tại cả 2 bạn đều ở chung 1 nhà nên sẽ biết sắp xếp để không soạn trùng")*
- **Dời tuần / thêm hộp của gói tháng trước đây chỉ ghi giấy tay**, chưa có cách tính
  tiền bù trừ (quy tắc chuẩn chỉ mới được chốt ở Buổi #02).
  *(Trích dẫn: "hiện tại đang ghi nhớ bằng note ra giấy thôi và chưa biết cách tính tiền bù trừ như thế nào")*
- **Lịch giao hằng tuần của gói tháng không ai nhắc**, phải tự note giấy.
  *(Trích dẫn: "Mỗi tuần tới hẹn giao phải note bằng giấy lại chứ không ai nhắc cả")*
- **Ngoại lệ giao hàng chưa từng gặp** vì khách hiện là người thân quen: chưa gặp ca
  khách không nghe máy, bom hàng, shipper làm vỡ/chậm; chưa từng thu mức ship cố định
  hay shop tự bù chênh.
  *(Trích dẫn: "vẫn chưa gặp tình huống này, viện hiện tại đang bán cho những khách thân quen"; "chưa vì hiện tại đơn đầu là freeship")*
- **Chi phí vận hành thật chưa được tính vào đâu:** tiền xăng tự đi ship, tiền điện
  tủ lạnh.
  *(Trích dẫn: "các chi phí khác như tiền xăng tự đi ship, tiền điện tủ lạnh thì chưa tính tới")*
- **Giá bán không cố định với người quen:** founder tự giảm một ít cho bạn của founder;
  đơn đầu tiên freeship.
  *(Trích dẫn: "đôi lúc bạn của founder thì founder sẽ tự giảm 1 ít tiền"; "tự ghé lấy với đơn đầu tiên thì freeship")*
- **Tồn kho nhiều lô chồng lên nhau trong cùng tủ** (hàng 2–3 ngày nấu trước) nhưng
  chưa có cách quản lý theo lô/hạn.
  *(Trích dẫn: "tủ cũng cs hàng của 2-3 ngày nấu trước đó")*
- **Giá vốn đang là giá mua lẻ**, chưa phải giá sỉ — nên mọi con số lãi hiện tại là lãi
  theo giá vốn cao nhất.
  *(Trích dẫn: "hiện tại do tôi chưa mua nguyên liệu được số lượng sỉ nên giá vốn một hộp là 4500 VND"; "Nếu sau này mua nguyên liệu được số lượng sỉ thì giá vốn sẽ thấp hơn")*

---

## 3. Đau ở đâu? (Ít nhất 3 điểm đau có con số thực tế)

- **Chỗ mất thời gian:** Chỉ riêng Sài Gòn đã phải nấu **3–4 mẻ/tuần**, mỗi mẻ phải đi
  Bách Hóa Xanh mua lắt nhắt (**250.000 VND/mẻ**), mỗi mẻ cho ra **63–64 hộp**; mỗi đầu
  ngày phải mở **2 nhóm** (zalo nhóm, telegram nhóm) để dò đơn; hóa đơn nguyên liệu và
  lịch giao gói tháng **4 tuần** đều phải ghi giấy note tay.
  *(Trích dẫn: "Chi nhánh SG nấu 3-4 mẻ/ tuần"; "Cả 2 chi nhánh đều mua lắt nhắt theo từng mẻ nấu"; "Một mẻ 63–64 hộp tốn 250000VND"; "đầu ngày tôi mở zalo nhóm, telegram nhóm lên xem trước"; "một gói chuẩn gồm 4 tuần")*
  → **Thời gian mất mỗi ngày/tuần bằng phút: `[Chưa có số liệu - cần hỏi thêm]`**

- **Chỗ hay sai / hay quên:**
  - Sài Gòn đang vận hành **3–4 mẻ/tuần**, tức khoảng **189–256 hộp/tuần** đưa vào tủ,
    trong khi tủ luôn chứa hàng của **2–3 ngày nấu trước** và hạn dùng chỉ **9 ngày** →
    chỉ cần bỏ sót một lô là mất cả lô mà không ai ghi.
    *(Trích dẫn: "Chi nhánh SG nấu 3-4 mẻ/ tuần"; "mẻ đó ra được từ 63-64 hộp, và tủ cũng cs hàng của 2-3 ngày nấu trước đó"; "hết hạn quá 9 ngày phải bỏ")*
  - Hộp **quá hạn 9 ngày / tặng thử / người nhà ăn** "hiện tại thì chưa có báo lại những
    hộp đó" → không ai biết tủ thật còn bao nhiêu.
    *(Trích dẫn: "hết hạn quá 9 ngày phải bỏ, tặng khách dùng thử, người nhà/founder lấy ăn, hiện tại thì chưa có báo lại những hộp đó")*
  - Lịch giao gói tháng **4 tuần** ghi giấy, "không ai nhắc"; dời tuần/thêm hộp ghi
    giấy tay, chưa có quy tắc bù trừ → dễ giao sót hoặc tính sai.
    *(Trích dẫn: "Mỗi tuần tới hẹn giao phải note bằng giấy lại chứ không ai nhắc cả")*
  - Nhịp nhắc khách mua lại chia **3 mốc** khác nhau (**4–5 ngày** cho 5–10 hộp,
    **7 ngày** cho 20 hộp, **2–3 ngày** khi khách hẹn lại) và phân tán theo từng người
    trong **5 founder** ("bạn của ai thì người đó") → rất dễ bỏ mốc hoặc hai người cùng
    gọi một khách.
    *(Trích dẫn: "với những ai mua 5-10 hộp thì tầm 4-5 ngày là gọi hỏi mua lại còn mua 20 hộp thì tầm 7 ngày"; "tầm 2-3 ngày gọi lại tiếp"; "Hiện tại bạn của người nào thì người đó sẽ nhắn hoặc gọi")*
  - **Số lần nhầm/quên cụ thể mỗi tuần/tháng: `[Chưa có số liệu - cần hỏi thêm]`**

- **Chỗ mất tiền / thiệt hại:**
  - **Chi phí nguyên liệu chỉ riêng Sài Gòn đã khoảng 750.000 – 1.000.000 VND/tuần**
    (**3–4 mẻ × 250.000 VND/mẻ**) nhưng chưa từng được đối chiếu với doanh thu.
    *(Trích dẫn: "Chi nhánh SG nấu 3-4 mẻ/ tuần"; "Một mẻ 63–64 hộp tốn 250000VND")*
  - **Hộp tặng kèm combo là tiền thật bị mất:** combo 10 tặng 1 = **4.500 VND** giá vốn,
    combo 20 tặng 3 = **13.500 VND** giá vốn — chưa được hạch toán tự động ở đâu.
    *(Trích dẫn: "combo 10 tặng 1, combo 20 tặng 3"; "giá vốn một hộp là 4500 VND")*
  - Hộp **hết hạn quá 9 ngày**, tặng thử, người nhà/founder ăn ("lâu lâu mới xuất hiện
    thôi") làm mất **4.500 VND/hộp** mà không ghi nhận.
    *(Trích dẫn: "hết hạn quá 9 ngày phải bỏ, tặng khách dùng thử, người nhà/founder lấy ăn"; "hiện tại lâu lâu mới xuất hiện thôi")*
  - Cả **2 chi nhánh** thu tiền (tiền mặt + chuyển khoản), **rút thẳng** từ tiền bán
    hàng/quỹ riêng để mua nguyên liệu, và **chưa từng** gom số liệu cuối tuần/cuối tháng
    để biết lời lỗ — trong khi cả **5 founder cùng chia lợi nhuận** trên con số đó.
    *(Trích dẫn: "các bạn rút thẳng từ tiền bán hàng / quỹ riêng của chi nhánh"; "cuối tuần hoặc cuối tháng, vẫn chưa gom số liệu để biết tháng đó lời hay lỗ"; "đó chính là người trong team founder cùng chia lợi nhuận")*
  - **Chi phí vận hành chưa nằm trong bất kỳ con số nào:** xăng xe tự đi ship, tiền
    điện tủ lạnh; riêng **chi phí marketing** (quảng cáo, tem nhãn, bao bì, chụp ảnh)
    có phát sinh và phải phân bổ vào từng chi nhánh.
    *(Trích dẫn: "tiền xăng tự đi ship, tiền điện tủ lạnh thì chưa tính tới"; "có phát sinh"; "phân bổ vào từng chi nhánh")*
  - **Doanh thu thực và lãi lỗ thực tế theo tháng: `[Chưa có số liệu - cần hỏi thêm]`** —
    vì "cuối tuần hoặc cuối tháng, vẫn chưa gom số liệu".

---

## 4. Mong muốn giải pháp tự đề xuất (Để riêng, chưa coi là yêu cầu)

> Đây là những câu **do người dùng tự nêu ra như giải pháp**, chưa phải yêu cầu đã
> chốt. Mục đích ghi lại là để đọc ra nhu cầu thật phía sau.

- **"Xây dựng một ứng dụng cho chính bản thân sử dụng" — làm hệ thống quản trị riêng:**
  *(Trích dẫn: "Tôi muốn xây dựng một ứng dụng cho chính bản thân sử dụng về: Hệ thống quản trị cho sữa chua nếp cẩm")*
  $\rightarrow$ **Nhu cầu thật đằng sau:** hiện mọi dữ liệu nằm rải rác trong 2 nhóm
  chat và giấy note, không có một chỗ nào chốt được "đơn này đã xong chưa", "tủ còn
  bao nhiêu", "tháng này lời bao nhiêu". Cần **một nguồn sự thật duy nhất** thay cho
  việc ghép trí nhớ + chat + giấy.

- **"Có chế độ nhắc nhân viên gọi khách hàng mua lại sau vài ngày":**
  *(Trích dẫn: "sau khi mua sữa chua nếp cẩm vài ngày thì sẽ có chế độ nhắc nhân viên gọi khách hàng mua lại")*
  $\rightarrow$ **Nhu cầu thật đằng sau:** việc nhắc hiện nằm trong đầu từng người ("bạn
  của ai thì người đó"), mốc lại khác nhau **4–5 ngày / 7 ngày / 2–3 ngày**; cần một
  chỗ **nhắc đúng người, đúng mốc**, và biết ai đã gọi, ai chưa.

- **"Quản lý thông tin ship đơn hàng với các bên vận chuyển":**
  *(Trích dẫn: "quản lý thông tin ship đơn hàng với các bên vận chuyển")*
  $\rightarrow$ **Nhu cầu thật đằng sau:** hiện ship bằng **xe máy nhân viên** và
  freeship đơn đầu, **chưa từng gặp** ca bom hàng/vỡ hàng/chậm, nhưng vài tháng tới sẽ
  chuyển sang bên vận chuyển ngoài — cần **sẵn chỗ ghi mã vận đơn, phí ship, trạng thái
  giao** để không mất dấu đơn và biết ship thật sự tốn bao nhiêu.

- **"Quản lý sản phẩm vì tôi bán sữa theo hộp hoặc combo 5,10,20 hộp... về lâu dài tôi bán thêm sản phẩm khác":**
  *(Trích dẫn: "Quản lý sản phầm vì tôi bán sữa theo hộp hoặc combo 5,10,20 hộp. Ngoài ra về lâu dài tôi bán thêm sản phẩm khác"; "có luôn")*
  $\rightarrow$ **Nhu cầu thật đằng sau:** sản phẩm mới cũng **nấu theo mẻ, trữ tủ lạnh
  với hạn dùng riêng, bán gộp chung một đơn hoặc gói tháng** — nên cần mô hình **nhiều
  sản phẩm, nhiều lô, nhiều hạn** ngay từ đầu, không thiết kế cứng một sản phẩm.

- **"Quản lý nhiều chi nhánh" + "biết được lợi nhuận như thế nào":**
  *(Trích dẫn: "quản lý nhiều chi nhánh"; "Biết được lợi nhuận như thế nào"; "muốn biết riêng Sài Gòn lời bao nhiêu, Bảo Lộc lời bao nhiêu")*
  $\rightarrow$ **Nhu cầu thật đằng sau:** hai kho độc lập, hai quỹ tiền riêng, 5 founder
  cùng chia lợi nhuận → cần **báo cáo lãi lỗ tách riêng từng chi nhánh** (không chỉ một
  số gộp), và phải biết được **ai được xem** báo cáo đó.

- **Giải pháp kỹ thuật cụ thể** (app có QR, dùng AI tự động…) **chưa từng được nhắc
  trong biên bản** → không ghi vào hồ sơ này.

---

## Trạng thái các câu hỏi bổ sung

Cả 5 câu hỏi thiếu thông tin của bản hồ sơ trước đã được Chủ dự án trả lời:
*(Nguồn: [bien-ban-phong-van.md](bien-ban-phong-van.md#bổ-sung-số-liệu-sau-hồ-sơ-nghiệp-vụ--2026-12-12))*

- ✅ **Giá bán & giá vốn:** 4.500 VND/hộp (giá vốn, chưa mua sỉ), 9.000 VND/hộp (giá
  bán); combo 5/10/20 = 45.000 / 90.000 / 180.000 VND; 1 mẻ 63–64 hộp tốn 250.000 VND.
- ✅ **Tần suất & hao hụt:** Sài Gòn nấu **3–4 mẻ/tuần**; Bảo Lộc **chưa khai trương**;
  số hộp bỏ/tặng/người nhà lấy "lâu lâu mới xuất hiện thôi" (chưa có con số định lượng).
- ✅ **Thông tin một đơn:** tên, SĐT, địa chỉ, giờ giao, ghi chú…
- ✅ **Giao hàng ở Bảo Lộc:** đi **xe máy** giao, **có freeship đơn đầu**.
- ✅ **Vai trò Chủ dự án & quyền xem lợi nhuận:** Chủ dự án thuộc **2 bạn marketing và
  vận hành Sài Gòn luôn**.
  ⚠️ **Cập nhật 2026-12-12:** quy tắc cũ "ngoài 2 bạn marketing **không còn ai** được xem
  báo cáo lợi nhuận tổng" **đã bị thay thế**. Nay **cả 5 founder đều là `Chủ shop (Admin)`
  ngang quyền** — ai cũng xem được báo cáo lợi nhuận tách riêng từng chi nhánh (Sài Gòn /
  Bảo Lộc) và tổng; nhân sự thuê ngoài mới được phân quyền theo 5 chức vụ còn lại
  (`Sale & CSKH`, `Vận hành chi nhánh`, `Giao hàng`, `Kế toán`).
  *(Nguồn: [bien-ban-phong-van.md](bien-ban-phong-van.md#điều-chỉnh-mô-hình-phân-quyền-theo-chức-vụ--2026-12-12))*

Còn lại chỉ là các chỉ số **chưa từng được đo** trong thực tế (không phải thiếu câu trả
lời): thời gian tốn mỗi ngày tính bằng phút, và tổng doanh thu / lãi lỗ thực tế của một
tháng gần nhất.

---

## Bổ sung nghiệp vụ Quản lý khách hàng (v1.3 — 2026-12-22)

> Chốt từ yêu cầu bổ sung phân hệ Quản lý khách hàng (Mức 3 — Phân hệ mới lớn) trên nền `v1.2` (`UC-25`, `UC-26`).

1. **Hồ sơ khách hàng mở rộng:** ngoài các trường hiện có (`phone`, `full_name`, `default_address`, `care_owner_user_id`, `care_status`, `loyalty_stamp_count`), theo dõi thêm:
   - **Chi nhánh chính** (`primary_branch_id`, bắt buộc khi tạo mới qua `UC-35`, mặc định theo chi nhánh đang thao tác) để phục vụ lọc và phân quyền 2 trục ngay cả với khách nhập sẵn chưa có đơn.
   - **Nguồn khách** (`source_channel`, 6 lựa chọn cố định: `ZALO`, `FACEBOOK`, `TIKTOK`, `REFERRAL`, `WALK_IN`, `OTHER`; có thể để trống khi tạo nhanh ở `UC-09`).
   - **Nhãn / Phân nhóm khách** (`tags`, tối đa 5 nhãn/khách; nâng cấp 2026-12-29 — Mức 2 sang danh mục nhãn dùng chung `customer_tags` thay cho bộ hằng cố định): danh mục nhãn dùng chung lưu bảng `customer_tags` (seed sẵn 8 nhãn chuẩn: `Khách VIP`, `Khách quen`, `Bạn founder`, `Khách sỉ / Đặt tiệc`, `Thích ít ngọt`, `Giao giờ hành chính`, `Giao cuối tuần`, `Khách văn phòng`; tên nhãn chuẩn hóa `Unicode NFC + trim + gộp nhiều khoảng trắng liên tiếp thành 1 khoảng trắng`, độ dài `1..50` ký tự). Thứ tự trả về của `GET /api/customer-tags` là `is_active DESC, LOWER(name) ASC, id ASC`. `ADMIN` được tạo mới, sửa tên hoặc bật/tắt `Ngưng dùng` (`is_active = false`, không xóa cứng); chặn trùng tên không phân biệt hoa/thường và khoảng trắng (`LOWER(TRIM(name))` sau chuẩn hóa NFC) với mọi nhãn chưa xóa kể cả nhãn đang `Ngưng dùng`. Khi đổi tên nhãn (`A → B`), hệ thống cập nhật `customer_tags.name` và đồng bộ `array_replace(customers.tags, A, B)` kèm khử trùng (`DISTINCT`) trên các hồ sơ khách chưa ẩn danh (`is_anonymized = false`) đang mang nhãn `A` trong cùng transaction; `updated_customers_count` là số hồ sơ khách chưa ẩn danh thực tế có thay đổi mảng `tags` (`0` nếu không đổi tên hoặc chưa có khách nào gắn nhãn). Nhãn `Ngưng dùng` vẫn giữ nguyên trên hồ sơ khách cũ, vẫn hiển thị để lọc được ở bộ lọc `SCR-16` (kèm hậu tố `(Ngưng dùng)`), ẩn khỏi lựa chọn gắn mới trên form tạo/sửa khách; đối với `PATCH /api/customers/:id`: (1) giữ nguyên nhãn `Ngưng dùng` đã có sẵn trên hồ sơ → hợp lệ, (2) bỏ ra khỏi `tags` → gỡ thành công, (3) thêm mới nhãn `Ngưng dùng` (hoặc nhãn không tồn tại trong `customer_tags`) mà trước đó khách không có → chặn `400 VAL-001`. Khi `UC-36` nhập CSV/Excel gặp nhãn không tồn tại trong `customer_tags` hoặc đang `Ngưng dùng` thì báo lỗi từng dòng (`TAG_NOT_FOUND` / `TAG_INACTIVE`, không tự tạo nhãn rác; khi `COMMIT` không còn dòng hợp lệ nào thì trả `422 BIZ-019`). Tách biệt với nhãn hệ thống tự tính như `Khách mới`, `Sắp đổi thưởng (4/5)`, `Đang tạm dừng nhắc`, `Đang gói tháng`.
   - **Ghi chú hồ sơ** (`note`, tối đa 500 ký tự — lưu thông tin cố định lâu dài như đường đi/gọi trước/khẩu vị; tách bạch với nhật ký chăm sóc theo cuộc gọi ở `customer_care_logs` của `UC-26`; hiển thị ngay dưới tên khách khi lên đơn tại `SCR-06`).
   - **Thông tin lịch sử đơn đã mua:** tính động từ bảng `orders` (`COMPLETED`) — trên danh sách gồm `Tổng đơn`, `Tổng hộp`, `Tổng chi tiêu`, `Ngày mua gần nhất`; trên Hồ sơ khách 360° (`/khach-hang/[id]`) gồm thêm món/combo hay mua nhất, hình thức mua quen, trạng thái `Freeship đơn đầu` và 3 tab `Đơn hàng` · `Thẻ tích điểm` · `Lịch sử chăm sóc`.
2. **Nhập khách hàng sẵn có:** hỗ trợ cả tạo/sửa tay từng hồ sơ lẫn nạp hàng loạt bằng CSV/Excel (tải file mẫu, xem trước & báo lỗi từng dòng trước khi lưu, tối đa 500 dòng/lượt). Khi trùng SĐT cho chọn `SKIP` (bỏ qua) hoặc `FILL_EMPTY` (chỉ điền bổ sung trường đang trống — không ghi đè đơn hàng, điểm tích hay trạng thái chăm sóc).
3. **Phân quyền & bảo vệ dữ liệu cá nhân (NĐ 13/2023/NĐ-CP):**
   - `ADMIN`: toàn quyền; duy nhất được đổi `care_owner_user_id`, bật/tắt `has_prior_delivery_history`, khởi tạo số lần tích `0..4`, thực hiện **Ẩn danh Cách A**, quản lý danh mục nhãn dùng chung `customer_tags` (tạo mới, sửa tên, bật/tắt `Ngưng dùng` — cập nhật 2026-12-29), gọi `GET /api/customers/care-owners` (lấy toàn bộ `ADMIN`/`SALE_CSKH` đang hoạt động) để lọc trên `/khach-hang` và chọn/đổi từng khách trong modal tạo/sửa trên `SCR-16` *(chốt 2026-12-23, Mức 2)*.
   - `SALE_CSKH`: xem khách trong phạm vi chi nhánh được gán; chỉ sửa khách do chính mình phụ trách (`care_owner_user_id = mình`); được xem danh mục nhãn (`GET /api/customer-tags`) và chọn nhãn `Đang dùng` khi tạo/sửa khách, bị chặn tạo/sửa/ngưng dùng danh mục nhãn (`403 AUTH-002` + `audit_logs.AUTH_DENIED`).
   - `Vận hành chi nhánh`, `Giao hàng`, `Kế toán`: chặn hoàn toàn (`403 AUTH-002`, ghi `audit_logs.AUTH_DENIED`).
   - Giữ nguyên ngoại lệ NĐ 13/2023 cho tra cứu nhanh `GET /api/customers?q=...` (`UC-09`, tối đa 5 kết quả, `q ≥ 3` ký tự, rate limit); danh bạ phân trang tách riêng sang `GET /api/customers/directory`.
4. **Tương tác với `UC-09` và `UC-25`/`UC-26` cho khách nhập sẵn:**
   - **Freeship đơn đầu (`UC-09`):** thêm cờ `has_prior_delivery_history`; nếu `true` thì khách không được tự động cấp freeship đơn đầu.
   - **Thẻ tích điểm (`UC-09`/`UC-16`):** khách nhập sẵn mặc định `0/5`; riêng `ADMIN` được khởi tạo `0..4` lần tích kèm lý do bắt buộc → ghi sổ cái `customer_loyalty_ledgers` với bút toán `OPENING_BALANCE` đồng bộ `customers.loyalty_stamp_count` trong cùng transaction.
   - **Chăm sóc khách (`UC-25`/`UC-26`):** khách nhập sẵn chưa tự tạo nhắc mua lại (chờ đơn hoàn tất đầu tiên), nhưng khi tạo hồ sơ có thể tùy chọn đặt **ngày hẹn gọi đầu tiên** để đẩy thẳng vào danh sách `SCR-15` (`care_reminders` với `source_order_id = NULL`). Khi `ADMIN` đổi `care_owner_user_id` của khách, các lịch nhắc `PENDING` hiện có (nếu có) tự động chuyển `assigned_sale_user_id` sang người phụ trách mới trong cùng transaction.
   - **Ẩn danh Cách A (`UC-36`):** chỉ `ADMIN`, bắt buộc nhập lý do + ghi `audit_logs.CUSTOMER_ANONYMIZED`; xóa/ẩn danh tên, SĐT, địa chỉ, ghi chú, nhãn thành `"Khách đã ẩn danh"` (`phone = NULL`, `is_anonymized = true`), đóng mọi nhắc `PENDING`, giữ nguyên đơn hàng & số tiền để không lệch báo cáo `UC-32`.

---

## Bổ sung nghiệp vụ Nhập tay đơn hàng lịch sử (v1.4 — 2026-12-22)

> Chốt từ yêu cầu bổ sung luồng chuyển đổi ~2 tuần đơn hàng cũ đã bán trên Notion vào hệ thống (Production đang trống), phân loại **Mức 3 (mở rộng xuyên phân hệ)** trên nền `v1.3` (`UC-35`, `UC-36`).

1. **Phạm vi & hình thức (`1A`):** chỉ nhập tay từng đơn trên màn hình `SCR-17` (`/don-hang/lich-su/tao`, lối vào từ `SCR-05`/`SCR-16`); **chưa làm** nhập hàng loạt CSV từ Notion. Chỉ `Chủ shop (Admin)` được nhập và hủy đơn lịch sử (`Sale & CSKH`, `Vận hành`, `Giao hàng`, `Kế toán` bị chặn `403 AUTH-002` + `audit_logs.AUTH_DENIED`).
2. **Tách bạch tồn kho FEFO & sổ quỹ (`3`):** đơn hàng lịch sử **tuyệt đối không** kiểm tra tồn khả dụng, **không** trừ `production_batches`, **không** tạo `batch_allocations`, **không** ghi `cashbook_entries`/`cod_remittances`; khi hủy đơn cũng **không** hoàn kho FEFO và **không** ghi bút toán đảo quỹ `ORDER_PAYMENT_REVERSAL`.
3. **Doanh thu & giá vốn `UC-32` (`2B`):** đơn nhập lưu trạng thái `COMPLETED`/`PAID` với `orders.is_historical = true`; `order_payments.paid_at` ghi đúng ngày bán quá khứ (giờ Việt Nam `UTC+7`) để doanh thu cộng đúng kỳ quá khứ. Giá vốn lưu tại `orders.historical_cogs_vnd`: mặc định tự tính theo giá vốn tham chiếu (`SUM(total_quantity * unit_ref_cost_vnd)` gồm cả hộp tặng combo & hộp tặng tích điểm), cho phép `Admin` sửa tay (`>= 0`) và `UC-32` cộng trực tiếp vào CTE `cogs` mà không cần lô thật.
4. **Thẻ tích điểm (`4B`), Khách hàng & Chăm sóc (`6`):**
   - Nếu SĐT chưa có trong `customers`, hệ thống tự tạo nhanh hồ sơ khách mới (`primary_branch_id = branch_id`, `care_owner_user_id = input.care_owner_user_id ?? req.user.id`, `has_prior_delivery_history = (delivery_method === 'INTERNAL_BIKE')`); nếu SĐT đã có thì liên kết khách hiện có.
   - Hỗ trợ cờ `apply_loyalty` (mặc định `true` khi có SĐT): áp dụng đúng chu kỳ đơn thứ 5 (`EARN +1` hoặc cặp `EARN +1` + `REDEEM -5` tặng 2 hũ khi khách `4/5` và đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền); **chặn `409 BIZ-020`** nếu khách đã có bút toán `OPENING_BALANCE` để chống cộng trùng điểm.
   - Mặc định **không** tự tạo nhắc chăm sóc `care_reminders`; nếu bật `create_care_reminder = true`, chỉ tạo khi khách đủ điều kiện `UC-25` và `due_date >= hôm nay (UTC+7)` (không sinh nhắc quá hạn cho đơn cũ).
5. **Xử lý nhập nhầm (`7`):** chỉ `Admin` hủy đơn lịch sử qua `POST /api/orders/:id/cancel` kèm lý do bắt buộc (`422 BIZ-010`), ghi `audit_logs.ORDER_PAID_CANCELLED`, tự hoàn điểm (`EARN_REVERT`/`REDEEM_REVERT`) nếu đơn từng ghi sổ tích điểm, loại khỏi `UC-32` và chỉ số khách.


---

## Bổ sung nghiệp vụ Kho nguyên liệu & Định mức công thức (v1.7 — 2026-12-24)

> Chốt từ yêu cầu bổ sung **Kho nguyên liệu theo chi nhánh** và **Định mức công thức** cho mẻ nấu, phân loại **Mức 3 (Thêm phân hệ / Thay đổi lớn xuyên phân hệ)** trên nền `v1.6.1`.

1. **Danh mục & nhập kho nguyên liệu theo chi nhánh (`UC-38`, `SCR-19`):** quản lý các nguyên liệu (seed 6 mục: đường, muối, sữa đặc, sữa tươi, hũ đựng, nếp cẩm) kèm đơn vị nhập; nhập kho tạo **phiếu nhập = lô FIFO** lưu `quantity_received`, `remaining_quantity`, `unit_cost_vnd`, `total_cost_vnd`; không quản lý hạn sử dụng nguyên liệu (`8A`); cho phép **kiểm kê điều chỉnh** có lý do (`2A`).
2. **Đơn giá xuất FIFO (`1B`):** xuất kho theo đúng lô nhập cũ nhất trước (`received_date ASC, created_at ASC, id ASC`), hết lô mới sang lô kế tiếp; lưu vết từng lô đã xuất trong `production_batch_ingredients` và sổ `ingredient_stock_movements`.
3. **Định mức công thức theo chi nhánh (`UC-39`, `SCR-20`):** định mức gắn `(branch_id, product_id)` với số hộp chuẩn (`standard_output_quantity`, mặc định 63) và danh sách nguyên liệu tiêu hao; sửa trực tiếp định mức đang dùng (`5A`), mẻ đã lưu giữ snapshot.
4. **Tích hợp `UC-04` (`SCR-03`):** chọn nguồn chi phí `Nhập tay (MANUAL)` hoặc `Theo định mức kho (RECIPE)`; khi dùng định mức nhân tỷ lệ `số hộp thực tế / standard_output_quantity` cho mọi nguyên liệu, hiển thị bảng lượng đề xuất cho sửa trước khi lưu (`6A`); nếu tồn kho thiếu bất kỳ nguyên liệu nào → chặn toàn bộ mẻ kèm `BIZ-024` (`7A`).
5. **Tách bạch sổ quỹ `UC-31` và lãi lỗ `UC-32` (`3A`):** phiếu nhập lấy từ `BRANCH_FUND` ghi **1 lần** `cashbook_entries` (`source_type = INGREDIENT_RECEIPT`); mẻ nấu dùng kho (`funding_source = INGREDIENT_STOCK`) **không ghi lại sổ quỹ** và **không kiểm số dư quỹ `E4`**, chỉ đưa tổng giá vốn nguyên liệu xuất FIFO vào `production_batches.ingredient_cost_vnd` / `unit_actual_cost_vnd` để `UC-32` tính giá vốn. Mẻ `MANUAL` giữ hành vi cũ (ghi `BATCH_INGREDIENT` và kiểm `E4`).
6. **Phân quyền 2 trục (`4A`):** `ADMIN` toàn quyền mọi chi nhánh + tạo/sửa danh mục nguyên liệu & định mức; `BRANCH_OPS` đúng 1 chi nhánh được nhập kho, kiểm kê, xem tồn/lô, áp định mức khi nấu nhưng không sửa định mức; `ACCOUNTANT` đúng 1 chi nhánh chỉ xem/đối soát; `SALE_CSKH`, `SHIPPER` chặn `403 AUTH-002` + `audit_logs.AUTH_DENIED`.
