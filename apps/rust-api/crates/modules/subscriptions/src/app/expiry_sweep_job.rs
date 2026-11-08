//! `subscriptions.expiry-sweep` (SUB-15, Go `biz/expire_subscriptions.go`): every 15 minutes the
//! current entitlements past their end are refreshed from the store, or expired when the store
//! cannot be asked.

use rb_infra_queue::{JobError, JobResult};
use rb_kernel_core::AppError;
use rb_kernel_core::enums::SubscriptionStore;

use super::{UseCases, store_err};
use crate::domain::constants::SWEEP_BATCH;
use crate::domain::{StoreTransaction, environment};

/// The outcome of a refresh: applied, a pending Play purchase (nothing to do), or a failure.
pub(crate) enum Refresh {
    Done,
    Pending,
}

impl UseCases {
    /// The job handler.
    pub async fn run_expiry_sweep(&self) -> JobResult {
        self.sweep_expired()
            .await
            .map(|_| ())
            .map_err(|e| JobError::Retry(e.to_string()))
    }

    /// Handles one batch; returns how many entitlements were due.
    pub async fn sweep_expired(&self) -> Result<usize, AppError> {
        let due = self
            .repo
            .due_entitlements(self.db.conn(), self.clock.now(), SWEEP_BATCH)
            .await?;
        for e in &due {
            let Some(tid) = &e.transaction_id else {
                continue;
            };
            if let Err(err) = self.expire(&e.user_id, tid).await {
                tracing::warn!(entitlement = %e.id, err = %err, "subscriptions: expiry failed");
            }
        }
        Ok(due.len())
    }

    async fn expire(&self, user_id: &str, transaction_id: &str) -> Result<(), AppError> {
        let Some(t) = self
            .repo
            .transaction_by_id(self.db.conn(), transaction_id)
            .await?
        else {
            return Ok(());
        };
        match self.refresh(&t).await {
            Ok(_) => return Ok(()),
            Err(err) => tracing::warn!(
                transaction = %t.original_transaction_id,
                err = %err,
                "subscriptions: refresh failed"
            ),
        }
        let before = self.ent.plan_from_database(self.db.conn(), user_id).await?;
        let mut tx = self.db.begin().await?;
        let r = async {
            self.repo
                .expire_transaction(tx.conn(), &t.id, self.clock.now())
                .await?;
            self.ent
                .after_change(
                    &mut tx,
                    user_id,
                    before,
                    Some(t.product_id.clone()),
                    Some(t.store.clone()),
                )
                .await
        }
        .await;
        match r {
            Ok(()) => Ok(tx.commit().await?),
            Err(e) => {
                let _ = tx.rollback().await;
                Err(e)
            }
        }
    }

    /// Asks the store for the transaction's state now and applies it (Go `refresh`).
    pub(crate) async fn refresh(&self, t: &StoreTransaction) -> Result<Refresh, AppError> {
        if t.store == SubscriptionStore::PlayStore.as_str() {
            let st = self
                .stores
                .google_play
                .subscription(&t.original_transaction_id)
                .await
                .map_err(store_err)?;
            if st.pending {
                return Ok(Refresh::Pending);
            }
            self.sync_play(&t.user_id, &st).await?;
            return Ok(Refresh::Done);
        }
        let st = self
            .stores
            .app_store
            .lookup(&t.original_transaction_id, environment(&t.environment))
            .await
            .map_err(store_err)?;
        self.apply(&t.user_id, SubscriptionStore::AppStore, &st)
            .await?;
        Ok(Refresh::Done)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: job: expiry sweep refreshes due entitlements from the store, expires them and publishes subscriptions.ended when the store cannot be asked, leaves a pending Play purchase alone"]
    fn expiry_sweep() {}
}
