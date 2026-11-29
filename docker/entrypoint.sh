#!/bin/sh
set -eu
mkdir -p bootstrap/cache storage/framework/cache storage/framework/sessions storage/framework/views storage/logs
if [ -n "${PIXORA_SELFHOST_DATA:-}" ]; then
  # Leave permissions on the persisted key and uploads alone.
  chmod -R 777 bootstrap/cache storage/framework storage/logs 2>/dev/null || true
else
  chmod -R 777 bootstrap/cache storage 2>/dev/null || true
fi
if [ -z "${APP_KEY:-}" ]; then
  if [ -n "${PIXORA_SELFHOST_DATA:-}" ] && [ -z "${DATABASE_URL:-}" ] && [ -z "${MIGRATION_DATABASE_URL:-}" ] && [ "${DB_CONNECTION:-pgsql}" = "sqlite" ]; then
    mkdir -p "$PIXORA_SELFHOST_DATA"
    key_file="$PIXORA_SELFHOST_DATA/app.key"
    if [ ! -f "$key_file" ]; then
      (
        umask 077
        temp_key=$(mktemp "$PIXORA_SELFHOST_DATA/.app-key.XXXXXX")
        trap 'rm -f "$temp_key"' EXIT
        php -r "echo 'base64:'.base64_encode(random_bytes(32));" > "$temp_key"
        # Publish a complete key without replacing one written by another start.
        ln "$temp_key" "$key_file" 2>/dev/null || test -f "$key_file"
      )
    fi
    APP_KEY=$(cat "$key_file")
    test -n "$APP_KEY"
  else
    APP_KEY=$(php -r "echo 'base64:'.base64_encode(random_bytes(32));")
  fi
  export APP_KEY
fi
php artisan package:discover --ansi --no-interaction || true
# When hosted Postgres URLs are injected (e.g. preview or production), force pgsql
# even if compose.yaml defaulted DB_CONNECTION to sqlite for local self-host runs.
case "${DATABASE_URL:-}${MIGRATION_DATABASE_URL:-}" in
  postgres://*|postgresql://*)
    export DB_CONNECTION=pgsql
    ;;
esac
# Local/preview sandbox without hosted Postgres (empty DATABASE_URL): fall back to
# file-based SQLite so the studio home page and designs API work for browser tests.
if [ -z "${DATABASE_URL:-}" ] && [ "${DB_CONNECTION:-pgsql}" = "sqlite" ]; then
  DB_FILE="${DB_DATABASE:-database/database.sqlite}"
  mkdir -p "$(dirname "$DB_FILE")"
  touch "$DB_FILE"
  DB_DATABASE="$DB_FILE" php artisan migrate --force --no-interaction
elif [ -n "${MIGRATION_DATABASE_URL:-}" ]; then
  # Platform does not execute release_command — migrate here with the migrator role.
  # Fail loudly so a missing sessions/users table shows up in app_logs instead of a silent 500.
  DB_URL="$MIGRATION_DATABASE_URL" php artisan migrate --force --no-interaction
fi
php artisan config:cache || true
php artisan route:cache || true
# Prefer built-in server for the slim footprint; swap to frankenphp/php-fpm if measured better.
# Use docker/router.php (not public/index.php) so existing files under public/ are served as-is.
# Image uploads allow up to 8 MB files; PHP defaults (2M upload / 8M post) silently drop them.
if [ "$#" -gt 0 ]; then
  exec "$@"
fi
exec php -d upload_max_filesize=12M -d post_max_size=16M -S 0.0.0.0:8080 -t public docker/router.php
