// Package support is the member support and feedback requests and the admin inbox.
package support

import (
	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/platform"
	filesport "api/module/files/port"
	"api/module/support/biz"
	"api/module/support/storage"
	supporthttp "api/module/support/transport/http"
)

// Module is the support module.
type Module struct {
	handler *supporthttp.Handler
	mails   *biz.Mails
}

// New builds the module; files is the files module's port.
func New(d platform.Deps, files filesport.Files) *Module {
	mails := biz.NewMails(d.Jobs, templates.New(d.Mailer), d.Config.SupportInboxEmail, d.Config.PublicWebURL, d.Log)
	svc := biz.New(storage.New(d.DB), files, mails, d.Audit, d.Clock)
	return &Module{
		handler: &supporthttp.Handler{Svc: svc, Guards: d.Guards, Tokens: d.Tokens, RateLimit: d.RateLimit},
		mails:   mails,
	}
}

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the mail job.
func (m *Module) Jobs(r queue.Registry) {
	r.Register(biz.JobMail, m.mails.Handle)
	// gen:jobs
}
