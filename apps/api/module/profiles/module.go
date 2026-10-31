// Package profiles is the member's profile (fields, prompts, interests, lifestyle, paid hide and
// incognito flags), pause, discovery settings, the public profile others see and Spotify
// (PRO-30..38, PRO-50..63, PRO-80..83, PRO-140..167) (plan HF-3.1).
package profiles

import (
	"context"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/module/profiles/biz"
	"api/module/profiles/model"
	"api/module/profiles/port"
	"api/module/profiles/storage"
	profileshttp "api/module/profiles/transport/http"
	usersport "api/module/users/port"
)

// Option wires what other modules provide.
type Option func(*biz.Deps)

// WithMembers sets the users module's member data.
func WithMembers(m biz.Members) Option { return func(d *biz.Deps) { d.Members = m } }

// WithPassports sets the users module's Passport.
func WithPassports(p biz.Passports) Option { return func(d *biz.Deps) { d.Passports = p } }

// WithBlocks sets the safety module's block checker.
func WithBlocks(b biz.BlockChecker) Option { return func(d *biz.Deps) { d.Blocks = b } }

// WithEntitlements sets the subscriptions module's entitlements.
func WithEntitlements(e biz.Entitlements) Option { return func(d *biz.Deps) { d.Entitlements = e } }

// WithPhotos sets the photos module.
func WithPhotos(p biz.Photos) Option { return func(d *biz.Deps) { d.Photos = p } }

// Module is the profiles module.
type Module struct {
	svc     *biz.Service
	handler *profileshttp.Handler
	port    *port.Adapter
}

// New builds the module. Spotify uses the Web API when SPOTIFY_CLIENT_ID is set, else the dev
// stub (PRO-167).
func New(d platform.Deps, opts ...Option) *Module {
	var spotify biz.SpotifyAPI = storage.SpotifyStub{}
	if d.Config.Profiles.SpotifyClientID != "" {
		spotify = storage.NewSpotifyWeb(d.Config.Profiles.SpotifyClientID, d.Config.Profiles.SpotifyClientSecret)
	}
	bd := biz.Deps{
		Store: storage.New(d.DB), Spotify: spotify, Cache: d.Cache, Cipher: d.Cipher,
		Clock: d.Clock, Log: d.Log, SpotifyRedirectURI: d.Config.Profiles.SpotifyRedirectURI,
		PublicWebURL: d.Config.PublicWebURL,
	}
	for _, opt := range opts {
		opt(&bd)
	}
	svc := biz.New(bd)
	return &Module{svc: svc, handler: &profileshttp.Handler{Svc: svc, Guards: d.Guards}, port: port.New(svc)}
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter { return m.port }

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// RegisterGin mounts the Spotify OAuth callback.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler.RegisterGin(r) }

// Jobs registers the daily Spotify refresh (PRO-163) and the listeners of the users lifecycle
// events (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobSpotifyRefresh, func(ctx context.Context, _ queue.Job) error {
		return m.svc.RefreshStaleSpotify(ctx)
	})
	_ = r.Schedule(model.ScheduleSpotifyRefresh, model.CronSpotifyRefresh, model.JobSpotifyRefresh, nil)
	events.Listen(r, model.Lane, usersport.TopicOnboarded, m.svc.OnOnboarded)
	events.Listen(r, model.Lane, usersport.TopicPurged, m.svc.OnPurged)
	// gen:jobs
}
