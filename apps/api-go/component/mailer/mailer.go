// Package mailer sends email. Implementations live in sub-packages: smtp/ (wneessen/go-mail) and
// log/ (writes the mail to the log, used when SMTP_HOST is empty).
package mailer

import "context"

// Message is one email. From empty uses the mailer's default sender (MAIL_FROM).
type Message struct {
	From    string
	To      []string
	ReplyTo string
	Subject string
	HTML    string
	Text    string
	Headers map[string]string
}

// Mailer sends messages.
type Mailer interface {
	Send(ctx context.Context, m Message) error
	Close() error
}
