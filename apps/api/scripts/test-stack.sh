#!/usr/bin/env bash
# Throwaway stack for the API tests: Postgres, MinIO, Mailpit and Redis named go-ts-test-* on free
# ports. It never touches other projects' containers (laradock holds 5432 / 6379; go-ts-boilerplate-platform
# owns the go-ts-* names).
#
#   scripts/test-stack.sh up           start (idempotent), create the bucket, migrate, seed
#   scripts/test-stack.sh env          print the variables the API and the tests read (eval or > .env.test):
#                                      DEPLOY_MODE=single on the memory drivers; REDIS_URL is set so the
#                                      Redis driver contract suites run
#   scripts/test-stack.sh env cluster  the same with DEPLOY_MODE=cluster and the redis drivers (ENG-488)
#   scripts/test-stack.sh down         stop and remove the containers and their volumes
#
# JWT keys are left empty: outside production the API makes a throwaway RSA pair at boot (ENG-576),
# so the sample pair of .env.example (refused in production) is not used here. Processes that must
# accept each other's tokens (two replicas) set their own JWT_PRIVATE_KEY / JWT_PUBLIC_KEY.
set -euo pipefail

cd "$(dirname "$0")/.."

DOCKER="${DOCKER:-docker}"
PG=go-ts-test-postgres
MINIO=go-ts-test-minio
MAIL=go-ts-test-mailpit
NET=go-ts-test-net
PG_PORT=55432
S3_PORT=59000
S3_CONSOLE_PORT=59001
SMTP_PORT=51025
MAIL_UI_PORT=58025
REDIS=go-ts-test-redis
REDIS_PORT=56379

print_env() {
  local mode="${1:-single}" driver=memory
  [ "$mode" = cluster ] && driver=redis
  cat <<ENV
DATABASE_URL=postgresql://user:password@127.0.0.1:$PG_PORT/go_ts_test?sslmode=disable
PORT=7101
APP_ENV=test
NODE_ENV=test
DEPLOY_MODE=$mode
CACHE_DRIVER=$driver
PUBSUB_DRIVER=$driver
QUEUE_DRIVER=$driver
REDIS_URL=redis://127.0.0.1:$REDIS_PORT/0
REDIS_KEY_PREFIX=hftest:
JWT_PRIVATE_KEY=
JWT_PUBLIC_KEY=
AUTH_OTP_SECRET=test-otp-secret-test-otp-secret-0123
APP_ENCRYPTION_KEY=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=
SMS_PROVIDER=stub
SMTP_HOST=127.0.0.1
SMTP_PORT=$SMTP_PORT
S3_BUCKET=go-ts-test
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
S3_ENDPOINT=http://127.0.0.1:$S3_PORT
S3_PUBLIC_URL=http://127.0.0.1:$S3_PORT
S3_FORCE_PATH_STYLE=true
S3_KEY_PREFIX=
ADMIN_EMAIL=admin@go-ts-test.local
ADMIN_PASSWORD=test-admin-password-123
MAILPIT_API=http://127.0.0.1:$MAIL_UI_PORT
TEST_API_URL=http://127.0.0.1:7101
ENV
}

up() {
  "$DOCKER" network inspect "$NET" >/dev/null 2>&1 || "$DOCKER" network create "$NET" >/dev/null
  "$DOCKER" inspect "$PG" >/dev/null 2>&1 || "$DOCKER" run -d --name "$PG" --network "$NET" \
    -e POSTGRES_USER=user -e POSTGRES_PASSWORD=password -e POSTGRES_DB=go_ts_test \
    -p "127.0.0.1:$PG_PORT:5432" postgres:16-alpine >/dev/null
  "$DOCKER" inspect "$MINIO" >/dev/null 2>&1 || "$DOCKER" run -d --name "$MINIO" --network "$NET" \
    -e MINIO_ROOT_USER=minioadmin -e MINIO_ROOT_PASSWORD=minioadmin \
    -p "127.0.0.1:$S3_PORT:9000" -p "127.0.0.1:$S3_CONSOLE_PORT:9001" \
    pgsty/minio:latest server /data --console-address ":9001" >/dev/null
  "$DOCKER" inspect "$MAIL" >/dev/null 2>&1 || "$DOCKER" run -d --name "$MAIL" --network "$NET" \
    -p "127.0.0.1:$SMTP_PORT:1025" -p "127.0.0.1:$MAIL_UI_PORT:8025" axllent/mailpit:latest >/dev/null
  "$DOCKER" inspect "$REDIS" >/dev/null 2>&1 || "$DOCKER" run -d --name "$REDIS" --network "$NET" \
    -p "127.0.0.1:$REDIS_PORT:6379" redis:7-alpine >/dev/null

  echo "waiting for postgres..."
  for _ in $(seq 1 60); do
    "$DOCKER" exec "$PG" pg_isready -U user -d go_ts_test >/dev/null 2>&1 && break
    sleep 1
  done
  echo "waiting for redis..."
  for _ in $(seq 1 60); do
    "$DOCKER" exec "$REDIS" redis-cli ping >/dev/null 2>&1 && break
    sleep 1
  done
  echo "waiting for minio..."
  for _ in $(seq 1 60); do
    curl -fsS "http://127.0.0.1:$S3_PORT/minio/health/live" >/dev/null 2>&1 && break
    sleep 1
  done
  "$DOCKER" run --rm --network "$NET" --entrypoint /bin/sh pgsty/mc:latest -c \
    "mc alias set t http://$MINIO:9000 minioadmin minioadmin >/dev/null && mc mb --ignore-existing t/go-ts-test >/dev/null"

  set -a
  eval "$(print_env)"
  set +a
  go tool goose -dir migrations postgres "$DATABASE_URL" up
  go run ./cmd/seed
  echo "stack is up: $(print_env | grep ^DATABASE_URL=)"
}

down() {
  "$DOCKER" rm -f -v "$PG" "$MINIO" "$MAIL" "$REDIS" >/dev/null 2>&1 || true
  "$DOCKER" network rm "$NET" >/dev/null 2>&1 || true
  echo "stack removed"
}

case "${1:-}" in
  up) up ;;
  env) print_env "${2:-single}" ;;
  down) down ;;
  *) echo "usage: $0 up|env [single|cluster]|down" >&2; exit 2 ;;
esac
