package memory_test

import (
	"io"
	"log/slog"
	"testing"

	"api/component/queue"
	"api/component/queue/memory"
	"api/internal/testutil/contract"
)

func TestQueueContract(t *testing.T) {
	contract.Queue(t, func(t *testing.T) queue.Queue {
		return memory.New(slog.New(slog.NewTextHandler(io.Discard, nil)), 2, 16)
	})
}
