import { z } from "zod";

/**
 * env.js — Kiểm tra biến môi trường lúc khởi động (fail-fast).
 *
 * Nguyên tắc:
 *  - Thiếu/sai biến bắt buộc (`DATABASE_URL`, `JWT_SECRET`) thì DỪNG NGAY với mã thoát 1.
 *  - Chỉ in TÊN biến và lý do; TUYỆT ĐỐI không in giá trị (tránh rò rỉ bí mật vào log).
 *  - Ở `staging`/`production`, `JWT_SECRET` phải >= 32 ký tự và không được là chuỗi mẫu.
 *
 * Hàm `validateEnv` là hàm thuần (không gọi process.exit) để kiểm thử được.
 */

const APP_ENVS = ["development", "staging", "production"];
const NODE_ENVS = ["development", "test", "production"];
const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];
const STRICT_ENVS = new Set(["staging", "production"]);
const JWT_SECRET_MIN_LENGTH = 32;
const PLACEHOLDER_PATTERNS = [/change-me/i, /changeme/i];

const envSchema = z
  .object({
    APP_ENV: z.enum(APP_ENVS).default("development"),
    NODE_ENV: z.enum(NODE_ENVS).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    LOG_LEVEL: z.enum(LOG_LEVELS).default("info"),

    DATABASE_URL: z
      .string()
      .trim()
      .min(1, "không được để trống")
      .refine(
        (value) => /^postgres(ql)?:\/\//.test(value),
        "phải bắt đầu bằng postgres:// hoặc postgresql://",
      ),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(10),

    JWT_SECRET: z.string().min(1, "không được để trống"),
    JWT_EXPIRES_IN: z.string().trim().min(1).default("15m"),
    JWT_REFRESH_EXPIRES_IN: z.string().trim().min(1).default("7d"),

    SENTRY_DSN: z.string().trim().default(""),
    SENTRY_ENVIRONMENT: z.string().trim().optional(),
    SENTRY_RELEASE: z.string().trim().default(""),
    STAGING_DEBUG_TOKEN: z.string().default(""),
  })
  .superRefine((value, ctx) => {
    if (!STRICT_ENVS.has(value.APP_ENV)) return;

    if (value.JWT_SECRET.length < JWT_SECRET_MIN_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_SECRET"],
        message: `ở ${value.APP_ENV} phải có ít nhất ${JWT_SECRET_MIN_LENGTH} ký tự`,
      });
    }

    if (PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value.JWT_SECRET))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_SECRET"],
        message: `ở ${value.APP_ENV} không được dùng giá trị mẫu (change-me)`,
      });
    }
  });

/** Gom `PG_POOL_MAX` (tên cũ) về `DATABASE_POOL_MAX` để không gãy tương thích. */
function withLegacyAliases(rawEnv) {
  const raw = { ...rawEnv };
  if (raw.DATABASE_POOL_MAX === undefined || raw.DATABASE_POOL_MAX === "") {
    raw.DATABASE_POOL_MAX = raw.PG_POOL_MAX;
  }
  return raw;
}

/**
 * Kiểm tra bộ biến môi trường.
 * @param {Record<string, string | undefined>} [rawEnv]
 * @returns {{ ok: true, env: Record<string, unknown> } | { ok: false, errors: Array<{ name: string, reason: string }> }}
 */
export function validateEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(withLegacyAliases(rawEnv));

  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => ({
      name: issue.path.length > 0 ? String(issue.path[0]) : "(cấu hình)",
      reason: issue.message,
    }));
    return { ok: false, errors };
  }

  const env = Object.freeze({
    ...parsed.data,
    SENTRY_ENVIRONMENT: parsed.data.SENTRY_ENVIRONMENT || parsed.data.APP_ENV,
  });
  return { ok: true, env };
}

/**
 * Kiểm tra rồi thoát hẳn nếu cấu hình sai — gọi ở đầu tiến trình API.
 * Chỉ in TÊN biến bị thiếu/sai, không in giá trị.
 * @param {Record<string, string | undefined>} [rawEnv]
 * @param {(code: number) => void} [exit] cho phép tiêm hàm thoát khi kiểm thử
 */
export function loadEnvOrExit(rawEnv = process.env, exit = process.exit) {
  const result = validateEnv(rawEnv);

  if (!result.ok) {
    const lines = result.errors.map((error) => `  - ${error.name}: ${error.reason}`);
    process.stderr.write(
      [
        "[api] Cấu hình biến môi trường chưa hợp lệ — dừng khởi động để tránh chạy sai.",
        ...lines,
        "Xem .env.example để biết tên biến cần khai báo.",
        "",
      ].join("\n"),
    );
    exit(1);
    return null;
  }

  return result.env;
}

export default validateEnv;
