# Kiến trúc hệ thống — Những Cô Gái

> Mô tả **hệ thống được ghép từ những khối nào và chúng nói chuyện với nhau ra sao**.
> Các quyết định lớn không viết ở đây — chúng thuộc về `adr/`.
> Tài liệu này phản ánh đúng [ADR 001](adr/001-chon-cong-nghe.md) — trạng thái `Accepted`,
> Mức 3: tách Frontend & Backend qua REST API.

| | |
|---|---|
| **Phiên bản** | 1.0 (Bản đầu v1.0) |
| **Cập nhật lần cuối** | 2026-12-13 |
| **Trạng thái** | Đã chốt (khớp `ADR 001`) |
| **Phạm vi** | 8 use case BẢN ĐẦU: `UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32` (+ ghi log nền `UC-34`) |
| **Liên quan** | [PRD.md](PRD.md) · [usecase/use-case.md](usecase/use-case.md) · [usecase/pham-vi.md](usecase/pham-vi.md) · [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) · [bang-ma-loi.md](bang-ma-loi.md) |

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
không cần certbot. Nhờ vậy không có CORS và cookie phiên `HttpOnly` đi cùng domain.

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
        W3["Gọi fetch JSON tới /api/* kèm Cookie HttpOnly"]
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
        D5["Index FEFO: branch_id, product_id, expiry_date"]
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
    W3 -->|"HTTP JSON + Cookie HttpOnly"| R1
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
2. **Một domain qua reverse proxy:** `/api/*` → `api`, còn lại → `web`; cookie phiên là
   `HttpOnly` + `Secure` + `SameSite=Lax`; Cloudflare Free cache trang công khai/ảnh tĩnh
   để traffic B2C không chạm vào server nội bộ.
3. **Sao lưu trước khi chạy dữ liệu thật:** cron `pg_dump` hằng đêm đẩy bản sao ra ngoài
   VPS. Không có backup thì không được ghi dữ liệu sổ sách thật.

---

## 2. Mô tả dữ liệu đi qua từng tầng

### 2.1 Bảng tóm tắt 4 tầng

| Tầng | Đầu vào | Xử lý chính | Đầu ra | Quy tắc bảo vệ dữ liệu |
|---|---|---|---|---|
| **1. Giao diện** (`src/web`) | Thao tác người dùng trên form/màn hình | Kiểm tra UX sơ bộ, định dạng hiển thị, ẩn/hiện theo quyền | Yêu cầu HTTP JSON tới `/api/*` kèm cookie phiên | **Không** quyết định quyền, **không** tính tiền/tồn kho; ẩn nút chỉ là tiện dụng |
| **2. Route & Middleware** (`src/api`) | JSON + cookie phiên + `branchId`/`role` suy ra từ phiên | Xác thực phiên, kiểm tra 2 trục quyền, validate kiểu dữ liệu | `req.user` (multi-role + branch scope) hoặc lỗi `AUTH-002`/`VAL-001` | Chặn **trước** khi chạm nghiệp vụ; **không** chứa SQL hay luật nghiệp vụ |
| **3. Service** (`src/api/services`) | Payload đã validate + `req.user` | Áp luật nghiệp vụ của 8 UC, mở transaction, tính toán VND nguyên | Kết quả nghiệp vụ (đơn, lô, số dư) + bản ghi `audit_logs` | Mọi thay đổi trạng thái **phải** qua service; không có lối tắt từ route |
| **4. Database** (`postgres`) | Câu lệnh tham số hóa trong transaction | Ràng buộc kiểu dữ liệu, khóa dòng, commit/rollback | Dữ liệu bền vững + snapshot backup | `INTEGER` VND, `CHECK` số lượng ≥ 0, `audit_logs` chỉ `INSERT` |

### 2.2 Tầng 1 — Giao diện (`src/web`, Next.js 15)

- **Dữ liệu vào:** thao tác của 5 chức vụ trên màn hình nội bộ (mobile-first cho bếp và
  shipper) và lượt truy cập Landing Page công khai.
