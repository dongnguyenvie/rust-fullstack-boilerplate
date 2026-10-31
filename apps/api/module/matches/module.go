// Package matches is mutual-like matches, likes-you, unmatch, expiring matches and the match
// realtime events (MAT-1..65). It provides the swipes matcher (swipes port.Matcher), the matched
// deck exclusion and the MATCHES admin metric; its `matches` lane runs the expiries.
package matches

import (
	"context"
	"encoding/json"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	adminport "api/module/admin/port"
	chatsport "api/module/chats/port"
	discoveryport "api/module/discovery/port"
	"api/module/matches/biz"
	"api/module/matches/model"
	matchesport "api/module/matches/port"
	"api/module/matches/storage"
	matcheshttp "api/module/matches/transport/http"
	swipesport "api/module/swipes/port"
	usersport "api/module/users/port"
)

// Option wires what other modules provide.
type Option func(*biz.Deps)

// WithProviders sets the providers of other modules (profiles, safety, subscriptions, photos).
func WithProviders(p biz.Profiles, b biz.Blocks, e biz.Entitlements, previews biz.LikePreviews) Option {
	return func(d *biz.Deps) { d.Profiles, d.Blocks, d.Entitlements, d.Previews = p, b, e, previews }
}

// Module is the matches module.
type Module struct {
	handler *matcheshttp.Handler
	matches *biz.Matches
	store   *storage.Store
	d       biz.Deps
}

// New builds the module.
func New(d platform.Deps, opts ...Option) *Module {
	bd := biz.Deps{Clock: d.Clock, Log: d.Log, Events: d.Events, Realtime: d.Realtime, Jobs: d.Jobs, Analytics: d.Analytics}
	for _, opt := range opts {
		opt(&bd)
	}
	store := storage.New(d.DB)
	reader := biz.NewReader(store, bd)
	matches := biz.NewMatches(store, reader, bd)
	return &Module{
		matches: matches,
		store:   store,
		d:       bd,
		handler: &matcheshttp.Handler{Matches: matches, Reader: reader, LikesYou: biz.NewLikesYou(store, bd), Guards: d.Guards},
	}
}

// Register adds the operations under /v1/matches and /v1/likes-you.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the `matches` lane (MAT-62: the expiry at expires_at and the hourly sweep) and the
// listeners: deletion and purge end the member's matches (MAT-33), the first message keeps a
// match (MAT-61).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobExpire, func(ctx context.Context, j queue.Job) error {
		var p model.ExpireJob
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		_, err := m.matches.Expire(ctx, p)
		return err
	})
	r.Register(model.JobExpirySweep, func(ctx context.Context, _ queue.Job) error {
		_, err := m.matches.Sweep(ctx)
		return err
	})
	_ = r.Schedule("matches-expiry-sweep", model.CronExpirySweep, model.JobExpirySweep, nil)
	events.Listen(r, model.Lane, usersport.TopicDeleted, m.onUserGone)
	events.Listen(r, model.Lane, usersport.TopicPurged, m.onUserGone)
	events.Listen(r, model.Lane, chatsport.TopicMessageSent, m.onMessageSent)
	// gen:jobs
}

// Matcher is match creation for the swipes module.
func (m *Module) Matcher() swipesport.Matcher { return m.matches }

// Deck is the matched-members exclusion for discovery.
func (m *Module) Deck() discoveryport.ExclusionProvider { return biz.NewDeck(m.store) }

// Ender ends matches for the modules that do (safety blocks and reports, moderation bans).
func (m *Module) Ender() *biz.Matches { return m.matches }

// Port is the matches port (safety, the notifications push gate).
func (m *Module) Port() *matchesport.Adapter { return matchesport.New(m.matches, m.store) }

// MetricSource is the MATCHES metric of the admin dashboard.
func (m *Module) MetricSource() adminport.MetricSource { return biz.NewMetrics(m.store) }

// UserDetailSection is the "matches" section of the admin member page.
func (m *Module) UserDetailSection() adminport.UserDetailSection { return biz.NewSection(m.store) }

// onUserGone is MAT-33: deletion and purge end the member's matches.
func (m *Module) onUserGone(ctx context.Context, e model.UserGoneEvent) error {
	if e.UserID == "" {
		return nil
	}
	_, err := m.matches.EndAllFor(ctx, e.UserID, model.EndedDeleted, nil)
	return err
}

// onMessageSent is MAT-61: the first message keeps the match.
func (m *Module) onMessageSent(ctx context.Context, e model.MessageSentEvent) error {
	if e.MatchID == "" {
		return nil
	}
	return m.matches.MessageSent(ctx, e.MatchID)
}
