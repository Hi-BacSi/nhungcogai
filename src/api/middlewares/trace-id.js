import { randomUUID } from "node:crypto";

/**
 * Middleware gắn mã tương quan `X-Trace-Id` cho MỌI phản hồi (kể cả lỗi).
 * Theo docs/api.md Mục 1.1: dùng để tra log khi người dùng báo lỗi.
 */
export function traceIdMiddleware(req, res, next) {
  const incoming = req.headers["x-trace-id"];
  const traceId =
    typeof incoming === "string" && incoming.trim() !== "" ? incoming.trim() : randomUUID();

  req.traceId = traceId;
  res.setHeader("X-Trace-Id", traceId);
  next();
}
