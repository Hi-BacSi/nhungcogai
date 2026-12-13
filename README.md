# Những Cô Gái

Dự án cá nhân được tổ chức theo chuẩn doanh nghiệp ngay từ ngày đầu: tài liệu
là bộ nhớ dài hạn của dự án, code chỉ được viết sau khi đã có PRD, kiến trúc và
ADR tương ứng.

> Trạng thái: **Giai đoạn 1 — khung nền tảng**. Chưa có code nghiệp vụ,
> `src/` đang trống.

---

## 1. Vai trò từng thư mục

| Thư mục | Vai trò |
|---|---|
| `.agents/` | Cấu hình cho Google Antigravity: `rules/` (quy tắc luôn bật), `workflows/` (lệnh mở/đóng phiên, đòi bằng chứng, soát trước khi push), `skills/` (kỹ năng tái sử dụng). |
| `docs/` | Bộ nhớ dài hạn: `PRD.md`, `usecase/` (phỏng vấn, nghiệp vụ, use case, phạm vi, nợ), `adr/` (quyết định kiến trúc), `database/` (sơ đồ, truy vấn), `nhat-ky/` (nhật ký phiên), `templates/` (mẫu chuẩn). |
| `src/` | Mã nguồn ứng dụng — sẽ được dựng khung ở Giai đoạn 4. |
| `tests/` | Kiểm thử tự động (unit, integration, e2e). |
| `data/` | Cơ sở dữ liệu cục bộ khi chạy dev (không commit dữ liệu thật). |
| `seed/` | Dữ liệu mẫu để nạp vào môi trường dev. |
| `scripts/` | Script tiện ích: thiết lập, build, sao lưu, kiểm tra dữ liệu. |

---

## 2. Cài đặt từ máy trắng

Yêu cầu trước: đã có `git`. Runtime cụ thể (Node/Python/…) sẽ được ghi vào đây
ngay khi `docs/adr/001-chon-cong-nghe.md` được chốt ở trạng thái `Accepted`.

```bash
# 1. Lấy mã nguồn
git clone <URL_REPO> nhungcogai-final
cd nhungcogai-final

# 2. Tạo tệp biến môi trường từ mẫu (KHÔNG commit tệp .env)
cp .env.example .env
#    → mở .env và điền giá trị thật cho môi trường của bạn

# 3. Cài phụ thuộc
#    → lệnh cụ thể sẽ bổ sung sau khi chốt ADR 001

# 4. Chạy ứng dụng
#    → lệnh cụ thể sẽ bổ sung sau khi chốt ADR 001
```

---

## 3. Quy ước tên

- Thư mục và tệp kỹ thuật: tiếng Anh, không dấu, chữ thường, nối bằng `-`.
- Tài liệu nghiệp vụ: tiếng Việt có dấu (nội dung), tên tệp không dấu.

---

## 4. Biến môi trường

Xem `.env.example` để biết danh sách biến cần khai báo. Không bao giờ commit `.env`.
