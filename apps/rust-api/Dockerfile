# syntax=docker/dockerfile:1
# Build context: apps/rust-api. Builds the api, worker and cli binaries.
# The mail templates are embedded in the binaries at build time (ENG-600): export them into the
# context first (`pnpm generate`, or `pnpm --filter @repo/email build && pnpm --filter @repo/email
# export:rust`); the build stops when they are missing instead of shipping an API that cannot mail.
FROM rust:slim AS chef
RUN cargo install cargo-chef --locked
WORKDIR /app

FROM chef AS planner
COPY . .
RUN cargo chef prepare --recipe-path recipe.json

FROM chef AS builder
RUN apt-get update && apt-get install -y --no-install-recommends pkg-config cmake libheif-dev && rm -rf /var/lib/apt/lists/*
COPY --from=planner /app/recipe.json recipe.json
RUN cargo chef cook --release --recipe-path recipe.json
COPY . .
RUN test -s crates/infra/mailer/templates/gen/manifest.json || { \
      echo "mail templates not exported: run 'pnpm --filter @repo/email export:rust' before docker build (ENG-600)" >&2; \
      exit 1; }
RUN cargo build --release -p rb_bin_api -p rb_bin_worker -p rb_bin_cli --features rb_infra_imageproc/heic

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends libheif1 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/target/release/rb_bin_api /usr/local/bin/api
COPY --from=builder /app/target/release/rb_bin_worker /usr/local/bin/worker
COPY --from=builder /app/target/release/rb_bin_cli /usr/local/bin/cli
EXPOSE 7001
ENTRYPOINT ["/usr/local/bin/api"]
