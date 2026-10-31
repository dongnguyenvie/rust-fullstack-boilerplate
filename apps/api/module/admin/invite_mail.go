package admin

import (
	"context"

	"api/component/mailer/templates"
)

// inviteMail sends the admin invitation (template `admin-invite`).
type inviteMail struct {
	mails  *templates.Mailer
	webURL string
}

func (m inviteMail) SendInvite(ctx context.Context, to, role, temporaryPassword string) error {
	return m.mails.Send(ctx, "admin-invite", to, templates.Data{
		"role": role, "temporaryPassword": temporaryPassword, "signInUrl": m.webURL + "/admin",
	})
}
