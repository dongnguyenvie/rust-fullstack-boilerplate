// Package platform is what a module receives: the components, passed explicitly (no service
// locator). A module keeps the fields it needs in its own structs.
package platform

import (
	"log/slog"

	"gorm.io/gorm"

	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/component/crypto"
	"api/component/events"
	"api/component/hasher"
	"api/component/imageproc"
	"api/component/mailer"
	"api/component/observability"
	"api/component/pubsub"
	"api/component/push"
	"api/component/queue"
	"api/component/ratelimit"
	"api/component/realtime"
	"api/component/sms"
	"api/component/storeverify"
	"api/component/tokenprovider"
	"api/component/uploadprovider"
	"api/internal/config"
	"api/middleware"
)

// Deps are the dependencies of every module. In the OpenAPI dump (cmd/openapi) DB is nil and
// the network components are not dialled: a module's New and Register must not use them.
type Deps struct {
	Config *config.Config
	Log    *slog.Logger
	DB     *gorm.DB
	Clock  clock.Clock
	Cache  cache.Cache
	// PubSub carries realtime fan-out only (ENG-36); domain events go through Events.
	PubSub pubsub.PubSub
	// Events publishes domain events into the outbox (ENG-91); listeners register with
	// events.Listen in the module's Jobs. Nil in the OpenAPI dump, which publishes nothing.
	Events    events.Publisher
	Jobs      queue.Enqueuer
	RateLimit ratelimit.Limiter
	Tokens    tokenprovider.Provider
	Hasher    hasher.Hasher
	Cipher    crypto.Cipher
	Uploads   uploadprovider.Provider
	Mailer    mailer.Mailer
	SMS       sms.Sender
	Push      push.Sender
	Audit     audit.Writer
	Analytics observability.Analytics
	Realtime  realtime.Sender
	Images    imageproc.Processor
	// Stores are the App Store and Google Play drivers (in-app purchases).
	Stores storeverify.Stores
	// Guards protect operations; the auth and admin modules bind their token validators.
	Guards *middleware.Guards
}
