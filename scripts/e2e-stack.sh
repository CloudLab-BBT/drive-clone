#!/usr/bin/env bash
set -eu

# Helper script to provision the isolated Docker stack for E2E tests.
# Returns exported variables: prefix, network, postgres, localstack, api, worker, web

prefix="drive-clone-e2e-$(date +%s)-$$"
network="${prefix}-network"
postgres="${prefix}-postgres"
localstack="${prefix}-localstack"
api="${prefix}-api"
worker="${prefix}-worker"
web="${prefix}-web"
temp_vol="${prefix}-temp"

export prefix network postgres localstack api worker web temp_vol

cleanup_stack() {
  status=$?
  trap - EXIT INT TERM
  for c in "$web" "$worker" "$api" "$localstack" "$postgres"; do
    if docker container inspect "$c" > /dev/null 2>&1; then
      docker rm -f "$c" > /dev/null || status=1
    fi
  done
  if docker network inspect "$network" > /dev/null 2>&1; then
    docker network rm "$network" > /dev/null || status=1
  fi
  if docker volume inspect "$temp_vol" > /dev/null 2>&1; then
    docker volume rm "$temp_vol" > /dev/null || status=1
  fi
  exit "$status"
}

trap cleanup_stack EXIT INT TERM

start_stack() {
  docker network create "$network" > /dev/null
  docker volume create "$temp_vol" > /dev/null
  docker run -d --name "$postgres" --network "$network" \
    -e POSTGRES_DB=drive -e POSTGRES_USER=drive -e POSTGRES_PASSWORD=e2e-password \
    --tmpfs /var/lib/postgresql/data:rw,size=1g postgres:17.7-bookworm > /dev/null
  if [ "${E2E_FAIL_AFTER_PARTIAL_START:-0}" = "1" ]; then
    echo "Forced failure after creating the isolated network, volume, and PostgreSQL container." >&2
    return 97
  fi
  docker run -d --name "$localstack" --network "$network" --network-alias localstack \
    -e SERVICES=s3,sqs -e AWS_DEFAULT_REGION=us-east-1 \
    --tmpfs /var/lib/localstack:rw,size=1g localstack/localstack:4.10.0 > /dev/null

  ready=0
  for attempt in $(seq 1 60); do
    if docker exec "$postgres" pg_isready -U drive -d drive > /dev/null 2>&1; then
      ready=1
      break
    fi
    sleep 2
  done
  [ "$ready" -eq 1 ] || { echo "PostgreSQL isolated not ready." >&2; return 1; }

  ready=0
  for attempt in $(seq 1 90); do
    if docker exec "$localstack" curl -fsS http://localhost:4566/_localstack/health > /dev/null 2>&1; then
      ready=1
      break
    fi
    sleep 2
  done
  [ "$ready" -eq 1 ] || { echo "LocalStack isolated not ready." >&2; return 1; }
}
