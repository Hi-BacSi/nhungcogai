/**
 * Integration test UC-31 — Sổ quỹ & Nộp tiền thu hộ (`/api/cashbook/*`, `/api/cod-remittances`).
 *
 * Đáp án tính tay chốt trước khi viết test:
 *  - TC-123: quỹ đầu kỳ 500.000 đ + thu đơn UC-16 90.000 đ − chi nguyên liệu UC-04 250.000 đ = 340.000 đ.
 *  - TC-126: shipper đã thu 350.000 đ, nộp 300.000 đ → variance_vnd = -50.000 (lệch 50.000 đ),
 *    thiếu ghi chú → 422 BIZ-010, có ghi chú → 201.
 */

import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";
import { addDaysToYmd, formatLocalDateYmd } from "../../src/api/lib/date-vn.js";

const TEST_JWT_SECRET = "test-key-cashbook-".padEnd(36, "0");

async function buildCashbookHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@local",
        full_name: "Chủ Shop",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.ADMIN,
            role_name: "Chủ shop",
            scope_type: SCOPE_TYPES.GLOBAL,
            branch_id: null,
          },
        ],
      },
    ],
    [
      "2",
      {
        id: 2,
        username: "sale.sg@local",
        full_name: "Sale Sài Gòn",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.SALE_CSKH,
            role_name: "Sale SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "3",
      {
        id: 3,
        username: "bep.sg@local",
        full_name: "Bếp Sài Gòn",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.BRANCH_OPS,
            role_name: "Vận hành SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "4",
      {
        id: 4,
        username: "shipper.sg@local",
        full_name: "Shipper SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.SHIPPER,
            role_name: "Giao hàng SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "5",
      {
        id: 5,
        username: "ketoan@local",
        full_name: "Kế toán",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.ACCOUNTANT,
            role_name: "Kế toán",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "6",
      {
        id: 6,
        username: "shipper2.sg@local",
        full_name: "Shipper SG 2",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.SHIPPER,
            role_name: "Giao hàng SG 2",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 1000;

  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "ACTIVE", deleted_at: null },
    ],
    products: [
      {
        id: 1,
        name: "Sữa chua nếp cẩm",
        shelf_life_days: 9,
        expiring_soon_days: 2,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
        status: "ACTIVE",
        is_loyalty_eligible: true,
      },
    ],
    batches: [],
    orders: [],
    orderPayments: [],
    cashbookEntries: [],
    codRemittances: [],
    audits: [],
  };

  function seedOpeningBalance(branchId, channel, amountVnd) {
    state.cashbookEntries.push({
      id: nextId++,
      branch_id: branchId,
      created_by_user_id: 1,
      direction: "IN",
      payment_channel: channel,
      source_type: "OPENING_BALANCE",
      source_id: null,
      amount_vnd: amountVnd,
      occurred_at: "2026-11-30T23:59:59+07:00",
      note: "Số dư đầu kỳ",
      deleted_at: null,
      created_at: "2026-11-30T23:59:59+07:00",
    });
  }

  const authRepository = {
    async findUserByUsername(username) {
      return [...users.values()].find((u) => u.username === username) ?? null;
    },
    async findUserById(id) {
      return users.get(String(id)) ?? null;
    },
    async findActiveAssignmentsByUserId(id) {
      return users.get(String(id))?.assignments ?? [];
    },
    async resetFailedLogin() {},
    async incrementFailedLogin() {},
    async createSession({ userId, tokenHash, expiresAt }) {
      const s = {
        id: nextSessionId++,
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      sessions.set(String(s.id), s);
      return s;
    },
    async findSessionById(id) {
      return sessions.get(String(id)) ?? null;
    },
    async findSessionByTokenHash(h) {
      return [...sessions.values()].find((s) => s.token_hash === h) ?? null;
    },
    async rotateSessionToken() {
      return true;
    },
    async revokeSessionById() {},
  };

  const branchRepository = {
    async listBranches({ allowedBranchIds, isGlobal, page = 1, limit = 20 }) {
      let rows = [...state.branches];
      if (!isGlobal) {
        const allowed = (allowedBranchIds ?? []).map(Number);
        rows = rows.filter((b) => allowed.includes(b.id));
      }
      const total = rows.length;
      const start = (page - 1) * limit;
      return { rows: rows.slice(start, start + limit), total };
    },
  };

  const productRepository = {
    async findProductsAndCombosByIds({ productIds }) {
      const productsById = new Map();
      for (const id of productIds) {
        if (Number(id) === 1) productsById.set("1", state.products[0]);
      }
      return { productsById, combosById: new Map() };
    },
  };

  const customerRepository = {
    async findByPhone() {
      return null;
    },
    async findByIdForUpdate() {
      return null;
    },
    async createCustomer() {
      return null;
    },
    async updateLoyaltyStampCount() {},
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextId++, ...entry });
      return { id: nextId - 1 };
    },
  };

  const batchRepository = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async findBranchById(branchId) {
      return state.branches.find((b) => b.id === Number(branchId)) ?? null;
    },
    async findProductById(productId) {
      return state.products.find((p) => p.id === Number(productId)) ?? null;
    },
    async generateBatchCode(branchCode, cookedDate) {
      return `${branchCode}-${cookedDate.replace(/-/g, "")}-01`;
    },
    async insertBatch(row) {
      const batch = {
        id: nextId++,
        branch_id: row.branchId,
        product_id: row.productId,
        created_by_user_id: row.createdByUserId,
        batch_code: row.batchCode,
        cooked_date: row.cookedDate,
        expires_at: row.expiresAt,
        initial_quantity: row.initialQuantity,
        remaining_quantity: row.remainingQuantity,
        ingredient_cost_vnd: row.ingredientCostVnd,
        unit_actual_cost_vnd: row.unitActualCostVnd,
        funding_source: row.fundingSource,
        purchase_note: row.purchaseNote,
        deleted_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.batches.push(batch);
      return batch;
    },
  };

  const paymentRepository = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async findOrderByIdForUpdate(orderId) {
      return state.orders.find((o) => o.id === Number(orderId) && !o.deleted_at) ?? null;
    },
    async findActivePaymentByOrderId(orderId) {
      return (
        state.orderPayments.find((p) => p.order_id === Number(orderId) && !p.deleted_at) ?? null
      );
    },
    async insertOrderPayment({ orderId, collectedByUserId, paymentMethod, amountPaidVnd, note }) {
      const row = {
        id: nextId++,
        order_id: Number(orderId),
        collected_by_user_id: Number(collectedByUserId),
        payment_method: paymentMethod,
        amount_paid_vnd: Number(amountPaidVnd),
        note: note ?? null,
        paid_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.orderPayments.push(row);
      return { ...row, method: row.payment_method };
    },
    async updateOrderPaidCompleted(orderId) {
      const o = state.orders.find((item) => item.id === Number(orderId));
      o.payment_status = "PAID";
      o.status = "COMPLETED";
      return o;
    },
    async insertOrderStatusHistory() {
      return {};
    },
    async findOrderItemsWithLoyaltyFlag() {
      return [];
    },
    async insertLoyaltyLedgersMulti() {
      return [];
    },
  };

  const paymentTxQueue = () => ({
    async withTransaction(fn) {
      return fn({ tx: true });
    },
  });
  void paymentTxQueue;

  const orderRepository = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async findOrderByIdForUpdate(orderId) {
      return state.orders.find((o) => o.id === Number(orderId) && !o.deleted_at) ?? null;
    },
    async findActivePaymentByOrderId(orderId) {
      return (
        state.orderPayments.find((p) => p.order_id === Number(orderId) && !p.deleted_at) ?? null
      );
    },
    async listOutboundAllocationsByOrderId() {
      return [];
    },
    async listLoyaltyLedgersByOrderId() {
      return [];
    },
    async updateOrderRow(orderId, { status, cancelReason }) {
      const o = state.orders.find((item) => item.id === Number(orderId));
      o.status = status;
      o.cancel_reason = cancelReason;
      return o;
    },
    async insertOrderStatusHistory() {
      return {};
    },
  };

  let cashbookTxQueue = Promise.resolve();
  const cashbookRepository = {
    async withTransaction(fn) {
      const run = cashbookTxQueue.then(() => fn({ tx: true }));
      cashbookTxQueue = run.catch(() => {});
      return run;
    },
    async findBranchById(branchId, _client, { forUpdate } = {}) {
      void forUpdate;
      const b = state.branches.find((item) => item.id === Number(branchId) && !item.deleted_at);
      return b ?? null;
    },
    async insertCashbookEntry({
      branchId,
      createdByUserId,
      direction,
      paymentChannel,
      sourceType,
      sourceId = null,
      amountVnd,
      occurredAt = null,
      note = null,
    }) {
      if (!Number.isInteger(amountVnd) || amountVnd <= 0) return null;
      const row = {
        id: nextId++,
        branch_id: Number(branchId),
        created_by_user_id: Number(createdByUserId),
        direction,
        payment_channel: paymentChannel,
        source_type: sourceType,
        source_id: sourceId ?? null,
        amount_vnd: amountVnd,
        occurred_at: occurredAt ?? "2026-12-21T06:05:00+07:00",
        note,
        deleted_at: null,
        created_at: new Date().toISOString(),
      };
      state.cashbookEntries.push(row);
      return row;
    },
    async getBranchBalancesForCheck(branchId) {
      const rows = state.cashbookEntries.filter(
        (e) => e.branch_id === Number(branchId) && !e.deleted_at,
      );
      const CASH = rows
        .filter((r) => r.payment_channel === "CASH")
        .reduce((acc, r) => acc + (r.direction === "IN" ? r.amount_vnd : -r.amount_vnd), 0);
      const BANK_TRANSFER = rows
        .filter((r) => r.payment_channel === "BANK_TRANSFER")
        .reduce((acc, r) => acc + (r.direction === "IN" ? r.amount_vnd : -r.amount_vnd), 0);
      return { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER };
    },
    async getCashbookSummary({ branchIds, isGlobal, branchId, fromIso, toExclusiveIso }) {
      const inScope = (entry) => {
        if (branchId != null) return entry.branch_id === Number(branchId);
        if (!isGlobal) {
          const allowed = (branchIds ?? []).map(Number);
          return allowed.includes(entry.branch_id);
        }
        return true;
      };
      const entries = state.cashbookEntries.filter((e) => !e.deleted_at && inScope(e));
      const beforeTo = entries.filter((e) => e.occurred_at < toExclusiveIso);
      const CASH = beforeTo
        .filter((e) => e.payment_channel === "CASH")
        .reduce((acc, e) => acc + (e.direction === "IN" ? e.amount_vnd : -e.amount_vnd), 0);
      const BANK_TRANSFER = beforeTo
        .filter((e) => e.payment_channel === "BANK_TRANSFER")
        .reduce((acc, e) => acc + (e.direction === "IN" ? e.amount_vnd : -e.amount_vnd), 0);
      const period = entries.filter((e) => e.occurred_at >= fromIso && e.occurred_at < toExclusiveIso);
      const inflow_vnd = period
        .filter((e) => e.direction === "IN")
        .reduce((acc, e) => acc + e.amount_vnd, 0);
      const outflow_vnd = period
        .filter((e) => e.direction === "OUT")
        .reduce((acc, e) => acc + e.amount_vnd, 0);

      const remits = state.codRemittances
        .filter((r) => !r.deleted_at && inScope({ branch_id: r.branch_id }))
        .sort((a, b) => (a.remitted_at < b.remitted_at ? 1 : -1));
      const latest_remittance_variance_vnd = remits[0]?.variance_vnd ?? 0;

      let branch_code = "ALL";
      const singleBranchId =
        branchId != null
          ? Number(branchId)
          : !isGlobal && branchIds?.length === 1
            ? Number(branchIds[0])
            : null;
      if (singleBranchId != null) {
        branch_code =
          state.branches.find((b) => b.id === singleBranchId)?.code ?? "ALL";
      }

      return {
        branch_code,
        balances: { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER },
        period_totals: { inflow_vnd, outflow_vnd },
        latest_remittance_variance_vnd,
      };
    },
    async listCashbookEntries({
      branchIds,
      isGlobal,
      branchId,
      direction,
      paymentChannel,
      sourceType,
      fromIso,
      toExclusiveIso,
      page = 1,
      limit = 20,
    }) {
      let rows = state.cashbookEntries.filter(
        (e) =>
          !e.deleted_at &&
          e.occurred_at >= fromIso &&
          e.occurred_at < toExclusiveIso,
      );
      if (branchId != null) rows = rows.filter((e) => e.branch_id === Number(branchId));
      else if (!isGlobal) {
        const allowed = (branchIds ?? []).map(Number);
        rows = rows.filter((e) => allowed.includes(e.branch_id));
      }
      if (direction) rows = rows.filter((e) => e.direction === direction);
      if (paymentChannel) rows = rows.filter((e) => e.payment_channel === paymentChannel);
      if (sourceType) rows = rows.filter((e) => e.source_type === sourceType);

      const enriched = rows.map((e) => {
        const b = state.branches.find((item) => item.id === e.branch_id);
        const u = users.get(String(e.created_by_user_id));
        return {
          ...e,
          branch_code: b?.code ?? null,
          branch_name: b?.name ?? null,
          created_by_name: u?.full_name ?? null,
        };
      });
      const total = enriched.length;
      const start = (page - 1) * limit;
      return { data: enriched.slice(start, start + limit), total };
    },
    async listCodRemittances({
      branchIds,
      isGlobal,
      branchId,
      shipperUserId,
      paymentChannel,
      fromIso,
      toExclusiveIso,
      page = 1,
      limit = 20,
    }) {
      let rows = state.codRemittances.filter(
        (r) =>
          !r.deleted_at &&
          r.remitted_at >= fromIso &&
          r.remitted_at < toExclusiveIso,
      );
      if (branchId != null) rows = rows.filter((r) => r.branch_id === Number(branchId));
      else if (!isGlobal) {
        const allowed = (branchIds ?? []).map(Number);
        rows = rows.filter((r) => allowed.includes(r.branch_id));
      }
      if (shipperUserId != null) rows = rows.filter((r) => r.shipper_user_id === Number(shipperUserId));
      if (paymentChannel) rows = rows.filter((r) => r.payment_channel === paymentChannel);

      const enriched = rows.map((r) => {
        const b = state.branches.find((item) => item.id === r.branch_id);
        const su = users.get(String(r.shipper_user_id));
        const ru = users.get(String(r.recorded_by_user_id));
        return {
          ...r,
          branch_code: b?.code ?? null,
          branch_name: b?.name ?? null,
          shipper_name: su?.full_name ?? null,
          recorded_by_name: ru?.full_name ?? null,
        };
      });
      const total = enriched.length;
      const total_remitted_vnd = enriched.reduce((acc, r) => acc + r.remitted_amount_vnd, 0);
      const total_variance_vnd = enriched.reduce((acc, r) => acc + r.variance_vnd, 0);
      const start = (page - 1) * limit;
      return {
        data: enriched.slice(start, start + limit),
        total,
        summary: { total_remitted_vnd, total_variance_vnd },
      };
    },
    async getShipperPendingCodByChannel({ branchId, shipperUserId }) {
      const orderById = new Map(state.orders.map((o) => [o.id, o]));
      const collected = { CASH: 0, BANK_TRANSFER: 0 };
      for (const p of state.orderPayments) {
        if (p.deleted_at) continue;
        if (Number(p.collected_by_user_id) !== Number(shipperUserId)) continue;
        const o = orderById.get(p.order_id);
        if (
          !o ||
          o.deleted_at ||
          o.branch_id !== Number(branchId) ||
          o.status !== "COMPLETED" ||
          o.payment_status !== "PAID"
        ) {
          continue;
        }
        collected[p.payment_method] = (collected[p.payment_method] ?? 0) + p.amount_paid_vnd;
      }
      const remitted = { CASH: 0, BANK_TRANSFER: 0 };
      for (const r of state.codRemittances) {
        if (
          r.deleted_at ||
          r.branch_id !== Number(branchId) ||
          Number(r.shipper_user_id) !== Number(shipperUserId)
        ) {
          continue;
        }
        remitted[r.payment_channel] = (remitted[r.payment_channel] ?? 0) + r.remitted_amount_vnd;
      }
      const CASH = Math.max(0, collected.CASH - remitted.CASH);
      const BANK_TRANSFER = Math.max(0, collected.BANK_TRANSFER - remitted.BANK_TRANSFER);
      return { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER };
    },
    async insertCodRemittance(row) {
      const created = {
        id: nextId++,
        branch_id: row.branchId,
        shipper_user_id: row.shipperUserId,
        recorded_by_user_id: row.recordedByUserId,
        payment_channel: row.paymentChannel,
        expected_amount_vnd: row.expectedAmountVnd,
        remitted_amount_vnd: row.remittedAmountVnd,
        variance_vnd: row.remittedAmountVnd - row.expectedAmountVnd,
        note: row.note ?? null,
        remitted_at: new Date().toISOString(),
        deleted_at: null,
        created_at: new Date().toISOString(),
      };
      state.codRemittances.push(created);
      return created;
    },
    async findRecentDuplicateCodRemittance(
      { branchId, shipperUserId, paymentChannel, remittedAmountVnd, windowSeconds = 10 },
    ) {
      const cutoff = Date.now() - windowSeconds * 1000;
      return (
        state.codRemittances.find(
          (r) =>
            !r.deleted_at &&
            r.branch_id === Number(branchId) &&
            Number(r.shipper_user_id) === Number(shipperUserId) &&
            r.payment_channel === paymentChannel &&
            r.remitted_amount_vnd === Number(remittedAmountVnd) &&
            Date.parse(r.remitted_at) >= cutoff,
        ) ?? null
      );
    },
    async findRecentDuplicateOpeningBalance(
      { branchId, createdByUserId, direction, paymentChannel, amountVnd, note, windowSeconds = 10 },
    ) {
      const cutoff = Date.now() - windowSeconds * 1000;
      return (
        state.cashbookEntries.find(
          (e) =>
            !e.deleted_at &&
            e.source_type === "OPENING_BALANCE" &&
            e.branch_id === Number(branchId) &&
            Number(e.created_by_user_id) === Number(createdByUserId) &&
            e.direction === direction &&
            e.payment_channel === paymentChannel &&
            e.amount_vnd === Number(amountVnd) &&
            (e.note ?? "") === (note ?? "") &&
            Date.parse(e.created_at) >= cutoff,
        ) ?? null
      );
    },
  };

  const app = createApp({
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    authRepository,
    branchRepository,
    productRepository,
    customerRepository,
    auditLogRepository,
    batchRepository,
    paymentRepository,
    orderRepository,
    cashbookRepository,
  });

  async function loginAs(username) {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username, password: "MatKhauTest@123" });
    expect(res.status).toBe(200);
    const cookies = res.headers["set-cookie"] ?? [];
    return cookies.map((c) => c.split(";")[0]).join("; ");
  }

  return { app, loginAs, state, seedOpeningBalance };
}

