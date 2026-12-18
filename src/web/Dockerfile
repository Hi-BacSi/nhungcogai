# syntax=docker/dockerfile:1

# ============================================================
# Dockerfile sản xuất — Next.js 15 Web (Những Cô Gái)
#
# Nguyên tắc: multi-stage, node:22-alpine (hỗ trợ linux/arm64),
# chạy bằng user non-root `appuser`, KHÔNG chứa bí mật.
# ============================================================

# ---------- Stage 1: deps — chỉ cài thư viện runtime ----------
FROM node:22-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json ./
COPY src/web/package.json ./src/web/package.json

RUN npm ci --workspace src/web --omit=dev && npm cache clean --force

# ---------- Stage 2: builder — cài đủ devDeps và build Next.js ----------
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY src/web/package.json ./src/web/package.json

RUN npm ci --workspace src/web

COPY src/web ./src/web

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_API_URL=/api \
    API_URL=http://api:3001

RUN npm --workspace src/web run build

# ---------- Stage 3: runner — tầng chạy gọn, không root ----------
FROM node:22-alpine AS runner

ENV NODE_ENV=production \
    TZ=Asia/Ho_Chi_Minh \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=deps --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --chown=appuser:appgroup package.json ./
COPY --chown=appuser:appgroup src/web/package.json ./src/web/package.json
COPY --chown=appuser:appgroup src/web/next.config.mjs ./src/web/next.config.mjs
COPY --from=builder --chown=appuser:appgroup /app/src/web/public ./src/web/public
COPY --from=builder --chown=appuser:appgroup /app/src/web/.next ./src/web/.next

USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["./node_modules/.bin/next", "start", "src/web", "-p", "3000", "-H", "0.0.0.0"]
