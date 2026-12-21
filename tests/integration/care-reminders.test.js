import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-care-reminders-".padEnd(36, "0");

/**
 * Dựng môi trường in-memory cho UC-25 (Nhắc gọi khách hàng mua lại).
 * Transaction được xếp hàng tuần tự (`runSerializedTx`) kèm rollback snapshot để mô phỏng
 * đúng `SELECT ... FOR UPDATE` và tính nguyên tử trên PostgreSQL.
 */
async function buildCareRemindersHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);
  const nowIso = "2026-12-01T10:00:00+07:00";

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
  ]);
  for (const user of users.values()) {
    Object.assign(user, {
      password_hash: passwordHash,
      is_active: true,
      failed_login_attempts: 0,
      locked_until_at: null,
    });
  }

  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 1000;

  const customers = [
    {
      id: 10,
      phone: "0901111111",
      full_name: "Khách A",
      default_address: "1 Lê Lợi, Q1",
      care_owner_user_id: 2,
      loyalty_stamp_count: 0,
      care_status: "ACTIVE",
      has_active_monthly_plan: false,
      deleted_at: null,
    },
    {
      id: 11,
      phone: "0902222222",
      full_name: "Khách B",
      default_address: "2 Lê Lợi, Q1",
      care_owner_user_id: 2,
      loyalty_stamp_count: 0,
      care_status: "ACTIVE",
      has_active_monthly_plan: false,
      deleted_at: null,
    },
    {
      id: 12,
      phone: "0903333333",
      full_name: "Khách C",
      default_address: "3 Lê Lợi, Q1",
      care_owner_user_id: 2,
      loyalty_stamp_count: 0,
      care_status: "ACTIVE",
      has_active_monthly_plan: false,
      deleted_at: null,
    },
    {
      id: 13,
      phone: "0904444444",
      full_name: "Khách Gói Tháng",
      default_address: "4 Lê Lợi, Q1",
      care_owner_user_id: 2,
      loyalty_stamp_count: 0,
      care_status: "ACTIVE",
      has_active_monthly_plan: true,
      deleted_at: null,
    },
    {
      id: 14,
      phone: "0905555555",
      full_name: "Khách Tạm Dừng",
      default_address: "5 Lê Lợi, Q1",
      care_owner_user_id: 2,
      loyalty_stamp_count: 0,
      care_status: "PAUSED",
      has_active_monthly_plan: false,
      deleted_at: null,
    },
    {
      id: 15,
      phone: "0907777777",
      full_name: "Khách Của Y",
      default_address: "7 Lê Lợi, Q1",
      care_owner_user_id: 7,
      loyalty_stamp_count: 0,
      care_status: "ACTIVE",
      has_active_monthly_plan: false,
      deleted_at: null,
    },
  ];

  function makeOrder(id, customer, overrides = {}) {
    return {
      id,
      order_code: `ORD-SG-20261201-${String(id).padStart(3, "0")}`,
      branch_id: 1,
      branch_code: "SG",
      customer_id: customer?.id ?? null,
      created_by_user_id: 2,
      assigned_picker_user_id: 3,
      assigned_shipper_user_id: 4,
      customer_name_snapshot: customer?.full_name ?? "Khách vãng lai",
      customer_phone_snapshot: customer?.phone ?? null,
      delivery_address_snapshot: customer?.default_address ?? null,
      delivery_scheduled_at: nowIso,
      delivery_method: "INTERNAL_BIKE",
      status: "DELIVERING",
      payment_status: "UNPAID",
      is_first_order_freeship: false,
      is_freeship_overridden: false,
      freeship_override_reason: null,
      shipping_fee_customer_vnd: 0,
      shipping_fee_shop_vnd: 0,
      subtotal_vnd: 90000,
      total_payable_vnd: 90000,
      note: null,
      cancel_reason: null,
      created_at: nowIso,
      updated_at: nowIso,
      ...overrides,
    };
  }

  function makeItem(id, orderId, paidQuantity, bonusQuantity = 0) {
    return {
      id,
      order_id: orderId,
      product_id: 1,
      product_combo_id: null,
      product_name_snapshot: "Sữa chua nếp cẩm",
      paid_quantity: paidQuantity,
      bonus_quantity: bonusQuantity,
      loyalty_bonus_quantity: 0,
      total_quantity: paidQuantity + bonusQuantity,
      unit_sale_price_vnd: 9000,
      unit_ref_cost_vnd: 4500,
      line_total_vnd: paidQuantity * 9000,
      is_loyalty_eligible: true,
      deleted_at: null,
    };
  }

  const state = {
    nextPaidAt: "2026-12-01T10:00:00+07:00",
    failInsertReminder: false,
    orders: [
      makeOrder(101, customers[0]), // Khách A combo 10
      makeOrder(102, customers[1]), // Khách B combo 20
      makeOrder(103, customers[2]), // Khách C 2 hộp
      makeOrder(104, customers[0]), // Khách A đơn mới combo 10 (TC-104)
      makeOrder(105, customers[3]), // Khách gói tháng
      makeOrder(106, customers[4]), // Khách tạm dừng nhắc
      makeOrder(107, customers[5]), // Khách của Sale Y
      makeOrder(108, customers[0]), // Khách A đơn dùng cho Promise.all gửi đúp
      makeOrder(109, customers[1]), // Khách B đơn dùng cho kiểm tra rollback
    ],
    orderItems: [
      makeItem(1011, 101, 10, 1),
      makeItem(1021, 102, 20, 3),
      makeItem(1031, 103, 2, 0),
      makeItem(1041, 104, 10, 1),
      makeItem(1051, 105, 10, 1),
      makeItem(1061, 106, 10, 1),
      makeItem(1071, 107, 10, 1),
      makeItem(1081, 108, 10, 1),
      makeItem(1091, 109, 10, 1),
    ],
    payments: [],
    careReminders: [],
    customerCareLogs: [],
    statusHistories: [],
    ledgers: [],
    audits: [],
    customers,
  };

  let txTail = Promise.resolve();
  function runSerializedTx(fn) {
    const next = txTail.then(async () => {
      const snapshot = structuredClone({
        orders: state.orders,
        payments: state.payments,
        careReminders: state.careReminders,
        customerCareLogs: state.customerCareLogs,
        statusHistories: state.statusHistories,
        ledgers: state.ledgers,
        customers: state.customers,
      });
      try {
        return await fn({ tx: true });
      } catch (err) {
        state.orders = snapshot.orders;
        state.payments = snapshot.payments;
        state.careReminders = snapshot.careReminders;
        state.customerCareLogs = snapshot.customerCareLogs;
        state.statusHistories = snapshot.statusHistories;
        state.ledgers = snapshot.ledgers;
        state.customers = snapshot.customers;
        throw err;
      }
    });
    txTail = next.catch(() => {});
    return next;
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
  };

  const branchRepository = {
    async listBranches({ isGlobal, allowedBranchIds }) {
      const rows = isGlobal
        ? branches
        : branches.filter((b) => allowedBranchIds.includes(String(b.id)));
      return { rows, total: rows.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextId++, ...entry, created_at: new Date().toISOString() });
    },
  };

  const customerRepository = {
    async searchCustomers() {
      return [];
    },
    async findByPhone(phone) {
      return state.customers.find((c) => c.phone === phone) ?? null;
    },
    async findByIdForUpdate(id) {
      return state.customers.find((c) => Number(c.id) === Number(id)) ?? null;
    },
    async createCustomer() {
      throw new Error("Không dùng trong test UC-25");
    },
    async updateLoyaltyStampCount(id, stampCount) {
      const c = state.customers.find((item) => Number(item.id) === Number(id));
      if (c) c.loyalty_stamp_count = stampCount;
    },
  };

  const findOrder = (id) => state.orders.find((o) => Number(o.id) === Number(id)) ?? null;

  const orderRepository = {
    withTransaction: runSerializedTx,
    async findOrderByIdForUpdate(id) {
      const order = findOrder(id);
      return order ? { ...order } : null;
    },
    async insertOrderStatusHistory(entry) {
      const saved = { id: nextId++, ...entry, changed_at: new Date().toISOString() };
      state.statusHistories.push(saved);
      return saved;
    },
  };

  const paymentRepository = {
    withTransaction: runSerializedTx,
    async findOrderByIdForUpdate(id) {
      const order = findOrder(id);
      return order ? { ...order } : null;
    },
    async findActivePaymentByOrderId(orderId) {
      return state.payments.find((p) => Number(p.order_id) === Number(orderId)) ?? null;
    },
    async findOrderItemsWithLoyaltyFlag(orderId) {
      return state.orderItems.filter(
        (i) => Number(i.order_id) === Number(orderId) && !i.deleted_at,
      );
    },
    async insertOrderPayment({ orderId, collectedByUserId, paymentMethod, amountPaidVnd, note = null }) {
      const row = {
        id: nextId++,
        order_id: Number(orderId),
        collected_by_user_id: collectedByUserId,
        payment_method: paymentMethod,
        amount_paid_vnd: amountPaidVnd,
        paid_at: state.nextPaidAt,
        note,
      };
      state.payments.push(row);
      return row;
    },
    async updateOrderPaidCompleted(orderId) {
      const order = findOrder(orderId);
      order.payment_status = "PAID";
      order.status = "COMPLETED";
      order.updated_at = new Date().toISOString();
      // Giống payment.repository.js thật: chỉ trả id, status, payment_status (không kèm customer_id/branch_id).
      return { id: order.id, status: order.status, payment_status: order.payment_status };
    },
    async insertOrderStatusHistory(entry) {
      const saved = { id: nextId++, ...entry, changed_at: new Date().toISOString() };
      state.statusHistories.push(saved);
      return saved;
    },
    async insertLoyaltyLedgersMulti(entries) {
      const saved = entries.map((e) => ({ id: nextId++, ...e }));
      state.ledgers.push(...saved);
      return saved;
    },
  };

  function decorateReminder(row) {
    const customer = state.customers.find((c) => Number(c.id) === Number(row.customer_id));
    const order = findOrder(row.source_order_id);
    const branch = branches.find((b) => Number(b.id) === Number(row.branch_id));
    const owner = users.get(String(row.assigned_sale_user_id));
    return {
      ...row,
      branch_code: branch?.code ?? null,
      branch_name: branch?.name ?? null,
      customer_name: customer?.full_name ?? "",
      customer_phone: customer?.phone ?? "",
      customer_care_status: customer?.care_status ?? "ACTIVE",
      customer_care_pause_reason: customer?.care_pause_reason ?? null,
      order_code: order?.order_code ?? "",
      assigned_sale_name: owner?.full_name ?? "",
    };
  }

  const careReminderRepository = {
    withTransaction: runSerializedTx,
    async lockCustomerCareState(customerId) {
      const c = state.customers.find((item) => Number(item.id) === Number(customerId) && !item.deleted_at);
      return c ? { ...c } : null;
    },
    async findActiveReminderBySourceOrderId(orderId) {
      return (
        state.careReminders.find(
          (r) => Number(r.source_order_id) === Number(orderId) && !r.deleted_at,
        ) ?? null
      );
    },
    async sumOrderPaidQuantity(orderId) {
      return state.orderItems
        .filter((i) => Number(i.order_id) === Number(orderId) && !i.deleted_at)
        .reduce((acc, item) => acc + Number(item.paid_quantity || 0), 0);
    },
    async closePendingRemindersForCustomer(customerId) {
      const closedIds = [];
      for (const r of state.careReminders) {
        if (Number(r.customer_id) === Number(customerId) && r.status === "PENDING" && !r.deleted_at) {
          r.status = "SUPERSEDED";
          r.closed_at = new Date().toISOString();
          closedIds.push(r.id);
        }
      }
      return closedIds;
    },
    async linkSupersededReminders(oldIds, newReminderId) {
      for (const r of state.careReminders) {
        if (oldIds.some((id) => Number(id) === Number(r.id))) {
          r.superseded_by_reminder_id = Number(newReminderId);
        }
      }
    },
    async insertCareReminder(data) {
      if (state.failInsertReminder) {
        throw new Error("Mô phỏng lỗi chèn care_reminders");
      }
      if (
        state.careReminders.some(
          (r) => Number(r.source_order_id) === Number(data.sourceOrderId) && !r.deleted_at,
        )
      ) {
        return null;
      }
      if (
        state.careReminders.some(
          (r) =>
            Number(r.customer_id) === Number(data.customerId) &&
            r.status === "PENDING" &&
            !r.deleted_at,
        )
      ) {
        const err = new Error("duplicate customer pending reminder");
        err.code = "23505";
        throw err;
      }
      const row = {
        id: nextId++,
        branch_id: data.branchId,
        customer_id: data.customerId,
        source_order_id: data.sourceOrderId,
        assigned_sale_user_id: data.assignedSaleUserId,
        paid_box_quantity: data.paidBoxQuantity,
        reminder_days: data.reminderDays,
        due_date: data.dueDate,
        status: "PENDING",
        superseded_by_reminder_id: null,
        closed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.careReminders.push(row);
      return decorateReminder(row);
    },
    async listCareReminders({ filters, pagination, sort }) {
      let rows = state.careReminders.filter((r) => !r.deleted_at);
      if (filters.branchId != null) {
        rows = rows.filter((r) => Number(r.branch_id) === Number(filters.branchId));
      } else if (!filters.isGlobal) {
        const allowed = (filters.branchIds ?? []).map(Number);
        rows = rows.filter((r) => allowed.includes(Number(r.branch_id)));
      }
      if (filters.assignedSaleUserId != null) {
        rows = rows.filter(
          (r) => Number(r.assigned_sale_user_id) === Number(filters.assignedSaleUserId),
        );
      }
      if (filters.statuses?.length) {
        rows = rows.filter((r) => filters.statuses.includes(r.status));
      }
      if (filters.dueScope === "today") {
        rows = rows.filter((r) => r.status === "PENDING" && r.due_date === filters.todayYmd);
      } else if (filters.dueScope === "overdue") {
        rows = rows.filter((r) => r.status === "PENDING" && r.due_date < filters.todayYmd);
      } else if (filters.dueScope === "upcoming") {
        rows = rows.filter((r) => r.status === "PENDING" && r.due_date > filters.todayYmd);
      } else {
        rows = rows.filter(
          (r) => r.due_date >= filters.fromYmd && r.due_date <= filters.toYmd,
        );
      }
      if (filters.q) {
        const needle = String(filters.q).toLowerCase();
        rows = rows.filter((r) => {
          const d = decorateReminder(r);
          return (
            d.customer_name.toLowerCase().includes(needle) ||
            d.customer_phone.toLowerCase().includes(needle) ||
            d.order_code.toLowerCase().includes(needle)
          );
        });
      }
      rows = [...rows].sort((a, b) => {
        const dir = sort?.sortDir === "DESC" ? -1 : 1;
        if (a.due_date === b.due_date) return a.id - b.id;
        return a.due_date > b.due_date ? dir : -dir;
      });
      const total = rows.length;
      const start = (pagination.page - 1) * pagination.limit;
      const pageRows = rows.slice(start, start + pagination.limit).map(decorateReminder);
      return { items: pageRows, total };
    },
    async findCareReminderById(id) {
      const row = state.careReminders.find((r) => Number(r.id) === Number(id) && !r.deleted_at);
      return row ? decorateReminder(row) : null;
    },
    async lockCareReminderById(id) {
      const row = state.careReminders.find((r) => Number(r.id) === Number(id) && !r.deleted_at);
      if (!row) return null;
      const c = state.customers.find((item) => Number(item.id) === Number(row.customer_id));
      return {
        ...row,
        customer_name: c?.full_name ?? "",
        customer_phone: c?.phone ?? "",
        default_address: c?.default_address ?? null,
        care_owner_user_id: c?.care_owner_user_id ?? row.assigned_sale_user_id,
        customer_care_status: c?.care_status ?? "ACTIVE",
        care_pause_reason: c?.care_pause_reason ?? null,
      };
    },
    async completeCareReminder(id) {
      const row = state.careReminders.find(
        (r) => Number(r.id) === Number(id) && r.status === "PENDING" && !r.deleted_at,
      );
      if (!row) return null;
      row.status = "COMPLETED";
      row.closed_at = new Date().toISOString();
      row.updated_at = row.closed_at;
      return row;
    },
    async insertFollowUpReminder(data) {
      if (
        state.careReminders.some(
          (r) =>
            Number(r.customer_id) === Number(data.customerId) &&
            r.status === "PENDING" &&
            !r.deleted_at,
        )
      ) {
        throw Object.assign(new Error("duplicate customer pending reminder"), { code: "23505" });
      }
      const row = {
        id: nextId++,
        branch_id: data.branchId,
        customer_id: data.customerId,
        source_order_id: data.sourceOrderId,
        assigned_sale_user_id: data.assignedSaleUserId,
        paid_box_quantity: data.paidBoxQuantity,
        reminder_days: data.reminderDays,
        due_date: data.dueDate,
        status: "PENDING",
        superseded_by_reminder_id: null,
        parent_reminder_id: data.parentReminderId,
        closed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.careReminders.push(row);
      return decorateReminder(row);
    },
    async pauseCustomerCare(customerId, reason) {
      const c = state.customers.find((item) => Number(item.id) === Number(customerId));
      if (!c) return null;
      c.care_status = "PAUSED";
      c.care_pause_reason = reason;
      c.care_paused_at = new Date().toISOString();
      return c;
    },
    async resumeCustomerCare(customerId) {
      const c = state.customers.find((item) => Number(item.id) === Number(customerId));
      if (!c) return null;
      c.care_status = "ACTIVE";
      c.care_pause_reason = null;
      c.care_paused_at = null;
      return c;
    },
    async insertCustomerCareLog(data) {
      if (
        data.careReminderId != null &&
        ["REORDERED", "STILL_HAS_STOCK", "TASTE_MISMATCH", "UNREACHABLE"].includes(data.outcomeCode) &&
        state.customerCareLogs.some(
          (l) => Number(l.care_reminder_id) === Number(data.careReminderId) && !l.deleted_at,
        )
      ) {
        return null;
      }
      const actor = users.get(String(data.actorUserId));
      const branch = branches.find((b) => Number(b.id) === Number(data.branchId));
      const row = {
        id: nextId++,
        branch_id: data.branchId ?? null,
        branch_name: branch?.name ?? null,
        customer_id: data.customerId,
        care_reminder_id: data.careReminderId ?? null,
        actor_user_id: data.actorUserId,
        actor_name: actor?.full_name ?? "",
        outcome_code: data.outcomeCode,
        taste_reason: data.tasteReason ?? null,
        next_follow_up_date: data.nextFollowUpDate ?? null,
        follow_up_reminder_id: data.followUpReminderId ?? null,
        note: data.note ?? null,
        contacted_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        deleted_at: null,
      };
      state.customerCareLogs.push(row);
      return row;
    },
    async listCustomerCareLogs({ customerId, page = 1, limit = 20 }) {
      const rows = state.customerCareLogs.filter(
        (l) => Number(l.customer_id) === Number(customerId) && !l.deleted_at,
      );
      const start = (page - 1) * limit;
      return { items: rows.slice(start, start + limit), total: rows.length };
    },
    async findCustomerCareProfile(customerId) {
      const c = state.customers.find((item) => Number(item.id) === Number(customerId) && !item.deleted_at);
      if (!c) return null;
      const owner = users.get(String(c.care_owner_user_id));
      const branchIds = new Set();
      for (const r of state.careReminders) {
        if (Number(r.customer_id) === Number(c.id) && !r.deleted_at) branchIds.add(Number(r.branch_id));
      }
      for (const o of state.orders) {
        if (Number(o.customer_id) === Number(c.id) && !o.deleted_at) branchIds.add(Number(o.branch_id));
      }
      const latestReminder = [...state.careReminders]
        .reverse()
        .find((r) => Number(r.customer_id) === Number(c.id) && !r.deleted_at);
      return {
        ...c,
        care_owner_name: owner?.full_name ?? null,
        branch_ids: [...branchIds],
        latest_branch_id: latestReminder?.branch_id ?? [...branchIds][0] ?? null,
      };
    },
    async findPendingReminderByCustomerId(customerId) {
      const row = state.careReminders.find(
        (r) => Number(r.customer_id) === Number(customerId) && r.status === "PENDING" && !r.deleted_at,
      );
      return row ? decorateReminder(row) : null;
    },
    async findRecentCompletedOrdersByCustomer(customerId) {
      return state.orders
        .filter((o) => Number(o.customer_id) === Number(customerId) && o.status === "COMPLETED")
        .map((o) => {
          const items = state.orderItems.filter((i) => Number(i.order_id) === Number(o.id));
          const payment = state.payments.find((p) => Number(p.order_id) === Number(o.id));
          return {
            id: o.id,
            order_code: o.order_code,
            status: o.status,
            paid_at: payment?.paid_at ?? null,
            paid_box_quantity: items.reduce((s, i) => s + Number(i.paid_quantity), 0),
            total_quantity: items.reduce((s, i) => s + Number(i.total_quantity), 0),
          };
        });
    },
  };

  const productRepository = {
    async listProductOptions() {
      return [];
    },
    async findProductsAndCombosByIds() {
      return { productsById: new Map(), combosById: new Map() };
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
    customerRepository,
    orderRepository,
    paymentRepository,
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

const PAY_URL = (id) => `/api/orders/${id}/payments`;

describe("UC-25 /api/care-reminders — integration & hồi quy", () => {
  it("TC-101: đơn combo 10 hộp hoàn tất 01/12 do Sale X phụ trách → tạo đúng 1 nhắc ngày 06/12 gán cho X", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");
    const saleX = await loginAs("sale.x@local");

    state.nextPaidAt = "2026-12-01T10:00:00+07:00";
    const pay = await request(app)
      .post(PAY_URL(101))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });
    expect(pay.status).toBe(201);

    expect(state.careReminders).toHaveLength(1);
    expect(state.careReminders[0]).toMatchObject({
      customer_id: 10,
      source_order_id: 101,
      assigned_sale_user_id: 2,
      paid_box_quantity: 10,
      reminder_days: 5,
      due_date: "2026-12-06",
      status: "PENDING",
    });

    const list = await request(app)
      .get("/api/care-reminders?due_scope=all&from=2026-11-21&to=2026-12-21")
      .set("Cookie", saleX);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].due_date).toBe("2026-12-06");
    expect(list.body.data[0].assigned_sale_name).toBe("Sale X");
  });

  it("TC-102: đơn combo 20 hộp hoàn tất 01/12 → nhắc ngày 08/12 (+7 ngày)", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");

    state.nextPaidAt = "2026-12-01T10:00:00+07:00";
    const pay = await request(app)
      .post(PAY_URL(102))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 180000 });
    expect(pay.status).toBe(201);
    expect(state.careReminders[0]).toMatchObject({
      customer_id: 11,
      paid_box_quantity: 20,
      reminder_days: 7,
      due_date: "2026-12-08",
    });
  });

  it("TC-103: đơn 2 hộp hoàn tất 01/12 → nhắc ngày 04/12 (+3 ngày)", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");

    state.nextPaidAt = "2026-12-01T10:00:00+07:00";
    const pay = await request(app)
      .post(PAY_URL(103))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 18000 });
    expect(pay.status).toBe(201);
    expect(state.careReminders[0]).toMatchObject({
      customer_id: 12,
      paid_box_quantity: 2,
      reminder_days: 3,
      due_date: "2026-12-04",
    });
  });

  it("TC-104: khách A đã có nhắc 06/12, hoàn tất đơn 10 hộp mới 03/12 → đóng nhắc cũ (SUPERSEDED), tạo nhắc 08/12", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");
    const saleX = await loginAs("sale.x@local");

    state.nextPaidAt = "2026-12-01T10:00:00+07:00";
    await request(app)
      .post(PAY_URL(101))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });

    state.nextPaidAt = "2026-12-03T10:00:00+07:00";
    await request(app)
      .post(PAY_URL(104))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });

    const oldRow = state.careReminders.find((r) => Number(r.source_order_id) === 101);
    const newRow = state.careReminders.find((r) => Number(r.source_order_id) === 104);
    expect(oldRow.status).toBe("SUPERSEDED");
    expect(oldRow.closed_at).toBeTruthy();
    expect(oldRow.superseded_by_reminder_id).toBe(newRow.id);
    expect(newRow).toMatchObject({
      due_date: "2026-12-08",
      status: "PENDING",
    });

    const list = await request(app)
      .get("/api/care-reminders?due_scope=all&from=2026-11-21&to=2026-12-21")
      .set("Cookie", saleX);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].due_date).toBe("2026-12-08");
  });

  it("TC-105: khách có gói tháng đang hoạt động hoặc Tạm dừng nhắc thì không tạo nhắc", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");

    state.nextPaidAt = "2026-12-01T10:00:00+07:00";
    await request(app)
      .post(PAY_URL(105))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });
    await request(app)
      .post(PAY_URL(106))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });

    expect(state.careReminders).toHaveLength(0);
  });

  it("TC-106: Sale Y xem nhắc của khách do Sale X phụ trách bị ẩn khỏi danh sách và gọi thẳng URL nhận 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");
    const saleY = await loginAs("sale.y@local");

    state.nextPaidAt = "2026-12-21T10:00:00+07:00";
    await request(app)
      .post(PAY_URL(101))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });
    const xReminder = state.careReminders[0];

    const listY = await request(app)
      .get("/api/care-reminders?due_scope=all&from=2026-11-21&to=2026-12-21")
      .set("Cookie", saleY);
    expect(listY.status).toBe(200);
    expect(listY.body.data.some((item) => item.customer_id === 10)).toBe(false);

    const direct = await request(app)
      .get(`/api/care-reminders/${xReminder.id}`)
      .set("Cookie", saleY);
    expect(direct.status).toBe(403);
    expect(direct.body.code).toBe("AUTH-002");
    expect(
      state.audits.some(
        (a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED && a.entityId === xReminder.id,
      ),
    ).toBe(true);
  });

  it("Hướng tiêu cực: 401 AUTH-001, 403 AUTH-002 cho vai trò khác, 400 VAL-001 và 422 VAL-005", async () => {
    const { app, loginAs } = await buildCareRemindersHarness();
    const bep = await loginAs("bep.sg@local");
    const shipper = await loginAs("shipper.sg@local");
    const kt = await loginAs("ketoan@local");
    const admin = await loginAs("admin@local");

    // 401 chưa đăng nhập
    expect((await request(app).get("/api/care-reminders")).status).toBe(401);
    expect((await request(app).get("/api/care-reminders/1")).status).toBe(401);

    // 403 vai trò không được phép
    for (const cookie of [bep, shipper, kt]) {
      const r = await request(app).get("/api/care-reminders").set("Cookie", cookie);
      expect(r.status).toBe(403);
      expect(r.body.code).toBe("AUTH-002");
    }

    // 400 VAL-001 (limit > 100, sort lạ, sai kiểu branch_id, q > 500 ký tự)
    const overLimit = await request(app)
      .get("/api/care-reminders?limit=101")
      .set("Cookie", admin);
    expect(overLimit.status).toBe(400);
    expect(overLimit.body.code).toBe("VAL-001");

    const badSort = await request(app)
      .get("/api/care-reminders?sort=hacked_col:desc")
      .set("Cookie", admin);
    expect(badSort.status).toBe(400);
    expect(badSort.body.code).toBe("VAL-001");

    const badType = await request(app)
      .get("/api/care-reminders?branch_id=abc")
      .set("Cookie", admin);
    expect(badType.status).toBe(400);
    expect(badType.body.code).toBe("VAL-001");

    const q501 = await request(app)
      .get(`/api/care-reminders?q=${"a".repeat(501)}`)
      .set("Cookie", admin);
    expect(q501.status).toBe(400);
    expect(q501.body.code).toBe("VAL-001");

    const q500 = await request(app)
      .get(`/api/care-reminders?q=${"a".repeat(500)}`)
      .set("Cookie", admin);
    expect(q500.status).toBe(200);

    // 422 VAL-005 (from > to)
    const badRange = await request(app)
      .get("/api/care-reminders?from=2026-12-20&to=2026-12-10")
      .set("Cookie", admin);
    expect(badRange.status).toBe(422);
    expect(badRange.body.code).toBe("VAL-005");

    // 400 VAL-001 các trường hợp nhập sai kiểu / giá trị lạ
    const badId = await request(app)
      .get("/api/care-reminders/abc")
      .set("Cookie", admin);
    expect(badId.status).toBe(400);
    expect(badId.body.code).toBe("VAL-001");

    const badOwnerType = await request(app)
      .get("/api/care-reminders?assigned_sale_user_id=abc")
      .set("Cookie", admin);
    expect(badOwnerType.status).toBe(400);
    expect(badOwnerType.body.code).toBe("VAL-001");

    const badStatus = await request(app)
      .get("/api/care-reminders?status=INVALID")
      .set("Cookie", admin);
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.code).toBe("VAL-001");

    const badDate = await request(app)
      .get("/api/care-reminders?from=not-a-date")
      .set("Cookie", admin);
    expect(badDate.status).toBe(400);
    expect(badDate.body.code).toBe("VAL-001");

    const spanTooLong = await request(app)
      .get("/api/care-reminders?from=2025-01-01&to=2026-12-20")
      .set("Cookie", admin);
    expect(spanTooLong.status).toBe(422);
    expect(spanTooLong.body.code).toBe("VAL-005");

    // 404 APP-002 khi nhắc việc không tồn tại
    const notFound = await request(app)
      .get("/api/care-reminders/999999")
      .set("Cookie", admin);
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe("APP-002");
  });

  it("Gửi đúp song song Promise.all hoàn tất 1 đơn không sinh 2 nhắc trùng", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");

    state.nextPaidAt = "2026-12-01T10:00:00+07:00";
    const [r1, r2] = await Promise.all([
      request(app)
        .post(PAY_URL(108))
        .set("Cookie", shipper)
        .send({ payment_method: "CASH", amount_paid_vnd: 90000 }),
      request(app)
        .post(PAY_URL(108))
        .set("Cookie", shipper)
        .send({ payment_method: "CASH", amount_paid_vnd: 90000 }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    expect(state.careReminders.filter((r) => Number(r.source_order_id) === 108)).toHaveLength(1);
  });

  it("Rollback toàn bộ transaction hoàn tất đơn khi bước tạo nhắc lỗi", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const shipper = await loginAs("shipper.sg@local");

    state.failInsertReminder = true;
    const res = await request(app)
      .post(PAY_URL(109))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });
    expect(res.status).toBe(500);

    // Toàn bộ thay đổi của transaction trước bước nhắc phải được hoàn nguyên
    const order = state.orders.find((o) => Number(o.id) === 109);
    expect(order.status).toBe("DELIVERING");
    expect(order.payment_status).toBe("UNPAID");
    expect(state.payments.filter((p) => Number(p.order_id) === 109)).toHaveLength(0);
    expect(state.careReminders).toHaveLength(0);
  });

  it("Kết hợp due_scope chỉ PENDING với status không chứa PENDING → 400 VAL-001; due_scope=all vẫn nhận status khác", async () => {
    const { app, loginAs } = await buildCareRemindersHarness();
    const admin = await loginAs("admin@local");

    for (const qs of [
      "due_scope=today&status=COMPLETED",
      "due_scope=overdue&status=SUPERSEDED",
      "due_scope=upcoming&status=CANCELLED",
    ]) {
      const res = await request(app).get(`/api/care-reminders?${qs}`).set("Cookie", admin);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VAL-001");
    }

    const okAll = await request(app)
      .get("/api/care-reminders?due_scope=all&status=SUPERSEDED")
      .set("Cookie", admin);
    expect(okAll.status).toBe(200);
  });
});


