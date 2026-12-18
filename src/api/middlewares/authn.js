/**
 * middlewares/authn.js — Tầng 2 AuthN: xác thực Access JWT trong cookie `ncg_access`.
 *
 * Thứ tự bắt buộc theo docs/api.md: TraceId → AuthN → AuthZ → Validate → Service → DB.
 */

import { AppError } from "../loi.js";

export const ACCESS_COOKIE_NAME = "ncg_access";
export const REFRESH_COOKIE_NAME = "ncg_refresh";

/**
 * Tạo middleware AuthN gắn `req.user` và `req.sessionId`.
 * @param {{ authService: object }} deps
 */
export function createAuthnMiddleware({ authService }) {
  return async function authnMiddleware(req, _res, next) {
    try {
      const accessToken = req.cookies?.[ACCESS_COOKIE_NAME];
      if (!accessToken) {
        return next(new AppError("AUTH-001"));
      }

      const authUser = await authService.authenticateAccessToken({ accessToken });
      req.user = authUser;
      req.sessionId = authUser.sessionId;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export default createAuthnMiddleware;
