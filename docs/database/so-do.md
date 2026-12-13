# Sơ đồ dữ liệu

> Nguồn sự thật về **dữ liệu được lưu những gì và quan hệ ra sao**. Mọi thay đổi
> cấu trúc phải được một ADR cho phép trước khi viết migration.

| | |
|---|---|
| **Phiên bản** | 0.1 (khung) |
| **Cập nhật lần cuối** | _YYYY-MM-DD_ |
| **Hệ quản trị** | _chờ chốt ADR 001_ |

## 1. Sơ đồ thực thể (ERD)

```text
┌──────────────┐          ┌──────────────┐
│  _bang_a_    │ 1      n │  _bang_b_    │
│──────────────│──────────│──────────────│
│ id (PK)      │          │ id (PK)      │
│ ...          │          │ _bang_a_id_  │
└──────────────┘          └──────────────┘
```

> Thay bằng ERD thật (Mermaid `erDiagram` hoặc ảnh xuất từ công cụ) khi có bảng
> đầu tiên.

## 2. Danh sách bảng / collection

| Tên | Vai trò | Số dòng dự kiến | Ghi chú |
|---|---|---|---|
| _..._ | _..._ | _..._ | _..._ |

## 3. Chi tiết từng bảng

### 3.1 `_ten_bang_`

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | _..._ | Không | _..._ | Khóa chính |
| _..._ | _..._ | _..._ | _..._ | _..._ |

- **Khóa ngoại:** _..._
- **Chỉ mục:** _..._
- **Ràng buộc:** _..._

## 4. Quy ước đặt tên

| Đối tượng | Quy ước | Ví dụ |
|---|---|---|
| Bảng | số nhiều, snake_case | `customers` |
| Cột | snake_case, không viết tắt mơ hồ | `created_at` |
| Khóa ngoại | `<bang>_id` | `customer_id` |
| Chỉ mục | `idx_<bang>_<cot>` | `idx_orders_customer_id` |
| Khóa duy nhất | `uq_<bang>_<cot>` | `uq_users_email` |

## 5. Nguyên tắc

- Mọi bảng có `id`, `created_at`, `updated_at`.
- Xóa mềm (`deleted_at`) cho dữ liệu nghiệp vụ; xóa cứng chỉ với dữ liệu tạm.
- Không lưu bí mật dạng thô (mật khẩu phải băm).
- Migration đã chạy: **không sửa** — chỉ thêm migration mới.

## 6. Lịch sử thay đổi

| Ngày | Thay đổi | ADR liên quan |
|---|---|---|
| _YYYY-MM-DD_ | Tạo khung | — |
