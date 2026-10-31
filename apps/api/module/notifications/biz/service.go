// Package biz is the use cases of the notifications module: push tokens, per-type settings, the
// triggers and delivery of pushes (Expo), marketing consent and unsubscribe, campaigns, and the
// provider events that suppress an address.
package biz

import (
	"log/slog"
	"sync"
	"time"

	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/component/mailer/templates"
	"api/component/pubsub"
	"api/component/push"
	"api/component/queue"
	"api/module/notifications/port"
)

// Job names of the module.
const (
	JobPush             = "notifications.push"
	JobReceipts         = "notifications.receipts"
	JobPurgeTokens      = "notifications.purge-stale-tokens"
	JobCampaignDispatch = "marketing.dispatch"
	JobCampaignSend     = "marketing.send"
)

// Store is what the use cases need from the database.
type Store interface {
	tokenStore
	prefStore
	consentStore
	campaignStore
	deliveryStore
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

// Service is the notifications use cases.
type Service struct {
	store  Store
	gate   port.PushGate
	jobs   queue.Enqueuer
	push   push.Sender
	cache  cache.Cache
	pubsub pubsub.PubSub
	mail   *templates.Mailer
	audit  audit.Writer
	clock  clock.Clock
	log    *slog.Logger
	cfg    Config
	sns    *sesSNS
	// sendMu and lastSend space marketing sends (MKT-12).
	sendMu   sync.Mutex
	lastSend time.Time
}

// Deps are the collaborators of the service.
type Deps struct {
	Store  Store
	Gate   port.PushGate
	Jobs   queue.Enqueuer
	Push   push.Sender
	Cache  cache.Cache
	PubSub pubsub.PubSub
	Mail   *templates.Mailer
	Audit  audit.Writer
	Clock  clock.Clock
	Log    *slog.Logger
	Config Config
}

// New returns the service.
func New(d Deps) *Service {
	return &Service{
		store: d.Store, gate: d.Gate, jobs: d.Jobs, push: d.Push, cache: d.Cache, pubsub: d.PubSub,
		mail: d.Mail, audit: d.Audit, clock: d.Clock, log: d.Log, cfg: d.Config,
		sns: newSESSNS(d.Config.SNSTopicARNs, d.Log),
	}
}

// Meta is the client of a request, for the audit log and the consent history.
type Meta struct{ IP, UserAgent string }
