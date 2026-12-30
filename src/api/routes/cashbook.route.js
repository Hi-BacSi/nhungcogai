/**
 * routes/cashbook.route.js — Endpoint Sổ quỹ & Nộp tiền thu hộ UC-31 (v1.1).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Mount trên `/api/cashbook` và `/api/cod-remittances`:
 *   GET  /api/cashbook/summary
 *   GET  /api/cashbook/entries
 *   POST/PUT/PATCH/DELETE /api/cashbook/* → chặn sửa tay số dư quỹ (E7 → 403 AUTH-002 + AUTH_DENIED)
 *   GET  /api/cod-remittances
 *   POST /api/cod-remittances
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { parseSort as parseSortWith } from "../lib/query-helpers.js";
import { validateBody, validateQuery } from "../middlewares/validate.js";
import {
  CASHBOOK_ALLOWED_FIELDS,
  COD_ALLOWED_FIELDS,
} from "../services/cashbook.service.js";

const CASHBOOK_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const COD_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS, ROLES.SHIPPER];
const COD_WRITE_ROLES = [ROLES.ADMIN, ROLES.SHIPPER];

const CASHBOOK_SORT_FIELDS = new Set(["occurred_at", "amount_vnd"]);
const COD_SORT_FIELDS = new Set(["remitted_at", "remitted_amount_vnd"]);

function makeSortParser(allowedFields) {
  return (raw) => parseSortWith(raw, allowedFields, { sortBy: null, sortDir: "DESC" });
}

const parseCashbookSort = makeSortParser(CASHBOOK_SORT_FIELDS);
const parseCodSort = makeSortParser(COD_SORT_FIELDS);

const branchIdQuery = z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional();
const userIdQuery = z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional();
const ymdQuery = z
  .string()
  .trim()
  .refine(isValidCalendarYmd, "Ngày phải có dạng YYYY-MM-DD hợp lệ.")
  .optional();

function makeFieldsQuery(allowedSet) {
  return z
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
      (list) => list.length > 0 && list.every((item) => allowedSet.has(item)),
      "Danh sách trường trả về không hợp lệ.",
    )
    .optional();
}

const summaryQuerySchema = z
  .object({
    branch_id: branchIdQuery,
    from: ymdQuery,
    to: ymdQuery,
  })
  .strict();

const entriesQuerySchema = z
  .object({
    branch_id: branchIdQuery,
    direction: z.enum(["IN", "OUT"]).optional(),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]).optional(),
    source_type: z
      .enum([
        "ORDER_PAYMENT",
        "ORDER_PAYMENT_REVERSAL",
        "BATCH_INGREDIENT",
        "OPERATING_EXPENSE",
        "MARKETING_EXPENSE",
        "COD_REMITTANCE",
        "OPENING_BALANCE",
        "INGREDIENT_RECEIPT",
        "INGREDIENT_RECEIPT_REVERSAL",
        "OPERATING_EXPENSE_REVERSAL",
      ])
      .optional(),
    from: ymdQuery,
    to: ymdQuery,
    sort: z
      .string()
      .trim()
      .min(1)
      .refine((val) => parseCashbookSort(val) !== null, "Cột sắp xếp không nằm trong danh sách trắng.")
      .transform((val) => parseCashbookSort(val))
      .optional(),
    fields: makeFieldsQuery(CASHBOOK_ALLOWED_FIELDS),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const codListQuerySchema = z
  .object({
    branch_id: branchIdQuery,
    shipper_user_id: userIdQuery,
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]).optional(),
    from: ymdQuery,
    to: ymdQuery,
    sort: z
      .string()
      .trim()
      .min(1)
      .refine((val) => parseCodSort(val) !== null, "Cột sắp xếp không nằm trong danh sách trắng.")
      .transform((val) => parseCodSort(val))
      .optional(),
    fields: makeFieldsQuery(COD_ALLOWED_FIELDS),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createCodBodySchema = z
  .object({
    branch_id: z.number().int().positive().optional(),
    shipper_user_id: z.number().int().positive().optional(),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]),
    // Để số nguyên <= 0 lọt xuống service ném 422 VAL-003.
    remitted_amount_vnd: z.number().int(),
    // .trim() chạy TRƯỚC .max(500): chuỗi toàn khoảng trắng lọt xuống service để ném BIZ-010 khi lệch.
    note: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (val === "" || val === undefined ? null : val)),
  })
  .strict();

const createOpeningBalanceBodySchema = z
  .object({
    branch_id: z.number().int().positive(),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]),
    direction: z.enum(["IN", "OUT"]),
    // Để số nguyên <= 0 lọt xuống service ném 422 VAL-003; chặn trần INT4 tại route (VAL-001).
    amount_vnd: z.number().int().max(2147483647),
    occurred_at: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày phải có dạng YYYY-MM-DD hợp lệ.")
      .nullable()
      .optional()
      .transform((val) => (!val ? null : val)),
    // .trim() chạy TRƯỚC .max(500): chuỗi rỗng/khoảng trắng lọt xuống service để ném 422 BIZ-010.
    note: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (!val ? "" : val)),
  })
  .strict();

/**
 * Tạo router sổ quỹ (gắn trên `/api/cashbook`).
 */
