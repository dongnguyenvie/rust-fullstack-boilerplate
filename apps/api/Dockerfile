# Go API image: cmd/api (HTTP + in-process queue workers), cmd/worker (queue workers only, for a
# shared queue driver), goose and the migrations, cmd/seed. Build from the repo root:
#
#   docker build -f apps/api/Dockerfile -t heart-flint-api .
#
# Run:     docker run --env-file apps/api/.env -p 7001:7001 heart-flint-api
# Worker:  docker run --env-file apps/api/.env heart-flint-api /app/worker
# Migrate: docker run --env-file apps/api/.env heart-flint-api /app/goose -dir /app/migrations postgres "$DATABASE_URL" up
# Seed:    docker run --env-file apps/api/.env heart-flint-api /app/seed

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
COPY apps/api/go.mod apps/api/go.sum ./
RUN go mod download
COPY apps/api ./
COPY --from=email /repo/apps/api/component/mailer/templates/gen ./component/mailer/templates/gen
RUN go build -ldflags="-s -w" -o /out/api ./cmd/api \
  && go build -ldflags="-s -w" -o /out/worker ./cmd/worker \
  && go build -ldflags="-s -w" -o /out/seed ./cmd/seed \
  && go build -ldflags="-s -w" -o /out/goose github.com/pressly/goose/v3/cmd/goose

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
