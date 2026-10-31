// Package stub is the SMS sender that only logs the message (SMS_PROVIDER=stub, refused in
// production).
package stub

import (
	"context"
	"log/slog"

	"api/component/sms"
)

// Sender logs messages.
type Sender struct{ log *slog.Logger }

var _ sms.Sender = (*Sender)(nil)

// New returns a logging sender.
func New(log *slog.Logger) *Sender { return &Sender{log: log} }

// Send implements sms.Sender.
func (s *Sender) Send(ctx context.Context, to, body string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	s.log.InfoContext(ctx, "sms (stub, not sent)", "to", to, "body", body)
	return nil
}
