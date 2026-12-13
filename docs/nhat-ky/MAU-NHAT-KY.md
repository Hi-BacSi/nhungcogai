# Nhật ký phiên làm việc — YYYY-MM-DD

> **Quy tắc dùng:** Copy khung dưới vào `docs/nhat-ky/YYYY-MM-DD.md`.
> Nhiều phiên trong cùng một ngày thì thêm mục `## Phiên N` bên dưới, **không ghi đè** phiên trước.
> Ba mục **1 · 2 · 3** là bắt buộc; mục **4** chỉ điền khi có sự cố mới phát sinh.

---

## Phiên 1 — _buổi sáng / chiều / tối_ (_HH:MM – HH:MM_)

### 1. Mục tiêu
- **Tài liệu liên quan:** `UC-xx` / `ADR-xxx` (hoặc tên giai đoạn nếu GĐ ≤ 3)
- **Mục tiêu phiên:** _Nêu 1 đầu việc duy nhất dự kiến làm xong trong phiên._
- **Kết quả so với mục tiêu:** `đạt` / `đạt một phần` / `không đạt` — _lý do ngắn gọn_

### 2. Việc đã xong
| Việc đã hoàn thành | Tệp ảnh hưởng / Commit (mốc xanh) |
|---|---|
| | |

- **Kiểm chứng / Bằng chứng:** _Dán lệnh kiểm tra/test của dự án (theo `AGENTS.md`) và kết quả thực tế. Nếu GĐ ≤ 3 chưa có mã nguồn trong `src/`, ghi rõ: "Chưa có code trong `src/` — bỏ qua chạy test"._

### 3. Việc còn dở (để phiên sau vào việc ngay)
- **Việc còn thiếu:** _1 dòng mô tả rõ phần chưa xong (hoặc ghi "Không có — đã đóng trọn đầu việc")._
- **Đang ở đâu:** _Đường dẫn tệp + dòng, hoặc tên nhánh / mã commit gần nhất._
- **Bước đầu tiên ngay khi mở phiên sau:** _Hành động hoặc câu lệnh cụ thể cần chạy đầu tiên._
- **Vướng mắc / Rủi ro đang mở:** _Điều chưa chốt được, hoặc "Không có"._

### 4. Sự cố / bẫy mới vấp _(bỏ qua nếu không có)_
1. **Hiện tượng:** _Lỗi gì xảy ra / thấy gì trên màn hình hoặc terminal._
2. **Nguyên nhân gốc:** _Vì sao xảy ra (không ghi triệu chứng)._
3. **Cách chốt vào `docs/nhat-ky/NHIP-LAM-VIEC.md`:** _Trích nguyên văn 1 dòng `- [ ] ...` sẽ thêm để không lặp lại._
4. **Bằng chứng:** _Commit hash hoặc đường dẫn tệp + dòng._