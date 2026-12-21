/**
 * routes/marketing-expense.route.js — Endpoint chi phí marketing theo chi nhánh (UC-30, v1.1).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Mount trên `/api/marketing-expenses`:
 *   GET  /api/marketing-expenses
 *   POST /api/marketing-expenses
 */

import { Router } from "express";
import { z } from "zod";

import { validateBody, validateQuery } from "../middlewares/validate.js";
import {
  MARKETING_CATEGORIES,
  MARKETING_EXPENSE_ROLES,
} from "../services/marketing-expense.service.js";

const MARKETING_SORT_FIELDS = new Set(["expense_date", "total_amount_vnd"]);
const MARKETING_ALLOWED_FIELDS = new Set([
  "id",
  "created_by_user_id",
  "created_by_name",
  "category",
  "expense_date",
  "total_amount_vnd",
  "funding_source",
  "payment_channel",
  "note",
  "allocations",
  "created_at",
  "updated_at",
]);

function isValidCalendarYmd(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms)) return false;
  return new Date(ms).toISOString().slice(0, 10) === value;
}

function parseSort(raw) {
  if (!raw) return { sortBy: "expense_date", sortDir: "DESC" };
  const text = String(raw).trim();
  if (text.startsWith("-")) {
    const col = text.slice(1);
    if (!MARKETING_SORT_FIELDS.has(col)) return null;
    return { sortBy: col, sortDir: "DESC" };
  }
  const [col, dirRaw] = text.split(":");
  if (!MARKETING_SORT_FIELDS.has(col)) return null;
  if (!dirRaw) return { sortBy: col, sortDir: "ASC" };
  const dir = dirRaw.toUpperCase();
  if (dir !== "ASC" && dir !== "DESC") return null;
  return { sortBy: col, sortDir: dir };
}

const listMarketingQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    category: z.enum(MARKETING_CATEGORIES).optional(),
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
        (list) => list.length > 0 && list.every((item) => MARKETING_ALLOWED_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.",
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const allocationItemSchema = z
  .object({
    branch_id: z.number().int(),
    // Để số nguyên <= 0 đi xuống service ném 422 VAL-003.
    allocated_amount_vnd: z.number().int(),
  })
  .strict();

const createMarketingBodySchema = z
  .object({
    category: z.string().trim().min(1).max(50),
    expense_date: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày chi phải có dạng YYYY-MM-DD hợp lệ."),
    // Để số nguyên <= 0 đi xuống service ném 422 VAL-003.
    total_amount_vnd: z.number().int(),
    funding_source: z.string().trim().min(1).max(50),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]).optional(),
    note: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (val === "" || val === undefined ? null : val)),
    // Để mảng rỗng / lệch tổng đi xuống service ném 422 BIZ-016.
    allocations: z.array(allocationItemSchema),
  })
  .strict();

/**
 * Tạo router chi phí marketing theo chi nhánh (gắn trên `/api/marketing-expenses`).
 * @param {{
 *   marketingExpenseService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 * }} deps
 */
export function createMarketingExpenseRouter({ marketingExpenseService, authn, authz }) {
  const router = Router();
  const requireMarketingRoles = authz.requireRoles(MARKETING_EXPENSE_ROLES, {
    entityType: "marketing_expenses",
  });

  router.get(
    "/",
    authn,
    requireMarketingRoles,
    validateQuery(listMarketingQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "expense_date", sortDir: "DESC" };
        const result = await marketingExpenseService.listMarketingExpenses({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            category: req.query.category ?? null,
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
    },
  );

  router.post(
    "/",
    authn,
    requireMarketingRoles,
    validateBody(createMarketingBodySchema),
    async (req, res, next) => {
      try {
        const created = await marketingExpenseService.createMarketingExpense({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createMarketingExpenseRouter;
