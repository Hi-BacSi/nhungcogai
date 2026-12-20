/**
 * routes/report.route.js — Endpoint Báo cáo Lãi lỗ P&L UC-32 (`docs/api.md` Mục 2.8).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Chỉ kiểm tra hình thức DTO ở đây; mọi luật nghiệp vụ (`VAL-005`, `AUTH-002`, ghi nhật ký)
 * nằm trong `reportService`.
 */

import { Router } from "express";
import { z } from "zod";

import { validateQuery } from "../middlewares/validate.js";
import { PNL_READ_ROLES } from "../services/report.service.js";

function isValidCalendarYmd(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms)) return false;
  return new Date(ms).toISOString().slice(0, 10) === value;
}

const fromSchema = z
  .string()
  .trim()
  .refine(isValidCalendarYmd, "Ngày bắt đầu phải có dạng YYYY-MM-DD hợp lệ.")
  .optional();

const toSchema = z
  .string()
  .trim()
  .refine(isValidCalendarYmd, "Ngày kết thúc phải có dạng YYYY-MM-DD hợp lệ.")
  .optional();

const pnlQuerySchema = z
  .object({
    from: fromSchema,
    to: toSchema,
  })
  .strict();

const pnlExportQuerySchema = z
  .object({
    from: fromSchema,
    to: toSchema,
    format: z.enum(["csv", "pdf"]),
  })
  .strict();

/**
 * Tạo router báo cáo Lãi lỗ gắn dưới tiền tố `/api/reports`.
 * @param {{ reportService: object, authn: import("express").RequestHandler, authz: object, reportExportRateLimiter?: import("express").RequestHandler }} deps
 */
export function createReportRouter({
  reportService,
  authn,
  authz,
  reportExportRateLimiter = (_req, _res, next) => next(),
}) {
  const router = Router();
  const requirePnlRoles = authz.requireRoles(PNL_READ_ROLES, {
    entityType: "reports",
  });

  router.get(
    "/pnl",
    authn,
    requirePnlRoles,
    validateQuery(pnlQuerySchema),
    async (req, res, next) => {
      try {
        const result = await reportService.getPnlReport(req.user, {
          from: req.query.from,
          to: req.query.to,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/pnl/exports",
    authn,
    requirePnlRoles,
    // Giới hạn tần suất theo tài khoản (Bước 6.B — T1): 10 lần/phút, tránh spam sinh PDF.
    reportExportRateLimiter,
    validateQuery(pnlExportQuerySchema),
    async (req, res, next) => {
      try {
        const { buffer, contentType, filename } = await reportService.exportPnlReport(
          req.user,
          {
            from: req.query.from,
            to: req.query.to,
            format: req.query.format,
          },
        );
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.setHeader("Cache-Control", "no-store");
        res.status(200).send(buffer);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createReportRouter;
