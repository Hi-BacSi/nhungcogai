/**
 * Template OpenAPI snippet — Bổ sung vào `src/api/docs/openapi.js`
 * Đảm bảo `responses` khớp 100% với `x-error-codes` và `docs/api.md`.
 */
export const domainOpenApiPaths = {
  "/api/<domain>": {
    get: {
      tags: ["<Domain>"],
      summary: "Danh sách <domain>",
      "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      parameters: [
        { name: "branch_id", in: "query", schema: { type: "integer", minimum: 1 } },
        { name: "q", in: "query", schema: { type: "string", maxLength: 100 } },
        { name: "page", in: "query", schema: { type: "integer", default: 1 } },
        { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
      ],
      responses: {
        200: { description: "Thành công (`{ data, meta }`)" },
        400: { $ref: "#/components/responses/BadRequest" },
        401: { $ref: "#/components/responses/Unauthorized" },
        403: { $ref: "#/components/responses/Forbidden" },
      },
    },
    post: {
      tags: ["<Domain>"],
      summary: "Tạo mới <domain>",
      "x-error-codes": ["VAL-001", "AUTH-001", "AUTH-002"],
      responses: {
        201: { description: "Đã tạo" },
        400: { $ref: "#/components/responses/BadRequest" },
        401: { $ref: "#/components/responses/Unauthorized" },
        403: { $ref: "#/components/responses/Forbidden" },
      },
    },
  },
};
