//! Port inventory (RB-7.11, ENG-441, ENG-570): every Go job name, event topic and (when the
//! generated `apps/api/openapi.yaml` exists) operation id has a Rust twin of the same name. Names
//! are read from the Go source by regex-free line scans; the Rust side is the crates' own source.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

fn repo() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../..")
}

fn walk(dir: &Path, ext: &str, out: &mut Vec<PathBuf>) {
    let Ok(rd) = fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let p = e.path();
        let name = e.file_name().to_string_lossy().into_owned();
        if p.is_dir() {
            if name != "node_modules" && name != "target" && name != "tests" {
                walk(&p, ext, out);
            }
        } else if name.ends_with(ext) && !name.ends_with("_test.go") {
            out.push(p);
        }
    }
}

fn read_all(dir: PathBuf, ext: &str) -> String {
    let mut files = Vec::new();
    walk(&dir, ext, &mut files);
    files
        .iter()
        .filter_map(|f| fs::read_to_string(f).ok())
        .collect::<Vec<_>>()
        .join("\n")
}

/// Values of `JobX = "…"` / `TopicX = "…"` constants in the Go API.
fn go_names(prefix: &str) -> BTreeSet<String> {
    let src = read_all(repo().join("apps/api"), ".go");
    let mut out = BTreeSet::new();
    for line in src.lines() {
        let l = line.trim();
        if !l.starts_with(prefix) {
            continue;
        }
        let Some((lhs, rhs)) = l.split_once('=') else {
            continue;
        };
        if lhs.trim().contains(' ') || !rhs.trim().starts_with('"') {
            continue;
        }
        let v = rhs.trim().trim_start_matches('"');
        if let Some(end) = v.find('"') {
            out.insert(v[..end].to_owned());
        }
    }
    out
}

/// The Go API was removed from the repo (RB-2.4); the inventory has nothing to read without it.
fn go_api_present() -> bool {
    repo().join("apps/api/module").is_dir()
}

fn rust_source() -> String {
    read_all(repo().join("apps/rust-api/crates"), ".rs")
}

fn missing(names: &BTreeSet<String>, rust: &str) -> Vec<String> {
    names
        .iter()
        .filter(|n| !rust.contains(&format!("\"{n}\"")))
        .cloned()
        .collect()
}

#[test]
fn every_go_job_name_is_registered_in_rust() {
    if !go_api_present() {
        eprintln!("skipped: apps/api (Go) is removed, nothing to compare");
        return;
    }
    let jobs = go_names("Job");
    assert!(jobs.len() >= 15, "Go jobs not found: {jobs:?}");
    // Rust job kinds follow ENG-102 (`<module>.<kebab-name>`); RB-4.9 closed the admin pair as a
    // wrong ticket and RB-7.6 named the moderation ones. Every other Go name is kept as is.
    let renamed: std::collections::BTreeMap<&str, &str> = [
        ("admin.metrics.daily", "admin.metrics-daily"),
        ("admin.metrics.backfill", "admin.metrics-backfill"),
        ("moderation-end-suspension", "moderation.end-suspension"),
        (
            "moderation-sweep-suspensions",
            "moderation.sweep-suspension",
        ),
        ("moderation-sweep-claims", "moderation.sweep-claims"),
    ]
    .into();
    let jobs: BTreeSet<String> = jobs
        .into_iter()
        .map(|j| renamed.get(j.as_str()).map_or(j, |r| (*r).to_owned()))
        .collect();
    let gone = missing(&jobs, &rust_source());
    assert!(gone.is_empty(), "Go jobs without a Rust twin: {gone:?}");
}

#[test]
fn every_go_topic_is_declared_in_rust() {
    if !go_api_present() {
        eprintln!("skipped: apps/api (Go) is removed, nothing to compare");
        return;
    }
    let topics = go_names("Topic");
    assert!(topics.len() >= 12, "Go topics not found: {topics:?}");
    let gone = missing(&topics, &rust_source());
    assert!(gone.is_empty(), "Go topics without a Rust twin: {gone:?}");
}

#[test]
fn every_openapi_operation_id_is_in_rust() {
    let Ok(yaml) = fs::read_to_string(repo().join("apps/api/openapi.yaml")) else {
        eprintln!("skipped: apps/api/openapi.yaml not generated (pnpm generate)");
        return;
    };
    let ids: BTreeSet<String> = yaml
        .lines()
        .filter_map(|l| l.trim().strip_prefix("operationId:"))
        .map(|v| v.trim().trim_matches('"').to_owned())
        .collect();
    assert!(ids.len() >= 100, "operation ids not found: {}", ids.len());
    let gone = missing(&ids, &rust_source());
    assert!(gone.is_empty(), "operations without a Rust twin: {gone:?}");
}
