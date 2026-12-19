import { describe, expect, it } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { AppError } from "../../src/api/loi.js";
import { createProductService } from "../../src/api/services/product.service.js";

function makeAuthUser(id, roleCode, scopeType = SCOPE_TYPES.GLOBAL, branchId = null) {
  return {
    id,
    username: `user${id}@local`,
    full_name: `User ${id}`,
    assignments: [{ role_code: roleCode, scope_type: scopeType, branch_id: branchId }],
  };
}

function createMemoryProductRepo() {
  const state = {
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
        combos: [],
      },
    ],
    combos: [
      {
        id: 10,
        product_id: 1,
        name: "Combo 5",
        paid_quantity: 5,
        bonus_quantity: 0,
        combo_price_vnd: 45000,
        is_active: true,
      },
    ],
    audits: [],
    nextId: 100,
  };

  const repo = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async listProducts({ q, status, page = 1, limit = 20 }) {
      const filtered = state.products.filter((p) => {
        if (status && p.status !== status) return false;
        if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
        return true;
      });
      const offset = (page - 1) * limit;
      const data = filtered.slice(offset, offset + limit).map((p) => ({
        ...p,
        combos: state.combos.filter((c) => c.product_id === p.id),
      }));
      return { data, total: filtered.length };
    },
    async findProductById(id) {
      const product = state.products.find((p) => p.id === Number(id));
      if (!product) return null;
      return {
        ...product,
        combos: state.combos.filter((c) => c.product_id === product.id),
      };
    },
    async insertProduct(data) {
      if (state.products.some((p) => p.name.toLowerCase() === data.name.toLowerCase())) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_products_name_active";
        throw err;
      }
      const row = {
        id: state.nextId++,
        status: "ACTIVE",
        is_loyalty_eligible: data.is_loyalty_eligible ?? false,
        ...data,
      };
      state.products.push(row);
      return row;
    },
    async updateProduct(id, patch) {
      const product = state.products.find((p) => p.id === Number(id));
      if (!product) return null;
      if (
        patch.name &&
        state.products.some(
          (p) => p.id !== product.id && p.name.toLowerCase() === patch.name.toLowerCase(),
        )
      ) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_products_name_active";
        throw err;
      }
      Object.assign(product, patch);
      return { ...product };
    },
    async updateProductStatus(id, status) {
      const product = state.products.find((p) => p.id === Number(id));
      if (!product) return null;
      product.status = status;
      return { id: product.id, status: product.status };
    },
    async findComboById(id) {
      const combo = state.combos.find((c) => c.id === Number(id));
      return combo ? { ...combo } : null;
    },
    async insertCombo(data) {
      if (state.combos.some((c) => c.product_id === data.product_id && c.name.toLowerCase() === data.name.toLowerCase())) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_product_combos_product_name_active";
        throw err;
      }
      if (state.combos.some((c) => c.product_id === data.product_id && c.paid_quantity === data.paid_quantity)) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_product_combos_product_paid_active";
        throw err;
      }
      const row = { id: state.nextId++, is_active: true, ...data };
      state.combos.push(row);
      return row;
    },
    async updateCombo(id, patch) {
      const combo = state.combos.find((c) => c.id === Number(id));
      if (!combo) return null;
      Object.assign(combo, patch);
      return { ...combo };
    },
    async listProductOptions() {
      return state.products
        .filter((p) => p.status === "ACTIVE")
        .map((p) => ({ id: p.id, name: p.name, unit_sale_price_vnd: p.unit_sale_price_vnd }));
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push(entry);
    },
  };

  return { state, repo, auditLogRepository };
}

