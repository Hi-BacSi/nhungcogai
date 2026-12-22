/**
 * seed/002_orders_seed.js — Dữ liệu mẫu cho lát mẫu UC-09 (Sản phẩm, Combo, Lô FEFO, Khách hàng, Đơn hàng).
 *
 * Nguyên tắc:
 *  - Chỉ dùng dữ liệu giả lập: tên tiếng Việt có dấu tự nhiên, SĐT bắt đầu bằng `0`.
 *  - Idempotent 100%: chạy lại nhiều lần KHÔNG nhân đôi bảng con append-only
 *    (`order_items`, `order_status_histories`, `batch_allocations`, `order_payments`,
 *    `customer_loyalty_ledgers`) — vì mỗi đơn chỉ được nạp khi `order_code` chưa tồn tại.
 *  - Có 1 đơn mốc NĂM TRƯỚC và 1 đơn mốc THÁNG TRƯỚC để kiểm thử bộ lọc khoảng ngày.
 *  - Phủ đủ trạng thái để chạy trọn `UC-09`: WAITING_PREP, WAITING_NEXT_BATCH,
 *    READY_FOR_DELIVERY, COMPLETED, CANCELLED.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

import { getPool, closePool } from "../src/api/db/pool.js";

const SEED_PRODUCT = {
  name: "Sữa chua nếp cẩm",
  shelfLifeDays: 9,
  expiringSoonDays: 2,
  unitSalePriceVnd: 9000,
  unitRefCostVnd: 4500,
};

const SEED_COMBOS = [
  { name: "Combo 5", paidQuantity: 5, bonusQuantity: 0, comboPriceVnd: 45000 },
  { name: "Combo 10", paidQuantity: 10, bonusQuantity: 1, comboPriceVnd: 90000 },
  { name: "Combo 20", paidQuantity: 20, bonusQuantity: 3, comboPriceVnd: 180000 },
];

/**
 * 3 lô tại Sài Gòn: 1 lô đã quá hạn (để chứng minh FEFO bỏ qua lô hết hạn),
 * 1 lô sắp hết hạn (ngày mai), 1 lô còn hạn dài.
 */
const SEED_BATCHES = [
  {
    batchCode: "SG-20261206-01",
    cookedDaysAgo: 12,
    expiresAtSql: "NOW() - interval '3 days'",
    initialQuantity: 64,
    remainingQuantity: 5,
    ingredientCostVnd: 250000,
    unitActualCostVnd: 3906,
    purchaseNote: "Bách Hóa Xanh — mẻ cuối tuần",
  },
  {
    batchCode: "SG-20261210-01",
    cookedDaysAgo: 8,
    expiresAtSql: "NOW() + interval '1 day'",
    initialQuantity: 64,
    remainingQuantity: 10,
    ingredientCostVnd: 254000,
    unitActualCostVnd: 3969,
    purchaseNote: "Chợ Bà Chiểu",
  },
  {
    batchCode: "SG-20261217-01",
    cookedDaysAgo: 1,
    expiresAtSql: "NOW() + interval '8 days'",
    initialQuantity: 64,
    remainingQuantity: 50,
    ingredientCostVnd: 250000,
    unitActualCostVnd: 3906,
    purchaseNote: "Bách Hóa Xanh",
  },
];

const SEED_CUSTOMERS = [
  {
    phone: "0903111222",
    fullName: "Chị Thảo",
    defaultAddress: "15 Nguyễn Thị Minh Khai, Quận 1, TP. Hồ Chí Minh",
    loyaltyStampCount: 4,
  },
  {
    phone: "0901234567",
    fullName: "Chị Lan",
    defaultAddress: "42 Võ Văn Tần, Quận 3, TP. Hồ Chí Minh",
    loyaltyStampCount: 1,
  },
  {
    phone: "0908765432",
    fullName: "Anh Minh",
    defaultAddress: "88 Cách Mạng Tháng Tám, Quận 10, TP. Hồ Chí Minh",
    loyaltyStampCount: 0,
  },
  {
    phone: "0909444555",
    fullName: "Chị Hương",
    defaultAddress: "27 Lê Văn Sỹ, Quận Phú Nhuận, TP. Hồ Chí Minh",
    loyaltyStampCount: 2,
  },
];

