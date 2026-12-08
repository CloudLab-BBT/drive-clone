#!/bin/sh
# Comprueba que los objetos S3 sobreviven a reinicios de LocalStack Community.
set -eu

project="drive-localstack-check-$$"
work=$(mktemp -d)
export POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-persistence-check-password}"
export SESSION_SECRET="${SESSION_SECRET:-persistence-check-session-secret-32-chars}"

compose() { docker compose -p "$project" "$@"; }
aws_local() { compose exec -T localstack awslocal "$@"; }
digest() { if command -v sha256sum > /dev/null; then sha256sum; else shasum -a 256; fi | cut -d ' ' -f 1; }
cleanup() { compose down -v --remove-orphans > /dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT INT TERM

fail() { echo "Persistencia S3: $1" >&2; exit 1; }
start() { compose up -d --wait localstack > /dev/null 2>&1 || fail "LocalStack no quedó saludable"; }
expect_object() {
  actual=$(aws_local s3 cp "s3://drive-files/$1" - | digest)
  [ "$actual" = "$expected" ] || fail "$1 cambió o no existe tras $2"
  echo "Correcto: $1 conserva su SHA-256 tras $2"
}

head -c 262144 /dev/urandom > "$work/object.bin"
expected=$(digest < "$work/object.bin")

start
aws_local sqs get-queue-url --queue-name drive-uploads > /dev/null || fail "falta la cola principal"
aws_local sqs get-queue-url --queue-name drive-uploads-dlq > /dev/null || fail "falta la DLQ"
aws_local s3 cp - s3://drive-files/check/ordenado.bin < "$work/object.bin" > /dev/null

compose restart localstack > /dev/null 2>&1
start
expect_object check/ordenado.bin "un reinicio"

compose down > /dev/null 2>&1
start
expect_object check/ordenado.bin "recrear el contenedor"

aws_local s3 cp - s3://drive-files/check/abrupto.bin < "$work/object.bin" > /dev/null
aws_local s3 rm s3://drive-files/check/ordenado.bin > /dev/null
interval=$((${DRIVE_BACKUP_INTERVAL:-30} + 5))
sleep "$interval"
compose kill localstack > /dev/null 2>&1
start
expect_object check/abrupto.bin "un cierre abrupto posterior al respaldo periódico"
if aws_local s3api head-object --bucket drive-files --key check/ordenado.bin > /dev/null 2>&1; then
  fail "un objeto eliminado reapareció tras restaurar"
fi
echo "Correcto: los objetos eliminados no se restauran"
