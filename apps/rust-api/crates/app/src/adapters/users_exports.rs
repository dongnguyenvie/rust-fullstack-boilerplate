//! `rb_mod_users` consumes the files each module adds to the data export (ACC-141, ENG-583): one
//! slot per module, empty until the module is ported.

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_users::{ExportRecord, Exports, PhotosExport, SafetyExport};
use serde_json::{Value, json};

use super::UsersPhotos;

/// The photos part through the photos provider; empty files until the other modules are ported.
pub struct UsersExports {
    photos: UsersPhotos,
}

impl UsersExports {
    pub fn new(deps: &Deps) -> Self {
        Self {
            photos: UsersPhotos::new(deps),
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

    // TODO(RB-7.2): the blocks and reports the member made, through the safety port.
    async fn safety(&self, _user_id: &str) -> Result<SafetyExport, AppError> {
        Ok(SafetyExport::default())
    }

    // TODO(RB-7.8): the store purchases and entitlements, through the subscriptions port.
    async fn subscriptions(&self, _user_id: &str) -> Result<Value, AppError> {
        Ok(json!({ "transactions": [], "entitlements": [] }))
    }

    // No notifications slot: the export has no notifications file (ACC-141, Go `export.go`); push
    // tokens and toggles are device settings, dropped on purge (RB-5.3).
}
