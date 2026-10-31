// Package http is the WebSocket endpoint GET /v1/realtime: the Gin route and the OpenAPI operation,
// one file per operation (ENG-355), with the token helper.
package http

import (
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/middleware"
	"api/module/realtime/biz"
	"api/module/realtime/model"
	"api/module/realtime/port"
)

// Handler serves the realtime endpoint.
type Handler struct {
	// Hub serves an authenticated upgrade; nil leaves the route out.
	Hub    nethttp.Handler
	Guards *middleware.Guards
	Events []port.Event
}

// tokenFromProtocol moves a token offered as a subprotocol into the Authorization header, so the
// member guard reads it; a request with an Authorization header keeps it.
func tokenFromProtocol(c *gin.Context) {
	if c.GetHeader("Authorization") == "" {
		if t := biz.TokenFromProtocols(c.Request.Header.Values("Sec-WebSocket-Protocol")); t != "" {
			c.Request.Header.Set("Authorization", "Bearer "+t)
		}
	}
	c.Next()
}

// RegisterGin mounts the WebSocket route.
func (h *Handler) RegisterGin(r gin.IRouter) {
	if h.Hub != nil {
		r.GET(model.Path, tokenFromProtocol, h.Guards.GinMemberAuth(), gin.WrapH(h.Hub))
	}
}

// Register documents the endpoint and its events.
func (h *Handler) Register(api huma.API) {
	h.registerRealtime(api)
	// gen:operations
}
