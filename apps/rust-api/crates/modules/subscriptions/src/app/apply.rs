//! Applies what a store reports to the member's transaction and entitlement (SUB-7, SUB-8,
//! SUB-11, Go `biz/apply_subscription.go`).

use rb_infra_storeverify::Subscription;
use rb_kernel_core::enums::{
    EntitlementSource, StoreTransactionStatus, SubscriptionStore, SubscriptionTier,
};
use rb_kernel_core::{AppError, ids};
use rb_kernel_db::{ConstraintKind, DbError, Tx};

use super::UseCases;
use crate::domain::{Entitlement, StoreTransaction, catalog, entitlement_of, errors};

/// A write that lost a race on the (store, original transaction) key, or another failure.
enum WriteError {
    Duplicate,
    Other(AppError),
}

impl From<DbError> for WriteError {
    fn from(e: DbError) -> Self {
        if e.constraint_kind() == Some(ConstraintKind::Unique) {
            Self::Duplicate
        } else {
            Self::Other(e.into())
        }
    }
}

impl From<AppError> for WriteError {
    fn from(e: AppError) -> Self {
        Self::Other(e)
    }
}

impl From<WriteError> for AppError {
    fn from(e: WriteError) -> Self {
        match e {
            // A second duplicate: the row exists, so the retry should have found it.
            WriteError::Duplicate => AppError::internal("subscriptions: duplicate transaction"),
            WriteError::Other(e) => e,
        }
    }
}

impl UseCases {
    /// Records `st` for the member in one transaction, then publishes the plan change (Go
    /// `Apply`). An unknown product is refused; a purchase bound to another member is a 409.
    pub(crate) async fn apply(
        &self,
        user_id: &str,
        store: SubscriptionStore,
        st: &Subscription,
    ) -> Result<(), AppError> {
        let product = catalog::product(&st.product_id).ok_or_else(errors::unknown_product)?;
        let before = self.ent.plan_from_database(self.db.conn(), user_id).await?;
        let mut tx = self.db.begin().await?;
        match self
            .apply_in(&mut tx, user_id, store, st, product.tier, before)
            .await
        {
            Ok(()) => Ok(tx.commit().await?),
            Err(e) => {
                let _ = tx.rollback().await;
                Err(e)
            }
        }
    }

    async fn apply_in(
        &self,
        tx: &mut Tx<'_>,
        user_id: &str,
        store: SubscriptionStore,
        st: &Subscription,
        plan: SubscriptionTier,
        before: SubscriptionTier,
    ) -> Result<(), AppError> {
        match self.write(tx, user_id, store, st, plan).await {
            Err(WriteError::Duplicate) => self.write(tx, user_id, store, st, plan).await?,
            r => r?,
        }
        self.ent
            .after_change(
                tx,
                user_id,
                before,
                Some(st.product_id.clone()),
                Some(store.as_str().to_string()),
            )
            .await
    }

    /// One attempt, in a savepoint so a lost race rolls back alone (Go `write`).
    async fn write(
        &self,
        tx: &mut Tx<'_>,
        user_id: &str,
        store: SubscriptionStore,
        st: &Subscription,
        plan: SubscriptionTier,
    ) -> Result<(), WriteError> {
        let mut sp = tx.nested().await?;
        match self.write_rows(&mut sp, user_id, store, st, plan).await {
            Ok(()) => Ok(sp.commit().await?),
            Err(e) => {
                let _ = sp.rollback().await;
                Err(e)
            }
        }
    }

    async fn write_rows(
        &self,
        tx: &mut Tx<'_>,
        user_id: &str,
        store: SubscriptionStore,
        st: &Subscription,
        plan: SubscriptionTier,
    ) -> Result<(), WriteError> {
        let now = self.clock.now();
        let end = match st.status {
            StoreTransactionStatus::Grace => st.grace_expires_at.unwrap_or(st.expires_at),
            StoreTransactionStatus::Revoked => st.revoked_at.unwrap_or(now),
            _ => st.expires_at,
        };
        let payload = match &st.payload {
            serde_json::Value::Null => serde_json::json!({}),
            v => v.clone(),
        };
        let existing = self
            .repo
            .transaction_by_original(tx.conn(), store.as_str(), &st.original_transaction_id)
            .await
            .map_err(AppError::from)?;
        if let Some(t) = &existing
            && t.user_id != user_id
        {
            return Err(errors::purchase_belongs_to_another_account().into());
        }
        let create = existing.is_none();
        let mut t = existing.unwrap_or_else(|| StoreTransaction {
            id: ids::new_string(),
            user_id: user_id.to_string(),
            store: store.as_str().to_string(),
            original_transaction_id: st.original_transaction_id.clone(),
            product_id: String::new(),
            transaction_id: String::new(),
            environment: String::new(),
            purchased_at: now,
            expires_at: now,
            auto_renew: false,
            status: String::new(),
            revoked_at: None,
            is_trial: false,
            offer_type: None,
            payload: serde_json::json!({}),
            created_at: now,
            updated_at: now,
        });
        t.product_id = st.product_id.clone();
        t.transaction_id = st.transaction_id.clone();
        t.environment = st.environment.as_str().to_string();
        t.purchased_at = st.purchased_at;
        t.expires_at = st.expires_at;
        t.auto_renew = st.auto_renew;
        t.status = st.status.as_str().to_string();
        t.revoked_at = st.revoked_at;
        t.is_trial = st.is_trial;
        t.offer_type = st.offer_type.map(|o| o.as_str().to_string());
        t.payload = payload;
        t.updated_at = now;
        if create {
            self.repo.create_transaction(tx.conn(), &t).await?;
        } else {
            self.repo
                .update_transaction(tx.conn(), &t)
                .await
                .map_err(AppError::from)?;
        }
        self.repo
            .upsert_store_entitlement(
                tx.conn(),
                &Entitlement {
                    id: ids::new_string(),
                    user_id: user_id.to_string(),
                    plan: plan.as_str().to_string(),
                    transaction_id: Some(t.id.clone()),
                    source: EntitlementSource::Store.as_str().to_string(),
                    starts_at: st.purchased_at,
                    expires_at: end,
                    status: entitlement_of(st.status).as_str().to_string(),
                    created_at: now,
                    updated_at: now,
                },
            )
            .await
            .map_err(AppError::from)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: apply refuses an unknown product (UNKNOWN_PRODUCT) and a purchase bound to another member (409), creates then updates one transaction and one entitlement per purchase, ends GRACE at grace_expires_at and REVOKED at revoked_at or now"]
    fn apply_rows() {}

    #[test]
    #[ignore = "test ticket: apply retries once when a concurrent verify created the same (store, original transaction) first"]
    fn apply_duplicate_retry() {}
}