/**
 * 6 đơn mẫu. `createdAtSql` / `deliveryScheduledAtSql` là biểu thức SQL để mốc thời gian
 * luôn đúng tương đối với hôm nay (trừ 2 đơn lịch sử cố định năm trước / tháng trước).
 */
const SEED_ORDERS = [
  {
    orderCode: "ORD-SG-20251115-001",
    customerPhone: "0903111222",
    createdAtSql: "'2025-11-15T03:00:00Z'::timestamptz",
    deliveryScheduledAtSql: "'2025-11-15T05:00:00Z'::timestamptz",
    deliveryMethod: "INTERNAL_BIKE",
    status: "COMPLETED",
    paymentStatus: "PAID",
    isFirstOrderFreeship: true,
    shippingFeeCustomerVnd: 0,
    comboPaidQuantity: 10,
    note: "Đơn mốc năm trước — dùng để kiểm thử bộ lọc khoảng ngày",
    payment: { method: "BANK_TRANSFER", amountPaidVnd: 90000, paidAtSql: "'2025-11-15T05:30:00Z'::timestamptz" },
    loyaltyEvents: [{ eventType: "EARN", deltaStamps: 1 }],
  },
  {
    orderCode: "ORD-SG-20261110-001",
    customerPhone: "0908765432",
    createdAtSql: "'2026-11-10T04:00:00Z'::timestamptz",
    deliveryScheduledAtSql: "'2026-11-10T04:30:00Z'::timestamptz",
    deliveryMethod: "SELF_PICKUP",
    status: "COMPLETED",
    paymentStatus: "PAID",
    isFirstOrderFreeship: true,
    shippingFeeCustomerVnd: 0,
    comboPaidQuantity: 5,
    note: "Đơn mốc tháng trước — khách tự ghé lấy",
    payment: { method: "CASH", amountPaidVnd: 45000, paidAtSql: "'2026-11-10T04:45:00Z'::timestamptz" },
    loyaltyEvents: [],
  },
  {
    orderCode: "ORD-SG-20261218-001",
    customerPhone: "0909444555",
    createdAtSql: "NOW()",
    deliveryScheduledAtSql: "NOW() + interval '3 hours'",
    deliveryMethod: "INTERNAL_BIKE",
    status: "WAITING_PREP",
    paymentStatus: "UNPAID",
    isFirstOrderFreeship: true,
    shippingFeeCustomerVnd: 0,
    comboPaidQuantity: 10,
    note: "Đơn Chờ soạn hôm nay — dùng kiểm thử trùng đơn trong ngày (BIZ-011)",
    payment: null,
    loyaltyEvents: [],
  },
  {
    orderCode: "ORD-SG-20261218-002",
    customerPhone: "0903111222",
    createdAtSql: "NOW() - interval '2 hours'",
    deliveryScheduledAtSql: "NOW() + interval '1 day'",
    deliveryMethod: "INTERNAL_BIKE",
    status: "WAITING_NEXT_BATCH",
    paymentStatus: "UNPAID",
    isFirstOrderFreeship: false,
    shippingFeeCustomerVnd: 20000,
    comboPaidQuantity: 20,
    note: "Đơn Chờ mẻ mới — hẹn giao ngày sau",
    payment: null,
    loyaltyEvents: [],
  },
  {
    orderCode: "ORD-SG-20261217-001",
    customerPhone: "0908765432",
    createdAtSql: "NOW() - interval '1 day'",
    deliveryScheduledAtSql: "NOW() - interval '4 hours'",
    deliveryMethod: "INTERNAL_BIKE",
    status: "READY_FOR_DELIVERY",
    paymentStatus: "UNPAID",
    isFirstOrderFreeship: true,
    shippingFeeCustomerVnd: 0,
    comboPaidQuantity: 5,
    note: "Đơn Sẵn sàng giao — đã xuất 5 hũ từ lô sắp hết hạn",
    payment: null,
    loyaltyEvents: [],
    assignPicker: "bep.sg@nhungcogai.local",
    assignShipper: "shipper.sg@nhungcogai.local",
    allocationBatchCode: "SG-20261210-01",
    allocationQuantity: 5,
  },
  {
    orderCode: "ORD-SG-20261216-001",
    customerPhone: "0901234567",
    createdAtSql: "NOW() - interval '2 days'",
    deliveryScheduledAtSql: "NOW() - interval '1 day'",
    deliveryMethod: "INTERNAL_BIKE",
    status: "CANCELLED",
    paymentStatus: "UNPAID",
    isFirstOrderFreeship: true,
    shippingFeeCustomerVnd: 0,
    comboPaidQuantity: 5,
    note: "Đơn đã hủy — khách chỉ có đơn hủy nên vẫn đủ điều kiện Freeship đơn đầu",
    cancelReason: "Khách đổi lịch đi công tác",
    payment: null,
    loyaltyEvents: [],
  },
];

