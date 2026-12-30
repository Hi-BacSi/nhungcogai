/**
 * loi.js — Nguồn duy nhất khai báo & dịch mã lỗi của hệ thống.
 *
 * Ranh giới trách nhiệm:
 *  - `service` ném `AppError(code)` — KHÔNG biết gì về HTTP.
 *  - Tệp này (tầng xử lý lỗi chung) là nơi DUY NHẤT dịch mã lỗi nghiệp vụ
 *    thành mã trạng thái HTTP + khuôn phẳng `{ code, message, details }`.
 *
 * Thêm vào đó: ghi log có cấu trúc (`logger`) và gửi lỗi >= 500 cho Sentry.
 *
 * Nguồn sự thật: docs/bang-ma-loi.md — 45 mã (AUTH 6 · VAL 6 · BIZ 28 ·
 * APP 4 · DB 1). Không tự chế mã mới trong code; thêm mã phải sửa tài liệu trước.
 */

import { logger, stripQueryString } from "./config/logger.js";
import { captureApiException } from "./config/sentry.js";

/**
 * Bảng mã lỗi: code -> { httpStatus, message }.
 * `message` chép NGUYÊN VĂN cột "Thông báo hiện cho người dùng".
 */
export const ERROR_CATALOG = Object.freeze({
  // --- Phần 1 · Mã lỗi nền tảng ---
  "AUTH-001": {
    httpStatus: 401,
    message: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại để tiếp tục.",
  },
  "AUTH-002": {
    httpStatus: 403,
    message: "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
  },
  "APP-000": {
    httpStatus: 500,
    message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
  },
  "APP-001": {
    // Lỗi phía trình duyệt (không có phản hồi HTTP) — khai báo để frontend dùng chung,
    // backend không bao giờ trả mã này.
    httpStatus: null,
    message:
      "Mất kết nối mạng. Dữ liệu bạn vừa nhập vẫn được giữ lại, vui lòng thử lại.",
  },
  "APP-002": {
    httpStatus: 404,
    message:
      "Không tìm thấy dữ liệu yêu cầu, vui lòng tải lại trang hoặc kiểm tra lại đường dẫn.",
  },
  "APP-003": {
    httpStatus: 429,
    message: "Bạn đang thao tác quá nhanh, vui lòng chờ một lát rồi thử lại.",
  },
  "DB-001": {
    httpStatus: 500,
    message: "Hệ thống đang bận, vui lòng thử lại sau vài giây.",
  },

  // --- Phần 2 · Đăng nhập & tài khoản (UC-01) ---
  "AUTH-003": {
    httpStatus: 401,
    message: "Tài khoản hoặc mật khẩu không đúng.",
  },
  "AUTH-004": {
    httpStatus: 429,
    message:
      "Bạn đã nhập sai quá nhiều lần. Tài khoản tạm khóa 15 phút, vui lòng thử lại sau mốc thời gian hiển thị.",
  },
  "AUTH-005": {
    httpStatus: 403,
    message:
      "Tài khoản đã bị khóa. Vui lòng liên hệ Chủ shop (Admin) để mở lại.",
  },
  "AUTH-006": {
    httpStatus: 403,
    message: "Tài khoản chưa được phân quyền. Vui lòng liên hệ Chủ shop (Admin).",
  },

  // --- Phần 2 · Dữ liệu nhập liệu (VAL) ---
  "VAL-001": {
    httpStatus: 400,
    message:
      "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
  },
  "VAL-002": {
    httpStatus: 400,
    message: "Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ).",
  },
  "VAL-003": {
    httpStatus: 422,
    message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
  },
  "VAL-004": {
    httpStatus: 422,
    message:
      "Ngày đã chọn không hợp lệ, vui lòng chọn lại mốc thời gian phù hợp.",
  },
  "VAL-005": {
    httpStatus: 422,
    message:
      "Khoảng thời gian không hợp lệ: ngày bắt đầu không được sau ngày kết thúc và tối đa 366 ngày.",
  },
  "VAL-006": {
    httpStatus: 400,
    message:
      "Vui lòng nhập ít nhất 3 ký tự (số điện thoại hoặc tên khách) để tra cứu.",
  },

  // --- Phần 2 · Nghiệp vụ sản phẩm · tồn kho · đơn hàng · thu tiền (BIZ) ---
  "BIZ-001": {
    httpStatus: 409,
    message:
      "Tên sản phẩm hoặc cấu hình combo đã tồn tại, vui lòng chọn tên khác.",
  },
  "BIZ-002": {
    httpStatus: 409,
    message:
      "Sản phẩm đang được dùng trong đơn hàng, chỉ có thể chuyển sang trạng thái Ngưng bán.",
  },
  "BIZ-003": {
    httpStatus: 409,
    message:
      "Chi nhánh này chưa mở hoạt động nên chưa thể tạo mẻ nấu hoặc đơn hàng.",
  },
  "BIZ-004": {
    httpStatus: 409,
    message:
      "Tồn kho khả dụng của chi nhánh không đủ (đã trừ hàng quá hạn và tính đủ hộp tặng). Vui lòng hẹn giao ngày sau.",
  },
  "BIZ-005": {
    httpStatus: 409,
    message:
      "Tồn kho lô vừa thay đổi bởi thao tác khác, vui lòng tải lại và kiểm tra lại số tồn.",
  },
  "BIZ-006": {
    httpStatus: 409,
    message: "Đơn hàng này đã có người khác nhận soạn, không thể nhận trùng.",
  },
  "BIZ-007": {
    httpStatus: 409,
    message: "Đơn hàng đã ở trạng thái khóa, không thể sửa đổi trực tiếp.",
  },
  "BIZ-008": {
    httpStatus: 409,
    message: "Đơn hàng này đã được thu tiền trước đó.",
  },
  "BIZ-009": {
    httpStatus: 409,
    message: "Chi nhánh hiện chưa có nhân sự Giao hàng cho đơn giao tận nơi.",
  },
  "BIZ-010": {
    httpStatus: 422,
    message: "Vui lòng nhập lý do để lưu vào nhật ký đối chiếu.",
  },
  "BIZ-011": {
    httpStatus: 409,
    message:
      "Số điện thoại này đã có đơn đang chờ soạn trong hôm nay tại chi nhánh. Vui lòng kiểm tra hoặc gộp vào đơn hiện có.",
  },
  "BIZ-012": {
    httpStatus: 409,
    message:
      "Khách chưa đến lượt đổi (chưa đủ 4/5 lần tích) hoặc đã có đơn đang mở gắn ưu đãi tích điểm.",
  },
  "BIZ-013": {
    httpStatus: 422,
    message:
      "Đơn chưa đủ 5 hũ Sữa chua nếp cẩm trả tiền hoặc chỉ được đổi tối đa 1 lần trên mỗi đơn.",
  },
  "BIZ-014": {
    httpStatus: 409,
    message:
      "Lô hàng đã hết hoặc không đủ số hộp còn lại để xuất hao hụt. Vui lòng kiểm tra số hộp tối đa của lô.",
  },
  "BIZ-015": {
    httpStatus: 409,
    message:
      "Số dư quỹ chi nhánh không đủ cho khoản chi/bù trừ này hoặc giao dịch đã được xử lý trước đó. Vui lòng kiểm tra lại số dư hoặc giao dịch.",
  },
  "BIZ-016": {
    httpStatus: 422,
    message:
      "Tổng số tiền phân bổ cho các chi nhánh phải bằng tổng khoản chi marketing.",
  },
  "BIZ-017": {
    httpStatus: 409,
    message:
      "Nhắc việc đã đóng hoặc khách đang tạm dừng nhắc, không thể cập nhật kết quả hay tạo nhắc mới.",
  },
  "BIZ-018": {
    httpStatus: 409,
    message:
      "Số điện thoại này đã thuộc về một hồ sơ khách hàng khác, hồ sơ khách đã được ẩn danh nên không thể chỉnh sửa, hoặc tên nhãn khách hàng đã tồn tại trong danh mục.",
  },
  "BIZ-019": {
    httpStatus: 422,
    message:
      "Dữ liệu nhập khách hàng không hợp lệ, vượt quá 500 dòng hoặc không có dòng hợp lệ nào để lưu. Vui lòng kiểm tra lại tệp và thử lại.",
  },
  "BIZ-020": {
    httpStatus: 409,
    message:
      "Khách hàng này đã được chốt số dư thẻ tích điểm ban đầu nên không thể tự cộng điểm từ đơn lịch sử. Vui lòng tắt tùy chọn cộng điểm tích lũy.",
  },
  "BIZ-021": {
    httpStatus: 422,
    message:
      "Cấu hình chức vụ chưa hợp lệ: cần chọn ít nhất 1 chức vụ và Vận hành chi nhánh phải thuộc đúng 1 chi nhánh.",
  },
  "BIZ-022": {
    httpStatus: 409,
    message:
      "Phải còn ít nhất 1 Chủ shop (Admin) đang hoạt động trong hệ thống.",
  },
  "BIZ-023": {
    httpStatus: 409,
    message:
      "Tên đăng nhập hoặc số điện thoại nhân sự đã tồn tại, vui lòng dùng thông tin khác.",
  },
  "BIZ-024": {
    httpStatus: 409,
    message:
      "Tồn kho nguyên liệu không đủ để nấu mẻ này. Vui lòng nhập kho bổ sung trước.",
  },
  "BIZ-025": {
    httpStatus: 409,
    message:
      "Mã hoặc tên nguyên liệu/phiếu nhập/định mức đã tồn tại, vui lòng kiểm tra lại.",
  },
  "BIZ-026": {
    httpStatus: 422,
    message:
      "Chưa có định mức hợp lệ cho chi nhánh và sản phẩm này, vui lòng khai báo định mức trước hoặc chọn nhập tay.",
  },
  "BIZ-027": {
    httpStatus: 409,
    message:
      "Lô nguyên liệu không đủ tồn để điều chỉnh/xuất hoặc đã phát sinh xuất dùng nên không thể xóa/giảm dưới phần đã xuất hay đổi nguyên liệu, đơn giá, ngày nhập. Vui lòng kiểm tra lại số lượng thực tế.",
  },
  "BIZ-028": {
    httpStatus: 409,
    message:
      "Phiếu nhập kho đã quá 60 phút, không thể xóa hoặc sửa số liệu; bạn chỉ có thể sửa Ghi chú.",
  },
});

