---
description: Đóng phiên làm việc — chạy test (nếu đã có code từ GĐ 4+), ghi nhật ký ngày và cập nhật gọn Mục 6 trong AGENTS.md.
---
# /dong-phien — Đóng phiên làm việc

## Mục tiêu

Kiểm chứng trạng thái mã nguồn (khi đã có code), chốt lại việc đã làm và bàn giao
gọn sạch để phiên sau mở lên là hiểu ngay.

## Các bước

1. **Chạy lệnh test trước khi đóng phiên (từ GĐ 4 trở đi)**:
   - Kiểm tra xem `src/` đã có mã nguồn và `AGENTS.md` Mục 3 đã có lệnh `Test`
     chưa.
   - **Nếu đã có code (từ GĐ 4 trở đi):** chạy lệnh test trong `AGENTS.md` Mục 3
     và ghi nhận output thực tế (nếu test đỏ, không tô hồng — ghi rõ vào mục
     **Kiểm chứng / Bằng chứng** và **Việc còn dở**).
   - **Nếu chưa có code (GĐ ≤ 3, `src/` còn trống):** bỏ qua chạy test và ghi rõ
     trong nhật ký là *"Chưa có code trong `src/` — bỏ qua chạy test"*.
2. **Kiểm tra `git status`** để bảo đảm không bỏ sót thay đổi chưa xử lý hoặc
   tệp ngoài phạm vi.
3. **Xác định ngày hôm nay** theo định dạng `YYYY-MM-DD`.
4. **Tạo hoặc cập nhật `docs/nhat-ky/YYYY-MM-DD.md`** theo đúng 3 phần bắt
   buộc (**Mục tiêu · Việc đã xong · Việc còn dở**) và **Mục 4 (Sự cố / bẫy mới
   vấp)** nếu có, theo `docs/nhat-ky/MAU-NHAT-KY.md`:
   - Nếu tệp đã tồn tại (nhiều phiên trong ngày): **bổ sung** một mục `## Phiên N`
     mới bên dưới, không ghi đè nội dung cũ.
   - Ghi trung thực, ngắn gọn; không tô hồng kết quả.
5. **Cập nhật bài học từ sự cố (nếu có)**:
   - Nếu trong phiên có phát sinh sự cố mới ở Mục 4 nhật ký, đề xuất 1 dòng
     `- [ ] ...` gắn ngày sự cố và **hỏi người dùng xác nhận** trước khi thêm vào
     `docs/nhat-ky/NHIP-LAM-VIEC.md`.
6. **Ghi đè Mục 6 (`## 6. Trạng thái hiện tại`) trong `AGENTS.md`**, đúng 3 gạch
   đầu dòng:
   - `**Đang dừng ở đâu:**` — trạng thái thực tế sau phiên.
   - `**Việc tiếp theo:**` — một việc cụ thể, làm được ngay.
   - `**Lưu ý nóng:**` — điều dễ sai hoặc cần nhớ.
7. **Kiểm tra `AGENTS.md` vẫn dưới 45 dòng** (`wc -l AGENTS.md`). Nếu vượt, rút
   gọn phần chữ thay vì xoá mục.

## Nguyên tắc

- Mục 6 **luôn bị ghi đè**, không tích lũy — đây là điểm chống phình tài liệu.
- Không đưa bí mật, token, hay dữ liệu thật của khách vào nhật ký.
- Không tự chạy `git commit` / `git push` trong bước này; việc đẩy dùng
  `/soat-truoc-khi-day`.