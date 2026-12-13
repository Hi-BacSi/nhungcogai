# Bảng mã lỗi

> Một mã lỗi = một nguyên nhân. Người dùng thấy thông điệp thân thiện; log thấy
> chi tiết kỹ thuật. Không trộn hai thứ này.

## 1. Cấu trúc mã lỗi

```text
<DOMAIN>-<SỐ 3 CHỮ SỐ>       ví dụ: AUTH-001
```

| Miền | Ý nghĩa |
|---|---|
| `APP` | Lỗi hệ thống chung |
| `AUTH` | Xác thực, phân quyền |
| `VAL` | Dữ liệu không hợp lệ |
| `BIZ` | Vi phạm quy tắc nghiệp vụ |
| `DB` | Lỗi tầng dữ liệu |

## 2. Danh mục mã lỗi

| Mã | HTTP | Thông điệp người dùng | Nguyên nhân kỹ thuật | Hướng xử lý |
|---|---|---|---|---|
| `APP-000` | 500 | "Có lỗi xảy ra, vui lòng thử lại." | Lỗi chưa phân loại | Ghi log `error`, báo người phát triển |
| `AUTH-001` | 401 | "Bạn cần đăng nhập để tiếp tục." | Thiếu/ hết hạn phiên | Chuyển về trang đăng nhập |
| `AUTH-002` | 403 | "Bạn không có quyền thực hiện thao tác này." | Thiếu quyền | Ẩn hành động khi có thể |
| `VAL-001` | 422 | "Dữ liệu chưa hợp lệ." | Kiểm tra đầu vào thất bại | Hiển thị lỗi cạnh trường tương ứng |
| `BIZ-001` | 409 | _..._ | Vi phạm quy tắc nghiệp vụ | _..._ |
| `DB-001` | 500 | "Hệ thống bận, vui lòng thử lại sau." | Lỗi kết nối CSDL | Ghi log, thử lại có giới hạn |

## 3. Quy ước

### 3.1 Phía máy chủ

- Mọi lỗi trả về cùng một hình dạng:

```json
{
  "error": {
    "code": "VAL-001",
    "message": "Dữ liệu chưa hợp lệ.",
    "details": [{ "field": "email", "reason": "invalid" }],
    "traceId": "abc123"
  }
}
```

- Không đưa stack trace, tên bảng, hay câu lệnh SQL ra ngoài.
- Mã chưa có trong bảng → **không được dùng**; bổ sung bảng trước.

### 3.2 Phía giao diện

- Chỉ hiển thị `message` từ máy chủ; nếu không có thì hiện `APP-000`.
- Luôn kèm `traceId` khi hiển thị lỗi để hỗ trợ tra cứu.
- Lỗi kiểm tra đầu vào: đánh dấu ngay trường bị lỗi, không dùng hộp thoại chung.

## 4. Lỗi nghiệp vụ đặc thù

| Mã | Thông điệp | Điều kiện mã hóa | Liên quan use case |
|---|---|---|---|
| _..._ | _..._ | _..._ | _..._ |

## 5. Lịch sử thay đổi

| Ngày | Thay đổi |
|---|---|
| _YYYY-MM-DD_ | Tạo khung |
