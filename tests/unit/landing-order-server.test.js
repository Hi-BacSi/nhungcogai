import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "../../src/web/app/api/public/landing-orders/route.ts";
import {
  buildOrderFingerprint,
  isDuplicateOrder,
  markOrderSent,
  resetLandingOrderRateLimit,
} from "../../src/web/lib/landing-order-rate-limit.ts";
import {
  formatTelegramOrderText,
  readTelegramConfig,
  validateLandingOrderPayload,
} from "../../src/web/lib/landing-order-server.ts";

const ORIGINAL_ENV = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
};

function makeRequest(
  payload,
  { ip = "10.0.0.1", realIp, forwardedFor, rawBody, contentType = "application/json" } = {},
) {
  const headers = { "Content-Type": contentType };
  if (realIp !== undefined) headers["x-real-ip"] = realIp;
  else if (forwardedFor !== undefined) headers["x-forwarded-for"] = forwardedFor;
  else headers["x-forwarded-for"] = ip;
  return new Request("http://localhost:3000/api/public/landing-orders", {
    method: "POST",
    headers,
    body: rawBody !== undefined ? rawBody : JSON.stringify(payload),
  });
}

function validPayload(overrides = {}) {
  return {
    package_id: "combo-10",
    delivery_method: "delivery",
    name: "Minh Anh",
    phone: "0911682786",
    address: "209 Đường số 8, P.11, Gò Vấp",
    ...overrides,
  };
}

