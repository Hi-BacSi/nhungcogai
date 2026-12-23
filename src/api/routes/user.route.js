/**
 * routes/user.route.js — Quản trị tài khoản nhân sự & phân quyền chức vụ (UC-33, SCR-18).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles([ADMIN])`) → Validate DTO → Service.
 * Lưu ý: route tĩnh `GET /roles` phải khai báo TRƯỚC `GET /:id`.
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { parseSort as parseSortWith } from "../lib/query-helpers.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";

const ADMIN_ONLY_ROLES = [ROLES.ADMIN];
const ALLOWED_SORT_FIELDS = new Set(["created_at", "full_name", "username"]);

function parseSort(raw) {
  return parseSortWith(raw, ALLOWED_SORT_FIELDS, { sortBy: "created_at", sortDir: "DESC" });
}

const idParamSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number),
  })
  .strict();

const listUsersQuerySchema = z
  .object({
    q: z.string().trim().max(150).optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    role_code: z.string().trim().max(30).optional(),
    branch_id: z.coerce.number().int().positive().optional(),
    sort: z
      .string()
      .trim()
      .min(1)
      .refine((val) => parseSort(val) !== null, "Cột sắp xếp không nằm trong danh sách trắng.")
      .transform((val) => parseSort(val))
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const assignmentSchema = z
  .object({
    role_code: z.string().trim().min(1),
    scope_type: z.enum(["GLOBAL", "BRANCH"]),
    branch_id: z.number().int().positive().nullable().optional(),
  })
  .strict();

const createUserBodySchema = z
  .object({
    full_name: z.string().optional(),
    username: z.string().optional(),
    phone: z.string().nullable().optional(),
    password: z.string().optional(),
    is_active: z.boolean().optional(),
    assignments: z.array(assignmentSchema),
  })
  .strict();

const updateUserBodySchema = z
  .object({
    full_name: z.string().optional(),
    phone: z.string().nullable().optional(),
    is_active: z.boolean().optional(),
    assignments: z.array(assignmentSchema).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, "Cần ít nhất 1 trường để cập nhật.");

const updateStatusBodySchema = z
  .object({
    is_active: z.boolean(),
  })
  .strict();

const resetPasswordBodySchema = z
  .object({
    new_password: z.string().optional(),
  })
  .strict();

export function createUserRouter({ userService, authn, authz }) {
  const router = Router();
  const adminGuard = authz.requireRoles(ADMIN_ONLY_ROLES, { entityType: "users" });

  router.get("/", authn, adminGuard, validateQuery(listUsersQuerySchema), async (req, res, next) => {
    try {
      const sort = req.query.sort ?? { sortBy: "created_at", sortDir: "DESC" };
      const result = await userService.listUsers({
        authUser: req.user,
        query: {
          q: req.query.q ?? null,
          status: req.query.status ?? null,
          role_code: req.query.role_code ?? null,
          branch_id: req.query.branch_id ?? null,
          sortBy: sort.sortBy,
          sortDir: sort.sortDir,
          page: req.query.page,
          limit: req.query.limit,
        },
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // Route tĩnh /roles phải đứng TRƯỚC /:id
  router.get("/roles", authn, adminGuard, async (req, res, next) => {
    try {
      const result = await userService.listRoles({ authUser: req.user });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/:id",
    authn,
    adminGuard,
    validateParams(idParamSchema),
    async (req, res, next) => {
      try {
        const result = await userService.getUserDetail({
          authUser: req.user,
          userId: req.params.id,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post("/", authn, adminGuard, validateBody(createUserBodySchema), async (req, res, next) => {
    try {
      const result = await userService.createUser({
        authUser: req.user,
        payload: req.body,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/:id",
    authn,
    adminGuard,
    validateParams(idParamSchema),
    validateBody(updateUserBodySchema),
    async (req, res, next) => {
      try {
        const result = await userService.updateUser({
          authUser: req.user,
          userId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    "/:id/status",
    authn,
    adminGuard,
    validateParams(idParamSchema),
    validateBody(updateStatusBodySchema),
    async (req, res, next) => {
      try {
        const result = await userService.changeUserStatus({
          authUser: req.user,
          userId: req.params.id,
          isActive: req.body.is_active,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/reset-password",
    authn,
    adminGuard,
    validateParams(idParamSchema),
    validateBody(resetPasswordBodySchema),
    async (req, res, next) => {
      try {
        const result = await userService.resetUserPassword({
          authUser: req.user,
          userId: req.params.id,
          newPassword: req.body.new_password,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/revoke-sessions",
    authn,
    adminGuard,
    validateParams(idParamSchema),
    async (req, res, next) => {
      try {
        const result = await userService.revokeUserSessions({
          authUser: req.user,
          userId: req.params.id,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createUserRouter;
