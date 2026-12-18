/**
 * services/customer.service.js — Tra cứu khách cho ô gợi ý khi lên đơn (UC-09, SCR-06).
 *
 * Ngoại lệ có chủ đích của quy tắc phân trang (docs/api.md Mục 1.8):
 * tối đa 5 dòng, không trả `meta.total` — tránh dò toàn bộ danh bạ khách hàng.
 */

import { AppError } from "../loi.js";
import { maskPhone } from "../lib/phone.js";

/** Số ký tự tối thiểu để bắt đầu tra cứu (VAL-006). */
const MIN_KEYWORD_LENGTH = 3;

/**
 * @param {{ customerRepository: object }} deps
 */
export function createCustomerService({ customerRepository }) {
  return {
    /**
     * Tra cứu khách theo SĐT hoặc tên.
     * @param {{ q: string }} params
     */
    async searchCustomers({ q }) {
      const keyword = String(q ?? "").trim();
      if (keyword.length < MIN_KEYWORD_LENGTH) {
        throw new AppError("VAL-006", [{ field: "q", issue: "TOO_SMALL" }]);
      }

      const rows = await customerRepository.searchCustomers({ q: keyword, limit: 5 });

      return {
        data: rows.map((row) => ({
          id: row.id,
          // SĐT ở đây là gợi ý chọn khách cho chính người đang lên đơn nên hiển thị đầy đủ;
          // lớp che PII cho BRANCH_OPS nằm ở danh sách/chi tiết đơn.
          phone: row.phone,
          phone_masked: maskPhone(row.phone),
          full_name: row.full_name,
          default_address: row.default_address,
          loyalty_stamp_count: row.loyalty_stamp_count,
          care_owner_user_id: row.care_owner_user_id,
          last_order_at: row.last_order_at,
          last_order_code: row.last_order_code,
        })),
      };
    },
  };
}

export default createCustomerService;
