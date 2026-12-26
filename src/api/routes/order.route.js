/**
 * routes/order.route.js — Các endpoint nghiệp vụ Đơn hàng UC-09 (`docs/api.md` Mục 2.5).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles` / `requireAllRoles`) → Validate DTO → Service.
 * Quy ước đặc biệt:
 *  - `POST /counter-sales` BẮT BUỘC khai báo trước các route `/:id` để Express
 *    không hiểu nhầm `"counter-sales"` là tham số `:id`.
 *  - Chỉ kiểm tra hình thức DTO ở đây; mọi luật nghiệp vụ (`VAL-002`, `VAL-003`, `VAL-004`,
 *    `VAL-005`, `BIZ-*`) nằm hoàn toàn trong `orderService`.
 */

import { Router } from "express";
import { z } from "zod";

import { ALL_ROLES, ROLES } from "../config/roles.js";
import { parseSort as parseSortWith, pickFields } from "../lib/query-helpers.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";

const ORDER_STATUSES = new Set([
  "WAITING_PREP",
  "WAITING_NEXT_BATCH",
  "PREPARING",
  "READY_FOR_DELIVERY",
  "DELIVERING",
  "COMPLETED",
  "DELIVERY_FAILED",
  "CANCELLED",
]);

const ALLOWED_SORT_FIELDS = new Set([
  "created_at",
  "paid_at",
  "order_code",
  "delivery_scheduled_at",
  "total_payable_vnd",
  "status",
]);

const ALLOWED_LIST_FIELDS = new Set([
  "id",
  "order_code",
  "branch_id",
  "branch_code",
  "customer_id",
  "customer_name_snapshot",
  "customer_phone_snapshot",
  "delivery_address_snapshot",
  "delivery_method",
  "status",
  "payment_status",
  "delivery_scheduled_at",
  "subtotal_vnd",
  "shipping_fee_customer_vnd",
  "total_payable_vnd",
  "is_first_order_freeship",
  "is_historical",
  "historical_cogs_vnd",
  "note",
  "assigned_picker_user_id",
  "assigned_shipper_user_id",
  "paid_at",
  "created_at",
  "updated_at",
  "picker_name",
  "items_summary",
  "total_quantity",
]);

function parseSort(raw) {
  return parseSortWith(raw, ALLOWED_SORT_FIELDS, { sortBy: "created_at", sortDir: "DESC" });
}

const positiveIntIdParamsSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number),
  })
  .strict();

const listOrdersQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    status: z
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
        (list) => list.length > 0 && list.every((item) => ORDER_STATUSES.has(item)),
        "Trạng thái đơn không hợp lệ.",
      )
      .optional(),
    delivery_method: z.enum(["INTERNAL_BIKE", "SELF_PICKUP"]).optional(),
    payment_status: z.enum(["UNPAID", "PAID"]).optional(),
    q: z.string().trim().max(100).optional(),
    from: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    sort: z
      .string()
      .trim()
      .min(1)
      .refine((val) => parseSort(val) !== null, "Cột sắp xếp không hợp lệ.")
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

const orderItemInputSchema = z
  .object({
    product_id: z.coerce.number().int().positive(),
    product_combo_id: z.coerce.number().int().positive().nullable().optional(),
    // Cho phép số nguyên <= 0 qua Zod để service/pricing ném đúng mã `422 VAL-003`.
    paid_quantity: z.number().int(),
  })
  .strict();

const createOrderBodySchema = z
  .object({
    branch_id: z.coerce.number().int().positive(),
    customer_phone: z.string().trim().min(1),
    customer_name: z.string().trim().min(1).max(120),
    delivery_method: z.enum(["INTERNAL_BIKE", "SELF_PICKUP"]),
    delivery_address: z.string().trim().max(300).nullable().optional(),
    delivery_scheduled_at: z.string().trim().min(1),
    care_owner_user_id: z.coerce.number().int().positive().nullable().optional(),
    allow_wait_next_batch: z.boolean().optional().default(false),
    force_loyalty_redeem: z.boolean().optional().default(false),
    note: z.string().trim().max(1000).nullable().optional(),
    items: z.array(orderItemInputSchema).min(1),
  })
  .strict();

const counterSaleBodySchema = z
  .object({
    branch_id: z.coerce.number().int().positive(),
    is_walk_in: z.boolean().optional().default(false),
    customer_phone: z.string().trim().nullable().optional(),
    customer_name: z.string().trim().max(120).nullable().optional(),
    payment_method: z.enum(["CASH", "BANK_TRANSFER"]),
    // Để `amount_paid_vnd <= 0` đi xuống service ném đúng mã `422 VAL-003`.
    amount_paid_vnd: z.number().int(),
    force_loyalty_redeem: z.boolean().optional().default(false),
    note: z.string().trim().max(1000).nullable().optional(),
    items: z.array(orderItemInputSchema).min(1),
  })
  .strict();

