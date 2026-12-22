import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createCustomerService } from "../../src/api/services/customer.service.js";

function makeUser(id, roleCode, scopeType = SCOPE_TYPES.BRANCH, branchId = 1) {
  return {
    id,
    full_name: `User ${id}`,
    assignments: [{ role_code: roleCode, scope_type: scopeType, branch_id: branchId }],
  };
}

function makeHarness(overrides = {}) {
  const state = {
    customers: [],
    ledgers: [],
    reminders: [],
    audits: [],
    nextId: 100,
  };
  const customerRepository = {
    withTransaction: vi.fn(async (fn) => fn({ tx: true })),
    searchCustomers: vi.fn(async () => [
      {
        id: 1,
        phone: "0908111222",
        full_name: "Chị Lan",
        default_address: "1 Lê Lợi",
        note: "Gọi trước 15p",
        loyalty_stamp_count: 2,
        care_owner_user_id: 2,
        last_order_at: null,
        last_order_code: null,
      },
    ]),
    findByPhone: vi.fn(async (phone) => state.customers.find((c) => c.phone === phone) ?? null),
    findCustomerById: vi.fn(async (id) => state.customers.find((c) => c.id === Number(id)) ?? null),
    findByIdForUpdate: vi.fn(
      async (id) => state.customers.find((c) => c.id === Number(id)) ?? null,
    ),
    findBranchById: vi.fn(async (id) => ({
      id: Number(id),
      code: Number(id) === 1 ? "SG" : "BL",
      name: Number(id) === 1 ? "Sài Gòn" : "Bảo Lộc",
      status: "ACTIVE",
    })),
    findFirstActiveBranch: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
    findActiveUserById: vi.fn(async (id) => ({ id: Number(id), full_name: `User ${id}` })),
    listAssignableCareOwners: vi.fn(async () => [{ id: 1, full_name: "Admin" }]),
    createCustomerFull: vi.fn(async (data) => {
      const row = {
        id: state.nextId++,
        phone: data.phone,
        full_name: data.fullName,
        default_address: data.defaultAddress ?? null,
        primary_branch_id: data.primaryBranchId,
        care_owner_user_id: data.careOwnerUserId,
        source_channel: data.sourceChannel ?? null,
        tags: data.tags ?? [],
        note: data.note ?? null,
        has_prior_delivery_history: Boolean(data.hasPriorDeliveryHistory),
        is_anonymized: false,
        care_status: "ACTIVE",
        loyalty_stamp_count: data.loyaltyStampCount ?? 0,
      };
      state.customers.push(row);
      return row;
    }),
    updateCustomerFull: vi.fn(async (id, patch) => {
      const row = state.customers.find((c) => c.id === Number(id));
      if (!row) return null;
      if (patch.fullName !== undefined) row.full_name = patch.fullName;
      if (patch.note !== undefined) row.note = patch.note;
      if (patch.careOwnerUserId !== undefined) row.care_owner_user_id = patch.careOwnerUserId;
      if (patch.primaryBranchId !== undefined) row.primary_branch_id = patch.primaryBranchId;
      if (patch.hasPriorDeliveryHistory !== undefined) {
        row.has_prior_delivery_history = patch.hasPriorDeliveryHistory;
      }
      return row;
    }),
    findPendingReminderByCustomerId: vi.fn(async (id) =>
      state.reminders.find((r) => r.customer_id === Number(id) && r.status === "PENDING") ?? null,
    ),
    insertOpeningLoyaltyLedger: vi.fn(async (data) => {
      const row = { id: state.nextId++, event_type: "OPENING_BALANCE", ...data };
      state.ledgers.push(row);
      return row;
    }),
    insertInitialCareReminder: vi.fn(async (data) => {
      const row = {
        id: state.nextId++,
        source_order_id: null,
        status: "PENDING",
        due_date: data.dueDate,
        ...data,
      };
      state.reminders.push(row);
      return row;
    }),
    ...overrides,
  };
  const auditLogRepository = {
    recordAuditLog: vi.fn(async (entry) => {
      state.audits.push(entry);
      return { id: state.audits.length };
    }),
  };
  const service = createCustomerService({ customerRepository, auditLogRepository });
  return { service, customerRepository, auditLogRepository, state };
}

