/**
 * tests/e2e/e2e-harness.js — Dựng và dọn môi trường E2E độc lập (Postgres tạm + API + Web).
 *
 * Dùng cổng riêng (DB 55433, API 3101, Web 3100) để không đụng môi trường dev hay staging.
 */

import { execFileSync, spawn } from "node:child_process";
import path from "node:path";

const ROOT_DIR = process.cwd();
const CONTAINER_NAME = "ncg-pg16-e2e";
const DB_URL = "postgres://ncg_e2e:ncg_e2e@127.0.0.1:55433/ncg_e2e";
const API_PORT = "3101";
const WEB_PORT = "3100";
export const E2E_BASE_URL = `http://127.0.0.1:${WEB_PORT}`;

async function waitForHttpOk(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server chưa sẵn sàng, tiếp tục chờ theo chu kỳ ngắn.
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Hết thời gian chờ server sẵn sàng tại ${url}`);
}

function waitForPostgresReady(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      execFileSync(
        "docker",
        ["exec", CONTAINER_NAME, "pg_isready", "-h", "127.0.0.1", "-p", "5432", "-U", "ncg_e2e", "-d", "ncg_e2e"],
        { stdio: "ignore" },
      );
      return;
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
    }
  }
  throw new Error("PostgreSQL tạm E2E không sẵn sàng kịp thời.");
}

function removeTempContainer() {
  try {
    execFileSync("docker", ["rm", "-f", CONTAINER_NAME], { stdio: "ignore" });
  } catch {
    // Bỏ qua nếu container không tồn tại.
  }
}

export async function startE2eEnvironment() {
  removeTempContainer();

  execFileSync(
    "docker",
    [
      "run",
      "-d",
      "--name",
      CONTAINER_NAME,
      "-p",
      "127.0.0.1:55433:5432",
      "-e",
      "POSTGRES_USER=ncg_e2e",
      "-e",
      "POSTGRES_PASSWORD=ncg_e2e",
      "-e",
      "POSTGRES_DB=ncg_e2e",
      "postgres:16-alpine",
    ],
    { stdio: "ignore" },
  );

  waitForPostgresReady();

  const seedEnv = { ...process.env, DATABASE_URL: DB_URL };
  execFileSync("node", [path.join(ROOT_DIR, "src/api/db/migrate.js"), "up"], {
    env: seedEnv,
    stdio: "inherit",
  });
  execFileSync("node", [path.join(ROOT_DIR, "seed/001_auth_seed.js")], {
    env: seedEnv,
    stdio: "inherit",
  });
  execFileSync("node", [path.join(ROOT_DIR, "seed/002_orders_seed.js")], {
    env: seedEnv,
    stdio: "inherit",
  });
  execFileSync("node", [path.join(ROOT_DIR, "seed/003_full_mvp_seed.js")], {
    env: seedEnv,
    stdio: "inherit",
  });

  const apiProc = spawn("node", [path.join(ROOT_DIR, "src/api/index.js")], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      APP_ENV: "development",
      NODE_ENV: "development",
      PORT: API_PORT,
      DATABASE_URL: DB_URL,
      JWT_SECRET: "test-key-e2e-".padEnd(36, "0"),
      LOG_LEVEL: "error",
    },
    stdio: "ignore",
  });

  await waitForHttpOk(`http://127.0.0.1:${API_PORT}/api/health`);

  const webProc = spawn(
    "npm",
    ["--workspace", "src/web", "run", "dev", "--", "-p", WEB_PORT, "-H", "127.0.0.1"],
    {
      cwd: ROOT_DIR,
      env: {
        ...process.env,
        API_URL: `http://127.0.0.1:${API_PORT}`,
        NEXT_PUBLIC_API_URL: "/api",
      },
      stdio: "ignore",
    },
  );

  await waitForHttpOk(`${E2E_BASE_URL}/login`);

  return {
    baseUrl: E2E_BASE_URL,
    async stop() {
      for (const proc of [webProc, apiProc]) {
        if (proc && !proc.killed) {
          proc.kill("SIGTERM");
        }
      }
      removeTempContainer();
    },
  };
}
