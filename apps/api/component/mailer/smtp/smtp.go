// Package smtp is the SMTP mailer (SMTP_* env); Mailpit in dev, SES / Resend / Postmark SMTP in
// production.
package smtp

import (
	"context"
	"fmt"

	"github.com/wneessen/go-mail"

	"api/component/mailer"
)

// Options are the SMTP_* settings.
type Options struct {
	Host     string
	Port     int
	User     string
	Password string
	// Secure is implicit TLS (port 465); otherwise STARTTLS when offered.
	Secure bool
	From   string
}

// Mailer is the SMTP mailer.Mailer.
type Mailer struct {
	client *mail.Client
	from   string
}

var _ mailer.Mailer = (*Mailer)(nil)

// New builds the client; nothing is dialled until Send.
func New(o Options) (*Mailer, error) {
	opts := []mail.Option{mail.WithPort(o.Port)}
	if o.Secure {
		opts = append(opts, mail.WithSSL())
	} else {
		opts = append(opts, mail.WithTLSPolicy(mail.TLSOpportunistic))
	}
	if o.User != "" {
		opts = append(opts, mail.WithSMTPAuth(mail.SMTPAuthAutoDiscover), mail.WithUsername(o.User), mail.WithPassword(o.Password))
	}
	c, err := mail.NewClient(o.Host, opts...)
	if err != nil {
		return nil, fmt.Errorf("smtp: %w", err)
	}
	return &Mailer{client: c, from: o.From}, nil
}

// Send implements mailer.Mailer.
func (m *Mailer) Send(ctx context.Context, msg mailer.Message) error {
	em := mail.NewMsg()
	from := msg.From
	if from == "" {
		from = m.from
	}
	if err := em.From(from); err != nil {
		return fmt.Errorf("smtp: from: %w", err)
	}
	if err := em.To(msg.To...); err != nil {
		return fmt.Errorf("smtp: to: %w", err)
	}
	if msg.ReplyTo != "" {
		if err := em.ReplyTo(msg.ReplyTo); err != nil {
			return fmt.Errorf("smtp: reply-to: %w", err)
		}
	}
	em.Subject(msg.Subject)
	for k, v := range msg.Headers {
		em.SetGenHeader(mail.Header(k), v)
	}
	switch {
	case msg.HTML != "" && msg.Text != "":
		em.SetBodyString(mail.TypeTextPlain, msg.Text)
		em.AddAlternativeString(mail.TypeTextHTML, msg.HTML)
	case msg.HTML != "":
		em.SetBodyString(mail.TypeTextHTML, msg.HTML)
	default:
		em.SetBodyString(mail.TypeTextPlain, msg.Text)
	}
	if err := m.client.DialAndSendWithContext(ctx, em); err != nil {
		return fmt.Errorf("smtp: send: %w", err)
	}
	return nil
}

// Close implements mailer.Mailer.
func (m *Mailer) Close() error { return nil }
