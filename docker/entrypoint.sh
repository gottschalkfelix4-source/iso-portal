#!/bin/sh
set -e

if [ "$(id -u)" = "0" ]; then
  PUID="${PUID:-1000}"
  PGID="${PGID:-1000}"
  UMASK="${UMASK:-022}"

  addgroup -g "$PGID" app 2>/dev/null || true
  adduser -D -H -u "$PUID" -G app app 2>/dev/null || true

  chown -R "$PUID:$PGID" /data /cache 2>/dev/null || true
  umask "$UMASK"

  exec su-exec "$PUID:$PGID" "$@"
fi

exec "$@"
