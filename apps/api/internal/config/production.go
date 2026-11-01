package config

import (
	"errors"
	"fmt"
)

// Realtime holds the WebSocket limits (ENG-37).
type Realtime struct {
	// MaxSocketsPerMember caps the open sockets of one member; above it a socket closes with 4029.
	MaxSocketsPerMember int `env:"REALTIME_MAX_SOCKETS_PER_MEMBER" envDefault:"10"`
}

// validateProduction refuses, with APP_ENV=production, what only a development machine may run:
// the log mailer (an empty SMTP_HOST writes
// one-time codes to the logs).
func (c *Config) validateProduction() []error {
	var errs []error
	if c.MaxSocketsInvalid() {
		errs = append(errs, fmt.Errorf("config: REALTIME_MAX_SOCKETS_PER_MEMBER must be positive (got %d)", c.Realtime.MaxSocketsPerMember))
	}
	if !c.IsProduction() {
		return errs
	}
	if c.Mail.SMTPHost == "" {
		errs = append(errs, errors.New("config: SMTP_HOST is required in production (an empty one logs mails, one-time codes included)"))
	}
	return errs
}

// MaxSocketsInvalid reports a non-positive REALTIME_MAX_SOCKETS_PER_MEMBER.
func (c *Config) MaxSocketsInvalid() bool { return c.Realtime.MaxSocketsPerMember < 1 }
