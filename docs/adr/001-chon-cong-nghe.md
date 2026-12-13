# ADR 001 — Chọn công nghệ nền tảng

| | |
|---|---|
| **Trạng thái** | `Accepted` |
| **Ngày đề xuất** | 2026-12-12 |
| **Người đề xuất** | Chủ dự án (1 người tự vibe code, nền JavaScript/HTML/CSS cơ bản) |
| **Liên quan** | [kien-truc.md](../kien-truc.md) · [PRD.md](../PRD.md) · [pham-vi.md](../usecase/pham-vi.md) |

> Trạng thái hợp lệ: `Proposed` → `Accepted` / `Rejected` / `Superseded by ADR-xxx`.
> **Không sửa nội dung một ADR đã `Accepted`** — tạo ADR mới để thay thế.

## 1. Bối cảnh

**Dự án:** *Những Cô Gái* — nguồn sự thật duy nhất cho vận hành sữa chua nếp cẩm, mô hình đa sản phẩm, **2 chi nhánh độc lập hoàn toàn** (Sài Gòn đang chạy, Bảo Lộc chưa khai trương), thay thế 2 nhóm Zalo/Telegram và giấy note tay.

**Phạm vi Bản đầu (không đổi trong ADR này):** đúng **8 use case Must** theo [pham-vi.md](../usecase/pham-vi.md) — `UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32`. Vòng nghiệp vụ khép kín: Đăng nhập → Cấu hình SP/combo → Nấu & nhập lô → Tồn tủ lạnh FEFO → Lên đơn → Soạn & giao FEFO → Thu tiền → Báo cáo lãi lỗ tách chi nhánh.

**Đặc thù kỹ thuật bắt buộc phải đáp ứng:**

| Yêu cầu | Hệ quả kỹ thuật |
|---|---|
| Phân quyền **2 trục độc lập** `Chức vụ (Role)` × `Phạm vi chi nhánh (Branch Scope)`, multi-role, kiểm tra **phía máy chủ** | Middleware kiểm quyền dùng chung mọi route; vi phạm trả `AUTH-002` |
| Xuất kho **FEFO**, chống soạn trùng (`UC-14`), trừ cả hộp tặng kèm | Transaction ACID có khóa dòng (`SELECT … FOR UPDATE`) |
| Tiền tệ tính lãi lỗ chia cho 5 founder (`UC-32`) | Số tiền lưu **số nguyên VND**, không dùng số thực |
| Nhật ký thao tác nhạy cảm **chỉ ghi thêm** (`UC-34`, Bản đầu ghi log nền) | Bảng append-only, không có API sửa/xóa |
| Tác vụ định kỳ Bản sau (`UC-08` cảnh báo hạn, `UC-24`, `UC-25`) | Scheduler/cron phía máy chủ |

**Ràng buộc triển khai thực tế:**

- **Đội ngũ:** 1 người, tự vibe code, quen **JavaScript/HTML/CSS cơ bản** (chưa có kinh nghiệm hệ thống phân tán).
- **Quy mô:** 5–20 người dùng nội bộ, ~100–500 bản ghi/ngày; **nhưng có tích hợp Landing Page, quản lý nội dung (CMS)** để sau này đón nhiều người truy cập mua hàng (B2C).
- **Hạ tầng & ngân sách:** VPS **Oracle Cloud 4 Core ARM64 – 24GB RAM**, chạy Docker miễn phí; **mọi image/binary bắt buộc hỗ trợ `linux/arm64`**. Ngân sách vận hành ~0 đ/tháng.
- **Thời hạn Bản đầu:** mục tiêu 3–5 ngày; với quyết định này **chấp nhận kéo dài hợp lý** đổi lấy kiến trúc tách Frontend/Backend bền vững, không phải đập đi làm lại khi mở B2C.
- **Rủi ro hạ tầng:** VPS miễn phí duy nhất ⇒ dữ liệu sổ sách phải được sao lưu tự động ra ngoài VPS.

