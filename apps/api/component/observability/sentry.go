package observability

import (
	"time"

	"github.com/getsentry/sentry-go"
)

// SentryOptions are the SENTRY_* settings; a negative sample rate picks the default (0.1 in
// production, 1 elsewhere).
type SentryOptions struct {
	DSN         string
	Environment string
	Release     string
	SampleRate  float64
	Production  bool
}

// SetupSentry initialises Sentry; without a DSN it does nothing. The returned flush runs at
// shutdown.
func SetupSentry(o SentryOptions) (func(), error) {
	if o.DSN == "" {
		return func() {}, nil
	}
	rate := o.SampleRate
	if rate < 0 {
		rate = 1
		if o.Production {
			rate = 0.1
		}
	}
	if err := sentry.Init(sentry.ClientOptions{
		Dsn:              o.DSN,
		Environment:      o.Environment,
		Release:          o.Release,
		EnableTracing:    true,
		TracesSampleRate: rate,
	}); err != nil {
		return nil, err
	}
	return func() { sentry.Flush(2 * time.Second) }, nil
}

// CaptureError reports err to Sentry (a no-op when Sentry is off).
func CaptureError(err error) {
	if err != nil {
		sentry.CaptureException(err)
	}
}
