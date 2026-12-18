/**
 * middlewares/validate.js — Middleware kiểm tra DTO bằng Zod trước khi vào service.
 *
 * Mọi lỗi hình thức/kiểu/khoảng cho phép được `fromZodError` chuyển thành `400 VAL-001`
 * kèm `details: [{ field, issue }]` để frontend gắn lỗi ngay dưới ô tương ứng.
 */

import { fromZodError } from "../loi.js";

function runSchema(schema, target, req, res, next) {
  const parsed = schema.safeParse(req[target]);
  if (!parsed.success) {
    return next(fromZodError(parsed.error));
  }
  req[target] = parsed.data;
  return next();
}

export function validateBody(schema) {
  return (req, res, next) => runSchema(schema, "body", req, res, next);
}

export function validateQuery(schema) {
  return (req, res, next) => runSchema(schema, "query", req, res, next);
}

export function validateParams(schema) {
  return (req, res, next) => runSchema(schema, "params", req, res, next);
}
