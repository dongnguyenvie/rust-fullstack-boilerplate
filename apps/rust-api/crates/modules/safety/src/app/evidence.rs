//! The evidence of a filing (Go `biz/evidence.go`, SAF-12, SAF-34): the profile and the last
//! messages, photos copied under `evidence/<uuid>/` so a deletion or a purge cannot remove them; a
//! failed copy keeps the original.

use chrono::{DateTime, Utc};
use rb_kernel_core::{AppError, ids};
use serde_json::Value;

use super::UseCases;
use crate::domain::ReportSnapshot;
use crate::domain::constants::EVIDENCE_MESSAGES;
use crate::domain::evidence::{
    ChatSnapshot, ChatSnapshotMessage, EvidenceObject, ProfileSnapshot, ProfileSnapshotPhoto,
};

/// What one filing keeps.
pub(super) struct Evidence {
    profile: Option<ProfileSnapshot>,
    chat: Option<ChatSnapshot>,
}

impl Evidence {
    /// The `report_snapshots` row.
    pub(super) fn row(
        &self,
        report_id: &str,
        at: DateTime<Utc>,
    ) -> Result<ReportSnapshot, AppError> {
        let json = |v: Option<Value>| v;
        let profile = match &self.profile {
            Some(p) => json(Some(serde_json::to_value(p).map_err(AppError::internal)?)),
            None => None,
        };
        let chat = match &self.chat {
            Some(c) => json(Some(serde_json::to_value(c).map_err(AppError::internal)?)),
            None => None,
        };
        Ok(ReportSnapshot {
            id: ids::new_string(),
            report_id: report_id.to_owned(),
            profile_snapshot: profile,
            chat_snapshot: chat,
            created_at: at,
        })
    }
}

impl UseCases {
    /// Takes the evidence before the block closes anything.
    pub(super) async fn take_evidence(
        &self,
        reported_id: &str,
        conversation_id: Option<&str>,
    ) -> Result<Evidence, AppError> {
        let folder = format!("evidence/{}", ids::new_string());
        let mut ev = Evidence {
            profile: None,
            chat: None,
        };
        let (text, photos) = self.consumers.snapshots.snapshot(reported_id).await?;
        if let Some(text) = text {
            let mut ps = ProfileSnapshot {
                first_name: text.first_name,
                photos: Vec::new(),
            };
            for p in photos {
                let object = self
                    .keep(&p.key, &p.bucket, &format!("{folder}/profile/{}", p.id))
                    .await;
                ps.photos.push(ProfileSnapshotPhoto {
                    object,
                    photo_id: p.id,
                    position: p.position,
                    moderation_status: p.moderation_status,
                });
            }
            ev.profile = Some(ps);
        }
        if let Some(cid) = conversation_id {
            let (msgs, exists) = self
                .consumers
                .conversations
                .last(cid, EVIDENCE_MESSAGES)
                .await?;
            let mut cs = ChatSnapshot {
                conversation_id: cid.to_owned(),
                purged: !exists && msgs.is_empty(),
                messages: Vec::new(),
            };
            for m in msgs {
                let photo = match (&m.photo_key, &m.photo_bucket) {
                    (Some(k), Some(b)) => {
                        Some(self.keep(k, b, &format!("{folder}/chat/{}", m.id)).await)
                    }
                    _ => None,
                };
                cs.messages.push(ChatSnapshotMessage {
                    id: m.id,
                    sender_id: m.sender_id,
                    kind: m.kind,
                    text: m.text,
                    created_at: m.created_at,
                    photo_status: m.photo_status,
                    photo,
                    unsent_at: m.unsent_at,
                });
            }
            ev.chat = Some(cs);
        }
        Ok(ev)
    }

    async fn keep(&self, key: &str, bucket: &str, dst: &str) -> EvidenceObject {
        match self.consumers.objects.copy(key, dst).await {
            Ok(()) => EvidenceObject {
                key: dst.to_owned(),
                bucket: bucket.to_owned(),
                copied: true,
            },
            Err(e) => {
                tracing::warn!(key, error = %e, "safety: evidence copy failed");
                EvidenceObject {
                    key: key.to_owned(),
                    bucket: bucket.to_owned(),
                    copied: false,
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: take_evidence copies photos under evidence/<uuid>/, keeps the original on a failed copy, marks a gone conversation purged"]
    fn take_evidence_rules() {}
}
