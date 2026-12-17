# Sơ đồ tuần tự — Cập nhật đơn hàng

| | |
|---|---|
| **Mã UC** | `UC-09` — Tạo, cập nhật và hủy đơn hàng |
| **Endpoint** | `PATCH /api/orders/:id` |
| **Dấu hiệu phức tạp** | **1** — đọc + khóa đơn, ghi lại `order_items`, tính lại tổng tiền (`orders`), kiểm tra tồn kho và luật Thẻ tích điểm |
| **Quyền được gọi** | `ADMIN` · `SALE_CSKH` (đúng chi nhánh, chỉ đơn chưa khóa) — vai trò khác `403 AUTH-002` |
| **Bảng DB tác động** | `orders` (UPDATE), `order_items` (thay dòng), `order_status_histories` (khi đổi trạng thái) — đọc/khóa `customers`, `products`, `product_combos`, `production_batches` |
| **Nguồn đối chiếu** | [api.md §2.5](../api.md) · [use-case.md `UC-09`](../usecase/use-case.md) · [bang-ma-loi.md](../bang-ma-loi.md) · [database/so-do.md](../database/so-do.md) |

> **Xem hình:** copy khối `mermaid` bên dưới, dán vào <https://mermaid.live> (tab *Code*).

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Trình duyệt (src/web)
    participant API as API (src/api · Express)
    participant DB as Cơ sở dữ liệu (PostgreSQL 16)

    Browser->>API: PATCH /api/orders/:id (Cookie JWT ncg_access · JSON body sửa một phần)
    Note over API: AuthN → AuthZ → Validate

    API->>DB: Xác thực JWT (JWT_SECRET) & kiểm tra trạng thái phiên/tài khoản
    alt Chưa đăng nhập hoặc phiên hết hạn
        API-->>Browser: 401 AUTH-001 (X-Trace-Id)
    else Không đủ quyền theo chức vụ hoặc chi nhánh
        API->>DB: INSERT audit_logs (AUTH_DENIED)
        API-->>Browser: 403 AUTH-002 (X-Trace-Id)
    end

    alt Sai kiểu dữ liệu hoặc sai định dạng ngày/SĐT
        API-->>Browser: 400 VAL-001
    else Số lượng <= 0 hoặc giá <= 0
        API-->>Browser: 422 VAL-003
    else Ngày hẹn giao nằm trong quá khứ
        API-->>Browser: 422 VAL-004
    end

    rect rgb(235, 245, 255)
        Note over API,DB: MỞ GIAO DỊCH — BEGIN
        API->>DB: BEGIN

        API->>DB: SELECT orders WHERE id FOR UPDATE
        alt Không tìm thấy đơn hoặc đã xóa mềm
            API->>DB: ROLLBACK
            API-->>Browser: 404 APP-002
        else Đơn đã khóa (đã xuất kho, DELIVERING, COMPLETED, CANCELLED)
            API->>DB: ROLLBACK
            API-->>Browser: 409 BIZ-007
        else Đơn còn sửa được — tiếp tục
            opt Body có items
                API->>DB: SELECT products · product_combos (khóa giá mới)
                alt Không tìm thấy sản phẩm/combo
                    API->>DB: ROLLBACK
                    API-->>Browser: 404 APP-002
                end
                API->>DB: SELECT production_batches còn hạn của chi nhánh (kiểm tổng thực xuất mới)
                alt Tồn khả dụng không đủ cho số lượng mới
                    API->>DB: ROLLBACK
                    API-->>Browser: 409 BIZ-004
                end
                opt Đơn có gắn loyalty_bonus_quantity
                    API->>DB: SELECT customers WHERE id FOR UPDATE
                    alt Không còn 4/5 lần hoặc đã có đơn mở khác mang quà
                        API->>DB: ROLLBACK
                        API-->>Browser: 409 BIZ-012
                    else Đơn sửa xuống dưới 5 hũ trả tiền
                        API->>DB: ROLLBACK
                        API-->>Browser: 422 BIZ-013
                    end
                end
                API->>DB: DELETE và INSERT order_items mới (chụp lại giá, combo_bonus, loyalty_bonus)
            end

            API->>DB: UPDATE orders SET totals, delivery_scheduled_at, note
            opt Trạng thái đơn thay đổi do sửa
                API->>DB: INSERT order_status_histories (from_status → to_status)
            end

            alt Lỗi ghi CSDL hoặc timeout
                API->>DB: ROLLBACK
                API-->>Browser: 500 DB-001 (X-Trace-Id)
            else Ghi thành công
                API->>DB: COMMIT
                Note over API,DB: ĐÓNG GIAO DỊCH — COMMIT
                API-->>Browser: 200 OK { order, items, totals } (X-Trace-Id)
            end
        end
    end
```

## Điểm chốt giao dịch & ngoại lệ chính

- **`SELECT ... FOR UPDATE`** trên `orders` ngay sau `BEGIN` để hai người sửa cùng đơn không ghi đè nhau.
- Sửa `items` **không** trừ kho — chỉ kiểm tra tồn khả dụng còn hạn; trừ kho thật vẫn ở `allocate-fefo`.
- **Ngoại lệ:** `400 VAL-001`, `422 VAL-003/VAL-004/BIZ-013`, `404 APP-002`, `409 BIZ-004/BIZ-007/BIZ-012`, `500 DB-001`.
