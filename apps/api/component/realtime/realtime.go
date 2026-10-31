// Package realtime pushes events to signed-in members over one WebSocket endpoint
// (GET /v1/realtime), replacing the GraphQL subscriptions. Fan-out goes through the pubsub
// component, so with a shared PUBSUB_DRIVER a member connected to any API process gets the event.
//
// Every frame is a JSON envelope { type, data }. A member's connections receive what is sent to
// the member and to the rooms the member joined (e.g. a match, for typing indicators).
//
// A socket ends with the session behind it: 4001 on sign-out, revocation, ban, suspension or an
// expired token (the token is re-checked on every ping), 4008 when the client is too slow, 4029
// above REALTIME_MAX_SOCKETS_PER_MEMBER sockets, 1001 on shutdown (D6, ENG-37).
package realtime

import (
	"context"
	"encoding/json"

	"github.com/coder/websocket"
)

// Subprotocol is the WebSocket subprotocol the hub selects when a client offers it (browsers offer
// it beside their access token, see module/realtime).
const Subprotocol = "heartflint.realtime.v1"

// Envelope is one frame sent to a client. Type names the event (e.g. "match.created"); the payload
// shapes are documented as OpenAPI components by the modules that send them.
type Envelope struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data"`
}

// NewEnvelope encodes data under type.
func NewEnvelope(typ string, data any) (Envelope, error) {
	raw, err := json.Marshal(data)
	if err != nil {
		return Envelope{}, err
	}
	return Envelope{Type: typ, Data: raw}, nil
}

// Sender is what modules use to push events.
type Sender interface {
	// SendToUser delivers to every open connection of the member.
	SendToUser(ctx context.Context, userID string, e Envelope) error
	// SendToRoom delivers to every connection that joined room.
	SendToRoom(ctx context.Context, room string, e Envelope) error
	// Join adds the member's connections (current ones, on every process) to room; Leave removes them.
	Join(ctx context.Context, userID, room string) error
	Leave(ctx context.Context, userID, room string) error
}

// Closer ends the sockets of a member (ENG-37): code is a close code of the hub (CodeSessionEnded
// on sign-out, revocation, ban or suspension).
type Closer interface {
	CloseUser(ctx context.Context, userID string, code websocket.StatusCode, reason string) error
}

// SessionCloser ends the sockets of one session only (sign-out of one device).
type SessionCloser interface {
	CloseSession(ctx context.Context, userID, sessionID string, code websocket.StatusCode, reason string) error
}

var (
	_ Closer        = (*Hub)(nil)
	_ SessionCloser = (*Hub)(nil)
)