**Vì sao việc chọn công nghệ đáng phải ghi thành quyết định:** đây là quyết định ràng buộc mọi quyết định sau (thiết kế CSDL, phân quyền, cách viết transaction FEFO, cách deploy, chi phí vận hành). Thay đổi nó về sau đồng nghĩa viết lại tầng nghiệp vụ và toàn bộ truy vấn — đúng loại quyết định một chiều, khó đảo ngược.

### Đối chiếu 4 mức kiến trúc của khóa học

| Mức | Nội dung | Đánh giá với dự án này | Kết luận |
|---|---|---|---|
| **Mức 1** | Một máy, một tệp SQLite + Node/Express | Kịp hạn 3–5 ngày, hợp 8 UC nội bộ + Landing Page SSR. Nhưng SQLite chỉ cho 1 tiến trình ghi, kiểu dữ liệu lỏng (`STRICT` phải tự bật), yếu khi mở B2C ghi đơn đồng thời và khi CMS cần tìm kiếm/JSON linh hoạt. | Dùng làm **đối chứng** (Phương án C), và làm nền cho **Phương án A** |
| **Mức 2** | BaaS (Supabase…) | Bản Cloud: tự pause sau 7 ngày không truy cập, egress ~5GB/tháng dễ vượt khi có Landing Page nhiều ảnh; phải học Postgres RLS để diễn đạt phân quyền multi-role 2 trục + viết RPC cho FEFO. Bản Self-host: ~10–12 container, nặng cấu hình, dễ vướng lỗi `arm64`. | **Loại** |
| **Mức 3** | Tách Frontend & Backend qua API | Khớp tầm nhìn: SEO/SSR cho Landing Page & CMS, UI mượt cho giỏ hàng B2C và màn hình shipper, API rạch ròi, sẵn sàng mở App Mobile / `UC-18` sau này. Cái giá là phức tạp hơn và kéo dài thời gian Bản đầu. | **Chọn (Phương án B)** |
| **Mức 4** | Nhiều tầng có Cache/Queue | Thừa ở quy mô này: chưa có lưu lượng cần cache phân tán hay hàng đợi. Nhu cầu cache Landing Page giải quyết bằng CDN miễn phí (Cloudflare) thay vì tự dựng Redis/RabbitMQ. | **Loại** (mở lại khi có bằng chứng nghẽn) |

## 2. Các phương án đã cân nhắc

### Phương án A — Mức 1 nâng cấp CSDL: Monolith Node.js 22 + Express + PostgreSQL 16 + SSR

- **Mô tả:** Một codebase duy nhất. Express render HTML bằng EJS + Tailwind CSS + Vanilla JS (hoặc HTMX). Public route `/` cho Landing Page/CMS, route nội bộ `/admin/*` bảo vệ bằng middleware `AUTH-002`. PostgreSQL 16 thay SQLite để đón đầu CMS/B2C. Docker Compose 2 container (`app` + `postgres`).
- **Ưu điểm:**
  - Nhanh nhất để ra Bản đầu — đúng mục tiêu **3–5 ngày**, thuần JS/HTML/CSS.
  - Chuẩn SEO tự nhiên: server trả HTML hoàn chỉnh.
  - PostgreSQL đủ mạnh cho transaction FEFO (`SELECT … FOR UPDATE`), `INTEGER` tiền tệ, `JSONB` cho CMS.
  - 1 repo, 1 tiến trình, không CORS, không đồng bộ state giữa 2 service.
- **Nhược điểm:**
  - Khi B2C/CMS cần tương tác dày (giỏ hàng nhiều bước, mã giảm giá, thanh toán realtime, soạn thảo kéo-thả) thì Vanilla JS rất nhanh rối và khó bảo trì.
  - Public và nội bộ chung một tiến trình: traffic công khai đột biến có thể làm chậm màn hình của bếp/shipper nếu thiếu lớp cache.
- **Rủi ro chính:** Cấu trúc trộn lẫn route công khai và nghiệp vụ nội bộ nếu không kỷ luật tách tầng ⇒ khi cần nâng lên Mức 3 phải viết lại.

