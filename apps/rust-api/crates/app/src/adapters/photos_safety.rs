//! `rb_mod_photos` consumes the blocks of the safety module (ENG-583).

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_photos::app::Blocks;

/// No block until the safety module is ported.
pub struct PhotosSafety;

#[async_trait]
impl Blocks for PhotosSafety {
    // TODO(RB-7.2): whether two members are in a block either way, through the safety port.
    async fn is_blocked(&self, _a: &str, _b: &str) -> Result<bool, AppError> {
        Ok(false)
    }
}
