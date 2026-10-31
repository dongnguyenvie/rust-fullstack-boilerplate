// Package support is the member support and feedback requests and the admin inbox.
package support

import (
	"strings"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/component/ratelimit"
	"api/component/tokenprovider"
	"api/internal/platform"
	"api/middleware"
	"api/module/support/biz"
	"api/module/support/model"
	"api/module/support/storage"
	supporthttp "api/module/support/transport/http"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Files presigns, confirms and reads the screenshots (files).
	Files biz.Files
	// Members answers the account behind signed-in requests (users).
	Members biz.Members
}

// Module is the support module.
type Module struct {
	store     *storage.Store
	deps      biz.Deps
	guards    *middleware.Guards
	tokens    tokenprovider.Provider
	rateLimit ratelimit.Limiter
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store: storage.New(d.DB), guards: d.Guards, tokens: d.Tokens, rateLimit: d.RateLimit,
		deps: biz.Deps{
			Clock: d.Clock, Log: d.Log, Audit: d.Audit, Jobs: d.Jobs, Mail: templates.New(d.Mailer),
			InboxEmail: d.Config.SupportInboxEmail,
			AdminURL:   strings.TrimRight(d.Config.PublicWebURL, "/") + "/admin/support",
			Files:      p.Files, Members: p.Members,
		},
	}
}

// Register adds the operations under /v1/support-requests and /v1/admin/support-requests.
func (m *Module) Register(api huma.API) {
	(&supporthttp.Handler{
		Store: m.store, Deps: m.deps, Guards: m.guards, Tokens: m.tokens, RateLimit: m.rateLimit,
	}).Register(api)
}

// Jobs binds the mail job.
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobMail, biz.NewSendMail(m.deps).Run)
	// gen:jobs
}
