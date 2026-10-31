// Package port is what other modules may use of the matches module (ENG-475): safety ends a pair's
// match on a block or report and lists the ended ones (SAF-4, SAF-13); the notifications push gate
// reads whether a match is still live (NTF-1, MAT-65); discovery leaves matched members out of the
// deck (DIS-3); the admin console counts matches (ADM-40). internal/app hands these adapters to the
// consumers' interfaces.
package port

import (
	"context"
	"strings"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	discoveryport "api/module/discovery/port"
	"api/module/matches/biz"
	"api/module/matches/model"
)

// State is the push-relevant state of one match.
type State struct {
	// Found is false when there is no such match.
	Found bool
	// Active is false once the match ended.
	Active    bool
	UserLowID string
	// UserHighID is the other member of the pair (stored in id order, MAT-2).
	UserHighID string
	ExpiresAt  *time.Time
	// HasMessage reports a conversation of the match with a message (MAT-61).
	HasMessage bool
}

// EndedMatch is a match of the member that ended.
type EndedMatch struct {
	MatchID   string
	OtherID   string
	MatchedAt time.Time
	EndedAt   time.Time
}

// Adapter answers other modules from the matches use cases.
type Adapter struct {
	state *biz.MatchState
	end   *biz.EndMatch
}

// New wraps the use cases.
func New(state *biz.MatchState, end *biz.EndMatch) *Adapter { return &Adapter{state: state, end: end} }

// State reads one match; HasMessage is only looked up for an active match.
func (a *Adapter) State(ctx context.Context, matchID string) (State, error) {
	m, written, err := a.state.Find(ctx, matchID)
	if err != nil || m == nil {
		return State{}, err
	}
	return State{
		Found: true, Active: m.UnmatchedAt == nil, UserLowID: m.UserLowID, UserHighID: m.UserHighID,
		ExpiresAt: m.ExpiresAt, HasMessage: written,
	}, nil
}

// EndBetween is SAF-4: ends the pair's live match with the reason (any case of a
// model.EndedReason value); a no-op without one.
func (a *Adapter) EndBetween(ctx context.Context, userA, userB, reason, actorID string) error {
	var by *string
	if actorID != "" {
		by = &actorID
	}
	_, err := a.end.EndBetween(ctx, userA, userB, model.EndedReason(strings.ToLower(reason)), by)
	return err
}

// EndedSince lists the member's matches that ended after since, newest end first.
func (a *Adapter) EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]EndedMatch, error) {
	rows, err := a.state.EndedSince(ctx, userID, since, limit)
	out := make([]EndedMatch, 0, len(rows))
	for _, m := range rows {
		if m.UnmatchedAt == nil {
			continue
		}
		out = append(out, EndedMatch{MatchID: m.ID, OtherID: m.Other(userID), MatchedAt: m.CreatedAt, EndedAt: *m.UnmatchedAt})
	}
	return out, err
}

// Deck is DIS-3, MAT-6: matched members, including ended matches, never come back in the deck.
type Deck struct{ partners *biz.Partners }

// NewDeck returns the deck exclusion.
func NewDeck(p *biz.Partners) *Deck { return &Deck{partners: p} }

var _ discoveryport.ExclusionProvider = (*Deck)(nil)

// ExcludedAmong implements discovery port.ExclusionProvider.
func (d *Deck) ExcludedAmong(ctx context.Context, viewerID string, candidateIDs []string) (map[string]bool, error) {
	return d.partners.Run(ctx, viewerID, candidateIDs)
}

// Metrics is the admin MetricSource of MATCHES (ADM-40).
type Metrics struct{ counts *biz.AdminCounts }

// NewMetrics returns the metric source.
func NewMetrics(c *biz.AdminCounts) *Metrics { return &Metrics{counts: c} }

var _ adminport.MetricSource = (*Metrics)(nil)

// Metrics implements admin port.MetricSource.
func (m *Metrics) Metrics() []enum.AdminMetric { return []enum.AdminMetric{enum.AdminMetricMatches} }

// Compute implements admin port.MetricSource.
func (m *Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	n, err := m.counts.MatchesMade(ctx, day.Start, day.End)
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
type Section struct{ counts *biz.AdminCounts }

// NewSection returns the detail section.
func NewSection(c *biz.AdminCounts) *Section { return &Section{counts: c} }

var _ adminport.UserDetailSection = (*Section)(nil)

// Name implements admin port.UserDetailSection.
func (s *Section) Name() string { return "matches" }

// Shape implements admin port.UserDetailSection.
func (s *Section) Shape() any { return MatchActivity{} }

// Load implements admin port.UserDetailSection.
func (s *Section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	n, err := s.counts.MatchCount(ctx, userID)
	if err != nil {
		return nil, err
	}
	return MatchActivity{Matches: n}, nil
}
