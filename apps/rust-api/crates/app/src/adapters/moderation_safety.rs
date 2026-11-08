//! `rb_mod_moderation` consumes the member flags of the safety module (ENG-583).

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_platform::Deps;
use rb_mod_moderation::Flags;
use rb_mod_safety::SafetyProvider;

pub struct ModerationSafety {
    safety: SafetyProvider,
}

impl ModerationSafety {
    pub fn new(deps: &Deps) -> Self {
        Self {
            safety: rb_mod_safety::provider(deps),
        }
    }
}

#[async_trait]
impl Flags for ModerationSafety {
    async fn resolve_flag(
        &self,
        user_id: &str,
        typ: &str,
        resolution: &str,
    ) -> Result<bool, AppError> {
        self.safety.resolve_flag(user_id, typ, resolution).await
    }
}
