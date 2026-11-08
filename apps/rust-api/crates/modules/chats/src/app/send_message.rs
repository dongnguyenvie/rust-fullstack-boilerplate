use rb_kernel_core::enums::FileFeatureType;
use rb_kernel_core::{AppError, ids};
use rb_mod_chats_port::{MessageSent, PhotoPending};

use super::reader::Access;
use super::{MessageView, UseCases};
use crate::domain::errors::{message_empty, message_too_long, not_found, photo_unsupported};
use crate::domain::{Message, TEXT_MAX};

/// What `sendMessage` takes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SendMessageInput {
    pub client_message_id: String,
    pub text: Option<String>,
    pub photo_upload_id: Option<String>,
}

/// Characters of a text kept in the push payload (Go `PushPreviewMax`).
const PREVIEW_MAX: usize = 80;

fn preview(text: &str) -> String {
    text.chars().take(PREVIEW_MAX).collect()
}

impl UseCases {
    /// CHA-5..9: sends a text or a photo; idempotent on `clientMessageId`.
    pub async fn send_message(
        &self,
        user_id: &str,
        conversation_id: &str,
        input: SendMessageInput,
    ) -> Result<MessageView, AppError> {
        let access = self.access(conversation_id, user_id).await?;
        if let Some(m) = self
            .repo
            .message_by_client_id(self.db.conn(), user_id, &input.client_message_id)
            .await?
        {
            return self.replay(&access, &m).await;
        }
        let text = input.text.as_deref().unwrap_or("").trim().to_owned();
        let photo_upload = input.photo_upload_id.as_deref().filter(|p| !p.is_empty());
        if !text.is_empty() && photo_upload.is_some() {
            return Err(photo_unsupported());
        }
        let photo = photo_upload.is_some();
        if !photo {
            if text.is_empty() {
                return Err(message_empty());
            }
            if text.chars().count() > TEXT_MAX {
                return Err(message_too_long());
            }
        }
        self.consume_message(user_id, &access.conversation_id, photo)
            .await?;

        let now = self.clock.now();
        let mut m = Message {
            id: ids::new_string(),
            conversation_id: access.conversation_id.clone(),
            sender_id: user_id.to_owned(),
            kind: if photo { "PHOTO" } else { "TEXT" }.to_owned(),
            text: None,
            photo_file_id: None,
            photo_key: None,
            photo_bucket: None,
            photo_status: None,
            client_message_id: input.client_message_id.clone(),
            created_at: now,
            deleted_at: None,
            unsent_at: None,
            scrubbed_at: None,
        };
        if let Some(upload_id) = photo_upload {
            let f = self.consumers.files.confirm(upload_id, user_id).await?;
            if f.feature_type != FileFeatureType::ChatPhoto {
                return Err(photo_unsupported());
            }
            if !self.consumers.files.attach(&f.id, user_id).await? {
                return Err(photo_unsupported());
            }
            m.photo_file_id = Some(f.id);
            m.photo_key = Some(f.key).filter(|k| !k.is_empty());
            m.photo_bucket = Some(f.bucket).filter(|b| !b.is_empty());
            m.photo_status = Some("PENDING".to_owned());
        } else {
            m.text = Some(text.clone());
        }
        let visible = m.photo_status.is_none();
        let first = access.last_message_id.is_none();

        let mut tx = self.db.begin().await?;
        let created = self.repo.create_message(tx.conn(), &m, visible).await?;
        if !created {
            drop(tx);
            if let Some(file_id) = m.photo_file_id.as_deref()
                && let Err(e) = self.consumers.files.release(file_id).await
            {
                tracing::warn!(error = %e, "chats: release of a duplicate photo failed");
            }
            let winner = self
                .repo
                .message_by_client_id(self.db.conn(), user_id, &input.client_message_id)
                .await?
                .ok_or_else(not_found)?;
            return self.replay(&access, &winner).await;
        }
        if visible {
            self.publish_message_sent(
                &mut tx,
                &MessageSent {
                    message_id: m.id.clone(),
                    conversation_id: m.conversation_id.clone(),
                    sender_id: user_id.to_owned(),
                    recipient_id: access.other.clone(),
                    kind: m.kind.clone(),
                    text: m.text.as_deref().map(preview),
                    first,
                    created_at: now,
                },
            )
            .await?;
        }
        if let (Some(key), Some(bucket)) = (m.photo_key.as_ref(), m.photo_bucket.as_ref()) {
            self.publish_photo_pending(
                &mut tx,
                &PhotoPending {
                    message_id: m.id.clone(),
                    sender_id: user_id.to_owned(),
                    storage_key: key.clone(),
                    bucket: bucket.clone(),
                },
            )
            .await?;
        }
        let mine = self
            .message_view(&m, user_id, access.other_last_read.as_deref())
            .await;
        if visible {
            let theirs = self.message_view(&m, &access.other, None).await;
            let announcer = self.announcer.clone();
            let analytics = self.analytics.clone();
            let (sender, recipient, kind) =
                (user_id.to_owned(), access.other.clone(), m.kind.clone());
            let own = mine.clone();
            tx.after_commit(async move {
                announcer.message_added(&sender, &own).await;
                announcer.message_added(&recipient, &theirs).await;
                if first {
                    let mut props = serde_json::Map::new();
                    props.insert(
                        "type".into(),
                        serde_json::Value::String(kind.to_lowercase()),
                    );
                    analytics.capture(&sender, "first_message_sent", props);
                }
            });
        }
        tx.commit().await?;
        Ok(mine)
    }

    /// The message a repeated `clientMessageId` already made; another conversation's is hidden.
    async fn replay(&self, access: &Access, m: &Message) -> Result<MessageView, AppError> {
        if m.conversation_id != access.conversation_id {
            return Err(not_found());
        }
        Ok(self
            .message_view(m, &access.me, access.other_last_read.as_deref())
            .await)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: send_message validation order, replay, duplicate race releases the photo"]
    fn send_message_rules() {}

    #[test]
    #[ignore = "test ticket: integration: send_message writes the message, the bump and the outbox rows in one transaction"]
    fn send_message_transaction() {}
}
