//! `rb_bin_cli`: the tooling subcommands (ENG-584).
//!
//! - `openapi`: prints the OpenAPI 3.1 document of every module as YAML. The app is built on the
//!   offline runtime (memory drivers, lazy pool): no database, no network (`pnpm --filter rust-api
//!   openapi` writes it to `openapi.yaml`).
//! - `seed`: runs every module's seeder in module order (needs the database; no module seeds yet).

use std::io::Write;

use anyhow::Context;

const USAGE: &str = "usage: rb_bin_cli <command>\n\ncommands:\n  openapi  print the OpenAPI document (YAML)\n  seed     run every module's seeder";

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let cmd = std::env::args().nth(1).unwrap_or_default();
    match cmd.as_str() {
        "openapi" => openapi(),
        "seed" => seed().await,
        _ => {
            eprintln!("{USAGE}");
            std::process::exit(2);
        }
    }
}

fn openapi() -> anyhow::Result<()> {
    let doc = rb_app::document()?;
    let yaml =
        rb_kernel_http::openapi::to_yaml(&doc).map_err(|e| anyhow::anyhow!("openapi: {e}"))?;
    std::io::stdout().lock().write_all(yaml.as_bytes())?;
    Ok(())
}

async fn seed() -> anyhow::Result<()> {
    let cfg = rb_kernel_config::Config::load().context("config")?;
    let _guard = rb_app::init_observability(&cfg)?;
    rb_app::seed(cfg).await?;
    Ok(())
}
