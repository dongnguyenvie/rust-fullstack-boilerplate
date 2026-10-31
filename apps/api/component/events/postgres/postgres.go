// Package postgres is the outbox driver of component/events: the outbox_events table, written on
// the transaction ctx carries (common/dbtx) and relayed with FOR UPDATE SKIP LOCKED, so any number
// of worker processes relay each event once (ENG-91, ENG-474).
package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/common/ids"
	"api/component/events"
	"api/component/queue"
)

// Outbox is the Postgres events.Outbox.
type Outbox struct {
	events.Routes
	db   *gorm.DB
	jobs queue.Enqueuer
	log  *slog.Logger
	wake chan struct{}
}

var _ events.Outbox = (*Outbox)(nil)

// New returns the outbox on db; its relay enqueues into jobs.
func New(db *gorm.DB, jobs queue.Enqueuer, log *slog.Logger) *Outbox {
	return &Outbox{db: db, jobs: jobs, log: log, wake: make(chan struct{}, 1)}
}

// Publish implements events.Publisher.
func (o *Outbox) Publish(ctx context.Context, topic string, payload any) error {
	raw, err := events.Marshal(topic, payload)
	if err != nil {
		return err
	}
	err = dbtx.Conn(ctx, o.db).Exec(
		`INSERT INTO outbox_events (id, topic, payload, created_at) VALUES (?, ?, ?::jsonb, ?)`,
		ids.New(), topic, string(raw), time.Now().UTC(),
	).Error
	if err != nil {
		return err
	}
	dbtx.AfterCommit(ctx, func(context.Context) { o.nudge() })
	return nil
}

// Woken implements events.Outbox.
func (o *Outbox) Woken() <-chan struct{} { return o.wake }

func (o *Outbox) nudge() {
	select {
	case o.wake <- struct{}{}:
	default:
	}
}

type row struct {
	ID        string
	Topic     string
	Payload   string
	CreatedAt time.Time
}

// RelayOnce implements events.Outbox.
func (o *Outbox) RelayOnce(ctx context.Context) (int, error) {
	relayed := 0
	err := dbtx.Run(ctx, o.db, func(ctx context.Context) error {
		conn := dbtx.Conn(ctx, o.db)
		var rows []row
		err := conn.Raw(
			`SELECT id::text AS id, topic, payload::text AS payload, created_at FROM outbox_events
			WHERE relayed_at IS NULL ORDER BY created_at, id LIMIT ? FOR UPDATE SKIP LOCKED`,
			events.BatchSize,
		).Scan(&rows).Error
		if err != nil {
			return err
		}
		done := make([]string, 0, len(rows))
		for _, r := range rows {
			e := events.Event{ID: r.ID, Topic: r.Topic, Payload: json.RawMessage(r.Payload), CreatedAt: r.CreatedAt}
			if err := o.Enqueue(ctx, o.jobs, e); err != nil {
				if errors.Is(err, queue.ErrClosed) {
					return err // shutting down: the batch rolls back and waits for the next start
				}
				o.log.ErrorContext(ctx, "events: relay of one event failed", "component", "events", "event", r.ID, "topic", r.Topic, "err", err)
				if err := conn.Exec(`UPDATE outbox_events SET attempts = attempts + 1, last_error = ? WHERE id = ?`, err.Error(), r.ID).Error; err != nil {
					return err
				}
				continue
			}
			if len(o.Lanes(r.Topic)) == 0 {
				o.log.DebugContext(ctx, "events: no listener", "topic", r.Topic, "event", r.ID)
			}
			done = append(done, r.ID)
		}
		if len(done) == 0 {
			return nil
		}
		relayed = len(done)
		return conn.Exec(`UPDATE outbox_events SET relayed_at = ? WHERE id IN ?`, time.Now().UTC(), done).Error
	})
	if err != nil {
		return 0, err
	}
	return relayed, nil
}

// Sweep implements events.Outbox.
func (o *Outbox) Sweep(ctx context.Context, before time.Time, limit int) (int64, error) {
	res := dbtx.Conn(ctx, o.db).Exec(
		`DELETE FROM outbox_events WHERE id IN (
			SELECT id FROM outbox_events WHERE relayed_at IS NOT NULL AND relayed_at < ? ORDER BY relayed_at LIMIT ?)`,
		before, limit,
	)
	return res.RowsAffected, res.Error
}
