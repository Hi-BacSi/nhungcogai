# Sơ đồ tuần tự — Tạo đơn hàng mới

| | |
|---|---|
| **Mã UC** | `UC-09` — Tạo, cập nhật và hủy đơn hàng |
| **Endpoint** | `POST /api/orders` |
| **Dấu hiệu phức tạp** | **1** — ghi nhiều bảng liên tiếp trong 1 giao dịch (`orders`, `order_items`, `order_status_histories`, `customers`) + kiểm tra tồn kho FEFO + luật Thẻ tích điểm |
| **Quyền được gọi** | `ADMIN` · `SALE_CSKH` (đúng chi nhánh) — vai trò khác `403 AUTH-002` |
| **Bảng DB tác động** | `customers` (upsert + `FOR UPDATE`), `orders`, `order_items`, `order_status_histories` — đọc `branches`, `products`, `product_combos`, `production_batches`, `customer_loyalty_ledgers` |
| **Nguồn đối chiếu** | [api.md §2.5](../api.md) · [use-case.md `UC-09`](../usecase/use-case.md) · [bang-ma-loi.md](../bang-ma-loi.md) · [database/so-do.md](../database/so-do.md) |

> **Xem hình:** copy khối `mermaid` bên dưới, dán vào <https://mermaid.live> (tab *Code*).

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Trình duyệt (src/web)
    participant API as API (src/api · Express)
    participant DB as Cơ sở dữ liệu (PostgreSQL 16)

    Browser->>API: POST /api/orders (Cookie JWT ncg_access · JSON body)
    Note over API: AuthN → AuthZ → Validate (đúng thứ tự middleware)

    API->>DB: Xác thực JWT (JWT_SECRET) & kiểm tra trạng thái phiên/tài khoản
    alt Chưa đăng nhập hoặc phiên hết hạn
        API-->>Browser: 401 AUTH-001 (X-Trace-Id)
    else Không đủ quyền theo chức vụ hoặc chi nhánh
        API->>DB: INSERT audit_logs (AUTH_DENIED)
        API-->>Browser: 403 AUTH-002 (X-Trace-Id)
    end

    alt Thiếu trường bắt buộc hoặc SĐT sai định dạng
        API-->>Browser: 400 VAL-001 / 400 VAL-002 (details[].field)
    else Số lượng hoặc giá <= 0
        API-->>Browser: 422 VAL-003
    else Ngày hẹn giao nằm trong quá khứ
        API-->>Browser: 422 VAL-004
    end

    rect rgb(235, 245, 255)
        Note over API,DB: MỞ GIAO DỊCH — BEGIN
        API->>DB: BEGIN

        API->>DB: SELECT branches · products · product_combos
        alt Không tìm thấy branch/product/combo hoặc đã xóa mềm
            API->>DB: ROLLBACK
            API-->>Browser: 404 APP-002
        else Chi nhánh NOT_OPENED hoặc PAUSED
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-003
        else SĐT đã có đơn WAITING_PREP cùng ngày cùng chi nhánh
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-011
        else Luật Thẻ tích điểm không thỏa (không ở 4/5 hoặc đã có đơn mở gắn quà)
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-012
        else Đơn không đủ 5 hũ Sữa chua nếp cẩm trả tiền hoặc cố đổi > 1 lần
            API->>DB: ROLLBACK
            API-->>Browser: 422 BIZ-013
        else Hợp lệ — tiếp tục trong cùng transaction
            API->>DB: SELECT customers WHERE phone FOR UPDATE (upsert hồ sơ, đọc loyalty_stamp_count)
            API->>DB: SELECT orders COMPLETED với delivery_method = INTERNAL_BIKE (xét Freeship đơn đầu)
            Note over API: Tính tổng thực xuất = paid_quantity + combo_bonus + loyalty_bonus
            API->>DB: SELECT production_batches WHERE expires_at > NOW() AND remaining_quantity > 0

            alt Tồn khả dụng còn hạn không đủ và allow_wait_next_batch = false
                API->>DB: ROLLBACK
                API-->>Browser: 409 BIZ-004
            else Đủ tồn, hoặc thiếu nhưng khách hẹn mẻ sau
                API->>DB: INSERT orders (WAITING_PREP hoặc WAITING_NEXT_BATCH)
                API->>DB: INSERT order_items (chụp giá bán, giá vốn tham chiếu, combo_bonus, loyalty_bonus)
                API->>DB: INSERT order_status_histories (from_status = NULL)
                Note over API,DB: Lúc tạo đơn KHÔNG ghi customer_loyalty_ledgers — số dư giữ nguyên 4/5

                alt Lỗi ghi CSDL hoặc timeout
                    API->>DB: ROLLBACK
                    API-->>Browser: 500 DB-001 (X-Trace-Id)
                else Ghi thành công toàn bộ
                    API->>DB: COMMIT
                    Note over API,DB: ĐÓNG GIAO DỊCH — COMMIT
                    API-->>Browser: 201 Created { order, items, totals, loyalty } (X-Trace-Id)
                end
            end
        end
    end
```

## Điểm chốt giao dịch & ngoại lệ chính

- **`BEGIN`** mở ngay sau `Validate`; **`COMMIT`** chỉ sau khi đủ 3 bảng ghi (`orders` + `order_items` + `order_status_histories`).
- **Khóa dòng:** `customers ... FOR UPDATE` để 2 máy không cùng tạo đơn đổi thưởng cho 1 khách.
- **Hai trạng thái hợp lệ:** `WAITING_PREP` (đủ tồn) và `WAITING_NEXT_BATCH` (thiếu tồn nhưng khách đồng ý hẹn) — **không trừ kho ở bước này**, việc trừ kho là `allocate-fefo` / `counter-sales`.
- **Ngoại lệ:** `400 VAL-001/VAL-002`, `422 VAL-003/VAL-004/BIZ-013`, `404 APP-002`, `409 BIZ-003/BIZ-004/BIZ-011/BIZ-012`, `500 DB-001` — mọi nhánh đều `ROLLBACK` trước khi trả về.
