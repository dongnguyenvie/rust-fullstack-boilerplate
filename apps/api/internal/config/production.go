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
// stub screening and face-verification providers (the face stub scores 99) and the log mailer
// (an empty SMTP_HOST writes one-time codes to the logs).
func (c *Config) validateProduction() []error {
	var errs []error
	if c.MaxSocketsInvalid() {
		errs = append(errs, fmt.Errorf("config: REALTIME_MAX_SOCKETS_PER_MEMBER must be positive (got %d)", c.Realtime.MaxSocketsPerMember))
	}
	if !c.IsProduction() {
		return errs
	}
	for name, v := range map[string]string{
		"PHOTO_SCREENING_PROVIDER":   c.Moderation.PhotoScreeningProvider,
		"VIDEO_SCREENING_PROVIDER":   c.Moderation.VideoScreeningProvider,
		"FACE_VERIFICATION_PROVIDER": c.Moderation.FaceVerificationProvider,
	} {
		if v == "stub" {
			errs = append(errs, fmt.Errorf("config: %s=stub is refused in production", name))
		}
	}
	if c.Mail.SMTPHost == "" {
		errs = append(errs, errors.New("config: SMTP_HOST is required in production (an empty one logs mails, one-time codes included)"))
	}
	return errs
}

// MaxSocketsInvalid reports a non-positive REALTIME_MAX_SOCKETS_PER_MEMBER.
func (c *Config) MaxSocketsInvalid() bool { return c.Realtime.MaxSocketsPerMember < 1 }
