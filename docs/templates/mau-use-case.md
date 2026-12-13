# Mẫu Use Case

> Copy khung này cho mỗi use case mới, thêm vào [usecase/use-case.md](../usecase/use-case.md).
> Mã theo định dạng `UC-###`.

---

## UC-___ — _Tên use case_

| | |
|---|---|
| **Mã** | UC-___ |
| **Tên** | _..._ |
| **Tác nhân chính** | _..._ |
| **Tác nhân phụ** | _..._ |
| **Ưu tiên** | Cao / Trung bình / Thấp |
| **Trạng thái** | Nháp / Đã duyệt / Đã triển khai / Đã kiểm thử |
| **Liên quan** | _quy tắc nghiệp vụ BR-___, use case UC-___ |

### 1. Mục đích

_1–2 câu: tác nhân đạt được gì khi use case này thành công._

### 2. Tiền điều kiện

- _Điều kiện phải có trước khi use case bắt đầu._

### 3. Luồng chính

1. Tác nhân _..._
2. Hệ thống _..._
3. Hệ thống hiển thị _..._
4. Kết thúc: _..._

### 4. Luồng phụ & ngoại lệ

| Mã | Khi nào | Hệ thống làm gì |
|---|---|---|
| 4a | _..._ | _..._ |
| 4b | _..._ | _..._ |

### 5. Hậu điều kiện

- **Thành công:** _trạng thái dữ liệu sau khi xong._
- **Thất bại:** _hệ thống không thay đổi gì / đã hoàn tác._

### 6. Dữ liệu liên quan

| Dữ liệu | Đọc / Ghi | Ghi chú |
|---|---|---|
| _..._ | _..._ | _..._ |

### 7. Tiêu chí nghiệm thu

- [ ] _Kết quả quan sát được, kiểm chứng được bằng test._
- [ ] _Xử lý đúng mọi ngoại lệ ở Mục 4._
- [ ] _Mã lỗi hiển thị theo `docs/bang-ma-loi.md`._

### 8. Câu hỏi mở

- [ ] _..._

---

## Danh sách kiểm tra trước khi duyệt

- [ ] Có tác nhân và mục đích rõ ràng
- [ ] Luồng chính viết được thành các bước kiểm thử
- [ ] Mọi ngoại lệ có cách xử lý đã định
- [ ] Tiêu chí nghiệm thu quan sát được, không chung chung
