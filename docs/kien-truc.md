# Kiến trúc hệ thống — Những Cô Gái

> Mô tả **hệ thống được ghép từ những khối nào và chúng nói chuyện với nhau ra sao**.
> Các quyết định lớn không viết ở đây — chúng thuộc về `adr/`.
> Tài liệu này phản ánh đúng [ADR 001](adr/001-chon-cong-nghe.md) — trạng thái `Accepted`,
> Mức 3: tách Frontend & Backend qua REST API — và [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md)
> (`Accepted`) về cơ chế xác thực JWT qua Cookie `HttpOnly`.

| | |
|---|---|
| **Phiên bản** | 1.0 (Bản đầu v1.0) |
| **Cập nhật lần cuối** | 2026-12-17 |
| **Trạng thái** | Đã chốt (khớp `ADR 001` + `ADR 002`) |
| **Phạm vi** | 8 use case BẢN ĐẦU: `UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32` (+ ghi log nền `UC-34`) |
| **Liên quan** | [PRD.md](PRD.md) · [usecase/use-case.md](usecase/use-case.md) · [usecase/pham-vi.md](usecase/pham-vi.md) · [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) · [adr/002-doi-co-che-xac-thuc-jwt.md](adr/002-doi-co-che-xac-thuc-jwt.md) · [bang-ma-loi.md](bang-ma-loi.md) · [database/so-do.md](database/so-do.md) · [api.md](api.md) · [phan-quyen.md](phan-quyen.md) |

---

## 1. Sơ đồ kiến trúc tổng thể

### 1.1 Tổng quan

Hệ thống chạy trên **một VPS Oracle Cloud 4 Core ARM64 – 24GB RAM**, đóng gói bằng
**Docker Compose 3 container** đều có image `linux/arm64`:

- **`web`** — Next.js 15 (App Router, React 19, Tailwind CSS): SSR/ISR cho Landing Page
  và SPA cho màn hình nội bộ (bếp, shipper, sale, kế toán).
- **`api`** — Express 4.21+: REST API thuần JSON, nơi **duy nhất** chứa nghiệp vụ và
  kiểm tra phân quyền `AUTH-002`.
- **`postgres`** — PostgreSQL 16 (`postgres:16-alpine`): nguồn sự thật duy nhất.

Một **Cloudflare Free** đứng trước làm CDN/TLS và một **Reverse Proxy Caddy**
(`caddy:2-alpine`, `linux/arm64`) giữ **chung một domain**: `/api/*` → `api`, mọi route còn
lại → `web`. Caddy tự cấp và gia hạn TLS nên khớp cấu hình Cloudflare **Full (Strict)**,
không cần certbot. Nhờ vậy không có CORS và cookie JWT `HttpOnly` (`ncg_access`) đi cùng domain.

**Luồng bắt buộc của mọi thao tác: Giao diện → Route → Service → Database → ngược lại.**
Frontend không bao giờ đọc/ghi CSDL trực tiếp; mọi con số sổ sách (tồn kho, doanh thu,
lãi lỗ) chỉ được tính ở `api` trong transaction PostgreSQL.

### 1.2 Sơ đồ Mermaid

```mermaid
flowchart TB
    subgraph L0["Người dùng & Biên mạng"]
        U1["Chủ shop (Admin) - 5 founder"]
        U2["Sale & CSKH"]
        U3["Vận hành chi nhánh (Bếp & Kho)"]
        U4["Giao hàng (Shipper nội bộ)"]
        U5["Kế toán"]
        U6["Khách B2C - pha sau"]
        CF["Cloudflare Free: CDN, TLS, cache tĩnh"]
        RP["Reverse Proxy Caddy - 1 domain chung"]
        U1 --> CF
        U2 --> CF
        U3 --> CF
        U4 --> CF
        U5 --> CF
        U6 -.-> CF
        CF --> RP
    end

    subgraph L1["Tầng Giao diện - web - Next.js 15 App Router"]
        W1["Landing Page SSR/ISR - trang tĩnh"]
        W2["Màn hình nội bộ SPA - React 19 + Tailwind"]
        W3["Gọi fetch JSON tới /api/* kèm Cookie JWT HttpOnly"]
        W1 --- W3
        W2 --- W3
    end

    subgraph L2["Tầng Route & Middleware - api - Express 4.21+"]
        R1["Router /api/* - ánh xạ endpoint theo UC"]
        R2["AuthN: xác thực phiên, trạng thái khóa tài khoản"]
        R3["AuthZ 2 trục: Chức vụ x Phạm vi chi nhánh"]
        R4["Validate payload: kiểu dữ liệu, trường bắt buộc"]
        R5["Trả lỗi chuẩn hóa: AUTH-002, VAL-001, BIZ-xxx, DB-001"]
        R1 --> R2 --> R3 --> R4
        R3 -.->|"vi phạm quyền"| R5
        R4 -.->|"dữ liệu sai"| R5
    end

    subgraph L3["Tầng Service - api/services - nghiệp vụ"]
        S0["authService - UC-01"]
        S1["catalogService - UC-02"]
        S2["inventoryService - UC-04, UC-06 - FEFO"]
        S3["orderService - UC-09"]
        S4["fulfillmentService - UC-14 - khóa chống soạn trùng"]
        S5["paymentService - UC-16"]
        S6["reportService - UC-32"]
        S7["auditService - UC-34 ghi log nền append-only"]
    end

    subgraph L4["Tầng Database - postgres - PostgreSQL 16"]
        D1["Connection Pool - pg"]
        D2["Transaction ACID + SELECT FOR UPDATE"]
        D3["Bảng nghiệp vụ: tiền INTEGER VND, FK branch_id"]
        D4["audit_logs - chỉ INSERT, không UPDATE/DELETE"]
        D5["Index FEFO: branch_id, product_id, expires_at"]
        D1 --> D2 --> D3
        D3 --- D5
        D2 --> D4
    end

    subgraph L5["Vận hành & Sao lưu"]
        B1["Cron hằng đêm pg_dump"]
        B2["Đẩy bản sao ra ngoài VPS: Google Drive / Cloudflare R2 / Telegram"]
        B3["Cron Bản sau: UC-08, UC-24, UC-25 gọi vào api"]
        B1 --> B2
    end

    RP -->|"/api/*"| R1
    RP -->|"còn lại"| W1
    RP -->|"còn lại"| W2
    W3 -->|"HTTP JSON + Cookie JWT HttpOnly"| R1
    R4 --> S0
    R4 --> S1
    R4 --> S2
    R4 --> S3
    R4 --> S4
    R4 --> S5
    R4 --> S6
    S0 --> D1
    S1 --> D1
    S2 --> D1
    S3 --> D1
    S4 --> D1
    S5 --> D1
    S6 --> D1
    S7 --> D4
    D3 -.-> B1
    B3 -.-> R1
    R5 -.-> W3
```

