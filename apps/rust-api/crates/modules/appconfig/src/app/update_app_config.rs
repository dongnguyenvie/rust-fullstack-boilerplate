use rb_kernel_core::{AppError, codes};
use serde_json::{Value, json};

use super::cache::SETTINGS_KEY;
use super::{Meta, UseCases};
use crate::domain::{
    AUDIT_ACTION_CONFIG_UPDATE, AUDIT_ENTITY_APP_CONFIG, CONFIG_ROW_ID, Settings, SettingsChanges,
};

fn state(s: &Settings) -> Value {
    json!(s)
}

impl UseCases {
    /// Changes the settings (APP-21..28) and audits it; the public config reads the new value at
    /// once because the cached snapshot is dropped (Go `UpdateAppConfig`).
    pub async fn update_app_config(
        &self,
        actor_id: &str,
        changes: SettingsChanges,
        meta: Meta,
    ) -> Result<Settings, AppError> {
        if !changes.validate() {
            return Err(AppError::bad_request(codes::INVALID_VERSION, ""));
        }
        let before = self.settings().await?;
        let mut tx = self.db.begin().await.map_err(AppError::internal)?;
        let after = match self
            .repo
            .save_config(tx.conn(), &changes, actor_id)
            .await
            .map_err(AppError::internal)
        {
            Ok(row) => row,
            Err(e) => {
                let _ = tx.rollback().await;
                return Err(e);
            }
        };
        if let Err(e) = self
            .record(
                &mut tx,
                actor_id,
                AUDIT_ACTION_CONFIG_UPDATE,
                AUDIT_ENTITY_APP_CONFIG,
                CONFIG_ROW_ID,
                Some(state(&before)),
                Some(state(&after)),
                &meta,
            )
            .await
        {
            let _ = tx.rollback().await;
            return Err(e);
        }
        tx.commit().await.map_err(AppError::internal)?;
        let _ = self.cache.delete(&[SETTINGS_KEY]).await;
        Ok(after)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: unit: update_app_config refuses a non-semver version with INVALID_VERSION, null clears a field, absent leaves it, and the cache is dropped"]
    fn update_app_config_rules() {}

    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: repo: save_config writes updated_by_id and the audit row commits with the change"]
    fn update_app_config_audit() {}
}
