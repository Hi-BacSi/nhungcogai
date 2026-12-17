import { getPool } from "../db/pool.js";

/**
 * Repository `health` — TẦNG DUY NHẤT trong luồng này chạm cơ sở dữ liệu.
 *
 * Ranh giới: chỉ đọc/ghi dữ liệu. Không chứa luật nghiệp vụ, không ném mã lỗi
 * nghiệp vụ `AppError`, không biết HTTP.
 */

/**
 * Kiểm tra kết nối CSDL bằng truy vấn rẻ nhất.
 * @returns {Promise<{ ok: boolean }>}
 */
async function ping() {
  const pool = getPool();
  if (!pool) {
    // Chưa cấu hình DATABASE_URL — báo rõ để tầng service quyết định.
    return { ok: false, reason: "CHUA_CAU_HINH" };
  }
  await pool.query("SELECT 1 AS ok");
  return { ok: true };
}

export const healthRepository = { ping };

/** Cho phép tiêm repository giả khi kiểm thử (không cần PostgreSQL). */
export function createHealthRepository(deps = {}) {
  return { ping, ...deps };
}

export default healthRepository;
