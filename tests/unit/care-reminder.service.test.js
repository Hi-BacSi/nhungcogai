import { describe, it, expect, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createCareReminderRepository } from "../../src/api/repositories/care-reminder.repository.js";
import {
  calculateReminderDays,
  createCareReminderService,
  normalizeCareReminderDateRange,
} from "../../src/api/services/care-reminder.service.js";

function makeSaleUser(overrides = {}) {
  return {
    id: 2,
    full_name: "Sale X",
    assignments: [
      {
        role_code: ROLES.SALE_CSKH,
        scope_type: SCOPE_TYPES.BRANCH,
        branch_id: 1,
      },
    ],
    ...overrides,
  };
}

describe("UC-25 care-reminder.service — unit", () => {
  it("tính đúng 5 mốc số ngày nhắc theo số hộp trả tiền", () => {
    expect(calculateReminderDays(1)).toBe(3);
    expect(calculateReminderDays(2)).toBe(3);
    expect(calculateReminderDays(4)).toBe(3);
    expect(calculateReminderDays(5)).toBe(4);
    expect(calculateReminderDays(6)).toBe(5);
    expect(calculateReminderDays(10)).toBe(5);
    expect(calculateReminderDays(11)).toBe(6);
    expect(calculateReminderDays(19)).toBe(6);
    expect(calculateReminderDays(20)).toBe(7);
    expect(calculateReminderDays(25)).toBe(7);
  });

  it("quy đổi completedAt sang ngày Việt Nam (Asia/Ho_Chi_Minh) ở khung 00:00–06:59 sáng không lệch ngày", async () => {
    const careReminderRepository = {
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        care_status: "ACTIVE",
        has_active_monthly_plan: false,
      })),
      findActiveReminderBySourceOrderId: vi.fn(async () => null),
      sumOrderPaidQuantity: vi.fn(async () => 10),
      closePendingRemindersForCustomer: vi.fn(async () => []),
      insertCareReminder: vi.fn(async (data) => ({ id: 99, ...data })),
      linkSupersededReminders: vi.fn(async () => undefined),
    };
    const service = createCareReminderService({ careReminderRepository });

    // 2026-12-01T00:30:00+07:00 = 2026-11-30T17:30:00Z → ngày VN phải là 2026-12-01 → +5 ngày = 2026-12-06
    await service.syncReminderForCompletedOrder({
      order: { id: 50, branch_id: 1, customer_id: 10 },
      completedAt: "2026-12-01T00:30:00+07:00",
      client: { tx: true },
    });

    expect(careReminderRepository.insertCareReminder).toHaveBeenCalledWith(
      expect.objectContaining({
        dueDate: "2026-12-06",
        reminderDays: 5,
        paidBoxQuantity: 10,
      }),
      { tx: true },
    );
  });

  it("E2: bỏ qua khách vãng lai, khách Tạm dừng nhắc (PAUSED) và khách có gói tháng hoạt động", async () => {
    const careReminderRepository = {
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        care_status: "PAUSED",
        has_active_monthly_plan: false,
      })),
      sumOrderPaidQuantity: vi.fn(async () => 10),
      insertCareReminder: vi.fn(),
    };
    const service = createCareReminderService({ careReminderRepository });

    await service.syncReminderForCompletedOrder({
      order: { id: 50, branch_id: 1, customer_id: null },
      completedAt: "2026-12-01T10:00:00+07:00",
      client: {},
    });
    expect(careReminderRepository.lockCustomerCareState).not.toHaveBeenCalled();

    await service.syncReminderForCompletedOrder({
      order: { id: 51, branch_id: 1, customer_id: 10 },
      completedAt: "2026-12-01T10:00:00+07:00",
      client: {},
    });

    careReminderRepository.lockCustomerCareState.mockResolvedValueOnce({
      id: 10,
      care_owner_user_id: 2,
      care_status: "ACTIVE",
      has_active_monthly_plan: true,
    });
    await service.syncReminderForCompletedOrder({
      order: { id: 52, branch_id: 1, customer_id: 10 },
      completedAt: "2026-12-01T10:00:00+07:00",
      client: {},
    });

    expect(careReminderRepository.sumOrderPaidQuantity).not.toHaveBeenCalled();
    expect(careReminderRepository.insertCareReminder).not.toHaveBeenCalled();
  });

  it("E1: đóng nhắc cũ sang SUPERSEDED, tạo nhắc mới và nối superseded_by_reminder_id", async () => {
    const careReminderRepository = {
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        care_status: "ACTIVE",
        has_active_monthly_plan: false,
      })),
      findActiveReminderBySourceOrderId: vi.fn(async () => null),
      sumOrderPaidQuantity: vi.fn(async () => 10),
      closePendingRemindersForCustomer: vi.fn(async () => [77]),
      insertCareReminder: vi.fn(async (data) => ({ id: 88, ...data })),
      linkSupersededReminders: vi.fn(async () => undefined),
    };
    const service = createCareReminderService({ careReminderRepository });

    await service.syncReminderForCompletedOrder({
      order: { id: 51, branch_id: 1, customer_id: 10 },
      completedAt: "2026-12-03T10:00:00+07:00",
      client: { tx: true },
    });

    expect(careReminderRepository.closePendingRemindersForCustomer).toHaveBeenCalledWith(
      10,
      { tx: true },
    );
    expect(careReminderRepository.insertCareReminder).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: "2026-12-08", sourceOrderId: 51 }),
      { tx: true },
    );
    expect(careReminderRepository.linkSupersededReminders).toHaveBeenCalledWith(
      [77],
      88,
      { tx: true },
    );
  });

  it("E4: Sale & CSKH không phụ trách khách gọi chi tiết nhắc → 403 AUTH-002 và ghi AUTH_DENIED", async () => {
    const careReminderRepository = {
      findCareReminderById: vi.fn(async () => ({
        id: 99,
        branch_id: 1,
        assigned_sale_user_id: 7,
        customer_id: 10,
        status: "PENDING",
        due_date: "2026-12-06",
      })),
    };
    const auditLogRepository = { recordAuditLog: vi.fn(async () => undefined) };
    const service = createCareReminderService({ careReminderRepository, auditLogRepository });

    await expect(
      service.getCareReminderDetail({ authUser: makeSaleUser({ id: 2 }), reminderId: 99 }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    expect(auditLogRepository.recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 2,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType: "care_reminders",
        entityId: 99,
      }),
    );
  });

  it("VAL-005: from > to hoặc khoảng vượt 366 ngày bị chặn", () => {
    expect(() =>
      normalizeCareReminderDateRange("2026-12-10", "2026-12-01", new Date("2026-12-21T10:00:00+07:00")),
    ).toThrowError(expect.objectContaining({ code: "VAL-005" }));
    expect(() =>
      normalizeCareReminderDateRange("2025-01-01", "2026-12-01", new Date("2026-12-21T10:00:00+07:00")),
    ).toThrowError(expect.objectContaining({ code: "VAL-005" }));
  });

  it("insertCareReminder chỉ trả null khi 23505 trùng source_order_id; lỗi 23505 khác phải ném lại", async () => {
    const query = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error("dup source order"), {
          code: "23505",
          constraint: "uq_care_reminders_source_order_active",
        }),
      )
      .mockRejectedValueOnce(
        Object.assign(new Error("dup customer pending"), {
          code: "23505",
          constraint: "uq_care_reminders_customer_pending",
        }),
      );
    const repo = createCareReminderRepository({ pool: { query } });

    const first = await repo.insertCareReminder(
      {
        branchId: 1,
        customerId: 10,
        sourceOrderId: 50,
        assignedSaleUserId: 2,
        paidBoxQuantity: 10,
        reminderDays: 5,
        dueDate: "2026-12-06",
      },
      null,
    );
    expect(first).toBeNull();

    await expect(
      repo.insertCareReminder(
        {
          branchId: 1,
          customerId: 10,
          sourceOrderId: 51,
          assignedSaleUserId: 2,
          paidBoxQuantity: 10,
          reminderDays: 5,
          dueDate: "2026-12-08",
        },
        null,
      ),
    ).rejects.toMatchObject({
      code: "23505",
      constraint: "uq_care_reminders_customer_pending",
    });
  });
});
