// Package biz is the use cases of the appconfig module: force and soft update, maintenance mode
// and the versioned legal documents.
package biz

import (
	"context"
	"time"

	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/module/appconfig/model"
)

const (
	cacheTTL    = 60 * time.Second
	cacheKey    = "current"
	versionsKey = "versions"
	versionsTTL = 5 * time.Minute
)

// Store is what the use cases need from the database.
type Store interface {
	configStore
	legalStore
}

// Service is the appconfig use cases.
type Service struct {
	store    Store
	snapshot cache.Typed[model.Snapshot]
	versions cache.Typed[[]Version]
	audit    audit.Writer
	clock    clock.Clock
}

// New returns the service.
func New(store Store, c cache.Cache, a audit.Writer, clk clock.Clock) *Service {
	return &Service{
		store: store, audit: a, clock: clk,
		snapshot: cache.NewTyped[model.Snapshot](c, "app-config:"),
		versions: cache.NewTyped[[]Version](c, "legal:"),
	}
}

// Meta is the client of an admin request, for the audit log.
type Meta struct{ IP, UserAgent string }

func (s *Service) record(ctx context.Context, actorID, action, entity, entityID string, before, after any, m Meta) {
	// The audit row is best effort here: the change is already committed.
	_ = s.audit.Write(ctx, audit.Event{
		ActorID: actorID, Action: action, EntityType: entity, EntityID: entityID,
		BeforeState: before, AfterState: after, ActorIP: m.IP, UserAgent: m.UserAgent,
	})
}