describe("UC-31 — Sổ quỹ & Nộp tiền thu hộ (integration)", () => {
  it("401 AUTH-001 khi chưa đăng nhập trên mọi endpoint UC-31", async () => {
    const { app } = await buildCashbookHarness();

    for (const req of [
      request(app).get("/api/cashbook/summary"),
      request(app).get("/api/cashbook/entries"),
      request(app).get("/api/cod-remittances"),
      request(app)
        .post("/api/cod-remittances")
        .send({ branch_id: 1, payment_channel: "CASH", remitted_amount_vnd: 100000 }),
      request(app).post("/api/cashbook/summary").send({}),
    ]) {
      const res = await req;
      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTH-001");
    }
  });

  it("TC-123: quỹ đầu kỳ 500.000 đ + thu đơn UC-16 90.000 đ − chi nguyên liệu UC-04 250.000 đ = 340.000 đ", async () => {
    const { app, loginAs, state, seedOpeningBalance } = await buildCashbookHarness();
    seedOpeningBalance(1, "CASH", 500000);

    // Dựng sẵn 1 đơn DELIVERING để thu tiền qua UC-16 (paymentService)
    state.orders.push({
      id: 50,
      order_code: "ORD-SG-20261221-001",
      branch_id: 1,
      customer_id: null,
      delivery_method: "INTERNAL_BIKE",
      assigned_shipper_user_id: 4,
      status: "DELIVERING",
      payment_status: "UNPAID",
      deleted_at: null,
    });

    const shipper = await loginAs("shipper.sg@local");
    const bep = await loginAs("bep.sg@local");

    // Thu 90.000 đ tiền mặt qua UC-16
    const paid = await request(app)
      .post("/api/orders/50/payments")
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });
    expect(paid.status).toBe(201);

    // Chi 250.000 đ nguyên liệu mẻ nấu qua UC-04 (BRANCH_FUND)
    const batchRes = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({
        product_id: 1,
        cooked_date: "2026-12-21",
        initial_quantity: 64,
        ingredient_cost_vnd: 250000,
        funding_source: "BRANCH_FUND",
      });
    expect(batchRes.status).toBe(201);

    // Kiểm số dư = 500.000 + 90.000 − 250.000 = 340.000 đ
    const summaryRes = await request(app)
      .get("/api/cashbook/summary?branch_id=1&from=2026-12-01&to=2026-12-21")
      .set("Cookie", bep);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.balances.CASH).toBe(340000);
    expect(summaryRes.body.balances.total_vnd).toBe(340000);
    expect(summaryRes.body.period_totals.inflow_vnd).toBe(90000);
    expect(summaryRes.body.period_totals.outflow_vnd).toBe(250000);

    // Danh sách dòng tiền hiển thị đủ các dòng liên thông
    const entriesRes = await request(app)
      .get("/api/cashbook/entries?branch_id=1&from=2026-12-01&to=2026-12-21")
      .set("Cookie", bep);
    expect(entriesRes.status).toBe(200);
    expect(entriesRes.body.data.some((e) => e.source_type === "ORDER_PAYMENT" && e.amount_vnd === 90000)).toBe(true);
    expect(entriesRes.body.data.some((e) => e.source_type === "BATCH_INGREDIENT" && e.amount_vnd === 250000)).toBe(true);

    // Hủy đơn đã thu tiền → ghi bút toán hoàn quỹ ORDER_PAYMENT_REVERSAL đúng kênh gốc
    const admin = await loginAs("admin@local");
    const cancelRes = await request(app)
      .post("/api/orders/50/cancel")
      .set("Cookie", admin)
      .send({ reason: "Khách báo hủy nhận hàng" });
    expect(cancelRes.status).toBe(200);

    const afterCancel = await request(app)
      .get("/api/cashbook/summary?branch_id=1&from=2026-12-01&to=2026-12-21")
      .set("Cookie", admin);
    expect(afterCancel.status).toBe(200);
    expect(afterCancel.body.balances.CASH).toBe(250000);

    const reversalEntry = state.cashbookEntries.find(
      (e) => e.source_type === "ORDER_PAYMENT_REVERSAL",
    );
    expect(reversalEntry).toBeTruthy();
    expect(reversalEntry.direction).toBe("OUT");
    expect(reversalEntry.payment_channel).toBe("CASH");
    expect(reversalEntry.amount_vnd).toBe(90000);
  });

  it("TC-124 / E6: BRANCH_OPS Sài Gòn xem Bảo Lộc → 403 AUTH-002; SALE_CSKH bị chặn toàn bộ UC-31", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    const bepSg = await loginAs("bep.sg@local");
    const sale = await loginAs("sale.sg@local");

    // BRANCH_OPS SG xem SG OK
    expect(
      (await request(app).get("/api/cashbook/summary?branch_id=1").set("Cookie", bepSg)).status,
    ).toBe(200);

    // BRANCH_OPS SG cố mở quỹ Bảo Lộc (id 2) → 403 AUTH-002
    const crossSummary = await request(app)
      .get("/api/cashbook/summary?branch_id=2")
      .set("Cookie", bepSg);
    expect(crossSummary.status).toBe(403);
    expect(crossSummary.body.code).toBe("AUTH-002");

    const crossEntries = await request(app)
      .get("/api/cashbook/entries?branch_id=2")
      .set("Cookie", bepSg);
    expect(crossEntries.status).toBe(403);
    expect(crossEntries.body.code).toBe("AUTH-002");

    // SALE_CSKH cố mở mọi endpoint UC-31 → 403 AUTH-002
    for (const crawler of [
      request(app).get("/api/cashbook/summary").set("Cookie", sale),
      request(app).get("/api/cashbook/entries").set("Cookie", sale),
      request(app).get("/api/cod-remittances").set("Cookie", sale),
      request(app)
        .post("/api/cod-remittances")
        .set("Cookie", sale)
        .send({ branch_id: 1, payment_channel: "CASH", remitted_amount_vnd: 50000 }),
    ]) {
      const res = await crawler;
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }

    const deniedLogs = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedLogs.some((a) => a.actorUserId === 3 && a.branchId === 2)).toBe(true);
    expect(deniedLogs.some((a) => a.actorUserId === 2)).toBe(true);
  });

  it("TC-125 / E5 / E8: SHIPPER chỉ thấy phiếu thu hộ của mình, bị chặn sổ quỹ và chi nhánh/shipper khác", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    state.codRemittances.push(
      {
        id: 201,
        branch_id: 1,
        shipper_user_id: 4,
        recorded_by_user_id: 4,
        payment_channel: "CASH",
        expected_amount_vnd: 100000,
        remitted_amount_vnd: 100000,
        variance_vnd: 0,
        note: null,
        remitted_at: "2026-12-21T07:00:00+07:00",
        deleted_at: null,
      },
      {
        id: 202,
        branch_id: 1,
        shipper_user_id: 6,
        recorded_by_user_id: 6,
        payment_channel: "CASH",
        expected_amount_vnd: 200000,
        remitted_amount_vnd: 200000,
        variance_vnd: 0,
        note: null,
        remitted_at: "2026-12-21T07:05:00+07:00",
        deleted_at: null,
      },
    );

    const shipper = await loginAs("shipper.sg@local");
    const list = await request(app).get("/api/cod-remittances").set("Cookie", shipper);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].shipper_user_id).toBe(4);

    // SHIPPER cố xem sổ quỹ → 403 AUTH-002
    expect((await request(app).get("/api/cashbook/summary").set("Cookie", shipper)).status).toBe(403);
    expect((await request(app).get("/api/cashbook/entries").set("Cookie", shipper)).status).toBe(403);

    // SHIPPER cố xem phiếu người khác → 403 AUTH-002
    const crossList = await request(app)
      .get("/api/cod-remittances?shipper_user_id=6")
      .set("Cookie", shipper);
    expect(crossList.status).toBe(403);
    expect(crossList.body.code).toBe("AUTH-002");

    // E5: SHIPPER nộp tiền cho chi nhánh Bảo Lộc (id 2) → 403 AUTH-002
    const wrongBranch = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", shipper)
      .send({ branch_id: 2, payment_channel: "CASH", remitted_amount_vnd: 100000 });
    expect(wrongBranch.status).toBe(403);
    expect(wrongBranch.body.code).toBe("AUTH-002");

    // SHIPPER cố nộp hộ shipper khác qua shipper_user_id → 403 AUTH-002
    const wrongShipper = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", shipper)
      .send({
        branch_id: 1,
        shipper_user_id: 6,
        payment_channel: "CASH",
        remitted_amount_vnd: 100000,
      });
    expect(wrongShipper.status).toBe(403);
    expect(wrongShipper.body.code).toBe("AUTH-002");

    const deniedLogs = state.audits.filter(
      (a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED && a.actorUserId === 4,
    );
    expect(deniedLogs.length).toBeGreaterThanOrEqual(3);
  });

  it("TC-126 / E3 / E4 + biên 500/501 ký tự: đã thu 350.000 đ, nộp 300.000 đ → lệch 50.000 đ bắt buộc giải trình", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    // Shipper 4 đã thu 350.000 đ CASH từ 2 đơn COMPLETED & PAID
    state.orders.push(
      {
        id: 60,
        branch_id: 1,
        status: "COMPLETED",
        payment_status: "PAID",
        deleted_at: null,
      },
      {
        id: 61,
        branch_id: 1,
        status: "COMPLETED",
        payment_status: "PAID",
        deleted_at: null,
      },
    );
    state.orderPayments.push(
      {
        id: 601,
        order_id: 60,
        collected_by_user_id: 4,
        payment_method: "CASH",
        amount_paid_vnd: 200000,
        deleted_at: null,
      },
      {
        id: 602,
        order_id: 61,
        collected_by_user_id: 4,
        payment_method: "CASH",
        amount_paid_vnd: 150000,
        deleted_at: null,
      },
    );

    const shipper = await loginAs("shipper.sg@local");

    // E3: số tiền <= 0 → 422 VAL-003
    const zeroRes = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", shipper)
      .send({ branch_id: 1, payment_channel: "CASH", remitted_amount_vnd: 0 });
    expect(zeroRes.status).toBe(422);
    expect(zeroRes.body.code).toBe("VAL-003");

    const negRes = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", shipper)
      .send({ branch_id: 1, payment_channel: "CASH", remitted_amount_vnd: -1000 });
    expect(negRes.status).toBe(422);
    expect(negRes.body.code).toBe("VAL-003");

    // E4: nộp 300.000 đ (lệch 50.000 đ) thiếu ghi chú → 422 BIZ-010
    const noNote = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", shipper)
      .send({ branch_id: 1, payment_channel: "CASH", remitted_amount_vnd: 300000 });
    expect(noNote.status).toBe(422);
    expect(noNote.body.code).toBe("BIZ-010");
    expect(noNote.body.details[0].expected_amount_vnd).toBe(350000);
    expect(noNote.body.details[0].variance_vnd).toBe(-50000);

    // Biên 501 ký tự → 400 VAL-001
    const over501 = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", shipper)
      .send({
        branch_id: 1,
        payment_channel: "CASH",
        remitted_amount_vnd: 300000,
        note: "a".repeat(501),
      });
    expect(over501.status).toBe(400);
    expect(over501.body.code).toBe("VAL-001");

    // Biên 500 ký tự → 201 thành công, variance = -50.000, có audit COD_REMITTANCE_RECORDED
    const ok500 = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", shipper)
      .send({
        branch_id: 1,
        payment_channel: "CASH",
        remitted_amount_vnd: 300000,
        note: "a".repeat(500),
      });
    expect(ok500.status).toBe(201);
    expect(ok500.body.expected_amount_vnd).toBe(350000);
    expect(ok500.body.remitted_amount_vnd).toBe(300000);
    expect(ok500.body.variance_vnd).toBe(-50000);

    const audit = state.audits.find((a) => a.actionType === AUDIT_ACTIONS.COD_REMITTANCE_RECORDED);
    expect(audit).toBeTruthy();
    expect(audit.actorUserId).toBe(4);
    expect(audit.branchId).toBe(1);

    // ADMIN nộp hộ shipper khác qua shipper_user_id tùy chọn của phiếu còn lại (50.000 đ)
    const admin = await loginAs("admin@local");
    const adminSubmit = await request(app)
      .post("/api/cod-remittances")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        shipper_user_id: 4,
        payment_channel: "CASH",
        remitted_amount_vnd: 50000,
      });
    expect(adminSubmit.status).toBe(201);
    expect(adminSubmit.body.shipper_user_id).toBe(4);
    expect(adminSubmit.body.expected_amount_vnd).toBe(50000);
    expect(adminSubmit.body.recorded_by_user_id).toBe(1);
  });

  it("Gửi đúp 2 POST /api/cod-remittances song song (không kèm note): tuần tự hóa qua transaction, không nhân đôi số dư/chờ nộp", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    state.orders.push({
      id: 62,
      branch_id: 1,
      status: "COMPLETED",
      payment_status: "PAID",
      deleted_at: null,
    });
    state.orderPayments.push({
      id: 603,
      order_id: 62,
      collected_by_user_id: 4,
      payment_method: "CASH",
      amount_paid_vnd: 350000,
      deleted_at: null,
    });

    const shipper = await loginAs("shipper.sg@local");
    const [r1, r2] = await Promise.all([
      request(app)
        .post("/api/cod-remittances")
        .set("Cookie", shipper)
        .send({ branch_id: 1, payment_channel: "CASH", remitted_amount_vnd: 350000 }),
      request(app)
        .post("/api/cod-remittances")
        .set("Cookie", shipper)
        .send({ branch_id: 1, payment_channel: "CASH", remitted_amount_vnd: 350000 }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const failed = r1.status === 409 ? r1 : r2;
    expect(failed.body.code).toBe("BIZ-015");
    expect(failed.body.details[0].issue).toBe("DUPLICATE_REMITTANCE");
    expect(state.codRemittances).toHaveLength(1);
  });

  it("Gửi đúp 2 POST /api/cod-remittances song song CÓ KÈM note: request thứ 2 nhận 409 BIZ-015, chỉ lưu 1 phiếu duy nhất", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    state.orders.push({
      id: 63,
      branch_id: 1,
      status: "COMPLETED",
      payment_status: "PAID",
      deleted_at: null,
    });
    state.orderPayments.push({
      id: 604,
      order_id: 63,
      collected_by_user_id: 4,
      payment_method: "CASH",
      amount_paid_vnd: 350000,
      deleted_at: null,
    });

    const shipper = await loginAs("shipper.sg@local");
    const payload = {
      branch_id: 1,
      payment_channel: "CASH",
      remitted_amount_vnd: 300000,
      note: "Thiếu 50.000 đ hẹn nộp bù ca sau",
    };
    const [r1, r2] = await Promise.all([
      request(app).post("/api/cod-remittances").set("Cookie", shipper).send(payload),
      request(app).post("/api/cod-remittances").set("Cookie", shipper).send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const failed = r1.status === 409 ? r1 : r2;
    expect(failed.body.code).toBe("BIZ-015");
    expect(failed.body.details[0].issue).toBe("DUPLICATE_REMITTANCE");
    expect(state.codRemittances).toHaveLength(1);
    expect(state.codRemittances[0].remitted_amount_vnd).toBe(300000);
    expect(state.codRemittances[0].variance_vnd).toBe(-50000);
  });

  it("TC-127 / TC-128: from > to → 422 VAL-005; kỳ rỗng → 200 data rỗng không báo lỗi", async () => {
    const { app, loginAs } = await buildCashbookHarness();
    const admin = await loginAs("admin@local");

    const badRange = await request(app)
      .get("/api/cashbook/entries?from=2026-12-21&to=2026-12-01")
      .set("Cookie", admin);
    expect(badRange.status).toBe(422);
    expect(badRange.body.code).toBe("VAL-005");

    const badCod = await request(app)
      .get("/api/cod-remittances?from=2026-12-21&to=2026-12-01")
      .set("Cookie", admin);
    expect(badCod.status).toBe(422);
    expect(badCod.body.code).toBe("VAL-005");

    const emptyEntries = await request(app)
      .get("/api/cashbook/entries?from=2020-01-01&to=2020-01-02")
      .set("Cookie", admin);
    expect(emptyEntries.status).toBe(200);
    expect(emptyEntries.body.data).toEqual([]);
    expect(emptyEntries.body.meta.total).toBe(0);

    const emptySummary = await request(app)
      .get("/api/cashbook/summary?from=2020-01-01&to=2020-01-02")
      .set("Cookie", admin);
    expect(emptySummary.status).toBe(200);
    expect(emptySummary.body.balances.total_vnd).toBe(0);
  });

  it("E7: chặn mọi thao tác POST/PUT/PATCH/DELETE /api/cashbook* → 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    const admin = await loginAs("admin@local");

    for (const res of [
      await request(app).post("/api/cashbook/summary").set("Cookie", admin).send({ balance: 999999 }),
      await request(app).put("/api/cashbook/entries").set("Cookie", admin).send({}),
      await request(app).patch("/api/cashbook/summary").set("Cookie", admin).send({}),
      await request(app).delete("/api/cashbook/entries").set("Cookie", admin),
    ]) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }

    const deniedLogs = state.audits.filter(
      (a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED && a.entityType === "cashbook_entries",
    );
    expect(deniedLogs.length).toBeGreaterThanOrEqual(4);
  });
});

