import { logger } from "../config/logger.js";

/**
 * request-logger.js — Ghi đúng 1 dòng JSON cho mỗi request khi phản hồi kết thúc.
 * Cặp với `traceId` (X-Trace-Id) để lần theo một lỗi cụ thể trong log.
 */
export function requestLoggerMiddleware(req, res, next) {
  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

    const line = {
      traceId: req.traceId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    };

    if (res.statusCode >= 500) {
      logger.error(line, "Yêu cầu lỗi máy chủ");
    } else if (res.statusCode >= 400) {
      logger.warn(line, "Yêu cầu bị từ chối");
    } else {
      logger.info(line, "Yêu cầu hoàn tất");
    }
  });

  next();
}

export default requestLoggerMiddleware;
