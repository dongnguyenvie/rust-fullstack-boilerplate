//! `rb_mod_users` consumes the first photo of members from the photos module (ENG-583).

use std::collections::HashMap;

use async_trait::async_trait;
use rb_kernel_core::AppError;
use rb_mod_users::Photos;

/// No photo until the photos module is ported.
pub struct UsersPhotos;

#[async_trait]
impl Photos for UsersPhotos {
    // TODO(RB-7.3): read the first visible photo of each member through the photos port.
    async fn first_photo_urls(&self, _ids: &[String]) -> Result<HashMap<String, String>, AppError> {
        Ok(HashMap::new())
    }
}
