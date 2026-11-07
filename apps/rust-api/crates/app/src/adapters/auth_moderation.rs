//! `rb_mod_auth` consumes the ban list and the appeal offers of the moderation module (ENG-583).
//! Moderation is not ported yet: nothing is banned and no appeal is offered.

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_kernel_core::enums::AppealStatus;
use rb_mod_auth::port::{AppealOffer, BanListQuery};
use rb_mod_auth::{BanListChecker, SanctionAppeals};

/// No ban list until moderation is ported.
pub struct AuthModeration;

#[async_trait]
impl BanListChecker for AuthModeration {
    // TODO(RB-7.6): ask the moderation module whether an identity value is on the ban list.
    async fn is_banned(&self, _q: &BanListQuery) -> Result<bool, AppError> {
        Ok(false)
    }
}

#[async_trait]
impl SanctionAppeals for AuthModeration {
    // TODO(RB-7.6): the moderation appeal offer of a sanctioned member.
    async fn for_user(&self, _user_id: &str) -> Result<AppealOffer, AppError> {
        Ok(unavailable())
    }

    // TODO(RB-7.6): the moderation appeal offer of a ban-list match.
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
