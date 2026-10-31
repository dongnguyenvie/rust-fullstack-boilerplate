package biz

import (
	"context"

	"api/internal/enum"
	adminport "api/module/admin/port"
	discoveryport "api/module/discovery/port"
)

// Deck is DIS-3: anyone the viewer swiped leaves their deck until a rewind deletes the swipe. It
// also feeds the deck boosts: members who liked the viewer (DIS-10) and who super liked them
// (DIS-42), still unswiped.
type Deck struct{ store Store }

// NewDeck returns the deck provider.
func NewDeck(store Store) *Deck { return &Deck{store: store} }

var (
	_ discoveryport.ExclusionProvider = (*Deck)(nil)
	_ discoveryport.LikerProvider     = (*Deck)(nil)
)

// ExcludedUserIDs implements discovery port.ExclusionProvider.
func (d *Deck) ExcludedUserIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.Swiped(ctx, viewerID)
}

// LikedViewerIDs implements discovery port.LikerProvider.
func (d *Deck) LikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.UnswipedSenders(ctx, viewerID, positive)
}

// SuperLikedViewerIDs implements discovery port.LikerProvider: newest super like first.
func (d *Deck) SuperLikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.UnswipedSenders(ctx, viewerID, []string{string(enum.SwipeActionSuperLike)})
}

// AdminStore counts swipes for the admin console.
type AdminStore interface {
	// SwipesByAction counts the non-demo swipes made in [start, end) per action.
	SwipesByAction(ctx context.Context, day adminport.MetricDay) (map[string]int, error)
	// Activity counts the member's swipes and likes sent.
	Activity(ctx context.Context, userID string) (swipes, likes int, err error)
}

// Metrics is the admin MetricSource of SWIPES (ADM-40): the total and one row per action.
type Metrics struct{ store AdminStore }

// NewMetrics returns the metric source.
func NewMetrics(store AdminStore) *Metrics { return &Metrics{store: store} }

var _ adminport.MetricSource = (*Metrics)(nil)

// Metrics implements admin port.MetricSource.
func (m *Metrics) Metrics() []enum.AdminMetric { return []enum.AdminMetric{enum.AdminMetricSwipes} }

// Compute implements admin port.MetricSource.
func (m *Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	counts, err := m.store.SwipesByAction(ctx, day)
	if err != nil {
		return nil, err
	}
	total := 0
	out := []adminport.MetricValue{}
	for action, n := range counts {
		total += n
		out = append(out, adminport.MetricValue{Metric: enum.AdminMetricSwipes, Dimensions: map[string]string{"action": action}, Value: float64(n)})
	}
	return append([]adminport.MetricValue{{Metric: enum.AdminMetricSwipes, Dimensions: map[string]string{}, Value: float64(total)}}, out...), nil
}

// SwipeActivity is the "swipes" section of a member's detail page.
type SwipeActivity struct {
	Swipes int `json:"swipes"`
	Likes  int `json:"likes" doc:"Likes and super likes sent"`
}

// Section is the admin UserDetailSection "swipes".
type Section struct{ store AdminStore }

// NewSection returns the detail section.
func NewSection(store AdminStore) *Section { return &Section{store: store} }

var _ adminport.UserDetailSection = (*Section)(nil)

// Name implements admin port.UserDetailSection.
func (s *Section) Name() string { return "swipes" }

// Shape implements admin port.UserDetailSection.
func (s *Section) Shape() any { return SwipeActivity{} }

// Load implements admin port.UserDetailSection.
func (s *Section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	swipes, likes, err := s.store.Activity(ctx, userID)
	if err != nil {
		return nil, err
	}
	return SwipeActivity{Swipes: swipes, Likes: likes}, nil
}
