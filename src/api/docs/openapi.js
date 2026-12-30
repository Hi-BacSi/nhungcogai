/**
 * docs/openapi.js — Đặc tả OpenAPI 3.0.3 sinh kèm mã nguồn.
 *
 * Mục đích: tài liệu API luôn khớp với mã nguồn. Mỗi khi thêm endpoint mới,
 * bổ sung mô tả tại đây rồi mở http://localhost:3001/docs để kiểm tra.
 *
 * Nội dung viết bằng tiếng Việt; mọi mã lỗi tra theo docs/bang-ma-loi.md.
 */

/** Khuôn chi tiết lỗi theo trường. */
const ERROR_DETAILS_SCHEMA = {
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
};

/** Một dòng `order_items` khi trả về trong đơn. */
const ORDER_ITEM_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "integer", example: 1 },
    product_id: { type: "integer", example: 1 },
    product_combo_id: { type: "integer", nullable: true, example: 10 },
    product_name_snapshot: { type: "string", example: "Sữa chua nếp cẩm" },
    paid_quantity: { type: "integer", example: 2 },
    bonus_quantity: { type: "integer", example: 0 },
    loyalty_bonus_quantity: { type: "integer", example: 0 },
    total_quantity: { type: "integer", example: 2 },
    unit_sale_price_vnd: { type: "integer", example: 9000 },
    line_total_vnd: { type: "integer", example: 180000 },
  },
  example: {
    id: 1,
    product_id: 1,
    product_combo_id: 10,
    product_name_snapshot: "Sữa chua nếp cẩm",
    paid_quantity: 2,
    bonus_quantity: 0,
    loyalty_bonus_quantity: 0,
    total_quantity: 2,
    unit_sale_price_vnd: 9000,
    line_total_vnd: 180000,
  },
};

/** Vai trò được gọi — chép lại nguyên văn theo `docs/api.md` Mục 2. */
const ROLES_TEXT = {
  public: "`Công khai` — không cần đăng nhập.",
  authAny:
    "Cả 5 chức vụ (`ADMIN`, `SALE_CSKH`, `BRANCH_OPS`, `SHIPPER`, `ACCOUNTANT`) khi đã đăng nhập.",
  productsOptions:
    "`ADMIN`, `SALE_CSKH`, `BRANCH_OPS`, `ACCOUNTANT` — **`SHIPPER` không được gọi** (`403 AUTH-002`). `unit_ref_cost_vnd` chỉ trả cho `ADMIN`/`BRANCH_OPS`/`ACCOUNTANT`, ẩn hoàn toàn với `SALE_CSKH`.",
  batchesRead:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SALE_CSKH` `SHIPPER` — (`403 AUTH-002`).",
  batchesCreate:
    "`ADMIN` (chi nhánh đang hoạt động) · `BRANCH_OPS` CN (khóa cứng chi nhánh theo phiên) · còn lại `403 AUTH-002`.",
  inventoryRead:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` CN (đã che giá vốn) · `BRANCH_OPS` CN · `SHIPPER` — (`403 AUTH-002`).",
  productsRead:
    "`ADMIN`, `SALE_CSKH` (đã che giá vốn), `ACCOUNTANT` · `BRANCH_OPS` `SHIPPER` — (`403 AUTH-002`).",
  productsManage: "`ADMIN` Được · còn lại `403 AUTH-002`.",
  customers: "`ADMIN`, `SALE_CSKH` · còn lại `403 AUTH-002`.",
  orderRead:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` CN · `BRANCH_OPS` CN · `SHIPPER` — (`403 AUTH-002`).",
  orderDetail:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` CN · `BRANCH_OPS` CN · `SHIPPER` Của mình.",
  orderWrite: "`ADMIN` Được · `SALE_CSKH` CN · còn lại `403 AUTH-002`.",
  counterSale:
    "`ADMIN` Được · tài khoản **kiêm đồng thời** `SALE_CSKH` + `BRANCH_OPS` cùng 1 chi nhánh · vai trò đơn lẻ `403 AUTH-002`.",
  adminOnly: "**Chỉ** `ADMIN` · còn lại `403 AUTH-002`.",
  cancelUnpaid:
    "`ADMIN` Được · `SALE_CSKH` CN · còn lại `403 AUTH-002` (nhánh `UNPAID`).",
  cancelPaid:
    "**Chỉ** `ADMIN` + bắt buộc `reason` · còn lại `403 AUTH-002` (nhánh `PAID`).",
  pnlRead:
    "`ADMIN` Được (3 khối + Tổng hợp) · `ACCOUNTANT` CN (1 chi nhánh, chỉ đọc, `total: null` — chặn Tổng hợp) · còn lại `403 AUTH-002`.",
  lossRead:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh, chỉ đọc) · `BRANCH_OPS` CN · còn lại `403 AUTH-002`.",
  lossWrite:
    "`ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
  cashbookRead:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
  codRead:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SHIPPER` Của mình · `SALE_CSKH` `403 AUTH-002`.",
  codWrite:
    "`ADMIN` Được · `SHIPPER` Của mình (chi nhánh làm việc) · còn lại `403 AUTH-002`.",
  operatingExpenseRead:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · còn lại `403 AUTH-002`.",
  operatingExpenseCreate:
    "`ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
  operatingExpenseReview:
    "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · còn lại `403 AUTH-002`.",
  operatingExpenseEdit:
    "**Chỉ** `ADMIN` · còn lại `403 AUTH-002`.",
  marketingExpense:
    "`ADMIN` Được (mọi chi nhánh + đa chi nhánh) · `ACCOUNTANT` CN (1 chi nhánh duy nhất; chỉ thấy phần phân bổ CN mình, không lộ `total_amount_vnd` gốc) · `SALE_CSKH` `BRANCH_OPS` `SHIPPER` `403 AUTH-002`.",
  careReminder:
    "`ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403 AUTH-002`.",
};

