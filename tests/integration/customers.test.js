import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-customers-uc35-".padEnd(36, "0");

/**
 * Dựng môi trường in-memory cho UC-35 (Quản lý hồ sơ & danh sách khách hàng).
 * Transaction mô phỏng rollback snapshot để kiểm chứng tính nguyên tử nhiều bảng.
 */
async function buildCustomersHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const branches = [
    { id: 1, code: "SG", name: "Sài Gòn", address: "12 Nguyễn Trãi, Q1", status: "ACTIVE" },
    { id: 2, code: "BL", name: "Bảo Lộc", address: "Chưa mở", status: "NOT_OPENED" },
  ];

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@local",
        full_name: "Chủ Shop",
        assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
      },
    ],
    [
      "2",
      {
        id: 2,
        username: "sale.x@local",
        full_name: "Sale X",
        assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ],
    [
      "7",
      {
        id: 7,
        username: "sale.y@local",
        full_name: "Sale Y",
        assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ],
    [
      "8",
      {
        id: 8,
        username: "sale.bl@local",
        full_name: "Sale Bảo Lộc",
        assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 }],
      },
    ],
    [
      "3",
      {
        id: 3,
        username: "bep.sg@local",
        full_name: "Bếp SG",
        assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ],
    [
      "4",
      {
        id: 4,
        username: "shipper.sg@local",
        full_name: "Shipper SG",
        assignments: [{ role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ],
    [
      "5",
      {
        id: 5,
        username: "ketoan@local",
        full_name: "Kế toán",
        assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
      },
    ],
    [
      "9",
      {
        id: 9,
        username: "locked.sale@local",
        full_name: "Sale Đã Khóa",
        assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ],
  ]);
  for (const user of users.values()) {
    Object.assign(user, {
      password_hash: passwordHash,
      is_active: true,
      failed_login_attempts: 0,
      locked_until_at: null,
    });
  }
  users.get("9").is_active = false;

  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 100;

  const state = {
    customers: [
      {
        id: 10,
        phone: "0908111222",
        full_name: "Khách A",
        default_address: "1 Lê Lợi, Q1",
        primary_branch_id: 1,
        care_owner_user_id: 2,
        source_channel: "ZALO",
        tags: ["Khách VIP"],
        note: "Gọi trước 15p",
        has_prior_delivery_history: false,
        is_anonymized: false,
        anonymized_at: null,
        anonymized_reason: null,
        care_status: "ACTIVE",
        care_pause_reason: null,
        care_paused_at: null,
        has_active_monthly_plan: false,
        loyalty_stamp_count: 0,
        created_at: "2026-12-01T10:00:00+07:00",
        updated_at: "2026-12-01T10:00:00+07:00",
        deleted_at: null,
      },
      {
        id: 11,
        phone: "0908222333",
        full_name: "Khách B",
        default_address: "2 Lê Lợi, Q1",
        primary_branch_id: 1,
        care_owner_user_id: 7,
        source_channel: "FACEBOOK",
        tags: [],
        note: null,
        has_prior_delivery_history: false,
        is_anonymized: false,
        anonymized_at: null,
        anonymized_reason: null,
        care_status: "ACTIVE",
        care_pause_reason: null,
        care_paused_at: null,
        has_active_monthly_plan: false,
        loyalty_stamp_count: 0,
        created_at: "2026-12-02T10:00:00+07:00",
        updated_at: "2026-12-02T10:00:00+07:00",
        deleted_at: null,
      },
      {
        id: 12,
        phone: "0908444555",
        full_name: "Khách F",
        default_address: "3 Lê Lợi, Q1",
        primary_branch_id: 1,
        care_owner_user_id: 2,
        source_channel: "REFERRAL",
        tags: ["Bạn founder"],
        note: "Khách quen",
        has_prior_delivery_history: false,
        is_anonymized: false,
        anonymized_at: null,
        anonymized_reason: null,
        care_status: "ACTIVE",
        care_pause_reason: null,
        care_paused_at: null,
        has_active_monthly_plan: false,
        loyalty_stamp_count: 1,
        created_at: "2026-12-03T10:00:00+07:00",
        updated_at: "2026-12-03T10:00:00+07:00",
        deleted_at: null,
      },
    ],
    orders: [
      {
        id: 201,
        order_code: "ORD-SG-20261218-001",
        branch_id: 1,
        customer_id: 10,
        created_by_user_id: 2,
        status: "COMPLETED",
        payment_status: "PAID",
        delivery_method: "INTERNAL_BIKE",
        total_payable_vnd: 90000,
        created_at: "2026-12-18T10:00:00+07:00",
        deleted_at: null,
      },
      {
        id: 202,
        order_code: "ORD-SG-20261220-001",
        branch_id: 1,
        customer_id: 10,
        created_by_user_id: 2,
        status: "COMPLETED",
        payment_status: "PAID",
        delivery_method: "SELF_PICKUP",
        total_payable_vnd: 45000,
        created_at: "2026-12-20T10:00:00+07:00",
        deleted_at: null,
      },
      {
        id: 203,
        order_code: "ORD-SG-20261219-001",
        branch_id: 1,
        customer_id: 10,
        created_by_user_id: 2,
        status: "CANCELLED",
        payment_status: "UNPAID",
        delivery_method: "INTERNAL_BIKE",
        total_payable_vnd: 45000,
        created_at: "2026-12-19T10:00:00+07:00",
        deleted_at: null,
      },
    ],
    orderItems: [
      { id: 1, order_id: 201, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 10, total_quantity: 11 },
      { id: 2, order_id: 202, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 5, total_quantity: 5 },
      { id: 3, order_id: 203, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 5, total_quantity: 5 },
    ],
    payments: [
      { id: 1, order_id: 201, amount_paid_vnd: 90000, paid_at: "2026-12-18T11:00:00+07:00" },
      { id: 2, order_id: 202, amount_paid_vnd: 45000, paid_at: "2026-12-20T11:00:00+07:00" },
    ],
    loyaltyLedgers: [],
    careReminders: [],
    careLogs: [],
    audits: [],
  };

  function snapshot() {
    return structuredClone({
      customers: state.customers,
      loyaltyLedgers: state.loyaltyLedgers,
      careReminders: state.careReminders,
      audits: state.audits,
    });
  }
  function restore(snap) {
    const outOfTxAudits = state.audits.filter((a) => !a._inTx);
    state.customers = snap.customers;
    state.loyaltyLedgers = snap.loyaltyLedgers;
    state.careReminders = snap.careReminders;
    state.audits = [...snap.audits.filter((a) => a._inTx), ...outOfTxAudits];
  }

  async function runTx(fn) {
    const snap = snapshot();
    try {
      return await fn({ tx: true });
    } catch (err) {
      restore(snap);
      throw err;
    }
  }

  function formatRow(c) {
    const owner = users.get(String(c.care_owner_user_id));
    const branch = branches.find((b) => b.id === Number(c.primary_branch_id));
    return {
      ...c,
      primary_branch_name: branch?.name ?? null,
      care_owner_name: owner?.full_name ?? null,
      total_completed_orders: state.orders.filter(
        (o) => o.customer_id === c.id && o.status === "COMPLETED" && !o.deleted_at,
      ).length,
    };
  }

  const authRepository = {
    async findUserByUsername(username) {
      return [...users.values()].find((u) => u.username === username) ?? null;
    },
    async findUserById(id) {
      return users.get(String(id)) ?? null;
    },
    async findActiveAssignmentsByUserId(userId) {
      return users.get(String(userId))?.assignments ?? [];
    },
    async resetFailedLogin() {},
    async incrementFailedLogin() {},
    async createSession({ userId, tokenHash, expiresAt }) {
      const row = {
        id: nextSessionId++,
        user_id: Number(userId),
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      sessions.set(String(row.id), row);
      return row;
    },
    async findSessionById(id) {
      return sessions.get(String(id)) ?? null;
    },
    async findSessionByTokenHash(hash) {
      return [...sessions.values()].find((s) => s.token_hash === hash) ?? null;
    },
  };

  const branchRepository = {
    async listBranches({ isGlobal, allowedBranchIds }) {
      const rows = isGlobal
        ? branches
        : branches.filter((b) => (allowedBranchIds ?? []).includes(String(b.id)));
      return { rows, total: rows.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry, client) {
      const row = { id: state.audits.length + 1, ...entry, _inTx: Boolean(client) };
      state.audits.push(row);
      return row;
    },
  };

  const customerRepository = {
    withTransaction: runTx,
    async searchCustomers({ q, limit = 5 }) {
      const kw = String(q ?? "").trim();
      const digits = kw.replace(/\D/g, "");
      return state.customers
        .filter((c) => !c.deleted_at && !c.is_anonymized)
        .filter((c) => (digits && c.phone?.includes(digits)) || c.full_name.toLowerCase().includes(kw.toLowerCase()))
        .slice(0, Math.min(limit, 5))
        .map((c) => ({ ...c, last_order_at: null, last_order_code: null }));
    },
    async findByPhone(phone) {
      return state.customers.find((c) => !c.deleted_at && c.phone === phone) ?? null;
    },
    async findCustomerById(id) {
      const c = state.customers.find((x) => !x.deleted_at && Number(x.id) === Number(id));
      return c ? formatRow(c) : null;
    },
    async findByIdForUpdate(id) {
      return state.customers.find((x) => !x.deleted_at && Number(x.id) === Number(id)) ?? null;
    },
    async createCustomer({ phone, fullName, defaultAddress = null, careOwnerUserId, primaryBranchId = null }) {
      const row = {
        id: nextId++,
        phone,
        full_name: fullName,
        default_address: defaultAddress,
        primary_branch_id: primaryBranchId,
        care_owner_user_id: careOwnerUserId,
        source_channel: null,
        tags: [],
        note: null,
        has_prior_delivery_history: false,
        is_anonymized: false,
        anonymized_at: null,
        anonymized_reason: null,
        care_status: "ACTIVE",
        loyalty_stamp_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.customers.push(row);
      return row;
    },
    async createCustomerFull(data) {
      if (state.customers.some((c) => !c.deleted_at && c.phone === data.phone)) {
        throw Object.assign(new Error("duplicate phone"), {
          code: "23505",
          constraint: "uq_customers_phone_active",
        });
      }
      const row = {
        id: nextId++,
        phone: data.phone,
        full_name: data.fullName,
        default_address: data.defaultAddress ?? null,
        primary_branch_id: data.primaryBranchId ?? null,
        care_owner_user_id: data.careOwnerUserId,
        source_channel: data.sourceChannel ?? null,
        tags: data.tags ?? [],
        note: data.note ?? null,
        has_prior_delivery_history: Boolean(data.hasPriorDeliveryHistory),
        is_anonymized: false,
        anonymized_at: null,
        anonymized_reason: null,
        care_status: "ACTIVE",
        care_pause_reason: null,
        care_paused_at: null,
        has_active_monthly_plan: false,
        loyalty_stamp_count: data.loyaltyStampCount ?? 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.customers.push(row);
      return row;
    },
    async updateCustomerProfile(id, patch) {
      const c = state.customers.find((x) => Number(x.id) === Number(id) && !x.deleted_at);
      if (!c) return null;
      if (patch.fullName !== undefined) c.full_name = patch.fullName;
      if (patch.defaultAddress !== undefined) c.default_address = patch.defaultAddress;
      c.updated_at = new Date().toISOString();
      return c;
    },
    async updateCustomerFull(id, patch) {
      const c = state.customers.find((x) => Number(x.id) === Number(id) && !x.deleted_at);
      if (!c) return null;
      if (patch.fullName !== undefined) c.full_name = patch.fullName;
      if (patch.defaultAddress !== undefined) c.default_address = patch.defaultAddress;
      if (patch.primaryBranchId !== undefined) c.primary_branch_id = patch.primaryBranchId;
      if (patch.careOwnerUserId !== undefined) c.care_owner_user_id = patch.careOwnerUserId;
      if (patch.sourceChannel !== undefined) c.source_channel = patch.sourceChannel;
      if (patch.tags !== undefined) c.tags = patch.tags;
      if (patch.note !== undefined) c.note = patch.note;
      if (patch.hasPriorDeliveryHistory !== undefined) {
        c.has_prior_delivery_history = patch.hasPriorDeliveryHistory;
      }
      c.updated_at = new Date().toISOString();
      return c;
    },
    async listCustomerDirectory({ filters, pagination }) {
      let rows = state.customers.filter((c) => !c.deleted_at);
      if (filters.branchId != null) rows = rows.filter((c) => c.primary_branch_id === filters.branchId);
      else if (!filters.isGlobal) {
        const allowed = (filters.branchIds ?? []).map(Number);
        rows = rows.filter((c) => allowed.includes(Number(c.primary_branch_id)));
      }
      if (filters.careOwnerUserId != null) {
        rows = rows.filter((c) => Number(c.care_owner_user_id) === Number(filters.careOwnerUserId));
      }
      if (filters.sourceChannel) rows = rows.filter((c) => c.source_channel === filters.sourceChannel);
      if (filters.tag) rows = rows.filter((c) => (c.tags ?? []).includes(filters.tag));
      if (filters.careStatus) rows = rows.filter((c) => c.care_status === filters.careStatus);
      if (filters.q) {
        const kw = String(filters.q).toLowerCase();
        rows = rows.filter(
          (c) => c.full_name.toLowerCase().includes(kw) || (c.phone ?? "").includes(kw),
        );
      }
      const enriched = rows.map((c) => {
        const completed = state.orders.filter(
          (o) => o.customer_id === c.id && o.status === "COMPLETED" && !o.deleted_at,
        );
        const boxes = completed.reduce((sum, o) => {
          const items = state.orderItems.filter((i) => i.order_id === o.id);
          return sum + items.reduce((s, i) => s + i.paid_quantity, 0);
        }, 0);
        const spent = completed.reduce((sum, o) => {
          const pay = state.payments.find((p) => p.order_id === o.id);
          return sum + (pay?.amount_paid_vnd ?? o.total_payable_vnd);
        }, 0);
        const lastOrderAt = completed
          .map((o) => state.payments.find((p) => p.order_id === o.id)?.paid_at ?? o.created_at)
          .sort()
          .pop() ?? null;
        return {
          ...formatRow(c),
          total_completed_orders: completed.length,
          total_boxes_purchased: boxes,
          total_spent_vnd: spent,
          last_order_at: lastOrderAt,
        };
      });
      const total = enriched.length;
      const start = (pagination.page - 1) * pagination.limit;
      return { items: enriched.slice(start, start + pagination.limit), total };
    },
    async getCustomerStatsDetail(customerId) {
      const completed = state.orders.filter(
        (o) => o.customer_id === Number(customerId) && o.status === "COMPLETED" && !o.deleted_at,
      );
      const boxes = completed.reduce((sum, o) => {
        const items = state.orderItems.filter((i) => i.order_id === o.id);
        return sum + items.reduce((s, i) => s + i.paid_quantity, 0);
      }, 0);
      const spent = completed.reduce((sum, o) => {
        const pay = state.payments.find((p) => p.order_id === o.id);
        return sum + (pay?.amount_paid_vnd ?? o.total_payable_vnd);
      }, 0);
      const lastOrderAt = completed
        .map((o) => state.payments.find((p) => p.order_id === o.id)?.paid_at ?? o.created_at)
        .sort()
        .pop() ?? null;
      return {
        total_completed_orders: completed.length,
        total_boxes_purchased: boxes,
        total_spent_vnd: spent,
        last_order_at: lastOrderAt,
        favorite_product: "Sữa chua nếp cẩm",
        preferred_delivery_method: "INTERNAL_BIKE",
        has_completed_bike_delivery: completed.some((o) => o.delivery_method === "INTERNAL_BIKE"),
      };
    },
    async listCustomerOrders(customerId) {
      return state.orders.filter((o) => o.customer_id === Number(customerId) && !o.deleted_at);
    },
    async listCustomerLoyaltyLedgers(customerId) {
      return state.loyaltyLedgers.filter((l) => Number(l.customer_id) === Number(customerId));
    },
    async listCustomerCareLogs(customerId) {
      return state.careLogs.filter((l) => Number(l.customer_id) === Number(customerId));
    },
    async findPendingReminderByCustomerId(customerId) {
      return (
        state.careReminders.find(
          (r) => Number(r.customer_id) === Number(customerId) && r.status === "PENDING",
        ) ?? null
      );
    },
    async insertOpeningLoyaltyLedger({ customerId, branchId, createdByUserId, deltaStamps, note }) {
      const row = {
        id: nextId++,
        customer_id: customerId,
        order_id: null,
        branch_id: branchId,
        created_by_user_id: createdByUserId,
        event_type: "OPENING_BALANCE",
        delta_stamps: deltaStamps,
        note,
        created_at: new Date().toISOString(),
      };
      state.loyaltyLedgers.push(row);
      return row;
    },
    async insertInitialCareReminder({ branchId, customerId, assignedSaleUserId, dueDate, reminderDays }) {
      const row = {
        id: nextId++,
        branch_id: branchId,
        customer_id: customerId,
        source_order_id: null,
        assigned_sale_user_id: assignedSaleUserId,
        paid_box_quantity: null,
        reminder_days: reminderDays,
        due_date: dueDate,
        status: "PENDING",
        order_code: null,
        assigned_sale_name: users.get(String(assignedSaleUserId))?.full_name ?? "",
      };
      state.careReminders.push(row);
      return row;
    },
    async findActiveUserById(id) {
      const u = users.get(String(id));
      return u && u.is_active ? u : null;
    },
    async findAssignableCareOwnerById(id) {
      const u = users.get(String(id));
      if (!u || !u.is_active) return null;
      const ok = u.assignments.some(
        (a) => a.role_code === ROLES.ADMIN || a.role_code === ROLES.SALE_CSKH,
      );
      return ok ? { id: u.id, full_name: u.full_name, username: u.username } : null;
    },
    async listAssignableCareOwners() {
      return [...users.values()]
        .filter(
          (u) =>
            u.is_active &&
            u.assignments.some(
              (a) => a.role_code === ROLES.ADMIN || a.role_code === ROLES.SALE_CSKH,
            ),
        )
        .map((u) => ({ id: u.id, full_name: u.full_name, username: u.username }));
    },
    async findBranchById(id) {
      return branches.find((b) => b.id === Number(id)) ?? null;
    },
    async findFirstActiveBranch() {
      return branches.find((b) => b.status === "ACTIVE") ?? null;
    },
    async listActiveBranches() {
      return branches.filter((b) => b.status === "ACTIVE");
    },
    async findCustomersByPhones(phones) {
      return state.customers.filter((c) => !c.deleted_at && c.phone && phones.includes(c.phone));
    },
    async findActiveUsersByUsernames(usernames) {
      const lowered = usernames.map((u) => String(u).toLowerCase());
      return [...users.values()].filter((u) => lowered.includes(String(u.username).toLowerCase()));
    },
    async bulkInsertCustomers(rows) {
      const inserted = [];
      for (const data of rows) {
        if (state.customers.some((c) => !c.deleted_at && c.phone === data.phone)) {
          throw Object.assign(new Error("duplicate phone"), {
            code: "23505",
            constraint: "uq_customers_phone_active",
          });
        }
        const row = {
          id: nextId++,
          phone: data.phone,
          full_name: data.fullName,
          default_address: data.defaultAddress ?? null,
          primary_branch_id: data.primaryBranchId ?? null,
          care_owner_user_id: data.careOwnerUserId,
          source_channel: data.sourceChannel ?? null,
          tags: data.tags ?? [],
          note: data.note ?? null,
          has_prior_delivery_history: Boolean(data.hasPriorDeliveryHistory),
          is_anonymized: false,
          anonymized_at: null,
          anonymized_reason: null,
          care_status: "ACTIVE",
          care_pause_reason: null,
          care_paused_at: null,
          has_active_monthly_plan: false,
          loyalty_stamp_count: Number(data.loyaltyStampCount ?? data.openingStamps ?? 0),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          deleted_at: null,
        };
        state.customers.push(row);
        inserted.push(row);
      }
      return inserted;
    },
    async bulkFillEmptyCustomers(rows) {
      const updated = [];
      for (const r of rows) {
        const c = state.customers.find((x) => Number(x.id) === Number(r.id) && !x.deleted_at && !x.is_anonymized);
        if (!c) continue;
        if (r.defaultAddress && !String(c.default_address ?? "").trim()) c.default_address = r.defaultAddress;
        if (r.primaryBranchId && c.primary_branch_id == null) c.primary_branch_id = r.primaryBranchId;
        if (r.sourceChannel && !c.source_channel) c.source_channel = r.sourceChannel;
        if (r.tags?.length && (!c.tags || c.tags.length === 0)) c.tags = r.tags;
        if (r.note && !String(c.note ?? "").trim()) c.note = r.note;
        c.updated_at = new Date().toISOString();
        updated.push(c);
      }
      return updated;
    },
    async bulkInsertOpeningLoyaltyLedgers(rows) {
      const inserted = [];
      for (const r of rows) {
        const row = {
          id: nextId++,
          customer_id: r.customerId,
          order_id: null,
          branch_id: r.branchId,
          created_by_user_id: r.createdByUserId,
          event_type: "OPENING_BALANCE",
          delta_stamps: r.deltaStamps,
          note: r.note,
          created_at: new Date().toISOString(),
        };
        state.loyaltyLedgers.push(row);
        inserted.push(row);
      }
      return inserted;
    },
    async anonymizeCustomerById(id, { reason }) {
      const c = state.customers.find((x) => Number(x.id) === Number(id) && !x.deleted_at && !x.is_anonymized);
      if (!c) return null;
      c.full_name = "Khách đã ẩn danh";
      c.phone = null;
      c.default_address = null;
      c.note = null;
      c.tags = [];
      c.is_anonymized = true;
      c.anonymized_at = new Date().toISOString();
      c.anonymized_reason = reason;
      c.updated_at = new Date().toISOString();
      return c;
    },
    async cancelPendingRemindersByCustomerId(customerId) {
      let count = 0;
      for (const r of state.careReminders) {
        if (Number(r.customer_id) === Number(customerId) && r.status === "PENDING") {
          r.status = "CANCELLED";
          r.closed_at = new Date().toISOString();
          count++;
        }
      }
      return count;
    },
    async reassignPendingRemindersByCustomerId(customerId, nextOwnerUserId) {
      let count = 0;
      for (const r of state.careReminders) {
        if (
          Number(r.customer_id) === Number(customerId) &&
          r.status === "PENDING" &&
          !r.deleted_at
        ) {
          r.assigned_sale_user_id = Number(nextOwnerUserId);
          count++;
        }
      }
      return count;
    },
  };

  const orderRepository = {
    withTransaction: runTx,
    async findBranchById(id) {
      return branches.find((b) => b.id === Number(id)) ?? null;
    },
    async hasCompletedDeliveryOrder(customerId) {
      return state.orders.some(
        (o) => o.customer_id === Number(customerId) && o.status === "COMPLETED" && o.delivery_method === "INTERNAL_BIKE",
      );
    },
    async hasOpenLoyaltyOrder() {
      return false;
    },
    async hasSameDayWaitingPrepOrder() {
      return false;
    },
    async getAvailableStockByProducts(_branchId, productIds) {
      return new Map(productIds.map((id) => [String(id), 100]));
    },
    async generateOrderCode(branchCode, date) {
      const d = String(date).replace(/\D/g, "").slice(0, 8);
      return `ORD-${branchCode}-${d}-${String(nextId++).padStart(3, "0")}`;
    },
    async insertOrder(data) {
      const row = {
        id: nextId++,
        order_code: data.orderCode ?? `ORD-SG-20261222-${String(nextId).padStart(3, "0")}`,
        branch_id: data.branchId,
        customer_id: data.customerId,
        status: data.status,
        payment_status: data.paymentStatus,
        is_first_order_freeship: data.isFirstOrderFreeship,
        shipping_fee_customer_vnd: data.shippingFeeCustomerVnd,
        total_payable_vnd: data.totalPayableVnd,
        delivery_method: data.deliveryMethod,
        created_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.orders.push(row);
      return row;
    },
    async insertOrderItems(orderId, items) {
      return items.map((it) => {
        const row = { id: nextId++, order_id: orderId, ...it };
        state.orderItems.push(row);
        return row;
      });
    },
    async insertOrderStatusHistory() {
      return { id: nextId++ };
    },
  };

  const productRepository = {
    async listProductOptions() {
      return [
        {
          id: 1,
          name: "Sữa chua nếp cẩm",
          shelf_life_days: 9,
          unit_sale_price_vnd: 9000,
          is_loyalty_eligible: true,
          status: "ACTIVE",
          combos: [],
        },
      ];
    },
    async findProductsAndCombosByIds({ productIds = [] } = {}) {
      const productsById = new Map();
      for (const id of productIds) {
        if (Number(id) === 1) {
          productsById.set("1", {
            id: 1,
            name: "Sữa chua nếp cẩm",
            unit_sale_price_vnd: 9000,
            is_loyalty_eligible: true,
            status: "ACTIVE",
          });
        }
      }
      return { productsById, combosById: new Map() };
    },
  };

  const careReminderRepository = {
    async listCareReminders({ filters }) {
      let rows = state.careReminders.filter((r) => r.status === "PENDING");
      if (filters.assignedSaleUserId != null) {
        rows = rows.filter((r) => Number(r.assigned_sale_user_id) === Number(filters.assignedSaleUserId));
      }
      return { items: rows, total: rows.length };
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
    customerRepository,
    orderRepository,
    careReminderRepository,
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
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

  return { app, state, loginAs };
}

describe("UC-35 /api/customers — Quản lý hồ sơ & danh sách khách hàng", () => {
  it("TC-134: danh sách phân trang 4 chỉ số động từ đơn COMPLETED & bảo toàn tra cứu UC-09 (tối đa 5, q≥3)", async () => {
    const { app, loginAs } = await buildCustomersHarness();
    const saleX = await loginAs("sale.x@local");

    const dir = await request(app)
      .get("/api/customers/directory?page=1&limit=20")
      .set("Cookie", saleX);
    expect(dir.status).toBe(200);
    expect(dir.body.meta).toEqual({ page: 1, limit: 20, total: 3, total_pages: 1 });
    const a = dir.body.data.find((c) => c.phone === "0908111222");
    expect(a.total_completed_orders).toBe(2);
    expect(a.total_boxes_purchased).toBe(15);
    expect(a.total_spent_vnd).toBe(135000);
    expect(a.last_order_at).toBe("2026-12-20T11:00:00+07:00");
    const b = dir.body.data.find((c) => c.phone === "0908222333");
    expect(b.total_completed_orders).toBe(0);
    expect(b.total_boxes_purchased).toBe(0);
    expect(b.total_spent_vnd).toBe(0);
    expect(b.last_order_at).toBeNull();

    // Bảo toàn ngoại lệ NĐ 13/2023 của UC-09
    const tooShort = await request(app).get("/api/customers?q=09").set("Cookie", saleX);
    expect(tooShort.status).toBe(400);
    expect(tooShort.body.code).toBe("VAL-006");

    const search = await request(app).get("/api/customers?q=090").set("Cookie", saleX);
    expect(search.status).toBe(200);
    expect(search.body.data.length).toBeLessThanOrEqual(5);
    expect(search.body).not.toHaveProperty("meta");
    expect(search.body.data[0]).toHaveProperty("note");
  });

  it("TC-135: Sale & CSKH tạo khách mặc định chi nhánh SG, gán người phụ trách chính mình, ghi audit", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const saleX = await loginAs("sale.x@local");

    const res = await request(app)
      .post("/api/customers")
      .set("Cookie", saleX)
      .send({
        phone: "0908999888",
        full_name: "Chị Lan",
        source_channel: "ZALO",
        tags: ["Khách VIP", "Thích ít ngọt"],
        note: "Gọi trước 15p",
      });
    expect(res.status).toBe(201);
    expect(res.body.customer.primary_branch_id).toBe(1);
    expect(res.body.customer.care_owner_user_id).toBe(2);
    expect(res.body.customer.loyalty_stamp_count).toBe(0);
    expect(res.body.customer.care_status).toBe("ACTIVE");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_CREATED)).toBe(true);
  });

  it("TC-136: chặn trùng SĐT 409 BIZ-018 và gửi đúp song song trả 1×201 + 1×409 BIZ-018", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");

    const [r1, r2] = await Promise.all([
      request(app)
        .post("/api/customers")
        .set("Cookie", admin)
        .send({ phone: "0908777666", full_name: "Khách Đúp 1" }),
      request(app)
        .post("/api/customers")
        .set("Cookie", admin)
        .send({ phone: "0908777666", full_name: "Khách Đúp 2" }),
    ]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const conflict = r1.status === 409 ? r1 : r2;
    expect(conflict.body.code).toBe("BIZ-018");
    expect(state.customers.filter((c) => c.phone === "0908777666")).toHaveLength(1);

    const again = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908777666", full_name: "Khách Trùng" });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("BIZ-018");
  });

  it("TC-137: has_prior_delivery_history = true không gắn Freeship đơn đầu; false vẫn được Freeship", async () => {
    const { app, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");

    const cPrior = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908111001", full_name: "Khách Cũ", has_prior_delivery_history: true });
    expect(cPrior.status).toBe(201);

    const cNew = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908111002", full_name: "Khách Mới", has_prior_delivery_history: false });
    expect(cNew.status).toBe(201);

    const futureIso = new Date(Date.now() + 86400000).toISOString();
    const orderPrior = await request(app)
      .post("/api/orders")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        customer_phone: "0908111001",
        customer_name: "Khách Cũ",
        delivery_method: "INTERNAL_BIKE",
        delivery_address: "10 Lê Lợi, Q1",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(orderPrior.status).toBe(201);
    expect(orderPrior.body.is_first_order_freeship).toBe(false);

    const orderNew = await request(app)
      .post("/api/orders")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        customer_phone: "0908111002",
        customer_name: "Khách Mới",
        delivery_method: "INTERNAL_BIKE",
        delivery_address: "12 Lê Lợi, Q1",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(orderNew.status).toBe(201);
    expect(orderNew.body.is_first_order_freeship).toBe(true);
    expect(orderNew.body.shipping_fee_customer_vnd).toBe(0);
  });

  it("TC-138: Admin khởi tạo thẻ tích điểm 3 ghi OPENING_BALANCE + audit; Sale gửi thì 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");
    const saleX = await loginAs("sale.x@local");

    const ok = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({
        phone: "0908222001",
        full_name: "Khách Tích Lũy",
        opening_loyalty_stamps: 3,
        opening_loyalty_reason: "Khách cũ Zalo đã mua 3 lần",
      });
    expect(ok.status).toBe(201);
    expect(ok.body.customer.loyalty_stamp_count).toBe(3);
    expect(state.loyaltyLedgers).toHaveLength(1);
    expect(state.loyaltyLedgers[0]).toMatchObject({
      order_id: null,
      event_type: "OPENING_BALANCE",
      delta_stamps: 3,
      note: "Khách cũ Zalo đã mua 3 lần",
    });
    expect(state.audits.map((a) => a.actionType)).toEqual(
      expect.arrayContaining([AUDIT_ACTIONS.CUSTOMER_CREATED, AUDIT_ACTIONS.LOYALTY_OPENING_BALANCE]),
    );

    const denied = await request(app)
      .post("/api/customers")
      .set("Cookie", saleX)
      .send({ phone: "0908222002", full_name: "Sale Cố Gửi", opening_loyalty_stamps: 2 });
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("AUTH-002");
    expect(state.customers.some((c) => c.phone === "0908222002")).toBe(false);
    expect(state.loyaltyLedgers).toHaveLength(1);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
  });

  it("TC-139: initial_care_due_date tạo nhắc gọi đầu tiên (source_order_id = null) hiển thị trên SCR-15", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");
    const saleX = await loginAs("sale.x@local");

    const res = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({
        phone: "0908333001",
        full_name: "Khách Hẹn Gọi",
        primary_branch_id: 1,
        care_owner_user_id: 2,
        initial_care_due_date: "2099-12-25",
      });
    expect(res.status).toBe(201);
    expect(res.body.initial_reminder).toMatchObject({
      source_order_id: null,
      paid_box_quantity: null,
      due_date: "2099-12-25",
      status: "PENDING",
      assigned_sale_user_id: 2,
    });
    expect(state.careReminders).toHaveLength(1);

    const list = await request(app)
      .get("/api/care-reminders?due_scope=all")
      .set("Cookie", saleX);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].order_code).toBeNull();
  });

  it("TC-140: Hồ sơ 360° 3 tab đầy đủ; Sale phụ trách sửa được; Sale không phụ trách/khác chi nhánh bị 403 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const saleX = await loginAs("sale.x@local");
    const saleY = await loginAs("sale.y@local");
    const saleBl = await loginAs("sale.bl@local");

    // Khách F (id 12) thuộc Sale X
    const detail = await request(app).get("/api/customers/12").set("Cookie", saleX);
    expect(detail.status).toBe(200);
    expect(detail.body.customer.full_name).toBe("Khách F");
    expect(detail.body).toHaveProperty("recent_orders");
    expect(detail.body).toHaveProperty("loyalty_ledgers");
    expect(detail.body).toHaveProperty("recent_care_logs");

    const patchOk = await request(app)
      .patch("/api/customers/12")
      .set("Cookie", saleX)
      .send({ note: "Gọi trước 20 phút" });
    expect(patchOk.status).toBe(200);
    expect(patchOk.body.customer.note).toBe("Gọi trước 20 phút");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_UPDATED)).toBe(true);

    // Sale Y cùng chi nhánh nhưng không phụ trách → xem được nhưng PATCH 403 + AUTH_DENIED
    const viewByY = await request(app).get("/api/customers/12").set("Cookie", saleY);
    expect(viewByY.status).toBe(200);
    const patchByY = await request(app)
      .patch("/api/customers/12")
      .set("Cookie", saleY)
      .send({ note: "Sửa trái quyền" });
    expect(patchByY.status).toBe(403);
    expect(patchByY.body.code).toBe("AUTH-002");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);

    // Sale BL khác chi nhánh → 403
    const viewByBl = await request(app).get("/api/customers/12").set("Cookie", saleBl);
    expect(viewByBl.status).toBe(403);
    expect(viewByBl.body.code).toBe("AUTH-002");
  });

  it("4 hướng tiêu cực: thiếu trường/sai SĐT/6 nhãn/biên note 500 vs 501/opening ngoài 0..4, 401 & 403 3 vai trò", async () => {
    const { app, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");

    // 1. Bỏ trống phone/full_name → 400 VAL-001
    const missing = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "", full_name: "" });
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe("VAL-001");

    // 2. Sai SĐT → 400 VAL-002
    const badPhone = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0912345", full_name: "Khách Lỗi" });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.code).toBe("VAL-002");

    // 3. 6 nhãn → 400 VAL-001
    const tooManyTags = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({
        phone: "0908555001",
        full_name: "Khách 6 Nhãn",
        tags: ["A", "B", "C", "D", "E", "F"],
      });
    expect(tooManyTags.status).toBe(400);
    expect(tooManyTags.body.code).toBe("VAL-001");

    // 4. Biên note 500 ký tự đạt, 501 ký tự bị chặn
    const note500 = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908555002", full_name: "Khách Note 500", note: "a".repeat(500) });
    expect(note500.status).toBe(201);

    const note501 = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908555003", full_name: "Khách Note 501", note: "a".repeat(501) });
    expect(note501.status).toBe(400);
    expect(note501.body.code).toBe("VAL-001");

    // 5. opening_loyalty_stamps ngoài 0..4
    const outOfRange = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({
        phone: "0908555004",
        full_name: "Khách Lỗi Tích",
        opening_loyalty_stamps: 5,
        opening_loyalty_reason: "test",
      });
    expect(outOfRange.status).toBe(400);
    expect(outOfRange.body.code).toBe("VAL-001");

    // 6. Chưa đăng nhập → 401 AUTH-001
    const unauth = await request(app).get("/api/customers/directory");
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe("AUTH-001");

    // 7. BRANCH_OPS / SHIPPER / ACCOUNTANT → 403 AUTH-002
    for (const username of ["bep.sg@local", "shipper.sg@local", "ketoan@local"]) {
      const cookie = await loginAs(username);
      const res = await request(app).get("/api/customers/directory").set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
  });
});

