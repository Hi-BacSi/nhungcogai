---
description: Soát chất lượng mã nguồn trong src/ và tests/ theo 6 bước bắt buộc (kiểm thử, quy ước AGENTS.md, hàm dài/lồng sâu, N+1, bí mật sót, việc dở trong nhật ký) và in bảng Đạt / Chưa đạt — chỉ báo cáo, tuyệt đối không tự sửa bất kỳ tệp nào.
---

# /soat-chat-luong — Soát chất lượng mã nguồn

## Mục tiêu

Kiểm tra định kỳ chất lượng mã nguồn trong `src/` và bộ kiểm thử trong `tests/` theo 6
bước cố định, giúp phát hiện sớm test đỏ, vi phạm quy ước dự án, hàm quá dài/lồng quá sâu,
truy vấn N+1, bí mật lọt vào mã nguồn, và việc còn dở từ phiên trước — trước khi chúng
tích tụ thành nợ kỹ thuật.

> **Quy tắc bắt buộc:** **Chỉ báo cáo, tuyệt đối không tự sửa bất kỳ tệp nào.**
> Không sửa code, test, migration, tài liệu; không chạy lệnh thay đổi cấu trúc hay dữ liệu
> CSDL. Mọi đề xuất sửa chỉ nêu ra để người dùng quyết định.

---

## Phạm vi & điều kiện chạy

- **Phạm vi:** mã nguồn `src/`, bộ kiểm thử `tests/`, và nhật ký gần nhất trong `docs/nhat-ky/`.
- **Tài liệu đối chiếu:** `AGENTS.md` (stack, quy tắc bắt buộc, điều cấm) và mọi ADR `Accepted` trong `docs/adr/`.
- **Nếu `src/` hoặc `tests/` chưa có mã nguồn** (hoặc Mục 3 `AGENTS.md` chưa có lệnh test):
  - Vẫn chạy các bước có thể thực hiện (quét bí mật, đọc nhật ký).
  - Ở mỗi bước không thể chạy, ghi rõ *"Chưa có mã nguồn"* / *"Chưa có lệnh test"* và **đánh `Chưa đạt`** — tuyệt đối không tự đánh `Đạt` khi chưa có bằng chứng.
- **Không tự chạy** nếu người dùng chưa gõ `/soat-chat-luong`.

---

## Các bước thực hiện

### Bước 1 — Chạy toàn bộ kiểm thử theo lệnh trong `AGENTS.md`

1. Đọc Mục 3 `AGENTS.md` để lấy **lệnh Test** hiện hành.
2. Nếu Mục 3 vẫn còn _sẽ điền ở GĐ 4_: ghi rõ *"Chưa có lệnh test trong `AGENTS.md`"* và dừng bước này ở trạng thái `Chưa đạt`.
3. Nếu có lệnh: **chạy nguyên văn** lệnh đó và ghi lại output thật.
4. Báo cáo rõ:
   - **Số test xanh (pass):** …
   - **Số test đỏ (fail):** …
   - **Số test bị skip:** … (nếu có)
   - Tên các test đỏ (nếu có).
- **Đạt khi:** toàn bộ test xanh, không có test đỏ mới, không có test bị `skip` mới.

### Bước 2 — Tìm chỗ vi phạm quy ước trong `AGENTS.md`

Đối chiếu mã nguồn `src/` và `tests/` với Mục 1, 2, 4, 5 của `AGENTS.md`:

