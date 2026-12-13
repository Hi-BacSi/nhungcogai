# Vận hành

> Cách đưa phần mềm lên chạy thật, cách giữ nó chạy, và cách ứng cứu khi hỏng.
> Viết để **người khác làm theo mà không cần hỏi bạn**.

| | |
|---|---|
| **Phiên bản** | 0.1 (khung) |
| **Cập nhật lần cuối** | _YYYY-MM-DD_ |

## 1. Môi trường

| Môi trường | Mục đích | Dữ liệu | Ai được truy cập |
|---|---|---|---|
| `development` | Máy cá nhân | Dữ liệu mẫu | Người phát triển |
| `staging` | Kiểm thử trước phát hành | Dữ liệu giả lập | Nhóm phát triển |
| `production` | Người dùng thật | Dữ liệu thật | Hạn chế |

## 2. Biến môi trường

Xem `.env.example`. Nguyên tắc:

- Giá trị thật **chỉ** đặt trong `.env` (không commit) hoặc trong trình quản lý
  bí mật của máy chủ.
- Mọi biến mới phải được thêm vào `.env.example` kèm chú thích.
- Kiểm tra đủ biến trước khi khởi động; thiếu biến thì dừng ngay, không chạy nửa vời.

## 3. Triển khai

```bash
# 1. Kiểm tra trước khi phát hành
#    → /soat-truoc-khi-day

# 2. Sao lưu trước khi phát hành (xem Mục 5)

# 3. Triển khai
#    → lệnh cụ thể sẽ bổ sung sau khi chốt ADR 001

# 4. Kiểm tra sau triển khai
#    → gọi endpoint kiểm tra sức khoẻ (health check)
```

**Thứ tự an toàn:** sao lưu → migration → triển khai → kiểm tra → nếu lỗi thì
quay lui theo Mục 7.

## 4. Kiểm tra sức khoẻ

| Hạng mục | Cách kiểm tra | Ngưỡng cảnh báo |
|---|---|---|
| Ứng dụng sống | `GET /health` trả 200 | Mất 2 lần liên tiếp |
| Cơ sở dữ liệu | truy vấn `SELECT 1` | Lỗi kết nối |
| Dung lượng đĩa | `df -h` | < 15% trống |
| Thời gian phản hồi | log response time | p95 > _N_ ms |

## 5. Sao lưu & phục hồi

| Hạng mục | Tần suất | Lưu ở đâu | Thời gian giữ |
|---|---|---|---|
| Cơ sở dữ liệu | Hàng ngày | _..._ | _N_ ngày |
| Tệp tải lên | Hàng ngày | _..._ | _N_ ngày |
| Cấu hình | Mỗi lần đổi | _..._ | Không giới hạn |

- **Kiểm tra phục hồi hàng tháng**: khôi phục thử vào môi trường tạm và ghi kết quả.
- Bản sao lưu chưa kiểm tra phục hồi thì **không tính là sao lưu**.

## 6. Nhật ký & giám sát

- Mức log: `error` / `warn` / `info` / `debug`.
- Không log dữ liệu cá nhân, mật khẩu, token.
- Mỗi request có `traceId` để lần theo khi có lỗi.
- Cảnh báo được gửi tới: _..._

## 7. Xử lý sự cố

| Triệu chứng | Nguyên nhân thường gặp | Việc cần làm |
|---|---|---|
| Ứng dụng không lên | Thiếu biến môi trường | Đối chiếu `.env.example` |
| 502/503 | Ứng dụng chết hoặc quá tải | Xem log, khởi động lại |
| Dữ liệu sai | Migration lỗi / bug nghiệp vụ | **Dừng lại**, không tự sửa dữ liệu thật, báo người phụ trách |
| Chậm bất thường | Truy vấn nặng | Xem [database/truy-van.md](database/truy-van.md) |

### Quay lui (rollback)

1. Xác nhận phiên bản gần nhất đang chạy tốt.
2. Quay lui mã nguồn về phiên bản đó.
3. Chỉ quay lui migration **khi có kế hoạch đã viết và sao lưu mới nhất**.
4. Ghi biên bản sự cố ngay sau khi ổn định.

## 8. Biên bản sự cố

Mỗi sự cố production ghi lại: thời điểm phát hiện, ảnh hưởng, nguyên nhân gốc,
cách khắc phục, việc phòng ngừa tái diễn. Lưu cùng nhật ký ngày xảy ra sự cố.
