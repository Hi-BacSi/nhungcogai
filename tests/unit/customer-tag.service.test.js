import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  createCustomerTagService,
  normalizeTagName,
} from "../../src/api/services/customer-tag.service.js";

function makeUser(id, roleCode, scopeType = SCOPE_TYPES.BRANCH, branchId = null) {
  return {
    id,
    full_name: `User ${id}`,
    assignments: [{ role_code: roleCode, scope_type: scopeType, branch_id: branchId }],
  };
}

function makeHarness() {
  const state = {
    tags: [
      { id: 1, name: "Khách VIP", is_active: true, created_by_user_id: null },
      { id: 2, name: "Thích ít ngọt", is_active: true, created_by_user_id: null },
    ],
    audits: [],
    nextId: 10,
  };
  const customerTagRepository = {
    withTransaction: vi.fn(async (fn) => fn({ tx: true })),
    listTags: vi.fn(async ({ isActive = null } = {}) =>
      state.tags.filter((t) => isActive === null || t.is_active === isActive),
    ),
    listAll: vi.fn(async () => state.tags),
    findById: vi.fn(async (id) => state.tags.find((t) => Number(t.id) === Number(id)) ?? null),
    findByIdForUpdate: vi.fn(async (id) => state.tags.find((t) => Number(t.id) === Number(id)) ?? null),
    findByNormalizedName: vi.fn(
      async (lower) => state.tags.find((t) => t.name.toLowerCase() === lower) ?? null,
    ),
    createTag: vi.fn(async ({ name, createdByUserId }) => {
      const row = { id: state.nextId++, name, is_active: true, created_by_user_id: createdByUserId };
      state.tags.push(row);
      return row;
    }),
    updateTag: vi.fn(async (id, patch) => {
      const cur = state.tags.find((t) => Number(t.id) === Number(id));
      if (!cur) return null;
      if (patch.name !== undefined) cur.name = patch.name;
      if (patch.isActive !== undefined) cur.is_active = Boolean(patch.isActive);
      return { ...cur };
    }),
    renameTagOnCustomers: vi.fn(async () => 2),
  };
  const auditLogRepository = {
    recordAuditLog: vi.fn(async (entry) => {
      state.audits.push(entry);
    }),
  };
  const service = createCustomerTagService({ customerTagRepository, auditLogRepository });
  return { service, state, customerTagRepository, auditLogRepository };
}

describe("UC-35 customer-tag.service — Danh mục nhãn khách dùng chung", () => {
  it("normalizeTagName: chuẩn hóa Unicode NFC + trim + gộp nhiều khoảng trắng thành 1", () => {
    const nfd = "Khách   VIP".normalize("NFD");
    expect(normalizeTagName(`  ${nfd}  `)).toBe("Khách VIP".normalize("NFC"));
    expect(normalizeTagName("  Thích   ít    ngọt ")).toBe("Thích ít ngọt");
    expect(normalizeTagName("   ")).toBe("");
  });

  it("phân quyền: GET cho ADMIN & SALE_CSKH, 3 vai trò khác 403 AUTH-002 + AUTH_DENIED", async () => {
    const { service, state } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL);
    const sale = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    const adminRes = await service.listCustomerTags({ authUser: admin, query: {} });
    expect(adminRes.data).toHaveLength(2);
    const saleRes = await service.listCustomerTags({ authUser: sale, query: { is_active: true } });
    expect(saleRes.data).toHaveLength(2);

    for (const roleCode of [ROLES.BRANCH_OPS, ROLES.SHIPPER, ROLES.ACCOUNTANT]) {
      const u = makeUser(9, roleCode, SCOPE_TYPES.BRANCH, 1);
      await expect(service.listCustomerTags({ authUser: u, query: {} })).rejects.toMatchObject({
        code: "AUTH-002",
      });
    }
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toHaveLength(3);
  });

  it("POST /api/customer-tags: chỉ ADMIN; validate rỗng / >50 ký tự → VAL-001; trùng tên → 409 BIZ-018", async () => {
    const { service, state } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL);
    const sale = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    await expect(
      service.createCustomerTag({ authUser: sale, payload: { name: "Khách mới" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    await expect(
      service.createCustomerTag({ authUser: admin, payload: { name: "   " } }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      service.createCustomerTag({ authUser: admin, payload: { name: "a".repeat(51) } }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      service.createCustomerTag({ authUser: admin, payload: { name: "  khách   vip " } }),
    ).rejects.toMatchObject({ code: "BIZ-018" });

    const created = await service.createCustomerTag({
      authUser: admin,
      payload: { name: "  Khách thân   thiết " },
    });
    expect(created.tag.name).toBe("Khách thân thiết");
    expect(created.tag.is_active).toBe(true);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_TAG_CREATED)).toBe(true);
  });

  it("PATCH /api/customer-tags/:id: đổi tên gọi renameTagOnCustomers + trả updated_customers_count; 404/BIZ-018/VAL-001", async () => {
    const { service, state, customerTagRepository } = makeHarness();
    const admin = makeUser(1, ROLES.ADMIN, SCOPE_TYPES.GLOBAL);
    const sale = makeUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    await expect(
      service.updateCustomerTag({ authUser: sale, tagId: 1, payload: { name: "VIP 2" } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    await expect(
      service.updateCustomerTag({ authUser: admin, tagId: 1, payload: {} }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      service.updateCustomerTag({ authUser: admin, tagId: 999, payload: { is_active: false } }),
    ).rejects.toMatchObject({ code: "APP-002" });

    await expect(
      service.updateCustomerTag({ authUser: admin, tagId: 1, payload: { name: "thích ít ngọt" } }),
    ).rejects.toMatchObject({ code: "BIZ-018" });

    const renamed = await service.updateCustomerTag({
      authUser: admin,
      tagId: 1,
      payload: { name: "Khách VIP Mới" },
    });
    expect(renamed.tag.name).toBe("Khách VIP Mới");
    expect(renamed.updated_customers_count).toBe(2);
    expect(customerTagRepository.renameTagOnCustomers).toHaveBeenCalledWith(
      "Khách VIP",
      "Khách VIP Mới",
      { tx: true },
    );

    const deactivated = await service.updateCustomerTag({
      authUser: admin,
      tagId: 2,
      payload: { is_active: false },
    });
    expect(deactivated.tag.is_active).toBe(false);
    expect(deactivated.updated_customers_count).toBe(0);
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_TAG_UPDATED)).toHaveLength(2);
  });
});
