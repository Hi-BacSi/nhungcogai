import { Pool } from "pg";

/**
 * Connection pool PostgreSQL 16 (ADR 001).
 *
 * Chỉ `src/api` được dùng tệp này — `src/web` tuyệt đối không có chuỗi kết nối CSDL.
 * Khởi tạo LAZY: chưa cấu hình `DATABASE_URL` thì `getPool()` trả `null` thay vì
 * làm sập tiến trình, nhờ vậy bộ kiểm thử chạy được trên máy chưa bật PostgreSQL.
 */

let pool = null;

/** Trả connection pool hiện có (hoặc null nếu chưa cấu hình DATABASE_URL). */
export function getPool() {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }

  pool = new Pool({
    connectionString,
    max: Number(process.env.PG_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  // Sai sót ở kết nối nhàn rỗi không được làm sập tiến trình.
  pool.on("error", (err) => {
    console.error("[db] Lỗi kết nối nhàn rỗi tới PostgreSQL:", err.message);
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