- **Dữ liệu xử lý:** form `UC-04` (số hộp, chi phí nguyên liệu), `UC-09` (khách hàng, combo
  và số lượng), `UC-14` (bấm `Nhận soạn đơn`), `UC-16` (số tiền thực thu, hình thức
  thanh toán), bộ lọc kỳ báo cáo `UC-32`.
- **Dữ liệu ra:** một yêu cầu HTTP JSON duy nhất tới `/api/<module>`; cookie phiên
  `HttpOnly` do `api` phát được trình duyệt tự gửi kèm (Server Component đọc qua header).
- **Ranh giới:** giao diện ẩn menu/nút theo quyền chỉ để dễ dùng — **không** phải lớp bảo
  mật. Ví dụ `Sale & CSKH` không hiển thị `cost_price` (`UC-02` TC-08), nhưng nếu họ gọi
  thẳng API vẫn bị `api` từ chối bằng `AUTH-002`.
- **Không bao giờ:** nhúng `DATABASE_URL`, tính tồn khả dụng, hay tự cộng hộp tặng combo.
  Các con số này lấy từ phản hồi của `api`.

### 2.3 Tầng 2 — Route & Middleware (`src/api`)

Thứ tự xử lý cố định cho **mọi** endpoint nghiệp vụ:

1. **AuthN — xác thực phiên:** đọc cookie `HttpOnly`, tra phiên còn hiệu lực, tài khoản
   chưa bị khóa (`UC-01` E4), chưa ngưng hoạt động. Thiếu/hết hạn → `401 AUTH-001`;
   tài khoản bị thu hồi phiên khi khóa (`UC-33` E9) → buộc về trang đăng nhập.
2. **Dựng `req.user`:** tổng hợp **multi-role** thành một bộ quyền duy nhất, mỗi quyền
   gắn `branchScope` (`Toàn hệ thống` hoặc đúng 1 chi nhánh). Đây là dữ liệu gốc cho mọi
   lần kiểm quyền phía sau.
3. **AuthZ 2 trục — `Role` × `Branch Scope`:** kiểm tra trên cặp *(chức vụ, phạm vi chi
   nhánh)* của **chính request**, không dựa vào tham số client gửi lên. Ví dụ `UC-04`
   lấy chi nhánh từ phạm vi chức vụ chứ không cho chọn tay chi nhánh khác. Vi phạm →
   `403 AUTH-002` + ghi `audit_logs` lần truy cập bị từ chối (nền `UC-34`), **không trả
   dữ liệu** (khớp TC-03, TC-62, TC-67).
4. **Validate payload:** trường bắt buộc, định dạng SĐT (`UC-09` E2), số lượng > 0
   (`UC-04` E2), tiền là **số nguyên VND** (không nhận số thực), `from <= to` cho kỳ báo
   cáo (`UC-32` E2), ngày nấu không ở tương lai. Sai → `422 VAL-001`..`VAL-005` (theo cột mã lỗi
   trong [bang-ma-loi.md](bang-ma-loi.md)) kèm `details[].field`.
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
| `inventoryService` | `UC-04`, `UC-06` | Gán chi nhánh theo quyền; tính `ngày nấu + hạn sản phẩm`; giá vốn thực tế `unit_cost = Math.round(material_cost / quantity)` (`INTEGER` VND, khớp TC-23 `3.906 VND/hộp`) — sổ quỹ `UC-04` vẫn ghi nguyên `material_cost`, `UC-32` tính giá vốn hàng bán theo `SUM(qty × unit_cost)`; loại lô quá hạn khỏi `Tồn khả dụng để bán` |
| `orderService` | `UC-09` | Tự cộng hộp tặng combo → `Hộp tính tiền` / `Hộp tặng kèm (0 VND)` / `Tổng số hộp thực xuất`; kiểm tồn **chỉ của 1 chi nhánh** (không cộng dồn Sài Gòn + Bảo Lộc); tự gắn `Freeship đơn đầu` khi SĐT chưa có đơn `Hoàn tất` (`Đã hủy` không tính); thiếu hàng → `Chờ mẻ mới`, không trừ tồn |
| `fulfillmentService` | `UC-14` | **Transaction:** khóa đơn chống soạn trùng (TC-56), khóa dòng lô `SELECT ... FOR UPDATE` theo FEFO, trừ đúng tổng số hộp gồm hộp tặng, ghi lịch sử xuất theo từng `lô × số hộp` để tính đúng giá vốn; tranh chấp lô cuối → chặn thao tác sau (TC-63) |
| `paymentService` | `UC-16` | Chặn thu trùng đơn `Đã thanh toán` (E3); ghi số thực thu (`Tiền mặt`/`Chuyển khoản`); chốt đơn `Hoàn tất` trong cùng transaction với ghi nhận doanh thu |
| `reportService` | `UC-32` | **Chỉ đọc.** Tổng hợp `Doanh thu thực thu − (Giá vốn gồm hộp tặng + Chi phí Bản sau bằng 0)`; tách `Sài Gòn` / `Bảo Lộc` / `Tổng`; gắn cảnh báo `"Có dữ liệu chi phí có thể chưa đủ trong kỳ"` theo E4 khi hao hụt/vận hành/marketing còn `0` |
| `auditService` | `UC-34` (nền) | Chỉ `INSERT`: người thao tác, chức vụ, chi nhánh, loại thao tác nhạy cảm, đối tượng, giá trị trước → sau. Không có API sửa/xóa cho bất kỳ chức vụ nào |

