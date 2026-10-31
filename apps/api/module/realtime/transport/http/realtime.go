// Package http is the WebSocket endpoint GET /v1/realtime: a plain Gin route (huma cannot
// upgrade) behind member auth, and its OpenAPI operation whose 101 response is a oneOf of the
// event envelopes the modules push.
package http

import (
	"context"
	nethttp "net/http"
	"net/http/httptest"
	"reflect"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/common/apperror/problem"
	"api/component/realtime"
	"api/middleware"
	"api/module/realtime/model"
)

// Recheck returns the per-ping session check of the hub: it runs the member guard on a bearer
// token and reports whether it still passes (not revoked, not banned, not expired).
func Recheck(g *middleware.Guards) func(ctx context.Context, token string) bool {
	if g == nil {
		return nil
	}
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.GET("/", g.GinMemberAuth(), func(c *gin.Context) { c.Status(nethttp.StatusNoContent) })
	return func(ctx context.Context, token string) bool {
		req, err := nethttp.NewRequestWithContext(ctx, nethttp.MethodGet, "/", nil)
		if err != nil {
			return false
		}
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code == nethttp.StatusNoContent
	}
}

// registerRealtime documents the endpoint and its events (the 101 response is a oneOf of them).
func (h *Handler) registerRealtime(api huma.API) {
	oas := api.OpenAPI()
	reg := oas.Components.Schemas
	refs := make([]*huma.Schema, 0, len(h.Events))
	for _, e := range h.Events {
		if e.Envelope != nil {
			refs = append(refs, reg.Schema(reflect.TypeOf(e.Envelope), true, e.Name))
			continue
		}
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
		refs = append(refs, &huma.Schema{Ref: "#/components/schemas/" + e.Name})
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
			"(the oneOf of the 101 response); events go to the member's own connections, other devices included, " +
			"and a client watching one conversation filters by `conversationId`. " +
			"The session is re-checked on every ping. Close codes: `1001` the server is shutting down (reconnect); " +
			"`4001` the session ended (sign-out, revocation, ban, suspension or an expired token: refresh the " +
			"token or sign out, never reconnect blindly); `4008` the client was too slow and missed events " +
			"(reconnect and refetch); `4029` the member has too many open sockets (default 10).",
		Tags:     []string{"realtime"},
		Security: middleware.MemberSecurity,
		Responses: map[string]*huma.Response{
			"101": {Description: "Switching protocols; then one of these frames at a time", Content: map[string]*huma.MediaType{
				"application/json": {Schema: &huma.Schema{OneOf: refs}},
			}},
			"401": {Description: "Unauthenticated", Content: problemRef},
		},
	})

	// gen:operations
}
