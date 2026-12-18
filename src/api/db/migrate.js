/**
 * db/migrate.js — Runner migration PostgreSQL gọn nhẹ (hỗ trợ UP / DOWN).
 *
 * Nguyên tắc:
 *  - Chỉ đọc `DATABASE_URL` từ biến môi trường tiến trình, tuyệt đối không đọc tệp `.env`.
 *  - Lưu trạng thái các phiên bản đã chạy trong bảng `schema_migrations`.
 *  - Mỗi tệp migration đi theo cặp `<version>_<ten>.up.sql` và `<version>_<ten>.down.sql`.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { getPool, closePool } from "./pool.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_MIGRATIONS_DIR = path.join(CURRENT_DIR, "migrations");

/** Đọc và ghép cặp các tệp `.up.sql` / `.down.sql` theo thứ tự phiên bản tăng dần. */
export async function loadMigrationPairs(migrationsDir = DEFAULT_MIGRATIONS_DIR) {
  const entries = await fs.readdir(migrationsDir);
  const pairs = new Map();

  for (const file of entries) {
    const match = /^([0-9]+_[a-z0-9_]+)\.(up|down)\.sql$/i.exec(file);
    if (!match) continue;
    const [, version, direction] = match;
    const entry = pairs.get(version) ?? { version, upFile: null, downFile: null };
    if (direction === "up") entry.upFile = path.join(migrationsDir, file);
    if (direction === "down") entry.downFile = path.join(migrationsDir, file);
    pairs.set(version, entry);
  }

  const sorted = [...pairs.values()].sort((a, b) => a.version.localeCompare(b.version));
  for (const item of sorted) {
    if (!item.upFile || !item.downFile) {
      throw new Error(`Migration ${item.version} thiếu tệp .up.sql hoặc .down.sql`);
    }
  }
  return sorted;
}

/** Bảo đảm bảng theo dõi phiên bản migration tồn tại. */
async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT NOW()
    );
  `);
}

/**
 * Chạy migration theo hướng `up` hoặc `down`.
 * @param {{ pool: import("pg").Pool, direction?: "up" | "down", steps?: number, migrationsDir?: string }} options
 * @returns {Promise<{ applied: string[], reverted: string[] }>}
 */
export async function runMigrations({
  pool,
  direction = "up",
  steps = Infinity,
  migrationsDir = DEFAULT_MIGRATIONS_DIR,
}) {
  if (!pool) {
    throw new Error("Thiếu kết nối PostgreSQL (DATABASE_URL chưa được cấu hình).");
  }
  if (direction !== "up" && direction !== "down") {
    throw new Error(`Hướng migration không hợp lệ: ${direction}`);
  }

  const pairs = await loadMigrationPairs(migrationsDir);
  const client = await pool.connect();
  const applied = [];
  const reverted = [];

  try {
    await ensureMigrationsTable(client);
    const { rows } = await client.query("SELECT version FROM schema_migrations ORDER BY version ASC");
    const appliedSet = new Set(rows.map((r) => r.version));

    if (direction === "up") {
      const pending = pairs.filter((pair) => !appliedSet.has(pair.version));
      for (const pair of pending.slice(0, steps)) {
        const sql = await fs.readFile(pair.upFile, "utf8");
        await client.query("BEGIN");
        try {
          await client.query(sql);
          await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [pair.version]);
          await client.query("COMMIT");
          applied.push(pair.version);
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      }
    } else {
      const toRevert = [...pairs].reverse().filter((pair) => appliedSet.has(pair.version));
      const limit = Number.isFinite(steps) ? steps : 1;
      for (const pair of toRevert.slice(0, limit)) {
        const sql = await fs.readFile(pair.downFile, "utf8");
        await client.query("BEGIN");
        try {
          await client.query(sql);
          await client.query("DELETE FROM schema_migrations WHERE version = $1", [pair.version]);
          await client.query("COMMIT");
          reverted.push(pair.version);
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      }
    }
  } finally {
    client.release();
  }

  return { applied, reverted };
}

/** Chạy dạng CLI: `node src/api/db/migrate.js up` hoặc `down [số_bước]`. */
async function main() {
  const direction = process.argv[2] ?? "up";
  const rawSteps = process.argv[3];
  const steps = rawSteps ? Number(rawSteps) : direction === "down" ? 1 : Infinity;

  const pool = getPool();
  if (!pool) {
    console.error("[migrate] Thiếu biến môi trường DATABASE_URL.");
    process.exitCode = 1;
    return;
  }

  try {
    const result = await runMigrations({ pool, direction, steps });
    console.log(
      `[migrate:${direction}] applied=${JSON.stringify(result.applied)} reverted=${JSON.stringify(result.reverted)}`,
    );
  } finally {
    await closePool();
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error("[migrate] Lỗi chạy migration:", err.message);
    process.exit(1);
  });
}
