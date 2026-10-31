package observability

import (
	"log/slog"

	"github.com/posthog/posthog-go"
)

// Analytics records product events (analytics-event names of packages/core).
type Analytics interface {
	Capture(distinctID, event string, props map[string]any)
	Close() error
}

// NoopAnalytics drops every event (no POSTHOG_KEY).
type NoopAnalytics struct{}

// Capture implements Analytics.
func (NoopAnalytics) Capture(string, string, map[string]any) {}

// Close implements Analytics.
func (NoopAnalytics) Close() error { return nil }

// PostHog sends events to PostHog in batches.
type PostHog struct {
	client posthog.Client
	log    *slog.Logger
}

// NewAnalytics returns PostHog, or NoopAnalytics without a key.
func NewAnalytics(key, host string, log *slog.Logger) (Analytics, error) {
	if key == "" {
		return NoopAnalytics{}, nil
	}
	c, err := posthog.NewWithConfig(key, posthog.Config{Endpoint: host})
	if err != nil {
		return nil, err
	}
	return &PostHog{client: c, log: log}, nil
}

// Capture implements Analytics.
func (p *PostHog) Capture(distinctID, event string, props map[string]any) {
	err := p.client.Enqueue(posthog.Capture{DistinctId: distinctID, Event: event, Properties: posthog.Properties(props)})
	if err != nil {
		p.log.Warn("posthog: capture failed", "event", event, "err", err)
	}
}

// Close flushes pending events.
func (p *PostHog) Close() error { return p.client.Close() }
