import { DELIVERY_METHODS, PRICING_PACKAGES } from "./landing-data";
import {
  getDeliveryMethodLabel,
  getPackageDisplayLabel,
  normalizeVietnamPhone,
} from "./landing-zalo";

export type LandingDeliveryMethodId = (typeof DELIVERY_METHODS)[number]["id"];

export interface NormalizedLandingOrder {
  packageId: string;
  deliveryMethod: LandingDeliveryMethodId;
  name: string;
  phone: string;
  address: string;
}

export interface ValidationDetail {
  field: string;
  issue: string;
}

export type ValidationResult =
  | { kind: "valid"; data: NormalizedLandingOrder }
  | { kind: "honeypot" }
  | { kind: "invalid"; code: "VAL-001" | "VAL-002"; message: string; details: ValidationDetail[] };

export interface TelegramConfig {
  token: string;
  chatId: string;
}

export interface TelegramSendResult {
  ok: boolean;
  status?: 502 | 504;
}

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface SendTelegramInput {
  token: string;
  chatId: string;
  text: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}

function asRecord(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return raw as Record<string, unknown>;
}

function invalidResult(
  code: "VAL-001" | "VAL-002",
  message: string,
  field: string,
  issue: string,
): ValidationResult {
  return { kind: "invalid", code, message, details: [{ field, issue }] };
}

export function validateLandingOrderPayload(raw: unknown): ValidationResult {
  const rec = asRecord(raw);
  if (!rec) {
    return invalidResult("VAL-001", "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.", "body", "KHONG_HOP_LE");
  }
  if (typeof rec.website === "string" && rec.website.trim().length > 0) {
    return { kind: "honeypot" };
  }
  const packageId = typeof rec.package_id === "string" ? rec.package_id.trim() : "";
  if (!packageId || !PRICING_PACKAGES.some((p) => p.id === packageId)) {
    return invalidResult("VAL-001", "Gói sản phẩm không hợp lệ.", "package_id", "KHONG_HOP_LE");
  }
  const deliveryMethod = typeof rec.delivery_method === "string" ? rec.delivery_method.trim() : "";
  if (!DELIVERY_METHODS.some((m) => m.id === deliveryMethod)) {
    return invalidResult("VAL-001", "Hình thức nhận hàng không hợp lệ.", "delivery_method", "KHONG_HOP_LE");
  }
  const name = typeof rec.name === "string" ? rec.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    return invalidResult("VAL-001", "Vui lòng nhập tên của bạn (từ 2 đến 80 ký tự).", "name", "DO_DAI_KHONG_HOP_LE");
  }
  const phone = normalizeVietnamPhone(typeof rec.phone === "string" ? rec.phone : "");
  if (!/^0\d{9}$/.test(phone)) {
    return invalidResult(
      "VAL-002",
      "Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ).",
      "phone",
      "SAI_DINH_DANG",
    );
  }
  const rawAddress = typeof rec.address === "string" ? rec.address.trim() : "";
  let address = "";
  if (deliveryMethod === "delivery") {
    if (rawAddress.length < 5 || rawAddress.length > 250) {
      return invalidResult(
        "VAL-001",
        "Vui lòng nhập địa chỉ giao hàng (từ 5 đến 250 ký tự).",
        "address",
        "DO_DAI_KHONG_HOP_LE",
      );
    }
    address = rawAddress;
  }
  return {
    kind: "valid",
    data: {
      packageId,
      deliveryMethod: deliveryMethod as LandingDeliveryMethodId,
      name,
      phone,
      address,
    },
  };
}

export function readTelegramConfig(
  env: Record<string, string | undefined> = process.env,
): TelegramConfig | null {
  const token = String(env.TELEGRAM_BOT_TOKEN ?? "").trim();
  const chatId = String(env.TELEGRAM_CHAT_ID ?? "").trim();
  if (!token) return null;
  if (!/^-[1-9]\d*$/.test(chatId)) return null;
  return { token, chatId };
}

export function formatVietnamTimestamp(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("hour")}:${pick("minute")} ${pick("day")}/${pick("month")}/${pick("year")}`;
}

export function formatTelegramOrderText(
  order: NormalizedLandingOrder,
  now: Date = new Date(),
): string {
  const lines = [
    "ĐƠN ĐẶT HÀNG MỚI — LANDING PAGE (PUB-01)",
    `Thời gian: ${formatVietnamTimestamp(now)} (giờ VN)`,
    `Gói chọn: ${getPackageDisplayLabel(order.packageId)}`,
    `Hình thức nhận: ${getDeliveryMethodLabel(order.deliveryMethod)}`,
    `Khách hàng: ${order.name}`,
    `Số điện thoại/Zalo: ${order.phone}`,
  ];
  if (order.deliveryMethod === "delivery") {
    lines.push(`Địa chỉ giao: ${order.address}`);
  }
  lines.push(
    "Lưu ý: Nhập tay ngay sang SCR-05 / UC-09 để làm một nguồn sự thật duy nhất (tránh soạn trùng và giữ đúng tồn kho FEFO).",
  );
  return lines.join("\n");
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name?: unknown }).name === "AbortError"
  );
}

export async function sendTelegramPlainText(input: SendTelegramInput): Promise<TelegramSendResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? 9000);
  try {
    const res = await fetchImpl(`https://api.telegram.org/bot${input.token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: input.chatId,
        text: input.text,
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, status: 502 };
    const data = (await res.json().catch(() => null)) as { ok?: unknown } | null;
    if (data?.ok !== true) return { ok: false, status: 502 };
    return { ok: true };
  } catch (err) {
    return { ok: false, status: isAbortError(err) ? 504 : 502 };
  } finally {
    clearTimeout(timer);
  }
}