### 1.3 Ba nguyên tắc bất biến (guardrails từ ADR 001)

1. **Một nguồn quyền duy nhất:** mọi kiểm tra `AUTH-002` và mọi giao dịch tồn kho
   (`UC-14`, `UC-16`) chỉ nằm trong `api` + PostgreSQL, chạy trong transaction.
   `web` **không** có chuỗi kết nối CSDL và **không** bao giờ truy vấn trực tiếp.
2. **Một domain qua reverse proxy:** `/api/*` → `api`, còn lại → `web`; cookie JWT `ncg_access`
   là `HttpOnly` + `Secure` + `SameSite=Lax`; Cloudflare Free cache trang công khai/ảnh tĩnh
   để traffic B2C không chạm vào server nội bộ.
3. **Sao lưu trước khi chạy dữ liệu thật:** cron `pg_dump` hằng đêm đẩy bản sao ra ngoài
   VPS. Không có backup thì không được ghi dữ liệu sổ sách thật.

---

## 2. Mô tả dữ liệu đi qua từng tầng

### 2.1 Bảng tóm tắt 4 tầng

| Tầng | Đầu vào | Xử lý chính | Đầu ra | Quy tắc bảo vệ dữ liệu |
|---|---|---|---|---|
| **1. Giao diện** (`src/web`) | Thao tác người dùng trên form/màn hình | Kiểm tra UX sơ bộ, định dạng hiển thị, ẩn/hiện theo quyền | Yêu cầu HTTP JSON tới `/api/*` kèm cookie JWT `ncg_access` | **Không** quyết định quyền, **không** tính tiền/tồn kho; ẩn nút chỉ là tiện dụng |
| **2. Route & Middleware** (`src/api`) | JSON + cookie JWT `ncg_access` + `branchId`/`role` suy ra từ `req.user` | Xác thực Access JWT, kiểm tra 2 trục quyền, validate kiểu dữ liệu | `req.user` (multi-role + branch scope) hoặc lỗi `AUTH-002`/`VAL-001` | Chặn **trước** khi chạm nghiệp vụ; **không** chứa SQL hay luật nghiệp vụ |
| **3. Service** (`src/api/services`) | Payload đã validate + `req.user` | Áp luật nghiệp vụ của 8 UC, mở transaction, tính toán VND nguyên | Kết quả nghiệp vụ (đơn, lô, số dư) + bản ghi `audit_logs` | Mọi thay đổi trạng thái **phải** qua service; không có lối tắt từ route |
| **4. Database** (`postgres`) | Câu lệnh tham số hóa trong transaction | Ràng buộc kiểu dữ liệu, khóa dòng, commit/rollback | Dữ liệu bền vững + snapshot backup | `INTEGER` VND, `CHECK` số lượng ≥ 0, `audit_logs` chỉ `INSERT` |

### 2.2 Tầng 1 — Giao diện (`src/web`, Next.js 15)

- **Dữ liệu vào:** thao tác của 5 chức vụ trên màn hình nội bộ (mobile-first cho bếp và
  shipper) và lượt truy cập Landing Page công khai.
- **Dữ liệu xử lý:** form `UC-04` (số hộp, chi phí nguyên liệu), `UC-09` (khách hàng, combo
  và số lượng), `UC-14` (bấm `Nhận soạn đơn`), `UC-16` (số tiền thực thu, hình thức
  thanh toán), bộ lọc kỳ báo cáo `UC-32`.
- **Dữ liệu ra:** một yêu cầu HTTP JSON duy nhất tới `/api/<module>`; Access JWT
  (`ncg_access`) do `api` phát trong cookie `HttpOnly` được trình duyệt tự gửi kèm
  (Server Component chuyển tiếp cookie qua header).