/** Sinh khối `description` có dòng "Vai trò được gọi" đầu tiên. */
function describeWithRoles(roleText, ...rest) {
  return [`**Vai trò được gọi:** ${roleText}`, "", ...rest].join("\n");
}

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Những Cô Gái — API nội bộ",
    version: "0.2.0",
    description: [
      "REST API thuần JSON phục vụ vận hành sữa chua nếp cẩm (Sài Gòn · Bảo Lộc).",
      "",
      "**Kiến trúc 3 lớp:** Route/Controller → Service → Repository. API là nơi duy nhất",
      "chứa nghiệp vụ và kiểm tra quyền `AUTH-002`; frontend không bao giờ truy cập CSDL trực tiếp.",
      "",
      "**Khuôn lỗi thống nhất** (mọi endpoint, không ngoại lệ):",
      '`{ "code": "AUTH-002", "message": "…", "details": [] }` — xem `docs/bang-ma-loi.md` (45 mã).',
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
      description: "Danh mục sản phẩm & combo (UC-02 SCR-02, UC-09; ẩn giá vốn với Sale).",
    },
    {
      name: "Khách hàng",
      description: "Tra cứu gợi ý khách theo SĐT/tên (tối đa 5 dòng, chống dò danh bạ).",
    },
    {
      name: "Đơn hàng",
      description: "Tạo, xem, sửa, bán tại quầy POS, duyệt freeship và hủy đơn (UC-09).",
    },
    {
      name: "Mẻ nấu",
      description: "Ghi nhận mẻ nấu, tính hạn dùng & giá vốn thực tế, nhập lô vào tủ lạnh (UC-04 SCR-03).",
    },
    {
      name: "Tồn kho",
      description: "Theo dõi tồn kho tủ lạnh FEFO theo lô (UC-06 SCR-04).",
    },
    {
      name: "Báo cáo",
      description: "Báo cáo lãi lỗ theo chi nhánh và tổng hợp, xuất CSV/PDF (UC-32 SCR-09).",
    },
    {
      name: "Sổ quỹ",
      description: "Theo dõi thu chi quỹ chi nhánh và phiếu nộp tiền thu hộ (UC-31 SCR-12).",
    },
    {
      name: "Chi phí vận hành",
      description: "Lập phiếu chi vận hành chi nhánh, duyệt/từ chối và trừ quỹ khi duyệt (UC-29 SCR-13).",
    },
    {
      name: "Chi phí marketing",
      description: "Ghi nhận và phân bổ chi phí marketing theo chi nhánh (UC-30 SCR-14).",
    },
    {
      name: "Chăm sóc khách hàng",
      description: "Danh sách nhắc gọi khách hàng mua lại theo 5 mốc số hộp (UC-25 SCR-15).",
    },
    {
      name: "Quản trị tài khoản",
      description: "Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ (UC-33 SCR-18).",
    },
    {
      name: "Kho nguyên liệu",
      description: "Danh mục nguyên liệu, phiếu nhập kho FIFO và tồn kho nguyên liệu theo chi nhánh (UC-38 SCR-19).",
    },
    {
      name: "Định mức công thức",
      description: "Định mức tiêu hao nguyên liệu theo chi nhánh và sản phẩm (UC-39 SCR-20).",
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
            example: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
          },
          details: ERROR_DETAILS_SCHEMA,
        },
      },
      HealthResponse: {
        type: "object",
        required: ["status", "database", "checked_at"],
        properties: {
          status: { type: "string", enum: ["ok"], example: "ok" },
          database: {
            type: "string",
            enum: ["up", "down", "skipped"],
            description:
              "`up` = PostgreSQL trả lời; `down` = không kết nối được; `skipped` = DB chưa cấu hình.",
            example: "up",
          },
          checked_at: {
            type: "string",
            format: "date-time",
            example: "2026-12-17T09:45:00.000Z",
          },
        },
      },
      PaginationMeta: {
        type: "object",
        required: ["page", "limit", "total", "total_pages"],
        properties: {
          page: { type: "integer", example: 1 },
          limit: { type: "integer", example: 20 },
          total: { type: "integer", example: 42 },
          total_pages: { type: "integer", example: 3 },
        },
      },
      SafeUser: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          username: { type: "string", example: "admin@nhungcogai.local" },
          full_name: { type: "string", example: "Chủ Shop" },
        },
      },
      RoleSummary: {
        type: "object",
        properties: {
          role_code: { type: "string", example: "ADMIN" },
          role_name: { type: "string", example: "Chủ shop" },
          scope_type: {
            type: "string",
            description: "`GLOBAL` = mọi chi nhánh; `BRANCH` = một chi nhánh cụ thể.",
            example: "GLOBAL",
          },
          branch_id: { type: "integer", nullable: true, example: null },
          branch_code: { type: "string", nullable: true, example: "SG" },
          branch_name: { type: "string", nullable: true, example: "Sài Gòn" },
        },
      },
      BranchSummary: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          code: { type: "string", example: "SG" },
          name: { type: "string", example: "Sài Gòn" },
          status: {
            type: "string",
            enum: ["ACTIVE", "NOT_OPENED", "PAUSED"],
            example: "ACTIVE",
          },
        },
      },
      Branch: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          code: { type: "string", example: "SG" },
          name: { type: "string", example: "Sài Gòn" },
          address: { type: "string", example: "12 Nguyễn Trãi, Quận 1" },
          status: {
            type: "string",
            enum: ["ACTIVE", "NOT_OPENED", "PAUSED"],
            example: "ACTIVE",
          },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      BranchListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/Branch" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      AuthLoginResponse: {
        type: "object",
        properties: {
          user: { $ref: "#/components/schemas/SafeUser" },
          roles: { type: "array", items: { $ref: "#/components/schemas/RoleSummary" } },
          branches: { type: "array", items: { $ref: "#/components/schemas/BranchSummary" } },
        },
        example: {
          user: { id: 1, username: "admin@nhungcogai.local", full_name: "Chủ Shop" },
          roles: [
            {
              role_code: "ADMIN",
              role_name: "Chủ shop",
              scope_type: "GLOBAL",
              branch_id: null,
              branch_code: null,
              branch_name: null,
            },
          ],
          branches: [{ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" }],
        },
      },
      AuthRefreshResponse: {
        type: "object",
        properties: { refreshed: { type: "boolean", example: true } },
      },
      AuthLogoutResponse: {
        type: "object",
        properties: { revoked: { type: "boolean", example: true } },
      },
      AuthMeResponse: {
        type: "object",
        properties: {
          user: { $ref: "#/components/schemas/SafeUser" },
          roles: { type: "array", items: { $ref: "#/components/schemas/RoleSummary" } },
          allowed_branches: {
            type: "array",
            items: { $ref: "#/components/schemas/BranchSummary" },
          },
        },
      },
      ProductComboOption: {
        type: "object",
        properties: {
          id: { type: "integer", example: 10 },
          product_id: { type: "integer", example: 1 },
          name: { type: "string", example: "Combo 5" },
          paid_quantity: { type: "integer", example: 5 },
          bonus_quantity: { type: "integer", example: 0 },
          combo_price_vnd: { type: "integer", example: 45000 },
        },
      },
      ProductOption: {
        type: "object",
        description:
          "Sản phẩm rút gọn cho ô chọn ở form tạo đơn và form mẻ nấu. Luôn có `shelf_life_days`; `unit_ref_cost_vnd` chỉ trả cho `ADMIN`/`BRANCH_OPS`/`ACCOUNTANT`, **ẩn hoàn toàn** với `SALE_CSKH`.",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Sữa chua nếp cẩm" },
          shelf_life_days: { type: "integer", example: 9 },
          unit_sale_price_vnd: { type: "integer", example: 9000 },
          unit_ref_cost_vnd: {
            type: "integer",
            description: "Chỉ xuất hiện với `ADMIN`/`BRANCH_OPS`/`ACCOUNTANT`; ẩn với `SALE_CSKH`.",
            example: 4500,
          },
          is_loyalty_eligible: { type: "boolean", example: true },
          combos: {
            type: "array",
            items: { $ref: "#/components/schemas/ProductComboOption" },
            description: "Combo đang mở thuộc sản phẩm này.",
          },
        },
      },
      ProductOptionsResponse: {
        type: "object",
        description: "**Không** có `meta` — route không nhận `page`/`limit`.",
        properties: {
          data: {
            type: "array",
            items: { $ref: "#/components/schemas/ProductOption" },
          },
        },
      },
      ProductCombo: {
        type: "object",
        properties: {
          id: { type: "integer", example: 10 },
          product_id: { type: "integer", example: 1 },
          name: { type: "string", example: "Combo 5" },
          paid_quantity: { type: "integer", example: 5 },
          bonus_quantity: { type: "integer", example: 0 },
          combo_price_vnd: { type: "integer", example: 45000 },
          is_active: { type: "boolean", example: true },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      Product: {
        type: "object",
        description:
          "Sản phẩm trong danh mục UC-02. `unit_ref_cost_vnd` bị **lược bỏ hoàn toàn** với `SALE_CSKH`.",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Sữa chua nếp cẩm" },
          shelf_life_days: { type: "integer", example: 9 },
          expiring_soon_days: { type: "integer", example: 2 },
          unit_sale_price_vnd: { type: "integer", example: 9000 },
          unit_ref_cost_vnd: { type: "integer", example: 4500 },
          status: { type: "string", enum: ["ACTIVE", "DISCONTINUED"], example: "ACTIVE" },
          is_loyalty_eligible: { type: "boolean", example: false },
          combos: {
            type: "array",
            items: { $ref: "#/components/schemas/ProductCombo" },
          },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      ProductListResponse: {
        type: "object",
        properties: {
          data: {
            type: "array",
            items: { $ref: "#/components/schemas/Product" },
          },
          meta: {
            type: "object",
            properties: {
              page: { type: "integer", example: 1 },
              limit: { type: "integer", example: 20 },
              total: { type: "integer", example: 1 },
              total_pages: { type: "integer", example: 1 },
            },
          },
        },
      },
      CreateProductRequest: {
        type: "object",
        required: [
          "name",
          "shelf_life_days",
          "unit_sale_price_vnd",
          "unit_ref_cost_vnd",
        ],
        properties: {
          name: { type: "string", maxLength: 150, example: "Sữa chua nếp cẩm" },
          shelf_life_days: {
            type: "integer",
            description: "≤ 0 → `422 VAL-003`.",
            example: 9,
          },
          expiring_soon_days: { type: "integer", example: 2 },
          unit_sale_price_vnd: {
            type: "integer",
            description: "≤ 0 → `422 VAL-003`.",
            example: 9000,
          },
          unit_ref_cost_vnd: {
            type: "integer",
            description: "≤ 0 → `422 VAL-003`.",
            example: 4500,
          },
          is_loyalty_eligible: { type: "boolean", default: false },
        },
      },
      UpdateProductRequest: {
        type: "object",
        description:
          "Sửa một phần. Phải có **ít nhất một trường** — body rỗng → `400 VAL-001`.",
        properties: {
          name: { type: "string", maxLength: 150 },
          shelf_life_days: { type: "integer" },
          expiring_soon_days: { type: "integer" },
          unit_sale_price_vnd: { type: "integer" },
          unit_ref_cost_vnd: { type: "integer" },
          is_loyalty_eligible: { type: "boolean" },
        },
      },
      UpdateProductStatusRequest: {
        type: "object",
        required: ["status"],
        properties: {
          status: { type: "string", enum: ["ACTIVE", "DISCONTINUED"] },
        },
      },
      UpdateProductStatusResponse: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          status: { type: "string", enum: ["ACTIVE", "DISCONTINUED"], example: "DISCONTINUED" },
        },
      },
      CreateComboRequest: {
        type: "object",
        required: ["name", "paid_quantity", "bonus_quantity", "combo_price_vnd"],
        properties: {
          name: { type: "string", maxLength: 150, example: "Combo 5" },
          paid_quantity: {
            type: "integer",
            description: "≤ 0 → `422 VAL-003`.",
            example: 5,
          },
          bonus_quantity: {
            type: "integer",
            description: "< 0 → `422 VAL-003`.",
            example: 0,
          },
          combo_price_vnd: {
            type: "integer",
            description: "≤ 0 → `422 VAL-003`.",
            example: 45000,
          },
          is_active: { type: "boolean", default: true },
        },
      },
      UpdateComboRequest: {
        type: "object",
        description:
          "Sửa một phần cấu hình combo. Phải có **ít nhất một trường** — body rỗng → `400 VAL-001`.",
        properties: {
          name: { type: "string", maxLength: 150 },
          paid_quantity: { type: "integer" },
          bonus_quantity: { type: "integer" },
          combo_price_vnd: { type: "integer" },
          is_active: { type: "boolean" },
        },
      },
      CustomerSuggestion: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          phone: { type: "string", description: "SĐT đầy đủ.", example: "0903111222" },
          phone_masked: {
            type: "string",
            description: "SĐT đã che, dùng khi chỉ được thấy bản che.",
            example: "0912***678",
          },
          full_name: { type: "string", example: "Chị Thảo" },
          default_address: {
            type: "string",
            example: "12 Nguyễn Trãi, Phường 5, Quận 1, TP.HCM",
          },
          note: {
            type: "string",
            nullable: true,
            description: "Ghi chú cố định trên hồ sơ khách (UC-35, hiển thị trên SCR-06).",
            example: "Gọi trước 15 phút",
          },
          loyalty_stamp_count: { type: "integer", example: 4 },
          care_owner_user_id: { type: "integer", nullable: true, example: 2 },
          last_order_at: {
            type: "string",
            format: "date-time",
            description: "Thời điểm đơn gần nhất.",
            example: "2026-12-15T07:30:00.000Z",
          },
          last_order_code: { type: "string", example: "ORD-SG-20261215-001" },
        },
      },
      CustomerSearchResponse: {
        type: "object",
        description:
          "**Tối đa 5 bản ghi**, **không** `meta.total` — ngoại lệ NĐ 13/2023 (docs/api.md Mục 1.8).",
        properties: {
          data: {
            type: "array",
            items: { $ref: "#/components/schemas/CustomerSuggestion" },
          },
        },
      },
      CustomerDirectoryItem: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          phone: { type: "string", nullable: true, example: "0908111222" },
          full_name: { type: "string", example: "Chị Lan" },
          default_address: { type: "string", nullable: true, example: "12 Nguyễn Trãi, Q1" },
          primary_branch_id: { type: "integer", nullable: true, example: 1 },
          primary_branch_name: { type: "string", nullable: true, example: "Sài Gòn" },
          care_owner_user_id: { type: "integer", example: 2 },
          care_owner_name: { type: "string", nullable: true, example: "Sale Sài Gòn" },
          source_channel: { type: "string", nullable: true, example: "ZALO" },
          tags: { type: "array", items: { type: "string" }, example: ["Khách VIP"] },
          note: { type: "string", nullable: true, example: "Gọi trước 15 phút" },
          has_prior_delivery_history: { type: "boolean", example: false },
          care_status: { type: "string", enum: ["ACTIVE", "PAUSED"], example: "ACTIVE" },
          loyalty_stamp_count: { type: "integer", example: 2 },
          is_anonymized: { type: "boolean", example: false },
          total_completed_orders: { type: "integer", example: 2 },
          total_boxes_purchased: { type: "integer", example: 15 },
          total_spent_vnd: { type: "integer", example: 135000 },
          last_order_at: { type: "string", format: "date-time", nullable: true },
        },
      },
      CustomerDirectoryResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/CustomerDirectoryItem" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      CreateCustomerRequest: {
        type: "object",
        required: ["phone", "full_name"],
        properties: {
          phone: { type: "string", example: "0908111222" },
          full_name: { type: "string", example: "Chị Lan" },
          default_address: { type: "string", nullable: true },
          primary_branch_id: { type: "integer", nullable: true },
          care_owner_user_id: { type: "integer", nullable: true },
          source_channel: {
            type: "string",
            enum: ["ZALO", "FACEBOOK", "TIKTOK", "REFERRAL", "WALK_IN", "OTHER"],
            nullable: true,
          },
          tags: { type: "array", maxItems: 5, items: { type: "string" } },
          note: { type: "string", maxLength: 500, nullable: true },
          has_prior_delivery_history: { type: "boolean" },
          opening_loyalty_stamps: { type: "integer", minimum: 0, maximum: 4, nullable: true },
          opening_loyalty_reason: { type: "string", nullable: true },
          initial_care_due_date: { type: "string", nullable: true, example: "2026-12-25" },
        },
      },
      UpdateCustomerRequest: {
        type: "object",
        properties: {
          full_name: { type: "string" },
          default_address: { type: "string", nullable: true },
          primary_branch_id: { type: "integer", nullable: true },
          care_owner_user_id: { type: "integer", nullable: true },
          source_channel: {
            type: "string",
            enum: ["ZALO", "FACEBOOK", "TIKTOK", "REFERRAL", "WALK_IN", "OTHER"],
            nullable: true,
          },
          tags: { type: "array", maxItems: 5, items: { type: "string" } },
          note: { type: "string", maxLength: 500, nullable: true },
          has_prior_delivery_history: { type: "boolean" },
        },
      },
      CustomerDetailResponse: {
        type: "object",
        properties: {
          customer: { $ref: "#/components/schemas/CustomerDirectoryItem" },
          stats: { type: "object" },
          active_reminder: { type: "object", nullable: true },
          recent_orders: { type: "array", items: { type: "object" } },
          loyalty_ledgers: { type: "array", items: { type: "object" } },
          recent_care_logs: { type: "array", items: { type: "object" } },
        },
      },
      ImportCustomerRow: {
        type: "object",
        properties: {
          phone: { type: "string", example: "0909123456" },
          full_name: { type: "string", example: "Khách Ví Dụ" },
          default_address: { type: "string", nullable: true },
          primary_branch_id: { type: "integer", nullable: true },
          care_owner_username: { type: "string", nullable: true },
          source_channel: {
            type: "string",
            enum: ["ZALO", "FACEBOOK", "TIKTOK", "REFERRAL", "WALK_IN", "OTHER"],
            nullable: true,
          },
          tags: { type: "array", maxItems: 5, items: { type: "string" } },
          note: { type: "string", maxLength: 500, nullable: true },
          has_prior_delivery_history: { type: "boolean" },
          opening_loyalty_stamps: { type: "integer", minimum: 0, maximum: 4, nullable: true },
          opening_loyalty_reason: { type: "string", nullable: true },
        },
      },
      ImportCustomersRequest: {
        type: "object",
        required: ["mode", "rows"],
        properties: {
          mode: { type: "string", enum: ["PREVIEW", "COMMIT"] },
          duplicate_strategy: { type: "string", enum: ["SKIP", "FILL_EMPTY"], default: "SKIP" },
          rows: { type: "array", maxItems: 500, items: { $ref: "#/components/schemas/ImportCustomerRow" } },
        },
      },
      ImportCustomersResponse: {
        type: "object",
        properties: {
          mode: { type: "string", enum: ["PREVIEW", "COMMIT"] },
          summary: { type: "object" },
          results: { type: "array", items: { type: "object" } },
        },
      },
      AnonymizeCustomerRequest: {
        type: "object",
        required: ["reason"],
        properties: {
          reason: { type: "string", maxLength: 500, example: "Khách yêu cầu xóa dữ liệu theo NĐ 13/2023" },
        },
      },
      AnonymizeCustomerResponse: {
        type: "object",
        properties: {
          customer: {
            type: "object",
            properties: {
              id: { type: "integer" },
              full_name: { type: "string", example: "Khách đã ẩn danh" },
              is_anonymized: { type: "boolean", example: true },
              anonymized_at: { type: "string", format: "date-time" },
            },
          },
          cancelled_reminders_count: { type: "integer" },
        },
      },
      UserAssignmentInput: {
        type: "object",
        required: ["role_code", "scope_type"],
        properties: {
          role_code: { type: "string", enum: ["ADMIN", "SALE_CSKH", "BRANCH_OPS", "SHIPPER", "ACCOUNTANT"] },
          scope_type: { type: "string", enum: ["GLOBAL", "BRANCH"] },
          branch_id: { type: "integer", nullable: true },
        },
      },
      UserAssignment: {
        type: "object",
        properties: {
          role_code: { type: "string" },
          role_name: { type: "string" },
          scope_type: { type: "string" },
          branch_id: { type: "integer", nullable: true },
          branch_code: { type: "string", nullable: true },
          branch_name: { type: "string", nullable: true },
        },
      },
      UserSummary: {
        type: "object",
        properties: {
          id: { type: "integer" },
          username: { type: "string" },
          full_name: { type: "string" },
          phone: { type: "string", nullable: true },
          is_active: { type: "boolean" },
          locked_until_at: { type: "string", format: "date-time", nullable: true },
          active_sessions_count: { type: "integer" },
          assignments: { type: "array", items: { $ref: "#/components/schemas/UserAssignment" } },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      UserResponse: {
        type: "object",
        properties: {
          user: { $ref: "#/components/schemas/UserSummary" },
        },
      },
      CreateUserRequest: {
        type: "object",
        required: ["full_name", "username", "password", "assignments"],
        properties: {
          full_name: { type: "string" },
          username: { type: "string" },
          phone: { type: "string", nullable: true },
          password: { type: "string", minLength: 8 },
          is_active: { type: "boolean" },
          assignments: { type: "array", items: { $ref: "#/components/schemas/UserAssignmentInput" } },
        },
      },
      UpdateUserRequest: {
        type: "object",
        properties: {
          full_name: { type: "string" },
          phone: { type: "string", nullable: true },
          is_active: { type: "boolean" },
          assignments: { type: "array", items: { $ref: "#/components/schemas/UserAssignmentInput" } },
        },
      },
      UpdateUserStatusRequest: {
        type: "object",
        required: ["is_active"],
        properties: {
          is_active: { type: "boolean" },
        },
      },
      ResetPasswordRequest: {
        type: "object",
        required: ["new_password"],
        properties: {
          new_password: { type: "string", minLength: 8 },
        },
      },
      ResetPasswordResponse: {
        type: "object",
        properties: {
          updated: { type: "boolean" },
          revoked_sessions_count: { type: "integer" },
        },
      },
      RevokeSessionsResponse: {
        type: "object",
        properties: {
          revoked: { type: "boolean" },
          revoked_sessions_count: { type: "integer" },
        },
      },
      OrderItemInput: {
        type: "object",
        required: ["product_id", "paid_quantity"],
        properties: {
          product_id: { type: "integer", description: "Số nguyên dương." },
          product_combo_id: {
            type: "integer",
            nullable: true,
            description: "Số nguyên dương hoặc `null`.",
          },
          paid_quantity: {
            type: "integer",
            description:
              "Số nguyên. Giá trị ≤ 0 vẫn qua DTO để service trả `422 VAL-003`.",
          },
        },
      },
      CreateOrderRequest: {
        type: "object",
        required: [
          "branch_id",
          "customer_phone",
          "customer_name",
          "delivery_method",
          "delivery_scheduled_at",
          "items",
        ],
        properties: {
          branch_id: { type: "integer", description: "Số nguyên dương." },
          customer_phone: {
            type: "string",
            description: "SĐT Việt Nam, tự chuẩn hóa `+84…` → `0…`.",
            example: "0903111222",
          },
          customer_name: { type: "string", maxLength: 120, example: "Chị Thảo" },
          delivery_method: {
            type: "string",
            enum: ["INTERNAL_BIKE", "SELF_PICKUP"],
            example: "SELF_PICKUP",
          },
          delivery_address: {
            type: "string",
            maxLength: 300,
            nullable: true,
            description: "**Bắt buộc** khi `delivery_method = INTERNAL_BIKE`.",
          },
          delivery_scheduled_at: {
            type: "string",
            description: "ISO 8601 hoặc `YYYY-MM-DD`. Quá khứ → `422 VAL-004`.",
            example: "2026-12-20T10:00:00.000Z",
          },
          care_owner_user_id: { type: "integer", nullable: true, example: 2 },
          allow_wait_next_batch: {
            type: "boolean",
            default: false,
            description: "Khách hẹn giao ngày sau → `WAITING_NEXT_BATCH`.",
          },
          force_loyalty_redeem: {
            type: "boolean",
            default: false,
            description:
              "Ép đổi thưởng; nếu chưa đủ 5 hũ trả tiền → `422 BIZ-013`.",
          },
          note: { type: "string", maxLength: 1000, nullable: true },
          items: {
            type: "array",
            minItems: 1,
            items: { $ref: "#/components/schemas/OrderItemInput" },
          },
        },
      },
      CounterSaleRequest: {
        type: "object",
        required: ["branch_id", "payment_method", "amount_paid_vnd", "items"],
        properties: {
          branch_id: { type: "integer", description: "Số nguyên dương." },
          is_walk_in: {
            type: "boolean",
            default: false,
            description: "Khách vãng lai — khi `true` thì không cần SĐT/tên.",
          },
          customer_phone: { type: "string", nullable: true },
          customer_name: { type: "string", maxLength: 120, nullable: true },
          payment_method: {
            type: "string",
            enum: ["CASH", "BANK_TRANSFER"],
            example: "CASH",
          },
          amount_paid_vnd: {
            type: "integer",
            description: "≤ 0 → `422 VAL-003`.",
            example: 45000,
          },
          force_loyalty_redeem: { type: "boolean", default: false },
          note: { type: "string", maxLength: 1000, nullable: true },
          items: {
            type: "array",
            minItems: 1,
            items: { $ref: "#/components/schemas/OrderItemInput" },
          },
        },
      },
      UpdateOrderRequest: {
        type: "object",
        description:
          "Sửa một phần. Phải có **ít nhất một trường** — body rỗng → `400 VAL-001`.",
        properties: {
          customer_name: { type: "string", maxLength: 120 },
          delivery_address: { type: "string", maxLength: 300, nullable: true },
          delivery_scheduled_at: { type: "string" },
          delivery_method: {
            type: "string",
            enum: ["INTERNAL_BIKE", "SELF_PICKUP"],
          },
          allow_wait_next_batch: { type: "boolean" },
          force_loyalty_redeem: { type: "boolean" },
          note: { type: "string", maxLength: 1000, nullable: true },
          items: {
            type: "array",
            minItems: 1,
            items: { $ref: "#/components/schemas/OrderItemInput" },
          },
        },
      },
      OverrideFreeshipRequest: {
        type: "object",
        required: ["reason"],
        properties: {
          reason: {
            type: "string",
            description: "Thiếu/rỗng → `422 BIZ-010`.",
            example: "Khách đặt lặp trong tuần",
          },
        },
      },
      CancelOrderRequest: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            nullable: true,
            description:
              "Tùy chọn với đơn `UNPAID`; **bắt buộc** với đơn `PAID` → thiếu thì `422 BIZ-010`.",
          },
        },
      },
      OrderTotals: {
        type: "object",
        properties: {
          subtotal_vnd: { type: "integer", example: 90000 },
          shipping_fee_customer_vnd: { type: "integer", example: 0 },
          shipping_fee_shop_vnd: { type: "integer", example: 0 },
          total_payable_vnd: { type: "integer", example: 90000 },
          total_amount_vnd: {
            type: "integer",
            description:
              "Alias của `total_payable_vnd` do service sinh ra để giữ tương thích frontend.",
            example: 90000,
          },
        },
      },
      LoyaltyResult: {
        type: "object",
        properties: {
          stamp_count: { type: "integer", example: 0 },
          redeemed: { type: "boolean", example: true },
        },
      },
      OrderSummary: {
        type: "object",
        description:
          "Một dòng trong `GET /api/orders` (SCR-05). Có `items_summary`, `total_quantity`, `picker_name`.",
        properties: {
          id: { type: "integer", example: 1 },
          order_code: { type: "string", example: "ORD-SG-20261215-001" },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          customer_id: { type: "integer", nullable: true, example: 1 },
          customer_name_snapshot: { type: "string", example: "Chị Thảo" },
          customer_phone_snapshot: {
            type: "string",
            description: "Bị che với `BRANCH_OPS` đơn lẻ (dạng `0912***678`).",
          },
          delivery_address_snapshot: {
            type: "string",
            nullable: true,
            description: "Bị rút gọn còn quận với `BRANCH_OPS` đơn lẻ.",
          },
          delivery_method: {
            type: "string",
            enum: ["INTERNAL_BIKE", "SELF_PICKUP"],
          },
          status: {
            type: "string",
            enum: [
              "WAITING_PREP",
              "WAITING_NEXT_BATCH",
              "PREPARING",
              "READY_FOR_DELIVERY",
              "DELIVERING",
              "COMPLETED",
              "DELIVERY_FAILED",
              "CANCELLED",
            ],
          },
          payment_status: { type: "string", enum: ["UNPAID", "PAID"] },
          delivery_scheduled_at: { type: "string", format: "date-time" },
          subtotal_vnd: { type: "integer", example: 90000 },
          shipping_fee_customer_vnd: { type: "integer", example: 0 },
          total_payable_vnd: { type: "integer", example: 90000 },
          is_first_order_freeship: { type: "boolean", example: false },
          is_historical: { type: "boolean", example: false },
          historical_cogs_vnd: { type: "integer", nullable: true, example: null },
          note: { type: "string", nullable: true },
          assigned_picker_user_id: { type: "integer", nullable: true, example: 2 },
          assigned_shipper_user_id: { type: "integer", nullable: true, example: null },
          paid_at: { type: "string", format: "date-time", nullable: true },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
          items_summary: {
            type: "string",
            description: 'Chuỗi gộp `tên × số_lượng`, ví dụ `"Sữa chua nếp cẩm × 2"`.',
            example: "Sữa chua nếp cẩm × 2",
          },
          total_quantity: {
            type: "integer",
            description: "Tổng số hũ trong đơn.",
            example: 2,
          },
          picker_name: {
            type: "string",
            nullable: true,
            description: "Tên người soạn hàng (ghép từ `users.full_name`).",
            example: "Lê Quốc Bảo",
          },
        },
      },
      OrderListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/OrderSummary" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      OrderDetail: {
        type: "object",
        description:
          "Chi tiết đơn (SCR-07). Route **không** nhận `?fields`; luôn trả đủ khối lồng nhau.",
        properties: {
          id: { type: "integer", example: 1 },
          order_code: { type: "string", example: "ORD-SG-20261215-001" },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          customer_id: { type: "integer", nullable: true, example: 1 },
          customer_name_snapshot: { type: "string", example: "Chị Thảo" },
          customer_phone_snapshot: {
            type: "string",
            description: "Bị che với `BRANCH_OPS` đơn lẻ.",
          },
          delivery_address_snapshot: {
            type: "string",
            nullable: true,
            description: "Bị rút gọn với `BRANCH_OPS` đơn lẻ.",
          },
          delivery_method: {
            type: "string",
            enum: ["INTERNAL_BIKE", "SELF_PICKUP"],
          },
          delivery_scheduled_at: { type: "string", format: "date-time" },
          status: {
            type: "string",
            enum: [
              "WAITING_PREP",
              "WAITING_NEXT_BATCH",
              "PREPARING",
              "READY_FOR_DELIVERY",
              "DELIVERING",
              "COMPLETED",
              "DELIVERY_FAILED",
              "CANCELLED",
            ],
          },
          payment_status: { type: "string", enum: ["UNPAID", "PAID"] },
          is_first_order_freeship: { type: "boolean", example: false },
          is_historical: { type: "boolean", example: false },
          historical_cogs_vnd: { type: "integer", nullable: true, example: null },
          is_freeship_overridden: { type: "boolean", example: false },
          freeship_override_reason: { type: "string", nullable: true },
          shipping_fee_customer_vnd: { type: "integer" },
          shipping_fee_shop_vnd: { type: "integer" },
          subtotal_vnd: { type: "integer" },
          total_payable_vnd: { type: "integer" },
          note: { type: "string", nullable: true },
          cancel_reason: { type: "string", nullable: true },
          assigned_picker_user_id: { type: "integer", nullable: true },
          assigned_shipper_user_id: { type: "integer", nullable: true },
          picker_name: {
            type: "string",
            nullable: true,
            description: "Tên người soạn hàng (ghép từ `users.full_name`).",
            example: "Lê Quốc Bảo",
          },
          shipper_name: {
            type: "string",
            nullable: true,
            description: "Tên shipper được phân công (ghép từ `users.full_name`).",
            example: "Shipper SG",
          },
          available_shippers: {
            type: "array",
            description:
              "Chỉ trả cho `ADMIN`/`BRANCH_OPS`: danh sách tài khoản `SHIPPER` đang hoạt động tại chi nhánh.",
            items: {
              type: "object",
              properties: {
                id: { type: "integer", example: 4 },
                full_name: { type: "string", example: "Shipper SG" },
                phone: { type: "string", nullable: true, example: "0909000004" },
              },
            },
          },
          fefo_preview: {
            type: "object",
            nullable: true,
            description:
              "Chỉ trả cho `ADMIN`/`BRANCH_OPS`: đề xuất xuất lô FEFO (gồm cả hộp tặng) theo tồn còn hạn hiện tại.",
            properties: {
              sufficient: { type: "boolean", example: true },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    product_id: { type: "integer", example: 1 },
                    product_name: { type: "string", example: "Sữa chua nếp cẩm" },
                    required_quantity: { type: "integer", example: 5 },
                    batches: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          batch_id: { type: "integer", example: 2 },
                          batch_code: { type: "string", example: "SG-20261210-01" },
                          expires_at: { type: "string", format: "date-time" },
                          remaining_quantity: { type: "integer", example: 10 },
                          take_quantity: { type: "integer", example: 5 },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
          items: { type: "array", items: ORDER_ITEM_SCHEMA },
          status_histories: {
            type: "array",
            description: "Lịch sử chuyển trạng thái, sắp tăng dần theo thời gian.",
            items: {
              type: "object",
              properties: {
                id: { type: "integer", example: 1 },
                from_status: {
                  type: "string",
                  nullable: true,
                  description: "`null` ở dòng khởi tạo.",
                },
                to_status: { type: "string" },
                reason: { type: "string", nullable: true },
                changed_at: { type: "string", format: "date-time" },
                changed_by_user_id: { type: "integer", nullable: true },
                changed_by_name: { type: "string", nullable: true },
              },
            },
          },
          allocations: {
            type: "array",
            description: "Phân bổ lô FEFO: `OUTBOUND` khi xuất, `RETURN_RESTOCK` khi hoàn.",
            items: {
              type: "object",
              properties: {
                id: { type: "integer" },
                order_item_id: { type: "integer" },
                production_batch_id: { type: "integer" },
                batch_code: { type: "string" },
                expires_at: { type: "string", format: "date-time" },
                allocation_type: {
                  type: "string",
                  enum: ["OUTBOUND", "RETURN_RESTOCK"],
                },
                quantity: { type: "integer" },
                allocated_at: { type: "string", format: "date-time" },
              },
            },
          },
          payment: {
            type: "object",
            nullable: true,
            description: "`null` khi đơn chưa thu tiền.",
            properties: {
              id: { type: "integer" },
              payment_method: {
                type: "string",
                enum: ["CASH", "BANK_TRANSFER"],
              },
              amount_paid_vnd: { type: "integer", example: 45000 },
              paid_at: { type: "string", format: "date-time" },
              collected_by_user_id: { type: "integer", nullable: true },
              note: { type: "string", nullable: true },
            },
          },
          loyalty_ledgers: {
            type: "array",
            description: "Sổ cái tích điểm của đơn (EARN / REDEEM / EARN_REVERT / REDEEM_REVERT).",
            items: {
              type: "object",
              properties: {
                id: { type: "integer" },
                event_type: {
                  type: "string",
                  enum: ["EARN", "REDEEM", "EARN_REVERT", "REDEEM_REVERT"],
                },
                delta_stamps: { type: "integer" },
                note: { type: "string", nullable: true },
                created_at: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
      CreateOrderResponse: {
        type: "object",
        description: "Đơn vừa tạo + dòng hàng + tổng tiền + kết quả tích điểm.",
        properties: {
          id: { type: "integer" },
          order_code: { type: "string" },
          branch_code: { type: "string" },
          status: { type: "string" },
          payment_status: { type: "string", enum: ["UNPAID", "PAID"] },
          items: { type: "array", items: ORDER_ITEM_SCHEMA },
          totals: { $ref: "#/components/schemas/OrderTotals" },
          loyalty: { $ref: "#/components/schemas/LoyaltyResult" },
        },
      },
      CounterSaleResponse: {
        type: "object",
        description: "Đơn tại quầy đã hoàn tất: `SELF_PICKUP` + `PAID` + `COMPLETED`.",
        properties: {
          id: { type: "integer" },
          order_code: { type: "string" },
          branch_code: { type: "string" },
          status: { type: "string", example: "COMPLETED" },
          payment_status: { type: "string", example: "PAID" },
          items: { type: "array", items: ORDER_ITEM_SCHEMA },
          payment: {
            type: "object",
            nullable: true,
            properties: {
              id: { type: "integer" },
              payment_method: {
                type: "string",
                enum: ["CASH", "BANK_TRANSFER"],
              },
              amount_paid_vnd: { type: "integer" },
              paid_at: { type: "string", format: "date-time" },
              collected_by_user_id: { type: "integer", nullable: true },
            },
          },
          totals: { $ref: "#/components/schemas/OrderTotals" },
          loyalty: { $ref: "#/components/schemas/LoyaltyResult" },
        },
      },
      HistoricalOrderResponse: {
        type: "object",
        description: "Đơn lịch sử vừa nhập tay (`COMPLETED`/`PAID`, `is_historical = true`).",
        properties: {
          id: { type: "integer" },
          order_code: { type: "string" },
          branch_code: { type: "string" },
          status: { type: "string", example: "COMPLETED" },
          payment_status: { type: "string", example: "PAID" },
          is_historical: { type: "boolean", example: true },
          historical_cogs_vnd: { type: "integer", nullable: true },
          items: { type: "array", items: ORDER_ITEM_SCHEMA },
          payment: {
            type: "object",
            nullable: true,
            properties: {
              id: { type: "integer" },
              payment_method: { type: "string", enum: ["CASH", "BANK_TRANSFER"] },
              amount_paid_vnd: { type: "integer" },
              paid_at: { type: "string", format: "date-time" },
              collected_by_user_id: { type: "integer", nullable: true },
            },
          },
          totals: { $ref: "#/components/schemas/OrderTotals" },
          customer: {
            type: "object",
            nullable: true,
            properties: {
              id: { type: "integer" },
              full_name: { type: "string" },
              phone: { type: "string", nullable: true },
              created: { type: "boolean" },
            },
          },
          loyalty: { $ref: "#/components/schemas/LoyaltyResult" },
        },
      },
      UpdateOrderResponse: {
        type: "object",
        description:
          "Đơn sau sửa. **`items` + `totals` + `loyalty` chỉ xuất hiện khi request truyền `items`.**",
        properties: {
          id: { type: "integer" },
          order_code: { type: "string" },
          branch_code: { type: "string" },
          status: { type: "string" },
          payment_status: { type: "string", enum: ["UNPAID", "PAID"] },
          items: {
            type: "array",
            description: "Chỉ có khi request truyền `items`.",
            items: ORDER_ITEM_SCHEMA,
          },
          totals: { $ref: "#/components/schemas/OrderTotals" },
          loyalty: { $ref: "#/components/schemas/LoyaltyResult" },
        },
      },
      OverrideFreeshipResponse: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          shipping_fee_customer_vnd: { type: "integer", example: 0 },
          total_payable_vnd: { type: "integer", example: 90000 },
          is_freeship_overridden: { type: "boolean", example: true },
        },
      },
      CancelOrderResponse: {
        type: "object",
        description: "Cùng một khuôn cho cả 2 nhánh `UNPAID` và `PAID`.",
        properties: {
          id: { type: "integer", example: 1 },
          status: { type: "string", enum: ["CANCELLED"], example: "CANCELLED" },
          payment_status: { type: "string", enum: ["UNPAID", "PAID"], example: "PAID" },
          restocked_quantity: {
            type: "integer",
            description: "Số hũ đã hoàn về lô (0 nếu chưa từng xuất kho).",
            example: 7,
          },
          loyalty_reverted: {
            type: "boolean",
            description: "`true` khi đã hoàn tem tích điểm.",
            example: true,
          },
        },
      },
      Batch: {
        type: "object",
        description:
          "Một mẻ nấu / lô tồn tủ lạnh FEFO (`production_batches`). Giá vốn thực tế = `Math.round(ingredient_cost_vnd / initial_quantity)`.",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          product_id: { type: "integer", example: 1 },
          product_name: { type: "string", example: "Sữa chua nếp cẩm" },
          shelf_life_days: { type: "integer", example: 9 },
          created_by_user_id: { type: "integer", example: 3 },
          created_by_name: { type: "string", nullable: true, example: "Bếp Sài Gòn" },
          batch_code: { type: "string", example: "SG-20261212-01" },
          cooked_date: { type: "string", format: "date", example: "2026-12-12" },
          expires_at: {
            type: "string",
            format: "date-time",
            example: "2026-12-21T16:59:59.000Z",
            description: "Mốc hết hạn 23:59:59+07:00 của ngày `cooked_date + shelf_life_days`.",
          },
          initial_quantity: { type: "integer", example: 64 },
          remaining_quantity: { type: "integer", example: 64 },
          ingredient_cost_vnd: { type: "integer", example: 250000 },
          unit_actual_cost_vnd: { type: "integer", example: 3906 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"],
            example: "BRANCH_FUND",
          },
          recipe_id: { type: "integer", nullable: true, example: null },
          ingredient_cost_source: { type: "string", enum: ["MANUAL", "RECIPE"], example: "MANUAL" },
          ingredients: {
            type: "array",
            description: "Snapshot nguyên liệu/lô xuất FIFO (`production_batch_ingredients`).",
            items: {
              type: "object",
              properties: {
                ingredient_id: { type: "integer", example: 1 },
                ingredient_name: { type: "string", example: "Đường" },
                unit: { type: "string", example: "kg" },
                ingredient_receipt_id: { type: "integer", example: 10 },
                receipt_code: { type: "string", example: "PN-SG-20261220-01" },
                received_date: { type: "string", format: "date", example: "2026-12-20" },
                quantity_used: { type: "number", example: 0.813 },
                unit_cost_vnd: { type: "integer", example: 25000 },
                total_cost_vnd: { type: "integer", example: 20325 },
              },
            },
          },
          purchase_note: { type: "string", nullable: true, example: "Bách Hóa Xanh" },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      BatchListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/Batch" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      InventoryBatchView: {
        type: "object",
        description:
          "Một lô tồn kho tủ lạnh FEFO kèm trạng thái hạn dùng (`UC-06`). `ingredient_cost_vnd` và `unit_actual_cost_vnd` bị bỏ hẳn với `SALE_CSKH`.",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          product_id: { type: "integer", example: 1 },
          product_name: { type: "string", example: "Sữa chua nếp cẩm" },
          shelf_life_days: { type: "integer", example: 9 },
          expiring_soon_days: { type: "integer", example: 2 },
          batch_code: { type: "string", example: "SG-20261210-01" },
          cooked_date: { type: "string", format: "date", example: "2026-12-10" },
          expires_at: { type: "string", format: "date-time" },
          days_remaining: {
            type: "integer",
            example: 1,
            description: "Chênh lệch ngày lịch theo `Asia/Ho_Chi_Minh` (âm khi đã quá hạn, `0` là hết hạn hôm nay).",
          },
          expiry_status: {
            type: "string",
            enum: ["CON_HAN", "SAP_HET_HAN", "DA_QUA_HAN"],
            example: "SAP_HET_HAN",
          },
          initial_quantity: { type: "integer", example: 64 },
          remaining_quantity: { type: "integer", example: 10 },
          ingredient_cost_vnd: { type: "integer", example: 254000 },
          unit_actual_cost_vnd: { type: "integer", example: 3969 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"],
            example: "BRANCH_FUND",
          },
          purchase_note: { type: "string", nullable: true, example: "Chợ Bà Chiểu" },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      InventorySummary: {
        type: "object",
        description: "3 thẻ KPI toàn tủ theo phạm vi `branch_id + product_id + q + from/to` (không lọc theo chip `status`).",
        properties: {
          available_quantity: {
            type: "integer",
            example: 103,
            description: "Tồn khả dụng để bán (chỉ lô còn hạn + sắp hết hạn; loại lô quá hạn).",
          },
          expiring_soon_quantity: { type: "integer", example: 10 },
          expired_quantity: { type: "integer", example: 5 },
        },
      },
      InventoryListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/InventoryBatchView" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
          summary: { $ref: "#/components/schemas/InventorySummary" },
        },
      },
      InventoryLoss: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          production_batch_id: { type: "integer", example: 3 },
          batch_code: { type: "string", example: "SG-20261211-01" },
          product_id: { type: "integer", example: 1 },
          product_name: { type: "string", example: "Sữa chua nếp cẩm" },
          recorded_by_user_id: { type: "integer", example: 3 },
          recorded_by_name: { type: "string", example: "Bếp SG" },
          adjustment_of_loss_id: { type: "integer", nullable: true, example: null },
          quantity: { type: "integer", example: 2 },
          reason_code: {
            type: "string",
            enum: [
              "EXPIRED_DISPOSAL",
              "CUSTOMER_SAMPLE",
              "INTERNAL_CONSUMPTION",
              "DAMAGED_STORAGE_TRANSIT",
            ],
            example: "INTERNAL_CONSUMPTION",
          },
          unit_actual_cost_vnd: { type: "integer", example: 4500 },
          total_loss_value_vnd: { type: "integer", example: 9000 },
          note: { type: "string", nullable: true, example: "Người nhà lấy ăn" },
          recorded_at: { type: "string", format: "date-time" },
          created_at: { type: "string", format: "date-time" },
        },
      },
      InventoryLossSummary: {
        type: "object",
        properties: {
          total_quantity: { type: "integer", example: 2 },
          total_loss_value_vnd: { type: "integer", example: 9000 },
        },
      },
      InventoryLossListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/InventoryLoss" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
          summary: { $ref: "#/components/schemas/InventoryLossSummary" },
        },
      },
      CreateLossRequest: {
        type: "object",
        required: ["production_batch_id", "quantity", "reason_code"],
        properties: {
          production_batch_id: { type: "integer", example: 3 },
          quantity: { type: "integer", description: "Số hộp xuất (> 0).", example: 2 },
          reason_code: {
            type: "string",
            enum: [
              "EXPIRED_DISPOSAL",
              "CUSTOMER_SAMPLE",
              "INTERNAL_CONSUMPTION",
              "DAMAGED_STORAGE_TRANSIT",
            ],
            example: "INTERNAL_CONSUMPTION",
          },
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
      CashbookSummary: {
        type: "object",
        properties: {
          period: {
            type: "object",
            properties: {
              from: { type: "string", format: "date", example: "2026-12-01" },
              to: { type: "string", format: "date", example: "2026-12-21" },
            },
          },
          branch_code: { type: "string", nullable: true, example: "SG" },
          balances: {
            type: "object",
            properties: {
              CASH: { type: "integer", example: 340000 },
              BANK_TRANSFER: { type: "integer", example: 150000 },
              total_vnd: { type: "integer", example: 490000 },
            },
          },
          period_totals: {
            type: "object",
            properties: {
              inflow_vnd: { type: "integer", example: 90000 },
              outflow_vnd: { type: "integer", example: 250000 },
            },
          },
          latest_remittance_variance_vnd: { type: "integer", example: -50000 },
        },
      },
      CashbookEntry: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          created_by_user_id: { type: "integer", example: 1 },
          created_by_name: { type: "string", nullable: true, example: "Chủ Shop" },
          direction: { type: "string", enum: ["IN", "OUT"], example: "IN" },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          source_type: {
            type: "string",
            enum: [
              "ORDER_PAYMENT",
              "ORDER_PAYMENT_REVERSAL",
              "BATCH_INGREDIENT",
              "OPERATING_EXPENSE",
              "MARKETING_EXPENSE",
              "COD_REMITTANCE",
              "OPENING_BALANCE",
              "INGREDIENT_RECEIPT",
              "INGREDIENT_RECEIPT_REVERSAL",
              "OPERATING_EXPENSE_REVERSAL",
            ],
            example: "ORDER_PAYMENT",
          },
          source_id: { type: "integer", nullable: true, example: 12 },
          amount_vnd: { type: "integer", example: 90000 },
          occurred_at: { type: "string", format: "date-time" },
          note: { type: "string", nullable: true, example: "Thu tiền đơn ORD-SG-20261221-001" },
          created_at: { type: "string", format: "date-time" },
        },
      },
      CashbookEntryListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/CashbookEntry" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      OpeningBalanceResponse: {
        type: "object",
        properties: {
          id: { type: "integer", example: 10 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          created_by_user_id: { type: "integer", example: 1 },
          direction: { type: "string", enum: ["IN", "OUT"], example: "IN" },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          source_type: { type: "string", enum: ["OPENING_BALANCE"], example: "OPENING_BALANCE" },
          source_id: { type: "integer", nullable: true, example: null },
          amount_vnd: { type: "integer", example: 500000 },
          occurred_at: { type: "string", format: "date-time" },
          note: { type: "string", example: "Số dư đầu kỳ quỹ tiền mặt Sài Gòn" },
          created_at: { type: "string", format: "date-time" },
          balances_after: {
            type: "object",
            properties: {
              CASH: { type: "integer", example: 500000 },
              BANK_TRANSFER: { type: "integer", example: 0 },
              total_vnd: { type: "integer", example: 500000 },
            },
          },
        },
      },
      CodRemittance: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          shipper_user_id: { type: "integer", example: 4 },
          shipper_name: { type: "string", nullable: true, example: "Shipper SG" },
          recorded_by_user_id: { type: "integer", example: 4 },
          recorded_by_name: { type: "string", nullable: true, example: "Shipper SG" },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          expected_amount_vnd: { type: "integer", example: 350000 },
          remitted_amount_vnd: { type: "integer", example: 300000 },
          variance_vnd: { type: "integer", example: -50000 },
          note: { type: "string", nullable: true, example: "Thiếu 50.000 đ hẹn nộp bù ca sau" },
          remitted_at: { type: "string", format: "date-time" },
          created_at: { type: "string", format: "date-time" },
        },
      },
      CodRemittanceListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/CodRemittance" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
          summary: {
            type: "object",
            properties: {
              total_remitted_vnd: { type: "integer", example: 300000 },
              total_variance_vnd: { type: "integer", example: -50000 },
              pending_by_channel: {
                type: "object",
                properties: {
                  CASH: { type: "integer", example: 350000 },
                  BANK_TRANSFER: { type: "integer", example: 0 },
                  total_vnd: { type: "integer", example: 350000 },
                },
              },
            },
          },
        },
      },
      CreateCodRemittanceRequest: {
        type: "object",
        required: ["payment_channel", "remitted_amount_vnd"],
        properties: {
          branch_id: { type: "integer", example: 1 },
          shipper_user_id: {
            type: "integer",
            description: "Tùy chọn cho ADMIN (mặc định chính mình); SHIPPER bị khóa theo phiên.",
            example: 4,
          },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          remitted_amount_vnd: { type: "integer", example: 300000 },
          note: {
            type: "string",
            maxLength: 500,
            nullable: true,
            description: "Bắt buộc khi số tiền nộp lệch tổng đã thu (`BIZ-010`).",
          },
        },
      },
      OperatingExpense: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          created_by_user_id: { type: "integer", example: 3 },
          created_by_name: { type: "string", nullable: true, example: "Bếp Sài Gòn" },
          reviewed_by_user_id: { type: "integer", nullable: true, example: 5 },
          reviewed_by_name: { type: "string", nullable: true, example: "Kế toán" },
          category: {
            type: "string",
            enum: ["DELIVERY_FUEL", "FRIDGE_ELECTRICITY", "PACKAGING_SUPPLIES", "OTHER_OPERATING"],
            example: "DELIVERY_FUEL",
          },
          expense_date: { type: "string", format: "date", example: "2026-12-21" },
          amount_vnd: { type: "integer", example: 150000 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"],
            example: "BRANCH_FUND",
          },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          status: {
            type: "string",
            enum: ["PENDING_APPROVAL", "APPROVED", "REJECTED"],
            example: "PENDING_APPROVAL",
          },
          note: { type: "string", nullable: true, example: "Đổ xăng giao đơn Quận 1" },
          rejection_reason: { type: "string", nullable: true, example: null },
          reviewed_at: { type: "string", format: "date-time", nullable: true },
          cashbook_entry_id: { type: "integer", nullable: true, example: 15 },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      OperatingExpenseSummary: {
        type: "object",
        properties: {
          pending_amount_vnd: { type: "integer", example: 150000 },
          approved_amount_vnd: { type: "integer", example: 150000 },
          missing_electricity_or_fuel_in_month: { type: "boolean", example: true },
        },
      },
      OperatingExpenseListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/OperatingExpense" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
          summary: { $ref: "#/components/schemas/OperatingExpenseSummary" },
        },
      },
      CreateOperatingExpenseRequest: {
        type: "object",
        required: ["category", "expense_date", "amount_vnd", "funding_source"],
        properties: {
          branch_id: { type: "integer", example: 1 },
          category: {
            type: "string",
            enum: ["DELIVERY_FUEL", "FRIDGE_ELECTRICITY", "PACKAGING_SUPPLIES", "OTHER_OPERATING"],
            example: "DELIVERY_FUEL",
          },
          expense_date: { type: "string", format: "date", example: "2026-12-21" },
          amount_vnd: { type: "integer", example: 150000 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"],
            example: "BRANCH_FUND",
          },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
      RejectOperatingExpenseRequest: {
        type: "object",
        required: ["reason"],
        properties: {
          reason: { type: "string", maxLength: 500, example: "Thiếu hóa đơn chứng từ" },
        },
      },
      UpdateOperatingExpenseRequest: {
        type: "object",
        description: "Sửa phiếu chi (ít nhất 1 trường; khóa branch_id/status/reviewed_*; body rỗng → 400 VAL-001).",
        properties: {
          category: {
            type: "string",
            enum: ["DELIVERY_FUEL", "FRIDGE_ELECTRICITY", "PACKAGING_SUPPLIES", "OTHER_OPERATING"],
            example: "DELIVERY_FUEL",
          },
          expense_date: { type: "string", format: "date", example: "2026-12-21" },
          amount_vnd: { type: "integer", example: 150000 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"],
            example: "BRANCH_FUND",
          },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
      OperatingExpenseUpdateResponse: {
        type: "object",
        description: "Phiếu chi sau khi cập nhật; kèm `reversal_cashbook_entry_ids` khi có bút toán bù trừ.",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          category: { type: "string", example: "DELIVERY_FUEL" },
          expense_date: { type: "string", format: "date", example: "2026-12-21" },
          amount_vnd: { type: "integer", example: 150000 },
          funding_source: { type: "string", example: "BRANCH_FUND" },
          payment_channel: { type: "string", example: "CASH" },
          status: { type: "string", example: "APPROVED" },
          note: { type: "string", nullable: true },
          reversal_cashbook_entry_ids: {
            type: "array",
            items: { type: "integer" },
            example: [12, 13],
          },
        },
      },
      OperatingExpenseDeleteResponse: {
        type: "object",
        required: ["id", "deleted"],
        properties: {
          id: { type: "integer", example: 1 },
          deleted: { type: "boolean", example: true },
          reversal_cashbook_entry_id: { type: "integer", nullable: true, example: 14 },
        },
      },
      MarketingExpenseAllocation: {
        type: "object",
        properties: {
          id: { type: "integer", example: 10 },
          marketing_expense_id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", nullable: true, example: "SG" },
          branch_name: { type: "string", nullable: true, example: "Sài Gòn" },
          allocated_amount_vnd: { type: "integer", example: 300000 },
          created_at: { type: "string", format: "date-time" },
        },
      },
      MarketingExpense: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          created_by_user_id: { type: "integer", example: 5 },
          created_by_name: { type: "string", nullable: true, example: "Kế toán" },
          category: {
            type: "string",
            enum: ["ADS", "LABELS", "PACKAGING", "PHOTOGRAPHY", "OTHER_MARKETING"],
            example: "LABELS",
          },
          expense_date: { type: "string", format: "date", example: "2026-12-21" },
          total_amount_vnd: { type: "integer", example: 300000 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"],
            example: "BRANCH_FUND",
          },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          note: { type: "string", nullable: true, example: "In tem nhãn lô Tết" },
          allocations: {
            type: "array",
            items: { $ref: "#/components/schemas/MarketingExpenseAllocation" },
          },
          cashbook_entry_ids: {
            type: "array",
            items: { type: "integer" },
            example: [15],
          },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      MarketingExpenseSummary: {
        type: "object",
        properties: {
          total_amount_vnd: { type: "integer", example: 300000 },
          by_branch: {
            type: "array",
            items: {
              type: "object",
              properties: {
                branch_id: { type: "integer", example: 1 },
                branch_code: { type: "string", example: "SG" },
                allocated_vnd: { type: "integer", example: 300000 },
              },
            },
          },
        },
      },
      MarketingExpenseListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/MarketingExpense" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
          summary: { $ref: "#/components/schemas/MarketingExpenseSummary" },
        },
      },
      CreateMarketingExpenseRequest: {
        type: "object",
        required: ["category", "expense_date", "total_amount_vnd", "funding_source", "allocations"],
        properties: {
          category: {
            type: "string",
            enum: ["ADS", "LABELS", "PACKAGING", "PHOTOGRAPHY", "OTHER_MARKETING"],
            example: "LABELS",
          },
          expense_date: { type: "string", format: "date", example: "2026-12-21" },
          total_amount_vnd: { type: "integer", example: 300000 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"],
            example: "BRANCH_FUND",
          },
          payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"], example: "CASH" },
          note: { type: "string", maxLength: 500, nullable: true },
          allocations: {
            type: "array",
            items: {
              type: "object",
              required: ["branch_id", "allocated_amount_vnd"],
              properties: {
                branch_id: { type: "integer", example: 1 },
                allocated_amount_vnd: { type: "integer", example: 300000 },
              },
            },
          },
        },
      },
      CareReminder: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          customer_id: { type: "integer", example: 12 },
          customer_name: { type: "string", example: "Chị Lan" },
          customer_phone: { type: "string", example: "0901234567" },
          source_order_id: { type: "integer", example: 42 },
          order_code: { type: "string", example: "ORD-SG-20261201-001" },
          assigned_sale_user_id: { type: "integer", example: 2 },
          assigned_sale_name: { type: "string", example: "Sale Sài Gòn" },
          paid_box_quantity: { type: "integer", example: 10 },
          reminder_days: { type: "integer", example: 5 },
          due_date: { type: "string", format: "date", example: "2026-12-06" },
          status: {
            type: "string",
            enum: ["PENDING", "COMPLETED", "SUPERSEDED", "CANCELLED"],
            example: "PENDING",
          },
          is_overdue: { type: "boolean", example: false },
          superseded_by_reminder_id: { type: "integer", nullable: true, example: null },
          closed_at: { type: "string", format: "date-time", nullable: true },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      CareReminderDetail: {
        allOf: [
          { $ref: "#/components/schemas/CareReminder" },
          {
            type: "object",
            properties: {
              customer_care_status: { type: "string", enum: ["ACTIVE", "PAUSED"], example: "ACTIVE" },
              customer_care_pause_reason: { type: "string", nullable: true, example: null },
              customer_care_paused_at: { type: "string", format: "date-time", nullable: true },
              care_logs: {
                type: "array",
                items: { $ref: "#/components/schemas/CustomerCareLog" },
              },
              recent_orders: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "integer", example: 42 },
                    order_code: { type: "string", example: "ORD-SG-20261201-001" },
                    status: { type: "string", example: "COMPLETED" },
                    paid_at: { type: "string", format: "date-time", nullable: true },
                    paid_box_quantity: { type: "integer", example: 10 },
                    total_quantity: { type: "integer", example: 11 },
                  },
                },
              },
            },
          },
        ],
      },
      CustomerCareLog: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", nullable: true, example: 1 },
          branch_name: { type: "string", nullable: true, example: "Sài Gòn" },
          customer_id: { type: "integer", example: 12 },
          care_reminder_id: { type: "integer", nullable: true, example: 5 },
          actor_user_id: { type: "integer", example: 2 },
          actor_name: { type: "string", example: "Sale Sài Gòn" },
          outcome_code: {
            type: "string",
            enum: [
              "REORDERED",
              "STILL_HAS_STOCK",
              "TASTE_MISMATCH",
              "UNREACHABLE",
              "NOTE_ADDED",
              "CARE_RESUMED",
            ],
          },
          taste_reason: { type: "string", nullable: true },
          next_follow_up_date: { type: "string", format: "date", nullable: true },
          follow_up_reminder_id: { type: "integer", nullable: true },
          note: { type: "string", nullable: true },
          contacted_at: { type: "string", format: "date-time" },
          created_at: { type: "string", format: "date-time" },
        },
      },
      RecordCareOutcomeRequest: {
        type: "object",
        required: ["outcome_code"],
        properties: {
          outcome_code: {
            type: "string",
            enum: ["REORDERED", "STILL_HAS_STOCK", "TASTE_MISMATCH", "UNREACHABLE"],
          },
          taste_reason: { type: "string", nullable: true },
          next_follow_up_date: { type: "string", format: "date", nullable: true },
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
      RecordCareOutcomeResponse: {
        type: "object",
        properties: {
          reminder: { $ref: "#/components/schemas/CareReminder" },
          care_log: { $ref: "#/components/schemas/CustomerCareLog" },
          follow_up_reminder: { $ref: "#/components/schemas/CareReminder" },
          customer_care_status: { type: "string", enum: ["ACTIVE", "PAUSED"] },
          create_order_prefill: {
            type: "object",
            nullable: true,
            properties: {
              customer_id: { type: "integer" },
              customer_phone: { type: "string" },
              customer_name: { type: "string" },
              default_address: { type: "string", nullable: true },
            },
          },
        },
      },
      CustomerCareHistoryResponse: {
        type: "object",
        properties: {
          customer: { type: "object" },
          active_reminder: { allOf: [{ $ref: "#/components/schemas/CareReminder" }], nullable: true },
          data: { type: "array", items: { $ref: "#/components/schemas/CustomerCareLog" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      AddCustomerCareNoteRequest: {
        type: "object",
        required: ["note"],
        properties: {
          note: { type: "string", maxLength: 500 },
          care_reminder_id: { type: "integer" },
        },
      },
      ResumeCustomerCareRequest: {
        type: "object",
        properties: {
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
      CareReminderListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/CareReminder" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      AdjustLossRequest: {
        type: "object",
        required: ["quantity", "reason_code", "note"],
        properties: {
          quantity: {
            type: "integer",
            description: "Số hộp điều chỉnh có dấu (<> 0; âm = hoàn tồn, dương = trừ thêm).",
            example: -1,
          },
          reason_code: {
            type: "string",
            enum: [
              "EXPIRED_DISPOSAL",
              "CUSTOMER_SAMPLE",
              "INTERNAL_CONSUMPTION",
              "DAMAGED_STORAGE_TRANSIT",
            ],
            example: "INTERNAL_CONSUMPTION",
          },
          note: {
            type: "string",
            maxLength: 500,
            description: "Lý do điều chỉnh (bắt buộc; thiếu → 422 BIZ-010).",
            example: "Ghi nhầm số hộp, điều chỉnh hoàn lại 1 hộp",
          },
        },
      },
      CreateBatchRequest: {
        type: "object",
        required: ["product_id", "cooked_date", "initial_quantity"],
        properties: {
          branch_id: {
            type: "integer",
            description:
              "Bắt buộc với `ADMIN`; `BRANCH_OPS` có thể bỏ trống (lấy chi nhánh duy nhất từ phiên), truyền chi nhánh khác → `403 AUTH-002`.",
            example: 1,
          },
          product_id: { type: "integer", example: 1 },
          cooked_date: {
            type: "string",
            format: "date",
            description: "`YYYY-MM-DD`, không được lớn hơn hôm nay theo `Asia/Ho_Chi_Minh` (`422 VAL-004`).",
            example: "2026-12-12",
          },
          initial_quantity: {
            type: "integer",
            description: "Số hộp thành phẩm thực tế; phải > 0 (`422 VAL-003`).",
            example: 64,
          },
          ingredient_cost_source: {
            type: "string",
            enum: ["MANUAL", "RECIPE"],
            default: "MANUAL",
            description: "`MANUAL` nhập tay (ghi `cashbook_entries` `BATCH_INGREDIENT`); `RECIPE` theo định mức kho (trừ FIFO, không ghi `cashbook_entries`).",
          },
          recipe_id: {
            type: "integer",
            description: "Tùy chọn khi `ingredient_cost_source = RECIPE`; mặc định lấy định mức active theo `(branch_id, product_id)`.",
          },
          ingredient_usage: {
            type: "array",
            description: "Tùy chọn khi `RECIPE`: danh sách lượng nguyên liệu thực dùng (cho phép sửa từ đề xuất).",
            items: {
              type: "object",
              required: ["ingredient_id", "quantity"],
              properties: {
                ingredient_id: { type: "integer", example: 1 },
                quantity: { type: "number", example: 0.813 },
              },
            },
          },
          ingredient_cost_vnd: {
            type: "integer",
            description: "Bắt buộc khi `MANUAL` (VND, > 0 → `422 VAL-003`); bỏ qua khi `RECIPE`.",
            example: 250000,
          },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"],
            default: "BRANCH_FUND",
          },
          purchase_note: { type: "string", maxLength: 500, nullable: true, example: "Bách Hóa Xanh" },
        },
      },
      DeliveryCard: {
        type: "object",
        description:
          "Một thẻ đơn gọn cho `SCR-08`: có cả trường snapshot gốc và bí danh `customer_name`, `delivery_address`, `total_amount_vnd`.",
        properties: {
          id: { type: "integer", example: 5 },
          order_code: { type: "string", example: "ORD-SG-20261218-003" },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          customer_name: { type: "string", example: "Chị Lan" },
          customer_name_snapshot: { type: "string", example: "Chị Lan" },
          customer_phone_snapshot: {
            type: "string",
            nullable: true,
            description: "Bị che với `BRANCH_OPS` đơn lẻ (dạng `0912***678`).",
          },
          delivery_address: {
            type: "string",
            nullable: true,
            description: "Bị rút gọn còn quận với `BRANCH_OPS` đơn lẻ.",
          },
          delivery_address_snapshot: { type: "string", nullable: true },
          delivery_method: { type: "string", enum: ["INTERNAL_BIKE", "SELF_PICKUP"] },
          delivery_scheduled_at: { type: "string", format: "date-time" },
          status: { type: "string" },
          payment_status: { type: "string", enum: ["UNPAID", "PAID"] },
          total_amount_vnd: { type: "integer", example: 90000 },
          total_payable_vnd: { type: "integer", example: 90000 },
          is_first_order_freeship: { type: "boolean", example: false },
          is_historical: { type: "boolean", example: false },
          historical_cogs_vnd: { type: "integer", nullable: true, example: null },
          note: { type: "string", nullable: true },
          assigned_picker_user_id: { type: "integer", nullable: true },
          picker_name: { type: "string", nullable: true },
          assigned_shipper_user_id: { type: "integer", nullable: true },
          shipper_name: { type: "string", nullable: true },
          items_summary: { type: "string", example: "Sữa chua nếp cẩm × 5" },
          total_quantity: { type: "integer", example: 5 },
          paid_quantity: { type: "integer", example: 5 },
          bonus_quantity: { type: "integer", example: 0 },
          loyalty_bonus_quantity: { type: "integer", example: 0 },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      DeliveryListResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/DeliveryCard" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      ClaimPrepResponse: {
        type: "object",
        properties: {
          id: { type: "integer", example: 3 },
          status: { type: "string", example: "PREPARING" },
          assigned_picker_user_id: { type: "integer", example: 3 },
          picker_name: { type: "string", nullable: true, example: "Bếp SG" },
        },
      },
      DeliveryAllocationItem: {
        type: "object",
        properties: {
          batch_id: { type: "integer", example: 2 },
          batch_code: { type: "string", example: "SG-20261210-01" },
          quantity: { type: "integer", example: 10 },
          allocation_type: { type: "string", enum: ["OUTBOUND", "RETURN_RESTOCK"] },
        },
      },
      AllocateFefoResponse: {
        type: "object",
        description:
          "Kết quả xuất FEFO. `warning` chỉ xuất hiện khi đơn `INTERNAL_BIKE` mà chi nhánh chưa có Shipper (`BIZ-009`, `E5`/`TC-64`).",
        properties: {
          id: { type: "integer", example: 3 },
          status: { type: "string", example: "READY_FOR_DELIVERY" },
          assigned_shipper_user_id: { type: "integer", nullable: true, example: 4 },
          allocations: {
            type: "array",
            items: { $ref: "#/components/schemas/DeliveryAllocationItem" },
          },
          warning: {
            type: "object",
            nullable: true,
            properties: {
              code: { type: "string", example: "BIZ-009" },
              message: { type: "string" },
            },
          },
        },
      },
      StartDeliveryResponse: {
        type: "object",
        properties: {
          id: { type: "integer", example: 3 },
          status: { type: "string", example: "DELIVERING" },
        },
      },
      FailDeliveryResponse: {
        type: "object",
        properties: {
          id: { type: "integer", example: 3 },
          status: { type: "string", example: "DELIVERY_FAILED" },
        },
      },
      RestockResponse: {
        type: "object",
        description: "Đơn giữ nguyên `DELIVERY_FAILED` kèm tổng số hũ đã nhập hoàn tủ.",
        properties: {
          id: { type: "integer", example: 5 },
          status: { type: "string", example: "DELIVERY_FAILED" },
          restocked_quantity: { type: "integer", example: 5 },
          allocations: {
            type: "array",
            items: { $ref: "#/components/schemas/DeliveryAllocationItem" },
          },
        },
      },
      AllocateFefoRequest: {
        type: "object",
        required: ["delivery_method"],
        properties: {
          delivery_method: { type: "string", enum: ["INTERNAL_BIKE", "SELF_PICKUP"] },
          assigned_shipper_user_id: {
            type: "integer",
            nullable: true,
            description:
              "Bỏ trống: người gọi kiêm `SHIPPER` thì tự phân công cho chính mình; chi nhánh chưa có Shipper thì trả `warning` và để `null`.",
            example: 4,
          },
        },
      },
      FailDeliveryRequest: {
        type: "object",
        required: ["reason"],
        properties: {
          reason: {
            type: "string",
            description: "Bắt buộc; để trống → `422 BIZ-010`.",
            example: "Khách không nghe máy, hẹn giao lại",
          },
        },
      },
      RestockRequest: {
        type: "object",
        properties: {
          note: { type: "string", maxLength: 500, nullable: true, example: "Nhập hoàn sau giao thất bại" },
        },
      },
      CollectPaymentRequest: {
        type: "object",
        required: ["payment_method", "amount_paid_vnd"],
        properties: {
          payment_method: { type: "string", enum: ["CASH", "BANK_TRANSFER"] },
          amount_paid_vnd: {
            type: "integer",
            minimum: 0,
            description: "Số tiền thực thu (VND, >= 0); giá trị âm → `422 VAL-003`.",
            example: 65000,
          },
          note: { type: "string", maxLength: 500, nullable: true, example: "Khách trả đủ" },
        },
      },
      CollectPaymentResponse: {
        type: "object",
        properties: {
          id: { type: "integer", example: 4 },
          payment_status: { type: "string", example: "PAID" },
          status: { type: "string", example: "COMPLETED" },
          payment: {
            type: "object",
            properties: {
              id: { type: "integer", example: 4 },
              method: { type: "string", enum: ["CASH", "BANK_TRANSFER"] },
              amount_paid_vnd: { type: "integer", example: 65000 },
              paid_at: { type: "string", format: "date-time" },
              note: { type: "string", nullable: true },
            },
          },
          loyalty: {
            type: "object",
            properties: {
              stamp_count: { type: "integer", example: 3 },
              redeemed: { type: "boolean", example: false },
            },
          },
        },
      },
      PnlBranchBreakdown: {
        type: "object",
        description:
          "Các cấu phần lãi lỗ của một chi nhánh (hoặc tổng hợp). Bản đầu: chi phí Bản sau & doanh thu gói tháng mặc định `0 đ`.",
        properties: {
          branch_id: { type: "integer", nullable: true, example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          branch_status: { type: "string", example: "ACTIVE" },
          actual_revenue_vnd: { type: "integer", example: 105000 },
          subscription_revenue_vnd: { type: "integer", example: 0 },
          cogs_vnd: { type: "integer", example: 44693 },
          wastage_cost_vnd: { type: "integer", example: 0 },
          operating_cost_vnd: { type: "integer", example: 0 },
          marketing_cost_vnd: { type: "integer", example: 0 },
          net_profit_vnd: { type: "integer", example: 60307 },
          payment_count: { type: "integer", example: 2 },
          allocation_count: { type: "integer", example: 2 },
        },
      },
      PnlWarning: {
        type: "object",
        properties: {
          code: { type: "string", example: "E4" },
          message: { type: "string" },
        },
      },
      PnlReportResponse: {
        type: "object",
        properties: {
          period: {
            type: "object",
            properties: {
              from: { type: "string", format: "date", example: "2026-12-01" },
              to: { type: "string", format: "date", example: "2026-12-19" },
            },
          },
          has_transactions: { type: "boolean", example: true },
          branches: {
            type: "object",
            properties: {
              SG: { $ref: "#/components/schemas/PnlBranchBreakdown" },
              BL: { $ref: "#/components/schemas/PnlBranchBreakdown" },
            },
          },
          total: {
            allOf: [{ $ref: "#/components/schemas/PnlBranchBreakdown" }],
            nullable: true,
            description: "Khối Tổng hợp toàn hệ thống — chỉ `ADMIN`; `ACCOUNTANT` nhận `null` (v1.6 2A).",
          },
          warnings: {
            type: "array",
            items: { $ref: "#/components/schemas/PnlWarning" },
          },
        },
      },
      CreateHistoricalOrderRequest: {
        type: "object",
        required: ["branch_id", "paid_date", "payment_method", "items"],
        properties: {
          branch_id: { type: "integer", description: "Số nguyên dương." },
          paid_date: { type: "string", format: "date", example: "2026-12-01" },
          payment_method: {
            type: "string",
            enum: ["CASH", "BANK_TRANSFER"],
            example: "CASH",
          },
          delivery_method: {
            type: "string",
            enum: ["INTERNAL_BIKE", "SELF_PICKUP"],
            default: "SELF_PICKUP",
          },
          is_walk_in: { type: "boolean", default: false },
          customer_phone: { type: "string", nullable: true },
          customer_name: { type: "string", maxLength: 120, nullable: true },
          delivery_address: { type: "string", maxLength: 300, nullable: true },
          care_owner_user_id: { type: "integer", nullable: true },
          apply_loyalty: { type: "boolean" },
          force_loyalty_redeem: { type: "boolean", default: false },
          historical_cogs_vnd: { type: "integer", minimum: 0, nullable: true },
          create_care_reminder: { type: "boolean", default: false },
          note: { type: "string", maxLength: 500, nullable: true },
          items: {
            type: "array",
            minItems: 1,
            items: { $ref: "#/components/schemas/OrderItemInput" },
          },
        },
      },
      RecipePreviewLine: {
        type: "object",
        properties: {
          ingredient_id: { type: "integer", example: 1 },
          ingredient_code: { type: "string", example: "DUONG" },
          ingredient_name: { type: "string", example: "Đường" },
          unit: { type: "string", example: "kg" },
          quantity_per_batch: { type: "number", example: 0.8 },
          suggested_quantity: { type: "number", example: 0.8 },
          quantity: { type: "number", example: 0.8 },
          on_hand: { type: "number", example: 5 },
          sufficient: { type: "boolean", example: true },
        },
      },
      RecipePreviewResponse: {
        type: "object",
        required: ["recipe_id", "standard_output_quantity", "ratio", "lines"],
        properties: {
          recipe_id: { type: "integer", example: 1 },
          recipe_name: { type: "string", example: "Sữa chua nếp cẩm" },
          standard_output_quantity: { type: "integer", example: 63 },
          ratio: { type: "number", example: 1 },
          lines: {
            type: "array",
            items: { $ref: "#/components/schemas/RecipePreviewLine" },
          },
        },
      },
      Ingredient: {
        type: "object",
        required: ["id", "code", "name", "unit", "is_active"],
        properties: {
          id: { type: "integer", example: 1 },
          code: { type: "string", example: "DUONG" },
          name: { type: "string", example: "Đường" },
          unit: { type: "string", example: "kg" },
          is_active: { type: "boolean", example: true },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      IngredientListResponse: {
        type: "object",
        required: ["data", "meta"],
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/Ingredient" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      CreateIngredientRequest: {
        type: "object",
        required: ["code", "name", "unit"],
        properties: {
          code: { type: "string", maxLength: 40, example: "DUONG" },
          name: { type: "string", maxLength: 150, example: "Đường" },
          unit: { type: "string", maxLength: 30, example: "kg" },
        },
      },
      UpdateIngredientRequest: {
        type: "object",
        description: "Sửa một phần. Phải có ít nhất 1 trường — body rỗng → `400 VAL-001`.",
        properties: {
          name: { type: "string", maxLength: 150 },
          unit: { type: "string", maxLength: 30 },
          is_active: { type: "boolean" },
        },
      },
      IngredientReceipt: {
        type: "object",
        required: ["id", "branch_id", "ingredient_id", "receipt_code", "quantity_received", "remaining_quantity", "unit_cost_vnd", "total_cost_vnd", "funding_source"],
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          ingredient_id: { type: "integer", example: 1 },
          ingredient_code: { type: "string", example: "DUONG" },
          ingredient_name: { type: "string", example: "Đường" },
          unit: { type: "string", example: "kg" },
          created_by_user_id: { type: "integer", example: 1 },
          created_by_name: { type: "string", example: "Chủ Shop" },
          receipt_code: { type: "string", example: "PN-SG-20261230-01" },
          received_date: { type: "string", format: "date", example: "2026-12-30" },
          quantity_received: { type: "number", example: 5 },
          remaining_quantity: { type: "number", example: 5 },
          unit_cost_vnd: { type: "integer", example: 25000 },
          total_cost_vnd: { type: "integer", example: 125000 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"],
            example: "BRANCH_FUND",
          },
          payment_channel: {
            type: "string",
            enum: ["CASH", "BANK_TRANSFER"],
            nullable: true,
            example: "CASH",
          },
          note: { type: "string", maxLength: 500, nullable: true },
          created_at: { type: "string", format: "date-time" },
          is_within_edit_window: { type: "boolean", example: true },
        },
      },
      IngredientReceiptListResponse: {
        type: "object",
        required: ["data", "meta"],
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/IngredientReceipt" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      CreateIngredientReceiptRequest: {
        type: "object",
        required: ["ingredient_id", "received_date", "quantity_received", "unit_cost_vnd"],
        properties: {
          branch_id: { type: "integer", description: "Tùy chọn — bắt buộc với tài khoản nhiều chi nhánh." },
          ingredient_id: { type: "integer", example: 1 },
          received_date: { type: "string", format: "date", example: "2026-12-30" },
          quantity_received: { type: "number", example: 5 },
          unit_cost_vnd: { type: "integer", example: 25000 },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"],
            default: "BRANCH_FUND",
          },
          payment_channel: {
            type: "string",
            enum: ["CASH", "BANK_TRANSFER"],
          },
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
      UpdateIngredientReceiptRequest: {
        type: "object",
        description: "Sửa một phần. Phải có ít nhất 1 trường — body rỗng → `400 VAL-001`.",
        properties: {
          ingredient_id: { type: "integer" },
          received_date: { type: "string", format: "date" },
          quantity_received: { type: "number" },
          unit_cost_vnd: { type: "integer" },
          funding_source: {
            type: "string",
            enum: ["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"],
          },
          payment_channel: {
            type: "string",
            enum: ["CASH", "BANK_TRANSFER"],
          },
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
      UpdateIngredientReceiptResponse: {
        type: "object",
        required: ["receipt", "audit_logged"],
        properties: {
          receipt: { $ref: "#/components/schemas/IngredientReceipt" },
          audit_logged: { type: "boolean", example: true },
        },
      },
      DeleteIngredientReceiptResponse: {
        type: "object",
        required: ["deleted", "id", "receipt_code", "reversed_cashbook_entry_id", "audit_logged"],
        properties: {
          deleted: { type: "boolean", example: true },
          id: { type: "integer", example: 1 },
          receipt_code: { type: "string", example: "PN-SG-20261230-01" },
          reversed_cashbook_entry_id: { type: "integer", nullable: true, example: 10 },
          audit_logged: { type: "boolean", example: true },
        },
      },
      IngredientStockLot: {
        type: "object",
        properties: {
          ingredient_receipt_id: { type: "integer", example: 1 },
          receipt_code: { type: "string", example: "PN-SG-20261230-01" },
          received_date: { type: "string", format: "date", example: "2026-12-30" },
          remaining_quantity: { type: "number", example: 5 },
          unit_cost_vnd: { type: "integer", example: 25000 },
        },
      },
      IngredientStockItem: {
        type: "object",
        properties: {
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          ingredient_id: { type: "integer", example: 1 },
          ingredient_code: { type: "string", example: "DUONG" },
          ingredient_name: { type: "string", example: "Đường" },
          unit: { type: "string", example: "kg" },
          on_hand: { type: "number", example: 5 },
          lots: { type: "array", items: { $ref: "#/components/schemas/IngredientStockLot" } },
        },
      },
      IngredientStockListResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/IngredientStockItem" } },
        },
      },
      AdjustIngredientStockRequest: {
        type: "object",
        required: ["ingredient_id", "actual_quantity"],
        properties: {
          branch_id: { type: "integer" },
          ingredient_id: { type: "integer", example: 1 },
          actual_quantity: { type: "number", example: 4.5 },
          reason: { type: "string" },
          ingredient_receipt_id: { type: "integer" },
          unit_cost_vnd: { type: "integer", nullable: true },
        },
      },
      AdjustIngredientStockResponse: {
        type: "object",
        required: ["ingredient_id", "branch_id", "previous_on_hand", "actual_quantity", "delta", "movements", "audit_logged"],
        properties: {
          ingredient_id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          previous_on_hand: { type: "number", example: 5 },
          actual_quantity: { type: "number", example: 4.5 },
          delta: { type: "number", example: -0.5 },
          movements: { type: "array", items: { type: "object" } },
          audit_logged: { type: "boolean", example: true },
        },
      },
      RecipeItemInput: {
        type: "object",
        required: ["ingredient_id", "quantity_per_batch"],
        properties: {
          ingredient_id: { type: "integer", example: 1 },
          quantity_per_batch: { type: "number", example: 0.8 },
        },
      },
      RecipeItem: {
        type: "object",
        properties: {
          ingredient_id: { type: "integer", example: 1 },
          ingredient_code: { type: "string", example: "DUONG" },
          ingredient_name: { type: "string", example: "Đường" },
          unit: { type: "string", example: "kg" },
          quantity_per_batch: { type: "number", example: 0.8 },
        },
      },
      Recipe: {
        type: "object",
        required: ["id", "branch_id", "product_id", "name", "standard_output_quantity", "is_active", "items"],
        properties: {
          id: { type: "integer", example: 1 },
          branch_id: { type: "integer", example: 1 },
          branch_code: { type: "string", example: "SG" },
          branch_name: { type: "string", example: "Sài Gòn" },
          product_id: { type: "integer", example: 1 },
          product_name: { type: "string", example: "Sữa chua nếp cẩm" },
          created_by_user_id: { type: "integer", example: 1 },
          created_by_name: { type: "string", example: "Chủ Shop" },
          name: { type: "string", example: "Sữa chua nếp cẩm" },
          standard_output_quantity: { type: "integer", example: 63 },
          is_active: { type: "boolean", example: true },
          items: { type: "array", items: { $ref: "#/components/schemas/RecipeItem" } },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      RecipeListResponse: {
        type: "object",
        required: ["data", "meta"],
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/Recipe" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      RecipeDetailResponse: {
        type: "object",
        required: ["recipe", "items"],
        properties: {
          recipe: { $ref: "#/components/schemas/Recipe" },
          items: { type: "array", items: { $ref: "#/components/schemas/RecipeItem" } },
        },
      },
      CreateRecipeRequest: {
        type: "object",
        required: ["branch_id", "product_id", "name", "items"],
        properties: {
          branch_id: { type: "integer", example: 1 },
          product_id: { type: "integer", example: 1 },
          name: { type: "string", maxLength: 150, example: "Sữa chua nếp cẩm" },
          standard_output_quantity: { type: "integer", default: 63, example: 63 },
          items: { type: "array", items: { $ref: "#/components/schemas/RecipeItemInput" } },
        },
      },
      UpdateRecipeRequest: {
        type: "object",
        description: "Sửa một phần. Phải có ít nhất 1 trường — body rỗng → `400 VAL-001`.",
        properties: {
          name: { type: "string", maxLength: 150 },
          standard_output_quantity: { type: "integer" },
          items: { type: "array", items: { $ref: "#/components/schemas/RecipeItemInput" } },
          is_active: { type: "boolean" },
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
              message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
              details: [{ field: "check_db", issue: "INVALID_ENUM" }],
            },
          },
        },
      },
      Error401: {
        description: "Chưa đăng nhập / JWT hoặc phiên hết hạn (`AUTH-001`).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "AUTH-001",
              message: "Phiên làm việc đã hết hạn, vui lòng đăng nhập lại.",
              details: [],
            },
          },
        },
      },
      Error403: {
        description:
          "Đã xác định danh tính nhưng không đủ quyền (`AUTH-002`), tài khoản bị khóa (`AUTH-005`) hoặc chưa phân quyền (`AUTH-006`).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "AUTH-002",
              message: "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
              details: [],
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
      Error409: {
        description:
          "Xung đột dữ liệu (`BIZ-001`…`BIZ-009`, `BIZ-011`, `BIZ-012`, `BIZ-014`, `BIZ-015`, `BIZ-017`, `BIZ-018`, `BIZ-020`, `BIZ-022`…`BIZ-025`, `BIZ-027`, `BIZ-028`): trùng mã, đơn đã khóa, thiếu tồn FEFO, vượt số dư quỹ, quá hạn 60 phút hoặc lô đã xuất dùng.",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "BIZ-007",
              message: "Đơn hàng đã khóa, không thể thay đổi.",
              details: [],
            },
          },
        },
      },
      Error422: {
        description:
          "Đúng định dạng nhưng sai luật nghiệp vụ (`VAL-003`, `VAL-004`, `VAL-005`, `BIZ-010`, `BIZ-013`, `BIZ-016`, `BIZ-019`, `BIZ-021`, `BIZ-026`).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "VAL-005",
              message: "Khoảng thời gian không hợp lệ.",
              details: [{ field: "from", issue: "INVALID_RANGE" }],
            },
          },
        },
      },
      Error429: {
        description:
          "Khóa 15 phút sau 5 lần sai mật khẩu (`AUTH-004`) hoặc vượt ngưỡng tra cứu (`APP-003`).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              code: "APP-003",
              message: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.",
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
        description: describeWithRoles(
          ROLES_TEXT.public,
          "Dùng cho health check của reverse proxy và cho người mới clone repo xác nhận API đã lên.",
          "",
          "**Tham số `check_db`:**",
          "- bỏ trống hoặc `false` → chỉ kiểm tra tiến trình API; trạng thái CSDL trả mềm (`up`/`down`/`skipped`) và **không** báo lỗi.",
          "- `true` → CSDL **bắt buộc** phải sống; nếu không, trả `500 DB-001`.",
        ),
        parameters: [
          {
            name: "check_db",
            in: "query",
            required: false,
            description: "Bật kiểm tra CSDL nghiêm ngặt. Nhận đúng chuỗi `true`/`false`.",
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
                example: {
                  status: "ok",
                  database: "up",
                  checked_at: "2026-12-17T09:45:00.000Z",
                },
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
        description: describeWithRoles(
          ROLES_TEXT.authAny,
          "Xác thực tài khoản và cấp Access JWT (15 phút, cookie `ncg_access`) + Refresh Token (trượt 7 ngày, cookie `ncg_refresh`). Giới hạn tần suất theo IP/tài khoản (`429 APP-003`) và khóa 15 phút sau 5 lần sai (`429 AUTH-004`).",
        ),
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
          "200": {
            description: "Đăng nhập thành công; thiết lập 2 cookie HttpOnly.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthLoginResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": {
            description: "Sai tài khoản hoặc mật khẩu (`AUTH-003`).",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "403": { $ref: "#/components/responses/Error403" },
          "429": { $ref: "#/components/responses/Error429" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-003",
          "AUTH-004",
          "AUTH-005",
          "AUTH-006",
          "APP-003",
        ],
      },
    },
    "/api/auth/refresh": {
      post: {
        tags: ["Xác thực"],
        summary: "Làm mới Access JWT từ cookie `ncg_refresh`",
        operationId: "authRefresh",
        description: describeWithRoles(
          ROLES_TEXT.authAny,
          "Xoay Refresh Token mới (trượt 7 ngày, trần tuyệt đối 30 ngày tính từ lúc tạo phiên) và cấp Access JWT mới. **Ghi lại cả 2 cookie** `ncg_access` + `ncg_refresh`.",
          "",
          "**Mã lỗi:** `401 AUTH-001` (không có/hết hạn/thu hồi token), `403 AUTH-005` (tài khoản bị khóa), `403 AUTH-006` (mất phân quyền).",
        ),
        responses: {
          "200": {
            description: "Gia hạn thành công; xoay mới cả 2 cookie.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthRefreshResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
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
        description: describeWithRoles(
          ROLES_TEXT.authAny,
          "Thu hồi `user_sessions.revoked_at` và xóa cả 2 cookie. Đi qua middleware AuthN nên tài khoản bị khóa giữa chừng vẫn nhận `403 AUTH-005`/`AUTH-006`.",
        ),
        responses: {
          "200": {
            description: "Đã thu hồi phiên và xóa cookie.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthLogoutResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-005", "AUTH-006"],
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Xác thực"],
        summary: "Xem thông tin tài khoản, chức vụ và chi nhánh được phép",
        operationId: "authMe",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.authAny,
          "Trả `{ user, roles, allowed_branches }` của chính phiên đang đăng nhập.",
        ),
        responses: {
          "200": {
            description: "Thông tin phiên hiện tại.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthMeResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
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
        description: describeWithRoles(
          ROLES_TEXT.authAny,
          "`ADMIN` thấy mọi chi nhánh; `ACCOUNTANT` (v1.6 1B/4A) chỉ thấy đúng 1 chi nhánh được gán; `SALE_CSKH`/`BRANCH_OPS`/`SHIPPER` chỉ thấy chi nhánh trong phạm vi của mình.",
          "",
          "**Tham số nhận:** `branch_id`, `status` (nhiều giá trị, phân tách dấu phẩy), `sort` (`code`, `name`, `created_at`), `fields`, `page`, `limit`. Route **không** nhận `q`.",
        ),
        parameters: [
          {
            name: "branch_id",
            in: "query",
            schema: { type: "integer" },
            description: "Số nguyên dương. Ngoài phạm vi → `403 AUTH-002`.",
          },
          {
            name: "status",
            in: "query",
            schema: { type: "string" },
            description:
              "Nhiều giá trị phân tách dấu phẩy: `NOT_OPENED`, `ACTIVE`, `PAUSED`.",
            example: "ACTIVE,PAUSED",
          },
          {
            name: "sort",
            in: "query",
            schema: { type: "string" },
            description:
              "`code`, `name`, `created_at`; hỗ trợ `-col` hoặc `col:desc`. Mặc định `code:asc`.",
            example: "name:asc",
          },
          {
            name: "fields",
            in: "query",
            schema: { type: "string" },
            description:
              "`id`, `code`, `name`, `address`, `status`, `created_at`, `updated_at`.",
          },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 20, maximum: 100 },
          },
        ],
        responses: {
          "200": {
            description: "Danh sách chi nhánh kèm `meta` phân trang.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BranchListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
    },
    "/api/products": {
      get: {
        tags: ["Sản phẩm"],
        summary: "Danh mục sản phẩm & combo (SCR-02, ẩn giá vốn với Sale & CSKH)",
        operationId: "listProducts",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.productsRead,
          "**Bảo mật:** `SALE_CSKH` **không bao giờ** thấy `unit_ref_cost_vnd` (kể cả khi xin trong `fields`). `ACCOUNTANT` và `ADMIN` thấy đầy đủ giá vốn.",
          "",
          "Hỗ trợ `?q`, `?status` (`ACTIVE` | `DISCONTINUED`), `?sort`, `?fields`, `?page`, `?limit`.",
        ),
        parameters: [
          { name: "q", in: "query", schema: { type: "string" }, description: "Tìm theo tên sản phẩm." },
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["ACTIVE", "DISCONTINUED"] },
          },
          { name: "sort", in: "query", schema: { type: "string" }, example: "name:asc" },
          { name: "fields", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Danh sách sản phẩm kèm combo và `meta` phân trang.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProductListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
      post: {
        tags: ["Sản phẩm"],
        summary: "Tạo sản phẩm mới (chỉ ADMIN)",
        operationId: "createProduct",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.productsManage,
          "Tên trùng (không phân biệt hoa thường) → `409 BIZ-001`. Giá/hạn ≤ 0 → `422 VAL-003`. Ghi `audit_logs.PRODUCT_PRICE_CHANGED`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateProductRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Sản phẩm vừa tạo.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Product" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "BIZ-001", "VAL-003"],
      },
    },
    "/api/products/{id}": {
      patch: {
        tags: ["Sản phẩm"],
        summary: "Cập nhật sản phẩm / giá bán / giá vốn (chỉ ADMIN)",
        operationId: "updateProduct",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.productsManage,
          "Sửa một phần; tên trùng sản phẩm khác → `409 BIZ-001`; không tìm thấy → `404 APP-002`; giá/hạn ≤ 0 → `422 VAL-003`. Ghi `audit_logs.PRODUCT_PRICE_CHANGED`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateProductRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Sản phẩm sau sửa.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Product" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-001",
          "VAL-003",
        ],
      },
    },
    "/api/products/{id}/status": {
      patch: {
        tags: ["Sản phẩm"],
        summary: "Đổi trạng thái Đang bán / Ngưng bán (chỉ ADMIN)",
        operationId: "updateProductStatus",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.productsManage,
          "v1.0 không có `DELETE /api/products/:id`; endpoint này **luôn cho phép** chuyển sang `DISCONTINUED` (`Ngưng bán`) kể cả khi sản phẩm đã có đơn (đơn cũ giữ nguyên `product_name_snapshot` và giá cũ). Ghi `audit_logs.PRODUCT_PRICE_CHANGED`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateProductStatusRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Trạng thái sản phẩm sau cập nhật.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateProductStatusResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
    },
    "/api/products/{id}/combos": {
      post: {
        tags: ["Sản phẩm"],
        summary: "Tạo cấu hình combo mới cho sản phẩm (chỉ ADMIN)",
        operationId: "createCombo",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.productsManage,
          "Tên combo hoặc mốc `paid_quantity` trùng trên cùng sản phẩm → `409 BIZ-001`; sản phẩm không tồn tại → `404 APP-002`; số hộp/giá ≤ 0 hoặc hộp tặng < 0 → `422 VAL-003`. Ghi `audit_logs.COMBO_CHANGED`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateComboRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Combo vừa tạo.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProductCombo" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-001",
          "VAL-003",
        ],
      },
    },
    "/api/combos/{id}": {
      patch: {
        tags: ["Sản phẩm"],
        summary: "Cập nhật cấu hình combo (chỉ ADMIN)",
        operationId: "updateCombo",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.productsManage,
          "Sửa một phần cấu hình combo (lồng nông theo docs/api.md Mục 3.2). Trùng tên/mốc → `409 BIZ-001`; không tìm thấy → `404 APP-002`; giá/số hộp ≤ 0 hoặc hộp tặng < 0 → `422 VAL-003`. Ghi `audit_logs.COMBO_CHANGED`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateComboRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Combo sau sửa.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProductCombo" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-001",
          "VAL-003",
        ],
      },
    },
    "/api/products/options": {
      get: {
        tags: ["Sản phẩm"],
        summary: "Danh sách sản phẩm & combo đang bán (không kèm giá vốn)",
        operationId: "listProductOptions",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.productsOptions,
          "Trả **mọi** sản phẩm `ACTIVE` kèm combo `is_active = true` của từng sản phẩm.",
          "",
          "**Không** nhận `page`/`limit` và **không** trả `meta` — đây là danh mục rút gọn cho ô chọn ở form tạo đơn, không phải danh sách phân trang.",
          "",
          "**Bảo mật:** `unit_ref_cost_vnd` chỉ trả cho `ADMIN`, `BRANCH_OPS`, `ACCOUNTANT`; **ẩn hoàn toàn** với `SALE_CSKH`.",
        ),
        responses: {
          "200": {
            description:
              "Danh sách sản phẩm và combo (không có `meta`; có `shelf_life_days`; `unit_ref_cost_vnd` tùy quyền).",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProductOptionsResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002"],
      },
    },
    "/api/customers": {
      get: {
        tags: ["Khách hàng"],
        summary: "Tra cứu khách cho ô gợi ý khi lên đơn (tối đa 5 dòng)",
        operationId: "searchCustomers",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "Ngoại lệ **NĐ 13/2023**: tìm kiếm có chủ đích, **không** phân trang.",
          "",
          "**Luật cứng:**",
          "- `q` **bắt buộc**, ≥ 3 ký tự (SĐT đã chuẩn hóa hoặc tên bỏ dấu). Thiếu/ngắn hơn → `400 VAL-006`.",
          "- Route chỉ nhận **`q`**; mọi tham số khác (`sort`, `page`, `limit`, `status`…) → `400 VAL-001`.",
          "- Trả **tối đa 5 bản ghi**, **không** `meta.total`.",
          "- Vượt ngưỡng 60 lượt/phút trên mỗi tài khoản → `429 APP-003`.",
        ),
        parameters: [
          {
            name: "q",
            in: "query",
            required: true,
            schema: { type: "string", minLength: 3 },
            description: "Từ khóa ≥ 3 ký tự.",
            example: "0903",
          },
        ],
        responses: {
          "200": {
            description: "Tối đa 5 khách phù hợp (không trả `meta.total`).",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CustomerSearchResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "429": { $ref: "#/components/responses/Error429" },
        },
        "x-error-codes": ["VAL-001", "VAL-006", "AUTH-001", "AUTH-002", "APP-003"],
      },
      post: {
        tags: ["Khách hàng"],
        summary: "Tạo hồ sơ khách hàng mới (SCR-16, UC-35)",
        operationId: "createCustomer",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "Tạo hồ sơ khách mới; tùy chọn khởi tạo thẻ tích điểm (`ADMIN`) hoặc ngày hẹn gọi đầu tiên.",
          "",
          "**Mã lỗi:** `400 VAL-001 VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-017 BIZ-018`, `422 VAL-004 BIZ-010`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateCustomerRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã tạo hồ sơ khách hàng.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CustomerDetailResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "VAL-002",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-017",
          "BIZ-018",
          "VAL-004",
          "BIZ-010",
        ],
      },
    },
    "/api/customers/directory": {
      get: {
        tags: ["Khách hàng"],
        summary: "Danh sách khách hàng phân trang kèm 4 chỉ số động (SCR-16, UC-35)",
        operationId: "listCustomerDirectory",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "Danh bạ quản trị phân trang; `SALE_CSKH` chỉ thấy khách thuộc phạm vi chi nhánh được gán.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "care_owner_user_id", in: "query", schema: { type: "integer" } },
          { name: "source_channel", in: "query", schema: { type: "string" } },
          { name: "tag", in: "query", schema: { type: "string" } },
          { name: "care_status", in: "query", schema: { type: "string" } },
          { name: "inactive_days", in: "query", schema: { type: "integer" } },
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "sort", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Danh sách khách hàng phân trang.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CustomerDirectoryResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
    },
    "/api/customers/care-owners": {
      get: {
        tags: ["Khách hàng"],
        summary: "Danh sách nhân sự có thể phụ trách khách hàng (SCR-16, UC-35)",
        operationId: "listAssignableCareOwners",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Trả danh sách toàn bộ nhân sự có vai trò `ADMIN` hoặc `SALE_CSKH` đang hoạt động (`is_active = true`) phục vụ `Admin` chọn/gán và lọc Người phụ trách trên `SCR-16`.",
          "",
          "**Mã lỗi:** `401 AUTH-001`, `403 AUTH-002`.",
        ),
        responses: {
          "200": {
            description: "Danh sách nhân sự có thể gán phụ trách khách hàng.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "array",
                      items: {
                        type: "object",
                        required: ["id", "full_name", "username"],
                        properties: {
                          id: { type: "integer", example: 2 },
                          full_name: { type: "string", example: "Sale X" },
                          username: { type: "string", example: "sale.x@local" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002"],
      },
    },
    "/api/customers/import-template": {
      get: {
        tags: ["Khách hàng"],
        summary: "Tải tệp CSV mẫu nhập khách hàng (SCR-16, UC-36)",
        operationId: "getCustomerImportTemplate",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "Trả tệp CSV UTF-8 BOM gồm 11 cột chuẩn và 1 dòng ví dụ.",
          "",
          "**Mã lỗi:** `401 AUTH-001`, `403 AUTH-002`.",
        ),
        responses: {
          "200": {
            description: "Tệp CSV mẫu nhập khách hàng.",
            content: {
              "text/csv": {
                schema: { type: "string" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002"],
      },
    },
    "/api/customers/imports": {
      post: {
        tags: ["Khách hàng"],
        summary: "Xem trước & lưu nạp danh sách khách hàng CSV/Excel (SCR-16, UC-36)",
        operationId: "importCustomers",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "`PREVIEW` trả kết quả xem trước (200); `COMMIT` ghi trong 1 transaction và ghi `audit_logs.CUSTOMER_IMPORTED` (201).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 BIZ-019`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ImportCustomersRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Kết quả xem trước danh sách nhập khách hàng.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ImportCustomersResponse" },
              },
            },
          },
          "201": {
            description: "Đã lưu danh sách khách hàng nhập khẩu.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ImportCustomersResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "BIZ-019"],
      },
    },
    "/api/customers/{id}": {
      get: {
        tags: ["Khách hàng"],
        summary: "Xem Hồ sơ khách hàng 360° (SCR-16, UC-35)",
        operationId: "getCustomerDetail",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "Hồ sơ khách 360°: thông tin, 4 chỉ số động, món/kênh mua quen, trạng thái Freeship và lịch sử đơn/thẻ/chăm sóc.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Hồ sơ khách hàng 360°.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CustomerDetailResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
      patch: {
        tags: ["Khách hàng"],
        summary: "Cập nhật hồ sơ khách hàng (SCR-16, UC-35)",
        operationId: "updateCustomer",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "`ADMIN` toàn quyền; `SALE_CSKH` chỉ sửa khách mình phụ trách trong phạm vi chi nhánh, không được đổi người phụ trách hoặc cờ freeship.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-018`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateCustomerRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã cập nhật hồ sơ khách hàng.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CustomerDetailResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-018"],
      },
    },
    "/api/customers/{id}/anonymize": {
      post: {
        tags: ["Khách hàng"],
        summary: "Ẩn danh khách hàng Cách A — NĐ 13/2023 (SCR-16, UC-36)",
        operationId: "anonymizeCustomer",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "**Chỉ `ADMIN`** — toàn quyền ẩn danh khách Cách A; các vai trò khác `403 AUTH-002`.",
          "Xóa PII trên hồ sơ khách, đóng nhắc `PENDING`, giữ nguyên `orders` và `order_payments`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-018`, `422 BIZ-010`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AnonymizeCustomerRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã ẩn danh khách hàng.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AnonymizeCustomerResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-018",
          "BIZ-010",
        ],
      },
    },
    "/api/customers/{id}/care-history": {
      get: {
        tags: ["Chăm sóc khách hàng"],
        summary: "Hồ sơ & lịch sử chăm sóc khách hàng (SCR-15, UC-26)",
        operationId: "getCustomerCareHistory",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.careReminder,
          "Trả hồ sơ trạng thái chăm sóc khách, nhắc việc đang mở và lịch sử chăm sóc phân trang. `SALE_CSKH` phải thỏa đồng thời `care_owner_user_id === req.user.id` và phạm vi chi nhánh.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          { name: "page", in: "query", required: false, schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Hồ sơ chăm sóc khách và lịch sử chăm sóc phân trang.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CustomerCareHistoryResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
    },
    "/api/customers/{id}/care-notes": {
      post: {
        tags: ["Chăm sóc khách hàng"],
        summary: "Thêm ghi chú bổ sung chăm sóc khách (SCR-15, UC-26)",
        operationId: "addCustomerCareNote",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.careReminder,
          "Ghi chú bổ sung khi nhắc đã đóng (`E5`) hoặc khách đang `Tạm dừng nhắc` (`E4`).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AddCustomerCareNoteRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã lưu ghi chú chăm sóc.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { care_log: { $ref: "#/components/schemas/CustomerCareLog" } },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
    },
    "/api/customers/{id}/resume-care": {
      post: {
        tags: ["Chăm sóc khách hàng"],
        summary: "Bật lại chăm sóc khách từ Tạm dừng nhắc (SCR-15, UC-26)",
        operationId: "resumeCustomerCare",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.careReminder,
          "Chuyển khách từ `PAUSED` (`Tạm dừng nhắc`) sang `ACTIVE`; nếu khách đang `ACTIVE` → `409 BIZ-017`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-017`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ResumeCustomerCareRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã bật lại chăm sóc cho khách.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    customer: { type: "object" },
                    care_log: { $ref: "#/components/schemas/CustomerCareLog" },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-017"],
      },
    },
    "/api/customer-tags": {
      get: {
        tags: ["Khách hàng"],
        summary: "Danh mục nhãn khách hàng dùng chung (SCR-16, UC-35)",
        operationId: "listCustomerTags",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.customers,
          "Trả toàn bộ nhãn chưa xóa (hoặc lọc `?is_active=true|false`), sắp xếp `is_active DESC, LOWER(name) ASC, id ASC`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`.",
        ),
        parameters: [
          {
            name: "is_active",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
            description: "`true` = nhãn Đang dùng, `false` = nhãn Ngưng dùng.",
          },
        ],
        responses: {
          "200": {
            description: "Danh sách nhãn khách hàng dùng chung.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "integer", example: 1 },
                          name: { type: "string", example: "Khách VIP" },
                          is_active: { type: "boolean", example: true },
                          created_by_user_id: { type: "integer", nullable: true, example: null },
                          created_at: { type: "string", format: "date-time" },
                          updated_at: { type: "string", format: "date-time" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
      post: {
        tags: ["Khách hàng"],
        summary: "Tạo nhãn khách hàng mới (SCR-16, UC-35)",
        operationId: "createCustomerTag",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Chuẩn hóa `NFC + trim + gộp nhiều khoảng trắng thành 1`, độ dài 1..50 ký tự; chặn trùng `LOWER(TRIM(name))` kể cả với nhãn `Ngưng dùng`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-018`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: { name: { type: "string", example: "Khách thân thiết" } },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Tạo nhãn thành công.",
            content: {
              "application/json": {
                schema: { type: "object", properties: { tag: { type: "object" } } },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "BIZ-018"],
      },
    },
    "/api/customer-tags/{id}": {
      patch: {
        tags: ["Khách hàng"],
        summary: "Sửa tên hoặc bật/tắt Ngưng dùng nhãn khách hàng (SCR-16, UC-35)",
        operationId: "updateCustomerTag",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Khi đổi tên (`A → B`) đồng bộ `array_replace` kèm khử trùng giữ nguyên thứ tự sang `customers.tags` của khách chưa ẩn danh trong cùng transaction. `is_active = false` là `Ngưng dùng`, không xóa cứng.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-018`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string", example: "Khách VIP mới" },
                  is_active: { type: "boolean", example: false },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Cập nhật nhãn thành công.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    tag: { type: "object" },
                    updated_customers_count: { type: "integer", example: 3 },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-018"],
      },
    },
    "/api/orders": {
      get: {
        tags: ["Đơn hàng"],
        summary: "Danh sách đơn hàng theo phân quyền & bộ lọc (SCR-05)",
        operationId: "listOrders",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.orderRead,
          "**Mặc định khoảng ngày:** `from` = hôm nay − 7 ngày, `to` = hôm nay. Vượt 366 ngày → `422 VAL-005`. Đơn lịch sử (`is_historical = true`) lọc theo `paid_at` (ngày lịch `UTC+7`) và sắp xếp mặc định theo `paid_at`; đơn thường giữ `created_at`.",
          "",
          "**Mỗi dòng trả về** có thêm 3 trường tổng hợp của `SCR-05`: `items_summary`, `total_quantity`, `picker_name`, cùng `paid_at` (nullable, từ `order_payments.paid_at`).",
          "",
          "**Che PII:** `BRANCH_OPS` đơn lẻ bị che `customer_phone_snapshot` (dạng `0912***678`) và rút gọn `delivery_address_snapshot`.",
          "",
          "**`sort` hợp lệ:** `created_at`, `paid_at`, `order_code`, `delivery_scheduled_at`, `total_payable_vnd`, `status`.",
          "",
          "**`fields` hợp lệ:** `id`, `order_code`, `branch_id`, `branch_code`, `customer_id`, `customer_name_snapshot`, `customer_phone_snapshot`, `delivery_address_snapshot`, `delivery_method`, `status`, `payment_status`, `delivery_scheduled_at`, `subtotal_vnd`, `shipping_fee_customer_vnd`, `total_payable_vnd`, `is_first_order_freeship`, `is_historical`, `historical_cogs_vnd`, `note`, `assigned_picker_user_id`, `assigned_shipper_user_id`, `paid_at`, `created_at`, `updated_at`, `picker_name`, `items_summary`, `total_quantity`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          {
            name: "status",
            in: "query",
            schema: { type: "string" },
            description:
              "Nhiều giá trị phân tách dấu phẩy: `WAITING_PREP`, `WAITING_NEXT_BATCH`, `PREPARING`, `READY_FOR_DELIVERY`, `DELIVERING`, `COMPLETED`, `DELIVERY_FAILED`, `CANCELLED`.",
          },
          {
            name: "delivery_method",
            in: "query",
            schema: { type: "string", enum: ["INTERNAL_BIKE", "SELF_PICKUP"] },
          },
          {
            name: "payment_status",
            in: "query",
            schema: { type: "string", enum: ["UNPAID", "PAID"] },
          },
          {
            name: "q",
            in: "query",
            schema: { type: "string", maxLength: 100 },
            description:
              "Tìm trên `order_code`, `customer_name_snapshot`, `customer_phone_snapshot` (ILIKE).",
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string" },
            description: "`YYYY-MM-DD`. Mặc định hôm nay − 7 ngày.",
            example: "2026-12-11",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string" },
            description: "`YYYY-MM-DD`. Mặc định hôm nay.",
            example: "2026-12-18",
          },
          {
            name: "sort",
            in: "query",
            schema: { type: "string" },
            description:
              "`created_at`, `order_code`, `delivery_scheduled_at`, `total_payable_vnd`, `status`; hỗ trợ `-col` hoặc `col:desc`. Mặc định `created_at:desc`.",
            example: "-created_at",
          },
          {
            name: "fields",
            in: "query",
            schema: { type: "string" },
            description:
              "Danh sách cột trả về, phân tách dấu phẩy (kể cả `items_summary`, `total_quantity`, `picker_name`).",
            example: "id,order_code,items_summary,picker_name",
          },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 20, maximum: 100 },
          },
        ],
        responses: {
          "200": {
            description:
              "Danh sách đơn (gồm `items_summary`, `total_quantity`, `picker_name`) + `meta` phân trang.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/OrderListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Đơn hàng"],
        summary: "Tạo đơn hàng mới (SCR-06)",
        operationId: "createOrder",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.orderWrite,
          "Chưa trừ kho vật lý: chỉ kiểm tra tồn khả dụng (lô còn hạn) để quyết định `WAITING_PREP` hay `WAITING_NEXT_BATCH`, hoặc trả `409 BIZ-004` nếu thiếu tồn và không bật `allow_wait_next_batch`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateOrderRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đơn hàng vừa tạo kèm tính tiền và tích điểm.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateOrderResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "VAL-002",
          "VAL-003",
          "VAL-004",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-003",
          "BIZ-004",
          "BIZ-011",
          "BIZ-012",
          "BIZ-013",
        ],
      },
    },
    "/api/orders/counter-sales": {
      post: {
        tags: ["Đơn hàng"],
        summary:
          "Bán tại quầy nhanh POS (tạo đơn + trừ FEFO + thu tiền + tích điểm trong 1 transaction)",
        operationId: "createCounterSale",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.counterSale,
          "Chạy trọn **1 transaction**: tạo đơn `SELF_PICKUP` → trừ kho FEFO (`SELECT … FOR UPDATE`) → chốt `PAID`/`COMPLETED` → ghi sổ tích điểm. Hỏng bất kỳ bước nào → ROLLBACK toàn bộ.",
          "",
          "**Lưu ý:** route tĩnh `/counter-sales` phải khai báo **trước** các route `/:id` để Express không hiểu `counter-sales` là `:id`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CounterSaleRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đơn tại quầy hoàn tất.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CounterSaleResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "VAL-002",
          "VAL-003",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-003",
          "BIZ-004",
          "BIZ-005",
          "BIZ-012",
          "BIZ-013",
        ],
      },
    },
    "/api/orders/historical": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Nhập tay đơn hàng lịch sử (UC-37, SCR-17)",
        operationId: "createHistoricalOrder",
        security: [{ cookieAuth: [] }],
        description:
          "Chỉ `ADMIN`. Chạy trọn **1 transaction**: tạo khách nếu SĐT mới → tạo đơn `COMPLETED`/`PAID` `is_historical = true` + `historical_cogs_vnd` + `order_payments.paid_at` đúng ngày quá khứ (`UTC+7`) → tích điểm có kiểm soát `OPENING_BALANCE` (`BIZ-020`) → tùy chọn nhắc chăm sóc (chỉ nếu chưa quá hạn). Không trừ kho FEFO/`batch_allocations`, không ghi `cashbook_entries`/`cod_remittances`.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateHistoricalOrderRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Tạo đơn lịch sử thành công.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HistoricalOrderResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "VAL-002",
          "VAL-003",
          "VAL-004",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-003",
          "BIZ-012",
          "BIZ-013",
          "BIZ-018",
          "BIZ-020",
        ],
      },
    },
    "/api/orders/{id}": {
      get: {
        tags: ["Đơn hàng"],
        summary: "Chi tiết một đơn hàng (SCR-07)",
        operationId: "getOrderDetail",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.orderDetail,
          "Route **không** nhận `?fields` — luôn trả đủ `items`, `status_histories`, `allocations`, `payment`, `loyalty_ledgers`.",
          "",
          "Bổ sung `shipper_name`; riêng `ADMIN`/`BRANCH_OPS` nhận thêm `available_shippers` và `fefo_preview` (đề xuất lô FEFO còn hạn, gồm cả hộp tặng) cho `SCR-07`.",
          "",
          "`SHIPPER` chỉ xem được đơn có `assigned_shipper_user_id` là chính mình.",
        ),
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
            description: "Số nguyên dương.",
          },
        ],
        responses: {
          "200": {
            description: "Chi tiết đơn gồm dòng hàng, lịch sử, phân bổ lô, thanh toán.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/OrderDetail" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
      patch: {
        tags: ["Đơn hàng"],
        summary: "Sửa đơn hàng chưa khóa",
        operationId: "updateOrder",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.orderWrite,
          "Chỉ sửa được đơn ở `WAITING_PREP`, `WAITING_NEXT_BATCH`, `PREPARING`, `READY_FOR_DELIVERY`, `DELIVERY_FAILED`; trạng thái khác → `409 BIZ-007`.",
          "",
          "**Response co giãn:** `items`, `totals`, `loyalty` **chỉ** xuất hiện khi request truyền `items`.",
        ),
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateOrderRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đơn hàng sau cập nhật.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateOrderResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "VAL-003",
          "VAL-004",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-004",
          "BIZ-007",
          "BIZ-012",
          "BIZ-013",
        ],
      },
    },
    "/api/orders/{id}/override-freeship": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Duyệt miễn phí giao hàng ngoại lệ (chỉ ADMIN)",
        operationId: "overrideFreeship",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Đặt `shipping_fee_customer_vnd = 0` (phần chênh chuyển sang `shipping_fee_shop_vnd`) và ghi `audit_logs.FREESHIP_OVERRIDDEN`. Đơn đã khóa → `409 BIZ-007`.",
        ),
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/OverrideFreeshipRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã đặt phí ship khách trả = 0 và ghi `audit_logs`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/OverrideFreeshipResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-007",
          "BIZ-010",
        ],
      },
    },
    "/api/orders/{id}/cancel": {
      post: {
        tags: ["Đơn hàng"],
        summary:
          "Hủy đơn hàng (2 nhánh: UNPAID cho Sale/Admin, PAID chỉ Admin + lý do)",
        operationId: "cancelOrder",
        security: [{ cookieAuth: [] }],
        description: [
          "**Vai trò được gọi (phụ thuộc `payment_status` của đơn):**",
          `- Nhánh \`UNPAID\`: ${ROLES_TEXT.cancelUnpaid}`,
          `- Nhánh \`PAID\`: ${ROLES_TEXT.cancelPaid}`,
          "",
          "Hoàn kho FEFO nếu đơn từng xuất tủ, và hoàn tem tích điểm khi hủy đơn `PAID`. Đơn `CANCELLED` hoặc `DELIVERING` → `409 BIZ-007`.",
          "",
          "**Response dùng chung:** `{ id, status, payment_status, restocked_quantity, loyalty_reverted }`.",
        ].join("\n"),
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CancelOrderRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đơn đã chuyển sang `CANCELLED`, hoàn kho/tem nếu có.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CancelOrderResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-007",
          "BIZ-010",
        ],
      },
    },
    "/api/batches": {
      get: {
        tags: ["Mẻ nấu"],
        summary: "Danh sách lịch sử mẻ nấu & lô nhập tủ (SCR-03)",
        operationId: "listBatches",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.batchesRead,
          "**Mặc định khoảng ngày:** `from` = hôm nay − 30 ngày, `to` = hôm nay + 30 ngày (theo `Asia/Ho_Chi_Minh`). `from > to` hoặc vượt 366 ngày → `422 VAL-005`.",
          "",
          "**`sort` hợp lệ:** `expires_at`, `cooked_date`, `batch_code` (mặc định `cooked_date:desc`).",
          "",
          "**`q`:** tìm theo `batch_code` (ILIKE).",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "product_id", in: "query", schema: { type: "integer" } },
          {
            name: "q",
            in: "query",
            schema: { type: "string", maxLength: 100 },
            description: "Tìm theo mã lô `batch_code` (ILIKE).",
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string" },
            description: "`YYYY-MM-DD`. Mặc định hôm nay − 30 ngày.",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string" },
            description: "`YYYY-MM-DD`. Mặc định hôm nay + 30 ngày.",
          },
          {
            name: "sort",
            in: "query",
            schema: { type: "string" },
            description:
              "`expires_at`, `cooked_date`, `batch_code`; hỗ trợ `-col` hoặc `col:desc`. Mặc định `cooked_date:desc`.",
            example: "-cooked_date",
          },
          {
            name: "fields",
            in: "query",
            schema: { type: "string" },
            description: "Danh sách cột trả về, phân tách dấu phẩy (theo danh sách trắng).",
          },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 20, maximum: 100 },
          },
        ],
        responses: {
          "200": {
            description: "Danh sách mẻ nấu + `meta` phân trang.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BatchListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Mẻ nấu"],
        summary: "Ghi nhận mẻ nấu & nhập lô vào tủ lạnh (SCR-03)",
        operationId: "createBatch",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.batchesCreate,
          "Server tự tính `batch_code` (`<BRANCH_CODE>-<YYYYMMDD>-<NN>`), `expires_at` (`cooked_date + shelf_life_days` lúc `23:59:59+07:00`) và `unit_actual_cost_vnd = Math.round(ingredient_cost_vnd / initial_quantity)`.",
          "",
          "**`branch_id`:** `BRANCH_OPS` không được truyền chi nhánh khác chi nhánh của mình → `403 AUTH-002`; bỏ trống thì server lấy chi nhánh duy nhất từ phiên. `ADMIN` bắt buộc truyền `branch_id`.",
          "",
          "**Kiểm tra nghiệp vụ:** chi nhánh không `ACTIVE` → `409 BIZ-003`; sản phẩm không `ACTIVE` → `400 VAL-001`; `cooked_date` ở tương lai → `422 VAL-004`; số lượng/chi phí ≤ 0 hoặc giá vốn thực tế < 1 đồng → `422 VAL-003`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateBatchRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Lô mẻ nấu vừa tạo (gồm `batch_code`, `expires_at`, `unit_actual_cost_vnd`).",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Batch" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-003",
          "BIZ-024",
          "VAL-003",
          "VAL-004",
          "BIZ-026",
        ],
      },
    },
    "/api/batches/recipe-preview": {
      post: {
        tags: ["Mẻ nấu"],
        summary: "Xem trước đề xuất nguyên liệu theo định mức kho (SCR-03, UC-04 v1.7)",
        operationId: "recipePreview",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN (1 chi nhánh) · `ACCOUNTANT` CN (đọc) · còn lại `403 AUTH-002`.",
          "Nhân tỷ lệ `initial_quantity / standard_output_quantity` (`6A`), trả `lines[]` gồm lượng đề xuất, tồn khả dụng (`on_hand`) và `sufficient`; không trừ kho. Hỗ trợ `overrides` để tính lại trạng thái đủ/thiếu theo lượng sửa.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003`, `422 VAL-003` `BIZ-026`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["product_id", "initial_quantity"],
                properties: {
                  branch_id: { type: "integer" },
                  product_id: { type: "integer" },
                  initial_quantity: { type: "integer" },
                  overrides: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        ingredient_id: { type: "integer" },
                        quantity: { type: "number" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Đề xuất nguyên liệu theo tỷ lệ và trạng thái đủ tồn.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RecipePreviewResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-003",
          "VAL-003",
          "BIZ-026",
        ],
      },
    },
    "/api/inventory/batches": {
      get: {
        tags: ["Tồn kho"],
        summary: "Danh sách tồn kho tủ lạnh FEFO theo lô kèm 3 thẻ summary (SCR-04)",
        operationId: "listInventoryBatches",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.inventoryRead,
          "**Mặc định khoảng ngày:** `from` = hôm nay − 30 ngày, `to` = hôm nay + 30 ngày theo ngày lịch `UTC+7` trên cột `expires_at`; `from > to` hoặc vượt 366 ngày → `422 VAL-005`.",
          "",
          "**`status` hợp lệ:** `CON_HAN`, `SAP_HET_HAN`, `DA_QUA_HAN` (phân tách bằng dấu phẩy).",
          "",
          "**`include_empty`:** mặc định `false` (chỉ trả lô `remaining_quantity > 0`); `true` trả cả lô đã bán hết.",
          "",
          "**`summary`:** tính theo `branch_id + product_id + q + from/to` (không lọc theo `status`), loại lô quá hạn khỏi `available_quantity`.",
          "",
          "**Che giá vốn:** `SALE_CSKH` không nhận `ingredient_cost_vnd` và `unit_actual_cost_vnd`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "product_id", in: "query", schema: { type: "integer" } },
          {
            name: "status",
            in: "query",
            schema: { type: "string" },
            description: "`CON_HAN`, `SAP_HET_HAN`, `DA_QUA_HAN` (phân tách dấu phẩy).",
          },
          {
            name: "include_empty",
            in: "query",
            schema: { type: "boolean", default: false },
            description: "`true` để hiện cả lô đã bán hết (`remaining_quantity = 0`).",
          },
          {
            name: "q",
            in: "query",
            schema: { type: "string", maxLength: 100 },
            description: "Tìm theo mã lô `batch_code` (ILIKE).",
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string" },
            description: "`YYYY-MM-DD`. Mặc định hôm nay − 30 ngày, lọc theo `expires_at`.",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string" },
            description: "`YYYY-MM-DD`. Mặc định hôm nay + 30 ngày, lọc theo `expires_at`.",
          },
          {
            name: "sort",
            in: "query",
            schema: { type: "string" },
            description:
              "`expires_at`, `batch_code`; hỗ trợ `-col` hoặc `col:asc|desc`. Mặc định `expires_at:asc` (FEFO).",
            example: "expires_at",
          },
          {
            name: "fields",
            in: "query",
            schema: { type: "string" },
            description: "Danh sách cột trả về, phân tách dấu phẩy (theo danh sách trắng).",
          },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 20, maximum: 100 },
          },
        ],
        responses: {
          "200": {
            description: "Danh sách lô tồn kho FEFO + `meta` phân trang + `summary`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/InventoryListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
    },
    "/api/inventory/losses": {
      get: {
        tags: ["Tồn kho"],
        summary: "Lịch sử hao hụt & xuất không thu tiền theo chi nhánh (SCR-11, UC-07)",
        operationId: "listInventoryLosses",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.lossRead,
          "**Mặc định khoảng ngày:** `from` = hôm nay − 30 ngày, `to` = hôm nay; `from > to` hoặc vượt 366 ngày → `422 VAL-005`.",
          "",
          "**`reason_code` hợp lệ:** `EXPIRED_DISPOSAL`, `CUSTOMER_SAMPLE`, `INTERNAL_CONSUMPTION`, `DAMAGED_STORAGE_TRANSIT`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          {
            name: "reason_code",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "EXPIRED_DISPOSAL",
                "CUSTOMER_SAMPLE",
                "INTERNAL_CONSUMPTION",
                "DAMAGED_STORAGE_TRANSIT",
              ],
            },
          },
          { name: "q", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "from", in: "query", schema: { type: "string", format: "date" } },
          { name: "to", in: "query", schema: { type: "string", format: "date" } },
          {
            name: "sort",
            in: "query",
            schema: { type: "string" },
            description: "`recorded_at`, `quantity`, `total_loss_value_vnd`.",
            example: "recorded_at:desc",
          },
          { name: "fields", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Danh sách hao hụt + `meta` + `summary`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/InventoryLossListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Tồn kho"],
        summary: "Ghi nhận hao hụt / xuất không thu tiền theo lô (SCR-11, UC-07)",
        operationId: "recordInventoryLoss",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.lossWrite,
          "Trừ tồn lô trong 1 giao dịch (`SELECT ... FOR UPDATE`), tính thiệt hại theo `unit_actual_cost_vnd` của lô, không tăng doanh thu, ghi `audit_logs.INVENTORY_LOSS_RECORDED`.",
          "",
          "Lô đã hết (`remaining_quantity = 0`) hoặc số hộp vượt tồn lô → `409 BIZ-014`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateLossRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Bản ghi hao hụt vừa tạo kèm `remaining_quantity_after` và `estimated_loss_value_vnd`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/InventoryLoss" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "VAL-003",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-014",
        ],
      },
    },
    "/api/inventory/losses/{id}/adjustments": {
      post: {
        tags: ["Tồn kho"],
        summary: "Tạo bút toán điều chỉnh mới cho bản ghi hao hụt gốc (SCR-11, UC-07 E5)",
        operationId: "adjustInventoryLoss",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.lossWrite,
          "Không sửa đè bản ghi gốc: tạo dòng mới có `adjustment_of_loss_id` trỏ về bản ghi gốc.",
          "",
          "Chỉ cho phép điều chỉnh bản ghi gốc (`adjustment_of_loss_id IS NULL`); tổng `quantity` của bản ghi gốc + các dòng điều chỉnh phải luôn `>= 0` (sai → `409 BIZ-014`).",
          "",
          "Thiếu `note` → `422 BIZ-010`. Ghi `audit_logs.INVENTORY_LOSS_ADJUSTED`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdjustLossRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Bút toán điều chỉnh vừa tạo.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/InventoryLoss" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "VAL-003",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-010",
          "BIZ-014",
        ],
      },
    },
    "/api/deliveries": {
      get: {
        tags: ["Đơn hàng"],
        summary: "Danh sách đơn giao & thu tiền cho mobile (SCR-08)",
        operationId: "listDeliveries",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `ACCOUNTANT` Được · `BRANCH_OPS` CN (**chỉ đơn `SELF_PICKUP`**) · `SHIPPER` Của mình · `SALE_CSKH` — (`403 AUTH-002`).",
          "**Mặc định khoảng ngày:** `from` = hôm nay − 7 ngày, `to` = hôm nay; vượt 366 ngày → `422 VAL-005`.",
          "",
          "**`status` hợp lệ:** `READY_FOR_DELIVERY`, `DELIVERING`, `COMPLETED`, `DELIVERY_FAILED` (phân tách dấu phẩy; mặc định `READY_FOR_DELIVERY,DELIVERING`).",
          "",
          "**Che PII:** `BRANCH_OPS` đơn lẻ bị che `customer_phone_snapshot` và rút gọn `delivery_address_snapshot`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          {
            name: "status",
            in: "query",
            schema: { type: "string" },
            description:
              "Nhiều giá trị phân tách dấu phẩy: `READY_FOR_DELIVERY`, `DELIVERING`, `COMPLETED`, `DELIVERY_FAILED`.",
          },
          {
            name: "payment_status",
            in: "query",
            schema: { type: "string", enum: ["UNPAID", "PAID"] },
          },
          {
            name: "q",
            in: "query",
            schema: { type: "string", maxLength: 100 },
            description: "Tìm trên `order_code`, `customer_phone_snapshot` (ILIKE).",
          },
          { name: "from", in: "query", schema: { type: "string" } },
          { name: "to", in: "query", schema: { type: "string" } },
          {
            name: "sort",
            in: "query",
            schema: { type: "string" },
            description:
              "`delivery_scheduled_at`, `created_at`; hỗ trợ `-col` hoặc `col:asc|desc`. Mặc định `delivery_scheduled_at:asc`.",
          },
          {
            name: "fields",
            in: "query",
            schema: { type: "string" },
            description: "Danh sách trường trả về, phân tách dấu phẩy (theo danh sách trắng).",
          },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Danh sách thẻ đơn giao + `meta` phân trang.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/DeliveryListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
    },
    "/api/orders/{id}/claim-prep": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Nhận soạn đơn chống trùng (SCR-07)",
        operationId: "claimPrep",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN · còn lại `403 AUTH-002`.",
          "Chỉ nhận đơn `WAITING_PREP`. Cùng người gọi lại khi đang `PREPARING` trả `200` idempotent; người khác gọi → `409 BIZ-006`; trạng thái khác → `409 BIZ-007`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Đơn đã chuyển sang `PREPARING` (hoặc giữ nguyên nếu chính người soạn gọi lại).",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ClaimPrepResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-006",
          "BIZ-007",
        ],
      },
    },
    "/api/orders/{id}/allocate-fefo": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Xuất kho FEFO & chuyển sẵn sàng giao (SCR-07)",
        operationId: "allocateFefo",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN · còn lại `403 AUTH-002`.",
          "Chỉ chạy khi đơn ở `PREPARING`; khóa lô `SELECT … FOR UPDATE` theo FEFO gồm cả hộp tặng combo và hộp tặng tích điểm. Thiếu tồn khả dụng → `409 BIZ-004`; xung đột trừ kho → `409 BIZ-005`.",
          "",
          "**Shipper:** người gọi kiêm `SHIPPER` mà bỏ trống `assigned_shipper_user_id` thì tự phân công cho chính mình. Chi nhánh chưa có Shipper vẫn xuất kho & chuyển `READY_FOR_DELIVERY` với `assigned_shipper_user_id: null` kèm `warning` `BIZ-009`; chỉ trả `409 BIZ-009` khi client truyền `assigned_shipper_user_id` không hợp lệ.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AllocateFefoRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã trừ kho FEFO, ghi `batch_allocations` + `audit_logs.INVENTORY_ALLOCATED`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AllocateFefoResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-004",
          "BIZ-005",
          "BIZ-007",
          "BIZ-009",
        ],
      },
    },
    "/api/orders/{id}/start-delivery": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Shipper bắt đầu giao đơn (SCR-08)",
        operationId: "startDelivery",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `SHIPPER` Của mình · còn lại `403 AUTH-002`.",
          "Chỉ đơn `READY_FOR_DELIVERY` + `INTERNAL_BIKE` có shipper phân công; đơn khác → `409 BIZ-007`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Đơn chuyển sang `DELIVERING`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/StartDeliveryResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-007"],
      },
    },
    "/api/orders/{id}/fail-delivery": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Báo giao hàng thất bại kèm lý do (SCR-08)",
        operationId: "failDelivery",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `SHIPPER` Của mình · còn lại `403 AUTH-002`.",
          "Chỉ từ `DELIVERING`; bắt buộc `reason` (thiếu → `422 BIZ-010`). **Không** tự hoàn kho — `DELIVERY_FAILED` chờ `POST /api/orders/{id}/restock`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/FailDeliveryRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đơn chuyển sang `DELIVERY_FAILED`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/FailDeliveryResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-007",
          "BIZ-010",
        ],
      },
    },
    "/api/orders/{id}/restock": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Nhập hoàn hàng giao thất bại lại tủ FEFO (SCR-07)",
        operationId: "restockOrder",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN · còn lại `403 AUTH-002`.",
          "Chỉ từ `DELIVERY_FAILED`; giữ nguyên trạng thái đơn kèm tổng `restocked_quantity`. Hoàn trùng hoặc lô đã quá hạn (`expires_at <= NOW()`, chuyển xử lý hao hụt ở `UC-07`) → `409 BIZ-007`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RestockRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã cộng hoàn lô, ghi `batch_allocations` + `audit_logs.INVENTORY_RETURNED`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RestockResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-007"],
      },
    },
    "/api/orders/{id}/payments": {
      post: {
        tags: ["Đơn hàng"],
        summary: "Xác nhận thu tiền & hoàn tất đơn hàng (SCR-07, SCR-08)",
        operationId: "collectOrderPayment",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN (chỉ đơn `SELF_PICKUP`) · `SHIPPER` Của mình · `SALE_CSKH` `ACCOUNTANT` — (403).",
          "1 giao dịch: khóa `orders`/`customers` `FOR UPDATE`, ghi `order_payments`, chốt `PAID` & `COMPLETED`, ghi `order_status_histories` và sổ cái tích điểm (`EARN +1` hoặc cặp `EARN +1`/`REDEEM -5` ở đơn thứ 5). Kiểm đã `PAID` → `409 BIZ-008` trước; sau đó `INTERNAL_BIKE` chỉ thu khi `DELIVERING`, `SELF_PICKUP` chỉ thu khi `READY_FOR_DELIVERY`, còn lại → `409 BIZ-007`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CollectPaymentRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã chốt thu tiền, hoàn tất đơn và cập nhật Thẻ tích điểm.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CollectPaymentResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-007",
          "BIZ-008",
          "VAL-003",
        ],
      },
    },
    "/api/reports/pnl": {
      get: {
        tags: ["Báo cáo"],
        summary: "Xem báo cáo lãi lỗ theo chi nhánh Sài Gòn / Bảo Lộc / Tổng hợp (SCR-09)",
        operationId: "getPnlReport",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.pnlRead,
          "Mặc định kỳ `[ngày 01 tháng hiện tại → hôm nay]` theo giờ Việt Nam (UTC+7), tối đa 366 ngày. Doanh thu thực thu lọc `orders.status <> 'CANCELLED'`; giá vốn khớp kỳ doanh thu (chỉ đơn không hủy có `order_payments` trong kỳ, `OUTBOUND` trừ `RETURN_RESTOCK`). Chi phí Bản sau mặc định `0 đ` kèm cảnh báo `E4`.",
          "",
          "**Mã lỗi:** `400 VAL-001` (query/ngày sai định dạng), `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` (`from > to` hoặc > 366 ngày).",
        ),
        parameters: [
          {
            name: "from",
            in: "query",
            required: false,
            schema: { type: "string", format: "date", example: "2026-12-01" },
            description: "Ngày bắt đầu `YYYY-MM-DD` (mặc định ngày 01 tháng hiện tại).",
          },
          {
            name: "to",
            in: "query",
            required: false,
            schema: { type: "string", format: "date", example: "2026-12-19" },
            description: "Ngày kết thúc `YYYY-MM-DD` (mặc định hôm nay theo giờ Việt Nam).",
          },
        ],
        responses: {
          "200": {
            description: "Báo cáo lãi lỗ 3 khối `Sài Gòn`, `Bảo Lộc`, `Tổng hợp` kèm cảnh báo `E4`.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PnlReportResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
    },
    "/api/reports/pnl/exports": {
      get: {
        tags: ["Báo cáo"],
        summary: "Xuất báo cáo lãi lỗ định dạng CSV hoặc PDF (SCR-09)",
        operationId: "exportPnlReport",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.pnlRead,
          "Trả tệp nhị phân kèm `Content-Disposition: attachment` và ghi `audit_logs.REPORT_EXPORTED` (người xuất + thời điểm). `format` là tham số bắt buộc (`csv` hoặc `pdf`).",
          "",
          "**Mã lỗi:** `400 VAL-001` (thiếu/sai `format` hoặc ngày sai định dạng), `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          {
            name: "from",
            in: "query",
            required: false,
            schema: { type: "string", format: "date", example: "2026-12-01" },
          },
          {
            name: "to",
            in: "query",
            required: false,
            schema: { type: "string", format: "date", example: "2026-12-19" },
          },
          {
            name: "format",
            in: "query",
            required: true,
            schema: { type: "string", enum: ["csv", "pdf"] },
            description: "Định dạng tệp xuất (`csv` hoặc `pdf`).",
          },
        ],
        responses: {
          "200": {
            description: "Tệp báo cáo CSV (`text/csv; charset=utf-8`) hoặc PDF (`application/pdf`).",
            content: {
              "text/csv": { schema: { type: "string", format: "binary" } },
              "application/pdf": { schema: { type: "string", format: "binary" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
    },
    "/api/cashbook/summary": {
      get: {
        tags: ["Sổ quỹ"],
        summary: "Xem số dư quỹ và tổng thu chi theo kỳ (SCR-12)",
        operationId: "getCashbookSummary",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.cashbookRead,
          "Trả số dư lũy kế tách `CASH`/`BANK_TRANSFER`, tổng thu/chi trong kỳ và chênh lệch nộp thu hộ gần nhất (mặc định đầu tháng → hôm nay; tối đa 366 ngày).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", required: false, schema: { type: "integer", example: 1 } },
          { name: "from", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-01" } },
          { name: "to", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-21" } },
        ],
        responses: {
          "200": {
            description: "Tóm tắt số dư và tổng thu chi trong kỳ.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CashbookSummary" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
    },
    "/api/cashbook/entries": {
      get: {
        tags: ["Sổ quỹ"],
        summary: "Danh sách dòng tiền thu/chi sổ quỹ (SCR-12)",
        operationId: "listCashbookEntries",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.cashbookRead,
          "Danh sách dòng tiền vào/ra có lọc theo chi nhánh, chiều tiền, kênh thanh toán, nguồn phát sinh và khoảng ngày.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", required: false, schema: { type: "integer", example: 1 } },
          { name: "direction", in: "query", required: false, schema: { type: "string", enum: ["IN", "OUT"] } },
          { name: "payment_channel", in: "query", required: false, schema: { type: "string", enum: ["CASH", "BANK_TRANSFER"] } },
          {
            name: "source_type",
            in: "query",
            required: false,
            schema: {
              type: "string",
              enum: [
                "ORDER_PAYMENT",
                "ORDER_PAYMENT_REVERSAL",
                "BATCH_INGREDIENT",
                "OPERATING_EXPENSE",
                "MARKETING_EXPENSE",
                "COD_REMITTANCE",
                "OPENING_BALANCE",
                "INGREDIENT_RECEIPT",
                "INGREDIENT_RECEIPT_REVERSAL",
                "OPERATING_EXPENSE_REVERSAL",
              ],
            },
          },
          { name: "from", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-01" } },
          { name: "to", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-21" } },
          { name: "sort", in: "query", required: false, schema: { type: "string", example: "-occurred_at" } },
          { name: "fields", in: "query", required: false, schema: { type: "string" } },
          { name: "page", in: "query", required: false, schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Danh sách dòng tiền có phân trang.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CashbookEntryListResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
    },
    "/api/cashbook/opening-balances": {
      post: {
        tags: ["Sổ quỹ"],
        summary: "Nhập số dư đầu kỳ / bù trừ sổ quỹ (SCR-12, Mức 2)",
        operationId: "recordOpeningBalance",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Nhập nhiều lần bút toán `OPENING_BALANCE` (`IN` nạp thêm/đầu kỳ hoặc `OUT` bù trừ/giảm trừ) kèm lý do bắt buộc; chạy tuần tự trong 1 transaction (`branches FOR UPDATE`), chống trùng 10s và ghi `audit_logs.CASHBOOK_OPENING_BALANCE`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-015`, `422 VAL-003` `VAL-004` `BIZ-010`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["branch_id", "payment_channel", "direction", "amount_vnd", "note"],
                properties: {
                  branch_id: { type: "integer", example: 1 },
                  payment_channel: { type: "string", enum: ["CASH", "BANK_TRANSFER"] },
                  direction: { type: "string", enum: ["IN", "OUT"] },
                  amount_vnd: { type: "integer", minimum: 1, example: 500000 },
                  occurred_at: { type: "string", format: "date", nullable: true, example: "2026-12-29" },
                  note: { type: "string", maxLength: 500, example: "Số dư đầu kỳ quỹ tiền mặt Sài Gòn" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã ghi nhận bút toán số dư đầu kỳ / bù trừ.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/OpeningBalanceResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-003",
          "BIZ-015",
          "VAL-003",
          "VAL-004",
          "BIZ-010",
        ],
      },
    },
    "/api/cod-remittances": {
      get: {
        tags: ["Sổ quỹ"],
        summary: "Danh sách phiếu nộp tiền thu hộ (SCR-12)",
        operationId: "listCodRemittances",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.codRead,
          "`SHIPPER` chỉ thấy dòng có `shipper_user_id = req.user.id`; trả kèm `summary.pending_by_channel` để hiển thị chênh lệch trước khi nộp.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", required: false, schema: { type: "integer", example: 1 } },
          { name: "shipper_user_id", in: "query", required: false, schema: { type: "integer", example: 4 } },
          { name: "payment_channel", in: "query", required: false, schema: { type: "string", enum: ["CASH", "BANK_TRANSFER"] } },
          { name: "from", in: "query", required: false, schema: { type: "string", format: "date" } },
          { name: "to", in: "query", required: false, schema: { type: "string", format: "date" } },
          { name: "sort", in: "query", required: false, schema: { type: "string", example: "-remitted_at" } },
          { name: "fields", in: "query", required: false, schema: { type: "string" } },
          { name: "page", in: "query", required: false, schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Danh sách phiếu nộp tiền thu hộ có phân trang.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CodRemittanceListResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Sổ quỹ"],
        summary: "Ghi nhận phiếu nộp tiền thu hộ của Shipper (SCR-12)",
        operationId: "createCodRemittance",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.codWrite,
          "Ghi phiếu nộp tiền thu hộ và `audit_logs.COD_REMITTANCE_RECORDED`. Nếu số tiền nộp lệch tổng đơn đã thu thì bắt buộc nhập `note` (`BIZ-010`).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-003` `BIZ-010`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateCodRemittanceRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Phiếu nộp tiền thu hộ đã ghi nhận.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CodRemittance" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-003", "BIZ-010", "BIZ-015"],
      },
    },
    "/api/operating-expenses": {
      get: {
        tags: ["Chi phí vận hành"],
        summary: "Danh sách phiếu chi vận hành chi nhánh (SCR-13, UC-29)",
        operationId: "listOperatingExpenses",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.operatingExpenseRead,
          "Danh sách phiếu chi có lọc theo chi nhánh, trạng thái, danh mục, khoảng ngày; trả kèm `summary.missing_electricity_or_fuel_in_month` độc lập bộ lọc (`E7`).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", required: false, schema: { type: "integer", example: 1 } },
          { name: "status", in: "query", required: false, schema: { type: "string", enum: ["PENDING_APPROVAL", "APPROVED", "REJECTED"] } },
          { name: "category", in: "query", required: false, schema: { type: "string", enum: ["DELIVERY_FUEL", "FRIDGE_ELECTRICITY", "PACKAGING_SUPPLIES", "OTHER_OPERATING"] } },
          { name: "from", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-01" } },
          { name: "to", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-21" } },
          { name: "sort", in: "query", required: false, schema: { type: "string", example: "-expense_date" } },
          { name: "fields", in: "query", required: false, schema: { type: "string" } },
          { name: "page", in: "query", required: false, schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Danh sách phiếu chi vận hành có phân trang và tổng hợp.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/OperatingExpenseListResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Chi phí vận hành"],
        summary: "Lập phiếu chi vận hành chi nhánh (SCR-13, UC-29)",
        operationId: "createOperatingExpense",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.operatingExpenseCreate,
          "Tạo phiếu chi ở trạng thái `PENDING_APPROVAL` và ghi `audit_logs.OPERATING_EXPENSE_CREATED`; kiểm số dư quỹ theo đúng kênh khi nguồn `BRANCH_FUND` (`409 BIZ-015`).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-015`, `422 VAL-003` `VAL-004`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateOperatingExpenseRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Phiếu chi vận hành vừa tạo.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/OperatingExpense" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "VAL-003", "VAL-004", "AUTH-001", "AUTH-002", "BIZ-015"],
      },
    },
    "/api/operating-expenses/{id}/approve": {
      post: {
        tags: ["Chi phí vận hành"],
        summary: "Duyệt phiếu chi vận hành và trừ quỹ chi nhánh nếu BRANCH_FUND (SCR-13, UC-29)",
        operationId: "approveOperatingExpense",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.operatingExpenseReview,
          "Duyệt phiếu `PENDING_APPROVAL` → `APPROVED`, khóa dòng phiếu & chi nhánh kiểm lại số dư, ghi sổ quỹ `OUT` nếu `BRANCH_FUND` và `audit_logs.OPERATING_EXPENSE_APPROVED` trong cùng transaction.",
          "",
          "**Mã lỗi:** `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Phiếu chi đã duyệt.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/OperatingExpense" } },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002", "APP-002", "BIZ-015"],
      },
    },
    "/api/operating-expenses/{id}/reject": {
      post: {
        tags: ["Chi phí vận hành"],
        summary: "Từ chối phiếu chi vận hành kèm lý do bắt buộc (SCR-13, UC-29)",
        operationId: "rejectOperatingExpense",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.operatingExpenseReview,
          "Từ chối phiếu `PENDING_APPROVAL` → `REJECTED` kèm `reason` bắt buộc (`422 BIZ-010`) và `audit_logs.OPERATING_EXPENSE_REJECTED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015`, `422 BIZ-010`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RejectOperatingExpenseRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Phiếu chi đã bị từ chối.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/OperatingExpense" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-015", "BIZ-010"],
      },
    },
    "/api/operating-expenses/{id}": {
      patch: {
        tags: ["Chi phí vận hành"],
        summary: "Admin sửa phiếu chi vận hành (mọi trạng thái, không giới hạn thời gian) (SCR-13, UC-29)",
        operationId: "updateOperatingExpense",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.operatingExpenseEdit,
          "Sửa phiếu `PENDING_APPROVAL`/`REJECTED`/`APPROVED` (khóa `branch_id`, không đổi `status`/`reviewed_*`/`rejection_reason`); phiếu `APPROVED` giữ dòng `OPERATING_EXPENSE` cũ và ghi bù trừ `OPERATING_EXPENSE_REVERSAL` (`source_id = NULL`), nếu phát sinh `OUT` mới khóa `branches FOR UPDATE` kiểm số dư kênh (`409 BIZ-015`); ghi `audit_logs.OPERATING_EXPENSE_UPDATED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015`, `422 VAL-003` `VAL-004`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateOperatingExpenseRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã cập nhật phiếu chi vận hành.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/OperatingExpenseUpdateResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-015", "VAL-003", "VAL-004"],
      },
      delete: {
        tags: ["Chi phí vận hành"],
        summary: "Admin xóa mềm phiếu chi vận hành (mọi trạng thái, không giới hạn thời gian) (SCR-13, UC-29)",
        operationId: "deleteOperatingExpense",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.operatingExpenseEdit,
          "Khóa dòng phiếu `FOR UPDATE` (`WHERE id = $1 AND deleted_at IS NULL`), đặt `deleted_at = NOW()`; nếu phiếu `APPROVED` dùng `BRANCH_FUND` ghi hoàn quỹ `IN` `OPERATING_EXPENSE_REVERSAL` (`source_id = NULL`, không chặn `BIZ-015`); ghi `audit_logs.OPERATING_EXPENSE_DELETED`. Gọi lần 2 → `404 APP-002`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": {
            description: "Đã xóa mềm phiếu chi vận hành.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/OperatingExpenseDeleteResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
    },
    "/api/marketing-expenses": {
      get: {
        tags: ["Chi phí marketing"],
        summary: "Danh sách chi phí marketing theo chi nhánh (SCR-14, UC-30)",
        operationId: "listMarketingExpenses",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.marketingExpense,
          "Danh sách khoản chi marketing có lọc theo chi nhánh, hạng mục, khoảng ngày; trả kèm `summary.total_amount_vnd` và `summary.by_branch`. Với `ACCOUNTANT` (v1.6 3A + Bẫy 2): chỉ trả phần phân bổ thuộc chi nhánh được gán và `total_amount_vnd` từng dòng là phần của chi nhánh đó — không lộ `total_amount_vnd` gốc của khoản chi đa chi nhánh.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", required: false, schema: { type: "integer", example: 1 } },
          { name: "category", in: "query", required: false, schema: { type: "string", enum: ["ADS", "LABELS", "PACKAGING", "PHOTOGRAPHY", "OTHER_MARKETING"] } },
          { name: "from", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-01" } },
          { name: "to", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-21" } },
          { name: "sort", in: "query", required: false, schema: { type: "string", example: "-expense_date" } },
          { name: "fields", in: "query", required: false, schema: { type: "string" } },
          { name: "page", in: "query", required: false, schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Danh sách chi phí marketing có phân trang và tổng hợp.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/MarketingExpenseListResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Chi phí marketing"],
        summary: "Ghi nhận chi phí marketing và phân bổ theo chi nhánh (SCR-14, UC-30)",
        operationId: "createMarketingExpense",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.marketingExpense,
          "Tạo khoản chi marketing + các dòng phân bổ theo chi nhánh, trừ quỹ `BRANCH_FUND` (`source_id = marketing_expense_allocations.id`) và ghi `audit_logs.MARKETING_EXPENSE_RECORDED` trong cùng transaction.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015`, `422 VAL-003` `VAL-004` `BIZ-016`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateMarketingExpenseRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Khoản chi marketing vừa tạo kèm danh sách phân bổ.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/MarketingExpense" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-015",
          "VAL-003",
          "VAL-004",
          "BIZ-016",
        ],
      },
    },
    "/api/care-reminders": {
      get: {
        tags: ["Chăm sóc khách hàng"],
        summary: "Danh sách nhắc gọi khách hàng mua lại (SCR-15, UC-25)",
        operationId: "listCareReminders",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.careReminder,
          "Danh sách khách cần nhắc mua lại theo 5 mốc số hộp (`<5`: 3d, `=5`: 4d, `6–10`: 5d, `11–19`: 6d, `>=20`: 7d), hỗ trợ lọc nhanh `due_scope` (`today`/`overdue`/`upcoming`/`all`).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          { name: "due_scope", in: "query", required: false, schema: { type: "string", enum: ["today", "overdue", "upcoming", "all"] } },
          { name: "branch_id", in: "query", required: false, schema: { type: "integer", example: 1 } },
          { name: "assigned_sale_user_id", in: "query", required: false, schema: { type: "integer", example: 2 } },
          { name: "status", in: "query", required: false, schema: { type: "string", example: "PENDING" } },
          { name: "q", in: "query", required: false, schema: { type: "string", maxLength: 500 } },
          { name: "from", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-11-21" } },
          { name: "to", in: "query", required: false, schema: { type: "string", format: "date", example: "2026-12-21" } },
          { name: "sort", in: "query", required: false, schema: { type: "string", example: "due_date:asc" } },
          { name: "fields", in: "query", required: false, schema: { type: "string" } },
          { name: "page", in: "query", required: false, schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Danh sách lịch nhắc gọi mua lại có phân trang.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CareReminderListResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
    },
    "/api/care-reminders/{id}": {
      get: {
        tags: ["Chăm sóc khách hàng"],
        summary: "Chi tiết nhắc gọi khách mua lại & lịch sử đơn gần nhất (SCR-15, UC-25)",
        operationId: "getCareReminderDetail",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.careReminder,
          "Chi tiết 1 lịch nhắc mua lại kèm tối đa 5 đơn hoàn tất gần nhất của khách; `SALE_CSKH` không phụ trách khách nhận `403 AUTH-002` + `audit_logs.AUTH_DENIED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Chi tiết lịch nhắc mua lại và lịch sử đơn hoàn tất gần nhất.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CareReminderDetail" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
    },
    "/api/care-reminders/{id}/outcomes": {
      post: {
        tags: ["Chăm sóc khách hàng"],
        summary: "Cập nhật kết quả chăm sóc khách hàng (SCR-15, UC-26)",
        operationId: "recordCareOutcome",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.careReminder,
          "Ghi nhận 1 trong 4 kết quả chăm sóc, đóng nhắc hiện tại (`COMPLETED`), lưu lịch sử và tạo nhắc nối tiếp hoặc chuyển khách sang `Tạm dừng nhắc` trong 1 giao dịch.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-017`, `422 VAL-004`, `422 BIZ-010`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RecordCareOutcomeRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã ghi nhận kết quả chăm sóc.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RecordCareOutcomeResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": [
          "VAL-001",
          "AUTH-001",
          "AUTH-002",
          "APP-002",
          "BIZ-017",
          "VAL-004",
          "BIZ-010",
        ],
      },
    },
    "/api/users": {
      get: {
        tags: ["Quản trị tài khoản"],
        summary: "Xem danh sách tài khoản nhân sự (SCR-18, UC-33)",
        operationId: "listUsers",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Danh sách tài khoản nhân sự phân trang kèm bộ quyền 2 trục và số phiên đang mở.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`.",
        ),
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "INACTIVE"] } },
          { name: "role_code", in: "query", schema: { type: "string" } },
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "sort", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Danh sách tài khoản nhân sự.",
            content: {
              "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/UserSummary" } }, meta: { type: "object" } } } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
      post: {
        tags: ["Quản trị tài khoản"],
        summary: "Tạo tài khoản nhân sự mới (SCR-18, UC-33)",
        operationId: "createUser",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Tạo tài khoản nhân sự mới và gán bộ quyền 2 trục trong 1 giao dịch, ghi `audit_logs.USER_CREATED`.",
          "",
          "**Mã lỗi:** `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-023`, `422 BIZ-021`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/CreateUserRequest" } },
          },
        },
        responses: {
          "201": {
            description: "Tạo tài khoản nhân sự thành công.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "VAL-002", "AUTH-001", "AUTH-002", "BIZ-023", "BIZ-021"],
      },
    },
    "/api/users/roles": {
      get: {
        tags: ["Quản trị tài khoản"],
        summary: "Lấy danh mục chức vụ chuẩn (SCR-18, UC-33)",
        operationId: "listUserRoles",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Trả 5 chức vụ chuẩn và cờ ràng buộc phạm vi chi nhánh.",
          "",
          "**Mã lỗi:** `401 AUTH-001`, `403 AUTH-002`.",
        ),
        responses: {
          "200": {
            description: "Danh mục chức vụ chuẩn.",
            content: {
              "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { type: "object" } } } } },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002"],
      },
    },
    "/api/users/{id}": {
      get: {
        tags: ["Quản trị tài khoản"],
        summary: "Xem chi tiết tài khoản nhân sự (SCR-18, UC-33)",
        operationId: "getUserDetail",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Chi tiết tài khoản và bộ quyền 2 trục.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Chi tiết tài khoản nhân sự.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
      patch: {
        tags: ["Quản trị tài khoản"],
        summary: "Cập nhật thông tin và phân quyền chức vụ (SCR-18, UC-33)",
        operationId: "updateUser",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Cập nhật thông tin và đồng bộ lại `user_branch_roles`, ghi `audit_logs.USER_UPDATED`.",
          "",
          "**Mã lỗi:** `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-022` `BIZ-023`, `422 BIZ-021`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/UpdateUserRequest" } },
          },
        },
        responses: {
          "200": {
            description: "Cập nhật tài khoản thành công.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "VAL-002", "AUTH-001", "AUTH-002", "APP-002", "BIZ-022", "BIZ-023", "BIZ-021"],
      },
    },
    "/api/users/{id}/status": {
      patch: {
        tags: ["Quản trị tài khoản"],
        summary: "Khóa hoặc mở khóa tài khoản nhân sự (SCR-18, UC-33)",
        operationId: "changeUserStatus",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Đổi trạng thái hoạt động; khi khóa tự động thu hồi toàn bộ phiên đang mở, ghi `audit_logs.USER_STATUS_CHANGED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-022`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/UpdateUserStatusRequest" } },
          },
        },
        responses: {
          "200": {
            description: "Đã cập nhật trạng thái tài khoản.",
            content: {
              "application/json": { schema: { type: "object", properties: { user: { type: "object" } } } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-022"],
      },
    },
    "/api/users/{id}/reset-password": {
      post: {
        tags: ["Quản trị tài khoản"],
        summary: "Đặt lại mật khẩu nhân sự (SCR-18, UC-33)",
        operationId: "resetUserPassword",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Cập nhật mật khẩu băm, đặt lại bộ đếm sai mật khẩu và thu hồi toàn bộ phiên cũ của tài khoản.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/ResetPasswordRequest" } },
          },
        },
        responses: {
          "200": {
            description: "Đặt lại mật khẩu thành công.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ResetPasswordResponse" } },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002"],
      },
    },
    "/api/users/{id}/revoke-sessions": {
      post: {
        tags: ["Quản trị tài khoản"],
        summary: "Thu hồi toàn bộ phiên đang mở của nhân sự (SCR-18, UC-33)",
        operationId: "revokeUserSessions",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Thu hồi mọi phiên đang mở của tài khoản và ghi `audit_logs.USER_SESSIONS_REVOKED`.",
          "",
          "**Mã lỗi:** `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Đã thu hồi toàn bộ phiên.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/RevokeSessionsResponse" } },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002", "APP-002"],
      },
    },
    "/api/ingredients": {
      get: {
        tags: ["Kho nguyên liệu"],
        summary: "Danh sách danh mục nguyên liệu (SCR-19, UC-38)",
        operationId: "listIngredients",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN`, `ACCOUNTANT`, `BRANCH_OPS` · `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Đọc danh mục nguyên liệu có lọc `q`, `is_active`, `fields`, phân trang `page`/`limit`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`.",
        ),
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "is_active", in: "query", schema: { type: "string", enum: ["true", "false"] } },
          { name: "fields", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Danh sách nguyên liệu.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/IngredientListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
      post: {
        tags: ["Kho nguyên liệu"],
        summary: "Tạo nguyên liệu mới (SCR-19, UC-38)",
        operationId: "createIngredient",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Tạo danh mục nguyên liệu mới (`code`, `name`, `unit`), ghi `audit_logs.INGREDIENT_CREATED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-025`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateIngredientRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã tạo nguyên liệu.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Ingredient" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "BIZ-025"],
      },
    },
    "/api/ingredients/{id}": {
      patch: {
        tags: ["Kho nguyên liệu"],
        summary: "Cập nhật danh mục nguyên liệu (SCR-19, UC-38)",
        operationId: "updateIngredient",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Cập nhật `name`, `unit`, `is_active` của nguyên liệu và ghi `audit_logs.INGREDIENT_CREATED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-025`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateIngredientRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã cập nhật nguyên liệu.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Ingredient" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-025"],
      },
    },
    "/api/ingredient-receipts": {
      get: {
        tags: ["Kho nguyên liệu"],
        summary: "Danh sách phiếu nhập kho nguyên liệu theo chi nhánh (SCR-19, UC-38)",
        operationId: "listIngredientReceipts",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Mỗi dòng là một lô nhập FIFO, lọc theo `branch_id`, `ingredient_id`, `from`, `to`, `sort`, `fields`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "ingredient_id", in: "query", schema: { type: "integer" } },
          { name: "from", in: "query", schema: { type: "string" } },
          { name: "to", in: "query", schema: { type: "string" } },
          { name: "sort", in: "query", schema: { type: "string" } },
          { name: "fields", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Danh sách phiếu nhập kho.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/IngredientReceiptListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "VAL-005"],
      },
      post: {
        tags: ["Kho nguyên liệu"],
        summary: "Tạo phiếu nhập kho nguyên liệu (SCR-19, UC-38)",
        operationId: "createIngredientReceipt",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Tạo phiếu nhập = lô FIFO; nếu `funding_source = BRANCH_FUND` ghi đúng 1 dòng `cashbook_entries` `OUT` (`INGREDIENT_RECEIPT`), ghi `ingredient_stock_movements` `RECEIPT` và `audit_logs.INGREDIENT_RECEIPT_RECORDED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-025`, `422 VAL-003` `VAL-004`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateIngredientReceiptRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã tạo phiếu nhập kho.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/IngredientReceipt" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-003", "BIZ-025", "VAL-003", "VAL-004"],
      },
    },
    "/api/ingredient-receipts/{id}": {
      patch: {
        tags: ["Kho nguyên liệu"],
        summary: "Sửa phiếu nhập kho nguyên liệu trong 60 phút / sửa Ghi chú sau 60 phút (SCR-19, UC-38)",
        operationId: "updateIngredientReceipt",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Trong 60 phút theo giờ DB (`NOW() - created_at <= 60 phút`) mở toàn bộ trường; quá 60 phút chỉ nhận `{ note }`; lô đã xuất dùng khóa `ingredient_id`, `unit_cost_vnd`, `received_date` và không cho giảm `quantity_received < phần đã xuất`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-015` `BIZ-027` `BIZ-028`, `422 VAL-003` `VAL-004`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateIngredientReceiptRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã cập nhật phiếu nhập kho.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateIngredientReceiptResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-003", "BIZ-015", "BIZ-027", "BIZ-028", "VAL-003", "VAL-004"],
      },
      delete: {
        tags: ["Kho nguyên liệu"],
        summary: "Xóa mềm phiếu nhập kho nguyên liệu trong 60 phút (SCR-19, UC-38)",
        operationId: "deleteIngredientReceipt",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Chỉ trong 60 phút đầu (`NOW() - created_at <= 60 phút`) và lô chưa phát sinh xuất dùng/kiểm kê; xóa mềm giữ dòng cũ (`deleted_at = NOW()`, `remaining_quantity = 0`), ghi bù trừ kho (`RECEIPT_DELETED`) và hoàn quỹ `IN` (`INGREDIENT_RECEIPT_REVERSAL`, `source_id = NULL`) nếu phiếu `BRANCH_FUND`.",
          "",
          "**Mã lỗi:** `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-027` `BIZ-028`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": {
            description: "Đã xóa mềm phiếu nhập kho.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/DeleteIngredientReceiptResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002", "APP-002", "BIZ-003", "BIZ-027", "BIZ-028"],
      },
    },
    "/api/ingredient-stock": {
      get: {
        tags: ["Kho nguyên liệu"],
        summary: "Xem tồn kho nguyên liệu và lô nhập FIFO (SCR-19, UC-38)",
        operationId: "getIngredientStock",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Tồn tổng theo `(chi nhánh, nguyên liệu)` và danh sách lô còn hàng sắp FIFO; không quản lý hạn dùng nguyên liệu.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "ingredient_id", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Tồn kho nguyên liệu.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/IngredientStockListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
    },
    "/api/ingredient-stock/adjustments": {
      post: {
        tags: ["Kho nguyên liệu"],
        summary: "Kiểm kê điều chỉnh tồn nguyên liệu (SCR-19, UC-38)",
        operationId: "adjustIngredientStock",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Điều chỉnh tồn có lý do bắt buộc: giảm trừ FIFO lô cũ nhất, tăng tạo lô điều chỉnh; ghi `audit_logs.INGREDIENT_STOCK_ADJUSTED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-027`, `422 VAL-003` `BIZ-010`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdjustIngredientStockRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã ghi nhận kiểm kê điều chỉnh.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AdjustIngredientStockResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-027", "VAL-003", "BIZ-010"],
      },
    },
    "/api/recipes": {
      get: {
        tags: ["Định mức công thức"],
        summary: "Danh sách định mức công thức theo chi nhánh (SCR-20, UC-39)",
        operationId: "listRecipes",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN (1 chi nhánh) · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Mỗi định mức gồm `branch_id`, `product_id`, `name`, `standard_output_quantity`, `is_active`, `items: [{ ingredient_id, ingredient_name, unit, quantity_per_batch }]`; lọc `branch_id`, `product_id`, `is_active`, phân trang `page`/`limit`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`.",
        ),
        parameters: [
          { name: "branch_id", in: "query", schema: { type: "integer" } },
          { name: "product_id", in: "query", schema: { type: "integer" } },
          { name: "is_active", in: "query", schema: { type: "string", enum: ["true", "false"] } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Danh sách định mức công thức.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RecipeListResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      },
      post: {
        tags: ["Định mức công thức"],
        summary: "Tạo định mức công thức mới (SCR-20, UC-39)",
        operationId: "createRecipe",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Tạo định mức active cho `(branch_id, product_id)` với `standard_output_quantity` (mặc định 63) và các dòng nguyên liệu; ghi `audit_logs.RECIPE_CREATED`. Chặn trùng định mức active hoặc trùng nguyên liệu trong cùng định mức (`BIZ-025`/`BIZ-026`).",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-025`, `422 VAL-003` `BIZ-026`.",
        ),
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateRecipeRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Đã tạo định mức công thức.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Recipe" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-025", "VAL-003", "BIZ-026"],
      },
    },
    "/api/recipes/{id}": {
      get: {
        tags: ["Định mức công thức"],
        summary: "Xem chi tiết một định mức công thức (SCR-20, UC-39)",
        operationId: "getRecipeById",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          "`ADMIN` Được · `BRANCH_OPS` CN (1 chi nhánh) · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` `SHIPPER` `403 AUTH-002`.",
          "Trả về `{ recipe, items }` của định mức thuộc phạm vi chi nhánh được phép.",
          "",
          "**Mã lỗi:** `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Chi tiết định mức công thức.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RecipeDetailResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
        },
        "x-error-codes": ["AUTH-001", "AUTH-002", "APP-002"],
      },
      patch: {
        tags: ["Định mức công thức"],
        summary: "Cập nhật định mức công thức (sửa trực tiếp — 5A, SCR-20, UC-39)",
        operationId: "updateRecipe",
        security: [{ cookieAuth: [] }],
        description: describeWithRoles(
          ROLES_TEXT.adminOnly,
          "Sửa trực tiếp `name`, `standard_output_quantity`, `items`, `is_active`; mẻ cũ giữ snapshot `production_batch_ingredients`, mẻ mới dùng định mức mới (`5A`); ghi `audit_logs.RECIPE_UPDATED`.",
          "",
          "**Mã lỗi:** `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-025`, `422 VAL-003` `BIZ-026`.",
        ),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateRecipeRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Đã cập nhật định mức công thức.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Recipe" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error400" },
          "401": { $ref: "#/components/responses/Error401" },
          "403": { $ref: "#/components/responses/Error403" },
          "404": { $ref: "#/components/responses/Error404" },
          "409": { $ref: "#/components/responses/Error409" },
          "422": { $ref: "#/components/responses/Error422" },
        },
        "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-025", "VAL-003", "BIZ-026"],
      },
    },
  },
};

export default openApiDocument;
