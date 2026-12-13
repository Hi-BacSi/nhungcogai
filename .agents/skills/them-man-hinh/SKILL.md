---
name: them-man-hinh
description: Quy trình chuẩn để thêm một màn hình mới vào ứng dụng — từ đọc tài liệu nghiệp vụ, dựng khung, viết test đến tự kiểm tra giao diện.
---

# Skill: Thêm màn hình mới

## Khi nào dùng

Khi cần thêm một màn hình/trang mới vào ứng dụng, dù là màn hình chính hay màn
hình phụ, có hoặc chưa có use case tương ứng.

## Điều kiện tiên quyết

1. Đọc `docs/quy-uoc-giao-dien.md` — hệ màu, chữ, bố cục, trạng thái loading/empty/error.
2. Đọc `docs/usecase/use-case.md` — tìm use case mà màn hình này phục vụ.
   - Nếu **chưa có** use case: dừng lại, bổ sung use case theo
     `docs/templates/mau-use-case.md` trước khi code.
3. Đọc `docs/bang-ma-loi.md` — cách hiển thị lỗi cho người dùng.
4. Kiểm tra `docs/kien-truc.md` để biết màn hình nằm ở tầng nào, gọi API nào.
5. Xem `references/` để lấy ví dụ màn hình đã có; xem `templates/` để lấy khung
   tệp khởi tạo.

## Các bước

1. **Chốt phạm vi màn hình** bằng 3 dòng: ai dùng, làm được gì, dữ liệu lấy từ đâu.
2. **Dựng khung tệp** theo mẫu trong `templates/`, đặt đúng thư mục trong `src/`.
3. **Xử lý đủ 4 trạng thái**: loading, empty, error, có dữ liệu.
4. **Viết test** cho các luồng chính và ít nhất 1 luồng lỗi, đặt trong `tests/`.
5. **Tự kiểm tra giao diện** trên màn hình nhỏ nhất và lớn nhất được hỗ trợ.
6. **Báo cáo bằng chứng** theo `/doi-bang-chung`: lệnh test, output thật, `git diff --stat`.

## Danh sách kiểm tra trước khi báo xong

- [ ] Có use case tương ứng trong `docs/usecase/use-case.md`
- [ ] Đủ 4 trạng thái: loading / empty / error / có dữ liệu
- [ ] Đúng hệ màu, chữ, khoảng cách trong `docs/quy-uoc-giao-dien.md`
- [ ] Mã lỗi hiển thị theo `docs/bang-ma-loi.md`, không lộ chi tiết kỹ thuật
- [ ] Có test và test xanh
- [ ] Không có bí mật trong mã; không hardcode URL/ khoá
- [ ] Đã cập nhật `docs/usecase/use-case.md` nếu phát sinh tình huống mới

## Cấm

- Không tự đặt tên/màu ngoài quy ước giao diện.
- Không gọi thẳng CSDL từ màn hình; đi qua tầng nghiệp vụ.
