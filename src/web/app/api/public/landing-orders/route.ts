import {
  buildOrderFingerprint,
  checkAndRecordRateLimit,
  isDuplicateOrder,
  markOrderSent,
} from "../../../../lib/landing-order-rate-limit";
import {
  formatTelegramOrderText,
  readTelegramConfig,
  sendTelegramPlainText,
  validateLandingOrderPayload,
  type NormalizedLandingOrder,
} from "../../../../lib/landing-order-server";

const MAX_BODY_BYTES = 8192;
const MAX_IP_LENGTH = 64;

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  extraHeaders?: Record<string, string>,
): Response {
  return Response.json(body, { status, headers: extraHeaders });
}

function jsonError(
  status: number,
  code: string,
  message: string,
  details: unknown[] = [],
  extraHeaders?: Record<string, string>,
): Response {
  return jsonResponse(status, { code, message, details }, extraHeaders);
}

function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, MAX_IP_LENGTH);
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    const last = parts.at(-1);
    if (last) return last.slice(0, MAX_IP_LENGTH);
  }
  return "unknown";
}

async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      response: jsonError(400, "VAL-001", "Dữ liệu gửi lên phải ở định dạng JSON.", [
        { field: "content-type", issue: "SAI_DINH_DANG" },
      ]),
    };
  }
  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: jsonError(400, "VAL-001", "Nội dung đơn hàng vượt quá giới hạn cho phép.", [
        { field: "body", issue: "QUA_LON" },
      ]),
    };
  }
  try {
    return { ok: true, value: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: jsonError(400, "VAL-001", "Dữ liệu JSON không hợp lệ.", [
        { field: "body", issue: "JSON_LOI" },
      ]),
    };
  }
}

async function dispatchLandingOrder(
  request: Request,
  order: NormalizedLandingOrder,
): Promise<Response> {
  const fingerprint = buildOrderFingerprint({
    phone: order.phone,
    packageId: order.packageId,
    deliveryMethod: order.deliveryMethod,
    address: order.address,
  });
  if (isDuplicateOrder(fingerprint)) {
    return jsonResponse(200, {
      sent: true,
      duplicate: true,
      message: "Đơn hàng của bạn đã được tiếp nhận ngay trước đó. Nhân sự sẽ gọi xác nhận trong ít phút!",
    });
  }

  const config = readTelegramConfig();
  if (!config) {
    return jsonError(
      503,
      "APP-000",
      "Hệ thống thông báo tự động đang tạm bảo trì. Vui lòng sao chép tin nhắn bên dưới gửi Zalo hoặc gọi 0911 682 786.",
    );
  }

  const limit = checkAndRecordRateLimit(getClientIp(request));
  if (!limit.allowed) {
    return jsonError(
      429,
      "APP-003",
      "Bạn gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng đợi ít phút hoặc nhắn trực tiếp Zalo / gọi 0911 682 786.",
      [],
      { "Retry-After": String(limit.retryAfterSec) },
    );
  }

  const text = formatTelegramOrderText(order);
  const sent = await sendTelegramPlainText({ token: config.token, chatId: config.chatId, text });
  if (!sent.ok) {
    return jsonError(
      sent.status === 504 ? 503 : 502,
      "APP-000",
      "Không gửi được thông báo tự động lúc này. Vui lòng sao chép đơn bên dưới gửi Zalo hoặc gọi 0911 682 786.",
    );
  }
  markOrderSent(fingerprint);
  return jsonResponse(200, {
    sent: true,
    message: "Đã gửi đơn đến bộ phận tiếp nhận! Nhân sự sẽ gọi xác nhận trong ít phút.",
  });
}

export async function POST(request: Request): Promise<Response> {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateLandingOrderPayload(parsed.value);
  if (validated.kind === "honeypot") {
    return jsonResponse(200, {
      sent: true,
      message: "Đã nhận đơn hàng! Nhân sự sẽ liên hệ xác nhận trong ít phút.",
    });
  }
  if (validated.kind === "invalid") {
    return jsonError(400, validated.code, validated.message, validated.details);
  }

  return dispatchLandingOrder(request, validated.data);
}
