//! `rb_mod_auth` consumes the ban list and the appeal offers of the moderation module (ENG-583).
//! The ban list is answered; no appeal is offered until the appeals of moderation are ported.

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::AppealStatus;
use rb_kernel_platform::Deps;
use rb_mod_auth::port::{AppealOffer, BanListQuery};
use rb_mod_auth::{BanListChecker, SanctionAppeals};
use rb_mod_moderation::{BanQuery, ModerationProvider};

/// The moderation provider as auth consumes it.
pub struct AuthModeration {
    moderation: ModerationProvider,
}

impl AuthModeration {
    pub fn new(deps: &Deps) -> Self {
        Self {
            moderation: rb_mod_moderation::provider(deps),
        }
    }
}

#[async_trait]
impl BanListChecker for AuthModeration {
    async fn is_banned(&self, q: &BanListQuery) -> Result<bool, AppError> {
        self.moderation
            .is_banned(&BanQuery {
                email: q.email.clone(),
                subject: q.subject.clone(),
                phone: q.phone.clone(),
            })
            .await
    }
}

#[async_trait]
impl SanctionAppeals for AuthModeration {
    // TODO(RB-7.6 appeals): the moderation appeal offer of a sanctioned member.
    async fn for_user(&self, _user_id: &str) -> Result<AppealOffer, AppError> {
        Ok(unavailable())
    }

    // TODO(RB-7.6 appeals): the moderation appeal offer of a ban-list match.
    async fn for_ban_list(&self, _q: &BanListQuery) -> Result<AppealOffer, AppError> {
        Ok(unavailable())
    }
}

fn unavailable() -> AppealOffer {
    AppealOffer {
        appeal_status: AppealStatus::Unavailable.as_str().to_owned(),
        reason_category: None,
        appeal_token: None,
    }
}
