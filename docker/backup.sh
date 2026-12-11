#!/usr/bin/env bash
set -euo pipefail

# Configuration (override via environment variables if needed)
DATA_DIR="${DATA_DIR:-/opt/devnotes/data}"
BACKUP_DIR="${BACKUP_DIR:-/opt/devnotes/backups}"
RCLONE_REMOTE="${RCLONE_REMOTE:-gdrive-crypt:devnotes-backups}"
RETENTION_COUNT="${RETENTION_COUNT:-7}"

DATE_STAMP="$(date +%Y%m%d)"
WORK_DIR="$(mktemp -d)"
ARCHIVE_NAME="devnotes-${DATE_STAMP}.tar.gz"
ARCHIVE_PATH="${BACKUP_DIR}/${ARCHIVE_NAME}"

cleanup() {
  rm -rf "${WORK_DIR}"
}
trap cleanup EXIT

mkdir -p "${BACKUP_DIR}"

# 1. Safe online SQLite backup (WAL-safe)
sqlite3 "${DATA_DIR}/devnotes.db" ".backup '${WORK_DIR}/backup.db'"

# 2. Compress database + uploads directory
if [ -d "${DATA_DIR}/uploads" ]; then
  tar -czf "${ARCHIVE_PATH}" \
    -C "${WORK_DIR}" backup.db \
    -C "${DATA_DIR}" uploads
else
  tar -czf "${ARCHIVE_PATH}" -C "${WORK_DIR}" backup.db
fi

echo "[$(date -Iseconds)] Created local backup: ${ARCHIVE_PATH}"

# 3. Keep only the latest N backups on VPS
ls -1t "${BACKUP_DIR}"/devnotes-*.tar.gz 2>/dev/null | tail -n +"$((RETENTION_COUNT + 1))" | xargs -r rm -f

# 4. Upload encrypted backup to Google Drive via rclone crypt remote
if command -v rclone >/dev/null 2>&1; then
  rclone copy "${ARCHIVE_PATH}" "${RCLONE_REMOTE}" --transfers=1 --checkers=2
  echo "[$(date -Iseconds)] Uploaded ${ARCHIVE_NAME} to ${RCLONE_REMOTE}"
else
  echo "[$(date -Iseconds)] WARNING: rclone not installed; skipped cloud upload." >&2
fi
