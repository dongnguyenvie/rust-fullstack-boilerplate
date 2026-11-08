//! `rb_mod_support` asks which staff role grants a permission (ENG-583, Go `adapters_support.go`).

use rb_kernel_core::enums::PermissionKey;
use rb_mod_support::app::Staff;

/// Answers from the admin module's role table (`rb_mod_admin_port`), the
/// Rust port of `packages/core` `ROLE_PERMISSIONS`.
pub struct SupportAdmin;

impl Staff for SupportAdmin {
    fn grants(&self, role: &str, permission: PermissionKey) -> bool {
        rb_mod_admin::role_grants(role, permission)
    }
}
