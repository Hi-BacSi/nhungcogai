/**
 * routes/auth.route.js — Các endpoint xác thực & vòng đời phiên (UC-01, ADR 002).
 *
 * Ranh giới 3 lớp:
 *  - Chỉ kiểm tra DTO bằng Zod, gắn middleware AuthN/RateLimit, gọi `authService`,
 *    và thiết lập/xóa cookie `HttpOnly` (`ncg_access`, `ncg_refresh`).
 *  - KHÔNG bao giờ trả mật khẩu, hash hay token trong JSON body.
 */

import { Router } from "express";
import { z } from "zod";

import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "../middlewares/authn.js";
import { validateBody } from "../middlewares/validate.js";

const loginBodySchema = z
  .object({
    username: z.string().trim().min(1).max(150),
    password: z.string().min(1).max(200),
  })
  .strict();

function buildCookieOptions({ path, maxAge, secure }) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path,
    ...(typeof maxAge === "number" ? { maxAge } : {}),
  };
}

function setAuthCookies(res, tokens, { secure }) {
  res.cookie(
    ACCESS_COOKIE_NAME,
    tokens.accessToken,
    buildCookieOptions({
      path: "/api",
      maxAge: tokens.accessMaxAgeMs,
      secure,
    }),
  );
  res.cookie(
    REFRESH_COOKIE_NAME,
    tokens.refreshToken,
    buildCookieOptions({
      path: "/api/auth",
      maxAge: tokens.refreshMaxAgeMs,
      secure,
    }),
  );
}

function clearAuthCookies(res, { secure }) {
  res.clearCookie(
    ACCESS_COOKIE_NAME,
    buildCookieOptions({ path: "/api", secure }),
  );
  res.clearCookie(
    REFRESH_COOKIE_NAME,
    buildCookieOptions({ path: "/api/auth", secure }),
  );
}

/**
 * Tạo router `/api/auth`.
 * @param {{
 *   authService: object,
 *   authn: import("express").RequestHandler,
 *   loginRateLimiters: {
 *     ipLimiter: import("express").RequestHandler,
 *     accountLimiter: import("express").RequestHandler,
 *   },
 *   refreshRateLimiter?: import("express").RequestHandler,
 *   appEnv?: string,
 * }} deps
 */
export function createAuthRouter({
  authService,
  authn,
  loginRateLimiters,
  refreshRateLimiter = (_req, _res, next) => next(),
  appEnv = "development",
}) {
  const router = Router();
  const isSecureCookie = appEnv === "staging" || appEnv === "production";

  // 1. Đăng nhập — RateLimit (IP + tài khoản) → DTO Zod → Service → Cookie HttpOnly.
  router.post(
    "/login",
    loginRateLimiters.ipLimiter,
    loginRateLimiters.accountLimiter,
    validateBody(loginBodySchema),
    async (req, res, next) => {
      try {
        const result = await authService.login({
          username: req.body.username,
          password: req.body.password,
        });
        setAuthCookies(res, result.tokens, { secure: isSecureCookie });
        res.status(200).json(result.payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // 2. Làm mới Access JWT bằng Refresh Token trong cookie `ncg_refresh`.
  //    Rate limit theo IP chống bơm request liên tục (Bước 6.B — B4).
  router.post("/refresh", refreshRateLimiter, async (req, res, next) => {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
      const result = await authService.refresh({ refreshToken });
      setAuthCookies(res, result.tokens, { secure: isSecureCookie });
      res.status(200).json(result.payload);
    } catch (err) {
      next(err);
    }
  });

  // 3. Đăng xuất — thu hồi phiên ở server và xóa sạch 2 cookie.
  router.post("/logout", authn, async (req, res, next) => {
    try {
      const result = await authService.logout({
        sessionId: req.sessionId,
        userId: req.user.id,
      });
      clearAuthCookies(res, { secure: isSecureCookie });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // 4. Xem phiên & bộ quyền 2 trục hiện tại.
  router.get("/me", authn, async (req, res, next) => {
    try {
      const result = await authService.getMe({ userId: req.user.id });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createAuthRouter;