const SHIPPING_FEE_FALLBACK_VND = 20000;

/** Nạp dữ liệu mẫu UC-09 vào PostgreSQL (chạy lại nhiều lần không trùng). */
export async function runOrdersSeed(pool) {
  if (!pool) {
    throw new Error("Thiếu kết nối PostgreSQL (DATABASE_URL chưa được cấu hình).");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // --- Lấy các khoá ngoại bắt buộc do seed/001_auth_seed.js đã nạp ---
    const sg = await client.query(
      "SELECT id, code FROM branches WHERE code = 'SG' AND deleted_at IS NULL",
    );
    if (sg.rowCount === 0) {
      throw new Error("Chưa có chi nhánh SG — hãy chạy `node seed/001_auth_seed.js` trước.");
    }
    const branchId = sg.rows[0].id;
    const branchCode = sg.rows[0].code;

    const userRes = await client.query(
      `SELECT username, id FROM users
        WHERE username = ANY($1::text[]) AND deleted_at IS NULL`,
      [["sale.sg@nhungcogai.local", "bep.sg@nhungcogai.local", "shipper.sg@nhungcogai.local"]],
    );
    const userIdByName = new Map(userRes.rows.map((row) => [row.username, row.id]));
    const saleUserId = userIdByName.get("sale.sg@nhungcogai.local");
    const bepUserId = userIdByName.get("bep.sg@nhungcogai.local");
    if (!saleUserId || !bepUserId) {
      throw new Error("Thiếu tài khoản Sale/Bếp của Sài Gòn — hãy chạy `node seed/001_auth_seed.js` trước.");
    }

    // --- 1 sản phẩm ---
    await client.query(
      `INSERT INTO products (
         name, shelf_life_days, expiring_soon_days, unit_sale_price_vnd,
         unit_ref_cost_vnd, status, is_loyalty_eligible
       ) VALUES ($1, $2, $3, $4, $5, 'ACTIVE', true)
       ON CONFLICT (LOWER(name)) WHERE deleted_at IS NULL DO NOTHING`,
      [
        SEED_PRODUCT.name,
        SEED_PRODUCT.shelfLifeDays,
        SEED_PRODUCT.expiringSoonDays,
        SEED_PRODUCT.unitSalePriceVnd,
        SEED_PRODUCT.unitRefCostVnd,
      ],
    );
    const productRes = await client.query(
      "SELECT id, name, unit_sale_price_vnd, unit_ref_cost_vnd FROM products WHERE name = $1 AND deleted_at IS NULL",
      [SEED_PRODUCT.name],
    );
    const product = productRes.rows[0];

    // --- 3 combo 5 / 10 / 20 ---
    const comboIdByPaidQuantity = new Map();
    for (const combo of SEED_COMBOS) {
      await client.query(
        `INSERT INTO product_combos (
           product_id, name, paid_quantity, bonus_quantity, combo_price_vnd, is_active
         ) VALUES ($1, $2, $3, $4, $5, true)
         ON CONFLICT (product_id, paid_quantity) WHERE deleted_at IS NULL DO NOTHING`,
        [product.id, combo.name, combo.paidQuantity, combo.bonusQuantity, combo.comboPriceVnd],
      );
      const comboRes = await client.query(
        `SELECT id FROM product_combos
          WHERE product_id = $1 AND paid_quantity = $2 AND deleted_at IS NULL`,
        [product.id, combo.paidQuantity],
      );
      comboIdByPaidQuantity.set(combo.paidQuantity, comboRes.rows[0].id);
    }

    // --- 3 lô FEFO tại Sài Gòn ---
    const batchIdByCode = new Map();
    for (const batch of SEED_BATCHES) {
      await client.query(
        `INSERT INTO production_batches (
           branch_id, product_id, created_by_user_id, batch_code, cooked_date, expires_at,
           initial_quantity, remaining_quantity, ingredient_cost_vnd, unit_actual_cost_vnd,
           funding_source, purchase_note
         ) VALUES (
           $1, $2, $3, $4,
           CURRENT_DATE - ($5::int), ${batch.expiresAtSql},
           $6, $7, $8, $9, 'BRANCH_FUND', $10
         )
         ON CONFLICT (batch_code) WHERE deleted_at IS NULL DO NOTHING`,
        [
          branchId,
          product.id,
          bepUserId,
          batch.batchCode,
          batch.cookedDaysAgo,
          batch.initialQuantity,
          batch.remainingQuantity,
          batch.ingredientCostVnd,
          batch.unitActualCostVnd,
          batch.purchaseNote,
        ],
      );
      const batchRes = await client.query(
        "SELECT id FROM production_batches WHERE batch_code = $1 AND deleted_at IS NULL",
        [batch.batchCode],
      );
      batchIdByCode.set(batch.batchCode, batchRes.rows[0].id);
    }

    // --- 4 khách hàng (định danh theo SĐT chuẩn hoá) ---
    const customerIdByPhone = new Map();
    for (const customer of SEED_CUSTOMERS) {
      await client.query(
        `INSERT INTO customers (
           phone, full_name, default_address, care_owner_user_id, primary_branch_id, loyalty_stamp_count
         ) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (phone) WHERE phone IS NOT NULL AND deleted_at IS NULL DO NOTHING`,
        [
          customer.phone,
          customer.fullName,
          customer.defaultAddress,
          saleUserId,
          branchId,
          customer.loyaltyStampCount,
        ],
      );
      const customerRes = await client.query(
        "SELECT id, full_name, default_address FROM customers WHERE phone = $1 AND deleted_at IS NULL",
        [customer.phone],
      );
      customerIdByPhone.set(customer.phone, customerRes.rows[0]);
    }

    // --- 6 đơn mẫu (chỉ nạp khi mã đơn chưa tồn tại → con append-only không bị nhân đôi) ---
    let insertedOrders = 0;
    for (const order of SEED_ORDERS) {
      const existed = await client.query(
        "SELECT id FROM orders WHERE order_code = $1 AND deleted_at IS NULL",
        [order.orderCode],
      );
      if (existed.rowCount > 0) continue;

      const customer = customerIdByPhone.get(order.customerPhone);
      const combo = SEED_COMBOS.find((item) => item.paidQuantity === order.comboPaidQuantity);
      const comboId = comboIdByPaidQuantity.get(order.comboPaidQuantity);
      const subtotalVnd = combo.comboPriceVnd;
      const shippingFeeCustomerVnd = order.shippingFeeCustomerVnd ?? SHIPPING_FEE_FALLBACK_VND;
      const totalPayableVnd = subtotalVnd + shippingFeeCustomerVnd;

      const pickerUserId = order.assignPicker ? userIdByName.get(order.assignPicker) : null;
      const shipperUserId = order.assignShipper ? userIdByName.get(order.assignShipper) : null;

      const orderRes = await client.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id,
           assigned_picker_user_id, assigned_shipper_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, is_freeship_overridden, freeship_override_reason,
           shipping_fee_customer_vnd, shipping_fee_shop_vnd,
           subtotal_vnd, total_payable_vnd, note, cancel_reason,
           created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4,
           $5, $6,
           $7, $8, $9,
           ${order.deliveryScheduledAtSql}, $10, $11, $12,
           $13, false, NULL,
           $14, 0,
           $15, $16, $17, $18,
           ${order.createdAtSql}, ${order.createdAtSql}
         ) RETURNING id`,
        [
          order.orderCode,
          branchId,
          customer.id,
          saleUserId,
          pickerUserId ?? null,
          shipperUserId ?? null,
          customer.full_name,
          order.customerPhone,
          order.deliveryMethod === "SELF_PICKUP" ? null : customer.default_address,
          order.deliveryMethod,
          order.status,
          order.paymentStatus,
          order.isFirstOrderFreeship,
          shippingFeeCustomerVnd,
          subtotalVnd,
          totalPayableVnd,
          order.note ?? null,
          order.cancelReason ?? null,
        ],
      );
      const orderId = orderRes.rows[0].id;

      // Dòng hàng: chụp cứng giá bán / giá vốn tại thời điểm đặt (docs/database/so-do.md Mục 2).
      const itemRes = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd,
           created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4,
           $5, $6, 0,
           $7, $8, $9,
           ${order.createdAtSql}, ${order.createdAtSql}
         ) RETURNING id`,
        [
          orderId,
          product.id,
          comboId,
          product.name,
          combo.paidQuantity,
          combo.bonusQuantity,
          combo.comboPriceVnd,
          product.unit_ref_cost_vnd,
          subtotalVnd,
        ],
      );
      const orderItemId = itemRes.rows[0].id;

      // Vết trạng thái đầu tiên (append-only): NULL → trạng thái hiện tại.
      await client.query(
        `INSERT INTO order_status_histories (
           order_id, changed_by_user_id, from_status, to_status, reason,
           changed_at, created_at, updated_at
         ) VALUES ($1, $2, NULL, $3, $4, ${order.createdAtSql}, ${order.createdAtSql}, ${order.createdAtSql})`,
        [orderId, saleUserId, order.status, order.note ?? null],
      );

      // Phân bổ lô (chỉ đơn đã xuất kho).
      if (order.allocationBatchCode) {
        await client.query(
          `INSERT INTO batch_allocations (
             order_item_id, production_batch_id, allocated_by_user_id, allocation_type,
             quantity, unit_actual_cost_vnd, allocated_at, created_at, updated_at
           ) VALUES ($1, $2, $3, 'OUTBOUND', $4, $5, ${order.createdAtSql}, ${order.createdAtSql}, ${order.createdAtSql})`,
          [
            orderItemId,
            batchIdByCode.get(order.allocationBatchCode),
            bepUserId,
            order.allocationQuantity,
            SEED_BATCHES.find((b) => b.batchCode === order.allocationBatchCode).unitActualCostVnd,
          ],
        );
      }

      // Chứng từ thu tiền (1 đơn = tối đa 1 bản ghi, `uq_order_payments_order_id_active`).
      if (order.payment) {
        await client.query(
          `INSERT INTO order_payments (
             order_id, collected_by_user_id, payment_method, amount_paid_vnd,
             paid_at, note, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, ${order.payment.paidAtSql}, NULL, ${order.payment.paidAtSql}, ${order.payment.paidAtSql})`,
          [orderId, shipperUserId ?? saleUserId, order.payment.method, order.payment.amountPaidVnd],
        );
      }

      // Sổ cái Thẻ tích điểm (append-only).
      for (const event of order.loyaltyEvents) {
        await client.query(
          `INSERT INTO customer_loyalty_ledgers (
             customer_id, order_id, branch_id, created_by_user_id,
             event_type, delta_stamps, note, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, NULL, ${order.createdAtSql}, ${order.createdAtSql})`,
          [customer.id, orderId, branchId, saleUserId, event.eventType, event.deltaStamps],
        );
      }

      insertedOrders += 1;
    }

    await client.query("COMMIT");
    return {
      branchCode,
      products: 1,
      combos: SEED_COMBOS.length,
      batches: SEED_BATCHES.length,
      customers: SEED_CUSTOMERS.length,
      orders: SEED_ORDERS.length,
      insertedOrders,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const pool = getPool();
  if (!pool) {
    console.error("[seed] Thiếu biến môi trường DATABASE_URL.");
    process.exitCode = 1;
    return;
  }

  try {
    const summary = await runOrdersSeed(pool);
    console.log(
      `[seed:002_orders] Đã nạp/đồng bộ an toàn: ${summary.products} sản phẩm, ` +
        `${summary.combos} combo, ${summary.batches} lô, ${summary.customers} khách, ` +
        `${summary.orders} đơn mẫu (nạp mới ${summary.insertedOrders}).`,
    );
  } finally {
    await closePool();
  }
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error("[seed:002_orders] Lỗi nạp dữ liệu mẫu:", err.message);
    process.exit(1);
  });
}
