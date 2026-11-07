//! The `/readyz` checks of the process (ENG-599): the database and the cache answer.

use std::sync::Arc;

use rb_kernel_db::Db;
use rb_kernel_http::{CheckFuture, ReadyCheck};

/// Postgres hands out a connection.
pub(crate) struct DbCheck(pub Db);

impl ReadyCheck for DbCheck {
    fn name(&self) -> &'static str {
        "db"
    }

    fn ping(&self) -> CheckFuture<'_> {
        Box::pin(async move {
            self.0
                .pool()
                .acquire()
                .await
                .map(drop)
                .map_err(|e| e.to_string())
        })
    }
}

/// The cache answers a read.
pub(crate) struct CacheCheck(pub Arc<dyn rb_infra_cache::Cache>);

impl ReadyCheck for CacheCheck {
    fn name(&self) -> &'static str {
        "cache"
    }

    fn ping(&self) -> CheckFuture<'_> {
        Box::pin(async move {
            self.0
                .get("readyz")
                .await
                .map(drop)
                .map_err(|e| e.to_string())
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: /readyz is 503 with Postgres down and 200 once it answers"]
    fn readyz_follows_db() {}
}
