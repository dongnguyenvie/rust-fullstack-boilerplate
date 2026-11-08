//! `rb_mod_notifications` consumes the blocks of the safety module (ENG-583).

use std::collections::HashSet;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_notifications::Blocks;

/// No block until the safety module is ported.
pub struct NotificationsSafety;

#[async_trait]
impl Blocks for NotificationsSafety {
    // TODO(RB-7.2): the members among `ids` in a block with `viewer_id`, through the safety port.
    async fn blocked_among(
        &self,
        _viewer_id: &str,
        _ids: &[String],
    ) -> Result<HashSet<String>, AppError> {
        Ok(HashSet::new())
    }
}
