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
    withTransaction: vi.fn(async (fn) => {
      const snap = structuredClone({
        customers: state.customers,
        ledgers: state.ledgers,
        reminders: state.reminders,
        audits: state.audits,
        nextId: state.nextId,
      });
      try {
        return await fn({ tx: true });
      } catch (err) {
        state.customers = snap.customers;
        state.ledgers = snap.ledgers;
        state.reminders = snap.reminders;
        state.audits = snap.audits;
        state.nextId = snap.nextId;
        throw err;
      }
    }),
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
    findAssignableCareOwnerById: vi.fn(async (id) =>
      [1, 2, 7, 8].includes(Number(id))
        ? { id: Number(id), full_name: `User ${id}`, username: `user${id}@local` }
        : null,
    ),
    listAssignableCareOwners: vi.fn(async () => [{ id: 1, full_name: "Admin", username: "admin@local" }]),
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
      if (patch.tags !== undefined) row.tags = patch.tags;
      if (patch.note !== undefined) row.note = patch.note;
      if (patch.careOwnerUserId !== undefined) row.care_owner_user_id = patch.careOwnerUserId;
      if (patch.primaryBranchId !== undefined) row.primary_branch_id = patch.primaryBranchId;
      if (patch.hasPriorDeliveryHistory !== undefined) {
        row.has_prior_delivery_history = patch.hasPriorDeliveryHistory;
      }
      return row;
    }),
    listActiveBranches: vi.fn(async () => [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "ACTIVE" },
    ]),
    findCustomersByPhones: vi.fn(async (phones) =>
      state.customers.filter((c) => c.phone && phones.includes(c.phone)),
    ),
    findActiveUsersByUsernames: vi.fn(async (usernames) => {
      const map = new Map([
        ["admin@local", { id: 1, username: "admin@local", full_name: "Admin" }],
        ["sale.x@local", { id: 2, username: "sale.x@local", full_name: "Sale X" }],
      ]);
      return usernames.map((u) => map.get(String(u).toLowerCase())).filter(Boolean);
    }),
    bulkInsertCustomers: vi.fn(async (rows) => {
      const inserted = [];
      for (const r of rows) {
        if (state.customers.some((c) => c.phone === r.phone)) {
          throw Object.assign(new Error("duplicate phone"), {
            code: "23505",
            constraint: "uq_customers_phone_active",
          });
        }
        const row = {
          id: state.nextId++,
          phone: r.phone,
          full_name: r.fullName,
          default_address: r.defaultAddress ?? null,
          primary_branch_id: r.primaryBranchId ?? null,
          care_owner_user_id: r.careOwnerUserId,
          source_channel: r.sourceChannel ?? null,
          tags: r.tags ?? [],
          note: r.note ?? null,
          has_prior_delivery_history: Boolean(r.hasPriorDeliveryHistory),
          is_anonymized: false,
          care_status: "ACTIVE",
          loyalty_stamp_count: Number(r.loyaltyStampCount ?? r.openingStamps ?? 0),
        };
        state.customers.push(row);
        inserted.push(row);
      }
      return inserted;
    }),
    bulkFillEmptyCustomers: vi.fn(async (rows) => {
      const updated = [];
      for (const r of rows) {
        const c = state.customers.find((x) => x.id === Number(r.id) && !x.is_anonymized);
        if (!c) continue;
        if (r.defaultAddress && !c.default_address) c.default_address = r.defaultAddress;
        if (r.primaryBranchId && c.primary_branch_id == null) c.primary_branch_id = r.primaryBranchId;
        if (r.sourceChannel && !c.source_channel) c.source_channel = r.sourceChannel;
        if (r.tags?.length && (!c.tags || c.tags.length === 0)) c.tags = r.tags;
        if (r.note && !c.note) c.note = r.note;
        updated.push(c);
      }
      return updated;
    }),
    bulkInsertOpeningLoyaltyLedgers: vi.fn(async (rows) => {
      const inserted = [];
      for (const r of rows) {
        const row = {
          id: state.nextId++,
          customer_id: r.customerId,
          event_type: "OPENING_BALANCE",
          delta_stamps: r.deltaStamps,
          note: r.note,
        };
        state.ledgers.push(row);
        inserted.push(row);
      }
      return inserted;
    }),
    anonymizeCustomerById: vi.fn(async (id, { reason }) => {
      const c = state.customers.find((x) => x.id === Number(id) && !x.is_anonymized);
      if (!c) return null;
      c.full_name = "Khách đã ẩn danh";
      c.phone = null;
      c.default_address = null;
      c.note = null;
      c.tags = [];
      c.is_anonymized = true;
      c.anonymized_at = new Date().toISOString();
      c.anonymized_reason = reason;
      return c;
    }),
    cancelPendingRemindersByCustomerId: vi.fn(async (id) => {
      let count = 0;
      for (const r of state.reminders) {
        if (Number(r.customer_id) === Number(id) && r.status === "PENDING") {
          r.status = "CANCELLED";
          count++;
        }
      }
      return count;
    }),
    reassignPendingRemindersByCustomerId: vi.fn(async (id, nextOwner) => {
      let count = 0;
      for (const r of state.reminders) {
        if (Number(r.customer_id) === Number(id) && r.status === "PENDING") {
          r.assigned_sale_user_id = Number(nextOwner);
          count++;
        }
      }
      return count;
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
  const customerTagRepository = {
    listAll: vi.fn(async () => [
      { id: 1, name: "Khách VIP", is_active: true },
      { id: 2, name: "Khách quen", is_active: true },
      { id: 3, name: "Bạn founder", is_active: true },
      { id: 4, name: "Khách sỉ / Đặt tiệc", is_active: true },
      { id: 5, name: "Thích ít ngọt", is_active: true },
      { id: 6, name: "Giao giờ hành chính", is_active: true },
      { id: 7, name: "Giao cuối tuần", is_active: true },
      { id: 8, name: "Khách văn phòng", is_active: true },
      { id: 9, name: "Nhãn Cũ", is_active: false },
    ]),
  };
  const service = createCustomerService({ customerRepository, customerTagRepository, auditLogRepository });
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

describe("Checklist UC-36 · Nhập danh sách & Ẩn danh khách hàng (Unit)", () => {
  it("getImportTemplate: trả CSV UTF-8 BOM đủ 11 cột chuẩn và 1 dòng ví dụ cho ADMIN & SALE_CSKH; vai khác bị chặn 403 AUTH-002", async () => {
    const { service, state } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);
    const sale = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);
    const shipper = makeUser(4, ROLES.SHIPPER, SCOPE_TYPES.BRANCH, 1);

    const res = await service.getImportTemplate({ authUser: admin });
    expect(res.filename).toBe("mau-nhap-khach-hang.csv");
    expect(res.content.startsWith("\uFEFF")).toBe(true);
    const lines = res.content.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(
      "phone,full_name,default_address,primary_branch_id,care_owner_username,source_channel,tags,note,has_prior_delivery_history,opening_loyalty_stamps,opening_loyalty_reason",
    );

    const saleRes = await service.getImportTemplate({ authUser: sale });
    expect(saleRes.filename).toBe("mau-nhap-khach-hang.csv");

    await expect(service.getImportTemplate({ authUser: shipper })).rejects.toMatchObject({
      code: "AUTH-002",
    });
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
  });

  it("importCustomers PREVIEW/COMMIT (FILL_EMPTY): 3 dòng mới + 1 dòng trùng điền trường trống, không ghi đè đơn/điểm tích; ghi audit", async () => {
    const { service, state, customerRepository } = makeHarness();
    state.customers.push({
      id: 50,
      phone: "0908111222",
      full_name: "Khách Cũ Giữ Tên",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 2,
      source_channel: null,
      tags: [],
      note: null,
      is_anonymized: false,
      care_status: "ACTIVE",
      loyalty_stamp_count: 3,
    });
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);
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
        phone: "0908111222",
        full_name: "Tên Không Được Đè",
        default_address: "99 Lê Lợi",
        note: "Ghi chú bổ sung",
      },
    ];

    const preview = await service.importCustomers({
      authUser: admin,
      payload: { mode: "PREVIEW", duplicate_strategy: "FILL_EMPTY", rows },
    });
    expect(preview.mode).toBe("PREVIEW");
    expect(preview.summary).toEqual({
      total: 4,
      valid: 4,
      created: 3,
      updated: 1,
      skipped: 0,
      failed: 0,
    });
    expect(state.customers).toHaveLength(1);

    const commit = await service.importCustomers({
      authUser: admin,
      payload: { mode: "COMMIT", duplicate_strategy: "FILL_EMPTY", rows },
    });
    expect(commit.mode).toBe("COMMIT");
    expect(commit.summary).toEqual({
      total: 4,
      valid: 4,
      created: 3,
      updated: 1,
      skipped: 0,
      failed: 0,
    });
    const existing = state.customers.find((c) => c.phone === "0908111222");
    expect(existing.full_name).toBe("Khách Cũ Giữ Tên");
    expect(existing.default_address).toBe("99 Lê Lợi");
    expect(existing.note).toBe("Ghi chú bổ sung");
    expect(existing.loyalty_stamp_count).toBe(3);
    const opened = state.customers.find((c) => c.phone === "0909000103");
    expect(opened.loyalty_stamp_count).toBe(3);
    expect(state.ledgers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          customer_id: opened.id,
          event_type: "OPENING_BALANCE",
          delta_stamps: 3,
          note: "Khách cũ Zalo",
        }),
      ]),
    );
    expect(state.customers).toHaveLength(4);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_IMPORTED)).toBe(true);
    expect(customerRepository.bulkInsertCustomers).toHaveBeenCalledTimes(1);
    expect(customerRepository.bulkFillEmptyCustomers).toHaveBeenCalledTimes(1);
  });

  it("importCustomers: SALE_CSKH gửi opening_loyalty_stamps bị chặn 403 AUTH-002 + AUTH_DENIED; FILL_EMPTY khách ngoài phạm vi/không phụ trách đánh dấu lỗi", async () => {
    const { service, state } = makeHarness();
    state.customers.push({
      id: 51,
      phone: "0908111222",
      full_name: "Khách Sale Y",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 7,
      source_channel: null,
      tags: [],
      note: null,
      is_anonymized: false,
    });
    const saleX = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    await expect(
      service.importCustomers({
        authUser: saleX,
        payload: {
          mode: "PREVIEW",
          rows: [{ phone: "0909000199", full_name: "A", opening_loyalty_stamps: 2, opening_loyalty_reason: "x" }],
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    await expect(
      service.importCustomers({
        authUser: saleX,
        payload: {
          mode: "PREVIEW",
          rows: [{ phone: "0909000198", full_name: "B", has_prior_delivery_history: "có" }],
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    await expect(
      service.importCustomers({
        authUser: { ...saleX, username: "sale.x@local" },
        payload: {
          mode: "PREVIEW",
          rows: [{ phone: "0909000197", full_name: "C", care_owner_username: "sale.y@local" }],
        },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);

    const res = await service.importCustomers({
      authUser: saleX,
      payload: {
        mode: "PREVIEW",
        duplicate_strategy: "FILL_EMPTY",
        rows: [{ phone: "0908111222", full_name: "Khách Sale Y", note: "Không được điền" }],
      },
    });
    expect(res.results[0].status).toBe("FAILED");
    expect(res.results[0].issues[0].issue).toBe("FORBIDDEN_UPDATE_SCOPE");
    expect(res.summary.updated).toBe(0);
  });

  it("importCustomers: rỗng / > 500 dòng / COMMIT 0 dòng hợp lệ → 422 BIZ-019; rollback khi lỗi giữa chừng", async () => {
    const { service, state, customerRepository } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    await expect(
      service.importCustomers({ authUser: admin, payload: { mode: "PREVIEW", rows: [] } }),
    ).rejects.toMatchObject({ code: "BIZ-019" });

    const tooMany = Array.from({ length: 501 }, (_, i) => ({
      phone: `0909${String(i).padStart(6, "0")}`,
      full_name: `K${i}`,
    }));
    await expect(
      service.importCustomers({ authUser: admin, payload: { mode: "PREVIEW", rows: tooMany } }),
    ).rejects.toMatchObject({ code: "BIZ-019" });

    await expect(
      service.importCustomers({
        authUser: admin,
        payload: { mode: "COMMIT", rows: [{ phone: "123", full_name: "" }] },
      }),
    ).rejects.toMatchObject({ code: "BIZ-019" });

    customerRepository.bulkInsertOpeningLoyaltyLedgers.mockRejectedValueOnce(new Error("db fail"));
    await expect(
      service.importCustomers({
        authUser: admin,
        payload: {
          mode: "COMMIT",
          rows: [
            {
              phone: "0909000201",
              full_name: "Khách Rollback",
              opening_loyalty_stamps: 2,
              opening_loyalty_reason: "Khách cũ",
            },
          ],
        },
      }),
    ).rejects.toThrow("db fail");
    expect(state.customers.some((c) => c.phone === "0909000201")).toBe(false);
  });

  it("anonymizeCustomer: chỉ ADMIN; thiếu lý do → 422 BIZ-010; biên 500 đạt, 501 → 400 VAL-001; đã ẩn danh → 409 BIZ-018; rollback khi lỗi", async () => {
    const { service, state, customerRepository } = makeHarness();
    state.customers.push({
      id: 60,
      phone: "0908111222",
      full_name: "Khách Ẩn Danh",
      default_address: "1 Lê Lợi",
      primary_branch_id: 1,
      care_owner_user_id: 2,
      tags: ["VIP"],
      note: "Ghi chú",
      is_anonymized: false,
    });
    state.reminders.push({ id: 1, customer_id: 60, status: "PENDING" });
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);
    const saleX = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    await expect(
      service.anonymizeCustomer({ authUser: saleX, customerId: 60, payload: { reason: "x" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    await expect(
      service.anonymizeCustomer({ authUser: admin, customerId: 60, payload: { reason: "   " } }),
    ).rejects.toMatchObject({ code: "BIZ-010" });

    await expect(
      service.anonymizeCustomer({ authUser: admin, customerId: 60, payload: { reason: "a".repeat(501) } }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    customerRepository.cancelPendingRemindersByCustomerId.mockRejectedValueOnce(new Error("cancel fail"));
    await expect(
      service.anonymizeCustomer({ authUser: admin, customerId: 60, payload: { reason: "a".repeat(500) } }),
    ).rejects.toThrow("cancel fail");
    expect(state.customers.find((c) => c.id === 60).is_anonymized).toBe(false);

    const ok = await service.anonymizeCustomer({
      authUser: admin,
      customerId: 60,
      payload: { reason: "a".repeat(500) },
    });
    expect(ok.customer.full_name).toBe("Khách đã ẩn danh");
    expect(ok.customer.is_anonymized).toBe(true);
    expect(ok.cancelled_reminders_count).toBe(1);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_ANONYMIZED)).toBe(true);

    await expect(
      service.anonymizeCustomer({ authUser: admin, customerId: 60, payload: { reason: "lần 2" } }),
    ).rejects.toMatchObject({ code: "BIZ-018" });
  });
});

describe("Checklist UC-35 — Care Owners (Unit)", () => {
  it("ADMIN gọi listAssignableCareOwners trả danh sách { data: [{ id, full_name, username }] }", async () => {
    const { service, state } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    const res = await service.listAssignableCareOwners({ authUser: admin });
    expect(res).toEqual({
      data: [{ id: 1, full_name: "Admin", username: "admin@local" }],
    });
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(false);
  });

  it("SALE_CSKH gọi listAssignableCareOwners bị từ chối AUTH-002 và ghi audit AUTH_DENIED", async () => {
    const { service, state } = makeHarness();
    const sale = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    await expect(service.listAssignableCareOwners({ authUser: sale })).rejects.toMatchObject({
      code: "AUTH-002",
    });
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
  });

  it("ADMIN đổi care_owner_user_id trong updateCustomer sẽ chuyển lịch nhắc PENDING trong cùng transaction và ghi CUSTOMER_OWNER_CHANGED", async () => {
    const { service, state, customerRepository } = makeHarness();
    state.customers.push({
      id: 70,
      phone: "0908111270",
      full_name: "Khách Đổi Phụ Trách",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 2,
      tags: [],
      note: null,
      is_anonymized: false,
    });
    state.reminders.push({ id: 1, customer_id: 70, status: "PENDING", assigned_sale_user_id: 2 });
    state.reminders.push({ id: 2, customer_id: 70, status: "DONE", assigned_sale_user_id: 2 });
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    const res = await service.updateCustomer({
      authUser: admin,
      customerId: 70,
      payload: { care_owner_user_id: 7 },
    });
    expect(res.customer.care_owner_user_id).toBe(7);
    expect(customerRepository.reassignPendingRemindersByCustomerId).toHaveBeenCalledWith(
      70,
      7,
      expect.objectContaining({ tx: true }),
    );
    expect(state.reminders.find((r) => r.id === 1).assigned_sale_user_id).toBe(7);
    expect(state.reminders.find((r) => r.id === 2).assigned_sale_user_id).toBe(2);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_OWNER_CHANGED)).toBe(true);
  });

  it("ADMIN giữ nguyên care_owner_user_id thì không gọi chuyển lịch nhắc PENDING", async () => {
    const { service, state, customerRepository } = makeHarness();
    state.customers.push({
      id: 71,
      phone: "0908111271",
      full_name: "Khách Giữ Phụ Trách",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 2,
      tags: [],
      note: null,
      is_anonymized: false,
    });
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    await service.updateCustomer({
      authUser: admin,
      customerId: 71,
      payload: { care_owner_user_id: 2, note: "Chỉ sửa ghi chú" },
    });
    expect(customerRepository.reassignPendingRemindersByCustomerId).not.toHaveBeenCalled();
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_OWNER_CHANGED)).toBe(false);
  });

  it("Chặn gán care_owner_user_id cho nhân sự không thuộc ADMIN/SALE_CSKH (SHIPPER/BRANCH_OPS/ACCOUNTANT) → APP-002", async () => {
    const { service } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    for (const invalidOwnerId of [3, 4, 5]) {
      await expect(
        service.createCustomer({
          authUser: admin,
          payload: {
            phone: `090811129${invalidOwnerId}`,
            full_name: "Khách Gán Sai Vai Trò",
            primary_branch_id: 1,
            care_owner_user_id: invalidOwnerId,
          },
        }),
      ).rejects.toMatchObject({ code: "APP-002" });
    }
  });

  it("PATCH care_owner_user_id = null hoặc chuỗi rỗng thì giữ nguyên người phụ trách cũ, không chuyển nhắc PENDING", async () => {
    const { service, state, customerRepository } = makeHarness();
    state.customers.push({
      id: 72,
      phone: "0908111272",
      full_name: "Khách Null Patch",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 2,
      tags: [],
      note: null,
      is_anonymized: false,
    });
    state.reminders.push({ id: 9, customer_id: 72, status: "PENDING", assigned_sale_user_id: 2 });
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    const rNull = await service.updateCustomer({
      authUser: admin,
      customerId: 72,
      payload: { care_owner_user_id: null },
    });
    expect(rNull.customer.care_owner_user_id).toBe(2);

    const rEmpty = await service.updateCustomer({
      authUser: admin,
      customerId: 72,
      payload: { care_owner_user_id: "" },
    });
    expect(rEmpty.customer.care_owner_user_id).toBe(2);
    expect(customerRepository.reassignPendingRemindersByCustomerId).not.toHaveBeenCalled();
    expect(state.reminders.find((r) => r.id === 9).assigned_sale_user_id).toBe(2);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_OWNER_CHANGED)).toBe(false);
  });

  it("UC-35 nhãn Ngưng dùng: PATCH giữ nguyên hợp lệ, bỏ ra gỡ thành công, thêm mới hoặc nhãn lạ → 400 VAL-001", async () => {
    const { service, state } = makeHarness();
    state.customers.push({
      id: 75,
      phone: "0908111275",
      full_name: "Khách Nhãn Cũ",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 2,
      tags: ["Nhãn Cũ", "Khách VIP"],
      note: null,
      is_anonymized: false,
    });
    state.customers.push({
      id: 76,
      phone: "0908111276",
      full_name: "Khách Chưa Có Nhãn Cũ",
      default_address: null,
      primary_branch_id: 1,
      care_owner_user_id: 2,
      tags: ["Khách VIP"],
      note: null,
      is_anonymized: false,
    });
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    // 1. Giữ nguyên nhãn Ngưng dùng đã có → hợp lệ
    const kept = await service.updateCustomer({
      authUser: admin,
      customerId: 75,
      payload: { tags: ["Nhãn Cũ", "Khách VIP"] },
    });
    expect(kept.customer.tags).toEqual(["Nhãn Cũ", "Khách VIP"]);

    // 2. Bỏ ra khỏi mảng → gỡ thành công
    const removed = await service.updateCustomer({
      authUser: admin,
      customerId: 75,
      payload: { tags: ["Khách VIP"] },
    });
    expect(removed.customer.tags).toEqual(["Khách VIP"]);

    // 3. Thêm mới nhãn Ngưng dùng cho khách chưa có → 400 VAL-001
    await expect(
      service.updateCustomer({
        authUser: admin,
        customerId: 76,
        payload: { tags: ["Khách VIP", "Nhãn Cũ"] },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    // 4. Nhãn không tồn tại → 400 VAL-001
    await expect(
      service.createCustomer({
        authUser: admin,
        payload: { phone: "0908111277", full_name: "Khách Lạ", tags: ["Không Có Thật"] },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });
  });

  it("UC-36 import CSV: nhãn không tồn tại → TAG_NOT_FOUND, nhãn Ngưng dùng → TAG_INACTIVE, không tự tạo nhãn rác", async () => {
    const { service } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL, null);

    const preview = await service.importCustomers({
      authUser: admin,
      payload: {
        mode: "PREVIEW",
        rows: [
          { phone: "0908111291", full_name: "Khách Lạ", tags: "Nhãn Không Có" },
          { phone: "0908111292", full_name: "Khách Cũ", tags: "Nhãn Cũ" },
        ],
      },
    });
    expect(preview.summary.failed).toBe(2);
    expect(preview.results[0].issues).toContainEqual({ field: "tags", issue: "TAG_NOT_FOUND" });
    expect(preview.results[1].issues).toContainEqual({ field: "tags", issue: "TAG_INACTIVE" });

    await expect(
      service.importCustomers({
        authUser: admin,
        payload: {
          mode: "COMMIT",
          rows: [{ phone: "0908111293", full_name: "Khách Lỗi", tags: "Nhãn Không Có" }],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-019" });
  });
});
