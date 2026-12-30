/**
 * routes/operating-expense.route.js — Endpoint chi phí vận hành chi nhánh UC-29 (v1.1).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Mount trên `/api/operating-expenses`:
 *   GET  /api/operating-expenses
 *   POST /api/operating-expenses
 *   POST /api/operating-expenses/:id/approve
 *   POST /api/operating-expenses/:id/reject
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { parseSort as parseSortWith } from "../lib/query-helpers.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";
import { OPERATING_EXPENSE_ALLOWED_FIELDS } from "../services/operating-expense.service.js";

const EXPENSE_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const EXPENSE_CREATE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
const EXPENSE_REVIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT];

const EXPENSE_SORT_FIELDS = new Set(["expense_date", "amount_vnd"]);

function parseSort(raw) {
  return parseSortWith(raw, EXPENSE_SORT_FIELDS, { sortBy: "expense_date", sortDir: "DESC" });
}

const listExpensesQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    status: z.enum(["PENDING_APPROVAL", "APPROVED", "REJECTED"]).optional(),
    category: z
      .enum(["DELIVERY_FUEL", "FRIDGE_ELECTRICITY", "PACKAGING_SUPPLIES", "OTHER_OPERATING"])
      .optional(),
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
        (list) => list.length > 0 && list.every((item) => OPERATING_EXPENSE_ALLOWED_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.",
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createExpenseBodySchema = z
  .object({
    branch_id: z.number().int().positive().optional(),
    category: z.string().trim().min(1).max(50),
    expense_date: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày chi phải có dạng YYYY-MM-DD hợp lệ."),
    // Để số nguyên <= 0 đi qua schema hình thức vào service ném 422 VAL-003.
    amount_vnd: z.number().int(),
    funding_source: z.string().trim().min(1).max(50),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]).optional(),
    // .trim() chạy TRƯỚC .max(500).
    note: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (val === "" || val === undefined ? null : val)),
  })
  .strict();

const idParamSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/, "ID không hợp lệ.").transform(Number),
  })
  .strict();

const rejectExpenseBodySchema = z
  .object({
    // Không chặn rỗng/thiếu bằng Zod để service ném 422 BIZ-010; > 500 ký tự → 400 VAL-001.
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

const updateExpenseBodySchema = z
  .object({
    category: z.string().trim().min(1).max(50).optional(),
    expense_date: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày chi phải có dạng YYYY-MM-DD hợp lệ.")
      .optional(),
    amount_vnd: z.number().int().max(2147483647).optional(),
    funding_source: z.string().trim().min(1).max(50).optional(),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]).optional(),
    note: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (val === "" ? null : val)),
  })
  .strict()
  .refine(
    (val) => Object.values(val).some((v) => v !== undefined),
    "Cần ít nhất 1 trường để cập nhật.",
  );

/**
 * Tạo router chi phí vận hành chi nhánh (gắn trên `/api/operating-expenses`).
 * @param {{
 *   operatingExpenseService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 * }} deps
 */
export function createOperatingExpenseRouter({ operatingExpenseService, authn, authz }) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles(EXPENSE_READ_ROLES, { entityType: "operating_expenses" }),
    validateQuery(listExpensesQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "expense_date", sortDir: "DESC" };
        const result = await operatingExpenseService.listOperatingExpenses({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            status: req.query.status ?? null,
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
    authz.requireRoles(EXPENSE_CREATE_ROLES, { entityType: "operating_expenses" }),
    validateBody(createExpenseBodySchema),
    async (req, res, next) => {
      try {
        const created = await operatingExpenseService.createOperatingExpense({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/approve",
    authn,
    authz.requireRoles(EXPENSE_REVIEW_ROLES, { entityType: "operating_expenses" }),
    validateParams(idParamSchema),
    async (req, res, next) => {
      try {
        const updated = await operatingExpenseService.approveOperatingExpense({
          authUser: req.user,
          id: req.params.id,
        });
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/reject",
    authn,
    authz.requireRoles(EXPENSE_REVIEW_ROLES, { entityType: "operating_expenses" }),
    validateParams(idParamSchema),
    validateBody(rejectExpenseBodySchema),
    async (req, res, next) => {
      try {
        const updated = await operatingExpenseService.rejectOperatingExpense({
          authUser: req.user,
          id: req.params.id,
          payload: req.body,
        });
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    },
  );

  async function handleUpdateExpense(req, res, next) {
    try {
      const updated = await operatingExpenseService.updateOperatingExpense({
        authUser: req.user,
        id: req.params.id,
        payload: req.body,
      });
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  }

  async function handleDeleteExpense(req, res, next) {
    try {
      const result = await operatingExpenseService.deleteOperatingExpense({
        authUser: req.user,
        id: req.params.id,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  router.patch(
    "/:id",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "operating_expenses" }),
    validateParams(idParamSchema),
    validateBody(updateExpenseBodySchema),
    handleUpdateExpense,
  );

  router.delete(
    "/:id",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "operating_expenses" }),
    validateParams(idParamSchema),
    handleDeleteExpense,
  );

  return router;
}

export default createOperatingExpenseRouter;
