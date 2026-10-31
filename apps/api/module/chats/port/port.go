// Package port is what other modules may use of the chats module (ENG-475): moderation resolves
// chat photos (CHA-8), the notifications push gate reads conversations, viewing presence, unread
// counts and call state (NTF-1, NTF-2, NTF-5), safety reads the conversation of a reported pair and
// its last messages (SAF-34), matches reads which matches have a message (MAT-61) and the admin
// console counts messages (ADM-40). internal/app hands these adapters to the consumers' interfaces.
package port

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/chats/biz"
)

// LastMessage is the preview of a conversation's last message on a match row.
type LastMessage struct {
	ID        string
	SenderID  string
	Kind      string
	Text      *string
	Mine      bool
	CreatedAt time.Time
}

// MatchSummary is MAT-21 for one member: the conversation (nil once the match ended), its last
// message (nil before the first) and the unread count.
type MatchSummary struct {
	ConversationID *string
	LastMessage    *LastMessage
	UnreadCount    int
}

// Conversation is the state of one conversation (the push gate, NTF-1).
type Conversation struct {
	ID        string
	MatchID   string
	MemberIDs []string
	ClosedAt  *time.Time
}

// EvidenceMessage is a message kept as report evidence (SAF-34): every kind, deleted and unsent
// ones included, with the object keys of its media.
type EvidenceMessage struct {
	ID              string
	SenderID        string
	Kind            string
	Text            *string
	CreatedAt       time.Time
	PhotoStatus     *string
	PhotoKey        *string
	PhotoBucket     *string
	GifURL          *string
	VoiceKey        *string
	VoiceBucket     *string
	VoiceDurationMs *int
	UnsentAt        *time.Time
}

// Chats is the chats module for other modules.
type Chats interface {
	// Conversation reads one conversation; ok false when it is gone.
	Conversation(ctx context.Context, conversationID string) (c Conversation, ok bool, err error)
	// OfPair is the conversation of the pair's match, "" when there is none (SAF-34).
	OfPair(ctx context.Context, a, b string) (string, error)
	// LastMessages is the last limit messages of the conversation, oldest first (SAF-34).
	LastMessages(ctx context.Context, conversationID string, limit int) ([]EvidenceMessage, error)
	// ResolvePhoto is CHA-8: the screening result of a chat photo message.
	ResolvePhoto(ctx context.Context, messageID string, approved bool) error
	// IsViewing is NTF-2: whether the member has the conversation open right now.
	IsViewing(ctx context.Context, userID, conversationID string) bool
	// UnreadMessages is the member's total unread messages (CHA-20, the NTF-5 badge).
	UnreadMessages(ctx context.Context, userID string) (int, error)
	// CallRinging reports whether a call is still ringing.
	CallRinging(ctx context.Context, callID string) (bool, error)
	// MatchSummary is MAT-21; the conversation is opened on demand for an active match.
	MatchSummary(ctx context.Context, userID, matchID string) (MatchSummary, error)
}

// Adapter answers other modules from the chats use cases.
type Adapter struct {
	state   *biz.ConversationState
	resolve *biz.ResolvePhoto
	viewing *biz.IsViewing
	unread  *biz.UnreadSummary
	ringing *biz.CallRinging
	summary *biz.MatchConversation
}

var _ Chats = (*Adapter)(nil)

// New wraps the use cases.
func New(state *biz.ConversationState, resolve *biz.ResolvePhoto, viewing *biz.IsViewing, unread *biz.UnreadSummary,
	ringing *biz.CallRinging, summary *biz.MatchConversation,
) *Adapter {
	return &Adapter{state: state, resolve: resolve, viewing: viewing, unread: unread, ringing: ringing, summary: summary}
}

// Conversation implements Chats.
func (a *Adapter) Conversation(ctx context.Context, conversationID string) (Conversation, bool, error) {
	row, err := a.state.Find(ctx, conversationID)
	if err != nil || row == nil {
		return Conversation{}, false, err
	}
	c := row.Conversation
	out := Conversation{ID: c.ID, MatchID: c.MatchID, ClosedAt: c.ClosedAt, MemberIDs: make([]string, len(row.Members))}
	for i, m := range row.Members {
		out.MemberIDs[i] = m.UserID
	}
	return out, true, nil
}

// OfPair implements Chats.
func (a *Adapter) OfPair(ctx context.Context, userA, userB string) (string, error) {
	return a.state.OfPair(ctx, userA, userB)
}

