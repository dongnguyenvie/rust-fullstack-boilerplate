package memory_test

import (
	"testing"

	"api/component/events"
	"api/component/events/memory"
	"api/component/queue"
	"api/internal/testutil/contract"
)

func TestEventsContract(t *testing.T) {
	contract.Events(t, func(_ *testing.T, jobs queue.Enqueuer) events.Outbox { return memory.New(jobs) })
}
