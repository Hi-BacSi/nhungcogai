/**
 * routes/inventory.route.js — Endpoint Tồn kho Tủ lạnh FEFO UC-06 (`docs/api.md` Mục 2.4).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Chỉ kiểm tra hình thức DTO ở đây; mọi luật nghiệp vụ (`VAL-005`, che giá vốn) nằm trong service.
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { validateQuery } from "../middlewares/validate.js";

const INVENTORY_READ_ROLES = [
  ROLES.ADMIN,
  ROLES.ACCOUNTANT,
  ROLES.BRANCH_OPS,
  ROLES.SALE_CSKH,
];

const ALLOWED_STATUSES = new Set(["CON_HAN", "SAP_HET_HAN", "DA_QUA_HAN"]);
const ALLOWED_SORT_FIELDS = new Set(["expires_at", "batch_code"]);

const ALLOWED_LIST_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "product_id",
  "product_name",
  "shelf_life_days",
  "expiring_soon_days",
  "batch_code",
  "cooked_date",
  "expires_at",
  "days_remaining",
  "expiry_status",
  "initial_quantity",
  "remaining_quantity",
  "ingredient_cost_vnd",
  "unit_actual_cost_vnd",
  "funding_source",
  "purchase_note",
  "created_at",
  "updated_at",
]);

function isValidCalendarYmd(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms)) return false;
  return new Date(ms).toISOString().slice(0, 10) === value;
}

function parseStatusList(raw) {
  const parts = String(raw)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  if (!parts.every((item) => ALLOWED_STATUSES.has(item))) return null;
  return [...new Set(parts)];
}

function parseSort(raw) {
  if (!raw) return { sortBy: "expires_at", sortDir: "ASC" };
  const text = String(raw).trim();
  if (text.startsWith("-")) {
    const col = text.slice(1);
    if (!ALLOWED_SORT_FIELDS.has(col)) return null;
    return { sortBy: col, sortDir: "DESC" };
  }
  const [col, dirRaw] = text.split(":");
  if (!ALLOWED_SORT_FIELDS.has(col)) return null;
  if (!dirRaw) return { sortBy: col, sortDir: "ASC" };
  const dir = dirRaw.toUpperCase();
  if (dir !== "ASC" && dir !== "DESC") return null;
  return { sortBy: col, sortDir: dir };
}

const listInventoryQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    product_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    status: z
      .string()
      .trim()
      .min(1)
      .transform(parseStatusList)
      .refine((val) => val !== null, "Trạng thái hạn dùng không hợp lệ.")
      .optional(),
    include_empty: z
      .enum(["true", "false"])
      .transform((val) => val === "true")
      .optional(),
    q: z.string().trim().max(100).optional(),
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
        (list) => list.length > 0 && list.every((item) => ALLOWED_LIST_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.",
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

/**
 * Tạo router `/api/inventory`.
 * @param {{
 *   inventoryService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 * }} deps
 */
export function createInventoryRouter({ inventoryService, authn, authz }) {
  const router = Router();

  router.get(
    "/batches",
    authn,
    authz.requireRoles(INVENTORY_READ_ROLES, { entityType: "production_batches" }),
    validateQuery(listInventoryQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "expires_at", sortDir: "ASC" };
        const result = await inventoryService.listInventoryBatches({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            productId: req.query.product_id ?? null,
            statuses: req.query.status ?? null,
            includeEmpty: req.query.include_empty ?? false,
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
    },
  );

  return router;
}

export default createInventoryRouter;
