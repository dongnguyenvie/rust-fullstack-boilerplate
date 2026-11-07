//! `rb_bin_cli`: the tooling subcommands (ENG-584).
//!
//! - `openapi`: prints the OpenAPI 3.1 document as YAML, with no database and no network
//!   (`pnpm --filter rust-api openapi` writes it to `openapi.yaml`). Until the wiring phase
//!   (RB-1.15) the module list is empty: the document has the probes and the shared components.

use std::io::Write;

fn main() -> anyhow::Result<()> {
    let cmd = std::env::args().nth(1).unwrap_or_default();
    match cmd.as_str() {
        "openapi" => openapi(),
        _ => {
            eprintln!(
                "usage: rb_bin_cli <command>\n\ncommands:\n  openapi  print the OpenAPI document (YAML)"
            );
            std::process::exit(2);
        }
    }
}

fn openapi() -> anyhow::Result<()> {
    let doc = rb_kernel_http::router::document(Vec::new());
    let yaml =
        rb_kernel_http::openapi::to_yaml(&doc).map_err(|e| anyhow::anyhow!("openapi: {e}"))?;
    std::io::stdout().lock().write_all(yaml.as_bytes())?;
    Ok(())
}
