/**
 * seed/003_full_mvp_seed.js — Dữ liệu mẫu bổ sung cho toàn bộ BẢN ĐẦU (UC-02, UC-04, UC-06, UC-14, UC-16, UC-32, UC-34).
 *
 * Nguyên tắc:
 *  - Chạy sau `001_auth_seed.js` và `002_orders_seed.js`.
 *  - Chỉ dùng dữ liệu giả lập (tên tiếng Việt có dấu tự nhiên, SĐT bắt đầu bằng `0`).
 *  - Idempotent 100%: chạy lại nhiều lần KHÔNG nhân đôi bảng con append-only
 *    (`order_items`, `order_status_histories`, `batch_allocations`, `order_payments`,
 *    `customer_loyalty_ledgers`, `audit_logs`).
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";

import { getPool, closePool } from "../src/api/db/pool.js";

const DEFAULT_DEV_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "MatKhauDev@123";

const MAIN_PRODUCT_NAME = "Sữa chua nếp cẩm";
const LONG_PRODUCT_NAME =
  "Sữa chua nếp cẩm vị lá dứa hạt chia mật ong rừng Tây Nguyên phiên bản hộp lớn đặc biệt";
const DISCONTINUED_PRODUCT_NAME = "Sữa chua nếp cẩm vị dâu tằm Đà Lạt (ngưng mùa)";

const LONG_CUSTOMER = {
  phone: "0907888999",
  fullName:
    "Nguyễn Thị Phương Thảo Quỳnh Anh — Văn phòng Công ty TNHH Thương mại Dịch vụ Thực phẩm Sạch Sài Gòn",
  defaultAddress:
    "Tầng 12, Tòa nhà Văn phòng Centec Tower, Số 72-74 Đường Nguyễn Thị Minh Khai, Phường Võ Thị Sáu, Quận 3, Thành phố Hồ Chí Minh",
  loyaltyStampCount: 0,
};

const SEED_EXTRA_USERS = [
  {
    username: "pos.sg@nhungcogai.local",
    fullName: "Trương Quỳnh Như",
    phone: "0901000009",
    assignments: [
      { roleCode: "SALE_CSKH", scopeType: "BRANCH", branchCode: "SG" },
      { roleCode: "BRANCH_OPS", scopeType: "BRANCH", branchCode: "SG" },
    ],
  },
  {
    username: "sale.bl@nhungcogai.local",
    fullName: "Lâm Hoàng Nam",
    phone: "0901000010",
    assignments: [{ roleCode: "SALE_CSKH", scopeType: "BRANCH", branchCode: "BL" }],
  },
];

const SEED_EXTRA_PRODUCTS = [
  {
    name: LONG_PRODUCT_NAME,
    shelfLifeDays: 7,
    expiringSoonDays: 2,
    unitSalePriceVnd: 12000,
    unitRefCostVnd: 6000,
    status: "ACTIVE",
    isLoyaltyEligible: false,
  },
  {
    name: DISCONTINUED_PRODUCT_NAME,
    shelfLifeDays: 7,
    expiringSoonDays: 2,
    unitSalePriceVnd: 11000,
    unitRefCostVnd: 5500,
    status: "DISCONTINUED",
    isLoyaltyEligible: false,
  },
];

const SEED_EXTRA_COMBOS = [
  {
    name: "Combo 6 hộp lớn đặc biệt",
    paidQuantity: 6,
    bonusQuantity: 1,
    comboPriceVnd: 72000,
    isActive: true,
  },
  {
    name: "Combo 12 hộp lớn tạm ẩn",
    paidQuantity: 12,
    bonusQuantity: 2,
    comboPriceVnd: 144000,
    isActive: false,
  },
];

const SEED_EXTRA_BATCHES = [
  {
    batchCode: "SG-20261218-01",
    cookedDaysAgo: 0,
    expiresAtSql: "NOW() + interval '9 days'",
    initialQuantity: 64,
    remainingQuantity: 43,
    ingredientCostVnd: 260000,
    unitActualCostVnd: 4063,
    fundingSource: "EXTERNAL_OUT_OF_POCKET",
    purchaseNote: "Founder ứng tiền mua nguyên liệu mẻ đầu tháng",
  },
  {
    batchCode: "SG-20261212-01",
    cookedDaysAgo: 6,
    expiresAtSql: "NOW() + interval '3 days'",
    initialQuantity: 50,
    remainingQuantity: 0,
    ingredientCostVnd: 200000,
    unitActualCostVnd: 4000,
    fundingSource: "BRANCH_FUND",
    purchaseNote: "Mẻ đã bán hết — dùng kiểm thử màn tồn kho UC-06",
  },
];

/** Nạp dữ liệu mẫu bổ sung cho toàn bộ BẢN ĐẦU (idempotent 100%). */
export async function runFullMvpSeed(pool, { password = DEFAULT_DEV_PASSWORD } = {}) {
  if (!pool) {
    throw new Error("Thiếu kết nối PostgreSQL (DATABASE_URL chưa được cấu hình).");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const branchesRes = await client.query(
      "SELECT id, code FROM branches WHERE code IN ('SG', 'BL') AND deleted_at IS NULL",
    );
    const branchIdByCode = new Map(branchesRes.rows.map((r) => [r.code, r.id]));
    const sgBranchId = branchIdByCode.get("SG");
    const blBranchId = branchIdByCode.get("BL");
    if (!sgBranchId || !blBranchId) {
      throw new Error("Thiếu chi nhánh SG/BL — hãy chạy `node seed/001_auth_seed.js` trước.");
    }

    const rolesRes = await client.query(
      "SELECT id, code FROM roles WHERE code IN ('SALE_CSKH', 'BRANCH_OPS') AND deleted_at IS NULL",
    );
    const roleIdByCode = new Map(rolesRes.rows.map((r) => [r.code, r.id]));

    const usersRes = await client.query(
      `SELECT id, username FROM users
        WHERE username = ANY($1::text[]) AND deleted_at IS NULL`,
      [
        [
          "admin@nhungcogai.local",
          "sale.sg@nhungcogai.local",
          "bep.sg@nhungcogai.local",
          "shipper.sg@nhungcogai.local",
        ],
      ],
    );
    const userIdByName = new Map(usersRes.rows.map((r) => [r.username, r.id]));
    const adminUserId = userIdByName.get("admin@nhungcogai.local");
    const saleUserId = userIdByName.get("sale.sg@nhungcogai.local");
    const bepUserId = userIdByName.get("bep.sg@nhungcogai.local");
    const shipperUserId = userIdByName.get("shipper.sg@nhungcogai.local");
    if (!adminUserId || !saleUserId || !bepUserId || !shipperUserId) {
      throw new Error("Thiếu tài khoản từ seed 001 — hãy chạy `node seed/001_auth_seed.js` trước.");
    }

    const mainProductRes = await client.query(
      "SELECT id, name, unit_sale_price_vnd, unit_ref_cost_vnd FROM products WHERE name = $1 AND deleted_at IS NULL",
      [MAIN_PRODUCT_NAME],
    );
    if (mainProductRes.rowCount === 0) {
      throw new Error("Thiếu sản phẩm chính — hãy chạy `node seed/002_orders_seed.js` trước.");
    }
    const mainProduct = mainProductRes.rows[0];

    const combo5Res = await client.query(
      `SELECT id, paid_quantity, bonus_quantity, combo_price_vnd FROM product_combos
        WHERE product_id = $1 AND paid_quantity = 5 AND deleted_at IS NULL`,
      [mainProduct.id],
    );
    const combo5 = combo5Res.rows[0];

    const existingCustRes = await client.query(
      "SELECT id, phone, full_name, default_address FROM customers WHERE phone = ANY($1::text[]) AND deleted_at IS NULL",
      [["0901234567", "0908765432", "0909444555"]],
    );
    const customerByPhone = new Map(existingCustRes.rows.map((r) => [r.phone, r]));

    // 1. Tài khoản bổ sung + phân quyền
    for (const u of SEED_EXTRA_USERS) {
      await client.query(
        `INSERT INTO users (username, full_name, phone, password_hash, is_active)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (username) WHERE deleted_at IS NULL DO NOTHING`,
        [u.username, u.fullName, u.phone, passwordHash],
      );
      const { rows } = await client.query(
        "SELECT id FROM users WHERE username = $1 AND deleted_at IS NULL",
        [u.username],
      );
      const uid = rows[0].id;
      userIdByName.set(u.username, uid);

      for (const a of u.assignments) {
        await client.query(
          `INSERT INTO user_branch_roles (user_id, role_id, scope_type, branch_id, is_active)
           VALUES ($1, $2, $3, $4, true)
           ON CONFLICT (user_id, role_id, COALESCE(branch_id, 0)) WHERE deleted_at IS NULL DO NOTHING`,
          [uid, roleIdByCode.get(a.roleCode), a.scopeType, branchIdByCode.get(a.branchCode)],
        );
      }
    }
    const posUserId = userIdByName.get("pos.sg@nhungcogai.local");

    // 2. Sản phẩm & Combo bổ sung
    for (const p of SEED_EXTRA_PRODUCTS) {
      await client.query(
        `INSERT INTO products (
           name, shelf_life_days, expiring_soon_days, unit_sale_price_vnd,
           unit_ref_cost_vnd, status, is_loyalty_eligible
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (LOWER(name)) WHERE deleted_at IS NULL DO NOTHING`,
        [
          p.name,
          p.shelfLifeDays,
          p.expiringSoonDays,
          p.unitSalePriceVnd,
          p.unitRefCostVnd,
          p.status,
          p.isLoyaltyEligible,
        ],
      );
    }
    const longProductRes = await client.query(
      "SELECT id, name, unit_sale_price_vnd, unit_ref_cost_vnd FROM products WHERE name = $1 AND deleted_at IS NULL",
      [LONG_PRODUCT_NAME],
    );
    const longProduct = longProductRes.rows[0];

    for (const c of SEED_EXTRA_COMBOS) {
      await client.query(
        `INSERT INTO product_combos (
           product_id, name, paid_quantity, bonus_quantity, combo_price_vnd, is_active
         ) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (product_id, paid_quantity) WHERE deleted_at IS NULL DO NOTHING`,
        [longProduct.id, c.name, c.paidQuantity, c.bonusQuantity, c.comboPriceVnd, c.isActive],
      );
    }

    // 3. Lô FEFO bổ sung
    const batchIdByCode = new Map();
    for (const b of SEED_EXTRA_BATCHES) {
      await client.query(
        `INSERT INTO production_batches (
           branch_id, product_id, created_by_user_id, batch_code, cooked_date, expires_at,
           initial_quantity, remaining_quantity, ingredient_cost_vnd, unit_actual_cost_vnd,
           funding_source, purchase_note
         ) VALUES (
           $1, $2, $3, $4,
           CURRENT_DATE - ($5::int), ${b.expiresAtSql},
           $6, $7, $8, $9, $10, $11
         )
         ON CONFLICT (batch_code) WHERE deleted_at IS NULL DO NOTHING`,
        [
          sgBranchId,
          mainProduct.id,
          bepUserId,
          b.batchCode,
          b.cookedDaysAgo,
          b.initialQuantity,
          b.remainingQuantity,
          b.ingredientCostVnd,
          b.unitActualCostVnd,
          b.fundingSource,
          b.purchaseNote,
        ],
      );
      const bRes = await client.query(
        "SELECT id FROM production_batches WHERE batch_code = $1 AND deleted_at IS NULL",
        [b.batchCode],
      );
      batchIdByCode.set(b.batchCode, bRes.rows[0].id);
    }
    const batchMainId = batchIdByCode.get("SG-20261218-01");

    // 4. Khách hàng tên & địa chỉ rất dài
    await client.query(
      `INSERT INTO customers (phone, full_name, default_address, care_owner_user_id, primary_branch_id, loyalty_stamp_count)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (phone) WHERE phone IS NOT NULL AND deleted_at IS NULL DO NOTHING`,
      [
        LONG_CUSTOMER.phone,
        LONG_CUSTOMER.fullName,
        LONG_CUSTOMER.defaultAddress,
        saleUserId,
        sgBranchId,
        LONG_CUSTOMER.loyaltyStampCount,
      ],
    );
    const longCustRes = await client.query(
      "SELECT id, phone, full_name, default_address FROM customers WHERE phone = $1 AND deleted_at IS NULL",
      [LONG_CUSTOMER.phone],
    );
    customerByPhone.set(LONG_CUSTOMER.phone, longCustRes.rows[0]);

    // Helper chèn đơn hàng idempotent theo order_code
    async function insertOrderIfMissing(orderCode, insertFn) {
      const existed = await client.query(
        "SELECT id FROM orders WHERE order_code = $1 AND deleted_at IS NULL",
        [orderCode],
      );
      if (existed.rowCount > 0) return existed.rows[0].id;
      return insertFn();
    }

    // 5.1 ORD-SG-20261218-003 (PREPARING / UNPAID)
    await insertOrderIfMissing("ORD-SG-20261218-003", async () => {
      const c = customerByPhone.get("0901234567");
      const res = await client.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id, assigned_picker_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, shipping_fee_customer_vnd, shipping_fee_shop_vnd,
           subtotal_vnd, total_payable_vnd, note, created_at, updated_at
         ) VALUES (
           'ORD-SG-20261218-003', $1, $2, $3, $4,
           $5, $6, $7,
           NOW() + interval '2 hours', 'INTERNAL_BIKE', 'PREPARING', 'UNPAID',
           false, 20000, 0,
           45000, 65000, 'Đơn đang soạn tủ lạnh', NOW() - interval '30 minutes', NOW()
         ) RETURNING id`,
        [sgBranchId, c.id, saleUserId, bepUserId, c.full_name, c.phone, c.default_address],
      );
      const oid = res.rows[0].id;
      await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
         ) VALUES ($1, $2, $3, $4, 5, 0, 0, 9000, 4500, 45000)`,
        [oid, mainProduct.id, combo5.id, mainProduct.name],
      );
      await client.query(
        `INSERT INTO order_status_histories (order_id, changed_by_user_id, from_status, to_status, reason, changed_at)
         VALUES
           ($1, $2, NULL, 'WAITING_PREP', 'Tạo đơn mới', NOW() - interval '30 minutes'),
           ($1, $3, 'WAITING_PREP', 'PREPARING', 'Bếp nhận soạn đơn', NOW() - interval '15 minutes')`,
        [oid, saleUserId, bepUserId],
      );
      return oid;
    });

    // 5.2 ORD-SG-20261218-004 (DELIVERING / UNPAID)
    await insertOrderIfMissing("ORD-SG-20261218-004", async () => {
      const c = customerByPhone.get("0909444555");
      const res = await client.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id,
           assigned_picker_user_id, assigned_shipper_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, shipping_fee_customer_vnd, shipping_fee_shop_vnd,
           subtotal_vnd, total_payable_vnd, note, created_at, updated_at
         ) VALUES (
           'ORD-SG-20261218-004', $1, $2, $3, $4, $5,
           $6, $7, $8,
           NOW() + interval '1 hour', 'INTERNAL_BIKE', 'DELIVERING', 'UNPAID',
           false, 20000, 0,
           45000, 65000, 'Shipper đang trên đường giao', NOW() - interval '2 hours', NOW()
         ) RETURNING id`,
        [sgBranchId, c.id, saleUserId, bepUserId, shipperUserId, c.full_name, c.phone, c.default_address],
      );
      const oid = res.rows[0].id;
      const itemRes = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
         ) VALUES ($1, $2, $3, $4, 5, 0, 0, 9000, 4500, 45000) RETURNING id`,
        [oid, mainProduct.id, combo5.id, mainProduct.name],
      );
      await client.query(
        `INSERT INTO batch_allocations (
           order_item_id, production_batch_id, allocated_by_user_id, allocation_type,
           quantity, unit_actual_cost_vnd
         ) VALUES ($1, $2, $3, 'OUTBOUND', 5, 4063)`,
        [itemRes.rows[0].id, batchMainId, bepUserId],
      );
      await client.query(
        `INSERT INTO order_status_histories (order_id, changed_by_user_id, from_status, to_status, reason, changed_at)
         VALUES
           ($1, $2, NULL, 'WAITING_PREP', 'Tạo đơn mới', NOW() - interval '2 hours'),
           ($1, $3, 'WAITING_PREP', 'PREPARING', 'Bếp nhận soạn', NOW() - interval '90 minutes'),
           ($1, $3, 'PREPARING', 'READY_FOR_DELIVERY', 'Đã xuất FEFO 5 hũ', NOW() - interval '60 minutes'),
           ($1, $4, 'READY_FOR_DELIVERY', 'DELIVERING', 'Shipper nhận đơn đi giao', NOW() - interval '30 minutes')`,
        [oid, saleUserId, bepUserId, shipperUserId],
      );
      return oid;
    });

    // 5.3 ORD-SG-20261218-005 (DELIVERY_FAILED / UNPAID)
    await insertOrderIfMissing("ORD-SG-20261218-005", async () => {
      const c = customerByPhone.get("0908765432");
      const res = await client.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id,
           assigned_picker_user_id, assigned_shipper_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, shipping_fee_customer_vnd, shipping_fee_shop_vnd,
           subtotal_vnd, total_payable_vnd, note, created_at, updated_at
         ) VALUES (
           'ORD-SG-20261218-005', $1, $2, $3, $4, $5,
           $6, $7, $8,
           NOW() - interval '2 hours', 'INTERNAL_BIKE', 'DELIVERY_FAILED', 'UNPAID',
           false, 20000, 0,
           45000, 65000, 'Giao thất bại — khách không nghe máy', NOW() - interval '4 hours', NOW()
         ) RETURNING id`,
        [sgBranchId, c.id, saleUserId, bepUserId, shipperUserId, c.full_name, c.phone, c.default_address],
      );
      const oid = res.rows[0].id;
      const itemRes = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
         ) VALUES ($1, $2, NULL, $3, 5, 0, 0, 9000, 4500, 45000) RETURNING id`,
        [oid, mainProduct.id, mainProduct.name],
      );
      await client.query(
        `INSERT INTO batch_allocations (
           order_item_id, production_batch_id, allocated_by_user_id, allocation_type,
           quantity, unit_actual_cost_vnd
         ) VALUES ($1, $2, $3, 'OUTBOUND', 5, 4063)`,
        [itemRes.rows[0].id, batchMainId, bepUserId],
      );
      await client.query(
        `INSERT INTO order_status_histories (order_id, changed_by_user_id, from_status, to_status, reason, changed_at)
         VALUES
           ($1, $2, NULL, 'WAITING_PREP', 'Tạo đơn mới', NOW() - interval '4 hours'),
           ($1, $3, 'WAITING_PREP', 'PREPARING', 'Bếp nhận soạn', NOW() - interval '3 hours 30 minutes'),
           ($1, $3, 'PREPARING', 'READY_FOR_DELIVERY', 'Đã xuất FEFO 5 hũ', NOW() - interval '3 hours'),
           ($1, $4, 'READY_FOR_DELIVERY', 'DELIVERING', 'Shipper đi giao', NOW() - interval '2 hours 30 minutes'),
           ($1, $4, 'DELIVERING', 'DELIVERY_FAILED', 'Khách không nghe máy 3 lần', NOW() - interval '1 hour')`,
        [oid, saleUserId, bepUserId, shipperUserId],
      );
      return oid;
    });

    // 5.4 ORD-SG-20261218-006 (COMPLETED / PAID trong tháng hiện tại, 2 dòng hàng, loyalty +2, freeship override)
    const order006Id = await insertOrderIfMissing("ORD-SG-20261218-006", async () => {
      const c = customerByPhone.get(LONG_CUSTOMER.phone);
      const res = await client.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id,
           assigned_picker_user_id, assigned_shipper_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, is_freeship_overridden, freeship_override_reason,
           shipping_fee_customer_vnd, shipping_fee_shop_vnd,
           subtotal_vnd, total_payable_vnd, note, created_at, updated_at
         ) VALUES (
           'ORD-SG-20261218-006', $1, $2, $3, $4, $5,
           $6, $7, $8,
           NOW() - interval '1 hour', 'INTERNAL_BIKE', 'COMPLETED', 'PAID',
           true, true, 'Chủ shop duyệt miễn phí giao hàng cho đơn văn phòng đặt thử',
           0, 20000,
           69000, 69000, 'Đơn tháng hiện tại — 2 dòng hàng & đổi thưởng tích điểm',
           NOW() - interval '2 hours', NOW() - interval '1 hour'
         ) RETURNING id`,
        [sgBranchId, c.id, saleUserId, bepUserId, shipperUserId, c.full_name, c.phone, c.default_address],
      );
      const oid = res.rows[0].id;
      const item1Res = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
         ) VALUES ($1, $2, $3, $4, 5, 0, 2, 9000, 4500, 45000) RETURNING id`,
        [oid, mainProduct.id, combo5.id, mainProduct.name],
      );
      await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
         ) VALUES ($1, $2, NULL, $3, 2, 0, 0, 12000, 6000, 24000)`,
        [oid, longProduct.id, longProduct.name],
      );
      await client.query(
        `INSERT INTO batch_allocations (
           order_item_id, production_batch_id, allocated_by_user_id, allocation_type,
           quantity, unit_actual_cost_vnd
         ) VALUES ($1, $2, $3, 'OUTBOUND', 7, 4063)`,
        [item1Res.rows[0].id, batchMainId, bepUserId],
      );
      await client.query(
        `INSERT INTO order_payments (
           order_id, collected_by_user_id, payment_method, amount_paid_vnd, paid_at
         ) VALUES ($1, $2, 'BANK_TRANSFER', 69000, NOW() - interval '1 hour')`,
        [oid, shipperUserId],
      );
      await client.query(
        `INSERT INTO order_status_histories (order_id, changed_by_user_id, from_status, to_status, reason, changed_at)
         VALUES
           ($1, $2, NULL, 'WAITING_PREP', 'Tạo đơn mới', NOW() - interval '2 hours'),
           ($1, $3, 'WAITING_PREP', 'PREPARING', 'Bếp nhận soạn', NOW() - interval '110 minutes'),
           ($1, $3, 'PREPARING', 'READY_FOR_DELIVERY', 'Đã xuất FEFO 7 hũ', NOW() - interval '90 minutes'),
           ($1, $4, 'READY_FOR_DELIVERY', 'DELIVERING', 'Shipper đi giao', NOW() - interval '75 minutes'),
           ($1, $4, 'DELIVERING', 'COMPLETED', 'Đã giao & thu chuyển khoản đủ', NOW() - interval '1 hour')`,
        [oid, saleUserId, bepUserId, shipperUserId],
      );
      await client.query(
        `INSERT INTO customer_loyalty_ledgers (
           customer_id, order_id, branch_id, created_by_user_id, event_type, delta_stamps, note
         ) VALUES
           ($1, $2, $3, $4, 'EARN', 1, 'Tích 1 tem đơn hoàn tất'),
           ($1, $2, $3, $4, 'REDEEM', -5, 'Đổi thưởng 2 hũ đơn thứ 5')`,
        [c.id, oid, sgBranchId, shipperUserId],
      );
      return oid;
    });

    // 5.5 ORD-SG-20261218-007 (COMPLETED / PAID / SELF_PICKUP khách vãng lai)
    const order007Id = await insertOrderIfMissing("ORD-SG-20261218-007", async () => {
      const res = await client.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id, assigned_picker_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, shipping_fee_customer_vnd, shipping_fee_shop_vnd,
           subtotal_vnd, total_payable_vnd, note, created_at, updated_at
         ) VALUES (
           'ORD-SG-20261218-007', $1, NULL, $2, $2,
           'Khách vãng lai mua tại quầy', NULL, NULL,
           NOW() - interval '40 minutes', 'SELF_PICKUP', 'COMPLETED', 'PAID',
           false, 0, 0,
           36000, 36000, 'Bán tại quầy POS — khách vãng lai', NOW() - interval '40 minutes', NOW() - interval '40 minutes'
         ) RETURNING id`,
        [sgBranchId, posUserId],
      );
      const oid = res.rows[0].id;
      const itemRes = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
         ) VALUES ($1, $2, NULL, $3, 4, 0, 0, 9000, 4500, 36000) RETURNING id`,
        [oid, mainProduct.id, mainProduct.name],
      );
      await client.query(
        `INSERT INTO batch_allocations (
           order_item_id, production_batch_id, allocated_by_user_id, allocation_type,
           quantity, unit_actual_cost_vnd
         ) VALUES ($1, $2, $3, 'OUTBOUND', 4, 4063)`,
        [itemRes.rows[0].id, batchMainId, posUserId],
      );
      await client.query(
        `INSERT INTO order_payments (
           order_id, collected_by_user_id, payment_method, amount_paid_vnd, paid_at
         ) VALUES ($1, $2, 'CASH', 36000, NOW() - interval '40 minutes')`,
        [oid, posUserId],
      );
      await client.query(
        `INSERT INTO order_status_histories (order_id, changed_by_user_id, from_status, to_status, reason, changed_at)
         VALUES ($1, $2, NULL, 'COMPLETED', 'Bán tại quầy POS hoàn tất ngay', NOW() - interval '40 minutes')`,
        [oid, posUserId],
      );
      return oid;
    });

    // 5.6 ORD-SG-20261218-008 (CANCELLED / UNPAID có RETURN_RESTOCK)
    await insertOrderIfMissing("ORD-SG-20261218-008", async () => {
      const c = customerByPhone.get("0901234567");
      const res = await client.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, shipping_fee_customer_vnd, shipping_fee_shop_vnd,
           subtotal_vnd, total_payable_vnd, note, cancel_reason, created_at, updated_at
         ) VALUES (
           'ORD-SG-20261218-008', $1, $2, $3,
           $4, $5, $6,
           NOW() - interval '3 hours', 'INTERNAL_BIKE', 'CANCELLED', 'UNPAID',
           false, 20000, 0,
           27000, 47000, 'Đơn hủy sau khi đã xuất kho', 'Khách báo hủy sau khi soạn tủ — đã hoàn kho FEFO',
           NOW() - interval '5 hours', NOW() - interval '3 hours'
         ) RETURNING id`,
        [sgBranchId, c.id, saleUserId, c.full_name, c.phone, c.default_address],
      );
      const oid = res.rows[0].id;
      const itemRes = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_combo_id, product_name_snapshot,
           paid_quantity, bonus_quantity, loyalty_bonus_quantity,
           unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
         ) VALUES ($1, $2, NULL, $3, 3, 0, 0, 9000, 4500, 27000) RETURNING id`,
        [oid, mainProduct.id, mainProduct.name],
      );
      await client.query(
        `INSERT INTO batch_allocations (
           order_item_id, production_batch_id, allocated_by_user_id, allocation_type,
           quantity, unit_actual_cost_vnd
         ) VALUES
           ($1, $2, $3, 'OUTBOUND', 3, 4063),
           ($1, $2, $3, 'RETURN_RESTOCK', 3, 4063)`,
        [itemRes.rows[0].id, batchMainId, bepUserId],
      );
      await client.query(
        `INSERT INTO order_status_histories (order_id, changed_by_user_id, from_status, to_status, reason, changed_at)
         VALUES
           ($1, $2, NULL, 'WAITING_PREP', 'Tạo đơn mới', NOW() - interval '5 hours'),
           ($1, $3, 'WAITING_PREP', 'PREPARING', 'Bếp xuất 3 hũ', NOW() - interval '4 hours'),
           ($1, $2, 'PREPARING', 'CANCELLED', 'Khách báo hủy sau khi soạn tủ — đã hoàn kho FEFO', NOW() - interval '3 hours')`,
        [oid, saleUserId, bepUserId],
      );
      return oid;
    });

    // 6. 2 dòng audit_logs mẫu (idempotent theo action_type + entity_type + entity_id + reason)
    const auditSeeds = [
      {
        actorUserId: adminUserId,
        branchId: sgBranchId,
        actionType: "FREESHIP_OVERRIDDEN",
        entityType: "orders",
        entityId: order006Id,
        reason: "Chủ shop duyệt miễn phí giao hàng cho đơn văn phòng đặt thử",
      },
      {
        actorUserId: posUserId,
        branchId: sgBranchId,
        actionType: "INVENTORY_ALLOCATED",
        entityType: "orders",
        entityId: order007Id,
        reason: "Xuất kho bán tại quầy (POS)",
      },
    ];
    for (const a of auditSeeds) {
      const existed = await client.query(
        `SELECT id FROM audit_logs
          WHERE action_type = $1 AND entity_type = $2 AND entity_id = $3 AND reason = $4`,
        [a.actionType, a.entityType, a.entityId, a.reason],
      );
      if (existed.rowCount === 0) {
        await client.query(
          `INSERT INTO audit_logs (actor_user_id, branch_id, action_type, entity_type, entity_id, reason)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [a.actorUserId, a.branchId, a.actionType, a.entityType, a.entityId, a.reason],
        );
      }
    }

    await client.query("COMMIT");
    return {
      extraUsers: SEED_EXTRA_USERS.length,
      extraProducts: SEED_EXTRA_PRODUCTS.length,
      extraCombos: SEED_EXTRA_COMBOS.length,
      extraBatches: SEED_EXTRA_BATCHES.length,
      extraCustomers: 1,
      extraOrders: 6,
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
    const summary = await runFullMvpSeed(pool);
    console.log(
      `[seed:003_full_mvp] Đã nạp/đồng bộ an toàn: ${summary.extraUsers} tài khoản, ` +
        `${summary.extraProducts} sản phẩm, ${summary.extraCombos} combo, ` +
        `${summary.extraBatches} lô, ${summary.extraCustomers} khách, ${summary.extraOrders} đơn mẫu.`,
    );
  } finally {
    await closePool();
  }
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error("[seed:003_full_mvp] Lỗi nạp dữ liệu mẫu:", err.message);
    process.exit(1);
  });
}
