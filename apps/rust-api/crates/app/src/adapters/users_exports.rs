//! `rb_mod_users` consumes the files each module adds to the data export (ACC-141, ENG-583): one
//! slot per module, empty until the module is ported.

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_safety::SafetyProvider;
use rb_mod_subscriptions::SubscriptionsProvider;
use rb_mod_users::{ExportRecord, Exports, PhotosExport, SafetyExport};
use serde_json::{Value, json};

use super::UsersPhotos;

/// The photos, safety and subscriptions parts through their providers; empty files until the other modules are
/// ported.
pub struct UsersExports {
    photos: UsersPhotos,
    safety: SafetyProvider,
    subscriptions: SubscriptionsProvider,
}

impl UsersExports {
    pub fn new(deps: &Deps) -> Self {
        Self {
            photos: UsersPhotos::new(deps),
            safety: rb_mod_safety::provider(deps),
            subscriptions: rb_mod_subscriptions::provider(deps),
        }
    }
}

#[async_trait]
impl Exports for UsersExports {
    async fn photos(&self, user_id: &str) -> Result<PhotosExport, AppError> {
        self.photos.export(user_id).await
    }

    // TODO(RB-7.5): the messages the member sent, through the chats port.
    async fn messages(&self, _user_id: &str) -> Result<Vec<ExportRecord>, AppError> {
        Ok(Vec::new())
    }

    async fn safety(&self, user_id: &str) -> Result<SafetyExport, AppError> {
        let data = self.safety.export(user_id).await?;
        let blocks = data
            .blocks
            .into_iter()
            .map(|b| ExportRecord {
                row: json!({ "at": b.at }),
                key: b.blocked_id.clone(),
                ref_id: b.blocked_id,
            })
            .collect();
        let reports = data
            .reports
            .into_iter()
            .map(|r| ExportRecord {
                row: json!({
                    "reasons": r.reasons,
                    "details": r.details,
                    "context": r.context,
                    "status": r.status,
                    "at": r.at,
                }),
                key: r.reported_id.clone(),
                ref_id: r.reported_id,
            })
            .collect();
        Ok(SafetyExport { blocks, reports })
    }

    /// The store purchases and entitlements (Go `subscriptions.Export`).
    async fn subscriptions(&self, user_id: &str) -> Result<Value, AppError> {
        let e = self.subscriptions.export(user_id).await?;
        serde_json::to_value(e).map_err(AppError::internal)
    }

    // No notifications slot: the export has no notifications file (ACC-141, Go `export.go`); push
    // tokens and toggles are device settings, dropped on purge (RB-5.3).
}
