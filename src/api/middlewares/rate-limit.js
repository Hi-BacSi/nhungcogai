/**
 * middlewares/rate-limit.js — Giới hạn tần suất đăng nhập theo IP và theo tài khoản.
 *
 * Bảo vệ POST /api/auth/login chống dò mật khẩu liên tục (song song với khóa mềm
 * 5 lần sai → 15 phút AUTH-004 lưu bền trong bảng `users`).
 * Khi vượt ngưỡng trả chuẩn `429 APP-003` thông qua `loi.js`.
 */

import { rateLimit } from "express-rate-limit";

import { AppError } from "../loi.js";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

/**
 * Tạo cặp middleware rate limit cho `POST /api/auth/login`:
 *  1. `ipLimiter`: giới hạn theo địa chỉ IP (mặc định 20 lần / 15 phút).
 *  2. `accountLimiter`: giới hạn theo `username` chuẩn hóa (mặc định 10 lần / 15 phút).
 *
 * @param {{
 *   enabled?: boolean,
 *   ipWindowMs?: number,
 *   ipMax?: number,
 *   accountWindowMs?: number,
 *   accountMax?: number,
 * }} [options]
 */
export function createLoginRateLimiters(options = {}) {
  const {
    enabled = true,
    ipWindowMs = FIFTEEN_MINUTES_MS,
    ipMax = 20,
    accountWindowMs = FIFTEEN_MINUTES_MS,
    accountMax = 10,
  } = options;

  if (!enabled) {
    const noop = (_req, _res, next) => next();
    return { ipLimiter: noop, accountLimiter: noop };
  }

  const rateLimitHandler = (_req, _res, next) => {
    next(new AppError("APP-003"));
  };

  const ipLimiter = rateLimit({
    windowMs: ipWindowMs,
    limit: ipMax,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler,
  });

  const accountLimiter = rateLimit({
    windowMs: accountWindowMs,
    limit: accountMax,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => typeof req.body?.username !== "string" || req.body.username.trim().length === 0,
    keyGenerator: (req) => req.body.username.trim().toLowerCase(),
    validate: { keyGeneratorIpFallback: false },
    handler: rateLimitHandler,
  });

  return { ipLimiter, accountLimiter };
}

/**
 * Giới hạn tần suất tra cứu khách `GET /api/customers?q=` (UC-09, SCR-06).
 *
 * Đếm theo TÀI KHOẢN đang đăng nhập (fallback IP) vì endpoint gõ-tới-đâu-tìm-tới-đó
 * sẽ bắn rất nhiều request — cần chặn dò danh bạ khách hàng hàng loạt.
 * Vượt ngưỡng trả chuẩn `429 APP-003`.
 *
 * @param {{ enabled?: boolean, windowMs?: number, max?: number }} [options]
 */
export function createCustomerSearchRateLimiter(options = {}) {
  const { enabled = true, windowMs = 60 * 1000, max = 60 } = options;

  if (!enabled) {
    return (_req, _res, next) => next();
  }

  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => (req.user?.id != null ? `user:${req.user.id}` : `ip:${req.ip}`),
    validate: { keyGeneratorIpFallback: false },
    handler: (_req, _res, next) => next(new AppError("APP-003")),
  });
}

export default createLoginRateLimiters;
