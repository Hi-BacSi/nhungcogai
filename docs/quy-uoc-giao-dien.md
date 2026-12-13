# Quy ước giao diện

> Một bộ quy ước dùng chung giúp mọi màn hình trông như **cùng một sản phẩm**,
> không phải đồ ghép từ nhiều dự án.

| | |
|---|---|
| **Phiên bản** | 0.1 (khung) |
| **Cập nhật lần cuối** | _YYYY-MM-DD_ |

## 1. Nguyên tắc thiết kế

1. **Rõ trước, đẹp sau** — người dùng luôn biết mình đang ở đâu và làm gì tiếp.
2. **Một hành động chính mỗi màn hình** — các hành động khác là phụ.
3. **Phản hồi tức thì** — mọi tương tác có phản hồi trong dưới 100 ms.
4. **Không giấu lỗi** — lỗi nói rõ chuyện gì xảy ra và cách khắc phục.

## 2. Hệ màu

| Tên | Mã | Dùng cho |
|---|---|---|
| `--color-primary` | `#______` | Hành động chính, liên kết |
| `--color-surface` | `#______` | Nền màn hình |
| `--color-text` | `#______` | Chữ chính |
| `--color-text-muted` | `#______` | Chữ phụ, ghi chú |
| `--color-border` | `#______` | Đường viền, phân cách |
| `--color-success` | `#______` | Thành công |
| `--color-warning` | `#______` | Cảnh báo |
| `--color-danger` | `#______` | Lỗi, hành động phá hủy |

- Độ tương phản chữ/nền tối thiểu **4.5:1** (chuẩn WCAG AA).

## 3. Kiểu chữ

| Vai trò | Cỡ | Độ đậm | Chiều cao dòng |
|---|---|---|---|
| Tiêu đề trang | _..._ | _..._ | _..._ |
| Tiêu đề mục | _..._ | _..._ | _..._ |
| Nội dung | _..._ | _..._ | _..._ |
| Ghi chú | _..._ | _..._ | _..._ |

## 4. Khoảng cách & bố cục

- Đơn vị khoảng cách cơ sở: _4 px_ (dùng bội số: 4 / 8 / 12 / 16 / 24 / 32).
- Bề rộng nội dung tối đa: _..._
- Breakpoint: `_sm_ / _md_ / _lg_`.

## 5. Trạng thái bắt buộc của mỗi màn hình

| Trạng thái | Yêu cầu |
|---|---|
| **Loading** | Có chỉ báo tải, không nháy trắng |
| **Empty** | Có thông điệp + gợi ý hành động tiếp theo |
| **Error** | Thông điệp thân thiện + nút thử lại, dùng mã lỗi ở [bang-ma-loi.md](bang-ma-loi.md) |
| **Có dữ liệu** | Hiển thị đúng, phân trang nếu dài |

## 6. Thành phần

| Thành phần | Quy ước |
|---|---|
| Nút chính | Một màn hình chỉ một nút chính |
| Form | Nhãn trên, lỗi dưới trường, thông báo lỗi cụ thể |
| Bảng | Có sắp xếp, phân trang, trạng thái rỗng |
| Thông báo | Tự biến mất sau _N_ giây; lỗi nghiêm trọng phải đóng tay |

## 7. Khả năng tiếp cận

- Mọi phần tử tương tác dùng được bằng bàn phím, có `focus` rõ ràng.
- Ảnh có `alt`; biểu tượng chức năng có nhãn.
- Không dựa vào màu đơn thuần để truyền tải thông tin.
