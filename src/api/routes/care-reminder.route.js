/**
 * routes/care-reminder.route.js — Endpoint nhắc gọi khách hàng mua lại UC-25 (v1.2).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Mount trên `/api/care-reminders`:
 *   GET /api/care-reminders
 *   GET /api/care-reminders/:id
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { parseSort as parseSortWith } from "../lib/query-helpers.js";
import { validateParams, validateQuery } from "../middlewares/validate.js";
import { CARE_REMINDER_ALLOWED_FIELDS } from "../services/care-reminder.service.js";

const CARE_READ_ROLES = [ROLES.ADMIN, ROLES.SALE_CSKH];
const ALLOWED_SORT_FIELDS = new Set(["due_date", "created_at"]);
const ALLOWED_STATUSES = new Set(["PENDING", "COMPLETED", "SUPERSEDED", "CANCELLED"]);

function parseSort(raw) {
  return parseSortWith(raw, ALLOWED_SORT_FIELDS, { sortBy: "due_date", sortDir: "ASC" });
}

function isValidStatusList(val) {
  const parts = val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 && parts.every((st) => ALLOWED_STATUSES.has(st));
}

const listCareRemindersQuerySchema = z
  .object({
    due_scope: z.enum(["today", "overdue", "upcoming", "all"]).optional(),
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    assigned_sale_user_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    status: z
      .string()
      .trim()
      .refine(isValidStatusList, "Trạng thái lọc không hợp lệ.")
      .optional(),
    q: z.string().trim().max(500).optional(),
    from: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày bắt đầu phải có dạng YYYY-MM-DD hợp lệ.")
      .optional(),
    to: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày kết thúc phải có dạng YYYY-MM-DD hợp lệ.")
      .optional(),
    sort: z
      .string()
      .trim()
      .min(1)
      .refine((val) => parseSort(val) !== null, "Cột sắp xếp không nằm trong danh sách trắng.")
      .transform((val) => parseSort(val))
      .optional(),
    fields: z
      .string()
      .trim()
      .min(1)
      .transform((val) =>
        val
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .refine(
        (list) => list.length > 0 && list.every((item) => CARE_REMINDER_ALLOWED_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.",
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const idParamSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/, "ID không hợp lệ.").transform(Number),
  })
  .strict();

/**
 * Tạo router nhắc gọi khách hàng mua lại (gắn trên `/api/care-reminders`).
 * @param {{ careReminderService: object, authn: Function, authz: { requireRoles: Function } }} deps
 */
export function createCareReminderRouter({ careReminderService, authn, authz }) {
  const router = Router();
  const requireCareRoles = authz.requireRoles(CARE_READ_ROLES, {
    entityType: "care_reminders",
  });

  router.get("/", authn, requireCareRoles, validateQuery(listCareRemindersQuerySchema), async (req, res, next) => {
    try {
      const sort = req.query.sort ?? { sortBy: "due_date", sortDir: "ASC" };
      const result = await careReminderService.listCareReminders({
        authUser: req.user,
        query: {
          dueScope: req.query.due_scope ?? null,
          branchId: req.query.branch_id ?? null,
          assignedSaleUserId: req.query.assigned_sale_user_id ?? null,
          status: req.query.status ?? null,
          q: req.query.q ?? null,
          from: req.query.from ?? null,
          to: req.query.to ?? null,
          sortBy: sort.sortBy,
          sortDir: sort.sortDir,
          fields: req.query.fields ?? null,
          page: req.query.page,
          limit: req.query.limit,
        },
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", authn, requireCareRoles, validateParams(idParamSchema), async (req, res, next) => {
    try {
      const detail = await careReminderService.getCareReminderDetail({
        authUser: req.user,
        reminderId: req.params.id,
      });
      res.status(200).json(detail);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createCareReminderRouter;
