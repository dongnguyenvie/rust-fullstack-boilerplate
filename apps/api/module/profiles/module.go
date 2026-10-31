// Package profiles is the member's profile (fields, prompts, interests, lifestyle, paid hide and
// incognito flags), pause, discovery settings, the public profile others see and Spotify
// (PRO-30..38, PRO-50..63, PRO-80..83, PRO-140..167) (plan BP-3.1). Its Spotify client sits in
// spotify/ (ENG-350).
package profiles

import (
	"context"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/profiles/biz"
	"api/module/profiles/model"
	"api/module/profiles/port"
	"api/module/profiles/spotify"
	"api/module/profiles/storage"
	profileshttp "api/module/profiles/transport/http"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Members are the account data, status changes and visibility of members (users).
	Members biz.Members
	// Passports are the applied Passport cities (users).
	Passports biz.Passports
	// Blocks reports blocked pairs (safety).
	Blocks biz.Blocks
	// Entitlements are the plan values (subscriptions).
	Entitlements biz.Entitlements
	// Photos are the approved photos and videos (photos).
	Photos biz.Photos
}

// Module is the profiles module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module. Spotify uses the Web API when SPOTIFY_CLIENT_ID is set, else the dev
// stub (PRO-167).
func New(d platform.Deps, p Providers) *Module {
	var api biz.SpotifyAPI = spotify.Stub{}
	if d.Config.Profiles.SpotifyClientID != "" {
		api = spotify.NewWeb(d.Config.Profiles.SpotifyClientID, d.Config.Profiles.SpotifyClientSecret)
	}
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Clock: d.Clock, Log: d.Log, Cache: d.Cache, Cipher: d.Cipher, Spotify: api,
			SpotifyRedirectURI: d.Config.Profiles.SpotifyRedirectURI, PublicWebURL: d.Config.PublicWebURL,
			Members: p.Members, Passports: p.Passports, Blocks: p.Blocks, Entitlements: p.Entitlements, Photos: p.Photos,
		},
	}
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter {
	return port.New(
		biz.NewPublicProfiles(m.store, m.deps),
		biz.NewAdminProfile(m.store, m.deps),
		biz.NewProfileText(m.store, m.deps),
	)
}

// Register adds the operations.
func (m *Module) Register(api huma.API) {
	(&profileshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// RegisterGin mounts the Spotify OAuth callback.
func (m *Module) RegisterGin(r gin.IRouter) {
	(&profileshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).RegisterGin(r)
}

// Jobs registers the daily Spotify refresh (PRO-163) and the listeners of the users lifecycle
// events (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	refresh := biz.NewRefreshStaleSpotify(m.store, m.deps)
	r.Register(model.JobSpotifyRefresh, func(ctx context.Context, _ queue.Job) error {
		return refresh.Run(ctx)
	})
	_ = r.Schedule(model.ScheduleSpotifyRefresh, model.CronSpotifyRefresh, model.JobSpotifyRefresh, nil)
	events.Listen(r, model.Lane, usersport.TopicOnboarded, biz.NewOnOnboarded(m.store, m.deps).Run)
	events.Listen(r, model.Lane, usersport.TopicPurged, biz.NewOnPurged(m.store, m.deps).Run)
	// gen:jobs
}

// Export is the profile part of the member's data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) (biz.Export, error) {
	return biz.NewExport(m.store, m.deps).Run(ctx, userID)
}
