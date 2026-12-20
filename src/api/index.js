import "dotenv/config";

import { loadEnvOrExit } from "./config/env.js";
import { logger } from "./config/logger.js";
import { initSentry, flushSentry } from "./config/sentry.js";
import { createApp } from "./app.js";
import { closePool } from "./db/pool.js";

/**
 * Điểm khởi động máy chủ API (Express 4.21).
 *
 * Thứ tự bắt buộc:
 *  1. Kiểm tra biến môi trường (fail-fast) — thiếu `DATABASE_URL`/`JWT_SECRET` thì
 *     in rõ TÊN biến thiếu rồi thoát mã 1, không chạy nửa vời.
 *  2. Bật Sentry (nếu có `SENTRY_DSN`).
 *  3. Tạo app rồi mở cổng.
 */

const env = loadEnvOrExit();
initSentry(env);

const app = createApp({
  appEnv: env.APP_ENV,
  stagingDebugToken: env.STAGING_DEBUG_TOKEN,
  // Truyền tường minh khóa đã kiểm để `createApp` không bao giờ rơi về khóa test.
  jwtSecret: env.JWT_SECRET,
});

const server = app.listen(env.PORT, () => {
  const base = `http://localhost:${env.PORT}`;
  logger.info(
    {
      port: env.PORT,
      appEnv: env.APP_ENV,
      nodeEnv: env.NODE_ENV,
      healthUrl: `${base}/api/health`,
      docsUrl: `${base}/docs`,
      openApiUrl: `${base}/docs.json`,
    },
    "Những Cô Gái — API đang chạy",
  );
});

// Tắt êm: đóng server, gửi nốt sự kiện Sentry rồi đóng pool PostgreSQL.
async function shutdown(signal) {
  logger.info({ signal }, "Nhận tín hiệu tắt, đang dừng máy chủ");
  server.close(async () => {
    await flushSentry();
    await closePool();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
