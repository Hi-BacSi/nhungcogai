# Sơ đồ tuần tự — Nhập hoàn kho FEFO (đơn giao thất bại)

| | |
|---|---|
| **Mã UC** | `UC-14` — Soạn và giao đơn hàng (nhánh E6: giao thất bại nhưng hàng còn nguyên, còn hạn) |
| **Endpoint** | `POST /api/orders/:id/restock` |
| **Dấu hiệu phức tạp** | **1** — cộng lại tồn `production_batches` + ghi `batch_allocations` (`RETURN_RESTOCK`) + ghi nhật ký, đối chiếu ngược đúng lô đã xuất |
| **Quyền được gọi** | `ADMIN` · `BRANCH_OPS` (đúng chi nhánh) — vai trò khác `403 AUTH-002` |
| **Bảng DB tác động** | `production_batches` (cộng lại), `batch_allocations` (INSERT `RETURN_RESTOCK`), `audit_logs` (INSERT `INVENTORY_RETURNED`) — đọc `orders`, `order_items` |
| **Nguồn đối chiếu** | [api.md §2.6](../api.md) · [use-case.md `UC-14`](../usecase/use-case.md) E6 · [bang-ma-loi.md](../bang-ma-loi.md) · [database/so-do.md §3.13](../database/so-do.md) |

> **Xem hình:** copy khối `mermaid` bên dưới, dán vào <https://mermaid.live> (tab *Code*).

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Trình duyệt (src/web)
    participant API as API (src/api · Express)
    participant DB as Cơ sở dữ liệu (PostgreSQL 16)

    Browser->>API: POST /api/orders/:id/restock (Cookie JWT ncg_access · JSON body note?)
    Note over API: AuthN → AuthZ → Validate

    API->>DB: Xác thực JWT (JWT_SECRET) & kiểm tra trạng thái phiên/tài khoản
    alt Chưa đăng nhập hoặc phiên hết hạn
        API-->>Browser: 401 AUTH-001 (X-Trace-Id)
    else Không đủ quyền theo chức vụ hoặc chi nhánh
        API->>DB: INSERT audit_logs (AUTH_DENIED)
        API-->>Browser: 403 AUTH-002 (X-Trace-Id)
    end

    alt note sai kiểu
        API-->>Browser: 400 VAL-001
    end

    rect rgb(235, 245, 255)
        Note over API,DB: MỞ GIAO DỊCH — BEGIN
        API->>DB: BEGIN

        API->>DB: SELECT orders WHERE id FOR UPDATE
        alt Không tìm thấy đơn hoặc đã xóa mềm
            API->>DB: ROLLBACK
            API-->>Browser: 404 APP-002
        else Đơn không ở DELIVERY_FAILED hoặc đã hoàn kho rồi
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-007
        else Hợp lệ — tiếp tục
            API->>DB: SELECT batch_allocations WHERE order_item_id IN (...) AND allocation_type = OUTBOUND
            Note over API: Mỗi dòng cho biết đã xuất bao nhiêu hộp từ lô nào

            API->>DB: SELECT production_batches WHERE id IN (các lô đã xuất) FOR UPDATE

            alt Không còn dòng xuất kho nào để hoàn
                API->>DB: ROLLBACK
                API-->>Browser: 409 BIZ-007
            else Có dòng xuất — cộng trả đúng lô gốc
                API->>DB: UPDATE production_batches SET remaining_quantity = remaining_quantity + quantity
                API->>DB: INSERT batch_allocations (RETURN_RESTOCK, quantity, giữ unit_actual_cost_vnd gốc)
                API->>DB: INSERT audit_logs (INVENTORY_RETURNED, note)

                alt Lỗi ghi CSDL hoặc timeout
                    API->>DB: ROLLBACK
                    API-->>Browser: 500 DB-001 (X-Trace-Id)
                else Ghi thành công
                    API->>DB: COMMIT
                    Note over API,DB: ĐÓNG GIAO DỊCH — COMMIT
                    API-->>Browser: 200 OK { id, restocked_quantity, allocations } (X-Trace-Id)
                end
            end
        end
    end
```

## Điểm chốt giao dịch & ngoại lệ chính

- **Hoàn đúng lô gốc** chứ không tạo lô mới: đọc `batch_allocations` `OUTBOUND` để biết lô nào đã xuất bao nhiêu, rồi cộng trả tương ứng.
- **`api.md` ghi rõ `fail-delivery` không tự hoàn kho** — hoàn kho là thao tác chủ động riêng của người vận hành (`restock`), để còn phân biệt hàng vỡ/hỏng (ghi `UC-07`) với hàng nguyên vẹn.
- **Ngoại lệ:** `400 VAL-001`, `404 APP-002`, `409 BIZ-007`, `500 DB-001`.
