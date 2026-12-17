# Sơ đồ tuần tự — Thu tiền đơn hàng & chốt Thẻ tích điểm

| | |
|---|---|
| **Mã UC** | `UC-16` — Thu tiền đơn hàng |
| **Endpoint** | `POST /api/orders/:id/payments` |
| **Dấu hiệu phức tạp** | **1** — xử lý tiền bạc (ghi `order_payments`), đổi trạng thái đơn, ghi sổ cái Thẻ tích điểm (`customer_loyalty_ledgers`) + cập nhật `customers`, ghi `audit_logs` |
| **Quyền được gọi** | `ADMIN` · `SHIPPER` (chỉ đơn được phân công) · `BRANCH_OPS` (đúng chi nhánh, chỉ đơn `SELF_PICKUP`); `SALE_CSKH`/`ACCOUNTANT` → `403 AUTH-002` |
| **Bảng DB tác động** | `order_payments` (INSERT), `orders` (UPDATE), `order_status_histories` (INSERT), `customer_loyalty_ledgers` (INSERT), `customers` (UPDATE), `audit_logs` (INSERT) |
| **Nguồn đối chiếu** | [api.md §2.7](../api.md) · [use-case.md `UC-16`](../usecase/use-case.md) · [bang-ma-loi.md](../bang-ma-loi.md) · [database/so-do.md §3.14, §3.16](../database/so-do.md) |

> **Xem hình:** copy khối `mermaid` bên dưới, dán vào <https://mermaid.live> (tab *Code*).

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Trình duyệt (src/web)
    participant API as API (src/api · Express)
    participant DB as Cơ sở dữ liệu (PostgreSQL 16)

    Browser->>API: POST /api/orders/:id/payments (Cookie JWT ncg_access · JSON body)
    Note over API: AuthN → AuthZ → Validate

    API->>DB: Xác thực JWT (JWT_SECRET) & kiểm tra trạng thái phiên/tài khoản
    alt Chưa đăng nhập hoặc phiên hết hạn
        API-->>Browser: 401 AUTH-001 (X-Trace-Id)
    else Không đủ quyền, shipper thu đơn người khác, hoặc BRANCH_OPS thu đơn không phải SELF_PICKUP
        API->>DB: INSERT audit_logs (AUTH_DENIED)
        API-->>Browser: 403 AUTH-002 (X-Trace-Id)
    end

    alt Thiếu payment_method hoặc sai giá trị enum
        API-->>Browser: 400 VAL-001
    else amount_paid_vnd <= 0
        API-->>Browser: 422 VAL-003
    end

    rect rgb(235, 245, 255)
        Note over API,DB: MỞ GIAO DỊCH — BEGIN
        API->>DB: BEGIN

        API->>DB: SELECT orders WHERE id FOR UPDATE
        alt Không tìm thấy đơn hoặc đã xóa mềm
            API->>DB: ROLLBACK
            API-->>Browser: 404 APP-002
        else payment_status đã là PAID
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-008
        else Trạng thái đơn không cho thu tiền (CANCELLED, WAITING_NEXT_BATCH)
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-007
        else Hợp lệ — tiếp tục
            API->>DB: INSERT order_payments (payment_method, amount_paid_vnd, paid_at, note)
            API->>DB: UPDATE orders SET payment_status = PAID, status = COMPLETED
            API->>DB: INSERT order_status_histories (from_status → COMPLETED)

            opt customer_id IS NOT NULL
                API->>DB: SELECT customers WHERE id FOR UPDATE
                Note over API: Đếm paid_quantity của Sữa chua nếp cẩm (không tính hộp tặng combo và hộp tặng tích điểm)

                alt Tổng paid_quantity < 5 hũ (E7)
                    Note over API: Không ghi sổ cái — thẻ tích điểm giữ nguyên
                else Đơn thứ 5 đủ điều kiện (loyalty_bonus_quantity = 2 và thẻ đang 4/5)
                    API->>DB: INSERT customer_loyalty_ledgers (EARN +1)
                    API->>DB: INSERT customer_loyalty_ledgers (REDEEM -5)
                    API->>DB: UPDATE customers SET loyalty_stamp_count = 0
                    API->>DB: INSERT audit_logs (LOYALTY_EARNED, LOYALTY_REDEEMED)
                else Đơn thường >= 5 hũ (thẻ tối đa 4/5)
                    API->>DB: INSERT customer_loyalty_ledgers (EARN +1)
                    API->>DB: UPDATE customers SET loyalty_stamp_count = loyalty_stamp_count + 1
                    API->>DB: INSERT audit_logs (LOYALTY_EARNED)
                end
            end

            alt Lỗi ghi CSDL hoặc timeout
                API->>DB: ROLLBACK
                API-->>Browser: 500 DB-001 (X-Trace-Id)
            else Ghi thành công
                API->>DB: COMMIT
                Note over API,DB: ĐÓNG GIAO DỊCH — COMMIT
                API-->>Browser: 201 Created { id, payment_status: PAID, status: COMPLETED, payment, loyalty }
            end
        end
    end
```

## Điểm chốt giao dịch & ngoại lệ chính

- **Đây là thời điểm duy nhất số dư Thẻ tích điểm thay đổi** (`UC-09` tạo đơn chỉ gắn `loyalty_bonus_quantity`, chưa cộng/trừ điểm).
- **Đơn thứ 5:** ghi **cặp bút toán `EARN (+1)` + `REDEEM (-5)` trong cùng transaction** để `loyalty_stamp_count` chốt `0` (không cộng dồn thành `1/5`).
- **Nhánh ngoại lệ E8:** đơn có `loyalty_bonus_quantity = 2` nhưng lúc chốt thẻ đã rời `4/5` → **không** ghi `REDEEM`, chỉ ghi `EARN (+1)` nếu còn đủ 5 hũ, phần hộp tặng coi như hàng tặng không tính điểm và ghi cảnh báo vào `audit_logs` (`UC-34`).
- **`SELECT customers ... FOR UPDATE`** bắt buộc để hai máy không cùng chốt 1 lần tích cho một khách.
- **Ngoại lệ:** `400 VAL-001`, `422 VAL-003`, `404 APP-002`, `409 BIZ-007/BIZ-008`, `500 DB-001`.