describe("Checklist UC-36 · Nhập CSV & Ẩn danh Cách A (Integration)", () => {
  it("GET /api/customers/import-template: ADMIN & SALE_CSKH nhận CSV UTF-8 BOM đủ 11 cột + 1 dòng ví dụ; 3 vai khác 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");
    const saleX = await loginAs("sale.x@local");

    const resAdmin = await request(app)
      .get("/api/customers/import-template")
      .set("Cookie", admin);
    expect(resAdmin.status).toBe(200);
    expect(resAdmin.headers["content-type"]).toContain("text/csv");
    expect(resAdmin.text.startsWith("\uFEFF")).toBe(true);
    const lines = resAdmin.text.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(
      "phone,full_name,default_address,primary_branch_id,care_owner_username,source_channel,tags,note,has_prior_delivery_history,opening_loyalty_stamps,opening_loyalty_reason",
    );

    const resSale = await request(app)
      .get("/api/customers/import-template")
      .set("Cookie", saleX);
    expect(resSale.status).toBe(200);

    const unauth = await request(app).get("/api/customers/import-template");
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe("AUTH-001");

    for (const username of ["bep.sg@local", "shipper.sg@local", "ketoan@local"]) {
      const cookie = await loginAs(username);
      const res = await request(app).get("/api/customers/import-template").set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
  });

  it("TC-141: ADMIN import 3 dòng mới + 1 dòng trùng FILL_EMPTY → 3 khách mới, chỉ điền trường trống, không đè đơn/điểm tích, ghi CUSTOMER_IMPORTED", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");

    // Khách B (id 11) có default_address sẵn nhưng note = null, source_channel = FACEBOOK
    const rows = [
      { phone: "0909000101", full_name: "Khách Mới 1", source_channel: "ZALO" },
      { phone: "0909000102", full_name: "Khách Mới 2", source_channel: "FACEBOOK" },
      {
        phone: "0909000103",
        full_name: "Khách Mới 3",
        source_channel: "TIKTOK",
        opening_loyalty_stamps: 3,
        opening_loyalty_reason: "Khách cũ Zalo",
      },
      {
        phone: "0908222333",
        full_name: "Tên Không Được Đè",
        default_address: "Địa chỉ Không Được Đè",
        note: "Ghi chú bổ sung FILL_EMPTY",
      },
    ];

    const preview = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", admin)
      .send({ mode: "PREVIEW", duplicate_strategy: "FILL_EMPTY", rows });
    expect(preview.status).toBe(200);
    expect(preview.body.summary).toEqual({
      total: 4,
      valid: 4,
      created: 3,
      updated: 1,
      skipped: 0,
      failed: 0,
    });
    expect(state.customers).toHaveLength(3);

    const ordersBefore = state.orders.filter((o) => o.customer_id === 11).length;
    const commit = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", admin)
      .send({ mode: "COMMIT", duplicate_strategy: "FILL_EMPTY", rows });
    expect(commit.status).toBe(201);
    expect(commit.body.summary).toEqual({
      total: 4,
      valid: 4,
      created: 3,
      updated: 1,
      skipped: 0,
      failed: 0,
    });
    expect(state.customers).toHaveLength(6);

    const dup = state.customers.find((c) => c.phone === "0908222333");
    expect(dup.full_name).toBe("Khách B");
    expect(dup.default_address).toBe("2 Lê Lợi, Q1");
    expect(dup.note).toBe("Ghi chú bổ sung FILL_EMPTY");
    expect(dup.loyalty_stamp_count).toBe(0);
    const opened = state.customers.find((c) => c.phone === "0909000103");
    expect(opened.loyalty_stamp_count).toBe(3);
    expect(state.loyaltyLedgers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          customer_id: opened.id,
          event_type: "OPENING_BALANCE",
          delta_stamps: 3,
          note: "Khách cũ Zalo",
        }),
      ]),
    );
    expect(state.orders.filter((o) => o.customer_id === 11).length).toBe(ordersBefore);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_IMPORTED)).toBe(true);
  });

  it("TC-142: ADMIN ẩn danh khách có 2 đơn hoàn tất → đổi tên, xóa PII, đóng nhắc PENDING, ghi CUSTOMER_ANONYMIZED, giữ nguyên 2 đơn & doanh thu 135.000 đ", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");
    const saleX = await loginAs("sale.x@local");
    state.careReminders.push({
      id: 90,
      customer_id: 10,
      branch_id: 1,
      assigned_sale_user_id: 2,
      status: "PENDING",
      deleted_at: null,
    });

    // Thiếu reason → 422 BIZ-010
    const noReason = await request(app)
      .post("/api/customers/10/anonymize")
      .set("Cookie", admin)
      .send({ reason: "   " });
    expect(noReason.status).toBe(422);
    expect(noReason.body.code).toBe("BIZ-010");

    // Sale & CSKH gọi → 403 AUTH-002 + AUTH_DENIED
    const denied = await request(app)
      .post("/api/customers/10/anonymize")
      .set("Cookie", saleX)
      .send({ reason: "Khách yêu cầu" });
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("AUTH-002");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);

    const ok = await request(app)
      .post("/api/customers/10/anonymize")
      .set("Cookie", admin)
      .send({ reason: "Khách yêu cầu xóa dữ liệu theo NĐ 13/2023" });
    expect(ok.status).toBe(200);
    expect(ok.body.customer.full_name).toBe("Khách đã ẩn danh");
    expect(ok.body.customer.is_anonymized).toBe(true);
    expect(ok.body.customer.anonymized_at).toBeTruthy();
    expect(ok.body.cancelled_reminders_count).toBe(1);

    const row = state.customers.find((c) => c.id === 10);
    expect(row.phone).toBeNull();
    expect(row.default_address).toBeNull();
    expect(row.note).toBeNull();
    expect(row.tags).toEqual([]);
    expect(state.careReminders.find((r) => r.id === 90).status).toBe("CANCELLED");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_ANONYMIZED)).toBe(true);

    // 2 đơn COMPLETED cũ & doanh thu vẫn giữ nguyên 135.000 đ
    const completedOrders = state.orders.filter(
      (o) => o.customer_id === 10 && o.status === "COMPLETED" && !o.deleted_at,
    );
    expect(completedOrders).toHaveLength(2);
    const revenue = completedOrders.reduce((sum, o) => {
      const p = state.payments.find((x) => x.order_id === o.id);
      return sum + (p?.amount_paid_vnd ?? o.total_payable_vnd);
    }, 0);
    expect(revenue).toBe(135000);

    // Gọi lại lần 2 → 409 BIZ-018
    const again = await request(app)
      .post("/api/customers/10/anonymize")
      .set("Cookie", admin)
      .send({ reason: "Lần 2" });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("BIZ-018");
  });

  it("4 hướng tiêu cực UC-36: thiếu trường, sai kiểu/vượt biên, gửi đúp song song Promise.all, 401 & 403 3 vai trò", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");
    const saleX = await loginAs("sale.x@local");

    // (1) Bỏ trống trường bắt buộc
    const missingRows = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", admin)
      .send({ mode: "PREVIEW" });
    expect(missingRows.status).toBe(400);
    expect(missingRows.body.code).toBe("VAL-001");

    const emptyRows = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", admin)
      .send({ mode: "PREVIEW", rows: [] });
    expect(emptyRows.status).toBe(422);
    expect(emptyRows.body.code).toBe("BIZ-019");

    // (2) Sai kiểu / vượt biên
    const badId = await request(app)
      .post("/api/customers/abc/anonymize")
      .set("Cookie", admin)
      .send({ reason: "x" });
    expect(badId.status).toBe(400);
    expect(badId.body.code).toBe("VAL-001");

    const rows501 = Array.from({ length: 501 }, (_, i) => ({
      phone: `0908${String(100000 + i)}`,
      full_name: `K${i}`,
    }));
    const overLimit = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", admin)
      .send({ mode: "PREVIEW", rows: rows501 });
    expect(overLimit.status).toBe(422);
    expect(overLimit.body.code).toBe("BIZ-019");

    const reason501 = await request(app)
      .post("/api/customers/10/anonymize")
      .set("Cookie", admin)
      .send({ reason: "a".repeat(501) });
    expect(reason501.status).toBe(400);
    expect(reason501.body.code).toBe("VAL-001");

    const note501 = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", admin)
      .send({
        mode: "PREVIEW",
        rows: [{ phone: "0908555777", full_name: "Khách Note 501", note: "a".repeat(501) }],
      });
    expect(note501.status).toBe(200);
    expect(note501.body.results[0].status).toBe("FAILED");

    // (3a) Gửi đúp song song 2 request anonymize → 1×200 + 1×409 BIZ-018
    const [a1, a2] = await Promise.all([
      request(app).post("/api/customers/11/anonymize").set("Cookie", admin).send({ reason: "Đúp 1" }),
      request(app).post("/api/customers/11/anonymize").set("Cookie", admin).send({ reason: "Đúp 2" }),
    ]);
    expect([a1.status, a2.status].sort((x, y) => x - y)).toEqual([200, 409]);
    const conflictAnon = a1.status === 409 ? a1 : a2;
    expect(conflictAnon.body.code).toBe("BIZ-018");

    // (3b) Gửi đúp song song 2 request imports COMMIT cùng lô SĐT → không tạo trùng khách
    const dupBatch = [
      { phone: "0908777001", full_name: "Khách Import Đúp 1" },
      { phone: "0908777002", full_name: "Khách Import Đúp 2" },
    ];
    const [i1, i2] = await Promise.all([
      request(app)
        .post("/api/customers/imports")
        .set("Cookie", admin)
        .send({ mode: "COMMIT", rows: dupBatch }),
      request(app)
        .post("/api/customers/imports")
        .set("Cookie", admin)
        .send({ mode: "COMMIT", rows: dupBatch }),
    ]);
    const okCount = [i1.status, i2.status].filter((s) => s === 201).length;
    const second = i1.status === 201 ? i2 : i1;
    expect(okCount).toBe(1);
    expect([409, 422]).toContain(second.status);
    expect(["BIZ-018", "BIZ-019"]).toContain(second.body.code);
    expect(state.customers.filter((c) => c.phone === "0908777001")).toHaveLength(1);
    expect(state.customers.filter((c) => c.phone === "0908777002")).toHaveLength(1);

    // (4) Chưa đăng nhập 401 & SALE_CSKH gửi opening_loyalty_stamps 403 + AUTH_DENIED
    const unauthImports = await request(app)
      .post("/api/customers/imports")
      .send({ mode: "PREVIEW", rows: [] });
    expect(unauthImports.status).toBe(401);
    expect(unauthImports.body.code).toBe("AUTH-001");

    const saleForbidden = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", saleX)
      .send({
        mode: "PREVIEW",
        rows: [{ phone: "0908666001", full_name: "Khách Sale", opening_loyalty_stamps: 2, opening_loyalty_reason: "x" }],
      });
    expect(saleForbidden.status).toBe(403);
    expect(saleForbidden.body.code).toBe("AUTH-002");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);

    const salePriorCo = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", saleX)
      .send({
        mode: "PREVIEW",
        rows: [{ phone: "0908666002", full_name: "Khách Sale Cờ", has_prior_delivery_history: "có" }],
      });
    expect(salePriorCo.status).toBe(403);
    expect(salePriorCo.body.code).toBe("AUTH-002");

    const saleOtherOwner = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", saleX)
      .send({
        mode: "PREVIEW",
        rows: [{ phone: "0908666003", full_name: "Khách Sale Chủ Khác", care_owner_username: "sale.y@local" }],
      });
    expect(saleOtherOwner.status).toBe(403);
    expect(saleOtherOwner.body.code).toBe("AUTH-002");

    // Sale & CSKH FILL_EMPTY khách người khác (Khách B id 11 đã bị ẩn danh ở trên -> dùng Khách A id 10 hoặc khách mới)
    const saleFill = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", saleX)
      .send({
        mode: "PREVIEW",
        duplicate_strategy: "FILL_EMPTY",
        rows: [{ phone: "0908444555", full_name: "Khách F", note: "Không được sửa" }],
      });
    expect(saleFill.status).toBe(200);
    // Khách F id 12 có care_owner_user_id = 2 (Sale X) -> được phép; kiểm tra khách Sale Y (id 11 đã ẩn danh), dùng khách mới của Sale Y:
    state.customers.push({
      id: 999,
      phone: "0908111009",
      full_name: "Khách Của Sale Y",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 7,
      source_channel: null,
      tags: [],
      note: null,
      is_anonymized: false,
      deleted_at: null,
    });
    const saleOther = await request(app)
      .post("/api/customers/imports")
      .set("Cookie", saleX)
      .send({
        mode: "PREVIEW",
        duplicate_strategy: "FILL_EMPTY",
        rows: [{ phone: "0908111009", full_name: "Khách Của Sale Y", note: "Không được sửa" }],
      });
    expect(saleOther.status).toBe(200);
    expect(saleOther.body.results[0].status).toBe("FAILED");
    expect(saleOther.body.results[0].issues[0].issue).toBe("FORBIDDEN_UPDATE_SCOPE");

    for (const username of ["bep.sg@local", "shipper.sg@local", "ketoan@local"]) {
      const cookie = await loginAs(username);
      const r = await request(app)
        .post("/api/customers/imports")
        .set("Cookie", cookie)
        .send({ mode: "PREVIEW", rows: [{ phone: "0908999001", full_name: "X" }] });
      expect(r.status).toBe(403);
      expect(r.body.code).toBe("AUTH-002");
    }
  });
});

