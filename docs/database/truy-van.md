# Truy vấn quan trọng

> Nơi lưu các truy vấn **không hiển nhiên**: truy vấn phức tạp, truy vấn nóng về
> hiệu năng, và lý do đằng sau mỗi chỉ mục. Truy vấn tầm thường không cần ghi.

## 1. Truy vấn nghiệp vụ cốt lõi

### Q-001 — _tên truy vấn_

- **Dùng ở đâu:** _..._
- **Tần suất:** _..._
- **Mục đích:** _..._

```sql
-- Q-001
SELECT ...
```

- **Chỉ mục cần có:** _..._
- **Kế hoạch thực thi (EXPLAIN):** _..._
- **Thời gian đo được:** _..._

---

### Q-002 — _tên truy vấn_

```sql
-- Q-002
SELECT ...
```

## 2. Bảng chỉ mục

| Chỉ mục | Bảng | Cột | Phục vụ truy vấn | Lý do |
|---|---|---|---|---|
| `idx_...` | _..._ | _..._ | Q-001 | _..._ |

## 3. Lưu ý hiệu năng

- Tránh `SELECT *` trên bảng lớn; chỉ lấy cột cần thiết.
- Phân trang bằng keyset (cursor) thay vì `OFFSET` lớn.
- Đo trước khi tối ưu — ghi lại số liệu, không đoán.
- Truy vấn chậm (> _N_ ms trên dữ liệu thật) phải được ghi vào đây kèm nguyên nhân.

## 4. Truy vấn cấm dùng

| Truy vấn | Vì sao cấm |
|---|---|
| `DELETE` không có `WHERE` | Xóa toàn bảng |
| `UPDATE` không có `WHERE` | Ghi đè toàn bảng |
| Join bảng lớn trong vòng lặp | N+1, sập hiệu năng |
