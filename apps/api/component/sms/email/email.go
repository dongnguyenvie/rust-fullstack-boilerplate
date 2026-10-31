// Package email is the SMS_PROVIDER=email demo sandbox (ACC-155): each SMS is mailed to
// <E.164 digits>@SMS_EMAIL_DOMAIN for a catch-all inbox such as Mailpit. The app refuses it in
// production and with an SMTP host that is not a catch-all (see AllowedSMTPHost).
package email

import (
	"context"
	"strings"

	"api/component/mailer"
	"api/component/sms"
)

// Sender mails each SMS.
type Sender struct {
	mailer mailer.Mailer
	domain string
}

var _ sms.Sender = (*Sender)(nil)

// New returns the sandbox sender.
func New(m mailer.Mailer, domain string) *Sender {
	if domain == "" {
		domain = "phone.test"
	}
	return &Sender{mailer: m, domain: domain}
}

// Address is the inbox of a phone number: +84901234567 -> 84901234567@<domain>.
func (s *Sender) Address(to string) string { return strings.TrimPrefix(to, "+") + "@" + s.domain }

// Send implements sms.Sender.
func (s *Sender) Send(ctx context.Context, to, body string) error {
	return s.mailer.Send(ctx, mailer.Message{To: []string{s.Address(to)}, Subject: "SMS to " + to, Text: body})
}

// AllowedSMTPHost reports a catch-all SMTP host (localhost, 127.0.0.1, a mailpit / mailhog host).
func AllowedSMTPHost(host string) bool {
	h := strings.ToLower(host)
	return h == "localhost" || h == "127.0.0.1" || strings.Contains(h, "mailpit") || strings.Contains(h, "mailhog")
}
