---
trigger: always_on
---

# Bảo mật và quyền

## 1. Phải hỏi trước khi hành động

Dừng lại và hỏi xác nhận rõ ràng của người dùng trước khi chạy bất kỳ lệnh nào:

- **Xóa file/thư mục**: `rm`, `rmdir`, `git clean`, `git reset --hard`, hoặc bất kỳ
  lệnh nào có thể mất dữ liệu không phục hồi được.
- **`git push`** hoặc bất kỳ lệnh nào đẩy mã lên remote (`git push --force` là
  tuyệt đối cấm trừ khi người dùng yêu cầu đích danh).
- **Đụng cơ sở dữ liệu thật**: ghi, xóa, `DROP`, `TRUNCATE`, chạy migration trên
  môi trường staging/production, hoặc bất kỳ thao tác nào trỏ tới CSDL không phải
  bản cục bộ `data/`.

Khi hỏi, trình bày: lệnh định chạy, đối tượng bị ảnh hưởng, khả năng phục hồi.

## 2. Bí mật và dữ liệu thật

- **Tuyệt đối không đọc, mở, in, log hay sao chép giá trị từ `.env`** hoặc bất kỳ
  tệp bí mật nào (`.env.*`, khoá, chứng chỉ).
- Không đưa giá trị bí mật vào output, commit, tài liệu, test hay log.
- Nếu cần biết tên biến môi trường, chỉ đọc `.env.example`.
- Nếu phát hiện bí mật bị lộ trong mã hoặc lịch sử Git, báo ngay cho người dùng.
- **Tuyệt đối không dán hay đưa dữ liệu thật của khách hàng** (SĐT, họ tên, địa
  chỉ, đơn hàng thật, ảnh chụp giao dịch) vào prompt, tài liệu, ví dụ hay dữ liệu
  test; chỉ dùng dữ liệu giả lập (seed/mock).

## 3. Nguyên tắc chung

- Ưu tiên thao tác có thể hoàn tác; với thao tác không hoàn tác được, luôn hỏi trước.
- Không tự ý cấp quyền, mở rộng phạm vi truy cập hay thay đổi cấu hình bảo mật.
- **Tác vụ cơ sở dữ liệu:** AI chỉ viết nháp (schema, migration, truy vấn) và rà
  soát; tuyệt đối không tự chạy lệnh thay đổi cấu trúc hay dữ liệu trên CSDL thật.
- **Mặc định cho mọi tác vụ DB:** *"Chỉ báo cáo, không tự sửa tệp và không tự chạy
  lệnh trên dữ liệu thật."* — chỉ sửa hoặc chạy khi người dùng duyệt rõ ràng từng
  bước.