describe("UC-35 customer.service — unit", () => {
  it("searchCustomers giữ ngoại lệ NĐ 13/2023: < 3 ký tự trả VAL-006, đủ 3 trả tối đa 5 kèm note", async () => {
    const { service } = makeHarness();
    await expect(service.searchCustomers({ q: "09" })).rejects.toMatchObject({ code: "VAL-006" });
    const res = await service.searchCustomers({ q: "090" });
    expect(res.data).toHaveLength(1);
    expect(res.data[0].note).toBe("Gọi trước 15p");
    expect(res.data[0].phone_masked).toBe("0908***222");
    expect(res).not.toHaveProperty("meta");
  });

  it("validate đầu vào: thiếu phone/full_name, sai SĐT, quá 5 nhãn, note > 500 ký tự", async () => {
    const { service } = makeHarness();
    const sale = makeUser(2, ROLES.SALE_CSKH);

    await expect(service.createCustomer({ authUser: sale, payload: { phone: "", full_name: "A" } }))
      .rejects.toMatchObject({ code: "VAL-001" });
    await expect(
      service.createCustomer({ authUser: sale, payload: { phone: "0908111222", full_name: "  " } }),
    ).rejects.toMatchObject({ code: "VAL-001" });
    await expect(
      service.createCustomer({ authUser: sale, payload: { phone: "09081112", full_name: "A" } }),
    ).rejects.toMatchObject({ code: "VAL-002" });
    await expect(
      service.createCustomer({
        authUser: sale,
        payload: {
          phone: "0908111222",
          full_name: "A",
          tags: ["T1", "T2", "T3", "T4", "T5", "T6"],
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });
    await expect(
      service.createCustomer({
        authUser: sale,
        payload: { phone: "0908111222", full_name: "A", note: "a".repeat(501) },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });
  });

  it("tạo khách mặc định primary_branch_id theo phạm vi Sale và gán care_owner là chính mình", async () => {
    const { service, state } = makeHarness();
    const sale = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);
    const res = await service.createCustomer({
      authUser: sale,
      payload: {
        phone: "+84 908 111 222",
        full_name: "Chị Lan",
        source_channel: "ZALO",
        tags: ["Khách VIP"],
        note: "Gọi trước 15p",
      },
    });
    expect(res.customer.primary_branch_id).toBe(1);
    expect(res.customer.care_owner_user_id).toBe(2);
    expect(res.customer.phone).toBe("0908111222");
    expect(state.audits.map((a) => a.actionType)).toContain(AUDIT_ACTIONS.CUSTOMER_CREATED);
  });

  it("chặn trùng SĐT trả BIZ-018", async () => {
    const { service } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);
    await service.createCustomer({
      authUser: admin,
      payload: { phone: "0908111222", full_name: "Khách 1" },
    });
    await expect(
      service.createCustomer({
        authUser: admin,
        payload: { phone: "0908111222", full_name: "Khách 2" },
      }),
    ).rejects.toMatchObject({ code: "BIZ-018" });
  });

  it("ADMIN khởi tạo thẻ tích điểm 0..4 ghi OPENING_BALANCE + audit; Sale gửi thì 403 + AUTH_DENIED", async () => {
    const { service, state } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);
    const sale = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    await expect(
      service.createCustomer({
        authUser: sale,
        payload: { phone: "0908111222", full_name: "A", opening_loyalty_stamps: 2 },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);

    await expect(
      service.createCustomer({
        authUser: admin,
        payload: {
          phone: "0908111222",
          full_name: "A",
          opening_loyalty_stamps: 3,
          opening_loyalty_reason: "",
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-010" });

    await expect(
      service.createCustomer({
        authUser: admin,
        payload: {
          phone: "0908111222",
          full_name: "A",
          opening_loyalty_stamps: 5,
          opening_loyalty_reason: "ok",
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    const res = await service.createCustomer({
      authUser: admin,
      payload: {
        phone: "0908111222",
        full_name: "A",
        opening_loyalty_stamps: 3,
        opening_loyalty_reason: "Khách cũ Zalo",
      },
    });
    expect(res.customer.loyalty_stamp_count).toBe(3);
    expect(state.ledgers).toHaveLength(1);
    expect(state.ledgers[0]).toMatchObject({
      event_type: "OPENING_BALANCE",
      deltaStamps: 3,
      note: "Khách cũ Zalo",
    });
    expect(state.audits.map((a) => a.actionType)).toContain(AUDIT_ACTIONS.LOYALTY_OPENING_BALANCE);
  });

  it("đặt initial_care_due_date tạo nhắc source_order_id = null; ngày quá khứ trả VAL-004", async () => {
    const { service, state } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    await expect(
      service.createCustomer({
        authUser: admin,
        payload: { phone: "0908111222", full_name: "A", initial_care_due_date: "2020-01-01" },
      }),
    ).rejects.toMatchObject({ code: "VAL-004" });

    const futureDate = "2099-12-25";
    const res = await service.createCustomer({
      authUser: admin,
      payload: { phone: "0908111222", full_name: "A", initial_care_due_date: futureDate },
    });
    expect(res.initial_reminder).toMatchObject({
      source_order_id: null,
      due_date: futureDate,
      status: "PENDING",
    });
    expect(state.reminders).toHaveLength(1);
  });

  it("updateCustomer: Sale không phụ trách hoặc gửi trường ADMIN bị chặn 403 + AUTH_DENIED; khách ẩn danh trả BIZ-018", async () => {
    const { service, state } = makeHarness();
    state.customers.push({
      id: 10,
      phone: "0908111222",
      full_name: "Khách F",
      primary_branch_id: 1,
      care_owner_user_id: 2,
      tags: [],
      note: null,
      is_anonymized: false,
    });
    const saleY = makeUser(7, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);
    const saleX = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    await expect(
      service.updateCustomer({ authUser: saleY, customerId: 10, payload: { note: "x" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    await expect(
      service.updateCustomer({
        authUser: saleX,
        customerId: 10,
        payload: { care_owner_user_id: 7 },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    const ok = await service.updateCustomer({
      authUser: saleX,
      customerId: 10,
      payload: { note: "Gọi trước 15 phút" },
    });
    expect(ok.customer.note).toBe("Gọi trước 15 phút");

    const changed = await service.updateCustomer({
      authUser: admin,
      customerId: 10,
      payload: { care_owner_user_id: 7 },
    });
    expect(changed.customer.care_owner_user_id).toBe(7);
    expect(state.audits.map((a) => a.actionType)).toContain(AUDIT_ACTIONS.CUSTOMER_OWNER_CHANGED);

    state.customers[0].is_anonymized = true;
    await expect(
      service.updateCustomer({ authUser: admin, customerId: 10, payload: { note: "sửa" } }),
    ).rejects.toMatchObject({ code: "BIZ-018" });
  });
});
