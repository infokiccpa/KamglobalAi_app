#!/usr/bin/env bash
# Daily backup of the database and uploaded files. Run by cron on the server; see docs/GO-LIVE.md.
# Needs mongodump (package mongodb-database-tools).
set -euo pipefail
umask 077

APP_DIR="${APP_DIR:-/var/www/kamglobalai-com}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/kamglobal}"
KEEP_DAYS="${KEEP_DAYS:-14}"
ENV_FILE="$APP_DIR/backend/.env"

command -v mongodump >/dev/null || { echo "mongodump is not installed (package mongodb-database-tools)" >&2; exit 1; }
[ -r "$ENV_FILE" ] || { echo "Cannot read $ENV_FILE" >&2; exit 1; }

uri="$(sed -n 's/^MONGODB_URI=//p' "$ENV_FILE" | head -n 1 | tr -d '\r')"
uri="${uri%\"}"; uri="${uri#\"}"
uri="${uri%\'}"; uri="${uri#\'}"
[ -n "$uri" ] || { echo "MONGODB_URI is not set in $ENV_FILE" >&2; exit 1; }

# The connection string holds the database password, so it goes in a private file and not on the command line.
config="$(mktemp)"
trap 'rm -f "$config"' EXIT
printf "uri: '%s'\n" "${uri//\'/\'\'}" > "$config"

mkdir -p "$BACKUP_DIR"
stamp="$(date +%Y%m%d-%H%M)"
mongodump --config="$config" --archive="$BACKUP_DIR/db-$stamp.archive.gz" --gzip --quiet
if [ -d "$APP_DIR/backend/uploads" ]; then
    tar -czf "$BACKUP_DIR/uploads-$stamp.tar.gz" -C "$APP_DIR/backend" uploads
fi

find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.archive.gz' -o -name 'uploads-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "$(date '+%F %T') backup done: $BACKUP_DIR/db-$stamp.archive.gz"