describe("UC-31 Mức 2: POST /api/cashbook/opening-balances", () => {
  const today = formatLocalDateYmd();
  const monthStart = `${today.slice(0, 7)}-01`;
  const tomorrow = addDaysToYmd(today, 1);
  const occurred = /^\d{4}-\d{2}-\d{2}$/.test(monthStart) ? monthStart : today;

  it("ADMIN nhập IN và OUT nhiều lần cùng chi nhánh/kênh — số dư khớp tính tay, ghi audit CASHBOOK_OPENING_BALANCE", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    const admin = await loginAs("admin@local");
    // Tính tay: ban đầu 0; +500.000 CASH => 500.000; -150.000 CASH => 350.000; +200.000 BANK => CASH 350.000, BANK 200.000, tổng 550.000

    const r1 = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 500000, occurred_at: occurred, note: "Số dư đầu kỳ tiền mặt" });
    expect(r1.status).toBe(201);
    expect(r1.body.balances_after).toEqual({ CASH: 500000, BANK_TRANSFER: 0, total_vnd: 500000 });
    expect(r1.body.source_type).toBe("OPENING_BALANCE");
    expect(r1.body.source_id).toBeNull();

    const r2 = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "OUT", amount_vnd: 150000, occurred_at: occurred, note: "Bù trừ nhập nhầm" });
    expect(r2.status).toBe(201);
    expect(r2.body.balances_after).toEqual({ CASH: 350000, BANK_TRANSFER: 0, total_vnd: 350000 });

    const r3 = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "BANK_TRANSFER", direction: "IN", amount_vnd: 200000, occurred_at: occurred, note: "Đầu kỳ chuyển khoản" });
    expect(r3.status).toBe(201);
    expect(r3.body.balances_after).toEqual({ CASH: 350000, BANK_TRANSFER: 200000, total_vnd: 550000 });

    const summary = await request(app)
      .get(`/api/cashbook/summary?branch_id=1&from=${monthStart}&to=${today}`)
      .set("Cookie", admin);
    expect(summary.status).toBe(200);
    expect(summary.body.balances).toEqual({ CASH: 350000, BANK_TRANSFER: 200000, total_vnd: 550000 });

    const entries = await request(app)
      .get(`/api/cashbook/entries?branch_id=1&from=${monthStart}&to=${today}&source_type=OPENING_BALANCE`)
      .set("Cookie", admin);
    expect(entries.status).toBe(200);
    expect(entries.body.data).toHaveLength(3);

    const openingAudits = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.CASHBOOK_OPENING_BALANCE);
    expect(openingAudits).toHaveLength(3);
    expect(openingAudits[0]).toMatchObject({ actorUserId: 1, branchId: 1, entityType: "cashbook_entries" });
  });

  it("chi nhánh NOT_OPENED nhận 201; PAUSED trả 409 BIZ-003; không tồn tại trả 404 APP-002", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    state.branches.push(
      { id: 3, code: "NT", name: "Chuẩn bị khai trương", status: "NOT_OPENED", deleted_at: null },
      { id: 4, code: "PS", name: "Tạm ngưng", status: "PAUSED", deleted_at: null },
    );
    const admin = await loginAs("admin@local");

    const ok = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 3, payment_channel: "CASH", direction: "IN", amount_vnd: 300000, occurred_at: today, note: "Nạp quỹ khai trương" });
    expect(ok.status).toBe(201);

    const paused = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 4, payment_channel: "CASH", direction: "IN", amount_vnd: 300000, occurred_at: today, note: "Thử chi nhánh tạm ngưng" });
    expect(paused.status).toBe(409);
    expect(paused.body.code).toBe("BIZ-003");

    const missing = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 999, payment_channel: "CASH", direction: "IN", amount_vnd: 300000, occurred_at: today, note: "Không tồn tại" });
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe("APP-002");
  });

  it("OUT vượt số dư đúng kênh → 409 BIZ-015 dù kênh khác còn tiền", async () => {
    const { app, loginAs } = await buildCashbookHarness();
    const admin = await loginAs("admin@local");
    // CASH = 100.000, BANK_TRANSFER = 500.000
    await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, occurred_at: today, note: "Đầu kỳ tiền mặt" });
    await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "BANK_TRANSFER", direction: "IN", amount_vnd: 500000, occurred_at: today, note: "Đầu kỳ chuyển khoản" });

    const overCash = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "OUT", amount_vnd: 150000, occurred_at: today, note: "Bù trừ vượt mặt" });
    expect(overCash.status).toBe(409);
    expect(overCash.body.code).toBe("BIZ-015");
    expect(overCash.body.details[0].issue).toBe("INSUFFICIENT_CHANNEL_BALANCE");
  });

  it("Promise.all gửi đúp 2 request song song cùng nội dung → đúng 1×201 và 1×409 BIZ-015 (DUPLICATE_OPENING_BALANCE)", async () => {
    const { app, loginAs } = await buildCashbookHarness();
    const admin = await loginAs("admin@local");
    const payload = { branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 500000, occurred_at: today, note: "Bấm đúp" };
    const [r1, r2] = await Promise.all([
      request(app).post("/api/cashbook/opening-balances").set("Cookie", admin).send(payload),
      request(app).post("/api/cashbook/opening-balances").set("Cookie", admin).send(payload),
    ]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const failed = r1.status === 409 ? r1 : r2;
    expect(failed.body.code).toBe("BIZ-015");
    expect(failed.body.details[0].issue).toBe("DUPLICATE_OPENING_BALANCE");
  });

  it("ACCOUNTANT, BRANCH_OPS, SHIPPER, SALE_CSKH gọi POST /opening-balances → 403 AUTH-002 + AUTH_DENIED; giữ nguyên E7", async () => {
    const { app, loginAs, state } = await buildCashbookHarness();
    const admin = await loginAs("admin@local");

    for (const username of ["ketoan@local", "bep.sg@local", "shipper.sg@local", "sale.sg@local"]) {
      const cookie = await loginAs(username);
      const res = await request(app)
        .post("/api/cashbook/opening-balances")
        .set("Cookie", cookie)
        .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, note: "Thử quyền" });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBe(4);

    // E7 vẫn chặn sửa tay trên /summary, /entries và PUT/PATCH/DELETE /opening-balances
    for (const res of [
      await request(app).post("/api/cashbook/summary").set("Cookie", admin).send({}),
      await request(app).put("/api/cashbook/entries").set("Cookie", admin).send({}),
      await request(app).patch("/api/cashbook/opening-balances").set("Cookie", admin).send({}),
      await request(app).delete("/api/cashbook/opening-balances").set("Cookie", admin),
    ]) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
  });

  it("validate đầu vào: 422 VAL-003, 422 VAL-004 ngày tương lai, 422 BIZ-010 note khoảng trắng, 400 VAL-001 note > 500 ký tự và amount > INT4", async () => {
    const { app, loginAs } = await buildCashbookHarness();
    const admin = await loginAs("admin@local");

    const zero = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 0, note: "Lý do" });
    expect(zero.status).toBe(422);
    expect(zero.body.code).toBe("VAL-003");

    const overInt4 = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 2147483648, note: "Vượt INT4" });
    expect(overInt4.status).toBe(400);
    expect(overInt4.body.code).toBe("VAL-001");

    const future = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, occurred_at: tomorrow, note: "Tương lai" });
    expect(future.status).toBe(422);
    expect(future.body.code).toBe("VAL-004");

    const blankNote = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, note: "   " });
    expect(blankNote.status).toBe(422);
    expect(blankNote.body.code).toBe("BIZ-010");

    const longNote = await request(app)
      .post("/api/cashbook/opening-balances")
      .set("Cookie", admin)
      .send({ branch_id: 1, payment_channel: "CASH", direction: "IN", amount_vnd: 100000, note: "a".repeat(501) });
    expect(longNote.status).toBe(400);
    expect(longNote.body.code).toBe("VAL-001");
  });
});
