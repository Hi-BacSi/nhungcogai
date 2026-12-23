# Sơ đồ tuần tự — Hủy đơn hàng

| | |
|---|---|
| **Mã UC** | `UC-09` — Tạo, cập nhật và hủy đơn hàng · `UC-37` — Nhập tay đơn hàng lịch sử |
| **Endpoint** | `POST /api/orders/:id/cancel` (2 nhánh quyền: đơn `UNPAID` và đơn `PAID`) |
| **Dấu hiệu phức tạp** | **1** — đổi trạng thái đơn + hoàn kho FEFO (`production_batches` + `batch_allocations`) + hoàn sổ cái Thẻ tích điểm + ghi nhật ký, xử lý tiền bạc |
| **Quyền được gọi** | Đơn `UNPAID`: `ADMIN` · `SALE_CSKH` (đúng chi nhánh). Đơn `PAID`: **chỉ `ADMIN`** và **bắt buộc `reason`** |
| **Bảng DB tác động** | `orders` (UPDATE), `order_status_histories`, `production_batches` (cộng lại), `batch_allocations` (`RETURN_RESTOCK`), `customers` (UPDATE), `customer_loyalty_ledgers`, `audit_logs` |
| **Nguồn đối chiếu** | [api.md §2.5](../api.md) · [use-case.md `UC-09`](../usecase/use-case.md) E9 · [use-case.md `UC-37`](../usecase/use-case.md) · [bang-ma-loi.md](../bang-ma-loi.md) · [database/so-do.md §3.16 & §5D](../database/so-do.md) |

> **Xem hình:** copy khối `mermaid` bên dưới, dán vào <https://mermaid.live> (tab *Code*).

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Trình duyệt (src/web)
    participant API as API (src/api · Express)
    participant DB as Cơ sở dữ liệu (PostgreSQL 16)

    Browser->>API: POST /api/orders/:id/cancel (Cookie JWT ncg_access · JSON body reason?)
    Note over API: AuthN → AuthZ sơ bộ → Validate

    API->>DB: Xác thực JWT (JWT_SECRET) & kiểm tra trạng thái phiên/tài khoản
    alt Chưa đăng nhập hoặc phiên hết hạn
        API-->>Browser: 401 AUTH-001 (X-Trace-Id)
    else Chức vụ hoặc chi nhánh không hợp lệ
        API->>DB: INSERT audit_logs (AUTH_DENIED)
        API-->>Browser: 403 AUTH-002 (X-Trace-Id)
    end

    alt reason dài quá giới hạn hoặc sai kiểu
        API-->>Browser: 400 VAL-001
    end

    rect rgb(235, 245, 255)
        Note over API,DB: MỞ GIAO DỊCH — BEGIN
        API->>DB: BEGIN

        API->>DB: SELECT orders WHERE id FOR UPDATE
        alt Không tìm thấy đơn hoặc đã xóa mềm
            API->>DB: ROLLBACK
            API-->>Browser: 404 APP-002
        else Đơn đã CANCELLED hoặc trạng thái không cho hủy
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-007
        else Đơn PAID nhưng người hủy không phải ADMIN
            API->>DB: ROLLBACK
            API->>DB: INSERT audit_logs (AUTH_DENIED)
            API-->>Browser: 403 AUTH-002
        else Đơn PAID và bỏ trống reason
            API->>DB: ROLLBACK
            API-->>Browser: 422 BIZ-010
        else Hợp lệ — tiếp tục trong cùng transaction
            opt Đơn đã xuất kho FEFO, chưa hoàn và is_historical = false
                API->>DB: SELECT production_batches WHERE id IN (các lô đã xuất) FOR UPDATE
                API->>DB: UPDATE production_batches SET remaining_quantity = remaining_quantity + quantity
                API->>DB: INSERT batch_allocations (RETURN_RESTOCK, giữ unit_actual_cost_vnd)
                API->>DB: INSERT audit_logs (INVENTORY_RETURNED)
            end

            Note over API,DB: Đơn lịch sử (is_historical = true · UC-37): luôn PAID (chỉ ADMIN, bắt buộc reason), KHÔNG hoàn FEFO, KHÔNG đảo sổ quỹ cashbook_entries; hủy xong tự loại khỏi UC-32

            opt Đơn PAID và đã có dòng customer_loyalty_ledgers
                API->>DB: SELECT customers WHERE id FOR UPDATE
                API->>DB: INSERT customer_loyalty_ledgers (REDEEM_REVERT +5 nếu đơn có hộp tặng tích điểm)
                API->>DB: INSERT customer_loyalty_ledgers (EARN_REVERT -1 nếu đơn đã tích 1 lần)
                alt Số dư sau khi hoàn bị kẹp tại 0
                    API->>DB: INSERT audit_logs (LOYALTY_REVERT_CLAMPED)
                else Hoàn điểm bình thường
                    API->>DB: INSERT audit_logs (LOYALTY_REVERTED)
                end
                API->>DB: UPDATE customers SET loyalty_stamp_count (không âm)
                API->>DB: INSERT audit_logs (ORDER_PAID_CANCELLED, reason)
            end

            API->>DB: UPDATE orders SET status = CANCELLED
            API->>DB: INSERT order_status_histories (from_status → CANCELLED, reason)

            alt Lỗi ghi CSDL hoặc timeout
                API->>DB: ROLLBACK
                API-->>Browser: 500 DB-001 (X-Trace-Id)
            else Ghi thành công
                API->>DB: COMMIT
                Note over API,DB: ĐÓNG GIAO DỊCH — COMMIT
                API-->>Browser: 200 OK { id, status: CANCELLED, loyalty_reverted } (X-Trace-Id)
            end
        end
    end
```

## Điểm chốt giao dịch & ngoại lệ chính

- **Hai nhánh quyền** quyết định bên trong transaction (vì phải đọc `payment_status` của đơn trước): đơn `UNPAID` → `SALE_CSKH` được; đơn `PAID` → chỉ `ADMIN` + bắt buộc `reason`.
- **Hoàn kho bằng bút toán mới** (`RETURN_RESTOCK`), không sửa dòng `OUTBOUND` cũ — bảng `batch_allocations` là append-only.
- **Thứ tự khóa dòng:** `orders` → `production_batches` → `customers` (nhất quán với `counter-sales` để tránh deadlock).
- **Nhánh đơn lịch sử (`UC-37`, `is_historical = true`):** bỏ qua hoàn kho FEFO (`production_batches`/`batch_allocations`) và không tạo bút toán đảo sổ quỹ (`cashbook_entries`/`cod_remittances`); vẫn hoàn tem tích điểm nếu đơn đã tích (có kiểm soát `OPENING_BALANCE`) và ghi `order_status_histories`; sau khi `status = 'CANCELLED'`, đơn bị loại khỏi `rev` và `hist_cogs` của `UC-32`.
- **Ngoại lệ:** `400 VAL-001`, `404 APP-002`, `403 AUTH-002`, `409 BIZ-007`, `422 BIZ-010`, `500 DB-001`.
