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
  },
};

export default openApiDocument;