- [ ] **Ranh giới quyền & nghiệp vụ:** mọi kiểm tra `AUTH-002` và mọi giao dịch tồn kho FEFO chỉ nằm trong `src/api` + PostgreSQL; `src/web` **không** truy cập CSDL trực tiếp (không import driver/ORM/`DATABASE_URL`).
- [ ] **Tiền tệ:** số tiền là `INTEGER` VND, không dùng `FLOAT`/`REAL`/`DOUBLE`/số thực cho tiền.
- [ ] **Đặt tên CSDL:** tiếng Anh `snake_case`; bảng số nhiều; PK `id`; FK `<bảng_số_ít>_id`; mốc thời gian đuôi `_at`; boolean `is_`/`has_`; ràng buộc `pk_`/`fk_`/`uq_`/`ck_`; chỉ mục `idx_`; không bắt đầu bằng số; không trùng từ khóa SQL.
- [ ] **Kiến trúc theo ADR `Accepted`:** 3 thành phần `web` + `api` + `postgres`; image/binary hỗ trợ `linux/arm64`; frontend gọi qua `hooks/` → `api/client.ts` (không gọi `fetch` rải rác).
- [ ] **Điều cấm:** không sửa migration đã chạy; không sửa test để lách luật (`skip`, `todo`, `only`); không commit `.env`.
- **Đạt khi:** không phát hiện vi phạm nào. Liệt kê cụ thể `tệp:dòng` + quy ước bị vi phạm cho từng chỗ sai.

### Bước 3 — Tìm hàm dài quá 60 dòng hoặc lồng quá sâu

Quét toàn bộ hàm/method trong `src/` và `tests/`. Với mỗi hàm:

1. **Độ dài:** đếm số dòng thân hàm (không tính dòng trống và dòng chỉ có `}`).
   - **Ngưỡng:** **> 60 dòng** ⇒ báo vi phạm.
2. **Độ lồng:** đếm số tầng khối điều khiển xếp chồng (`if`/`else if`/`for`/`for…of`/`while`/`switch`/`try`/callback lồng nhau).
   - **Ngưỡng:** **≥ 4 tầng** ⇒ báo vi phạm.
3. **Liệt kê:** `tệp:dòng_bắt_đầu-dòng_kết_thúc` · tên hàm · độ dài (dòng) · độ lồng sâu nhất (tầng).
- **Đạt khi:** không có hàm nào vượt cả hai ngưỡng. Nếu chỉ để `eslint`/`oxlint` chạy được thì vẫn phải kiểm tra tay và ghi rõ công cụ đã dùng.

### Bước 4 — Tìm chỗ gọi cơ sở dữ liệu trong vòng lặp (nguy cơ N+1)

Quét `src/` (ưu tiên `src/api`) tìm lệnh gọi DB đặt **bên trong** vòng lặp:

- **Mẫu gọi DB:** `.query(`, `.execute(`, `.raw(`, `pool.`, `client.query`, `db.`, `knex(`, ORM tương đương có `await`.
- **Mẫu vòng lặp:** `for (`, `for…of`, `for…in`, `while (`, `do {`, `.forEach(`, `.map(async`, `.reduce(async`, `Promise.all(` với callback gọi DB.
- **Liệt kê:** `tệp:dòng` · đoạn gọi DB · vòng lặp bao quanh · số lần chạy ước tính (nếu suy ra được từ code).
- **Đạt khi:** không có lệnh gọi DB nằm trong vòng lặp. Nếu có, đề xuất hướng sửa (gom `WHERE … IN (…)`, `JOIN`, hoặc `UNNEST`) nhưng **không tự sửa**.

### Bước 5 — Tìm bí mật còn sót trong mã nguồn

> Tuân thủ `docs/nhat-ky/NHIP-LAM-VIEC.md` và `.agents/rules/bao-mat-va-quyen.md`:
> **tuyệt đối không đọc, mở hay in giá trị** từ `.env`/`.env.*` hay bất kỳ tệp bí mật.
> Chỉ báo **tên tệp, số dòng, loại mẫu**; **không in giá trị thật** ra báo cáo.

1. Kiểm tra tệp bí mật bị track: `git ls-files | grep -E '(^|/)\.env($|\.)'` và các khóa/chứng chỉ (`*.pem`, `*.key`, `id_rsa`, `*.p12`).
2. Quét chuỗi nghi là bí mật đã hardcode trong `src/` và `tests/`:
   ```bash
   grep -rnEi '(secret|password|passwd|token|api[_-]?key|private[_-]?key|authorization)[[:space:]]*[:=]' src tests
   ```
   và tìm URI CSDL có mật khẩu: `postgres(ql)?://[^:]+:[^@]+@`
