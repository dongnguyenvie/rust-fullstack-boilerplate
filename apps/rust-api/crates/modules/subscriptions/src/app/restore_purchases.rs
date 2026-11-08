//! `restorePurchases` (SUB-10): Settings > Restore purchases; purchases that fail or belong to
//! someone else are skipped.

use rb_kernel_core::AppError;
use rb_kernel_core::enums::SubscriptionStore;

use super::app_store::restore_each;
use super::{MySubscription, UseCases};

impl UseCases {
    /// `restorePurchases`: the signed transactions on the App Store, the purchase tokens on Play.
    pub async fn restore_purchases(
        &self,
        user_id: &str,
        store: SubscriptionStore,
        signed_transactions: &[String],
        purchase_tokens: &[String],
    ) -> Result<MySubscription, AppError> {
        match store {
            SubscriptionStore::AppStore => {
                restore_each(signed_transactions, |s| self.verify_app_store(user_id, s)).await?
            }
            SubscriptionStore::PlayStore => {
                restore_each(purchase_tokens, |t| self.verify_play(user_id, "", t)).await?
            }
        }
        self.my_subscription(user_id).await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: restore_purchases restores the App Store transactions or the Play tokens, skips another member's purchase and answers mySubscription"]
    fn restore_purchases_cases() {}
}