describe("Route Handler Landing Page PUB-01 — POST /api/public/landing-orders", () => {
  beforeEach(() => {
    resetLandingOrderRateLimit();
    process.env.TELEGRAM_BOT_TOKEN = "test-bot-token-123";
    process.env.TELEGRAM_CHAT_ID = "-1001234567890";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetLandingOrderRateLimit();
    if (ORIGINAL_ENV.TELEGRAM_BOT_TOKEN === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = ORIGINAL_ENV.TELEGRAM_BOT_TOKEN;
    if (ORIGINAL_ENV.TELEGRAM_CHAT_ID === undefined) delete process.env.TELEGRAM_CHAT_ID;
    else process.env.TELEGRAM_CHAT_ID = ORIGINAL_ENV.TELEGRAM_CHAT_ID;
  });

  it("gửi thành công 200 cho giao lạnh — plain text không parse_mode, giờ VN, tự tra giá gói và nhắc nhập tay SCR-05/UC-09", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const res = await POST(
      makeRequest(
        validPayload({
          package_id: "combo-20",
          name: " Minh Anh ",
          phone: "+84 911 682 786",
          address: "209 Đường số 8, P.11, Gò Vấp",
        }),
        { ip: "10.1.0.1" },
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sent).toBe(true);
    expect(body.message).toContain("Đã gửi đơn đến bộ phận tiếp nhận");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.telegram.org/bottest-bot-token-123/sendMessage");
    const sent = JSON.parse(init.body);
    expect(sent.chat_id).toBe("-1001234567890");
    expect(sent.parse_mode).toBeUndefined();
    expect(sent.disable_web_page_preview).toBe(true);
    expect(sent.text).toContain("Thời gian:");
    expect(sent.text).toContain("giờ VN");
    expect(sent.text).toContain("Combo 20 hũ");
    expect(sent.text).toContain("Thành 23 hũ tươi mới");
    expect(sent.text).toContain("180.000 đ");
    expect(sent.text).toContain("Giao lạnh tận nơi");
    expect(sent.text).toContain("Khách hàng: Minh Anh");
    expect(sent.text).toContain("Số điện thoại/Zalo: 0911682786");
    expect(sent.text).toContain("Địa chỉ giao: 209 Đường số 8, P.11, Gò Vấp");
    expect(sent.text).toContain("SCR-05 / UC-09");
    expect(sent.text).toContain("FEFO");
  });

  it("gửi thành công 200 cho nhận tại quầy SG và Bảo Lộc — bỏ qua địa chỉ và không có dòng địa chỉ", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const resSg = await POST(
      makeRequest(validPayload({ delivery_method: "pickup-sg", address: "" }), { ip: "10.1.0.2" }),
    );
    expect(resSg.status).toBe(200);
    const sentSg = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sentSg.text).toContain("Nhận tại quầy Gò Vấp");
    expect(sentSg.text).toContain("0911682786");
    expect(sentSg.text).not.toContain("Địa chỉ giao:");

    const resBl = await POST(
      makeRequest(
        validPayload({
          package_id: "single",
          delivery_method: "pickup-bl",
          name: "Lan",
          phone: "0912682786",
          address: "",
        }),
        { ip: "10.1.0.3" },
      ),
    );
    expect(resBl.status).toBe(200);
    const sentBl = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(sentBl.text).toContain("Nhận tại quầy Bảo Lộc");
    expect(sentBl.text).toContain("Hũ lẻ");
    expect(sentBl.text).toContain("9.000 đ");
    expect(sentBl.text).not.toContain("Địa chỉ giao:");
  });

  it("trả 400 VAL-001/VAL-002 cho dữ liệu sai và không gọi API Telegram", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const cases = [
      { payload: validPayload({ package_id: "fake-pkg" }), code: "VAL-001" },
      { payload: validPayload({ delivery_method: "pickup_sg" }), code: "VAL-001" },
      { payload: validPayload({ name: "M" }), code: "VAL-001" },
      { payload: validPayload({ name: "A".repeat(81) }), code: "VAL-001" },
      { payload: validPayload({ phone: "123" }), code: "VAL-002" },
      { payload: validPayload({ address: "ngắn" }), code: "VAL-001" },
    ];
    for (let i = 0; i < cases.length; i += 1) {
      const res = await POST(makeRequest(cases[i].payload, { ip: `10.2.0.${i + 1}` }));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.code).toBe(cases[i].code);
      expect(body.details.length).toBeGreaterThan(0);
    }

    const bigRes = await POST(
      makeRequest(null, {
        ip: "10.2.0.50",
        rawBody: JSON.stringify(validPayload({ address: "A".repeat(9000) })),
      }),
    );
    expect(bigRes.status).toBe(400);
    expect((await bigRes.json()).code).toBe("VAL-001");

    const badJsonRes = await POST(makeRequest(null, { ip: "10.2.0.51", rawBody: "{bad-json" }));
    expect(badJsonRes.status).toBe(400);
    expect((await badJsonRes.json()).code).toBe("VAL-001");

    const badContentTypeRes = await POST(
      makeRequest(validPayload(), { ip: "10.2.0.52", contentType: "text/plain" }),
    );
    expect(badContentTypeRes.status).toBe(400);
    expect((await badContentTypeRes.json()).code).toBe("VAL-001");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("trường honeypot website có nội dung trả 200 giả và không gọi API Telegram", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const res = await POST(makeRequest(validPayload({ website: "https://spam.example" }), { ip: "10.3.0.1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sent).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate-limit theo IP (5 lượt/10 phút) trả 429 APP-003 kèm Retry-After", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));

    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        makeRequest(validPayload({ phone: `09110000${String(i).padStart(2, "0")}` }), { ip: "10.4.0.1" }),
      );
      expect(res.status).toBe(200);
    }
    const blocked = await POST(
      makeRequest(validPayload({ phone: "0911000099" }), { ip: "10.4.0.1" }),
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    const body = await blocked.json();
    expect(body.code).toBe("APP-003");
    expect(body.message).toContain("Zalo");
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("rate-limit trần toàn nhóm (15 tin/phút) trả 429 APP-003 kèm Retry-After dù khác IP", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));

    for (let i = 0; i < 15; i += 1) {
      const res = await POST(
        makeRequest(validPayload({ phone: `09120000${String(i).padStart(2, "0")}` }), {
          ip: `10.5.0.${i + 1}`,
        }),
      );
      expect(res.status).toBe(200);
    }
    const blocked = await POST(
      makeRequest(validPayload({ phone: "0912000099" }), { ip: "10.5.0.99" }),
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    expect((await blocked.json()).code).toBe("APP-003");
    expect(fetchMock).toHaveBeenCalledTimes(15);
  });

  it("chống gửi trùng nội dung trong 15 giây chỉ ghi nhận sau khi Telegram thành công", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: false }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const payload = validPayload({ phone: "0913333000" });
    const first = await POST(makeRequest(payload, { ip: "10.6.0.1" }));
    expect(first.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const dup = await POST(makeRequest(payload, { ip: "10.6.0.2" }));
    expect(dup.status).toBe(200);
    const dupBody = await dup.json();
    expect(dupBody.duplicate).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Lần gửi lỗi không bị khóa trùng — khách bấm thử lại ngay vẫn phải gọi Telegram thực sự
    const retryPayload = validPayload({ phone: "0913333001" });
    const failed = await POST(makeRequest(retryPayload, { ip: "10.6.0.3" }));
    expect(failed.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const retry = await POST(makeRequest(retryPayload, { ip: "10.6.0.4" }));
    expect(retry.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("hàm chống trùng tự hết hạn sau 15 giây", () => {
    const fp = buildOrderFingerprint({
      phone: "0911682786",
      packageId: "combo-10",
      deliveryMethod: "delivery",
      address: "  209   Đường số 8  ",
    });
    expect(isDuplicateOrder(fp, 1000)).toBe(false);
    markOrderSent(fp, 1000);
    expect(isDuplicateOrder(fp, 1000 + 15000)).toBe(true);
    expect(isDuplicateOrder(fp, 1000 + 15001)).toBe(false);
  });

  it("thiếu hoặc sai định dạng biến môi trường Telegram trả 503 APP-000, không gọi fetch, không lộ cấu hình", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const badConfigs = [
      { token: "", chatId: "-1001234567890" },
      { token: "test-bot-token-123", chatId: "" },
      { token: "test-bot-token-123", chatId: "0" },
      { token: "test-bot-token-123", chatId: "123456" },
      { token: "test-bot-token-123", chatId: "abc-chat" },
      { token: "test-bot-token-123", chatId: "-0" },
    ];
    for (let i = 0; i < badConfigs.length; i += 1) {
      process.env.TELEGRAM_BOT_TOKEN = badConfigs[i].token;
      process.env.TELEGRAM_CHAT_ID = badConfigs[i].chatId;
      const res = await POST(
        makeRequest(validPayload({ phone: `09144400${String(i).padStart(2, "0")}` }), {
          ip: `10.7.0.${i + 1}`,
        }),
      );
      expect(res.status).toBe(503);
      const body = await res.json();
      expect(body.code).toBe("APP-000");
      expect(body.message).toContain("Zalo");
      expect(JSON.stringify(body)).not.toContain("test-bot-token-123");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate-limit ưu tiên x-real-ip và lấy phần tử cuối x-forwarded-for để chống spoof IP", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));

    // Spoof phần tử đầu x-forwarded-for nhưng IP thật (cuối chuỗi) cố định -> lượt 6 vẫn bị 429
    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        makeRequest(validPayload({ phone: `09160000${String(i).padStart(2, "0")}` }), {
          forwardedFor: `198.51.100.${i + 1}, 10.9.0.1`,
        }),
      );
      expect(res.status).toBe(200);
    }
    const blockedXff = await POST(
      makeRequest(validPayload({ phone: "0916000099" }), {
        forwardedFor: "203.0.113.99, 10.9.0.1",
      }),
    );
    expect(blockedXff.status).toBe(429);
    expect((await blockedXff.json()).code).toBe("APP-003");
    expect(fetchMock).toHaveBeenCalledTimes(5);

    // Có x-real-ip thì ưu tiên x-real-ip thay vì x-forwarded-for giả
    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        makeRequest(validPayload({ phone: `09170000${String(i).padStart(2, "0")}` }), {
          realIp: "10.10.0.1",
          forwardedFor: `198.51.100.${i + 50}`,
        }),
      );
      expect(res.status).toBe(200);
    }
    const blockedReal = await POST(
      makeRequest(validPayload({ phone: "0917000099" }), {
        realIp: "10.10.0.1",
        forwardedFor: "198.51.100.99",
      }),
    );
    expect(blockedReal.status).toBe(429);
    expect((await blockedReal.json()).code).toBe("APP-003");
    expect(fetchMock).toHaveBeenCalledTimes(10);
  });

  it("Telegram trả HTTP 200 nhưng body ok:false trả 502 không lộ mô tả lỗi và không khóa trùng", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, description: "secret-err-chat-not-found" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const payload = validPayload({ phone: "0918888001" });
    const failed = await POST(makeRequest(payload, { ip: "10.11.0.1" }));
    expect(failed.status).toBe(502);
    const failedBody = await failed.json();
    expect(failedBody.code).toBe("APP-000");
    expect(JSON.stringify(failedBody)).not.toContain("secret-err-chat-not-found");

    const retry = await POST(makeRequest(payload, { ip: "10.11.0.2" }));
    expect(retry.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("Telegram trả 401/500 hoặc timeout trả 502/503 APP-000 tiếng Việt, không lộ token/chat_id/body lỗi gốc", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("Unauthorized bot test-bot-token-123 chat -1001234567890", { status: 401 }),
      )
      .mockRejectedValueOnce(new DOMException("The operation was aborted", "AbortError"));

    const res401 = await POST(makeRequest(validPayload({ phone: "0915555001" }), { ip: "10.8.0.1" }));
    expect(res401.status).toBe(502);
    const body401 = await res401.json();
    expect(body401.code).toBe("APP-000");
    expect(body401.message).toContain("Zalo");
    const raw401 = JSON.stringify(body401);
    expect(raw401).not.toContain("test-bot-token-123");
    expect(raw401).not.toContain("-1001234567890");
    expect(raw401).not.toContain("Unauthorized");

    const resTimeout = await POST(
      makeRequest(validPayload({ phone: "0915555002" }), { ip: "10.8.0.2" }),
    );
    expect(resTimeout.status).toBe(503);
    const bodyTimeout = await resTimeout.json();
    expect(bodyTimeout.code).toBe("APP-000");
    expect(bodyTimeout.message).toContain("0911 682 786");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("Helper thuần PUB-01 — validate, cấu hình và định dạng tin nhắn", () => {
  it("readTelegramConfig chấp nhận chat_id số âm hợp lệ và từ chối giá trị rỗng/không âm", () => {
    expect(readTelegramConfig({ TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: " -1001234 " })).toEqual({
      token: "tok",
      chatId: "-1001234",
    });
    expect(readTelegramConfig({ TELEGRAM_BOT_TOKEN: "", TELEGRAM_CHAT_ID: "-1001234" })).toBeNull();
    expect(readTelegramConfig({ TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "12345" })).toBeNull();
    expect(readTelegramConfig({ TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "0" })).toBeNull();
  });

  it("validateLandingOrderPayload chuẩn hóa SĐT +84 và bỏ địa chỉ khi nhận tại quầy", () => {
    const result = validateLandingOrderPayload({
      package_id: "combo-5",
      delivery_method: "pickup-sg",
      name: "Lan",
      phone: "+84 912-682-786",
      address: "",
    });
    expect(result.kind).toBe("valid");
    if (result.kind === "valid") {
      expect(result.data.phone).toBe("0912682786");
      expect(result.data.address).toBe("");
    }
  });

  it("formatTelegramOrderText định dạng đúng múi giờ Asia/Ho_Chi_Minh", () => {
    const text = formatTelegramOrderText(
      {
        packageId: "combo-10",
        deliveryMethod: "pickup-bl",
        name: "Minh",
        phone: "0911682786",
        address: "",
      },
      new Date("2026-12-29T03:39:00Z"),
    );
    expect(text).toContain("10:39 29/12/2026 (giờ VN)");
    expect(text).toContain("Nhận tại quầy Bảo Lộc");
  });
});
