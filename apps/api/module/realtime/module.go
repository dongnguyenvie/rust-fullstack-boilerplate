// Package realtime is the member-facing WebSocket endpoint GET /v1/realtime (auth, the per-member
// connections of component/realtime) and the documentation of every event type the modules push.
package realtime

import (
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	componentrealtime "api/component/realtime"
	"api/internal/platform"
	"api/module/realtime/biz"
	"api/module/realtime/port"
	rthttp "api/module/realtime/transport/http"
)

// Providers are the modules that push realtime events (ENG-571); internal/app checks at boot that
// no entry is nil. Their event types are documented on GET /v1/realtime.
type Providers struct {
	// Sources are the modules that push events (chats, matches).
	Sources []port.Source
}

// Module is the realtime module.
type Module struct {
	handler *rthttp.Handler
	close   *biz.CloseSessions
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	hub, _ := d.Realtime.(nethttp.Handler)
	m := &Module{handler: &rthttp.Handler{Hub: hub, Guards: d.Guards, Events: biz.Catalog(p.Sources)}}
	deps := biz.Deps{}
	if h, ok := d.Realtime.(*componentrealtime.Hub); ok {
		deps.Closer = h
		deps.SessionCloser = h
		h.SetMaxSocketsPerMember(d.Config.Realtime.MaxSocketsPerMember)
		h.SetRecheck(rthttp.Recheck(d.Guards))
	}
	m.close = biz.NewCloseSessions(deps)
	return m
}

// Register documents the endpoint.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// RegisterGin mounts the WebSocket route.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler.RegisterGin(r) }

// Jobs registers the listeners that close sockets (ENG-37); realtime has no job of its own.
func (m *Module) Jobs(r queue.Registry) {
	m.listen(r)
	// gen:jobs
}
