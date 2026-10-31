package model

// ProviderEvent is a mail provider event (MKT-17), already mapped to our shape.
type ProviderEvent struct {
	Type      string `json:"type"` // bounce, complaint or open
	Email     string `json:"email,omitempty"`
	MessageID string `json:"messageId,omitempty"`
}
