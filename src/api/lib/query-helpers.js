/**
 * lib/query-helpers.js — Helper truy vấn/trường dùng chung giữa routes, services và repositories.
 */

/** Tạo hàm lấy pool PostgreSQL, ném `ECONNREFUSED` nếu chưa cấu hình. */
export function createRequirePool(resolvePool) {
  return () => {
    const pool = resolvePool();
    if (!pool) {
      const err = new Error("Cơ sở dữ liệu chưa được cấu hình (DATABASE_URL).");
      err.code = "ECONNREFUSED";
      throw err;
    }
    return pool;
  };
}

/**
 * Phân tích chuỗi `sort` (`-col`, `col:ASC`, `col:DESC`, `col`) theo danh sách trắng.
 * @param {string | null | undefined | { sortBy: string, sortDir: "ASC" | "DESC" }} raw
 * @param {Set<string>} allowedFields
 * @param {{ sortBy: string | null, sortDir: "ASC" | "DESC" }} defaultSort
 * @returns {{ sortBy: string | null, sortDir: "ASC" | "DESC" } | null}
 */
export function parseSort(raw, allowedFields, defaultSort) {
  if (!raw) return { ...defaultSort };
  if (typeof raw === "object" && raw.sortBy) return raw;
  const text = String(raw).trim();
  if (text.startsWith("-")) {
    const col = text.slice(1);
    if (!allowedFields.has(col)) return null;
    return { sortBy: col, sortDir: "DESC" };
  }
  const [col, dirRaw] = text.split(":");
  if (!allowedFields.has(col)) return null;
  if (!dirRaw) return { sortBy: col, sortDir: "ASC" };
  const dir = dirRaw.toUpperCase();
  if (dir !== "ASC" && dir !== "DESC") return null;
  return { sortBy: col, sortDir: dir };
}

/**
 * Lọc danh sách trường trả về trên các dòng; nếu `allowedFields` có mặt thì chỉ giữ trường hợp lệ.
 * @param {object[]} rows
 * @param {string[] | null | undefined} fields
 * @param {Set<string> | null} [allowedFields]
 */
export function pickFields(rows, fields, allowedFields = null) {
  if (!fields || fields.length === 0) return rows;
  return rows.map((row) => {
    const out = {};
    for (const key of fields) {
      if (allowedFields && !allowedFields.has(key)) continue;
      if (Object.prototype.hasOwnProperty.call(row, key)) out[key] = row[key];
    }
    return out;
  });
}
