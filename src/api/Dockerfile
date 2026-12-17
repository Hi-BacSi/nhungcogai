# syntax=docker/dockerfile:1

# ============================================================
# Dockerfile sản xuất — API Express 4.21 (Những Cô Gái)
#
# Nguyên tắc: multi-stage, tầng chạy gọn (alpine), chạy bằng user riêng,
# KHÔNG chép bí mật vào image, tận dụng build cache.
# Kiến trúc: mọi image phải hỗ trợ linux/arm64 (VPS Oracle Cloud ARM64) —
# node:22-alpine có sẵn cả amd64 và arm64 nên không cần khai báo --platform.
#
# Thứ tự dòng: ít đổi lên trên (FROM, manifest, npm ci) → hay đổi xuống dưới (mã nguồn).
# Khi sửa một dòng trong src/api/, Docker chỉ chạy lại từ dòng COPY src/api trở xuống.
# ============================================================

# ---------- Stage 1: deps — chỉ cài thư viện sản xuất ----------
FROM node:22-alpine AS deps

WORKDIR /app

# Chép manifest TRƯỚC mã nguồn: chỉ khi package*.json đổi thì npm ci mới chạy lại.
COPY package.json package-lock.json ./
COPY src/api/package.json ./src/api/package.json

# --omit=dev: không mang eslint/vitest/playwright vào image sản xuất.
RUN npm ci --workspace src/api --omit=dev && npm cache clean --force

# ---------- Stage 2: runner — tầng chạy gọn, không root ----------
FROM node:22-alpine AS runner

# Thời gian Việt Nam để log/mốc thời gian dễ đối chiếu (không ảnh hưởng business logic).
ENV NODE_ENV=production \
    TZ=Asia/Ho_Chi_Minh

WORKDIR /app

# User riêng: nếu tiến trình bị chiếm quyền thì không có quyền root trong container.
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Thư viện đã cài ở stage deps (workspace hoisting → nằm ở /app/node_modules).
COPY --from=deps --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --chown=appuser:appgroup package.json ./
COPY --chown=appuser:appgroup src/api/package.json ./src/api/package.json

# Mã nguồn đặt CUỐI CÙNG vì thay đổi thường xuyên nhất.
COPY --chown=appuser:appgroup src/api ./src/api

USER appuser

EXPOSE 3001

# KHÔNG dùng curl/wget: image alpine không cài sẵn — dùng fetch của Node 22.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Bí mật KHÔNG có trong image: nạp lúc chạy bằng --env-file / docker compose.
CMD ["node", "src/api/index.js"]
