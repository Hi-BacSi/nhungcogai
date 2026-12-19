---
name: them-man-hinh
description: Quy trình chuẩn khi thêm màn hình mới, tạo trang mới, dựng màn hình quản trị, form tạo/sửa hoặc triển khai lát dọc (vertical slice) — từ đọc tài liệu nghiệp vụ, dựng khung, viết test đến tự kiểm tra giao diện.
---

# Skill: Thêm màn hình mới

## Khi nào dùng

Khi cần thêm một màn hình/trang mới vào ứng dụng, dù là màn hình chính hay màn
hình phụ, có hoặc chưa có use case tương ứng.

## Điều kiện tiên quyết

1. **BẮT BUỘC đọc `@docs/quy-uoc-giao-dien.md`** — tuân thủ tên thư mục, tiền tố class CSS `ncg-`, bảng màu, cỡ chữ, khoảng cách, 4 khối chuẩn màn quản trị, vùng chạm tối thiểu `44px`, định dạng tiền tệ (`35.000 đ`, không thập phân) và 4 trạng thái UI (`Tải`, `Trống`, `Lỗi`, `Có dữ liệu`).
2. **BẮT BUỘC đọc `@docs/bang-ma-loi.md`** — lấy đúng câu tiếng Việt theo cột `Mã lỗi`; **không tự chế thông báo mới, cần mã mới thì thêm vào `@docs/bang-ma-loi.md` trước**.
3. Đọc `@docs/usecase/use-case.md` và `@docs/man-hinh.md` — tìm use case và mã màn hình `SCR-*` mà màn hình này phục vụ.
   - Nếu **chưa có** use case: dừng lại, bổ sung use case theo
     `docs/templates/mau-use-case.md` trước khi code.
4. Kiểm tra `@docs/kien-truc.md` để biết màn hình nằm ở tầng nào (`src/web`), gọi REST API nào (`src/api`).
5. Xem `templates/` để lấy khung tệp chuẩn cho cả lát dọc:
   - `templates/backend/`: `repository.template.js` (`withTransaction` + `UNNEST`/multi-row `INSERT`, tránh N+1), `service.template.js` (chỉ ném `AppError`), `route.template.js` (`authn` → `authz` → `validate` → `service`), `openapi.template.js`, `migration.up.template.sql` / `migration.down.template.sql`.
   - `templates/frontend/`: `api-client.template.ts` (qua `@/api/client`), `hook.template.ts`, `list-page.template.tsx`, `detail-page.template.tsx`, `form-component.template.tsx` (dùng alias `@/`).
   - `templates/tests/`: `service.unit.test.template.js`, `api.integration.test.template.js` (có sẵn ca `401`/`403`/`422`), `flow.e2e.spec.template.js`.
6. **Giữ mã gọn khi nhân bản:** hàm `<= 60` dòng, độ lồng `< 4` tầng, trang `<= 200–300` dòng (tách component con sang `components/features/<domain>/` nếu dài hơn).

## Các bước

1. **Chốt phạm vi màn hình** bằng 3 dòng: ai dùng, làm được gì, dữ liệu lấy từ đâu.
2. **Dựng khung tệp** theo mẫu trong `templates/`, đặt đúng thư mục trong `src/`.
3. **Xử lý đủ 4 trạng thái**: loading, empty, error, có dữ liệu.
4. **Viết test** cho các luồng chính và ít nhất 1 luồng lỗi, đặt trong `tests/`.
5. **Tự kiểm tra giao diện** trên màn hình nhỏ nhất và lớn nhất được hỗ trợ.
6. **Báo cáo bằng chứng** theo `/doi-bang-chung`: lệnh test, output thật, `git diff --stat`.

## Danh sách kiểm tra trước khi báo xong

- [ ] Có use case tương ứng trong `docs/usecase/use-case.md`
- [ ] Đủ 4 trạng thái: Tải / Trống / Lỗi / Có dữ liệu theo `@docs/quy-uoc-giao-dien.md`
- [ ] Đúng tiền tố CSS `ncg-`, 4 khối màn quản trị, hệ màu/chữ, vùng chạm `≥ 44px` và định dạng tiền `35.000 đ` trong `@docs/quy-uoc-giao-dien.md`
- [ ] Mã lỗi & câu hiển thị lấy nguyên văn từ `@docs/bang-ma-loi.md` (không tự chế thông báo), không lộ chi tiết kỹ thuật
- [ ] Có test và test xanh
- [ ] Không có bí mật trong mã; không hardcode URL/ khoá
- [ ] Đã cập nhật `docs/usecase/use-case.md` nếu phát sinh tình huống mới

## Cấm

- Không tự đặt tên/màu ngoài quy ước giao diện.
- Không gọi thẳng CSDL từ màn hình; đi qua tầng nghiệp vụ.
