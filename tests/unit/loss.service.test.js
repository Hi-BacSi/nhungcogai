import { describe, it, expect, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createLossService } from "../../src/api/services/loss.service.js";

function makeAuthUser(overrides = {}) {
  return {
    id: 3,
    full_name: "Bếp SG",
    assignments: [
      {
        role_code: ROLES.BRANCH_OPS,
        scope_type: SCOPE_TYPES.BRANCH,
        branch_id: 1,
      },
    ],
    ...overrides,
  };
}

describe("UC-07 loss.service — unit", () => {
  it("recordLoss validate hình thức (VAL-001, VAL-003) TRƯỚC khi mở withTransaction", async () => {
    const lossRepository = {
      withTransaction: vi.fn(),
    };
    const service = createLossService({ lossRepository });
    const authUser = makeAuthUser();

    await expect(
      service.recordLoss({
        authUser,
        payload: { production_batch_id: 0, quantity: 2, reason_code: "INTERNAL_CONSUMPTION" },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      service.recordLoss({
        authUser,
        payload: { production_batch_id: 1, quantity: 2, reason_code: "UNKNOWN_REASON" },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      service.recordLoss({
        authUser,
        payload: { production_batch_id: 1, quantity: 0, reason_code: "INTERNAL_CONSUMPTION" },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    await expect(
      service.recordLoss({
        authUser,
        payload: { production_batch_id: 1, quantity: -3, reason_code: "INTERNAL_CONSUMPTION" },
      }),
    ).rejects.toMatchObject({ code: "VAL-003" });

    expect(lossRepository.withTransaction).not.toHaveBeenCalled();
  });

  it("adjustLoss chặn thiếu note (BIZ-010) trước khi mở transaction", async () => {
    const lossRepository = { withTransaction: vi.fn() };
    const service = createLossService({ lossRepository });

    await expect(
      service.adjustLoss({
        authUser: makeAuthUser(),
        lossId: 1,
        payload: { quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: "   " },
      }),
    ).rejects.toMatchObject({ code: "BIZ-010" });
    expect(lossRepository.withTransaction).not.toHaveBeenCalled();
  });

  it("adjustLoss từ chối điều chỉnh lên dòng điều chỉnh (adjustment_of_loss_id !== null) → BIZ-014", async () => {
    const lossRepository = {
      withTransaction: vi.fn(async (fn) => fn({})),
      findLossById: vi.fn(async () => ({
        id: 5,
        branch_id: 1,
        production_batch_id: 10,
        adjustment_of_loss_id: 1,
      })),
    };
    const service = createLossService({ lossRepository });

    await expect(
      service.adjustLoss({
        authUser: makeAuthUser(),
        lossId: 5,
        payload: { quantity: -1, reason_code: "INTERNAL_CONSUMPTION", note: "Thử điều chỉnh chuỗi" },
      }),
    ).rejects.toMatchObject({ code: "BIZ-014" });
    expect(lossRepository.findBatchForUpdate).toBeUndefined();
  });

  it("adjustLoss chặn hoàn tồn lố quá tổng hao hụt gốc (currentNetQty + quantity < 0) → BIZ-014", async () => {
    const lossRepository = {
      withTransaction: vi.fn(async (fn) => fn({})),
      findLossById: vi.fn(async () => ({
        id: 1,
        branch_id: 1,
        production_batch_id: 10,
        product_id: 1,
        adjustment_of_loss_id: null,
        quantity: 2,
        unit_actual_cost_vnd: 4500,
        batch_code: "SG-20261212-01",
      })),
      findBatchForUpdate: vi.fn(async () => ({
        id: 10,
        branch_id: 1,
        initial_quantity: 64,
        remaining_quantity: 62,
      })),
      sumLossGroupQuantity: vi.fn(async () => 2),
    };
    const service = createLossService({ lossRepository });

    await expect(
      service.adjustLoss({
        authUser: makeAuthUser(),
        lossId: 1,
        payload: { quantity: -3, reason_code: "INTERNAL_CONSUMPTION", note: "Hoàn lố" },
      }),
    ).rejects.toMatchObject({ code: "BIZ-014" });
    expect(lossRepository.updateBatchRemaining).toBeUndefined();
  });

  it("recordLoss trừ tồn đúng, chụp unit_actual_cost_vnd và ghi audit_logs INVENTORY_LOSS_RECORDED", async () => {
    const client = { tx: true };
    const audits = [];
    const lossRepository = {
      withTransaction: vi.fn(async (fn) => fn(client)),
      findBatchForUpdate: vi.fn(async () => ({
        id: 10,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-20261212-01",
        initial_quantity: 64,
        remaining_quantity: 10,
        unit_actual_cost_vnd: 4500,
      })),
      updateBatchRemaining: vi.fn(async (_id, remaining) => ({ id: 10, remaining_quantity: remaining })),
      insertLoss: vi.fn(async (row) => ({
        id: 99,
        ...row,
        adjustment_of_loss_id: null,
        total_loss_value_vnd: row.quantity * row.unitActualCostVnd,
      })),
    };
    const auditLogRepository = {
      recordAuditLog: vi.fn(async (entry) => {
        audits.push(entry);
      }),
    };
    const service = createLossService({ lossRepository, auditLogRepository });

    const result = await service.recordLoss({
      authUser: makeAuthUser(),
      payload: {
        production_batch_id: 10,
        quantity: 2,
        reason_code: "INTERNAL_CONSUMPTION",
        note: "Người nhà lấy ăn",
      },
    });

    expect(lossRepository.updateBatchRemaining).toHaveBeenCalledWith(10, 8, client);
    expect(result.remaining_quantity_after).toBe(8);
    expect(result.estimated_loss_value_vnd).toBe(9000);
    expect(audits[0]).toMatchObject({
      actionType: AUDIT_ACTIONS.INVENTORY_LOSS_RECORDED,
      entityType: "inventory_losses",
      entityId: 99,
      branchId: 1,
    });
  });

  it("recordLoss chặn BRANCH_OPS ghi lô chi nhánh khác → AUTH-002", async () => {
    const lossRepository = {
      withTransaction: vi.fn(async (fn) => fn({})),
      findBatchForUpdate: vi.fn(async () => ({
        id: 11,
        branch_id: 2,
        initial_quantity: 10,
        remaining_quantity: 5,
        unit_actual_cost_vnd: 4500,
      })),
    };
    const service = createLossService({ lossRepository });

    await expect(
      service.recordLoss({
        authUser: makeAuthUser(),
        payload: { production_batch_id: 11, quantity: 1, reason_code: "EXPIRED_DISPOSAL" },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
  });

  it("TD-020: nếu updateBatchRemaining trả null thì dừng với BIZ-005, không chèn loss", async () => {
    const lossRepository = {
      withTransaction: vi.fn(async (fn) => fn({})),
      findBatchForUpdate: vi.fn(async () => ({
        id: 10,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-20261212-01",
        initial_quantity: 64,
        remaining_quantity: 10,
        unit_actual_cost_vnd: 4500,
      })),
      updateBatchRemaining: vi.fn(async () => null),
      insertLoss: vi.fn(),
    };
    const service = createLossService({ lossRepository });

    await expect(
      service.recordLoss({
        authUser: makeAuthUser(),
        payload: { production_batch_id: 10, quantity: 2, reason_code: "INTERNAL_CONSUMPTION" },
      }),
    ).rejects.toMatchObject({ code: "BIZ-005" });
    expect(lossRepository.insertLoss).not.toHaveBeenCalled();
  });
});
