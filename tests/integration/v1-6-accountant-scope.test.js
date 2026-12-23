/**
 * Integration test Checklist v1.6 — Phân quyền tài chính theo chi nhánh (Mức 3 · quyết định 1B–6A).
 *
 * Bao phủ 4 hướng tiêu cực & kịch bản lõi:
 *  - Hướng 1: Thiếu `branch_id` khi gán ACCOUNTANT (`422 BIZ-021`); Marketing phân bổ rỗng/lệch tổng (`422 BIZ-016`).
 *  - Hướng 2: UC-33 chặn ACCOUNTANT GLOBAL / 2 chi nhánh (`422 BIZ-021`), cho phép kiêm nhiệm cùng chi nhánh;
 *    ACCOUNTANT (SG) chạm chi nhánh Bảo Lộc trên UC-29/30/31/32/04/06/07/09/14 & GET /api/branches → `403 AUTH-002`
 *    + ghi `audit_logs.AUTH_DENIED`; UC-32 chỉ SG + `total: null` + E4 chỉ SG + CSV/PDF không chứa `Bảo Lộc`/`Tổng hợp`;
 *    UC-30 Bẫy 2 không lộ `total_amount_vnd` gốc / phần phân bổ BL.
 *  - Hướng 3: `Promise.all` gửi đúp tạo Marketing UC-30 (`1×201 + 1×409 BIZ-015`), duyệt phiếu chi UC-29
 *    (`1×200 + 1×409 BIZ-015`), cập nhật quyền UC-33 đồng thời (không crash, trạng thái hợp lệ).
 *  - Hướng 4: Chưa đăng nhập (`401 AUTH-001`) & ACCOUNTANT (SG) truy cập Bảo Lộc (`403 AUTH-002` + `AUTH_DENIED`).
 */

import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-orders-".padEnd(36, "0");

function binaryParser(res, callback) {
  res.setEncoding("binary");
  res.data = "";
  res.on("data", (chunk) => {
    res.data += chunk;
  });
  res.on("end", () => {
    callback(null, Buffer.from(res.data, "binary"));
  });
}

