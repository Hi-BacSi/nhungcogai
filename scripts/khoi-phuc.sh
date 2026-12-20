#!/usr/bin/env bash
#
# khoi-phuc.sh — Khôi phục CSDL PostgreSQL 16 của Những Cô Gái từ một bản
# sao lưu `.sql.gz` do `scripts/sao-luu.sh` tạo ra.
#
# Nguồn sự thật: docs/van-hanh.md Mục 5 & Mục 7 (quay lui).
#
# Nguyên tắc an toàn:
#  - BẮT BUỘC gõ chuỗi xác nhận trước khi ghi đè CSDL.
#  - Dừng NGAY (set -e + ON_ERROR_STOP=1) khi bất kỳ bước nào lỗi.
#  - In từng bước và tổng thời gian khôi phục.
#
# Dùng:
#   ./scripts/khoi-phuc.sh /srv/nhungcogai-backups/daily/nhungcogai-20261221-0200.sql.gz
#
set -euo pipefail

export TZ="${TZ:-Asia/Ho_Chi_Minh}"

# --- 0. Tiện ích log ----------------------------------------------------------
step() { printf '\n==> [%s] %s\n' "$(date '+%H:%M:%S')" "$*"; }
info() { printf '    %s\n' "$*"; }
fail() { printf '\n[LỖI] %s\n' "$*" >&2; exit 1; }

# --- 1. Biến cấu hình --------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${APP_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"
COMPOSE_FILE="${COMPOSE_FILE:-$APP_DIR/docker-compose.staging.yml}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
POSTGRES_SERVICE="${POSTGRES_SERVICE:-postgres}"
API_SERVICE="${API_SERVICE:-api}"
HEALTHCHECK_URL="${HEALTHCHECK_URL:-http://127.0.0.1:3001/api/health?check_db=true}"

read_env_key() {
  local key="$1" fallback="$2" value=""
  if [[ -r "$ENV_FILE" ]]; then
    value="$(grep -E "^${key}=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true)"
    value="${value%\"}"; value="${value#\"}"
    value="${value%\'}"; value="${value#\'}"
  fi
  printf '%s' "${value:-$fallback}"
}

POSTGRES_DB="${POSTGRES_DB:-$(read_env_key POSTGRES_DB nhungcogai)}"
POSTGRES_USER="${POSTGRES_USER:-$(read_env_key POSTGRES_USER nhungcogai)}"

