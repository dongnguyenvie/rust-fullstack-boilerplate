package biz

import (
	"context"

	"api/internal/enum"
	adminport "api/module/admin/port"
	discoveryport "api/module/discovery/port"
)

// Deck is DIS-3, MAT-6: matched members, including ended matches, never come back in the deck.
type Deck struct{ store Store }

// NewDeck returns the deck exclusion.
func NewDeck(store Store) *Deck { return &Deck{store: store} }

var _ discoveryport.ExclusionProvider = (*Deck)(nil)

// ExcludedUserIDs implements discovery port.ExclusionProvider.
func (d *Deck) ExcludedUserIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.Partners(ctx, viewerID)
}

// AdminStore counts matches for the admin console.
type AdminStore interface {
	// MatchesMade counts the matches made in [start, end) between non-demo members.
	MatchesMade(ctx context.Context, day adminport.MetricDay) (int, error)
	// MatchCount counts the member's matches, active or ended.
	MatchCount(ctx context.Context, userID string) (int, error)
}

// Metrics is the admin MetricSource of MATCHES (ADM-40).
type Metrics struct{ store AdminStore }

// NewMetrics returns the metric source.
func NewMetrics(store AdminStore) *Metrics { return &Metrics{store: store} }

var _ adminport.MetricSource = (*Metrics)(nil)

// Metrics implements admin port.MetricSource.
func (m *Metrics) Metrics() []enum.AdminMetric { return []enum.AdminMetric{enum.AdminMetricMatches} }

// Compute implements admin port.MetricSource.
func (m *Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	n, err := m.store.MatchesMade(ctx, day)
	if err != nil {
		return nil, err
	}
	return []adminport.MetricValue{{Metric: enum.AdminMetricMatches, Dimensions: map[string]string{}, Value: float64(n)}}, nil
}

// MatchActivity is the "matches" section of a member's detail page.
type MatchActivity struct {
	Matches int `json:"matches" doc:"Matches made, active or ended"`
}

// Section is the admin UserDetailSection "matches".
type Section struct{ store AdminStore }

// NewSection returns the detail section.
func NewSection(store AdminStore) *Section { return &Section{store: store} }

var _ adminport.UserDetailSection = (*Section)(nil)

// Name implements admin port.UserDetailSection.
func (s *Section) Name() string { return "matches" }

// Shape implements admin port.UserDetailSection.
func (s *Section) Shape() any { return MatchActivity{} }

// Load implements admin port.UserDetailSection.
func (s *Section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	n, err := s.store.MatchCount(ctx, userID)
	if err != nil {
		return nil, err
	}
	return MatchActivity{Matches: n}, nil
}