async function buildV16Harness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const branches = [
    { id: 1, code: "SG", name: "Sài Gòn", address: "12 Nguyễn Trãi", status: "ACTIVE", deleted_at: null },
    { id: 2, code: "BL", name: "Bảo Lộc", address: null, status: "ACTIVE", deleted_at: null },
  ];

  const roles = [
    { id: 1, code: "ADMIN", name: "Chủ shop (Admin)", is_single_branch_required: false, is_global_scope_required: true },
    { id: 2, code: "SALE_CSKH", name: "Sale & CSKH", is_single_branch_required: false, is_global_scope_required: false },
    { id: 3, code: "BRANCH_OPS", name: "Vận hành chi nhánh (Bếp & Kho)", is_single_branch_required: true, is_global_scope_required: false },
    { id: 4, code: "SHIPPER", name: "Giao hàng (Shipper nội bộ)", is_single_branch_required: false, is_global_scope_required: false },
    { id: 5, code: "ACCOUNTANT", name: "Kế toán", is_single_branch_required: true, is_global_scope_required: false },
  ];

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@local",
        full_name: "Chủ Shop",
        phone: "0901000001",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.ADMIN, role_name: "Chủ shop", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null, branch_code: null, branch_name: null },
        ],
      },
    ],
    [
      "2",
      {
        id: 2,
        username: "sale.sg@local",
        full_name: "Sale Sài Gòn",
        phone: "0901000002",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.SALE_CSKH, role_name: "Sale SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1, branch_code: "SG", branch_name: "Sài Gòn" },
        ],
      },
    ],
    [
      "3",
      {
        id: 3,
        username: "bep.sg@local",
        full_name: "Bếp Sài Gòn",
        phone: "0901000003",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.BRANCH_OPS, role_name: "Vận hành SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1, branch_code: "SG", branch_name: "Sài Gòn" },
        ],
      },
    ],
    [
      "5",
      {
        id: 5,
        username: "ketoan@local",
        full_name: "Kế toán Sài Gòn",
        phone: "0901000005",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.ACCOUNTANT, role_name: "Kế toán", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1, branch_code: "SG", branch_name: "Sài Gòn" },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 1000;
  let nextUserId = 30;

  const state = {
    audits: [],
    expenses: [], // marketing_expenses
    allocations: [], // marketing_expense_allocations
    operatingExpenses: [],
    cashbookEntries: [],
    reportRows: [
      {
        branch_id: 1,
        branch_code: "SG",
        branch_name: "Sài Gòn",
        branch_status: "ACTIVE",
        actual_revenue_vnd: 500000,
        payment_count: 2,
        cogs_vnd: 100000,
        allocation_count: 1,
        wastage_cost_vnd: 12000,
        loss_count: 1,
        operating_cost_vnd: 50000,
        operating_expense_count: 1,
        marketing_cost_vnd: 600000,
        marketing_allocation_count: 1,
      },
      {
        branch_id: 2,
        branch_code: "BL",
        branch_name: "Bảo Lộc",
        branch_status: "ACTIVE",
        actual_revenue_vnd: 400000,
        payment_count: 1,
        cogs_vnd: 150000,
        allocation_count: 1,
        wastage_cost_vnd: 9000,
        loss_count: 1,
        operating_cost_vnd: 50000,
        operating_expense_count: 1,
        marketing_cost_vnd: 400000,
        marketing_allocation_count: 1,
      },
    ],
  };

  // Hàng đợi transaction mô phỏng khóa tuần tự của PostgreSQL thật khi Promise.all.
  let txQueue = Promise.resolve();
  function enqueueTx(fn) {
    const run = txQueue.then(() => fn());
    txQueue = run.catch(() => undefined);
    return run;
  }

  function makeAssignment(roleCode, branchId = null) {
    const role = roles.find((r) => r.code === roleCode);
    const branch = branchId ? branches.find((b) => b.id === branchId) : null;
    return {
      role_code: role.code,
      role_name: role.name,
      scope_type: roleCode === "ADMIN" ? "GLOBAL" : "BRANCH",
      branch_id: roleCode === "ADMIN" ? null : branchId,
      branch_code: branch?.code ?? null,
      branch_name: branch?.name ?? null,
    };
  }

  function seedUser({
    id,
    username,
    full_name,
    phone,
    is_active = true,
    assignments,
  }) {
    users.set(String(id), {
      id,
      username,
      full_name,
      phone: phone ?? null,
      password_hash: passwordHash,
      is_active,
      failed_login_attempts: 0,
      locked_until_at: null,
      assignments,
      created_at: "2026-12-23T00:00:00.000Z",
      updated_at: "2026-12-23T00:00:00.000Z",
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
    async rotateSessionToken(id, { tokenHash, expiresAt }) {
      const s = sessions.get(String(id));
      if (!s || s.revoked_at) return null;
      s.token_hash = tokenHash;
      s.expires_at = expiresAt;
      return s;
    },
    async revokeSessionById(id) {
      const s = sessions.get(String(id));
      if (s && !s.revoked_at) s.revoked_at = new Date();
    },
  };

  const userRepository = {
    withTransaction: (fn) => enqueueTx(() => fn({ tx: true })),
    listRoles: async () => roles,
    findBranchesByIds: async (ids) => branches.filter((b) => ids.map(Number).includes(b.id)),
    findUserById: async (id) => {
      const u = users.get(String(id));
      if (!u) return null;
      return {
        id: u.id,
        username: u.username,
        full_name: u.full_name,
        phone: u.phone,
        is_active: u.is_active,
        locked_until_at: u.locked_until_at,
        active_sessions_count: 0,
        assignments: u.assignments.map((a) => ({ ...a })),
        created_at: u.created_at,
        updated_at: u.updated_at,
      };
    },
    findUserConflict: async ({ username, phone, excludeUserId }) => {
      for (const u of users.values()) {
        if (excludeUserId != null && String(u.id) === String(excludeUserId)) continue;
        if (u.username.toLowerCase() === String(username).toLowerCase()) return { id: u.id };
        if (phone && u.phone === phone) return { id: u.id };
      }
      return null;
    },
    countActiveAdminsExcluding: async (excludeId) => {
      let count = 0;
      for (const u of users.values()) {
        if (String(u.id) === String(excludeId) || !u.is_active) continue;
        if ((u.assignments ?? []).some((a) => a.role_code === "ADMIN")) count += 1;
      }
      return count;
    },
    insertUser: async ({ username, fullName, phone, passwordHash: pHash, isActive }) => {
      const id = nextUserId++;
      users.set(String(id), {
        id,
        username,
        full_name: fullName,
        phone,
        password_hash: pHash,
        is_active: isActive,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      return id;
    },
    updateUser: async (id, { fullName, phone, isActive }) => {
      const u = users.get(String(id));
      if (!u) return;
      if (fullName !== undefined) u.full_name = fullName;
      if (phone !== undefined) u.phone = phone;
      if (isActive !== undefined) u.is_active = isActive;
      u.updated_at = new Date().toISOString();
    },
    replaceUserAssignments: async (id, list) => {
      const u = users.get(String(id));
      if (!u) return;
      u.assignments = list.map((a) => makeAssignment(
        roles.find((r) => r.id === a.role_id)?.code,
        a.branch_id,
      ));
    },
    updateUserPassword: async () => {},
    revokeAllSessionsByUserId: async () => 0,
  };

  const branchRepository = {
    async listBranches({ allowedBranchIds = [], isGlobal = true, page = 1, limit = 20 } = {}) {
      const rows = isGlobal
        ? [...branches]
        : branches.filter((b) => allowedBranchIds.map(String).includes(String(b.id)));
      const start = (page - 1) * limit;
      return { rows: rows.slice(start, start + limit), total: rows.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry, client = null) {
      const saved = { id: nextId++, ...entry, _inTx: Boolean(client) };
      state.audits.push(saved);
      return saved;
    },
  };

  const cashbookRepository = {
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
    async insertCashbookEntry(entry) {
      const row = {
        id: nextId++,
        branch_id: Number(entry.branchId),
        created_by_user_id: Number(entry.createdByUserId),
        direction: entry.direction,
        payment_channel: entry.paymentChannel,
        source_type: entry.sourceType,
        source_id: entry.sourceId ?? null,
        amount_vnd: Number(entry.amountVnd),
        occurred_at: entry.occurredAt ?? new Date().toISOString(),
        note: entry.note ?? null,
        deleted_at: null,
        created_at: new Date().toISOString(),
      };
      state.cashbookEntries.push(row);
      return { ...row };
    },
    async getCashbookSummary() {
      return {
        branch_code: "SG",
        balances: { CASH: 0, BANK_TRANSFER: 0 },
        period_totals: { IN: 0, OUT: 0 },
        latest_remittance_variance_vnd: 0,
      };
    },
    async listCashbookEntries() {
      return { data: [], total: 0 };
    },
    async listCodRemittances() {
      return { data: [], total: 0, summary: { pending_by_channel: { CASH: 0, BANK_TRANSFER: 0, total_vnd: 0 } } };
    },
    async getShipperPendingCodByChannel() {
      return { CASH: 0, BANK_TRANSFER: 0, total_vnd: 0 };
    },
  };

  const reportRepository = {
    async findBranchPnlRows({ allowedBranchIds = null }) {
      if (!Array.isArray(allowedBranchIds)) return state.reportRows;
      return state.reportRows.filter((row) => allowedBranchIds.includes(Number(row.branch_id)));
    },
    async countUncostedBatches({ allowedBranchIds = null } = {}) {
      if (!Array.isArray(allowedBranchIds)) return 1;
      return allowedBranchIds.includes(1) ? 1 : 0;
    },
    async countActiveBranchesMissingCoreOpex({ allowedBranchIds = null } = {}) {
      if (!Array.isArray(allowedBranchIds)) return 1;
      // Chỉ chi nhánh BL (2) thiếu xăng/điện; SG đầy đủ để E4 của ACCOUNTANT (SG) chỉ từ mẻ nấu.
      return allowedBranchIds.includes(2) ? 1 : 0;
    },
  };

  const marketingExpenseRepository = {
    async withTransaction(fn) {
      return enqueueTx(async () => {
        const snap = {
          expenses: state.expenses.map((e) => ({ ...e })),
          allocations: state.allocations.map((a) => ({ ...a })),
          cashbookEntries: state.cashbookEntries.map((c) => ({ ...c })),
          audits: state.audits.map((a) => ({ ...a })),
        };
        try {
          return await fn({ tx: true });
        } catch (err) {
          state.expenses = snap.expenses;
          state.allocations = snap.allocations;
          state.cashbookEntries = snap.cashbookEntries;
          state.audits = state.audits.filter((a) => !a._inTx);
          throw err;
        }
      });
    },
    async findBranchesByIds(ids) {
      const wanted = new Set(ids.map(Number));
      return branches.filter((b) => !b.deleted_at && wanted.has(b.id));
    },
    async insertMarketingExpense(row) {
      const creator = users.get(String(row.createdByUserId));
      const created = {
        id: nextId++,
        created_by_user_id: row.createdByUserId,
        created_by_name: creator?.full_name ?? null,
        category: row.category,
        expense_date: row.expenseDate,
        total_amount_vnd: row.totalAmountVnd,
        funding_source: row.fundingSource,
        payment_channel: row.paymentChannel,
        note: row.note ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.expenses.push(created);
      return { ...created };
    },
    async insertAllocations({ marketingExpenseId, allocations }) {
      const inserted = allocations.map((alloc) => {
        const row = {
          id: nextId++,
          marketing_expense_id: marketingExpenseId,
          branch_id: alloc.branch_id,
          allocated_amount_vnd: alloc.allocated_amount_vnd,
          created_at: new Date().toISOString(),
          deleted_at: null,
        };
        state.allocations.push(row);
        return { ...row };
      });
      return inserted;
    },
    async listMarketingExpenses({
      branchId,
      category,
      fromYmd,
      toYmd,
      page = 1,
      limit = 20,
      restrictToBranch = false,
    }) {
      const filtered = state.expenses.filter((e) => {
        if (e.deleted_at) return false;
        if (e.expense_date < fromYmd || e.expense_date > toYmd) return false;
        if (category && e.category !== category) return false;
        if (branchId != null) {
          const hasBranch = state.allocations.some(
            (a) => a.marketing_expense_id === e.id && a.branch_id === Number(branchId),
          );
          if (!hasBranch) return false;
        }
        return true;
      });
      const isRestricted = restrictToBranch === true && branchId != null;
      const data = filtered.slice((page - 1) * limit, page * limit).map((e) => {
        const allocs = state.allocations
          .filter(
            (a) =>
              a.marketing_expense_id === e.id &&
              (!isRestricted || a.branch_id === Number(branchId)),
          )
          .map((a) => {
            const b = branches.find((item) => item.id === a.branch_id);
            return { ...a, branch_code: b?.code ?? null, branch_name: b?.name ?? null };
          });
        const totalAmountVnd = isRestricted
          ? allocs.reduce((acc, item) => acc + item.allocated_amount_vnd, 0)
          : e.total_amount_vnd;
        return { ...e, total_amount_vnd: totalAmountVnd, allocations: allocs };
      });
      const byBranchMap = new Map();
      for (const e of filtered) {
        for (const a of state.allocations.filter((x) => x.marketing_expense_id === e.id)) {
          if (branchId != null && a.branch_id !== Number(branchId)) continue;
          const b = branches.find((item) => item.id === a.branch_id);
          byBranchMap.set(a.branch_id, {
            branch_id: a.branch_id,
            branch_code: b?.code ?? String(a.branch_id),
            allocated_vnd:
              (byBranchMap.get(a.branch_id)?.allocated_vnd ?? 0) + a.allocated_amount_vnd,
          });
        }
      }
      const byBranch = [...byBranchMap.values()];
      return {
        data,
        total: filtered.length,
        summary: {
          total_amount_vnd:
            branchId != null
              ? byBranch.reduce((acc, row) => acc + row.allocated_vnd, 0)
              : filtered.reduce((acc, e) => acc + e.total_amount_vnd, 0),
          by_branch: byBranch,
        },
      };
    },
  };

  const operatingExpenseRepository = {
    async withTransaction(fn) {
      return enqueueTx(async () => {
        const snap = {
          operatingExpenses: state.operatingExpenses.map((e) => ({ ...e })),
          cashbookEntries: state.cashbookEntries.map((c) => ({ ...c })),
          audits: state.audits.map((a) => ({ ...a })),
        };
        try {
          return await fn({ tx: true });
        } catch (err) {
          state.operatingExpenses = snap.operatingExpenses;
          state.cashbookEntries = snap.cashbookEntries;
          state.audits = state.audits.filter((a) => !a._inTx);
          throw err;
        }
      });
    },
    async findBranchById(branchId) {
      return branches.find((b) => b.id === Number(branchId) && !b.deleted_at) ?? null;
    },
    async listOperatingExpenses({ branchIds, isGlobal, branchId, status, category, from, to, page = 1, limit = 20 }) {
      const inScope = (bid) => {
        if (branchId != null) return bid === Number(branchId);
        if (!isGlobal) return (branchIds ?? []).map(Number).includes(bid);
        return true;
      };
      const filtered = state.operatingExpenses.filter(
        (e) =>
          !e.deleted_at &&
          inScope(e.branch_id) &&
          e.expense_date >= from &&
          e.expense_date <= to &&
          (!status || e.status === status) &&
          (!category || e.category === category),
      );
      const start = (page - 1) * limit;
      const pending_amount_vnd = filtered
        .filter((e) => e.status === "PENDING_APPROVAL")
        .reduce((acc, e) => acc + e.amount_vnd, 0);
      const approved_amount_vnd = filtered
        .filter((e) => e.status === "APPROVED")
        .reduce((acc, e) => acc + e.amount_vnd, 0);
      return {
        data: filtered.slice(start, start + limit),
        total: filtered.length,
        summary: {
          pending_amount_vnd,
          approved_amount_vnd,
          missing_electricity_or_fuel_in_month: false,
        },
      };
    },
    async insertOperatingExpense(row) {
      const created = {
        id: nextId++,
        branch_id: row.branchId,
        created_by_user_id: row.createdByUserId,
        category: row.category,
        expense_date: row.expenseDate,
        amount_vnd: row.amountVnd,
        funding_source: row.fundingSource,
        payment_channel: row.paymentChannel,
        status: "PENDING_APPROVAL",
        note: row.note ?? null,
        rejection_reason: null,
        reviewed_by_user_id: null,
        reviewed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.operatingExpenses.push(created);
      return { ...created };
    },
    async findOperatingExpenseById(id) {
      const found = state.operatingExpenses.find((e) => e.id === Number(id) && !e.deleted_at);
      return found ? { ...found } : null;
    },
    async updateOperatingExpenseReview({ id, status, reviewedByUserId, rejectionReason = null }) {
      const found = state.operatingExpenses.find((e) => e.id === Number(id) && !e.deleted_at);
      if (!found) return null;
      found.status = status;
      found.reviewed_by_user_id = reviewedByUserId;
      found.rejection_reason = rejectionReason;
      found.reviewed_at = new Date().toISOString();
      return { ...found };
    },
  };

  const batchRepository = {
    async listBatches() {
      return { rows: [], total: 0 };
    },
  };
  const inventoryRepository = {
    async listInventoryBatches() {
      return {
        data: [],
        total: 0,
        summary: { available_quantity: 0, expiring_soon_quantity: 0, expired_quantity: 0 },
      };
    },
  };
  const lossRepository = {
    async listLosses() {
      return { data: [], total: 0, summary: {} };
    },
  };
  const orderRepository = {
    async listOrders() {
      return { rows: [], total: 0 };
    },
    async findOrderDetailById(id) {
      if (Number(id) !== 202) return null;
      return {
        id: 202,
        order_code: "ORD-BL-20261220-001",
        branch_id: 2,
        status: "WAITING_PREP",
        assigned_shipper_user_id: null,
        items: [],
      };
    },
  };
  const deliveryRepository = {
    async listDeliveries() {
      return { rows: [], total: 0 };
    },
    async listActiveShippersByBranch() {
      return [];
    },
    async listAvailableFefoBatchesByProducts() {
      return [];
    },
  };

  const app = createApp({
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    authRepository,
    userRepository,
    branchRepository,
    auditLogRepository,
    cashbookRepository,
    reportRepository,
    marketingExpenseRepository,
    operatingExpenseRepository,
    batchRepository,
    inventoryRepository,
    lossRepository,
    orderRepository,
    deliveryRepository,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
  });

  async function loginAs(username) {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username, password: "MatKhauTest@123" });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"];
  }

  return { app, state, users, branches, loginAs, seedUser, makeAssignment };
}

describe("Checklist v1.6 — Phân quyền tài chính theo chi nhánh (Integration)", () => {
  it("Hướng 1: gán ACCOUNTANT thiếu branch_id → 422 BIZ-021; Marketing phân bổ rỗng / lệch tổng → 422 BIZ-016", async () => {
    const { app, loginAs } = await buildV16Harness();
    const admin = await loginAs("admin@local");
    const accountant = await loginAs("ketoan@local");

    const missingBranch = await request(app)
      .post("/api/users")
      .set("Cookie", admin)
      .send({
        full_name: "Kế toán Thiếu Chi Nhánh",
        username: "kt.thieucn@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [{ role_code: "ACCOUNTANT", scope_type: "BRANCH" }],
      });
    expect(missingBranch.status).toBe(422);
    expect(missingBranch.body.code).toBe("BIZ-021");

    const emptyAlloc = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "ADS",
        expense_date: "2026-12-20",
        total_amount_vnd: 300000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [],
      });
    expect(emptyAlloc.status).toBe(422);
    expect(emptyAlloc.body.code).toBe("BIZ-016");

    const mismatchAlloc = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", accountant)
      .send({
        category: "LABELS",
        expense_date: "2026-12-20",
        total_amount_vnd: 300000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        allocations: [{ branch_id: 1, allocated_amount_vnd: 200000 }],
      });
    expect(mismatchAlloc.status).toBe(422);
    expect(mismatchAlloc.body.code).toBe("BIZ-016");
    expect(mismatchAlloc.body.details[0]).toMatchObject({
      issue: "ALLOCATION_SUM_MISMATCH",
      difference_vnd: 100000,
    });
  });

  it("Hướng 2 (UC-33): chặn ACCOUNTANT GLOBAL / 2 chi nhánh (422 BIZ-021), cho phép kiêm nhiệm BRANCH_OPS (SG) + ACCOUNTANT (SG)", async () => {
    const { app, loginAs } = await buildV16Harness();
    const admin = await loginAs("admin@local");

    const accountGlobal = await request(app)
      .post("/api/users")
      .set("Cookie", admin)
      .send({
        full_name: "Kế toán Toàn HỆ thống",
        username: "kt.global@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [{ role_code: "ACCOUNTANT", scope_type: "GLOBAL", branch_id: null }],
      });
    expect(accountGlobal.status).toBe(422);
    expect(accountGlobal.body.code).toBe("BIZ-021");

    const accountTwoBranches = await request(app)
      .post("/api/users")
      .set("Cookie", admin)
      .send({
        full_name: "Kế toán Hai Chi Nhánh",
        username: "kt.2cn@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [
          { role_code: "ACCOUNTANT", scope_type: "BRANCH", branch_id: 1 },
          { role_code: "ACCOUNTANT", scope_type: "BRANCH", branch_id: 2 },
        ],
      });
    expect(accountTwoBranches.status).toBe(422);
    expect(accountTwoBranches.body.code).toBe("BIZ-021");

    const dualSameBranch = await request(app)
      .post("/api/users")
      .set("Cookie", admin)
      .send({
        full_name: "Vận hành kiêm Kế toán SG",
        username: "dual.sg@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [
          { role_code: "BRANCH_OPS", scope_type: "BRANCH", branch_id: 1 },
          { role_code: "ACCOUNTANT", scope_type: "BRANCH", branch_id: 1 },
        ],
      });
    expect(dualSameBranch.status).toBe(201);
    expect(dualSameBranch.body.user.assignments).toHaveLength(2);
  });

  it("Hướng 2 (UC-04/06/07/09/14/29/30/31/32 + /api/branches): ACCOUNTANT (SG) chạm Bảo Lộc → 403 AUTH-002 + AUTH_DENIED; GET /api/branches chỉ trả 1 chi nhánh SG", async () => {
    const { app, state, loginAs } = await buildV16Harness();
    const accountant = await loginAs("ketoan@local");

    // GET /api/branches không tham số → chỉ trả 1 chi nhánh SG
    const branchesRes = await request(app).get("/api/branches").set("Cookie", accountant);
    expect(branchesRes.status).toBe(200);
    expect(branchesRes.body.data).toHaveLength(1);
    expect(branchesRes.body.data[0].code).toBe("SG");

    // Danh sách endpoint nhận branch_id=2 trực tiếp qua query/body (authz chặn 403 AUTH-002)
    const crossBranchRequests = [
      () => request(app).get("/api/branches?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/batches?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/inventory/batches?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/inventory/losses?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/orders?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/deliveries?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/cashbook/summary?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/cashbook/entries?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/operating-expenses?branch_id=2").set("Cookie", accountant),
      () => request(app).get("/api/marketing-expenses?branch_id=2&from=2026-12-01&to=2026-12-31").set("Cookie", accountant),
      () => request(app).get("/api/reports/pnl?branch_id=2&from=2026-12-01&to=2026-12-31").set("Cookie", accountant),
      () => request(app).get("/api/reports/pnl/exports?branch_id=2&from=2026-12-01&to=2026-12-31&format=csv").set("Cookie", accountant),
      () =>
        request(app)
          .post("/api/marketing-expenses")
          .set("Cookie", accountant)
          .send({
            category: "ADS",
            expense_date: "2026-12-20",
            total_amount_vnd: 100000,
            funding_source: "EXTERNAL_OUT_OF_POCKET",
            allocations: [{ branch_id: 2, allocated_amount_vnd: 100000 }],
          }),
      () => request(app).post("/api/operating-expenses").set("Cookie", accountant).send({
        branch_id: 1,
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-20",
        amount_vnd: 100000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
      }),
    ];

    let deniedBefore = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length;
    for (const run of crossBranchRequests) {
      const res = await run();
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }

    // Đơn hàng BL (UC-07/UC-09 chi tiết) & duyệt/từ chối phiếu chi BL (UC-29) kiểm ở tầng service + ghi AUTH_DENIED
    const blOrder = await request(app).get("/api/orders/202").set("Cookie", accountant);
    expect(blOrder.status).toBe(403);
    expect(blOrder.body.code).toBe("AUTH-002");

    state.operatingExpenses.push({
      id: 701,
      branch_id: 2,
      category: "DELIVERY_FUEL",
      expense_date: "2026-12-20",
      amount_vnd: 150000,
      funding_source: "EXTERNAL_OUT_OF_POCKET",
      payment_channel: "CASH",
      status: "PENDING_APPROVAL",
      deleted_at: null,
    });
    const blApprove = await request(app)
      .post("/api/operating-expenses/701/approve")
      .set("Cookie", accountant);
    expect(blApprove.status).toBe(403);
    expect(blApprove.body.code).toBe("AUTH-002");

    const blReject = await request(app)
      .post("/api/operating-expenses/701/reject")
      .set("Cookie", accountant)
      .send({ reason: "Sai chứng từ" });
    expect(blReject.status).toBe(403);
    expect(blReject.body.code).toBe("AUTH-002");

    const deniedAfter = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length;
    expect(deniedAfter - deniedBefore).toBe(crossBranchRequests.length + 3);
  });

  it("Hướng 2 (UC-32): GET /api/reports/pnl & CSV/PDF với ACCOUNTANT (SG) chỉ có SG, total === null, E4 chỉ tính SG, không có Bảo Lộc/Tổng hợp", async () => {
    const { app, loginAs } = await buildV16Harness();
    const accountant = await loginAs("ketoan@local");

    const res = await request(app)
      .get("/api/reports/pnl?from=2026-12-01&to=2026-12-31")
      .set("Cookie", accountant);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.branches)).toEqual(["SG"]);
    expect(res.body.branches.BL).toBeUndefined();
    expect(res.body.total).toBeNull();
    expect(res.body.branches.SG.marketing_cost_vnd).toBe(600000);
    expect(res.body.warnings).toHaveLength(1);
    expect(res.body.warnings[0].code).toBe("E4");
    expect(res.body.warnings[0].message).toContain("mẻ nấu thiếu chi phí");
    expect(res.body.warnings[0].message).not.toContain("xăng/điện");
    expect(JSON.stringify(res.body)).not.toContain("Bảo Lộc");

    const csv = await request(app)
      .get("/api/reports/pnl/exports?from=2026-12-01&to=2026-12-31&format=csv")
      .set("Cookie", accountant)
      .buffer(true)
      .parse(binaryParser);
    expect(csv.status).toBe(200);
    const csvText = csv.body.toString("utf8");
    expect(csvText).toContain("Chi nhánh Sài Gòn");
    expect(csvText).not.toContain("Bảo Lộc");
    expect(csvText).not.toContain("Tổng hợp");
    expect(csvText).not.toContain("400000");

    const pdf = await request(app)
      .get("/api/reports/pnl/exports?from=2026-12-01&to=2026-12-31&format=pdf")
      .set("Cookie", accountant)
      .buffer(true)
      .parse(binaryParser);
    expect(pdf.status).toBe(200);
    expect(pdf.headers["content-type"]).toContain("application/pdf");
    expect(pdf.body.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("Hướng 2 (UC-30 — Bẫy 2): ADMIN tạo khoản chi đa chi nhánh 1.000.000 đ (SG 600k + BL 400k); ACCOUNTANT (SG) chỉ thấy 600.000 đ, không lộ 1.000.000 hay 400.000", async () => {
    const { app, loginAs } = await buildV16Harness();
    const admin = await loginAs("admin@local");
    const accountant = await loginAs("ketoan@local");

    const created = await request(app)
      .post("/api/marketing-expenses")
      .set("Cookie", admin)
      .send({
        category: "PHOTOGRAPHY",
        expense_date: "2026-12-20",
        total_amount_vnd: 1000000,
        funding_source: "EXTERNAL_OUT_OF_POCKET",
        payment_channel: "BANK_TRANSFER",
        allocations: [
          { branch_id: 1, allocated_amount_vnd: 600000 },
          { branch_id: 2, allocated_amount_vnd: 400000 },
        ],
      });
    expect(created.status).toBe(201);
    expect(created.body.total_amount_vnd).toBe(1000000);
    expect(created.body.allocations).toHaveLength(2);

    const list = await request(app)
      .get("/api/marketing-expenses?from=2026-12-01&to=2026-12-31")
      .set("Cookie", accountant);
    expect(list.status).toBe(200);
    expect(list.body.summary.total_amount_vnd).toBe(600000);
    expect(list.body.summary.by_branch).toEqual([
      { branch_id: 1, branch_code: "SG", allocated_vnd: 600000 },
    ]);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].total_amount_vnd).toBe(600000);
    expect(list.body.data[0].allocations).toHaveLength(1);
    expect(list.body.data[0].allocations[0].branch_id).toBe(1);
    expect(list.body.data[0].allocations[0].allocated_amount_vnd).toBe(600000);
    const serialized = JSON.stringify(list.body);
    expect(serialized).not.toContain("1000000");
    expect(serialized).not.toContain("400000");
  });

  it("Hướng 3: Promise.all gửi đúp UC-30 (1×201 + 1×409 BIZ-015), duyệt UC-29 đúp (1×200 + 1×409 BIZ-015) và cập nhật quyền UC-33 đồng thời", async () => {
    const { app, state, loginAs, seedUser, makeAssignment } = await buildV16Harness();
    const admin = await loginAs("admin@local");
    const accountant = await loginAs("ketoan@local");
    const bepSg = await loginAs("bep.sg@local");

    // Quỹ SG CASH = 300.000 đ (chỉ đủ 1 lần gửi Marketing 300.000 đ)
    state.cashbookEntries.push({
      id: 5000,
      branch_id: 1,
      created_by_user_id: 1,
      direction: "IN",
      payment_channel: "CASH",
      source_type: "OPENING_BALANCE",
      source_id: null,
      amount_vnd: 300000,
      occurred_at: "2026-11-30T23:59:59+07:00",
      note: "Số dư đầu kỳ",
      deleted_at: null,
      created_at: "2026-11-30T23:59:59+07:00",
    });

    const mktPayload = {
      category: "ADS",
      expense_date: "2026-12-20",
      total_amount_vnd: 300000,
      funding_source: "BRANCH_FUND",
      payment_channel: "CASH",
      allocations: [{ branch_id: 1, allocated_amount_vnd: 300000 }],
    };
    const [m1, m2] = await Promise.all([
      request(app).post("/api/marketing-expenses").set("Cookie", accountant).send(mktPayload),
      request(app).post("/api/marketing-expenses").set("Cookie", accountant).send(mktPayload),
    ]);
    expect([m1.status, m2.status].sort((a, b) => a - b)).toEqual([201, 409]);
    const failedMkt = m1.status === 409 ? m1 : m2;
    expect(failedMkt.body.code).toBe("BIZ-015");
    const sgCashAfterMkt = state.cashbookEntries
      .filter((c) => c.branch_id === 1 && c.payment_channel === "CASH")
      .reduce((acc, c) => acc + (c.direction === "IN" ? c.amount_vnd : -c.amount_vnd), 0);
    expect(sgCashAfterMkt).toBe(0);

    // Nạp thêm 200.000 đ vào quỹ SG để tạo & duyệt đúp 1 phiếu chi vận hành 150.000 đ
    state.cashbookEntries.push({
      id: 5001,
      branch_id: 1,
      created_by_user_id: 1,
      direction: "IN",
      payment_channel: "CASH",
      source_type: "OPENING_BALANCE",
      source_id: null,
      amount_vnd: 200000,
      occurred_at: "2026-11-30T23:59:59+07:00",
      note: "Nạp bổ sung",
      deleted_at: null,
      created_at: "2026-11-30T23:59:59+07:00",
    });
    const createdOpex = await request(app)
      .post("/api/operating-expenses")
      .set("Cookie", bepSg)
      .send({
        category: "DELIVERY_FUEL",
        expense_date: "2026-12-20",
        amount_vnd: 150000,
        funding_source: "BRANCH_FUND",
        payment_channel: "CASH",
      });
    expect(createdOpex.status).toBe(201);

    const [a1, a2] = await Promise.all([
      request(app).post(`/api/operating-expenses/${createdOpex.body.id}/approve`).set("Cookie", accountant),
      request(app).post(`/api/operating-expenses/${createdOpex.body.id}/approve`).set("Cookie", accountant),
    ]);
    expect([a1.status, a2.status].sort((x, y) => x - y)).toEqual([200, 409]);
    const failedApprove = a1.status === 409 ? a1 : a2;
    expect(failedApprove.body.code).toBe("BIZ-015");
    const sgCashAfterOpex = state.cashbookEntries
      .filter((c) => c.branch_id === 1 && c.payment_channel === "CASH")
      .reduce((acc, c) => acc + (c.direction === "IN" ? c.amount_vnd : -c.amount_vnd), 0);
    expect(sgCashAfterOpex).toBe(50000);
    expect(
      state.cashbookEntries.filter(
        (c) => c.source_type === "OPERATING_EXPENSE" && c.source_id === createdOpex.body.id,
      ),
    ).toHaveLength(1);

    // Promise.all cập nhật quyền UC-33 đồng thời: không crash 500, trạng thái cuối hợp lệ (chỉ ACCOUNTANT chi nhánh 1)
    seedUser({
      id: 40,
      username: "target.uc33@local",
      full_name: "Nhân Sự Cập Nhật Đồng Thời",
      assignments: [makeAssignment("ACCOUNTANT", 1)],
    });
    const [u1, u2] = await Promise.all([
      request(app).patch("/api/users/40").set("Cookie", admin).send({
        assignments: [
          { role_code: "BRANCH_OPS", scope_type: "BRANCH", branch_id: 1 },
          { role_code: "ACCOUNTANT", scope_type: "BRANCH", branch_id: 1 },
        ],
      }),
      request(app).patch("/api/users/40").set("Cookie", admin).send({
        assignments: [{ role_code: "ACCOUNTANT", scope_type: "BRANCH", branch_id: 1 }],
      }),
    ]);
    expect([u1.status, u2.status].every((s) => s < 500)).toBe(true);
    expect([u1.status, u2.status].some((s) => s === 200)).toBe(true);
    const finalAssignments = state.audits
      .filter((a) => a.actionType === AUDIT_ACTIONS.USER_UPDATED && a.entityId === 40)
      .pop()?.afterValue?.assignments;
    expect(finalAssignments).toBeDefined();
    expect(finalAssignments.filter((a) => a.role_code === "ACCOUNTANT")).toEqual([
      { role_code: "ACCOUNTANT", scope_type: "BRANCH", branch_id: 1 },
    ]);
  });

  it("Hướng 4: chưa đăng nhập gọi endpoint tài chính/chi nhánh → 401 AUTH-001; ACCOUNTANT (SG) chạm Bảo Lộc → 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildV16Harness();

    for (const req of [
      request(app).get("/api/branches"),
      request(app).get("/api/reports/pnl"),
      request(app).get("/api/marketing-expenses"),
      request(app).get("/api/operating-expenses"),
      request(app).get("/api/cashbook/summary"),
      request(app).post("/api/users").send({}),
    ]) {
      const res = await req;
      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTH-001");
    }

    const accountant = await loginAs("ketoan@local");
    const denied = await request(app)
      .get("/api/marketing-expenses?branch_id=2&from=2026-12-01&to=2026-12-31")
      .set("Cookie", accountant);
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("AUTH-002");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED && a.actorUserId === 5)).toBe(true);
  });
});
