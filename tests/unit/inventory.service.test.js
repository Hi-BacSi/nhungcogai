import { describe, expect, it } from "vitest";

import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  addDaysToYmd,
  formatLocalDateYmd,
} from "../../src/api/services/batch.service.js";
import {
  classifyExpiryStatus,
  computeDaysRemaining,
  createInventoryService,
} from "../../src/api/services/inventory.service.js";

function makeAuthUser(id, roleCode, scopeType = SCOPE_TYPES.GLOBAL, branchId = null) {
  return {
    id,
    username: `user${id}@local`,
    full_name: `User ${id}`,
    assignments: [{ role_code: roleCode, scope_type: scopeType, branch_id: branchId }],
  };
}

const ADMIN = makeAuthUser(1, ROLES.ADMIN);
const ACCOUNTANT = makeAuthUser(5, ROLES.ACCOUNTANT);
const BRANCH_OPS_SG = makeAuthUser(3, ROLES.BRANCH_OPS, SCOPE_TYPES.BRANCH, 1);
const SALE_SG = makeAuthUser(2, ROLES.SALE_CSKH, SCOPE_TYPES.BRANCH, 1);
const MULTI_ROLE_SG_BL = {
  id: 20,
  username: "multi.sg.bl@local",
  full_name: "Bếp SG kiêm Sale Bảo Lộc",
  assignments: [
    { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
    { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
  ],
};

const DAY_MS = 86400000;

/** Mốc cố định 10:00 sáng 19/12/2026 giờ Việt Nam. */
const FIXED_NOW = new Date("2026-12-19T10:00:00+07:00");

function isoFromNow(offsetDays, nowMs = Date.now()) {
  return new Date(nowMs + offsetDays * DAY_MS).toISOString();
}

/**
 * Tạo 5 lô mẫu giống seed (3 lô còn hàng + 1 lô đã bán hết + 1 lô quá hạn)
 * với `expires_at` tương đối theo thời điểm hiện tại.
 */
function buildSeedLikeRows(nowMs = Date.now()) {
  const base = {
    branch_id: 1,
    branch_code: "SG",
    branch_name: "Sài Gòn",
    product_id: 1,
    product_name: "Sữa chua nếp cẩm",
    shelf_life_days: 9,
    expiring_soon_days: 2,
    funding_source: "BRANCH_FUND",
    purchase_note: null,
  };
  return [
    {
      ...base,
      id: 101,
      batch_code: "SG-20261206-01",
      cooked_date: "2026-12-06",
      expires_at: isoFromNow(-3, nowMs),
      initial_quantity: 64,
      remaining_quantity: 5,
      ingredient_cost_vnd: 250000,
      unit_actual_cost_vnd: 3906,
    },
    {
      ...base,
      id: 102,
      batch_code: "SG-20261210-01",
      cooked_date: "2026-12-10",
      expires_at: isoFromNow(1, nowMs),
      initial_quantity: 64,
      remaining_quantity: 10,
      ingredient_cost_vnd: 254000,
      unit_actual_cost_vnd: 3969,
    },
    {
      ...base,
      id: 103,
      batch_code: "SG-20261212-01",
      cooked_date: "2026-12-12",
      expires_at: isoFromNow(3, nowMs),
      initial_quantity: 50,
      remaining_quantity: 0,
      ingredient_cost_vnd: 200000,
      unit_actual_cost_vnd: 4000,
    },
    {
      ...base,
      id: 104,
      batch_code: "SG-20261217-01",
      cooked_date: "2026-12-17",
      expires_at: isoFromNow(8, nowMs),
      initial_quantity: 64,
      remaining_quantity: 50,
      ingredient_cost_vnd: 250000,
      unit_actual_cost_vnd: 3906,
    },
    {
      ...base,
      id: 105,
      batch_code: "SG-20261218-01",
      cooked_date: "2026-12-18",
      expires_at: isoFromNow(9, nowMs),
      initial_quantity: 64,
      remaining_quantity: 43,
      ingredient_cost_vnd: 260000,
      unit_actual_cost_vnd: 4063,
      funding_source: "EXTERNAL_OUT_OF_POCKET",
    },
  ];
}

/** Repository giả lập đúng ngữ nghĩa SQL: summary không lọc theo chip trạng thái. */
function createMemoryInventoryRepo(rows, { nowMs = Date.now() } = {}) {
  const calls = [];
  const repo = {
    async listInventoryBatches(params) {
      calls.push(params);
      const product = (row) => row.expiring_soon_days ?? 2;
      const baseRows = rows.filter((row) => {
        if (params.branchId != null) {
          if (Number(row.branch_id) !== Number(params.branchId)) return false;
        } else if (!params.isGlobal) {
          if (!(params.branchIds ?? []).includes(String(row.branch_id))) return false;
        }
        if (params.productId != null && Number(row.product_id) !== Number(params.productId)) {
          return false;
        }
        if (params.q && !String(row.batch_code).toLowerCase().includes(params.q.toLowerCase())) {
          return false;
        }
        const ms = Date.parse(row.expires_at);
        return (
          ms >= Date.parse(params.fromIso) && ms < Date.parse(params.toExclusiveIso)
        );
      });

      if (rows.length > 0 && baseRows.length === 0 && params.emptyScope) {
        return {
          data: [],
          total: 0,
          summary: {
            available_quantity: 0,
            expiring_soon_quantity: 0,
            expired_quantity: 0,
          },
        };
      }

      const summary = {
        available_quantity: 0,
        expiring_soon_quantity: 0,
        expired_quantity: 0,
      };
      for (const row of baseRows) {
        const expiresMs = Date.parse(row.expires_at);
        const days = Math.floor(
          (Date.parse(`${formatLocalDateYmd(new Date(expiresMs))}T00:00:00Z`) -
            Date.parse(`${formatLocalDateYmd(new Date(nowMs))}T00:00:00Z`)) /
            DAY_MS,
        );
        if (expiresMs > nowMs) {
          summary.available_quantity += row.remaining_quantity;
          if (days <= product(row)) summary.expiring_soon_quantity += row.remaining_quantity;
        } else {
          summary.expired_quantity += row.remaining_quantity;
        }
      }

      let listRows = baseRows;
      if (!params.includeEmpty) {
        listRows = listRows.filter((row) => row.remaining_quantity > 0);
      }
      if (Array.isArray(params.statuses) && params.statuses.length > 0) {
        const set = new Set(params.statuses);
        listRows = listRows.filter((row) =>
          set.has(classifyExpiryStatus(row.expires_at, product(row), new Date(nowMs))),
        );
      }
      listRows = [...listRows].sort((a, b) => {
        const diff = Date.parse(a.expires_at) - Date.parse(b.expires_at);
        return diff !== 0 ? diff : a.id - b.id;
      });
      const total = listRows.length;
      const offset = (params.page - 1) * params.limit;
      return {
        data: listRows.slice(offset, offset + params.limit),
        total,
        summary,
      };
    },
  };
  return { repo, calls };
}

function buildService(rows = [], options = {}) {
  const { repo, calls } = createMemoryInventoryRepo(rows, options);
  return { service: createInventoryService({ inventoryRepository: repo }), calls };
}

async function expectAppError(promise, code) {
  await expect(promise).rejects.toMatchObject({ code, isAppError: true });
}

describe("Checklist UC-06 · Nghiệp vụ tồn kho FEFO (Unit)", () => {
  it("tính days_remaining theo ngày lịch Asia/Ho_Chi_Minh (UTC+7) kể cả quanh mốc 0h", () => {
    expect(computeDaysRemaining("2026-12-19T23:59:59+07:00", FIXED_NOW)).toBe(0);
    expect(computeDaysRemaining("2026-12-20T23:59:59+07:00", FIXED_NOW)).toBe(1);
    expect(computeDaysRemaining("2026-12-16T23:59:59+07:00", FIXED_NOW)).toBe(-3);
    // 17:30 UTC ngày 19/12 = 00:30 ngày 20/12 giờ Việt Nam → còn 1 ngày lịch.
    expect(computeDaysRemaining("2026-12-19T17:30:00Z", FIXED_NOW)).toBe(1);
  });

  it("phân loại CON_HAN / SAP_HET_HAN / DA_QUA_HAN đúng biên expiring_soon_days", () => {
    expect(classifyExpiryStatus("2026-12-19T09:59:59+07:00", 2, FIXED_NOW)).toBe("DA_QUA_HAN");
    expect(classifyExpiryStatus("2026-12-19T10:00:00+07:00", 2, FIXED_NOW)).toBe("DA_QUA_HAN");
    expect(classifyExpiryStatus("2026-12-19T23:59:59+07:00", 2, FIXED_NOW)).toBe("SAP_HET_HAN");
    expect(classifyExpiryStatus("2026-12-21T23:59:59+07:00", 2, FIXED_NOW)).toBe("SAP_HET_HAN");
    expect(classifyExpiryStatus("2026-12-22T23:59:59+07:00", 2, FIXED_NOW)).toBe("CON_HAN");
    expect(classifyExpiryStatus("2026-12-21T23:59:59+07:00", 0, FIXED_NOW)).toBe("CON_HAN");
  });

  it("TC-28: summary loại lô quá hạn khỏi Tồn khả dụng (5 + 10 + 20 = 35; khả dụng 30 hộp)", async () => {
    const nowMs = Date.now();
    const rows = [
      {
        id: 1,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-A",
        expires_at: isoFromNow(-1, nowMs),
        remaining_quantity: 5,
        expiring_soon_days: 2,
      },
      {
        id: 2,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-B",
        expires_at: isoFromNow(1, nowMs),
        remaining_quantity: 10,
        expiring_soon_days: 2,
      },
      {
        id: 3,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-C",
        expires_at: isoFromNow(7, nowMs),
        remaining_quantity: 20,
        expiring_soon_days: 2,
      },
    ];
    const { service } = buildService(rows);
    const res = await service.listInventoryBatches({
      authUser: ADMIN,
      query: { includeEmpty: false },
    });
    expect(res.summary).toEqual({
      available_quantity: 30,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });
    expect(res.data).toHaveLength(3);
    expect(res.data[0].expiry_status).toBe("DA_QUA_HAN");
    expect(res.data[1].expiry_status).toBe("SAP_HET_HAN");
    expect(res.data[2].expiry_status).toBe("CON_HAN");
  });

  it("khớp số tính tay trên seed SG: 103 / 10 / 5 hộp, giá trị tồn khả dụng 409.699 đ", async () => {
    const rows = buildSeedLikeRows();
    const { service } = buildService(rows);
    const res = await service.listInventoryBatches({
      authUser: ADMIN,
      query: { includeEmpty: false },
    });

    expect(res.summary).toEqual({
      available_quantity: 103,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });
    // Mặc định ẩn lô remaining_quantity = 0 → còn 4 lô theo thứ tự FEFO.
    expect(res.data.map((row) => row.batch_code)).toEqual([
      "SG-20261206-01",
      "SG-20261210-01",
      "SG-20261217-01",
      "SG-20261218-01",
    ]);
    expect(res.meta).toEqual({ page: 1, limit: 20, total: 4, total_pages: 1 });

    const availableValue = res.data
      .filter((row) => row.expiry_status !== "DA_QUA_HAN")
      .reduce((sum, row) => sum + row.remaining_quantity * row.unit_actual_cost_vnd, 0);
    expect(availableValue).toBe(409699);

    const expiredValue = res.data
      .filter((row) => row.expiry_status === "DA_QUA_HAN")
      .reduce((sum, row) => sum + row.remaining_quantity * row.unit_actual_cost_vnd, 0);
    expect(expiredValue).toBe(19530);
  });

  it("include_empty=true hiện đủ 5 lô FEFO nhưng summary không đổi (103 / 10 / 5)", async () => {
    const rows = buildSeedLikeRows();
    const { service } = buildService(rows);
    const res = await service.listInventoryBatches({
      authUser: BRANCH_OPS_SG,
      query: { includeEmpty: true },
    });

    expect(res.data.map((row) => row.batch_code)).toEqual([
      "SG-20261206-01",
      "SG-20261210-01",
      "SG-20261212-01",
      "SG-20261217-01",
      "SG-20261218-01",
    ]);
    expect(res.data[2].remaining_quantity).toBe(0);
    expect(res.data[2].expiry_status).toBe("CON_HAN");
    expect(res.summary).toEqual({
      available_quantity: 103,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });
  });

  it("lọc chip status chỉ đổi danh sách, không đổi summary (điểm chốt 3)", async () => {
    const rows = buildSeedLikeRows();
    const { service } = buildService(rows);
    const res = await service.listInventoryBatches({
      authUser: ADMIN,
      query: { statuses: ["SAP_HET_HAN"] },
    });
    expect(res.data.map((row) => row.batch_code)).toEqual(["SG-20261210-01"]);
    expect(res.meta.total).toBe(1);
    expect(res.summary).toEqual({
      available_quantity: 103,
      expiring_soon_quantity: 10,
      expired_quantity: 5,
    });
  });

  it("chi nhánh BL chưa có lô → data rỗng, total 0, summary toàn 0 (TC-31)", async () => {
    const rows = buildSeedLikeRows();
    const { service } = buildService(rows);
    const res = await service.listInventoryBatches({
      authUser: ADMIN,
      query: { branchId: 2 },
    });
    expect(res.data).toEqual([]);
    expect(res.meta).toEqual({ page: 1, limit: 20, total: 0, total_pages: 0 });
    expect(res.summary).toEqual({
      available_quantity: 0,
      expiring_soon_quantity: 0,
      expired_quantity: 0,
    });
  });

  it("TC-30: SALE_CSKH không có key ingredient_cost_vnd / unit_actual_cost_vnd kể cả khi truyền fields", async () => {
    const rows = buildSeedLikeRows();
    const { service } = buildService(rows);

    const resSale = await service.listInventoryBatches({
      authUser: SALE_SG,
      query: {},
    });
    for (const row of resSale.data) {
      expect(row).not.toHaveProperty("ingredient_cost_vnd");
      expect(row).not.toHaveProperty("unit_actual_cost_vnd");
      expect(row).toHaveProperty("remaining_quantity");
      expect(row).toHaveProperty("expiry_status");
    }

    const resSaleFields = await service.listInventoryBatches({
      authUser: SALE_SG,
      query: { fields: ["batch_code", "unit_actual_cost_vnd", "ingredient_cost_vnd"] },
    });
    for (const row of resSaleFields.data) {
      expect(row).toEqual({ batch_code: expect.any(String) });
    }
  });

  it("ADMIN / ACCOUNTANT / BRANCH_OPS vẫn nhận đủ 2 trường giá vốn", async () => {
    const rows = buildSeedLikeRows();
    for (const authUser of [ADMIN, ACCOUNTANT, BRANCH_OPS_SG]) {
      const { service } = buildService(rows);
      const res = await service.listInventoryBatches({ authUser, query: {} });
      expect(res.data[0].ingredient_cost_vnd).toBe(250000);
      expect(res.data[0].unit_actual_cost_vnd).toBe(3906);
    }
  });

  it("TD-018: tài khoản kiêm BRANCH_OPS SG + SALE_CSKH BL chỉ thấy giá vốn dòng SG, ẩn giá vốn dòng BL", async () => {
    const rows = [
      ...buildSeedLikeRows(),
      {
        id: 201,
        branch_id: 2,
        branch_code: "BL",
        branch_name: "Bảo Lộc",
        product_id: 1,
        product_name: "Sữa chua nếp cẩm",
        shelf_life_days: 9,
        expiring_soon_days: 2,
        funding_source: "BRANCH_FUND",
        purchase_note: null,
        batch_code: "BL-20261218-01",
        cooked_date: "2026-12-18",
        expires_at: isoFromNow(8),
        initial_quantity: 40,
        remaining_quantity: 30,
        ingredient_cost_vnd: 180000,
        unit_actual_cost_vnd: 4500,
      },
    ];
    const { service } = buildService(rows);
    const res = await service.listInventoryBatches({ authUser: MULTI_ROLE_SG_BL, query: {} });
    const sgRow = res.data.find((row) => Number(row.branch_id) === 1);
    const blRow = res.data.find((row) => Number(row.branch_id) === 2);

    expect(sgRow).toBeTruthy();
    expect(sgRow.ingredient_cost_vnd).toBe(250000);
    expect(sgRow.unit_actual_cost_vnd).toBe(3906);

    expect(blRow).toBeTruthy();
    expect(blRow).not.toHaveProperty("ingredient_cost_vnd");
    expect(blRow).not.toHaveProperty("unit_actual_cost_vnd");
  });

  it("TC-29: chặn chéo chi nhánh BRANCH_OPS/SALE_CSKH truyền branch_id=2 → AUTH-002", async () => {
    const rows = buildSeedLikeRows();
    for (const authUser of [BRANCH_OPS_SG, SALE_SG]) {
      const { service, calls } = buildService(rows);
      await expectAppError(
        service.listInventoryBatches({ authUser, query: { branchId: 2 } }),
        "AUTH-002",
      );
      expect(calls).toHaveLength(0);
    }
  });

  it("khoảng ngày mặc định hôm nay−30 → hôm nay+30 theo UTC+7 và chặn from>to / >366 ngày → VAL-005", async () => {
    const rows = buildSeedLikeRows();
    const { service, calls } = buildService(rows);

    await service.listInventoryBatches({ authUser: ADMIN, query: {} });
    const today = formatLocalDateYmd(new Date());
    expect(calls[0].fromIso).toBe(`${addDaysToYmd(today, -30)}T00:00:00+07:00`);
    expect(calls[0].toExclusiveIso).toBe(`${addDaysToYmd(today, 31)}T00:00:00+07:00`);

    await expectAppError(
      service.listInventoryBatches({
        authUser: ADMIN,
        query: { from: "2026-12-31", to: "2026-12-01" },
      }),
      "VAL-005",
    );
    await expectAppError(
      service.listInventoryBatches({
        authUser: ADMIN,
        query: { from: "2024-01-01", to: "2026-12-31" },
      }),
      "VAL-005",
    );
  });
});
