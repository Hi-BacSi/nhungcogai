import { describe, expect, it } from "vitest";

import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  addDaysToYmd,
  computeExpiresAtIso,
  createBatchService,
  formatLocalDateYmd,
  normalizeDateRange,
} from "../../src/api/services/batch.service.js";

const PRODUCT = {
  id: 1,
  name: "Sữa chua nếp cẩm",
  shelf_life_days: 9,
  unit_ref_cost_vnd: 4500,
  status: "ACTIVE",
};

const BRANCH_SG = { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" };
const BRANCH_BL = { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED" };

function makeAuthUser(id, roleCode, scopeType = SCOPE_TYPES.GLOBAL, branchId = null) {
  return {
    id,
    username: `user${id}@local`,
    full_name: `User ${id}`,
    assignments: [{ role_code: roleCode, scope_type: scopeType, branch_id: branchId }],
  };
}

const BRANCH_OPS_SG = makeAuthUser(3, ROLES.BRANCH_OPS, SCOPE_TYPES.BRANCH, 1);
const ADMIN = makeAuthUser(1, ROLES.ADMIN);
const ACCOUNTANT = makeAuthUser(5, ROLES.ACCOUNTANT);

function createMemoryBatchRepo(overrides = {}) {
  const state = {
    batches: [],
    branches: [BRANCH_SG, BRANCH_BL],
    products: [PRODUCT],
  };

  const repo = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async listBatches() {
      return { data: state.batches, total: state.batches.length };
    },
    async findBranchById(id) {
      return state.branches.find((branch) => branch.id === Number(id)) ?? null;
    },
    async findProductById(id) {
      return state.products.find((product) => product.id === Number(id)) ?? null;
    },
    async generateBatchCode(branchCode, cookedDateYmd) {
      const prefix = `${branchCode}-${cookedDateYmd.replace(/-/g, "")}-`;
      const same = state.batches.filter((batch) => batch.batch_code.startsWith(prefix));
      return `${prefix}${String(same.length + 1).padStart(2, "0")}`;
    },
    async insertBatch(payload) {
      const row = {
        id: state.batches.length + 100,
        branch_id: payload.branchId,
        product_id: payload.productId,
        created_by_user_id: payload.createdByUserId,
        batch_code: payload.batchCode,
        cooked_date: payload.cookedDate,
        expires_at: payload.expiresAt,
        initial_quantity: payload.initialQuantity,
        remaining_quantity: payload.remainingQuantity,
        ingredient_cost_vnd: payload.ingredientCostVnd,
        unit_actual_cost_vnd: payload.unitActualCostVnd,
        funding_source: payload.fundingSource,
        purchase_note: payload.purchaseNote,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.batches.push(row);
      return row;
    },
    ...overrides,
  };

  return { repo, state };
}

function buildService(overrides) {
  const { repo, state } = createMemoryBatchRepo(overrides);
  return { service: createBatchService({ batchRepository: repo }), state };
}

function basePayload(overrides = {}) {
  return {
    product_id: 1,
    cooked_date: "2026-12-12",
    initial_quantity: 64,
    ingredient_cost_vnd: 250000,
    funding_source: "BRANCH_FUND",
    purchase_note: "Bách Hóa Xanh Nguyễn Đình Chiểu",
    ...overrides,
  };
}

async function expectAppError(promise, code) {
  await expect(promise).rejects.toMatchObject({ code, isAppError: true });
}

describe("Checklist UC-04 · Nghiệp vụ mẻ nấu và nhập lô (Unit)", () => {
  it("tính giá vốn 250.000 ÷ 64 = 3.906 đ/hộp và hạn dùng 21/12/2026 23:59:59+07:00", async () => {
    const { service, state } = buildService();
    const created = await service.createBatch({
      authUser: BRANCH_OPS_SG,
      payload: basePayload(),
    });

    expect(created.unit_actual_cost_vnd).toBe(3906);
    expect(created.expires_at).toBe("2026-12-21T23:59:59+07:00");
    expect(created.batch_code).toBe("SG-20261212-01");
    expect(created.remaining_quantity).toBe(64);
    expect(created.branch_name).toBe("Sài Gòn");
    expect(created.product_name).toBe("Sữa chua nếp cẩm");
    expect(state.batches).toHaveLength(1);
  });

  it("tính giá vốn 260.000 ÷ 64 = 4.063 đ/hộp và cộng dồn mã lô -02 khi gửi lần hai", async () => {
    const { service, state } = buildService();
    await service.createBatch({ authUser: BRANCH_OPS_SG, payload: basePayload() });
    const second = await service.createBatch({
      authUser: BRANCH_OPS_SG,
      payload: basePayload({ ingredient_cost_vnd: 260000 }),
    });

    expect(second.unit_actual_cost_vnd).toBe(4063);
    expect(second.batch_code).toBe("SG-20261212-02");
    expect(state.batches).toHaveLength(2);
  });

  it("trả VAL-003 khi số lượng hoặc chi phí nguyên liệu ≤ 0", async () => {
    const { service } = buildService();
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ initial_quantity: 0 }),
      }),
      "VAL-003",
    );
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ ingredient_cost_vnd: 0 }),
      }),
      "VAL-003",
    );
  });

  it("trả VAL-003 khi giá vốn thực tế làm tròn xuống dưới 1 đồng/hộp (10 đ ÷ 64)", async () => {
    const { service, state } = buildService();
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ ingredient_cost_vnd: 10 }),
      }),
      "VAL-003",
    );
    expect(state.batches).toHaveLength(0);
  });

  it("trả VAL-004 khi ngày nấu nằm trong tương lai theo giờ Việt Nam", async () => {
    const { service } = buildService();
    const tomorrow = addDaysToYmd(formatLocalDateYmd(), 1);
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ cooked_date: tomorrow }),
      }),
      "VAL-004",
    );
  });

  it("trả BIZ-003 khi chi nhánh chưa khai trương và APP-002 khi không tồn tại", async () => {
    const { service } = buildService();
    await expectAppError(
      service.createBatch({
        authUser: ADMIN,
        payload: basePayload({ branch_id: 2 }),
      }),
      "BIZ-003",
    );
    await expectAppError(
      service.createBatch({
        authUser: ADMIN,
        payload: basePayload({ branch_id: 99 }),
      }),
      "APP-002",
    );
  });

  it("trả 400 VAL-001 khi sản phẩm đã Ngưng bán và APP-002 khi sản phẩm không tồn tại", async () => {
    const { service } = buildService({
      async findProductById(id) {
        if (Number(id) === 1) return { ...PRODUCT, status: "DISCONTINUED" };
        return null;
      },
    });
    await expectAppError(
      service.createBatch({ authUser: BRANCH_OPS_SG, payload: basePayload() }),
      "VAL-001",
    );
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ product_id: 77 }),
      }),
      "APP-002",
    );
  });

  it("khóa cứng chi nhánh BRANCH_OPS và chặn ADMIN thiếu branch_id, ACCOUNTANT tạo mẻ", async () => {
    const { service, state } = buildService();

    const created = await service.createBatch({
      authUser: BRANCH_OPS_SG,
      payload: basePayload(),
    });
    expect(created.branch_id).toBe(1);

    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ branch_id: 2 }),
      }),
      "AUTH-002",
    );
    await expectAppError(
      service.createBatch({ authUser: ADMIN, payload: basePayload() }),
      "VAL-001",
    );
    await expectAppError(
      service.createBatch({ authUser: ACCOUNTANT, payload: basePayload({ branch_id: 1 }) }),
      "AUTH-002",
    );
    expect(state.batches).toHaveLength(1);
  });

  it("VALID: from > to hoặc khoảng quá 366 ngày trả VAL-005", () => {
    expect(() => normalizeDateRange("2026-12-20", "2026-12-10")).toThrowError(
      expect.objectContaining({ code: "VAL-005" }),
    );
    expect(() => normalizeDateRange("2025-01-01", "2026-12-31")).toThrowError(
      expect.objectContaining({ code: "VAL-005" }),
    );
    expect(normalizeDateRange("2026-12-01", "2026-12-31")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("listBatches lọc theo fields và chặn BRANCH_OPS xem chi nhánh khác", async () => {
    const { service } = buildService({
      async listBatches() {
        return {
          data: [
            {
              id: 1,
              batch_code: "SG-20261212-01",
              branch_name: "Sài Gòn",
              product_name: "Sữa chua nếp cẩm",
              cooked_date: "2026-12-12",
              expires_at: "2026-12-21T23:59:59+07:00",
              initial_quantity: 64,
              remaining_quantity: 64,
              ingredient_cost_vnd: 250000,
              unit_actual_cost_vnd: 3906,
              funding_source: "BRANCH_FUND",
              purchase_note: null,
              branch_id: 1,
            },
          ],
          total: 1,
        };
      },
    });

    const scoped = await service.listBatches({
      authUser: BRANCH_OPS_SG,
      query: { from: "2026-12-01", to: "2026-12-31", fields: ["batch_code"] },
    });
    expect(scoped.data).toEqual([{ batch_code: "SG-20261212-01" }]);
    expect(scoped.meta).toEqual({ page: 1, limit: 20, total: 1, total_pages: 1 });

    await expectAppError(
      service.listBatches({
        authUser: BRANCH_OPS_SG,
        query: { branchId: 2, from: "2026-12-01", to: "2026-12-31" },
      }),
      "AUTH-002",
    );
  });

  it("helper ngày giờ: expires_at luôn rơi đúng 23:59:59+07:00 và cộng ngày không lệch múi giờ", () => {
    expect(computeExpiresAtIso("2026-12-12", 9)).toBe("2026-12-21T23:59:59+07:00");
    expect(addDaysToYmd("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDaysToYmd("2026-12-31", 1)).toBe("2027-01-01");
  });
});