# Danh sách nợ kỹ thuật — Hàm / Component > 60 dòng

Ghi nhận từ `/soat-chat-luong` ngày 2026-12-18 trên nhánh `feat/uc09-orders` (ngưỡng: thân hàm > 60 dòng không tính dòng trống). **Chưa tách ngay ở Bước 2 để giữ ổn định giao diện & kiểm thử; sẽ xử lý dần ở các đợt sau khi mở rộng tính năng.**

## 1. Backend API (`src/api/`)

| Tệp | Khoảng dòng | Hàm / Khối | Độ dài (dòng) | Hướng tách gợi ý |
|---|---|---|---|---|
| [order.repository.js](../src/api/repositories/order.repository.js) | `222–289` | `findOrderDetailById` | 65 | Tách helper map kết quả truy vấn chi tiết đơn |
| [order.service.js](../src/api/services/order.service.js) | `1067–1132` | Khối `if (isPaid && order.customer_id != null)` | 62 | Tách thành helper `revertLoyaltyOnPaidCancel(...)` |

## 2. Frontend (`src/web/`)

| Tệp | Khoảng dòng | Hàm / Component | Độ dài (dòng) | Hướng tách gợi ý |
|---|---|---|---|---|
| [don-hang/[id]/page.tsx](../src/web/app/(admin)/don-hang/[id]/page.tsx) | `40–463` | `OrderDetailPage` | 409 | Tách 3 component con: `OrderBlockA`, `OrderBlockB`, `OrderBlockC` |
| [don-hang/page.tsx](../src/web/app/(admin)/don-hang/page.tsx) | `58–450` | `OrdersListPage` | 366 | Tách `OrderFilterBar` và `OrdersTable` |
| [login/page.tsx](../src/web/app/(auth)/login/page.tsx) | `20–173` | `LoginPage` | 144 | Tách phần form đăng nhập nếu thêm tính năng mới |
| [OrderForm.tsx](../src/web/components/orders/OrderForm.tsx) | `239–317` | `handleSubmit` | 72 | Tách helper `validateOrderForm(...)` và `buildOrderPayload(...)` |
| [use-order-form.ts](../src/web/hooks/use-order-form.ts) | `24–186` | `useOrderForm` | 152 | Tách helper gọi API tra cứu khách riêng |
| [use-order-detail.ts](../src/web/hooks/use-order-detail.ts) | `18–129` | `useOrderDetail` | 102 | Giữ gọn khi thêm thao tác `UC-14`/`UC-16` |
| [use-auth.ts](../src/web/hooks/use-auth.ts) | `50–150` | `useAuth` | 92 | Tách validator field ra helper thuần |
| [use-orders.ts](../src/web/hooks/use-orders.ts) | `22–96` | `useOrders` | 68 | Chấp nhận được, theo dõi thêm |

## 3. Kiểm thử (`tests/`)

| Tệp | Khoảng dòng | Hàm | Độ dài (dòng) | Hướng tách gợi ý |
|---|---|---|---|---|
| [orders.test.js](../tests/integration/orders.test.js) | `10–709` | `buildOrdersTestHarness` | 686 | Tách in-memory mock repo ra `tests/integration/helpers/` nếu cần dùng lại |
| [rbac.test.js](../tests/integration/rbac.test.js) | `50–231` | `buildRbacApp` | 171 | Chấp nhận được cho harness test |
| [e2e-harness.js](../tests/e2e/e2e-harness.js) | `56–142` | `startE2eEnvironment` | 78 | Tách `seedE2eDatabase()` riêng |
| [auth.service.test.js](../tests/unit/auth.service.test.js) | `10–82` | `createInMemoryAuthRepo` | 71 | Chấp nhận được cho mock repo |
