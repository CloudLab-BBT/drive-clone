#!/bin/sh
set -eu

network="drive-clone-ci-$(date +%s)-$$"
database="${network}-postgres"
localstack="${network}-localstack"
worker="${network}-worker"
temp_dir=''
changed_files=$(git diff --name-only --diff-filter=ACMR HEAD; git ls-files --others --exclude-standard)
cleanup() {
  status=$?
  trap - EXIT INT TERM
  for container in "$worker" "$localstack" "$database"; do
    if docker container inspect "$container" >/dev/null 2>&1; then
      docker rm -fv "$container" >/dev/null || status=1
    fi
  done
  if docker network inspect "$network" >/dev/null 2>&1; then
    docker network rm "$network" >/dev/null || status=1
  fi
  if docker volume inspect "${network}-temp" >/dev/null 2>&1; then
    docker volume rm "${network}-temp" >/dev/null || status=1
  fi
  [ -z "$temp_dir" ] || rm -rf "$temp_dir" || status=1
  exit "$status"
}
trap cleanup EXIT INT TERM
temp_dir=$(mktemp -d /tmp/drive-clone-ci-temp.XXXXXX)

mkdir -p reports/integration
docker network create "$network" >/dev/null
docker run -d --name "$database" --network "$network" \
  -e POSTGRES_DB=drive -e POSTGRES_USER=drive -e POSTGRES_PASSWORD=drive-ci-password \
  --tmpfs /var/lib/postgresql/data:rw,size=1g \
  postgres:17.7-bookworm >/dev/null

docker run -d --name "$localstack" --network "$network" --network-alias localstack \
  -e SERVICES=s3,sqs -e AWS_DEFAULT_REGION=us-east-1 \
  --tmpfs /var/lib/localstack:rw,size=1g \
  localstack/localstack:4.10.0 >/dev/null

ready=0
for attempt in $(seq 1 40); do
  if docker exec "$database" pg_isready -U drive -d drive >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 2
done
if [ "$ready" -ne 1 ]; then
  echo "PostgreSQL aislado no alcanzó estado listo." >&2
  exit 1
fi

ready=0
for attempt in $(seq 1 60); do
  if docker exec "$localstack" curl -fsS http://localhost:4566/_localstack/health >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 2
done
if [ "$ready" -ne 1 ]; then
  echo "LocalStack aislado no alcanzó estado listo." >&2
  exit 1
fi

docker run --rm --network "$network" -v "$PWD:/app" -v "$temp_dir:/app/temp" -v "$HOME/.npm:/root/.npm" \
  -w /app \
  -e DATABASE_URL="postgresql://drive:drive-ci-password@${database}:5432/drive" \
  -e SESSION_SECRET=drive-ci-session-secret-at-least-32-characters \
  -e CORS_ORIGIN=http://127.0.0.1:8080 \
  -e AWS_ENDPOINT=http://localstack:4566 \
  -e CHANGED_FILES="$changed_files" \
  node:24.21.0-bookworm-slim sh -c \
  'set -eu
  if [ ! -x node_modules/.bin/vitest ]; then npm ci --prefer-offline --no-audit --fund=false; fi
  for file in $CHANGED_FILES; do
    case "$file" in
      *.ts|*.tsx|*.js|*.mjs|*.cjs|*.json|*.yml|*.yaml|*.md|*.mdx|*.css)
        ./node_modules/.bin/prettier --check "$file" ;;
      *.sh) sh -n "$file" ;;
    esac
    case "$file" in
      *.ts|*.tsx|*.js|*.mjs|*.cjs|*.sh|*.yml|*.yaml|*.toml|*.json|*.css)
        [ "$file" = "package-lock.json" ] && continue
        lines=$(wc -l < "$file")
        [ "$lines" -le 150 ] || { echo "Límite excedido: $file ($lines líneas)" >&2; exit 1; } ;;
    esac
  done &&
  npm run lint && npm run typecheck && npm run contracts:check &&
  npm run migrate && npm run bootstrap -w @drive-clone/server && npm test'

docker run --rm --network "$network" -v "$PWD:/app" -v "$temp_dir:/app/temp" -w /app \
  -e DATABASE_URL="postgresql://drive:drive-ci-password@${database}:5432/drive" \
  -e AWS_ENDPOINT=http://localstack:4566 -e RUN_O13_INTEGRATION=true \
  node:24.21.0-bookworm-slim sh -c \
  './node_modules/.bin/vitest run --config vitest.integration.config.ts --reporter=default \
   --maxWorkers=1 apps/server/src/modules/uploads/recovery*.integration.test.ts'

docker run -d --name "$worker" --network "$network" -v "$PWD:/app" -w /app \
  -v "$temp_dir:/app/temp" \
  -e DATABASE_URL="postgresql://drive:drive-ci-password@${database}:5432/drive" \
  -e AWS_ENDPOINT=http://localstack:4566 \
  node:24.21.0-bookworm-slim npm run worker -w @drive-clone/server >/dev/null

docker run --rm --network "$network" -v "$PWD:/app" -v "$temp_dir:/app/temp" -w /app \
  -e DATABASE_URL="postgresql://drive:drive-ci-password@${database}:5432/drive" \
  -e SESSION_SECRET=drive-ci-session-secret-at-least-32-characters \
  -e CORS_ORIGIN=http://127.0.0.1:8080 -e AWS_ENDPOINT=http://localstack:4566 \
  -e RUN_UPLOAD_INTEGRATION=true -e RUN_FILES_INTEGRATION=true \
  -e RUN_O13_INTEGRATION=false \
  node:24.21.0-bookworm-slim npm run test:integration

docker stop "$worker" >/dev/null
docker run --rm --network "$network" -v "$PWD:/app" -v "$temp_dir:/app/temp" -w /app \
  -e DATABASE_URL="postgresql://drive:drive-ci-password@${database}:5432/drive" \
  -e SESSION_SECRET=drive-ci-session-secret-at-least-32-characters \
  -e CORS_ORIGIN=http://127.0.0.1:8080 -e AWS_ENDPOINT=http://localstack:4566 \
  -e RUN_UPLOAD_FAILURES=true -e RUN_O13_INTEGRATION=false \
  node:24.21.0-bookworm-slim sh -c \
  './node_modules/.bin/vitest run --config vitest.integration.config.ts --reporter=default \
     --reporter=junit --outputFile.junit=reports/integration/failures.xml --maxWorkers=1 &&
   RUN_DELETION_INTEGRATION=true ./node_modules/.bin/vitest run --config vitest.integration.config.ts \
     --reporter=default --reporter=junit --outputFile.junit=reports/integration/deletions.xml \
     --maxWorkers=1 apps/server/src/modules/deletions'
