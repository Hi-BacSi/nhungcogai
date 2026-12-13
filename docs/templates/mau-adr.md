# Mẫu ADR (Architecture Decision Record)

> Mỗi quyết định kiến trúc = một tệp. Đánh số tăng dần: `001-...`, `002-...`.
> **ADR đã `Accepted` thì không sửa nội dung** — tạo ADR mới ghi `Superseded by ADR-xxx`.

---

# ADR ___ — _Tên quyết định_

| | |
|---|---|
| **Trạng thái** | `Proposed` / `Accepted` / `Rejected` / `Superseded by ADR-___` |
| **Ngày** | _YYYY-MM-DD_ |
| **Người đề xuất** | _..._ |
| **Liên quan** | `docs/kien-truc.md`, ADR-___ |

## 1. Bối cảnh

_Vấn đề gì khiến phải ra quyết định? Ràng buộc thực tế nào đang chi phối (thời
gian, kỹ năng, hạ tầng, ngân sách, pháp lý)? Nêu sự thật, không nêu mong muốn._

## 2. Phương án đã cân nhắc

### Phương án A — _tên_

- **Mô tả:** _..._
- **Ưu điểm:** _..._
- **Nhược điểm:** _..._

### Phương án B — _tên_

- **Mô tả:** _..._
- **Ưu điểm:** _..._
- **Nhược điểm:** _..._

### Không làm gì (giữ nguyên hiện trạng)

- **Hệ quả:** _..._

## 3. Quyết định

_Chọn phương án nào, **vì sao**, và phạm vi áp dụng. Ghi phiên bản cụ thể nếu có._

## 4. Hệ quả

### Tích cực

- _..._

### Tiêu cực / phải chấp nhận

- _..._

### Việc phải làm ngay

- [ ] _..._

## 5. Điều kiện xem lại

_Khi nào thì quyết định này nên được mở lại? (ví dụ: quá N bản ghi, chi phí vượt
X, công nghệ ngừng hỗ trợ.)_

## 6. Lịch sử

| Ngày | Thay đổi | Người thực hiện |
|---|---|---|
| _YYYY-MM-DD_ | Tạo bản nháp | _..._ |

---

## Danh sách kiểm tra

- [ ] Bối cảnh nêu ràng buộc thật, không chỉ lợi ích
- [ ] Có ít nhất một phương án thay thế được phân tích nghiêm túc
- [ ] Hệ quả tiêu cực được viết ra, không giấu
- [ ] Trạng thái đúng: `Proposed` khi chưa chốt
- [ ] Không sửa ADR cũ đã `Accepted`
