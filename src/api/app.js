import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";

import { traceIdMiddleware } from "./middlewares/trace-id.js";
import { requestLoggerMiddleware } from "./middlewares/request-logger.js";
import { createAuthnMiddleware } from "./middlewares/authn.js";
import { createAuthz } from "./middlewares/authz.js";
import {
  createCustomerSearchRateLimiter,
  createLoginRateLimiters,
  createRefreshRateLimiter,
  createReportExportRateLimiter,
} from "./middlewares/rate-limit.js";
import { notFoundHandler, errorHandler } from "./loi.js";
import { createApiRouter } from "./routes/index.js";
import { openApiDocument } from "./docs/openapi.js";
import { createHealthRepository } from "./repositories/health.repository.js";
import { createAuthRepository } from "./repositories/auth.repository.js";
import { createBranchRepository } from "./repositories/branch.repository.js";
import { createAuditLogRepository } from "./repositories/audit-log.repository.js";
import { createProductRepository } from "./repositories/product.repository.js";
import { createCustomerRepository } from "./repositories/customer.repository.js";
import { createCustomerTagRepository } from "./repositories/customer-tag.repository.js";
import { createOrderRepository } from "./repositories/order.repository.js";
import { createPaymentRepository } from "./repositories/payment.repository.js";
import { createDeliveryRepository } from "./repositories/delivery.repository.js";
import { createBatchRepository } from "./repositories/batch.repository.js";
import { createInventoryRepository } from "./repositories/inventory.repository.js";
import { createLossRepository } from "./repositories/loss.repository.js";
import { createCashbookRepository } from "./repositories/cashbook.repository.js";
import { createOperatingExpenseRepository } from "./repositories/operating-expense.repository.js";
import { createMarketingExpenseRepository } from "./repositories/marketing-expense.repository.js";
import { createCareReminderRepository } from "./repositories/care-reminder.repository.js";
import { createReportRepository } from "./repositories/report.repository.js";
import { createUserRepository } from "./repositories/user.repository.js";
import { createIngredientRepository } from "./repositories/ingredient.repository.js";
import { createRecipeRepository } from "./repositories/recipe.repository.js";
import { createHealthService } from "./services/health.service.js";
import { createAuthService } from "./services/auth.service.js";
import { createBranchService } from "./services/branch.service.js";
import { createProductService } from "./services/product.service.js";
import { createCustomerService } from "./services/customer.service.js";
import { createCustomerTagService } from "./services/customer-tag.service.js";
import { createOrderService } from "./services/order.service.js";
import { createPaymentService } from "./services/payment.service.js";
import { createDeliveryService } from "./services/delivery.service.js";
import { createBatchService } from "./services/batch.service.js";
import { createInventoryService } from "./services/inventory.service.js";
import { createLossService } from "./services/loss.service.js";
import { createCashbookService } from "./services/cashbook.service.js";
import { createOperatingExpenseService } from "./services/operating-expense.service.js";
import { createMarketingExpenseService } from "./services/marketing-expense.service.js";
import { createCareReminderService } from "./services/care-reminder.service.js";
import { createReportService } from "./services/report.service.js";
import { createUserService } from "./services/user.service.js";
import { createIngredientService } from "./services/ingredient.service.js";
import { createRecipeService } from "./services/recipe.service.js";

const DEV_TEST_FALLBACK_JWT_SECRET =
  "dev-test-only-jwt-secret-must-be-replaced-in-env-32-chars";

/**
 * Tạo Express app (không listen) để cả máy chủ thật và Supertest dùng chung.
 *
 * Thứ tự middleware bắt buộc theo docs/api.md:
 *   TraceId → AuthN → AuthZ → Validate → Service → DB.
 *
 * KHÔNG gọi `loadEnvOrExit()` ở đây: chỉ tiến trình thật (`index.js`) kiểm tra biến
 * môi trường, nhờ vậy bộ test không bị chặn và không cần dựng `.env`.
 *
 * @param {{
 *   healthRepository?: object,
 *   authRepository?: object,
 *   branchRepository?: object,
 *   auditLogRepository?: object,
 *   productRepository?: object,
 *   customerRepository?: object,
 *   orderRepository?: object,
 *   appEnv?: string,
 *   stagingDebugToken?: string,
 *   jwtSecret?: string,
 *   jwtExpiresIn?: string,
 *   jwtRefreshExpiresIn?: string,
 *   passwordRounds?: number,
 *   loginRateLimitOptions?: object,
 *   refreshRateLimitOptions?: object,
 *   reportExportRateLimitOptions?: object,
 *   customerSearchRateLimitOptions?: object,
 *   extraRoutes?: (ctx: { router: import("express").Router, authn: Function, authz: object }) => void,
 * }} [deps] cho phép tiêm repository/cấu hình giả khi kiểm thử
 */
