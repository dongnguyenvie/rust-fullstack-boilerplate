---
title: BP-2.1 Rename apps/api to apps/go-api everywhere
id: BP-2.1
kind: phase
plan: BP-2
status: todo
area: infra
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 1
---

# BP-2.1 Rename apps/api to apps/go-api everywhere

Plan: [BP-2](./plan)

## Goal

The repo has no `apps/api`: the Go API lives in `apps/go-api`, its pnpm package is `go-api`, and every script, gate, config, CI line, doc and spec path names the new folder and filter. Nothing else changes; `pnpm typecheck:all` is green.

## Spec

ENG-530, ENG-532, ENG-536; plan *Decisions* (Go module name `api` stays).

## Files owned

- Modify: `git mv apps/api apps/go-api`; `apps/go-api/package.json` `name` → `go-api`; every `--filter api` (root `package.json`, `apps/*/package.json`, `scripts/**`, `packages/**`, docs, spec, `CLAUDE.md`, `AGENTS.md`, `packages/repo-skills/**` incl. `tasks.config.json` toolchain line); every `apps/api` path and `../api/` relative path (`apps/web/orval.config.ts`, `apps/mobile/orval.config.ts`, `packages/email` export target, `packages/core`, `scripts/gen/**`, `scripts/check-*.mjs`, `scripts/setup.mjs`, `scripts/e2e-web/**`, `scripts/strip-terms.mjs`, `.ls-lint.yml`, `.gitignore`, `.dockerignore`, `.prettierignore`, `.gitattributes`, `docker-compose.*`, `.github/workflows/api-image.yml` (paths only; the image name stays), `apps/go-api/Dockerfile` comments and build context lines, `apps/specs/**`), `pnpm-lock.yaml` (regenerate the importer key with `pnpm install`).
- Do not touch Go code, the Go module name in `go.mod`, or rule text beyond paths.

## Steps

1. `git mv apps/api apps/go-api`, rename the package, then `git grep -nE 'apps/api\b|--filter api\b|\.\./api/|filter=api\b'` and fix every hit (perl in place is fine; read each hit in the spec and docs: `api` as a word in prose stays). Also grep for `'api'` workspace names in scripts (e.g. `pnpm --filter`, `turbo --filter`, `cwd: 'apps/api'`).
2. `pnpm install` (lockfile importer moves), `pnpm generate`.
3. The generated paths (`apps/go-api/openapi.yaml`, mailer `templates/gen`) still match `.gitignore` and `scripts/check-generated.mjs`.
4. Gates below. Note in *Notes* any hit you left on purpose.

Always: commit on `task/bp-2-1` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] `git grep -nE 'apps/api\b|--filter api\b'` prints nothing (except plan files of BP-1 history, which keep their text).
- [ ] `pnpm generate` writes `apps/go-api/openapi.yaml` and both Orval outputs.

## Gates

- [ ] `pnpm typecheck:all`, `pnpm gates:infra`, `pnpm lint:spec`, `pnpm check:docs`, `pnpm format:check`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.1 blocked`, never done.

## Notes

## Log