### Phương án B — Mức 3: Tách Frontend (Next.js) & Backend API (Express) + PostgreSQL 16

- **Mô tả:** Ba thành phần độc lập trong Docker Compose:
  - `web` — **Next.js 15 (App Router, React 19, Tailwind CSS)**: SSR/ISR cho Landing Page & CMS, SPA cho giỏ hàng B2C và màn hình nội bộ (bếp, shipper).
  - `api` — **Express 4.21+**: REST API thuần JSON, nắm **toàn bộ** nghiệp vụ và phân quyền AUTH-002.
  - `db` — **PostgreSQL 16** (`postgres:16-alpine`).
  - Cả 3 image đều hỗ trợ `linux/arm64`. Reverse proxy (Caddy/Nginx) giữ **chung một domain**: `/api/*` → `api`, còn lại → `web`.
- **Ưu điểm:**
  - Ranh giới bảo mật rạch ròi: mọi kiểm tra quyền và giao dịch tồn kho nằm ở backend, Frontend không thể "đi tắt".
  - SEO tốt (SSR/ISR) **và** UI mượt cho B2C/CMS/shipper; tách trách nhiệm rõ ràng.
  - Sẵn sàng mở rộng: App Mobile cho shipper, tích hợp đơn vị vận chuyển ngoài (`UC-18`) chỉ cần gọi lại API có sẵn.
  - Cùng domain qua reverse proxy ⇒ không đau đầu CORS.
- **Nhược điểm:**
  - Phức tạp gấp đôi: 2 codebase, 3 container, auth/cookie phải chia sẻ giữa 2 service (Cookie `HttpOnly` do `api` phát, `web` đọc qua Server Component).
  - Next.js App Router (Server/Client Components, caching) dễ sinh lỗi hydration với người mới.
- **Rủi ro chính:** **Vỡ tiến độ**: thời gian dựng hạ tầng, cấu hình build `arm64` và sửa lỗi auth/state lấn át thời gian làm 8 UC nghiệp vụ.

### Phương án C — Mức 1 thuần: Node.js + Express + SQLite + SSR

- **Mô tả:** Đúng nguyên bản Mức 1 của khóa học: một container Node, một tệp `data/app.db`, 1 file backup = toàn bộ dữ liệu.
- **Ưu điểm:** Đơn giản nhất có thể; deploy, backup, debug đều tầm 1 nút bấm; miễn nhiễm các vấn đề kết nối/migration.
- **Nhược điểm:** Chỉ 1 writer tại một thời điểm (`SQLITE_BUSY` khi mở B2C ghi đơn đồng thời); kiểu dữ liệu lỏng, phải tự bật `STRICT`, `foreign_keys`, `WAL`; khó lưu/truy vấn nội dung CMS linh hoạt; phải migrate schema + viết lại truy vấn khi lên PostgreSQL.
- **Rủi ro chính:** Được chọn vì tiện hôm nay, nhưng chặn đường B2C/CMS ngày mai ⇒ trả nợ kỹ thuật đúng lúc phải gấp nhất.

## 3. Tiêu chí so sánh

