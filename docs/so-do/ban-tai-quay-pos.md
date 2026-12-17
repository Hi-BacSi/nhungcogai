# Sơ đồ tuần tự — Bán trực tiếp tại quầy (POS `SCR-10`)

| | |
|---|---|
| **Mã UC** | `UC-09` + `UC-14` + `UC-16` (gộp 3 UC trong 1 giao dịch) |
| **Endpoint** | `POST /api/orders/counter-sales` |
| **Dấu hiệu phức tạp** | **1** — tạo đơn + trừ tồn FEFO + thu tiền + chốt Thẻ tích điểm, xử lý tiền bạc, ghi 7 bảng trong 1 giao dịch |
| **Quyền được gọi** | `ADMIN` · hoặc tài khoản **kiêm đồng thời** `SALE_CSKH` + `BRANCH_OPS` cùng 1 chi nhánh; vai trò đơn lẻ → `403 AUTH-002` |
| **Bảng DB tác động** | `orders`, `order_items`, `order_status_histories`, `production_batches` (UPDATE), `batch_allocations`, `order_payments`, `customer_loyalty_ledgers`, `customers` (UPDATE), `audit_logs` |
| **Nguồn đối chiếu** | [api.md §2.5](../api.md) · [use-case.md `UC-09`](../usecase/use-case.md) nhánh POS · [use-case.md `UC-14`](../usecase/use-case.md) · [use-case.md `UC-16`](../usecase/use-case.md) · [bang-ma-loi.md](../bang-ma-loi.md) · [database/so-do.md](../database/so-do.md) |

> **Xem hình:** copy khối `mermaid` bên dưới, dán vào <https://mermaid.live> (tab *Code*).

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Trình duyệt (src/web)
    participant API as API (src/api · Express)
    participant DB as Cơ sở dữ liệu (PostgreSQL 16)

    Browser->>API: POST /api/orders/counter-sales (Cookie JWT ncg_access · JSON body)
    Note over API: AuthN → AuthZ → Validate

    API->>DB: Xác thực JWT (JWT_SECRET) & kiểm tra trạng thái phiên/tài khoản
    alt Chưa đăng nhập hoặc phiên hết hạn
        API-->>Browser: 401 AUTH-001 (X-Trace-Id)
    else Không phải ADMIN và không kiêm đồng thời SALE_CSKH + BRANCH_OPS cùng chi nhánh
        API->>DB: INSERT audit_logs (AUTH_DENIED)
        API-->>Browser: 403 AUTH-002 (X-Trace-Id)
    end

    alt Thiếu trường bắt buộc hoặc SĐT sai định dạng (khi is_walk_in = false)
        API-->>Browser: 400 VAL-001 / 400 VAL-002
    else Số lượng <= 0 hoặc amount_paid_vnd <= 0
        API-->>Browser: 422 VAL-003
    end

    rect rgb(235, 245, 255)
        Note over API,DB: MỞ GIAO DỊCH — BEGIN
        API->>DB: BEGIN

        API->>DB: SELECT branches · products · product_combos
        alt Không tìm thấy bản ghi hoặc đã xóa mềm
            API->>DB: ROLLBACK
            API-->>Browser: 404 APP-002
        else Chi nhánh NOT_OPENED hoặc PAUSED
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-003
        else Hợp lệ — tiếp tục
            opt is_walk_in = false (khách có SĐT)
                API->>DB: SELECT customers WHERE phone FOR UPDATE
                alt Không ở 4/5 lần hoặc đã có đơn mở gắn quà
                    API->>DB: ROLLBACK
                    API-->>Browser: 409 BIZ-012
                else Đơn dưới 5 hũ trả tiền hoặc cố đổi > 1 lần
                    API->>DB: ROLLBACK
                    API-->>Browser: 422 BIZ-013
                else Đủ điều kiện đổi thưởng (tự bật +2 hũ)
                    API->>DB: Đọc loyalty_stamp_count đã khóa dòng
                end
            end

            Note over API: Tổng thực xuất = paid_quantity + combo_bonus + loyalty_bonus
            API->>DB: SELECT production_batches WHERE branch_id AND expires_at > NOW() AND remaining_quantity > 0 ORDER BY expires_at ASC FOR UPDATE

            alt Tổng tồn khả dụng còn hạn không đủ
                API->>DB: ROLLBACK
                API-->>Browser: 409 BIZ-004
            else Xung đột đồng thời trên lô cuối
                API->>DB: ROLLBACK
                API-->>Browser: 409 BIZ-005
            else Đủ tồn FEFO — ghi sổ nguyên tử
                API->>DB: INSERT orders (SELF_PICKUP, COMPLETED, PAID) + INSERT order_items
                API->>DB: INSERT order_status_histories
                API->>DB: UPDATE production_batches SET remaining_quantity = remaining_quantity - quantity
                API->>DB: INSERT batch_allocations (OUTBOUND, chụp unit_actual_cost_vnd)
                API->>DB: INSERT order_payments (CASH hoặc BANK_TRANSFER, amount_paid_vnd)
                opt customer_id IS NOT NULL và paid_quantity sữa chua nếp cẩm >= 5
                    API->>DB: INSERT customer_loyalty_ledgers (EARN +1, hoặc EARN +1 và REDEEM -5 nếu đơn thứ 5)
                    API->>DB: UPDATE customers SET loyalty_stamp_count (0 khi đơn thứ 5)
                end
                API->>DB: INSERT audit_logs (INVENTORY_ALLOCATED, LOYALTY_EARNED, LOYALTY_REDEEMED)

                alt Lỗi ghi CSDL hoặc thanh toán lỗi giữa chừng
                    API->>DB: ROLLBACK
                    API-->>Browser: 500 DB-001 (X-Trace-Id)
                else Toàn bộ ghi thành công
                    API->>DB: COMMIT
                    Note over API,DB: ĐÓNG GIAO DỊCH — COMMIT
                    API-->>Browser: 201 Created { order, items, payment, totals, loyalty }
                end
            end
        end
    end
```

## Điểm chốt giao dịch & ngoại lệ chính

- **Một giao dịch duy nhất** cho 3 UC: tạo đơn `SELF_PICKUP` → trừ kho FEFO (gồm hộp tặng combo **và** hộp tặng tích điểm) → chốt `PAID`/`COMPLETED` + sổ cái tích điểm.
- **Khách vãng lai** (`is_walk_in = true`): `customer_id = NULL`, **bỏ qua** `customers` và `customer_loyalty_ledgers`, không ảnh hưởng `Freeship đơn đầu`.
- **Thứ tự khóa dòng:** `customers` trước `production_batches` → tránh deadlock khi 2 quầy thao tác đồng thời.
- **Ngoại lệ:** `400 VAL-001/VAL-002`, `422 VAL-003`, `404 APP-002`, `409 BIZ-003/BIZ-004/BIZ-005/BIZ-012`, `422 BIZ-013`, `500 DB-001` — đều `ROLLBACK` hoàn nguyên cả tồn kho lẫn điểm tích.
