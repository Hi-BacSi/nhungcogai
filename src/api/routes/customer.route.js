/**
 * routes/customer.route.js — Tra cứu khách hàng (UC-09, SCR-06), quản lý hồ sơ & danh bạ
 * khách hàng (UC-35, SCR-16) & hồ sơ lịch sử chăm sóc khách (UC-26, SCR-15).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → RateLimit (chỉ route tra cứu) → Validate DTO → Service.
 * Lưu ý: route tĩnh `/directory` phải khai báo TRƯỚC `/:id`.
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

const directoryQuerySchema = z
  .object({
    branch_id: z.coerce.number().int().positive().optional(),
    care_owner_user_id: z.coerce.number().int().positive().optional(),
    source_channel: z.string().trim().optional(),
    tag: z.string().trim().optional(),
    care_status: z.string().trim().optional(),
    inactive_days: z.coerce.number().int().min(1).optional(),
    q: z.string().optional(),
    sort: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createCustomerBodySchema = z
  .object({
    phone: z.string().optional(),
    full_name: z.string().optional(),
    default_address: z.string().nullable().optional(),
    primary_branch_id: z.union([z.number().int().positive(), z.string().trim()]).optional().nullable(),
    care_owner_user_id: z.union([z.number().int().positive(), z.string().trim()]).optional().nullable(),
    source_channel: z.string().nullable().optional(),
    tags: z.array(z.string()).optional(),
    note: z.string().nullable().optional(),
    has_prior_delivery_history: z.boolean().optional(),
    opening_loyalty_stamps: z.union([z.number(), z.string()]).optional().nullable(),
    opening_loyalty_reason: z.string().nullable().optional(),
    initial_care_due_date: z.string().nullable().optional(),
  })
  .strict();

const updateCustomerBodySchema = z
  .object({
    full_name: z.string().optional(),
    default_address: z.string().nullable().optional(),
    primary_branch_id: z.union([z.number().int().positive(), z.string().trim()]).optional().nullable(),
    care_owner_user_id: z.union([z.number().int().positive(), z.string().trim()]).optional().nullable(),
    source_channel: z.string().nullable().optional(),
    tags: z.array(z.string()).optional(),
    note: z.string().nullable().optional(),
    has_prior_delivery_history: z.boolean().optional(),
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

const importRowSchema = z
  .object({
    phone: z.union([z.string(), z.number()]).optional().nullable(),
    full_name: z.string().optional().nullable(),
    default_address: z.string().optional().nullable(),
    primary_branch_id: z.union([z.number(), z.string()]).optional().nullable(),
    care_owner_username: z.string().optional().nullable(),
    source_channel: z.string().optional().nullable(),
    tags: z.union([z.array(z.string()), z.string()]).optional().nullable(),
    note: z.string().optional().nullable(),
    has_prior_delivery_history: z.union([z.boolean(), z.string()]).optional().nullable(),
    opening_loyalty_stamps: z.union([z.number(), z.string()]).optional().nullable(),
    opening_loyalty_reason: z.string().optional().nullable(),
  })
  .strict();

const importCustomersBodySchema = z
  .object({
    mode: z.enum(["PREVIEW", "COMMIT"]),
    duplicate_strategy: z.enum(["SKIP", "FILL_EMPTY"]).optional().default("SKIP"),
    rows: z.array(importRowSchema),
  })
  .strict();

const anonymizeCustomerBodySchema = z
  .object({
    reason: z.string().optional().nullable(),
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
  const requireCustomerRoles = authz.requireRoles([ROLES.ADMIN, ROLES.SALE_CSKH], {
    entityType: "customers",
  });

  router.get(
    "/",
    authn,
    requireCustomerRoles,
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

  router.post(
    "/",
    authn,
    requireCustomerRoles,
    validateBody(createCustomerBodySchema),
    async (req, res, next) => {
      try {
        const result = await customerService.createCustomer({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  // Route tĩnh khai báo TRƯỚC `/:id` để Express không hiểu `directory`/`import-template`/`imports` là `:id`.
  router.get(
    "/directory",
    authn,
    requireCustomerRoles,
    validateQuery(directoryQuerySchema),
    async (req, res, next) => {
      try {
        const result = await customerService.listCustomerDirectory({
          authUser: req.user,
          query: req.query,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  // Route tĩnh khai báo TRƯỚC `/:id` để Express không hiểu `care-owners` là `:id`.
  router.get(
    "/care-owners",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "customers" }),
    async (req, res, next) => {
      try {
        const result = await customerService.listAssignableCareOwners({
          authUser: req.user,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/import-template",
    authn,
    requireCustomerRoles,
    async (req, res, next) => {
      try {
        const result = await customerService.getImportTemplate({ authUser: req.user });
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${result.filename}"`,
        );
        res.status(200).send(result.content);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/imports",
    authn,
    requireCustomerRoles,
    validateBody(importCustomersBodySchema),
    async (req, res, next) => {
      try {
        const result = await customerService.importCustomers({
          authUser: req.user,
          payload: req.body,
        });
        res.status(result.mode === "COMMIT" ? 201 : 200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/:id",
    authn,
    requireCustomerRoles,
    validateParams(idParamSchema),
    async (req, res, next) => {
      try {
        const result = await customerService.getCustomerDetail({
          authUser: req.user,
          customerId: req.params.id,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    "/:id",
    authn,
    requireCustomerRoles,
    validateParams(idParamSchema),
    validateBody(updateCustomerBodySchema),
    async (req, res, next) => {
      try {
        const result = await customerService.updateCustomer({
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

  router.post(
    "/:id/anonymize",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "customers" }),
    validateParams(idParamSchema),
    validateBody(anonymizeCustomerBodySchema),
    async (req, res, next) => {
      try {
        const result = await customerService.anonymizeCustomer({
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