| Tiêu chí | Trọng số | A — Monolith + Postgres | B — Next.js + Express + Postgres | C — Monolith + SQLite |
|---|---|---|---|---|
| Phù hợp với kỹ năng hiện có (JS/HTML/CSS) | Cao | ⭐⭐⭐⭐⭐ Cao nhất — 1 repo, SSR quen thuộc | ⭐⭐⭐ Thấp hơn — React/App Router là mảng mới | ⭐⭐⭐⭐⭐ Cao — gần nhất với HTML/CSS |
| Tốc độ ra bản đầu (mục tiêu 3–5 ngày) | Cao | ⭐⭐⭐⭐⭐ Nhanh nhất | ⭐⭐ Chậm nhất (chấp nhận kéo dài) | ⭐⭐⭐⭐⭐ Nhanh |
| Chi phí vận hành | Trung bình | ⭐⭐⭐⭐⭐ 0 đ (2 container) | ⭐⭐⭐⭐ 0 đ (3 container, RAM 24GB dư) | ⭐⭐⭐⭐⭐ 0 đ (1 container) |
| Hệ sinh thái & tài liệu | Trung bình | ⭐⭐⭐⭐ Tài liệu Express/EJS rất nhiều, ít khái niệm | ⭐⭐⭐⭐⭐ Next.js + Express là chuẩn phổ biến nhất hiện nay | ⭐⭐⭐⭐ Nhiều, nhưng nhiều mẹo SQLite phải biết |
| Khả năng mở rộng về sau (Landing Page, CMS, B2C, App Mobile) | Thấp *(nhưng đang là động lực chính của quyết định này)* | ⭐⭐⭐ UI phải viết lại khi B2C phức tạp | ⭐⭐⭐⭐⭐ Mở rộng tự nhiên, API dùng lại được | ⭐⭐ Phải migrate CSDL trước đã |
| **Khớp với quyết định ưu tiên của chủ dự án** | — | Khớp hạn nhưng hụt tầm nhìn B2C | **Khớp cả 2 — chọn** | Không khớp tầm nhìn B2C/CMS |

## 4. Quyết định

**Chọn Phương án B — Mức 3 (tách Frontend & Backend qua REST API).** Đây không phải phương án nhanh nhất, nhưng là phương án duy nhất đáp ứng đồng thời hai mục tiêu đã được chủ dự án xác nhận: (1) khép kín 8 UC vận hành nội bộ với phân quyền 2 trục và transaction FEFO an toàn, và (2) mở đường cho Landing Page, CMS và luồng khách B2C đặt hàng mà **không phải thay CSDL hay viết lại tầng nghiệp vụ**. Mọi kiểm tra quyền `AUTH-002` và mọi giao dịch tồn kho nằm ở backend Express + PostgreSQL, nên frontend chỉ là lớp trình bày — sai sót ở UI không thể làm hỏng sổ sách. Thời gian Bản đầu được phép kéo dài hợp lý (dự kiến ~7–10 ngày làm việc thay vì 3–5), đổi lấy một nền tảng không phải đập đi làm lại.

```text
Ngôn ngữ / runtime : Node.js 22 LTS (image linux/arm64)
Backend Framework  : Express 4.21+ — REST API thuần JSON (toàn bộ nghiệp vụ + AUTH-002)
Frontend Framework : Next.js 15 (App Router, React 19, Tailwind CSS) — SSR/ISR + SPA
Cơ sở dữ liệu      : PostgreSQL 16 (postgres:16-alpine, linux/arm64)
Giao diện          : Next.js + Tailwind CSS (mobile-first cho bếp & shipper)
Kiểm thử           : Vitest + Supertest (service/API) · Playwright (E2E luồng UC-14 → UC-16)
Đóng gói           : Docker Compose 3 container (web + api + postgres, linux/arm64)
                     + Caddy/Nginx reverse proxy chung domain (/api/* → api, còn lại → web)
```

## 5. Hệ quả

### Tích cực

- **Ranh giới bảo mật rõ ràng:** phân quyền 2 trục, kiểm tra tồn kho, ghi log nhạy cảm chỉ tồn tại một nơi duy nhất ở `api`; frontend không thể vô tình bỏ qua `AUTH-002`.
- **Transaction FEFO chắc chắn:** PostgreSQL `SELECT … FOR UPDATE` trong khối transaction xử lý gọn chống soạn trùng (`UC-14`) và trừ cả hộp tặng kèm; số tiền `INTEGER` VND loại bỏ sai số làm lệch báo cáo chia lợi nhuận (`UC-32`).
- **Đón B2C & CMS không cần đổi nền:** Next.js SSR/ISR cho SEO Landing Page/bài viết; `JSONB` cho nội dung CMS linh hoạt; API sẵn sàng cho App Mobile shipper và `UC-18` (đơn vị vận chuyển ngoài) khi mở lại.
- **Chi phí 0 đ/tháng:** 3 container chạy thừa trên VPS 4 Core/24GB RAM sẵn có; Cloudflare Free làm CDN cho trang công khai.
- **Sẵn sàng tác vụ định kỳ Bản sau** (`UC-08`, `UC-24`, `UC-25`) bằng cron gọi vào `api` hoặc job trong tiến trình backend — không cần dựng thêm tầng Queue.

