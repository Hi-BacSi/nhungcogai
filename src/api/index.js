import "dotenv/config";

import { createApp } from "./app.js";
import { closePool } from "./db/pool.js";

/**
 * Điểm khởi động máy chủ API (Express 4.21).
 * Cổng mặc định 3001 để không đụng Next.js (3000) — đổi bằng biến `PORT`.
 */

const port = Number(process.env.PORT ?? 3001);
const app = createApp();

const server = app.listen(port, () => {
  const base = `http://localhost:${port}`;
  console.log("─────────────────────────────────────────────");
  console.log("Những Cô Gái — API đang chạy");
  console.log(`  Kiểm tra sống : ${base}/api/health`);
  console.log(`  Tài liệu API  : ${base}/docs`);
  console.log(`  OpenAPI JSON  : ${base}/docs.json`);
  console.log("─────────────────────────────────────────────");
});

// Tắt êm: đóng server rồi đóng pool PostgreSQL.
async function shutdown(signal) {
  console.log(`\n[api] Nhận ${signal}, đang tắt máy chủ…`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