describe("UC-02 product.service · Unit", () => {
  it("listProducts ẩn hoàn toàn unit_ref_cost_vnd với SALE_CSKH, kể cả khi xin fields", async () => {
    const { repo, auditLogRepository } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const sale = makeAuthUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);

    const res = await service.listProducts({
      authUser: sale,
      query: { fields: ["id", "name", "unit_sale_price_vnd", "unit_ref_cost_vnd"] },
    });

    expect(res.data).toHaveLength(1);
    expect(res.data[0]).not.toHaveProperty("unit_ref_cost_vnd");
    expect(res.data[0].unit_sale_price_vnd).toBe(9000);
  });

  it("listProducts giữ unit_ref_cost_vnd cho ADMIN và ACCOUNTANT", async () => {
    const { repo, auditLogRepository } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const accountant = makeAuthUser(5, ROLES.ACCOUNTANT);
    const admin = makeAuthUser(1, ROLES.ADMIN);

    const resAccountant = await service.listProducts({ authUser: accountant, query: {} });
    const resAdmin = await service.listProducts({ authUser: admin, query: {} });

    expect(resAccountant.data[0].unit_ref_cost_vnd).toBe(4500);
    expect(resAdmin.data[0].unit_ref_cost_vnd).toBe(4500);
  });

  it("listProducts chặn SALE_CSKH sắp xếp theo unit_ref_cost_vnd (AUTH-002) và ghi audit AUTH_DENIED, vẫn cho ADMIN/ACCOUNTANT", async () => {
    const { repo, auditLogRepository, state } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const sale = makeAuthUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);
    const accountant = makeAuthUser(5, ROLES.ACCOUNTANT);
    const admin = makeAuthUser(1, ROLES.ADMIN);

    await expect(
      service.listProducts({
        authUser: sale,
        query: { sortBy: "unit_ref_cost_vnd", sortDir: "DESC" },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    expect(state.audits.at(-1)).toMatchObject({
      actionType: AUDIT_ACTIONS.AUTH_DENIED,
      entityType: "products",
      afterValue: { reason: "SORT_BY_RESTRICTED_FIELD", field: "unit_ref_cost_vnd" },
    });

    const resAccountant = await service.listProducts({
      authUser: accountant,
      query: { sortBy: "unit_ref_cost_vnd", sortDir: "DESC" },
    });
    const resAdmin = await service.listProducts({
      authUser: admin,
      query: { sortBy: "unit_ref_cost_vnd", sortDir: "DESC" },
    });
    expect(resAccountant.data).toHaveLength(1);
    expect(resAdmin.data).toHaveLength(1);
  });

  it("từ chối thao tác ghi với SALE_CSKH / ACCOUNTANT / BRANCH_OPS / SHIPPER (AUTH-002)", async () => {
    const { repo, auditLogRepository } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });

    for (const role of [ROLES.SALE_CSKH, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS, ROLES.SHIPPER]) {
      const user = makeAuthUser(9, role, role === ROLES.ACCOUNTANT || role === ROLES.ADMIN ? SCOPE_TYPES.GLOBAL : SCOPE_TYPES.BRANCH, role === ROLES.ACCOUNTANT ? null : 1);
      await expect(
        service.createProduct({
          authUser: user,
          payload: {
            name: "Sản phẩm thử",
            shelf_life_days: 9,
            unit_sale_price_vnd: 9000,
            unit_ref_cost_vnd: 4500,
          },
        }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
    }
  });

  it("createProduct ném VAL-003 khi giá/hạn ≤ 0 hoặc expiring_soon_days > shelf_life_days", async () => {
    const { repo, auditLogRepository } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    const invalidPayloads = [
      { name: "SP1", shelf_life_days: 9, unit_sale_price_vnd: 0, unit_ref_cost_vnd: 4500 },
      { name: "SP1", shelf_life_days: 9, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 0 },
      { name: "SP1", shelf_life_days: 0, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 4500 },
      { name: "SP1", shelf_life_days: 2, expiring_soon_days: 3, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 4500 },
    ];

    for (const payload of invalidPayloads) {
      await expect(service.createProduct({ authUser: admin, payload })).rejects.toMatchObject({
        code: "VAL-003",
      });
    }
  });

  it("createProduct ghi audit_logs PRODUCT_PRICE_CHANGED trong transaction", async () => {
    const { repo, auditLogRepository, state } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    const created = await service.createProduct({
      authUser: admin,
      payload: {
        name: "Sữa chua dâu",
        shelf_life_days: 9,
        unit_sale_price_vnd: 10000,
        unit_ref_cost_vnd: 5000,
      },
    });

    expect(created.name).toBe("Sữa chua dâu");
    expect(state.audits).toHaveLength(1);
    expect(state.audits[0]).toMatchObject({
      actorUserId: 1,
      actionType: AUDIT_ACTIONS.PRODUCT_PRICE_CHANGED,
      entityType: "products",
      entityId: created.id,
    });
  });

  it("createProduct ném BIZ-001 khi trùng tên sản phẩm (PG 23505)", async () => {
    const { repo, auditLogRepository } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    await expect(
      service.createProduct({
        authUser: admin,
        payload: {
          name: "sữa chua nếp cẩm",
          shelf_life_days: 9,
          unit_sale_price_vnd: 9000,
          unit_ref_cost_vnd: 4500,
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-001" });
  });

  it("updateProduct ném APP-002 khi không tìm thấy và VAL-003 khi merge vi phạm ràng buộc", async () => {
    const { repo, auditLogRepository } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    await expect(
      service.updateProduct({ authUser: admin, productId: 999, payload: { unit_ref_cost_vnd: 4000 } }),
    ).rejects.toMatchObject({ code: "APP-002" });

    await expect(
      service.updateProduct({ authUser: admin, productId: 1, payload: { expiring_soon_days: 10 } }),
    ).rejects.toMatchObject({ code: "VAL-003" });
  });

  it("updateProduct ghi lại before/after khi đổi giá vốn 4.500 -> 4.000", async () => {
    const { repo, auditLogRepository, state } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    const updated = await service.updateProduct({
      authUser: admin,
      productId: 1,
      payload: { unit_ref_cost_vnd: 4000 },
    });

    expect(updated.unit_ref_cost_vnd).toBe(4000);
    expect(state.audits[0].beforeValue.unit_ref_cost_vnd).toBe(4500);
    expect(state.audits[0].afterValue.unit_ref_cost_vnd).toBe(4000);
  });

  it("updateProductStatus luôn cho phép chuyển DISCONTINUED và ghi audit", async () => {
    const { repo, auditLogRepository, state } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    const res = await service.updateProductStatus({
      authUser: admin,
      productId: 1,
      status: "DISCONTINUED",
    });

    expect(res).toEqual({ id: 1, status: "DISCONTINUED" });
    expect(state.audits[0].actionType).toBe(AUDIT_ACTIONS.PRODUCT_PRICE_CHANGED);
  });

  it("createCombo ném VAL-003, BIZ-001, APP-002 và ghi COMBO_CHANGED", async () => {
    const { repo, auditLogRepository, state } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    await expect(
      service.createCombo({
        authUser: admin,
        productId: 1,
        payload: { name: "Combo lỗi", paid_quantity: 0, bonus_quantity: 0, combo_price_vnd: 45000 },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    await expect(
      service.createCombo({
        authUser: admin,
        productId: 1,
        payload: { name: "Combo lỗi", paid_quantity: 5, bonus_quantity: -1, combo_price_vnd: 45000 },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    await expect(
      service.createCombo({
        authUser: admin,
        productId: 999,
        payload: { name: "Combo X", paid_quantity: 5, bonus_quantity: 0, combo_price_vnd: 45000 },
      }),
    ).rejects.toMatchObject({ code: "APP-002" });

    await expect(
      service.createCombo({
        authUser: admin,
        productId: 1,
        payload: { name: "Combo 5", paid_quantity: 10, bonus_quantity: 0, combo_price_vnd: 90000 },
      }),
    ).rejects.toMatchObject({ code: "BIZ-001" });

    const created = await service.createCombo({
      authUser: admin,
      productId: 1,
      payload: { name: "Combo 10", paid_quantity: 10, bonus_quantity: 1, combo_price_vnd: 90000 },
    });
    expect(created.name).toBe("Combo 10");
    expect(state.audits.at(-1)).toMatchObject({
      actionType: AUDIT_ACTIONS.COMBO_CHANGED,
      entityType: "product_combos",
    });
  });

  it("updateCombo ghi COMBO_CHANGED với before/after và ném APP-002 khi không thấy", async () => {
    const { repo, auditLogRepository, state } = createMemoryProductRepo();
    const service = createProductService({ productRepository: repo, auditLogRepository });
    const admin = makeAuthUser(1, ROLES.ADMIN);

    await expect(
      service.updateCombo({ authUser: admin, comboId: 999, payload: { bonus_quantity: 1 } }),
    ).rejects.toMatchObject({ code: "APP-002" });

    const updated = await service.updateCombo({
      authUser: admin,
      comboId: 10,
      payload: { bonus_quantity: 2 },
    });
    expect(updated.bonus_quantity).toBe(2);
    expect(state.audits[0].beforeValue.bonus_quantity).toBe(0);
    expect(state.audits[0].afterValue.bonus_quantity).toBe(2);
  });

  it("AppError có code hợp lệ trong bảng lỗi (BIZ-001/002/APP-002/VAL-003/AUTH-002)", () => {
    for (const code of ["BIZ-001", "BIZ-002", "APP-002", "VAL-003", "AUTH-002"]) {
      const err = new AppError(code);
      expect(err.isAppError).toBe(true);
    }
  });
});
