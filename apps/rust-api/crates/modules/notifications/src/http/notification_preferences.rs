//! `notificationPreferences`: `GET /v1/notification-preferences` (NTF-13).

use std::sync::Arc;

use axum::extract::State;
use rb_kernel_http::{HttpResult, Json, MemberAuth};

use super::schemas::NotificationPreferencesOutputBody;
use crate::app::UseCases;

#[utoipa::path(
    get,
    path = "/notification-preferences",
    operation_id = "notificationPreferences",
    tag = "notifications",
    summary = "Push toggles per notification type",
    security(("memberBearer" = [])),
    responses((status = 200, description = "OK", body = NotificationPreferencesOutputBody))
)]
pub(super) async fn notification_preferences(
    State(cases): State<Arc<UseCases>>,
    MemberAuth(m): MemberAuth,
) -> HttpResult<Json<NotificationPreferencesOutputBody>> {
    let p = cases.notification_preferences(&m.user_id).await?;
    Ok(Json(p.into()))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket (RB-5.7: not filled, flows in crates/app/tests/files_support_notifications_flows.rs cover the paths end to end): http: GET /v1/notification-preferences is newMessage true by default, then the stored value"]
    fn notification_preferences_http() {}
}
