#!/bin/sh
# Respalda periódicamente para acotar la pérdida ante un cierre abrupto del contenedor.
set -eu

interval="${DRIVE_BACKUP_INTERVAL:-30}"
backup_script=/etc/localstack/init/backup-objects.sh

nohup sh -c "while sleep $interval; do $backup_script > /dev/null || true; done" \
  > /dev/null 2>&1 &
echo "Respaldo periódico de objetos cada ${interval} s"
