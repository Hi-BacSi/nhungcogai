import { AppError } from "../loi.js";

/**
 * Service `health` — TẦNG NGHIỆP VỤ của luồng kiểm tra sống.
 *
 * Ranh giới:
 *  - KHÔNG biết gì về HTTP: không đọc `req`, không đặt mã trạng thái.
 *  - Chỉ trả dữ liệu thuần hoặc ném `AppError(code)` theo docs/bang-ma-loi.md.
 *  - Nhận repository qua tham số (dependency injection) để kiểm thử thay được
 *    repository giả mà vẫn cần một kết nối PostgreSQL thật.
 */

const APP_STATUS = "ok";

/**
 * Tạo service với repository được tiêm vào.
 * @param {{ healthRepository: { ping: () => Promise<{ ok: boolean, reason?: string }> } }} deps
 */
export function createHealthService({ healthRepository }) {
  if (!healthRepository || typeof healthRepository.ping !== "function") {
    throw new Error("createHealthService cần một healthRepository có hàm ping()");
  }

  /**
   * Lấy trạng thái sống của API.
   * @param {{ checkDb?: boolean }} [options]
   *   - `checkDb = false` (mặc định): trả trạng thái API, thử DB ở chế độ mềm,
   *     KHÔNG ném lỗi — dùng cho probe của reverse proxy.
   *   - `checkDb = true`: DB phải sống, nếu không ném `DB-001` (HTTP 500).
   * @returns {Promise<{ status: string, database: "up" | "down" | "skipped", checked_at: string }>}
   */
  async function getHealthStatus({ checkDb = false } = {}) {
    const checkedAt = new Date().toISOString();
    let database = "skipped";

    try {
      const result = await healthRepository.ping();
      database = result?.ok ? "up" : "down";
    } catch {
      database = "down";
    }

    // Chế độ nghiêm ngặt: DB bắt buộc phải sống.
    if (checkDb && database !== "up") {
      throw new AppError("DB-001");
    }

    return {
      status: APP_STATUS,
      database,
      checked_at: checkedAt,
    };
  }

  return { getHealthStatus };
}

export default createHealthService;
