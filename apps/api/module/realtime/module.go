// Package realtime is the member-facing WebSocket endpoint GET /v1/realtime (auth, the per-member
// connections of component/realtime) and the documentation of every event type the modules push.
package realtime

import (
	"context"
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

// Module is the realtime module.
type Module struct {
	handler *rthttp.Handler
	d       platform.Deps
	closer  componentrealtime.Closer
}

// New builds the module; sources are the modules that push events.
func New(d platform.Deps, sources ...port.Source) *Module {
	hub, _ := d.Realtime.(nethttp.Handler)
	m := &Module{d: d, handler: &rthttp.Handler{Hub: hub, Guards: d.Guards, Events: biz.Catalog(sources)}}
	if h, ok := d.Realtime.(*componentrealtime.Hub); ok {
		m.closer = h
		h.SetMaxSocketsPerMember(d.Config.Realtime.MaxSocketsPerMember)
		h.SetRecheck(rthttp.Recheck(d.Guards))
	}
	return m
}

// Register documents the endpoint.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// RegisterGin mounts the WebSocket route.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler.RegisterGin(r) }

// Jobs starts the listener that closes sockets (ENG-37); realtime has no job of its own.
func (m *Module) Jobs(r queue.Registry) {
	// The listener that closes the sockets of a member whose session ended runs with the real queue.
	if _, ok := r.(queue.Queue); ok {
		go m.listen(context.Background())
	}
	// gen:jobs
}