describe("UC-26 /api/care-reminders/:id/outcomes & /api/customers/:id/* — integration & ngoại lệ", () => {
  async function seedReminderForCustomer(app, state, loginAs, { customerIndex = 0, orderId = 101, dueDate = "2026-12-21" } = {}) {
    const admin = await loginAs("admin@local");
    const saleX = await loginAs("sale.x@local");
    const customer = state.customers[customerIndex];
    const order = state.orders.find((o) => Number(o.id) === Number(orderId));
    const nextReminderId =
      state.careReminders.length > 0
        ? Math.max(...state.careReminders.map((r) => Number(r.id))) + 1
        : 9001;
    const saved = {
      id: nextReminderId,
      branch_id: 1,
      customer_id: customer.id,
      source_order_id: order.id,
      assigned_sale_user_id: 2,
      paid_box_quantity: 10,
      reminder_days: 5,
      due_date: dueDate,
      status: "PENDING",
      superseded_by_reminder_id: null,
      parent_reminder_id: null,
      closed_at: null,
      created_at: "2026-12-21T01:00:00.000Z",
      updated_at: "2026-12-21T01:00:00.000Z",
      deleted_at: null,
    };
    state.careReminders.push(saved);
    return { admin, saleX, customer, reminder: saved };
  }

  it("TC-107: REORDERED đóng nhắc COMPLETED, lưu lịch sử và trả create_order_prefill", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { saleX, customer, reminder } = await seedReminderForCustomer(app, state, loginAs);

    const res = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "REORDERED", note: "Khách đặt lại 10 hộp" });

    expect(res.status).toBe(201);
    expect(res.body.reminder.status).toBe("COMPLETED");
    expect(res.body.create_order_prefill).toMatchObject({
      customer_id: customer.id,
      customer_phone: customer.phone,
      customer_name: customer.full_name,
    });
    expect(state.customerCareLogs).toHaveLength(1);
    expect(state.customerCareLogs[0].outcome_code).toBe("REORDERED");
  });

  it("TC-108: GET /api/customers/:id/care-history trả đủ lịch sử chăm sóc và đúng phân trang meta", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { saleX, customer, reminder } = await seedReminderForCustomer(app, state, loginAs);

    const validFuture = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "STILL_HAS_STOCK", next_follow_up_date: validFuture, note: "Còn 3 hộp" });

    const history = await request(app)
      .get(`/api/customers/${customer.id}/care-history`)
      .set("Cookie", saleX);
    expect(history.status).toBe(200);
    expect(history.body.customer.id).toBe(customer.id);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0]).toMatchObject({
      outcome_code: "STILL_HAS_STOCK",
      actor_name: "Sale X",
      note: "Còn 3 hộp",
    });
    expect(history.body.meta).toMatchObject({ page: 1, limit: 20, total: 1, total_pages: 1 });
  });

  it("TC-109: STILL_HAS_STOCK tạo nhắc nối tiếp đúng ngày hẹn lại và giữ assigned_sale_user_id", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { saleX, reminder } = await seedReminderForCustomer(app, state, loginAs);
    const futureDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

    const res = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "STILL_HAS_STOCK", next_follow_up_date: futureDate });

    expect(res.status).toBe(201);
    expect(res.body.reminder.status).toBe("COMPLETED");
    expect(res.body.follow_up_reminder).toMatchObject({
      status: "PENDING",
      due_date: futureDate,
      parent_reminder_id: reminder.id,
      assigned_sale_user_id: 2,
    });
  });

  it("TC-110/TC-112: bỏ trống ngày gọi lại, bỏ trống lý do khẩu vị, bỏ trống outcome_code bị chặn", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { saleX, reminder } = await seedReminderForCustomer(app, state, loginAs);

    const noDate = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "STILL_HAS_STOCK", next_follow_up_date: "" });
    expect(noDate.status).toBe(400);
    expect(noDate.body.code).toBe("VAL-001");
    expect(reminder.status).toBe("PENDING");

    const noReason = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "TASTE_MISMATCH", taste_reason: "  " });
    expect(noReason.status).toBe(422);
    expect(noReason.body.code).toBe("BIZ-010");
    expect(reminder.status).toBe("PENDING");

    const noOutcome = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({});
    expect(noOutcome.status).toBe(400);
    expect(noOutcome.body.code).toBe("VAL-001");

    const pastDate = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "STILL_HAS_STOCK", next_follow_up_date: "2020-01-01" });
    expect(pastDate.status).toBe(422);
    expect(pastDate.body.code).toBe("VAL-004");

    const badId = await request(app)
      .post("/api/care-reminders/abc/outcomes")
      .set("Cookie", saleX)
      .send({ outcome_code: "REORDERED" });
    expect(badId.status).toBe(400);
    expect(badId.body.code).toBe("VAL-001");
  });

  it("TC-111: TASTE_MISMATCH chuyển khách PAUSED, không tạo nhắc và chặn gọi tiếp (E4/E5)", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { saleX, customer, reminder } = await seedReminderForCustomer(app, state, loginAs);

    const res = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "TASTE_MISMATCH", taste_reason: "chua quá" });
    expect(res.status).toBe(201);
    expect(res.body.customer_care_status).toBe("PAUSED");
    expect(customer.care_status).toBe("PAUSED");
    expect(customer.care_pause_reason).toBe("chua quá");

    // E5: đã đóng nhắc → 409 BIZ-017
    const again = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "REORDERED" });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("BIZ-017");
  });

  it("E4 đồng thời: khách bị Tạm dừng nhắc trong lúc xử lý kết quả → 409 BIZ-017, không tạo nhắc nối tiếp", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { saleX, customer, reminder } = await seedReminderForCustomer(app, state, loginAs);
    const futureDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

    // Mô phỏng một giao dịch khác đã tạm dừng khách (vd. TASTE_MISMATCH song song)
    // ngay trước khi request này khóa tới dòng `customers`.
    customer.care_status = "PAUSED";
    customer.care_pause_reason = "chua quá";

    const res = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "STILL_HAS_STOCK", next_follow_up_date: futureDate });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("BIZ-017");
    // Nhắc gốc vẫn PENDING (rollback toàn bộ) và không sinh nhắc kế tiếp nào.
    expect(reminder.status).toBe("PENDING");
    expect(
      state.careReminders.filter((r) => Number(r.parent_reminder_id) === Number(reminder.id)),
    ).toHaveLength(0);
    expect(state.customerCareLogs).toHaveLength(0);
  });

  it("TC-113: vai trò không được phép và Sale không phụ trách/khác chi nhánh → 403 AUTH-002 + AUTH_DENIED; 401 khi chưa đăng nhập", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { admin, saleX, saleY, reminder, customer } = {
      ...(await seedReminderForCustomer(app, state, loginAs)),
      saleY: await loginAs("sale.y@local"),
    };
    const bep = await loginAs("bep.sg@local");
    const shipper = await loginAs("shipper.sg@local");
    const kt = await loginAs("ketoan@local");

    expect((await request(app).post(`/api/care-reminders/${reminder.id}/outcomes`).send({ outcome_code: "REORDERED" })).status).toBe(401);
    for (const cookie of [bep, shipper, kt, saleY]) {
      const r = await request(app)
        .post(`/api/care-reminders/${reminder.id}/outcomes`)
        .set("Cookie", cookie)
        .send({ outcome_code: "REORDERED" });
      expect(r.status).toBe(403);
      expect(r.body.code).toBe("AUTH-002");
    }

    // Sale Y không phụ trách khách → 403 trên cả 3 route /customers/:id/*
    for (const req of [
      request(app).get(`/api/customers/${customer.id}/care-history`).set("Cookie", saleY),
      request(app).post(`/api/customers/${customer.id}/care-notes`).set("Cookie", saleY).send({ note: "Hack" }),
      request(app).post(`/api/customers/${customer.id}/resume-care`).set("Cookie", saleY).send({}),
    ]) {
      const r = await req;
      expect(r.status).toBe(403);
      expect(r.body.code).toBe("AUTH-002");
    }
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBeGreaterThanOrEqual(4);
    expect(reminder.status).toBe("PENDING");
    expect(state.customerCareLogs).toHaveLength(0);

    // Nhắc khách PAUSED → add note & resume-care bởi Sale X thành công
    await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "TASTE_MISMATCH", taste_reason: "ngọt quá" });
    const noteRes = await request(app)
      .post(`/api/customers/${customer.id}/care-notes`)
      .set("Cookie", saleX)
      .send({ note: "Ghi chú bổ sung", care_reminder_id: reminder.id });
    expect(noteRes.status).toBe(201);
    const resumeRes = await request(app)
      .post(`/api/customers/${customer.id}/resume-care`)
      .set("Cookie", admin)
      .send({});
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.customer.care_status).toBe("ACTIVE");
  });

  it("TC-114 & gửi đúp song song: 1×201 + 1×409 BIZ-017, biên note 500/501, UNREACHABLE + E6 quá hạn", async () => {
    const { app, state, loginAs } = await buildCareRemindersHarness();
    const { saleX, reminder } = await seedReminderForCustomer(app, state, loginAs, { dueDate: "2020-01-01" });

    const overdueList = await request(app)
      .get("/api/care-reminders?due_scope=overdue")
      .set("Cookie", saleX);
    expect(overdueList.status).toBe(200);
    const overdueRow = overdueList.body.data.find((item) => Number(item.id) === reminder.id);
    expect(overdueRow.is_overdue).toBe(true);

    const note501 = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "REORDERED", note: "a".repeat(501) });
    expect(note501.status).toBe(400);
    expect(note501.body.code).toBe("VAL-001");

    const note500 = await request(app)
      .post(`/api/care-reminders/${reminder.id}/outcomes`)
      .set("Cookie", saleX)
      .send({ outcome_code: "REORDERED", note: "a".repeat(500) });
    expect(note500.status).toBe(201);

    // Promise.all gửi đúp trên 1 nhắc mới (khách B)
    const { reminder: reminder2 } = await seedReminderForCustomer(app, state, loginAs, {
      customerIndex: 1,
      orderId: 102,
    });
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/care-reminders/${reminder2.id}/outcomes`)
        .set("Cookie", saleX)
        .send({ outcome_code: "UNREACHABLE" }),
      request(app)
        .post(`/api/care-reminders/${reminder2.id}/outcomes`)
        .set("Cookie", saleX)
        .send({ outcome_code: "UNREACHABLE" }),
    ]);
    expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([201, 409]);
    const ok = r1.status === 201 ? r1 : r2;
    const fail = r1.status === 409 ? r1 : r2;
    expect(ok.body.follow_up_reminder.status).toBe("PENDING");
    expect(fail.body.code).toBe("BIZ-017");
  });
});
