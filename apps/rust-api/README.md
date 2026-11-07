# rust-api

Rust API of the boilerplate: a Cargo workspace ported from the Go API (`apps/api`), one module at a
time. Layout, libraries and dependency rules: plan RB-1 *Design*
(`apps/specs/specs/tasks/rb-001-261107-1630-rust-api-foundation/plan.md`).

Crate names are `rb_<group>_<name>`: `rb_bin_*` (bins), `rb_kernel_*`, `rb_infra_*`, `rb_mod_*`,
`rb_app`. Dependencies are pinned once, exact, in `Cargo.toml` `[workspace.dependencies]`.

Commands (from the repo root): `pnpm check:rust` (fmt, clippy, check), `pnpm gates:rust`.