### Tiêu cực / phải chấp nhận (đánh đổi)

- **Thời gian Bản đầu dài hơn mốc 3–5 ngày** (dự kiến 7–10 ngày làm việc) — đây là cái giá đã được chủ dự án chấp nhận có ý thức.
- **Đường cong học tập cao hơn:** React/Next.js App Router, chia sẻ cookie `HttpOnly` giữa `web` và `api`, quản lý 3 container và biến môi trường. Rủi ro lỗi hydration/caching của Next.js khi vibe code bằng AI.
- **Nhiều bộ khung hơn để bảo trì:** 2 codebase, 2 `package.json`, migration CSDL, reverse proxy — nhiều điểm có thể hỏng hơn Phương án A.
- **Cần kỷ luật kiến trúc:** nếu frontend gọi thẳng DB hoặc backend trả HTML, lợi ích của Mức 3 biến mất mà độ phức tạp vẫn còn.

### Điều kiện áp dụng bắt buộc (guardrails — nếu vi phạm thì phải tạo ADR mới)

1. **Phạm vi không phình:** Bản đầu vẫn chỉ làm đúng **8 UC** của [pham-vi.md](../usecase/pham-vi.md). Landing Page & CMS làm ở pha sau (tối đa 1 trang giới thiệu tĩnh không đụng CSDL trước khi xong Bản đầu).
2. **Một nguồn quyền duy nhất:** mọi kiểm tra `AUTH-002` và mọi giao dịch tồn kho (`UC-14`, `UC-16`) chỉ nằm trong `api` + PostgreSQL, chạy trong transaction; frontend không bao giờ truy cập CSDL trực tiếp.
3. **Một domain qua reverse proxy:** Caddy/Nginx định tuyến `/api/*` → `api`, còn lại → `web`; cookie phiên là `HttpOnly` + `Secure` + `SameSite=Lax`; Cloudflare Free cache Landing Page/ảnh tĩnh để traffic công khai không chạm vào server nội bộ.
4. **Sao lưu tự động ra ngoài VPS:** cron hằng đêm `pg_dump` (kèm đồng bộ thư mục ảnh `uploads/` khi có CMS) đẩy bản sao ra Google Drive / Cloudflare R2 / Telegram. Không có backup thì không được chạy dữ liệu thật.
5. **Tương thích `arm64` là điều kiện tiên quyết:** mọi image/binary mới thêm vào `docker-compose` phải kiểm tra có tag `linux/arm64` trước khi dùng (áp dụng cả cho Playwright CI nếu chạy trên VPS).

### Việc phải làm ngay sau khi `Accepted`

- [x] Điền Mục 1 & 3 trong `AGENTS.md` (stack + ghi chú lệnh thường dùng)
- [ ] Cập nhật `.env.example` theo biến mới (DATABASE_URL, SESSION_SECRET, API_URL, NEXT_PUBLIC_*)
- [ ] Dựng khung `src/` ở Giai đoạn 4 (`src/api`, `src/web`, `docker-compose.yml`)
- [ ] Thông báo cho 5 founder biết stack đã chốt và các điều kiện guardrails ở Mục 5
- [ ] Cập nhật `docs/kien-truc.md` phản ánh kiến trúc 3 thành phần (web/api/db) khớp ADR này

## 6. Lịch sử

| Ngày | Thay đổi | Người thực hiện |
|---|---|---|
| 2026-12-12 | Tạo bản nháp (3 phương án mức 1/2/3) | Chủ dự án |
| 2026-12-12 | Bổ sung yêu cầu Landing Page, CMS và lượng truy cập B2C; loại Mức 2 & Mức 4 | Chủ dự án |
| 2026-12-12 | Chốt **Phương án B** (Next.js + Express + PostgreSQL 16) — chuyển trạng thái `Accepted` | Chủ dự án |
