import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";

import { traceIdMiddleware } from "./middlewares/trace-id.js";
import { requestLoggerMiddleware } from "./middlewares/request-logger.js";
import { notFoundHandler, errorHandler } from "./loi.js";
import { createApiRouter } from "./routes/index.js";
import { openApiDocument } from "./docs/openapi.js";
import { createHealthRepository } from "./repositories/health.repository.js";
import { createHealthService } from "./services/health.service.js";

/**
 * Tạo Express app (không listen) để cả máy chủ thật và Supertest dùng chung.
 *
 * Thứ tự middleware bắt buộc theo docs/api.md: TraceId → AuthN → AuthZ → Validate → Service → DB.
 * (Ở Bước 4.2 mới có TraceId + Validate; AuthN/AuthZ bổ sung ở GĐ 5 theo Use Case.)
 *
 * KHÔNG gọi `loadEnvOrExit()` ở đây: chỉ tiến trình thật (`index.js`) kiểm tra biến
 * môi trường, nhờ vậy bộ test không bị chặn và không cần dựng `.env`.
 *
 * @param {{
 *   healthRepository?: object,
 *   appEnv?: string,
 *   stagingDebugToken?: string,
 * }} [deps] cho phép tiêm repository giả khi kiểm thử
 */
export function createApp(deps = {}) {
  const healthRepository = deps.healthRepository ?? createHealthRepository();
  const healthService = createHealthService({ healthRepository });

  const app = express();
  app.disable("x-powered-by");

  // Bảo mật header; tắt CSP để Swagger UI hiển thị được tài nguyên nội tuyến.
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(traceIdMiddleware);
  app.use(requestLoggerMiddleware);

  // --- Tài liệu API tự sinh: http://localhost:3001/docs ---
  app.get("/docs.json", (req, res) => {
    res.status(200).json(openApiDocument);
  });
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: "Những Cô Gái — Tài liệu API",
      swaggerOptions: { persistAuthorization: true, docExpansion: "list" },
    }),
  );

  // --- Toàn bộ endpoint nghiệp vụ nằm dưới /api ---
  app.use(
    "/api",
    createApiRouter({
      healthService,
      appEnv: deps.appEnv ?? process.env.APP_ENV ?? "development",
      stagingDebugToken: deps.stagingDebugToken ?? process.env.STAGING_DEBUG_TOKEN ?? "",
    }),
  );

  // --- Chuẩn hóa lỗi: 404 APP-002 + khuôn phẳng { code, message, details } ---
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
