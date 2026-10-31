// Package http is the REST surface of the profiles module (own profile, discovery settings,
// pause, other members' public profiles, Spotify and its OAuth callback), one file per operation
// (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/middleware"
	"api/module/profiles/biz"
)

const tag = "profiles"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// op is a member operation of the profiles tag.
func (h *Handler) op(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Tags: []string{tag}, Summary: summary,
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerMyProfile(api)
	h.registerUpdateProfile(api)
	h.registerMyDiscoverySettings(api)
	h.registerUpdateDiscoverySettings(api)
	h.registerPauseProfile(api)
	h.registerResumeProfile(api)
	h.registerProfile(api)
	h.registerMyConnectedAccounts(api)
	h.registerConnectSpotify(api)
	h.registerDisconnectSpotify(api)
	h.registerSpotifyTopTracks(api)
	h.registerSearchSpotifyTracks(api)
	h.registerSetSpotifyAnthem(api)
	// gen:operations
}

// RegisterGin mounts Spotify's OAuth redirect target, /v1/oauth/spotify/callback.
func (h *Handler) RegisterGin(r gin.IRouter) {
	h.registerSpotifyCallback(r)
}
