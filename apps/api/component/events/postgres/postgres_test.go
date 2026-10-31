package postgres_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"testing"

	"api/common/dbtx"
	"api/component/events"
	"api/component/events/postgres"
	"api/component/queue"
	"api/internal/testutil/contract"
)

func TestEventsContract(t *testing.T) {
	db := contract.OpenDatabase(t)
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	contract.Events(t, func(_ *testing.T, jobs queue.Enqueuer) events.Outbox { return postgres.New(db, jobs, log) })
}

// The outbox joins the transaction ctx carries (ENG-91): a rollback drops the event.
func TestPublishJoinsTheTransaction(t *testing.T) {
	db := contract.OpenDatabase(t)
	q := &contract.RecordingQueue{}
	o := postgres.New(db, q, slog.New(slog.NewTextHandler(io.Discard, nil)))
	topic := "contracttx.rolledBack"
	o.Route("alpha", topic)
	boom := errors.New("boom")
	err := dbtx.Run(t.Context(), db, func(ctx context.Context) error {
		if err := o.Publish(ctx, topic, map[string]string{"id": "x"}); err != nil {
			return err
		}
		return boom
	})
	if !errors.Is(err, boom) {
		t.Fatal(err)
	}
	for {
		n, err := o.RelayOnce(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		if n < events.BatchSize {
			break
		}
	}
	if n := len(q.Jobs(events.JobName("alpha", topic))); n != 0 {
		t.Fatalf("a rolled back event was relayed (%d jobs)", n)
	}
}