/** Kiểm tra mã lỗi có trong bảng chuẩn hay không. */
export function isKnownErrorCode(code) {
  return Object.prototype.hasOwnProperty.call(ERROR_CATALOG, code);
}

/**
 * Lỗi nghiệp vụ — ném từ tầng `service`.
 * Chỉ mang `code` (theo bảng mã chuẩn) + `details`; KHÔNG mang HTTP status,
 * KHÔNG đọc header/response, để service hoàn toàn không biết về HTTP.
 */
export class AppError extends Error {
  /**
   * @param {string} code mã lỗi chuẩn, ví dụ "BIZ-004"
   * @param {Array<{field?: string, issue?: string}>} [details] chi tiết theo trường
   * @param {object} [meta] thông tin nội bộ để ghi log (không trả cho client)
   */
  constructor(code, details = [], meta = {}) {
    if (!isKnownErrorCode(code)) {
      throw new Error(`Mã lỗi không có trong docs/bang-ma-loi.md: ${code}`);
    }
    super(`AppError ${code}`);
    this.name = "AppError";
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
    this.meta = meta;
    this.isAppError = true;
  }
}

/**
 * Chuyển `ZodError` (lỗi định dạng DTO) thành `AppError("VAL-001", details[])`.
 * `details[]` luôn có `field` để giao diện gắn lỗi ngay dưới ô nhập tương ứng.
 * @param {import("zod").ZodError} zodError
 * @returns {AppError}
 */