export function createCashbookRouter({ cashbookService, authn, authz }) {
  const router = Router();

  router.get(
    "/summary",
    authn,
    authz.requireRoles(CASHBOOK_READ_ROLES, { entityType: "cashbook_entries" }),
    validateQuery(summaryQuerySchema),
    async (req, res, next) => {
      try {
        const result = await cashbookService.getSummary({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            from: req.query.from ?? null,
            to: req.query.to ?? null,
          },
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/entries",
    authn,
    authz.requireRoles(CASHBOOK_READ_ROLES, { entityType: "cashbook_entries" }),
    validateQuery(entriesQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "occurred_at", sortDir: "DESC" };
        const result = await cashbookService.listEntries({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            direction: req.query.direction ?? null,
            paymentChannel: req.query.payment_channel ?? null,
            sourceType: req.query.source_type ?? null,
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

  // E7: chặn mọi thao tác ghi trực tiếp vào số dư sổ quỹ — qua `authn` trước rồi mới từ chối 403 AUTH-002.
  router.post(
    "/opening-balances",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "cashbook_entries" }),
    validateBody(createOpeningBalanceBodySchema),
    async (req, res, next) => {
      try {
        const created = await cashbookService.recordOpeningBalance({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  // E7: chặn mọi thao tác ghi trực tiếp khác vào số dư sổ quỹ — qua `authn` trước rồi mới từ chối 403 AUTH-002.
  for (const method of ["post", "put", "patch", "delete"]) {
    router[method]("*", authn, async (req, res, next) => {
      try {
        await cashbookService.rejectManualBalanceEdit({
          authUser: req.user,
          targetBranchId: req.body?.branch_id ?? null,
        });
      } catch (err) {
        next(err);
      }
    });
  }

  return router;
}

/**
 * Tạo router phiếu nộp tiền thu hộ (gắn trên `/api/cod-remittances`).
 */
export function createCodRemittanceRouter({ cashbookService, authn, authz }) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles(COD_READ_ROLES, { entityType: "cod_remittances" }),
    validateQuery(codListQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "remitted_at", sortDir: "DESC" };
        const result = await cashbookService.listCodRemittances({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            shipperUserId: req.query.shipper_user_id ?? null,
            paymentChannel: req.query.payment_channel ?? null,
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
    authz.requireRoles(COD_WRITE_ROLES, { entityType: "cod_remittances" }),
    validateBody(createCodBodySchema),
    async (req, res, next) => {
      try {
        const created = await cashbookService.recordCodRemittance({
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

export default createCashbookRouter;
