/**
 * routes/customer.route.js — Tra cứu khách hàng (UC-09, SCR-06) & hồ sơ lịch sử chăm sóc khách (UC-26, SCR-15).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → RateLimit (chỉ route tra cứu) → Validate DTO → Service.
 * Lưu ý: `q` cho phép rỗng/ngắn qua Zod để tầng service ném đúng mã `400 VAL-006`
 * ("Vui lòng nhập ít nhất 3 ký tự...").
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";
import { CARE_READ_ROLES } from "../services/care-reminder.service.js";

const searchCustomerQuerySchema = z
  .object({
    q: z.string().optional().default(""),
  })
  .strict();

const idParamSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/, "ID không hợp lệ.").transform(Number),
  })
  .strict();

const careHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const careNoteBodySchema = z
  .object({
    note: z.string(),
    care_reminder_id: z
      .union([
        z.number().int().positive(),
        z.string().trim().regex(/^[1-9]\d*$/).transform(Number),
      ])
      .optional()
      .nullable(),
  })
  .strict();

const resumeCareBodySchema = z
  .object({
    note: z.string().optional().nullable(),
  })
  .strict();

/**
 * Tạo router `/api/customers`.
 * @param {{
 *   customerService: object,
 *   careReminderService?: object | null,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 *   customerSearchRateLimiter: import("express").RequestHandler,
 * }} deps
 */
export function createCustomerRouter({
  customerService,
  careReminderService = null,
  authn,
  authz,
  customerSearchRateLimiter,
}) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles([ROLES.ADMIN, ROLES.SALE_CSKH], { entityType: "customers" }),
    customerSearchRateLimiter,
    validateQuery(searchCustomerQuerySchema),
    async (req, res, next) => {
      try {
        const result = await customerService.searchCustomers({ q: req.query.q });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  if (careReminderService) {
    const requireCareRoles = authz.requireRoles(CARE_READ_ROLES, {
      entityType: "customers",
    });

    router.get(
      "/:id/care-history",
      authn,
      requireCareRoles,
      validateParams(idParamSchema),
      validateQuery(careHistoryQuerySchema),
      async (req, res, next) => {
        try {
          const result = await careReminderService.getCustomerCareHistory({
            authUser: req.user,
            customerId: req.params.id,
            query: req.query,
          });
          res.status(200).json(result);
        } catch (err) {
          next(err);
        }
      },
    );

    router.post(
      "/:id/care-notes",
      authn,
      requireCareRoles,
      validateParams(idParamSchema),
      validateBody(careNoteBodySchema),
      async (req, res, next) => {
        try {
          const result = await careReminderService.addCustomerCareNote({
            authUser: req.user,
            customerId: req.params.id,
            payload: req.body,
          });
          res.status(201).json(result);
        } catch (err) {
          next(err);
        }
      },
    );

    router.post(
      "/:id/resume-care",
      authn,
      requireCareRoles,
      validateParams(idParamSchema),
      validateBody(resumeCareBodySchema),
      async (req, res, next) => {
        try {
          const result = await careReminderService.resumeCustomerCare({
            authUser: req.user,
            customerId: req.params.id,
            payload: req.body,
          });
          res.status(200).json(result);
        } catch (err) {
          next(err);
        }
      },
    );
  }

  return router;
}

export default createCustomerRouter;
