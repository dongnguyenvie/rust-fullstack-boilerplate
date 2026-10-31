package biz

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
)

type adminStore interface {
	// CountMessages counts messages of non-demo senders created in [start, end).
	CountMessages(ctx context.Context, start, end time.Time) (int, error)
	// CountFirstMessages counts conversations whose first message (non-demo sender) is in [start, end).
	CountFirstMessages(ctx context.Context, start, end time.Time) (int, error)
	// ChatStats is the chat activity of a member for the admin console.
	ChatStats(ctx context.Context, userID string) (ChatStats, error)
}

// ChatStats is the chat section of a member's detail page.
type ChatStats struct {
	MessagesSent        int `json:"messagesSent"`
	OpenConversations   int `json:"openConversations"`
	ClosedConversations int `json:"closedConversations"`
	CallsMade           int `json:"callsMade"`
	CallsReceived       int `json:"callsReceived"`
}

// MetricSource is the admin dashboard metrics this module owns (ADM-40): MESSAGES and
// FIRST_MESSAGES.
type MetricSource struct{ s *Service }

var _ adminport.MetricSource = MetricSource{}

// Metrics returns the metric source of the module.
func (s *Service) Metrics() MetricSource { return MetricSource{s: s} }

// Metrics implements adminport.MetricSource.
func (MetricSource) Metrics() []enum.AdminMetric {
	return []enum.AdminMetric{enum.AdminMetricMessages, enum.AdminMetricFirstMessages}
}

// Compute implements adminport.MetricSource.
func (m MetricSource) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	messages, err := m.s.store.CountMessages(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	first, err := m.s.store.CountFirstMessages(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	return []adminport.MetricValue{
		{Metric: enum.AdminMetricMessages, Dimensions: map[string]string{}, Value: float64(messages)},
		{Metric: enum.AdminMetricFirstMessages, Dimensions: map[string]string{}, Value: float64(first)},
	}, nil
}

// UserDetailSection is the "chat" block of a member's detail page.
type UserDetailSection struct{ s *Service }

var _ adminport.UserDetailSection = UserDetailSection{}

// UserDetail returns the user detail section of the module.
func (s *Service) UserDetail() UserDetailSection { return UserDetailSection{s: s} }

// Name implements adminport.UserDetailSection.
func (UserDetailSection) Name() string { return "chat" }

// Shape implements adminport.UserDetailSection.
func (UserDetailSection) Shape() any { return ChatStats{} }

// Load implements adminport.UserDetailSection.
func (u UserDetailSection) Load(ctx context.Context, userID string, _ bool) (any, error) {
	return u.s.store.ChatStats(ctx, userID)
}
