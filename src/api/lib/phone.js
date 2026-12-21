/**
 * lib/phone.js — Chuẩn hoá và che số điện thoại / địa chỉ (UC-09, NĐ 13/2023).
 *
 * Quy ước:
 *  - Số điện thoại trong CSDL LUÔN ở dạng chuẩn `0xxxxxxxxx` (10 chữ số, bắt đầu 0).
 *    Ràng buộc `ck_customers_phone_format` / `ck_orders_customer_phone_format` chặn ở tầng DB.
 *  - `+84` / `84` được quy về `0` để người dùng nhập kiểu nào cũng khớp.
 */

/** Bỏ khoảng trắng, dấu chấm, gạch ngang, ngoặc — người dùng hay gõ tay. */
function stripSeparators(raw) {
  return String(raw ?? "").replace(/[\s.\-()]/g, "");
}

/**
 * Chuẩn hoá số điện thoại Việt Nam về dạng `0xxxxxxxxx`.
 * @param {unknown} raw
 * @returns {string} chuỗi đã chuẩn hoá (có thể chưa hợp lệ — kiểm bằng `isValidVnPhone`)
 */
export function normalizePhone(raw) {
  const text = stripSeparators(raw);
  if (text === "") return "";

  if (text.startsWith("+84")) return `0${text.slice(3)}`;
  if (text.startsWith("0084")) return `0${text.slice(4)}`;
  if (text.startsWith("84") && text.length === 11) return `0${text.slice(2)}`;
  return text;
}

/**
 * Số điện thoại di động Việt Nam hợp lệ: đúng 10 chữ số, bắt đầu bằng 0.
 * @param {unknown} raw
 */
export function isValidVnPhone(raw) {
  return /^0[0-9]{9}$/.test(normalizePhone(raw));
}

/**
 * Che số điện thoại để hiển thị cho vai trò không được xem PII đầy đủ.
 * Ví dụ: `0903111222` → `0903***222`
 * @param {string | null | undefined} phone
 */
export function maskPhone(phone) {
  const text = String(phone ?? "");
  if (text.length < 7) return text;
  return `${text.slice(0, 4)}***${text.slice(-3)}`;
}

/**
 * Che địa chỉ giao hàng để hiển thị cho vai trò không được xem PII đầy đủ:
 * ẩn phần số nhà/tên đường (đoạn đầu), chỉ giữ khu vực (quận/thành phố) phía sau.
 * Ví dụ: "12 Nguyễn Trãi, Phường 5, Quận 1, TP.HCM" → "***, Quận 1, TP.HCM"
 * @param {string | null | undefined} address
 */
export function maskAddress(address) {
  const text = String(address ?? "").trim();
  if (text === "") return null;
  const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length <= 1) return "Đã ẩn địa chỉ chi tiết";
  const areaParts = parts.length >= 3 ? parts.slice(-2) : parts.slice(1);
  return `***, ${areaParts.join(", ")}`;
}

/**
 * Bỏ dấu tiếng Việt để tìm kiếm không dấu ("chi thao" khớp "Chị Thảo").
 * @param {string | null | undefined} text
 */
export function stripVietnameseDiacritics(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export default { normalizePhone, isValidVnPhone, maskPhone, maskAddress, stripVietnameseDiacritics };
