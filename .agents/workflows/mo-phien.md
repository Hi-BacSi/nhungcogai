---
description: Mở phiên làm việc — nạp lại ngữ cảnh dự án, đọc nhịp làm việc và tóm tắt 3 ý trước khi bắt tay vào việc.
---

# /mo-phien — Mở phiên làm việc

## Mục tiêu

Khôi phục ngữ cảnh dự án từ bộ nhớ dài hạn để không làm lại việc đã làm, không
đi lệch quyết định đã chốt và giữ đúng nhịp làm việc ngay từ đầu phiên.

## Các bước

1. **Đọc `AGENTS.md`** ở gốc dự án — ghi nhận stack, quy tắc bắt buộc, điều cấm.
2. **Đọc `docs/nhat-ky/NHIP-LAM-VIEC.md`** — đối chiếu danh sách kiểm **Mở phiên**
   và **Trong phiên** trước khi lên kế hoạch.
3. **Tìm tệp nhật ký mới nhất** trong `docs/nhat-ky/` theo tên dạng
   `YYYY-MM-DD.md`, bỏ qua `MAU-NHAT-KY.md` và `NHIP-LAM-VIEC.md`.
   - Nếu chưa có nhật ký nào: ghi rõ "Chưa có nhật ký phiên trước".
   - Nếu có nhiều tệp: chọn tệp có ngày lớn nhất.
4. **Nếu nhật ký mới nhất nhắc tới ADR hoặc use case cụ thể**, đọc nhanh các tệp
   đó trước khi tóm tắt.

## Đầu ra bắt buộc

Tóm tắt **đúng 3 ý**, mỗi ý 1–2 câu:

1. **Đang ở đâu** — trạng thái hiện tại của dự án.
2. **Việc ưu tiên hôm nay** — việc tiếp theo được ghi trong nhật ký / `AGENTS.md` Mục 6.
3. **Rủi ro hoặc lưu ý nóng** — điều dễ sai, điều cấm, hoặc câu hỏi còn treo.

Sau đó, **nhắc ngắn gọn quy tắc mở phiên** từ `NHIP-LAM-VIEC.md`:
- Mở phiên mới khi đổi sang việc khác.
- Lập kế hoạch trước khi sửa tệp.
- Chỉ commit ở mốc xanh (đã kiểm tra/test đạt và soát diff).

## Dừng lại

Sau khi tóm tắt 3 ý và nhắc quy tắc mở phiên, **dừng lại và chờ người dùng xác nhận**
kế hoạch làm việc trước khi sửa bất kỳ tệp nào. Không tự ý bắt tay vào code.
