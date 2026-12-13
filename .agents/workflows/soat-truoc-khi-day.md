---
description: Soát trước khi đẩy — chạy test, rà diff và quét bí mật trước khi push lên remote.
---

# /soat-truoc-khi-day — Soát trước khi push

## Mục tiêu

Không đẩy lên remote thứ gì chưa qua kiểm tra: test đỏ, diff rác, hay bí mật lọt vào.

## Danh sách kiểm tra (theo thứ tự)

### 1. Kiểm thử

```bash
# lệnh test chuẩn của dự án — điền sau khi chốt ADR 001
```

- **Yêu cầu:** toàn bộ test xanh, không có test bị `skip` mới.
- Nếu có test đỏ: dừng, sửa nguyên nhân. **Cấm sửa/xoá test để cho xanh.**

### 2. Xem diff

```bash
git status --short
git diff
git diff --staged
git log --oneline -5
```

- Đọc từng thay đổi; loại bỏ file rác, log, `data/*.db`, tệp tạm.
- Xác nhận không có thay đổi ngoài phạm vi việc đang làm.

### 3. Rà soát bí mật

```bash
git diff --cached --name-only | grep -E '\.env($|\.)' || echo "OK: không có .env"
git diff --cached | grep -inE '(secret|password|token|api[_-]?key|private[_-]?key)\s*[:=]' || echo "OK: không phát hiện mẫu bí mật"
```

- Không có `.env` trong staged.
- Không có chuỗi giống khoá/ token/ mật khẩu trong diff.
- Nếu nghi ngờ: **dừng lại và báo ngay**, không đẩy.

### 4. Đóng phiên trước khi đẩy

- Đã chạy `/dong-phien` (nhật ký + Mục 6 `AGENTS.md`) chưa?
- Commit message rõ ràng, mô tả *vì sao* thay đổi?

## 5. Chỉ khi tất cả đạt

Đề xuất lệnh `git push` cho người dùng và **chờ xác nhận** — theo rule
`bao-mat-va-quyen.md`, `git push` không bao giờ được tự chạy.

## Cấm

- Cấm `git push --force` trừ khi người dùng yêu cầu đích danh.
- Cấm bỏ qua bước 3 vì "chắc không sao".
