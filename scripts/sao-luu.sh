#!/usr/bin/env bash
#
# sao-luu.sh — Sao lưu CSDL PostgreSQL 16 của Những Cô Gái ra ngoài VPS.
#
# Nguồn sự thật: docs/kien-truc.md Mục 1 điều 3 ("cron pg_dump hằng đêm đẩy bản
# sao ra ngoài VPS. Không có backup thì không được ghi dữ liệu sổ sách thật")
# và docs/van-hanh.md Mục 5.
#
# Nguyên tắc an toàn:
#  - KHÔNG ghi đè bản cũ: thoát lỗi nếu tên tệp đã tồn tại.
#  - Chỉ dọn bản cũ SAU KHI dump + kiểm toàn vẹn + đẩy remote đều thành công.
#  - Không in bất kỳ giá trị bí mật nào của `.env` ra stdout/stderr.
#  - Bất kỳ bước nào lỗi ⇒ thoát mã khác 0 (cron/alert sẽ thấy ngay).
#
# Dùng:
#   ./scripts/sao-luu.sh                    # sao lưu ngay
#   ./scripts/sao-luu.sh --check-freshness  # chỉ kiểm bản mới nhất có quá 26h?
#   BACKUP_ALLOW_LOCAL_ONLY=1 ./scripts/sao-luu.sh   # chỉ khi chưa cấu hình rclone
#
set -euo pipefail

# --- 0. Giờ Việt Nam cho mọi mốc ngày/giờ trong tên tệp và log -----------------
export TZ="${TZ:-Asia/Ho_Chi_Minh}"

# --- 1. Biến cấu hình (mọi biến đều ghi đè được qua môi trường) ---------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${APP_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"
COMPOSE_FILE="${COMPOSE_FILE:-$APP_DIR/docker-compose.staging.yml}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
BACKUP_DIR="${BACKUP_DIR:-/srv/nhungcogai-backups}"
POSTGRES_SERVICE="${POSTGRES_SERVICE:-postgres}"
BACKUP_RCLONE_REMOTE="${BACKUP_RCLONE_REMOTE:-}"
BACKUP_ALLOW_LOCAL_ONLY="${BACKUP_ALLOW_LOCAL_ONLY:-0}"
BACKUP_KEEP_DAILY="${BACKUP_KEEP_DAILY:-7}"
BACKUP_KEEP_MONTHLY="${BACKUP_KEEP_MONTHLY:-3}"
BACKUP_MAX_AGE_HOURS="${BACKUP_MAX_AGE_HOURS:-26}"
BACKUP_ALERT_WEBHOOK_URL="${BACKUP_ALERT_WEBHOOK_URL:-}"

DAILY_DIR="$BACKUP_DIR/daily"
MONTHLY_DIR="$BACKUP_DIR/monthly"
MODE="${1:-backup}"