**Nguyên tắc dữ liệu trong service:**

- Mọi thao tác ảnh hưởng tồn kho/tiền chạy trong **một transaction**: hoặc tất cả cùng
  thành công, hoặc rollback sạch (không có lô trừ dở, không có doanh thu ghi một nửa).
- Tiền là `INTEGER` VND từ đầu vào đến báo cáo — không có `float`, không có sai số làm
  lệch phép chia lợi nhuận cho 5 founder.
- Ghi `audit_logs` nằm **trong** cùng transaction với thay đổi nghiệp vụ → không thể có
  thay đổi quyền/giá mà thiếu vết.

### 2.5 Tầng 4 — Database (`postgres`, PostgreSQL 16)

- **Kết nối:** pool `pg` trong `api` (giới hạn theo `max_connections`), không mở kết nối
  từ `web`.
- **Ràng buộc mức dữ liệu:** tiền `INTEGER` (VND); số lượng `CHECK (remaining_qty >= 0)`;
  khóa ngoại `branch_id` bắt buộc trên lô/đơn/quỹ để hai chi nhánh **độc lập hoàn toàn**
  (TC-29, TC-42, TC-62); `expiry_date` tính sẵn khi tạo lô để truy vấn FEFO không phải
  tính lại.
- **Index chính:** `(branch_id, product_id, expiry_date)` cho FEFO; `(branch_id,
  status, created_at)` cho danh sách đơn theo trạng thái; `(phone)` cho tra khách và
  `Freeship đơn đầu`; `(created_at)` cho kỳ báo cáo.
- **Append-only:** bảng `audit_logs` chỉ cấp quyền `INSERT`/`SELECT`, không `UPDATE`,
  không `DELETE` — kể cả tài khoản `Admin` cũng không có API viết đè (UC-34 E2).
- **Bền vững:** volume `data/` giữ dữ liệu; cron hằng đêm `pg_dump` đẩy bản sao ra ngoài
  VPS (Google Drive / Cloudflare R2 / Telegram) theo guardrail số 3.

### 2.6 Ví dụ luồng dữ liệu End-to-End — `UC-14` xuất kho FEFO

Thao tác: Bếp Sài Gòn bấm `Nhận soạn đơn` cho đơn combo 10 hộp (tặng 1 hộp → **11 hộp**),
tủ còn lô L01 (5 hộp, hạn 15/12) và L02 (60 hộp, hạn 18/12). Kỳ vọng = TC-59.

