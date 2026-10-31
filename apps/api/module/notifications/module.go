// Package notifications is push (Expo) for new matches, messages, calls, super likes and
// verification results, the per-type settings, and marketing email: consent, campaigns, the
// one-click unsubscribe and the provider events that suppress an address.
package notifications

import (
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/events"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/enum"
	"api/internal/platform"
	authport "api/module/auth/port"
	chatsport "api/module/chats/port"
	matchesport "api/module/matches/port"
	moderationport "api/module/moderation/port"
	"api/module/notifications/biz"
	"api/module/notifications/model"
	"api/module/notifications/port"
	"api/module/notifications/storage"
	notifhttp "api/module/notifications/transport/http"
	swipesport "api/module/swipes/port"
	usersport "api/module/users/port"
)

// Module is the notifications module.
type Module struct {
	d       platform.Deps
	svc     *biz.Service
	handler *notifhttp.Handler
}

// New builds the module; gate applies the quiet rules of a push over the data other modules own.
func New(d platform.Deps, gate port.PushGate) *Module {
	svc := biz.New(biz.Deps{
		Store: storage.New(d.DB), Gate: gate, Jobs: d.Jobs, Push: d.Push, Cache: d.Cache,
		Mail: templates.New(d.Mailer), Audit: d.Audit, Clock: d.Clock, Log: d.Log,
		Config: biz.Config{
			UnsubscribeSecret: d.Config.Auth.MarketingUnsubKey,
			WebhookSecret:     d.Config.Auth.EmailWebhookSecret,
			SNSTopicARNs:      d.Config.Auth.SESSNSTopicARNs,
			PublicWebURL:      d.Config.PublicWebURL,
			PublicAPIURL:      d.Config.PublicAPIURL,
			MarketingFrom:     d.Config.Mail.MarketingMailFrom,
		},
	})
	return &Module{d: d, svc: svc, handler: &notifhttp.Handler{Svc: svc, Guards: d.Guards, RateLimit: d.RateLimit}}
}

// Register adds the operations.
func (m *Module) Register(api huma.API) {
	m.handler.Register(api)
	m.handler.RegisterAdmin(api)
}

// RegisterGin mounts the email webhooks.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler.RegisterWebhooks(r) }

// Jobs binds the push, receipt, token purge and campaign jobs, and the event listeners (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(biz.JobPush, m.svc.HandlePush, queue.WithAttempts(5), queue.WithBackoff(10*time.Second))
	r.Register(biz.JobReceipts, m.svc.HandleReceipts)
	r.Register(biz.JobPurgeTokens, m.svc.HandlePurgeTokens)
	r.Register(biz.JobCampaignDispatch, m.svc.HandleDispatch, queue.WithTimeout(time.Hour))
	r.Register(biz.JobCampaignSend, m.svc.HandleSend, queue.WithAttempts(biz.SendAttempts), queue.WithBackoff(30*time.Second))
	if err := r.Schedule("notifications-purge-stale-tokens", "30 3 * * *", biz.JobPurgeTokens, nil); err != nil {
		m.d.Log.Error("schedule token purge", "err", err)
	}
	events.Listen(r, model.Lane, authport.TopicSignedOut, m.svc.OnSignedOut)
	events.Listen(r, model.Lane, authport.TopicSignedOutEverywhere, m.svc.OnUserGone)
	events.Listen(r, model.Lane, usersport.TopicDeleted, m.svc.OnUserGone)
	events.Listen(r, model.Lane, usersport.TopicPurged, m.svc.OnUserPurged)
	events.Listen(r, model.Lane, matchesport.TopicCreated, m.svc.OnMatchCreated)
	events.Listen(r, model.Lane, matchesport.TopicExtended, m.svc.OnMatchExtended)
	events.Listen(r, model.Lane, chatsport.TopicMessageSent, m.svc.OnMessageSent)
	events.Listen(r, model.Lane, chatsport.TopicCallRinging, m.svc.OnCall(enum.NotificationTypeIncomingCall, "call"))
	events.Listen(r, model.Lane, chatsport.TopicCallMissed, m.svc.OnCall(enum.NotificationTypeMissedCall, "missed-call"))
	events.Listen(r, model.Lane, swipesport.TopicSuperLiked, m.svc.OnSuperLiked)
	events.Listen(r, model.Lane, moderationport.TopicVerificationDecided, m.svc.OnVerificationDecided)
	// gen:jobs
}
