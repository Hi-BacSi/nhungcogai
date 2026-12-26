import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createRecipeService } from "../../src/api/services/recipe.service.js";

const ADMIN = {
  id: 1,
  assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }],
};
const BRANCH_OPS_SG = {
  id: 3,
  assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
};
const ACCOUNTANT_SG = {
  id: 5,
  assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
};
const SALE_SG = {
  id: 2,
  assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
};

function makeRepo(overrides = {}) {
  const stored = {
    id: 501,
    branch_id: 1,
    branch_code: "SG",
    branch_name: "Sài Gòn",
    product_id: 1,
    product_name: "Sữa chua nếp cẩm",
    created_by_user_id: 1,
    name: "Mẻ chuẩn 63 hũ",
    standard_output_quantity: 63,
    is_active: true,
    items: [
      { ingredient_id: 5, ingredient_code: "HU_DUNG", ingredient_name: "Hũ đựng", unit: "hũ", quantity_per_batch: 63 },
      { ingredient_id: 1, ingredient_code: "DUONG", ingredient_name: "Đường", unit: "kg", quantity_per_batch: 0.8 },
    ],
  };
  return {
    withTransaction: vi.fn(async (fn) => fn({ tx: true })),
    findBranchById: vi.fn(async () => ({ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" })),
    findProductById: vi.fn(async () => ({ id: 1, name: "Sữa chua nếp cẩm" })),
    findIngredientsByIds: vi.fn(async (ids) =>
      ids.map((id) => ({ id, code: "DUONG", name: "Đường", unit: "kg", is_active: true })),
    ),
    listRecipes: vi.fn(async () => ({ data: [{ ...stored }], total: 1 })),
    findRecipeById: vi.fn(async () => ({ ...stored })),
    insertRecipe: vi.fn(async () => 501),
    insertRecipeItems: vi.fn(async () => {}),
    softDeleteRecipeItems: vi.fn(async () => {}),
    updateRecipe: vi.fn(async () => 501),
    ...overrides,
  };
}

describe("UC-39 — recipe.service (Unit)", () => {
  it("ADMIN tạo định mức SG 63 hũ với 6 dòng nguyên liệu → RECIPE_CREATED + trả đủ items", async () => {
    const repo = makeRepo();
    const audits = [];
    const auditLogRepository = { recordAuditLog: vi.fn(async (e) => audits.push(e)) };
    const service = createRecipeService({ recipeRepository: repo, auditLogRepository });
    const items = [
      { ingredient_id: 5, quantity_per_batch: 63 },
      { ingredient_id: 4, quantity_per_batch: 2 },
      { ingredient_id: 3, quantity_per_batch: 2 },
      { ingredient_id: 6, quantity_per_batch: 0.5 },
      { ingredient_id: 1, quantity_per_batch: 0.8 },
      { ingredient_id: 2, quantity_per_batch: 0.02 },
    ];
    const res = await service.createRecipe({
      authUser: ADMIN,
      payload: { branch_id: 1, product_id: 1, name: "Mẻ chuẩn 63 hũ", items },
    });
    expect(res.id).toBe(501);
    expect(repo.insertRecipeItems).toHaveBeenCalledWith(
      501,
      items.map((it) => ({ ingredientId: it.ingredient_id, quantityPerBatch: it.quantity_per_batch })),
      { tx: true },
    );
    expect(audits[0]).toMatchObject({
      actionType: AUDIT_ACTIONS.RECIPE_CREATED,
      entityType: "product_recipes",
      entityId: 501,
      branchId: 1,
    });
  });

  it("BRANCH_OPS và ACCOUNTANT cố tạo/sửa → 403 AUTH-002 + AUTH_DENIED", async () => {
    const repo = makeRepo();
    const audits = [];
    const auditLogRepository = { recordAuditLog: vi.fn(async (e) => audits.push(e)) };
    const service = createRecipeService({ recipeRepository: repo, auditLogRepository });

    for (const user of [BRANCH_OPS_SG, ACCOUNTANT_SG]) {
      await expect(
        service.createRecipe({
          authUser: user,
          payload: { branch_id: 1, product_id: 1, name: "X", items: [{ ingredient_id: 1, quantity_per_batch: 1 }] },
        }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      await expect(
        service.updateRecipe({ authUser: user, recipeId: 501, payload: { name: "Sửa" } }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
    }
    expect(audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toHaveLength(4);
  });

  it("SALE_CSKH xem danh sách định mức → 403 AUTH-002 + AUTH_DENIED", async () => {
    const repo = makeRepo();
    const audits = [];
    const auditLogRepository = { recordAuditLog: vi.fn(async (e) => audits.push(e)) };
    const service = createRecipeService({ recipeRepository: repo, auditLogRepository });

    await expect(
      service.listRecipes({ authUser: SALE_SG, query: {} }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(audits[0].actionType).toBe(AUDIT_ACTIONS.AUTH_DENIED);
  });

  it("BRANCH_OPS/ACCOUNTANT chỉ xem đúng chi nhánh mình; xem chéo chi nhánh → 403 AUTH-002", async () => {
    const repo = makeRepo();
    const service = createRecipeService({ recipeRepository: repo });

    const ok = await service.listRecipes({ authUser: BRANCH_OPS_SG, query: {} });
    expect(ok.data).toHaveLength(1);
    expect(repo.listRecipes).toHaveBeenCalledWith(
      expect.objectContaining({ branchId: null, isGlobal: false, branchIds: ["1"] }),
    );

    await expect(
      service.listRecipes({ authUser: ACCOUNTANT_SG, query: { branchId: 2 } }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    const crossRepo = makeRepo({
      findRecipeById: vi.fn(async () => ({ id: 501, branch_id: 2, name: "BL" })),
    });
    const crossService = createRecipeService({ recipeRepository: crossRepo });
    await expect(
      crossService.getRecipeById({ authUser: BRANCH_OPS_SG, recipeId: 501 }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
  });

  it("sửa trực tiếp định mức (5A): cập nhật đường 0.8→0.7, xóa mềm dòng cũ và ghi RECIPE_UPDATED", async () => {
    const repo = makeRepo();
    const audits = [];
    const auditLogRepository = { recordAuditLog: vi.fn(async (e) => audits.push(e)) };
    const service = createRecipeService({ recipeRepository: repo, auditLogRepository });

    const res = await service.updateRecipe({
      authUser: ADMIN,
      recipeId: 501,
      payload: { items: [{ ingredient_id: 1, quantity_per_batch: 0.7 }] },
    });
    expect(res.id).toBe(501);
    expect(repo.softDeleteRecipeItems).toHaveBeenCalledWith(501, { tx: true });
    expect(repo.insertRecipeItems).toHaveBeenCalledWith(
      501,
      [{ ingredientId: 1, quantityPerBatch: 0.7 }],
      { tx: true },
    );
    expect(audits[0]).toMatchObject({
      actionType: AUDIT_ACTIONS.RECIPE_UPDATED,
      entityId: 501,
      branchId: 1,
    });
  });

  it("validate: chuẩn <= 0 / lượng <= 0 → VAL-003; trùng nguyên liệu hoặc thiếu items → BIZ-026", async () => {
    const repo = makeRepo();
    const service = createRecipeService({ recipeRepository: repo });

    await expect(
      service.createRecipe({
        authUser: ADMIN,
        payload: { branch_id: 1, product_id: 1, name: "X", standard_output_quantity: 0, items: [{ ingredient_id: 1, quantity_per_batch: 1 }] },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    await expect(
      service.createRecipe({
        authUser: ADMIN,
        payload: { branch_id: 1, product_id: 1, name: "X", items: [{ ingredient_id: 1, quantity_per_batch: 0 }] },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    await expect(
      service.createRecipe({
        authUser: ADMIN,
        payload: { branch_id: 1, product_id: 1, name: "X", items: [] },
      }),
    ).rejects.toMatchObject({ code: "BIZ-026" });

    await expect(
      service.createRecipe({
        authUser: ADMIN,
        payload: {
          branch_id: 1,
          product_id: 1,
          name: "X",
          items: [
            { ingredient_id: 1, quantity_per_batch: 1 },
            { ingredient_id: 1, quantity_per_batch: 2 },
          ],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-026" });
  });

  it("trùng định mức active cùng (chi nhánh, sản phẩm) → 409 BIZ-025", async () => {
    const pgErr = Object.assign(new Error("duplicate"), { code: "23505" });
    const repo = makeRepo({ insertRecipe: vi.fn(async () => { throw pgErr; }) });
    const service = createRecipeService({ recipeRepository: repo });
    await expect(
      service.createRecipe({
        authUser: ADMIN,
        payload: { branch_id: 1, product_id: 1, name: "Mẻ chuẩn 63 hũ", items: [{ ingredient_id: 1, quantity_per_batch: 1 }] },
      }),
    ).rejects.toMatchObject({ code: "BIZ-025" });
  });
});