describe("Checklist UC-35 — Care Owners (Integration)", () => {
  it("GET /api/customers/care-owners: ADMIN nhận 200 danh sách ADMIN/SALE_CSKH đang hoạt động; chưa đăng nhập 401 AUTH-001; 4 vai khác 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");

    const resAdmin = await request(app).get("/api/customers/care-owners").set("Cookie", admin);
    expect(resAdmin.status).toBe(200);
    expect(Array.isArray(resAdmin.body.data)).toBe(true);
    const ids = resAdmin.body.data.map((u) => u.id);
    expect(ids).toEqual([1, 2, 7, 8]);
    expect(ids).not.toContain(3);
    expect(ids).not.toContain(4);
    expect(ids).not.toContain(5);
    expect(ids).not.toContain(9);
    for (const item of resAdmin.body.data) {
      expect(Object.keys(item).sort()).toEqual(["full_name", "id", "username"]);
    }

    const unauth = await request(app).get("/api/customers/care-owners");
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe("AUTH-001");

    for (const username of ["sale.x@local", "bep.sg@local", "shipper.sg@local", "ketoan@local"]) {
      const cookie = await loginAs(username);
      const res = await request(app).get("/api/customers/care-owners").set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBeGreaterThanOrEqual(4);
  });

  it("ADMIN gán care_owner_user_id khi tạo mới và đổi người phụ trách khi cập nhật thì chuyển lịch nhắc PENDING sang người mới và ghi CUSTOMER_OWNER_CHANGED", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");

    const created = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({
        phone: "0908777101",
        full_name: "Khách Gán Phụ Trách",
        primary_branch_id: 1,
        care_owner_user_id: 2,
      });
    expect(created.status).toBe(201);
    expect(created.body.customer.care_owner_user_id).toBe(2);

    state.careReminders.push({
      id: 501,
      branch_id: 1,
      customer_id: created.body.customer.id,
      assigned_sale_user_id: 2,
      status: "PENDING",
      deleted_at: null,
    });
    state.careReminders.push({
      id: 502,
      branch_id: 1,
      customer_id: created.body.customer.id,
      assigned_sale_user_id: 2,
      status: "DONE",
      deleted_at: null,
    });

    const patched = await request(app)
      .patch(`/api/customers/${created.body.customer.id}`)
      .set("Cookie", admin)
      .send({ care_owner_user_id: 7 });
    expect(patched.status).toBe(200);
    expect(patched.body.customer.care_owner_user_id).toBe(7);
    expect(state.careReminders.find((r) => r.id === 501).assigned_sale_user_id).toBe(7);
    expect(state.careReminders.find((r) => r.id === 502).assigned_sale_user_id).toBe(2);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_OWNER_CHANGED)).toBe(true);
  });

  it("Kiểm thử tiêu cực 4 hướng: bỏ trống/null/rỗng, sai kiểu-ID không tồn tại-nhân sự khóa, PATCH song song Promise.all, SALE_CSKH cố gán/chuyển phụ trách", async () => {
    const { app, state, loginAs } = await buildCustomersHarness();
    const admin = await loginAs("admin@local");
    const saleX = await loginAs("sale.x@local");

    // (1) Bỏ trống / null / chuỗi rỗng → mặc định gán ADMIN đang thao tác
    const postOmit = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908777201", full_name: "Khách Bỏ Trống", primary_branch_id: 1 });
    expect(postOmit.status).toBe(201);
    expect(postOmit.body.customer.care_owner_user_id).toBe(1);

    const postNull = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908777202", full_name: "Khách Null", primary_branch_id: 1, care_owner_user_id: null });
    expect(postNull.status).toBe(201);
    expect(postNull.body.customer.care_owner_user_id).toBe(1);

    const postEmpty = await request(app)
      .post("/api/customers")
      .set("Cookie", admin)
      .send({ phone: "0908777203", full_name: "Khách Rỗng", primary_branch_id: 1, care_owner_user_id: "" });
    expect(postEmpty.status).toBe(201);
    expect(postEmpty.body.customer.care_owner_user_id).toBe(1);

    const patchNull = await request(app)
      .patch("/api/customers/10")
      .set("Cookie", admin)
      .send({ care_owner_user_id: null });
    expect(patchNull.status).toBe(200);
    expect(patchNull.body.customer.care_owner_user_id).toBe(2);

    const patchEmpty = await request(app)
      .patch("/api/customers/10")
      .set("Cookie", admin)
      .send({ care_owner_user_id: "" });
    expect(patchEmpty.status).toBe(200);
    expect(patchEmpty.body.customer.care_owner_user_id).toBe(2);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_OWNER_CHANGED)).toBe(false);

    // (2) Sai kiểu "abc" → 400 VAL-001; ID không tồn tại 999999 → 404 APP-002; nhân sự khóa (id 9) → 404 APP-002
    const badType = await request(app)
      .patch("/api/customers/10")
      .set("Cookie", admin)
      .send({ care_owner_user_id: "abc" });
    expect(badType.status).toBe(400);
    expect(badType.body.code).toBe("VAL-001");

    const notFound = await request(app)
      .patch("/api/customers/10")
      .set("Cookie", admin)
      .send({ care_owner_user_id: 999999 });
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe("APP-002");

    const lockedUser = await request(app)
      .patch("/api/customers/10")
      .set("Cookie", admin)
      .send({ care_owner_user_id: 9 });
    expect(lockedUser.status).toBe(404);
    expect(lockedUser.body.code).toBe("APP-002");

    // Chặn gán ID của BRANCH_OPS (3), SHIPPER (4), ACCOUNTANT (5) → 404 APP-002
    state.careReminders.push({
      id: 602,
      branch_id: 1,
      customer_id: 10,
      assigned_sale_user_id: 2,
      status: "PENDING",
      deleted_at: null,
    });
    for (const invalidOwnerId of [3, 4, 5]) {
      const resPost = await request(app)
        .post("/api/customers")
        .set("Cookie", admin)
        .send({
          phone: `090877730${invalidOwnerId}`,
          full_name: "Khách Vai Không Hợp Lệ",
          primary_branch_id: 1,
          care_owner_user_id: invalidOwnerId,
        });
      expect(resPost.status).toBe(404);
      expect(resPost.body.code).toBe("APP-002");

      const resPatch = await request(app)
        .patch("/api/customers/10")
        .set("Cookie", admin)
        .send({ care_owner_user_id: invalidOwnerId });
      expect(resPatch.status).toBe(404);
      expect(resPatch.body.code).toBe("APP-002");
    }
    expect(state.customers.find((c) => c.id === 10).care_owner_user_id).toBe(2);
    expect(state.careReminders.find((r) => r.id === 602).assigned_sale_user_id).toBe(2);

    // (3) Gửi đúp song song Promise.all 2 PATCH đổi người phụ trách
    state.careReminders.push({
      id: 601,
      branch_id: 1,
      customer_id: 10,
      assigned_sale_user_id: 1,
      status: "PENDING",
      deleted_at: null,
    });
    const [r1, r2] = await Promise.all([
      request(app).patch("/api/customers/10").set("Cookie", admin).send({ care_owner_user_id: 7 }),
      request(app).patch("/api/customers/10").set("Cookie", admin).send({ care_owner_user_id: 2 }),
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    const finalCustomer = state.customers.find((c) => c.id === 10);
    const finalReminder = state.careReminders.find((r) => r.id === 601);
    expect(finalCustomer.care_owner_user_id).toBe(finalReminder.assigned_sale_user_id);
    expect([2, 7]).toContain(finalCustomer.care_owner_user_id);

    // (4) SALE_CSKH cố truyền care_owner_user_id vào POST/PATCH → 403 AUTH-002 + AUTH_DENIED
    const deniedBefore = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length;
    const salePost = await request(app)
      .post("/api/customers")
      .set("Cookie", saleX)
      .send({ phone: "0908777204", full_name: "Khách Sale Gán", primary_branch_id: 1, care_owner_user_id: 7 });
    expect(salePost.status).toBe(403);
    expect(salePost.body.code).toBe("AUTH-002");

    const salePatch = await request(app)
      .patch("/api/customers/10")
      .set("Cookie", saleX)
      .send({ care_owner_user_id: 7 });
    expect(salePatch.status).toBe(403);
    expect(salePatch.body.code).toBe("AUTH-002");

    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBeGreaterThan(deniedBefore);
  });
});
