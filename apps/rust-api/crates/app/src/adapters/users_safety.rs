//! `rb_mod_users` consumes the blocks of a member from the safety module (ENG-583).

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_users::Blocks;

/// No block until the safety module is ported.
pub struct UsersSafety;

#[async_trait]
impl Blocks for UsersSafety {
    // TODO(RB-7.2): list the members in a block with `user_id`, either way, through the safety port.
    async fn blocked_ids(&self, _user_id: &str) -> Result<Vec<String>, AppError> {
        Ok(Vec::new())
    }
}
