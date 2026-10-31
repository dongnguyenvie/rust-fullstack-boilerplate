# syntax=docker/dockerfile:1
# Go API image: cmd/api (HTTP + in-process queue workers), cmd/worker (queue workers only, for a
# shared queue driver), goose and the migrations, cmd/seed. Build from the repo root:
#
#   docker build -f apps/api/Dockerfile -t go-ts-boilerplate-api .
#
# Run:     docker run --env-file apps/api/.env -p 7001:7001 go-ts-boilerplate-api
# Worker:  docker run --env-file apps/api/.env go-ts-boilerplate-api /app/worker
# Migrate: docker run --env-file apps/api/.env go-ts-boilerplate-api /app/goose -dir /app/migrations postgres "$DATABASE_URL" up
# Seed:    docker run --env-file apps/api/.env go-ts-boilerplate-api /app/seed

# ---- mail templates: packages/email renders the Go templates the mailer embeds ----------------
FROM node:24-alpine AS email
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages ./packages
RUN pnpm install --frozen-lockfile --filter @repo/email... --ignore-scripts
RUN mkdir -p apps/api/component/mailer/templates/gen \
  && pnpm --filter @repo/email build \
  && pnpm --filter @repo/email export:go

# ---- build: static binaries -------------------------------------------------------------------
FROM golang:1.27-alpine AS build
WORKDIR /src
ENV CGO_ENABLED=0 GOFLAGS=-trimpath
# The module and build caches are BuildKit cache mounts: a source change rebuilds only the packages
# it touches. CI keeps them between runs (.github/workflows/api-image.yml, buildkit-cache-dance).
# No separate `go mod download`: it would fetch the go.mod tool deps (golangci-lint) too.
COPY apps/api ./
COPY --from=email /repo/apps/api/component/mailer/templates/gen ./component/mailer/templates/gen
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    mkdir -p /out && go build -ldflags="-s -w" -o /out/ \
      ./cmd/api ./cmd/worker ./cmd/seed github.com/pressly/goose/v3/cmd/goose

# ---- runtime: distroless (CA certificates and tzdata, no shell), non-root ----------------------
FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=build /out/ /app/
COPY apps/api/migrations /app/migrations
ENV PORT=7001
EXPOSE 7001
USER nonroot:nonroot
ENTRYPOINT []
CMD ["/app/api"]
