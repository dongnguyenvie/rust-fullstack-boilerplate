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
}
