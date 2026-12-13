---
description: Đòi bằng chứng — bắt buộc dán lệnh đã chạy, kết quả terminal thật và thống kê tệp thay đổi khi báo hoàn thành.
---

# /doi-bang-chung — Đòi bằng chứng

## Nguyên tắc

Một báo cáo "đã xong" **không có bằng chứng thì không phải là đã xong**.
Mỗi khi tuyên bố hoàn thành — một tính năng, một bản sửa lỗi, một lần refactor —
phải kèm đủ 3 phần dưới đây.

## 1. Lệnh đã chạy (nguyên văn)

Dán **chính xác** lệnh đã thực thi, copy được, đúng thứ tự chạy. Không diễn giải
lại, không rút gọn thành "tôi đã chạy test".

## 2. Kết quả terminal thật

Dán **nguyên văn output** của terminal — kể cả dòng lỗi, cảnh báo, thời gian chạy.
Không tóm tắt thay thế output. Nếu output dài, cắt bớt phần giữa và ghi rõ
`[... đã lược bớt N dòng ...]`, nhưng phải giữ nguyên dòng đầu và dòng kết luận
(pass/fail, exit code).

> Nếu lệnh thất bại: dán luôn output lỗi và nói rõ chưa đạt. Không được che giấu.

## 3. Danh sách tệp thay đổi kèm số dòng

Chạy và dán kết quả:

```bash
git status --short
git diff --stat
```

Với tệp mới chưa track, liệt kê thủ công kèm số dòng (`wc -l <tệp>`).

## Mẫu báo cáo

```text
### Bằng chứng

1) Lệnh đã chạy:
   $ <lệnh nguyên văn>

2) Kết quả terminal:
   <output nguyên văn>

3) Tệp thay đổi:
   <output của git diff --stat>
```

## Cấm

- Cấm báo "pass" khi chưa chạy test thật.
- Cấm dán output tự bịa hoặc đã qua chỉnh sửa làm đẹp.
- Cấm bỏ qua bước 3 khi có thay đổi tệp.
