//! `rb_mod_admin_port`: the staff RBAC table and the permission check every admin handler runs
//! (Go `internal/enum/rbac.go` and `middleware/auth.go` `permitted`; admin.md RBAC, ACC-80..).
//!
//! The table is the only source of staff authority: a role grants a fixed list of
//! [`PermissionKey`]s and admin is a strict superset of moderator. A handler of another module
//! (RB-5, RB-7) takes `AdminAuth`, then calls [`require_permissions`] with its `operationId`; on a
//! refusal it writes the [`Denied::after_state`] row (action [`ACTION_PERMISSION_DENIED`], entity
//! [`ENTITY_ADMIN_ACCOUNT`]) through its audit writer, as Go `auditDenied`, and answers the error.

use rb_kernel_core::enums::{PermissionKey, RoleName};
use rb_kernel_core::{AppError, codes};

/// Audit action of a refused staff call (Go `auditDenied`).
pub const ACTION_PERMISSION_DENIED: &str = "permission_denied";
/// Audit entity type of staff accounts (Go `model.EntityAdminAccount`).
pub const ENTITY_ADMIN_ACCOUNT: &str = "AdminAccount";

const MODERATOR: &[PermissionKey] = &[
    PermissionKey::UserRead,
    PermissionKey::UserWarn,
    PermissionKey::UserSuspend,
    PermissionKey::ReportRead,
    PermissionKey::ReportResolve,
    PermissionKey::FlagReview,
    PermissionKey::EvidenceRead,
    PermissionKey::BanListRead,
    PermissionKey::SupportRead,
    PermissionKey::SupportReply,
    PermissionKey::SubscriptionRead,
    PermissionKey::MetricsRead,
];

const ADMIN: &[PermissionKey] = &[
    PermissionKey::UserRead,
    PermissionKey::UserWarn,
    PermissionKey::UserSuspend,
    PermissionKey::ReportRead,
    PermissionKey::ReportResolve,
    PermissionKey::FlagReview,
    PermissionKey::EvidenceRead,
    PermissionKey::BanListRead,
    PermissionKey::SupportRead,
    PermissionKey::SupportReply,
    PermissionKey::SubscriptionRead,
    PermissionKey::MetricsRead,
    PermissionKey::UserReadPrivate,
    PermissionKey::UserBan,
    PermissionKey::UserRestore,
    PermissionKey::BanListWrite,
    PermissionKey::RevenueRead,
    PermissionKey::AuditRead,
    PermissionKey::AppConfigWrite,
    PermissionKey::AdminWrite,
    PermissionKey::CampaignWrite,
];

/// The role of a stored name; `None` for an unknown one (which grants nothing).
pub fn role(name: &str) -> Option<RoleName> {
    RoleName::ALL.iter().copied().find(|r| r.as_str() == name)
}

/// The permissions `role` grants, in Go's order (`RolePermissions`).
pub fn role_permissions(role: RoleName) -> &'static [PermissionKey] {
    match role {
        RoleName::Moderator => MODERATOR,
        RoleName::Admin => ADMIN,
    }
}

/// The permissions of a stored role name, as strings (the `permissions` of `adminMe`).
pub fn permission_names(role_name: &str) -> Vec<String> {
    role(role_name)
        .map(role_permissions)
        .unwrap_or_default()
        .iter()
        .map(|p| p.as_str().to_owned())
        .collect()
}

/// Whether the stored role name grants `perm` (Go `RoleName.Grants`).
pub fn grants(role_name: &str, perm: PermissionKey) -> bool {
    role(role_name).is_some_and(|r| role_permissions(r).contains(&perm))
}

/// A refused staff call: what the caller audits before answering [`Denied::error`].
#[derive(Debug, Clone, PartialEq)]
pub struct Denied {
    pub operation: String,
    pub required: Vec<String>,
}

impl Denied {
    /// The `after_state` of the `permission_denied` audit row (Go `{operation, required}`).
    pub fn after_state(&self) -> serde_json::Value {
        serde_json::json!({ "operation": self.operation, "required": self.required })
    }

    /// 403 `PERMISSION_REQUIRED` (Go `apperror.Forbidden(CodePermissionRequired, "")`).
    pub fn error(&self) -> AppError {
        AppError::forbidden(codes::PERMISSION_REQUIRED, "")
    }
}

/// Ok when `role_name` grants every one of `perms`, otherwise the [`Denied`] to audit (Go
/// `permitted`: every permission is required).
pub fn require_permissions(
    role_name: &str,
    operation: &str,
    perms: &[PermissionKey],
) -> Result<(), Denied> {
    if perms.iter().all(|p| grants(role_name, *p)) {
        return Ok(());
    }
    Err(Denied {
        operation: operation.to_owned(),
        required: perms.iter().map(|p| p.as_str().to_owned()).collect(),
    })
}

/// A staff action for `rb_mod_admin`'s `AuditProvider` to record in the audit log (Go `audit.Event` as the other modules fill it):
/// support close, campaigns, moderation. The actor is the signed-in staff account.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct StaffAction {
    /// The staff account that acted (uuid text).
    pub actor_id: String,
    /// An action value such as `user.ban` (the Go action names).
    pub action: String,
    pub entity_type: String,
    pub entity_id: Option<String>,
    /// The member the action is about (uuid text), when there is one.
    pub target_user_id: Option<String>,
    pub before: Option<serde_json::Value>,
    pub after: Option<serde_json::Value>,
    pub request_id: Option<String>,
    /// Raw; hashed before it is stored.
    pub ip: Option<String>,
    /// Raw; hashed before it is stored.
    pub user_agent: Option<String>,
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: role_permissions equals packages/core ROLE_PERMISSIONS (admin a strict superset of moderator)"]
    fn rbac_table_matches_core() {}

    #[test]
    #[ignore = "test ticket: unit: require_permissions refuses an unknown role and any missing permission with PERMISSION_REQUIRED"]
    fn require_permissions_rules() {}
}
