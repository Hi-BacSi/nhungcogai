import { describe, it, expect, afterEach, vi } from "vitest";
import request from "supertest";
import { PassThrough } from "node:stream";

import { createApp } from "../../src/api/app.js";
import { createLogger, logger, stripQueryString } from "../../src/api/config/logger.js";
import { maskAddress } from "../../src/api/lib/phone.js";
import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { signAccessJwt } from "../../src/api/lib/jwt.js";

/**
 * tests/integration/security-hardening.test.js — Kiểm chứng các bản vá bảo mật
 * của Bước 6.B (xem `docs/ket-qua-ra-soat-bao-mat-6b.md`).
 *
 *  - B2: không ghi query string (SĐT khách) vào log / Sentry / `audit_logs`.
 *  - B3: Shipper khác chi nhánh không xem được chi tiết đơn (403 AUTH-002).
 *  - B4: `POST /api/auth/refresh` có giới hạn tần suất (429 APP-003).
 *  - T1: `GET /api/reports/pnl/exports` có giới hạn tần suất theo tài khoản.
 *  - T2: `/docs`, `/docs.json` tắt ở production.
 *  - T3: CSP bật cho router nghiệp vụ, chỉ nới cho Swagger UI.
 *  - T4: staging/production không dùng khóa JWT dự phòng của bộ test.
 *
 * Chạy được trên máy CHƯA BẬT PostgreSQL: mọi repository được tiêm giả (DI).
 */

const TEST_JWT_SECRET = "integration-security-test-secret-32-chars";
const CUSTOMER_PHONE = "0909888777";

/**
 * Dựng app giả lập với đủ repository cần cho các kịch bản bảo mật.
 * @param {object} [options]
 */
