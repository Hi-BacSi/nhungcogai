# Bảng mã lỗi — Những Cô Gái (v1.0)

> **Quy tắc bắt buộc:** *"Không tự chế thông báo mới; cần mã mới thì thêm vào bảng này trước"*.
> Người dùng thấy câu tiếng Việt thân thiện ở cột 3; nhật ký hệ thống ghi chi tiết kỹ thuật và `traceId`. Tuyệt đối không lộ stack trace, tên bảng hoặc câu SQL ra giao diện/API.

---

## 1. Bảng mã lỗi chuẩn (3 cột)

| Mã lỗi (CHỮ_HOA) | Ngữ cảnh xảy ra | Câu tiếng Việt hiển thị cho người dùng |
|---|---|---|
| `APP-000` | Lỗi hệ thống chưa phân loại hoặc mất phản hồi ngoài dự kiến (`500`) | Có lỗi hệ thống xảy ra, vui lòng thử lại sau. |
| `APP-001` | Mất kết nối mạng giữa trình duyệt và máy chủ khi đang gửi biểu mẫu | Mất kết nối mạng. Dữ liệu bạn vừa nhập vẫn được giữ lại, vui lòng thử lại. |
| `DB-001` | Lỗi kết nối hoặc quá thời gian chờ PostgreSQL (`500`) | Hệ thống đang bận, vui lòng thử lại sau vài giây. |
| `AUTH-001` | Chưa đăng nhập hoặc phiên làm việc đã hết hạn (`401`) | Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại để tiếp tục. |
| `AUTH-002` | Vi phạm phân quyền 2 trục (sai chức vụ, sai chi nhánh, shipper mở đơn người khác, hoặc cố sửa/xóa bản ghi chỉ đọc) (`403`) | Không đủ quyền theo chức vụ và phạm vi chi nhánh. |
| `AUTH-003` | Sai tên đăng nhập hoặc mật khẩu tại `UC-01` (`401`) | Tài khoản hoặc mật khẩu không đúng. |
| `AUTH-004` | Nhập sai mật khẩu 5 lần liên tiếp (`UC-01` E3) (`429`) | Bạn đã nhập sai quá nhiều lần. Tài khoản tạm khóa 15 phút, vui lòng thử lại sau mốc thời gian hiển thị. |
| `AUTH-005` | Tài khoản đang bị khóa hoặc ngưng hoạt động (`UC-01` E4) (`403`) | Tài khoản đã bị khóa. Vui lòng liên hệ Chủ shop (Admin) để mở lại. |
| `AUTH-006` | Tài khoản chưa được gán chức vụ nào hoặc thiếu phạm vi chi nhánh bắt buộc (`UC-01` E5) (`403`) | Tài khoản chưa được phân quyền. Vui lòng liên hệ Chủ shop (Admin). |
| `VAL-001` | Dữ liệu đầu vào thiếu hoặc sai kiểu tổng quát (`422`) | Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu. |
| `VAL-002` | Số điện thoại khách hàng sai định dạng (`UC-09` E2) (`422`) | Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ). |
| `VAL-003` | Số lượng, hạn sử dụng, giá bán, giá vốn hoặc chi phí nguyên liệu ≤ 0 hoặc rỗng (`422`) | Giá trị số lượng hoặc số tiền phải lớn hơn 0. |
| `VAL-004` | Ngày nấu nằm trong tương lai hoặc ngày hẹn giao nằm trong quá khứ (`422`) | Ngày đã chọn không hợp lệ, vui lòng chọn lại mốc thời gian phù hợp. |
| `VAL-005` | Khoảng thời gian báo cáo có ngày bắt đầu sau ngày kết thúc (`UC-32` E2) (`422`) | Ngày bắt đầu không được sau ngày kết thúc. |
| `BIZ-001` | Tên sản phẩm hoặc cấu hình combo bị trùng (`UC-02` E1) (`409`) | Tên sản phẩm hoặc cấu hình combo đã tồn tại, vui lòng chọn tên khác. |
| `BIZ-002` | Xóa sản phẩm đang có đơn hàng sử dụng (`UC-02` E4) (`409`) | Sản phẩm đang được dùng trong đơn hàng, chỉ có thể chuyển sang trạng thái Ngưng bán. |
| `BIZ-003` | Chi nhánh được chọn đang ở trạng thái Chưa khai trương hoặc Tạm ngưng (`409`) | Chi nhánh này chưa mở hoạt động nên chưa thể tạo mẻ nấu hoặc đơn hàng. |
| `BIZ-004` | Tồn kho khả dụng (lô còn hạn) của chi nhánh không đủ để lên đơn hoặc xuất kho (`UC-09` E4/E5, `UC-14` E2) (`409`) | Tồn kho khả dụng của chi nhánh không đủ (đã trừ hàng quá hạn và tính đủ hộp tặng). Vui lòng hẹn giao ngày sau. |
| `BIZ-005` | Xung đột đồng thời khi 2 đơn xuất cùng lô cuối (`UC-14` E4) (`409`) | Tồn kho lô vừa thay đổi bởi thao tác khác, vui lòng tải lại và kiểm tra lại số tồn. |
| `BIZ-006` | Hai người cùng nhận soạn 1 đơn tại chi nhánh (`UC-14` E1) (`409`) | Đơn hàng này đã có người khác nhận soạn, không thể nhận trùng. |
| `BIZ-007` | Sửa/hủy đơn đã hoàn tất hoặc cố thao tác sai trình tự trạng thái đơn (`UC-09` E8, `UC-14` E7) (`409`) | Đơn hàng đã ở trạng thái khóa, không thể sửa đổi trực tiếp. |
| `BIZ-008` | Xác nhận thu tiền cho đơn đã thanh toán (`UC-16` E3) (`409`) | Đơn hàng này đã được thu tiền trước đó. |
| `BIZ-009` | Giao hàng nội bộ khi chi nhánh chưa có tài khoản Shipper hoặc vận hành không kiêm Shipper tự chốt giao tận nơi (`UC-14` E5/E9) (`409`) | Chưa có nhân sự Giao hàng hợp lệ cho đơn giao tận nơi tại chi nhánh này. |
| `BIZ-010` | Thiếu lý do bắt buộc khi hủy đơn đã thu tiền hoặc duyệt ghi đè freeship (`UC-09` E9/E10) (`422`) | Vui lòng nhập lý do để lưu vào nhật ký đối chiếu. |

---

## 2. Hình dạng JSON trả lỗi chuẩn từ máy chủ (`src/api`)

Mọi phản hồi lỗi từ Backend Express đều trả về đúng 1 cấu trúc thống nhất:

```json
{
  "error": {
    "code": "VAL-002",
    "message": "Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ).",
    "details": [{ "field": "customerPhone", "reason": "invalid_phone" }],
    "traceId": "req_8f9a12bc"
  }
}
```

- **Phía giao diện (`src/web`):** luôn đọc `error.message` từ danh sách mã trong bảng Mục 1; nếu mất kết nối hiện `APP-001`, nếu lỗi không có mã hợp lệ hiện `APP-000` kèm `traceId`. Lỗi trường nhập liệu (`VAL-*`) gắn trực tiếp dưới ô tương ứng.

---

## 3. Lịch sử thay đổi

| Ngày | Thay đổi |
|---|---|
| 2026-12-13 | Ban hành bảng mã lỗi v1.0 phủ trọn 8 UC BẢN ĐẦU (`AUTH`, `VAL`, `BIZ`, `APP`, `DB`) |
