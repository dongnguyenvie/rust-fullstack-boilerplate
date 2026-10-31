// Package notifications is push (Expo) for new matches, messages, calls, super likes and
// verification results, the per-type settings, and marketing email: consent, campaigns, the
// one-click unsubscribe and the provider events that suppress an address (NTF-*, MKT-*).
package notifications

import (
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/events"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/internal/platform"
	"api/middleware"
	authport "api/module/auth/port"
	chatsport "api/module/chats/port"
	matchesport "api/module/matches/port"
	moderationport "api/module/moderation/port"
	"api/module/notifications/biz"
	"api/module/notifications/model"
	"api/module/notifications/storage"
	notificationshttp "api/module/notifications/transport/http"
	swipesport "api/module/swipes/port"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Accounts are the member accounts a push is about (users).
	Accounts biz.Accounts
	// Blocks reports blocked pairs (safety).
	Blocks biz.Blocks
	// Matches reads the state of a match (matches).
	Matches biz.Matches
	// Chats reads conversations, calls, presence and the unread total (chats).
	Chats biz.Chats
	// Swipes reads the swipe of a pair (swipes).
	Swipes biz.Swipes
	// Verifications reads the decision of a verification request (moderation).
	Verifications biz.Verifications
	// MailMembers are the member reads of tokens and marketing mail (users).
	MailMembers biz.MailMembers
	// Photos counts the photos of members, for the NO_PHOTOS segment (photos).
	Photos biz.LivePhotos
	// Admins reads the address of a staff account, for a test send (admin).
	Admins biz.Admins
}

// Module is the notifications module.
type Module struct {
	store     *storage.Store
	deps      biz.Deps
	guards    *middleware.Guards
	rateLimit ratelimit.Limiter
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store:     storage.New(d.DB),
		guards:    d.Guards,
		rateLimit: d.RateLimit,
		deps: biz.Deps{
			Clock: d.Clock, Log: d.Log, Jobs: d.Jobs, Push: d.Push, Cache: d.Cache,
			Mail: templates.New(d.Mailer), Audit: d.Audit,
			Config: biz.Config{
				UnsubscribeSecret: d.Config.Auth.MarketingUnsubKey,
				WebhookSecret:     d.Config.Auth.EmailWebhookSecret,
				SNSTopicARNs:      d.Config.Auth.SESSNSTopicARNs,
				PublicWebURL:      d.Config.PublicWebURL,
				PublicAPIURL:      d.Config.PublicAPIURL,
				MarketingFrom:     d.Config.Mail.MarketingMailFrom,
			},
			Accounts: p.Accounts, Blocks: p.Blocks, Matches: p.Matches, Chats: p.Chats, Swipes: p.Swipes,
			Verifications: p.Verifications, MailMembers: p.MailMembers, Photos: p.Photos, Admins: p.Admins,
		},
	}
}

func (m *Module) handler() *notificationshttp.Handler {
	return &notificationshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards, RateLimit: m.rateLimit}
}

// Register adds the member and admin operations.
func (m *Module) Register(api huma.API) { m.handler().Register(api) }

// RegisterGin mounts the email webhooks.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler().RegisterWebhooks(r) }

// Jobs binds the push, receipt, token purge and campaign jobs, and the event listeners (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobPush, biz.NewDeliverPush(m.store, m.deps).Handle, queue.WithAttempts(5), queue.WithBackoff(10*time.Second))
	r.Register(model.JobReceipts, biz.NewCheckReceipts(m.store, m.deps).Handle)
	r.Register(model.JobPurgeTokens, biz.NewPurgeStaleTokens(m.store, m.deps).Handle)
	r.Register(model.JobCampaignDispatch, biz.NewDispatchCampaign(m.store, m.deps).Handle, queue.WithTimeout(time.Hour))
	r.Register(model.JobCampaignSend, biz.NewSendCampaign(m.store, m.deps).Handle, queue.WithAttempts(model.SendAttempts), queue.WithBackoff(30*time.Second))
	if err := r.Schedule(model.ScheduleStalePurge, model.CronPurgeStale, model.JobPurgeTokens, nil); err != nil {
		m.deps.Log.Error("schedule token purge", "err", err)
	}
	events.Listen(r, model.Lane, authport.TopicSignedOut, biz.NewOnSignedOut(m.store, m.deps).Run)
	gone := biz.NewOnUserGone(m.store, m.deps)
	events.Listen(r, model.Lane, authport.TopicSignedOutEverywhere, gone.Run)
	events.Listen(r, model.Lane, usersport.TopicDeleted, gone.Run)
	events.Listen(r, model.Lane, usersport.TopicPurged, biz.NewOnUserPurged(m.store, m.deps).Run)
	events.Listen(r, model.Lane, matchesport.TopicCreated, biz.NewOnMatchCreated(m.deps).Run)
	events.Listen(r, model.Lane, matchesport.TopicExtended, biz.NewOnMatchExtended(m.deps).Run)
	events.Listen(r, model.Lane, chatsport.TopicMessageSent, biz.NewOnMessageSent(m.deps).Run)
	events.Listen(r, model.Lane, chatsport.TopicCallRinging, biz.NewOnCall(m.deps, enum.NotificationTypeIncomingCall, "call").Run)
	events.Listen(r, model.Lane, chatsport.TopicCallMissed, biz.NewOnCall(m.deps, enum.NotificationTypeMissedCall, "missed-call").Run)
	events.Listen(r, model.Lane, swipesport.TopicSuperLiked, biz.NewOnSuperLiked(m.deps).Run)
	events.Listen(r, model.Lane, moderationport.TopicVerificationDecided, biz.NewOnVerificationDecided(m.deps).Run)
	// gen:jobs
}
