import { Pool } from "pg";

import { logger } from "../config/logger.js";

/**
 * Connection pool PostgreSQL 16 (ADR 001).
 *
 * Chỉ `src/api` được dùng tệp này — `src/web` tuyệt đối không có chuỗi kết nối CSDL.
 * Khởi tạo LAZY: chưa cấu hình `DATABASE_URL` thì `getPool()` trả `null` thay vì
 * làm sập tiến trình, nhờ vậy bộ kiểm thử chạy được trên máy chưa bật PostgreSQL.
 *
 * Số kết nối tối đa đọc từ `DATABASE_POOL_MAX` (tên cũ `PG_POOL_MAX` vẫn chấp nhận).
 */

let pool = null;

/** Đọc giới hạn pool từ biến môi trường, có fallback tên cũ. */
function resolvePoolMax() {
  const raw = process.env.DATABASE_POOL_MAX ?? process.env.PG_POOL_MAX;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 10;
}

/** Trả connection pool hiện có (hoặc null nếu chưa cấu hình DATABASE_URL). */
export function getPool() {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }

  pool = new Pool({
    connectionString,
    max: resolvePoolMax(),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  // Sai sót ở kết nối nhàn rỗi không được làm sập tiến trình.
  pool.on("error", (err) => {
    logger.error({ err: { message: err.message } }, "Lỗi kết nối nhàn rỗi tới PostgreSQL");
  });

  return pool;
}

/** Đóng pool (dùng khi tắt máy chủ hoặc kết thúc bộ kiểm thử). */
export async function closePool() {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end();
}
