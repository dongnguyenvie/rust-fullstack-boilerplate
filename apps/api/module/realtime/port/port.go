// Package port is what the modules that push realtime events give the realtime module: the event
// types and their payloads, documented on GET /v1/realtime so clients get generated types.
package port

// Event is one realtime event type.
type Event struct {
	// Type is the envelope `type`, e.g. "messageAdded".
	Type string
	// Name is the OpenAPI component name of the envelope, e.g. "ChatMessageAddedEvent".
	Name string
	// Summary says when the event is sent.
	Summary string
	// Payload is a zero value of the `data` struct; its type gives the schema.
	Payload any
}

// Source is a module that pushes realtime events.
type Source interface {
	RealtimeEvents() []Event
}
