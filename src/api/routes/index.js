import { Router } from "express";

import { createHealthRouter } from "./health.route.js";
import { createDebugRouter } from "./debug.route.js";
import { createAuthRouter } from "./auth.route.js";
import { createBranchRouter } from "./branch.route.js";

/**
 * Gắn mọi router con dưới tiền tố `/api` (theo docs/api.md Mục 1.1).
 *
 * Chỉ ráp route — không chứa luật nghiệp vụ, không chứa SQL.
 * @param {{
 *   healthService?: object,
 *   authService?: object,
 *   branchService?: object,
 *   authn?: import("express").RequestHandler,
 *   authz?: object,
 *   loginRateLimiters?: object,
 *   appEnv?: string,
 *   stagingDebugToken?: string,
 * }} deps
 */
export function createApiRouter(deps = {}) {
  const router = Router();

  router.use("/health", createHealthRouter(deps));

  if (deps.authService && deps.authn && deps.loginRateLimiters) {
    router.use(
      "/auth",
      createAuthRouter({
        authService: deps.authService,
        authn: deps.authn,
        loginRateLimiters: deps.loginRateLimiters,
        appEnv: deps.appEnv,
      }),
    );
  }

  if (deps.branchService && deps.authn && deps.authz) {
    router.use(
      "/branches",
      createBranchRouter({
        branchService: deps.branchService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  router.use(
    "/debug",
    createDebugRouter({
      appEnv: deps.appEnv,
      stagingDebugToken: deps.stagingDebugToken,
    }),
  );

  return router;
}

export default createApiRouter;
