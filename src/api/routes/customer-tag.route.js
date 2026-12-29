/**
 * routes/customer-tag.route.js — Endpoint danh mục nhãn khách hàng dùng chung
 * (`/api/customer-tags`, UC-35 / SCR-16).
 *
 * Thứ tự middleware: AuthN → AuthZ → Validate DTO → Service.
 */

import { Router } from "express";
import { z } from "zod";

import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";
import { TAG_READ_ROLES, TAG_WRITE_ROLES } from "../services/customer-tag.service.js";

const idParamSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/, "ID không hợp lệ.").transform(Number),
  })
  .strict();

const listTagsQuerySchema = z
  .object({
    is_active: z
      .enum(["true", "false"])
      .transform((val) => val === "true")
      .optional(),
  })
  .strict();

const createTagBodySchema = z
  .object({
    name: z.string(),
  })
  .strict();

const updateTagBodySchema = z
  .object({
    name: z.string().optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine(
    (obj) => obj.name !== undefined || obj.is_active !== undefined,
    "Cần ít nhất 1 trường để cập nhật.",
  );

/**
 * Tạo router `/api/customer-tags`.
 * @param {{ customerTagService: object, authn: Function, authz: { requireRoles: Function } }} deps
 */
export function createCustomerTagRouter({ customerTagService, authn, authz }) {
  const router = Router();
  const requireReadRoles = authz.requireRoles([...TAG_READ_ROLES], {
    entityType: "customer_tags",
  });
  const requireWriteRoles = authz.requireRoles([...TAG_WRITE_ROLES], {
    entityType: "customer_tags",
  });

  router.get("/", authn, requireReadRoles, validateQuery(listTagsQuerySchema), async (req, res, next) => {
    try {
      const result = await customerTagService.listCustomerTags({
        authUser: req.user,
        query: req.query,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/",
    authn,
    requireWriteRoles,
    validateBody(createTagBodySchema),
    async (req, res, next) => {
      try {
        const result = await customerTagService.createCustomerTag({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    "/:id",
    authn,
    requireWriteRoles,
    validateParams(idParamSchema),
    validateBody(updateTagBodySchema),
    async (req, res, next) => {
      try {
        const result = await customerTagService.updateCustomerTag({
          authUser: req.user,
          tagId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createCustomerTagRouter;