3. Thay giá trị bằng `***` trong mọi trích dẫn.
- **Đạt khi:** không có `.env`/khóa bị track và không có chuỗi bí mật hardcode. Nếu phát hiện: **báo ngay và ưu tiên cao nhất**, khuyến nghị xoay khóa.

### Bước 6 — Liệt kê việc đang dở dang trong nhật ký gần nhất

1. Liệt kê `docs/nhat-ky/YYYY-MM-DD.md`, **bỏ qua** `MAU-NHAT-KY.md` và `NHIP-LAM-VIEC.md`, chọn **ngày lớn nhất**.
2. Nếu chưa có nhật ký nào: ghi *"Chưa có nhật ký phiên trước"*.
3. Đọc mục **"Việc còn dở (để phiên sau vào việc ngay)"** của phiên mới nhất và tóm tắt ngắn gọn:
   - Việc còn thiếu · Đang ở đâu (commit nền) · Bước đầu tiên ngay khi mở phiên sau · Vướng mắc/Rủi ro đang mở.
4. Đối chiếu với Mục 6 `AGENTS.md` xem còn lệch nhau không.
- **Đạt khi:** danh sách việc dở đã được liệt kê đầy đủ và khớp `AGENTS.md` Mục 6. Trạng thái này **luôn ghi `Chưa đạt` nếu còn việc dở dang cần xử lý**, và `Đạt` chỉ khi việc dở chỉ còn là ghi chú không chặn mốc hiện tại.

---

## Đầu ra bắt buộc

In ra đúng bảng sau (chỉ báo cáo, không hành động):

| # | Bước kiểm tra | Kết quả | Chi tiết phát hiện |
|---|---|---|---|
| 1 | Chạy toàn bộ kiểm thử theo lệnh trong `AGENTS.md` | `Đạt` / `Chưa đạt` | _Số test xanh / đỏ / skip; tên test đỏ; hoặc "Chưa có lệnh test"_ |
| 2 | Vi phạm quy ước trong `AGENTS.md` | `Đạt` / `Chưa đạt` | _`tệp:dòng` + quy ước vi phạm, hoặc "Không phát hiện"_ |
| 3 | Hàm > 60 dòng hoặc lồng ≥ 4 tầng | `Đạt` / `Chưa đạt` | _`tệp:dòng` · tên hàm · độ dài · độ lồng, hoặc "Không phát hiện"_ |
| 4 | Gọi CSDL trong vòng lặp (N+1) | `Đạt` / `Chưa đạt` | _`tệp:dòng` · đoạn gọi · vòng lặp, hoặc "Không phát hiện"_ |
| 5 | Bí mật còn sót trong mã nguồn | `Đạt` / `Chưa đạt` | _`tệp:dòng` · loại mẫu (giá trị đã che `***`), hoặc "Không phát hiện"_ |
| 6 | Việc đang dở trong nhật ký gần nhất | `Đạt` / `Chưa đạt` | _Tệp nhật ký ngày … · danh sách việc dở · bước đầu tiên phiên sau_ |

Sau bảng, thêm phần ngắn:

- **Tóm tắt:** tổng số `Đạt` / `Chưa đạt` trên 6 bước.
- **Khuyến nghị ưu tiên:** liệt kê 1–5 việc nên xử lý trước (chỉ nêu, không tự sửa).
- Rồi **dừng lại** chờ người dùng quyết định.

---

## Cấm

- **Chỉ báo cáo, tuyệt đối không tự sửa bất kỳ tệp nào** — không sửa code, test, migration, tài liệu, cấu hình; không chạy lệnh thay đổi cấu trúc/dữ liệu CSDL.
- Không đọc, in, log hay sao chép giá trị từ `.env` hoặc tệp bí mật; không đưa giá trị bí mật vào báo cáo.
- Không tự đánh `Đạt` cho bước chưa thực sự chạy hoặc chưa có bằng chứng; mỗi bước phải kèm lệnh đã chạy và kết quả thật.
- Không sửa/xóa test để làm xanh kết quả bước 1.
- Không tự cam kết, không tự `git add`, không tự `git push`.