function buildSecurityHarness(options = {}) {
  const {
    appEnv = "test",
    refreshRateLimitOptions = { enabled: false },
    reportExportRateLimitOptions = { enabled: false },
    customerSearchRateLimitOptions = { enabled: false },
    loginRateLimitOptions = { enabled: false },
  } = options;

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@local",
        full_name: "Chủ Shop",
        is_active: true,
        assignments: [
          {
            role_code: ROLES.ADMIN,
            role_name: "Chủ shop",
            scope_type: SCOPE_TYPES.GLOBAL,
            branch_id: null,
          },
        ],
      },
    ],
    [
      "4",
      {
        id: 4,
        username: "shipper.sg@local",
        full_name: "Shipper Sài Gòn",
        is_active: true,
        assignments: [
          {
            role_code: ROLES.SHIPPER,
            role_name: "Giao hàng SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
        ],
      },
    ],
    [
      "20",
      {
        id: 20,
        username: "multi.sg.bl@local",
        full_name: "Bếp SG kiêm Sale Bảo Lộc",
        is_active: true,
        assignments: [
          {
            role_code: ROLES.BRANCH_OPS,
            role_name: "Vận hành SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
          {
            role_code: ROLES.SALE_CSKH,
            role_name: "Sale Bảo Lộc",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 2,
          },
        ],
      },
    ],
    [
      "21",
      {
        id: 21,
        username: "multi.branch.shipper@local",
        full_name: "Bếp SG kiêm Shipper Bảo Lộc",
        is_active: true,
        assignments: [
          {
            role_code: ROLES.BRANCH_OPS,
            role_name: "Vận hành SG",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
          },
          {
            role_code: ROLES.SHIPPER,
            role_name: "Giao hàng Bảo Lộc",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 2,
          },
        ],
      },
    ],
  ]);

  const sessions = new Map([
    ["900", { id: 900, user_id: 1, revoked_at: null, expires_at: new Date(Date.now() + 86400000) }],
    ["901", { id: 901, user_id: 4, revoked_at: null, expires_at: new Date(Date.now() + 86400000) }],
    ["920", { id: 920, user_id: 20, revoked_at: null, expires_at: new Date(Date.now() + 86400000) }],
    ["921", { id: 921, user_id: 21, revoked_at: null, expires_at: new Date(Date.now() + 86400000) }],
  ]);

  const state = { audits: [], orderDetailCalls: [] };

  const authRepository = {
    async findUserById(id) {
      return users.get(String(id)) ?? null;
    },
    async findActiveAssignmentsByUserId(id) {
      return users.get(String(id))?.assignments ?? [];
    },
    async findSessionById(id) {
      return sessions.get(String(id)) ?? null;
    },
    async findSessionByTokenHash() {
      return null; // Refresh token không tồn tại -> AUTH-001, đủ để đếm rate limit.
    },
    async revokeSessionById() {},
    async rotateSessionToken() {
      return true;
    },
    async findUserByUsername() {
      return null;
    },
    async resetFailedLogin() {},
    async incrementFailedLogin() {},
    async createSession() {
      return { id: 999 };
    },
  };

  const branchRepository = {
    async listBranches() {
      return {
        rows: [
          { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" },
          { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED" },
        ],
        total: 2,
      };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push(entry);
    },
  };

  const customerRepository = {
    async searchCustomers() {
      return { data: [], meta: { page: 1, limit: 5, total: 0, total_pages: 0 } };
    },
  };

  const orderRepository = {
    async listOrders() {
      return {
        rows: [
          {
            id: 101,
            order_code: "ORD-SG-20261220-001",
            branch_id: 1,
            branch_code: "SG",
            customer_phone_snapshot: CUSTOMER_PHONE,
            delivery_address_snapshot: "12 Nguyễn Trãi, Phường 5, Quận 1, TP.HCM",
            status: "PREPARING",
            payment_status: "UNPAID",
          },
          {
            id: 102,
            order_code: "ORD-BL-20261220-001",
            branch_id: 2,
            branch_code: "BL",
            customer_phone_snapshot: CUSTOMER_PHONE,
            delivery_address_snapshot: "88 Lê Lợi, Phường 1, Bảo Lộc",
            status: "PREPARING",
            payment_status: "UNPAID",
          },
        ],
        total: 2,
      };
    },
    async findOrderDetailById(id) {
      state.orderDetailCalls.push(Number(id));
      const isSg = Number(id) === 101;
      return {
        id: Number(id),
        order_code: isSg ? "ORD-SG-20261220-001" : "ORD-BL-20261220-001",
        branch_id: isSg ? 1 : 2,
        branch_code: isSg ? "SG" : "BL",
        customer_id: 1,
        assigned_shipper_user_id: 4, // Cùng shipper nhưng KHÁC chi nhánh (BL vs SG).
        customer_name_snapshot: "Chị Lan",
        customer_phone_snapshot: CUSTOMER_PHONE,
        delivery_address_snapshot: "88 Lê Lợi, Phường 1, Bảo Lộc",
        delivery_method: "INTERNAL_BIKE",
        status: "DELIVERING",
        payment_status: "UNPAID",
        items: [],
      };
    },
  };

  const inventoryRepository = {
    async listInventoryBatches() {
      const base = {
        product_id: 1,
        product_name: "Sữa chua nếp cẩm",
        shelf_life_days: 9,
        expiring_soon_days: 2,
        cooked_date: "2026-12-18",
        expires_at: new Date(Date.now() + 86400000 * 5).toISOString(),
        initial_quantity: 40,
        remaining_quantity: 30,
        funding_source: "BRANCH_FUND",
        purchase_note: null,
      };
      return {
        data: [
          {
            ...base,
            id: 301,
            branch_id: 1,
            branch_code: "SG",
            branch_name: "Sài Gòn",
            batch_code: "SG-20261218-01",
            ingredient_cost_vnd: 200000,
            unit_actual_cost_vnd: 4000,
          },
          {
            ...base,
            id: 302,
            branch_id: 2,
            branch_code: "BL",
            branch_name: "Bảo Lộc",
            batch_code: "BL-20261218-01",
            ingredient_cost_vnd: 220000,
            unit_actual_cost_vnd: 4500,
          },
        ],
        total: 2,
        summary: { available_quantity: 60, expiring_soon_quantity: 0, expired_quantity: 0 },
      };
    },
  };

  const deliveryRepository = {
    async listDeliveries() {
      const base = {
        delivery_method: "INTERNAL_BIKE",
        delivery_scheduled_at: new Date().toISOString(),
        status: "READY_FOR_DELIVERY",
        payment_status: "UNPAID",
        customer_name_snapshot: "Chị Lan",
        customer_phone_snapshot: CUSTOMER_PHONE,
        total_payable_vnd: 45000,
      };
      return {
        rows: [
          {
            ...base,
            id: 401,
            order_code: "ORD-SG-20261220-001",
            branch_id: 1,
            branch_code: "SG",
            delivery_address_snapshot: "12 Nguyễn Trãi, Phường 5, Quận 1, TP.HCM",
          },
          {
            ...base,
            id: 402,
            order_code: "ORD-BL-20261220-001",
            branch_id: 2,
            branch_code: "BL",
            delivery_address_snapshot: "88 Lê Lợi, Phường 1, Bảo Lộc",
          },
        ],
        total: 2,
      };
    },
  };

  const reportRepository = {
    async findBranchPnlRows() {
      return [
        {
          branch_id: 1,
          branch_code: "SG",
          branch_name: "Sài Gòn",
          branch_status: "ACTIVE",
          actual_revenue_vnd: 45000,
          payment_count: 1,
          cogs_vnd: 19845,
          allocation_count: 1,
        },
      ];
    },
    async countUncostedBatches() {
      return 0;
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    customerRepository,
    orderRepository,
    inventoryRepository,
    deliveryRepository,
    reportRepository,
    appEnv,
    jwtSecret: TEST_JWT_SECRET,
    loginRateLimitOptions,
    refreshRateLimitOptions,
    reportExportRateLimitOptions,
    customerSearchRateLimitOptions,
  });

  /** Ký cookie Access JWT cho user/session có sẵn (không cần gọi /login). */
  async function accessCookie(userId, sessionId) {
    const token = await signAccessJwt({
      userId,
      sessionId,
      jwtSecret: TEST_JWT_SECRET,
      expiresIn: "15m",
    });
    return `ncg_access=${token}`;
  }

  return { app, state, accessCookie, auditLogRepository };
}

/** Thu mọi dòng log (mọi mức) của logger dùng chung trong một lần chạy. */
function captureGlobalLogger() {
  const lines = [];
  const record = (first, second) => {
    lines.push(JSON.stringify([first, second]));
  };
  const spies = [
    vi.spyOn(logger, "info").mockImplementation(record),
    vi.spyOn(logger, "warn").mockImplementation(record),
    vi.spyOn(logger, "error").mockImplementation(record),
    vi.spyOn(logger, "debug").mockImplementation(record),
  ];
  return {
    lines,
    text: () => lines.join("\n"),
    restore: () => spies.forEach((spy) => spy.mockRestore()),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("B2 — stripQueryString bỏ query string", () => {
  it("cắt phần ?query, giữ nguyên path", () => {
    expect(stripQueryString("/api/customers?q=0909888777")).toBe("/api/customers");
    expect(stripQueryString("/api/orders?q=Chi+Th%E1%BA%A3o&page=2")).toBe("/api/orders");
  });

  it("giữ nguyên path không có query và xử lý giá trị rỗng", () => {
    expect(stripQueryString("/api/health")).toBe("/api/health");
    expect(stripQueryString("/api/health?")).toBe("/api/health");
    expect(stripQueryString(undefined)).toBe("");
    expect(stripQueryString(null)).toBe("");
    expect(stripQueryString(123)).toBe("");
  });
});

describe("UAT #1 — maskAddress che số nhà / tên đường", () => {
  it("địa chỉ 4 đoạn chỉ giữ khu vực 2 đoạn cuối", () => {
    expect(maskAddress("12 Nguyễn Trãi, Phường 5, Quận 1, TP.HCM")).toBe("***, Quận 1, TP.HCM");
    expect(maskAddress("12 Nguyễn Trãi, Phường 5, Quận 1, TP.HCM")).not.toContain("Nguyễn Trãi");
  });

  it("địa chỉ 2 đoạn giữ đoạn sau", () => {
    expect(maskAddress("123 Đường Test, Quận 1")).toBe("***, Quận 1");
  });

  it("địa chỉ 1 đoạn che toàn bộ", () => {
    expect(maskAddress("123 Đường Test")).toBe("Đã ẩn địa chỉ chi tiết");
  });

  it("rỗng hoặc null trả null", () => {
    expect(maskAddress("")).toBeNull();
    expect(maskAddress(null)).toBeNull();
    expect(maskAddress(undefined)).toBeNull();
  });
});

describe("B2 — REDACT_PATHS che số điện thoại khách trong log", () => {
  it("che phone, customer_phone, customer_phone_snapshot (kể cả lồng 1 cấp)", () => {
    const buffer = new PassThrough();
    const chunks = [];
    buffer.on("data", (chunk) => chunks.push(chunk.toString("utf8")));

    const testLogger = createLogger({ level: "info", destination: buffer });

    testLogger.info(
      {
        phone: CUSTOMER_PHONE,
        customer_phone: CUSTOMER_PHONE,
        customer_phone_snapshot: CUSTOMER_PHONE,
        order: { phone: CUSTOMER_PHONE, customer_phone_snapshot: CUSTOMER_PHONE },
        keep: "giu-nguyen",
      },
      "kiểm tra che dữ liệu",
    );

    const output = chunks.join("");
    expect(output).toContain("[REDACTED]");
    expect(output).toContain("giu-nguyen");
    expect(output).not.toContain(CUSTOMER_PHONE);
    expect(output).not.toContain("0909");
  });
});

describe("B2 — SĐT trên query string không lọt vào log và audit_logs", () => {
  it("GET /api/customers?q=SĐT bị chặn quyền: log chỉ ghi path, audit không chứa SĐT", async () => {
    const { app, state, accessCookie } = buildSecurityHarness();
    const capture = captureGlobalLogger();

    try {
      const cookie = await accessCookie(4, 901); // SHIPPER không được gọi /api/customers
      const res = await request(app)
        .get(`/api/customers?q=${CUSTOMER_PHONE}`)
        .set("Cookie", cookie);

      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");

      // 1. Không dòng log nào chứa SĐT khách.
      expect(capture.text()).not.toContain(CUSTOMER_PHONE);
      expect(capture.text()).not.toContain("?q=");

      // 2. Dòng log request chỉ ghi pathname.
      const loggedLines = capture.lines.map((line) => JSON.parse(line));
      const requestLine = loggedLines
        .map(([first]) => first)
        .find((payload) => payload && payload.path === "/api/customers");
      expect(requestLine).toBeTruthy();
      expect(requestLine.path).toBe("/api/customers");

      // 3. audit_logs.AUTH_DENIED cũng không chứa SĐT.
      expect(state.audits).toHaveLength(1);
      const denied = state.audits[0];
      expect(denied.actionType).toBe("AUTH_DENIED");
      expect(denied.entityType).toBe("customers");
      expect(denied.reason).toContain("GET /api/customers");
      expect(denied.reason).not.toContain(CUSTOMER_PHONE);
      expect(denied.reason).not.toContain("?q=");
    } finally {
      capture.restore();
    }
  });
});

describe("B3 — Shipper khác chi nhánh không xem được chi tiết đơn", () => {
  it("đơn thuộc chi nhánh Bảo Lộc, shipper chỉ có phạm vi Sài Gòn -> 403 AUTH-002", async () => {
    const { app, state, accessCookie } = buildSecurityHarness();

    const cookie = await accessCookie(4, 901);
    const res = await request(app).get("/api/orders/77").set("Cookie", cookie);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      code: "AUTH-002",
      message: "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
      details: [],
    });
    // Không trả SĐT/địa chỉ khách.
    expect(JSON.stringify(res.body)).not.toContain(CUSTOMER_PHONE);

    // Đã ghi nhật ký truy cập bị từ chối.
    const denied = state.audits.find((entry) => entry.actionType === "AUTH_DENIED");
    expect(denied).toBeTruthy();
    expect(denied.entityType).toBe("orders");
    expect(denied.reason).not.toContain(CUSTOMER_PHONE);
  });

  it("kiểm phạm vi chi nhánh chạy TRƯỚC khi trả dữ liệu (service có đọc đơn nhưng không lộ)", async () => {
    const { app, accessCookie, state } = buildSecurityHarness();

    const cookie = await accessCookie(4, 901);
    await request(app).get("/api/orders/77").set("Cookie", cookie);

    // Đơn đã được đọc để kiểm quyền, nhưng phản hồi 403 không kèm dữ liệu đơn.
    expect(state.orderDetailCalls).toContain(77);
  });
});

describe("B4 — POST /api/auth/refresh có giới hạn tần suất", () => {
  it("vượt ngưỡng -> 429 APP-003", async () => {
    const { app } = buildSecurityHarness({
      refreshRateLimitOptions: { enabled: true, max: 2, windowMs: 60_000 },
    });

    const first = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", "ncg_refresh=token-khong-ton-tai");
    const second = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", "ncg_refresh=token-khong-ton-tai");
    const third = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", "ncg_refresh=token-khong-ton-tai");

    expect(first.status).toBe(401);
    expect(first.body.code).toBe("AUTH-001");
    expect(second.status).toBe(401);
    expect(third.status).toBe(429);
    expect(third.body).toEqual({
      code: "APP-003",
      message: "Bạn đang thao tác quá nhanh, vui lòng chờ một lát rồi thử lại.",
      details: [],
    });
  });
});

describe("T1 — GET /api/reports/pnl/exports có giới hạn tần suất theo tài khoản", () => {
  it("10 lần/phút mặc định; với ngưỡng test 2 lần -> lần thứ 3 trả 429 APP-003", async () => {
    const { app, accessCookie } = buildSecurityHarness({
      reportExportRateLimitOptions: { enabled: true, max: 2, windowMs: 60_000 },
    });

    const cookie = await accessCookie(1, 900);
    const path = "/api/reports/pnl/exports?from=2026-12-01&to=2026-12-19&format=csv";

    const first = await request(app).get(path).set("Cookie", cookie);
    const second = await request(app).get(path).set("Cookie", cookie);
    const third = await request(app).get(path).set("Cookie", cookie);

    expect(first.status).toBe(200);
    expect(first.headers["content-type"]).toMatch(/text\/csv/);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(third.body.code).toBe("APP-003");
  });
});

describe("T2 & T3 — /docs chỉ mở ngoài production; CSP bật cho router nghiệp vụ", () => {
  it("production: /docs và /docs.json trả 404 APP-002, /api/health vẫn có CSP", async () => {
    const { app } = buildSecurityHarness({ appEnv: "production" });

    const docs = await request(app).get("/docs/");
    const docsJson = await request(app).get("/docs.json");
    const health = await request(app).get("/api/health");

    expect(docs.status).toBe(404);
    expect(docs.body.code).toBe("APP-002");
    expect(docsJson.status).toBe(404);
    expect(docsJson.body.code).toBe("APP-002");

    expect(health.status).toBe(200);
    expect(health.headers["content-security-policy"]).toBeTruthy();
  });

  it("development: /docs mở được (không CSP) nhưng /api/health vẫn có CSP", async () => {
    const { app } = buildSecurityHarness({ appEnv: "development" });

    const docs = await request(app).get("/docs/");
    const health = await request(app).get("/api/health");

    expect(docs.status).toBe(200);
    expect(docs.headers["content-type"]).toMatch(/text\/html/);
    expect(docs.headers["content-security-policy"]).toBeUndefined();

    expect(health.status).toBe(200);
    expect(health.headers["content-security-policy"]).toBeTruthy();
  });
});

describe("T4 — chặn khóa JWT dự phòng ở staging/production", () => {
  const originalSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  it("staging/production thiếu JWT_SECRET -> ném lỗi rõ ràng", () => {
    delete process.env.JWT_SECRET;

    expect(() => createApp({ appEnv: "staging" })).toThrow(/JWT_SECRET/);
    expect(() => createApp({ appEnv: "production" })).toThrow(/JWT_SECRET/);
  });

  it("development vẫn khởi tạo được bằng khóa dự phòng của bộ test", () => {
    delete process.env.JWT_SECRET;

    expect(() => createApp({ appEnv: "development" })).not.toThrow();
  });

  it("staging có JWT_SECRET tường minh -> khởi tạo bình thường", () => {
    delete process.env.JWT_SECRET;

    expect(() => createApp({ appEnv: "staging", jwtSecret: TEST_JWT_SECRET })).not.toThrow();
  });
});

describe("TD-018 — xét quyền field-level theo branch_id từng dòng (đa vai trò chéo chi nhánh)", () => {
  it("BRANCH_OPS SG + SALE_CSKH BL: inventory giữ giá vốn dòng SG, ẩn giá vốn dòng BL", async () => {
    const { app, accessCookie } = buildSecurityHarness();
    const cookie = await accessCookie(20, 920);

    const res = await request(app).get("/api/inventory/batches").set("Cookie", cookie);
    expect(res.status).toBe(200);
    const sgRow = res.body.data.find((row) => row.branch_id === 1);
    const blRow = res.body.data.find((row) => row.branch_id === 2);
    expect(sgRow.unit_actual_cost_vnd).toBe(4000);
    expect(sgRow.ingredient_cost_vnd).toBe(200000);
    expect(blRow).not.toHaveProperty("unit_actual_cost_vnd");
    expect(blRow).not.toHaveProperty("ingredient_cost_vnd");
  });

  it("BRANCH_OPS SG + SALE_CSKH BL: orders che SĐT/địa chỉ dòng SG, giữ nguyên dòng BL", async () => {
    const { app, accessCookie } = buildSecurityHarness();
    const cookie = await accessCookie(20, 920);

    const listRes = await request(app).get("/api/orders").set("Cookie", cookie);
    expect(listRes.status).toBe(200);
    const sgOrder = listRes.body.data.find((row) => row.branch_id === 1);
    const blOrder = listRes.body.data.find((row) => row.branch_id === 2);
    expect(sgOrder.customer_phone_snapshot).toBe("0909***777");
    expect(sgOrder.delivery_address_snapshot).toContain("***");
    expect(blOrder.customer_phone_snapshot).toBe(CUSTOMER_PHONE);
    expect(blOrder.delivery_address_snapshot).toBe("88 Lê Lợi, Phường 1, Bảo Lộc");

    const sgDetail = await request(app).get("/api/orders/101").set("Cookie", cookie);
    expect(sgDetail.status).toBe(200);
    expect(sgDetail.body.customer_phone_snapshot).toBe("0909***777");
    expect(sgDetail.body.delivery_address_snapshot).toContain("***");

    const blDetail = await request(app).get("/api/orders/102").set("Cookie", cookie);
    expect(blDetail.status).toBe(200);
    expect(blDetail.body.customer_phone_snapshot).toBe(CUSTOMER_PHONE);
    expect(blDetail.body.delivery_address_snapshot).toBe("88 Lê Lợi, Phường 1, Bảo Lộc");
  });

  it("BRANCH_OPS SG + SHIPPER BL: deliveries che SĐT/địa chỉ dòng SG, giữ nguyên dòng BL", async () => {
    const { app, accessCookie } = buildSecurityHarness();
    const cookie = await accessCookie(21, 921);

    const res = await request(app).get("/api/deliveries").set("Cookie", cookie);
    expect(res.status).toBe(200);
    const sgRow = res.body.data.find((row) => row.branch_id === 1);
    const blRow = res.body.data.find((row) => row.branch_id === 2);
    expect(sgRow.customer_phone_snapshot).toBe("0909***777");
    expect(sgRow.delivery_address).toContain("***");
    expect(blRow.customer_phone_snapshot).toBe(CUSTOMER_PHONE);
    expect(blRow.delivery_address).toBe("88 Lê Lợi, Phường 1, Bảo Lộc");
  });
});