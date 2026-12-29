import { Router } from "express";

import { createHealthRouter } from "./health.route.js";
import { createDebugRouter } from "./debug.route.js";
import { createAuthRouter } from "./auth.route.js";
import { createBranchRouter } from "./branch.route.js";
import { createProductRouter, createComboRouter } from "./product.route.js";
import { createCustomerRouter } from "./customer.route.js";
import { createCustomerTagRouter } from "./customer-tag.route.js";
import { createOrderRouter } from "./order.route.js";
import {
  createDeliveryRouter,
  createDeliveryActionRouter,
} from "./delivery.route.js";
import { createPaymentActionRouter } from "./payment.route.js";
import { createBatchRouter } from "./batch.route.js";
import { createInventoryRouter } from "./inventory.route.js";
import { createLossRouter } from "./loss.route.js";
import { createCashbookRouter, createCodRemittanceRouter } from "./cashbook.route.js";
import { createOperatingExpenseRouter } from "./operating-expense.route.js";
import { createMarketingExpenseRouter } from "./marketing-expense.route.js";
import { createCareReminderRouter } from "./care-reminder.route.js";
import { createReportRouter } from "./report.route.js";
import { createUserRouter } from "./user.route.js";
import {
  createIngredientRouter,
  createIngredientReceiptRouter,
  createIngredientStockRouter,
} from "./ingredient.route.js";
import { createRecipeRouter } from "./recipe.route.js";

/**
 * Gắn mọi router con dưới tiền tố `/api` (theo docs/api.md Mục 1.1).
 *
 * Chỉ ráp route — không chứa luật nghiệp vụ, không chứa SQL.
 * @param {{
 *   healthService?: object,
 *   authService?: object,
 *   branchService?: object,
 *   productService?: object,
 *   customerService?: object,
 *   orderService?: object,
 *   paymentService?: object,
 *   authn?: import("express").RequestHandler,
 *   authz?: object,
 *   loginRateLimiters?: object,
 *   refreshRateLimiter?: import("express").RequestHandler,
 *   reportExportRateLimiter?: import("express").RequestHandler,
 *   customerSearchRateLimiter?: import("express").RequestHandler,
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
        refreshRateLimiter: deps.refreshRateLimiter,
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

  if (deps.productService && deps.authn && deps.authz) {
    router.use(
      "/products",
      createProductRouter({
        productService: deps.productService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
    router.use(
      "/combos",
      createComboRouter({
        productService: deps.productService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (
    deps.customerService &&
    deps.authn &&
    deps.authz &&
    deps.customerSearchRateLimiter
  ) {
    router.use(
      "/customers",
      createCustomerRouter({
        customerService: deps.customerService,
        careReminderService: deps.careReminderService ?? null,
        authn: deps.authn,
        authz: deps.authz,
        customerSearchRateLimiter: deps.customerSearchRateLimiter,
      }),
    );
  }

  if (deps.customerTagService && deps.authn && deps.authz) {
    router.use(
      "/customer-tags",
      createCustomerTagRouter({
        customerTagService: deps.customerTagService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.orderService && deps.authn && deps.authz) {
    router.use(
      "/orders",
      createOrderRouter({
        orderService: deps.orderService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.deliveryService && deps.authn && deps.authz) {
    router.use(
      "/deliveries",
      createDeliveryRouter({
        deliveryService: deps.deliveryService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
    router.use(
      "/orders",
      createDeliveryActionRouter({
        deliveryService: deps.deliveryService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.paymentService && deps.authn && deps.authz) {
    router.use(
      "/orders",
      createPaymentActionRouter({
        paymentService: deps.paymentService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.batchService && deps.authn && deps.authz) {
    router.use(
      "/batches",
      createBatchRouter({
        batchService: deps.batchService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.inventoryService && deps.authn && deps.authz) {
    router.use(
      "/inventory",
      createInventoryRouter({
        inventoryService: deps.inventoryService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.lossService && deps.authn && deps.authz) {
    router.use(
      "/inventory/losses",
      createLossRouter({
        lossService: deps.lossService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.cashbookService && deps.authn && deps.authz) {
    router.use(
      "/cashbook",
      createCashbookRouter({
        cashbookService: deps.cashbookService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
    router.use(
      "/cod-remittances",
      createCodRemittanceRouter({
        cashbookService: deps.cashbookService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.operatingExpenseService && deps.authn && deps.authz) {
    router.use(
      "/operating-expenses",
      createOperatingExpenseRouter({
        operatingExpenseService: deps.operatingExpenseService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.marketingExpenseService && deps.authn && deps.authz) {
    router.use(
      "/marketing-expenses",
      createMarketingExpenseRouter({
        marketingExpenseService: deps.marketingExpenseService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.careReminderService && deps.authn && deps.authz) {
    router.use(
      "/care-reminders",
      createCareReminderRouter({
        careReminderService: deps.careReminderService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.reportService && deps.authn && deps.authz) {
    router.use(
      "/reports",
      createReportRouter({
        reportService: deps.reportService,
        authn: deps.authn,
        authz: deps.authz,
        reportExportRateLimiter: deps.reportExportRateLimiter,
      }),
    );
  }

  if (deps.userService && deps.authn && deps.authz) {
    router.use(
      "/users",
      createUserRouter({
        userService: deps.userService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.ingredientService && deps.authn && deps.authz) {
    router.use(
      "/ingredients",
      createIngredientRouter({
        ingredientService: deps.ingredientService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
    router.use(
      "/ingredient-receipts",
      createIngredientReceiptRouter({
        ingredientService: deps.ingredientService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
    router.use(
      "/ingredient-stock",
      createIngredientStockRouter({
        ingredientService: deps.ingredientService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  if (deps.recipeService && deps.authn && deps.authz) {
    router.use(
      "/recipes",
      createRecipeRouter({
        recipeService: deps.recipeService,
        authn: deps.authn,
        authz: deps.authz,
      }),
    );
  }

  // Chỉ gắn khi APP_ENV = staging và có STAGING_DEBUG_TOKEN (xem debug.route.js).
  router.use(
    "/debug",
    createDebugRouter({ appEnv: deps.appEnv, stagingDebugToken: deps.stagingDebugToken }),
  );

  return router;
}

export default createApiRouter;
