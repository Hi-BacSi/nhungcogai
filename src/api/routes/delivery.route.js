/**
 * routes/delivery.route.js — Endpoint UC-14 (danh sách giao hàng + 5 hành động soạn/giao/hoàn).
 *
 * Thứ tự middleware: AuthN → AuthZ → Validate DTO → Service.
 * Chỉ kiểm tra hình thức DTO ở đây; mọi luật nghiệp vụ nằm trong `deliveryService`.
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { parseSort as parseSortWith, pickFields } from "../lib/query-helpers.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";

const DELIVERY_STATUSES = new Set([
  "READY_FOR_DELIVERY",
  "DELIVERING",
  "COMPLETED",
  "DELIVERY_FAILED",
]);

const ALLOWED_SORT_FIELDS = new Set(["delivery_scheduled_at", "created_at"]);

const ALLOWED_DELIVERY_FIELDS = new Set([
  "id",
  "order_code",
  "branch_id",
  "branch_code",
  "customer_name",
  "customer_name_snapshot",
  "customer_phone_snapshot",
  "delivery_address",
  "delivery_address_snapshot",
  "delivery_method",
  "delivery_scheduled_at",
  "status",
  "payment_status",
  "total_amount_vnd",
  "total_payable_vnd",
  "is_first_order_freeship",
  "note",
  "assigned_picker_user_id",
  "picker_name",
  "assigned_shipper_user_id",
  "shipper_name",
  "items_summary",
  "total_quantity",
  "paid_quantity",
  "bonus_quantity",
  "loyalty_bonus_quantity",
  "created_at",
  "updated_at",
]);

function parseSort(raw) {
  return parseSortWith(raw, ALLOWED_SORT_FIELDS, {
    sortBy: "delivery_scheduled_at",
    sortDir: "ASC",
  });
}

const positiveIntIdParamsSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number),
  })
  .strict();

const listDeliveriesQuerySchema = z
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
        (list) => list.length > 0 && list.every((item) => DELIVERY_STATUSES.has(item)),
        "Trạng thái đơn giao không hợp lệ.",
      )
      .optional(),
    payment_status: z.enum(["UNPAID", "PAID"]).optional(),
    q: z.string().trim().max(100).optional(),
    from: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(isValidCalendarYmd, "Ngày không tồn tại trên lịch.")
      .optional(),
    to: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(isValidCalendarYmd, "Ngày không tồn tại trên lịch.")
      .optional(),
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
        (list) => list.length > 0 && list.every((item) => ALLOWED_DELIVERY_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.",
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const allocateFefoBodySchema = z
  .object({
    delivery_method: z.enum(["INTERNAL_BIKE", "SELF_PICKUP"]),
    assigned_shipper_user_id: z.number().int().positive().nullable().optional(),
  })
  .strict();

const failDeliveryBodySchema = z
  .object({
    // Cho phép thiếu/rỗng qua Zod để service ném đúng `422 BIZ-010`.
    reason: z.string().optional().default(""),
  })
  .strict();

const restockBodySchema = z
  .object({
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

/**
 * Tạo router `/api/deliveries`.
 * @param {{ deliveryService: object, authn: import("express").RequestHandler, authz: object }} deps
 */
export function createDeliveryRouter({ deliveryService, authn, authz }) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles(
      [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS, ROLES.SHIPPER],
      { entityType: "orders" },
    ),
    validateQuery(listDeliveriesQuerySchema),
    async (req, res, next) => {
      try {
        const result = await deliveryService.listDeliveries({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            statuses: req.query.status,
            paymentStatus: req.query.payment_status ?? null,
            q: req.query.q ?? null,
            from: req.query.from ?? null,
            to: req.query.to ?? null,
            sort: req.query.sort,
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

  return router;
}

function registerPrepRoutes(router, { deliveryService, authn, authz }) {
  const prepRoles = authz.requireRoles([ROLES.ADMIN, ROLES.BRANCH_OPS], { entityType: "orders" });

  router.post(
    "/:id/claim-prep",
    authn,
    prepRoles,
    validateParams(positiveIntIdParamsSchema),
    async (req, res, next) => {
      try {
        const result = await deliveryService.claimPrep({
          authUser: req.user,
          orderId: req.params.id,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/allocate-fefo",
    authn,
    prepRoles,
    validateParams(positiveIntIdParamsSchema),
    validateBody(allocateFefoBodySchema),
    async (req, res, next) => {
      try {
        const result = await deliveryService.allocateFefo({
          authUser: req.user,
          orderId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/restock",
    authn,
    prepRoles,
    validateParams(positiveIntIdParamsSchema),
    validateBody(restockBodySchema),
    async (req, res, next) => {
      try {
        const result = await deliveryService.restock({
          authUser: req.user,
          orderId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );
}

function registerDeliveryRoutes(router, { deliveryService, authn, authz }) {
  const driverRoles = authz.requireRoles([ROLES.ADMIN, ROLES.SHIPPER], { entityType: "orders" });

  router.post(
    "/:id/start-delivery",
    authn,
    driverRoles,
    validateParams(positiveIntIdParamsSchema),
    async (req, res, next) => {
      try {
        const result = await deliveryService.startDelivery({
          authUser: req.user,
          orderId: req.params.id,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/fail-delivery",
    authn,
    driverRoles,
    validateParams(positiveIntIdParamsSchema),
    validateBody(failDeliveryBodySchema),
    async (req, res, next) => {
      try {
        const result = await deliveryService.failDelivery({
          authUser: req.user,
          orderId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );
}

/**
 * Tạo router hành động UC-14 gắn dưới tiền tố `/api/orders`.
 * @param {{ deliveryService: object, authn: import("express").RequestHandler, authz: object }} deps
 */
export function createDeliveryActionRouter({ deliveryService, authn, authz }) {
  const router = Router();
  registerPrepRoutes(router, { deliveryService, authn, authz });
  registerDeliveryRoutes(router, { deliveryService, authn, authz });
  return router;
}

export default createDeliveryRouter;