export function createApp(deps = {}) {
  const appEnv = deps.appEnv ?? process.env.APP_ENV ?? "development";

  // Bước 6.B — T4: staging/production TUYỆT ĐỐI không được rơi về khóa test công khai.
  const resolvedJwtSecret = deps.jwtSecret ?? process.env.JWT_SECRET ?? "";
  if ((appEnv === "staging" || appEnv === "production") && !resolvedJwtSecret) {
    throw new Error(
      `JWT_SECRET bắt buộc phải được cấu hình khi APP_ENV=${appEnv} (không dùng khóa dự phòng của bộ test).`,
    );
  }
  const jwtSecret = resolvedJwtSecret || DEV_TEST_FALLBACK_JWT_SECRET;
  const jwtExpiresIn = deps.jwtExpiresIn ?? process.env.JWT_EXPIRES_IN ?? "15m";
  const jwtRefreshExpiresIn =
    deps.jwtRefreshExpiresIn ?? process.env.JWT_REFRESH_EXPIRES_IN ?? "7d";

  const healthRepository = deps.healthRepository ?? createHealthRepository();
  const authRepository = deps.authRepository ?? createAuthRepository();
  const branchRepository = deps.branchRepository ?? createBranchRepository();
  const auditLogRepository = deps.auditLogRepository ?? createAuditLogRepository();
  const productRepository = deps.productRepository ?? createProductRepository();
  const customerRepository = deps.customerRepository ?? createCustomerRepository();
  const customerTagRepository =
    deps.customerTagRepository ?? (deps.customerRepository ? null : createCustomerTagRepository());
  const orderRepository = deps.orderRepository ?? createOrderRepository();
  const paymentRepository = deps.paymentRepository ?? createPaymentRepository();
  const deliveryRepository = deps.deliveryRepository ?? createDeliveryRepository();
  const batchRepository = deps.batchRepository ?? createBatchRepository();
  const inventoryRepository = deps.inventoryRepository ?? createInventoryRepository();
  const lossRepository = deps.lossRepository ?? createLossRepository();
  const cashbookRepository = deps.cashbookRepository ?? createCashbookRepository();
  // Tắt tự động ghi sổ quỹ khi test cũ inject mock batch/payment/order không kèm cashbookRepository.
  const cashbookWriteRepository =
    deps.cashbookRepository ??
    (deps.batchRepository || deps.paymentRepository || deps.orderRepository
      ? null
      : cashbookRepository);
  const reportRepository = deps.reportRepository ?? createReportRepository();
  const operatingExpenseRepository =
    deps.operatingExpenseRepository ?? createOperatingExpenseRepository();
  const marketingExpenseRepository =
    deps.marketingExpenseRepository ?? createMarketingExpenseRepository();
  const careReminderRepository = deps.careReminderRepository ?? createCareReminderRepository();
  const userRepository = deps.userRepository ?? createUserRepository();
  const ingredientRepository = deps.ingredientRepository ?? createIngredientRepository();
  const recipeRepository = deps.recipeRepository ?? createRecipeRepository();
  const operatingExpenseCashbookRepository =
    deps.cashbookRepository ?? cashbookWriteRepository ?? createCashbookRepository();
  const careReminderWriteService =
    deps.careReminderService ??
    (deps.careReminderRepository
      ? createCareReminderService({ careReminderRepository, auditLogRepository })
      : deps.paymentRepository || deps.orderRepository
        ? null
        : createCareReminderService({ careReminderRepository, auditLogRepository }));

  const healthService = createHealthService({ healthRepository });
  const authService = createAuthService({
    authRepository,
    branchRepository,
    jwtSecret,
    jwtExpiresIn,
    jwtRefreshExpiresIn,
    passwordRounds: deps.passwordRounds,
  });
  const branchService = createBranchService({ branchRepository });
  const productService = createProductService({ productRepository, auditLogRepository });
  const customerService = createCustomerService({
    customerRepository,
    customerTagRepository,
    auditLogRepository,
    branchRepository,
  });
  const customerTagService =
    deps.customerTagService ??
    (customerTagRepository
      ? createCustomerTagService({ customerTagRepository, auditLogRepository })
      : null);
  const orderService = createOrderService({
    orderRepository,
    customerRepository,
    productRepository,
    auditLogRepository,
    deliveryRepository,
    cashbookRepository: cashbookWriteRepository,
    careReminderService: careReminderWriteService,
  });
  const paymentService = createPaymentService({
    paymentRepository,
    customerRepository,
    auditLogRepository,
    cashbookRepository: cashbookWriteRepository,
    careReminderService: careReminderWriteService,
  });
  const deliveryService = createDeliveryService({ deliveryRepository, auditLogRepository });
  const batchService = createBatchService({
    batchRepository,
    cashbookRepository: cashbookWriteRepository,
  });
  const inventoryService = createInventoryService({ inventoryRepository });
  const lossService = createLossService({ lossRepository, auditLogRepository });
  const cashbookService = createCashbookService({ cashbookRepository, auditLogRepository });
  const operatingExpenseService = createOperatingExpenseService({
    operatingExpenseRepository,
    cashbookRepository: operatingExpenseCashbookRepository,
    auditLogRepository,
  });
  const marketingExpenseService = createMarketingExpenseService({
    marketingExpenseRepository,
    cashbookRepository: operatingExpenseCashbookRepository,
    auditLogRepository,
  });
  const careReminderService =
    deps.careReminderService ??
    createCareReminderService({ careReminderRepository, auditLogRepository });
  const reportService = createReportService({ reportRepository, auditLogRepository });
  const userService = createUserService({
    userRepository,
    auditLogRepository,
    passwordRounds: deps.passwordRounds,
  });
  const ingredientService = createIngredientService({
    ingredientRepository,
    auditLogRepository,
    cashbookRepository: cashbookWriteRepository,
  });
  const recipeService = createRecipeService({
    recipeRepository,
    auditLogRepository,
  });

  const authn = createAuthnMiddleware({ authService });
  const authz = createAuthz({ auditLogRepository });
  const loginRateLimiters = createLoginRateLimiters(deps.loginRateLimitOptions);
  const customerSearchRateLimiter = createCustomerSearchRateLimiter(
    deps.customerSearchRateLimitOptions,
  );
  const refreshRateLimiter = createRefreshRateLimiter(deps.refreshRateLimitOptions);
  const reportExportRateLimiter = createReportExportRateLimiter(
    deps.reportExportRateLimitOptions,
  );

  const app = express();
  app.disable("x-powered-by");
  // Tin cậy reverse proxy (Traefik / OpenResty) 1 lớp để rate-limit đọc đúng IP thật.
  app.set("trust proxy", 1);

  // Bảo mật header (Bước 6.B — T3): CSP bật cho toàn bộ API; chỉ nới riêng cho
  // Swagger UI nội tuyến ở `/docs` và chỉ ở môi trường không phải production.
  const strictHelmet = helmet();
  const docsHelmet = helmet({ contentSecurityPolicy: false });
  app.use((req, res, next) => {
    const isDocsRoute =
      appEnv !== "production" && (req.path === "/docs" || req.path.startsWith("/docs/"));
    return isDocsRoute ? docsHelmet(req, res, next) : strictHelmet(req, res, next);
  });
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(traceIdMiddleware);
  app.use(requestLoggerMiddleware);

  // --- Tài liệu API tự sinh: http://localhost:3001/docs ---
  // Bước 6.B — T2: production KHÔNG mở tài liệu API (tránh lộ toàn bộ hợp đồng).
  if (appEnv !== "production") {
    app.get("/docs.json", (req, res) => {
      res.status(200).json(openApiDocument);
    });
    app.use(
      "/docs",
      swaggerUi.serve,
      swaggerUi.setup(openApiDocument, {
        customSiteTitle: "Những Cô Gái — Tài liệu API",
        swaggerOptions: { persistAuthorization: true, docExpansion: "list" },
      }),
    );
  }

  // --- Toàn bộ endpoint nghiệp vụ nằm dưới /api ---
  const apiRouter = createApiRouter({
    healthService,
    authService,
    branchService,
    productService,
    customerService,
    customerTagService,
    orderService,
    paymentService,
    deliveryService,
    batchService,
    inventoryService,
    lossService,
    cashbookService,
    operatingExpenseService,
    marketingExpenseService,
    careReminderService,
    reportService,
    userService,
    ingredientService,
    recipeService,
    authn,
    authz,
    loginRateLimiters,
    refreshRateLimiter,
    reportExportRateLimiter,
    customerSearchRateLimiter,
    appEnv,
    stagingDebugToken: deps.stagingDebugToken ?? process.env.STAGING_DEBUG_TOKEN ?? "",
  });

  if (typeof deps.extraRoutes === "function") {
    deps.extraRoutes({ router: apiRouter, authn, authz });
  }

  app.use("/api", apiRouter);

  // --- Chuẩn hóa lỗi: 404 APP-002 + khuôn phẳng { code, message, details } ---
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
