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

describe("UC-26 care-reminder.service — Cập nhật kết quả chăm sóc (unit)", () => {
  function makeReminder(overrides = {}) {
    return {
      id: 50,
      branch_id: 1,
      customer_id: 10,
      source_order_id: 101,
      assigned_sale_user_id: 2,
      paid_box_quantity: 10,
      reminder_days: 5,
      due_date: "2026-12-21",
      status: "PENDING",
      customer_name: "Khách A",
      customer_phone: "0901111111",
      default_address: "1 Lê Lợi",
      customer_care_status: "ACTIVE",
      ...overrides,
    };
  }

  function makeRepo(overrides = {}) {
    return {
      withTransaction: vi.fn(async (fn) => fn({ tx: true })),
      findCareReminderById: vi.fn(async () => makeReminder()),
      canAccessReminder: vi.fn(() => true),
      lockCareReminderById: vi.fn(async () => makeReminder()),
      completeCareReminder: vi.fn(async () => ({
        id: 50,
        status: "COMPLETED",
        closed_at: "2026-12-21T14:00:00.000Z",
      })),
      insertFollowUpReminder: vi.fn(async (data) => ({
        id: 55,
        ...data,
        due_date: data.dueDate,
        status: "PENDING",
      })),
      pauseCustomerCare: vi.fn(async (customerId, reason) => ({
        id: customerId,
        care_status: "PAUSED",
        care_pause_reason: reason,
      })),
      resumeCustomerCare: vi.fn(async (customerId) => ({
        id: customerId,
        care_status: "ACTIVE",
        care_pause_reason: null,
      })),
      insertCustomerCareLog: vi.fn(async (data) => ({ id: 70, ...data })),
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        care_status: "ACTIVE",
        has_active_monthly_plan: false,
      })),
      listCustomerCareLogs: vi.fn(async () => ({ items: [{ id: 1, outcome_code: "REORDERED" }], total: 1 })),
      findCustomerCareProfile: vi.fn(async () => ({
        id: 10,
        full_name: "Khách A",
        phone: "0901111111",
        default_address: "1 Lê Lợi",
        loyalty_stamp_count: 2,
        care_owner_user_id: 2,
        care_owner_name: "Sale X",
        care_status: "ACTIVE",
        care_pause_reason: null,
        care_paused_at: null,
        has_active_monthly_plan: false,
        branch_ids: [1],
        latest_branch_id: 1,
      })),
      findPendingReminderByCustomerId: vi.fn(async () => null),
      ...overrides,
    };
  }

  it("REORDERED: đóng nhắc, lưu log và trả create_order_prefill cho chuyển nhanh UC-09", async () => {
    const repo = makeRepo();
    const audit = { recordAuditLog: vi.fn(async () => undefined) };
    const service = createCareReminderService({ careReminderRepository: repo, auditLogRepository: audit });

    const res = await service.recordCareOutcome({
      authUser: makeSaleUser({ id: 2 }),
      reminderId: 50,
      payload: { outcome_code: "REORDERED", note: "  Khách hẹn giao chiều  " },
      now: new Date("2026-12-21T10:00:00+07:00"),
    });

    expect(repo.completeCareReminder).toHaveBeenCalledWith(50, { tx: true });
    expect(repo.insertCustomerCareLog).toHaveBeenCalledWith(
      expect.objectContaining({
        outcomeCode: "REORDERED",
        note: "Khách hẹn giao chiều",
        nextFollowUpDate: null,
      }),
      { tx: true },
    );
    expect(res.create_order_prefill).toEqual({
      customer_id: 10,
      customer_phone: "0901111111",
      customer_name: "Khách A",
      default_address: "1 Lê Lợi",
    });
    expect(res.customer_care_status).toBe("ACTIVE");
    expect(audit.recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ actionType: AUDIT_ACTIONS.CARE_OUTCOME_RECORDED }),
      { tx: true },
    );
  });

  it("STILL_HAS_STOCK: tạo nhắc nối tiếp đúng ngày & số ngày chờ", async () => {
    const repo = makeRepo();
    const service = createCareReminderService({ careReminderRepository: repo });

    const res = await service.recordCareOutcome({
      authUser: makeSaleUser({ id: 2 }),
      reminderId: 50,
      payload: { outcome_code: "STILL_HAS_STOCK", next_follow_up_date: "2026-12-23" },
      now: new Date("2026-12-21T00:30:00+07:00"),
    });

    expect(repo.insertFollowUpReminder).toHaveBeenCalledWith(
      expect.objectContaining({
        parentReminderId: 50,
        dueDate: "2026-12-23",
        reminderDays: 2,
      }),
      { tx: true },
    );
    expect(res.follow_up_reminder?.id).toBe(55);
    expect(res.create_order_prefill).toBeNull();
  });

  it("TASTE_MISMATCH: bắt buộc lý do, chuyển PAUSED và ghi CUSTOMER_CARE_PAUSED", async () => {
    const repo = makeRepo();
    const audit = { recordAuditLog: vi.fn(async () => undefined) };
    const service = createCareReminderService({ careReminderRepository: repo, auditLogRepository: audit });

    const res = await service.recordCareOutcome({
      authUser: makeSaleUser({ id: 2 }),
      reminderId: 50,
      payload: { outcome_code: "TASTE_MISMATCH", taste_reason: " chua quá " },
      now: new Date("2026-12-21T10:00:00+07:00"),
    });

    expect(repo.pauseCustomerCare).toHaveBeenCalledWith(10, "chua quá", { tx: true });
    expect(res.customer_care_status).toBe("PAUSED");
    expect(audit.recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ actionType: AUDIT_ACTIONS.CUSTOMER_CARE_PAUSED, entityId: 10 }),
      { tx: true },
    );
  });

  it("UNREACHABLE: mặc định dời +1 ngày theo giờ Việt Nam khi không truyền ngày", async () => {
    const repo = makeRepo();
    const service = createCareReminderService({ careReminderRepository: repo });

    // 2026-12-21T00:30:00+07:00 = 2026-12-20T17:30:00Z -> ngày VN 2026-12-21 -> +1 = 2026-12-22
    await service.recordCareOutcome({
      authUser: makeSaleUser({ id: 2 }),
      reminderId: 50,
      payload: { outcome_code: "UNREACHABLE" },
      now: new Date("2026-12-21T00:30:00+07:00"),
    });

    expect(repo.insertFollowUpReminder).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: "2026-12-22", reminderDays: 1 }),
      { tx: true },
    );
  });

  it("E1/E2/E3: bỏ trống outcome_code (VAL-001), ngày ≤ hôm nay (VAL-004), thiếu lý do (BIZ-010)", async () => {
    const repo = makeRepo();
    const service = createCareReminderService({ careReminderRepository: repo });
    const now = new Date("2026-12-21T10:00:00+07:00");

    await expect(
      service.recordCareOutcome({ authUser: makeSaleUser(), reminderId: 50, payload: {}, now }),
    ).rejects.toMatchObject({ code: "VAL-001" });

    await expect(
      service.recordCareOutcome({
        authUser: makeSaleUser(),
        reminderId: 50,
        payload: { outcome_code: "STILL_HAS_STOCK", next_follow_up_date: "2026-12-21" },
        now,
      }),
    ).rejects.toMatchObject({ code: "VAL-004" });

    await expect(
      service.recordCareOutcome({
        authUser: makeSaleUser(),
        reminderId: 50,
        payload: { outcome_code: "TASTE_MISMATCH", taste_reason: "   " },
        now,
      }),
    ).rejects.toMatchObject({ code: "BIZ-010" });
  });

  it("E4/E5: nhắc đã đóng hoặc khách PAUSED → 409 BIZ-017", async () => {
    const closedRepo = makeRepo({
      lockCareReminderById: vi.fn(async () => makeReminder({ status: "COMPLETED" })),
    });
    const svc1 = createCareReminderService({ careReminderRepository: closedRepo });
    await expect(
      svc1.recordCareOutcome({
        authUser: makeSaleUser(),
        reminderId: 50,
        payload: { outcome_code: "REORDERED" },
        now: new Date("2026-12-21T10:00:00+07:00"),
      }),
    ).rejects.toMatchObject({ code: "BIZ-017" });

    const pausedRepo = makeRepo({
      lockCareReminderById: vi.fn(async () =>
        makeReminder({ customer_care_status: "PAUSED" }),
      ),
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        care_status: "PAUSED",
        has_active_monthly_plan: false,
      })),
    });
    const svc2 = createCareReminderService({ careReminderRepository: pausedRepo });
    await expect(
      svc2.recordCareOutcome({
        authUser: makeSaleUser(),
        reminderId: 50,
        payload: { outcome_code: "REORDERED" },
        now: new Date("2026-12-21T10:00:00+07:00"),
      }),
    ).rejects.toMatchObject({ code: "BIZ-017" });
  });

  it("E4 đồng thời: khách bị PAUSED ngay trong transaction (khóa customers) → 409 BIZ-017, không tạo nhắc kế tiếp", async () => {
    // Dòng nhắc đọc trước đó vẫn PENDING/ACTIVE, nhưng khi khóa tới `customers`
    // thì 1 giao dịch khác đã chuyển khách sang PAUSED (vd. TASTE_MISMATCH song song).
    const repo = makeRepo({
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        care_status: "PAUSED",
        has_active_monthly_plan: false,
      })),
    });
    const service = createCareReminderService({ careReminderRepository: repo });

    await expect(
      service.recordCareOutcome({
        authUser: makeSaleUser({ id: 2 }),
        reminderId: 50,
        payload: { outcome_code: "STILL_HAS_STOCK", next_follow_up_date: "2026-12-23" },
        now: new Date("2026-12-21T10:00:00+07:00"),
      }),
    ).rejects.toMatchObject({ code: "BIZ-017" });

    expect(repo.lockCustomerCareState).toHaveBeenCalledWith(10, { tx: true });
    expect(repo.insertFollowUpReminder).not.toHaveBeenCalled();
    expect(repo.insertCustomerCareLog).not.toHaveBeenCalled();
  });

  it("E7: Sale khác/khác chi nhánh bị 403 AUTH-002 và ghi AUTH_DENIED; lỗi 1 bước làm rollback", async () => {
    const repo = makeRepo({
      findCareReminderById: vi.fn(async () => makeReminder({ branch_id: 2, assigned_sale_user_id: 7 })),
    });
    const audit = { recordAuditLog: vi.fn(async () => undefined) };
    const service = createCareReminderService({ careReminderRepository: repo, auditLogRepository: audit });

    await expect(
      service.recordCareOutcome({
        authUser: makeSaleUser({ id: 2 }),
        reminderId: 50,
        payload: { outcome_code: "REORDERED" },
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });
    expect(audit.recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ actionType: AUDIT_ACTIONS.AUTH_DENIED }),
    );

    const failingRepo = makeRepo({
      insertCustomerCareLog: vi.fn(async () => {
        throw new Error("DB error");
      }),
    });
    const svcFail = createCareReminderService({ careReminderRepository: failingRepo });
    await expect(
      svcFail.recordCareOutcome({
        authUser: makeSaleUser({ id: 2 }),
        reminderId: 50,
        payload: { outcome_code: "REORDERED" },
        now: new Date("2026-12-21T10:00:00+07:00"),
      }),
    ).rejects.toThrow("DB error");
  });

  it("getCustomerCareHistory kiểm cả care_owner_user_id lẫn chi nhánh; addNote & resumeCare ghi log đúng", async () => {
    const repo = makeRepo();
    const audit = { recordAuditLog: vi.fn(async () => undefined) };
    const service = createCareReminderService({ careReminderRepository: repo, auditLogRepository: audit });

    const history = await service.getCustomerCareHistory({
      authUser: makeSaleUser({ id: 2 }),
      customerId: 10,
      query: { page: 1, limit: 20 },
    });
    expect(history.customer.id).toBe(10);
    expect(history.data).toHaveLength(1);

    // Khác chi nhánh → bị chặn AUTH-002
    const otherBranchRepo = makeRepo({
      findCustomerCareProfile: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        branch_ids: [2],
        latest_branch_id: 2,
      })),
    });
    const svcBranch = createCareReminderService({ careReminderRepository: otherBranchRepo });
    await expect(
      svcBranch.getCustomerCareHistory({
        authUser: makeSaleUser({ id: 2 }),
        customerId: 10,
      }),
    ).rejects.toMatchObject({ code: "AUTH-002" });

    await service.addCustomerCareNote({
      authUser: makeSaleUser({ id: 2 }),
      customerId: 10,
      payload: { note: "Khách dặn gọi sau 17h" },
    });
    expect(repo.insertCustomerCareLog).toHaveBeenCalledWith(
      expect.objectContaining({ outcomeCode: "NOTE_ADDED", note: "Khách dặn gọi sau 17h" }),
      { tx: true },
    );

    const resumeRepo = makeRepo({
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 2,
        care_status: "PAUSED",
        care_pause_reason: "chua quá",
        has_active_monthly_plan: false,
      })),
    });
    const resumeAudit = { recordAuditLog: vi.fn(async () => undefined) };
    const resumeService = createCareReminderService({
      careReminderRepository: resumeRepo,
      auditLogRepository: resumeAudit,
    });

    const resumed = await resumeService.resumeCustomerCare({
      authUser: makeSaleUser({ id: 2 }),
      customerId: 10,
      payload: {},
    });
    expect(resumed.customer.care_status).toBe("ACTIVE");
    expect(resumeAudit.recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ actionType: AUDIT_ACTIONS.CUSTOMER_CARE_RESUMED }),
      { tx: true },
    );
  });
});
