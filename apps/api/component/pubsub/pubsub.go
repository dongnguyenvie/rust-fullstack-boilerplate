// Package pubsub publishes messages to topics for in-process or cross-process subscribers (a
// later SSE / WebSocket transport). Delivery is at most once: a subscriber whose buffer is full
// misses messages, as with Redis pub/sub. Implementations live in sub-packages (memory/).
package pubsub

import (
	"context"
	"time"
)

// Message is one published payload.
type Message struct {
	Topic       string
	Payload     []byte
	PublishedAt time.Time
}

// Subscription receives the messages of one topic until Close or until the ctx given to
// Subscribe is done; then C is closed.
type Subscription interface {
	C() <-chan Message
	Close()
}

// PubSub is the publish / subscribe component.
type PubSub interface {
	Publish(ctx context.Context, topic string, payload []byte) error
	Subscribe(ctx context.Context, topic string) (Subscription, error)
	// Close ends every subscription; later calls fail.
	Close() error
}
