//! `blockUser` (Go `biz/block_user.go`, SAF-1..7): idempotent; chats reads the block through the
//! conversation gate (CHA-123).

use rb_kernel_core::{AppError, ids};
use rb_mod_safety_port::Blocked;

use super::UseCases;
use crate::domain::{Block, errors};

impl UseCases {
    /// Blocks `blocked_id` for `blocker_id`.
    pub async fn block_user(&self, blocker_id: &str, blocked_id: &str) -> Result<(), AppError> {
        if !ids::valid(blocked_id) {
            return Err(errors::not_found());
        }
        self.assert_target(blocker_id, blocked_id).await?;
        let mut tx = self.db.begin().await?;
        let created = self
            .core
            .repo()
            .create_block(
                tx.conn(),
                &Block {
                    id: ids::new_string(),
                    blocker_id: blocker_id.to_owned(),
                    blocked_id: blocked_id.to_owned(),
                    created_at: self.clock.now(),
                },
            )
            .await?;
        self.publish_new_block(&mut tx, blocker_id, blocked_id, created)
            .await?;
        tx.commit().await?;
        Ok(())
    }

    /// SAF-7: not yourself, and a member account that still exists.
    pub(super) async fn assert_target(
        &self,
        actor_id: &str,
        target_id: &str,
    ) -> Result<(), AppError> {
        if actor_id == target_id {
            return Err(errors::invalid_target());
        }
        if !self.consumers.members.exists(target_id).await? {
            return Err(errors::not_found());
        }
        Ok(())
    }

    /// Tells listeners about a new block row, in the transaction that made it.
    pub(super) async fn publish_new_block(
        &self,
        tx: &mut rb_kernel_db::Tx<'_>,
        blocker_id: &str,
        blocked_id: &str,
        created: bool,
    ) -> Result<(), AppError> {
        if !created {
            return Ok(());
        }
        self.publish_blocked(
            tx,
            &Blocked {
                blocker_id: blocker_id.to_owned(),
                blocked_id: blocked_id.to_owned(),
            },
        )
        .await
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: block_user rejects yourself (INVALID_TARGET) and an unknown or malformed id (404), is idempotent and publishes safety.blocked once"]
    fn block_user_rules() {}
}
