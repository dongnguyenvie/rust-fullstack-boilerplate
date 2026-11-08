use rb_kernel_core::AppError;

use super::UseCases;
use super::is_viewing::viewing_key;
use crate::domain::VIEWING_TTL;

impl UseCases {
    /// NTF-2 / CHA-16: while the member has the conversation open, the client refreshes this every
    /// 30 s (the marker lives 60 s) and clears it on leaving; notifications then skip the push.
    /// Setting it needs a reachable conversation.
    pub async fn set_conversation_viewing(
        &self,
        user_id: &str,
        conversation_id: &str,
        viewing: bool,
    ) -> Result<(), AppError> {
        let key = viewing_key(user_id, conversation_id);
        if viewing {
            self.access(conversation_id, user_id).await?;
            if let Err(e) = self.cache.set(&key, b"1", VIEWING_TTL).await {
                tracing::warn!(error = %e, "chats: viewing presence unavailable");
            }
            return Ok(());
        }
        if let Err(e) = self.cache.delete(&[key.as_str()]).await {
            tracing::warn!(error = %e, "chats: viewing presence unavailable");
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: set_conversation_viewing sets a 60 s marker only in a reachable conversation, clearing never fails"]
    fn set_conversation_viewing_rules() {}
}