export function fromZodError(zodError) {
  const details = (zodError?.issues ?? []).map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "body",
    issue: String(issue.code ?? "INVALID").toUpperCase(),
  }));
  return new AppError("VAL-001", details);
}

/** Lỗi phát sinh khi body JSON hỏng (express.json ném ra). */
function isJsonParseError(err) {
  return (
    err instanceof SyntaxError &&
    err.status === 400 &&
    Object.prototype.hasOwnProperty.call(err, "body")
  );
}

/**
 * Dịch bất kỳ lỗi nào thành `{ httpStatus, body: { code, message, details } }`.
 * Đây là điểm DUY NHẤT quyết định mã HTTP của lỗi nghiệp vụ.
 * Không bao giờ để lọt stack trace / câu SQL / tên bảng ra phản hồi.
 * @param {unknown} err
 */
export function translateError(err) {
  // 1. Lỗi nghiệp vụ do service ném.
  if (err?.isAppError && isKnownErrorCode(err.code)) {
    const entry = ERROR_CATALOG[err.code];
    return {
      httpStatus: entry.httpStatus ?? 500,
      body: { code: err.code, message: entry.message, details: err.details ?? [] },
    };
  }

  // 2. Lỗi định dạng DTO (zod) -> 400 VAL-001 kèm details[].field
  if (err?.name === "ZodError" && Array.isArray(err.issues)) {
    const translated = fromZodError(err);
    return translateError(translated);
  }

  // 3. Body JSON hỏng -> lỗi hình thức 400 VAL-001
  if (isJsonParseError(err)) {
    const entry = ERROR_CATALOG["VAL-001"];
    return {
      httpStatus: entry.httpStatus,
      body: {
        code: "VAL-001",
        message: entry.message,
        details: [{ field: "body", issue: "JSON_KHONG_HOP_LE" }],
      },
    };
  }

  // 4. Lỗi kết nối CSDL (pg) -> DB-001
  if (err?.code === "ECONNREFUSED" || err?.code === "ETIMEDOUT" || err?.code === "57P01") {
    const entry = ERROR_CATALOG["DB-001"];
    return {
      httpStatus: entry.httpStatus,
      body: { code: "DB-001", message: entry.message, details: [] },
    };
  }

  // 5. Còn lại: APP-000 — tuyệt đối không lộ chi tiết kỹ thuật.
  const fallback = ERROR_CATALOG["APP-000"];
  return {
    httpStatus: fallback.httpStatus,
    body: { code: "APP-000", message: fallback.message, details: [] },
  };
}

/** Middleware: mọi route không khớp -> 404 APP-002. */
export function notFoundHandler(req, res, next) {
  next(new AppError("APP-002"));
}

/**
 * Middleware xử lý lỗi tập trung (đặt CUỐI chuỗi middleware Express).
 * Ghi log chi tiết kỹ thuật ở server, chỉ trả khuôn phẳng cho client.
 */
export function errorHandler(err, req, res, _next) {
  const { httpStatus, body } = translateError(err);
  const traceId = req?.traceId;

  // Chi tiết kỹ thuật chỉ đi vào log hệ thống, không ra phản hồi.
  const logPayload = {
    traceId,
    code: body.code,
    httpStatus,
    method: req?.method,
    path: stripQueryString(req?.originalUrl),
  };
  if (httpStatus >= 500) {
    logger.error({ ...logPayload, stack: err?.stack, meta: err?.meta }, "Lỗi máy chủ");
    captureApiException(err, logPayload);
  } else {
    logger.warn(logPayload, "Yêu cầu bị từ chối");
  }

  if (traceId && !res.headersSent) {
    res.setHeader("X-Trace-Id", traceId);
  }
  res.status(httpStatus).json(body);
}