| Bước | Tầng | Dữ liệu cụ thể |
|---|---|---|
| 1 | **Giao diện** | `POST /api/orders/42/fulfill` kèm cookie phiên; body chỉ có `deliveryMethod`, `assigneeId`. Không gửi số hộp — UI không được quyết con số này |
| 2 | **Route** | AuthN xác nhận phiên Bếp & Kho; AuthZ cho `uc14.fulfill` với `branchScope = Sài Gòn`; validate `assigneeId` thuộc cùng chi nhánh; gắn `req.user` |
| 3 | **Service — mở transaction** | `BEGIN`; `SELECT ... FROM orders WHERE id = 42 FOR UPDATE` → khóa đơn, nếu đã có `fulfillment_owner` khác thì trả `BIZ` "Đang được [tên] soạn" (E1) |
| 4 | **Service — tính số hộp** | Đọc cấu hình combo → `Hộp tính tiền: 10` + `Hộp tặng kèm: 1` = **11 hộp** cần xuất |
| 5 | **Service — FEFO** | `SELECT ... FROM batches WHERE branch_id = 'SG' AND remaining_qty > 0 AND expiry_date >= today ORDER BY expiry_date ASC FOR UPDATE` → L01 trước, L02 sau; lô quá hạn bị loại (E2/TC-60) |
| 6 | **Service — trừ kho** | L01: `−5` (còn 0), L02: `−6` (còn 54); ghi 2 dòng lịch sử xuất `(order 42, L01, 5)` và `(order 42, L02, 6)` → giá vốn thực tế tính đúng theo từng lô |
| 7 | **Service — chuyển trạng thái** | Đơn → `Sẵn sàng giao`, gán `assigneeId`; `INSERT audit_logs` nếu có yếu tố nhạy cảm; `COMMIT` |
| 8 | **Database** | Dữ liệu bền vững: `batches.remaining_qty = 0 / 54`, 2 dòng `stock_movements`, `orders.status = ready` |
| 9 | **Phản hồi** | `200 { orderId: 42, status: "ready", allocations: [{ batchCode: "L01", qty: 5 }, { batchCode: "L02", qty: 6 }], totalQty: 11 }`; giao diện render lại tồn tủ lạnh và nút `Nhận soạn` chuyển sang khóa |

Nếu bước 6 thất bại (ví dụ đơn khác vừa lấy hết lô cuối — TC-63), toàn bộ transaction
rollback: không lô nào bị trừ, đơn giữ nguyên `Chờ soạn`, giao diện nhận lỗi yêu cầu tải
lại tồn kho.

---

## 3. Các tầng chưa cần ở bản đầu v1.0 và lý do cắt bỏ

Bối cảnh định lượng dùng để quyết định cắt: **5–20 người dùng nội bộ**, **3–4 mẻ nấu/tuần**
(63–64 hộp/mẻ), **~100–500 bản ghi/ngày**, 2 chi nhánh, **1 người** tự vibe code,
VPS **4 Core ARM64 – 24GB RAM**, ngân sách **~0 đ/tháng**.

