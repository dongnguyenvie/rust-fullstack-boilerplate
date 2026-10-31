// Package push sends mobile push notifications. Implementations live in sub-packages (expo/).
package push

import "context"

// Message is one notification to one device token.
type Message struct {
	To    string         `json:"to"`
	Title string         `json:"title,omitempty"`
	Body  string         `json:"body,omitempty"`
	Data  map[string]any `json:"data,omitempty"`
	Sound string         `json:"sound,omitempty"`
	Badge *int           `json:"badge,omitempty"`
	// ChannelID is the Android notification channel.
	ChannelID string `json:"channelId,omitempty"`
	// Priority is "default", "normal" or "high".
	Priority string `json:"priority,omitempty"`
	// TTL is how long the provider keeps the message for an offline device, in seconds.
	TTL *int `json:"ttl,omitempty"`
	// CollapseID replaces an earlier undelivered message with the same id.
	CollapseID string `json:"collapseId,omitempty"`
}

// Receipt is the provider's delivery outcome for one ticket id.
type Receipt struct {
	OK      bool
	Error   string
	Message string
}

// Ticket is the provider's answer for one message, in the order sent.
type Ticket struct {
	OK bool
	ID string
	// Error is the provider code, e.g. DeviceNotRegistered (the token must be disabled, NTF-10).
	Error   string
	Message string
}

// ErrorDeviceNotRegistered is the ticket error of a dead token.
const ErrorDeviceNotRegistered = "DeviceNotRegistered"

// Sender delivers messages.
type Sender interface {
	Send(ctx context.Context, msgs []Message) ([]Ticket, error)
	// Receipts fetches the delivery receipts of ticket ids; an id the provider has no receipt for
	// yet is absent from the result.
	Receipts(ctx context.Context, ids []string) (map[string]Receipt, error)
}