const updateOrderBodySchema = z
  .object({
    customer_name: z.string().trim().min(1).max(120).optional(),
    delivery_address: z.string().trim().max(300).nullable().optional(),
    delivery_scheduled_at: z.string().trim().min(1).optional(),
    delivery_method: z.enum(["INTERNAL_BIKE", "SELF_PICKUP"]).optional(),
    allow_wait_next_batch: z.boolean().optional(),
    force_loyalty_redeem: z.boolean().optional(),
    note: z.string().trim().max(1000).nullable().optional(),
    items: z.array(orderItemInputSchema).min(1).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, "Cần cung cấp ít nhất một trường cần sửa.");

const overrideFreeshipBodySchema = z
  .object({
    // Cho phép thiếu/rỗng qua Zod để service ném đúng `422 BIZ-010`.
    reason: z.string().optional().default(""),
  })
  .strict();

const createHistoricalOrderBodySchema = z
  .object({
    branch_id: z.coerce.number().int().positive(),
    paid_date: z.string().trim().min(1),
    payment_method: z.enum(["CASH", "BANK_TRANSFER"]),
    delivery_method: z.enum(["INTERNAL_BIKE", "SELF_PICKUP"]).optional().default("SELF_PICKUP"),
    is_walk_in: z.boolean().optional().default(false),
    customer_phone: z.string().trim().nullable().optional(),
    customer_name: z.string().trim().max(120).nullable().optional(),
    delivery_address: z.string().trim().max(300).nullable().optional(),
    care_owner_user_id: z.coerce.number().int().positive().nullable().optional(),
    apply_loyalty: z.boolean().optional(),
    force_loyalty_redeem: z.boolean().optional().default(false),
    historical_cogs_vnd: z.number().int().min(0).nullable().optional(),
    create_care_reminder: z.boolean().optional().default(false),
    note: z.string().trim().max(500).nullable().optional(),
    items: z.array(orderItemInputSchema).min(1),
  })
  .strict();

const cancelOrderBodySchema = z
  .object({
    reason: z.string().max(500).nullable().optional(),
  })
  .strict();

/**
 * Tạo router `/api/orders`.
 * @param {{
 *   orderService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function, requireAllRoles: Function },
 * }} deps
 */
export function createOrderRouter({ orderService, authn, authz }) {
  const router = Router();

  // Danh sách đơn hàng (SCR-05)
  router.get(
    "/",
    authn,
    authz.requireRoles(
      [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.SALE_CSKH, ROLES.BRANCH_OPS],
      { entityType: "orders" },
    ),
    validateQuery(listOrdersQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "created_at", sortDir: "DESC" };
        const result = await orderService.listOrders({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            statuses: req.query.status ?? [],
            deliveryMethod: req.query.delivery_method ?? null,
            paymentStatus: req.query.payment_status ?? null,
            q: req.query.q ?? null,
            from: req.query.from ?? null,
            to: req.query.to ?? null,
            sortBy: sort.sortBy,
            sortDir: sort.sortDir,
            page: req.query.page,
            limit: req.query.limit,
          },
        });
        res.status(200).json({
          data: pickFields(result.data, req.query.fields),
          meta: result.meta,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // Bán tại quầy nhanh (POS, SCR-10) — BẮT BUỘC đặt trước các route `/:id`.
  router.post(
    "/counter-sales",
    authn,
    authz.requireAllRoles([ROLES.SALE_CSKH, ROLES.BRANCH_OPS], { entityType: "orders" }),
    validateBody(counterSaleBodySchema),
    async (req, res, next) => {
      try {
        const created = await orderService.createCounterSale({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  // Nhập tay đơn hàng lịch sử (UC-37, SCR-17) — chỉ ADMIN; BẮT BUỘC đặt trước các route `/:id`.
  router.post(
    "/historical",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "orders" }),
    validateBody(createHistoricalOrderBodySchema),
    async (req, res, next) => {
      try {
        const created = await orderService.createHistoricalOrder({
          authUser: req.user,
          input: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  // Tạo đơn hàng mới (SCR-06)
  router.post(
    "/",
    authn,
    authz.requireRoles([ROLES.ADMIN, ROLES.SALE_CSKH], { entityType: "orders" }),
    validateBody(createOrderBodySchema),
    async (req, res, next) => {
      try {
        const created = await orderService.createOrder({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  // Chi tiết một đơn hàng (SCR-07)
  router.get(
    "/:id",
    authn,
    authz.requireRoles(ALL_ROLES, { entityType: "orders" }),
    validateParams(positiveIntIdParamsSchema),
    async (req, res, next) => {
      try {
        const detail = await orderService.getOrderDetail({
          authUser: req.user,
          orderId: req.params.id,
        });
        res.status(200).json(detail);
      } catch (err) {
        next(err);
      }
    },
  );

  // Sửa đơn khi chưa khóa (SCR-06)
  router.patch(
    "/:id",
    authn,
    authz.requireRoles([ROLES.ADMIN, ROLES.SALE_CSKH], { entityType: "orders" }),
    validateParams(positiveIntIdParamsSchema),
    validateBody(updateOrderBodySchema),
    async (req, res, next) => {
      try {
        const updated = await orderService.updateOrder({
          authUser: req.user,
          orderId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    },
  );

  // Duyệt miễn phí ship — chỉ ADMIN
  router.post(
    "/:id/override-freeship",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "orders" }),
    validateParams(positiveIntIdParamsSchema),
    validateBody(overrideFreeshipBodySchema),
    async (req, res, next) => {
      try {
        const result = await orderService.overrideFreeship({
          authUser: req.user,
          orderId: req.params.id,
          reason: req.body.reason,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  // Hủy đơn (nhánh UNPAID cho ADMIN/SALE_CSKH CN; nhánh PAID chỉ ADMIN kiểm tiếp ở service)
  router.post(
    "/:id/cancel",
    authn,
    authz.requireRoles([ROLES.ADMIN, ROLES.SALE_CSKH], { entityType: "orders" }),
    validateParams(positiveIntIdParamsSchema),
    validateBody(cancelOrderBodySchema),
    async (req, res, next) => {
      try {
        const result = await orderService.cancelOrder({
          authUser: req.user,
          orderId: req.params.id,
          reason: req.body.reason,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createOrderRouter;
