---
description: Soát thiết kế cơ sở dữ liệu trong docs/database/so-do.md và các tệp migration (nếu có) theo 4 tiêu chí bắt buộc — chỉ báo cáo, không tự sửa tệp nào.
---

# /soat-schema — Soát thiết kế cơ sở dữ liệu

## Mục tiêu

Kiểm tra chất lượng thiết kế CSDL tại `docs/database/so-do.md` và các tệp migration SQL (nếu đã có) trước khi viết hoặc chạy migration, phát hiện sớm lỗ hổng toàn vẹn dữ liệu, index thừa/thiếu và thiết kế sai chuẩn.

> **Nguyên tắc tuyệt đối:** **Chỉ báo cáo kết quả rà soát, không tự sửa bất kỳ tệp nào** (`docs/database/so-do.md`, tệp migration, hay mã nguồn).

---

## Các bước thực hiện

1. **Đọc thiết kế CSDL:** đọc toàn bộ `docs/database/so-do.md`.
2. **Tìm tệp migration SQL (nếu có):** kiểm tra xem đã có tệp `.sql` trong `src/api/` (ví dụ `migrations/`) hoặc `docs/database/` hay chưa.
   - Nếu **chưa có** tệp migration: ghi rõ trong báo cáo *"Chưa có tệp migration SQL — chỉ soát trên `docs/database/so-do.md`"*.
   - Nếu **đã có** tệp migration: đọc toàn bộ các tệp migration và đối chiếu chéo với `docs/database/so-do.md`.
3. **Kiểm tra 4 tiêu chí bắt buộc** trên từng bảng, quan hệ, index và cột:
   1. **Cột kiểm toán & xóa mềm:** Bảng nào thiếu `id`, `created_at`, `updated_at` hoặc xóa mềm (`deleted_at`).
   2. **Khóa ngoại cho quan hệ:** Quan hệ nào (liên kết tới bảng khác hoặc cột `*_id`) thiếu khóa ngoại (`FOREIGN KEY`).
   3. **Lý do đánh Index:** Index nào chưa ghi rõ lý do gắn với một truy vấn thật (kèm use case hoặc luồng nghiệp vụ).
   4. **Cột chuỗi nhét danh sách:** Cột chuỗi nào đang lưu cả một danh sách giá trị (ví dụ phân tách bằng dấu phẩy `"a,b,c"` hoặc mảng nhồi chuỗi thay vì tách bảng / chuẩn hóa).
4. **Xuất bảng kết quả chuẩn:**

| # | Tiêu chí kiểm tra | Kết quả | Chi tiết phát hiện |
|---|---|---|---|
| 1 | Bảng thiếu `id`, `created_at`, `updated_at` hoặc `deleted_at` | `Đạt` / `Chưa đạt` | _Liệt kê cụ thể tên bảng/cột hoặc "Không phát hiện thiếu"_ |
| 2 | Quan hệ thiếu khóa ngoại | `Đạt` / `Chưa đạt` | _Liệt kê cụ thể quan hệ/cột hoặc "Không phát hiện thiếu"_ |
| 3 | Index chưa ghi lý do gắn với truy vấn thật | `Đạt` / `Chưa đạt` | _Liệt kê cụ thể tên index hoặc "Đủ lý do cho mọi index"_ |
| 4 | Cột chuỗi nhét cả một danh sách | `Đạt` / `Chưa đạt` | _Liệt kê cụ thể bảng.cột hoặc "Không phát hiện"_ |

5. **Kết luận và dừng lại:** đưa khuyến nghị sửa (nếu có `Chưa đạt`) để người dùng quyết định bước tiếp theo.

---

## Cấm

- **Chỉ báo cáo, không tự sửa tệp nào.** Không chỉnh sửa `docs/database/so-do.md`, không tạo/sửa file migration SQL, không chạm `src/`.
- Không đánh dấu `Đạt` nếu chưa đọc hết toàn bộ bảng, quan hệ và danh sách index.
