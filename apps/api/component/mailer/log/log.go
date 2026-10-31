// Package log is the mailer that writes each message to the log instead of sending it.
package log

import (
	"context"
	"log/slog"

	"api/component/mailer"
)

// Mailer logs messages.
type Mailer struct{ log *slog.Logger }

var _ mailer.Mailer = (*Mailer)(nil)

// New returns a logging mailer.
func New(log *slog.Logger) *Mailer { return &Mailer{log: log} }

// Send implements mailer.Mailer.
func (m *Mailer) Send(ctx context.Context, msg mailer.Message) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	m.log.InfoContext(ctx, "mail (not sent)", "to", msg.To, "subject", msg.Subject, "text", msg.Text)
	return nil
}

// Close implements mailer.Mailer.
func (m *Mailer) Close() error { return nil }
