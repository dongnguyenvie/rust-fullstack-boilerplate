//! `rb_mod_admin` reads members for the console search and detail (ENG-583, Go
//! `adapters_admin.go`): one slot per providing module. None of the providers exists on this base,
//! so each answers the neutral value and names the phase that replaces it.

use std::sync::Arc;

use async_trait::async_trait;
use rb_kernel_core::{AppError, Page, PageInfo};
use rb_kernel_platform::Deps;
use rb_mod_admin::app::{Consumers, DetailSection, UserDirectory, UserListItem, UserSearch};
use rb_mod_subscriptions::SubscriptionsProvider;

/// The member directory of the console (users). The users module has no admin directory provider
/// yet (Go `users.Directory()`: search by id, report id, first name prefix, email, provider
/// subject; keyset on the id), so the search is empty and no member exists.
// TODO(users-admin-directory): adapt the users provider (search, exists, sections account / member
// / sessions) once `rb_mod_users` exposes it; auth identities and sessions come from `rb_mod_auth`.
pub struct AdminUsers;

#[async_trait]
impl UserDirectory for AdminUsers {
    async fn search(&self, _q: UserSearch) -> Result<Page<UserListItem>, AppError> {
        Ok(Page {
            data: Vec::new(),
            page_info: PageInfo {
                has_next_page: false,
                has_previous_page: false,
                start_cursor: None,
                end_cursor: None,
            },
        })
    }

    async fn exists(&self, _user_id: &str) -> Result<bool, AppError> {
        Ok(false)
    }
}

/// A detail section whose provider is not ported: an empty value under the Go section name.
struct Pending {
    name: &'static str,
    empty: serde_json::Value,
}

#[async_trait]
impl DetailSection for Pending {
    fn name(&self) -> &'static str {
        self.name
    }

    async fn load(
        &self,
        _user_id: &str,
        _can_see_private: bool,
    ) -> Result<serde_json::Value, AppError> {
        Ok(self.empty.clone())
    }
}

/// The `subscription` section (Go `subscriptionsport.Section`): plan, expiry and status.
struct SubscriptionSection(SubscriptionsProvider);

#[async_trait]
impl DetailSection for SubscriptionSection {
    fn name(&self) -> &'static str {
        "subscription"
    }

    async fn load(
        &self,
        user_id: &str,
        _can_see_private: bool,
    ) -> Result<serde_json::Value, AppError> {
        let s = self.0.admin_section(user_id).await?;
        serde_json::to_value(s).map_err(AppError::internal)
    }
}

/// The providers of `rb_mod_admin`: one section per module that owns member data.
pub fn consumers(deps: &Deps) -> Consumers {
    let list = || serde_json::json!([]);
    let slot = |name, empty| Arc::new(Pending { name, empty }) as Arc<dyn DetailSection>;
    Consumers {
        users: Arc::new(AdminUsers),
        sections: vec![
            // TODO(users-admin-directory): account, member, sessions (users / auth).
            slot("account", serde_json::Value::Null),
            slot("member", serde_json::Value::Null),
            slot("sessions", list()),
            // TODO(RB-7.3): photos.
            slot("photos", list()),
            // TODO(RB-7.6): sanctions, banList; TODO(RB-7.7): reports (moderation).
            slot("reports", serde_json::Value::Null),
            slot("sanctions", list()),
            slot("banList", serde_json::Value::Null),
            // TODO(RB-7.5): chat stats (chats B, admin counts).
            slot("chat", serde_json::Value::Null),
            Arc::new(SubscriptionSection(rb_mod_subscriptions::provider(deps))),
        ],
    }
}
