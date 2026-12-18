/**
 * lib/jwt.js — Ký/xác thực Access JWT (HS256, `jose`) và sinh/băm Refresh Token (SHA-256).
 *
 * Đối chiếu ADR 002:
 *  - Access JWT 15 phút (`JWT_EXPIRES_IN`), payload tối giản `{ sub, sid, iat, exp }`.
 *  - Refresh Token ngẫu nhiên 32 byte, lưu SHA-256 hash trong `user_sessions.token_hash`.
 *  - Gia hạn trượt 7 ngày (`JWT_REFRESH_EXPIRES_IN`), tối đa tuyệt đối 30 ngày kể từ `created_at`.
 */

import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

const DURATION_UNITS_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export const ABSOLUTE_REFRESH_MAX_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Đổi chuỗi thời lượng kiểu `15m`, `7d`, `3600s` sang mili-giây.
 * @param {string | number} raw
 * @param {number} fallbackMs
 */
export function parseDurationMs(raw, fallbackMs) {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  if (typeof raw !== "string") return fallbackMs;
  const match = /^(\d+)\s*([smhd])$/i.exec(raw.trim());
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  return value * DURATION_UNITS_MS[unit];
}

function getSecretKey(jwtSecret) {
  if (!jwtSecret || typeof jwtSecret !== "string") {
    throw new Error("JWT_SECRET chưa được cấu hình.");
  }
  return new TextEncoder().encode(jwtSecret);
}

/**
 * Ký Access JWT tối giản `{ sub, sid }` bằng thuật toán HS256.
 * @param {{ userId: string | number, sessionId: string | number, jwtSecret: string, expiresIn?: string, nowMs?: number }} params
 */
export async function signAccessJwt({
  userId,
  sessionId,
  jwtSecret,
  expiresIn = "15m",
  nowMs = Date.now(),
}) {
  const secretKey = getSecretKey(jwtSecret);
  const ttlMs = parseDurationMs(expiresIn, 15 * 60 * 1000);
  const iatSec = Math.floor(nowMs / 1000);
  const expSec = Math.floor((nowMs + ttlMs) / 1000);

  return new SignJWT({ sid: String(sessionId) })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(String(userId))
    .setIssuedAt(iatSec)
    .setExpirationTime(expSec)
    .sign(secretKey);
}

/**
 * Xác thực Access JWT; trả `{ userId, sessionId, iat, exp }` hoặc `null` nếu hỏng/hết hạn.
 * @param {{ token: string, jwtSecret: string, nowMs?: number }} params
 */
export async function verifyAccessJwt({ token, jwtSecret, nowMs = Date.now() }) {
  if (!token || typeof token !== "string") return null;
  try {
    const secretKey = getSecretKey(jwtSecret);
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
      currentDate: new Date(nowMs),
    });
    if (!payload?.sub || !payload?.sid) return null;
    return {
      userId: String(payload.sub),
      sessionId: String(payload.sid),
      iat: payload.iat ?? null,
      exp: payload.exp ?? null,
    };
  } catch {
    return null;
  }
}

/** Sinh Refresh Token ngẫu nhiên 256-bit (64 ký tự hex). */
export function generateRefreshToken() {
  return crypto.randomBytes(32).toString("hex");
}

/** Băm SHA-256 Refresh Token trước khi lưu hoặc tra cứu trong `user_sessions.token_hash`. */
export function hashRefreshToken(refreshToken) {
  if (!refreshToken || typeof refreshToken !== "string") {
    throw new Error("Refresh token không hợp lệ.");
  }
  return crypto.createHash("sha256").update(refreshToken).digest("hex");
}
