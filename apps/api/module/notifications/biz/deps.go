// Package biz is the use cases of the notifications module, one file each: push tokens, per-type
// settings, the triggers and delivery of pushes (Expo) with their quiet rules, marketing consent
// and unsubscribe, campaigns, and the provider events that suppress an address.
package biz

import (
	"log/slog"

	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/component/mailer/templates"
	"api/component/push"
	"api/component/queue"
)

// Store is the notifications storage: every use case's store (storage.Store implements it).
type Store interface {
	RegisterPushTokenStore
	UnregisterPushTokenStore
	GetPreferencesStore
	UpdatePreferencesStore
	GetConsentStore
	SetConsentStore
	ProviderEventStore
	OnSignedOutStore
	OnUserGoneStore
	OnUserPurgedStore
	PurgeStaleTokensStore
	DeliverPushStore
	CheckReceiptsStore
	CreateCampaignStore
	UpdateCampaignStore
	ScheduleCampaignStore
	CancelCampaignStore
	GetCampaignStore
	ListCampaignsStore
	AudienceSizeStore
	PreviewCampaignStore
	TestSendCampaignStore
	DispatchCampaignStore
	SendCampaignStore
	// gen:store
}

// Config is the part of the environment the use cases read.
type Config struct {
	UnsubscribeSecret string
	WebhookSecret     string
	SNSTopicARNs      []string
	PublicWebURL      string
	PublicAPIURL      string
	MarketingFrom     string
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock  clock.Clock
	Log    *slog.Logger
	Jobs   queue.Enqueuer
	Push   push.Sender
	Cache  cache.Cache
	Mail   *templates.Mailer
	Audit  audit.Writer
	Config Config

	Accounts      Accounts
	Blocks        Blocks
	Matches       Matches
	Chats         Chats
	Swipes        Swipes
	Verifications Verifications
	MailMembers   MailMembers
	Photos        LivePhotos
	Admins        Admins
}

// Meta is the client of a request, for the audit log and the consent history.
type Meta struct{ IP, UserAgent string }
