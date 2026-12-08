#!/bin/sh
# Copia los objetos del bucket al volumen de respaldo.
set -eu

bucket="${DRIVE_BUCKET:?}"
backup="${DRIVE_BACKUP_DIR:?}"

# Sin restauración completa, un bucket vacío no debe borrar el respaldo anterior.
if [ ! -f "$backup/.restored" ]; then
  echo "Respaldo omitido: la restauración inicial no terminó" >&2
  exit 0
fi

awslocal s3 sync "s3://$bucket" "$backup/objects" --delete --only-show-errors
echo "Objetos respaldados: $(find "$backup/objects" -type f | wc -l | tr -d ' ')"
