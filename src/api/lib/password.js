/**
 * lib/password.js — Băm và kiểm tra mật khẩu bằng bcryptjs (muối ngẫu nhiên).
 *
 * Dùng dummy hash khi không tìm thấy username để thời gian phản hồi đồng đều,
 * tránh lộ sự tồn tại của tài khoản qua timing attack.
 */

import bcrypt from "bcryptjs";

const DEFAULT_COST_ROUNDS = 12;

// Hash hợp lệ dùng khi user không tồn tại (cost 10 đủ nhanh cho fallback mà vẫn chống timing).
const DUMMY_BCRYPT_HASH =
  "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

/**
 * Băm mật khẩu một chiều kèm muối ngẫu nhiên.
 * @param {string} plainPassword
 * @param {number} [rounds=12]
 */
export async function hashPassword(plainPassword, rounds = DEFAULT_COST_ROUNDS) {
  if (typeof plainPassword !== "string" || plainPassword.length === 0) {
    throw new Error("Mật khẩu cần băm không được để trống.");
  }
  return bcrypt.hash(plainPassword, rounds);
}

/**
 * So khớp mật khẩu người dùng nhập với password_hash lưu trong CSDL.
 * @param {string} plainPassword
 * @param {string} passwordHash
 */
export async function verifyPassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) return false;
  return bcrypt.compare(plainPassword, passwordHash);
}

/** Chạy so khớp giả khi không tìm thấy tài khoản để giữ thời gian xử lý ổn định. */
export async function verifyDummyPassword(plainPassword) {
  await bcrypt.compare(plainPassword || "", DUMMY_BCRYPT_HASH);
  return false;
}