// LastMessages implements Chats.
func (a *Adapter) LastMessages(ctx context.Context, conversationID string, limit int) ([]EvidenceMessage, error) {
	rows, err := a.state.LastMessages(ctx, conversationID, limit)
	out := make([]EvidenceMessage, len(rows))
	for i, m := range rows {
		e := EvidenceMessage{
			ID: m.ID, SenderID: m.SenderID, Kind: string(m.Kind), Text: m.Text, CreatedAt: m.CreatedAt,
			PhotoKey: m.PhotoKey, PhotoBucket: m.PhotoBucket, GifURL: m.GifURL,
			VoiceKey: m.VoiceKey, VoiceBucket: m.VoiceBucket, VoiceDurationMs: m.VoiceDurationMs, UnsentAt: m.UnsentAt,
		}
		if m.PhotoStatus != nil {
			st := string(*m.PhotoStatus)
			e.PhotoStatus = &st
		}
		out[i] = e
	}
	return out, err
}

// ResolvePhoto implements Chats.
func (a *Adapter) ResolvePhoto(ctx context.Context, messageID string, approved bool) error {
	return a.resolve.Run(ctx, messageID, approved)
}

// IsViewing implements Chats.
func (a *Adapter) IsViewing(ctx context.Context, userID, conversationID string) bool {
	return a.viewing.Run(ctx, userID, conversationID)
}

// UnreadMessages implements Chats.
func (a *Adapter) UnreadMessages(ctx context.Context, userID string) (int, error) {
	sum, err := a.unread.Run(ctx, userID)
	return sum.Messages, err
}

// CallRinging implements Chats.
func (a *Adapter) CallRinging(ctx context.Context, callID string) (bool, error) {
	return a.ringing.Run(ctx, callID)
}

// MatchSummary implements Chats.
func (a *Adapter) MatchSummary(ctx context.Context, userID, matchID string) (MatchSummary, error) {
	sum, err := a.summary.Run(ctx, userID, matchID)
	if err != nil {
		return MatchSummary{}, err
	}
	out := MatchSummary{ConversationID: sum.ConversationID, UnreadCount: sum.UnreadCount}
	if m := sum.LastMessage; m != nil {
		out.LastMessage = &LastMessage{ID: m.ID, SenderID: m.SenderID, Kind: string(m.Kind), Text: m.Text, Mine: m.Mine, CreatedAt: m.CreatedAt}
	}
	return out, nil
}

// Metrics is the admin MetricSource of MESSAGES and FIRST_MESSAGES (ADM-40).
type Metrics struct{ counts *biz.AdminCounts }

// NewMetrics returns the metric source.
func NewMetrics(c *biz.AdminCounts) *Metrics { return &Metrics{counts: c} }

var _ adminport.MetricSource = (*Metrics)(nil)

// Metrics implements admin port.MetricSource.
func (m *Metrics) Metrics() []enum.AdminMetric {
	return []enum.AdminMetric{enum.AdminMetricMessages, enum.AdminMetricFirstMessages}
}

// Compute implements admin port.MetricSource.
func (m *Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	messages, err := m.counts.Messages(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	first, err := m.counts.FirstMessages(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	return []adminport.MetricValue{
		{Metric: enum.AdminMetricMessages, Dimensions: map[string]string{}, Value: float64(messages)},
		{Metric: enum.AdminMetricFirstMessages, Dimensions: map[string]string{}, Value: float64(first)},
	}, nil
}

// ChatStats is the "chat" section of a member's detail page.
type ChatStats struct {
	MessagesSent        int `json:"messagesSent"`
	OpenConversations   int `json:"openConversations"`
	ClosedConversations int `json:"closedConversations"`
	CallsMade           int `json:"callsMade"`
	CallsReceived       int `json:"callsReceived"`
}

// Section is the admin UserDetailSection "chat".
type Section struct{ counts *biz.AdminCounts }

// NewSection returns the detail section.
func NewSection(c *biz.AdminCounts) *Section { return &Section{counts: c} }

var _ adminport.UserDetailSection = (*Section)(nil)

// Name implements admin port.UserDetailSection.
func (s *Section) Name() string { return "chat" }

// Shape implements admin port.UserDetailSection.
func (s *Section) Shape() any { return ChatStats{} }

// Load implements admin port.UserDetailSection.
func (s *Section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	st, err := s.counts.Stats(ctx, userID)
	if err != nil {
		return nil, err
	}
	return ChatStats{
		MessagesSent: st.MessagesSent, OpenConversations: st.OpenConversations, ClosedConversations: st.ClosedConversations,
		CallsMade: st.CallsMade, CallsReceived: st.CallsReceived,
	}, nil
}
