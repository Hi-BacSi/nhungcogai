# Nhịp làm việc

> Vòng lặp chuẩn cho mỗi phiên. Mục đích: **không mất ngữ cảnh, không tuyên bố
> suông, không phình tài liệu**.

```text
  /mo-phien
      │
      ▼
  Lập kế hoạch & thực thi theo ADR + Use Case
      │
      ▼
  /doi-bang-chung
      │
      ▼
  /soat-truoc-khi-day (commit ở mốc xanh)
      │
      ▼
  /dong-phien
```

---

## 1. Mở phiên — `/mo-phien`

- [ ] **Mở phiên mới khi đổi việc**: chuyển sang tính năng hoặc đầu việc khác thì mở phiên mới để tránh lẫn ngữ cảnh.
- [ ] Đọc `AGENTS.md` (stack, quy tắc bắt buộc, điều cấm) và `docs/nhat-ky/NHIP-LAM-VIEC.md`.
- [ ] Đọc tệp nhật ký ngày gần nhất (`docs/nhat-ky/YYYY-MM-DD.md`) và các ADR / use case liên quan nếu được nhắc tới.
- [ ] Tóm tắt đúng 3 ý (**đang ở đâu · việc ưu tiên hôm nay · lưu ý nóng**), nhắc quy tắc mở phiên, rồi **dừng lại** chờ người dùng xác nhận kế hoạch trước khi sửa bất kỳ tệp nào.

---

## 2. Trong phiên

- [ ] **Lập kế hoạch trước khi sửa**: nêu rõ mục tiêu, các tệp sẽ chạm và cách kiểm chứng trước khi chỉnh sửa code hoặc tài liệu.
- [ ] **Đọc trước khi sửa**: kiểm tra `docs/PRD.md`, `docs/kien-truc.md`, mọi ADR `Accepted` và `docs/usecase/use-case.md`; chỉ làm việc đã có use case và không trái ADR `Accepted`.
- [ ] **Không sửa đè ADR cũ**: khi cần đổi công nghệ hoặc cấu trúc dữ liệu, phải viết ADR mới trước khi code.
- [ ] **Đòi bằng chứng (`/doi-bang-chung`)**: mỗi lần báo xong phải kèm lệnh nguyên văn + output terminal thật + `git diff --stat`. Không có bằng chứng = chưa xong.
- [ ] **Commit ở mốc xanh (`/soat-truoc-khi-day`)**: chỉ commit sau khi test/build xanh, đã soát diff và quét bí mật.
- [ ] **Dừng hỏi trước hành động rủi ro**: luôn hỏi xác nhận trước khi `git push` (đặc biệt `--force`), xóa file/thư mục, hoặc ghi/xóa/migrate CSDL thật; **tuyệt đối không** đọc, in hoặc commit `.env`.
- [ ] (2026-12-19) Khi dời component Web sâu thêm cấp thư mục (ví dụ `components/orders` → `components/features/orders`), dùng path alias `@/` thay cho import tương đối và chạy `npm run typecheck` để kiểm chứng.
- [ ] (2026-12-22) Tên field trả từ helper và tên field đọc ở repository bulk insert phải khớp nhau (có test assertion trên DB thật); không dùng Promise.all chạy song song nhiều câu query trên cùng một pg.PoolClient trong transaction.

---

## 3. Đóng phiên — `/dong-phien`

- [ ] **Chạy test trước khi đóng phiên**: từ Giai đoạn 4 trở đi (khi `src/` đã có mã nguồn và `AGENTS.md` Mục 3 đã có lệnh test), chạy lệnh test trước khi ghi nhật ký; ở Giai đoạn ≤ 3 (`src/` còn trống) ghi rõ lý do bỏ qua chạy test.
- [ ] Kiểm tra `git status` để không bỏ sót thay đổi chưa xử lý hoặc tệp ngoài phạm vi.
- [ ] **Ghi nhật ký cuối buổi** vào `docs/nhat-ky/YYYY-MM-DD.md` theo đúng 3 phần bắt buộc (và Mục 4 nếu có sự cố mới) trong `docs/nhat-ky/MAU-NHAT-KY.md` (nhiều phiên cùng ngày thì thêm mục phiên mới, không ghi đè).
- [ ] **Cập nhật bài học từ sự cố (nếu có)**: nếu trong phiên có phát sinh sự cố mới ở Mục 4 nhật ký, đề xuất 1 dòng `- [ ] ...` gắn ngày sự cố và **hỏi người dùng xác nhận** trước khi thêm vào `docs/nhat-ky/NHIP-LAM-VIEC.md`.
- [ ] Ghi đè **Mục 6 (`Trạng thái hiện tại`)** trong `AGENTS.md` (đúng 3 gạch đầu dòng) và kiểm tra `AGENTS.md` vẫn dưới 45 dòng (`wc -l AGENTS.md`).
