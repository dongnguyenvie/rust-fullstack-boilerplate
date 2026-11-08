//! The App Store side (SUB-7, SUB-10, SUB-13, Go `biz/app_store.go`): verify a signed
//! transaction, restore, and apply the App Store Server Notifications v2.

use rb_infra_storeverify::AppNotification;
use rb_kernel_core::enums::{StoreTransactionStatus, SubscriptionStore};
use rb_kernel_core::{AppError, codes, ids};

use super::{MySubscription, UseCases, store_err};
use crate::domain::constants::{HANDLED_APP_STORE_NOTIFICATIONS, RESTORE_MAX};
use crate::domain::{StoreNotification, errors};

/// The member a purchase's account token names: none is invalid, another member is a 409.
pub(crate) fn owned_by(token: &str, user_id: &str) -> Result<(), AppError> {
    if token.is_empty() {
        return Err(errors::invalid_purchase());
    }
    if !token.eq_ignore_ascii_case(user_id) {
        return Err(errors::purchase_belongs_to_another_account());
    }
    Ok(())
}

/// Verifies up to [`RESTORE_MAX`] items (Go `restoreEach`): a failure of one purchase is skipped
/// unless the store is down or the server failed; when none was restored the first failure is
/// returned.
pub(crate) async fn restore_each<'a, F, Fut>(items: &'a [String], verify: F) -> Result<(), AppError>
where
    F: Fn(&'a str) -> Fut,
    Fut: Future<Output = Result<(), AppError>>,
{
    let mut first = None;
    let mut restored = 0;
    for item in items.iter().take(RESTORE_MAX) {
        match verify(item).await {
            Ok(()) => restored += 1,
            Err(e) => {
                if e.code() == codes::STORE_UNAVAILABLE || e.is_server_error() {
                    return Err(e);
                }
                first.get_or_insert(e);
            }
        }
    }
    match first {
        Some(e) if restored == 0 => Err(e),
        _ => Ok(()),
    }
}

impl UseCases {
    /// `verifyAppStorePurchase` (SUB-7).
    pub async fn verify_app_store_purchase(
        &self,
        user_id: &str,
        signed_transaction: &str,
    ) -> Result<MySubscription, AppError> {
        self.verify_app_store(user_id, signed_transaction).await?;
        self.my_subscription(user_id).await
    }

    pub(crate) async fn verify_app_store(
        &self,
        user_id: &str,
        signed: &str,
    ) -> Result<(), AppError> {
        let app = &self.stores.app_store;
        let t = app.verify_transaction(signed).await.map_err(store_err)?;
        owned_by(&t.app_account_token, user_id)?;
        let st = app.current_state(&t, "").await.map_err(store_err)?;
        self.apply(user_id, SubscriptionStore::AppStore, &st).await
    }

    /// `POST /v1/webhooks/app-store` (SUB-13): verified, recorded once, applied when its type
    /// changes a subscription.
    pub async fn handle_app_store_notification(
        &self,
        signed_payload: &str,
    ) -> Result<(), AppError> {
        let n = self
            .stores
            .app_store
            .verify_notification(signed_payload)
            .await
            .map_err(store_err)?;
        if n.notification_uuid.is_empty() || n.r#type.is_empty() {
            return Err(errors::invalid_purchase());
        }
        let now = self.clock.now();
        let mut row = StoreNotification {
            id: ids::new_string(),
            store: SubscriptionStore::AppStore.as_str().to_string(),
            notification_id: n.notification_uuid.clone(),
            r#type: n.r#type.clone(),
            subtype: (!n.subtype.is_empty()).then(|| n.subtype.clone()),
            payload: n.raw.clone(),
            received_at: now,
            processed_at: None,
            created_at: now,
        };
        if !self.claim_notification(&mut row).await? {
            return Ok(());
        }
        if HANDLED_APP_STORE_NOTIFICATIONS.contains(&n.r#type.as_str()) {
            self.apply_app_store_notification(&n).await?;
        }
        Ok(self
            .repo
            .mark_notification_processed(self.db.conn(), &row.id, self.clock.now())
            .await?)
    }

    async fn apply_app_store_notification(&self, n: &AppNotification) -> Result<(), AppError> {
        if n.signed_transaction_info.is_empty() {
            return Ok(());
        }
        let app = &self.stores.app_store;
        let t = app
            .verify_transaction(&n.signed_transaction_info)
            .await
            .map_err(store_err)?;
        let original = if t.original_transaction_id.is_empty() {
            t.transaction_id.clone()
        } else {
            t.original_transaction_id.clone()
        };
        if original.is_empty() {
            return Ok(());
        }
        let existing = self
            .repo
            .transaction_by_original(
                self.db.conn(),
                SubscriptionStore::AppStore.as_str(),
                &original,
            )
            .await?;
        let user_id = match existing {
            Some(e) => e.user_id,
            None => self.user_from_account_token(&t.app_account_token).await?,
        };
        if user_id.is_empty() {
            tracing::warn!(
                notification = %n.notification_uuid,
                transaction = %original,
                "subscriptions: notification for no member"
            );
            return Ok(());
        }
        let mut st = app
            .current_state(&t, &n.signed_renewal_info)
            .await
            .map_err(store_err)?;
        let now = self.clock.now();
        if n.r#type == "REFUND" || n.r#type == "REVOKE" {
            st.status = StoreTransactionStatus::Revoked;
            st.revoked_at.get_or_insert(now);
        } else if n.r#type == "DID_FAIL_TO_RENEW"
            && n.subtype != "GRACE_PERIOD"
            && st.status == StoreTransactionStatus::Active
            && st.expires_at <= now
        {
            st.status = StoreTransactionStatus::OnHold;
        }
        self.apply(&user_id, SubscriptionStore::AppStore, &st).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: verify_app_store_purchase: a forged JWS is INVALID_PURCHASE, no app account token is INVALID_PURCHASE, another member's token is 409, a valid one grants PREMIUM and answers mySubscription"]
    fn verify_app_store_purchase_cases() {}

    #[test]
    #[ignore = "test ticket: handle_app_store_notification records a notification once (a replay is a no-op), applies only the handled types, REFUND / REVOKE revoke, DID_FAIL_TO_RENEW without GRACE_PERIOD past expiry puts the purchase ON_HOLD, a notification for no member is recorded and skipped"]
    fn app_store_notifications() {}

    #[test]
    #[ignore = "test ticket: restore_each verifies at most 20 items, skips 4xx failures, stops on STORE_UNAVAILABLE or a 5xx, and returns the first failure only when none was restored"]
    fn restore_each_rules() {}
}
