/**
 * docs/openapi.js — Đặc tả OpenAPI 3.0.3 sinh kèm mã nguồn.
 *
 * Mục đích: tài liệu API luôn khớp với mã nguồn. Mỗi khi thêm endpoint mới,
 * bổ sung mô tả tại đây rồi mở http://localhost:3001/docs để kiểm tra.
 *
 * Nội dung viết bằng tiếng Việt; mọi mã lỗi tra theo docs/bang-ma-loi.md.
 */

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Những Cô Gái — API nội bộ",
    version: "0.1.0",
    description: [
      "REST API thuần JSON phục vụ vận hành sữa chua nếp cẩm (Sài Gòn · Bảo Lộc).",
      "",
      "**Kiến trúc 3 lớp:** Route/Controller → Service → Repository. API là nơi duy nhất",
      "chứa nghiệp vụ và kiểm tra quyền `AUTH-002`; frontend không bao giờ truy cập CSDL trực tiếp.",
      "",
      "**Khuôn lỗi thống nhất** (mọi endpoint, không ngoại lệ):",
      "`{ \"code\": \"AUTH-002\", \"message\": \"…\", \"details\": [] }` — xem `docs/bang-ma-loi.md` v1.2 (30 mã).",
      "",
      "**Mã tương quan:** mọi phản hồi đều kèm header `X-Trace-Id` để tra log hệ thống.",
    ].join("\n"),
  },
  servers: [
    { url: "/", description: "Cùng domain qua reverse proxy (ADR 001)" },
    { url: "http://localhost:3001", description: "Máy dev cục bộ — API Express" },
  ],
  tags: [
    {
      name: "Hệ thống",
      description: "Kiểm tra sống của máy chủ và cơ sở dữ liệu. Không cần đăng nhập.",
    },
    {
      name: "Xác thực",
      description:
        "Đăng nhập, làm mới Access JWT, đăng xuất và xem bộ quyền 2 trục hiện tại (UC-01, ADR 002).",
    },
    {
      name: "Chi nhánh",
      description: "Lấy danh sách chi nhánh trong phạm vi phân quyền của tài khoản (UC-01).",
    },
    {
      name: "Sản phẩm",
      description: "Danh mục sản phẩm & combo dùng cho form tạo đơn (UC-09, ẩn giá vốn).",
    },
    {
      name: "Khách hàng",
      description: "Tra cứu gợi ý khách theo SĐT/tên (tối đa 5 dòng, chống dò danh bạ).",
    },
    {
      name: "Đơn hàng",
      description: "Tạo, xem, sửa, bán tại quầy POS, duyệt freeship và hủy đơn (UC-09).",
    },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "ncg_access",
        description:
          "Access JWT (15 phút, ký HS256 bằng `JWT_SECRET`) trong cookie `HttpOnly; Secure; SameSite=Lax`, `Path=/api` — theo `ADR 002`. Gia hạn bằng `POST /api/auth/refresh`: cookie `ncg_refresh` (trượt 7 ngày, tối đa 30 ngày, hash SHA-256 lưu trong `user_sessions`).",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        description:
          "Khuôn lỗi phẳng dùng chung cho MỌI endpoint. Không bao giờ bọc lớp `error`.",
        required: ["code", "message", "details"],
        properties: {
          code: {
            type: "string",
            description: "Mã lỗi chữ in hoa đúng theo `docs/bang-ma-loi.md`.",
            example: "VAL-001",
          },
          message: {
            type: "string",
            description:
              "Câu tiếng Việt hiển thị cho người dùng cuối, chép nguyên văn từ bảng mã lỗi.",
            example:
              "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
          },
          details: {
            type: "array",
            description: "Chi tiết theo trường; mảng rỗng khi lỗi không gắn trường cụ thể.",
            items: {
              type: "object",
              properties: {
                field: { type: "string", example: "check_db" },
                issue: { type: "string", example: "INVALID_ENUM" },
              },
            },
            example: [{ field: "check_db", issue: "INVALID_ENUM" }],
          },
        },
      },
      HealthResponse: {
        type: "object",
        required: ["status", "database", "checked_at"],
        properties: {
          status: {
            type: "string",
            enum: ["ok"],
            description: "Tiến trình API đang chạy.",
            example: "ok",
          },
          database: {
            type: "string",
            enum: ["up", "down", "skipped"],
            description:
              "`up` = PostgreSQL trả lời; `down` = không kết nối được; `skipped` = DB chưa cấu hình.",
            example: "skipped",
          },
          checked_at: {
            type: "string",
            format: "date-time",
            description: "Thời điểm kiểm tra (ISO 8601, UTC).",
            example: "2026-12-17T09:45:00.000Z",
          },
        },
      },
    },
    responses: {
      Error400: {
        description: "Lỗi hình thức (`VAL-001`, `VAL-002`, `VAL-006`).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "VAL-001",
              message:
                "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
              details: [{ field: "check_db", issue: "INVALID_ENUM" }],
            },
          },
        },
      },
      Error404: {
        description: "Không tìm thấy tài nguyên (`APP-002`).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "APP-002",
              message:
                "Không tìm thấy dữ liệu yêu cầu, vui lòng tải lại trang hoặc kiểm tra lại đường dẫn.",
              details: [],
            },
          },
        },
      },
      Error500: {
        description: "Lỗi máy chủ (`APP-000`) hoặc lỗi CSDL (`DB-001`).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "DB-001",
              message: "Hệ thống đang bận, vui lòng thử lại sau vài giây.",
              details: [],
            },
          },
        },
      },
    },
  },
  paths: {
    "/api/health": {
      get: {
        tags: ["Hệ thống"],
        summary: "Kiểm tra sống của API và cơ sở dữ liệu",
        operationId: "getHealth",
        description: [
          "**Vai trò được gọi:** `Công khai` — không cần đăng nhập, không cần cookie JWT `ncg_access`.",
          "",
          "Dùng cho health check của reverse proxy và cho người mới clone repo xác nhận API đã lên.",
          "",
          "**Tham số `check_db`:**",
          "- bỏ trống hoặc `false` → chỉ kiểm tra tiến trình API; trạng thái CSDL trả mềm (`up`/`down`/`skipped`) và **không** báo lỗi.",
          "- `true` → CSDL **bắt buộc** phải sống; nếu không, trả `500 DB-001`.",
          "",
          "**Mã lỗi có thể gặp:** `VAL-001` (400), `APP-002` (404 — sai đường dẫn), `DB-001` (500), `APP-000` (500).",
        ].join("\n"),
        parameters: [
          {
            name: "check_db",
            in: "query",
            required: false,
            description:
              "Bật kiểm tra CSDL nghiêm ngặt. Nhận đúng chuỗi `true`/`false`.",
            schema: { type: "string", enum: ["true", "false"] },
            example: "true",
          },
          {
            name: "X-Trace-Id",
            in: "header",
            required: false,
            description:
              "Mã tương quan do client gửi (tùy chọn). Không gửi thì máy chủ tự sinh.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "API đang chạy.",
            headers: {
              "X-Trace-Id": {
                description: "Mã tương quan của lần gọi này.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthResponse" },
                example: { status: "ok", database: "skipped", checked_at: "2026-12-17T09:45:00.000Z" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "404": { $ref: "#/components/responses/Error404" },
          "500": { $ref: "#/components/responses/Error500" },
        },
        "x-error-codes": ["VAL-001", "APP-002", "DB-001", "APP-000"],
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Xác thực"],
        summary: "Đăng nhập hệ thống (UC-01)",
        operationId: "authLogin",
        description:
          "Xác thực tài khoản và cấp Access JWT (15 phút, cookie `ncg_access`) + Refresh Token (7 ngày trượt, cookie `ncg_refresh`). Giới hạn tần suất theo IP/tài khoản (`APP-003`) và khóa 15 phút sau 5 lần sai (`AUTH-004`).",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "password"],
                properties: {
                  username: { type: "string", example: "admin@nhungcogai.local" },
                  password: { type: "string", format: "password" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Đăng nhập thành công; thiết lập 2 cookie HttpOnly." },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { description: "Sai tài khoản hoặc mật khẩu (`AUTH-003`)." },
          "403": { description: "Tài khoản bị khóa (`AUTH-005`) hoặc chưa phân quyền (`AUTH-006`)." },
          "429": { description: "Khóa 15 phút (`AUTH-004`) hoặc vượt ngưỡng tần suất (`APP-003`)." },
        },
        "x-error-codes": ["VAL-001", "AUTH-003", "AUTH-004", "AUTH-005", "AUTH-006", "APP-003"],
      },
    },
    "/api/auth/refresh": {
      post: {
        tags: ["Xác thực"],
        summary: "Làm mới Access JWT từ cookie `ncg_refresh`",
        operationId: "authRefresh",
        description: "Xoay Refresh Token mới (tối đa 30 ngày) và cấp Access JWT mới.",
        responses: {
          "200": { description: "Gia hạn thành công." },
          "401": { description: "Phiên hết hạn hoặc đã thu hồi (`AUTH-001`)." },
          "403": { description: "Tài khoản bị khóa (`AUTH-005`) hoặc mất quyền (`AUTH-006`)." },
        },
        "x-error-codes": ["AUTH-001", "AUTH-005", "AUTH-006"],
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["Xác thực"],
        summary: "Đăng xuất và thu hồi phiên phía máy chủ",
        operationId: "authLogout",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": { description: "Đã thu hồi phiên và xóa cookie." },
          "401": { description: "Chưa đăng nhập hoặc phiên hết hạn (`AUTH-001`)." },
        },
        "x-error-codes": ["AUTH-001"],
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Xác thực"],
        summary: "Xem thông tin tài khoản, chức vụ và chi nhánh được phép",
        operationId: "authMe",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": { description: "Thông tin phiên hiện tại." },
          "401": { description: "Chưa đăng nhập hoặc phiên hết hạn (`AUTH-001`)." },
          "403": { description: "Tài khoản bị khóa (`AUTH-005`) hoặc chưa phân quyền (`AUTH-006`)." },
        },
        "x-error-codes": ["AUTH-001", "AUTH-005", "AUTH-006"],
      },
    },
    "/api/branches": {
      get: {
        tags: ["Chi nhánh"],
        summary: "Danh sách chi nhánh được phép xem theo quyền 2 trục",
        operationId: "listBranches",
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "sort", in: "query", schema: { type: "string" } },
          { name: "fields", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": { description: "Danh sách chi nhánh kèm `meta` phân trang." },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
          "403": { description: "Truy cập chi nhánh ngoài phạm vi (`AUTH-002`)." },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
    },
    "/api/products/options": {
      get: {
        tags: ["Sản phẩm"],
        summary: "Danh sách sản phẩm & combo đang bán (không kèm giá vốn)",
        operationId: "listProductOptions",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": { description: "Danh sách sản phẩm và combo." },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
        },
        "x-error-codes": ["AUTH-001"],
      },
    },
    "/api/customers": {
      get: {
        tags: ["Khách hàng"],
        summary: "Tra cứu khách cho ô gợi ý khi lên đơn (tối đa 5 dòng)",
        operationId: "searchCustomers",
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: "q", in: "query", required: true, schema: { type: "string", minLength: 3 } },
        ],
        responses: {
          "200": { description: "Tối đa 5 khách phù hợp (không trả `meta.total`)." },
          "400": { description: "Từ khoá < 3 ký tự (`VAL-006`)." },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
          "403": { description: "Không có quyền (`AUTH-002`)." },
          "429": { description: "Tra cứu quá nhanh (`APP-003`)." },
        },
        "x-error-codes": ["VAL-006", "AUTH-001", "AUTH-002", "APP-003"],
      },
    },
    "/api/orders": {
      get: {
        tags: ["Đơn hàng"],
        summary: "Danh sách đơn hàng theo phân quyền & bộ lọc (SCR-05)",
        operationId: "listOrders",
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "delivery_method", in: "query", schema: { type: "string", enum: ["INTERNAL_BIKE", "SELF_PICKUP"] } },
          { name: "payment_status", in: "query", schema: { type: "string", enum: ["UNPAID", "PAID"] } },
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "from", in: "query", schema: { type: "string", format: "date" } },
          { name: "to", in: "query", schema: { type: "string", format: "date" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description:
              "Danh sách đơn (gồm `items_summary`, `total_quantity`, `picker_name`) + `meta` phân trang.",
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
          "403": { description: "Không đủ quyền hoặc ngoài phạm vi chi nhánh (`AUTH-002`)." },
          "422": { description: "Khoảng thời gian sai (`VAL-005`)." },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Đơn hàng"],
        summary: "Tạo đơn hàng mới (SCR-06)",
        operationId: "createOrder",
        security: [{ cookieAuth: [] }],
        responses: {
          "201": { description: "Đơn hàng vừa tạo kèm tính tiền và tích điểm." },
          "400": { description: "Sai dữ liệu (`VAL-001`, `VAL-002`)." },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
          "403": { description: "Không đủ quyền (`AUTH-002`)." },
          "409": { description: "Chi nhánh chưa mở (`BIZ-003`), thiếu tồn (`BIZ-004`), trùng đơn (`BIZ-011`), lỗi tích điểm (`BIZ-012`)." },
          "422": { description: "Số lượng <= 0 (`VAL-003`), ngày quá khứ (`VAL-004`), chưa đủ 5 hũ (`BIZ-013`)." },
        },
        "x-error-codes": ["VAL-001", "VAL-002", "VAL-003", "VAL-004", "AUTH-001", "AUTH-002", "APP-002", "BIZ-003", "BIZ-004", "BIZ-011", "BIZ-012", "BIZ-013"],
      },
    },
    "/api/orders/counter-sales": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Bán tại quầy nhanh POS (tạo đơn + trừ FEFO + thu tiền + tích điểm trong 1 transaction)",
        operationId: "createCounterSale",
        security: [{ cookieAuth: [] }],
        responses: {
          "201": { description: "Đơn tại quầy hoàn tất." },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
          "403": { description: "Yêu cầu ADMIN hoặc kiêm đồng thời SALE_CSKH + BRANCH_OPS (`AUTH-002`)." },
          "409": { description: "`BIZ-003`, `BIZ-004`, `BIZ-005`, `BIZ-012`." },
          "422": { description: "`VAL-003`, `BIZ-013`." },
        },
        "x-error-codes": ["VAL-001", "VAL-002", "VAL-003", "AUTH-001", "AUTH-002", "APP-002", "BIZ-003", "BIZ-004", "BIZ-005", "BIZ-012", "BIZ-013"],
      },
    },
    "/api/orders/{id}": {
      get: {
        tags: ["Đơn hàng"],
        summary: "Chi tiết một đơn hàng (SCR-07)",
        operationId: "getOrderDetail",
        security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Chi tiết đơn gồm dòng hàng, lịch sử, phân bổ lô, thanh toán." },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
          "403": { description: "Ngoài phạm vi (`AUTH-002`)." },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
      patch: {
        tags: ["Đơn hàng"],
        summary: "Sửa đơn hàng chưa khóa",
        operationId: "updateOrder",
        security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Đơn hàng sau cập nhật." },
          "401": { description: "Chưa đăng nhập (`AUTH-001`)." },
          "403": { description: "Không đủ quyền (`AUTH-002`)." },
          "409": { description: "Đơn đã khóa (`BIZ-007`), thiếu tồn (`BIZ-004`)." },
        },
        "x-error-codes": ["VAL-001", "VAL-003", "VAL-004", "AUTH-001", "AUTH-002", "APP-002", "BIZ-004", "BIZ-007", "BIZ-012", "BIZ-013"],
      },
    },
    "/api/orders/{id}/override-freeship": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Duyệt miễn phí giao hàng ngoại lệ (chỉ ADMIN)",
        operationId: "overrideFreeship",
        security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Đã đặt phí ship khách trả = 0 và ghi `audit_logs`." },
          "401": { description: "`AUTH-001`." },
          "403": { description: "Chỉ ADMIN (`AUTH-002`)." },
          "409": { description: "Đơn đã khóa (`BIZ-007`)." },
          "422": { description: "Thiếu lý do (`BIZ-010`)." },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-007", "BIZ-010"],
      },
    },
    "/api/orders/{id}/cancel": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Hủy đơn hàng (2 nhánh: UNPAID cho Sale/Admin, PAID chỉ Admin + lý do)",
        operationId: "cancelOrder",
        security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Đơn đã chuyển sang `CANCELLED`, hoàn kho/tem nếu có." },
          "401": { description: "`AUTH-001`." },
          "403": { description: "`AUTH-002`." },
          "409": { description: "`BIZ-007`." },
          "422": { description: "Đơn PAID thiếu lý do (`BIZ-010`)." },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-007", "BIZ-010"],
      },
    },
  },
};

export default openApiDocument;
