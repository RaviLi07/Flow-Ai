#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL must be set to back up PostgreSQL." >&2
  exit 1
fi

pg_dump "$DATABASE_URL" | gzip > "$BACKUP_DIR/procureflow_${TIMESTAMP}.sql.gz"
echo "Backup created: $BACKUP_DIR/procureflow_${TIMESTAMP}.sql.gz"
