package app

import (
	"context"
	"log/slog"
	"time"

	"gorm.io/gorm"

	"api/component/events"
	eventspostgres "api/component/events/postgres"
	"api/component/queue"
)

// eventsQueue is the queue the modules' Jobs receive once the outbox is wired: a listener that
// events.Listen registers is also routed to the relay (events.Router), and the relay starts with
// the workers, so it runs exactly where they run (ENG-474, ENG-488).
type eventsQueue struct {
	queue.Queue
	outbox events.Outbox
	relay  *events.Relay
}

var (
	_ queue.Queue   = (*eventsQueue)(nil)
	_ events.Router = (*eventsQueue)(nil)
)

// Route implements events.Router.
func (q *eventsQueue) Route(lane, topic string) { q.outbox.Route(lane, topic) }

// Start runs the queue workers, then the relay.
func (q *eventsQueue) Start(ctx context.Context) error {
	if err := q.Queue.Start(ctx); err != nil {
		return err
	}
	return q.relay.Start(ctx)
}

// withEvents builds the Postgres outbox on db: Deps.Events publishes into it, rt.Queue becomes
// the routing queue above, and the retention sweep is registered on the housekeeping lane. The
// relay closes in Runtime.Close, after the queue drained and before pubsub, the cache and the
// database (ENG-575); a batch in flight rolls back and is relayed on the next start.
func withEvents(rt *Runtime, db *gorm.DB, log *slog.Logger) error {
	outbox := eventspostgres.New(db, rt.Queue, log)
	q := &eventsQueue{Queue: rt.Queue, outbox: outbox, relay: events.NewRelay(outbox, log, events.RelayInterval)}
	if err := events.RegisterSweep(q, outbox, func() time.Time { return time.Now().UTC() }); err != nil {
		return err
	}
	rt.Queue = q
	rt.Deps.Events = outbox
	rt.onClose(q.relay.Close)
	return nil
}
