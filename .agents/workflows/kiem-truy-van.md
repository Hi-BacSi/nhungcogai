---
description: Chạy các truy vấn SQL trong docs/database/truy-van.md trên dữ liệu mẫu cục bộ, đối chiếu với số tự đếm tay trên seed/ và cảnh báo JOIN thiếu DISTINCT — chỉ báo cáo, tuyệt đối không tự sửa truy vấn hay tệp nào.
---

# /kiem-truy-van — Kiểm tra và đối chiếu truy vấn SQL

## Mục tiêu

Đối chiếu kết quả thực thi từng câu truy vấn trong `docs/database/truy-van.md` với số tự đếm tay trên dữ liệu mẫu `seed/`, đồng thời phát hiện sớm lỗi nhân bản dòng khi dùng `JOIN` mà đếm không có `DISTINCT`.

> **Nguyên tắc tuyệt đối:** Chỉ chạy truy vấn đọc (`SELECT`) trên CSDL cục bộ đã nạp `seed/` (không chạm CSDL thật) và **chỉ báo cáo chỗ nghi ngờ để người dùng tự đối chiếu và sửa, tuyệt đối không tự sửa truy vấn hay tệp nào**.

---

## Các bước thực hiện

1. **Đọc danh sách truy vấn:** đọc toàn bộ `docs/database/truy-van.md` (mỗi dòng/mục gồm: câu hỏi nghiệp vụ tiếng Việt, câu SQL và số tự đếm tay trên `seed/`).
   - Nếu chưa có tệp `docs/database/truy-van.md` hoặc chưa có CSDL cục bộ / dữ liệu `seed/`: báo rõ hiện trạng và dừng lại, không tự tạo tệp hay tự bịa số liệu.
2. **Chạy từng truy vấn** (chỉ thực thi truy vấn đọc trên CSDL cục bộ `data/` đã nạp `seed/`) và ghi nhận kết quả trả về thật từ terminal.
3. **In bảng đối chiếu đầy đủ** theo đúng 4 cột:

| Câu hỏi | Số trả về | Số đếm tay | Lệch bao nhiêu |
|---|---|---|---|
| _Câu hỏi nghiệp vụ tiếng Việt_ | _Kết quả SQL trả về_ | _Số tự đếm tay trên `seed/`_ | _Hiệu số (`Số trả về - Số đếm tay`, hoặc `0` nếu khớp)_ |

4. **Kiểm tra lỗi `JOIN` thiếu `DISTINCT`:** rà từng câu SQL — với mỗi truy vấn có dùng `JOIN` (kể cả `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN`, `FULL JOIN`, `CROSS JOIN`) mà có phép đếm (`COUNT(...)`) **không** dùng `DISTINCT`, in **riêng một dòng cảnh báo** ngay dưới bảng theo mẫu:
   - `⚠️ Cảnh báo JOIN không có DISTINCT: [<Câu hỏi hoặc mã truy vấn>] — kiểm tra nguy cơ nhân bản dòng khi nối bảng.`
   - Nếu không có truy vấn nào vi phạm, ghi rõ: `Không phát hiện truy vấn nào dùng JOIN mà đếm thiếu DISTINCT.`
5. **Dừng lại** sau khi in báo cáo để người dùng tự đối chiếu và quyết định chỉnh sửa.

---

## Luật bắt buộc (Cấm)

- **Chỉ báo cáo chỗ nghi ngờ để người dùng tự đối chiếu và sửa, tuyệt đối không tự sửa truy vấn hay tệp nào** (không sửa `docs/database/truy-van.md`, không sửa `seed/`, không sửa mã nguồn hay tệp khác).
- Không tự bịa kết quả chạy SQL; mọi số liệu trong cột `Số trả về` phải lấy từ lần chạy thật trên CSDL cục bộ.
- Không chạy lệnh ghi/xóa/thay đổi cấu trúc và tuyệt đối không chạy truy vấn trên CSDL thật ngoài bản cục bộ `data/`.
