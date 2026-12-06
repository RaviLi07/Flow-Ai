#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="${1:-}"
if [ -z "$ARCHIVE" ] || [ ! -f "$ARCHIVE" ]; then
  echo "Usage: ./scripts/restore.sh <path-to-backup.sql.gz>" >&2
  exit 1
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL must be set to restore PostgreSQL." >&2
  exit 1
fi

gunzip -c "$ARCHIVE" | psql "$DATABASE_URL"
echo "Restore complete from $ARCHIVE"
