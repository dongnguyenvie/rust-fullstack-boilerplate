// Package http is the REST operations and webhooks of the notifications module, one file per
// operation (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/component/ratelimit"
	"api/middleware"
	"api/module/notifications/biz"
)

const (
	tag      = "notifications"
	adminTag = "admin-notifications"
)

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store     biz.Store
	Deps      biz.Deps
	Guards    *middleware.Guards
	RateLimit ratelimit.Limiter
}

// Register adds the member and admin operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerRegisterPushToken(api)
	h.registerUnregisterPushToken(api)
	h.registerNotificationPreferences(api)
	h.registerUpdateNotificationPreferences(api)
	h.registerMarketingEmailConsent(api)
	h.registerSetMarketingEmailOptIn(api)
	h.registerUnsubscribeMarketingEmail(api)
	h.registerAdminCampaigns(api)
	h.registerAdminCampaign(api)
	h.registerAdminCampaignAudience(api)
	h.registerAdminCampaignPreview(api)
	h.registerAdminCreateCampaign(api)
	h.registerAdminUpdateCampaign(api)
	h.registerAdminTestSendCampaign(api)
	h.registerAdminScheduleCampaign(api)
	h.registerAdminCancelCampaign(api)
	// gen:operations
}
