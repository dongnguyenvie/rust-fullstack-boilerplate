#!/usr/bin/env bash
# Throwaway stack for the API tests: Postgres, MinIO and Mailpit named go-ts-test-* on free ports.
# It never touches other projects' containers (laradock holds 5432 / 6379; heart-flint-platform owns
# the heart-flint-* names). Cache, pub/sub and queue use the memory drivers, so there is no Redis.
#
#   scripts/test-stack.sh up     start (idempotent), create the bucket, migrate, seed
#   scripts/test-stack.sh env    print the variables the API and the HTTP tests read (eval or > .env.test)
#   scripts/test-stack.sh down   stop and remove the containers and their volumes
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

# Dev-only key pair and secrets (the same key pair as .env.example); never used outside this stack.
JWT_PRIVATE_KEY='LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tCk1JSUV2UUlCQURBTkJna3Foa2lHOXcwQkFRRUZBQVNDQktjd2dnU2pBZ0VBQW9JQkFRQzFYZXZnZFE2NmtJT28KTzRsRUNJWHd4T1ZrUitlc1FGVkZxL0VjYUN0MTFzM1QyUnJha0VHU1RGYkIyYlFzd0g1UkQ0Y2NmdGFEVS85QwpWVDl3RGl5UGxuc1BwVWtWaE5rQ3RyOVAveUFLWEZienk0WU1hYzVjUlAvV0c4a3FZYzVUdHVmSXJIdjFWV21OClBlN1ZBVVVHQ3ZLQktaOVpCMDNMTzM4b1BBOEFGMU9MN0p3VUlkMUdGd1pNSkU1NDJrcXp1bG5pd1RtcCtpTVAKenZiRzBQanlPT2grMzR2ZkRqV0JUMGJWb2JoQitBYTZ2TFR4RTBBbmw4aytubEpxRjlKcmE0M0MyZm9yNnVrcgp2WHlHcFF0NkZvb1Y3M0Y2YzJJeEFiNEhXbHlYZ2xlOTE5eFY3N1NLei93cmg5Q0xjYkNRQTA2YkR5eVRSYi9wCmc3U0FUZFJOQWdNQkFBRUNnZ0VBQWVUdnZFSHN1L1ViY3V2Z1JLWWtJLzRpZVRncENzc0hPUG1SUko4djZRU3IKMUswZFV6QVRoMEFsM2ROMHhzemg1TjNaSnVxS09nZnNFQmpNMTFKR2s5OVovTEZZd0pGSkpQYWNxK3k1dkhIMwpkSWRwS0lNSVpUMVJRTDY4aktWRjN1ajNwY2hyYVFZUjJxaE5jTXNaR2ZXT1Q5d0w3b1dkZ2VSbXNSaGpmYmc4CkdhNllPL0lsUlI0Z3pmdWVvMHpjWnVnMURobWJFNU8yUHVLenlOUUdNUnpNTkdKQW9PSlJDa094UzI0aFRVanQKTE1EVSt1MlRwTE9lWmI3bDlIYjVHMU5oV2ROTXZraEdGU3IvdHZIUDlqTHlkUHBSQytVNFdsZkQyNTBuaDVPNApiMk5JM0tZVTZsMUhzblRxVHJWRTFML0NCWms0ZHpRc0NrVEFWUVJrMFFLQmdRRDU1dmtyVzZhZjhFM0VpcXhOCjVYdXZQNXh6V3Q3S3JnQnA5NkNtNnMrWlpQd2FNUFBWUUVRaUFPQXBWK1M2ZXM4bk1oRExaTVhTby9tY3A3eWgKbFZVdHNsdUc0ZjdldXpTbkF6YTE5by9XcW14RHAwVjNFMlU2L2hvVlJ1bUs2MmJ1dEx3aU8xZzdaUFBYZzhLYQpCMmQyL09LOXNMYWhNbE52QjllVUhaWUtxUUtCZ1FDNXl0YXNpM1c4WlNoM3dhOGZGaFRhdnVBRXRhT0pTRm1JClFHZW9IR2QzYjdJZk5PRU14blFWNXdKQ3FHYmlzZkdKY3BwdkozMUZ4RGlZNld5T0djb1l2SjdUd0VNTlluNWwKaGM3UVRzOTl2SEEvV3IxcXRYNmlDR21NTDdNbVM3V3R6MjVKWG40MFdsVkxkbHhsT0JjYzlSU3ZFMlVNbjFveQpESktvTzQwSEJRS0JnRWx3ODdFbVVpV1d2WVFSTE9vSGt2M0J0L3krcTlMc3AvcDhaNTRtUzdSTTFUbnRRUHRlCjA2Y2Frc1lUcW9pVEp1WGg5TVdSYkFHblp1Zis4NVNaQ2x0UG0wNWNoRVo0eGRSL1FVamdtUTBCTUtnQk5JejIKQ2ozNEJ6cFJpTGptelcxQmVEaW5NQnJrWkRUbDUvN1VSamZWd2R6MVhmYXBqNU9Gdm5rczZMZGhBb0dCQUpBegpnTjgyOXRDY2F3WllDOFhDNjdqRUFUZG1pMkZZQ0RXYVYxbkJnZ1RQYXA2UitrSmlIV09LZ3RTZHhBMGJNMjhNCnhoU1R2OFZRZ09VZDl5VnJtdElNUS9IeC9aajc0MEtFMG5vWFVUQXorNk1RbUlla0NuOVVyQ2NrTnBYNG1UQW8KR1Y5VXVmdUVTVU5pd0YvSFl4a1VsMU16YUhDZGxmSFdsRldDc3ZqSkFvR0FRMUxHNTZFUlhGQ29TSWNQTnk2MgpGeHFKZmtnZEtKZktVemdNSjd2dEwzUEtjUG5Sd0h0ZkVHR3NOUVJiUVVEUG1EZ29rVkNVWFpSd2xTNi9NaE8wCmFMNENzZ3JCY1Z3eDZvRmR1YjdDODF3eXBQRElUUWNTeUM0eW8rVHhOOUZXQ3VuZW1HOVRoRDNVemg1UEFJQksKbFhnSENDak42a1Vrb2dEU29uTHhsZ1E9Ci0tLS0tRU5EIFBSSVZBVEUgS0VZLS0tLS0K'
JWT_PUBLIC_KEY='LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlJQklqQU5CZ2txaGtpRzl3MEJBUUVGQUFPQ0FROEFNSUlCQ2dLQ0FRRUF0VjNyNEhVT3VwQ0RxRHVKUkFpRgo4TVRsWkVmbnJFQlZSYXZ4SEdncmRkYk4wOWthMnBCQmtreFd3ZG0wTE1CK1VRK0hISDdXZzFQL1FsVS9jQTRzCmo1WjdENlZKRllUWkFyYS9ULzhnQ2x4Vzg4dUdER25PWEVULzFodkpLbUhPVTdibnlLeDc5VlZwalQzdTFRRkYKQmdyeWdTbWZXUWROeXp0L0tEd1BBQmRUaSt5Y0ZDSGRSaGNHVENST2VOcEtzN3BaNHNFNXFmb2pEODcyeHRENAo4ampvZnQrTDN3NDFnVTlHMWFHNFFmZ0d1cnkwOFJOQUo1ZkpQcDVTYWhmU2EydU53dG42SytycEs3MThocVVMCmVoYUtGZTl4ZW5OaU1RRytCMXBjbDRKWHZkZmNWZSswaXMvOEs0ZlFpM0d3a0FOT213OHNrMFcvNllPMGdFM1UKVFFJREFRQUIKLS0tLS1FTkQgUFVCTElDIEtFWS0tLS0tCg=='

print_env() {
  cat <<ENV
DATABASE_URL=postgresql://user:password@127.0.0.1:$PG_PORT/go_ts_test?sslmode=disable
PORT=7101
APP_ENV=test
NODE_ENV=test
CACHE_DRIVER=memory
PUBSUB_DRIVER=memory
QUEUE_DRIVER=memory
JWT_PRIVATE_KEY=$JWT_PRIVATE_KEY
JWT_PUBLIC_KEY=$JWT_PUBLIC_KEY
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

  echo "waiting for postgres..."
  for _ in $(seq 1 60); do
    "$DOCKER" exec "$PG" pg_isready -U user -d go_ts_test >/dev/null 2>&1 && break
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
  "$DOCKER" rm -f -v "$PG" "$MINIO" "$MAIL" >/dev/null 2>&1 || true
  "$DOCKER" network rm "$NET" >/dev/null 2>&1 || true
  echo "stack removed"
}

case "${1:-}" in
  up) up ;;
  env) print_env ;;
  down) down ;;
  *) echo "usage: $0 up|env|down" >&2; exit 2 ;;
esac