- **Ranh giới:** giao diện ẩn menu/nút theo quyền chỉ để dễ dùng — **không** phải lớp bảo
  mật. Ví dụ `Sale & CSKH` không hiển thị giá vốn (`unit_ref_cost_vnd` ở sản phẩm,
  `unit_actual_cost_vnd` / `ingredient_cost_vnd` ở lô — `UC-02` TC-08) **chỉ là che ở UI**.
  Khi họ gọi `GET /api/products` hoặc `GET /api/inventory/batches`, `api` **vẫn cho qua**
  nhưng tầng serialize **bỏ hẳn key giá vốn** khỏi JSON (không trả `null`); còn gọi API
  quản lý danh mục (`POST`/`PATCH /api/products`, `POST /api/products/:id/combos`,
  `PATCH /api/combos/:id`) hay `GET /api/batches` thì bị `api` từ chối bằng `403 AUTH-002`.
- **Không bao giờ:** nhúng `DATABASE_URL`, tính tồn khả dụng, hay tự cộng hộp tặng combo.
  Các con số này lấy từ phản hồi của `api`.

### 2.3 Tầng 2 — Route & Middleware (`src/api`)

Thứ tự xử lý cố định cho **mọi** endpoint nghiệp vụ:

1. **AuthN — xác thực Access JWT:** đọc cookie `ncg_access`, xác thực chữ ký + hạn bằng
   `JWT_SECRET`; từ `sid` trong payload tra `user_sessions` còn hiệu lực (`revoked_at IS NULL`)
   và tài khoản chưa bị khóa (`UC-01` E4), chưa ngưng hoạt động. Thiếu/chữ ký sai/hết hạn →
   `401 AUTH-001`; phiên bị thu hồi khi khóa (`UC-33` E9) → buộc về trang đăng nhập. Hết hạn
   `15m` giữa phiên: client gọi `POST /api/auth/refresh` bằng cookie `ncg_refresh` (đối chiếu
   hash SHA-256 trong `user_sessions.token_hash`) để nhận `ncg_access` mới.
2. **Dựng `req.user`:** tổng hợp **multi-role** thành một bộ quyền duy nhất, mỗi quyền
   gắn `branchScope` (`Toàn hệ thống` hoặc đúng 1 chi nhánh). Đây là dữ liệu gốc cho mọi
   lần kiểm quyền phía sau.
3. **AuthZ 2 trục — `Role` × `Branch Scope`:** kiểm tra trên cặp *(chức vụ, phạm vi chi
   nhánh)* của **chính request**, không dựa vào tham số client gửi lên. Ví dụ `UC-04`
   lấy chi nhánh từ phạm vi chức vụ chứ không cho chọn tay chi nhánh khác. Vi phạm →
   `403 AUTH-002` + ghi `audit_logs` lần truy cập bị từ chối (nền `UC-34`), **không trả
   dữ liệu** (khớp TC-03, TC-62, TC-67).
4. **Validate payload:** trường bắt buộc, định dạng SĐT (`UC-09` E2), số lượng > 0
   (`UC-04` E2), tiền là **số nguyên VND** (không nhận số thực), `from <= to` và khoảng báo
   cáo tối đa **366 ngày** (`UC-32` E2), ngày nấu không ở tương lai, `q` tra cứu khách tối
   thiểu **3 ký tự** (`GET /api/customers`). Ranh giới mã HTTP theo [api.md](api.md) Mục 1.4
   và [bang-ma-loi.md](bang-ma-loi.md) v1.2, luôn kèm `details[].field`:
   - **`400` — lỗi hình thức** (máy kiểm được *trước* khi chạm nghiệp vụ): thiếu trường bắt
     buộc, sai kiểu/định dạng, SĐT sai định dạng, thiếu hoặc `q < 3` ký tự →
     **`VAL-001`, `VAL-002`, `VAL-006`**.
   - **`422` — dữ liệu đúng định dạng nhưng sai giá trị/luật nghiệp vụ**: số lượng/tiền ≤ 0,
     ngày nấu ở tương lai, `from > to` hoặc khoảng > 366 ngày, thiếu lý do bắt buộc, sai luật
     đơn đổi thưởng → **`VAL-003`, `VAL-004`, `VAL-005`, `BIZ-010`, `BIZ-013`**.
5. **Chuẩn hóa lỗi:** mọi lỗi trả về đúng hình dạng trong [bang-ma-loi.md](bang-ma-loi.md)
   — `{ code, message, details }` (dạng phẳng, không bọc lớp `error`); `traceId` chỉ ghi nhật ký
   hệ thống và có thể gửi kèm qua header `X-Trace-Id`, không lộ SQL/stack trace.
6. **Chuyển tiếp service:** route **không** chứa truy vấn SQL và **không** chứa luật
   nghiệp vụ; chỉ gọi service tương ứng với `req.user` đã kiểm quyền.

### 2.4 Tầng 3 — Service (`src/api/services`, nghiệp vụ)

Đây là tầng duy nhất biết luật nghiệp vụ. Dữ liệu đi vào đã được validate và đã có ngữ
cảnh người dùng; đi ra là kết quả nghiệp vụ ghi trong một transaction.