# --- 2. Tiện ích log -----------------------------------------------------------
log() { printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
log_error() { printf '[%s] LỖI: %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >&2; }

# Lấy mtime (epoch giây) tương thích cả GNU Linux (`stat -c`) lẫn macOS (`stat -f`).
file_mtime() {
  stat -c %Y "$1" 2>/dev/null || stat -f %m "$1"
}

# Gửi cảnh báo (tùy chọn) — không làm script lỗi nếu webhook cũng lỗi.
notify_alert() {
  local message="$1"
  log_error "$message"
  if [[ -n "$BACKUP_ALERT_WEBHOOK_URL" ]]; then
    curl -fsS -m 10 -X POST -H 'Content-Type: application/json' \
      -d "{\"text\":\"[nhungcogai sao-luu] ${message//\"/\\\"}\"}" \
      "$BACKUP_ALERT_WEBHOOK_URL" >/dev/null 2>&1 || true
  fi
}

# --- 3. Đọc POSTGRES_DB / POSTGRES_USER từ .env (KHÔNG in giá trị) -------------
# Chỉ trích đúng 2 khóa cần cho pg_dump; bí mật khác (POSTGRES_PASSWORD,
# JWT_SECRET, SENTRY_DSN) không bao giờ bị đọc ra biến hay ghi log.
read_env_key() {
  local key="$1" fallback="$2" value=""
  if [[ -r "$ENV_FILE" ]]; then
    value="$(grep -E "^${key}=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true)"
    # Bỏ nháy bao quanh nếu có (VD POSTGRES_DB="nhungcogai")
    value="${value%\"}"; value="${value#\"}"
    value="${value%\'}"; value="${value#\'}"
  fi
  printf '%s' "${value:-$fallback}"
}

POSTGRES_DB="${POSTGRES_DB:-$(read_env_key POSTGRES_DB nhungcogai)}"
POSTGRES_USER="${POSTGRES_USER:-$(read_env_key POSTGRES_USER nhungcogai)}"

# --- 4. Chế độ chỉ kiểm tra độ mới của bản sao lưu ----------------------------
check_freshness() {
  local newest="" newest_mtime=0 age_seconds limit_seconds candidate candidate_mtime
  limit_seconds=$(( BACKUP_MAX_AGE_HOURS * 3600 ))

  if [[ -d "$DAILY_DIR" ]]; then
    for candidate in "$DAILY_DIR"/nhungcogai-*.sql.gz; do
      [[ -f "$candidate" ]] || continue
      candidate_mtime="$(file_mtime "$candidate")"
      if [[ -z "$newest" ]] || (( candidate_mtime > newest_mtime )); then
        newest="$candidate"
        newest_mtime="$candidate_mtime"
      fi
    done
  fi

  if [[ -z "$newest" ]]; then
    notify_alert "Chưa có bản sao lưu nào trong $DAILY_DIR"
    return 2
  fi

  age_seconds=$(( $(date +%s) - newest_mtime ))
  if (( age_seconds > limit_seconds )); then
    notify_alert "Bản sao lưu mới nhất đã $(printf '%d' $(( age_seconds / 3600 ))) giờ tuổi (ngưỡng ${BACKUP_MAX_AGE_HOURS}h): $newest"
    return 2
  fi

  log "OK: bản mới nhất $(basename "$newest") — $(printf '%d' $(( age_seconds / 60 ))) phút tuổi."
  return 0
}

if [[ "$MODE" == "--check-freshness" ]]; then
  check_freshness
  exit $?
fi

# --- 5. Dọn tệp tạm nếu script chết giữa chừng --------------------------------
TMP_FILE=""
cleanup() {
  if [[ -n "$TMP_FILE" && -f "$TMP_FILE" ]]; then
    log_error "Dọn tệp tạm dở dang: $TMP_FILE"
    rm -f "$TMP_FILE"
  fi
}
trap cleanup EXIT

# --- 6. Kiểm tra tiền đề ------------------------------------------------------
START_TS="$(date +%s)"

if [[ ! -f "$COMPOSE_FILE" ]]; then
  log_error "Không thấy $COMPOSE_FILE — kiểm tra APP_DIR/COMPOSE_FILE."
  exit 1
fi

if ! docker compose -f "$COMPOSE_FILE" ps --status running --services 2>/dev/null \
  | grep -qx "$POSTGRES_SERVICE"; then
  log_error "Container '$POSTGRES_SERVICE' chưa chạy theo $COMPOSE_FILE — dừng sao lưu."
  exit 1
fi

if [[ -z "$BACKUP_RCLONE_REMOTE" && "$BACKUP_ALLOW_LOCAL_ONLY" != "1" ]]; then
  log_error "Chưa cấu hình BACKUP_RCLONE_REMOTE. Bản sao lưu cục bộ trên VPS KHÔNG tính là sao lưu."
  log_error "Đặt BACKUP_RCLONE_REMOTE=r2:nhungcogai-backups (hoặc bật BACKUP_ALLOW_LOCAL_ONLY=1 để chạy thử)."
  exit 1
fi

mkdir -p "$DAILY_DIR" "$MONTHLY_DIR"
chmod 700 "$BACKUP_DIR" "$DAILY_DIR" "$MONTHLY_DIR"

STAMP="$(date '+%Y%m%d-%H%M')"
TARGET_FILE="$DAILY_DIR/nhungcogai-${STAMP}.sql.gz"

# Không ghi đè: chạy 2 lần trong cùng một phút phải thất bại, không xoá bản cũ.
if [[ -e "$TARGET_FILE" ]]; then
  log_error "Tệp $TARGET_FILE đã tồn tại — không ghi đè bản sao lưu cũ."
  exit 1
fi

TMP_FILE="${TARGET_FILE}.tmp"

# --- 7. Dump CSDL qua `docker compose exec` rồi nén ngay bằng gzip -------------
log "Bắt đầu pg_dump: db=$POSTGRES_DB user=$POSTGRES_USER service=$POSTGRES_SERVICE"
if ! docker compose -f "$COMPOSE_FILE" exec -T "$POSTGRES_SERVICE" \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges \
  | gzip -c > "$TMP_FILE"; then
  log_error "pg_dump thất bại."
  exit 1
fi

# --- 8. Kiểm toàn vẹn trước khi chính thức hoá tệp -----------------------------
if [[ ! -s "$TMP_FILE" ]]; then
  log_error "Tệp dump rỗng — dừng, không giữ bản lỗi."
  exit 1
fi

if ! gzip -t "$TMP_FILE"; then
  log_error "Tệp dump hỏng (gzip -t thất bại) — dừng."
  exit 1
fi

# `mv -n`: không ghi đè nếu tệp đích xuất hiện trong lúc dump.
mv -n "$TMP_FILE" "$TARGET_FILE"
TMP_FILE=""
chmod 600 "$TARGET_FILE"
log "Đã tạo $TARGET_FILE ($(du -h "$TARGET_FILE" | cut -f1))"

# --- 9. Bản tháng: giữ thêm 1 bản đầu tiên của mỗi tháng ----------------------
if [[ "$(date '+%d')" == "01" ]]; then
  if cp -n "$TARGET_FILE" "$MONTHLY_DIR/"; then
    chmod 600 "$MONTHLY_DIR/$(basename "$TARGET_FILE")"
    log "Đã lưu bản tháng: $MONTHLY_DIR/$(basename "$TARGET_FILE")"

    if [[ -n "$BACKUP_RCLONE_REMOTE" ]]; then
      if ! rclone copy "$TARGET_FILE" "$BACKUP_RCLONE_REMOTE/monthly/"; then
        log_error "Đẩy bản tháng lên remote thất bại — giữ nguyên mọi bản cục bộ."
        exit 1
      fi
    fi
  fi
fi

# --- 10. Đẩy ra NGOÀI VPS ------------------------------------------------------
# Bản sao lưu chưa rời khỏi VPS không tính là sao lưu (docs/kien-truc.md Mục 1).
if [[ -n "$BACKUP_RCLONE_REMOTE" ]]; then
  log "Đẩy lên remote: $BACKUP_RCLONE_REMOTE/daily/"
  if ! rclone copy "$TARGET_FILE" "$BACKUP_RCLONE_REMOTE/daily/"; then
    log_error "Đẩy lên remote thất bại — KHÔNG dọn bản cũ, thoát lỗi."
    exit 1
  fi
fi

# --- 11. DỌN BẢN CŨ (chỉ chạy sau khi mọi bước trên đã thành công) ------------
# 11a. Cục bộ: giữ đúng $BACKUP_KEEP_DAILY tệp mới nhất trong daily/.
kept=0
while IFS= read -r file_path; do
  [[ -n "$file_path" ]] || continue
  kept=$(( kept + 1 ))
  if (( kept > BACKUP_KEEP_DAILY )); then
    log "Xoá bản ngày cũ: $file_path"
    rm -f "$file_path"
  fi
done < <(find "$DAILY_DIR" -maxdepth 1 -type f -name 'nhungcogai-*.sql.gz' | sort -r)

# 11b. Cục bộ: giữ đúng $BACKUP_KEEP_MONTHLY tệp mới nhất trong monthly/.
kept=0
while IFS= read -r file_path; do
  [[ -n "$file_path" ]] || continue
  kept=$(( kept + 1 ))
  if (( kept > BACKUP_KEEP_MONTHLY )); then
    log "Xoá bản tháng cũ: $file_path"
    rm -f "$file_path"
  fi
done < <(find "$MONTHLY_DIR" -maxdepth 1 -type f -name 'nhungcogai-*.sql.gz' | sort -r)

# 11c. Remote: rclone tự xoá theo tuổi (tương ứng 7 bản ngày / 3 bản tháng).
if [[ -n "$BACKUP_RCLONE_REMOTE" ]]; then
  rclone delete --min-age 8d "$BACKUP_RCLONE_REMOTE/daily" 2>/dev/null || true
  rclone delete --min-age 95d "$BACKUP_RCLONE_REMOTE/monthly" 2>/dev/null || true
fi

# --- 12. Tổng kết --------------------------------------------------------------
ELAPSED=$(( $(date +%s) - START_TS ))
log "XONG. Thời gian: ${ELAPSED}s | Tệp: $TARGET_FILE | Dung lượng: $(du -h "$TARGET_FILE" | cut -f1) | Remote: ${BACKUP_RCLONE_REMOTE:-'(chỉ cục bộ — BACKUP_ALLOW_LOCAL_ONLY=1)'}"
exit 0