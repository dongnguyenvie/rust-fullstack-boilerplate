// Package http is the WebSocket endpoint GET /v1/realtime: a plain Gin route (huma cannot
// upgrade) behind member auth, and its OpenAPI operation whose 101 response is a oneOf of the
// event envelopes the modules push.
package http

import (
	nethttp "net/http"
	"reflect"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/common/apperror/problem"
	"api/component/realtime"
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
	oas := api.OpenAPI()
	reg := oas.Components.Schemas
	refs := make([]*huma.Schema, 0, len(h.Events))
	mapping := map[string]string{}
	var types []string
	for _, e := range h.Events {
		data := reg.Schema(reflect.TypeOf(e.Payload), true, e.Name+"Data")
		reg.Map()[e.Name] = &huma.Schema{
			Type:        huma.TypeObject,
			Description: e.Summary,
			Required:    []string{"type", "data"},
			Properties: map[string]*huma.Schema{
				"type": {Type: huma.TypeString, Enum: []any{e.Type}},
				"data": data,
			},
		}
		ref := "#/components/schemas/" + e.Name
		refs = append(refs, &huma.Schema{Ref: ref})
		mapping[e.Type] = ref
		types = append(types, "`"+e.Type+"`")
	}
	reg.Map()["RealtimeEvent"] = &huma.Schema{
		Description:   "One frame on GET /v1/realtime: a JSON envelope { type, data }.",
		OneOf:         refs,
		Discriminator: &huma.Discriminator{PropertyName: "type", Mapping: mapping},
	}
	problemRef := map[string]*huma.MediaType{problem.ContentType: {Schema: &huma.Schema{Ref: "#/components/schemas/Problem"}}}
	oas.AddOperation(&huma.Operation{
		OperationID: "realtime",
		Method:      nethttp.MethodGet,
		Path:        model.DocPath,
		Summary:     "Realtime events (WebSocket)",
		Description: "Upgrades to a WebSocket that pushes the member's events, replacing the GraphQL subscriptions. " +
			"Authenticate with the `Authorization: Bearer <access token>` header or, from a browser, by offering the " +
			"subprotocols `" + realtime.Subprotocol + "` and `" + model.TokenProtocolPrefix + "<access token>` " +
			"(`Sec-WebSocket-Protocol`); the server selects `" + realtime.Subprotocol + "`. The token is never read " +
			"from the query string. The server pings every 30 s. Every frame is a JSON envelope `{ type, data }` " +
			"(`RealtimeEvent`); events go to the member's own connections, other devices included, and a client " +
			"watching one conversation filters by `conversationId`. Types: " + strings.Join(types, ", ") + ".",
		Tags:     []string{"realtime"},
		Security: middleware.MemberSecurity,
		Responses: map[string]*huma.Response{
			"101": {Description: "Switching protocols; then frames of RealtimeEvent", Content: map[string]*huma.MediaType{
				"application/json": {Schema: &huma.Schema{Ref: "#/components/schemas/RealtimeEvent"}},
			}},
			"401": {Description: "Unauthenticated", Content: problemRef},
		},
	})
}