| Service | UC | Dữ liệu xử lý & luật nghiệp vụ chính |
|---|---|---|
| `authService` | `UC-01` | Hash mật khẩu (không lưu plaintext), đếm 5 lần sai liên tiếp → khóa 15 phút, tổng hợp multi-role thành bộ quyền phiên |
| `catalogService` | `UC-02` | Sản phẩm (hạn 9 ngày, giá bán 9.000đ, giá vốn 4.500đ), combo 5/10/20 với số hộp tặng 0/1/3; đổi giá chỉ áp cho mẻ/đơn phát sinh sau; mọi thay đổi ghi `audit_logs` trước/sau |
| `inventoryService` | `UC-04`, `UC-06` | Gán chi nhánh theo quyền; tính `expires_at = cooked_date + shelf_life_days`; giá vốn thực tế `unit_actual_cost_vnd = Math.round(ingredient_cost_vnd / initial_quantity)` (`INTEGER` VND, khớp TC-23 `3.906 VND/hộp`) — sổ quỹ `UC-04` vẫn ghi nguyên `ingredient_cost_vnd`, `UC-32` tính giá vốn hàng bán từ `batch_allocations` theo `SUM(quantity × unit_actual_cost_vnd)`; loại lô quá hạn (`expires_at <= NOW()`) khỏi `Tồn khả dụng để bán` |
| `orderService` | `UC-09` | Tự cộng hộp tặng combo → `paid_quantity` / `bonus_quantity` / `total_quantity`; kiểm tồn **chỉ của 1 chi nhánh** (không cộng dồn Sài Gòn + Bảo Lộc); tự gắn `Freeship đơn đầu` chỉ khi SĐT chưa có đơn `COMPLETED` **giao tận nơi (`delivery_method = 'INTERNAL_BIKE'`)** — `CANCELLED` và đơn mua tại quầy `SELF_PICKUP` **không** làm mất quyền freeship; thiếu hàng → `Chờ mẻ mới`, không trừ tồn. **Thẻ tích điểm:** khách đang `4/5` (`customers.loyalty_stamp_count`) mua ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền → tự gắn `order_items.loyalty_bonus_quantity = 2`, tối đa 1 lần/đơn. **POS bán tại quầy (`SCR-10`, `POST /api/orders/counter-sales`):** 1 transaction gộp tạo đơn `SELF_PICKUP` + trừ kho FEFO + chốt `PAID`/`COMPLETED` + tích điểm; cho phép khách vãng lai không SĐT (`customer_id = NULL`, `customer_phone_snapshot = NULL`, `customer_name_snapshot = 'Khách vãng lai'`) — không tạo `customers`, không ghi `customer_loyalty_ledgers` |
| `fulfillmentService` | `UC-14` | **Transaction:** khóa đơn chống soạn trùng trên `orders.assigned_picker_user_id` (TC-56), khóa dòng lô `SELECT ... FOR UPDATE` trên `production_batches` theo FEFO (`expires_at ASC`), trừ đúng `total_quantity` gồm hộp tặng, ghi `batch_allocations` theo từng `lô × số hộp` (chụp cứng `unit_actual_cost_vnd`) để tính đúng giá vốn; tranh chấp lô cuối → chặn thao tác sau (TC-63) |
| `paymentService` | `UC-16` | Chặn thu trùng đơn `Đã thanh toán` (E3); ghi số thực thu vào `order_payments` (`CASH`/`BANK_TRANSFER`); chốt đơn `COMPLETED` trong cùng transaction với ghi nhận doanh thu và **sổ cái Thẻ tích điểm**: `INSERT customer_loyalty_ledgers` `EARN (+1)`, hoặc cặp `EARN (+1)` + `REDEEM (-5)` khi auto đổi ở đơn thứ 5 để `customers.loyalty_stamp_count` về `0` — cập nhật cache bằng `SELECT ... FOR UPDATE` trên dòng khách; hủy/giao thất bại đơn đã thu tiền thì ghi bút toán thu hồi trong cùng transaction |
| `reportService` | `UC-32` | **Chỉ đọc.** **Lợi nhuận ròng** = `Doanh thu thực thu − (Giá vốn lô thực xuất từ batch_allocations, gồm hộp tặng + Chi phí Bản sau bằng 0)`; hiển thị **song song** 2 dòng tham khảo (Quyết định #6C trong [database/so-do.md](database/so-do.md)): *Tổng chi nguyên liệu đã chi trong kỳ* (`production_batches.ingredient_cost_vnd`) và *Giá trị hàng đang tồn tủ lạnh*; tách `Sài Gòn` / `Bảo Lộc` / `Tổng`; gắn cảnh báo `"Có dữ liệu chi phí có thể chưa đủ trong kỳ"` theo E4 khi hao hụt/vận hành/marketing còn `0` |
| `auditService` | `UC-34` (nền) | Chỉ `INSERT`: người thao tác, chức vụ, chi nhánh, loại thao tác nhạy cảm, đối tượng, giá trị trước → sau. Không có API sửa/xóa cho bất kỳ chức vụ nào |

**Nguyên tắc dữ liệu trong service:**

- Mọi thao tác ảnh hưởng tồn kho/tiền chạy trong **một transaction**: hoặc tất cả cùng
  thành công, hoặc rollback sạch (không có lô trừ dở, không có doanh thu ghi một nửa).
- Tiền là `INTEGER` VND từ đầu vào đến báo cáo — không có `float`, không có sai số làm
  lệch phép chia lợi nhuận cho 5 founder.
- Ghi `audit_logs` nằm **trong** cùng transaction với thay đổi nghiệp vụ → không thể có
  thay đổi quyền/giá mà thiếu vết.

### 2.5 Tầng 4 — Database (`postgres`, PostgreSQL 16)

- **Phạm vi:** **16 bảng** theo [database/so-do.md](database/so-do.md) Mục 1 (14 bảng thực thể/sự kiện + 2 bảng trung gian `user_branch_roles`, `batch_allocations`) — không có bảng/cột nào ngoài sơ đồ đó.
- **Kết nối:** pool `pg` trong `api` (giới hạn theo `max_connections`), không mở kết nối
  từ `web`.
- **Ràng buộc mức dữ liệu:** tiền `INTEGER` (VND); số lượng `CHECK (remaining_quantity >= 0)`;
  khóa ngoại `branch_id` bắt buộc trên lô/đơn/quỹ để hai chi nhánh **độc lập hoàn toàn**
  (TC-29, TC-42, TC-62); `expires_at` (`timestamptz`) tính sẵn khi tạo lô
  (`cooked_date + products.shelf_life_days`) để truy vấn FEFO không phải tính lại.
- **Index chính** (tên index lấy đúng từ [database/so-do.md](database/so-do.md) Mục 5):
  - `idx_production_batches_branch_product_expires` trên
    `production_batches(branch_id, product_id, expires_at ASC) WHERE deleted_at IS NULL AND remaining_quantity > 0`
    — FEFO cho `UC-06` / `UC-09` / `UC-14`.
  - `idx_orders_branch_status_created` trên `orders(branch_id, status, created_at DESC)` —
    danh sách đơn theo trạng thái của từng chi nhánh.
  - `uq_customers_phone_active` + `idx_customers_phone_trgm` + `idx_customers_full_name_trgm`
    (`pg_trgm`, tối thiểu 3 ký tự) cho tra khách `UC-09`; `idx_orders_customer_status_created`
    cho `Freeship đơn đầu` (chỉ đơn `COMPLETED` `INTERNAL_BIKE`).
  - `idx_order_payments_paid_at` trên `order_payments(paid_at)` (kết hợp `orders.branch_id`)
    cho kỳ báo cáo `UC-32`.
  - `idx_customer_loyalty_ledgers_customer_created`, `uq_customer_loyalty_ledgers_order_earn`,
    `uq_customer_loyalty_ledgers_order_redeem` cho Thẻ tích điểm.
- **Append-only:** **4 bảng lịch sử bất biến** — `audit_logs`, `order_status_histories`,
  `batch_allocations`, `customer_loyalty_ledgers` — đều kèm `CHECK (deleted_at IS NULL)`
  và chỉ cấp quyền `INSERT`/`SELECT`, không `UPDATE`, không `DELETE`; kể cả tài khoản `Admin`
  cũng không có API viết đè (`UC-34` E2).
- **Bền vững:** volume `data/` giữ dữ liệu; cron hằng đêm `pg_dump` đẩy bản sao ra ngoài
  VPS (Google Drive / Cloudflare R2 / Telegram) theo guardrail số 3.

### 2.6 Ví dụ luồng dữ liệu End-to-End — `UC-14` xuất kho FEFO

Thao tác: Bếp Sài Gòn bấm `Nhận soạn đơn` cho đơn combo 10 hộp (tặng 1 hộp → **11 hộp**),
tủ còn lô L01 (5 hộp, hạn 15/12) và L02 (60 hộp, hạn 18/12). Kỳ vọng = TC-59.

| Bước | Tầng | Dữ liệu cụ thể |
|---|---|---|
| 1 | **Giao diện — bước A `Nhận soạn`** | `POST /api/orders/42/claim-prep` kèm cookie JWT `ncg_access`, **không body** — UI không quyết số hộp |
| 2 | **Route** | AuthN xác nhận phiên Bếp & Kho; AuthZ cho `BRANCH_OPS` với `branchScope = Sài Gòn`; gắn `req.user` |
| 3 | **Service — khóa đơn chống soạn trùng** | `BEGIN`; `SELECT ... FROM orders WHERE id = 42 FOR UPDATE` → nếu đã có `assigned_picker_user_id` khác thì trả `409 BIZ-006` (E1, "Đang được [tên] soạn"); ngược lại gán `assigned_picker_user_id`, ghi `order_status_histories`, `COMMIT` |
| 4 | **Giao diện — bước B `Xuất kho FEFO`** | `POST /api/orders/42/allocate-fefo` với body `snake_case`: `{ "delivery_method": "INTERNAL_BIKE", "assigned_shipper_user_id": 7 }` — vẫn không gửi số hộp |
| 5 | **Route** | AuthZ `BRANCH_OPS` CN; validate `delivery_method` hợp lệ và `assigned_shipper_user_id` thuộc cùng chi nhánh |
| 6 | **Service — mở transaction & tính số hộp** | `BEGIN`; khóa đơn `SELECT ... FROM orders WHERE id = 42 FOR UPDATE`; đọc `order_items` → `paid_quantity: 10` + `bonus_quantity: 1` = **11 hộp** cần xuất (`total_quantity`) |
| 7 | **Service — FEFO** | `SELECT ... FROM production_batches WHERE branch_id = 'SG' AND product_id = ... AND deleted_at IS NULL AND remaining_quantity > 0 AND expires_at > NOW() ORDER BY expires_at ASC FOR UPDATE` → L01 trước, L02 sau; lô quá hạn bị loại (`409 BIZ-004`, E2/TC-60) |
| 8 | **Service — trừ kho** | `production_batches.remaining_quantity`: L01 `−5` (còn 0), L02 `−6` (còn 54); `INSERT` 2 dòng `batch_allocations` `(order_item 42, L01, 5)` và `(order_item 42, L02, 6)` chụp cứng `unit_actual_cost_vnd` của từng lô → giá vốn thực tế tính đúng theo lô |
| 9 | **Service — chuyển trạng thái** | `orders.status = 'READY_FOR_DELIVERY'`, gán `assigned_shipper_user_id`; `INSERT order_status_histories` + `INSERT audit_logs` (`INVENTORY_ALLOCATED`); `COMMIT` |
| 10 | **Database** | Dữ liệu bền vững: `production_batches.remaining_quantity = 0 / 54`, 2 dòng `batch_allocations`, `orders.status = 'READY_FOR_DELIVERY'` |
| 11 | **Phản hồi** | `200 { "id": 42, "status": "READY_FOR_DELIVERY", "allocations": [{ "batch_id": 1, "batch_code": "L01", "quantity": 5, "allocation_type": "OUTBOUND" }, { "batch_id": 2, "batch_code": "L02", "quantity": 6, "allocation_type": "OUTBOUND" }] }`; giao diện render lại tồn tủ lạnh và nút `Nhận soạn` chuyển sang khóa |

Nếu bước 8 thất bại (ví dụ đơn khác vừa lấy hết lô cuối — TC-63) thì `api` trả
`409 BIZ-005` và toàn bộ transaction rollback: không lô nào bị trừ, không dòng
`batch_allocations` nào được ghi, đơn giữ nguyên trạng thái trước đó, giao diện nhận lỗi
yêu cầu tải lại tồn kho.

---

## 3. Các tầng chưa cần ở bản đầu v1.0 và lý do cắt bỏ

Bối cảnh định lượng dùng để quyết định cắt: **5–20 người dùng nội bộ**, **3–4 mẻ nấu/tuần**
(63–64 hộp/mẻ), **~100–500 bản ghi/ngày**, 2 chi nhánh, **1 người** tự vibe code,
VPS **4 Core ARM64 – 24GB RAM**, ngân sách **~0 đ/tháng**.

| # | Tầng bị cắt | Vì sao chưa cần ở v1.0 | Cái gì thay thế đủ dùng ngay | Khi nào mở lại |
|---|---|---|---|---|
| 1 | **Redis Cache / Session Store phân tán** | Dữ liệu nóng rất nhỏ (tồn kho 1 chi nhánh ~ vài trăm dòng), PostgreSQL có sẵn shared buffer + OS page cache đủ nhanh cho vài chục request/phút. Refresh Token lưu trong PostgreSQL (`user_sessions`) cho phép **thu hồi tức thì** khi khóa tài khoản (`UC-33` E9) — Redis phân tán còn làm việc này khó hơn | Next.js ISR + Cloudflare Free cache cho Landing Page/ảnh tĩnh; index đúng cho truy vấn nội bộ | Ngưỡng 1 ở Mục 4 |
| 2 | **Message Queue / Event Broker (RabbitMQ, Kafka, BullMQ)** | 8 UC Bản đầu đều **đồng bộ và cần kết quả ngay** (bếp bấm soạn phải biết đã trừ kho xong); chưa có tác vụ dài. Không có queue nghĩa là không có trạng thái "đang chờ xử lý" thứ hai để debug | Transaction đồng bộ trong `api`; cron nhẹ chạy `node-cron` gọi thẳng hàm service (đủ cho `UC-08`, `UC-24`, `UC-25` ở Bản sau) | Ngưỡng 2 ở Mục 4 |
| 3 | **Microservices (tách nhiều backend)** | Giao dịch FEFO `UC-14` và ghi `audit_logs` cần **ACID một CSDL**; tách service là chia transaction thành saga — cực dễ lệch tồn kho với đúng loại đơn hàng nhỏ, lặp lại hằng ngày. Đội 1 người phải gánh thêm service discovery, gọi mạng, deploy nhiều thành phần | **Modular Monolith**: một `api` Express nhưng thư mục `src/api/modules/<uc>` tách rõ ranh giới để sau này cắt ra nếu thật cần | Khi một tiến trình `api` không còn đủ (Ngưỡng 5–7 ở Mục 4) **và** đã có ranh giới module ổn định để cắt |
| 4 | **Read Replica / Data Warehouse cho báo cáo** | `UC-32` chỉ quét dữ liệu vài tháng gần nhất; vài chục nghìn dòng/năm với `SUM/GROUP BY` có index chỉ tốn vài ms — chưa đáng để thêm một node DB phải đồng bộ | Index theo `(branch_id, created_at)`; nếu chậm thì `MATERIALIZED VIEW` làm mới mỗi đêm là bước đệm trước khi mở replica | Ngưỡng 3 ở Mục 4 |
| 5 | **WebSocket / Realtime Server (Socket.io)** | Chống soạn trùng (`UC-14` E1) đã được giải quyết **cứng ở DB** bằng khóa dòng — không cần đẩy sự kiện realtime. Bếp và shipper thao tác thưa, tải lại danh sách 15–30 giây là đủ | `SELECT ... FOR UPDATE` trên `orders` (khóa trạng thái + `assigned_picker_user_id`); polling nhẹ | Ngưỡng 4 ở Mục 4 |
| 6 | **Search Engine riêng (Elasticsearch / Meilisearch)** | Nhu cầu tìm chỉ là SĐT/tên khách, tên sản phẩm, mã lô — vài nghìn dòng | PostgreSQL `B-tree` cho tra chính xác, `pg_trgm` + `unaccent` cho tìm gần đúng tiếng Việt | Khi có CMS nhiều bài viết cần full-text phức tạp |
| 7 | **Kubernetes / Load Balancer đa node / MinIO tự dựng** | Một VPS 24GB RAM chạy 3 container còn dư rất nhiều; K8s + MinIO biến một dự án 1 người thành hệ thống phải vận hành 10+ thành phần, đúng thứ ADR 001 đã loại | Docker Compose + restart policy; ảnh CMS (pha sau) dùng volume `uploads/` đã nằm trong backup hoặc Cloudflare R2 Free | Khi vượt ngưỡng hạ tầng ở Mục 4 |
| 8 | **Hàng đợi/worker cho gửi thông báo (Zalo/Telegram/Email)** | Bản đầu **không** gửi thông báo tự động; nhắc mua lại (`UC-25`) và nhắc gói tháng (`UC-24`) thuộc Bản sau | Bản sau: cron + retry có giới hạn ngay trong `api`; chỉ nâng lên queue khi vượt ngưỡng 2 | Ngưỡng 2 ở Mục 4 |

> **Nguyên tắc cắt gọn:** mỗi tầng chỉ được thêm khi có **bằng chứng đo được** từ hệ thống
> đang chạy, không phải vì "nghe hay" hay để phòng xa. Thêm Redis/Queue/Microservice đều
> làm tăng số thứ có thể hỏng mà **không** làm 8 UC chạy đúng hơn.

---

## 4. Con số ngưỡng cảnh báo khi nào phải nâng cấp kiến trúc

Cách dùng: đo bằng metric/log thực tế. **Vượt ngưỡng vàng** → bắt đầu chuẩn bị (tối ưu
index, tách cron, viết ADR nháp). **Vượt ngưỡng đỏ** → nâng cấp là bắt buộc và phải có
**ADR mới** thay thế/ bổ sung ADR 001 (theo quy tắc trong `AGENTS.md`).

| # | Chỉ số đo | Ngưỡng vàng (chuẩn bị) | Ngưỡng đỏ (bắt buộc nâng cấp) | Hạng mục nâng cấp tương ứng |
|---|---|---|---|---|
| 1 | **Lưu lượng API động** (không tính tài nguyên tĩnh đã qua CDN) | > 20 req/giây kéo dài 10 phút | **> 50–100 req/giây duy trì**, hoặc API đọc có p95 **> 300 ms** dù đã tối ưu index | Thêm **Redis cache** cho truy vấn đọc lặp + rate limit |
| 2 | **Tác vụ nền dài / lỗi** | Có request chặn event loop > 1 giây, hoặc job cron cần retry > 1 lần/tuần | **> 2–3 giây/request** ở gửi thông báo, đồng bộ bên thứ 3 (`UC-18`), xuất báo cáo > 5 giây; **tỷ lệ job lỗi cần retry > 1%/tuần** | Thêm **Message Queue + worker** (BullMQ/Redis hoặc RabbitMQ) |
| 3 | **Khối lượng dữ liệu & tốc độ báo cáo** | Bảng `orders` hoặc lịch sử xuất kho **> 200.000 dòng**; `UC-32` p95 **> 1 giây** | **> 500.000–1.000.000 dòng** ở bảng đơn/lịch sử xuất kho, hoặc báo cáo p95 **> 2 giây** làm chậm rõ `UC-09`/`UC-14` | **Materialized View** (bước đệm) → **Read Replica** hoặc kho dữ liệu báo cáo |
| 4 | **Xung đột thao tác đồng thời** (`UC-14` E1/E4) | ≥ 3 người cùng thao tác trên một chi nhánh trong giờ cao điểm | **≥ 5 người đồng thời/chi nhánh** và **> 5% đơn/ngày** gặp chặn do xung đột, hoặc **≥ 5 chi nhánh** cần điều phối trạng thái tức thời | Thêm **SSE/WebSocket** đẩy thay đổi đơn & tủ lạnh realtime |
| 5 | **Tài nguyên VPS Oracle Cloud 4 Core ARM64 / 24GB RAM** | CPU giờ cao điểm **> 60%** trong 3 ngày liên tiếp; RAM **> 14 GB/24 GB**; đĩa **> 60%** | CPU **> 75% liên tục 7 ngày**; RAM **> 18 GB (75%)**; đĩa **> 75%**; swap bị dùng đều đặn | Nâng cấp gói VPS / tách `postgres` sang node riêng / PgBouncer nếu RAM cạn do kết nối |
| 6 | **Kết nối CSDL** | Kết nối thường trực **> 50%** `max_connections` | **> 70% `max_connections`** thường xuyên, hoặc xuất hiện `too many connections` | **PgBouncer** (transaction pooling) trước, sau đó mới tăng tài nguyên DB |
| 7 | **Lưu lượng B2C (Landing Page / khách đặt hàng)** | **> 10.000 lượt truy cập/ngày** | **> 50.000 lượt truy cập/ngày** hoặc **> 1.000 đơn/ngày**; traffic công khai làm p95 màn hình nội bộ tăng **> 2 lần** | Tách luồng public/private rõ hơn: cache CDN sâu, đọc qua replica, tách `web` public khỏi API nội bộ |
| 8 | **Số chi nhánh** | **3 chi nhánh** đang hoạt động | **≥ 5 chi nhánh** song song, hoặc cần chuyển hàng liên chi nhánh | Rà lại mô hình tách chi nhánh, index theo `branch_id`, có thể tách báo cáo sang kho riêng |
| 9 | **Dung lượng sao lưu & thời gian khôi phục** | Bản `pg_dump` **> 200 MB** hoặc backup chạy **> 10 phút** | **> 1 GB** hoặc backup **> 30 phút**, hoặc RPO/RTO chấp nhận được không còn đạt (RPO **> 24 giờ**) | Chuyển sang backup gia tăng (WAL archiving / PITR), đẩy ra object storage |
| 10 | **Số người dùng nội bộ hoạt động** | **> 20 tài khoản hoạt động** | **> 50 tài khoản** hoặc > 10 người đồng thời ở giờ cao điểm | Rà lại kho Refresh Token (`user_sessions`), cân nhắc Redis + tách đọc/ghi |

### Quy tắc quản trị nâng cấp

1. **Chỉ nâng cấp khi có số.** Mỗi lần nâng cấp phải chỉ ra **chỉ số nào** ở bảng trên đã
   chạm ngưỡng đỏ, kèm ảnh chụp log/metric (thời điểm, giá trị).
2. **Thứ tự ưu tiên rẻ trước:** index → truy vấn → `MATERIALIZED VIEW` → PgBouncer → nâng
   tài nguyên VPS → mới đến thêm thành phần mới (Redis, Queue, Replica).
3. **Mọi nâng cấp phải có ADR mới.** Không sửa ADR 001; tạo ADR kế tiếp để ghi quyết định
   thay thế, và cập nhật `docker-compose.yml` chỉ sau khi ADR `Accepted`.
4. **Guardrail còn hiệu lực:** dù nâng cấp thế nào, `web` vẫn **không** được truy cập CSDL
   trực tiếp và mọi kiểm tra `AUTH-002` vẫn phải nằm trong `api`.

---

## 5. Ghi chú & điểm đã chốt

> 4 điểm nghi vấn đã **chốt ngày 2026-12-13** và áp dụng ngay từ Bản đầu v1.0; nay **đồng bộ đầy đủ ngày 2026-12-15** với [database/so-do.md](database/so-do.md), [api.md](api.md) và [bang-ma-loi.md](bang-ma-loi.md) v1.2.

- [x] **Cách làm tròn giá vốn thực tế:** `unit_actual_cost_vnd = Math.round(ingredient_cost_vnd / initial_quantity)`,
      lưu `INTEGER` VND (ví dụ `250.000 / 64 = 3.906 VND/hộp`, khớp TC-23). Sổ quỹ `UC-04`
      vẫn ghi nguyên `production_batches.ingredient_cost_vnd`; báo cáo `UC-32` tính giá vốn
      hàng bán từ `batch_allocations` theo `SUM(quantity × unit_actual_cost_vnd)`.
- [x] **Thời hạn token & cookie (ADR 002):** Access JWT **15 phút** trong cookie `ncg_access`
      (`Path=/api`), ký HS256 bằng `JWT_SECRET`; Refresh Token trượt **7 ngày**, tối đa tuyệt đối
      **30 ngày**, lưu hash SHA-256 trong bảng `user_sessions` và đi cookie `ncg_refresh`
      (`Path=/api/auth`) — nhờ vậy **thu hồi tức thì** khi khóa/đổi quyền (`UC-33` E9) mà không
      phải chờ Access JWT hết hạn. Cả hai cookie `HttpOnly; Secure; SameSite=Lax`.
      *(Dự phòng: rút xuống 12 giờ nếu bếp dùng máy tính bảng chung.)*
- [x] **Ngưỡng "sắp hết hạn":** tính **động theo sản phẩm** bằng cột
      `products.expiring_soon_days` (mặc định `2` ngày) so với `expires_at` (`timestamptz`),
      quy đổi ngày theo múi giờ `Asia/Ho_Chi_Minh`, dùng chung cho `UC-06` và `UC-08`:
      `days_left < 0` → `Đã quá hạn`, `0 ≤ days_left ≤ expiring_soon_days` → `Sắp hết hạn`,
      `days_left > expiring_soon_days` → `Còn hạn`.
- [x] **Reverse proxy:** chốt **Caddy** (`caddy:2-alpine`, `linux/arm64`) — `Caddyfile` ~10
      dòng, tự cấp và gia hạn SSL/TLS khớp Cloudflare Full (Strict), không cần certbot.
- [x] **Chi tiết bảng & index:** đã đồng bộ hoàn toàn với [database/so-do.md](database/so-do.md)
      — **16 bảng / 16 `pk_` / 30 `fk_` / 72 `ck_` / 32 index** (4/4 `/soat-schema`), khớp
      hợp đồng REST [api.md](api.md) (**33 dòng quyền ↔ 32 endpoint**) và
      [bang-ma-loi.md](bang-ma-loi.md) **v1.2 — 30 mã**.
