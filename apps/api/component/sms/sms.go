// Package sms sends text messages for phone sign-in (ACC-150..155). Implementations live in
// sub-packages, picked by SMS_PROVIDER: stub/ (log, dev only), email/ (ACC-155 demo sandbox),
// twilio/.
package sms

import "context"

// Sender sends one SMS to an E.164 number.
type Sender interface {
	Send(ctx context.Context, to, body string) error
}
