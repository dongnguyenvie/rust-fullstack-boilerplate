// Package realtime is the member-facing WebSocket endpoint GET /v1/realtime (auth, the per-member
// connections of component/realtime) and the documentation of every event type the modules push.
package realtime

import (
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	"api/internal/platform"
	"api/module/realtime/biz"
	"api/module/realtime/port"
	rthttp "api/module/realtime/transport/http"
)

// Module is the realtime module.
type Module struct{ handler *rthttp.Handler }

// New builds the module; sources are the modules that push events.
func New(d platform.Deps, sources ...port.Source) *Module {
	hub, _ := d.Realtime.(nethttp.Handler)
	return &Module{handler: &rthttp.Handler{Hub: hub, Guards: d.Guards, Events: biz.Catalog(sources)}}
}

// Register documents the endpoint.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// RegisterGin mounts the WebSocket route.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler.RegisterGin(r) }

// Jobs has none.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
