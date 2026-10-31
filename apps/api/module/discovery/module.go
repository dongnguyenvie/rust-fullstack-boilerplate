// Package discovery is the card deck (DIS-1..23), the Explore decks (DIS-130..132), Boosts
// (DIS-100..105), Top Picks (DIS-120..126) and the own-card preview (PRO-40). Swipes, matches and
// safety provide deck exclusions (port.ExclusionProvider); incognito (DIS-91) is registered here.
package discovery

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/module/discovery/biz"
	"api/module/discovery/model"
	"api/module/discovery/port"
	"api/module/discovery/storage"
	discoveryhttp "api/module/discovery/transport/http"
	usersport "api/module/users/port"
)

// Option wires what other modules provide.
type Option func(*biz.Deps, *[]port.ExclusionProvider)

// WithProviders sets the providers of other modules (profiles, subscriptions, photos).
func WithProviders(p biz.Profiles, e biz.Entitlements, b biz.Balances, previews biz.LikePreviews) Option {
	return func(d *biz.Deps, _ *[]port.ExclusionProvider) {
		d.Profiles, d.Entitlements, d.Balances, d.Previews = p, e, b, previews
	}
}

// WithExclusions adds deck exclusion providers (swipes, matches, safety).
func WithExclusions(p ...port.ExclusionProvider) Option {
	return func(_ *biz.Deps, list *[]port.ExclusionProvider) { *list = append(*list, p...) }
}

// Module is the discovery module.
type Module struct {
	handler  *discoveryhttp.Handler
	topPicks *biz.TopPicks
	boosts   *biz.Boosts
	d        biz.Deps
}

// New builds the module.
func New(d platform.Deps, opts ...Option) *Module {
	bd := biz.Deps{Clock: d.Clock, Log: d.Log, Cache: d.Cache, Jobs: d.Jobs}
	var providers []port.ExclusionProvider
	for _, opt := range opts {
		opt(&bd, &providers)
	}
	store := storage.New(d.DB)
	exclusions := biz.NewExclusions(providers...)
	exclusions.Add(biz.NewIncognito(store, bd))
	viewers := biz.NewViewers(store, bd)
	m := &Module{
		topPicks: biz.NewTopPicks(store, viewers, exclusions, bd),
		boosts:   biz.NewBoosts(store, bd),
		d:        bd,
	}
	m.handler = &discoveryhttp.Handler{
		Deck: biz.NewDeck(store, viewers, exclusions, bd), Boosts: m.boosts, TopPicks: m.topPicks, Guards: d.Guards,
	}
	return m
}

// Register adds the operations under /v1/discovery.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the `discovery` lane (DIS-120: the daily Top Picks fan-out and its batches) and the
// purge listener (ACC-61).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobTopPicks, func(ctx context.Context, _ queue.Job) error {
		_, err := m.topPicks.RunDaily(ctx)
		return err
	})
	r.Register(model.JobTopPicksBatch, func(ctx context.Context, j queue.Job) error {
		var p biz.BatchPayload
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		m.topPicks.RunBatch(ctx, p.ViewerIDs)
		return nil
	})
	_ = r.Schedule("discovery-top-picks-daily", model.CronTopPicks, model.JobTopPicks, nil)
	events.Listen(r, model.Lane, usersport.TopicPurged, m.onUserPurged)
	// gen:jobs
}

// onUserPurged removes a purged member's Boosts and Top Picks (ACC-61); a failure retries both,
// which are idempotent deletes.
func (m *Module) onUserPurged(ctx context.Context, e model.UserPurgedEvent) error {
	if e.UserID == "" {
		return nil
	}
	return errors.Join(m.boosts.Purge(ctx, e.UserID), m.topPicks.Purge(ctx, e.UserID))
}