| # | Tầng bị cắt | Vì sao chưa cần ở v1.0 | Cái gì thay thế đủ dùng ngay | Khi nào mở lại |
|---|---|---|---|---|
| 1 | **Redis Cache / Session Store phân tán** | Dữ liệu nóng rất nhỏ (tồn kho 1 chi nhánh ~ vài trăm dòng), PostgreSQL có sẵn shared buffer + OS page cache đủ nhanh cho vài chục request/phút. Session lưu trong PostgreSQL cho phép **thu hồi tức thì** khi khóa tài khoản (`UC-33` E9) — Redis phân tán còn làm việc này khó hơn | Next.js ISR + Cloudflare Free cache cho Landing Page/ảnh tĩnh; index đúng cho truy vấn nội bộ | Ngưỡng 1 ở Mục 4 |
| 2 | **Message Queue / Event Broker (RabbitMQ, Kafka, BullMQ)** | 8 UC Bản đầu đều **đồng bộ và cần kết quả ngay** (bếp bấm soạn phải biết đã trừ kho xong); chưa có tác vụ dài. Không có queue nghĩa là không có trạng thái "đang chờ xử lý" thứ hai để debug | Transaction đồng bộ trong `api`; cron nhẹ chạy `node-cron` gọi thẳng hàm service (đủ cho `UC-08`, `UC-24`, `UC-25` ở Bản sau) | Ngưỡng 2 ở Mục 4 |
| 3 | **Microservices (tách nhiều backend)** | Giao dịch FEFO `UC-14` và ghi `audit_logs` cần **ACID một CSDL**; tách service là chia transaction thành saga — cực dễ lệch tồn kho với đúng loại đơn hàng nhỏ, lặp lại hằng ngày. Đội 1 người phải gánh thêm service discovery, gọi mạng, deploy nhiều thành phần | **Modular Monolith**: một `api` Express nhưng thư mục `src/api/modules/<uc>` tách rõ ranh giới để sau này cắt ra nếu thật cần | Khi một tiến trình `api` không còn đủ (Ngưỡng 5–7 ở Mục 4) **và** đã có ranh giới module ổn định để cắt |
| 4 | **Read Replica / Data Warehouse cho báo cáo** | `UC-32` chỉ quét dữ liệu vài tháng gần nhất; vài chục nghìn dòng/năm với `SUM/GROUP BY` có index chỉ tốn vài ms — chưa đáng để thêm một node DB phải đồng bộ | Index theo `(branch_id, created_at)`; nếu chậm thì `MATERIALIZED VIEW` làm mới mỗi đêm là bước đệm trước khi mở replica | Ngưỡng 3 ở Mục 4 |
| 5 | **WebSocket / Realtime Server (Socket.io)** | Chống soạn trùng (`UC-14` E1) đã được giải quyết **cứng ở DB** bằng khóa dòng — không cần đẩy sự kiện realtime. Bếp và shipper thao tác thưa, tải lại danh sách 15–30 giây là đủ | `SELECT ... FOR UPDATE` + unique constraint `fulfillment_owner`; polling nhẹ | Ngưỡng 4 ở Mục 4 |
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
| 10 | **Số người dùng nội bộ hoạt động** | **> 20 tài khoản hoạt động** | **> 50 tài khoản** hoặc > 10 người đồng thời ở giờ cao điểm | Rà lại session store, cân nhắc Redis + tách đọc/ghi |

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

> 4 điểm nghi vấn đã **chốt ngày 2026-12-13** và áp dụng ngay từ Bản đầu v1.0.

- [x] **Cách làm tròn giá vốn thực tế:** `unit_cost = Math.round(material_cost / quantity)`,
      lưu `INTEGER` VND (ví dụ `250.000 / 64 = 3.906 VND/hộp`, khớp TC-23). Sổ quỹ `UC-04`
      vẫn ghi nguyên `material_cost`; báo cáo `UC-32` tính giá vốn hàng bán theo
      `SUM(qty × unit_cost)`.
- [x] **Thời hạn phiên & cookie:** sliding **7 ngày**, tối đa tuyệt đối **30 ngày**, tự gia
      hạn +7 ngày khi còn dưới 3 ngày; phiên lưu trong bảng `sessions` trên PostgreSQL để
      thu hồi tức thì khi khóa/đổi quyền (`UC-33` E9); cookie `HttpOnly; Secure; SameSite=Lax`.
      *(Dự phòng: rút xuống 12 giờ nếu bếp dùng máy tính bảng chung.)*
- [x] **Ngưỡng "sắp hết hạn":** hằng số `EXPIRY_WARNING_DAYS = 2`, tính theo ngày múi giờ
      `Asia/Ho_Chi_Minh`, dùng chung cho `UC-06` và `UC-08`: `days_left < 0` → `Đã quá hạn`,
      `0 ≤ days_left ≤ 2` → `Sắp hết hạn`, `days_left > 2` → `Còn hạn`.
- [x] **Reverse proxy:** chốt **Caddy** (`caddy:2-alpine`, `linux/arm64`) — `Caddyfile` ~10
      dòng, tự cấp và gia hạn SSL/TLS khớp Cloudflare Full (Strict), không cần certbot.
- [ ] **Chi tiết bảng & index** đang chờ `docs/database/so-do.md` chốt để đồng bộ với Mục 2.5.
