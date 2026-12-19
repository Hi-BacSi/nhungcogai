/**
 * routes/payment.route.js — Endpoint UC-16 (Thu tiền đơn hàng).
 *
 * Thứ tự middleware: AuthN → AuthZ → Validate DTO → Service.
 * Chỉ kiểm tra hình thức DTO ở đây; mọi luật nghiệp vụ nằm trong `paymentService`.
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { validateBody, validateParams } from "../middlewares/validate.js";

const positiveIntIdParamsSchema = z
  .object({
    id: z
      .string()
      .trim()
      .regex(/^[1-9]\d*$/)
      .transform(Number),
  })
  .strict();

const collectPaymentBodySchema = z
  .object({
    payment_method: z.enum(["CASH", "BANK_TRANSFER"]),
    // Không đặt `.min(0)` ở đây để giữ giá trị âm đi xuống service ném đúng `422 VAL-003`;
    // thiếu/sai kiểu (hoặc không nguyên) → `400 VAL-001` qua Zod.
    amount_paid_vnd: z.number().int(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

/**
 * Tạo router hành động UC-16 gắn dưới tiền tố `/api/orders`.
 * @param {{ paymentService: object, authn: import("express").RequestHandler, authz: object }} deps
 */
export function createPaymentActionRouter({ paymentService, authn, authz }) {
  const router = Router();

  router.post(
    "/:id/payments",
    authn,
    authz.requireRoles([ROLES.ADMIN, ROLES.BRANCH_OPS, ROLES.SHIPPER], {
      entityType: "orders",
    }),
    validateParams(positiveIntIdParamsSchema),
    validateBody(collectPaymentBodySchema),
    async (req, res, next) => {
      try {
        const result = await paymentService.collectPayment({
          authUser: req.user,
          orderId: req.params.id,
          payload: {
            payment_method: req.body.payment_method,
            amount_paid_vnd: req.body.amount_paid_vnd,
            note: req.body.note ?? null,
          },
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createPaymentActionRouter;
