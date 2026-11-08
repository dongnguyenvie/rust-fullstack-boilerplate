//! `rb_mod_support` asks which staff role grants a permission (ENG-583, Go `adapters_support.go`).

use rb_kernel_core::enums::PermissionKey;
use rb_mod_support::app::Staff;

/// The role table of `packages/core` `ROLE_PERMISSIONS`, for the permissions the support
/// operations check.
// TODO(RB-4.1): answer from the admin module's role table once its provider exists.
pub struct SupportAdmin;

impl Staff for SupportAdmin {
    fn grants(&self, role: &str, permission: PermissionKey) -> bool {
        match permission {
            // Moderator and admin both hold the support permissions.
            PermissionKey::SupportRead | PermissionKey::SupportReply => {
                matches!(role, "moderator" | "admin")
            }
            _ => false,
        }
    }
}