# --- 2. Tham số dòng lệnh ----------------------------------------------------
if [[ $# -ne 1 ]]; then
  cat <<'USAGE'
Cách dùng:
  ./scripts/khoi-phuc.sh <đường-dẫn-tệp.sql.gz>

Ví dụ:
  ./scripts/khoi-phuc.sh /srv/nhungcogai-backups/daily/nhungcogai-20261221-0200.sql.gz

Cảnh báo: lệnh này GHI ĐÈ toàn bộ dữ liệu hiện có trong CSDL đích.
USAGE
  exit 1
fi

BACKUP_FILE="$1"

# --- 3. Kiểm tra tệp sao lưu & môi trường ------------------------------------
step "[1/5] Kiểm tra tệp sao lưu và môi trường"

[[ -f "$BACKUP_FILE" ]] || fail "Không tìm thấy tệp: $BACKUP_FILE"
[[ -r "$BACKUP_FILE" ]] || fail "Không đọc được tệp: $BACKUP_FILE"
[[ -s "$BACKUP_FILE" ]] || fail "Tệp rỗng: $BACKUP_FILE"
[[ "$BACKUP_FILE" == *.sql.gz ]] || fail "Tệp phải có đuôi .sql.gz: $BACKUP_FILE"

info "Kiểm tra nén (gzip -t) ..."
gzip -t "$BACKUP_FILE" || fail "Tệp nén hỏng, không thể khôi phục: $BACKUP_FILE"

info "Kiểm tra dấu hiệu dump PostgreSQL ..."
if ! gzip -dc "$BACKUP_FILE" | head -n 40 | grep -qE 'PostgreSQL database dump|^SET '; then
  fail "Nội dung không giống dump PostgreSQL — dừng để tránh phá dữ liệu."
fi

[[ -f "$COMPOSE_FILE" ]] || fail "Không thấy $COMPOSE_FILE"
docker compose -f "$COMPOSE_FILE" ps --status running --services 2>/dev/null \
  | grep -qx "$POSTGRES_SERVICE" \
  || fail "Container '$POSTGRES_SERVICE' chưa chạy theo $COMPOSE_FILE"

BACKUP_SIZE="$(du -h "$BACKUP_FILE" | cut -f1)"
info "Tệp hợp lệ: $BACKUP_FILE ($BACKUP_SIZE)"
info "CSDL đích: $POSTGRES_DB (user $POSTGRES_USER) qua $COMPOSE_FILE"

# --- 4. HỎI XÁC NHẬN BẮT BUỘC trước khi ghi đè -------------------------------
step "[2/5] Xác nhận trước khi ghi đè"

cat <<EOF

  ┌───────────────────────────── CẢNH BÁO ─────────────────────────────┐
  │  TOÀN BỘ DỮ LIỆU HIỆN TẠI CỦA CSDL SẼ BỊ XOÁ VÀ THAY BẰNG BẢN SAO  │
  │  LƯU NÀY. KHÔNG THỂ HOÀN TÁC NẾU CHƯA CÓ BẢN SAO LƯU MỚI HƠN.     │
  └────────────────────────────────────────────────────────────────────┘

  Tệp khôi phục : $BACKUP_FILE
  Dung lượng    : $BACKUP_SIZE
  Compose file  : $COMPOSE_FILE
  CSDL đích     : $POSTGRES_DB
  User đích     : $POSTGRES_USER

EOF

CONFIRM_PHRASE="TOI DONG Y KHOI PHUC $POSTGRES_DB"
read -r -p "  Gõ chính xác \"$CONFIRM_PHRASE\" để tiếp tục: " user_answer
if [[ "$user_answer" != "$CONFIRM_PHRASE" ]]; then
  fail "Chuỗi xác nhận không khớp — đã hủy, KHÔNG có thay đổi nào."
fi

START_TS="$(date +%s)"
info "Đã xác nhận. Bắt đầu khôi phục lúc $(date '+%Y-%m-%d %H:%M:%S')."

# Kiểm tra compose có khai báo API_SERVICE không (khi diễn tập hoặc compose chỉ có postgres thì bỏ qua).
HAS_API_SERVICE=0
if docker compose -f "$COMPOSE_FILE" config --services 2>/dev/null | grep -qx "$API_SERVICE"; then
  HAS_API_SERVICE=1
fi

# --- 5. Dừng api để không có kết nối ghi mới ---------------------------------
step "[3/5] Dừng service '$API_SERVICE' để chặn ghi mới"
if [[ "$HAS_API_SERVICE" == "1" ]]; then
  docker compose -f "$COMPOSE_FILE" stop "$API_SERVICE" || fail "Không dừng được $API_SERVICE"
  info "Đã dừng $API_SERVICE."
else
  info "Compose không khai báo service '$API_SERVICE' — bỏ qua bước dừng API."
fi

# --- 6. Ngắt mọi phiên còn sống trên CSDL đích -------------------------------
step "[4/5] Ngắt kết nối cũ và làm sạch schema public"
docker compose -f "$COMPOSE_FILE" exec -T "$POSTGRES_SERVICE" \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity
     WHERE datname = '$POSTGRES_DB' AND pid <> pg_backend_pid();" \
  || fail "Không ngắt được kết nối cũ."

# ⚠️  DÒNG XOÁ DỮ LIỆU: DROP SCHEMA public CASCADE xoá TOÀN BỘ bảng/dữ liệu.
docker compose -f "$COMPOSE_FILE" exec -T "$POSTGRES_SERVICE" \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" \
  || fail "Không dọn được schema public."
info "Đã dọn schema public."

# --- 7. Nạp bản sao lưu ------------------------------------------------------
step "[4b/5] Nạp dữ liệu từ bản sao lưu"
if ! gzip -dc "$BACKUP_FILE" | docker compose -f "$COMPOSE_FILE" exec -T "$POSTGRES_SERVICE" \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"; then
  fail "Nạp dữ liệu thất bại. CSDL có thể đang ở trạng thái dở dang — KHÔNG chạy tiếp, hãy khôi phục lại từ tệp này sau khi kiểm tra."
fi
info "Đã nạp xong dữ liệu."

# --- 8. Kiểm chứng nhanh sau khôi phục ---------------------------------------
step "[5/5] Kiểm chứng nhanh sau khôi phục"

TABLE_COUNT="$(docker compose -f "$COMPOSE_FILE" exec -T "$POSTGRES_SERVICE" \
  psql -tA -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';")"
info "Số bảng trong schema public: $TABLE_COUNT"

if [[ "$TABLE_COUNT" == "0" ]]; then
  fail "Schema public rỗng sau khôi phục — kiểm tra lại tệp sao lưu."
fi

if docker compose -f "$COMPOSE_FILE" exec -T "$POSTGRES_SERVICE" \
  psql -tA -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  "SELECT count(*) FROM schema_migrations;" >/dev/null 2>&1; then
  info "schema_migrations: $(docker compose -f "$COMPOSE_FILE" exec -T "$POSTGRES_SERVICE" \
    psql -tA -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
    "SELECT string_agg(version, ', ' ORDER BY version) FROM schema_migrations;")"
else
  info "Chưa có bảng schema_migrations (bản dump cũ hoặc chạy migration sau)."
fi

# --- 9. Bật lại api và báo tổng thời gian ------------------------------------
step "Bật lại service '$API_SERVICE'"
if [[ "$HAS_API_SERVICE" == "1" ]]; then
  docker compose -f "$COMPOSE_FILE" start "$API_SERVICE" || fail "Không bật lại được $API_SERVICE"
else
  info "Compose không khai báo service '$API_SERVICE' — bỏ qua bước bật lại API."
fi

ELAPSED=$(( $(date +%s) - START_TS ))
printf '\n'
info "Khôi phục hoàn tất. Tổng thời gian: ${ELAPSED} giây."
info "Kiểm chứng sức khỏe: curl -fsS '$HEALTHCHECK_URL'"
info "Xem log API: docker compose -f $COMPOSE_FILE logs -f $API_SERVICE"
exit 0