// Package twilio is the Twilio Programmable Messaging sender (SMS_PROVIDER=twilio).
package twilio

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"api/component/sms"
)

// Options are the TWILIO_* settings; ServiceSID wins over From.
type Options struct {
	AccountSID string
	AuthToken  string
	ServiceSID string
	From       string
}

// Sender posts to the Twilio Messages API.
type Sender struct {
	o      Options
	client *http.Client
	base   string
}

var _ sms.Sender = (*Sender)(nil)

// New returns a Twilio sender.
func New(o Options) *Sender {
	return &Sender{o: o, client: &http.Client{Timeout: 10 * time.Second}, base: "https://api.twilio.com"}
}

// Send implements sms.Sender.
func (s *Sender) Send(ctx context.Context, to, body string) error {
	form := url.Values{"To": {to}, "Body": {body}}
	if s.o.ServiceSID != "" {
		form.Set("MessagingServiceSid", s.o.ServiceSID)
	} else {
		form.Set("From", s.o.From)
	}
	endpoint := fmt.Sprintf("%s/2010-04-01/Accounts/%s/Messages.json", s.base, url.PathEscape(s.o.AccountSID))
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return err
	}
	req.SetBasicAuth(s.o.AccountSID, s.o.AuthToken)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := s.client.Do(req)
	if err != nil {
		return fmt.Errorf("twilio: %w", err)
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode >= 300 {
		msg, _ := io.ReadAll(io.LimitReader(res.Body, 2048))
		return fmt.Errorf("twilio: status %d: %s", res.StatusCode, msg)
	}
	return nil
}
