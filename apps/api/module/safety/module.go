// Package safety is block, report with evidence, auto-hide and the automatic flags (safety.md,
// SAF-*). It owns the tables blocks, reports, report_snapshots and user_flags; moderation resolves
// reports and flags through its port.
package safety

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/safety/biz"
	"api/module/safety/model"
	"api/module/safety/port"
	"api/module/safety/storage"
	safetyhttp "api/module/safety/transport/http"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Members checks, reads and moves the member status (users).
	Members biz.Members
	// Snapshots are the member name and gallery kept as evidence (users, photos).
	Snapshots biz.Snapshots
	// Conversations are the conversations and messages kept as evidence (chats).
	Conversations biz.Conversations
	// Objects copies evidence objects inside the bucket.
	Objects biz.Objects
}

// Module is the safety module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Events: d.Events, Limiter: d.RateLimit, Clock: d.Clock, Log: d.Log,
			Members: p.Members, Snapshots: p.Snapshots, Conversations: p.Conversations, Objects: p.Objects,
		},
	}
}

// Register adds the operations under /v1/safety.
func (m *Module) Register(api huma.API) {
	(&safetyhttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs registers the listener of users.purged (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	gone := biz.NewPurgeMember(m.store)
	events.Listen(r, model.Lane, usersport.TopicPurged, func(ctx context.Context, ev model.UserLifecycle) error {
		if ev.UserID == "" {
			return nil
		}
		return gone.Run(ctx, ev.UserID)
	})
	// gen:jobs
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter {
	return port.New(port.Cases{
		Reads:      biz.NewBlockReads(m.store),
		Raise:      biz.NewRaiseFlag(m.store, m.deps),
		Resolve:    biz.NewResolveFlag(m.store, m.deps),
		AutoHidden: biz.NewAutoHiddenIDs(m.store),
	})
}

// Export is the blocks and reports the member made, for the data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) (biz.Export, error) {
	return biz.NewExportMember(m.store).Run(ctx, userID)
}
