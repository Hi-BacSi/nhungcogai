# Sơ đồ tuần tự — Xuất kho FEFO & chuyển sẵn sàng giao

| | |
|---|---|
| **Mã UC** | `UC-14` — Soạn và giao đơn hàng |
| **Endpoint** | `POST /api/orders/:id/allocate-fefo` |
| **Dấu hiệu phức tạp** | **1** — ghi giảm tồn `production_batches` + ghi `batch_allocations` + đổi trạng thái `orders` + lịch sử, khóa dòng trên nhiều lô FEFO |
| **Quyền được gọi** | `ADMIN` · `BRANCH_OPS` (đúng chi nhánh) — vai trò khác `403 AUTH-002` |
| **Bảng DB tác động** | `production_batches` (UPDATE), `batch_allocations` (INSERT `OUTBOUND`), `orders` (UPDATE), `order_status_histories` (INSERT), `audit_logs` (INSERT) |
| **Nguồn đối chiếu** | [api.md §2.6](../api.md) · [use-case.md `UC-14`](../usecase/use-case.md) · [bang-ma-loi.md](../bang-ma-loi.md) · [database/so-do.md §3.13](../database/so-do.md) |

> **Xem hình:** copy khối `mermaid` bên dưới, dán vào <https://mermaid.live> (tab *Code*).

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Trình duyệt (src/web)
    participant API as API (src/api · Express)
    participant DB as Cơ sở dữ liệu (PostgreSQL 16)

    Browser->>API: POST /api/orders/:id/allocate-fefo (Cookie JWT ncg_access · JSON body)
    Note over API: AuthN → AuthZ → Validate

    API->>DB: Xác thực JWT (JWT_SECRET) & kiểm tra trạng thái phiên/tài khoản
    alt Chưa đăng nhập hoặc phiên hết hạn
        API-->>Browser: 401 AUTH-001 (X-Trace-Id)
    else Không đủ quyền theo chức vụ hoặc chi nhánh
        API->>DB: INSERT audit_logs (AUTH_DENIED)
        API-->>Browser: 403 AUTH-002 (X-Trace-Id)
    end

    alt delivery_method sai giá trị enum
        API-->>Browser: 400 VAL-001
    end

    rect rgb(235, 245, 255)
        Note over API,DB: MỞ GIAO DỊCH — BEGIN
        API->>DB: BEGIN

        API->>DB: SELECT orders WHERE id FOR UPDATE
        alt Không tìm thấy đơn hoặc đã xóa mềm
            API->>DB: ROLLBACK
            API-->>Browser: 404 APP-002
        else Đơn không ở PREPARING (sai trình tự trạng thái)
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-007
        else delivery_method = INTERNAL_BIKE nhưng chi nhánh chưa có shipper hoạt động
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-009
        else Hợp lệ — tiếp tục
            API->>DB: SELECT order_items (tổng thực xuất = paid_quantity + combo_bonus + loyalty_bonus)
            API->>DB: SELECT production_batches WHERE branch_id AND expires_at > NOW() AND remaining_quantity > 0 ORDER BY expires_at ASC FOR UPDATE

            alt Tổng tồn khả dụng còn hạn không đủ
                API->>DB: ROLLBACK
                API-->>Browser: 409 BIZ-004
            else Xung đột đồng thời trên lô cuối (BIZ-005)
                API->>DB: ROLLBACK
                API-->>Browser: 409 BIZ-005
            else Đủ tồn — chia trừ theo FEFO
                API->>DB: UPDATE production_batches SET remaining_quantity = remaining_quantity - quantity (lô 1)
                API->>DB: UPDATE production_batches SET remaining_quantity = remaining_quantity - quantity (lô 2 nếu lô 1 không đủ)
                API->>DB: INSERT batch_allocations (OUTBOUND, chụp unit_actual_cost_vnd từng lô)
                API->>DB: UPDATE orders SET status = READY_FOR_DELIVERY, delivery_method, assigned_shipper_user_id
                API->>DB: INSERT order_status_histories (PREPARING → READY_FOR_DELIVERY)
                API->>DB: INSERT audit_logs (INVENTORY_ALLOCATED)

                alt Lỗi ghi CSDL hoặc timeout
                    API->>DB: ROLLBACK
                    API-->>Browser: 500 DB-001 (X-Trace-Id)
                else Ghi thành công
                    API->>DB: COMMIT
                    Note over API,DB: ĐÓNG GIAO DỊCH — COMMIT
                    API-->>Browser: 200 OK { id, status: READY_FOR_DELIVERY, allocations } (X-Trace-Id)
                end
            end
        end
    end
```

## Điểm chốt giao dịch & ngoại lệ chính

- **`ORDER BY expires_at ASC`** + `FOR UPDATE` là cách duy nhất bảo đảm FEFO và chống 2 đơn cùng rút lô cuối (`BIZ-005`).
- **Chụp cứng giá vốn:** `batch_allocations.unit_actual_cost_vnd` lấy từ lô tại thời điểm xuất, không tính lại sau này.
- **Ngoại lệ:** `400 VAL-001`, `404 APP-002`, `409 BIZ-004/BIZ-005/BIZ-007/BIZ-009`, `500 DB-001`.
