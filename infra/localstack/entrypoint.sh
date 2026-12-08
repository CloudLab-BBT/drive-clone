#!/bin/sh
# Respalda los objetos antes de detener LocalStack, mientras S3 todavía responde.
set -u

docker-entrypoint.sh "$@" &
pid=$!

stop() {
  /etc/localstack/init/backup-objects.sh || echo "No se pudo completar el respaldo" >&2
  kill -TERM "$pid" 2>/dev/null
}

trap stop TERM INT
wait "$pid"
wait "$pid"
